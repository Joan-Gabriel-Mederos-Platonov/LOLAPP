// Récords con fecha y objetivos del equipo. Funciones puras: reciben partidas ya cargadas. Van en lol-stats/lib/teamstats.js.

const TZ = process.env.APP_TZ || 'Atlantic/Canary';
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const dayKey = (ms) => dayFmt.format(new Date(ms));
const monthKey = (ms) => new Date(ms).toISOString().slice(0, 7); // UTC
const DAY = 86400000;
const MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// members: [{ id, games: [{ t, w, c, k, d, a }] }]  (cuenta principal + secundaria juntas)
export function buildRecords(members) {
  const best = {};
  const take = (key, hi, val, o) => { const c = best[key]; if (!c || (hi ? val > c.val : val < c.val) || (val === c.val && o.at < c.at)) best[key] = { val, ...o }; };
  for (const m of members) {
    const g = [...(m.games || [])].sort((x, y) => x.t - y.t);
    if (!g.length) continue;
    let run = 0;
    for (const x of g) {
      if (x.w) { run++; take('streak', true, run, { id: m.id, at: x.t }); } else run = 0;
      const k = x.k || 0, d = x.d || 0, a = x.a || 0;
      if (k + a >= 8) take('kda', true, (k + a) / Math.max(d, 1) + k / 1000, { id: m.id, at: x.t, k, d, a, c: x.c });
      take('kills', true, k, { id: m.id, at: x.t, c: x.c });
      take('assists', true, a, { id: m.id, at: x.t, c: x.c });
    }
    const perDay = {};
    for (const x of g) { const dk = dayKey(x.t); (perDay[dk] ||= { n: 0, t: x.t }).n++; }
    for (const v of Object.values(perDay)) take('day', true, v.n, { id: m.id, at: v.t });
  }
  const out = [];
  if (best.streak && best.streak.val >= 3) out.push({ key: 'streak', icon: '🔥', title: 'Mayor racha de victorias', id: best.streak.id, value: `${best.streak.val} seguidas`, at: best.streak.at });
  if (best.kda) out.push({ key: 'kda', icon: '⚔️', title: 'Mejor partida (KDA)', id: best.kda.id, value: `${best.kda.k}/${best.kda.d}/${best.kda.a}`, detail: best.kda.c || '', at: best.kda.at });
  if (best.kills && best.kills.val >= 5) out.push({ key: 'kills', icon: '💥', title: 'Más kills en una partida', id: best.kills.id, value: `${best.kills.val} kills`, detail: best.kills.c || '', at: best.kills.at });
  if (best.assists && best.assists.val >= 8) out.push({ key: 'assists', icon: '🤝', title: 'Más asistencias en una partida', id: best.assists.id, value: `${best.assists.val} asistencias`, detail: best.assists.c || '', at: best.assists.at });
  if (best.day && best.day.val >= 2) out.push({ key: 'dayg', icon: '📅', title: 'Más partidas en un día', id: best.day.id, value: `${best.day.val} partidas`, at: best.day.at });
  return out;
}

const roundTo = (v, step) => Math.round(v / step) * step;

// rows: [{ t, w, k, d, a }] de todas las cuentas del grupo; lpNet: { 'YYYY-MM': LP netos del grupo (Solo/Dúo) }
export function buildGoals(rows, lpNet, now = Date.now()) {
  const agg = {};
  for (const r of rows) {
    const m = (agg[monthKey(r.t)] ||= { games: 0, wins: 0, k: 0, d: 0, a: 0 });
    m.games++; if (r.w) m.wins++; m.k += r.k || 0; m.d += r.d || 0; m.a += r.a || 0;
  }
  const cur = monthKey(now);
  const c = agg[cur] || { games: 0, wins: 0, k: 0, d: 0, a: 0 };
  const past = Object.keys(agg).filter((k) => k < cur && agg[k].games >= 30).sort().slice(-3);
  const avg = (fn) => (past.length ? past.reduce((s, k) => s + fn(agg[k], k), 0) / past.length : null);
  const [y, mo] = cur.split('-').map(Number);
  const start = Date.UTC(y, mo - 1, 1), end = Date.UTC(y, mo, 1);
  const frac = Math.min(1, Math.max(0, (now - start) / (end - start)));
  const daysLeft = Math.max(0, Math.ceil((end - now) / DAY));

  const wr = (x) => (x.games ? (x.wins / x.games) * 100 : 0);
  const kpg = (x) => (x.games ? x.k / x.games : 0);
  const kda = (x) => (x.k + x.a) / Math.max(x.d, 1);
  const baseWins = avg((x) => x.wins), baseGames = avg((x) => x.games), baseWr = avg((x) => wr(x)), baseK = avg((x) => kpg(x)), baseKda = avg((x) => kda(x));
  const baseLp = past.length ? past.reduce((s, k) => s + (lpNet?.[k] || 0), 0) / past.length : null;
  const proj = (v) => (frac >= 0.1 ? Math.round(v / frac) : null);

  const items = [
    { key: 'wins', label: 'Victorias del equipo', kind: 'count', cur: c.wins, target: baseWins == null ? null : Math.max(5, roundTo(baseWins * 1.08, 5)), proj: proj(c.wins), unit: '' },
    { key: 'games', label: 'Partidas jugadas', kind: 'count', cur: c.games, target: baseGames == null ? null : Math.max(5, roundTo(baseGames * 1.05, 5)), proj: proj(c.games), unit: '' },
    { key: 'wr', label: 'Winrate del equipo', kind: 'rate', cur: Math.round(wr(c) * 10) / 10, target: baseWr == null ? null : Math.max(52, Math.round((baseWr + 1) * 10) / 10), unit: '%', dec: 1 },
    { key: 'kills', label: 'Kills por partida', kind: 'rate', cur: Math.round(kpg(c) * 10) / 10, target: baseK == null ? null : Math.round(baseK * 1.03 * 10) / 10, unit: '', dec: 1 },
    { key: 'kda', label: 'KDA del equipo', kind: 'rate', cur: Math.round(kda(c) * 100) / 100, target: baseKda == null ? null : Math.round(baseKda * 1.03 * 100) / 100, unit: '', dec: 2 },
    { key: 'lp', label: 'LP ganados entre todos', kind: 'count', cur: Math.round(lpNet?.[cur] || 0), target: baseLp == null ? null : Math.max(100, roundTo(baseLp + 100, 50)), proj: proj(lpNet?.[cur] || 0), unit: ' LP' },
  ];
  for (const it of items) {
    if (it.target == null) { it.status = null; continue; }
    const v = it.kind === 'count' ? (it.proj ?? it.cur) : it.cur;
    it.status = it.cur >= it.target ? 'done' : v >= it.target ? 'ahead' : 'behind';
  }
  return { month: cur, label: `${MONTHS_ES[mo - 1]} ${y}`, daysLeft, basis: past.length, items };
}

// LP netos del grupo por mes (UTC), a partir de series de LP por miembro
export function monthlyLp(S, mids, valueAt, now = Date.now()) {
  const out = {};
  const first = new Date(now); first.setUTCMonth(first.getUTCMonth() - 5, 1); first.setUTCHours(0, 0, 0, 0);
  for (let t = first.getTime(); t <= now; ) {
    const d = new Date(t);
    const a = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1), b = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - 1;
    let sum = 0;
    for (const mid of mids) {
      // suma de lo ganado en cada cuenta del jugador
      for (const [pid, arr] of Object.entries(S[mid] || {})) {
        const one = { x: { [pid]: arr } };
        const e = valueAt(one, 'x', Math.min(b, now)), s = valueAt(one, 'x', a - 1);
        if (e && s) sum += e.v - s.v;
      }
    }
    out[monthKey(a)] = sum;
    t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
  }
  return out;
}
