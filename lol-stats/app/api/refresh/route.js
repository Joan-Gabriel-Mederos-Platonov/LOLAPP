import { NextResponse } from 'next/server';
import { db, fetchAll } from '@/lib/supabase';
import { getAccount, getLeagueEntries, getMatchIds, getMatchIdsByQueue, getMatch, getTopMastery } from '@/lib/riot';
import { isCron, isAdmin } from '@/lib/auth';
import { ALLOWED_QUEUES, eloValue, TIER_ES } from '@/lib/queues';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const BUDGET_MS = 38_000; // visitantes y admin: margen antes del límite de la función
const CRON_BUDGET_MS = 22_000; // cron-job.org corta a los 30 s y desactiva el job tras 25 fallos seguidos
const COOLDOWN_MS = 5 * 60_000; // refrescos públicos: máximo uno cada 5 min (salvo si hay cola pendiente)

// Historial de LP + aviso a Discord cuando alguien sube de división o liga
const QT = ['RANKED_SOLO_5x5', 'RANKED_FLEX_SR', 'RANKED_PREMADE_5x5'];
const QN = { RANKED_SOLO_5x5: 'Solo/Dúo', RANKED_FLEX_SR: 'Flex', RANKED_PREMADE_5x5: 'Ranked 5s' };
// Total de LP desde Hierro IV 0 LP: 400 LP por liga, 100 por división. Maestro o superior no tiene divisiones.
const LIGAS = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER'];
const DIV_LP = { IV: 0, III: 100, II: 200, I: 300 };
const lpTotal = (e) => {
  const t = Math.max(0, LIGAS.indexOf(e.tier));
  return t >= 7 ? 2800 + (e.leaguePoints || 0) : t * 400 + (DIV_LP[e.rank] || 0) + (e.leaguePoints || 0);
};
// Escalón de división: sube cada 100 LP; Maestro+ cuenta como uno solo (así no avisa cada vez que cruza 100 LP)
const division = (e) => { const v = lpTotal(e); return v >= 2800 ? 28 : Math.floor(v / 100); };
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
      if (before && process.env.DISCORD_WEBHOOK_URL && division(now) > division(before)) {
        const nm = `${p.game_name}#${p.tag_line}`;
        const txt = `🔥 **${nm}** ha subido a **${TIER_ES[now.tier] || now.tier} ${now.rank}** en ${QN[qt]} (${now.leaguePoints} LP)`;
        await fetch(process.env.DISCORD_WEBHOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: txt }), signal: AbortSignal.timeout(5000) }).catch(() => {});
      }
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
  try {
    return await runInner(req);
  } catch (e) {
    console.error('refresh error', e);
    // Para el cron siempre respondemos 200 (p. ej. clave de Riot caducada), así cron-job.org no cuenta fallos ni se desactiva
    return NextResponse.json({ error: String(e?.message || e) }, { status: isCron(req) ? 200 : 500 });
  }
}

async function runInner(req) {
  const t0 = Date.now();
  const elapsed = () => Date.now() - t0;
  const privileged = isCron(req) || isAdmin(req);
  const budget = isCron(req) ? CRON_BUDGET_MS : BUDGET_MS;
  const timeLeft = () => budget - elapsed();
  const sb = db();

  // Cooldown para visitantes
  const { count: pendingBefore } = await sb.from('match_queue').select('*', { count: 'exact', head: true });
  if (!privileged && !pendingBefore) {
    const { data: m } = await sb.from('meta').select('value').eq('key', 'last_refresh').maybeSingle();
    if (m && Date.now() - Number(m.value) < COOLDOWN_MS) {
      return NextResponse.json({ skipped: true, pending: 0, message: 'Actualizado hace poco.' });
    }
  }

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
  const floor = seasonStartSec();
  const syncedFirst = (x, y) => (x.ids_synced_at || 0) - (y.ids_synced_at || 0);
  for (const p of [...tracked].sort(syncedFirst)) {
    if (elapsed() > 22000 || timeLeft() < 8000) break;
    if (p.ids_synced_at && Date.now() / 1000 - p.ids_synced_at < 120) continue;
    const backfill = !p.ids_synced_at;
    const since = backfill ? floor : Math.max(floor, p.ids_synced_at - 3600);
    const ids = [];
    let complete = true;
    // Primera vez (o resincronización): se piden solo los modos permitidos, para no descargar partidas que luego se descartan
    const modes = backfill ? ALLOWED_QUEUES : [null];
    outer: for (const q of modes) {
      for (let start = 0; ; start += 100) {
        if (timeLeft() < 6000) { complete = false; break outer; }
        const page = q ? await getMatchIdsByQueue(p.puuid, since, q, start) : await getMatchIds(p.puuid, since, start);
        if (!page) break;
        ids.push(...page);
        if (page.length < 100) break;
      }
    }
    if (ids.length) {
      // Consultas en trozos de 100 para no pasar el límite de longitud de la URL
      const haveSet = new Set();
      for (let i = 0; i < ids.length; i += 100) {
        const { data, error } = await sb.from('participants').select('match_id').eq('puuid', p.puuid).in('match_id', ids.slice(i, i + 100));
        if (error) throw new Error(`Comprobando partidas guardadas: ${error.message}`);
        data.forEach((r) => haveSet.add(r.match_id));
      }
      const fresh = [...new Set(ids)].filter((id) => !haveSet.has(id));
      if (fresh.length) {
        const { error } = await sb.from('match_queue').upsert(fresh.map((match_id) => ({ match_id })), { onConflict: 'match_id', ignoreDuplicates: true });
        if (error) throw new Error(`Guardando cola: ${error.message}`);
      }
    }
    if (complete) await sb.from('players').update({ ids_synced_at: Math.floor(Date.now() / 1000) }).eq('id', p.id);
  }

  // 4) Procesar la cola de partidas con el tiempo que quede
  let processed = 0;
  const { data: queue } = await sb.from('match_queue').select('match_id').limit(300);
  for (const { match_id } of queue || []) {
    if (timeLeft() < 3000) break;
    const m = await getMatch(match_id);
    if (m?.info && ALLOWED_QUEUES.includes(m.info.queueId)) {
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
          }));
        if (rows.length) {
          let { error: e2 } = await sb.from('participants').upsert(rows, { onConflict: 'match_id,puuid' });
          // Si aún no se ejecutó mejoras-3.sql (columna position), se guarda sin rol
          if (e2 && /position/i.test(e2.message)) ({ error: e2 } = await sb.from('participants').upsert(rows.map(({ position, ...r }) => r), { onConflict: 'match_id,puuid' }));
          if (e2) throw new Error(`Guardando jugadores de ${match_id}: ${e2.message}`);
        }
      }
    }
    await sb.from('match_queue').delete().eq('match_id', match_id);
    processed++;
  }

  const { count: pending } = await sb.from('match_queue').select('*', { count: 'exact', head: true });
  if (!pending) await sb.from('meta').upsert({ key: 'last_refresh', value: String(Date.now()) });
  return NextResponse.json({ processed, pending: pending || 0, log });
}
