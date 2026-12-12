// Recomendador de builds: objetos, botas, runas y hechizos para un campeón según los rivales.
// Va en lol-stats/lib/recommend.js. Lo usa /api/recommend (y en la fase 2, la app de escritorio).
//
// Mezcla dos cosas:
//  1) DATOS: las builds de los 10 jugadores de cada partida clasificatoria guardada (tabla match_builds).
//     Pesan más las partidas del mismo rol, las recientes y las que tuvieron rivales parecidos.
//     Si el campeón tiene pocas partidas, se completa con campeones parecidos (misma clase y daño).
//  2) REGLAS: según los rivales (daño físico/mágico, curaciones, tanques, control) se proponen
//     botas y objetos situacionales. Así funciona aunque todavía haya pocas partidas.
import { unpackBuild, SHARDS } from '@/lib/builds';
import { summarizeSkills } from '@/lib/skills';

export const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];

// Campeones con mucha curación (para Heridas graves) y con mucho control (para Mercurio / Tenacidad)
const HEALERS = new Set(['aatrox', 'soraka', 'yuumi', 'vladimir', 'sylas', 'warwick', 'drmundo', 'swain', 'nami', 'sona', 'illaoi', 'briar', 'olaf', 'trundle', 'fiora', 'nasus', 'senna', 'milio', 'maokai', 'zac', 'gwen', 'renekton', 'sett', 'volibear', 'irelia', 'samira', 'kayn', 'seraphine', 'redkayn', 'belveth', 'udyr', 'ambessa']);
const CC = new Set(['leona', 'nautilus', 'morgana', 'lissandra', 'sejuani', 'amumu', 'ashe', 'rell', 'thresh', 'alistar', 'maokai', 'zac', 'rammus', 'skarner', 'annie', 'veigar', 'neeko', 'ornn', 'malphite', 'sion', 'taric', 'braum', 'galio', 'nunu', 'zyra', 'lux', 'blitzcrank', 'pyke', 'jax', 'poppy', 'vi', 'warwick', 'lulu', 'karma', 'bard', 'rakan', 'twistedfate', 'cassiopeia', 'syndra', 'mordekaiser', 'renata', 'milio', 'xinzhao', 'nocturne', 'jarvaniv', 'leesin', 'wukong', 'monkeyking', 'hecarim', 'tahmkench']);
// Botas de respaldo si Riot no da la lista: Grebas de acero y Botas de Mercurio
const ARMOR_BOOTS = 3047, MR_BOOTS = 3111;
const TENACITY_SHARD = 5013;

const low = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
const vkey = (v) => String(v || '').split('.').map((n) => n.padStart(3, '0')).join('.');

// Perfil de los rivales a partir de las fichas de Riot
export function enemyProfile(enemies, dd) {
  let ad = 0, ap = 0;
  const healers = [], tanks = [], cc = [], known = [];
  for (const e of enemies) {
    const c = dd?.champs?.[low(e)];
    if (!c) continue;
    known.push(c.id);
    const tot = c.a + c.m || 1;
    ad += c.a / tot; ap += c.m / tot;
    if (HEALERS.has(low(c.id))) healers.push(c.id);
    if (c.tags.includes('Tank') || c.d >= 8) tanks.push(c.id);
    if (CC.has(low(c.id)) || c.tags.includes('Tank')) cc.push(c.id);
  }
  const n = known.length;
  return { n, ad: n ? ad / n : 0.5, ap: n ? ap / n : 0.5, healers, tanks, cc, known };
}

// Qué estadísticas suele llevar el campeón (de sus objetos en los datos o, si no hay, de su clase)
function champStats(champ, rows, dd) {
  const c = dd?.champs?.[low(champ)];
  const count = {};
  let tot = 0;
  for (const r of rows) for (const id of r.b.items) {
    const it = dd?.items?.[id];
    if (!it || it.k !== 'c') continue;
    for (const t of it.t) count[t] = (count[t] || 0) + r.w;
    tot += r.w;
  }
  if (tot >= 3) {
    const share = (t) => (count[t] || 0) / tot;
    return { ap: share('SpellDamage') > share('Damage'), tank: share('Health') > 0.6 && share('SpellDamage') < 0.3 && share('Damage') < 0.3, crit: share('CriticalStrike') > 0.3 };
  }
  const tags = c?.tags || [];
  return { ap: c ? c.m > c.a : false, tank: tags[0] === 'Tank', crit: tags[0] === 'Marksman' };
}

// Campeones parecidos (misma clase principal y reparto de daño parecido), para cuando hay pocos datos
export function similarChamps(champ, dd, n = 8) {
  const c = dd?.champs?.[low(champ)];
  if (!c) return [];
  const dist = (x) => Math.abs(x.a - c.a) + Math.abs(x.m - c.m) + Math.abs(x.d - c.d) * 0.5 + (x.tags[1] === c.tags[1] ? 0 : 1);
  return Object.values(dd.champs).filter((x) => x.id !== c.id && x.tags[0] === c.tags[0]).sort((x, y) => dist(x) - dist(y)).slice(0, n).map((x) => x.id);
}

// rows: [{ champion, position, win, foes, build, game_start, skills? }] de match_builds
// mode: '' = Grieta del Invocador; 'aram' = Abismo de los Lamentos (solo objetos y hechizos que existen allí)
export function recommend({ champ, role, enemies = [], rows = [], dd, mode = '' }) {
  const aram = mode === 'aram';
  if (aram) role = '';
  const prof = enemyProfile(enemies, dd);
  const foeSet = new Set(prof.known.map(low));
  const self = low(champ);
  // Parches presentes en los datos: los 2 más nuevos pesan entero; los anteriores, menos
  const patches = [...new Set(rows.map((r) => (r.build || '').split('|')[0]).filter(Boolean))].sort((a, b) => vkey(b).localeCompare(vkey(a)));
  const fresh = new Set(patches.slice(0, 2));

  const data = [];
  const skillRows = []; // orden de habilidades: solo partidas de este campeón
  let own = 0, ownRole = 0;
  for (const r of rows) {
    const b = unpackBuild(r.build);
    if (!b) continue;
    const mine = low(r.champion) === self;
    const sameRole = !role || !r.position || r.position === role;
    const overlap = (r.foes || '').split('.').filter((f) => foeSet.has(low(f))).length;
    let w = mine ? 1 : 0.3;
    if (aram && r.queue_id !== 450) w *= 0.35; // en ARAM, las partidas de la Grieta solo rellenan si faltan datos
    w *= !role ? 1 : r.position === role ? 1 : r.position ? 0.3 : 0.7;
    w *= fresh.has(b.v) ? 1 : 0.6;
    w *= 1 + 0.5 * overlap;
    if (mine && (!aram || r.queue_id === 450)) { own++; if (sameRole) ownRole++; }
    data.push({ b, win: !!r.win, w, overlap });
    if (mine && r.skills && (!aram || r.queue_id === 450)) skillRows.push({ skills: r.skills, win: !!r.win, w: sameRole ? (fresh.has(b.v) ? 1 : 0.6) : 0.3, role: r.position });
  }
  const W = data.reduce((a, r) => a + r.w, 0) || 1;
  const WR = data.reduce((a, r) => a + (r.win ? r.w : 0), 0) / W || 0.5;

  // Puntuación: mitad «lo que más se hace», mitad «winrate suavizado» (pocas partidas no engañan)
  const agg = (keyFn) => {
    const m = {};
    for (const r of data) for (const k of keyFn(r)) {
      if (k == null) continue;
      const o = (m[k] ||= { k, g: 0, w: 0, n: 0, nw: 0, pos: 0 });
      o.g += r.w; if (r.win) o.w += r.w; o.n++; if (r.win) o.nw++;
    }
    for (const o of Object.values(m)) o.score = 0.5 * (o.g / W) + 0.5 * ((o.w + 4 * WR) / (o.g + 4));
    return Object.values(m).sort((a, b) => b.score - a.score);
  };
  const kind = (id) => dd?.items?.[id]?.k || 'o';
  const avail = (id) => dd?.items?.[id] && !(aram ? dd.items[id].xa : dd.items[id].x);
  const ok = avail;
  const spellOk = (id) => { const m = dd?.spells?.[id]?.m; return !m || !m.length || m.includes(aram ? 'ARAM' : 'CLASSIC'); };

  // Runas: la página completa (principal + secundaria) más valorada, y la segunda opción
  // (las runas secundarias van en el orden de sus filas, que es el que pide el cliente del LoL)
  const pages = agg((r) => [`${r.b.pri}.${r.b.keys.join('.')}|${r.b.sub}.${r.b.subs.join('.')}`]);
  const pageOf = (key) => {
    if (!key) return null;
    const [a, b] = key.k.split('|').map((s) => s.split('.').map(Number));
    return { pri: a[0], keys: a.slice(1), sub: b[0], subs: b.slice(1), n: key.n, wr: key.n ? Math.round((100 * key.w) / key.g) : 0 };
  };
  const shards = agg((r) => [r.b.shards.join('.')]);
  let shardIds = shards[0] ? shards[0].k.split('.').map(Number) : [];
  const spells = agg((r) => (r.b.spells.length === 2 && r.b.spells.every(spellOk) ? [r.b.spells.join('.')] : []));

  // Objetos: valoración de cada objeto terminado y orden habitual de compra (posición media en el inventario)
  const order = {};
  for (const r of data) r.b.items.forEach((id, i) => { const o = (order[id] ||= { s: 0, n: 0 }); o.s += i; o.n++; });
  const avgPos = (id) => (order[id] ? order[id].s / order[id].n : 9);
  const items = agg((r) => [...new Set(r.b.items.filter((id) => kind(id) === 'c' && ok(id)))]);
  const boots = agg((r) => [r.b.items.find((id) => kind(id) === 'b' && ok(id))]);
  const core = items.slice(0, 3).map((x) => Number(x.k)).sort((a, b) => avgPos(a) - avgPos(b));
  const later = items.slice(3, 6).map((x) => Number(x.k));

  // ---------- Reglas según los rivales ----------
  const tips = [];
  const situational = [];
  const st = champStats(champ, data, dd);
  const has = (id, t) => (dd?.items?.[id]?.t || []).includes(t);
  const inData = (id) => items.find((x) => Number(x.k) === id);
  // Objetos candidatos: terminados, de la Grieta, que encajan con el tipo de daño del campeón
  const pool = Object.keys(dd?.items || {}).filter((id) => dd.items[id].k === 'c' && avail(id)).map(Number);
  const fits = (id) => (st.tank ? has(id, 'Health') || has(id, 'Armor') || has(id, 'SpellBlock') : st.ap ? has(id, 'SpellDamage') : has(id, 'Damage') || has(id, 'AttackSpeed') || has(id, 'CriticalStrike'));
  const pick = (test, why, n = 1) => {
    const cands = pool.filter((id) => test(id) && fits(id) && !core.includes(id) && !situational.some((s) => s.id === id));
    // Primero los que ya se han usado con este campeón (mejor valorados), luego el resto
    cands.sort((a, b) => (inData(b)?.score || 0) - (inData(a)?.score || 0));
    for (const id of cands.slice(0, n)) situational.push({ id, why });
  };
  const n = prof.n;
  if (n) {
    if (prof.healers.length) {
      tips.push(`Se curan mucho: ${prof.healers.join(', ')}. Compra pronto un objeto con Heridas graves.`);
      pick((id) => dd.items[id].gw, 'Heridas graves contra curaciones');
    }
    if (n < 2) {
      // Con un solo rival conocido no se puede saber el daño del equipo
    } else if (prof.ap >= 0.6) {
      tips.push(`Mucho daño mágico en su equipo (${Math.round(prof.ap * 100)} %). Prioriza resistencia mágica.`);
      pick((id) => has(id, 'SpellBlock'), 'Resistencia mágica');
    } else if (prof.ad >= 0.65) {
      tips.push(`Mucho daño físico en su equipo (${Math.round(prof.ad * 100)} %). Prioriza armadura.`);
      pick((id) => has(id, 'Armor'), 'Armadura');
    } else {
      tips.push('Daño repartido entre físico y mágico: mira quién va más fuerte en la partida antes de elegir defensas.');
    }
    if (prof.tanks.length >= 2 && !st.tank) {
      tips.push(`Tienen varios tanques (${prof.tanks.join(', ')}). Te hará falta penetración.`);
      pick((id) => has(id, st.ap ? 'MagicPenetration' : 'ArmorPenetration'), st.ap ? 'Penetración mágica contra tanques' : 'Penetración de armadura contra tanques');
    }
    if (prof.cc.length >= 3) {
      tips.push(`Mucho control (${prof.cc.slice(0, 4).join(', ')}). Tenacidad o Botas de Mercurio ayudan.`);
      if (!shardIds.includes(TENACITY_SHARD) && shardIds.length === 3) shardIds = [shardIds[0], shardIds[1], TENACITY_SHARD];
    }
  }

  // Botas: las del grupo, pero si los rivales piden otras, se cambian
  const bootIds = boots.map((x) => Number(x.k));
  const bootWith = (tag, fallback) => bootIds.find((id) => has(id, tag))
    || (avail(fallback) ? fallback : Object.keys(dd?.items || {}).map(Number).find((id) => dd.items[id].k === 'b' && avail(id) && has(id, tag)))
    || fallback;
  let boot = bootIds[0] || null;
  let bootWhy = boot ? 'Las más usadas y con mejor resultado' : '';
  const marksman = st.crit || dd?.champs?.[self]?.tags?.[0] === 'Marksman';
  if (n >= 2 && !marksman) {
    if (prof.ap >= 0.6 || prof.cc.length >= 4) { const b = bootWith('SpellBlock', MR_BOOTS); if (b !== boot) { boot = b; bootWhy = 'Cambiadas por los rivales: daño mágico o mucho control'; } }
    else if (prof.ad >= 0.65) { const b = bootWith('Armor', ARMOR_BOOTS); if (b !== boot) { boot = b; bootWhy = 'Cambiadas por los rivales: mucho daño físico'; } }
  }

  // Objetos que mejor han ido contra estos rivales en concreto (partidas con al menos 2 de ellos)
  const vs = [];
  if (n >= 2) {
    const m = {};
    for (const r of data) if (r.overlap >= 2) for (const id of new Set(r.b.items.filter((x) => kind(x) === 'c' && ok(x)))) { const o = (m[id] ||= { id, g: 0, w: 0 }); o.g++; if (r.win) o.w++; }
    for (const o of Object.values(m)) if (o.g >= 3 && o.w / o.g >= 0.55 && !core.includes(o.id)) vs.push(o);
    vs.sort((a, b) => b.w / b.g - a.w / a.g || b.g - a.g);
  }

  const page = pageOf(pages[0]);
  const conf = ownRole >= 40 ? 'alta' : ownRole >= 10 ? 'media' : 'baja';
  if (!data.length) tips.unshift(`Aún no hay partidas guardadas con ${champ} ni con campeones parecidos: de momento solo hay consejos según los rivales.`);
  else if (own < 5 && !aram) tips.unshift(own ? `Solo hay ${own} partidas guardadas con ${champ}: se ha completado con campeones parecidos.` : `Aún no hay partidas guardadas con ${champ}: se usa lo que funciona con campeones parecidos.`);
  if (aram && own < 5) tips.unshift(`ARAM: aún hay pocas partidas de ARAM con ${champ}. Se completa con lo que funciona en la Grieta, quitando los objetos y hechizos que no existen en ARAM.`);

  return {
    champ, role: role || null, games: own, gamesRole: ownRole, total: data.length, confidence: conf,
    enemies: { list: prof.known, ad: Math.round(prof.ad * 100), ap: Math.round(prof.ap * 100), healers: prof.healers, tanks: prof.tanks, cc: prof.cc },
    runes: page, runes2: pageOf(pages[1]), shards: shardIds,
    // Formato listo para el cliente del LoL (la app de escritorio lo aplicará tal cual)
    runePage: page ? { primaryStyleId: page.pri, subStyleId: page.sub, selectedPerkIds: [...page.keys, ...page.subs, ...shardIds] } : null,
    spells: spells[0] ? spells[0].k.split('.').map(Number) : aram ? aramSpells(dd) : [],
    mode: aram ? 'aram' : '',
    boots: boot, bootsWhy: bootWhy,
    core, later: later.filter((id) => !situational.some((s) => s.id === id)),
    situational: situational.slice(0, 4),
    vs: vs.slice(0, 4).map((o) => ({ id: o.id, g: o.g, w: o.w })),
    // Orden de habilidades (necesita habilidades.sql): primero las del mismo rol; si hay pocas, todas las del campeón
    skills: summarizeSkills(role && skillRows.filter((x) => x.role === role).length >= 5 ? skillRows.filter((x) => x.role === role) : skillRows),
    tips,
  };
}

// Sin datos de ARAM: Destello + Marca (bola de nieve) si existen en ese modo según Riot; si no, los dos primeros válidos
function aramSpells(dd) {
  const okA = (id) => (dd?.spells?.[id]?.m || []).includes('ARAM');
  const pref = [4, 32, 14, 7, 6, 3, 21].filter(okA);
  return pref.slice(0, 2);
}

// Nombres e iconos solo de lo que se va a pintar
export function recDict(rec, dd) {
  const ids = { i: new Set(), r: new Set(), s: new Set() };
  [...rec.core, ...rec.later, rec.boots, ...rec.situational.map((x) => x.id), ...rec.vs.map((x) => x.id)].filter(Boolean).forEach((id) => ids.i.add(id));
  for (const pg of [rec.runes, rec.runes2]) if (pg) [pg.pri, pg.sub, ...pg.keys, ...pg.subs].forEach((id) => ids.r.add(id));
  rec.spells.forEach((id) => ids.s.add(id));
  return {
    i: Object.fromEntries([...ids.i].map((id) => [id, dd?.items?.[id]?.n || `Objeto ${id}`])),
    r: Object.fromEntries([...ids.r].map((id) => [id, dd?.runes?.[id] ? [dd.runes[id].n, dd.runes[id].i] : [`Runa ${id}`, '']])),
    s: Object.fromEntries([...ids.s].map((id) => [id, dd?.spells?.[id] ? [dd.spells[id].n, dd.spells[id].i] : [`Hechizo ${id}`, '']])),
    f: SHARDS,
  };
}
