import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { canSeeData } from '@/lib/session';
import { readLive, checkLive } from '@/lib/live';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const TTL_MS = 150_000; // la comprobación se comparte entre visitantes: como máximo una cada 2,5 min

// Quién está jugando ahora mismo (spectator-v5). Resultado cacheado en la tabla meta.
// El botón «Actualizar» (/api/refresh) también lo renueva al momento.
export async function GET(req) {
  try {
    const sb = db();
    // Con la web privada, quién está en partida también es información privada (y así los visitantes no gastan la cuota de Riot)
    const gate = await canSeeData(req, sb);
    if (!gate.ok) return NextResponse.json({ at: Date.now(), live: {}, locked: true }, { status: 401 });
    const v = await readLive(sb);
    if (v && Date.now() - v.at < TTL_MS) return NextResponse.json(v);
    return NextResponse.json(await checkLive(sb, { deadline: Date.now() + 40_000 }));
  } catch (e) {
    return NextResponse.json({ at: Date.now(), live: {}, error: String(e?.message || e) });
  }
}
