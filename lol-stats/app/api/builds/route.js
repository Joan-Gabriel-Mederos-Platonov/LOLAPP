import { NextResponse } from 'next/server';
import { db, fetchAll } from '@/lib/supabase';
import { R5_QUEUE } from '@/lib/queues';
import { canSeeData } from '@/lib/session';
import { unpackBuild, loadStatic, champDetail, SHARDS } from '@/lib/builds';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Builds y runas del grupo por campeón (solo Solo/Dúo, Flex y Ranked 5s).
//   /api/builds?q=all|420|440|9000&p=all|1|2&who=<id de jugador>&champ=Ahri
// Devuelve la lista de campeones con partidas y el resumen del campeón pedido (o del más jugado).
const RANKED = [420, 440];

async function loadRows(sb) {
  // Caché en memoria: mientras no haya partidas nuevas (o 10 min como mucho) no se vuelve a leer la base de datos
  const [{ data: lr }, { count: pending }] = await Promise.all([
    sb.from('meta').select('value').eq('key', 'last_refresh').maybeSingle(),
    sb.from('match_queue').select('*', { count: 'exact', head: true }),
  ]);
  const sig = `${lr?.value}|${pending || 0}`;
  const c = (globalThis.__KBT_BUILDS ||= {});
  if (c.sig === sig && Date.now() - c.t < 600000) return c.data;

  let r5ids = [];
  try { const { data: m } = await sb.from('meta').select('value').eq('key', 'r5_queue').maybeSingle(); r5ids = String(m?.value || '').split(',').map(Number).filter(Boolean); } catch {}
  const since = new Date(process.env.SEASON_START || '2026-01-08').getTime();
  const queues = [...RANKED, ...r5ids];
  const { data: players } = await sb.from('players').select('id,game_name,tag_line,puuid,parent_id');
  const byPuuid = {};
  for (const p of players || []) if (p.puuid) byPuuid[p.puuid] = p.parent_id || p.id; // la cuenta secundaria cuenta como su principal
  const names = Object.fromEntries((players || []).filter((p) => !p.parent_id).map((p) => [p.id, p.game_name]));

  const raw = await fetchAll(() => sb.from('participants').select('match_id,puuid,champion,win,queue_id,build').in('queue_id', queues).gte('game_start', since).not('build', 'is', null).neq('build', '').order('match_id').order('puuid'));
  const { count: missing } = await sb.from('participants').select('*', { count: 'exact', head: true }).in('queue_id', queues).gte('game_start', since).is('build', null);
  const rows = [];
  for (const r of raw) {
    const b = unpackBuild(r.build);
    if (!b || byPuuid[r.puuid] == null) continue;
    rows.push({ c: r.champion, win: r.win, q: RANKED.includes(r.queue_id) ? r.queue_id : R5_QUEUE, pid: byPuuid[r.puuid], b });
  }
  // Parches presentes, del más nuevo al más antiguo
  const vkey = (v) => v.split('.').map((n) => n.padStart(3, '0')).join('.');
  const patches = [...new Set(rows.map((r) => r.b.v).filter(Boolean))].sort((a, b) => vkey(b).localeCompare(vkey(a)));
  const data = { rows, patches, names, missing: missing || 0 };
  c.sig = sig; c.t = Date.now(); c.data = data;
  return data;
}

export async function GET(req) {
  const sb = db();
  const gate = await canSeeData(req, sb);
  if (!gate.ok) return NextResponse.json({ error: 'Inicia sesión como miembro para ver las builds.', locked: true }, { status: 401 });
  try {
    const url = new URL(req.url);
    const q = Number(url.searchParams.get('q')) || 0;
    const p = Number(url.searchParams.get('p')) || 0;
    const who = Number(url.searchParams.get('who')) || 0;
    const { rows, patches, names, missing } = await loadRows(sb);
    const okPatch = p ? new Set(patches.slice(0, p)) : null;
    let pool = rows.filter((r) => (!q || r.q === q) && (!okPatch || okPatch.has(r.b.v)));
    if (who) pool = pool.filter((r) => r.pid === who);

    const champs = {};
    for (const r of pool) { const x = (champs[r.c] ||= [r.c, 0, 0]); x[1]++; if (r.win) x[2]++; }
    const list = Object.values(champs).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const want = url.searchParams.get('champ');
    const champ = list.find((x) => x[0] === want)?.[0] || list[0]?.[0] || null;

    let detail = null, dict = null, ver = null;
    if (champ) {
      const mine = pool.filter((r) => r.c === champ);
      const dd = await loadStatic();
      detail = champDetail(mine, dd);
      const byP = {};
      for (const r of mine) { const x = (byP[r.pid] ||= { id: r.pid, name: names[r.pid] || '?', g: 0, w: 0 }); x.g++; if (r.win) x.w++; }
      detail.players = Object.values(byP).sort((a, b) => b.g - a.g).slice(0, 8);
      // Solo los nombres e iconos que se van a pintar
      const ids = { i: new Set(), r: new Set(), s: new Set() };
      for (const t of detail.trios) t.ids.forEach((id) => ids.i.add(id));
      for (const x of [...detail.boots, ...detail.items]) ids.i.add(x.id);
      for (const pg of detail.pages) [pg.pri, pg.sub, ...pg.keys, ...pg.subs].forEach((id) => ids.r.add(id));
      for (const k of detail.keystones) ids.r.add(k.id);
      for (const s of detail.spells) s.ids.forEach((id) => ids.s.add(id));
      dict = {
        i: Object.fromEntries([...ids.i].map((id) => [id, dd?.items?.[id]?.n || `Objeto ${id}`])),
        r: Object.fromEntries([...ids.r].map((id) => [id, dd?.runes?.[id] ? [dd.runes[id].n, dd.runes[id].i] : [`Runa ${id}`, '']])),
        s: Object.fromEntries([...ids.s].map((id) => [id, dd?.spells?.[id] ? [dd.spells[id].n, dd.spells[id].i] : [`Hechizo ${id}`, '']])),
        f: SHARDS,
      };
      ver = dd?.ver || null;
    }
    return NextResponse.json({ ok: true, champs: list, champ, detail, dict, ver, patches: patches.slice(0, 2), missing, total: rows.length });
  } catch (e) {
    console.error('builds', e);
    const noCol = /build/i.test(String(e?.message || e?.details || ''));
    return NextResponse.json({ ok: false, setup: noCol, error: noCol ? 'Falta ejecutar builds.sql en Supabase.' : 'No se pudieron calcular las builds ahora mismo.' }, { status: noCol ? 200 : 500 });
  }
}
