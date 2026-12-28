// The dogs of Bali, for the Island Story: how the body of dogform.js moves. A posture is a handful of numbers (how low the
// hips are, how far the neck is bent, where the paws rest); a dog glides from one to the next. A paw on the ground stays
// where it was put, whatever the body does above it: walking, trotting and galloping only decide which paw is lifted next
// and where it comes down. The joints of the legs follow from the paws.

import { BONE, BONES, REST } from './dogform.js';
import { SHOWS, felt, showing } from './instinct.js';

const { sin, cos, hypot, max, min, abs, PI } = Math, TAU = PI * 2;
export const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, f) => a + (b - a) * f, ease = (a, b, v) => { const f = clamp((v - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); };

// ---- rotations, nine numbers by rows; +pitch: nose down, or tail up; +yaw: towards the dog's left; +roll: left side up
export const pitch = a => { const c = cos(a), s = sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; };
export const yaw = a => { const c = cos(a), s = sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
export const roll = a => { const c = cos(a), s = sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
export const mul = (a, b) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
export const turn = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = v => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const by9 = (m, f) => m.map(v => v * f);
export const by = (v, f) => [v[0] * f, v[1] * f, v[2] * f];
/// Axes with y along `d` and x as near to `side` as can be, by columns.
export const axes = (d, side) => { const y = unit(d), z = unit(cross(side, y)), x = cross(y, z); return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; };
export const flip = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];

// ---- the legs: left front, right front, left hind, right hind
const legsOf = REST => [0, 1, 2, 3].map(i => {
  const side = i % 2 ? -1 : 1, front = i < 2, [top, bend, low, paw] = (front ? REST.front : REST.hind).map(([x, y, z]) => [x * side, y, z]), X = [1, 0, 0];
  return { side, front, top, bend, low, paw, upper: hypot(...sub(bend, top)), fore: hypot(...sub(low, bend)), foot: sub(paw, low), turns: [flip(axes(sub(bend, top), X)), flip(axes(sub(low, bend), X)), flip(axes(sub(paw, low), X))] };
});

/// Where the joint between `a` and `c` is, bent towards `pole`. A leg asked for more than its length is let stretch a little.
export function joint(a, c, l1, l2, pole) {
  const d = sub(c, a), l = hypot(...d) || 1e-6, u = by(d, 1 / l);
  if (l > (l1 + l2) * 0.999) return add(a, by(d, l1 / (l1 + l2)));
  const x = clamp((l1 * l1 - l2 * l2 + l * l) / (2 * l), -l1, l1), h = Math.sqrt(max(0, l1 * l1 - x * x));
  return add(add(a, by(u, x)), by(unit(sub(pole, by(u, dot(pole, u)))), h));
}

/// The numbers of a posture; what one does not name is 0. y, pz: the hips lower, further forward; pitch, flex: hips and
/// chest; bend: the back bent to the left; nk ny: neck; hd hy hr: head; ear: laid back; t0 t1 t2 ty: tail; fz fx, hz hx:
/// front and hind paws, forward and apart; ff, hf: the foot folded forward (-) or back; free: 1 lying on its side, paws
/// off the ground; lid: eyes shut; jaw, tongue.
const KEYS = ['y', 'pz', 'pitch', 'flex', 'roll', 'bend', 'nk', 'ny', 'hd', 'hy', 'hr', 'jaw', 'tongue', 'ear', 't0', 't1', 't2', 'ty', 'fz', 'fx', 'ff', 'hz', 'hx', 'hf', 'free', 'lid', 'scratch', 'shake'];
export const POSTURES = {
  stand: { t0: 0.75, t1: 0.95, t2: 1.05, nk: 0.05, hd: 0.02 },
  walk: { t0: 0.6, t1: 0.9, t2: 1.0, nk: 0.32, hd: -0.22, y: -0.008 },
  run: { t0: -0.05, t1: 0.2, t2: 0.25, nk: 0.55, hd: -0.5, ear: 0.7, y: -0.03, jaw: 0.22, tongue: 0.5 },
  sit: { y: -0.27, pz: 0.085, pitch: -0.86, flex: 0.02, nk: 0.62, hd: 0.2, fz: -0.01, hz: 0.105, hx: 0.036, hf: -1.2, t0: 0.42, t1: 0.35, t2: 0.4, ty: 0.25 },
  lie: { y: -0.305, pitch: 0.02, flex: -0.05, nk: -0.05, hd: 0.06, fz: 0.17, fx: 0.012, ff: -1.2, hz: 0.12, hx: 0.05, hf: -1.2, t0: -0.55, t1: 0.1, t2: 0.25, ty: 0.5 },
  rest: { y: -0.312, pitch: 0.02, flex: 0.05, nk: 1.32, hd: -0.95, fz: 0.17, fx: 0.012, ff: -1.2, hz: 0.12, hx: 0.05, hf: -1.2, t0: -0.55, t1: 0.05, t2: 0.1, ty: 0.7, ear: 0.35, lid: 0.45 },
  curl: { y: -0.352, roll: 1.12, flex: 0.95, nk: 0.95, ny: -0.1, hd: 0.55, hr: 0.1, fz: -0.06, ff: 1.5, hz: 0.24, hf: -0.7, free: 1, t0: -1.75, t1: -1.3, t2: -1.1, ty: 0.1, ear: 0.5, lid: 1 },
  side: { y: -0.362, roll: 1.42, nk: 0.55, ny: -0.12, hd: -0.35, hr: 0.04, fz: 0.05, fx: 0, ff: 0.35, hz: 0.03, hf: 0.12, free: 1, t0: -0.55, t1: -0.05, t2: 0.1, ty: 0.15, ear: 0.25, lid: 1 },
  sniff: { y: -0.028, flex: 0.2, nk: 1.72, hd: -0.72, fz: 0.02, t0: 0.55, t1: 0.7, t2: 0.7, ear: -0.12 },
  bow: { y: 0.01, pitch: 0.42, flex: 0.12, nk: -0.35, hd: -0.35, fz: 0.17, ff: -1.1, t0: 0.95, t1: 0.7, t2: 0.6, ear: 0.1, jaw: 0.2, tongue: 0.4 },
  bark: { nk: 0.1, hd: 0.02, y: 0.004, t0: 1.0, t1: 0.7, t2: 0.55, ear: -0.15 },
  itch: { y: -0.262, pz: 0.08, pitch: -0.82, nk: 0.75, ny: 0.35, hd: 0.25, hy: 0.35, hr: 0.5, roll: 0.14, hz: 0.105, hx: 0.036, hf: -1.2, t0: 0.42, t1: 0.35, t2: 0.4, ear: 0.3, lid: 0.5, scratch: 1 },
  shake: { y: -0.02, nk: 0.42, hd: 0.05, fx: 0.022, hx: 0.022, t0: 0.5, t1: 0.5, t2: 0.5, ear: 0.2, lid: 0.7, shake: 1 },                       // the whole coat thrown about, from the nose to the tail
  belly: { y: -0.300, roll: 2.62, nk: 1.12, ny: 0.1, hd: -0.62, hr: 0.2, fz: -0.03, ff: 1.2, hz: 0.06, hf: 0.8, free: 1, t0: -0.5, t1: 0.05, t2: 0.2, ty: 0.3, ear: 0.3, lid: 0.35, jaw: -0.2, tongue: -0.5 },
  howl: { y: -0.27, pz: 0.085, pitch: -0.86, flex: 0.02, nk: -0.18, hd: -0.62, fz: -0.01, hz: 0.105, hx: 0.036, hf: -1.2, t0: 0.42, t1: 0.35, t2: 0.4, ty: 0.25, ear: 0.75, lid: 0.8, jaw: 0.2 },
  cower: { y: -0.17, pitch: -0.04, flex: 0.1, nk: 0.52, hd: -0.5, fz: 0.05, hz: 0.07, hx: 0.01, ear: 1, t0: -1.35, t1: -0.5, t2: -0.35 },                  // low, its tail under it, and it looks up
  shy: { y: -0.05, flex: 0.06, nk: 0.85, hd: -0.55, ear: 0.95, t0: -1.25, t1: -0.45, t2: -0.35 },
};
/// How the head and the neck are built against the body they were modelled with: a broader head on a shorter neck.
const HEAD = 1.13, NECK = 0.88;
/// What a body moves by: where its joints are, its postures, how its head and neck are built, and how it wags. A cat's is in catform.js.
export const kit = (rest, postures, { head = 1, neck = 1, wag = [7, 8, 1], pants = 1, shows = null } = {}) => ({ rest, postures, head, neck, wag, pants, shows, legs: legsOf(rest) });
const DOG = kit(REST, POSTURES, { head: HEAD, neck: NECK, shows: SHOWS.dog });
const BLANK = Object.fromEntries(KEYS.map(k => [k, 0]));

/// Which paw comes when, over one round of the four: walking one after the other, trotting two by two, galloping.
const ORDER = [[0.25, 0.75, 0, 0.5], [0.375, 0.875, -0.125, 0.375], [0.45, 0.57, 0, 0.12]];
export function gaitOf(v) {
  const trot = ease(1.25, 1.75, v), run = ease(2.9, 3.7, v), three = (a, b, c) => mix(mix(a, b, trot), c, run);
  return { trot, run, order: ORDER[0].map((_, i) => three(ORDER[0][i], ORDER[1][i], ORDER[2][i])), down: three(0.64, 0.45, 0.28), rate: v < 1.5 ? 0.85 + 0.72 * v : v < 2.4 ? mix(1.93, 2.3, (v - 1.5) / 0.9) : min(3.1, 2.3 + (v - 2.4) * 0.24), lift: three(0.045, 0.062, 0.1) };
}

export class Body {
  constructor(seed = 0, of = DOG) { this.kit = of; this.p = { ...BLANK, ...of.postures.stand }; this.seed = seed; this.round = seed % 1; this.feet = null; this.v = 0; this.breath = seed * 7; this.pant = 0; this.wag = 0; this.wagging = 0; this.look = [0, 0]; this.bones = new Float32Array(BONES * 12); this.t = seed * 40; }

  /// One step of time. `d`: { x, z, heading, size, posture, speed, wag 0..1, look: [yaw, pitch] or null, bark 0..1 (mouth),
  /// tired 0..1 }; `ground(x, z)`: the height there. Leaves `bones`, three rows each, about (x, base, z).
  pose(d, dt, ground) {
    const K = this.kit, { rest: REST, postures: POSTURES, legs: LEGS, head: HEAD, neck: NECK } = K, size = d.size || 1, still = d.speed < 0.06, P = POSTURES[still ? d.posture || 'stand' : 'walk'], fast = still ? 0 : ease(2.4, 3.8, d.speed), k = 1 - Math.exp(-dt * (d.brisk || (still ? 4.6 : 9))), p = this.p;
    const told = showing(K.shows, d.moods), low = (P.y || 0) < -0.12;
    for (const key of KEYS) { let to = P[key] || 0; if (fast) to = mix(to, POSTURES.run[key] || 0, fast); if (told) to = felt(told, key, to, low); if (!still && d.posture === 'shy') to = mix(to, POSTURES.shy[key] || 0, 0.8); if (!still && d.posture === 'sniff' && d.speed < 1.3) to = mix(to, POSTURES.sniff[key] || 0, 0.8); p[key] += (to - p[key]) * k; }
    this.t += dt; const t = this.t;
    this.v += (d.speed - this.v) * (1 - Math.exp(-dt * 8));
    const c = cos(d.heading), s = sin(d.heading), out = (x, z) => [d.x + (-c * x + s * z) * size, d.z + (-s * x - c * z) * size], back = (wx, wz) => { const a = (wx - d.x) / size, b = (wz - d.z) / size; return [-c * a - s * b, s * a - c * b]; };
    const base = ground(d.x, d.z), v = still ? 0 : d.speed / size, turning = this.was === undefined || !dt ? 0 : clamp(Math.atan2(sin(d.heading - this.was), cos(d.heading - this.was)) / dt, -4, 4); this.was = d.heading;
    this.lean = mix(this.lean || 0, clamp(turning * this.v * 0.035, -0.22, 0.22), min(1, dt * 6)); this.bent = mix(this.bent || 0, clamp(-turning * 0.16, -0.34, 0.34), min(1, dt * 5));

    // ---- the paws, in the world
    const g = gaitOf(v), home = i => { const L = LEGS[i]; return [L.paw[0] + L.side * (L.front ? p.fx : p.hx), L.paw[2] + (L.front ? p.fz : p.hz)]; };
    if (!this.feet || hypot(this.feet[0].x - d.x, this.feet[0].z - d.z) > 1.6) this.feet = LEGS.map((_, i) => { const [x, z] = out(...home(i)); return { x, z, u: 1, lift: 0 }; });
    if (!still) this.round = (this.round + dt * g.rate) % 1;
    const T = 1 / g.rate, moved = [];
    this.feet.forEach((f, i) => {
      const [hx, hz] = home(i);
      if (!still) {
        const at = (((this.round - g.order[i]) % 1) + 1) % 1;
        if (at < g.down) { if (f.u < 1) { f.u = 1; f.lift = 0; } } else {
          const u = (at - g.down) / (1 - g.down);
          if (f.u >= 1 || f.own) { f.from = [f.x, f.z]; f.own = false; }
          f.u = u;
          const ahead = ((1 - u) * (1 - g.down) + g.down / 2) * T * v, yawed = turning * ((1 - u) * (1 - g.down) + g.down / 2) * T, hop = ease(0, 1, u);          // where it will be needed: under the shoulder, halfway through the next push
          const a = cos(yawed), b = sin(yawed), [tx, tz] = out(hx * a - hz * b - ahead * sin(yawed / 2), hz * a + hx * b + ahead * cos(yawed / 2));
          f.x = mix(f.from[0], tx, hop); f.z = mix(f.from[1], tz, hop); f.lift = g.lift * sin(PI * u) * (LEGS[i].front ? 1 : 0.8);
        }
      } else {
        const [wx, wz] = out(hx, hz), off = hypot(f.x - wx, f.z - wz) / size, low = p.y < -0.12 || p.free > 0.1;
        if (low) { const q = 1 - Math.exp(-dt * 7); f.x += (wx - f.x) * q; f.z += (wz - f.z) * q; f.lift *= 1 - q; f.u = 1; f.own = false; }
        else if (f.u < 1) {
          f.u = min(1, f.u + dt / 0.24); f.from ||= [f.x, f.z];
          const hop = ease(0, 1, f.u); f.x = mix(f.from[0], wx, hop); f.z = mix(f.from[1], wz, hop); f.lift = 0.032 * sin(PI * f.u);
        } else if (off > 0.05 && !this.feet.some((o, j) => j !== i && o.u < 1 && j !== 3 - i)) { f.u = 0; f.own = true; f.from = [f.x, f.z]; }
      }
      moved.push(back(f.x, f.z));
    });

    // ---- the trunk
    const near = [0, 1].map(q => (ground(...out(0, q ? -0.2 : 0.16)) - base) / size), slope = Math.atan2(near[0] - near[1], 0.36), phi = this.round * TAU, going = still ? 0 : 1, wave = this.swing = mix(this.swing || 0, going, min(1, dt * 7)), walk = wave * (1 - g.trot), trot = wave * g.trot * (1 - g.run), run = wave * g.run;
    this.pant = clamp(this.pant + dt * (fast > 0.5 ? 0.25 * K.pants : -0.06), 0, 1); const pant = max(this.pant * (p.lid < 0.5 ? 1 : 0), d.tired || 0);
    this.breath += dt * TAU * mix(p.lid > 0.6 ? 0.26 : 0.42, 2.6, pant > 0.3 ? 1 : 0);
    const chest = sin(this.breath) * (p.lid > 0.6 ? 0.03 : 0.016);
    const bob = walk * 0.004 * cos(2 * phi) + trot * 0.013 * cos(2 * phi + 0.8) + run * 0.026 * sin(phi), rock = run * 0.1 * sin(phi + 0.9) + walk * 0.012 * sin(2 * phi), arch = run * cos(phi + 0.35);
    // glad through and through, the hips go with the tail; shaking itself, each part a little after the one before it
    const wiggle = K.shows ? max(0, this.wag - 0.55) * 0.36 * sin(this.wagging) * (1 - p.free) : 0, twist = (much, late) => (p.shake > 0.01 ? p.shake * much * sin(t * 31 - late) : 0);
    let hips = mul(mul(yaw(wiggle - this.bent * 0.4 + walk * 0.05 * sin(phi)), pitch(p.pitch - slope * (1 - p.free) + rock - 0.17 * arch)), roll(p.roll + this.lean + walk * 0.03 * sin(phi) + (p.scratch > 0.5 ? 0.012 * sin(t * 46) : 0) + twist(0.2, 1.7)));
    const hipsAt = [REST.pelvis[0] + walk * 0.006 * sin(phi), REST.pelvis[1] + p.y + bob - (trot + run) * 0.008 + near[1], REST.pelvis[2] + p.pz];
    const ribs = mul(hips, mul(mul(yaw(p.bend - wiggle * 1.5 + this.bent * 0.6 - walk * 0.09 * sin(phi)), pitch(p.flex + 0.3 * arch)), roll(twist(0.34, 0.9)))), ribsAt = add(hipsAt, turn(hips, sub(REST.chest, REST.pelvis)));
    const B = Array(BONES), put = (b, R, at, rest) => { B[b] = [R, at, rest]; };
    put(BONE.pelvis, hips, hipsAt, REST.pelvis);
    put(BONE.chest, ribs.map((v_, i) => v_ * (i % 3 === 2 ? 1 : 1 + chest)), ribsAt, REST.chest);

    // ---- the neck and the head: where it looks, what it says
    const L = d.look && p.lid < 0.6 ? d.look : [0, 0]; for (const q of [0, 1]) this.look[q] += ((L[q] || 0) - this.look[q]) * min(1, dt * 5);
    const [ly, lp] = this.look, bark = d.bark || 0, nod = walk * 0.05 * sin(2 * phi + 0.6) - run * 0.12 * arch + (p.nk > 1.4 && still ? 0.05 * sin(t * 2.1) + 0.03 * sin(t * 9) : 0);
    const neck = mul(ribs, mul(yaw(p.ny + ly * 0.5 - this.bent * 0.3), pitch(p.nk + nod + lp * 0.4 - bark * 0.10 - rock))), neckAt = add(ribsAt, turn(ribs, sub(REST.neck, REST.chest)));
    const itchy = p.scratch * sin(t * 46) * 0.05; this.tilt = mix(this.tilt || 0, d.tilt || 0, min(1, dt * 9));
    const head = mul(neck, mul(mul(yaw(p.hy + ly * 0.5 + itchy), pitch(p.hd + lp * 0.6 - nod * 0.7 - bark * 0.14)), roll(p.hr + this.tilt + twist(0.5, 0)))), headAt = add(neckAt, turn(neck, by(sub(REST.head, REST.neck), NECK))), grown = m => by9(m, HEAD);
    put(BONE.neck, by9(neck, NECK), neckAt, REST.neck); put(BONE.head, grown(head), headAt, REST.head);
    const open = clamp(p.jaw + bark * 0.55 + pant * (0.24 + 0.05 * sin(this.breath)), 0, 0.7), jaw = mul(head, pitch(open)), jawAt = add(headAt, turn(head, by(sub(REST.jaw, REST.head), HEAD))), lick = clamp(max(p.tongue, pant) * ease(0.1, 0.25, open), 0, 1);
    put(BONE.jaw, grown(jaw), jawAt, REST.jaw);
    put(BONE.tongue, grown(mul(jaw, pitch(lick * 0.75))), add(jawAt, turn(jaw, by(add(sub(REST.tongue, REST.jaw), [0, 0.004 * lick, 0.03 * lick]), HEAD))), REST.tongue);
    for (const q of [0, 1]) {
      const side = q ? -1 : 1, flick = max(0, sin(t * 0.9 + this.seed * 9 + q * 2.4) - 0.965) * 9 * sin(t * 31), rest = [REST.ear[0] * side, REST.ear[1], REST.ear[2]], listen = clamp(side * ly * 0.25, -0.2, 0.2);
      put(BONE.ear[q], by9(mul(head, mul(yaw(side * (p.ear * 0.5) + flick * 0.5 + listen), mul(pitch(twist(1.1, 0.5) -p.ear * 0.95 - (bark > 0.2 ? 0.1 : 0)), roll(-side * (0.04 + p.ear * 0.34))))), HEAD * 1.12), add(headAt, turn(head, by(sub(rest, REST.head), HEAD))), rest);
    }

    // ---- the tail
    this.wag += (clamp(d.wag || 0, 0, 1) - this.wag) * min(1, dt * 4); this.wagging += dt * (K.wag[0] + K.wag[1] * this.wag);
    let R = hips, at = hipsAt, from = REST.pelvis;
    REST.tail.forEach((pivot, i) => {
      at = add(at, turn(R, sub(pivot, from))); from = pivot;
      const sway = this.wag * K.wag[2] * (i ? 0.26 : 0.5) * sin(this.wagging - i * 0.4) + 0.03 * sin(t * 0.8 + this.seed * 5 - i * 0.5) + walk * 0.045 * sin(phi - i * 0.5);
      R = mul(R, mul(yaw(p.ty * (i ? 0.45 : 1) + sway), pitch((i ? (i < 3 ? p.t1 : p.t2) * 0.5 + 0.025 * sin(t * 1.1 + i) : p.t0 - slope * 0.5) + run * 0.07 * sin(phi - i * 0.6))));
      put(BONE.tail[i], R, at, pivot);
    });

    // ---- the legs, from where the paws are
    LEGS.forEach((L, i) => {
      const f = this.feet[i], [bodyR, bodyAt, bodyRest] = B[L.front ? BONE.chest : BONE.pelvis], X = [bodyR[0], bodyR[3], bodyR[6]], floor = (ground(f.x, f.z) - base) / size;
      let paw = [moved[i][0], floor + L.paw[1] + f.lift, moved[i][1]], fold = L.front ? p.ff : p.hf, toe = 0;
      const top = add(bodyAt, turn(bodyR, sub(L.top, bodyRest)));
      if (p.free > 0.01) {                                        // lying: with the body, and down on the ground
        const up = clamp((Math.abs(p.roll) - 1.7) / 0.7, 0, 1), long = L.upper + L.fore, loose = add(bodyAt, turn(bodyR, sub(add(L.paw, [0, p.free * (L.front ? 0.045 : 0.03) + up * long * (L.front ? 0.5 : 0.3), (L.front ? p.fz + up * long * 0.18 : p.hz)]), bodyRest)));
        loose[1] = mix(floor + (L.side < 0 === p.roll > 0 ? 0.018 : 0.045), loose[1] + up * 0.012 * sin(t * 2.3 + i * 1.9), up);                  // on its back, its paws are in the air
        paw = paw.map((q, j) => mix(q, loose[j], p.free));
      }
      if (i === 3 && p.scratch > 0.02) {                           // up to the neck, and quickly
        const itch = add(ribsAt, turn(ribs, [-0.112 - 0.006 * sin(t * 46), -0.02 + 0.03 * sin(t * 46), 0.10 + 0.02 * sin(t * 46)])); paw = paw.map((q, j) => mix(q, itch[j], p.scratch)); fold = mix(fold, 0.5, p.scratch);
      }
      const upright = clamp(1 + p.y / 0.12, 0, 1) * (1 - p.free), swinging = f.lift / 0.05, lean = Math.atan2(paw[2] - top[2], top[1] - paw[1]) - Math.atan2(L.paw[2] - L.top[2], L.top[1] - L.paw[1]);
      fold += upright * (lean < 0 ? -lean * 1.05 : -lean * 0.45) + clamp(swinging, 0, 1.6) * (L.front ? 0.85 : 0.35) * (f.u < 0.62 ? 1 : 1 - ease(0.62, 0.95, f.u)); toe = clamp(swinging, 0, 1) * (f.u < 0.7 ? 0.8 : 0.8 * (1 - ease(0.7, 0.95, f.u))) + upright * max(0, -lean - 0.25) * 0.6;
      if (upright && L.front) { top[2] += clamp((paw[2] - L.paw[2] - (top[2] - L.top[2])) * 0.3, -0.06, 0.06) * upright; }        // the shoulder blade slides along the ribs
      const own = p.free > 0.01 ? mul(p.free > 0.5 ? bodyR : yaw(0), pitch(fold)) : pitch(fold), low = sub(paw, turn(own, L.foot));
      const itching = i === 3 ? p.scratch : 0, pole = turn(bodyR, L.front ? [L.side * 0.12, -0.35, -1] : [L.side * (0.1 + p.hx * 9 + itching * 1.6), 0.3, 1 - 0.8 * itching]), mid = joint(top, low, L.upper, L.fore, pole);
      const bone = BONE.leg[i], pin = (b, a, z, rest, q) => put(b, mul(axes(sub(z, a), X), L.turns[q]), a, rest);
      pin(bone, top, mid, L.top, 0); pin(bone + 1, mid, low, L.bend, 1); pin(bone + 2, low, paw, L.low, 2);
      put(BONE.paw[i], p.free > 0.5 ? mul(bodyR, pitch(fold * 0.6)) : mul(yaw(0), pitch(toe - Math.atan((ground(...out(paw[0], paw[2] + 0.06)) - ground(f.x, f.z)) / 0.06 / size) * upright)), paw, L.paw);
    });

    // ---- in the world, about (x, base, z)
    const o = this.bones;
    B.forEach(([Q, at_, rest], b) => {
      const m = sub(at_, turn(Q, rest)), rows = [[Q[0], Q[1], Q[2], m[0]], [Q[3], Q[4], Q[5], m[1]], [Q[6], Q[7], Q[8], m[2]]];
      for (let j = 0; j < 4; j++) { const x = rows[0][j] * size, y = rows[1][j] * size, z = rows[2][j] * size; o[b * 12 + j] = -c * x + s * z; o[b * 12 + 4 + j] = y; o[b * 12 + 8 + j] = -s * x - c * z; }
    });
    this.base = base; this.lid = p.lid;
    return o;
  }
}
