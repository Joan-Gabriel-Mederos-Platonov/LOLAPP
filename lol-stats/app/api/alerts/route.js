import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { isAdmin, isCron } from '@/lib/auth';
import { checkPromotions, checkHealth, checkFunny, checkCapacity } from '@/lib/social';
import { adminGuard, BLOCKED_MSG } from '@/lib/guard';

export const dynamic = 'force-dynamic';

// Avisa en Discord: subidas de división, rachas (con humor), datos sin actualizar y base de datos casi llena. Lo llama cron-job.org cada 30 minutos, unos minutos después del refresco de datos.
export async function GET(req) {
  try {
    const sb = db();
    const g = await adminGuard(req, sb);
    if (g.blocked) return NextResponse.json({ error: BLOCKED_MSG }, { status: 429 });
    if (!isCron(req) && !isAdmin(req)) return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    const r = await checkPromotions(sb);
    const safe = (fn, why) => fn(sb).catch(() => ({ ok: false, reason: why }));
    const [health, funny, capacity] = await Promise.all([
      safe(checkHealth, 'No se pudo comprobar la salud de los datos.'),
      safe(checkFunny, 'No se pudieron comprobar las rachas.'),
      safe(checkCapacity, 'No se pudo comprobar la capacidad.'),
    ]);
    return NextResponse.json({ ...r, health, funny, capacity }, { status: r.ok ? 200 : 502 });
  } catch (e) {
    console.error('alerts', e);
    return NextResponse.json({ error: 'Error del servidor.' }, { status: 500 });
  }
}
