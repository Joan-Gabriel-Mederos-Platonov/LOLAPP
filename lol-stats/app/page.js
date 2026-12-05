'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { queueName, eloValue, TIER_ES, ALLOWED_QUEUES } from '@/lib/queues';

const TIER_COLOR = {
  IRON: '#7b7468', BRONZE: '#b0703f', SILVER: '#9fabb8', GOLD: '#c8aa6e', PLATINUM: '#3fb0a8',
  EMERALD: '#2fb36a', DIAMOND: '#6a82ea', MASTER: '#b36ae0', GRANDMASTER: '#e0525c', CHALLENGER: '#f5d36b',
};
const APEX = ['MASTER', 'GRANDMASTER', 'CHALLENGER'];
const nick = (n) => n.split('#')[0].replace(/^KBT\s+/i, '').trim();
const pct = (w, g) => (g ? Math.round((w / g) * 100) : 0);
const entry = (p, type) => p.ranks.find((r) => r.queueType === type);
const tierName = (e) => (APEX.includes(e.tier) ? TIER_ES[e.tier] : `${TIER_ES[e.tier] || e.tier} ${e.rank}`);
const iconUrl = (ver, c) => `https://ddragon.leagueoflegends.com/cdn/${ver}/img/champion/${c}.png`;
const hide = (e) => (e.currentTarget.style.visibility = 'hidden');

function Emblem({ e, size = 54 }) {
  if (!e) return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"><polygon points="32,3 58,18 58,46 32,61 6,46 6,18" fill="#091428" stroke="#3a4656" strokeWidth="3" /></svg>;
  const c = TIER_COLOR[e.tier] || '#c8aa6e';
  const label = APEX.includes(e.tier) ? e.tier[0] : e.rank;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={tierName(e)}>
      <polygon points="32,3 58,18 58,46 32,61 6,46 6,18" fill="#091428" stroke={c} strokeWidth="3" />
      <polygon points="32,12 50,22 50,42 32,52 14,42 14,22" fill={c} fillOpacity=".16" stroke={c} strokeOpacity=".7" strokeWidth="1" />
      <text x="32" y="38.5" textAnchor="middle" fontSize={label.length > 2 ? 15 : 19} fill={c} fontFamily="Georgia, serif" fontWeight="700">{label}</text>
    </svg>
  );
}

function Avatar({ champ, ver, size = 40, color }) {
  return (
    <span className="av" style={{ width: size, height: size, '--ring': color }}>
      {champ && <img src={iconUrl(ver, champ)} alt="" loading="lazy" onError={hide} />}
    </span>
  );
}

function ago(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 1) return 'hace menos de 1 minuto';
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `hace ${h} h` : `hace ${Math.floor(h / 24)} d`;
}
const kdaOf = (k, d, a) => ((k + a) / Math.max(d, 1)).toFixed(2);
const short = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n));

function CountUp({ to }) {
  const ref = useRef(null);
  const [v, setV] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(to); return; }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (t) => { const k = Math.min(1, (t - t0) / 1400); setV(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [to]);
  return <span ref={ref}>{v.toLocaleString('es-ES')}</span>;
}

const SECTIONS = [['ranking', 'Ranking'], ['winrates', 'Winrates'], ['maestrias', 'Maestrías'], ['campeones', 'Campeones'], ['duos', 'Duos'], ['kbt', 'KBT']];

function Wr({ wins, games }) {
  const v = pct(wins, games);
  return <span className="wr"><i><b style={{ width: `${v}%` }} /></i><span>{v}%</span></span>;
}

function heatStyle(w, g) {
  if (!g) return {};
  const v = (w / g) * 100;
  const a = Math.min(0.42, 0.06 + (Math.abs(v - 50) / 50) * 0.5);
  return { background: v >= 50 ? `rgba(10,200,185,${a})` : `rgba(232,64,87,${a})` };
}

export default function Home() {
  const [data, setData] = useState(null);
  const [gid, setGid] = useState(null);
  const [ver, setVer] = useState('14.24.1');
  const [champById, setChampById] = useState({});
  const [now, setNow] = useState(Date.now());
  const [mode, setMode] = useState(420);
  const [views, setViews] = useState({});
  const [active, setActive] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [duoQ, setDuoQ] = useState('all');
  const [duoSort, setDuoSort] = useState('games');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [pw, setPw] = useState('');
  const [adminOk, setAdminOk] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);

  const load = useCallback(async (g) => {
    const r = await fetch(`/api/stats${g ? `?group=${g}` : ''}`, { cache: 'no-store' });
    const d = await r.json();
    setData(d);
    if (d.group) setGid(d.group.id);
    return d;
  }, []);

  useEffect(() => {
    load(null);
    fetch('https://ddragon.leagueoflegends.com/api/versions.json').then((r) => r.json()).then((v) => { setVer(v[0]); return fetch(`https://ddragon.leagueoflegends.com/cdn/${v[0]}/data/en_US/champion.json`); })
      .then((r) => r.json()).then((j) => setChampById(Object.fromEntries(Object.values(j.data).map((c) => [Number(c.key), c.id])))).catch(() => {});
    const tick = setInterval(() => setNow(Date.now()), 30000);
    const saved = sessionStorage.getItem('adminpw');
    if (saved) { setPw(saved); setAdminOk(true); }
    return () => clearInterval(tick);
  }, [load]);

  async function refresh() {
    setBusy(true); setMsg('Actualizando…');
    try {
      let fails = 0;
      for (let i = 0; i < 60; i++) {
        const r = await fetch('/api/refresh', { method: 'POST', headers: adminOk ? { 'x-admin-password': pw } : {} }).catch(() => null);
        const text = r ? await r.text() : '';
        let d;
        try { d = JSON.parse(text); } catch {
          // Vercel cortó esta tanda por tiempo: lo ya descargado está guardado, se reintenta
          if (++fails > 8) throw new Error('El servidor no responde. Inténtalo de nuevo en unos minutos.');
          setMsg('Tanda lenta, reintentando…');
          continue;
        }
        if (d.error) throw new Error(d.error);
        if (d.skipped) { setMsg(d.message); break; }
        await load(gid);
        if (!d.pending) { setMsg(d.log?.length ? d.log.join(' · ') : 'Datos al día.'); break; }
        setMsg(`Descargando partidas… quedan ${d.pending}`);
      }
    } catch (e) { setMsg(`Error: ${e.message}`); }
    setBusy(false);
  }

  async function admin(body) {
    const r = await fetch('/api/admin', { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-password': pw }, body: JSON.stringify(body) });
    const d = await r.json();
    if (!r.ok) { setMsg(d.error || 'Error'); return false; }
    return d;
  }
  async function login() {
    if (await admin({ action: 'check' })) { setAdminOk(true); sessionStorage.setItem('adminpw', pw); setMsg(''); }
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (!data) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); }), { rootMargin: '-35% 0px -60% 0px' });
    SECTIONS.forEach(([id]) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [data]);

  useEffect(() => {
    // Efectos ligeros: barra de progreso, foco de luz y tilt siguiendo el cursor (solo ratón)
    const root = document.documentElement;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const h = root.scrollHeight - window.innerHeight;
        root.style.setProperty('--sp', h > 0 ? String(window.scrollY / h) : '0');
      });
    };
    let cur = null;
    const SEL = '.card,.pod,.mtile,.duo-top,.tl,.founder,.kpis > div';
    const clear = () => { if (cur) { cur.style.removeProperty('--rx'); cur.style.removeProperty('--ry'); } };
    const onMove = (ev) => {
      const el = ev.target.closest && ev.target.closest(SEL);
      if (cur && cur !== el) clear();
      cur = el;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
      el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
      el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
      if (!reduce && el.matches('.pod,.card,.duo-top')) {
        el.style.setProperty('--rx', `${((0.5 - y) * 5).toFixed(2)}deg`);
        el.style.setProperty('--ry', `${((x - 0.5) * 6).toFixed(2)}deg`);
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    if (fine) { document.addEventListener('pointermove', onMove, { passive: true }); document.addEventListener('pointerleave', clear); }
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', clear);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    if (!data || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.08 });
    document.querySelectorAll('.sec,.card,.wrap,.mastery,.duo-top,.rec,.about,.story').forEach((el) => {
      if (el.classList.contains('in')) return;
      if (!el.classList.contains('rv')) {
        if (el.getBoundingClientRect().top <= window.innerHeight) return;
        el.classList.add('rv');
      }
      io.observe(el); // también los que ya tenían rv (el efecto se repite al recargar datos)
    });
    return () => io.disconnect();
  }, [data]);

  if (!data) return <main><p className="dim">Cargando…</p></main>;

  const players = data.players || [];
  const solo = (p) => entry(p, 'RANKED_SOLO_5x5');
  const flex = (p) => entry(p, 'RANKED_FLEX_SR');
  // Solo/Dúo y Flex: recuento oficial de Riot (igual que op.gg). Resto de modos: partidas descargadas.
  const stat = (p, q) => {
    if (q === 420 || q === 440) {
      const e = q === 420 ? solo(p) : flex(p);
      if (e) return { wins: e.wins, games: e.wins + e.losses };
    }
    return p.modes[q];
  };
  const totalOf = (p) => ALLOWED_QUEUES.reduce((a, q) => { const m = stat(p, q); if (m) { a.games += m.games; a.wins += m.wins; } return a; }, { games: 0, wins: 0 });
  const modeEntry = (p) => (mode === 420 ? solo(p) : flex(p));
  const modeName = queueName(mode);
  const champsOf = (p) => p.champsQ?.[mode] || [];
  const ranking = [...players].sort((a, b) => eloValue(modeEntry(b)) - eloValue(modeEntry(a)));
  const top = ranking.filter((p) => modeEntry(p)).slice(0, 3);
  const podium = top.length === 3 ? [top[1], top[0], top[2]] : top;
  const byName = Object.fromEntries(players.map((p) => [p.name, p]));
  const queuesInUse = ALLOWED_QUEUES.filter((q) => players.some((p) => stat(p, q)));
  const duoQueues = ALLOWED_QUEUES.filter((q) => data.duos?.[String(q)]);
  const duoList = (data.duos?.[duoQ] || [])
    .filter((d) => duoSort === 'games' || d.games >= 5)
    .sort((a, b) => duoSort === 'games' ? b.games - a.games || pct(b.wins, b.games) - pct(a.wins, a.games) : pct(b.wins, b.games) - pct(a.wins, a.games) || b.games - a.games)
    .slice(0, 15);
  const best = duoList[0];
  const rest = duoList.slice(1);
  const champOf = (n) => byName[n]?.champs?.[0]?.name;
  // Cuentas secundarias: cada sección recuerda por separado qué cuenta se está viendo
  const pick = (sec, main) => (main.alt && views[`${sec}:${main.id}`] === 'alt' ? main.alt : main);
  const acc = (p, main) => (p !== main ? <small className="acc">{p.name}</small> : null);
  const altSwitch = (sec, main) => {
    if (!main.alt) return null;
    const on = views[`${sec}:${main.id}`] === 'alt';
    const set = (v) => setViews((o) => ({ ...o, [`${sec}:${main.id}`]: v }));
    return (
      <span className="altsw" role="group" aria-label="Cuenta a mostrar">
        <button className={!on ? 'on' : ''} onClick={() => set('main')} title={main.name}>Principal</button>
        <button className={on ? 'on' : ''} onClick={() => set('alt')} title={main.alt.name}>Secundaria</button>
      </span>
    );
  };
  const colorOf = (n) => { const e = byName[n] && solo(byName[n]); return e ? TIER_COLOR[e.tier] : undefined; };

  const founder = players.find((p) => /nikpau16/i.test(p.name));
  const totalRanked = players.reduce((a, p) => a + (stat(p, 420)?.games || 0) + (stat(p, 440)?.games || 0), 0);
  const bestSolo = [...players].filter((p) => solo(p)).sort((a, b) => eloValue(solo(b)) - eloValue(solo(a)))[0];

  return (
    <>
      <div className="aurora" aria-hidden="true" />
      <nav className={`nav ${scrolled ? 'solid' : ''}`} aria-label="Secciones">
        <i className="progress" aria-hidden="true" />
        <a className="brand" href="#top">KBT</a>
        <div className="links">
          {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} className={active === id ? 'cur' : ''}>{label}</a>)}
        </div>
        <div className="seg" role="group" aria-label="Modo de clasificación">
          <button className={mode === 420 ? 'on' : ''} onClick={() => setMode(420)}>Solo/Dúo</button>
          <button className={mode === 440 ? 'on' : ''} onClick={() => setMode(440)}>Flex</button>
        </div>
        <button className="cta" onClick={refresh} disabled={busy}>{busy ? 'Actualizando…' : 'Actualizar'}</button>
      </nav>
    <main id="top">
      <header className="top">
        <div>
          <h1 className="mark">KBT</h1>
          <p className="tagline">Estadísticas de League of Legends · Season desde el {new Date(data.seasonStart).toLocaleDateString('es-ES')} · EUW</p>
          {data.lastRefresh && <p className="fresh"><span className="dot" />Datos actualizados {ago(now - data.lastRefresh)}</p>}
        </div>
      </header>

      {data.groups.length > 1 && (
        <div className="tabs">
          {data.groups.map((g) => (
            <button key={g.id} className={g.id === gid ? 'on' : ''} onClick={() => load(g.id)}>{g.name}</button>
          ))}
        </div>
      )}
      {msg && <div className="notice">{msg}</div>}
      {data.pending > 0 && !busy && <div className="notice">Quedan {data.pending} partidas por descargar. Pulsa «Actualizar datos» para continuar.</div>}
      {data.unresolved?.length > 0 && <div className="notice">Cuentas sin vincular: {data.unresolved.join(', ')}. Revisa que el Riot ID esté bien escrito.</div>}

      <span id="ranking" className="anchor" />
      <p className="podium-cap">Podio · {modeName}</p>
      {podium.length === 0 && <div className="notice">Nadie del grupo tiene rango en {modeName} todavía.</div>}
      {podium.length > 0 && (
        <section className={`podium ${podium.length < 3 ? 'few' : ''}`} aria-label="Podio de la clasificación Solo/Dúo">
          {podium.map((main) => {
            const p = pick('podio', main);
            const place = ranking.indexOf(main) + 1;
            const e = modeEntry(p);
            const ms = stat(p, mode) || { games: 0, wins: 0 };
            const c = (champsOf(p)[0] || p.champs[0])?.name;
            return (
              <article key={main.id} className={`pod ${place === 1 ? 'first' : ''}`} style={{ '--d': `${place === 1 ? 0.25 : place === 2 ? 0 : 0.12}s` }}>
                {c && <img className="art" src={`https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${c}_0.jpg`} alt="" onError={hide} />}
                <span className="place">{place}</span>
                {main.alt && <span className="altsw-pod">{altSwitch('podio', main)}</span>}
                <span className="emb"><Emblem e={e} size={place === 1 ? 70 : 58} /></span>
                <h3 title={p.name}>{nick(p.name)}{acc(p, main)}</h3>
                <div className="elo">{e ? `${tierName(e)} · ${e.leaguePoints} LP` : 'Sin clasificar'}</div>
                <div className="meta">{c ? `Más jugado: ${c}` : 'Sin partidas esta season'}</div>
                {e && <span className="lp"><b style={{ width: `${APEX.includes(e.tier) ? 100 : e.leaguePoints}%` }} /></span>}
                <div className="sub">
                  <span><b>{ms.games}</b> <span className="dim">partidas {modeName}</span></span>
                  <span><b>{pct(ms.wins, ms.games)}%</b> <span className="dim">winrate</span></span>
                  <span><b>{ms.wins}V {ms.games - ms.wins}D</b></span>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <h2 className="sec">Clasificación</h2>
      <div className="wrap"><table>
        <thead><tr><th></th><th>Jugador</th><th>Solo/Dúo</th><th>Flex</th><th className="num">Partidas {modeName}</th><th className="num">Winrate {modeName}</th></tr></thead>
        <tbody>
          {ranking.map((main, i) => {
            const p = pick('ranking', main);
            const s = solo(p), f = flex(p);
            return (
              <tr key={main.id}>
                <td className="pos">{i + 1}</td>
                <td><span className="who"><Avatar champ={p.champs[0]?.name} ver={ver} size={36} color={s && TIER_COLOR[s.tier]} /><span title={p.name}>{nick(p.name)}{acc(p, main)}</span>{altSwitch('ranking', main)}</span></td>
                {[s, f].map((e, k) => (
                  <td key={k}>
                    {e ? <span className="eloc"><Emblem e={e} size={34} /><span className="t">{tierName(e)}<small>{e.leaguePoints} LP · {e.wins}V {e.losses}D</small></span></span> : <span className="dim">Sin clasificar</span>}
                  </td>
                ))}
                <td className="num">{(stat(p, mode) || { games: 0 }).games}</td>
                <td className="num"><Wr wins={(stat(p, mode) || { wins: 0 }).wins} games={(stat(p, mode) || { games: 0 }).games} /></td>
              </tr>
            );
          })}
          {!players.length && <tr><td colSpan="6" className="dim">Este grupo no tiene jugadores todavía.</td></tr>}
        </tbody>
      </table></div>

      <h2 className="sec" id="winrates">Winrate por modo</h2>
      <div className="wrap"><table>
        <thead><tr><th>Jugador</th>{queuesInUse.map((q) => <th key={q} className="num">{queueName(Number(q))}</th>)}</tr></thead>
        <tbody>
          {players.map((main) => { const p = pick('winrates', main); return (
            <tr key={main.id}>
              <td><span className="who">{nick(p.name)}{acc(p, main)}{altSwitch('winrates', main)}</span></td>
              {queuesInUse.map((q) => {
                const m = stat(p, q);
                return <td key={q} className="heat" style={m ? heatStyle(m.wins, m.games) : {}}>{m ? <>{pct(m.wins, m.games)}% <small>({m.games})</small></> : <span className="dim">–</span>}</td>;
              })}
            </tr>
          ); })}
        </tbody>
      </table></div>

      <p className="hint" style={{ marginTop: 10 }}>Recuento oficial de Riot (el mismo que muestran op.gg y Porofessor).</p>

      <h2 className="sec" id="maestrias">Maestrías</h2>
      <div className="cards">
        {players.map((main) => { const p = pick('maestrias', main); return (
          <article className="card mastery" key={main.id}>
            <h3 title={p.name}>{nick(p.name)}{acc(p, main)}{/nikpau16/i.test(main.name) && <span className="badge">Fundador</span>}{altSwitch('maestrias', main)}</h3>
            <div className="mrow">
              {p.mastery.length === 0 && <span className="dim">Sin datos todavía</span>}
              {p.mastery.map((m, i) => {
                const n = champById[m.id];
                return (
                  <div className={`mtile ${i === 0 ? 'top1' : ''}`} key={m.id}>
                    {n && <img src={`https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${n}_0.jpg`} alt="" loading="lazy" onError={hide} />}
                    <span className="lvl">M{m.level}</span>
                    <span className="mn">{n || '…'}</span>
                    <span className="mp">{short(m.points)} pts</span>
                  </div>
                );
              })}
            </div>
          </article>
        ); })}
      </div>

      <h2 className="sec" id="campeones">Campeones más usados · {modeName}</h2>
      <p className="hint">Calculado con las partidas que Riot permite descargar; puede que no estén todas.</p>
      <div className="cards">
        {players.map((main) => { const p = pick('campeones', main); return (
          <article className="card" key={main.id}>
            <div className="banner">
              {champsOf(p)[0] && <img src={`https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${champsOf(p)[0].name}_0.jpg`} alt="" loading="lazy" onError={hide} />}
              <h3 title={p.name}>{nick(p.name)}{acc(p, main)}</h3>
              <span className="altsw-ban">{altSwitch('campeones', main)}</span>
            </div>
            {champsOf(p).length === 0 && <div className="empty">Sin partidas descargadas en {modeName}</div>}
            {champsOf(p).map((c) => (
              <div className="champ" key={c.name}>
                <img src={iconUrl(ver, c.name)} alt="" loading="lazy" onError={hide} />
                <span className="n">{c.name}</span>
                <span className="dim">{c.games} part.</span>
                <span className="kda" title={`${(c.k / c.games).toFixed(1)} / ${(c.d / c.games).toFixed(1)} / ${(c.a / c.games).toFixed(1)}`}>{kdaOf(c.k, c.d, c.a)} <small>KDA</small></span>
                <Wr wins={c.wins} games={c.games} />
              </div>
            ))}
          </article>
        ); })}
      </div>

      <h2 className="sec" id="duos">Ranking de duos</h2>
      <p className="hint">Calculado con las partidas que Riot permite descargar; puede que no estén todas.</p>
      <div className="row" style={{ marginBottom: 16 }}>
        <select value={duoQ} onChange={(e) => setDuoQ(e.target.value)} aria-label="Modo de juego">
          <option value="all">Todos los modos</option>
          {duoQueues.map((q) => <option key={q} value={q}>{queueName(Number(q))}</option>)}
        </select>
        <button className={duoSort === 'games' ? 'on' : ''} onClick={() => setDuoSort('games')}>Más partidas juntos</button>
        <button className={duoSort === 'wr' ? 'on' : ''} onClick={() => setDuoSort('wr')}>Mejor winrate (mín. 5 partidas)</button>
      </div>
      {best ? (
        <>
          <div className="duo-top">
            <span className="pair">
              <Avatar champ={champOf(best.a)} ver={ver} size={84} color={colorOf(best.a)} />
              <Avatar champ={champOf(best.b)} ver={ver} size={84} color={colorOf(best.b)} />
            </span>
            <div>
              <h3>{nick(best.a)} + {nick(best.b)}</h3>
              <span className="dim">{duoSort === 'games' ? 'El dúo que más ha jugado junto' : 'El dúo con mejor winrate'} · {best.wins}V {best.games - best.wins}D</span>
            </div>
            <div className="big">{pct(best.wins, best.games)}%<small>{best.games} partidas</small></div>
          </div>
          {rest.length > 0 && (
            <div className="wrap">
              {rest.map((d, i) => (
                <div className="duo" key={d.a + d.b}>
                  <span className="pos">{i + 2}</span>
                  <span className="pair">
                    <Avatar champ={champOf(d.a)} ver={ver} size={38} color={colorOf(d.a)} />
                    <Avatar champ={champOf(d.b)} ver={ver} size={38} color={colorOf(d.b)} />
                  </span>
                  <span className="who">{nick(d.a)} <span className="dim">+</span> {nick(d.b)}</span>
                  <span className="dim">{d.games} partidas · {d.wins}V {d.games - d.wins}D</span>
                  <Wr wins={d.wins} games={d.games} />
                </div>
              ))}
            </div>
          )}
        </>
      ) : <div className="wrap"><div className="empty">Aún no hay duos con partidas suficientes.</div></div>}

      <h2 className="sec" id="kbt">La historia de KBT</h2>
      <section className="story">
        <div className="story-hero">
          <span className="kicker">Las Palmas de Gran Canaria</span>
          <h3>Dos equipos. Una sola bandera.</h3>
          <p className="lead">KBT es un equipo fundado por <b>Nikpau16</b> con la unión de dos antiguos equipos que jugaban a League of Legends de manera amateur en Las Palmas de Gran Canaria.</p>
        </div>
        <div className="timeline">
          <div className="tl"><b>01</b><h4>Los orígenes</h4><p>Dos equipos amateur de la misma ciudad, con las mismas ganas de jugar, mejorar y pasarlo bien en la Grieta del Invocador. Cada uno con su historia, sus rachas y sus partidas inolvidables.</p></div>
          <div className="tl"><b>02</b><h4>La unión</h4><p>Con Nikpau16 al frente, los dos grupos decidieron dejar de ir cada uno por su lado y juntar lo mejor de ambos. De esa fusión nació KBT.</p></div>
          <div className="tl"><b>03</b><h4>Hoy</h4><p>Un equipo de amigos que sube de rango juntos, comparte duos y no se pierde una noche de clasificatoria. Aquí queda todo registrado: elos, maestrías, campeones y las mejores parejas.</p></div>
        </div>
        <div className="founder">
          {founder && <Avatar champ={(founder.champs[0] || {}).name} ver={ver} size={64} color="var(--gold)" />}
          <div>
            <span className="badge">Fundador</span>
            <h3>Nikpau16</h3>
            <p className="dim">Fundó KBT y reunió a dos equipos de Las Palmas de Gran Canaria bajo un mismo nombre.</p>
          </div>
        </div>
        <div className="kpis">
          <div><b><CountUp to={players.length} /></b><span>Miembros</span></div>
          <div><b><CountUp to={totalRanked} /></b><span>Partidas clasificatorias</span></div>
          <div><b>{bestSolo ? tierName(solo(bestSolo)) : '—'}</b><span>Mejor rango del equipo{bestSolo ? ` · ${nick(bestSolo.name)}` : ''}</span></div>
        </div>
      </section>

      <p className="foot">
        <button onClick={() => setShowAdmin(!showAdmin)}>{showAdmin ? 'Cerrar gestión' : 'Gestionar grupos y jugadores'}</button>
      </p>
      {showAdmin && (
        <div className="admin">
          {!adminOk ? (
            <div className="row">
              <input type="password" placeholder="Contraseña de administrador" value={pw} onChange={(e) => setPw(e.target.value)} />
              <button onClick={login}>Entrar</button>
            </div>
          ) : <AdminPanel data={data} gid={gid} admin={admin} reload={() => load(gid)} load={load} />}
        </div>
      )}
    </main>
    </>
  );
}

function AdminPanel({ data, gid, admin, reload, load }) {
  const [rid, setRid] = useState('');
  const [gname, setGname] = useState('');
  const [altOf, setAltOf] = useState('');
  const [altRid, setAltRid] = useState('');
  return (
    <>
      <div className="row">
        <input placeholder="Nombre#TAG" value={rid} onChange={(e) => setRid(e.target.value)} />
        <button onClick={async () => { if (await admin({ action: 'add_player', group_id: gid, riot_id: rid })) { setRid(''); reload(); } }}>Añadir jugador a este grupo</button>
      </div>
      <p className="dim" style={{ margin: 0 }}>Después pulsa «Actualizar datos» para vincular la cuenta y descargar sus partidas.</p>
      <div className="row">
        {data.players.map((p) => (
          <button key={p.id} onClick={async () => { if (confirm(`¿Quitar a ${p.name} de este grupo?`) && await admin({ action: 'remove_player', group_id: gid, player_id: p.id })) reload(); }}>Quitar {nick(p.name)}</button>
        ))}
      </div>
      <div className="row">
        <select value={altOf} onChange={(e) => setAltOf(e.target.value)} aria-label="Cuenta principal">
          <option value="">Secundaria de…</option>
          {data.players.filter((p) => !p.alt).map((p) => <option key={p.id} value={p.id}>{nick(p.name)}</option>)}
        </select>
        <input placeholder="Nombre#TAG de la secundaria" value={altRid} onChange={(e) => setAltRid(e.target.value)} />
        <button onClick={async () => { if (await admin({ action: 'add_alt', parent_id: Number(altOf), riot_id: altRid })) { setAltRid(''); setAltOf(''); reload(); } }}>Añadir cuenta secundaria</button>
      </div>
      <div className="row">
        {data.players.filter((p) => p.alt).map((p) => (
          <button key={p.alt.id} onClick={async () => { if (confirm(`¿Quitar la secundaria ${p.alt.name} de ${p.name}?`) && await admin({ action: 'remove_alt', id: p.alt.id })) reload(); }}>Quitar secundaria de {nick(p.name)}</button>
        ))}
      </div>
      <div className="row">
        <input placeholder="Nombre del nuevo grupo" value={gname} onChange={(e) => setGname(e.target.value)} />
        <button onClick={async () => { const d = await admin({ action: 'add_group', name: gname }); if (d) { setGname(''); load(d.id); } }}>Crear grupo</button>
        <button onClick={async () => { if (confirm('¿Borrar este grupo? Los jugadores y partidas guardadas no se pierden.') && await admin({ action: 'delete_group', id: gid })) load(null); }}>Borrar este grupo</button>
      </div>
    </>
  );
}
