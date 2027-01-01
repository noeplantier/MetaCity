// What people do with their hands: eat, drink, look at a phone, take a picture, pick something up, greet. Each one is a
// few arm poses worked out so that the palm really gets to the mouth, the chest or the ground, with a beginning, a middle
// and an end; characters.js blends in and out of them. And the small things they hold, drawn in the palm. For whoever
// stands near, hands.js then takes over the two arms, so that the hand really is on the thing: what the back, the legs and
// the head do, and when, is here for both.

import { brick, quad } from './shapes.js';
import { lump, rod, turned } from './refine.js';
import { model } from './activities.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, v) => { const f = clamp((v - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); };
/// The middle of the left palm, on the figure standing with its arms down.
export const PALM = [0.183, 0.756, 0.053];
/// A point of a hand once the forearm is turned along its length by `w` and the hand bent by `h` towards the palm (the
/// shader of characters.js does the same). `side`: 1 the left, -1 the right; `d`: leant towards the thumb.
export function wrist(p, side, w, h, d = 0) {
  const y = p[1]; let [x, v, z] = [p[0] - side * 0.212, y - 0.845, p[2] - 0.026], c = Math.cos(side * h * ease(0.87, 0.8, y)), n = Math.sin(side * h * ease(0.87, 0.8, y));
  [x, v] = [c * x + n * v, c * v - n * x]; if (d) { c = Math.cos(d * ease(0.87, 0.8, y)); n = Math.sin(d * ease(0.87, 0.8, y)); [v, z] = [c * v + n * z, c * z - n * v]; }
  c = Math.cos(side * w * ease(1.06, 0.85, y)); n = Math.sin(side * w * ease(1.06, 0.85, y));
  return [c * x + n * z + side * 0.212, v + 0.845, c * z - n * x + 0.026];
}
/// Arm forward, arm out, elbow, elbow sideways, forearm turned, wrist bent: found by search, so that the palm is at a place
/// and faces the right way. Fingers at the lips; a glass one drinks from; the same before the chest; a hand flat under a
/// plate; a phone read, and the other thumb on it; the phone at eye height; palms joined; a hand up, open; fingers over a
/// dish on the table; a hand resting on that table; the side of a parcel.
export const ARMS = {
  mouth: [0.45, 0.03, 2.4, 0.55, 1.45, 0.37],
  glass: [0.56, -0.05, 2.4, 0.66, 0.57, -0.23],
  cup: [-0.19, -0.05, 1.63, 0.97, 0.75, 0.06],
  plate: [-0.08, -0.04, 1.13, -0.89, 0.09, 0.67],
  phone: [0.09, -0.04, 1.89, 1.12, 1.5, 0.45],
  ear: [0.62, 0.36, 2.42, 0.12, 0.6, 0.1],
  tap: [-0.07, 0.47, 2.4, 0.66, -1.06, -0.31],
  eyes: [0.87, 0.58, 1.72, 0.59, 1.07, -0.24],
  palms: [-0.08, 0.02, 2.4, 0.98, 0.1, -0.92],
  wave: [0.28, 0.85, 2.4, -0.9, -1.36, -0.71],
  low: [0.15, -0.02, 0.7, -0.36, -0.23, -0.21], high: [-0.28, -0.04, 2.12, 0.84, 0.54, 0.11],            // the two hands on a broom
  reach: [0.63, -0.05, 0.12, 0.01, -1.49, -0.58], belly: [-0.25, -0.04, 1.77, 0.8, 0.54, 1.05], folded: [-0.01, -0.01, 0.79, -0.51, -1.03, 0.57],
  push: [0.25, 0.42, 1.7, 0.4, -0.79, -1.09], open: [0.06, 0.06, 1.1, 0.02, 1.42, 0.37],
  dish: [0.57, 0.13, 1, -0.9, -1.44, 0.43], table: [0.02, 0.53, 1.84, 0.77, -0.16, 0.07], box: [0.01, -0.04, 1.05, 0.17, 0.48, 0.2],
  down: [1.4, 0.02, 0.1, 0.1, -0.5, 0.3], rest: [0.03, 0.085, 0.24, 0, -0.35, 0.06],
};
/// What the arms do while one waits (looks.js, `rest`), the left then the right: a hand on the hip, or both; folded before
/// the chest; behind the back; one hand in the other. And how wide a belly each still goes round.
const HIP = [-0.45, 0.95, 0.12, -1.7, -0.47, -0.05], BEHIND = [-0.48, 0.28, 0.05, -1.14, -1.5, -0.03];
export const AT_REST = { hip: [null, HIP, 2], hips: [HIP, HIP, 2], fold: [[0.18, 0.07, 0.15, -1.53, -1.37, 0], [0.33, 0.01, 0.17, -1.48, -1.07, -0.01], 0.35], back: [BEHIND, [-0.5, 0.3, 0.12, -1.02, -1.5, -0.03], 0.8], clasp: [ARMS.folded, ARMS.folded, 0.35] };
/// Brings the arms of `p` there now and then, for as much of the time as is theirs. `t`: their own clock.
export function atRest(p, { rest, often, beat, phase }, fat, t) {
  const at = AT_REST[rest]; if (!at || fat > at[2]) return;
  const least = Math.cos(Math.PI * often), f = ease(least, least + 0.22, Math.sin(t * 0.17 * beat + phase)); if (!f) return;
  at.slice(0, 2).forEach((arm, i) => { const s = i ? 'r' : 'l'; if (arm) ['a', 'o', 'e', 'b', 'w', 'h'].forEach((k, j) => { p[k + s] += (arm[j] - p[k + s]) * f; }); });
}
const set = (p, side, [a, o, e, b, w, h]) => { p['a' + side] = a; p['o' + side] = o; p['e' + side] = e; p['b' + side] = b; p['w' + side] = w; p['h' + side] = h; };
const between = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);

/// How long each lasts, in seconds; the others go on until something else is done.
export const LASTS = { eat: 5.2, dine: 5.2, drink: 3.6, take: 1.85, put: 1.85, photo: 1.7, hand: 1.65, gather: 3.7, heave: 2.55, greet: 2.4 };
/// A drink, moment by moment. `how`: 'table' it stands there and goes back to its place, 'bag' it comes out of the bag and
/// goes back in, 'on' it stays in the hand from one sip to the next. k: how much the hand is on it; shut: how closed; held:
/// it goes with the hand; f: on its way to the lips; up: tipped; out: out of the bag.
export function sips(s, how = 'on') {
  if (how === 'table') return { k: ease(0, 0.5, s) - ease(3.12, 3.58, s), shut: ease(0.36, 0.54, s) - ease(3, 3.16, s), held: s > 0.5 && s < 3.08, f: ease(0.55, 1.2, s) - ease(2.35, 3, s), up: ease(1.1, 1.45, s) - ease(2.05, 2.4, s), out: 1 };
  if (how === 'bag') return { k: ease(0, 0.38, s) - ease(3.08, 3.5, s), shut: ease(0.2, 0.4, s) - ease(3.04, 3.2, s), held: true, f: ease(0.45, 1.12, s) - ease(2.3, 2.95, s), up: ease(1, 1.35, s) - ease(2, 2.32, s), out: ease(0.26, 0.42, s) - ease(2.98, 3.14, s) };
  const b = s % 9; return { k: 1, shut: 1, held: true, f: ease(0, 0.75, b) - ease(2.3, 3, b), up: ease(0.65, 1.02, b) - ease(1.9, 2.25, b), out: 1 };
}
/// A mouthful taken with the fingers, as one eats here, every `long` seconds. dip: the fingers go down into the dish; shut:
/// they hold something; f: on the way to the lips; full: how much there is between them; off: they leave the lips; chew.
export function bites(s, long) {
  const n = Math.floor(s / long), b = s - n * long;
  return { n, dip: ease(0, 0.14, b) - ease(0.24, 0.42, b), shut: ease(0.1, 0.26, b) - ease(1, 1.12, b), f: ease(0.3, 0.84, b) - ease(1.12, 1.6, b), full: ease(0.14, 0.24, b) - ease(0.92, 1.02, b), off: ease(1.02, 1.12, b), chew: n || b > 1 ? 1 - ease(0.6, 0.85, b) + ease(1, 1.15, b) : 0 };
}
/// A plate that is set down, or taken up from a counter (`fetch`). f: over there; k, shut: as for a drink; held: in the hands.
export function serving(s, fetch) {
  return fetch ? { f: 1 - ease(0.7, 1.35, s), k: ease(0, 0.55, s), shut: ease(0.5, 0.68, s), held: s > 0.68 } : { f: ease(0.1, 0.74, s), k: 1 - ease(0.95, 1.4, s), shut: 1 - ease(0.8, 0.95, s), held: s < 0.8 };
}
/// A dish taken on one's knees from a table beside the chair, and put back at the end. f: 0 there, 1 before one; k: the hand
/// that fetches it.
export function fetched(s) { return { f: ease(0.4, 0.95, s) - ease(LASTS.eat - 0.95, LASTS.eat - 0.4, s), k: ease(0, 0.36, s) - ease(0.95, 1.2, s) + ease(LASTS.eat - 1.2, LASTS.eat - 0.95, s) - ease(LASTS.eat - 0.36, LASTS.eat - 0.05, s) }; }
/// Picking up what lies about, twice, into something beside one. n: which one; f: from the ground to over the bucket; shut:
/// the fingers hold it; held: there is something in them; k: the hands are at it.
export function gathering(s) {
  const t = Math.max(0, s - 0.55), n = Math.min(1, Math.floor(t / 1.25)), b = t - n * 1.25;
  return { n, k: ease(0.05, 0.55, s) - ease(3.05, 3.5, s), f: ease(0.38, 0.8, b) - (n ? 0 : ease(0.98, 1.24, b)), shut: ease(0.1, 0.3, b) - ease(0.86, 0.96, b), held: b > 0.24 && b < 0.9 };
}
/// How deep one goes down for something `low` metres from the ground, so that it is just within the arm's reach: 0 leaning
/// over it, 1 on one's heels.
export const depth = low => 1 - clamp((low - 0.06) / 0.92, 0, 1) ** 1.365;
/// How much lower the hips are on knees bent that deep, and how far one bows from there to have both hands `away` metres
/// ahead, `up` metres above the ground: no more than it takes.
const sunk = q => 0.4 * (1 - Math.cos(1.9 * q)) + 0.42 * (1 - Math.cos(0.4 * q));
export function bow(away, up, q = 0) { let l = 0.1; while (l < 1.05 && Math.hypot(1.02 + 0.36 * Math.cos(l) - up - sunk(q), away - 0.36 * Math.sin(l)) > 0.585) l += 0.03; return l; }
/// A glass is brought in one hand, a plate in both.
export const single = a => !!a?.hold && !a.wide && !/plate|food/.test(a.hold);
export const GESTURES = new Set(['touch', 'cue', 'hand', 'put', 'gather', 'heave', 'type', 'sing', 'eat', 'dine', 'drink', 'phone', 'call', 'photo', 'take', 'greet', 'hail', 'listen', 'laugh', 'argue', 'browse', 'sweep', 'stretch', 'startle', 'traystill', 'signal', 'dig', 'clap', 'cheer', 'scold', 'crossed', 'hips', 'fist', 'waveoff', 'halt', 'sigh', 'yawn', 'mop', 'fan', 'rub', 'throat']);
/// How often hands meet that clap, a second; and how far apart they are, 0 to 1, `s` seconds after the first.
export const applause = s => Math.abs(Math.sin(Math.PI * 2.15 * s)) ** 0.75;

/// Fills posture `p`. `s`: seconds since it began, `t`: a clock that is never quite the same for two people, `a`: who does it,
/// for what lies before them (characters.js).
export function gesture(p, state, s, t, a = null) {
  const sin = Math.sin, far = q => Math.hypot(q.x - a.x, q.z - a.z), over = (d, from, least) => clamp(least + (d - from) * 1.15, 0.05, 0.62);      // how far one leans over a table for something `d` away
  if (state === 'eat') {                                              // the plate in the left hand; with the right one, as one eats in Bali
    const plate = !a?.hold || /plate|food/.test(a.hold), own = a?.plate, e = own ? fetched(s) : null, { f, chew } = own ? bites(Math.max(0, s - 1), 1.6) : bites(s, 1.7), out = own ? 1 - e.f : 0;
    if (plate) set(p, 'l', ARMS.plate); set(p, 'r', between(ARMS.cup, ARMS.mouth, f)); p.nod = 0.3 - 0.2 * f + 0.02 * sin(t * 7) * chew; p.lean = 0.05 + 0.16 * out;
    p.fed = f; p.chew = chew * (1 - out);
    if (own) { p.twist = (own.left ? 0.4 : -0.4) * out; p.side = (own.left ? 0.16 : -0.16) * out; p.turn = (own.left ? 0.35 : -0.35) * out; p.up = 0.4 * out; }
  } else if (state === 'dine') {                                      // at a table: the dish stays on it, the left hand rests beside it
    const { f, dip: pinch, chew } = bites(s, 1.73);
    set(p, 'l', ARMS.table); set(p, 'r', between(ARMS.dish, ARMS.mouth, f)); p.ar -= 0.07 * pinch; const lean = over(a?.dish ? far(a.dish) : a?.reach ?? 0.43, 0.43, 0.17); p.lean = lean - (0.03 + 0.5 * Math.max(0, lean - 0.2)) * f; p.nod = 0.27 - 0.16 * f + 0.02 * sin(t * 7) * chew; p.fed = f; p.chew = chew;
  } else if (state === 'type') {                                      // both hands over the keys, a pause now and then to read what came out
    const read = ease(0.55, 0.9, sin(t * 0.43)), tap = side => 0.028 * Math.max(0, sin(t * (side > 0 ? 9.7 : 11.3) + side)) * (1 - read);
    set(p, 'l', ARMS.dish); set(p, 'r', ARMS.dish); p.al += 0.06 + tap(1); p.ar += 0.06 + tap(-1); p.bl += 0.12; p.br += 0.12; p.lean = 0.13 + 0.05 * read; p.nod = 0.2 - 0.05 * read; p.turn = 0.05 * sin(t * 0.31);
  } else if (state === 'sing') {                                      // the microphone before the lips, the other hand marks the time
    const beat = a?.beat === undefined ? t * 1.15 : a.beat * Math.PI / 2, sway = sin(beat), full = a?.full ?? 0, how = a?.flair ?? 0, mic = !a || a.flair === undefined || !!a.hold;
    const free = between(ARMS.rest, ARMS.open, 0.35 + 0.35 * sway), far_ = how === 1 ? [0.5, 0.95, 0.5, -0.3, 1.1, 0.2] : how === 2 ? ARMS.belly.map((v, i) => v + [0.32, 0.02, 0.32, 0, 0, -0.2][i]) : how === 3 ? [2.2, 0.62, 0.3, -0.55, -0.9, -0.35] : [0.95, 0.28, 0.75, -0.1, 1.35, 0.2];
    set(p, 'l', between(free, far_, full)); if (mic) { set(p, 'r', ARMS.glass); p.ar -= 0.1; p.er -= 0.12; } else set(p, 'r', between(between(ARMS.rest, ARMS.open, 0.3 - 0.25 * sway), how === 2 ? ARMS.open : far_, how === 3 ? 0.12 * full : full));
    p.lean = -0.03 + 0.03 * sway - 0.05 * full * (how === 3 ? 1 : 0.3); p.side += 0.05 * sway; p.nod = -0.05 + 0.05 * sin(beat * 2) - 0.1 * full * (how === 3 ? 1 : 0); p.turn = 0.16 * sin(t * 0.4); p.kl += 0.05 + 0.05 * sway; p.kr += 0.05 - 0.05 * sway;
  } else if (state === 'clap') {                                      // before the chest, the hands meet and part, the shoulders with them
    const apart = applause(s); set(p, 'r', ARMS.palms); set(p, 'l', ARMS.palms); for (const side of ['l', 'r']) { p['a' + side] += 0.12; p['e' + side] -= 0.5; p['b' + side] -= 0.4 * apart; p['o' + side] += 0.07 + 0.2 * apart; } p.nod = 0.03 + 0.03 * sin(t * 2.7); p.lean = 0.02 + 0.015 * apart;
  } else if (state === 'cheer') {                                     // both arms up, and down on the knees and up again
    const up = 0.72 + 0.28 * Math.abs(sin(s * 4.4)), dip = Math.max(0, sin(s * 8.8 + 0.9)); p.al = 2.55 * up; p.ar = 2.7 * up; p.ol = p.or = 0.3 + 0.1 * dip; p.el = 0.45 + 0.35 * dip; p.er = 0.38 + 0.4 * dip; p.bl = p.br = 0.15; p.wl = p.wr = 0.2;
    p.lean = -0.07 * up; p.nod = -0.14 * up; p.tl += 0.14 * dip; p.tr += 0.14 * dip; p.kl += 0.3 * dip; p.kr += 0.3 * dip; p.twist = 0.06 * sin(s * 4.4);
  } else if (state === 'drink') {
    const { f, up, k } = sips(s, a?.cup ? 'table' : a?.bag ? 'bag' : 'on'), low = a?.cup || a?.board ? 1 : 0;
    const straw = /glass|jeruk|kopisusu|kelapa/.test(a?.cup?.name || a?.hold), bottle = /bottle/.test(a?.hold);      // one bends to a straw, and leans back with a bottle
    const side = a?.cup?.left ? 'l' : 'r', beside = a?.sits?.back && a?.cup ? (a.cup.left ? 1 : -1) : 0, there = low * k * (1 - f), lean = beside ? 0.12 : a?.cup ? over(far(a.cup), 0.555, 0.19) : over((a?.reach ?? 0.43) + 0.07, 0.5, 0.19);
    set(p, side, between(ARMS.cup, ARMS.glass, f)); p.nod = 0.06 + 0.16 * there + (straw ? 0.08 : bottle ? -0.36 : -0.2) * up; p.lean = lean * there + (straw ? 0.02 : -0.03) * up; p.tip = straw ? 0 : up; p.fed = f;
    if (beside) { p.twist = 0.32 * beside * there; p.side = 0.14 * beside * there; p.turn = 0.34 * beside * there; p.up = there; }       // from a low table beside the chair, one sits up for it
  } else if (state === 'phone') {                                     // read in one hand, the other thumb now and then
    set(p, 'r', ARMS.phone); set(p, 'l', between(ARMS.rest, ARMS.tap, 0.93 + 0.05 * sin(t * 5.1) * ease(0, 0.5, sin(t * 0.7)))); p.nod = 0.36 - 0.3 * ease(0.93, 0.99, sin(t * 0.41)); p.turn = -0.12 + 0.05 * sin(t * 0.5);
  } else if (state === 'call') {                                      // held to the ear, the head a little on it, the other hand saying the rest
    const talk = 0.5 + 0.5 * sin(t * 1.3); set(p, 'r', ARMS.ear); set(p, 'l', between(ARMS.rest, ARMS.tap, 0.28 * talk * ease(0.2, 0.8, sin(t * 0.43)))); p.nod = 0.04 + 0.03 * sin(t * 1.9); p.turn = 0.08 * sin(t * 0.37); p.side = 0.05;
  } else if (state === 'photo') {
    set(p, 'r', ARMS.eyes); set(p, 'l', a ? ARMS.rest : ARMS.eyes); p.nod = 0.06; p.lean = -0.02;
  } else if (state === 'gather') {                                    // on one's heels for a while, turning from what lies there to the bucket
    const e = gathering(s), f = ease(0, 0.55, s) - ease(3.05, 3.6, s), q = f * depth(0.08); set(p, 'r', between(ARMS.rest, ARMS.down, f)); p.al = 0.35 * f; p.el = 0.2 + 0.6 * f;
    p.lean = (0.3 + depth(0.08)) * f - 0.16 * e.f * f; p.tl = 1.9 * q; p.kl = 2.3 * q + 0.03; p.tr = 1.75 * q; p.kr = 2.21 * q + 0.03; p.out = 0.16; p.nod = 0.05 * f; p.turn = (0.3 * e.f - 0.12) * f; p.twist = (0.16 * e.f - 0.06) * f;
  } else if (state === 'heave') {                                     // a boat to be pushed: low, long steps, straight arms
    const f = ease(0, 0.5, s) - ease(2.05, 2.5, s), w = 0.4 + ease(0.5, 2.05, s) * 4.6, c = Math.cos(w), up = Math.max(0, sin(w)), down = Math.max(0, -sin(w)), arms = between(ARMS.rest, ARMS.push, f); set(p, 'r', arms); set(p, 'l', arms);
    p.lean = 0.62 * f; p.nod = -0.32 * f; p.tl = (0.34 + 0.5 * c) * f; p.tr = (0.34 - 0.5 * c) * f; p.kl = 0.03 + (0.32 + 0.2 * c + 0.45 * down) * f; p.kr = 0.03 + (0.32 - 0.2 * c + 0.45 * up) * f; p.out = 0.12;
  } else if (state === 'take' || state === 'put') {                   // down on bent knees, the back following, one hand to the ground; the same backwards
    if (state === 'put') s = LASTS.put - s;
    const f = ease(0, 0.5, s) - ease(0.75, 1.35, s), q = depth(a?.low ?? 0.05), deep = q * f;
    p.lean = (0.3 + q) * f; p.tl = 1.9 * deep; p.kl = 2.3 * deep + 0.03; p.tr = 1.75 * deep; p.kr = 2.21 * deep + 0.03; set(p, 'r', between(ARMS.rest, ARMS.down, f)); p.al = 0.35 * f; p.el = 0.2 + 0.6 * f; p.nod = 0.25 * f - 0.2 * deep; p.out = 0.16 + 0.17 * deep;      // the knees apart, for the arms to go between them
  } else if (state === 'hand') {                                      // something goes from one to the other
    const f = ease(0, 0.5, s) - ease(0.75, 1.35, s); set(p, 'r', ARMS.box); set(p, 'l', ARMS.box); p.ar += 0.35 * f; p.al += 0.35 * f; p.lean = 0.03 + 0.12 * f; p.nod = 0.1 + 0.06 * f;
  } else if (state === 'hail') {                                      // a hand up, open, that swings from the elbow
    set(p, 'r', ARMS.wave); p.br += 0.2 * sin(s * 8.5); p.or += 0.05 * sin(s * 8.5 - 0.5); p.turn = -0.06;
  } else if (state === 'listen') {                                    // hands together before one, or hanging; the head follows what is said
    const n = Math.floor(t / 7.3), still = n % 3;
    if (still) { set(p, 'r', ARMS.folded); set(p, 'l', ARMS.folded); if (still === 2) set(p, 'l', ARMS.rest); }
    p.nod = 0.05 + 0.09 * ease(0.55, 0.95, sin(t * 1.3)) * Math.abs(sin(t * 5.2)); p.turn = 0.05 * sin(t * 0.6); p.side += 0.03 * sin(t * 0.37); p.lean = 0.03;
  } else if (state === 'laugh') {                                     // the chest shakes, a hand comes to the belly
    const f = ease(0, 0.3, s) - ease(1.6, 2.4, s), shake = f * sin(s * 21);
    set(p, 'r', between(ARMS.rest, ARMS.belly, f)); set(p, 'l', ARMS.rest); p.lean = -0.1 * f + 0.022 * shake; p.nod = -0.16 * f + 0.05 * shake; p.ol += 0.05 * f;
  } else if (state === 'argue') {                                     // an open hand that asks how on earth
    const beat = sin(t * 4.3), up = ease(-0.2, 0.5, sin(t * 0.9)), both = sin(t * 0.47) > 0.3 ? 1 : 0;
    set(p, 'r', between(ARMS.rest, ARMS.open, 0.35 + 0.65 * up)); set(p, 'l', between(ARMS.rest, ARMS.open, both * up)); p.ar += 0.12 * beat * up; p.er += 0.18 * beat * up; p.al += 0.1 * beat * up * both;
    p.nod = 0.06 * sin(t * 4.3 + 0.6); p.turn = 0.14 * sin(t * 2.1) * (1 - up); p.lean = 0.06 + 0.02 * beat;
  } else if (state === 'scold') {                                     // a finger in the air that marks every word, the other hand on the hip
    const beat = sin(s * 9.2), on = ease(0, 0.25, s); set(p, 'r', between(ARMS.rest, [0.92 + 0.12 * beat, 0.16, 1.16 - 0.22 * beat, 0.18, 0.9, 0.12], on)); set(p, 'l', between(ARMS.rest, HIP, on));
    p.lean = (0.13 + 0.03 * beat) * on; p.nod = -0.02 + 0.05 * beat; p.turn = 0.05 * sin(t * 1.3); p.twist = -0.12 * on; p.side = 0.03;
  } else if (state === 'fist') {                                      // it is shaken, and opened: what were you thinking?
    const c = s % 2.4, open_ = ease(1.3, 1.6, c) - ease(2.1, 2.4, c), beat = sin(s * 12) * (1 - open_), on = ease(0, 0.25, s); set(p, 'r', between(ARMS.rest, between([1.1 + 0.06 * beat, 0.45, 1.75 + 0.16 * beat, -0.1, 0.4, 0], [0.75, 0.62, 0.8, -0.35, 1.5, 0.3], open_), on)); set(p, 'l', between(ARMS.rest, [0.35, 0.42, 0.95, -0.2, 1.3, 0.3], on * (0.35 + 0.65 * open_)));
    p.lean = 0.14 * on - 0.08 * open_; p.nod = 0.04 * beat - 0.08 * open_; p.turn = 0.08 * sin(t * 2.3);
  } else if (state === 'crossed') {                                   // arms folded, and a head that says no
    const on = ease(0, 0.4, s), no = ease(0.1, 0.5, sin(s * 0.9)); set(p, 'l', between(ARMS.rest, AT_REST.fold[0], on)); set(p, 'r', between(ARMS.rest, AT_REST.fold[1], on)); p.turn = 0.17 * sin(s * 5.4) * no * on; p.nod = 0.05 - 0.06 * no; p.lean = -0.03; p.side = 0.03 * sin(t * 0.4);
  } else if (state === 'hips') {                                      // both hands on the hips, the chin forward
    const on = ease(0, 0.35, s); set(p, 'l', between(ARMS.rest, HIP, on)); set(p, 'r', between(ARMS.rest, HIP, on)); p.lean = 0.07 * on; p.nod = -0.05 * on + 0.03 * sin(t * 1.9); p.turn = 0.12 * sin(s * 3.2) * ease(0.2, 0.7, sin(s * 0.8)); p.side = 0.04 * sin(t * 0.5);
  } else if (state === 'waveoff') {                                   // a hand thrown at one: go on, off with you
    const f = ease(0, 0.22, s) - ease(0.75, 1.3, s), over = ease(0.22, 0.45, s); set(p, 'r', between(ARMS.rest, between([1.2, 0.2, 1.6, 0.5, 0.6, -0.4], [1.0, 0.75, 0.25, -0.2, 0.9, 0.5], over), f)); p.turn = 0.35 * f; p.nod = -0.1 * f; p.twist = 0.2 * f;
  } else if (state === 'halt') {                                      // a flat palm between two people: that is near enough
    const f = ease(0, 0.28, s) - ease(1.9, 2.4, s), beat = 0.05 * sin(s * 6.3) * ease(0.3, 0.6, s); set(p, 'r', between(ARMS.rest, ARMS.push, f)); p.ar += beat; set(p, 'l', between(ARMS.rest, ARMS.folded, f)); p.lean = -0.05 * f; p.nod = 0.03 * f; p.turn = 0.07 * sin(s * 4.2) * f;
  } else if (state === 'sigh') {                                      // the shoulders come up with the breath, and drop with it; the head goes to one side
    const in_ = ease(0, 0.8, s) - ease(0.95, 1.5, s), out = ease(0.95, 1.5, s) - ease(1.9, 2.4, s); set(p, 'r', ARMS.rest); set(p, 'l', ARMS.rest); p.el += 0.16 * in_; p.er += 0.16 * in_; p.al -= 0.1 * in_; p.ar -= 0.1 * in_; p.lean = -0.07 * in_ + 0.07 * out; p.nod = -0.17 * in_ + 0.2 * out; p.turn = 0.16 * out; p.ol += 0.07 * in_; p.or += 0.07 * in_;
  } else if (state === 'yawn') {                                      // the back of a hand before the mouth, the chest full, the other arm a little way out
    const f = ease(0, 0.6, s) - ease(2.3, 3, s), full = ease(0.5, 1.4, s) - ease(1.8, 2.5, s); set(p, 'r', between(ARMS.rest, ARMS.mouth, f)); set(p, 'l', between(ARMS.rest, [0.25, 0.5, 0.7, -0.3, 0.3, 0], 0.55 * full)); p.nod = 0.05 * f - 0.24 * full; p.lean = -0.09 * full; p.side = 0.05 * full;
  } else if (state === 'mop') {                                       // a wrist across the brow, from one side to the other, then shaken off
    const f = ease(0, 0.45, s) - ease(1.5, 2, s), over = ease(0.55, 1.35, s), off = ease(1.8, 2, s) - ease(2.35, 2.6, s); set(p, 'r', between(ARMS.rest, between([1.05, 0.34, 2.3, 0.75, 1.2, -0.2], [1.05, 0.1, 2.05, 0.1, 1.2, -0.2], over), f)); p.er += 0.4 * off; p.or += 0.14 * off + 0.03 * sin(s * 30) * off; p.nod = 0.12 * f; p.turn = 0.12 * f - 0.24 * over * f; p.lean = 0.02;
  } else if (state === 'fan') {                                       // a hand that makes its own wind
    const f = ease(0, 0.4, s) - ease(3, 3.5, s); set(p, 'r', between(ARMS.rest, [0.62, 0.36, 2.05, 0.25, 0.5, 0.1], f)); p.hr += 0.5 * sin(s * 15) * f; p.wr += 0.18 * sin(s * 15) * f; p.nod = -0.1 * f; p.turn = -0.12 * f; p.lean = -0.03 * f; p.side = 0.04 * f;
  } else if (state === 'rub') {                                       // a hand goes round on the belly, the eyes look for a kitchen
    const f = ease(0, 0.4, s) - ease(1.9, 2.3, s); set(p, 'r', between(ARMS.rest, ARMS.belly, f)); p.ar += 0.05 * sin(s * 6.4) * f; p.br += 0.12 * Math.cos(s * 6.4) * f; p.nod = 0.13 * f; p.turn = 0.2 * sin(s * 1.6) * f; p.lean = 0.04 * f;
  } else if (state === 'throat') {                                    // two fingers at the throat, and a swallow
    const f = ease(0, 0.4, s) - ease(1.7, 2.1, s); set(p, 'r', between(ARMS.rest, between(ARMS.cup, ARMS.mouth, 0.5), f)); p.nod = -0.12 * f + 0.1 * (ease(0.9, 1.1, s) - ease(1.2, 1.4, s)); p.lean = -0.02 * f;
  } else if (state === 'touch') {                                     // a hand goes to a thing (`at`), wherever it is, stays on it, and comes back after `last` seconds
    const last = a?.last ?? 1e9, f = ease(0, 0.5, s) - ease(last - 0.5, last, s), up = a?.up ?? 1, d = a?.at ? far(a.at) : 0.5, low = up < 0.66, q = low ? depth(up) * 0.92 : 0, r = a?.left ? 'l' : 'r', o = a?.left ? 'r' : 'l';
    p.lean = (low ? Math.max(0.22 + q * 0.62, bow(d, up, q)) : Math.min(0.75, bow(d + 0.04, up) - 0.1)) * f; set(p, r, between(ARMS.rest, low ? ARMS.down : ARMS.reach, f)); if (a?.both) set(p, o, between(ARMS.rest, low ? ARMS.down : ARMS.reach, f)); else if (low) { p['a' + o] = 0.75 * f; p['e' + o] = 0.2 + 0.7 * f; }
    if (q) { p.tl = 1.9 * q * f; p.kl = 2.3 * q * f + 0.03; p.tr = 1.75 * q * f; p.kr = 2.21 * q * f + 0.03; p.out = 0.16 + 0.12 * q * f; } p.nod = (0.2 - 0.12 * q) * f; p.twist = (a?.left ? -0.12 : 0.12) * f;
  } else if (state === 'cue') {                                       // down over a billiard table: the front hand on the cloth, the back one on the butt, the chin over the stick
    const f = ease(0, 0.6, s), low = a?.stands ? 0 : 1; p.lean = 0.12 + (0.86 * low) * f; p.nod = (0.1 - 0.62 * low) * f; p.tl = (0.42 * low) * f; p.kl = 0.03 + 0.3 * low * f; p.tr = (-0.1 * low) * f; p.kr = 0.03 + 0.1 * low * f; p.out = 0.2; p.twist = 0.34 * low * f;
    set(p, 'l', between(ARMS.rest, [1.5, 0.05, 0.12, 0, -1.2, -0.4], f * low)); set(p, 'r', between(ARMS.rest, [0.1, 0.35, 1.5, 0.1, 0.2, 0], f));
  } else if (state === 'browse') {                                    // leaning over the baskets: a fruit is picked up, felt, smelt, put back
    const beat = s % 6.4, out = ease(0.2, 0.8, beat) - ease(1.2, 1.8, beat) + ease(4.2, 4.9, beat) - ease(5.3, 5.9, beat), up = ease(1.3, 2, beat) - ease(3.8, 4.4, beat), sniff = ease(2.3, 2.7, beat) - ease(3.2, 3.6, beat);
    set(p, 'r', between(between(ARMS.rest, ARMS.reach, out), between(ARMS.cup, ARMS.mouth, 0.72 * sniff), up)); set(p, 'l', ARMS.rest); p.lean = 0.06 + 0.13 * out; p.nod = 0.34 - 0.16 * sniff; p.turn = 0.16 * sin(t * 0.45) * (1 - up); p.tip = 0;
  } else if (state === 'sweep') {                                     // short strokes across, the whole back in them
    const stroke = sin(s * 3.1), at = stroke * (1 - 0.25 * sin(s * 3.1) ** 2);
    set(p, 'r', ARMS.low); set(p, 'l', ARMS.high); p.lean = 0.24; p.nod = 0.2; p.twist = 0.2 * at; p.turn = -0.12 * at; p.ar += 0.06 * at; p.or += 0.08 * at; p.al -= 0.04 * at;
  } else if (state === 'stretch') {                                   // arms up, one side, the other, then down to the feet
    const c = s % 13, up = ease(0, 1.6, c) - ease(6.6, 7.6, c), side = (ease(1.8, 2.8, c) - ease(3.4, 4.2, c)) - (ease(4.2, 5.2, c) - ease(5.8, 6.5, c)), fold = ease(7.2, 8.8, c) - ease(10.6, 12.2, c);
    p.al = p.ar = 2.95 * up + 1.25 * fold; p.el = p.er = 0.2 - 0.1 * up; p.ol = p.or = 0.085 + 0.08 * up; p.bl = p.br = 0.25 * up; p.side = 0.42 * side; p.lean = 1.28 * fold - 0.05 * up; p.nod = -0.12 * up + 0.3 * fold; p.kl = p.kr = 0.03 + 0.12 * fold;
  } else if (state === 'startle') {                                   // back on one's heels, both hands up
    const f = ease(0, 0.14, s) - ease(0.42, 0.8, s);
    set(p, 'r', between(ARMS.rest, ARMS.push, f)); set(p, 'l', between(ARMS.rest, ARMS.push, 0.85 * f)); p.lean = -0.14 * f; p.nod = -0.08 * f;
  } else if (state === 'signal') {                                    // one arm out to say where, the other beckons, then a flat palm: stop there
    const c = s % 5.2, stop = ease(3.4, 3.8, c) - ease(4.8, 5.2, c), beat = 0.5 + 0.5 * sin(s * 7.4);
    p.al = 0.25; p.ol = 1.28 - 0.5 * stop; p.el = 0.14; p.bl = 0; p.wl = -0.4; p.hl = 0;
    set(p, 'r', between([1.15, 0.12, 0.45 + 1.25 * beat, 0.35, 1.2, 0.2 + 0.3 * beat], [1.5, 0.05, 0.22, 0, -1.45, -1.15], stop)); p.turn = 0.12 * sin(s * 0.9); p.nod = -0.03; p.lean = 0.02;
  } else if (state === 'dig') {                                       // the blade into the sand, up, and a throw to the side
    const c = s % 3.1, in_ = ease(0, 0.55, c) - ease(0.9, 1.5, c), up = ease(0.95, 1.6, c) - ease(2.1, 2.9, c), cast = ease(1.45, 1.85, c) - ease(2.15, 3, c);
    set(p, 'r', ARMS.low); set(p, 'l', ARMS.high); p.lean = 0.3 + 0.24 * in_ - 0.1 * up; p.nod = 0.22; p.twist = 0.55 * cast; p.turn = 0.2 * cast; p.ar += 0.1 * in_ + 0.5 * up; p.er += 0.25 * up; p.al -= 0.12 * in_ - 0.3 * up; p.or += 0.1 * cast;
    p.tl = 0.42 + 0.12 * in_; p.kl = 0.5 + 0.16 * in_; p.tr = 0.02; p.kr = 0.3 + 0.1 * in_; p.out = 0.17;
  } else if (state === 'traystill') {                                 // a plate set down, or taken from the counter
    const e = serving(s, a?.fetch), f = Math.min(e.f, e.k), up = a?.low ?? 0.76, deep = up < 0.6 ? depth(up) : 0, q = deep * f;
    const one = single(a); set(p, 'r', ARMS.box); set(p, 'l', one ? ARMS.rest : ARMS.box); p.lean = bow(a?.at ? far(a.at) : 0.5, up, deep) * f; p.nod = 0.1 + 0.12 * f - 0.15 * q; p.ar = 0.01 + 0.5 * f; p.al = one ? 0.03 + 0.2 * f : p.ar; if (q) { p.tl = 1.9 * q; p.kl = 2.3 * q + 0.03; p.tr = 1.75 * q; p.kr = 2.21 * q + 0.03; p.out = 0.16; }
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
/// Dark glasses, folded open: as wide as a face, the temples behind.
const shades = () => model([[0.07, 0.07, 0.08], [0.13, 0.12, 0.12]], o => {
  for (const s of [-1, 1]) { lump(o, s * 0.034, 0, 0, 0.030, 0.023, 0.0035, 0, 6, 14); rod(o, [[s * 0.066, 0.008, 0, 0.0022], [s * 0.068, 0.006, -0.07, 0.0018], [s * 0.066, -0.012, -0.115, 0.0020]], 1, 6); }
  rod(o, [[-0.010, 0.008, 0, 0.0022], [0.010, 0.008, 0, 0.0022]], 1, 6);
});
const glass = () => model([GLASS, ORANGE, STRAW], o => { turned(o, 0, 0, [[0.027, -0.055], [0.029, -0.05], [0.032, 0.035]], 1, 12); turned(o, 0, 0, [[0.0325, 0.03], [0.034, 0.058], [0.031, 0.056], [0.0305, 0.032]], 0, 12); rod(o, [[0.01, -0.02, 0, 0.0028], [0.024, 0.1, 0.004, 0.0028]], 2, 5); });
const bottle = () => model([CLEAR, CAP, WHITE], o => { turned(o, 0, 0, [[0.029, -0.085], [0.031, -0.08], [0.031, 0.05], [0.026, 0.072], [0.012, 0.094], [0.012, 0.104]], 0, 12); turned(o, 0, 0, [[0.0318, -0.03], [0.0318, 0.025]], 2, 12); turned(o, 0, 0, [[0.0135, 0.094], [0.0135, 0.097], [0.012, 0.098]], 1, 10); });
const plate = () => model([LEAF, RICE, CHILLI, GREEN, [0.5, 0.3, 0.14]], o => { turned(o, 0, 0, [[0.05, 0], [0.1, 0.012], [0.112, 0.02], [0.1, 0.019], [0.05, 0.008], [0.002, 0.008]], 0, 18); lump(o, 0, 0.022, 0, 0.045, 0.026, 0.045, 1, 5, 10); lump(o, 0.058, 0.02, 0.02, 0.024, 0.012, 0.02, 4, 4, 8); lump(o, -0.055, 0.019, 0.025, 0.024, 0.01, 0.022, 3, 4, 8); lump(o, 0.005, 0.02, -0.06, 0.022, 0.01, 0.015, 2, 4, 8); });
/// A broom as they are here: a bundle of palm ribs tied to a long handle. It stands on its bristles, the handle up.
const broom = () => model([[0.52, 0.37, 0.2], [0.7, 0.55, 0.3], [0.62, 0.16, 0.12]], o => {
  rod(o, [[0, 0.34, 0, 0.013], [0.004, 1.42, 0, 0.011]], 0, 6); turned(o, 0, 0, [[0.024, 0.3], [0.026, 0.36], [0.016, 0.42]], 2, 8);
  for (let k = 0; k < 15; k++) { const a = k * 2.4, w = 0.35 + 0.65 * (k % 5) / 4; rod(o, [[0.012 * Math.cos(a), 0.37, 0.01 * Math.sin(a), 0.0055], [0.1 * w * Math.cos(a), 0.005, 0.045 * w * Math.sin(a), 0.0035]], 1, 4); }
});
/// What two fingers and a thumb take from a dish: rice pressed together, a little of the rest.
const bite = () => model([RICE, CHILLI, GREEN], o => { lump(o, 0, 0, 0, 0.0085, 0.0075, 0.0095, 0, 5, 8); lump(o, 0.004, 0.005, 0.002, 0.004, 0.0025, 0.004, 1, 3, 6); lump(o, -0.004, 0.0045, -0.003, 0.0045, 0.002, 0.003, 2, 3, 6); });
/// What the sea leaves on a beach: a cap, a bit of net.
const scrap = () => model([[0.16, 0.4, 0.66], [0.3, 0.46, 0.34]], o => { turned(o, 0, 0, [[0, -0.007], [0.014, -0.007], [0.0155, 0.004], [0.013, 0.007], [0, 0.007]], 0, 12); rod(o, [[-0.012, -0.004, 0.006, 0.0025], [0.002, -0.013, 0.013, 0.0025], [0.013, -0.02, 0.004, 0.002], [0.004, -0.034, -0.004, 0.002]], 1, 5); });
const fruit = () => model([[0.36, 0.1, 0.2], GREEN], o => { lump(o, 0, 0, 0, 0.031, 0.029, 0.031, 0, 6, 10); lump(o, 0, 0.029, 0, 0.015, 0.005, 0.015, 1, 3, 6); });
/// A spade: its blade at the origin, the handle up.
const spade = () => model([[0.46, 0.32, 0.18], [0.36, 0.37, 0.39], [0.62, 0.55, 0.42]], o => {
  rod(o, [[0, 0.22, 0, 0.016], [0, 1.16, 0, 0.0145]], 0, 7); rod(o, [[-0.06, 1.17, 0, 0.014], [0.06, 1.17, 0, 0.014]], 0, 6); rod(o, [[0, 0.17, 0, 0.022], [0, 0.32, 0, 0.018]], 1, 7);
  const rim = [[-0.1, 0.24, 0.018], [-0.105, 0.1, 0.01], [-0.06, 0, 0], [0.06, 0, 0], [0.105, 0.1, 0.01], [0.1, 0.24, 0.018]], dip = [0, 0.13, -0.012];
  for (let k = 0; k < 6; k++) { const a = rim[k], b = rim[(k + 1) % 6]; quad(o, a, b, dip, dip, 1); quad(o, b, a, dip, dip, 1); }
  lump(o, 0, 0.1, 0.022, 0.07, 0.085, 0.022, 2, 4, 9);
});
/// A paddle with a blade at each end, along x, held in the middle.
const paddle = () => model([[0.15, 0.17, 0.19], [0.86, 0.42, 0.16]], o => {
  rod(o, [[-0.82, 0, 0, 0.015], [0.82, 0, 0, 0.015]], 0, 7);
  for (const s of [-1, 1]) for (const face of [1, -1]) for (let k = 0; k < 6; k++) {
    const wide = t => 0.095 * Math.sin(Math.PI * (0.10 + 0.78 * t)) ** 0.6, at = (t, v) => [s * (0.76 + t * 0.42), v * wide(t), face * 0.006 + 0.022 * (1 - v * v) * Math.sin(Math.PI * t)], a = k / 6, b = (k + 1) / 6;
    quad(o, at(a, -1), at(b, -1), at(b, 0), at(a, 0), 1); quad(o, at(a, 0), at(b, 0), at(b, 1), at(a, 1), 1);
  }
});
/// A laptop, open: its hinge along x, the keys towards +z (whoever types), the screen leaning away from them.
const laptop = () => model([[0.5, 0.52, 0.55], [0.12, 0.13, 0.15], [0.09, 0.12, 0.17], [0.45, 0.78, 0.6], [0.85, 0.6, 0.35], [0.62, 0.66, 0.72]], o => {
  brick(o, -0.158, 0.158, 0, 0.012, 0, 0.222, 0);
  for (let r = 0; r < 5; r++) for (let k = 0; k < 13; k++) brick(o, -0.142 + k * 0.022, -0.123 + k * 0.022, 0.012, 0.0138, 0.03 + r * 0.021, 0.047 + r * 0.021, 1);
  quad(o, [-0.045, 0.0126, 0.205], [0.045, 0.0126, 0.205], [0.045, 0.0126, 0.146], [-0.045, 0.0126, 0.146], 5);
  const c = Math.cos(0.3), s = Math.sin(0.3), at = (x, u, d) => [x, 0.012 + u * c + d * s, -u * s + d * c];                  // up the screen, and out of it
  quad(o, at(-0.158, 0, 0), at(0.158, 0, 0), at(0.158, 0.212, 0), at(-0.158, 0.212, 0), 1); quad(o, at(0.158, 0, -0.006), at(-0.158, 0, -0.006), at(-0.158, 0.212, -0.006), at(0.158, 0.212, -0.006), 0);
  quad(o, at(-0.15, 0.01, 0.0008), at(0.15, 0.01, 0.0008), at(0.15, 0.204, 0.0008), at(-0.15, 0.204, 0.0008), 2);
  for (let r = 0; r < 12; r++) { const x0 = -0.138 + 0.014 * ((r * 5) % 4), w = 0.05 + 0.016 * ((r * 7) % 9); quad(o, at(x0, 0.186 - r * 0.0145, 0.0016), at(x0 + w, 0.186 - r * 0.0145, 0.0016), at(x0 + w, 0.192 - r * 0.0145, 0.0016), at(x0, 0.192 - r * 0.0145, 0.0016), r % 3 === 1 ? 4 : r % 4 === 2 ? 5 : 3); }
});
/// A microphone, its head up.
const mic = () => model([[0.1, 0.1, 0.11], [0.62, 0.63, 0.65]], o => { turned(o, 0, 0, [[0.011, -0.1], [0.0135, -0.02], [0.018, 0.045], [0.021, 0.055]], 0, 12); lump(o, 0, 0.075, 0, 0.0255, 0.028, 0.0255, 1, 7, 12); });
/// A note as one holds it out, a little bent along its length, made up as all the money here; a paper bag by its top.
const note = () => model([[0.42, 0.56, 0.5], [0.86, 0.83, 0.72], [0.2, 0.33, 0.32]], o => {
  const bend = x => 0.006 * Math.cos(x * 30), strip = (x0, x1, z0, z1, y, c) => { for (const [a, b] of [[x0, (x0 + x1) / 2], [(x0 + x1) / 2, x1]]) { quad(o, [a, bend(a) + y, z1], [b, bend(b) + y, z1], [b, bend(b) + y, z0], [a, bend(a) + y, z0], c); quad(o, [a, bend(a) - y, z0], [b, bend(b) - y, z0], [b, bend(b) - y, z1], [a, bend(a) - y, z1], c); } };
  strip(-0.032, 0.032, -0.07, 0.07, 0.0005, 0); strip(-0.024, 0.024, 0.018, 0.058, 0.0009, 1); strip(-0.026, 0.026, -0.058, -0.03, 0.0009, 2);
});
const sack = () => model([[0.72, 0.56, 0.38], [0.6, 0.45, 0.29], [0.88, 0.85, 0.76]], o => {
  const ring = [[-0.075, -0.045], [0.075, -0.045], [0.075, 0.045], [-0.075, 0.045]], rows = [[-0.21, 1], [-0.05, 1.03], [-0.02, 0.8], [0.018, 0.72]];
  for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < 4; i++) { const [y0, k0] = rows[r], [y1, k1] = rows[r + 1], a = ring[i], b = ring[(i + 1) % 4], t0 = r ? 0.55 : 1, t1 = r + 1 > 1 ? 0.3 : 1; quad(o, [b[0] * k0, y0, b[1] * k0 * t0], [a[0] * k0, y0, a[1] * k0 * t0], [a[0] * k1, y1, a[1] * k1 * t1], [b[0] * k1, y1, b[1] * k1 * t1], r === 1 ? 1 : 0); }
  quad(o, [-0.075, -0.21, -0.045], [0.075, -0.21, -0.045], [0.075, -0.21, 0.045], [-0.075, -0.21, 0.045], 1); quad(o, [-0.04, -0.15, 0.0462], [0.04, -0.15, 0.0462], [0.04, -0.09, 0.0466], [-0.04, -0.09, 0.0466], 2);
});
/// When a thing goes from the one hand to the other, seconds from the start of the gesture.
export const PASSES = 0.74;
export const HELD_PROPS = { hold_note: note, hold_bag: sack, hold_laptop: laptop, hold_mic: mic, hold_paddle: paddle, hold_spade: spade, hold_phone: phone, hold_glasses: shades, hold_glass: glass, hold_bottle: bottle, hold_plate: plate, hold_fruit: fruit, hold_bite: bite, hold_scrap: scrap, hold_broom: broom };

/// What is lifted: a bar lies across both palms, a dumbbell in each.
function weights(a) {
  const [r, l] = a.palm;
  if (!a.hold.startsWith('bell_')) { const dx = l[0] - r[0], dz = l[2] - r[2], w = Math.hypot(dx, dz) || 1; return [{ name: a.hold, x: (r[0] + l[0]) / 2, y: (r[1] + l[1]) / 2, z: (r[2] + l[2]) / 2, yaw: Math.atan2(-dz, -dx), roll: Math.atan2(r[1] - l[1], w) }]; }
  return [r, l].map(([x, y, z]) => ({ name: a.hold, x, y, z, yaw: a.heading }));
}

/// How a thing whose own axes are X, Y and Z is turned, as the layer that draws it wants it told (models.js).
const told = ({ X, Y, Z }) => { const s = Math.sign(X[1]); return Math.abs(X[1]) > 0.9995 ? { roll: s * Math.PI / 2, pitch: 0, yaw: Math.atan2(-s * Y[2], -s * Y[0]) } : { roll: Math.asin(X[1]), pitch: Math.atan2(-Z[1], Y[1]), yaw: Math.atan2(X[2], X[0]) }; };

/// The things to draw, once the crew has said where they are (`a.things`, hands.js) or, further off, where the palms are
/// (`a.palm`, right and left).
export function held(actors) {
  const out = [];
  for (const a of actors) {
    if (a.things) for (const t of a.things) out.push({ name: t.name, x: t.at[0], y: t.at[1], z: t.at[2], scale: t.scale, ...(t.X ? told(t) : { yaw: t.yaw }) });
    if (a.at?.name && !a.placed && a.state !== 'heave') { const s = a.phase || 0; if (a.state === 'put' ? s > 1.1 : a.state !== 'take' || s < 0.7) out.push({ name: a.at.name, x: a.at.x, y: a.at.y, z: a.at.z, yaw: a.at.yaw }); }      // the hands are not drawn yet
    if (!a.hold || !a.palm || a.placed || a.done) continue;
    if (a.hold === 'play_rod') { out.push({ name: a.hold, x: a.x, z: a.z, yaw: a.heading }); continue; }      // it stands as whoever fishes does
    if (/^(bar|bell)_|^gym_latbar$|^hold_paddle$/.test(a.hold)) { out.push(...weights(a)); continue; }
    if (a.hold === 'hold_laptop') { const d = 0.42; out.push({ name: a.hold, x: a.x + Math.sin(a.heading) * d, y: (a.palm.ground ?? 0) + (a.board ?? 0.745), z: a.z - Math.cos(a.heading) * d, yaw: a.heading }); continue; }      // on the table before whoever types
    const plate = /^(hold_plate|food_)/.test(a.hold), served = a.state === 'tray' || a.state === 'traystill', [x, y, z] = plate && served ? a.palm[0].map((v, i) => (v + a.palm[1][i]) / 2) : a.palm[plate ? 1 : 0], fx = Math.sin(a.heading), fz = -Math.cos(a.heading), tip = a.palm.tip || 0;
    if (a.hold === 'parcel' || a.hold === 'medkit') {                                         // between the two hands, turned as whoever carries it
      const [r, l] = a.palm; out.push({ name: a.hold, x: (r[0] + l[0]) / 2 + fx * 0.05, y: (r[1] + l[1]) / 2 - 0.1, z: (r[2] + l[2]) / 2 + fz * 0.05, yaw: a.heading });
      continue;
    }
    if (a.hold === 'hold_broom') {                                     // along the line from one palm to the other, its bristles on the ground
      const low = a.palm[0], high = a.palm[1], d = [high[0] - low[0], high[1] - low[1], high[2] - low[2]], l = Math.hypot(...d) || 1, up = Math.max(0.5, d[1] / l), k = (low[1] - (a.palm.ground ?? low[1] - 0.9)) / up, back = -(d[0] * fx + d[2] * fz) / l, right = (d[0] * -fz + d[2] * fx) / l;
      out.push({ name: a.hold, x: low[0] - d[0] / l * k, y: a.palm.ground ?? low[1] - 0.9, z: low[2] - d[2] / l * k, yaw: a.heading, pitch: Math.asin(clamp(back, -0.9, 0.9)), roll: Math.atan2(-right, up) });
    } else if (a.hold === 'hold_spade') {                              // the same line, the blade as far below the lower hand as the handle is long
      const low = a.palm[0], high = a.palm[1], d = [high[0] - low[0], high[1] - low[1], high[2] - low[2]], l = Math.hypot(...d) || 1, k = 0.66 / l, back = -(d[0] * fx + d[2] * fz) / l, right = (d[0] * -fz + d[2] * fx) / l;
      out.push({ name: a.hold, x: low[0] - d[0] * k, y: low[1] - d[1] * k, z: low[2] - d[2] * k, yaw: a.heading, pitch: Math.asin(clamp(back, -0.95, 0.95)), roll: Math.atan2(-right, Math.max(0.2, d[1] / l)) });
    } else if (plate) out.push({ name: a.hold, x: x + fx * 0.02, y: y + 0.012, z: z + fz * 0.02, yaw: a.heading });
    else if (a.hold === 'hold_phone') { const up = a.state === 'photo'; out.push({ name: a.hold, x: x + fx * 0.012, y: y + 0.035, z: z + fz * 0.012, yaw: a.heading, pitch: up ? 0 : -0.75, roll: up ? Math.PI / 2 : 0 }); }
    else out.push({ name: a.hold, x: x + fx * 0.02, y: y + 0.01, z: z + fz * 0.02, yaw: a.heading, pitch: 0.95 * tip });
  }
  return out;
}
