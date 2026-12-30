// All drawing: the sheet from above, house, stones, brush trail and scoreboard.
import { HACK, HOUSE, LINES, SHOT_PRESETS, SHEET, STONE_R, TEAMS, VIEW, powerToSpeed } from './config.js';
import { predictPath, speedOf } from './physics.js';

export const BUTTONS = [
  { id: 'draw', x: 36, y: 664, w: 104, h: 42 },
  { id: 'guard', x: 150, y: 664, w: 104, h: 42 },
  { id: 'takeout', x: 264, y: 664, w: 118, h: 42 },
  { id: 'throw', x: 884, y: 658, w: 168, h: 52 },
  { id: 'mode', x: 1064, y: 664, w: 180, h: 42 },
];
const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
let pebbles = null;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawSheet(ctx) {
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, '#0a2a3f'); bg.addColorStop(1, '#061826');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Aurora glow over the rink boards.
  const glow = ctx.createRadialGradient(1030, 90, 40, 1030, 90, 620);
  glow.addColorStop(0, 'rgba(64,224,196,0.20)'); glow.addColorStop(0.55, 'rgba(80,140,255,0.08)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Boards, then ice.
  ctx.fillStyle = '#123c55'; roundRect(ctx, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 26); ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  const ice = ctx.createLinearGradient(SHEET.left, 0, SHEET.right, 0);
  ice.addColorStop(0, '#dceef7'); ice.addColorStop(0.5, '#f4fafd'); ice.addColorStop(1, '#d7e9f4');
  ctx.fillStyle = ice; roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 18); ctx.fill();
  ctx.save(); roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 18); ctx.clip();
  if (!pebbles) {
    pebbles = []; let seed = 1234567;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < 1500; i++) pebbles.push({ x: SHEET.left + rnd() * (SHEET.right - SHEET.left), y: SHEET.top + rnd() * (SHEET.bottom - SHEET.top), r: 0.6 + rnd() * 1.7, a: 0.05 + rnd() * 0.13 });
  }
  for (const p of pebbles) { ctx.fillStyle = `rgba(90,140,175,${p.a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill(); }
  // House rings: blue, white, red, button.
  const ringColors = ['#1d6fb8', '#f7fbfd', '#d92b3a', '#f7fbfd'];
  HOUSE.rings.forEach((r, i) => { ctx.fillStyle = ringColors[i]; ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, 6.29); ctx.fill(); });
  ctx.strokeStyle = 'rgba(20,60,90,0.35)'; ctx.lineWidth = 2;
  HOUSE.rings.forEach((r) => { ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, 6.29); ctx.stroke(); });
  // Lines: hog, tee, back, centre.
  const line = (x, color, w) => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, SHEET.top); ctx.lineTo(x, SHEET.bottom); ctx.stroke(); };
  line(LINES.hog, 'rgba(217,43,58,0.75)', 5); line(LINES.tee, 'rgba(29,111,184,0.55)', 3); line(LINES.back, 'rgba(29,111,184,0.75)', 5);
  ctx.strokeStyle = 'rgba(29,111,184,0.4)'; ctx.lineWidth = 2; ctx.setLineDash([12, 10]);
  ctx.beginPath(); ctx.moveTo(SHEET.left, LINES.centerY); ctx.lineTo(SHEET.right, LINES.centerY); ctx.stroke(); ctx.setLineDash([]);
  text(ctx, 'HOG LINE', LINES.hog, SHEET.top + 18, 13, 'rgba(160,30,45,0.8)', 'center', 800);
  text(ctx, 'BACK LINE', LINES.back, SHEET.top + 18, 13, 'rgba(20,80,130,0.8)', 'center', 800);
  // Hack.
  ctx.fillStyle = '#26313d'; roundRect(ctx, HACK.x - 34, HACK.y - 30, 16, 60, 6); ctx.fill();
  ctx.fillStyle = '#42566b'; roundRect(ctx, HACK.x - 30, HACK.y - 26, 8, 52, 4); ctx.fill();
  ctx.restore();
}

export function drawStone(ctx, s, ghost = false) {
  ctx.save(); ctx.translate(s.x, s.y); if (ghost) ctx.globalAlpha = 0.9;
  ctx.fillStyle = 'rgba(15,45,70,0.28)'; ctx.beginPath(); ctx.ellipse(4, 6, STONE_R + 2, STONE_R - 3, 0, 0, 6.29); ctx.fill();
  const body = ctx.createRadialGradient(-6, -7, 3, 0, 0, STONE_R + 2);
  body.addColorStop(0, '#fdfefe'); body.addColorStop(0.55, '#c9d6df'); body.addColorStop(1, '#7e97a8');
  ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, 0, STONE_R, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(40,70,95,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  const team = TEAMS[s.team];
  ctx.strokeStyle = team.main; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, 0, STONE_R - 4.5, 0, 6.29); ctx.stroke();
  ctx.rotate(s.angle || 0);
  ctx.strokeStyle = team.dark; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.stroke();
  ctx.fillStyle = team.handle; ctx.strokeStyle = team.dark; ctx.lineWidth = 1.4;
  roundRect(ctx, -10, -4, 20, 8, 4); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawTrails(ctx, state) {
  for (const s of state.stones) {
    if (s.trail.length < 2) continue;
    ctx.strokeStyle = s.team === 'red' ? 'rgba(217,43,58,0.20)' : 'rgba(210,150,0,0.22)';
    ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath();
    s.trail.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
  }
  // Brush trail: bright scrubbed streaks the sweepers leave on the ice.
  for (const b of state.brushTrail) {
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.angle); ctx.globalAlpha = Math.max(0, b.life) * 0.75;
    ctx.fillStyle = '#ffffff'; roundRect(ctx, -26, -13, 52, 26, 12); ctx.fill();
    ctx.fillStyle = 'rgba(70,190,235,0.85)';
    for (let i = -2; i <= 2; i++) { roundRect(ctx, -24, i * 5 - 1.6, 48, 3.2, 2); ctx.fill(); }
    ctx.restore();
  }
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBrooms(ctx, state) {
  const s = state.active;
  if (!s || state.phase !== 'sliding' || !state.sweeping) return;
  const speed = Math.max(1, speedOf(s)), ux = s.vx / speed, uy = s.vy / speed;
  for (const side of [-1, 1]) {
    const bx = s.x + ux * 34 - uy * side * 20, by = s.y + uy * 34 + ux * side * 20;
    ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.atan2(uy, ux) + side * 0.5);
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(52, side * 30); ctx.stroke();
    ctx.fillStyle = side < 0 ? '#d92b3a' : '#f2b705'; roundRect(ctx, -8, -17, 16, 34, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = -2; i <= 2; i++) ctx.fillRect(-8, i * 6 - 1, 16, 2.4);
    ctx.restore();
  }
  text(ctx, 'SWEEP!', s.x, s.y - 52, 25, '#075e8c', 'center', 900);
}

function drawAim(ctx, state) {
  if (state.phase !== 'aim') return;
  const points = predictPath(state.aimAngle, powerToSpeed(state.power), state.curl);
  points.forEach((p, i) => {
    if (p.rest) {
      ctx.strokeStyle = TEAMS[state.turn].main; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, 6.29); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p.x - 19, p.y); ctx.lineTo(p.x + 19, p.y); ctx.moveTo(p.x, p.y - 19); ctx.lineTo(p.x, p.y + 19); ctx.stroke();
    } else {
      ctx.fillStyle = i % 2 ? 'rgba(7,94,140,0.85)' : 'rgba(255,255,255,0.95)';
      ctx.beginPath(); ctx.arc(p.x, p.y, 4.2, 0, 6.29); ctx.fill();
    }
  });
  drawStone(ctx, { team: state.turn, x: 176, y: 376, angle: state.curl * 0.8 }, true);
}

function drawScoreboard(ctx, state) {
  text(ctx, 'AURORA SHEET', 36, 30, 27, '#ffffff', 'left', 900);
  text(ctx, 'C U R L I N G', 38, 58, 15, '#7fe3cf', 'left', 800);
  text(ctx, state.mode === 'ai' ? `You (Red) vs Skip AI · ${state.difficulty}` : 'Two players, one sheet', 38, 82, 14, '#b9d4e6', 'left', 600);
  // End-by-end table.
  const x0 = 392, colW = 44, ends = state.endsTotal;
  ctx.fillStyle = 'rgba(4,24,40,0.72)'; roundRect(ctx, x0 - 12, 10, 92 + colW * (ends + 1) + 16, 82, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(127,227,207,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, 'END', x0 + 34, 26, 13, '#8fb8cf', 'center', 800);
  for (let e = 0; e < ends; e++) text(ctx, String(e + 1), x0 + 92 + e * colW + colW / 2, 26, 14, e + 1 === state.end ? '#ffe27a' : '#8fb8cf', 'center', 800);
  text(ctx, 'TOT', x0 + 92 + ends * colW + colW / 2, 26, 13, '#8fb8cf', 'center', 800);
  ['red', 'yellow'].forEach((team, row) => {
    const y = 50 + row * 27;
    ctx.fillStyle = TEAMS[team].main; ctx.beginPath(); ctx.arc(x0 + 12, y, 8, 0, 6.29); ctx.fill();
    text(ctx, TEAMS[team].name, x0 + 26, y, 15, '#ffffff', 'left', 800);
    if (state.hammer === team) text(ctx, '🔨', x0 + (team === 'red' ? 70 : 90), y, 14, '#ffe27a', 'center');
    for (let e = 0; e < ends; e++) {
      const v = state.endScores[e]?.[team];
      text(ctx, v === undefined ? '·' : String(v), x0 + 92 + e * colW + colW / 2, y, 16, '#ffffff', 'center', 800);
    }
    text(ctx, String(state.total[team]), x0 + 92 + ends * colW + colW / 2, y, 19, '#ffe27a', 'center', 900);
  });
  // End / hammer / stones left, big and readable.
  const rx = 1244;
  text(ctx, `END ${Math.min(state.end, state.endsTotal)} / ${state.endsTotal}`, rx, 28, 24, '#ffffff', 'right', 900);
  text(ctx, `HAMMER: ${TEAMS[state.hammer].name}`, rx, 56, 17, TEAMS[state.hammer].light, 'right', 900);
  for (const [i, team] of ['red', 'yellow'].entries()) {
    const left = state.stonesPerTeam - state.thrown[team];
    text(ctx, TEAMS[team].name, rx - state.stonesPerTeam * 15 - 14, 76 + i * 16, 11, TEAMS[team].light, 'right', 800);
    for (let k = 0; k < state.stonesPerTeam; k++) {
      ctx.fillStyle = k < left ? TEAMS[team].main : 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.arc(rx - 7 - k * 15, 76 + i * 16, 5.5, 0, 6.29); ctx.fill();
    }
  }
}

function drawControls(ctx, state) {
  ctx.fillStyle = 'rgba(4,24,40,0.78)'; roundRect(ctx, 24, 654, 1232, 60, 16); ctx.fill();
  for (const b of BUTTONS) {
    const active = (b.id === state.shotType) || (b.id === 'throw' && state.phase === 'aim');
    ctx.fillStyle = b.id === 'throw' ? (state.phase === 'aim' ? TEAMS[state.turn].main : '#33506a') : active ? '#146c8c' : '#173d57';
    roundRect(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.5; ctx.stroke();
    const label = b.id === 'throw' ? (state.phase === 'sliding' ? 'SWEEP! (hold)' : 'THROW  ␣')
      : b.id === 'mode' ? (state.mode === 'ai' ? 'MODE: vs AI (T)' : 'MODE: 2P (T)')
      : SHOT_PRESETS[b.id].label;
    text(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.id === 'throw' ? 20 : 16, '#ffffff', 'center', 900);
  }
  // Weight (power) meter with draw / take-out zones.
  text(ctx, 'WEIGHT', 404, 668, 12, '#8fb8cf', 'left', 800);
  ctx.fillStyle = '#0d2c44'; roundRect(ctx, 404, 680, 218, 20, 9); ctx.fill();
  const grad = ctx.createLinearGradient(404, 0, 622, 0);
  grad.addColorStop(0, '#37c8a3'); grad.addColorStop(0.62, '#ffd34d'); grad.addColorStop(1, '#ff5a4d');
  ctx.fillStyle = grad; roundRect(ctx, 404, 680, 218 * state.power / 100, 20, 9); ctx.fill();
  text(ctx, `${Math.round(state.power)}`, 614, 691, 15, '#ffffff', 'right', 900);
  // Curl meter.
  text(ctx, 'CURL (Q/E)', 646, 668, 12, '#8fb8cf', 'left', 800);
  ctx.fillStyle = '#0d2c44'; roundRect(ctx, 646, 680, 214, 20, 9); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(751, 680, 2, 20);
  ctx.fillStyle = '#7fe3cf'; ctx.beginPath(); ctx.arc(753 + state.curl * 96, 690, 10, 0, 6.29); ctx.fill();
  text(ctx, state.curl < -0.05 ? 'in-turn' : state.curl > 0.05 ? 'out-turn' : 'straight', 860, 668, 12, '#b9d4e6', 'right', 700);
}

function drawBanner(ctx, state) {
  if (state.banner) {
    ctx.fillStyle = 'rgba(4,24,40,0.82)'; roundRect(ctx, 230, 268, 580, 150, 24); ctx.fill();
    ctx.strokeStyle = '#7fe3cf'; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, state.banner.title, 520, 322, 44, '#ffffff', 'center', 900);
    text(ctx, state.banner.sub, 520, 368, 19, '#b9d4e6', 'center', 700);
  }
  if (state.showHelp) {
    ctx.fillStyle = 'rgba(4,24,40,0.92)'; roundRect(ctx, 290, 150, 700, 430, 24); ctx.fill();
    ctx.strokeStyle = '#7fe3cf'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, 'HOW TO PLAY', 640, 192, 32, '#ffffff', 'center', 900);
    const lines = [
      'Mouse / ← →  aim the line      Wheel / W S  weight',
      'Q / E  curl handle      1 2 3  draw · guard · take-out',
      'SPACE or THROW  deliver the stone',
      'Hold SPACE / mouse while it slides: SWEEP!',
      'Sweeping carries the stone farther and straightens curl;',
      'hold ← or → while sweeping to bend the line.',
      '',
      'Closest stone to the button scores; every stone of that',
      'team beating the rival best adds a point. The team that',
      'does not score takes the hammer (last stone) next end.',
      'T mode · R restart · M mute · H help',
    ];
    lines.forEach((l, i) => text(ctx, l, 640, 238 + i * 30, 19, '#d9edf7', 'center', 600));
  }
}

export function drawGame(ctx, state) {
  drawSheet(ctx);
  drawTrails(ctx, state);
  for (const s of state.stones) if (s !== state.active) drawStone(ctx, s);
  if (state.active && state.stones.includes(state.active)) drawStone(ctx, state.active);
  drawAim(ctx, state);
  drawBrooms(ctx, state);
  drawScoreboard(ctx, state);
  if (state.message) {
    ctx.font = `800 19px ${FONT}`;
    const w = ctx.measureText(state.message).width + 44;
    ctx.fillStyle = 'rgba(4,24,40,0.78)'; roundRect(ctx, 640 - w / 2, 112, w, 38, 19); ctx.fill();
    text(ctx, state.message, 640, 132, 19, '#ffffff', 'center', 800);
  }
  drawControls(ctx, state);
  drawBanner(ctx, state);
}
