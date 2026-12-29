// Pavements along the ranked streets of a town of the Island Story (data/cities/<town>/city.json, `streets.plan`): a raised
// strip of concrete slabs behind painted kerbstones, with the yellow guiding blocks one finds in the island's towns. It
// follows the edge of the carriageway as roads.js draws it, round the corners too, narrows before a house, and only runs
// where the street is built up; elsewhere the verge stays grass. Where the pavements are is typical, not surveyed.
//
// The strip is laid on the ground: `raise(x, z)` answers how much higher one stands on it, or on a shop's forecourt.

import { HALF, MAP } from './roads.js';

export const HIGH = 0.12, FLOOR = 0.27;                              // metres above the street
const EDGE = 0.14, LEAST = 0.75, STEP = 1.1, CELL = 6, TILE = 90;      // how far out over the ragged edge of the road it stands; its narrowest; metres between two samples; squares to look things up in, and to draw it by
const KERB = 28, KIND = { stones: 4, slabs: 5, guide: 6 };             // the material of kerbs and what lies beside them (renderer.js)

class Cells {
  constructor(side) { this.side = side; this.map = new Map(); }
  add(item, x0, z0, x1, z1) { const s = this.side; for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) { const k = i * 100003 + j, l = this.map.get(k); l ? l.push(item) : this.map.set(k, [item]); } }
  at(x, z) { return this.map.get(Math.floor(x / this.side) * 100003 + Math.floor(z / this.side)) || NONE; }
}
const NONE = [];

/// The lines along which the map of distances (roads.js, `roadMap`) is `level`, the road on their left: [[x, z], ...].
export function outline(map, box, level) {
  const sx = 1 / box[2] / MAP, sz = 1 / box[3] / MAP, code = level * 31.875 + 4 * 31.875, next = new Map(), at = (i, j) => map[(j * MAP + i) * 2] - code;
  // an edge of the lattice is its first corner and whether it goes along x (0) or z (1)
  const key = (i, j, up) => (j * MAP + i) * 2 + up, point = k => {
    const up = k & 1, c = k >> 1, i = c % MAP, j = (c - i) / MAP, a = at(i, j), b = up ? at(i, j + 1) : at(i + 1, j), t = a / (a - b);
    return [box[0] + (i + 0.5 + (up ? 0 : t)) * sx, box[1] + (j + 0.5 + (up ? t : 0)) * sz];
  };
  for (let j = 0; j + 1 < MAP; j++) for (let i = 0, row = j * MAP * 2, a = map[row] > code, d = map[row + MAP * 2] > code; i + 1 < MAP; i++) {
    const b = map[row + i * 2 + 2] > code, c = map[row + MAP * 2 + i * 2 + 2] > code, was = a, below = d;
    a = b; d = c;
    if (was === b && b === c && c === below) continue;
    // corners (i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1), the edges between them in that order
    const on = [was, b, c, below], edges = [key(i, j, 0), key(i + 1, j, 1), key(i, j + 1, 0), key(i, j, 1)], into = [], out = [];
    for (let q = 0; q < 4; q++) if (on[q] !== on[(q + 1) % 4]) (on[q] ? out : into).push(edges[q]);       // leaving the road here, or coming back to it
    if (out.length === 1) next.set(out[0], into[0]);
    else for (const [m, e] of out.entries()) next.set(e, into[(m + (was ? 0 : 1)) % 2]);
  }
  const ends = new Set(next.values()), lines = [];
  const follow = k => { const line = [point(k)]; for (;;) { const n = next.get(k); if (n === undefined) break; next.delete(k); line.push(point(n)); k = n; } lines.push(line); };
  for (const k of [...next.keys()]) if (!ends.has(k)) follow(k);
  for (const k of [...next.keys()]) if (next.has(k)) follow(k);
  return lines;
}

/// The same line with a point every `step` metres, its small steps smoothed out.
function even(line, step) {
  const run = [0]; for (let i = 1; i < line.length; i++) run.push(run[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const total = run[run.length - 1], n = Math.max(1, Math.round(total / step)), out = [], loop = Math.hypot(line[0][0] - line[line.length - 1][0], line[0][1] - line[line.length - 1][1]) < 0.01;
  for (let k = 0, i = 1; k <= n; k++) { const s = total * k / n; while (i < line.length - 1 && run[i] < s) i++; const t = Math.min(1, (s - run[i - 1]) / (run[i] - run[i - 1] || 1)); out.push([line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t]); }
  for (let pass = 0; pass < 2; pass++) { const p = out.map(q => q.slice()), m = p.length; for (let k = 0; k < m; k++) { const a = p[k ? k - 1 : loop ? m - 2 : 0], b = p[k < m - 1 ? k + 1 : loop ? 1 : m - 1]; for (const c of [0, 1]) out[k][c] = p[k][c] * 0.5 + (a[c] + b[c]) * 0.25; } }
  out.loop = loop;
  return out;
}

export class Pavements {
  /// One that came through a message: its classes given back.
  static revive(o) { Object.setPrototypeOf(o, Pavements.prototype); for (const k of ['quads', 'courts', 'rooms']) Object.setPrototypeOf(o[k], Cells.prototype); return o; }

  /// `map`, `box`: the streets as roads.js draws them. `lanes`: their centre lines. `plan`: the ranks of the town's streets.
  /// `indoors(x, z)`: in a house or on its raised floor. `yards`: the shops' forecourts, [x, z, ux, uz, half length, half
  /// width]; `rooms`: the shops one may walk into; `walls`: the low walls
  /// round the yards as bali.js lays them, seven numbers each, which it stops at. `wet(x, z)`: water. `ground`: the height of the land, or null where it is flat.
  constructor({ map, box, lanes, plan, indoors, yards = [], rooms = [], walls = [], wet = () => false }) {
    this.pieces = []; this.runs = []; this.length = 0;
    this.quads = new Cells(CELL); this.courts = new Cells(CELL);
    for (const y of yards) { const r = Math.abs(y[2] * y[4]) + Math.abs(y[3] * y[5]), s = Math.abs(y[3] * y[4]) + Math.abs(y[2] * y[5]); this.courts.add(y, y[0] - r, y[1] - s, y[0] + r, y[1] + s); }
    this.yards = yards; this.rooms = new Cells(CELL);
    for (const room of [...rooms].sort((a, b) => b.base - a.base)) { const [x, z, , , hl, hw] = room.at, r = Math.hypot(hl, hw); this.rooms.add(room, x - r, z - r, x + r, z + r); }
    this.tiles = new Map();
    const near = this.near = { x: box[0], z: box[1], wide: Math.ceil(1 / box[2] / 3), deep: Math.ceil(1 / box[3] / 3) }; near.on = new Uint8Array(near.wide * near.deep);
    for (const [x, z, ux, uz, hl, hw] of [...yards, ...rooms.map(r => r.at)]) { const r = Math.abs(ux * hl) + Math.abs(uz * hw), s = Math.abs(uz * hl) + Math.abs(ux * hw); this.about(x - r, z - s, x + r, z + s); }
    const wide = []; for (const p of plan) if (p.pavement) wide[p.kind] = p.pavement;
    const segments = new Cells(20), { coords, starts, kinds, lift } = lanes;
    for (let r = 0; r + 1 < starts.length; r++) if (kinds[r] >= 1 && kinds[r] <= 7) for (let k = starts[r]; k + 1 < starts[r + 1]; k++) {
      const x = coords[k * 2], z = coords[k * 2 + 1], dx = coords[k * 2 + 2] - x, dz = coords[k * 2 + 3] - z, m = HALF[kinds[r]] + 5;
      segments.add([x, z, dx, dz, dx * dx + dz * dz || 1, HALF[kinds[r]], wide[kinds[r]] && !(lift && lift[k] >= 1) ? wide[kinds[r]] : 0], Math.min(x, x + dx) - m, Math.min(z, z + dz) - m, Math.max(x, x + dx) + m, Math.max(z, z + dz) + m);
    }
    const fences = new Cells(CELL), GAP = 0.3;
    for (let i = 0; i + 6 < walls.length; i += 7) { const u = Math.cos(walls[i + 4]) * walls[i + 3] / 2, v = -Math.sin(walls[i + 4]) * walls[i + 3] / 2, ax = walls[i] - u, az = walls[i + 2] - v, bx = walls[i] + u, bz = walls[i + 2] + v; fences.add([ax, az, bx - ax, bz - az, (bx - ax) ** 2 + (bz - az) ** 2 || 1], Math.min(ax, bx) - GAP, Math.min(az, bz) - GAP, Math.max(ax, bx) + GAP, Math.max(az, bz) + GAP); }
    const fenced = (x, z) => fences.at(x, z).some(([ax, az, dx, dz, l2]) => { const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)); return Math.hypot(x - ax - dx * t, z - az - dz * t) < GAP; });
    const court = (x, z) => this.court(x, z), sx = box[2] * MAP, sz = box[3] * MAP, road = (x, z) => map[(Math.floor((z - box[1]) * sz) * MAP + Math.floor((x - box[0]) * sx)) * 2];
    for (const raw of outline(map, box, EDGE)) {
      if (raw.length < 6) continue;
      const line = even(raw, STEP), n = line.length, spots = line.map((p, i) => {
        const a = line[i ? i - 1 : line.loop ? n - 2 : 0], b = line[i < n - 1 ? i + 1 : line.loop ? 1 : n - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return { x: p[0], z: p[1], nx: (b[1] - a[1]) / l, nz: -(b[0] - a[0]) / l, w: 0, lived: false };
      });
      const mid = spots[n >> 1]; if (road(mid.x + mid.nx * 1.5, mid.z + mid.nz * 1.5) > road(mid.x - mid.nx * 1.5, mid.z - mid.nz * 1.5)) for (const s of spots) { s.nx = -s.nx; s.nz = -s.nz; }      // away from the road
      for (const s of spots) {
        let best = -99, own = 0;
        for (const [x, z, dx, dz, l2, half, w] of segments.at(s.x, s.z)) { const px = s.x - x, pz = s.z - z, t = Math.max(0, Math.min(1, (px * dx + pz * dz) / l2)), d = half - Math.hypot(px - dx * t, pz - dz * t); if (d > best) { best = d; own = w; } }
        if (!own) continue;
        let w = 0;
        for (let t = 0.3; t <= own + EDGE + 0.25; t += 0.2) { const x = s.x + s.nx * t, z = s.z + s.nz * t; if (indoors(x, z) || wet(x, z) || fenced(x, z)) break; w = t; }
        s.w = Math.min(own + EDGE, w - 0.05);
        if (s.w < LEAST) { s.w = 0; continue; }
        for (let t = own + 0.6; t < 15 && !s.lived; t += 2.2) { const x = s.x + s.nx * t, z = s.z + s.nz * t; s.lived = court(x, z) || indoors(x, z) || fenced(x, z); }
      }
      this.lay(spots);
    }
  }

  /// Runs of it along one edge: short gaps between two houses are bridged, short bits left out.
  lay(spots) {
    const n = spots.length, runs = []; let from = -1, last = -1;
    for (let i = 0; i <= n; i++) {
      const s = spots[i];
      if (s && s.w && s.lived) { if (from < 0) from = i; last = i; }
      if (from >= 0 && (!s || !s.w || i - last > 14 / STEP)) { runs.push([from, last]); from = -1; }
    }
    for (const [a, b] of runs) {
      if ((b - a) * STEP < 9) continue;
      const run = spots.slice(a, b + 1), m = run.length;
      for (const d of [1, -1]) for (let i = d > 0 ? 1 : m - 2; i >= 0 && i < m; i += d) run[i].w = Math.min(run[i].w, run[i - d].w + 0.3);
      run.forEach((s, i) => { s.h = HIGH * Math.min(1, (0.25 + Math.min(i, m - 1 - i)) / 1.6); });      // it comes down to the street at both ends
      // fewer points where it runs straight
      const kept = [run[0]]; let k = 0;
      for (let i = 1; i < m; i++) {
        const p = run[k], q = run[i], far = i - k, turn = p.nx * q.nx + p.nz * q.nz < 0.995;
        if (i === m - 1 || i <= 2 || i >= m - 3 || far >= 5 || turn || Math.abs(q.w - p.w) > 0.12) { kept.push(q); k = i; }
      }
      let s = 0;
      for (let i = 0; i + 1 < kept.length; i++) {
        const p = kept[i], q = kept[i + 1], l = Math.hypot(q.x - p.x, q.z - p.z), piece = { p, q, s, l };
        s += l; this.pieces.push(piece);
        const r = Math.max(p.w, q.w) + 0.1; const span = [Math.min(p.x, q.x) - r, Math.min(p.z, q.z) - r, Math.max(p.x, q.x) + r, Math.max(p.z, q.z) + r]; this.quads.add(piece, ...span); this.about(...span);
      }
      this.runs.push(kept); this.length += s;
    }
  }

  court(x, z) { for (const c of this.courts.at(x, z)) { const [cx, cz, ux, uz, hl, hw] = c, dx = x - cx, dz = z - cz; if (Math.abs(dx * ux + dz * uz) < hl && Math.abs(dz * ux - dx * uz) < hw) return c; } return null; }

  /// Where on the pavement (x, z) is: { h, out, w }, `out` metres from its kerb, or null beside it.
  on(x, z) {
    if (!this.any(x, z)) return null;
    for (const { p, q, l } of this.quads.at(x, z)) {
      const dx = q.x - p.x, dz = q.z - p.z;
      let t = ((x - p.x) * dx + (z - p.z) * dz) / (l * l || 1);
      if (t < -0.6 || t > 1.6) continue;
      // between two normals that are not quite the same: once more with the one at that place
      for (let k = 0; k < 2; k++) { const nx = p.nx + (q.nx - p.nx) * t, nz = p.nz + (q.nz - p.nz) * t, out = (x - p.x - dx * t) * nx + (z - p.z - dz * t) * nz; t = ((x - nx * out - p.x) * dx + (z - nz * out - p.z) * dz) / (l * l || 1); }
      if (t < -0.02 || t > 1.02) continue;
      const nx = p.nx + (q.nx - p.nx) * t, nz = p.nz + (q.nz - p.nz) * t, out = (x - p.x - dx * t) * nx + (z - p.z - dz * t) * nz, w = p.w + (q.w - p.w) * t;
      if (out >= -0.02 && out <= w + 0.02) return { h: p.h + (q.h - p.h) * t, out, w };
    }
    return null;
  }

  /// How much higher than the land one stands at (x, z).
  raise(x, z) { if (!this.any(x, z)) return 0; const on = this.on(x, z); return on ? on.h : this.apron(x, z) || this.inside(x, z); }
  /// A forecourt slopes from the floor of its shop down to the street (shops.js draws it so): its four corners' heights come after its place.
  apron(x, z) {
    const c = this.court(x, z); if (!c) return 0; if (!this.land || c.length < 10) return HIGH;
    const dx = x - c[0], dz = z - c[1], s = (dx * c[2] + dz * c[3]) / c[4] * 0.5 + 0.5, t = (dz * c[2] - dx * c[3]) / c[5] * 0.5 + 0.5; return Math.max(0.02, (c[6] * (1 - s) + c[7] * s) * (1 - t) + (c[8] * (1 - s) + c[9] * s) * t - this.land(x, z));
  }
  /// The floor of a shop is level, whatever the land under it does (`land(x, z)`, once it is known).
  inside(x, z) { const r = this.room(x, z); return r ? (this.land && r.base !== undefined ? Math.max(0.02, r.base - this.land(x, z) + FLOOR) : FLOOR) : 0; }
  /// Whether what one stands on there has a height of its own: a floor, the stair or the slope up to it.
  level(x, z) { if (!this.land || !this.any(x, z) || this.on(x, z)) return false; const c = this.court(x, z); return c ? c.length >= 10 : this.room(x, z)?.base !== undefined; }
  /// Not part of what is sent from one thread to the other.
  over(land) { Object.defineProperty(this, 'land', { value: land, enumerable: false, configurable: true }); this.tiles?.clear?.(); return this; }
  /// Something of ours stands in that rectangle.
  about(x0, z0, x1, z1) {
    const { near } = this;
    for (let j = Math.max(0, Math.floor((z0 - 0.3 - near.z) / 3)); j <= Math.min(near.deep - 1, Math.floor((z1 + 0.3 - near.z) / 3)); j++) for (let i = Math.max(0, Math.floor((x0 - 0.3 - near.x) / 3)); i <= Math.min(near.wide - 1, Math.floor((x1 + 0.3 - near.x) / 3)); i++) near.on[j * near.wide + i] = 1;
  }
  /// Whether there is a pavement, a forecourt or a shop within three metres or so of (x, z): asked for everything that moves.
  any(x, z) { const { near: n } = this, i = Math.floor((x - n.x) / 3), j = Math.floor((z - n.z) / 3); return i >= 0 && j >= 0 && i < n.wide && j < n.deep && n.on[j * n.wide + i] === 1; }
  /// The same for feet and wheels: read off a lattice of a quarter of a metre, so that a step is taken over that much and not
  /// all at once. Each square of three metres is worked out the first time something stands in it. `y`: how high the land is there,
  /// when it is known: on a floor or a stair of ours one then stands at its height, whatever the land does between two dots.
  step(x, z, y = null) {
    if (!this.any(x, z)) return 0;
    const { near } = this, i = Math.floor((x - near.x) / 3), j = Math.floor((z - near.z) / 3), k = j * near.wide + i, x0 = near.x + i * 3, z0 = near.z + j * 3;
    let tile = this.tiles.get(k);
    if (!tile) { tile = new Float32Array(338); for (let b = 0; b < 13; b++) for (let a = 0; a < 13; a++) { const p = x0 + a / 4, q = z0 + b / 4, n = b * 13 + a; tile[n] = this.raise(p, q); tile[n + 169] = this.level(p, q) ? this.land(p, q) + tile[n] : NaN; } this.tiles.set(k, tile); }
    const u = (x - x0) * 4, v = (z - z0) * 4, a = Math.max(0, Math.min(11, Math.floor(u))), b = Math.max(0, Math.min(11, Math.floor(v))), s = u - a, t = v - b, n = b * 13 + a;
    const read = m => (tile[m] * (1 - s) + tile[m + 1] * s) * (1 - t) + (tile[m + 13] * (1 - s) + tile[m + 14] * s) * t;
    if (y !== null) { const floor = read(n + 169) - y; if (floor === floor) return floor; }
    return read(n);
  }

  /// The shop one may walk into that (x, z) is in, if any (shops.js: shopHouse).
  room(x, z) { for (const r of this.rooms.at(x, z)) { const [cx, cz, ux, uz, hl, hw] = r.at, dx = x - cx, dz = z - cz; if (Math.abs(dx * ux + dz * uz) < hl && Math.abs(dz * ux - dx * uz) < hw) return r; } return null; }

  /// Every square of `size` x `size` over `box` that it covers, forecourts included: `mark(index)`.
  cover(box, size, mark) {
    const sx = 1 / box[2] / size, sz = 1 / box[3] / size, over = (x0, z0, x1, z1, test) => {
      for (let j = Math.max(0, Math.floor((z0 - box[1]) / sz)); j <= Math.min(size - 1, Math.floor((z1 - box[1]) / sz)); j++) for (let i = Math.max(0, Math.floor((x0 - box[0]) / sx)); i <= Math.min(size - 1, Math.floor((x1 - box[0]) / sx)); i++) if (test(box[0] + (i + 0.5) * sx, box[1] + (j + 0.5) * sz)) mark(j * size + i);
    };
    for (const { p, q } of this.pieces) { const r = Math.max(p.w, q.w); over(Math.min(p.x, q.x) - r, Math.min(p.z, q.z) - r, Math.max(p.x, q.x) + r, Math.max(p.z, q.z) + r, (x, z) => !!this.on(x, z)); }
    for (const [x, z, ux, uz, hl, hw] of this.yards) { const r = Math.abs(ux * hl) + Math.abs(uz * hw), s = Math.abs(uz * hl) + Math.abs(ux * hw); over(x - r, z - s, x + r, z + s, (a, b) => this.court(a, b)); }
  }

  /// The meshes, as the worker packs its own (worker.js, `packed`): one for each square of `TILE` metres.
  meshes(ground) {
    const tiles = new Map(), tile = (x, z) => { const k = Math.floor(x / TILE) + ':' + Math.floor(z / TILE); return tiles.get(k) || tiles.set(k, { at: [], of: [], index: [] }).get(k); };
    const land = ground || (() => 0);
    for (const { p, q, s: far, l } of this.pieces) {
      const s = far % 1500, t = tile(p.x, p.z), at = (e, out, y) => { const x = e.x + e.nx * out, z = e.z + e.nz * out; return [x, land(x, z) + y, z]; };
      const strip = (a, b, ha, hb, kind, n, from = s, w0 = 0, w1 = 1) => {                        // from `a` out at height `ha` to `b` at `hb` (functions of the end)
        const first = t.at.length / 3, base = land(p.x, p.z);
        for (const [e, u] of [[p, from], [q, from + l]]) { t.at.push(...at(e, a(e), ha(e)), ...at(e, b(e), hb(e))); const m = n(e); for (const v of [w0, w1]) t.of.push(m[0], m[1], m[2], kind, u, v, base); }
        // seen from the side its normal looks to
        const [ax, ay, az, bx, by, bz, , , , cx, cy, cz] = t.at.slice(first * 3), u = [bx - ax, by - ay, bz - az], v = [cx - ax, cy - ay, cz - az], m = n(p);
        if ((u[1] * v[2] - u[2] * v[1]) * m[0] + (u[2] * v[0] - u[0] * v[2]) * m[1] + (u[0] * v[1] - u[1] * v[0]) * m[2] > 0) t.index.push(first, first + 1, first + 3, first, first + 3, first + 2);
        else t.index.push(first, first + 3, first + 1, first, first + 2, first + 3);
      };
      const top = () => [0, 1, 0], toRoad = e => [-e.nx, 0, -e.nz], away = e => [e.nx, 0, e.nz], up = more => e => e.h + more, foot = () => -0.05, O = v => () => v, inner = e => e.w;
      strip(O(0), O(0), foot, up(0), KIND.stones, toRoad, s, 0, 0.14);
      strip(O(0), O(0.17), up(0), up(0), KIND.stones, top, s, 0.14, 0.31);
      const guide = Math.min(p.w, q.w) > 1.2 ? [0.62, 0.92] : null;
      strip(O(0.17), guide ? O(guide[0]) : inner, up(0), up(0), KIND.slabs, top, s, 0.17, guide ? guide[0] : p.w);
      if (guide) { strip(O(guide[0]), O(guide[1]), up(0), up(0), KIND.guide, top, s, 0, 0.3); strip(O(guide[1]), inner, up(0), up(0), KIND.slabs, top, s, guide[1], Math.max(p.w, q.w)); }
      strip(inner, inner, up(0), foot, KIND.stones, away, s, 0.6, 0.74);
    }
    return [...tiles.values()].map(pack);
  }
}

/// 24 bytes a corner, positions in steps of the mesh's own box: as `packed` in worker.js.
function pack({ at, of, index }) {
  const n = at.length / 3, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n * 3; i++) { min[i % 3] = Math.min(min[i % 3], at[i]); max[i % 3] = Math.max(max[i % 3], at[i]); }
  for (let i = 0; i < n; i++) { min[1] = Math.min(min[1], of[i * 7 + 6]); max[1] = Math.max(max[1], of[i * 7 + 6]); }
  const scale = [0, 1, 2].map(c => Math.max(max[c] - min[c], 0.001) / 65535), out = new ArrayBuffer(n * 24), u16 = new Uint16Array(out), i16 = new Int16Array(out), i8 = new Int8Array(out), u8 = new Uint8Array(out);
  for (let i = 0; i < n; i++) {
    const o = i * 24, [nx, ny, nz, kind, u, v, base] = of.slice(i * 7, i * 7 + 7);
    for (let c = 0; c < 3; c++) u16[i * 12 + c] = (at[i * 3 + c] - min[c]) / scale[c] + 0.5;
    u16[i * 12 + 3] = (base - min[1]) / scale[1] + 0.5;
    i8[o + 8] = Math.round(nx * 127); i8[o + 9] = Math.round(ny * 127); i8[o + 10] = Math.round(nz * 127); i8[o + 11] = KERB;
    i16[i * 12 + 6] = Math.round(u * 20); i16[i * 12 + 7] = Math.round(v * 20);
    u8[o + 16] = kind; u8[o + 17] = 5;                                 // which of the kerbs' materials; the style of the island's houses
  }
  return { vertices: out, indices: n <= 65536 ? new Uint16Array(index) : new Uint32Array(index), min, max, origin: min.slice(), scale };
}

/// What stands on it stands higher: `lists`, by name, of seven numbers each (x, y, z...), changed in place. `land(x, z)`: the
/// ground without it; what hangs well over it, a corner of a roof, stays where it is.
export function lift(lists, pavements, land = () => 0) {
  let up = 0;
  for (const list of Object.values(lists || {})) for (let i = 0; i < list.length; i += 7) { const h = pavements.raise(list[i], list[i + 2]); if (h && list[i + 1] < land(list[i], list[i + 2]) + 0.8) { list[i + 1] += h; up++; } }
  return up;
}
