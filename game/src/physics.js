// Stone physics: ice friction, handle curl, sweeping, collisions, scoring.
import { CURL_ACCEL, FRICTION, HOUSE, LINES, RESTITUTION, SHEET, STONE_R } from './config.js';

let stoneSeed = 0;
export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: Math.random() * 6.28, trail: [], contact: false, delivered: false, seed: ++stoneSeed };
}
export const speedOf = (s) => Math.hypot(s.vx, s.vy);
export const isMoving = (s) => speedOf(s) > 0.5;

/** Advance one stone by dt. sweep = 0..1 brush pressure, steer = -1..1 sweep side. */
export function stepStone(s, dt, sweep = 0, steer = 0) {
  const speed = speedOf(s);
  if (speed < 0.5) { s.vx = 0; s.vy = 0; return; }
  const ux = s.vx / speed, uy = s.vy / speed;
  // Curl grows as the stone slows: a late, readable bend.
  const late = Math.min(1, Math.max(0.22, 1.25 - speed / 430));
  const bend = s.spin * CURL_ACCEL * late * (1 - 0.55 * sweep) + steer * sweep * 16;
  s.vx += -uy * bend * dt;
  s.vy += ux * bend * dt;
  const decel = FRICTION * (1 - 0.34 * sweep);
  const next = Math.max(0, speed - decel * dt);
  if (next < 7 && sweep === 0) { s.vx = 0; s.vy = 0; }
  else { const k = next / speed; s.vx *= k; s.vy *= k; }
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.angle += s.spin * dt * 1.6 + speed * dt * 0.004;
  s.trail.push({ x: s.x, y: s.y });
  if (s.trail.length > 90) s.trail.shift();
}

/** Equal-mass elastic collisions with a whisper of spin transfer. Returns hit strength. */
export function collideStones(stones) {
  let hardest = 0;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy), min = STONE_R * 2;
      if (dist === 0 || dist >= min) continue;
      const nx = dx / dist, ny = dy / dist, overlap = (min - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * (1 + RESTITUTION) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      b.spin += a.spin * 0.25; a.spin *= 0.7;
      a.contact = true; b.contact = true;
      hardest = Math.max(hardest, rel);
    }
  }
  return hardest;
}

export function stepWorld(stones, dt, active, sweep, steer) {
  let hit = 0;
  const sub = 4, h = dt / sub;
  for (let k = 0; k < sub; k++) {
    for (const s of stones) stepStone(s, h, s === active ? sweep : 0, s === active ? steer : 0);
    hit = Math.max(hit, collideStones(stones));
  }
  return hit;
}

/** Stones that leave play: past the back line, off the sheet, or a hog-line violation. */
export function removeDeadStones(stones) {
  const kept = [], removed = [];
  for (const s of stones) {
    const dead = s.x > LINES.back + 6 || s.y < SHEET.top + 4 || s.y > SHEET.bottom - 4 ||
      (s.delivered && !s.contact && s.x < LINES.hog && !isMoving(s));
    (dead ? removed : kept).push(s);
  }
  return { kept, removed };
}

export const distToButton = (s) => Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y);

/** Curling scoring: only the team with the shot stone scores, one per stone inside
 *  the house that beats the opponent's best. */
export function scoreEnd(stones) {
  const inHouse = stones.filter((s) => distToButton(s) <= HOUSE.rings[0] + STONE_R)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!inHouse.length) return { team: null, points: 0, shot: null };
  const winner = inHouse[0].team;
  const rivalBest = inHouse.find((s) => s.team !== winner);
  const limit = rivalBest ? distToButton(rivalBest) : Infinity;
  const points = inHouse.filter((s) => s.team === winner && distToButton(s) < limit).length;
  return { team: winner, points, shot: inHouse[0] };
}

/** Dotted aim line: simulate the throw (no collisions) so weight and curl read true. */
export function predictPath(angle, speed, spin) {
  const ghost = makeStone('red', 0, 0);
  ghost.x = 176; ghost.y = 376;
  ghost.vx = Math.cos(angle) * speed; ghost.vy = Math.sin(angle) * speed; ghost.spin = spin;
  const points = [];
  for (let i = 0; i < 420 && isMoving(ghost); i++) {
    stepStone(ghost, 1 / 60);
    if (i % 7 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (ghost.x > LINES.back || ghost.y < SHEET.top || ghost.y > SHEET.bottom) break;
  }
  points.push({ x: ghost.x, y: ghost.y, rest: true });
  return points;
}
