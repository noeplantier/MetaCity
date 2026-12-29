// What stands in the beach clubs and the cantina, for the Island Story: wide beds in the sun, parasols of palm and of cloth, bags
// of beans round a low table, nets and glass floats hung up for the look of them, strings of bulbs, a bar made of a fishing boat,
// painted tables, cut paper across a courtyard, candles on steps. Each is modelled once, in the parts of the tree shader, front
// to +z, and drawn with the other things of the shops (stock.js); data/clubs.json says where. All of it is typical, none of it
// copied from a place, and nothing carries a name or a mark.

import { quad, brick, triangle } from './shapes.js';
import { turned, rod, lump, stack } from './refine.js';

const LEAF = 5, PETAL = 4, STONE = 10, TEAK = 12, GOLD = 13, STRAW = 14, WHITE = 16, DARK = 17, BRIGHT = 19, BAMBOO = 21,
      INK = 30, METAL = 31, LIT = 32, CLAY = 33, WOOD = 34, NAVY = 35, ORANGE = 36, GREY = 37, RED = 39, PINE = 41, MINT = 42;
const TAU = Math.PI * 2, draw = n => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
/// A face seen from both sides.
const leaf = (o, a, b, c, d, part, back = part) => { quad(o, a, b, c, d, part); quad(o, d, c, b, a, back); };
/// A cushion: thick in the middle, thin at its edge, `tip` leaning it back.
function cushion(o, x, y, z, w, h, d, part, tip = 0) {
  const n = 5, c = Math.cos(tip), s = Math.sin(tip), at = (i, j, k) => { const u = i / n * 2 - 1, v = j / n * 2 - 1, r = d / 2 * k * (1 - Math.abs(u) ** 4) ** 0.5 * (1 - Math.abs(v) ** 4) ** 0.5, px = u * w / 2 * (1 - 0.06 * v * v), py = v * h / 2 * (1 - 0.06 * u * u); return [x + px, y + py * c - r * s, z + py * s + r * c]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { quad(o, at(i, j, 1), at(i + 1, j, 1), at(i + 1, j + 1, 1), at(i, j + 1, 1), part); quad(o, at(i, j + 1, -1), at(i + 1, j + 1, -1), at(i + 1, j, -1), at(i, j, -1), part); }
}
/// A soft slab: a mattress from y0 to y1, its edges rounded.
function mattress(o, x0, x1, z0, z1, y0, y1, part) {
  const r = Math.min(0.05, (y1 - y0) / 2), ym = (y0 + y1) / 2;
  brick(o, x0 + r, x1 - r, y0, y1, z0 + r, z1 - r, part); for (const [a, b, c, d, n] of [[x0, z1, x1, z1, 1], [x1, z0, x0, z0, -1]]) { quad(o, [a + n * r, y1, b - n * r], [a + n * r, ym, b], [c - n * r, ym, d], [c - n * r, y1, d - n * r], part); quad(o, [a + n * r, ym, b], [a + n * r, y0, b - n * r], [c - n * r, y0, d - n * r], [c - n * r, ym, d], part); }
  for (const [a, b, c, d, n] of [[x1, z1, x1, z0, 1], [x0, z0, x0, z1, -1]]) { quad(o, [a - n * r, y1, b - n * r], [a, ym, b - n * r], [c, ym, d + n * r], [c - n * r, y1, d + n * r], part); quad(o, [a, ym, b - n * r], [a - n * r, y0, b - n * r], [c - n * r, y0, d + n * r], [c, ym, d + n * r], part); }
}
/// A glass with something cold in it, on (x, y, z).
const drink = (o, x, y, z, part) => { turned(o, x, z, [[0.03, y], [0.036, y + 0.1], [0.032, y + 0.1], [0, y + 0.09]], part, 8); rod(o, [[x, y + 0.05, z, 0.004], [x + 0.03, y + 0.16, z + 0.01, 0.004]], WHITE, 4); };
/// A hank of net hanging between the points of `top` ([x, y, z]) and those of `low`, in `n` by `m` meshes.
function netting(o, top, low, n, m, part, thick = 0.006) {
  const row = (line, t) => { const k = t * (line.length - 1), i = Math.min(line.length - 2, Math.floor(k)), f = k - i; return [0, 1, 2].map(j => line[i][j] * (1 - f) + line[i + 1][j] * f); };
  const at = (i, j) => { const a = row(top, i / n), b = row(low, i / n), t = j / m, wave = 0.05 * Math.sin(i * 1.7 + j * 0.9) * Math.sin(Math.PI * t); return [a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t, a[2] * (1 - t) + b[2] * t + wave]; };
  const line = (p, q) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], flat = Math.abs(d[1]) < Math.abs(d[0]), w = flat ? [0, thick, 0] : [thick, 0, 0]; leaf(o, [p[0] - w[0], p[1] - w[1], p[2]], [q[0] - w[0], q[1] - w[1], q[2]], [q[0] + w[0], q[1] + w[1], q[2]], [p[0] + w[0], p[1] + w[1], p[2]], part); };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { line(at(i, j), at(i + 1, j + 1)); if (j) line(at(i, j), at(i + 1, j - 1)); }
}
/// A round float of glass or a painted buoy.
const ball = (o, x, y, z, r, part) => { lump(o, x, y, z, r, r, r, part, 6, 10); rod(o, [[x, y + r, z, 0.008], [x, y + r + 0.06, z, 0.008]], WOOD, 4); };

/// A parasol: `n` ribs, `r` wide, the pole `y` high, its cloth (or palm) falling `drop`, a fringe round it.
function shade(o, r, y, drop, n, part, under, fringe, long, hem) {
  const at = (k, t, lift = 0) => { const a = k / n * TAU, w = r * t * (1 - 0.05 * (k % 2 ? 0 : 1)); return [Math.cos(a) * w, y - drop * t ** 1.25 + lift, Math.sin(a) * w]; };
  for (let k = 0; k < n; k++) {
    triangle(o, at(k + 1, 0.45), at(k, 0.45), [0, y + 0.02, 0], part); quad(o, at(k + 1, 1), at(k, 1), at(k, 0.45), at(k + 1, 0.45), part);
    triangle(o, at(k, 0.45, -0.03), at(k + 1, 0.45, -0.03), [0, y - 0.01, 0], under); quad(o, at(k, 1, -0.03), at(k + 1, 1, -0.03), at(k + 1, 0.45, -0.03), at(k, 0.45, -0.03), under);
    rod(o, [[0, y - 0.12, 0, 0.01], [...at(k, 0.97, -0.04), 0.008]], hem, 4);
    if (fringe) { const m = 5; for (let i = 0; i < m; i++) { const a = at(k + i / m, 1), b = at(k + (i + 0.86) / m, 1), l = long * (0.75 + 0.5 * draw(k * 3 + i)); leaf(o, [a[0], a[1] - l, a[2]], [b[0], b[1] - l * 0.9, b[2]], b, a, fringe); } }
  }
}

export const CLUBWARE = {
  daybed(o) {                                                  // two metres by a metre sixty of teak and white cotton, four cushions, a tray
    brick(o, -0.82, 0.82, 0.12, 0.24, -1.0, 1.0, TEAK); for (const x of [-0.72, 0.72]) for (const z of [-0.88, 0.88]) brick(o, x - 0.05, x + 0.05, 0, 0.12, z - 0.05, z + 0.05, TEAK);
    mattress(o, -0.79, 0.79, -0.96, 0.96, 0.24, 0.42, WHITE); brick(o, -0.82, 0.82, 0.24, 0.72, -1.02, -0.97, TEAK);
    for (const x of [-0.42, 0.4]) { cushion(o, x, 0.63, -0.79, 0.62, 0.42, 0.2, WHITE, -0.32); cushion(o, x + 0.05, 0.57, -0.61, 0.42, 0.3, 0.16, BRIGHT, -0.55); }
    quad(o, [-0.79, 0.426, 0.94], [0.79, 0.426, 0.94], [0.79, 0.426, 0.5], [-0.79, 0.426, 0.5], BRIGHT); quad(o, [-0.79, 0.2, 0.972], [0.79, 0.2, 0.972], [0.79, 0.426, 0.94], [-0.79, 0.426, 0.94], BRIGHT);
    brick(o, 0.12, 0.52, 0.427, 0.445, -0.12, 0.18, TEAK); drink(o, 0.24, 0.445, 0.02, ORANGE); drink(o, 0.4, 0.445, 0.08, MINT);
  },
  payung(o) {                                                  // a parasol of white cloth, scalloped
    turned(o, 0, 0, [[0.3, 0], [0.3, 0.05], [0.05, 0.09], [0.028, 0.12], [0.028, 2.62], [0.05, 2.66], [0, 2.74]], WHITE, 10); shade(o, 1.55, 2.6, 0.42, 8, WHITE, WHITE, WHITE, 0.2, WOOD);
  },
  payung_alang(o) {                                            // one thatched with palm, on a crooked post
    rod(o, [[0, 0, 0, 0.07], [0.03, 0.9, 0.01, 0.06], [-0.02, 1.7, 0, 0.055], [0, 2.5, 0, 0.05]], WOOD, 8); shade(o, 1.5, 2.5, 0.72, 12, STRAW, WOOD, STRAW, 0.24, BAMBOO); lump(o, 0, 2.52, 0, 0.14, 0.12, 0.14, STRAW, 4, 9);
  },
  kantong(o) {                                                 // two bags of beans on a mat, a low table between them
    quad(o, [-1.15, 0.012, 0.75], [1.15, 0.012, 0.75], [1.15, 0.012, -0.75], [-1.15, 0.012, -0.75], BAMBOO);
    for (const [x, part] of [[-0.66, BRIGHT], [0.66, WHITE]]) { lump(o, x, 0.17, 0.05, 0.43, 0.19, 0.46, part, 6, 14); lump(o, x, 0.42, -0.22, 0.36, 0.34, 0.24, part, 6, 12); }
    turned(o, 0, 0.12, [[0.2, 0], [0.17, 0.03], [0.15, 0.24], [0.25, 0.26], [0.25, 0.3], [0, 0.302]], WOOD, 12); drink(o, -0.08, 0.302, 0.16, RED); drink(o, 0.1, 0.302, 0.06, GOLD);
  },
  jaring(o) {                                                  // three metres of fishing net thrown over a beam, floats caught in it
    netting(o, [[-1.5, 0, 0.02], [0, 0.02, 0.05], [1.5, 0, 0.02]], [[-1.3, -1.25, 0.16], [-0.5, -1.7, 0.2], [0.3, -1.3, 0.14], [1.0, -1.85, 0.2], [1.45, -1.2, 0.12]], 18, 11, BAMBOO);
    rod(o, [[-1.5, 0.01, 0.02, 0.014], [0, 0.03, 0.05, 0.014], [1.5, 0.01, 0.02, 0.014]], BAMBOO, 5); for (const [x, y, r, part] of [[-0.95, -0.7, 0.1, MINT], [-0.4, -1.45, 0.13, NAVY], [0.35, -0.95, 0.09, ORANGE], [0.95, -1.5, 0.12, MINT], [1.2, -0.6, 0.08, RED]]) ball(o, x, y, 0.2, r, part);
  },
  pelampung(o) {                                               // a cluster of glass floats on a rope: hung at the height it is put at
    rod(o, [[0, 0.5, 0, 0.012], [0.01, 0, 0, 0.012], [-0.01, -1.1, 0, 0.012]], WOOD, 5); for (const [x, y, z, r, part] of [[0.08, -0.12, 0.05, 0.11, MINT], [-0.11, -0.28, 0.03, 0.13, NAVY], [0.09, -0.46, -0.05, 0.12, PINE], [-0.08, -0.62, 0.05, 0.1, WHITE], [0.06, -0.8, 0.03, 0.13, MINT], [-0.04, -1.02, -0.02, 0.09, ORANGE]]) { lump(o, x, y, z, r, r, r, part, 6, 10); for (const a of [0, 1.57]) { const c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < 8; k++) { const p = b => [x + Math.cos(b) * r * 1.03 * c, y + Math.sin(b) * r * 1.03, z + Math.cos(b) * r * 1.03 * s], q = p(k / 8 * TAU), t = p((k + 1) / 8 * TAU); rod(o, [[...q, 0.006], [...t, 0.006]], BAMBOO, 3); } } }
  },
  untai(o) {                                                   // two metres of cable with five bulbs on it, straight: the line sags as they are hung
    rod(o, [[-1, 0, 0, 0.005], [1, 0, 0, 0.005]], INK, 4); for (let k = 0; k < 5; k++) { const x = -0.8 + k * 0.4; rod(o, [[x, 0, 0, 0.009], [x, -0.055, 0, 0.011]], INK, 5); lump(o, x, -0.09, 0, 0.026, 0.034, 0.026, LIT, 4, 7); }
  },
  perahu_bar(o) {                                              // the side of a jukung sawn in half for a counter: five metres, one serves behind it
    const N = 14, at = (t, v, side = 1) => { const x = -2.6 + 5.2 * t, bow = Math.abs(t * 2 - 1) ** 3.2, z = 0.46 - 0.2 * bow - (1 - v) ** 2 * 0.3; return [x, v * (1.02 + 0.3 * bow), side > 0 ? z : z - 0.05]; };
    const bands = [[0, 0.34, WHITE], [0.34, 0.62, NAVY], [0.62, 0.7, RED], [0.7, 0.92, WHITE], [0.92, 1, ORANGE]];
    for (let i = 0; i < N; i++) for (const [a, b, part] of bands) { const p = i / N, q = (i + 1) / N; quad(o, at(p, a), at(q, a), at(q, b), at(p, b), part); quad(o, at(p, b, -1), at(q, b, -1), at(q, a, -1), at(p, a, -1), WOOD); }
    brick(o, -2.35, 2.35, 1.02, 1.08, -0.1, 0.56, TEAK); for (const x of [-2.2, -0.75, 0.75, 2.2]) brick(o, x - 0.05, x + 0.05, 0, 1.02, -0.04, 0.06, WOOD);
    for (const e of [-1, 1]) { const x = e * 2.52; rod(o, [[x, 1.2, 0.2, 0.05], [x + e * 0.3, 1.62, 0.16, 0.035], [x + e * 0.34, 1.86, 0.14, 0.02]], WHITE, 7); turned(o, x * 0.985, 0.33, [[0.05, 1.12], [0.05, 1.13], [0, 1.131]], INK, 9); }
    for (const [x, part] of [[-1.7, ORANGE], [-0.6, MINT], [0.5, RED], [1.5, GOLD]]) drink(o, x, 1.08, 0.36, part); turned(o, 1.05, 0.12, [[0.08, 1.08], [0.11, 1.2], [0.1, 1.2], [0, 1.18]], BAMBOO, 10); for (let k = 0; k < 5; k++) lump(o, 1.05 + 0.05 * Math.cos(k * 1.3), 1.21, 0.12 + 0.05 * Math.sin(k * 1.3), 0.034, 0.03, 0.034, k % 2 ? GOLD : PINE, 4, 7);
  },
  bar_putih(o) {                                               // two metres of a white bar: rounded slats, a stone top, a rail for the feet; set side by side
    for (let k = 0; k < 14; k++) turned(o, -0.93 + k * 0.143, 0.24, [[0.071, 0.04], [0.071, 1.02]], WHITE, 7); brick(o, -1, 1, 0, 1.02, -0.12, 0.23, WHITE); brick(o, -1, 1, 1.02, 1.08, -0.2, 0.46, STONE); rod(o, [[-1, 0.18, 0.42, 0.018], [1, 0.18, 0.42, 0.018]], GOLD, 6);
    drink(o, -0.5, 1.08, 0.26, MINT); drink(o, 0.46, 1.08, 0.3, ORANGE);
  },
  bar_ubin(o) {                                                // two metres of a bar in painted tiles
    brick(o, -1, 1, 0, 1.02, -0.2, 0.22, WHITE); for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) { const x = -1 + i * 0.2, y = 0.02 + j * 0.2, part = [GOLD, MINT, WHITE, ORANGE, MINT][(i + j * 2) % 5]; quad(o, [x + 0.006, y + 0.006, 0.226], [x + 0.194, y + 0.006, 0.226], [x + 0.194, y + 0.194, 0.226], [x + 0.006, y + 0.194, 0.226], part); quad(o, [x + 0.1, y + 0.03, 0.229], [x + 0.17, y + 0.1, 0.229], [x + 0.1, y + 0.17, 0.229], [x + 0.03, y + 0.1, 0.229], part === WHITE ? NAVY : WHITE); }
    brick(o, -1, 1, 1.02, 1.08, -0.26, 0.36, RED); drink(o, -0.4, 1.08, 0.2, GOLD); drink(o, 0.6, 1.08, 0.18, PINE);
  },
  meja_warna(o) {                                              // a painted table for four, its chairs each of another colour
    brick(o, -0.95, 0.95, 0.7, 0.745, -0.4, 0.4, BRIGHT); for (const x of [-0.82, 0.82]) for (const z of [-0.3, 0.3]) brick(o, x - 0.03, x + 0.03, 0, 0.7, z - 0.03, z + 0.03, WHITE);
    [[-0.48, 0.68, GOLD], [0.48, 0.68, MINT], [-0.48, -0.68, ORANGE], [0.48, -0.68, RED]].forEach(([x, z, part]) => { const e = Math.sign(z); brick(o, x - 0.2, x + 0.2, 0.42, 0.455, z - 0.2, z + 0.2, BAMBOO); for (const a of [-0.18, 0.18]) { brick(o, x + a - 0.018, x + a + 0.018, 0, 0.42, z - e * 0.18 - 0.018, z - e * 0.18 + 0.018, part); brick(o, x + a - 0.018, x + a + 0.018, 0, 0.92, z + e * 0.18 - 0.018, z + e * 0.18 + 0.018, part); } for (const y of [0.6, 0.74, 0.86]) brick(o, x - 0.18, x + 0.18, y, y + 0.06, z + e * 0.17, z + e * 0.19, part); });
    turned(o, 0, 0, [[0.06, 0.745], [0.07, 0.85], [0.05, 0.86], [0, 0.85]], CLAY, 9); for (let k = 0; k < 7; k++) lump(o, 0.07 * Math.cos(k * 0.9), 0.92 + 0.03 * (k % 2), 0.07 * Math.sin(k * 0.9), 0.04, 0.035, 0.04, k % 2 ? ORANGE : PETAL, 3, 6);
    for (const [x, z, part] of [[-0.5, 0.2, ORANGE], [0.45, 0.18, GOLD], [0.5, -0.2, RED], [-0.46, -0.18, MINT]]) drink(o, x, 0.745, z, part); for (const [x, z] of [[-0.28, 0.06], [0.24, -0.04]]) { turned(o, x, z, [[0.1, 0.748], [0.13, 0.765], [0, 0.756]], CLAY, 11); for (let k = 0; k < 4; k++) lump(o, x + 0.05 * Math.cos(k * 1.6), 0.778, z + 0.05 * Math.sin(k * 1.6), 0.038, 0.022, 0.03, [GOLD, PINE, RED, GOLD][k], 3, 6); }
  },
  kertas(o) {                                                  // two metres of cut paper on a string: eight little flags with holes in them
    rod(o, [[-1, 0, 0, 0.004], [1, 0, 0, 0.004]], WHITE, 3); const D = [RED, GOLD, MINT, ORANGE, WHITE, PETAL, NAVY, PINE];
    for (let k = 0; k < 8; k++) { const x0 = -0.985 + k * 0.25, w = 0.22, y1 = -0.004, y0 = -0.3, part = D[k], sway = 0.03 * Math.sin(k * 2.1), cell = (i0, i1, j0, j1) => { const p = (i, j) => [x0 + w * i / 7, y1 + (y0 - y1) * j / 7, sway * j / 7]; leaf(o, p(i0, j1), p(i1, j1), p(i1, j0), p(i0, j0), part); };
      cell(0, 7, 0, 1); cell(0, 1, 1, 6); cell(6, 7, 1, 6); cell(3, 4, 1, 6); cell(1, 3, 3, 4); cell(4, 6, 3, 4); for (let i = 0; i < 7; i++) { const p = (a, b) => [x0 + w * a / 7, y1 + (y0 - y1) * b / 7, sway * b / 7]; if (i % 2 === 0) { triangle(o, p(i, 6), p(i + 1, 6), p(i + 0.5, 7.3), part); triangle(o, p(i + 0.5, 7.3), p(i + 1, 6), p(i, 6), part); } } cell(0, 7, 5.4, 6); }
  },
  kaktus(o) {                                                  // three cactuses in painted pots
    [[-0.42, 0.1, 1.25, MINT], [0.1, -0.12, 1.75, RED], [0.56, 0.12, 0.6, GOLD]].forEach(([x, z, high, pot], i) => {
      turned(o, x, z, [[0.13, 0], [0.19, 0.3], [0.2, 0.34], [0.17, 0.34], [0, 0.31]], pot, 12); turned(o, x, z, [[0.196, 0.18], [0.186, 0.24]], WHITE, 12); if (i === 2) { lump(o, x, 0.46, z, 0.17, 0.17, 0.17, PINE, 6, 12); lump(o, x, 0.63, z, 0.05, 0.03, 0.05, PETAL, 3, 7); return; }
      const arm = (pts, r) => rod(o, pts.map(([a, b, c], k) => [a, b, c, r * (k === pts.length - 1 ? 0.5 : 1)]), PINE, 9); arm([[x, 0.3, z], [x, high * 0.6, z], [x, high - 0.06, z], [x, high, z]], 0.085); const y = high * 0.52, e = i ? 1 : -1; arm([[x, y, z], [x + e * 0.2, y + 0.03, z], [x + e * 0.24, y + 0.14, z], [x + e * 0.24, y + 0.4, z], [x + e * 0.24, y + 0.44, z]], 0.055); if (i) arm([[x, y + 0.2, z], [x - 0.17, y + 0.24, z], [x - 0.2, y + 0.34, z], [x - 0.2, y + 0.56, z], [x - 0.2, y + 0.6, z]], 0.05); lump(o, x, high + 0.02, z, 0.05, 0.035, 0.05, PETAL, 3, 7);
    });
  },
  lilin(o) {                                                   // steps against a wall with candles, marigolds and painted jars
    [[0, 0.44, 0.6], [0.44, 0.84, 0.3], [0.84, 1.24, 0]].forEach(([y0, y1, z], r) => { brick(o, -1.1 + r * 0.16, 1.1 - r * 0.16, y0 ? y0 - 0.02 : 0, y1, z - 0.3, z + 0.02, [PETAL, MINT, GOLD][r]); for (let k = 0; k < 9 - r; k++) { const x = -0.95 + r * 0.16 + k * (1.9 - r * 0.32) / (8 - r), s = draw(k + r * 20), px = z - 0.12 - 0.06 * draw(k * 3 + r); if (s < 0.62) { const h = 0.08 + 0.18 * draw(k + 7 + r); turned(o, x, px, [[0.03, y1], [0.03, y1 + h], [0, y1 + h]], s < 0.3 ? WHITE : RED, 7); lump(o, x, y1 + h + 0.03, px, 0.012, 0.03, 0.012, LIT, 3, 5); } else if (s < 0.85) for (let f = 0; f < 5; f++) lump(o, x + 0.05 * Math.cos(f * 1.26), y1 + 0.03, px + 0.05 * Math.sin(f * 1.26), 0.035, 0.03, 0.035, ORANGE, 3, 6); else { turned(o, x, px, [[0.05, y1], [0.08, y1 + 0.1], [0.04, y1 + 0.18], [0.05, y1 + 0.2], [0, y1 + 0.2]], NAVY, 9); } } });
  },
  lentera(o) {                                                 // a lantern of pierced tin and coloured glass, hung: its cord eighty centimetres long
    turned(o, 0, 0, [[0.03, -0.42], [0.15, -0.34], [0.17, -0.2], [0.1, -0.08], [0.02, 0], [0.006, 0.02], [0.005, 0.8]], BRIGHT, 8); for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * TAU, c = Math.cos(a), s = Math.sin(a); lump(o, c * 0.145, -0.25, s * 0.145, 0.03, 0.045, 0.03, LIT, 3, 5); }
  },
  sofa_teras(o) {                                              // two metres and a half of white sofa on a frame of bamboo, a low table
    brick(o, -1.25, 1.25, 0.16, 0.26, -0.42, 0.42, BAMBOO); for (const x of [-1.15, 1.15]) for (const z of [-0.34, 0.34]) turned(o, x, z, [[0.045, 0], [0.045, 0.16]], BAMBOO, 8); for (const x of [-0.82, 0, 0.82]) { mattress(o, x - 0.4, x + 0.4, -0.38, 0.42, 0.26, 0.42, WHITE); cushion(o, x, 0.64, -0.32, 0.78, 0.46, 0.2, WHITE, -0.2); } for (const x of [-0.95, 0.35]) cushion(o, x, 0.58, -0.16, 0.4, 0.34, 0.16, BRIGHT, -0.4); for (const x of [-1.25, 1.25]) rod(o, [[x, 0.16, 0.4, 0.035], [x, 0.6, 0.4, 0.035], [x, 0.62, -0.42, 0.035], [x, 0.16, -0.42, 0.035]], BAMBOO, 7);
    brick(o, -0.6, 0.6, 0.34, 0.38, 0.86, 1.36, TEAK); for (const x of [-0.5, 0.5]) for (const z of [0.94, 1.28]) turned(o, x, z, [[0.03, 0], [0.03, 0.34]], BAMBOO, 6); drink(o, -0.3, 0.38, 1.1, MINT); drink(o, 0.2, 0.38, 1.2, RED); turned(o, 0, 1.05, [[0.13, 0.38], [0.16, 0.4], [0, 0.392]], WHITE, 12); for (let k = 0; k < 5; k++) lump(o, 0.07 * Math.cos(k * 1.25), 0.42, 1.05 + 0.07 * Math.sin(k * 1.25), 0.04, 0.026, 0.04, [RED, PINE, GOLD, ORANGE, PINE][k], 3, 6);
  },
  api(o) {                                                     // a fire of coconut husks in a ring of stones
    for (let k = 0; k < 11; k++) { const a = k / 11 * TAU; lump(o, Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.62, 0.17 + 0.03 * draw(k), 0.13, 0.15, STONE, 4, 7); } for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.3; rod(o, [[Math.cos(a) * 0.42, 0.05, Math.sin(a) * 0.42, 0.05], [Math.cos(a) * 0.05, 0.42, Math.sin(a) * 0.05, 0.035]], INK, 6); } for (let k = 0; k < 7; k++) { const a = k * 2.4, r = 0.16 * draw(k + 3), h = 0.3 + 0.32 * draw(k + 9), x = Math.cos(a) * r, z = Math.sin(a) * r; for (const e of [0, 1.57]) { const c = Math.cos(e) * 0.09, s = Math.sin(e) * 0.09; leaf(o, [x - c, 0.18, z - s], [x + c, 0.18, z + s], [x + c * 0.3 + 0.03, 0.18 + h, z + s * 0.3], [x - c * 0.3 + 0.03, 0.18 + h, z - s * 0.3], LIT); } }
  },
  suara(o) {                                                   // a tower of loudspeakers and two lamps on it
    for (const y of [0, 0.86, 1.72]) { brick(o, -0.4, 0.4, y + 0.02, y + 0.84, -0.36, 0.36, DARK); for (const [x, r] of [[-0.18, 0.15], [0.18, 0.15]]) for (const [q, part, d] of [[r, INK, 0.363], [r * 0.55, GREY, 0.367]]) { const n = 12; for (let k = 0; k < n; k++) triangle(o, [x, y + 0.43, d], [x + Math.cos(k / n * TAU) * q, y + 0.43 + Math.sin(k / n * TAU) * q, d], [x + Math.cos((k + 1) / n * TAU) * q, y + 0.43 + Math.sin((k + 1) / n * TAU) * q, d], part); } } for (const x of [-0.2, 0.2]) { turned(o, x, 0.1, [[0.09, 2.62], [0.1, 2.8], [0, 2.8]], INK, 9); lump(o, x, 2.7, 0.2, 0.07, 0.07, 0.03, LIT, 3, 8); }
  },
  handuk(o) {                                                  // a stand of rolled towels
    for (const x of [-0.45, 0.42]) brick(o, x, x + 0.03, 0, 1.3, -0.18, 0.18, WHITE); for (const y of [0.25, 0.65, 1.05]) { brick(o, -0.45, 0.45, y - 0.03, y, -0.18, 0.18, WHITE); for (let k = 0; k < 5; k++) { const x = -0.33 + k * 0.165; rod(o, [[x, y + 0.075, -0.15, 0.072], [x, y + 0.075, 0.16, 0.072]], k % 2 ? MINT : WHITE, 9); lump(o, x, y + 0.075, 0.16, 0.07, 0.07, 0.012, k % 2 ? MINT : WHITE, 3, 9); } }
  },
};
/// How far off each is drawn, metres.
export const CLUB_SEEN = { daybed: 74, payung: 95, payung_alang: 95, kantong: 60, jaring: 62, pelampung: 50, untai: 85, perahu_bar: 80, bar_putih: 74, bar_ubin: 66, meja_warna: 62, kertas: 60, kaktus: 58, lilin: 55, lentera: 52, sofa_teras: 62, api: 60, suara: 74, handuk: 48 };
/// Over one's head: nothing to bump into.
export const CLUB_ALOFT = ['jaring', 'pelampung', 'untai', 'kertas', 'lentera'];
