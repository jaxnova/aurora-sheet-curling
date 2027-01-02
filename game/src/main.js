// Aurora Sheet Curling — game state, turns, ends, hammer, input and the main loop.
import { HACK, HOUSE, SHOT_PRESETS, otherTeam, powerToSpeed } from './config.js';
import { distToButton, isMoving, makeStone, removeDeadStones, scoreEnd, speedOf, stepWorld } from './physics.js';
import { chooseAiShot } from './ai.js';
import { BUTTONS, drawGame } from './render.js';
import { cheerSound, clackSound, gradeSound, isMuted, scoreSound, setMuted, slideSound, sweepSound, throwSound, unlockAudio } from './audio.js';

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
  time: 0, shake: 0, rings: [], callouts: [], streak: 0, hint: '', slowmo: false,
  bannerPop: 1, replayFrames: [], lastReplay: null, replayFrame: null, replayT: 0, recordT: 0,
  preThrow: null, achievements: new Set(),
};
const keys = new Set();
let mouseDown = false, lastTime = performance.now(), sweepTick = 0;

function say(msg) { state.message = msg; statusEl.textContent = msg; }
function isAiTurn() { return state.mode === 'ai' && state.turn === 'yellow' && state.phase === 'aim'; }
function callout(text, x, y, color = '#ffe27a', size = 30) {
  state.callouts.push({ text, x, y, color, size, life: 1 });
  if (state.callouts.length > 4) state.callouts.shift();
}
function confetti(n = 90) {
  const colors = ['#d92b3a', '#f2b705', '#37c8a3', '#4db2ff', '#ffffff', '#ff7ab0'];
  for (let i = 0; i < n; i++) state.particles.push({
    x: 300 + Math.random() * 700, y: 130 + Math.random() * 80,
    vx: (Math.random() - 0.5) * 160, vy: 40 + Math.random() * 130,
    r: 3, life: 1.6 + Math.random(), confetti: true,
    color: colors[(Math.random() * colors.length) | 0], rot: Math.random() * 6.28,
  });
}
function achieve(id, label, x = 640, y = 210) {
  if (state.achievements.has(id)) return;
  state.achievements.add(id); callout(`★ ${label}`, x, y, '#7fe3cf', 26);
}
/** The skip reads the house and calls the shot for whoever is aiming. */
function computeHint() {
  const me = state.turn, result = scoreEnd(state.stones);
  const left = state.stonesPerTeam - state.thrown[me];
  if (!state.stones.length) return 'draw to the button and set the tone.';
  if (result.team && result.team !== me) {
    return distToButton(result.shot) < 70
      ? 'they sit shot — take it out, or draw behind cover.'
      : 'they hold shot — a draw inside beats it.';
  }
  if (result.team === me) {
    return left > 1 ? 'you hold shot — guard it and make them chase.'
      : 'you hold shot with the last stone — draw for another.';
  }
  return 'house is empty — draw to the four-foot.';
}

function resetMatch() {
  state.end = 1; state.hammer = 'yellow'; state.endScores = []; state.total = { red: 0, yellow: 0 };
  startEnd();
  say('End 1 — you lead off, Yellow holds the hammer. Aim, set weight, throw!');
}
function startEnd() {
  state.stones = []; state.active = null; state.brushTrail = []; state.particles = [];
  state.thrown = { red: 0, yellow: 0 };
  state.turn = otherTeam(state.hammer);           // hammer throws last
  state.phase = 'aim'; state.banner = null; state.aiTimer = 0; state.slowmo = false;
  applyPreset('draw'); state.hint = computeHint();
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
  state.preThrow = state.stones.map((o) => ({ stone: o, x: o.x, y: o.y, team: o.team }));
  state.stones.push(s); state.active = s;
  state.thrown[state.turn]++; state.phase = 'sliding'; state.hint = '';
  state.replayFrames = []; state.recordT = 0;
  say(`${state.turn === 'red' ? 'Red' : 'Yellow'} delivers… hold SPACE to sweep!`);
}

function gradeDelivery(active, removed) {
  if (!active || active.team !== 'red' || state.mode !== 'ai') return;
  const foeMoved = (state.preThrow || []).some((o) => o.team !== active.team &&
    (removed.includes(o.stone) || Math.hypot(o.stone.x - o.x, o.stone.y - o.y) > 90));
  const dist = distToButton(active);
  let label = null, good = false;
  if (removed.includes(active)) label = active.x < 356 ? 'HOGGED!' : 'THROUGH THE HOUSE';
  else if (foeMoved && dist <= HOUSE.rings[0] + 17) { label = 'TAKE-OUT + STAY!'; good = true; achieve('takeout-stay', 'TAKE-OUT AND STAY', active.x, active.y - 90); }
  else if (foeMoved) { label = 'TAKE-OUT!'; good = true; achieve('takeout', 'FIRST TAKE-OUT', active.x, active.y - 90); }
  else if (dist < 26) { label = 'ON THE BUTTON!'; good = true; achieve('button', 'BUTTON SHOT', active.x, active.y - 90); }
  else if (dist < 62) { label = 'GREAT DRAW'; good = true; }
  else if (dist < 125) label = 'IN THE HOUSE';
  else if (active.x > 356 && active.x < HOUSE.x - 170) label = 'GUARD SET';
  if (!label) return;
  state.streak = good ? state.streak + 1 : 0;
  if (state.streak >= 3) achieve('streak3', 'ON FIRE — 3 GREAT SHOTS', 640, 196);
  callout(state.streak >= 2 && good ? `${label}  🔥×${state.streak}` : label,
    Math.min(1120, Math.max(200, active.x)), Math.max(190, active.y - 64),
    good ? '#ffe27a' : '#b9d4e6', good ? 34 : 26);
  gradeSound(good);
  if (good) cheerSound(label.includes('BUTTON') || label.includes('STAY'));
}
function finishDelivery() {
  const active = state.active;
  const { kept, removed } = removeDeadStones(state.stones);
  gradeDelivery(active, removed);
  if (state.replayFrames.length > 8) state.lastReplay = state.replayFrames;
  state.slowmo = false;
  state.stones = kept; state.active = null; state.sweeping = false;
  if (removed.length) say(removed.some((s) => s.x < 356) ? 'Hog-line violation — stone removed.' : 'Stone out of play.');
  const done = state.thrown.red >= state.stonesPerTeam && state.thrown.yellow >= state.stonesPerTeam;
  if (done) return finishEnd();
  state.turn = otherTeam(state.turn); state.phase = 'aim'; state.aiTimer = 0; state.hint = computeHint();
  if (!removed.length) say(`${state.turn === 'red' ? 'Red' : 'Yellow'} to throw — ${state.stonesPerTeam - state.thrown[state.turn]} stones left.`);
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  const entry = { red: 0, yellow: 0 };
  if (result.team) entry[result.team] = result.points;
  state.endScores[state.end - 1] = entry;
  state.total.red += entry.red; state.total.yellow += entry.yellow;
  if (result.team) { state.hammer = otherTeam(result.team); scoreSound(); cheerSound(result.points >= 3); confetti(result.points >= 3 ? 140 : 80); }
  const lastEnd = state.end >= state.endsTotal;
  const tied = state.total.red === state.total.yellow;
  if (lastEnd && !tied) {
    const winner = state.total.red > state.total.yellow ? 'RED' : 'YELLOW';
    state.banner = { title: `${winner} WINS ${Math.max(state.total.red, state.total.yellow)}–${Math.min(state.total.red, state.total.yellow)}`,
      sub: 'Press R for a rematch · T to switch mode' };
    state.phase = 'matchOver'; state.bannerPop = 0; confetti(220); cheerSound(true); say(state.banner.title);
    return;
  }
  state.banner = {
    title: result.team ? `${result.team.toUpperCase()} SCORES ${result.points}` : 'BLANK END',
    sub: lastEnd && tied ? 'Tied — extra end! Hammer stays put.' :
      `End ${state.end} done · ${state.hammer.toUpperCase()} takes the hammer next`,
  };
  state.phase = 'banner'; state.bannerTimer = 2.6; state.bannerPop = 0;
  say(state.banner.title);
}

function update(dt) {
  if (state.paused) return;
  state.time += dt;
  state.shake = Math.max(0, state.shake - dt * 14);
  state.bannerPop = Math.min(1, (state.bannerPop ?? 1) + dt * 3.2);
  for (const b of state.brushTrail) b.life -= dt * 0.55;
  state.brushTrail = state.brushTrail.filter((b) => b.life > 0);
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.confetti) { p.vy += 130 * dt; p.vx *= 0.99; p.rot += dt * 7; p.life -= dt * 0.55; }
    else p.life -= dt * 1.6;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const r of state.rings) r.life -= dt * 1.9;
  state.rings = state.rings.filter((r) => r.life > 0);
  for (const c of state.callouts) c.life -= dt * 0.5;
  state.callouts = state.callouts.filter((c) => c.life > 0);
  if (state.phase === 'replay') {
    state.replayT += dt * 1.15;
    const idx = Math.min(state.lastReplay.length - 1, Math.floor(state.replayT * 20));
    state.replayFrame = state.lastReplay[idx];
    if (idx >= state.lastReplay.length - 1 && state.replayT > state.lastReplay.length / 20 + 0.5) {
      state.phase = 'aim'; state.replayFrame = null; state.hint = computeHint();
      say('Replay over — your sheet again.');
    }
    return;
  }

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
    const a = state.active;
    state.slowmo = !!(a && a.x > HOUSE.x - 230 && speedOf(a) > 14 && speedOf(a) < 125);
    const step = state.slowmo ? dt * 0.42 : dt;
    const hit = stepWorld(state.stones, step, state.active, state.sweeping ? 1 : 0, state.steer);
    state.recordT += dt;
    if (state.recordT > 0.05) {
      state.recordT = 0;
      state.replayFrames.push(state.stones.map((o) => ({ team: o.team, x: o.x, y: o.y, angle: o.angle, seed: o.seed, trail: [] })));
      if (state.replayFrames.length > 500) state.replayFrames.shift();
    }
    if (hit > 26) {
      clackSound(hit); spawnIce(state.active, hit > 120 ? 22 : 10);
      if (state.active) state.rings.push({ x: state.active.x, y: state.active.y, life: 1 });
      if (hit > 110) { state.shake = Math.min(7, hit / 45); callout('CRACK!', state.active.x, state.active.y - 56, '#ffffff', 30); }
    }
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
  else if (b.id === 'replay') startReplay();
  else if (b.id === 'difficulty') cycleDifficulty();
  else if (SHOT_PRESETS[b.id]) applyPreset(b.id);
});
addEventListener('pointerup', () => { mouseDown = false; });
canvas.addEventListener('wheel', (ev) => {
  ev.preventDefault();
  state.power = Math.max(5, Math.min(100, state.power - Math.sign(ev.deltaY) * 3));
}, { passive: false });
function cycleDifficulty() {
  const order = ['club', 'pro', 'champion'];
  state.difficulty = order[(order.indexOf(state.difficulty) + 1) % order.length];
  say(`Skip AI difficulty: ${state.difficulty}.`);
}
function startReplay() {
  if (!state.lastReplay || state.phase === 'sliding') { say('No delivery to replay yet — throw one first.'); return; }
  state.phase = 'replay'; state.replayT = 0; state.replayFrame = state.lastReplay[0];
  say('Replaying the last delivery…');
}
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
  if (key === 'd') cycleDifficulty();
  if (key === 'v') startReplay();
  if (key === 'r') resetMatch();
  if (key === 'h') state.showHelp = !state.showHelp;
  if (key === 'm') { setMuted(!isMuted()); say(isMuted() ? 'Sound off.' : 'Sound on.'); }
  keys.add(key);
});
addEventListener('keyup', (ev) => keys.delete(ev.key.toLowerCase()));

// Deterministic showcase scenes for screenshots (?shot=aim|sweep|house|score).
function place(team, x, y, angle = 0.4) { const s = makeStone(team, x, y); s.angle = angle; state.stones.push(s); return s; }
function showcase(kind) {
  state.paused = true; state.mode = 'ai'; state.time = 2.35; state.bannerPop = 1; state.streak = 2;
  state.endScores = [{ red: 2, yellow: 0 }, { red: 0, yellow: 1 }];
  state.total = { red: 2, yellow: 1 }; state.end = 3; state.hammer = 'red';
  place('yellow', HOUSE.x - 8, HOUSE.y - 30, 0.2); place('red', HOUSE.x + 42, HOUSE.y + 38, 1.1);
  place('red', HOUSE.x - 96, HOUSE.y + 66, 2.0); place('yellow', HOUSE.x + 118, HOUSE.y - 58, 0.7);
  place('yellow', HOUSE.x - 238, HOUSE.y - 12, 1.6); place('red', HOUSE.x - 318, HOUSE.y + 88, 2.8);
  state.thrown = { red: 3, yellow: 3 }; state.turn = 'red';
  if (kind === 'aim') { state.phase = 'aim'; state.power = 74; state.curl = 0.3; state.aimAngle = -0.02; state.shotType = 'takeout';
    state.hint = 'they hold shot — peel the guard and open the house.';
    say('End 3 · Red to throw — take-out weight, hammer in hand.'); }
  if (kind === 'sweep') {
    state.phase = 'sliding'; state.sweeping = true; state.thrown.red = 4;
    const s = place('red', 618, 402, 0.9); s.vx = 250; s.vy = -26; s.spin = 0.6; state.active = s;
    for (let i = 0; i < 26; i++) state.brushTrail.push({ x: 640 - i * 13, y: 398 + i * 1.7, angle: -0.1, life: 1 - i / 34 });
    for (let i = 0; i < 34; i++) state.particles.push({ x: 600 + Math.random() * 90, y: 360 + Math.random() * 80, vx: 0, vy: 0, r: 1 + Math.random() * 2.6, life: 0.9 });
    state.callouts.push({ text: 'CARRY IT HOME!', x: 618, y: 300, color: '#ffe27a', size: 30, life: 1 });
    say('SWEEP! Brushes carry the stone and bend the line.');
  }
  if (kind === 'house') {
    place('red', HOUSE.x + 6, HOUSE.y + 4, 0.5); place('yellow', HOUSE.x - 52, HOUSE.y + 20, 1.9);
    place('red', HOUSE.x + 74, HOUSE.y - 30, 2.6); state.thrown = { red: 8, yellow: 8 };
    state.phase = 'banner'; state.hammer = 'yellow';
    state.endScores.push({ red: 2, yellow: 0 }); state.total = { red: 4, yellow: 1 };
    state.banner = { title: 'RED SCORES 2', sub: 'Shot stone on the button · Yellow takes the hammer' };
    confetti(120);
    say('End 3 complete — Red scores 2.');
  }
  if (kind === 'score') {
    state.end = 4; state.endScores.push({ red: 1, yellow: 0 }, { red: 0, yellow: 2 });
    state.total = { red: 5, yellow: 4 }; state.hammer = 'yellow'; state.thrown = { red: 8, yellow: 8 };
    place('yellow', HOUSE.x - 20, HOUSE.y + 16, 1.2); place('red', HOUSE.x + 58, HOUSE.y - 44, 0.3);
    state.phase = 'matchOver'; state.banner = { title: 'RED WINS 5–4', sub: 'Four ends, one hammer swing — press R for a rematch' };
    confetti(200);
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
