import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { isAdmin, isCron } from '@/lib/auth';
import { sendSummary } from '@/lib/social';

export const dynamic = 'force-dynamic';

// Resumen semanal para Discord. Lo llama cron-job.org los domingos (igual que el refresco de datos).
// Solo se envía una vez por semana; con ?force=1 se envía de nuevo.
export async function GET(req) {
  try {
    if (!isCron(req) && !isAdmin(req)) return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    const force = new URL(req.url).searchParams.get('force') === '1';
    const r = await sendSummary(db(), force);
    return NextResponse.json(r, { status: r.ok ? 200 : 502 });
  } catch (e) {
    console.error('weekly', e);
    return NextResponse.json({ error: 'Error del servidor.' }, { status: 500 });
  }
}
