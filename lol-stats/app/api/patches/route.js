import { NextResponse } from 'next/server';
import { getList, getDetail, findChanges, parseList, parsePatch } from '@/lib/patches';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Parches de LoL. /api/patches → lista con fecha y hora; /api/patches?v=26.23 → cambios de ese parche.
// /api/patches?debug=1 → resumen técnico para comprobar que la lectura de Riot funciona.
const CACHE = { 'cache-control': 'public, s-maxage=1800, stale-while-revalidate=7200' };

export async function GET(req) {
  const url = new URL(req.url);
  try {
    const list = await getList();
    if (url.searchParams.get('debug')) {
      const first = list[0];
      let detail = null;
      if (first) { try { const d = await getDetail(first); detail = { lang: d.lang, title: d.title, sections: d.sections.map((s) => ({ t: s.title, entries: s.entries.length, blocks: s.blocks.length })) }; } catch (e) { detail = { error: String(e.message || e).slice(0, 160) }; } }
      return NextResponse.json({ patches: list.length, first3: list.slice(0, 3), detail });
    }
    // /api/patches?kind=champion&q=Annie&alt=Annie → cambios de ese campeón (o kind=item) en los últimos parches
    const kind = url.searchParams.get('kind');
    if (kind === 'champion' || kind === 'item') {
      const names = [url.searchParams.get('q'), url.searchParams.get('alt')].filter(Boolean).map((s) => s.slice(0, 60));
      if (!names.length) return NextResponse.json({ error: 'Falta el nombre.' }, { status: 400 });
      const r = await findChanges(kind, names);
      return NextResponse.json({ ok: true, ...r }, { headers: CACHE });
    }
    const v = url.searchParams.get('v');
    if (v) {
      const p = list.find((x) => x.version === v);
      if (!p) return NextResponse.json({ error: 'Parche no encontrado.' }, { status: 404 });
      const d = await getDetail(p);
      return NextResponse.json({ ok: true, version: p.version, at: p.at, url: p.url, ...d }, { headers: CACHE });
    }
    return NextResponse.json({ ok: true, list }, { headers: CACHE });
  } catch (e) {
    console.error('patches', e);
    return NextResponse.json({ ok: false, error: 'No se pudieron leer los parches de Riot ahora mismo.' }, { status: 502 });
  }
}
// (parseList y parsePatch se exportan desde lib/patches para poder probarlos por separado)
void parseList; void parsePatch;
