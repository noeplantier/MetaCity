// The dogs of Bali, for the Island Story: their body. Nothing is loaded: it is modelled here, as one skin over the masses a
// dog is made of (deep narrow chest, tucked belly, shoulder, thigh, the hock behind), each a rounded cone, melted into the
// next and turned into triangles where the sum of them is zero. How a point of the skin follows the bones comes from the
// masses it lies on. Moving it is dogmotion.js, its coat and its drawing are kennel.js.
// The figure stands on y = 0 and looks along +z, metres; +x is its left. This file is also the worker that does the work.

/// The bones, in the order of the matrices.
export const BONE = { pelvis: 0, chest: 1, neck: 2, head: 3, jaw: 4, tongue: 5, leg: [6, 9, 12, 15], tail: [18, 19, 20, 21, 22], ear: [23, 24], paw: [25, 26, 27, 28] };
export const BONES = 29;
/// Where they turn, standing. Legs: left front, right front, left hind, right hind; each one's shoulder or hip, elbow or
/// stifle, wrist or hock, and the ball of its paw.
export const REST = {
  pelvis: [0, 0.44, -0.19], chest: [0, 0.44, -0.03], neck: [0, 0.462, 0.18], head: [0, 0.622, 0.322], jaw: [0, 0.620, 0.385], tongue: [0, 0.612, 0.42],
  tail: [0, 1, 2, 3, 4].map(i => [0, 0.468 + i * 0.029, -0.262 - i * 0.0505]), tip: [0, 0.613, -0.5145], ear: [0.034, 0.692, 0.338],
  front: [[0.058, 0.445, 0.138], [0.075, 0.280, 0.112], [0.070, 0.113, 0.128], [0.070, 0.022, 0.160]],
  hind: [[0.054, 0.415, -0.205], [0.080, 0.285, -0.142], [0.068, 0.146, -0.268], [0.068, 0.022, -0.226]],
};
export const COAT = 0, EYE = 1, TONGUE = 2, EAR = 3, COLLAR = 4, JAW = 5;
/// The builds one meets: the lean dog of the streets, the thick-coated one from the hills of Kintamani, and a pup.
export const BUILDS = {
  kampung: { girth: 1, ruff: 0, fur: 0.62, muzzle: 1, skull: 1 },
  gunung: { girth: 1.06, ruff: 0.020, fur: 1.55, muzzle: 0.94, skull: 1.05 },
  anak: { girth: 1.12, ruff: 0.006, fur: 1.2, muzzle: 0.72, skull: 1.22 },
};

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, v) => { const f = clamp((v - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); };

/// The masses: from a to b, their radii there; `k`: how softly it melts into the rest; `flat`: how wide against how deep;
/// `on(t)`: the bones it hangs on, t of the way along. `pair`: one on each side. `cut`: taken away instead.
function masses({ girth: g, ruff, muzzle: m, skull: s }) {
  const list = [], add = (a, b, ra, rb, k, on, more = {}) => list.push({ a, b, ra, rb, k, on: typeof on === 'function' ? on : () => on, flat: 1, ...more });
  const P = 'pelvis', C = 'chest', N = 'neck', H = 'head', both = (p, q, from = 0.2, to = 0.8) => t => { const f = ease(from, to, t); return [[p, 1 - f], [q, f]]; };
  // the trunk: ribs, loin, croup, the withers, the breast
  add([0, 0.408, 0.150], [0, 0.414, 0.020], 0.106 * g, 0.110 * g, 0.03, [[C, 1]], { flat: 0.74 });
  add([0, 0.414, 0.020], [0, 0.443, -0.125], 0.108 * g, 0.068 * g, 0.03, both(C, P, 0, 1), { flat: 0.78 });
  add([0, 0.443, -0.125], [0, 0.428, -0.228], 0.068 * g, 0.064 * g, 0.03, [[P, 1]], { flat: 0.92 });
  add([0, 0.487, 0.125], [0, 0.478, 0.030], 0.036, 0.030, 0.05, [[C, 1]]);
  add([0, 0.395, 0.205], [0, 0.360, 0.185], 0.046 * g, 0.042 * g, 0.05, [[C, 1]]);
  // the neck, thick at the shoulders, and the ruff of a hill dog
  add([0, 0.448, 0.165], [0, 0.602, 0.308], 0.080 * g + ruff, 0.050 + ruff * 0.7, 0.05, t => (t < 0.4 ? both(C, N, 0, 0.4)(t) : both(N, H, 0.72, 1)(t)), { flat: 0.82 });
  // the head: skull, cheeks, brow, the stop, a wedge of a muzzle
  add([0, 0.656, 0.330], [0, 0.655, 0.368], 0.050 * s, 0.047 * s, 0.03, [[H, 1]], { flat: 1.1 });
  add([0.031 * s, 0.634, 0.352], [0.026 * s, 0.630, 0.392], 0.030 * s, 0.022 * s, 0.03, [[H, 1]], { pair: true });
  add([0, 0.646, 0.392], [0, 0.6345, 0.392 + 0.086 * m], 0.0285, 0.0190, 0.026, [[H, 1]], { flat: 0.96 });
  add([0.0105, 0.624, 0.412], [0.0085, 0.622, 0.392 + 0.080 * m], 0.0165, 0.0125, 0.012, [[H, 1]], { pair: true });       // the lips
  add([0.0215, 0.674, 0.388], [0.012, 0.672, 0.396], 0.0105, 0.0095, 0.02, [[H, 1]], { pair: true });
  add([0, 0.6405, 0.390 + 0.100 * m], [0, 0.6385, 0.394 + 0.104 * m], 0.0112, 0.0095, 0.007, [[H, 1]], { flat: 1.15 });          // the nose
  add([0.0278, 0.6565, 0.4035], [0.0308, 0.6565, 0.4100], 0.0080, 0.0080, 0.007, [[H, 1]], { pair: true, cut: true });
  // a front leg: the blade that slides on the ribs, the arm, the elbow behind, the forearm, the wrist, the paw and its toes
  const F = ['f0', 'f1', 'f2', 'fp'];
  add([0.054, 0.468, 0.115], [0.066, 0.362, 0.190], 0.036, 0.042, 0.045, both(C, F[0], 0, 1), { pair: true, flat: 0.62 });
  add([0.066, 0.360, 0.186], [0.074, 0.288, 0.120], 0.043, 0.031, 0.03, [[F[0], 1]], { pair: true, flat: 0.75 });
  add([0.075, 0.292, 0.104], [0.075, 0.270, 0.104], 0.021, 0.018, 0.02, both(F[0], F[1], 0, 1), { pair: true });
  add([0.075, 0.285, 0.118], [0.0705, 0.128, 0.1285], 0.0265, 0.0140, 0.02, both(F[0], F[1], -0.1, 0.16), { pair: true });
  add([0.0705, 0.121, 0.1290], [0.0700, 0.102, 0.1315], 0.0158, 0.0148, 0.012, both(F[1], F[2], 0, 1), { pair: true });
  add([0.0700, 0.102, 0.1310], [0.0700, 0.036, 0.1520], 0.0138, 0.0150, 0.012, both(F[2], F[3], 0.45, 1), { pair: true });
  add([0.0700, 0.025, 0.1560], [0.0700, 0.0195, 0.1740], 0.0205, 0.0180, 0.012, [[F[3], 1]], { pair: true, flat: 1.12 });
  for (const [x, z] of [[0.0525, 0.183], [0.0640, 0.1915], [0.0760, 0.1915], [0.0875, 0.183]]) add([x, 0.0165, z - 0.010], [x, 0.0115, z + 0.004], 0.0088, 0.0080, 0.004, [[F[3], 1]], { pair: true });
  // a hind leg: the thigh, broad from the side, the stifle in front, the shank, the point of the hock behind, the paw
  const B = ['h0', 'h1', 'h2', 'hp'];
  add([0.044, 0.418, -0.200], [0.076, 0.300, -0.158], 0.070, 0.046, 0.045, both(P, B[0], -0.3, 0.55), { pair: true, flat: 0.6 });
  add([0.046, 0.405, -0.250], [0.071, 0.240, -0.212], 0.044, 0.021, 0.04, both(P, B[0], -0.2, 0.5), { pair: true, flat: 0.72 });
  add([0.079, 0.292, -0.146], [0.079, 0.272, -0.152], 0.0345, 0.0320, 0.03, both(B[0], B[1], 0, 1), { pair: true, flat: 0.8 });
  add([0.078, 0.272, -0.160], [0.068, 0.158, -0.256], 0.0310, 0.0150, 0.022, [[B[1], 1]], { pair: true, flat: 0.86 });
  add([0.068, 0.160, -0.281], [0.068, 0.141, -0.270], 0.0098, 0.0150, 0.016, both(B[1], B[2], 0, 1), { pair: true });
  add([0.068, 0.140, -0.2665], [0.068, 0.036, -0.2360], 0.0142, 0.0140, 0.012, both(B[2], B[3], 0.5, 1), { pair: true });
  add([0.068, 0.0235, -0.2310], [0.068, 0.0185, -0.2140], 0.0190, 0.0170, 0.012, [[B[3], 1]], { pair: true, flat: 1.1 });
  for (const [x, z] of [[0.0515, -0.206], [0.0625, -0.198], [0.0737, -0.198], [0.0845, -0.206]]) add([x, 0.0160, z - 0.010], [x, 0.0112, z + 0.004], 0.0084, 0.0077, 0.004, [[B[3], 1]], { pair: true });
  // the tail, laid out straight: the bones curl it
  const joints = [...REST.tail, REST.tip], thick = [0.027, 0.0225, 0.0225, 0.0215, 0.018, 0.0065].map((v, i) => v + (i && i < 5 ? ruff * 0.5 : 0)), T = i => 't' + i;
  add([0, 0.452, -0.235], joints[0], 0.030, thick[0], 0.03, both(P, 't0', 0, 1.6));
  for (let i = 0; i < 5; i++) add(joints[i], joints[i + 1], thick[i], thick[i + 1], 0.012, t => (t < 0.5 ? [[i ? T(i - 1) : P, 0.5 - t], [T(i), 0.5 + t]] : [[T(i), 1.5 - t], [T(Math.min(4, i + 1)), t - 0.5]]));
  return list;
}
/// The lower jaw, a piece of its own so that it can open.
const jaw = m => [
  { a: [0, 0.613, 0.372], b: [0, 0.6110, 0.392 + 0.068 * m], ra: 0.0200, rb: 0.0105, k: 0.01, flat: 1.0, on: () => [['jaw', 1]] },
];

/// How far (x, y, z) is from a mass, and t, how far along it that is.
export function near(q, x, y, z, out) {
  if (q.pair) x = Math.abs(x);
  const { a, b, ra, rb, flat } = q, cx = a[0], px = (x - cx) / flat, bx = (b[0] - cx) / flat, by = b[1] - a[1], bz = b[2] - a[2], py = y - a[1], pz = z - a[2];
  const l2 = bx * bx + by * by + bz * bz, rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2, h = px * bx + py * by + pz * bz, v = h - l2;
  const ux = px * l2 - bx * h, uy = py * l2 - by * h, uz = pz * l2 - bz * h, x2 = ux * ux + uy * uy + uz * uz, y2 = h * h * l2, z2 = v * v * l2, k = Math.sign(rr) * rr * rr * x2;
  out.t = clamp(h * il2, 0, 1);
  const d = Math.sign(v) * a2 * z2 > k ? Math.sqrt(x2 + z2) * il2 - rb : Math.sign(h) * a2 * y2 < k ? Math.sqrt(x2 + y2) * il2 - ra : (Math.sqrt(x2 * a2 * il2) + h * rr) * il2 - ra;
  return d * Math.min(1, flat);
}

/// The skin itself: below 0 inside, above outside.
export function field(list) {
  const got = { t: 0 };
  return (x, y, z) => {
    let d = 1;
    for (const q of list) {
      const e = near(q, x, y, z, got);
      if (q.cut) { const h = Math.max(q.k - Math.abs(d + e), 0) / q.k; d = Math.max(d, -e) + h * h * q.k / 4; continue; }
      if (e > d + q.k) continue;
      const h = Math.max(q.k - Math.abs(d - e), 0) / q.k;
      d = Math.min(d, e) - h * h * q.k / 4;
    }
    return d;
  };
}

/// Lines of a grid from `lo` to `hi`, `step(v)` apart: closer together where the shape is fine.
export function lines(lo, hi, step) { const out = [lo]; while (out[out.length - 1] < hi) out.push(out[out.length - 1] + step(out[out.length - 1])); return out; }

/// The surface where `f` is 0, one point for each cell it crosses, joined into quads: { points, normals, index }.
export function skinOf(f, X, Y, Z) {
  const nx = X.length, ny = Y.length, nz = Z.length, at = (i, j, k) => (k * ny + j) * nx + i, grid = new Float32Array(nx * ny * nz).fill(9), B = 5;
  // whole blocks far from the skin are passed over
  for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const i1 = Math.min(nx - 1, i0 + B), j1 = Math.min(ny - 1, j0 + B), k1 = Math.min(nz - 1, k0 + B);
    const cx = (X[i0] + X[i1]) / 2, cy = (Y[j0] + Y[j1]) / 2, cz = (Z[k0] + Z[k1]) / 2, r = Math.hypot(X[i1] - X[i0], Y[j1] - Y[j0], Z[k1] - Z[k0]) / 2, d = f(cx, cy, cz);
    if (d > r * 1.05 + 0.004 || d < -r * 1.05 - 0.06) { if (d < 0) for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (grid[at(i, j, k)] === 9) grid[at(i, j, k)] = d; continue; }
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) grid[at(i, j, k)] = f(X[i], Y[j], Z[k]);
  }
  const cell = new Int32Array(nx * ny * nz).fill(-1), points = [], index = [];
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k + 1 < nz; k++) for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
    const v = C.map(([a, b, c]) => grid[at(i + a, j + b, k + c)]);
    let n = 0, x = 0, y = 0, z = 0;
    for (const [a, b] of E) {
      if (v[a] < 0 === v[b] < 0) continue;
      const t = v[a] / (v[a] - v[b]), p = C[a], q = C[b], mixed = (L, o, u) => { const s = L[o + p[u]]; return s + (L[o + q[u]] - s) * t; };
      x += mixed(X, i, 0); y += mixed(Y, j, 1); z += mixed(Z, k, 2); n++;
    }
    if (!n) continue;
    cell[at(i, j, k)] = points.length / 3; points.push(x / n, y / n, z / n);
  }
  const face = (a, b, c, d, turn) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; turn ? index.push(a, c, b, b, c, d) : index.push(a, b, c, b, d, c); };
  for (let k = 1; k + 1 < nz; k++) for (let j = 1; j + 1 < ny; j++) for (let i = 1; i + 1 < nx; i++) {
    const v = grid[at(i, j, k)] < 0;
    if (v !== grid[at(i + 1, j, k)] < 0) face(cell[at(i, j - 1, k - 1)], cell[at(i, j, k - 1)], cell[at(i, j - 1, k)], cell[at(i, j, k)], !v);
    if (v !== grid[at(i, j + 1, k)] < 0) face(cell[at(i - 1, j, k - 1)], cell[at(i, j, k - 1)], cell[at(i - 1, j, k)], cell[at(i, j, k)], v);
    if (v !== grid[at(i, j, k + 1)] < 0) face(cell[at(i - 1, j - 1, k)], cell[at(i, j - 1, k)], cell[at(i - 1, j, k)], cell[at(i, j, k)], !v);
  }
  // onto the skin itself, and which way it looks there
  const normals = [], e = 0.0015;
  for (let i = 0; i < points.length; i += 3) for (let pass = 0; pass < 2; pass++) {
    const [x, y, z] = [points[i], points[i + 1], points[i + 2]], g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = Math.hypot(...g) || 1;
    if (pass) { normals.push(g[0] / l, g[1] / l, g[2] / l); break; }
    const d = clamp(f(x, y, z), -0.006, 0.006); for (let q = 0; q < 3; q++) points[i + q] -= g[q] / l * d;
  }
  return { points, normals, index };
}

/// How long the hair is at a point of the skin, metres: a ruff, a full tail, breeches behind the thighs; next to none on
/// the face and the legs.
export function furAt(x, y, z, build) {
  const k = BUILDS[build].fur, tail = z < -0.27 && y > 0.44 ? ease(-0.27, -0.34, z) : 0, legs = ease(0.30, 0.18, y), head = ease(0.24, 0.34, z) * ease(0.56, 0.62, y), muzzle = ease(0.405, 0.43, z) * (y > 0.55 ? 1 : 0);
  let fur = 0.0085 + 0.0075 * ease(0.40, 0.33, y) * ease(0.28, 0.33, y);                 // longer under the belly
  fur += 0.010 * ease(0.10, 0.20, z) * ease(0.27, 0.22, z) * ease(0.33, 0.44, y);            // about the neck
  fur += 0.010 * ease(-0.22, -0.26, z) * (1 - tail) * ease(0.24, 0.30, y);                    // breeches
  fur = fur * (1 - tail) + 0.021 * tail;
  fur = fur * (1 - legs) + 0.0034 * legs; fur = fur * (1 - head) + 0.0048 * head; fur = fur * (1 - muzzle) + 0.0016 * muzzle;
  if (y > 0.55 && z > 0.30) { if (Math.hypot(Math.abs(x) - 0.029, y - 0.6565, z - 0.406) < 0.017) fur = 0; if (z > 0.392 + 0.096 * BUILDS[build].muzzle && y > 0.630) fur = 0; }
  return fur * k;
}
/// Which way it lies: from the nose back to the tail and down to the feet.
function lay(x, y, z, n) {
  let d = z > 0.30 && y > 0.56 ? [x * 4, 0.25, -1] : y < 0.32 ? [0, -1, -0.12] : z < -0.27 && y > 0.44 ? [x * 9, 0.5 + (y - 0.45) * 2, -0.87] : [x * 1.5, -0.55, -0.9];
  const along = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; d = d.map((v, q) => v - n[q] * along); const l = Math.hypot(...d) || 1;
  return d.map(v => v / l);
}

export const index = Object.fromEntries([['pelvis', 0], ['chest', 1], ['neck', 2], ['head', 3], ['jaw', 4], ['tongue', 5], ...[0, 1, 2, 3, 4].map(i => ['t' + i, 18 + i])]);
/// A leg's bones are named without a side: f0 is 6 on the left and 9 on the right.
export const boneOf = (name, right) => (name in index ? index[name] : name[1] === 'p' ? (name[0] === 'f' ? 25 : 27) + right : (name[0] === 'f' ? 6 : 12) + 3 * right + Number(name[1]));

/// The making of a mesh, whatever the animal: `bone(name, right)` numbers a bone, `fur(x, y, z, kind)` and `lay(x, y, z, n)`
/// say how long the hair is and which way it lies, metres. It packs 28 bytes a corner: place, normal and length of hair,
/// lay of the hair and what it is, four bones and their weights.
export function tailor({ bone, fur, lay }) {
  const out = { p: [], n: [], fur: [], lay: [], kind: [], bones: [], weights: [], index: [] }, got = { t: 0 };
  /// A skin over masses: a point of it hangs on the bones of those it lies on.
  const put = (skin, parts, kind) => {
    const base = out.p.length / 3;
    for (let i = 0; i < skin.points.length; i += 3) {
      const p = skin.points.slice(i, i + 3), n = skin.normals.slice(i, i + 3), [x, y, z] = p, right = x < 0 ? 1 : 0, pull = new Map();
      const d = parts.map(q => (q.cut ? 1 : near(q, x, y, z, got) + (got.t, 0))), least = Math.min(...d);
      parts.forEach((q, k) => { const w = Math.exp(-(d[k] - least) / 0.011); if (q.cut || w < 0.01) return; near(q, x, y, z, got); for (const [name, part] of q.on(got.t)) if (part > 0) { const b = bone(name, right); pull.set(b, (pull.get(b) || 0) + w * part); } });
      const four = [...pull].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = four.reduce((a, [, w]) => a + w, 0);
      out.p.push(...p); out.n.push(...n); out.kind.push(kind); out.fur.push(fur(x, y, z, kind)); out.lay.push(...lay(x, y, z, n));
      for (let k = 0; k < 4; k++) { out.bones.push(four[k]?.[0] || 0); out.weights.push((four[k]?.[1] || 0) / sum); }
    }
    for (const i of skin.index) out.index.push(base + i);
  };
  const point = (p, n, kind, bones, hair = 0, along = null) => { out.p.push(...p); out.n.push(...n); out.kind.push(kind); out.fur.push(hair); out.lay.push(...(along || lay(...p, n))); for (let k = 0; k < 4; k++) { out.bones.push(bones[k]?.[0] || 0); out.weights.push(bones[k]?.[1] || 0); } return out.p.length / 3 - 1; };
  /// A sheet of rows and columns, or a tube when it is closed.
  const sheet = (rows, cols, at, kind, bones, closed = false, furry = 0) => {
    const first = out.p.length / 3, P = Array.from({ length: rows }, (_, j) => Array.from({ length: cols }, (__, i) => at(i / (closed ? cols : cols - 1), j / (rows - 1))));
    const pick = (j, i) => P[clamp(j, 0, rows - 1)][closed ? (i + cols) % cols : clamp(i, 0, cols - 1)];
    P.forEach((row, j) => row.forEach((p, i) => {
      const u = pick(j, i + 1).map((v, q) => v - pick(j, i - 1)[q]), v = pick(j + 1, i).map((w, q) => w - pick(j - 1, i)[q]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
      point(p, n.map(w => w / l), kind, bones(i / (cols - 1), j / (rows - 1)), furry);
    }));
    for (let j = 0; j + 1 < rows; j++) for (let i = 0; i < (closed ? cols : cols - 1); i++) { const a = first + j * cols + i, b = first + j * cols + (i + 1) % cols, c = a + cols, d = b + cols; out.index.push(a, b, c, b, d, c); }
  };
  const pack = () => {
    const n = out.p.length / 3, data = new ArrayBuffer(n * 28), f = new Float32Array(data), b = new Int8Array(data), u = new Uint8Array(data);
    for (let i = 0; i < n; i++) {
      for (let q = 0; q < 3; q++) { f[i * 7 + q] = out.p[i * 3 + q]; b[i * 28 + 12 + q] = Math.round(out.n[i * 3 + q] * 127); b[i * 28 + 16 + q] = Math.round(out.lay[i * 3 + q] * 127); }
      u[i * 28 + 15] = Math.min(255, Math.round(out.fur[i] * 4000)); u[i * 28 + 19] = out.kind[i];
      for (let k = 0; k < 4; k++) { u[i * 28 + 20 + k] = out.bones[i * 4 + k]; u[i * 28 + 24 + k] = Math.round(out.weights[i * 4 + k] * 255); }
    }
    return { vertices: u, index: new Uint16Array(out.index), count: out.index.length, points: n };
  };
  return { out, put, point, sheet, pack };
}

/// The mesh of one build: `fine` 1 for one lying at one's feet, 2 across the street, 3 further. `vertices` is packed, 28
/// bytes each: place, normal and length of hair, lay of the hair and what it is, four bones and their weights.
export function dogMesh(build = 'kampung', fine = 1) {
  const shape = BUILDS[build], list = masses(shape), s = [0, 1, 1.75, 3][fine], { put, point, sheet, pack } = tailor({ bone: boneOf, fur: (x, y, z, kind) => (kind === COAT ? furAt(x, y, z, build) : 0.0012), lay });
  const fineZ = z => (z > 0.30 ? 0.0056 : (z > 0.14 && z < 0.21) || (z > -0.25 && z < -0.185) ? 0.0078 : 0.0115) * s, fineY = y => (y < 0.045 ? 0.0056 : y > 0.60 && y < 0.72 ? 0.0056 : 0.0110) * s;
  put(skinOf(field(list), lines(-0.142, 0.146, x => (Math.abs(x) < 0.045 ? 0.0058 : 0.0056) * s), lines(-0.006, 0.735, fineY), lines(-0.555, 0.535, fineZ)), list, COAT);
  const lower = jaw(shape.muzzle);
  put(skinOf(field(lower), lines(-0.03, 0.03, () => 0.0056 * s), lines(0.585, 0.64, () => 0.0052 * s), lines(0.345, 0.495, () => 0.0074 * s)), lower, JAW);

  // what is not skin: the eyes, the tongue, the ears, a collar
  const few = fine > 1;
  for (const side of [1, -1]) {
    sheet(few ? 4 : 8, few ? 6 : 12, (u, v) => { const a = u * Math.PI * 2, e = (v - 0.5) * Math.PI, r = 0.0094; return [side * 0.0276 + r * Math.cos(e) * Math.sin(a), 0.6565 + r * Math.sin(e), 0.3998 + r * Math.cos(e) * Math.cos(a)]; }, EYE, () => [[BONE.head, 1]], true);
    // an ear: a leaf of skin rolled about its middle, its back furred and its inside bare
    const ear = (u, v, inner) => {
      const w = 1 - v, half = 0.0265 * Math.pow(w, 0.72) * (1 + 0.35 * v * w) + 0.0008, a = (u - 0.5) * 2, roll = 1.05 * w + 0.25, k = 1.0 + 0.12 * (shape.skull - 1);
      const x = side * (0.0365 + 0.019 * v + half * Math.sin(a * roll) / Math.max(0.5, roll) * 1.25 * 0.92), y = 0.683 + 0.084 * v * k, z = 0.337 - 0.004 * v + half * (Math.cos(a * roll) - 1) * -1.1 + (inner ? 0.0042 * (1 - Math.abs(a) ** 4) * w : 0) - 0.010 * w + side * 0 + a * side * -0.006 * w;
      return [x, y, z];
    };
    for (const inner of [false, true]) sheet(few ? 5 : 9, few ? 5 : 9, (u, v) => ear(side > 0 === inner ? 1 - u : u, v, inner), inner ? EAR : COAT, (u, v) => { const f = ease(0, 0.22, v); return [[BONE.ear[side > 0 ? 0 : 1], f], [BONE.head, 1 - f]]; }, false, inner ? 0 : 0.0028 * shape.fur);
  }
  for (const s_ of [1, -1]) sheet(few ? 5 : 9, few ? 3 : 5, (u, v) => { const a = (u - 0.5) * 2 * s_, w = 0.0125 * Math.sqrt(1 - Math.max(0, v - 0.7) ** 2 / 0.092); return [a * w, 0.6165 - 0.0022 * (1 - a * a) + s_ * 0.0012, 0.398 + 0.070 * v * shape.muzzle]; }, TONGUE, (u, v) => { const f = ease(0.35, 0.9, v); return [[BONE.tongue, f], [BONE.jaw, 1 - f]]; });
  sheet(few ? 3 : 4, few ? 10 : 20, (u, v) => { const a = u * Math.PI * 2, r = 0.0625 * shape.girth + shape.ruff * 0.75 + (v > 0.2 && v < 0.8 ? 0.0095 : 0.004), h = (v - 0.5) * 0.021, up = [0, 0.733, 0.68], ahead = [0, -0.68, 0.733]; return [0, 1, 2].map(q => [0, 0.532, 0.243][q] + up[q] * h + (q === 0 ? Math.sin(a) * r * 0.86 : ahead[q] * Math.cos(a) * r)); }, COLLAR, () => [[BONE.neck, 1]], true);
  return pack();
}

/// Makes meshes in a worker of their own while the game goes on, or here when there can be none. `url`: the module that is
/// also the worker (see `apart`); `make(build, fine)`: the work.
export function nursery(url, make) {
  let worker = null; const waiting = new Map();
  return (build, fine) => {
    if (worker === null) {
      try {
        worker = new Worker(url, { type: 'module' });
        worker.onmessage = ({ data }) => { waiting.get(data.key)?.(data.mesh); waiting.delete(data.key); };
        worker.onerror = () => { worker = false; for (const [key, done] of waiting) { const [b, f] = key.split(':'); done(make(b, +f)); } waiting.clear(); };
      } catch { worker = false; }
    }
    if (!worker) return Promise.resolve(make(build, fine));
    return new Promise(done => { waiting.set(build + ':' + fine, done); worker.postMessage([build, fine]); });
  };
}
/// In the worker: answers with what `make` makes.
export function apart(make) { if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = ({ data: [build, fine] }) => { const mesh = make(build, fine); self.postMessage({ key: build + ':' + fine, mesh }, [mesh.vertices.buffer, mesh.index.buffer]); }; }

/// The same, made elsewhere while the game goes on.
export const whelp = nursery(import.meta.url, dogMesh);
apart(dogMesh);
