// What a shop is filled with, for the Island Story: shelves and what is on them, a café's tables, lamps of woven cane, a
// dress in a window, washing machines, tyres, the frame of a window, the outdoor half of a cooler. Each is modelled once,
// in the parts of the tree shader (renderer.js), front to +z, and drawn near the visitor with the other wares of the
// streets (streetware.js); shops.js says where. Nothing here carries a name or a mark.

import { quad, brick, triangle } from './shapes.js';
import { turned, rod, lump, stack } from './refine.js';

const LEAF = 5, PETAL = 4, STONE = 10, TEAK = 12, GOLD = 13, WHITE = 16, DARK = 17, BRIGHT = 19, SKIN = 20, BAMBOO = 21,
      INK = 30, METAL = 31, LIT = 32, CLAY = 33, WOOD = 34, NAVY = 35, ORANGE = 36, GREY = 37, RED = 39, PINE = 41, MINT = 42;
const TAU = Math.PI * 2, draw = n => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };

/// The front, the top and one side of a box: all one sees of what stands on a shelf.
function pack(o, x0, x1, y0, y1, z0, z1, part, top = part) {
  quad(o, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], part);
  quad(o, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top);
  quad(o, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], part);
}
/// A metre of shelves against a wall, 2.2 m high; `fill(level, y, high)` puts what is on each.
function shelves(o, board, floors, fill) {
  for (const x of [-0.5, 0.47]) brick(o, x, x + 0.03, 0, 2.2, 0, 0.36, board);
  floors.forEach((y, i) => { brick(o, -0.5, 0.5, y - 0.035, y, 0, 0.36, board); fill(i, y, (floors[i + 1] ?? 2.2) - y - 0.06); });
}
/// Things of all widths side by side.
const mixed = (o, seed, parts, slim = 0.09, wide = 0.2) => (i, y, high) => {
  for (let x = -0.46, k = seed + i * 17; x < 0.4; k++) {
    const w = slim + draw(k) * (wide - slim), h = Math.min(high, 0.12 + draw(k + 0.5) * 0.26), deep = 0.2 + draw(k + 0.7) * 0.1;
    if (draw(k + 0.3) > 0.1) pack(o, x, Math.min(0.46, x + w), y, y + h, 0.05, 0.05 + deep, parts[Math.floor(draw(k + 0.9) * parts.length)]);
    x += w + 0.015;
  }
};
/// Leaves out of a box or a pot: `n` of them, arching out from (x, y, z), `high` metres tall.
function leaves(o, x, y, z, high, n, seed = 0, part = LEAF) {
  for (let k = 0; k < n; k++) {
    const a = seed + k * 2.4, c = Math.cos(a), s = Math.sin(a), out = high * (0.28 + 0.16 * (k % 3)), up = high * (1 - 0.17 * (k % 3)), w = high * 0.12;
    const p = (t, side) => { const r = out * t * (1 + 0.5 * t), h = up * Math.sin(Math.min(1, t * 1.05) * 1.75) / Math.sin(1.75 * 0.9) * 0.98, wide = w * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92)) * side; return [x + c * r - s * wide, y + h, z + s * r + c * wide]; };
    for (const [a0, a1] of [[0, 0.4], [0.4, 0.75]]) quad(o, p(a0, -1), p(a0, 1), p(a1, 1), p(a1, -1), part);
    triangle(o, p(0.75, -1), p(0.75, 1), p(1, 0), part);
  }
}
function frame(o, part) {
  for (const [a, b, c, d, deep] of [[-0.525, -0.47, -0.02, 1.03, 0.09], [0.47, 0.525, -0.02, 1.03, 0.09], [-0.015, 0.015, 0, 1, 0.07], [-0.47, 0.47, 0.97, 1.03, 0.09], [-0.47, 0.47, -0.02, 0.03, 0.09]]) brick(o, a, b, c, d, 0, deep, part);
  brick(o, -0.58, 0.58, -0.07, -0.02, 0, 0.18, STONE);
}
const chair = (o, x, z, way) => {                                 // bent cane, its back away from the table
  turned(o, x, z, [[0.2, 0.43], [0.215, 0.445], [0.205, 0.46], [0, 0.462]], BAMBOO, 10);
  for (const a of [0.7, 2.44, 3.84, 5.58]) { const c = Math.cos(a), s = Math.sin(a), back = c * way < 0; rod(o, [[x + c * 0.2, 0, z + s * 0.17, 0.014], [x + c * 0.17, 0.44, z + s * 0.15, 0.014], ...(back ? [[x + c * 0.23, 0.84, z + s * 0.12, 0.012]] : [])], WOOD, 5); }
  rod(o, [-1, -0.5, 0, 0.5, 1].map(t => [x - way * (0.2 + 0.05 * (1 - t * t)), 0.86 - 0.05 * t * t, z + t * 0.17, 0.014]), WOOD, 5);
  quad(o, [x - way * 0.2, 0.56, z - 0.12], [x - way * 0.2, 0.56, z + 0.12], [x - way * 0.215, 0.8, z + 0.12], [x - way * 0.215, 0.8, z - 0.12], BAMBOO);
};

export const STOCK = {
  rak(o) { shelves(o, WOOD, [0.12, 0.62, 1.12, 1.62], mixed(o, 3, [RED, GOLD, NAVY, MINT, WHITE, ORANGE, CLAY, PINE, BRIGHT])); },
  rak_obat(o) { shelves(o, WHITE, [0.12, 0.54, 0.96, 1.38, 1.8], mixed(o, 91, [WHITE, MINT, WHITE, NAVY, PINE, WHITE, RED], 0.06, 0.13)); },
  rak_kain(o) {                                                // folded cloth in piles
    shelves(o, WOOD, [0.12, 0.62, 1.12, 1.62], (i, y, high) => {
      for (let c = 0; c < 3; c++) for (let k = 0, n = 5 + Math.floor(draw(i * 7 + c) * 3); k < n && (k + 1) * 0.055 < high; k++) { const s = 0.012 * (draw(i * 31 + c * 7 + k) - 0.5); pack(o, -0.45 + c * 0.31 + s, -0.17 + c * 0.31 + s, y + k * 0.055, y + k * 0.055 + 0.05, 0.05, 0.33 + s, [BRIGHT, WHITE, CLAY, MINT, NAVY, GOLD, BAMBOO, RED][(i * 3 + c * 5 + k) % 8]); }
    });
  },
  rak_bar(o) {                                                 // two shelves above a bar: jars, cups, bottles, a plant
    for (const [i, y] of [[0, 1.52], [1, 2.0]]) {
      brick(o, -0.5, 0.5, y - 0.035, y, 0, 0.26, TEAK);
      for (let k = 0; k < 7; k++) {
        const x = -0.42 + k * 0.14, r = 0.035 + 0.02 * draw(k + i * 9), h = 0.12 + 0.18 * draw(k * 3 + i), part = [WHITE, PINE, CLAY, GOLD, BAMBOO, MINT, WHITE, GREY][(k * 5 + i * 3) % 8];
        turned(o, x, 0.13, k % 3 === 1 ? [[r, y], [r, y + h * 0.7], [r * 0.4, y + h * 0.9], [r * 0.4, y + h * 1.15], [0, y + h * 1.16]] : [[r, y], [r * 1.05, y + h * 0.6], [r * 0.9, y + h * 0.66], [0, y + h * 0.68]], part, 7);
      }
    }
    turned(o, 0.44, 0.14, [[0.05, 2.0], [0.065, 2.1], [0, 2.09]], CLAY, 7); leaves(o, 0.44, 2.08, 0.14, 0.22, 7);
  },
  meja_kafe(o) {                                               // a round table, two cane chairs, two cups
    turned(o, 0, 0, [[0.21, 0], [0.2, 0.025], [0.03, 0.05], [0.028, 0.7], [0.05, 0.715], [0.33, 0.72], [0.345, 0.735], [0.33, 0.75], [0, 0.752]], TEAK, 16);
    chair(o, -0.62, 0.02, 1); chair(o, 0.63, -0.05, -1);
    for (const [x, z] of [[-0.14, 0.08], [0.13, -0.06]]) { turned(o, x, z, [[0.07, 0.755], [0.075, 0.762], [0.03, 0.758]], WHITE, 9); turned(o, x, z, [[0.022, 0.758], [0.036, 0.8], [0.032, 0.8], [0, 0.79]], WHITE, 8); }
  },
  lampu(o) {                                                   // a lamp of woven cane: hung at the height it is put at, its cord a metre long
    turned(o, 0, 0, [[0.17, -0.36], [0.23, -0.27], [0.25, -0.18], [0.2, -0.08], [0.07, 0], [0.012, 0.02], [0.008, 0.95]], BAMBOO, 12);
    for (let k = 0; k < 4; k++) turned(o, 0, 0, [[0.17 + 0.027 * k * (k < 3 ? 1 : 0.86), -0.355 + k * 0.085], [0.182 + 0.027 * k * (k < 3 ? 1 : 0.86), -0.345 + k * 0.085], [0.17 + 0.027 * k * (k < 3 ? 1 : 0.86), -0.335 + k * 0.085]], WOOD, 12);
    lump(o, 0, -0.24, 0, 0.055, 0.065, 0.055, LIT, 4, 8);
  },
  gaun(o) {                                                    // a dress on its stand, for a window
    turned(o, 0, 0, [[0.14, 0], [0.13, 0.015], [0.014, 0.03], [0.014, 0.75]], WOOD, 9);
    const rows = [[0.27, 0.42], [0.255, 0.62], [0.19, 0.9], [0.135, 1.08], [0.15, 1.2], [0.175, 1.32], [0.165, 1.41], [0.06, 1.47]], N = 20;
    const at = (i, k) => { const [r, y] = rows[i], a = k / N * TAU, fold = i < 3 ? 1 + 0.14 * (1 - i / 3) * Math.sin(a * 6 + i * 0.4) : 1; return [Math.cos(a) * r * fold, y, Math.sin(a) * r * fold * (i > 3 ? 0.6 : 0.72)]; };
    for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < N; k++) quad(o, at(i, k + 1), at(i, k), at(i + 1, k), at(i + 1, k + 1), i === 3 ? WHITE : BRIGHT);
    turned(o, 0, 0, [[0.05, 1.45], [0.045, 1.53], [0.055, 1.545], [0, 1.56]], WOOD, 8);
  },
  mesin(o) {                                                   // a washing machine and a dryer on top
    for (const y of [0, 0.9]) {
      brick(o, -0.31, 0.31, y + 0.02, y + 0.87, -0.3, 0.29, WHITE); brick(o, -0.3, 0.3, y + 0.74, y + 0.85, 0.29, 0.3, GREY);
      for (const [r0, r1, z, part] of [[0.14, 0.2, 0.305, METAL], [0, 0.145, 0.302, INK]]) for (let k = 0; k < 16; k++) { const p = (r, a) => [Math.cos(a / 16 * TAU) * r, y + 0.42 + Math.sin(a / 16 * TAU) * r, z]; quad(o, p(r0, k), p(r1, k), p(r1, k + 1), p(r0, k + 1), part); }
      brick(o, -0.24, -0.16, y + 0.77, y + 0.82, 0.3, 0.315, INK); brick(o, 0.12, 0.25, y + 0.78, y + 0.81, 0.3, 0.31, NAVY);
    }
  },
  ban(o) {                                                     // tyres in two piles, one leaning
    for (const [x, n] of [[-0.36, 5], [0.32, 3]]) for (let k = 0; k < n; k++) { const y = k * 0.13; turned(o, x + 0.02 * (k % 2), 0, [[0.18, y + 0.065], [0.2, y + 0.005], [0.27, y], [0.305, y + 0.03], [0.305, y + 0.1], [0.27, y + 0.13], [0.2, y + 0.125], [0.18, y + 0.065]], DARK, 16); }
    brick(o, -0.7, 0.7, 0, 0.02, -0.33, 0.33, GREY);
  },
  alat(o) {                                                    // a board of tools and a red chest under it
    brick(o, -0.8, 0.8, 1.1, 2.1, 0, 0.03, WOOD);
    for (let k = 0; k < 11; k++) { const x = -0.7 + k * 0.14, y = 1.95 - (k % 3) * 0.12, l = 0.2 + 0.16 * draw(k + 4); rod(o, [[x, y, 0.05, 0.012], [x, y - l, 0.05, 0.01]], k % 2 ? METAL : RED, 5); turned(o, x, 0.05, [[0.022, y - 0.01], [0.03, y + 0.03], [0, y + 0.04]], METAL, 6); }
    brick(o, -0.55, 0.55, 0.06, 0.92, 0.08, 0.55, RED); for (let k = 0; k < 4; k++) { brick(o, -0.52, 0.52, 0.12 + k * 0.2, 0.29 + k * 0.2, 0.55, 0.565, RED); brick(o, -0.12, 0.12, 0.24 + k * 0.2, 0.26 + k * 0.2, 0.565, 0.59, METAL); }
    turned(o, 0.3, 0.3, [[0.09, 0.92], [0.09, 1.08], [0, 1.08]], PINE, 9);
  },
  kondensor(o) {                                               // a cooler's outdoor half on its bracket, its middle at the wall
    brick(o, -0.39, 0.39, 0, 0.54, 0.07, 0.35, WHITE); brick(o, -0.4, 0.4, 0.53, 0.555, 0.06, 0.36, GREY);
    const x0 = -0.1, y0 = 0.27, at = (r, k, z) => [x0 + Math.cos(k / 16 * TAU) * r, y0 + Math.sin(k / 16 * TAU) * r, z];
    for (let k = 0; k < 16; k++) { quad(o, at(0, k, 0.352), at(0.22, k, 0.352), at(0.22, k + 1, 0.352), at(0, k + 1, 0.352), INK); for (const r of [0.07, 0.14, 0.21]) quad(o, at(r, k, 0.36), at(r + 0.012, k, 0.36), at(r + 0.012, k + 1, 0.36), at(r, k + 1, 0.36), GREY); }
    for (const x of [-0.3, 0.3]) { brick(o, x - 0.02, x + 0.02, -0.04, 0, 0, 0.36, GREY); brick(o, x - 0.02, x + 0.02, -0.22, 0, 0, 0.03, GREY); }
    rod(o, [[0.34, 0.12, 0.2, 0.016], [0.45, 0.1, 0.12, 0.016], [0.46, -0.2, 0.03, 0.016], [0.46, -0.75, 0.03, 0.016]], WHITE, 5);
  },
  kusen(o) { frame(o, WHITE); },                               // the frame of a window a metre by a metre, stretched to fit; its middle at the wall, its foot at 0
  kusen_kayu(o) { frame(o, WOOD); },
  pagar(o) {                                                   // a metre of railing
    brick(o, -0.5, 0.5, 0.95, 1.0, -0.03, 0.03, DARK); brick(o, -0.5, 0.5, 0.1, 0.13, -0.015, 0.015, DARK);
    for (let k = 0; k < 5; k++) brick(o, -0.41 + k * 0.2, -0.39 + k * 0.2, 0.1, 0.96, -0.01, 0.01, DARK);
  },
  bak(o) {                                                     // a long planter, broad leaves and a few flowers
    brick(o, -0.7, 0.7, 0, 0.42, -0.19, 0.19, STONE); brick(o, -0.73, 0.73, 0.42, 0.47, -0.22, 0.22, STONE); brick(o, -0.66, 0.66, 0.42, 0.475, -0.15, 0.15, WOOD);
    [-0.48, -0.16, 0.16, 0.48].forEach((x, k) => leaves(o, x, 0.45, (k % 2 - 0.5) * 0.08, [0.6, 0.85, 0.7, 0.95][k], 9, k));
    for (let k = 0; k < 6; k++) lump(o, -0.5 + k * 0.2, 0.78 + 0.16 * draw(k + 2), 0.1 * Math.sin(k * 3), 0.035, 0.03, 0.035, PETAL, 3, 6);
  },
  bunga(o) {                                                   // a florist's steps: flowers in pails
    for (const [y, z] of [[0, 0.62], [0.3, 0.3], [0.6, 0]]) {
      if (y) brick(o, -0.75, 0.75, 0, y, z - 0.16, z + 0.16, WOOD);
      for (let k = 0; k < 4; k++) {
        const x = -0.55 + k * 0.37, i = k + Math.round(y * 10); turned(o, x, z, [[0.085, y], [0.115, y + 0.24], [0.105, y + 0.24], [0, y + 0.22]], [METAL, CLAY, GREY][i % 3], 9);
        leaves(o, x, y + 0.2, z, 0.3, 6, i); for (let f = 0; f < 6; f++) { const a = f * 1.05 + i, r = f ? 0.095 : 0; lump(o, x + Math.cos(a) * r, y + 0.44 + 0.05 * draw(f + i), z + Math.sin(a) * r, 0.045, 0.04, 0.045, [PETAL, GOLD, WHITE, RED, ORANGE, PETAL][(i + (f > 3)) % 6], 3, 6); }
      }
    }
  },
  etalase(o) {                                                 // a glass counter and what is under the glass
    brick(o, -0.5, 0.5, 0, 0.5, -0.25, 0.25, WOOD); brick(o, -0.5, 0.5, 0.98, 1.02, -0.26, 0.26, METAL); brick(o, -0.48, 0.48, 0.72, 0.735, -0.22, 0.22, GREY);
    for (const x of [-0.49, 0.49]) for (const z of [-0.24, 0.24]) brick(o, x - 0.012, x + 0.012, 0.5, 0.98, z - 0.012, z + 0.012, METAL);
    for (const y of [0.5, 0.735]) for (let k = 0; k < 6; k++) pack(o, -0.43 + k * 0.15, -0.32 + k * 0.15, y, y + 0.07 + 0.08 * draw(k + y), -0.05, 0.14, [WHITE, NAVY, RED, INK, GOLD, MINT, BRIGHT][(k * 3 + Math.round(y * 4)) % 7]);
  },
  saji(o) {                                                    // a warung's glass case: what was cooked this morning
    brick(o, -0.5, 0.5, 0, 0.86, -0.27, 0.27, TEAK); brick(o, -0.5, 0.5, 0.86, 0.89, -0.28, 0.28, WHITE); brick(o, -0.5, 0.5, 1.42, 1.45, -0.28, 0.28, DARK);
    for (const x of [-0.49, 0.49]) for (const z of [-0.26, 0.26]) brick(o, x - 0.01, x + 0.01, 0.89, 1.42, z - 0.01, z + 0.01, DARK);
    for (let k = 0; k < 6; k++) { const x = -0.33 + (k % 3) * 0.33, z = k < 3 ? 0.11 : -0.13; turned(o, x, z, [[0.08, 0.89], [0.13, 0.94], [0.125, 0.94], [0, 0.92]], WHITE, 11); for (let f = 0; f < 5; f++) lump(o, x + Math.cos(f * 1.3) * 0.06, 0.95, z + Math.sin(f * 1.3) * 0.05, 0.04, 0.025, 0.035, [CLAY, GOLD, PINE, RED, LEAF, ORANGE][k], 3, 6); }
  },
  kasir(o) {                                                   // a till on its counter
    brick(o, -0.6, 0.6, 0, 0.92, -0.28, 0.28, WHITE); brick(o, -0.63, 0.63, 0.92, 0.96, -0.31, 0.31, WOOD); stack(o, -0.2, 0, [[0.34, 0.96], [0.34, 1.04], [0.2, 1.08]], INK, 0.8);
    quad(o, [-0.36, 1.08, 0.02], [-0.04, 1.08, 0.02], [-0.04, 1.32, -0.06], [-0.36, 1.32, -0.06], NAVY); for (let k = 0; k < 3; k++) pack(o, 0.12 + k * 0.14, 0.22 + k * 0.14, 0.96, 1.08 + 0.04 * k, 0.04, 0.2, [RED, GOLD, MINT][k]);
  },
};
export const STOCK_SEEN = { rak: 62, rak_obat: 62, rak_kain: 62, rak_bar: 52, meja_kafe: 62, lampu: 58, gaun: 70, mesin: 62, ban: 55, alat: 50, kondensor: 74, kusen: 88, kusen_kayu: 88, pagar: 80, bak: 80, bunga: 70, etalase: 48, saji: 55, kasir: 50 };
/// Not in anybody's way: up on a wall, or inside a shop, behind its front.
export const INDOORS = ['lampu', 'gaun', 'alat', 'kondensor', 'kusen', 'kusen_kayu', 'pagar'];
