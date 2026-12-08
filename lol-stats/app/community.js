'use client';
import { useMemo, useState } from 'react';
import { nick, iconUrl, hide } from './ui';

/* =====================================================================
   Funciones de miembros: etiqueta, perfil, objetivo, «Busco dúo»,
   votos semanales y retos. Todo habla con /api/member.
   ===================================================================== */

const TIER_NAMES = ['Hierro', 'Bronce', 'Plata', 'Oro', 'Platino', 'Esmeralda', 'Diamante', 'Maestro'];
const DIVN = ['IV', 'III', 'II', 'I'];
export const ROLE = { TOP: 'Top', JUNGLE: 'Jungla', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Soporte' };
export const CATS = [
  { id: 'mvp', icon: '🏅', title: 'MVP de la semana', sub: 'Quien más ha aportado' },
  { id: 'play', icon: '✨', title: 'Mejor jugada', sub: 'La que se comentó por Discord' },
  { id: 'troll', icon: '🤡', title: 'Mayor troleo', sub: 'El que más se la ha ganado' },
];

// Valor en LP totales (400 por liga, 100 por división) → «Platino II», «Maestro»
export const rankLabel = (v) => (v >= 2800 ? 'Maestro' : `${TIER_NAMES[Math.floor(v / 400)]} ${DIVN[Math.floor((v % 400) / 100)]}`);
export const GOAL_OPTIONS = Array.from({ length: 25 }, (_, i) => 400 + i * 100); // Bronce IV … Maestro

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
export const SWATCHES = ['#c8aa6e', '#19f0e0', '#ff4655', '#8b5cff', '#5ab0ff', '#7bd88f', '#ff9f43', '#ff6b9d', '#e8e8e8', '#27364a'];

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
