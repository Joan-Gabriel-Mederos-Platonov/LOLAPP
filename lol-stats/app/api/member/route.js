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


// ---------- Perfil, objetivo, dúo, votos y retos ----------
const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
const VOTE_CATS = ['mvp', 'play', 'troll'];
const SOLO = 'RANKED_SOLO_5x5';
const TIER_IDX = { IRON: 0, BRONZE: 1, SILVER: 2, GOLD: 3, PLATINUM: 4, EMERALD: 5, DIAMOND: 6, MASTER: 7, GRANDMASTER: 7, CHALLENGER: 7 };
const DIV_LP = { IV: 0, III: 100, II: 200, I: 300 };
const lpTotal = (tier, rank, lp) => {
  const i = TIER_IDX[String(tier || '').toUpperCase()];
  if (i == null) return null;
  return i >= 7 ? 2800 + (Number(lp) || 0) : i * 400 + (DIV_LP[String(rank || '').toUpperCase()] ?? 0) + (Number(lp) || 0);
};
const soloLp = (p) => {
  const arr = Array.isArray(p?.ranks) ? p.ranks : Object.values(p?.ranks || {});
  const e = arr.find((x) => x?.queueType === SOLO);
  return e ? lpTotal(e.tier, e.rank, e.leaguePoints) : null;
};
const weekKey = (d = new Date()) => {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const y = t.getUTCFullYear();
  return `${y}-W${String(Math.ceil(((t - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7)).padStart(2, '0')}`;
};
const toMs = (v) => { if (v == null) return NaN; if (typeof v === 'number') return v < 1e12 ? v * 1000 : v; const n = Number(v); return Number.isFinite(n) && /^\d+$/.test(String(v)) ? (n < 1e12 ? n * 1000 : n) : Date.parse(v); };
const oneLine = (s, max) => Array.from(String(s ?? '').normalize('NFKC').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, max).join('');
const missingTbl = (e) => e && /relation|does not exist|schema cache|column/i.test(e.message || '');

// Cuentas (principal + secundarias) de cada miembro
function accountsOf(allPlayers, mains) {
  const out = {};
  for (const m of Object.values(mains)) out[m.id] = [m.id];
  for (const p of allPlayers || []) { const par = parentOf(p); if (par && out[par]) out[par].push(p.id); }
  return out;
}

// Cierra los retos abiertos cuyo objetivo ya ha alcanzado alguien (primera foto del historial de Solo/Dúo posterior a la creación del reto)
async function resolveOpen(sb, open, allPlayers, mains) {
  if (!open.length) return;
  const acc = accountsOf(allPlayers, mains);
  const owner = {};
  for (const [mid, ids] of Object.entries(acc)) for (const id of ids) owner[id] = Number(mid);
  const { data: hist, error } = await sb.from('lp_history').select('player_id, tier, rank, lp, at').eq('queue_type', SOLO).in('player_id', Object.keys(owner).map(Number)).limit(20000);
  if (error) return;
  const byId = Object.fromEntries((allPlayers || []).map((p) => [p.id, p]));
  for (const c of open) {
    const since = toMs(c.created_at) || 0;
    let best = null;
    for (const mid of c.eligible || []) {
      let t = Infinity;
      for (const h of hist || []) {
        if (owner[h.player_id] !== Number(mid)) continue;
        const ms = toMs(h.at);
        if (!(ms >= since - 60000)) continue;
        const v = lpTotal(h.tier, h.rank, h.lp);
        if (v != null && v >= c.target_lp && ms < t) t = ms;
      }
      if (t === Infinity) for (const id of acc[mid] || []) { const v = soloLp(byId[id]); if (v != null && v >= c.target_lp) t = Math.min(t, Date.now()); }
      if (t !== Infinity && (!best || t < best.t)) best = { mid: Number(mid), t };
    }
    if (best) {
      await sb.from('challenges').update({ status: 'done', winner_id: best.mid, won_at: new Date(best.t).toISOString() }).eq('id', c.id).eq('status', 'open');
      c.status = 'done'; c.winner_id = best.mid; c.won_at = new Date(best.t).toISOString();
    }
  }
}

async function communityData(sb, s, rows, allPlayers, mains) {
  const ids = new Set(Object.values(mains).map((m) => m.id));
  const now = Math.floor(Date.now() / 1000);
  const profiles = {}, lfg = [];
  for (const r of rows) {
    const o = {};
    if (r.bio) o.b = r.bio;
    if (r.fav_champ) o.c = r.fav_champ;
    if (r.fav_role) o.r = r.fav_role;
    if (r.goal_lp) o.g = r.goal_lp;
    if (r.default_acc === 'alt') o.d = 'alt';
    if (Object.keys(o).length) profiles[r.player_id] = o;
    if ((r.lfg_until || 0) > now && ids.has(r.player_id)) lfg.push({ id: r.player_id, until: r.lfg_until, note: r.lfg_note || '' });
  }
  lfg.sort((a, b) => a.until - b.until);

  const cur = weekKey(), prev = weekKey(new Date(Date.now() - 7 * 86400000));
  const votes = { week: cur, counts: { mvp: {}, play: {}, troll: {} }, mine: {}, prev: { week: prev, win: {} }, ok: true };
  const pc = { mvp: {}, play: {}, troll: {} };
  const vr = await sb.from('member_votes').select('week, category, voter_id, target_id').in('week', [cur, prev]);
  if (vr.error) votes.ok = false;
  for (const v of vr.data || []) {
    if (!VOTE_CATS.includes(v.category)) continue;
    if (v.week === cur) { votes.counts[v.category][v.target_id] = (votes.counts[v.category][v.target_id] || 0) + 1; if (s && v.voter_id === s.pid) votes.mine[v.category] = v.target_id; }
    else pc[v.category][v.target_id] = (pc[v.category][v.target_id] || 0) + 1;
  }
  for (const c of VOTE_CATS) {
    const e = Object.entries(pc[c]); if (!e.length) continue;
    const n = Math.max(...e.map(([, k]) => k));
    votes.prev.win[c] = { ids: e.filter(([, k]) => k === n).map(([id]) => Number(id)), n };
  }

  const challenges = { open: [], done: [], score: {}, ok: true };
  const cr = await sb.from('challenges').select('*').order('id', { ascending: false }).limit(200);
  if (cr.error) challenges.ok = false;
  else {
    const list = cr.data || [];
    await resolveOpen(sb, list.filter((c) => c.status === 'open'), allPlayers, mains);
    const pr = await sb.from('challenge_picks').select('challenge_id, voter_id, pick_id').in('challenge_id', list.map((c) => c.id));
    const picks = {};
    for (const p of pr.data || []) (picks[p.challenge_id] ||= []).push(p);
    for (const c of list) {
      if (c.status === 'cancelled') continue;
      const ps = picks[c.id] || [];
      const cnt = {}; for (const p of ps) cnt[p.pick_id] = (cnt[p.pick_id] || 0) + 1;
      const item = { id: c.id, creator: c.creator_id, target: c.target_lp, eligible: c.eligible || [], winner: c.winner_id, wonAt: c.won_at, at: c.created_at, picks: cnt, mine: s ? ps.find((p) => p.voter_id === s.pid)?.pick_id ?? null : null };
      if (c.status === 'open') challenges.open.push(item);
      else {
        challenges.done.push(item);
        const sc = (challenges.score[c.winner_id] ||= { w: 0, h: 0 }); sc.w++;
        for (const p of ps) if (p.pick_id === c.winner_id) (challenges.score[p.voter_id] ||= { w: 0, h: 0 }).h++;
      }
    }
    challenges.open.reverse();
    challenges.done = challenges.done.slice(0, 12);
  }
  return { profiles, lfg, votes, challenges };
}

export async function GET(req) {
  try {
    const sb = db();
    // Modo mantenimiento: si está activo, solo el administrador recibe datos
    const fl = await sb.from('site_flags').select('value').eq('key', 'maintenance').maybeSingle();
    const maintenance = fl.data?.value === '1';
    if (maintenance && !isAdmin(req)) return json({ maintenance: true });
    const { data, error } = await sb.from('member_auth').select('*');
    if (error) {
      // Sin la tabla creada, la web sigue funcionando sin etiquetas
      if (/member_auth/i.test(error.message)) return json({ tags: {}, me: null, setup: false, maintenance });
      throw new Fail(error.message, 500);
    }
    const rows = data || [];
    const tags = {};
    for (const r of rows) if (r.tag_text && r.tag_color) tags[r.player_id] = { t: r.tag_text, c: r.tag_color };
    const s = await session(req, sb).catch(() => null);
    const { data: players } = await sb.from('players').select('*');
    const mains = pickMains(players);
    let me = null;
    if (s) { const pl = (players || []).find((p) => p.id === s.pid); if (pl) me = { id: pl.id, name: pl.game_name }; }
    const extra = await communityData(sb, s, rows, players, mains).catch((e) => { console.error('member GET', e); return { profiles: {}, lfg: [], votes: null, challenges: null }; });
    return json({ tags, me, setup: true, maintenance, members: Object.values(mains).map((m) => m.id), ...extra });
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


    // ----- Acciones solo para miembros con sesión -----
    const MEMBER_ONLY = ['change_pw', 'set_profile', 'lfg', 'vote', 'unvote', 'create_challenge', 'challenge_pick', 'challenge_cancel'];
    if (MEMBER_ONLY.includes(act)) {
      if (!s && !(admin && act === 'challenge_cancel')) throw new Fail('Inicia sesión para hacer esto.', 401);
      const { data: all } = await sb.from('players').select('*');
      const mains = pickMains(all);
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
        const { error: pe } = await sb.from('challenge_picks').upsert({ challenge_id: c.id, voter_id: s.pid, pick_id: pick }, { onConflict: 'challenge_id,voter_id' });
        if (pe) throw new Fail(pe.message, 500);
        return json({ ok: true });
      }
    }

    if (act === 'set_maintenance') {
      if (!admin) throw new Fail('Solo el administrador.', 403);
      const { error } = await sb.from('site_flags').upsert({ key: 'maintenance', value: body.on ? '1' : '0' }, { onConflict: 'key' });
      if (error) throw new Fail(/site_flags/i.test(error.message) ? 'Falta ejecutar member-extras.sql en Supabase.' : error.message, 500);
      return json({ ok: true, maintenance: !!body.on });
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
