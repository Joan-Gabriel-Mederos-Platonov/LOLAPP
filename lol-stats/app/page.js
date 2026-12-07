'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { queueName, eloValue, ALLOWED_QUEUES } from '@/lib/queues';
import { TIER_COLOR, APEX, nick, pct, entry, tierName, iconUrl, hide, Emblem, Avatar, ago, kdaOf, short, CountUp, Wr, heatStyle } from './ui';
import { MemberModal, MemberAdmin, LfgBar, VotesPanel, ChallengesPanel, ProfileLine, GoalBar, PTag, FavStrip, PredictionsPanel, HallOfFame, TeamGoals, MaintenanceSwitch, MaintenanceScreen, COMMUNITY_CSS } from './community';
import { Distance, lpTotal, WeekRecap, TeamChamps, FormDots, LiveBadge, LiveBanner, Awards, LpChart, Hours, RolesGrid, Partners, Compare, Seasons, Profile, shareImage } from './extras';

const PAGE_CSS = `
/* Celda de jugador: nombre y etiqueta arriba, botón de cuenta debajo (así la fila no se alarga al ver la secundaria) */
.c-who .wbox{display:flex;flex-direction:column;align-items:flex-start;gap:5px;min-width:0}
.c-who .wline{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.c-who .wsub{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.who .wsub .altsw{margin-left:0}
/* Roles y Objetivos suben a la barra cuando caben */
@media (min-width:1480px){.nav .links a.wide{display:inline-block}.nav .links a{padding:8px 6px}.moremenu a.wide{display:none}}
/* La barra superior sigue el mismo ancho que el contenido */
@media (min-width:1400px){.nav{padding-inline:max(24px,calc((100vw - 1480px)/2 + 28px))}}
@media (min-width:1700px){.nav{padding-inline:max(24px,calc((100vw - 1600px)/2 + 28px))}}
/* Clasificación con más aire cuando hay sitio */
@media (min-width:1400px){
  .rank th,.rank td{padding:13px 12px}
  .rank .pos{width:44px}
  .rank .wr i{width:56px}
  .rank .form{gap:4px}.rank .form i{width:9px;height:9px}
  .rank .dist{font-size:.9rem}
}
/* Texto largo en dos columnas para no dejar medio bloque vacío */
@media (min-width:1100px){.about{max-width:none;columns:2;column-gap:56px}.about p{break-inside:avoid}}
/* En pantallas anchas la página se extiende por los dos lados a la vez */
@media (min-width:1400px){main#top{max-width:1480px}}
@media (min-width:1700px){main#top{max-width:1600px}}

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
.kvmodal .mbox{position:relative;width:min(400px,94vw);max-height:92vh;overflow:auto;padding:24px 22px 22px;background:#06101f;color:#e8dcc4;border:1px solid rgba(200,170,110,.55);box-shadow:0 20px 60px rgba(0,0,0,.6)}
.kvmodal .mbox h3{margin:0 40px 6px 0;font-size:22px;line-height:1.15}
.kvmodal .mbox p{margin:0 0 14px;font-size:13px;opacity:.75}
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
.mfrow{display:flex;gap:8px}
.mfrow button{flex:1}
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
`;

const SECTIONS = [['ranking', 'Ranking'], ['winrates', 'Winrates'], ['ranked5s', 'Ranked 5s'], ['maestrias', 'Maestrías'], ['campeones', 'Campeones'], ['roles', 'Roles'], ['duos', 'Duos'], ['premios', 'Premios'], ['objetivos', 'Objetivos'], ['retos', 'Retos'], ['evolucion', 'Evolución'], ['horarios', 'Horarios'], ['comparador', 'Comparar'], ['temporadas', 'Temporadas'], ['kbt', 'KBT'], ['integrantes', 'Integrantes']];
const WIDE_IDS = ['roles', 'objetivos']; // en pantallas muy anchas salen en la barra, no en «Más»
const MORE_IDS = ['roles', 'horarios', 'temporadas', 'objetivos', 'retos', 'kbt', 'integrantes']; // en escritorio van dentro de «Más»
// Integrantes con vídeo de presentación: nombre (para buscar la cuenta) y archivo en /public
const MEMBERS = [[/monchitoo/i, '/integrante-monchitoo.mp4'], [/jerediaz03/i, '/integrante-jerediaz03.mp4'], [/dimo89/i, '/integrante-dimo89.mp4']];
const TV_IDS = ['top', 'semana', 'ranking', 'winrates', 'ranked5s', 'maestrias', 'campeones', 'roles', 'duos', 'premios', 'objetivos', 'retos', 'evolucion', 'horarios', 'comparador', 'kbt', 'integrantes'];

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
  const openProfile = (id) => (comm.me ? setProfile(id) : setMemberOpen(true)); // las fichas solo las ven los miembros con sesión
  const [theme, setTheme] = useState('dark');
  const [themeReady, setThemeReady] = useState(false);
  const [tv, setTv] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [installEv, setInstallEv] = useState(null);
  const [standalone, setStandalone] = useState(false);
  const [installHint, setInstallHint] = useState(false);
  const [vidSrc, setVidSrc] = useState(null); // vídeo abierto en la ventana (null = cerrada)
  const [statsLocked, setStatsLocked] = useState(false); // /api/stats respondió que hace falta sesión
  const [comm, setComm] = useState({}); // datos de miembros: etiquetas, perfiles, dúo, votos y retos
  const tags = comm.tags || {};
  const mem = comm.me || null; // miembro con sesión iniciada
  const profs = comm.profiles || {};
  const [memberOpen, setMemberOpen] = useState(false);
  const [memberTab, setMemberTab] = useState('');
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
    fetch('https://ddragon.leagueoflegends.com/api/versions.json').then((r) => r.json()).then((v) => { setVer(v[0]); return fetch(`https://ddragon.leagueoflegends.com/cdn/${v[0]}/data/en_US/champion.json`); })
      .then((r) => r.json()).then((j) => setChampById(Object.fromEntries(Object.values(j.data).map((c) => [Number(c.key), c.id])))).catch(() => {});
    const tick = setInterval(() => setNow(Date.now()), 30000);
    const poll = setInterval(() => { if (document.visibilityState === 'visible') loadTags(); }, 120000);
    const saved = sessionStorage.getItem('adminpw');
    if (saved) { setPw(saved); setAdminOk(true); }
    return () => { clearInterval(tick); clearInterval(poll); };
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
        if (r && (r.status === 401 || r.status === 429)) { setMsg(d.error || 'No autorizado.'); break; }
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
      try { const saved = sessionStorage.getItem('adminpw'); const r = await fetch('/api/live', { cache: 'no-store', headers: saved ? { 'x-admin-password': saved } : {} }); const d = await r.json(); if (!stop) setLive(d.live || {}); } catch {}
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

  const refreshAll = async (full) => { await loadTags(); if (full) await load(gid); };
  const lockedNow = (statsLocked || comm.locked) && !adminOk;
  if (!Object.keys(comm).length && (lockedNow || !data)) return <main><p className="dim">Cargando…</p></main>;
  if (comm.maintenance && !adminOk) return <><style>{COMMUNITY_CSS}</style><MaintenanceScreen pw={pw} setPw={setPw} onLogin={login} msg={msg} /></>;
  if (lockedNow) return (
    <>
      <style>{COMMUNITY_CSS}</style>
      <style>{PAGE_CSS}</style>
      <MaintenanceScreen kind="members" pw={pw} setPw={setPw} onLogin={login} onMember={() => setMemberOpen(true)} msg={msg} />
      {memberOpen && <MemberModal me={null} tags={{}} champs={[]} players={[]} onClose={() => setMemberOpen(false)} onChange={refreshAll} />}
    </>
  );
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
  const totalMain = (p) => ALLOWED_QUEUES.reduce((a, q) => { const m = stat(p, q); if (m) { a.games += m.games; a.wins += m.wins; } return a; }, { games: 0, wins: 0 });
  const totalOf = (p) => { const t = totalMain(p); if (p.alt) { const u = totalMain(p.alt); t.games += u.games; t.wins += u.wins; } return t; }; // principal + secundaria juntas
  // Ranked 5s: cola experimental de equipos de 5 (en Riot es RANKED_PREMADE_5x5). Tiene su propia clasificación.
  const r5 = (p) => entry(p, 'RANKED_PREMADE_5x5');
  // Cuenta que se muestra en Ranked 5s: la elegida; si no hay elección, la principal (o la secundaria si solo ella tiene rango)
  const viewOf = (sec, main) => views[`${sec}:${main.id}`] ?? (profs[main.id]?.d === 'alt' ? 'alt' : 'main');
  const r5Pick = (main) => {
    const v = views[`ranked5s:${main.id}`] ?? (profs[main.id]?.d === 'alt' ? 'alt' : undefined);
    if (main.alt && v) return v === 'alt' ? main.alt : main;
    return !r5(main) && main.alt && r5(main.alt) ? main.alt : main;
  };
  const r5List = players
    .filter((m) => r5(m) || (m.alt && r5(m.alt)))
    .map((main) => { const p = r5Pick(main); return { main, p, e: r5(p) }; })
    .sort((a, b) => (lpTotal(b.e) ?? -1) - (lpTotal(a.e) ?? -1));
  const members = MEMBERS.map(([re, src]) => ({ p: players.find((x) => re.test(x.name)), src })).filter((m) => m.p);
  // Mejor LP total en Solo/Dúo entre cuenta principal y secundaria (para objetivos y retos)
  const curOf = (m) => { const v = [m, m.alt].filter(Boolean).map((x) => lpTotal(solo(x))).filter((x) => x != null); return v.length ? Math.max(...v) : null; };
  const champList = Object.values(champById).sort((a, b) => a.localeCompare(b));
  const modeEntry = (p) => (mode === 420 ? solo(p) : flex(p));
  const modeName = queueName(mode);
  const champsOf = (p) => p.champsQ?.[mode] || [];
  const ranking = [...players].sort((a, b) => eloValue(modeEntry(b)) - eloValue(modeEntry(a)));
  const top = ranking.filter((p) => modeEntry(p)).slice(0, 3);
  const podium = top.length === 3 ? [top[1], top[0], top[2]] : top;
  const byName = Object.fromEntries(players.map((p) => [p.name, p]));
  const queuesInUse = ALLOWED_QUEUES.filter((q) => players.some((p) => stat(p, q)));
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
  const acc = (p, main) => (p !== main ? <small className="acc">{p.name}</small> : null);
  const altSwitch = (sec, main, shownAlt) => {
    if (!main.alt) return null;
    const on = shownAlt ?? viewOf(sec, main) === 'alt';
    const set = (v) => setViews((o) => ({ ...o, [`${sec}:${main.id}`]: v }));
    return (
      <span className="altsw" role="group" aria-label="Cuenta a mostrar">
        <button className={!on ? 'on' : ''} onClick={() => set('main')} title={main.name}>Principal</button>
        <button className={on ? 'on' : ''} onClick={() => set('alt')} title={main.alt.name}>Secundaria</button>
      </span>
    );
  };
  const duoBlock = (list) => {
    const [first, ...others] = list;
    if (!first) return <div className="wrap"><div className="empty">Aún no hay duos con partidas suficientes.</div></div>;
    return (
      <>
        <div className="duo-top">
          <span className="pair">
            <Avatar champ={champOf(first.a)} ver={ver} size={84} color={colorOf(first.a)} />
            <Avatar champ={champOf(first.b)} ver={ver} size={84} color={colorOf(first.b)} />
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
      <style>{COMMUNITY_CSS}</style>
      <style>{PAGE_CSS}</style>
      <div className="rails" aria-hidden="true">
        <div className="rail l"><i className="fill" /><b className="gem" /></div>
        <div className="rail r"><i className="fill" /><b className="gem" /></div>
      </div>
      <nav className={`nav ${scrolled ? 'solid' : ''}`} aria-label="Secciones">
        <i className="progress" aria-hidden="true" />
        <a className="brand" href="#top">KBT</a>
        <div className="links">
          {SECTIONS.filter(([id]) => (id !== 'temporadas' || data.seasons?.length) && (id !== 'ranked5s' || r5List.length) && (id !== 'integrantes' || members.length) && (id !== 'retos' || comm.challenges?.ok) && (id !== 'objetivos' || data.goals?.items?.length)).map(([id, label]) => <a key={id} href={`#${id}`} className={`${active === id ? 'cur' : ''} ${MORE_IDS.includes(id) ? 'extra' : ''} ${WIDE_IDS.includes(id) ? 'wide' : ''}`}>{label}</a>)}
          <a href="#admin" className="extra" onClick={(e) => { e.preventDefault(); openAdmin(); }}>Gestionar</a>
        </div>
        <div className="more">
          <button className={`morebtn ${MORE_IDS.includes(active) ? 'cur' : ''}`} onClick={() => setMoreOpen(!moreOpen)} aria-expanded={moreOpen} aria-haspopup="true">Más <i>▾</i></button>
          {moreOpen && (
            <div className="moremenu" role="menu">
              {SECTIONS.filter(([id]) => MORE_IDS.includes(id) && (id !== 'temporadas' || data.seasons?.length) && (id !== 'ranked5s' || r5List.length) && (id !== 'integrantes' || members.length) && (id !== 'retos' || comm.challenges?.ok) && (id !== 'objetivos' || data.goals?.items?.length)).map(([id, label]) => <a key={id} href={`#${id}`} role="menuitem" className={`${active === id ? 'cur' : ''} ${WIDE_IDS.includes(id) ? 'wide' : ''}`} onClick={() => setMoreOpen(false)}>{label}</a>)}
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

      {comm.maintenance && <div className="mnt-bar" role="status"><b>🔒 La web está cerrada al público.</b><span className="dim">Solo la ves tú como administrador.</span><button type="button" className="mini" onClick={openAdmin}>Gestionar</button></div>}
      <LiveBanner live={live} players={players} champById={champById} />
      {mem && <FavStrip favs={comm.myFavs} players={players} stats={comm.stats} curOf={curOf} ver={ver} tagOf={tagOf} onEdit={() => { setMemberTab('favoritos'); setMemberOpen(true); }} />}
      <LfgBar lfg={comm.lfg} players={players} me={mem} now={now} onChange={loadTags} />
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
      <WeekRecap players={players} mode={mode} pick={pick} altSw={altSwitch} />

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
                <td className="c-who"><span className="who"><Avatar champ={p.champs[0]?.name} ver={ver} size={36} color={s && TIER_COLOR[s.tier]} /><span className="wbox"><span className="wline"><button className="plink" title={mem ? `Ver ficha de ${nick(main.name)}` : 'Entra como miembro para ver la ficha'} onClick={() => openProfile(main.id)}>{nick(p.name)}</button>{tagOf(main)}</span>{main.alt && <span className="wsub">{altSwitch('ranking', main)}{acc(p, main)}</span>}</span></span>{liveOf(main) && <div className="rank-live"><LiveBadge info={liveOf(main)} champById={champById} /></div>}</td>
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
                    <td className="c-who"><span className="who"><Avatar champ={p.champs[0]?.name} ver={ver} size={36} color={e && TIER_COLOR[e.tier]} /><span className="wbox"><span className="wline"><button className="plink" title={mem ? `Ver ficha de ${nick(main.name)}` : 'Entra como miembro para ver la ficha'} onClick={() => openProfile(main.id)}>{nick(p.name)}</button>{tagOf(main)}</span>{main.alt && <span className="wsub">{altSwitch('ranked5s', main, p !== main)}{acc(p, main)}</span>}</span></span></td>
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
      <RolesGrid players={players} ver={ver} pick={pick} altSw={altSwitch} />

      <h2 className="sec" id="duos">Ranking de duos</h2>
      <div className="row" style={{ marginBottom: 16 }}>
        <select value={duoQ} onChange={(e) => setDuoQ(e.target.value)} aria-label="Modo de juego">
          <option value="all">Todos los modos</option>
          {duoQueues.map((q) => <option key={q} value={q}>{queueName(q)}</option>)}
        </select>
        <button className={duoSort === 'games' ? 'on' : ''} onClick={() => setDuoSort('games')}>Más partidas juntos</button>
        <button className={duoSort === 'wr' ? 'on' : ''} onClick={() => setDuoSort('wr')}>Mejor winrate (mín. {duoMin} partidas)</button>
      </div>
      {duoBlock(duoSort === 'games' ? duosByGames : duosByWr)}

      <h3 className="subsec">Mejor y peor compañero de cada jugador</h3>
      <Partners players={players} duos={data.duos} pick={pick} altSw={altSwitch} memberOf={memberOf} />

      <h2 className="sec" id="premios">Premios del grupo</h2>
      <p className="cm-note">En los premios cuentan la cuenta principal y la secundaria de cada jugador juntas.</p>
      <Awards players={players} totalOf={totalOf} champById={champById} ver={ver} />
      <VotesPanel votes={comm.votes} players={players} me={mem} onChange={loadTags} onLogin={() => setMemberOpen(true)} />
      <HallOfFame hof={comm.hof} extra={liveRecords} players={players} ver={ver} />

      {data.goals?.items?.length > 0 && (
        <>
          <h2 className="sec" id="objetivos">Objetivos del equipo</h2>
          <TeamGoals goals={data.goals} />
        </>
      )}

      {comm.challenges?.ok && (
        <>
          <h2 className="sec" id="retos">Retos del grupo</h2>
          <ChallengesPanel ch={comm.challenges} preds={comm.preds} players={players} me={mem} curOf={curOf} ver={ver} now={now} onChange={loadTags} onLogin={() => setMemberOpen(true)} />
          <PredictionsPanel preds={comm.preds} players={players} me={mem} now={now} onChange={loadTags} onLogin={() => setMemberOpen(true)} />
        </>
      )}

      <h2 className="sec" id="evolucion">Evolución de LP · {modeName}</h2>
      <LpChart players={players} mode={mode} />

      <h2 className="sec" id="horarios">¿Cuándo juega KBT?</h2>
      <Hours players={players} />

      <h2 className="sec" id="comparador">Comparador 1 vs 1</h2>
      <Compare players={players} mode={mode} duos={data.duos} totalOf={totalMain} champById={champById} pick={pick} altSw={altSwitch} />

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
            {members.map((m) => <MemberCard key={m.p.id} p={m.p} src={m.src} onPlay={setVidSrc} tag={tagOf(m.p)} prof={profs[m.p.id]} cur={curOf(m.p)} ver={ver} />)}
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
          ) : <AdminPanel data={data} gid={gid} admin={admin} pw={pw} maint={!!comm.maintenance} membersOnly={comm.membersOnly !== false} challenges={comm.challenges} reloadTags={loadTags} reload={() => load(gid)} load={load} />}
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
      {memberOpen && <MemberModal me={mem} tags={tags} prof={mem ? profs[mem.id] : null} champs={champList} players={players} myFavs={comm.myFavs} startTab={memberTab} onClose={() => { setMemberOpen(false); setMemberTab(''); }} onChange={refreshAll} />}
      {profile && players.find((m) => m.id === profile) && (
        <Profile main={players.find((m) => m.id === profile)} mode={mode} ver={ver} champById={champById} duos={data.duos} stat={stat} onClose={() => setProfile(null)} memberOf={memberOf} defAlt={profs[profile]?.d === 'alt'}
          extra={<><ProfileLine prof={profs[profile]} ver={ver} /><GoalBar goal={profs[profile]?.g} cur={curOf(players.find((m) => m.id === profile))} /></>} />
      )}
    </main>
    </>
  );
}

function MemberCard({ p, src, onPlay, tag, prof, cur, ver }) {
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
        {c && !prof?.c && <small>Más jugado: {c}</small>}
        <ProfileLine prof={prof} ver={ver} />
        <GoalBar goal={prof?.g} cur={cur} />
        {!bad && <em>Ver presentación</em>}
      </span>
    </>
  );
  return bad
    ? <article className="mbr">{inner}</article>
    : <button type="button" className="mbr" onClick={() => onPlay(src)} aria-label={`Ver el vídeo de ${nick(p.name)}`}>{inner}</button>;
}

const ADM_TABS = [['estado', 'Estado'], ['jugadores', 'Jugadores'], ['grupos', 'Grupos y temporadas'], ['miembros', 'Miembros'], ['avisos', 'Avisos y copias']];

function AdminPanel({ data, gid, admin, pw, maint, membersOnly, challenges, reloadTags, reload, load }) {
  const [tab, setTab] = useState('estado');
  const [rid, setRid] = useState('');
  const [gname, setGname] = useState('');
  const [altOf, setAltOf] = useState('');
  const [altRid, setAltRid] = useState('');
  const [slabel, setSlabel] = useState('');
  const groupName = data.groups?.find((g) => g.id === (gid || data.group))?.name || '';
  const alts = data.players.filter((p) => p.alt).length;
  const when = data.lastRefresh ? new Date(data.lastRefresh).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '–';
  return (
    <>
      <div className="adm-head">
        <div><h3>Panel de administración</h3><p className="dim">{groupName ? `Grupo activo: ${groupName}` : 'Gestión del grupo'}</p></div>
        <div className="adm-chips">
          <span className={`adm-chip ${maint ? 'bad' : 'ok'}`}>{maint ? 'Web cerrada' : 'Web abierta'}</span>
          <span className="adm-chip">{membersOnly ? 'Datos solo para miembros' : 'Datos públicos'}</span>
        </div>
      </div>
      <div className="adm-tabs" role="tablist" aria-label="Secciones de administración">
        {ADM_TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
      </div>

      {tab === 'estado' && (
        <>
          <div className="adm-kpis">
            <div><b>{data.players.length}</b><span>Jugadores en el grupo</span></div>
            <div><b>{alts}</b><span>Cuentas secundarias</span></div>
            <div><b>{data.groups?.length || 0}</b><span>Grupos</span></div>
            <div><b>{data.seasons?.length || 0}</b><span>Temporadas guardadas</span></div>
            <div><b>{challenges?.open?.length || 0}</b><span>Retos abiertos</span></div>
            <div><b>{data.pending || 0}</b><span>Partidas en cola</span></div>
            <div><b>{data.unresolved?.length || 0}</b><span>Cuentas sin vincular</span></div>
            <div><b style={{ fontSize: '1.15rem' }}>{when}</b><span>Última actualización</span></div>
          </div>
          <section className="adm-card">
            <MaintenanceSwitch pw={pw} on={maint} membersOnly={membersOnly} onChange={reloadTags} />
          </section>
        </>
      )}

      {tab === 'jugadores' && (
        <div className="adm-grid">
          <section className="adm-card">
            <h4>Añadir jugador</h4>
            <p className="dim adm-help">Después pulsa «Actualizar» en la barra superior para vincular la cuenta y descargar sus partidas.</p>
            <div className="row">
              <input placeholder="Nombre#TAG" value={rid} onChange={(e) => setRid(e.target.value)} />
              <button type="button" onClick={async () => { if (await admin({ action: 'add_player', group_id: gid, riot_id: rid })) { setRid(''); reload(); } }}>Añadir al grupo</button>
            </div>
          </section>
          <section className="adm-card">
            <h4>Añadir cuenta secundaria</h4>
            <p className="dim adm-help">Elige al jugador y escribe la cuenta. Cuenta para sus premios, récords y objetivos.</p>
            <div className="row">
              <select value={altOf} onChange={(e) => setAltOf(e.target.value)} aria-label="Cuenta principal">
                <option value="">Secundaria de…</option>
                {data.players.filter((p) => !p.alt).map((p) => <option key={p.id} value={p.id}>{nick(p.name)}</option>)}
              </select>
              <input placeholder="Nombre#TAG" value={altRid} onChange={(e) => setAltRid(e.target.value)} />
              <button type="button" onClick={async () => { if (await admin({ action: 'add_alt', parent_id: Number(altOf), riot_id: altRid })) { setAltRid(''); setAltOf(''); reload(); } }}>Añadir</button>
            </div>
          </section>
          <section className="adm-card wide">
            <h4>Jugadores de este grupo</h4>
            <div className="adm-list">
              {data.players.map((p) => (
                <div className="adm-row" key={p.id}>
                  <span><b>{nick(p.name)}</b>{p.alt && <small className="dim">Secundaria: {p.alt.name}</small>}</span>
                  <span className="row">
                    {p.alt && <button type="button" onClick={async () => { if (confirm(`¿Quitar la secundaria ${p.alt.name} de ${p.name}?`) && await admin({ action: 'remove_alt', id: p.alt.id })) reload(); }}>Quitar secundaria</button>}
                    <button type="button" className="adm-danger" onClick={async () => { if (confirm(`¿Quitar a ${p.name} de este grupo?`) && await admin({ action: 'remove_player', group_id: gid, player_id: p.id })) reload(); }}>Quitar del grupo</button>
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'grupos' && (
        <div className="adm-grid">
          <section className="adm-card">
            <h4>Grupos</h4>
            <p className="dim adm-help">Crea un grupo nuevo o borra el actual. Los jugadores y las partidas guardadas no se pierden.</p>
            <div className="row">
              <input placeholder="Nombre del nuevo grupo" value={gname} onChange={(e) => setGname(e.target.value)} />
              <button type="button" onClick={async () => { const d = await admin({ action: 'add_group', name: gname }); if (d) { setGname(''); load(d.id); } }}>Crear grupo</button>
            </div>
            <div className="row">
              <button type="button" className="adm-danger" onClick={async () => { if (confirm('¿Borrar este grupo? Los jugadores y partidas guardadas no se pierden.') && await admin({ action: 'delete_group', id: gid })) load(null); }}>Borrar este grupo</button>
            </div>
          </section>
          <section className="adm-card">
            <h4>Temporadas</h4>
            <p className="dim adm-help">Guarda una foto de los elos actuales para compararla más adelante.</p>
            <div className="row">
              <input placeholder="Ej. Season 2026" value={slabel} onChange={(e) => setSlabel(e.target.value)} />
              <button type="button" onClick={async () => { const r = await admin({ action: 'save_season', label: slabel }); if (r) { setSlabel(''); reload(); } }}>Guardar temporada</button>
            </div>
            {(data.seasons || []).length > 0 && (
              <div className="adm-list">
                {data.seasons.map((t) => (
                  <div className="adm-row" key={t.label}>
                    <span>{t.label}</span>
                    <button type="button" className="adm-danger" onClick={async () => { if (confirm(`¿Borrar la temporada guardada "${t.label}"?`) && await admin({ action: 'delete_season', label: t.label })) reload(); }}>Borrar</button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'miembros' && <MemberAdmin part="access" pw={pw} onTags={reloadTags} challenges={challenges} players={data.players} />}
      {tab === 'avisos' && <MemberAdmin part="tools" pw={pw} onTags={reloadTags} challenges={challenges} players={data.players} />}
    </>
  );
}
