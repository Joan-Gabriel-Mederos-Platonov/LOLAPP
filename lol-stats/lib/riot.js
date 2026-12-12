const KEY = () => process.env.RIOT_API_KEY;
const PLATFORM = () => process.env.RIOT_PLATFORM || 'euw1';
const REGION = () => process.env.RIOT_REGION || 'europe';

// Clave de desarrollo: 100 peticiones / 2 min -> una cada 1.25 s
const SPACING_MS = 1250;
let last = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function riot(host, path, retries = 2) {
  const wait = last + SPACING_MS - Date.now();
  if (wait > 0) await sleep(wait);
  last = Date.now();
  const res = await fetch(`https://${host}.api.riotgames.com${path}`, {
    headers: { 'X-Riot-Token': KEY() },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 429 && retries > 0) {
    await sleep(Math.min(Number(res.headers.get('retry-after')) || 5, 8) * 1000);
    return riot(host, path, retries - 1);
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Riot ${res.status} en ${path}`);
  return res.json();
}

export const getAccount = (name, tag) =>
  riot(REGION(), `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(name)}/${encodeURIComponent(tag)}`);

export const getLeagueEntries = (puuid) =>
  riot(PLATFORM(), `/lol/league/v4/entries/by-puuid/${puuid}`);

export const getMatchIds = (puuid, startTimeSec, start = 0) =>
  riot(REGION(), `/lol/match/v5/matches/by-puuid/${puuid}/ids?startTime=${startTimeSec}&start=${start}&count=100`);

export const getMatch = (id) => riot(REGION(), `/lol/match/v5/matches/${id}`);

// Línea de tiempo de una partida (de aquí sale el orden de habilidades de los 10 jugadores)
export const getTimeline = (id) => riot(REGION(), `/lol/match/v5/matches/${id}/timeline`);

// Solo para diagnóstico: ids de partidas de un modo concreto
export const getMatchIdsByQueue = (puuid, startTimeSec, queue, start = 0) =>
  riot(REGION(), `/lol/match/v5/matches/by-puuid/${puuid}/ids?startTime=${startTimeSec}&queue=${queue}&start=${start}&count=100`);

// Top 3 de maestría de campeones
export const getTopMastery = (puuid) =>
  riot(PLATFORM(), `/lol/champion-mastery/v4/champion-masteries/by-puuid/${puuid}/top?count=3`);

// Partida en vivo (404 = no está jugando)
export const getActiveGame = (puuid) =>
  riot(PLATFORM(), `/lol/spectator/v5/active-games/by-summoner/${puuid}`);
