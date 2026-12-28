// People on the vehicles of the story: which type each vehicle is, how a rider of any size reaches the grips and the
// foot boards of theirs. Who rides past is in riders.js.

import { posture, skeleton } from './characters.js';
import { SCOOTERS } from './scooters.js';
import { CARS, carHalf } from './cars.js';
import { KINDS } from './traffic.js';

/// The types met for each kind of thing the town and its traffic place.
const TYPES = { scooter: ['sharp', 'city', 'touring', 'flat', 'city', 'sharp'], car: ['mpv', 'hatch', 'mpv', 'hatch', 'wagon'], suv: ['wagon', 'jeep', 'mpv', 'wagon'], van: ['van', 'pickup', 'van'], taxi: ['taxi'] };
export const NAMES = { touring: 'the big scooter', city: 'the small scooter', flat: 'the flat-deck scooter', sharp: 'the sport scooter', mpv: 'the family car', wagon: 'the big family car', hatch: 'the city car', van: 'the van', ambulance: 'the ambulance', pickup: 'the pick-up', jeep: 'the small 4×4', taxi: 'the taxi' };

/// The type of the n-th vehicle of a kind: always the same one, so that what was left somewhere is found again as it was.
export const typeOf = (kind, n) => { const list = TYPES[kind]; return list ? list[(Math.imul(n + 1, 2654435761) >>> 8) % list.length] : null; };

/// Which props of a town are vehicles, and of which kind.
export const LEFT = { scooter: 'scooter', parked_van: 'van' };

/// Tells every road vehicle of the traffic its type, once.
export function dressTraffic(traffic) {
  if (!traffic || traffic.dressed) return;
  traffic.dressed = true;
  traffic.items.forEach((item, n) => { item.look = typeOf(KINDS[item.kind], n); item.n = n; item.half = fit(item.look).half || [0.89, 0.36]; });
}

const builds = new Map();
/// What a type changes in how it is driven and stood against: half sizes, wheelbase, seat. A scooter keeps the common size.
export function fit(type) {
  if (!type) return {};
  if (!builds.has(type)) {
    const s = SCOOTERS[type], c = CARS[type === 'taxi' ? 'mpv' : type];
    builds.set(type, s ? { look: type, seat: s.seat } : { look: type, half: carHalf(c), base: c.front[0] - c.rear[0] });
  }
  return builds.get(type);
}

// ------------------------------------------------------------------------------------------------ reaching the bars

const SEAT = 0.86, HAND = [0.024, 0.822, 0.012];
export const TURN = 0.42;                // radians: how far the handlebars are seen to turn
const place = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];

/// Bends three joints until the point `at(v)` reaches `goal`: damped steps along the slopes, a dozen of them at most.
function reach(at, v, goal, low, high) {
  for (let round = 0; round < 14; round++) {
    const p = at(v), miss = goal.map((g, i) => g - p[i]);
    if (Math.hypot(...miss) < 0.002) break;
    const J = v.map((_, i) => { const w = [...v]; w[i] += 1e-3; return at(w).map((c, k) => (c - p[k]) / 1e-3); });       // J[i]: what turning joint i does
    const A = [0, 1, 2].map(i => [0, 1, 2].map(j => J[i][0] * J[j][0] + J[i][1] * J[j][1] + J[i][2] * J[j][2] + (i === j ? 0.002 : 0))), b = J.map(d => d[0] * miss[0] + d[1] * miss[1] + d[2] * miss[2]);
    const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]), D = det(A);
    v = v.map((x, i) => Math.min(high[i], Math.max(low[i], x + det(A.map((r, k) => r.map((c, j) => (j === i ? b[k] : c)))) / D)));
  }
  return v;
}

/// The two grips of a scooter whose handlebars are turned by `steer`: ahead, up, to the right. Turned about the steering
/// axis: the foot of each grip on that axis stays, the rest swings.
function gripsOf(s, steer) {
  const [ax, ay, dx, dy] = [s.front[0] + 0.09, 0, -Math.sin(26 * Math.PI / 180), Math.cos(26 * Math.PI / 180)];
  return [1, -1].map(side => {
    const x = s.grip[0] - ax, y = s.grip[1] - ay, along = x * dx + y * dy, fx = x - dx * along, fy = y - dy * along, z = -side * s.grip[2], c = Math.cos(-steer), n = Math.sin(-steer);
    return [ax + dx * along + fx * c + dy * z * n, ay + dy * along + fy * c - dx * z * n, z * c + (dx * fy - dy * fx) * n];
  });
}
/// Where those grips are for someone `tall` who sits on it, as their hands want it told (hands.js): for the left and the
/// right hand, the middle of the grip and the way it goes, towards the thumb.
export function bars(type, steer = 0, tall = 1) {
  const s = SCOOTERS[type], [l, r] = gripsOf(s, Math.max(-TURN, Math.min(TURN, steer))).map(([a, up, right]) => [-right / tall, SEAT + (up - s.seat[1]) / tall, (a - s.seat[0]) / tall]), d = r.map((v, i) => v - l[i]), n = Math.hypot(...d), way = d.map(v => v / n);
  return [[l, way], [r, way.map(v => -v)]];
}

/// How someone `tall` times the common height, of build `k`, sits on a scooter with its handlebars turned by `steer`.
function sit(type, steer, tall, k) {
  const s = SCOOTERS[type], base = { ...posture('ride', {}, 0, 0), lean: 0.13 + Math.abs(steer) * 0.3, nod: 0.02 }, spot = (a, up, side) => [side / tall, SEAT + (up - s.seat[1]) / tall, (a - s.seat[0]) / tall];
  const out = { ...base }, grips = gripsOf(s, steer);
  for (const [side, up, away, bend] of [[1, 'al', 'ol', 'el'], [-1, 'ar', 'or', 'er']]) {
    const [gx, gy, gz] = grips[side > 0 ? 0 : 1];
    const at = v => { const { bones } = skeleton({ ...base, [up]: v[0], [away]: v[1], [bend]: v[2] }, 0, k); return place(bones[side > 0 ? 4 : 6], side * (0.19 * k + HAND[0]), HAND[1], HAND[2]); };
    [out[up], out[away], out[bend]] = reach(at, [0.8, 0.3, 0.8], spot(gx - 0.01, gy + 0.03, -gz), [0, -0.3, 0.05], [2, 1.1, 2.2]);
  }
  for (const [side, up, bend] of [[1, 'tl', 'kl'], [-1, 'tr', 'kr']]) {
    const at = v => { const { bones } = skeleton({ ...base, [up]: v[0], [bend]: v[1], spread: v[2] }, 0, k); return place(bones[side > 0 ? 8 : 10], side * 0.095 * k, 0.08, 0); };
    const [t, b, w] = reach(at, [1.3, 1.4, 0.05], spot(s.foot[0] - 0.05, s.foot[1] + 0.055, side * s.foot[2]), [0.6, 0.5, 0], [1.75, 2.1, 0.35]);
    out[up] = t; out[bend] = b; out.spread = w;
  }
  return out;
}

/// Someone behind the driver: hands on the thighs, feet on the pegs.
export const PILLION = { lean: 0.06, nod: 0, tl: 1.12, tr: 1.12, kl: 1.32, kr: 1.32, al: 0.62, ar: 0.62, el: 0.75, er: 0.75, ol: -0.05, or: -0.05, spread: 0.2 };

const known = new Map();
/// The same for any turn of the bars, from three worked out once.
export function seated(type, steer = 0, look = {}) {
  const tall = look.tall || 1, k = look.slim || 1, key = type + tall + ',' + k;
  if (!known.has(key)) known.set(key, [-TURN, 0, TURN].map(a => sit(type, a, tall, k)));
  const [a, b, c] = known.get(key), t = Math.max(-1, Math.min(1, steer / TURN)), out = {};
  for (const j in b) out[j] = b[j] + (c[j] - a[j]) / 2 * t + ((a[j] + c[j]) / 2 - b[j]) * t * t;
  return out;
}

const halted = new Map();
/// Someone on it who stops: `f` from 0, both feet on the board, to 1, the left one on the road.
export function halting(type, look, f, pose) {
  const key = type + (look.tall || 1) + ',' + (look.slim || 1); if (!halted.has(key)) halted.set(key, footDown(seated(type, 0, look), SCOOTERS[type]));
  const to = halted.get(key), k = f * f * (3 - 2 * f); for (const j of ['tl', 'kl', 'spread', 'side', 'fl']) pose[j] = (pose[j] || 0) + (to[j] - (pose[j] || 0)) * k;
  return pose;
}

// ------------------------------------------------------------------------------------------------ the others on the road

/// The shapes of the riders one passes (riders.js): a man, a woman, whoever sits behind, and the first two with a foot on the ground.
export const RIDER_KINDS = ['man', 'woman', 'pillion', 'man_stop', 'woman_stop'];

/// The pose of someone who has stopped: the left foot flat on the road beside the board.
export function footDown(pose, s) {
  const at = v => { const { bones } = skeleton({ ...pose, tl: v[0], kl: v[1], spread: v[2], side: 0.05 }); return place(bones[8], 0.095, 0.08, 0); };
  const [tl, kl, spread] = reach(at, [0.9, 0.9, 0.3], [0.3, SEAT + 0.075 - s.seat[1], 0.16], [0, 0, 0], [1.4, 1.7, 0.75]); return { ...pose, tl, kl, spread, side: 0.05, fl: 0.02 };
}
