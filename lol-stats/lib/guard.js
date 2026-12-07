// Límite de intentos de contraseña de administrador. Va en lol-stats/lib/guard.js.
// Usa la tabla site_flags (ya existe) y solo escribe cuando alguien falla, así no gasta cuota de Supabase.
import { isAdmin } from '@/lib/auth';

const LIMIT = 8; // fallos permitidos...
const WINDOW_MS = 15 * 60_000; // ...en 15 minutos por dirección IP

const ipOf = (req) => (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'desconocida';

// Devuelve { blocked } y, si la contraseña enviada es incorrecta, { failed }. Sin cabecera de administrador no hace nada.
export async function adminGuard(req, sb) {
  if (!req.headers.get('x-admin-password')) return { blocked: false, failed: false };
  const key = `admfail:${ipOf(req)}`;
  const { data } = await sb.from('site_flags').select('value').eq('key', key).maybeSingle();
  const [n0, t0] = String(data?.value || '0:0').split(':').map(Number);
  const live = Date.now() - t0 < WINDOW_MS;
  const n = live ? n0 : 0;
  if (n >= LIMIT) return { blocked: true, failed: false };
  if (isAdmin(req)) {
    if (data) await sb.from('site_flags').delete().eq('key', key);
    return { blocked: false, failed: false };
  }
  await sb.from('site_flags').upsert({ key, value: `${n + 1}:${live ? t0 : Date.now()}` }, { onConflict: 'key' });
  return { blocked: false, failed: true };
}
export const BLOCKED_MSG = 'Demasiados intentos. Espera unos minutos.';
