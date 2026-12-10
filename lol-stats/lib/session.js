// Sesión de miembro y banderas del sitio. Va en lol-stats/lib/session.js.
// La usan /api/member y /api/stats (para que los datos solo los vean miembros con sesión).
import crypto from 'node:crypto';
import { isAdmin } from '@/lib/auth';
import { adminGuard } from '@/lib/guard';

export const COOKIE = 'kbt_member';
export const SESSION_DAYS = 30;

const fail = (msg, status = 500) => Object.assign(new Error(msg), { status });
const secret = () => {
  const s = process.env.MEMBER_SECRET;
  if (!s || s.length < 16) throw fail('Falta la variable MEMBER_SECRET en Vercel (mínimo 16 caracteres).');
  return s;
};
export const mac = (s) => crypto.createHmac('sha256', secret()).update(s).digest('base64url');
export const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

// Cookie firmada {pid, h (huella de la contraseña), exp}. Al cambiar la contraseña, las sesiones antiguas dejan de valer.
export const makeToken = (pid, pwHash) => {
  const b = Buffer.from(JSON.stringify({ pid, h: String(pwHash).slice(0, 12), exp: Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400 })).toString('base64url');
  return `${b}.${mac(b)}`;
};
export const readToken = (tok) => {
  try {
    const [b, m] = String(tok || '').split('.');
    if (!b || !m || !same(m, mac(b))) return null;
    const p = JSON.parse(Buffer.from(b, 'base64url').toString());
    return p.exp > Date.now() / 1000 ? p : null;
  } catch { return null; }
};
export const cookieOpts = (maxAge) => ({ httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge });

export async function getSession(req, sb) {
  // La web usa la cookie; la app de escritorio manda el mismo token en la cabecera x-kbt-token
  const p = readToken(req.cookies.get(COOKIE)?.value || req.headers.get('x-kbt-token'));
  if (!p) return null;
  const { data: row } = await sb.from('member_auth').select('player_id, pw_hash').eq('player_id', p.pid).maybeSingle();
  if (!row?.pw_hash || String(row.pw_hash).slice(0, 12) !== p.h) return null;
  return p;
}

// Banderas del sitio (tabla site_flags). Sin fila, los datos son solo para miembros.
export async function getFlags(sb) {
  const { data } = await sb.from('site_flags').select('key, value').in('key', ['maintenance', 'members_only']);
  const f = Object.fromEntries((data || []).map((r) => [r.key, r.value]));
  return { maintenance: f.maintenance === '1', membersOnly: f.members_only !== '0' };
}

// ¿Puede esta petición ver los datos de la web?
export async function canSeeData(req, sb) {
  const flags = await getFlags(sb);
  const g = await adminGuard(req, sb);
  if (g.blocked) return { ok: false, reason: 'blocked', flags };
  if (isAdmin(req)) return { ok: true, flags, admin: true };
  if (flags.maintenance) return { ok: false, reason: 'maintenance', flags };
  if (!flags.membersOnly) return { ok: true, flags };
  const s = await getSession(req, sb).catch(() => null);
  return s ? { ok: true, flags, session: s } : { ok: false, reason: 'members_only', flags };
}
