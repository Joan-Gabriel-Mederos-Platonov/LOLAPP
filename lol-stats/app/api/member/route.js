import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { db } from '@/lib/supabase';
import { isAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const COOKIE = 'kbt_member';
const SESSION_DAYS = 30;
const CODE_DAYS = 7;
const MAX_FAILS = 5;
const LOCK_MIN = 10;

// Cuentas principales con acceso. No distingue mayúsculas, espacios ni el prefijo «KBT».
const MEMBERS = ['rusito', 'zacker322', 'jerediaz03', 'halegonsale', 'nikpau16', 'monchitoo', 'mcfly', 'zellow001', 'xunraa', 'dimo89', 'alerroes98'];
const ALIAS = { alerroes89: 'alerroes98' };
const core = (s) => String(s || '').normalize('NFKC').toLowerCase().replace(/#.*$/, '').replace(/\s+/g, '').replace(/^kbt/, '');
const asMember = (s) => { const c = core(s); return ALIAS[c] || c; };

class Fail extends Error { constructor(message, status = 400) { super(message); this.status = status; } }
const json = (data, status = 200) => NextResponse.json(data, { status });

const secret = () => {
  const s = process.env.MEMBER_SECRET;
  if (!s || s.length < 16) throw new Fail('Falta la variable MEMBER_SECRET en Vercel (mínimo 16 caracteres).', 500);
  return s;
};
const mac = (s) => crypto.createHmac('sha256', secret()).update(s).digest('base64url');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

// Sesión: cookie firmada {pid, h (huella de la contraseña), exp}. Al cambiar la contraseña, las sesiones antiguas dejan de valer.
const makeToken = (pid, pwHash) => {
  const b = Buffer.from(JSON.stringify({ pid, h: String(pwHash).slice(0, 12), exp: Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400 })).toString('base64url');
  return `${b}.${mac(b)}`;
};
const readToken = (tok) => {
  try {
    const [b, m] = String(tok || '').split('.');
    if (!b || !m || !same(m, mac(b))) return null;
    const p = JSON.parse(Buffer.from(b, 'base64url').toString());
    return p.exp > Date.now() / 1000 ? p : null;
  } catch { return null; }
};
const cookieOpts = (maxAge) => ({ httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge });

const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString('hex');
const normCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const codeHash = (c) => mac(`code:${normCode(c)}`);
const newCode = () => {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const raw = Array.from({ length: 8 }, () => A[crypto.randomInt(A.length)]).join('');
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
};

const TAG_RE = /^[\p{L}\p{N} _.!?+*#@♥★-]+$/u;
function cleanTag(text, color) {
  const chars = Array.from(String(text ?? '').normalize('NFKC').trim().replace(/\s+/g, ' '));
  if (chars.length < 1 || chars.length > 6) throw new Fail('La etiqueta debe tener entre 1 y 6 caracteres.');
  const t = chars.join('');
  if (!TAG_RE.test(t)) throw new Fail('Solo letras, números, espacios y - _ . ! ? + * # @ ♥ ★.');
  if (!/^#[0-9a-f]{6}$/i.test(String(color))) throw new Fail('Color no válido.');
  return { tag_text: t, tag_color: String(color).toLowerCase() };
}

// Si una cuenta secundaria se llama igual que la principal, se queda con la principal
// (la que no tiene «parent_id»; y si hay dudas, la más antigua).
const parentOf = (p) => p.parent_id ?? p.parent ?? p.main_id ?? p.alt_of ?? null;
function pickMains(players) {
  const best = {};
  for (const p of players || []) {
    const c = core(p.game_name);
    if (!MEMBERS.includes(c)) continue;
    const cur = best[c];
    const a = parentOf(p) ? 1 : 0, b = cur ? (parentOf(cur) ? 1 : 0) : 2;
    if (!cur || a < b || (a === b && p.id < cur.id)) best[c] = p;
  }
  return best;
}
async function findPlayer(sb, username) {
  const u = asMember(username);
  if (!MEMBERS.includes(u)) return null;
  const { data, error } = await sb.from('players').select('*');
  if (error) throw new Fail(error.message, 500);
  return pickMains(data)[u] || null;
}
async function getRow(sb, pid) {
  const { data, error } = await sb.from('member_auth').select('*').eq('player_id', pid).maybeSingle();
  if (error) throw new Fail(/member_auth/i.test(error.message) ? 'Falta crear la tabla member_auth: ejecuta member-auth.sql en Supabase.' : error.message, 500);
  return data;
}
const save = async (sb, pid, fields) => {
  const { error } = await sb.from('member_auth').upsert({ player_id: pid, ...fields, updated_at: new Date().toISOString() }, { onConflict: 'player_id' });
  if (error) throw new Fail(error.message, 500);
};
async function session(req, sb) {
  const p = readToken(req.cookies.get(COOKIE)?.value);
  if (!p) return null;
  const row = await getRow(sb, p.pid);
  if (!row?.pw_hash || String(row.pw_hash).slice(0, 12) !== p.h) return null;
  return p;
}
const withCookie = (res, pid, pwHash) => { res.cookies.set(COOKIE, makeToken(pid, pwHash), cookieOpts(SESSION_DAYS * 86400)); return res; };

// Cuenta un fallo y bloquea 10 min tras 5 seguidos
async function countFail(sb, pid, row) {
  const fails = (row?.fails || 0) + 1;
  await save(sb, pid, fails >= MAX_FAILS ? { fails: 0, locked_until: Math.floor(Date.now() / 1000) + LOCK_MIN * 60 } : { fails });
}
const locked = (row) => (row?.locked_until || 0) > Date.now() / 1000;
const lockMsg = (row) => `Demasiados intentos. Espera ${Math.ceil((row.locked_until - Date.now() / 1000) / 60)} min.`;

export async function GET(req) {
  try {
    const sb = db();
    const { data, error } = await sb.from('member_auth').select('player_id, tag_text, tag_color');
    if (error) {
      // Sin la tabla creada, la web sigue funcionando sin etiquetas
      if (/member_auth/i.test(error.message)) return json({ tags: {}, me: null, setup: false });
      throw new Fail(error.message, 500);
    }
    const tags = {};
    for (const r of data || []) if (r.tag_text && r.tag_color) tags[r.player_id] = { t: r.tag_text, c: r.tag_color };
    let me = null;
    const s = await session(req, sb).catch(() => null);
    if (s) {
      const { data: pl } = await sb.from('players').select('id, game_name').eq('id', s.pid).maybeSingle();
      if (pl) me = { id: pl.id, name: pl.game_name };
    }
    return json({ tags, me, setup: true });
  } catch (e) { return json({ error: e.message }, e.status || 500); }
}

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const sb = db();
    const act = body.action;

    if (act === 'logout') { const res = json({ ok: true }); res.cookies.set(COOKIE, '', cookieOpts(0)); return res; }

    // Iniciar sesión
    if (act === 'login') {
      const p = await findPlayer(sb, body.username);
      const row = p ? await getRow(sb, p.id) : null;
      if (row && locked(row)) throw new Fail(lockMsg(row), 429);
      const ok = p && row?.pw_hash && same(hashPw(String(body.password || ''), row.pw_salt), row.pw_hash);
      if (!ok) {
        if (p) await countFail(sb, p.id, row);
        throw new Fail('Usuario o contraseña incorrectos. Si es tu primera vez, usa «Primera vez o restablecer».', 401);
      }
      if (row.fails) await save(sb, p.id, { fails: 0 });
      return withCookie(json({ ok: true, me: { id: p.id, name: p.game_name } }), p.id, row.pw_hash);
    }

    // Primera vez / restablecer: usuario + código de un solo uso (lo genera el administrador) + contraseña nueva
    if (act === 'claim') {
      const p = await findPlayer(sb, body.username);
      const row = p ? await getRow(sb, p.id) : null;
      if (row && locked(row)) throw new Fail(lockMsg(row), 429);
      const pw = String(body.password || '');
      if (pw.length < 6 || pw.length > 72) throw new Fail('La contraseña debe tener entre 6 y 72 caracteres.');
      const ok = p && row?.code_hash && (row.code_expires || 0) > Date.now() / 1000 && same(codeHash(body.code), row.code_hash);
      if (!ok) {
        if (p) await countFail(sb, p.id, row);
        throw new Fail('Código incorrecto o caducado. Pide uno nuevo al administrador.', 401);
      }
      const salt = crypto.randomBytes(16).toString('hex');
      const h = hashPw(pw, salt);
      await save(sb, p.id, { pw_hash: h, pw_salt: salt, code_hash: null, code_expires: null, fails: 0, locked_until: 0 });
      return withCookie(json({ ok: true, me: { id: p.id, name: p.game_name } }), p.id, h);
    }

    // A partir de aquí: miembro con sesión, o administrador
    const admin = isAdmin(req);
    const s = admin ? null : await session(req, sb);

    if (act === 'set_tag' || act === 'clear_tag') {
      const pid = admin ? Number(body.player_id) : s?.pid;
      if (!pid) throw new Fail(admin ? 'Falta el jugador.' : 'Inicia sesión para editar tu etiqueta.', 401);
      if (act === 'clear_tag') await save(sb, pid, { tag_text: null, tag_color: null });
      else await save(sb, pid, cleanTag(body.text, body.color));
      return json({ ok: true });
    }

    if (act === 'admin_status' || act === 'admin_code') {
      if (!admin) throw new Fail('Solo el administrador.', 403);
      if (act === 'admin_code') {
        const { data: all } = await sb.from('players').select('*');
        const pl = Object.values(pickMains(all)).find((x) => x.id === Number(body.player_id));
        if (!pl) throw new Fail('Ese jugador no tiene acceso de miembro.');
        const code = newCode();
        await save(sb, pl.id, { code_hash: codeHash(code), code_expires: Math.floor(Date.now() / 1000) + CODE_DAYS * 86400, fails: 0, locked_until: 0 });
        return json({ ok: true, code, days: CODE_DAYS });
      }
      const { data: players } = await sb.from('players').select('*');
      const { data: rows } = await sb.from('member_auth').select('player_id, pw_hash, tag_text');
      const by = Object.fromEntries((rows || []).map((r) => [r.player_id, r]));
      const members = Object.values(pickMains(players))
        .map((p) => ({ id: p.id, name: p.game_name, hasPw: !!by[p.id]?.pw_hash, hasTag: !!by[p.id]?.tag_text }));
      return json({ members });
    }

    throw new Fail('Acción no válida.');
  } catch (e) {
    if (!(e instanceof Fail)) console.error('member', e);
    return json({ error: e instanceof Fail ? e.message : 'Error del servidor.' }, e.status || 500);
  }
}
