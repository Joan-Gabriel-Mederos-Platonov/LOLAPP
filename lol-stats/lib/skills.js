// Orden de habilidades (KBT Builds): qué habilidad subir en cada nivel.
// Va en lol-stats/lib/skills.js. Lo usan /api/refresh (guardar) y lib/recommend.js (resumir).
//
// Riot lo da en el «timeline» de cada partida (eventos SKILL_LEVEL_UP). Una sola petición trae los 10 jugadores.
// Se guarda en match_builds.skills como texto: una letra por nivel, p. ej. «QEWQQRQEQEREEWWRWW».

const KEYS = ['', 'Q', 'W', 'E', 'R'];

// timeline de Riot -> { slot (0-9): 'QEW…' }. participantId 1-10 = posición 0-9 en info.participants
export function skillsFromTimeline(tl) {
  const out = {};
  for (const f of tl?.info?.frames || []) {
    for (const e of f.events || []) {
      if (e.type !== 'SKILL_LEVEL_UP' || e.levelUpType === 'EVOLVE') continue; // EVOLVE = evoluciones (Kha'Zix, Viktor…)
      const slot = (e.participantId || 0) - 1;
      const k = KEYS[e.skillSlot];
      if (slot < 0 || slot > 9 || !k) continue;
      out[slot] = (out[slot] || '') + k;
    }
  }
  for (const s of Object.keys(out)) out[s] = out[s].slice(0, 18);
  return out;
}

// Orden en que se terminan de subir Q, W y E («Q > E > W»), según los puntos de cada una en la partida
function maxOrder(s) {
  const n = { Q: 0, W: 0, E: 0 };
  const done = [];
  for (const c of s) if (c in n) { n[c]++; if (n[c] === 5) done.push(c); }
  // Si la partida acabó antes de subir todo, se completa por puntos
  for (const c of ['Q', 'W', 'E'].sort((a, b) => n[b] - n[a])) if (!done.includes(c)) done.push(c);
  return done.join('');
}

// rows: filas de match_builds con { skills, win, w (peso) }. Devuelve { order: ['Q','E','W'], first: 'QWE', path: 'Q…', n, wr } o null
export function summarizeSkills(rows) {
  const data = rows.filter((r) => typeof r.skills === 'string' && r.skills.length >= 9);
  if (data.length < 3) return null;
  const W = data.reduce((a, r) => a + (r.w || 1), 0);
  const WR = data.reduce((a, r) => a + (r.win ? r.w || 1 : 0), 0) / W;
  // Mitad «lo más habitual», mitad «winrate suavizado», como el resto del recomendador
  const best = (keyFn, list) => {
    const m = {};
    for (const r of list) { const k = keyFn(r); if (!k) continue; const o = (m[k] ||= { k, g: 0, w: 0, n: 0, nw: 0 }); o.g += r.w || 1; o.n++; if (r.win) { o.w += r.w || 1; o.nw++; } }
    const tot = list.reduce((a, r) => a + (r.w || 1), 0) || 1;
    return Object.values(m).map((o) => ({ ...o, score: 0.6 * (o.g / tot) + 0.4 * ((o.w + 4 * WR) / (o.g + 4)) })).sort((a, b) => b.score - a.score)[0];
  };
  const pr = best((r) => (r.skills.length >= 13 ? maxOrder(r.skills) : null), data) || best((r) => maxOrder(r.skills), data);
  const same = data.filter((r) => maxOrder(r.skills) === pr.k);
  // Camino nivel a nivel: en cada nivel la habilidad más subida por los que siguieron el mismo camino hasta ahí
  let cand = same;
  let path = '';
  for (let lv = 0; lv < 18; lv++) {
    const m = {};
    for (const r of cand) { const c = r.skills[lv]; if (c) m[c] = (m[c] || 0) + (r.w || 1); }
    const top = Object.entries(m).sort((a, b) => b[1] - a[1])[0];
    if (!top) break;
    path += top[0];
    const next = cand.filter((r) => r.skills[lv] === top[0]);
    if (next.length >= 2) cand = next;
  }
  return { order: pr.k.split(''), first: path.slice(0, 3), path, n: pr.n, wr: pr.n ? Math.round((100 * pr.nw) / pr.n) : 0, total: data.length };
}
