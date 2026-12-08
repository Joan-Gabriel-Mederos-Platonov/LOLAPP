'use client';
import { useCallback, useEffect, useState } from 'react';
import { nick } from './ui';
import { MemberAdmin, MaintenanceSwitch } from './community-panels';
import { tabKeys } from './a11y';

const ADM_TABS = [['estado', 'Estado'], ['jugadores', 'Jugadores'], ['grupos', 'Grupos y temporadas'], ['miembros', 'Miembros'], ['avisos', 'Avisos y copias'], ['salud', 'Salud']];

const fmtDate = (ms) => (ms ? new Date(ms).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '–');
const ageText = (ms) => { if (!ms) return 'nunca'; const m = Math.floor((Date.now() - ms) / 60000); return m < 1 ? 'ahora mismo' : m < 90 ? `hace ${m} min` : m < 2880 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`; };
const mb = (b) => `${(b / 1048576).toFixed(b < 10485760 ? 1 : 0)} MB`;

function HealthTab({ admin, pw }) {
  const [h, setH] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const load = useCallback(async () => { const d = await admin({ action: 'health' }); if (d?.health) setH(d.health); }, [admin]);
  useEffect(() => { load(); }, []);
  async function backup() {
    setBusy(true); setNote('Haciendo la copia… puede tardar hasta un minuto.');
    try {
      const d = await admin({ action: 'backup_now' });
      setNote(d?.ok ? `Copia guardada: ${d.name} (${mb(d.bytes)})${d.partial ? '. Algunas tablas quedaron incompletas por tiempo.' : '.'}` : 'No se pudo hacer la copia. Revisa que el almacenamiento de Supabase esté activo.');
      await load();
    } catch { setNote('No se pudo hacer la copia.'); }
    setBusy(false);
  }
  if (!h) return <p className="dim">Cargando estado…</p>;
  const stale = !h.lastRefresh || Date.now() - h.lastRefresh > 3 * 3600_000;
  const db = h.db;
  const warn = db.known && db.pct >= 80;
  const bk = h.backups?.[0];
  const bkOld = !bk || (bk.at && Date.now() - Date.parse(bk.at) > 9 * 86400_000);
  return (
    <>
      <div className="adm-kpis">
        <div><b className={stale ? 'adm-bad' : ''}>{ageText(h.lastRefresh)}</b><span>Última actualización de datos</span></div>
        <div><b>{h.queue ?? '–'}</b><span>Partidas en cola</span></div>
        <div><b className={h.error ? 'adm-bad' : ''}>{h.error ? 'Con error' : 'Sin errores'}</b><span>Último refresco</span></div>
        <div><b className={!h.alertsAt || Date.now() - h.alertsAt > 2 * 3600_000 ? 'adm-bad' : ''}>{ageText(h.alertsAt)}</b><span>Último paso del job de avisos</span></div>
        <div><b>{h.participants ?? '–'}</b><span>Filas de partidas</span></div>
        <div><b>{h.lpRows ?? '–'}</b><span>Puntos de historial de LP</span></div>
      </div>
      {h.error && <section className="adm-card"><h4>Último error de actualización</h4><p className="dim">{fmtDate(h.error.at)} · {h.error.msg}</p></section>}
      <section className="adm-card">
        <h4>Base de datos (plan gratuito)</h4>
        {db.known ? (
          <>
            <div className={`adm-meter ${warn ? 'warn' : ''}`} role="img" aria-label={`Base de datos al ${db.pct}% del límite`}><i style={{ width: `${Math.min(db.pct, 100)}%` }} /></div>
            <p className={warn ? 'adm-bad' : 'dim'}>{mb(db.bytes)} de {mb(db.limit)} ({db.pct}%). {warn ? 'Pasa del 80%: conviene limpiar datos antiguos. También se avisa por Discord.' : 'Todo bien: se avisa por Discord al llegar al 80%.'}</p>
          </>
        ) : <p className="dim">Para ver el uso de la base de datos hay que crear una función en Supabase (SQL «salud-y-copias.sql», un solo paso).</p>}
      </section>
      <section className="adm-card">
        <h4>Copias de seguridad semanales</h4>
        <p className="dim adm-help">Supabase gratis no hace copias. Cada semana se guarda todo (partidas, LP, miembros, votos) comprimido en un almacén privado y se conservan las últimas 4.</p>
        {bkOld && <p className="adm-bad">{bk ? 'La última copia tiene más de 9 días: revisa el job semanal en cron-job.org.' : 'Todavía no hay ninguna copia.'}</p>}
        <div className="adm-list">
          {(h.backups || []).map((f) => <div className="adm-row" key={f.name}><span>{f.name}</span><small className="dim">{f.bytes ? mb(f.bytes) : ''}</small></div>)}
        </div>
        <div className="row"><button type="button" disabled={busy} onClick={backup}>{busy ? 'Haciendo copia…' : 'Hacer copia ahora'}</button><button type="button" disabled={busy} onClick={load}>Actualizar estado</button></div>
        {note && <p className="dim" role="status">{note}</p>}
      </section>
    </>
  );
}

export default function AdminPanel({ data, gid, admin, pw, maint, membersOnly, challenges, reloadTags, reload, load }) {
  const [tab, setTab] = useState('estado');
  const tabProps = tabKeys(ADM_TABS.map(([k]) => k), tab, setTab, 'adm');
  const [rid, setRid] = useState('');
  const [gname, setGname] = useState('');
  const [altOf, setAltOf] = useState('');
  const [altRid, setAltRid] = useState('');
  const [slabel, setSlabel] = useState('');
  const groupName = data.groups?.find((g) => g.id === (gid || data.group))?.name || '';
  const alts = data.players.filter((p) => p.alt).length;
  const when = data.lastRefresh ? new Date(data.lastRefresh).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '–';
  return (
    <>
      <div className="adm-head">
        <div><h3>Panel de administración</h3><p className="dim">{groupName ? `Grupo activo: ${groupName}` : 'Gestión del grupo'}</p></div>
        <div className="adm-chips">
          <span className={`adm-chip ${maint ? 'bad' : 'ok'}`}>{maint ? 'Web cerrada' : 'Web abierta'}</span>
          <span className="adm-chip">{membersOnly ? 'Datos solo para miembros' : 'Datos públicos'}</span>
        </div>
      </div>
      <div className="adm-tabs" role="tablist" aria-label="Secciones de administración">
        {ADM_TABS.map(([k, l]) => <button key={k} type="button" className={tab === k ? 'on' : ''} {...tabProps(k)}>{l}</button>)}
      </div>
      <div id="adm-panel" role="tabpanel" aria-labelledby={`adm-${tab}`}>

      {tab === 'estado' && (
        <>
          <div className="adm-kpis">
            <div><b>{data.players.length}</b><span>Jugadores en el grupo</span></div>
            <div><b>{alts}</b><span>Cuentas secundarias</span></div>
            <div><b>{data.groups?.length || 0}</b><span>Grupos</span></div>
            <div><b>{data.seasons?.length || 0}</b><span>Temporadas guardadas</span></div>
            <div><b>{challenges?.open?.length || 0}</b><span>Retos abiertos</span></div>
            <div><b>{data.pending || 0}</b><span>Partidas en cola</span></div>
            <div><b>{data.unresolved?.length || 0}</b><span>Cuentas sin vincular</span></div>
            <div><b>{when}</b><span>Última actualización</span></div>
          </div>
          <section className="adm-card">
            <MaintenanceSwitch pw={pw} on={maint} membersOnly={membersOnly} onChange={reloadTags} />
          </section>
        </>
      )}

      {tab === 'jugadores' && (
        <div className="adm-grid">
          <section className="adm-card">
            <h4>Añadir jugador</h4>
            <p className="dim adm-help">Después pulsa «Actualizar» en la barra superior para vincular la cuenta y descargar sus partidas.</p>
            <div className="row">
              <input placeholder="Nombre#TAG" value={rid} onChange={(e) => setRid(e.target.value)} />
              <button type="button" onClick={async () => { if (await admin({ action: 'add_player', group_id: gid, riot_id: rid })) { setRid(''); reload(); } }}>Añadir al grupo</button>
            </div>
          </section>
          <section className="adm-card">
            <h4>Añadir cuenta secundaria</h4>
            <p className="dim adm-help">Elige al jugador y escribe la cuenta. Cuenta para sus premios, récords y objetivos.</p>
            <div className="row">
              <select value={altOf} onChange={(e) => setAltOf(e.target.value)} aria-label="Cuenta principal">
                <option value="">Secundaria de…</option>
                {data.players.filter((p) => !p.alt).map((p) => <option key={p.id} value={p.id}>{nick(p.name)}</option>)}
              </select>
              <input placeholder="Nombre#TAG" value={altRid} onChange={(e) => setAltRid(e.target.value)} />
              <button type="button" onClick={async () => { if (await admin({ action: 'add_alt', parent_id: Number(altOf), riot_id: altRid })) { setAltRid(''); setAltOf(''); reload(); } }}>Añadir</button>
            </div>
          </section>
          <section className="adm-card wide">
            <h4>Jugadores de este grupo</h4>
            <div className="adm-list">
              {data.players.map((p) => (
                <div className="adm-row" key={p.id}>
                  <span><b>{nick(p.name)}</b>{p.alt && <small className="dim">Secundaria: {p.alt.name}</small>}</span>
                  <span className="row">
                    {p.alt && <button type="button" onClick={async () => { if (confirm(`¿Quitar la secundaria ${p.alt.name} de ${p.name}?`) && await admin({ action: 'remove_alt', id: p.alt.id })) reload(); }}>Quitar secundaria</button>}
                    <button type="button" className="adm-danger" onClick={async () => { if (confirm(`¿Quitar a ${p.name} de este grupo?`) && await admin({ action: 'remove_player', group_id: gid, player_id: p.id })) reload(); }}>Quitar del grupo</button>
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'grupos' && (
        <div className="adm-grid">
          <section className="adm-card">
            <h4>Grupos</h4>
            <p className="dim adm-help">Crea un grupo nuevo o borra el actual. Los jugadores y las partidas guardadas no se pierden.</p>
            <div className="row">
              <input placeholder="Nombre del nuevo grupo" value={gname} onChange={(e) => setGname(e.target.value)} />
              <button type="button" onClick={async () => { const d = await admin({ action: 'add_group', name: gname }); if (d) { setGname(''); load(d.id); } }}>Crear grupo</button>
            </div>
            <div className="row">
              <button type="button" className="adm-danger" onClick={async () => { if (confirm('¿Borrar este grupo? Los jugadores y partidas guardadas no se pierden.') && await admin({ action: 'delete_group', id: gid })) load(null); }}>Borrar este grupo</button>
            </div>
          </section>
          <section className="adm-card">
            <h4>Temporadas</h4>
            <p className="dim adm-help">Guarda una foto de los elos actuales para compararla más adelante.</p>
            <div className="row">
              <input placeholder="Ej. Season 2026" value={slabel} onChange={(e) => setSlabel(e.target.value)} />
              <button type="button" onClick={async () => { const r = await admin({ action: 'save_season', label: slabel }); if (r) { setSlabel(''); reload(); } }}>Guardar temporada</button>
            </div>
            {(data.seasons || []).length > 0 && (
              <div className="adm-list">
                {data.seasons.map((t) => (
                  <div className="adm-row" key={t.label}>
                    <span>{t.label}</span>
                    <button type="button" className="adm-danger" onClick={async () => { if (confirm(`¿Borrar la temporada guardada "${t.label}"?`) && await admin({ action: 'delete_season', label: t.label })) reload(); }}>Borrar</button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'miembros' && <MemberAdmin part="access" pw={pw} onTags={reloadTags} challenges={challenges} players={data.players} />}
      {tab === 'salud' && <HealthTab admin={admin} pw={pw} />}
      {tab === 'avisos' && <MemberAdmin part="tools" pw={pw} onTags={reloadTags} challenges={challenges} players={data.players} />}
      </div>
    </>
  );
}
