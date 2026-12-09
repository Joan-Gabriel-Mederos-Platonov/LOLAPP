import { NextResponse } from 'next/server';
import { Buffer } from 'node:buffer';
import { db } from '@/lib/supabase';
import { canSeeData } from '@/lib/session';
import { readPhoto } from '@/lib/photos';

export const dynamic = 'force-dynamic';

// Foto de perfil de un miembro. La URL lleva la versión (?v=), así que el navegador la guarda y no vuelve a pedirla.
//   /api/avatar?id=5&v=...       → foto grande (Supabase Storage, o la tabla member_photos si aún no se ha movido)
//   /api/avatar?id=5&s=1&v=...   → foto pequeña (la de 128 px de member_auth)
const SMALL = /^u:data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/;
const img = (type, buf) => new NextResponse(buf, { headers: { 'content-type': type, 'cache-control': 'private, max-age=31536000, immutable' } });

export async function GET(req) {
  try {
    const q = new URL(req.url).searchParams;
    const id = Number(q.get('id'));
    if (!Number.isInteger(id) || id < 1) return new NextResponse('Falta el jugador.', { status: 400 });
    const sb = db();
    const gate = await canSeeData(req, sb);
    if (!gate.ok) return new NextResponse('Solo para miembros.', { status: 401 });
    if (q.get('s')) {
      const { data } = await sb.from('member_auth').select('avatar').eq('player_id', id).maybeSingle();
      const m = SMALL.exec(data?.avatar || '');
      if (!m) return new NextResponse('Sin foto.', { status: 404 });
      return img(m[1], Buffer.from(m[2], 'base64'));
    }
    const p = await readPhoto(sb, id);
    if (!p) return new NextResponse('Sin foto.', { status: 404 });
    return img(p.type, p.buf);
  } catch (e) {
    console.error('avatar', e);
    return new NextResponse('Error.', { status: 500 });
  }
}
