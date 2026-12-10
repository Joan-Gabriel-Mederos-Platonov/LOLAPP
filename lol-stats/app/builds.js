'use client';
import { useEffect, useMemo, useState } from 'react';
import { AppWindow } from './appshell';
import { nick, pct, iconUrl, hide } from './ui';

/* App «Builds y runas»: por campeón, los objetos, runas y hechizos que mejor le funcionan al grupo
   (solo Solo/Dúo, Flex y Ranked 5s). Los datos los resume /api/builds. Se abre desde Más → Apps. */

const MODES = [[0, 'Todas'], [420, 'Solo/Dúo'], [440, 'Flex'], [9000, 'Ranked 5s']];
const PATCHES = [[0, 'Toda la season'], [2, 'Últimos 2 parches'], [1, 'Último parche']];
const DD = 'https://ddragon.leagueoflegends.com/cdn';

const Stat = ({ x }) => (
  <span className="bd-stat">
    <b>{pct(x.w, x.g)}%</b>
    <small>{x.g} {x.g === 1 ? 'partida' : 'partidas'}</small>
  </span>
);
const Rec = ({ on }) => (on ? <span className="bd-rec">Recomendada</span> : null);

function Item({ id, d, ver }) {
  const name = d.i[id] || `Objeto ${id}`;
  return <img className="bd-item" src={`${DD}/${ver}/img/item/${id}.png`} alt={name} title={name} loading="lazy" onError={hide} />;
}
function Rune({ id, d, big }) {
  const [name, icon] = d.r[id] || [`Runa ${id}`, ''];
  return icon ? <img className={big ? 'bd-key' : 'bd-rune'} src={`${DD}/img/${icon}`} alt={name} title={name} loading="lazy" onError={hide} /> : <span className="bd-rune bd-txt">{name}</span>;
}
function Spell({ id, d, ver }) {
  const [name, img] = d.s[id] || [`Hechizo ${id}`, ''];
  return img ? <img className="bd-item" src={`${DD}/${ver}/img/spell/${img}`} alt={name} title={name} loading="lazy" onError={hide} /> : <span className="bd-txt">{name}</span>;
}

export default function Builds({ players = [], ver, me, champById, onClose }) {
  const [tab, setTab] = useState('rec');
  return (
    <AppWindow title="Builds y runas" subtitle="Qué comprar y qué runas llevar según tu campeón y los rivales, aprendido de vuestras partidas clasificatorias." onClose={onClose}>
      <div className="ix-chips bd-tabs" role="tablist" aria-label="Vista">
        <button type="button" role="tab" aria-selected={tab === 'rec'} className={tab === 'rec' ? 'on' : ''} onClick={() => setTab('rec')}>Recomendador</button>
        <button type="button" role="tab" aria-selected={tab === 'group'} className={tab === 'group' ? 'on' : ''} onClick={() => setTab('group')}>Lo que usa el grupo</button>
      </div>
      {tab === 'rec' ? <Recommender ver={ver} champById={champById} /> : <GroupBuilds players={players} ver={ver} me={me} />}
    </AppWindow>
  );
}

/* ---------- Recomendador: campeón + rol + rivales -> runas, hechizos, botas y objetos ---------- */
const ROLES = [['', 'Cualquiera'], ['TOP', 'Top'], ['JUNGLE', 'Jungla'], ['MIDDLE', 'Mid'], ['BOTTOM', 'ADC'], ['UTILITY', 'Support']];
const CONF = { baja: 'Confianza baja: pocas partidas', media: 'Confianza media', alta: 'Confianza alta' };

function ChampInput({ value, onChange, names, label, placeholder, ver }) {
  const ok = names.includes(value);
  return (
    <label className={`bd-cin ${ok ? 'ok' : ''}`}>
      {ok ? <img src={iconUrl(ver, value)} alt="" onError={hide} /> : <span className="bd-cin-empty" aria-hidden="true" />}
      <input list="bd-champ-list" value={value} placeholder={placeholder} aria-label={label} onChange={(e) => onChange(e.target.value)} />
      {value && <button type="button" className="bd-cin-x" aria-label={`Quitar ${label}`} onClick={() => onChange('')}>×</button>}
    </label>
  );
}

function Recommender({ ver: pageVer, champById }) {
  const names = useMemo(() => Object.values(champById || {}).sort((a, b) => a.localeCompare(b)), [champById]);
  const [champ, setChamp] = useState('');
  const [role, setRole] = useState('');
  const [foes, setFoes] = useState(['', '', '', '', '']);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const fix = (v) => names.find((n) => n.toLowerCase() === v.trim().toLowerCase()) || v;
  const valid = names.includes(champ);
  const vs = foes.filter((f) => names.includes(f)).join(',');

  useEffect(() => {
    if (!valid) { setRes(null); return undefined; }
    const ctl = new AbortController();
    const t = setTimeout(() => {
      setBusy(true);
      const saved = sessionStorage.getItem('adminpw');
      fetch(`/api/recommend?${new URLSearchParams({ champ, role, vs })}`, { signal: ctl.signal, headers: saved ? { 'x-admin-password': saved } : {} })
        .then((r) => r.json())
        .then((d) => { setRes(d); setBusy(false); })
        .catch((e) => { if (e.name !== 'AbortError') { setRes({ ok: false, error: 'No se pudo conectar. Prueba otra vez.' }); setBusy(false); } });
    }, 250);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [champ, role, vs, valid]);

  // Progreso del aprendizaje (se ve aunque no haya campeón elegido)
  const [learn, setLearn] = useState(null);
  useEffect(() => {
    const saved = sessionStorage.getItem('adminpw');
    fetch('/api/recommend?status=1', { headers: saved ? { 'x-admin-password': saved } : {} }).then((x) => x.json()).then((d) => { if (d?.ok) setLearn(d); }).catch(() => {});
  }, []);
  const r = res?.rec;
  const dict = res?.dict;
  const ver = res?.ver || pageVer;
  return (
    <div className="bd bd-recm">
      <a className="bd-dl" href="/api/app" rel="noopener">
        <b>App KBT Builds para Windows</b>
        <span>Detecta tu selección de campeón, aplica runas, hechizos y objetos con un clic, y en partida se abre con Ctrl+X.</span>
        <em>Descargar</em>
      </a>
      <datalist id="bd-champ-list">{names.map((n) => <option key={n} value={n} />)}</datalist>
      <div className="bd-form">
        <div>
          <span className="bd-lbl">Tu campeón</span>
          <ChampInput value={champ} onChange={(v) => setChamp(fix(v))} names={names} label="tu campeón" placeholder="Escribe un campeón…" ver={pageVer} />
          <div className="ix-chips" role="group" aria-label="Rol">
            {ROLES.map(([k, l]) => <button key={k || 'any'} type="button" className={role === k ? 'on' : ''} aria-pressed={role === k} onClick={() => setRole(k)}>{l}</button>)}
          </div>
        </div>
        <div>
          <span className="bd-lbl">Rivales <small>(los que sepas)</small></span>
          <div className="bd-foes">
            {foes.map((f, i) => <ChampInput key={i} value={f} names={names} ver={pageVer} label={`rival ${i + 1}`} placeholder={`Rival ${i + 1}`} onChange={(v) => setFoes((a) => a.map((x, j) => (j === i ? fix(v) : x)))} />)}
          </div>
        </div>
      </div>

      {learn?.learned != null && (
        <p className="bd-learn">Aprendizaje: <b>{learn.learned.toLocaleString('es-ES')}</b> builds guardadas de miembros, compañeros y rivales{learn.pendingOld > 0 ? <> · faltan <b>{learn.pendingOld.toLocaleString('es-ES')}</b> partidas antiguas por añadir (se completan solas con el cron)</> : learn.pendingOld === 0 ? ' · todas las partidas descargadas incluidas' : ''}.</p>
      )}
      {!names.length ? (
        <p className="pt-msg">Cargando la lista de campeones…</p>
      ) : !valid ? (
        <p className="pt-msg">Elige tu campeón (y, si quieres, tu rol y los rivales) para ver qué runas llevar y qué comprar.</p>
      ) : !res ? (
        <div className="defer" style={{ minHeight: 260 }} role="status" aria-label="Cargando" />
      ) : res.ok === false ? (
        <p className="pt-msg">{res.error}</p>
      ) : r && dict && (
        <div className={`bd-detail ${busy ? 'bd-busy' : ''}`} aria-live="polite">
          <header className="bd-head">
            <img src={iconUrl(pageVer, r.champ)} alt="" onError={hide} />
            <div>
              <h4>{r.champ}{r.role ? ` · ${ROLES.find(([k]) => k === r.role)?.[1]}` : ''}</h4>
              <p>{r.games} {r.games === 1 ? 'partida' : 'partidas'} con este campeón · <span className={`bd-conf ${r.confidence}`}>{CONF[r.confidence]}</span></p>
            </div>
          </header>

          {r.enemies.list.length > 0 && (
            <section className="bd-card">
              <h5>Sus rivales <small>tipo de daño del equipo enemigo</small></h5>
              <div className="bd-dmg" role="img" aria-label={`${r.enemies.ad}% físico, ${r.enemies.ap}% mágico`}>
                <span className="ad" style={{ width: `${r.enemies.ad}%` }}>{r.enemies.ad}% físico</span>
                <span className="ap" style={{ width: `${r.enemies.ap}%` }}>{r.enemies.ap}% mágico</span>
              </div>
            </section>
          )}
          {r.tips.length > 0 && <ul className="bd-tips">{r.tips.map((t) => <li key={t}>{t}</li>)}</ul>}

          <section className="bd-card">
            <h5>Objetos <small>núcleo en orden de compra habitual</small></h5>
            {r.core.length ? (
              <div className="bd-row rec"><span className="bd-icons">{r.core.map((id, i) => <span key={id} className="bd-step">{i > 0 && <i aria-hidden="true">›</i>}<Item id={id} d={dict} ver={ver} /></span>)}</span><span className="bd-name">{r.core.map((id) => dict.i[id]).join(' · ')}</span></div>
            ) : <p className="pt-msg">Aún no hay objetos terminados guardados para este campeón ni parecidos.</p>}
            {r.later.length > 0 && <div className="bd-row"><span className="bd-icons">{r.later.map((id) => <Item key={id} id={id} d={dict} ver={ver} />)}</span><span className="bd-name">Después</span></div>}
          </section>

          {(r.situational.length > 0 || r.vs.length > 0) && (
            <section className="bd-card">
              <h5>Según los rivales</h5>
              {r.situational.map((x) => (
                <div key={x.id} className="bd-row"><span className="bd-icons"><Item id={x.id} d={dict} ver={ver} /><span className="bd-name">{dict.i[x.id]}</span></span><span className="bd-why">{x.why}</span></div>
              ))}
              {r.vs.map((x) => (
                <div key={`vs${x.id}`} className="bd-row"><span className="bd-icons"><Item id={x.id} d={dict} ver={ver} /><span className="bd-name">{dict.i[x.id]}</span></span><span className="bd-why">Ganó {x.w} de {x.g} contra estos rivales</span></div>
              ))}
            </section>
          )}

          <div className="bd-two">
            <section className="bd-card">
              <h5>Botas</h5>
              {r.boots ? <div className="bd-row"><span className="bd-icons"><Item id={r.boots} d={dict} ver={ver} /><span className="bd-name">{dict.i[r.boots]}</span></span></div> : <p className="pt-msg">Sin datos de botas.</p>}
              {r.bootsWhy && <p className="bd-shards">{r.bootsWhy}</p>}
            </section>
            <section className="bd-card">
              <h5>Hechizos</h5>
              {r.spells.length ? <div className="bd-row"><span className="bd-icons">{r.spells.map((id) => <Spell key={id} id={id} d={dict} ver={ver} />)}</span></div> : <p className="pt-msg">Sin datos de hechizos.</p>}
            </section>
          </div>

          <section className="bd-card">
            <h5>Runas</h5>
            {[r.runes, r.runes2].filter(Boolean).map((pg, i) => (
              <div key={i} className={`bd-row bd-page ${i === 0 ? 'rec' : ''}`}>
                <span className="bd-icons">
                  <Rune id={pg.keys[0]} d={dict} big />
                  {pg.keys.slice(1).map((id) => <Rune key={id} id={id} d={dict} />)}
                  <i className="bd-sep" aria-hidden="true" />
                  {pg.subs.map((id) => <Rune key={id} id={id} d={dict} />)}
                </span>
                <span className="bd-pname">{dict.r[pg.keys[0]]?.[0]} · {dict.r[pg.sub]?.[0]}</span>
                {i === 0 ? <Rec on /> : <span className="bd-why">Alternativa</span>}
                <span className="bd-stat"><b>{pg.wr}%</b><small>{pg.n} {pg.n === 1 ? 'partida' : 'partidas'}</small></span>
              </div>
            ))}
            {!r.runes && <p className="pt-msg">Sin datos de runas todavía.</p>}
            {r.shards.length > 0 && <p className="bd-shards">Fragmentos: {r.shards.map((id, i) => <span key={i}>{dict.f[id] || id}</span>)}</p>}
          </section>
          <p className="bd-foot">Aprende de las builds de los 10 jugadores (miembros, compañeros y rivales) de vuestras partidas de Solo/Dúo, Flex y Ranked 5s. Pesan más las del mismo rol, las de los 2 últimos parches y las que tuvieron rivales parecidos. Con pocas partidas se completa con campeones parecidos y con reglas según los rivales.{r.learned != null ? ` Aprendizaje: ${r.learned.toLocaleString('es-ES')} builds guardadas.` : ''}{r.pendingOld > 0 ? ` Faltan ${r.pendingOld} partidas antiguas por añadir al aprendizaje: se completan solas con el cron.` : r.pendingOld === 0 ? ' Ya están incluidas todas las partidas descargadas de la season.' : ''}</p>
        </div>
      )}
    </div>
  );
}

/* ---------- Lo que usa el grupo (la vista original) ---------- */
function GroupBuilds({ players = [], ver: pageVer, me }) {
  const [q, setQ] = useState(0);
  const [p, setP] = useState(0);
  const [who, setWho] = useState(0);
  const [champ, setChamp] = useState(null);
  const [find, setFind] = useState('');
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    const ctl = new AbortController();
    setBusy(true);
    const qs = new URLSearchParams({ q, p, who, ...(champ ? { champ } : {}) });
    const saved = sessionStorage.getItem('adminpw');
    fetch(`/api/builds?${qs}`, { signal: ctl.signal, headers: saved ? { 'x-admin-password': saved } : {} })
      .then((r) => r.json())
      .then((d) => { setRes(d); setBusy(false); })
      .catch((e) => { if (e.name !== 'AbortError') { setRes({ ok: false, error: 'No se pudo conectar. Prueba otra vez.' }); setBusy(false); } });
    return () => ctl.abort();
  }, [q, p, who, champ]);

  const ver = res?.ver || pageVer;
  const d = res?.detail;
  const dict = res?.dict;
  const list = useMemo(() => {
    const all = res?.champs || [];
    const f = find.trim().toLowerCase();
    return f ? all.filter(([n]) => n.toLowerCase().includes(f)) : all.slice(0, 24);
  }, [res, find]);
  const members = players.filter((x) => x.id);
  const shown = res?.champ;

  return (
      <div className="bd">
        <div className="bd-filters">
          <div className="ix-chips" role="group" aria-label="Modo">
            {MODES.map(([k, l]) => <button key={k} type="button" className={q === k ? 'on' : ''} aria-pressed={q === k} onClick={() => setQ(k)}>{l}</button>)}
          </div>
          <div className="ix-chips" role="group" aria-label="Parche">
            {PATCHES.map(([k, l]) => <button key={k} type="button" className={p === k ? 'on' : ''} aria-pressed={p === k} onClick={() => setP(k)}>{l}{k > 0 && res?.patches?.[k - 1] ? ` (${k === 1 ? res.patches[0] : res.patches.join(' y ')})` : ''}</button>)}
          </div>
          <label className="bd-who">
            <span>Jugador</span>
            <select value={who} onChange={(e) => setWho(Number(e.target.value))}>
              <option value={0}>Todo el grupo</option>
              {me && <option value={me}>Solo yo</option>}
              {members.filter((m) => m.id !== me).map((m) => <option key={m.id} value={m.id}>{nick(m.name)}</option>)}
            </select>
          </label>
        </div>

        {res && res.ok === false ? (
          <p className="pt-msg">{res.error}</p>
        ) : !res ? (
          <div className="defer" style={{ minHeight: 260 }} role="status" aria-label="Cargando" />
        ) : !res.champs?.length ? (
          <p className="pt-msg">Aún no hay partidas con build guardada para estos filtros. Las builds se guardan desde esta actualización y las partidas anteriores se van completando solas.</p>
        ) : (
          <>
            <div className="bd-pick">
              <input type="search" placeholder="Buscar campeón…" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Buscar campeón" />
              <div className="bd-champs" role="listbox" aria-label="Campeón">
                {list.map(([n, g]) => (
                  <button key={n} type="button" role="option" aria-selected={shown === n} className={shown === n ? 'on' : ''} onClick={() => setChamp(n)} title={`${n} · ${g} partidas`}>
                    <img src={iconUrl(pageVer, n)} alt="" loading="lazy" onError={hide} />
                    <small>{g}</small>
                  </button>
                ))}
                {!list.length && <p className="pt-msg">Ningún campeón con ese nombre en vuestras partidas.</p>}
              </div>
            </div>

            {d && dict && (
              <div className={`bd-detail ${busy ? 'bd-busy' : ''}`} aria-live="polite">
                <header className="bd-head">
                  <img src={iconUrl(pageVer, shown)} alt="" onError={hide} />
                  <div>
                    <h4>{shown}</h4>
                    <p>{d.g} {d.g === 1 ? 'partida' : 'partidas'} · {pct(d.w, d.g)}% victorias</p>
                  </div>
                </header>
                {d.g < 8 && <p className="bd-warn">Pocas partidas: tómalo como orientación, no como regla.</p>}

                <section className="bd-card">
                  <h5>Núcleo de objetos <small>3 objetos terminados que se hicieron juntos · orden orientativo</small></h5>
                  {d.trios.length ? d.trios.map((t) => (
                    <div key={t.ids.join('.')} className={`bd-row ${t.rec ? 'rec' : ''}`}>
                      <span className="bd-icons">{t.ids.map((id) => <Item key={id} id={id} d={dict} ver={ver} />)}</span>
                      <Rec on={t.rec} /><Stat x={t} />
                    </div>
                  )) : <p className="pt-msg">Todavía no hay partidas con 3 objetos terminados.</p>}
                </section>

                <div className="bd-two">
                  <section className="bd-card">
                    <h5>Botas</h5>
                    {d.boots.map((b) => (
                      <div key={b.id} className={`bd-row ${b.rec ? 'rec' : ''}`}>
                        <span className="bd-icons"><Item id={b.id} d={dict} ver={ver} /><span className="bd-name">{dict.i[b.id]}</span></span>
                        <Stat x={b} />
                      </div>
                    ))}
                    {!d.boots.length && <p className="pt-msg">Sin botas registradas.</p>}
                  </section>
                  <section className="bd-card">
                    <h5>Hechizos</h5>
                    {d.spells.map((s) => (
                      <div key={s.ids.join('.')} className={`bd-row ${s.rec ? 'rec' : ''}`}>
                        <span className="bd-icons">{s.ids.map((id) => <Spell key={id} id={id} d={dict} ver={ver} />)}</span>
                        <Stat x={s} />
                      </div>
                    ))}
                  </section>
                </div>

                <section className="bd-card">
                  <h5>Objetos más usados <small>% de partidas en que se terminó · winrate con él</small></h5>
                  <div className="bd-grid">
                    {d.items.map((it) => (
                      <div key={it.id} className="bd-cell">
                        <Item id={it.id} d={dict} ver={ver} />
                        <span><b>{pct(it.g, d.g)}%</b><small>{pct(it.w, it.g)}% vic.</small></span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="bd-card">
                  <h5>Páginas de runas</h5>
                  {d.pages.map((pg) => (
                    <div key={`${pg.pri}.${pg.keys.join('.')}.${pg.sub}.${pg.subs.join('.')}`} className={`bd-row bd-page ${pg.rec ? 'rec' : ''}`}>
                      <span className="bd-icons">
                        <Rune id={pg.keys[0]} d={dict} big />
                        {pg.keys.slice(1).map((id) => <Rune key={id} id={id} d={dict} />)}
                        <i className="bd-sep" aria-hidden="true" />
                        {pg.subs.map((id) => <Rune key={id} id={id} d={dict} />)}
                      </span>
                      <span className="bd-pname">{dict.r[pg.keys[0]]?.[0]} · {dict.r[pg.sub]?.[0]}</span>
                      <Rec on={pg.rec} /><Stat x={pg} />
                    </div>
                  ))}
                  {d.shards[0] && (
                    <p className="bd-shards">Fragmentos más usados: {d.shards[0].ids.map((id, i) => <span key={i}>{dict.f[id] || id}</span>)} <small>({d.shards[0].g} partidas, {pct(d.shards[0].w, d.shards[0].g)}% vic.)</small></p>
                  )}
                </section>

                {d.players.length > 1 && (
                  <section className="bd-card">
                    <h5>Quién lo juega</h5>
                    <div className="bd-players">
                      {d.players.map((x) => <span key={x.id}>{nick(x.name)} <small>{x.g} · {pct(x.w, x.g)}%</small></span>)}
                    </div>
                  </section>
                )}
              </div>
            )}
            <p className="bd-foot">Solo cuentan vuestras partidas de Solo/Dúo, Flex y Ranked 5s. «Recomendada» = mejor winrate con al menos 5 partidas (suavizado para que pocas partidas no engañen).{res.missing ? ` Faltan ${res.missing} partidas antiguas por completar: se rellenan solas poco a poco.` : ''}</p>
          </>
        )}
      </div>
  );
}
