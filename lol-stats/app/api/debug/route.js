import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { getMatchIdsByQueue, getMatch } from '@/lib/riot';
import { isCron, isAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Uso: /api/debug?key=TU_CRON_SECRET&name=Zacker&queue=420
export async function GET(req) {
  if (!isCron(req) && !isAdmin(req)) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const u = new URL(req.url);
    const name = u.searchParams.get('name') || '';
    const queue = Number(u.searchParams.get('queue') || 420);
    const sb = db();
    const { data: p } = await sb.from('players').select('id,game_name,tag_line,puuid').ilike('game_name', `%${name}%`).limit(1).maybeSingle();
    if (!p?.puuid) return NextResponse.json({ error: 'Jugador no encontrado o sin vincular' }, { status: 404 });

    const since = Math.floor(new Date(process.env.SEASON_START || '2026-01-08').getTime() / 1000);
    const ids = [];
    for (let s = 0; s < 1000; s += 100) {
      const page = await getMatchIdsByQueue(p.puuid, since, queue, s);
      if (!page) break;
      ids.push(...page);
      if (page.length < 100) break;
    }
    const { data: have } = await sb.from('participants').select('match_id').eq('puuid', p.puuid).eq('queue_id', queue);
    const haveSet = new Set((have || []).map((r) => r.match_id));
    const missing = ids.filter((id) => !haveSet.has(id));

    const ejemplos = [];
    for (const id of missing.slice(0, 4)) {
      const m = await getMatch(id);
      if (!m?.info) { ejemplos.push({ id, estado: 'Riot responde 404: partida no disponible' }); continue; }
      const me = m.info.participants.find((x) => x.puuid === p.puuid);
      ejemplos.push({
        id, modo: m.info.queueId, duracion_seg: m.info.gameDuration,
        inicio: new Date(m.info.gameStartTimestamp).toISOString(),
        victoria: me?.win, remake_early_surrender: me?.gameEndedInEarlySurrender,
      });
    }
    return NextResponse.json({
      jugador: `${p.game_name}#${p.tag_line}`, modo: queue,
      riot_devuelve: ids.length, guardadas_en_app: haveSet.size, faltan: missing.length, ejemplos,
    });
  } catch (e) {
    return NextResponse.json({ error: String(e?.message || e) }, { status: 500 });
  }
}
