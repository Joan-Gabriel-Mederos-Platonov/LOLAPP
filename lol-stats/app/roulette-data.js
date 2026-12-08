/* Ruleta de partida · lógica y datos (sin pantalla).
   Los datos son los reales del parche actual de Riot (Data Dragon, gratis y sin clave): campeones, objetos, botas y runas.
   roulette.js solo se ocupa de dibujar y animar; todo lo que elige la ruleta se decide aquí. */

export const BASE = 'https://ddragon.leagueoflegends.com/cdn';
export const LINES = [['TOP', 'Top'], ['JUNGLE', 'Jungla'], ['MIDDLE', 'Mid'], ['BOTTOM', 'ADC'], ['UTILITY', 'Support']];
// Ritmo de la tirada (en milisegundos). Para acelerarla o frenarla más, basta con cambiar estos números.
// MS = lo que gira cada rodillo; GAP = la pausa de suspense después de que se para y antes de que empiece el siguiente.
export const MS = { champ: 4200, line: 3000, key: 2300, rune: 1300, sec: 1500, item: 1600, boots: 2600 };
export const GAP = { champ: 1300, line: 900, prim: 350, sec: 450, item: 400, boots: 800 };
const SUPPORT_BASE = ['3865', '3866', '3867']; // objetos de misión de Support

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

/* ---------- Descarga (una sola vez por parche) ---------- */
const CACHE = {};
export function loadData(ver) {
  if (!CACHE[ver]) {
    const get = (f) => fetch(`${BASE}/${ver}/data/es_ES/${f}.json`).then((r) => { if (!r.ok) throw new Error(f); return r.json(); });
    CACHE[ver] = Promise.all([get('champion'), get('item'), get('runesReforged')])
      .then(([c, i, r]) => ({ champs: Object.values(c.data), items: i.data, trees: r }))
      .catch((e) => { delete CACHE[ver]; throw e; });
  }
  return CACHE[ver];
}

/* ---------- Reglas de qué puede salir ---------- */
// Objetos terminados de la Grieta del Invocador y botas de nivel 2. Los de Support solo salen en la línea Support.
export function itemPools(items, champId, isSupport) {
  const final = [], boots = [], seen = new Set();
  for (const [id, it] of Object.entries(items || {})) {
    if (!it.gold?.purchasable || !it.maps?.['11'] || it.inStore === false || it.hideFromAll || it.consumed) continue;
    if (it.requiredAlly || (it.requiredChampion && it.requiredChampion !== champId)) continue;
    if (it.into?.length || seen.has(it.name)) continue;
    const tags = it.tags || [];
    if (tags.includes('Boots')) { if (it.gold.total >= 700) { seen.add(it.name); boots.push({ id, name: it.name }); } continue; }
    if (!it.from?.length || it.gold.total < 1800) continue;
    if (tags.some((t) => ['Trinket', 'Consumable', 'Lane', 'Jungle', 'Vision'].includes(t))) continue;
    const sup = tags.includes('GoldPer') || it.from.some((f) => SUPPORT_BASE.includes(String(f)));
    if (sup && !isSupport) continue;
    seen.add(it.name);
    final.push({ id, name: it.name });
  }
  return { final, boots };
}

// Árbol principal (runa clave + 3) y árbol secundario distinto (2 runas de filas diferentes)
export function rollRunes(trees) {
  const pi = Math.floor(Math.random() * trees.length);
  const prim = trees[pi];
  const sec = pick(trees.filter((_, i) => i !== pi));
  const keystone = pick(prim.slots[0].runes);
  const minors = prim.slots.slice(1, 4).map((s) => pick(s.runes));
  const rows = shuffle([0, 1, 2]).slice(0, 2).sort();
  const secRunes = rows.map((r) => pick(sec.slots.slice(1, 4)[r].runes));
  return { prim, sec, keystone, minors, secRunes };
}

/* ---------- Una tirada completa ---------- */
// Devuelve los huecos de la máquina en el orden en que salen: campeón, línea, 4 runas del árbol principal, 2 del secundario, objetos y botas.
// Cada hueco: { g: grupo, ms, size, wide?, pool: lo que "gira", target: lo que sale, tree?: nombre del árbol }
export function buildRoll(dd, ver, lineKey) {
  const champ = pick(dd.champs);
  const line = lineKey ? LINES.find((l) => l[0] === lineKey) : pick(LINES);
  const { final, boots } = itemPools(dd.items, champ.id, line[0] === 'UTILITY');
  const n = line[0] === 'BOTTOM' ? 6 : 5; // el ADC lleva 6 objetos y botas; el resto, 5 y botas
  if (final.length < n || !boots.length) throw new Error('items');
  const R = rollRunes(dd.trees);
  const allRunes = dd.trees.flatMap((t) => t.slots.flatMap((s) => s.runes));
  const itemImg = (i) => `${BASE}/${ver}/img/item/${i.id}.png`;
  const runeImg = (r) => `${BASE}/img/${r.icon}`;
  const pools = {
    champ: dd.champs.map((c) => ({ img: `${BASE}/${ver}/img/champion/${c.id}.png`, label: c.name })),
    line: LINES.map(([, l]) => ({ text: l, label: l })),
    rune: allRunes.map((r) => ({ img: runeImg(r), label: r.name })),
    item: final.map((i) => ({ img: itemImg(i), label: i.name })),
    boots: boots.map((i) => ({ img: itemImg(i), label: i.name })),
  };
  const bi = pick(boots);
  const slots = [
    { g: 'champ', ms: MS.champ, gap: GAP.champ, big: true, size: 112, pool: pools.champ, target: { img: `${BASE}/${ver}/img/champion/${champ.id}.png`, label: champ.name } },
    { g: 'line', ms: MS.line, gap: GAP.line, big: true, size: 112, wide: true, pool: pools.line, target: { text: line[1], label: line[1] } },
    { g: 'prim', ms: MS.key, gap: GAP.prim, size: 56, pool: pools.rune, target: { img: runeImg(R.keystone), label: R.keystone.name }, tree: R.prim.name },
    ...R.minors.map((r) => ({ g: 'prim', ms: MS.rune, gap: GAP.prim, size: 56, pool: pools.rune, target: { img: runeImg(r), label: r.name } })),
    ...R.secRunes.map((r, i) => ({ g: 'sec', ms: MS.sec, gap: GAP.sec, size: 56, pool: pools.rune, target: { img: runeImg(r), label: r.name }, ...(i === 0 ? { tree: R.sec.name } : {}) })),
    ...shuffle(final).slice(0, n).map((i) => ({ g: 'item', ms: MS.item, gap: GAP.item, size: 56, pool: pools.item, target: { img: itemImg(i), label: i.name } })),
    { g: 'boots', ms: MS.boots, gap: GAP.boots, big: true, size: 56, pool: pools.boots, target: { img: itemImg(bi), label: bi.name } },
  ];
  const names = (g) => slots.filter((s) => s.g === g).map((s) => s.target.label);
  const text = [
    `Campeón: ${champ.name} · Línea: ${line[1]}`,
    `Runas: ${R.prim.name} (${names('prim').join(', ')}) + ${R.sec.name} (${names('sec').join(', ')})`,
    `Objetos: ${names('item').join(', ')} + Botas: ${names('boots')[0]}`,
  ].join('\n');
  return { slots, text, champId: champ.id, champName: champ.name, lineKey: line[0], lineName: line[1], splash: `${BASE}/img/champion/splash/${champ.id}_0.jpg` };
}

// Paso de la barra de progreso al que pertenece un hueco: 0 campeón · 1 línea · 2 runas · 3 objetos
export const STEPS = ['Campeón', 'Línea', 'Runas', 'Objetos'];
export const stepOf = (g) => ({ champ: 0, line: 1, prim: 2, sec: 2, item: 3, boots: 3 }[g] ?? 0);
