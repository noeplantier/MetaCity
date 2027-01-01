// What hands do. Every thing people hold has its grip, worked out on the game's own bodies: the fingers close until they
// touch it (fingers.js). And every thing they do is a path for that thing: from the table to the lips, from the dish to
// the mouth, from the ground to the belly. The hand goes where the thing is, the arm follows the hand (arms.js), and the
// thing is drawn from where the hand really came to: nothing floats, nothing goes through a palm.
//
// The same for the one played and for everybody else, but only for those who stand near: characters.js asks for it once
// the rest of the body is posed. Further off, the arms of gestures.js do.
//
// Everything is in the space of the body: +x its left, +y up, +z ahead. `side`: 1 the left hand, -1 the right.

import { between, bone, both, columns, cross, dot, hand, handAt, handOf, inHand, inverse, minus, mix, placed, plus, reach, turned, unit, unturned } from './arms.js';
import { curled } from './fingers.js';
import { LASTS, PASSES, applause, bites, depth, fetched, gathering, serving, sips } from './gestures.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, v) => { const f = clamp((v - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); };
const LEFT = 1, RIGHT = -1, UP = [0, 1, 0], AHEAD = [0, 0, 1], times = (v, k) => [v[0] * k, v[1] * k, v[2] * k];
const G = text => Float32Array.from(text.split(' '), Number);

// ------------------------------------------------------------------------------------------------ how things are held

/// The hands that hold nothing round: knuckles, middle joints, thumb... (fingers.js says what the sixteen numbers are).
export const GRIPS = {
  rest: G('.3 .23 .17 .1 .46 .4 .33 .24 .428 .235 .148 -.282 -.21 .6 0 0'), open: G('-.12 -.14 -.15 -.15 .12 .08 .06 .06 .224 .292 .177 -.277 -.06 .5 0 0'),
  fist: G('1.36 1.4 1.42 1.36 1.72 1.72 1.72 1.66 -.536 -1.261 -.177 .528 .865 .62 0 0'), point: G('1.2 1.2 1.1 .02 1.65 1.65 1.6 .12 -.399 -1.481 .248 -.179 .397 .6 0 0'),
  lay: G('-.248 -.103 -.151 -.197 .387 -.006 .002 -.005 .156 .297 .214 -.259 .077 .6 0 0'), plate: G('-.172 -.083 -.112 -.185 .059 -.008 .002 .021 -.65 .025 -.187 .597 .922 .6 0 0'),
  pinch: G('.95 .719 .486 .746 .9 1.012 1.258 .847 -.363 -1.617 .333 -.269 .358 .45 0 0'), phone: G('-.037 .061 -.011 -.253 1.316 1.097 1.196 .727 -.008 -.633 .382 -.272 .901 .6 0 0'), raised: G('.564 .513 .091 -.12 1.569 .889 1.193 .1 -.161 -.289 .291 -.223 .957 .6 0 0'),
  ball: G('.442 .253 .186 .334 .26 .558 .755 .408 -.475 -1.56 .268 -.258 .483 .6 0 0'), keys: G('.779 -.039 .011 .145 .38 .805 .467 .281 .464 -.063 -.057 -.271 -.232 .6 0 0'),
};
const mixed = (a, b, f, out = new Float32Array(16)) => { for (let i = 0; i < 16; i++) out[i] = a[i] + (b[i] - a[i]) * f; return out; };

/// Round something of a given radius: the radius, how far it stays from the palm, how high it lies across it, the hand.
const ROUND = [
  [0.012, 0.004, 0.74, G('.89 1.014 .872 .998 1.162 1.414 1.674 1.228 .356 .34 -.38 .756 .573 .6 0 0')], [0.02, 0.004, 0.73, G('.53 .606 .503 .535 .835 1.044 1.303 .888 .404 .041 -.389 .163 .914 .6 0 0')],
  [0.032, 0.002, 0.72, G('.196 .289 .228 .179 .59 .699 .918 .601 -.033 -.652 -.131 -.243 .914 .6 0 0')], [0.045, 0.002, 0.72, G('.12 .239 .181 .117 .447 .469 .658 .417 -.198 -.715 -.26 -.254 .761 .6 0 0')],
  [0.08, 0.002, 0.71, G('-.054 .123 .05 -.031 .245 .076 .248 .145 -.725 -.332 -.494 .377 .488 .6 0 0')],
], known = new Map();
/// The hand round a thing of radius `r`, between the five it was worked out for: `at` is where the middle of the thing
/// comes (on the left hand hanging down; `j`: its joints).
export function round(r) {
  const key = Math.round(r * 2000);
  if (!known.has(key)) {
    let i = 0; while (i < ROUND.length - 2 && r > ROUND[i + 1][0]) i++;
    const [a, b] = [ROUND[i], ROUND[i + 1]], f = clamp((r - a[0]) / (b[0] - a[0]), 0, 1), gap = a[1] + (b[1] - a[1]) * f, y = a[2] + (b[2] - a[2]) * f;
    known.set(key, { r, g: mixed(a[3], b[3], f), at: (j, side) => [side * (j.palm - gap - r), y, j.middle] });
  }
  return known.get(key);
}
const FLAT = { g: GRIPS.lay, at: (j, side) => [side * (j.palm - 0.003), 0.7, j.middle] }, PINCH = { g: GRIPS.pinch, at: (j, side) => [side * (j.palm - 0.048), 0.722, j.middle + 0.012] };
/// The knuckles of a fist, and how long there is between two knocks (doors.js), seconds.
const KNUCKLE = { at: (j, side) => [side * (j.palm - 0.04), 0.79, j.middle] }, RAP = 0.24;
const PLATE = { g: GRIPS.plate, at: (j, side) => [side * (j.palm - 0.002), 0.7, j.middle] }, BALL = { g: GRIPS.ball, at: (j, side) => [side * (j.palm - 0.041), 0.71, j.middle + 0.004] };
/// A phone lies across the palm (`psi`: how far from straight across): one way to read it, another to hold it up.
const READ = { g: GRIPS.phone, psi: 0.3, at: (j, side) => [side * (j.palm - 0.0095), 0.718, j.middle + 0.02] }, RAISED = { g: GRIPS.raised, psi: 0.75, at: (j, side) => [side * (j.palm - 0.0145), 0.72, j.middle + 0.03] };

/// A hand whose fingers go along `point` and whose palm faces `to`.
export function palmed(point, to, side) { const Y = times(unit(point), -1), N = unit(plus(to, Y, -dot(to, Y))), X = times(N, -side); return [X, Y, cross(X, Y)]; }
/// The two directions across a stick: the first as nearly ahead as may be, the second towards the other hand.
function across(axis, side) {
  let a = plus(AHEAD, axis, -axis[2]); const l = Math.hypot(...a);
  if (l < 0.35) a = plus([-side, 0, 0], axis, side * axis[0]);
  a = unit(a); return [a, times(cross(axis, a), -side)];
}
/// A hand round a stick that goes along `axis` towards the thumb. `a`: where the fingers point, 0 ahead (or `first`), a
/// quarter turn towards the other hand; `slant`: how much they climb along it.
export function wrapped(axis, a, slant, side, first = null) {
  const [u, v] = first ? [first, times(cross(axis, first), -side)] : across(axis, side), p = plus(times(u, Math.cos(a)), v, Math.sin(a)), c = Math.cos(slant), s = Math.sin(slant);
  return hand(plus(times(p, c), axis, s), plus(times(axis, c), p, -s));
}
/// How such a stick stands in that hand (its own y along the axis, turned `rho` about it), as the hand hangs down.
const stick = (slant, rho = 0, side = RIGHT) => { const s = Math.sin(slant), c = Math.cos(slant), q = Math.cos(rho), n = Math.sin(rho), X = [-side * n, -c * q, -s * q], Y = [0, -s, c]; return [X, Y, cross(X, Y)]; };

// ------------------------------------------------------------------------------------------------ what one drinks from

/// `r`, `y`: how thick it is and how high up it where the hand takes it; `lip`: how far from its middle and how high what
/// comes to the mouth is; `tilt`: how far it is tipped, first and last; `straw`: which way its straw goes; `ear`: it has a
/// handle; `way`: where the fingers point round it at the lips, first and last, `there`: where it stands.
const straw = (x, y, z, more) => ({ lip: [Math.hypot(x, z), y], tilt: [0.25, 0.35], straw: Math.atan2(z, x), way: [1.05, 1.05], there: -0.1, ...more }), cup = more => ({ tilt: [0.3, 0.9], way: [1.2, 1.1], there: -0.15, ...more });
export const DRINKS = {
  hold_glass: straw(0.024, 0.1, 0.004, { r: 0.0315, y: -0.004, there: 0.38 }), hold_bottle: cup({ r: 0.031, y: 0, lip: [0.004, 0.104], tilt: [0.7, 1.4], way: [0.81, 0.72], there: -0.09 }),
  cup_air: cup({ r: 0.035, y: 0.06, lip: [0.038, 0.125] }), cup_jeruk: straw(0.03, 0.17, 0.006, { r: 0.035, y: 0.055 }), cup_kopisusu: straw(-0.024, 0.168, 0.008, { r: 0.035, y: 0.055 }),
  cup_kopi: cup({ r: 0.031, y: 0.05, lip: [0.033, 0.088], under: true }), cup_americano: cup({ r: 0.042, y: 0.04, lip: [0.0425, 0.062], under: true, ear: true }), cup_cappuccino: cup({ r: 0.042, y: 0.04, lip: [0.0425, 0.062], under: true, ear: true }),
  cup_haribaik: cup({ r: 0.032, y: 0.05, lip: [0.035, 0.094] }), cup_sloki: cup({ r: 0.0215, y: 0.026, lip: [0.0235, 0.058] }), cup_tuakgelas: cup({ r: 0.035, y: 0.045, lip: [0.0385, 0.088] }), cup_birgelas: cup({ r: 0.034, y: 0.07, lip: [0.0385, 0.152] }),
  cup_sour: cup({ r: 0.012, y: 0.06, lip: [0.047, 0.137] }), cup_mule: cup({ r: 0.041, y: 0.045, lip: [0.0425, 0.092], ear: true }), cup_pandan: straw(0.026, 0.198, 0.007, { r: 0.0315, y: 0.07 }), cup_rosella: straw(-0.026, 0.176, 0.008, { r: 0.0345, y: 0.06 }),
  cup_kelapa: straw(0.052, 0.215, 0.01, { r: 0.082, y: 0.07, two: true, tilt: [0.22, 0.32], way: [0.82, 0.82], there: 0.24 }),
};
const whole = name => String(name).replace(/_(half|done|up|under)$/, '');
/// How the fingers climb along a glass, always the same: nothing slips. And where one is before the chest, or beside the
/// hip as it comes out of the bag, a little forward.
export const HELD = { slant: 0.18, chest: [-0.06, 1.15, 0.35], hip: [-0.3, 1.05, 0.2], lean: 0.36 };
/// How a cup is turned in the hand: its straw to the lips, its handle away from the palm.
const about_ = (d, side = RIGHT) => (d.straw !== undefined ? -side * d.straw + Math.PI - d.way[0] : d.ear ? Math.PI / 2 : 0);
/// The turn it must have on the table before someone facing `face`, for the hand (`left` or not) to take it just as it stands.
export const laid = (name, face, left = false) => { const d = DRINKS[whole(name)], side = left ? LEFT : RIGHT; return d ? face + side * (d.there + about_(d, side)) - Math.PI / 2 : face + Math.PI; };

// ------------------------------------------------------------------------------------------------ where hands go

/// Fingers at the lips, over a dish, over one that stands low; a finger on a screen; a fruit at the lips, before the chest,
/// over a stall. Found by search on the five bodies, where the wrist and the shoulder are most at ease.
const turnedTo = (a, b, c) => { const P = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], up = Math.abs(P[1]) > 0.98 ? AHEAD : UP, u = unit(plus(up, P, -dot(up, P))), v = cross(P, u); return hand(P, plus(times(u, Math.cos(c)), v, Math.sin(c))); };
export const AT = { lips: turnedTo(1.603, 1.056, -0.465), dish: turnedTo(0.949, -0.181, -1.612), low: turnedTo(0.617, -0.408, -1.314), screen: turnedTo(-0.753, 0.304, 1.569), bitten: turnedTo(1.418, 0.96, -1.343), shown: turnedTo(0.461, -0.137, 0.309), stall: turnedTo(0.213, -0.39, -0.643) };

/// The middle of the lips and the eyes, which way the face looks, where the thigh is one may lay a hand on.
const face = c => { const b = c.bones[2], F = turned(columns(b), AHEAD), l = Math.hypot(F[0], F[2]) || 1; return { lips: placed(b, plus(c.mouth, [0, -0.002, 0.002])), eyes: placed(b, c.eyes), ahead: [F[0] / l, 0, F[2] / l] }; };
const lap = (c, side) => { const b = c.bones[side > 0 ? 7 : 9], R = columns(b), Q = palmed(plus(times(R[1], -1), R[0], -0.35 * side), times(R[2], -1), side); return { ...handAt(Q, side, FLAT.at(c.j, side), placed(b, [side * (0.1 * c.k + 0.004), 0.6, 0.088])), g: LAP, how: { out: [0.9, -0.6, -0.4] } }; };
const LAP = mixed(GRIPS.lay, GRIPS.rest, 0.45);

/// Round a stick at `at`, the way round it left to the wrist: it goes where it is most at ease, a little at a time.
function round_(c, side, hold, axis, at, { slant = 0.12, start = 0.3, how } = {}) {
  const key = side > 0 ? 'al' : 'ar', memory = c.hands.ways, to = a => ({ ...handAt(wrapped(axis, a, slant, side), side, hold.at(c.j, side), at), g: hold.g, how }), cost = a => { const h = to(a); return reach(c.bones[1], side, c.k, h.W, h.Q, how).cost + 0.02 * (a - start) ** 2; };
  if (memory[key] === undefined) { let best = null; for (let a = start - 1.2; a <= start + 1.21; a += 0.2) { const v = cost(a); if (!best || v < best[1]) best = [a, v]; } memory[key] = best[0]; } else {
    const a = memory[key], [l, m, r] = [cost(a - 0.08), cost(a), cost(a + 0.08)], by = Math.min(0.08, c.dt * 2.5); if (l < m - 0.002 && l < r) memory[key] = a - by; else if (r < m - 0.002) memory[key] = a + by;
  }
  return to(memory[key]);
}
/// Where the palms are as the arms of gestures.js hold them: what is carried in both hands goes by them.
const palms = (c, hold) => [LEFT, RIGHT].map(side => inHand(handOf(c.bones[side > 0 ? 4 : 6], side, side > 0 ? c.want.wl : c.want.wr, side > 0 ? c.want.hl : c.want.hr), side, hold.at(c.j, side)));

/// A glass on its way: `f` from where it stands (`from`, the point the hand takes; `lean`, forward) to the lips, `up` tipped.
function glass(c, d, from, lean, f, up) {
  const { lips, ahead: looks } = face(c), ahead = unit(mix(AHEAD, looks, f)), hold = round(d.r), arc = Math.sin(Math.PI * f), frame = tilt => { const C = Math.cos(tilt), S = Math.sin(tilt); return [plus(times(UP, C), ahead, -S), plus(times(UP, S), ahead, C)]; };
  const last = d.tilt[0] + (d.tilt[1] - d.tilt[0]) * up, [up_, out] = frame(last), to = plus(plus(lips, out, d.lip[0]), up_, d.y - d.lip[1]), at = plus(plus(mix(from, to, f), UP, 0.015 * arc), ahead, 0.05 * arc);
  const [axis, first] = frame(last * f - lean * (1 - f)), way = d.there + (d.way[0] + (d.way[1] - d.way[0]) * up - d.there) * f, one = side => handAt(wrapped(axis, way, HELD.slant, side, first), side, hold.at(c.j, side), at);
  return { hold, axis, at, one };
}
const strawed = (d, side, slant = HELD.slant) => stick(slant, about_(d, side), side);

/// Under a plate held before one; what stands on it goes with the hand.
const under = (c, at, k = 1) => ({ ...handAt(palmed([-0.55, 0, 0.84], UP, LEFT), LEFT, PLATE.at(c.j, LEFT), at), g: PLATE.g, k, how: { out: UNDER } });
const UNDER = [0.95, -0.85, -0.12], onPalm = side => [[0, -1, 0], [-side, 0, 0], [0, 0, -side]];
/// Fingers that take a mouthful from `dish` and bring it to the lips: `e` as bites() tells it.
function mouthful(c, dish, e, low) {
  const { lips } = face(c), over = low ? AT.low : AT.dish, pick = plus(dish, [0.018 * Math.sin(e.n * 2.4), 0.03 * (1 - e.dip), 0.02 * Math.cos(e.n * 2.4)]), to = plus(lips, [-0.004, -0.002, 0.008 + 0.02 * e.off]);
  const at = plus(mix(pick, to, e.f), [0, 0.03 * Math.sin(Math.PI * e.f), 0.05 * Math.sin(Math.PI * e.f)]), Q = between(over, AT.lips, e.f);
  return { ...handAt(Q, RIGHT, PINCH.at(c.j, RIGHT), at), g: mixed(LOOSE, PINCH.g, 0.45 + 0.55 * e.shut), k: 1, how: { out: [0.7, -1, -0.05] } };
}
const LOOSE = mixed(GRIPS.pinch, GRIPS.rest, 0.7), BITE = e => (e.full > 0 ? [{ name: 'hold_bite', side: RIGHT, p: PINCH, R: stick(0), scale: e.full }] : []);

const WIDE = [0.112, 0.016], BEFORE = [0, 1.05, 0.33];                  // a plate: how wide, how high its rim; where one carries it
const SERVED = { at: [-0.17, 1, 0.34], slant: -0.55, way: 0.3 };          // a glass one brings, held from above so as to stand it on a table
/// Two palms against the sides of something `half` its width, its middle at `at`.
const sides = (c, at, half, point = [0, -0.18, 1], k = 1) => [LEFT, RIGHT].map(side => ({ ...handAt(palmed(point, [-side, 0, 0], side), side, FLAT.at(c.j, side), plus(at, [side * half, 0, 0])), g: FLAT.g, k, how: { out: [0.8, -1, -0.3] } }));

/// What one picks up, puts down or lays hands on (props3d.js, townware.js, seaware.js): how high (`up`), and how. `two`: half
/// its width, taken by both sides; `round`: a handle across; `flat`: a hand laid on it; none of them: between the fingers.
/// `light`: it goes in the bag. For whoever steps up to it (pickup.js), `gap`: how far from its middle one stands; `from`: on
/// which sides of it, if not all; `aside`: how much to the right of it one faces; `deep`: how far from its middle the hands
/// are; `hull`: half the room it takes, where one does not walk, `span`: the same with its outriggers; `sea`: it is turned towards the sea.
const ENDS = [[0, 1], [0, -1]], SIDES = [...ENDS, [1, 0], [-1, 0]];
export const FINDS = {
  hold_phone: { up: 0.02, gap: 0.42, light: true }, hold_glasses: { up: 0.02, gap: 0.42, light: true },
  parcel: { two: 0.193, up: 0.1, gap: 0.46, light: true, from: ENDS }, canang: { two: 0.088, up: 0.03, gap: 0.46, light: true, from: SIDES }, driftwood: { two: 0.37, up: 0.05, gap: 0.44, light: true, from: ENDS }, basket: { round: 0.0165, up: 0.68, gap: 0.46, light: true }, cable: { up: 0.035, gap: 0.46, light: true },
  offering: { two: 0.292, up: 0.34, gap: 0.46 }, board: { two: 0.238, up: 1.12, gap: 0.42, from: ENDS, sea: true }, sluice: { flat: true, up: 1.105, gap: 0.46, from: [[0.2, -1]] }, bucket: { up: 0.3, gap: 0.5, aside: 0.42 }, koper: { up: 0.63, gap: 0.5, aside: 0.42 }, jukung: { two: 0.085, up: 0.95, gap: 4.02, deep: 3.6, from: [[0, 1]], hull: [0.42, 3.7], span: [2.3, 3.7], sea: true },
};

const SCREEN = { read: [-0.15, 0.63, 0.33, 0.34], photo: [-0.12, 0.22, 0.32, 0.14] };      // a phone: to the right, down (radians), how far, how it leans
function screen(c, [aside, down, far, lean], hold) {
  const { eyes, ahead } = face(c), right = cross(ahead, UP), look = unit(plus(plus(times(ahead, Math.cos(down)), UP, -Math.sin(down)), right, -aside)), at = plus(eyes, look, far), n = times(look, -1), up0 = unit(plus(UP, n, -n[1])), U = plus(times(up0, Math.cos(lean)), cross(up0, n), Math.sin(lean));
  const V = cross(U, n), s = Math.sin(hold.psi), q = Math.cos(hold.psi), Q = hand(plus(times(U, s), V, -q), plus(times(U, q), V, s)), p = hold.at(c.j, RIGHT), along = [0, -s, q];
  return { at, n, U, right: { ...handAt(Q, RIGHT, p, at), g: hold.g, k: 1, how: { hold: p, out: [0.8, -1, 0] } }, thing: { name: 'hold_phone', side: RIGHT, p: hold, R: [cross(along, [1, 0, 0]), along, [1, 0, 0]] } };
}

/// What each thing one does asks of the two hands at this moment. Each hand: where the wrist is (`W`) and how the hand is
/// turned (`Q`), how it is closed (`g`), how much of it is wanted (`k`, the rest is the arm as gestures.js has it).
export const PLANS = {
  drink(c) {
    const { a, s } = c, cup = a.cup, name = cup?.name || a.hold || 'hold_glass', d = DRINKS[whole(name)] || DRINKS.hold_glass, e = sips(s, cup ? 'table' : a.bag ? 'bag' : 'on'), side = cup?.left ? LEFT : RIGHT;      // whichever hand is nearer
    const from = cup ? plus(c.inside([cup.x, cup.y, cup.z]), UP, d.y) : a.bag ? HELD.hip : a.board ? [-0.2, c.level(a.board) + 0.055 + d.y, (a.reach ?? 0.43) - 0.03] : placed(c.bones[1], HELD.chest);
    const g = glass(c, d, from, a.bag && !cup ? HELD.lean : 0, e.f, e.up), thing = { name: cup && d.under ? whole(name) + '_up' : name, side, p: g.hold, lift: d.y, R: strawed(d, side), scale: a.bag ? e.out : 1 };
    const things = [cup && !e.held ? { name: thing.name, world: cup } : thing]; if (cup && d.under) things.push({ name: whole(name) + '_under', world: cup });
    const closed = { g: mixed(GRIPS.open, g.hold.g, 0.35 + 0.65 * e.shut), k: e.k }, one = { ...g.one(side), ...closed, how: { hold: g.hold.at(c.j, side), out: [0.75, -1, -0.02] } }, other = d.two ? { ...g.one(-side), ...closed } : a.sits ? { ...lap(c, -side), k: 1 } : null;
    return { left: side > 0 ? one : other, right: side > 0 ? other : one, things };
  },
  eat(c) {
    const { a } = c, e = bites(c.s, 1.7);
    if (a.hold && a.hold !== 'hold_plate' && !a.plate) {                 // a fruit, a cob: held, bitten, looked at
      const { lips } = face(c), at = mix(placed(c.bones[1], [-0.08, 1.17, 0.3]), plus(lips, [-0.004, -0.008, 0.034]), e.f), Q = between(AT.shown, AT.bitten, e.f);
      return { right: { ...handAt(Q, RIGHT, BALL.at(c.j, RIGHT), at), g: BALL.g, k: 1 }, left: null, things: [{ name: a.hold, side: RIGHT, p: BALL, R: stick(0) }] };
    }
    if (a.board) return PLANS.dine(c);
    const at = placed(c.bones[1], [0.03, 1.1, 0.315]);
    if (a.plate) {                                                      // taken on one's knees from the low table beside the chair, and put back
      const q = a.plate, m = fetched(c.s), b = bites(Math.max(0, c.s - 1), 1.6), side = q.left ? LEFT : RIGHT, there = plus(c.inside([q.x, q.y, q.z]), UP, 0.012), now = plus(mix(there, at, m.f), UP, 0.07 * Math.sin(Math.PI * m.f)), to = unit([-there[0], 0, -there[2]]), away = 1 - m.f;
      const near = { ...handAt(palmed(mix([-0.55 * side, 0, 0.84], times(to, -1), away), UP, side), side, PLATE.at(c.j, side), plus(now, mix([side > 0 ? 0 : -0.08, 0, 0], times(to, 0.085), away))), g: PLATE.g, k: side > 0 ? ease(0, 0.36, c.s) - ease(LASTS.eat - 0.36, LASTS.eat - 0.05, c.s) : m.k, how: { out: mix(UNDER, [0.6, -1, -0.2], away) } };
      const full = { name: q.name, inside: plus(now, UP, -0.012), bearing: (q.yaw || 0) - a.heading }, held = c.s > 0.38 && c.s < LASTS.eat - 0.38, eats = mouthful(c, plus(at, [0, 0.05, 0]), b, false), mine = ease(1, 1.2, c.s) - ease(LASTS.eat - 1.3, LASTS.eat - 1.15, c.s);
      return { left: side > 0 ? near : under(c, at, ease(0.75, 1, m.f)), right: side > 0 ? { ...eats, k: mine } : m.k > mine ? near : { ...eats, k: mine }, things: [held ? full : { name: q.name, world: q }, ...(mine > 0.5 ? BITE(b) : [])] };
    }
    return { left: under(c, at), right: mouthful(c, plus(at, [0, 0.05, 0]), e, false), things: [{ name: 'hold_plate', side: LEFT, p: PLATE, R: onPalm(LEFT) }, ...BITE(e)] };
  },
  dine(c) {                                                            // at a table: the dish stays on it, the left hand beside it
    const { a } = c, e = bites(c.s, 1.73), dish = a.dish ? c.inside([a.dish.x, a.dish.y, a.dish.z]) : [-0.02, c.level(a.board ?? 0.745), 0.43], low = dish[1] < 1.02;
    const rests = low ? lap(c, LEFT) : { ...handAt(palmed([-0.45, 0, 0.9], [0, -1, 0], LEFT), LEFT, FLAT.at(c.j, LEFT), [0.2, dish[1] + 0.004, 0.31]), g: LAP, how: { out: [1, -0.8, -0.1] } };
    return { left: { ...rests, k: 1 }, right: mouthful(c, plus(dish, [0, a.dish ? 0.042 : 0.03, 0]), e, low), things: [...BITE(e), ...(a.dish || !a.hold ? [] : [{ name: a.hold, inside: dish }])] };
  },
  phone(c) {
    const p = screen(c, SCREEN.read, READ), tip = GRIPS.point, beat = Math.sin(c.t * 5.1) * ease(0, 0.5, Math.sin(c.t * 0.7)), rests = ease(-0.75, -0.5, Math.sin(c.t * 0.23)), spot = plus(plus(p.at, p.n, 0.0075 + 0.012 * (1 - Math.max(0, beat))), p.U, -0.02 + 0.02 * Math.sin(c.t * 0.9));
    return { right: p.right, left: { ...handAt(AT.screen, LEFT, c.tip, spot), g: tip, k: rests, how: { out: [0.8, -1, 0] } }, things: [p.thing] };
  },
  photo(c) { const p = screen(c, SCREEN.photo, RAISED); return { right: p.right, left: null, things: [p.thing] }; },
  sing(c) {                                                            // the microphone a hand's width before the lips, its head up
    if (c.a.flair !== undefined && !c.a.hold) return null;              // sung without one
    const { lips, ahead } = face(c), r = 0.0135, hold = round(r), el = 0.6 + 0.05 * Math.sin(c.t * 1.15), axis = unit(plus(times(UP, Math.sin(el)), ahead, -Math.cos(el))), at = plus(plus(lips, axis, -0.035), axis, -0.115);
    return { right: { ...round_(c, RIGHT, hold, axis, at, { slant: 0.2, start: 0.5 }), k: 1 }, left: null, things: [{ name: 'hold_mic', side: RIGHT, p: hold, lift: -0.04, R: stick(0.2) }] };
  },
  type(c) {                                                            // on the keys: each finger has its own time
    const top = c.level(c.a.board ?? 0.745), read = ease(0.55, 0.9, Math.sin(c.t * 0.43)), one = side => {
      const g = GRIPS.keys.slice(); for (let i = 0; i < 4; i++) g[i] += 0.13 * Math.max(0, Math.sin(c.t * (8.3 + 1.7 * i + (side > 0 ? 0.6 : 0)) + i * 2.1 + side)) * (1 - read) - 0.05;
      const at = [side * (0.055 + 0.014 * Math.sin(c.t * 1.3 + side)), top + 0.0175 + 0.012 * read, 0.335 + 0.012 * Math.sin(c.t * 0.9 + 2 * side)]; return { ...handAt(palmed([-0.559 * side, -0.129, 0.819], [-0.241 * side, -0.971, 0], side), side, [side * c.key[0], c.key[1], c.key[2]], at), g, k: 1, how: { out: [0.9, -1, -0.15] } }; };
    return { left: one(LEFT), right: one(RIGHT), things: [{ name: 'hold_laptop', inside: [0, top, 0.42] }] };
  },
  browse(c) {                                                          // a fruit from the stall: felt, smelt, put back
    const beat = c.s % 6.4, got = ease(0.55, 0.8, beat) - ease(5, 5.3, beat), k = ease(0.1, 0.7, beat) - ease(5.1, 5.9, beat), up = ease(0.9, 1.9, beat) - ease(4, 4.8, beat), sniff = ease(2.2, 2.7, beat) - ease(3.3, 3.8, beat), { lips } = face(c);
    const at = mix(mix([-0.13, 0.98, 0.5], placed(c.bones[1], [-0.08, 1.2, 0.3]), up), plus(lips, [-0.004, 0.022, 0.066]), sniff), Q = between(between(AT.stall, AT.shown, up), AT.bitten, 0.8 * sniff);
    return { right: { ...handAt(Q, RIGHT, BALL.at(c.j, RIGHT), at), g: mixed(GRIPS.open, BALL.g, got), k }, left: null, things: got > 0.5 ? [{ name: 'hold_fruit', side: RIGHT, p: BALL, R: stick(0) }] : [] };
  },
  put(c) { return PLANS.take(c); },
  take(c) {                                                            // down to it, a good hold of it, and up; put down, the same the other way
    const { a } = c, down = c.state === 'put', s = down ? LASTS.put - c.s : c.s, at = a.at, w = FINDS[at?.name] || { up: a.low ?? 0.04 }, light = w.light || down, k = ease(0.02, 0.5, s) - (light ? ease(1.35, 1.8, s) : ease(0.74, 1.25, s)), shut = ease(0.4, 0.6, s) - (light ? 0 : ease(0.7, 0.9, s)), up = light ? ease(0.72, 1.3, s) : 0;
    const chest = c.bones[1], foot = at ? c.inside([at.x, at.y, at.z]) : [-0.14, c.floor, 0.46], spot = plus(foot, UP, w.up), held = light && s > 0.62, things = [], gone = 1 - ease(1.42, 1.75, s), box = { left: null, right: null, things };
    // once taken it goes with the back that straightens, not the other way round; put down, with the back as it will be bent
    if (down ? again(c) : up === 0 || !c.hands.took) { const then = down ? c.then(LASTS.put - 0.72) : { chest, floor: c.floor }, { chest: C, floor } = then; c.hands.took = unturned(columns(C), minus(plus(spot, UP, floor - c.floor), [C[12], C[13], C[14]])); }
    const path = up > 0 ? placed(chest, mix(mix(c.hands.took, [w.two ? 0 : -0.16, 1.02, 0.3], up), [-0.26, 1, 0.08], light ? ease(1.3, 1.72, s) : 0)) : spot, now = plus(path, AHEAD, 0.16 * Math.sin(Math.PI * up) * depth(w.up)), from = placed(chest, [w.two ? 0 : -0.19 * c.k, 1.38, 0]), along = unit(minus(now, from));
    if (w.two) { const [l, r] = sides(c, now, w.two, mix(along, [0, -0.12, 1], up), k); l.k = Math.min(k, 1 - (light ? ease(1.12, 1.4, s) : 0)); Object.assign(box, { left: l, right: r }); } else if (w.round) { const hold = round(w.round), b = (at.yaw || 0) - a.heading, n = Math.cos(b) + Math.sin(b) > 0 ? -1 : 1; box.right = { ...round_(c, RIGHT, hold, [-Math.cos(b) * n, 0, -Math.sin(b) * n], now, { start: 0.2 }), g: mixed(GRIPS.open, hold.g, shut), k }; } else if (w.flat) box.right = { ...handAt(palmed([0.25, -1.2 * depth(w.up), 1], [0, -1, 0], RIGHT), RIGHT, FLAT.at(c.j, RIGHT), spot), g: FLAT.g, k }; else box.right = { ...handAt(palmed(along, [0.8, 0, -0.55], RIGHT), RIGHT, PINCH.at(c.j, RIGHT), plus(now, UP, 0.013 * (1 - shut))), g: mixed(LOOSE, PINCH.g, shut), k };
    if (at?.name) things.push(held ? { name: at.name, inside: plus(now, UP, -w.up * gone), bearing: (at.yaw || 0) - a.heading, scale: gone } : { name: at.name, world: at });
    return box;
  },
  touch(c) {                                                           // `at`: the point of the world that is touched; `how`: a finger that presses, a palm laid on it, one that strokes `along` it, a grip round it
    const { a, s } = c; if (!a.at) return null; const last = a.last ?? 1e9, k = ease(0.06, 0.5, s) - ease(last - 0.5, last - 0.04, s), side = a.left ? LEFT : RIGHT, spot = c.inside([a.at.x, a.at.y, a.at.z]), way = unit(minus(spot, placed(c.bones[1], [side * 0.19 * c.k, 1.38, 0]))), how = a.how || 'lay';
    const one = side => {
      const at = side === RIGHT || !a.both ? spot : plus(spot, [a.wide || 0.2, 0, 0]);
      if (how === 'press') { const beat = Math.max(0, Math.sin(c.t * 5.6)) * (Math.sin(c.t * 0.9) > -0.5 ? 1 : 0), n = Math.floor(c.t * 5.6 / (2 * Math.PI)); return { ...handAt(palmed(unit([way[0] - side * 0.12, way[1] - 0.25, way[2]]), unit([0, -0.8, -0.35]), side), side, [side * c.tip[0], c.tip[1], c.tip[2]], plus(at, [0.03 * Math.sin(n * 2.4), 0.03 * (1 - beat), 0.025 * Math.cos(n * 1.7)])), g: GRIPS.point, k, how: { out: [0.8, -1, 0] } }; }
      if (how === 'knock') { const beat = clamp(Math.sin((c.s - 0.42) / RAP * 2 * Math.PI + Math.PI / 2) * 0.5 + 0.5, 0, 1), on = c.s > 0.3 && c.s < 0.42 + 3 * RAP ? 1 - beat : 0.75; return { ...handAt(palmed([side * -0.1, 0.12, 1], [side * -0.75, -0.65, 0.1], side), side, KNUCKLE.at(c.j, side), plus(at, [0, 0.02 * on, -0.085 * on])), g: GRIPS.fist, k, how: { out: [0.7, -1, 0] } }; }
      if (how === 'hold') { const hold = round(a.thick || 0.018), axis = a.axis || UP; return { ...round_(c, side, hold, axis, at, { start: 0.2 }), k }; }
      if (how === 'shake' || how === 'pass') {                          // towards the other's hand: palm against palm, or a thing by its edge, which stays between the two while it goes over
        const to = unit([spot[0], 0, spot[2]]), left = cross(UP, to), shut = ease(0.34, 0.5, s) - ease(last - 0.62, last - 0.46, s); if (how === 'shake') return { ...handAt(palmed(plus(to, UP, -0.12), left, side), side, FLAT.at(c.j, side), plus(at, left, -0.003)), g: mixed(GRIPS.open, GRIPS.fist, 0.46 * shut), k, how: { out: [0.7, -1, 0] } };
        return { ...handAt(palmed(plus(to, UP, 0.1), unit(plus(UP, left, 0.7)), side), side, PINCH.at(c.j, side), plus(at, to, -0.045)), g: mixed(LOOSE, PINCH.g, a.hold ? 1 : shut * 0.6), k, how: { out: [0.7, -1, 0] } };
      }
      const n = a.normal || [0, 1, 0], stroke = how === 'stroke' ? Math.sin(c.t * 2.6) : 0, along = a.along ? unit(minus(c.inside([a.at.x + a.along[0], a.at.y, a.at.z + a.along[1]]), spot)) : AHEAD, by = plus(plus(at, along, 0.085 * stroke), n, 0.006 + 0.02 * Math.max(0, how === 'stroke' ? Math.cos(c.t * 2.6) : 0));
      const point = a.fingers ? unit(plus(a.fingers, n, -dot(a.fingers, n))) : unit(plus(way, n, -dot(way, n))); return { ...handAt(palmed(point, times(n, -1), side), side, FLAT.at(c.j, side), by), g: how === 'pat' ? GRIPS.open : FLAT.g, k, how: { out: [0.8, -0.9, -0.1] } };
    };
    return { left: a.both || a.left ? one(LEFT) : null, right: a.both || !a.left ? one(RIGHT) : null, things: a.thing ? [a.thing] : how === 'pass' && a.hold ? [{ name: a.hold, side: RIGHT, p: PINCH, hang: unit([spot[0], 0, spot[2]]), ahead: 0.045 * (1 - ease(0, 0.35, Math.abs(s - PASSES))), scale: 1 }] : [] };
  },
  cue(c) {                                                             // the stick lies between the thumb and the first finger of the one, and hangs in the other
    const q = c.a.cue; if (!q) return null; const tip = c.inside(q.tip), butt = c.inside(q.butt), axis = unit(minus(tip, butt)), k = ease(0, 0.6, c.s), bridge = plus(tip, axis, -0.25), rest = [bridge[0], bridge[1] - 0.012, bridge[2]];
    return { left: c.a.stands ? null : { ...handAt(palmed(unit([axis[0] - 0.25, 0, axis[2]]), [0, -1, 0], LEFT), LEFT, FLAT.at(c.j, LEFT), rest), g: mixed(GRIPS.open, GRIPS.keys, 0.5), k, how: { out: [0.6, -1, 0] } }, right: { ...round_(c, RIGHT, round(0.0142), axis, plus(butt, axis, 0.17), { start: 0.3 }), k }, things: [] };
  },
  hand(c) {                                                            // something changes hands: both of them out with it, and back
    const { s, a } = c, out = ease(0, 0.5, s) - ease(0.75, 1.35, s), gives = a.gives, name = a.hold || 'parcel', w = FINDS[name] || FINDS.parcel, k = ease(0, 0.4, s) - ease(1.2, 1.6, s), there = gives ? s < 0.62 : s > 0.62, at = mix(placed(c.bones[1], [0, 1.02, 0.31]), [0, 1.12, 0.47], out), [l, r] = sides(c, at, w.two || 0.193, [0, -0.1, 1], k);
    return { left: l, right: r, things: there ? [{ name, inside: plus(at, UP, -w.up), scale: gives ? ease(0, 0.3, s) : ease(0.55, 0.7, s) - ease(1.3, 1.55, s) }] : [] };
  },
  gather(c) {                                                          // on one's heels: what lies about goes into the bucket, a scrap at a time
    const { a, s } = c, e = gathering(s), rim = a.at ? plus(c.inside([a.at.x, a.at.y, a.at.z]), UP, 0.4) : [0.2, c.floor + 0.4, 0.42], from = [-0.24 + 0.1 * e.n, c.floor + 0.012, 0.44 - 0.07 * e.n], at = plus(mix(from, rim, e.f), UP, 0.12 * Math.sin(Math.PI * e.f)), way = unit(minus(at, placed(c.bones[1], [-0.19 * c.k, 1.38, 0])));
    const things = a.at ? [{ name: a.at.name, world: a.at }] : []; if (e.held) things.push({ name: 'hold_scrap', side: RIGHT, p: PINCH, R: stick(0), scale: 1 });
    return { left: { ...round_(c, LEFT, RIM, [0, 0, 1], plus(rim, [0.176, -0.105, 0]), { start: 0.6 }), k: e.k }, right: { ...handAt(palmed(way, [0.8, 0, -0.55], RIGHT), RIGHT, PINCH.at(c.j, RIGHT), at), g: mixed(LOOSE, PINCH.g, e.shut), k: e.k }, things };      // the other hand steadies it by its rim
  },
  heave(c) {                                                           // both palms on what is to be pushed, the whole weight behind them
    const { a, s } = c, w = FINDS[a.at?.name] || FINDS.jukung, k = ease(0, 0.45, s) - ease(2.05, 2.45, s), to = a.at ? c.inside([a.at.x, a.at.y, a.at.z]) : [0, 0, w.gap], far = Math.hypot(to[0], to[2]) - w.deep, at = [to[0] * far / (far + w.deep), (a.at ? to[1] : c.floor) + w.up, far];
    const [l, r] = sides(c, at, w.two, plus(down(c, at), UP, 0.5), k); return { left: l, right: r, things: [] };
  },
  haul(c) { const at = placed(c.bones[1], [0, 1.02, 0.31]), [l, r] = sides(c, at, 0.193); return { left: l, right: r, things: [{ name: c.a.hold || 'parcel', inside: plus(at, UP, -FINDS.parcel.up) }] }; },
  tray(c) {                                                            // brought with both hands, as is polite here; a glass in the right one
    const cup = c.a.wide ? null : DRINKS[whole(c.a.hold)]; if (cup) { const at = placed(c.bones[1], SERVED.at), hold = round(cup.r); return { right: { ...handAt(wrapped(UP, SERVED.way, SERVED.slant, RIGHT), RIGHT, hold.at(c.j, RIGHT), at), g: hold.g }, left: null, things: [{ name: c.a.hold, side: RIGHT, p: hold, lift: cup.y, R: strawed(cup, RIGHT, SERVED.slant) }] }; }
    const [half, up] = c.a.wide || WIDE, at = placed(c.bones[1], BEFORE), [l, r] = sides(c, at, half); return { left: l, right: r, things: [{ name: c.a.hold || 'hold_plate', inside: plus(at, UP, -up) }] };
  },
  traystill(c) {                                                       // set down on the table (`at`), or taken from the counter (`fetch`)
    const { a } = c, e = serving(c.s, a.fetch), cup = a.wide ? null : DRINKS[whole(a.hold)], [half, up] = cup ? [0, cup.y] : a.wide || WIDE, name = a.hold || 'hold_plate', here = placed(c.bones[1], cup ? SERVED.at : BEFORE), at = mix(here, a.at ? plus(c.inside([a.at.x, a.at.y, a.at.z]), UP, up) : here, e.f), rises = plus(at, UP, 0.05 * Math.sin(Math.PI * e.f)), there = a.done ?? !e.held;
    if (cup) { const hold = round(cup.r), { slant, way } = SERVED; return { left: null, right: { ...handAt(wrapped(UP, way, slant, RIGHT), RIGHT, hold.at(c.j, RIGHT), rises), g: mixed(GRIPS.open, hold.g, e.shut), k: e.k }, things: there ? [] : [{ name, side: RIGHT, p: hold, lift: cup.y, R: strawed(cup, RIGHT, slant) }] }; }
    const [l, r] = sides(c, rises, half + 0.03 * (1 - e.shut), mix([0, -0.18, 1], down(c, rises), e.f), e.k); return { left: l, right: r, things: there ? (a.fetch && a.at ? [{ name, world: a.at }] : []) : [{ name, inside: plus(rises, UP, -up), scale: a.fetch && !a.at ? ease(0.6, 0.95, c.s) : 1 }] };
  },
  sweep(c) { return staff(c, 'hold_broom', 0.012); }, dig(c) { return staff(c, 'hold_spade', 0.0155); },
  shade(c) {                                                           // both hands round the pole of a parasol, upright between them
    const hold = round(0.018), [l, r] = palms(c, hold), x = (l[0] + r[0]) / 2, z = (l[2] + r[2]) / 2; return { left: { ...round_(c, LEFT, hold, UP, [x, l[1], z]), k: 1 }, right: { ...round_(c, RIGHT, hold, UP, [x, r[1], z]), k: 1 }, things: null };
  },
  angle(c) {                                                           // the rod stands as whoever fishes does (activities.js)
    if (c.a.hold !== 'play_rod') return null;
    const p = (x, y, z) => [-x, c.floor + y / c.size, -z], a = p(0.174, 1.0, -0.05), b = p(0.163, 1.16, -0.33), axis = unit(minus(b, a)), hold = round(0.02);
    return { right: { ...round_(c, RIGHT, hold, axis, a, { start: 0.2 }), k: 1 }, left: { ...round_(c, LEFT, round(0.016), axis, b, { start: 0.2 }), k: 1 }, things: null };
  },
  ride(c) {                                                            // the grips of that very scooter (riding.js)
    const { bars, on } = c.a; if (!bars) return on?.behind ? { left: { ...lap(c, LEFT), k: 1 }, right: { ...lap(c, RIGHT), k: 1 }, things: [] } : null;
    const hold = round(0.018), one = side => { const [at, axis] = bars[side > 0 ? 0 : 1]; return { ...round_(c, side, hold, axis, at, { slant: 0.05, start: 0.35, how: { out: [0.75, -0.8, -0.35] } }), k: 1 }; }; return { left: one(LEFT), right: one(RIGHT), things: null };
  },
  greet(c) {                                                           // palms joined before the chest: om swastyastu
    const at = placed(c.bones[1], [0, 1.29, 0.26]), f = ease(0, 0.45, c.s), one = side => ({ ...handAt(palmed([0, 0.765, 0.644], [-side, 0, 0], side), side, [side * (c.j.palm - 0.001), 0.7, c.j.middle], at), g: PRAY, k: f, how: { out: [1.1, -0.7, -0.05] } }); return { left: one(LEFT), right: one(RIGHT), things: [] };
  },
  hail(c) {                                                            // a hand up, open, that swings from the elbow
    const w = 0.28 * Math.sin(c.s * 8.5) - 0.08, at = placed(c.bones[1], [-0.35 + 0.32 * Math.sin(w), 1.28 + 0.32 * Math.cos(w), 0.18]);
    return { right: { ...handAt(palmed([Math.sin(w), Math.cos(w), 0.08], AHEAD, RIGHT), RIGHT, FLAT.at(c.j, RIGHT), at), g: GRIPS.open, k: ease(0, 0.35, c.s), how: { out: [0.8, -1, -0.1] } }, left: null, things: [] };
  },
  clap(c) {                                                            // the right hand comes down on the left one, a little across it
    const apart = applause(c.s), f = ease(0, 0.3, c.s), at = placed(c.bones[1], [0, 1.2, 0.29]), one = side => ({ ...handAt(palmed([side * -0.16, side > 0 ? 0.5 : 0.62, 0.8], [-side, side > 0 ? 0.22 : -0.22, 0], side), side, FLAT.at(c.j, side), plus(at, [side, side > 0 ? -0.25 : 0.3, 0], 0.003 + 0.085 * apart)), g: PRAY, k: f, how: { out: [1.05, -0.75, -0.05] } });
    return { left: one(LEFT), right: one(RIGHT), things: [] };
  },
  offer(c) { const at = plus(face(c).lips, [0, -0.02, 0.062]), one = side => ({ ...handAt(palmed([0, 0.787, 0.617], [-side, 0, 0], side), side, [side * (c.j.palm - 0.001), 0.7, c.j.middle], at), g: PRAY, k: 1, how: { out: [1, -0.8, 0] } }); return { left: one(LEFT), right: one(RIGHT), things: [] }; },
  climb(c) {                                                           // the hand on the coping, flat, fingers over the far edge; a high wall takes both
    const { leap } = c.a; if (!leap) return null; const u = c.s, down_ = (p, by) => minus(c.inside([p[0], p[1] - by, p[2]]), c.inside(p)), one = (side, p, k) => { if (k <= 0) return null; const at = c.inside(p), n = unit(down_(p, 0.2)), way = unit(minus(at, placed(c.bones[1], [side * 0.19 * c.k, 1.38, 0]))), h = Math.sin(c.a.heading), v = -Math.cos(c.a.heading), on = unit(minus(c.inside([p[0] + h * 0.2, p[1], p[2] + v * 0.2]), at)); return { ...handAt(palmed(unit(plus(on, way, 0.25)), n, side), side, FLAT.at(c.j, side), at), g: GRIPS.open, k, how: { out: [0.9, -0.5, -0.4] } }; };
    const main = -leap.side, first = leap.tall ? 0.1 : 0.14, k = ease(first, first + 0.1, u) - ease(0.6, 0.72, u), both = (leap.tall ? ease(0.1, 0.2, u) - ease(0.4, 0.5, u) : 0), a = one(main, leap.grip, k), b = one(-main, leap.other, both);
    return { left: main > 0 ? a : b, right: main > 0 ? b : a, things: [] };
  },
  sit(c) { return c.a.sits && !c.a.hold && !c.a.load ? { left: { ...lap(c, LEFT), k: 0.96 }, right: { ...lap(c, RIGHT), k: 0.96 }, things: [] } : null; },
};
Object.assign(PLANS, { haulstill: PLANS.haul, shaded: PLANS.shade });
/// The way from between the shoulders to what both hands are on: the fingers go along it.
const down = (c, at) => unit(minus(at, placed(c.bones[1], [0, 1.38, 0])));
const RIM = round(0.012), again = c => { const fresh = c.hands.put !== c.hands.since; c.hands.put = c.hands.since; return fresh; };      // the first moment of a gesture
const PRAY = mixed(GRIPS.lay, GRIPS.open, 0.5); PRAY[7] = 0.03; PRAY[4] = 0.05;

/// Something long held in both hands, as gestures.js moves it: it goes through the two palms, and they close round it.
function staff(c, name, r) {
  const hold = round(r), [high, low] = palms(c, hold), axis = unit(minus(high, low)); return { left: { ...round_(c, LEFT, hold, axis, high), k: 1 }, right: { ...round_(c, RIGHT, hold, axis, low), k: 1 }, things: name ? [{ name, along: [low, high] }] : [] };
}
/// What is lifted: a bar across both hands, a dumbbell in each (training.js moves them).
function lifted(c) {
  const bell = c.a.hold.startsWith('bell_'), hold = round(bell ? 0.016 : 0.0145), [l, r] = palms(c, hold), span = unit(minus(l, r)), middle = mix(l, r, 0.5), wide = Math.hypot(...minus(l, r)) / 2, thumb = side => times(span, -side), at = side => (bell ? (side > 0 ? l : r) : plus(middle, span, side * wide));
  const one = side => ({ ...round_(c, side, hold, bell ? [-side, 0, 0] : thumb(side), at(side), { slant: 0.04 }), k: 1 });
  return { left: one(LEFT), right: one(RIGHT), things: bell ? [LEFT, RIGHT].map(side => ({ name: c.a.hold, inside: at(side) })) : [{ name: c.a.hold, inside: middle, tilt: Math.atan2(-span[1], Math.hypot(span[0], span[2])), bearing: Math.atan2(span[2], span[0]) }] };
}

/// Hands with nothing particular to do: [left, right]. Raised, they open; running, they close.
const SHUT = mixed(GRIPS.rest, GRIPS.fist, 0.45), SOFT = mixed(GRIPS.rest, GRIPS.open, 0.7), REINS = round(0.018).g;
/// A quarrel: fists before one's face, or open palms; one goes from one to the other at once (moves.js).
const FISTS = new Set(['guard', 'jab', 'cross', 'shield']), SHUTS = [GRIPS.fist, GRIPS.fist], PALMS = [GRIPS.open, GRIPS.open];
const IDLE = { guard: SHUTS, jab: SHUTS, cross: SHUTS, shield: SHUTS, shove: PALMS, plead: PALMS, reel: [SOFT, SOFT], sore: [GRIPS.rest, SOFT], dance: [SOFT, SOFT], run: [SHUT, SHUT], wave: [GRIPS.rest, GRIPS.open], hail: [GRIPS.rest, GRIPS.open], startle: [GRIPS.open, GRIPS.open], signal: [GRIPS.point, GRIPS.open], argue: [SOFT, SOFT], stretch: [SOFT, SOFT], laugh: [GRIPS.rest, LAP], sing: [SOFT, SOFT], cheer: [SOFT, SOFT], pedal: [REINS, REINS], ride: [REINS, REINS], sail: [SHUT, SHUT], mallet: [GRIPS.rest, round(0.012).g], plant: [GRIPS.rest, GRIPS.pinch], work: [LAP, LAP], kite: [GRIPS.pinch, GRIPS.pinch], angle: [REINS, REINS], paddle: [REINS, REINS], carry: [GRIPS.rest, LAP], held: [GRIPS.rest, LAP], rest: [LAP, LAP], crouch: [GRIPS.rest, GRIPS.pinch], scatter: [GRIPS.rest, SOFT] };

Object.assign(IDLE, { scold: [GRIPS.rest, GRIPS.point], fist: [SOFT, GRIPS.fist], crossed: [SOFT, SOFT], hips: [GRIPS.lay, GRIPS.lay], waveoff: [GRIPS.rest, GRIPS.open] });

/// The palm on what the hand strays over: fingers up and ahead along a wall, spread among the heads of the rice.
function strayed(c, b, side) {
  const at = c.inside([b.x, b.y, b.z]), n = unit(minus(c.inside([b.x + b.n[0], b.y + b.n[1], b.z + b.n[2]]), at)), flat = n[1] > 0.7, rice = b.what === 'rice', sway = Math.sin(c.t * 3.1), point = flat ? [side * (rice ? 0.55 : 0.3), rice ? -0.12 : 0, 0.9] : [0, 0.35, 0.8];
  return { ...handAt(palmed(unit(plus(point, n, -dot(point, n))), times(n, -1), side), side, FLAT.at(c.j, side), plus(plus(at, n, rice ? 0.012 * sway : 0.004), AHEAD, rice ? 0.03 * Math.sin(c.t * 1.9) : 0)), g: rice ? STRAY.rice : b.what === 'trunk' ? STRAY.trunk : STRAY.wall, how: { out: flat ? [0.8, -0.9, -0.3] : [0.75, -1, -0.2], hold: FLAT.at(c.j, side) } };
}
const STRAY = { wall: mixed(GRIPS.lay, GRIPS.open, 0.3), trunk: mixed(GRIPS.lay, GRIPS.rest, 0.55), rice: mixed(GRIPS.open, GRIPS.rest, 0.35) };

// ------------------------------------------------------------------------------------------------ one person's hands

/// An arm as it is, seen from the chest: how the shoulder, the elbow and the wrist are turned, and how far the shoulder came
/// along. Halfway between two of them is an arm again, so any movement may give way to any other at any time.
function armOf(chest, upper, fore, side, k, w, h, d) {
  const C = columns(chest), U = columns(upper), S0 = [side * 0.19 * k, 1.38, 0], S = placed(upper, S0);
  return { U: both(inverse(C), U), F: both(inverse(U), columns(fore)), S: unturned(C, minus(S, placed(chest, S0))), w, h, d };
}
const angle = v => Math.atan2(Math.sin(v), Math.cos(v));
const partly = (a, b, f) => (f <= 0 ? a : f >= 1 ? b : { U: between(a.U, b.U, f), F: between(a.F, b.F, f), S: mix(a.S, b.S, f), w: a.w + angle(b.w - a.w) * f, h: a.h + (b.h - a.h) * f, d: a.d + (b.d - a.d) * f });
/// The two bones of such an arm.
function boned(chest, arm, side, k) {
  const C = columns(chest), S0 = [side * 0.19 * k, 1.38, 0], E0 = [side * (0.19 * k + 0.022), 1.11, 0], U = both(C, arm.U), upper = bone(U, S0, plus(placed(chest, S0), turned(C, arm.S)));
  return [upper, bone(both(U, arm.F), E0, placed(upper, E0))];
}

const TURN = 0.32;                                    // seconds from one thing one does to the next
/// What one does sitting with a hand that is not needed on one's thigh: it leaves from there and comes back there.
const LAPPED = new Set(['drink', 'eat', 'dine', 'phone', 'call', 'photo', 'greet', 'hail', 'hand', 'listen', 'idle', 'sit', 'offer', 'type']);
export class Hands {
  constructor() { this.key = ''; this.s = 0; this.since = -9; this.arms = null; this.from = null; this.grips = [GRIPS.rest, GRIPS.rest]; this.were = null; this.things = []; this.kept = []; this.had = new Set(); this.ways = {}; this.grip = new Float32Array(32); }

  /// Poses both hands for this frame. `c`: the actor `a`, what it does (`state`, for `s` seconds), the person's own clock `t`,
  /// the posture asked for (`want`), the bones (changed here), the joints of the hands `j`, the lips and the eyes on the head
  /// hanging nowhere, the breadth `k`, the height `size`, the sole (`floor`), `now` in seconds, and `inside`, which brings a
  /// point of the world into the body. Leaves in `things` what is held: see where().
  pose(c) {
    const { a, bones, want, j, k, now } = c, chest = bones[1], hold = a.hold && a.state !== 'traystill' ? a.hold : '';
    c.hands = this; c.dt = clamp(now - (this.now ?? now), 0, 0.1); this.now = now;
    c.tip ||= j.tip ||= tipOf(j); c.key = j.key ||= keyOf(j);
    const key = (FISTS.has(c.state) ? 'guard' : c.state) + '/' + hold + (a.cup ? '/' + a.cup.name : ''), again = key === this.key && c.s < this.s - 0.4 && !/^(drink|walk|run|talk|idle|carry|held|haul|tray|shade)/.test(c.state);
    this.s = c.s;
    if (key !== this.key || again) {
      this.from = this.arms; this.were = this.grips; this.since = now; this.ways = {}; this.key = key;
      this.kept = (this.things || []).filter(t => t.side && t.scale !== 0); this.had = new Set((this.things || []).map(t => t.name));
    }
    const plan = /^(bar|bell)_|^gym_latbar$/.test(hold) ? lifted(c) : hold === 'hold_paddle' ? staff(c, null, 0.0155) : PLANS[c.state]?.(c) || null, loose = IDLE[c.state], f = ease(0, FISTS.has(c.state) || c.state === 'shove' || c.state === 'reel' ? 0.12 : TURN, now - this.since), out = [null, null], grips = [null, null];
    if (hold === 'hold_paddle') { const [l, r] = palms(c, round(0.0155)); plan.things = [{ name: hold, inside: mix(l, r, 0.5), tilt: Math.atan2(r[1] - l[1], Math.hypot(l[0] - r[0], l[2] - r[2])), bearing: Math.atan2(l[2] - r[2], l[0] - r[0]) }]; }
    const seated = a.sits && LAPPED.has(c.state) && !a.load ? a.sits.f ?? 1 : 0;
    [LEFT, RIGHT].forEach((side, i) => {
      const at = i ? 5 : 3, w = i ? want.wr : want.wl, h = i ? want.hr : want.hl, hand = plan && (i ? plan.right : plan.left), raised = ease(0.7, 1.5, i ? want.er : want.el);
      let g = seated ? LAP : loose ? loose[i] : c.state === 'talk' ? mixed(GRIPS.rest, SOFT, raised) : GRIPS.rest, arm = null;
      if (hand || seated || this.from) {
        let was = arm = armOf(chest, bones[at], bones[at + 1], side, k, w, h, 0);
        if (seated) { const o = lap(c, side), to = reach(chest, side, k, o.W, o.Q, o.how); was = arm = partly(was, armOf(chest, to.upper, to.fore, side, k, to.w, to.h, to.d), seated); }
        if (hand) { const to = reach(chest, side, k, hand.W, hand.Q, hand.how), full = hand.k ?? 1; arm = partly(was, armOf(chest, to.upper, to.fore, side, k, to.w, to.h, to.d), full); g = mixed(g, hand.g, ease(0, 0.6, full)); }
        if (f < 1) arm = partly(this.from ? this.from[i] : was, arm, f);
      }
      if (f < 1 && this.were) g = mixed(this.were[i], g, f);
      if (a.brush?.side === side && !hand && !seated && a.brush.k > 0.004) { const b = a.brush, o = strayed(c, b, side), to = reach(chest, side, k, o.W, o.Q, o.how); arm = partly(arm || armOf(chest, bones[at], bones[at + 1], side, k, w, h, 0), armOf(chest, to.upper, to.fore, side, k, to.w, to.h, to.d), b.k); g = mixed(g, o.g, b.k); }       // it strays along what one walks by (brush.js)
      if (arm) { [bones[at], bones[at + 1]] = boned(chest, arm, side, k); if (i) { want.wr = arm.w; want.hr = arm.h; } else { want.wl = arm.w; want.hl = arm.h; } }
      out[i] = arm; grips[i] = g; this.grip.set(g, i * 16); this.grip[i * 16 + 15] = arm ? arm.d : 0;
    });
    if (f >= 1) { this.from = null; this.kept = []; }
    this.arms = out[0] || out[1] ? out.map((arm, i) => arm || armOf(chest, bones[i ? 5 : 3], bones[i ? 6 : 4], i ? RIGHT : LEFT, k, i ? want.wr : want.wl, i ? want.hr : want.hl, 0)) : null;
    this.grips = grips;
    this.things = plan ? plan.things : null; this.own = !!plan;
    const names = new Set((this.things || []).map(t => t.name));
    this.kept = this.kept.filter(t => !names.has(t.name));
    return this.grip;
  }

  /// Where each thing is in the world: [{ name, at, X, Y, Z, scale }], the last three its own axes. `root`: the body's place,
  /// `bones`, `want` as pose() left them. Null when the hands hold what they hold as before (a basket, a parasol).
  where(c, root) {
    if (this.things === null && !this.kept.length) return null;
    const R = columns(root).map(unit), f = ease(0, TURN, c.now - this.since), first = f < 1 ? ease(0, 0.35, f) : 1, hands = {}, of = side => (hands[side] ||= handOf(c.bones[side > 0 ? 4 : 6], side, side > 0 ? c.want.wl : c.want.wr, side > 0 ? c.want.hl : c.want.hr, this.grip[side > 0 ? 15 : 31]));
    const place = (t, scale) => {
      if (t.world) return { name: t.name, at: [t.world.x, t.world.y, t.world.z], yaw: t.world.yaw || 0, scale };
      let at, A;
      if (t.hang) { at = plus(inHand(of(t.side), t.side, t.p.at(c.j, t.side)), t.hang, t.ahead || 0); A = [cross(UP, t.hang), UP, t.hang]; } else if (t.side) { const h = of(t.side); at = inHand(h, t.side, t.p.at(c.j, t.side)); A = both(h.Q, t.R); if (t.lift) at = plus(at, A[1], -t.lift * scale); } else if (t.along) {
        const [low, high] = t.along, axis = unit(minus(high, low)), X = unit(plus([-1, 0, 0], axis, axis[0])); at = plus(low, axis, t.name === 'hold_broom' ? -Math.max(0, low[1] - c.floor) / Math.max(0.5, axis[1]) : -0.66); A = [X, axis, cross(X, axis)];
      } else { at = t.inside; const b = t.bearing || 0, l = t.tilt || 0, X = [-Math.cos(b) * Math.cos(l), Math.sin(l), -Math.sin(b) * Math.cos(l)], Z = unit(cross(X, UP)); A = [X, cross(Z, X), Z]; }
      const M = both(R, A), p = placed(root, at);
      return { name: t.name, at: p, X: M[0], Y: M[1], Z: M[2], scale };
    };
    const scaled = t => (t.scale ?? 1) * (t.side && !c.a.cup && !c.a.bag && !this.had.has(t.name) ? 0.4 + 0.6 * first : 1);
    return [...(this.things || []).filter(t => (t.scale ?? 1) > 0.02).map(t => place(t, scaled(t))), ...this.kept.map(t => place(t, 1 - ease(0.35, 0.9, f))).filter(t => t.scale > 0.02)];
  }
}
/// The tip of the forefinger that points, and what of a hand over the keys touches them: from the joints alone.
const tipOf = j => curled(plus(j.tips[3], [0, -0.004, 0]), 4, j, GRIPS.point), keyOf = j => curled(plus(j.tips[2], [-0.004, -0.003, 0]), 3, j, GRIPS.keys);
