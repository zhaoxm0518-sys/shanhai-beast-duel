// audio.js — tiny WebAudio synth: no audio files, everything is oscillators.
let ctx = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
}
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, { type = 'sine', dur = 0.15, gain = 0.12, delay = 0, slide = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  select: () => tone(660, { type: 'triangle', dur: 0.07, gain: 0.05 }),
  summon: () => { tone(196, { type: 'triangle', dur: 0.22, gain: 0.14 }); tone(392, { type: 'triangle', dur: 0.2, gain: 0.1, delay: 0.06 }); },
  attack: () => tone(140, { type: 'sawtooth', dur: 0.16, gain: 0.1, slide: -70 }),
  conquest: () => { tone(880, { type: 'square', dur: 0.1, gain: 0.06 }); tone(1318, { type: 'square', dur: 0.16, gain: 0.06, delay: 0.07 }); },
  hurt: () => tone(220, { type: 'sawtooth', dur: 0.14, gain: 0.08, slide: -110 }),
  heal: () => { tone(523, { dur: 0.14, gain: 0.07 }); tone(784, { dur: 0.18, gain: 0.07, delay: 0.09 }); },
  chain: () => [523, 659, 784].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.12, gain: 0.08, delay: i * 0.06 })),
  resonance: () => [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.3, gain: 0.09, delay: i * 0.09 })),
  turn: () => tone(440, { type: 'triangle', dur: 0.1, gain: 0.06 }),
  victory: () => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.32, gain: 0.11, delay: i * 0.13 })),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, { type: 'sine', dur: 0.4, gain: 0.1, delay: i * 0.18 })),
};
