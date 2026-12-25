// What lies about along a Balinese street, for the Island Story: gas bottles and water jugs, a table with its plastic
// stools, petrol sold by the bottle, a fruit stand, a rail of clothes, a heap of sand before a house being built. Drawn
// here from nothing, in the parts of the tree shader (renderer.js), front to +z like the stalls of refine.js; where each
// goes is for disorder.js. The words on the boards are common ones (a stall, coffee, petrol, scooters to let), no brand.

import { quad, triangle, brick, unit } from './shapes.js';
import { stack, turned, rod, lump } from './refine.js';
import { STOCK, STOCK_SEEN, INDOORS } from './stock.js';

const LEAF = 5, PETAL = 4, STONE = 10, TEAK = 12, GOLD = 13, SHADE = 15, WHITE = 16, DARK = 17, BRIGHT = 19, BAMBOO = 21, FOOT = 22, SAND = 28,
      INK = 30, METAL = 31, CLAY = 33, WOOD = 34, NAVY = 35, ORANGE = 36, GREY = 37, RED = 39, PINE = 41, MINT = 42;
const TAU = Math.PI * 2;

/// Capitals as strokes on a grid of 4 by 6. The shops' signs are painted with them too (shops.js).
export const STROKES = {
  C: [[4, 5, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0, 3, 0, 4, 1]], D: [[0, 0, 0, 6, 2.6, 6, 4, 4.6, 4, 1.4, 2.6, 0, 0, 0]], F: [[0, 0, 0, 6, 4, 6], [0, 3, 3, 3]], H: [[0, 0, 0, 6], [4, 0, 4, 6], [0, 3, 4, 3]],
  J: [[4, 6, 4, 1, 3, 0, 1, 0, 0, 1]], L: [[0, 6, 0, 0, 4, 0]], V: [[0, 6, 2, 0, 4, 6]], X: [[0, 0, 4, 6], [0, 6, 4, 0]], Y: [[0, 6, 2, 3, 4, 6], [2, 3, 2, 0]], Z: [[0, 6, 4, 6, 0, 0, 4, 0]],
  A: [[0, 0, 2, 6, 4, 0], [0.8, 2, 3.2, 2]], B: [[0, 0, 0, 6, 3, 6, 4, 5, 4, 4, 3, 3, 0, 3], [3, 3, 4, 2, 4, 1, 3, 0, 0, 0]], E: [[4, 0, 0, 0, 0, 6, 4, 6], [0, 3, 3, 3]],
  G: [[4, 5, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0, 3, 0, 4, 1, 4, 3, 2.4, 3]], I: [[2, 0, 2, 6]], K: [[0, 0, 0, 6], [4, 6, 0, 2.6], [1.4, 3.7, 4, 0]], M: [[0, 0, 0, 6, 2, 2.6, 4, 6, 4, 0]],
  N: [[0, 0, 0, 6, 4, 0, 4, 6]], O: [[1, 0, 3, 0, 4, 1, 4, 5, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0]], P: [[0, 0, 0, 6, 3, 6, 4, 5, 4, 4, 3, 3, 0, 3]],
  R: [[0, 0, 0, 6, 3, 6, 4, 5, 4, 4, 3, 3, 0, 3], [2, 3, 4, 0]], S: [[4, 5, 3, 6, 1, 6, 0, 5, 0, 4, 1, 3, 3, 3, 4, 2, 4, 1, 3, 0, 1, 0, 0, 1]], T: [[0, 6, 4, 6], [2, 6, 2, 0]],
  U: [[0, 6, 0, 1, 1, 0, 3, 0, 4, 1, 4, 6]], W: [[0, 6, 1, 0, 2, 4, 3, 0, 4, 6]],
};
/// `word` painted across a board, `high` tall, its middle at `x` and its foot at `y`; `at(x, y)` is a point just off the board.
function letters(o, word, x, y, high, at, part) {
  const k = high / 6, step = 5.6 * k, half = 0.42 * k, from = x - (word.length * step - 1.6 * k) / 2;
  [...word].forEach((c, i) => (STROKES[c] || []).forEach(line => {
    for (let n = 0; n + 3 < line.length; n += 2) {
      const ax = from + i * step + line[n] * k, ay = y + line[n + 1] * k, bx = from + i * step + line[n + 2] * k, by = y + line[n + 3] * k, l = Math.hypot(bx - ax, by - ay) || 1;
      const dx = (bx - ax) / l * half, dy = (by - ay) / l * half;
      quad(o, at(ax - dx + dy, ay - dy - dx), at(bx + dx + dy, by + dy - dx), at(bx + dx - dy, by + dy + dx), at(ax - dx - dy, ay - dy + dx), part);
    }
  }));
}
/// A board that folds out into an A, written on both sides.
function board(o, lines, part, ink) {
  for (const s of [1, -1]) {
    const lean = y => s * (0.27 - y * 0.235), p = (x, y, d = 0) => [s * x, y, lean(y) + s * d];
    const face = (x0, x1, y0, y1, d, part_) => quad(o, p(x0, y0, d), p(x1, y0, d), p(x1, y1, d), p(x0, y1, d), part_);
    face(-0.36, 0.36, 0.14, 1.04, 0.004, part); face(-0.36, 0.36, 0.14, 1.04, -0.02, WOOD);
    for (const x of [-0.36, 0.36]) rod(o, [[s * x, 0, lean(0), 0.018], [s * x, 1.08, lean(1.08), 0.018]], WOOD, 5);
    face(-0.36, 0.36, 1.03, 1.07, 0.01, WOOD); face(-0.36, 0.36, 0.12, 0.16, 0.01, WOOD);
    for (const [word, y, high] of lines) letters(o, word, 0, y, high, (x, y_) => p(x, y_, 0.012), ink);
  }
}
/// A plastic stool, its legs a little splayed.
function stool(o, x, z, part = BRIGHT) {
  turned(o, x, z, [[0.125, 0.40], [0.142, 0.42], [0.142, 0.435], [0, 0.432]], part, 12);
  for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + 0.785, c = Math.cos(a), s = Math.sin(a); rod(o, [[x + c * 0.165, 0, z + s * 0.165, 0.021], [x + c * 0.115, 0.41, z + s * 0.115, 0.026]], part, 4); }
}
const bottle = (o, x, y, z, part, cap) => { turned(o, x, z, [[0.034, y], [0.038, y + 0.17], [0.014, y + 0.23], [0.014, y + 0.29], [0, y + 0.292]], part, 6); if (cap) turned(o, x, z, [[0.018, y + 0.275], [0.018, y + 0.305], [0, y + 0.307]], cap, 5); };
/// A pot and what grows in it.
function planted(o, x, z, r, high, clay, bloom) {
  turned(o, x, z, [[r * 0.7, 0], [r * 0.78, 0.02], [r, r * 1.3], [r * 1.12, r * 1.34], [r * 1.12, r * 1.5], [r * 0.95, r * 1.5], [0, r * 1.42]], clay, 11);
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4, out = (0.35 + (k % 4) * 0.24) * high * 0.62, up = r * 1.4 + high * (0.95 - (k % 4) * 0.16), c = Math.cos(a), s = Math.sin(a), w = 0.055 + 0.02 * (k % 3), foot = [x + c * 0.02, r * 1.4, z + s * 0.02], mid = [x + c * out * 0.55, up, z + s * out * 0.55], tip = [x + c * out, up - high * 0.22, z + s * out];
    triangle(o, foot, [mid[0] - s * w, mid[1], mid[2] + c * w], [mid[0] + s * w, mid[1], mid[2] - c * w], LEAF);
    triangle(o, tip, [mid[0] + s * w, mid[1], mid[2] - c * w], [mid[0] - s * w, mid[1], mid[2] + c * w], LEAF);
    if (bloom && k % 3 === 0) lump(o, mid[0], mid[1] + 0.03, mid[2], 0.045, 0.035, 0.045, PETAL, 3, 6);
  }
}

const WARES = {
  tabung(o) {                                                  // three squat gas bottles and two water jugs
    for (const [x, z] of [[-0.36, 0.02], [-0.1, -0.12], [-0.08, 0.17]]) {
      turned(o, x, z, [[0.1, 0], [0.1, 0.03], [0.075, 0.035]], MINT, 10);
      lump(o, x, 0.165, z, 0.132, 0.135, 0.132, MINT, 7, 12);
      turned(o, x, z, [[0.028, 0.29], [0.028, 0.35], [0, 0.352]], GOLD, 6);
      for (let k = 0; k < 3; k++) { const a = k * TAU / 3; brick(o, x + Math.cos(a) * 0.082 - 0.016, x + Math.cos(a) * 0.082 + 0.016, 0.27, 0.36, z + Math.sin(a) * 0.082 - 0.016, z + Math.sin(a) * 0.082 + 0.016, MINT); }
      turned(o, x, z, [[0.105, 0.35], [0.112, 0.365], [0.105, 0.38], [0.086, 0.365], [0.105, 0.35]], MINT, 12);
    }
    for (const [x, z] of [[0.22, -0.06], [0.42, 0.16]]) {
      turned(o, x, z, [[0.12, 0], [0.135, 0.03], [0.135, 0.14], [0.127, 0.155], [0.135, 0.17], [0.135, 0.33], [0.04, 0.42], [0.04, 0.46]], METAL, 12); turned(o, x, z, [[0.047, 0.455], [0.047, 0.49], [0, 0.492]], NAVY, 8);
    }
  },
  bangku(o) {                                                  // a table, what stands on it, and three stools
    brick(o, -0.44, 0.44, 0.66, 0.7, -0.3, 0.3, TEAK); brick(o, -0.4, 0.4, 0.58, 0.66, -0.26, 0.26, WOOD);
    for (const [x, z] of [[-0.38, -0.24], [0.38, -0.24], [0.38, 0.24], [-0.38, 0.24]]) brick(o, x - 0.022, x + 0.022, 0, 0.6, z - 0.022, z + 0.022, WOOD);
    bottle(o, -0.1, 0.7, -0.14, RED, GOLD); bottle(o, -0.01, 0.7, -0.17, INK, WHITE); brick(o, 0.1, 0.24, 0.7, 0.76, -0.2, -0.1, WHITE);
    turned(o, 0.17, 0.08, [[0.05, 0.7], [0.09, 0.735], [0.095, 0.74], [0, 0.725]], WHITE, 11); turned(o, -0.2, 0.1, [[0.028, 0.7], [0.035, 0.8], [0.03, 0.8], [0, 0.785]], GOLD, 8);
    for (const [x, z] of [[-0.72, 0.02], [0.72, -0.04], [0.06, 0.6]]) stool(o, x, z);
  },
  bensin(o) {                                                  // petrol by the litre, in bottles on a rack
    for (const x of [-0.46, 0.46]) for (const z of [-0.15, 0.15]) brick(o, x - 0.02, x + 0.02, 0, z < 0 ? 1.34 : 0.98, z - 0.02, z + 0.02, WOOD);
    for (const y of [0.24, 0.64]) { brick(o, -0.5, 0.5, y, y + 0.025, -0.17, 0.17, TEAK); brick(o, -0.5, 0.5, y + 0.12, y + 0.145, 0.15, 0.17, WOOD); for (let k = 0; k < 7; k++) bottle(o, -0.39 + k * 0.13, y + 0.025, (k % 2) * 0.07 - 0.03, k % 5 === 3 ? MINT : GOLD, k % 2 ? WHITE : RED); }
    brick(o, -0.48, 0.48, 1.04, 1.32, -0.13, -0.11, WHITE); letters(o, 'BENSIN', 0, 1.1, 0.16, (x, y) => [x, y, -0.1], RED);
    turned(o, 0.62, 0.05, [[0.1, 0], [0.11, 0.02], [0.11, 0.26], [0.03, 0.31], [0.03, 0.35], [0, 0.352]], WHITE, 10);
    turned(o, 0.62, 0.36, [[0.012, 0], [0.012, 0.02], [0.085, 0.16], [0.09, 0.165]], METAL, 9);
  },
  buah(o) {                                                    // fruit on a sloping table, coconuts below, bananas on a string
    const y = z => 0.86 - (z + 0.1) * 0.42;
    for (const x of [-0.92, 0.92]) { rod(o, [[x, 0, -0.42, 0.028], [x, 2.05, -0.42, 0.024]], BAMBOO, 6); rod(o, [[x, 0, 0.42, 0.028], [x, 1.86, 0.52, 0.022]], BAMBOO, 6); }
    for (let k = 0; k < 8; k++) { const x = -1.05 + k * 0.2625; quad(o, [x, 1.84, 0.66], [x + 0.2625, 1.84, 0.66], [x + 0.2625, 2.08, -0.56], [x, 2.08, -0.56], k % 2 ? WHITE : BRIGHT); }
    quad(o, [-0.96, y(0.44), 0.44], [0.96, y(0.44), 0.44], [0.96, y(-0.42), -0.42], [-0.96, y(-0.42), -0.42], TEAK); quad(o, [-0.96, 0.05, 0.43], [0.96, 0.05, 0.43], [0.96, y(0.44), 0.44], [-0.96, y(0.44), 0.44], BRIGHT);
    for (let c = 0; c < 6; c++) {
      const x0 = -0.8 + c * 0.32, kind = [GOLD, RED, MINT, CLAY, LEAF, ORANGE][c], r = [0.052, 0.036, 0.062, 0.045, 0.058, 0.04][c];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const z = -0.28 + j * 0.19 + (i % 2) * 0.05; lump(o, x0 - 0.095 + i * 0.095, y(z) + r * 0.8 + ((i + j) % 2) * r * 0.5, z, r, r * (c === 0 ? 1.35 : 0.95), r, kind, 3, 6); }
      if (c < 5) quad(o, [x0 + 0.16, y(0.44) + 0.05, 0.44], [x0 + 0.16, y(0.44), 0.44], [x0 + 0.16, y(-0.42), -0.42], [x0 + 0.16, y(-0.42) + 0.05, -0.42], WOOD);
    }
    rod(o, [[-0.92, 1.72, 0.3, 0.014], [0.92, 1.72, 0.3, 0.014]], BAMBOO, 5);
    for (const x of [-0.6, 0.05, 0.62]) for (let k = 0; k < 9; k++) { const a = k * 0.7, up = 1.62 - Math.floor(k / 5) * 0.11; rod(o, [[x + Math.cos(a) * 0.03, up, 0.3 + Math.sin(a) * 0.03, 0.012], [x + Math.cos(a) * 0.085, up - 0.07, 0.3 + Math.sin(a) * 0.085, 0.02], [x + Math.cos(a) * 0.07, up - 0.15, 0.3 + Math.sin(a) * 0.07, 0.008]], x < 0 ? LEAF : GOLD, 5); }
    for (let k = 0; k < 7; k++) lump(o, 1.2 + (k % 3) * 0.23 - (k > 4 ? -0.1 : 0), k > 4 ? 0.3 : 0.12, -0.12 + Math.floor((k % 5) / 3) * 0.24, 0.12, 0.13, 0.12, k % 3 ? MINT : 2, 4, 8);
  },
  gantungan(o) {                                               // a rail of shirts and sarongs, moved a little by the air
    for (const x of [-0.86, 0.86]) { rod(o, [[x, 0, -0.26, 0.022], [x, 1.62, 0, 0.02]], BAMBOO, 6); rod(o, [[x, 0, 0.26, 0.022], [x, 1.62, 0, 0.02]], BAMBOO, 6); }
    rod(o, [[-1.0, 1.58, 0, 0.022], [1.0, 1.58, 0, 0.022]], BAMBOO, 7);
    const parts = [BRIGHT, WHITE, NAVY, MINT, BRIGHT, GOLD, RED, WHITE, PINE, ORANGE, BRIGHT];
    parts.forEach((part, k) => {
      const x = -0.74 + k * 0.148, turn = 0.25 * Math.sin(k * 2.1), long = k % 4 === 1 ? 0.98 : 0.62, half = 0.2 + 0.03 * (k % 3), c = Math.sin(turn), s = Math.cos(turn), at = (u, y, d = 0) => [x + c * u + s * d, y, s * u - c * d];
      rod(o, [[x, 1.58, 0, 0.006], [x, 1.5, 0, 0.006]], METAL, 4);
      const rows = [[half * 0.45, 1.5], [half, 1.42], [half * 0.92, 1.42 - long * 0.5], [half * 1.02, 1.42 - long]];
      for (let i = 0; i < 3; i++) for (const d of [0.014, -0.014]) quad(o, at(-rows[i + 1][0], rows[i + 1][1], d), at(rows[i + 1][0], rows[i + 1][1], d), at(rows[i][0], rows[i][1], d), at(-rows[i][0], rows[i][1], d), part);
      if (k % 4 !== 1) for (const e of [-1, 1]) quad(o, at(e * half, 1.42), at(e * (half + 0.11), 1.26), at(e * (half + 0.03), 1.2), at(e * half * 0.96, 1.28), part);
    });
  },
  papan_kopi(o) { board(o, [['WARUNG', 0.76, 0.13], ['KOPI', 0.46, 0.2], ['ES', 0.23, 0.14]], PINE, WHITE); },
  pot(o) { planted(o, -0.36, 0, 0.17, 0.5, CLAY, false); planted(o, 0.06, 0.05, 0.14, 0.38, STONE, true); planted(o, 0.4, -0.02, 0.19, 0.62, CLAY, false); },
  sampah(o) {                                                  // a woven bin, two tied sacks, a little that missed
    turned(o, -0.22, 0, [[0.19, 0], [0.2, 0.02], [0.235, 0.5], [0.25, 0.52], [0.25, 0.55], [0.22, 0.54], [0.2, 0.42], [0, 0.4]], BAMBOO, 12);
    for (let k = 0; k < 5; k++) lump(o, -0.22 + Math.cos(k * 2.2) * 0.1, 0.46, Math.sin(k * 2.2) * 0.1, 0.085, 0.07, 0.085, [WHITE, LEAF, GREY, GOLD, MINT][k], 3, 6);
    for (const [x, z, r] of [[0.2, 0.06, 0.2], [0.42, -0.14, 0.17]]) { lump(o, x, r * 0.86, z, r, r * 0.92, r * 0.95, INK, 5, 9); turned(o, x, z, [[0.045, r * 1.66], [0.02, r * 1.78], [0.06, r * 2.05], [0, r * 2]], INK, 6); }
    brick(o, 0.02, 0.12, 0, 0.012, 0.3, 0.37, WHITE); brick(o, 0.55, 0.62, 0, 0.05, 0.2, 0.25, RED); triangle(o, [-0.5, 0.012, 0.22], [-0.38, 0.012, 0.3], [-0.46, 0.014, 0.36], LEAF);
  },
  proyek(o) {                                                  // before a house being built: sand, bricks, bamboo, a barrow, two cones
    const slope = [[1, 0], [0.86, 0.07], [0.62, 0.27], [0.38, 0.47], [0.17, 0.6], [0.01, 0.64]], heap = (i, k) => { const [r, y] = slope[i], a = k / 20 * TAU, w = 1 + 0.12 * Math.sin(a * 2 + 1) + 0.06 * Math.sin(a * 5), n = unit([Math.cos(a), i > 3 ? 2.6 : 1.15, Math.sin(a)]); return [-0.95 + Math.cos(a) * r * w, y * (1 + 0.05 * Math.sin(a * 3)), -0.05 + Math.sin(a) * r * 0.8 * w, ...n, SAND]; };
    for (let i = 0; i + 1 < slope.length; i++) for (let k = 0; k < 20; k++) o.push(...heap(i, k), ...heap(i + 1, k), ...heap(i + 1, k + 1), ...heap(i, k), ...heap(i + 1, k + 1), ...heap(i, k + 1));
    for (let y = 0; y < 6; y++) for (let k = 0; k < 4; k++) for (const z of [-0.34, -0.1]) if (y < 5 || k < 2) brick(o, 0.36 + k * 0.235 + (y % 2) * 0.03, 0.58 + k * 0.235 + (y % 2) * 0.03, y * 0.085, y * 0.085 + 0.075, z - 0.105, z + 0.105, CLAY);
    for (let k = 0; k < 5; k++) rod(o, [[0.2 + k * 0.02, 0.035 + (k > 2 ? 0.07 : 0), 0.36 + (k % 3) * 0.075, 0.034], [2.1 + (k % 2) * 0.2, 0.035 + (k > 2 ? 0.07 : 0), 0.3 + (k % 3) * 0.08, 0.026]], BAMBOO, 6);
    for (let k = 0; k < 3; k++) lump(o, 1.62, 0.09 + k * 0.13, -0.24 + (k % 2) * 0.04, 0.3, 0.08, 0.2, k === 1 ? GREY : WHITE, 4, 9);
    for (const [x, z] of [[-2.05, 0.42], [1.75, 0.66]]) { brick(o, x - 0.17, x + 0.17, 0, 0.025, z - 0.17, z + 0.17, INK); turned(o, x, z, [[0.13, 0.025], [0.095, 0.2]], ORANGE, 11); turned(o, x, z, [[0.095, 0.2], [0.07, 0.33]], WHITE, 11); turned(o, x, z, [[0.07, 0.33], [0.025, 0.52], [0, 0.525]], ORANGE, 11); }
    rod(o, [[-0.5, 0.44, 0.1, 0.018], [-1.06, 1.36, -0.02, 0.018]], WOOD, 5); quad(o, [-0.6, 0.36, 0.2], [-0.4, 0.4, 0.22], [-0.33, 0.2, 0.26], [-0.54, 0.16, 0.24], METAL);       // a spade left in the heap
  },
  umbul(o) {                                                   // a tall cloth on a bent bamboo, as put up for a feast
    const n = 9, pole = t => [Math.pow(t, 3.2) * 0.85, 4.7 * t - Math.pow(t, 5) * 0.35, 0];
    rod(o, Array.from({ length: n + 1 }, (_, k) => [...pole(k / n), 0.032 - 0.022 * k / n]), BAMBOO, 6);
    const cloth = t => { const p = pole(0.16 + 0.84 * t), w = 0.12 + 0.42 * Math.sin(Math.PI * (0.12 + 0.8 * t)), b = 0.05 * Math.sin(t * 9); return [[p[0] + 0.03, p[1], 0], [p[0] + w * 0.82, p[1] - 0.03, b], [p[0] + w, p[1] - 0.05, b * 1.2]]; };
    for (let k = 0; k < n; k++) { const a = cloth(k / n), b = cloth((k + 1) / n); quad(o, a[0], a[1], b[1], b[0], BRIGHT); quad(o, a[1], a[2], b[2], b[1], k % 2 ? WHITE : GOLD); }
  },
  bale(o) {                                                    // a bench of split bamboo
    for (const x of [-0.72, 0.72]) for (const z of [-0.2, 0.2]) rod(o, [[x, 0, z, 0.034], [x, 0.4, z, 0.032]], BAMBOO, 7);
    for (const z of [-0.2, 0.2]) rod(o, [[-0.86, 0.38, z, 0.028], [0.86, 0.38, z, 0.028]], BAMBOO, 6);
    for (let k = 0; k < 7; k++) rod(o, [[-0.88, 0.425, -0.24 + k * 0.08, 0.031], [0.88, 0.425, -0.24 + k * 0.08, 0.031]], BAMBOO, 5);
    for (const x of [-0.72, 0.72]) rod(o, [[x, 0.14, -0.2, 0.02], [x, 0.14, 0.2, 0.02]], BAMBOO, 5);
  },
  krat(o) {                                                    // a cool box and crates of empties
    brick(o, -0.52, 0.08, 0.05, 0.46, -0.2, 0.2, BRIGHT); brick(o, -0.54, 0.1, 0.46, 0.54, -0.22, 0.22, WHITE); brick(o, -0.3, -0.14, 0.54, 0.57, -0.03, 0.03, WHITE); for (const x of [-0.46, 0.02]) brick(o, x - 0.03, x + 0.03, 0, 0.05, -0.17, 0.17, INK);
    for (const [y, x, part] of [[0, 0.4, RED], [0.27, 0.42, NAVY]]) {
      for (const [x0, x1, z0, z1] of [[-0.22, 0.22, 0.13, 0.15], [-0.22, 0.22, -0.15, -0.13], [-0.22, -0.2, -0.15, 0.15], [0.2, 0.22, -0.15, 0.15]]) { brick(o, x + x0, x + x1, y, y + 0.1, z0, z1, part); brick(o, x + x0, x + x1, y + 0.17, y + 0.25, z0, z1, part); }
      brick(o, x - 0.2, x + 0.2, y, y + 0.02, -0.13, 0.13, part); if (y) for (let k = 0; k < 8; k++) bottle(o, x - 0.15 + (k % 4) * 0.1, y + 0.02, k < 4 ? -0.07 : 0.07, k % 3 ? PINE : GOLD, null);
    }
  },
  apron(o) { brick(o, -0.5, 0.5, -2, 1, -0.5, 0.5, FOOT); },    // the paving from a gate to the street: a unit box, as long and as deep as it takes
  parapet(o) {                                                 // one bay of the low wall of a bridge
    brick(o, -0.5, 0.5, -0.3, 0.1, -0.13, 0.13, SHADE); brick(o, -0.5, 0.5, 0.1, 0.52, -0.07, 0.07, WHITE); brick(o, -0.5, 0.5, 0.52, 0.62, -0.12, 0.12, STONE);
    stack(o, -0.5, 0, [[0.24, -0.3], [0.24, 0.66], [0.3, 0.68], [0.3, 0.74], [0.18, 0.8]], STONE);
  },
};

/// How far off each is drawn, metres (a phone sees four fifths of it): what is big shows from further.
export const SEEN = { proyek: 95, umbul: 150, buah: 85, gantungan: 80, parapet: 130, apron: 75, ...STOCK_SEEN };
export const REACH = 52;
/// Nothing to bump into: a cloth overhead, paving underfoot, what is behind a shop's front.
export const FLAT = new Set(['apron', ...INDOORS]);

let made = null;
/// Every shape by name, seven numbers a corner: position, normal, part.
export function wareShapes() {
  return made ||= Object.fromEntries(Object.entries({ ...WARES, ...STOCK }).map(([name, build]) => { const out = []; build(out); return [name, new Float32Array(out)]; }));
}
