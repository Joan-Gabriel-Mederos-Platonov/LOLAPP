'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { hide } from './ui';
import { AppWindow } from './appshell';
import { LINES, STEPS, loadData, buildRoll, stepOf } from './roulette-data';
import { sfx, EASE } from './sound';

/* Ruleta de partida · ventana superpuesta (se abre desde «Más → Ruleta»).
   Aquí solo se dibuja y se anima; lo que sale lo decide roulette-data.js. */

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const reduceMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function Cell({ t, size }) {
  return (
    <div className="rl-cell" style={{ height: size }}>
      {t.img ? <img src={t.img} alt="" loading="eager" onError={hide} /> : <b className="rl-linetxt">{t.text}</b>}
    </div>
  );
}

// Un rodillo: gira con desenfoque, frena y se para en el resultado
function Reel({ slot, state, onDone }) {
  const { pool, target, size, ms, wide } = slot;
  // Más casillas cuanto más dura el giro: así se ve pasar el rodillo rápido y arrastrarse al final
  const cells = Math.max(10, Math.round(ms / 80));
  const strip = useMemo(() => [...Array.from({ length: cells }, () => pick(pool)), target], [pool, target, cells]);
  const [go, setGo] = useState(false);
  const [crawl, setCrawl] = useState(false); // últimos instantes: la ventana se ilumina de dorado
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (state !== 'spin') return undefined;
    let r2;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setGo(true)); });
    const calm = reduceMotion();
    const t = setTimeout(() => done.current?.(), calm ? 60 : ms + 80);
    const ticks = calm ? [] : sfx.tickTimes(ms, cells).map(([x, p]) => setTimeout(() => sfx.tick(p), x));
    const tc = calm ? 0 : setTimeout(() => setCrawl(true), ms * 0.6);
    if (!calm && slot.big) sfx.riser(ms);
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); clearTimeout(t); clearTimeout(tc); ticks.forEach(clearTimeout); };
  }, [state, ms, cells]);
  const box = { width: wide ? 168 : size, height: size };
  if (state === 'idle') return <div className="rl-win" style={box}><span className="rl-q" aria-hidden="true">?</span></div>;
  if (state === 'done') return <div className="rl-win rl-done" style={box}><Cell t={target} size={size} /></div>;
  const dur = reduceMotion() ? 0 : ms;
  return (
    <div className={`rl-win rl-spin${crawl ? ' rl-crawl' : ''}`} style={box} aria-hidden="true">
      <div
        className="rl-strip"
        style={go ? { transform: `translateY(-${(strip.length - 1) * size}px)`, transition: `transform ${dur}ms cubic-bezier(${EASE.join(',')})`, animation: `rlblur ${dur}ms linear forwards` } : { transform: 'translateY(0)' }}
      >
        {strip.map((t, i) => <Cell key={i} t={t} size={size} />)}
      </div>
      <i className="rl-payline" />
    </div>
  );
}

function Slot({ slot, state, onDone }) {
  return (
    <div className={`rl-slot rl-g-${slot.g}`}>
      <Reel slot={slot} state={state} onDone={onDone} />
      <span className="rl-lab">{state === 'done' ? slot.target.label : ' '}</span>
    </div>
  );
}

function Stepper({ step, finished }) {
  return (
    <ol className="rl-steps" aria-label="Progreso">
      {STEPS.map((s, i) => <li key={s} className={finished || step > i ? 'done' : step === i ? 'cur' : ''} aria-current={step === i && !finished ? 'step' : undefined}><i>{i + 1}</i>{s}</li>)}
    </ol>
  );
}

// Chispas doradas cuando la tirada termina (solo CSS)
const SPARKS = Array.from({ length: 18 }, (_, i) => i);
function Sparks() {
  return <div className="rl-sparks" aria-hidden="true">{SPARKS.map((i) => <i key={i} style={{ '--a': `${i * 20}deg`, '--d': `${70 + (i % 3) * 26}px`, animationDelay: `${(i % 4) * 40}ms` }} />)}</div>;
}

export default function Roulette({ ver, onClose }) {
  const [lineKey, setLineKey] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | loading | error | run
  const [roll, setRoll] = useState(null);
  const [cur, setCur] = useState(0); // rodillo que está girando
  const [shown, setShown] = useState(0); // rodillos ya parados y revelados (el siguiente espera su pausa de suspense)
  const [id, setId] = useState(0);
  const timers = useRef([]);
  const later = (fn, ms) => { timers.current.push(setTimeout(fn, ms)); };
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => clearTimers, []);
  const [msg, setMsg] = useState('');
  const [sound, setSound] = useState(() => sfx.isOn());
  const total = roll?.slots.length || 0;
  const finished = phase === 'run' && cur >= total;
  const running = phase === 'loading' || (phase === 'run' && !finished);

  async function spin() {
    clearTimers(); setMsg(''); setPhase('loading');
    sfx.lever(); // se toca aquí, dentro del clic, para que el navegador permita el sonido
    try {
      const dd = await loadData(ver);
      setRoll(buildRoll(dd, ver, lineKey)); setCur(0); setShown(0); setId((x) => x + 1); setPhase('run');
    } catch { setPhase('error'); }
  }
  useEffect(() => { if (finished) sfx.win(); }, [finished]);
  // Un rodillo se ha parado: se revela, suena, y tras una pausa (más larga en los importantes) empieza el siguiente
  function stopped(i) {
    const s = roll.slots[i], calm = reduceMotion(), gap = calm ? 60 : s.gap || 400;
    sfx.stop(s.g, i);
    setShown(i + 1);
    if (!calm && roll.slots[i + 1]?.big) later(() => sfx.beat(), gap * 0.4);
    later(() => setCur((c) => (c === i ? c + 1 : c)), gap);
  }
  function skip() { clearTimers(); setShown(total); setCur(total); }
  function toggleSound() { const v = !sound; setSound(v); sfx.setOn(v); }
  async function copy() {
    try { await navigator.clipboard.writeText(`${roll.text}\n(KBT)`); setMsg('Copiado. Ya puedes pegarlo en Discord.'); } catch { setMsg('No se pudo copiar.'); }
    setTimeout(() => setMsg(''), 3500);
  }

  const idx = (g) => (roll ? roll.slots.map((s, i) => [s, i]).filter(([s]) => s.g === g) : []);
  const slot = ([s, i]) => <Slot key={`${id}-${i}`} slot={s} state={shown > i ? 'done' : cur === i ? 'spin' : 'idle'} onDone={() => stopped(i)} />;
  const tree = (g) => { const t = idx(g).find(([s]) => s.tree); return t && shown > t[1] ? t[0].tree : null; };
  const step = finished ? 4 : roll ? stepOf(roll.slots[cur]?.g) : -1;
  const champDone = roll && shown > 0;

  return (
    <AppWindow title="Ruleta de partida" subtitle="Campeón, línea, runas y objetos al azar, con los datos reales del parche." onClose={onClose} size="lg">
        <div className={`rl-machine ${running ? 'on' : ''} ${finished ? 'won' : ''}`}>
          {roll && <div className={`rl-bg ${champDone ? 'show' : ''}`} style={champDone ? { backgroundImage: `url(${roll.splash})` } : undefined} aria-hidden="true" />}
          {phase === 'idle' && <p className="rl-intro">Elige una línea o déjala al azar y tira de la palanca. La máquina irá sacando <b>campeón</b>, <b>línea</b>, <b>runas</b>, <b>objetos</b> y <b>botas</b>, uno a uno. En el ADC salen 6 objetos y botas; en el resto, 5 y botas.</p>}
          {phase === 'loading' && <p className="rl-intro" role="status">Cargando los datos del parche…</p>}
          {phase === 'error' && <p className="rl-intro adm-bad" role="alert">No se pudieron cargar los campeones, objetos y runas. Revisa la conexión y vuelve a girar.</p>}
          {phase === 'run' && (
            <>
              <Stepper step={step} finished={finished} />
              <div className="rl-grid">
                <div className="rl-hero">
                  {idx('champ').map(slot)}
                  {idx('line').map(slot)}
                  {finished && <Sparks />}
                </div>
                <div className="rl-build">
                  <section>
                    <h4>Runas</h4>
                    <div className="rl-runes">
                      <div className="rl-grp"><span className="rl-tree">{tree('prim') || 'Árbol principal'}</span><div className="rl-row">{idx('prim').map(slot)}</div></div>
                      <div className="rl-grp"><span className="rl-tree">{tree('sec') || 'Árbol secundario'}</span><div className="rl-row">{idx('sec').map(slot)}</div></div>
                    </div>
                  </section>
                  <section>
                    <h4>Objetos y botas</h4>
                    <div className="rl-row">{idx('item').map(slot)}{idx('boots').map(slot)}</div>
                  </section>
                </div>
              </div>
              {finished && <p className="rl-final" role="status"><b>{roll.champName}</b> · {roll.lineName}. ¡Tu partida está lista!</p>}
            </>
          )}
        </div>

        <footer className="rl-foot">
          <div className="ix-chips" role="group" aria-label="Línea">
            {[['', 'Línea al azar'], ...LINES].map(([k, l]) => <button key={k || 'any'} type="button" className={lineKey === k ? 'on' : ''} aria-pressed={lineKey === k} disabled={running} onClick={() => setLineKey(k)}>{l}</button>)}
          </div>
          <div className="rl-btns">
            <button type="button" aria-pressed={sound} onClick={toggleSound}>{sound ? 'Sonido: sí' : 'Sonido: no'}</button>
            {phase === 'run' && !finished && <button type="button" onClick={skip}>Saltar animación</button>}
            {finished && <button type="button" onClick={copy}>Copiar build</button>}
            <button type="button" className={`on rl-go ${phase === 'idle' ? 'pulse' : ''}`} disabled={running} onClick={spin}>{phase === 'run' || phase === 'error' ? 'Girar otra vez' : 'Tirar de la palanca'}</button>
          </div>
          <p className="ix-msg rl-msg" role="status">{msg}</p>
        </footer>
    </AppWindow>
  );
}
