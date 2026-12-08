'use client';
import { useMemo, useState } from 'react';
import { AppWindow } from './appshell';
import { nick, pct, iconUrl, hide, short } from './ui';

/* App «Draft del grupo»: dice quién de KBT juega cada línea y con qué campeón.
   Se calcula con los datos que ya trae la página: winrate por línea de la season (suavizado, para que pocas partidas no inflen
   el resultado) y las maestrías de cada jugador. Se abre desde Más → Apps. */

const ROLES = [['TOP', 'Top'], ['JUNGLE', 'Jungla'], ['MIDDLE', 'Mid'], ['BOTTOM', 'ADC'], ['UTILITY', 'Support']];
const bayes = (w, g) => (w + 2) / (g + 4);
const PEN = 0.3; // línea sin historial: se puede jugar, pero cuenta poco

// Maestrías de un miembro (cuenta principal + secundaria): nombre de campeón → { points, level }
function masteryOf(p, champById) {
  const m = {};
  for (const a of [p, p.alt]) for (const x of a?.mastery || []) {
    const n = champById[x.id]; if (!n) continue;
    if (!m[n] || x.points > m[n].points) m[n] = { points: x.points, level: x.level };
  }
  return m;
}

// Mejores campeones de un jugador en una línea: pesa el winrate de la season y da un empujón a los que domina por maestría
function champsFor(rs, id, pos, mast) {
  const s = rs[id]?.[pos];
  const out = [];
  for (const [name, g, w] of s?.ch || []) {
    const m = mast[name];
    out.push({ name, g, w, m, score: bayes(w, g) + Math.min(g, 20) / 200 + (m ? Math.min(m.points / 1e6, 0.15) : 0) });
  }
  out.sort((a, b) => b.score - a.score);
  if (!out.length) {
    // Sin partidas en esa línea: se propone su campeón con más maestría, avisando de que es por maestría
    const top = Object.entries(mast).sort((a, b) => b[1].points - a[1].points)[0];
    if (top) out.push({ name: top[0], g: 0, w: 0, m: top[1], score: 0.2, byMastery: true });
  }
  return out;
}

const lineScore = (rs, id, pos) => { const s = rs[id]?.[pos]; return s ? bayes(s.w, s.g) + Math.min(s.g, 30) / 300 : PEN; };

// Mejor reparto de líneas entre los jugadores disponibles (5 líneas, hasta 8 jugadores → pocas combinaciones, se mira todo)
function bestLineup(ids, rs) {
  let best = null;
  const used = new Set();
  const rec = (k, acc, total) => {
    if (k === ROLES.length) { if (!best || total > best.total) best = { total, pick: [...acc] }; return; }
    let any = false;
    for (const id of ids) {
      if (used.has(id)) continue;
      any = true; used.add(id); acc.push(id);
      rec(k + 1, acc, total + lineScore(rs, id, ROLES[k][0]));
      acc.pop(); used.delete(id);
    }
    if (!any || ids.length < ROLES.length) { acc.push(null); rec(k + 1, acc, total); acc.pop(); } // menos de 5 jugadores: línea vacía
  };
  rec(0, [], 0);
  return best;
}

function PickCell({ c, ver }) {
  if (!c) return <span className="dim dr-nochamp">Sin datos de campeón</span>;
  return (
    <span className="dr-champ">
      <img src={iconUrl(ver, c.name)} alt="" loading="lazy" onError={hide} />
      <span>
        <b>{c.name}</b>
        <small>
          {c.byMastery ? 'Por maestría' : `${c.g} part. · ${pct(c.w, c.g)}%`}
          {c.m ? ` · M${c.m.level} ${short(c.m.points)}` : ''}
        </small>
      </span>
    </span>
  );
}

export default function Draft({ players = [], ins, champById = {}, ver, onClose }) {
  const rs = ins?.roleStats || {};
  const members = useMemo(() => players.filter((p) => Object.keys(rs[p.id] || {}).length || p.mastery?.length), [players, rs]);
  const [sel, setSel] = useState(() => members.slice(0, 5).map((p) => p.id));
  const [mode, setMode] = useState('team'); // team | line
  const [line, setLine] = useState('MIDDLE');
  const [shuffle, setShuffle] = useState(0); // cada «Barajar» enseña la siguiente opción de campeón
  const mast = useMemo(() => Object.fromEntries(members.map((p) => [p.id, masteryOf(p, champById)])), [members, champById]);
  const toggle = (id) => { setSel((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= 8 ? c : [...c, id])); setShuffle(0); };
  const byId = (id) => players.find((x) => x.id === id);
  const [copied, setCopied] = useState('');

  const lineup = useMemo(() => (mode === 'team' && sel.length ? bestLineup(sel, rs) : null), [mode, sel, rs]);
  const ranking = useMemo(() => {
    if (mode !== 'line') return [];
    return sel.map((id) => ({ id, score: lineScore(rs, id, line), s: rs[id]?.[line] })).sort((a, b) => b.score - a.score);
  }, [mode, sel, rs, line]);

  const optionFor = (id, pos) => { const l = champsFor(rs, id, pos, mast[id] || {}); return l.length ? l[shuffle % l.length] : null; };

  async function copy() {
    const rows = mode === 'team'
      ? (lineup?.pick || []).map((id, k) => { if (!id) return null; const c = optionFor(id, ROLES[k][0]); return `${ROLES[k][1]}: ${nick(byId(id).name)}${c ? ` (${c.name})` : ''}`; }).filter(Boolean)
      : ranking.map((r, i) => { const c = optionFor(r.id, line); return `${i + 1}. ${nick(byId(r.id).name)}${c ? ` (${c.name})` : ''}`; });
    try { await navigator.clipboard.writeText(`Draft KBT${mode === 'line' ? ` · ${ROLES.find((r) => r[0] === line)[1]}` : ''}\n${rows.join('\n')}`); setCopied('Copiado. Ya puedes pegarlo en Discord.'); } catch { setCopied('No se pudo copiar.'); }
    setTimeout(() => setCopied(''), 3500);
  }

  return (
    <AppWindow title="Draft del grupo" subtitle="Quién juega qué y con qué campeón, según los datos reales de KBT." onClose={onClose}>
      {members.length < 2 ? (
        <p className="pt-msg">Aún no hay datos suficientes de los miembros para proponer un draft.</p>
      ) : (
        <div className="dr">
          <div className="dr-bar">
            <div className="ix-chips" role="group" aria-label="Tipo de draft">
              <button type="button" className={mode === 'team' ? 'on' : ''} aria-pressed={mode === 'team'} onClick={() => { setMode('team'); setShuffle(0); }}>Equipo completo</button>
              <button type="button" className={mode === 'line' ? 'on' : ''} aria-pressed={mode === 'line'} onClick={() => { setMode('line'); setShuffle(0); }}>Una línea</button>
            </div>
            {mode === 'line' && (
              <div className="ix-chips" role="group" aria-label="Línea">
                {ROLES.map(([k, l]) => <button key={k} type="button" className={line === k ? 'on' : ''} aria-pressed={line === k} onClick={() => { setLine(k); setShuffle(0); }}>{l}</button>)}
              </div>
            )}
          </div>
          <p className="ix-hint">¿Quién juega hoy? Elige hasta 8 ({sel.length} elegidos).{mode === 'team' && sel.length > 5 ? ' Con más de 5, se queda el mejor reparto.' : ''}</p>
          <div className="ix-chips" role="group" aria-label="Miembros disponibles">
            {members.map((p) => <button key={p.id} type="button" className={sel.includes(p.id) ? 'on' : ''} aria-pressed={sel.includes(p.id)} onClick={() => toggle(p.id)}>{nick(p.name)}</button>)}
          </div>

          {!sel.length && <p className="pt-msg">Elige al menos a un miembro.</p>}

          {mode === 'team' && lineup && (
            <div className="dr-lineup" aria-live="polite">
              {lineup.pick.map((id, k) => {
                const [pos, label] = ROLES[k];
                if (!id) return <div className="dr-row dr-empty" key={pos}><span className="ix-role">{label}</span><span className="dim">Sin jugador para esta línea</span></div>;
                const p = byId(id), s = rs[id]?.[pos];
                return (
                  <div className="dr-row" key={pos}>
                    <span className="ix-role">{label}</span>
                    <span className="ix-who">{nick(p.name)}</span>
                    <PickCell c={optionFor(id, pos)} ver={ver} />
                    <span className="dr-wr">{s ? `${pct(s.w, s.g)}% en ${label}` : 'Sin partidas aquí'}<small>{s ? `${s.g} partidas` : ''}</small></span>
                  </div>
                );
              })}
            </div>
          )}

          {mode === 'line' && sel.length > 0 && (
            <div className="dr-lineup" aria-live="polite">
              {ranking.map((r, i) => {
                const p = byId(r.id);
                return (
                  <div className={`dr-row${i === 0 ? ' dr-top' : ''}`} key={r.id}>
                    <span className="ix-role">{i + 1}º</span>
                    <span className="ix-who">{nick(p.name)}</span>
                    <PickCell c={optionFor(r.id, line)} ver={ver} />
                    <span className="dr-wr">{r.s ? `${pct(r.s.w, r.s.g)}% en la línea` : 'Sin partidas aquí'}<small>{r.s ? `${r.s.g} partidas` : ''}</small></span>
                  </div>
                );
              })}
            </div>
          )}

          {sel.length > 0 && (
            <div className="dr-foot">
              <button type="button" onClick={() => setShuffle((x) => x + 1)}>Otra opción de campeón</button>
              <button type="button" onClick={copy}>Copiar draft</button>
              <span className="ix-msg" role="status">{copied}</span>
            </div>
          )}
          <p className="ix-hint dim">La puntuación mezcla el winrate de la season en esa línea (con pocas partidas cuenta menos) y la maestría con el campeón.</p>
        </div>
      )}
    </AppWindow>
  );
}
