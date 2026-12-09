import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { canSeeData } from '@/lib/session';

export const dynamic = 'force-dynamic';

// Foto de perfil en alta calidad de un miembro. La URL lleva la versión (?v=), así que el navegador la guarda y no vuelve a pedirla.
export async function GET(req) {
  try {
    const id = Number(new URL(req.url).searchParams.get('id'));
    if (!Number.isInteger(id) || id < 1) return new NextResponse('Falta el jugador.', { status: 400 });
    const sb = db();
    const gate = await canSeeData(req, sb);
    if (!gate.ok) return new NextResponse('Solo para miembros.', { status: 401 });
    const { data } = await sb.from('member_photos').select('data').eq('player_id', id).maybeSingle();
    const m = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(data?.data || '');
    if (!m) return new NextResponse('Sin foto.', { status: 404 });
    return new NextResponse(Buffer.from(m[2], 'base64'), { headers: { 'content-type': m[1], 'cache-control': 'private, max-age=31536000, immutable' } });
  } catch (e) {
    console.error('avatar', e);
    return new NextResponse('Error.', { status: 500 });
  }
}
