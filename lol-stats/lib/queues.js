export const QUEUES = {
  420: 'Solo/Dúo',
  440: 'Flex',
  400: 'Normal Draft',
  430: 'Normal a ciegas',
  480: 'Swiftplay',
  490: 'Normal rápida',
  450: 'ARAM',
  1700: 'Arena',
  1900: 'URF',
  700: 'Clash',
};
export const queueName = (id) => QUEUES[id] || `Cola ${id}`;

export const TIERS = ['IRON','BRONZE','SILVER','GOLD','PLATINUM','EMERALD','DIAMOND','MASTER','GRANDMASTER','CHALLENGER'];
export const TIER_ES = {
  IRON: 'Hierro', BRONZE: 'Bronce', SILVER: 'Plata', GOLD: 'Oro', PLATINUM: 'Platino',
  EMERALD: 'Esmeralda', DIAMOND: 'Diamante', MASTER: 'Maestro', GRANDMASTER: 'Gran Maestro', CHALLENGER: 'Aspirante',
};
const DIV = { IV: 0, III: 1, II: 2, I: 3 };
// Valor numérico para ordenar elos
export function eloValue(e) {
  if (!e) return -1;
  return TIERS.indexOf(e.tier) * 1000 + (DIV[e.rank] ?? 0) * 250 + (e.leaguePoints || 0) / 4;
}
