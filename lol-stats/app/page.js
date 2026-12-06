'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { queueName, eloValue, ALLOWED_QUEUES } from '@/lib/queues';
import { TIER_COLOR, APEX, nick, pct, entry, tierName, iconUrl, hide, Emblem, Avatar, ago, kdaOf, short, CountUp, Wr, heatStyle } from './ui';
import { Distance, lpTotal, WeekRecap, TeamChamps, FormDots, LiveBadge, LiveBanner, Awards, LpChart, Hours, RolesGrid, Partners, Compare, Seasons, Profile, shareImage } from './extras';

const SECTIONS = [['ranking', 'Ranking'], ['winrates', 'Winrates'], ['ranked5s', 'Ranked 5s'], ['maestrias', 'Maestrías'], ['campeones', 'Campeones'], ['roles', 'Roles'], ['duos', 'Duos'], ['premios', 'Premios'], ['evolucion', 'Evolución'], ['horarios', 'Horarios'], ['comparador', 'Comparar'], ['temporadas', 'Temporadas'], ['kbt', 'KBT'], ['integrantes', 'Integrantes']];
const MORE_IDS = ['roles', 'horarios', 'temporadas', 'kbt', 'integrantes']; // en escritorio van dentro de «Más»
// Integrantes con vídeo de presentación: nombre (para buscar la cuenta) y archivo en /public
const MEMBERS = [[/monchitoo/i, '/integrante-monchitoo.mp4'], [/jerediaz03/i, '/integrante-jerediaz03.mp4'], [/dimo89/i, '/integrante-dimo89.mp4']];
const TV_IDS = ['top', 'semana', 'ranking', 'winrates', 'ranked5s', 'maestrias', 'campeones', 'roles', 'duos', 'premios', 'evolucion', 'horarios', 'comparador', 'kbt', 'integrantes'];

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
  const [live, setLive] = useState({});
  const [profile, setProfile] = useState(null);
  const [theme, setTheme] = useState('dark');
  const [themeReady, setThemeReady] = useState(false);
  const [tv, setTv] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [installEv, setInstallEv] = useState(null);
  const [standalone, setStandalone] = useState(false);
  const [installHint, setInstallHint] = useState(false);
  const [vidSrc, setVidSrc] = useState(null); // vídeo abierto en la ventana (null = cerrada)
  const [tags, setTags] = useState({}); // etiquetas por id de jugador: { id: { t: texto, c: color } }
  const [mem, setMem] = useState(null); // miembro con sesión iniciada
  const [memberOpen, setMemberOpen] = useState(false);
  const [vidOk, setVidOk] = useState(true); // si el archivo no existe, la tarjeta se oculta sola
  useEffect(() => {
    try { setStandalone(window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true); } catch {}
    const onPrompt = (e) => { e.preventDefault(); setInstallEv(e); };
    const onDone = () => { setInstallEv(null); setStandalone(true); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onDone);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onDone); };
  }, []);
  const openAdmin = () => {
    setMoreOpen(false);
    if (showAdmin) { setShowAdmin(false); return; }
    setShowAdmin(true);
    setTimeout(() => document.getElementById('admin')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
  };
  const installApp = async () => {
    if (installEv) { installEv.prompt(); try { await installEv.userChoice; } catch {} setInstallEv(null); setMoreOpen(false); }
    else setInstallHint((v) => !v);
  };
  const [sort, setSort] = useState(null); // { k, dir } de la tabla de clasificación

  const load = useCallback(async (g) => {
    const r = await fetch(`/api/stats${g ? `?group=${g}` : ''}`, { cache: 'no-store' });
    const d = await r.json();
    setData(d);
    if (d.group) setGid(d.group.id);
    return d;
  }, []);

  const loadTags = useCallback(async () => {
    try { const r = await fetch('/api/member', { cache: 'no-store' }); const d = await r.json(); setTags(d.tags || {}); setMem(d.me || null); } catch {}
  }, []);

  useEffect(() => {
    load(null);
    loadTags();
    fetch('https://ddragon.leagueoflegends.com/api/versions.json').then((r) => r.json()).then((v) => { setVer(v[0]); return fetch(`https://ddragon.leagueoflegends.com/cdn/${v[0]}/data/en_US/champion.json`); })
      .then((r) => r.json()).then((j) => setChampById(Object.fromEntries(Object.values(j.data).map((c) => [Number(c.key), c.id])))).catch(() => {});
    const tick = setInterval(() => setNow(Date.now()), 30000);
    const saved = sessionStorage.getItem('adminpw');
    if (saved) { setPw(saved); setAdminOk(true); }
    return () => clearInterval(tick);
  }, [load, loadTags]);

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
    const a = document.querySelector('.nav .links a.cur');
    const c = a && a.parentElement;
    if (!c) return;
    const l = a.offsetLeft, r = l + a.offsetWidth, pad = 28;
    if (l < c.scrollLeft + pad) c.scrollTo({ left: Math.max(0, l - pad), behavior: 'smooth' });
    else if (r > c.scrollLeft + c.clientWidth - pad) c.scrollTo({ left: r - c.clientWidth + pad, behavior: 'smooth' });
  }, [active]);

  useEffect(() => {
    if (!data) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); }), { rootMargin: '-35% 0px -60% 0px' });
    SECTIONS.forEach(([id]) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [data]);

  useEffect(() => {
    // Solo barra de progreso del scroll (1 escritura por frame)
    const root = document.documentElement;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const h = root.scrollHeight - window.innerHeight;
        root.style.setProperty('--sp', h > 0 ? String(window.scrollY / h) : '0');
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);

  // Quién está en partida (se comparte y se cachea en el servidor 2,5 min)
  useEffect(() => {
    let stop = false;
    const go = async () => {
      if (document.hidden) return;
      try { const r = await fetch('/api/live', { cache: 'no-store' }); const d = await r.json(); if (!stop) setLive(d.live || {}); } catch {}
    };
    go();
    const t = setInterval(go, 180000);
    return () => { stop = true; clearInterval(t); };
  }, []);

  useEffect(() => {
    if (!moreOpen) return;
    const close = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !e.target.closest?.('.more')) setMoreOpen(false); };
    document.addEventListener('click', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', close); };
  }, [moreOpen]);

  useEffect(() => {
    if (!memberOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') setMemberOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [memberOpen]);

  useEffect(() => {
    if (!vidSrc) return;
    const onKey = (e) => { if (e.key === 'Escape') setVidSrc(null); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [vidSrc]);

  // Tema claro / oscuro (se recuerda en el navegador)
  useEffect(() => { try { const t = localStorage.getItem('kbt-theme'); if (t === 'light' || t === 'dark') setTheme(t); } catch {} setThemeReady(true); }, []);
  useEffect(() => { if (!themeReady) return; document.documentElement.dataset.theme = theme; try { localStorage.setItem('kbt-theme', theme); } catch {} }, [theme, themeReady]);

  // Modo TV: pantalla completa + rotación automática por secciones
  useEffect(() => {
    document.documentElement.classList.toggle('tv', tv);
    if (!tv) return;
    let i = 0, timer;
    const next = () => {
      i = (i + 1) % TV_IDS.length;
      const el = document.getElementById(TV_IDS[i]);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: i === 0 ? 'start' : 'start' });
    };
    const stopAuto = () => clearInterval(timer);
    timer = setInterval(next, 14000);
    const onFs = () => { if (!document.fullscreenElement) setTv(false); };
    document.addEventListener('fullscreenchange', onFs);
    ['wheel', 'keydown', 'pointerdown', 'touchstart'].forEach((ev) => window.addEventListener(ev, stopAuto, { once: true, passive: true }));
    return () => {
      clearInterval(timer);
      document.removeEventListener('fullscreenchange', onFs);
      ['wheel', 'keydown', 'pointerdown', 'touchstart'].forEach((ev) => window.removeEventListener(ev, stopAuto));
    };
  }, [tv]);
  function toggleTv() {
    if (!tv) { document.documentElement.requestFullscreen?.().catch(() => {}); setTv(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    else { if (document.fullscreenElement) document.exitFullscreen?.(); setTv(false); }
  }

  useEffect(() => {
    if (!data || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.08 });
    document.querySelectorAll('.sec,.card,.wrap,.mastery,.duo-top,.rec,.about,.story,.chartbox,.hours,.aw,.cmp,.livebar').forEach((el) => {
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
  // Ranked 5s: cola experimental de equipos de 5 (en Riot es RANKED_PREMADE_5x5). Tiene su propia clasificación.
  const r5 = (p) => entry(p, 'RANKED_PREMADE_5x5');
  // Cuenta que se muestra en Ranked 5s: la elegida; si no hay elección, la principal (o la secundaria si solo ella tiene rango)
  const r5Pick = (main) => {
    const v = views[`ranked5s:${main.id}`];
    if (main.alt && v) return v === 'alt' ? main.alt : main;
    return !r5(main) && main.alt && r5(main.alt) ? main.alt : main;
  };
  const r5List = players
    .filter((m) => r5(m) || (m.alt && r5(m.alt)))
    .map((main) => { const p = r5Pick(main); return { main, p, e: r5(p) }; })
    .sort((a, b) => (lpTotal(b.e) ?? -1) - (lpTotal(a.e) ?? -1));
  const members = MEMBERS.map(([re, src]) => ({ p: players.find((x) => re.test(x.name)), src })).filter((m) => m.p);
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
  const altSwitch = (sec, main, shownAlt) => {
    if (!main.alt) return null;
    const on = shownAlt ?? views[`${sec}:${main.id}`] === 'alt';
    const set = (v) => setViews((o) => ({ ...o, [`${sec}:${main.id}`]: v }));
    return (
      <span className="altsw" role="group" aria-label="Cuenta a mostrar">
        <button className={!on ? 'on' : ''} onClick={() => set('main')} title={main.name}>Principal</button>
        <button className={on ? 'on' : ''} onClick={() => set('alt')} title={main.alt.name}>Secundaria</button>
      </span>
    );
  };
  const tagOf = (main) => <PTag t={tags[main.id]} />;
  const colorOf = (n) => { const e = byName[n] && solo(byName[n]); return e ? TIER_COLOR[e.tier] : undefined; };

  const sortVal = (p, k) => {
    const a = p;
    if (k === 'solo') return eloValue(solo(a));
    if (k === 'flex') return eloValue(flex(a));
    if (k === 'games') return (stat(a, mode) || { games: 0 }).games;
    if (k === 'wr') { const m = stat(a, mode); return m && m.games ? m.wins / m.games : -1; }
    if (k === 'kda') return a.games ? (a.k + a.a) / Math.max(a.d, 1) : -1;
    return 0;
  };
  const tableRows = sort ? [...ranking].sort((x, y) => (sortVal(pick('ranking', y), sort.k) - sortVal(pick('ranking', x), sort.k)) * (sort.dir === 'asc' ? -1 : 1)) : ranking;
  const toggleSort = (k) => setSort((o) => (!o || o.k !== k ? { k, dir: 'desc' } : o.dir === 'desc' ? { k, dir: 'asc' } : null));
  const SortTh = ({ k, children, num }) => (
    <th className={num ? 'num' : ''} aria-sort={sort?.k === k ? (sort.dir === 'desc' ? 'descending' : 'ascending') : 'none'}>
      <button className="thsort" onClick={() => toggleSort(k)} title="Ordenar">{children}<i>{sort?.k === k ? (sort.dir === 'desc' ? '▼' : '▲') : '↕'}</i></button>
    </th>
  );
  const liveOf = (m) => live[m.id] || (m.alt && live[m.alt.id]) || null;
  async function doShare() { setMsg('Generando imagen…'); const r = await shareImage(podium.length === 3 ? [top[0], top[1], top[2]] : top, modeName, ranking, modeEntry).catch(() => null); setMsg(r === 'downloaded' ? 'Imagen del podio descargada.' : r === 'shared' ? '' : 'No se pudo crear la imagen.'); }

  const founder = players.find((p) => /nikpau16/i.test(p.name));
  const totalRanked = players.reduce((a, p) => a + (stat(p, 420)?.games || 0) + (stat(p, 440)?.games || 0), 0);
  const bestSolo = [...players].filter((p) => solo(p)).sort((a, b) => eloValue(solo(b)) - eloValue(solo(a)))[0];

  return (
    <>
      <div className="aurora" aria-hidden="true">
        <i className="grid" />
        {Array.from({ length: 16 }, (_, i) => <b key={i} className={`pt p${i % 4}`} style={{ left: `${(i * 37 + 8) % 100}%`, animationDelay: `${-(i * 2.7) % 22}s`, animationDuration: `${18 + (i % 5) * 4}s` }} />)}
        {[0, 1, 2].map((i) => <u key={i} className={`rune r${i}`} />)}
      </div>
      <style>{`
.rails{position:fixed;inset:0;pointer-events:none;z-index:0}
.rail{position:absolute;top:0;bottom:0;width:1px;--ex:clamp(12px,1.6vw,32px);
  background:linear-gradient(to bottom,transparent,rgba(200,170,110,.34) 14%,rgba(200,170,110,.34) 86%,transparent)}
.rail.l{left:var(--ex)}
.rail.r{right:var(--ex)}
/* rombos repartidos a lo largo de la línea */
.rail::before{content:"";position:absolute;top:0;bottom:0;left:-6px;width:13px;
  background:var(--gold,#c8aa6e);opacity:.6;
  -webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='13' height='260'%3E%3Cpath d='M6.5 124.5l5 5-5 5-5-5z'/%3E%3C/svg%3E") repeat-y center top/13px 260px,linear-gradient(to bottom,transparent,#000 14%,#000 86%,transparent);
  -webkit-mask-composite:source-in;
  mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='13' height='260'%3E%3Cpath d='M6.5 124.5l5 5-5 5-5-5z'/%3E%3C/svg%3E") repeat-y center top/13px 260px,linear-gradient(to bottom,transparent,#000 14%,#000 86%,transparent);
  mask-composite:intersect}
/* segunda línea fina, hacia dentro, a modo de marco doble */
.rail::after{content:"";position:absolute;top:9%;bottom:9%;width:1px;background:linear-gradient(to bottom,transparent,rgba(200,170,110,.16) 20%,rgba(200,170,110,.16) 80%,transparent)}
.rail.l::after{left:11px}
.rail.r::after{right:11px}
/* tramo recorrido: crece con el scroll (solo transform, sin repintar) */
.rail .fill{position:absolute;left:-1px;top:0;bottom:0;width:3px;transform-origin:top;transform:scaleY(var(--sp,0));
  background:linear-gradient(to bottom,transparent,var(--gold,#c8aa6e));opacity:.75;will-change:transform}
.rail .gem{position:absolute;left:-4px;top:0;width:9px;height:9px;margin-top:-5px;background:var(--gold,#c8aa6e);
  box-shadow:0 0 10px var(--gold,#c8aa6e);transform:translateY(calc(var(--sp,0)*(100vh - 9px))) rotate(45deg);will-change:transform}
@media (max-width:1300px){.rails{display:none}}
/* Cabecera de la historia: texto a la izquierda, vídeo a la derecha (alineado con la tercera columna de abajo) */
.story .story-hero.kh{display:grid;grid-template-columns:minmax(0,760px) auto;justify-content:space-between;column-gap:32px;max-width:none;width:100%}
.story .story-hero.kh>:not(.kvid){grid-column:1}
.kvid{grid-column:2;grid-row:1 / span 3;align-self:center;justify-self:end;position:relative;display:block;width:120px;aspect-ratio:9/16;padding:0;overflow:hidden;cursor:pointer;color:#fff;font:inherit;text-align:left;background:#05101c;
  border:1px solid rgba(200,170,110,.55);box-shadow:0 12px 34px rgba(0,0,0,.45);transition:border-color .15s,box-shadow .15s,transform .15s}
.kvid:hover{border-color:var(--gold,#c8aa6e);box-shadow:0 14px 40px rgba(0,0,0,.55),0 0 0 1px rgba(200,170,110,.25);transform:translateY(-2px)}
.kvid:focus-visible{outline:2px solid var(--gold,#c8aa6e);outline-offset:3px}
.kvid video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
.kvid::after{content:"";position:absolute;inset:0;background:linear-gradient(to top,rgba(2,9,18,.92) 0,rgba(2,9,18,.35) 40%,transparent 64%)}
.kvid-play{position:absolute;z-index:1;left:50%;top:44%;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;background:rgba(2,9,18,.72);border:1px solid var(--gold,#c8aa6e);transition:transform .15s}
.kvid-play::after{content:"";position:absolute;left:15px;top:11px;border-left:12px solid var(--gold,#c8aa6e);border-top:8px solid transparent;border-bottom:8px solid transparent}
.kvid:hover .kvid-play{transform:scale(1.1)}
.kvid-len{position:absolute;z-index:1;right:6px;top:6px;padding:1px 5px;font-size:11px;font-weight:600;color:#fff;background:rgba(2,9,18,.78)}
.kvid-tx{position:absolute;z-index:1;left:10px;right:10px;bottom:9px;display:flex;flex-direction:column;gap:2px}
.kvid-tx strong{font-size:14px;line-height:1.15}
.kvid-tx small{font-size:11px;opacity:.75}
.mbrs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}
.mbr{display:grid;grid-template-columns:120px minmax(0,1fr);gap:16px;align-items:center;padding:12px;text-align:left;color:inherit;font:inherit;background:transparent;border:1px solid rgba(200,170,110,.3);transition:border-color .15s,transform .15s}
button.mbr{cursor:pointer}
button.mbr:hover{border-color:var(--gold,#c8aa6e);transform:translateY(-2px)}
button.mbr:hover .kvid-play{transform:scale(1.1)}
button.mbr:focus-visible{outline:2px solid var(--gold,#c8aa6e);outline-offset:3px}
.mbr-th{position:relative;display:block;aspect-ratio:9/16;overflow:hidden;background:#05101c;border:1px solid rgba(200,170,110,.5)}
.mbr-th img,.mbr-th video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.mbr-th video{opacity:0;transition:opacity .2s;pointer-events:none}
.mbr-th video.ok{opacity:1}
.mbr-tx{display:flex;flex-direction:column;gap:6px;min-width:0}
.mbr-tx strong{font-size:22px;line-height:1.1;overflow-wrap:anywhere}
.mbr-rk{display:flex;align-items:center;gap:8px;font-size:14px}
.mbr-tx small{opacity:.7;font-size:13px}
.mbr-tx em{margin-top:6px;font-style:normal;font-size:13px;color:var(--gold,#c8aa6e)}
@media (max-width:1000px){.mbrs{grid-template-columns:minmax(0,1fr)}}
.ptag{display:inline-flex;align-items:center;flex:none;height:18px;padding:0 7px;margin-left:8px;vertical-align:middle;font-size:11px;font-weight:700;line-height:1;letter-spacing:.05em;white-space:nowrap;box-shadow:0 0 0 1px rgba(255,255,255,.3),0 0 0 2px rgba(0,0,0,.35)}
[data-theme="light"] .ptag{box-shadow:0 0 0 1px rgba(0,0,0,.4)}
.ico-btn.mebtn.on{color:#0b1220}
.ico-btn.mebtn.on svg{stroke-width:2.4}
.mbox{position:relative;width:min(400px,94vw);max-height:92vh;overflow:auto;padding:24px 22px 22px;background:#06101f;color:#e8dcc4;border:1px solid rgba(200,170,110,.55);box-shadow:0 20px 60px rgba(0,0,0,.6)}
.mbox h3{margin:0 40px 6px 0;font-size:22px;line-height:1.15}
.mbox p{margin:0 0 14px;font-size:13px;opacity:.75}
.mtabs{display:flex;gap:6px;margin:12px 0 14px}
.mtabs button{flex:1;min-width:0}
.mf{display:flex;flex-direction:column;gap:12px}
.mf label{display:flex;flex-direction:column;gap:5px;font-size:12px;opacity:.9}
.mf input[type=text],.mf input[type=password]{width:100%;box-sizing:border-box}
.mnote{font-size:12px;opacity:.7}
.merr{padding:8px 10px;font-size:13px;color:#ff8a93;background:rgba(255,70,85,.1);border:1px solid rgba(255,70,85,.4)}
.mok{padding:8px 10px;font-size:13px;color:#7fe3c0;background:rgba(25,240,224,.08);border:1px solid rgba(25,240,224,.35)}
.mprev{display:flex;align-items:center;min-height:44px;padding:0 14px;font-size:17px;background:rgba(255,255,255,.03);border:1px solid rgba(200,170,110,.3)}
.mcol{display:flex;flex-direction:column;gap:6px;font-size:12px}
.msw{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.msw button{width:24px;height:24px;min-width:0;padding:0;border-radius:50%;border:2px solid rgba(255,255,255,.18)}
.msw button.on{border-color:#fff;box-shadow:0 0 0 2px rgba(0,0,0,.5)}
.msw input[type=color]{width:34px;height:28px;padding:0;border:1px solid rgba(255,255,255,.25);background:none;cursor:pointer}
.mrow{display:flex;gap:8px}
.mrow button{flex:1}
.mout{align-self:flex-start;background:none;border:0;text-decoration:underline;opacity:.7;cursor:pointer;padding:4px 0}
.mcode{font-size:16px;letter-spacing:.12em;color:var(--gold,#c8aa6e)}
@media (max-width:900px){.story .story-hero.kh{grid-template-columns:minmax(0,1fr)}.kvid{grid-column:1;grid-row:auto;justify-self:start;margin-top:20px}}
.kvmodal{position:fixed;inset:0;z-index:2000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(1,6,12,.88)}
.kvbox{position:relative;height:min(84vh,780px);aspect-ratio:9/16;max-width:94vw;background:#000;border:1px solid rgba(200,170,110,.55);box-shadow:0 20px 60px rgba(0,0,0,.6)}
.kvbox video{width:100%;height:100%;object-fit:contain;display:block}
.kvclose{position:absolute;right:10px;top:10px;z-index:1;width:34px;height:34px;padding:0;border-radius:50%;cursor:pointer;background:rgba(2,9,18,.72);border:1px solid var(--gold,#c8aa6e)}
.kvclose::before,.kvclose::after{content:"";position:absolute;left:50%;top:50%;width:14px;height:2px;margin:-1px 0 0 -7px;background:#fff;border-radius:1px}
.kvclose::before{transform:rotate(45deg)}
.kvclose::after{transform:rotate(-45deg)}
.kvclose:hover{border-color:#fff}
.kvclose:focus-visible{outline:2px solid var(--gold,#c8aa6e);outline-offset:2px}
`}</style>
      <div className="rails" aria-hidden="true">
        <div className="rail l"><i className="fill" /><b className="gem" /></div>
        <div className="rail r"><i className="fill" /><b className="gem" /></div>
      </div>
      <nav className={`nav ${scrolled ? 'solid' : ''}`} aria-label="Secciones">
        <i className="progress" aria-hidden="true" />
        <a className="brand" href="#top">KBT</a>
        <div className="links">
          {SECTIONS.filter(([id]) => (id !== 'temporadas' || data.seasons?.length) && (id !== 'ranked5s' || r5List.length) && (id !== 'integrantes' || members.length)).map(([id, label]) => <a key={id} href={`#${id}`} className={`${active === id ? 'cur' : ''} ${MORE_IDS.includes(id) ? 'extra' : ''}`}>{label}</a>)}
          <a href="#admin" className="extra" onClick={(e) => { e.preventDefault(); openAdmin(); }}>Gestionar</a>
        </div>
        <div className="more">
          <button className={`morebtn ${MORE_IDS.includes(active) ? 'cur' : ''}`} onClick={() => setMoreOpen(!moreOpen)} aria-expanded={moreOpen} aria-haspopup="true">Más <i>▾</i></button>
          {moreOpen && (
            <div className="moremenu" role="menu">
              {SECTIONS.filter(([id]) => MORE_IDS.includes(id) && (id !== 'temporadas' || data.seasons?.length) && (id !== 'ranked5s' || r5List.length) && (id !== 'integrantes' || members.length)).map(([id, label]) => <a key={id} href={`#${id}`} role="menuitem" className={active === id ? 'cur' : ''} onClick={() => setMoreOpen(false)}>{label}</a>)}
              <button type="button" role="menuitem" className="instbtn admbtn" onClick={openAdmin}>{showAdmin ? '⚙ Cerrar gestión' : '⚙ Gestionar grupos'}</button>
              {!standalone && (
                <>
                  <button type="button" role="menuitem" className="instbtn" onClick={installApp}>⤓ Instalar app</button>
                  {installHint && !installEv && <small className="insthint">En Chrome/Edge: menú ⋮ → «Instalar KBT Stats». En iPhone: Compartir → «Añadir a pantalla de inicio».</small>}
                </>
              )}
            </div>
          )}
        </div>
        <div className="seg" role="group" aria-label="Modo de clasificación">
          <button className={mode === 420 ? 'on' : ''} onClick={() => setMode(420)}>Solo/Dúo</button>
          <button className={mode === 440 ? 'on' : ''} onClick={() => setMode(440)}>Flex</button>
        </div>
        <div className="tools">
          <button className="ico-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'} aria-label="Cambiar tema">{theme === 'dark' ? '☀' : '☾'}</button>
          <button className={`ico-btn mebtn ${mem ? 'on' : ''}`} onClick={() => setMemberOpen(true)} title={mem ? `Sesión iniciada: ${nick(mem.name)}` : 'Acceso de miembros'} aria-label="Acceso de miembros"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></svg></button>
          <button className={`ico-btn tvbtn ${tv ? 'on' : ''}`} onClick={toggleTv} title="Modo TV: pantalla completa que recorre las secciones" aria-label="Modo TV">▣</button>
        </div>
        <button className={`cta ${busy ? 'busy' : ''}`} onClick={refresh} disabled={busy} aria-label={busy ? 'Actualizando datos' : 'Actualizar datos'}><span className="lbl">{busy ? 'Actualizando…' : 'Actualizar'}</span><span className="ric" aria-hidden="true">⟳</span></button>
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

      <LiveBanner live={live} players={players} champById={champById} />
      <span id="ranking" className="anchor" />
      <p className="podium-cap">Podio · {modeName} {podium.length > 0 && <button className="mini" onClick={doShare}>Compartir imagen</button>}</p>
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
                <h3 title={p.name}>{nick(p.name)}{tagOf(main)}{acc(p, main)}</h3>
                <div className="elo">{e ? `${tierName(e)} · ${e.leaguePoints} LP` : 'Sin clasificar'}</div>
                <div className="meta">{c ? `Más jugado: ${c}` : 'Sin partidas esta season'}</div>
                {liveOf(main) && <LiveBadge info={liveOf(main)} champById={champById} />}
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

      <h2 className="sec" id="semana">Resumen de la semana</h2>
      <WeekRecap players={players} mode={mode} />

      <h2 className="sec" id="clasificacion">Clasificación</h2>
      <div className="wrap"><table className="rank">
        <thead><tr><th></th><th>Jugador</th><SortTh k="solo">Solo/Dúo</SortTh><SortTh k="flex">Flex</SortTh><th title={`Distancia en ${modeName}`}>Distancia</th><th>Forma</th><SortTh k="games" num>Partidas</SortTh><SortTh k="wr" num>Winrate</SortTh><SortTh k="kda" num>KDA</SortTh></tr></thead>
        <tbody>
          {tableRows.map((main, i) => {
            const p = pick('ranking', main);
            const eloPos = ranking.indexOf(main);
            const aboveM = eloPos > 0 ? ranking[eloPos - 1] : null;
            const s = solo(p), f = flex(p);
            return (
              <tr key={main.id}>
                <td className="pos">{sort ? i + 1 : eloPos + 1}</td>
                <td className="c-who"><span className="who"><Avatar champ={p.champs[0]?.name} ver={ver} size={36} color={s && TIER_COLOR[s.tier]} /><button className="plink" title={`Ver ficha de ${nick(main.name)}`} onClick={() => setProfile(main.id)}>{nick(p.name)}{acc(p, main)}</button>{tagOf(main)}{altSwitch('ranking', main)}</span>{liveOf(main) && <div className="rank-live"><LiveBadge info={liveOf(main)} champById={champById} /></div>}</td>
                {[s, f].map((e, k) => (
                  <td key={k} className={k === 0 ? 'c-solo' : 'c-flex'} data-l={k === 0 ? 'Solo/Dúo' : 'Flex'}>
                    {e ? <span className="eloc"><Emblem e={e} size={34} /><span className="t">{tierName(e)}<small>{e.leaguePoints} LP · {e.wins}V {e.losses}D</small></span></span> : <span className="dim">Sin clasificar</span>}
                  </td>
                ))}
                <td className="c-dist"><Distance e={modeEntry(p)} above={aboveM ? modeEntry(pick('ranking', aboveM)) : null} aboveName={aboveM ? nick(aboveM.name) : ''} /></td>
                <td className="c-form"><FormDots p={p} /></td>
                <td className="num c-g" data-l="Partidas">{(stat(p, mode) || { games: 0 }).games}</td>
                <td className="num c-wr" data-l="Winrate"><Wr wins={(stat(p, mode) || { wins: 0 }).wins} games={(stat(p, mode) || { games: 0 }).games} /></td>
                <td className="num kdacell c-kda" data-l="KDA">{p.games ? kdaOf(p.k, p.d, p.a) : <span className="dim">–</span>}</td>
              </tr>
            );
          })}
          {!players.length && <tr><td colSpan="9" className="dim">Este grupo no tiene jugadores todavía.</td></tr>}
        </tbody>
      </table></div>

      <h2 className="sec" id="winrates">Winrate por modo</h2>
      <div className="wrap"><table>
        <thead><tr><th>Jugador</th>{queuesInUse.map((q) => <th key={q} className="num">{queueName(Number(q))}</th>)}</tr></thead>
        <tbody>
          {players.map((main) => { const p = pick('winrates', main); return (
            <tr key={main.id}>
              <td><span className="who">{nick(p.name)}{tagOf(main)}{acc(p, main)}{altSwitch('winrates', main)}</span></td>
              {queuesInUse.map((q) => {
                const m = stat(p, q);
                return <td key={q} className="heat" style={m ? heatStyle(m.wins, m.games) : {}}>{m ? <>{pct(m.wins, m.games)}% <small>({m.games})</small></> : <span className="dim">–</span>}</td>;
              })}
            </tr>
          ); })}
        </tbody>
      </table></div>


      {r5List.length > 0 && (
        <>
          <h2 className="sec" id="ranked5s">Ranked 5s</h2>
          <div className="wrap"><table className="rank">
            <thead><tr><th></th><th>Jugador</th><th>Ranked 5s</th><th>Distancia</th><th className="num">Partidas</th><th className="num">Winrate</th></tr></thead>
            <tbody>
              {r5List.map(({ main, p, e }, i) => {
                const prev = i > 0 ? r5List[i - 1].main : null;
                const above = i > 0 ? r5List[i - 1].e : null;
                const games = e ? e.wins + e.losses : 0;
                return (
                  <tr key={main.id}>
                    <td className="pos">{i + 1}</td>
                    <td className="c-who"><span className="who"><Avatar champ={p.champs[0]?.name} ver={ver} size={36} color={e && TIER_COLOR[e.tier]} /><button className="plink" title={`Ver ficha de ${nick(main.name)}`} onClick={() => setProfile(main.id)}>{nick(p.name)}{acc(p, main)}</button>{tagOf(main)}{altSwitch('ranked5s', main, p !== main)}</span></td>
                    <td data-l="Ranked 5s">
                      {e ? <span className="eloc"><Emblem e={e} size={34} /><span className="t">{tierName(e)}<small>{e.leaguePoints} LP · {e.wins}V {e.losses}D</small></span></span> : <span className="dim">Sin clasificar en esta cuenta</span>}
                    </td>
                    <td className="c-dist"><Distance e={e} above={above} aboveName={prev ? nick(prev.name) : ''} /></td>
                    <td className="num c-g" data-l="Partidas">{games}</td>
                    <td className="num c-wr" data-l="Winrate"><Wr wins={e ? e.wins : 0} games={games} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        </>
      )}

      <h2 className="sec" id="maestrias">Maestrías</h2>
      <div className="cards">
        {players.map((main) => { const p = pick('maestrias', main); return (
          <article className="card mastery" key={main.id}>
            <h3 title={p.name}>{nick(p.name)}{tagOf(main)}{acc(p, main)}{/nikpau16/i.test(main.name) && <span className="badge">Fundador</span>}{altSwitch('maestrias', main)}</h3>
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
      <div className="cards">
        {players.map((main) => { const p = pick('campeones', main); return (
          <article className="card" key={main.id}>
            <div className="banner">
              {champsOf(p)[0] && <img src={`https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${champsOf(p)[0].name}_0.jpg`} alt="" loading="lazy" onError={hide} />}
              <h3 title={p.name}>{nick(p.name)}{tagOf(main)}{acc(p, main)}</h3>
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

      <h3 className="subsec">Campeones del equipo · {modeName}</h3>
      <TeamChamps list={data.teamChamps?.[mode]} ver={ver} modeName={modeName} />

      <h2 className="sec" id="roles">Roles favoritos</h2>
      <RolesGrid players={players} ver={ver} />

      <h2 className="sec" id="duos">Ranking de duos</h2>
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

      <h3 className="subsec">Mejor y peor compañero de cada jugador</h3>
      <Partners players={players} duos={data.duos} />

      <h2 className="sec" id="premios">Premios del grupo</h2>
      <Awards players={players} totalOf={totalOf} champById={champById} ver={ver} />

      <h2 className="sec" id="evolucion">Evolución de LP · {modeName}</h2>
      <LpChart players={players} mode={mode} />

      <h2 className="sec" id="horarios">¿Cuándo juega KBT?</h2>
      <Hours players={players} />

      <h2 className="sec" id="comparador">Comparador 1 vs 1</h2>
      <Compare players={players} mode={mode} duos={data.duos} totalOf={totalOf} champById={champById} />

      {data.seasons?.length > 0 && (
        <>
          <h2 className="sec" id="temporadas">Temporadas anteriores</h2>
          <Seasons seasons={data.seasons} />
        </>
      )}

      <h2 className="sec" id="kbt">La historia de KBT</h2>
      <section className="story">
        <div className={`story-hero ${vidOk ? 'kh' : ''}`}>
          <span className="kicker">Las Palmas de Gran Canaria</span>
          <h3>Dos equipos. Una sola bandera.</h3>
          <p className="lead">KBT es un equipo fundado por <b>Nikpau16</b> con la unión de dos antiguos equipos que jugaban a League of Legends de manera amateur en Las Palmas de Gran Canaria.</p>
          {vidOk && (
            <button type="button" className="kvid" onClick={() => setVidSrc('/kbt-historia.mp4')} aria-label="Ver el vídeo de cómo nació KBT">
              <video src="/kbt-historia.mp4#t=0.5" preload="metadata" muted playsInline onError={() => setVidOk(false)} />
              <i className="kvid-play" aria-hidden="true" />
              <b className="kvid-len">0:15</b>
              <span className="kvid-tx"><strong>Así nació KBT</strong><small>Con Nikpau16</small></span>
            </button>
          )}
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

      {members.length > 0 && (
        <>
          <h2 className="sec" id="integrantes">Conoce a nuestros integrantes</h2>
          <div className="mbrs">
            {members.map((m) => <MemberCard key={m.p.id} p={m.p} src={m.src} onPlay={setVidSrc} tag={tagOf(m.p)} />)}
          </div>
        </>
      )}

      <footer className="foot">
        <div className="foot-line" aria-hidden="true"><i /><b>◆</b><i /></div>
        <p className="foot-txt">Hecho por <strong>Rusito</strong> para el equipo <strong>KBT</strong></p>
        <div className="foot-line thin" aria-hidden="true"><i /><b>◆</b><i /></div>
      </footer>
      {showAdmin && (
        <div className="admin" id="admin">
          {!adminOk ? (
            <div className="row">
              <input type="password" placeholder="Contraseña de administrador" value={pw} onChange={(e) => setPw(e.target.value)} />
              <button onClick={login}>Entrar</button>
            </div>
          ) : <AdminPanel data={data} gid={gid} admin={admin} pw={pw} reloadTags={loadTags} reload={() => load(gid)} load={load} />}
        </div>
      )}
      {vidSrc && (
        <div className="kvmodal" role="dialog" aria-modal="true" aria-label="Vídeo" onClick={() => setVidSrc(null)}>
          <div className="kvbox" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="kvclose" onClick={() => setVidSrc(null)} aria-label="Cerrar vídeo" />
            <video key={vidSrc} src={vidSrc} controls autoPlay playsInline />
          </div>
        </div>
      )}
      {memberOpen && <MemberModal me={mem} tags={tags} onClose={() => setMemberOpen(false)} onChange={loadTags} />}
      {profile && players.find((m) => m.id === profile) && (
        <Profile main={players.find((m) => m.id === profile)} mode={mode} ver={ver} champById={champById} duos={data.duos} stat={stat} onClose={() => setProfile(null)} />
      )}
    </main>
    </>
  );
}

/* ---------- Etiquetas y acceso de miembros ---------- */
// Elige texto blanco o negro, el que más contraste dé sobre el color de fondo
function readable(hex) {
  const n = parseInt(String(hex).slice(1), 16);
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
  return L < 0.179 ? '#ffffff' : '#0b1220';
}
function PTag({ t }) {
  if (!t) return null;
  return <span className="ptag" style={{ background: t.c, color: readable(t.c) }}>{t.t}</span>;
}
const SWATCHES = ['#c8aa6e', '#19f0e0', '#ff4655', '#8b5cff', '#5ab0ff', '#7bd88f', '#ff9f43', '#ff6b9d', '#e8e8e8', '#27364a'];

function MemberModal({ me, tags, onClose, onChange }) {
  const [view, setView] = useState('login'); // login | first
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');
  const [text, setText] = useState('');
  const [color, setColor] = useState('#c8aa6e');
  useEffect(() => { if (me) { const m = tags[me.id]; setText(m?.t || ''); setColor(m?.c || '#c8aa6e'); } }, [me?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function call(body) {
    setBusy(true); setErr(''); setDone('');
    try {
      const r = await fetch('/api/member', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(d.error || 'Ha habido un error.'); return null; }
      return d;
    } catch { setErr('Sin conexión. Inténtalo de nuevo.'); return null; } finally { setBusy(false); }
  }
  const enter = async (e) => {
    e.preventDefault();
    const d = view === 'login' ? await call({ action: 'login', username: user, password: pass }) : await call({ action: 'claim', username: user, code, password: pass });
    if (d) { setPass(''); setCode(''); await onChange(); }
  };
  const saveTag = async () => { if (await call({ action: 'set_tag', text, color })) { await onChange(); setDone('Etiqueta guardada.'); } };
  const clearTag = async () => { if (await call({ action: 'clear_tag' })) { setText(''); await onChange(); setDone('Etiqueta quitada.'); } };
  const logout = async () => { await call({ action: 'logout' }); await onChange(); };

  return (
    <div className="kvmodal" role="dialog" aria-modal="true" aria-label="Acceso de miembros" onClick={onClose}>
      <div className="mbox" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="kvclose" onClick={onClose} aria-label="Cerrar" />
        {!me ? (
          <>
            <h3>Acceso de miembros</h3>
            <div className="mtabs" role="group" aria-label="Tipo de acceso">
              <button type="button" className={view === 'login' ? 'on' : ''} onClick={() => { setView('login'); setErr(''); }}>Entrar</button>
              <button type="button" className={view === 'first' ? 'on' : ''} onClick={() => { setView('first'); setErr(''); }}>Primera vez o restablecer</button>
            </div>
            <form className="mf" onSubmit={enter}>
              <label>Usuario<input type="text" value={user} onChange={(e) => setUser(e.target.value)} autoComplete="username" autoCapitalize="off" placeholder="Tu nombre en la web, por ejemplo Rusito" required /></label>
              {view === 'first' && <label>Código de acceso<input type="text" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="characters" placeholder="XXXX-XXXX" required /></label>}
              <label>{view === 'first' ? 'Contraseña nueva' : 'Contraseña'}<input type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete={view === 'first' ? 'new-password' : 'current-password'} minLength={view === 'first' ? 6 : undefined} required /></label>
              {view === 'first' && <small className="mnote">Pide tu código a Rusito. Vale una vez y caduca en 7 días. Mínimo 6 caracteres.</small>}
              {err && <div className="merr" role="alert">{err}</div>}
              <button type="submit" className="on" disabled={busy}>{busy ? 'Un momento…' : view === 'first' ? 'Guardar contraseña y entrar' : 'Entrar'}</button>
            </form>
          </>
        ) : (
          <>
            <h3>Hola, {nick(me.name)}</h3>
            <p>Tu etiqueta sale junto a tu nombre en la web. Máximo 6 caracteres.</p>
            <div className="mf">
              <div className="mprev"><b>{nick(me.name)}</b><PTag t={text.trim() ? { t: text.trim(), c: color } : null} /></div>
              <label>Texto<input type="text" value={text} onChange={(e) => setText(Array.from(e.target.value).slice(0, 6).join(''))} maxLength={12} placeholder="Ej. PRO, CAP, ADC…" /></label>
              <div className="mcol">
                <span>Color</span>
                <div className="msw">
                  {SWATCHES.map((c) => <button type="button" key={c} className={c === color ? 'on' : ''} style={{ background: c }} onClick={() => setColor(c)} aria-label={`Color ${c}`} />)}
                  <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Elegir otro color" />
                </div>
              </div>
              {err && <div className="merr" role="alert">{err}</div>}
              {done && <div className="mok" role="status">{done}</div>}
              <div className="mrow">
                <button type="button" className="on" onClick={saveTag} disabled={busy || !text.trim()}>Guardar etiqueta</button>
                <button type="button" onClick={clearTag} disabled={busy || !tags[me.id]}>Quitar</button>
              </div>
              <button type="button" className="mout" onClick={logout} disabled={busy}>Cerrar sesión</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function MemberAdmin({ pw, onTags }) {
  const [list, setList] = useState([]);
  const [sel, setSel] = useState('');
  const [msg, setMsg] = useState('');
  const [code, setCode] = useState(null);
  const call = async (body) => {
    const r = await fetch('/api/member', { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-password': pw }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setMsg(d.error || 'Error'); return null; }
    return d;
  };
  const load = async () => { const d = await call({ action: 'admin_status' }); if (d) setList(d.members); };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const who = list.find((m) => String(m.id) === String(sel));
  return (
    <>
      <h4 className="subsec" style={{ margin: '18px 0 8px' }}>Acceso de miembros</h4>
      <div className="row">
        <select value={sel} onChange={(e) => { setSel(e.target.value); setCode(null); setMsg(''); }} aria-label="Miembro">
          <option value="">Miembro…</option>
          {list.map((m) => <option key={m.id} value={m.id}>{nick(m.name)} · {m.hasPw ? 'con contraseña' : 'sin contraseña'}</option>)}
        </select>
        <button disabled={!sel} onClick={async () => { setMsg(''); const d = await call({ action: 'admin_code', player_id: Number(sel) }); if (d) { setCode(d.code); load(); } }}>Generar código de acceso</button>
        <button disabled={!sel || !who?.hasTag} onClick={async () => { if (await call({ action: 'clear_tag', player_id: Number(sel) })) { load(); onTags?.(); } }}>Quitar su etiqueta</button>
      </div>
      {code && who && <p className="dim" style={{ margin: 0 }}>Código para {nick(who.name)}: <b className="mcode">{code}</b>. Pásaselo; lo usa en «Primera vez o restablecer», vale una vez y caduca en 7 días. Si genera otro, el anterior deja de valer.</p>}
      {msg && <p className="dim" style={{ margin: 0 }}>{msg}</p>}
    </>
  );
}

function MemberCard({ p, src, onPlay, tag }) {
  const [ready, setReady] = useState(false);
  const [bad, setBad] = useState(false); // sin vídeo subido: se muestra la tarjeta sin botón de play
  const e = entry(p, 'RANKED_SOLO_5x5');
  const c = p.champs[0]?.name;
  const inner = (
    <>
      <span className="mbr-th">
        {c && <img src={`https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${c}_0.jpg`} alt="" loading="lazy" onError={hide} />}
        {!bad && <video src={`${src}#t=0.5`} preload="metadata" muted playsInline className={ready ? 'ok' : ''} onLoadedData={() => setReady(true)} onError={() => setBad(true)} />}
        {!bad && <i className="kvid-play" aria-hidden="true" />}
      </span>
      <span className="mbr-tx">
        <strong>{nick(p.name)}{tag}</strong>
        {e ? <span className="mbr-rk"><Emblem e={e} size={30} />{tierName(e)} · {e.leaguePoints} LP</span> : <span className="dim">Sin clasificar</span>}
        {c && <small>Más jugado: {c}</small>}
        {!bad && <em>Ver presentación</em>}
      </span>
    </>
  );
  return bad
    ? <article className="mbr">{inner}</article>
    : <button type="button" className="mbr" onClick={() => onPlay(src)} aria-label={`Ver el vídeo de ${nick(p.name)}`}>{inner}</button>;
}

function AdminPanel({ data, gid, admin, pw, reloadTags, reload, load }) {
  const [rid, setRid] = useState('');
  const [gname, setGname] = useState('');
  const [altOf, setAltOf] = useState('');
  const [altRid, setAltRid] = useState('');
  const [slabel, setSlabel] = useState('');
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
      <div className="row">
        <input placeholder="Nombre de la temporada (ej. Season 2026)" value={slabel} onChange={(e) => setSlabel(e.target.value)} />
        <button onClick={async () => { const r = await admin({ action: 'save_season', label: slabel }); if (r) { setSlabel(''); reload(); } }}>Guardar elos actuales como temporada</button>
      </div>
      <div className="row">
        {(data.seasons || []).map((t) => (
          <button key={t.label} onClick={async () => { if (confirm(`¿Borrar la temporada guardada "${t.label}"?`) && await admin({ action: 'delete_season', label: t.label })) reload(); }}>Borrar «{t.label}»</button>
        ))}
      </div>
      <MemberAdmin pw={pw} onTags={reloadTags} />
    </>
  );
}
