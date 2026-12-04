'use client';
import { useCallback, useEffect, useState } from 'react';
import { queueName, eloValue, TIER_ES } from '@/lib/queues';

const pct = (w, g) => (g ? Math.round((w / g) * 100) : 0);
const eloText = (e) => {
  if (!e) return 'Sin clasificar';
  const t = TIER_ES[e.tier] || e.tier;
  return ['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(e.tier) ? `${t} ${e.leaguePoints} LP` : `${t} ${e.rank} · ${e.leaguePoints} LP`;
};
const entry = (p, type) => p.ranks.find((r) => r.queueType === type);

function Wr({ wins, games }) {
  const v = pct(wins, games);
  return (
    <span className="wr">
      <i><b style={{ width: `${v}%` }} /></i>
      <span>{v}%</span>
    </span>
  );
}

export default function Home() {
  const [data, setData] = useState(null);
  const [gid, setGid] = useState(null);
  const [ver, setVer] = useState('14.24.1');
  const [duoQ, setDuoQ] = useState('all');
  const [duoSort, setDuoSort] = useState('games');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [pw, setPw] = useState('');
  const [adminOk, setAdminOk] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);

  const load = useCallback(async (g) => {
    const r = await fetch(`/api/stats${g ? `?group=${g}` : ''}`, { cache: 'no-store' });
    const d = await r.json();
    setData(d);
    if (d.group) setGid(d.group.id);
    return d;
  }, []);

  useEffect(() => {
    load(null);
    fetch('https://ddragon.leagueoflegends.com/api/versions.json').then((r) => r.json()).then((v) => setVer(v[0])).catch(() => {});
    const saved = sessionStorage.getItem('adminpw');
    if (saved) { setPw(saved); setAdminOk(true); }
  }, [load]);

  async function refresh() {
    setBusy(true); setMsg('Actualizando…');
    try {
      for (let i = 0; i < 40; i++) {
        const r = await fetch('/api/refresh', { method: 'POST', headers: adminOk ? { 'x-admin-password': pw } : {} });
        const d = await r.json();
        if (d.error) throw new Error(d.error);
        if (d.skipped) { setMsg(d.message); break; }
        await load(gid);
        if (!d.pending) { setMsg(d.log?.length ? d.log.join(' · ') : 'Actualizado.'); break; }
        setMsg(`Descargando partidas… quedan ${d.pending}`);
      }
    } catch (e) { setMsg(`Error: ${e.message}`); }
    setBusy(false);
  }

  async function admin(body) {
    const r = await fetch('/api/admin', { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-password': pw }, body: JSON.stringify(body) });
    const d = await r.json();
    if (!r.ok) { setMsg(d.error || 'Error'); return false; }
    return d;
  }
  async function login() {
    if (await admin({ action: 'check' })) { setAdminOk(true); sessionStorage.setItem('adminpw', pw); setMsg(''); }
  }

  if (!data) return <main><p className="dim">Cargando…</p></main>;
  const players = data.players || [];
  const solo = (p) => entry(p, 'RANKED_SOLO_5x5');
  const flex = (p) => entry(p, 'RANKED_FLEX_SR');
  const ranking = [...players].sort((a, b) => eloValue(solo(b)) - eloValue(solo(a)));
  const queuesInUse = [...new Set(players.flatMap((p) => Object.keys(p.modes)))].sort((a, b) => a - b);
  const duoList = (data.duos?.[duoQ] || [])
    .filter((d) => duoSort === 'games' || d.games >= 5)
    .sort((a, b) => duoSort === 'games' ? b.games - a.games || pct(b.wins, b.games) - pct(a.wins, a.games) : pct(b.wins, b.games) - pct(a.wins, a.games) || b.games - a.games)
    .slice(0, 15);
  const duoQueues = Object.keys(data.duos || {}).filter((q) => q !== 'all');

  return (
    <main>
      <h1>Estadísticas del grupo</h1>
      <p className="sub">Season desde el {new Date(data.seasonStart).toLocaleDateString('es-ES')} · servidor EUW</p>

      <div className="bar">
        {data.groups.map((g) => (
          <button key={g.id} className={g.id === gid ? 'on' : ''} onClick={() => load(g.id)}>{g.name}</button>
        ))}
        <span className="spacer" />
        <button onClick={refresh} disabled={busy}>{busy ? 'Actualizando…' : 'Actualizar datos'}</button>
      </div>
      {msg && <div className="notice">{msg}</div>}
      {data.pending > 0 && !busy && <div className="notice">Hay {data.pending} partidas por descargar. Pulsa «Actualizar datos» para seguir.</div>}
      {data.unresolved?.length > 0 && <div className="notice">Cuentas aún sin vincular (se resuelven al actualizar): {data.unresolved.join(', ')}</div>}

      <h2>Clasificación</h2>
      <div className="wrap"><table>
        <thead><tr><th>Jugador</th><th>Solo/Dúo</th><th>Flex</th><th className="num">Partidas</th><th className="num">Winrate season</th></tr></thead>
        <tbody>
          {ranking.map((p) => (
            <tr key={p.id}>
              <td>{p.name}</td>
              <td className="elo">{eloText(solo(p))}</td>
              <td className="elo">{eloText(flex(p))}</td>
              <td className="num">{p.games}</td>
              <td className="num"><Wr wins={p.wins} games={p.games} /></td>
            </tr>
          ))}
          {!players.length && <tr><td colSpan="5" className="dim">Este grupo no tiene jugadores todavía.</td></tr>}
        </tbody>
      </table></div>

      <h2>Winrate por modo de juego</h2>
      <div className="wrap"><table>
        <thead><tr><th>Jugador</th>{queuesInUse.map((q) => <th key={q} className="num">{queueName(Number(q))}</th>)}</tr></thead>
        <tbody>
          {players.map((p) => (
            <tr key={p.id}>
              <td>{p.name}</td>
              {queuesInUse.map((q) => {
                const m = p.modes[q];
                return <td key={q} className="num">{m ? <>{pct(m.wins, m.games)}% <span className="dim">({m.games})</span></> : <span className="dim">–</span>}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table></div>

      <h2>Campeones más usados</h2>
      <div className="cards">
        {players.map((p) => (
          <div className="card" key={p.id}>
            <h3>{p.name}</h3>
            {p.champs.length === 0 && <span className="dim">Sin partidas todavía</span>}
            {p.champs.map((c) => (
              <div className="champ" key={c.name}>
                <img src={`https://ddragon.leagueoflegends.com/cdn/${ver}/img/champion/${c.name}.png`} alt="" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
                <span className="n">{c.name}</span>
                <span className="dim">{c.games} part.</span>
                <Wr wins={c.wins} games={c.games} />
              </div>
            ))}
          </div>
        ))}
      </div>

      <h2>Ranking de duos</h2>
      <div className="row" style={{ marginBottom: 12 }}>
        <select value={duoQ} onChange={(e) => setDuoQ(e.target.value)} aria-label="Modo de juego">
          <option value="all">Todos los modos</option>
          {duoQueues.map((q) => <option key={q} value={q}>{queueName(Number(q))}</option>)}
        </select>
        <button className={duoSort === 'games' ? 'on' : ''} onClick={() => setDuoSort('games')}>Más partidas juntos</button>
        <button className={duoSort === 'wr' ? 'on' : ''} onClick={() => setDuoSort('wr')}>Mejor winrate (mín. 5 partidas)</button>
      </div>
      <div className="wrap">
        {duoList.map((d, i) => (
          <div className="duo" key={d.a + d.b}>
            <span className="pos">{i + 1}</span>
            <span>{d.a} <span className="dim">+</span> {d.b}</span>
            <span className="dim">{d.wins}V {d.games - d.wins}D</span>
            <Wr wins={d.wins} games={d.games} />
          </div>
        ))}
        {!duoList.length && <div className="duo"><span /><span className="dim">Aún no hay duos con partidas suficientes.</span></div>}
      </div>

      <p style={{ marginTop: 40 }}>
        <button onClick={() => setShowAdmin(!showAdmin)}>{showAdmin ? 'Cerrar gestión' : 'Gestionar grupos y jugadores'}</button>
      </p>
      {showAdmin && (
        <div className="admin">
          {!adminOk ? (
            <div className="row">
              <input type="password" placeholder="Contraseña de administrador" value={pw} onChange={(e) => setPw(e.target.value)} />
              <button onClick={login}>Entrar</button>
            </div>
          ) : <AdminPanel data={data} gid={gid} admin={admin} reload={() => load(gid)} setGid={setGid} load={load} />}
        </div>
      )}
    </main>
  );
}

function AdminPanel({ data, gid, admin, reload, load }) {
  const [rid, setRid] = useState('');
  const [gname, setGname] = useState('');
  return (
    <>
      <div className="row">
        <input placeholder="Nombre#TAG" value={rid} onChange={(e) => setRid(e.target.value)} />
        <button onClick={async () => { if (await admin({ action: 'add_player', group_id: gid, riot_id: rid })) { setRid(''); reload(); } }}>Añadir jugador a este grupo</button>
      </div>
      <p className="dim" style={{ margin: 0 }}>Después pulsa «Actualizar datos» para vincular la cuenta y descargar sus partidas.</p>
      <div className="row">
        {data.players.map((p) => (
          <button key={p.id} onClick={async () => { if (confirm(`¿Quitar a ${p.name} de este grupo?`) && await admin({ action: 'remove_player', group_id: gid, player_id: p.id })) reload(); }}>Quitar {p.name}</button>
        ))}
      </div>
      <div className="row">
        <input placeholder="Nombre del nuevo grupo" value={gname} onChange={(e) => setGname(e.target.value)} />
        <button onClick={async () => { const d = await admin({ action: 'add_group', name: gname }); if (d) { setGname(''); load(d.id); } }}>Crear grupo</button>
        <button onClick={async () => { if (confirm('¿Borrar este grupo? Los jugadores y partidas guardadas no se pierden.') && await admin({ action: 'delete_group', id: gid })) load(null); }}>Borrar este grupo</button>
      </div>
    </>
  );
}
