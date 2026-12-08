'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { iconUrl, hide } from './ui';

/* Ruleta de partida: campeón → línea → runas → objetos y botas, uno a uno, como una máquina recreativa.
   Los datos son los reales del parche actual (Data Dragon de Riot, gratis y sin clave). Se descargan solo al pulsar «Girar». */

const BASE = 'https://ddragon.leagueoflegends.com/cdn';
const LINES = [['TOP', 'Top'], ['JUNGLE', 'Jungla'], ['MIDDLE', 'Mid'], ['BOTTOM', 'ADC'], ['UTILITY', 'Support']];
const SUPPORT_BASE = ['3865', '3866', '3867']; // objetos de misión de Support
const MS = { champ: 2000, line: 1300, rune: 650, item: 750, boots: 850 };

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const reduceMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const CACHE = {};
function loadData(ver) {
  if (!CACHE[ver]) {
    const get = (f) => fetch(`${BASE}/${ver}/data/es_ES/${f}.json`).then((r) => { if (!r.ok) throw new Error(f); return r.json(); });
    CACHE[ver] = Promise.all([get('champion'), get('item'), get('runesReforged')])
      .then(([c, i, r]) => ({ champs: Object.values(c.data), items: i.data, trees: r }))
      .catch((e) => { delete CACHE[ver]; throw e; });
  }
  return CACHE[ver];
}

// Objetos terminados que se pueden comprar en la Grieta del Invocador, y botas de nivel 2
function itemPools(items, champId, isSupport) {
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

function rollRunes(trees) {
  const pi = Math.floor(Math.random() * trees.length);
  const prim = trees[pi];
  const sec = pick(trees.filter((_, i) => i !== pi));
  const keystone = pick(prim.slots[0].runes);
  const minors = prim.slots.slice(1, 4).map((s) => pick(s.runes));
  const rows = shuffle([0, 1, 2]).slice(0, 2).sort();
  const secRunes = rows.map((r) => pick(sec.slots.slice(1, 4)[r].runes));
  return { prim, sec, keystone, minors, secRunes };
}

// Prepara todos los huecos de la máquina, en el orden en que salen
function buildSlots(dd, ver, lineKey) {
  const champ = pick(dd.champs);
  const line = lineKey ? LINES.find((l) => l[0] === lineKey) : pick(LINES);
  const { final, boots } = itemPools(dd.items, champ.id, line[0] === 'UTILITY');
  const n = line[0] === 'BOTTOM' ? 6 : 5;
  if (final.length < n || !boots.length) throw new Error('items');
  const R = rollRunes(dd.trees);
  const allRunes = dd.trees.flatMap((t) => t.slots.flatMap((s) => s.runes));
  const itemImg = (i) => `${BASE}/${ver}/img/item/${i.id}.png`;
  const runeImg = (r) => `${BASE}/img/${r.icon}`;
  const champPool = dd.champs.map((c) => ({ img: iconUrl(ver, c.id), label: c.name }));
  const linePool = LINES.map(([, l]) => ({ text: l, label: l }));
  const runePool = allRunes.map((r) => ({ img: runeImg(r), label: r.name }));
  const itemPool = final.map((i) => ({ img: itemImg(i), label: i.name }));
  const bootPool = boots.map((i) => ({ img: itemImg(i), label: i.name }));
  const bi = pick(boots);
  const slots = [
    { g: 'champ', ms: MS.champ, size: 96, pool: champPool, target: { img: iconUrl(ver, champ.id), label: champ.name } },
    { g: 'line', ms: MS.line, size: 96, wide: true, pool: linePool, target: { text: line[1], label: line[1] } },
    { g: 'prim', ms: MS.rune, size: 60, pool: runePool, target: { img: runeImg(R.keystone), label: R.keystone.name }, tree: R.prim.name },
    ...R.minors.map((r) => ({ g: 'prim', ms: MS.rune, size: 60, pool: runePool, target: { img: runeImg(r), label: r.name } })),
    ...R.secRunes.map((r) => ({ g: 'sec', ms: MS.rune, size: 60, pool: runePool, target: { img: runeImg(r), label: r.name }, tree: R.sec.name })),
    ...shuffle(final).slice(0, n).map((i) => ({ g: 'item', ms: MS.item, size: 60, pool: itemPool, target: { img: itemImg(i), label: i.name } })),
    { g: 'boots', ms: MS.boots, size: 60, pool: bootPool, target: { img: itemImg(bi), label: bi.name } },
  ];
  const names = (g) => slots.filter((s) => s.g === g).map((s) => s.target.label);
  const text = `Campeón: ${champ.name} · Línea: ${line[1]}\nRunas: ${R.prim.name} (${names('prim').join(', ')}) + ${R.sec.name} (${names('sec').join(', ')})\nObjetos: ${names('item').join(', ')} + Botas: ${names('boots')[0]}`;
  return { slots, text, line: line[0] };
}

function Cell({ t, size }) {
  return (
    <div className="rl-cell" style={{ height: size }}>
      {t.img ? <img src={t.img} alt="" loading="eager" onError={hide} /> : <b className="rl-linetxt">{t.text}</b>}
    </div>
  );
}

// Un rodillo: gira, va frenando y se para en el resultado
function Reel({ slot, state, onDone }) {
  const { pool, target, size, ms, wide } = slot;
  const strip = useMemo(() => [...Array.from({ length: 13 }, () => pick(pool)), target], [pool, target]);
  const [go, setGo] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (state !== 'spin') return undefined;
    const fast = reduceMotion();
    let r2;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setGo(true)); });
    const t = setTimeout(() => done.current?.(), fast ? 60 : ms + 120);
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); clearTimeout(t); };
  }, [state, ms]);
  const w = wide ? 150 : size;
  const box = { width: w, height: size };
  if (state === 'idle') return <div className="rl-win" style={box}><span className="rl-q" aria-hidden="true">?</span></div>;
  if (state === 'done') return <div className="rl-win rl-done" style={box}><Cell t={target} size={size} /></div>;
  const dur = reduceMotion() ? 0 : ms;
  return (
    <div className="rl-win rl-spin" style={box} aria-hidden="true">
      <div className="rl-strip" style={{ transform: go ? `translateY(-${(strip.length - 1) * size}px)` : 'translateY(0)', transition: go ? `transform ${dur}ms cubic-bezier(.12,.72,.18,1)` : 'none' }}>
        {strip.map((t, i) => <Cell key={i} t={t} size={size} />)}
      </div>
    </div>
  );
}

export default function Roulette({ ver }) {
  const [lineKey, setLineKey] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | loading | error | run
  const [roll, setRoll] = useState(null);
  const [cur, setCur] = useState(0);
  const [id, setId] = useState(0);
  const [msg, setMsg] = useState('');
  const total = roll?.slots.length || 0;
  const finished = phase === 'run' && cur >= total;

  async function spin() {
    setMsg(''); setPhase('loading');
    try {
      const dd = await loadData(ver);
      setRoll(buildSlots(dd, ver, lineKey)); setCur(0); setId((x) => x + 1); setPhase('run');
    } catch { setPhase('error'); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(`${roll.text}\n(KBT)`); setMsg('Copiado. Ya puedes pegarlo en Discord.'); } catch { setMsg('No se pudo copiar.'); }
    setTimeout(() => setMsg(''), 3500);
  }
  const grp = (g) => (roll ? roll.slots.map((s, i) => [s, i]).filter(([s]) => s.g === g) : []);
  const slot = ([s, i]) => (
    <div className="rl-slot" key={`${id}-${i}`}>
      <Reel slot={s} state={cur > i ? 'done' : cur === i ? 'spin' : 'idle'} onDone={() => setCur((c) => (c === i ? c + 1 : c))} />
      <span className="rl-lab">{cur > i ? s.target.label : ' '}</span>
    </div>
  );
  const treeOf = (g) => { const f = grp(g)[0]; return f && cur > f[1] ? f[0].tree : null; };
  const running = phase === 'loading' || (phase === 'run' && !finished);
  return (
    <div className="ix-box rl">
      <div className="rl-ctl">
        <div className="ix-chips" role="group" aria-label="Línea">
          {[['', 'Línea al azar'], ...LINES].map(([k, l]) => <button key={k || 'any'} type="button" className={lineKey === k ? 'on' : ''} aria-pressed={lineKey === k} disabled={running} onClick={() => setLineKey(k)}>{l}</button>)}
        </div>
        <div className="rl-btns">
          <button type="button" className="on rl-go" disabled={running} onClick={spin}>{phase === 'run' || phase === 'error' ? 'Girar otra vez' : 'Girar la ruleta'}</button>
          {phase === 'run' && !finished && <button type="button" onClick={() => setCur(total)}>Saltar animación</button>}
          {finished && <button type="button" onClick={copy}>Copiar build</button>}
        </div>
      </div>
      {phase === 'idle' && <p className="ix-hint">Pulsa el botón y la máquina elegirá, uno a uno: campeón, línea, runas, objetos y botas. En el ADC salen 6 objetos y botas; en el resto, 5 y botas. Usa los datos reales del parche actual.</p>}
      {phase === 'loading' && <p className="ix-hint" role="status">Cargando los datos del parche…</p>}
      {phase === 'error' && <p className="ix-hint adm-bad" role="alert">No se pudieron cargar los datos de campeones, objetos y runas. Revisa la conexión y vuelve a girar.</p>}
      {phase === 'run' && (
        <div className="rl-board">
          <div className="rl-top">{grp('champ').map(slot)}{grp('line').map(slot)}</div>
          <div className="rl-sec">
            <h4>Runas</h4>
            <div className="rl-runes">
              <div className="rl-grp"><span className="rl-tree">{treeOf('prim') || 'Árbol principal'}</span><div className="rl-row">{grp('prim').map(slot)}</div></div>
              <div className="rl-grp"><span className="rl-tree">{treeOf('sec') || 'Árbol secundario'}</span><div className="rl-row">{grp('sec').map(slot)}</div></div>
            </div>
          </div>
          <div className="rl-sec">
            <h4>Objetos y botas</h4>
            <div className="rl-row">{grp('item').map(slot)}{grp('boots').map(slot)}</div>
          </div>
          {finished && <p className="rl-final" role="status">{roll.text.split('\n')[0]}</p>}
        </div>
      )}
      <p className="ix-msg" role="status">{msg}</p>
    </div>
  );
}
