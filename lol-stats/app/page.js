'use client';
import { useCallback, useEffect, useState } from 'react';
import { queueName, eloValue, R5_QUEUE, QUEUE_ORDER } from '@/lib/queues';
import { TIER_COLOR, APEX, nick, pct, entry, tierName, iconUrl, hide, Emblem, Avatar, setAvatars, setTiers, avatarOf, avatarSrc, avatarBig, ago, kdaOf, short, Wr, heatStyle } from './ui';
import { LfgBar, ProfileLine, GoalBar, PTag, MaintenanceScreen } from './community';
import { COMMUNITY_CSS } from './community-css';
import { Distance, lpTotal, WeekRecap, TeamChamps, FormDots, LiveBadge, LiveBanner, Awards, LpChart, RolesGrid, Partners } from './extras';
import { PAGE_CSS } from './pagecss';
import { Defer, Lazy, part } from './lazy';
import { Empty } from './empty';
import { useDialog } from './a11y';

// Partes que no hacen falta para el primer pintado: se descargan solo cuando se van a ver
const Hours = part(() => import('./more'), 'Hours');
const Compare = part(() => import('./more'), 'Compare');
const Seasons = part(() => import('./more'), 'Seasons');
const Profile = part(() => import('./more'), 'Profile');
const DuoMap = part(() => import('./more'), 'DuoMap');
const Combos = part(() => import('./more'), 'Combos');
const SeasonSummary = part(() => import('./insights'), 'SeasonSummary');
const LpRace = part(() => import('./insights'), 'LpRace');
const IdealTeam = part(() => import('./insights'), 'IdealTeam');
const Trivia = part(() => import('./insights'), 'Trivia');
const Tilt = part(() => import('./insights'), 'Tilt');
const Monthly = part(() => import('./insights'), 'Monthly');
const ChampSheet = part(() => import('./insights'), 'ChampSheet');
// «Apps»: ventanas que se abren encima de la página desde el menú «Más». Para añadir otra, registrarla aquí.
// Enlace de invitación al Discord del grupo (si algún día cambia, se cambia aquí)
const DISCORD_URL = 'https://discord.gg/TvKdEQTkk7';
const DISCORD_PATH = 'M20.317 4.37a19.79 19.79 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.74 19.74 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 00.031.057 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028 14.09 14.09 0 001.226-1.994.076.076 0 00-.041-.106 13.1 13.1 0 01-1.872-.892.077.077 0 01-.008-.128 10.2 10.2 0 00.372-.292.074.074 0 01.077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 01.078.01c.12.098.246.198.373.292a.077.077 0 01-.006.127 12.3 12.3 0 01-1.873.892.077.077 0 00-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 00.084.028 19.84 19.84 0 006.002-3.03.077.077 0 00.032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z';
const MemberModal = part(() => import('./community-panels'), 'MemberModal');
const VotesPanel = part(() => import('./community-panels'), 'VotesPanel');
const ChallengesPanel = part(() => import('./community-panels'), 'ChallengesPanel');
const PredictionsPanel = part(() => import('./community-panels'), 'PredictionsPanel');
const FavStrip = part(() => import('./community-panels'), 'FavStrip');
const TeamGoals = part(() => import('./community-panels'), 'TeamGoals');
const HallOfFame = part(() => import('./community-panels'), 'HallOfFame');
const APPS = [{ id: 'ruleta', label: 'Ruleta', View: part(() => import('./roulette'), 'default') },
  { id: 'parches', label: 'Parches', View: part(() => import('./patches'), 'default') },
  { id: 'draft', label: 'Draft del grupo', View: part(() => import('./draft'), 'default') },
  { id: 'logros', label: 'Álbum de logros', View: part(() => import('./achievements'), 'default') },
  { id: 'buscador', label: 'Buscador', View: part(() => import('./codex'), 'default') },
  { id: 'calendario', label: 'Calendario', View: part(() => import('./calendar'), 'default') },
  { id: 'quejuego', label: '¿Qué juego hoy?', View: part(() => import('./pick'), 'default') },
  { id: 'builds', label: 'Builds y runas', View: part(() => import('./builds'), 'default') }];
const Story = part(() => import('./story'), 'Story');
const MembersGrid = part(() => import('./story'), 'MembersGrid');
const AdminPanel = part(() => import('./admin'), 'default');

// Tarjeta temporal «Prueba KBT Builds» junto al título. Para quitarla: poner false. Cada usuario puede cerrarla (se recuerda en su navegador).
const SHOW_APP_PROMO = true;
const PROMO_KEY = 'kbt-promo-builds';
function AppPromo() {
  const [show, setShow] = useState(false);
  useEffect(() => { try { setShow(localStorage.getItem(PROMO_KEY) !== '1'); } catch { setShow(true); } }, []);
  if (!show) return null;
  const close = () => { try { localStorage.setItem(PROMO_KEY, '1'); } catch {} setShow(false); };
  return (
    <aside className="promo" aria-label="Nueva aplicación KBT Builds">
      <button type="button" className="promo-x" onClick={close} aria-label="Cerrar aviso" title="No volver a mostrar">×</button>
      <span className="promo-tag">Nuevo</span>
      <b>Prueba KBT Builds, nuestra app para Windows</b>
      <p>Detecta tu selección de campeón y te pone runas, hechizos y objetos con un clic según los rivales. En partida se abre con Ctrl+X.</p>
      <a className="promo-btn" href="/api/app">Descargar gratis</a>
    </aside>
  );
}

const SECTIONS = [['ranking', 'Ranking'], ['winrates', 'Winrates'], ['maestrias', 'Maestrías'], ['campeones', 'Campeones'], ['roles', 'Roles'], ['duos', 'Duos'], ['combos', 'Combos'], ['ideal', 'Equipo ideal'], ['premios', 'Premios'], ['objetivos', 'Objetivos'], ['retos', 'Retos'], ['trivia', 'Trivia'], ['evolucion', 'Evolución'], ['carrera', 'Carrera'], ['mes', 'Mes a mes'], ['tilt', 'Rachas'], ['horarios', 'Horarios'], ['comparador', 'Comparar'], ['resumen', 'Resumen'], ['temporadas', 'Temporadas'], ['kbt', 'KBT'], ['integrantes', 'Integrantes']];
const WIDE_IDS = ['roles', 'objetivos']; // en pantallas muy anchas salen en la barra, no en «Más»
const MORE_IDS = ['roles', 'trivia', 'carrera', 'mes', 'tilt', 'horarios', 'resumen', 'temporadas', 'objetivos', 'retos', 'kbt', 'integrantes']; // en escritorio van dentro de «Más»
// Integrantes con vídeo de presentación: nombre (para buscar la cuenta) y archivo en /public
const MEMBERS = [[/monchitoo/i, '/integrante-monchitoo.mp4'], [/jerediaz03/i, '/integrante-jerediaz03.mp4'], [/dimo89/i, '/integrante-dimo89.mp4']];
const TV_IDS = ['top', 'semana', 'ranking', 'winrates', 'maestrias', 'campeones', 'roles', 'duos', 'combos', 'ideal', 'premios', 'objetivos', 'retos', 'trivia', 'evolucion', 'carrera', 'mes', 'tilt', 'horarios', 'comparador', 'resumen', 'kbt', 'integrantes'];

export default function Home() {
  const [data, setData] = useState(null);
  const [gid, setGid] = useState(null);
  const [ver, setVer] = useState('14.24.1');
  const [champById, setChampById] = useState({});
  const [now, setNow] = useState(Date.now());
  const [mode, setMode] = useState(420);
  const [champSel, setChampSel] = useState(null); // campeón abierto en la ficha
  const [appOpen, setAppOpen] = useState(null); // app abierta encima de la página (id de APPS)
  const [views, setViews] = useState({});
  const [active, setActive] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [duoQ, setDuoQ] = useState('all');
  const [duoSort, setDuoSort] = useState('games');
  const [duoView, setDuoView] = useState('list'); // list | map
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [pw, setPw] = useState('');
  const [adminOk, setAdminOk] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [live, setLive] = useState({});
  const [profile, setProfile] = useState(null);
  const openProfile = (id) => (comm.me ? setProfile(id) : setMemberOpen(true)); // las fichas solo las ven los miembros con sesión
  const [theme, setTheme] = useState('dark');
  const [themeReady, setThemeReady] = useState(false);
  const [tv, setTv] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [appsMenu, setAppsMenu] = useState(false);
  const [installEv, setInstallEv] = useState(null);
  const [standalone, setStandalone] = useState(false);
  const [installHint, setInstallHint] = useState(false);
  const [vidSrc, setVidSrc] = useState(null); // vídeo abierto en la ventana (null = cerrada)
  const [statsLocked, setStatsLocked] = useState(false); // /api/stats respondió que hace falta sesión
  const [comm, setComm] = useState({}); // datos de miembros: etiquetas, perfiles, dúo, votos y retos
  const tags = comm.tags || {};
  const mem = comm.me || null; // miembro con sesión iniciada
  const profs = comm.profiles || {};
  setAvatars(profs); // las burbujas de todas las secciones leen de aquí
  setTiers(data?.players); // y el marco de liga de cada burbuja
  const [memberOpen, setMemberOpen] = useState(false);
  const [memberTab, setMemberTab] = useState('');
  const [vidOk, setVidOk] = useState(true); // si el archivo no existe, la tarjeta se oculta sola
  useEffect(() => {
    try { setStandalone(window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true); } catch {}
    try { // PWA: manifest, color de barra y service worker (sin tocar layout.js)
      const add = (tag, attrs) => { const k = tag + (attrs.rel || attrs.name); if (document.head.querySelector(`[data-pwa="${k}"]`)) return; const el = document.createElement(tag); Object.entries(attrs).forEach(([a, v]) => el.setAttribute(a, v)); el.setAttribute('data-pwa', k); document.head.appendChild(el); };
      add('link', { rel: 'manifest', href: '/manifest.webmanifest' });
      add('link', { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' });
      add('meta', { name: 'theme-color', content: '#010a13' });
      add('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
      add('meta', { name: 'mobile-web-app-capable', content: 'yes' });
      add('meta', { name: 'apple-mobile-web-app-title', content: 'KBT' });
      add('meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' });
      if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
    } catch {}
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
    const saved = sessionStorage.getItem('adminpw');
    const r = await fetch(`/api/stats${g ? `?group=${g}` : ''}`, { cache: 'no-store', headers: saved ? { 'x-admin-password': saved } : {} });
    if (r.status === 401) { setStatsLocked(true); return null; }
    setStatsLocked(false);
    const d = await r.json();
    setData(d);
    if (d.group) setGid(d.group.id);
    return d;
  }, []);

  const loadTags = useCallback(async () => {
    try {
      const saved = sessionStorage.getItem('adminpw');
      const r = await fetch('/api/member', { cache: 'no-store', headers: saved ? { 'x-admin-password': saved } : {} });
      const d = await r.json(); if (!d.error) setComm(d);
    } catch { setComm((c) => (Object.keys(c).length ? c : { setup: false })); }
  }, []);

  useEffect(() => {
    load(null);
    loadTags();
    // Lista de campeones de Riot: se guarda en el navegador y solo se vuelve a descargar cuando sale un parche nuevo
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem('kbt-champs') || 'null'); } catch {}
    if (cached?.v && cached.map) { setVer(cached.v); setChampById(cached.map); }
    fetch('https://ddragon.leagueoflegends.com/api/versions.json').then((r) => r.json()).then((v) => {
      setVer(v[0]);
      if (cached?.v === v[0] && cached.map) return null;
      return fetch(`https://ddragon.leagueoflegends.com/cdn/${v[0]}/data/en_US/champion.json`).then((r) => r.json()).then((j) => {
        const map = Object.fromEntries(Object.values(j.data).map((c) => [Number(c.key), c.id]));
        setChampById(map);
        try { localStorage.setItem('kbt-champs', JSON.stringify({ v: v[0], map })); } catch {}
      });
    }).catch(() => {});
    // Con la pestaña oculta no se hace nada; al volver, se pone el reloj al día y se recarga lo que esté antiguo
    let lastSync = Date.now();
    const tick = setInterval(() => { if (!document.hidden) setNow(Date.now()); }, 60000);
    const poll = setInterval(() => { if (document.visibilityState === 'visible') { lastSync = Date.now(); loadTags(); } }, 120000);
    const onVis = () => {
      if (document.hidden) return;
      setNow(Date.now());
      if (Date.now() - lastSync > 120000) { lastSync = Date.now(); loadTags(); }
    };
    document.addEventListener('visibilitychange', onVis);
    const saved = sessionStorage.getItem('adminpw');
    if (saved) { setPw(saved); setAdminOk(true); }
    return () => { clearInterval(tick); clearInterval(poll); document.removeEventListener('visibilitychange', onVis); };
  }, [load, loadTags]);

  // Quién está en partida, desde la caché compartida del servidor
  const loadLive = useCallback(async () => {
    try { const saved = sessionStorage.getItem('adminpw'); const r = await fetch('/api/live', { cache: 'no-store', headers: saved ? { 'x-admin-password': saved } : {} }); const d = await r.json(); setLive(d.live || {}); } catch {}
  }, []);

  // Botón «Actualizar»: busca al momento partidas nuevas de todas las cuentas y quién está jugando,
  // y vuelve a cargar todo lo que sale de las partidas (KDA, winrate, clasificación…). Si no hay nada nuevo, lo dice.
  async function refresh() {
    setBusy(true); setMsg('Buscando partidas nuevas…');
    const nextTxt = (t) => {
      if (!t) return '';
      const m = Math.max(1, Math.round((t - Date.now()) / 60000));
      return ` Próxima actualización automática en ~${m} min.`;
    };
    const liveTxt = (lv) => {
      const n = lv ? Object.keys(lv).length : 0;
      return n ? ` ${n === 1 ? '1 jugador está' : `${n} jugadores están`} en partida ahora.` : '';
    };
    try {
      let fails = 0, waits = 0, added = 0;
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
        if (r && (r.status === 401 || r.status === 429 || r.status === 503)) {
          // Sin sesión no se busca en Riot, pero sí se recargan los datos guardados
          await Promise.all([load(gid), loadLive()]);
          setMsg(`${d.error || 'No autorizado.'} Datos recargados.`);
          break;
        }
        if (d.error) throw new Error(d.error);
        if (d.busy) {
          // Otra actualización (de otra persona o del cron) está en marcha: se espera a que termine
          if (++waits > 8) { await Promise.all([load(gid), loadLive()]); setMsg('Otra actualización sigue en marcha. Datos recargados; vuelve a pulsar en un momento.'); break; }
          setMsg('Otra actualización está en marcha, esperando…');
          await new Promise((res) => setTimeout(res, 5000));
          continue;
        }
        if (d.live) setLive(d.live);
        if (d.upToDate) {
          await Promise.all([load(gid), d.live ? null : loadLive()]);
          setMsg(`Todo actualizado: se comprobó ${ago(Date.now() - d.checkedAt)} y no hace falta repetir.${liveTxt(d.live)}${nextTxt(d.nextAuto)}`);
          break;
        }
        added += d.newGames || 0;
        await load(gid);
        if (!d.pending) {
          const head = added
            ? `Listo: ${added === 1 ? '1 partida nueva' : `${added} partidas nuevas`}. Clasificación, KDA y winrate al día.`
            : 'Todo actualizado: no hay partidas nuevas desde la última comprobación.';
          setMsg(`${head}${liveTxt(d.live)}${d.log?.length ? ` ${d.log.join(' · ')}` : ''}${nextTxt(d.nextAuto)}`);
          break;
        }
        setMsg(`Descargando partidas… quedan ${d.pending}`);
      }
    } catch (e) { setMsg(`Error: ${e.message}`); }
    setNow(Date.now());
    setBusy(false);
  }

  async function admin(body) {
    let r;
    try { r = await fetch('/api/admin', { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-password': pw }, body: JSON.stringify(body) }); } catch { setMsg('Sin conexión con el servidor.'); return false; }
    const d = await r.json().catch(() => null);
    if (!r.ok || !d) { setMsg(d?.error || `El servidor respondió con el error ${r.status}. Revisa en Vercel que el último despliegue esté en Ready y que app/api/admin/route.js sea el archivo nuevo.`); return false; }
    return d;
  }
  async function login() {
    if (await admin({ action: 'check' })) { setAdminOk(true); sessionStorage.setItem('adminpw', pw); setMsg(''); loadTags(); load(gid); }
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
        // Lejos de la cabecera se pausan las animaciones decorativas (el brillo del título, los puntos que laten): no se ven y no hay que gastar en ellas
        const away = window.scrollY > 700;
        if (away !== root.classList.contains('away')) root.classList.toggle('away', away);
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);

  // Quién está en partida (se comparte y se cachea en el servidor 2,5 min). Con la pestaña oculta no se pregunta.
  useEffect(() => {
    let stop = false, last = 0;
    const go = async () => {
      if (document.hidden) return;
      last = Date.now();
      try { const saved = sessionStorage.getItem('adminpw'); const r = await fetch('/api/live', { cache: 'no-store', headers: saved ? { 'x-admin-password': saved } : {} }); const d = await r.json(); if (!stop) setLive(d.live || {}); } catch {}
    };
    go();
    const t = setInterval(go, 180000);
    const onVis = () => { if (!document.hidden && Date.now() - last > 90000) go(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { stop = true; clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, []);

  // Fondo animado y raíles: se pausan cuando la pestaña no se ve (ahorra batería y procesador)
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => root.classList.toggle('bg-paused', document.hidden);
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => { document.removeEventListener('visibilitychange', sync); root.classList.remove('bg-paused'); };
  }, []);

  useEffect(() => {
    if (!moreOpen) return;
    const close = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !e.target.closest?.('.more.mm')) setMoreOpen(false); };
    document.addEventListener('click', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', close); };
  }, [moreOpen]);
  useEffect(() => {
    if (!appsMenu) return undefined;
    const close = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !e.target.closest?.('.more.am')) setAppsMenu(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [appsMenu]);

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

  const refreshAll = async (full) => { await loadTags(); if (full) await load(gid); };
  const lockedNow = (statsLocked || comm.locked) && !adminOk;
  if (!Object.keys(comm).length && (lockedNow || !data)) return <main><p className="dim">Cargando…</p></main>;
  if (comm.maintenance && !adminOk) return <><style>{COMMUNITY_CSS}</style><MaintenanceScreen pw={pw} setPw={setPw} onLogin={login} msg={msg} /></>;
  if (lockedNow) return (
    <>
      <style>{COMMUNITY_CSS}</style>
      <style>{PAGE_CSS}</style>
      <MaintenanceScreen kind="members" pw={pw} setPw={setPw} onLogin={login} onMember={() => setMemberOpen(true)} msg={msg} />
      {memberOpen && <Lazy h={0}><MemberModal me={null} tags={{}} champs={[]} players={[]} onClose={() => setMemberOpen(false)} onChange={refreshAll} /></Lazy>}
    </>
  );
  if (!data) return <main><p className="dim">Cargando…</p></main>;

  const players = data.players || [];
  const solo = (p) => entry(p, 'RANKED_SOLO_5x5');
  const flex = (p) => entry(p, 'RANKED_FLEX_SR');
  // Solo/Dúo y Flex: recuento oficial de Riot (igual que op.gg). Resto de modos: partidas descargadas.
  const r5 = (p) => entry(p, 'RANKED_PREMADE_5x5'); // Ranked 5s: cola de equipos de 5 con su propia clasificación
  const stat = (p, q) => {
    if (q === 420 || q === 440 || q === R5_QUEUE) {
      const e = q === 420 ? solo(p) : q === 440 ? flex(p) : r5(p);
      if (e) return { wins: e.wins, games: e.wins + e.losses };
    }
    return p.modes[q];
  };
  const totalMain = (p) => [420, 440, R5_QUEUE].reduce((a, q) => { const m = stat(p, q); if (m) { a.games += m.games; a.wins += m.wins; } return a; }, { games: 0, wins: 0 });
  const totalOf = (p) => { const t = totalMain(p); if (p.alt) { const u = totalMain(p.alt); t.games += u.games; t.wins += u.wins; } return t; }; // principal + secundaria juntas
  const viewOf = (sec, main) => views[`${sec}:${main.id}`] ?? (profs[main.id]?.d === 'alt' ? 'alt' : 'main');
  // Ranked 5s: cuenta que se muestra por jugador. La elegida; si no hay elección, la principal (o la secundaria si solo ella tiene rango o partidas)
  const hasR5Of = (x) => !!r5(x) || !!x.modes?.[R5_QUEUE];
  const hasR5 = players.some((m) => hasR5Of(m) || (m.alt && hasR5Of(m.alt)));
  const r5Acct = (sec, main) => {
    const v = views[`${sec}:${main.id}`] ?? (profs[main.id]?.d === 'alt' ? 'alt' : undefined);
    if (main.alt && v) return v === 'alt' ? main.alt : main;
    return !hasR5Of(main) && main.alt && hasR5Of(main.alt) ? main.alt : main;
  };
  const members = MEMBERS.map(([re, src]) => ({ p: players.find((x) => re.test(x.name)), src })).filter((m) => m.p);
  // Mejor LP total en Solo/Dúo entre cuenta principal y secundaria (para objetivos y retos)
  const curOf = (m) => { const v = [m, m.alt].filter(Boolean).map((x) => lpTotal(solo(x))).filter((x) => x != null); return v.length ? Math.max(...v) : null; };
  const champList = Object.values(champById).sort((a, b) => a.localeCompare(b));
  const modeEntry = (p) => (mode === 420 ? solo(p) : mode === R5_QUEUE ? r5(p) : flex(p));
  const rankE = (m) => modeEntry(mode === R5_QUEUE ? r5Acct('ranking', m) : m); // entrada con la que se ordena cada jugador
  const modeName = queueName(mode);
  const champsOf = (p) => p.champsQ?.[mode] || [];
  const ranking = [...players].sort((a, b) => eloValue(rankE(b)) - eloValue(rankE(a)));
  const top = ranking.filter((p) => rankE(p)).slice(0, 3);
  const podium = top.length === 3 ? [top[1], top[0], top[2]] : top;
  const byName = Object.fromEntries(players.map((p) => [p.name, p]));
  const queuesInUse = QUEUE_ORDER.filter((q) => players.some((p) => stat(p, q) || (p.alt && stat(p.alt, q))));
  // Dúos: cada cuenta (principal o secundaria) cuenta para su jugador. Los modos salen de los que tengan partidas, Ranked 5s incluido.
  const memberOf = {};
  for (const m of players) { memberOf[m.name] = m.name; if (m.alt) memberOf[m.alt.name] = m.name; }
  const duoQueues = Object.keys(data.duos || {}).filter((k) => k !== 'all').map(Number).sort((a, b) => a - b);
  const duoAll = (() => {
    const t = {};
    for (const d of data.duos?.[duoQ] || []) {
      const a = memberOf[d.a], b = memberOf[d.b];
      if (!a || !b || a === b) continue;
      const [x, y] = a < b ? [a, b] : [b, a];
      const e = (t[`${x}|${y}`] ||= { a: x, b: y, games: 0, wins: 0 });
      e.games += d.games; e.wins += d.wins;
    }
    return Object.values(t);
  })();
  const duoMin = duoQ === 'all' ? 5 : 3;
  const duosByGames = [...duoAll].sort((a, b) => b.games - a.games || pct(b.wins, b.games) - pct(a.wins, a.games)).slice(0, 15);
  const duosByWr = duoAll.filter((d) => d.games >= duoMin).sort((a, b) => pct(b.wins, b.games) - pct(a.wins, a.games) || b.games - a.games).slice(0, 15);
  const champOf = (n) => byName[n]?.champs?.[0]?.name;
  // Cuentas secundarias: cada sección recuerda por separado qué cuenta se está viendo
  const pick = (sec, main) => (main.alt && viewOf(sec, main) === 'alt' ? main.alt : main);
  const acct = (sec, main) => (mode === R5_QUEUE ? r5Acct(sec, main) : pick(sec, main)); // cuenta mostrada, con el criterio de Ranked 5s cuando toca
  const acc = (p, main) => (p !== main ? <small className="acc">{p.name}</small> : null);
  const altSwitch = (sec, main, shownAlt) => {
    if (!main.alt) return null;
    const on = shownAlt ?? viewOf(sec, main) === 'alt';
    const set = (v) => setViews((o) => ({ ...o, [`${sec}:${main.id}`]: v }));
    return (
      <span className="altsw" role="group" aria-label="Cuenta a mostrar">
        <button type="button" className={!on ? 'on' : ''} aria-pressed={!on} onClick={() => set('main')} title={main.name}>Principal</button>
        <button type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => set('alt')} title={main.alt.name}>Secundaria</button>
      </span>
    );
  };
  const duoBlock = (list) => {
    const [first, ...others] = list;
    if (!first) return <Empty title="Aún no hay duos con partidas suficientes" hint={duoSort === 'wr' ? `Para entrar en el ranking de winrate, una pareja necesita al menos ${duoMin} partidas juntos.` : 'Los duos aparecen en cuanto dos miembros juegan partidas juntos.'} />;
    return (
      <>
        <div className="duo-top">
          <span className="pair">
            <Avatar champ={champOf(first.a)} pid={byName[first.a]?.id} ver={ver} size={84} color={colorOf(first.a)} />
            <Avatar champ={champOf(first.b)} pid={byName[first.b]?.id} ver={ver} size={84} color={colorOf(first.b)} />
          </span>
          <div>
            <h3>{nick(first.a)} + {nick(first.b)}</h3>
            <span className="dim">{duoSort === 'games' ? 'El dúo que más ha jugado junto' : 'El dúo con mejor winrate'} · {first.wins}V {first.games - first.wins}D</span>
          </div>
          <div className="big">{pct(first.wins, first.games)}%<small>{first.games} partidas</small></div>
        </div>
        {others.length > 0 && (
          <div className="wrap">
            {others.map((d, i) => (
              <div className="duo" key={d.a + d.b}>
                <span className="pos">{i + 2}</span>
                <span className="pair">
                  <Avatar champ={champOf(d.a)} pid={byName[d.a]?.id} ver={ver} size={38} color={colorOf(d.a)} />
                  <Avatar champ={champOf(d.b)} pid={byName[d.b]?.id} ver={ver} size={38} color={colorOf(d.b)} />
                </span>
                <span className="who">{nick(d.a)} <span className="dim">+</span> {nick(d.b)}</span>
                <span className="dim">{d.games} partidas · {d.wins}V {d.games - d.wins}D</span>
                <Wr wins={d.wins} games={d.games} />
              </div>
            ))}
          </div>
        )}
      </>
    );
  };
  const tagOf = (main) => <PTag t={tags[main.id]} />;
  // Récords con fecha (calculados en el servidor) + el total de partidas de la temporada
  const liveRecords = (() => {
    const out = [...(data.records || [])];
    const gm = players.map((p) => ({ p, v: totalOf(p).games })).sort((a, b) => b.v - a.v)[0];
    if (gm && gm.v > 0) out.push({ key: 'games', icon: '🎮', title: 'Más partidas clasificatorias', id: gm.p.id, value: `${gm.v} partidas`, note: 'Esta temporada' });
    return out;
  })();
  const colorOf = (n) => { const e = byName[n] && solo(byName[n]); return e ? TIER_COLOR[e.tier] : undefined; };

  const sortVal = (p, k) => {
    const a = p;
    if (k === 'solo') return eloValue(solo(a));
    if (k === 'flex') return eloValue(flex(a));
    if (k === 'r5') return eloValue(r5(a));
    if (k === 'games') return (stat(a, mode) || { games: 0 }).games;
    if (k === 'wr') { const m = stat(a, mode); return m && m.games ? m.wins / m.games : -1; }
    if (k === 'kda') return a.games ? (a.k + a.a) / Math.max(a.d, 1) : -1;
    return 0;
  };
  const tableRows = sort ? [...ranking].sort((x, y) => (sortVal(acct('ranking', y), sort.k) - sortVal(acct('ranking', x), sort.k)) * (sort.dir === 'asc' ? -1 : 1)) : ranking;
  const toggleSort = (k) => setSort((o) => (!o || o.k !== k ? { k, dir: 'desc' } : o.dir === 'desc' ? { k, dir: 'asc' } : null));
  const SortTh = ({ k, children, num }) => (
    <th className={num ? 'num' : ''} aria-sort={sort?.k === k ? (sort.dir === 'desc' ? 'descending' : 'ascending') : 'none'}>
      <button className="thsort" onClick={() => toggleSort(k)} title="Ordenar">{children}<i>{sort?.k === k ? (sort.dir === 'desc' ? '▼' : '▲') : '↕'}</i></button>
    </th>
  );
  const liveOf = (m) => live[m.id] || (m.alt && live[m.alt.id]) || null;
  async function doShare() { setMsg('Generando imagen…'); const r = await import('./share').then((m) => m.shareImage(podium.length === 3 ? [top[0], top[1], top[2]] : top, modeName, ranking, modeEntry)).catch(() => null); setMsg(r === 'downloaded' ? 'Imagen del podio descargada.' : r === 'shared' ? '' : 'No se pudo crear la imagen.'); }

  const founder = players.find((p) => /nikpau16/i.test(p.name));
  const totalRanked = players.reduce((a, p) => a + (stat(p, 420)?.games || 0) + (stat(p, 440)?.games || 0) + (stat(p, R5_QUEUE)?.games || 0), 0);
  const bestSolo = [...players].filter((p) => solo(p)).sort((a, b) => eloValue(solo(b)) - eloValue(solo(a)))[0];

  return (
    <>
      <div className="aurora" aria-hidden="true">
        <i className="grid" />
        {Array.from({ length: 16 }, (_, i) => <b key={i} className={`pt p${i % 4}`} style={{ left: `${(i * 37 + 8) % 100}%`, animationDelay: `${-(i * 2.7) % 22}s`, animationDuration: `${18 + (i % 5) * 4}s` }} />)}
        {[0, 1, 2].map((i) => <u key={i} className={`rune r${i}`} />)}
      </div>
      <style>{COMMUNITY_CSS}</style>
      <style>{PAGE_CSS}</style>
      <div className="rails" aria-hidden="true">
        <div className="rail l"><i className="fill" /><b className="gem" /></div>
        <div className="rail r"><i className="fill" /><b className="gem" /></div>
      </div>
      <a className="skip" href="#top">Saltar al contenido</a>
      <nav className={`nav ${scrolled ? 'solid' : ''}`} aria-label="Secciones">
        <i className="progress" aria-hidden="true" />
        <a className="brand" href="#top">KBT</a>
        <div className="links">
          {SECTIONS.filter(([id]) => (id !== 'temporadas' || data.seasons?.length) && (id !== 'integrantes' || members.length) && (id !== 'retos' || comm.challenges?.ok) && (id !== 'objetivos' || data.goals?.items?.length)).map(([id, label]) => <a key={id} href={`#${id}`} aria-current={active === id ? 'location' : undefined} className={`${active === id ? 'cur' : ''} ${MORE_IDS.includes(id) ? 'extra' : ''} ${WIDE_IDS.includes(id) ? 'wide' : ''}`}>{label}</a>)}
          {APPS.map((a) => <a key={a.id} href={`#${a.id}`} className="extra" onClick={(e) => { e.preventDefault(); setAppOpen(a.id); }}>{a.label}</a>)}
          <a href="#admin" className="extra" onClick={(e) => { e.preventDefault(); openAdmin(); }}>Gestionar</a>
        </div>
        <div className="more mm">
          <button className={`morebtn ${MORE_IDS.includes(active) ? 'cur' : ''}`} onClick={() => { setAppsMenu(false); setMoreOpen(!moreOpen); }} aria-expanded={moreOpen} aria-haspopup="true">Más <i>▾</i></button>
          {moreOpen && (
            <div className="moremenu" role="menu">
              {SECTIONS.filter(([id]) => MORE_IDS.includes(id) && (id !== 'temporadas' || data.seasons?.length) && (id !== 'integrantes' || members.length) && (id !== 'retos' || comm.challenges?.ok) && (id !== 'objetivos' || data.goals?.items?.length)).map(([id, label]) => <a key={id} href={`#${id}`} role="menuitem" aria-current={active === id ? 'location' : undefined} className={`${active === id ? 'cur' : ''} ${WIDE_IDS.includes(id) ? 'wide' : ''}`} onClick={() => setMoreOpen(false)}>{label}</a>)}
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
        <div className="more am">
          <button className={`morebtn ${appOpen ? 'cur' : ''}`} onClick={() => { setMoreOpen(false); setAppsMenu(!appsMenu); }} aria-expanded={appsMenu} aria-haspopup="true">Apps <i>▾</i></button>
          {appsMenu && (
            <div className="moremenu" role="menu">
              {APPS.map((a) => <button key={a.id} type="button" role="menuitem" className="appbtn" onClick={() => { setAppsMenu(false); setAppOpen(a.id); }}>{a.label}</button>)}
            </div>
          )}
        </div>
        <div className="seg" role="group" aria-label="Modo de clasificación">
          {[[420, 'Solo/Dúo'], [440, 'Flex'], ...(hasR5 ? [[R5_QUEUE, 'Ranked 5s']] : [])].map(([q, n]) => (
            <button key={q} type="button" className={mode === q ? 'on' : ''} aria-pressed={mode === q} onClick={() => setMode(q)}>{n}</button>
          ))}
        </div>
        <div className="tools">
          <a className="ico-btn dcbtn" href={DISCORD_URL} target="_blank" rel="noopener noreferrer" title="Discord de KBT" aria-label="Discord de KBT (se abre en una pestaña nueva)"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={DISCORD_PATH} /></svg></a>
          <button className="ico-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'} aria-label="Cambiar tema">{theme === 'dark' ? '☀' : '☾'}</button>
          <button className={`ico-btn mebtn ${mem ? 'on' : ''}`} onClick={() => setMemberOpen(true)} title={mem ? `Sesión iniciada: ${nick(mem.name)}` : 'Acceso de miembros'} aria-label="Acceso de miembros"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></svg></button>
          <button className={`ico-btn tvbtn ${tv ? 'on' : ''}`} onClick={toggleTv} title="Modo TV: pantalla completa que recorre las secciones" aria-label="Modo TV">▣</button>
        </div>
        <button className={`cta ${busy ? 'busy' : ''}`} onClick={refresh} disabled={busy} aria-label={busy ? 'Actualizando datos' : 'Actualizar datos'}><span className="lbl">{busy ? 'Actualizando…' : 'Actualizar'}</span><span className="ric" aria-hidden="true">⟳</span></button>
      </nav>
    <main id="top" tabIndex={-1}>
      <header className="top">
        <div>
          <h1 className="mark">KBT</h1>
          <p className="tagline">Estadísticas de League of Legends · Season desde el {new Date(data.seasonStart).toLocaleDateString('es-ES')} · EUW</p>
          {data.lastRefresh && <p className="fresh"><span className="dot" />Datos actualizados {ago(now - data.lastRefresh)}</p>}
        </div>
        {SHOW_APP_PROMO && <><div className="spacer" /><AppPromo /></>}
      </header>

      {data.groups.length > 1 && (
        <div className="tabs">
          {data.groups.map((g) => (
            <button key={g.id} className={g.id === gid ? 'on' : ''} onClick={() => load(g.id)}>{g.name}</button>
          ))}
        </div>
      )}
      {msg && <div className="notice" role="status" aria-live="polite">{msg}</div>}
      {data.pending > 0 && !busy && <div className="notice">Quedan {data.pending} partidas por descargar. Pulsa «Actualizar datos» para continuar.</div>}
      {data.unresolved?.length > 0 && <div className="notice">Cuentas sin vincular: {data.unresolved.join(', ')}. Revisa que el Riot ID esté bien escrito.</div>}

      {comm.maintenance && <div className="mnt-bar" role="status"><b>🔒 La web está cerrada al público.</b><span className="dim">Solo la ves tú como administrador.</span><button type="button" className="mini" onClick={openAdmin}>Gestionar</button></div>}
      <LiveBanner live={live} players={players} champById={champById} />
      {mem && <Lazy h={0}><FavStrip favs={comm.myFavs} players={players} stats={comm.stats} curOf={curOf} ver={ver} tagOf={tagOf} onEdit={() => { setMemberTab('favoritos'); setMemberOpen(true); }} /></Lazy>}
      <LfgBar lfg={comm.lfg} players={players} me={mem} now={now} onChange={loadTags} />
      <span id="ranking" className="anchor" />
      <p className="podium-cap">Podio · {modeName} {podium.length > 0 && <button className="mini" onClick={doShare}>Compartir imagen</button>}</p>
      {podium.length === 0 && <div className="notice">Nadie del grupo tiene rango en {modeName} todavía.</div>}
      {podium.length > 0 && (
        <section className={`podium ${podium.length < 3 ? 'few' : ''}`} aria-label={`Podio de la clasificación ${modeName}`}>
          {podium.map((main) => {
            const p = acct('podio', main);
            const place = ranking.indexOf(main) + 1;
            const e = modeEntry(p);
            const ms = stat(p, mode) || { games: 0, wins: 0 };
            const c = (champsOf(p)[0] || p.champs[0])?.name;
            return (
              <article key={main.id} className={`pod ${place === 1 ? 'first' : ''}`} style={{ '--d': `${place === 1 ? 0.25 : place === 2 ? 0 : 0.12}s` }}>
                {(() => { const a = avatarOf(main.id); const up = a.startsWith('u:'); const cc = a.startsWith('c:') ? a.slice(2) : c; return (up || cc) && <img className={`art ${up ? 'artup' : ''}`} src={up ? (avatarBig(main.id) || avatarSrc(a, ver)) : `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${cc}_0.jpg`} alt="" onError={hide} />; })()}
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
      <WeekRecap players={players} mode={mode} pick={acct} altSw={altSwitch} />

      <h2 className="sec" id="clasificacion">Clasificación</h2>
      <div className="wrap"><table className="rank">
        <thead><tr><th></th><th>Jugador</th><SortTh k="solo">Solo/Dúo</SortTh><SortTh k="flex">Flex</SortTh>{hasR5 && <SortTh k="r5">Ranked 5s</SortTh>}<th title={`Distancia en ${modeName}`}>Distancia</th><th>Forma</th><SortTh k="games" num>Partidas</SortTh><SortTh k="wr" num>Winrate</SortTh><SortTh k="kda" num>KDA</SortTh></tr></thead>
        <tbody>
          {tableRows.map((main, i) => {
            const p = acct('ranking', main);
            const eloPos = ranking.indexOf(main);
            const aboveM = eloPos > 0 ? ranking[eloPos - 1] : null;
            const s = solo(p), f = flex(p), r = r5(p);
            const lead = mode === R5_QUEUE ? r : s; // el color del avatar sigue al modo elegido
            return (
              <tr key={main.id}>
                <td className="pos">{sort ? i + 1 : eloPos + 1}</td>
                <td className="c-who"><span className="who"><Avatar champ={p.champs[0]?.name} pid={main.id} ver={ver} size={36} color={lead && TIER_COLOR[lead.tier]} /><span className="wbox"><span className="wline"><button className="plink" title={mem ? `Ver ficha de ${nick(main.name)}` : 'Entra como miembro para ver la ficha'} onClick={() => openProfile(main.id)}>{nick(p.name)}</button>{tagOf(main)}</span>{main.alt && <span className="wsub">{altSwitch('ranking', main, mode === R5_QUEUE ? p !== main : undefined)}{acc(p, main)}</span>}</span></span>{liveOf(main) && <div className="rank-live"><LiveBadge info={liveOf(main)} champById={champById} /></div>}</td>
                {[s, f, ...(hasR5 ? [r] : [])].map((e, k) => (
                  <td key={k} className={['c-solo', 'c-flex', 'c-r5'][k]} data-l={['Solo/Dúo', 'Flex', 'Ranked 5s'][k]}>
                    {e ? <span className="eloc"><Emblem e={e} size={34} /><span className="t">{tierName(e)}<small>{e.leaguePoints} LP · {e.wins}V {e.losses}D</small></span></span> : <span className="dim">Sin clasificar</span>}
                  </td>
                ))}
                <td className="c-dist"><Distance e={modeEntry(p)} above={aboveM ? modeEntry(acct('ranking', aboveM)) : null} aboveName={aboveM ? nick(aboveM.name) : ''} /></td>
                <td className="c-form"><FormDots p={p} /></td>
                <td className="num c-g" data-l="Partidas">{(stat(p, mode) || { games: 0 }).games}</td>
                <td className="num c-wr" data-l="Winrate"><Wr wins={(stat(p, mode) || { wins: 0 }).wins} games={(stat(p, mode) || { games: 0 }).games} /></td>
                <td className="num kdacell c-kda" data-l="KDA">{p.games ? kdaOf(p.k, p.d, p.a) : <span className="dim">–</span>}</td>
              </tr>
            );
          })}
          {!players.length && <tr><td colSpan={hasR5 ? 10 : 9} className="dim">Este grupo no tiene jugadores todavía.</td></tr>}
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
                const m = stat(q === R5_QUEUE ? r5Acct('winrates', main) : p, q);
                return <td key={q} className="heat" style={m ? heatStyle(m.wins, m.games) : {}}>{m ? <>{pct(m.wins, m.games)}% <small>({m.games})</small></> : <span className="dim">–</span>}</td>;
              })}
            </tr>
          ); })}
        </tbody>
      </table></div>


      <h2 className="sec" id="maestrias">Maestrías</h2>
      <div className="cards">
        {players.map((main) => { const p = pick('maestrias', main); return (
          <article className="card mastery" key={main.id}>
            <h3 title={p.name}>{nick(p.name)}{tagOf(main)}{acc(p, main)}{/nikpau16/i.test(main.name) && <span className="badge">Fundador</span>}</h3>
            <div className="mrow">
              {main.alt && <span className="altsw-mst">{altSwitch('maestrias', main)}</span>}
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
        {players.map((main) => { const p = acct('campeones', main); return (
          <article className="card" key={main.id}>
            <div className="banner">
              {champsOf(p)[0] && <img src={`https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${champsOf(p)[0].name}_0.jpg`} alt="" loading="lazy" onError={hide} />}
              <h3 title={p.name}>{nick(p.name)}{tagOf(main)}{acc(p, main)}</h3>
              <span className="altsw-ban">{altSwitch('campeones', main)}</span>
            </div>
            {champsOf(p).length === 0 && <Empty wrap={false} title={`Sin partidas en ${modeName}`} hint="Aparecerán cuando se descarguen sus partidas." />}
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
      <TeamChamps list={data.teamChamps?.[mode]} ver={ver} modeName={modeName} onPick={setChampSel} />

      <h2 className="sec" id="roles">Roles favoritos</h2>
      <RolesGrid players={players} ver={ver} pick={pick} altSw={altSwitch} />

      <h2 className="sec" id="duos">Ranking de duos</h2>
      <div className="row" style={{ marginBottom: 16 }}>
        <select value={duoQ} onChange={(e) => setDuoQ(e.target.value)} aria-label="Modo de juego">
          <option value="all">Todos los modos</option>
          {duoQueues.map((q) => <option key={q} value={q}>{queueName(q)}</option>)}
        </select>
        <span className="altsw duoview" role="group" aria-label="Vista de los duos">
          <button type="button" className={duoView === 'list' ? 'on' : ''} aria-pressed={duoView === 'list'} onClick={() => setDuoView('list')}>Lista</button>
          <button type="button" className={duoView === 'map' ? 'on' : ''} aria-pressed={duoView === 'map'} onClick={() => setDuoView('map')}>Mapa</button>
        </span>
        {duoView === 'list' && <button type="button" className={duoSort === 'games' ? 'on' : ''} aria-pressed={duoSort === 'games'} onClick={() => setDuoSort('games')}>Más partidas juntos</button>}
        {duoView === 'list' && <button type="button" className={duoSort === 'wr' ? 'on' : ''} aria-pressed={duoSort === 'wr'} onClick={() => setDuoSort('wr')}>Mejor winrate (mín. {duoMin} partidas)</button>}
      </div>
      {duoView === 'map'
        ? <Lazy h={320}><DuoMap players={players} duos={duoAll} min={2} modeLabel={duoQ === 'all' ? 'todos los modos' : queueName(Number(duoQ))} /></Lazy>
        : duoBlock(duoSort === 'games' ? duosByGames : duosByWr)}

      <h3 className="subsec">Mejor y peor compañero de cada jugador</h3>
      <Partners players={players} duos={data.duos} pick={pick} altSw={altSwitch} memberOf={memberOf} />

      <h2 className="sec" id="combos">Mejores combos de campeones</h2>
      <Defer h={420}><Combos combos={data.combos} ver={ver} /></Defer>

      <h2 className="sec" id="ideal">Equipo ideal · Flex y Ranked 5s</h2>
      <Defer h={420}><IdealTeam players={players} ins={data.insights} ver={ver} /></Defer>

      <h2 className="sec" id="premios">Premios del grupo</h2>
      <p className="cm-note">En los premios cuentan la cuenta principal y la secundaria de cada jugador juntas.</p>
      <Awards players={players} totalOf={totalOf} champById={champById} ver={ver} />
      <Defer h={320}><VotesPanel votes={comm.votes} players={players} me={mem} onChange={loadTags} onLogin={() => setMemberOpen(true)} /></Defer>
      <Defer h={260}><HallOfFame hof={comm.hof} extra={liveRecords} players={players} ver={ver} /></Defer>

      {data.goals?.items?.length > 0 && (
        <>
          <h2 className="sec" id="objetivos">Objetivos del equipo</h2>
          <Defer h={200}><TeamGoals goals={data.goals} /></Defer>
        </>
      )}

      {comm.challenges?.ok && (
        <>
          <h2 className="sec" id="retos">Retos del grupo</h2>
          <Defer h={360}><ChallengesPanel ch={comm.challenges} preds={comm.preds} players={players} me={mem} curOf={curOf} ver={ver} now={now} onChange={loadTags} onLogin={() => setMemberOpen(true)} /></Defer>
          <Defer h={260}><PredictionsPanel preds={comm.preds} players={players} me={mem} now={now} onChange={loadTags} onLogin={() => setMemberOpen(true)} /></Defer>
        </>
      )}

      <h2 className="sec" id="trivia">Trivia de la semana</h2>
      <Defer h={420}><Trivia players={players} ins={data.insights} /></Defer>

      <h2 className="sec" id="evolucion">Evolución de LP · {modeName}</h2>
      <LpChart players={players} mode={mode} />

      <h2 className="sec" id="carrera">Carrera de LP · {modeName}</h2>
      <Defer h={460}><LpRace players={players} mode={mode} /></Defer>

      <h2 className="sec" id="mes">Mes a mes · {modeName}</h2>
      <Defer h={320}><Monthly players={players} ins={data.insights} mode={mode} /></Defer>

      <h2 className="sec" id="tilt">Rachas y tilt</h2>
      <Defer h={380}><Tilt players={players} ins={data.insights} /></Defer>

      <h2 className="sec" id="horarios">¿Cuándo juega KBT?</h2>
      <Defer h={470}><Hours players={players} /></Defer>

      <h2 className="sec" id="comparador">Comparador 1 vs 1</h2>
      <Defer h={520}><Compare players={players} mode={mode} duos={data.duos} totalOf={totalMain} champById={champById} pick={acct} altSw={altSwitch} /></Defer>

      <h2 className="sec" id="resumen">Resumen de la season</h2>
      <Defer h={260}><SeasonSummary players={players} duos={data.duos} ver={ver} /></Defer>

      {data.seasons?.length > 0 && (
        <>
          <h2 className="sec" id="temporadas">Temporadas anteriores</h2>
          <Defer h={220}><Seasons seasons={data.seasons} /></Defer>
        </>
      )}

      <h2 className="sec" id="kbt">La historia de KBT</h2>
      <Defer h={900}><Story players={players} ver={ver} founder={founder} totalRanked={totalRanked} bestSolo={bestSolo} vidOk={vidOk} setVidOk={setVidOk} setVidSrc={setVidSrc} /></Defer>

      {members.length > 0 && (
        <>
          <h2 className="sec" id="integrantes">Conoce a nuestros integrantes</h2>
          <Defer h={260}><MembersGrid members={members} onPlay={setVidSrc} tagOf={tagOf} profs={profs} curOf={curOf} ver={ver} /></Defer>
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
          ) : <Lazy h={260}><AdminPanel data={data} gid={gid} admin={admin} pw={pw} maint={!!comm.maintenance} membersOnly={comm.membersOnly !== false} challenges={comm.challenges} reloadTags={loadTags} reload={() => load(gid)} load={load} /></Lazy>}
        </div>
      )}
      {APPS.map((a) => appOpen === a.id && <Lazy key={a.id} h={0}><a.View ver={ver} players={players} ins={data.insights} duos={data.duos} champById={champById} me={mem?.id} onClose={() => setAppOpen(null)} /></Lazy>)}
      {champSel && <Lazy h={0}><ChampSheet name={champSel} board={data.insights?.champBoard} players={players} ver={ver} onClose={() => setChampSel(null)} /></Lazy>}
      {vidSrc && <VideoModal src={vidSrc} onClose={() => setVidSrc(null)} />}
      {memberOpen && <Lazy h={0}><MemberModal me={mem} ver={ver} tags={tags} prof={mem ? profs[mem.id] : null} champs={champList} players={players} myFavs={comm.myFavs} startTab={memberTab} onClose={() => { setMemberOpen(false); setMemberTab(''); }} onChange={refreshAll} /></Lazy>}
      {profile && players.find((m) => m.id === profile) && (
        <Lazy h={0}><Profile main={players.find((m) => m.id === profile)} mode={mode} ver={ver} champById={champById} duos={data.duos} stat={stat} onClose={() => setProfile(null)} memberOf={memberOf} defAlt={profs[profile]?.d === 'alt'}
          extra={<><ProfileLine prof={profs[profile]} ver={ver} /><GoalBar goal={profs[profile]?.g} cur={curOf(players.find((m) => m.id === profile))} /></>} /></Lazy>
      )}
    </main>
    </>
  );
}

function VideoModal({ src, onClose }) {
  const ref = useDialog();
  return (
    <div className="kvmodal" role="dialog" aria-modal="true" aria-label="Vídeo" onClick={onClose}>
      <div className="kvbox" ref={ref} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="kvclose" onClick={onClose} aria-label="Cerrar vídeo" />
        <video key={src} src={src} controls autoPlay playsInline />
      </div>
    </div>
  );
}
