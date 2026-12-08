'use client';
import { useEffect, useMemo, useState } from 'react';
import { AppWindow } from './appshell';
import { hide } from './ui';
import { Line } from './patches';

/* App «Buscador»: fichas de campeones y objetos con los datos oficiales de Riot (Data Dragon, en español) y los cambios
   que han tenido en los últimos parches. Los datos solo se descargan al abrir la app y se guardan mientras la página siga abierta. */

const CDN = 'https://ddragon.leagueoflegends.com/cdn';
const cache = {};
const getJson = (url) => (cache[url] ||= fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((e) => { delete cache[url]; throw e; }));

const TAGS = [['Fighter', 'Luchador'], ['Tank', 'Tanque'], ['Mage', 'Mago'], ['Assassin', 'Asesino'], ['Marksman', 'Tirador'], ['Support', 'Soporte']];
const tagEs = Object.fromEntries(TAGS);
const ITEM_CHIPS = [['', 'Todos'], ['Boots', 'Botas'], ['Damage', 'Daño de ataque'], ['SpellDamage', 'Poder de habilidad'], ['Armor', 'Armadura'], ['SpellBlock', 'Resist. mágica'], ['Health', 'Vida'], ['AttackSpeed', 'Vel. de ataque'], ['Mana', 'Maná']];

// Quita las marcas de Riot (<br>, <font>, <stats>…) y deja líneas de texto
const lines = (html) => String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(li|p|mainText|stats|passive|active)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .split('\n').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
const flat = (html) => lines(html).join(' ');

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function History({ kind, name, alt }) {
  const [st, setSt] = useState({ loading: true });
  useEffect(() => {
    let live = true;
    setSt({ loading: true });
    fetch(`/api/patches?kind=${kind}&q=${encodeURIComponent(name)}&alt=${encodeURIComponent(alt || '')}`)
      .then((r) => r.json()).then((d) => live && setSt(d.ok ? { d } : { error: true })).catch(() => live && setSt({ error: true }));
    return () => { live = false; };
  }, [kind, name, alt]);
  const ch = st.d?.changes || [];
  return (
    <section className="cx-sec">
      <h5>Cambios en los últimos parches</h5>
      {st.loading && <p className="pt-msg">Buscando en las notas de los últimos parches…</p>}
      {st.error && <p className="pt-msg">No se pudo leer el historial ahora mismo.</p>}
      {st.d && !ch.length && <p className="pt-msg">Sin cambios en los últimos {st.d.checked} parches.</p>}
      {ch.map((c, i) => (
        <div className="cx-chg" key={i}>
          <b>Parche {c.version}{c.at ? ` · ${new Date(c.at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}` : ''}</b>
          {c.note && <p className="pt-note">{c.note}</p>}
          {c.groups.map((g, j) => <div key={j}>{g.title && <h5>{g.title}</h5>}<ul>{g.lines.map((l, k) => <Line key={k} t={l} />)}</ul></div>)}
        </div>
      ))}
    </section>
  );
}

function ChampDetail({ ver, id, base, onBack }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let live = true;
    getJson(`${CDN}/${ver}/data/es_ES/champion/${id}.json`).then((j) => live && setD(j.data[id])).catch(() => live && setErr(true));
    return () => { live = false; };
  }, [ver, id]);
  if (err) return <><button type="button" className="cx-back" onClick={onBack}>Volver</button><p className="pt-msg pt-err">No se pudo cargar el campeón.</p></>;
  if (!d) return <p className="pt-msg">Cargando…</p>;
  const st = d.stats;
  const rows = [['Vida', st.hp, st.hpperlevel], ['Regen. de vida', st.hpregen, st.hpregenperlevel], [d.partype || 'Recurso', st.mp, st.mpperlevel], ['Armadura', st.armor, st.armorperlevel], ['Resist. mágica', st.spellblock, st.spellblockperlevel], ['Daño de ataque', st.attackdamage, st.attackdamageperlevel], ['Rango de ataque', st.attackrange], ['Velocidad de mov.', st.movespeed]].filter((r) => r[1]);
  const bars = [['Ataque', d.info.attack], ['Defensa', d.info.defense], ['Magia', d.info.magic], ['Dificultad', d.info.difficulty]];
  const spells = [{ k: 'P', name: d.passive.name, desc: d.passive.description, img: `${CDN}/${ver}/img/passive/${d.passive.image.full}` }, ...d.spells.map((s, i) => ({ k: 'QWER'[i], name: s.name, desc: s.description, img: `${CDN}/${ver}/img/spell/${s.image.full}`, cd: s.cooldownBurn, cost: s.costBurn, range: s.rangeBurn }))];
  return (
    <div className="cx-detail">
      <button type="button" className="cx-back" onClick={onBack}>Volver a la lista</button>
      <header className="cx-hero" style={{ backgroundImage: `linear-gradient(90deg,#050d1a 25%,rgba(5,13,26,.35)),url(${CDN}/img/champion/splash/${id}_0.jpg)` }}>
        <img src={`${CDN}/${ver}/img/champion/${id}.png`} alt="" onError={hide} />
        <div><h4>{d.name}</h4><p>{d.title}</p><p className="cx-tags">{d.tags.map((t) => tagEs[t] || t).join(' · ')}</p></div>
      </header>
      <section className="cx-sec cx-cols">
        <div>
          <h5>Estadísticas base</h5>
          <table className="cx-stats"><tbody>{rows.map(([l, v, per]) => <tr key={l}><th>{l}</th><td>{Math.round(v * 100) / 100}{per ? <small> (+{Math.round(per * 100) / 100}/nivel)</small> : null}</td></tr>)}</tbody></table>
        </div>
        <div>
          <h5>Valoración de Riot</h5>
          {bars.map(([l, v]) => <div className="cx-bar" key={l}><span>{l}</span><div role="img" aria-label={`${l} ${v} de 10`}><i style={{ width: `${v * 10}%` }} /></div><small>{v}/10</small></div>)}
        </div>
      </section>
      <section className="cx-sec">
        <h5>Habilidades</h5>
        {spells.map((s) => (
          <div className="cx-spell" key={s.k}>
            <img src={s.img} alt="" loading="lazy" onError={hide} />
            <div><b><span className="cx-key">{s.k}</span> {s.name}</b><p>{flat(s.desc)}</p>{s.cd && <small>Enfriamiento: {s.cd} s{s.cost && s.cost !== '0' ? ` · Coste: ${s.cost}` : ''}{s.range && s.range !== '0' && s.range !== 'self' ? ` · Alcance: ${s.range}` : ''}</small>}</div>
          </div>
        ))}
      </section>
      {(d.allytips?.length > 0 || d.enemytips?.length > 0) && (
        <section className="cx-sec cx-cols">
          {d.allytips?.length > 0 && <div><h5>Consejos para jugar con él</h5><ul>{d.allytips.map((t, i) => <li key={i}>{t}</li>)}</ul></div>}
          {d.enemytips?.length > 0 && <div><h5>Consejos para jugar contra él</h5><ul>{d.enemytips.map((t, i) => <li key={i}>{t}</li>)}</ul></div>}
        </section>
      )}
      <History kind="champion" name={d.name} alt={base.id} />
    </div>
  );
}

function ItemDetail({ ver, id, items, onBack, onOpen }) {
  const it = items[id];
  if (!it) return <><button type="button" className="cx-back" onClick={onBack}>Volver</button><p className="pt-msg">Objeto no encontrado.</p></>;
  const mini = (ids, title) => ids?.length > 0 && (
    <div><h5>{title}</h5><div className="cx-mini">{[...new Set(ids)].filter((x) => items[x]).map((x) => (
      <button key={x} type="button" onClick={() => onOpen(x)} title={items[x].name}><img src={`${CDN}/${ver}/img/item/${x}.png`} alt={items[x].name} loading="lazy" onError={hide} /><small>{items[x].name}</small></button>
    ))}</div></div>
  );
  return (
    <div className="cx-detail">
      <button type="button" className="cx-back" onClick={onBack}>Volver a la lista</button>
      <header className="cx-hero cx-item">
        <img src={`${CDN}/${ver}/img/item/${id}.png`} alt="" onError={hide} />
        <div><h4>{it.name}</h4><p>{it.plaintext}</p><p className="cx-tags">{it.gold.total} de oro{it.gold.base ? ` · receta ${it.gold.base}` : ''} · venta {it.gold.sell}</p></div>
      </header>
      <section className="cx-sec"><h5>Descripción</h5><ul className="cx-desc">{lines(it.description).map((l, i) => <li key={i}>{l}</li>)}</ul></section>
      <section className="cx-sec cx-cols">{mini(it.from, 'Se construye con')}{mini(it.into, 'Se mejora a')}</section>
      <History kind="item" name={it.name} alt="" />
    </div>
  );
}

export default function Codex({ ver, onClose }) {
  const [tab, setTab] = useState('champ');
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const [item, setItem] = useState('');
  const [data, setData] = useState({});
  const [err, setErr] = useState(false);
  const [open, setOpen] = useState(null); // { kind, id }

  useEffect(() => {
    if (!ver) return undefined;
    let live = true;
    Promise.all([getJson(`${CDN}/${ver}/data/es_ES/champion.json`), getJson(`${CDN}/${ver}/data/es_ES/item.json`)])
      .then(([c, i]) => live && setData({ champs: Object.values(c.data).sort((a, b) => a.name.localeCompare(b.name, 'es')), items: i.data }))
      .catch(() => live && setErr(true));
    return () => { live = false; };
  }, [ver]);

  const champs = useMemo(() => (data.champs || []).filter((c) => (!tag || c.tags.includes(tag)) && (!q || norm(c.name).includes(norm(q)) || norm(c.id).includes(norm(q)))), [data.champs, tag, q]);
  const items = useMemo(() => {
    if (!data.items) return [];
    return Object.entries(data.items)
      .filter(([, it]) => it.gold?.purchasable && it.gold.total > 0 && it.maps?.['11'] && !it.requiredAlly && !it.consumed && (!item || it.tags?.includes(item)) && (!q || norm(it.name).includes(norm(q))))
      .sort((a, b) => a[1].name.localeCompare(b[1].name, 'es'));
  }, [data.items, item, q]);

  const swap = (t) => { setTab(t); setQ(''); setOpen(null); };
  return (
    <AppWindow title="Buscador de campeones y objetos" subtitle="Fichas con habilidades, estadísticas, consejos y su historial de cambios en los parches." onClose={onClose}>
      {err && <p className="pt-msg pt-err">No se pudieron cargar los datos de Riot. Inténtalo de nuevo en un rato.</p>}
      {!err && !data.champs && <p className="pt-msg">Cargando datos de Riot…</p>}
      {data.champs && !open && (
        <>
          <div className="ix-chips" role="group" aria-label="Qué buscar">
            <button type="button" className={tab === 'champ' ? 'on' : ''} aria-pressed={tab === 'champ'} onClick={() => swap('champ')}>Campeones</button>
            <button type="button" className={tab === 'item' ? 'on' : ''} aria-pressed={tab === 'item'} onClick={() => swap('item')}>Objetos</button>
          </div>
          <input className="pt-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === 'champ' ? 'Buscar campeón' : 'Buscar objeto'} aria-label="Buscar" />
          {tab === 'champ' ? (
            <>
              <div className="ix-chips" role="group" aria-label="Clase">
                <button type="button" className={!tag ? 'on' : ''} aria-pressed={!tag} onClick={() => setTag('')}>Todos</button>
                {TAGS.map(([k, l]) => <button key={k} type="button" className={tag === k ? 'on' : ''} aria-pressed={tag === k} onClick={() => setTag(k)}>{l}</button>)}
              </div>
              <div className="cx-grid">
                {champs.map((c) => <button key={c.id} type="button" className="cx-tile" onClick={() => setOpen({ kind: 'champ', id: c.id })}><img src={`${CDN}/${ver}/img/champion/${c.id}.png`} alt="" loading="lazy" onError={hide} /><span>{c.name}</span></button>)}
                {!champs.length && <p className="pt-msg">Sin resultados.</p>}
              </div>
            </>
          ) : (
            <>
              <div className="ix-chips" role="group" aria-label="Tipo de objeto">
                {ITEM_CHIPS.map(([k, l]) => <button key={k || 'all'} type="button" className={item === k ? 'on' : ''} aria-pressed={item === k} onClick={() => setItem(k)}>{l}</button>)}
              </div>
              <div className="cx-grid">
                {items.map(([id, it]) => <button key={id} type="button" className="cx-tile" onClick={() => setOpen({ kind: 'item', id })}><img src={`${CDN}/${ver}/img/item/${id}.png`} alt="" loading="lazy" onError={hide} /><span>{it.name}</span></button>)}
                {!items.length && <p className="pt-msg">Sin resultados.</p>}
              </div>
            </>
          )}
        </>
      )}
      {data.champs && open?.kind === 'champ' && <ChampDetail ver={ver} id={open.id} base={data.champs.find((c) => c.id === open.id) || { id: open.id }} onBack={() => setOpen(null)} />}
      {data.champs && open?.kind === 'item' && <ItemDetail ver={ver} id={open.id} items={data.items} onBack={() => setOpen(null)} onOpen={(id) => setOpen({ kind: 'item', id })} />}
    </AppWindow>
  );
}
