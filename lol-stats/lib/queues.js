// Solo se guardan y muestran estos modos (en este orden)
export const ALLOWED_QUEUES = [420, 440];
export const QUEUES = {
  420: 'Solo/Dúo',
  440: 'Flex',
};
export const queueName = (id) => QUEUES[id] || `Cola ${id}`;

export const TIERS = ['IRON','BRONZE','SILVER','GOLD','PLATINUM','EMERALD','DIAMOND','MASTER','GRANDMASTER','CHALLENGER'];
export const TIER_ES = {
  IRON: 'Hierro', BRONZE: 'Bronce', SILVER: 'Plata', GOLD: 'Oro', PLATINUM: 'Platino',
  EMERALD: 'Esmeralda', DIAMOND: 'Diamante', MASTER: 'Maestro', GRANDMASTER: 'Gran Maestro', CHALLENGER: 'Aspirante',
};
const DIV = { IV: 0, III: 1, II: 2, I: 3 };
const APEX_TIERS = ['MASTER', 'GRANDMASTER', 'CHALLENGER'];

// Valor numérico para ordenar elos y calcular distancia real en LP
export function eloValue(e) {
  if (!e) return -1;
  const tierIdx = TIERS.indexOf(e.tier);
  if (tierIdx === -1) return -1;
  if (APEX_TIERS.includes(e.tier)) {
    return 2800 + (e.leaguePoints || 0);
  }
  return tierIdx * 400 + (DIV[e.rank] ?? 0) * 100 + (e.leaguePoints || 0);
}
