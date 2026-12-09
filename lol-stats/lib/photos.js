// Fotos de perfil grandes. Va en lol-stats/lib/photos.js.
// Se guardan en Supabase Storage (1 GB gratis, aparte de los 500 MB de la base de datos), en un cajón privado.
// Las fotos antiguas que aún estén en la tabla member_photos se mueven solas a Storage la primera vez que alguien las ve.
import { Buffer } from 'node:buffer';

export const PHOTO_BUCKET = 'kbt-photos';
const DATA_URL = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/;
const nameOf = (pid) => `p${Number(pid)}`;

async function upload(sb, pid, type, buf) {
  const st = sb.storage.from(PHOTO_BUCKET);
  let up = await st.upload(nameOf(pid), buf, { contentType: type, upsert: true, cacheControl: '31536000' });
  if (up.error && /not found|bucket/i.test(String(up.error.message))) {
    await sb.storage.createBucket(PHOTO_BUCKET, { public: false }).catch(() => {});
    up = await st.upload(nameOf(pid), buf, { contentType: type, upsert: true, cacheControl: '31536000' });
  }
  return !up.error;
}

// Guarda la foto (data:image/...;base64,...). Si Storage falla, se guarda en la tabla como antes.
export async function savePhoto(sb, pid, dataUrl) {
  const m = DATA_URL.exec(dataUrl || '');
  if (!m) return { ok: false };
  if (await upload(sb, pid, m[1], Buffer.from(m[2], 'base64'))) {
    await sb.from('member_photos').delete().eq('player_id', pid); // si quedaba una copia antigua en la tabla, se libera
    return { ok: true };
  }
  const { error } = await sb.from('member_photos').upsert({ player_id: pid, data: dataUrl, updated_at: new Date().toISOString() }, { onConflict: 'player_id' });
  return { ok: !error };
}

export async function deletePhoto(sb, pid) {
  await sb.storage.from(PHOTO_BUCKET).remove([nameOf(pid)]).catch(() => {});
  await sb.from('member_photos').delete().eq('player_id', pid);
}

// Devuelve { type, buf } o null si el miembro no tiene foto grande.
export async function readPhoto(sb, pid) {
  const { data: blob } = await sb.storage.from(PHOTO_BUCKET).download(nameOf(pid)).catch(() => ({ data: null }));
  if (blob) return { type: blob.type || 'image/webp', buf: Buffer.from(await blob.arrayBuffer()) };
  // Copia antigua en la tabla: se entrega y, de paso, se mueve a Storage para liberar la base de datos
  const { data } = await sb.from('member_photos').select('data').eq('player_id', pid).maybeSingle();
  const m = DATA_URL.exec(data?.data || '');
  if (!m) return null;
  const buf = Buffer.from(m[2], 'base64');
  if (await upload(sb, pid, m[1], buf)) await sb.from('member_photos').delete().eq('player_id', pid);
  return { type: m[1], buf };
}
