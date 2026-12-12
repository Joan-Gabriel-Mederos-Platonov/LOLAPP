// Lógica compartida de las funciones de miembros (perfil, votos, retos, apuestas, predicciones, récords y resumen).
// Va en lol-stats/lib/social.js. La usan /api/member y /api/weekly.

export const SOLO = 'RANKED_SOLO_5x5';
export const DAY = 86400000;
export const MEMBERS = ['rusito', 'zacker322', 'jerediaz03', 'halegonsale', 'nikpau16', 'monchitoo', 'mcfly', 'zellow001', 'xunraa', 'dimo89', 'alerroes98', 'leooon97', 'irisex'];
const ALIAS = { alerroes89: 'alerroes98' };
export const core = (s) => String(s || '').normalize('NFKC').toLowerCase().replace(/#.*$/, '').replace(/\s+/g, '').replace(/^kbt/, '');
export const asMember = (s) => { const c = core(s); return ALIAS[c] || c; };

export const TIER_ES = ['Hierro', 'Bronce', 'Plata', 'Oro', 'Platino', 'Esmeralda', 'Diamante', 'Maestro'];
const DIVN = ['IV', 'III', 'II', 'I'];
const TIER_IDX = { IRON: 0, BRONZE: 1, SILVER: 2, GOLD: 3, PLATINUM: 4, EMERALD: 5, DIAMOND: 6, MASTER: 7, GRANDMASTER: 7, CHALLENGER: 7 };
const DIV_LP = { IV: 0, III: 100, II: 200, I: 300 };
export const lpTotal = (tier, rank, lp) => {
  const i = TIER_IDX[String(tier || '').toUpperCase()];
  if (i == null) return null;
  return i >= 7 ? 2800 + (Number(lp) || 0) : i * 400 + (DIV_LP[String(rank || '').toUpperCase()] ?? 0) + (Number(lp) || 0);
};
export const rankLabel = (v) => (v >= 2800 ? 'Maestro' : `${TIER_ES[Math.floor(v / 400)]} ${DIVN[Math.floor((v % 400) / 100)]}`);
const rankFull = (v) => (v >= 2800 ? `Maestro+ · ${v - 2800} LP` : `${rankLabel(v)} · ${v % 100} LP`);
export const soloLp = (p) => {
  const arr = Array.isArray(p?.ranks) ? p.ranks : Object.values(p?.ranks || {});
  const e = arr.find((x) => x?.queueType === SOLO);
  return e ? lpTotal(e.tier, e.rank, e.leaguePoints) : null;
};
export const toMs = (v) => { if (v == null) return NaN; if (typeof v === 'number') return v < 1e12 ? v * 1000 : v; const n = Number(v); return Number.isFinite(n) && /^\d+$/.test(String(v)) ? (n < 1e12 ? n * 1000 : n) : Date.parse(v); };
export const oneLine = (s, max) => Array.from(String(s ?? '').normalize('NFKC').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, max).join('');

// ---------- Semanas (lunes 00:00 UTC) ----------
export const weekKey = (d = new Date()) => {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const y = t.getUTCFullYear();
  return `${y}-W${String(Math.ceil(((t - Date.UTC(y, 0, 1)) / DAY + 1) / 7)).padStart(2, '0')}`;
};
export const weekStart = (key) => {
  const [y, w] = String(key).split('-W').map(Number);
  const j4 = Date.UTC(y, 0, 4);
  const mon = j4 - (((new Date(j4).getUTCDay()) || 7) - 1) * DAY;
  return mon + (w - 1) * 7 * DAY;
};

// ---------- Miembros y cuentas ----------
export const parentOf = (p) => p.parent_id ?? p.parent ?? p.main_id ?? p.alt_of ?? null;
// Si una cuenta secundaria se llama igual que la principal, gana la principal (sin parent_id; si hay dudas, la más antigua)
export function pickMains(players) {
  const best = {};
  for (const p of players || []) {
    const c = core(p.game_name);
    if (!MEMBERS.includes(c)) continue;
    const cur = best[c];
    const a = parentOf(p) ? 1 : 0, b = cur ? (parentOf(cur) ? 1 : 0) : 2;
    if (!cur || a < b || (a === b && p.id < cur.id)) best[c] = p;
  }
  return best;
}
// ---------- Miembros ocultos por inactividad ----------
// El administrador puede ocultar a un miembro (member_auth.hidden_at). Sus partidas siguen guardadas,
// pero no sale en tops, clasificaciones, votos ni avisos, y no puede iniciar sesión hasta que lo reactive.
export const INACTIVE_DAYS = 30; // días sin entrar para aparecer en la lista de inactivos (el panel deja elegir otro)
export async function hiddenIds(sb) {
  try {
    const { data, error } = await sb.from('member_auth').select('player_id').not('hidden_at', 'is', null);
    if (error) return new Set(); // sin miembros-ocultos.sql: nadie está oculto
    return new Set((data || []).map((r) => Number(r.player_id)));
  } catch { return new Set(); }
}
export const withoutHidden = (mains, hidden) => (hidden?.size ? Object.fromEntries(Object.entries(mains).filter(([, m]) => !hidden.has(Number(m.id)))) : mains);
export async function visibleMains(sb, players) { return withoutHidden(pickMains(players), await hiddenIds(sb)); }

export function accountsOf(allPlayers, mains) {
  const out = {};
  for (const m of Object.values(mains)) out[m.id] = [m.id];
  for (const p of allPlayers || []) { const par = parentOf(p); if (par && out[par]) out[par].push(p.id); }
  return out;
}

// ---------- Historial de LP (Solo/Dúo), con caché corta para no cargar la base de datos ----------
let HC = { t: 0, rows: null };
export async function loadHistory(sb) {
  if (HC.rows && Date.now() - HC.t < (globalThis.__HC_TTL ?? 45000)) return HC.rows;
  // Supabase devuelve como mucho 1000 filas por petición: se pide por páginas hasta tenerlo todo
  const data = [];
  for (let from = 0; from < 50000; from += 1000) {
    const { data: page, error } = await sb.from('lp_history').select('player_id, tier, rank, lp, wins, at').eq('queue_type', SOLO).order('at', { ascending: false }).order('player_id').range(from, from + 999);
    if (error) return HC.rows || [];
    data.push(...(page || []));
    if (!page || page.length < 1000) break;
  }
  const rows = data.map((h) => ({ pid: h.player_id, ms: toMs(h.at), v: lpTotal(h.tier, h.rank, h.lp), w: Number(h.wins) || 0 }))
    .filter((r) => r.v != null && Number.isFinite(r.ms)).sort((a, b) => a.ms - b.ms);
  HC = { t: Date.now(), rows };
  return rows;
}
export const resetHistoryCache = () => { HC = { t: 0, rows: null }; };

// S[miembro][cuenta] = filas ordenadas
export function buildSeries(rows, acc) {
  const owner = {};
  for (const [m, ids] of Object.entries(acc)) for (const id of ids) owner[id] = m;
  const S = {};
  for (const r of rows) { const m = owner[r.pid]; if (m == null) continue; ((S[m] ||= {})[r.pid] ||= []).push(r); }
  return S;
}
// Mejor LP total (entre cuentas) y victorias sumadas, según la última foto anterior o igual a t
export function valueAt(S, mid, t) {
  let v = null, w = null;
  for (const arr of Object.values(S[mid] || {})) {
    let lo = 0, hi = arr.length - 1, k = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m].ms <= t) { k = m; lo = m + 1; } else hi = m - 1; }
    if (k >= 0) { v = v == null ? arr[k].v : Math.max(v, arr[k].v); w = (w || 0) + arr[k].w; }
  }
  return v == null ? null : { v, w };
}
function firstFrom(S, mid, a) {
  let best = null;
  for (const arr of Object.values(S[mid] || {})) for (const r of arr) { if (r.ms >= a) { if (!best || r.ms < best.ms) best = r; break; } }
  return best && { v: best.v, w: best.w };
}
// Cambio de LP y de victorias en [a, b]: suma de lo que ha ganado cada cuenta del jugador (principal y secundarias)
export function deltaAcc(S, mid, a, b) {
  let lp = null, wins = 0;
  for (const [pid, arr] of Object.entries(S[mid] || {})) {
    const one = { x: { [pid]: arr } };
    const end = valueAt(one, 'x', b);
    if (!end) continue;
    const start = valueAt(one, 'x', a - 1) || firstFrom(one, 'x', a);
    if (!start) continue;
    lp = (lp || 0) + (end.v - start.v);
    wins += Math.max(0, end.w - start.w);
  }
  return lp == null ? null : { lp, wins };
}
export function deltas(S, mids, a, b) {
  const lp = {}, wins = {};
  for (const mid of mids) {
    const d = deltaAcc(S, mid, a, b);
    if (!d) continue;
    lp[mid] = d.lp;
    wins[mid] = d.wins;
  }
  return { lp, wins };
}
const winnersOf = (d) => {
  const e = Object.entries(d || {}); if (!e.length) return [];
  const max = Math.max(...e.map(([, n]) => n));
  return max > 0 ? e.filter(([, n]) => n === max).map(([id]) => Number(id)) : [];
};

// ---------- Salón de la fama (con fecha, a partir del historial) ----------
function hallOfFame(S, mids) {
  const best = { peak: null, day: null, week: null, drop: null };
  const upd = (k, mid, val, at, hi = true) => { const c = best[k]; if (!c || (hi ? val > c.val : val < c.val)) best[k] = { mid: Number(mid), val, at }; };
  const nowMs = Date.now();
  // Cada cuenta (principal o secundaria) se mide por separado y el récord se apunta al jugador
  const units = [];
  for (const mid of mids) for (const [pid, arr] of Object.entries(S[mid] || {})) units.push([mid, { x: { [pid]: arr } }]);
  for (const [mid, one] of units) {
    const all = Object.values(one.x).flat();
    if (!all.length) continue;
    all.sort((a, b) => a.ms - b.ms);
    for (const r of all) if (!best.peak || r.v > best.peak.val) upd('peak', mid, r.v, r.ms);
    const d0 = Math.floor(all[0].ms / DAY) * DAY;
    let prev = null; const ends = [];
    for (let d = d0; d <= nowMs; d += DAY) {
      const cur = valueAt(one, 'x', d + DAY - 1);
      ends.push({ d, v: cur?.v ?? null });
      if (prev != null && cur) { const g = cur.v - prev; if (g > 0) upd('day', mid, g, d); if (g < 0) upd('drop', mid, g, d, false); }
      if (cur) prev = cur.v;
    }
    for (let i = 7; i < ends.length; i++) { if (ends[i].v != null && ends[i - 7].v != null) { const g = ends[i].v - ends[i - 7].v; if (g > 0) upd('week', mid, g, ends[i].d); } }
  }
  const out = [];
  if (best.peak) out.push({ key: 'peak', icon: '🏔️', title: 'Mayor rango alcanzado', id: best.peak.mid, value: rankFull(best.peak.val), at: best.peak.at });
  if (best.day) out.push({ key: 'day', icon: '📈', title: 'Mayor subida en un día', id: best.day.mid, value: `+${best.day.val} LP`, at: best.day.at });
  if (best.week) out.push({ key: 'week', icon: '🚀', title: 'Mayor subida en una semana', id: best.week.mid, value: `+${best.week.val} LP`, at: best.week.at });
  if (best.drop) out.push({ key: 'drop', icon: '📉', title: 'Mayor bajada en un día', id: best.drop.mid, value: `${best.drop.val} LP`, at: best.drop.at });
  return out;
}

// ---------- Retos: cierre automático ----------
async function resolveOpen(sb, open, S, allPlayers) {
  if (!open.length) return;
  const byId = Object.fromEntries((allPlayers || []).map((p) => [p.id, p]));
  for (const c of open) {
    const since = (toMs(c.created_at) || 0) - 60000;
    let best = null;
    for (const mid of c.eligible || []) {
      let t = Infinity;
      for (const arr of Object.values(S[mid] || {})) for (const r of arr) if (r.ms >= since && r.v >= c.target_lp && r.ms < t) t = r.ms;
      if (t === Infinity) {
        const own = [mid, ...(allPlayers || []).filter((p) => parentOf(p) === Number(mid)).map((p) => p.id)];
        if (own.some((id) => (soloLp(byId[id]) ?? -1) >= c.target_lp)) t = Date.now();
      }
      if (t !== Infinity && (!best || t < best.t)) best = { mid: Number(mid), t };
    }
    if (best) {
      const iso = new Date(best.t).toISOString();
      await sb.from('challenges').update({ status: 'done', winner_id: best.mid, won_at: iso }).eq('id', c.id).eq('status', 'open');
      c.status = 'done'; c.winner_id = best.mid; c.won_at = iso;
    }
  }
}

export const STAKES = [0, 10, 25, 50, 100];
const BASE_BANK = 100, MIN_BANK = 20, PRED_PTS = 25;
export const PRED_CATS = ['lp', 'wins'];
export const VOTE_CATS = ['mvp', 'play', 'troll'];
export const predClose = (key) => weekStart(key) + 2 * DAY; // se puede predecir hasta el martes 23:59 UTC

// ---------- Todo lo que necesita la web ----------
export async function communityData(sb, s, rows, allPlayers, mains) {
  const mids = Object.values(mains).map((m) => m.id);
  const nowSec = Math.floor(Date.now() / 1000), nowMs = Date.now();
  const acc = accountsOf(allPlayers, mains);
  const S = buildSeries(await loadHistory(sb), acc);
  const cur = weekKey(), prev = weekKey(new Date(nowMs - 7 * DAY));
  const wStart = weekStart(cur);

  // Perfiles, dúo y favoritos
  const profiles = {}, lfg = [];
  let myFavs = [];
  for (const r of rows) {
    const o = {};
    if (r.bio) o.b = r.bio;
    if (r.fav_champ) o.c = r.fav_champ;
    if (r.avatar) o.a = r.avatar;
    if (r.avatar_v && r.avatar) o.v = r.avatar_v;
    if (r.fav_role) o.r = r.fav_role;
    if (r.goal_lp) o.g = r.goal_lp;
    if (r.default_acc === 'alt') o.d = 'alt';
    if (Object.keys(o).length) profiles[r.player_id] = o;
    if ((r.lfg_until || 0) > nowSec && mids.includes(r.player_id)) lfg.push({ id: r.player_id, until: r.lfg_until, note: r.lfg_note || '' });
    if (s && r.player_id === s.pid && Array.isArray(r.favs)) myFavs = r.favs.map(Number).filter((x) => mids.includes(x)).slice(0, 3);
  }
  lfg.sort((a, b) => a.until - b.until);

  // Evolución semanal, subidas de liga y gráfica corta
  const wk = deltas(S, mids, wStart, nowMs);
  const week7 = deltas(S, mids, nowMs - 7 * DAY, nowMs);
  const promo = {}, spark = {};
  for (const mid of mids) {
    const now = valueAt(S, mid, nowMs), then = valueAt(S, mid, nowMs - 7 * DAY);
    if (now && then && Math.min(7, Math.floor(now.v / 400)) > Math.min(7, Math.floor(then.v / 400))) promo[mid] = TIER_ES[Math.min(7, Math.floor(now.v / 400))];
    const pts = []; let last = null;
    for (let i = 13; i >= 0; i--) { const v = valueAt(S, mid, nowMs - i * DAY)?.v ?? last; if (v != null) { pts.push(v); last = v; } }
    if (pts.length >= 2) spark[mid] = pts;
  }
  const stats = { week: cur, lp: wk.lp, wins: wk.wins, lp7: week7.lp, wins7: week7.wins, promo, spark };
  const hof = hallOfFame(S, mids);

  // Votos semanales + histórico
  const votes = { week: cur, counts: { mvp: {}, play: {}, troll: {} }, mine: {}, prev: { week: prev, win: {} }, history: [], ok: true };
  const vr = await sb.from('member_votes').select('week, category, voter_id, target_id').limit(5000);
  if (vr.error) votes.ok = false;
  const byWeek = {};
  for (const v of vr.data || []) {
    if (!VOTE_CATS.includes(v.category)) continue;
    if (v.week === cur) { votes.counts[v.category][v.target_id] = (votes.counts[v.category][v.target_id] || 0) + 1; if (s && v.voter_id === s.pid) votes.mine[v.category] = v.target_id; }
    else ((byWeek[v.week] ||= {})[v.category] ||= {})[v.target_id] = ((byWeek[v.week][v.category] || {})[v.target_id] || 0) + 1;
  }
  const weeks = Object.keys(byWeek).sort().reverse();
  for (const wkKey of weeks.slice(0, 26)) {
    const win = {};
    for (const c of VOTE_CATS) {
      const e = Object.entries(byWeek[wkKey][c] || {}); if (!e.length) continue;
      const n = Math.max(...e.map(([, k]) => k));
      win[c] = { ids: e.filter(([, k]) => k === n).map(([id]) => Number(id)), n };
    }
    votes.history.push({ week: wkKey, win });
    if (wkKey === prev) votes.prev.win = win;
  }

  // Predicciones de la semana
  const preds = { ok: true, week: cur, closes: predClose(cur), open: nowMs < predClose(cur), counts: { lp: {}, wins: {} }, mine: {}, live: { lp: wk.lp, wins: wk.wins }, prev: null, score: {} };
  const weekHits = {};
  const pr = await sb.from('week_picks').select('week, category, voter_id, pick_id').limit(5000);
  if (pr.error) preds.ok = false;
  else {
    const resCache = {};
    const result = (k) => (resCache[k] ||= (() => { const a = weekStart(k); const d = deltas(S, mids, a, a + 7 * DAY - 1); return { lp: winnersOf(d.lp), wins: winnersOf(d.wins) }; })());
    const pastWeeks = {};
    for (const p of pr.data || []) {
      if (!PRED_CATS.includes(p.category)) continue;
      if (p.week === cur) {
        if (s && p.voter_id === s.pid) preds.mine[p.category] = p.pick_id;
        if (!preds.open) preds.counts[p.category][p.pick_id] = (preds.counts[p.category][p.pick_id] || 0) + 1;
      } else if (weekStart(p.week) + 7 * DAY <= nowMs) {
        const w = result(p.week);
        const sc = (preds.score[p.voter_id] ||= { hits: 0, total: 0 });
        sc.total++;
        if (w[p.category].includes(p.pick_id)) { sc.hits++; weekHits[p.voter_id] = (weekHits[p.voter_id] || 0) + 1; }
        pastWeeks[p.week] = w;
      }
    }
    const lastW = Object.keys(pastWeeks).sort().pop();
    if (lastW) preds.prev = { week: lastW, win: pastWeeks[lastW] };
  }

  // Retos (+ apuestas con puntos ficticios)
  const challenges = { open: [], done: [], score: {}, bank: {}, ok: true };
  const cr = await sb.from('challenges').select('*').order('id', { ascending: false }).limit(200);
  if (cr.error) challenges.ok = false;
  else {
    const list = cr.data || [];
    await resolveOpen(sb, list.filter((c) => c.status === 'open'), S, allPlayers);
    let pk = await sb.from('challenge_picks').select('challenge_id, voter_id, pick_id, stake').in('challenge_id', list.map((c) => c.id));
    if (pk.error) pk = await sb.from('challenge_picks').select('challenge_id, voter_id, pick_id').in('challenge_id', list.map((c) => c.id));
    const picks = {};
    for (const p of pk.data || []) (picks[p.challenge_id] ||= []).push({ ...p, stake: Number(p.stake) || 0 });
    const net = {}, locked = {};
    for (const c of list) {
      if (c.status === 'cancelled') continue;
      const ps = picks[c.id] || [];
      const cnt = {}, pool = {};
      for (const p of ps) { cnt[p.pick_id] = (cnt[p.pick_id] || 0) + 1; pool[p.pick_id] = (pool[p.pick_id] || 0) + p.stake; }
      const mine = s ? ps.find((p) => p.voter_id === s.pid) : null;
      const item = { id: c.id, creator: c.creator_id, target: c.target_lp, eligible: c.eligible || [], winner: c.winner_id, wonAt: c.won_at, at: c.created_at, picks: cnt, pool, total: ps.reduce((a, p) => a + p.stake, 0), mine: mine ? mine.pick_id : null, myStake: mine ? mine.stake : 0 };
      if (c.status === 'open') {
        challenges.open.push(item);
        for (const p of ps) locked[p.voter_id] = (locked[p.voter_id] || 0) + p.stake;
      } else {
        challenges.done.push(item);
        (challenges.score[c.winner_id] ||= { w: 0, h: 0 }).w++;
        for (const p of ps) if (p.pick_id === c.winner_id) (challenges.score[p.voter_id] ||= { w: 0, h: 0 }).h++;
        const pot = ps.reduce((a, p) => a + p.stake, 0);
        const win = ps.filter((p) => p.pick_id === c.winner_id);
        const sw = win.reduce((a, p) => a + p.stake, 0);
        if (pot && sw) for (const p of ps) net[p.voter_id] = (net[p.voter_id] || 0) + (p.pick_id === c.winner_id ? Math.round((p.stake / sw) * pot) : 0) - p.stake;
      }
    }
    challenges.open.reverse();
    challenges.done = challenges.done.slice(0, 12);
    for (const mid of mids) {
      const bal = Math.max(MIN_BANK, Math.round(BASE_BANK + (net[mid] || 0) + PRED_PTS * (weekHits[mid] || 0)));
      challenges.bank[mid] = { bal, locked: locked[mid] || 0, avail: bal - (locked[mid] || 0), net: Math.round((net[mid] || 0) + PRED_PTS * (weekHits[mid] || 0)) };
    }
  }
  return { profiles, lfg, votes, challenges, preds, stats, hof, myFavs };
}

// ---------- Resumen semanal (Discord) ----------
export async function buildSummary(sb) {
  const { data: rows } = await sb.from('member_auth').select('*');
  const { data: players } = await sb.from('players').select('*');
  const mains = await visibleMains(sb, players);
  const d = await communityData(sb, null, rows || [], players, mains);
  const nm = (id) => { const p = (players || []).find((x) => x.id === Number(id)); return p ? String(p.game_name).replace(/^kbt\s*/i, '').replace(/#.*/, '') : '—'; };
  const top = (obj) => { const e = Object.entries(obj || {}); if (!e.length) return null; const n = Math.max(...e.map(([, v]) => v)); return n > 0 ? { n, ids: e.filter(([, v]) => v === n).map(([k]) => k) } : null; };
  const L = [`📊 **Resumen semanal de KBT** · ${d.stats.week}`];
  const mvp = top(d.votes.counts?.mvp);
  if (mvp) L.push(`🏅 **MVP de la semana:** ${mvp.ids.map(nm).join(', ')} (${mvp.n} voto${mvp.n > 1 ? 's' : ''})`);
  const lp = top(d.stats.lp);
  if (lp) L.push(`📈 **Quien más ha subido:** ${lp.ids.map(nm).join(', ')} (+${lp.n} LP)`);
  const wn = top(d.stats.wins);
  if (wn) L.push(`🏆 **Más victorias:** ${wn.ids.map(nm).join(', ')} (${wn.n})`);
  const promos = Object.entries(d.stats.promo || {});
  if (promos.length) L.push(`⬆️ **Subieron de liga:** ${promos.map(([id, t]) => `${nm(id)} → ${t}`).join(', ')}`);
  const lastDone = d.challenges.ok ? d.challenges.done[0] : null;
  if (lastDone && lastDone.wonAt && nowWithin(lastDone.wonAt, 7)) L.push(`🎯 **Reto cerrado:** ${nm(lastDone.winner)} llegó primero a ${rankLabel(lastDone.target)}`);
  const open = d.challenges.ok ? d.challenges.open[0] : null;
  if (open) L.push(`🎯 **Reto del momento:** ¿quién llega antes a ${rankLabel(open.target)}? Participan ${open.eligible.length} jugadores`);
  if (L.length === 1) L.push('Semana tranquila: todavía no hay datos que contar.');
  L.push('👉 https://kbt-team.vercel.app');
  return L.join('\n').slice(0, 1900);
}
const nowWithin = (iso, days) => Date.now() - Date.parse(iso) < days * DAY;

export async function sendSummary(sb, force = false) {
  const key = weekKey();
  const fl = await sb.from('site_flags').select('value').eq('key', 'weekly_sent').maybeSingle();
  if (!force && fl.data?.value === key) return { ok: true, sent: false, reason: 'Esta semana ya se envió.' };
  const text = await buildSummary(sb);
  const url = process.env.DISCORD_WEBHOOK_URL;
  if (!url) return { ok: true, sent: false, reason: 'Falta la variable DISCORD_WEBHOOK_URL en Vercel.', text };
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: text, allowed_mentions: { parse: [] } }) });
  if (!r.ok) return { ok: false, sent: false, reason: `Discord respondió ${r.status}.`, text };
  await sb.from('site_flags').upsert({ key: 'weekly_sent', value: key }, { onConflict: 'key' });
  return { ok: true, sent: true, text };
}

// ---------- Aviso de subida de división (Discord) ----------
const divOf = (v) => (v >= 2800 ? 28 : Math.floor(v / 100));
export async function checkPromotions(sb) {
  resetHistoryCache();
  const now = Date.now();
  const { data: flag } = await sb.from('site_flags').select('value').eq('key', 'alerts_last').maybeSingle();
  const saved = Number(flag?.value) || null;
  const save = (v) => sb.from('site_flags').upsert({ key: 'alerts_last', value: String(v) }, { onConflict: 'key' });
  if (!saved) { await save(now); return { ok: true, sent: false, reason: 'Primera ejecución: a partir de ahora se avisará de las subidas.' }; }
  const since = Math.max(saved, now - 3 * DAY);
  const { data: players } = await sb.from('players').select('*');
  const mains = await visibleMains(sb, players);
  const acc = accountsOf(players, mains);
  const S = buildSeries(await loadHistory(sb), acc);
  const nm = (id) => { const p = (players || []).find((x) => x.id === Number(id)); return p ? String(p.game_name).replace(/^kbt\s*/i, '').replace(/#.*/, '') : '—'; };
  const lines = [];
  for (const m of Object.values(mains)) {
    const a = valueAt(S, m.id, since), b = valueAt(S, m.id, now);
    if (a && b && divOf(b.v) > divOf(a.v)) lines.push(`**${nm(m.id)}** ha subido a **${rankLabel(b.v)}** en Solo/Dúo.`);
  }
  if (!lines.length) { await save(now); return { ok: true, sent: false, reason: 'Nadie ha subido de división.' }; }
  const url = process.env.DISCORD_WEBHOOK_URL;
  if (!url) { await save(now); return { ok: true, sent: false, reason: 'Falta la variable DISCORD_WEBHOOK_URL en Vercel.', text: lines.join('\n') }; }
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: lines.join('\n').slice(0, 1900), allowed_mentions: { parse: [] } }) });
  if (!r.ok) return { ok: false, sent: false, reason: `Discord respondió ${r.status}.`, text: lines.join('\n') }; // no avanza: se reintenta
  await save(now);
  return { ok: true, sent: true, text: lines.join('\n') };
}


// ---------- Salud de los datos: avisa por Discord si dejan de actualizarse ----------
const STALE_MS = 3 * 3600_000; // sin actualizar más de 3 h
const REPEAT_MS = 6 * 3600_000; // no se repite el aviso antes de 6 h

async function discord(text) {
  const url = process.env.DISCORD_WEBHOOK_URL;
  if (!url) return { ok: false, reason: 'Falta la variable DISCORD_WEBHOOK_URL en Vercel.' };
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: text.slice(0, 1900), allowed_mentions: { parse: [] } }), signal: AbortSignal.timeout(6000) });
    return r.ok ? { ok: true } : { ok: false, reason: `Discord respondió ${r.status}.` };
  } catch { return { ok: false, reason: 'No se pudo contactar con Discord.' }; }
}

export async function checkHealth(sb) {
  const [lr, er, fl, q] = await Promise.all([
    sb.from('meta').select('value').eq('key', 'last_refresh').maybeSingle(),
    sb.from('meta').select('value').eq('key', 'refresh_error').maybeSingle(),
    sb.from('site_flags').select('value').eq('key', 'health_alert_at').maybeSingle(),
    sb.from('match_queue').select('*', { count: 'exact', head: true }),
  ]);
  const last = lr.data ? Number(lr.data.value) : 0;
  const age = last ? Date.now() - last : Infinity;
  const alertAt = fl.data ? Number(fl.data.value) : 0;
  if (age <= STALE_MS) {
    if (!alertAt) return { ok: true, sent: false, reason: 'Los datos están al día.' };
    const r = await discord('Los datos de KBT Stats vuelven a actualizarse con normalidad.');
    if (r.ok) await sb.from('site_flags').delete().eq('key', 'health_alert_at');
    return { ok: r.ok, sent: r.ok, reason: r.ok ? 'Datos recuperados: aviso enviado.' : r.reason };
  }
  if (alertAt && Date.now() - alertAt < REPEAT_MS) return { ok: true, sent: false, reason: 'Datos sin actualizar; ya se avisó hace poco.' };
  let err = null;
  try { err = er.data ? JSON.parse(er.data.value) : null; } catch {}
  const horas = Number.isFinite(age) ? `más de ${Math.floor(age / 3600_000)} h` : 'mucho tiempo';
  let text = `Aviso: los datos de KBT Stats llevan ${horas} sin actualizarse.`;
  if (err?.msg) text += ` Último error: ${err.msg}.`;
  if (q.count) text += ` Partidas en cola: ${q.count}.`;
  text += ' Revisa la clave de Riot en Vercel y el job de refresco en cron-job.org.';
  const r = await discord(text);
  if (r.ok) await sb.from('site_flags').upsert({ key: 'health_alert_at', value: String(Date.now()) }, { onConflict: 'key' });
  return { ok: r.ok, sent: r.ok, reason: r.ok ? 'Aviso de datos sin actualizar enviado.' : r.reason, text };
}

// ---------- Avisos con humor: rachas de derrotas y victorias ----------
const LOSS_AT = [4, 6, 8, 10];
const WIN_AT = [6, 8, 10, 12];
const LOSS_MSG = {
  4: (n) => `**${n}** lleva 4 derrotas seguidas en ranked. Que alguien le prepare una tila.`,
  6: (n) => `**${n}** va por 6 derrotas seguidas. Se pide un minuto de silencio por sus LP.`,
  8: (n) => `**${n}** acumula 8 derrotas seguidas. Esto ya es una investigación oficial.`,
  10: (n) => `**${n}** lleva 10 derrotas seguidas. Que apague el ordenador, por favor.`,
};
const WIN_MSG = {
  6: (n) => `**${n}** lleva 6 victorias seguidas. Que alguien lo vigile.`,
  8: (n) => `**${n}** suma 8 victorias seguidas. ¿Smurf o simple suerte?`,
  10: (n) => `**${n}** va por 10 victorias seguidas. Esto ya es sospechoso.`,
  12: (n) => `**${n}** lleva 12 victorias seguidas. Que le hagan un control antidopaje.`,
};
export async function checkFunny(sb) {
  const { data: flag } = await sb.from('site_flags').select('value').eq('key', 'funny_state').maybeSingle();
  let state = {};
  try { state = flag?.value ? JSON.parse(flag.value) : {}; } catch {}
  const first = !flag;
  const { data: players } = await sb.from('players').select('*');
  const mains = await visibleMains(sb, players);
  const acc = accountsOf(players, mains);
  const puuidOwner = {};
  for (const [mid, ids] of Object.entries(acc)) for (const id of ids) { const p = (players || []).find((x) => x.id === id); if (p?.puuid) puuidOwner[p.puuid] = Number(mid); }
  const puuids = Object.keys(puuidOwner);
  if (!puuids.length) return { ok: true, sent: false, reason: 'Sin cuentas vinculadas.' };
  const r5 = await sb.from('meta').select('value').eq('key', 'r5_queue').maybeSingle();
  const queues = [420, 440, ...String(r5.data?.value || '').split(',').map(Number).filter(Boolean)];
  const since = Date.now() - 21 * DAY;
  const games = {};
  for (let from = 0; from < 6000; from += 1000) {
    const { data, error } = await sb.from('participants').select('puuid,win,game_start').in('puuid', puuids).in('queue_id', queues).gte('game_start', since).order('game_start', { ascending: false }).range(from, from + 999);
    if (error) return { ok: false, sent: false, reason: 'No se pudieron leer las partidas.' };
    for (const g of data || []) (games[puuidOwner[g.puuid]] ||= []).push(g);
    if (!data || data.length < 1000) break;
  }
  const nm = (id) => { const p = (players || []).find((x) => x.id === Number(id)); return p ? String(p.game_name).replace(/^kbt\s*/i, '').replace(/#.*/, '') : '—'; };
  const next = {}, lines = [];
  for (const [mid, list] of Object.entries(games)) {
    list.sort((a, b) => Number(b.game_start) - Number(a.game_start));
    const type = list[0].win ? 'W' : 'L';
    let n = 0; for (const g of list) { if (!!g.win === (type === 'W')) n++; else break; }
    const steps = type === 'W' ? WIN_AT : LOSS_AT;
    const hit = [...steps].reverse().find((s) => n >= s);
    if (!hit) continue;
    next[mid] = `${type}${hit}`;
    const prev = state[mid];
    const same = prev && prev[0] === type;
    if (!first && (!same || Number(prev.slice(1)) < hit)) lines.push((type === 'W' ? WIN_MSG : LOSS_MSG)[hit](nm(mid)));
  }
  const save = () => sb.from('site_flags').upsert({ key: 'funny_state', value: JSON.stringify(next) }, { onConflict: 'key' });
  if (!lines.length) { await save(); return { ok: true, sent: false, reason: first ? 'Primera ejecución: a partir de ahora se avisará de las rachas.' : 'Sin rachas nuevas.' }; }
  const r = await discord(lines.join('\n'));
  if (!r.ok) return { ok: false, sent: false, reason: r.reason, text: lines.join('\n') }; // no avanza: se reintenta
  await save();
  return { ok: true, sent: true, text: lines.join('\n') };
}

// ---------- Aviso de capacidad de la base de datos (plan gratuito: 500 MB) ----------
export async function checkCapacity(sb) {
  let size = null;
  try { const { data, error } = await sb.rpc('kbt_db_size'); if (!error && data != null) size = Number(data); } catch {}
  if (size == null) return { ok: true, sent: false, reason: 'Falta la función kbt_db_size en Supabase (SQL del panel de salud).' };
  const pct = size / (500 * 1024 * 1024);
  const { data: fl } = await sb.from('site_flags').select('value').eq('key', 'db_alert_at').maybeSingle();
  const at = fl ? Number(fl.value) : 0;
  if (pct < 0.75) { if (at) await sb.from('site_flags').delete().eq('key', 'db_alert_at'); return { ok: true, sent: false, reason: `Base de datos al ${Math.round(pct * 100)}%.`, pct }; }
  if (pct < 0.8 || (at && Date.now() - at < 7 * DAY)) return { ok: true, sent: false, reason: `Base de datos al ${Math.round(pct * 100)}%.`, pct };
  const r = await discord(`Aviso: la base de datos de KBT Stats ha llegado al ${Math.round(pct * 100)}% del límite gratuito (${Math.round(size / 1048576)} MB de 500 MB). Conviene limpiar datos antiguos o revisar el plan.`);
  if (r.ok) await sb.from('site_flags').upsert({ key: 'db_alert_at', value: String(Date.now()) }, { onConflict: 'key' });
  return { ok: r.ok, sent: r.ok, reason: r.ok ? 'Aviso de capacidad enviado.' : r.reason, pct };
}
