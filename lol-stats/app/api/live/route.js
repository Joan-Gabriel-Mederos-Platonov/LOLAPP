import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { getActiveGame } from '@/lib/riot';
import { canSeeData } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const TTL_MS = 150_000; // la comprobación se comparte entre visitantes: como máximo una cada 2,5 min

// Quién está jugando ahora mismo (spectator-v5). Resultado cacheado en la tabla meta.
export async function GET(req) {
  try {
    const sb = db();
    // Con la web privada, quién está en partida también es información privada (y así los visitantes no gastan la cuota de Riot)
    const gate = await canSeeData(req, sb);
    if (!gate.ok) return NextResponse.json({ at: Date.now(), live: {}, locked: true }, { status: 401 });
    const { data: c } = await sb.from('meta').select('value').eq('key', 'live').maybeSingle();
    if (c) {
      try {
        const v = JSON.parse(c.value);
        if (Date.now() - v.at < TTL_MS) return NextResponse.json(v);
      } catch {}
    }
    const { data: players } = await sb.from('players').select('id,puuid').not('puuid', 'is', null);
    const t0 = Date.now();
    const live = {};
    for (const p of players || []) {
      if (Date.now() - t0 > 40_000) break;
      const g = await getActiveGame(p.puuid).catch(() => null);
      if (!g) continue;
      const me = (g.participants || []).find((x) => x.puuid === p.puuid);
      live[p.id] = { champ: me?.championId || null, queue: g.gameQueueConfigId || null, start: g.gameStartTime || null };
    }
    const out = { at: Date.now(), live };
    await sb.from('meta').upsert({ key: 'live', value: JSON.stringify(out) });
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json({ at: Date.now(), live: {}, error: String(e?.message || e) });
  }
}
