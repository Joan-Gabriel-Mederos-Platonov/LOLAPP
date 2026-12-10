import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { canSeeData } from '@/lib/session';
import { loadStatic } from '@/lib/builds';
import { ROLES } from '@/lib/recommend';
import { rankPool, champNames } from '@/lib/pool';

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
