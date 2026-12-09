import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// Descarga de la app de escritorio «KBT Builds» (Windows). El instalador vive en GitHub Releases (gratis).
//   /api/app          -> redirige al instalador .exe más reciente
//   /api/app?info=1   -> { version, url, page } (la app lo usa para avisar de versiones nuevas)
const REPO = 'Joan-Gabriel-Mederos-Platonov/LOLAPP';
const PAGE = `https://github.com/${REPO}/releases`;

async function latest() {
  const c = (globalThis.__KBT_APPREL ||= {});
  if (c.data && Date.now() - c.t < 30 * 60_000) return c.data; // GitHub deja 60 consultas/hora sin clave: se guarda 30 min
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=10`, { headers: { accept: 'application/vnd.github+json' }, cache: 'no-store', signal: AbortSignal.timeout(5000) });
    const list = r.ok ? await r.json() : [];
    const rel = (list || []).find((x) => !x.draft && String(x.tag_name).startsWith('app-v'));
    const exe = rel?.assets?.find((a) => /setup\.exe$/i.test(a.name)) || rel?.assets?.find((a) => /\.exe$/i.test(a.name));
    c.data = rel ? { version: String(rel.tag_name).replace(/^app-v/, ''), url: exe?.browser_download_url || rel.html_url, page: rel.html_url } : null;
    c.t = Date.now();
    return c.data;
  } catch { return c.data || null; }
}

export async function GET(req) {
  const info = new URL(req.url).searchParams.get('info');
  const rel = await latest();
  if (info) return NextResponse.json(rel || { version: null, url: PAGE, page: PAGE });
  return NextResponse.redirect(rel?.url || PAGE, 302);
}
