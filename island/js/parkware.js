// What stands in the car parks, for the Island Story: the booth and its window, the machine that hands out tickets, the box a
// barrier turns on, cones, wheel stops, a round mirror at the way out, helmets on their rack, a lamp on its mast, the attendant's
// corner. Each is modelled once, in the parts of the tree shader, front to +z, and drawn with the other things of the shops
// (stock.js); data/parkings.json says where. All of it is typical, none of it copied from a firm, and nothing carries a mark.

import { quad, brick } from './shapes.js';
import { turned, rod, lump } from './refine.js';

const STONE = 10, TEAK = 12, GOLD = 13, WHITE = 16, DARK = 17, BRIGHT = 19, BAMBOO = 21, INK = 30, METAL = 31, LIT = 32, NAVY = 35, ORANGE = 36, GREY = 37, RED = 39, PINE = 41, MINT = 42;
const TAU = Math.PI * 2;
/// Slanted bands of yellow and black on a flat panel facing +z.
function bands(o, x0, x1, y0, y1, z, n, one = GOLD, two = INK) {
  const w = (x1 - x0) / n, lean = Math.min(w, (y1 - y0) * 0.8);
  for (let i = 0; i < n; i++) { const a = x0 + i * w, b = a + w; quad(o, [a, y0, z], [b, y0, z], [Math.min(x1, b + lean), y1, z], [Math.min(x1, a + lean), y1, z], i % 2 ? two : one); } quad(o, [x0, y0, z - 0.001], [x1, y0, z - 0.001], [x1, y1, z - 0.001], [x0, y1, z - 0.001], one);
}
/// A helmet with its visor, on (x, y, z).
function helmet(o, x, y, z, part, s = 1) {
  lump(o, x, y + 0.12 * s, z, 0.125 * s, 0.13 * s, 0.15 * s, part, 7, 12); turned(o, x, z, [[0.118 * s, y], [0.128 * s, y + 0.03 * s], [0.124 * s, y + 0.05 * s]], INK, 12);
  for (let k = -2; k < 2; k++) { const a = k * 0.42, b = a + 0.42, p = (t, h, r) => [x + Math.sin(t) * r * s, y + h * s, z + Math.cos(t) * (r + 0.025) * s]; quad(o, p(a, 0.075, 0.132), p(b, 0.075, 0.132), p(b, 0.165, 0.126), p(a, 0.165, 0.126), NAVY); }
}

export const PARKWARE = {
  loket(o) {                                                   // the booth: a metre and a half square, a window on three sides, a till, a fan, a roof with an edge
    brick(o, -0.92, 0.92, 0, 0.14, -0.92, 0.92, STONE); brick(o, -0.76, 0.76, 0.14, 1.02, -0.76, 0.76, WHITE); bands(o, -0.76, 0.76, 0.2, 0.42, 0.764, 9);
    for (const [x, z] of [[-0.73, -0.73], [0.73, -0.73], [-0.73, 0.73], [0.73, 0.73]]) brick(o, x - 0.035, x + 0.035, 1.02, 2.2, z - 0.035, z + 0.035, METAL);
    brick(o, -0.82, 0.82, 1.0, 1.05, 0.7, 0.98, TEAK); brick(o, -0.76, 0.76, 1.02, 2.2, -0.76, -0.73, WHITE);                         // its shelf, its back
    for (const e of [-1, 1]) { quad(o, [e * 0.755, 1.05, e * 0.69], [e * 0.755, 1.05, -e * 0.69], [e * 0.755, 2.15, -e * 0.69], [e * 0.755, 2.15, e * 0.69], NAVY); brick(o, e * 0.75 - 0.012, e * 0.75 + 0.012, 1.58, 1.61, -0.7, 0.7, METAL); }
    quad(o, [-0.69, 1.5, 0.755], [0.69, 1.5, 0.755], [0.69, 2.15, 0.755], [-0.69, 2.15, 0.755], NAVY); brick(o, -0.7, 0.7, 1.49, 1.52, 0.74, 0.775, METAL);
    brick(o, -0.44, -0.1, 1.05, 1.27, 0.42, 0.62, DARK); quad(o, [-0.42, 1.09, 0.625], [-0.12, 1.09, 0.625], [-0.12, 1.25, 0.6], [-0.42, 1.25, 0.6], LIT); brick(o, 0.12, 0.46, 1.05, 1.13, 0.5, 0.74, GREY);
    brick(o, -1.02, 1.02, 2.2, 2.34, -1.02, 1.16, BRIGHT); brick(o, -1.05, 1.05, 2.33, 2.38, -1.05, 1.19, WHITE); brick(o, -0.5, 0.5, 2.175, 2.2, -0.1, 0.02, LIT);
    rod(o, [[0.86, 0.14, -0.7, 0.02], [0.86, 2.9, -0.7, 0.02]], METAL, 6); lump(o, 0.86, 2.94, -0.7, 0.07, 0.05, 0.07, WHITE, 4, 8);          // an eye that sees the gate
  },
  tiket(o) {                                                   // the machine: a post bent to the driver's hand, a green button, the slot the ticket comes out of
    brick(o, -0.26, 0.26, 0, 0.1, -0.22, 0.22, STONE); brick(o, -0.17, 0.17, 0.1, 1.0, -0.13, 0.13, GOLD); brick(o, -0.21, 0.21, 0.94, 1.42, -0.17, 0.2, GOLD); brick(o, -0.215, 0.215, 1.42, 1.46, -0.19, 0.25, INK);
    quad(o, [-0.17, 1.22, 0.203], [0.17, 1.22, 0.203], [0.17, 1.38, 0.203], [-0.17, 1.38, 0.203], LIT); lump(o, 0.09, 1.12, 0.205, 0.04, 0.04, 0.025, MINT, 5, 9); brick(o, -0.14, 0.0, 1.1, 1.125, 0.2, 0.212, INK); quad(o, [-0.12, 1.04, 0.24], [-0.03, 1.04, 0.24], [-0.03, 1.11, 0.212], [-0.12, 1.11, 0.212], WHITE);
    bands(o, -0.17, 0.17, 0.12, 0.34, 0.134, 4, WHITE, RED);
  },
  palang(o) {                                                  // the box a barrier turns on: its arm is another matter (barrier.js)
    brick(o, -0.25, 0.25, 0, 0.08, -0.25, 0.25, STONE); brick(o, -0.17, 0.17, 0.08, 1.12, -0.16, 0.16, ORANGE); brick(o, -0.19, 0.19, 1.12, 1.17, -0.18, 0.18, INK); bands(o, -0.17, 0.17, 0.3, 0.62, 0.164, 4, WHITE, RED); turned(o, 0.0, 0.0, [[0.05, 1.17], [0.06, 1.24], [0.03, 1.3], [0, 1.31]], RED, 9);
  },
  penyangga(o) { brick(o, -0.12, 0.12, 0, 0.06, -0.12, 0.12, STONE); rod(o, [[0, 0.06, 0, 0.032], [0, 0.9, 0, 0.032]], METAL, 7); brick(o, -0.09, -0.05, 0.86, 1.02, -0.05, 0.05, METAL); brick(o, 0.05, 0.09, 0.86, 1.02, -0.05, 0.05, METAL); brick(o, -0.09, 0.09, 0.86, 0.89, -0.05, 0.05, METAL); },          // the fork its other end rests in
  kerucut(o) { brick(o, -0.19, 0.19, 0, 0.035, -0.19, 0.19, INK); turned(o, 0, 0, [[0.145, 0.035], [0.107, 0.25]], ORANGE, 12); turned(o, 0, 0, [[0.108, 0.25], [0.083, 0.4]], WHITE, 12); turned(o, 0, 0, [[0.084, 0.4], [0.03, 0.7], [0, 0.705]], ORANGE, 12); },
  ganjal(o) {                                                  // what stops the wheels: concrete painted in bands
    for (let k = 0; k < 6; k++) { const a = -0.84 + k * 0.28, b = a + 0.28, part = k % 2 ? INK : GOLD; quad(o, [a, 0, 0.09], [b, 0, 0.09], [b, 0.11, 0.05], [a, 0.11, 0.05], part); quad(o, [a, 0.11, 0.05], [b, 0.11, 0.05], [b, 0.11, -0.05], [a, 0.11, -0.05], part); quad(o, [b, 0, -0.09], [a, 0, -0.09], [a, 0.11, -0.05], [b, 0.11, -0.05], part); }
  },
  cermin(o) {                                                  // the mirror at the corner nobody sees round
    rod(o, [[0, 0, 0, 0.034], [0, 2.5, 0, 0.034]], ORANGE, 8); rod(o, [[0, 2.42, 0, 0.018], [0, 2.42, 0.1, 0.018]], METAL, 5); const n = 18, at = (r, z, k) => [Math.cos(k / n * TAU) * r, 2.46 + Math.sin(k / n * TAU) * r, z];
    for (let k = 0; k < n; k++) { quad(o, at(0.4, 0.1, k), at(0.4, 0.1, k + 1), at(0.33, 0.15, k + 1), at(0.33, 0.15, k), ORANGE); quad(o, at(0.33, 0.15, k), at(0.33, 0.15, k + 1), at(0.17, 0.2, k + 1), at(0.17, 0.2, k), METAL); quad(o, at(0.17, 0.2, k), at(0.17, 0.2, k + 1), at(0.001, 0.215, k + 1), at(0.001, 0.215, k), METAL); quad(o, at(0.4, 0.09, k + 1), at(0.4, 0.09, k), at(0.001, 0.07, k), at(0.001, 0.07, k + 1), INK); }
  },
  rak_helm(o) {                                                // two boards of helmets, each with its number
    for (const x of [-1.05, 1.02]) { brick(o, x, x + 0.04, 0, 1.62, -0.2, 0.2, METAL); } for (const [y, k0] of [[0.42, 0], [0.98, 6]]) { brick(o, -1.05, 1.06, y - 0.03, y, -0.2, 0.2, TEAK); for (let k = 0; k < 6; k++) if (k0 + k !== 4 && k0 + k !== 9) helmet(o, -0.86 + k * 0.345, y, 0.01, [WHITE, RED, INK, BRIGHT, NAVY, GOLD, MINT, INK, ORANGE, WHITE, GREY, RED][k0 + k]); for (let k = 0; k < 6; k++) quad(o, [-0.9 + k * 0.345, y - 0.026, 0.203], [-0.82 + k * 0.345, y - 0.026, 0.203], [-0.82 + k * 0.345, y - 0.004, 0.203], [-0.9 + k * 0.345, y - 0.004, 0.203], WHITE); }
    brick(o, -1.12, 1.13, 1.6, 1.64, -0.26, 0.3, BRIGHT);
  },
  lampu_parkir(o) {                                            // a mast of galvanised steel, its lamp held out over the bays
    brick(o, -0.2, 0.2, 0, 0.32, -0.2, 0.2, STONE); rod(o, [[0, 0.32, 0, 0.055], [0, 4.6, 0, 0.04], [0, 4.95, 0.16, 0.032], [0, 5.08, 0.6, 0.028]], METAL, 8); brick(o, -0.12, 0.12, 5.03, 5.1, 0.45, 1.0, GREY); quad(o, [-0.1, 5.028, 0.98], [-0.1, 5.028, 0.5], [0.1, 5.028, 0.5], [0.1, 5.028, 0.98], LIT);
  },
  pos_jaga(o) {                                                // the attendant's corner: a plastic chair, a crate, a flask, a radio, a red wand
    for (const [x, z] of [[-0.62, -0.2], [-0.2, -0.2], [-0.62, 0.2], [-0.2, 0.2]]) rod(o, [[x, 0, z, 0.018], [x * 0.96 - 0.016, 0.42, z * 0.92, 0.02]], RED, 6); brick(o, -0.64, -0.18, 0.41, 0.45, -0.22, 0.24, RED); for (let k = 0; k < 4; k++) brick(o, -0.61 + k * 0.115, -0.55 + k * 0.115, 0.45, 0.9, -0.24, -0.215, RED); brick(o, -0.64, -0.18, 0.88, 0.94, -0.25, -0.205, RED);
    brick(o, 0.12, 0.56, 0, 0.34, -0.18, 0.18, PINE); for (const y of [0.09, 0.2]) brick(o, 0.17, 0.51, y, y + 0.05, 0.176, 0.186, INK); turned(o, 0.24, 0.02, [[0.045, 0.34], [0.05, 0.52], [0.035, 0.58], [0.04, 0.62], [0, 0.63]], GREY, 10); brick(o, 0.34, 0.53, 0.34, 0.46, -0.08, -0.01, DARK); rod(o, [[0.51, 0.46, -0.05, 0.004], [0.56, 0.72, -0.07, 0.003]], METAL, 4); rod(o, [[0.33, 0.36, 0.1, 0.018], [0.53, 0.36, 0.13, 0.018]], LIT, 6);
  },
  kunci(o) {                                                   // the valet's desk: keys on their hooks behind it, a bell, a book
    brick(o, -0.7, 0.7, 0, 1.02, -0.22, 0.26, DARK); brick(o, -0.76, 0.76, 1.02, 1.07, -0.26, 0.32, GOLD); brick(o, -0.66, 0.66, 0.1, 0.9, 0.262, 0.27, TEAK); lump(o, 0.44, 1.09, 0.1, 0.05, 0.035, 0.05, METAL, 5, 9); brick(o, -0.32, 0.02, 1.07, 1.1, -0.06, 0.18, WHITE);
    brick(o, -0.7, 0.7, 1.5, 2.2, -0.24, -0.2, TEAK); for (const x of [-0.68, 0.64]) brick(o, x, x + 0.04, 1.02, 1.5, -0.24, -0.2, GOLD); for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) if ((r * 7 + k * 5) % 11 > 2) { const x = -0.58 + k * 0.145, y = 2.1 - r * 0.21; rod(o, [[x, y, -0.2, 0.004], [x, y, -0.17, 0.004]], GOLD, 4); brick(o, x - 0.008, x + 0.008, y - 0.1, y - 0.01, -0.182, -0.174, METAL); brick(o, x - 0.02, x + 0.02, y - 0.15, y - 0.09, -0.186, -0.172, [BRIGHT, RED, WHITE, MINT][(r + k) % 4]); }
  },
  tali(o) { for (const x of [-1, 1]) { turned(o, x, 0, [[0.13, 0], [0.13, 0.03], [0.03, 0.06], [0.022, 0.9], [0.04, 0.93], [0, 0.98]], GOLD, 10); } const n = 8, at = t => [-1 + 2 * t, 0.84 - 0.24 * 4 * t * (1 - t) * 0.8, 0]; for (let k = 0; k < n; k++) rod(o, [[...at(k / n), 0.018], [...at((k + 1) / n), 0.018]], RED, 6); },          // a velvet rope between two posts
  pagar_bambu(o) {                                             // two metres of bamboo fence, tied
    for (const x of [-0.98, 0, 0.98]) rod(o, [[x, 0, 0, 0.045], [x, 1.12, 0, 0.042]], BAMBOO, 7); for (const y of [0.3, 0.66, 1.0]) rod(o, [[-1.0, y, 0.05, 0.032], [1.0, y + 0.012, 0.05, 0.03]], BAMBOO, 7); for (const x of [-0.98, 0, 0.98]) for (const y of [0.3, 0.66, 1.0]) turned(o, x, 0.02, [[0.062, y - 0.03], [0.066, y], [0.062, y + 0.03]], DARK, 7);
  },
  apar(o) { brick(o, -0.17, 0.17, 0.7, 1.35, -0.05, 0.12, RED); quad(o, [-0.13, 0.75, 0.122], [0.13, 0.75, 0.122], [0.13, 1.3, 0.122], [-0.13, 1.3, 0.122], NAVY); rod(o, [[0, 0, 0, 0.025], [0, 0.7, 0, 0.025]], METAL, 6); },
};
/// How far off each is drawn, metres.
export const PARK_SEEN = { loket: 110, tiket: 60, palang: 80, penyangga: 60, kerucut: 60, ganjal: 58, cermin: 70, rak_helm: 60, lampu_parkir: 130, pos_jaga: 50, kunci: 60, tali: 55, pagar_bambu: 80, apar: 48 };
/// Low enough to step over, or against a wall: nothing to bump into.
export const PARK_ALOFT = ['ganjal'];
