import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { isAdmin, isCron } from '@/lib/auth';
import { checkPromotions } from '@/lib/social';

export const dynamic = 'force-dynamic';

// Avisa en Discord cuando alguien sube de división. Lo llama cron-job.org cada 30 minutos, unos minutos después del refresco de datos.
export async function GET(req) {
  try {
    if (!isCron(req) && !isAdmin(req)) return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    const r = await checkPromotions(db());
    return NextResponse.json(r, { status: r.ok ? 200 : 502 });
  } catch (e) {
    console.error('alerts', e);
    return NextResponse.json({ error: 'Error del servidor.' }, { status: 500 });
  }
}
