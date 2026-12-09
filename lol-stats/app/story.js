'use client';
import { useRef, useState } from 'react';
import { nick, entry, tierName, hide, Emblem, Avatar, CountUp } from './ui';
import { ProfileLine, GoalBar } from './community';

/* Historia de KBT y tarjetas de integrantes (parte baja de la página, se descargan al acercarse) */

/* Si un vídeo falla al cargar se reintenta un par de veces antes de ocultarlo: un fallo de red puntual no debe esconder el botón. */
function useVideoGuard(giveUp) {
  const tries = useRef(0);
  return (e) => {
    const v = e.currentTarget;
    if (tries.current < 2) {
      tries.current += 1;
      setTimeout(() => { try { v.load(); } catch {} }, 1200 * tries.current);
      return;
    }
    console.warn('KBT: no se pudo cargar el vídeo', v.getAttribute('src'), 'código', v.error?.code, v.error?.message || '');
    giveUp();
  };
}

// Portada fija del vídeo (misma ruta con .jpg). Si no existe, se usa el propio vídeo como miniatura.
const posterOf = (src) => src.replace(/\.mp4$/i, '.jpg');

function MemberCard({ p, src, onPlay, tag, prof, cur, ver }) {
  const [ready, setReady] = useState(false);
  const [bad, setBad] = useState(false);
  const [noPoster, setNoPoster] = useState(false);
  const guard = useVideoGuard(() => setBad(true)); // sin vídeo subido: se muestra la tarjeta sin botón de play
  const e = entry(p, 'RANKED_SOLO_5x5');
  const c = p.champs[0]?.name;
  const inner = (
    <>
      <span className="mbr-th">
        {c && <img src={`https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${c}_0.jpg`} alt="" loading="lazy" onError={hide} />}
        {!bad && !noPoster && <img className="kposter" src={posterOf(src)} alt="" loading="lazy" onError={() => setNoPoster(true)} />}
        {!bad && noPoster && <video src={`${src}#t=0.5`} preload="metadata" muted playsInline className={ready ? 'ok' : ''} onLoadedData={() => setReady(true)} onError={guard} />}
        {!bad && <i className="kvid-play" aria-hidden="true" />}
      </span>
      <span className="mbr-tx">
        <strong>{nick(p.name)}{tag}</strong>
        {e ? <span className="mbr-rk"><Emblem e={e} size={30} />{tierName(e)} · {e.leaguePoints} LP</span> : <span className="dim">Sin clasificar</span>}
        {c && !prof?.c && <small>Más jugado: {c}</small>}
        <ProfileLine prof={prof} ver={ver} />
        <GoalBar goal={prof?.g} cur={cur} />
        {!bad && <em>Ver presentación</em>}
      </span>
    </>
  );
  return bad
    ? <article className="mbr">{inner}</article>
    : <button type="button" className="mbr" onClick={() => onPlay(src)} aria-label={`Ver el vídeo de ${nick(p.name)}`}>{inner}</button>;
}

export function MembersGrid({ members, onPlay, tagOf, profs, curOf, ver }) {
  return (
    <div className="mbrs">
      {members.map((m) => <MemberCard key={m.p.id} p={m.p} src={m.src} onPlay={onPlay} tag={tagOf(m.p)} prof={profs[m.p.id]} cur={curOf(m.p)} ver={ver} />)}
    </div>
  );
}

export function Story({ players, ver, founder, totalRanked, bestSolo, vidOk, setVidOk, setVidSrc }) {
  const guard = useVideoGuard(() => setVidOk(false));
  const [noPoster, setNoPoster] = useState(false);
  return (
      <section className="story">
        <div className={`story-hero ${vidOk ? 'kh' : ''}`}>
          <span className="kicker">Las Palmas de Gran Canaria</span>
          <h3>Dos equipos. Una sola bandera.</h3>
          <p className="lead">KBT es un equipo fundado por <b>Nikpau16</b> con la unión de dos antiguos equipos que jugaban a League of Legends de manera amateur en Las Palmas de Gran Canaria.</p>
          {vidOk && (
            <button type="button" className="kvid" onClick={() => setVidSrc('/kbt-historia.mp4')} aria-label="Ver el vídeo de cómo nació KBT">
              {noPoster
                ? <video src="/kbt-historia.mp4#t=0.5" preload="metadata" muted playsInline onError={guard} />
                : <img className="kposter" src="/kbt-historia.jpg" alt="" loading="lazy" onError={() => setNoPoster(true)} />}
              <i className="kvid-play" aria-hidden="true" />
              <b className="kvid-len">0:15</b>
              <span className="kvid-tx"><strong>Así nació KBT</strong><small>Con Nikpau16</small></span>
            </button>
          )}
        </div>
        <div className="timeline">
          <div className="tl"><b>01</b><h4>Los orígenes</h4><p>Dos equipos amateur de la misma ciudad, con las mismas ganas de jugar, mejorar y pasarlo bien en la Grieta del Invocador. Cada uno con su historia, sus rachas y sus partidas inolvidables.</p></div>
          <div className="tl"><b>02</b><h4>La unión</h4><p>Con Nikpau16 al frente, los dos grupos decidieron dejar de ir cada uno por su lado y juntar lo mejor de ambos. De esa fusión nació KBT.</p></div>
          <div className="tl"><b>03</b><h4>Hoy</h4><p>Un equipo de amigos que sube de rango juntos, comparte duos y no se pierde una noche de clasificatoria. Aquí queda todo registrado: elos, maestrías, campeones y las mejores parejas.</p></div>
        </div>
        <div className="founder">
          {founder && <Avatar champ={(founder.champs[0] || {}).name} pid={founder.id} ver={ver} size={64} color="var(--gold)" />}
          <div>
            <span className="badge">Fundador</span>
            <h3>Nikpau16</h3>
            <p className="dim">Fundó KBT y reunió a dos equipos de Las Palmas de Gran Canaria bajo un mismo nombre.</p>
          </div>
        </div>
        <div className="kpis">
          <div><b><CountUp to={players.length} /></b><span>Miembros</span></div>
          <div><b><CountUp to={totalRanked} /></b><span>Partidas clasificatorias</span></div>
          <div><b>{bestSolo ? tierName(entry(bestSolo, 'RANKED_SOLO_5x5')) : '—'}</b><span>Mejor rango del equipo{bestSolo ? ` · ${nick(bestSolo.name)}` : ''}</span></div>
        </div>
      </section>
  );
}
