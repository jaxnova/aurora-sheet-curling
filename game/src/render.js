// Aurora Sheet Curling v2 — broadcast-grade rendering: aurora arena, glossy
// granite stones, curler + sweepers, house-cam inset, shot-stone tracking,
// impact rings, confetti and floating callouts. All procedural, no assets.
import { HACK, HOUSE, LINES, SHOT_PRESETS, SHEET, STONE_R, TEAMS, VIEW, powerToSpeed } from './config.js';
import { distToButton, predictPath, scoreEnd, speedOf } from './physics.js';

export const BUTTONS = [
  { id: 'draw', x: 36, y: 664, w: 100, h: 42 },
  { id: 'guard', x: 144, y: 664, w: 100, h: 42 },
  { id: 'takeout', x: 252, y: 664, w: 112, h: 42 },
  { id: 'throw', x: 736, y: 658, w: 152, h: 52 },
  { id: 'replay', x: 896, y: 664, w: 96, h: 42 },
  { id: 'difficulty', x: 1000, y: 664, w: 112, h: 42 },
  { id: 'mode', x: 1120, y: 664, w: 124, h: 42 },
];
const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
let pebbles = null, scratches = null, crowd = null;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function seeded(seed) { let s = seed; return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; }

function drawArena(ctx, t) {
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, '#0b2f47'); bg.addColorStop(0.5, '#071f33'); bg.addColorStop(1, '#04121f');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = -40; x <= VIEW.width + 40; x += 32) {
      const y = 26 + band * 30 + Math.sin(x * 0.006 + t * 0.7 + band * 1.7) * 20 + Math.sin(x * 0.017 - t * 0.4) * 8;
      x === -40 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ['rgba(64,255,196,0.20)', 'rgba(80,180,255,0.14)', 'rgba(190,120,255,0.10)'][band];
    ctx.lineWidth = 26 - band * 6; ctx.lineCap = 'round'; ctx.stroke();
  }
  for (const fx of [180, 640, 1100]) {
    const cone = ctx.createRadialGradient(fx, -30, 10, fx, 240, 460);
    cone.addColorStop(0, 'rgba(255,250,220,0.16)'); cone.addColorStop(1, 'rgba(255,250,220,0)');
    ctx.fillStyle = cone; ctx.fillRect(fx - 460, 0, 920, 520);
  }
  if (!crowd) {
    crowd = []; const rnd = seeded(987654);
    const hues = ['#274b63', '#31597a', '#1d3c55', '#3d6a8c', '#7a4a52', '#8c7a3d'];
    for (let i = 0; i < 520; i++) crowd.push({ x: rnd() * VIEW.width, y: 2 + rnd() * 8, c: hues[(rnd() * hues.length) | 0] });
  }
  for (const c of crowd) { ctx.fillStyle = c.c; ctx.beginPath(); ctx.arc(c.x, c.y, 2.2, 0, 6.29); ctx.fill(); }
}

function drawSheet(ctx, t) {
  ctx.fillStyle = '#0e3a56'; roundRect(ctx, SHEET.left - 16, SHEET.top - 16, SHEET.right - SHEET.left + 32, SHEET.bottom - SHEET.top + 32, 28); ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,255,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 6;
  roundRect(ctx, SHEET.left - 9, SHEET.top - 9, SHEET.right - SHEET.left + 18, SHEET.bottom - SHEET.top + 18, 22); ctx.stroke();
  const ice = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  ice.addColorStop(0, '#cfe6f2'); ice.addColorStop(0.35, '#eef7fc'); ice.addColorStop(0.7, '#f7fcfe'); ice.addColorStop(1, '#d3e7f3');
  ctx.fillStyle = ice; roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 18); ctx.fill();
  ctx.save(); roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 18); ctx.clip();
  ctx.fillStyle = 'rgba(90,150,195,0.07)';
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, 90);
  ctx.fillRect(SHEET.left, SHEET.bottom - 90, SHEET.right - SHEET.left, 90);
  const pool = ctx.createRadialGradient(HOUSE.x, HOUSE.y, 30, HOUSE.x, HOUSE.y, 330);
  pool.addColorStop(0, 'rgba(255,255,240,0.35)'); pool.addColorStop(1, 'rgba(255,255,240,0)');
  ctx.fillStyle = pool; ctx.fillRect(HOUSE.x - 330, HOUSE.y - 330, 660, 660);
  if (!pebbles) {
    pebbles = []; scratches = []; const rnd = seeded(1234567);
    for (let i = 0; i < 2200; i++) pebbles.push({ x: SHEET.left + rnd() * (SHEET.right - SHEET.left), y: SHEET.top + rnd() * (SHEET.bottom - SHEET.top), r: 0.5 + rnd() * 1.8, a: 0.04 + rnd() * 0.13, tw: rnd() * 6.28 });
    for (let i = 0; i < 130; i++) scratches.push({ x: SHEET.left + rnd() * (SHEET.right - SHEET.left), y: SHEET.top + rnd() * (SHEET.bottom - SHEET.top), len: 24 + rnd() * 110, a: 0.03 + rnd() * 0.07 });
  }
  for (const p of pebbles) {
    const sparkle = 0.6 + 0.4 * Math.sin(t * 2 + p.tw);
    ctx.fillStyle = `rgba(80,135,175,${p.a * sparkle})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
  }
  ctx.lineCap = 'round';
  for (const s of scratches) {
    ctx.strokeStyle = `rgba(110,165,200,${s.a})`; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + s.len, s.y + (s.len % 7) - 3); ctx.stroke();
  }
  const ringColors = [['#2a86d6', '#155a96'], ['#ffffff', '#dbe9f2'], ['#e8384a', '#b01626'], ['#ffffff', '#e8f2f8']];
  HOUSE.rings.forEach((r, i) => {
    const g = ctx.createRadialGradient(HOUSE.x - r * 0.35, HOUSE.y - r * 0.35, r * 0.1, HOUSE.x, HOUSE.y, r);
    g.addColorStop(0, ringColors[i][0]); g.addColorStop(1, ringColors[i][1]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, 6.29); ctx.fill();
  });
  ctx.strokeStyle = 'rgba(20,60,90,0.35)'; ctx.lineWidth = 2;
  HOUSE.rings.forEach((r) => { ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, 6.29); ctx.stroke(); });
  const btnPulse = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.strokeStyle = `rgba(255,210,80,${0.45 + btnPulse * 0.4})`; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, HOUSE.rings[3] + 5 + btnPulse * 3, 0, 6.29); ctx.stroke();
  text(ctx, '12 FT', HOUSE.x, HOUSE.y + HOUSE.rings[0] + 20, 12, 'rgba(20,80,130,0.65)', 'center', 800);
  text(ctx, 'BUTTON', HOUSE.x, HOUSE.y - HOUSE.rings[3] - 16, 11, 'rgba(160,30,45,0.75)', 'center', 800);
  const line = (x, color, w) => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, SHEET.top); ctx.lineTo(x, SHEET.bottom); ctx.stroke(); };
  line(LINES.hog, 'rgba(217,43,58,0.8)', 5); line(LINES.tee, 'rgba(29,111,184,0.5)', 3); line(LINES.back, 'rgba(29,111,184,0.8)', 5);
  ctx.strokeStyle = 'rgba(29,111,184,0.38)'; ctx.lineWidth = 2; ctx.setLineDash([12, 10]);
  ctx.beginPath(); ctx.moveTo(SHEET.left, LINES.centerY); ctx.lineTo(SHEET.right, LINES.centerY); ctx.stroke(); ctx.setLineDash([]);
  text(ctx, 'HOG LINE', LINES.hog, SHEET.top + 18, 13, 'rgba(160,30,45,0.85)', 'center', 800);
  text(ctx, 'BACK LINE', LINES.back - 34, SHEET.top + 18, 13, 'rgba(20,80,130,0.85)', 'center', 800);
  ctx.fillStyle = '#1c2836'; roundRect(ctx, HACK.x - 36, HACK.y - 32, 18, 64, 7); ctx.fill();
  const hg = ctx.createLinearGradient(HACK.x - 36, 0, HACK.x - 18, 0);
  hg.addColorStop(0, '#5a7189'); hg.addColorStop(1, '#2c3e52');
  ctx.fillStyle = hg; roundRect(ctx, HACK.x - 33, HACK.y - 28, 12, 56, 5); ctx.fill();
  ctx.restore();
}

export function drawStone(ctx, s, ghost = false) {
  const team = TEAMS[s.team];
  ctx.save(); ctx.translate(s.x, s.y); if (ghost) ctx.globalAlpha = 0.92;
  ctx.fillStyle = 'rgba(12,40,64,0.34)'; ctx.beginPath(); ctx.ellipse(5, 7, STONE_R + 3, STONE_R - 2, 0, 0, 6.29); ctx.fill();
  const body = ctx.createRadialGradient(-7, -8, 3, 0, 0, STONE_R + 3);
  body.addColorStop(0, '#ffffff'); body.addColorStop(0.45, '#d7e2ea'); body.addColorStop(0.8, '#9db4c4'); body.addColorStop(1, '#6d879c');
  ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, 0, STONE_R, 0, 6.29); ctx.fill();
  const rnd = seeded((((s.seed ?? 7) * 7919) | 0) + 13);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 6.28, d = rnd() * (STONE_R - 3);
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(70,95,115,0.35)' : 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 0.7 + rnd() * 1.1, 0, 6.29); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(45,70,92,0.65)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 0, STONE_R - 1.2, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, 0, STONE_R - 3.4, Math.PI * 0.9, Math.PI * 1.75); ctx.stroke();
  const insert = ctx.createRadialGradient(-5, -6, 2, 0, 0, STONE_R - 2);
  insert.addColorStop(0, team.light); insert.addColorStop(0.6, team.main); insert.addColorStop(1, team.dark);
  ctx.strokeStyle = insert; ctx.lineWidth = 6.5;
  ctx.beginPath(); ctx.arc(0, 0, STONE_R - 5.5, 0, 6.29); ctx.stroke();
  ctx.rotate(s.angle || 0);
  ctx.strokeStyle = 'rgba(20,35,50,0.35)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-9, 2.5); ctx.quadraticCurveTo(0, -3, 9, 2.5); ctx.stroke();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 5.5;
  ctx.beginPath(); ctx.moveTo(-9, 0); ctx.quadraticCurveTo(0, -5, 9, 0); ctx.stroke();
  const grip = ctx.createLinearGradient(0, -6, 0, 4);
  grip.addColorStop(0, '#ffffff'); grip.addColorStop(0.5, team.handle); grip.addColorStop(1, '#93a7b8');
  ctx.fillStyle = grip; ctx.strokeStyle = team.dark; ctx.lineWidth = 1.3;
  roundRect(ctx, -10.5, -5, 21, 8.5, 4.2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = team.main; roundRect(ctx, -10.5, -1.2, 21, 2.6, 1.3); ctx.fill();
  ctx.restore();
}

function drawCurler(ctx, x, y, angle, team, bob = 0, broomSide = 1, sliding = false) {
  const c = TEAMS[team];
  ctx.save(); ctx.translate(x, y + bob); ctx.rotate(angle); ctx.scale(1.4, 1.4);
  ctx.fillStyle = 'rgba(12,40,64,0.30)'; ctx.beginPath(); ctx.ellipse(2, 7, 16, 12, 0, 0, 6.29); ctx.fill();
  // Legs trailing behind, shoes with sliders.
  ctx.strokeStyle = '#22303f'; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-5, -4); ctx.lineTo(sliding ? -24 : -15, -11); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-5, 5); ctx.lineTo(sliding ? -16 : -14, 12); ctx.stroke();
  ctx.fillStyle = '#f2f5f7';
  ctx.beginPath(); ctx.ellipse(sliding ? -27 : -18, -11, 5, 3.2, -0.4, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(sliding ? -19 : -17, 12, 5, 3.2, 0.4, 0, 6.29); ctx.fill();
  // Arms reaching forward to the broom handle.
  ctx.strokeStyle = c.dark; ctx.lineWidth = 5.5;
  ctx.beginPath(); ctx.moveTo(5, -7); ctx.lineTo(19, broomSide * 13); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(5, 7); ctx.lineTo(23, broomSide * 17); ctx.stroke();
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(20, broomSide * 13.5, 3.2, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(24, broomSide * 17.5, 3.2, 0, 6.29); ctx.fill();
  // Torso: round jacket with shoulders, white chest stripe and team crest.
  const jacket = ctx.createRadialGradient(-3, -5, 2, 0, 0, 16);
  jacket.addColorStop(0, c.light); jacket.addColorStop(0.6, c.main); jacket.addColorStop(1, c.dark);
  ctx.fillStyle = jacket; ctx.beginPath(); ctx.ellipse(0, 0, 12.5, 13.5, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(-8, -9); ctx.quadraticCurveTo(4, 0, -8, 9); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(3, 0, 3.6, 0, 6.29); ctx.fill();
  ctx.fillStyle = c.dark; ctx.beginPath(); ctx.arc(3, 0, 1.9, 0, 6.29); ctx.fill();
  // Head ahead of the shoulders, team cap with brim.
  ctx.fillStyle = '#f0c8a0'; ctx.beginPath(); ctx.arc(13, 0, 7.2, 0, 6.29); ctx.fill();
  ctx.fillStyle = c.dark; ctx.beginPath(); ctx.arc(13, 0, 7.2, Math.PI * 0.7, Math.PI * 2.1); ctx.fill();
  ctx.fillStyle = c.main; roundRect(ctx, 17, -4.5, 7, 9, 3); ctx.fill();
  ctx.restore();
}

function drawTrails(ctx, state) {
  for (const s of state.stones) {
    if (!s.trail || s.trail.length < 2) continue;
    ctx.strokeStyle = s.team === 'red' ? 'rgba(217,43,58,0.20)' : 'rgba(210,150,0,0.22)';
    ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath();
    s.trail.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
  }
  for (const b of state.brushTrail) {
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.angle); ctx.globalAlpha = Math.max(0, b.life) * 0.8;
    ctx.shadowColor = 'rgba(90,210,255,0.9)'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffffff'; roundRect(ctx, -27, -14, 54, 28, 13); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(45,175,235,0.9)';
    for (let i = -2; i <= 2; i++) { roundRect(ctx, -25, i * 5.4 - 1.7, 50, 3.4, 2); ctx.fill(); }
    ctx.restore();
  }
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color || '#ffffff';
    if (p.confetti) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.fillRect(-4, -2, 8, 4); ctx.restore(); }
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  for (const r of state.rings || []) {
    ctx.globalAlpha = Math.max(0, r.life);
    ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(r.x, r.y, 20 + (1 - r.life) * 46, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(r.x, r.y, 13 + (1 - r.life) * 30, 0, 6.29); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawSweepers(ctx, state, t) {
  const s = state.active;
  if (!s || state.phase !== 'sliding') return;
  const speed = Math.max(1, speedOf(s)), ux = s.vx / speed, uy = s.vy / speed;
  const ang = Math.atan2(uy, ux);
  if (state.sweeping) {
    for (const side of [-1, 1]) {
      const bx = s.x + ux * 46 - uy * side * 42, by = s.y + uy * 46 + ux * side * 42;
      const scrub = Math.sin(t * 26 + side * 2) * 4;
      ctx.save(); ctx.translate(s.x + ux * 32 - uy * side * 13 + ux * scrub, s.y + uy * 32 + ux * side * 13 + uy * scrub);
      ctx.rotate(ang + side * 0.45);
      ctx.strokeStyle = '#7a4d21'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(34, side * 20); ctx.stroke();
      ctx.fillStyle = side < 0 ? '#d92b3a' : '#f2b705'; roundRect(ctx, -7, -18, 15, 36, 5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      for (let i = -2; i <= 2; i++) ctx.fillRect(-7, i * 6.4 - 1.1, 15, 2.6);
      ctx.restore();
      drawCurler(ctx, bx, by, ang + side * 0.35, s.team, Math.sin(t * 13 + side) * 1.6, side);
    }
    const pulse = 1 + Math.sin(t * 10) * 0.06;
    ctx.save(); ctx.translate(s.x, s.y - 58); ctx.scale(pulse, pulse);
    ctx.font = `900 27px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.strokeText('SWEEP!', 0, 0); ctx.fillStyle = '#075e8c'; ctx.fillText('SWEEP!', 0, 0);
    ctx.restore();
  }
}

function drawShotMarkers(ctx, state, t) {
  if (!state.stones.length) return;
  const result = scoreEnd(state.stones);
  if (!result.team) return;
  const rival = state.stones.filter((s) => s.team !== result.team && distToButton(s) <= HOUSE.rings[0] + STONE_R)
    .sort((a, b) => distToButton(a) - distToButton(b))[0];
  const limit = rival ? distToButton(rival) : Infinity;
  for (const s of state.stones) {
    if (s.team === result.team && distToButton(s) < limit && distToButton(s) <= HOUSE.rings[0] + STONE_R) {
      ctx.strokeStyle = `rgba(255,196,0,${0.65 + 0.35 * Math.sin(t * 5)})`; ctx.lineWidth = 3;
      ctx.setLineDash([7, 6]); ctx.lineDashOffset = -t * 26;
      ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 6, 0, 6.29); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  const shot = result.shot;
  if (shot) {
    const bobY = Math.sin(t * 4) * 3;
    ctx.save(); ctx.translate(shot.x, shot.y - STONE_R - 16 + bobY);
    ctx.fillStyle = '#ffc400'; ctx.strokeStyle = '#8a6400'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-11, 5); ctx.lineTo(-11, -4); ctx.lineTo(-5.5, 1); ctx.lineTo(0, -8); ctx.lineTo(5.5, 1); ctx.lineTo(11, -4); ctx.lineTo(11, 5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function drawAim(ctx, state, t) {
  if (state.phase !== 'aim') return;
  const points = predictPath(state.aimAngle, powerToSpeed(state.power), state.curl);
  let contact = null;
  for (const p of points) {
    if (p.rest) break;
    const hit = state.stones.find((s) => Math.hypot(s.x - p.x, s.y - p.y) < STONE_R * 2 - 2);
    if (hit) { contact = { x: p.x, y: p.y, stone: hit }; break; }
  }
  let pastContact = false;
  points.forEach((p, i) => {
    if (p.rest) {
      if (contact) return;
      drawStone(ctx, { team: state.turn, x: p.x, y: p.y, angle: state.curl * 2.2, seed: 3 }, true);
      ctx.strokeStyle = TEAMS[state.turn].main; ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 6]); ctx.lineDashOffset = -t * 30;
      ctx.beginPath(); ctx.arc(p.x, p.y, STONE_R + 7, 0, 6.29); ctx.stroke(); ctx.setLineDash([]);
      const zone = p.x < LINES.hog ? 'SHORT!' : distToButton(p) <= HOUSE.rings[0] ? 'IN THE HOUSE' : p.x > LINES.back ? 'THROUGH!' : 'GUARD ZONE';
      ctx.font = `900 15px ${FONT}`; ctx.textAlign = 'center';
      const w = ctx.measureText(zone).width + 26;
      ctx.fillStyle = 'rgba(4,24,40,0.85)'; roundRect(ctx, p.x - w / 2, p.y - 52, w, 26, 13); ctx.fill();
      text(ctx, zone, p.x, p.y - 38, 15, '#ffe27a', 'center', 900);
    } else {
      if (contact && p.x >= contact.x - 4) pastContact = true;
      if (pastContact) return;
      const r = 3.4 + (i % 3) * 0.9;
      ctx.fillStyle = i % 2 ? 'rgba(7,94,140,0.9)' : 'rgba(255,255,255,0.97)';
      ctx.strokeStyle = 'rgba(7,60,95,0.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.29); ctx.fill(); ctx.stroke();
    }
  });
  if (contact) {
    const pulse = 1 + Math.sin(t * 8) * 0.15;
    ctx.save(); ctx.translate(contact.x, contact.y); ctx.scale(pulse, pulse);
    ctx.strokeStyle = '#ff5a4d'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(0, 0, STONE_R + 4, 0, 6.29); ctx.stroke();
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 24, Math.sin(a) * 24); ctx.lineTo(Math.cos(a) * 32, Math.sin(a) * 32); ctx.stroke();
    }
    ctx.restore();
    ctx.font = `900 15px ${FONT}`; ctx.textAlign = 'center';
    const label = contact.stone.team === state.turn ? 'RAISE / TAP' : 'TAKE-OUT CONTACT';
    const w = ctx.measureText(label).width + 26;
    ctx.fillStyle = 'rgba(120,18,28,0.9)'; roundRect(ctx, contact.x - w / 2, contact.y - 56, w, 26, 13); ctx.fill();
    text(ctx, label, contact.x, contact.y - 42, 15, '#ffffff', 'center', 900);
  }
  drawCurler(ctx, 122, 344, state.aimAngle, state.turn, Math.sin(t * 2.4) * 1.2, 1, true);
  drawStone(ctx, { team: state.turn, x: 176, y: 376, angle: state.curl * 0.8, seed: 5 }, true);
}

function drawHouseCam(ctx, state) {
  if (state.phase !== 'aim') return;
  const x = 52, y = 118, w = 252, h = 168, scale = 0.52;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#06263d'; roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(127,227,207,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  roundRect(ctx, x + 4, y + 24, w - 8, h - 28, 10); ctx.clip();
  const ice = ctx.createLinearGradient(x, y, x + w, y + h);
  ice.addColorStop(0, '#e8f4fa'); ice.addColorStop(1, '#c9e0ee');
  ctx.fillStyle = ice; ctx.fillRect(x, y, w, h);
  const cx = x + w / 2, cy = y + 24 + (h - 28) / 2;
  const ringColors = ['#1d6fb8', '#f7fbfd', '#d92b3a', '#f7fbfd'];
  HOUSE.rings.forEach((r, i) => { ctx.fillStyle = ringColors[i]; ctx.beginPath(); ctx.arc(cx, cy, r * scale, 0, 6.29); ctx.fill(); });
  for (const s of state.stones) {
    const sx = cx + (s.x - HOUSE.x) * scale, sy = cy + (s.y - HOUSE.y) * scale;
    if (sx < x - 20 || sx > x + w + 20 || sy < y || sy > y + h + 20) continue;
    ctx.save(); ctx.translate(sx, sy); ctx.scale(scale, scale); ctx.translate(-sx, -sy);
    drawStone(ctx, { ...s, x: sx, y: sy });
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = '#d92b3a'; ctx.beginPath(); ctx.arc(x + 16, y + 13, 5, 0, 6.29); ctx.fill();
  text(ctx, 'HOUSE CAM', x + 28, y + 13, 13, '#ffffff', 'left', 900);
  const result = scoreEnd(state.stones);
  text(ctx, result.team ? `SHOT: ${TEAMS[result.team].name} +${result.points}` : 'HOUSE EMPTY',
    x + w - 12, y + 13, 13, '#ffe27a', 'right', 900);
}

function drawScoreboard(ctx, state) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
  text(ctx, 'AURORA SHEET', 36, 30, 28, '#ffffff', 'left', 900);
  ctx.restore();
  text(ctx, 'C U R L I N G', 38, 58, 15, '#7fe3cf', 'left', 800);
  text(ctx, state.mode === 'ai' ? `You (Red) vs Skip AI · ${state.difficulty}` : 'Two players, one sheet', 38, 82, 14, '#b9d4e6', 'left', 600);
  if (state.streak >= 2) text(ctx, `🔥 STREAK ×${state.streak}`, 252, 82, 14, '#ffb84d', 'left', 900);
  const x0 = 392, colW = 44, ends = state.endsTotal;
  ctx.fillStyle = 'rgba(4,24,40,0.78)'; roundRect(ctx, x0 - 12, 10, 92 + colW * (ends + 1) + 16, 82, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(127,227,207,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, 'END', x0 + 34, 26, 13, '#8fb8cf', 'center', 800);
  for (let e = 0; e < ends; e++) text(ctx, String(e + 1), x0 + 92 + e * colW + colW / 2, 26, 14, e + 1 === state.end ? '#ffe27a' : '#8fb8cf', 'center', 800);
  text(ctx, 'TOT', x0 + 92 + ends * colW + colW / 2, 26, 13, '#8fb8cf', 'center', 800);
  ['red', 'yellow'].forEach((team, row) => {
    const y = 50 + row * 27;
    const g = ctx.createRadialGradient(x0 + 9, y - 3, 1, x0 + 12, y, 9);
    g.addColorStop(0, TEAMS[team].light); g.addColorStop(1, TEAMS[team].dark);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x0 + 12, y, 8.5, 0, 6.29); ctx.fill();
    text(ctx, TEAMS[team].name, x0 + 26, y, 15, '#ffffff', 'left', 800);
    if (state.hammer === team) text(ctx, '🔨', x0 + (team === 'red' ? 72 : 92), y, 14, '#ffe27a', 'center');
    for (let e = 0; e < ends; e++) {
      const v = state.endScores[e]?.[team];
      text(ctx, v === undefined ? '·' : String(v), x0 + 92 + e * colW + colW / 2, y, 16, '#ffffff', 'center', 800);
    }
    text(ctx, String(state.total[team]), x0 + 92 + ends * colW + colW / 2, y, 20, '#ffe27a', 'center', 900);
  });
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
  ctx.fillStyle = 'rgba(4,24,40,0.82)'; roundRect(ctx, 24, 654, 1232, 60, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(127,227,207,0.25)'; ctx.lineWidth = 1.2; ctx.stroke();
  for (const b of BUTTONS) {
    const active = (b.id === state.shotType) || (b.id === 'throw' && state.phase === 'aim');
    const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    if (b.id === 'throw') { grad.addColorStop(0, state.phase === 'aim' ? TEAMS[state.turn].light : '#3d5a73'); grad.addColorStop(1, state.phase === 'aim' ? TEAMS[state.turn].dark : '#22384d'); }
    else if (active) { grad.addColorStop(0, '#1d8ab0'); grad.addColorStop(1, '#0f5a78'); }
    else { grad.addColorStop(0, '#1e4a68'); grad.addColorStop(1, '#122f45'); }
    ctx.fillStyle = grad; roundRect(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.32)'; ctx.lineWidth = 1.5; ctx.stroke();
    const label = b.id === 'throw' ? (state.phase === 'sliding' ? 'SWEEP! (hold)' : 'THROW  ␣')
      : b.id === 'mode' ? (state.mode === 'ai' ? 'vs AI (T)' : '2P (T)')
      : b.id === 'replay' ? 'REPLAY (V)'
      : b.id === 'difficulty' ? `${state.difficulty.toUpperCase()} (D)`
      : SHOT_PRESETS[b.id].label;
    text(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.id === 'throw' ? 20 : 15, '#ffffff', 'center', 900);
  }
  text(ctx, 'WEIGHT', 380, 666, 11, '#8fb8cf', 'left', 800);
  text(ctx, state.power < 47 ? 'guard' : state.power < 68 ? 'draw' : state.power < 82 ? 'hit' : 'peel!', 548, 666, 11, '#ffe27a', 'right', 800);
  ctx.fillStyle = '#0d2c44'; roundRect(ctx, 380, 678, 168, 20, 9); ctx.fill();
  const grad = ctx.createLinearGradient(380, 0, 548, 0);
  grad.addColorStop(0, '#37c8a3'); grad.addColorStop(0.62, '#ffd34d'); grad.addColorStop(1, '#ff5a4d');
  ctx.save(); roundRect(ctx, 380, 678, 168, 20, 9); ctx.clip();
  ctx.fillStyle = grad; ctx.fillRect(380, 678, 168 * state.power / 100, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(380, 678, 168 * state.power / 100, 7);
  ctx.restore();
  text(ctx, `${Math.round(state.power)}`, 540, 689, 15, '#ffffff', 'right', 900);
  text(ctx, 'CURL (Q/E)', 562, 666, 11, '#8fb8cf', 'left', 800);
  text(ctx, state.curl < -0.05 ? 'in-turn' : state.curl > 0.05 ? 'out-turn' : 'straight', 722, 666, 11, '#b9d4e6', 'right', 700);
  ctx.fillStyle = '#0d2c44'; roundRect(ctx, 562, 678, 160, 20, 9); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(641, 678, 2, 20);
  const knob = ctx.createRadialGradient(639 + state.curl * 70, 684, 1, 642 + state.curl * 70, 688, 11);
  knob.addColorStop(0, '#d8fff4'); knob.addColorStop(1, '#2bb39a');
  ctx.fillStyle = knob; ctx.beginPath(); ctx.arc(642 + state.curl * 70, 688, 10, 0, 6.29); ctx.fill();
}

function drawBanner(ctx, state) {
  if (state.banner) {
    const pop = state.bannerPop ? Math.min(1, state.bannerPop) : 1;
    ctx.save(); ctx.translate(520, 330); ctx.scale(0.92 + pop * 0.08, 0.92 + pop * 0.08); ctx.translate(-520, -330);
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    const g = ctx.createLinearGradient(230, 255, 810, 405);
    g.addColorStop(0, 'rgba(8,44,68,0.94)'); g.addColorStop(1, 'rgba(4,24,40,0.94)');
    ctx.fillStyle = g; roundRect(ctx, 230, 255, 580, 150, 24); ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = '#7fe3cf'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.save(); ctx.shadowColor = 'rgba(127,227,207,0.8)'; ctx.shadowBlur = 18;
    text(ctx, state.banner.title, 520, 318, 46, '#ffffff', 'center', 900);
    ctx.restore();
    text(ctx, state.banner.sub, 520, 366, 19, '#b9d4e6', 'center', 700);
    ctx.restore();
  }
  if (state.showHelp) {
    ctx.fillStyle = 'rgba(4,24,40,0.94)'; roundRect(ctx, 270, 130, 740, 470, 24); ctx.fill();
    ctx.strokeStyle = '#7fe3cf'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, 'HOW TO PLAY', 640, 172, 32, '#ffffff', 'center', 900);
    const lines = [
      'Mouse / ← →  aim the line      Wheel / W S  weight',
      'Q / E  curl handle      1 2 3  draw · guard · take-out',
      'SPACE or THROW  deliver the stone',
      'Hold SPACE / mouse while it slides: SWEEP!',
      'Sweeping carries the stone farther and straightens curl;',
      'hold ← or → while sweeping to bend the line.',
      'The finish slows down in the house — watch it curl home.',
      'V  replay the last delivery      D  AI difficulty',
      '',
      'Closest stone to the button scores; every stone of that',
      'team beating the rival best adds a point (gold rings).',
      'The team that does not score takes the hammer next end.',
      'T mode · R restart · M mute · H help',
    ];
    lines.forEach((l, i) => text(ctx, l, 640, 214 + i * 29, 19, '#d9edf7', 'center', 600));
  }
}

function drawCallouts(ctx, state) {
  for (const c of state.callouts || []) {
    const a = Math.max(0, Math.min(1, c.life));
    ctx.save(); ctx.globalAlpha = a; ctx.translate(c.x, c.y - (1 - c.life) * 34);
    ctx.font = `900 ${c.size || 30}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(4,24,40,0.85)';
    ctx.strokeText(c.text, 0, 0); ctx.fillStyle = c.color || '#ffe27a'; ctx.fillText(c.text, 0, 0);
    ctx.restore();
  }
}

export function drawGame(ctx, state) {
  const t = state.time || 0;
  drawArena(ctx, t);
  ctx.save();
  if (state.shake > 0.2) ctx.translate(Math.sin(t * 90) * state.shake, Math.cos(t * 113) * state.shake * 0.7);
  drawSheet(ctx, t);
  drawTrails(ctx, state);
  const stones = state.phase === 'replay' && state.replayFrame ? state.replayFrame : state.stones;
  for (const s of stones) if (s !== state.active) drawStone(ctx, s);
  if (state.active && stones.includes(state.active)) drawStone(ctx, state.active);
  if (state.phase !== 'replay') { drawShotMarkers(ctx, state, t); drawAim(ctx, state, t); drawSweepers(ctx, state, t); }
  drawCallouts(ctx, state);
  ctx.restore();
  drawHouseCam(ctx, state);
  drawScoreboard(ctx, state);
  if (state.message) {
    ctx.font = `800 19px ${FONT}`;
    const w = ctx.measureText(state.message).width + 44;
    ctx.fillStyle = 'rgba(4,24,40,0.82)'; roundRect(ctx, 640 - w / 2, 112, w, 38, 19); ctx.fill();
    ctx.strokeStyle = 'rgba(127,227,207,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
    text(ctx, state.message, 640, 132, 19, '#ffffff', 'center', 800);
  }
  if (state.phase === 'aim' && state.hint && !state.showHelp) {
    ctx.font = `700 15px ${FONT}`;
    const label = `Skip's call: ${state.hint}`;
    const w = ctx.measureText(label).width + 36;
    ctx.fillStyle = 'rgba(255,248,220,0.92)'; roundRect(ctx, 640 - w / 2, 606, w, 30, 15); ctx.fill();
    text(ctx, label, 640, 622, 15, '#5a4300', 'center', 800);
  }
  if (state.slowmo && state.phase === 'sliding') {
    ctx.fillStyle = 'rgba(120,18,28,0.88)'; roundRect(ctx, 1086, 112, 158, 30, 15); ctx.fill();
    text(ctx, '◉ SLOW-MO FINISH', 1165, 128, 14, '#ffffff', 'center', 900);
  }
  if (state.phase === 'replay') {
    ctx.fillStyle = 'rgba(120,18,28,0.88)'; roundRect(ctx, 1096, 112, 148, 30, 15); ctx.fill();
    text(ctx, '▶ REPLAY', 1170, 128, 15, '#ffffff', 'center', 900);
  }
  drawControls(ctx, state);
  drawBanner(ctx, state);
}
