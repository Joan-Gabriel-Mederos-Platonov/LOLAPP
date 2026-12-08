import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { isAdmin, isCron } from '@/lib/auth';
import { adminGuard, BLOCKED_MSG } from '@/lib/guard';
import { runBackup } from '@/lib/ops';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Copia de seguridad semanal. La llama cron-job.org una vez por semana (y el panel de salud con el botón «Hacer copia ahora»).
export async function GET(req) {
  try {
    const sb = db();
    const g = await adminGuard(req, sb);
    if (g.blocked) return NextResponse.json({ error: BLOCKED_MSG }, { status: 429 });
    if (!isCron(req) && !isAdmin(req)) return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    const r = await runBackup(sb);
    return NextResponse.json(r, { status: r.ok ? 200 : 502 });
  } catch (e) {
    console.error('backup', e);
    return NextResponse.json({ error: 'Error del servidor.' }, { status: 500 });
  }
}
