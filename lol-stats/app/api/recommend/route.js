import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { canSeeData } from '@/lib/session';
import { loadStatic } from '@/lib/builds';
import { recommend, recDict, similarChamps, ROLES } from '@/lib/recommend';

export const dynamic = 'force-dynamic';
export const maxDuration = 20;

// Recomendador: /api/recommend?champ=Ahri&role=MIDDLE&vs=Zed,LeeSin,Jinx,Thresh,Ornn
// Devuelve runas (también en formato del cliente del LoL), hechizos, botas, objetos núcleo y situacionales, y consejos.
// Solo usa Solo/Dúo, Flex y Ranked 5s (es lo único que guarda match_builds).
const COLS = 'champion,position,win,foes,build,game_start,queue_id';
let withSkills = true; // la columna skills llega con habilidades.sql; sin ella se pide sin orden de habilidades
const ARAM = 450;
const MAX_OWN = 3000, MAX_SIMILAR = 1500;
const ALIASES = { fiddlesticks: ['Fiddlesticks', 'FiddleSticks'] }; // Riot escribe este nombre de dos formas

// q: 'sr' = Grieta (clasificatorias) · 'aram' = Abismo de los Lamentos
async function rowsFor(sb, names, limit, since, q = 'sr') {
  const all = names.flatMap((n) => ALIASES[n.toLowerCase()] || [n]);
  // Hasta 1000 filas por consulta: se piden por páginas, de la más reciente a la más antigua
  const out = [];
  for (let from = 0; from < limit; from += 1000) {
    const page = (cols) => {
      let qb = sb.from('match_builds').select(cols).in('champion', all).gte('game_start', since);
      qb = q === 'aram' ? qb.eq('queue_id', ARAM) : qb.neq('queue_id', ARAM);
      return qb.order('game_start', { ascending: false }).range(from, Math.min(from + 999, limit - 1));
    };
    let { data, error } = await page(withSkills ? `${COLS},skills` : COLS);
    if (error && withSkills && /skills/i.test(error.message || '')) { withSkills = false; ({ data, error } = await page(COLS)); }
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

// Caché en memoria por campeón (10 min): la app de escritorio preguntará en cada selección de campeón
async function loadChamp(sb, champ, dd, mode = '') {
  const c = (globalThis.__KBT_REC ||= new Map());
  const ck = `${champ}|${mode}`;
  const hit = c.get(ck);
  if (hit && Date.now() - hit.t < 600_000) return hit.rows;
  const since = new Date(process.env.SEASON_START || '2026-01-08').getTime();
  let rows;
  if (mode === 'aram') {
    // ARAM: sus partidas de ARAM; si hay pocas, las de campeones parecidos en ARAM y las suyas de la Grieta (pesan menos)
    rows = await rowsFor(sb, [champ], MAX_OWN, since, 'aram');
    if (rows.length < 15) rows = rows.concat(await rowsFor(sb, similarChamps(champ, dd), MAX_SIMILAR, since, 'aram'));
    if (rows.filter((r) => r.champion === champ).length < 15) rows = rows.concat(await rowsFor(sb, [champ], 1000, since, 'sr'));
  } else {
    rows = await rowsFor(sb, [champ], MAX_OWN, since);
    if (rows.length < 15) rows = rows.concat(await rowsFor(sb, similarChamps(champ, dd), MAX_SIMILAR, since));
  }
  if (c.size > 60) c.delete(c.keys().next().value);
  c.set(ck, { t: Date.now(), rows });
  return rows;
}

// Cuántas partidas antiguas quedan por añadir al aprendizaje (relleno lento del cron). Se guarda 5 min.
async function pendingOld(sb) {
  const c = (globalThis.__KBT_RECPEND ||= {});
  if (c.t && Date.now() - c.t < 300_000) return c.n;  // (c.l = total aprendido, se lee aparte)
  let n = null;
  try {
    const { data: st } = await sb.from('meta').select('key,value').in('key', ['allbuilds_backfill', 'allbuilds_cursor', 'r5_queue']);
    const m = Object.fromEntries((st || []).map((r) => [r.key, r.value]));
    if (m.allbuilds_backfill === 'done') n = 0;
    else {
      const qs = [420, 440, ...String(m.r5_queue || '').split(',').map(Number).filter(Boolean)];
      const since = new Date(process.env.SEASON_START || '2026-01-08').getTime();
      const { count } = await sb.from('matches').select('match_id', { count: 'exact', head: true }).in('queue_id', qs).gte('game_start', since).lt('game_start', Number(m.allbuilds_cursor) || Date.now());
      n = count ?? null;
    }
  } catch {}
  // Total de builds aprendidas (todas las partidas, todos los jugadores)
  let learned = null;
  try { const { count } = await sb.from('match_builds').select('match_id', { count: 'exact', head: true }); learned = count ?? null; } catch {}
  c.n = n; c.l = learned; c.t = Date.now();
  return n;
}

export async function GET(req) {
  const sb = db();
  const gate = await canSeeData(req, sb);
  if (!gate.ok) {
    // Mantenimiento o bloqueo no son una sesión caducada: la app de escritorio no debe cerrar la sesión por ellos
    if (gate.reason === 'maintenance') return NextResponse.json({ error: 'La web está en mantenimiento. Vuelve a intentarlo cuando se quite.', maintenance: true }, { status: 503 });
    if (gate.reason === 'blocked') return NextResponse.json({ error: 'Demasiados intentos. Espera unos minutos.' }, { status: 429 });
    return NextResponse.json({ error: 'Inicia sesión como miembro para usar el recomendador.', locked: true }, { status: 401 });
  }
  try {
    const url = new URL(req.url);
    // Solo el progreso del aprendizaje (para mostrarlo sin elegir campeón)
    if (url.searchParams.get('status')) {
      const pendingOldN = await pendingOld(sb);
      return NextResponse.json({ ok: true, learned: globalThis.__KBT_RECPEND?.l ?? null, pendingOld: pendingOldN });
    }
    const dd = await loadStatic();
    if (!dd?.champs) return NextResponse.json({ ok: false, error: 'No se pudo cargar la lista de campeones de Riot. Prueba en un momento.' }, { status: 503 });
    const want = String(url.searchParams.get('champ') || '').toLowerCase().replace(/[^a-z]/g, '');
    const champ = dd.champs[want]?.id;
    if (!champ) return NextResponse.json({ ok: false, error: 'Elige un campeón.' }, { status: 400 });
    const role = ROLES.includes(url.searchParams.get('role')) ? url.searchParams.get('role') : '';
    const enemies = String(url.searchParams.get('vs') || '').split(',').map((s) => s.toLowerCase().replace(/[^a-z]/g, '')).filter((s) => dd.champs[s]).slice(0, 5).map((s) => dd.champs[s].id);
    const mode = url.searchParams.get('mode') === 'aram' ? 'aram' : '';
    const rows = await loadChamp(sb, champ, dd, mode);
    const rec = recommend({ champ, role: mode ? '' : role, enemies, rows, dd, mode });
    rec.pendingOld = await pendingOld(sb);
    rec.learned = globalThis.__KBT_RECPEND?.l ?? null;
    return NextResponse.json({ ok: true, rec, dict: recDict(rec, dd), ver: dd.ver });
  } catch (e) {
    console.error('recommend', e);
    const noTable = /match_builds/i.test(String(e?.message || e?.details || ''));
    return NextResponse.json({ ok: false, setup: noTable, error: noTable ? 'Falta ejecutar builds-todos.sql en Supabase.' : 'No se pudo calcular la recomendación ahora mismo.' }, { status: noTable ? 200 : 500 });
  }
}
