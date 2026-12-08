'use client';
/* Sonidos de máquina recreativa para la ruleta. Se generan con Web Audio (sin archivos ni descargas, gratis).
   Solo suenan cuando la persona pulsa «Tirar de la palanca»; se pueden silenciar y se recuerda la elección. */

// Curva de frenado del rodillo (la misma que usa el CSS): sale rápido y se arrastra muy despacio al final
export const EASE = [0.1, 0.62, 0.08, 1];
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = (u) => ((ax * u + bx) * u + cx) * u, Y = (u) => ((ay * u + by) * u + cy) * u;
  return (t) => { let lo = 0, hi = 1, u = t; for (let i = 0; i < 22; i++) { u = (lo + hi) / 2; if (X(u) < t) lo = u; else hi = u; } return Y(u); };
}

let ctx = null;
let on = true;
try { on = localStorage.getItem('kbt-sound') !== '0'; } catch { /* sin almacenamiento: sonido activo */ }

const ac = () => {
  if (!on || typeof window === 'undefined') return null;
  try {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch { return null; }
};

function tone(freq, at, dur, { type = 'square', vol = 0.1, to = 0 } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(c.destination);
  o.start(t); o.stop(t + dur + 0.03);
}

function noise(at, dur, vol, freq = 1200) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + at;
  const n = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(c.destination);
  s.start(t);
}

export const sfx = {
  isOn: () => on,
  setOn(v) {
    on = !!v;
    try { localStorage.setItem('kbt-sound', on ? '1' : '0'); } catch { /* ignorar */ }
    if (on) this.tick();
  },
  // La palanca: golpe grave y carraca que baja
  lever() {
    noise(0, 0.12, 0.25, 500);
    tone(140, 0, 0.18, { type: 'sawtooth', vol: 0.16, to: 55 });
    for (let i = 0; i < 6; i++) tone(900 + i * 70, 0.16 + i * 0.05, 0.03, { vol: 0.07 });
  },
  // Clic de rodillo: cada casilla que pasa por la ventana. k = 0 (a toda velocidad) a 1 (casi parado): el clic baja de tono y se oye más
  tick(k = 0) { tone(2300 - 1000 * k + Math.random() * 120, 0, 0.03, { vol: 0.04 + 0.05 * k }); },
  // Subida de tensión mientras gira un rodillo importante
  riser(ms) {
    const s = ms / 1000;
    tone(90, 0, s, { type: 'sawtooth', vol: 0.05, to: 420 });
    tone(180, 0, s, { type: 'triangle', vol: 0.04, to: 840 });
  },
  // Latido en la pausa antes de un rodillo importante
  beat() { tone(70, 0, 0.16, { type: 'sine', vol: 0.3, to: 42 }); tone(70, 0.2, 0.16, { type: 'sine', vol: 0.24, to: 42 }); },
  // El rodillo se para. Cada tipo suena distinto: campeón y línea con fuerza, runas con campanita, objetos con moneda
  stop(kind = 'item', n = 0) {
    tone(190 + n * 6, 0, 0.16, { type: 'triangle', vol: 0.2, to: 70 });
    noise(0, 0.05, 0.12, 2400);
    if (kind === 'champ') { [262, 330, 392, 523].forEach((f) => tone(f, 0.05, 0.9, { type: 'triangle', vol: 0.07 })); tone(131, 0.05, 1.1, { type: 'sine', vol: 0.18 }); noise(0.02, 0.4, 0.1, 900); }
    else if (kind === 'line') { [392, 494, 587].forEach((f) => tone(f, 0.05, 0.6, { type: 'triangle', vol: 0.07 })); }
    else if (kind === 'boots') { [330, 440, 554, 659].forEach((f) => tone(f, 0.05, 0.7, { type: 'triangle', vol: 0.07 })); }
    else if (kind === 'prim' || kind === 'sec') { tone(880 + n * 55, 0.04, 0.35, { type: 'sine', vol: 0.09 }); tone(1320 + n * 80, 0.04, 0.25, { type: 'sine', vol: 0.04 }); }
    else { tone(1568, 0.03, 0.08, { type: 'triangle', vol: 0.09 }); tone(2093, 0.1, 0.28, { type: 'triangle', vol: 0.08 }); }
  },
  // Premio final: arpegio y lluvia de monedas
  win() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.09, 0.16, { vol: 0.09 }));
    tone(1047, 0.5, 0.45, { type: 'triangle', vol: 0.1 });
    for (let i = 0; i < 9; i++) tone(i % 2 ? 2093 : 1568, 0.55 + i * 0.07, 0.09, { type: 'triangle', vol: 0.05 });
  },
  // Instantes (en ms) y fuerza (0 a 1) de los clics de un rodillo que pasa `cells` casillas con la curva EASE: seguidos al principio y cada vez más separados
  tickTimes(ms, cells) {
    const f = bezier(...EASE), out = [];
    let last = Math.floor(f(0) * cells), at = -99;
    for (let t = 8; t < ms; t += 8) {
      const p = f(t / ms), c = Math.floor(p * cells);
      if (c > last) { last = c; if (t - at >= 30) { out.push([t, p]); at = t; } }
    }
    return out;
  },
};
