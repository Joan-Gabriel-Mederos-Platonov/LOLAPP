import { NextResponse } from 'next/server';
import { db, fetchAll } from '@/lib/supabase';
import { getAccount, getLeagueEntries, getMatchIds, getMatchIdsByQueue, getMatch, getTimeline, getTopMastery, riotRoom } from '@/lib/riot';
import { readLive, checkLive } from '@/lib/live';
import { isCron, isAdmin } from '@/lib/auth';
import { ALLOWED_QUEUES, WEB_QUEUES } from '@/lib/queues';
import { canSeeData, getSession } from '@/lib/session';
import { adminGuard, BLOCKED_MSG } from '@/lib/guard';
import { packBuild, allBuildRows } from '@/lib/builds';
import { skillsFromTimeline } from '@/lib/skills';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const BUDGET_MS = 38_000; // visitantes y admin: margen antes del límite de la función
const CRON_BUDGET_MS = 22_000; // cron-job.org corta a los 30 s y desactiva el job tras 25 fallos seguidos
const MANUAL_COOLDOWN_MS = 2 * 60_000; // botón «Actualizar»: como mucho una búsqueda en Riot cada 2 min para toda la web

// Historial de LP. El aviso de subida de división lo hace /api/alerts (un solo mensaje por ascenso, sin duplicados).
const QT = ['RANKED_SOLO_5x5', 'RANKED_FLEX_SR', 'RANKED_PREMADE_5x5'];
async function trackElo(sb, p, entries) {
  try {
    const prevRanks = Array.isArray(p.ranks) ? p.ranks : [];
    const rows = [];
    for (const qt of QT) {
      const now = entries.find((e) => e.queueType === qt);
      if (!now) continue;
      const before = prevRanks.find((e) => e.queueType === qt);
      const same = before && before.tier === now.tier && before.rank === now.rank && before.leaguePoints === now.leaguePoints;
      if (same) continue;
      rows.push({ player_id: p.id, queue_type: qt, tier: now.tier, rank: now.rank, lp: now.leaguePoints, wins: now.wins, losses: now.losses, at: Math.floor(Date.now() / 1000) });
    }
    if (rows.length) await sb.from('lp_history').insert(rows);
  } catch (e) { console.error('trackElo', e?.message || e); }
}

const seasonStartSec = () => Math.floor(new Date(process.env.SEASON_START || '2026-01-08').getTime() / 1000);

export async function GET(req) {
  return run(req);
}
export async function POST(req) {
  return run(req);
}

async function run(req) {
  const ctx = { held: false };
  try {
    return await runInner(req, ctx);
  } catch (e) {
    console.error('refresh error', e);
    // Se guarda el último error: /api/alerts lo incluye en el aviso si los datos llevan horas sin actualizarse
    try { await db().from('meta').upsert({ key: 'refresh_error', value: JSON.stringify({ at: Date.now(), msg: String(e?.message || e).slice(0, 300) }) }); } catch {}
    // Para el cron siempre respondemos 200 (p. ej. clave de Riot caducada), así cron-job.org no cuenta fallos ni se desactiva
    return NextResponse.json({ error: String(e?.message || e) }, { status: isCron(req) ? 200 : 500 });
  } finally {
    if (ctx.held) { try { await db().from('meta').upsert({ key: 'refresh_lock', value: '0' }); } catch {} }
  }
}

async function runInner(req, ctx) {
  const t0 = Date.now();
  const elapsed = () => Date.now() - t0;
  const sb = db();
  const guard = await adminGuard(req, sb);
  if (guard.blocked) return NextResponse.json({ error: BLOCKED_MSG }, { status: 429 });
  const cron = isCron(req);
  const privileged = cron || isAdmin(req);
  const manual = !cron; // botón «Actualizar» (miembros y administrador)
  const budget = cron ? CRON_BUDGET_MS : BUDGET_MS;
  const timeLeft = () => budget - elapsed();

  // Diagnóstico (solo administrador/cron): /api/refresh?key=...&diag=Zacker compara lo que Riot lista con lo guardado
  const diagName = new URL(req.url).searchParams.get('diag');
  if (diagName && privileged) return NextResponse.json(await diagnose(sb, diagName, new URL(req.url).searchParams.get('desde')));

  // Solo miembros con sesión (o administrador / cron) pueden gastar cuota de Riot
  if (!privileged) {
    const gate = await canSeeData(req, sb);
    if (gate.reason === 'maintenance') return NextResponse.json({ error: 'La web está en mantenimiento.' }, { status: 503 });
    const s = await getSession(req, sb).catch(() => null);
    if (!s) return NextResponse.json({ error: 'Inicia sesión como miembro para buscar partidas nuevas.' }, { status: 401 });
  }

  // Candado: una sola actualización a la vez (el cron no se bloquea a sí mismo, solo respeta a los demás 45 s)
  const { data: lk } = await sb.from('meta').select('value').eq('key', 'refresh_lock').maybeSingle();
  if (lk && Date.now() - Number(lk.value) < 45_000) {
    const { count: pend } = await sb.from('match_queue').select('*', { count: 'exact', head: true });
    return NextResponse.json({ skipped: true, busy: true, pending: pend || 0, message: 'Ya se está actualizando. Espera unos segundos.' });
  }

  // Enfriamiento del botón: como mucho una búsqueda cada 2 min para toda la web (salvo si quedan partidas por descargar).
  // Dentro de esos 2 min los datos ya están recién comprobados: se responde «al día» sin gastar cuota de Riot.
  const { count: pendingBefore } = await sb.from('match_queue').select('*', { count: 'exact', head: true });
  if (manual && !pendingBefore) {
    const { data: mm } = await sb.from('meta').select('key,value').in('key', ['last_manual', 'last_cron']);
    const mv = Object.fromEntries((mm || []).map((r) => [r.key, Number(r.value)]));
    if (mv.last_manual && Date.now() - mv.last_manual < MANUAL_COOLDOWN_MS) {
      const lv = await readLive(sb);
      return NextResponse.json({ skipped: true, upToDate: true, pending: 0, checkedAt: mv.last_manual, nextAuto: nextAutoOf(mv.last_cron), live: lv?.live || null });
    }
  }
  await sb.from('meta').upsert({ key: 'refresh_lock', value: String(Date.now()) });
  ctx.held = true;

  const { data: players, error } = await sb.from('players').select('*');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const log = [];

  // 1) Resolver PUUID de jugadores nuevos
  for (const p of players.filter((p) => !p.puuid)) {
    if (timeLeft() < 5000) break;
    let acc = await getAccount(p.game_name, p.tag_line);
    const collapsed = p.game_name.replace(/\s+/g, ' ').trim();
    if (!acc && collapsed !== p.game_name) acc = await getAccount(collapsed, p.tag_line);
    if (acc) {
      p.puuid = acc.puuid;
      await sb.from('players').update({ puuid: acc.puuid, game_name: acc.gameName, tag_line: acc.tagLine }).eq('id', p.id);
      p.game_name = acc.gameName;
      p.tag_line = acc.tagLine;
    } else log.push(`No encontrado: ${p.game_name}#${p.tag_line}`);
  }
  const tracked = players.filter((p) => p.puuid);
  const trackedSet = new Set(tracked.map((p) => p.puuid));
  const floor = seasonStartSec();
  const touched = new Set(); // puuid de quien tiene partidas nuevas en esta pasada (su elo se renueva al momento)

  // Ranked 5s: su número de cola no está en la lista fija; se descubre solo (equipo completo del grupo en una cola desconocida) y se guarda aquí
  let r5ids = [];
  try { const { data: r5m } = await sb.from('meta').select('value').eq('key', 'r5_queue').maybeSingle(); r5ids = String(r5m?.value || '').split(',').map(Number).filter(Boolean); } catch {}
  const r5 = { get: () => r5ids, add: async (q) => { r5ids = [...r5ids, q]; await sb.from('meta').upsert({ key: 'r5_queue', value: r5ids.join(',') }); } };

  let processed = 0, newGames = 0, queueLen = 0, liveOut = null;

  if (manual) {
    // ── Botón «Actualizar»: primero lo que se ve al momento, a ritmo rápido ──
    // a) Partidas nuevas de TODAS las cuentas (4 a la vez). Solo se salta una cuenta comprobada hace menos de 1 min.
    const order = [...tracked].sort((x, y) => (x.ids_synced_at || 0) - (y.ids_synced_at || 0));
    for (let i = 0; i < order.length; i += 4) {
      if (timeLeft() < 20_000) break;
      await Promise.all(order.slice(i, i + 4).map((p) => syncIds(sb, p, floor, timeLeft, 60, true)));
    }
    // b) Quién está en partida ahora mismo
    //    (si se comprobó hace menos de 1 min, p. ej. en la tanda anterior de una descarga larga, se reutiliza)
    const lv = await readLive(sb);
    if (lv && Date.now() - lv.at < 60_000) liveOut = lv;
    else if (riotRoom() > tracked.length) liveOut = await checkLive(sb, { fast: true, deadline: t0 + budget - 15_000, players: tracked.map((p) => ({ id: p.id, puuid: p.puuid })) }).catch(() => null);
    // c) Descargar las partidas nuevas. Si son pocas, a ritmo rápido; si hay una cola grande (cuenta nueva), a ritmo lento y por tandas
    const { data: queue } = await sb.from('match_queue').select('match_id').limit(300);
    queueLen = (queue || []).length;
    const fast = queueLen <= 25;
    ({ processed, newGames } = await processQueue(sb, queue || [], { trackedSet, r5, timeLeft, fast, touched }));
    // d) Elo (LP, división) de quien acaba de jugar
    for (const p of tracked.filter((p) => touched.has(p.puuid))) {
      if (timeLeft() < 3000 || riotRoom() < 5) break;
      const entries = await getLeagueEntries(p.puuid, { fast: true }).catch(() => null);
      if (entries) {
        await sb.from('players').update({ ranks: entries, updated_at: new Date().toISOString() }).eq('id', p.id);
        await trackElo(sb, p, entries);
      }
    }
  } else {
    // ── Cron: repaso completo a ritmo lento (elo, maestrías, partidas, copias de builds) ──
    await sb.from('meta').upsert({ key: 'last_cron', value: String(Date.now()) });
    // 2) Elos y maestrías: primero las cuentas más antiguas, y solo si hace falta (así todas se van turnando)
    const staleFirst = (x, y) => new Date(x.updated_at || 0) - new Date(y.updated_at || 0);
    for (const p of [...tracked].sort(staleFirst)) {
      if (elapsed() > 12000) break;
      const eloFresh = p.updated_at && Date.now() - new Date(p.updated_at).getTime() < 10 * 60000;
      const mastFresh = p.mastery_at && Date.now() / 1000 - p.mastery_at < 6 * 3600;
      if (eloFresh && mastFresh) continue;
      if (!eloFresh) {
        const entries = await getLeagueEntries(p.puuid);
        if (entries) {
          await sb.from('players').update({ ranks: entries, updated_at: new Date().toISOString() }).eq('id', p.id);
          await trackElo(sb, p, entries);
        }
      }
      if (!mastFresh) {
        const top = await getTopMastery(p.puuid);
        if (top) await sb.from('players').update({ mastery: top.map((m) => ({ id: m.championId, level: m.championLevel, points: m.championPoints })), mastery_at: Math.floor(Date.now() / 1000) }).eq('id', p.id);
      }
    }
    // 3) IDs de partidas nuevas -> cola
    const syncedFirst = (x, y) => (x.ids_synced_at || 0) - (y.ids_synced_at || 0);
    for (const p of [...tracked].sort(syncedFirst)) {
      if (elapsed() > 22000 || timeLeft() < 8000) break;
      await syncIds(sb, p, floor, timeLeft, 120, false);
    }
    // 4) Procesar la cola de partidas con el tiempo que quede
    const { data: queue } = await sb.from('match_queue').select('match_id').limit(300);
    queueLen = (queue || []).length;
    ({ processed, newGames } = await processQueue(sb, queue || [], { trackedSet, r5, timeLeft, fast: false, touched }));
  }

  // 5) Builds de partidas antiguas (guardadas antes de existir la columna «build»): solo cron/administrador,
  //    solo con la cola vacía y con el tiempo sobrante. Unas pocas por pasada, de la más nueva a la más antigua.
  //    El botón no hace estas tareas lentas: así responde rápido.
  let backfilled = 0;
  const slowOk = () => !manual && processed === queueLen && timeLeft() > 6000;
  if (slowOk()) backfilled = await backfillBuilds(sb, trackedSet, r5ids, floor * 1000, timeLeft);
  // 6a) Orden de habilidades (KBT Builds), de la partida más nueva a la más antigua, con como mucho 8 s por pasada
  if (slowOk()) {
    const until = Date.now() + 8000;
    backfilled += await backfillSkills(sb, () => Math.min(timeLeft(), until - Date.now() + 4000));
  }
  // 6) Después, las builds de los 10 jugadores de las partidas antiguas (mismo ritmo lento, solo con tiempo sobrante)
  if (slowOk()) backfilled += await backfillAllBuilds(sb, trackedSet, [420, 440, ...r5ids], floor * 1000, timeLeft, 'allbuilds');
  // 7) Y al terminar, las partidas antiguas de ARAM (para el modo ARAM de la app)
  if (slowOk()) backfilled += await backfillAllBuilds(sb, trackedSet, [450], floor * 1000, timeLeft, 'arambuilds');

  const { count: pending } = await sb.from('match_queue').select('*', { count: 'exact', head: true });
  const now = Date.now();
  if (!pending) await sb.from('meta').upsert({ key: 'last_refresh', value: String(now) });
  if (manual) await sb.from('meta').upsert({ key: 'last_manual', value: String(now) });
  await sb.from('meta').delete().eq('key', 'refresh_error'); // ejecución sin fallos: se borra el último error
  let nextAuto = null;
  if (manual) { const { data: lc } = await sb.from('meta').select('value').eq('key', 'last_cron').maybeSingle(); nextAuto = nextAutoOf(Number(lc?.value)); }
  return NextResponse.json({ processed, newGames, pending: pending || 0, backfilled, log, checkedAt: now, nextAuto, live: liveOut?.live || null });
}

// Próxima pasada del cron (cron-job.org cada CRON_EVERY_MIN minutos, 30 por defecto)
function nextAutoOf(lastCron) {
  if (!lastCron) return null;
  const every = (Number(process.env.CRON_EVERY_MIN) || 30) * 60_000;
  let n = lastCron + every;
  while (n < Date.now()) n += every; // si el cron se saltó alguna pasada
  return n;
}

// Busca en Riot los ids de partidas nuevas de una cuenta y los apunta en la cola. minAgeSec: no repetir si se miró hace menos.
async function syncIds(sb, p, floor, timeLeft, minAgeSec, fast) {
  if (p.ids_synced_at && Date.now() / 1000 - p.ids_synced_at < minAgeSec) return;
  const backfill = !p.ids_synced_at;
  const since = backfill ? floor : Math.max(floor, p.ids_synced_at - 3600);
  const ids = [];
  let complete = true;
  // Siempre la lista sin filtrar: el filtro por modo de Riot devuelve listas incompletas. Las partidas ya vistas (guardadas o apuntadas en "matches") se saltan.
  for (let start = 0; ; start += 100) {
    if (timeLeft() < 6000) { complete = false; break; }
    const page = await getMatchIds(p.puuid, since, start, { fast });
    if (!page) break;
    ids.push(...page);
    if (page.length < 100) break;
  }
  if (ids.length) {
    // Consultas en trozos de 100 para no pasar el límite de longitud de la URL
    const haveSet = new Set();
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await sb.from('participants').select('match_id').eq('puuid', p.puuid).in('match_id', ids.slice(i, i + 100));
      if (error) throw new Error(`Comprobando partidas guardadas: ${error.message}`);
      data.forEach((r) => haveSet.add(r.match_id));
      // También cuentan como ya vistas las partidas apuntadas en "matches" (incluidas las de modos descartados): no se vuelven a descargar
      const { data: seen } = await sb.from('matches').select('match_id').in('match_id', ids.slice(i, i + 100));
      (seen || []).forEach((r) => haveSet.add(r.match_id));
    }
    const fresh = [...new Set(ids)].filter((id) => !haveSet.has(id));
    if (fresh.length) {
      const { error } = await sb.from('match_queue').upsert(fresh.map((match_id) => ({ match_id })), { onConflict: 'match_id', ignoreDuplicates: true });
      if (error) throw new Error(`Guardando cola: ${error.message}`);
    }
  }
  if (complete) {
    p.ids_synced_at = Math.floor(Date.now() / 1000);
    await sb.from('players').update({ ids_synced_at: p.ids_synced_at }).eq('id', p.id);
  }
}

// Descarga y guarda las partidas de la cola. Devuelve cuántas se procesaron y cuántas cuentan en la web (sin ARAM ni remakes).
async function processQueue(sb, queue, { trackedSet, r5, timeLeft, fast, touched }) {
  let processed = 0, newGames = 0;
  for (const { match_id } of queue) {
    if (timeLeft() < 3000) break;
    const m = await getMatch(match_id, { fast });
    let isR5 = false;
    if (m?.info && !ALLOWED_QUEUES.includes(m.info.queueId)) {
      isR5 = r5.get().includes(m.info.queueId);
      if (!isR5 && m.info.queueId > 0 && m.info.mapId === 11 && m.info.gameMode === 'CLASSIC') {
        // Cola desconocida en la Grieta con un equipo entero del grupo: es Ranked 5s
        const mine = {};
        for (const x of m.info.participants) if (trackedSet.has(x.puuid)) mine[x.teamId] = (mine[x.teamId] || 0) + 1;
        if (Object.values(mine).some((n) => n >= 5)) { isR5 = true; await r5.add(m.info.queueId); }
      }
    }
    if (m?.info && (ALLOWED_QUEUES.includes(m.info.queueId) || isR5)) {
      const info = m.info;
      const remake = info.gameDuration < 300;
      const { error: e1 } = await sb.from('matches').upsert({ match_id, queue_id: info.queueId, game_start: info.gameStartTimestamp });
      if (e1) throw new Error(`Guardando partida ${match_id}: ${e1.message}`);
      if (!remake) {
        const rows = info.participants
          .filter((x) => trackedSet.has(x.puuid) && !x.gameEndedInEarlySurrender)
          .map((x) => ({
            match_id, puuid: x.puuid, team_id: x.teamId, win: x.win, champion: x.championName,
            queue_id: info.queueId, game_start: info.gameStartTimestamp,
            kills: x.kills, deaths: x.deaths, assists: x.assists, position: x.teamPosition || x.individualPosition || null,
            // Objetos, runas y hechizos (solo en las colas clasificatorias, que son las que usa «Builds y runas»)
            ...(info.queueId === 420 || info.queueId === 440 || isR5 ? { build: packBuild(x, info) } : {}),
          }));
        if (rows.length) {
          let { error: e2 } = await sb.from('participants').upsert(rows, { onConflict: 'match_id,puuid' });
          // Si aún no se ejecutó mejoras-3.sql (columna position), se guarda sin rol
          if (e2 && /position/i.test(e2.message)) ({ error: e2 } = await sb.from('participants').upsert(rows.map(({ position, build, ...r }) => r), { onConflict: 'match_id,puuid' }));
          // Si aún no se ejecutó builds.sql (columna build), se guarda sin build
          if (e2 && /build/i.test(e2.message)) ({ error: e2 } = await sb.from('participants').upsert(rows.map(({ build, ...r }) => r), { onConflict: 'match_id,puuid' }));
          if (e2) throw new Error(`Guardando jugadores de ${match_id}: ${e2.message}`);
          // La web no cuenta ARAM: solo se avisa de partidas nuevas de los modos que se ven
          if (WEB_QUEUES.includes(info.queueId) || isR5) { newGames++; rows.forEach((r) => touched.add(r.puuid)); }
        }
        // Builds de los 10 jugadores (para el Recomendador). Viene en la misma partida: no gasta peticiones extra a Riot.
        // También ARAM (450): la app aprende qué se compra en el Abismo de los Lamentos
        if (info.queueId === 420 || info.queueId === 440 || isR5 || info.queueId === 450) await saveAllBuilds(sb, match_id, info, trackedSet);
      }
    }
    else if (m?.info) {
      // Modo que la web no usa: se apunta como vista (sin guardar jugadores) para no volver a descargarla en futuros repasos
      await sb.from('matches').upsert({ match_id, queue_id: m.info.queueId, game_start: m.info.gameStartTimestamp });
    }
    await sb.from('match_queue').delete().eq('match_id', match_id);
    processed++;
  }
  return { processed, newGames };
}

async function backfillBuilds(sb, trackedSet, r5ids, sinceMs, timeLeft) {
  try {
    const { data: done } = await sb.from('meta').select('value').eq('key', 'builds_backfill').maybeSingle();
    if (done?.value === 'done') return 0;
    const { data: todo, error } = await sb.from('participants').select('match_id').in('queue_id', [420, 440, ...r5ids]).gte('game_start', sinceMs).is('build', null).order('game_start', { ascending: false }).limit(60);
    if (error) return 0; // aún no existe la columna (falta builds.sql)
    const ids = [...new Set((todo || []).map((r) => r.match_id))];
    if (!ids.length) { await sb.from('meta').upsert({ key: 'builds_backfill', value: 'done' }); return 0; }
    let n = 0;
    for (const id of ids) {
      if (timeLeft() < 4000) break;
      const m = await getMatch(id);
      // Aprovechando la misma descarga, se guardan también las builds de los 10 jugadores (así no se pide dos veces)
      if (m?.info && m.info.gameDuration >= 300) await saveAllBuilds(sb, id, m.info, trackedSet);
      const parts = (m?.info?.participants || []).filter((x) => trackedSet.has(x.puuid));
      // Si Riot ya no tiene la partida se marca con '' para no volver a pedirla
      if (!parts.length) await sb.from('participants').update({ build: '' }).eq('match_id', id).is('build', null);
      for (const x of parts) await sb.from('participants').update({ build: packBuild(x, m.info) || '' }).eq('match_id', id).eq('puuid', x.puuid);
      // Jugadores guardados que no aparecen en la respuesta (no debería pasar): se marcan para no repetir
      if (parts.length) await sb.from('participants').update({ build: '' }).eq('match_id', id).is('build', null);
      n++;
    }
    return n;
  } catch (e) { console.error('backfillBuilds', e?.message || e); return 0; }
}

// Guarda las builds de los 10 jugadores. Si aún no se ejecutó builds-todos.sql, no hace nada (y no rompe la actualización).
async function saveAllBuilds(sb, match_id, info, trackedSet) {
  try {
    const rows = allBuildRows(match_id, info, trackedSet);
    if (!rows.length) return true;
    const { error } = await sb.from('match_builds').upsert(rows, { onConflict: 'match_id,slot' });
    if (error) { console.error('match_builds', error.message); return false; }
    return true;
  } catch (e) { console.error('match_builds', e?.message || e); return false; }
}

// Repasa las partidas clasificatorias guardadas, de la más nueva a la más antigua, y añade las builds de los 10 jugadores.
// Un marcador en «meta» (allbuilds_cursor) recuerda por dónde iba; al terminar se apunta allbuilds_backfill=done.
// key: 'allbuilds' (clasificatorias) o 'arambuilds' (ARAM, empieza cuando acaba la otra)
async function backfillAllBuilds(sb, trackedSet, queues, sinceMs, timeLeft, key) {
  try {
    const { data: st } = await sb.from('meta').select('key,value').in('key', ['builds_backfill', 'allbuilds_backfill', `${key}_backfill`, `${key}_cursor`]);
    const m = Object.fromEntries((st || []).map((r) => [r.key, r.value]));
    if (m.builds_backfill !== 'done' || m[`${key}_backfill`] === 'done') return 0;
    if (key !== 'allbuilds' && m.allbuilds_backfill !== 'done') return 0;
    const { error: noTable } = await sb.from('match_builds').select('match_id', { head: true, count: 'exact' }).limit(1);
    if (noTable) return 0; // falta builds-todos.sql
    let cursor = Number(m[`${key}_cursor`]) || Date.now();
    const { data: todo } = await sb.from('matches').select('match_id,game_start').in('queue_id', queues).gte('game_start', sinceMs).lt('game_start', cursor).order('game_start', { ascending: false }).limit(40);
    if (!todo?.length) { await sb.from('meta').upsert({ key: `${key}_backfill`, value: 'done' }); return 0; }
    const { data: have } = await sb.from('match_builds').select('match_id').in('match_id', todo.map((r) => r.match_id)).eq('slot', 0);
    const done = new Set((have || []).map((r) => r.match_id));
    let n = 0;
    for (const r of todo) {
      if (timeLeft() < 4000) break;
      if (!done.has(r.match_id)) {
        const mt = await getMatch(r.match_id);
        if (mt?.info && mt.info.gameDuration >= 300) { if (!(await saveAllBuilds(sb, r.match_id, mt.info, trackedSet))) break; }
        n++;
      }
      cursor = r.game_start;
    }
    await sb.from('meta').upsert({ key: `${key}_cursor`, value: String(cursor) });
    return n;
  } catch (e) { console.error('backfillAllBuilds', e?.message || e); return 0; }
}

async function diagnose(sb, name, desde) {
  const from = desde && /^\d{4}-\d{2}-\d{2}$/.test(desde) ? Math.floor(Date.parse(`${desde}T00:00:00Z`) / 1000) : null;
  if (from) return diagnoseAll(sb, name, from);
  const { data: pl } = await sb.from('players').select('id,game_name,tag_line,puuid').ilike('game_name', `%${name}%`);
  const out = [];
  for (const p of (pl || []).filter((x) => x.puuid).slice(0, 3)) {
    const res = { cuenta: `${p.game_name}#${p.tag_line}`, desde: new Date(seasonStartSec() * 1000).toISOString().slice(0, 10), colas: {} };
    for (const q of [420, 440]) {
      const ids = [];
      for (let start = 0; start < 1500; start += 100) {
        const page = await getMatchIdsByQueue(p.puuid, seasonStartSec(), q, start);
        if (!page) break;
        ids.push(...page);
        if (page.length < 100) break;
      }
      const have = new Set();
      for (let i = 0; i < ids.length; i += 100) {
        const chunk = ids.slice(i, i + 100);
        const { data: a } = await sb.from('participants').select('match_id').eq('puuid', p.puuid).in('match_id', chunk);
        (a || []).forEach((r) => have.add(r.match_id));
      }
      const missing = ids.filter((id) => !have.has(id));
      const sample = [];
      for (const id of missing.slice(0, 6)) {
        const m = await getMatch(id);
        const me = m?.info?.participants?.find((x) => x.puuid === p.puuid);
        sample.push(m?.info ? { id, fecha: new Date(m.info.gameStartTimestamp).toISOString().slice(0, 16), cola: m.info.queueId, duracion_s: m.info.gameDuration, rendicion_temprana: !!me?.gameEndedInEarlySurrender } : { id, sin_datos: true });
      }
      res.colas[q] = { riot_lista: ids.length, guardadas: have.size, faltan: missing.length, ejemplos_de_las_que_faltan: sample };
    }
    out.push(res);
  }
  return { diag: name, cuentas: out };
}

// Con &desde=2025-11-01: lista TODAS las partidas (sin filtro) desde esa fecha y cuenta las que no están guardadas, por modo y mes
async function diagnoseAll(sb, name, from) {
  const { data: pl } = await sb.from('players').select('game_name,tag_line,puuid').ilike('game_name', `%${name}%`);
  const p = (pl || []).find((x) => x.puuid);
  if (!p) return { error: 'cuenta no encontrada' };
  const ids = [];
  for (let start = 0; start < 3000; start += 100) {
    const page = await getMatchIds(p.puuid, from, start);
    if (!page) break;
    ids.push(...page);
    if (page.length < 100) break;
  }
  const have = new Set();
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const { data: a } = await sb.from('participants').select('match_id').eq('puuid', p.puuid).in('match_id', chunk);
    (a || []).forEach((r) => have.add(r.match_id));
    const { data: b } = await sb.from('matches').select('match_id').in('match_id', chunk);
    (b || []).forEach((r) => have.add(r.match_id));
  }
  const missing = ids.filter((id) => !have.has(id));
  const resumen = {};
  let visto = 0;
  const t0 = Date.now();
  for (const id of missing) {
    if (Date.now() - t0 > 25000) break;
    const m = await getMatch(id);
    visto++;
    if (!m?.info) continue;
    const k = `${new Date(m.info.gameStartTimestamp).toISOString().slice(0, 7)} cola ${m.info.queueId}`;
    resumen[k] = (resumen[k] || 0) + 1;
  }
  return { cuenta: `${p.game_name}#${p.tag_line}`, desde: new Date(from * 1000).toISOString().slice(0, 10), riot_lista_total: ids.length, ya_vistas: have.size, sin_ver: missing.length, detalle_revisadas: visto, resumen_por_mes_y_cola: resumen };
}

// Orden de habilidades: pide el «timeline» de Riot (1 petición por partida, trae a los 10 jugadores) y lo guarda en match_builds.skills.
// Solo partidas de los últimos 60 días (el orden de habilidades cambia con los parches). Si falta habilidades.sql, no hace nada.
const SKILLS_DAYS = 60;
async function backfillSkills(sb, timeLeft) {
  try {
    const since = Date.now() - SKILLS_DAYS * 86400_000;
    const { data: todo, error } = await sb.from('match_builds').select('match_id').eq('slot', 0).is('skills', null).gte('game_start', since).order('game_start', { ascending: false }).limit(20);
    if (error) return 0; // aún no existe la columna (falta habilidades.sql)
    let n = 0;
    for (const { match_id } of todo || []) {
      if (timeLeft() < 4000) break;
      const tl = await getTimeline(match_id);
      const sk = skillsFromTimeline(tl);
      // Una fila por jugador; '' = Riot no tiene el dato (así no se vuelve a pedir)
      const res = await Promise.all(Array.from({ length: 10 }, (_, slot) => sb.from('match_builds').update({ skills: sk[slot] || '' }).eq('match_id', match_id).eq('slot', slot)));
      if (res.some((r) => r.error)) break;
      n++;
    }
    return n;
  } catch (e) { console.error('backfillSkills', e?.message || e); return 0; }
}
