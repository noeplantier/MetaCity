// The modelling bench of the Island Story's vehicles: smooth surfaces through a few hand-placed points, bodies turned on
// a lathe, bars, rounded lumps and plates, and exact cuts, so that a window, a lamp or the gap round a door follows its own
// line whatever the mesh. Everything is made of loose triangles while it is worked on and welded at the end.
//
// Metres; +x ahead, +y up, +z to the right. A vertex is [x, y, z, nx, ny, nz].

const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, f) => a + (b - a) * f;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

/// What a surface is made of: how the shader treats it, then its own colour (paint takes the vehicle's).
export const KIND = { paint: 0, plastic: 1, rubber: 2, metal: 3, chrome: 4, glass: 5, lamp: 6, red: 7, amber: 8, vinyl: 9, plate: 10, cloth: 11, skin: 12, lacquer: 13, beacon: 14 };
const of = (kind, r = 1, g = r, b = r) => ({ kind: KIND[kind], rgb: [r, g, b] });
export const M = {
  paint: of('paint'), black: of('plastic', 0.13, 0.13, 0.14), grey: of('plastic', 0.27, 0.27, 0.29), dark: of('plastic', 0.07, 0.07, 0.075), tyre: of('rubber', 0.15, 0.15, 0.155),
  alloy: of('metal', 0.72, 0.73, 0.75), steel: of('metal', 0.5, 0.51, 0.53), smoke: of('metal', 0.25, 0.25, 0.27), chrome: of('chrome', 0.9, 0.91, 0.93), glass: of('glass', 0.12, 0.15, 0.17),
  lens: of('glass', 0.3, 0.32, 0.35), lamp: of('lamp', 0.95, 0.95, 0.92), red: of('red', 0.62, 0.05, 0.05), amber: of('amber', 0.9, 0.42, 0.06), vinyl: of('vinyl', 0.14, 0.135, 0.135), tan: of('vinyl', 0.42, 0.27, 0.18),
  plate: of('plate', 0.93, 0.93, 0.91), gloss: of('lacquer', 0.07, 0.07, 0.08), silver: of('lacquer', 0.66, 0.67, 0.69), white: of('lacquer', 0.9, 0.9, 0.88), spring: of('metal', 0.6, 0.16, 0.12), canvas: of('vinyl', 0.36, 0.33, 0.27),
};

// ------------------------------------------------------------------------------------------------ curves

/// A smooth curve through points of any size, t from 0 to 1 over its `knots`. It never swings wide between close points.
export function curve(points, knots) {
  const n = points.length, k = knots || chords([points]);
  const slope = points.map((p, i) => {
    if (n === 2) return points[1].map((v, d) => (v - points[0][d]) / (k[1] - k[0]));
    const a = Math.max(0, Math.min(n - 3, i - 1)), h0 = k[a + 1] - k[a], h1 = k[a + 2] - k[a + 1];
    return p.map((_, d) => {
      const s0 = (points[a + 1][d] - points[a][d]) / h0, s1 = (points[a + 2][d] - points[a + 1][d]) / h1;
      if (i === 0) return s0 + (s0 - s1) * h0 / (h0 + h1);
      if (i === n - 1) return s1 + (s1 - s0) * h1 / (h0 + h1);
      return (s0 * h1 + s1 * h0) / (h0 + h1);
    });
  });
  return t => {
    let i = 0;
    while (i < n - 2 && t > k[i + 1]) i++;
    const h = k[i + 1] - k[i], s = (t - k[i]) / h, s2 = s * s, s3 = s2 * s, a = 2 * s3 - 3 * s2 + 1, b = (s3 - 2 * s2 + s) * h, c = 3 * s2 - 2 * s3, d = (s3 - s2) * h;
    return points[i].map((v, j) => a * v + b * slope[i][j] + c * points[i + 1][j] + d * slope[i + 1][j]);
  };
}

/// Knots from 0 to 1 in proportion to the way between the points, averaged over several rows.
function chords(rows) {
  const n = rows[0].length, at = [0];
  for (let i = 1; i < n; i++) at.push(at[i - 1] + Math.max(1e-4, rows.reduce((s, r) => s + Math.hypot(...r[i].map((v, d) => v - r[i - 1][d])), 0) / rows.length));
  return at.map(v => v / at[n - 1]);
}

/// The signed distance from (x, y) to a closed outline: below 0 inside.
export function outline(points, round = 0) {
  const n = points.length;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of points) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return (x, y) => {
    const far = Math.max(x0 - x, x - x1, y0 - y, y - y1);
    if (far > 0.25 + round) return far - round;                         // nowhere near: the box will do
    let d = Infinity, odd = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [ax, ay] = points[j], [bx, by] = points[i], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
      const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1)), px = wx - ex * t, py = wy - ey * t;
      d = Math.min(d, px * px + py * py);
      if ((ay > y) !== (by > y) && x < ex * (y - ay) / ey + ax) odd = !odd;
    }
    return (odd ? -Math.sqrt(d) : Math.sqrt(d)) - round;
  };
}

// ------------------------------------------------------------------------------------------------ the bench

export class Form {
  constructor(q = 0) { this.q = q; this.t = []; this.bone = 0; }
  get mark() { return this.t.length; }
  /// So many steps in full detail, fewer in the lighter shapes.
  n(most, least = 1) { return Math.max(least, Math.round(most * [1, 0.5, 0.26][this.q])); }

  tri(a, b, c, m) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    if (Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) > 1e-8) this.t.push({ v: [a, b, c], m, bone: this.bone });
  }

  /// A surface: at(u, v) gives a point, or a point and its normal. It faces away from its own middle, or from `from`.
  grid(at, us, vs, m, { from, flip = false } = {}) {
    const du = Math.abs(us[us.length - 1] - us[0]) * 2e-3 || 1e-3, dv = Math.abs(vs[vs.length - 1] - vs[0]) * 2e-3 || 1e-3;
    const u0 = Math.min(us[0], us[us.length - 1]), u1 = Math.max(us[0], us[us.length - 1]), v0 = Math.min(vs[0], vs[vs.length - 1]), v1 = Math.max(vs[0], vs[vs.length - 1]);
    const rows = us.map(u => vs.map(v => {
      const p = at(u, v);
      if (p.length > 3) return p;
      const a = at(Math.min(u1, u + du), v), b = at(Math.max(u0, u - du), v), c = at(u, Math.min(v1, v + dv)), d = at(u, Math.max(v0, v - dv));
      let n = cross([a[0] - b[0], a[1] - b[1], a[2] - b[2]], [c[0] - d[0], c[1] - d[1], c[2] - d[2]]);
      if (Math.hypot(...n) < 1e-12) {                                   // a pole: a step inside
        const uu = clamp(u, u0 + du * 8, u1 - du * 8), vv = clamp(v, v0 + dv * 8, v1 - dv * 8), e = at(uu + du, vv), f = at(uu - du, vv), g = at(uu, vv + dv), h = at(uu, vv - dv);
        n = cross([e[0] - f[0], e[1] - f[1], e[2] - f[2]], [g[0] - h[0], g[1] - h[1], g[2] - h[2]]);
      }
      return [p[0], p[1], p[2], ...unit(n)];
    }));
    if (at(us[0], vs[0]).length === 3) {
      const all = rows.flat(), mid = from || [0, 1, 2].map(k => all.reduce((s, p) => s + p[k], 0) / all.length);
      const away = all.reduce((s, p) => s + (p[0] - mid[0]) * p[3] + (p[1] - mid[1]) * p[4] + (p[2] - mid[2]) * p[5], 0);
      if ((away < 0) !== flip) for (const p of all) { p[3] = -p[3]; p[4] = -p[4]; p[5] = -p[5]; }
    }
    for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < vs.length; j++) {
      this.tri(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], m); this.tri(rows[i][j], rows[i + 1][j + 1], rows[i][j + 1], m);
    }
  }

  /// A smooth sheet through a net of points, row by row; `sharp`: the columns where it is folded.
  net(rows, nu, nv, m, { sharp = [], ...more } = {}) {
    const last = rows[0].length - 1, folds = [0, ...sharp, last], long = chords(rows.map(r => r)), ku = chords(rows[0].map((_, j) => rows.map(r => r[j])));
    for (let f = 0; f + 1 < folds.length; f++) {
      const part = rows.map(r => r.slice(folds[f], folds[f + 1] + 1)), kv = chords(part), share = long[folds[f + 1]] - long[folds[f]];
      const across = part.map(r => curve(r, kv));
      let at = -1, along;
      const cache = new Map();
      const sheet = (u, v) => { if (!cache.has(v)) cache.set(v, curve(across.map(c => c(v)), ku)); if (at !== v) { at = v; along = cache.get(v); } return along(u); };
      const all = rows.flat(), from = more.from || [0, 1, 2].map(k => all.reduce((s, p) => s + p[k], 0) / all.length);
      this.grid(sheet, span(0, 1, this.n(nu, 2)), span(0, 1, Math.max(1, Math.round(this.n(nv) * share * 1.15))), m, { ...more, from });
    }
  }

  /// A bar along points [x, y, z, radius, flatness across], rounded into a curve when `bend` asks for more steps.
  rod(points, m, { sides = 8, bend = 0, cap = true } = {}) {
    let path = points.map(p => [p[0], p[1], p[2], p[3], p[4] ?? p[3]]);
    if (bend) { const c = curve(path); path = span(0, 1, this.n(bend, 2)).map(c); }
    const count = Math.max(3, this.n(sides)), rings = [];
    let side = null;
    path.forEach((p, i) => {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], f = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      if (!side) side = unit(cross(Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], f));
      else { const k = side[0] * f[0] + side[1] * f[1] + side[2] * f[2]; side = unit([side[0] - f[0] * k, side[1] - f[1] * k, side[2] - f[2] * k]); }
      const up = cross(f, side);
      rings.push(Array.from({ length: count + 1 }, (_, k) => {
        const q = k / count * TAU, c = Math.cos(q), s = Math.sin(q), n = unit([0, 1, 2].map(d => side[d] * c / p[4] + up[d] * s / p[3]));
        return [p[0] + side[0] * c * p[4] + up[0] * s * p[3], p[1] + side[1] * c * p[4] + up[1] * s * p[3], p[2] + side[2] * c * p[4] + up[2] * s * p[3], ...n];
      }));
    });
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < count; k++) { this.tri(rings[i][k], rings[i + 1][k], rings[i + 1][k + 1], m); this.tri(rings[i][k], rings[i + 1][k + 1], rings[i][k + 1], m); }
    if (cap) for (const [ring, p, q] of [[rings[0], path[0], path[1]], [rings[rings.length - 1], path[path.length - 1], path[path.length - 2]]]) {
      const n = unit([p[0] - q[0], p[1] - q[1], p[2] - q[2]]), flat = r => [r[0], r[1], r[2], ...n];
      for (let k = 0; k < count; k++) this.tri([p[0], p[1], p[2], ...n], flat(ring[k]), flat(ring[k + 1]), m);
    }
  }

  /// Turned about an axle along z through (x, y): `profile` is [radius, z] from one side to the other; a point given twice is an edge.
  lathe(x, y, profile, m, sides = 28, from = 0, to = TAU) {
    const count = Math.max(5, this.n(sides)), n = profile.length, near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;
    const slope = (i, side) => {                                           // the normal just before (-1) or just after (1) a point
      const a = side < 0 ? profile[Math.max(0, i - 1)] : profile[i], b = side < 0 ? profile[i] : profile[Math.min(n - 1, i + 1)];
      return [b[1] - a[1], a[0] - b[0]];
    };
    const norm = i => { const s = [0, 0]; for (const side of [-1, 1]) { const g = slope(i, side), l = Math.hypot(...g); if (l > 1e-7) { s[0] += g[0] / l; s[1] += g[1] / l; } } const l = Math.hypot(...s) || 1; return [s[0] / l, s[1] / l]; };
    const at = (i, k) => { const q = from + (to - from) * k / count, [r, z] = profile[i], [a, b] = norm(i); return [x + Math.cos(q) * r, y + Math.sin(q) * r, z, Math.cos(q) * a, Math.sin(q) * a, b]; };
    for (let i = 0; i + 1 < n; i++) if (!near(profile[i], profile[i + 1])) for (let k = 0; k < count; k++) { this.tri(at(i, k), at(i + 1, k), at(i + 1, k + 1), m); this.tri(at(i, k), at(i + 1, k + 1), at(i, k + 1), m); }
  }

  /// A rounded lump of half sizes `r` about `c`: `square` 1 is an egg, towards 0.2 a box with soft edges. `turn`: about z.
  lump(c, r, m, { nu = 8, nv = 12, square = 1, turn = 0, yaw = 0 } = {}) {
    const p = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e), ct = Math.cos(turn), st = Math.sin(turn), cy = Math.cos(yaw), sy = Math.sin(yaw), inv = 2 - square;
    const place = ([x, y, z]) => { const a = x * ct - y * st, b = x * st + y * ct; return [a * cy - z * sy, b, a * sy + z * cy]; };
    const us = span(-Math.PI / 2, Math.PI / 2, Math.max(3, this.n(nu))), vs = span(0, TAU, Math.max(5, this.n(nv)));
    const rows = us.map(u => vs.map(v => {
      const cu = Math.cos(u), su = Math.sin(u), cv = Math.cos(v), sv = Math.sin(v), q = place([p(cu, square) * p(cv, square) * r[0], p(su, square) * r[1], p(cu, square) * p(sv, square) * r[2]]);
      return [c[0] + q[0], c[1] + q[1], c[2] + q[2], ...unit(place([p(cu, inv) * p(cv, inv) / r[0], p(su, inv) / r[1], p(cu, inv) * p(sv, inv) / r[2]]))];
    }));
    for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < vs.length; j++) { this.tri(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], m); this.tri(rows[i][j], rows[i + 1][j + 1], rows[i][j + 1], m); }
  }

  /// A plate cut to an outline in (x, y), from z0 to z1, its edges taken off by `bevel`. The outline is seen whole from its middle.
  plate(points, z0, z1, m, bevel = 0.006, steps = 0) {
    let ring = points;
    if (steps) { const c = curve([...points, points[0]]); ring = span(0, 1, this.n(steps, 6)).slice(0, -1).map(c); }
    const n = ring.length, mid = [ring.reduce((s, p) => s + p[0], 0) / n, ring.reduce((s, p) => s + p[1], 0) / n];
    const area = ring.reduce((s, p, i) => { const q = ring[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), way = Math.sign(area) || 1;
    const edge = i => { const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n]; return unit([(b[1] - a[1]) * way, (a[0] - b[0]) * way, 0]); };
    const lift = z1 > z0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = ring[i], b = ring[j], na = steps ? edge(i) : unit([(b[1] - a[1]) * way, (a[0] - b[0]) * way, 0]), nb = steps ? edge(j) : na;
      const into = (p, e) => [p[0] - e[0] * bevel, p[1] - e[1] * bevel];
      const A = into(a, na), B = into(b, nb), side = (p, z, e) => [p[0], p[1], z, ...e], round = (p, z, e, s) => [p[0], p[1], z, ...unit([e[0], e[1], s])];
      const ends = [[z0, -lift], [z1, lift]];
      this.tri(side(a, z0 + lift * bevel, na), side(b, z0 + lift * bevel, nb), side(b, z1 - lift * bevel, nb), m); this.tri(side(a, z0 + lift * bevel, na), side(b, z1 - lift * bevel, nb), side(a, z1 - lift * bevel, na), m);
      for (const [z, s] of ends) {
        const w = z - s * bevel;
        this.tri(round(a, w, na, s * 0.4), round(b, w, nb, s * 0.4), round(B, z, nb, s * 2.5), m); this.tri(round(a, w, na, s * 0.4), round(B, z, nb, s * 2.5), round(A, z, na, s * 2.5), m);
        this.tri([mid[0], mid[1], z, 0, 0, s], [A[0], A[1], z, 0, 0, s], [B[0], B[1], z, 0, 0, s], m);
      }
    }
  }

  /// A plain box, for what is hardly seen.
  box(x0, x1, y0, y1, z0, z1, m) {
    for (const [k, v, s] of [[0, x0, -1], [0, x1, 1], [1, y0, -1], [1, y1, 1], [2, z0, -1], [2, z1, 1]]) {
      const lo = [x0, y0, z0], hi = [x1, y1, z1], a = (k + 1) % 3, b = (k + 2) % 3, n = [0, 0, 0]; n[k] = s;
      const p = (i, j) => { const q = [0, 0, 0]; q[k] = v; q[a] = i ? hi[a] : lo[a]; q[b] = j ? hi[b] : lo[b]; return [...q, ...n]; };
      this.tri(p(0, 0), p(1, 0), p(1, 1), m); this.tri(p(0, 0), p(1, 1), p(0, 1), m);
    }
  }

  // ------------------------------------------------------------------------------ working on what is there

  /// The triangles since `from`, once more on the other side.
  mirror(from) {
    const flip = p => [p[0], p[1], -p[2], p[3], p[4], -p[5]];
    for (const { v, m, bone } of this.t.slice(from)) this.t.push({ v: [flip(v[0]), flip(v[2]), flip(v[1])], m, bone });
  }

  /// Splits the triangles since `from` along field(x, y, z) = 0 and puts those below 0 last: returns where they start.
  split(from, field) {
    const out = [], inn = [];
    const between = (a, b, fa, fb) => {
      let lo = 0, hi = 1, l = fa, h = fb, t = 0.5;
      for (let i = 0; i < 4; i++) {
        t = lo + (hi - lo) * clamp(l / (l - h), 0.05, 0.95);
        const f = field(mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t));
        if (Math.abs(f) < 2e-5) break;
        if ((f < 0) === (l < 0)) { lo = t; l = f; } else { hi = t; h = f; }
      }
      return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t), ...unit([mix(a[3], b[3], t), mix(a[4], b[4], t), mix(a[5], b[5], t)])];
    };
    for (const one of this.t.splice(from)) {
      const { v } = one, f = v.map(p => field(p[0], p[1], p[2])), low = f.map(x => x < 0), put = (inside, ...v) => (inside ? inn : out).push({ v, m: one.m, bone: one.bone });
      if (low[0] === low[1] && low[1] === low[2]) { (low[0] ? inn : out).push(one); continue; }
      const i = low[0] === low[1] ? 2 : low[1] === low[2] ? 0 : 1, j = (i + 1) % 3, k = (i + 2) % 3, a = v[i], b = v[j], c = v[k];       // a is alone on its side
      const p = between(a, b, f[i], f[j]), q = between(a, c, f[i], f[k]);
      put(low[i], a, p, q); put(!low[i], p, b, c); put(!low[i], p, c, q);
    }
    for (const one of out) this.t.push(one);
    const mark = this.t.length;
    for (const one of inn) this.t.push(one);
    return mark;
  }

  /// Halves the triangles since `from` that touch the field's inside until no edge is longer than `edge`: small things can then be cut there.
  refine(from, field, edge) {
    const done = [], work = this.t.splice(from);
    while (work.length) {
      const one = work.pop(), { v } = one, l = [0, 1, 2].map(i => Math.hypot(...[0, 1, 2].map(k => v[i][k] - v[(i + 1) % 3][k]))), i = l.indexOf(Math.max(...l));
      if (l[i] <= edge || Math.min(...v.map(p => field(p[0], p[1], p[2]))) > edge) { done.push(one); continue; }
      const a = v[i], b = v[(i + 1) % 3], c = v[(i + 2) % 3], m = [0, 1, 2].map(k => (a[k] + b[k]) / 2), n = unit([a[3] + b[3], a[4] + b[4], a[5] + b[5]]), h = [...m, ...n];
      work.push({ ...one, v: [a, h, c] }, { ...one, v: [h, b, c] });
    }
    for (const one of done) this.t.push(one);
  }

  /// What lies below 0 of the field becomes `m`, or goes when m is null.
  cut(from, field, m) {
    const mark = this.split(from, field);
    if (!m) this.t.length = mark; else for (let i = mark; i < this.t.length; i++) this.t[i].m = m;
    return mark;
  }

  /// A thin line along an outline: the gap round a door, the rubber round a window.
  seam(from, field, half, m) {
    const mark = this.split(from, (x, y, z) => field(x, y, z) - half);
    return this.cut(mark, (x, y, z) => -(field(x, y, z) + half), m);
  }

  /// One mesh: 24 bytes a vertex (position, normal, colour and kind, bone and shade), welded.
  pack(shade = () => 1) {
    const at = new Map(), index = new Uint32Array(this.t.length * 3), data = [];
    let n = 0;
    this.t.forEach(({ v, m, bone }, i) => v.forEach((p, k) => {
      const key = Math.round(p[0] * 4e3) + ',' + Math.round(p[1] * 4e3) + ',' + Math.round(p[2] * 4e3) + ',' + Math.round(p[3] * 24) + ',' + Math.round(p[4] * 24) + ',' + Math.round(p[5] * 24) + ',' + m.kind + m.rgb + bone;
      let id = at.get(key);
      if (id === undefined) { at.set(key, id = n++); data.push([p, m, bone]); }
      index[i * 3 + k] = id;
    }));
    const buffer = new ArrayBuffer(n * 24), f = new Float32Array(buffer), s = new Int8Array(buffer), b = new Uint8Array(buffer);
    data.forEach(([p, m, bone], i) => {
      f.set([p[0], p[1], p[2]], i * 6);
      s.set([p[3], p[4], p[5], 0].map(v => Math.round(clamp(v, -1, 1) * 127)), i * 24 + 12);
      b.set([...m.rgb.map(v => Math.round(clamp(v) * 255)), m.kind], i * 24 + 16);
      b.set([bone, Math.round(clamp(shade(p)) * 255), 0, 0], i * 24 + 20);
    });
    return { vertices: b, index };
  }
}
