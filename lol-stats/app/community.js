'use client';
import { useEffect, useMemo, useState } from 'react';
import { nick, iconUrl, hide, Avatar } from './ui';
import { Empty } from './empty';
import { useDialog } from './a11y';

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
export function MemberModal({ me, tags, prof, champs, players, myFavs, startTab, onClose, onChange }) {
  const [view, setView] = useState('login'); // login | first
  const [tab, setTab] = useState(startTab || 'perfil'); // perfil | etiqueta | favoritos | cuenta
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
  const [favSel, setFavSel] = useState([]);
  useEffect(() => {
    if (!me) return;
    const m = tags[me.id];
    setText(m?.t || ''); setColor(m?.c || '#c8aa6e');
    setFavSel(myFavs || []);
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
    if (d) { setPass(''); setCode(''); await onChange(true); }
  };
  const saveProfile = async () => { if (await call({ action: 'set_profile', bio, champ, role, goal_lp: goal ? Number(goal) : null, default_acc: acc }, 'Perfil guardado.')) await onChange(); };
  const saveTag = async () => { if (await call({ action: 'set_tag', text, color }, 'Etiqueta guardada.')) await onChange(); };
  const clearTag = async () => { if (await call({ action: 'clear_tag' }, 'Etiqueta quitada.')) { setText(''); await onChange(); } };
  const changePw = async (e) => {
    e.preventDefault();
    if (np !== np2) { setErr('Las dos contraseñas nuevas no coinciden.'); setDone(''); return; }
    if (await call({ action: 'change_pw', current: cur, password: np }, 'Contraseña cambiada.')) { setCur(''); setNp(''); setNp2(''); }
  };
  const toggleFav = (id) => { setDone(''); setErr(''); setFavSel((f) => (f.includes(id) ? f.filter((x) => x !== id) : f.length >= 3 ? f : [...f, id])); };
  const saveFavs = async () => { if (await call({ action: 'set_favs', ids: favSel }, 'Favoritos guardados.')) await onChange(); };
  const logout = async () => { await call({ action: 'logout' }); await onChange(true); };
  const go = (t) => { setTab(t); setErr(''); setDone(''); };
  const msgs = <>{err && <div className="merr" role="alert">{err}</div>}{done && <div className="mok" role="status">{done}</div>}</>;
  const dlg = useDialog();

  return (
    <div className="kvmodal" role="dialog" aria-modal="true" aria-label="Acceso de miembros" onClick={onClose}>
      <div className="mbox" ref={dlg} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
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
              {[['perfil', 'Perfil'], ['etiqueta', 'Etiqueta'], ['favoritos', 'Favoritos'], ['cuenta', 'Cuenta']].map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => go(id)}>{l}</button>)}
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
            {tab === 'favoritos' && (
              <div className="mf">
                <small className="mnote">Elige hasta 3 compañeros. Sus datos de la semana te salen arriba de la web. ({favSel.length}/3)</small>
                <div className="cm-favs">
                  {(players || []).filter((p) => p.id !== me.id).map((p) => (
                    <button key={p.id} type="button" className={favSel.includes(p.id) ? 'on' : ''} aria-pressed={favSel.includes(p.id)} onClick={() => toggleFav(p.id)} disabled={!favSel.includes(p.id) && favSel.length >= 3}>{favSel.includes(p.id) ? '★ ' : ''}{nick(p.name)}</button>
                  ))}
                </div>
                {msgs}
                <button type="button" className="on" onClick={saveFavs} disabled={busy}>{busy ? 'Guardando…' : 'Guardar favoritos'}</button>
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
export function MemberAdmin({ pw, onTags, challenges, players, part = 'access' }) {
  const [list, setList] = useState([]);
  const [sel, setSel] = useState('');
  const [msg, setMsg] = useState('');
  const [code, setCode] = useState(null);
  const [bmsg, setBmsg] = useState('');
  const [bbusy, setBbusy] = useState(false);
  const call = async (body) => { const r = await memberApi(body, pw); if (!r.ok) { setMsg(r.error); return null; } return r.data; };
  const save = (name, obj) => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(obj)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  const today = new Date().toISOString().slice(0, 10);
  const load = async () => { const d = await call({ action: 'admin_status' }); if (d) setList(d.members); };
  useEffect(() => { if (part === 'access') load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const who = list.find((m) => String(m.id) === String(sel));
  const open = challenges?.open || [];

  if (part === 'tools') {
    return (
      <div className="adm-grid">
        <section className="adm-card">
          <h4>Avisos de Discord</h4>
          <p className="dim adm-help">El resumen semanal se envía solo los domingos. Aquí puedes lanzarlo, o comprobar a mano las subidas de liga y que los datos sigan actualizándose.</p>
          <div className="row">
            <button type="button" onClick={async () => { setMsg('Enviando…'); const d = await call({ action: 'send_summary' }); if (d) setMsg(d.sent ? 'Resumen enviado a Discord.' : d.reason || 'No se envió.'); }}>Enviar resumen semanal ahora</button>
            <button type="button" onClick={async () => {
              setMsg('Comprobando…');
              try {
                const r = await fetch('/api/alerts', { headers: { 'x-admin-password': pw }, cache: 'no-store' });
                const d = await r.json();
                setMsg([d.sent ? 'Aviso de subida enviado a Discord.' : d.reason || d.error || 'Comprobado.', d.health?.reason].filter(Boolean).join(' · '));
              } catch { setMsg('No se pudo comprobar.'); }
            }}>Comprobar subidas y datos</button>
          </div>
          {msg && <p className="adm-msg" role="status">{msg}</p>}
        </section>
        <section className="adm-card">
          <h4>Retos abiertos</h4>
          {open.length === 0 ? <p className="dim adm-help">No hay retos abiertos ahora mismo.</p> : (
            <div className="adm-list">
              {open.map((c) => (
                <div className="adm-row" key={c.id}>
                  <span>¿Quién llega antes a <b>{rankLabel(c.target)}</b>?<small className="dim"> Creado por {nick((players || []).find((p) => p.id === c.creator)?.name || '—')}</small></span>
                  <button type="button" className="adm-danger" onClick={async () => { if (confirm('¿Cancelar este reto?') && await call({ action: 'challenge_cancel', id: c.id })) onTags?.(); }}>Cancelar</button>
                </div>
              ))}
            </div>
          )}
        </section>
        <section className="adm-card wide">
          <h4>Copia de seguridad</h4>
          <p className="dim adm-help">Descarga a tu ordenador lo que no se puede recuperar de Riot: retos, votos, predicciones, perfiles, grupos y temporadas guardadas, y el historial de LP. Haz una de vez en cuando; el plan gratuito de Supabase no guarda copias. Las contraseñas no se incluyen.</p>
          <div className="row">
            <button type="button" disabled={bbusy} onClick={async () => {
              setBbusy(true); setBmsg('Preparando la copia…');
              const d = await call({ action: 'export_backup', part: 'social' });
              if (d?.backup) { save(`kbt-copia-social-${today}.json`, d.backup); setBmsg('Copia descargada.'); } else setBmsg('No se pudo preparar la copia.');
              setBbusy(false);
            }}>Descargar copia social</button>
            <button type="button" disabled={bbusy} onClick={async () => {
              setBbusy(true); setBmsg('Descargando el historial de LP…');
              const all = []; let from = 0, ok = true;
              while (from != null) {
                const d = await call({ action: 'export_backup', part: 'lp', from });
                if (!d) { ok = false; break; }
                all.push(...d.rows); from = d.next;
                setBmsg(`Descargando el historial de LP… ${all.length} registros`);
              }
              if (ok) { save(`kbt-historial-lp-${today}.json`, { app: 'KBT Stats', kind: 'lp_history', at: new Date().toISOString(), rows: all }); setBmsg(`Historial descargado: ${all.length} registros.`); } else setBmsg('No se pudo descargar el historial.');
              setBbusy(false);
            }}>Descargar historial de LP</button>
          </div>
          {bmsg && <p className="adm-msg" role="status">{bmsg}</p>}
        </section>
      </div>
    );
  }

  return (
    <div className="adm-grid">
      <section className="adm-card">
        <h4>Código de acceso</h4>
        <p className="dim adm-help">Elige a un miembro y genera su código. Lo usa en «Primera vez o restablecer»; vale una vez y caduca en 7 días.</p>
        <div className="row">
          <select value={sel} onChange={(e) => { setSel(e.target.value); setCode(null); setMsg(''); }} aria-label="Miembro">
            <option value="">Miembro…</option>
            {list.map((m) => <option key={m.id} value={m.id}>{nick(m.name)}</option>)}
          </select>
          <button type="button" disabled={!sel} onClick={async () => { setMsg(''); const d = await call({ action: 'admin_code', player_id: Number(sel) }); if (d) { setCode(d.code); load(); } }}>Generar código</button>
        </div>
        {code && who && <p className="adm-msg">Código para {nick(who.name)}: <b className="mcode">{code}</b>. Si genera otro, el anterior deja de valer.</p>}
        <div className="row">
          <button type="button" disabled={!sel || !who?.hasTag} onClick={async () => { if (await call({ action: 'clear_tag', player_id: Number(sel) })) { load(); onTags?.(); } }}>Quitar su etiqueta</button>
          <button type="button" disabled={!sel} onClick={async () => { if (await call({ action: 'clear_profile', player_id: Number(sel) })) { setMsg('Frase y aviso de dúo borrados.'); onTags?.(); } }}>Borrar su frase</button>
        </div>
        {msg && <p className="adm-msg" role="status">{msg}</p>}
      </section>
      <section className="adm-card">
        <h4>Estado de las cuentas</h4>
        <div className="adm-list">
          {list.map((m) => (
            <div className="adm-row" key={m.id}>
              <span>{nick(m.name)}</span>
              <span className="adm-tags"><em className={m.hasPw ? 'ok' : ''}>{m.hasPw ? 'Con contraseña' : 'Sin contraseña'}</em>{m.hasTag && <em>Etiqueta</em>}</span>
            </div>
          ))}
          {!list.length && <p className="dim adm-help">Cargando…</p>}
        </div>
      </section>
    </div>
  );
}

/* ---------- Interruptores del administrador (mantenimiento y acceso a los datos) ---------- */
export function MaintenanceSwitch({ pw, on, membersOnly, onChange }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const flip = async (key, value, ask) => {
    if (ask && !confirm(ask)) return;
    setBusy(true); setErr('');
    const r = await memberApi({ action: 'set_flag', key, on: value }, pw);
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    await onChange();
  };
  return (
    <>
      <h4 className="subsec" style={{ margin: '0 0 8px' }}>Acceso a la web</h4>
      <div className="row">
        <button type="button" className={on ? 'on' : ''} onClick={() => flip('maintenance', !on, !on ? '¿Cerrar la web? Nadie podrá verla hasta que la abras de nuevo (tú sí, con tu contraseña de administrador).' : '')} disabled={busy}>{on ? 'Abrir la web al público' : 'Cerrar la web (mantenimiento)'}</button>
        <button type="button" className={membersOnly ? 'on' : ''} onClick={() => flip('members_only', !membersOnly, membersOnly ? '¿Abrir los datos a cualquier visitante? Se verán rankings, fichas y partidas sin iniciar sesión.' : '')} disabled={busy}>{membersOnly ? 'Datos solo para miembros: activado' : 'Datos solo para miembros: desactivado'}</button>
      </div>
      <p className="dim" style={{ margin: 0 }}>{on ? 'La web está cerrada: los visitantes ven un aviso de mantenimiento. ' : 'La web está abierta. '}{membersOnly ? 'Sin iniciar sesión como miembro no se ve ningún dato.' : 'Cualquiera puede ver los datos sin iniciar sesión.'}</p>
      {err && <div className="merr" role="alert">{err}</div>}
    </>
  );
}

export function MaintenanceScreen({ kind = 'maintenance', pw, setPw, onLogin, onMember, msg }) {
  const priv = kind === 'members';
  return (
    <main className="mnt">
      <div className="mnt-box">
        <span className="kicker">KBT Stats</span>
        <h1>{priv ? 'Web privada' : 'Volvemos pronto'}</h1>
        <p>{priv ? 'Esta web es solo para miembros de KBT. Inicia sesión para ver los datos.' : 'La web está en mantenimiento. Estamos preparando algo nuevo.'}</p>
        {priv && <button type="button" className="on mnt-main" onClick={onMember}>Acceso de miembros</button>}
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
const weekLabel = (w) => { const m = /^(\d{4})-W(\d{2})$/.exec(w || ''); return m ? `Semana ${Number(m[2])} · ${m[1]}` : w; };
export function VotesPanel({ votes, players, me, onChange, onLogin }) {
  const [open, setOpen] = useState(null);
  const [hist, setHist] = useState(false);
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
      <div className="cm-tabs" role="tablist" aria-label="Votos">
        <button type="button" role="tab" aria-selected={!hist} className={!hist ? 'on' : ''} onClick={() => setHist(false)}>Esta semana</button>
        <button type="button" role="tab" aria-selected={hist} className={hist ? 'on' : ''} onClick={() => setHist(true)}>Histórico</button>
      </div>
      {hist && (
        <div className="cm-card">
          {!votes.history?.length && <Empty wrap={false} title="Aún no hay semanas cerradas" hint="Cuando termine esta semana, los ganadores de cada categoría quedarán guardados aquí." />}
          {votes.history?.length > 0 && (
            <div className="cm-hs">
              <div className="cm-h cm-hh"><span>Semana</span>{CATS.map((c) => <span key={c.id} title={c.title}>{c.icon} {c.title.split(' ').slice(-1)[0]}</span>)}</div>
              {votes.history.map((w) => (
                <div className="cm-h" key={w.week}>
                  <b>{weekLabel(w.week)}</b>
                  {CATS.map((c) => <span key={c.id}>{w.win?.[c.id] ? <>{w.win[c.id].ids.map(nameOf).join(', ')} <small>({w.win[c.id].n})</small></> : <small className="dim">—</small>}</span>)}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="cm-votes" hidden={hist}>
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
                {!shown.length && <li className="cm-zero"><b>Sin votos esta semana</b><span>{me ? 'Pulsa «Votar» y haz el primero.' : 'Entra como miembro para votar.'}</span></li>}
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
const STAKES = [0, 10, 25, 50, 100];
export function ChallengesPanel({ ch, players, me, curOf, ver, now, preds, onChange, onLogin }) {
  const [target, setTarget] = useState('');
  const [stake, setStake] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (!ch || !ch.ok) return null;
  const byId = Object.fromEntries(players.map((p) => [p.id, p]));
  const nm = (id) => (byId[id] ? nick(byId[id].name) : '—');
  const bank = ch.bank || {};
  const mine = me ? bank[me.id] : null;
  const run = async (body) => {
    setBusy(true); setErr('');
    const r = await memberApi(body);
    setBusy(false);
    if (!r.ok) { setErr(r.error); return false; }
    await onChange(); return true;
  };
  const board = players
    .map((p) => ({ p, w: ch.score?.[p.id]?.w || 0, h: ch.score?.[p.id]?.h || 0, f: preds?.score?.[p.id]?.hits || 0, bal: bank[p.id]?.bal ?? 100 }))
    .filter((x) => x.w || x.h || x.f || x.bal !== 100)
    .sort((a, b) => b.bal - a.bal || b.w - a.w);
  return (
    <>
      {me ? (
        <div className="cm-new">
          <select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Rango del reto">
            <option value="">¿Quién llega antes a…?</option>
            {GOAL_OPTIONS.slice(4).map((g) => <option key={g} value={g}>{rankLabel(g)}</option>)}
          </select>
          <button type="button" className="on" disabled={busy || !target} onClick={async () => { if (await run({ action: 'create_challenge', target_lp: Number(target) })) setTarget(''); }}>Crear reto</button>
          {mine && <span className="cm-bank" title="Puntos ficticios para apostar en los retos. Solo sirven para el ranking.">💰 {mine.bal} pts <small>· {mine.avail} libres</small></span>}
        </div>
      ) : (
        <div className="cm-new"><span className="dim">Entra como miembro para crear retos, apostar puntos y hacer tus predicciones.</span><button type="button" className="mini" onClick={onLogin}>Acceso de miembros</button></div>
      )}
      {me && (
        <div className="cm-stk" role="group" aria-label="Puntos a apostar">
          <span className="dim">Apuesta al elegir:</span>
          {STAKES.map((s) => <button key={s} type="button" className={stake === s ? 'on' : ''} onClick={() => setStake(s)} disabled={s > (mine?.bal ?? 0)}>{s === 0 ? 'Sin apuesta' : `${s} pts`}</button>)}
        </div>
      )}
      {err && <div className="merr" role="alert" style={{ marginBottom: 10 }}>{err}</div>}

      <div className="cm-chs">
        {ch.open.map((c) => (
          <article key={c.id} className="cm-card">
            <header><span className="cm-ic" aria-hidden="true">🎯</span><div><h4>¿Quién llega antes a {rankLabel(c.target)}?</h4><small>Creado por {nm(c.creator)} · {ago(c.at, now)} · solo Solo/Dúo{c.total ? ` · bote ${c.total} pts` : ''}</small></div></header>
            <ul className="cm-list">
              {[...c.eligible].filter((id) => byId[id]).sort((a, b) => (curOf(byId[b]) ?? -1) - (curOf(byId[a]) ?? -1)).map((id) => {
                const cur = curOf(byId[id]);
                const n = c.picks?.[id] || 0;
                const pool = c.pool?.[id] || 0;
                const isMine = c.mine === id;
                const Row = me ? 'button' : 'div';
                return (
                  <li key={id}>
                    <Row {...(me ? { type: 'button', onClick: () => run({ action: 'challenge_pick', id: c.id, pick_id: id, stake }), disabled: busy, 'aria-pressed': isMine } : {})} className={`cm-cand ${isMine ? 'mine' : ''} ${me ? 'can' : ''}`}>
                      <Avatar champ={byId[id].champs?.[0]?.name} ver={ver} size={28} />
                      <span className="cm-cn"><b>{nick(byId[id].name)}</b><small>{cur == null ? 'Sin clasificar' : `faltan ${Math.max(0, c.target - cur)} LP`}</small></span>
                      <span className="cm-v" title="Votos y puntos apostados">{n}{pool ? ` · ${pool}` : ''}{isMine ? ` ✓${c.myStake ? ` ${c.myStake}` : ''}` : ''}</span>
                    </Row>
                  </li>
                );
              })}
            </ul>
            <footer>
              <small className="dim">{me ? 'Toca a quien creas que llegará primero (con la apuesta elegida arriba).' : 'Entra para hacer tu predicción.'}{Object.values(c.picks || {}).some(Boolean) ? '' : ' Todavía no hay predicciones: la tuya sería la primera.'}</small>
              {me?.id === c.creator && <button type="button" className="mini" disabled={busy} onClick={() => confirm('¿Cancelar este reto?') && run({ action: 'challenge_cancel', id: c.id })}>Cancelar</button>}
            </footer>
          </article>
        ))}
        {!ch.open.length && <Empty title="No hay retos abiertos" hint={me ? 'Crea el primero: elige una liga objetivo y quien llegue antes se lleva el bote.' : 'Entra como miembro para crear el primero.'} />}
      </div>

      {(ch.done.length > 0 || board.length > 0) && (
        <div className="cm-chs two">
          {ch.done.length > 0 && (
            <article className="cm-card">
              <header><span className="cm-ic" aria-hidden="true">🏆</span><div><h4>Retos cerrados</h4><small>Se cierran solos con los datos de Riot</small></div></header>
              <ul className="cm-hist">
                {ch.done.map((c) => (
                  <li key={c.id}><b>{nm(c.winner)}</b> llegó primero a <b>{rankLabel(c.target)}</b><small>{c.wonAt ? ` · ${ago(c.wonAt, now)}` : ''}{c.total ? ` · bote ${c.total} pts` : ''}</small></li>
                ))}
              </ul>
            </article>
          )}
          {board.length > 0 && (
            <article className="cm-card">
              <header><span className="cm-ic" aria-hidden="true">📊</span><div><h4>Mejores pronosticadores</h4><small>💰 saldo · 🏁 retos ganados · 🎯 aciertos · 🔮 predicciones</small></div></header>
              <ul className="cm-list">
                {board.map((x, i) => <li key={x.p.id}><div className="cm-row"><span className="cm-n">{i + 1}. {nick(x.p.name)}</span><span className="cm-sc">💰 {x.bal} · 🏁 {x.w} · 🎯 {x.h} · 🔮 {x.f}</span></div></li>)}
              </ul>
            </article>
          )}
        </div>
      )}
    </>
  );
}

/* ---------- Predicción de la semana ---------- */
const PCATS = [
  { id: 'lp', icon: '📈', title: '¿Quién subirá más LP?', unit: (n) => `${n > 0 ? '+' : ''}${n} LP` },
  { id: 'wins', icon: '🏆', title: '¿Quién ganará más partidas?', unit: (n) => `${n} victoria${n === 1 ? '' : 's'}` },
];
export function PredictionsPanel({ preds, players, me, now, onChange, onLogin }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (!preds || !preds.ok) return null;
  const byId = Object.fromEntries(players.map((p) => [p.id, p]));
  const hrs = Math.max(0, Math.round((preds.closes - now) / 3600000));
  const state = preds.open ? `Abierta · cierra el martes 23:59 (hora UTC)${hrs < 48 ? `, en ${hrs} h` : ''}` : 'Cerrada · se puntúa el lunes con los datos de Riot';
  const pick = async (cat, id) => {
    setBusy(true); setErr('');
    const r = await memberApi({ action: 'pred_pick', category: cat, pick_id: id });
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    await onChange();
  };
  return (
    <>
      <h3 className="subsec">Predicción de la semana</h3>
      <p className="cm-note">{state}. Si aciertas ganas +25 pts para tus apuestas.</p>
      <div className="cm-chs">
        {PCATS.map((c) => {
          const live = preds.live?.[c.id] || {};
          const rows = players.map((p) => ({ p, v: live[p.id] ?? 0, n: preds.counts?.[c.id]?.[p.id] || 0 })).sort((a, b) => b.v - a.v || nick(a.p.name).localeCompare(nick(b.p.name)));
          const prev = preds.prev?.win?.[c.id];
          return (
            <article key={c.id} className="cm-card">
              <header><span className="cm-ic" aria-hidden="true">{c.icon}</span><div><h4>{c.title}</h4><small>Ahora: {rows[0] && rows[0].v > 0 ? `${nick(rows[0].p.name)} ${c.unit(rows[0].v)}` : 'sin cambios esta semana'}</small></div></header>
              <ul className="cm-list cm-scroll">
                {rows.map(({ p, v, n }) => {
                  const isMine = preds.mine?.[c.id] === p.id;
                  const can = me && preds.open;
                  const Row = can ? 'button' : 'div';
                  return (
                    <li key={p.id}>
                      <Row {...(can ? { type: 'button', onClick: () => pick(c.id, p.id), disabled: busy, 'aria-pressed': isMine } : {})} className={`cm-row ${isMine ? 'mine' : ''} ${can ? 'can' : ''}`}>
                        <span className="cm-n">{nick(p.name)}</span>
                        <span className="cm-sc2">{c.unit(v)}</span>
                        <span className="cm-v">{!preds.open && n ? `${n} · ` : ''}{isMine ? '✓' : ''}</span>
                      </Row>
                    </li>
                  );
                })}
              </ul>
              <footer>
                {!me && <button type="button" className="mini" onClick={onLogin}>Entra para predecir</button>}
                {prev && <small className="dim">Semana pasada: <b>{prev.length ? prev.map((id) => (byId[id] ? nick(byId[id].name) : '—')).join(', ') : 'nadie'}</b></small>}
              </footer>
            </article>
          );
        })}
      </div>
      {err && <div className="merr" role="alert" style={{ marginTop: 8 }}>{err}</div>}
    </>
  );
}

/* ---------- Favoritos ---------- */
const spark = (pts) => {
  if (!pts || pts.length < 2) return null;
  const min = Math.min(...pts), max = Math.max(...pts), r = max - min || 1;
  const d = pts.map((v, i) => `${(i / (pts.length - 1)) * 100},${26 - ((v - min) / r) * 22 - 2}`).join(' ');
  return <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="cm-spark" aria-hidden="true"><polyline points={d} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>;
};
export function FavStrip({ favs, players, stats, curOf, ver, tagOf, onEdit }) {
  const list = (favs || []).map((id) => players.find((p) => p.id === id)).filter(Boolean);
  if (!list.length) return (
    <div className="cm-favhint"><span>⭐ Elige hasta 3 compañeros favoritos y verás aquí cómo van esta semana.</span><button type="button" className="mini" onClick={onEdit}>Elegir favoritos</button></div>
  );
  return (
    <section className="cm-fs" aria-label="Tus favoritos">
      <div className="cm-fh"><b>⭐ Tus favoritos · esta semana</b><button type="button" className="mini" onClick={onEdit}>Editar</button></div>
      <div className="cm-fg">
        {list.map((p) => {
          const lp = stats?.lp7?.[p.id], w = stats?.wins7?.[p.id], cur = curOf(p);
          return (
            <article key={p.id} className="cm-fav">
              <Avatar champ={p.champs?.[0]?.name} ver={ver} size={40} />
              <div className="cm-fi">
                <strong>{nick(p.name)}{tagOf?.(p)}</strong>
                <small>{cur == null ? 'Sin clasificar' : rankLabel(cur)}</small>
              </div>
              <div className={`cm-fd ${lp > 0 ? 'up' : lp < 0 ? 'down' : ''}`}>
                <b>{lp == null ? '—' : `${lp > 0 ? '▲ +' : lp < 0 ? '▼ ' : ''}${lp} LP`}</b>
                <small>{w == null ? '' : `${w} victoria${w === 1 ? '' : 's'}`}</small>
              </div>
              {spark(stats?.spark?.[p.id])}
            </article>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- Objetivos del equipo ---------- */
const STATUS = { done: 'Conseguido', ahead: 'Vais bien', behind: 'Por detrás' };
const fmt = (n, dec = 0) => (n == null ? '–' : Number(n).toLocaleString('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec }));
export function TeamGoals({ goals }) {
  if (!goals || !goals.items) return null;
  return (
    <>
      <p className="cm-note">Objetivos de {goals.label}. {goals.basis ? `Las metas se calculan con la media de los últimos ${goals.basis} mes${goals.basis > 1 ? 'es' : ''} del grupo, un poco por encima para que cuesten.` : 'Todavía no hay meses anteriores para calcular las metas.'} Quedan {goals.daysLeft} día{goals.daysLeft === 1 ? '' : 's'}.</p>
      <div className="cm-goals">
        {goals.items.map((g) => {
          const pct = g.target ? Math.max(0, Math.min(100, (g.cur / g.target) * 100)) : 0;
          return (
            <article key={g.key} className={`cm-card cm-goal2 ${g.status || ''}`}>
              <header><div><h4>{g.label}</h4>{g.status && <small className="cm-st">{STATUS[g.status]}</small>}</div></header>
              <div className="cm-gv"><strong>{fmt(g.cur, g.dec || 0)}{g.unit}</strong>{g.target != null && <span>de {fmt(g.target, g.dec || 0)}{g.unit}</span>}</div>
              {g.target != null && <span className="cm-bar cm-bar2" aria-hidden="true"><b style={{ width: `${pct}%` }} /></span>}
              <small className="dim">{g.target == null ? 'Sin meta todavía' : g.kind === 'count' ? (g.cur >= g.target ? 'Meta alcanzada' : `Faltan ${fmt(g.target - g.cur)}${g.unit}${g.proj != null ? ` · a este ritmo: ${fmt(g.proj)}${g.unit}` : ''}`) : (g.cur >= g.target ? 'Media por encima de la meta' : `Media actual por debajo de la meta (${fmt(g.target, g.dec || 0)}${g.unit})`)}</small>
            </article>
          );
        })}
      </div>
    </>
  );
}

/* ---------- Salón de la fama ---------- */
const fmtDate = (ms) => new Date(ms).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
export function HallOfFame({ hof, extra, players, ver }) {
  const items = [...(hof || []), ...(extra || [])];
  const byId = Object.fromEntries(players.map((p) => [p.id, p]));
  if (!items.length) return <><h3 className="subsec">Salón de la fama</h3><Empty title="El salón de la fama está vacío" hint="Los récords del grupo se registran con las partidas descargadas y aparecerán aquí con su fecha." /></>;
  return (
    <>
      <h3 className="subsec">Salón de la fama</h3>
      <div className="cm-hof">
        {items.map((r) => {
          const p = byId[r.id];
          if (!p) return null;
          return (
            <article key={r.key} className="cm-card cm-rec">
              <span className="cm-ic" aria-hidden="true">{r.icon}</span>
              <div className="cm-rb">
                <small>{r.title}</small>
                <strong>{r.value}</strong>
                {r.detail && <small>{r.detail}</small>}
                <span className="cm-rw"><Avatar champ={p.champs?.[0]?.name} ver={ver} size={22} />{nick(p.name)}</span>
                <small className="dim">{r.at ? fmtDate(r.at) : r.note}</small>
              </div>
            </article>
          );
        })}
      </div>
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
.kvmodal .mtabs{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px}
.kvmodal .mtabs button{width:100%;min-width:0;padding-left:4px;padding-right:4px;text-align:center;justify-content:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kvmodal .mtabs button:only-child,.kvmodal .mtabs:has(button:nth-child(2):last-child) button{white-space:normal}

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
.cm-tabs{display:flex;gap:6px;margin:0 0 12px}
.cm-tabs button{min-width:0}
.cm-note{margin:0 0 12px;font-size:13px;opacity:.8}
.cm-hs{display:flex;flex-direction:column;gap:2px;overflow-x:auto}
.cm-h{display:grid;grid-template-columns:minmax(110px,1.1fr) repeat(3,minmax(0,1fr));gap:8px;padding:7px 4px;font-size:13px;border-bottom:1px solid rgba(127,127,127,.2);min-width:480px}
.cm-h:last-child{border:0}
.cm-hh{font-size:12px;opacity:.7;text-transform:uppercase;letter-spacing:.05em}
.cm-bank{margin-left:auto;padding:4px 10px;border:1px solid rgba(200,170,110,.5);background:rgba(200,170,110,.08);font-size:14px;white-space:nowrap}
.cm-bank small{opacity:.7}
.cm-stk{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 12px;font-size:13px}
.cm-stk button{min-width:0;padding:3px 10px;font-size:13px}
.cm-sc2{font-size:13px;text-align:right;opacity:.85;white-space:nowrap}
.cm-scroll{max-height:360px;overflow:auto}
.cm-favs{display:flex;flex-wrap:wrap;gap:6px}
.cm-favs button{min-width:0}
.cm-favhint{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin:10px 0;padding:8px 12px;border:1px dashed rgba(200,170,110,.45);font-size:13px}
.cm-fs{margin:12px 0;padding:10px 12px;border:1px solid rgba(200,170,110,.4);background:rgba(127,127,127,.05)}
.cm-fh{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;font-size:14px}
.cm-fg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.cm-fav{display:grid;grid-template-columns:40px minmax(0,1fr) auto;grid-template-rows:auto 26px;gap:2px 10px;align-items:center;padding:8px;border:1px solid rgba(200,170,110,.25);color:var(--gold,#c8aa6e)}
.cm-fav>*:first-child{grid-row:1/3}
.cm-fi{display:flex;flex-direction:column;min-width:0;color:inherit}
.cm-fi strong{font-size:15px;color:var(--text,#e8dcc4);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:flex;align-items:center}
.cm-fi small,.cm-fd small{font-size:12px;opacity:.7;color:var(--text,#e8dcc4)}
.cm-fd{display:flex;flex-direction:column;align-items:flex-end;font-size:14px}
.cm-fd.up b{color:#19f0e0}
.cm-fd.down b{color:#ff4655}
.cm-spark{grid-column:2/4;width:100%;height:26px;color:var(--gold,#c8aa6e);opacity:.85}
.cm-hof{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:6px}
.cm-rec{flex-direction:row;align-items:stretch;gap:12px}
.cm-rb{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}
.cm-rb .dim{margin-top:auto;padding-top:4px}
.cm-rec .cm-ic{align-self:flex-start}
.cm-rb small{font-size:12px;opacity:.7}
.cm-rb strong{font-size:20px;line-height:1.15;color:var(--gold,#c8aa6e)}
.cm-rw{display:flex;align-items:center;gap:7px;font-size:14px}
.lp-which{margin:0 0 12px;display:inline-flex}
.who .altsw,.rolecard h3 .altsw{margin-left:10px;vertical-align:middle}
.cmp-side{display:flex;flex-direction:column;gap:8px;flex:1;min-width:0}
.cmp-side select{width:100%}
.cmp-sw{display:flex}

/* Resumen de la semana: columnas fijas para que todo quede alineado en cada fila */
.wrap .wk-row{display:grid;grid-template-columns:minmax(170px,1.1fr) minmax(0,1.5fr) 150px 190px 120px;gap:14px;align-items:center}
.wrap .wk-row .wk-elo{text-align:left}
.wrap .wk-row .promo{justify-self:start}
.wrap .wk-row .delta{text-align:right;white-space:nowrap;min-width:0;flex:none}
@media (max-width:860px){
  .wrap .wk-row{grid-template-columns:minmax(0,1fr) auto;row-gap:4px}
  .wrap .wk-row .dim{grid-column:1;order:3}
  .wrap .wk-row .wk-elo{grid-column:2;order:4;text-align:right}
  .wrap .wk-row .promo{grid-column:1 / -1;order:5}
  .wrap .wk-row .promo.none{display:none}
}
/* Premios: dos grupos de 4 */
.awards.aw4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:22px}
/* Campeones del equipo: cuatro columnas */
.cards.teamc{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
/* Mapa de horarios */
.hm-grid{display:grid;grid-template-columns:46px repeat(24,minmax(0,1fr)) 90px;gap:5px;align-items:center}
.hm-grid i{display:block;height:34px;background:#c8aa6e}
.hm-grid i.peak{outline:2px solid #19f0e0;outline-offset:1px}
.hm-d,.hm-th{font-size:12px;opacity:.75}
.hm-th{text-align:right}
.hm-h{font-size:11px;opacity:.6;text-align:center;white-space:nowrap;overflow:visible}
.hm-tot{display:flex;flex-direction:column;align-items:stretch;gap:4px;font-size:13px}
.hm-tot b{font-weight:600;color:#c8aa6e;text-align:right}
.hm-tot u{display:block;height:3px;background:#19f0e0;opacity:.75}
.hm-hb{display:flex;align-items:flex-end;height:48px;margin-top:6px}
.hm-hb u{display:block;width:100%;background:rgba(25,240,224,.55)}
.hm .hsum{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-top:22px;padding-top:20px;border-top:1px solid rgba(200,170,110,.35)}
.hm .hsum>div{padding:14px 16px;background:rgba(200,170,110,.06);border:1px solid rgba(200,170,110,.25)}
@media (max-width:1299px){.cards.teamc{grid-template-columns:repeat(2,minmax(0,1fr))}.awards.aw4{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:760px){
  .hm-grid{grid-template-columns:34px repeat(24,minmax(0,1fr));gap:3px}
  .hm-grid i{height:26px}.hm-tot,.hm-th{display:none}
  .hm-h:not(.m){visibility:hidden}
  .hm .hsum{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:640px){.cards.teamc,.awards.aw4{grid-template-columns:minmax(0,1fr)}}

/* Panel de administración */
.admin{border-style:solid;padding:22px 24px;gap:18px}
.adm-head{display:flex;align-items:flex-end;justify-content:space-between;gap:14px;flex-wrap:wrap}
.adm-head h3{font-size:1.6rem;color:var(--gold-hi)}
.adm-head p{margin:2px 0 0}
.adm-chips{display:flex;gap:8px;flex-wrap:wrap}
.adm-chip{padding:3px 12px;border:1px solid var(--goldline);font-size:.82rem;color:var(--muted)}
.adm-chip.ok{color:var(--win);border-color:rgba(10,200,185,.5)}
.adm-chip.bad{color:var(--loss);border-color:rgba(232,64,87,.55)}
.adm-tabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));border:1px solid var(--goldline)}
.adm-tabs button{border:0;border-radius:0;padding:11px 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.adm-tabs button+button{border-left:1px solid var(--goldline)}
.adm-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:stretch}
.adm-grid.one{grid-template-columns:minmax(0,1fr)}
.adm-card{display:grid;align-content:start;gap:12px;padding:18px 20px;border:1px solid var(--goldline);background:rgba(9,20,40,.72);min-width:0}
.adm-card h4{font-family:var(--head);font-weight:400;font-size:1.2rem;color:var(--gold-hi);margin:0}
.adm-card.wide{grid-column:1 / -1}
.adm-help{margin:0;font-size:.9rem}
.adm-msg{margin:0;padding:8px 12px;border-left:3px solid var(--gold);background:rgba(200,170,110,.07);font-size:.92rem}
.adm-card .row input{flex:1 1 200px;min-width:0}
.adm-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
.adm-kpis>div{padding:14px 16px;border:1px solid var(--goldline);background:rgba(9,20,40,.72)}
.adm-kpis>div{display:flex;flex-direction:column;justify-content:center;gap:2px;min-height:86px}
.adm-kpis b{display:block;font-family:var(--body);font-weight:600;font-variant-numeric:lining-nums tabular-nums;font-size:1.55rem;color:var(--gold);line-height:1.15;white-space:nowrap}
.adm-kpis+.adm-card,.adm-kpis+.adm-grid{margin-top:16px}
.adm-kpis span{color:var(--muted);font-size:.84rem}
.adm-list{display:grid;border:1px solid var(--line)}
.adm-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.adm-row:last-child{border-bottom:0}
.adm-row small{display:block}
.adm-row .row{gap:8px}
.adm-row button,.adm-danger{padding:5px 12px;font-size:.86rem}
.adm-danger{border-color:rgba(232,64,87,.55);color:var(--loss)}
.adm-danger:hover{background:rgba(232,64,87,.1);border-color:var(--loss)}
.adm-tags{display:flex;gap:6px;flex-wrap:wrap}
.adm-tags em{font-style:normal;font-size:.76rem;padding:1px 8px;border:1px solid var(--goldline);color:var(--muted)}
.adm-tags em.ok{color:var(--win);border-color:rgba(10,200,185,.5)}
[data-theme="light"] .adm-card,[data-theme="light"] .adm-kpis>div{background:rgba(255,255,255,.8)}
@media (max-width:860px){
  .admin{padding:16px 14px}
  .adm-tabs{display:flex;overflow-x:auto}
  .adm-tabs button{flex:none;padding:11px 14px}
  .adm-grid{grid-template-columns:minmax(0,1fr)}
  .adm-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}
}

@media (max-width:1000px){.cm-goals{grid-template-columns:repeat(2,minmax(0,1fr))}.cm-hof{grid-template-columns:repeat(2,minmax(0,1fr))}.cm-fg{grid-template-columns:minmax(0,1fr)}.cm-bank{margin-left:0}}
@media (max-width:520px){.cm-goals{grid-template-columns:minmax(0,1fr)}.cm-tabs button{flex:1}.cm-hof{grid-template-columns:minmax(0,1fr)}}

.wrap .wk-row .promo{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:152px;min-width:152px;white-space:nowrap;text-align:center}
.wrap .wk-row .promo.none{visibility:hidden}
.wrap .wk-row .wk-elo{display:inline-block;min-width:104px}
@media (max-width:720px){.wrap .wk-row .promo{width:auto;min-width:0}.wrap .wk-row .promo.none{display:none}}
.cm-goals{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:6px}
.cm-goal2 .cm-gv{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.cm-goal2 .cm-gv strong{font-size:26px;line-height:1;color:var(--gold,#c8aa6e)}
.cm-goal2 .cm-gv span{font-size:13px;opacity:.7}
.cm-bar2{height:8px}
.cm-st{font-size:12px;letter-spacing:.04em;text-transform:uppercase}
.cm-goal2.done .cm-bar b{background:#19f0e0}.cm-goal2.done .cm-st{color:#19f0e0}
.cm-goal2.ahead .cm-st{color:var(--gold,#c8aa6e)}
.cm-goal2.behind .cm-st{color:#ff4655}.cm-goal2.behind .cm-bar b{background:#ff4655}
.mnt-main{display:block;width:100%;margin:0 0 16px;padding:10px 12px}

@media (max-width:1000px){.cm-votes{grid-template-columns:minmax(0,1fr)}.cm-chs,.cm-chs.two{grid-template-columns:minmax(0,1fr)}}
@media (max-width:520px){.cm-two{grid-template-columns:minmax(0,1fr)}.cm-card{padding:12px}.cm-lfg{padding:8px 10px}.cm-row{grid-template-columns:minmax(0,84px) minmax(0,1fr) auto}}
`;
