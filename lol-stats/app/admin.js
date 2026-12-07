'use client';
import { useState } from 'react';
import { nick } from './ui';
import { MemberAdmin, MaintenanceSwitch } from './community';
import { tabKeys } from './a11y';

const ADM_TABS = [['estado', 'Estado'], ['jugadores', 'Jugadores'], ['grupos', 'Grupos y temporadas'], ['miembros', 'Miembros'], ['avisos', 'Avisos y copias']];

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
            <div><b style={{ fontSize: '1.15rem' }}>{when}</b><span>Última actualización</span></div>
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
      {tab === 'avisos' && <MemberAdmin part="tools" pw={pw} onTags={reloadTags} challenges={challenges} players={data.players} />}
      </div>
    </>
  );
}
