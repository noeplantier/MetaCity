// An arm that brings its hand where it is wanted: two bones and a wrist (inverse kinematics). The hand is asked to be at
// a place and turned a certain way; the elbow falls where that wrist is most at ease, and what a wrist cannot do it does
// not do: the hand then keeps its place and gives up some of its turn. Used by hands.js for those who stand near.
//
// Everything is in the space of the body as it stands with its arms down: +x its left, +y up, +z ahead. A rotation is
// kept as its three columns. `side`: 1 the left arm, -1 the right.

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
export const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, v) => { const f = clamp((v - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); }, angle = v => Math.atan2(Math.sin(v), Math.cos(v));

/// R·v, its inverse, and one rotation after another (B first).
export const turned = (R, v) => [R[0][0] * v[0] + R[1][0] * v[1] + R[2][0] * v[2], R[0][1] * v[0] + R[1][1] * v[1] + R[2][1] * v[2], R[0][2] * v[0] + R[1][2] * v[1] + R[2][2] * v[2]];
export const unturned = (R, v) => [dot(R[0], v), dot(R[1], v), dot(R[2], v)];
export const both = (A, B) => [turned(A, B[0]), turned(A, B[1]), turned(A, B[2])];
export const inverse = R => [[R[0][0], R[1][0], R[2][0]], [R[0][1], R[1][1], R[2][1]], [R[0][2], R[1][2], R[2][2]]];
export const EVEN = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/// About one axis by `a` radians.
export const about = (k, a) => { const c = Math.cos(a), s = Math.sin(a), t = 1 - c, [x, y, z] = k; return [[c + x * x * t, y * x * t + z * s, z * x * t - y * s], [x * y * t - z * s, c + y * y * t, z * y * t + x * s], [x * z * t + y * s, y * z * t - x * s, c + z * z * t]]; };
/// The shortest turn that brings direction `a` onto `b`.
export function shortest(a, b) {
  const c = dot(a, b); if (c < -0.9999) return about(unit(Math.abs(a[0]) < 0.8 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0])), Math.PI);
  const [x, y, z] = cross(a, b), t = 1 / (1 + c);
  return [[c + x * x * t, x * y * t + z, x * z * t - y], [x * y * t - z, c + y * y * t, y * z * t + x], [x * z * t + y, y * z * t - x, c + z * z * t]];
}
/// The rotation part and the move of a 4 by 4 matrix of the skeleton (column by column), and such a matrix from a rotation
/// and where it takes one point.
export const columns = m => [[m[0], m[1], m[2]], [m[4], m[5], m[6]], [m[8], m[9], m[10]]];
export const placed = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]];
export const bone = (R, from, to) => { const p = turned(R, from); return [...R[0], 0, ...R[1], 0, ...R[2], 0, to[0] - p[0], to[1] - p[1], to[2] - p[2], 1]; };

/// Part of the way from one rotation to another, the short way round.
export function between(A, B, f) {
  if (f <= 0) return A; if (f >= 1) return B;
  const D = both(inverse(A), B), c = clamp((D[0][0] + D[1][1] + D[2][2] - 1) / 2, -1, 1), a = Math.acos(c);
  if (a < 1e-4) return B;
  const k = a > 3.1 ? axisOf(D) : unit([D[1][2] - D[2][1], D[2][0] - D[0][2], D[0][1] - D[1][0]]);
  return both(A, about(k, a * f));
}
const axisOf = D => { const i = D[0][0] > D[1][1] ? (D[0][0] > D[2][2] ? 0 : 2) : D[1][1] > D[2][2] ? 1 : 2, v = [D[i][0], D[i][1], D[i][2]]; v[i] += 1; return unit(v); };

/// A hand whose fingers point along `point` with its thumb as nearly as may be along `thumb`.
export function hand(point, thumb) { const Y = unit([-point[0], -point[1], -point[2]]), Z = unit(plus(thumb, Y, -dot(thumb, Y))); return [cross(Y, Z), Y, Z]; }

// ------------------------------------------------------------------------------------------------ the arm

export const WRIST = [0.212, 0.845, 0.026];           // where the hand turns, on the left arm hanging down (characters.js, handed)
const wide = k => 0.19 * k;
const shoulder = (s, k) => [s * wide(k), 1.38, 0], elbow = (s, k) => [s * (wide(k) + 0.022), 1.11, 0], wristOf = s => [s * WRIST[0], WRIST[1], WRIST[2]];
/// How far a wrist goes: turned with the forearm, bent (back, towards the palm), leant (to the little finger's side, to the
/// thumb's). The first pair is where it is at ease, the second where it stops.
export const LIMITS = { w: [[-1.05, 1.05], [-1.6, 1.6]], h: [[-0.6, 0.55], [-1.2, 1.3]], d: [[-0.3, 0.18], [-0.62, 0.42]] };
const strain = (v, [a, b]) => { const o = Math.max(0, a - v, v - b); return o * o; };

/// The turns of a wrist that give the hand the rotation `H` against its forearm: H = Ry(side w) · Rx(-d) · Rz(-side h).
export function wristOfTurn(H, s) { return { w: s * Math.atan2(H[2][0], H[2][2]), h: -s * Math.atan2(H[0][1], H[1][1]), d: Math.asin(clamp(H[2][1], -1, 1)) }; }
export function turnOfWrist({ w, h, d }, s) { return both(both(about([0, 1, 0], s * w), about([1, 0, 0], -d)), about([0, 0, 1], -s * h)); }

/// The arm of `side` hanging from `chest` (a matrix of the skeleton) with its wrist at `W` and its hand turned `Q`. `k`: how
/// broad the shoulders are; `out`: where the elbow would rather go, seen from the chest; `hold`: the point of the hand that
/// must stay where it was asked if the wrist has to give. Returns the two bones, the wrist's turns, and the hand as it is.
export function reach(chest, side, k, W, Q, { out = [0.62, -1, -0.12], hold = null, stiff = 0.5 } = {}) {
  const C = columns(chest), S0 = shoulder(side, k), E0 = elbow(side, k), W0 = wristOf(side), u0 = minus(E0, S0), f0 = minus(W0, E0), L1 = Math.hypot(...u0), L2 = Math.hypot(...f0), uu = unit(u0), ff = unit(f0), most = L1 + L2 - 0.0015;
  const pole = turned(C, [side * out[0], out[1], out[2]]), S1 = placed(chest, S0), goal = hold ? plus(W, turned(Q, minus(hold, W0))) : null;
  let to = W, found = null;
  for (let round = 0; round < (hold ? 3 : 1); round++) {
    let S = S1, D = minus(to, S), d = Math.hypot(...D); const ahead = unit(D), more = Math.min(0.035, Math.max(0, d - most * 0.985));      // a shoulder comes along a little when the arm is at full stretch
    if (more > 0) { S = plus(S, ahead, more); d -= more; }
    const far = clamp(d, 0.1, most), c = (L1 * L1 + far * far - L2 * L2) / (2 * L1 * far), across = L1 * Math.sqrt(Math.max(0, 1 - c * c)), P0 = unit(plus(pole, ahead, -dot(pole, ahead))), P1 = cross(ahead, P0), T = plus(S, ahead, far);
    const at = a => {
      const E = plus(plus(S, ahead, L1 * c), plus([P0[0] * Math.cos(a), P0[1] * Math.cos(a), P0[2] * Math.cos(a)], P1, Math.sin(a)), across), u = unit(minus(E, S)), f = unit(minus(T, E));
      const U = both(C, shortest(uu, unturned(C, u))), g = unturned(U, f), F = both(U, shortest(ff, g)), turn = wristOfTurn(both(inverse(F), Q), side);
      // an elbow only bends one way: to bend it across the body the upper arm turns about its length, and the forearm with it
      const bends = Math.hypot(g[0], g[2]), round = Math.atan2(g[0], g[2]) * ease(0.12, 0.5, bends), twist = angle(turn.w - side * round);
      return { E, U, F, turn, round, twist };
    };
    // the elbow: many places on its circle, each as likely as the wrist is at ease there, and the middle of them all
    let sum = 0, mean = 0, least = Infinity; const tries = [];
    for (let i = -6; i <= 6; i++) { const a = i * 0.26, r = at(a), e = unturned(C, minus(r.E, S)), t = r.turn; const cost = stiff * a * a + 7 * strain(t.h, LIMITS.h[0]) + 12 * strain(t.d, LIMITS.d[0]) + 3 * strain(r.twist, LIMITS.w[0]) + 30 * strain(side * e[0], [-0.02, 9]); tries.push([a, cost]); least = Math.min(least, cost); }
    for (const [a, cost] of tries) { const w = Math.exp(-(cost - least) / 0.09); sum += w; mean += a * w; }
    const r = at(mean / sum), twist = clamp(r.twist, ...LIMITS.w[1]), h = clamp(r.turn.h, ...LIMITS.h[1]), d_ = clamp(r.turn.d, ...LIMITS.d[1]), given = twist !== r.twist || h !== r.turn.h || d_ !== r.turn.d;
    const H = given ? both(r.F, turnOfWrist({ w: twist + side * r.round, h, d: d_ }, side)) : Q, half = clamp(r.round * 0.6, -0.9, 0.9), U = both(r.U, about(uu, -half)), F = both(r.F, about(ff, -half)), turn = wristOfTurn(both(inverse(F), H), side);
    found = { upper: bone(U, S0, S), fore: bone(F, W0, T), ...turn, twist, W: T, Q: H, E: r.E, short: Math.max(0, d - most), given, bend: mean / sum, cost: least + 40 * Math.max(0, d - most) };
    if (!hold) break;
    const off = minus(goal, plus(T, turned(H, minus(hold, W0)))); if (Math.hypot(...off) < 0.0008) break;
    to = plus(to, off);
  }
  return found;
}

/// Where a hand is that the skeleton holds: its wrist and how it is turned, from the forearm's bone and the wrist's turns.
export function handOf(fore, side, w, h, d = 0) { const F = columns(fore); return { W: placed(fore, wristOf(side)), Q: both(F, turnOfWrist({ w, h, d }, side)) }; }
/// A point of the hand (as it is on the arm hanging down) once the hand is there.
export const inHand = ({ W, Q }, side, p) => plus(W, turned(Q, minus(p, wristOf(side))));
/// The hand that has its point `p` at `at`.
export const handAt = (Q, side, p, at) => ({ Q, W: minus(at, turned(Q, minus(p, wristOf(side)))) });
