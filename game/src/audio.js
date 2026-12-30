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
