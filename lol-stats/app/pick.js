'use client';
import { useMemo, useState } from 'react';
import { AppWindow } from './appshell';
import { nick, pct, iconUrl, hide, short } from './ui';

/* App «¿Qué juego hoy?»: eliges miembro y línea, y te propone tus 3 campeones más fiables en esa línea
   (winrate de la season suavizado para que 2 partidas no cuenten como 100 %), uno «para variar» de tus maestrías
   y cuál es tu mejor línea. Solo usa partidas clasificatorias (Solo/Dúo, Flex y Ranked 5s). Se abre desde Más → Apps. */

const ROLES = [['TOP', 'Top'], ['JUNGLE', 'Jungla'], ['MIDDLE', 'Mid'], ['BOTTOM', 'ADC'], ['UTILITY', 'Support']];
const LABEL = Object.fromEntries(ROLES);
const bayes = (w, g) => (w + 2) / (g + 4);

function masteryOf(p, champById) {
  const m = {};
  for (const a of [p, p?.alt]) for (const x of a?.mastery || []) {
    const n = champById[x.id]; if (!n) continue;
    if (!m[n] || x.points > m[n].points) m[n] = { points: x.points, level: x.level };
  }
  return m;
}

function bestRole(rs) {
  let best = null;
  for (const [pos] of ROLES) {
    const s = rs?.[pos]; if (!s || s.g < 3) continue;
    const sc = bayes(s.w, s.g) + Math.min(s.g, 40) / 400;
    if (!best || sc > best.sc) best = { pos, sc, s };
  }
  return best;
}

function ChampRow({ c, ver, tag, on }) {
  return (
    <div className={`dr-row qp-row ${on ? 'dr-top' : ''}`}>
      <span className="ix-role">{tag}</span>
      <span className="dr-champ">
        <img src={iconUrl(ver, c.name)} alt="" loading="lazy" onError={hide} />
        <span>
          <b>{c.name}</b>
          <small>{c.g ? `${c.g} part. · ${pct(c.w, c.g)}% victorias` : 'Sin partidas en esta línea'}{c.m ? ` · Maestría ${c.m.level} (${short(c.m.points)})` : ''}</small>
        </span>
      </span>
    </div>
  );
}

export default function WhatToPlay({ players = [], ins, champById = {}, ver, me, onClose }) {
  const rsAll = ins?.roleStats || {};
  const members = useMemo(() => players.filter((p) => Object.keys(rsAll[p.id] || {}).length || p.mastery?.length), [players, rsAll]);
  const [who, setWho] = useState(() => (members.some((p) => p.id === me) ? me : members[0]?.id));
  const rs = rsAll[who] || {};
  const best = useMemo(() => bestRole(rs), [rs]);
  const [line, setLine] = useState(null);
  const pos = line || best?.pos || 'MIDDLE';
  const [lucky, setLucky] = useState(-1);
  const p = players.find((x) => x.id === who);
  const mast = useMemo(() => (p ? masteryOf(p, champById) : {}), [p, champById]);

  const picks = useMemo(() => {
    const out = (rs[pos]?.ch || []).map(([name, g, w]) => ({ name, g, w, m: mast[name], score: bayes(w, g) + Math.min(g, 20) / 200 + (mast[name] ? Math.min(mast[name].points / 1e6, 0.1) : 0) }));
    return out.sort((a, b) => b.score - a.score).slice(0, 3);
  }, [rs, pos, mast]);
  const fresh = useMemo(() => {
    const used = new Set(picks.map((c) => c.name));
    const top = Object.entries(mast).filter(([n]) => !used.has(n)).sort((a, b) => b[1].points - a[1].points)[0];
    return top ? { name: top[0], g: 0, w: 0, m: top[1] } : null;
  }, [picks, mast]);
  const pool = fresh ? [...picks, fresh] : picks;

  const choose = (id) => { setWho(id); setLine(null); setLucky(-1); };
  const lineStat = rs[pos];

  return (
    <AppWindow title="¿Qué juego hoy?" subtitle="Tus campeones más fiables por línea, según tus partidas clasificatorias de la season." onClose={onClose}>
      {!members.length ? (
        <p className="pt-msg">Aún no hay partidas clasificatorias suficientes para recomendar nada.</p>
      ) : (
        <div className="dr qp">
          <p className="ix-hint">¿Quién juega?</p>
          <div className="ix-chips" role="group" aria-label="Miembro">
            {members.map((m) => <button key={m.id} type="button" className={who === m.id ? 'on' : ''} aria-pressed={who === m.id} onClick={() => choose(m.id)}>{nick(m.name)}</button>)}
          </div>
          <p className="ix-hint">¿En qué línea?</p>
          <div className="ix-chips" role="group" aria-label="Línea">
            {ROLES.map(([k, l]) => <button key={k} type="button" className={pos === k ? 'on' : ''} aria-pressed={pos === k} onClick={() => { setLine(k); setLucky(-1); }}>{l}{best?.pos === k ? ' ★' : ''}</button>)}
          </div>

          {best && <p className="qp-best">Tu mejor línea: <b>{LABEL[best.pos]}</b> · {best.s.g} partidas · {pct(best.s.w, best.s.g)}% victorias</p>}
          {lineStat ? <p className="ix-hint">En {LABEL[pos]}: {lineStat.g} partidas, {pct(lineStat.w, lineStat.g)}% victorias.</p> : <p className="ix-hint">No tienes partidas clasificatorias en {LABEL[pos]} esta season.</p>}

          <div className="dr-lineup" aria-live="polite">
            {picks.map((c, i) => <ChampRow key={c.name} c={c} ver={ver} tag={`${i + 1}.º`} on={lucky === i} />)}
            {fresh && <ChampRow c={fresh} ver={ver} tag="Variar" on={lucky === picks.length} />}
            {!pool.length && <p className="pt-msg">Sin datos de campeones para esta línea.</p>}
          </div>

          {pool.length > 1 && (
            <div className="dr-foot">
              <button type="button" className="mini" onClick={() => setLucky((v) => { let n = Math.floor(Math.random() * pool.length); if (n === v) n = (n + 1) % pool.length; return n; })}>Elige por mí</button>
              {lucky >= 0 && <span className="qp-luck">Hoy toca <b>{pool[lucky].name}</b>.</span>}
            </div>
          )}
        </div>
      )}
    </AppWindow>
  );
}
