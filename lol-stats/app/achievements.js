'use client';
import { useMemo, useState } from 'react';
import { AppWindow } from './appshell';
import { nick, pct, kdaOf } from './ui';

/* App «Álbum de logros»: insignias con tres niveles (bronce, plata y oro) que cada miembro va desbloqueando.
   Todo se calcula en el momento con los datos que ya trae la página (nada se guarda), sumando cuenta principal y secundaria.
   Para añadir un logro nuevo: una línea más en ACH (nombre, descripción, cómo se mide y los tres objetivos). */

const LV = ['Sin desbloquear', 'Bronce', 'Plata', 'Oro'];
const ROMAN = ['', 'I', 'II', 'III'];

const accs = (p) => [p, p.alt].filter(Boolean);
const gamesOf = (a) => (a.all?.games ?? a.games ?? 0);
const winsOf = (a) => (a.all?.wins ?? a.wins ?? 0);

// Resumen de un miembro con todo lo que necesitan los logros
function profile(p, rs, duoGames) {
  const A = accs(p);
  const games = A.reduce((t, a) => t + gamesOf(a), 0);
  const wins = A.reduce((t, a) => t + winsOf(a), 0);
  const k = A.reduce((t, a) => t + (a.all?.k ?? a.k ?? 0), 0);
  const d = A.reduce((t, a) => t + (a.all?.d ?? a.d ?? 0), 0);
  const as = A.reduce((t, a) => t + (a.all?.a ?? a.a ?? 0), 0);
  const champs = {};
  for (const a of A) for (const c of a.all?.champs || a.champs || []) champs[c.name] = (champs[c.name] || 0) + c.games;
  const cg = Object.values(champs);
  const night = A.reduce((t, a) => t + (a.hg ? a.hg.reduce((s, n, i) => s + (i % 24 < 6 ? n || 0 : 0), 0) : 0), 0);
  const peak = Math.max(0, ...A.flatMap((a) => (a.lp?.[420] || []).map((x) => x[1])));
  const mast = {};
  for (const a of A) for (const m of a.mastery || []) if (!mast[m.id] || m.points > mast[m.id].points) mast[m.id] = m;
  const ms = Object.values(mast);
  return {
    games, wins, wr: pct(wins, games), kda: d || k || as ? Number(kdaOf(k, d, as)) : 0,
    streak: Math.max(0, ...A.map((a) => a.bestStreak || 0)),
    topChamp: Math.max(0, ...cg),
    variety: cg.filter((g) => g >= 5).length,
    lanes: Object.values(rs[p.id] || {}).filter((s) => s.g >= 5).length,
    night, week: A.reduce((t, a) => t + (a.week?.games || 0), 0),
    peak, m7: ms.filter((m) => m.level >= 7).length, topMastery: Math.max(0, ...ms.map((m) => m.points)),
    duo: duoGames || 0,
  };
}

const TIER_AT = [['Hierro', 0], ['Bronce', 400], ['Plata', 800], ['Oro', 1200], ['Platino', 1600], ['Esmeralda', 2000], ['Diamante', 2400]];
const tierOf = (v) => (v > 0 ? [...TIER_AT].reverse().find(([, at]) => v >= at)[0] : '–');
const kfmt = (n) => (n >= 1000 ? `${Math.round(n / 1000)}K` : String(n));

const ACH = [
  { id: 'vet', name: 'Veterano', desc: 'Partidas jugadas en la season', goals: [100, 400, 1000], val: (f) => f.games, fmt: (v) => `${v} partidas` },
  { id: 'streak', name: 'Imparable', desc: 'Mejor racha de victorias seguidas', goals: [5, 8, 12], val: (f) => f.streak, fmt: (v) => `${v} seguidas` },
  { id: 'main', name: 'Especialista', desc: 'Partidas con un mismo campeón', goals: [50, 100, 200], val: (f) => f.topChamp, fmt: (v) => `${v} partidas` },
  { id: 'variety', name: 'Polivalente', desc: 'Campeones distintos con 5 partidas o más', goals: [5, 10, 20], val: (f) => f.variety, fmt: (v) => `${v} campeones` },
  { id: 'lanes', name: 'Todoterreno', desc: 'Líneas jugadas con 5 partidas o más', goals: [3, 4, 5], val: (f) => f.lanes, fmt: (v) => `${v} de 5 líneas` },
  { id: 'wr', name: 'Ganador', desc: 'Winrate global (mínimo 50 partidas)', goals: [52, 55, 58], val: (f) => (f.games >= 50 ? f.wr : 0), fmt: (v, f) => (f.games >= 50 ? `${v}%` : `${f.games}/50 partidas`) },
  { id: 'kda', name: 'Francotirador', desc: 'KDA global (mínimo 50 partidas)', goals: [2.5, 3.5, 4.5], val: (f) => (f.games >= 50 ? f.kda : 0), fmt: (v, f) => (f.games >= 50 ? v.toFixed(2) : `${f.games}/50 partidas`) },
  { id: 'night', name: 'Noctámbulo', desc: 'Partidas jugadas de madrugada (00:00 a 06:00)', goals: [30, 100, 250], val: (f) => f.night, fmt: (v) => `${v} partidas` },
  { id: 'week', name: 'Maratoniano', desc: 'Partidas en la semana actual', goals: [10, 20, 35], val: (f) => f.week, fmt: (v) => `${v} esta semana` },
  { id: 'mast', name: 'Maestro', desc: 'Puntos de maestría con tu campeón más jugado', goals: [100000, 500000, 1000000], val: (f) => f.topMastery, fmt: (v) => `${kfmt(v)} puntos` },
  { id: 'm7', name: 'Nivel 7', desc: 'Campeones con maestría 7', goals: [1, 3, 5], val: (f) => f.m7, fmt: (v) => `${v} campeones` },
  { id: 'duo', name: 'Inseparables', desc: 'Partidas con tu compañero habitual', goals: [30, 100, 250], val: (f) => f.duo, fmt: (v) => `${v} partidas` },
  { id: 'climb', name: 'Escalador', desc: 'Mejor rango alcanzado en solo/dúo', goals: [1200, 1600, 2000], labels: ['Oro', 'Platino', 'Esmeralda'], val: (f) => f.peak, fmt: (v) => tierOf(v) },
];

const lvOf = (a, v) => a.goals.filter((g) => v >= g).length;

function Badge({ a, f }) {
  const v = a.val(f), lv = lvOf(a, v), next = a.goals[lv];
  const goalTxt = a.labels ? a.labels[lv] : next === undefined ? null : next >= 1000 && a.id !== 'streak' ? kfmt(next) : next;
  const ratio = next === undefined ? 1 : Math.min(1, v / next);
  return (
    <article className={`ac-card lv${lv}`} aria-label={`${a.name}: ${LV[lv]}`}>
      <span className="ac-badge" aria-hidden="true"><b>{lv ? ROMAN[lv] : '–'}</b></span>
      <div>
        <h5>{a.name} <small>{LV[lv]}</small></h5>
        <p>{a.desc}</p>
        <div className="ac-bar" role="img" aria-label={`Progreso ${Math.round(ratio * 100)}%`}><i style={{ width: `${Math.round(ratio * 100)}%` }} /></div>
        <small className="ac-prog">{a.fmt(v, f)}{goalTxt !== null && goalTxt !== undefined ? ` · siguiente: ${goalTxt}` : ' · máximo conseguido'}</small>
      </div>
    </article>
  );
}

export default function Achievements({ players = [], ins, duos, onClose }) {
  const rs = ins?.roleStats || {};
  const [tab, setTab] = useState('case'); // case | rank
  const [sel, setSel] = useState(players[0]?.id);

  const profiles = useMemo(() => {
    // Partidas juntos por pareja (las dos cuentas de cada persona cuentan como una)
    const owner = {};
    for (const p of players) for (const a of accs(p)) owner[a.name] = p.id;
    const list = Array.isArray(duos) ? duos : duos?.all || Object.values(duos || {}).find(Array.isArray) || [];
    const per = {};
    for (const d of list) {
      const x = owner[d.a], y = owner[d.b];
      if (!x || !y || x === y) continue;
      per[x] = per[x] || {}; per[y] = per[y] || {};
      per[x][y] = (per[x][y] || 0) + d.games; per[y][x] = (per[y][x] || 0) + d.games;
    }
    return Object.fromEntries(players.map((p) => [p.id, profile(p, rs, Math.max(0, ...Object.values(per[p.id] || {})))]));
  }, [players, rs, duos]);

  const score = (id) => ACH.reduce((t, a) => t + lvOf(a, a.val(profiles[id])), 0);
  const golds = (id) => ACH.filter((a) => lvOf(a, a.val(profiles[id])) === 3).length;
  const board = useMemo(() => [...players].sort((x, y) => score(y.id) - score(x.id) || golds(y.id) - golds(x.id)), [players, profiles]);
  const max = ACH.length * 3;
  const cur = players.find((p) => p.id === sel) || players[0];

  return (
    <AppWindow title="Álbum de logros" subtitle="Insignias de bronce, plata y oro que se desbloquean con las partidas de la season." onClose={onClose}>
      {!players.length ? <p className="pt-msg">Aún no hay jugadores.</p> : (
        <div className="ac">
          <div className="ix-chips" role="group" aria-label="Vista">
            <button type="button" className={tab === 'case' ? 'on' : ''} aria-pressed={tab === 'case'} onClick={() => setTab('case')}>Vitrina</button>
            <button type="button" className={tab === 'rank' ? 'on' : ''} aria-pressed={tab === 'rank'} onClick={() => setTab('rank')}>Clasificación</button>
          </div>

          {tab === 'case' && cur && (
            <>
              <div className="ix-chips" role="group" aria-label="Jugador">
                {players.map((p) => <button key={p.id} type="button" className={cur.id === p.id ? 'on' : ''} aria-pressed={cur.id === p.id} onClick={() => setSel(p.id)}>{nick(p.name)}</button>)}
              </div>
              <p className="ix-hint">{nick(cur.name)}: <b>{score(cur.id)}</b> de {max} puntos · {golds(cur.id)} insignias de oro</p>
              <div className="ac-grid">{ACH.map((a) => <Badge key={a.id} a={a} f={profiles[cur.id]} />)}</div>
            </>
          )}

          {tab === 'rank' && (
            <ol className="ac-rank">
              {board.map((p, i) => (
                <li key={p.id}>
                  <span className="ac-pos">{i + 1}</span>
                  <button type="button" className="ac-who" onClick={() => { setSel(p.id); setTab('case'); }}>{nick(p.name)}</button>
                  <div className="ac-bar" role="img" aria-label={`${score(p.id)} de ${max} puntos`}><i style={{ width: `${Math.round((score(p.id) / max) * 100)}%` }} /></div>
                  <small>{score(p.id)}/{max} · {golds(p.id)} de oro</small>
                </li>
              ))}
            </ol>
          )}
          <p className="ix-hint dim">Cada insignia tiene 3 niveles (I bronce, II plata, III oro) y la puntuación suma los niveles. Pulsa un nombre de la clasificación para ver su vitrina.</p>
        </div>
      )}
    </AppWindow>
  );
}
