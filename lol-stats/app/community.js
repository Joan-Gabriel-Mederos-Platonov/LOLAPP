'use client';
import { useEffect, useMemo, useState } from 'react';
import { nick, iconUrl, hide, Avatar } from './ui';

/* =====================================================================
   Funciones de miembros: etiqueta, perfil, objetivo, «Busco dúo»,
   votos semanales y retos. Todo habla con /api/member.
   ===================================================================== */

const TIER_NAMES = ['Hierro', 'Bronce', 'Plata', 'Oro', 'Platino', 'Esmeralda', 'Diamante', 'Maestro'];
const DIVN = ['IV', 'III', 'II', 'I'];
const ROLE = { TOP: 'Top', JUNGLE: 'Jungla', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Soporte' };
const CATS = [
  { id: 'mvp', icon: '🏅', title: 'MVP de la semana', sub: 'Quien más ha aportado' },
  { id: 'play', icon: '✨', title: 'Mejor jugada', sub: 'La que se comentó por Discord' },
  { id: 'troll', icon: '🤡', title: 'Mayor troleo', sub: 'El que más se la ha ganado' },
];

// Valor en LP totales (400 por liga, 100 por división) → «Platino II», «Maestro»
export const rankLabel = (v) => (v >= 2800 ? 'Maestro' : `${TIER_NAMES[Math.floor(v / 400)]} ${DIVN[Math.floor((v % 400) / 100)]}`);
const GOAL_OPTIONS = Array.from({ length: 25 }, (_, i) => 400 + i * 100); // Bronce IV … Maestro

export async function memberApi(body, adminPw) {
  try {
    const r = await fetch('/api/member', { method: 'POST', headers: { 'content-type': 'application/json', ...(adminPw ? { 'x-admin-password': adminPw } : {}) }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    return r.ok ? { ok: true, data: d } : { ok: false, error: d.error || 'Ha habido un error.' };
  } catch { return { ok: false, error: 'Sin conexión. Inténtalo de nuevo.' }; }
}

/* ---------- Etiqueta ---------- */
// Elige texto blanco o negro, el que más contraste dé sobre el color de fondo
export function readable(hex) {
  const n = parseInt(String(hex).slice(1), 16);
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
  return L < 0.179 ? '#ffffff' : '#0b1220';
}
export function PTag({ t }) {
  if (!t) return null;
  return <span className="ptag" style={{ background: t.c, color: readable(t.c) }}>{t.t}</span>;
}
const SWATCHES = ['#c8aa6e', '#19f0e0', '#ff4655', '#8b5cff', '#5ab0ff', '#7bd88f', '#ff9f43', '#ff6b9d', '#e8e8e8', '#27364a'];

/* ---------- Perfil visible (frase, campeón y rol) y objetivo ---------- */
export function ProfileLine({ prof, ver }) {
  if (!prof || (!prof.b && !prof.c && !prof.r)) return null;
  return (
    <span className="cm-pl">
      {prof.b && <q>{prof.b}</q>}
      {(prof.c || prof.r) && (
        <span className="cm-pc">
          {prof.c && <span className="cm-chip"><img src={iconUrl(ver, prof.c)} alt="" width="16" height="16" loading="lazy" onError={hide} />{prof.c}</span>}
          {prof.r && <span className="cm-chip">{ROLE[prof.r] || prof.r}</span>}
        </span>
      )}
    </span>
  );
}

export function GoalBar({ goal, cur }) {
  if (!goal) return null;
  const left = goal - (cur ?? 0);
  const done = cur != null && left <= 0;
  const w = cur == null ? 0 : Math.max(0, Math.min(100, (cur / goal) * 100));
  return (
    <span className="cm-goal" title={`Objetivo: ${rankLabel(goal)}`}>
      <span className="cm-gt"><span>Objetivo: <b>{rankLabel(goal)}</b></span><span>{cur == null ? 'Sin clasificar' : done ? '¡Conseguido! 🎉' : `faltan ${left} LP`}</span></span>
      <span className="cm-bar" aria-hidden="true"><b style={{ width: `${w}%` }} className={done ? 'ok' : ''} /></span>
    </span>
  );
}

/* ---------- Ventana de miembro ---------- */
export function MemberModal({ me, tags, prof, champs, onClose, onChange }) {
  const [view, setView] = useState('login'); // login | first
  const [tab, setTab] = useState('perfil'); // perfil | etiqueta | cuenta
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');
  const [text, setText] = useState('');
  const [color, setColor] = useState('#c8aa6e');
  const [bio, setBio] = useState('');
  const [champ, setChamp] = useState('');
  const [role, setRole] = useState('');
  const [goal, setGoal] = useState('');
  const [acc, setAcc] = useState('main');
  const [cur, setCur] = useState('');
  const [np, setNp] = useState('');
  const [np2, setNp2] = useState('');
  useEffect(() => {
    if (!me) return;
    const m = tags[me.id];
    setText(m?.t || ''); setColor(m?.c || '#c8aa6e');
    setBio(prof?.b || ''); setChamp(prof?.c || ''); setRole(prof?.r || ''); setGoal(prof?.g ? String(prof.g) : ''); setAcc(prof?.d === 'alt' ? 'alt' : 'main');
  }, [me?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function call(body, okMsg) {
    setBusy(true); setErr(''); setDone('');
    const r = await memberApi(body);
    setBusy(false);
    if (!r.ok) { setErr(r.error); return null; }
    if (okMsg) setDone(okMsg);
    return r.data;
  }
  const enter = async (e) => {
    e.preventDefault();
    const d = view === 'login' ? await call({ action: 'login', username: user, password: pass }) : await call({ action: 'claim', username: user, code, password: pass });
    if (d) { setPass(''); setCode(''); await onChange(); }
  };
  const saveProfile = async () => { if (await call({ action: 'set_profile', bio, champ, role, goal_lp: goal ? Number(goal) : null, default_acc: acc }, 'Perfil guardado.')) await onChange(); };
  const saveTag = async () => { if (await call({ action: 'set_tag', text, color }, 'Etiqueta guardada.')) await onChange(); };
  const clearTag = async () => { if (await call({ action: 'clear_tag' }, 'Etiqueta quitada.')) { setText(''); await onChange(); } };
  const changePw = async (e) => {
    e.preventDefault();
    if (np !== np2) { setErr('Las dos contraseñas nuevas no coinciden.'); setDone(''); return; }
    if (await call({ action: 'change_pw', current: cur, password: np }, 'Contraseña cambiada.')) { setCur(''); setNp(''); setNp2(''); }
  };
  const logout = async () => { await call({ action: 'logout' }); await onChange(); };
  const go = (t) => { setTab(t); setErr(''); setDone(''); };
  const msgs = <>{err && <div className="merr" role="alert">{err}</div>}{done && <div className="mok" role="status">{done}</div>}</>;

  return (
    <div className="kvmodal" role="dialog" aria-modal="true" aria-label="Acceso de miembros" onClick={onClose}>
      <div className="mbox" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="kvclose" onClick={onClose} aria-label="Cerrar" />
        {!me ? (
          <>
            <h3>Acceso de miembros</h3>
            <div className="mtabs" role="group" aria-label="Tipo de acceso">
              <button type="button" className={view === 'login' ? 'on' : ''} onClick={() => { setView('login'); setErr(''); }}>Entrar</button>
              <button type="button" className={view === 'first' ? 'on' : ''} onClick={() => { setView('first'); setErr(''); }}>Primera vez o restablecer</button>
            </div>
            <form className="mf" onSubmit={enter}>
              <label>Usuario<input type="text" value={user} onChange={(e) => setUser(e.target.value)} autoComplete="username" autoCapitalize="off" placeholder="Tu nombre en la web, por ejemplo Rusito" required /></label>
              {view === 'first' && <label>Código de acceso<input type="text" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="characters" placeholder="XXXX-XXXX" required /></label>}
              <label>{view === 'first' ? 'Contraseña nueva' : 'Contraseña'}<input type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete={view === 'first' ? 'new-password' : 'current-password'} minLength={view === 'first' ? 6 : undefined} required /></label>
              {view === 'first' && <small className="mnote">Pide tu código a Rusito. Vale una vez y caduca en 7 días. Mínimo 6 caracteres.</small>}
              {err && <div className="merr" role="alert">{err}</div>}
              <button type="submit" className="on" disabled={busy}>{busy ? 'Un momento…' : view === 'first' ? 'Guardar contraseña y entrar' : 'Entrar'}</button>
            </form>
          </>
        ) : (
          <>
            <h3>Hola, {nick(me.name)}</h3>
            <div className="mtabs" role="tablist" aria-label="Tu cuenta">
              {[['perfil', 'Perfil'], ['etiqueta', 'Etiqueta'], ['cuenta', 'Cuenta']].map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => go(id)}>{l}</button>)}
            </div>
            {tab === 'perfil' && (
              <div className="mf">
                <label>Tu frase ({Array.from(bio).length}/60)
                  <input type="text" value={bio} onChange={(e) => setBio(Array.from(e.target.value).slice(0, 60).join(''))} placeholder="Ej. Main Ahri, siempre con ganas de dúo" />
                </label>
                <div className="cm-two">
                  <label>Campeón favorito
                    <select value={champ} onChange={(e) => setChamp(e.target.value)}>
                      <option value="">— Ninguno —</option>
                      {(champs || []).map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                  <label>Rol favorito
                    <select value={role} onChange={(e) => setRole(e.target.value)}>
                      <option value="">— Ninguno —</option>
                      {Object.entries(ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </label>
                </div>
                <label>Objetivo de rango
                  <select value={goal} onChange={(e) => setGoal(e.target.value)}>
                    <option value="">— Sin objetivo —</option>
                    {GOAL_OPTIONS.map((g) => <option key={g} value={g}>{rankLabel(g)}</option>)}
                  </select>
                </label>
                <label>Cuenta que se muestra primero
                  <select value={acc} onChange={(e) => setAcc(e.target.value)}>
                    <option value="main">Principal</option>
                    <option value="alt">Secundaria</option>
                  </select>
                </label>
                <small className="mnote">Solo cambia lo que ves tú y lo que ven los demás al abrir tu ficha, si tienes cuenta secundaria.</small>
                {msgs}
                <button type="button" className="on" onClick={saveProfile} disabled={busy}>{busy ? 'Guardando…' : 'Guardar perfil'}</button>
              </div>
            )}
            {tab === 'etiqueta' && (
              <div className="mf">
                <div className="mprev"><b>{nick(me.name)}</b><PTag t={text.trim() ? { t: text.trim(), c: color } : null} /></div>
                <label>Texto (máximo 6 caracteres)<input type="text" value={text} onChange={(e) => setText(Array.from(e.target.value).slice(0, 6).join(''))} maxLength={12} placeholder="Ej. PRO, CAP, ADC…" /></label>
                <div className="mcol">
                  <span>Color</span>
                  <div className="msw">
                    {SWATCHES.map((c) => <button type="button" key={c} className={c === color ? 'on' : ''} style={{ background: c }} onClick={() => setColor(c)} aria-label={`Color ${c}`} />)}
                    <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Elegir otro color" />
                  </div>
                </div>
                {msgs}
                <div className="mfrow">
                  <button type="button" className="on" onClick={saveTag} disabled={busy || !text.trim()}>Guardar etiqueta</button>
                  <button type="button" onClick={clearTag} disabled={busy || !tags[me.id]}>Quitar</button>
                </div>
              </div>
            )}
            {tab === 'cuenta' && (
              <form className="mf" onSubmit={changePw}>
                <label>Contraseña actual<input type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" required /></label>
                <label>Contraseña nueva<input type="password" value={np} onChange={(e) => setNp(e.target.value)} autoComplete="new-password" minLength={6} required /></label>
                <label>Repite la contraseña nueva<input type="password" value={np2} onChange={(e) => setNp2(e.target.value)} autoComplete="new-password" minLength={6} required /></label>
                <small className="mnote">Mínimo 6 caracteres. Se cerrará la sesión en tus otros dispositivos.</small>
                {msgs}
                <button type="submit" className="on" disabled={busy}>{busy ? 'Un momento…' : 'Cambiar contraseña'}</button>
                <button type="button" className="mout" onClick={logout} disabled={busy}>Cerrar sesión</button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- Panel del administrador ---------- */
export function MemberAdmin({ pw, onTags, challenges, players }) {
  const [list, setList] = useState([]);
  const [sel, setSel] = useState('');
  const [msg, setMsg] = useState('');
  const [code, setCode] = useState(null);
  const call = async (body) => { const r = await memberApi(body, pw); if (!r.ok) { setMsg(r.error); return null; } return r.data; };
  const load = async () => { const d = await call({ action: 'admin_status' }); if (d) setList(d.members); };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const who = list.find((m) => String(m.id) === String(sel));
  return (
    <>
      <h4 className="subsec" style={{ margin: '18px 0 8px' }}>Acceso de miembros</h4>
      <div className="row">
        <select value={sel} onChange={(e) => { setSel(e.target.value); setCode(null); setMsg(''); }} aria-label="Miembro">
          <option value="">Miembro…</option>
          {list.map((m) => <option key={m.id} value={m.id}>{nick(m.name)} · {m.hasPw ? 'con contraseña' : 'sin contraseña'}</option>)}
        </select>
        <button disabled={!sel} onClick={async () => { setMsg(''); const d = await call({ action: 'admin_code', player_id: Number(sel) }); if (d) { setCode(d.code); load(); } }}>Generar código de acceso</button>
        <button disabled={!sel || !who?.hasTag} onClick={async () => { if (await call({ action: 'clear_tag', player_id: Number(sel) })) { load(); onTags?.(); } }}>Quitar su etiqueta</button>
        <button disabled={!sel} onClick={async () => { if (await call({ action: 'clear_profile', player_id: Number(sel) })) { setMsg('Frase y aviso de dúo borrados.'); onTags?.(); } }}>Borrar su frase</button>
      </div>
      {code && who && <p className="dim" style={{ margin: 0 }}>Código para {nick(who.name)}: <b className="mcode">{code}</b>. Pásaselo; lo usa en «Primera vez o restablecer», vale una vez y caduca en 7 días. Si genera otro, el anterior deja de valer.</p>}
      {msg && <p className="dim" style={{ margin: 0 }}>{msg}</p>}
      {challenges?.open?.length > 0 && (
        <>
          <h4 className="subsec" style={{ margin: '18px 0 8px' }}>Retos abiertos</h4>
          {challenges.open.map((c) => (
            <div className="row" key={c.id}>
              <span>¿Quién llega antes a {rankLabel(c.target)}? · creado por {nick((players || []).find((p) => p.id === c.creator)?.name || '—')}</span>
              <button type="button" onClick={async () => { if (confirm('¿Cancelar este reto?') && await call({ action: 'challenge_cancel', id: c.id })) onTags?.(); }}>Cancelar reto</button>
            </div>
          ))}
        </>
      )}
    </>
  );
}

/* ---------- Modo mantenimiento ---------- */
export function MaintenanceSwitch({ pw, on, onChange }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const flip = async () => {
    if (!on && !confirm('¿Cerrar la web? Nadie podrá verla hasta que la abras de nuevo (tú sí, con tu contraseña de administrador).')) return;
    setBusy(true); setErr('');
    const r = await memberApi({ action: 'set_maintenance', on: !on }, pw);
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    await onChange();
  };
  return (
    <>
      <h4 className="subsec" style={{ margin: '0 0 8px' }}>Modo mantenimiento</h4>
      <div className="row">
        <button type="button" className={on ? 'on' : ''} onClick={flip} disabled={busy}>{busy ? 'Un momento…' : on ? 'Abrir la web al público' : 'Cerrar la web (mantenimiento)'}</button>
      </div>
      <p className="dim" style={{ margin: 0 }}>{on ? 'La web está cerrada: los visitantes ven un aviso de mantenimiento.' : 'La web está abierta.'}</p>
      {err && <div className="merr" role="alert">{err}</div>}
    </>
  );
}

export function MaintenanceScreen({ pw, setPw, onLogin, msg }) {
  return (
    <main className="mnt">
      <div className="mnt-box">
        <span className="kicker">KBT Stats</span>
        <h1>Volvemos pronto</h1>
        <p>La web está en mantenimiento. Estamos preparando algo nuevo.</p>
        <details>
          <summary>Acceso del administrador</summary>
          <form className="mnt-f" onSubmit={(e) => { e.preventDefault(); onLogin(); }}>
            <input type="password" placeholder="Contraseña de administrador" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
            <button type="submit" className="on">Entrar</button>
          </form>
          {msg && <div className="merr" role="alert">{msg}</div>}
        </details>
      </div>
    </main>
  );
}

/* ---------- «Busco dúo» ---------- */
const left = (until, now) => {
  const m = Math.max(1, Math.round((until * 1000 - now) / 60000));
  return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`;
};
export function LfgBar({ lfg, players, me, now, onChange }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [mins, setMins] = useState(120);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const byId = useMemo(() => Object.fromEntries(players.map((p) => [p.id, p])), [players]);
  const act = (lfg || []).filter((x) => byId[x.id] && x.until * 1000 > now);
  const mine = me && act.find((x) => x.id === me.id);
  if (!act.length && !me) return null;
  const send = async (minutes) => {
    setBusy(true); setErr('');
    const r = await memberApi({ action: 'lfg', minutes, note });
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    setOpen(false); setNote(''); await onChange();
  };
  return (
    <div className="cm-lfg" role="status">
      <span className="cm-lfg-t"><i />BUSCAN DÚO</span>
      <span className="cm-lfg-l">
        {act.map((x) => (
          <span key={x.id} className="chip" title={`Disponible durante ${left(x.until, now)}`}>
            {nick(byId[x.id].name)}{x.note ? ` · ${x.note}` : ''}<small> · {left(x.until, now)}</small>
          </span>
        ))}
        {!act.length && <span className="dim">Nadie ahora mismo</span>}
      </span>
      {me && (mine
        ? <button type="button" className="mini" onClick={() => send(0)} disabled={busy}>Ya no busco</button>
        : <button type="button" className="mini" onClick={() => setOpen((v) => !v)} aria-expanded={open}>Busco dúo</button>)}
      {open && !mine && (
        <div className="cm-lfg-p">
          <input type="text" value={note} onChange={(e) => setNote(Array.from(e.target.value).slice(0, 40).join(''))} placeholder="Opcional: Flex, solo/dúo, a partir de las 21:00…" aria-label="Nota" />
          <div className="cm-lfg-d" role="group" aria-label="Duración">
            {[60, 120, 180, 240].map((m) => <button key={m} type="button" className={mins === m ? 'on' : ''} onClick={() => setMins(m)}>{m / 60} h</button>)}
          </div>
          <button type="button" className="on" onClick={() => send(mins)} disabled={busy}>{busy ? 'Un momento…' : 'Avisar al grupo'}</button>
          {err && <div className="merr" role="alert">{err}</div>}
        </div>
      )}
    </div>
  );
}

/* ---------- Votos de la semana ---------- */
export function VotesPanel({ votes, players, me, onChange, onLogin }) {
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (!votes || !votes.ok) return null;
  const vote = async (cat, id) => {
    setBusy(true); setErr('');
    const mineNow = votes.mine?.[cat];
    const r = await memberApi(mineNow === id ? { action: 'unvote', category: cat } : { action: 'vote', category: cat, target_id: id });
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    await onChange();
  };
  const nameOf = (id) => { const p = players.find((x) => x.id === id); return p ? nick(p.name) : '—'; };
  return (
    <>
      <h3 className="subsec">Votos de la semana</h3>
      <div className="cm-votes">
        {CATS.map((c) => {
          const cnt = votes.counts?.[c.id] || {};
          const rows = players.map((p) => ({ p, n: cnt[p.id] || 0 })).sort((a, b) => b.n - a.n || nick(a.p.name).localeCompare(nick(b.p.name)));
          const max = rows[0]?.n || 0;
          const shown = open === c.id ? rows : rows.filter((r) => r.n > 0).slice(0, 3);
          const prev = votes.prev?.win?.[c.id];
          return (
            <article key={c.id} className="cm-card">
              <header><span className="cm-ic" aria-hidden="true">{c.icon}</span><div><h4>{c.title}</h4><small>{c.sub}</small></div></header>
              <ul className="cm-list">
                {shown.map(({ p, n }) => {
                  const mine = votes.mine?.[c.id] === p.id;
                  const can = me && me.id !== p.id && open === c.id;
                  const Row = can ? 'button' : 'div';
                  return (
                    <li key={p.id}>
                      <Row {...(can ? { type: 'button', onClick: () => vote(c.id, p.id), disabled: busy, 'aria-pressed': mine } : {})} className={`cm-row ${mine ? 'mine' : ''} ${can ? 'can' : ''}`}>
                        <span className="cm-n">{nick(p.name)}</span>
                        <span className="cm-bar" aria-hidden="true"><b style={{ width: max ? `${(n / max) * 100}%` : '0%' }} /></span>
                        <span className="cm-v">{n}{mine ? ' ✓' : ''}</span>
                      </Row>
                    </li>
                  );
                })}
                {!shown.length && <li className="dim cm-none">Aún sin votos esta semana.</li>}
              </ul>
              <footer>
                {me
                  ? <button type="button" className="mini" onClick={() => setOpen(open === c.id ? null : c.id)}>{open === c.id ? 'Cerrar' : votes.mine?.[c.id] ? 'Cambiar mi voto' : 'Votar'}</button>
                  : <button type="button" className="mini" onClick={onLogin}>Entra para votar</button>}
                {prev && <small className="dim">Semana pasada: <b>{prev.ids.map(nameOf).join(', ')}</b></small>}
              </footer>
            </article>
          );
        })}
      </div>
      {err && <div className="merr" role="alert" style={{ marginTop: 8 }}>{err}</div>}
    </>
  );
}

/* ---------- Retos y predicciones ---------- */
const ago = (iso, now) => {
  const d = Math.max(0, now - Date.parse(iso));
  const h = Math.round(d / 3600000);
  return h < 1 ? 'hace un momento' : h < 48 ? `hace ${h} h` : `hace ${Math.round(h / 24)} días`;
};
export function ChallengesPanel({ ch, players, me, curOf, ver, now, adminPw, onChange, onLogin }) {
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (!ch || !ch.ok) return null;
  const byId = Object.fromEntries(players.map((p) => [p.id, p]));
  const nm = (id) => (byId[id] ? nick(byId[id].name) : '—');
  const run = async (body, pwd) => {
    setBusy(true); setErr('');
    const r = await memberApi(body, pwd);
    setBusy(false);
    if (!r.ok) { setErr(r.error); return false; }
    await onChange(); return true;
  };
  const score = players.map((p) => ({ p, ...(ch.score?.[p.id] || { w: 0, h: 0 }) })).filter((x) => x.w || x.h).sort((a, b) => b.w - a.w || b.h - a.h);
  return (
    <>
      {me ? (
        <div className="cm-new">
          <select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Rango del reto">
            <option value="">¿Quién llega antes a…?</option>
            {GOAL_OPTIONS.slice(4).map((g) => <option key={g} value={g}>{rankLabel(g)}</option>)}
          </select>
          <button type="button" className="on" disabled={busy || !target} onClick={async () => { if (await run({ action: 'create_challenge', target_lp: Number(target) })) setTarget(''); }}>Crear reto</button>
        </div>
      ) : (
        <div className="cm-new"><span className="dim">Entra como miembro para crear retos y hacer tus predicciones.</span><button type="button" className="mini" onClick={onLogin}>Acceso de miembros</button></div>
      )}
      {err && <div className="merr" role="alert" style={{ marginBottom: 10 }}>{err}</div>}

      <div className="cm-chs">
        {ch.open.map((c) => (
          <article key={c.id} className="cm-card">
            <header><span className="cm-ic" aria-hidden="true">🎯</span><div><h4>¿Quién llega antes a {rankLabel(c.target)}?</h4><small>Creado por {nm(c.creator)} · {ago(c.at, now)} · solo Solo/Dúo</small></div></header>
            <ul className="cm-list">
              {[...c.eligible].filter((id) => byId[id]).sort((a, b) => (curOf(byId[b]) ?? -1) - (curOf(byId[a]) ?? -1)).map((id) => {
                const cur = curOf(byId[id]);
                const n = c.picks?.[id] || 0;
                const mine = c.mine === id;
                const Row = me ? 'button' : 'div';
                return (
                  <li key={id}>
                    <Row {...(me ? { type: 'button', onClick: () => run({ action: 'challenge_pick', id: c.id, pick_id: id }), disabled: busy, 'aria-pressed': mine } : {})} className={`cm-cand ${mine ? 'mine' : ''} ${me ? 'can' : ''}`}>
                      <Avatar champ={byId[id].champs?.[0]?.name} ver={ver} size={28} />
                      <span className="cm-cn"><b>{nick(byId[id].name)}</b><small>{cur == null ? 'Sin clasificar' : `faltan ${Math.max(0, c.target - cur)} LP`}</small></span>
                      <span className="cm-v" title="Votos de este jugador">{n}{mine ? ' ✓' : ''}</span>
                    </Row>
                  </li>
                );
              })}
            </ul>
            <footer>
              <small className="dim">{me ? 'Toca a quien creas que llegará primero.' : 'Entra para hacer tu predicción.'}</small>
              {me?.id === c.creator && <button type="button" className="mini" disabled={busy} onClick={() => confirm('¿Cancelar este reto?') && run({ action: 'challenge_cancel', id: c.id })}>Cancelar</button>}
            </footer>
          </article>
        ))}
        {!ch.open.length && <div className="empty">No hay retos abiertos. ¡Crea el primero!</div>}
      </div>

      {(ch.done.length > 0 || score.length > 0) && (
        <div className="cm-chs two">
          {ch.done.length > 0 && (
            <article className="cm-card">
              <header><span className="cm-ic" aria-hidden="true">🏆</span><div><h4>Retos cerrados</h4><small>Se cierran solos con los datos de Riot</small></div></header>
              <ul className="cm-hist">
                {ch.done.map((c) => (
                  <li key={c.id}><b>{nm(c.winner)}</b> llegó primero a <b>{rankLabel(c.target)}</b><small>{c.wonAt ? ` · ${ago(c.wonAt, now)}` : ''}</small></li>
                ))}
              </ul>
            </article>
          )}
          {score.length > 0 && (
            <article className="cm-card">
              <header><span className="cm-ic" aria-hidden="true">📊</span><div><h4>Marcador</h4><small>🏁 retos ganados · 🎯 predicciones acertadas</small></div></header>
              <ul className="cm-list">
                {score.map((x) => <li key={x.p.id}><div className="cm-row"><span className="cm-n">{nick(x.p.name)}</span><span className="cm-sc">🏁 {x.w} · 🎯 {x.h}</span></div></li>)}
              </ul>
            </article>
          )}
        </div>
      )}
    </>
  );
}

/* ---------- Estilos (se insertan una vez en la página) ---------- */
export const COMMUNITY_CSS = `
.cm-pl{display:flex;flex-direction:column;gap:6px;min-width:0}
.cm-pl q{font-size:13px;line-height:1.35;font-style:italic;opacity:.9;overflow-wrap:anywhere;quotes:"«" "»"}
.cm-pc{display:flex;flex-wrap:wrap;gap:6px}
.cm-chip{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;font-size:12px;white-space:nowrap;border:1px solid rgba(200,170,110,.4);background:rgba(200,170,110,.08)}
.cm-chip img{width:16px;height:16px;border-radius:50%;object-fit:cover}
.cm-goal{display:flex;flex-direction:column;gap:4px;min-width:0;width:100%}
.cm-gt{display:flex;justify-content:space-between;gap:8px;font-size:12px;flex-wrap:wrap}
.cm-gt b{color:var(--gold,#c8aa6e)}
.cm-bar{display:block;height:6px;background:rgba(127,127,127,.25);overflow:hidden;min-width:0}
.cm-bar b{display:block;height:100%;background:var(--gold,#c8aa6e);transition:width .4s}
.cm-bar b.ok{background:#19f0e0}
.cm-cnt{float:right;opacity:.6}
.cm-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.cm-two>label{min-width:0}
.mf select{width:100%;box-sizing:border-box;min-width:0}
.mnote{font-size:12px;opacity:.65;line-height:1.35}
.mtabs{flex-wrap:wrap}

.cm-lfg{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:10px 0;padding:8px 12px;border:1px solid rgba(25,240,224,.4);background:rgba(25,240,224,.06)}
.cm-lfg-t{display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:700;letter-spacing:.08em;color:#19f0e0;white-space:nowrap}
.cm-lfg-t i{width:8px;height:8px;border-radius:50%;background:#19f0e0;box-shadow:0 0 8px #19f0e0}
.cm-lfg-l{display:flex;flex-wrap:wrap;gap:6px;flex:1 1 200px;min-width:0}
.cm-lfg-l .chip small{opacity:.7}
.cm-lfg-p{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.cm-lfg-p input{flex:1 1 220px;min-width:0;box-sizing:border-box}
.cm-lfg-d{display:flex;gap:4px}
.cm-lfg-d button{min-width:0;padding-left:10px;padding-right:10px}

.cm-votes,.cm-chs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-bottom:6px}
.cm-chs{grid-template-columns:repeat(2,minmax(0,1fr));margin-top:14px}
.cm-chs.two{grid-template-columns:repeat(2,minmax(0,1fr))}
.cm-card{display:flex;flex-direction:column;gap:10px;min-width:0;padding:14px;border:1px solid rgba(200,170,110,.35);background:rgba(127,127,127,.06)}
.cm-card header{display:flex;gap:10px;align-items:center;min-width:0}
.cm-card h4{margin:0;font-size:16px;line-height:1.2;overflow-wrap:anywhere}
.cm-card header small,.cm-card footer small{font-size:12px;opacity:.7;line-height:1.3}
.cm-ic{flex:none;width:36px;height:36px;display:grid;place-items:center;font-size:20px;border:1px solid rgba(200,170,110,.45);background:rgba(200,170,110,.08)}
.cm-card footer{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:auto}
.cm-list,.cm-hist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}
.cm-hist li{font-size:14px;line-height:1.4;padding:6px 0;border-bottom:1px solid rgba(127,127,127,.2)}
.cm-hist li:last-child{border:0}
.cm-hist small{opacity:.65}
.cm-row,.cm-cand{display:grid;grid-template-columns:minmax(0,92px) minmax(0,1fr) auto;gap:8px;align-items:center;width:100%;min-height:32px;padding:3px 8px;box-sizing:border-box;text-align:left;font:inherit;color:inherit;background:transparent;border:1px solid transparent}
.cm-row .cm-sc{grid-column:2/4;justify-self:end;font-size:13px}
.cm-n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}
.cm-v{font-size:13px;font-weight:700;color:var(--gold,#c8aa6e);white-space:nowrap}
.cm-cand{grid-template-columns:28px minmax(0,1fr) auto;min-height:44px}
.cm-cn{display:flex;flex-direction:column;min-width:0}
.cm-cn b{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cm-cn small{font-size:12px;opacity:.7}
button.can{cursor:pointer;border-color:rgba(200,170,110,.25)}
button.can:hover{border-color:var(--gold,#c8aa6e);background:rgba(200,170,110,.08)}
.cm-row.mine,.cm-cand.mine{border-color:#19f0e0;background:rgba(25,240,224,.1)}
.cm-none{font-size:13px;padding:6px 8px}
.cm-new{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}
.cm-new select{flex:1 1 220px;min-width:0;max-width:320px}

.mnt{min-height:100vh;display:grid;place-items:center;padding:24px;text-align:center}
.mnt-box{width:min(460px,100%);padding:32px 24px;border:1px solid rgba(200,170,110,.5);background:#06101f;color:#e8dcc4}
.mnt-box h1{margin:8px 0 10px;font-size:34px;line-height:1.1;color:var(--gold,#c8aa6e)}
.mnt-box p{margin:0 0 20px;opacity:.8}
.mnt-box details{font-size:13px;opacity:.85}
.mnt-box summary{cursor:pointer;opacity:.7}
.mnt-f{display:flex;gap:8px;margin-top:12px}
.mnt-f input{flex:1;min-width:0}
.mnt-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:10px 0;padding:8px 12px;border:1px solid rgba(255,70,85,.5);background:rgba(255,70,85,.08)}
@media (max-width:1000px){.cm-votes{grid-template-columns:minmax(0,1fr)}.cm-chs,.cm-chs.two{grid-template-columns:minmax(0,1fr)}}
@media (max-width:520px){.cm-two{grid-template-columns:minmax(0,1fr)}.cm-card{padding:12px}.cm-lfg{padding:8px 10px}.cm-row{grid-template-columns:minmax(0,84px) minmax(0,1fr) auto}}
`;
