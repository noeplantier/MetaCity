// Island Story: the bicycle one rides, and those of a promenade: a town bicycle with a low frame, a basket and a rack, of no
// make. Its wheels and its pedals are shapes of their own, so that they turn: `bicycle` says where each of them goes. All
// look along +z; the grips are where the hands of someone on the saddle fall, the pedals under their feet (characters.js, `pedal`).

import { model } from './activities.js';
import { rod, lump } from './refine.js';
import { brick } from './shapes.js';
import { Dye, sheet } from './townware.js';

const TAU = Math.PI * 2, R = 0.33, FRONT = 0.56, BACK = -0.5, CRANK = [0.235, 0.03], ARM = 0.125, LIGHT_FROM = 34;
/// Radians of pedalling for a metre of road, and turns of the wheel for one of the pedals.
export const CADENCE = 1.35, GEAR = 1 / (R * CADENCE);
/// Where the rider sits: metres ahead of the middle, and above the ground.
export const SADDLE = [-0.24, 0.93];

/// `model` with the colours of `own` kept; all the others take the copy's own.
function painted(dye, own, build) {
  const parts = [], m = model(dye.list, o => { build(o); for (let i = 6; i < o.length; i += 7) parts.push(o[i]); });
  parts.forEach((part, i) => { m.color[i * 4 + 3] = own.has(part) ? 0 : 5 / 8; });
  return m;
}

/// A round bar bent into a circle in the plane of the wheel, or a part of one.
function hoop(o, r, thick, part, n, k, y = 0, z = 0, from = 0, to = TAU, flat = 1) {
  const at = (i, j) => { const a = from + (to - from) * i / n, b = j / k * TAU, c = Math.cos(b), s = Math.sin(b), q = r + c * thick; return [s * thick * flat, y + Math.sin(a) * q, z + Math.cos(a) * q, s / flat, Math.sin(a) * c, Math.cos(a) * c, part]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) o.push(...at(i, j), ...at(i + 1, j), ...at(i + 1, j + 1), ...at(i, j), ...at(i + 1, j + 1), ...at(i, j + 1));
}

function wheel() {
  const dye = new Dye(), tyre = dye.of('#1b1b1d'), steel = dye.of('#a9adb2');
  return painted(dye, new Set([tyre, steel]), o => {
    hoop(o, R - 0.021, 0.021, tyre, 32, 7); hoop(o, R - 0.047, 0.010, steel, 32, 5, 0, 0, 0, TAU, 1.5);
    rod(o, [[-0.05, 0, 0, 0.014], [0.05, 0, 0, 0.014]], steel, 8); for (const x of [-0.028, 0.028]) rod(o, [[x - 0.003, 0, 0, 0.026], [x + 0.003, 0, 0, 0.026]], steel, 10);
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, b = a + (i % 4 < 2 ? 0.32 : -0.32), x = i % 2 ? 0.026 : -0.026; rod(o, [[x, Math.sin(b) * 0.024, Math.cos(b) * 0.024, 0.0022], [x * 0.2, Math.sin(a) * (R - 0.05), Math.cos(a) * (R - 0.05), 0.0022]], steel, 3); }
  });
}

/// The pedals: the left one (+x) points back when nothing has turned yet.
function crank() {
  const dye = new Dye(), steel = dye.of('#9a9ea3'), rubber = dye.of('#26262a');
  return painted(dye, new Set([steel, rubber]), o => {
    hoop(o, 0.075, 0.006, steel, 20, 4); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; rod(o, [[0, 0, 0, 0.006], [0, Math.sin(a) * 0.075, Math.cos(a) * 0.075, 0.006]], steel, 4); }
    rod(o, [[-0.075, 0, 0, 0.012], [0.075, 0, 0, 0.012]], steel, 8);
    for (const s of [-1, 1]) { rod(o, [[s * 0.07, 0, 0, 0.012], [s * 0.078, 0, -s * ARM, 0.009]], steel, 6); rod(o, [[s * 0.078, 0, -s * ARM, 0.007], [s * 0.19, 0, -s * ARM, 0.007]], steel, 5); for (const d of [-0.028, 0.028]) rod(o, [[s * 0.095, 0, -s * ARM + d, 0.012], [s * 0.185, 0, -s * ARM + d, 0.012]], rubber, 6); }
  });
}

function frame() {
  const dye = new Dye(), paint = dye.of('#ffffff'), steel = dye.of('#a9adb2'), leather = dye.of('#5a3520'), rubber = dye.of('#26262a'), cane = dye.of('#b88f58'), dark = dye.of('#94703f'), red = dye.of('#c22a20'), glass = dye.of('#efe9d6');
  const [cy, cz] = CRANK, foot = [0, cy, cz], top = [0, 0.80, -0.215], head = [0, 0.93, 0.375], low = [0, 0.74, 0.43];
  return painted(dye, new Set([steel, leather, rubber, cane, dark, red, glass]), o => {
    const tube = (points, r, part = paint, sides = 8) => rod(o, points.map(p => [...p, r]), part, sides);
    tube([foot, [0, 0.33, 0.13], [0, 0.52, 0.29], low], 0.019); tube([[0, 0.45, -0.045], [0, 0.50, 0.12], [0, 0.66, 0.29], [0, 0.84, 0.40]], 0.015); tube([foot, top], 0.018); tube([low, head], 0.023);
    for (const s of [-1, 1]) {
      tube([[s * 0.02, 0.72, 0.435], [s * 0.05, 0.69, 0.447], [s * 0.055, 0.50, 0.50], [s * 0.055, R, FRONT]], 0.011, paint, 6);
      tube([[s * 0.03, cy, cz - 0.03], [s * 0.055, 0.29, -0.25], [s * 0.06, R, BACK]], 0.010, paint, 6); tube([[s * 0.018, 0.76, -0.20], [s * 0.06, R, BACK]], 0.008, paint, 6);
      tube([[s * 0.06, R, BACK], [s * 0.07, 0.71, -0.60]], 0.005, steel, 5); tube([[s * 0.07, 0.715, -0.28], [s * 0.07, 0.715, -0.72]], 0.006, steel, 5);
      // the bar sweeps back to the hands
      tube([[0, 1.085, 0.445], [s * 0.10, 1.10, 0.475], [s * 0.20, 1.125, 0.475], [s * 0.225, 1.128, 0.43], [s * 0.20, 1.122, 0.34]], 0.0105, steel, 7); tube([[s * 0.219, 1.127, 0.415], [s * 0.198, 1.121, 0.325]], 0.0165, leather, 8);
    }
    for (const z of [-0.34, -0.46, -0.58, -0.70]) tube([[-0.07, 0.718, z], [0.07, 0.718, z]], 0.005, steel, 5);
    tube([top, [0, 0.885, -0.24]], 0.012, steel); tube([head, [0, 1.09, 0.435]], 0.012, steel);
    // the mudguards, and the case of the chain
    for (const [z, from, to] of [[FRONT, 0.55, 2.7], [BACK, 0.25, 3.0]]) sheet(o, (u, v) => { const a = from + (to - from) * u, r = R + 0.026 - 0.012 * (v * 2 - 1) ** 2; return [(v - 0.5) * 0.058, R + Math.sin(a) * r, z + Math.cos(a) * r]; }, 16, 2, () => paint);
    sheet(o, (u, v) => { const wide = 0.055 + 0.035 * (1 - u), z = cz + 0.05 - u * 0.60; return [0.052, cy + (R - cy) * u + (v - 0.5) * 2 * wide, z]; }, 6, 2, () => paint);
    // the saddle: broad at the back, narrow between the legs
    sheet(o, (u, v) => { const w = 0.028 + 0.078 * Math.min(1, u * 1.5) ** 1.6, a = (v * 2 - 1) * 1.45; return [Math.sin(a) * w, 0.905 + 0.028 * Math.cos(a) + 0.018 * (u - 0.4) ** 2, -0.09 - u * 0.25]; }, 9, 8, () => leather);
    lump(o, 0, 0.905, -0.315, 0.098, 0.026, 0.05, leather, 5, 9);
    // the basket, woven, wider at its rim
    const wall = (u, v) => { const t = u * 4, k = Math.min(3, Math.floor(t)), f = t - k, w = 0.125 + 0.035 * v, d = 0.095 + 0.03 * v, [x, z] = [[-w + 2 * w * f, d], [w, d - 2 * d * f], [w - 2 * w * f, -d], [-w, -d + 2 * d * f]][k]; return [x, 0.80 + 0.2 * v, 0.63 + z]; };
    sheet(o, wall, 24, 6, (u, v) => ((Math.floor(u * 24) + Math.floor(v * 6)) % 2 ? cane : dark)); sheet(o, (u, v) => [(u - 0.5) * 0.25, 0.80, 0.63 + (v - 0.5) * 0.19], 5, 4, (u, v) => ((Math.floor(u * 5) + Math.floor(v * 4)) % 2 ? cane : dark));
    tube(Array.from({ length: 25 }, (_, i) => wall(Math.min(0.9999, i / 24), 1)), 0.008, dark, 5); tube([[0, 0.93, 0.385], [0, 0.90, 0.51]], 0.008, steel, 5);
    lump(o, 0, 0.70, 0.52, 0.034, 0.034, 0.028, steel, 5, 9); lump(o, 0, 0.70, 0.535, 0.028, 0.028, 0.020, glass, 4, 9); lump(o, 0, 0.60, -0.845, 0.022, 0.022, 0.01, red, 4, 8); lump(o, 0.085, 1.125, 0.47, 0.018, 0.016, 0.018, steel, 4, 8);
  });
}

function far() {
  const dye = new Dye(), paint = dye.of('#ffffff'), dark = dye.of('#1f1f22'), cane = dye.of('#a8824c'), leather = dye.of('#5a3520');
  return painted(dye, new Set([dark, cane, leather]), o => {
    for (const z of [FRONT, BACK]) hoop(o, R - 0.022, 0.024, dark, 12, 3, R, z);
    const tube = (a, b, r = 0.022, part = paint) => rod(o, [[...a, r], [...b, r]], part, 3);
    tube([0, 0.24, 0.03], [0, 0.74, 0.43]); tube([0, 0.24, 0.03], [0, 0.88, -0.24]); tube([0, 0.80, -0.21], [0, R, BACK], 0.014); tube([0, 0.24, 0.03], [0, R, BACK], 0.014); tube([0, 1.08, 0.43], [0, R, FRONT], 0.018); tube([-0.21, 1.12, 0.42], [0.21, 1.12, 0.42], 0.014, dark);
    brick(o, -0.14, 0.14, 0.80, 1.0, 0.52, 0.74, cane); brick(o, -0.08, 0.08, 0.89, 0.93, -0.35, -0.1, leather);
  });
}

export const BICYCLE = { ride_bike: frame, ride_wheel: wheel, ride_crank: crank, ride_bike_far: far };

/// What to draw for one bicycle: its place, its heading `h`, how it leans; `turned`, how far its pedals have gone round;
/// `away`, metres from the eye.
export function bicycle({ x, y, z, h, roll = 0, pitch = 0, turned = 0, accent, away = 0, shade }) {
  const yaw = h + Math.PI, body = { x, y, z, yaw, roll, pitch, accent, shade };
  if (away > LIGHT_FROM) return [{ name: 'ride_bike_far', ...body }];
  const sin = Math.sin(h), cos = Math.cos(h), cp = Math.cos(pitch), sp = Math.sin(pitch), part = (name, up, on, spin) => {
    const v = up * cp - on * sp, f = up * sp + on * cp, side = Math.sin(roll) * v;
    return { name, x: x + sin * f + cos * side, y: y + Math.cos(roll) * v, z: z - cos * f + sin * side, yaw, roll, pitch: pitch + spin, accent };
  };
  return [{ name: 'ride_bike', ...body }, part('ride_wheel', R, FRONT, (turned * GEAR) % TAU), part('ride_wheel', R, BACK, (turned * GEAR) % TAU), part('ride_crank', ...CRANK, turned % TAU)];
}
