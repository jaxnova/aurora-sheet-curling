// Tiny generated sound kit: ice rumble, stone clack, brush scrub, score chime.
let ctx = null, slideGain = null, muted = false;

export function setMuted(value) { muted = value; if (slideGain) slideGain.gain.value = 0; }
export const isMuted = () => muted;

function ensure() {
  if (ctx || muted) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const len = ctx.sampleRate * 2, buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
    const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    slideGain = ctx.createGain(); slideGain.gain.value = 0;
    src.connect(filter).connect(slideGain).connect(ctx.destination); src.start();
  } catch { ctx = null; }
  return ctx;
}
export function unlockAudio() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); }
export function slideSound(level) { if (slideGain && !muted) slideGain.gain.setTargetAtTime(Math.min(0.16, level), ctx.currentTime, 0.08); }
function tone(freq, dur, type = 'sine', gain = 0.12, when = 0) {
  if (!ensure() || muted) return;
  const osc = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + when;
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination); osc.start(t); osc.stop(t + dur);
}
export const clackSound = (strength) => { tone(1900 + strength * 4, 0.09, 'triangle', Math.min(0.22, 0.05 + strength / 900)); tone(620, 0.12, 'sine', 0.08); };
export const throwSound = () => tone(240, 0.25, 'sine', 0.07);
export const scoreSound = () => { tone(660, 0.22, 'sine', 0.1); tone(880, 0.3, 'sine', 0.1, 0.14); tone(1320, 0.42, 'sine', 0.09, 0.3); };
export const sweepSound = () => tone(340 + Math.random() * 160, 0.07, 'sawtooth', 0.015);

/** Crowd swell: filtered noise rising and falling, plus a happy arpeggio. */
export function cheerSound(big = false) {
  if (!ensure() || muted) return;
  try {
    const len = ctx.sampleRate * (big ? 2.2 : 1.2), buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 900; filter.Q.value = 0.6;
    const g = ctx.createGain(), t = ctx.currentTime;
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(big ? 0.30 : 0.16, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, t + (big ? 2.1 : 1.1));
    src.connect(filter).connect(g).connect(ctx.destination); src.start();
  } catch { /* audio is decoration */ }
  tone(784, 0.25, 'sine', 0.09, 0.05); tone(988, 0.3, 'sine', 0.09, 0.2); tone(1175, 0.45, 'sine', 0.08, 0.38);
}
export const gradeSound = (good) => good ? (tone(1047, 0.18, 'triangle', 0.12), tone(1568, 0.3, 'triangle', 0.1, 0.1)) : tone(330, 0.25, 'sine', 0.07);
