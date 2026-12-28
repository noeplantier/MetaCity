// Puts every small thing of a Balinese town where it can really stand, before the Island Story draws it. The geometry
// worker lays walls, gates, shrines, scooters, stalls and trees out one kind after another, each clear of the houses'
// outlines but blind to the verandas, the walls and to one another. Here they are gone through in the order a street is
// built: houses, then what is part of them, then yards, then what is put down in them. Something in the way is moved
// aside by a step or two; a wall is cut where it meets a house; what fits nowhere is left out. The other views of the
// district do not go through here: they stay as they are.

import { Obstacles, footprint } from './obstacles.js';
import { Disorder, rough } from './disorder.js';
import { places } from './streetlife.js';
import { wareShapes } from './streetware.js';
import { mend, unslab, stations } from './roads.js';
import { setOut, thinned } from './seafront.js';
import { inWater } from './coast.js';

const CELL = 5;
const TRUNK = [0.3, 0.28, 0.3, 0.3, 0.24, 0.6, 0.34, 0.27, 0.2, 0.5, 0.32, 1.4];                    // by type of plant, as in worker.js
const SPREAD = [1.1, 0.8, 1, 0.7, 0.9, 0.6, 1.2, 0.8, 1, 0.6, 1.2, 1.6];                         // how far apart two of them grow

/// Parts of a house: they stay where they are; steps that would come out inside the next house are left out.
const HOUSE = ['plinth', 'slab'], TEMPLES = /^temple/;
/// What is put down, the most rooted first, and how much room it wants around it.
const PUT = [['shrine', 0.12], ['altar', 0.12], ['warung', 0.15], ['vendor', 0.15], ['shade', 0.1], ['loungers', 0.1], ['jukung', 0.2], ['boards', 0.15], ['penjor', 0.1], ['scooter', 0.06]];

/// What lies near a point, by squares of five metres. It is asked a million times for one town: the squares of the box `about` are in one
/// array, those further out in a map.
class Cells {
  constructor(about = null) {
    this.map = new Map(); this.i = this.j = this.n = this.m = 0; this.rows = null;
    if (about) { this.i = Math.floor(about.minX / CELL) - 20; this.j = Math.floor(about.minZ / CELL) - 20; this.n = Math.ceil(about.maxX / CELL) + 20 - this.i; this.m = Math.ceil(about.maxZ / CELL) + 20 - this.j; this.rows = new Array(this.n * this.m).fill(null); }
  }
  add(item, x0, z0, x1, z1) {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const a = i - this.i, b = j - this.j;
      if (a >= 0 && b >= 0 && a < this.n && b < this.m) { const l = this.rows[b * this.n + a]; l ? l.push(item) : this.rows[b * this.n + a] = [item]; }
      else { const k = i * 100003 + j, l = this.map.get(k); l ? l.push(item) : this.map.set(k, [item]); }
    }
  }
  at(x, z) {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL), a = i - this.i, b = j - this.j;
    return (a >= 0 && b >= 0 && a < this.n && b < this.m ? this.rows[b * this.n + a] : this.map.get(i * 100003 + j)) || NONE;
  }
}
const NONE = [], chance = n => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };

/// The points of a box to try: its rim and its middle, half a metre apart at most.
function points(b, room = 0) {
  if (b.r) { const r = b.r + room, out = [[b.x, b.z]]; for (let k = 0; k < 8; k++) out.push([b.x + Math.cos(k * 0.785) * r, b.z + Math.sin(k * 0.785) * r]); return out; }
  const hw = b.hw + room, hd = b.hd + room, n = Math.max(1, Math.ceil(hw / 0.25)), m = Math.max(1, Math.ceil(hd / 0.25)), out = [];
  for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) { const a = hw * i / n, c = hd * j / m; out.push([b.x + a * b.ux - c * b.uz, b.z + a * b.uz + c * b.ux]); }
  return out;
}
const COS = Array.from({ length: 8 }, (_, k) => Math.cos(k * 0.785)), SIN = Array.from({ length: 8 }, (_, k) => Math.sin(k * 0.785));
/// Whether `test` holds at one of those points of the box `b` moved by (dx, dz), in the same order, without a list of them.
function touches(b, dx, dz, room, test) {
  const x = b.x + dx, z = b.z + dz;
  if (b.r) { const r = b.r + room; if (test(x, z)) return true; for (let k = 0; k < 8; k++) if (test(x + COS[k] * r, z + SIN[k] * r)) return true; return false; }
  const hw = b.hw + room, hd = b.hd + room, n = Math.max(1, Math.ceil(hw / 0.25)), m = Math.max(1, Math.ceil(hd / 0.25)), { ux, uz } = b;
  for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) { const a = hw * i / n, c = hd * j / m; if (test(x + a * ux - c * uz, z + a * uz + c * ux)) return true; }
  return false;
}
const within = (b, x, z) => { const dx = x - b.x, dz = z - b.z; return b.r ? dx * dx + dz * dz < b.r * b.r : Math.abs(dx * b.ux + dz * b.uz) < b.hw && Math.abs(dz * b.ux - dx * b.uz) < b.hd; };

/// `geo`: what the worker made (pick, lanes, props, trees, chunks); `ground(x, z)`: the height of the land; `area`: the box one may
/// walk in, past which things stay as they were. Changes geo.props and geo.trees, mends geo.lanes, writes geo.floors (the
/// raised floors of the houses, as rings) for the streets, and answers how many things of each kind were moved, cut and left out.
/// `rules`: how untidy this town is (disorder.js); with them it also writes geo.wares, what lies about in the streets, by
/// name like geo.props; geo.worn, the ground worn bare; and geo.park(items, kinds), for the traffic's parked vehicles.
/// `keep`: places to leave clear, [x, z, radius]. `beach` and `rows`: how the town furnishes its seafront (seafront.js); what it sets
/// out and finds room is written in geo.rows, and its trees join the others.
export function tidy(geo, ground, area = null, { rules = null, living = null, keep = [], beach = null, rows = [], lines = {} } = {}) {
  const beyond = (x, z) => area !== null && (x < area.minX - 80 || x > area.maxX + 80 || z < area.minZ - 80 || z > area.maxZ + 80);
  const { pick } = geo, houses = new Cells(area), streets = new Cells(area), solid = new Cells(area), done = {};
  const count = (name, what) => { (done[name] ||= { moved: 0, cut: 0, out: 0 })[what]++; };
  for (let i = 0; i + 1 < pick.starts.length; i++) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let k = pick.starts[i]; k < pick.starts[i + 1]; k++) { const x = pick.coords[k * 2], z = pick.coords[k * 2 + 1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    if (x1 > x0) houses.add([x0, z0, x1, z1, pick.starts[i], pick.starts[i + 1]], x0, z0, x1, z1);
  }
  const indoors = (x, z) => {
    for (const [x0, z0, x1, z1, from, to] of houses.at(x, z)) {
      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      let odd = false;
      for (let i = from, j = to - 1; i < to; j = i++) { const ax = pick.coords[i * 2], az = pick.coords[i * 2 + 1], bx = pick.coords[j * 2], bz = pick.coords[j * 2 + 1]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) odd = !odd; }
      if (odd) return true;
    }
    return false;
  };
  const own = beach ? thinned(geo.props, beach) : geo.props, things = rules && own.scooter ? { ...own, scooter: rough(own.scooter, rules) } : own;
  const kit = new Obstacles({ things, trees: [], posts: [], ground }), props = { ...things };
  const boxes = (name, i) => { const out = []; if (kit.shapes.has(name)) kit.stand(name, i, b => out.push(b)); return out; };
  // the streets first: what a house is drawn on counts as the house, or its veranda would stand on the road
  const floors = geo.floors = HOUSE.flatMap(name => { const list = props[name] || NONE, out = []; for (let i = 0; i < list.length; i += 7) if (!beyond(list[i], list[i + 2])) for (const b of boxes(name, i)) out.push([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [b.x + u * b.hw * b.ux - v * b.hd * b.uz, b.z + u * b.hw * b.uz + v * b.hd * b.ux])); return out; });
  const mended = mend(geo.lanes, pick, floors), lanes = geo.lanes = mended.lanes;
  done.streets = { ...mended.done, slabs: unslab(geo.chunks || NONE) };
  const ways = stations(lanes, pick, floors);
  const trails = new Cells(area);                          // the footpaths: nothing is left lying on them
  for (const { kind, points: p } of ways) for (let i = 0; i + 1 < p.length; i++) {
    const [ax, az, nx, nz, al, ar, q] = p[i], [bx, bz, , , bl, br, r] = p[i + 1], w = Math.max(-al, ar, -bl, br) + 0.5; if (q !== r || beyond(ax, az)) continue;
    (kind ? streets : trails).add([ax, az, bx - ax, bz - az, nx, nz, al, ar, bl, br], Math.min(ax, bx) - w, Math.min(az, bz) - w, Math.max(ax, bx) + w, Math.max(az, bz) + w);
  }
  /// On the road as roads.js lays it, or within `room` of it.
  const street = (x, z, room = 0.1, on = streets) => {
    for (const s of on.at(x, z)) {
      const px = x - s[0], pz = z - s[1], t = (px * s[2] + pz * s[3]) / (s[2] * s[2] + s[3] * s[3] || 1); if (t < -0.02 || t > 1.02) continue;
      const u = px * s[4] + pz * s[5]; if (u > s[6] + (s[8] - s[6]) * t - room && u < s[7] + (s[9] - s[7]) * t + room) return true;
    }
    return false;
  };

  const settle = b => { const r = b.r || Math.abs(b.hw * b.ux) + Math.abs(b.hd * b.uz), s = b.r || Math.abs(b.hw * b.uz) + Math.abs(b.hd * b.ux); solid.add(b, b.x - r, b.z - s, b.x + r, b.z + s); };
  const taken = (x, z, y) => { for (const b of solid.at(x, z)) if (within(b, x, z) && Math.abs(b.y - y) < 2.5) return true; return false; };
  const blocked = (list, dx, dz, room, on) => list.some(b => touches(b, dx, dz, room, (x, z) => indoors(x, z) || street(x, z, 0) || on && (street(x, z, -0.15, on) || stood(x, z)) || taken(x, z, b.y)));
  const each = (name, visit) => {
    const list = props[name]; if (!list) return;
    const kept = []; let n = 0;
    for (let i = 0; i < list.length; i += 7) { const own = list.subarray(i, i + 7), row = beyond(own[0], own[2]) ? own : visit(i, own); if (row) { kept.push(row); n += row.length; } }
    const all = props[name] = new Float32Array(n); n = 0; for (const row of kept) { all.set(row, n); n += row.length; }
  };
  // the way aside: a step, then two, first the shortest; never out onto the street
  const STEPS = []; for (const r of [0.35, 0.7, 1.05, 1.4, 1.9, 2.5]) for (let k = 0; k < 12; k++) STEPS.push([Math.cos(k * Math.PI / 6) * r, Math.sin(k * Math.PI / 6) * r]);
  const aside = (list, x, z, room, reach = 2.6, on = null) => {       // on: the footpaths, for what must not stand on them, nor where somebody of the town does
    if (!list.length || !blocked(list, 0, 0, room, on)) return [0, 0];
    return STEPS.find(([dx, dz]) => Math.hypot(dx, dz) <= reach && !blocked(list, dx, dz, room, on)) || null;
  };
  const shift = (list, [dx, dz]) => list.forEach(b => settle({ ...b, x: b.x + dx, z: b.z + dz }));

  const plinths = new Cells();                             // what the houses are drawn on, for the pavements to stop at (pavement.js)
  for (const name of HOUSE) each(name, (i, row) => { for (const b of boxes(name, i)) { settle(b); const r = b.r || b.hw + b.hd; plinths.add(b, b.x - r, b.z - r, b.x + r, b.z + r); } return row; });
  each('steps', (i, row) => { const b = boxes('steps', i); if (b.some(q => indoors(q.x, q.z) || points(q).some(([x, z]) => street(x, z, 0))) || indoors(row[0], row[2])) { count('steps', 'out'); return null; } b.forEach(settle); return row; });
  const temples = Object.keys(props).filter(n => TEMPLES.test(n)), hosts = [];
  for (const name of temples) each(name, (i, row) => { const b = boxes(name, i), to = aside(b, row[0], row[2], 0.05); if (!to) { count(name, 'out'); return null; } if (to[0] || to[1]) { count(name, 'moved'); row = row.slice(); row[0] += to[0]; row[2] += to[1]; row[1] += ground(row[0], row[2]) - ground(row[0] - to[0], row[2] - to[1]); } shift(b, to); return row; });

  // walls and the gates in them: a wall stops where it meets a house, a veranda or a temple
  each('gate', (i, row) => { const b = boxes('gate', i); if (blocked(b, 0, 0, -0.04)) { count('gate', 'out'); return null; } b.forEach(settle); return row; });
  const ends = [], shut = (x, z, y) => indoors(x, z) || street(x, z, 0.2) || taken(x, z, y);
  each('wall', (i, row) => {
    const [x, , z, long, angle] = row, ux = Math.cos(angle), uz = -Math.sin(angle), n = Math.max(2, Math.ceil(long / 0.3)), y = row[1];
    let best = [0, -1], from = 0;
    for (let k = 0; k <= n + 1; k++) {
      const u = (k / n - 0.5) * long, free = k <= n && !shut(x + ux * u - uz * -0.12, z + uz * u + ux * -0.12, y) && !shut(x + ux * u - uz * 0.12, z + uz * u + ux * 0.12, y);
      if (!free) { if (k - 1 - from > best[1] - best[0]) best = [from, k - 1]; from = k + 1; }
    }
    if (best[0] === 0 && best[1] === n) { ends.push(row); return row; }
    const a = (best[0] / n - 0.5) * long, b = (best[1] / n - 0.5) * long;
    if (b - a < 0.7) { count('wall', 'out'); return null; }
    count('wall', 'cut');
    const cut = row.slice(); cut[0] = x + ux * (a + b) / 2; cut[2] = z + uz * (a + b) / 2; cut[3] = b - a; cut[1] = ground(cut[0], cut[2]) + y - ground(x, z);
    ends.push(cut); return cut;
  });
  const masonry = new Cells(area);
  for (const [x, y, z, long, angle] of ends) { const b = { x, z, ux: Math.cos(angle), uz: -Math.sin(angle), hw: long / 2, hd: 0.14, y }; settle(b); masonry.add(b, x - long / 2 - 0.5, z - long / 2 - 0.5, x + long / 2 + 0.5, z + long / 2 + 0.5); }
  const beside = (x, z, room) => masonry.at(x, z).some(b => { const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.ux + dz * b.uz) < b.hw + room && Math.abs(dz * b.ux - dx * b.uz) < b.hd + room; });
  each('pillar', (i, row) => {
    if (indoors(row[0], row[2]) || !beside(row[0], row[2], 0.45) || boxes('pillar', i).some(b => solid.at(b.x, b.z).some(s => s.hd !== 0.14 && within(s, b.x, b.z)))) { count('pillar', 'out'); return null; }
    boxes('pillar', i).forEach(settle); return row;
  });
  each('bloom', (i, row) => (beside(row[0], row[2], 0.5) ? row : (count('bloom', 'out'), null)));       // a bougainvillea hangs over a wall

  // what lies about in the street, once the stalls stand and before the scooters are squeezed in between
  const grown = new Cells(area), doors = new Cells(area), clearings = new Cells(area), wares = {}, feet = new Map();
  for (const k of keep) clearings.add(k, k[0] - k[2], k[1] - k[2], k[0] + k[2], k[1] + k[2]);
  const stood = (x, z) => { for (const k of clearings.at(x, z)) if (k[2] <= 2 && Math.hypot(k[0] - x, k[1] - z) < 0.7) return true; return false; };       // where somebody of the town stands or sits: no stall is set on them
  const cleared = (x, z) => { for (const k of clearings.at(x, z)) if (Math.hypot(k[0] - x, k[1] - z) < k[2]) return true; return false; };
  const before = (name, near, far, half) => { const l = props[name] || NONE; for (let i = 0; i < l.length; i += 7) { const [x, , z, , angle] = l.subarray(i, i + 7), ux = Math.cos(angle), uz = -Math.sin(angle), v = (near + far) / 2, r = (far - near) / 2 + half; if (!beyond(x, z)) doors.add({ x: x - uz * v, z: z + ux * v, ux, uz, hw: half, hd: (far - near) / 2, y: 0 }, x - uz * v - r, z + ux * v - r, x - uz * v + r, z + ux * v + r); } };
  const full = (x, z, y) => indoors(x, z) || street(x, z, 0.35) || street(x, z, 0, trails) || taken(x, z, y) || doors.at(x, z).some(b => within(b, x, z)) || grown.at(x, z).some(t => Math.hypot(t[0] - x, t[1] - z) < t[3] + 0.1);
  const put = (name, row) => (wares[name] ||= []).push(...row);
  const lend = {
    ways, street, indoors, within: (x, z) => !beyond(x, z), free: (x, z) => !beyond(x, z) && !cleared(x, z),
    fit(name, x, z, angle, { reach = 1, paint = null } = {}) {
      if (!feet.has(name)) feet.set(name, footprint(wareShapes()[name], { stride: 7 }));
      const ux = Math.cos(angle), uz = -Math.sin(angle), y = ground(x, z), b = feet.get(name).map(([bx, bz, hw, hd]) => ({ x: x + bx * ux - bz * uz, z: z + bx * uz + bz * ux, ux, uz, hw, hd, y }));
      const bad = ([dx, dz]) => !lend.free(x + dx, z + dz) || b.some(q => touches(q, dx, dz, 0.05, (px, pz) => full(px, pz, y)));
      const to = bad([0, 0]) ? STEPS.find(d => Math.hypot(...d) <= reach && !bad(d)) : [0, 0];
      if (!to) { count(name, 'out'); return null; }
      const row = [x + to[0], ground(x + to[0], z + to[1]), z + to[1], 1, angle, 1, paint ?? Math.min(0.99, Math.abs(Math.sin(x * 7.1 + z * 3.3)))];
      shift(b, to); put(name, row); return row;
    },
    pave(x, z, angle, wide, deep, tint) {                         // one slab after another, each on the ground where it lies: a single one would hang over a slope
      const n = Math.max(1, Math.round(deep / 0.75)), long = deep / n, fx = Math.sin(angle), fz = Math.cos(angle);
      for (let k = 0; k < n; k++) { const v = (k + 0.5) * long - deep / 2, px = x + fx * v, pz = z + fz * v, w = wide / 2, l = long / 2, low = Math.min(...[[w, l], [w, -l], [-w, l], [-w, -l]].map(([a, b]) => ground(px + fz * a + fx * b, pz - fx * a + fz * b))); put('apron', [px, (ground(px, pz) + low) / 2, pz, wide, angle, 0.045, Math.max(1, Math.round((long - 0.03) * 20)) + tint * 0.9]); }
    },
    wall(x, z, angle, long) { if (indoors(x, z) || street(x, z, 0.3) || taken(x, z, ground(x, z))) return; const b = { x, z, ux: Math.cos(angle), uz: -Math.sin(angle), hw: long / 2, hd: 0.12, y: ground(x, z) }; settle(b); put('parapet', [x, b.y, z, long, angle, 1, 0.5]); },
    room: (x, z, dx, dz, hl, hw) => { const y = ground(x, z); return !touches({ x, z, ux: dx, uz: dz, hw: hl, hd: hw }, 0, 0, 0.12, (px, pz) => full(px, pz, y)); },
    take: (x, z, dx, dz, hl, hw) => settle({ x, z, ux: dx, uz: dz, hw: hl, hd: hw, y: ground(x, z) }),
  };
  const mess = rules && new Disorder(rules, lend), rowsOf = name => { const l = props[name] || NONE, out = []; for (let i = 0; i < l.length; i += 7) if (!beyond(l[i], l[i + 2])) out.push(l.subarray(i, i + 7)); return out; };
  if (mess) { before('gate', 0.4, 3.4, 0.85); before('steps', 0.6, 1.9, 0.8); }
  // the low walls of the bridges, over ditches and over water, in every town: as wide apart as the street that crosses there
  const spans = mended.spans.concat((geo.spans || []).map(({ points: p }) => {
    const [a, b] = p.length === 2 ? p : [p[(p.length >> 1) - 1], p[p.length >> 1]], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; let kind = 0, least = 5;
    for (const w of ways) for (const [px, pz] of w.points) { const d = Math.hypot(px - x, pz - z); if (d < least) { least = d; kind = w.kind; } }
    return { kind, points: p };
  }));
  (mess || new Disorder(null, lend)).bridges(spans); done.streets.water = (geo.spans || []).length;

  for (const [name, room] of PUT) { if (name === 'scooter' && mess) { mess.stalls(rowsOf('warung')); mess.stalls(rowsOf('vendor'), true); mess.gates(rowsOf('gate')); } each(name, (i, row) => {
    const b = boxes(name, i), to = aside(b, row[0], row[2], room, 2.6, trails);
    if (!to) { count(name, 'out'); hosts.push([row[0], row[2], null]); return null; }
    hosts.push([row[0], row[2], to]);
    if (to[0] || to[1]) { count(name, 'moved'); row = row.slice(); row[0] += to[0]; row[2] += to[1]; row[1] += ground(row[0], row[2]) - ground(row[0] - to[0], row[2] - to[1]); }
    shift(b, to); return row;
  }); }
  // a parasol goes with the shrine or the loungers it shades
  const near = new Cells(); hosts.forEach(h => near.add(h, h[0] - 1.1, h[1] - 1.1, h[0] + 1.1, h[1] + 1.1));
  each('parasol', (i, row) => {
    const shape = boxes('parasol', i);
    const host = near.at(row[0], row[2]).reduce((a, h) => { const d = Math.hypot(h[0] - row[0], h[1] - row[2]); return d < 1.1 && (!a || d < a[0]) ? [d, h] : a; }, null)?.[1];
    if (host && !host[2]) { count('parasol', 'out'); return null; }
    row = row.slice(); if (host) { row[0] += host[2][0]; row[2] += host[2][1]; }
    const by = host ? host[2] : [0, 0], foot = shape.map(b => ({ ...b, x: b.x + by[0], z: b.z + by[1] })), over = host && Math.hypot(host[0] + by[0] - row[0], host[1] + by[1] - row[2]) < 0.4;       // over a pair of loungers it stands between them
    const to = over ? (points(foot[0] || { x: row[0], z: row[2], r: 0.1 }).some(([x, z]) => indoors(x, z)) ? null : [0, 0]) : aside(foot, row[0], row[2], 0.02, 1.4);
    if (!to || indoors(row[0] + to[0], row[2] + to[1])) { count('parasol', 'out'); return null; }
    if (to[0] || to[1] || (host && (host[2][0] || host[2][1]))) count('parasol', 'moved');
    row[0] += to[0]; row[2] += to[1]; row[1] = ground(row[0], row[2]); shift(foot, to); return row;
  });

  // what the town sets out itself: it gives way to all that, and to those who walk
  const walks = new Cells(), rowed = setOut(rows, lines);
  if (rowed.length) for (let r = 0; r + 1 < lanes.starts.length; r++) {
    const half = [1.1, 0, 0, 0, 0, 0, 0, 0, 2.85][lanes.kinds[r]]; if (!half) continue;
    for (let k = lanes.starts[r]; k + 1 < lanes.starts[r + 1]; k++) { const [ax, az, bx, bz] = lanes.coords.subarray(k * 2, k * 2 + 4), l = Math.hypot(bx - ax, bz - az), w = half + 1; if (l > 0.05) walks.add({ x: (ax + bx) / 2, z: (az + bz) / 2, ux: (bx - ax) / l, uz: (bz - az) / l, hw: l / 2 + 0.3, hd: half }, Math.min(ax, bx) - w, Math.min(az, bz) - w, Math.max(ax, bx) + w, Math.max(az, bz) + w); }
  }
  const clear = ({ x, z, room }) => !keep.some(k => Math.hypot(k[0] - x, k[1] - z) < k[2] * 0.6 + room) && points({ x, z, r: room }).every(([px, pz]) => !indoors(px, pz) && !street(px, pz, 0.2) && !taken(px, pz, ground(x, z)) && !walks.at(px, pz).some(w => within(w, px, pz)));
  const moored = p => !geo.water || [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].every(([a, b]) => inWater(geo.water, p.x + a, p.z + b));      // with water all round, or it would lie on the beach
  geo.rows = rowed.filter(p => {
    if (p.plant !== undefined) return false;
    if (p.afloat ? !moored(p) : !p.over && !clear(p)) { count(p.model, 'out'); return false; }
    settle({ x: p.x, z: p.z, r: p.room, y: ground(p.x, p.z) }); return true;
  });

  // plants last: a trunk needs the ground it grows from, clear of what was built and of the next trunk
  const planted = rowed.filter(p => p.plant !== undefined && (clear(p) || (count('tree', 'out'), false))), kept = [], trees = planted.length ? new Float32Array([...geo.trees, ...planted.flatMap(p => [p.x, ground(p.x, p.z), p.z, p.scale, p.yaw, p.plant, chance(p.x + p.z)])]) : geo.trees;
  for (let i = 0; i + 6 < trees.length; i += 7) {
    const [x, y, z, size, , type] = trees.subarray(i, i + 7), r = (TRUNK[type] || 0.3) * size, gap = (SPREAD[type] || 1) * size * 0.8;
    const clash = (px, pz) => {
      if (street(px, pz, r + 0.15)) return true;
      for (let k = 0; k < 8; k++) if (indoors(px + Math.cos(k * 0.785) * (r + 0.3), pz + Math.sin(k * 0.785) * (r + 0.3))) return true;
      for (let k = 0; k < 9; k++) { const q = k < 8 ? r + 0.05 : 0; if (taken(px + Math.cos(k * 0.785) * q, pz + Math.sin(k * 0.785) * q, y)) return true; }
      return grown.at(px, pz).some(t => Math.hypot(t[0] - px, t[1] - pz) < Math.min(t[2], gap));
    };
    let to = [0, 0];
    if (beyond(x, z)) { for (let k = 0; k < 7; k++) kept.push(trees[i + k]); continue; }
    if (clash(x, z)) to = STEPS.find(([dx, dz]) => !clash(x + dx, z + dz));
    if (!to) { count('tree', 'out'); continue; }
    const px = x + to[0], pz = z + to[1];
    if (to[0] || to[1]) count('tree', 'moved');
    grown.add([px, pz, gap, r], px - 1.8, pz - 1.8, px + 1.8, pz + 1.8);
    kept.push(px, to[0] || to[1] ? y + ground(px, pz) - ground(x, z) : y, pz, trees[i + 3], trees[i + 4], trees[i + 5], trees[i + 6]);
  }
  geo.indoors = (x, z) => indoors(x, z) || plinths.at(x, z).some(b => within(b, x, z));
  geo.props = props; geo.trees = new Float32Array(kept);
  if (mess) mess.verges(ways);
  if (mess || wares.parapet) geo.wares = {};
  if (mess) {
    if (living) { geo.street = { rules: living, ...places(living, lend, rowsOf, wares, ways) }; done.street = { posts: geo.street.posts.length, stops: geo.street.stops.length, dogs: geo.street.dogs.length }; }
    geo.worn = mess.worn;
    geo.park = (items, kinds) => mess.park(items, kinds);
  }
  for (const [name, rows] of Object.entries(wares)) { geo.wares[name] = new Float32Array(rows); (done.wares ||= {})[name] = rows.length / 7; }
  return Object.assign(done, { ways });
}
