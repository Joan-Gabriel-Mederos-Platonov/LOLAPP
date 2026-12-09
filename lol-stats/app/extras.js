'use client';
import { useEffect, useRef, useState } from 'react';
import { TIERS, TIER_ES, MODE_KEY } from '@/lib/queues';
import { APEX, nick, pct, entry, tierName, Avatar, Wr, kdaOf, iconUrl, hide } from './ui';
import { Empty } from './empty';

const ROLE = { TOP: 'Top', JUNGLE: 'Jungla', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Soporte' };
const ROLE_KEYS = Object.keys(ROLE);
const PALETTE = ['#f5d36b', '#19f0e0', '#ff6b9d', '#8b5cff', '#7bd88f', '#ff9f43', '#5ab0ff', '#e0525c', '#c9a0ff', '#a0e7e5'];
const DIVN = ['IV', 'III', 'II', 'I'];

const kdaNum = (p) => (p.k + p.a) / Math.max(p.d, 1);
const topChamp = (p) => p.champs?.[0];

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
  if (!cards.length) return <Empty title="Los premios aparecerán pronto" hint="Se reparten con las partidas descargadas de la temporada. Pulsa «Actualizar» en la barra superior si acabas de añadir jugadores." />;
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
          <Avatar champ={topChamp(w.p)?.name} pid={w.p.id} ver={ver} size={44} color="var(--gold)" />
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

const RANGES = [['7', '7 días', 7], ['30', '30 días', 30], ['all', 'Temporada', 0]];
const lvlOf = (v) => (v >= 2800 ? 28 : Math.floor(v / 100)); // 0 = Hierro IV … 27 = Diamante I, 28 = Maestro o más

// Ancho real del contenedor: así la gráfica se dibuja a tamaño 1:1 y no se estira en pantallas anchas
function useWidth(ref, fallback = 1100) {
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const set = () => {
      const cs = getComputedStyle(el); // ancho útil: sin el relleno interior de la caja
      const w = el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      setW(Math.max(260, Math.min(1700, Math.floor(w) || fallback)));
    };
    set();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, fallback]);
  return w;
}

export function LpChart({ players, mode, compact = false }) {
  const [hidden, setHidden] = useState({});
  const [which, setWhich] = useState('main'); // main | alt | both
  const [range, setRange] = useState('all'); // 7 | 30 | all
  const box = useRef(null);
  const width = useWidth(box);
  const hasAlt = players.some((m) => m.alt);
  // Cada punto guardado es [fecha, valor, liga, división, LP]. La altura se calcula con liga + división + LP (400 LP por liga),
  // así no depende de cómo se guardara el valor y sigue siendo correcta si cambia en el futuro.
  const val = (q) => (q[2] ? lpTotal({ tier: q[2], rank: q[3], leaguePoints: q[4] }) : q[1]);
  const mk = (p, i, alt) => ({ id: alt ? `a${p.id}` : p.id, name: nick(p.name) + (alt ? ' (sec.)' : ''), alt, color: PALETTE[i % PALETTE.length], pts: (p.lp?.[mode] || []).map((q) => [q[0], val(q), q[2], q[3], q[4]]) });
  const nowS = Math.floor(Date.now() / 1000);
  const days = compact ? 0 : RANGES.find((r) => r[0] === range)?.[2] || 0;
  const t0 = days ? nowS - days * 86400 : 0;
  // Una subida de división = un punto cuyo nivel (liga + división) es mayor que el del punto anterior
  const prep = (s) => {
    const promos = s.pts.filter((p, i) => i > 0 && lvlOf(p[1]) > lvlOf(s.pts[i - 1][1]));
    if (!days) return { ...s, win: s.pts, real: s.pts.length, promos };
    const inside = s.pts.filter((p) => p[0] >= t0);
    const before = s.pts.filter((p) => p[0] < t0).pop(); // el último elo anterior al periodo marca dónde empieza la línea
    return { ...s, win: before ? [[t0, before[1], before[2], before[3], before[4], true], ...inside] : inside, real: inside.length, promos: promos.filter((p) => p[0] >= t0) };
  };
  const series = players.flatMap((m, i) => [
    ...(which !== 'alt' ? [mk(m, i, false)] : []),
    ...(which !== 'main' && m.alt ? [mk(m.alt, i, true)] : []),
  ]).map(prep).filter((s) => s.win.length);
  const ctl = !compact ? (
    <div className="lp-ctl">
      <div className="altsw" role="group" aria-label="Periodo">
        {RANGES.map(([k, l]) => <button key={k} type="button" className={range === k ? 'on' : ''} aria-pressed={range === k} onClick={() => setRange(k)}>{l}</button>)}
      </div>
      {hasAlt && (
        <div className="altsw" role="group" aria-label="Cuentas a mostrar">
          <button type="button" className={which === 'main' ? 'on' : ''} aria-pressed={which === 'main'} onClick={() => setWhich('main')}>Principales</button>
          <button type="button" className={which === 'alt' ? 'on' : ''} aria-pressed={which === 'alt'} onClick={() => setWhich('alt')}>Secundarias</button>
          <button type="button" className={which === 'both' ? 'on' : ''} aria-pressed={which === 'both'} onClick={() => setWhich('both')}>Ambas</button>
        </div>
      )}
    </div>
  ) : null;
  const enough = days ? series.some((s) => s.real >= 1) : series.some((s) => s.pts.length >= 2);
  if (!enough) {
    const e = days
      ? <Empty title={`Sin cambios de elo en ${days === 7 ? 'los últimos 7 días' : 'los últimos 30 días'}`} hint="Prueba con un periodo más largo. La gráfica se dibuja con las partidas clasificatorias nuevas." />
      : which === 'alt'
        ? <Empty title="Aún no hay historial de las secundarias" hint="Se irá dibujando cuando sus cuentas jueguen clasificatorias." />
        : <Empty title="La evolución se está empezando a dibujar" hint="Cada 30 minutos se guarda una foto del elo si ha cambiado. Con un par de partidas más aparecerán las líneas." />;
    return <div className="chartbox" ref={box}>{ctl}{e}</div>;
  }
  const vis = series.filter((s) => !hidden[s.id]);
  const use = vis.length ? vis : series;
  const xs = use.flatMap((s) => s.win.map((p) => p[0]));
  const x0 = days ? t0 : Math.min(...xs), x1 = Math.max(nowS, ...xs);
  const ys = use.flatMap((s) => s.win.map((p) => p[1]));
  const y0 = Math.max(0, Math.floor((Math.min(...ys) - 30) / 100) * 100), y1 = Math.ceil((Math.max(...ys) + 30) / 100) * 100;
  const W = width, H = compact ? 240 : W < 560 ? 300 : 360;
  const narrow = W < 560;
  const longest = Math.max(...use.map((s) => s.name.length));
  const L = narrow ? 70 : 92, R = narrow || compact ? 18 : Math.min(Math.round(W * 0.2), Math.max(80, longest * 7.4 + 20)), T = 16, B = 30;
  const X = (t) => L + ((t - x0) / Math.max(1, x1 - x0)) * (W - L - R);
  const Y = (v) => T + (1 - (v - y0) / Math.max(1, y1 - y0)) * (H - T - B);
  // Una línea por división (100 LP) si el rango es corto; una por liga (400 LP) o cada dos ligas si es largo
  const nDiv = (y1 - y0) / 100;
  const step = nDiv <= 8 ? 100 : nDiv <= 32 ? 400 : 800;
  const grid = [];
  for (let v = Math.ceil(y0 / step) * step; v <= y1; v += step) grid.push({ v, label: rankLabel(v, step < 400) });
  const span = x1 - x0;
  const fmt = (t) => new Date(t * 1000).toLocaleDateString('es-ES', span <= 9 * 86400 ? { weekday: 'short', day: 'numeric' } : { day: '2-digit', month: 'short' });
  const fmtFull = (t) => new Date(t * 1000).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
  const nTicks = Math.max(2, Math.min(8, Math.floor((W - L - R) / 120)));
  const ticks = Array.from({ length: nTicks }, (_, i) => x0 + ((x1 - x0) * i) / (nTicks - 1));
  const promoCount = use.reduce((a, s) => a + s.promos.length, 0);
  // Altura de cada nombre al final de la línea: separados al menos 14 px para que no se pisen
  const endY = {};
  let prevY = -99;
  [...use].sort((a, b) => Y(a.win[a.win.length - 1][1]) - Y(b.win[b.win.length - 1][1])).forEach((s) => {
    const y = Math.max(Y(s.win[s.win.length - 1][1]) + 4, prevY + 14);
    endY[s.id] = y; prevY = y;
  });
  return (
    <div className="chartbox" ref={box}>
      {ctl}
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={`Evolución del elo de ${use.length} ${use.length === 1 ? 'cuenta' : 'cuentas'} entre ${fmtFull(x0)} y ${fmtFull(x1)}${promoCount ? `, con ${promoCount} ${promoCount === 1 ? 'subida' : 'subidas'} de división` : ''}`}>
        {grid.map((g) => (
          <g key={g.v}><line x1={L} x2={W - R} y1={Y(g.v)} y2={Y(g.v)} className="gl" /><text x={L - 8} y={Y(g.v) + 4} textAnchor="end" className="gt">{g.label}</text></g>
        ))}
        {ticks.map((t, i) => <text key={i} x={X(t)} y={H - 8} textAnchor={i === 0 ? 'start' : i === nTicks - 1 ? 'end' : 'middle'} className="gt">{fmt(t)}</text>)}
        {use.map((s) => {
          const pts = [...s.win.map((p) => [p[0], p[1]]), [x1, s.win[s.win.length - 1][1]]];
          const last = pts[pts.length - 1];
          const dots = s.win.length <= 90; // con muchísimos puntos solo se dibuja la línea (más ligero)
          return (
            <g key={s.id}>
              <polyline points={pts.map((p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')} fill="none" stroke={s.color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.alt ? '7 5' : undefined} />
              {dots && s.win.map((p, i) => (p[5] ? null : <circle key={i} cx={X(p[0])} cy={Y(p[1])} r="3" fill={s.color}><title>{`${s.name} · ${TIER_ES[p[2]] || p[2]} ${p[3]} ${p[4]} LP · ${fmtFull(p[0])}`}</title></circle>))}
              {s.promos.map((p, i) => {
                const cx = X(p[0]), cy = Y(p[1]);
                return (
                  <g key={`p${i}`} className="lp-promo" transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)})`}>
                    <rect x="-5.5" y="-5.5" width="11" height="11" transform="rotate(45)" fill="var(--gold-hi, #f0e6d2)" stroke={s.color} strokeWidth="2" />
                    <title>{`${s.name} · Subida a ${rankLabel(lvlOf(p[1]) >= 28 ? 2800 : lvlOf(p[1]) * 100, true)} · ${fmtFull(p[0])}`}</title>
                  </g>
                );
              })}
              {!compact && !narrow && <text x={X(last[0]) + 8} y={endY[s.id]} fill={s.color} className="gt end">{s.name}</text>}
            </g>
          );
        })}
      </svg>
      {!compact && (
        <div className="legend">
          {series.map((s) => (
            <button key={s.id} type="button" className={hidden[s.id] ? 'off' : ''} aria-pressed={!hidden[s.id]} onClick={() => setHidden((h) => ({ ...h, [s.id]: !h[s.id] }))} style={{ '--c': s.color }}><i />{s.name}</button>
          ))}
          {promoCount > 0 && <span className="lp-key"><u aria-hidden="true" />Subida de división</span>}
        </div>
      )}
    </div>
  );
}

/* ---------- Roles ---------- */
export function RolesGrid({ players, ver, pick, altSw }) {
  const accOf = (m) => (pick ? pick('roles', m) : m);
  const any = players.some((m) => Object.keys(m.roles || {}).length || Object.keys(m.alt?.roles || {}).length);
  if (!any) return <Empty title="Todavía no hay roles registrados" hint="El rol se guarda en las partidas nuevas, así que irá apareciendo a medida que se descarguen." />;
  return (
    <div className="cards roles">
      {players.map((m) => {
        const p = accOf(m);
        const r = p.roles || {}, tot = Object.values(r).reduce((a, b) => a + b, 0);
        const fav = Object.entries(r).sort((a, b) => b[1] - a[1])[0];
        return (
          <article className="card rolecard" key={m.id}>
            <h3><Avatar champ={topChamp(p)?.name} pid={m.id} ver={ver} size={30} color="var(--gold)" /> {nick(m.name)} {fav && <span className="badge">{ROLE[fav[0]] || fav[0]}</span>}{altSw && altSw('roles', m)}</h3>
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
  const key = MODE_KEY[mode] || 'RANKED_FLEX_SR';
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
  if (!totalG && !withDelta.length) return <Empty title="Semana tranquila por ahora" hint="Todavía no hay partidas clasificatorias en los últimos 7 días. Los movimientos aparecerán con las próximas partidas." />;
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
export function TeamChamps({ list, ver, modeName, onPick }) {
  const all = list || [];
  if (!all.length) return <Empty title={`Aún no hay campeones del equipo en ${modeName}`} hint="Cada campeón necesita al menos 3 partidas de un jugador para entrar en esta lista." />;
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
            <div className={`champ ${onPick ? 'pickable' : ''}`} key={c.name} {...(onPick ? { role: 'button', tabIndex: 0, title: `Ficha de ${c.name}`, onClick: () => onPick(c.name), onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(c.name); } } } : {})}>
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
