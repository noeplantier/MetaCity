// Island Story: what the gym is made of: the hall (block wall, mirrors, woven sides, a tin roof on bamboo posts), its desk
// and lockers, the machines, the benches, the racks, the mats, and the weights one lifts. All modelled here, in metres,
// open to +z; no maker's name on anything. Whoever uses a machine looks to its +z.

import { brick, quad } from './shapes.js';
import { lump, rod, turned } from './refine.js';
import { model } from './activities.js';
import { Dye, folded, sheet, word } from './townware.js';

const TAU = Math.PI * 2, chance = n => { const v = Math.sin(n * 91.7 + 47.3) * 43758.5453; return v - Math.floor(v); };
const STEEL = '#2a2e33', SATIN = '#a9b0b5', RUBBER = '#1c1e21', SEAT = '#27313a', CORAL = '#d9604a', TEAK = '#8a6238', CREAM = '#f3ead4', PLUM = '#4a2440';

/// A square of steel tube from a to b, `w` wide.
const tube = (o, a, b, w, part) => rod(o, [[...a, w * 0.62], [...b, w * 0.62]], part, 4);
const pad = (o, x, y, z, w, h, d, part) => { lump(o, x, y, z, w / 2, h / 2 * 1.15, d / 2, part, 6, 16); brick(o, x - w * 0.44, x + w * 0.44, y - h * 0.42, y + h * 0.42, z - d * 0.45, z + d * 0.45, part); };
/// A round weight lying in the plane across x: `r` its radius, from x0 to x1.
function disc(o, x0, x1, y, z, r, part, rim, hub) {
  const n = 22, ring = (x, a, q) => [x, y + Math.cos(a) * q, z + Math.sin(a) * q];
  for (let k = 0; k < n; k++) {
    const a = k / n * TAU, b = (k + 1) / n * TAU, e = Math.min(0.008, (x1 - x0) * 0.25);
    quad(o, ring(x0 + e, a, r), ring(x1 - e, a, r), ring(x1 - e, b, r), ring(x0 + e, b, r), part);
    for (const [x, s] of [[x0, -1], [x1, 1]]) {
      quad(o, ring(x - s * e, a, r), ring(x, a, r * 0.95), ring(x, b, r * 0.95), ring(x - s * e, b, r), part);
      quad(o, ring(x, a, r * 0.95), ring(x, a, r * 0.8), ring(x, b, r * 0.8), ring(x, b, r * 0.95), part);
      quad(o, ring(x, a, r * 0.8), ring(x - s * e, a, r * 0.76), ring(x - s * e, b, r * 0.76), ring(x, b, r * 0.8), rim);
      quad(o, ring(x - s * e, a, r * 0.76), ring(x - s * e, a, r * 0.3), ring(x - s * e, b, r * 0.3), ring(x - s * e, b, r * 0.76), part);
      quad(o, ring(x - s * e, a, r * 0.3), ring(x, a, r * 0.26), ring(x, b, r * 0.26), ring(x - s * e, b, r * 0.3), hub);
      quad(o, ring(x, a, r * 0.26), ring(x, a, 0.026), ring(x, b, 0.026), ring(x, b, r * 0.26), hub);
    }
  }
}
/// The weights by their colour: kilos, radius, thickness.
const PLATES = [[20, 0.225, 0.052, '#2f5fa8'], [15, 0.225, 0.043, '#d9a52b'], [10, 0.225, 0.034, '#3b8a55'], [5, 0.135, 0.028, '#e6e2d8'], [2.5, 0.105, 0.02, CORAL]];

/// A barbell loaded to `kg`: a light bar under forty kilos, a full one above.
export function barbell(kg) {
  const dye = new Dye(), bar = dye.of(SATIN), knurl = dye.of('#7d858b'), dark = dye.of('#22252a'), cream = dye.of('#efe9dc');
  const weigh = kg < 40 ? 10 : 20, hang = [];
  for (let left = Math.max(0, (kg - weigh) / 2); left >= 2.5;) { const p = PLATES.find(q => q[0] <= left + 0.01); hang.push(p); left -= p[0]; }
  hang.forEach(p => dye.of(p[3]));
  return model(dye.list, o => {
    rod(o, [[-0.66, 0, 0, 0.0145], [0.66, 0, 0, 0.0145]], bar, 10);
    for (const s of [-1, 1]) {
      rod(o, [[s * 0.2, 0, 0, 0.0155], [s * 0.5, 0, 0, 0.0155]], knurl, 10);
      rod(o, [[s * 0.655, 0, 0, 0.034], [s * 0.685, 0, 0, 0.034]], bar, 12); rod(o, [[s * 0.685, 0, 0, 0.025], [s * 1.08, 0, 0, 0.025]], bar, 12);
      let x = 0.69;
      for (const [, r, thick, hex] of hang) { disc(o, s > 0 ? x : -x - thick, s > 0 ? x + thick : -x, 0, 0, r, dye.of(hex), cream, bar); x += thick + 0.003; }
      rod(o, [[s * (x + 0.004), 0, 0, 0.036], [s * (x + 0.03), 0, 0, 0.036]], dark, 10); rod(o, [[s * (x + 0.017), 0.02, 0, 0.007], [s * (x + 0.017), 0.075, 0.02, 0.007]], dark, 5);
    }
  });
}

/// One dumbbell of `kg`, along x, seen from its handle's middle.
function bell(o, x, y, z, kg, head, edge, grip) {
  const r = 0.043 + 0.0024 * kg, long = 0.052 + 0.0036 * kg;
  rod(o, [[x - 0.066, y, z, 0.015], [x, y, z, 0.0185], [x + 0.066, y, z, 0.015]], grip, 8);
  for (const s of [-1, 1]) rod(o, [[x + s * 0.062, y, z, r * 0.8], [x + s * 0.07, y, z, r], [x + s * (0.062 + long), y, z, r], [x + s * (0.07 + long), y, z, r * 0.78]], head, 6), rod(o, [[x + s * (0.0702 + long), y, z, r * 0.5], [x + s * (0.072 + long), y, z, r * 0.49]], edge, 10);
}
export const dumbbell = kg => { const dye = new Dye(), a = dye.of(RUBBER), b = dye.of(kg < 8 ? '#3b8a55' : kg < 14 ? '#d9a52b' : CORAL), c = dye.of(SATIN); return model(dye.list, o => bell(o, 0, 0, 0, kg, a, b, c)); };

/// Rubber tiles that lock into each other, flecked: two metres by two.
const tile = () => { const dye = new Dye(), a = dye.of('#565b5e'), b = dye.of('#4f5457'), c = dye.of('#7f8d8a'), d = dye.of('#a5705c'), gap = dye.of('#34383a'); return model(dye.list, o => {
  quad(o, [-1.001, 0.0185, -1.001], [-1.001, 0.0185, 1.001], [1.001, 0.0185, 1.001], [1.001, 0.0185, -1.001], gap);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) quad(o, [i - 0.996, 0.022, j + 0.004 - 1], [i - 0.996, 0.022, j - 0.004], [i - 0.004, 0.022, j - 0.004], [i - 0.004, 0.022, j + 0.004 - 1], (i + j) % 2 ? a : b);
  for (let k = 0; k < 90; k++) { const x = chance(k) * 1.94 - 0.97, z = chance(k + 200) * 1.94 - 0.97, s = 0.006 + 0.011 * chance(k + 400), t = chance(k + 600) * 3; quad(o, [x + s * Math.cos(t), 0.0235, z + s * Math.sin(t)], [x - s * Math.sin(t), 0.0235, z + s * Math.cos(t)], [x - s * Math.cos(t), 0.0235, z - s * Math.sin(t)], [x + s * Math.sin(t), 0.0235, z - s * Math.cos(t)], k % 4 ? c : d); }
}); };

/// The hall: fifteen metres of wall with its mirrors, woven sides, a tin roof lined with bamboo. Its middle is 2.4 m before the wall.
function hall() {
  const dye = new Dye(), wall = dye.of('#e6dcc8'), joint = dye.of('#cfc3ac'), stripe = dye.of('#b8573f'), wave = dye.of('#2f7f84'), dark = dye.of(STEEL), tin = dye.of('#59666a'), tin2 = dye.of('#4f5b5f'), cane = dye.of('#c9a566'), knot = dye.of('#8d6c3c'), plum = dye.of(PLUM), cream = dye.of(CREAM), coral = dye.of(CORAL), lamp = dye.of('#fff3d6'), weave = [dye.of('#cdb27c'), dye.of('#b99a62')], slat = [dye.of('#c2a468'), dye.of('#b39257'), dye.of('#a8884f')];
  // what a mirror facing the street would show: floor, hedge, roofs, sky
  const seen = ['#6d7678', '#79847f', '#83937a', '#87a074', '#94ae84', '#a8c0a0', '#c2d6cd', '#d2e4ea', '#dcebf2', '#e4f0f6', '#ecf5fa'].map(h => dye.of(h)), gleam = dye.of('#f6fbfd'), kerb = dye.of('#9c8a72');
  return model(dye.list, o => {
    const Z = -2.42;
    for (let row = 0; row < 14; row++) for (let k = -1; k < 38; k++) {                     // laid in courses
      const a = Math.max(-7.6, -7.6 + (k + (row % 2) * 0.5) * 0.4), b = Math.min(7.6, -7.6 + (k + 1 + (row % 2) * 0.5) * 0.4), y = row * 0.2;
      if (b - a > 0.02) quad(o, [a + 0.004, y + 0.004, Z], [b - 0.004, y + 0.004, Z], [b - 0.004, y + 0.196, Z], [a + 0.004, y + 0.196, Z], row === 12 ? stripe : wall);
    }
    brick(o, -7.6, 7.6, 0, 2.8, Z - 0.13, Z - 0.004, joint);
    // the mirrors, six panels in a steel frame
    for (let k = 0; k < 6; k++) {
      const a = -4.5 + k * 1.5 + 0.012, b = a + 1.476;
      for (let r = 0; r < 11; r++) { const y0 = 0.34 + r * 0.178, y1 = y0 + 0.178, sag = 0.02 * Math.sin(k * 1.9 + r); quad(o, [a, y0, Z + 0.03], [b, y0 + sag * 0.2, Z + 0.03], [b, y1 + sag * 0.2, Z + 0.03], [a, y1, Z + 0.03], seen[Math.min(10, Math.max(0, r + (chance(k * 7 + r) > 0.7 ? 1 : 0)))]); }
      const s = 0.25 + 0.5 * chance(k + 5); for (const [w, off] of [[0.12, 0], [0.04, 0.17]]) quad(o, [a + s + off, 0.36, Z + 0.032], [a + s + off + w, 0.36, Z + 0.032], [a + s + off + w + 0.42, 2.28, Z + 0.032], [a + s + off + 0.42, 2.28, Z + 0.032], gleam);
      brick(o, a - 0.02, a, 0.32, 2.32, Z, Z + 0.045, dark);
    }
    brick(o, 4.49, 4.52, 0.32, 2.32, Z, Z + 0.045, dark); brick(o, -4.53, 4.52, 2.3, 2.34, Z, Z + 0.05, dark); brick(o, -4.53, 4.52, 0.3, 0.34, Z, Z + 0.05, dark);
    // a painted wave to the left and the right of them
    for (const [x0, x1] of [[-7.5, -4.7], [4.7, 7.5]]) for (let r = 0; r < 3; r++) sheet(o, (u, v) => { const x = x0 + (x1 - x0) * u; return [x, 0.5 + r * 0.17 + 0.07 * Math.sin(x * 3.2 + r * 0.7) + v * 0.07, Z + 0.006]; }, 22, 1, () => (r === 1 ? coral : wave));
    // the sides, woven, on a low wall
    for (const s of [-1, 1]) {
      brick(o, s * 7.6 - 0.06, s * 7.6 + 0.06, 0, 0.6, Z, 0.3, wall);
      sheet(o, (u, v) => [s * 7.6, 0.62 + v * 1.9, Z + u * 2.7], 16, 11, (u, v) => weave[(Math.floor(u * 16) + Math.floor(v * 11)) % 2]);
      for (const y of [0.62, 2.54]) rod(o, [[s * 7.6, y, Z, 0.035], [s * 7.6, y, 0.34, 0.035]], cane, 8);
    }
    // the edge of the floor, in timber
    for (const s of [-1, 1]) brick(o, s * 8.05 - 0.05, s * 8.05 + 0.05, 0, 0.05, -2.7, 9.35, kerb);
    brick(o, -8.1, 8.1, 0, 0.05, 9.3, 9.4, kerb);
    // posts, the beam they carry, rafters, the roof
    const post = (x, z, top) => { rod(o, [[x, 0, z, 0.07], [x, top, z, 0.062]], cane, 12); for (let y = 0.4; y < top; y += 0.47) rod(o, [[x, y - 0.014, z, 0.074], [x, y + 0.014, z, 0.074]], knot, 12); brick(o, x - 0.13, x + 0.13, 0, 0.09, z - 0.13, z + 0.13, joint); };
    for (const x of [-7.4, -2.55, 2.2, 7.4]) post(x, 2.4, 3.18);
    for (const s of [-1, 1]) post(s * 7.6, 0.36, 3.02);
    rod(o, [[-7.9, 3.2, 2.4, 0.055], [7.9, 3.2, 2.4, 0.055]], cane, 10);
    const roof = z => 2.86 + (z - Z) * 0.085;
    for (let k = 0; k < 17; k++) { const x = -7.8 + k * 0.975; rod(o, [[x, roof(Z) - 0.03, Z, 0.034], [x, roof(2.9) - 0.03, 2.9, 0.034]], cane, 7); }
    sheet(o, (u, v) => { const z = Z - 0.2 + v * 5.5; return [(u - 0.5) * 16, roof(z) + 0.07 + 0.018 * Math.sin(u * TAU * 80), z]; }, 320, 2, (u, v) => (Math.floor(u * 16) % 5 === 2 ? tin2 : tin));
    for (let k = 0; k < 44; k++) { const z = Z + k * 0.123; quad(o, [-7.9, roof(z) + 0.012, z], [7.9, roof(z) + 0.012, z], [7.9, roof(z + 0.115) + 0.012, z + 0.115], [-7.9, roof(z + 0.115) + 0.012, z + 0.115], slat[Math.floor(chance(k) * 3)]); }
    // lamps, the fans, the board
    for (const x of [-5, -1.6, 1.6, 5]) { brick(o, x - 0.6, x + 0.6, 2.98, 3.01, 0.3, 0.4, dark); brick(o, x - 0.57, x + 0.57, 2.955, 2.98, 0.315, 0.385, lamp); }
    for (const x of [-3.3, 3.3]) { rod(o, [[x, 3.1, -0.4, 0.014], [x, 2.76, -0.4, 0.014]], dark, 6); turned(o, x, -0.4, [[0.02, 2.79], [0.09, 2.77], [0.09, 2.71], [0.02, 2.69]], dark, 12); for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + x, c = Math.cos(a), s = Math.sin(a); quad(o, [x + c * 0.09 - s * 0.05, 2.745, -0.4 + s * 0.09 + c * 0.05], [x + c * 0.62 - s * 0.075, 2.735, -0.4 + s * 0.62 + c * 0.075], [x + c * 0.62 + s * 0.075, 2.755, -0.4 + s * 0.62 - c * 0.075], [x + c * 0.09 + s * 0.05, 2.75, -0.4 + s * 0.09 - c * 0.05], knot); } }
    brick(o, -2.75, 2.75, 3.4, 3.96, 2.92, 2.97, plum); word(o, 'SASANA KARANG', 0, 3.53, 2.973, 0.3, cream);
    for (const y of [3.4, 3.945]) brick(o, -2.77, 2.77, y - 0.012, y + 0.012, 2.915, 2.98, coral);
    for (const x of [-2.3, 0, 2.3]) rod(o, [[x, 3.3, 2.75, 0.02], [x, 3.7, 2.9, 0.02]], dark, 6);
    // the week's lessons on a slate, a clock
    brick(o, 4.75, 6.05, 1.5, 2.3, Z, Z + 0.03, dye.of('#24423f')); for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) brick(o, 4.86 + c * 0.4, 4.86 + c * 0.4 + 0.18 + 0.13 * chance(r * 3 + c), 2.16 - r * 0.14, 2.175 - r * 0.14, Z + 0.031, Z + 0.033, c ? cream : coral);
  });
}

/// The desk, two metres long, one side open: towels, a small plant, a book, the shelves behind.
function desk() {
  const dye = new Dye(), teak = dye.of(TEAK), dark = dye.of('#4b3421'), cane = [dye.of('#c9a566'), dye.of('#b8935a')], cream = dye.of(CREAM), coral = dye.of(CORAL), leaf = dye.of('#3f7f4a'), pot = dye.of('#b8573f'), white = dye.of('#eeeae0'), blue = dye.of('#7fb4cf'), slate = dye.of('#20272b'), glow = dye.of('#7fb0c4'), paper = dye.of('#f7f1e2');
  return model(dye.list, o => {
    brick(o, -1.05, 1.05, 0.05, 1.02, -0.28, 0.2, dark); brick(o, -1.13, 1.13, 1.02, 1.075, -0.38, 0.32, teak);
    for (let k = 0; k < 42; k++) rod(o, [[-1.03 + k * 0.0502, 0.04, 0.225, 0.024], [-1.03 + k * 0.0502, 1.0, 0.225, 0.024]], cane[k % 3 ? 0 : 1], 6);
    brick(o, -0.42, 0.42, 0.42, 0.78, 0.245, 0.27, dark); word(o, 'GYM', 0, 0.49, 0.2715, 0.22, cream); brick(o, -0.42, 0.42, 0.42, 0.44, 0.27, 0.274, coral);
    // on it
    quad(o, [-0.2, 1.08, 0], [0.16, 1.08, 0], [0.16, 1.3, -0.1], [-0.2, 1.3, -0.1], slate); quad(o, [0.15, 1.085, -0.012], [-0.19, 1.085, -0.012], [-0.19, 1.29, -0.108], [0.15, 1.29, -0.108], glow); brick(o, -0.1, 0.06, 1.075, 1.085, -0.14, 0.02, slate);
    brick(o, 0.34, 0.66, 1.076, 1.1, -0.12, 0.12, coral); quad(o, [0.35, 1.103, 0.11], [0.495, 1.108, 0.11], [0.495, 1.108, -0.11], [0.35, 1.103, -0.11], paper); quad(o, [0.505, 1.108, 0.11], [0.65, 1.103, 0.11], [0.65, 1.103, -0.11], [0.505, 1.108, -0.11], paper);
    turned(o, 0.9, 0.05, [[0.055, 1.075], [0.075, 1.09], [0.085, 1.19], [0.078, 1.2]], pot, 14); for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 0.05 + 0.07 * chance(k); rod(o, [[0.9, 1.18, 0.05, 0.006], [0.9 + Math.cos(a) * r * 0.6, 1.3 + 0.05 * chance(k + 9), 0.05 + Math.sin(a) * r * 0.6, 0.012], [0.9 + Math.cos(a) * r * 1.7, 1.33 + 0.07 * chance(k + 4), 0.05 + Math.sin(a) * r * 1.7, 0.003]], leaf, 5); }
    for (let k = 0; k < 6; k++) rod(o, [[-0.92 + (k % 3) * 0.13, 1.13 + Math.floor(k / 3) * 0.1, -0.2, 0.052], [-0.92 + (k % 3) * 0.13, 1.13 + Math.floor(k / 3) * 0.1, 0.14, 0.052]], k % 2 ? white : blue, 10);
    // the shelves against the wall, their bottles and towels, the water
    for (const x of [-1.05, 0.55]) brick(o, x, x + 0.04, 0, 2.0, -3.24, -2.92, dark);
    for (const y of [0.35, 0.85, 1.35, 1.85]) brick(o, -1.05, 0.59, y, y + 0.035, -3.24, -2.92, teak);
    for (let k = 0; k < 4; k++) for (let n = 0; n < 5; n++) folded(o, -0.82 + k * 0.38, 0.385 + n * 0.036, -3.07, 0.32, 0.28, [white, blue, coral, cream][(k + (n > 2 ? 1 : 0)) % 4]);
    for (let k = 0; k < 11; k++) { const x = -0.92 + k * 0.14; turned(o, x, -3.06, [[0.034, 0.885], [0.036, 0.9], [0.036, 1.06], [0.014, 1.11], [0.014, 1.13]], blue, 9); turned(o, x, -3.06, [[0.017, 1.125], [0.017, 1.15], [0.001, 1.151]], white, 8); }
    for (let k = 0; k < 6; k++) { const x = -0.86 + k * 0.26, h = 0.16 + 0.05 * (k % 3); turned(o, x, -3.06, [[0.07, 1.385], [0.074, 1.4], [0.074, 1.385 + h], [0.06, 1.4 + h]], [dark, coral, slate][k % 3], 12); turned(o, x, -3.06, [[0.076, 1.385 + h], [0.076, 1.42 + h], [0.001, 1.422 + h]], [cream, slate, coral][k % 3], 12); }
    brick(o, 0.82, 1.14, 0, 0.98, -3.2, -2.88, white); turned(o, 0.98, -3.04, [[0.05, 0.98], [0.07, 1.0], [0.135, 1.06], [0.135, 1.36], [0.12, 1.4], [0.001, 1.41]], blue, 16); brick(o, 0.9, 0.93, 0.76, 0.8, -2.88, -2.84, blue); brick(o, 1.02, 1.05, 0.76, 0.8, -2.88, -2.84, coral);
  });
}

/// Twelve lockers in two rows, one left open.
function lockers() {
  const dye = new Dye(), body = dye.of('#33474b'), door = [dye.of('#3f7f84'), dye.of('#397579')], dark = dye.of('#18252a'), metal = dye.of(SATIN), towel = dye.of(CREAM), coral = dye.of(CORAL);
  return model(dye.list, o => {
    brick(o, -1.24, 1.24, 0, 0.1, -0.26, 0.2, dark); brick(o, -1.24, 1.24, 0.1, 1.94, -0.27, -0.24, body); brick(o, -1.24, 1.24, 1.92, 1.96, -0.27, 0.23, body);
    for (let k = 0; k <= 6; k++) brick(o, -1.24 + k * 0.41 - 0.008, -1.24 + k * 0.41 + 0.012, 0.1, 1.94, -0.26, 0.215, body);
    brick(o, -1.24, 1.24, 1.005, 1.03, -0.26, 0.215, body); brick(o, -1.24, 1.24, 0.1, 0.12, -0.26, 0.215, body);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) {
      const a = -1.222 + k * 0.41, b = a + 0.386, y = 0.125 + r * 0.91, open = r === 1 && k === 2;
      if (open) { brick(o, a, a + 0.018, y, y + 0.87, 0.2, 0.58, door[0]); for (let n = 0; n < 3; n++) folded(o, a + 0.19, y + 0.02 + n * 0.04, -0.03, 0.28, 0.3, n === 1 ? coral : towel); continue; }
      brick(o, a, b, y, y + 0.87, 0.2, 0.222, door[(r + k) % 2]);
      for (let n = 0; n < 4; n++) brick(o, a + 0.09, b - 0.09, y + 0.72 + n * 0.028, y + 0.732 + n * 0.028, 0.221, 0.2245, dark);
      rod(o, [[b - 0.05, y + 0.38, 0.235, 0.008], [b - 0.05, y + 0.5, 0.235, 0.008]], metal, 6);
      if ((k * 5 + r) % 3 === 0) { brick(o, b - 0.066, b - 0.034, y + 0.3, y + 0.34, 0.222, 0.24, metal); }
    }
    folded(o, 0.6, 1.965, -0.04, 0.4, 0.34, towel); lump(o, -0.7, 2.08, -0.02, 0.24, 0.13, 0.14, coral, 7, 14); rod(o, [[-0.86, 2.14, -0.02, 0.012], [-0.7, 2.28, -0.02, 0.012], [-0.54, 2.14, -0.02, 0.012]], dark, 6);
  });
}

/// A plain bench to sit on.
const seat = () => { const dye = new Dye(), teak = dye.of(TEAK), dark = dye.of(STEEL); return model(dye.list, o => {
  for (let k = 0; k < 4; k++) brick(o, -0.8, 0.8, 0.41, 0.448, -0.17 + k * 0.088, -0.09 + k * 0.088, teak);
  for (const x of [-0.6, 0.6]) { tube(o, [x, 0, -0.15], [x, 0.41, -0.15], 0.045, dark); tube(o, [x, 0, 0.15], [x, 0.41, 0.15], 0.045, dark); tube(o, [x, 0.38, -0.15], [x, 0.38, 0.15], 0.045, dark); }
}); };

/// The running belt, its rails, the console before one.
function treadmill() {
  const dye = new Dye(), dark = dye.of(STEEL), belt = dye.of('#17191b'), line = dye.of('#3a3f43'), side = dye.of('#c9cfd2'), metal = dye.of(SATIN), slate = dye.of('#121719'), glow = dye.of('#6fd0b4'), amber = dye.of('#f0b64e'), coral = dye.of(CORAL);
  return model(dye.list, o => {
    brick(o, -0.36, 0.36, 0.05, 0.125, -0.95, 0.72, dark); brick(o, -0.24, 0.24, 0.125, 0.145, -0.93, 0.62, belt);
    for (let k = 0; k < 11; k++) brick(o, -0.235, 0.235, 0.145, 0.1465, -0.88 + k * 0.14, -0.866 + k * 0.14, line);
    for (const s of [-1, 1]) {
      brick(o, s * 0.31 - 0.05, s * 0.31 + 0.05, 0.12, 0.168, -0.93, 0.62, side); rod(o, [[s * 0.24, 0.1, -0.95, 0.045], [s * 0.36, 0.1, -0.95, 0.045]], belt, 10);
      rod(o, [[s * 0.4, 0.06, 0.62, 0.032], [s * 0.4, 1.06, 0.78, 0.028]], metal, 9); rod(o, [[s * 0.4, 0.98, 0.76, 0.02], [s * 0.4, 0.98, 0.2, 0.02], [s * 0.4, 0.9, 0.12, 0.02]], dark, 8);
      turned(o, s * 0.3, 0.7, [[0.05, 0], [0.05, 0.05]], belt, 10);
    }
    lump(o, 0, 0.13, 0.68, 0.37, 0.09, 0.13, dark, 7, 18);
    rod(o, [[-0.41, 1.04, 0.78, 0.024], [0.41, 1.04, 0.78, 0.024]], dark, 8);
    const at = (x, v, out = 0) => [x, 1.02 + v * 0.34 + out * 0.5, 0.74 + v * 0.16 - out];
    quad(o, at(0.38, 0), at(-0.38, 0), at(-0.36, 1), at(0.36, 1), dark); quad(o, at(-0.38, 0, -0.045), at(0.38, 0, -0.045), at(0.36, 1, -0.045), at(-0.36, 1, -0.045), dark);
    for (const s of [-1, 1]) quad(o, at(s * 0.38, 0), at(s * 0.38, 0, -0.045), at(s * 0.36, 1, -0.045), at(s * 0.36, 1), dark);
    quad(o, at(0.27, 0.3, 0.003), at(-0.27, 0.3, 0.003), at(-0.27, 0.92, 0.003), at(0.27, 0.92, 0.003), slate);
    for (let k = 0; k < 14; k++) { const x = 0.24 - k * 0.036, h = 0.16 + 0.3 * Math.abs(Math.sin(k * 0.5)); quad(o, at(x, 0.36, 0.005), at(x - 0.026, 0.36, 0.005), at(x - 0.026, 0.36 + h, 0.005), at(x, 0.36 + h, 0.005), k > 9 ? amber : glow); }
    for (const [x, c] of [[0.2, metal], [0.1, metal], [0, coral], [-0.1, metal], [-0.2, metal]]) quad(o, at(x + 0.03, 0.08, 0.004), at(x - 0.03, 0.08, 0.004), at(x - 0.03, 0.22, 0.004), at(x + 0.03, 0.22, 0.004), c);
    turned(o, 0.45, 0.5, [[0.034, 0.93], [0.036, 0.94], [0.036, 1.1], [0.02, 1.13]], glow, 9);                          // a bottle in its holder
  });
}

/// The bench press: the bench along z, its head at -z, two uprights and their hooks, spare weights behind.
function bench() {
  const dye = new Dye(), dark = dye.of(STEEL), grey = dye.of('#c3c9cc'), skin = dye.of(SEAT), seam = dye.of('#1a2127'), metal = dye.of(SATIN), cream = dye.of('#efe9dc'), colours = PLATES.map(p => dye.of(p[3]));
  return model(dye.list, o => {
    pad(o, 0, 0.405, -0.44, 0.3, 0.085, 1.16, skin); brick(o, -0.13, 0.13, 0.35, 0.372, -1.0, 0.12, seam); for (const z of [-0.8, -0.44, -0.08]) brick(o, -0.134, 0.134, 0.4495, 0.4525, z - 0.004, z + 0.004, seam);
    tube(o, [0, 0.33, -1.0], [0, 0.33, 0.1], 0.06, dark); tube(o, [0, 0.03, 0.06], [0, 0.33, 0.06], 0.06, dark); tube(o, [-0.24, 0.035, 0.06], [0.24, 0.035, 0.06], 0.06, dark); tube(o, [0, 0.035, 0.06], [0, 0.035, -0.62], 0.05, dark); tube(o, [-0.62, 0.035, -0.62], [0.62, 0.035, -0.62], 0.06, dark);
    for (const s of [-1, 1]) {
      tube(o, [s * 0.57, 0.02, -0.62], [s * 0.57, 1.3, -0.56], 0.065, grey); tube(o, [s * 0.57, 0.035, -0.95], [s * 0.57, 0.035, -0.28], 0.06, dark); tube(o, [s * 0.57, 0.5, -0.6], [s * 0.57, 0.04, -0.9], 0.045, dark);
      rod(o, [[s * 0.57, 1.115, -0.55, 0.02], [s * 0.57, 1.115, -0.455, 0.02], [s * 0.57, 1.165, -0.43, 0.02]], metal, 7);                // the hook the bar lies in
      rod(o, [[s * 0.57, 0.8, -0.56, 0.016], [s * 0.57, 0.8, -0.42, 0.016]], metal, 7); for (let k = 0; k < 7; k++) brick(o, s * 0.57 - 0.012, s * 0.57 + 0.012, 0.62 + k * 0.08, 0.642 + k * 0.08, -0.553 + k * 0.0045, -0.549 + k * 0.0045, dark);
      rod(o, [[s * 0.57, 0.42, -0.6, 0.02], [s * 0.86, 0.42, -0.6, 0.02]], metal, 8);
      let x = 0.62; for (const p of s > 0 ? [2, 3] : [1, 2]) { const [, r, thick] = PLATES[p]; disc(o, s > 0 ? x : -x - thick, s > 0 ? x + thick : -x, 0.42, -0.6, r, colours[p], cream, metal); x += thick + 0.004; }
    }
    tube(o, [-0.57, 0.24, -0.6], [0.57, 0.24, -0.6], 0.05, dark);
  });
}

/// The tall pulley: a seat, pads that hold the thighs, a tower of weights ahead.
function pulley() {
  const dye = new Dye(), dark = dye.of(STEEL), grey = dye.of('#c3c9cc'), skin = dye.of(SEAT), metal = dye.of(SATIN), stack = dye.of('#1f2225'), cream = dye.of('#efe9dc'), cage = dye.of('#5d6d72');
  return model(dye.list, o => {
    pad(o, 0, 0.455, 0.02, 0.36, 0.09, 0.36, skin); tube(o, [0, 0.04, 0.05], [0, 0.42, 0.05], 0.07, dark); tube(o, [0, 0.035, -0.3], [0, 0.035, 1.02], 0.07, dark); for (const z of [-0.28, 1.0]) tube(o, [-0.34, 0.035, z], [0.34, 0.035, z], 0.07, dark);
    for (const s of [-1, 1]) rod(o, [[s * 0.06, 0.66, 0.36, 0.062], [s * 0.25, 0.66, 0.36, 0.062]], skin, 12); rod(o, [[-0.27, 0.66, 0.36, 0.018], [0.27, 0.66, 0.36, 0.018]], metal, 7); tube(o, [0, 0.66, 0.36], [0, 0.3, 0.62], 0.05, grey); tube(o, [0, 0.3, 0.62], [0, 0.04, 0.62], 0.05, grey);
    tube(o, [0, 0.03, 0.9], [0, 2.32, 0.9], 0.08, grey); tube(o, [0, 2.3, 0.95], [0, 2.3, 0.1], 0.07, grey);
    for (const z of [0.13, 0.86]) { for (const s of [-1, 1]) brick(o, s * 0.03 - 0.004, s * 0.03 + 0.004, 2.14, 2.3, z - 0.06, z + 0.06, dark); rod(o, [[-0.022, 2.2, z, 0.06], [0.022, 2.2, z, 0.06]], metal, 14); }
    rod(o, [[0, 2.26, 0.14, 0.005], [0, 2.26, 0.85, 0.005]], stack, 4); rod(o, [[0, 2.2, 1.02, 0.005], [0, 0.8, 1.02, 0.005]], stack, 4);
    for (const s of [-1, 1]) { rod(o, [[s * 0.12, 0.05, 1.02, 0.012], [s * 0.12, 2.16, 1.02, 0.012]], metal, 7); tube(o, [s * 0.22, 0.03, 1.02], [s * 0.22, 2.2, 1.02], 0.05, cage); } tube(o, [-0.22, 2.2, 1.02], [0.22, 2.2, 1.02], 0.05, cage);
    for (let k = 0; k < 9; k++) { brick(o, -0.17, 0.17, 0.08 + k * 0.056, 0.13 + k * 0.056, 0.95, 1.09, stack); brick(o, -0.015, 0.015, 0.096 + k * 0.056, 0.114 + k * 0.056, 0.944, 0.95, cream); }
  });
}

/// The leg machine: a seat with its back, handles, the pivot at the knee, the weights behind one.
function legs() {
  const dye = new Dye(), dark = dye.of(STEEL), grey = dye.of('#c3c9cc'), skin = dye.of(SEAT), metal = dye.of(SATIN), stack = dye.of('#1f2225'), cream = dye.of('#efe9dc'), cage = dye.of('#5d6d72');
  return model(dye.list, o => {
    pad(o, 0, 0.475, 0.14, 0.42, 0.1, 0.5, skin); const back = [0, 0.86, -0.28]; for (let k = 0; k < 5; k++) pad(o, 0, 0.6 + k * 0.13, -0.2 - k * 0.035, 0.38, 0.16, 0.09, skin);
    tube(o, [0, 0.42, 0.1], [0, 0.04, 0.1], 0.07, dark); tube(o, [0, 0.42, -0.2], [0, 1.18, -0.42], 0.06, grey); tube(o, [0, 0.42, -0.2], [0, 0.42, 0.3], 0.06, dark); tube(o, [0, 0.035, -0.95], [0, 0.035, 0.42], 0.07, dark); for (const z of [-0.93, 0.4]) tube(o, [-0.32, 0.035, z], [0.32, 0.035, z], 0.07, dark);
    for (const s of [-1, 1]) { rod(o, [[s * 0.2, 0.44, 0.0, 0.016], [s * 0.29, 0.5, 0.0, 0.016], [s * 0.29, 0.53, 0.08, 0.018], [s * 0.29, 0.53, -0.08, 0.018]], dark, 7); rod(o, [[s * 0.24, 0.5, 0.42, 0.05], [s * 0.28, 0.5, 0.42, 0.05]], grey, 14); }
    for (const s of [-1, 1]) { rod(o, [[s * 0.12, 0.05, -0.8, 0.012], [s * 0.12, 1.36, -0.8, 0.012]], metal, 7); tube(o, [s * 0.22, 0.03, -0.8], [s * 0.22, 1.42, -0.8], 0.05, cage); } tube(o, [-0.22, 1.42, -0.8], [0.22, 1.42, -0.8], 0.05, cage);
    for (let k = 0; k < 9; k++) { brick(o, -0.17, 0.17, 0.08 + k * 0.056, 0.13 + k * 0.056, -0.87, -0.73, stack); brick(o, -0.015, 0.015, 0.096 + k * 0.056, 0.114 + k * 0.056, -0.876, -0.87, cream); }
    return back;
  });
}
/// The part of the leg machine that swings, hung from the knee: straight down when it rests.
const shin = () => { const dye = new Dye(), grey = dye.of('#c3c9cc'), skin = dye.of(SEAT), metal = dye.of(SATIN); return model(dye.list, o => {
  for (const s of [-1, 1]) tube(o, [s * 0.255, 0, 0], [s * 0.255, -0.36, 0.09], 0.045, grey);
  rod(o, [[-0.27, -0.36, 0.09, 0.016], [0.27, -0.36, 0.09, 0.016]], metal, 7); for (const s of [-1, 1]) rod(o, [[s * 0.04, -0.36, 0.09, 0.055], [s * 0.21, -0.36, 0.09, 0.055]], skin, 12);
}); };

/// The lifting platform: boards between two rubber sides.
const platform = () => { const dye = new Dye(), wood = [dye.of('#b98d58'), dye.of('#ad8150'), dye.of('#c49a66')], side = dye.of('#202326'), frame = dye.of('#b8573f'); return model(dye.list, o => {
  for (let k = 0; k < 9; k++) brick(o, -0.61 + k * 0.1356, -0.61 + k * 0.1356 + 0.133, 0.0, 0.043, -0.9, 0.9, wood[Math.floor(chance(k * 3) * 3)]);
  for (const s of [-1, 1]) brick(o, s * 0.95 - 0.32, s * 0.95 + 0.32, 0, 0.045, -0.9, 0.9, side);
  for (const z of [-0.93, 0.93]) brick(o, -1.3, 1.3, 0, 0.05, z - 0.03, z + 0.03, frame); for (const s of [-1, 1]) brick(o, s * 1.3 - 0.03, s * 1.3 + 0.03, 0, 0.05, -0.96, 0.96, frame);
}); };

/// Spare weights on their tree.
const plates = () => { const dye = new Dye(), dark = dye.of(STEEL), metal = dye.of(SATIN), cream = dye.of('#efe9dc'), colours = PLATES.map(p => dye.of(p[3])); return model(dye.list, o => {
  for (const s of [-1, 1]) { tube(o, [0, 0.04, s * 0.32], [0, 1.18, s * 0.05], 0.06, dark); }
  tube(o, [0, 0.04, -0.34], [0, 0.04, 0.34], 0.06, dark); tube(o, [-0.24, 0.04, -0.3], [0.24, 0.04, -0.3], 0.06, dark); tube(o, [-0.24, 0.04, 0.3], [0.24, 0.04, 0.3], 0.06, dark);
  for (const [y, z, p, n] of [[0.34, 0.24, 0, 2], [0.34, -0.24, 1, 2], [0.84, 0.13, 2, 2], [0.8, -0.14, 3, 3]]) for (const s of [-1, 1]) { rod(o, [[s * 0.02, y, z, 0.022], [s * 0.27, y, z, 0.022]], metal, 8); const [, r, thick] = PLATES[p]; let x = 0.05; for (let k = 0; k < n - (s > 0 ? 0 : 1); k++) { disc(o, s > 0 ? x : -x - thick, s > 0 ? x + thick : -x, y, z, r, colours[p], cream, metal); x += thick + 0.004; } }
}); };

/// The dumbbells: three shelves, from the lightest to the heaviest.
const rack = () => { const dye = new Dye(), dark = dye.of(STEEL), metal = dye.of(SATIN), rubber = dye.of(RUBBER), marks = ['#3b8a55', '#d9a52b', CORAL].map(h => dye.of(h)); return model(dye.list, o => {
  for (const s of [-1, 1]) { tube(o, [s * 1.12, 0, -0.22], [s * 1.12, 1.12, -0.12], 0.07, dark); tube(o, [s * 1.12, 0.04, -0.25], [s * 1.12, 0.04, 0.34], 0.07, dark); }
  [[0.98, 5, 7], [0.62, 10, 6], [0.24, 18, 5]].forEach(([y, kg, n], r) => {
    for (const [dy, dz] of [[0.02, -0.09], [-0.045, 0.1]]) tube(o, [-1.12, y + dy, r * 0.08 + dz], [1.12, y + dy, r * 0.08 + dz], 0.045, metal);
    for (const s of [-1, 1]) tube(o, [s * 1.12, y - 0.01, -0.16], [s * 1.12, y - 0.05, r * 0.08 + 0.14], 0.05, dark);
    for (let k = 0; k < n; k++) { const x = -0.98 + (k + 0.5) * 1.96 / n, spun = [], w = kg + k * 1.5; bell(spun, 0, 0, 0, w, rubber, marks[r], metal); for (let i = 0; i < spun.length; i += 7) o.push(x + spun[i + 2], y + 0.075 + 0.0016 * w + spun[i + 1] - spun[i] * 0.33, r * 0.08 + spun[i] * 0.94, spun[i + 5], spun[i + 4] - spun[i + 3] * 0.33, spun[i + 3], spun[i + 6]); }
  });
}); };

/// Three mats, a rolled one, a foam roller, two kettlebells and a leather ball.
const mats = () => { const dye = new Dye(), colours = ['#7a4f86', '#2f7f84', '#c97a3a'].map(h => dye.of(h)), edge = ['#653f70', '#276a6f', '#ad662f'].map(h => dye.of(h)), dark = dye.of(RUBBER), tan = dye.of('#9a6438'), foam = dye.of('#3a8f96'), metal = dye.of(SATIN); return model(dye.list, o => {
  [-1.7, 0, 1.7].forEach((x, k) => { brick(o, x - 0.35, x + 0.35, 0.023, 0.036, -0.95, 0.95, colours[k]); for (const s of [-1, 1]) brick(o, x + s * 0.33 - 0.006, x + s * 0.33 + 0.006, 0.036, 0.0368, -0.93, 0.93, edge[k]); for (const z of [-0.9, 0.9]) brick(o, x - 0.33, x + 0.33, 0.036, 0.0368, z - 0.005, z + 0.005, edge[k]); });
  rod(o, [[2.42, 0.1, 0.2, 0.078], [2.42, 0.1, 0.9, 0.078]], colours[2], 16); rod(o, [[2.42, 0.1, 0.195, 0.05], [2.42, 0.1, 0.19, 0.05]], edge[2], 12); rod(o, [[2.4, 0.095, -0.55, 0.072], [2.4, 0.095, -0.1, 0.072]], foam, 14);
  for (const [x, z, r] of [[-2.5, 0.6, 0.1], [-2.48, 0.32, 0.085]]) { lump(o, x, r + 0.02, z, r, r * 0.98, r, dark, 9, 16); rod(o, [[x - r * 0.62, r * 1.6, z, 0.015], [x - r * 0.66, r * 2.35, z, 0.016], [x, r * 2.75, z, 0.017], [x + r * 0.66, r * 2.35, z, 0.016], [x + r * 0.62, r * 1.6, z, 0.015]], metal, 7); }
  lump(o, -2.5, 0.16, -0.1, 0.14, 0.14, 0.14, tan, 11, 20);
}); };

/// The wide bar of the pulley, its ends bent down; a metre of cable; a slice of the weights that go up.
const latbar = () => { const dye = new Dye(), metal = dye.of(SATIN), grip = dye.of(RUBBER); return model(dye.list, o => {
  rod(o, [[-0.56, -0.07, 0, 0.0135], [-0.36, 0, 0, 0.0135], [0.36, 0, 0, 0.0135], [0.56, -0.07, 0, 0.0135]], metal, 9); for (const s of [-1, 1]) rod(o, [[s * 0.57, -0.0735, 0, 0.018], [s * 0.37, -0.0035, 0, 0.018]], grip, 9);
  rod(o, [[0, 0, 0, 0.012], [0, 0.07, 0, 0.012]], metal, 7);
}); };
const cable = () => { const dye = new Dye(), c = dye.of('#1f2225'); return model(dye.list, o => rod(o, [[0, 0, 0, 0.006], [0, 1, 0, 0.006]], c, 5)); };
const stack = () => { const dye = new Dye(), c = dye.of('#1f2225'), pin = dye.of(CORAL), cream = dye.of('#efe9dc'); return model(dye.list, o => { for (let k = 0; k < 4; k++) { brick(o, -0.17, 0.17, k * 0.056, 0.05 + k * 0.056, -0.07, 0.07, c); brick(o, -0.015, 0.015, 0.016 + k * 0.056, 0.034 + k * 0.056, -0.076, 0.076, cream); } rod(o, [[0.05, 0.025, -0.12, 0.008], [0.05, 0.025, 0, 0.008]], pin, 6); }); };

export const GYM_WARE = { gym_tile: tile, gym_hall: hall, gym_desk: desk, gym_lockers: lockers, gym_seat: seat, gym_treadmill: treadmill, gym_bench: bench, gym_pulley: pulley, gym_legs: legs, gym_shin: shin, gym_platform: platform, gym_plates: plates, gym_rack: rack, gym_mats: mats, gym_latbar: latbar, gym_cable: cable, gym_stack: stack };
/// What is only made when someone picks it up: `bar_45`, `bell_8`.
export function weight(name) {
  const [, kind, kg] = /^(bar|bell)_(\d{1,3})$/.exec(name) || [];
  return kind === 'bar' ? barbell(+kg) : kind === 'bell' ? dumbbell(+kg) : null;
}
