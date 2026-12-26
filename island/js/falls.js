// Island Story: how a body goes down and gets up again. Postures only, in the joints of characters.js, with the lean of
// the whole body about its feet. One falls the way one was pushed: on one's back, on one's front, on a side; then lies
// there, sits up or gets on one knee, and stands. accident.js and drunk.js say when; moments.js uses it for others.

import { FALL, REST } from './impact.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2;
const soft = v => { const u = clamp(v, 0, 1); return u * u * (3 - 2 * u); };

/// Joints of each moment, with `pitch` and `roll`: how the whole body leans about its feet. What is not said is nought.
const LIMP = { ol: 0.075, or: 0.075, el: 0.18, er: 0.18, kl: 0.03, kr: 0.03, out: 0.1, tuck: 0.02 };
const POSES = {
  back: {
    struck: { lean: 0.42, nod: 0.3, al: 1.25, ar: 1.35, ol: 0.35, or: 0.3, el: 0.5, er: 0.6, tl: 0.5, tr: 0.25, kl: 0.4, kr: 0.3, pitch: -0.32 },
    lie: { lean: 0.05, nod: 0.12, turn: 0.5, al: 0.06, ar: 0.16, ol: 0.95, or: 0.62, el: 0.24, er: 0.5, tl: 0.62, tr: 0.1, kl: 1.0, kr: 0.12, out: 0.42, spread: 0.1, pitch: -1.5 },
    sit: { lean: 1.22, nod: 0.3, al: -0.42, ar: 0.62, ol: 0.34, or: 0.05, el: 0.25, er: 2.25, br: 0.5, wr: 0.7, tl: 0.78, tr: 0.42, kl: 1.35, kr: 0.62, out: 0.3, spread: 0.1, pitch: -1.46 },
    rise: { lean: 0.86, nod: -0.05, al: -0.35, ar: 1.0, ol: 0.3, or: 0.1, el: 0.2, er: 0.9, tl: 1.95, tr: 1.5, kl: 2.2, kr: 1.85, out: 0.24, spread: 0.12, fr: 0.15, pitch: -0.36 },
  },
  front: {
    struck: { lean: -0.2, nod: -0.3, al: 0.8, ar: 0.9, ol: 0.4, or: 0.35, el: 0.5, er: 0.5, tl: 0.1, tr: 0.5, kl: 0.5, kr: 0.75, pitch: 0.34 },
    lie: { lean: -0.04, nod: -0.05, turn: 0.95, al: 2.25, ar: 0.35, ol: 0.55, or: 0.42, el: 1.55, er: 0.5, bl: -0.6, tl: 0.42, tr: 0.02, kl: 0.72, kr: 0.12, out: 0.34, spread: 0.14, fl: 0.9, fr: 0.95, pitch: 1.52 },
    sit: { lean: 0.02, nod: -0.32, al: 1.42, ar: 1.42, ol: 0.12, or: 0.12, el: 0.14, er: 0.14, wl: 1.2, wr: 1.2, tl: 1.38, tr: 1.3, kl: 1.5, kr: 1.45, fl: 0.7, fr: 0.7, out: 0.04, pitch: 1.36 },
    rise: { lean: 0.62, nod: 0.05, al: 0.95, ar: 0.3, ol: 0.1, or: 0.22, el: 0.7, er: 0.4, tl: 1.62, tr: 0.28, kl: 1.55, kr: 1.86, fr: 0.65, out: 0.08, pitch: 0.12 },
  },
  side: {                                                 // on the right; the left is its mirror
    struck: { lean: 0.18, side: -0.22, nod: 0.12, al: 0.6, ar: 0.7, ol: 0.85, or: 0.35, el: 0.6, er: 0.7, tl: 0.35, tr: 0.1, kl: 0.55, kr: 0.2, roll: 0.36 },
    lie: { lean: 0.3, nod: 0.24, turn: -0.2, al: 0.72, ar: 1.5, ol: 0.02, or: 0.08, el: 1.05, er: 0.7, tl: 0.98, tr: 0.5, kl: 1.4, kr: 0.86, out: 0.06, roll: 1.5 },
    sit: { lean: 0.42, side: -0.72, nod: 0.1, al: 0.85, ar: 0.25, ol: 0.05, or: 0.75, el: 1.0, er: 0.12, tl: 1.32, tr: 1.05, kl: 1.6, kr: 1.7, out: 0.1, roll: 1.08 },
    rise: { lean: 0.6, side: -0.1, nod: 0.02, al: 0.95, ar: 0.35, ol: 0.1, or: 0.2, el: 0.7, er: 0.35, tl: 1.62, tr: 0.28, kl: 1.55, kr: 1.86, fr: 0.65, out: 0.08, roll: 0.1 },
  },
};
const KEYS = ['lean', 'nod', 'turn', 'side', 'twist', 'al', 'ar', 'ol', 'or', 'el', 'er', 'bl', 'br', 'wl', 'wr', 'hl', 'hr', 'tl', 'tr', 'kl', 'kr', 'fl', 'fr', 'out', 'spread', 'tuck', 'shift', 'tilt', 'hip', 'tip', 'pitch', 'roll'];
const PAIRS = [['al', 'ar'], ['ol', 'or'], ['el', 'er'], ['bl', 'br'], ['wl', 'wr'], ['hl', 'hr'], ['tl', 'tr'], ['kl', 'kr'], ['fl', 'fr']];
const STAND = { ...LIMP };
const full = pose => { const p = { ...LIMP, ...pose }, out = {}; for (const k of KEYS) out[k] = p[k] || 0; return out; };
const mirror = p => { const m = { ...p }; for (const [l, r] of PAIRS) [m[l], m[r]] = [p[r], p[l]]; for (const k of ['turn', 'side', 'twist', 'roll']) m[k] = -p[k]; return m; };
const mix = (a, b, f) => { const out = {}; for (const k of KEYS) out[k] = a[k] + (b[k] - a[k]) * f; return out; };

/// The poses of each fall and its mirror, worked out once.
const WAYS = {};
for (const [way, poses] of Object.entries(POSES)) for (const side of [1, -1]) WAYS[way + side] = Object.fromEntries(Object.entries({ ...poses, stand: STAND }).map(([k, p]) => [k, side > 0 ? full(p) : mirror(full(p))]));

/// The body `t` milliseconds into a fall: { stage, p: its joints, pitch, roll, f: how far it is down, 0 to 1 }.
/// `d`: { way, side, level }, or an older fall without a way, which goes to the side.
export function fallen({ way = 'side', side = 1, level = 2 }, t, rest = REST[level] || REST[2]) {
  const poses = WAYS[way + (side < 0 ? -1 : 1)], steps = [['struck', 0, 170], ['lie', 150, FALL - 150], ['sit', FALL + rest.lie, rest.sit * 0.6 + 260], ['rise', FALL + rest.lie + rest.sit, rest.rise * 0.52], ['stand', FALL + rest.lie + rest.sit + rest.rise * 0.52, rest.rise * 0.48]];
  let p = poses.stand, stage = 'stand', f = 0;
  for (const [name, from, long] of steps) {
    if (t < from) break;
    const u = (t - from) / long, k = name === 'lie' ? clamp(u, 0, 1) ** 2 : soft(u);                       // one drops faster and faster, and gets up carefully
    p = mix(p, poses[name], k); stage = name; f = name === 'stand' ? 1 - k : name === 'struck' ? 0.2 * k : 1;
  }
  const breath = f * Math.sin(t / 1000 * TAU * 0.34); p.lean += 0.012 * breath;
  const { pitch, roll, ...joints } = p;
  return { stage, p: joints, pitch, roll, f };
}

/// A stumble, `u` of the way through it: caught off balance, a step, and upright again.
export function stumble({ way = 'side', side = 1 }, u) {
  const k = Math.sin(Math.PI * clamp(u, 0, 1) ** 0.6), poses = WAYS[way + (side < 0 ? -1 : 1)], { pitch, roll, ...joints } = mix(poses.stand, poses.struck, k * 0.8);
  return { p: joints, pitch: pitch * 0.55, roll: roll * 0.55 };
}

/// What may touch the ground, as [bone, x, y, z, radius]: the back of the head, shoulders, seat, elbows, wrists, knees, feet.
const BODY = [[2, 0, 1.62, -0.01, 0.105], [1, 0.15, 1.36, 0, 0.085], [1, -0.15, 1.36, 0, 0.085], [1, 0, 1.2, 0, 0.115], [0, 0.1, 0.95, -0.02, 0.105], [0, -0.1, 0.95, -0.02, 0.105],
  [4, 0.21, 1.1, 0, 0.045], [6, -0.21, 1.1, 0, 0.045], [4, 0.215, 0.82, 0.01, 0.035], [6, -0.215, 0.82, 0.01, 0.035], [8, 0.095, 0.49, 0.01, 0.055], [10, -0.095, 0.49, 0.01, 0.055],
  [11, 0.095, 0.03, 0.12, 0.03], [12, -0.095, 0.03, 0.12, 0.03], [11, 0.095, 0.04, -0.05, 0.04], [12, -0.095, 0.04, -0.05, 0.04]];

/// How much higher the body must be held for its lowest part to lie on the ground, not in it and not above it: `bones` and
/// `sole` as skeleton() gives them, the lean of the whole about the feet.
export function grounded(bones, sole, pitch, roll) {
  const cx = Math.cos(pitch), sx = Math.sin(pitch), cz = Math.cos(roll), sz = Math.sin(roll); let low = Infinity;
  for (const [b, x, y, z, r] of BODY) {
    const m = bones[b], X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14];
    low = Math.min(low, sz * X + cz * (cx * Y - sx * Z) - r);          // the root turns as joint() does: Rz * Rx
  }
  return sole - low;
}
