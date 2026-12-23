// What people do with their hands: eat, drink, look at a phone, take a picture, pick something up, greet. Each one is a
// few arm poses worked out so that the palm really gets to the mouth, the chest or the ground, with a beginning, a middle
// and an end; characters.js blends in and out of them. And the small things they hold, drawn in the palm.

import { brick, quad } from './shapes.js';
import { lump, rod, turned } from './refine.js';
import { model } from './activities.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, v) => { const f = clamp((v - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); };
/// The middle of the left palm, on the figure standing with its arms down.
export const PALM = [0.183, 0.756, 0.053];
/// A point of a hand once the forearm is turned along its length by `w` and the hand bent by `h` towards the palm (the
/// shader of characters.js does the same). `side`: 1 the left, -1 the right.
export function wrist(p, side, w, h) {
  const y = p[1]; let [x, v, z] = [p[0] - side * 0.212, y - 0.845, p[2] - 0.026], c = Math.cos(side * h * ease(0.87, 0.8, y)), n = Math.sin(side * h * ease(0.87, 0.8, y));
  [x, v] = [c * x + n * v, c * v - n * x]; c = Math.cos(side * w * ease(1.06, 0.85, y)); n = Math.sin(side * w * ease(1.06, 0.85, y));
  return [c * x + n * z + side * 0.212, v + 0.845, c * z - n * x + 0.026];
}
/// Arm forward, arm out, elbow, elbow sideways, forearm turned, wrist bent: found by search, so that the palm is at a place
/// and faces the right way. Fingers at the lips; a glass one drinks from; the same before the chest; a hand flat under a
/// plate; a phone read, and the other thumb on it; the phone at eye height; palms joined; a hand up, open.
export const ARMS = {
  mouth: [0.45, 0.03, 2.4, 0.55, 1.45, 0.37],
  glass: [0.56, -0.05, 2.4, 0.66, 0.57, -0.23],
  cup: [-0.19, -0.05, 1.63, 0.97, 0.75, 0.06],
  plate: [-0.08, -0.04, 1.13, -0.89, 0.09, 0.67],
  phone: [0.09, -0.04, 1.89, 1.12, 1.5, 0.45],
  tap: [-0.07, 0.47, 2.4, 0.66, -1.06, -0.31],
  eyes: [0.87, 0.58, 1.72, 0.59, 1.07, -0.24],
  palms: [-0.08, 0.02, 2.4, 0.98, 0.1, -0.92],
  wave: [0.28, 0.85, 2.4, -0.9, -1.36, -0.71],
  down: [1.4, 0.02, 0.1, 0.1, -0.5, 0.3], rest: [0.03, 0.085, 0.24, 0, -0.35, 0.06],
};
const set = (p, side, [a, o, e, b, w, h]) => { p['a' + side] = a; p['o' + side] = o; p['e' + side] = e; p['b' + side] = b; p['w' + side] = w; p['h' + side] = h; };
const between = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);

/// How long each lasts, in seconds; the others go on until something else is done.
export const LASTS = { eat: 5.2, drink: 3, take: 1.35, photo: 1.1 };
export const GESTURES = new Set(['eat', 'drink', 'phone', 'photo', 'take', 'greet', 'hail']);

/// Fills posture `p`. `s`: seconds since it began, `t`: a clock that is never quite the same for two people.
export function gesture(p, state, s, t) {
  const sin = Math.sin;
  if (state === 'eat') {                                              // the plate in the left hand; with the right one, as one eats in Bali
    const beat = s % 1.7, f = ease(0, 0.5, beat) - ease(0.78, 1.25, beat);
    set(p, 'l', ARMS.plate); set(p, 'r', between(ARMS.cup, ARMS.mouth, f)); p.nod = 0.3 - 0.2 * f + 0.025 * sin(t * 7) * (1 - f); p.lean = 0.05;
  } else if (state === 'drink') {
    const f = ease(0, 0.6, s) - ease(2.2, 2.8, s), up = ease(0.5, 0.9, s) - ease(1.9, 2.3, s);
    set(p, 'r', between(ARMS.cup, ARMS.glass, f)); p.nod = 0.06 - 0.26 * up; p.lean = -0.03 * up; p.tip = up;
  } else if (state === 'phone') {                                     // read in one hand, the other thumb now and then
    set(p, 'r', ARMS.phone); set(p, 'l', between(ARMS.rest, ARMS.tap, 0.93 + 0.05 * sin(t * 5.1) * ease(0, 0.5, sin(t * 0.7)))); p.nod = 0.42 - 0.3 * ease(0.93, 0.99, sin(t * 0.41)); p.turn = 0.05 * sin(t * 0.5);
  } else if (state === 'photo') {
    set(p, 'r', ARMS.eyes); set(p, 'l', ARMS.eyes); p.nod = 0.02;
  } else if (state === 'take') {                                      // down on bent knees, the back following, one hand to the ground
    const f = ease(0, 0.5, s) - ease(0.75, 1.3, s);
    p.lean = 1.15 * f; p.tl = 1.32 * f; p.kl = 1.78 * f + 0.03; p.tr = 1.12 * f; p.kr = 1.8 * f + 0.03; set(p, 'r', between(ARMS.rest, ARMS.down, f)); p.al = 0.35 * f; p.el = 0.2 + 0.6 * f; p.nod = 0.25 * f; p.out = 0.16;
  } else if (state === 'hail') {                                      // a hand up, open, that swings from the elbow
    set(p, 'r', ARMS.wave); p.br += 0.2 * sin(s * 8.5); p.or += 0.05 * sin(s * 8.5 - 0.5); p.turn = -0.06;
  } else {                                                            // palms joined, a small bow of the head: om swastyastu
    set(p, 'r', ARMS.palms); set(p, 'l', ARMS.palms); const bow = ease(0.15, 0.5, s) - ease(0.85, 1.25, s); p.nod = 0.06 + 0.2 * bow; p.lean = 0.02 + 0.07 * bow;
  }
}

/// Someone who speaks: a hand comes up with what matters, beats it once or twice and rests; then it is the other's turn.
export function speaking(p, t) {
  const turn = t / 3.3, n = Math.floor(turn), at = (turn - n) * 3.3, up = ease(0.1, 0.55, at) - ease(1.9, 2.6, at), beat = up * Math.sin(at * 5.2) * (n % 3 ? 1 : 0.4), side = n % 4 === 1 ? 'l' : 'r', other = side === 'l' ? 'r' : 'l', big = 0.65 + 0.35 * Math.abs(Math.sin(n * 2.3));
  p['a' + side] = 0.06 + 0.34 * up * big + 0.05 * beat; p['e' + side] = 0.3 + 1.05 * up * big + 0.13 * beat; p['o' + side] = 0.085 + 0.08 * up; p['b' + side] = 0.1 * up; p['w' + side] = -0.35 + 1.2 * up; p['h' + side] = 0.06 - 0.25 * beat;
  p['a' + other] = 0.05 + 0.1 * up; p['e' + other] = 0.32 + 0.22 * up;
  p.nod = 0.05 * Math.sin(at * 2.6) * up; p.turn = 0.05 * Math.sin(t * 0.9); p.twist = (side === 'l' ? -0.04 : 0.04) * up;
}

// ------------------------------------------------------------------------------------------------ what they hold

const DARK = [0.07, 0.07, 0.08], SCREEN = [0.42, 0.6, 0.72], GLASS = [0.78, 0.86, 0.86], ORANGE = [0.93, 0.55, 0.14], STRAW = [0.86, 0.82, 0.68], CLEAR = [0.66, 0.8, 0.86], CAP = [0.16, 0.4, 0.7], WHITE = [0.9, 0.89, 0.85], RICE = [0.94, 0.92, 0.84], GREEN = [0.25, 0.42, 0.16], CHILLI = [0.68, 0.17, 0.1], LEAF = [0.32, 0.46, 0.2];
const phone = () => model([DARK, SCREEN, [0.86, 0.9, 0.92]], o => {
  brick(o, -0.037, 0.037, -0.077, 0.077, -0.0045, 0.0045, 0);
  quad(o, [-0.034, -0.073, 0.0052], [0.034, -0.073, 0.0052], [0.034, 0.073, 0.0052], [-0.034, 0.073, 0.0052], 1);
  for (let k = 0; k < 4; k++) quad(o, [-0.028, 0.05 - k * 0.028, 0.0058], [0.028 - 0.012 * (k % 2), 0.05 - k * 0.028, 0.0058], [0.028 - 0.012 * (k % 2), 0.062 - k * 0.028, 0.0058], [-0.028, 0.062 - k * 0.028, 0.0058], 2);
  lump(o, -0.02, 0.058, -0.006, 0.009, 0.009, 0.003, 0, 3, 8);
});
const glass = () => model([GLASS, ORANGE, STRAW], o => { turned(o, 0, 0, [[0.027, -0.055], [0.029, -0.05], [0.032, 0.035]], 1, 12); turned(o, 0, 0, [[0.0325, 0.03], [0.034, 0.058], [0.031, 0.056], [0.0305, 0.032]], 0, 12); rod(o, [[0.01, -0.02, 0, 0.0028], [0.024, 0.1, 0.004, 0.0028]], 2, 5); });
const bottle = () => model([CLEAR, CAP, WHITE], o => { turned(o, 0, 0, [[0.029, -0.085], [0.031, -0.08], [0.031, 0.05], [0.026, 0.072], [0.012, 0.094], [0.012, 0.104]], 0, 12); turned(o, 0, 0, [[0.0318, -0.03], [0.0318, 0.025]], 2, 12); turned(o, 0, 0, [[0.0145, 0.102], [0.0145, 0.118], [0.004, 0.12]], 1, 10); });
const plate = () => model([LEAF, RICE, CHILLI, GREEN, [0.5, 0.3, 0.14]], o => { turned(o, 0, 0, [[0.05, 0], [0.1, 0.012], [0.112, 0.02], [0.1, 0.019], [0.05, 0.008], [0.002, 0.008]], 0, 18); lump(o, 0, 0.022, 0, 0.045, 0.026, 0.045, 1, 5, 10); lump(o, 0.058, 0.02, 0.02, 0.024, 0.012, 0.02, 4, 4, 8); lump(o, -0.055, 0.019, 0.025, 0.024, 0.01, 0.022, 3, 4, 8); lump(o, 0.005, 0.02, -0.06, 0.022, 0.01, 0.015, 2, 4, 8); });
const fruit = () => model([[0.36, 0.1, 0.2], GREEN], o => { lump(o, 0, 0, 0, 0.031, 0.029, 0.031, 0, 6, 10); lump(o, 0, 0.029, 0, 0.015, 0.005, 0.015, 1, 3, 6); });
export const HELD_PROPS = { hold_phone: phone, hold_glass: glass, hold_bottle: bottle, hold_plate: plate, hold_fruit: fruit };

/// The things to draw, once the crew has said where the palms are (`a.palm`, right and left).
export function held(actors) {
  const out = [];
  for (const a of actors) {
    if (!a.hold || !a.palm) continue;
    const plate = a.hold === 'hold_plate', [x, y, z] = a.palm[plate ? 1 : 0], fx = Math.sin(a.heading), fz = -Math.cos(a.heading), tip = a.palm.tip || 0;
    if (plate) out.push({ name: a.hold, x: x + fx * 0.02, y: y + 0.012, z: z + fz * 0.02, yaw: a.heading });
    else if (a.hold === 'hold_phone') { const up = a.state === 'photo'; out.push({ name: a.hold, x: x + fx * 0.012, y: y + 0.035, z: z + fz * 0.012, yaw: a.heading, pitch: up ? 0 : -0.75, roll: up ? Math.PI / 2 : 0 }); }
    else out.push({ name: a.hold, x: x + fx * 0.02, y: y + 0.01, z: z + fz * 0.02, yaw: a.heading, pitch: 0.95 * tip });
  }
  return out;
}
