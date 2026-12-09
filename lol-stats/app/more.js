'use client';
import { Fragment, useEffect, useState } from 'react';
import { eloValue, MODE_KEY, R5_QUEUE, queueName } from '@/lib/queues';
import { TIER_COLOR, nick, pct, entry, tierName, Emblem, Avatar, avatarOf, avatarSrc, avatarBig, Wr, kdaOf, short, iconUrl, hide, heatStyle } from './ui';
import { LpChart, partnersOf } from './extras';
import { Empty } from './empty';
import { useDialog } from './a11y';

/* Secciones de la parte baja de la página y la ficha de jugador. Se descargan solo cuando se van a ver. */

const ROLE = { TOP: 'Top', JUNGLE: 'Jungla', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Soporte' };
const ROLE_KEYS = Object.keys(ROLE);
const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const kdaNum = (p) => (p.k + p.a) / Math.max(p.d, 1);
const topChamp = (p) => p.champs?.[0];
const favRole = (p) => {
  const r = Object.entries(p.roles || {}).sort((a, b) => b[1] - a[1])[0];
  return r ? ROLE[r[0]] || r[0] : null;
};

/* ---------- Horarios ---------- */
export function Hours({ players }) {
  const accs = players.flatMap((m) => [m, m.alt].filter(Boolean));
  const g = new Array(168).fill(0), w = new Array(168).fill(0);
  for (const p of accs) for (let i = 0; i < 168; i++) { g[i] += p.hg?.[i] || 0; w[i] += p.hw?.[i] || 0; }
  const max = Math.max(...g);
  if (!max) return <Empty title="Todavía no hay horarios" hint="El mapa se dibuja con la hora de cada partida descargada. Aparecerá en cuanto haya partidas." />;
  const slot = (i) => `${DAYS[Math.floor(i / 24)]} ${String(i % 24).padStart(2, '0')}:00`;
  const busiest = g.indexOf(max);
  let bestI = -1, bestV = -1;
  g.forEach((n, i) => { if (n >= 8 && w[i] / n > bestV) { bestV = w[i] / n; bestI = i; } });
  const dayT = DAYS.map((_, d) => g.slice(d * 24, d * 24 + 24).reduce((a, b) => a + b, 0));
  const hourT = Array.from({ length: 24 }, (_, h) => DAYS.reduce((a, _, d) => a + g[d * 24 + h], 0));
  const dayMax = Math.max(...dayT), hourMax = Math.max(...hourT);
  return (
    <div className="hours">
      <div className="hm">
        <div className="hm-grid" role="img" aria-label="Mapa de calor de partidas por día y hora">
          <span />
          {Array.from({ length: 24 }, (_, h) => <small key={h} className={`hm-h ${h % 6 === 0 ? 'm' : ''}`}>{h % 3 === 0 ? h : ''}</small>)}
          <small className="hm-th">Total</small>
          {DAYS.map((d, di) => (
            <Fragment key={d}>
              <small className="hm-d">{d.slice(0, 3)}</small>
              {Array.from({ length: 24 }, (_, h) => {
                const i = di * 24 + h, n = g[i];
                return <i key={h} className={i === busiest ? 'peak' : ''} style={{ opacity: n ? 0.2 + (0.8 * n) / max : 0.06 }} title={`${slot(i)} · ${n} partidas${n ? ` · ${pct(w[i], n)}% victorias` : ''}`} />;
              })}
              <span className="hm-tot"><b>{dayT[di]}</b><u style={{ width: `${(dayT[di] / dayMax) * 100}%` }} /></span>
            </Fragment>
          ))}
          <small className="hm-d">Hora</small>
          {hourT.map((n, h) => <span key={h} className="hm-hb" title={`${String(h).padStart(2, '0')}:00 · ${n} partidas`}><u style={{ height: `${Math.max(4, (n / hourMax) * 100)}%` }} /></span>)}
          <span />
        </div>
        <div className="hsum">
          <div><b>{slot(busiest)}</b><span>Franja más activa · {max} partidas</span></div>
          <div><b>{DAYS[dayT.indexOf(dayMax)]}</b><span>Día en que más se juega</span></div>
          <div><b>{hourT.indexOf(hourMax)}:00</b><span>Hora favorita del equipo</span></div>
          <div><b>{bestI >= 0 ? slot(bestI) : '—'}</b><span>{bestI >= 0 ? `Mejor franja · ${Math.round(bestV * 100)}% de victorias` : 'Mejor franja (mín. 8 partidas)'}</span></div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Comparador 1 vs 1 ---------- */
export function Compare({ players, mode, duos, totalOf, champById, pick, altSw }) {
  const [ia, setIa] = useState(0);
  const [ib, setIb] = useState(1);
  if (players.length < 2) return <Empty title="Hacen falta dos jugadores" hint="El comparador se activa cuando el grupo tiene al menos dos jugadores." />;
  const MA = players[Math.min(ia, players.length - 1)], MB = players[Math.min(ib, players.length - 1)];
  const A = pick ? pick('compA', MA) : MA, B = pick ? pick('compB', MB) : MB;
  const key = MODE_KEY[mode] || 'RANKED_FLEX_SR';
  const rows = [];
  const num = (label, fa, fb, fmt, low = false) => rows.push({ label, a: fa, b: fb, fmt, low });
  num('Elo ' + queueName(mode), entry(A, key) ? eloValue(entry(A, key)) : null, entry(B, key) ? eloValue(entry(B, key)) : null, (v, p) => { const e = entry(p, key); return e ? `${tierName(e)} · ${e.leaguePoints} LP` : '–'; });
  num('Partidas clasificatorias', totalOf(A).games, totalOf(B).games, (v) => v);
  const wr = (p) => { const t = totalOf(p); return t.games ? (t.wins / t.games) * 100 : null; };
  num('Winrate', wr(A), wr(B), (v) => (v == null ? '–' : `${Math.round(v)}%`));
  num('KDA medio', A.games ? kdaNum(A) : null, B.games ? kdaNum(B) : null, (v) => (v == null ? '–' : v.toFixed(2)));
  num('Muertes por partida', A.games ? A.d / A.games : null, B.games ? B.d / B.games : null, (v) => (v == null ? '–' : v.toFixed(1)), true);
  num('Mejor racha de victorias', A.bestStreak || 0, B.bestStreak || 0, (v) => v);
  const tc = (p) => topChamp(p);
  rows.push({ label: 'Campeón más jugado', text: [tc(A) ? `${tc(A).name} (${tc(A).games})` : '–', tc(B) ? `${tc(B).name} (${tc(B).games})` : '–'] });
  const mt = (p) => (p.mastery?.[0] && champById[p.mastery[0].id] ? `${champById[p.mastery[0].id]} · ${short(p.mastery[0].points)}` : '–');
  rows.push({ label: 'Mayor maestría', text: [mt(A), mt(B)] });
  rows.push({ label: 'Rol favorito', text: [favRole(A) || '–', favRole(B) || '–'] });
  const together = (duos?.all || []).find((d) => (d.a === A.name && d.b === B.name) || (d.a === B.name && d.b === A.name));
  return (
    <div className="cmp">
      <div className="cmp-head">
        <div className="cmp-side">
          <select value={ia} onChange={(e) => setIa(Number(e.target.value))} aria-label="Jugador A">{players.map((p, i) => <option key={p.id} value={i}>{nick(p.name)}</option>)}</select>
          {altSw && <span className="cmp-sw">{altSw('compA', MA)}</span>}
        </div>
        <span className="vs">VS</span>
        <div className="cmp-side">
          <select value={ib} onChange={(e) => setIb(Number(e.target.value))} aria-label="Jugador B">{players.map((p, i) => <option key={p.id} value={i}>{nick(p.name)}</option>)}</select>
          {altSw && <span className="cmp-sw">{altSw('compB', MB)}</span>}
        </div>
      </div>
      <div className="wrap"><table>
        <thead><tr><th></th><th className="num">{nick(A.name)}</th><th className="num">{nick(B.name)}</th></tr></thead>
        <tbody>
          {rows.map((r) => {
            if (r.text) return <tr key={r.label}><td className="dim">{r.label}</td><td className="num">{r.text[0]}</td><td className="num">{r.text[1]}</td></tr>;
            const ok = r.a != null && r.b != null && r.a !== r.b;
            const aw = ok && (r.low ? r.a < r.b : r.a > r.b), bw = ok && (r.low ? r.b < r.a : r.b > r.a);
            return <tr key={r.label}><td className="dim">{r.label}</td><td className={`num ${aw ? 'cwin' : ''}`}>{r.fmt(r.a, A)}</td><td className={`num ${bw ? 'cwin' : ''}`}>{r.fmt(r.b, B)}</td></tr>;
          })}
          <tr><td className="dim">Partidas jugando juntos</td><td className="num" colSpan="2">{A === B ? '–' : together ? `${together.games} partidas · ${together.wins}V ${together.games - together.wins}D (${pct(together.wins, together.games)}%)` : 'Ninguna registrada'}</td></tr>
        </tbody>
      </table></div>
    </div>
  );
}

/* ---------- Temporadas guardadas ---------- */
export function Seasons({ seasons }) {
  if (!seasons?.length) return null;
  return (
    <>
      {seasons.map((s) => (
        <div key={s.label} style={{ marginBottom: 18 }}>
          <p className="hint" style={{ margin: '0 0 8px' }}>{s.label} · guardada el {new Date(s.saved_at * 1000).toLocaleDateString('es-ES')}</p>
          <div className="wrap"><table>
            <thead><tr><th>Jugador</th><th>Solo/Dúo</th><th>Flex</th></tr></thead>
            <tbody>
              {[...s.rows].sort((a, b) => eloValue(b.solo) - eloValue(a.solo)).map((r) => (
                <tr key={r.name}>
                  <td><span className="who">{nick(r.name)}</span></td>
                  {[r.solo, r.flex].map((e, k) => <td key={k}>{e ? <span className="eloc"><Emblem e={e} size={30} /><span className="t">{tierName(e)}<small>{e.leaguePoints} LP · {e.wins}V {e.losses}D</small></span></span> : <span className="dim">Sin clasificar</span>}</td>)}
                </tr>
              ))}
            </tbody>
          </table></div>
        </div>
      ))}
    </>
  );
}

/* ---------- Ficha de jugador ---------- */
export function Profile({ main, mode, ver, champById, duos, stat, onClose, extra, defAlt, memberOf }) {
  const [v, setV] = useState(defAlt && main.alt ? 'alt' : 'main');
  const [note, setNote] = useState('');
  const [zoom, setZoom] = useState(false);
  useEffect(() => { // Escape cierra primero la foto ampliada, sin cerrar la ficha
    if (!zoom) return undefined;
    const k = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); setZoom(false); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [zoom]);
  const dlg = useDialog();
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [onClose]);
  const p = v === 'alt' && main.alt ? main.alt : main;
  const solo = entry(p, 'RANKED_SOLO_5x5'), flex = entry(p, 'RANKED_FLEX_SR'), r5 = entry(p, 'RANKED_PREMADE_5x5');
  const champs = p.champsQ?.[mode] || [];
  const roles = Object.entries(p.roles || {});
  const rt = roles.reduce((a, [, n]) => a + n, 0);
  const { best, worst } = partnersOf(p.name, duos?.all, memberOf);
  const sm = stat(p, mode) || { games: 0, wins: 0 };
  // Tarjeta para compartir (imagen): el código del dibujo se descarga solo al pulsar el botón
  async function share() {
    setNote('Generando imagen…');
    try {
      const { shareCard } = await import('./share');
      const e = mode === 420 ? solo : mode === R5_QUEUE ? r5 : flex;
      const top = champs[0] || topChamp(p);
      const r = await shareCard({
        nick: nick(p.name), account: p.name, entry: e, modeName: queueName(mode),
        games: sm.games, wins: sm.wins, kda: p.games ? kdaOf(p.k, p.d, p.a) : null,
        champ: top?.name || null, champGames: top?.games || 0, role: favRole(p), bestStreak: p.bestStreak || 0, ver,
      });
      setNote(r === 'downloaded' ? 'Tarjeta descargada.' : r === 'shared' ? '' : 'No se pudo crear la imagen.');
    } catch { setNote('No se pudo crear la imagen.'); }
  }
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={`Ficha de ${nick(main.name)}`} onClick={onClose}>
      <div className="mbox" ref={dlg} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="mclose" onClick={onClose} aria-label="Cerrar">✕</button>
        <header className="mhead">
          <button type="button" className="avzoom" onClick={() => setZoom(true)} aria-label="Ver la foto de perfil en grande" title="Ver en grande">
            <Avatar champ={topChamp(p)?.name} pid={main.id} ver={ver} size={72} color={solo ? TIER_COLOR[solo.tier] : 'var(--gold)'} />
          </button>
          <div>
            <h3>{nick(p.name)}</h3>
            <p className="dim">{p.name}</p>
            {main.alt && (
              <span className="altsw" role="group" aria-label="Cuenta">
                <button type="button" className={v === 'main' ? 'on' : ''} aria-pressed={v === 'main'} onClick={() => setV('main')}>Principal</button>
                <button type="button" className={v === 'alt' ? 'on' : ''} aria-pressed={v === 'alt'} onClick={() => setV('alt')}>Secundaria</button>
              </span>
            )}
            {extra}
            <div className="shrow">
              <button type="button" className="mini" onClick={share}>Compartir tarjeta</button>
              {note && <span className="dim" role="status">{note}</span>}
            </div>
          </div>
        </header>
        <div className="mranks">
          {[['Solo/Dúo', solo], ['Flex', flex], ...(r5 ? [['Ranked 5s', r5]] : [])].map(([n, e]) => (
            <div key={n} className="eloc"><Emblem e={e} size={44} /><span className="t">{e ? tierName(e) : 'Sin clasificar'}<small>{n}{e ? ` · ${e.leaguePoints} LP · ${e.wins}V ${e.losses}D` : ''}</small></span></div>
          ))}
        </div>
        <div className="mkpis">
          <div><b>{sm.games}</b><span>Partidas {queueName(mode)}</span></div>
          <div><b>{pct(sm.wins, sm.games)}%</b><span>Winrate</span></div>
          <div><b>{p.games ? kdaOf(p.k, p.d, p.a) : '–'}</b><span>KDA medio</span></div>
          <div><b>{p.bestStreak || 0}</b><span>Mejor racha</span></div>
        </div>
        <h4>Últimas partidas</h4>
        <div className="mrecent">
          {(p.recent || []).length === 0 && <span className="dim">Sin partidas descargadas</span>}
          {(p.recent || []).map((g, i) => (
            <span key={i} className={`mg ${g.w ? 'w' : 'l'}`} title={`${g.w ? 'Victoria' : 'Derrota'} · ${g.c} ${g.k}/${g.d}/${g.a}`}>
              <img src={iconUrl(ver, g.c)} alt="" loading="lazy" onError={hide} /><small>{g.k}/{g.d}/{g.a}</small>
            </span>
          ))}
        </div>
        {p.streak && p.streak.n >= 2 && <p className={`streak-line ${p.streak.win ? 'w' : 'l'}`}>{p.streak.win ? '🔥 Racha de' : '❄️ Racha de'} {p.streak.n} {p.streak.win ? 'victorias' : 'derrotas'}</p>}
        <div className="mcols">
          <div>
            <h4>Campeones · {queueName(mode)}</h4>
            {champs.length === 0 && <p className="dim">Sin partidas</p>}
            {champs.map((c) => (
              <div className="champ" key={c.name}>
                <img src={iconUrl(ver, c.name)} alt="" loading="lazy" onError={hide} />
                <span className="n">{c.name}</span><span className="dim">{c.games}</span>
                <span className="kda">{kdaOf(c.k, c.d, c.a)}</span><Wr wins={c.wins} games={c.games} />
              </div>
            ))}
          </div>
          <div>
            <h4>Maestrías</h4>
            <div className="mmast">
              {p.mastery.length === 0 && <p className="dim">Sin datos</p>}
              {p.mastery.map((m) => <span key={m.id} className="mm"><img src={iconUrl(ver, champById[m.id] || '')} alt="" onError={hide} /><b>M{m.level}</b><small>{champById[m.id] || '…'} · {short(m.points)}</small></span>)}
            </div>
            <h4>Roles</h4>
            {rt === 0 ? <p className="dim">Aún sin datos de rol</p> : ROLE_KEYS.map((k) => (
              <div className="rbar" key={k}><span>{ROLE[k]}</span><i><b style={{ width: `${pct(p.roles?.[k] || 0, rt)}%` }} /></i><em>{pct(p.roles?.[k] || 0, rt)}%</em></div>
            ))}
            <h4>Compañeros</h4>
            <p className="dim" style={{ margin: 0 }}>
              {best ? <>Mejor: <b className="good">{nick(best.who)}</b> ({pct(best.wins, best.games)}% en {best.games})</> : 'Sin datos suficientes'}
              {worst && <><br />Peor: <b className="bad">{nick(worst.who)}</b> ({pct(worst.wins, worst.games)}% en {worst.games})</>}
            </p>
          </div>
        </div>
        <h4>Evolución de LP · {queueName(mode)}</h4>
        <LpChart players={[p]} mode={mode} compact />
      </div>
      {zoom && (
        <div className="avlight" role="dialog" aria-modal="true" aria-label={`Foto de perfil de ${nick(main.name)}`} onClick={(e) => { e.stopPropagation(); setZoom(false); }}>
          {(() => { const a = avatarOf(main.id), cn = a.startsWith('c:') ? a.slice(2) : topChamp(p)?.name; const big = avatarBig(main.id) || (a.startsWith('u:') ? avatarSrc(a, ver) : ''); const src = big || (cn ? `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${cn}_0.jpg` : ''); return src && <img src={src} style={big ? undefined : { objectPosition: '50% 20%' }} alt={`Foto de perfil de ${nick(main.name)}`} onError={hide} />; })()}
          <button type="button" className="mclose" onClick={() => setZoom(false)} aria-label="Cerrar foto">✕</button>
        </div>
      )}
    </div>
  );
}


/* ---------- Mapa de duos: winrate de cada pareja del grupo ---------- */
// duos: [{ a, b, games, wins }] ya agrupados por jugador (principal + secundaria juntas). players: los jugadores del grupo.
export function DuoMap({ players, duos, min = 1, modeLabel = '' }) {
  const names = players.map((m) => m.name);
  const cell = {};
  for (const d of duos) { cell[`${d.a}|${d.b}`] = d; cell[`${d.b}|${d.a}`] = d; }
  // Los jugadores que no han jugado con nadie no aportan nada a la matriz
  const rows = players.filter((m) => names.some((n) => n !== m.name && cell[`${m.name}|${n}`]?.games >= min));
  if (rows.length < 2) return <Empty title="Aún no hay parejas que mostrar" hint="El mapa se rellena con las partidas jugadas en dúo. Aparecerá en cuanto haya partidas de dos miembros del grupo." />;
  // La mejor pareja (con partidas suficientes) se marca con un borde dorado
  let best = null;
  for (const d of duos) if (d.games >= Math.max(min, 3) && (!best || pct(d.wins, d.games) > pct(best.wins, best.games) || (pct(d.wins, d.games) === pct(best.wins, best.games) && d.games > best.games))) best = d;
  const isBest = (a, b) => best && ((best.a === a && best.b === b) || (best.a === b && best.b === a));
  return (
    <div className="duomap">
      <div className="wrap">
        <table className="dm" aria-label={`Winrate de cada pareja${modeLabel ? ` · ${modeLabel}` : ''}`}>
          <thead>
            <tr><th scope="col"><span className="sr">Jugador</span></th>{rows.map((c) => <th key={c.id} scope="col" title={c.name}>{nick(c.name)}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <th scope="row" title={r.name}>{nick(r.name)}</th>
                {rows.map((c) => {
                  if (c.id === r.id) return <td key={c.id} className="dm-self" aria-hidden="true" />;
                  const d = cell[`${r.name}|${c.name}`];
                  if (!d || d.games < min) return <td key={c.id} className="dm-none"><span className="dim">–</span></td>;
                  const label = `${nick(r.name)} y ${nick(c.name)}: ${pct(d.wins, d.games)}% de victorias en ${d.games} partidas (${d.wins}V ${d.games - d.wins}D)`;
                  return (
                    <td key={c.id} className={`dm-c ${isBest(r.name, c.name) ? 'best' : ''}`} style={heatStyle(d.wins, d.games)} title={label}>
                      <b>{pct(d.wins, d.games)}%</b><small>{d.games}</small>
                      <span className="sr">{label}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="dm-leg"><span><i className="g" />Más del 50% de victorias</span><span><i className="r" />Menos del 50%</span><span><i className="b" />Mejor pareja</span><span className="dim">Cada casilla: winrate y partidas juntos.</span></p>
    </div>
  );
}

/* Mejores combos de campeones: partidas en las que un grupo entero del equipo jugó junto. */
const COMBO_MIN = { duo: 5, flex: 5, r5: 3 };
const LINE_FALLBACK = { flex: 3 }; // Flex: si en una línea nadie llega a 5 partidas se baja a 3 // partidas mínimas para que un combo aparezca, por pestaña
const COMBO_TABS = [
  ['duo', 'Solo/Dúo', 'Parejas de campeones (dos miembros en el mismo equipo)'],
  ['flex', 'Flex', 'Un campeón por línea en partidas de Flex con el equipo completo'],
  ['r5', 'Ranked 5s', 'Un campeón por línea en partidas de Ranked 5s con el equipo completo'],
];
function ComboRow({ c, ver, lead, tone, note }) {
  const losses = c.games - c.wins;
  const cls = ['combo', lead && tone && `t-${tone}`].filter(Boolean).join(' ');
  return (
    <li className={cls}>
      <ul className="combo-ch" aria-label={c.champs.map((m) => `${ROLE[m.r] || 'Sin rol'}: ${m.c}`).join(', ')}>
        {c.champs.map((m, i) => (
          <li key={i}>
            <img src={iconUrl(ver, m.c)} alt="" loading="lazy" onError={hide} />
            <b>{ROLE[m.r] || '?'}</b>
            <small>{m.c}</small>
          </li>
        ))}
      </ul>
      <div className="combo-st">
        <strong>{pct(c.wins, c.games)}%</strong>
        <span>{c.games} partidas · {c.wins}V {losses}D{note ? ` · ${note}` : ''}</span>
      </div>
    </li>
  );
}
const COMBO_SHOW = 5; // combos por columna
const wrOf = (c) => c.wins / c.games;
const COMBO_COLS = [
  ['good', 'Mejor winrate', (a, b) => wrOf(b) - wrOf(a) || b.games - a.games],
  ['bad', 'Peor winrate', (a, b) => wrOf(a) - wrOf(b) || b.games - a.games],
  ['n', 'Más jugados', (a, b) => b.games - a.games || wrOf(b) - wrOf(a)],
];
const LINES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
/* Un campeón por línea: el mejor, el peor o el más jugado, entre los que cumplen el mínimo de partidas (Flex baja a 3 si en esa línea nadie llega a 5). */
function pickLines(lines, tab, cmp) {
  const min = COMBO_MIN[tab];
  const fb = LINE_FALLBACK[tab];
  return LINES.map((pos) => {
    const pool = lines?.[pos] || [];
    let use = pool.filter((g) => g.games >= min);
    let relaxed = false;
    if (!use.length && fb) { use = pool.filter((g) => g.games >= fb); relaxed = use.length > 0; }
    const top = [...use].sort(cmp)[0];
    return { pos, g: top, relaxed, min: relaxed ? fb : min };
  });
}
export function Combos({ combos, ver }) {
  const [tab, setTab] = useState('duo');
  const byLine = tab !== 'duo';
  const min = COMBO_MIN[tab];
  const lineSet = byLine ? combos?.lines?.[tab] : null;
  const all = byLine ? [] : (combos?.[tab] || []).filter((c) => c.games >= min);
  const hasLines = byLine && LINES.some((pos) => (lineSet?.[pos] || []).some((g) => g.games >= (LINE_FALLBACK[tab] || min)));
  const info = COMBO_TABS.find((t) => t[0] === tab);
  const most = Math.max(0, ...(byLine ? LINES.flatMap((pos) => (lineSet?.[pos] || []).map((g) => g.games)) : (combos?.[tab] || []).map((c) => c.games)));
  const minNote = byLine ? (LINE_FALLBACK[tab] ? `mínimo ${min} partidas por línea (${LINE_FALLBACK[tab]} si nadie llega)` : `mínimo ${min} partidas por línea`) : `mínimo ${min} partidas`;
  return (
    <div className="combos">
      <div className="lp-ctl">
        <span className="altsw" role="group" aria-label="Tipo de combo">
          {COMBO_TABS.map(([k, label]) => <button key={k} className={tab === k ? 'on' : ''} aria-pressed={tab === k} onClick={() => setTab(k)}>{label}</button>)}
        </span>
        <span className="note">{info[2]} · {minNote}</span>
      </div>
      {byLine && hasLines ? (
        <div className="combo-cols">
          {COMBO_COLS.map(([tone, title, cmp]) => (
            <section key={tone} aria-label={`${title} en ${info[1]}`}>
              <h3 className={`combo-h ${tone === 'bad' ? 'bad' : ''} ${tone === 'n' ? 'gold' : ''}`}>{title}</h3>
              <ol className="combo-list">
                {pickLines(lineSet, tab, cmp).map(({ pos, g, relaxed, min: m }) => g
                  ? <ComboRow key={pos} c={{ champs: [{ c: g.c, r: pos }], games: g.games, wins: g.wins }} ver={ver} lead tone={tone} note={relaxed ? `mín. ${m}` : ''} />
                  : <li key={pos} className="combo combo-none"><b>{ROLE[pos]}</b><span>Ningún campeón con {LINE_FALLBACK[tab] || min} partidas</span></li>)}
              </ol>
            </section>
          ))}
        </div>
      ) : !byLine && all.length ? (
        <div className="combo-cols">
          {COMBO_COLS.map(([tone, title, cmp]) => (
            <section key={tone} aria-label={`${title} en ${info[1]}`}>
              <h3 className={`combo-h ${tone === 'bad' ? 'bad' : ''} ${tone === 'n' ? 'gold' : ''}`}>{title}</h3>
              <ol className="combo-list">
                {[...all].sort(cmp).slice(0, COMBO_SHOW).map((c, i) => <ComboRow key={c.champs.map((m) => `${m.r}${m.c}`).join('|')} c={c} ver={ver} lead={i === 0} tone={tone} />)}
              </ol>
            </section>
          ))}
        </div>
      ) : tab === 'r5' && !combos?.r5Known ? (
        <Empty title="Aún no hay partidas de Ranked 5s guardadas" hint="Se detectan solas cuando el equipo completo juega una partida de Ranked 5s y la web se actualiza." />
      ) : (
        <Empty title={`Todavía no hay datos de ${info[1]} con ${byLine ? (LINE_FALLBACK[tab] || min) : min} partidas`} hint={most ? `El campeón o combo más repetido lleva ${most} ${most === 1 ? 'partida' : 'partidas'}.` : 'Aparecerán cuando el equipo complete partidas juntos.'} />
      )}
    </div>
  );
}
