import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { db } from '@/lib/supabase';
import { savePhoto, deletePhoto } from '@/lib/photos';
import { isAdmin } from '@/lib/auth';
import { adminGuard, BLOCKED_MSG } from '@/lib/guard';
import { COOKIE, SESSION_DAYS, mac, same, makeToken, cookieOpts, getSession, getFlags, touchSeen } from '@/lib/session';
import { MEMBERS, asMember, pickMains, hiddenIds, withoutHidden, INACTIVE_DAYS, parentOf, soloLp, weekKey, weekStart, predClose, oneLine, communityData, sendSummary, resetHistoryCache, VOTE_CATS, PRED_CATS, STAKES } from '@/lib/social';

export const dynamic = 'force-dynamic';

const CODE_DAYS = 7;
const MAX_FAILS = 5;
const LOCK_MIN = 10;

class Fail extends Error { constructor(message, status = 400) { super(message); this.status = status; } }
const json = (data, status = 200) => NextResponse.json(data, { status });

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
const session = (req, sb) => getSession(req, sb);
const withCookie = (res, pid, pwHash) => { res.cookies.set(COOKIE, makeToken(pid, pwHash), cookieOpts(SESSION_DAYS * 86400)); return res; };

// Cuenta un fallo y bloquea 10 min tras 5 seguidos
async function countFail(sb, pid, row) {
  const fails = (row?.fails || 0) + 1;
  await save(sb, pid, fails >= MAX_FAILS ? { fails: 0, locked_until: Math.floor(Date.now() / 1000) + LOCK_MIN * 60 } : { fails });
}
const locked = (row) => (row?.locked_until || 0) > Date.now() / 1000;
const HIDDEN_MSG = 'Tu cuenta está oculta por inactividad. Pídele al administrador que la reactive para volver a entrar.';
const lockMsg = (row) => `Demasiados intentos. Espera ${Math.ceil((row.locked_until - Date.now() / 1000) / 60)} min.`;


const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];

// Datos de perfil para el sondeo de cada 2 minutos, SIN las fotos (pesan). Las fotos subidas se mandan como
// enlace a /api/avatar con su versión, así el navegador las guarda una vez y no las vuelve a descargar.
const PUBLIC_COLS = 'player_id,tag_text,tag_color,bio,fav_champ,fav_role,goal_lp,default_acc,lfg_until,lfg_note,favs,avatar_v,updated_at';
async function authRows(sb) {
  const [base, champs, ups] = await Promise.all([
    sb.from('member_auth').select(PUBLIC_COLS),
    sb.from('member_auth').select('player_id,avatar').like('avatar', 'c:%'),
    sb.from('member_auth').select('player_id').like('avatar', 'u:%'),
  ]);
  if (base.error || champs.error || ups.error) return sb.from('member_auth').select('*'); // columnas antiguas: como antes
  const champ = Object.fromEntries((champs.data || []).map((r) => [r.player_id, r.avatar]));
  const up = new Set((ups.data || []).map((r) => r.player_id));
  const data = (base.data || []).map((r) => {
    let avatar = champ[r.player_id] || null;
    if (up.has(r.player_id)) {
      const v = r.avatar_v || Date.parse(r.updated_at) || 1;
      avatar = `u:/api/avatar?id=${r.player_id}&s=1&v=${v}`;
    }
    return { ...r, avatar };
  });
  return { data, error: null };
}

export async function GET(req) {
  try {
    const sb = db();
    if ((await adminGuard(req, sb)).blocked) return json({ error: BLOCKED_MSG }, 429);
    // Modo mantenimiento y «solo miembros»: sin sesión (ni administrador) no se entrega ningún dato
    const { maintenance, membersOnly } = await getFlags(sb);
    const adm = isAdmin(req);
    if (maintenance && !adm) return json({ maintenance: true });
    const { data, error } = await authRows(sb);
    if (error) {
      // Sin la tabla creada, la web sigue funcionando sin etiquetas
      if (/member_auth/i.test(error.message)) return json({ tags: {}, me: null, setup: false, maintenance });
      throw new Fail(error.message, 500);
    }
    const rows = data || [];
    const tags = {};
    for (const r of rows) if (r.tag_text && r.tag_color) tags[r.player_id] = { t: r.tag_text, c: r.tag_color };
    const s = await session(req, sb).catch(() => null);
    if (membersOnly && !s && !adm) return json({ locked: true, setup: true, maintenance: false });
    const [{ data: players }, hidden] = await Promise.all([sb.from('players').select('*'), hiddenIds(sb)]);
    const mains = withoutHidden(pickMains(players), hidden); // los ocultos no salen en votos, dúo, retos ni salón de la fama
    let me = null;
    if (s) { const pl = (players || []).find((p) => p.id === s.pid); if (pl) me = { id: pl.id, name: pl.game_name }; }
    const extra = await communityData(sb, s, rows, players, mains).catch((e) => { console.error('member GET', e); return { profiles: {}, lfg: [], votes: null, challenges: null, preds: null, stats: null, hof: [], myFavs: [] }; });
    return json({ tags, me, setup: true, maintenance, membersOnly, members: Object.values(mains).map((m) => m.id), ...extra });
  } catch (e) { return json({ error: e.message }, e.status || 500); }
}

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const sb = db();
    if ((await adminGuard(req, sb)).blocked) return json({ error: BLOCKED_MSG }, 429);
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
      if (row.hidden_at) throw new Fail(HIDDEN_MSG, 403);
      if (row.fails) await save(sb, p.id, { fails: 0 });
      await touchSeen(sb, p.id);
      // La app de escritorio (app: true) no usa cookies: recibe el token para mandarlo en la cabecera x-kbt-token
      return withCookie(json({ ok: true, me: { id: p.id, name: p.game_name }, ...(body.app ? { token: makeToken(p.id, row.pw_hash) } : {}) }), p.id, row.pw_hash);
    }

    // Primera vez / restablecer: usuario + código de un solo uso (lo genera el administrador) + contraseña nueva
    if (act === 'claim') {
      const p = await findPlayer(sb, body.username);
      const row = p ? await getRow(sb, p.id) : null;
      if (row && locked(row)) throw new Fail(lockMsg(row), 429);
      if (row?.hidden_at) throw new Fail(HIDDEN_MSG, 403);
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
      await touchSeen(sb, p.id);
      return withCookie(json({ ok: true, me: { id: p.id, name: p.game_name } }), p.id, h);
    }

    // A partir de aquí: miembro con sesión, o administrador
    const admin = isAdmin(req);
    const s = admin ? null : await session(req, sb);


    // ----- Acciones solo para miembros con sesión -----
    const MEMBER_ONLY = ['change_pw', 'set_profile', 'lfg', 'vote', 'unvote', 'create_challenge', 'challenge_pick', 'challenge_cancel', 'set_favs', 'pred_pick'];
    if (MEMBER_ONLY.includes(act)) {
      if (!s && !(admin && act === 'challenge_cancel')) throw new Fail('Inicia sesión para hacer esto.', 401);
      const [{ data: all }, hidden] = await Promise.all([sb.from('players').select('*'), hiddenIds(sb)]);
      const mains = withoutHidden(pickMains(all), hidden); // a un miembro oculto no se le puede votar ni elegir en retos
      const ids = Object.values(mains).map((m) => m.id);
      const isMember = (id) => ids.includes(Number(id));
      if (s && !isMember(s.pid)) throw new Fail('Tu cuenta ya no figura como miembro.', 403);

      if (act === 'change_pw') {
        const row = await getRow(sb, s.pid);
        if (locked(row)) throw new Fail(lockMsg(row), 429);
        if (!row?.pw_hash || !same(hashPw(String(body.current || ''), row.pw_salt), row.pw_hash)) { await countFail(sb, s.pid, row); throw new Fail('La contraseña actual no es correcta.', 401); }
        const pw = String(body.password || '');
        if (pw.length < 6 || pw.length > 72) throw new Fail('La contraseña nueva debe tener entre 6 y 72 caracteres.');
        const salt = crypto.randomBytes(16).toString('hex'), h = hashPw(pw, salt);
        await save(sb, s.pid, { pw_hash: h, pw_salt: salt, fails: 0, locked_until: 0 });
        return withCookie(json({ ok: true }), s.pid, h);
      }

      if (act === 'set_profile') {
        const f = {};
        if ('bio' in body) f.bio = oneLine(body.bio, 60) || null;
        if ('champ' in body) {
          const c = String(body.champ || '').trim();
          if (c && !/^[A-Za-z0-9'. &-]{1,30}$/.test(c)) throw new Fail('Campeón no válido.');
          f.fav_champ = c || null;
        }
        // La foto subida llega a la web como enlace (/api/avatar): si vuelve igual, no se toca
        if ('avatar' in body && !String(body.avatar || '').startsWith('u:/api/avatar')) {
          const a = String(body.avatar || '');
          const okChamp = /^c:[A-Za-z0-9'. &-]{1,30}$/.test(a);
          const okImg = /^u:data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(a) && a.length <= 9000;
          if (a && !okChamp && !okImg) throw new Fail('Esa foto no es válida o pesa demasiado.');
          f.avatar = a || null;
          const photo = String(body.photo || '');
          if (okImg && photo) { // versión grande para verla ampliada y como fondo del podio
            if (!/^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(photo) || photo.length > 90000) throw new Fail('La foto grande no es válida o pesa demasiado.');
            const sp = await savePhoto(sb, s.pid, photo);
            if (!sp.ok) throw new Fail('No se pudo guardar la foto. ¿Has ejecutado el SQL de la foto de perfil?', 500);
            f.avatar_v = Date.now();
          } else if (!okImg) { // al quitar la foto o elegir un campeón se borra la versión grande
            await deletePhoto(sb, s.pid);
            f.avatar_v = null;
          }
        }
        if ('role' in body) {
          if (body.role && !ROLES.includes(body.role)) throw new Fail('Rol no válido.');
          f.fav_role = body.role || null;
        }
        if ('goal_lp' in body) {
          const g = body.goal_lp == null || body.goal_lp === '' ? null : Number(body.goal_lp);
          if (g != null && !(Number.isInteger(g) && g >= 400 && g <= 2800 && g % 100 === 0)) throw new Fail('Objetivo no válido.');
          f.goal_lp = g;
        }
        if ('default_acc' in body) {
          if (!['main', 'alt'].includes(body.default_acc)) throw new Fail('Cuenta no válida.');
          f.default_acc = body.default_acc;
        }
        if (!Object.keys(f).length) throw new Fail('No hay nada que guardar.');
        await save(sb, s.pid, f);
        return json({ ok: true });
      }

      if (act === 'lfg') {
        const mins = Number(body.minutes) || 0;
        if (mins === 0) { await save(sb, s.pid, { lfg_until: null, lfg_note: null }); return json({ ok: true }); }
        if (![60, 120, 180, 240].includes(mins)) throw new Fail('Duración no válida.');
        await save(sb, s.pid, { lfg_until: Math.floor(Date.now() / 1000) + mins * 60, lfg_note: oneLine(body.note, 40) || null });
        return json({ ok: true });
      }

      if (act === 'vote' || act === 'unvote') {
        if (!VOTE_CATS.includes(body.category)) throw new Fail('Categoría no válida.');
        const week = weekKey();
        if (act === 'unvote') {
          const { error } = await sb.from('member_votes').delete().eq('week', week).eq('category', body.category).eq('voter_id', s.pid);
          if (error) throw new Fail(error.message, 500);
          return json({ ok: true });
        }
        const t = Number(body.target_id);
        if (!isMember(t)) throw new Fail('Ese jugador no es miembro.');
        if (t === s.pid) throw new Fail('No puedes votarte a ti mismo.');
        const { error } = await sb.from('member_votes').upsert({ week, category: body.category, voter_id: s.pid, target_id: t, updated_at: new Date().toISOString() }, { onConflict: 'week,category,voter_id' });
        if (error) throw new Fail(/member_votes/i.test(error.message) ? 'Falta ejecutar member-extras.sql en Supabase.' : error.message, 500);
        return json({ ok: true });
      }

      if (act === 'set_favs') {
        const f = [...new Set((Array.isArray(body.ids) ? body.ids : []).map(Number))].filter((x) => isMember(x) && x !== s.pid);
        if (f.length > 3) throw new Fail('Puedes elegir 3 favoritos como máximo.');
        await save(sb, s.pid, { favs: f });
        return json({ ok: true });
      }

      if (act === 'pred_pick') {
        if (!PRED_CATS.includes(body.category)) throw new Fail('Categoría no válida.');
        const week = weekKey();
        if (Date.now() >= predClose(week)) throw new Fail('Las predicciones de esta semana ya se cerraron (hasta el martes a las 23:59).');
        const t = Number(body.pick_id);
        if (!isMember(t)) throw new Fail('Ese jugador no es miembro.');
        const { error } = await sb.from('week_picks').upsert({ week, category: body.category, voter_id: s.pid, pick_id: t }, { onConflict: 'week,category,voter_id' });
        if (error) throw new Fail(/week_picks/i.test(error.message) ? 'Falta ejecutar member-extras.sql en Supabase.' : error.message, 500);
        return json({ ok: true });
      }

      if (act === 'create_challenge') {
        const target = Number(body.target_lp);
        if (!(Number.isInteger(target) && target >= 400 && target <= 2800 && target % 100 === 0)) throw new Fail('Rango no válido.');
        const { data: open, error: oe } = await sb.from('challenges').select('id, target_lp').eq('status', 'open');
        if (oe) throw new Fail(/challenges/i.test(oe.message) ? 'Falta ejecutar member-extras.sql en Supabase.' : oe.message, 500);
        if ((open || []).length >= 4) throw new Fail('Ya hay 4 retos abiertos. Espera a que se cierre alguno.');
        if ((open || []).some((c) => c.target_lp === target)) throw new Fail('Ya existe un reto abierto para ese rango.');
        const eligible = Object.values(mains).filter((m) => {
          const best = Math.max(-1, ...[m, ...(all || []).filter((p) => parentOf(p) === m.id)].map((p) => soloLp(p) ?? -1));
          return best < target;
        }).map((m) => m.id);
        if (eligible.length < 2) throw new Fail('Con ese rango casi nadie tendría que alcanzarlo todavía. Elige uno más alto.');
        const { error } = await sb.from('challenges').insert({ creator_id: s.pid, target_lp: target, eligible });
        if (error) throw new Fail(error.message, 500);
        return json({ ok: true });
      }

      if (act === 'challenge_pick' || act === 'challenge_cancel') {
        const { data: c, error } = await sb.from('challenges').select('*').eq('id', Number(body.id)).maybeSingle();
        if (error) throw new Fail(error.message, 500);
        if (!c || c.status !== 'open') throw new Fail('Ese reto ya no está abierto.');
        if (act === 'challenge_cancel') {
          if (!admin && c.creator_id !== s.pid) throw new Fail('Solo quien lo creó o el administrador puede cancelarlo.', 403);
          const { error: ue } = await sb.from('challenges').update({ status: 'cancelled' }).eq('id', c.id);
          if (ue) throw new Fail(ue.message, 500);
          return json({ ok: true });
        }
        const pick = Number(body.pick_id);
        if (!(c.eligible || []).map(Number).includes(pick)) throw new Fail('Ese jugador no participa en este reto.');
        const stake = body.stake == null ? 0 : Number(body.stake);
        if (!STAKES.includes(stake)) throw new Fail('Apuesta no válida.');
        if (stake > 0) {
          // Saldo libre = saldo total - apuestas en otros retos abiertos (lo calcula communityData)
          const cd = await communityData(sb, s, [], all, mains);
          const b = cd.challenges.bank?.[s.pid];
          const mineHere = cd.challenges.open.find((x) => x.id === c.id)?.myStake || 0;
          if (!b || stake > b.avail + mineHere) throw new Fail(`No tienes saldo suficiente (libre: ${b ? b.avail + mineHere : 0} pts).`);
        }
        const { error: pe } = await sb.from('challenge_picks').upsert({ challenge_id: c.id, voter_id: s.pid, pick_id: pick, stake }, { onConflict: 'challenge_id,voter_id' });
        if (pe) throw new Fail(/stake/i.test(pe.message) ? 'Falta ejecutar member-extras.sql en Supabase.' : pe.message, 500);
        return json({ ok: true });
      }
    }

    if (act === 'set_flag') {
      if (!admin) throw new Fail('Solo el administrador.', 403);
      if (!['maintenance', 'members_only'].includes(body.key)) throw new Fail('Ajuste no válido.');
      const { error } = await sb.from('site_flags').upsert({ key: body.key, value: body.on ? '1' : '0' }, { onConflict: 'key' });
      if (error) throw new Fail(/site_flags/i.test(error.message) ? 'Falta ejecutar member-extras.sql en Supabase.' : error.message, 500);
      return json({ ok: true });
    }

    // Copia de seguridad (solo administrador). 'social' = todo lo que no se puede recuperar de Riot salvo el historial de LP; 'lp' = historial de LP por tandas
    if (act === 'export_backup') {
      if (!admin) throw new Fail('Solo el administrador.', 403);
      const SECRET = /pw|hash|salt|secret|code|token|fails|locked/i;
      if (body.part === 'lp') {
        const from = Math.max(0, Number(body.from) || 0), size = 20000;
        const rows = [];
        for (let o = from; o < from + size; o += 1000) {
          const { data, error } = await sb.from('lp_history').select('*').order('at').order('player_id').range(o, o + 999);
          if (error) throw new Fail(error.message, 500);
          rows.push(...(data || []));
          if (!data || data.length < 1000) return json({ ok: true, rows, next: null });
        }
        return json({ ok: true, rows, next: from + size });
      }
      const out = {};
      for (const t of ['players', 'groups', 'group_players', 'season_snapshots', 'member_votes', 'challenges', 'challenge_picks', 'week_picks', 'member_auth', 'site_flags']) {
        const { data, error } = await sb.from(t).select('*').limit(10000);
        if (error) { out[t] = { error: error.message }; continue; }
        out[t] = t === 'member_auth' ? (data || []).map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !SECRET.test(k)))) : t === 'site_flags' ? (data || []).filter((r) => !String(r.key).startsWith('admfail:')) : data || [];
      }
      return json({ ok: true, backup: { app: 'KBT Stats', kind: 'social', at: new Date().toISOString(), tables: out } });
    }

    if (act === 'send_summary') {
      if (!admin) throw new Fail('Solo el administrador.', 403);
      return json(await sendSummary(sb, true));
    }

    if (act === 'clear_profile') {
      if (!admin) throw new Fail('Solo el administrador.', 403);
      await save(sb, Number(body.player_id), { bio: null, lfg_note: null, lfg_until: null });
      return json({ ok: true });
    }

    if (act === 'set_tag' || act === 'clear_tag') {
      const pid = admin ? Number(body.player_id) : s?.pid;
      if (!pid) throw new Fail(admin ? 'Falta el jugador.' : 'Inicia sesión para editar tu etiqueta.', 401);
      if (act === 'clear_tag') await save(sb, pid, { tag_text: null, tag_color: null });
      else await save(sb, pid, cleanTag(body.text, body.color));
      return json({ ok: true });
    }

    // Ocultar o reactivar a un miembro (inactivo). No borra nada: sus partidas siguen guardadas.
    if (act === 'admin_hide') {
      if (!admin) throw new Fail('Solo el administrador.', 403);
      const { data: all } = await sb.from('players').select('*');
      const pl = Object.values(pickMains(all)).find((x) => x.id === Number(body.player_id));
      if (!pl) throw new Fail('Ese jugador no es miembro.');
      const now = Math.floor(Date.now() / 1000);
      // Al reactivarlo, la cuenta de días sin entrar empieza de cero para que no vuelva a salir como inactivo al momento
      const f = body.hide ? { hidden_at: now, lfg_until: null, lfg_note: null } : { hidden_at: null, last_seen: now, fails: 0, locked_until: 0 };
      const { error } = await sb.from('member_auth').upsert({ player_id: pl.id, ...f, updated_at: new Date().toISOString() }, { onConflict: 'player_id' });
      if (error) throw new Fail(/hidden_at|last_seen/i.test(error.message) ? 'Falta ejecutar miembros-ocultos.sql en Supabase.' : error.message, 500);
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
      let { data: rows, error: re } = await sb.from('member_auth').select('player_id, pw_hash, tag_text, last_seen, hidden_at');
      const ready = !re; // false = falta miembros-ocultos.sql
      if (re) ({ data: rows } = await sb.from('member_auth').select('player_id, pw_hash, tag_text'));
      const by = Object.fromEntries((rows || []).map((r) => [r.player_id, r]));
      const members = Object.values(pickMains(players))
        .map((p) => ({ id: p.id, name: p.game_name, hasPw: !!by[p.id]?.pw_hash, hasTag: !!by[p.id]?.tag_text, lastSeen: Number(by[p.id]?.last_seen) || null, hidden: Number(by[p.id]?.hidden_at) || null }));
      return json({ members, hiddenReady: ready, inactiveDays: INACTIVE_DAYS });
    }

    throw new Fail('Acción no válida.');
  } catch (e) {
    if (!(e instanceof Fail)) console.error('member', e);
    return json({ error: e instanceof Fail ? e.message : 'Error del servidor.' }, e.status || 500);
  }
}
