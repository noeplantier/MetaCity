// What stands in a street of the night, for the Island Story: cabinets of games, a machine with a claw and what it never quite
// catches, a table of air hockey, tubes of coloured light, paper lanterns on a cable, a cart that cooks till two, a curtain of
// beads, a ball of small mirrors. Each is modelled once, in the parts of the tree shader (renderer.js), front to +z, and drawn
// with the other things of the shops (stock.js); data/clubs.json says where. All made up: no maker, no mark, no known game.
//
// Two parts are of this file: TUBE takes the colour its own paint says (blue below 0.25, then violet, green, red), and BLUE,
// VIOLET, GREEN, ROSE are always theirs. They glow without a flicker: nothing in this street flashes.

import { quad, brick } from './shapes.js';
import { turned, rod, lump } from './refine.js';

const GOLD = 13, WHITE = 16, DARK = 17, BRIGHT = 19, INK = 30, METAL = 31, LIT = 32, CLAY = 33, WOOD = 34, NAVY = 35, ORANGE = 36, GREY = 37, RED = 39, PINE = 41, MINT = 42,
      TUBE = 43, BLUE = 44, VIOLET = 45, GREEN = 46, ROSE = 47;
const TAU = Math.PI * 2, draw = n => { const v = Math.sin(n * 12.9898 + 2.3) * 43758.5453; return v - Math.floor(v); };
/// The paint of a colour of light, for a thing made of TUBE (data/clubs.json writes these numbers).
export const PAINTS = { blue: 0.12, violet: 0.37, green: 0.62, red: 0.87 };

/// Where the claw hangs, and what it may pick, in the box of the machine: half its width inside, the floor, the rail.
export const CLAW = { half: 0.36, floor: 0.92, rail: 1.72, chute: [-0.27, 0.27] };

/// A soft toy sitting on (x, y, z), `s` metres high: a body, a head, two ears, two feet.
export function plush(o, x, y, z, s, part, turn = 0, belly = WHITE, fine = s > 0.25) {
  const c = Math.cos(turn), d = Math.sin(turn), at = (u, v, w) => [x + u * c + w * d, y + v, z - u * d + w * c], ball = (u, v, w, rx, ry, rz, p, n = 4, m = 7) => { if (fine === 2) [n, m] = [n + 4, m + 7]; const [a, b, e] = at(u * s, v * s, w * s); lump(o, a, b, e, rx * s, ry * s, rz * s, p, fine ? n : Math.min(n, 3), fine ? m : Math.min(m, 6)); };
  ball(0, 0.27, 0, 0.25, 0.27, 0.22, part); if (fine) ball(0, 0.25, 0.1, 0.17, 0.19, 0.15, belly, 3, 6); ball(0, 0.68, 0.02, 0.24, 0.22, 0.21, part);
  for (const e of [-1, 1]) { ball(e * 0.17, 0.88, 0, 0.09, 0.1, 0.05, part, 2, 5); if (fine) ball(e * 0.15, 0.07, 0.2, 0.09, 0.08, 0.13, part, 2, 5); ball(e * 0.085, 0.72, 0.2, 0.026, 0.032, 0.02, INK, 2, 4); }
}
const TOYS = [ORANGE, MINT, BRIGHT, GOLD, NAVY, RED, WHITE, PINE];
let heap = null;
/// The toys in the box of a machine with a claw: { x, z, s, y, turn, k } each, `k` which of the eight colours. The corner of the slide is free.
export function toys() {
  if (heap) return heap; heap = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = -0.32 + i * 0.213, z = -0.32 + j * 0.213, n = heap.length; if (x < -0.05 && z > 0.05) continue; heap.push({ x: x + 0.03 * (draw(n) - 0.5), z: z + 0.03 * (draw(n + 9) - 0.5), y: 0.9 + 0.035 * draw(n + 5), s: 0.2 + 0.05 * draw(n + 3), turn: (draw(n + 2) - 0.5) * 1.5 - 0.4, k: (n * 5 + 2) % 8 }); }
  return heap;
}

/// Two fingers and a hub, hung from a cord to the rail: `open`, 0 shut to 1 wide.
export function claw(o, y, open, part = METAL) {
  rod(o, [[0, y + 0.1, 0, 0.006], [0, y ? CLAW.rail : 0.24, 0, 0.006]], part, 5); turned(o, 0, 0, [[0.028, y], [0.045, y + 0.02], [0.045, y + 0.07], [0.02, y + 0.1], [0, y + 0.1]], part, 10);
  for (let k = 0; k < 3; k++) { const a = k / 3 * TAU, c = Math.cos(a), s = Math.sin(a), r = 0.045 + 0.075 * open; rod(o, [[c * 0.03, y + 0.02, s * 0.03, 0.008], [c * (r + 0.025), y - 0.05, s * (r + 0.025), 0.008], [c * r * 0.72, y - 0.12, s * r * 0.72, 0.006]], part, 5); }
}

export const NIGHTWARE = {
  dingdong(o) {                                                // a cabinet with its game: the screen is painted (signart.js, `game_…`)
    for (const e of [-1, 1]) { const x = e * 0.33; quad(o, [x, 0.02, -0.38], [x, 0.02, 0.3], [x, 0.86, 0.42], [x, 0.98, -0.38], INK); quad(o, [x, 0.02, 0.3], [x, 0.02, -0.38], [x, 0.98, -0.38], [x, 0.86, 0.42], INK); quad(o, [x, 0.9, -0.38], [x, 0.9, 0.4], [x, 1.5, 0.1], [x, 1.88, -0.38], INK); quad(o, [x, 0.9, 0.4], [x, 0.9, -0.38], [x, 1.88, -0.38], [x, 1.5, 0.1], INK);
      rod(o, [[x, 0.05, 0.31, 0.012], [x, 0.86, 0.425, 0.012], [x, 0.96, 0.3, 0.012], [x, 1.5, 0.11, 0.012], [x, 1.84, 0.16, 0.012]], TUBE, 5); }
    brick(o, -0.32, 0.32, 0.02, 0.86, -0.38, 0.28, NAVY); quad(o, [-0.32, 0.86, 0.4], [0.32, 0.86, 0.4], [0.32, 0.95, 0.1], [-0.32, 0.95, 0.1], GREY); brick(o, -0.32, 0.32, 0.95, 1.52, -0.38, 0.04, INK); brick(o, -0.32, 0.32, 1.52, 1.86, -0.38, 0.14, DARK);
    quad(o, [-0.29, 1.58, 0.146], [0.29, 1.58, 0.146], [0.29, 1.81, 0.146], [-0.29, 1.81, 0.146], TUBE);
    for (const x of [-0.17, 0.1]) { rod(o, [[x, 0.9, 0.28, 0.008], [x + 0.01, 0.99, 0.285, 0.008]], METAL, 5); lump(o, x + 0.01, 1.0, 0.285, 0.022, 0.022, 0.022, x < 0 ? RED : GOLD, 4, 8); for (let k = 0; k < 3; k++) turned(o, x + 0.07 + k * 0.035, 0.29 - k * 0.012, [[0.013, 0.885 + k * 0.004], [0.012, 0.905 + k * 0.004], [0, 0.907 + k * 0.004]], [MINT, GOLD, RED][k], 7); }
    brick(o, -0.1, 0.1, 0.4, 0.62, 0.32, 0.345, GREY); for (const x of [-0.045, 0.045]) brick(o, x - 0.012, x + 0.012, 0.52, 0.57, 0.345, 0.352, LIT);
  },
  capit(o) {                                                   // the machine with the claw, what is in it, the slide where a prize comes out
    const h = 0.46; brick(o, -h, h, 0, 0.86, -h, h, NAVY); brick(o, -h - 0.02, h + 0.02, 0.84, 0.9, -h - 0.02, h + 0.02, WHITE); brick(o, -h, h, 1.86, 2.08, -h, h, INK); brick(o, -h + 0.02, h - 0.02, 1.8, 1.86, -h + 0.02, h - 0.02, GREY, WHITE);
    for (const x of [-h, h]) for (const z of [-h, h]) { brick(o, x - 0.018, x + 0.018, 0.88, 1.88, z - 0.018, z + 0.018, WHITE); }
    for (const z of [h + 0.012, -h - 0.012]) for (const y of [0.93, 1.83]) rod(o, [[-h, y, z, 0.013], [h, y, z, 0.013]], TUBE, 6); for (const x of [h + 0.012, -h - 0.012]) for (const y of [0.93, 1.83]) rod(o, [[x, y, -h, 0.013], [x, y, h, 0.013]], TUBE, 6);
    quad(o, [-h + 0.03, 1.89, h + 0.004], [h - 0.03, 1.89, h + 0.004], [h - 0.03, 2.05, h + 0.004], [-h + 0.03, 2.05, h + 0.004], TUBE);
    brick(o, -h + 0.03, h - 0.03, 1.76, 1.8, -0.02, 0.02, METAL); brick(o, -h + 0.03, h - 0.03, 0.9, 0.93, -h + 0.03, h - 0.03, BRIGHT);
    for (const [a, b, c, d] of [[-0.42, -0.12, 0.115, 0.13], [-0.13, -0.115, 0.12, 0.42]]) brick(o, a, b, 0.9, 1.14, c, d, METAL);
    brick(o, -0.4, -0.12, 0.3, 0.56, h, h + 0.012, INK); brick(o, -0.42, -0.1, 0.27, 0.31, h, h + 0.05, METAL); brick(o, 0.0, 0.4, 0.68, 0.78, h, h + 0.16, GREY); rod(o, [[0.12, 0.78, h + 0.08, 0.009], [0.125, 0.87, h + 0.09, 0.009]], METAL, 5); lump(o, 0.125, 0.885, h + 0.09, 0.024, 0.024, 0.024, RED, 4, 8); turned(o, 0.29, h + 0.08, [[0.03, 0.78], [0.028, 0.8], [0, 0.803]], LIT, 10); brick(o, 0.12, 0.28, 0.42, 0.56, h, h + 0.015, METAL);
  },
  cakar(o) { claw(o, 1.55, 0.5); toys().forEach((t, n) => plush(o, t.x, t.y, t.z, t.s, TOYS[t.k], t.turn, n % 3 ? WHITE : GOLD)); },       // its claw at rest and what lies in it; put away while one plays, when both are drawn finer (haunts.js)
  hoki(o) {                                                    // air hockey: a white field, two goals, a light all round it
    brick(o, -1.1, 1.1, 0.52, 0.76, -0.58, 0.58, INK); brick(o, -1.02, 1.02, 0.76, 0.775, -0.5, 0.5, WHITE); for (const z of [-0.54, 0.54]) brick(o, -1.1, 1.1, 0.76, 0.83, z - 0.04, z + 0.04, NAVY); for (const x of [-1.06, 1.06]) for (const [a, b] of [[-0.5, -0.16], [0.16, 0.5]]) brick(o, x - 0.04, x + 0.04, 0.76, 0.83, a, b, NAVY);
    for (const z of [-0.59, 0.59]) rod(o, [[-1.1, 0.7, z, 0.014], [1.1, 0.7, z, 0.014]], TUBE, 5); for (const x of [-0.92, 0.92]) for (const z of [-0.42, 0.42]) brick(o, x - 0.06, x + 0.06, 0, 0.52, z - 0.06, z + 0.06, DARK);
    brick(o, -0.008, 0.008, 0.775, 0.778, -0.5, 0.5, RED); for (let k = 0; k < 20; k++) { const p = (r, a) => [Math.cos(a / 20 * TAU) * r, 0.7775, Math.sin(a / 20 * TAU) * r]; quad(o, p(0.17, k + 1), p(0.17, k), p(0.18, k), p(0.18, k + 1), NAVY); }
    for (const [x, z, c] of [[-0.8, 0.1, RED], [0.82, -0.08, MINT]]) turned(o, x, z, [[0.05, 0.777], [0.052, 0.8], [0.024, 0.808], [0.02, 0.85], [0, 0.855]], c, 12); turned(o, 0.2, 0.16, [[0.034, 0.777], [0.034, 0.784], [0, 0.785]], BRIGHT, 12);
    for (const z of [-0.6, 0.6]) rod(o, [[0, 0.7, z, 0.018], [0, 1.75, z, 0.018]], METAL, 6); brick(o, -0.05, 0.05, 1.6, 1.86, -0.62, 0.62, INK); for (const e of [-1, 1]) for (const z of [-0.3, 0.3]) { const q = [[e * 0.052, 1.67, z - e * 0.1], [e * 0.052, 1.67, z + e * -0.1 * -1], [e * 0.052, 1.8, z + e * 0.1], [e * 0.052, 1.8, z - e * 0.1]]; quad(o, q[1], q[0], q[3], q[2], z < 0 ? ROSE : BLUE); }
  },
  neon(o) {                                                    // a metre of tube on a wall, its middle at the height it is put at
    rod(o, [[-0.49, 0, 0.05, 0.016], [0.49, 0, 0.05, 0.016]], TUBE, 7); for (const x of [-0.5, 0.5]) { rod(o, [[x, 0, 0.05, 0.02], [x * 0.93, 0, 0.05, 0.02]], INK, 6); rod(o, [[x * 0.96, 0, 0, 0.007], [x * 0.96, 0, 0.05, 0.007]], METAL, 4); }
  },
  neon_tegak(o) {                                              // the same upright: its foot at the height it is put at
    rod(o, [[0, 0.01, 0.05, 0.016], [0, 0.99, 0.05, 0.016]], TUBE, 7); for (const y of [0, 0.95]) rod(o, [[0, y, 0.05, 0.02], [0, y + 0.05, 0.05, 0.02]], INK, 6);
  },
  lampion(o) {                                                 // two metres of cable with four paper lanterns on it, blue, violet, green, red
    rod(o, [[-1, 0, 0, 0.007], [1, 0, 0, 0.007]], INK, 4);
    [BLUE, ROSE, GREEN, VIOLET].forEach((c, k) => { const x = -0.75 + k * 0.5, y = -0.2 - 0.05 * (k % 2); rod(o, [[x, 0, 0, 0.004], [x, y + 0.13, 0, 0.004]], INK, 4); turned(o, x, 0, [[0.05, y - 0.13], [0.11, y - 0.09], [0.145, y], [0.11, y + 0.09], [0.05, y + 0.13]], c, 10); turned(o, x, 0, [[0.05, y - 0.15], [0.052, y - 0.128], [0, y - 0.13]], GOLD, 8); turned(o, x, 0, [[0.052, y + 0.128], [0.05, y + 0.15], [0, y + 0.152]], GOLD, 8); });
  },
  gerobak(o) {                                                 // a cart that cooks till two in the morning
    brick(o, -0.8, 0.8, 0.3, 0.9, -0.34, 0.34, RED); brick(o, -0.86, 0.86, 0.9, 0.94, -0.4, 0.4, METAL); quad(o, [-0.74, 0.44, 0.345], [0.74, 0.44, 0.345], [0.74, 0.8, 0.345], [-0.74, 0.8, 0.345], GOLD);
    for (const x of [-0.8, 0.8]) for (const z of [-0.36, 0.36]) brick(o, x - 0.018, x + 0.018, 0.94, 2.06, z - 0.018, z + 0.018, WHITE); brick(o, -0.98, 0.98, 2.06, 2.12, -0.5, 0.56, RED, WHITE); brick(o, -0.7, 0.7, 2.02, 2.05, 0.1, 0.16, LIT); rod(o, [[-0.96, 2.05, 0.57, 0.014], [0.96, 2.05, 0.57, 0.014]], TUBE, 5);
    for (const x of [-0.52, 0.52]) for (const z of [-0.3, 0.3]) { for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, b = (k + 1) / 14 * TAU, p = (r, t) => [x + Math.cos(t) * r, 0.24 + Math.sin(t) * r, z + 0.02]; quad(o, p(0.19, a), p(0.24, a), p(0.24, b), p(0.19, b), INK); quad(o, p(0.19, b), p(0.24, b), p(0.24, a), p(0.19, a), INK); } for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI; rod(o, [[x + Math.cos(a) * 0.2, 0.24 + Math.sin(a) * 0.2, z + 0.02, 0.006], [x - Math.cos(a) * 0.2, 0.24 - Math.sin(a) * 0.2, z + 0.02, 0.006]], METAL, 4); } }
    turned(o, -0.42, 0, [[0.12, 0.95], [0.25, 1.05], [0.245, 1.055], [0.12, 0.98], [0, 0.97]], INK, 14); lump(o, -0.42, 1.0, 0, 0.16, 0.03, 0.16, GOLD, 3, 10); rod(o, [[-0.3, 1.06, 0.1, 0.01], [-0.12, 1.14, 0.22, 0.012]], WOOD, 5);
    brick(o, 0.02, 0.72, 0.94, 0.97, -0.28, 0.2, WHITE); for (const [x, z] of [[0.04, -0.27], [0.7, -0.27], [0.04, 0.18], [0.7, 0.18]]) brick(o, x - 0.01, x + 0.01, 0.97, 1.34, z - 0.01, z + 0.01, METAL); brick(o, 0.02, 0.72, 1.34, 1.37, -0.28, 0.2, WHITE);
    for (let k = 0; k < 9; k++) { const x = 0.12 + (k % 3) * 0.24, z = -0.18 + Math.floor(k / 3) * 0.14; rod(o, [[x - 0.09, 0.99, z, 0.016], [x + 0.09, 0.99, z, 0.016]], [CLAY, ORANGE, CLAY][k % 3], 5); rod(o, [[x + 0.09, 0.99, z, 0.004], [x + 0.17, 0.995, z, 0.004]], WOOD, 4); }
    for (const [x, c] of [[-0.74, RED], [-0.67, PINE], [-0.6, DARK]]) turned(o, x, 0.3, [[0.026, 0.94], [0.028, 1.06], [0.01, 1.1], [0.01, 1.13], [0, 1.131]], c, 7);
  },
  manik(o) {                                                   // a metre of beads on strings, in a doorway: one goes through it
    rod(o, [[-0.5, 2.14, 0, 0.012], [0.5, 2.14, 0, 0.012]], WOOD, 5);
    for (let i = 0; i < 17; i++) { const x = -0.48 + i * 0.06; quad(o, [x - 0.002, 0.2, 0], [x + 0.002, 0.2, 0], [x + 0.002, 2.12, 0], [x - 0.002, 2.12, 0], GREY); quad(o, [x + 0.002, 0.2, 0], [x - 0.002, 0.2, 0], [x - 0.002, 2.12, 0], [x + 0.002, 2.12, 0], GREY); for (let k = 0; k < 8; k++) lump(o, x, 0.24 + k * 0.24 + 0.06 * ((i * 3 + k) % 3), 0, 0.012, 0.022, 0.012, [BRIGHT, MINT, GOLD, NAVY, RED][(i + k * 2) % 5], 2, 4); }
  },
  bola_cermin(o) {                                             // a ball of small mirrors, hung at the height it is put at; it does not turn
    rod(o, [[0, 0.22, 0, 0.006], [0, 0.95, 0, 0.006]], INK, 4); const n = 9, m = 16, r = 0.22, p = (i, k) => { const a = -Math.PI / 2 + i / n * Math.PI, b = k / m * TAU; return [Math.cos(a) * Math.cos(b) * r, Math.sin(a) * r, Math.cos(a) * Math.sin(b) * r]; };
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const mid = [0, 1, 2].map(j => (p(i, k)[j] + p(i + 1, k + 1)[j]) / 2), in_ = v => v.map((q, j) => mid[j] + (q - mid[j]) * 0.94), c = draw(i * 31 + k); quad(o, in_(p(i, k + 1)), in_(p(i, k)), in_(p(i + 1, k)), in_(p(i + 1, k + 1)), c < 0.1 ? BLUE : c < 0.19 ? ROSE : c < 0.27 ? VIOLET : c < 0.6 ? WHITE : METAL); }
  },
  hadiah(o) {                                                  // a wall of prizes, two metres of it: the small ones low, the big one nobody has won on top
    for (const x of [-1, 0.96]) brick(o, x, x + 0.04, 0, 2.2, 0, 0.4, INK); [0.1, 0.62, 1.12, 1.6].forEach((y, i) => { brick(o, -0.98, 0.98, y - 0.03, y, 0, 0.4, WHITE); rod(o, [[-0.96, y - 0.015, 0.405, 0.01], [0.96, y - 0.015, 0.405, 0.01]], TUBE, 5); if (i === 3) { plush(o, 0, y, 0.18, 0.56, GOLD, 0, WHITE); for (const x of [-0.62, 0.62]) plush(o, x, y, 0.18, 0.4, x < 0 ? NAVY : RED); return; } const n = [5, 6, 6][i], s = [0.42, 0.36, 0.31][i]; for (let k = 0; k < n; k++) plush(o, -0.84 + k * 1.68 / (n - 1), y, 0.18, s, TOYS[(k * 3 + i * 2) % 8], 0.3 * (draw(k + i * 9) - 0.5), k % 2 ? WHITE : BRIGHT, i < 1); });
  },
};
/// How far off each is drawn, metres.
export const NIGHT_SEEN = { dingdong: 52, capit: 50, cakar: 50, hoki: 52, neon: 70, neon_tegak: 70, lampion: 90, gerobak: 70, manik: 34, bola_cermin: 50, hadiah: 42 };
/// Over one's head, on a wall, or something one walks through.
export const NIGHT_ALOFT = ['cakar', 'neon', 'neon_tegak', 'lampion', 'manik', 'bola_cermin'];
