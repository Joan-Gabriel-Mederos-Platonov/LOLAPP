'use client';
import { useEffect, useMemo, useState } from 'react';
import { AppWindow } from './appshell';

/* App «Parches»: últimos parches de LoL con fecha y hora, y los cambios de cada uno.
   Los datos vienen de /api/patches (lee las notas oficiales de Riot y las guarda en caché). Se abre desde Más → Apps. */

const when = (iso) => {
  if (!iso) return { day: 'Fecha no disponible', short: '', hour: '', ago: '', fresh: false };
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  const ago = days < 0 ? 'próximamente' : days === 0 ? 'hoy' : days === 1 ? 'ayer' : `hace ${days} días`;
  return {
    day: d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }),
    hour: d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
    ago,
    short: d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }),
    fresh: days >= 0 && days < 8,
  };
};

// Secciones cortas y sueltas (sin campeones ni objetos, y que no son un modo de juego) → una sola pestaña «Novedades»
const KEEP = /destacad|highlight|platos|classic|aram|arena|mayhem|caos|campeon|champion|objet|item|correcci|bug|aspectos|skins/i;
function mergeShort(secs) {
  const small = (s) => !s.entries.length && s.blocks.length > 0 && s.blocks.length <= 6 && !KEEP.test(s.title);
  const parts = secs.filter(small);
  if (parts.length < 2) return secs;
  const merged = { title: 'Novedades', entries: [], blocks: parts.flatMap((s) => s.blocks.map((b) => ({ sub: s.title, text: b.text }))) };
  const out = []; let put = false;
  for (const s of secs) { if (small(s)) { if (!put) { out.push(merged); put = true; } } else out.push(s); }
  return out;
}

export const Line = ({ t }) => {
  const i = t.indexOf('⇒');
  if (i < 0) return <li>{t}</li>;
  const left = t.slice(0, i).trim();
  const right = t.slice(i + 1).trim();
  const c = left.lastIndexOf(': ');
  return (
    <li>
      {c >= 0 ? <><span className="pt-k">{left.slice(0, c)}</span> <span className="pt-old">{left.slice(c + 2)}</span></> : <span className="pt-old">{left}</span>}
      <span className="pt-arrow" aria-hidden="true"> ⇒ </span>
      <span className="sr"> pasa a </span>
      <b className="pt-new">{right}</b>
    </li>
  );
};

function Entry({ e, open, toggle }) {
  const n = e.groups.reduce((a, g) => a + g.lines.length, 0);
  return (
    <div className={`pt-ent${open ? ' open' : ''}`}>
      <button type="button" className="pt-ent-h" aria-expanded={open} onClick={toggle}>
        <span>{e.name}</span>
        <small>{n} {n === 1 ? 'cambio' : 'cambios'}</small>
      </button>
      {open && (
        <div className="pt-ent-b">
          {e.note && <p className="pt-note">{e.note}</p>}
          {e.groups.map((g, i) => (
            <div key={i}>
              {g.title && <h5>{g.title}</h5>}
              <ul>{g.lines.map((l, j) => <Line key={j} t={l} />)}</ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Detail({ patch }) {
  const [st, setSt] = useState({ loading: true });
  const [sec, setSec] = useState(0);
  const [q, setQ] = useState('');
  const [openSet, setOpenSet] = useState({});

  useEffect(() => {
    let live = true;
    setSt({ loading: true }); setSec(0); setQ(''); setOpenSet({});
    fetch(`/api/patches?v=${encodeURIComponent(patch.version)}`)
      .then((r) => r.json())
      .then((d) => { if (live) setSt(d.ok ? { data: d } : { error: d.error || 'No se pudo cargar este parche.' }); })
      .catch(() => live && setSt({ error: 'No se pudo cargar este parche.' }));
    return () => { live = false; };
  }, [patch.version]);

  const d = st.data;
  const secs = useMemo(() => mergeShort(d?.sections || []), [d]);
  const cur = secs[Math.min(sec, secs.length - 1)];
  const ql = q.trim().toLowerCase();
  const entries = useMemo(() => (cur ? cur.entries.filter((e) => !ql || e.name.toLowerCase().includes(ql)) : []), [cur, ql]);
  const blocks = useMemo(() => (cur ? cur.blocks.filter((b) => !ql || b.text.toLowerCase().includes(ql)) : []), [cur, ql]);
  const w = when(patch.at);

  return (
    <section className="pt-detail" aria-live="polite">
      <div className="pt-top">
        <div>
          <h4>Parche {patch.version}</h4>
          <p>{w.day}{w.hour && ` · ${w.hour}`}</p>
        </div>
        <a className="pt-link" href={patch.url.replace('/en-us/', '/es-es/')} target="_blank" rel="noopener noreferrer">Notas oficiales</a>
      </div>
      {st.loading && <p className="pt-msg">Cargando cambios del parche…</p>}
      {st.error && <p className="pt-msg pt-err">{st.error} Puedes verlo directamente en las notas oficiales.</p>}
      {d && !secs.length && <p className="pt-msg">No pude separar los cambios de este parche. Mira las notas oficiales con el botón de arriba.</p>}
      {d && d.lang === 'en' && <p className="pt-msg">Las notas en español no están disponibles todavía; se muestran en inglés.</p>}
      {secs.length > 0 && (
        <>
          <div className="pt-tabs" role="tablist" aria-label="Secciones del parche">
            {secs.map((s, i) => (
              <button key={i} type="button" role="tab" aria-selected={i === sec} className={i === sec ? 'on' : ''} onClick={() => { setSec(i); setQ(''); }}>
                {s.title}{s.entries.length > 0 && <small> {s.entries.length}</small>}
              </button>
            ))}
          </div>
          {cur.entries.length > 6 && (
            <input className="pt-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Buscar en ${cur.title}`} aria-label={`Buscar en ${cur.title}`} />
          )}
          <div className="pt-list">
            {blocks.length > 0 && (
              <ul className="pt-blocks">
                {blocks.map((b, i) => <li key={i}>{b.sub && <b>{b.sub}: </b>}{b.text}</li>)}
              </ul>
            )}
            {entries.map((e, i) => {
              const key = `${sec}-${e.name}-${i}`;
              return <Entry key={key} e={e} open={!!openSet[key]} toggle={() => setOpenSet((o) => ({ ...o, [key]: !o[key] }))} />;
            })}
            {!entries.length && !blocks.length && <p className="pt-msg">Sin resultados.</p>}
          </div>
        </>
      )}
    </section>
  );
}

export default function Patches({ onClose }) {
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  const [sel, setSel] = useState(null);

  useEffect(() => {
    let live = true;
    fetch('/api/patches')
      .then((r) => r.json())
      .then((d) => {
        if (!live) return;
        if (!d.ok || !d.list?.length) { setErr(d.error || 'No hay parches disponibles ahora mismo.'); return; }
        setList(d.list); setSel(d.list[0].version);
      })
      .catch(() => live && setErr('No se pudieron cargar los parches. Inténtalo de nuevo en un rato.'));
    return () => { live = false; };
  }, []);

  const patch = list?.find((p) => p.version === sel);
  return (
    <AppWindow title="Parches de League of Legends" subtitle="Últimos parches con su fecha y hora, y qué ha cambiado en cada uno." onClose={onClose} size="lg">
      {err && <p className="pt-msg pt-err">{err}</p>}
      {!list && !err && <p className="pt-msg">Cargando parches…</p>}
      {list && (
        <div className="pt-grid">
          <nav className="pt-nav" aria-label="Parches">
            {list.map((p, i) => {
              const w = when(p.at);
              return (
                <button key={p.version} type="button" className={`pt-item${p.version === sel ? ' on' : ''}`} aria-current={p.version === sel} onClick={() => setSel(p.version)}>
                  <b>{p.version}</b>
                  <span>{w.short}{w.hour && ` · ${w.hour}`}</span>
                  {w.fresh && i === 0 ? <em className="pt-new-badge">Nuevo</em> : <small>{w.ago}</small>}
                </button>
              );
            })}
          </nav>
          {patch && <Detail patch={patch} />}
        </div>
      )}
    </AppWindow>
  );
}
