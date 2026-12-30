// Island Story: two machines one really plays on. The claw: one drives it over the toys, lets it down, and it takes what it is
// over, better the nearer to the middle; nothing in it is rigged, and what slips was badly held. The cabinet: a light runs
// along a row and one presses when it is in the mark, a little faster each time. Both are reckoned here, without a screen;
// haunts.js puts one before them, takes the coin and shows it. No bet and no money to win: a soft toy, or a name on a list.

import { model } from './activities.js';
import { CLAW, claw, plush, toys } from './nightware.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = f => f * f * (3 - 2 * f);

// ------------------------------------------------------------------------------------------------ the claw

/// Seconds one has to place it; how fast it goes; how long each part of what follows takes.
export const TIME = 14, PACE = 0.3, TAKES = { drop: 1.1, grab: 0.45, lift: 1.2, carry: 1.3, let: 0.7 };
/// How far from the middle of a toy the claw still finds it, and how good a hold it wants.
export const REACHES = 0.105, HOLDS = 0.36, FIRM = 0.62;
const REST = 1.5;                                                       // how high it hangs while one places it

/// A go: the claw over the slide, one coin in.
export const coin = () => ({ phase: 'aim', t: 0, x: CLAW.chute[0], z: CLAW.chute[1], y: REST, open: 1, toy: null, won: null });
/// What it would take where it is: { toy, hold } the nearest of them and how well, 0 to 1; null over nothing.
export function under(c, all = toys()) { let best = null; for (const toy of all) { const d = Math.hypot(toy.x - c.x, toy.z - c.z); if (!best || d < best.d) best = { toy, d }; } return best && best.d < REACHES ? { toy: best.toy, hold: 1 - best.d / REACHES } : null; }
/// One lets it down.
export function lower(c) { if (c.phase === 'aim') { c.phase = 'drop'; c.t = 0; } }
/// `dt` seconds of it, the stick pushed `right` and `deep` (-1 to 1). Answers what happened: 'timeout', 'grab', 'miss', 'slip', 'won', 'lost' or null.
export function turn(c, dt, right = 0, deep = 0, all = toys()) {
  c.t += dt; const k = TAKES[c.phase] ? clamp(c.t / TAKES[c.phase], 0, 1) : 0, next = phase => { c.phase = phase; c.t = 0; };
  if (c.phase === 'aim') { c.x = clamp(c.x + right * PACE * dt, -CLAW.half + 0.03, CLAW.half - 0.03); c.z = clamp(c.z - deep * PACE * dt, -CLAW.half + 0.03, CLAW.half - 0.03); if (c.t > TIME) { lower(c); return 'timeout'; } return null; }
  if (c.phase === 'drop') { const got = under(c, all), low = CLAW.floor + (got ? got.toy.s * 0.92 + 0.02 : 0.14); c.y = REST + (low - REST) * soft(k); if (k >= 1) { c.got = got; next('grab'); } return null; }
  if (c.phase === 'grab') { c.open = 1 - (c.got ? 0.55 : 0.95) * k; if (k < 1) return null; c.toy = c.got && c.got.hold > HOLDS ? c.got.toy : null; c.slips = c.toy && c.got.hold < FIRM; next('lift'); return c.toy ? 'grab' : 'miss'; }
  if (c.phase === 'lift') { c.from ??= c.y; c.y = c.from + (REST - c.from) * soft(k); if (c.slips && k > 0.55) { c.slips = false; c.lost = { toy: c.toy, x: c.x, z: c.z, y: c.y, v: 0 }; c.toy = null; c.open = 0.6; return 'slip'; } if (k >= 1) { c.at = [c.x, c.z]; next('carry'); } return null; }
  if (c.phase === 'carry') { c.x = c.at[0] + (CLAW.chute[0] - c.at[0]) * soft(k); c.z = c.at[1] + (CLAW.chute[1] - c.at[1]) * soft(k); if (k >= 1) next('let'); return null; }
  if (c.phase === 'let') { c.open = Math.max(c.open, k); if (c.toy && !c.fell) c.fell = { toy: c.toy, x: c.x, z: c.z, y: c.y, v: 0 }; if (k < 1) return null; c.won = c.toy; c.phase = 'over'; c.t = 0; return c.won ? 'won' : 'lost'; }
  return null;
}
/// A toy let go: it falls until it lies.
export function falls(f, dt, floor = CLAW.floor) { if (!f || f.y <= floor) return; f.v += 9.8 * dt; f.y = Math.max(floor, f.y - f.v * dt); }

// ------------------------------------------------------------------------------------------------ the light

/// Who is on the list of the cabinets, and with how much.
export const TABLE = [['WAYAN', 620], ['MIA', 480], ['WAYAN', 410], ['KOMANG', 300]];
export const LIVES = 3, ROUNDS = 10;
/// Where the light is after `t` seconds of a round, 0 to 1 and back.
export const light = (t, round) => { const v = (t * (0.62 + 0.075 * round)) % 2; return v < 1 ? v : 2 - v; };
/// How wide the mark is in that round, half of it.
export const width = round => Math.max(0.045, 0.1 - 0.006 * round);
export const play = (dice = Math.random) => ({ round: 0, lives: LIVES, score: 0, t: 0, mark: 0.45 + 0.4 * dice(), row: 0 });
/// Pressed: { hit, points }. The game goes on with the next round until the lives or the rounds are over.
export function press(g, dice = Math.random) {
  const off = Math.abs(light(g.t, g.round) - g.mark), wide = width(g.round), hit = off <= wide, points = hit ? 20 + Math.round(40 * (1 - off / wide)) + g.row * 5 : 0;
  g.row = hit ? g.row + 1 : 0; g.score += points; if (!hit) g.lives--; g.round++; g.t = 0; g.over = !g.lives || g.round >= ROUNDS; const was = g.mark; do g.mark = 0.12 + 0.78 * dice(); while (Math.abs(g.mark - was) < 0.12 && dice() < 0.9); return { hit, points };
}
/// Where `score` comes on the list, from 0; its length when it does not.
export const place = score => TABLE.filter(([, n]) => n >= score).length;

// ------------------------------------------------------------------------------------------------ what is seen of it

const PAINT = { 4: [0.9, 0.5, 0.6], 13: [0.93, 0.72, 0.2], 16: [0.95, 0.94, 0.9], 19: [0.2, 0.58, 0.86], 30: [0.05, 0.05, 0.06], 31: [0.72, 0.74, 0.76], 35: [0.12, 0.25, 0.6], 36: [0.93, 0.46, 0.12], 39: [0.82, 0.16, 0.14], 41: [0.1, 0.42, 0.24], 42: [0.42, 0.78, 0.68] };
export const TOYS = ['boneka_0', 'boneka_1', 'boneka_2', 'boneka_3', 'boneka_4', 'boneka_5', 'boneka_6', 'boneka_7'];
/// A toy as it hangs: its head at the middle, a metre high (drawn as large as it is); the claw, open and shut.
export const ARCADE_PROPS = Object.fromEntries([
  ...TOYS.map((name, k) => [name, () => model(PAINT, o => plush(o, 0, 0, 0, 0.23, [36, 42, 19, 13, 35, 39, 16, 41][k], 0, k === 6 ? 13 : 16, 2))]),
  ...[0, 1, 2, 3].map(k => ['claw_' + k, () => model(PAINT, o => claw(o, 0, k / 3))]),
]);
