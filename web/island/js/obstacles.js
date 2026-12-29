// What nobody walks, rides or looks through in the Island Story: every wall, gate, trunk, stall, post and parked thing.
// None of it is listed by hand. Each shape's own triangles say where it stands, between the knee and the head, as a few
// boxes; its copies are then turned and stretched as the shaders do. What is drawn is what stops you.

import { fineShapes } from './refine.js';            // before stock.js: they ask for one another, and this is the end to begin with
import { STOCK } from './stock.js';
import { islandShapes } from './island.js';
import { KIND_OF } from './wild.js';
import { FLAT, wareShapes } from './streetware.js';

const LOW = 0.25, HIGH = 1.7;             // metres over the ground: under it one steps over, above it one walks beneath
const CELL = 16;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/// Alive, on a roof, or part of a wall that already stands: nothing of their own to bump into.
const FREE = new Set(['duck', 'surfer', 'rider', 'finial', 'corner', 'beam', 'ridge', 'door', 'bloom']);
/// A scooter left at the kerb, nose to +z: half its width, half its length and its height (rides.js draws it).
const SCOOTER = [[0, 0, 0.32, 0.92, 1.15]];
/// Walls, terraces and railings: what one may climb over (roam.js). Not a stall, a shrine or somebody's scooter.
const CLIMBED = new Set(['wall', 'parapet', 'plinth', 'slab', 'base', 'steps', 'bale', 'pillar']);
/// Unit boxes that are also told how deep they are.
const DEEP = new Set(['plinth', 'slab', 'ridge']);
/// A plant of size 1: how thick it is to walk into, and the crown a camera keeps out of: [radius, its middle, half its height].
const TRUNK = { broad: 0.34, coconut: 0.27, palm: 0.28, banana: 0.3, frangipani: 0.24, shrub: 0.62, thorn: 0.2, scrub: 0.5, mango: 0.32, banyan: 1.15 };
const CROWN = { broad: [3.2, 5.2, 1.6], mango: [2.6, 4.7, 2.3], banyan: [5.6, 7.6, 3.6], frangipani: [1.1, 2.6, 0.7], shrub: [0.8, 0.6, 0.7], banana: [0.7, 1.4, 1.0] };

/// The part of a triangle between two heights, as a polygon.
function band(points, low, high) {
  let cut = points;
  for (const [y, side] of [[low, 1], [high, -1]]) {
    const kept = [];
    for (let i = 0; i < cut.length; i++) {
      const a = cut[i], b = cut[(i + 1) % cut.length], da = (a[1] - y) * side, db = (b[1] - y) * side;
      if (da >= 0) kept.push(a);
      if (da >= 0 !== db >= 0) { const f = da / (da - db); kept.push([a[0] + (b[0] - a[0]) * f, y, a[2] + (b[2] - a[2]) * f]); }
    }
    cut = kept;
  }
  return cut;
}

/// Where a mesh stands in a body's way: boxes [x, z, half width, half depth, height of what stands there], in its own frame. `scale` is how
/// tall a copy of it is, for the shapes that are stretched to fit.
export function footprint(position, { index = null, stride = 3, scale = 1, low = LOW, high = HIGH } = {}) {
  const corners = index ? index.length : position.length / stride, at = i => { const o = (index ? index[i] : i) * stride; return [position[o], position[o + 1] * scale, position[o + 2]]; };
  const pieces = [], above = [];
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let t = 0; t + 2 < corners; t += 3) {
    const tri = [at(t), at(t + 1), at(t + 2)], cut = band(tri, low, high);
    if (tri.some(p => p[1] > high)) above.push(tri);
    if (!cut.length) continue;
    pieces.push(cut);
    for (const p of cut) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
  }
  if (!pieces.length) return [];
  const cell = Math.max(0.08, Math.max(x1 - x0, z1 - z0) / 72), w = Math.floor((x1 - x0) / cell) + 1, d = Math.floor((z1 - z0) / cell) + 1, top = new Float32Array(w * d);
  const paint = (cut, over) => {                 // over the cells a polygon covers; `over`: what hangs over cells already taken
    for (let i = 1; i + 1 < cut.length || i === 1; i++) {
      const a = cut[0], b = cut[Math.min(i, cut.length - 1)], c = cut[Math.min(i + 1, cut.length - 1)];
      const n = Math.min(160, Math.max(1, Math.ceil(Math.max(Math.hypot(b[0] - a[0], b[2] - a[2]), Math.hypot(c[0] - a[0], c[2] - a[2])) / cell * 1.5)));
      for (let u = 0; u <= n; u++) for (let v = 0; u + v <= n; v++) {
        const e = u / n, f = v / n, x = a[0] + (b[0] - a[0]) * e + (c[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * e + (c[1] - a[1]) * f, z = a[2] + (b[2] - a[2]) * e + (c[2] - a[2]) * f;
        const col = Math.floor((x - x0) / cell), row = Math.floor((z - z0) / cell);
        if (over && (col < 0 || row < 0 || col >= w || row >= d)) continue;
        const k = clamp(row, 0, d - 1) * w + clamp(col, 0, w - 1);
        if (y > top[k] && (!over || top[k])) top[k] = y;
      }
    }
  };
  const outside = tri => tri.every(p => p[0] < x0) || tri.every(p => p[0] > x1) || tri.every(p => p[2] < z0) || tri.every(p => p[2] > z1);
  pieces.forEach(cut => paint(cut, false));
  above.forEach(tri => { if (!outside(tri)) paint(tri, true); });
  // what is closed on every side is full: a flood from the outside leaves it dry
  const wet = new Uint8Array(w * d), queue = [];
  const pour = (i, j) => { const k = j * w + i; if (i >= 0 && j >= 0 && i < w && j < d && !wet[k] && !top[k]) { wet[k] = 1; queue.push(i, j); } };
  for (let i = 0; i < w; i++) { pour(i, 0); pour(i, d - 1); }
  for (let j = 0; j < d; j++) { pour(0, j); pour(w - 1, j); }
  while (queue.length) { const j = queue.pop(), i = queue.pop(); pour(i + 1, j); pour(i - 1, j); pour(i, j + 1); pour(i, j - 1); }
  // rows of full cells, then rows that match gathered into boxes
  const boxes = [], open = new Map();
  for (let j = 0; j <= d; j++) {
    const row = new Map();
    for (let i = 0; j < d && i < w; i++) {
      if (wet[j * w + i]) continue;
      const from = i;
      let y = 0;
      while (i < w && !wet[j * w + i]) y = Math.max(y, top[j * w + i++]);
      row.set(from + ':' + i, [from, i, j, y]);
    }
    for (const [key, b] of open) if (!row.has(key)) { boxes.push([...b, j]); open.delete(key); }
    for (const [key, [from, to, first, y]] of row) { const b = open.get(key); if (b) b[3] = Math.max(b[3], y); else open.set(key, [from, to, first, y]); }
  }
  const fit = (a, b, from, most) => [Math.max(from, from + a * cell), Math.min(most, from + b * cell)];
  return boxes.map(([i0, i1, j0, y, j1]) => {
    const [a, b] = fit(i0, i1, x0, x1), [c, e] = fit(j0, j1, z0, z1);
    return [(a + b) / 2, (c + e) / 2, Math.max(0.01, (b - a) / 2), Math.max(0.01, (e - c) / 2), y || high];
  });
}

/// How far (x, z) is from a box or a round thing: negative inside it.
const away = (o, x, z) => {
  const dx = x - o.x, dz = z - o.z;
  if (o.r) return Math.hypot(dx, dz) - o.r;
  const a = Math.abs(dx * o.ux + dz * o.uz) - o.hw, b = Math.abs(-dx * o.uz + dz * o.ux) - o.hd;
  return a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b);
};

const FEET = new Map();                     // what each shape stands on, by its height: the same on every ground of the island

export class Obstacles {
  /// `world`: the district's things, plants and posts. `clear(x, z)`: whether the town's own place was cleared there.
  constructor(world, clear = () => false) {
    this.world = world;
    this.clear = clear;
    this.cells = new Map();                 // what is known of each cell, worked out the first time someone comes near
    this.waiting = new Map();               // the copies whose middle lies in it: [name or kind, index]
    this.shapes = new Map();
    const fine = { ...fineShapes(), ...wareShapes() }, plain = { ...islandShapes(), ...wareShapes() };
    for (const [name, list] of Object.entries({ ...world.things, ...world.wares })) {
      if (FREE.has(name) || FLAT.has(name) || !plain[name] || !list.length) continue;
      this.shapes.set(name, { list, mesh: fine[name] || plain[name], boxes: FEET.get(name) || FEET.set(name, new Map()).get(name), always: name === 'scooter' ? SCOOTER : null });
      for (let i = 0; i < list.length; i += 7) this.wait(list[i], list[i + 2], name, i);
    }
    const trees = world.trees || [], posts = world.posts || [];
    for (let i = 0; i + 6 < trees.length; i += 7) if (TRUNK[KIND_OF[trees[i + 5]]]) this.wait(trees[i], trees[i + 2], '#tree', i);
    for (let i = 0; i + 3 < posts.length; i += 4) this.wait((posts[i] + posts[i + 2]) / 2, (posts[i + 1] + posts[i + 3]) / 2, '#post', i);
    this.own = [];                          // the town's own places: added once their models are known
  }

  /// Whether the gate number `i` lets one through: doors.js says so, once there are any.
  ajar(i) { return !!this.doors && (this.pass || this.doors.ajar(i)); }

  wait(x, z, name, i) {
    const key = Math.floor(x / CELL) * 100000 + Math.floor(z / CELL);
    (this.waiting.get(key) || this.waiting.set(key, []).get(key)).push(name, i);
  }

  /// A thing of the town's own: `boxes` as footprint() gives them, standing at (x, z) turned by `yaw`.
  add(boxes, { x, z, yaw = 0, scale = 1 }) {
    const ux = Math.cos(yaw), uz = Math.sin(yaw);
    for (const [bx, bz, hw, hd, top] of boxes) this.put({ x: x + (bx * ux - bz * uz) * scale, z: z + (bx * uz + bz * ux) * scale, ux, uz, hw: hw * scale, hd: hd * scale, y: this.world.ground(x, z), top: top * scale });
  }

  /// A plant of the town's own.
  grow(kind, x, z, size = 1) { this.plant(kind, x, z, this.world.ground(x, z), size, o => this.put(o)); }

  put(o) { this.own.push(o); this.cells.clear(); }

  plant(kind, x, z, y, size, put) {
    put({ x, z, r: TRUNK[kind] * size, y, top: kind === 'shrub' || kind === 'scrub' ? 1.1 * size : 6 * size });
    const crown = CROWN[kind];
    if (crown) put({ x, z, r: crown[0] * size, y: y + (crown[1] - crown[2]) * size, top: crown[2] * 2 * size, leaves: true });
  }

  /// Everything that reaches into the cell of (x, z).
  near(x, z) {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL), key = i * 100000 + j;
    let list = this.cells.get(key);
    if (list) return list;
    list = [];
    const mx = (i + 0.5) * CELL, mz = (j + 0.5) * CELL;
    const keep = o => { if (Math.hypot(o.x - mx, o.z - mz) < CELL * 0.71 + 1.2 + (o.r || Math.hypot(o.hw, o.hd))) list.push(o); };
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      const waiting = this.waiting.get(a * 100000 + b) || [];
      for (let k = 0; k < waiting.length; k += 2) this.stand(waiting[k], waiting[k + 1], keep);
    }
    this.own.forEach(keep);
    if (this.cells.size > 600) this.cells.clear();
    this.cells.set(key, list);
    return list;
  }

  /// One copy of something, as the boxes and rounds it stands on.
  stand(name, i, keep) {
    if (name === '#post') {
      const [ax, az, bx, bz] = this.world.posts.subarray(i, i + 4), l = Math.hypot(bx - ax, bz - az) || 1;
      return keep({ x: (ax + bx) / 2, z: (az + bz) / 2, ux: (bx - ax) / l, uz: (bz - az) / l, hw: l / 2, hd: 0.02, y: this.world.ground(ax, az), top: HIGH, climb: true });
    }
    if (name === '#tree') {
      const [x, y, z, size, , type] = this.world.trees.subarray(i, i + 7);
      return this.clear(x, z) ? undefined : this.plant(KIND_OF[type], x, z, y, size, keep);
    }
    const { list, mesh, boxes, always } = this.shapes.get(name), [x, y, z, long, angle, tall, paint] = list.subarray(i, i + 7);
    if (this.clear(x, z) || (STOCK[name] && y > this.world.ground(x, z) + 2)) return;       // what stands on a terrace is in nobody's way below
    const size = tall.toFixed(1);
    if (!boxes.has(size)) boxes.set(size, always || footprint(mesh, { stride: 7, scale: +size }));
    const ux = Math.cos(angle), uz = -Math.sin(angle), deep = DEEP.has(name) && paint >= 1 ? Math.floor(paint) / 20 : 1;
    if (name === 'gate') keep({ x, z, ux, uz, hw: 0.68 * long, hd: 0.05, y, top: 2.36 * tall, door: i }), keep({ x, z, ux, uz, hw: 0.68 * long, hd: 0.42, y: y + 2.4 * tall, top: 1.9 * tall, leaves: true });          // its two leaves (doors.js), and the roof over them
    for (const [bx, bz, hw, hd, top] of boxes.get(size)) keep({ x: x + bx * long * ux - bz * deep * uz, z: z + bx * long * uz + bz * deep * ux, ux, uz, hw: hw * long, hd: hd * deep, y, top, climb: CLIMBED.has(name), rough: !!always });          // rough: only as much room as it takes, not where its top is
  }

  /// The first thing within `room` metres of (x, z), or null. `from`: whoever is already that close to it may walk away.
  /// `over`: what does not reach this height is stepped on (roam.js).
  hit(x, z, room, from = null, over = -Infinity) {
    for (const o of this.near(x, z)) {
      if (o.leaves || o.y + o.top <= over || o.door !== undefined && this.ajar(o.door)) continue;
      const d = away(o, x, z);
      if (d >= room) continue;
      if (from) { const was = away(o, from.x, from.z); if (was < room && d >= was) continue; }
      return o;
    }
    return null;
  }

  /// What stands right under (x, z), a foot's width around it.
  under(x, z) { return this.near(x, z).filter(o => !o.leaves && o.door === undefined && away(o, x, z) < 0.12); }

  /// Is (x, y, z), a camera's place, inside something or in the `leaves` of a tree?
  inside(x, y, z, room = 0.3, leaves = true) {
    for (const o of this.near(x, z)) {
      if (y <= o.y - room || y >= o.y + o.top + room || !leaves && o.leaves) continue;                                     // most are lower than a head: ruled out first
      const far = (o.r || (o.round ||= Math.hypot(o.hw, o.hd))) + room; if (Math.abs(x - o.x) > far || Math.abs(z - o.z) > far) continue;
      if (away(o, x, z) < room && !(o.door !== undefined && this.ajar(o.door))) return true;
    }
    return false;
  }
}
