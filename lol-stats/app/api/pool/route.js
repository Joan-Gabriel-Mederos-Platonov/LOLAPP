import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { canSeeData } from '@/lib/session';
import { loadStatic } from '@/lib/builds';
import { ROLES } from '@/lib/recommend';
import { rankPool, champNames } from '@/lib/pool';
import { WEB_QUEUES, eloValue } from '@/lib/queues';

export const dynamic = 'force-dynamic';
export const maxDuration = 20;

// Campeones recomendados de TU pool para la selección de campeón (app de escritorio KBT Builds).
// POST { puuid, role, vs: [Zed, ...], pool: [{ id: 'Ahri', key: 103, pts: 120000, lvl: 7 }] }
// No usa la clave de Riot: la maestría y la lista de campeones los lee la app del cliente del LoL.
// Solo cuenta Solo/Dúo, Flex y Ranked 5s.
const PER_CHAMP = 600;
const ALIASES = { fiddlesticks: ['Fiddlesticks', 'FiddleSticks'] };
const low = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');

// Partidas de un campeón en match_builds (las 600 más recientes), en caché 10 min
async function champRows(sb, champ, since) {
  const c = (globalThis.__KBT_POOL ||= new Map());
  const hit = c.get(champ);
  if (hit && Date.now() - hit.t < 600_000) return hit.rows;
  const names = ALIASES[low(champ)] || [champ];
  const { data, error } = await sb.from('match_builds').select('champion,position,win,foes').in('champion', names).neq('queue_id', 450).gte('game_start', since).order('game_start', { ascending: false }).limit(PER_CHAMP);
  if (error) throw error;
  if (c.size > 200) c.delete(c.keys().next().value);
  c.set(champ, { t: Date.now(), rows: data || [] });
  return data || [];
}

// Tus partidas clasificatorias de esta season (participants), en caché 5 min
async function ownRows(sb, puuid, since) {
  const c = (globalThis.__KBT_POOLOWN ||= new Map());
  const hit = c.get(puuid);
  if (hit && Date.now() - hit.t < 300_000) return hit.rows;
  let r5 = [];
  try { const { data: m } = await sb.from('meta').select('value').eq('key', 'r5_queue').maybeSingle(); r5 = String(m?.value || '').split(',').map(Number).filter(Boolean); } catch {}
  const q = (cols) => sb.from('participants').select(cols).eq('puuid', puuid).in('queue_id', [420, 440, ...r5]).gte('game_start', since).limit(2000);
  let { data, error } = await q('champion,position,win');
  if (error && /position/i.test(error.message)) ({ data, error } = await q('champion,win')); // por si falta la columna del rol
  if (error) throw error;
  if (c.size > 50) c.delete(c.keys().next().value);
  c.set(puuid, { t: Date.now(), rows: data || [] });
  return data || [];
}

export async function POST(req) {
  const sb = db();
  const gate = await canSeeData(req, sb);
  if (!gate.ok) {
    // Mantenimiento o bloqueo no son una sesión caducada: la app de escritorio no debe cerrar la sesión por ellos
    if (gate.reason === 'maintenance') return NextResponse.json({ error: 'La web está en mantenimiento. Vuelve a intentarlo cuando se quite.', maintenance: true }, { status: 503 });
    if (gate.reason === 'blocked') return NextResponse.json({ error: 'Demasiados intentos. Espera unos minutos.' }, { status: 429 });
    return NextResponse.json({ error: 'Inicia sesión como miembro.', locked: true }, { status: 401 });
  }
  try {
    const body = await req.json().catch(() => ({}));
    const dd = await loadStatic();
    if (!dd?.champs) return NextResponse.json({ ok: false, error: 'No se pudo cargar la lista de campeones de Riot.' }, { status: 503 });
    const since = new Date(process.env.SEASON_START || '2026-01-08').getTime();
    const role = ROLES.includes(body.role) ? body.role : '';
    const enemies = (Array.isArray(body.vs) ? body.vs : []).map(low).filter((s) => dd.champs[s]).slice(0, 5).map((s) => dd.champs[s].id);
    const puuid = /^[\w-]{40,100}$/.test(String(body.puuid || '')) ? String(body.puuid) : '';
    const own = puuid ? await ownRows(sb, puuid, since) : [];

    // Pool = maestría que manda la app (máx. 20) + lo que más has jugado esta season (máx. 8 más)
    const pool = new Map();
    for (const p of (Array.isArray(body.pool) ? body.pool : []).slice(0, 20)) {
      const c = dd.champs[low(p?.id)];
      if (c) pool.set(c.id, { id: c.id, key: Number(p.key) || null, pts: Number(p.pts) || 0, lvl: Number(p.lvl) || 0 });
    }
    const allowed = Array.isArray(body.pickable) ? new Set(body.pickable.map(low)) : null;
    const played = {};
    for (const r of own) played[low(r.champion)] = (played[low(r.champion)] || 0) + 1;
    for (const l of Object.keys(played).sort((a, b) => played[b] - played[a]).slice(0, 8)) {
      const c = dd.champs[l];
      if (c && !pool.has(c.id) && (!allowed || allowed.has(l))) pool.set(c.id, { id: c.id, pts: 0, lvl: 0 });
    }
    if (!pool.size) return NextResponse.json({ ok: true, list: [], own: own.length });

    // Partidas de cada campeón del pool (de 5 en 5 para no saturar Supabase)
    const ids = [...pool.keys()];
    const rows = [];
    for (let i = 0; i < ids.length; i += 5) {
      const part = await Promise.all(ids.slice(i, i + 5).map((id) => champRows(sb, id, since)));
      for (const p of part) rows.push(...p);
    }
    const list = rankPool({ pool: [...pool.values()], role, enemies, rows, own, dd, names: champNames(dd) }).slice(0, 8);
    return NextResponse.json({ ok: true, list, own: own.length });
  } catch (e) {
    console.error('pool', e);
    return NextResponse.json({ ok: false, error: 'No se pudieron calcular tus campeones ahora mismo.' }, { status: 500 });
  }
}

// Resumen de KBT Stats para la pantalla principal de la app: GET /api/pool?me=<puuid>
// Season actual. Totales y campeones: solo Solo/Dúo, Flex y Ranked 5s. «Por modo» añade Normal y Clash. ARAM no cuenta.
// Puesto en el ranking KBT: por Solo/Dúo entre las cuentas principales del grupo. En caché 5 min por jugador.
export async function GET(req) {
  const sb = db();
  const gate = await canSeeData(req, sb);
  if (!gate.ok) {
    if (gate.reason === 'maintenance') return NextResponse.json({ error: 'La web está en mantenimiento.', maintenance: true }, { status: 503 });
    if (gate.reason === 'blocked') return NextResponse.json({ error: 'Demasiados intentos. Espera unos minutos.' }, { status: 429 });
    return NextResponse.json({ error: 'Inicia sesión como miembro.', locked: true }, { status: 401 });
  }
  const puuid = new URL(req.url).searchParams.get('me') || '';
  if (!/^[\w-]{20,100}$/.test(puuid)) return NextResponse.json({ ok: false, error: 'Falta el jugador.' }, { status: 400 });
  const c = (globalThis.__KBT_ME ||= new Map());
  const hit = c.get(puuid);
  if (hit && Date.now() - hit.t < 300_000) return NextResponse.json(hit.body);
  try {
    const since = new Date(process.env.SEASON_START || '2026-01-08').getTime();
    const { data: pl } = await sb.from('players').select('id,game_name,parent_id').eq('puuid', puuid).maybeSingle();
    if (!pl) {
      const body = { ok: true, member: false };
      c.set(puuid, { t: Date.now(), body });
      return NextResponse.json(body);
    }
    let r5 = [];
    try { const { data: m } = await sb.from('meta').select('value').eq('key', 'r5_queue').maybeSingle(); r5 = String(m?.value || '').split(',').map(Number).filter(Boolean); } catch {}
    const ranked = new Set([420, 440, ...r5]);
    const { data: rows, error } = await sb.from('participants').select('champion,win,queue_id,kills,deaths,assists').eq('puuid', puuid).in('queue_id', [...WEB_QUEUES, ...r5]).gte('game_start', since).limit(3000);
    if (error) throw error;
    const tot = { g: 0, w: 0, k: 0, d: 0, a: 0 };
    const champs = {};
    const modes = {};
    for (const r of rows || []) {
      const mk = ranked.has(r.queue_id) && ![420, 440].includes(r.queue_id) ? 9000 : r.queue_id;
      const m = (modes[mk] ||= { q: mk, g: 0, w: 0 });
      m.g++; if (r.win) m.w++;
      if (!ranked.has(r.queue_id)) continue;
      tot.g++; if (r.win) tot.w++;
      tot.k += r.kills || 0; tot.d += r.deaths || 0; tot.a += r.assists || 0;
      const ch = (champs[r.champion] ||= { id: r.champion, g: 0, w: 0, k: 0, d: 0, a: 0 });
      ch.g++; if (r.win) ch.w++;
      ch.k += r.kills || 0; ch.d += r.deaths || 0; ch.a += r.assists || 0;
    }
    // Puesto en el grupo (Solo/Dúo), entre las cuentas principales
    let rank = null;
    try {
      const { data: groups } = await sb.from('groups').select('id').order('id').limit(1);
      const gid = groups?.[0]?.id;
      if (gid) {
        const { data: links } = await sb.from('group_players').select('player_id').eq('group_id', gid);
        const ids = (links || []).map((l) => l.player_id);
        const { data: mates } = ids.length ? await sb.from('players').select('id,ranks').in('id', ids) : { data: [] };
        const solo = (p) => eloValue((Array.isArray(p.ranks) ? p.ranks : []).find((e) => e.queueType === 'RANKED_SOLO_5x5'));
        const mine = (mates || []).find((p) => p.id === pl.id);
        if (mine && solo(mine) >= 0) {
          const list = (mates || []).map(solo).filter((v) => v >= 0).sort((a, b) => b - a);
          rank = { pos: list.indexOf(solo(mine)) + 1, of: list.length };
        }
      }
    } catch {}
    const body = {
      ok: true, member: true, name: pl.game_name, alt: !!pl.parent_id, rank, ...tot,
      champs: Object.values(champs).sort((a, b) => b.g - a.g).slice(0, 5),
      modes: Object.values(modes).sort((a, b) => b.g - a.g),
    };
    if (c.size > 50) c.delete(c.keys().next().value);
    c.set(puuid, { t: Date.now(), body });
    return NextResponse.json(body);
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}
