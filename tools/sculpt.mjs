// A sculptor's bench for the Island Story's monuments (tools/make_monuments.mjs): clay on a grid of distances, into which a
// posed body of the game, balls, rods, ribbons and turned shapes are pressed; its skin is then taken off as triangles, thinned to
// what a phone can draw, and each corner told which way it looks and how deep in a fold it lies. Nothing comes from outside.

const FAR = 1e3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit: a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => a.map((v, i) => mix(v, b[i], t)),
};
/// What a shape is: its distance `f(x, y, z)`, the box it lies in [x0, y0, z0, x1, y1, z1].
const boxOf = (points, r) => [0, 1, 2].map(i => Math.min(...points.map(p => p[i])) - r).concat([0, 1, 2].map(i => Math.max(...points.map(p => p[i])) + r));

export const ball = (c, r) => { const [a, b, d] = Array.isArray(r) ? r : [r, r, r], m = Math.min(a, b, d); return { box: [c[0] - a, c[1] - b, c[2] - d, c[0] + a, c[1] + b, c[2] + d], f: (x, y, z) => { const u = (x - c[0]) / a, v = (y - c[1]) / b, w = (z - c[2]) / d, l = Math.hypot(u, v, w); return l < 1e-6 ? -m : l * (l - 1) / Math.hypot(u / a, v / b, w / d); } }; };
/// A rod from a to b, `ra` thick at one end and `rb` at the other.
export const rod = (a, b, ra, rb = ra) => { const d = V.sub(b, a), l = V.dot(d, d) || 1e-9; return { box: boxOf([a, b], Math.max(ra, rb)), f: (x, y, z) => { const t = clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / l, 0, 1); return Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - ra - (rb - ra) * t; } }; };
/// A smooth line through `points`, [x, y, z] each, `n` steps between two of them.
export function curve(points, n = 6, closed = false) {
  const m = points.length, at = i => (closed ? points[(i + m) % m] : points[clamp(i, 0, m - 1)]), out = [];
  for (let i = 0; i < (closed ? m : m - 1); i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push(b.map((v, j) => v + 0.5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * v + 4 * c[j] - d[j] + t * (3 * (v - c[j]) + d[j] - a[j]))))); }
  if (!closed) out.push(points[m - 1]); return out;
}
/// A rope along `line`, `r(t)` thick at each part of it.
export const rope = (line, r) => { const at = typeof r === 'function' ? r : () => r, n = line.length - 1, parts = line.slice(1).map((b, i) => rod(line[i], b, at(i / n), at((i + 1) / n))); return { box: boxOf(line, Math.max(...line.map((_, i) => at(i / n)))), parts, f: (x, y, z) => { let d = FAR; for (const p of parts) { const v = p.f(x, y, z); if (v < d) d = v; } return d; } }; };
/// A strip of cloth or a feather along `line`: `wide(t)` to each side along `across(t)`, `thick` through.
export const strip = (line, wide, across, thick = 0.013) => {
  const n = line.length - 1, W = typeof wide === 'function' ? wide : () => wide, A = typeof across === 'function' ? across : () => across;
  const parts = line.slice(1).map((b, i) => { const a = line[i], t0 = i / n, t1 = (i + 1) / n, d = V.sub(b, a), l = V.dot(d, d) || 1e-9, square = u => V.unit(V.sub(u, V.mul(d, V.dot(u, d) / l))), u0 = square(A(t0)), u1 = square(A(t1)), w0 = W(t0), w1 = W(t1); return { box: boxOf([a, b], Math.max(w0, w1) + thick), f: (x, y, z) => { const t = clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / l, 0, 1), ux = mix(u0[0], u1[0], t), uy = mix(u0[1], u1[1], t), uz = mix(u0[2], u1[2], t), w = mix(w0, w1, t), px = x - a[0] - d[0] * t, py = y - a[1] - d[1] * t, pz = z - a[2] - d[2] * t, s = clamp(px * ux + py * uy + pz * uz, -w, w); return Math.hypot(px - ux * s, py - uy * s, pz - uz * s) - thick; } }; });
  return { box: boxOf(line, Math.max(...line.map((_, i) => W(i / n))) + thick), parts, f: (x, y, z) => { let d = FAR; for (const p of parts) { const v = p.f(x, y, z); if (v < d) d = v; } return d; } };
};
/// Something turned on a lathe about the upright through `c`: `profile` [radius, height] from foot to top; `lobes`: petals round it, [how many, how deep].
export const turned = (c, profile, lobes = null) => {
  const R = Math.max(...profile.map(p => p[0])) * (1 + (lobes ? lobes[1] : 0)), ring = [[0, profile[0][1]], ...profile, [0, profile[profile.length - 1][1]]], n = ring.length;
  return { box: [c[0] - R, c[1] + profile[0][1], c[2] - R, c[0] + R, c[1] + profile[profile.length - 1][1], c[2] + R], f: (x, y, z) => {
    let r = Math.hypot(x - c[0], z - c[2]); const h = y - c[1]; if (lobes) r /= 1 + lobes[1] * (Math.abs(Math.cos(Math.atan2(z - c[2], x - c[0]) * lobes[0] / 2)) - 0.5) * 2;
    let d = FAR, inside = false; for (let i = 0, j = n - 1; i < n; j = i++) { const [a, b] = ring[i], [e, g] = ring[j], dx = e - a, dy = g - b, t = clamp(((r - a) * dx + (h - b) * dy) / (dx * dx + dy * dy || 1e-9), 0, 1), q = Math.hypot(r - a - dx * t, h - b - dy * t); if (q < d) d = q; if ((b > h) !== (g > h) && r < (e - a) * (h - b) / (g - b) + a) inside = !inside; }
    return inside ? -d : d; } };
};
/// The same with flat sides, `n` of them.
export const faceted = (c, profile, n = 8, spin = 0) => { const s = turned([0, 0, 0], profile), R = s.box[3] / Math.cos(Math.PI / n); return { box: [c[0] - R, c[1] + s.box[1], c[2] - R, c[0] + R, c[1] + s.box[4], c[2] + R], f: (x, y, z) => { const a = Math.atan2(z - c[2], x - c[0]) + spin, w = Math.PI * 2 / n, q = a - Math.round(a / w) * w; return s.f(Math.hypot(x - c[0], z - c[2]) * Math.cos(q), y - c[1], 0); } }; };
/// Hard clay: what is inside all of `planes`, [way, how far from the middle].
export const rock = (c, r, seed = 1, flat = 1) => { let s = seed * 7919 + 13; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, planes = Array.from({ length: 16 }, (_, i) => { const y = 1 - (i + 0.5) / 8, q = Math.sqrt(1 - y * y), a = i * 2.4 + rnd() * 0.9; return [V.unit([Math.cos(a) * q, y * 1.1, Math.sin(a) * q]), 0.74 + rnd() * 0.26]; }); return { box: [c[0] - r * 1.25, c[1] - r * 1.25, c[2] - r * 1.25, c[0] + r * 1.25, c[1] + r * 1.25, c[2] + r * 1.25], f: (x, y, z) => { let d = -1e3; for (const [w, k] of planes) d = Math.max(d, (x - c[0]) * w[0] + (y - c[1]) / flat * w[1] + (z - c[2]) * w[2] - r * k); return Math.max(d, Math.hypot(x - c[0], y - c[1], z - c[2]) - r * 1.16); } }; };
/// A ring lying about the upright: `R` wide, `r` thick (and `up` high).
export const hoop = (c, R, r, up = r) => { const [A, B] = Array.isArray(R) ? R : [R, R]; return { box: [c[0] - A - r, c[1] - up, c[2] - B - r, c[0] + A + r, c[1] + up, c[2] + B + r], f: (x, y, z) => { const u = (x - c[0]) / A, w = (z - c[2]) / B, l = Math.hypot(u, w) || 1e-6, k = Math.hypot(x - c[0], z - c[2]) / l, a = (l - 1) * k, b = (y - c[1]) * r / up; return Math.hypot(a, b) - r; } }; };
export const block = (c, half, round = 0.02) => ({ box: [0, 1, 2].map(i => c[i] - half[i]).concat([0, 1, 2].map(i => c[i] + half[i])), f: (x, y, z) => { const a = Math.abs(x - c[0]) - half[0] + round, b = Math.abs(y - c[1]) - half[1] + round, d = Math.abs(z - c[2]) - half[2] + round; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - round; } });
export const both = (...shapes) => ({ box: [0, 1, 2].map(i => Math.min(...shapes.map(s => s.box[i]))).concat([3, 4, 5].map(i => Math.max(...shapes.map(s => s.box[i])))), f: (x, y, z) => { let d = FAR; for (const s of shapes) { const v = s.f(x, y, z); if (v < d) d = v; } return d; } });
/// The shape in the space of the matrix `m` (16 numbers, columns first; turned and moved, and `k` times as large).
export function moved(shape, m, k = 1) {
  const big = Math.hypot(m[0], m[1], m[2]); if (Math.abs(big - 1) > 1e-6) { m = m.map((v, i) => (i < 12 ? v / big : v)); k *= big; }
  const [x0, y0, z0, x1, y1, z1] = shape.box, pts = []; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) pts.push([0, 1, 2].map(i => m[i] * x * k + m[4 + i] * y * k + m[8 + i] * z * k + m[12 + i]));
  return { box: boxOf(pts, 0), f: (x, y, z) => { const a = x - m[12], b = y - m[13], c = z - m[14]; return shape.f((a * m[0] + b * m[1] + c * m[2]) / k, (a * m[4] + b * m[5] + c * m[6]) / k, (a * m[8] + b * m[9] + c * m[10]) / k) * k; } };
}
/// A frame at `at` whose y runs along `up` and whose z looks as nearly as may be along `front`.
export function frame(at, up, front = [0, 0, 1]) { const y = V.unit(up); let x = V.cross(y, front); if (Math.hypot(...x) < 1e-4) x = V.cross(y, [1, 0, 0.01]); x = V.unit(x); const z = V.cross(x, y); return [...x, 0, ...y, 0, ...z, 0, ...at, 1]; }

export class Clay {
  constructor([x0, y0, z0, x1, y1, z1], cell) {
    this.h = cell; this.o = [x0 - cell * 3, y0 - cell * 3, z0 - cell * 3]; this.n = [x1 - x0, y1 - y0, z1 - z0].map(v => Math.ceil(v / cell) + 7);
    const size = this.n[0] * this.n[1] * this.n[2]; if (size > 9e7) throw new Error('too fine a grid: ' + this.n); this.d = new Float32Array(size).fill(FAR); this.mark = new Uint8Array(size);
  }
  span(box, pad) { return [0, 1, 2].map(i => Math.max(0, Math.floor((box[i] - pad - this.o[i]) / this.h))).concat([0, 1, 2].map(i => Math.min(this.n[i] - 1, Math.ceil((box[3 + i] + pad - this.o[i]) / this.h)))); }
  each(box, pad, fn) { const [a, b, c, e, f, g] = this.span(box, pad), [nx, ny] = this.n, { h, o } = this; for (let k = c; k <= g; k++) for (let j = b; j <= f; j++) { let i = a + nx * (j + ny * k); for (let q = a; q <= e; q++, i++) fn(i, o[0] + q * h, o[1] + j * h, o[2] + k * h); } }
  /// Presses `shape` on: `k`, over how far it blends with what is there; `mark`, what it is made of; `skin(x, y, z)`, what is carved into it.
  add(shape, { k = 0, mark = 0, skin = null } = {}) {
    for (const part of shape.parts && !skin && !k ? shape.parts : [shape]) this.each(part.box, this.h * 3 + k, (i, x, y, z) => { let v = part.f(x, y, z); if (skin) v += skin(x, y, z); const d = this.d[i]; if (v < d) this.mark[i] = mark; if (k && Math.abs(v - d) < k) { const t = 0.5 + 0.5 * (d - v) / k; this.d[i] = mix(d, v, t) - k * t * (1 - t); } else if (v < d) this.d[i] = v; });
    return this;
  }
  /// Takes `shape` away.
  cut(shape, mark = null) { this.each(shape.box, this.h * 3, (i, x, y, z) => { const v = -shape.f(x, y, z); if (v > this.d[i]) { this.d[i] = v; if (mark !== null) this.mark[i] = mark; } }); return this; }
  /// Carves `fn(x, y, z)` metres into all that lies in `box`.
  carve(box, fn) { this.each(box, 0, (i, x, y, z) => { if (this.d[i] < this.h * 4) this.d[i] += fn(x, y, z); }); return this; }
  /// A skin of triangles pressed on, whatever holes it has: what cannot be reached from outside is full.
  body({ points, faces, marks = null, mark = 0 }, k = 0) {
    const u = new Float32Array(this.d.length).fill(FAR), m = new Uint8Array(this.d.length), { h } = this, band = h * 2.4, rim = h * 0.72, [nx, ny, nz] = this.n;
    for (let t = 0; t < faces.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map(q => { const i = faces[t + q] * 3; return [points[i], points[i + 1], points[i + 2]]; }), ab = V.sub(b, a), ac = V.sub(c, a), near = nearest(a, b, c, ab, ac), what = marks ? marks[t / 3] : mark;
      this.each(boxOf([a, b, c], 0), band, (i, x, y, z) => { const v = near(x, y, z); if (v < u[i]) { u[i] = v; m[i] = what; } });
    }
    const out = new Uint8Array(this.d.length), stack = [0]; out[0] = 1;
    while (stack.length) { const i = stack.pop(), x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / nx / ny); for (const [ok, j] of [[x > 0, i - 1], [x < nx - 1, i + 1], [y > 0, i - nx], [y < ny - 1, i + nx], [z > 0, i - nx * ny], [z < nz - 1, i + nx * ny]]) if (ok && !out[j] && u[j] > rim) { out[j] = 1; stack.push(j); } }
    for (let i = 0; i < u.length; i++) { const v = out[i] || u[i] <= rim ? u[i] - rim : -Math.min(u[i], h * 4) - rim, d = this.d[i]; if (v < d) this.mark[i] = m[i]; if (k && Math.abs(v - d) < k) { const t = 0.5 + 0.5 * (d - v) / k; this.d[i] = mix(d, v, t) - k * t * (1 - t); } else if (v < d) this.d[i] = v; }
    return this;
  }
  at(x, y, z) { const { o, h, n, d } = this, a = clamp((x - o[0]) / h, 0, n[0] - 1.001), b = clamp((y - o[1]) / h, 0, n[1] - 1.001), c = clamp((z - o[2]) / h, 0, n[2] - 1.001), i = Math.floor(a), j = Math.floor(b), k = Math.floor(c), u = a - i, v = b - j, w = c - k, q = i + n[0] * (j + n[1] * k), Y = n[0], Z = n[0] * n[1]; const l = e => mix(mix(d[e], d[e + 1], u), mix(d[e + Y], d[e + Y + 1], u), v); return mix(l(q), l(q + Z), w); }
  way(x, y, z, e = this.h) { return V.unit([this.at(x + e, y, z) - this.at(x - e, y, z), this.at(x, y + e, z) - this.at(x, y - e, z), this.at(x, y, z + e) - this.at(x, y, z - e)]); }
  /// Its skin as triangles: one corner for each cell the surface goes through.
  skin() {
    const { d, n: [nx, ny, nz], h, o } = this, Y = nx, Z = nx * ny, id = new Int32Array(d.length).fill(-1), points = [], faces = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], off = [0, 1, Y, Y + 1, Z, Z + 1, Z + Y, Z + Y + 1];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const q = i + Y * j + Z * k; let some = 0; for (let c = 0; c < 8; c++) if (d[q + off[c]] < 0) some++; if (!some || some === 8) continue;
      let x = 0, y = 0, z = 0, m = 0; for (const [a, b] of E) { const va = d[q + off[a]], vb = d[q + off[b]]; if ((va < 0) === (vb < 0)) continue; const t = va / (va - vb); x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); m++; }
      id[q] = points.length / 3; points.push(o[0] + (i + x / m) * h, o[1] + (j + y / m) * h, o[2] + (k + z / m) * h);
    }
    const quad = (a, b, c, e, flip) => (flip ? faces.push(a, c, b, b, c, e) : faces.push(a, b, c, b, e, c));
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = i + Y * j + Z * k, s = d[q] < 0; if (s !== d[q + 1] < 0) quad(id[q - Y - Z], id[q - Z], id[q - Y], id[q], !s); if (s !== d[q + Y] < 0) quad(id[q - 1 - Z], id[q - 1], id[q - Z], id[q], !s); if (s !== d[q + Z] < 0) quad(id[q - 1 - Y], id[q - Y], id[q - 1], id[q], !s); }
    return { points, faces };
  }
  /// The finished thing with about `most` triangles: { points, ways, marks, shade, faces }; shade: 1 in the open, 0 at the bottom of a fold.
  finish(most) {
    const { points, faces } = thin(this.skin(), most), n = points.length / 3, ways = new Float32Array(n * 3), shade = new Float32Array(n), marks = new Uint8Array(n), reach = Math.max(...this.n) * this.h * 0.1;
    for (let i = 0; i < n; i++) {
      const p = [points[i * 3], points[i * 3 + 1], points[i * 3 + 2]], w = [0.9, 2, 4, 8].map(k => this.way(...p, this.h * k)).find(w => Math.hypot(...w) > 0.9) || [0, 1, 0]; ways.set(w, i * 3);       // a corner the thinning left where the clay is flat all round looks further
      let open = 0, all = 0; for (const r of RAYS) { const c = V.dot(r, w); if (c < 0.12) continue; all += c; let clear = true; for (let s = this.h * 1.6; s < reach; s *= 1.35) if (this.at(p[0] + w[0] * this.h * 0.8 + r[0] * s, p[1] + w[1] * this.h * 0.8 + r[1] * s, p[2] + w[2] * this.h * 0.8 + r[2] * s) < 0) { clear = false; break; } if (clear) open += c; } shade[i] = all ? open / all : 1;
      const q = [0, 1, 2].map(a => clamp(Math.round((p[a] - w[a] * this.h * 0.4 - this.o[a]) / this.h), 0, this.n[a] - 1)); marks[i] = this.mark[q[0] + this.n[0] * (q[1] + this.n[1] * q[2])];
    }
    return { points, ways, marks, shade, faces };
  }
}
const RAYS = Array.from({ length: 64 }, (_, i) => { const y = 1 - (i + 0.5) / 32, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; });

/// How far a point is from a triangle.
function nearest(a, b, c, ab, ac) {
  const d = (x, y, z, p) => Math.hypot(x - p[0], y - p[1], z - p[2]), aa = V.dot(ab, ab), bb = V.dot(ab, ac), cc = V.dot(ac, ac), det = aa * cc - bb * bb, edge = (x, y, z, p, q) => { const u = V.sub(q, p), t = clamp(((x - p[0]) * u[0] + (y - p[1]) * u[1] + (z - p[2]) * u[2]) / (V.dot(u, u) || 1e-12), 0, 1); return d(x, y, z, [p[0] + u[0] * t, p[1] + u[1] * t, p[2] + u[2] * t]); };
  return (x, y, z) => { const ap = [x - a[0], y - a[1], z - a[2]], e = V.dot(ab, ap), f = V.dot(ac, ap); if (det > 1e-14) { const s = (cc * e - bb * f) / det, t = (aa * f - bb * e) / det; if (s >= 0 && t >= 0 && s + t <= 1) return d(x, y, z, [a[0] + ab[0] * s + ac[0] * t, a[1] + ab[1] * s + ac[1] * t, a[2] + ab[2] * s + ac[2] * t]); } return Math.min(edge(x, y, z, a, b), edge(x, y, z, b, c), edge(x, y, z, a, c)); };
}

/// Fewer triangles for the same shape: the edges whose loss shows least go first (Garland and Heckbert's measure).
export function thin({ points, faces }, most) {
  const P = Float64Array.from(points), F = Int32Array.from(faces), nv = P.length / 3, nf = F.length / 3, Q = new Float64Array(nv * 10), gone = new Uint8Array(nf), dead = new Uint8Array(nv), at = Array.from({ length: nv }, () => []), stamp = new Uint32Array(nv); let left = nf;
  const normal = (a, b, c) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  for (let f = 0; f < nf; f++) { const [a, b, c] = [F[f * 3], F[f * 3 + 1], F[f * 3 + 2]], n = normal(a, b, c), l = Math.hypot(...n); for (const v of [a, b, c]) at[v].push(f); if (l < 1e-14) continue; const [x, y, z] = n.map(v => v / l), w = -(x * P[a * 3] + y * P[a * 3 + 1] + z * P[a * 3 + 2]), A = l / 2, q = [x * x, x * y, x * z, x * w, y * y, y * z, y * w, z * z, z * w, w * w]; for (const v of [a, b, c]) for (let i = 0; i < 10; i++) Q[v * 10 + i] += q[i] * A; }
  const cost = (q, x, y, z) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
  const plan = (a, b) => {
    const q = new Float64Array(10); for (let i = 0; i < 10; i++) q[i] = Q[a * 10 + i] + Q[b * 10 + i]; const mid = [0, 1, 2].map(i => (P[a * 3 + i] + P[b * 3 + i]) / 2), long = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]); let best = mid, least = cost(q, ...mid);
    const det = q[0] * (q[4] * q[7] - q[5] * q[5]) - q[1] * (q[1] * q[7] - q[5] * q[2]) + q[2] * (q[1] * q[5] - q[4] * q[2]);
    if (Math.abs(det) > 1e-18) { const [r, s, t] = [-q[3], -q[6], -q[8]], p = [(r * (q[4] * q[7] - q[5] * q[5]) - q[1] * (s * q[7] - q[5] * t) + q[2] * (s * q[5] - q[4] * t)) / det, (q[0] * (s * q[7] - t * q[5]) - r * (q[1] * q[7] - q[5] * q[2]) + q[2] * (q[1] * t - s * q[2])) / det, (q[0] * (q[4] * t - q[5] * s) - q[1] * (q[1] * t - s * q[2]) + r * (q[1] * q[5] - q[4] * q[2])) / det]; if (Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]) < long) { const c = cost(q, ...p); if (c < least) { best = p; least = c; } } }
    return [Math.max(0, least) + long * long * 1e-9, best];
  };
  // a heap of the edges by what their loss costs; an edge whose corners have changed since is asked again
  const heap = [], put = e => { let i = heap.push(e) - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; }, take = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
  const edge = (a, b) => { const [c, p] = plan(a, b); put([c, a, b, stamp[a] + stamp[b], p]); };
  for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) { const a = F[f * 3 + k], b = F[f * 3 + (k + 1) % 3]; if (a < b) edge(a, b); }
  while (left > most && heap.length) {
    const [, a, b, s, p] = take(); if (dead[a] || dead[b] || stamp[a] + stamp[b] !== s) continue;
    const ring = v => at[v].filter(f => !gone[f]), fa = ring(a), fb = ring(b), turns = (fs, v) => fs.some(f => { const t = [F[f * 3], F[f * 3 + 1], F[f * 3 + 2]]; if (t.includes(a) && t.includes(b)) return false; const n0 = normal(...t), keep = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]; P.set(p, v * 3); const n1 = normal(...t); P.set(keep, v * 3); return V.dot(n0, n1) < 0.25 * Math.hypot(...n0) * Math.hypot(...n1); });
    const na = new Set(fa.flatMap(f => [F[f * 3], F[f * 3 + 1], F[f * 3 + 2]])); let shared = 0; for (const v of new Set(fb.flatMap(f => [F[f * 3], F[f * 3 + 1], F[f * 3 + 2]]))) if (v !== a && v !== b && na.has(v)) shared++;
    if (shared > 2 || turns(fa, a) || turns(fb, b)) continue;
    P.set(p, a * 3); for (let i = 0; i < 10; i++) Q[a * 10 + i] += Q[b * 10 + i]; dead[b] = 1; stamp[a]++;
    for (const f of fb) { let has = false; for (let k = 0; k < 3; k++) if (F[f * 3 + k] === a) has = true; if (has) { gone[f] = 1; left--; continue; } for (let k = 0; k < 3; k++) if (F[f * 3 + k] === b) F[f * 3 + k] = a; fa.push(f); }
    at[a] = fa.filter(f => !gone[f]); at[b] = [];
    const round = new Set(at[a].flatMap(f => [F[f * 3], F[f * 3 + 1], F[f * 3 + 2]])); round.delete(a); for (const v of round) edge(a, v);
  }
  const id = new Int32Array(nv).fill(-1), outP = [], outF = []; for (let f = 0; f < nf; f++) if (!gone[f]) for (let k = 0; k < 3; k++) { const v = F[f * 3 + k]; if (id[v] < 0) { id[v] = outP.length / 3; outP.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } outF.push(id[v]); }
  return { points: outP, faces: outF };
}

/// As a file: how many corners and triangles, the box, then for each corner where it is (3 x 16 bits), its way (3 bytes), its mark and its
/// shade in one byte (3 bits, 5 bits), and the triangles (16 bits). tools/make_monuments.mjs writes them, web/island/js/monuments.js reads them.
export function packed({ points, ways, marks, shade, faces }) {
  const n = points.length / 3, m = faces.length; if (n > 65535) throw new Error('too many corners: ' + n); const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < n * 3; i++) { lo[i % 3] = Math.min(lo[i % 3], points[i]); hi[i % 3] = Math.max(hi[i % 3], points[i]); }
  const b = Buffer.alloc(32 + n * 10 + m * 2); b.writeUInt32LE(n, 0); b.writeUInt32LE(m, 4); for (let i = 0; i < 3; i++) { b.writeFloatLE(lo[i], 8 + i * 4); b.writeFloatLE(hi[i], 20 + i * 4); }
  let o = 32; for (let i = 0; i < n; i++, o += 10) { for (let k = 0; k < 3; k++) { b.writeUInt16LE(Math.round((points[i * 3 + k] - lo[k]) / (hi[k] - lo[k] || 1) * 65535), o + k * 2); b.writeInt8(Math.round(clamp(ways[i * 3 + k], -1, 1) * 127), o + 6 + k); } b.writeUInt8(marks[i] << 5 | Math.round(clamp(shade[i], 0, 1) * 31), o + 9); }
  for (let i = 0; i < m; i++, o += 2) b.writeUInt16LE(faces[i], o); return b;
}
