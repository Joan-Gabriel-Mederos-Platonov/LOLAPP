import { NextResponse } from 'next/server';
import { db, fetchAll } from '@/lib/supabase';
import { ALLOWED_QUEUES, R5_QUEUE, eloValue } from '@/lib/queues';
import { canSeeData } from '@/lib/session';
import { isAdmin } from '@/lib/auth';
import { buildSeries, valueAt, lpTotal, toMs } from '@/lib/social';
import { buildRecords, buildGoals, monthlyLp } from '@/lib/teamstats';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req) {
  try {
    return await compute(req);
  } catch (e) {
    console.error('stats error', e);
    return NextResponse.json({ error: String(e?.message || e), details: e?.details || e?.hint || null }, { status: 500 });
  }
}

// Franja semanal (lunes 0 ... domingo 6) x hora, en hora de Canarias
const TZ = process.env.APP_TZ || 'Atlantic/Canary';
const fmtSlot = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', hour: 'numeric', hourCycle: 'h23' });
const DAYS = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
const hourSlot = (ms) => {
  const parts = fmtSlot.formatToParts(new Date(ms));
  const wd = parts.find((x) => x.type === 'weekday')?.value;
  const h = Number(parts.find((x) => x.type === 'hour')?.value) % 24;
  return (DAYS[wd] ?? 0) * 24 + h;
};
const top5 = (m) => Object.entries(m).map(([name, v]) => ({ name, ...v })).sort((a, b) => b.games - a.games).slice(0, 5);

// Combos de campeones: partidas donde un equipo entero del grupo jugó junto. Se agrupan por campeones + rol.
const POS_ORDER = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
const posIdx = (r) => { const i = POS_ORDER.indexOf(r); return i < 0 ? 9 : i; };
function buildCombos(rows, size) {
  const teams = {};
  for (const r of rows) (teams[`${r.match_id}:${r.team_id}`] ||= []).push(r);
  const agg = {};
  for (const team of Object.values(teams)) {
    if (team.length !== size) continue; // dúo: justo 2 del grupo en el equipo; 5 jugadores: equipo completo
    const champs = team.map((r) => ({ c: r.champion, r: r.position || '' })).sort((a, b) => posIdx(a.r) - posIdx(b.r) || a.c.localeCompare(b.c));
    const key = champs.map((m) => `${m.r}:${m.c}`).join('|');
    const g = (agg[key] ||= { champs, games: 0, wins: 0 });
    g.games++; if (team[0].win) g.wins++;
  }
  return Object.values(agg).filter((g) => g.games >= 3).sort((a, b) => b.games - a.games || b.wins / b.games - a.wins / a.games).slice(0, 300);
}

// Por línea: rendimiento de cada campeón en partidas con el equipo completo del grupo (5 miembros)
function buildLines(rows, size) {
  const teams = {};
  for (const r of rows) (teams[`${r.match_id}:${r.team_id}`] ||= []).push(r);
  const agg = {};
  for (const team of Object.values(teams)) {
    if (team.length !== size) continue;
    for (const r of team) {
      if (!POS_ORDER.includes(r.position)) continue;
      const g = (agg[`${r.position}|${r.champion}`] ||= { r: r.position, c: r.champion, games: 0, wins: 0 });
      g.games++; if (r.win) g.wins++;
    }
  }
  const out = {};
  for (const pos of POS_ORDER) out[pos] = Object.values(agg).filter((g) => g.r === pos && g.games >= 2).sort((a, b) => b.games - a.games || b.wins - a.wins).slice(0, 60);
  return out;
}

async function compute(req) {
  const sb = db();
  // Solo miembros con sesión (o el administrador) pueden ver los datos
  const gate = await canSeeData(req, sb);
  if (!gate.ok) return NextResponse.json({ error: gate.reason === 'maintenance' ? 'La web está en mantenimiento.' : 'Web privada: inicia sesión como miembro.', locked: true, reason: gate.reason }, { status: 401 });
  const gid = Number(new URL(req.url).searchParams.get('group')) || null;

  // Caché corta en memoria: se reutiliza mientras no haya datos nuevos (cambia la última actualización
  // o la cola de partidas) y como mucho 60 s. El administrador siempre ve los datos recién calculados.
  const [{ data: lr }, { count: pending }] = await Promise.all([
    sb.from('meta').select('value').eq('key', 'last_refresh').maybeSingle(),
    sb.from('match_queue').select('*', { count: 'exact', head: true }),
  ]);
  const lastRefresh = lr ? Number(lr.value) : null;
  const sig = `${lastRefresh}|${pending || 0}`;
  const cache = (globalThis.__KBT_STATS ||= {});
  const hit = cache[gid || 0];
  if (hit && hit.sig === sig && Date.now() - hit.t < 60000 && !isAdmin(req)) return NextResponse.json(hit.body);

  const { data: groups } = await sb.from('groups').select('id,name').order('id');
  if (!groups?.length) return NextResponse.json({ groups: [], group: null });
  const group = groups.find((g) => g.id === gid) || groups[0];

  const { data: links } = await sb.from('group_players').select('player_id').eq('group_id', group.id);
  const ids = (links || []).map((l) => l.player_id);
  const COLS = 'id,game_name,tag_line,puuid,ranks,updated_at,mastery,parent_id';
  // Cuentas principales y secundarias (jugadores cuyo parent_id apunta a una principal del grupo), a la vez
  const [{ data: mains }, { data: alts }] = ids.length
    ? await Promise.all([
        sb.from('players').select(COLS).in('id', ids).order('id'),
        sb.from('players').select(COLS).in('parent_id', ids).order('id'),
      ])
    : [{ data: [] }, { data: [] }];
  const players = [...mains, ...(alts || [])]; // todas las cuentas

  const seasonStartMs = new Date(process.env.SEASON_START || '2026-01-08').getTime();
  const puuids = players.map((p) => p.puuid).filter(Boolean);
  const BASE = 'match_id,puuid,team_id,win,champion,queue_id,game_start,kills,deaths,assists';
  const loadRows = (cols) => fetchAll(() => sb.from('participants').select(cols).in('puuid', puuids).in('queue_id', ALLOWED_QUEUES).gte('game_start', seasonStartMs).order('match_id').order('puuid'));
  let rows = [];
  if (puuids.length) {
    try { rows = await loadRows(`${BASE},position`); } catch { rows = await loadRows(BASE); } // sin mejoras-3.sql aún no existe "position"
  }
  // Ranked 5s: /api/refresh guarda su número de cola real al detectarla; aquí sus partidas se reúnen en la cola virtual R5_QUEUE
  let r5ids = [];
  try { const { data: m } = await sb.from('meta').select('value').eq('key', 'r5_queue').maybeSingle(); r5ids = String(m?.value || '').split(',').map(Number).filter(Boolean); } catch {}
  if (puuids.length && r5ids.length) {
    const r5rows = await fetchAll(() => sb.from('participants').select(`${BASE},position`).in('puuid', puuids).in('queue_id', r5ids).gte('game_start', seasonStartMs).order('match_id').order('puuid')).catch(() => []);
    for (const r of r5rows) rows.push({ ...r, queue_id: R5_QUEUE });
  }

  const teamC = {};
  const byPuuid = {};
  for (const p of players.filter((p) => p.puuid)) byPuuid[p.puuid] = { id: p.id, name: `${p.game_name}#${p.tag_line}`, ranks: p.ranks || [], mastery: p.mastery || [], parent: p.parent_id || null, _g: [], roles: {}, hg: new Array(168).fill(0), hw: new Array(168).fill(0), modes: {}, champs: {}, champsQ: {}, games: 0, wins: 0, k: 0, d: 0, a: 0 };

  for (const r of rows) {
    const p = byPuuid[r.puuid];
    if (!p) continue;
    p.games++; if (r.win) p.wins++;
    { const tc = ((teamC[r.queue_id] ||= {})[r.champion] ||= { games: 0, wins: 0, k: 0, d: 0, a: 0 }); tc.games++; if (r.win) tc.wins++; tc.k += r.kills || 0; tc.d += r.deaths || 0; tc.a += r.assists || 0; }
    p._g.push({ t: Number(r.game_start), w: !!r.win, c: r.champion, k: r.kills || 0, d: r.deaths || 0, a: r.assists || 0, q: r.queue_id });
    if (r.position) p.roles[r.position] = (p.roles[r.position] || 0) + 1;
    const hk = hourSlot(Number(r.game_start)); p.hg[hk]++; if (r.win) p.hw[hk]++;
    p.k += r.kills || 0; p.d += r.deaths || 0; p.a += r.assists || 0;
    const m = (p.modes[r.queue_id] ||= { games: 0, wins: 0 });
    m.games++; if (r.win) m.wins++;
    const c = (p.champs[r.champion] ||= { games: 0, wins: 0, k: 0, d: 0, a: 0 });
    c.k += r.kills || 0; c.d += r.deaths || 0; c.a += r.assists || 0;
    const cq = ((p.champsQ[r.queue_id] ||= {})[r.champion] ||= { games: 0, wins: 0, k: 0, d: 0, a: 0 });
    cq.games++; if (r.win) cq.wins++; cq.k += r.kills || 0; cq.d += r.deaths || 0; cq.a += r.assists || 0;
    c.games++; if (r.win) c.wins++;
  }

  // Duos: partidas donde dos miembros del grupo estaban en el mismo equipo
  const teams = {};
  for (const r of rows) if (byPuuid[r.puuid]) (teams[`${r.match_id}:${r.team_id}`] ||= []).push(r);
  const duoMap = {}; // 'all' y por cola
  const add = (key, a, b, win) => {
    const [x, y] = a < b ? [a, b] : [b, a];
    const k = `${x}|${y}`;
    const d = (duoMap[key] ||= {})[k] ||= { a: x, b: y, games: 0, wins: 0 };
    d.games++; if (win) d.wins++;
  };
  for (const team of Object.values(teams)) {
    if (team.length < 2) continue;
    for (let i = 0; i < team.length; i++) for (let j = i + 1; j < team.length; j++) {
      add('all', team[i].puuid, team[j].puuid, team[i].win);
      add(String(team[i].queue_id), team[i].puuid, team[j].puuid, team[i].win);
    }
  }
  const nameOf = (u) => byPuuid[u]?.name || u;
  const duos = Object.fromEntries(Object.entries(duoMap).map(([q, m]) => [
    q, Object.values(m).map((d) => ({ a: nameOf(d.a), b: nameOf(d.b), games: d.games, wins: d.wins })),
  ]));

  // Combos de campeones (Solo/Dúo en pareja, Flex y Ranked 5s con equipo completo)
  let combos = { duo: [], flex: [], r5: [], r5Known: false };
  try {
    const r5r = rows.filter((r) => r.queue_id === R5_QUEUE);
    combos = {
      duo: buildCombos(rows.filter((r) => r.queue_id === 420), 2),
      flex: buildCombos(rows.filter((r) => r.queue_id === 440), 5),
      r5: buildCombos(r5r, 5),
      r5Known: r5ids.length > 0,
      lines: { flex: buildLines(rows.filter((r) => r.queue_id === 440), 5), r5: buildLines(r5r, 5) },
    };
  } catch (e) { console.error('combos', e); }

  const extras = (p) => {
    const g = [...p._g].sort((x, y) => y.t - x.t); // más recientes primero
    const recent = g.slice(0, 10).map((x) => ({ w: x.w, c: x.c, k: x.k, d: x.d, a: x.a, q: x.q, t: x.t }));
    let cur = 0; const curType = g[0] ? g[0].w : null;
    for (const x of g) { if (x.w === curType) cur++; else break; }
    let best = 0, run = 0;
    for (const x of [...g].reverse()) { if (x.w) { run++; if (run > best) best = run; } else run = 0; }
    const wk = g.filter((x) => x.t >= Date.now() - 7 * 86400000);
    return { recent, streak: g.length ? { win: curType, n: cur } : null, bestStreak: best, week: { games: wk.length, wins: wk.filter((x) => x.w).length } };
  };
  const gamesById = {}; // partidas de cada cuenta, para récords y objetivos
  for (const p of Object.values(byPuuid)) gamesById[p.id] = p._g;
  const built = Object.values(byPuuid).map((p) => {
    const { _g, ...rest } = p;
    return {
      ...rest,
      ...extras(p),
      champs: top5(p.champs),
      champsQ: Object.fromEntries(Object.entries(p.champsQ).map(([q, m]) => [q, top5(m)])),
    };
  });
  // Cada principal lleva su secundaria dentro (campo "alt")
  const altByParent = Object.fromEntries(built.filter((p) => p.parent).map((p) => [p.parent, p]));
  // Datos combinados de principal + secundaria (premios, récords, comparador...)
  const mergeChamps = (list) => {
    const m = {};
    for (const c of list) { const t = (m[c.name] ||= { name: c.name, games: 0, wins: 0, k: 0, d: 0, a: 0 }); t.games += c.games; t.wins += c.wins; t.k += c.k; t.d += c.d; t.a += c.a; }
    return Object.values(m).sort((a, b) => b.games - a.games).slice(0, 5);
  };
  const combined = (p, alt) => {
    const ga = [...(gamesById[p.id] || []), ...(alt ? gamesById[alt.id] || [] : [])];
    const x = alt ? [p, alt] : [p];
    const e = extras({ _g: ga });
    return { streak: e.streak, bestStreak: e.bestStreak, week: e.week, games: x.reduce((a, y) => a + y.games, 0), wins: x.reduce((a, y) => a + y.wins, 0), k: x.reduce((a, y) => a + y.k, 0), d: x.reduce((a, y) => a + y.d, 0), a: x.reduce((a, y) => a + y.a, 0), champs: mergeChamps(x.flatMap((y) => y.champs)) };
  };
  const out = built.filter((p) => !p.parent).map((p) => { const alt = altByParent[p.id] || null; return { ...p, alt, all: combined(p, alt) }; });
  // Historial de LP (por jugador y cola) y temporadas guardadas
  const pidAll = players.map((p) => p.id);
  const lp = {};
  let seasons = [];
  if (pidAll.length) {
    // Historial paginado (Supabase corta en 1000 filas por petición) y temporadas guardadas, a la vez
    const histP = fetchAll(() => sb.from('lp_history').select('player_id,queue_type,tier,rank,lp,at').in('player_id', pidAll).order('at').order('player_id')).catch(() => []);
    const snapsP = sb.from('season_snapshots').select('label,player_id,player_name,ranks,saved_at').in('player_id', pidAll).order('saved_at', { ascending: false });
    const [hist, { data: snaps, error: se }] = await Promise.all([histP, snapsP]);
    for (const h of hist || []) {
      const q = h.queue_type === 'RANKED_SOLO_5x5' ? 420 : h.queue_type === 'RANKED_PREMADE_5x5' ? R5_QUEUE : 440;
      const pl = (lp[h.player_id] ||= { 420: [], 440: [], [R5_QUEUE]: [] });
      pl[q].push([h.at, eloValue({ tier: h.tier, rank: h.rank, leaguePoints: h.lp }), h.tier, h.rank, h.lp]);
    }
    if (!se) {
      const by = {};
      for (const r of snaps || []) {
        const e = (by[r.label] ||= { label: r.label, saved_at: r.saved_at, rows: [] });
        const f = (qt) => (r.ranks || []).find((x) => x.queueType === qt) || null;
        e.rows.push({ name: r.player_name, solo: f('RANKED_SOLO_5x5'), flex: f('RANKED_FLEX_SR') });
      }
      seasons = Object.values(by).sort((a, b) => b.saved_at - a.saved_at);
    }
  }
  const teamChamps = Object.fromEntries(Object.entries(teamC).map(([q, m]) => [q, Object.entries(m).map(([name, v]) => ({ name, ...v })).filter((c) => c.games >= 3).sort((a, b) => b.games - a.games).slice(0, 80)]));
  const withLp = (p) => ({ ...p, lp: { 420: [], 440: [], [R5_QUEUE]: [], ...(lp[p.id] || {}) } });
  const out2 = out.map((p) => ({ ...withLp(p), alt: p.alt ? withLp(p.alt) : null }));

  // Récords con fecha y objetivos del mes (se calculan con las partidas de todas las cuentas del grupo)
  let records = [], goals = null;
  try {
    const members = out.map((p) => ({ id: p.id, games: [...(gamesById[p.id] || []), ...(p.alt ? gamesById[p.alt.id] || [] : [])] }));
    records = buildRecords(members);
    const acc = Object.fromEntries(out.map((p) => [p.id, [p.id, ...(p.alt ? [p.alt.id] : [])]]));
    const hrows = Object.values(lp).length ? Object.entries(lp).flatMap(([pid, q]) => (q[420] || []).map((h) => ({ pid: Number(pid), ms: toMs(h[0]), v: lpTotal(h[2], h[3], h[4]), w: 0 }))).filter((r) => r.v != null && Number.isFinite(r.ms)).sort((a, b) => a.ms - b.ms) : [];
    const lpNet = monthlyLp(buildSeries(hrows, acc), out.map((p) => p.id), valueAt);
    goals = buildGoals(Object.values(gamesById).flat().map((x) => ({ t: x.t, w: x.w, k: x.k, d: x.d, a: x.a })), lpNet);
  } catch (e) { console.error('records/goals', e); }
  const unresolved = players.filter((p) => !p.puuid).map((p) => `${p.game_name}#${p.tag_line}`);

  const body = { groups, group, records, goals, players: out2, duos, combos, seasons, teamChamps, pending: pending || 0, unresolved, seasonStart: seasonStartMs, lastRefresh };
  cache[gid || 0] = { sig, t: Date.now(), body };
  return NextResponse.json(body);
}
