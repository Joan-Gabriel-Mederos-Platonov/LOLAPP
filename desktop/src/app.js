// KBT Builds: interfaz de la app de escritorio.
// Cada 2 s mira si hay partida en directo o selección de campeón, pide la recomendación a la web KBT Stats
// y permite aplicar runas, hechizos y set de objetos en el cliente del LoL.
const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const IMG = 'https://ddragon.leagueoflegends.com/cdn';
const ROLE = { top: 'TOP', jungle: 'JUNGLE', middle: 'MIDDLE', bottom: 'BOTTOM', utility: 'UTILITY', TOP: 'TOP', JUNGLE: 'JUNGLE', MIDDLE: 'MIDDLE', BOTTOM: 'BOTTOM', UTILITY: 'UTILITY' };
const ROLE_ES = { TOP: 'Top', JUNGLE: 'Jungla', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Support' };
const FLASH = 4;

const S = {
  token: localStorage.getItem('kbt-token') || '',
  me: localStorage.getItem('kbt-me') || '',
  auto: localStorage.getItem('kbt-auto') === '1',
  dd: null,            // { ver, byKey: {103: {id, name}}, byId: {ahri: {...}}, items: {id: {n, t}} }
  rec: null, dict: null, recKey: '', recBusy: false, recErr: '',
  mode: 'off', session: null, game: null,
  champKey: 0, role: '', applied: '', lastRole: {},
  html: '',
  phase: '', queueId: 0, puuid: '', meAt: 0,
  info: {},            // puuid -> { t, rk: queueMap de clasificatorias, h: resumen de sus últimas partidas }
  gamePlayers: {},     // en partida: campeón -> { puuid, name }
  gameKey: '', exclusive: false,
  pool: null, poolKey: '', poolBusy: false, mastery: null, masteryAt: 0,
  home: null, homeAt: 0, homeBusy: false, showLast: false,
  r5q: JSON.parse(localStorage.getItem('kbt-r5q') || '[]'), // número(s) de cola de Ranked 5s (lo dice la web)
  riotId: { name: '', tag: '' },                            // tu Riot ID (para encontrarte en KBT Stats)
  aram: false,         // partida en el Abismo de los Lamentos (ARAM normal o personalizada)
};
// ¿Es ARAM? (mapa 12 o modo ARAM, también en partidas personalizadas)
const isAram = (gs) => gs?.map?.id === 12 || gs?.map?.gameMode === 'ARAM' || gs?.gameData?.queue?.gameMode === 'ARAM' || gs?.gameData?.queue?.mapId === 12;

// ---------- Utilidades ----------
const lcu = (method, path, body) => invoke('lcu', { method, path, body: body ?? null });
const kbt = (method, path, body) => invoke('kbt', { method, path, body: body ?? null, token: S.token || null });
function toast(msg, bad) {
  const t = document.createElement('div');
  t.className = `toast ${bad ? 'bad' : ''}`;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}
function setStatus(mode, text) {
  S.mode = mode;
  const p = $('status');
  p.className = `pill ${mode === 'game' ? 'game' : mode === 'off' ? 'off' : 'on'}`;
  p.textContent = text;
}

// ---------- Datos de Riot (Data Dragon), guardados hasta que sale un parche nuevo ----------
async function loadDD() {
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem('kbt-dd') || 'null'); } catch {}
  try {
    const [ver] = await invoke('ddragon', { path: '/api/versions.json' });
    if (cached?.ver === ver) return (S.dd = cached);
    const [ch, it] = await Promise.all([
      invoke('ddragon', { path: `/cdn/${ver}/data/en_US/champion.json` }),
      invoke('ddragon', { path: `/cdn/${ver}/data/es_ES/item.json` }),
    ]);
    const byKey = {}, byId = {};
    for (const c of Object.values(ch.data)) { const x = { id: c.id, name: c.name, key: Number(c.key) }; byKey[c.key] = x; byId[c.id.toLowerCase()] = x; }
    const items = {};
    for (const [id, d] of Object.entries(it.data)) items[id] = { n: d.name, t: d.tags || [], g: d.gold?.total || 0, done: !(d.into || []).length };
    S.dd = { ver, byKey, byId, items };
    try { localStorage.setItem('kbt-dd', JSON.stringify(S.dd)); } catch {}
  } catch (e) {
    if (cached) S.dd = cached;
    else toast('No se pudieron cargar los datos de Riot. Reintentando…', true);
  }
  return S.dd;
}
const champImg = (id) => `${IMG}/${S.dd?.ver}/img/champion/${id}.png`;
const itemImg = (id) => `${IMG}/${S.dd?.ver}/img/item/${id}.png`;
const itemName = (id) => S.dict?.i?.[id] || S.dd?.items?.[id]?.n || `Objeto ${id}`;
const idFromRaw = (raw) => String(raw || '').replace(/^game_character_displayname_/, '');

// ---------- Sesión ----------
function showLogin(msg) {
  $('login').hidden = false; $('app').hidden = true;
  $('loginMsg').textContent = msg || '';
}
function showApp() {
  $('login').hidden = true; $('app').hidden = false;
  $('who').textContent = S.me || '';
  $('auto').checked = S.auto;
}
$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button');
  btn.disabled = true; $('loginMsg').textContent = '';
  try {
    const r = await invoke('kbt', { method: 'POST', path: '/api/member', body: { action: 'login', username: $('user').value.trim(), password: $('pass').value, app: true }, token: null });
    if (!r?.token) throw new Error('La web no devolvió la sesión. ¿Está actualizada?');
    S.token = r.token; S.me = r.me?.name || $('user').value.trim();
    localStorage.setItem('kbt-token', S.token); localStorage.setItem('kbt-me', S.me);
    $('pass').value = '';
    showApp(); S.recKey = ''; tick(); loadLearn();
  } catch (err) {
    $('loginMsg').textContent = String(err?.message || err).replace(/^401: /, '');
  } finally { btn.disabled = false; }
});
$('logout').addEventListener('click', () => {
  S.token = ''; S.me = ''; localStorage.removeItem('kbt-token'); localStorage.removeItem('kbt-me');
  showLogin();
});
$('auto').addEventListener('change', (e) => { S.auto = e.target.checked; localStorage.setItem('kbt-auto', S.auto ? '1' : '0'); });
$('hide').addEventListener('click', () => invoke('hide_window'));

// ---------- Recomendación ----------
async function getRec(champId, role, foes) {
  const key = `${champId}|${role}|${foes.join(',')}|${S.aram ? 'aram' : ''}`;
  if (key === S.recKey || !S.token) return;
  if (S.recErr && Date.now() < (S.recRetry || 0)) return; // tras un error se espera un poco antes de volver a preguntar
  S.recKey = key; S.recBusy = true; S.recErr = '';
  render();
  try {
    const qs = new URLSearchParams({ champ: champId, role: S.aram ? '' : role || '', vs: foes.join(','), ...(S.aram ? { mode: 'aram' } : {}) });
    const r = await kbt('GET', `/api/recommend?${qs}`);
    if (S.recKey !== key) return; // ya cambió la selección
    if (!r?.ok) throw new Error(r?.error || 'Sin recomendación');
    S.rec = r.rec; S.dict = r.dict;
    showLearn(r.rec);
  } catch (e) {
    const m = String(e?.message || e);
    if (m.startsWith('401')) {
      // Antes de cerrar la sesión se comprueba si la web está en mantenimiento (las versiones viejas de la web respondían 401)
      const why = await sessionState();
      if (why === 'gone') { S.token = ''; localStorage.removeItem('kbt-token'); showLogin('Tu sesión caducó. Vuelve a entrar.'); return; }
      S.recErr = why === 'maintenance' ? 'La web KBT Stats está en mantenimiento. Cuando se quite, la recomendación aparecerá sola.' : 'La web no responde ahora mismo. Reintentando…';
    } else S.recErr = m;
    S.recKey = ''; S.recRetry = Date.now() + 30_000; // se reintenta en 30 s
  } finally { S.recBusy = false; render(); }
}

// ¿La sesión sigue valiendo? '' = sí, 'maintenance' = web en mantenimiento, 'gone' = caducada de verdad
async function sessionState() {
  try {
    const r = await kbt('GET', '/api/member');
    if (r?.maintenance) return 'maintenance';
    return r?.me ? '' : 'gone';
  } catch (e) {
    const m = String(e?.message || e);
    return m.startsWith('401') ? 'gone' : '';
  }
}

// Contador de aprendizaje (pie de la ventana)
function showLearn(r) {
  const el = $('learn');
  if (!el || r?.learned == null) return;
  el.textContent = `Aprendidas ${r.learned.toLocaleString('es-ES')} builds${r.pendingOld > 0 ? ` · faltan ${r.pendingOld.toLocaleString('es-ES')} partidas antiguas` : r.pendingOld === 0 ? ' · todas las partidas incluidas' : ''}`;
  el.title = 'Builds guardadas de miembros, compañeros y rivales. Las partidas antiguas se van añadiendo poco a poco.';
}

// ---------- Rangos, rachas y campeones (todo sale del cliente del LoL: no gasta la clave de Riot) ----------
const TIER_ES = { IRON: 'Hierro', BRONZE: 'Bronce', SILVER: 'Plata', GOLD: 'Oro', PLATINUM: 'Platino', EMERALD: 'Esmeralda', DIAMOND: 'Diamante', MASTER: 'Maestro', GRANDMASTER: 'Gran Maestro', CHALLENGER: 'Aspirante' };
const APEX = new Set(['MASTER', 'GRANDMASTER', 'CHALLENGER']);
const QUEUE_ES = { 420: 'Solo/Dúo', 440: 'Flex', 400: 'Normal', 430: 'Normal', 490: 'Normal', 450: 'ARAM', 700: 'Clash' };
const R5 = 'RANKED_PREMADE_5x5'; // Ranked 5s: clasificación propia de equipos de 5
const isR5 = (q) => S.r5q.includes(Number(q));
const queueEs = (q) => (isR5(q) ? 'Ranked 5s' : QUEUE_ES[q]);
const qType = (q) => (q === 440 ? 'RANKED_FLEX_SR' : isR5(q) ? R5 : 'RANKED_SOLO_5x5');
const qTypeEs = (t) => (t === 'RANKED_FLEX_SR' ? 'Flex' : t === R5 ? 'Ranked 5s' : 'Solo/Dúo');
// Rangos de la web KBT Stats (por si el cliente del LoL no da alguno, p. ej. Ranked 5s), con el formato del cliente
const kbtRanks = () => { const l = S.home?.kbt?.ranks || []; return l.length ? { queues: l.map((e) => ({ ...e, division: e.rank })) } : null; };
const pctTxt = (w, g) => (g ? `${Math.round((w / g) * 100)}%` : '–');

// Rango de una cola: { name: 'Oro II', lp: 45, wr: 54, g: 50, w, l, tier }
function rankOf(rk, type) {
  let e = rk?.queueMap?.[type] || (rk?.queues || []).find((x) => x.queueType === type);
  // Tu cuenta: si el cliente del LoL no trae esa cola (p. ej. Ranked 5s), se usa el rango que guarda KBT Stats
  if (!e && rk && rk === S.info[S.puuid]?.rk) e = (S.kbtRk?.queues || []).find((x) => x.queueType === type);
  if (!e) return null;
  const w = e.wins || 0, l = e.losses || 0, g = w + l;
  const base = { w, l, g, wr: g ? Math.round((w / g) * 100) : null };
  if (!e.tier || e.tier === 'NONE' || e.tier === 'UNRANKED') return { ...base, name: e.isProvisional || e.provisionalGamesRemaining > 0 ? 'En colocación' : 'Sin clasificar', lp: null, tier: '' };
  return { ...base, name: `${TIER_ES[e.tier] || e.tier}${APEX.has(e.tier) ? '' : ` ${e.division || e.rank || ''}`}`, lp: e.leaguePoints ?? 0, tier: e.tier };
}
const tierCls = (r) => `tier-${(r?.tier || 'none').toLowerCase()}`;

// Resumen de las últimas 20 partidas: victorias, racha actual y campeones que más usa
function histSummary(mh) {
  const games = (mh?.games?.games || mh?.games || []).filter((g) => (g.gameDuration || 0) > 300 && g.participants?.[0]);
  games.sort((a, b) => (b.gameCreation || 0) - (a.gameCreation || 0));
  let w = 0, streak = 0;
  const champs = {};
  for (const g of games) {
    const p = g.participants[0];
    const win = !!p.stats?.win;
    if (win) w++;
    const c = (champs[p.championId] ||= { key: p.championId, g: 0, w: 0 });
    c.g++; if (win) c.w++;
  }
  // Racha: partidas seguidas con el mismo resultado, empezando por la última
  for (const g of games) {
    const win = !!g.participants[0].stats?.win;
    if (streak === 0) streak = win ? 1 : -1;
    else if ((streak > 0) === win) streak += win ? 1 : -1;
    else break;
  }
  return { g: games.length, w, streak, champs: Object.values(champs).sort((a, b) => b.g - a.g).slice(0, 3) };
}

// Datos de un jugador (rango y últimas partidas), guardados 10 min
async function loadInfo(puuid) {
  if (!puuid) return;
  const old = S.info[puuid];
  if (old && (old.busy || Date.now() - old.t < 600_000)) return;
  S.info[puuid] = { ...(old || {}), busy: true, t: Date.now() };
  const [rk, mh] = await Promise.all([
    lcu('GET', `/lol-ranked/v1/ranked-stats/${puuid}`).catch(() => null),
    lcu('GET', `/lol-match-history/v1/products/lol/${puuid}/matches?begIndex=0&endIndex=19`).catch(() => null),
  ]);
  S.info[puuid] = { t: Date.now(), rk, h: mh ? histSummary(mh) : null };
  render();
}

// Tú: cuenta, cola de la partida y rango (cada 2 min o al cambiar de fase)
async function loadMe(force) {
  if (!force && Date.now() - S.meAt < 120_000) return;
  S.meAt = Date.now();
  try {
    const sum = await lcu('GET', '/lol-summoner/v1/current-summoner');
    if ((sum?.puuid || '') !== S.puuid) { S.home = null; S.homeAt = 0; } // otra cuenta: resumen nuevo
    S.puuid = sum?.puuid || '';
    S.riotId = { name: sum?.gameName || '', tag: sum?.tagLine || '' };
    const gs = await lcu('GET', '/lol-gameflow/v1/session').catch(() => null);
    const q = gs?.gameData?.queue?.id;
    if (q && q > 0) S.queueId = q;
    if (gs) S.aram = isAram(gs);
    if (S.puuid) { if (S.info[S.puuid]) S.info[S.puuid].t = 0; await loadInfo(S.puuid); }
  } catch {}
  showRank();
}
function showRank() {
  const el = $('rank');
  if (!el) return;
  const rk = S.info[S.puuid]?.rk;
  if (!rk || S.mode === 'off') { el.hidden = true; return; }
  const main = qType(S.queueId);
  const a = rankOf(rk, main);
  const mode = queueEs(S.queueId);
  const h = `<i class="gem ${tierCls(a)}"></i><b class="${tierCls(a)}">${esc(a?.name || 'Sin clasificar')}</b>${a?.lp != null ? `<span>${a.lp} LP</span>` : ''}${a?.g ? `<span class="muted">${a.wr}% · ${a.w}V ${a.l}D</span>` : ''}<span class="muted">${qTypeEs(main)}${mode && ![420, 440].includes(S.queueId) && !isR5(S.queueId) ? ` (jugando ${esc(mode)})` : ''}</span>`;
  if (el.innerHTML !== h) el.innerHTML = h;
  el.hidden = false;
}

// Ficha de un jugador (tu equipo o rivales): campeón, nombre, rol, rango, forma reciente y campeones que más usa
function playerHtml(puuid, { name, champ, hidden, me, role, items, empty } = {}) {
  const inf = puuid ? S.info[puuid] : null;
  const r = inf?.rk ? rankOf(inf.rk, qType(S.queueId)) : null;
  const h = inf?.h;
  const champName = champ ? S.dd?.byId?.[champ.toLowerCase()]?.name || champ : '';
  let rank;
  if (hidden) rank = '<span class="muted">Oculto hasta que cargue la partida</span>';
  else if (empty) rank = `<span class="muted">${esc(empty)}</span>`;
  else if (!puuid) rank = '<span class="muted">Sin datos de rango</span>';
  else if (!inf || inf.busy) rank = '<span class="muted">Cargando rango…</span>';
  else rank = `<i class="gem ${tierCls(r)}"></i><b class="${tierCls(r)}">${esc(r?.name || 'Sin clasificar')}</b>${r?.lp != null ? `<span>${r.lp} LP</span>` : ''}${r?.g ? `<span class="muted">${r.wr}% · ${r.g} p.</span>` : ''}`;
  const form = !hidden && h?.g ? `<div class="pc-form">${h.streak ? `<span class="streak ${h.streak > 0 ? 'up' : 'down'}" title="Racha actual">${Math.abs(h.streak)}${h.streak > 0 ? 'V' : 'D'}</span>` : ''}<span class="muted" title="Últimas ${h.g} partidas">${pctTxt(h.w, h.g)} en ${h.g}</span>${(h.champs || []).filter((c) => S.dd?.byKey?.[c.key]).map((c) => `<img class="mini" src="${champImg(S.dd.byKey[c.key].id)}" title="${esc(S.dd.byKey[c.key].name)}: ${c.g} partidas, ${pctTxt(c.w, c.g)}" alt="" onerror="this.style.visibility='hidden'">`).join('')}</div>` : '';
  return `<div class="pc${me ? ' me' : ''}">
    ${champ ? `<img class="pc-img" src="${champImg(champ)}" alt="" title="${esc(champName)}" onerror="this.style.visibility='hidden'">` : '<span class="pc-img pc-none"></span>'}
    <div class="pc-body">
      <div class="pc-top"><span class="pc-name">${esc(name || champName || (hidden ? 'Compañero' : 'Jugador'))}</span>${me ? '<span class="tag you">Tú</span>' : ''}${role ? `<span class="tag">${ROLE_ES[role] || role}</span>` : ''}</div>
      <div class="pc-rank">${rank}</div>
      ${form}
    </div>
    ${items?.length ? `<div class="pc-items">${itemsRow(items, 'xs')}</div>` : ''}
  </div>`;
}

// ---------- Campeones recomendados de tu pool (selección de campeón) ----------
async function loadPool(s, role, foes) {
  if (!S.token || S.poolBusy) return;
  try {
    if (!S.mastery || Date.now() - S.masteryAt > 600_000) {
      const m = await lcu('GET', '/lol-champion-mastery/v1/local-player/champion-mastery').catch(() => []);
      S.mastery = (Array.isArray(m) ? m : []).sort((a, b) => b.championPoints - a.championPoints).slice(0, 20)
        .map((x) => ({ key: x.championId, id: S.dd?.byKey?.[x.championId]?.id, pts: x.championPoints, lvl: x.championLevel })).filter((x) => x.id);
      S.masteryAt = Date.now();
    }
    const pick = await lcu('GET', '/lol-champ-select/v1/pickable-champion-ids').catch(() => null);
    const pickable = Array.isArray(pick) ? pick.map((k) => S.dd?.byKey?.[k]?.id).filter(Boolean) : null;
    const key = `${role}|${foes.join(',')}|${S.mastery.map((x) => x.id).join(',')}`;
    if (key === S.poolKey) return;
    S.poolKey = key; S.poolBusy = true;
    const pool = S.mastery.filter((x) => !pickable || pickable.includes(x.id));
    const r = await kbt('POST', '/api/pool', { puuid: S.puuid, name: S.riotId.name, tag: S.riotId.tag, role, vs: foes, pool, pickable });
    if (r?.ok) S.pool = r.list || [];
  } catch { S.poolKey = ''; } finally { S.poolBusy = false; render(); }
}
// Champions ya cogidos o baneados (no se recomiendan)
function takenKeys(s) {
  const t = new Set();
  for (const p of [...(s?.myTeam || []), ...(s?.theirTeam || [])]) if (p.championId && p.cellId !== s.localPlayerCellId) t.add(p.championId);
  for (const a of (s?.actions || []).flat()) if (a.type === 'ban' && a.completed && a.championId) t.add(a.championId);
  return t;
}
async function hoverChamp(key) {
  const s = S.session;
  const a = (s?.actions || []).flat().find((x) => x.actorCellId === s.localPlayerCellId && x.type === 'pick' && !x.completed);
  if (!a) { toast('Ahora no puedes marcar campeón.', true); return; }
  try { await lcu('PATCH', `/lol-champ-select/v1/session/actions/${a.id}`, { championId: Number(key) }); toast('Campeón marcado (aún no fijado).'); }
  catch (e) { toast(`No se pudo marcar: ${String(e?.message || e).replace(/^\d+: /, '')}`, true); }
}
function poolHtml(compact) {
  if (!S.pool) return S.poolBusy && !compact ? '<p class="muted">Buscando tus mejores campeones…</p>' : '';
  const taken = takenKeys(S.session);
  const list = S.pool.filter((c) => !taken.has(Number(S.dd?.byId?.[c.id.toLowerCase()]?.key))).slice(0, 6);
  if (!list.length) return '';
  const keyOf = (c) => S.dd?.byId?.[c.id.toLowerCase()]?.key || c.key;
  const nm = (c) => esc(S.dd?.byId?.[c.id.toLowerCase()]?.name || c.id);
  if (compact) return `<div class="pool-strip"><span class="lbl">Otras opciones</span>${list.slice(0, 5).map((c) => `<button class="pchip" data-hover="${keyOf(c)}" title="${esc(c.why.join('\n'))}"><img src="${champImg(c.id)}" alt="" onerror="this.style.visibility='hidden'">${nm(c)}<b>${c.score}%</b></button>`).join('')}</div>`;
  return `<div class="poolg">${list.map((c, i) => `<div class="pcard${i === 0 ? ' best' : ''}">
      <div class="pcard-head"><img src="${champImg(c.id)}" alt="" onerror="this.style.visibility='hidden'"><div><b>${nm(c)}</b><span class="muted">${c.lvl ? `Maestría ${c.lvl}` : 'Jugado esta season'}</span></div><div class="fit"><b>${c.score}%</b><small>encaje</small></div></div>
      <ul>${c.why.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
      <button class="${i === 0 ? 'gold' : 'line'}" data-hover="${keyOf(c)}">Marcar</button></div>`).join('')}</div>`;
}

// ---------- Aplicar en el cliente ----------
async function applyRunes() {
  const pg = S.rec?.runePage;
  if (!pg) throw new Error('No hay página de runas recomendada todavía.');
  const name = `KBT ${S.rec.champ}`.slice(0, 25);
  const pages = await lcu('GET', '/lol-perks/v1/pages');
  const mine = (pages || []).filter((p) => p.isDeletable);
  const old = mine.find((p) => String(p.name).startsWith('KBT'));
  if (old) await lcu('DELETE', `/lol-perks/v1/pages/${old.id}`);
  else {
    // Si no quedan huecos libres, se reutiliza la página actual (la que está seleccionada)
    const inv = await lcu('GET', '/lol-perks/v1/inventory').catch(() => null);
    if (inv && mine.length >= (inv.ownedPageCount || 0)) {
      const cur = mine.find((p) => p.current) || mine[0];
      if (cur) await lcu('DELETE', `/lol-perks/v1/pages/${cur.id}`);
    }
  }
  await lcu('POST', '/lol-perks/v1/pages', { name, primaryStyleId: pg.primaryStyleId, subStyleId: pg.subStyleId, selectedPerkIds: pg.selectedPerkIds, current: true });
}
async function applySpells() {
  const sp = S.rec?.spells || [];
  if (sp.length !== 2) throw new Error('No hay hechizos recomendados todavía.');
  const me = S.session?.myTeam?.find((p) => p.cellId === S.session.localPlayerCellId);
  let [a, b] = sp;
  // Se respeta la tecla en la que cada uno lleva Destello (u otro hechizo que ya tuviera)
  if (me) {
    if (sp.includes(me.spell1Id)) { a = me.spell1Id; b = sp.find((x) => x !== a); }
    else if (sp.includes(me.spell2Id)) { b = me.spell2Id; a = sp.find((x) => x !== b); }
    else if (b === FLASH) { b = a; a = FLASH; }
  }
  await lcu('PATCH', '/lol-champ-select/v1/session/my-selection', { spell1Id: a, spell2Id: b });
}
async function applyItems() {
  const r = S.rec;
  if (!r || (!r.core.length && !r.boots && !r.situational.length)) throw new Error('No hay objetos recomendados todavía.');
  const champKey = S.dd?.byId?.[r.champ.toLowerCase()]?.key || S.champKey;
  const sum = await lcu('GET', '/lol-summoner/v1/current-summoner');
  const path = `/lol-item-sets/v1/item-sets/${sum.summonerId}/sets`;
  const cur = await lcu('GET', path);
  const items = (ids) => ids.filter(Boolean).map((id) => ({ id: String(id), count: 1 }));
  const blocks = [
    { type: 'Núcleo (en orden)', items: items(r.core) },
    { type: 'Botas', items: items([r.boots]) },
    { type: 'Según los rivales', items: items(r.situational.map((x) => x.id)) },
    { type: 'Después', items: items(r.later) },
  ].filter((b) => b.items.length);
  const set = {
    // En ARAM el set va a la tienda del Abismo de los Lamentos (mapa 12)
    title: `KBT ${r.champ}${r.mode === 'aram' ? ' ARAM' : r.role ? ` ${ROLE_ES[r.role]}` : ''}`.slice(0, 40), type: 'custom', map: r.mode === 'aram' ? 'HA' : 'SR', mode: 'any', sortrank: 0, startedFrom: 'blank',
    associatedChampions: [champKey], associatedMaps: [r.mode === 'aram' ? 12 : 11], preferredItemSlots: [], uid: crypto.randomUUID(), blocks,
  };
  const mapId = r.mode === 'aram' ? 12 : 11; // se sustituye solo el set KBT de ese campeón en ese mapa
  const others = (cur?.itemSets || []).filter((s) => !(String(s.title).startsWith('KBT ') && (s.associatedChampions || []).includes(champKey) && ((s.associatedMaps || []).includes(mapId) || !(s.associatedMaps || []).length)));
  await lcu('PUT', path, { accountId: cur?.accountId ?? sum.accountId, timestamp: Date.now(), itemSets: [...others, set] });
}
async function run(what) {
  try {
    if (what === 'runes' || what === 'all') await applyRunes();
    if ((what === 'spells' || what === 'all') && S.mode === 'select') await applySpells();
    if (what === 'items' || what === 'all') await applyItems();
    toast(what === 'all' ? 'Runas, hechizos y set de objetos aplicados.' : what === 'runes' ? 'Página de runas creada.' : what === 'spells' ? 'Hechizos cambiados.' : 'Set de objetos creado (pestaña «Recomendados» de la tienda).');
    return true;
  } catch (e) {
    const m = String(e?.message || e);
    toast(m === 'no-client' ? 'No encuentro el cliente del LoL abierto.' : `No se pudo aplicar: ${m.replace(/^\d+: /, '')}`, true);
    return false;
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-apply]');
  if (b) run(b.dataset.apply);
  const hv = e.target.closest('[data-hover]');
  if (hv) hoverChamp(hv.dataset.hover);
  const l = e.target.closest('[data-last]');
  if (l) { S.showLast = l.dataset.last === '1'; render(); return; }
  const u = e.target.closest('[data-url]');
  if (u) invoke('open_url', { url: u.dataset.url });
});

// ---------- Bucle principal ----------
async function tick() {
  if (!S.token) return;
  if (!S.dd) await loadDD();
  // 1) ¿Partida en directo?
  try {
    const g = await invoke('live', { path: 'allgamedata' });
    if (g?.allPlayers?.length) { onGame(g); return; }
  } catch {}
  S.game = null;
  // 2) ¿Cliente abierto?
  let phase;
  try { phase = await lcu('GET', '/lol-gameflow/v1/gameflow-phase'); } catch (e) {
    setStatus('off', 'LoL cerrado'); S.session = null; S.phase = ''; showRank(); render(); return;
  }
  if (phase !== S.phase) { S.phase = phase; if (phase === 'ChampSelect' || phase === 'Lobby') { S.pool = null; S.poolKey = ''; } await loadMe(true); } else loadMe(); // al cambiar de fase se espera: así ya se sabe si es ARAM
  if (phase === 'ChampSelect') {
    try { onSelect(await lcu('GET', '/lol-champ-select/v1/session')); } catch { setStatus('client', 'Cliente abierto'); }
    return;
  }
  S.session = null;
  if (phase !== 'InProgress') loadHome(phase === 'EndOfGame' || phase === 'PreEndOfGame' || phase === 'WaitingForStats');
  setStatus('client', phase === 'InProgress' ? 'Cargando partida…' : phase === 'Lobby' || phase === 'Matchmaking' || phase === 'ReadyCheck' ? 'Buscando partida' : 'Cliente abierto');
  render();
}

function onSelect(s) {
  S.session = s;
  setStatus('select', 'Selección de campeón');
  const me = (s.myTeam || []).find((p) => p.cellId === s.localPlayerCellId);
  const key = me?.championId || me?.championPickIntent || 0;
  const champ = S.dd?.byKey?.[key];
  S.champKey = key;
  S.role = S.aram ? '' : ROLE[me?.assignedPosition] || '';
  const foes = (s.theirTeam || []).map((p) => S.dd?.byKey?.[p.championId]?.id).filter(Boolean);
  for (const p of s.myTeam || []) if (p.puuid) loadInfo(p.puuid);
  if (S.aram) S.pool = null; else loadPool(s, S.role, foes); // en ARAM el campeón es aleatorio: no hay pool que recomendar
  if (champ) {
    S.lastRole[champ.id] = S.role;
    getRec(champ.id, S.role, foes);
    // Aplicar solo al fijar el campeón (una vez por campeón y rivales vistos)
    const locked = (s.actions || []).flat().some((a) => a.actorCellId === s.localPlayerCellId && a.type === 'pick' && a.completed);
    const tag = `${key}|${S.role}`;
    if (S.auto && locked && S.rec && S.rec.champ === champ.id && !S.recBusy && S.applied !== tag) {
      S.applied = tag;
      run('all');
    }
  }
  render();
}

function onGame(g) {
  S.game = g; S.session = null;
  setStatus('game', 'En partida');
  loadMe();
  S.aram = g.gameData?.gameMode === 'ARAM' || g.gameData?.mapNumber === 12;
  const myName = g.activePlayer?.riotId || g.activePlayer?.summonerName;
  const me = g.allPlayers.find((p) => (p.riotId || p.summonerName) === myName) || g.allPlayers.find((p) => p.summonerName === g.activePlayer?.summonerName);
  if (!me) { render(); return; }
  const champ = idFromRaw(me.rawChampionName);
  const foes = g.allPlayers.filter((p) => p.team !== me.team).map((p) => idFromRaw(p.rawChampionName));
  const gk = g.allPlayers.map((p) => p.riotId || p.summonerName).join('|');
  if (gk !== S.gameKey) { S.gameKey = gk; S.gamePlayers = {}; S.exclusive = false; linkPlayers(g); invoke('show_toast').catch(() => {}); } // aviso «Pulsa Ctrl+X» al empezar, como Porofessor
  // Pantalla completa exclusiva: Windows no deja ver nada encima del juego. Se avisa para pasar a «Sin bordes»
  if (!S.exclusive) invoke('game_screen').then((v) => { if (v === 'exclusive' && !S.exclusive) { S.exclusive = true; render(); } }).catch(() => {});
  getRec(champ, S.aram ? '' : ROLE[me.position] || S.lastRole[champ] || '', foes);
  render();
}

// En partida: une cada jugador del directo con su puuid (sesión del cliente, o buscando su Riot ID)
async function linkPlayers(g) {
  const gs = await lcu('GET', '/lol-gameflow/v1/session').catch(() => null);
  const q = gs?.gameData?.queue?.id;
  if (q && q > 0) S.queueId = q;
  const teams = [...(gs?.gameData?.teamOne || []), ...(gs?.gameData?.teamTwo || [])];
  for (const p of g.allPlayers) {
    const champ = idFromRaw(p.rawChampionName);
    const key = S.dd?.byId?.[champ.toLowerCase()]?.key;
    let puuid = teams.find((t) => t.championId === key && t.puuid)?.puuid || '';
    const rid = p.riotId || '';
    if (!puuid && rid.includes('#')) {
      const [gameName, tagLine] = rid.split('#');
      const a = await lcu('GET', `/lol-summoner/v1/alias/lookup?gameName=${encodeURIComponent(gameName)}&tagLine=${encodeURIComponent(tagLine)}`).catch(() => null);
      puuid = a?.puuid || '';
    }
    S.gamePlayers[champ] = { puuid, name: rid || p.summonerName || '' };
    if (puuid) loadInfo(puuid);
  }
  render();
}

// ---------- Pintar ----------
const itemsRow = (ids, cls = '', own = new Set(), next = 0) => ids.filter(Boolean).map((id) => `<img class="it ${cls} ${own.has(Number(id)) ? 'own' : ''} ${Number(id) === next ? 'next' : ''}" src="${itemImg(id)}" title="${esc(itemName(id))}" alt="${esc(itemName(id))}" onerror="this.style.visibility='hidden'">`).join('');
const spellImg = (id, cls = 'sp') => { const [n, f] = S.dict?.s?.[id] || [`Hechizo ${id}`, '']; return f ? `<img class="${cls}" src="${IMG}/${S.dd?.ver}/img/spell/${f}" title="${esc(n)}" alt="${esc(n)}" onerror="this.style.visibility='hidden'">` : `<span class="small">${esc(n)}</span>`; };
const runeImg = (id, cls) => { const [n, icon] = S.dict?.r?.[id] || [`Runa ${id}`, '']; return icon ? `<img class="${cls}" src="${IMG}/img/${icon}" title="${esc(n)}" alt="${esc(n)}" onerror="this.style.visibility='hidden'">` : `<span class="small muted">${esc(n)}</span>`; };
const runeName = (id) => (S.dict?.r?.[id] || [`Runa ${id}`])[0];

// Columna izquierda / derecha
function side(kind, title, body, extra = '') {
  return `<section class="side ${kind}"><header class="side-h"><span>${title}</span>${extra}</header><div class="side-b">${body}</div></section>`;
}
function dmgBar(r) {
  if (!r || r.enemies.list.length < 2) return '';
  return `<div class="dmg" title="Daño de los rivales"><span class="ad" style="width:${r.enemies.ad}%">${r.enemies.ad}% físico</span><span class="ap" style="width:${r.enemies.ap}%">${r.enemies.ap}% mágico</span></div>`;
}
const tipsHtml = (list) => (list.length ? `<ul class="tips">${list.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '');

// Columna central: la build recomendada
function buildHtml(own = new Set(), inGame = false, extra = '') {
  const r = S.rec;
  if (S.recErr && !r) return `<div class="center-msg"><b>No hay recomendación</b><span>${esc(S.recErr)}</span></div>${extra}`;
  if (!r) return `<div class="center-msg"><b>Preparando la recomendación…</b></div>${extra}`;
  const next = [...r.core, r.boots, ...r.situational.map((x) => x.id)].find((id) => id && !own.has(Number(id))) || 0;
  const gold = inGame ? Math.floor(S.game?.activePlayer?.currentGold || 0) : 0;
  const hero = `<div class="hero">
      <img class="hero-img" src="${champImg(r.champ)}" alt="" onerror="this.style.visibility='hidden'">
      <div class="hero-t"><h2>${esc(S.dd?.byId?.[r.champ.toLowerCase()]?.name || r.champ)}${r.mode === 'aram' ? '<span class="tag aram">ARAM</span>' : r.role ? `<span class="tag">${ROLE_ES[r.role]}</span>` : ''}</h2>
        <p>${r.games} partidas aprendidas · <span class="conf conf-${r.confidence}">confianza ${r.confidence}</span>${S.recBusy ? ' · actualizando…' : ''}</p></div>
      ${inGame ? `<div class="goldbox"><small>Tu oro</small><b>${gold}</b></div>` : `<div class="hero-act">
        <button class="gold big" data-apply="all">Aplicar todo</button>
        <div class="hero-sub"><button class="line" data-apply="runes" ${r.runePage ? '' : 'disabled'}>Runas</button>${S.mode === 'select' ? `<button class="line" data-apply="spells" ${r.spells.length === 2 ? '' : 'disabled'}>Hechizos</button>` : ''}<button class="line" data-apply="items">Objetos</button></div>
      </div>`}
    </div>`;
  const nextBox = inGame && next ? `<div class="nextbuy"><img src="${itemImg(next)}" alt="" onerror="this.style.visibility='hidden'"><div><small>Tu próxima compra</small><b>${esc(itemName(next))}</b></div>${S.dd?.items?.[next]?.g ? `<span class="cost${gold >= S.dd.items[next].g ? ' ok' : ''}">${S.dd.items[next].g} de oro</span>` : ''}</div>` : '';
  const order = `<div class="blk"><h3>Orden de compra</h3>
      ${r.core.length ? `<ol class="order">${r.core.map((id) => `<li class="${own.has(Number(id)) ? 'own' : ''}${Number(id) === next ? ' next' : ''}"><img src="${itemImg(id)}" alt="" onerror="this.style.visibility='hidden'"><span>${esc(itemName(id))}</span></li>`).join('')}</ol>` : '<p class="muted small">Aún no hay partidas suficientes con este campeón.</p>'}
      ${r.later.length ? `<div class="later"><span class="lbl">Después</span>${itemsRow(r.later, 'sm', own)}</div>` : ''}
    </div>`;
  const kit = `<div class="blk"><h3>Botas y hechizos</h3>
      ${r.boots ? `<div class="line-it">${itemsRow([r.boots], 'md', own, next)}<div><b>${esc(itemName(r.boots))}</b><span class="muted">${esc(r.bootsWhy)}</span></div></div>` : '<p class="muted small">Sin datos de botas.</p>'}
      ${r.spells.length ? `<div class="spells">${r.spells.map((id) => spellImg(id)).join('')}<span class="muted">${r.spells.map((id) => esc((S.dict?.s?.[id] || [''])[0])).join(' + ')}</span></div>` : ''}
    </div>`;
  const runes = r.runes ? `<div class="blk"><h3>Runas <small>${r.runes.wr}% victorias en ${r.runes.n}</small></h3>
      <div class="runes"><div class="rk-main">${runeImg(r.runes.keys[0], 'rune-key')}<div><b>${esc(runeName(r.runes.keys[0]))}</b><div class="rune-row">${r.runes.keys.slice(1).map((id) => runeImg(id, 'rune')).join('')}</div></div></div>
      <div class="rune-row sub">${r.runes.subs.map((id) => runeImg(id, 'rune')).join('')}</div></div>
      ${r.shards.length ? `<div class="shards">${r.shards.map((id) => `<span>${esc(S.dict?.f?.[id] || id)}</span>`).join('')}</div>` : ''}
    </div>` : '';
  const sit = r.situational.length || r.vs.length ? `<div class="blk"><h3>Según los rivales</h3><div class="sit">
      ${r.situational.map((x) => `<div class="line-it">${itemsRow([x.id], 'md', own, next)}<div><b>${esc(itemName(x.id))}</b><span class="muted">${esc(x.why)}</span></div></div>`).join('')}
      ${r.vs.map((x) => `<div class="line-it">${itemsRow([x.id], 'md', own)}<div><b>${esc(itemName(x.id))}</b><span class="muted">Ganó ${x.w} de ${x.g} contra estos rivales</span></div></div>`).join('')}
    </div></div>` : '';
  return `${hero}${nextBox}${inGame ? nextSkillHtml(r) : ''}${extra}${order}${skillsHtml(r)}<div class="grid2">${kit}${runes || sit}</div>${runes ? sit : ''}`;
}

// ---------- Orden de habilidades ----------
const SK = ['Q', 'W', 'E', 'R'];
const skName = (k) => S.game?.activePlayer?.abilities?.[k]?.displayName || '';
function skillsHtml(r) {
  const sk = r?.skills;
  if (!sk) return `<div class="blk"><h3>Habilidades</h3><p class="muted small">Aún no hay datos del orden de habilidades de este campeón. Se van guardando solos con las partidas nuevas.</p></div>`;
  const lv = S.game ? Object.values(S.game.activePlayer?.abilities || {}).reduce((n, a) => n + (a?.abilityLevel || 0), 0) : -1;
  const cells = sk.path.split('').map((k, i) => `<span class="sk-c k-${k}${i < lv ? ' done' : i === lv ? ' now' : ''}" title="Nivel ${i + 1}: ${k}${skName(k) ? ` (${esc(skName(k))})` : ''}"><small>${i + 1}</small>${k}</span>`).join('');
  return `<div class="blk"><h3>Habilidades <small>${sk.wr}% victorias en ${sk.n}</small></h3>
    <div class="sk-order">${sk.order.map((k) => `<span class="sk k-${k}" title="${esc(skName(k))}">${k}</span>`).join('<i>›</i>')}<span class="muted">Sube al máximo en este orden · R en cuanto puedas · empieza ${sk.first.split('').join(', ')}</span></div>
    <div class="sk-path">${cells}</div></div>`;
}
// En partida: qué habilidad subir ahora (puntos gastados frente a tu nivel)
function nextSkillHtml(r) {
  const sk = r?.skills, ap = S.game?.activePlayer;
  if (!sk || !ap?.abilities) return '';
  const spent = SK.reduce((n, k) => n + (ap.abilities[k]?.abilityLevel || 0), 0);
  const level = ap.level || 0;
  if (spent >= level || spent >= sk.path.length) return '';
  const k = sk.path[spent];
  return `<div class="nextbuy nextskill"><span class="sk big k-${k}">${k}</span><div><small>Sube ahora</small><b>${esc(skName(k) || `Habilidad ${k}`)}</b></div><span class="cost">Nivel ${spent + 1}</span></div>`;
}

// ---------- Oro por línea (en partida) ----------
// La API de la partida no da el oro de los demás: se estima por lo que vale lo que llevan (objetos de Data Dragon).
const LANES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
const invGold = (p) => (p?.items || []).reduce((n, x) => n + (S.dd?.items?.[x.itemID]?.g || 0) * (x.consumable ? 0 : 1), 0);
const sgn = (n) => (n > 0 ? `+${n.toLocaleString('es-ES')}` : n.toLocaleString('es-ES'));
function laneGoldHtml(allies, foes, me) {
  if (!allies.length || !foes.length || S.aram) {
    if (!S.aram || !allies.length) return '';
    const d = allies.reduce((n, p) => n + invGold(p), 0) - foes.reduce((n, p) => n + invGold(p), 0);
    return `<div class="blk lanegold"><h3>Oro de los equipos <small>estimado por los objetos</small></h3><div class="lg-total ${d >= 0 ? 'up' : 'down'}">Tu equipo ${sgn(d)}</div></div>`;
  }
  // Se empareja por línea; si el modo no da líneas, por orden
  const byPos = LANES.every((l) => allies.some((p) => p.position === l) && foes.some((p) => p.position === l));
  const pairs = byPos ? LANES.map((l) => [l, allies.find((p) => p.position === l), foes.find((p) => p.position === l)]) : allies.map((a, i) => [a.position || '', a, foes[i]]);
  let ta = 0, tf = 0;
  const rows = pairs.filter(([, a, f]) => a && f).map(([l, a, f]) => {
    const ga = invGold(a), gf = invGold(f), d = ga - gf;
    ta += ga; tf += gf;
    const cs = (a.scores?.creepScore || 0) - (f.scores?.creepScore || 0);
    const w = Math.min(50, Math.round((Math.abs(d) / 3000) * 50));
    const ia = idFromRaw(a.rawChampionName), ifo = idFromRaw(f.rawChampionName);
    return `<div class="lg-row${a === me ? ' me' : ''}">
      <span class="lg-l">${ROLE_ES[l] || ''}</span>
      <img src="${champImg(ia)}" alt="" title="${esc(S.dd?.byId?.[ia.toLowerCase()]?.name || ia)}" onerror="this.style.visibility='hidden'">
      <span class="lg-g">${ga.toLocaleString('es-ES')}</span>
      <span class="lg-bar"><i class="${d >= 0 ? 'up' : 'down'}" style="width:${w}%"></i></span>
      <span class="lg-g">${gf.toLocaleString('es-ES')}</span>
      <img src="${champImg(ifo)}" alt="" title="${esc(S.dd?.byId?.[ifo.toLowerCase()]?.name || ifo)}" onerror="this.style.visibility='hidden'">
      <b class="lg-d ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${sgn(d)}</b>
      <span class="lg-cs muted" title="Diferencia de súbditos">${sgn(cs)} CS</span>
    </div>`;
  }).join('');
  const d = ta - tf;
  return `<div class="blk lanegold"><h3>Oro por línea <small>estimado por los objetos · tú contra tu rival de línea</small></h3>${rows}
    <div class="lg-total ${d >= 0 ? 'up' : 'down'}">Total de tu equipo: <b>${sgn(d)}</b> de oro</div></div>`;
}

// Rivales en la selección (aún sin nombres): solo campeones
function foesSelectHtml(s) {
  const foes = (s?.theirTeam || []).filter((p) => p.championId);
  if (!foes.length) return '<p class="muted small pad">Aún no se ven los campeones rivales. Sus nombres y rangos aparecen cuando carga la partida.</p>';
  return foes.map((p) => playerHtml('', { champ: S.dd?.byKey?.[p.championId]?.id, empty: 'Rango al cargar la partida' })).join('');
}

function selectHtml() {
  const s = S.session;
  const team = (s?.myTeam || []).map((p) => {
    const champ = S.dd?.byKey?.[p.championId || p.championPickIntent]?.id;
    const name = p.gameName ? `${p.gameName}${p.tagLine ? `#${p.tagLine}` : ''}` : '';
    const me = p.cellId === s.localPlayerCellId;
    return playerHtml(p.puuid || (me ? S.puuid : ''), { name: name || (me ? S.me : ''), champ, hidden: !p.puuid && !me, me, role: ROLE[p.assignedPosition] });
  }).join('');
  const center = S.champKey ? `${poolHtml(true)}${buildHtml()}` : `<div class="hero"><div class="hero-t"><h2>Elige campeón</h2><p>Tus mejores opciones de tu pool para esta partida, según tus partidas, tu maestría${S.role ? `, el rol (${ROLE_ES[S.role]})` : ''} y los rivales que ya se ven.</p></div></div>${poolHtml(false) || '<div class="center-msg"><span>Marca un campeón y aquí verás qué runas llevar y qué comprar.</span></div>'}`;
  const r = S.rec && S.champKey ? S.rec : null;
  return `<div class="layout">${side('ally', 'Tu equipo', team)}<main class="center">${center}</main>${side('foe', 'Rivales', `${dmgBar(r)}${foesSelectHtml(s)}${r ? tipsHtml(r.tips) : ''}`)}</div>`;
}

function gameHtml() {
  const g = S.game;
  const myName = g.activePlayer?.riotId || g.activePlayer?.summonerName;
  const me = g.allPlayers.find((p) => (p.riotId || p.summonerName) === myName);
  const own = new Set((me?.items || []).map((x) => x.itemID));
  const foes = g.allPlayers.filter((p) => me && p.team !== me.team);
  const allies = g.allPlayers.filter((p) => me && p.team === me.team);
  // Qué defensas están comprando los rivales
  let armor = 0, mr = 0, heal = 0;
  for (const p of foes) for (const x of p.items || []) {
    const it = S.dd?.items?.[x.itemID];
    if (!it || !it.done || it.g < 2000) continue;
    if (it.t.includes('Armor')) armor++;
    if (it.t.includes('SpellBlock')) mr++;
    if (it.t.includes('LifeSteal') || it.t.includes('SpellVamp')) heal++;
  }
  const notes = [];
  if (armor >= 3) notes.push(`Ya llevan ${armor} objetos con armadura: si haces daño físico, mira penetración de armadura.`);
  if (mr >= 3) notes.push(`Ya llevan ${mr} objetos con resistencia mágica: si haces daño mágico, mira penetración mágica.`);
  if (heal >= 2) notes.push('Varios se curan con sus objetos: Heridas graves te vendrá bien.');
  const card = (p, isMe) => { const id = idFromRaw(p.rawChampionName); const gp = S.gamePlayers[id] || {}; return playerHtml(gp.puuid, { name: gp.name, champ: id, me: isMe, role: ROLE[p.position], items: (p.items || []).map((x) => x.itemID) }); };
  return `<div class="layout">${side('ally', 'Tu equipo', allies.map((p) => card(p, p === me)).join(''))}<main class="center">${S.exclusive ? '<p class="note warn">Tu LoL está en <b>pantalla completa</b>: así Windows no deja ver ninguna ventana encima del juego. En el LoL ve a Opciones → Vídeo → Modo de ventana → <b>Sin bordes</b> y Ctrl+X te enseñará la app encima de la partida.</p>' : ''}${buildHtml(own, true, laneGoldHtml(allies, foes, me))}</main>${side('foe', 'Rivales', `${dmgBar(S.rec)}${foes.map((p) => card(p, false)).join('')}${tipsHtml([...notes, ...(S.rec?.tips || [])])}`)}</div>`;
}

// ---------- Pantalla principal: resumen de tu cuenta ----------
// Todo sale del cliente del LoL (no gasta la clave de Riot), más tu resumen de la season en KBT Stats.
// ARAM se enseña en tus últimas partidas, pero no cuenta para los porcentajes ni los campeones.
const MAP_SR = 11;
const ago = (ms) => { const m = Math.max(1, Math.round((Date.now() - ms) / 60000)); return m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`; };
const kdaTxt = (k, d, a) => (d ? ((k + a) / d).toFixed(2) : 'Perfecto');
const LANE_ES = { TOP: 'Top', JUNGLE: 'Jungla', MIDDLE: 'Mid', MID: 'Mid', BOTTOM: 'ADC', SUPPORT: 'Support', UTILITY: 'Support' };

function laneOf(p) {
  const t = p.timeline || {};
  if (t.lane === 'BOTTOM' || t.lane === 'BOT') return t.role === 'DUO_SUPPORT' || t.role === 'SUPPORT' ? 'Support' : 'ADC';
  return LANE_ES[t.lane] || '';
}

function homeSummary(list) {
  const games = list.filter((g) => g.participants?.[0] && (g.gameDuration || 0) > 300).sort((a, b) => (b.gameCreation || 0) - (a.gameCreation || 0));
  const counted = games.filter((g) => g.queueId !== 450 && (g.mapId || MAP_SR) === MAP_SR);
  const t = { g: 0, w: 0, k: 0, d: 0, a: 0, cs: 0, min: 0, gold: 0 };
  const champs = {}, lanes = {};
  for (const g of counted) {
    const st = g.participants[0].stats || {};
    const cs = (st.totalMinionsKilled || 0) + (st.neutralMinionsKilled || 0);
    t.g++; if (st.win) t.w++;
    t.k += st.kills || 0; t.d += st.deaths || 0; t.a += st.assists || 0; t.cs += cs; t.min += (g.gameDuration || 0) / 60; t.gold += st.goldEarned || 0;
    const key = g.participants[0].championId;
    const c = (champs[key] ||= { key, g: 0, w: 0, k: 0, d: 0, a: 0 });
    c.g++; if (st.win) c.w++; c.k += st.kills || 0; c.d += st.deaths || 0; c.a += st.assists || 0;
    const ln = laneOf(g.participants[0]);
    if (ln) lanes[ln] = (lanes[ln] || 0) + 1;
  }
  let streak = 0;
  for (const g of counted) { const win = !!g.participants[0].stats?.win; if (!streak) streak = win ? 1 : -1; else if ((streak > 0) === win) streak += win ? 1 : -1; else break; }
  return { games, t, streak, champs: Object.values(champs).sort((a, b) => b.g - a.g).slice(0, 5), lanes: Object.entries(lanes).sort((a, b) => b[1] - a[1]) };
}

async function loadHome(force) {
  if (!S.puuid || S.homeBusy || (S.home && Date.now() - S.homeAt < (force ? 30_000 : 300_000))) return; // al acabar una partida se refresca antes
  S.homeBusy = true;
  try {
    const pu = S.puuid;
    const mh = (b, e) => lcu('GET', `/lol-match-history/v1/products/lol/${pu}/matches?begIndex=${b}&endIndex=${e}`).then((r) => r?.games?.games || []).catch(() => []);
    const [sum, a, b, mast, honor, kbtMe] = await Promise.all([
      lcu('GET', '/lol-summoner/v1/current-summoner').catch(() => null),
      mh(0, 19), mh(20, 39),
      lcu('GET', '/lol-champion-mastery/v1/local-player/champion-mastery').catch(() => []),
      lcu('GET', '/lol-honor-v2/v1/profile').catch(() => null),
      kbt('GET', `/api/pool?${new URLSearchParams({ me: pu, name: S.riotId.name, tag: S.riotId.tag })}`).catch(() => null),
    ]);
    const seen = new Set();
    const all = [...a, ...b].filter((g) => !seen.has(g.gameId) && seen.add(g.gameId));
    const m = (Array.isArray(mast) ? mast : []).sort((x, y) => y.championPoints - x.championPoints);
    S.home = { sum, h: homeSummary(all), mast: m.slice(0, 5), mastTotal: m.reduce((n, x) => n + (x.championLevel || 0), 0), m7: m.filter((x) => x.championLevel >= 7).length, honor: honor?.honorLevel, kbt: kbtMe?.ok ? kbtMe : null };
    S.kbtRk = kbtRanks();
    if (Array.isArray(kbtMe?.r5q) && kbtMe.r5q.length) { S.r5q = kbtMe.r5q.map(Number); localStorage.setItem('kbt-r5q', JSON.stringify(S.r5q)); }
    S.homeAt = Date.now();
  } finally { S.homeBusy = false; }
  render();
}

const champByKey = (k) => S.dd?.byKey?.[k];
const chImg = (key, cls = 'hm-ch') => { const c = champByKey(key); return c ? `<img class="${cls}" src="${champImg(c.id)}" alt="" title="${esc(c.name)}" onerror="this.style.visibility='hidden'">` : `<span class="${cls}"></span>`; };
const wrCls = (w, g) => (!g ? '' : w / g >= 0.55 ? 'good' : w / g < 0.45 ? 'bad' : '');

function rankCard(rk, type, label) {
  const e = rk?.queueMap?.[type] || (rk?.queues || []).find((x) => x.queueType === type) || (S.kbtRk?.queues || []).find((x) => x.queueType === type) || {};
  const r = rankOf(rk, type);
  const lp = r?.lp ?? null;
  const prev = e.previousSeasonEndTier && e.previousSeasonEndTier !== 'NONE' ? `${TIER_ES[e.previousSeasonEndTier] || e.previousSeasonEndTier}${APEX.has(e.previousSeasonEndTier) ? '' : ` ${e.previousSeasonEndDivision || ''}`}` : '';
  const best = e.highestTier && e.highestTier !== 'NONE' ? `${TIER_ES[e.highestTier] || e.highestTier}${APEX.has(e.highestTier) ? '' : ` ${e.highestDivision || ''}`}` : '';
  return `<div class="hm-rank ${tierCls(r)}">
    <div class="hm-rank-h">${label}</div>
    <div class="hm-rank-m"><i class="gem ${tierCls(r)}"></i><b class="${tierCls(r)}">${esc(r?.name || 'Sin clasificar')}</b>${lp != null ? `<span>${lp} LP</span>` : ''}</div>
    ${lp != null && !APEX.has(r.tier) ? `<div class="hm-bar"><i style="width:${Math.min(100, lp)}%"></i></div>` : ''}
    <div class="hm-rank-s">${r?.g ? `<span class="${wrCls(r.w, r.g)}">${r.wr}%</span> · ${r.w}V ${r.l}D · ${r.g} partidas` : 'Sin partidas esta season'}</div>
    ${best || prev ? `<div class="hm-rank-x muted">${best ? `Mejor: ${esc(best)}` : ''}${best && prev ? ' · ' : ''}${prev ? `Season anterior: ${esc(prev)}` : ''}</div>` : ''}
  </div>`;
}

function homeHtml() {
  const H = S.home;
  const rk = S.info[S.puuid]?.rk;
  if (!H) return '<div class="idle"><div class="crest">KBT</div><b>Cargando tu cuenta…</b><span>Leyendo tus datos del cliente del LoL.</span></div>';
  const sum = H.sum || {};
  const t = H.h.t;
  const ver = S.dd?.ver;
  const icon = sum.profileIconId != null && ver ? `<img class="hm-icon" src="${IMG}/${ver}/img/profileicon/${sum.profileIconId}.png" alt="" onerror="this.style.visibility='hidden'">` : '<span class="hm-icon"></span>';
  const hero = `<div class="hm-hero">
    <div class="hm-who">${icon}<span class="hm-lvl">${sum.summonerLevel ?? ''}</span></div>
    <div class="hm-id"><h2>${esc(sum.gameName || sum.displayName || '')}<small>#${esc(sum.tagLine || '')}</small></h2>
      <div class="hm-xp" title="Hasta el siguiente nivel"><i style="width:${sum.percentCompleteForNextLevel || 0}%"></i></div>
      <div class="hm-tags">${H.honor != null ? `<span class="tag">Honor ${H.honor}</span>` : ''}<span class="tag">Maestría total ${H.mastTotal}</span>${H.m7 ? `<span class="tag">${H.m7} campeones nivel 7+</span>` : ''}${H.h.streak ? `<span class="streak ${H.h.streak > 0 ? 'up' : 'down'}">Racha ${Math.abs(H.h.streak)}${H.h.streak > 0 ? 'V' : 'D'}</span>` : ''}</div>
    </div>
    <div class="hm-ranks">${rankCard(rk, 'RANKED_SOLO_5x5', 'Solo/Dúo')}${rankCard(rk, 'RANKED_FLEX_SR', 'Flex')}${rankCard(rk, R5, 'Ranked 5s')}</div>
    ${S.rec ? '<button class="line hm-last" data-last="1">Ver última build</button>' : ''}
  </div>`;
  const recent = H.h.games.slice(0, 12).map((g) => {
    const p = g.participants[0], st = p.stats || {};
    const cs = (st.totalMinionsKilled || 0) + (st.neutralMinionsKilled || 0), min = (g.gameDuration || 0) / 60;
    const items = [st.item0, st.item1, st.item2, st.item3, st.item4, st.item5].filter(Boolean);
    return `<div class="hm-game ${st.win ? 'win' : 'loss'}">${chImg(p.championId)}
      <div class="hm-g1"><b>${st.win ? 'Victoria' : 'Derrota'}</b><span class="muted">${esc(queueEs(g.queueId) || g.gameMode || '')} · ${Math.round(min)} min</span></div>
      <div class="hm-g2"><b>${st.kills || 0}/${st.deaths || 0}/${st.assists || 0}</b><span class="muted">${cs} CS · ${(cs / (min || 1)).toFixed(1)}/min</span></div>
      <div class="hm-g3">${itemsRow(items, 'xs')}</div>
      <span class="hm-ago muted">${ago(g.gameCreation || 0)}</span></div>`;
  }).join('') || '<p class="muted">El cliente no tiene partidas recientes.</p>';
  const form = t.g ? `<div class="hm-stats">
      <div><b class="${wrCls(t.w, t.g)}">${pctTxt(t.w, t.g)}</b><span>${t.w}V ${t.g - t.w}D</span></div>
      <div><b>${kdaTxt(t.k, t.d, t.a)}</b><span>KDA · ${(t.k / t.g).toFixed(1)}/${(t.d / t.g).toFixed(1)}/${(t.a / t.g).toFixed(1)}</span></div>
      <div><b>${(t.cs / (t.min || 1)).toFixed(1)}</b><span>CS por minuto</span></div>
      <div><b>${Math.round(t.gold / (t.min || 1))}</b><span>Oro por minuto</span></div>
    </div>
    ${H.h.lanes.length ? `<div class="hm-modes hm-lanes">${H.h.lanes.map(([l, n]) => `<span>${l} <b>${Math.round((n / t.g) * 100)}%</b></span>`).join('')}</div>` : ''}
    <div class="hm-list">${H.h.champs.slice(0, 3).map((c) => `<div class="hm-row">${chImg(c.key, 'hm-ch s')}<span class="hm-n">${esc(champByKey(c.key)?.name || '')}</span><span class="muted">${c.g} p.</span><b class="${wrCls(c.w, c.g)}">${pctTxt(c.w, c.g)}</b><span class="muted">${kdaTxt(c.k, c.d, c.a)}</span></div>`).join('')}</div>` : '<p class="muted">Sin partidas de la Grieta en tu historial reciente.</p>';
  const mast = H.mast.map((x) => `<div class="hm-row m">${chImg(x.championId, 'hm-ch s')}<span class="hm-n">${esc(champByKey(x.championId)?.name || '')}</span><span class="tag">Nv ${x.championLevel}</span><b>${(x.championPoints || 0).toLocaleString('es-ES')}</b></div>`).join('') || '<p class="muted">Sin datos de maestría.</p>';
  const K = H.kbt;
  let kbtH;
  if (!K) kbtH = '<p class="muted">No se pudo leer KBT Stats ahora mismo.</p>';
  else if (!K.member) kbtH = `<p class="muted">Esta cuenta (${esc(S.riotId.name)}#${esc(S.riotId.tag)}) no está en KBT Stats. Si es tuya, pide al administrador que la añada como principal o secundaria.</p>`;
  else if (K.pending) kbtH = '<p class="muted">Tu cuenta está en KBT Stats, pero aún no se han descargado sus partidas. Aparecerán tras la próxima actualización de la web.</p>';
  else kbtH = `<div class="hm-stats two">
      <div><b class="${wrCls(K.w, K.g)}">${pctTxt(K.w, K.g)}</b><span>${K.g} partidas clasificatorias</span></div>
      <div><b>${K.rank ? `${K.rank.pos}º` : '–'}</b><span>${K.rank ? `de ${K.rank.of} en Solo/Dúo` : 'Ranking KBT'}</span></div>
    </div>
    ${K.g ? `<p class="hm-line muted">KDA ${kdaTxt(K.k, K.d, K.a)} · ${(K.k / K.g).toFixed(1)}/${(K.d / K.g).toFixed(1)}/${(K.a / K.g).toFixed(1)}</p>` : ''}
    <div class="hm-list">${(K.champs || []).map((c) => { const d = S.dd?.byId?.[String(c.id).toLowerCase()]; return `<div class="hm-row">${d ? `<img class="hm-ch s" src="${champImg(d.id)}" alt="" onerror="this.style.visibility='hidden'">` : '<span class="hm-ch s"></span>'}<span class="hm-n">${esc(d?.name || c.id)}</span><span class="muted">${c.g} p.</span><b class="${wrCls(c.w, c.g)}">${pctTxt(c.w, c.g)}</b><span class="muted">${kdaTxt(c.k, c.d, c.a)}</span></div>`; }).join('')}</div>
    ${(K.modes || []).length ? `<div class="hm-modes">${K.modes.map((m) => `<span>${esc(m.q === 9000 ? 'Ranked 5s' : QUEUE_ES[m.q] || `Cola ${m.q}`)} <b class="${wrCls(m.w, m.g)}">${pctTxt(m.w, m.g)}</b> <small class="muted">${m.g}</small></span>`).join('')}</div>` : ''}`;
  return `<div class="home">${hero}
    <div class="hm-grid">
      <section class="blk hm-col"><h3>Últimas partidas <small>${H.h.games.length} en el cliente</small></h3><div class="hm-scroll">${recent}</div></section>
      <section class="blk hm-col"><h3>Forma reciente <small>${t.g} de la Grieta</small></h3><div class="hm-scroll">${form}<h3 class="hm-sub">Maestría</h3>${mast}</div></section>
      <section class="blk hm-col"><h3>En KBT Stats <small>esta season</small></h3><div class="hm-scroll">${kbtH}</div></section>
    </div></div>`;
}

function render() {
  let h;
  if (S.game) h = gameHtml();
  else if (S.mode === 'select') h = selectHtml();
  else if (S.mode === 'off') h = '<div class="idle"><div class="crest">KBT</div><b>Abre el League of Legends</b><span>La app detecta sola la selección de campeón y la partida.</span></div>';
  else if (S.rec && S.showLast) h = `<div class="layout one"><main class="center"><p class="note">Última recomendación. Se actualizará en la próxima selección de campeón. <button class="link" data-last="0">Volver a tu resumen</button></p>${buildHtml()}</main></div>`;
  else if (S.puuid) h = homeHtml();
  else h = '<div class="idle"><div class="crest">KBT</div><b>Todo listo</b><span>Cuando entres en la selección de campeón verás aquí a tu equipo, a los rivales y la build recomendada.</span></div>';
  if (h !== S.html) {
    // Se conserva la posición de las barras de desplazamiento al repintar
    const sc = [...document.querySelectorAll('#view .side-b, #view .center')].map((e) => e.scrollTop);
    S.html = h; $('view').innerHTML = h;
    document.querySelectorAll('#view .side-b, #view .center').forEach((e, i) => { e.scrollTop = sc[i] || 0; });
  }
  showRank();
}

// ---------- Versión nueva ----------
async function checkUpdate() {
  try {
    const mine = await window.__TAURI__.app.getVersion();
    const r = await kbt('GET', '/api/app?info=1');
    const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
    if (r?.version && newer(r.version, mine)) {
      const u = $('update');
      u.innerHTML = `<span>Hay una versión nueva (${esc(r.version)}).</span><button class="gold" data-url="${esc(r.url)}">Descargar</button>`;
      u.hidden = false;
    }
  } catch {}
}

// Progreso del aprendizaje al abrir la app y cada 5 minutos (sin esperar a una recomendación)
async function loadLearn() {
  if (!S.token) return;
  try { const r = await kbt('GET', '/api/recommend?status=1'); if (r?.ok) showLearn(r); } catch {}
}

// ---------- Arranque ----------
listen('kbt-shown', () => tick());
if (S.token) showApp(); else showLogin();
loadDD().then(() => tick());
checkUpdate();
loadLearn();
setInterval(loadLearn, 5 * 60_000);
setInterval(tick, 2000);
