// Authors the Island Story's own 3D models (people, boat, temple, market, offerings, rice terrace) as GLB files,
// then hands each one to prep_asset.mjs, which checks its budget and writes it with its licence line.
// Everything is modelled here from boxes, lofts and balls: no third-party mesh, texture or likeness.
//   node tools/make_models.mjs [names]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { BUDGETS, prep } from './prep_asset.mjs';
import { BUN, HEAD_SCALE, HEAD_Z, hairline, headAt, headOf, headUV, peopleAtlas, torsoUV } from './people_atlas.mjs';

const TAU = Math.PI * 2;
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// Palette slots: the colour of these vertices is chosen per copy at run time (0 keeps the model's own).
const SKIN = 1, TOP = 2, BOTTOM = 3, HAIR = 4, ACCENT = 5, WATER = 6;
// Regions of the pattern atlas: the u coordinate is region * 10 + repeats.
const GLOW = 7;                                       // lantern paper and bulbs, lit by evening
const FLAG = 8;                                       // cloth tinted per copy that waves; uv.y says how far
const PLAIN = 0, BATIK = 1, FLORAL = 2, POLENG = 3, BRICK = 4, WEAVE = 5;
const reps = n => Math.min(n, 9.9);                    // ten or more repeats would run into the next region
// Regions of the people's atlas (people_atlas.mjs): tiles 0 to 2 as above, creases, then the two unwraps.
const CREASE = 3, TORSO = 8, HEAD = 9;

// ------------------------------------------------------------------------------------------------ the mesh builder

class Mesh {
  constructor() { this.P = []; this.N = []; this.UV = []; this.C = []; this.J = []; this.W = []; this.I = []; }

  vertex(p, uv, paint, bind) {
    this.P.push(p); this.N.push([0, 0, 0]); this.UV.push(uv);
    this.C.push([...(paint.color || [1, 1, 1]), (paint.slot || 0) / 8]);
    this.J.push([bind[0], bind[1], 0, 0]); this.W.push([1 - bind[2], bind[2], 0, 0]);
    return this.P.length - 1;
  }

  /// A triangle whose face normal is turned away from `inside`, added into the normals of its corners.
  tri(a, b, c, inside) {
    let n = cross(sub(this.P[b], this.P[a]), sub(this.P[c], this.P[a]));
    if (Math.hypot(...n) < 1e-12) return;
    const centre = this.P[a].map((v, i) => (v + this.P[b][i] + this.P[c][i]) / 3);
    if (inside && dot(n, sub(centre, inside)) < 0) { [b, c] = [c, b]; n = n.map(v => -v); }
    this.I.push(a, b, c);
    for (const i of [a, b, c]) this.N[i] = add(this.N[i], n);
  }

  /// Elliptic rings {c, rx, rz, bind} joined into a tube; `caps` closes the ends.
  loft(rings, seg, paint, { caps = true, tile = [1, 1], region = PLAIN } = {}) {
    const rows = rings.map((r, j) => Array.from({ length: seg + 1 }, (_, i) => {
      const a = i / seg * TAU;
      return this.vertex([r.c[0] + Math.cos(a) * r.rx, r.c[1], r.c[2] + Math.sin(a) * r.rz],
        [region * 10 + i / seg * reps(tile[0]), j / Math.max(1, rings.length - 1) * tile[1]], r.paint || paint, r.bind || [0, 0, 0]);
    }));
    for (let j = 0; j + 1 < rings.length; j++) {
      const inside = rings[j].c.map((v, i) => (v + rings[j + 1].c[i]) / 2);
      for (let i = 0; i < seg; i++) {
        this.tri(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], inside);
        this.tri(rows[j][i], rows[j + 1][i + 1], rows[j + 1][i], inside);
      }
    }
    if (caps) for (const [j, other] of [[0, 1], [rings.length - 1, rings.length - 2]]) {
      const r = rings[j], mid = this.vertex(r.c, [region * 10 + 0.5, 0.5], r.paint || paint, r.bind || [0, 0, 0]);
      for (let i = 0; i < seg; i++) this.tri(mid, rows[j][i], rows[j][i + 1], rings[other].c);
    }
    return this;
  }

  /// An ellipsoid; `keep(centre)` may drop triangles (a hairline, a half ball).
  ball(c, r, paint, { seg = 10, rows = 7, bind = [0, 0, 0], keep = null, region = PLAIN } = {}) {
    const grid = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: seg + 1 }, (_, i) => {
      const t = j / rows * Math.PI, a = i / seg * TAU;
      return this.vertex([c[0] + Math.sin(t) * Math.cos(a) * r[0], c[1] + Math.cos(t) * r[1], c[2] + Math.sin(t) * Math.sin(a) * r[2]], [region * 10 + i / seg, j / rows], paint, bind);
    }));
    const put = (a, b, d) => { if (!keep || keep([0, 1, 2].map(k => (this.P[a][k] + this.P[b][k] + this.P[d][k]) / 3))) this.tri(a, b, d, c); };
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { put(grid[j][i], grid[j][i + 1], grid[j + 1][i + 1]); put(grid[j][i], grid[j + 1][i + 1], grid[j + 1][i]); }
    return this;
  }

  /// A box of size s centred on c, turned by `yaw`, each face with its own corners (crisp edges).
  box(c, s, paint, { yaw = 0, bind = [0, 0, 0], region = PLAIN, tile = 1 } = {}) {
    const turn = p => [c[0] + p[0] * Math.cos(yaw) + p[2] * Math.sin(yaw), c[1] + p[1], c[2] - p[0] * Math.sin(yaw) + p[2] * Math.cos(yaw)];
    for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
      const u = (axis + 1) % 3, v = (axis + 2) % 3;
      const corner = (i, j) => { const p = [0, 0, 0]; p[axis] = side * s[axis] / 2; p[u] = i * s[u] / 2; p[v] = j * s[v] / 2; return this.vertex(turn(p), [region * 10 + (i + 1) / 2 * reps(s[u] * tile), (j + 1) / 2 * s[v] * tile], paint, bind); };
      const q = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
      this.tri(q[0], q[1], q[2], c); this.tri(q[0], q[2], q[3], c);
    }
    return this;
  }

  /// A rod of radius r through `points`.
  rod(points, r, paint, seg = 6, bind = [0, 0, 0]) {
    for (let k = 0; k + 1 < points.length; k++) {
      const a = points[k], b = points[k + 1], d = unit(sub(b, a));
      const x = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), y = cross(d, x);
      const ring = p => Array.from({ length: seg }, (_, i) => { const t = i / seg * TAU; return this.vertex(add(p, [0, 1, 2].map(n => (x[n] * Math.cos(t) + y[n] * Math.sin(t)) * r)), [i / seg, k], paint, bind); });
      const lo = ring(a), hi = ring(b), mid = a.map((v, n) => (v + b[n]) / 2);
      for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; this.tri(lo[i], lo[j], hi[j], mid); this.tri(lo[i], hi[j], hi[i], mid); }
    }
    return this;
  }

  /// A round tube through `points`, one skin with soft light along its bends; `radii`: one, or one per point.
  tube(points, radii, paint, seg = 8, caps = true) {
    const at = i => (Array.isArray(radii) ? radii[i] : radii), n = points.length;
    let x = null;
    const rows = points.map((p, i) => {
      const d = unit(sub(points[Math.min(n - 1, i + 1)], points[Math.max(0, i - 1)]));
      x = unit(x ? sub(x, d.map(v => v * dot(x, d))) : cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
      const y = cross(d, x);
      return Array.from({ length: seg + 1 }, (_, k) => { const t = k / seg * TAU; return this.vertex(add(p, [0, 1, 2].map(j => (x[j] * Math.cos(t) + y[j] * Math.sin(t)) * at(i))), [k / seg, i], paint, [0, 0, 0]); });
    });
    for (let i = 0; i + 1 < n; i++) { const mid = points[i].map((v, j) => (v + points[i + 1][j]) / 2); for (let k = 0; k < seg; k++) { this.tri(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], mid); this.tri(rows[i][k], rows[i + 1][k + 1], rows[i + 1][k], mid); } }
    if (caps) for (const [i, o] of [[0, 1], [n - 1, n - 2]]) { const mid = this.vertex(points[i], [0.5, i], paint, [0, 0, 0]); for (let k = 0; k < seg; k++) this.tri(mid, rows[i][k], rows[i][k + 1], points[o]); }
    return this;
  }

  /// A curved sheet through rows of points, one skin, seen from both sides.
  skin(rows, paint, { region = PLAIN, tile = [1, 1] } = {}) {
    const id = rows.map((row, j) => row.map((p, i) => this.vertex(p, [region * 10 + i / (row.length - 1) * reps(tile[0]), j / (rows.length - 1) * tile[1]], paint, [0, 0, 0])));
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < rows[j].length; i++) { this.tri(id[j][i], id[j][i + 1], id[j + 1][i + 1]); this.tri(id[j][i], id[j + 1][i + 1], id[j + 1][i]); }
    return this;
  }

  /// A flat four-cornered sheet, seen from both sides.
  sheet(q, paint, { region = PLAIN, tile = 1, bind = [0, 0, 0] } = {}) {
    const i = q.map((p, k) => this.vertex(p, [region * 10 + (k === 1 || k === 2 ? reps(tile) : 0), k > 1 ? tile : 0], paint, bind));
    this.tri(i[0], i[1], i[2]); this.tri(i[0], i[2], i[3]);
    return this;
  }
}

// ------------------------------------------------------------------------------------------------ people

// hips, chest, head, right arm, right forearm, left arm, left forearm, right thigh, right shin, left thigh, left shin
const JOINTS = [[0, 0.93, 0], [0, 1.14, 0], [0, 1.49, 0], [0.2, 1.39, 0], [0.226, 1.1, 0], [-0.2, 1.39, 0], [-0.226, 1.1, 0], [0.09, 0.9, 0], [0.095, 0.49, 0], [-0.09, 0.9, 0], [-0.095, 0.49, 0]];
const PARENT = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9];
const skin = { slot: SKIN }, top = { slot: TOP }, bottom = { slot: BOTTOM }, hair = { slot: HAIR }, accent = { slot: ACCENT };
const shade = (slot, k) => ({ slot, color: [k, k, k] });

function torso(m, woman, seg) {
  const waist = y => (y < 1.02 ? [0, 0, 0] : y < 1.18 ? [0, 1, (y - 1.02) / 0.16] : [1, 1, 0]);
  const shape = woman ? [[0.92, 0.14, 0.095], [1.0, 0.112, 0.08], [1.08, 0.098, 0.072], [1.2, 0.125, 0.092], [1.29, 0.14, 0.11], [1.39, 0.16, 0.088], [1.44, 0.108, 0.07], [1.47, 0.055, 0.05]]
    : [[0.92, 0.132, 0.092], [1.0, 0.124, 0.088], [1.08, 0.12, 0.086], [1.2, 0.148, 0.102], [1.31, 0.178, 0.112], [1.4, 0.19, 0.098], [1.445, 0.128, 0.08], [1.475, 0.064, 0.057]];
  const first = m.P.length;
  m.loft(shape.map(([y, rx, rz]) => ({ c: [0, y, 0], rx, rz, bind: waist(y) })), seg, top, { caps: false });
  for (let i = first; i < m.P.length; i++) m.UV[i] = [TORSO * 10 + 0.75 + (i - first) % (seg + 1) / seg, torsoUV(m.P[i])[1]];
  const neck = woman ? 0.046 : 0.056;
  m.loft([[1.44, neck], [1.53, neck * 0.9]].map(([y, r]) => ({ c: [0, y, 0], rx: r, rz: r, bind: [1, 2, y > 1.5 ? 1 : 0.3] })), seg, skin, { caps: false });
  const sash = woman ? [1.02, 1.085] : [0.94, 1.0], wide = woman ? 0.116 : 0.135;
  m.loft(sash.map(y => ({ c: [0, y, 0], rx: wide, rz: wide * 0.74, bind: [0, 0, 0] })), seg, accent, { caps: false });
}

/// The far head: the same painted head on a plain ball, pushed out where there is hair.
function head(m, woman, seg) {
  const bind = [2, 2, 0], centre = headAt([0, 1.608, 0.002]);
  const ball = (at, size, around, rows) => {
    const first = m.P.length;
    m.ball(at, size.map(v => v * HEAD_SCALE), skin, { bind, seg: around, rows });
    for (let i = first; i < m.P.length; i++) {
      const q = headOf(m.P[i]);
      if (at === centre && q[1] > hairline(q, woman)) m.P[i] = m.P[i].map((v, k) => centre[k] + (v - centre[k]) * 1.09);
      m.UV[i] = [HEAD * 10 + 0.75 + (i - first) % (around + 1) / around, headUV(m.P[i])[1]];
    }
  };
  ball(centre, [0.09, 0.112, 0.097], seg + 4, seg);
  if (woman) ball(headAt(BUN.at), BUN.size, seg, 5);
}

function arm(m, side, upper, woman, seg) {
  const x = y => side * (y > 1.1 ? 0.2 + (1.39 - y) * 0.09 : 0.226 + (1.1 - y) * 0.035);
  const k = woman ? 0.88 : 1;
  const ring = (y, r, bind, paint) => ({ c: [x(y), y, 0], rx: r * k, rz: r * k, bind, paint });
  const sleeve = woman ? [top, top] : [top, skin];                              // a kebaya covers the whole arm
  m.loft([ring(1.415, 0.062, [1, upper, 0.55]), ring(1.33, 0.056, [upper, upper, 0]), ring(1.22, 0.049, [upper, upper, 0]), ring(1.13, 0.043, [upper, upper + 1, 0.25])], seg, sleeve[0], { region: woman ? FLORAL : CREASE, tile: [2, 2] });
  m.loft([ring(1.14, 0.043, [upper, upper + 1, 0.4]), ring(1.06, 0.046, [upper + 1, upper + 1, 0]), ring(0.95, 0.037, [upper + 1, upper + 1, 0]), ring(0.865, 0.029, [upper + 1, upper + 1, 0])], seg, woman ? top : skin, { region: woman ? FLORAL : PLAIN, tile: [2, 2] });
  m.ball([x(0.81), 0.81, -0.004], [0.026, 0.062, 0.036], skin, { bind: [upper + 1, upper + 1, 0], seg: 8, rows: 5 });
}

function leg(m, side, thigh, shorts, seg, hem) {
  const ring = (y, r, bind, paint) => ({ c: [side * (0.09 + (0.9 - y) * 0.012), y, 0], rx: r, rz: r * 1.04, bind, paint });
  const knee = [thigh, thigh + 1, 0.45];
  const under = hem !== undefined;                     // a sarong hides the leg above its hem: drawing it would show through
  if (!under) m.loft([ring(0.93, 0.084, [0, thigh, 0.6]), ring(0.78, 0.078, [thigh, thigh, 0]), ring(0.62, 0.063, [thigh, thigh, 0]), ring(0.5, 0.055, knee)], seg, skin);
  if (under && hem < 0.3) m.loft([ring(hem + 0.05, 0.042, [thigh + 1, thigh + 1, 0]), ring(0.07, 0.037, [thigh + 1, thigh + 1, 0])], seg, skin);
  else m.loft([ring(under ? hem + 0.06 : 0.51, 0.053, under ? [thigh + 1, thigh + 1, 0] : knee), ring(0.38, 0.059, [thigh + 1, thigh + 1, 0]), ring(0.2, 0.044, [thigh + 1, thigh + 1, 0]), ring(0.07, 0.037, [thigh + 1, thigh + 1, 0])], seg, skin);
  if (shorts) m.loft([ring(0.95, 0.092, [0, thigh, 0.3]), ring(0.82, 0.089, [thigh, thigh, 0]), ring(0.57, 0.074, [thigh, thigh, 0])], seg, bottom, { region: BATIK, tile: [2, 2] });
  const x = side * 0.1, bind = [thigh + 1, thigh + 1, 0];
  m.ball([x, 0.045, -0.04], [0.05, 0.036, 0.11], skin, { bind, seg: 8, rows: 5 });
  m.box([x, 0.012, -0.04], [0.106, 0.022, 0.235], { color: rgb('#4a3222') }, { bind });
}

/// The wrapped cloth: tied at the waist, it follows each leg more and more towards the hem.
function sarong(m, hem, seg) {
  const ring = y => {
    const down = Math.min(1, (0.98 - y) / 0.5), rx = 0.136 + Math.sin(down * Math.PI * 0.7) * 0.022 - down * 0.012;
    return { c: [0, y, 0], rx, rz: rx * 0.72, y };
  };
  const rings = [0.99, 0.9, 0.76, 0.6, 0.47, 0.34, hem].filter((y, i, all) => y >= hem && all.indexOf(y) === i).map(ring);
  const first = m.P.length;
  m.loft(rings, seg + 2, bottom, { caps: false, region: BATIK, tile: [5, 4] });
  for (let i = first; i < m.P.length; i++) {
    const [x, y] = m.P[i], down = Math.min(0.95, Math.max(0, (0.93 - y) / 0.3));
    const leg = x >= 0 ? (y < 0.45 ? 8 : 7) : (y < 0.45 ? 10 : 9), weight = down * Math.min(1, Math.abs(x) / 0.09 + 0.35);
    m.J[i] = [0, leg, 0, 0]; m.W[i] = [1 - weight, weight, 0, 0];
  }
}

// The people seen close are sculpted: overlapping soft shapes per part of the body, turned into one skin by
// surface nets, with smooth normals, joint weights and the shade of their own hollows. Far ones stay lofted.
const len = a => Math.hypot(...a);
const blob = (c, r) => {                                  // an ellipsoid (the usual distance bound)
  const d = p => { const q = p.map((v, i) => (v - c[i]) / r[i]), k0 = len(q), k1 = len(q.map((v, i) => v / r[i])); return k1 ? k0 * (k0 - 1) / k1 : -Math.min(...r); };
  d.box = [c.map((v, i) => v - r[i]), c.map((v, i) => v + r[i])];
  return d;
};
const limb = (a, b, ra, rb) => {                          // a tapered capsule
  const ab = sub(b, a), l2 = dot(ab, ab);
  const d = p => { const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2)); return len(sub(p, add(a, ab.map(v => v * t)))) - (ra + (rb - ra) * t); };
  const r = Math.max(ra, rb);
  d.box = [a.map((v, i) => Math.min(v, b[i]) - r), a.map((v, i) => Math.max(v, b[i]) + r)];
  return d;
};
const smin = (a, b, k) => { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h); };
const merged = (parts, k) => p => parts.reduce((v, part) => smin(v, part.d(p), k), 1e3);
const grad = (field, p) => unit([0, 1, 2].map(n => { const q = p.slice(), r = p.slice(); q[n] += 1e-4; r[n] -= 1e-4; return field(q) - field(r); }));

/// Surface nets: a vertex in every grid cell the surface crosses, a quad round every grid edge it cuts.
function nets(field, parts, h) {
  const lo = [0, 1, 2].map(i => Math.min(...parts.map(p => p.d.box[0][i])) - 1.5 * h);
  const n = lo.map((v, i) => Math.ceil((Math.max(...parts.map(p => p.d.box[1][i])) + 1.5 * h - v) / h) + 1);
  const at = (c) => c[0] + n[0] * (c[1] + n[1] * c[2]);
  const value = new Float64Array(n[0] * n[1] * n[2]);
  const each = (end, visit) => { for (let k = 0; k < n[2] - end; k++) for (let j = 0; j < n[1] - end; j++) for (let i = 0; i < n[0] - end; i++) visit([i, j, k]); };
  const place = c => c.map((v, i) => lo[i] + v * h);
  each(0, c => { value[at(c)] = field(place(c)) || -1e-9; });
  const cell = new Map(), points = [], quads = [];
  each(1, c => {
    const corner = b => [c[0] + (b & 1), c[1] + (b >> 1 & 1), c[2] + (b >> 2 & 1)];
    const sum = [0, 0, 0];
    let crossings = 0;
    for (let a = 0; a < 8; a++) for (const axis of [1, 2, 4]) {
      if (a & axis) continue;
      const p = corner(a), q = corner(a | axis), v = value[at(p)], w = value[at(q)];
      if ((v < 0) === (w < 0)) continue;
      const t = v / (v - w), x = place(p), y = place(q);
      for (let i = 0; i < 3; i++) sum[i] += x[i] + (y[i] - x[i]) * t;
      crossings++;
    }
    if (crossings) { cell.set(at(c), points.length); points.push(sum.map(v => v / crossings)); }
  });
  each(1, c => {
    for (let axis = 0; axis < 3; axis++) {
      const next = c.slice(); next[axis]++;
      const u = (axis + 1) % 3, v = (axis + 2) % 3;
      if (!c[u] || !c[v] || (value[at(c)] < 0) === (value[at(next)] < 0)) continue;
      quads.push([[1, 1], [0, 1], [0, 0], [1, 0]].map(([du, dv]) => { const q = c.slice(); q[u] -= du; q[v] -= dv; return cell.get(at(q)); }));
    }
  });
  return { points, quads };
}

/// One part of a body as a skin. `paint(point)` says what each triangle wears; `whole` is the entire body,
/// for the shade in its folds.
function skinned(m, parts, h, k, paint, whole) {
  const field = merged(parts, k), { points, quads } = nets(field, parts, h);
  const corners = points.map(raw => {
    let p = raw;
    for (let i = 0; i < 2; i++) { const g = grad(field, p), d = field(p); p = p.map((v, n) => v - g[n] * d); }
    const normal = grad(field, p), distances = parts.map(part => part.d(p)), best = Math.min(...distances), share = new Map();
    parts.forEach((part, i) => { const near = Math.exp(-(distances[i] - best) / 0.018); for (const [joint, w] of part.bind(p)) share.set(joint, (share.get(joint) || 0) + near * w); });
    const [first, second] = [...share].sort((a, b) => b[1] - a[1]);
    let hidden = 0;
    for (const [d, weight] of [[0.02, 0.3], [0.055, 0.26]]) hidden += weight * Math.max(0, d - whole(add(p, normal.map(v => v * d)))) / d;
    return { p, normal, shade: 1 - Math.min(0.42, hidden), bind: second ? [first[0], second[0], second[1] / (first[1] + second[1])] : [first[0], first[0], 0] };
  });
  const made = new Map();
  for (const quad of quads) {
    if (quad.includes(undefined)) continue;
    const across = (a, b) => len(sub(corners[a].p, corners[b].p));
    const split = across(quad[0], quad[2]) <= across(quad[1], quad[3]) ? [[0, 1, 2], [0, 2, 3]] : [[1, 2, 3], [1, 3, 0]];
    for (const picks of split) {
      let tri = picks.map(i => quad[i]);
      const [a, b, c] = tri.map(i => corners[i].p), face = cross(sub(b, a), sub(c, a));
      if (dot(face, tri.map(i => corners[i].normal).reduce(add)) < 0) tri = [tri[0], tri[2], tri[1]];
      const middle = [0, 1, 2].map(n => (a[n] + b[n] + c[n]) / 3), wear = paint(middle), { region = PLAIN, around = 1, up = 1, axis = [0, 0] } = wear;
      const project = region === HEAD ? headUV : region === TORSO ? torsoUV : null;
      const turns = tri.map(i => project ? project(corners[i].p)[0] : region === PLAIN ? 0.5 : (Math.atan2(corners[i].p[2] - axis[1], corners[i].p[0] - axis[0]) / TAU + 0.5) * around);
      const wraps = region !== PLAIN && Math.max(...turns) - Math.min(...turns) > around / 2;       // the pattern's seam
      m.I.push(...tri.map((i, n) => {
        const at = corners[i], shift = wraps && turns[n] < around / 2 ? around : 0, key = i + '|' + wear.slot + '|' + region + '|' + shift;
        if (!made.has(key)) {
          const tone = (wear.color || [1, 1, 1]).map(v => v * at.shade);
          made.set(key, m.vertex(at.p, [region * 10 + turns[n] + shift, project ? project(at.p)[1] : region === PLAIN ? 0.5 : at.p[1] * up], { slot: wear.slot, color: tone }, at.bind));
          m.N[made.get(key)] = at.normal.slice();
        }
        return made.get(key);
      }));
    }
  }
}

const to = joint => () => [[joint, 1]];
const part = (d, bind) => ({ d, bind });

/// The head as one surface: skull, jaw, nose, neck and ears with the hair grown into them, so that no second
/// shell lets the skin through. Given in the skeleton's space, a little larger than it was drawn (HEAD_SCALE).
function headField(woman) {
  const ball = (c, r) => blob(headAt(c), r.map(v => v * HEAD_SCALE));
  const tube = (a, b, ra, rb) => limb(headAt(a), headAt(b), ra * HEAD_SCALE, rb * HEAD_SCALE);
  const neck = woman ? 0.039 : 0.047;
  const bare = [ball([0, 1.624, 0.006], [0.091, 0.102, 0.098]), ball([0, 1.573, -0.02], [woman ? 0.059 : 0.067, 0.056, 0.069]),
    tube([0, 1.61, -0.088], [0, 1.586, -0.103], 0.008, 0.012), tube([0, 1.49, 0.004], [0, 1.57, 0], neck - 0.002, neck),
    ...[1, -1].map(s => ball([s * 0.087, 1.6, 0.008], [0.013, 0.027, 0.018]))].map(d => ({ d }));
  const shell = ball([0, 1.631, 0.01], [0.101, 0.109, 0.105]);
  const cap = p => { const q = headOf(p); return Math.max(shell(p), (hairline(q, woman) - q[1]) * HEAD_SCALE); };
  cap.box = shell.box;
  const hair = [{ d: cap }, ...(woman ? [{ d: ball(BUN.at, BUN.size) }] : [])];
  const skull = merged(bare, 0.018), locks = merged(hair, 0.012);
  const d = p => smin(skull(p), locks(p), 0.007);
  const boxes = [...bare, ...hair].map(q => q.d.box);
  d.box = [0, 1].map(side => [0, 1, 2].map(i => (side ? Math.max : Math.min)(...boxes.map(b => b[side][i]))));
  return d;
}

function bodyParts(kind) {
  const woman = kind === 'woman', hem = woman ? 0.13 : kind === 'man' ? 0.34 : undefined, k = woman ? 0.9 : 1;
  const waist = p => { const f = Math.max(0, Math.min(1, (p[1] - 1.02) / 0.16)); return [[0, 1 - f], [1, f]]; };
  const body = [
    part(blob([0, 0.945, 0], hem !== undefined ? [0.11, 0.07, 0.072] : woman ? [0.138, 0.092, 0.097] : [0.134, 0.09, 0.094]), to(0)),
    part(blob([0, 1.075, 0], woman ? [0.11, 0.13, 0.08] : [0.138, 0.145, 0.092]), waist),
    part(blob([0, 1.262, woman ? -0.004 : 0], woman ? [0.138, 0.142, 0.1] : [0.164, 0.168, 0.098]), to(1)),
    part(limb([woman ? -0.11 : -0.138, 1.37, 0], [woman ? 0.11 : 0.138, 1.37, 0], 0.062, 0.062), to(1)),
    ...[1, -1].map(s => part(limb([s * 0.12, 1.385, 0.006], [0, 1.462, 0.012], 0.04 * k, 0.044 * k), to(1))),
    part(limb([0, 1.41, 0], [0, 1.53, 0.004], woman ? 0.048 : 0.058, woman ? 0.042 : 0.05), p => p[1] > 1.49 ? [[2, 1]] : [[1, 0.65], [2, 0.35]]),
  ];
  for (const [side, thigh] of [[1, 7], [-1, 9]]) {
    const start = hem !== undefined ? Math.max(hem + 0.06, 0.12) : 0.5;
    if (hem === undefined) body.push(part(limb([side * 0.078, 0.9, 0], [side * 0.096, 0.5, 0], 0.082, 0.062), p => p[1] > 0.86 ? [[0, 0.45], [thigh, 0.55]] : [[thigh, 1]]));
    body.push(part(limb([side * 0.096, start, 0], [side * 0.1, 0.085, 0.004], (hem !== undefined && hem < 0.3 ? 0.047 : 0.062) * k, 0.041 * k), to(thigh + 1)));
    if (hem === undefined) body.push(part(blob([side * 0.099, 0.37, 0.014], [0.061, 0.12, 0.065]), to(thigh + 1)));
    body.push(part(blob([side * 0.1, 0.047, -0.04], [0.051, 0.038, 0.112]), to(thigh + 1)));
  }
  return body;
}

function armParts(woman) {
  const k = woman ? 0.86 : 1;
  return [[1, 3], [-1, 5]].map(([side, upper]) => [
    part(blob([side * (woman ? 0.166 : 0.184), 1.352, 0], [0.059 * k, 0.07 * k, 0.059 * k]), () => [[1, 0.35], [upper, 0.65]]),
    part(limb([side * (woman ? 0.176 : 0.196), 1.35, 0], [side * 0.226, 1.1, 0], 0.055 * k, 0.045 * k), to(upper)),
    part(limb([side * 0.226, 1.1, 0], [side * 0.233, 0.875, -0.003], 0.049 * k, 0.031 * k), to(upper + 1)),
    part(blob([side * 0.228, 1.045, 0.002], [0.043 * k, 0.082 * k, 0.045 * k]), to(upper + 1)),
  ]);
}

/// A rod whose radius changes from point to point, closed at its far end.
function taper(m, points, radii, seg, paint, bind) {
  let last;
  points.forEach((p, k) => {
    const d = unit(sub(points[Math.min(k + 1, points.length - 1)], points[Math.max(k - 1, 0)]));
    const x = unit(cross(d, [0, 0, 1])), y = cross(d, x);
    const ring = Array.from({ length: seg }, (_, i) => { const t = i / seg * TAU; return m.vertex(add(p, [0, 1, 2].map(n => (x[n] * Math.cos(t) + y[n] * Math.sin(t)) * radii[k])), [0, 0.5], paint, bind); });
    if (last) { const mid = p.map((v, n) => (v + points[k - 1][n]) / 2); for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; m.tri(last[i], last[j], ring[j], mid); m.tri(last[i], ring[j], ring[i], mid); } }
    last = ring;
  });
  const n = points.length - 1, tip = m.vertex(add(points[n], unit(sub(points[n], points[n - 1])).map(v => v * radii[n])), [0, 0.5], paint, bind);
  for (let i = 0; i < seg; i++) m.tri(tip, last[i], last[(i + 1) % seg], points[n - 1]);
}

/// A hand hanging palm inwards: the palm, four fingers a little curled and the thumb, so that the outline reads.
function hand(m, side, upper, woman) {
  const k = woman ? 0.9 : 1, bind = [upper + 1, upper + 1, 0], flesh = { slot: SKIN, color: [0.97, 0.97, 0.97] };
  const x = side * 0.234;
  m.loft([[0.885, 0.023, 0.028], [0.85, 0.019, 0.043], [0.812, 0.015, 0.041]].map(([y, rx, rz]) => ({ c: [x, y, -0.003], rx: rx * k, rz: rz * k, bind })), 8, flesh);
  [[-0.03, 0.066], [-0.01, 0.074], [0.01, 0.07], [0.029, 0.055]].forEach(([z, long]) => {
    const root = [x, 0.816, -0.003 + z * k];
    taper(m, [root, add(root, [-side * 0.005, -long * 0.55 * k, z * 0.06]), add(root, [-side * 0.02, -long * k, z * 0.1])], [0.0097 * k, 0.0086 * k, 0.0062 * k], 4, flesh, bind);
  });
  taper(m, [[x - side * 0.006, 0.858, -0.03 * k], [x - side * 0.012, 0.828, -0.053 * k], [x - side * 0.018, 0.8, -0.056 * k]], [0.0138 * k, 0.011 * k, 0.0072 * k], 5, flesh, bind);
}

/// Shade where the body nears the ground, baked into its colours.
function footing(mesh) {
  mesh.P.forEach((p, i) => {
    const k = 0.7 + 0.3 * Math.min(1, Math.max(0, p[1] / 0.3));
    for (let n = 0; n < 3; n++) mesh.C[i][n] *= k;
  });
  return mesh;
}

function sculpt(kind) {
  const m = new Mesh(), woman = kind === 'woman', shorts = kind === 'man_shorts', hem = woman ? 0.13 : kind === 'man' ? 0.34 : undefined;
  const body = bodyParts(kind), arms = armParts(woman), skull = headField(woman);
  const whole = p => Math.min(skull(p), ...[body, ...arms].map(group => merged(group, 0.028)(p)));

  skinned(m, body, 0.0345, 0.034, p => {
    if (p[1] > 1.455) return skin;
    if (p[1] > 0.985) return { slot: TOP, region: TORSO };
    if (shorts && p[1] > 0.56) return { slot: BOTTOM, region: BATIK, around: 4, up: 3 };
    if (hem !== undefined && p[1] > 0.6) return bottom;
    return skin;
  }, whole);
  arms.forEach((arm, i) => skinned(m, arm, 0.025, 0.022, p => {
    const sleeve = { slot: TOP, around: 2, up: 4, axis: [i ? -0.22 : 0.22, 0] };
    if (woman) return p[1] > 0.885 ? { ...sleeve, region: FLORAL } : skin;
    return p[1] > 1.18 ? { ...sleeve, region: CREASE } : skin;
  }, whole));
  hand(m, 1, 3, woman); hand(m, -1, 5, woman);
  skinned(m, [part(skull, to(2))], 0.0163, 0.01, () => ({ slot: SKIN, region: HEAD }), whole);

  // hems, turned over where cloth ends on skin: they also hide the steps of the colour change
  const hemline = (x, y, r, joint, paint) => m.loft([-0.014, 0.014].map(d => ({ c: [x, y + d, 0], rx: r, rz: r * 1.03, bind: [joint, joint, 0] })), 14, paint, { caps: false });
  m.loft([1.448, 1.47].map(y => ({ c: [0, y, 0.008], rx: woman ? 0.052 : 0.062, rz: woman ? 0.05 : 0.06, bind: [1, 1, 0] })), 14, woman ? accent : top, { caps: false });
  for (const [side, upper, thigh] of [[1, 3, 7], [-1, 5, 9]]) {
    if (!woman) hemline(side * 0.218, 1.18, 0.0535, upper, top);
    if (shorts) hemline(side * 0.0933, 0.565, 0.0685, thigh, bottom);
  }
  const sash = woman ? [1.02, 1.085] : [0.95, 1.01], wide = woman ? 0.121 : shorts ? 0.136 : 0.132;
  m.loft(sash.map(y => ({ c: [0, y, 0], rx: wide, rz: wide * 0.75, bind: [0, 0, 0] })), 24, accent, { caps: false });
  for (const [side, thigh] of [[1, 7], [-1, 9]]) m.box([side * 0.1, 0.01, -0.042], [0.097, 0.018, 0.226], { color: rgb('#8a623e') }, { bind: [thigh + 1, thigh + 1, 0] });
  if (hem !== undefined) sarong(m, hem, 20);
  if (m.I.length / 3 > BUDGETS.character.triangles) throw new Error(`${kind}: ${m.I.length / 3} triangles, over the budget a sculpted body must fit as it is`);
  return footing(m);
}

function person(kind, seg) {
  if (seg > 12) return sculpt(kind);
  const m = new Mesh(), woman = kind === 'woman';
  torso(m, woman, seg);
  for (const [side, upper] of [[1, 3], [-1, 5]]) m.ball([side * (woman ? 0.164 : 0.186), 1.37, 0], [0.062, 0.06, 0.06], top, { bind: [1, upper, 0.5], seg: seg - 4, rows: Math.round(seg / 3), region: woman ? FLORAL : PLAIN });
  head(m, woman, seg);
  arm(m, 1, 3, woman, seg - 3); arm(m, -1, 5, woman, seg - 3);
  const hem = kind === 'woman' ? 0.13 : kind === 'man' ? 0.34 : undefined;
  leg(m, 1, 7, kind === 'man_shorts', seg - 3, hem); leg(m, -1, 9, kind === 'man_shorts', seg - 3, hem);
  if (hem !== undefined) sarong(m, hem, seg);
  return footing(m);
}

// ------------------------------------------------------------------------------------------------ their movements
// Each clip is a pose as a function of the phase 0..2π: joint -> [x, y, z] rotation, and how high the hips are.
// The model faces -z: a positive x rotation swings a hanging limb forwards; a positive z raises the right arm.

function walkLegs(p, out) {
  for (const [thigh, at] of [[7, p], [9, p + Math.PI]]) { out[thigh] = [0.4 * Math.sin(at), 0, 0]; out[thigh + 1] = [-0.62 * Math.max(0, Math.cos(at)), 0, 0]; }
  return 0.93 + 0.018 * Math.cos(2 * p);
}

const CLIPS = {
  idle: [3.2, (p, o) => { o[1] = [0.015 * Math.sin(p), 0, 0]; o[2] = [0, 0.12 * Math.sin(p), 0]; o[3] = [0.02, 0, 0.07]; o[5] = [0.02, 0, -0.07]; o[4] = [0.14, 0, 0]; o[6] = [0.14, 0, 0]; return 0.93; }],
  walk: [1.15, (p, o) => { const y = walkLegs(p, o); o[3] = [-0.34 * Math.sin(p), 0, 0.06]; o[5] = [0.34 * Math.sin(p), 0, -0.06]; o[4] = [0.28, 0, 0]; o[6] = [0.28, 0, 0]; o[1] = [-0.04, 0.05 * Math.sin(p), 0]; return y; }],
  talk: [1.7, (p, o) => { o[2] = [0.07 * Math.sin(2 * p), 0.06 * Math.sin(p), 0]; o[3] = [0.32, 0, 0.1]; o[4] = [1.15 + 0.3 * Math.sin(2 * p), 0, 0]; o[5] = [0.1, 0, -0.08]; o[6] = [0.3 + 0.1 * Math.sin(p), 0, 0]; return 0.93; }],
  wave: [1.1, (p, o) => { o[3] = [0.1, 0, 2.35]; o[4] = [0, 0, 0.45 + 0.4 * Math.sin(p * 2)]; o[5] = [0, 0, -0.07]; o[6] = [0.15, 0, 0]; o[2] = [0, 0, 0.06]; return 0.93; }],
  work: [2.4, (p, o) => { o[1] = [-0.4 - 0.06 * Math.sin(p), 0, 0]; o[2] = [-0.12, 0, 0]; o[3] = [0.85 + 0.22 * Math.sin(p), 0, 0.05]; o[4] = [0.55, 0, 0]; o[5] = [0.7 - 0.18 * Math.sin(p), 0, -0.05]; o[6] = [0.65, 0, 0]; o[7] = [0.12, 0, 0]; o[8] = [-0.2, 0, 0]; o[9] = [0.12, 0, 0]; o[10] = [-0.2, 0, 0]; return 0.91; }],
  sit: [2.6, (p, o) => { o[7] = [1.45, 0, 0.1]; o[9] = [1.45, 0, -0.1]; o[8] = [-1.5, 0, 0]; o[10] = [-1.5, 0, 0]; o[1] = [-0.2 - 0.03 * Math.sin(p), 0, 0]; o[2] = [-0.2, 0.1 * Math.sin(p * 0.5), 0]; o[3] = [0.55 + 0.12 * Math.sin(p * 2), 0, 0]; o[4] = [1.0, 0, -0.35]; o[5] = [0.55, 0, 0]; o[6] = [1.0 + 0.15 * Math.sin(p), 0, 0.35]; return 0.5; }],
  idle2: [4.1, (p, o) => { o[1] = [0.012 * Math.sin(p), 0, 0.035]; o[2] = [0.02, -0.22 + 0.16 * Math.sin(p), -0.04]; o[3] = [0.03, 0, 0.09]; o[4] = [0.18, 0, 0]; o[5] = [0.1, 0, -0.34]; o[6] = [0.35, 0, 0.72]; o[7] = [0, 0, 0.035]; o[9] = [0.09, 0, -0.03]; o[10] = [-0.14, 0, 0]; return 0.928; }],
  idle3: [5.3, (p, o) => { o[1] = [-0.02 + 0.018 * Math.sin(2 * p), 0.06 * Math.sin(p), 0]; o[2] = [0.05 * Math.sin(2 * p), 0.55 * Math.sin(p), 0]; o[3] = [-0.22, 0, 0.1]; o[4] = [0.12, 0, -0.45]; o[5] = [-0.22, 0, -0.1]; o[6] = [0.12, 0, 0.45]; return 0.93; }],
  walk2: [1.15, (p, o) => { const y = walkLegs(p, o); o[3] = [-0.22 * Math.sin(p) + 0.05, 0, 0.12]; o[5] = [0.24 * Math.sin(p), 0, -0.1]; o[4] = [0.5, 0, 0]; o[6] = [0.14, 0, 0]; o[1] = [-0.08, 0.08 * Math.sin(p), 0.02 * Math.sin(p)]; o[2] = [0.06, -0.05 * Math.sin(p), 0]; return y; }],
  carry: [1.25, (p, o) => { const y = walkLegs(p, o); o[7] = [o[7][0] * 0.7, 0, 0]; o[9] = [o[9][0] * 0.7, 0, 0]; o[3] = [0.15, 0, 2.35]; o[4] = [0, 0, 1.45]; o[5] = [0.2 * Math.sin(p), 0, -0.07]; o[6] = [0.22, 0, 0]; return 0.93 + (y - 0.93) * 0.5; }],
};

const quat = ([x, y, z]) => {                                  // x first, then y, then z
  const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const axis = (i, t) => { const q = [0, 0, 0, Math.cos(t / 2)]; q[i] = Math.sin(t / 2); return q; };
  return mul(axis(2, z), mul(axis(1, y), axis(0, x)));
};

// ------------------------------------------------------------------------------------------------ things

const wood = { color: rgb('#8a5a33') }, dark = { color: rgb('#4a2f1d') }, bamboo = { color: rgb('#c9a35c') };
const brick = { color: rgb('#c0603f') }, stone = { color: rgb('#9a938a') }, gold = { color: rgb('#f0b62c') }, leaf = { color: rgb('#3f8f3a') };

/// A smooth line through `points`, `n` steps between two of them (Catmull-Rom).
const curve = (points, n) => points.slice(0, -1).flatMap((b, i) => {
  const a = points[i - 1] || b, c = points[i + 1], d = points[i + 2] || c;
  return Array.from({ length: n + (i === points.length - 2 ? 1 : 0) }, (_, k) => { const t = k / n; return b.map((v, j) => 0.5 * (2 * v + (c[j] - a[j]) * t + (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * t * t + (3 * v - a[j] - 3 * c[j] + d[j]) * t ** 3)); });
});

/// A jukung: a narrow round-bellied hull painted in bands, with its eyes, two bamboo floats on bowed arms, a mast and a
/// striped sail filled by the wind.
function jukung() {
  const m = new Mesh(), white = { color: rgb('#f3ecd8') }, red = { color: rgb('#c9402f') }, blue = { color: rgb('#2e6db0') }, yellow = { color: rgb('#f2b830') }, black = { color: rgb('#1f1a18') }, long = 24;
  const at = t => ({ z: -3.5 + t * 7, w: 0.44 * Math.pow(Math.max(0, Math.sin(Math.PI * (0.004 + t * 0.992))), 0.62), up: Math.pow(Math.abs(t - 0.5) * 2, 3) * 0.45 });
  const wide = y => 1.03 * Math.sqrt(1 - (1 - Math.min(1, y / 0.47)) ** 2.6), hull = (t, y, s, out = 0) => { const q = at(t); return [s * (q.w * wide(y) + out), y + q.up, q.z]; };
  for (const s of [-1, 1]) {
    for (const [from, to, rows, paint, region] of [[0.002, 0.14, 4, blue, PLAIN], [0.14, 0.3, 2, white, FLORAL], [0.3, 0.4, 2, yellow, PLAIN], [0.4, 0.47, 2, red, PLAIN]])
      m.skin(Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: long + 1 }, (_, k) => hull(k / long, from + (to - from) * j / rows, s))), paint, { region, tile: [region === FLORAL ? 9 : 1, 1] });
    m.tube(Array.from({ length: long / 2 + 1 }, (_, k) => hull(k / long * 2, 0.475, s)), 0.026, white, 6);
    const eye = (t0, y0, rt, ry, out, paint) => m.skin(Array.from({ length: 4 }, (_, j) => Array.from({ length: 15 }, (_, k) => { const a = k / 14 * TAU, f = j / 3; return hull(t0 + Math.cos(a) * rt * f, y0 + Math.sin(a) * ry * f, s, out + 0.006 * (1 - f)); })), paint);
    eye(0.115, 0.33, 0.026, 0.085, 0.004, white); eye(0.112, 0.33, 0.013, 0.05, 0.009, black); eye(0.108, 0.35, 0.004, 0.014, 0.014, white);      // the eye that sees the wave first
  }
  m.skin(Array.from({ length: 3 }, (_, j) => Array.from({ length: 15 }, (_, k) => { const q = at(k / 14); return [(j / 4 * 2 - 1) * q.w * wide(0.14) * 0.97, 0.14 + q.up, q.z]; })), wood, { region: WEAVE, tile: [9, 2] });
  m.tube(curve([[0, 0.78, -3.3], [0, 1.02, -3.62], [0, 1.34, -3.76], [0, 1.5, -3.6], [0, 1.52, -3.42]], 5), Array.from({ length: 21 }, (_, i) => 0.1 - 0.035 * i / 20), red, 10);
  m.ball([0, 1.53, -3.4], [0.09, 0.1, 0.13], yellow, { seg: 12, rows: 8 }); m.tube([[0, 1.52, -3.29], [0, 1.49, -3.16], [0, 1.44, -3.08]], [0.05, 0.035, 0.008], yellow, 8);      // a fish's head at the prow
  m.tube(curve([[0, 0.75, 3.3], [0, 0.98, 3.62], [0, 1.24, 3.8]], 5), Array.from({ length: 11 }, (_, i) => 0.085 - 0.045 * i / 10), blue, 10);
  for (const s of [-1, 1]) {
    for (const z of [-1.5, 1.6]) {
      const arm = curve([[0, 0.5, z], [s * 0.55, 0.77, z], [s * 1.15, 0.79, z], [s * 1.7, 0.52, z], [s * 2.1, 0.13, z]], 5), cut = [0, 8, 14, 20];
      cut.slice(0, -1).forEach((c, i) => m.tube(arm.slice(c, cut[i + 1] + 1), arm.slice(c, cut[i + 1] + 1).map((_, k) => 0.056 - 0.001 * (c + k)), i === 1 ? white : red, 8));
      for (const dz of [-0.03, 0.03]) m.tube(Array.from({ length: 9 }, (_, k) => { const a = k / 8 * TAU; return [s * 2.1 + Math.cos(a) * 0.094, 0.09 + Math.sin(a) * 0.092, z + dz]; }), 0.012, dark, 3, false);      // lashed with cord
    }
    m.tube(curve([[s * 2.1, 0.28, -2.95], [s * 2.1, 0.1, -2.4], [s * 2.1, 0.08, 0], [s * 2.1, 0.09, 2.3], [s * 2.1, 0.3, 2.95]], 5), 0.083, bamboo, 10);
  }
  for (const z of [-0.78, 0.43, 1.9]) m.box([0, 0.5, z], [0.82, 0.05, 0.28], wood, { region: WEAVE });
  m.tube([[0, 0.2, -1.5], [0, 2.1, -1.4], [0, 4.0, -1.3]], [0.052, 0.045, 0.03], bamboo, 10);
  m.tube([[0.02, 1.68, -1.45], [0.02, 2.02, 0.62]], [0.034, 0.024], bamboo, 8);
  const luff = [0.03, 1.73, -1.38], head = [0.03, 3.9, -1.3], clew = [0.03, 2.05, 0.56], mix = (a, b, t) => a.map((v, j) => v + (b[j] - v) * t);
  for (let i = 0; i < 5; i++) m.skin(Array.from({ length: 4 }, (_, r) => { const up = (i + r / 3) / 5; return Array.from({ length: 9 }, (_, k) => { const q = k / 8, p = mix(mix(luff, head, up), mix(clew, head, up), q); p[0] += 0.34 * Math.sin(Math.PI * q) * (1 - up) ** 0.7 * (0.25 + Math.min(1, up * 3) * 0.75); return p; }); }), i % 2 ? white : accent);
  m.ball([0, 0.42, 2.45], [0.24, 0.26, 0.24], { color: rgb('#c49a55') }, { seg: 18, rows: 10, region: WEAVE });
  return m;
}

/// The same boat drawn up on a quiet beach: a colour of its own (the accent) under flowers of that colour, its sail rolled round
/// the two spars and laid along the boat, the mast left standing. `fine`: seen close to; else what is left of it forty metres off.
function beached(fine) {
  const m = new Mesh(), own = { slot: ACCENT }, white = { color: rgb('#f3ecd8') }, yellow = { color: rgb('#f2b830') }, black = { color: rgb('#1f1a18') }, long = fine ? 16 : 7, n = (a, b) => (fine ? a : b);
  const at = t => ({ z: -3.5 + t * 7, w: 0.44 * Math.pow(Math.max(0, Math.sin(Math.PI * (0.004 + t * 0.992))), 0.62), up: Math.pow(Math.abs(t - 0.5) * 2, 3) * 0.45 });
  const wide = y => 1.03 * Math.sqrt(1 - (1 - Math.min(1, y / 0.47)) ** 2.6), hull = (t, y, s, out = 0) => { const q = at(t); return [s * (q.w * wide(y) + out), y + q.up, q.z]; };
  for (const s of [-1, 1]) {
    for (const [from, to, rows, paint, region] of fine ? [[0.002, 0.15, 3, own, PLAIN], [0.15, 0.3, 1, white, FLORAL], [0.3, 0.36, 1, yellow, PLAIN], [0.36, 0.47, 1, own, PLAIN]] : [[0.002, 0.15, 2, own, PLAIN], [0.15, 0.36, 1, white, PLAIN], [0.36, 0.47, 1, own, PLAIN]])
      m.skin(Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: long + 1 }, (_, k) => hull(k / long, from + (to - from) * j / rows, s))), paint, { region, tile: [region === FLORAL ? 9 : 1, 1] });
    if (fine) {
      m.tube(Array.from({ length: 9 }, (_, k) => hull(k / 8, 0.475, s)), 0.028, white, 5);
      const eye = (t0, y0, rt, ry, out, paint) => m.skin(Array.from({ length: 3 }, (_, j) => Array.from({ length: 11 }, (_, k) => { const a = k / 10 * TAU, f = j / 2; return hull(t0 + Math.cos(a) * rt * f, y0 + Math.sin(a) * ry * f, s, out + 0.006 * (1 - f)); })), paint);
      eye(0.115, 0.33, 0.026, 0.085, 0.004, white); eye(0.112, 0.33, 0.013, 0.05, 0.009, black);
    }
  }
  m.skin(Array.from({ length: n(3, 2) }, (_, j) => Array.from({ length: n(9, 5) }, (_, k) => { const q = at(k / n(8, 4)); return [(j / n(2, 1) * 2 - 1) * q.w * wide(0.14) * 0.97, 0.14 + q.up, q.z]; })), wood, { region: fine ? WEAVE : PLAIN, tile: [9, 2] });
  const prow = curve([[0, 0.78, -3.3], [0, 1.02, -3.62], [0, 1.34, -3.76], [0, 1.5, -3.6], [0, 1.52, -3.42]], n(3, 1)), stern = curve([[0, 0.75, 3.3], [0, 0.98, 3.62], [0, 1.24, 3.8]], n(3, 1));
  m.tube(prow, prow.map((_, i) => 0.1 - 0.035 * i / (prow.length - 1)), own, n(8, 4)); m.tube(stern, stern.map((_, i) => 0.085 - 0.045 * i / (stern.length - 1)), own, n(8, 4));
  if (fine) { m.ball([0, 1.53, -3.4], [0.09, 0.1, 0.13], yellow, { seg: 9, rows: 6 }); m.tube([[0, 1.52, -3.29], [0, 1.49, -3.16], [0, 1.44, -3.08]], [0.05, 0.035, 0.008], yellow, 6); }
  for (const s of [-1, 1]) {
    for (const z of [-1.5, 1.6]) {
      const arm = curve([[0, 0.5, z], [s * 0.55, 0.77, z], [s * 1.15, 0.79, z], [s * 1.7, 0.52, z], [s * 2.1, 0.13, z]], n(3, 1)), cut = fine ? [0, 5, 9, 12] : [0, 1, 3, 4];
      cut.slice(0, -1).forEach((c, i) => m.tube(arm.slice(c, cut[i + 1] + 1), 0.05, i === 1 ? white : own, n(6, 3), false));
      if (fine) m.tube(Array.from({ length: 7 }, (_, k) => { const a = k / 6 * TAU; return [s * 2.1 + Math.cos(a) * 0.096, 0.09 + Math.sin(a) * 0.094, z]; }), 0.022, dark, 3, false);      // lashed with cord
    }
    m.tube(curve([[s * 2.1, 0.28, -2.95], [s * 2.1, 0.1, -2.4], [s * 2.1, 0.08, 0], [s * 2.1, 0.09, 2.3], [s * 2.1, 0.3, 2.95]], n(3, 1)), 0.083, bamboo, n(8, 4));
  }
  for (const z of [-0.78, 0.43, 1.9]) m.box([0, 0.5, z], [0.82, 0.05, 0.28], wood, { region: fine ? WEAVE : PLAIN });
  m.tube([[0, 0.2, -1.5], [0, 1.8, -1.42], [0, 3.3, -1.34]], [0.05, 0.043, 0.03], bamboo, n(8, 3));
  for (const s of [-1, 1]) m.tube([[s * 0.2, 0.5, 2.3], [s * 0.02, 1.12, 2.3], [s * -0.07, 1.27, 2.3]], 0.022, bamboo, n(5, 3));      // the crossed sticks it rests on
  const roll = t => [0.05 + 0.02 * Math.sin(t * 9), 0.92 + 0.42 * t + 0.03 * Math.sin(t * Math.PI), -2.75 + 6.1 * t], thick = t => 0.045 + 0.085 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.95)) * (0.9 + 0.1 * Math.sin(t * 40)), stripes = n(9, 5);
  for (let i = 0; i < stripes; i++) { const steps = n(3, 1), part = Array.from({ length: steps + 1 }, (_, k) => (i + k / steps) / stripes); m.tube(part.map(roll), part.map(thick), i % 2 ? own : white, n(8, 4), i === 0 || i === stripes - 1); }
  for (const s of fine ? [-1, 1] : []) m.tube([[s * 0.03, 0.9, -2.95], [s * 0.05, 1.42, 3.62]], 0.02, bamboo, 5);
  if (fine) for (const t of [0.12, 0.36, 0.62, 0.86]) { const c = roll(t), r = thick(t) + 0.012; m.tube(Array.from({ length: 7 }, (_, k) => { const a = k / 6 * TAU; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2]]; }), 0.011, dark, 3, false); }
  return m;
}

/// The split gate: two mirrored brick halves stepping down outwards, banded and crowned with stone.
function candi() {
  const m = new Mesh();
  for (const s of [-1, 1]) {
    let y = 0;
    for (const [w, h, d] of [[2.1, 0.5, 1.5], [1.8, 0.95, 1.1], [1.95, 0.22, 1.25], [1.45, 0.75, 0.95], [1.6, 0.2, 1.1], [1.05, 0.65, 0.8], [1.2, 0.18, 0.95], [0.7, 0.55, 0.65], [0.85, 0.16, 0.8], [0.42, 0.5, 0.45]]) {
      const band = h < 0.3;
      m.box([s * (0.9 + w / 2), y + h / 2, 0], [w, h, d], band ? stone : brick, { region: band ? PLAIN : BRICK, tile: 1.6 });
      if (band) for (const x of [0.14, w - 0.12]) m.loft([[y + h, 0.11], [y + h + 0.34, 0.01]].map(([py, r]) => ({ c: [s * (0.9 + x), py, 0], rx: r, rz: r })), 6, stone, { caps: false });
      y += h;
    }
    m.ball([s * 1.12, y + 0.16, 0], [0.12, 0.2, 0.12], gold, { seg: 8, rows: 5 });
  }
  return m;
}

/// A meru: a stone plinth, a small brick shrine and five diminishing roofs of black palm fibre.
function meru() {
  const m = new Mesh(), ijuk = { color: rgb('#35291f') };
  m.box([0, 0.3, 0], [2.6, 0.6, 2.6], stone, { region: BRICK, tile: 1 }); m.box([0, 0.72, 0], [2.1, 0.24, 2.1], brick, { region: BRICK, tile: 1.5 });
  m.box([0, 1.35, 0], [1.15, 1.0, 1.15], brick, { region: BRICK, tile: 2 }); m.box([0, 1.3, -0.59], [0.45, 0.75, 0.06], gold, { region: FLORAL, tile: 3 });
  for (let i = 0; i < 5; i++) {
    const y = 1.95 + i * 0.66, w = 1.45 - i * 0.19;
    m.box([0, y - 0.05, 0], [w * 0.55, 0.32, w * 0.55], wood);
    m.loft([[y + 0.08, w], [y + 0.2, w * 0.9], [y + 0.52, w * 0.28]].map(([py, r]) => ({ c: [0, py, 0], rx: r, rz: r })), 4, ijuk, { region: WEAVE, tile: [6, 2] });
  }
  m.ball([0, 5.3, 0], [0.12, 0.28, 0.12], gold, { seg: 8, rows: 5 });
  return m;
}

/// A guardian figure at the gate, wrapped in black and white poleng cloth.
function statue() {
  const m = new Mesh(), moss = { color: rgb('#86877a') };
  m.box([0, 0.3, 0], [0.7, 0.6, 0.7], stone, { region: BRICK, tile: 2 });
  m.loft([[0.6, 0.3], [0.95, 0.24], [1.2, 0.2]].map(([y, r]) => ({ c: [0, y, 0], rx: r, rz: r })), 10, { color: rgb('#f2efe6') }, { region: POLENG, tile: [4, 2] });
  m.ball([0, 1.3, 0], [0.22, 0.2, 0.18], moss); m.ball([0, 1.6, -0.02], [0.17, 0.17, 0.16], moss);
  for (const s of [-1, 1]) { m.ball([s * 0.07, 1.63, -0.16], [0.04, 0.04, 0.03], { color: rgb('#2a2622') }, { seg: 6, rows: 4 }); m.rod([[s * 0.2, 1.35, 0], [s * 0.27, 1.12, -0.08], [s * 0.1, 1.05, -0.22]], 0.06, moss); }
  m.loft([[1.72, 0.19], [1.86, 0.11], [2.0, 0.02]].map(([y, r]) => ({ c: [0, y, 0], rx: r, rz: r })), 8, stone);
  m.ball([0.17, 1.66, 0], [0.05, 0.05, 0.05], { color: rgb('#e8412c') }, { seg: 6, rows: 4 });
  return m;
}

const glow = { slot: GLOW, color: rgb('#ffc474') };
const frond = { color: rgb('#d9cf62') };

/// A paper lantern hanging with its middle at `c`: paper over thin hoops, a lid, a foot and a tassel.
function lantern(m, c, r) {
  const ring = (y, w) => ({ c: [c[0], c[1] + y * r, c[2]], rx: w * r, rz: w * r }), hoops = 7, rows = hoops * 2;
  m.loft(Array.from({ length: rows + 1 }, (_, j) => { const y = -1.05 + 2.1 * j / rows; return ring(y, 1.06 * (1 - Math.abs(y / 1.2) ** 2.4) ** 0.5 + (j % 2 ? 0 : 0.018)); }), 22, glow, { caps: false });
  for (const y of [-1.12, 1.12]) m.loft([ring(y - 0.09, 0.52), ring(y - 0.05, 0.56), ring(y + 0.05, 0.56), ring(y + 0.09, 0.5)], 18, dark);
  m.tube([[c[0], c[1] - 1.2 * r, c[2]], [c[0], c[1] - 1.5 * r, c[2]]], 0.03 * r, dark, 6);
  m.loft([ring(-1.5, 0.05), ring(-1.58, 0.13), ring(-1.7, 0.11), ring(-2.3, 0.17)], 10, { color: rgb('#b3201c') });
}

function lantern_post() {
  const m = new Mesh();
  m.tube([[0, 0, 0], [0, 1.2, 0], [0, 2.34, 0]], [0.046, 0.042, 0.036], bamboo, 12);
  for (let y = 0.3; y < 2.3; y += 0.38) m.loft([[y - 0.012, 0.043], [y, 0.05], [y + 0.012, 0.043]].map(([h, r]) => ({ c: [0, h, 0], rx: r, rz: r })), 12, wood, { caps: false });      // the joints of the bamboo
  m.tube(curve([[0, 2.2, 0], [0.2, 2.36, 0], [0.48, 2.37, 0]], 4), 0.02, bamboo, 8);
  m.rod([[0.42, 2.35, 0], [0.42, 2.15, 0]], 0.006, dark, 3);
  lantern(m, [0.42, 1.95, 0], 0.17);
  return m;
}

/// The tall, bowed bamboo pole of Balinese feast days, with its coconut-leaf hangings and little shrine.
function penjor() {
  const m = new Mesh();
  const bow = [[0, 0, 0], [0, 2.4, 0], [0.07, 3.7, 0], [0.34, 4.65, 0], [0.85, 5.18, 0], [1.42, 5.2, 0], [1.84, 4.86, 0], [2.02, 4.4, 0]];
  m.rod(bow.slice(0, 4), 0.05, bamboo);
  m.rod(bow.slice(3), 0.026, bamboo);
  for (let i = 2; i + 1 < bow.length; i++) for (const f of [0.25, 0.75]) {
    const [x, y] = [0, 1].map(k => bow[i][k] + (bow[i + 1][k] - bow[i][k]) * f);
    m.sheet([[x - 0.05, y, 0], [x + 0.05, y, 0], [x + 0.015, y - 0.34, 0.02], [x - 0.015, y - 0.34, 0.02]], frond);
  }
  m.rod([[2.02, 4.4, 0], [2.04, 3.95, 0]], 0.008, frond, 3);
  m.ball([2.04, 3.82, 0], [0.07, 0.15, 0.07], { color: rgb('#f2ead0') }, { seg: 8, rows: 5 });
  for (const y of [1.55, 2.2]) m.loft([[y, 0.075], [y + 0.14, 0.075]].map(([h, r]) => ({ c: [0, h, 0], rx: r, rz: r })), 8, { color: rgb(y > 2 ? '#e8b23c' : '#f2efe6') }, { caps: false });
  m.box([0, 1.22, -0.14], [0.34, 0.05, 0.26], bamboo);
  m.box([0, 1.35, -0.14], [0.24, 0.2, 0.18], { color: rgb('#c99f5a') }, { region: WEAVE, tile: 3 });
  m.box([0, 1.48, -0.14], [0.36, 0.05, 0.3], { color: rgb('#3a2418') });
  return m;
}

/// Bulbs strung between two poles, 15 m apart.
function string_lights() {
  const m = new Mesh(), at = u => [u, 3.2 - 0.42 * (1 - (u / 7.5) ** 2), 0];
  for (const x of [-7.5, 7.5]) m.rod([[x, 0, 0], [x, 3.28, 0]], 0.05, bamboo);
  m.rod(Array.from({ length: 13 }, (_, i) => at(-7.5 + i * 1.25)), 0.008, dark, 3);
  for (let u = -6.9; u <= 6.9; u += 0.92) { const [x, y] = at(u); m.ball([x, y - 0.09, 0], [0.05, 0.065, 0.05], glow, { seg: 6, rows: 4 }); }
  return m;
}

/// A 2 m square of laid brick, set a finger above the ground; the colour is the place's own.
function paving() {
  const m = new Mesh();
  m.sheet([[-1, 0.035, -1], [1, 0.035, -1], [1, 0.035, 1], [-1, 0.035, 1]], accent, { region: BRICK, tile: 3 });
  return m;
}

function stall() {
  const m = new Mesh();
  lantern(m, [1.2, 1.9, -0.95], 0.13);
  m.rod([[1.2, 2.05, -0.95], [1.2, 2.3, -0.95]], 0.005, dark, 3);
  for (const x of [-1.1, 1.1]) for (const z of [-0.8, 0.8]) m.rod([[x, 0, z], [x, 2.25, z]], 0.055, dark);
  for (const s of [-1, 1]) m.sheet([[-1.45, 2.15, s * 1.15], [1.45, 2.15, s * 1.15], [1.45, 2.75, 0], [-1.45, 2.75, 0]], { color: rgb('#b85538') }, { region: BRICK, tile: 3 });
  m.rod([[-1.45, 2.76, 0], [1.45, 2.76, 0]], 0.06, dark);
  m.box([0, 0.72, -0.35], [2.1, 0.08, 0.95], wood, { region: WEAVE, tile: 2 });
  m.box([0, 0.38, -0.82], [2.1, 0.66, 0.03], accent, { region: BATIK, tile: 2.5 });
  for (const x of [-0.95, 0.95]) for (const z of [-0.7, 0]) m.rod([[x, 0, z], [x, 0.7, z]], 0.04, dark);
  return m;
}

function weave(m, r, h) {
  m.loft([[0, r * 0.7], [h * 0.25, r * 0.88], [h * 0.55, r], [h * 0.8, r * 1.01], [h, r * 0.96]].map(([y, w]) => ({ c: [0, y, 0], rx: w, rz: w })), 28, { color: rgb('#c99f5a') }, { caps: false, region: WEAVE, tile: [6, 1] });
  m.tube(Array.from({ length: 29 }, (_, k) => [Math.cos(k / 28 * TAU) * r * 0.96, h, Math.sin(k / 28 * TAU) * r * 0.96]), 0.012, { color: rgb('#a87f42') }, 7, false);
  m.ball([0, h * 0.8, 0], [r * 0.92, 0.03, r * 0.92], { color: rgb('#7c5b2c') }, { seg: 20, rows: 4 });
}

const heap = (m, n, r, y, put) => { for (let i = 0; i < n; i++) { const a = i * 2.4, d = r * Math.sqrt((i + 0.5) / n); put([Math.cos(a) * d, y + (1 - d / r) * 0.11 + (i % 3) * 0.012, Math.sin(a) * d], a, i); } };

/// Soft hairs standing off a rambutan at `c`.
function hairs(m, c, r, n, paint) {
  for (let k = 0; k < n; k++) {
    const y = 1 - 1.75 * (k + 0.5) / n, a = k * 2.399 + c[0] * 40, f = Math.sqrt(1 - y * y), d = [Math.cos(a) * f, y, Math.sin(a) * f], x = unit(cross(d, [0.3, 1, 0.2])), z = cross(d, x);
    const foot = [0, 1, 2].map(j => { const t = j / 3 * TAU; return m.vertex(c.map((v, q) => v + d[q] * r * 0.94 + (x[q] * Math.cos(t) + z[q] * Math.sin(t)) * 0.006), [0, 0], paint, [0, 0, 0]); });
    const tip = m.vertex(c.map((v, q) => v + d[q] * (r + 0.019) + x[q] * 0.006 - (q === 1 ? 0.004 : 0)), [0, 1], paint, [0, 0, 0]);
    for (let j = 0; j < 3; j++) m.tri(foot[j], foot[(j + 1) % 3], tip, c);
  }
}

const BASKETS = {
  basket_banana: m => {                                                    // hands of bananas, each finger bowed, square-shouldered, dark at both ends
    for (let h = 0; h < 4; h++) {
      const a = h * 1.571 + 0.4, out = [Math.cos(a), 0, Math.sin(a)], across = [-out[2], 0, out[0]], crown = [out[0] * 0.02, 0.36 + (h % 2) * 0.025, out[2] * 0.02], yellow = { color: rgb(['#f0c436', '#e9c02e', '#f4cc48', '#dcc23c'][h]) };
      for (let i = 0; i < 5; i++) {
        const q = (i - 2) * 0.05, at = (d, y, k) => [0, 1, 2].map(j => crown[j] + out[j] * d + across[j] * q * k + (j === 1 ? y : 0));
        const line = curve([at(0.015, -0.005, 0.4), at(0.09, 0.012, 0.8), at(0.165, -0.03, 1.05), at(0.205, -0.095, 1.15)], 2);
        m.tube(line, line.map((_, k) => 0.0215 * Math.min(1, 0.45 + k * 0.42, (line.length - k) * 0.55)), yellow, 7);
        m.ball(line[line.length - 1], [0.007, 0.009, 0.007], dark, { seg: 4, rows: 2 });
      }
      m.ball(crown, [0.032, 0.02, 0.032], { color: rgb('#8a7a34') }, { seg: 9, rows: 5 });
    }
  },
  basket_rambutan: m => heap(m, 20, 0.24, 0.21, (p, a, i) => { const paint = { color: rgb(['#c22f33', '#d23a3a', '#b8282f', '#dd6a35'][i % 4]) }; m.ball(p, [0.046, 0.05, 0.046], paint, { seg: 8, rows: 6 }); hairs(m, p, 0.047, 18, { color: rgb(i % 4 === 3 ? '#d9a03c' : '#d9614a') }); }),
  basket_mangosteen: m => heap(m, 20, 0.24, 0.21, (p, a, i) => {
    m.ball(p, [0.054, 0.049, 0.054], { color: rgb(['#4a1a3c', '#5b1f4e', '#401532'][i % 3]) }, { seg: 10, rows: 6 });
    for (let k = 0; k < 4; k++) { const b = a + k * TAU / 4; m.ball(add(p, [Math.cos(b) * 0.021, 0.046, Math.sin(b) * 0.021]), [0.017, 0.006, 0.017], { color: rgb('#6f8f4a') }, { seg: 5, rows: 2 }); }
    m.tube([add(p, [0, 0.047, 0]), add(p, [0.004, 0.066, 0.002])], [0.006, 0.005], wood, 3, false);
  }),
};

/// A tedung: the ceremonial parasol, its cloth tinted per copy, with a gilded tip and fringe.
function tedung() {
  const m = new Mesh();
  m.rod([[0, 0, 0], [0, 2.85, 0]], 0.028, dark);
  m.loft([[2.45, 0.78], [2.62, 0.66], [2.82, 0.2]].map(([y, r]) => ({ c: [0, y, 0], rx: r, rz: r })), 16, accent, { caps: false, region: FLORAL, tile: [8, 1] });
  m.loft([[2.3, 0.77], [2.45, 0.785]].map(([y, r]) => ({ c: [0, y, 0], rx: r, rz: r })), 16, gold, { caps: false, region: WEAVE, tile: [10, 1] });
  m.ball([0, 2.92, 0], [0.07, 0.11, 0.07], gold, { seg: 8, rows: 5 });
  return m;
}

/// The parasol a bearer holds upright before them: a long lacquered pole, a cloth dome on its ribs, a scalloped valance with
/// a gilt edge and tassels.
function tedung_hand() {
  const m = new Mesh(), n = 20, red = { color: rgb('#7d1f1c') }, ring = (r, y, wave = 0) => Array.from({ length: n + 1 }, (_, k) => { const a = k / n * TAU, f = 1 + wave * Math.cos(a * 10); return [Math.cos(a) * r * f, y, Math.sin(a) * r * f]; });
  m.tube([[0, 0.6, 0], [0, 1.6, 0], [0, 2.62, 0]], [0.017, 0.016, 0.013], red, 8);
  for (const y of [0.62, 0.98, 1.62, 1.9]) m.ball([0, y, 0], [0.024, 0.018, 0.024], gold, { seg: 8, rows: 4 });
  m.loft([[2.26, 0.63], [2.36, 0.585], [2.46, 0.46], [2.54, 0.28], [2.585, 0.05]].map(([y, r]) => ({ c: [0, y, 0], rx: r, rz: r })), n, accent, { caps: false, region: FLORAL, tile: [10, 2] });
  m.skin([ring(0.63, 2.262), ring(0.645, 2.2, 0.012), ring(0.64, 2.135, 0.022)], accent);
  m.skin([ring(0.64, 2.137, 0.022), ring(0.643, 2.1, 0.026)], gold);
  m.skin([ring(0.634, 2.268), ring(0.636, 2.248)], gold);
  for (let k = 0; k < n; k++) {
    const a = k / n * TAU, c = [Math.cos(a), 0, Math.sin(a)];
    m.tube([[c[0] * 0.05, 2.1, c[2] * 0.05], [c[0] * 0.62, 2.262, c[2] * 0.62]].slice(0, 2), [0.004, 0.004], wood, 3, false);           // ribs, seen from under it
    if (k % 2) { m.tube([[c[0] * 0.643, 2.1, c[2] * 0.643], [c[0] * 0.645, 2.045, c[2] * 0.645]], [0.004, 0.012], gold, 5); }
  }
  m.ball([0, 2.6, 0], [0.05, 0.03, 0.05], gold, { seg: 10, rows: 4 });
  m.tube([[0, 2.6, 0], [0, 2.68, 0], [0, 2.76, 0]], [0.024, 0.03, 0.004], gold, 8);
  return m;
}

/// A gebogan: a lacquered bowl on its cloth ring, tiers of fruit and rice cakes pinned round a stem, flowers, and a fan of
/// young palm leaf on top.
function gebogan() {
  const m = new Mesh(), lacquer = { color: rgb('#7d1f1c') }, janur = ['#e9dc9a', '#d7d583', '#f0e6b4'].map(c => ({ color: rgb(c) })), petal = { color: rgb('#fbf6ea') }, heart = { color: rgb('#f2c230') };
  const round = list => list.map(([y, r]) => ({ c: [0, y, 0], rx: r, rz: r }));
  m.loft(round([[-0.012, 0.075], [0.004, 0.1], [0.024, 0.092]]), 14, { color: rgb('#efe6d2') });                                        // the folded cloth on the head
  m.loft(round([[0.02, 0.085], [0.045, 0.13], [0.075, 0.185]]), 18, lacquer, { caps: false });
  m.loft(round([[0.072, 0.183], [0.086, 0.197], [0.094, 0.186]]), 18, gold);
  m.loft(round([[0.06, 0.1], [0.66, 0.035]]), 8, leaf);
  const tier = (y, r, n, turn, make) => { for (let i = 0; i < n; i++) { const a = (i + turn) / n * TAU; make([Math.cos(a) * r, y, Math.sin(a) * r], a, i); } };
  const fruit = (size, colours, tall = 1) => (p, a, i) => { m.ball(p, [size, size * tall, size], { color: rgb(colours[i % colours.length]) }, { seg: 7, rows: 5 }); m.tube([add(p, [0, size * tall * 0.9, 0]), add(p, [0.003, size * tall + 0.011, 0.002])], [0.0025, 0.002], wood, 3, false); };
  const cake = colours => (p, a, i) => {                                                                                                  // a fried rice cake, a ribbed disc set on edge
    const u = [Math.cos(a), 0, Math.sin(a)], w = [-u[2], 0, u[0]], rim = (r, d) => Array.from({ length: 11 }, (_, k) => { const b = k / 10 * TAU; return [0, 1, 2].map(q => p[q] + u[q] * d + w[q] * Math.cos(b) * r + (q === 1 ? Math.sin(b) * r : 0)); });
    m.skin([rim(0.002, 0.014), rim(0.022, 0.017), rim(0.036, 0.006), rim(0.036, -0.008)], { color: rgb(colours[i % colours.length]) });
  };
  tier(0.128, 0.145, 10, 0, fruit(0.043, ['#e2852a', '#e8932f'], 0.94));
  tier(0.206, 0.132, 9, 0.5, fruit(0.042, ['#8fb440', '#9dbb4c', '#85a83a'], 1.02));
  tier(0.284, 0.121, 9, 0, fruit(0.04, ['#b52a2e', '#c4353a', '#a82428'], 0.95));
  tier(0.355, 0.118, 10, 0.5, cake(['#f3e3df', '#e59ab0']));
  tier(0.425, 0.098, 8, 0, fruit(0.036, ['#e9bd3a', '#efca4e'], 1.05));
  tier(0.49, 0.092, 8, 0.5, cake(['#f4ecd6', '#e8c46a']));
  tier(0.552, 0.066, 7, 0, (p, a, i) => m.ball(p, [0.033, 0.026, 0.033], { color: rgb(['#ea8a1f', '#c93f7f'][i % 2]) }, { seg: 7, rows: 4 }));
  tier(0.6, 0.036, 5, 0.3, (p, a) => {                                                                                                   // frangipani
    for (let k = 0; k < 5; k++) { const b = k / 5 * TAU, o = [Math.cos(b) * 0.024, 0.008, Math.sin(b) * 0.024]; m.ball(add(p, o), [0.016, 0.005, 0.016], petal, { seg: 5, rows: 2 }); }
    m.ball(add(p, [0, 0.01, 0]), [0.008, 0.006, 0.008], heart, { seg: 5, rows: 2 });
  });
  const strip = (from, dir, long, wide, bow, paint) => {                                                                                 // a blade of palm leaf: folded along its middle, bowing out to a point
    const l = Math.hypot(...dir), d = dir.map(v => v / l), side = Math.abs(d[1]) > 0.98 ? [1, 0, 0] : [d[2], 0, -d[0]].map(v => v / Math.hypot(d[2], d[0])), out = [d[0], 0, d[2]];
    const at = (f, s) => [0, 1, 2].map(q => from[q] + d[q] * long * f + out[q] * bow * f * f - (q === 1 ? bow * 0.7 * f ** 3 : 0) + side[q] * s * wide * Math.min(1, 0.55 + f * 1.3) * (f > 0.6 ? (1 - f) / 0.4 + 0.06 : 1) + (s === 0 ? out[q] * -0.006 : 0));
    m.skin([-1, 0, 1].map(s => [0, 0.3, 0.6, 0.82, 1].map(f => at(f, s))), paint);
  };
  for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, lean = 0.32 + (i % 3) * 0.16; strip([Math.cos(a) * 0.02, 0.6, Math.sin(a) * 0.02], [Math.cos(a) * lean, 1, Math.sin(a) * lean], 0.25 - (i % 3) * 0.035, 0.013, 0.05 + (i % 3) * 0.03, janur[i % 3]); }
  for (let i = 0; i < 18; i++) { const a = (i + 0.5) / 18 * TAU; strip([Math.cos(a) * 0.19, 0.09, Math.sin(a) * 0.19], [Math.cos(a) * 0.35, -1, Math.sin(a) * 0.35], 0.06, 0.017, 0.004, janur[i % 2]); }       // a fringe round the bowl
  return m;
}

function canang() {
  const m = new Mesh();
  m.box([0, 0.015, 0], [0.24, 0.03, 0.24], leaf, { region: WEAVE, tile: 8 });
  [['#f5efdc', -1, -1], ['#d6394a', 1, -1], ['#f4c92f', 1, 1], ['#8a4bb0', -1, 1], ['#f08a2e', 0, 0]].forEach(([hex, x, z]) => m.ball([x * 0.06, 0.045, z * 0.06], [0.038, 0.022, 0.038], { color: rgb(hex) }, { seg: 6, rows: 4 }));
  return m;
}

/// Three flooded steps held by earth banks, 18 m wide and 15 m deep, rising towards +z.
function terrace() {
  const m = new Mesh(), earth = { color: rgb('#6b5836') }, turf = { color: rgb('#6d8238') }, water = { slot: WATER }, tufts = ['#7c9140', '#5f7a34', '#94a24c', '#a39a50'].map(c => ({ color: rgb(c) }));
  const wave = (a, b) => Math.sin(a * 2.3 + b * 5.1) * 0.5 + Math.sin(a * 5.7 + b * 1.7) * 0.3 + Math.sin(a * 0.9 - b) * 0.4;
  /// A low bank of earth trodden round on top, grass growing along it: from (x0, z0) to (x1, z1), its foot at `y`.
  const bank = (x0, z0, x1, z1, y, n) => {
    const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, seed = x0 + z0 * 3;
    const at = (k, across, up) => { const d = k / n * l, w = k === 0 || k === n ? 0 : wave(d, seed); return [x0 + ux * d - uz * (across * (1 + 0.16 * wave(d * 1.3, seed + 2)) + w * 0.035), y + up * (1 + 0.22 * wave(d * 0.8, seed + 4)), z0 + uz * d + ux * (across * (1 + 0.16 * wave(d * 1.3, seed + 2)) + w * 0.035)]; };
    for (const [profile, paint] of [[[[-0.27, -0.06], [-0.21, 0.07], [-0.13, 0.135]], earth], [[[-0.13, 0.135], [0, 0.165], [0.13, 0.135]], turf], [[[0.13, 0.135], [0.21, 0.07], [0.27, -0.06]], earth]])
      m.skin(profile.map(([a, u]) => Array.from({ length: n + 1 }, (_, k) => at(k, a, u))), paint);
    for (let i = 0; i < l * 6.5; i++) {
      const k = i / (l * 6.5) * n, p = at(k, wave(i * 1.7, seed) * 0.16, 0.13), a = i * 2.4, h = 0.09 + 0.07 * Math.abs(wave(i * 0.7, seed)), o = [Math.cos(a) * 0.05, h, Math.sin(a) * 0.05], q = [-Math.sin(a) * 0.012, 0, Math.cos(a) * 0.012];
      const ids = [add(p, q), sub(p, q), add(p, o)].map((v, j) => m.vertex(v, [0, j / 2], tufts[i % 4], [0, 0, 0])); m.tri(...ids);
    }
  };
  for (let step = 0; step < 3; step++) {
    const z0 = -7.5 + step * 5, y = 0.16 + step * 0.42;
    m.box([0, y / 2 - 0.02, z0 + 2.5], [18, y, 5], earth);
    m.sheet([[-8.8, y + 0.02, z0 + 0.2], [8.8, y + 0.02, z0 + 0.2], [8.8, y + 0.02, z0 + 4.9], [-8.8, y + 0.02, z0 + 4.9]], water);
    bank(-9, z0 + 0.2, 9, z0 + 0.2, y, 40); bank(-8.8, z0, -8.8, z0 + 5, y, 12); bank(8.8, z0, 8.8, z0 + 5, y, 12);
  }
  bank(-9, 7.4, 9, 7.4, 1.0, 40);
  return m;
}

function sprout() {
  const m = new Mesh();
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, x = Math.cos(a), z = Math.sin(a); m.sheet([[x * 0.02 - z * 0.015, 0, z * 0.02 + x * 0.015], [x * 0.02 + z * 0.015, 0, z * 0.02 - x * 0.015], [x * 0.13, 0.3, z * 0.13], [x * 0.125, 0.3, z * 0.125]], { color: rgb(i % 2 ? '#8fc43c' : '#6fae32') }); }
  return m;
}

// ------------------------------------------------------------------------------------------------ the street's clutter

const red = { color: rgb('#b3201c') }, pale = { color: rgb('#f7f1d8') };

/// Market crates and a sack.
function crates() {
  const m = new Mesh(), slat = { color: rgb('#a9773f') };
  for (const [x, y, z, yaw] of [[-0.32, 0.2, 0, 0.1], [0.32, 0.2, 0.06, -0.15], [-0.02, 0.62, 0.02, 0.3]]) {
    m.box([x, y, z], [0.56, 0.38, 0.44], slat, { yaw, region: WEAVE, tile: 4 });
    m.box([x, y + 0.205, z], [0.6, 0.03, 0.48], wood, { yaw });
  }
  m.loft([[0, 0.23], [0.26, 0.27], [0.5, 0.14], [0.6, 0.07]].map(([y, r]) => ({ c: [0.74, y, -0.05], rx: r, rz: r * 0.85 })), 10, { color: rgb('#cbb68a') }, { region: WEAVE, tile: [6, 1] });
  return m;
}

/// A frangipani in a clay pot.
function pot_plant() {
  const m = new Mesh(), trunk = { color: rgb('#8d8171') };
  m.loft([[0, 0.17], [0.34, 0.25], [0.39, 0.27]].map(([y, r]) => ({ c: [0, y, 0], rx: r, rz: r })), 10, { color: rgb('#b4603c') });
  m.rod([[0, 0.34, 0], [0.02, 0.74, 0], [-0.17, 1.02, 0.05]], 0.035, trunk, 5);
  m.rod([[0.02, 0.74, 0], [0.21, 1.12, -0.06]], 0.028, trunk, 5);
  for (const [x, y, z] of [[-0.17, 1.02, 0.05], [0.21, 1.12, -0.06], [0.02, 0.86, 0.15]]) {
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, c = Math.cos(a), s = Math.sin(a); m.sheet([[x, y, z], [x + c * 0.14 - s * 0.06, y + 0.07, z + s * 0.14 + c * 0.06], [x + c * 0.28, y + 0.01, z + s * 0.28], [x + c * 0.14 + s * 0.06, y + 0.07, z + s * 0.14 - c * 0.06]], leaf); }
    for (let i = 0; i < 4; i++) m.ball([x + Math.cos(i * 2.3) * 0.07, y + 0.1, z + Math.sin(i * 2.3) * 0.07], [0.038, 0.02, 0.038], { color: rgb('#fbf3dc') }, { seg: 5, rows: 3 });
  }
  return m;
}

// five by five letters, enough for the one word the village writes on its eating house
const LETTERS = { W: ['10001', '10001', '10101', '11011', '10001'], A: ['01110', '10001', '11111', '10001', '10001'], R: ['11110', '10001', '11110', '10010', '10001'],
  U: ['10001', '10001', '10001', '10001', '01110'], N: ['10001', '11001', '10101', '10011', '10001'], G: ['01111', '10000', '10111', '10001', '01111'] };

/// A painted board on two posts, facing +z.
function warung_sign() {
  const m = new Mesh(), px = 0.046, word = 'WARUNG', left = -(word.length * 6 - 1) * px / 2;
  for (const x of [-0.82, 0.82]) m.rod([[x, 0, 0], [x, 2.22, 0]], 0.042, dark);
  m.box([0, 1.92, 0], [1.8, 0.48, 0.06], accent);
  m.box([0, 2.21, 0], [1.94, 0.07, 0.12], wood);
  m.rod([[0.62, 1.68, 0.05], [0.62, 1.56, 0.05]], 0.005, dark, 3);
  lantern(m, [0.62, 1.45, 0.05], 0.1);
  [...word].forEach((letter, k) => LETTERS[letter].forEach((row, j) => [...row].forEach((on, i) => {
    if (on !== '1') return;
    const x = left + (k * 6 + i) * px, y = 1.92 + (2 - j) * px;
    m.sheet([[x, y - px / 2, 0.036], [x + px, y - px / 2, 0.036], [x + px, y + px / 2, 0.036], [x, y + px / 2, 0.036]], pale);
  })));
  return m;
}

/// A low eating table, its cloth tinted per copy, with two stools and two glasses.
function warung_table() {
  const m = new Mesh();
  m.box([0, 0.72, 0], [1.2, 0.05, 0.7], accent, { region: BATIK, tile: 3 });
  for (const x of [-0.52, 0.52]) for (const z of [-0.28, 0.28]) m.rod([[x, 0, z], [x, 0.7, z]], 0.026, wood);
  for (const z of [-0.62, 0.62]) {
    m.box([0.1, 0.44, z], [0.34, 0.05, 0.3], wood, { region: WEAVE, tile: 2 });
    for (const x of [-0.04, 0.24]) for (const d of [-0.1, 0.1]) m.rod([[x, 0, z + d], [x, 0.42, z + d]], 0.018, wood, 4);
  }
  for (const [x, hex] of [[-0.25, '#e8a21f'], [0.3, '#d9ecef']]) m.loft([[0.745, 0.035], [0.87, 0.045]].map(([y, r]) => ({ c: [x, y, 0.05], rx: r, rz: r })), 8, { color: rgb(hex) });
  return m;
}

/// A bin and two tied bags.
function trash() {
  const m = new Mesh();
  m.loft([[0, 0.22], [0.6, 0.27]].map(([y, r]) => ({ c: [0, y, 0], rx: r, rz: r })), 10, { color: rgb('#2f6b4a') }, { region: WEAVE, tile: [8, 1] });
  m.ball([0, 0.6, 0], [0.25, 0.09, 0.25], { color: rgb('#c9bfa6') }, { seg: 10, rows: 5 });
  for (const [x, z, r, hex] of [[0.46, 0.08, 0.2, '#26282c'], [0.3, -0.34, 0.17, '#c7cbd2']]) { m.ball([x, r * 0.8, z], [r, r * 0.85, r * 0.9], { color: rgb(hex) }, { seg: 8, rows: 6 }); m.rod([[x, r * 1.55, z], [x + 0.03, r * 2, z]], 0.035, { color: rgb(hex) }, 4); }
  return m;
}

/// An umbul-umbul: the tall feast-day banner that curls with its bamboo and waves.
function umbul() {
  const m = new Mesh(), cloth = { slot: FLAG }, rows = 10;
  m.rod([[0, 0, 0], [0, 3.4, 0], [0.05, 4.1, 0], [0.22, 4.6, 0], [0.5, 4.82, 0]], 0.03, bamboo, 5);
  const row = i => {
    const t = i / rows, y = 4.62 - t * 3.3, inner = i ? 0.04 : 0.22, wide = 0.1 + Math.sin(Math.PI * Math.min(1, t * 1.12)) * 0.36;
    return [m.vertex([inner, y, 0], [0.5, 0.15], cloth, [0, 0, 0]), m.vertex([inner + wide, y - 0.03, 0], [0.5, 1], cloth, [0, 0, 0])];
  };
  for (let i = 1, last = row(0); i <= rows; i++) { const next = row(i); m.tri(last[0], last[1], next[1]); m.tri(last[0], next[1], next[0]); last = next; }
  return m;
}

/// Two poles twelve metres apart along x, and the wires that sag between them.
function cable_span() {
  const m = new Mesh(), concrete = { color: rgb('#8a857c') };
  for (const x of [-6, 6]) { m.rod([[x, 0, 0], [x, 5.6, 0]], 0.09, concrete); m.box([x, 5.3, 0], [0.08, 0.08, 1.0], dark); m.box([x, 4.8, 0], [0.08, 0.08, 0.7], dark); }
  for (const [y, z, sag] of [[5.36, -0.45, 0.35], [5.36, 0.45, 0.45], [4.86, -0.3, 0.6], [4.86, 0.3, 0.28]]) m.rod(Array.from({ length: 9 }, (_, i) => [i * 1.5 - 6, y - sag * 4 * (i / 8) * (1 - i / 8), z]), 0.012, dark, 3);
  return m;
}

/// Worn on the head, modelled around the head joint's own origin (the neck).
const WORN = {
  udeng: m => { m.loft([[0.17, 0.101], [0.215, 0.096]].map(([y, r]) => ({ c: [0, y, 0.004], rx: r, rz: r * 1.1 })), 14, accent, { caps: false, region: BATIK, tile: [4, 1] }); m.sheet([[-0.035, 0.19, -0.11], [0.035, 0.19, -0.11], [0.015, 0.27, -0.1], [-0.01, 0.3, -0.095]], accent, { region: BATIK }); },
  cap: m => { m.ball([0, 0.165, 0.006], [0.104, 0.085, 0.113], accent, { seg: 14, rows: 9, keep: p => p[1] > 0.168 }); m.sheet([[-0.075, 0.172, -0.09], [0.075, 0.172, -0.09], [0.05, 0.162, -0.19], [-0.05, 0.162, -0.19]], accent); },
  hat: m => m.loft([[0.19, 0.27], [0.23, 0.17], [0.32, 0.015]].map(([y, r]) => ({ c: [0, y, 0], rx: r, rz: r })), 16, { color: rgb('#d9b45c') }, { region: WEAVE, tile: [10, 2] }),
  flower: m => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; m.ball([0.098, 0.14 + Math.sin(a) * 0.022, -0.02 + Math.cos(a) * 0.022], [0.008, 0.017, 0.017], accent, { seg: 6, rows: 4 }); } m.ball([0.104, 0.14, -0.02], [0.01, 0.01, 0.01], gold, { seg: 6, rows: 4 }); },
};

const PROPS = {
  jukung, jukung_beached: () => beached(true), jukung_beached_far: () => beached(false), candi_bentar: candi, meru, statue, stall, tedung, lantern_post, penjor, string_lights, paving, gebogan, canang, terrace, sprout,
  crates, pot_plant, warung_sign, warung_table, trash, umbul, cable_span, tedung_hand,
  ...Object.fromEntries(Object.entries(BASKETS).map(([name, fill]) => [name, () => { const m = new Mesh(); weave(m, 0.3, 0.24); fill(m); return m; }])),
  ...Object.fromEntries(Object.entries(WORN).map(([name, make]) => [name, () => { const m = new Mesh(); make(m); return m; }])),
};

// ------------------------------------------------------------------------------------------------ the pattern atlas
// Red says where the accent colour shows, green where the cloth or brick is darkened. Six 128 px tiles.

const PATTERNS = [
  () => [0, 0],
  (x, y) => { const u = x % 32 - 16, v = y % 32 - 16, petal = Math.min(Math.hypot((u + v) / 1.414, (u - v) / 3.2), Math.hypot((u - v) / 1.414, (u + v) / 3.2)); return [petal < 6 ? 1 : Math.abs(u) + Math.abs(v) < 3 ? 1 : 0, petal >= 6 && petal < 7.4 ? 0.8 : 0]; },
  (x, y) => { const cx = (x + (Math.floor(y / 32) % 2) * 16) % 32 - 16, cy = y % 32 - 16, d = Math.hypot(cx, cy), a = Math.atan2(cy, cx); return [d < 8 + 3 * Math.cos(a * 5) && d > 2.5 ? 0.85 : 0, d <= 2.5 ? 0.6 : (x * 7 + y * 13) % 29 === 0 ? 0.3 : 0]; },
  (x, y) => [((Math.floor(x / 32) % 2) + (Math.floor(y / 32) % 2)) / 2, (x % 32 < 2 || y % 32 < 2) ? 0.2 : 0],
  (x, y) => { const row = Math.floor(y / 16), edge = y % 16 < 2 || (x + (row % 2) * 16) % 32 < 2; return [0, edge ? 0.75 : ((Math.floor((x + (row % 2) * 16) / 32) * 37 + row * 17) % 7) / 24]; },
  (x, y) => [0, (x % 8 < 2 ? 0.5 : 0) + ((x * 31 + Math.floor(y / 6) * 17) % 13) / 40],
];

function png(width, height, pixel) {
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const c = pixel(x, y), at = y * (1 + width * 3) + 1 + x * 3; raw[at] = c[0]; raw[at + 1] = c[1]; raw[at + 2] = c[2] || 0; }
  const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]), head = Buffer.alloc(4), tail = Buffer.alloc(4); head.writeUInt32BE(data.length); tail.writeUInt32BE(zlib.crc32(body)); return Buffer.concat([head, body, tail]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const ATLAS = png(384, 256, (x, y) => PATTERNS[Math.floor(y / 128) * 3 + Math.floor(x / 128)](x % 128, y % 128).map(v => Math.round(Math.min(1, v) * 255)));
const paintPeople = woman => png(512, 512, peopleAtlas(woman, headField(woman), merged(bodyParts(woman ? 'woman' : 'man_shorts'), 0.034), PATTERNS));

// ------------------------------------------------------------------------------------------------ writing GLB

function glb(mesh, rigged, people) {
  const json = { asset: { version: '2.0', generator: 'MetaCity tools/make_models.mjs' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }],
    materials: [{ name: 'painted', extras: { metacity: people ? 'body' : 'mask' }, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.85 }, doubleSided: true }],
    textures: [{ source: 0 }], images: [] };
  const parts = [];
  let size = 0;
  const view = bytes => { const pad = (4 - size % 4) % 4; if (pad) { parts.push(Buffer.alloc(pad)); size += pad; } json.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: bytes.length }); parts.push(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)); size += bytes.length; return json.bufferViews.length - 1; };
  const accessor = (Type, componentType, type, rows, extra = {}) => { const flat = rows.flat(); json.accessors.push({ bufferView: view(new Uint8Array(Type.from(flat).buffer)), componentType, type, count: rows.length, ...extra }); return json.accessors.length - 1; };
  const span = fn => [0, 1, 2].map(i => mesh.P.reduce((v, p) => fn(v, p[i]), mesh.P[0][i]));
  const attributes = { POSITION: accessor(Float32Array, 5126, 'VEC3', mesh.P, { min: span(Math.min), max: span(Math.max) }), NORMAL: accessor(Float32Array, 5126, 'VEC3', mesh.N.map(unit)),
    TEXCOORD_0: accessor(Float32Array, 5126, 'VEC2', mesh.UV), COLOR_0: accessor(Uint8Array, 5121, 'VEC4', mesh.C.map(c => c.map(v => Math.round(v * 255))), { normalized: true }) };
  if (rigged) { attributes.JOINTS_0 = accessor(Uint8Array, 5121, 'VEC4', mesh.J); attributes.WEIGHTS_0 = accessor(Float32Array, 5126, 'VEC4', mesh.W); }
  json.meshes.push({ primitives: [{ attributes, indices: accessor(Uint16Array, 5123, 'SCALAR', mesh.I.map(i => [i])), material: 0 }] });
  json.nodes.push({ name: 'body', mesh: 0, ...(rigged ? { skin: 0 } : {}) });
  json.scenes[0].nodes.push(0);
  if (rigged) rig(json, accessor);
  json.images.push({ mimeType: 'image/png', bufferView: view(new Uint8Array(people || ATLAS)) });
  json.buffers[0].byteLength = size;
  const pad = (buf, fill) => Buffer.concat([buf, Buffer.alloc((4 - buf.length % 4) % 4, fill)]);
  const text = pad(Buffer.from(JSON.stringify(json)), 0x20), bin = pad(Buffer.concat(parts), 0);
  const word = (...v) => Buffer.from(Uint32Array.from(v).buffer);
  return Buffer.concat([word(0x46546c67, 2, 28 + text.length + bin.length), word(text.length, 0x4e4f534a), text, word(bin.length, 0x004e4942), bin]);
}

/// The joints as nodes, their inverse bind matrices and the movement clips.
function rig(json, accessor) {
  const first = json.nodes.length;
  JOINTS.forEach((p, i) => { const up = PARENT[i] < 0 ? [0, 0, 0] : JOINTS[PARENT[i]]; json.nodes.push({ name: 'joint' + i, translation: p.map((v, k) => +(v - up[k]).toFixed(4)) }); });
  JOINTS.forEach((_, i) => { if (PARENT[i] >= 0) (json.nodes[first + PARENT[i]].children ||= []).push(first + i); });
  json.scenes[0].nodes.push(first);
  json.skins = [{ joints: JOINTS.map((_, i) => first + i), inverseBindMatrices: accessor(Float32Array, 5126, 'MAT4', JOINTS.map(p => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -p[0], -p[1], -p[2], 1])) }];
  json.animations = Object.entries(CLIPS).map(([name, [seconds, pose]]) => {
    const keys = 20, frames = Array.from({ length: keys + 1 }, (_, k) => { const rot = JOINTS.map(() => [0, 0, 0]); return { y: pose(k / keys * TAU, rot), rot }; });
    const times = accessor(Float32Array, 5126, 'SCALAR', frames.map((_, k) => [k / keys * seconds]), { min: [0], max: [seconds] });
    const samplers = [], channels = [];
    const channel = (node, path, output) => { samplers.push({ input: times, output, interpolation: 'LINEAR' }); channels.push({ sampler: samplers.length - 1, target: { node, path } }); };
    JOINTS.forEach((_, i) => channel(first + i, 'rotation', accessor(Float32Array, 5126, 'VEC4', frames.map(f => quat(f.rot[i])))));
    channel(first, 'translation', accessor(Float32Array, 5126, 'VEC3', frames.map(f => [0, f.y, 0])));
    return { name, samplers, channels };
  });
}

// ------------------------------------------------------------------------------------------------

/// Shade near the ground, baked in: a thing that stands on it darkens where the sky cannot reach.
function grounded(mesh) {
  mesh.P.forEach((p, i) => {
    const k = 0.7 + 0.3 * Math.min(1, Math.max(0, p[1] / 0.45));
    if (mesh.C[i][3] < GLOW / 8) for (let n = 0; n < 3; n++) mesh.C[i][n] *= k;
  });
  return mesh;
}

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'metacity-models-'));
const origin = { source: 'original work of the MetaCity project', tool: 'tools/make_models.mjs', license: 'MetaCity project (all rights reserved)' };
/// Headgear is modelled about the neck joint (0.01 below the point the head grows from).
const fitted = mesh => { mesh.P = mesh.P.map(([x, y, z]) => [x * HEAD_SCALE, 0.01 + (y - 0.01) * HEAD_SCALE, z * HEAD_SCALE]); return mesh; };
/// Few of them, and one walks right up to them.
const CLOSE = new Set(['jukung', 'jukung_beached', 'basket_banana', 'basket_rambutan', 'basket_mangosteen', 'lantern_post', 'terrace', 'gebogan', 'tedung_hand']);
const only = process.argv.slice(2);                      // names, to write just those
const PAINTED = only.length && !only.some(name => /^(man|woman)/.test(name)) ? {} : { man: paintPeople(false), woman: paintPeople(true) };
const wanted = name => !only.length || only.includes(name);
const jobs = [
  ...['man', 'man_shorts', 'woman'].filter(kind => wanted(kind) || wanted(kind + '_far')).flatMap(kind => {
    const atlas = PAINTED[kind === 'woman' ? 'woman' : 'man'];
    return [[kind, person(kind, 20), 'character', true, atlas], [kind + '_far', person(kind, 8), 'far', true, atlas]];
  }),
  ...Object.entries(PROPS).filter(([name]) => wanted(name)).map(([name, make]) => [name, name in WORN ? fitted(make()) : name === 'paving' ? make() : grounded(make()), CLOSE.has(name) ? 'close' : 'prop', false]),
];
for (const [name, mesh, kind, rigged, atlas] of jobs) {
  const file = path.join(out, name + '.glb');
  fs.writeFileSync(file, glb(mesh, rigged, atlas));
  const done = prep(file, { kind, name, ...origin });
  console.log(`${name.padEnd(18)} ${String(done.triangles).padStart(5)} triangles  ${(done.bytes / 1024).toFixed(0).padStart(4)} KB`);
}
fs.rmSync(out, { recursive: true, force: true });
