// Island Story: what a surf quarter on a cliff has: boards, the rack they are hired from, a deck of planks out over the drop
// and the stairs down the rock. All modelled here, none surveyed; no brand on anything.
import { lump, rod } from './refine.js';
import { brick } from './shapes.js';
import { Dye, sheet, word } from './townware.js';
import { ACCENT, LIT, made } from './seaware.js';

const TAU = Math.PI * 2, chance = n => { const v = Math.sin(n * 91.7 + 47.3) * 43758.5453; return v - Math.floor(v); };

/// One board: `at(across, along, up)` puts it where it goes; `along` from 0, the tail, to 1.
function board(o, at, { long = 2.05, wide = 0.27, hull, band, pad, fin }) {
  const half = t => wide * Math.pow(Math.sin(Math.PI * (0.04 + 0.95 * t)), 0.55), rock = t => 0.10 * Math.max(0, t - 0.55) ** 2 * 4 + 0.02 * Math.max(0, 0.25 - t) * 4;
  for (const side of [1, -1]) sheet(o, (u, v) => { const a = u * 2 - 1, w = half(v), rail = Math.sqrt(Math.max(0, 1 - a ** 4)); return at(a * w, (v - 0.5) * long, rock(v) + side * 0.028 * rail); }, 8, 22, (u, v) => (side > 0 && (Math.abs(v - 0.63) < 0.055 || Math.abs(v - 0.72) < 0.02) ? band : side > 0 && v < 0.17 && v > 0.05 && Math.abs(u - 0.5) < 0.36 ? pad : hull));
  if (fin) for (const [x, v] of [[-0.11, 0.12], [0.11, 0.12], [0, 0.06]]) sheet(o, (u, w) => at(x, (v - 0.5) * long + (u - 0.3) * 0.10 * (1 - w * 0.6) - w * 0.05, -0.02 - w * 0.11), 2, 2, () => fin);
}

/// A board lying flat, its nose towards +z: under a surfer, or on the sand. The band is the copy's own colour.
function lying(far) {
  const dye = new Dye(), hull = dye.of('#f1ece0'), band = dye.of('#c9402f'), pad = dye.of('#3a3d40'), fin = dye.of('#23262a');
  return made(dye, o => board(o, (x, z, y) => [x, y, z], { hull, band, pad, fin: far ? null : fin }), { [band]: ACCENT });
}

/// The rack of a board hire: a frame of bamboo, six boards leaning in it, a tin for the wax and a slate with the price by the hour.
function rack() {
  const dye = new Dye(), cane = ['#b8935a', '#a8834c'].map(h => dye.of(h)), hulls = ['#f1ece0', '#e9d9a8', '#dfe9e6', '#f3e2d4', '#cfe0e8', '#f1ece0'].map(h => dye.of(h)), bands = ['#2f8f86', '#c9402f', '#2e6db0', '#e8a21f', '#d9632f', '#3f8f5a'].map(h => dye.of(h)), pad = dye.of('#3a3d40'), rope = dye.of('#d8c9a0'), slate = dye.of('#2b3238'), chalk = dye.of('#eee6d2'), wood = dye.of('#7a5636');
  return made(dye, o => {
    for (const x of [-1.75, 0, 1.75]) { rod(o, [[x, 0, 0.32, 0.036], [x, 1.62, -0.12, 0.03]], cane[0], 7); rod(o, [[x, 0, -0.42, 0.034], [x, 1.55, -0.16, 0.028]], cane[1], 7); }
    for (const [y, z, r] of [[1.38, -0.02, 0.03], [0.46, 0.24, 0.028], [0.46, -0.36, 0.026]]) rod(o, [[-1.95, y, z, r], [0, y - 0.012, z, r], [1.95, y, z, r]], cane[(y * 10 | 0) % 2], 7);
    for (const x of [-1.75, 0, 1.75]) for (const y of [1.38, 0.46]) lump(o, x, y, y > 1 ? -0.04 : 0.25, 0.05, 0.035, 0.05, rope, 4, 8);
    for (let k = 0; k < 6; k++) {
      const x = -1.46 + k * 0.585, long = 1.88 + 0.5 * chance(k + 4), tip = (chance(k) - 0.5) * 0.09, lean = 0.2;
      board(o, (a, l, y) => { const up = l + long / 2; return [x + a + tip * up, 0.03 + up * Math.cos(lean) - y * Math.sin(lean), 0.36 - up * Math.sin(lean) - y * Math.cos(lean) + 0.06]; }, { long, wide: 0.25 + 0.03 * chance(k + 8), hull: hulls[k], band: bands[k], pad });
    }
    brick(o, 2.06, 2.62, 0.62, 1.3, 0.06, 0.09, slate); for (const x of [2.03, 2.65]) brick(o, x - 0.03, x + 0.03, 0, 1.34, 0.045, 0.105, wood); brick(o, 2.0, 2.68, 1.3, 1.36, 0.045, 0.105, wood);
    word(o, 'SEWA', 2.34, 1.12, 0.094, 0.105, chalk); word(o, 'PAPAN', 2.34, 0.95, 0.094, 0.085, chalk); word(o, '1 JAM', 2.34, 0.76, 0.094, 0.085, chalk);
  });
}

/// A deck of planks over the edge, `W` by `D`, the sea on its +z side, its top level with where it is put (brink.js, decked): a rail of rope and posts on three sides, a bench along it, lamps.
export const DECK = [9, 4.4];
const [W, D] = DECK;
function deck() {
  const dye = new Dye(), plank = ['#a98a62', '#9b7c55', '#b3966e', '#8f7250'].map(h => dye.of(h)), beam = dye.of('#5f4630'), rope = dye.of('#d8c9a0'), bulb = dye.of('#ffd98a'), wire = dye.of('#2b2622'), seat = dye.of('#c9ab7c');
  return made(dye, o => {
    for (let k = 0; k < 30; k++) { const z = -D / 2 + k * D / 30; brick(o, -W / 2 - 0.02 * chance(k), W / 2 + 0.03 * chance(k + 40), -0.045, 0.004 * chance(k + 7) - 0.004, z, z + D / 30 - 0.012, plank[Math.floor(chance(k + 3) * 4)]); }
    for (const x of [-4.2, -1.4, 1.4, 4.2]) brick(o, x - 0.07, x + 0.07, -0.2, -0.045, -D / 2, D / 2, beam);
    for (const x of [-4.2, -1.4, 1.4, 4.2]) rod(o, [[x, -0.12, D / 2 - 0.2, 0.07], [x, -3.2, D / 2 - 1.5, 0.08]], beam, 7);       // struts back to the rock
    const posts = [[-W / 2 + 0.06, -D / 2 + 0.7], [-W / 2 + 0.06, 0.4], ...[-3, -1.5, 0, 1.5, 3].map(x => [x * (W / 9), D / 2 - 0.06]), [W / 2 - 0.06, 0.4], [W / 2 - 0.06, -D / 2 + 0.7]], ring = [posts[0], posts[1], [-W / 2 + 0.06, D / 2 - 0.06], ...posts.slice(2, 7), [W / 2 - 0.06, D / 2 - 0.06], posts[7], posts[8]];
    for (const [x, z] of ring) rod(o, [[x, -0.04, z, 0.042], [x, 1.01, z, 0.036]], beam, 7);
    for (const y of [0.93, 0.63, 0.33]) for (let i = 1; i < ring.length; i++) { const [a, b] = [ring[i - 1], ring[i]]; rod(o, Array.from({ length: 6 }, (_, k) => { const t = k / 5; return [a[0] + (b[0] - a[0]) * t, y - 0.05 * Math.sin(t * Math.PI), a[1] + (b[1] - a[1]) * t, 0.016]; }), rope, 5); }
    brick(o, -3.6, 3.6, 0.43, 0.49, D / 2 - 0.62, D / 2 - 0.2, seat); for (const x of [-3.4, -1.1, 1.1, 3.4]) brick(o, x - 0.05, x + 0.05, 0.05, 0.43, D / 2 - 0.58, D / 2 - 0.24, beam);
    for (const x of [-W / 2 + 0.06, W / 2 - 0.06]) rod(o, [[x, 0.95, D / 2 - 0.06, 0.036], [x, 2.7, D / 2 - 0.06, 0.028]], beam, 7);
    const line = t => [-W / 2 + W * t, 2.66 - 0.55 * Math.sin(t * Math.PI), D / 2 - 0.06]; rod(o, Array.from({ length: 13 }, (_, k) => [...line(k / 12), 0.006]), wire, 4); for (let k = 1; k < 12; k++) { const [x, y, z] = line(k / 12); lump(o, x, y - 0.06, z, 0.035, 0.045, 0.035, bulb, 5, 8); }
  }, { [bulb]: LIT });
}

/// Stairs of poured stone down the rock, `DROP` metres in flights that turn, the sea on the +z side; the top is where one steps on.
const DROP = 24, FLIGHTS = 6;
function stairs() {
  const dye = new Dye(), stone = ['#b8ae9b', '#ada28e', '#c2b8a6'].map(h => dye.of(h)), under = dye.of('#8d8474'), cane = dye.of('#b8935a'), rope = dye.of('#d8c9a0');
  return made(dye, o => {
    const high = DROP / FLIGHTS, steps = 15, long = 4.6;
    for (let f = 0; f < FLIGHTS; f++) {
      const way = f % 2 ? -1 : 1, z = 0.9 + f * 0.95, y0 = -f * high, x0 = way > 0 ? -long / 2 : long / 2;
      for (let k = 0; k < steps; k++) { const x = x0 + way * (k + 0.5) * long / steps, y = y0 - (k + 1) * high / (steps + 1); brick(o, x - long / steps / 2 - 0.015, x + long / steps / 2 + 0.015, y - 0.24, y, z - 0.55, z + 0.55, stone[Math.floor(chance(k + f * 17) * 3)]); }
      const end = x0 + way * (long + 0.55), low = y0 - high; brick(o, end - 0.6, end + 0.6, low - 0.26, low, z - 0.6, z + 1.55, stone[f % 3]); brick(o, end - 0.42, end + 0.42, low - 0.95, low - 0.26, z - 1.6, z + 0.9, under);
      if (!f) brick(o, x0 - way * 1.2, x0 + 0.02, -0.26, 0, -1.6, z + 0.55, stone[1]);
      const side = z + 0.52, post = t => [x0 + way * t * long, y0 - t * high * steps / (steps + 1)];
      for (let k = 0; k <= 4; k++) { const [x, y] = post(k / 4); rod(o, [[x, y - 0.1, side, 0.026], [x, y + 0.92, side, 0.022]], cane, 6); }
      rod(o, Array.from({ length: 9 }, (_, k) => { const [x, y] = post(k / 8); return [x, y + 0.88, side, 0.02]; }), cane, 6); rod(o, Array.from({ length: 9 }, (_, k) => { const [x, y] = post(k / 8); return [x, y + 0.5 - 0.03 * Math.sin(k / 8 * TAU), side, 0.012]; }), rope, 5);
    }
  });
}

export const SURF_PROPS = { surfboard: () => lying(false), surfboard_far: () => lying(true), board_rack: rack, cliff_deck: deck, cliff_stairs: stairs };
export const SURF_RESTS = { board_rack: [[0, 1.2]] };
export const SURF_LIGHTS = { cliff_deck: [[-2.6, 2.2, 5], [2.6, 2.2, 5]] };
/// What is seen from anywhere in the quarter.
export const SURF_BIG = ['board_rack', 'cliff_deck', 'cliff_stairs'];
