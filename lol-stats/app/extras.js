'use client';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { eloValue, TIERS, TIER_ES } from '@/lib/queues';
import { TIER_COLOR, APEX, nick, pct, entry, tierName, Emblem, Avatar, Wr, kdaOf, short, iconUrl, hide } from './ui';

const ROLE = { TOP: 'Top', JUNGLE: 'Jungla', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Soporte' };
const ROLE_KEYS = Object.keys(ROLE);
const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const PALETTE = ['#f5d36b', '#19f0e0', '#ff6b9d', '#8b5cff', '#7bd88f', '#ff9f43', '#5ab0ff', '#e0525c', '#c9a0ff', '#a0e7e5'];
const DIVN = ['IV', 'III', 'II', 'I'];

const kdaNum = (p) => (p.k + p.a) / Math.max(p.d, 1);
const topChamp = (p) => p.champs?.[0];
const favRole = (p) => {
  const r = Object.entries(p.roles || {}).sort((a, b) => b[1] - a[1])[0];
  return r ? ROLE[r[0]] || r[0] : null;
};

/* ---------- Forma reciente + racha ---------- */
export function FormDots({ p }) {
  const r = p.recent || [];
  if (!r.length) return <span className="dim">–</span>;
  return (
    <span className="form">
      {[...r].reverse().map((g, i) => <i key={i} className={g.w ? 'w' : 'l'} title={`${g.w ? 'Victoria' : 'Derrota'} · ${g.c} ${g.k}/${g.d}/${g.a}`} />)}
      {p.streak && p.streak.n >= 2 && <b className={`streak ${p.streak.win ? 'w' : 'l'}`}>{p.streak.win ? '🔥' : '❄️'} {p.streak.win ? 'V' : 'D'}{p.streak.n}</b>}
    </span>
  );
}

/* ---------- Partida en vivo ---------- */
export function LiveBadge({ info, champById }) {
  if (!info) return null;
  const mins = info.start ? Math.max(0, Math.round((Date.now() - info.start) / 60000)) : null;
  const n = champById[info.champ];
  return <span className="live" title="Jugando ahora mismo"><i />EN PARTIDA{n ? ` · ${n}` : ''}{mins != null ? ` · ${mins} min` : ''}</span>;
}

export function LiveBanner({ live, players, champById }) {
  const all = players.flatMap((m) => [m, m.alt].filter(Boolean));
  const on = all.filter((p) => live[p.id]);
  if (!on.length) return null;
  return (
    <div className="livebar" role="status">
      <span className="live"><i />AHORA JUGANDO</span>
      {on.map((p) => <span key={p.id} className="chip">{nick(p.name)}{champById[live[p.id].champ] ? ` · ${champById[live[p.id].champ]}` : ''}</span>)}
    </div>
  );
}

/* ---------- Premios ---------- */
export function Awards({ players: mains, totalOf, champById, ver }) {
  // Cada jugador cuenta con su cuenta principal y la secundaria juntas (el servidor manda los datos combinados en "all")
  const players = mains.map((m) => ({ ...m, ...(m.all || {}) }));
  const defs = [
    { icon: '🎮', title: 'El adicto', sub: 'Más partidas clasificatorias', score: (p) => totalOf(p).games || null, show: (p, v) => `${v} partidas` },
    { icon: '👑', title: 'Rey del winrate', sub: 'Mejor % de victorias (mín. 30 partidas)', score: (p) => { const t = totalOf(p); return t.games >= 30 ? (t.wins / t.games) * 100 : null; }, show: (p, v) => `${Math.round(v)}% de victorias` },
    { icon: '⚔️', title: 'Mejor KDA', sub: 'Mín. 20 partidas descargadas', score: (p) => (p.games >= 20 ? kdaNum(p) : null), show: (p, v) => `${v.toFixed(2)} KDA` },
    { icon: '💀', title: 'El que más muere', sub: 'Muertes por partida (mín. 20)', score: (p) => (p.games >= 20 ? p.d / p.games : null), show: (p, v) => `${v.toFixed(1)} muertes/partida` },
    { icon: '🤝', title: 'El generoso', sub: 'Asistencias por partida (mín. 20)', score: (p) => (p.games >= 20 ? p.a / p.games : null), show: (p, v) => `${v.toFixed(1)} asistencias/partida` },
    { icon: '🎯', title: 'Maestro de uno solo', sub: 'Mayor % de partidas con un único campeón', score: (p) => (p.games >= 20 && topChamp(p) ? topChamp(p).games / p.games : null), show: (p, v) => `${topChamp(p).name} · ${Math.round(v * 100)}% de sus partidas` },
    { icon: '🔥', title: 'Racha histórica', sub: 'Más victorias seguidas esta season', score: (p) => (p.bestStreak >= 3 ? p.bestStreak : null), show: (p, v) => `${v} victorias seguidas` },
    { icon: '🚀', title: 'En llamas ahora', sub: 'Racha de victorias en curso', score: (p) => (p.streak?.win && p.streak.n >= 2 ? p.streak.n : null), show: (p, v) => `${v} victorias seguidas` },
  ];
  const cards = defs.map((d) => {
    const ranked = players.map((p) => ({ p, v: d.score(p) })).filter((x) => x.v != null).sort((a, b) => b.v - a.v);
    return { d, ranked };
  }).filter((c) => c.ranked.length);
  if (!cards.length) return <div className="wrap"><div className="empty">Los premios aparecerán cuando haya partidas descargadas.</div></div>;
  const groups = [
    ['Constancia y resultados', ['El adicto', 'Rey del winrate', 'Racha histórica', 'En llamas ahora']],
    ['Estilo de juego', ['Mejor KDA', 'El que más muere', 'El generoso', 'Maestro de uno solo']],
  ];
  const card = ({ d, ranked }) => {
    const w = ranked[0], s = ranked[1];
    return (
      <article className="aw" key={d.title}>
        <span className="ico" aria-hidden="true">{d.icon}</span>
        <h3>{d.title}</h3>
        <p className="dim sub">{d.sub}</p>
        <div className="win">
          <Avatar champ={topChamp(w.p)?.name} ver={ver} size={44} color="var(--gold)" />
          <div><b>{nick(w.p.name)}</b><span>{d.show(w.p, w.v)}</span></div>
        </div>
        {s && <p className="dim run">2º {nick(s.p.name)} · {d.show(s.p, s.v)}</p>}
      </article>
    );
  };
  return (
    <>
      {groups.map(([title, names]) => {
        const list = cards.filter((c) => names.includes(c.d.title));
        return list.length ? (
          <div key={title}>
            <h3 className="subsec">{title}</h3>
            <div className="awards aw4">{list.map(card)}</div>
          </div>
        ) : null;
      })}
    </>
  );
}

/* ---------- Gráfica de LP ---------- */
// Nombre del rango que corresponde a un total de LP (Hierro IV 0 LP = 0; 400 LP por liga, 100 por división)
function rankLabel(v, withDiv) {
  const ti = Math.floor(v / 400);
  if (ti >= 7) return v === 2800 ? (TIER_ES.MASTER || 'Maestro') : `${TIER_ES.MASTER || 'Maestro'} ${v - 2800} LP`;
  const name = TIER_ES[LIGAS[ti]] || LIGAS[ti] || '';
  return withDiv ? `${name} ${DIVN[Math.floor((v % 400) / 100)]}` : name;
}

export function LpChart({ players, mode, compact = false }) {
  const [hidden, setHidden] = useState({});
  const [which, setWhich] = useState('main'); // main | alt | both
  const hasAlt = players.some((m) => m.alt);
  // Cada punto guardado es [fecha, valor, liga, división, LP]. La altura se calcula con liga + división + LP (400 LP por liga),
  // así no depende de cómo se guardara el valor y sigue siendo correcta si cambia en el futuro.
  const val = (q) => (q[2] ? lpTotal({ tier: q[2], rank: q[3], leaguePoints: q[4] }) : q[1]);
  const mk = (p, i, alt) => ({ id: alt ? `a${p.id}` : p.id, name: nick(p.name) + (alt ? ' (sec.)' : ''), alt, color: PALETTE[i % PALETTE.length], pts: (p.lp?.[mode] || []).map((q) => [q[0], val(q), q[2], q[3], q[4]]) });
  const series = players.flatMap((m, i) => [
    ...(which !== 'alt' ? [mk(m, i, false)] : []),
    ...(which !== 'main' && m.alt ? [mk(m.alt, i, true)] : []),
  ]).filter((s) => s.pts.length);
  const toggle = hasAlt && !compact ? (
    <div className="lp-which altsw" role="group" aria-label="Cuentas a mostrar">
      <button type="button" className={which === 'main' ? 'on' : ''} onClick={() => setWhich('main')}>Principales</button>
      <button type="button" className={which === 'alt' ? 'on' : ''} onClick={() => setWhich('alt')}>Secundarias</button>
      <button type="button" className={which === 'both' ? 'on' : ''} onClick={() => setWhich('both')}>Ambas</button>
    </div>
  ) : null;
  const total = series.reduce((a, s) => a + s.pts.length, 0);
  if (total < 2 || !series.some((s) => s.pts.length >= 2)) {
    return <div className="chartbox">{toggle}<div className="wrap"><div className="empty">{which === 'alt' ? 'Todavía no hay historial de las cuentas secundarias.' : 'La evolución se irá dibujando con cada actualización (cada 30 min se guarda una foto del elo si ha cambiado).'}</div></div></div>;
  }
  const nowS = Math.floor(Date.now() / 1000);
  const vis = series.filter((s) => !hidden[s.id]);
  const use = vis.length ? vis : series;
  const xs = use.flatMap((s) => s.pts.map((p) => p[0]));
  const x0 = Math.min(...xs), x1 = Math.max(nowS, ...xs);
  const ys = use.flatMap((s) => s.pts.map((p) => p[1]));
  const y0 = Math.max(0, Math.floor((Math.min(...ys) - 30) / 100) * 100), y1 = Math.ceil((Math.max(...ys) + 30) / 100) * 100;
  const W = 1100, H = compact ? 240 : 360, L = 92, R = 70, T = 14, B = 28;
  const X = (t) => L + ((t - x0) / Math.max(1, x1 - x0)) * (W - L - R);
  const Y = (v) => T + (1 - (v - y0) / Math.max(1, y1 - y0)) * (H - T - B);
  // Una línea por división (100 LP) si el rango es corto; una por liga (400 LP) o cada dos ligas si es largo
  const nDiv = (y1 - y0) / 100;
  const step = nDiv <= 8 ? 100 : nDiv <= 32 ? 400 : 800;
  const grid = [];
  for (let v = Math.ceil(y0 / step) * step; v <= y1; v += step) grid.push({ v, label: rankLabel(v, step < 400) });
  const fmt = (t) => new Date(t * 1000).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
  return (
    <div className="chartbox">
      {toggle}
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Evolución del elo">
        {grid.map((g) => (
          <g key={g.v}><line x1={L} x2={W - R} y1={Y(g.v)} y2={Y(g.v)} className="gl" /><text x={L - 8} y={Y(g.v) + 4} textAnchor="end" className="gt">{g.label}</text></g>
        ))}
        <text x={L} y={H - 6} className="gt">{fmt(x0)}</text>
        <text x={W - R} y={H - 6} textAnchor="end" className="gt">{fmt(x1)}</text>
        {use.map((s) => {
          const pts = [...s.pts.map((p) => [p[0], p[1]]), [x1, s.pts[s.pts.length - 1][1]]];
          const last = pts[pts.length - 1];
          return (
            <g key={s.id}>
              <polyline points={pts.map((p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')} fill="none" stroke={s.color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.alt ? '7 5' : undefined} />
              {s.pts.map((p, i) => <circle key={i} cx={X(p[0])} cy={Y(p[1])} r="3" fill={s.color}><title>{`${s.name} · ${TIER_ES[p[2]] || p[2]} ${p[3]} ${p[4]} LP · ${fmt(p[0])}`}</title></circle>)}
              {!compact && <text x={X(last[0]) + 8} y={Y(last[1]) + 4} fill={s.color} className="gt end">{s.name}</text>}
            </g>
          );
        })}
      </svg>
      {!compact && (
        <div className="legend">
          {series.map((s) => (
            <button key={s.id} className={hidden[s.id] ? 'off' : ''} onClick={() => setHidden((h) => ({ ...h, [s.id]: !h[s.id] }))} style={{ '--c': s.color }}><i />{s.name}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Horarios ---------- */
export function Hours({ players }) {
  const accs = players.flatMap((m) => [m, m.alt].filter(Boolean));
  const g = new Array(168).fill(0), w = new Array(168).fill(0);
  for (const p of accs) for (let i = 0; i < 168; i++) { g[i] += p.hg?.[i] || 0; w[i] += p.hw?.[i] || 0; }
  const max = Math.max(...g);
  if (!max) return <div className="wrap"><div className="empty">Aún no hay partidas para dibujar el mapa de horarios.</div></div>;
  const slot = (i) => `${DAYS[Math.floor(i / 24)]} ${String(i % 24).padStart(2, '0')}:00`;
  const busiest = g.indexOf(max);
  let bestI = -1, bestV = -1;
  g.forEach((n, i) => { if (n >= 8 && w[i] / n > bestV) { bestV = w[i] / n; bestI = i; } });
  const dayT = DAYS.map((_, d) => g.slice(d * 24, d * 24 + 24).reduce((a, b) => a + b, 0));
  const hourT = Array.from({ length: 24 }, (_, h) => DAYS.reduce((a, _, d) => a + g[d * 24 + h], 0));
  const dayMax = Math.max(...dayT), hourMax = Math.max(...hourT);
  return (
    <div className="hours">
      <div className="hm">
        <div className="hm-grid" role="img" aria-label="Mapa de calor de partidas por día y hora">
          <span />
          {Array.from({ length: 24 }, (_, h) => <small key={h} className={`hm-h ${h % 6 === 0 ? 'm' : ''}`}>{h % 3 === 0 ? h : ''}</small>)}
          <small className="hm-th">Total</small>
          {DAYS.map((d, di) => (
            <Fragment key={d}>
              <small className="hm-d">{d.slice(0, 3)}</small>
              {Array.from({ length: 24 }, (_, h) => {
                const i = di * 24 + h, n = g[i];
                return <i key={h} className={i === busiest ? 'peak' : ''} style={{ opacity: n ? 0.2 + (0.8 * n) / max : 0.06 }} title={`${slot(i)} · ${n} partidas${n ? ` · ${pct(w[i], n)}% victorias` : ''}`} />;
              })}
              <span className="hm-tot"><b>{dayT[di]}</b><u style={{ width: `${(dayT[di] / dayMax) * 100}%` }} /></span>
            </Fragment>
          ))}
          <small className="hm-d">Hora</small>
          {hourT.map((n, h) => <span key={h} className="hm-hb" title={`${String(h).padStart(2, '0')}:00 · ${n} partidas`}><u style={{ height: `${Math.max(4, (n / hourMax) * 100)}%` }} /></span>)}
          <span />
        </div>
        <div className="hsum">
          <div><b>{slot(busiest)}</b><span>Franja más activa · {max} partidas</span></div>
          <div><b>{DAYS[dayT.indexOf(dayMax)]}</b><span>Día en que más se juega</span></div>
          <div><b>{hourT.indexOf(hourMax)}:00</b><span>Hora favorita del equipo</span></div>
          <div><b>{bestI >= 0 ? slot(bestI) : '—'}</b><span>{bestI >= 0 ? `Mejor franja · ${Math.round(bestV * 100)}% de victorias` : 'Mejor franja (mín. 8 partidas)'}</span></div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Roles ---------- */
export function RolesGrid({ players, ver, pick, altSw }) {
  const accOf = (m) => (pick ? pick('roles', m) : m);
  const any = players.some((m) => Object.keys(m.roles || {}).length || Object.keys(m.alt?.roles || {}).length);
  if (!any) return <div className="wrap"><div className="empty">El rol se guarda en las partidas nuevas: aparecerá a medida que se descarguen.</div></div>;
  return (
    <div className="cards roles">
      {players.map((m) => {
        const p = accOf(m);
        const r = p.roles || {}, tot = Object.values(r).reduce((a, b) => a + b, 0);
        const fav = Object.entries(r).sort((a, b) => b[1] - a[1])[0];
        return (
          <article className="card rolecard" key={m.id}>
            <h3><Avatar champ={topChamp(p)?.name} ver={ver} size={30} color="var(--gold)" /> {nick(m.name)} {fav && <span className="badge">{ROLE[fav[0]] || fav[0]}</span>}{altSw && altSw('roles', m)}</h3>
            {tot === 0 ? <p className="dim">Sin datos todavía</p> : ROLE_KEYS.map((k) => (
              <div className="rbar" key={k}><span>{ROLE[k]}</span><i><b style={{ width: `${pct(r[k] || 0, tot)}%` }} /></i><em>{pct(r[k] || 0, tot)}%</em></div>
            ))}
          </article>
        );
      })}
    </div>
  );
}

/* ---------- Mejor / peor compañero ---------- */
// memberOf: nombre de cuenta -> nombre del jugador (así un compañero cuenta con su principal y su secundaria juntas)
export function partnersOf(name, duos, memberOf) {
  const by = {};
  for (const d of duos || []) {
    if (d.a !== name && d.b !== name) continue;
    const other = d.a === name ? d.b : d.a;
    const who = memberOf?.[other] || other;
    if (who === (memberOf?.[name] || name)) continue;
    const t = (by[who] ||= { who, games: 0, wins: 0 });
    t.games += d.games; t.wins += d.wins;
  }
  const list = Object.values(by);
  let pool = list.filter((x) => x.games >= 5);
  if (pool.length < 2) pool = list.filter((x) => x.games >= 3);
  if (!pool.length) return {};
  const wr = (x) => x.wins / x.games;
  const s = [...pool].sort((a, b) => wr(b) - wr(a) || b.games - a.games);
  return { best: s[0], worst: s.length > 1 ? s[s.length - 1] : null };
}

export function Partners({ players, duos, pick, altSw, memberOf }) {
  const all = duos?.all || [];
  return (
    <div className="wrap"><table>
      <thead><tr><th>Jugador</th><th>Mejor compañero</th><th>Peor compañero</th></tr></thead>
      <tbody>
        {players.map((m) => {
          const p = pick ? pick('companeros', m) : m;
          const { best, worst } = partnersOf(p.name, all, memberOf);
          const cell = (x, good) => (x ? <span className={good ? 'good' : 'bad'}><b>{nick(x.who)}</b> <span className="dim">· {pct(x.wins, x.games)}% en {x.games} partidas</span></span> : <span className="dim">Sin datos suficientes</span>);
          return <tr key={m.id}><td><span className="who">{nick(m.name)}{altSw && altSw('companeros', m)}</span></td><td>{cell(best, true)}</td><td>{cell(worst, false)}</td></tr>;
        })}
      </tbody>
    </table></div>
  );
}

/* ---------- Comparador 1 vs 1 ---------- */
export function Compare({ players, mode, duos, totalOf, champById, pick, altSw }) {
  const [ia, setIa] = useState(0);
  const [ib, setIb] = useState(1);
  if (players.length < 2) return <div className="wrap"><div className="empty">Hacen falta al menos dos jugadores.</div></div>;
  const MA = players[Math.min(ia, players.length - 1)], MB = players[Math.min(ib, players.length - 1)];
  const A = pick ? pick('compA', MA) : MA, B = pick ? pick('compB', MB) : MB;
  const key = mode === 420 ? 'RANKED_SOLO_5x5' : 'RANKED_FLEX_SR';
  const rows = [];
  const num = (label, fa, fb, fmt, low = false) => rows.push({ label, a: fa, b: fb, fmt, low });
  num('Elo ' + (mode === 420 ? 'Solo/Dúo' : 'Flex'), entry(A, key) ? eloValue(entry(A, key)) : null, entry(B, key) ? eloValue(entry(B, key)) : null, (v, p) => { const e = entry(p, key); return e ? `${tierName(e)} · ${e.leaguePoints} LP` : '–'; });
  num('Partidas clasificatorias', totalOf(A).games, totalOf(B).games, (v) => v);
  const wr = (p) => { const t = totalOf(p); return t.games ? (t.wins / t.games) * 100 : null; };
  num('Winrate', wr(A), wr(B), (v) => (v == null ? '–' : `${Math.round(v)}%`));
  num('KDA medio', A.games ? kdaNum(A) : null, B.games ? kdaNum(B) : null, (v) => (v == null ? '–' : v.toFixed(2)));
  num('Muertes por partida', A.games ? A.d / A.games : null, B.games ? B.d / B.games : null, (v) => (v == null ? '–' : v.toFixed(1)), true);
  num('Mejor racha de victorias', A.bestStreak || 0, B.bestStreak || 0, (v) => v);
  const tc = (p) => topChamp(p);
  rows.push({ label: 'Campeón más jugado', text: [tc(A) ? `${tc(A).name} (${tc(A).games})` : '–', tc(B) ? `${tc(B).name} (${tc(B).games})` : '–'] });
  const mt = (p) => (p.mastery?.[0] && champById[p.mastery[0].id] ? `${champById[p.mastery[0].id]} · ${short(p.mastery[0].points)}` : '–');
  rows.push({ label: 'Mayor maestría', text: [mt(A), mt(B)] });
  rows.push({ label: 'Rol favorito', text: [favRole(A) || '–', favRole(B) || '–'] });
  const together = (duos?.all || []).find((d) => (d.a === A.name && d.b === B.name) || (d.a === B.name && d.b === A.name));
  return (
    <div className="cmp">
      <div className="cmp-head">
        <div className="cmp-side">
          <select value={ia} onChange={(e) => setIa(Number(e.target.value))} aria-label="Jugador A">{players.map((p, i) => <option key={p.id} value={i}>{nick(p.name)}</option>)}</select>
          {altSw && <span className="cmp-sw">{altSw('compA', MA)}</span>}
        </div>
        <span className="vs">VS</span>
        <div className="cmp-side">
          <select value={ib} onChange={(e) => setIb(Number(e.target.value))} aria-label="Jugador B">{players.map((p, i) => <option key={p.id} value={i}>{nick(p.name)}</option>)}</select>
          {altSw && <span className="cmp-sw">{altSw('compB', MB)}</span>}
        </div>
      </div>
      <div className="wrap"><table>
        <thead><tr><th></th><th className="num">{nick(A.name)}</th><th className="num">{nick(B.name)}</th></tr></thead>
        <tbody>
          {rows.map((r) => {
            if (r.text) return <tr key={r.label}><td className="dim">{r.label}</td><td className="num">{r.text[0]}</td><td className="num">{r.text[1]}</td></tr>;
            const ok = r.a != null && r.b != null && r.a !== r.b;
            const aw = ok && (r.low ? r.a < r.b : r.a > r.b), bw = ok && (r.low ? r.b < r.a : r.b > r.a);
            return <tr key={r.label}><td className="dim">{r.label}</td><td className={`num ${aw ? 'cwin' : ''}`}>{r.fmt(r.a, A)}</td><td className={`num ${bw ? 'cwin' : ''}`}>{r.fmt(r.b, B)}</td></tr>;
          })}
          <tr><td className="dim">Partidas jugando juntos</td><td className="num" colSpan="2">{A === B ? '–' : together ? `${together.games} partidas · ${together.wins}V ${together.games - together.wins}D (${pct(together.wins, together.games)}%)` : 'Ninguna registrada'}</td></tr>
        </tbody>
      </table></div>
    </div>
  );
}

/* ---------- Temporadas guardadas ---------- */
export function Seasons({ seasons }) {
  if (!seasons?.length) return null;
  return (
    <>
      {seasons.map((s) => (
        <div key={s.label} style={{ marginBottom: 18 }}>
          <p className="hint" style={{ margin: '0 0 8px' }}>{s.label} · guardada el {new Date(s.saved_at * 1000).toLocaleDateString('es-ES')}</p>
          <div className="wrap"><table>
            <thead><tr><th>Jugador</th><th>Solo/Dúo</th><th>Flex</th></tr></thead>
            <tbody>
              {[...s.rows].sort((a, b) => eloValue(b.solo) - eloValue(a.solo)).map((r) => (
                <tr key={r.name}>
                  <td><span className="who">{nick(r.name)}</span></td>
                  {[r.solo, r.flex].map((e, k) => <td key={k}>{e ? <span className="eloc"><Emblem e={e} size={30} /><span className="t">{tierName(e)}<small>{e.leaguePoints} LP · {e.wins}V {e.losses}D</small></span></span> : <span className="dim">Sin clasificar</span>}</td>)}
                </tr>
              ))}
            </tbody>
          </table></div>
        </div>
      ))}
    </>
  );
}

/* ---------- Ficha de jugador ---------- */
export function Profile({ main, mode, ver, champById, duos, stat, onClose, extra, defAlt, memberOf }) {
  const [v, setV] = useState(defAlt && main.alt ? 'alt' : 'main');
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [onClose]);
  const p = v === 'alt' && main.alt ? main.alt : main;
  const solo = entry(p, 'RANKED_SOLO_5x5'), flex = entry(p, 'RANKED_FLEX_SR'), r5 = entry(p, 'RANKED_PREMADE_5x5');
  const champs = p.champsQ?.[mode] || [];
  const roles = Object.entries(p.roles || {});
  const rt = roles.reduce((a, [, n]) => a + n, 0);
  const { best, worst } = partnersOf(p.name, duos?.all, memberOf);
  const sm = stat(p, mode) || { games: 0, wins: 0 };
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={`Ficha de ${nick(main.name)}`} onClick={onClose}>
      <div className="mbox" onClick={(e) => e.stopPropagation()}>
        <button className="mclose" onClick={onClose} aria-label="Cerrar">✕</button>
        <header className="mhead">
          <Avatar champ={topChamp(p)?.name} ver={ver} size={72} color={solo ? TIER_COLOR[solo.tier] : 'var(--gold)'} />
          <div>
            <h3>{nick(p.name)}</h3>
            <p className="dim">{p.name}</p>
            {main.alt && (
              <span className="altsw" role="group" aria-label="Cuenta">
                <button className={v === 'main' ? 'on' : ''} onClick={() => setV('main')}>Principal</button>
                <button className={v === 'alt' ? 'on' : ''} onClick={() => setV('alt')}>Secundaria</button>
              </span>
            )}
            {extra}
          </div>
        </header>
        <div className="mranks">
          {[['Solo/Dúo', solo], ['Flex', flex], ...(r5 ? [['Ranked 5s', r5]] : [])].map(([n, e]) => (
            <div key={n} className="eloc"><Emblem e={e} size={44} /><span className="t">{e ? tierName(e) : 'Sin clasificar'}<small>{n}{e ? ` · ${e.leaguePoints} LP · ${e.wins}V ${e.losses}D` : ''}</small></span></div>
          ))}
        </div>
        <div className="mkpis">
          <div><b>{sm.games}</b><span>Partidas {mode === 420 ? 'Solo/Dúo' : 'Flex'}</span></div>
          <div><b>{pct(sm.wins, sm.games)}%</b><span>Winrate</span></div>
          <div><b>{p.games ? kdaOf(p.k, p.d, p.a) : '–'}</b><span>KDA medio</span></div>
          <div><b>{p.bestStreak || 0}</b><span>Mejor racha</span></div>
        </div>
        <h4>Últimas partidas</h4>
        <div className="mrecent">
          {(p.recent || []).length === 0 && <span className="dim">Sin partidas descargadas</span>}
          {(p.recent || []).map((g, i) => (
            <span key={i} className={`mg ${g.w ? 'w' : 'l'}`} title={`${g.w ? 'Victoria' : 'Derrota'} · ${g.c} ${g.k}/${g.d}/${g.a}`}>
              <img src={iconUrl(ver, g.c)} alt="" loading="lazy" onError={hide} /><small>{g.k}/{g.d}/{g.a}</small>
            </span>
          ))}
        </div>
        {p.streak && p.streak.n >= 2 && <p className={`streak-line ${p.streak.win ? 'w' : 'l'}`}>{p.streak.win ? '🔥 Racha de' : '❄️ Racha de'} {p.streak.n} {p.streak.win ? 'victorias' : 'derrotas'}</p>}
        <div className="mcols">
          <div>
            <h4>Campeones · {mode === 420 ? 'Solo/Dúo' : 'Flex'}</h4>
            {champs.length === 0 && <p className="dim">Sin partidas</p>}
            {champs.map((c) => (
              <div className="champ" key={c.name}>
                <img src={iconUrl(ver, c.name)} alt="" loading="lazy" onError={hide} />
                <span className="n">{c.name}</span><span className="dim">{c.games}</span>
                <span className="kda">{kdaOf(c.k, c.d, c.a)}</span><Wr wins={c.wins} games={c.games} />
              </div>
            ))}
          </div>
          <div>
            <h4>Maestrías</h4>
            <div className="mmast">
              {p.mastery.length === 0 && <p className="dim">Sin datos</p>}
              {p.mastery.map((m) => <span key={m.id} className="mm"><img src={iconUrl(ver, champById[m.id] || '')} alt="" onError={hide} /><b>M{m.level}</b><small>{champById[m.id] || '…'} · {short(m.points)}</small></span>)}
            </div>
            <h4>Roles</h4>
            {rt === 0 ? <p className="dim">Aún sin datos de rol</p> : ROLE_KEYS.map((k) => (
              <div className="rbar" key={k}><span>{ROLE[k]}</span><i><b style={{ width: `${pct(p.roles?.[k] || 0, rt)}%` }} /></i><em>{pct(p.roles?.[k] || 0, rt)}%</em></div>
            ))}
            <h4>Compañeros</h4>
            <p className="dim" style={{ margin: 0 }}>
              {best ? <>Mejor: <b className="good">{nick(best.who)}</b> ({pct(best.wins, best.games)}% en {best.games})</> : 'Sin datos suficientes'}
              {worst && <><br />Peor: <b className="bad">{nick(worst.who)}</b> ({pct(worst.wins, worst.games)}% en {worst.games})</>}
            </p>
          </div>
        </div>
        <h4>Evolución de LP · {mode === 420 ? 'Solo/Dúo' : 'Flex'}</h4>
        <LpChart players={[p]} mode={mode} compact />
      </div>
    </div>
  );
}

/* ---------- Imagen para compartir (canvas, sin librerías) ---------- */
export async function shareImage(podium, modeName, ranking, modeEntry) {
  const W = 1200, H = 675;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#010a13'); bg.addColorStop(1, '#0c1b2e');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  const g1 = x.createRadialGradient(W * 0.2, 0, 0, W * 0.2, 0, 600); g1.addColorStop(0, 'rgba(25,240,224,.16)'); g1.addColorStop(1, 'transparent');
  x.fillStyle = g1; x.fillRect(0, 0, W, H);
  const g2 = x.createRadialGradient(W * 0.9, H * 0.2, 0, W * 0.9, H * 0.2, 560); g2.addColorStop(0, 'rgba(200,170,110,.18)'); g2.addColorStop(1, 'transparent');
  x.fillStyle = g2; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#c8aa6e'; x.lineWidth = 3; x.strokeRect(18, 18, W - 36, H - 36);
  x.strokeStyle = 'rgba(200,170,110,.35)'; x.lineWidth = 1; x.strokeRect(30, 30, W - 60, H - 60);
  x.textAlign = 'left'; x.fillStyle = '#f0e6d2'; x.font = '700 78px Georgia, serif'; x.fillText('KBT', 70, 130);
  x.fillStyle = '#c8aa6e'; x.font = '28px Georgia, serif'; x.fillText(`Podio · ${modeName}`, 70, 172);
  x.fillStyle = '#8f9aa8'; x.font = '20px sans-serif'; x.textAlign = 'right';
  x.fillText(new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' }), W - 70, 120);
  const order = podium.length === 3 ? [podium[1], podium[0], podium[2]] : podium; // 2º, 1º, 3º
  const colW = 330, gap = 40, total = order.length * colW + (order.length - 1) * gap, sx = (W - total) / 2;
  order.forEach((p, i) => {
    const e = modeEntry(p), place = ranking.indexOf(p) + 1, first = place === 1;
    const px = sx + i * (colW + gap), top = first ? 215 : 255, h = first ? 380 : 340;
    x.fillStyle = first ? 'rgba(200,170,110,.14)' : 'rgba(9,20,40,.85)'; x.fillRect(px, top, colW, h);
    x.strokeStyle = first ? '#c8aa6e' : 'rgba(200,170,110,.45)'; x.lineWidth = first ? 2.5 : 1.5; x.strokeRect(px, top, colW, h);
    x.textAlign = 'left'; x.fillStyle = '#c8aa6e'; x.font = '700 64px Georgia, serif'; x.fillText(String(place), px + 22, top + 74);
    const col = e ? TIER_COLOR[e.tier] || '#c8aa6e' : '#3a4656', cx = px + colW - 62, cy = top + 62, r = 40;
    x.beginPath(); for (let k = 0; k < 6; k++) { const a = (Math.PI / 3) * k - Math.PI / 2; x.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); } x.closePath();
    x.fillStyle = '#091428'; x.fill(); x.strokeStyle = col; x.lineWidth = 4; x.stroke();
    if (e) { x.fillStyle = col; x.font = '700 28px Georgia, serif'; x.textAlign = 'center'; x.fillText(['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(e.tier) ? e.tier[0] : e.rank, cx, cy + 10); }
    x.textAlign = 'left'; x.fillStyle = '#f0e6d2'; x.font = '700 38px Georgia, serif';
    let nm = nick(p.name); while (x.measureText(nm).width > colW - 44 && nm.length > 3) nm = nm.slice(0, -1); x.fillText(nm, px + 22, top + h - 150);
    x.fillStyle = '#c8aa6e'; x.font = '600 26px sans-serif'; x.fillText(e ? `${tierName(e)} · ${e.leaguePoints} LP` : 'Sin clasificar', px + 22, top + h - 108);
    const w = e ? e.wins : 0, l = e ? e.losses : 0;
    x.fillStyle = '#8f9aa8'; x.font = '22px sans-serif'; x.fillText(`${w + l} partidas · ${pct(w, w + l)}% winrate`, px + 22, top + h - 68);
    x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(px + 22, top + h - 44, colW - 44, 6);
    x.fillStyle = '#c8aa6e'; x.fillRect(px + 22, top + h - 44, ((colW - 44) * (e ? (['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(e.tier) ? 100 : e.leaguePoints) : 0)) / 100, 6);
  });
  x.textAlign = 'center'; x.fillStyle = '#8f9aa8'; x.font = '18px sans-serif'; x.fillText(location.host, W / 2, H - 46);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const file = new File([blob], 'kbt-podio.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'KBT · Podio' }); return 'shared'; } catch { /* cancelado: se descarga */ }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'kbt-podio.png'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'downloaded';
}

/* ---------- Distancia: LP para subir de división ---------- */
export function nextRank(e) {
  if (!e || APEX.includes(e.tier)) return null;
  const di = DIVN.indexOf(e.rank);
  const left = Math.max(0, 100 - (e.leaguePoints || 0));
  if (di >= 0 && di < 3) return { label: `${TIER_ES[e.tier]} ${DIVN[di + 1]}`, lp: left };
  const nt = TIERS[TIERS.indexOf(e.tier) + 1];
  if (!nt) return null;
  return { label: APEX.includes(nt) ? TIER_ES[nt] : `${TIER_ES[nt]} IV`, lp: left };
}

// Total de LP desde Hierro IV 0 LP: cada liga son 400 LP (4 divisiones de 100 LP). Maestro o superior no tiene divisiones.
const LIGAS = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER'];
const DIV_LP = { IV: 0, III: 100, II: 200, I: 300 };
export function lpTotal(e) {
  if (!e) return null;
  const lp = e.leaguePoints || 0;
  const t = Math.max(0, LIGAS.indexOf(e.tier));
  if (t >= 7) return 7 * 400 + lp;
  return t * 400 + (DIV_LP[e.rank] || 0) + lp;
}

export function Distance({ e, above, aboveName }) {
  if (!e) return <span className="dim">–</span>;
  const nx = nextRank(e);
  const gap = above ? lpTotal(above) - lpTotal(e) : null;
  return (
    <span className="dist">
      {above === null ? <b className="lead-tag">Líder</b>
        : gap == null ? null
        : gap > 0 ? <span>a <b>{gap} LP</b> de {aboveName}</span>
        : gap === 0 ? <span>empatado con <b>{aboveName}</b></span>
        : <span><b>{-gap} LP</b> por delante de {aboveName}</span>}
      {nx && <small>{nx.lp} LP para {nx.label}</small>}
    </span>
  );
}

/* ---------- Resumen de la semana ---------- */
export function WeekRecap({ players, mode, pick, altSw }) {
  const key = mode === 420 ? 'RANKED_SOLO_5x5' : 'RANKED_FLEX_SR';
  const weekAgo = Math.floor(Date.now() / 1000) - 7 * 86400;
  const rows = players.map((m) => {
    const a = pick ? pick('semana', m) : m; // cuenta que se muestra para este jugador
    const g = a.week?.games || 0;
    const w = a.week?.wins || 0;
    const cur = entry(a, key);
    const ser = a.lp?.[mode] || [];
    let delta = null, moved = 0;
    if (cur && ser.length) {
      const before = [...ser].reverse().find((x) => x[0] <= weekAgo) || ser[0];
      const cv = lpTotal(cur);
      const bv = before[2] ? lpTotal({ tier: before[2], rank: before[3], leaguePoints: before[4] }) : before[1];
      delta = cv - bv;
      const lvl = (v) => (v >= 2800 ? 28 : Math.floor(v / 100)); // una división = 100 LP; Maestro+ cuenta como una sola
      moved = lvl(cv) - lvl(bv);
    }
    return { m, g, w, cur, delta, moved };
  });
  const totalG = rows.reduce((a, r) => a + r.g, 0), totalW = rows.reduce((a, r) => a + r.w, 0);
  const withDelta = rows.filter((r) => r.delta != null && r.delta !== 0);
  const up = [...withDelta].sort((a, b) => b.delta - a.delta)[0];
  const down = [...withDelta].sort((a, b) => a.delta - b.delta)[0];
  const busiest = [...rows].sort((a, b) => b.g - a.g)[0];
  if (!totalG && !withDelta.length) return <div className="wrap"><div className="empty">Aún no hay movimientos en los últimos 7 días. Aparecerán con las próximas partidas.</div></div>;
  const list = [...rows].sort((a, b) => (b.delta ?? -1e9) - (a.delta ?? -1e9) || b.g - a.g);
  return (
    <div className="week">
      <div className="wk-tiles">
        <div><b>{totalG}</b><span>Partidas esta semana</span></div>
        <div><b>{totalG ? `${pct(totalW, totalG)}%` : '–'}</b><span>Winrate del equipo</span></div>
        <div><b className={up && up.delta > 0 ? 'good' : ''}>{up && up.delta > 0 ? `+${up.delta} LP` : '–'}</b><span>{up && up.delta > 0 ? `Mayor subida · ${nick(up.m.name)}` : 'Mayor subida'}</span></div>
        <div><b className={down && down.delta < 0 ? 'bad' : ''}>{down && down.delta < 0 ? `${down.delta} LP` : '–'}</b><span>{down && down.delta < 0 ? `Mayor bajada · ${nick(down.m.name)}` : 'Mayor bajada'}</span></div>
        <div><b>{busiest && busiest.g ? nick(busiest.m.name) : '–'}</b><span>{busiest && busiest.g ? `Más activo · ${busiest.g} partidas` : 'Más activo'}</span></div>
      </div>
      <div className="wrap">
        {list.map(({ m, g, w, cur, delta, moved }) => (
          <div className="wk-row" key={m.id}>
            <span className="who">{nick(m.name)}{altSw && altSw('semana', m)}</span>
            <span className="dim">{g ? `${g} partidas · ${pct(w, g)}% de victorias` : 'Sin partidas'}</span>
            <span className="wk-elo">{cur ? tierName(cur) : '–'}</span>
            <span className={`promo ${moved > 0 ? 'up' : moved < 0 ? 'down' : 'none'}`} aria-hidden={!moved}>{moved > 0 ? '⬆ Subió de división' : moved < 0 ? '⬇ Bajó de división' : ''}</span>
            <span className={`delta ${delta > 0 ? 'good' : delta < 0 ? 'bad' : 'dim'}`}>{delta == null ? '–' : delta > 0 ? `▲ +${delta} LP` : delta < 0 ? `▼ ${delta} LP` : '= 0 LP'}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Campeones del equipo ---------- */
export function TeamChamps({ list, ver, modeName }) {
  const all = list || [];
  if (!all.length) return <div className="wrap"><div className="empty">Aún no hay campeones suficientes en {modeName} (mín. 3 partidas).</div></div>;
  let min = 15;
  if (all.filter((c) => c.games >= min).length < 3) min = 8;
  if (all.filter((c) => c.games >= min).length < 3) min = 3;
  const eligible = all.filter((c) => c.games >= min);
  const wr = (c) => c.wins / c.games;
  const cols = [
    ['Los más jugados', [...all].sort((a, b) => b.games - a.games).slice(0, 6)],
    [`Mejor winrate (mín. ${min})`, [...eligible].sort((a, b) => wr(b) - wr(a) || b.games - a.games).slice(0, 6)],
    [`Peor winrate (mín. ${min})`, [...eligible].sort((a, b) => wr(a) - wr(b) || b.games - a.games).slice(0, 6)],
    [`Mejor KDA (mín. ${min})`, [...eligible].sort((a, b) => (b.k + b.a) / Math.max(b.d, 1) - (a.k + a.a) / Math.max(a.d, 1) || b.games - a.games).slice(0, 6)],
  ];
  return (
    <div className="cards teamc">
      {cols.map(([title, rows]) => (
        <article className="card" key={title}>
          <h3 className="tc-h">{title}</h3>
          {rows.map((c) => (
            <div className="champ" key={c.name}>
              <img src={iconUrl(ver, c.name)} alt="" loading="lazy" onError={hide} />
              <span className="n">{c.name}</span>
              <span className="dim">{c.games} part.</span>
              <span className="kda">{kdaOf(c.k, c.d, c.a)}</span>
              <Wr wins={c.wins} games={c.games} />
            </div>
          ))}
        </article>
      ))}
    </div>
  );
}
