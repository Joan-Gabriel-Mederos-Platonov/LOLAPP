const KEY = () => process.env.RIOT_API_KEY;
const PLATFORM = () => process.env.RIOT_PLATFORM || 'euw1';
const REGION = () => process.env.RIOT_REGION || 'europe';

// Límites de la clave personal de Riot: 20 por segundo y 100 cada 2 minutos.
// - Ritmo lento (por defecto): una petición cada 1,25 s, como siempre (cron, descargas grandes, copias de builds).
// - Ritmo rápido ({ fast: true }): solo para el botón «Actualizar» (pocas peticiones, respuesta al momento).
// En los dos casos se lleva la cuenta de la ventana de 2 min y se deja margen para otras peticiones simultáneas.
const SPACING_MS = 1250;
const PER_SEC = 12; // por debajo de 20/s
const PER_2MIN = 80; // por debajo de 100/2min (margen para el cron u otra instancia)
let last = 0;
let blockedUntil = 0;
const stamps = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function slot(fast) {
  for (;;) {
    const now = Date.now();
    while (stamps.length && now - stamps[0] >= 120_000) stamps.shift();
    if (now < blockedUntil) { await sleep(blockedUntil - now); continue; }
    if (!fast && last + SPACING_MS > now) { await sleep(last + SPACING_MS - now); continue; }
    if (stamps.length >= PER_2MIN) { await sleep(stamps[0] + 120_000 - now + 5); continue; }
    const s1 = stamps.length - PER_SEC;
    if (s1 >= 0 && now - stamps[s1] < 1000) { await sleep(stamps[s1] + 1000 - now + 5); continue; }
    stamps.push(now);
    if (!fast) last = now;
    return;
  }
}

// Peticiones que quedan libres en la ventana de 2 min (para que el botón no se pase)
export function riotRoom() {
  const now = Date.now();
  while (stamps.length && now - stamps[0] >= 120_000) stamps.shift();
  return PER_2MIN - stamps.length;
}

async function riot(host, path, opts = {}, retries = 2) {
  await slot(!!opts.fast);
  const res = await fetch(`https://${host}.api.riotgames.com${path}`, {
    headers: { 'X-Riot-Token': KEY() },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 429 && retries > 0) {
    const wait = Math.min(Number(res.headers.get('retry-after')) || 5, 8) * 1000;
    blockedUntil = Math.max(blockedUntil, Date.now() + wait); // todas las peticiones de esta instancia esperan
    return riot(host, path, opts, retries - 1);
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Riot ${res.status} en ${path}`);
  return res.json();
}

export const getAccount = (name, tag) =>
  riot(REGION(), `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(name)}/${encodeURIComponent(tag)}`);

export const getLeagueEntries = (puuid, opts) =>
  riot(PLATFORM(), `/lol/league/v4/entries/by-puuid/${puuid}`, opts);

export const getMatchIds = (puuid, startTimeSec, start = 0, opts) =>
  riot(REGION(), `/lol/match/v5/matches/by-puuid/${puuid}/ids?startTime=${startTimeSec}&start=${start}&count=100`, opts);

export const getMatch = (id, opts) => riot(REGION(), `/lol/match/v5/matches/${id}`, opts);

// Línea de tiempo de una partida (de aquí sale el orden de habilidades de los 10 jugadores)
export const getTimeline = (id) => riot(REGION(), `/lol/match/v5/matches/${id}/timeline`);

// Solo para diagnóstico: ids de partidas de un modo concreto
export const getMatchIdsByQueue = (puuid, startTimeSec, queue, start = 0) =>
  riot(REGION(), `/lol/match/v5/matches/by-puuid/${puuid}/ids?startTime=${startTimeSec}&queue=${queue}&start=${start}&count=100`);

// Top 3 de maestría de campeones
export const getTopMastery = (puuid) =>
  riot(PLATFORM(), `/lol/champion-mastery/v4/champion-masteries/by-puuid/${puuid}/top?count=3`);

// Partida en vivo (404 = no está jugando)
export const getActiveGame = (puuid, opts) =>
  riot(PLATFORM(), `/lol/spectator/v5/active-games/by-summoner/${puuid}`, opts);
