import { NextResponse } from 'next/server';
import { db, fetchAll } from '@/lib/supabase';
import { ALLOWED_QUEUES } from '@/lib/queues';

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

const top5 = (m) => Object.entries(m).map(([name, v]) => ({ name, ...v })).sort((a, b) => b.games - a.games).slice(0, 5);

async function compute(req) {
  const sb = db();
  const gid = Number(new URL(req.url).searchParams.get('group')) || null;

  const { data: groups } = await sb.from('groups').select('id,name').order('id');
  if (!groups?.length) return NextResponse.json({ groups: [], group: null });
  const group = groups.find((g) => g.id === gid) || groups[0];

  const { data: links } = await sb.from('group_players').select('player_id').eq('group_id', group.id);
  const ids = (links || []).map((l) => l.player_id);
  const COLS = 'id,game_name,tag_line,puuid,ranks,updated_at,mastery,parent_id';
  const { data: mains } = ids.length
    ? await sb.from('players').select(COLS).in('id', ids).order('id')
    : { data: [] };
  // Cuentas secundarias: jugadores cuyo parent_id apunta a una principal del grupo
  const { data: alts } = ids.length
    ? await sb.from('players').select(COLS).in('parent_id', ids).order('id')
    : { data: [] };
  const players = [...mains, ...(alts || [])]; // todas las cuentas
  const mainSet = new Set(mains.map((p) => p.puuid).filter(Boolean));

  const seasonStartMs = new Date(process.env.SEASON_START || '2026-01-08').getTime();
  const puuids = players.map((p) => p.puuid).filter(Boolean);
  const rows = puuids.length
    ? await fetchAll(() => sb.from('participants').select('match_id,puuid,team_id,win,champion,queue_id,game_start,kills,deaths,assists').in('puuid', puuids).in('queue_id', ALLOWED_QUEUES).gte('game_start', seasonStartMs).order('match_id').order('puuid'))
    : [];

  const byPuuid = {};
  for (const p of players.filter((p) => p.puuid)) byPuuid[p.puuid] = { id: p.id, name: `${p.game_name}#${p.tag_line}`, ranks: p.ranks || [], mastery: p.mastery || [], parent: p.parent_id || null, modes: {}, champs: {}, champsQ: {}, games: 0, wins: 0, k: 0, d: 0, a: 0 };

  for (const r of rows) {
    const p = byPuuid[r.puuid];
    if (!p) continue;
    p.games++; if (r.win) p.wins++;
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
  for (const r of rows) if (mainSet.has(r.puuid)) (teams[`${r.match_id}:${r.team_id}`] ||= []).push(r);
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

  const built = Object.values(byPuuid).map((p) => ({
    ...p,
    champs: top5(p.champs),
    champsQ: Object.fromEntries(Object.entries(p.champsQ).map(([q, m]) => [q, top5(m)])),
  }));
  // Cada principal lleva su secundaria dentro (campo "alt")
  const altByParent = Object.fromEntries(built.filter((p) => p.parent).map((p) => [p.parent, p]));
  const out = built.filter((p) => !p.parent).map((p) => ({ ...p, alt: altByParent[p.id] || null }));
  const { count: pending } = await sb.from('match_queue').select('*', { count: 'exact', head: true });
  const unresolved = players.filter((p) => !p.puuid).map((p) => `${p.game_name}#${p.tag_line}`);

  const { data: lr } = await sb.from('meta').select('value').eq('key', 'last_refresh').maybeSingle();
  const lastRefresh = lr ? Number(lr.value) : null;
  return NextResponse.json({ groups, group, players: out, duos, pending: pending || 0, unresolved, seasonStart: seasonStartMs, lastRefresh });
}
