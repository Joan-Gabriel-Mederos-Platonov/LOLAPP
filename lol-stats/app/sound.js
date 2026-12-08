'use client';
/* Sonidos de máquina recreativa para la ruleta. Se generan con Web Audio (sin archivos ni descargas, gratis).
   Solo suenan cuando la persona pulsa «Tirar de la palanca»; se pueden silenciar y se recuerda la elección. */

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
  // Clic de rodillo mientras gira
  tick() { tone(1700 + Math.random() * 300, 0, 0.025, { vol: 0.045 }); },
  // El rodillo se para: golpe seco, cada vez un poco más agudo
  stop(i = 0) {
    tone(190 + i * 9, 0, 0.14, { type: 'triangle', vol: 0.2, to: 70 });
    noise(0, 0.05, 0.12, 2400);
  },
  // Premio final: arpegio y lluvia de monedas
  win() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.09, 0.16, { vol: 0.09 }));
    tone(1047, 0.5, 0.45, { type: 'triangle', vol: 0.1 });
    for (let i = 0; i < 9; i++) tone(i % 2 ? 2093 : 1568, 0.55 + i * 0.07, 0.09, { type: 'triangle', vol: 0.05 });
  },
  // Instantes (en ms) de los clics mientras un rodillo gira durante `ms`: al principio muy seguidos y cada vez más espaciados
  tickTimes(ms) {
    const out = []; let last = -99;
    const n = Math.max(6, Math.round(ms / 55));
    for (let k = 1; k <= n; k++) {
      const x = k / n, t = ms * (0.12 * x + 0.88 * x ** 2.3);
      if (t - last >= 34 && t < ms - 40) { out.push(Math.round(t)); last = t; }
    }
    return out;
  },
};
