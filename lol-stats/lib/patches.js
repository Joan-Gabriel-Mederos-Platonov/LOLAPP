// Parches de League of Legends: lista con fecha y hora, y cambios del parche (campeones, objetos, Grieta...).
// Va en lol-stats/lib/patches.js. Lo usa /api/patches. Lee las notas oficiales de Riot (leagueoflegends.com) y las guarda en caché.
// Nada de esto necesita claves ni base de datos: es contenido público de Riot.

const LIST_URL = 'https://www.leagueoflegends.com/en-us/news/tags/patch-notes/';
const HEADERS = { 'user-agent': 'Mozilla/5.0 (compatible; KBT-Stats/1.0)', 'accept-language': 'es-ES,es;q=0.9,en;q=0.6', accept: 'text/html' };
const ISO = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g;
const HREF = /(?:href=["'\\]*|"url":\s*"|\()((?:https?:\/\/www\.leagueoflegends\.com)?\/[a-z]{2}-[a-z]{2}\/news\/game-updates\/[^"'\s\\)]*?patch-(\d+)-(\d+)-notes)/g;

const sleepFetch = async (url) => {
  const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(9000), cache: 'no-store' });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.text();
};

/* ---------- Lista de parches con su fecha y hora ---------- */
export function parseList(html) {
  const stamps = [];
  for (const m of html.matchAll(ISO)) stamps.push({ at: m[0], pos: m.index });
  const best = {}; // versión → { url, at, dist }
  for (const m of html.matchAll(HREF)) {
    const version = `${Number(m[2])}.${Number(m[3])}`;
    let near = null, dist = Infinity;
    for (const s of stamps) { const d = Math.abs(s.pos - m.index); if (d < dist) { dist = d; near = s.at; } }
    const url = m[1].startsWith('http') ? m[1] : `https://www.leagueoflegends.com${m[1]}`;
    if (!best[version] || dist < best[version].dist) best[version] = { version, url: url.replace(/\/?$/, '/'), at: dist < 2500 ? near : null, dist };
  }
  const num = (v) => { const [a, b] = v.split('.').map(Number); return a * 1000 + b; };
  return Object.values(best).sort((a, b) => num(b.version) - num(a.version)).map(({ dist, ...p }) => p);
}

/* ---------- Texto limpio de un trozo de HTML ---------- */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rArr: '⇒', hellip: '…' };
const clean = (s) => String(s || '')
  .replace(/<br\s*\/?>/gi, ' ')
  .replace(/<[^>]+>/g, '')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&([a-z]+);/gi, (m, n) => ENT[n] ?? m)
  .replace(/\s+/g, ' ')
  .trim();
const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/* ---------- Cambios de un parche ---------- */
// La página de Riot tiene: H2 = sección (Campeones, Objetos, Grieta...), H3 = campeón u objeto, H4 = habilidad, viñetas «valor ⇒ valor nuevo».
export function parsePatch(html) {
  const body = html.replace(/<(script|style|svg|noscript)\b[\s\S]*?<\/\1>/gi, ' ');
  const re = /<(h[1-4]|blockquote|li|p)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  const toks = [];
  for (const m of body.matchAll(re)) { const t = clean(m[2]); if (t) toks.push([m[1].toLowerCase(), t]); }
  // El artículo empieza en el título con el número de versión; termina en «artículos relacionados»
  let start = toks.findIndex(([k, t]) => k === 'h1' && /\d+\.\d+/.test(t));
  if (start < 0) start = 0;
  const title = toks[start]?.[0] === 'h1' ? toks[start][1] : '';
  const sections = [];
  let sec = null, ent = null, grp = null, sub = '';
  const addBlock = (text) => { if (sec && sec.blocks.length < 160) sec.blocks.push({ sub, text: cut(text, 420) }); };
  for (let i = start + 1; i < toks.length; i++) {
    const [k, t] = toks[i];
    if (k === 'h1') continue;
    if (k === 'h2') {
      if (/related|relacionad/i.test(t)) break;
      sec = { title: cut(t, 80), entries: [], blocks: [] }; sections.push(sec); ent = null; grp = null; sub = '';
      continue;
    }
    if (!sec) continue; // texto de portada antes de la primera sección: se ignora
    if (k === 'h3') { ent = { name: cut(t, 80), sub, note: '', groups: [] }; grp = null; if (sec.entries.length < 220) sec.entries.push(ent); continue; }
    if (k === 'h4') {
      if (ent) { grp = { title: cut(t, 100), lines: [] }; ent.groups.push(grp); } else { sub = cut(t, 80); ent = null; grp = null; }
      continue;
    }
    if (k === 'blockquote' || k === 'p') {
      if (ent && !ent.groups.length) ent.note = cut(`${ent.note} ${t}`.trim(), 500);
      else if (ent && grp) { if (grp.lines.length < 40) grp.lines.push(cut(t, 300)); }
      else addBlock(t);
      continue;
    }
    if (k === 'li') {
      if (ent) { if (!grp) { grp = { title: '', lines: [] }; ent.groups.push(grp); } if (grp.lines.length < 40) grp.lines.push(cut(t, 300)); } else addBlock(t);
    }
  }
  const keep = sections.filter((s) => s.entries.length || s.blocks.length).slice(0, 24);
  return { title, sections: keep };
}

/* ---------- Descarga con caché en memoria ---------- */
const mem = { list: null, t: 0, detail: {} };
const LIST_TTL = 30 * 60_000, DETAIL_TTL = 6 * 3600_000;

export async function getList() {
  if (mem.list && Date.now() - mem.t < LIST_TTL) return mem.list;
  const list = parseList(await sleepFetch(LIST_URL)).slice(0, 12);
  if (list.length) { mem.list = list; mem.t = Date.now(); }
  return list;
}

export async function getDetail(patch) {
  const hit = mem.detail[patch.version];
  if (hit && Date.now() - hit.t < DETAIL_TTL) return hit.data;
  // Primero en español; si esa página no existe, en inglés
  let html = null, lang = 'es';
  try { html = await sleepFetch(patch.url.replace('/en-us/', '/es-es/')); } catch { html = null; }
  if (!html) { html = await sleepFetch(patch.url); lang = 'en'; }
  const data = { ...parsePatch(html), lang };
  if (data.sections.length) mem.detail[patch.version] = { t: Date.now(), data };
  return data;
}

/* ---------- Historial de cambios de un campeón o un objeto en los últimos parches ---------- */
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Pura (sin red) para poder probarla: busca en las secciones de campeones u objetos las entradas con ese nombre
export function matchChanges(details, kind, names) {
  const want = names.map(norm).filter(Boolean);
  const secRe = kind === 'item' ? /objet|item/ : /campeon|champion/;
  const out = [];
  for (const { patch, data } of details) {
    for (const sec of data.sections) {
      if (!secRe.test(norm(sec.title))) continue;
      for (const e of sec.entries) {
        if (want.includes(norm(e.name))) out.push({ version: patch.version, at: patch.at, url: patch.url, note: e.note, groups: e.groups });
      }
    }
  }
  return out;
}

export async function findChanges(kind, names, count = 8) {
  const list = (await getList()).slice(0, count);
  const res = await Promise.allSettled(list.map(async (patch) => ({ patch, data: await getDetail(patch) })));
  const details = res.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  return { changes: matchChanges(details, kind, names), checked: details.length, total: list.length };
}
