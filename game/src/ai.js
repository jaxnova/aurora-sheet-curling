// The yellow skip: reads the house and picks a draw, guard or take-out.
import { FRICTION, HACK, HOUSE, otherTeam } from './config.js';
import { distToButton } from './physics.js';

const speedForDistance = (d, extra = 0) => Math.sqrt(2 * FRICTION * Math.max(60, d)) + extra;
const speedToPower = (v) => Math.min(100, Math.max(5, (v - 170) / 3.1));
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

/** Returns { angle, power, curl, call } for the AI's delivery. */
export function chooseAiShot(state) {
  const me = state.turn, foe = otherTeam(me);
  const skill = { club: 1.5, pro: 1.0, champion: 0.62 }[state.difficulty] ?? 1;
  const inHouse = state.stones.filter((s) => distToButton(s) <= HOUSE.rings[0] + 17)
    .sort((a, b) => distToButton(a) - distToButton(b));
  const shot = inHouse[0];
  const stonesLeft = state.stonesPerTeam - state.thrown[me];
  let target, power, call;

  if (shot && shot.team === foe && distToButton(shot) < 120 && Math.random() < 0.78) {
    target = { x: shot.x, y: shot.y };                       // take-out the shot stone
    power = speedToPower(speedForDistance(shot.x - HACK.x, 95));
    call = 'Take-out!';
  } else if (shot && shot.team === me && stonesLeft > 1 && Math.random() < 0.55) {
    target = { x: HOUSE.x - 235, y: HOUSE.y + gauss() * 46 }; // guard the shot stone
    power = speedToPower(speedForDistance(target.x - HACK.x));
    call = 'Guard up.';
  } else {
    const side = Math.random() < 0.5 ? -1 : 1;               // draw around traffic
    target = { x: HOUSE.x + gauss() * 34, y: HOUSE.y + side * (18 + Math.random() * 42) };
    power = speedToPower(speedForDistance(target.x - HACK.x + 26));
    call = 'Draw to the house.';
  }
  const curl = (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.45);
  // Aim off for the expected curl, then add human error scaled by difficulty.
  const angle = Math.atan2(target.y - HACK.y, target.x - HACK.x)
    - curl * 0.055 + gauss() * 0.016 * skill;
  return { angle, power: power + gauss() * 3.4 * skill, curl, call };
}
