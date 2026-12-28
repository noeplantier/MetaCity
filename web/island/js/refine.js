// The small things of Bali seen from close by, for the Island Story: the same things in the same places as island.js,
// with the mouldings, curves and thickness that show at arm's length. Same corners (position, normal, part) and same
// parts as there, so the tree shader paints both; within NEAR metres of the visitor these are drawn instead.

import { triangle, quad, brick } from './shapes.js';
import { REACH, SEEN, wareShapes } from './streetware.js';

const STONE = 10, BRICK = 11, TEAK = 12, GOLD = 13, IJUK = 14, SHADE = 15, WHITE = 16, DARK = 17,
      WALL = 18, BRIGHT = 19, BAMBOO = 21, SLAB = 23, RIDGE = 24, TBRICK = 25, TTEAK = 26, ALTAR = 27, ALTAR_TOP = 28;
const TAU = Math.PI * 2;
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };

/// Square mouldings, one on the other: `steps` are [width, height] from the bottom up, `deep` the depth for one of width.
export function stack(o, x, z, steps, part, deep = 1) {
  const ring = ([w, y]) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => [x + a * w / 2, y, z + b * w / 2 * deep]);
  for (let i = 0; i + 1 < steps.length; i++) {
    const a = ring(steps[i]), b = ring(steps[i + 1]);
    for (let k = 0; k < 4; k++) quad(o, a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k], part);
  }
  const top = ring(steps[steps.length - 1]);
  if (steps[steps.length - 1][0] > 0.02) quad(o, top[0], top[1], top[2], top[3], part);
}

/// The same with a rounded plan and soft light: `steps` are [radius, height].
export function turned(o, x, z, steps, part, sides = 12, stretch = 1) {
  const at = (i, k) => {
    const [r, y] = steps[i], a = k / sides * TAU, p = steps[Math.max(0, i - 1)], q = steps[Math.min(steps.length - 1, i + 1)], n = unit([Math.cos(a) * (q[1] - p[1]), p[0] - q[0], Math.sin(a) * (q[1] - p[1])]);
    return [x + Math.cos(a) * r, y, z + Math.sin(a) * r * stretch, ...n, part];
  };
  for (let i = 0; i + 1 < steps.length; i++) for (let k = 0; k < sides; k++) o.push(...at(i, k), ...at(i + 1, k), ...at(i + 1, k + 1), ...at(i, k), ...at(i + 1, k + 1), ...at(i, k + 1));
}

/// A round bar through `points` ([x, y, z, radius]).
export function rod(o, points, part, sides = 6) {
  const rings = points.map((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], f = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), ref = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const s = unit([ref[1] * f[2] - ref[2] * f[1], ref[2] * f[0] - ref[0] * f[2], ref[0] * f[1] - ref[1] * f[0]]), u = [f[1] * s[2] - f[2] * s[1], f[2] * s[0] - f[0] * s[2], f[0] * s[1] - f[1] * s[0]];
    return Array.from({ length: sides + 1 }, (_, k) => { const t = k / sides * TAU, n = [0, 1, 2].map(j => s[j] * Math.cos(t) + u[j] * Math.sin(t)); return [p[0] + n[0] * p[3], p[1] + n[1] * p[3], p[2] + n[2] * p[3], ...n, part]; });
  });
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) o.push(...rings[i][k], ...rings[i + 1][k], ...rings[i + 1][k + 1], ...rings[i][k], ...rings[i + 1][k + 1], ...rings[i][k + 1]);
}

/// A rounded lump: a head of fruit, a cushion, a duck.
export function lump(o, x, y, z, rx, ry, rz, part, rows = 5, sides = 9) {
  const at = (i, k) => { const v = i / rows * Math.PI, u = k / sides * TAU, n = [Math.sin(v) * Math.cos(u), -Math.cos(v), Math.sin(v) * Math.sin(u)]; return [x + n[0] * rx, y + n[1] * ry, z + n[2] * rz, ...unit([n[0] / rx, n[1] / ry, n[2] / rz]), part]; };
  for (let i = 0; i < rows; i++) for (let k = 0; k < sides; k++) o.push(...at(i, k), ...at(i + 1, k), ...at(i + 1, k + 1), ...at(i, k), ...at(i + 1, k + 1), ...at(i, k + 1));
}

/// Black thatch: a thick, slightly hollow roof whose eave is cut square and curls at the corners.
function thatch(o, x, z, w, y, high, top, part = IJUK) {
  stack(o, x, z, [[w * 0.86, y + 0.02], [w, y], [w * 1.02, y + high * 0.16], [w * 0.78, y + high * 0.4], [w * 0.52, y + high * 0.72], [top, y + high]], part);
}

/// A pointed ornament, the flame of a roof corner or the crown of a ridge.
const flame = (o, x, y, z, s, part) => stack(o, x, z, [[0.6 * s, y], [0.72 * s, y + 0.12 * s], [0.4 * s, y + 0.26 * s], [0.48 * s, y + 0.36 * s], [0.24 * s, y + 0.58 * s], [0.3 * s, y + 0.68 * s], [0.1 * s, y + 1.05 * s], [0.02 * s, y + 1.5 * s]], part);

/// A surfboard standing on its tail, its deck to +z: `long` high, leaning back; a stringer down its middle and three fins.
function board(o, x, z, long, wide, lean, part, tail) {
  const n = 14, half = t => wide / 2 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * t)), 0.62) * (t > 0.96 ? 0.55 : 1) * (t < 0.03 ? tail : 1);
  const at = (t, u, face) => { const y = 0.04 + long * t, bow = 0.10 * Math.pow(Math.max(0, t - 0.7) / 0.3, 2) * long * 0.35, thick = 0.032 * Math.sqrt(Math.max(0, 1 - u * u)) * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, t + 0.06))); return [x + u * half(t), y, z - lean * t + bow + face * thick]; };
  const put = (t, u, face) => o.push(...at(t, u, face), ...unit([u * 0.9, 0.05, face * (1.15 - Math.abs(u))]), Math.abs(u) < 0.05 && face > 0 ? TEAK : part);
  const cols = [-1, -0.75, -0.4, -0.04, 0.04, 0.4, 0.75, 1];
  for (let i = 0; i < n; i++) for (let k = 0; k + 1 < cols.length; k++) for (const face of [1, -1]) {
    const a = i / n, b = (i + 1) / n, u = cols[k], v = cols[k + 1];
    put(a, u, face); put(a, v, face); put(b, v, face); put(a, u, face); put(b, v, face); put(b, u, face);
  }
  for (const [u, y] of [[0, 0.10], [-0.45, 0.2], [0.45, 0.2]]) { const p = at(y / long, u, -1); triangle(o, p, [p[0], p[1] + 0.12, p[2]], [p[0], p[1] - 0.01, p[2] - 0.11], DARK); }
}

/// A sun lounger, its head towards -z, with its slats, its mattress and a rolled towel.
function lounger(o, x) {
  for (const u of [-0.29, 0.29]) { brick(o, x + u - 0.025, x + u + 0.025, 0.24, 0.30, -0.45, 1.1, TEAK); for (const z of [-0.35, 0.95]) brick(o, x + u - 0.03, x + u + 0.03, 0, 0.26, z - 0.03, z + 0.03, TEAK); }
  for (let k = 0; k < 9; k++) brick(o, x - 0.31, x + 0.31, 0.30, 0.325, -0.38 + k * 0.165, -0.28 + k * 0.165, TEAK);
  lump(o, x, 0.375, 0.36, 0.30, 0.055, 0.74, WHITE, 5, 14);
  for (let k = 0; k < 3; k++) lump(o, x, 0.47 + k * 0.15, -0.46 - k * 0.12, 0.29, 0.10, 0.085, WHITE, 4, 10);
  rod(o, [[x - 0.2, 0.46, 0.86, 0.06], [x + 0.2, 0.46, 0.86, 0.06]], BRIGHT, 8);
}

const FINE = {
  wall(o) {                                                    // its foot, its body, a moulding and a coping that sheds the rain
    const run = (y0, d0, y1, d1, part) => { for (const s of [1, -1]) { const a = [-0.507, y0, s * d0], b = [0.507, y0, s * d0], c = [0.507, y1, s * d1], d = [-0.507, y1, s * d1]; if (s > 0) quad(o, a, b, c, d, part); else quad(o, b, a, d, c, part); } };
    run(-0.2, 0.2, 0.22, 0.2, SHADE); run(0.22, 0.2, 0.28, 0.15, SHADE);
    run(0.28, 0.14, 1.12, 0.14, WALL);
    run(1.12, 0.14, 1.15, 0.19, STONE); run(1.15, 0.19, 1.2, 0.19, STONE); run(1.2, 0.19, 1.22, 0.24, STONE); run(1.22, 0.24, 1.29, 0.24, STONE); run(1.29, 0.24, 1.38, 0.09, STONE); run(1.38, 0.09, 1.41, 0.0, STONE);
    for (const x of [-0.507, 0.507]) brick(o, x - 0.001, x + 0.001, -0.2, 1.24, -0.15, 0.15, WALL);
  },
  pillar(o) {
    stack(o, 0, 0, [[0.66, -0.2], [0.66, 0.2], [0.58, 0.26], [0.5, 0.32]], SHADE);
    stack(o, 0, 0, [[0.46, 0.3], [0.46, 1.34]], WALL);
    stack(o, 0, 0, [[0.46, 1.34], [0.54, 1.37], [0.54, 1.43], [0.64, 1.46], [0.64, 1.54], [0.5, 1.6], [0.36, 1.66]], STONE);
    flame(o, 0, 1.64, 0, 0.5, STONE);
  },
  gate(o) {                                                    // angkul-angkul: brick jambs in steps, stone bands, a shut door, two thatched tiers
    for (const x of [-0.98, 0.98]) {
      stack(o, x, 0, [[0.86, -0.2], [0.86, 0.22], [0.78, 0.3], [0.72, 0.4]], SHADE, 1.05);
      stack(o, x, 0, [[0.6, 0.38], [0.6, 2.1]], TBRICK, 1.15);
      stack(o, x, 0, [[0.62, 0.95], [0.68, 0.98], [0.68, 1.06], [0.62, 1.09]], STONE, 1.15);
      stack(o, x, 0, [[0.62, 2.1], [0.7, 2.14], [0.7, 2.22], [0.8, 2.28], [0.8, 2.4]], STONE, 1.12);
      brick(o, x - 0.13, x + 0.13, 1.25, 1.85, 0.34, 0.375, GOLD); brick(o, x - 0.09, x + 0.09, 1.3, 1.8, 0.37, 0.39, TBRICK);
      flame(o, x * 1.32, 2.98, 0, 0.36, STONE);
    }
    brick(o, -1.4, 1.4, 2.4, 2.56, -0.4, 0.4, TEAK); brick(o, -1.32, 1.32, 2.56, 2.68, -0.36, 0.36, STONE);
    const roof = (y, w, d, high, w1, d1) => { const r = (a, b, h) => [[-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]], rows = [r(w * 0.94, d * 0.9, y), r(w, d, y + 0.02), r(w * 1.01, d * 1.02, y + 0.14), r((w + w1) / 2 * 0.94, (d + d1) / 2 * 0.86, y + high * 0.55), r(w1, d1, y + high)]; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) quad(o, rows[i][k], rows[i][(k + 1) % 4], rows[i + 1][(k + 1) % 4], rows[i + 1][k], IJUK); quad(o, ...rows[4], IJUK); };
    roof(2.68, 1.78, 0.98, 0.78, 0.95, 0.3); brick(o, -0.8, 0.8, 3.42, 3.56, -0.26, 0.26, STONE); roof(3.56, 1.05, 0.56, 0.6, 0.34, 0.06);
    flame(o, 0, 4.12, 0, 0.5, BRICK);
    brick(o, -0.66, 0.66, -0.1, 0.12, -0.45, 0.45, SHADE); brick(o, -0.8, 0.8, -0.1, 0.05, 0.45, 0.8, SHADE);
  },
  post(o) {                                                    // a metre high, stretched to the height of the porch
    stack(o, 0, 0, [[0.17, 0], [0.17, 0.05], [0.12, 0.08], [0.13, 0.12], [0.13, 0.84], [0.11, 0.86], [0.17, 0.9], [0.14, 0.92], [0.24, 0.97], [0.26, 1]], TEAK);
    stack(o, 0, 0, [[0.134, 0.13], [0.14, 0.135], [0.14, 0.155], [0.134, 0.16]], GOLD); stack(o, 0, 0, [[0.134, 0.8], [0.145, 0.805], [0.145, 0.825], [0.134, 0.83]], GOLD);
  },
  base(o) {
    stack(o, 0, 0, [[0.42, 0], [0.42, 0.06], [0.36, 0.08], [0.36, 0.12], [0.28, 0.16], [0.32, 0.19], [0.32, 0.22], [0.2, 0.26]], STONE);
    stack(o, 0, 0, [[0.2, 0.25], [0.25, 0.28], [0.19, 0.31]], GOLD);
  },
  steps(o) {
    for (const [y, z0, z1] of [[1, -0.02, 0.32], [0.66, 0.3, 0.62], [0.33, 0.6, 0.92]]) { brick(o, -0.8, 0.8, 0, y - 0.1, z0, z1 - 0.03, SHADE); brick(o, -0.84, 0.84, y - 0.1, y, z0, z1, STONE); }
    for (const x of [-0.92, 0.92]) { brick(o, x - 0.11, x + 0.11, 0, 1.08, -0.02, 0.36, STONE); brick(o, x - 0.1, x + 0.1, 0, 0.6, 0.36, 0.86, STONE); }
  },
  door(o) {                                                     // two carved leaves in a deep frame, under a stone crown
    quad(o, [-0.6, 0, 0.02], [0.6, 0, 0.02], [0.6, 2.15, 0.02], [-0.6, 2.15, 0.02], DARK);
    for (const s of [-1, 1]) {
      brick(o, Math.min(s * 0.015, s * 0.57), Math.max(s * 0.015, s * 0.57), 0.02, 2.12, 0.02, 0.065, TEAK);
      for (const [y0, y1] of [[0.14, 0.62], [0.72, 1.36], [1.46, 1.98]]) { brick(o, s * 0.3 - 0.19, s * 0.3 + 0.19, y0, y1, 0.06, 0.08, GOLD); brick(o, s * 0.3 - 0.155, s * 0.3 + 0.155, y0 + 0.035, y1 - 0.035, 0.07, 0.095, BRICK); lump(o, s * 0.3, (y0 + y1) / 2, 0.095, 0.085, 0.13, 0.025, GOLD, 4, 8); }
      brick(o, s * 0.7 - 0.1, s * 0.7 + 0.1, 0, 2.2, -0.01, 0.17, TEAK); brick(o, s * 0.7 - 0.05, s * 0.7 + 0.05, 0.1, 2.1, 0.16, 0.19, GOLD);
      brick(o, s * 0.86 - 0.08, s * 0.86 + 0.08, 0, 2.25, -0.01, 0.12, STONE);
      lump(o, s * 0.06, 1.08, 0.085, 0.022, 0.022, 0.03, GOLD, 4, 8);
    }
    brick(o, -0.98, 0.98, 2.2, 2.3, -0.01, 0.2, TEAK); brick(o, -1.02, 1.02, 2.3, 2.38, -0.01, 0.24, GOLD);
    for (const [w, y] of [[0.8, 2.38], [0.56, 2.5], [0.32, 2.62]]) brick(o, -w, w, y, y + 0.12, -0.01, 0.16, STONE);
    flame(o, 0, 2.74, 0.06, 0.2, STONE);
  },
  finial(o) { stack(o, 0, 0, [[0.5, -0.06], [0.5, 0.04], [0.36, 0.08], [0.42, 0.14]], BRICK); flame(o, 0, 0.12, 0, 0.52, BRICK); },
  corner(o) { flame(o, 0, 0, 0, 0.3, BRICK); for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) triangle(o, [x * 0.1 - z * 0.05, 0.03, z * 0.1 - x * 0.05], [x * 0.1 + z * 0.05, 0.03, z * 0.1 + x * 0.05], [x * 0.27, 0.2, z * 0.27], BRICK); },
  shrine(o) {                                                   // a house shrine: mouldings, a niche with its little doors, a cloth, thatch
    stack(o, 0, 0, [[0.98, -0.2], [0.98, 0.1], [0.86, 0.15], [0.72, 0.2], [0.72, 0.62], [0.82, 0.68], [0.82, 0.74], [0.96, 0.8], [1.02, 0.86], [1.02, 0.96], [0.8, 1.0]], STONE);
    stack(o, 0, 0, [[0.735, 0.28], [0.745, 0.3], [0.745, 0.54], [0.735, 0.56]], TBRICK);
    stack(o, 0, 0, [[0.6, 1.0], [0.6, 1.5], [0.7, 1.54], [0.7, 1.6]], TTEAK);
    brick(o, -0.16, 0.16, 1.06, 1.46, 0.3, 0.325, GOLD); brick(o, -0.12, -0.01, 1.09, 1.43, 0.32, 0.335, BRICK); brick(o, 0.01, 0.12, 1.09, 1.43, 0.32, 0.335, BRICK);
    for (const [x, z] of [[-0.42, 0.42], [0.42, 0.42], [-0.42, -0.42], [0.42, -0.42]]) rod(o, [[x, 0.96, z, 0.03], [x * 0.94, 1.62, z * 0.94, 0.026]], TEAK, 6);
    thatch(o, 0, 0, 1.24, 1.58, 0.66, 0.16); flame(o, 0, 2.22, 0, 0.26, GOLD);
    lump(o, -0.24, 1.0, 0.38, 0.09, 0.03, 0.09, BAMBOO, 3, 8); lump(o, 0.2, 1.0, 0.4, 0.09, 0.03, 0.09, BAMBOO, 3, 8); lump(o, -0.24, 1.03, 0.38, 0.05, 0.025, 0.05, 4, 3, 7); lump(o, 0.2, 1.03, 0.4, 0.05, 0.025, 0.05, WHITE, 3, 7);
  },
  altar(o) {
    stack(o, 0, 0, [[0.96, 0], [0.96, 0.1], [0.82, 0.15], [0.72, 0.2], [0.72, 0.42], [0.84, 0.48], [0.92, 0.56]], ALTAR);
    stack(o, 0, 0, [[0.56, 0.56], [0.52, 0.62], [0.52, 1.1], [0.66, 1.18], [0.7, 1.26]], ALTAR_TOP);
    for (const [x, z] of [[-0.26, -0.26], [0.26, -0.26], [0.26, 0.26], [-0.26, 0.26]]) rod(o, [[x, 1.26, z, 0.022], [x, 1.78, z, 0.02]], TEAK, 6);
    stack(o, 0, 0, [[0.32, 1.26], [0.32, 1.46], [0.36, 1.5]], GOLD);
    thatch(o, 0, 0, 0.94, 1.72, 0.42, 0.34); thatch(o, 0, 0, 0.6, 2.12, 0.34, 0.12); flame(o, 0, 2.44, 0, 0.2, GOLD);
    brick(o, -0.11, 0.11, 0, 0.03, 0.51, 0.73, BAMBOO); lump(o, 0, 0.05, 0.62, 0.07, 0.03, 0.07, 4, 3, 7);
  },
  parasol(o) {                                                  // tedung: ribs, a double canopy and its fringe
    rod(o, [[0, 0, 0, 0.026], [0, 2.4, 0, 0.022]], BAMBOO, 7);
    for (const [y, r, h] of [[1.78, 0.62, 0.34], [2.12, 0.38, 0.26]]) { turned(o, 0, 0, [[r, y - 0.14], [r * 1.01, y], [r * 0.72, y + h * 0.45], [r * 0.34, y + h * 0.8], [0.02, y + h]], BRIGHT, 16); turned(o, 0, 0, [[r * 1.015, y - 0.17], [r * 1.02, y - 0.11]], GOLD, 16); }
    turned(o, 0, 0, [[0.03, 2.36], [0.05, 2.42], [0.02, 2.56]], GOLD, 8);
  },
  shade(o) {                                                    // a beach umbrella in eight gores with its valance, over two loungers
    rod(o, [[0, 0, 0, 0.034], [0, 2.52, 0, 0.026]], WHITE, 8);
    const at = (k, r, y) => { const a = k / 24 * TAU, dip = Math.cos(a * 8) * 0.02 * r; return [Math.cos(a) * r, y + dip, Math.sin(a) * r]; };
    for (let k = 0; k < 24; k++) {
      const part = Math.floor(k / 3) % 2 ? WHITE : BRIGHT, rows = [[1.42, 1.98], [1.0, 2.24], [0.5, 2.43], [0.03, 2.52]];
      for (let i = 0; i < 3; i++) quad(o, at(k, ...rows[i]), at(k + 1, ...rows[i]), at(k + 1, ...rows[i + 1]), at(k, ...rows[i + 1]), part);
      const a = at(k, 1.42, 1.98), b = at(k + 1, 1.42, 1.98); quad(o, [a[0], a[1] - (k % 3 === 1 ? 0.17 : 0.13), a[2]], [b[0], b[1] - (k % 3 === 0 || k % 3 === 1 ? 0.17 : 0.13), b[2]], b, a, part);
    }
    for (let k = 0; k < 8; k++) { const e = at(k * 3, 0.95, 2.22); rod(o, [[0, 2.05, 0, 0.008], [e[0], e[1], e[2], 0.007]], DARK, 4); }
    for (const x of [-0.85, 0.85]) lounger(o, x);
    brick(o, -0.2, 0.2, 0.34, 0.37, -0.2, 0.2, TEAK); rod(o, [[0.08, 0.37, 0.05, 0.035], [0.08, 0.5, 0.05, 0.04]], GOLD, 8);
  },
  loungers(o) { for (const x of [-0.85, 0.85]) lounger(o, x); },
  boards(o) {
    for (const x of [-1.2, 1.2]) { rod(o, [[x, 0, 0.12, 0.045], [x, 1.25, 0, 0.04]], BAMBOO, 8); rod(o, [[x, 0, -0.42, 0.04], [x, 1.2, 0, 0.038]], BAMBOO, 8); }
    rod(o, [[-1.38, 1.16, 0, 0.045], [1.38, 1.16, 0, 0.045]], BAMBOO, 8); rod(o, [[-1.3, 0.3, 0.09, 0.035], [1.3, 0.3, 0.09, 0.035]], BAMBOO, 8);
    [[BRIGHT, 1.95, 0.52, 0.7], [WHITE, 2.2, 0.55, 0.5], [GOLD, 1.8, 0.5, 0.75], [WHITE, 2.7, 0.57, 0.6], [BRIGHT, 2.05, 0.53, 0.55]].forEach(([part, long, wide, tail], k) => board(o, -0.92 + k * 0.46, 0.34 + (k % 2) * 0.05, long, wide * 0.86, 0.34, part, tail));
  },
  warung(o) {                                                   // a street stall: counter, jars, fruit, a shelf, an awning with a slack hem
    brick(o, -1.3, 1.3, 0, 2.3, -0.56, -0.5, WALL);
    for (let k = 0; k < 9; k++) brick(o, -1.14 + k * 0.255, -0.9 + k * 0.255, 0.06, 0.86, 0.47, 0.5, TEAK);
    brick(o, -1.15, 1.15, 0, 0.86, -0.02, 0.47, TEAK); brick(o, -1.24, 1.24, 0.88, 0.95, -0.1, 0.6, TEAK);
    for (const x of [-1.28, 1.28]) rod(o, [[x, 0, 0.78, 0.045], [x, 2.2, 0.78, 0.04]], BAMBOO, 8);
    rod(o, [[-1.5, 2.16, 0.86, 0.035], [1.5, 2.16, 0.86, 0.035]], BAMBOO, 8);
    for (let k = 0; k < 12; k++) {
      const x = -1.56 + k * 0.26, part = k % 2 ? WHITE : BRIGHT, sag = z => 2.55 - (z + 0.65) * 0.235 - Math.sin((z + 0.65) / 1.65 * Math.PI) * 0.06;
      for (let i = 0; i < 4; i++) { const z = -0.65 + i * 0.4125, w = z + 0.4125; quad(o, [x, sag(w), w], [x + 0.26, sag(w), w], [x + 0.26, sag(z), z], [x, sag(z), z], part); }
      triangle(o, [x, 2.16, 1.0], [x + 0.13, 1.97, 1.02], [x + 0.26, 2.16, 1.0], part);
    }
    for (const y of [1.3, 1.68]) { brick(o, -1.2, 1.2, y, y + 0.03, -0.5, -0.26, TEAK); for (let k = 0; k < 9; k++) turned(o, -1.08 + k * 0.27, -0.38, [[0.06, y + 0.03], [0.065, y + 0.15], [0.035, y + 0.2], [0.035, y + 0.24 + (k % 3) * 0.03]], [GOLD, BRICK, WHITE, SHADE, BRIGHT][(k * 7 + (y > 1.5 ? 2 : 0)) % 5], 8); }
    for (let k = 0; k < 4; k++) { const x = -0.95 + k * 0.4; turned(o, x, 0.2, [[0.1, 0.95], [0.17, 1.03], [0.18, 1.05]], BAMBOO, 10); for (let i = 0; i < 7; i++) { const a = i * 0.898; lump(o, x + Math.cos(a) * (i ? 0.09 : 0), 1.08 + (i ? 0 : 0.05), 0.2 + Math.sin(a) * (i ? 0.09 : 0), 0.05, 0.05, 0.05, [GOLD, BRICK, 4, 1][k], 4, 7); } }
    turned(o, 0.85, 0.2, [[0.11, 0.95], [0.12, 1.2], [0.07, 1.25], [0.07, 1.27]], WHITE, 12); turned(o, 0.85, 0.2, [[0.08, 1.27], [0.0, 1.3]], BRIGHT, 12);
  },
  duck(o) {
    lump(o, 0, 0.2, 0, 0.21, 0.13, 0.13, WHITE, 6, 12); lump(o, -0.2, 0.26, 0, 0.09, 0.05, 0.06, WHITE, 4, 8);
    rod(o, [[0.13, 0.24, 0, 0.055], [0.18, 0.38, 0, 0.038], [0.2, 0.46, 0, 0.04]], WHITE, 8); lump(o, 0.22, 0.48, 0, 0.062, 0.05, 0.048, WHITE, 5, 9); lump(o, 0.3, 0.465, 0, 0.05, 0.014, 0.028, GOLD, 4, 8);
    for (const z of [-0.05, 0.05]) { rod(o, [[0, 0.09, z, 0.012], [0.01, 0, z, 0.012]], GOLD, 5); triangle(o, [-0.02, 0.008, z], [0.09, 0.008, z - 0.04], [0.09, 0.008, z + 0.04], GOLD); }
  },
  vendor(o) {                                                   // a cart on two wheels: glass case, pans, umbrella
    brick(o, -0.9, 0.9, 0.42, 0.95, -0.42, 0.42, WHITE); brick(o, -0.96, 0.96, 0.95, 1.0, -0.48, 0.48, TEAK); brick(o, -0.88, 0.88, 0.5, 0.88, 0.42, 0.44, BRIGHT);
    for (const [x, z] of [[-0.8, -0.38], [0.1, -0.38], [0.1, 0.38], [-0.8, 0.38]]) brick(o, x - 0.015, x + 0.015, 1.0, 1.42, z - 0.015, z + 0.015, SHADE);
    brick(o, -0.84, 0.14, 1.42, 1.46, -0.42, 0.42, WHITE); brick(o, -0.8, 0.1, 1.2, 1.215, -0.36, 0.36, SHADE);
    for (let k = 0; k < 6; k++) { lump(o, -0.68 + (k % 3) * 0.32, 1.06, -0.18 + Math.floor(k / 3) * 0.36, 0.11, 0.06, 0.11, [GOLD, BRICK, WHITE][k % 3], 4, 9); lump(o, -0.68 + (k % 3) * 0.32, 1.25, -0.16 + Math.floor(k / 3) * 0.32, 0.09, 0.04, 0.09, [BRICK, GOLD, 1][k % 3], 4, 9); }
    turned(o, 0.55, 0, [[0.14, 1.0], [0.24, 1.1], [0.25, 1.12]], SHADE, 14); turned(o, 0.55, 0, [[0.23, 1.09], [0.0, 1.1]], GOLD, 14);
    for (const x of [-0.6, 0.6]) for (const s of [-1, 1]) { const n = 16, at = (k, r) => [x + Math.cos(k / n * TAU) * r, 0.3 + Math.sin(k / n * TAU) * r, s * 0.47]; for (let k = 0; k < n; k++) quad(o, at(k, 0.3), at(k + 1, 0.3), at(k + 1, 0.24), at(k, 0.24), DARK); for (let k = 0; k < 4; k++) { const a = at(k * 2, 0.25), b = at(k * 2 + 8, 0.25); rod(o, [[...a, 0.01], [...b, 0.01]], SHADE, 4); } }
    rod(o, [[0, 1.0, 0, 0.018], [0, 2.5, 0, 0.018]], SHADE, 6);
    for (let k = 0; k < 16; k++) { const at = (j, r, y) => [Math.cos(j / 16 * TAU) * r, y, Math.sin(j / 16 * TAU) * r], part = Math.floor(k / 2) % 2 ? WHITE : BRIGHT; for (const [r0, y0, r1, y1] of [[1.26, 2.02, 1.25, 2.15], [1.25, 2.15, 0.75, 2.42], [0.75, 2.42, 0.02, 2.56]]) quad(o, at(k, r0, y0), at(k + 1, r0, y0), at(k + 1, r1, y1), at(k, r1, y1), part); }
  },
  temple23(o) { temple(o, [3, 1]); }, temple25(o) { temple(o, [5, 2]); }, temple33(o) { temple(o, [3, 1, 2]); }, temple35(o) { temple(o, [5, 2, 1]); },
};

/// The family temple of island.js, its walls moulded, its towers thatched in curved tiers.
function temple(o, towers) {
  const wall = (x0, x1, z0, z1) => {
    brick(o, x0 - 0.05, x1 + 0.05, -0.2, 0.2, z0 - 0.05, z1 + 0.05, SLAB); brick(o, x0, x1, 0.2, 1.08, z0, z1, TBRICK);
    brick(o, x0 - 0.05, x1 + 0.05, 1.08, 1.16, z0 - 0.05, z1 + 0.05, SLAB); brick(o, x0 - 0.1, x1 + 0.1, 1.16, 1.26, z0 - 0.1, z1 + 0.1, SLAB); brick(o, x0 - 0.02, x1 + 0.02, 1.26, 1.34, z0 - 0.02, z1 + 0.02, SLAB);
  };
  wall(-2.6, 2.6, -2.6, -2.3); wall(-2.6, -2.3, -2.3, 2.3); wall(2.3, 2.6, -2.3, 2.3); wall(-2.6, -1.0, 2.3, 2.6); wall(1.0, 2.6, 2.3, 2.6);
  for (const [x, z] of [[-2.45, -2.45], [2.45, -2.45], [-2.45, 2.45], [2.45, 2.45]]) { stack(o, x, z, [[0.52, -0.2], [0.52, 1.3], [0.62, 1.36], [0.62, 1.44], [0.42, 1.5]], SLAB); flame(o, x, 1.48, z, 0.42, SLAB); }
  for (const s of [-1, 1]) {                                     // the split gate: one tower cut in two, stepped on the outside only
    for (let k = 0; k < 6; k++) { const inner = 0.42, wide = 0.66 - k * 0.1, y = k ? 0.5 + k * 0.42 : -0.2, top = 0.5 + (k + 1) * 0.42; brick(o, Math.min(s * inner, s * (inner + wide)), Math.max(s * inner, s * (inner + wide)), y, top - 0.08, 2.45 - 0.32 + k * 0.03, 2.45 + 0.32 - k * 0.03, k % 2 ? SLAB : TBRICK); brick(o, Math.min(s * inner, s * (inner + wide + 0.06)), Math.max(s * inner, s * (inner + wide + 0.06)), top - 0.08, top, 2.45 - 0.36 + k * 0.03, 2.45 + 0.36 - k * 0.03, SLAB); }
    flame(o, s * 0.52, 3.0, 2.45, 0.2, SLAB);
  }
  towers.forEach((tiers, i) => {
    const [x, z] = [[-1.3, -1.3], [1.25, -1.35], [-1.35, 0.9]][i];
    stack(o, x, z, [[1.3, -0.2], [1.3, 0.08], [1.16, 0.14], [1.0, 0.22], [1.0, 0.62], [1.12, 0.7], [1.2, 0.8], [1.2, 0.92], [0.94, 0.98]], SLAB);
    stack(o, x, z, [[1.01, 0.28], [1.02, 0.3], [1.02, 0.56], [1.01, 0.58]], TBRICK);
    stack(o, x, z, [[0.64, 0.98], [0.64, 1.6]], TTEAK); brick(o, x - 0.17, x + 0.17, 1.04, 1.5, z + 0.32, z + 0.345, GOLD);
    for (const [a, b] of [[-0.42, 0.42], [0.42, 0.42], [0.42, -0.42], [-0.42, -0.42]]) rod(o, [[x + a, 0.96, z + b, 0.035], [x + a, 1.64, z + b, 0.03]], TTEAK, 6);
    let y = 1.6;
    for (let t = 0; t < tiers; t++) { const side = (i ? 1.7 : 2.3) - t * 0.24; thatch(o, x, z, side, y, 0.56, side * 0.3, RIDGE); if (t < tiers - 1) stack(o, x, z, [[side * 0.3, y + 0.52], [side * 0.3, y + 0.64]], TTEAK); y += 0.62; }
    flame(o, x, y - 0.1, z, 0.34, GOLD);
  });
}

/// One leaf of that gate, on its hinge at x = 0, its free edge at x = 0.68: carved panels in a frame, a boss of bronze and its ring, the same on both faces.
export function gateLeaf(o = []) {
  brick(o, 0.004, 0.677, 0.03, 2.36, -0.022, 0.022, TEAK);
  for (const k of [-1, 1]) {
    const flat = (x0, x1, y0, y1, z0, z1, part) => brick(o, x0, x1, y0, y1, Math.min(k * z0, k * z1), Math.max(k * z0, k * z1), part);
    for (const [y0, y1, crown] of [[0.12, 0.6, 0], [0.7, 1.12, 1], [1.44, 2.24, 2]]) {
      flat(0.085, 0.595, y0, y1, 0.02, 0.03, GOLD); flat(0.098, 0.582, y0 + 0.013, y1 - 0.013, 0.028, 0.036, TEAK); flat(0.13, 0.55, y0 + 0.045, y1 - 0.045, 0.034, 0.038, BRICK);
      const cy = (y0 + y1) / 2, r = Math.min(0.19, (y1 - y0) * 0.42);                    // a lotus: eight petals round a boss, its leaves in the corners
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, dx = Math.sin(a), dy = Math.cos(a), p = (u, v, z) => [0.34 + dx * u + dy * v, cy + dy * u - dx * v, k * z], tip = p(r, 0, 0.039), top = p(r * 0.58, 0, 0.058), in_ = p(r * 0.18, 0, 0.044); for (const e of [-1, 1]) { const w = p(r * 0.6, e * r * 0.3, 0.039), turn = e * k > 0; triangle(o, ...(turn ? [in_, w, top] : [w, in_, top]), TEAK); triangle(o, ...(turn ? [w, tip, top] : [tip, w, top]), TEAK); } }
      lump(o, 0.34, cy, k * 0.045, r * 0.2, r * 0.2, 0.02, GOLD, 4, 8);
      if (crown) for (const [x, y] of [[0.16, y0 + 0.075], [0.52, y0 + 0.075], [0.16, y1 - 0.075], [0.52, y1 - 0.075]]) lump(o, x, y, k * 0.038, 0.022, 0.022, 0.012, TEAK, 4, 6);
    }
    flat(0.05, 0.63, 1.2, 1.36, 0.02, 0.03, GOLD); lump(o, 0.52, 1.28, k * 0.034, 0.04, 0.04, 0.026, GOLD, 5, 9);
    rod(o, Array.from({ length: 13 }, (_, i) => { const a = i / 12 * TAU; return [0.52 + Math.sin(a) * 0.05, 1.225 + Math.cos(a) * 0.05, k * 0.058, 0.006]; }), GOLD, 5);
  }
  return o;
}

const cellOf = (i, j) => i * 1048576 + j;
export const NEAR = 48;                    // metres; past it the thing is under ten pixels a hand

let made = null;
/// Every finer shape by name: position, normal, part.
export function fineShapes() {
  return made ||= Object.fromEntries(Object.entries(FINE).map(([name, build]) => { const out = []; build(out); return [name, new Float32Array(out)]; }));
}

/// Draws them round the visitor. `lists`: the district's small things by name, seven numbers each (bali.js: `put`).
export class Refined {
  /// `wares`: what lies about in the streets (disorder.js), drawn from here alone: it has no plainer shape further off.
  constructor(renderer, lists, wares = {}, reach = renderer.tier?.name === 'mobile' ? 34 : NEAR) {
    this.renderer = renderer;
    const far = renderer.tier?.name === 'mobile' ? 0.8 : 1;
    this.at = new Float32Array([0, 0, 0]);
    this.reach = reach;
    this.things = new Map();
    const gl = renderer.gl;
    for (const [name, shape, loose] of [...Object.entries(fineShapes()), ['scooter', null], ...Object.entries(wareShapes()).map(([n, s]) => [n, s, true])]) {       // the scooters are for rides.js to draw
      const list = (loose ? wares : lists)?.[name];
      if (!list?.length) continue;
      const cells = new Map();
      for (let i = 0; i < list.length; i += 7) { const key = cellOf(Math.floor(list[i] / 40), Math.floor(list[i + 2] / 40)); (cells.get(key) || cells.set(key, []).get(key)).push(i); }
      if (!shape) { this.things.set(name, { list, cells, near: [] }); continue; }
      const vao = gl.createVertexArray(); renderer.scene.arrays.push(vao);
      gl.bindVertexArray(vao);
      renderer.shape({ buffer: renderer.buffer(gl.ARRAY_BUFFER, shape) });
      const places = renderer.buffer(gl.ARRAY_BUFFER, new Float32Array(7), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 28, 0); gl.vertexAttribDivisor(3, 1);
      gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 3, gl.FLOAT, false, 28, 16); gl.vertexAttribDivisor(4, 1);
      gl.bindVertexArray(null);
      this.things.set(name, { list, cells, vao, places, corners: shape.length / 7, leaf: name === 'gate' ? this.leaf() : null, near: [], count: 0, reach: loose ? (SEEN[name] || REACH) * far : 0 });
    }
    renderer.refined = this;
  }

  /// The leaf of a gate, which turns by itself (doors.js: `swing(i)`, how far that one is open).
  leaf() {
    const { renderer } = this, { gl } = renderer, shape = new Float32Array(gateLeaf()), vao = gl.createVertexArray(); renderer.scene.arrays.push(vao); gl.bindVertexArray(vao);
    renderer.shape({ buffer: renderer.buffer(gl.ARRAY_BUFFER, shape) }); const places = renderer.buffer(gl.ARRAY_BUFFER, new Float32Array(7), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 28, 0); gl.vertexAttribDivisor(3, 1); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 3, gl.FLOAT, false, 28, 16); gl.vertexAttribDivisor(4, 1);
    return { vao, places, corners: shape.length / 7 };
  }

  has(name) { return this.things.has(name) && (name !== 'scooter' || !!this.renderer.rides?.ready); }

  follow(x, z) {
    if (this.at[2] && Math.hypot(x - this.at[0], z - this.at[1]) < 4) return;
    this.at.set([x, z, this.reach]);
    for (const t of this.things.values()) {
      const r = t.reach ? t.reach + 4 : this.reach;
      t.near = [];
      for (let i = Math.floor((x - r) / 40); i <= Math.floor((x + r) / 40); i++) for (let j = Math.floor((z - r) / 40); j <= Math.floor((z + r) / 40); j++)
        for (const k of t.cells.get(cellOf(i, j)) || []) if (Math.hypot(t.list[k] - x, t.list[k + 2] - z) < r) t.near.push(k);
    }
  }

  /// The two leaves of the gate at `k`, on their hinges.
  hang(out, list, k) {
    const [x, y, z, long, angle, tall, paint] = list.subarray ? list.subarray(k, k + 7) : list.slice(k, k + 7), a = this.swing?.(k) || 0;
    for (const s of [-1, 1]) out.push(x + s * 0.68 * long * Math.cos(angle), y, z - s * 0.68 * long * Math.sin(angle), long, s < 0 ? angle - a : angle - Math.PI + a, tall, paint);
  }

  /// With the tree program in use. Without `stats` it draws the shadows of the wares: nothing else here casts its own.
  draw(program, planes, stats, eye = null) {
    const gl = this.renderer.gl;
    gl.uniform1i(program.at('uProps'), 2);
    gl.uniform3f(program.at('uLodAt'), 0, 0, 0);
    for (const [name, t] of this.things) {                    // `away`: { name, x, z } of the one put away for now
      if (!t.near.length || !t.vao || (!stats && !t.reach)) continue;
      const data = [], leaves = t.leaf ? [] : null;
      for (const k of t.near) {
        const x = t.list[k], y = t.list[k + 1] + 1.5, z = t.list[k + 2], r = 4 + t.list[k + 3] * 0.6; if (this.away && this.away.name === name && Math.hypot(x - this.away.x, z - this.away.z) < 0.6) continue;
        if (t.reach && eye) {                                 // it comes up out of nothing over its last few metres, rather than all at once
          const up = Math.min(1, (t.reach - Math.hypot(x - eye[0], z - eye[2])) / (t.reach * 0.14));
          if (up > 0 && (!planes || planes.every(q => q[0] * x + q[1] * y + q[2] * z + q[3] > -r * 1.4 * Math.hypot(q[0], q[1], q[2])))) for (let c = 0; c < 7; c++) data.push(c === 5 || c === 3 && up < 1 ? t.list[k + c] * up : t.list[k + c]);
        } else if (!planes || planes.every(q => q[0] * x + q[1] * y + q[2] * z + q[3] > -r * 1.4 * Math.hypot(q[0], q[1], q[2]))) { for (let c = 0; c < 7; c++) data.push(t.list[k + c]); if (leaves) this.hang(leaves, t.list, k); }
      }
      if (!data.length) continue;
      gl.bindVertexArray(t.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, t.places);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, t.corners, data.length / 7);
      if (stats) { stats.draws++; stats.tris += t.corners / 3 * data.length / 7; }
      if (leaves) { gl.bindVertexArray(t.leaf.vao); gl.bindBuffer(gl.ARRAY_BUFFER, t.leaf.places); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(leaves), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLES, 0, t.leaf.corners, leaves.length / 7); if (stats) { stats.draws++; stats.tris += t.leaf.corners / 3 * leaves.length / 7; } }
    }
    gl.bindVertexArray(null);
    gl.uniform1i(program.at('uProps'), 0);
  }
}
