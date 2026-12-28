// The cats of Bali, for the Island Story: their body, modelled the way the dogs are (dogform.js) on the same twenty-nine
// bones: a round skull and next to no muzzle, big upright ears, a long supple trunk on short legs, a long tail, or the
// short kinked one so many cats have here. Also the postures only a cat has. Its coat and its day are cats.js.
// Drawn at twice its size, so that it asks for no finer grid than a dog. This file is also the worker that makes the meshes.

import { BONE, apart, boneOf, clamp, ease, field, lines, nursery, skinOf, tailor } from './dogform.js';

export const REST = {
  pelvis: [0, 0.405, -0.225], chest: [0, 0.405, -0.03], neck: [0, 0.425, 0.170], head: [0, 0.540, 0.290], jaw: [0, 0.528, 0.350], tongue: [0, 0.520, 0.385],
  tail: [0, 1, 2, 3, 4].map(i => [0, 0.430 + i * 0.012, -0.300 - i * 0.092]), tip: [0, 0.490, -0.760], ear: [0.040, 0.612, 0.300],
  front: [[0.050, 0.410, 0.128], [0.064, 0.262, 0.100], [0.058, 0.100, 0.120], [0.058, 0.020, 0.150]],
  hind: [[0.050, 0.385, -0.222], [0.074, 0.268, -0.142], [0.060, 0.130, -0.268], [0.060, 0.020, -0.230]],
};
export const COAT = 0, EYE = 1, TONGUE = 2, EAR = 3, JAW = 5, WHISKER = 6;
/// The long tail, the short kinked one, and a kitten.
export const BUILDS = { panjang: { girth: 1, skull: 1, tail: 5, fur: 1 }, buntut: { girth: 1.04, skull: 1, tail: 2, fur: 1.05 }, anak: { girth: 0.96, skull: 1.18, tail: 4, fur: 1.3 } };
export const EYES = [0.0282, 0.5600, 0.3585, 0.0148];      // the left one: across, up, ahead, how big

function masses({ girth: g, skull: s, tail }) {
  const list = [], add = (a, b, ra, rb, k, on, more = {}) => list.push({ a, b, ra, rb, k, on: typeof on === 'function' ? on : () => on, flat: 1, ...more });
  const P = 'pelvis', C = 'chest', N = 'neck', H = 'head', both = (p, q, from = 0.2, to = 0.8) => t => { const f = ease(from, to, t); return [[p, 1 - f], [q, f]]; };
  add([0, 0.374, 0.140], [0, 0.376, 0.015], 0.082 * g, 0.089 * g, 0.03, [[C, 1]], { flat: 0.82 });
  add([0, 0.376, 0.015], [0, 0.386, -0.135], 0.089 * g, 0.085 * g, 0.03, both(C, P, 0, 1), { flat: 0.9 });
  add([0, 0.386, -0.135], [0, 0.386, -0.250], 0.085 * g, 0.071 * g, 0.03, [[P, 1]], { flat: 0.92 });
  add([0, 0.442, 0.115], [0, 0.438, 0.030], 0.028, 0.024, 0.05, [[C, 1]]);
  add([0, 0.372, 0.200], [0, 0.345, 0.180], 0.042 * g, 0.038 * g, 0.05, [[C, 1]]);
  add([0, 0.412, 0.160], [0, 0.520, 0.272], 0.068 * g, 0.052, 0.05, t => (t < 0.4 ? both(C, N, 0, 0.4)(t) : both(N, H, 0.68, 1)(t)), { flat: 0.9 });
  // the head: a ball, wide cheeks, two pads for the whiskers and a small nose
  add([0, 0.566, 0.292], [0, 0.562, 0.330], 0.0610 * s, 0.0560 * s, 0.03, [[H, 1]], { flat: 1.08 });
  add([0.034 * s, 0.536, 0.312], [0.030 * s, 0.532, 0.344], 0.0350 * s, 0.0290 * s, 0.03, [[H, 1]], { pair: true });
  add([0, 0.548, 0.352], [0, 0.537, 0.386], 0.0290, 0.0190, 0.026, [[H, 1]]);
  add([0.0130, 0.5290, 0.380], [0.0118, 0.5275, 0.391], 0.0168, 0.0150, 0.010, [[H, 1]], { pair: true });
  add([0.0230, 0.5850, 0.338], [0.0150, 0.5840, 0.347], 0.0130, 0.0110, 0.02, [[H, 1]], { pair: true });
  add([0, 0.5450, 0.3985], [0, 0.5430, 0.4015], 0.0078, 0.0066, 0.006, [[H, 1]], { flat: 1.25 });
  add([0.0285, 0.5600, 0.3650], [0.0325, 0.5600, 0.3760], 0.0132, 0.0132, 0.006, [[H, 1]], { pair: true, cut: true });
  const F = ['f0', 'f1', 'f2', 'fp'], B = ['h0', 'h1', 'h2', 'hp'];
  add([0.046, 0.432, 0.106], [0.058, 0.338, 0.164], 0.033, 0.037, 0.045, both(C, F[0], 0, 1), { pair: true, flat: 0.62 });
  add([0.058, 0.336, 0.162], [0.064, 0.270, 0.110], 0.037, 0.029, 0.03, [[F[0], 1]], { pair: true, flat: 0.8 });
  add([0.064, 0.274, 0.092], [0.064, 0.254, 0.092], 0.0205, 0.018, 0.02, both(F[0], F[1], 0, 1), { pair: true });
  add([0.064, 0.267, 0.105], [0.058, 0.116, 0.121], 0.0255, 0.0170, 0.02, both(F[0], F[1], -0.1, 0.16), { pair: true });
  add([0.058, 0.110, 0.121], [0.058, 0.090, 0.124], 0.0178, 0.0172, 0.012, both(F[1], F[2], 0, 1), { pair: true });
  add([0.058, 0.090, 0.123], [0.058, 0.034, 0.143], 0.0168, 0.0185, 0.012, both(F[2], F[3], 0.45, 1), { pair: true });
  add([0.058, 0.0255, 0.146], [0.058, 0.0215, 0.164], 0.0245, 0.0220, 0.012, [[F[3], 1]], { pair: true, flat: 1.1 });
  for (const [x, z] of [[0.0405, 0.172], [0.0520, 0.180], [0.0640, 0.180], [0.0755, 0.172]]) add([x, 0.0175, z - 0.010], [x, 0.0130, z + 0.003], 0.0098, 0.0090, 0.004, [[F[3], 1]], { pair: true });
  add([0.042, 0.386, -0.214], [0.072, 0.288, -0.162], 0.069, 0.049, 0.045, both(P, B[0], -0.3, 0.55), { pair: true, flat: 0.66 });
  add([0.044, 0.376, -0.262], [0.067, 0.228, -0.214], 0.045, 0.025, 0.04, both(P, B[0], -0.2, 0.5), { pair: true, flat: 0.74 });
  add([0.073, 0.276, -0.146], [0.073, 0.256, -0.152], 0.0365, 0.0335, 0.03, both(B[0], B[1], 0, 1), { pair: true, flat: 0.85 });
  add([0.072, 0.256, -0.160], [0.060, 0.146, -0.256], 0.0325, 0.0175, 0.022, [[B[1], 1]], { pair: true, flat: 0.9 });
  add([0.060, 0.147, -0.281], [0.060, 0.129, -0.272], 0.0118, 0.0165, 0.016, both(B[1], B[2], 0, 1), { pair: true });
  add([0.060, 0.126, -0.267], [0.060, 0.034, -0.240], 0.0168, 0.0175, 0.012, both(B[2], B[3], 0.5, 1), { pair: true });
  add([0.060, 0.0245, -0.236], [0.060, 0.0205, -0.218], 0.0230, 0.0210, 0.012, [[B[3], 1]], { pair: true, flat: 1.1 });
  for (const [x, z] of [[0.0435, -0.209], [0.0545, -0.201], [0.0655, -0.201], [0.0765, -0.209]]) add([x, 0.0165, z - 0.010], [x, 0.0125, z + 0.003], 0.0092, 0.0084, 0.004, [[B[3], 1]], { pair: true });
  const joints = [...REST.tail, REST.tip], thick = [0.0215, 0.0205, 0.0200, 0.0195, 0.0180, 0.0120], T = i => 't' + i;
  add([0, 0.418, -0.262], joints[0], 0.030, thick[0], 0.03, both(P, 't0', 0, 1.6));
  for (let i = 0; i < tail; i++) add(joints[i], joints[i + 1], thick[i], tail < 3 && i === tail - 1 ? 0.024 : thick[i + 1], 0.012, t => (t < 0.5 ? [[i ? T(i - 1) : P, 0.5 - t], [T(i), 0.5 + t]] : [[T(i), 1.5 - t], [T(Math.min(4, i + 1)), t - 0.5]]));
  return list;
}
const jaw = () => [{ a: [0, 0.5160, 0.350], b: [0, 0.5135, 0.3835], ra: 0.0195, rb: 0.0112, k: 0.01, flat: 1.1, on: () => [['jaw', 1]] }];

export function furAt(x, y, z, build = 'panjang') {
  const k = BUILDS[build].fur, tail = z < -0.32 ? ease(-0.32, -0.36, z) : 0, legs = ease(0.26, 0.15, y), head = ease(0.24, 0.31, z) * ease(0.47, 0.53, y), muzzle = ease(0.372, 0.392, z) * (y > 0.48 ? 1 : 0);
  let fur = 0.0100 + 0.0060 * ease(0.36, 0.30, y) * ease(0.24, 0.29, y);
  fur = fur * (1 - tail) + 0.0150 * tail; fur = fur * (1 - legs) + 0.0050 * legs; fur = fur * (1 - head) + 0.0078 * head; fur = fur * (1 - muzzle) + 0.0026 * muzzle;
  if (y > 0.5 && z > 0.30) { if (Math.hypot(Math.abs(x) - EYES[0], y - EYES[1], z - 0.366) < 0.021) fur = 0; if (z > 0.3985 && y > 0.5385 && Math.abs(x) < 0.010) fur = 0; }
  return fur * k;
}
function lay(x, y, z, n) {
  let d = z > 0.27 && y > 0.48 ? [x * 5, 0.2, -1] : y < 0.27 ? [0, -1, -0.12] : z < -0.31 ? [x * 9, 0.12, -1] : [x * 1.5, -0.5, -0.9];
  const along = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; d = d.map((v, q) => v - n[q] * along); const l = Math.hypot(...d) || 1;
  return d.map(v => v / l);
}

/// The mesh of one build, `fine` 1 at one's feet, 2 across a yard, 3 further: 28 bytes a corner (tailor, dogform.js).
export function catMesh(build = 'panjang', fine = 1) {
  const shape = BUILDS[build], list = masses(shape), s = [0, 1, 1.7, 2.8][fine], few = fine > 1, { put, sheet, pack } = tailor({ bone: boneOf, fur: (x, y, z, kind) => (kind === COAT ? furAt(x, y, z, build) : 0.0012), lay });
  const fineZ = z => (z > 0.27 ? 0.0058 : (z > 0.13 && z < 0.20) || (z > -0.25 && z < -0.19) ? 0.0084 : z < -0.33 ? 0.0165 : 0.0118) * s, fineY = y => (y < 0.045 ? 0.0060 : y > 0.49 && y < 0.62 ? 0.0060 : 0.0112) * s;
  put(skinOf(field(list), lines(-0.132, 0.136, x => (Math.abs(x) < 0.05 ? 0.0060 : 0.0066) * s), lines(-0.006, 0.665, fineY), lines(shape.tail < 3 ? -0.53 : -0.79, 0.425, fineZ)), list, COAT);
  const lower = jaw(); put(skinOf(field(lower), lines(-0.03, 0.03, () => 0.0058 * s), lines(0.490, 0.545, () => 0.0054 * s), lines(0.325, 0.402, () => 0.0066 * s)), lower, JAW);
  const [ex, ey, ez, r] = EYES;
  for (const side of [1, -1]) {
    sheet(few ? 5 : 9, few ? 7 : 14, (u, v) => { const a = u * Math.PI * 2, e = (v - 0.5) * Math.PI; return [side * ex + r * Math.cos(e) * Math.sin(a), ey + r * Math.sin(e), ez + r * Math.cos(e) * Math.cos(a)]; }, EYE, () => [[BONE.head, 1]], true);
    // an ear: a wide cone of thin skin, open to the front and a little outwards
    const ear = (u, v, inner) => {
      const w = 1 - v, half = 0.0335 * Math.pow(w, 0.86) + 0.0012, a = (u - 0.5) * 2, roll = 0.95 * w + 0.2, out = side * (0.0355 * shape.skull + 0.013 * v);
      const x = out + side * half * Math.sin(a * roll) / Math.max(0.5, roll) * 1.12, y = 0.600 * 1 + (shape.skull - 1) * 0.045 + 0.079 * v - 0.012 * a * w, z = 0.308 - 0.010 * v - half * (1 - Math.cos(a * roll)) * -1.0 + (inner ? 0.0042 * (1 - a ** 4) * w : 0) - 0.012 * w;
      return [x, y, z];
    };
    for (const inner of [false, true]) sheet(few ? 5 : 9, few ? 5 : 9, (u, v) => ear(side > 0 === inner ? 1 - u : u, v, inner), inner ? EAR : COAT, (u, v) => { const f = ease(0, 0.22, v); return [[BONE.ear[side > 0 ? 0 : 1], f], [BONE.head, 1 - f]]; }, false, inner ? 0 : 0.0030);
    // whiskers: thin blades, only seen from close by
    if (!few) for (let k = 0; k < 6; k++) {
      const up = (k % 3 - 1) * 0.30 + 0.05, y0 = 0.5315 - (k % 3) * 0.0042, z0 = 0.393 - Math.floor(k / 3) * 0.006, long = 0.078 - 0.010 * (k % 3), x0 = side * (0.0205 + 0.003 * Math.floor(k / 3));
      sheet(2, 5, (u, v) => { const t = u, w = 0.00062 * (1 - 0.8 * t) * (v - 0.5) * 2; return [x0 + side * long * t * 0.92, y0 + long * (up * t - 0.16 * t * t) + w, z0 - long * 0.30 * t * t]; }, WHISKER, () => [[BONE.head, 1]]);
    }
  }
  for (const s_ of [1, -1]) sheet(few ? 4 : 7, few ? 3 : 5, (u, v) => { const a = (u - 0.5) * 2 * s_, w = 0.0100 * Math.sqrt(1 - Math.max(0, v - 0.7) ** 2 / 0.092); return [a * w, 0.5205 - 0.0018 * (1 - a * a) + s_ * 0.0010, 0.352 + 0.034 * v]; }, TONGUE, (u, v) => { const f = ease(0.15, 0.6, v); return [[BONE.tongue, f], [BONE.jaw, 1 - f]]; });
  return pack();
}

/// A cat's own: what dogs do with their hips and tails looks wrong on it. See dogmotion.js for what each number moves.
export const POSTURES = {
  stand: { t0: -0.55, t1: -0.1, t2: 0.35, nk: 0.12, hd: 0.0 },
  walk: { t0: -0.35, t1: 0.05, t2: 0.45, nk: 0.42, hd: -0.32, y: -0.012 },
  run: { t0: -0.1, t1: 0.05, t2: 0.1, nk: 0.62, hd: -0.55, ear: 0.45, y: -0.05 },
  proud: { t0: 1.25, t1: 0.35, t2: 0.45, nk: 0.10, hd: 0.0 },                                    // the tail straight up, its tip bent: glad to see you
  sit: { y: -0.260, pz: 0.075, pitch: -1.05, flex: 0.10, nk: 0.58, hd: 0.24, fz: -0.035, fx: -0.022, hz: 0.240, hx: 0.036, hf: -1.2, t0: 0.30, t1: -0.05, t2: 0.0, ty: 0.75 },
  loaf: { y: -0.272, pitch: 0.0, flex: -0.02, nk: 0.02, hd: 0.08, fz: 0.02, fx: -0.012, ff: 1.25, hz: 0.11, hx: 0.040, hf: -1.2, t0: -0.25, t1: 0.05, t2: 0.1, ty: 0.75, lid: 0.35 },
  doze: { y: -0.276, pitch: 0.0, flex: 0.02, nk: 0.62, hd: -0.34, fz: 0.02, fx: -0.012, ff: 1.25, hz: 0.11, hx: 0.040, hf: -1.2, t0: -0.25, t1: 0.05, t2: 0.1, ty: 0.8, ear: 0.12, lid: 1 },
  curl: { y: -0.318, roll: 1.08, flex: 1.60, nk: 1.40, ny: -0.1, hd: 0.62, hr: 0.1, fz: -0.07, ff: 1.5, hz: 0.22, hf: -0.7, free: 1, t0: -1.55, t1: -0.75, t2: -0.75, ty: 0.1, ear: 0.2, lid: 1 },
  side: { y: -0.326, roll: 1.42, nk: 0.45, ny: -0.12, hd: -0.25, hr: 0.04, fz: 0.07, ff: 0.35, hz: 0.02, hf: 0.12, free: 1, t0: -0.3, t1: 0.05, t2: 0.2, ty: 0.25, ear: 0.05, lid: 0.8 },
  belly: { y: -0.300, roll: 2.55, nk: 0.35, ny: 0.1, hd: -0.35, hr: 0.35, fz: -0.03, ff: 1.1, hz: 0.06, hf: 0.8, free: 1, t0: -0.4, t1: 0.1, t2: 0.3, ty: 0.3, lid: 0.45 },
  sniff: { y: -0.03, flex: 0.18, nk: 1.45, hd: -0.55, fz: 0.02, t0: -0.35, t1: 0.0, t2: 0.4, ear: -0.1 },
  bow: { y: 0.015, pitch: 0.50, flex: 0.10, nk: -0.40, hd: -0.30, fz: 0.19, ff: -1.1, t0: 0.95, t1: 0.35, t2: 0.35, ear: 0.25, lid: 0.9, jaw: 0.22 },
  stalk: { y: -0.150, pitch: 0.05, flex: -0.04, nk: 0.92, hd: -0.72, fz: 0.05, hz: 0.05, hx: 0.02, t0: -0.35, t1: 0.05, t2: 0.15, ear: -0.15 },
  itch: { y: -0.252, pz: 0.07, pitch: -1.00, nk: 0.75, ny: 0.35, hd: 0.25, hy: 0.35, hr: 0.5, roll: 0.14, hz: 0.235, hx: 0.036, hf: -1.2, t0: 0.30, t1: 0.0, t2: 0.1, ty: 0.5, ear: 0.3, lid: 0.5, scratch: 1 },
  wash: { y: -0.258, pz: 0.075, pitch: -1.02, flex: 0.34, nk: 1.30, ny: -0.30, hd: 0.55, hr: -0.2, fz: -0.03, fx: -0.02, hz: 0.240, hx: 0.036, hf: -1.2, t0: 0.28, t1: -0.05, t2: 0.0, ty: 0.7, lid: 0.75, jaw: 0.14, tongue: 0.9 },      // the breast, with long strokes of the tongue
  arch: { y: 0.050, pitch: -0.52, flex: 0.98, nk: -0.05, hd: 0.42, fz: -0.055, hz: 0.060, ear: 0.95, t0: 1.05, t1: -0.55, t2: -0.7, jaw: 0.34 },                 // back up, every hair on end
  flat: { y: -0.200, pitch: 0.02, flex: 0.02, nk: 0.80, hd: -0.55, fz: 0.07, ff: -0.6, hz: 0.08, hx: 0.03, hf: -0.8, t0: -0.95, t1: -0.2, t2: 0.1, ear: 1 },       // pressed to the ground
  shy: { y: -0.085, flex: 0.02, nk: 0.85, hd: -0.60, ear: 0.55, t0: -0.85, t1: -0.1, t2: 0.1 },
  bark: { nk: 0.1, hd: -0.12, t0: 0.6, t1: 0.3, t2: 0.4 },
};

/// The same, made elsewhere while the game goes on.
export const litter = nursery(import.meta.url, catMesh);
apart(catMesh);
export { clamp };
