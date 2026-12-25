// How people walk, run, stop and turn. Two parts:
//  - a cycle: for a speed, where every joint is at each moment of a stride. It starts from how hips and knees bend in people
//    whose walk was measured (the curves printed in any gait textbook), then the legs are solved so that the foot on the
//    ground goes back exactly as fast as the body goes forward: heel first, flat, then up on the ball of the foot;
//  - Steps: the feet of one person in the world. A foot that is down stays where it was put while the body turns, slows or
//    stops over it, and one left behind is lifted and put back under the body.
// Lengths in metres on the figure of characters.js, angles in radians, phase in turns (0: the left heel lands).

const TAU = Math.PI * 2, RAD = Math.PI / 180;
export const LEG = { hip: 0.9, knee: 0.5, ankle: 0.08, half: 0.095, thigh: 0.4, shin: 0.42, heel: -0.045, ball: 0.13 };
const REACH = (LEG.thigh + LEG.shin) * 0.9985;
/// Metres per second: an easy stroll, the one played walking, and running.
export const EASY = 1.1, WALK = 1.6, RUN = 4.8;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, f) => a + (b - a) * f, ease = (a, b, v) => { const f = clamp((v - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); };

// Degrees of bend at a share of the stride: the thigh from upright (a runner's pelvis leans 11 degrees, taken off here) and
// the knee. `off`: when the toes leave the ground.
const MEASURED = {
  walk: { off: 0.62, hip: [[0, 24], [0.1, 20], [0.2, 11], [0.3, 2], [0.4, -6], [0.5, -11], [0.56, -10], [0.62, -4], [0.7, 9], [0.8, 21], [0.88, 25.5], [0.95, 25]], knee: [[0, 5], [0.06, 11], [0.14, 18], [0.2, 17], [0.3, 11], [0.4, 7], [0.5, 13], [0.56, 24], [0.62, 40], [0.7, 59], [0.74, 61], [0.8, 52], [0.88, 25], [0.94, 7], [0.975, 3]] },
  run: { off: 0.36, hip: [[0, 25], [0.08, 20], [0.18, 6], [0.28, -12], [0.36, -21], [0.42, -19], [0.52, -1], [0.62, 21], [0.72, 38], [0.8, 42], [0.9, 35]], knee: [[0, 17], [0.07, 31], [0.14, 41], [0.22, 37], [0.3, 25], [0.36, 21], [0.42, 38], [0.52, 77], [0.62, 99], [0.69, 98], [0.78, 72], [0.88, 32], [0.95, 14]] },
};
/// A closed curve through [turn, value] points, smooth (periodic cubic Hermite).
function through(points) {
  const n = points.length, at = i => { const j = ((i % n) + n) % n; return [points[j][0] + Math.floor(i / n), points[j][1]]; };
  const slope = i => { const [a, b, c] = [at(i - 1), at(i), at(i + 1)], l = (b[1] - a[1]) / (b[0] - a[0]), r = (c[1] - b[1]) / (c[0] - b[0]); return l * r <= 0 ? 0 : 2 * l * r / (l + r); };
  return u => {
    u -= Math.floor(u);
    let i = n - 1; while (i > 0 && points[i][0] > u) i--;
    if (points[0][0] > u) { i = n - 1; u += 1; }
    const a = at(i), b = at(i + 1), h = b[0] - a[0], f = (u - a[0]) / h, f2 = f * f, f3 = f2 * f;
    return (2 * f3 - 3 * f2 + 1) * a[1] + (f3 - 2 * f2 + f) * h * slope(i) + (3 * f2 - 2 * f3) * b[1] + (f3 - f2) * h * slope(i + 1);
  };
}
const CURVES = Object.fromEntries(Object.entries(MEASURED).map(([k, c]) => [k, { off: c.off, hip: through(c.hip), knee: through(c.knee) }]));
/// How the measured curves bend at `u` of a stride whose toes leave at `off`.
export const measured = (kind, joint, u, off = CURVES[kind].off) => { const c = CURVES[kind]; u -= Math.floor(u); return c[joint](u < off ? u / off * c.off : c.off + (u - off) / (1 - off) * (1 - c.off)) * RAD; };

/// How much of a gait at `v` metres per second is running: people change over at about 2.2.
export const running = v => ease(1.95, 2.55, v);
/// Metres covered by a full stride (two steps). Walking, step and cadence grow together; running, mostly the step does.
export function strideLength(v, short = 1) {
  const s = Math.max(0.12, v), walk = 2 * Math.sqrt(0.325 * s), run = s / (1.27 + 0.042 * s);
  return mix(walk, run, running(s)) * short;
}
/// The share of a stride a foot spends on the ground.
const grounded = v => mix(clamp(0.665 - 0.035 * v, 0.58, 0.66), clamp(0.455 - 0.038 * v, 0.24, 0.4), running(v));

/// How far ahead of where it stands flat an ankle is once the foot is pitched: up on the heel, or on the ball.
export const rolled = pitch => (pitch < 0
  ? { z: LEG.heel - LEG.heel * Math.cos(pitch) + LEG.ankle * Math.sin(pitch), y: LEG.ankle * Math.cos(pitch) + LEG.heel * Math.sin(pitch) }
  : { z: LEG.ball - LEG.ball * Math.cos(pitch) + LEG.ankle * Math.sin(pitch), y: LEG.ankle * Math.cos(pitch) + LEG.ball * Math.sin(pitch) });
/// Thigh and knee that bring an ankle to (z, y) under a hip at (0, high).
export function reach(z, y, high) {
  const dy = high - y, d = Math.min(REACH, Math.hypot(z, dy)), a = LEG.thigh, b = LEG.shin, way = Math.atan2(z, dy);
  const knee = Math.PI - Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  return { thigh: way + Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), knee };
}

/// What is left to choose, found by search so that the solved legs bend as people's do (tools/test_web.mjs holds them to it):
/// where the foot lands (share of its way on the ground), how much the toes are up to land and down to push, when the heel
/// starts to lift, how much lower the hips are kept.
export const TUNE = { walk: { ahead: 0.461, land: 0.34, push: 1.08, lift: 0.7, curl: 2.6, low: 0 }, run: { ahead: 0.294, land: 0.26, push: 1.12, lift: 0.53, curl: 2.6, low: 0.009 } };
const N = 64, cycles = new Map();
export const forget = () => cycles.clear();
/// One stride at `v`, as N samples of the left leg and of the hips' height. `short`: steps held in by a sarong.
export function cycle(v, short = 1) {
  v = Math.max(0.1, Math.round(v * 20) / 20);
  const name = v + '/' + short;
  if (cycles.has(name)) return cycles.get(name);
  const run = running(v), long = strideLength(v, short), off = grounded(v), size = clamp(long / mix(1.44, 3.27, run), 0.2, 1.15);      // size: how full a stride this is
  const T = Object.fromEntries(Object.keys(TUNE.walk).map(q => [q, mix(TUNE.walk[q], TUNE.run[q], run)]));
  const norm = (joint, u) => mix(measured('walk', joint, u, off), measured('run', joint, u, off), run) * (joint === 'knee' ? mix(0.55, 1, Math.min(1, size)) * (short < 1 ? 0.88 : 1) : 1);      // a small step bends a knee less, and a sarong holds it
  const land = -T.land * size, push = T.push * Math.min(1, 0.25 + size * 0.75), { lift } = T;
  const pitchDown = u => { const f = u / off; return f < 0.16 ? land * (1 - ease(0, 0.16, f)) : f > lift ? push * ((f - lift) / (1 - lift)) ** T.curl : 0; };      // while the foot is down
  const sway = u => -mix(0.085, 0.12, run) * size * Math.cos(TAU * u), front = u => -LEG.half * Math.sin(sway(u));      // the pelvis turns with the leg that goes ahead
  // where the foot lands, so that it is as far behind at push off as the hip opens
  const ahead = T.ahead * long * off;
  const flat = u => ahead - long * u;
  // the hips' height that gives the leg under the weight the bend people have; a run leaves the ground between two feet
  const load = u => { u -= Math.floor(u); return u < off ? Math.max(0.001, Math.sin(Math.PI * u / off)) ** 1.5 : 0; };
  const highFor = u => { u -= Math.floor(u); const p = rolled(pitchDown(u)), z = flat(u) + p.z - front(u), knee = Math.max(0.05, norm('knee', u) * mix(1, 0.95, run)), d2 = LEG.thigh ** 2 + LEG.shin ** 2 + 2 * LEG.thigh * LEG.shin * Math.cos(knee); return p.y + Math.sqrt(Math.max(0.2, d2 - z * z)) - T.low; };
  let high = Array.from({ length: N }, (_, i) => { const u = i / N, a = load(u), b = load(u + 0.5); return a + b > 0 ? (a * highFor(u) + b * highFor(u + 0.5)) / (a + b) : null; });
  if (run > 0) {                                      // in the air: a throw, from the height at push off to the height at landing
    const time = long / v;
    for (let i = 0; i < N; i++) {
      const u = (i / N) % 0.5; if (u < off || off >= 0.5) continue;
      const f = (u - off) / (0.5 - off), t = (0.5 - off) * time; high[i] = mix(highFor(off - 1e-4), highFor(1e-4), f) + 0.5 * 9.81 * f * (1 - f) * t * t;
    }
  }
  for (let pass = 0; pass < 2; pass++) { const was = high.slice(); high = was.map((h, i) => (was[(i + N - 1) % N] + h * 2 + was[(i + 1) % N]) / 4); }
  const legs = [], solve = (u, z, y, h) => reach(z - front(u), y, h);
  const down = Array.from({ length: N }, (_, i) => i / N < off);
  const at = (i, u) => high[i % N];
  const planted = (u, h) => { const pitch = pitchDown(u), p = rolled(pitch), leg = solve(u, flat(u) + p.z, p.y, h); return { ...leg, pitch }; };
  const height = u => { const x = (u - Math.floor(u)) * N, i = Math.floor(x) % N; return mix(at(i), at(i + 1), x - Math.floor(x)); };
  const leave = planted(off - 1e-6, height(off)), arrive = (() => { const p = rolled(land); return { ...solve(0, ahead + p.z, p.y, height(0)), pitch: land }; })();
  const miss = (end, u) => ({ thigh: end.thigh - norm('hip', u), knee: end.knee - norm('knee', u) }), from = miss(leave, off + 1e-6), to = miss(arrive, 0);
  for (let i = 0; i < N; i++) {
    const u = i / N, h = high[i];
    let leg;
    if (down[i]) leg = planted(u, h);
    else {                                            // swinging through: the measured bend, eased from where the foot left to where it lands
      const f = (u - off) / (1 - off), a = (1 - f) ** 2 * (1 + 2 * f), b = f * f * (3 - 2 * f);
      leg = { thigh: norm('hip', u) + from.thigh * a + to.thigh * b, knee: Math.max(0.03, norm('knee', u) + from.knee * a + to.knee * b), pitch: mix(push * Math.max(0, 1 - f / 0.55) ** 1.3, land, ease(0.45, 1, f)) - mix(0.1, 0.02, run) * Math.sin(Math.PI * clamp((f - 0.2) / 0.7, 0, 1)) };
      const z = Math.sin(leg.thigh) * LEG.thigh + Math.sin(leg.thigh - leg.knee) * LEG.shin, y = h - Math.cos(leg.thigh) * LEG.thigh - Math.cos(leg.thigh - leg.knee) * LEG.shin, r = rolled(leg.pitch);
      const least = r.y + 0.014 * Math.min(1, size * 1.4) * Math.sin(Math.PI * f) ** 0.7;                                                                         // toes clear the ground, barely
      if (y < least) Object.assign(leg, reach(z, least, h));
    }
    legs.push({ ...leg, toe: down[i] ? Math.max(0, leg.pitch) : Math.max(0, leg.pitch) * 0.35, down: down[i] ? 1 : 0 });
  }
  const low = legs.map((leg, i) => { const r = rolled(leg.pitch), y = high[i] - Math.cos(leg.thigh) * LEG.thigh - Math.cos(leg.thigh - leg.knee) * LEG.shin; return y - r.y; });
  const above = low.map((l, i) => Math.max(0, Math.min(l, low[(i + N / 2) % N])));
  const made = { v, long, off, run, size, high, legs, above, sway };
  cycles.set(name, made);
  return made;
}

/// The joints of `cycle` at `u`, for the left leg (the right one is half a stride later).
function legAt(c, u) {
  const x = (u - Math.floor(u)) * N, i = Math.floor(x) % N, f = x - Math.floor(x), a = c.legs[i], b = c.legs[(i + 1) % N];
  return { thigh: mix(a.thigh, b.thigh, f), knee: mix(a.knee, b.knee, f), pitch: mix(a.pitch, b.pitch, f), toe: mix(a.toe, b.toe, f), down: a.down };
}

/// Fills posture `p` (characters.js) with a stride at `v` metres per second. `u`: the phase in turns; `own`: how this person
/// swings their arms (1 is average).
export function stride(p, v, u, { short = 1, own = 1, lean = 0 } = {}) {
  const c = cycle(v, short), l = legAt(c, u), r = legAt(c, u + 0.5), { run, size } = c, cos = Math.cos, a = TAU * u;
  Object.assign(p, { tl: l.thigh, kl: l.knee, fl: l.pitch, ml: l.toe, dl: l.down, tr: r.thigh, kr: r.knee, fr: r.pitch, mr: r.toe, dr: r.down });
  const x = (u - Math.floor(u)) * N, i = Math.floor(x) % N; p.air = mix(c.above[i], c.above[(i + 1) % N], x - Math.floor(x));
  // each arm goes with the other side's leg, a moment late; the elbow closes as the hand comes forward
  const arm = mix(0.1 + 0.17 * Math.min(v, 2.2), 0.54, run) * own * Math.min(1, 0.3 + size), late = 0.035 * TAU, fore = cos(a - late), rest = mix(-0.03, -0.27, run);
  p.al = rest - arm * fore; p.ar = rest + arm * fore;
  const bend = s => mix(0.2 + 0.15 * size * (1 + s), 1.62 + 0.24 * s, run); p.el = bend(-cos(a - late * 2)); p.er = bend(cos(a - late * 2));
  p.wl = p.wr = mix(-0.35, -0.1, run); p.hl = p.hr = mix(0.06, 0.18, run);                              // the backs of the hands turned a little forward
  p.ol = p.or = mix(0.085, 0.16, run); p.tuck = mix(0.05, 0.34, run);
  // the pelvis: turned with the leading leg, over the standing one, its free side a little lower
  p.hip = c.sway(u); p.shift = mix(0.02, 0.008, run) * Math.sin(a - 0.25) * Math.min(1, 0.6 + size * 0.4); p.tilt = mix(0.055, 0.07, run) * size * Math.sin(a - 0.1);
  p.twist = mix(0.075, 0.17, run) * size * fore; p.side = -p.tilt * 0.55;
  p.lean += lean + mix(0.02 + 0.012 * v, 0.1 + 0.012 * v, run) + mix(0.008, 0.02, run) * cos(2 * a - 0.6);
  p.nod = -mix(0.008, 0.02, run) * cos(2 * a - 0.6); p.turn = -p.twist; p.out = mix(0.09, 0.04, run);
  return p;
}

// ------------------------------------------------------------------------------------------------ feet that stay put

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); };
const frameOf = (X, Y, Z, rest, to) => [...X, 0, ...Y, 0, ...Z, 0, ...[0, 1, 2].map(q => to[q] - X[q] * rest[0] - Y[q] * rest[1] - Z[q] * rest[2]), 1];
/// Thigh, shin and foot as matrices, for an ankle asked to be at `to`, the foot turned by `yaw` and pitched by `pitch`.
export function bendLeg(hips, side, k, to, yaw, pitch) {
  const rest = side * LEG.half * k, H = [0, 1, 2].map(q => hips[q] * rest + hips[4 + q] * LEG.hip + hips[12 + q]);
  let v = to.map((t, q) => t - H[q]), d = Math.hypot(...v);
  if (d > REACH) { v = v.map(q => q * REACH / d); d = REACH; to = H.map((h, q) => h + v[q]); }
  const u = v.map(q => q / d), ahead = [Math.sin(yaw * 0.6), 0, Math.cos(yaw * 0.6)], along = u[0] * ahead[0] + u[2] * ahead[2], Z = unit(ahead.map((q, i) => q - u[i] * along)), X = cross(u.map(q => -q), Z);
  const a = LEG.thigh, b = LEG.shin, cos = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sin = Math.sqrt(1 - cos * cos);
  const down = u.map((q, i) => q * cos + Z[i] * sin), K = H.map((h, q) => h + down[q] * a), low = to.map((t, q) => (t - K[q]) / b);
  const bone = (dir, at, y) => { const Y = dir.map(q => -q); return frameOf(X, Y, cross(X, Y), [rest, y, 0], at); };
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return [bone(down, H, LEG.hip), bone(low, K, LEG.knee), frameOf([cy, 0, -sy], [sy * sp, cp, cy * sp], [sy * cp, -sp, cy * cp], [rest, LEG.ankle, 0], to)];
}

const wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
/// The two feet of one person, from frame to frame.
export class Steps {
  constructor() { this.feet = [1, -1].map(side => ({ side, down: false, x: 0, z: 0, yaw: 0, dx: 0, dz: 0, turn: 0, step: 0, low: 0 })); this.drop = 0; }

  /// Sets the legs of `bones` (skeleton() of posture `p`) so that a foot which is down stays down. `at`: x, z, heading,
  /// size and the ground's height under the hips; `ground(x, z)`.
  /// Returns how much lower the hips have to be for both feet to touch.
  settle(bones, p, at, dt, ground, k = 1) {
    const { x, z, heading, size } = at, sh = Math.sin(heading), ch = Math.cos(heading), moving = p.dl !== undefined, out = [];
    // a point of the figure in the world: it faces +z, which heading 0 turns to north (-z)
    const world = (a, c) => [x + (-ch * a + sh * c) * size, z + (-sh * a - ch * c) * size], local = (dx, dz) => [(-ch * dx - sh * dz) / size, (sh * dx - ch * dz) / size];
    const jump = this.x === undefined || Math.hypot(x - this.x, z - this.z) > 0.8 || dt > 0.4;
    this.x = x; this.z = z;
    for (const f of this.feet) {
      const n = f.side > 0 ? 0 : 1, foot = bones[11 + n], rest = f.side * LEG.half * k, pitch = (n ? p.fr : p.fl) || 0;
      const ankle = [0, 1, 2].map(q => foot[q] * rest + foot[4 + q] * LEG.ankle + foot[12 + q]), turned = -Math.atan2(foot[2], foot[0]);
      const roll = rolled(pitch), fx = ankle[0] - Math.sin(turned) * roll.z, fz = ankle[2] - Math.cos(turned) * roll.z, [wx, wz] = world(fx, fz), yaw = heading - turned;
      if (jump) Object.assign(f, { down: false, dx: 0, dz: 0, turn: 0, step: 0 });
      const down = moving ? (n ? p.dr : p.dl) > 0.5 : true;
      let arc = 0;
      if (down && !f.down && !f.step) { f.x = wx + f.dx; f.z = wz + f.dz; f.yaw = yaw + f.turn; }           // it lands here
      f.down = down;
      if (down && !f.step) {
        f.dx = f.x - wx; f.dz = f.z - wz; f.turn = wrap(f.yaw - yaw);
        const far = Math.hypot(f.dx, f.dz), most = moving ? 0.13 : 0.3;
        if (far > most) { f.dx *= most / far; f.dz *= most / far; f.x = wx + f.dx; f.z = wz + f.dz; }
        if (Math.abs(f.turn) > 0.95) { f.turn = Math.sign(f.turn) * 0.95; f.yaw = yaw + f.turn; }
        if (!moving && (far > 0.075 || Math.abs(f.turn) > 0.42) && !this.feet.some(o => o.step)) { f.step = 1e-3; f.from = [f.dx, f.dz, f.turn]; }      // left behind: pick it up
      } else if (f.step) {
        f.step += dt / 0.34;
        const e = ease(0, 1, f.step); [f.dx, f.dz, f.turn] = f.from.map(v => v * (1 - e)); arc = Math.sin(Math.PI * Math.min(1, f.step));
        if (f.step >= 1) { f.step = 0; f.x = wx; f.z = wz; f.yaw = yaw; f.dx = f.dz = f.turn = 0; }
      } else { const fade = Math.exp(-dt / 0.09); f.dx *= fade; f.dz *= fade; f.turn *= fade; }
      const gx = wx + f.dx, gz = wz + f.dz, rise = clamp((ground(gx, gz) - at.ground) / size, -0.3, 0.3);
      f.low += (rise - f.low) * (jump ? 1 : Math.min(1, dt * 18));
      const [mx, mz] = local(f.dx, f.dz), pitched = pitch + 0.35 * arc;
      const way = turned - f.turn;                    // the foot rolls along where it points, not where the body has turned to
      out.push({ f, n, to: [fx + Math.sin(way) * roll.z + mx, ankle[1] + f.low + 0.055 * arc, fz + Math.cos(way) * roll.z + mz], yaw: way, pitch: pitched });
    }
    let need = 0;
    for (const o of out) {
      const rest = o.f.side * LEG.half * k, H = [0, 1, 2].map(q => bones[0][q] * rest + bones[0][4 + q] * LEG.hip + bones[0][12 + q]), flat = Math.hypot(o.to[0] - H[0], o.to[2] - H[2]);
      if (o.f.down || !moving) need = Math.max(need, H[1] - o.to[1] - Math.sqrt(Math.max(0.01, REACH * REACH - flat * flat)));
    }
    this.drop += (clamp(need, 0, 0.25) - this.drop) * (jump ? 1 : Math.min(1, dt * 22));
    for (const o of out) [bones[7 + o.n * 2], bones[8 + o.n * 2], bones[11 + o.n]] = bendLeg(bones[0], o.f.side, k, [o.to[0], o.to[1] + this.drop, o.to[2]], o.yaw, o.pitch);
    return this.drop;
  }
}
