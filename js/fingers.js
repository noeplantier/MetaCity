// Fingers that bend. MakeHuman's hands are spread flat like a mannequin's, and the game's skeleton stops at the wrist.
// Here every point of a hand is told which finger it belongs to, and each hand where its joints are: the shader of
// characters.js closes it round things from those (FINGERS_GLSL), and curled() does the same sums for whoever needs to
// know where a finger ends up. What hands do, and how they hold what, is in hands.js.
//
// Everything is worked out for a left hand hanging at rest: fingers down (-y), palm towards the body (-x), thumb in
// front (+z). The right hand is its mirror image. A grip is sixteen numbers:
//   0-3 knuckles, 4-7 middle joints, from the little finger to the forefinger; 8-10 the thumb turned about its root
//   (a rotation vector), 11 its knuckle, 12 its last joint; 13 how much of the middle joint the last one does;
//   14 fingers spread; 15 the hand turned towards the thumb at the wrist.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const GRIP = 16;

// The heights of the joints, the same on all four meshes: they share their points.
const WEB = 0.699, KNUCKLE = [0.725, 0.731, 0.733, 0.729], MIDDLE = [0.685, 0.681, 0.675, 0.686], LAST = [0.670, 0.652, 0.643, 0.663];
const NAIL = [0.02, 0.36, 0.93];                    // which way the thumbnail faces

/// Brings the fingers of both hands side by side and finds their joints. Returns { slot, joints }: for each point 1 + its
/// finger (0 little to 3 fore, in between on the knuckles), 5 + how much it goes with the thumb, or 0; and the numbers the
/// shader needs. Null when four fingers cannot be told apart.
export function jointed(P, count, bone, index) {
  const hand = i => bone[i] === 4 || bone[i] === 6, is = i => i < count && hand(i) && P[i * 3 + 1] < WEB, slot = new Float32Array(count), near = new Map();
  const up = new Int32Array(count).map((_, i) => i), find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < index.length; t += 3) for (let j = 0; j < 3; j++) {
    const a = index[t + j], b = index[t + (j + 1) % 3];
    if (is(a) && is(b)) up[find(a)] = find(b);
    if (a < count && b < count && hand(a) && hand(b)) for (const [p, q] of [[a, b], [b, a]]) (near.get(p) || near.set(p, []).get(p)).push(q);
  }
  const all = new Map();
  for (let i = 0; i < count; i++) if (is(i)) { const r = find(i); (all.get(r) || all.set(r, []).get(r)).push(i); }
  let joints = null;
  for (const side of [1, -1]) {
    const X = i => P[i * 3] * side, Y = i => P[i * 3 + 1], Z = i => P[i * 3 + 2], mine = [];
    for (let i = 0; i < count; i++) if (hand(i) && X(i) > 0) mine.push(i);
    const fingers = [...all.values()].filter(f => f.length > 40 && X(f[0]) > 0).map(list => {
      let y0 = 9; for (const i of list) y0 = Math.min(y0, Y(i));
      const mean = (lo, hi) => { let z = 0, c = 0; for (const i of list) if (Y(i) >= lo && Y(i) <= hi) { z += Z(i); c++; } return z / (c || 1); };
      const slope = (mean(y0, y0 + 0.012) - mean(WEB - 0.012, WEB)) / (WEB - y0 - 0.012);
      return { list, y0, slope, z: mean(WEB - 0.012, WEB) };
    }).sort((a, b) => a.z - b.z);
    if (fingers.length !== 4) return null;
    fingers.forEach((f, k) => { f.z -= f.slope * (KNUCKLE[k] - WEB + 0.006); for (const i of f.list) slot[i] = 1 + k; });      // where its own line meets the knuckles

    // the thumb: its tip, its two joints, its root by the wrist
    const dir0 = [-0.52, -0.64, 0.57], front = mine.filter(i => !slot[i] && Z(i) > fingers[3].z + 0.012 && Y(i) < 0.8), far = i => X(i) * dir0[0] + Y(i) * dir0[1] + Z(i) * dir0[2];
    const tip = front.reduce((a, b) => (far(b) > far(a) ? b : a), front[0]), T = [X(tip), Y(tip), Z(tip)];
    const shell = (lo, hi) => { const c = [0, 0, 0]; let m = 0; for (const i of front) { const v = [X(i) - T[0], Y(i) - T[1], Z(i) - T[2]], d = Math.hypot(...v), along = -(v[0] * dir0[0] + v[1] * dir0[1] + v[2] * dir0[2]); if (d >= lo && d < hi && Math.sqrt(Math.max(0, d * d - along * along)) < 0.021) { c[0] += X(i); c[1] += Y(i); c[2] += Z(i); m++; } } return c.map(v => v / (m || 1)); };
    const t3 = shell(0, 0.012), t2 = shell(0.024, 0.034), t1 = shell(0.054, 0.064), t0 = [t1[0] + 0.015, t1[1] + 0.041, t1[2] - 0.036], l = Math.hypot(t3[0] - t1[0], t3[1] - t1[1], t3[2] - t1[2]), dir = t3.map((v, j) => (v - t1[j]) / l);
    const a = [dir[1] * -NAIL[2] - dir[2] * -NAIL[1], dir[2] * -NAIL[0] - dir[0] * -NAIL[2], dir[0] * -NAIL[1] - dir[1] * -NAIL[0]], al = Math.hypot(...a), axis = a.map(v => v / al);      // it bends towards its pad

    // How far each point of the palm goes with the thumb, and between which fingers the knuckles are: whole on the thumb and
    // on the fingers, nothing at the wrist and on the far side, and evenly shared by the skin between.
    const along = i => (X(i) - t1[0]) * dir[0] + (Y(i) - t1[1]) * dir[1] + (Z(i) - t1[2]) * dir[2], off = i => { const d = along(i); return Math.hypot(X(i) - t1[0] - dir[0] * d, Y(i) - t1[1] - dir[1] * d, Z(i) - t1[2] - dir[2] * d); };
    const w = new Map(), u = new Map(), loose = [], knuckles = [], middle = (fingers[1].z + fingers[2].z) / 2;
    for (const i of mine) {
      if (slot[i]) { w.set(i, 0); u.set(i, slot[i] - 1); continue; }
      const thumb = along(i) > -0.002 && off(i) < 0.022;
      w.set(i, thumb ? 1 : 0); if (!thumb && Y(i) < 0.838 && Y(i) > 0.712 && Z(i) > (Y(i) < 0.75 ? fingers[3].z - 0.002 : middle)) loose.push(i);
      if (Y(i) > 0.775) { u.set(i, 1.5); continue; }
      let sum = 0, at = 0; fingers.forEach((f, k) => { const v = Math.exp(-(((Z(i) - f.z) / 0.011) ** 2)) + 1e-9; sum += v; at += v * k; });
      u.set(i, at / sum); if (!thumb) knuckles.push(i);
    }
    for (let k = 0; k < 90; k++) for (const i of loose) { let s = 0; const n = near.get(i); for (const q of n) s += w.get(q) ?? 0; w.set(i, s / n.length); }
    for (let k = 0; k < 6; k++) for (const i of knuckles) { let s = 0; const n = near.get(i); for (const q of n) s += u.get(q) ?? 0; u.set(i, 0.5 * u.get(i) + 0.5 * s / n.length); }

    // the fingers side by side: each turned about its knuckle
    const turned = i => {
      const at = u.get(i), k = Math.min(2, Math.floor(at)), f = at - k, one = j => { const g = fingers[j], y = Y(i) - KNUCKLE[j], z = Z(i) - g.z, to = [0.15, 0.05, 0, -0.08][j], turn = (Math.atan(to) - Math.atan(g.slope)) * ease(KNUCKLE[j] + 0.016, KNUCKLE[j] - 0.03, Y(i)), c = Math.cos(turn), n = Math.sin(turn); return [KNUCKLE[j] + y * c + z * n, g.z + z * c - y * n]; };
      const p = one(k), q = one(k + 1); return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    };
    for (const i of loose) w.set(i, Math.max(0, (w.get(i) - 0.07) / 0.93));
    for (const i of mine) if (Y(i) < 0.75 && !(w.get(i) > 0.02 && !slot[i])) { const [y, z] = turned(i); P[i * 3 + 1] = y; P[i * 3 + 2] = z; }
    for (const i of mine) if (!slot[i]) { const v = w.get(i); slot[i] = v > 0.004 ? 5 + 0.98 * v : Y(i) < 0.765 ? 1 + u.get(i) : 0; }

    if (side > 0) {                                   // the left one's numbers do for both
      const ring = (k, y) => { let lo = 9, hi = -9, z = 0, c = 0; for (const i of fingers[k].list) if (Math.abs(Y(i) - y) < 0.0045) { lo = Math.min(lo, X(i)); hi = Math.max(hi, X(i)); z += Z(i); c++; } return c ? [(lo + hi) / 2, y, z / c] : null; };
      const mid = [0, 1, 2, 3].map(k => ring(k, MIDDLE[k])), last = [0, 1, 2, 3].map(k => ring(k, LAST[k])), root = [0, 1, 2, 3].map(k => { const a = ring(k, WEB - 0.006), s = (mid[k][0] - a[0]) / (WEB - 0.006 - MIDDLE[k]); return [a[0] - s * (KNUCKLE[k] - WEB + 0.006), KNUCKLE[k], fingers[k].z]; });
      let palm = 9; for (const i of mine) if (Y(i) > 0.715 && Y(i) < 0.755 && Z(i) > fingers[0].z && Z(i) < fingers[3].z && w.get(i) < 0.3) palm = Math.min(palm, X(i));      // where a thing held touches it first
      joints = { root, mid, last, tips: fingers.map(f => { const c = [0, 0, 0]; let m = 0; for (const i of f.list) if (slot[i] && Y(i) < f.y0 + 0.02 && Y(i) < LAST[0]) { c[0] += X(i); c[1] += Y(i); c[2] += Z(i); m++; } return c.map(v => v / (m || 1)); }), t0, t1, t2, t3, dir, axis, palm, middle };
    }
  }
  return { slot, joints };
}

/// The joints as the shader reads them: ten times four numbers.
export function packed(j) {
  const out = new Float32Array(40);
  for (let k = 0; k < 4; k++) { out.set([j.root[k][0], j.root[k][1], j.mid[k][0], j.mid[k][1]], k * 4); out[16 + k] = j.last[k][0]; out[20 + k] = j.last[k][1]; }
  [j.t0, j.t1, j.t2, j.axis].forEach((v, k) => out.set([...v, k < 3 ? j.dir[k] : 0], 24 + k * 4));
  return out;
}

export const FINGERS_GLSL = `
uniform vec4 uGrip[8];  // how the left hand is closed, then the right: knuckles, middle joints, thumb, the rest (fingers.js)
uniform vec4 uHand[10]; // where the joints of these hands are; nothing for a body without fingers
vec3 about(vec3 v, vec3 r) {                          // turned by a rotation vector
  float a = length(r); if (a < 1e-5) return v;
  vec3 k = r / a; float c = cos(a), s = sin(a);
  return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
}
vec3 bent(vec3 v, vec2 o, float a) { float c = cos(a), n = sin(a); v.xy -= o; return vec3(o + vec2(c * v.x + n * v.y, c * v.y - n * v.x), v.z); }
vec3 fingered(vec3 v, bool point) {
  int b = int(aData.y + 0.5);
  if ((b != 4 && b != 6) || aData.w > 0.0 || aData.z < 0.9 || aData.z > 5.99 || uHand[0].x == 0.0) return v;
  float side = b == 4 ? 1.0 : -1.0, one = point ? 1.0 : 0.0;
  int g = b == 4 ? 0 : 4;
  vec3 q = vec3(aPos.x * side, aPos.yz);
  v.x *= side;
  if (aData.z > 4.5) {                                // the thumb, and the palm that goes with it
    float w = (aData.z - 5.0) / 0.98;
    vec3 dir = vec3(uHand[6].w, uHand[7].w, uHand[8].w), axis = uHand[9].xyz, o = uHand[8].xyz * one;
    v = about(v - o, axis * uGrip[g + 3].x * smoothstep(-0.008, 0.008, dot(q - uHand[8].xyz, dir))) + o; o = uHand[7].xyz * one;
    v = about(v - o, axis * uGrip[g + 2].w * w * smoothstep(-0.012, 0.012, dot(q - uHand[7].xyz, dir))) + o; o = uHand[6].xyz * one;
    v = about(v - o, uGrip[g + 2].xyz * w) + o;
    v = bent(v, uHand[3].xy * one, uGrip[g].w * (1.0 - w) * smoothstep(uHand[3].y + 0.016, uHand[3].y - 0.016, q.y));
  } else {
    float u = aData.z - 1.0, f = min(2.0, floor(u)); int i = int(f); f = u - f;
    vec4 near = mix(uHand[i], uHand[i + 1], f), k = vec4(uGrip[g][i], uGrip[g][i + 1], uGrip[g + 1][i], uGrip[g + 1][i + 1]);
    vec2 last = mix(vec2(uHand[4][i], uHand[5][i]), vec2(uHand[4][i + 1], uHand[5][i + 1]), f);
    float knuckle = mix(k.x, k.y, f), middle = mix(k.z, k.w, f);
    v = bent(v, last * one, middle * uGrip[g + 3].y * smoothstep(last.y + 0.0065, last.y - 0.0065, q.y));
    v = bent(v, near.zw * one, middle * smoothstep(near.w + 0.009, near.w - 0.009, q.y));
    if (point) v.z += uGrip[g + 3].z * (u - 1.5) * max(0.0, near.y - v.y) * smoothstep(near.y + 0.01, near.y - 0.02, q.y);
    v = bent(v, near.xy * one, knuckle * smoothstep(near.y + 0.016, near.y - 0.016, q.y));
  }
  v.x *= side;
  return v;
}
`;

const about = (v, r) => { const a = Math.hypot(...r); if (a < 1e-5) return v; const k = r.map(x => x / a), c = Math.cos(a), s = Math.sin(a), d = (k[0] * v[0] + k[1] * v[1] + k[2] * v[2]) * (1 - c); return [v[0] * c + (k[1] * v[2] - k[2] * v[1]) * s + k[0] * d, v[1] * c + (k[2] * v[0] - k[0] * v[2]) * s + k[1] * d, v[2] * c + (k[0] * v[1] - k[1] * v[0]) * s + k[2] * d]; };
const bent = (v, x, y, a) => { const c = Math.cos(a), n = Math.sin(a), p = v[0] - x, q = v[1] - y; return [x + c * p + n * q, y + c * q - n * p, v[2]]; };

/// Where a point of the left hand goes in a grip (`g`, sixteen numbers): fingered() of the shader. `slot` as jointed() gives it.
export function curled(p, slot, joints, g) {
  if (slot < 0.9) return p;
  let v = p;
  const j = joints;
  if (slot > 4.5) {
    const w = (slot - 5) / 0.98, along = o => (p[0] - o[0]) * j.dir[0] + (p[1] - o[1]) * j.dir[1] + (p[2] - o[2]) * j.dir[2], turn = (o, r) => { const q = about([v[0] - o[0], v[1] - o[1], v[2] - o[2]], r); v = [q[0] + o[0], q[1] + o[1], q[2] + o[2]]; };
    turn(j.t2, j.axis.map(x => x * g[12] * ease(-0.008, 0.008, along(j.t2)))); turn(j.t1, j.axis.map(x => x * g[11] * w * ease(-0.012, 0.012, along(j.t1)))); turn(j.t0, [g[8] * w, g[9] * w, g[10] * w]);
    return bent(v, j.root[3][0], j.root[3][1], g[3] * (1 - w) * ease(j.root[3][1] + 0.016, j.root[3][1] - 0.016, p[1]));
  }
  const u = slot - 1, i = Math.min(2, Math.floor(u)), f = u - i, mix = (a, b) => a + (b - a) * f, at = (list, c) => mix(list[i][c], list[i + 1][c]), knuckle = mix(g[i], g[i + 1]), middle = mix(g[4 + i], g[5 + i]);
  v = bent(v, at(j.last, 0), at(j.last, 1), middle * g[13] * ease(at(j.last, 1) + 0.0065, at(j.last, 1) - 0.0065, p[1]));
  v = bent(v, at(j.mid, 0), at(j.mid, 1), middle * ease(at(j.mid, 1) + 0.009, at(j.mid, 1) - 0.009, p[1]));
  const y = at(j.root, 1); v = [v[0], v[1], v[2] + g[14] * (u - 1.5) * Math.max(0, y - v[1]) * ease(y + 0.01, y - 0.02, p[1])];
  return bent(v, at(j.root, 0), y, knuckle * ease(y + 0.016, y - 0.016, p[1]));
}
