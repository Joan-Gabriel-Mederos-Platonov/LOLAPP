import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { isAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Contraseña incorrecta' }, { status: 401 });
  const sb = db();
  const b = await req.json();

  if (b.action === 'check') return NextResponse.json({ ok: true });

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

  return NextResponse.json({ error: 'Acción desconocida' }, { status: 400 });
}
