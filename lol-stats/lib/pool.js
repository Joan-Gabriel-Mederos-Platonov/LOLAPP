// Recomendador de campeones de TU pool para la selección de campeón (app de escritorio KBT Builds).
// Va en lol-stats/lib/pool.js. Lo usa /api/pool.
//
// Para cada campeón de tu pool (maestría del cliente + lo que has jugado esta season) mezcla:
//  - Tus partidas con él (participants: solo Solo/Dúo, Flex y Ranked 5s), mejor si son en el mismo rol.
//  - Cómo le va a ese campeón en ese rol en todas las partidas guardadas (match_builds, los 10 jugadores).
//  - Cómo le va contra los rivales que ya se ven (match_builds.foes).
//  - Un pequeño extra por maestría (comodidad).
// Los porcentajes se «suavizan» hacia el 50 % cuando hay pocas partidas, para no fiarse de 2 victorias seguidas.

const low = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
const smooth = (w, g, k) => (w + k * 0.5) / (g + k);
const pct = (x) => Math.round(x * 100);

// rows: filas de match_builds {champion, position, win, foes}; own: filas de participants {champion, position, win}
export function rankPool({ pool, role, enemies = [], rows = [], own = [], dd, names = {} }) {
  const foeSet = enemies.map(low);
  const out = [];
  for (const p of pool) {
    const id = p.id;
    const l = low(id);
    const mine = own.filter((r) => low(r.champion) === l);
    const mineRole = role ? mine.filter((r) => r.position === role) : mine;
    const useOwn = mineRole.length >= 3 || !role ? mineRole : mine;
    const ow = useOwn.filter((r) => r.win).length, og = useOwn.length;

    const all = rows.filter((r) => low(r.champion) === l);
    const inRole = role ? all.filter((r) => r.position === role) : all;
    const share = all.length ? inRole.length / all.length : 0;
    const rw = inRole.filter((r) => r.win).length, rg = inRole.length;

    // Rendimiento contra cada rival visible (diferencia con su winrate normal)
    const base = all.length ? all.filter((r) => r.win).length / all.length : 0.5;
    const vs = [];
    for (const e of foeSet) {
      const m = all.filter((r) => String(r.foes || '').split('.').some((f) => low(f) === e));
      if (m.length < 3) continue;
      const w = m.filter((r) => r.win).length;
      vs.push({ e, g: m.length, w, d: (w + 10 * base) / (m.length + 10) - base }); // se acerca a su winrate normal si hay pocas
    }
    const vsDelta = vs.length ? vs.reduce((s, x) => s + x.d, 0) / vs.length : 0;

    // ¿Se juega en este rol? (si casi nadie lo lleva aquí y tú tampoco, baja mucho)
    const offRole = role && all.length >= 20 && share < 0.1 && mineRole.length === 0;
    const mastery = Math.min(0.03, Math.log10(Math.max(1, p.pts || 1)) / 200);
    const ownPart = (smooth(ow, og, 5) - 0.5) * Math.min(1, og / 10);
    const rolePart = (smooth(rw, rg, 20) - 0.5) * 0.6;
    let score = 0.5 + ownPart + rolePart + vsDelta + mastery - (offRole ? 0.12 : 0);
    score = Math.max(0.3, Math.min(0.72, score));

    const why = [];
    if (og) why.push(`Tú: ${og} partida${og === 1 ? '' : 's'}${role && useOwn === mineRole ? ' en este rol' : ''}, ${pct(ow / og)}% victorias`);
    else why.push('Aún no tienes partidas clasificatorias guardadas con este campeón');
    if (rg >= 10) why.push(`En ${role ? 'este rol' : 'general'}: ${pct(rw / rg)}% en ${rg} partidas`);
    for (const x of vs.filter((v) => Math.abs(v.d) >= 0.03 && v.g >= 5).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 2)) {
      why.push(`Contra ${names[x.e] || x.e}: ${pct(x.w / x.g)}% en ${x.g} partidas (${x.d > 0 ? 'mejor' : 'peor'} de lo normal)`);
    }
    if (offRole) why.push('Casi nadie lo juega en este rol');
    // inRole: ¿encaja en el rol pedido? (lo juegan ahí al menos el 12 % de las veces, o tú lo has jugado ahí).
    // Si hay muy pocas partidas para saberlo, se mira la clase del campeón (tirador = ADC, apoyo = Support).
    let fit = true;
    if (role) {
      if (mineRole.length >= 2) fit = true;
      else if (all.length >= 15) fit = share >= 0.12;
      else fit = guessRole(p.tags, role);
    }
    out.push({ id, key: p.key || null, pts: p.pts || 0, lvl: p.lvl || 0, score: pct(score), og, ow, rg, rw, offRole, inRole: fit, why });
  }
  out.sort((a, b) => b.score - a.score || b.pts - a.pts);
  return out;
}

// Nombre bonito de los campeones rivales para los textos (zed → Zed, leesin → Lee Sin)
export function champNames(dd) {
  const n = {};
  for (const c of Object.values(dd?.champs || {})) n[low(c.id)] = c.n || c.id;
  return n;
}

// Con pocos datos: ¿la clase del campeón (Data Dragon) encaja con el rol? Si no se sabe, se deja pasar.
function guessRole(tags = [], role) {
  const main = tags[0] || '';
  if (role === 'BOTTOM') return main === 'Marksman' || tags.includes('Marksman');
  if (role === 'UTILITY') return main === 'Support' || tags.includes('Support') || main === 'Mage';
  if (main === 'Marksman' && role !== 'MIDDLE' && role !== 'TOP') return false;
  if (main === 'Support' && !tags.includes('Mage') && !tags.includes('Tank')) return false;
  return true;
}
