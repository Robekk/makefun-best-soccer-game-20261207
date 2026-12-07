// Harbor Lights Cup — shared constants: pitch geometry, teams, match rules.
// Every number the other modules need lives here, so tuning is one file.
export const VIEW_W = 1280;
export const VIEW_H = 720;

// The pitch rectangle inside the stands.
export const PITCH = { x: 96, y: 96, w: 1088, h: 528 };
export const GOAL_MOUTH = 150; // goal mouth height in pitch units
export const GOAL_DEPTH = 26; // how deep the net box sticks out
export const POST_R = 5;

export const MATCH_SECONDS = 90; // a full match lasts 90 real seconds
export const MATCH_MINUTES = 90; // clock shows 0' .. 90'

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Harbor Lanterns',
    short: 'HAR',
    shirt: '#0fb5a6',
    shirtDark: '#0a8a7d',
    shorts: '#f4f1e6',
    socks: '#0fb5a6',
    attackX: 1, // attacks to the right
  },
  away: {
    key: 'away',
    name: 'Ember Rovers',
    short: 'EMB',
    shirt: '#f4532a',
    shirtDark: '#c73a16',
    shorts: '#23232e',
    socks: '#f4532a',
    attackX: -1, // attacks to the left
  },
};

export const PLAYER_R = 13;
export const BALL_R = 8;

export const SPEEDS = {
  walk: 175,
  sprint: 268,
  ai: 168,
  gk: 205,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 26, // per second while sprinting
  recover: 15, // per second while not sprinting
  exhaustedAt: 12, // below this, no sprint until recovered past 30
};

/** Formation slots as fractions of the pitch, from the team's own goal. */
export const FORMATION = [
  // [x, y] — GK, DF, DF, MF, MF, FW
  [0.04, 0.5],
  [0.24, 0.26],
  [0.24, 0.74],
  [0.48, 0.3],
  [0.48, 0.7],
  [0.68, 0.5],
];

export const PLAYER_NAMES = {
  home: ['Marlowe', 'Kestrel', 'Dune', 'Sable', 'Wren', 'Finn'],
  away: ['Ashford', 'Bram', 'Cinder', 'Flint', 'Hale', 'Rowan'],
};

/** Kick power bands, in pitch units per second. */
export const KICK = {
  pass: 520,
  passMax: 640,
  shootMin: 620,
  shootMax: 980,
  dribble: 240,
};

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}
