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
};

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
  $('who').textContent = S.me ? `Conectado como ${S.me}` : '';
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
  const key = `${champId}|${role}|${foes.join(',')}`;
  if (key === S.recKey || !S.token) return;
  S.recKey = key; S.recBusy = true; S.recErr = '';
  render();
  try {
    const qs = new URLSearchParams({ champ: champId, role: role || '', vs: foes.join(',') });
    const r = await kbt('GET', `/api/recommend?${qs}`);
    if (S.recKey !== key) return; // ya cambió la selección
    if (!r?.ok) throw new Error(r?.error || 'Sin recomendación');
    S.rec = r.rec; S.dict = r.dict;
    showLearn(r.rec);
  } catch (e) {
    const m = String(e?.message || e);
    if (m.startsWith('401')) { S.token = ''; localStorage.removeItem('kbt-token'); showLogin('Tu sesión caducó. Vuelve a entrar.'); return; }
    S.recErr = m; S.recKey = ''; // se reintenta en la siguiente vuelta
  } finally { S.recBusy = false; render(); }
}

// Contador de aprendizaje (pie de la ventana)
function showLearn(r) {
  const el = $('learn');
  if (!el || r?.learned == null) return;
  el.textContent = `Aprendizaje: ${r.learned.toLocaleString('es-ES')} builds guardadas de miembros, compañeros y rivales${r.pendingOld > 0 ? ` · faltan ${r.pendingOld.toLocaleString('es-ES')} partidas antiguas por añadir` : r.pendingOld === 0 ? ' · todas las partidas descargadas incluidas' : ''}.`;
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
    title: `KBT ${r.champ}${r.role ? ` ${ROLE_ES[r.role]}` : ''}`.slice(0, 40), type: 'custom', map: 'SR', mode: 'any', sortrank: 0, startedFrom: 'blank',
    associatedChampions: [champKey], associatedMaps: [11], preferredItemSlots: [], uid: crypto.randomUUID(), blocks,
  };
  const others = (cur?.itemSets || []).filter((s) => !(String(s.title).startsWith('KBT ') && (s.associatedChampions || []).includes(champKey)));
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
    setStatus('off', 'LoL cerrado'); S.session = null; render(); return;
  }
  if (phase === 'ChampSelect') {
    try { onSelect(await lcu('GET', '/lol-champ-select/v1/session')); } catch { setStatus('client', 'Cliente abierto'); }
    return;
  }
  S.session = null;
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
  S.role = ROLE[me?.assignedPosition] || '';
  const foes = (s.theirTeam || []).map((p) => S.dd?.byKey?.[p.championId]?.id).filter(Boolean);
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
  const myName = g.activePlayer?.riotId || g.activePlayer?.summonerName;
  const me = g.allPlayers.find((p) => (p.riotId || p.summonerName) === myName) || g.allPlayers.find((p) => p.summonerName === g.activePlayer?.summonerName);
  if (!me) { render(); return; }
  const champ = idFromRaw(me.rawChampionName);
  const foes = g.allPlayers.filter((p) => p.team !== me.team).map((p) => idFromRaw(p.rawChampionName));
  getRec(champ, ROLE[me.position] || S.lastRole[champ] || '', foes);
  render();
}

// ---------- Pintar ----------
const itemsRow = (ids, cls = '', own = new Set(), next = 0, arrows = false) => ids.filter(Boolean).map((id, i) => `${i && arrows ? '<span class="arrow">›</span>' : ''}<img class="it ${cls} ${own.has(Number(id)) ? 'own' : ''} ${Number(id) === next ? 'next' : ''}" src="${itemImg(id)}" title="${esc(itemName(id))}" alt="${esc(itemName(id))}" onerror="this.style.visibility='hidden'">`).join('');
function runesHtml(pg) {
  const r = (id, cls) => { const [n, icon] = S.dict?.r?.[id] || [`Runa ${id}`, '']; return icon ? `<img class="${cls}" src="${IMG}/img/${icon}" title="${esc(n)}" alt="${esc(n)}" onerror="this.style.visibility='hidden'">` : `<span class="small muted">${esc(n)}</span>`; };
  return `<div class="row">${r(pg.keys[0], 'rune-key')}${pg.keys.slice(1).map((id) => r(id, 'rune')).join('')}<i class="sep"></i>${pg.subs.map((id) => r(id, 'rune')).join('')}</div>`;
}
function recHtml(own = new Set(), inGame = false) {
  const r = S.rec;
  if (S.recErr && !r) return `<div class="empty"><b>No hay recomendación</b>${esc(S.recErr)}</div>`;
  if (!r) return `<div class="empty"><b>Preparando la recomendación…</b></div>`;
  const next = [...r.core, r.boots, ...r.situational.map((x) => x.id)].find((id) => id && !own.has(Number(id))) || 0;
  const spells = r.spells.map((id) => { const [n, img] = S.dict?.s?.[id] || [`Hechizo ${id}`, '']; return img ? `<img class="it" src="${IMG}/${S.dd?.ver}/img/spell/${img}" title="${esc(n)}" alt="${esc(n)}" onerror="this.style.visibility='hidden'">` : esc(n); }).join('');
  const head = `<div class="head"><img src="${champImg(r.champ)}" alt="" onerror="this.style.visibility='hidden'"><div>
      <h2>${esc(r.champ)}${r.role ? ` · ${ROLE_ES[r.role]}` : ''}</h2>
      <p>${r.games} partidas guardadas con este campeón · <span class="conf-${r.confidence}">confianza ${r.confidence}</span>${S.recBusy ? ' · actualizando…' : ''}</p>
    </div>
    ${!inGame ? `<div class="actions">
      <button class="gold" data-apply="all">Aplicar todo</button>
      <button class="line" data-apply="runes" ${r.runePage ? '' : 'disabled'}>Runas</button>
      ${S.mode === 'select' ? `<button class="line" data-apply="spells" ${r.spells.length === 2 ? '' : 'disabled'}>Hechizos</button>` : ''}
      <button class="line" data-apply="items">Set de objetos</button>
    </div>` : ''}</div>`;
  const rivals = `${r.enemies.list.length > 1 ? `<div class="card"><h3>Daño rival</h3><div class="dmg"><span class="ad" style="width:${r.enemies.ad}%">${r.enemies.ad}% físico</span><span class="ap" style="width:${r.enemies.ap}%">${r.enemies.ap}% mágico</span></div></div>` : ''}
    ${r.tips.length ? `<ul class="tips">${r.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}`;
  const objs = `<div class="card"><h3>Objetos <small>${inGame ? 'el marcado es tu próxima compra' : 'núcleo en orden de compra'}</small></h3>
      ${r.core.length ? `<div class="row">${itemsRow(r.core, '', own, next, true)}</div>` : '<p class="muted small">Aún sin datos de objetos para este campeón.</p>'}
      ${r.later.length ? `<div class="row"><span class="why">Después:</span>${itemsRow(r.later, 'sm', own)}</div>` : ''}
    </div>
    ${r.situational.length || r.vs.length ? `<div class="card"><h3>Según los rivales</h3>
      ${r.situational.map((x) => `<div class="row">${itemsRow([x.id], '', own, next)}<span class="name">${esc(itemName(x.id))}</span><span class="why">${esc(x.why)}</span></div>`).join('')}
      ${r.vs.map((x) => `<div class="row">${itemsRow([x.id], '', own)}<span class="name">${esc(itemName(x.id))}</span><span class="why">ganó ${x.w} de ${x.g} contra ellos</span></div>`).join('')}
    </div>` : ''}`;
  const kit = `<div class="card"><h3>Botas y hechizos</h3><div class="row">${r.boots ? itemsRow([r.boots], '', own, next) + `<span class="why">${esc(r.bootsWhy)}</span>` : '<span class="muted small">Sin datos de botas</span>'}</div>${spells ? `<div class="row">${spells}</div>` : ''}</div>
    ${!inGame && r.runes ? `<div class="card"><h3>Runas <small>${r.runes.n} partidas · ${r.runes.wr}% victorias</small></h3>${runesHtml(r.runes)}${r.shards.length ? `<div class="shards">${r.shards.map((id) => `<span>${esc(S.dict?.f?.[id] || id)}</span>`).join('')}</div>` : ''}</div>` : ''}`;
  return inGame
    ? `${head}<div class="rec two"><div>${objs}</div><div>${kit}${rivals}</div></div>`
    : `${head}<div class="rec"><div>${rivals}</div><div>${objs}</div><div>${kit}</div></div>`;
}
function gameHtml() {
  const g = S.game;
  const myName = g.activePlayer?.riotId || g.activePlayer?.summonerName;
  const me = g.allPlayers.find((p) => (p.riotId || p.summonerName) === myName);
  const own = new Set((me?.items || []).map((x) => x.itemID));
  const foes = g.allPlayers.filter((p) => me && p.team !== me.team);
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
  if (armor >= 3) notes.push(`Los rivales ya tienen ${armor} objetos con armadura: si haces daño físico, mira penetración de armadura.`);
  if (mr >= 3) notes.push(`Los rivales ya tienen ${mr} objetos con resistencia mágica: si haces daño mágico, mira penetración mágica.`);
  if (heal >= 2) notes.push('Varios rivales se curan con sus objetos: Heridas graves te vendrá bien.');
  return `<div class="ingame"><aside>
    <div class="card"><h3>Tu oro <small><span class="gold-num">${Math.floor(g.activePlayer?.currentGold || 0)}</span></small></h3>
      <div class="row">${itemsRow((me?.items || []).map((x) => x.itemID), 'sm')}</div></div>
    ${notes.length ? `<ul class="tips">${notes.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    <div class="card"><h3>Rivales y sus objetos</h3>
      ${foes.map((p) => { const id = idFromRaw(p.rawChampionName); return `<div class="foe"><img src="${champImg(id)}" alt="${esc(id)}" title="${esc(id)}" onerror="this.style.visibility='hidden'"><div class="row">${itemsRow((p.items || []).map((x) => x.itemID), 'sm')}</div></div>`; }).join('')}
    </div></aside><div>${recHtml(own, true)}</div></div>`;
}
function render() {
  let h;
  if (S.game) h = gameHtml();
  else if (S.mode === 'select') h = S.champKey ? recHtml() : '<div class="empty"><b>Selección de campeón</b>Elige o marca tu campeón y aquí aparecerá qué runas llevar y qué comprar según los rivales.</div>';
  else if (S.mode === 'off') h = '<div class="empty"><b>Abre el LoL</b>La app detecta sola la selección de campeón y la partida.</div>';
  else h = S.rec ? `${'<p class="note">Última recomendación. Se actualizará en la próxima selección de campeón.</p>'}${recHtml()}` : '<div class="empty"><b>Todo listo</b>Cuando entres en la selección de campeón aparecerá aquí la recomendación.</div>';
  if (h !== S.html) { S.html = h; $('view').innerHTML = h; }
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
