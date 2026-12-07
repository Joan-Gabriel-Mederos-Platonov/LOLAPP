import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { isAdmin, isCron } from '@/lib/auth';
import { checkPromotions, checkHealth } from '@/lib/social';
import { adminGuard, BLOCKED_MSG } from '@/lib/guard';

export const dynamic = 'force-dynamic';

// Avisa en Discord cuando alguien sube de división y si los datos dejan de actualizarse. Lo llama cron-job.org cada 30 minutos, unos minutos después del refresco de datos.
export async function GET(req) {
  try {
    const sb = db();
    const g = await adminGuard(req, sb);
    if (g.blocked) return NextResponse.json({ error: BLOCKED_MSG }, { status: 429 });
    if (!isCron(req) && !isAdmin(req)) return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    const r = await checkPromotions(sb);
    // Además vigila que los datos sigan actualizándose (y avisa si llevan horas parados)
    const health = await checkHealth(sb).catch(() => ({ ok: false, reason: 'No se pudo comprobar la salud de los datos.' }));
    return NextResponse.json({ ...r, health }, { status: r.ok ? 200 : 502 });
  } catch (e) {
    console.error('alerts', e);
    return NextResponse.json({ error: 'Error del servidor.' }, { status: 500 });
  }
}
