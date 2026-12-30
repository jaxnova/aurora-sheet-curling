// Aurora Sheet Curling — sheet geometry and tuning, in one place.
export const VIEW = { width: 1280, height: 720 };
export const SHEET = { left: 36, right: 1244, top: 104, bottom: 648 };
export const HACK = { x: 148, y: 376 };
export const HOUSE = { x: 1032, y: 376, rings: [152, 104, 58, 19] };
export const LINES = { hog: 356, tee: HOUSE.x, back: 1204, centerY: 376 };
export const STONE_R = 17;
export const FRICTION = 62;          // px/s^2 of ice deceleration
export const CURL_ACCEL = 24;        // px/s^2 of sideways bend at full handle
export const RESTITUTION = 0.93;     // stone-on-stone bounce
export const TEAMS = {
  red:    { name: 'RED',    main: '#d92b3a', dark: '#8f1420', light: '#ff7a72', handle: '#f4f6f8' },
  yellow: { name: 'YELLOW', main: '#f2b705', dark: '#a97600', light: '#ffe27a', handle: '#26313d' },
};
export const SHOT_PRESETS = {
  draw:    { label: 'DRAW',    power: 56, curl: 0.55 },
  guard:   { label: 'GUARD',   power: 43, curl: 0.35 },
  takeout: { label: 'TAKEOUT', power: 84, curl: 0.12 },
};
export const powerToSpeed = (power) => 170 + 3.1 * power;
export const otherTeam = (team) => (team === 'red' ? 'yellow' : 'red');
