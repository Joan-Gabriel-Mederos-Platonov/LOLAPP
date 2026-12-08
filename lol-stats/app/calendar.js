'use client';
import { useEffect, useState } from 'react';
import { AppWindow } from './appshell';

/* App «Calendario»: próximos parches y grandes eventos de League of Legends, con cuenta atrás.
   Los datos están en las dos listas de abajo (PATCHES y EVENTS): cuando Riot confirme una fecha, se cambia aquí y listo.
   Fuentes: calendario oficial de parches de Riot (soporte) y el anuncio de LoL Esports 2027. */

// confirmed: true = fecha del calendario oficial de Riot; false = estimación. «day» es la fecha del parche en hora del Pacífico.
const PATCHES = [
  { version: '26.24', day: '2026-12-09', confirmed: true, note: 'Último parche de 2026' },
  { version: '27.1', day: '2027-01-07', confirmed: false, note: 'Primer parche de 2027 (fecha sin confirmar)' },
  { version: '27.2', day: '2027-01-21', confirmed: false, note: 'Estimado: cada dos semanas' },
];

// date (opcional, ISO): si se rellena, aparece la cuenta atrás.
const EVENTS = [
  { title: 'League of Legends: New Dawn', place: 'Presentación completa en enero de 2027', when: 'Enero de 2027' },
  { title: 'First Stand: All In', place: 'China · edición ampliada, la más grande hasta ahora', when: 'Fecha por anunciar' },
  { title: 'MSI 2027', place: 'Valencia (España) · Feria de Valencia', when: 'Fecha por anunciar' },
  { title: 'Mundial 2027', place: 'Nagoya (Japón) fase suiza · Seúl (Corea del Sur) eliminatorias y final', when: 'Fecha por anunciar' },
];

// Las notas de cada parche salen el día anterior a las 11:00 de la costa oeste de EE. UU. (18:00 o 19:00 UTC según el horario de verano)
function notesAt(day) {
  const [y, m, d] = day.split('-').map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d - 1, 19, 0, 0));
  const zone = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', timeZoneName: 'short' }).format(guess);
  return new Date(Date.UTC(y, m - 1, d - 1, /PDT/.test(zone) ? 18 : 19, 0, 0));
}

const two = (n) => String(n).padStart(2, '0');
function parts(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}
const fmtDate = (d) => d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtTime = (d) => d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

function Count({ ms }) {
  const { d, h, m, s } = parts(ms);
  return (
    <div className="cal-count" role="timer" aria-label={`Faltan ${d} días, ${h} horas y ${m} minutos`}>
      {[[d, 'días'], [two(h), 'horas'], [two(m), 'min'], [two(s), 'seg']].map(([v, l]) => <div key={l}><b>{v}</b><small>{l}</small></div>)}
    </div>
  );
}

export default function Calendar({ onClose }) {
  const [now, setNow] = useState(() => Date.now());
  const [published, setPublished] = useState(null); // lista real de parches publicados
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    let live = true;
    fetch('/api/patches').then((r) => r.json()).then((d) => live && d.ok && setPublished(d.list)).catch(() => {});
    return () => { live = false; };
  }, []);

  const rows = PATCHES.map((p) => {
    const notes = notesAt(p.day);
    const pub = published?.find((x) => x.version === p.version);
    return { ...p, notes, pub, left: notes.getTime() - now, dayDate: new Date(`${p.day}T12:00:00`) };
  });
  const next = rows.find((r) => !r.pub && r.left > -3 * 3600e3) || rows.find((r) => !r.pub);
  const last = published?.[0];
  const events = EVENTS.map((e) => ({ ...e, left: e.date ? new Date(e.date).getTime() - now : null }));

  return (
    <AppWindow title="Calendario de LoL" subtitle="Próximos parches y grandes eventos, con cuenta atrás." onClose={onClose}>
      <div className="cal">
        {next && (
          <section className="cal-hero">
            <p className="kicker">Próximo parche</p>
            <h4>Parche {next.version}</h4>
            <p className="cal-sub">{next.confirmed ? 'Fecha oficial' : 'Fecha estimada'}: {fmtDate(next.dayDate)}</p>
            {next.left > 0 ? (
              <>
                <Count ms={next.left} />
                <p className="cal-sub">Las notas del parche suelen publicarse el día anterior sobre las {fmtTime(next.notes)} (tu hora): <b>{fmtDate(next.notes)}</b>.</p>
              </>
            ) : <p className="cal-now">Las notas ya deberían estar publicadas o a punto de salir. Míralas en la app de Parches.</p>}
          </section>
        )}
        {last && <p className="ix-hint">Último parche publicado: <b>{last.version}</b>{last.at ? ` · ${new Date(last.at).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}` : ''}</p>}

        <h5 className="cal-h">Próximos parches</h5>
        <ul className="cal-list">
          {rows.map((r) => (
            <li key={r.version} className={r.pub ? 'done' : ''}>
              <b>{r.version}</b>
              <span>{fmtDate(r.dayDate)}<small>{r.note}</small></span>
              <em className={r.confirmed ? 'ok' : ''}>{r.pub ? 'Notas publicadas' : r.confirmed ? 'Confirmado' : 'Estimado'}</em>
            </li>
          ))}
        </ul>

        <h5 className="cal-h">Eventos de 2027</h5>
        <div className="cal-events">
          {events.map((e) => (
            <article key={e.title}>
              <h6>{e.title}</h6>
              <p>{e.place}</p>
              {e.left !== null && e.left > 0 ? <Count ms={e.left} /> : <small className="cal-when">{e.when}</small>}
            </article>
          ))}
        </div>
        <p className="ix-hint dim">Riot puede mover las fechas de los parches; el calendario oficial se avisa 48 horas antes de cualquier cambio. Las fechas de los torneos de 2027 aún no se han anunciado.</p>
      </div>
    </AppWindow>
  );
}
