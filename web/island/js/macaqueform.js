// The long-tailed macaques of Bali, for the Island Story: their body. Nothing is loaded: it is modelled here the way the
// dogs are (dogform.js), one skin over the masses a monkey is made of, with five fingers and five toes to each limb, a tail
// of eight joints, a face that moves (brow, upper lip, jaw) and locks of hair laid on the coat as small cards. Moving it is
// macaquemotion.js, its coat, its drawing and its day are macaques.js.
// The figure stands on all fours on y = 0 and looks along +z, metres; +x is its left. This file is also the worker.

import { apart, clamp, ease, field, lines, near, nursery, skinOf, tailor } from './dogform.js';

/// The bones, in the order of the matrices. A limb: arm or thigh, forearm or shank, hand or foot, then the fingers' two
/// joints and the thumb. Limbs: left arm, right arm, left leg, right leg.
export const BONE = { pelvis: 0, chest: 1, neck: 2, head: 3, jaw: 4, brow: 5, lip: 6, limb: [7, 13, 19, 25], tail: 31 };
export const JOINTS = 8, BONES = BONE.tail + JOINTS;
/// Where they turn, on all fours.
export const REST = {
  pelvis: [0, 0.335, -0.170], chest: [0, 0.335, -0.030], neck: [0, 0.378, 0.135], head: [0, 0.450, 0.198], jaw: [0, 0.446, 0.248], brow: [0, 0.480, 0.232], lip: [0, 0.452, 0.285],
  mouth: [0, 0.4385, 0.313], seat: [0, 0.300, -0.250], eye: [0.0146, 0.4712, 0.2648],
  arm: [[0.062, 0.335, 0.112], [0.076, 0.205, 0.085], [0.070, 0.050, 0.108], [0.070, 0.0095, 0.155], [0.070, 0.0085, 0.176], [0.054, 0.0125, 0.124]],
  leg: [[0.045, 0.322, -0.178], [0.078, 0.194, -0.100], [0.066, 0.046, -0.186], [0.066, 0.0100, -0.112], [0.066, 0.0085, -0.094], [0.051, 0.0135, -0.150]],
  tail: Array.from({ length: JOINTS + 1 }, (_, i) => [0, 0.352, -0.226 - i * 0.066]),
};
export const COAT = 0, EYE = 1, TONGUE = 2, EAR = 3, TEETH = 4, JAW = 5, LOCK = 6, FOOD = 7;
export const TAIL = 0.066;
/// A grown male, a female, and one of the year before.
export const BUILDS = {
  jantan: { girth: 1.06, muzzle: 1.10, skull: 1, ruff: 1.15, fang: 1 },
  betina: { girth: 0.96, muzzle: 0.94, skull: 0.98, ruff: 0.95, fang: 0.35 },
  anak: { girth: 0.90, muzzle: 0.74, skull: 1.10, ruff: 0.6, fang: 0 },
};

/// The masses, as in dogform.js: from a to b, their radii there; `k`: how softly it melts into the rest; `flat`: how wide
/// against how deep; `on(t)`: the bones it hangs on; `pair`: one on each side; `cut`: taken away instead.
function masses({ girth: g, muzzle: m, skull: s }) {
  const list = [], add = (a, b, ra, rb, k, on, more = {}) => list.push({ a, b, ra, rb, k, on: typeof on === 'function' ? on : () => on, flat: 1, ...more });
  const P = 'pelvis', C = 'chest', N = 'neck', H = 'head', both = (p, q, from = 0.2, to = 0.8) => t => { const f = ease(from, to, t); return [[p, 1 - f], [q, f]]; };
  // the trunk: a narrow deep chest, the belly, the hips, the two hard pads it sits on
  add([0, 0.322, 0.108], [0, 0.318, 0.010], 0.070 * g, 0.074 * g, 0.03, [[C, 1]], { flat: 0.84 });
  add([0, 0.318, 0.010], [0, 0.326, -0.105], 0.073 * g, 0.066 * g, 0.03, both(C, P, 0.1, 1), { flat: 0.88 });
  add([0, 0.326, -0.105], [0, 0.330, -0.190], 0.064 * g, 0.056 * g, 0.03, [[P, 1]], { flat: 0.95 });
  add([0.026, 0.322, -0.205], [0.029, 0.292, -0.214], 0.036, 0.033, 0.03, [[P, 1]], { pair: true });
  add([0.021, 0.304, -0.245], [0.024, 0.290, -0.241], 0.0115, 0.0110, 0.010, [[P, 1]], { pair: true });
  // the shoulders and the neck
  add([0.040, 0.372, 0.100], [0.062, 0.322, 0.114], 0.034, 0.033, 0.045, both(C, 'a0', -0.2, 1.1), { pair: true });
  add([0, 0.366, 0.120], [0, 0.448, 0.196], 0.056 * g, 0.041, 0.05, t => (t < 0.45 ? both(C, N, 0, 0.45)(t) : both(N, H, 0.65, 1)(t)), { flat: 0.92 });
  // the head: the skull, the face under it, the ridge of the brow, the cheekbones, the muzzle, the lip, a flat nose
  add([0, 0.476 + 0.004 * (s - 1), 0.204], [0, 0.476, 0.236], 0.0425 * s, 0.0390 * s, 0.03, [[H, 1]], { flat: 0.97 });
  add([0, 0.462, 0.246], [0, 0.450, 0.264], 0.0310, 0.0265, 0.024, [[H, 1]], { flat: 1.06 });
  add([0.0060, 0.4840, 0.2705], [0.0245, 0.4822, 0.2610], 0.0068, 0.0066, 0.011, [['brow', 0.85], [H, 0.15]], { pair: true });
  add([0.0235, 0.4605, 0.2625], [0.0300, 0.4590, 0.2430], 0.0110, 0.0130, 0.016, [[H, 1]], { pair: true });
  const out = z => 0.262 + (z - 0.262) * m;
  add([0, 0.4520, 0.262], [0, 0.4480, out(0.303)], 0.0230, 0.0168, 0.016, [[H, 1]], { flat: 1.04 });
  add([0, 0.4690, 0.2700], [0, 0.4585, out(0.3050)], 0.0062, 0.0058, 0.012, [[H, 1]], { flat: 0.9 });
  add([0.0048, 0.4572, out(0.3095)], [0.0064, 0.4552, out(0.3050)], 0.0052, 0.0050, 0.006, [[H, 1]], { pair: true });
  add([0.0030, 0.4425, out(0.3125)], [0.0138, 0.4415, out(0.2950)], 0.0074, 0.0072, 0.010, [['lip', 0.8], [H, 0.2]], { pair: true });
  add([0.0146, 0.4712, 0.2745], [0.0158, 0.4712, 0.2830], 0.0089, 0.0100, 0.006, [[H, 1]], { pair: true, cut: true });
  // an arm: long, spare, the elbow behind, the palm flat and the fingers its own (below)
  const A = ['a0', 'a1', 'a2'], L = ['l0', 'l1', 'l2'];
  add([0.064, 0.326, 0.112], [0.076, 0.212, 0.086], 0.0300, 0.0195, 0.022, both(A[0], A[1], 0.86, 1.2), { pair: true, flat: 0.86 });
  add([0.076, 0.206, 0.082], [0.0715, 0.066, 0.1055], 0.0225, 0.0125, 0.018, both(A[0], A[1], -0.12, 0.12), { pair: true, flat: 0.92 });
  add([0.0710, 0.064, 0.1060], [0.0700, 0.030, 0.1160], 0.0128, 0.0130, 0.012, both(A[1], A[2], 0, 0.9), { pair: true });
  add([0.0700, 0.0195, 0.1180], [0.0700, 0.0118, 0.1420], 0.0120, 0.0090, 0.010, [[A[2], 1]], { pair: true, flat: 1.75 });
  // a leg: the thigh broad from the side, a lean shank, the heel, a long foot
  add([0.046, 0.312, -0.180], [0.076, 0.206, -0.112], 0.0480, 0.0285, 0.035, both(P, L[0], -0.2, 0.6), { pair: true, flat: 0.72 });
  add([0.078, 0.200, -0.102], [0.0690, 0.070, -0.1760], 0.0265, 0.0130, 0.022, both(L[0], L[1], -0.12, 0.12), { pair: true, flat: 0.88 });
  add([0.0765, 0.168, -0.136], [0.0715, 0.110, -0.1650], 0.0200, 0.0140, 0.02, [[L[1], 1]], { pair: true, flat: 0.86 });
  add([0.0680, 0.062, -0.1800], [0.0660, 0.024, -0.1960], 0.0125, 0.0140, 0.012, both(L[1], L[2], 0, 0.8), { pair: true });
  add([0.0660, 0.0230, -0.1900], [0.0660, 0.0115, -0.1260], 0.0138, 0.0088, 0.012, [[L[2], 1]], { pair: true, flat: 1.55 });
  return list;
}
/// The lower jaw and its chin, a piece of its own so that it can open.
const jaw = m => [
  { a: [0, 0.4400, 0.246], b: [0, 0.4315, 0.262 + 0.032 * m], ra: 0.0185, rb: 0.0112, k: 0.01, flat: 1.12, on: () => [['jaw', 1]] },
  { a: [0.0070, 0.4335, 0.262 + 0.039 * m], b: [0.0125, 0.4345, 0.284], ra: 0.0056, rb: 0.0060, k: 0.008, flat: 1, pair: true, on: () => [['jaw', 1]] },
];

/// The bare skin of the face: how far a point of the head is inside it, 1 to 0.
function bare(x, y, z) {
  const a = Math.abs(x), wide = 0.0275 + 0.004 * ease(0.450, 0.470, y), top = 0.4885 - 0.10 * Math.max(0, a - 0.012);
  return ease(0.243, 0.252, z) * (1 - ease(wide - 0.003, wide + 0.003, a)) * (1 - ease(top - 0.002, top + 0.003, y)) * ease(0.420, 0.426, y);
}

/// How long the hair is at a point of the skin, metres: a mantle over the shoulders, whiskers on the cheeks; none on the
/// face, the hands, the feet and the pads it sits on.
export function furAt(x, y, z, build) {
  const { ruff } = BUILDS[build], side = Math.abs(x), head = ease(0.165, 0.20, z) * ease(0.405, 0.435, y);
  let fur = 0.0105 + 0.0035 * ease(0.0, 0.10, z) * ease(0.31, 0.36, y) * ruff - 0.0045 * ease(0.300, 0.262, y) * (side < 0.055 ? 1 : 0);
  const limb = ease(0.24, 0.16, y); fur = fur * (1 - limb) + 0.0078 * limb;
  fur = fur * (1 - head) + (0.0062 + 0.0060 * ruff * ease(0.026, 0.036, side) * ease(0.488, 0.470, y)) * head;
  fur *= ease(0.034, 0.075, y);                                                             // thinner towards the wrist, and none on the hand
  if (head > 0.2) fur *= 1 - bare(x, y, z);
  if (y > 0.281 && y < 0.313 && z < -0.244) fur = 0;
  return fur;
}
/// Which way it lies: back from the brow, out and back on the cheeks, down the flanks and the limbs.
function lay(x, y, z, n) {
  const side = Math.sign(x) || 1, cheek = z > 0.19 && y > 0.425 && y < 0.478;
  if (z < -0.245 && Math.abs(y - 0.352) < 0.03) { const a = -n[2], l = Math.hypot(n[0] * a, n[1] * a, 1 - n[2] * n[2]) || 1; return [-n[0] * a / l, -n[1] * a / l, (-1 - n[2] * a) / l]; }      // along the tail
  let d = cheek ? [side * 0.95, -0.12, -0.75] : z > 0.18 && y > 0.43 ? [x * 5, 0.30, -1] : y < 0.25 ? [side * 0.12, -1, -0.22] : [x * 3, -0.55 - 2 * Math.abs(x), -0.85];
  const along = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; d = d.map((v, q) => v - n[q] * along); const l = Math.hypot(...d) || 1;
  return d.map(v => v / l);
}

const index = Object.fromEntries(['pelvis', 'chest', 'neck', 'head', 'jaw', 'brow', 'lip'].map(k => [k, BONE[k]]));
/// a0 is the left arm's first bone, or the right one's: they are named without a side.
const boneOf = (name, right) => (name in index ? index[name] : BONE.limb[(name[0] === 'a' ? 0 : 2) + right] + Number(name[1]));

/// The fingers and the toes of a left limb: where each begins, how long and thick, and how far it spreads.
const FINGERS = [[-0.0180, 0.143, 0.046, 0.0043], [-0.0062, 0.147, 0.055, 0.0045], [0.0062, 0.146, 0.052, 0.0045], [0.0178, 0.141, 0.041, 0.0040]];
const TOES = [[-0.0140, -0.124, 0.042, 0.0044], [-0.0040, -0.120, 0.047, 0.0046], [0.0064, -0.121, 0.045, 0.0045], [0.0160, -0.126, 0.037, 0.0040]];

/// The mesh of one build: `fine` 1 for one within arm's reach, 2 across the yard, 3 further. Packed as a dog's.
export function macaqueMesh(build = 'jantan', fine = 1) {
  const shape = BUILDS[build], list = masses(shape), s = [0, 1, 1.7, 2.7][fine], few = fine > 1, bare_ = 0.0004;
  const { out, put, point, sheet, pack } = tailor({ bone: boneOf, fur: (x, y, z, kind) => (kind === COAT ? furAt(x, y, z, build) : kind === JAW ? bare_ : 0), lay });
  const fineX = x => (Math.abs(x) < 0.034 ? 0.0044 : 0.0056) * s, fineY = y => (y < 0.03 ? 0.0046 : y > 0.415 && y < 0.495 ? 0.0044 : 0.0098) * s, fineZ = z => (z > 0.232 ? 0.0042 : z > 0.10 && z < 0.165 ? 0.0066 : z < -0.17 ? 0.0072 : 0.0100) * s;
  put(skinOf(field(list), lines(-0.125, 0.128, fineX), lines(-0.004, 0.545, fineY), lines(-0.275, 0.335, fineZ)), list, COAT);
  const lower = jaw(shape.muzzle);
  put(skinOf(field(lower), lines(-0.03, 0.03, () => 0.0046 * s), lines(0.408, 0.468, () => 0.0042 * s), lines(0.218, 0.325, () => 0.0050 * s)), lower, JAW);

  // ---- fingers and toes, each a tube of its own over two joints
  const tube = (way, thick, kind, bones, rows, cols) => sheet(rows, cols, (u, v) => {
    const [p, d] = way(v), a = u * Math.PI * 2, r = thick(v), l = Math.hypot(d[0], d[2]) || 1, across = [d[2] / l, 0, -d[0] / l], up = [across[1] * d[2] - across[2] * d[1], across[2] * d[0] - across[0] * d[2], across[0] * d[1] - across[1] * d[0]], q = Math.sign(up[1]) || 1;
    return [0, 1, 2].map(k => p[k] + across[k] * Math.cos(a) * r + up[k] * q * Math.sin(a) * r * 0.92);
  }, kind, (u, v) => bones(v), true);
  for (const side of [1, -1]) for (const front of [true, false]) {
    const limb = BONE.limb[(front ? 0 : 2) + (side < 0 ? 1 : 0)], [cx] = (front ? REST.arm : REST.leg)[2], set = front ? FINGERS : TOES, knuckle = front ? 0.155 : -0.112, mid = front ? 0.176 : -0.094;
    for (const [x, z, long, r] of set) {
      const from = z - 0.012, to = z + long, spread = x * 0.55;
      tube(v => { const f = v; return [[side * (cx + x + spread * f), 0.0115 - 0.0045 * ease(0, 0.6, f), from + (to - from) * f], [side * spread, 0, to - from]]; }, v => r * (1 - 0.22 * v) * (1 + 0.10 * Math.cos(v * 19)) * Math.sqrt(1 - Math.max(0, v - 0.86) ** 2 / 0.0197), COAT,
        v => { const at = from + (to - from) * v, a = ease(knuckle - 0.007, knuckle + 0.005, at), b = ease(mid - 0.006, mid + 0.006, at); return [[limb + 2, 1 - a], [limb + 3, a * (1 - b)], [limb + 4, a * b]]; }, few ? 4 : 9, few ? 4 : 7);
    }
    const [tx, ty, tz] = (front ? REST.arm : REST.leg)[5], long = front ? 0.030 : 0.038, r = front ? 0.0046 : 0.0060;
    tube(v => [[side * (tx + 0.006 - (front ? 0.014 : 0.018) * v), ty + 0.002 - 0.005 * v, tz - 0.006 + long * v], [side * -0.5, -0.1, 1]], v => r * (1 - 0.2 * v) * Math.sqrt(1 - Math.max(0, v - 0.84) ** 2 / 0.0257), COAT, v => { const f = ease(0.1, 0.4, v); return [[limb + 2, 1 - f], [limb + 5, f]]; }, few ? 4 : 7, few ? 4 : 7);
  }

  // ---- a fruit under the fingers of the left hand, shown when it eats
  if (fine < 3) sheet(few ? 5 : 8, few ? 6 : 10, (u, v) => { const a = u * Math.PI * 2, e = (v - 0.5) * Math.PI, r = 0.0125; return [0.066 + r * Math.cos(e) * Math.sin(a), -0.0085 + r * Math.sin(e), 0.166 + r * Math.cos(e) * Math.cos(a)]; }, FOOD, () => [[BONE.limb[0] + 3, 1]], true);

  // ---- the tail: as long as the body, eight joints
  const rows = [0, 41, 25, 13][fine];
  sheet(rows, [0, 9, 6, 5][fine], (u, v) => { const a = -u * Math.PI * 2, z = REST.tail[0][2] + 0.018 - v * (JOINTS * TAIL + 0.018), r = (0.0150 * (1 - v) + 0.0052) * Math.sqrt(1 - Math.max(0, v - 0.97) ** 2 / 0.00091) + 0.0002; return [Math.cos(a) * r, 0.352 + Math.sin(a) * r, z]; }, COAT,
    (u, v) => { const at = (v * (JOINTS * TAIL + 0.018) - 0.018) / TAIL, i = clamp(Math.floor(at + 0.5), 0, JOINTS), f = ease(0, 1, clamp((at - i) * 1.4 + 0.5, 0, 1)); return [[i ? BONE.tail + i - 1 : BONE.pelvis, 1 - f], [BONE.tail + Math.min(i, JOINTS - 1), f]]; }, true, 0.0070);

  // ---- the face: eyes, ears, teeth, tongue
  const [ex, ey, ez] = REST.eye, H = [[BONE.head, 1]];
  for (const side of [1, -1]) {
    sheet(few ? 5 : 9, few ? 7 : 13, (u, v) => { const a = u * Math.PI * 2, e = (v - 0.5) * Math.PI, r = 0.0098; return [side * ex + r * Math.cos(e) * Math.sin(a), ey + r * Math.sin(e), ez + r * Math.cos(e) * Math.cos(a)]; }, EYE, () => H, true);
    const ear = (u, v, inner) => {                                                           // a round leaf standing off the skull, its rim rolled in
      const a = (u - 0.5) * Math.PI * 1.25, r = 0.0205 * Math.sqrt(v) * (1 + 0.10 * Math.cos(a)), up = Math.sin(a) * r * 1.06, off = Math.cos(a) * r * 0.86;
      return [side * (0.0395 * shape.skull + off * 0.92 + (inner ? 0.0008 : -0.0008) * v), 0.4700 + up, 0.2130 - off * 0.62 + (inner ? 0.0016 : 0) + 0.0036 * ease(0.8, 1, v)];
    };
    for (const inner of [false, true]) sheet(few ? 4 : 7, few ? 6 : 11, (u, v) => ear(side > 0 === inner ? u : 1 - u, v, inner), EAR, () => H);
    if (fine < 3 && shape.fang) for (const low of [0, 1]) {                                     // the canines
      const long = (low ? 0.0095 : 0.0060 + 0.0110 * shape.fang) * (low ? shape.fang : 1), at = [side * (low ? 0.0070 : 0.0092), low ? 0.4385 : 0.4430, 0.262 + (low ? 0.0385 : 0.0440) * shape.muzzle];
      sheet(4, 5, (u, v) => { const a = u * Math.PI * 2, r = 0.0021 * (1 - v * 0.92); return [at[0] + Math.cos(a) * r, at[1] + (low ? 1 : -1) * v * long, at[2] + Math.sin(a) * r - 0.0025 * v]; }, TEETH, () => [[low ? BONE.jaw : BONE.head, 1]], true);
    }
  }
  if (fine < 3) {
    for (const low of [0, 1]) sheet(2, few ? 5 : 9, (u, v) => { const a = (u - 0.5) * 2 * (low ? -1 : 1), z = 0.262 + ((low ? 0.0400 : 0.0455) - 0.016 * a * a) * shape.muzzle; return [a * 0.0098, low ? 0.4372 + 0.0046 * v : 0.4420 - 0.0078 * v, z]; }, TEETH, () => [[low ? BONE.jaw : BONE.head, 1]]);
    sheet(few ? 3 : 6, few ? 3 : 5, (u, v) => { const a = (u - 0.5) * 2, w = 0.0078 * Math.sqrt(1 - Math.max(0, v - 0.6) ** 2 / 0.17); return [-a * w, 0.4400 - 0.0020 * (1 - a * a) * -1, 0.262 + (0.034 * v + 0.0005) * shape.muzzle]; }, TONGUE, () => [[BONE.jaw, 1]]);
  }

  // ---- the locks: small cards rooted in the skin and lying with the hair, that a shader cuts into strands
  if (fine < 3) {
    let seed = 7; const dice = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const { p: P, n: N, index: I, fur: F, kind: K, bones: B, weights: W } = out, want = fine === 1 ? 1500 : 620, area = [], pick = []; let sum = 0;
    for (let i = 0; i < I.length; i += 3) {
      const [a, b, c] = [I[i], I[i + 1], I[i + 2]]; if (K[a] !== COAT || K[b] !== COAT || F[a] + F[b] + F[c] < 0.012) continue;
      const u = [0, 1, 2].map(q => P[b * 3 + q] - P[a * 3 + q]), v = [0, 1, 2].map(q => P[c * 3 + q] - P[a * 3 + q]), l = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
      const y = P[a * 3 + 1], z = P[a * 3 + 2], cheek = z > 0.195 && y > 0.425; sum += l * (cheek ? 2.6 : y < 0.27 && Math.abs(P[a * 3]) < 0.05 ? 0.5 : 1); area.push(sum); pick.push(i);
    }
    const first = I.length;
    for (let k = 0; k < want; k++) {
      const at = (k + dice()) / want * sum; let lo = 0, hi = area.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (area[m] < at) lo = m + 1; else hi = m; }
      const i = pick[lo], v = I[i + Math.floor(dice() * 3)], p = [0, 1, 2].map(q => P[v * 3 + q]), n = [0, 1, 2].map(q => N[v * 3 + q]), tail = p[2] < -0.24 && Math.abs(p[1] - 0.352) < 0.03;
      const d = lay(...p, n);
      const turn = (dice() - 0.5) * 0.5, cross = [n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]], w = d.map((q, j) => q * Math.cos(turn) + cross[j] * Math.sin(turn)), a = [n[1] * w[2] - n[2] * w[1], n[2] * w[0] - n[0] * w[2], n[0] * w[1] - n[1] * w[0]];
      const cheek = p[2] > 0.195 && p[1] > 0.425 && p[1] < 0.480, crest = p[2] > 0.17 && p[1] > 0.505, long = F[v] * (cheek ? 2.4 : crest ? 2.5 : tail ? 1.9 : 2.3) * (0.75 + 0.5 * dice()), half = (tail ? 0.0050 : 0.0072) * (fine === 1 ? 1 : 1.5) * (0.8 + 0.4 * dice()), rise = cheek ? 0.55 : crest ? 0.42 : 0.36;
      const held = [0, 1, 2, 3].map(q => [B[v * 4 + q], W[v * 4 + q]]), number = Math.floor(dice() * 16), corner = [];
      for (const [step, e] of [[0, -0.0010], [0.55, rise * 0.55], [1, rise * 0.72]]) for (const u of [0, 1]) {
        const width = half * (1 - 0.25 * step) * (u ? 1 : -1), out_ = step ? long * e : e;
        corner.push(point([0, 1, 2].map(q => p[q] + w[q] * long * step * 0.92 + n[q] * out_ + a[q] * width), n, LOCK, held, (u + 2 * step_(step) + 8 * number) / 4000, w));
      }
      I.push(corner[0], corner[1], corner[2], corner[1], corner[3], corner[2], corner[2], corner[3], corner[4], corner[3], corner[5], corner[4]);
    }
    return { ...pack(), locks: I.length - first, skin: first };
  }
  return { ...pack(), locks: 0, skin: out.index.length };
}
const step_ = v => (v === 0 ? 0 : v === 1 ? 2 : 1);

export const littered = nursery(import.meta.url, macaqueMesh);
apart(macaqueMesh);
