// Quién está jugando ahora mismo (spectator-v5). Lo usan /api/live (cada pocos minutos, ritmo lento)
// y /api/refresh (botón «Actualizar», ritmo rápido). El resultado se guarda en meta.live y se comparte entre visitantes.
import { getActiveGame } from '@/lib/riot';

export async function readLive(sb) {
  const { data: c } = await sb.from('meta').select('value').eq('key', 'live').maybeSingle();
  try { return c ? JSON.parse(c.value) : null; } catch { return null; }
}

// fast: ritmo rápido (botón). deadline: hora límite (ms); si se acaba, se guarda lo comprobado y lo demás se queda como estaba.
export async function checkLive(sb, { fast = false, deadline = Date.now() + 40_000, players = null } = {}) {
  const list = players || (await sb.from('players').select('id,puuid').not('puuid', 'is', null)).data || [];
  const prev = (await readLive(sb))?.live || {};
  const live = {};
  let complete = true;
  // En el ritmo rápido se preguntan 4 cuentas a la vez (el límite de Riot lo controla lib/riot.js)
  const step = fast ? 4 : 1;
  for (let i = 0; i < list.length; i += step) {
    if (Date.now() > deadline) {
      complete = false;
      for (const p of list.slice(i)) if (prev[p.id]) live[p.id] = prev[p.id];
      break;
    }
    await Promise.all(list.slice(i, i + step).map(async (p) => {
      const g = await getActiveGame(p.puuid, { fast }).catch(() => null);
      if (!g) return;
      const me = (g.participants || []).find((x) => x.puuid === p.puuid);
      live[p.id] = { champ: me?.championId || null, queue: g.gameQueueConfigId || null, start: g.gameStartTime || null };
    }));
  }
  // Si no dio tiempo a mirar a todos, la hora no se renueva del todo: así /api/live volverá a comprobar pronto
  const out = { at: complete ? Date.now() : Date.now() - 120_000, live };
  await sb.from('meta').upsert({ key: 'live', value: JSON.stringify(out) });
  return out;
}
