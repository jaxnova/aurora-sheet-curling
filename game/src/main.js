// Aurora Sheet Curling — game state, turns, ends, hammer, input and the main loop.
import { HACK, HOUSE, SHOT_PRESETS, otherTeam, powerToSpeed } from './config.js';
import { isMoving, makeStone, removeDeadStones, scoreEnd, speedOf, stepWorld } from './physics.js';
import { chooseAiShot } from './ai.js';
import { BUTTONS, drawGame } from './render.js';
import { clackSound, isMuted, scoreSound, setMuted, slideSound, sweepSound, throwSound, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);

const state = {
  mode: 'ai', difficulty: 'pro', endsTotal: 4, stonesPerTeam: 8,
  end: 1, hammer: 'red', turn: 'yellow', phase: 'aim',
  stones: [], active: null, thrown: { red: 0, yellow: 0 },
  endScores: [], total: { red: 0, yellow: 0 },
  aimAngle: 0, power: 56, curl: 0.55, shotType: 'draw',
  sweeping: false, steer: 0, brushTrail: [], particles: [],
  message: '', banner: null, showHelp: false, aiTimer: 0, bannerTimer: 0, paused: false,
};
const keys = new Set();
let mouseDown = false, lastTime = performance.now(), sweepTick = 0;

function say(msg) { state.message = msg; statusEl.textContent = msg; }
function isAiTurn() { return state.mode === 'ai' && state.turn === 'yellow' && state.phase === 'aim'; }

function resetMatch() {
  state.end = 1; state.hammer = 'yellow'; state.endScores = []; state.total = { red: 0, yellow: 0 };
  startEnd();
  say('End 1 — you lead off, Yellow holds the hammer. Aim, set weight, throw!');
}
function startEnd() {
  state.stones = []; state.active = null; state.brushTrail = []; state.particles = [];
  state.thrown = { red: 0, yellow: 0 };
  state.turn = otherTeam(state.hammer);           // hammer throws last
  state.phase = 'aim'; state.banner = null; state.aiTimer = 0;
  applyPreset('draw');
}
function applyPreset(id) {
  state.shotType = id; state.power = SHOT_PRESETS[id].power;
  state.curl = (state.curl < 0 ? -1 : 1) * SHOT_PRESETS[id].curl;
}

function throwStone() {
  if (state.phase !== 'aim') return;
  unlockAudio(); throwSound();
  const s = makeStone(state.turn, 176, 376);
  const speed = powerToSpeed(state.power);
  s.vx = Math.cos(state.aimAngle) * speed; s.vy = Math.sin(state.aimAngle) * speed;
  s.spin = state.curl; s.delivered = true;
  state.stones.push(s); state.active = s;
  state.thrown[state.turn]++; state.phase = 'sliding';
  say(`${state.turn === 'red' ? 'Red' : 'Yellow'} delivers… hold SPACE to sweep!`);
}

function finishDelivery() {
  const { kept, removed } = removeDeadStones(state.stones);
  state.stones = kept; state.active = null; state.sweeping = false;
  if (removed.length) say(removed.some((s) => s.x < 356) ? 'Hog-line violation — stone removed.' : 'Stone out of play.');
  const done = state.thrown.red >= state.stonesPerTeam && state.thrown.yellow >= state.stonesPerTeam;
  if (done) return finishEnd();
  state.turn = otherTeam(state.turn); state.phase = 'aim'; state.aiTimer = 0;
  if (!removed.length) say(`${state.turn === 'red' ? 'Red' : 'Yellow'} to throw — ${state.stonesPerTeam - state.thrown[state.turn]} stones left.`);
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  const entry = { red: 0, yellow: 0 };
  if (result.team) entry[result.team] = result.points;
  state.endScores[state.end - 1] = entry;
  state.total.red += entry.red; state.total.yellow += entry.yellow;
  if (result.team) { state.hammer = otherTeam(result.team); scoreSound(); }
  const lastEnd = state.end >= state.endsTotal;
  const tied = state.total.red === state.total.yellow;
  if (lastEnd && !tied) {
    const winner = state.total.red > state.total.yellow ? 'RED' : 'YELLOW';
    state.banner = { title: `${winner} WINS ${Math.max(state.total.red, state.total.yellow)}–${Math.min(state.total.red, state.total.yellow)}`,
      sub: 'Press R for a rematch · T to switch mode' };
    state.phase = 'matchOver'; say(state.banner.title);
    return;
  }
  state.banner = {
    title: result.team ? `${result.team.toUpperCase()} SCORES ${result.points}` : 'BLANK END',
    sub: lastEnd && tied ? 'Tied — extra end! Hammer stays put.' :
      `End ${state.end} done · ${state.hammer.toUpperCase()} takes the hammer next`,
  };
  state.phase = 'banner'; state.bannerTimer = 2.6;
  say(state.banner.title);
}

function update(dt) {
  if (state.paused) return;
  for (const b of state.brushTrail) b.life -= dt * 0.55;
  state.brushTrail = state.brushTrail.filter((b) => b.life > 0);
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 1.6; }
  state.particles = state.particles.filter((p) => p.life > 0);

  if (state.phase === 'banner') {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) { state.end++; startEnd(); say(`End ${state.end} — ${state.turn === 'red' ? 'Red' : 'Yellow'} leads off.`); }
    return;
  }
  if (state.phase === 'aim') {
    if (isAiTurn()) {
      state.aiTimer += dt;
      if (state.aiTimer > 0.55 && !state.aiShot) {
        state.aiShot = chooseAiShot(state);
        state.aimAngle = state.aiShot.angle; state.power = state.aiShot.power; state.curl = state.aiShot.curl;
        say(`Skip calls: “${state.aiShot.call}”`);
      }
      if (state.aiTimer > 1.5) { state.aiShot = null; throwStone(); }
    } else {
      if (keys.has('arrowleft') || keys.has('a')) state.aimAngle -= dt * 0.14;
      if (keys.has('arrowright') || keys.has('d')) state.aimAngle += dt * 0.14;
      if (keys.has('w')) state.power = Math.min(100, state.power + dt * 34);
      if (keys.has('s')) state.power = Math.max(5, state.power - dt * 34);
      if (keys.has('q')) state.curl = Math.max(-1, state.curl - dt * 1.4);
      if (keys.has('e')) state.curl = Math.min(1, state.curl + dt * 1.4);
    }
    return;
  }
  if (state.phase === 'sliding') {
    const aiSweep = state.mode === 'ai' && state.active?.team === 'yellow' && speedOf(state.active) > 130 && Math.random() < 0.75;
    state.sweeping = keys.has(' ') || keys.has('shift') || mouseDown || aiSweep;
    state.steer = (keys.has('arrowleft') || keys.has('a') ? -1 : 0) + (keys.has('arrowright') || keys.has('d') ? 1 : 0);
    const hit = stepWorld(state.stones, dt, state.active, state.sweeping ? 1 : 0, state.steer);
    if (hit > 26) { clackSound(hit); spawnIce(state.active); }
    slideSound(state.active ? speedOf(state.active) / 2600 : 0);
    if (state.sweeping && state.active && isMoving(state.active)) {
      const s = state.active, sp = Math.max(1, speedOf(s));
      state.brushTrail.push({ x: s.x + s.vx / sp * 30, y: s.y + s.vy / sp * 30, angle: Math.atan2(s.vy, s.vx), life: 1 });
      if (state.brushTrail.length > 130) state.brushTrail.shift();
      sweepTick += dt; if (sweepTick > 0.16) { sweepTick = 0; sweepSound(); spawnIce(s, 3); }
    }
    if (!state.stones.some(isMoving)) { slideSound(0); finishDelivery(); }
  }
}
function spawnIce(s, n = 10) {
  if (!s) return;
  for (let i = 0; i < n; i++) state.particles.push({
    x: s.x + (Math.random() - 0.5) * 26, y: s.y + (Math.random() - 0.5) * 26,
    vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90, r: 1 + Math.random() * 2.4, life: 0.7,
  });
}

function canvasPoint(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * 1280 / r.width, y: (ev.clientY - r.top) * 720 / r.height };
}
canvas.addEventListener('pointermove', (ev) => {
  const p = canvasPoint(ev);
  if (state.phase === 'aim' && !isAiTurn() && p.x > 200) {
    state.aimAngle = Math.max(-0.34, Math.min(0.34, Math.atan2(p.y - HACK.y, p.x - HACK.x)));
  }
});
canvas.addEventListener('pointerdown', (ev) => {
  unlockAudio(); mouseDown = true;
  const p = canvasPoint(ev);
  const b = BUTTONS.find((btn) => p.x >= btn.x && p.x <= btn.x + btn.w && p.y >= btn.y && p.y <= btn.y + btn.h);
  if (!b) return;
  if (b.id === 'throw' && !isAiTurn()) throwStone();
  else if (b.id === 'mode') toggleMode();
  else if (SHOT_PRESETS[b.id]) applyPreset(b.id);
});
addEventListener('pointerup', () => { mouseDown = false; });
canvas.addEventListener('wheel', (ev) => {
  ev.preventDefault();
  state.power = Math.max(5, Math.min(100, state.power - Math.sign(ev.deltaY) * 3));
}, { passive: false });
function toggleMode() {
  state.mode = state.mode === 'ai' ? '2p' : 'ai';
  say(state.mode === 'ai' ? 'Mode: you are Red vs the Skip AI.' : 'Mode: two players share the sheet.');
}
addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) ev.preventDefault();
  if (key === ' ' && state.phase === 'aim' && !isAiTurn() && !keys.has(' ')) throwStone();
  if (key === '1') applyPreset('draw');
  if (key === '2') applyPreset('guard');
  if (key === '3') applyPreset('takeout');
  if (key === 't') toggleMode();
  if (key === 'r') resetMatch();
  if (key === 'h') state.showHelp = !state.showHelp;
  if (key === 'm') { setMuted(!isMuted()); say(isMuted() ? 'Sound off.' : 'Sound on.'); }
  keys.add(key);
});
addEventListener('keyup', (ev) => keys.delete(ev.key.toLowerCase()));

// Deterministic showcase scenes for screenshots (?shot=aim|sweep|house|score).
function place(team, x, y, angle = 0.4) { const s = makeStone(team, x, y); s.angle = angle; state.stones.push(s); return s; }
function showcase(kind) {
  state.paused = true; state.mode = 'ai';
  state.endScores = [{ red: 2, yellow: 0 }, { red: 0, yellow: 1 }];
  state.total = { red: 2, yellow: 1 }; state.end = 3; state.hammer = 'red';
  place('yellow', HOUSE.x - 8, HOUSE.y - 30, 0.2); place('red', HOUSE.x + 42, HOUSE.y + 38, 1.1);
  place('red', HOUSE.x - 96, HOUSE.y + 66, 2.0); place('yellow', HOUSE.x + 118, HOUSE.y - 58, 0.7);
  place('yellow', HOUSE.x - 238, HOUSE.y - 12, 1.6); place('red', HOUSE.x - 318, HOUSE.y + 88, 2.8);
  state.thrown = { red: 3, yellow: 3 }; state.turn = 'red';
  if (kind === 'aim') { state.phase = 'aim'; state.power = 51; state.curl = 0.62; state.aimAngle = -0.045;
    say('End 3 · Red to throw — draw around the guard, hammer in hand.'); }
  if (kind === 'sweep') {
    state.phase = 'sliding'; state.sweeping = true; state.thrown.red = 4;
    const s = place('red', 618, 402, 0.9); s.vx = 250; s.vy = -26; s.spin = 0.6; state.active = s;
    for (let i = 0; i < 26; i++) state.brushTrail.push({ x: 640 - i * 13, y: 398 + i * 1.7, angle: -0.1, life: 1 - i / 34 });
    say('SWEEP! Brushes carry the stone and bend the line.');
  }
  if (kind === 'house') {
    place('red', HOUSE.x + 6, HOUSE.y + 4, 0.5); place('yellow', HOUSE.x - 52, HOUSE.y + 20, 1.9);
    place('red', HOUSE.x + 74, HOUSE.y - 30, 2.6); state.thrown = { red: 8, yellow: 8 };
    state.phase = 'banner'; state.hammer = 'yellow';
    state.banner = { title: 'RED SCORES 2', sub: 'Shot stone on the button · Yellow takes the hammer' };
    say('End 3 complete — Red scores 2.');
  }
  if (kind === 'score') {
    state.end = 4; state.endScores.push({ red: 1, yellow: 0 }, { red: 0, yellow: 2 });
    state.total = { red: 5, yellow: 4 }; state.hammer = 'yellow'; state.thrown = { red: 8, yellow: 8 };
    place('yellow', HOUSE.x - 20, HOUSE.y + 16, 1.2); place('red', HOUSE.x + 58, HOUSE.y - 44, 0.3);
    state.phase = 'matchOver'; state.banner = { title: 'RED WINS 5–4', sub: 'Four ends, one hammer swing — press R for a rematch' };
    say('Final: Red wins 5–4.');
  }
}

resetMatch();
if (params.has('shot')) showcase(params.get('shot'));
window.__curling = { state, throwStone, resetMatch, applyPreset, scoreEnd };

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000); lastTime = now;
  update(dt); drawGame(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
