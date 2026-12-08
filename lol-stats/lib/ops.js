// Copia de seguridad semanal y panel de salud. Va en lol-stats/lib/ops.js.
// Todo cabe en el plan gratuito: las copias se guardan comprimidas en Supabase Storage (1 GB) y solo se conservan las últimas.
import zlib from 'node:zlib';
import { Buffer } from 'node:buffer';

export const BUCKET = 'kbt-backups';
const KEEP = 4; // copias semanales que se conservan
export const DB_LIMIT = 500 * 1024 * 1024; // límite del plan gratuito de Supabase (500 MB de base de datos)
export const DB_WARN = 0.8;

// Tablas de menor a mayor tamaño: si el tiempo se acaba, lo importante ya está guardado. [tabla, orden estable para paginar]
const TABLES = [
  ['players', ['id']], ['groups', ['id']], ['group_players', []], ['season_snapshots', []], ['member_votes', []], ['challenges', []],
  ['challenge_picks', []], ['week_picks', []], ['member_auth', []], ['site_flags', []], ['meta', ['key']],
  ['lp_history', ['at', 'player_id']], ['matches', []], ['participants', ['match_id', 'puuid']],
];
const SKIP_FLAG = /^admfail:/;

async function dump(sb, table, order, until) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    if (Date.now() > until) return { rows, partial: true };
    let q = sb.from(table).select('*').range(from, from + 999);
    for (const o of order) q = q.order(o);
    let { data, error } = await q;
    if (error && order.length) ({ data, error } = await sb.from(table).select('*').range(from, from + 999)); // sin orden si la columna no existe
    if (error) return { rows, error: String(error.message || error).slice(0, 160) };
    rows.push(...(data || []));
    if (!data || data.length < 1000) return { rows };
  }
}

export async function runBackup(sb, budgetMs = 45_000) {
  const until = Date.now() + budgetMs;
  const out = { app: 'KBT Stats', kind: 'full', at: new Date().toISOString(), tables: {} };
  const report = {};
  for (const [t, order] of TABLES) {
    const r = await dump(sb, t, order, until);
    out.tables[t] = t === 'site_flags' ? r.rows.filter((x) => !SKIP_FLAG.test(String(x.key))) : r.rows;
    report[t] = { rows: r.rows.length, ...(r.partial ? { partial: true } : {}), ...(r.error ? { error: r.error } : {}) };
  }
  out.report = report;
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify(out)), { level: 9 });
  const name = `kbt-${new Date().toISOString().slice(0, 10)}.json.gz`;
  const st = sb.storage.from(BUCKET);
  let up = await st.upload(name, gz, { contentType: 'application/gzip', upsert: true });
  if (up.error && /not found|bucket/i.test(String(up.error.message))) {
    await sb.storage.createBucket(BUCKET, { public: false });
    up = await st.upload(name, gz, { contentType: 'application/gzip', upsert: true });
  }
  if (up.error) return { ok: false, error: `No se pudo guardar la copia: ${up.error.message}`, report };
  // Se borran las copias antiguas (queda un máximo de KEEP)
  const list = await listBackups(sb);
  const old = list.slice(KEEP).map((f) => f.name);
  if (old.length) await st.remove(old);
  const partial = Object.values(report).some((r) => r.partial || r.error);
  return { ok: true, name, bytes: gz.length, partial, report };
}

export async function listBackups(sb) {
  const { data, error } = await sb.storage.from(BUCKET).list('', { limit: 50 });
  if (error || !data) return [];
  return data.filter((f) => /^kbt-.*\.json\.gz$/.test(f.name)).map((f) => ({ name: f.name, bytes: f.metadata?.size || 0, at: f.created_at || f.updated_at || null })).sort((a, b) => (a.name < b.name ? 1 : -1));
}

export async function dbSize(sb) {
  try { const { data, error } = await sb.rpc('kbt_db_size'); if (error || data == null) return null; return Number(data); } catch { return null; }
}

const count = async (sb, t) => { try { const r = await sb.from(t).select('*', { count: 'exact', head: true }); return r.error ? null : r.count; } catch { return null; } };

export async function getHealth(sb) {
  const meta = async (k) => { const r = await sb.from('meta').select('value').eq('key', k).maybeSingle(); return r.data?.value ?? null; };
  const flag = async (k) => { const r = await sb.from('site_flags').select('value').eq('key', k).maybeSingle(); return r.data?.value ?? null; };
  const [lr, er, alertsAt, hAlert, queue, players, parts, lp, size, backups] = await Promise.all([
    meta('last_refresh'), meta('refresh_error'), flag('alerts_last'), flag('health_alert_at'),
    count(sb, 'match_queue'), count(sb, 'players'), count(sb, 'participants'), count(sb, 'lp_history'), dbSize(sb), listBackups(sb),
  ]);
  let err = null;
  try { err = er ? JSON.parse(er) : null; } catch {}
  return {
    lastRefresh: lr ? Number(lr) : null,
    error: err ? { at: err.at || null, msg: String(err.msg || '').slice(0, 300) } : null,
    queue, players, participants: parts, lpRows: lp,
    alertsAt: alertsAt ? Number(alertsAt) : null,
    staleAlert: !!hAlert,
    db: size == null ? { known: false } : { known: true, bytes: size, limit: DB_LIMIT, pct: Math.round((size / DB_LIMIT) * 1000) / 10 },
    backups,
  };
}
