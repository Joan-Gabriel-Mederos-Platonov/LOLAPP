import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { isAdmin } from '@/lib/auth';
import { adminGuard, BLOCKED_MSG } from '@/lib/guard';
import { getHealth, runBackup } from '@/lib/ops';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req) {
  const sb = db();
  const guard = await adminGuard(req, sb);
  if (guard.blocked) return NextResponse.json({ error: BLOCKED_MSG }, { status: 429 });
  if (!isAdmin(req)) return NextResponse.json({ error: 'Contraseña incorrecta' }, { status: 401 });
  const b = await req.json();

  if (b.action === 'check') return NextResponse.json({ ok: true });

  if (b.action === 'health') {
    try { return NextResponse.json({ ok: true, health: await getHealth(sb) }); } catch (e) { return NextResponse.json({ error: 'No se pudo leer el estado.' }, { status: 500 }); }
  }

  if (b.action === 'backup_now') {
    try { const r = await runBackup(sb); return NextResponse.json(r, { status: r.ok ? 200 : 502 }); } catch (e) { return NextResponse.json({ error: 'No se pudo hacer la copia.' }, { status: 500 }); }
  }

  if (b.action === 'add_group') {
    const name = String(b.name || '').trim();
    if (!name) return NextResponse.json({ error: 'Falta el nombre del grupo' }, { status: 400 });
    const { data, error } = await sb.from('groups').insert({ name }).select().single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, id: data.id });
  }

  if (b.action === 'delete_group') {
    await sb.from('groups').delete().eq('id', b.id);
    return NextResponse.json({ ok: true });
  }

  if (b.action === 'add_player') {
    const raw = String(b.riot_id || '');
    const i = raw.lastIndexOf('#');
    if (i < 1) return NextResponse.json({ error: 'Usa el formato Nombre#TAG' }, { status: 400 });
    const game_name = raw.slice(0, i).trim();
    const tag_line = raw.slice(i + 1).trim();
    // El PUUID se resuelve en el siguiente refresco
    const { data: existing } = await sb.from('players').select('id').eq('game_name', game_name).eq('tag_line', tag_line).maybeSingle();
    let pid = existing?.id;
    if (!pid) {
      const { data, error } = await sb.from('players').insert({ game_name, tag_line }).select().single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      pid = data.id;
    }
    await sb.from('group_players').upsert({ group_id: b.group_id, player_id: pid }, { onConflict: 'group_id,player_id', ignoreDuplicates: true });
    return NextResponse.json({ ok: true });
  }

  if (b.action === 'remove_player') {
    await sb.from('group_players').delete().eq('group_id', b.group_id).eq('player_id', b.player_id);
    return NextResponse.json({ ok: true });
  }

  if (b.action === 'save_season') {
    const label = String(b.label || '').trim();
    if (!label) return NextResponse.json({ error: 'Pon un nombre a la temporada (ej. Season 2026)' }, { status: 400 });
    const { data: ps } = await sb.from('players').select('id,game_name,tag_line,ranks');
    const now = Math.floor(Date.now() / 1000);
    const rows = (ps || []).filter((p) => Array.isArray(p.ranks) && p.ranks.length).map((p) => ({ label, player_id: p.id, player_name: `${p.game_name}#${p.tag_line}`, ranks: p.ranks, saved_at: now }));
    if (!rows.length) return NextResponse.json({ error: 'No hay elos que guardar todavía' }, { status: 400 });
    await sb.from('season_snapshots').delete().eq('label', label);
    const { error } = await sb.from('season_snapshots').insert(rows);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, saved: rows.length });
  }

  if (b.action === 'delete_season') {
    await sb.from('season_snapshots').delete().eq('label', String(b.label || ''));
    return NextResponse.json({ ok: true });
  }

  if (b.action === 'add_alt') {
    const raw = String(b.riot_id || '');
    const i = raw.lastIndexOf('#');
    if (i < 1) return NextResponse.json({ error: 'Usa el formato Nombre#TAG' }, { status: 400 });
    const game_name = raw.slice(0, i).trim();
    const tag_line = raw.slice(i + 1).trim();
    const parent_id = Number(b.parent_id);
    if (!parent_id) return NextResponse.json({ error: 'Elige de qué jugador es secundaria' }, { status: 400 });
    const { data: has } = await sb.from('players').select('id').eq('parent_id', parent_id).limit(1);
    if (has?.length) return NextResponse.json({ error: 'Ese jugador ya tiene una cuenta secundaria' }, { status: 400 });
    const { data: existing } = await sb.from('players').select('id').eq('game_name', game_name).eq('tag_line', tag_line).maybeSingle();
    if (existing) {
      await sb.from('players').update({ parent_id }).eq('id', existing.id);
      await sb.from('group_players').delete().eq('player_id', existing.id); // una secundaria no sale como principal
    } else {
      const { error } = await sb.from('players').insert({ game_name, tag_line, parent_id });
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  if (b.action === 'remove_alt') {
    await sb.from('players').delete().eq('id', b.id).not('parent_id', 'is', null);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Acción desconocida' }, { status: 400 });
}
