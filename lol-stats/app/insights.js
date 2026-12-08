'use client';
import { useEffect, useMemo, useState } from 'react';
import { nick, pct, iconUrl, hide, kdaOf, Wr } from './ui';
import { Empty } from './empty';
import { useDialog } from './a11y';
import { lpTotal } from './extras';
import { rankLabel } from './community';

/* Secciones nuevas: resumen de season, carrera de LP, equipo ideal, trivia, rachas/tilt, mes contra mes y ficha de campeón.
   Todo se calcula con los datos que ya trae /api/stats; este archivo solo se descarga cuando alguna de esas secciones se acerca a la pantalla. */

const ROLES = [['TOP', 'Top'], ['JUNGLE', 'Jungla'], ['MIDDLE', 'Mid'], ['BOTTOM', 'ADC'], ['UTILITY', 'Support']];
const MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const monthLabel = (k) => { const [y, m] = k.split('-').map(Number); return `${MONTHS_ES[m - 1]} ${y}`; };
const hourLabel = (h) => `${String(h).padStart(2, '0')}:00–${String((h + 1) % 24).padStart(2, '0')}:00`;
const bayes = (w, g) => (w + 2) / (g + 4); // winrate "suavizado": pocas partidas no inflan el resultado

function hoursOf(p, which = 'all') {
  const h = Array(24).fill(0);
  const accs = which === 'main' ? [p] : which === 'alt' ? [p.alt] : [p, p.alt];
  for (const a of accs) if (a?.hg) for (let i = 0; i < 168; i++) h[i % 24] += a.hg[i] || 0;
  return h;
}
const argmax = (arr) => arr.reduce((b, v, i) => (v > arr[b] ? i : b), 0);

function PlayerChips({ players, sel, onPick, label = 'Jugador' }) {
  return (
    <div className="ix-chips" role="group" aria-label={label}>
      {players.map((p) => <button key={p.id} type="button" className={sel === p.id ? 'on' : ''} aria-pressed={sel === p.id} onClick={() => onPick(p.id)}>{nick(p.name)}</button>)}
    </div>
  );
}

/* ---------- 1. Resumen de la season ---------- */
export function SeasonSummary({ players, duos, ver }) {
  const list = players.filter((p) => (p.all?.games || 0) > 0);
  const [sel, setSel] = useState(list[0]?.id);
  const [msg, setMsg] = useState('');
  const [which, setWhich] = useState('all'); // all | main | alt
  const p = list.find((x) => x.id === sel) || list[0];
  if (!p) return <Empty title="Aún no hay resumen" hint="Aparece en cuanto haya partidas guardadas de la season." />;
  const view = p.alt ? which : 'all';
  const a = view === 'main' ? p : view === 'alt' ? p.alt : p.all;
  const star = a.champs?.[0];
  const hours = hoursOf(p, view);
  const fav = hours.some((x) => x > 0) ? argmax(hours) : null;
  const names = view === 'main' ? [p.name] : view === 'alt' ? [p.alt.name] : [p.name, p.alt?.name].filter(Boolean);
  const mine = (duos?.all || []).filter((d) => names.includes(d.a) || names.includes(d.b)).sort((x, y) => y.games - x.games)[0];
  const partner = mine ? (names.includes(mine.a) ? mine.b : mine.a) : null;
  const d = {
    nick: nick(p.name) + (view === 'alt' ? ' (secundaria)' : ''), games: a.games, wins: a.wins, kda: kdaOf(a.k, a.d, a.a),
    champ: star?.name || null, champGames: star?.games || 0, bestStreak: a.bestStreak || 0,
    hour: fav != null ? hourLabel(fav) : null, duo: partner ? nick(partner) : null, duoGames: mine?.games || 0, duoWr: mine ? pct(mine.wins, mine.games) : 0,
  };
  async function download() {
    setMsg('Generando imagen…');
    try { const r = await import('./share').then((m) => m.shareSummary(d)); setMsg(r === 'shared' ? 'Imagen compartida.' : 'Imagen descargada.'); } catch { setMsg('No se pudo generar la imagen.'); }
    setTimeout(() => setMsg(''), 3500);
  }
  return (
    <div className="ix-box">
      <PlayerChips players={list} sel={p.id} onPick={setSel} />
      {p.alt && (
        <div className="altsw ix-sw" role="group" aria-label="Cuenta">
          {[['all', 'Juntas'], ['main', 'Principal'], ['alt', 'Secundaria']].map(([k, l]) => <button key={k} type="button" className={view === k ? 'on' : ''} aria-pressed={view === k} onClick={() => setWhich(k)}>{l}</button>)}
        </div>
      )}
      <div className="ix-sum">
        <div className="ix-sumhead">
          <div><b className="ix-big">{nick(p.name)}{view === 'alt' ? ' (secundaria)' : ''}</b><span className="dim">{a.games} partidas · {pct(a.wins, a.games)}% de victorias · KDA {d.kda}</span></div>
          <button type="button" className="mini" onClick={download}>Descargar imagen</button>
        </div>
        <div className="ix-tiles">
          <div className="ix-tile">
            <span className="ix-k">Campeón estrella</span>
            {star ? <><img src={iconUrl(ver, star.name)} alt="" loading="lazy" onError={hide} /><b>{star.name}</b><small>{star.games} partidas · {pct(star.wins, star.games)}%</small></> : <b>—</b>}
          </div>
          <div className="ix-tile"><span className="ix-k">Mejor racha</span><b className="ix-num">{d.bestStreak}</b><small>victorias seguidas</small></div>
          <div className="ix-tile"><span className="ix-k">Hora favorita</span><b className="ix-num">{d.hour ? d.hour.slice(0, 5) : '—'}</b><small>{d.hour || 'sin datos'}</small></div>
          <div className="ix-tile"><span className="ix-k">Dúo favorito</span>{partner ? <><b>{d.duo}</b><small>{d.duoGames} partidas · {d.duoWr}%</small></> : <><b>—</b><small>sin dúos aún</small></>}</div>
        </div>
        <p className="ix-msg" role="status">{msg}</p>
      </div>
    </div>
  );
}

/* ---------- 2. Carrera de LP ---------- */
const WEEK = 7 * 86400;
export function LpRace({ players, mode }) {
  const val = (q) => (q[2] ? lpTotal({ tier: q[2], rank: q[3], leaguePoints: q[4] }) : q[1]);
  const [which, setWhich] = useState('main'); // main | alt
  const hasAlt = players.some((p) => p.alt);
  const series = useMemo(() => players.filter((p) => which === 'main' || p.alt).map((p) => ({ id: p.id, name: nick(p.name), pts: ((which === 'alt' ? p.alt : p).lp?.[mode] || []).map((q) => [q[0], val(q)]).sort((x, y) => x[0] - y[0]) })).filter((s) => s.pts.length), [players, mode, which]);
  const frames = useMemo(() => {
    if (!series.length) return [];
    const t0 = Math.min(...series.map((s) => s.pts[0][0]));
    const now = Math.floor(Date.now() / 1000);
    const out = [];
    for (let t = t0 + WEEK; t < now + WEEK; t += WEEK) out.push(Math.min(t, now));
    return out.length ? out : [now];
  }, [series]);
  const [i, setI] = useState(0);
  const [play, setPlay] = useState(false);
  const last = Math.max(frames.length - 1, 0);
  useEffect(() => { setI(last); setPlay(false); }, [last, mode]);
  useEffect(() => {
    if (!play) return undefined;
    const id = setInterval(() => setI((x) => { if (x >= last) { setPlay(false); return x; } return x + 1; }), 1100);
    return () => clearInterval(id);
  }, [play, last]);
  if (!series.length) return (
    <div className="ix-box">
      {hasAlt && <div className="altsw ix-sw" role="group" aria-label="Cuenta"><button type="button" className={which === 'main' ? 'on' : ''} onClick={() => setWhich('main')}>Principal</button><button type="button" className={which === 'alt' ? 'on' : ''} onClick={() => setWhich('alt')}>Secundaria</button></div>}
      <Empty title="Aún no hay historial de LP en este modo" hint="La carrera se dibuja con el historial de LP que se guarda en cada actualización." wrap={false} />
    </div>
  );
  const t = frames[Math.min(i, last)];
  const at = (s) => { let v = null; for (const q of s.pts) { if (q[0] <= t) v = q[1]; else break; } return v; };
  const rows = series.map((s) => ({ ...s, v: at(s) }));
  const live = rows.filter((r) => r.v != null).sort((a, b) => b.v - a.v);
  const rank = Object.fromEntries(live.map((r, k) => [r.id, k]));
  const hidden = rows.filter((r) => r.v == null);
  hidden.forEach((r, k) => { rank[r.id] = live.length + k; });
  const all = series.flatMap((s) => s.pts.map((q) => q[1]));
  const lo = Math.min(...all) - 40, hi = Math.max(...all);
  const ROW = 38;
  const date = new Date(t * 1000).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <div className="ix-box">
      {hasAlt && (
        <div className="altsw ix-sw" role="group" aria-label="Cuenta">
          <button type="button" className={which === 'main' ? 'on' : ''} aria-pressed={which === 'main'} onClick={() => setWhich('main')}>Principal</button>
          <button type="button" className={which === 'alt' ? 'on' : ''} aria-pressed={which === 'alt'} onClick={() => setWhich('alt')}>Secundaria</button>
        </div>
      )}
      <div className="ix-race-ctl">
        <button type="button" className="mini" onClick={() => { if (i >= last) setI(0); setPlay(!play); }} aria-pressed={play}>{play ? 'Pausa' : i >= last ? 'Repetir' : 'Reproducir'}</button>
        <input type="range" min="0" max={last} value={Math.min(i, last)} onChange={(e) => { setPlay(false); setI(Number(e.target.value)); }} aria-label="Semana de la season" />
        <span className="ix-date">{date}</span>
      </div>
      <div className="ix-race" style={{ height: Math.max(rows.length, 1) * ROW }} role="img" aria-label={`Clasificación de LP a ${date}: ${live.map((r) => `${r.name} ${rankLabel(r.v)}`).join(', ')}`}>
        {rows.map((r) => (
          <div key={r.id} className={`ix-rrow ${rank[r.id] === 0 && r.v != null ? 'lead' : ''}`} style={{ transform: `translateY(${rank[r.id] * ROW}px)`, opacity: r.v == null ? 0 : 1, height: ROW - 6 }}>
            <span className="ix-rn">{r.name}</span>
            <span className="ix-rbar"><i style={{ width: `${r.v == null ? 0 : 12 + ((r.v - lo) / Math.max(hi - lo, 1)) * 88}%` }} /></span>
            <span className="ix-rv">{r.v == null ? '' : rankLabel(r.v)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- 4. Equipo ideal ---------- */
function bestChamp(ch) {
  if (!ch?.length) return null;
  const pool = ch.filter((c) => c[1] >= 2);
  return [...(pool.length ? pool : ch)].sort((a, b) => bayes(b[2], b[1]) - bayes(a[2], a[1]) || b[1] - a[1])[0];
}
function perms(arr) {
  if (arr.length <= 1) return [arr];
  return arr.flatMap((x, k) => perms([...arr.slice(0, k), ...arr.slice(k + 1)]).map((r) => [x, ...r]));
}
export function IdealTeam({ players, ins, ver }) {
  const rs = ins?.roleStats || {};
  const cands = players.filter((p) => Object.keys(rs[p.id] || {}).length);
  const [pick, setPick] = useState(() => cands.slice(0, 5).map((p) => p.id));
  const toggle = (id) => setPick((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= 5 ? cur : [...cur, id]));
  const team = useMemo(() => {
    if (pick.length !== 5) return null;
    const PEN = 0.3; // línea sin historial: se puede jugar, pero cuenta poco
    const sc = (id, pos) => { const s = rs[id]?.[pos]; return s ? bayes(s.w, s.g) + Math.min(s.g, 30) / 300 : PEN; };
    let best = null;
    for (const perm of perms(pick)) {
      const total = perm.reduce((t, id, k) => t + sc(id, ROLES[k][0]), 0);
      if (!best || total > best.total) best = { perm, total };
    }
    return best;
  }, [pick, rs]);
  if (cands.length < 5) return <Empty title="Aún faltan datos para el equipo ideal" hint="Hacen falta al menos 5 jugadores con 3 partidas o más en alguna línea." />;
  return (
    <div className="ix-box">
      <p className="ix-hint">Elige a 5 miembros ({pick.length}/5). Se colocan en la línea donde mejor rinden y con el campeón que mejor les ha funcionado esta season.</p>
      <div className="ix-chips" role="group" aria-label="Miembros del equipo">
        {cands.map((p) => <button key={p.id} type="button" className={pick.includes(p.id) ? 'on' : ''} aria-pressed={pick.includes(p.id)} onClick={() => toggle(p.id)}>{nick(p.name)}</button>)}
      </div>
      {!team ? <p className="dim ix-hint">Selecciona exactamente 5 jugadores para ver la alineación.</p> : (
        <div className="ix-lineup">
          {team.perm.map((id, k) => {
            const [pos, label] = ROLES[k];
            const p = players.find((x) => x.id === id);
            const s = rs[id]?.[pos];
            const c = bestChamp(s?.ch);
            return (
              <div className="ix-line" key={pos}>
                <span className="ix-role">{label}</span>
                <span className="ix-who">{nick(p.name)}</span>
                {c ? <span className="ix-pick"><img src={iconUrl(ver, c[0])} alt="" loading="lazy" onError={hide} /><b>{c[0]}</b><small>{c[1]} part. · {pct(c[2], c[1])}%</small></span> : <span className="dim ix-pick">Sin partidas en esta línea</span>}
                <span className="ix-lwr">{s ? <Wr wins={s.w} games={s.g} /> : <span className="dim">—</span>}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- 5. Trivia semanal ---------- */
function rng(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffle = (arr, r) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function weekId() { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }

function makeQuestions(players, ins, r) {
  const Q = [];
  const pls = players.filter((p) => (p.all?.games || 0) > 0);
  const opts = (right, pool, fmt = (x) => x) => {
    const wrong = shuffle(pool.filter((x) => x !== right), r).slice(0, 3);
    if (wrong.length < 2) return null;
    const o = shuffle([right, ...wrong], r).map(fmt);
    return { options: o, answer: o.indexOf(fmt(right)) };
  };
  const best = (fn, min) => [...pls].filter((p) => (min ? p.all.games >= min : true)).sort((a, b) => fn(b) - fn(a))[0];
  if (pls.length >= 4) {
    const t = best((p) => p.all.games), o = opts(t.id, pls.map((p) => p.id), (id) => nick(pls.find((p) => p.id === id).name));
    if (o) Q.push({ q: '¿Quién ha jugado más partidas esta season (cuenta principal y secundaria)?', ...o, why: `${nick(t.name)}, con ${t.all.games} partidas.` });
    const s = best((p) => p.all.bestStreak || 0), o2 = s && s.all.bestStreak >= 3 && opts(s.id, pls.map((p) => p.id), (id) => nick(pls.find((p) => p.id === id).name));
    if (o2) Q.push({ q: '¿Quién tiene la mejor racha de victorias seguidas?', ...o2, why: `${nick(s.name)}: ${s.all.bestStreak} victorias seguidas.` });
    const k = best((p) => (p.all.k + p.all.a) / Math.max(p.all.d, 1), 30), o3 = k && opts(k.id, pls.filter((p) => p.all.games >= 30).map((p) => p.id), (id) => nick(pls.find((p) => p.id === id).name));
    if (o3) Q.push({ q: '¿Quién tiene el mejor KDA (mínimo 30 partidas)?', ...o3, why: `${nick(k.name)}, con un KDA de ${kdaOf(k.all.k, k.all.d, k.all.a)}.` });
    const w = best((p) => p.all.wins / p.all.games, 50), o4 = w && opts(w.id, pls.filter((p) => p.all.games >= 50).map((p) => p.id), (id) => nick(pls.find((p) => p.id === id).name));
    if (o4) Q.push({ q: '¿Quién tiene mejor porcentaje de victorias (mínimo 50 partidas)?', ...o4, why: `${nick(w.name)}, con un ${pct(w.all.wins, w.all.games)}%.` });
    const hrs = Array(24).fill(0); pls.forEach((p) => hoursOf(p).forEach((v, h) => { hrs[h] += v; }));
    if (Math.max(...hrs) > 0) {
      const h = argmax(hrs), o5 = opts(h, [...Array(24).keys()].filter((x) => hrs[x] > 0 || x % 3 === 0), hourLabel);
      if (o5) Q.push({ q: '¿A qué hora se juegan más partidas en el grupo?', ...o5, why: `De ${hourLabel(h)} (${hrs[h]} partidas).` });
    }
  }
  const board = ins?.champBoard || [];
  if (board.length >= 5) {
    const c = board[0], o = opts(c.c, board.slice(0, 12).map((x) => x.c));
    if (o) Q.push({ q: '¿Cuál es el campeón más jugado del grupo?', ...o, why: `${c.c}, con ${c.g} partidas.` });
    const ok = board.filter((x) => x.g >= 10);
    if (ok.length >= 5) {
      const bw = [...ok].sort((a, b) => b.w / b.g - a.w / a.g)[0], o2 = opts(bw.c, ok.map((x) => x.c));
      if (o2) Q.push({ q: '¿Qué campeón tiene mejor winrate para el grupo (mínimo 10 partidas)?', ...o2, why: `${bw.c}, con un ${pct(bw.w, bw.g)}% en ${bw.g} partidas.` });
      const ww = [...ok].sort((a, b) => a.w / a.g - b.w / b.g)[0], o3 = opts(ww.c, ok.map((x) => x.c));
      if (o3) Q.push({ q: '¿Qué campeón tiene el peor winrate del grupo (mínimo 10 partidas)?', ...o3, why: `${ww.c}, con un ${pct(ww.w, ww.g)}% en ${ww.g} partidas.` });
    }
  }
  return shuffle(Q, r).slice(0, 5);
}

export function Trivia({ players, ins }) {
  const wk = weekId();
  const qs = useMemo(() => makeQuestions(players, ins, rng(`kbt-${wk}`)), [players, ins, wk]);
  const [ans, setAns] = useState({});
  useEffect(() => { try { const s = JSON.parse(localStorage.getItem(`kbt-trivia-${wk}`) || '{}'); if (s && typeof s === 'object') setAns(s); } catch {} }, [wk]);
  const choose = (qi, oi) => {
    if (ans[qi] != null) return;
    const next = { ...ans, [qi]: oi };
    setAns(next);
    try { localStorage.setItem(`kbt-trivia-${wk}`, JSON.stringify(next)); } catch {}
  };
  if (qs.length < 3) return <Empty title="Todavía no hay suficientes datos para la trivia" hint="Se genera sola con las partidas del grupo." />;
  const done = Object.keys(ans).length;
  const score = qs.reduce((t, q, k) => t + (ans[k] === q.answer ? 1 : 0), 0);
  return (
    <div className="ix-box">
      <p className="ix-hint">Cinco preguntas con datos reales del grupo. Cambian cada lunes y todos ven las mismas.</p>
      {qs.map((q, k) => (
        <div className="ix-q" key={k}>
          <b>{k + 1}. {q.q}</b>
          <div className="ix-opts" role="group" aria-label={`Pregunta ${k + 1}`}>
            {q.options.map((o, oi) => {
              const picked = ans[k] === oi, shown = ans[k] != null;
              return <button key={oi} type="button" disabled={shown} className={`${shown && oi === q.answer ? 'right' : ''} ${picked && oi !== q.answer ? 'wrong' : ''}`} onClick={() => choose(k, oi)}>{o}</button>;
            })}
          </div>
          {ans[k] != null && <small className="dim" role="status">{ans[k] === q.answer ? 'Correcto. ' : 'Casi. '}{q.why}</small>}
        </div>
      ))}
      {done === qs.length && <p className="ix-score" role="status">Resultado: {score} de {qs.length}.</p>}
    </div>
  );
}

/* ---------- 8. Rachas y tilt ---------- */
export function Tilt({ players, ins }) {
  const list = players.filter((p) => ins?.tilt?.[p.id] && ins.tilt[p.id].ses.reduce((t, s) => t + s[0], 0) >= 20);
  const [sel, setSel] = useState(list[0]?.id);
  const p = list.find((x) => x.id === sel) || list[0];
  if (!p) return <Empty title="Aún no hay datos de rachas" hint="Hacen falta al menos 20 partidas clasificatorias de un jugador." />;
  const T = ins.tilt[p.id];
  const rate = (a) => (a[0] ? Math.round((a[1] / a[0]) * 100) : null);
  const labels = ['1.ª partida', '2.ª partida', '3.ª partida', '4.ª partida', '5.ª o más'];
  const first = T.ses[0], late = [T.ses[3], T.ses[4]].reduce((t, s) => [t[0] + s[0], t[1] + s[1]], [0, 0]);
  let tip = 'Sin datos suficientes de partidas tardías para dar un consejo.';
  if (first[0] >= 8 && late[0] >= 8) {
    const f = rate(first), l = rate(late);
    tip = l <= f - 8 ? `Su winrate baja del ${f}% al ${l}% a partir de la 4.ª partida de la noche. Mejor parar ahí.` : l >= f + 8 ? `Aguanta bien: sube del ${f}% al ${l}% en las partidas largas.` : `Rinde parecido toda la noche (${f}% al empezar, ${l}% al final).`;
  }
  const aw = rate(T.afterWin), al = rate(T.afterLoss);
  const Bar = ({ v, n }) => <span className="ix-hbar"><i style={{ width: `${v ?? 0}%`, background: v == null ? 'transparent' : v >= 50 ? undefined : 'var(--loss)' }} /><em>{v == null ? '–' : `${v}%`}{n != null && <small> ({n})</small>}</em></span>;
  return (
    <div className="ix-box">
      <PlayerChips players={list} sel={p.id} onPick={setSel} />
      <div className="ix-grid2">
        <div className="ix-panel">
          <h4>Después de ganar o perder</h4>
          <div className="ix-hrow"><span>Tras una victoria</span><Bar v={aw} n={T.afterWin[0]} /></div>
          <div className="ix-hrow"><span>Tras una derrota</span><Bar v={al} n={T.afterLoss[0]} /></div>
          <p className="dim ix-foot">Cuenta solo partidas seguidas en la misma sesión (menos de 2 h y media entre una y otra).</p>
        </div>
        <div className="ix-panel">
          <h4>Según la partida de la noche</h4>
          {T.ses.map((s, k) => <div className="ix-hrow" key={k}><span>{labels[k]}</span><Bar v={rate(s)} n={s[0]} /></div>)}
        </div>
      </div>
      <p className="ix-tip"><b>Cuándo parar:</b> {tip}</p>
      <p className="dim ix-foot">Sesiones: {T.sessions} · sesión más larga: {T.longest} partidas · peor racha de derrotas: {T.maxLoss}. Solo cuenta Solo/Dúo, Flex y Ranked 5s.</p>
    </div>
  );
}

/* ---------- 9. Mes contra mes ---------- */
function lpGain(pts, key) {
  if (!pts.length) return null;
  const [y, m] = key.split('-').map(Number);
  const a = Date.UTC(y, m - 1, 1) / 1000, b = Date.UTC(y, m, 1) / 1000;
  const before = [...pts].filter((q) => q[0] < a).pop();
  const inside = pts.filter((q) => q[0] >= a && q[0] < b);
  if (!inside.length) return null;
  const s = before || inside[0], e = inside[inside.length - 1];
  return e[1] - s[1];
}
export function Monthly({ players, ins, mode }) {
  const months = ins?.months || [];
  if (months.length < 2) return <Empty title="Sin datos mensuales" hint="Aparecerán cuando haya partidas de este y del mes anterior." />;
  const [cur, prev] = months;
  const val = (q) => (q[2] ? lpTotal({ tier: q[2], rank: q[3], leaguePoints: q[4] }) : q[1]);
  const rows = players.map((p) => {
    const pts = (p.lp?.[mode] || []).map((q) => [q[0], val(q)]).sort((a, b) => a[0] - b[0]);
    const m = ins.monthly?.[p.id] || {};
    return { p, c: m[cur] || [0, 0], v: m[prev] || [0, 0], lc: lpGain(pts, cur), lv: lpGain(pts, prev) };
  }).filter((r) => r.c[0] || r.v[0]).sort((a, b) => (b.lc ?? -1e9) - (a.lc ?? -1e9) || b.c[0] - a.c[0]);
  if (!rows.length) return <Empty title="Sin partidas en estos meses" />;
  const sgn = (n) => (n > 0 ? `+${n}` : String(n));
  const delta = (a, b) => (a[0] >= 5 && b[0] >= 5 ? Math.round((a[1] / a[0] - b[1] / b[0]) * 100) : null);
  return (
    <div className="wrap ix-mwrap">
      <table className="ix-mtable">
        <thead><tr><th>Jugador</th><th>LP {monthLabel(cur)}</th><th>LP {monthLabel(prev)}</th><th>Winrate {monthLabel(cur)}</th><th>Winrate {monthLabel(prev)}</th><th>Cambio</th></tr></thead>
        <tbody>
          {rows.map(({ p, c, v, lc, lv }) => { const d = delta(c, v); return (
            <tr key={p.id}>
              <td><b>{nick(p.name)}</b></td>
              <td className={lc == null ? 'dim' : lc >= 0 ? 'ix-up' : 'ix-down'}>{lc == null ? '–' : `${sgn(lc)} LP`}</td>
              <td className={lv == null ? 'dim' : ''}>{lv == null ? '–' : `${sgn(lv)} LP`}</td>
              <td>{c[0] ? `${pct(c[1], c[0])}% · ${c[0]} part.` : '–'}</td>
              <td>{v[0] ? `${pct(v[1], v[0])}% · ${v[0]} part.` : '–'}</td>
              <td className={d == null ? 'dim' : d >= 0 ? 'ix-up' : 'ix-down'}>{d == null ? '–' : `${sgn(d)} pts`}</td>
            </tr>
          ); })}
        </tbody>
      </table>
      <p className="dim ix-foot" style={{ padding: '8px 14px' }}>LP de la cuenta principal en el modo seleccionado arriba. El winrate (con las partidas de principal y secundaria juntas) cuenta todas las partidas clasificatorias (Solo/Dúo, Flex y Ranked 5s) y el cambio solo se muestra con 5 partidas o más en cada mes.</p>
    </div>
  );
}

/* ---------- 3. Ficha de campeón (ventana) ---------- */
export function ChampSheet({ name, board, players, ver, onClose }) {
  const ref = useDialog();
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, [onClose]);
  const c = (board || []).find((x) => x.c === name);
  return (
    <div className="kvmodal" role="dialog" aria-modal="true" aria-label={`Ficha de ${name}`} onClick={onClose}>
      <div className="mbox ix-champ" ref={ref} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="kvclose" onClick={onClose} aria-label="Cerrar ficha" />
        <div className="ix-chead"><img src={iconUrl(ver, name)} alt="" onError={hide} /><div><h3>{name}</h3>{c && <p>{c.g} partidas del grupo · {pct(c.w, c.g)}% · KDA {kdaOf(c.k, c.d, c.a)}</p>}</div></div>
        {!c ? <p className="dim">Aún no hay datos suficientes: la ficha aparece con 5 partidas o más del grupo con este campeón.</p> : (
          <>
            <h4>Quién lo juega</h4>
            {c.pl.map(([id, g, w, k, d, a]) => { const p = players.find((x) => x.id === id); return p ? (
              <div className="ix-crow" key={id}><b>{nick(p.name)}</b><span className="dim">{g} part.</span><span className="kda">{kdaOf(k, d, a)}</span><Wr wins={w} games={g} /></div>
            ) : null; })}
            <h4>Mejores compañeros de dúo</h4>
            {c.pa.length ? c.pa.map(([n, g, w]) => (
              <div className="ix-crow" key={n}><span className="ix-cn"><img src={iconUrl(ver, n)} alt="" loading="lazy" onError={hide} />{n}</span><span className="dim">{g} part.</span><span /><Wr wins={w} games={g} /></div>
            )) : <p className="dim">Sin dúos repetidos con 2 partidas o más.</p>}
          </>
        )}
      </div>
    </div>
  );
}
