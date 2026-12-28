// Island Story: how a body trains. Each exercise is a movement from 0 (the start of the effort) to 1 (its end): what the
// joints do, where the hips are held, and where the weight rests when nobody has it. The arms were worked out so that the
// palm is on the bar all the way (five moments each, joined by a smooth line). characters.js poses, gestures.js puts the
// bar in the hands, lives.js and gym.js say how far along the movement is.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, v) => { const f = clamp((v - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); };
const HIP = 0.86;                                             // metres from the sole to the hips, standing
const QUARTER = Math.PI / 2;

/// Arm forward, arm out, elbow, elbow sideways, forearm turned, wrist bent.
const REPS = {
  bench: [[-0.632, 0.585, 2.284, -0.394, -1.241, -0.002], [-0.211, 0.749, 1.97, -0.442, -1.057, -0.003], [0.144, 1.035, 1.567, -0.341, -0.939, -0.198], [0.513, 1.121, 1.136, 0.001, -0.599, -0.212], [0.979, 1.042, 0.474, 0.077, -0.501, -0.151]],
  dead: [[1.098, 0.766, 0.097, -0.383, -0.9, -0.033], [0.716, 0.423, 0.238, -0.317, -1.085, 0.004], [0.462, 0.35, 0.207, -0.356, -1.314, -0.024], [0.305, 0.324, 0.024, -0.388, -1.459, 0.024], [-0.063, 0.298, 0.168, -0.381, -1.561, -0.005]],
  curl: [[-0.141, 0.129, 0.238, -0.164, 1.171, 0.011], [-0.371, 0.207, 1.066, -0.622, 1.158, 0.054], [-0.14, 0.12, 1.312, -0.511, 1.234, 0.285], [-0.205, 0.03, 1.614, -0.236, 1.243, 1.099], [-0.21, 0.004, 2.111, 0.005, 1.539, 1.094]],
  press: [[-0.382, 0.634, 2.449, -0.558, -1.371, -1.203], [-0.495, 1.314, 2.449, -0.622, -0.893, -1.234], [-0.585, 1.802, 2.41, -0.911, -0.554, -1.018], [-0.486, 2.151, 2.383, -1.525, -0.86, -0.648], [-0.51, 2.379, 2.298, -1.6, -0.299, -0.887]],
  pull: [[-0.202, 2.195, 0.601, 0.832, 1.5, -0.355], [-0.113, 1.688, 0.453, 1.529, 1.423, -0.391], [0.04, 1.235, 0.458, 1.899, 1.334, -0.634], [-0.001, 1.053, 0.749, 1.9, 0.983, -1.4], [-0.004, 0.655, 0.81, 1.9, 0.626, -1.4]],
  pushup: [[-0.327, 1.041, 2.108, 0.445, -0.147, -1.392], [-0.013, 0.966, 1.813, 0.738, -0.031, -1.392], [0.179, 0.663, 1.498, 1.095, -0.076, -1.107], [0.434, 0.215, 1.155, 0.495, -0.726, -0.987], [0.816, 0.011, 0.503, 0.342, -1.226, -1.315]],
};
const GRIP = [-0.471, 0.198, 0.748, 0.094, -0.003, 0.282], TEMPLES = [1.25, 0.976, 2.443, -0.366, -0.988, -0.737], HIPS = [-0.316, 0.765, 0.019, -1.6, -1.331, -1.305], LAP = [0.34, 0.1, 0.95, 0.2, -0.3, 0.1], BELLY = [0.02, 0.12, 1.5, 0.75, 0.3, 0.2];
/// A line through five moments, without a corner at any of them.
function along(rows, u) {
  const x = clamp(u, 0, 1) * (rows.length - 1), i = Math.min(rows.length - 2, Math.floor(x)), f = x - i, at = k => rows[clamp(k, 0, rows.length - 1)], a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
  return b.map((v, k) => v + 0.5 * f * (c[k] - a[k] + f * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + f * (3 * (v - c[k]) + d[k] - a[k]))));
}
const arms = (p, [a, o, e, b, w, h]) => { p.al = p.ar = a; p.ol = p.or = o; p.el = p.er = e; p.bl = p.br = b; p.wl = p.wr = w; p.hl = p.hr = h; p.tuck = 0; };

/// The states characters.js hands over. `_off`: between two sets, still at the machine.
export const TRAINING = new Set(['lift_bench', 'lift_dead', 'lift_curl', 'lift_press', 'lift_pull', 'lift_legs', 'lift_pushup', 'lift_crunch', 'bench_off', 'pull_off', 'legs_off', 'mat_off', 'crunch_off', 'breathe', 'prone', 'supine']);

const plank = u => Math.acos(0.05 + 0.24 * clamp(u, 0, 1));                      // how far a body on its hands leans, from upright
const hinge = u => { const d = 1 - clamp(u, 0, 1); return { lean: 1.1 * d, thigh: 1.35 * d, knee: 1.77 * d }; };

/// Fills posture `p` for `state`, `u` of the way through the movement.
export function train(p, state, u, t) {
  const kind = state.slice(5), puff = Math.sin(t * 4.1);
  p.turn = 0; p.out = 0.12;
  if (state === 'lift_bench' || state === 'bench_off') {                          // on one's back, the feet on the ground
    p.tl = p.tr = -0.08; p.kl = p.kr = 1.47; p.fl = p.fr = QUARTER; p.out = 0.2; p.nod = 0.06;
    if (state === 'bench_off') arms(p, BELLY); else { arms(p, along(REPS.bench, u)); p.lean = -0.04 * (1 - u); }
  } else if (state === 'lift_dead') {                                             // the bar goes up along the legs, the back stays flat
    const { lean, thigh, knee } = hinge(u);
    p.lean = lean; p.tl = p.tr = thigh; p.kl = p.kr = knee + 0.03; p.nod = -0.28 * (1 - u); arms(p, along(REPS.dead, u)); p.out = 0.2;
  } else if (state === 'lift_curl') {
    arms(p, along(REPS.curl, u)); p.lean = -0.03 * u; p.kl = p.kr = 0.07; p.tl = p.tr = 0.03; p.nod = 0.06;
  } else if (state === 'lift_press') {
    arms(p, along(REPS.press, u)); p.lean = -0.05; p.kl = p.kr = 0.07; p.tl = p.tr = 0.03; p.nod = -0.06 * u;
  } else if (kind === 'pull' || state === 'pull_off') {                           // seated, the thighs under the pads
    p.tl = p.tr = 1.42; p.kl = p.kr = 1.46; p.out = 0.14; p.lean = -0.06 - 0.1 * u;
    if (state === 'pull_off') { arms(p, LAP); p.lean = 0.1; p.nod = 0.12; } else { arms(p, along(REPS.pull, u)); p.nod = -0.12 * (1 - u); }
  } else if (kind === 'legs' || state === 'legs_off') {                           // seated, the shins swing up
    p.tl = p.tr = 1.44; p.kl = p.kr = state === 'legs_off' ? 1.5 : 1.5 - 1.36 * u; p.fl = p.fr = -0.2 * u; p.out = 0.05; p.lean = -0.08; arms(p, state === 'legs_off' ? LAP : GRIP); p.nod = 0.1;
  } else if (state === 'lift_pushup') {                                           // on the toes and the palms, in one line
    arms(p, along(REPS.pushup, u)); p.kl = p.kr = 0.02; p.fl = p.fr = -0.12; p.ml = p.mr = 0.5; p.nod = -0.34; p.out = 0.02;
  } else if (state === 'lift_crunch' || state === 'crunch_off') {
    const up = state === 'crunch_off' ? 0 : u;
    p.tl = p.tr = 0.87; p.kl = p.kr = 1.78; p.fl = p.fr = QUARTER; p.out = 0.06; p.lean = 0.72 * up; p.nod = 0.3 * up; arms(p, state === 'crunch_off' ? BELLY : TEMPLES);
  } else if (state === 'prone' || state === 'supine') {                           // laid out on a table, the arms along the body
    const on = state === 'prone' ? 1 : 0; p.tl = p.tr = -0.03; p.kl = p.kr = 0.06; p.fl = p.fr = on ? 0.95 : -0.3; p.out = on ? 0.02 : 0.24; p.al = p.ar = 0.02; p.ol = p.or = 0.2; p.el = p.er = 0.12; p.wl = p.wr = on ? 1.4 : -0.6; p.nod = on ? 0.02 : 0.05; p.lean = 0.008 * Math.sin(t * 1.4);
  } else if (state === 'mat_off') {                                               // sitting on the mat, leaning on the hands, getting one's breath back
    p.lean = -0.3 + 0.012 * puff; p.tl = 1.72; p.tr = 1.56; p.kl = 1.25; p.kr = 0.7; p.al = p.ar = -0.42; p.el = p.er = 0.08; p.ol = p.or = 0.28; p.nod = 0.02; p.out = 0.14;
  } else {                                                                        // on one's feet, hands on the hips
    arms(p, HIPS); p.lean = 0.05 + 0.014 * puff; p.nod = 0.1; p.kl = p.kr = 0.05; p.tl = p.tr = 0.02; p.out = 0.16;
  }
}

/// Where the hips are, seen from the station: `back`, metres behind it; `y`, how high (null: the feet carry them); `pitch`: how
/// far the whole body is tipped, towards its back. `k`: how tall they are.
export function stance(state, u = 0, k = 1) {
  const kind = state.replace(/^lift_|_off$/, '');
  if (kind === 'bench') return { back: 0, y: 0.565, pitch: QUARTER };
  if (kind === 'crunch') return { back: -1, y: 0.135, pitch: QUARTER };
  if (kind === 'pull') return { back: 0, y: 0.53, pitch: 0 };
  if (kind === 'legs') return { back: 0, y: 0.56, pitch: 0.1 };
  if (kind === 'mat') return { back: -0.7, y: 0.135, pitch: 0 };
  if (kind === 'stretch') return { back: -0.55, y: null, pitch: 0 };
  if (kind === 'pushup') { const a = plank(u); return { back: -HIP * k * Math.sin(a), y: (0.17 + HIP * Math.cos(a)) * k, pitch: -a }; }
  if (kind === 'dead') { const { thigh, knee } = hinge(u); return { back: (0.4 * Math.sin(thigh) - 0.42 * Math.sin(knee - thigh)) * k, y: null, pitch: 0 }; }
  return { back: 0, y: null, pitch: 0 };
}

/// `f` of the way from standing at the station to its stance: first down, then back; standing again when f is 0.
export function between(a, b, f) {
  const s = f * f * (3 - 2 * f), y = v => v ?? HIP;
  if (a.y === null && b.y === null) return { back: a.back + (b.back - a.back) * s, y: null, pitch: 0 };
  const down = Math.abs(b.pitch) > Math.abs(a.pitch), lay = down ? ease(0.3, 1, f) : ease(0, 0.7, f), sink = down ? ease(0, 0.65, f) : ease(0.35, 1, f);
  return { back: a.back + (b.back - a.back) * s, y: y(a.y) + (y(b.y) - y(a.y)) * sink, pitch: a.pitch + (b.pitch - a.pitch) * lay };
}

/// The same as an actor's fields: { x, z, seat }, for someone at `spot` { x, z, face, y? } on ground `g`.
export function placed(s, spot, g) {
  const h = spot.face, out = { x: spot.x - Math.sin(h) * s.back, z: spot.z + Math.cos(h) * s.back };
  if (s.y !== null) out.seat = { y: g + (spot.y || 0) + s.y, pitch: s.pitch, roll: 0 }; else if (spot.y) out.y = spot.y;
  return out;
}

/// Where the bar lies when nobody holds it, from the station: `ahead` of it, `up` from the floor.
export const RACKED = { bench: { ahead: -0.47, up: 1.165 }, dead: { ahead: 0.1, up: 0.232 }, pull: { ahead: 0.13, up: 1.6 } };

/// Seconds for one repetition: down and up, or up and down.
export const TEMPO = { bench: 2.3, dead: 2.8, curl: 2.2, press: 2.3, pull: 2.3, legs: 2.2, pushup: 1.9, crunch: 2 };
/// The movement `s` seconds into a repetition: from its resting end to the other and back, slower on the way that resists less.
export function moment(ex, s) {
  const f = clamp(s / TEMPO[ex], 0, 1), down = ex === 'bench' || ex === 'pushup';          // these begin at the top
  return down ? 1 - ease(0, 0.5, f) + ease(0.52, 0.95, f) : ease(0.04, 0.42, f) - ease(0.5, 1, f);
}
/// Where each rests between two repetitions.
export const HOME = { bench: 1, pushup: 1, dead: 0, curl: 0, press: 0, pull: 0, legs: 0, crunch: 0 };

/// Someone else's training, `s` seconds after they began: eight repetitions, a rest, again. { state, u, on }.
export function routine(ex, s) {
  const reps = 8, beat = TEMPO[ex] + 0.35, all = reps * beat, c = s % (all + 13) - 1.5;
  if (c >= 0 && c < all) return { state: 'lift_' + ex, u: moment(ex, c % beat), on: true };
  return { state: { bench: 'bench_off', pull: 'pull_off', legs: 'legs_off', crunch: 'crunch_off', dead: 'breathe' }[ex] || 'lift_' + ex, u: HOME[ex], on: ex === 'curl' || ex === 'press' };
}
