// Colas que se descargan y guardan. ARAM (450) se guarda solo para que KBT Builds aprenda: la web no lo muestra en ningún sitio
export const ALLOWED_QUEUES = [420, 440, 700, 400, 450];
export const WEB_QUEUES = ALLOWED_QUEUES.filter((q) => q !== 450);
export const TIERS = ['IRON','BRONZE','SILVER','GOLD','PLATINUM','EMERALD','DIAMOND','MASTER','GRANDMASTER','CHALLENGER'];
export const TIER_ES = { IRON:'Hierro', BRONZE:'Bronce', SILVER:'Plata', GOLD:'Oro', PLATINUM:'Platino', EMERALD:'Esmeralda', DIAMOND:'Diamante', MASTER:'Maestro', GRANDMASTER:'Gran Maestro', CHALLENGER:'Aspirante' };
const DV = { IV: 0, III: 100, II: 200, I: 300 };
export const eloValue = (e) => (e ? TIERS.indexOf(e.tier) * 400 + (e.tier==='MASTER'||e.tier==='GRANDMASTER'||e.tier==='CHALLENGER' ? 0 : DV[e.rank] || 0) + (e.leaguePoints || 0) : -1);
// Ranked 5s no tiene número fijo en Riot: /api/refresh lo detecta y las partidas se reúnen en esta cola virtual
export const R5_QUEUE = 9000;
export const MODE_KEY = { 420: 'RANKED_SOLO_5x5', 440: 'RANKED_FLEX_SR', 9000: 'RANKED_PREMADE_5x5' };
export const QUEUE_ORDER = [420, 440, 9000, 700, 400]; // orden de las columnas de modos
const NAMES = { 420: 'Solo/Dúo', 440: 'Flex', 9000: 'Ranked 5s', 700: 'Clash', 400: 'Normal', 450: 'ARAM' };
export const queueName = (q) => NAMES[q] || `Cola ${q}`;
