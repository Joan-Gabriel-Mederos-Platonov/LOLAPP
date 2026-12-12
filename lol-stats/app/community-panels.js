'use client';
import { useEffect, useState } from 'react';
import { nick, Avatar, avatarSrc } from './ui';
import { Empty } from './empty';
import { useDialog } from './a11y';
import { PTag, SWATCHES, ROLE, CATS, memberApi, GOAL_OPTIONS, rankLabel } from './community';

/* Paneles del área de miembros (perfil, votos, retos, predicciones, favoritos, objetivos, salón de la fama y herramientas de admin).
   Se descargan solo cuando hacen falta; lo pequeño que se ve desde el principio (etiquetas, aviso de mantenimiento, «Busco dúo») está en community.js. */

export function MemberModal({ me, tags, prof, champs, players, myFavs, ver, startTab, onClose, onChange }) {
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
  const [avatar, setAvatar] = useState('');
  const [avDirty, setAvDirty] = useState(false);
  const [avBusy, setAvBusy] = useState(false);
  const [photo, setPhoto] = useState('');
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
    setBio(prof?.b || ''); setAvatar(prof?.a || ''); setPhoto(''); setAvDirty(false); setChamp(prof?.c || ''); setRole(prof?.r || ''); setGoal(prof?.g ? String(prof.g) : ''); setAcc(prof?.d === 'alt' ? 'alt' : 'main');
  }, [me?.id]);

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
  const pickAvatar = (a) => { setAvatar(a); setAvDirty(true); };
  // Reduce la foto a 128 px cuadrados y la comprime hasta que ocupe muy poco (cabe en la base de datos gratuita).
  const onFile = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    setErr(''); setAvBusy(true);
    try {
      if (!f.type.startsWith('image/')) throw new Error('Elige un archivo de imagen.');
      const bmp = await window.createImageBitmap(f);
      // Dos copias: una pequeña (128 px) para las burbujas y otra grande (hasta 640 px) para verla ampliada
      const make = (S, steps, max) => {
        const cv = document.createElement('canvas'); cv.width = cv.height = S;
        const g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
        const side = Math.min(bmp.width, bmp.height);
        g.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, S, S);
        for (const [type, q] of steps) { const d = cv.toDataURL(type, q); if (d.startsWith(`data:${type}`) && d.length <= max) return d; }
        return '';
      };
      const out = make(128, [['image/webp', 0.85], ['image/webp', 0.7], ['image/webp', 0.5], ['image/jpeg', 0.7], ['image/jpeg', 0.5]], 8800);
      let big = '';
      for (const S of [640, 512, 384, 256]) { big = make(S, [['image/webp', 0.86], ['image/webp', 0.75], ['image/webp', 0.62], ['image/webp', 0.5], ['image/jpeg', 0.7], ['image/jpeg', 0.55]], 88000); if (big) break; }
      if (!out || !big) throw new Error('La imagen es demasiado compleja; prueba con otra.');
      setPhoto(big);
      pickAvatar(`u:${out}`);
    } catch (x) { setErr(x.message || 'No se pudo usar esa imagen.'); }
    setAvBusy(false);
  };
  const saveProfile = async () => { if (await call({ action: 'set_profile', bio, champ, role, goal_lp: goal ? Number(goal) : null, default_acc: acc, ...(avDirty ? { avatar, ...(photo && avatar.startsWith('u:') ? { photo } : {}) } : {}) }, 'Perfil guardado.')) { setAvDirty(false); await onChange(); } };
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
                <div className="avpick">
                  <span className="av avbig">{(() => { const s = avatarSrc(avatar, ver); return s ? <img src={s} alt="Tu foto de perfil" /> : <i>{nick(me.name).slice(0, 1)}</i>; })()}</span>
                  <div className="avbtns">
                    <b>Foto de perfil</b>
                    <small className="dim">Se ve en el podio, las tablas y todas las burbujas. Si no eliges ninguna, se usa tu campeón más jugado.</small>
                    <div className="avctl">
                      <label className="avup">{avBusy ? 'Procesando…' : 'Subir imagen'}<input type="file" accept="image/*" onChange={onFile} hidden disabled={avBusy} /></label>
                      <select aria-label="Usar el icono de un campeón" value={avatar.startsWith('c:') ? avatar.slice(2) : ''} onChange={(e) => pickAvatar(e.target.value ? `c:${e.target.value}` : '')}>
                        <option value="">Elegir campeón…</option>
                        {(champs || []).map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                      {avatar && <button type="button" onClick={() => pickAvatar('')}>Quitar</button>}
                    </div>
                    {avDirty && <small className="dim">Pulsa «Guardar perfil» para aplicar el cambio.</small>}
                  </div>
                </div>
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
  const [ready, setReady] = useState(true);
  const [days, setDays] = useState(30);
  const [hmsg, setHmsg] = useState('');
  const load = async () => { const d = await call({ action: 'admin_status' }); if (d) { setList(d.members); setReady(d.hiddenReady !== false); } };
  useEffect(() => {
    if (part !== 'access') return;
    load();
    try { const v = Number(localStorage.getItem('kbt_inactive_days')); if ([14, 30, 60, 90].includes(v)) setDays(v); } catch {}
  }, []);
  // Miembros inactivos: sin entrar a la web en X días (o que nunca han entrado). Los ocultos van aparte.
  const nowS = Date.now() / 1000;
  const since = (m) => (m.lastSeen ? Math.floor((nowS - m.lastSeen) / 86400) : null);
  const seenLabel = (m) => { const d = since(m); return d == null ? (m.hasPw ? 'Sin datos aún' : 'Nunca ha entrado') : d === 0 ? 'Entró hoy' : d === 1 ? 'Entró ayer' : `Hace ${d} días`; };
  const inactive = list.filter((m) => !m.hidden && (m.lastSeen ? since(m) >= days : !m.hasPw)).sort((a, b) => (a.lastSeen || 0) - (b.lastSeen || 0));
  const hiddenList = list.filter((m) => m.hidden);
  const setHide = async (m, hide) => {
    if (hide && !confirm(`¿Ocultar a ${nick(m.name)}? Dejará de salir en los tops y no podrá entrar hasta que lo reactives. Sus partidas no se borran.`)) return;
    setHmsg('');
    if (await call({ action: 'admin_hide', player_id: m.id, hide })) { setHmsg(hide ? `${nick(m.name)} está oculto.` : `${nick(m.name)} vuelve a estar activo y ya puede entrar.`); load(); onTags?.(); }
  };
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
    <div className="adm-grid adm-mgrid">
      <section className="adm-card adm-code">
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
      <section className="adm-card adm-accs">
        <h4>Estado de las cuentas</h4>
        <div className="adm-list">
          {list.map((m) => (
            <div className="adm-row" key={m.id}>
              <span>{nick(m.name)}<small className="dim">{seenLabel(m)}</small></span>
              <span className="adm-tags"><em className={m.hasPw ? 'ok' : ''}>{m.hasPw ? 'Con contraseña' : 'Sin contraseña'}</em>{m.hasTag && <em>Etiqueta</em>}{m.hidden && <em className="hid">Oculto</em>}</span>
            </div>
          ))}
          {!list.length && <p className="dim adm-help">Cargando…</p>}
        </div>
      </section>
      <section className="adm-card adm-idle">
        <h4>Miembros inactivos</h4>
        <p className="dim adm-help">Quien no entra a la web en un tiempo aparece aquí. Si lo ocultas, deja de salir en los tops, clasificaciones, votos y avisos de Discord, pero sus partidas se siguen guardando. No podrá iniciar sesión hasta que lo reactives.</p>
        {!ready && <p className="adm-msg">Falta ejecutar <b>miembros-ocultos.sql</b> en Supabase (SQL Editor) para usar esta sección.</p>}
        <div className="row">
          <label className="dim" htmlFor="idle-days">Inactivo tras</label>
          <select id="idle-days" value={days} onChange={(e) => { const v = Number(e.target.value); setDays(v); try { localStorage.setItem('kbt_inactive_days', String(v)); } catch {} }}>
            {[14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} días sin entrar</option>)}
          </select>
        </div>
        <div className="adm-list">
          {inactive.map((m) => (
            <div className="adm-row" key={m.id}>
              <span>{nick(m.name)}<small className="dim">{seenLabel(m)}</small></span>
              <button type="button" className="adm-danger" disabled={!ready} onClick={() => setHide(m, true)}>Ocultar</button>
            </div>
          ))}
          {list.length > 0 && !inactive.length && <p className="dim adm-help">Nadie lleva {days} días sin entrar.</p>}
        </div>
        {hiddenList.length > 0 && <>
          <h5>Ocultos ({hiddenList.length})</h5>
          <div className="adm-list">
            {hiddenList.map((m) => (
              <div className="adm-row" key={m.id}>
                <span>{nick(m.name)}<small className="dim">Oculto desde el {new Date(m.hidden * 1000).toLocaleDateString('es-ES')} · última visita: {seenLabel(m).toLowerCase()}</small></span>
                <button type="button" onClick={() => setHide(m, false)}>Reactivar</button>
              </div>
            ))}
          </div>
        </>}
        {hmsg && <p className="adm-msg" role="status">{hmsg}</p>}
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
                      <Avatar champ={byId[id].champs?.[0]?.name} pid={id} ver={ver} size={28} />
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
              <Avatar champ={p.champs?.[0]?.name} pid={p.id} ver={ver} size={40} />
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
                <span className="cm-rw"><Avatar champ={p.champs?.[0]?.name} pid={p.id} ver={ver} size={22} />{nick(p.name)}</span>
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
