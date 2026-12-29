// The macaques of Bali, for the Island Story: how the body of macaqueform.js moves. A posture is a handful of numbers and
// says what each hand is busy with; a monkey glides from one to the next. On all fours a hand or a foot that is on the
// ground stays where it was put. Sitting, the hands are free: they rest on the knees, hold a fruit, bring it to the mouth,
// part the hair of another. The tail lies along the ground when it comes down to it. The rotations are the dogs' (dogmotion.js).

import { BONE, BONES, JOINTS, REST, TAIL } from './macaqueform.js';
import { add, axes, by, clamp, cross, ease, flip, joint, mix, mul, pitch, roll, sub, turn, unit, yaw } from './dogmotion.js';
import { SHOWS, felt, showing } from './instinct.js';

const { sin, cos, hypot, max, min, PI } = Math, TAU = PI * 2, X = [1, 0, 0];

// ---- the limbs: left arm, right arm, left leg, right leg
const LIMBS = [0, 1, 2, 3].map(i => {
  const side = i % 2 ? -1 : 1, arm = i < 2, [top, bend, low, paw, tip, thumb] = (arm ? REST.arm : REST.leg).map(([x, y, z]) => [x * side, y, z]);
  return { side, arm, top, bend, low, paw, tip, thumb, upper: hypot(...sub(bend, top)), fore: hypot(...sub(low, bend)), foot: sub(paw, low), turns: [flip(axes(sub(bend, top), X)), flip(axes(sub(low, bend), X))] };
});
/// A hand whose fingers point along `d` and whose back looks towards `up`.
const hand = (d, up) => { const z = unit(d), x = unit(cross(up, z)), y = cross(z, x); return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; };
const between = (a, b, f) => { if (f <= 0) return a; if (f >= 1) return b; const m = a.map((v, i) => mix(v, b[i], f)); return hand([m[2], m[5], m[8]], [m[1], m[4], m[7]]); };

/// What one does not name is 0. y, pz: the hips lower, further forward; seat: how much of its weight is on its seat; pitch:
/// the hips, flex: the chest against them; nk, hd: the neck and the head, against the ground (+ is down); hr: head on one
/// side; t0: the root of the tail against the ground (+ up), t1, t2: how much each joint adds in the first and the last
/// half; ty: to the side; fz fx, hz hx: hands and feet, forward and apart; ff, hf: the wrist and the heel raised;
/// lid: eyes shut; brow raised, lip drawn up, pout, jaw; grip: the fingers closed. do: what the left and right hands do.
const KEYS = ['y', 'pz', 'seat', 'pitch', 'flex', 'nk', 'hd', 'hr', 't0', 't1', 't2', 'ty', 'fz', 'fx', 'ff', 'hz', 'hx', 'hf', 'lid', 'brow', 'lip', 'pout', 'jaw'];
const SEAT = { seat: 1, pz: 0.02, pitch: -1.08, flex: 0.42, nk: 0.02, hd: 0.04, hz: 0.215, hx: 0.010, hf: 0.02, t0: -1.0, t1: 0, t2: 0, ty: 0.16 };
export const POSTURES = {
  stand: { nk: -0.05, hd: 0.02, t0: 0.35, t1: 0.16, t2: -0.34 },
  walk: { nk: 0.05, hd: 0.06, t0: 0.55, t1: 0.17, t2: -0.38, y: -0.006 },
  run: { nk: 0.28, hd: 0.02, t0: 0.18, t1: 0.06, t2: -0.10, y: -0.022, brow: 0.3 },
  sit: { ...SEAT, do: ['knee', 'knee'] },
  hunch: { ...SEAT, pitch: -1.04, flex: 0.62, nk: 0.42, hd: 0.50, lid: 0.9, do: ['knee', 'knee'] },                                  // dozing
  eat: { ...SEAT, flex: 0.48, nk: 0.10, hd: 0.20, do: ['hold', 'feed'] },
  pick: { ...SEAT, flex: 0.56, nk: 0.16, hd: 0.42, fz: 0.02, pout: 0.25, do: ['part', 'part'] },                                    // going through the hair of another
  itch: { ...SEAT, flex: 0.40, hd: 0.10, hr: 0.28, lid: 0.35, do: ['knee', 'itch'] },
  groomed: { ...SEAT, y: 0, pitch: -0.98, flex: 0.72, nk: 0.42, hd: 0.62, lid: 0.72, do: ['ground', 'knee'], fz: 0.03 },
  forage: { y: -0.02, nk: 0.52, hd: 0.55, pitch: 0.06, t0: 0.30, t1: 0.10, t2: -0.26, do: ['ground', 'gather'] },
  threat: { y: -0.028, pitch: 0.10, nk: 0.36, hd: -0.12, fz: 0.03, t0: 0.72, t1: 0.10, t2: -0.22, brow: 1, jaw: 0.34, pout: 0.35 },
  fear: { y: -0.05, pitch: -0.10, nk: 0.10, hd: 0.05, fz: -0.02, t0: -0.60, t1: 0.06, t2: 0.1, brow: 0.5, lip: 1, jaw: 0.07 },
  upright: { pitch: -1.02, flex: 0.02, pz: -0.035, y: 0.028, nk: -0.55, hd: 0.0, hz: 0.045, hx: 0.012, t0: -0.55, t1: 0.05, t2: 0.12, brow: 0.35, do: ['hang', 'hang'] },
  slap: { y: -0.050, pitch: 0.12, nk: 0.40, hd: -0.18, fz: 0.03, t0: 0.85, t1: 0.10, t2: -0.22, brow: 1, jaw: 0.42, pout: 0.2, do: ['ground', 'slap'] },                       // a flat hand on the ground: no further
  snatch: { seat: 0.4, pitch: -0.95, flex: 0.05, pz: 0, nk: -0.25, hd: 0, hz: 0.10, hx: 0.03, t0: -0.1, t1: 0.1, t2: -0.1, brow: 0.8, jaw: 0.25, do: ['part', 'part'] },                                            // in the air, both hands out
  ask: { ...SEAT, pitch: -1.0, flex: 0.40, nk: -0.10, hd: -0.02, do: ['knee', 'ask'] },
  hug: { ...SEAT, pitch: -0.98, flex: 0.40, nk: 0.05, hd: 0.10, hr: 0.22, hx: 0.052, lid: 0.35, do: ['hug', 'hug'] },
  yawn: { ...SEAT, nk: -0.62, hd: -0.42, lid: 0.85, jaw: 0.85, lip: 0.7, brow: 0.4, do: ['knee', 'knee'] },
};
const BLANK = Object.fromEntries(KEYS.map(k => [k, 0]));
const HEAD = 1.06;

/// Which limb comes when: walking crosswise as monkeys do, or bounding, both arms and then both legs.
const ORDER = [[0.27, 0.77, 0.5, 0], [0.42, 0.50, 0, 0.08]];
export function gaitOf(v) {
  const run = ease(1.5, 2.3, v), two = (a, b) => mix(a, b, run);
  return { run, order: ORDER[0].map((_, i) => two(ORDER[0][i], ORDER[1][i])), down: two(0.62, 0.36), rate: v < 1.6 ? 0.80 + 0.78 * v : min(3.0, 2.05 + (v - 1.6) * 0.27), lift: two(0.030, 0.052) };
}

export class Body {
  constructor(seed = 0) {
    this.p = { ...BLANK, ...POSTURES.stand }; this.seed = seed; this.t = seed * 50; this.round = seed % 1; this.feet = null; this.v = 0; this.look = [0, 0]; this.up = [0, 0]; this.at = [null, null]; this.grip = [0, 0]; this.bones = new Float32Array(BONES * 12); this.chew = 0; this.base = 0; this.lid = 0;
  }

  /// One step of time. `d`: { x, z, y: how far above the ground it is, heading, size, posture, speed, look: [yaw, pitch] or
  /// null, face: { brow, lip, pout, jaw }, brisk, reach: [x, y, z] where the hands of one that grooms go }; `ground(x, z)`.
  pose(d, dt, ground) {
    const size = d.size || 1, still = d.speed < 0.05, P = POSTURES[still ? d.posture || 'stand' : 'walk'], fast = still ? 0 : ease(1.5, 2.6, d.speed), p = this.p, k = 1 - Math.exp(-dt * (d.brisk || (still ? 4.8 : 9))), face = d.face || BLANK, told = showing(SHOWS.monkey, d.moods);
    for (const key of KEYS) { let to = P[key] || 0; if (fast) to = mix(to, POSTURES.run[key] || 0, fast); if (told) to = felt(told, key, to, P.seat > 0.5); if (face[key]) to = max(to, face[key]); p[key] += (to - p[key]) * k; }
    this.t += dt; const t = this.t, own = this.seed * 9; this.v += (d.speed - this.v) * (1 - Math.exp(-dt * 8));
    const c = cos(d.heading), s = sin(d.heading), out = (x, z) => [d.x + (-c * x + s * z) * size, d.z + (-s * x - c * z) * size], back = (wx, wz) => { const a = (wx - d.x) / size, b = (wz - d.z) / size; return [-c * a - s * b, s * a - c * b]; };
    const base = ground(d.x, d.z) + (d.y || 0), v = still ? 0 : d.speed / size, turning = this.was === undefined || !dt ? 0 : clamp(Math.atan2(sin(d.heading - this.was), cos(d.heading - this.was)) / dt, -5, 5); this.was = d.heading;
    const level = (x, z) => (d.y ? 0 : (ground(...out(x, z)) - base) / size);
    this.bent = mix(this.bent || 0, clamp(-turning * 0.14, -0.35, 0.35), min(1, dt * 5));

    // ---- hands and feet on the ground, in the world
    const g = gaitOf(v), home = i => { const L = LIMBS[i]; return [L.paw[0] + L.side * (L.arm ? p.fx : p.hx), L.paw[2] + (L.arm ? p.fz : p.hz) + (p.seat > 0.5 && L.arm ? -0.02 : 0)]; };
    if (!this.feet || hypot(this.feet[0].x - d.x, this.feet[0].z - d.z) > 1.4) this.feet = LIMBS.map((_, i) => { const [x, z] = out(...home(i)); return { x, z, u: 1, lift: 0 }; });
    if (!still) this.round = (this.round + dt * g.rate) % 1;
    const T = 1 / g.rate;
    const planted = this.feet.map((f, i) => {
      const [hx, hz] = home(i);
      if (!still) {
        const at = (((this.round - g.order[i]) % 1) + 1) % 1;
        if (at < g.down) { if (f.u < 1) { f.u = 1; f.lift = 0; } } else {
          const u = (at - g.down) / (1 - g.down);
          if (f.u >= 1 || f.own) { f.from = [f.x, f.z]; f.own = false; }
          f.u = u;
          const ahead = ((1 - u) * (1 - g.down) + g.down / 2) * T * v, yawed = turning * ((1 - u) * (1 - g.down) + g.down / 2) * T, hop = ease(0, 1, u), a = cos(yawed), b = sin(yawed), [tx, tz] = out(hx * a - hz * b - ahead * sin(yawed / 2), hz * a + hx * b + ahead * cos(yawed / 2));
          f.x = mix(f.from[0], tx, hop); f.z = mix(f.from[1], tz, hop); f.lift = g.lift * sin(PI * u);
        }
      } else {
        const [wx, wz] = out(hx, hz), off = hypot(f.x - wx, f.z - wz) / size;
        if (p.seat > 0.35) { const q = 1 - Math.exp(-dt * 7); f.x += (wx - f.x) * q; f.z += (wz - f.z) * q; f.lift *= 1 - q; f.u = 1; f.own = false; }
        else if (f.u < 1) { f.u = min(1, f.u + dt / 0.2); f.from ||= [f.x, f.z]; const hop = ease(0, 1, f.u); f.x = mix(f.from[0], wx, hop); f.z = mix(f.from[1], wz, hop); f.lift = 0.024 * sin(PI * f.u); }
        else if (off > 0.035 && !this.feet.some((o, j) => j !== i && o.u < 1)) { f.u = 0; f.own = true; f.from = [f.x, f.z]; }
      }
      return back(f.x, f.z);
    });

    // ---- the trunk
    const near = [level(0, 0.12), level(0, -0.18)], slope = still && p.seat > 0.5 ? 0 : Math.atan2(near[0] - near[1], 0.30), phi = this.round * TAU, wave = this.swing = mix(this.swing || 0, still ? 0 : 1, min(1, dt * 7)), run = wave * g.run, walk = wave * (1 - g.run);
    const breath = sin(t * 2.1 + own) * 0.014, arch = run * cos(phi + 0.2);
    const hips = mul(yaw(-this.bent * 0.4 + walk * 0.05 * sin(phi)), mul(pitch(p.pitch - slope * (1 - p.seat) + run * 0.16 * sin(phi + 0.9) - 0.20 * arch), roll(walk * 0.035 * sin(phi))));
    const seat = -turn(hips, sub(REST.seat, REST.pelvis))[1] + 0.002, hipsAt = [walk * 0.006 * sin(phi), mix(REST.pelvis[1] + p.y + near[1] + walk * 0.004 * cos(2 * phi) + run * 0.034 * sin(phi), seat, p.seat), REST.pelvis[2] + p.pz];
    const ribs = mul(hips, mul(yaw(this.bent * 0.6 - walk * 0.10 * sin(phi)), pitch(p.flex + 0.42 * arch))), ribsAt = add(hipsAt, turn(hips, sub(REST.chest, REST.pelvis)));
    const B = Array(BONES), put = (b, R, at, rest) => { B[b] = [R, at, rest]; };
    put(BONE.pelvis, hips, hipsAt, REST.pelvis); put(BONE.chest, ribs.map((q, i) => q * (i % 3 === 2 ? 1 : 1 + breath)), ribsAt, REST.chest);

    // ---- the head keeps level whatever the trunk does; the face
    const L_ = d.look && p.lid < 0.6 ? d.look : [0.16 * sin(t * 0.37 + own) * (p.lid < 0.6 ? 1 : 0), 0.05 * sin(t * 0.53 + own)]; for (const q of [0, 1]) this.look[q] += ((L_[q] || 0) - this.look[q]) * min(1, dt * 7);
    const [ly, lp] = this.look, neck = mul(yaw(ly * 0.35 - this.bent * 0.3), pitch(p.nk + 0.25 * lp - 0.05 * arch)), neckAt = add(ribsAt, turn(ribs, sub(REST.neck, REST.chest)));
    const munch = this.munch = mix(this.munch || 0, d.posture === 'eat' && still ? 1 : 0, min(1, dt * 3)); this.chew += dt * TAU * 2.3;
    const head = mul(yaw(ly), mul(pitch(p.hd + lp + munch * 0.02 * sin(this.chew)), roll(p.hr + (this.tilt = mix(this.tilt || 0, d.tilt || 0, min(1, dt * 8)))))), headAt = add(neckAt, turn(neck, sub(REST.head, REST.neck))), grown = head.map(q => q * HEAD), on = r => add(headAt, turn(grown, sub(r, REST.head)));
    put(BONE.neck, neck, neckAt, REST.neck); put(BONE.head, grown, headAt, REST.head);
    const smack = d.smack ? 0.10 * max(0, sin(t * TAU * 5)) : 0, open = clamp(p.jaw + munch * 0.10 * (0.5 + 0.5 * sin(this.chew)) + smack, 0, 0.95);
    put(BONE.jaw, mul(grown, pitch(open)), add(on(REST.jaw), turn(grown, [munch * 0.0012 * sin(this.chew * 0.5), 0, 0.003 * p.pout])), REST.jaw);
    const flash = p.brow + 0.35 * max(0, sin(t * 0.8 + own) - 0.93) * 14 * (still ? 1 : 0);
    put(BONE.brow, mul(grown, pitch(-0.10 * clamp(flash, 0, 1.2))), add(on(REST.brow), turn(grown, [0, 0.0042 * clamp(flash, 0, 1.2), -0.0012 * flash])), REST.brow);
    put(BONE.lip, mul(grown, pitch(-0.16 * p.lip)), add(on(REST.lip), turn(grown, [0, 0.0042 * p.lip - 0.0010 * p.pout + 0.0006 * munch * sin(this.chew), 0.0055 * max(p.pout, smack * 4) - 0.0032 * p.lip])), REST.lip);
    this.mouth = on(REST.mouth);

    // ---- the tail: against the ground, not the hips, and never under it
    let R = hips, at = add(hipsAt, turn(hips, sub(REST.tail[0], REST.pelvis))), up = p.t0 - slope * (1 - p.seat), aside = 0;
    for (let i = 0; i < JOINTS; i++) {
      up += (i ? (i < 4 ? p.t1 : p.t2) : 0) + 0.02 * sin(t * 0.9 + own + i * 0.7) + run * 0.07 * sin(phi - i * 0.5); aside += p.ty * (this.seed > 0.5 ? 1 : -1) + 0.03 * sin(t * 0.6 + own - i * 0.5) + walk * 0.04 * sin(phi - i * 0.5) - this.bent * 0.1;
      const thick = 0.016 - i * 0.0013, floor = level(at[0], at[2]) + thick, least = Math.asin(clamp((floor - at[1]) / TAIL, -1, 1)); let lift = up;
      if (sin(lift) < sin(least) + 1e-3) { lift = least; up = max(up, min(least, 0)); if (i > 0) up = max(up, least * 0.5); }
      R = mul(yaw(aside), pitch(lift)); put(BONE.tail + i, R, at, REST.tail[i]);
      at = add(at, turn(R, [0, 0, -TAIL]));
    }

    // ---- the legs, then the arms: the hands may rest on the knees
    const knees = [], job = P.do || ['ground', 'ground'];
    for (const i of [2, 3, 0, 1]) {
      const L = LIMBS[i], f = this.feet[i], [bodyR, bodyAt, bodyRest] = L.arm ? [ribs, ribsAt, REST.chest] : [hips, hipsAt, REST.pelvis], top = add(bodyAt, turn(bodyR, sub(L.top, bodyRest)));
      const ground_ = [planted[i][0], level(planted[i][0], planted[i][1]) + L.paw[1] + f.lift, planted[i][1]], swing = f.lift / 0.04, lean = Math.atan2(ground_[2] - top[2], max(0.02, top[1] - ground_[1])) - Math.atan2(L.paw[2] - L.top[2], L.top[1] - L.paw[1]);
      let fold = (L.arm ? p.ff : p.hf) + (1 - p.seat) * (lean < 0 ? -lean * 0.95 : -lean * 0.30) + clamp(swing, 0, 1.4) * (L.arm ? 0.75 : 0.45) * (f.u < 0.6 ? 1 : 1 - ease(0.6, 0.95, f.u)), curl = 0.05 + 0.35 * clamp(swing, 0, 1), curl2 = 0.05 + 0.3 * clamp(swing, 0, 1), thumb = 0;
      let paw = ground_, R_ = mul(yaw(L.side * (L.arm ? 0.12 : 0.20 + 0.35 * p.seat)), pitch(fold)), pole = L.arm ? [L.side * (0.35 + 0.5 * p.seat), -0.25, -1] : [L.side * (0.22 + 0.75 * p.seat), 0.35 + 0.9 * p.seat, 1];
      if (L.arm) {                                                                         // what this hand is doing
        const q = i, does = still ? job[q] : 'ground', free = does !== 'ground'; let to = null, way = null, back_ = null, hold = 0.3;
        const mouth = this.mouth, e = L.side, beat = (t * 0.30 + own + q * 0.5) % 1;
        if (does === 'knee') { const n = knees[q]; to = [n[0] - e * 0.012, n[1] - 0.006, n[2] + 0.062]; way = [-e * 0.22, -0.95, 0.42]; back_ = [0, 0.4, 1]; hold = 0.42; }                // hanging over the knee
        else if (does === 'hold' || does === 'feed') {
          const lap = [e * 0.030, mix(ribsAt[1], mouth[1], 0.42), mouth[2] + 0.012], near_ = [mouth[0] + e * 0.012, mouth[1] - 0.010, mouth[2] + 0.014], bite = does === 'hold' ? 0.72 + 0.28 * max(0, sin(t * 1.15 + own)) : beat < 0.45 ? 0 : ease(0.45, 0.58, beat) * (1 - ease(0.80, 0.95, beat));
          to = lap.map((n, j) => mix(n, near_[j], bite)); way = [-e * 0.62, mix(0.25, 0.62, bite), mix(0.72, 0.1, bite)]; back_ = [e * 0.4, -0.3, 1]; hold = 0.95;
        } else if (does === 'part') {
          const a = d.reach || [0, 0.20, 0.27], pick = sin(t * 5.2 + q * PI) * 0.5 + 0.5; to = [a[0] + e * (0.020 + 0.006 * sin(t * 0.7 + q)), a[1] + 0.012 * pick + 0.02 * sin(t * 0.31 + own), a[2] - 0.010 * pick]; way = [-e * 0.35, -0.12, 1]; back_ = [0, 1, 0.1]; hold = 0.45 + 0.6 * pick;
        } else if (does === 'itch') { const rub = sin(t * 40); to = add(ribsAt, turn(ribs, [e * (0.068 + 0.004 * rub), -0.035 + 0.02 * rub, 0.045])); way = [-e * 0.55, -0.75, 0.1]; back_ = [e, 0.1, 0.2]; hold = 0.85; }
        else if (does === 'gather') { const reach = ease(0.15, 0.4, beat) * (1 - ease(0.72, 0.95, beat)); to = [e * mix(0.055, 0.02, 1 - reach), mix(mouth[1] - 0.012, level(0, 0.24) + 0.016, reach), mix(mouth[2] + 0.004, 0.245, reach)]; way = [-e * 0.3, mix(0.6, -0.55, reach), mix(-0.3, 0.8, reach)]; back_ = [0, mix(-0.2, 1, reach), 0.9]; hold = 0.9 - 0.5 * reach * (beat < 0.5 ? 1 : 0); }
        else if (does === 'ask') { to = [e * 0.020, 0.250 + 0.006 * sin(t * 1.3 + own), 0.305]; way = [0, 0.02, 1]; back_ = [e * 0.15, -1, 0.05]; hold = d.holds ? 0.62 : 0.12; }                      // the palm up, held out to one
        else if (does === 'hug') { const a = d.reach || [0, 0.24, 0.24]; to = [a[0] + e * 0.066, a[1] + (e > 0 ? 0.035 : -0.02), a[2] + 0.055]; way = [-e * 0.85, 0.15, 0.35]; back_ = [e * 0.4, 0.1, 1]; hold = 0.6; }
        else if (does === 'slap') { const down = Math.abs(sin(t * 8.5)) ** 0.6; to = [e * 0.075, 0.016 + 0.13 * down, 0.235]; way = [-e * 0.1, 0.15 * down, 1]; back_ = [0, 1, 0]; hold = 0.05; }
        else if (does === 'hang') { to = add(top, [e * 0.012, -0.175, 0.100]); way = [-e * 0.2, -0.75, 0.55]; back_ = [e * 0.3, 0.4, 1]; hold = 0.6; }
        this.up[q] += ((free ? 1 : 0) - this.up[q]) * min(1, dt * (does === 'itch' || does === 'ground' || does === 'slap' ? 9 : 5.5));
        if (to) this.at[q] = this.at[q] && this.up[q] > 0.03 ? this.at[q].map((n, j) => mix(n, to[j], min(1, dt * (does === 'itch' || does === 'slap' ? 40 : 11)))) : to;
        if (this.at[q] && this.up[q] > 0.002) {
          const f_ = ease(0, 1, this.up[q]), want = way ? hand(way, back_) : this.hold?.[q] || R_; (this.hold ||= [])[q] = want;
          paw = paw.map((n, j) => mix(n, this.at[q][j], f_)); paw[1] += 0.05 * sin(PI * f_); R_ = between(R_, want, f_); pole = mix3(pole, does === 'knee' ? [e * 0.55, -0.35, -1] : [e * 0.60, -1, -0.45], f_); this.grip[q] = mix(this.grip[q], hold, min(1, dt * 10));
          curl = mix(curl, this.grip[q], f_); curl2 = mix(curl2, this.grip[q] * 1.15, f_); thumb = f_ * this.grip[q];
        }
      }
      let low = sub(paw, turn(R_, L.foot)); const far = sub(low, top), l = hypot(...far), most = (L.upper + L.fore) * 0.995;
      if (l > most) { low = add(top, by(far, most / l)); if (!(L.arm && this.up[i] > 0.5) && p.seat < 0.5) low[1] = mix(low[1], sub(paw, turn(R_, L.foot))[1], 0.5); paw = add(low, turn(R_, L.foot)); }
      const mid = joint(top, low, L.upper, L.fore, turn(p.seat > 0.5 || L.arm && this.up[i] > 0.5 ? yaw(0) : bodyR, pole)), bone = BONE.limb[i];
      if (!L.arm) knees[i - 2] = mid;
      put(bone, mul(axes(sub(mid, top), X), L.turns[0]), top, L.top); put(bone + 1, mul(axes(sub(low, mid), X), L.turns[1]), mid, L.bend); put(bone + 2, R_, low, L.low);
      const one = mul(R_, pitch(curl)), two = mul(one, pitch(curl2)), pawAt = add(low, turn(R_, L.foot));
      put(bone + 3, one, pawAt, L.paw); put(bone + 4, two, add(pawAt, turn(one, sub(L.tip, L.paw))), L.tip);
      put(bone + 5, mul(R_, mul(yaw(-L.side * 0.5 * thumb), pitch(0.55 * thumb))), add(low, turn(R_, sub(L.thumb, L.low))), L.thumb);
    }

    // ---- in the world, about (x, base, z)
    const o = this.bones;
    for (let b = 0; b < BONES; b++) {
      const [Q, at_, rest] = B[b], m = sub(at_, turn(Q, rest));
      for (let j = 0; j < 4; j++) { const q = r => (j < 3 ? Q[r * 3 + j] : m[r]) * size, x = q(0), y = q(1), z = q(2); o[b * 12 + j] = -c * x + s * z; o[b * 12 + 4 + j] = y; o[b * 12 + 8 + j] = -s * x - c * z; }
    }
    this.base = base; this.lid = p.lid; this.shape = B;
    return o;
  }
}
const mix3 = (a, b, f) => [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)];
