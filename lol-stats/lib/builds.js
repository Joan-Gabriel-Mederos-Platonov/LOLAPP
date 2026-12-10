// Builds y runas: cómo se guardan (compacto) y cómo se resumen por campeón.
//
// Por cada jugador del grupo y partida se guarda UN texto corto en participants.build (unos 90 bytes):
//   «parche|objetos|runas principales|runas secundarias|fragmentos|hechizos»
//   p. ej. «15.24|3078.3071.6333.3053.3065.3047|8000.8010.9111.9104.8299|8400.8473.8242|5008.5008.5011|4.12»
// Un texto vacío ('') significa «Riot ya no tiene esa partida»: así no se vuelve a pedir.

export function packBuild(x, info) {
  try {
    const v = String(info?.gameVersion || '').split('.').slice(0, 2).join('.');
    const items = [x.item0, x.item1, x.item2, x.item3, x.item4, x.item5].filter((n) => n > 0).join('.');
    const st = x.perks?.styles || [];
    const pri = st.find((s) => s.description === 'primaryStyle') || st[0];
    const sub = st.find((s) => s.description === 'subStyle') || st[1];
    const sp = x.perks?.statPerks || {};
    const style = (s) => (s ? [s.style, ...(s.selections || []).map((y) => y.perk)].join('.') : '');
    return [v, items, style(pri), style(sub), [sp.offense, sp.flex, sp.defense].map((n) => n || 0).join('.'), [x.summoner1Id || 0, x.summoner2Id || 0].join('.')].join('|');
  } catch { return null; }
}

// Filas de la tabla match_builds: los 10 jugadores de una partida (miembros, compañeros y rivales).
// Sin nombres ni puuid de desconocidos: solo campeón, rol, resultado, campeones rivales y build.
export function allBuildRows(match_id, info, trackedSet) {
  const ps = info?.participants || [];
  const champsOf = (team) => ps.filter((y) => y.teamId === team).map((y) => y.championName).join('.');
  const out = [];
  ps.forEach((x, slot) => {
    if (x.gameEndedInEarlySurrender) return; // rendición temprana: la build está a medias
    const build = packBuild(x, info);
    if (!build) return;
    out.push({
      match_id, slot, team_id: x.teamId, champion: x.championName, position: x.teamPosition || x.individualPosition || null,
      win: !!x.win, queue_id: info.queueId, game_start: info.gameStartTimestamp, kbt: trackedSet.has(x.puuid),
      foes: champsOf(x.teamId === 100 ? 200 : 100), build,
    });
  });
  return out;
}

const nums = (s) => (s ? s.split('.').map(Number).filter((n) => n > 0) : []);
export function unpackBuild(s) {
  if (!s) return null;
  const [v, it, pr, sb, sh, sp] = s.split('|');
  const pri = nums(pr), sub = nums(sb);
  if (!pri.length) return null;
  return { v, items: nums(it), pri: pri[0], keys: pri.slice(1), sub: sub[0] || 0, subs: sub.slice(1), shards: (sh || '').split('.').map(Number), spells: nums(sp).sort((a, b) => a - b) };
}

// ---------- Datos fijos de Riot (Data Dragon, en español), con caché de 6 h en memoria ----------
const DD = 'https://ddragon.leagueoflegends.com';
// Objetos con Heridas graves (por si la descripción de Riot cambia de texto)
const GW_IDS = new Set([3165, 3033, 3123, 3916, 3075, 3076, 6609, 3011]);
export async function loadStatic() {
  const c = (globalThis.__KBT_DD ||= {});
  if (c.data && Date.now() - c.t < 6 * 3600_000) return c.data;
  if (c.fail && Date.now() - c.fail < 60_000) return c.data || null; // si Riot falló hace poco, no se reintenta en cada visita
  try {
    const opt = { cache: 'no-store', signal: AbortSignal.timeout(6000) };
    const [ver] = await fetch(`${DD}/api/versions.json`, opt).then((r) => r.json());
    const get = (f) => fetch(`${DD}/cdn/${ver}/data/es_ES/${f}`, opt).then((r) => r.json());
    const [it, ru, su, ch] = await Promise.all([get('item.json'), get('runesReforged.json'), get('summoner.json'), get('champion.json')]);
    const items = {};
    for (const [id, d] of Object.entries(it.data || {})) {
      const boots = (d.tags || []).includes('Boots') && (d.from || []).length > 0;
      const support = (d.from || []).includes('3867'); // objetos de apoyo ya mejorados
      const done = !(d.into || []).length && (d.gold?.total || 0) >= 2000 && !(d.tags || []).includes('Consumable');
      // t = etiquetas de Riot (Armor, SpellBlock, SpellDamage…), gw = aplica Heridas graves, sr = se compra en la Grieta
      const gw = /heridas graves/i.test(d.description || '') || GW_IDS.has(Number(id));
      const buy = d.gold?.purchasable !== false && !d.requiredChampion && !d.requiredAlly;
      const sr = d.maps?.['11'] !== false && buy;
      const ha = d.maps?.['12'] === true && buy; // se compra en el Abismo de los Lamentos (ARAM), según Riot en cada parche
      items[id] = { n: d.name, k: boots ? 'b' : support || done ? 'c' : 'o', t: d.tags || [], ...(gw ? { gw: 1 } : {}), ...(sr ? {} : { x: 1 }), ...(ha ? {} : { xa: 1 }) };
    }
    // Campeones: etiquetas (Tank, Mage…) y su reparto de daño físico/mágico, por nombre interno en minúsculas
    const champs = {};
    for (const d of Object.values(ch.data || {})) champs[d.id.toLowerCase()] = { id: d.id, n: d.name, tags: d.tags || [], a: d.info?.attack || 0, m: d.info?.magic || 0, d: d.info?.defense || 0 };
    const runes = {};
    for (const st of ru || []) {
      runes[st.id] = { n: st.name, i: st.icon };
      for (const sl of st.slots || []) for (const r of sl.runes || []) runes[r.id] = { n: r.name, i: r.icon };
    }
    const spells = {};
    // m = modos en los que existe el hechizo (CLASSIC = Grieta, ARAM…), según Riot en cada parche
    for (const d of Object.values(su.data || {})) spells[d.key] = { n: d.name, i: d.image?.full, m: d.modes || [] };
    c.data = { ver, items, runes, spells, champs };
    c.t = Date.now();
    return c.data;
  } catch (e) {
    console.error('ddragon', e?.message || e);
    c.fail = Date.now();
    return c.data || null; // sin conexión con Riot: se sigue con lo último que hubiera (o sin nombres)
  }
}

// Fragmentos (no vienen en runesReforged.json)
export const SHARDS = { 5008: 'Fuerza adaptativa', 5005: 'Velocidad de ataque', 5007: 'Aceleración de habilidades', 5002: 'Armadura', 5003: 'Resistencia mágica', 5001: 'Vida (escala)', 5011: 'Vida', 5010: 'Velocidad de movimiento', 5013: 'Tenacidad y resist. a ralentizaciones' };
const BOOTS = new Set([3006, 3009, 3020, 3047, 3111, 3117, 3158, 3005, 3010, 3013]);
const kindOf = (dd, id) => dd?.items?.[id]?.k || (BOOTS.has(id) ? 'b' : id >= 3000 && id < 8000 ? 'c' : 'o');

// Puntuación: winrate «suavizado» (2 partidas no cuentan como 100 %) + un poco de premio por estar muy jugado
const score = (g, w) => (w + 5) / (g + 10) + Math.min(g, 30) / 300;
const top = (m, n, min = 1) => {
  const all = Object.values(m).sort((a, b) => b.g - a.g || b.w - a.w);
  const ok = all.filter((x) => x.g >= min);
  return (ok.length ? ok : all).slice(0, n);
};
const add = (m, key, extra, win) => { const o = (m[key] ||= { ...extra, g: 0, w: 0 }); o.g++; if (win) o.w++; };
const best = (arr, min) => {
  let b = null;
  for (const x of arr) if (x.g >= min && (!b || score(x.g, x.w) > score(b.g, b.w))) b = x;
  return b;
};

// Resumen de un campeón: rows = [{ b: build desempaquetada, win, pid }]
export function champDetail(rows, dd) {
  const g = rows.length, w = rows.filter((r) => r.win).length;
  const items = {}, boots = {}, trios = {}, pages = {}, shards = {}, spells = {}, keystones = {};
  for (const { b, win } of rows) {
    const core = [...new Set(b.items.filter((id) => kindOf(dd, id) === 'c'))];
    const bt = b.items.find((id) => kindOf(dd, id) === 'b');
    for (const id of core) add(items, id, { id }, win);
    if (bt) add(boots, bt, { id: bt }, win);
    // Núcleo: cada trío de objetos terminados que tuvo esa partida (se cuenta una vez por partida)
    const cs = [...core].sort((a, b2) => a - b2);
    const seen = new Set();
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) for (let k = j + 1; k < cs.length; k++) {
      const key = `${cs[i]}.${cs[j]}.${cs[k]}`;
      if (!seen.has(key)) { seen.add(key); add(trios, key, { ids: [cs[i], cs[j], cs[k]] }, win); }
    }
    const subs = [...b.subs].sort((a, b2) => a - b2);
    add(pages, `${b.pri}.${b.keys.join('.')}|${b.sub}.${subs.join('.')}`, { pri: b.pri, keys: b.keys, sub: b.sub, subs: b.subs }, win);
    add(keystones, b.keys[0], { id: b.keys[0] }, win);
    add(shards, b.shards.join('.'), { ids: b.shards }, win);
    if (b.spells.length === 2) add(spells, b.spells.join('.'), { ids: b.spells }, win);
  }
  // Los objetos de cada trío se ordenan por lo habitual que es cada uno (orden orientativo de compra)
  const freq = (id) => items[id]?.g || 0;
  // Una partida con 5 objetos da 10 tríos iguales en número: se descartan los que comparten 2 objetos con uno ya elegido
  // y tienen las mismas partidas (son la misma build vista desde otro ángulo). Con menos partidas sí es una variante real.
  const picked = [];
  const fsum = (t) => t.ids.reduce((a, id) => a + (items[id]?.g || 0), 0);
  for (const t of top(trios, 400, 2).sort((a, b2) => b2.g - a.g || fsum(b2) - fsum(a))) {
    if (picked.length >= 5) break;
    if (picked.some((u) => u.ids.filter((id) => t.ids.includes(id)).length >= 2 && u.g === t.g)) continue;
    picked.push(t);
  }
  const trioList = picked.map((t) => ({ ...t, ids: [...t.ids].sort((a, b2) => freq(b2) - freq(a)) }));
  const pageList = top(pages, 4, 2);
  const mark = (list, min) => { const b = best(list, min); return list.map((x) => (x === b ? { ...x, rec: true } : x)); };
  return {
    g, w,
    trios: mark(trioList, 5),
    boots: mark(top(boots, 3), 5),
    items: top(items, 10),
    pages: mark(pageList, 5),
    keystones: top(keystones, 4),
    shards: mark(top(shards, 3), 5),
    spells: mark(top(spells, 3), 5),
  };
}
