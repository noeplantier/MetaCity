// Puts every small thing of a Balinese town where it can really stand, before the Island Story draws it. The geometry
// worker lays walls, gates, shrines, scooters, stalls and trees out one kind after another, each clear of the houses'
// outlines but blind to the verandas, the walls and to one another. Here they are gone through in the order a street is
// built: houses, then what is part of them, then yards, then what is put down in them. Something in the way is moved
// aside by a step or two; a wall is cut where it meets a house; what fits nowhere is left out. The other views of the
// district do not go through here: they stay as they are.

import { Obstacles } from './obstacles.js';
import { stations } from './roads.js';

const CELL = 5;
const TRUNK = [0.3, 0.28, 0.3, 0.3, 0.24, 0.6, 0.34, 0.27];                    // by type of plant, as in worker.js
const SPREAD = [1.1, 0.8, 1, 0.7, 0.9, 0.6, 1.2, 0.8];                         // how far apart two of them grow

/// Parts of a house: they stay where they are; steps that would come out inside the next house are left out.
const HOUSE = ['plinth', 'slab'], TEMPLES = /^temple/;
/// What is put down, the most rooted first, and how much room it wants around it.
const PUT = [['shrine', 0.12], ['altar', 0.12], ['warung', 0.15], ['vendor', 0.15], ['shade', 0.1], ['loungers', 0.1], ['jukung', 0.2], ['boards', 0.15], ['penjor', 0.1], ['scooter', 0.06]];

class Cells {
  constructor() { this.map = new Map(); }
  add(item, x0, z0, x1, z1) { for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = i * 100003 + j, l = this.map.get(k); l ? l.push(item) : this.map.set(k, [item]); } }
  at(x, z) { return this.map.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) || NONE; }
}
const NONE = [];

/// The points of a box to try: its rim and its middle, half a metre apart at most.
function points(b, room = 0) {
  if (b.r) { const r = b.r + room, out = [[b.x, b.z]]; for (let k = 0; k < 8; k++) out.push([b.x + Math.cos(k * 0.785) * r, b.z + Math.sin(k * 0.785) * r]); return out; }
  const hw = b.hw + room, hd = b.hd + room, n = Math.max(1, Math.ceil(hw / 0.25)), m = Math.max(1, Math.ceil(hd / 0.25)), out = [];
  for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) { const a = hw * i / n, c = hd * j / m; out.push([b.x + a * b.ux - c * b.uz, b.z + a * b.uz + c * b.ux]); }
  return out;
}
const within = (b, x, z) => { const dx = x - b.x, dz = z - b.z; return b.r ? dx * dx + dz * dz < b.r * b.r : Math.abs(dx * b.ux + dz * b.uz) < b.hw && Math.abs(dz * b.ux - dx * b.uz) < b.hd; };

/// `geo`: what the worker made (pick, lanes, props, trees); `ground(x, z)`: the height of the land; `area`: the box one may
/// walk in, past which things stay as they were. Changes geo.props and geo.trees, and answers how many things of each kind
/// were moved, cut and left out.
export function tidy(geo, ground, area = null) {
  const beyond = (x, z) => area !== null && (x < area.minX - 80 || x > area.maxX + 80 || z < area.minZ - 80 || z > area.maxZ + 80);
  const { pick, lanes } = geo, houses = new Cells(), streets = new Cells(), solid = new Cells(), done = {};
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
  for (const { kind, points: p } of stations(lanes, pick)) if (kind) for (let i = 0; i + 1 < p.length; i++) {
    const [ax, az, nx, nz, al, ar, q] = p[i], [bx, bz, , , bl, br, r] = p[i + 1], w = Math.max(-al, ar, -bl, br) + 0.5; if (q !== r || beyond(ax, az)) continue;
    streets.add([ax, az, bx - ax, bz - az, nx, nz, al, ar, bl, br], Math.min(ax, bx) - w, Math.min(az, bz) - w, Math.max(ax, bx) + w, Math.max(az, bz) + w);
  }
  /// On the road as roads.js lays it, or within `room` of it.
  const street = (x, z, room = 0.1) => {
    for (const s of streets.at(x, z)) {
      const px = x - s[0], pz = z - s[1], t = (px * s[2] + pz * s[3]) / (s[2] * s[2] + s[3] * s[3] || 1); if (t < -0.02 || t > 1.02) continue;
      const u = px * s[4] + pz * s[5]; if (u > s[6] + (s[8] - s[6]) * t - room && u < s[7] + (s[9] - s[7]) * t + room) return true;
    }
    return false;
  };

  const kit = new Obstacles({ things: geo.props, trees: [], posts: [], ground }), props = { ...geo.props };
  const boxes = (name, i) => { const out = []; if (kit.shapes.has(name)) kit.stand(name, i, b => out.push(b)); return out; };
  const settle = b => { const r = b.r || Math.abs(b.hw * b.ux) + Math.abs(b.hd * b.uz), s = b.r || Math.abs(b.hw * b.uz) + Math.abs(b.hd * b.ux); solid.add(b, b.x - r, b.z - s, b.x + r, b.z + s); };
  const taken = (x, z, y) => { for (const b of solid.at(x, z)) if (within(b, x, z) && Math.abs(b.y - y) < 2.5) return true; return false; };
  const blocked = (list, dx, dz, room) => list.some(b => points({ ...b, x: b.x + dx, z: b.z + dz }, room).some(([x, z]) => indoors(x, z) || street(x, z, 0) || taken(x, z, b.y)));
  const each = (name, visit) => {
    const list = props[name]; if (!list) return;
    const kept = [];
    for (let i = 0; i < list.length; i += 7) { const own = list.subarray(i, i + 7), row = beyond(own[0], own[2]) ? own : visit(i, own); if (row) for (const v of row) kept.push(v); }
    props[name] = new Float32Array(kept);
  };
  // the way aside: a step, then two, first the shortest; never out onto the street
  const STEPS = []; for (const r of [0.35, 0.7, 1.05, 1.4, 1.9, 2.5]) for (let k = 0; k < 12; k++) STEPS.push([Math.cos(k * Math.PI / 6) * r, Math.sin(k * Math.PI / 6) * r]);
  const aside = (list, x, z, room, reach = 2.6) => {
    if (!list.length || !blocked(list, 0, 0, room)) return [0, 0];
    return STEPS.find(([dx, dz]) => Math.hypot(dx, dz) <= reach && !blocked(list, dx, dz, room)) || null;
  };
  const shift = (list, [dx, dz]) => list.forEach(b => settle({ ...b, x: b.x + dx, z: b.z + dz }));

  for (const name of HOUSE) each(name, (i, row) => { boxes(name, i).forEach(settle); return row; });
  each('steps', (i, row) => { const b = boxes('steps', i); if (b.some(q => indoors(q.x + q.uz * 0, q.z)) || indoors(row[0], row[2])) { count('steps', 'out'); return null; } b.forEach(settle); return row; });
  const temples = Object.keys(props).filter(n => TEMPLES.test(n)), hosts = [];
  for (const name of temples) each(name, (i, row) => { const b = boxes(name, i), to = aside(b, row[0], row[2], 0.05); if (!to) { count(name, 'out'); return null; } if (to[0] || to[1]) { count(name, 'moved'); row = row.slice(); row[0] += to[0]; row[2] += to[1]; row[1] += ground(row[0], row[2]) - ground(row[0] - to[0], row[2] - to[1]); } shift(b, to); return row; });

  // walls and the gates in them: a wall stops where it meets a house, a veranda or a temple
  each('gate', (i, row) => { const b = boxes('gate', i); if (blocked(b, 0, 0, -0.04)) { count('gate', 'out'); return null; } b.forEach(settle); return row; });
  const ends = [];
  each('wall', (i, row) => {
    const [x, , z, long, angle] = row, ux = Math.cos(angle), uz = -Math.sin(angle), n = Math.max(2, Math.ceil(long / 0.3)), y = row[1];
    let best = [0, -1], from = 0;
    for (let k = 0; k <= n + 1; k++) {
      const u = (k / n - 0.5) * long, free = k <= n && ![-0.12, 0.12].some(w => { const px = x + ux * u - uz * w, pz = z + uz * u + ux * w; return indoors(px, pz) || street(px, pz, 0.2) || taken(px, pz, y); });
      if (!free) { if (k - 1 - from > best[1] - best[0]) best = [from, k - 1]; from = k + 1; }
    }
    if (best[0] === 0 && best[1] === n) { ends.push(row); return row; }
    const a = (best[0] / n - 0.5) * long, b = (best[1] / n - 0.5) * long;
    if (b - a < 0.7) { count('wall', 'out'); return null; }
    count('wall', 'cut');
    const cut = row.slice(); cut[0] = x + ux * (a + b) / 2; cut[2] = z + uz * (a + b) / 2; cut[3] = b - a; cut[1] = ground(cut[0], cut[2]) + y - ground(x, z);
    ends.push(cut); return cut;
  });
  const masonry = new Cells();
  for (const [x, y, z, long, angle] of ends) { const b = { x, z, ux: Math.cos(angle), uz: -Math.sin(angle), hw: long / 2, hd: 0.14, y }; settle(b); masonry.add(b, x - long / 2 - 0.5, z - long / 2 - 0.5, x + long / 2 + 0.5, z + long / 2 + 0.5); }
  const beside = (x, z, room) => masonry.at(x, z).some(b => within({ ...b, hw: b.hw + room, hd: b.hd + room }, x, z));
  each('pillar', (i, row) => {
    if (indoors(row[0], row[2]) || !beside(row[0], row[2], 0.45) || boxes('pillar', i).some(b => solid.at(b.x, b.z).some(s => s.hd !== 0.14 && within(s, b.x, b.z)))) { count('pillar', 'out'); return null; }
    boxes('pillar', i).forEach(settle); return row;
  });
  each('bloom', (i, row) => (beside(row[0], row[2], 0.5) ? row : (count('bloom', 'out'), null)));       // a bougainvillea hangs over a wall

  for (const [name, room] of PUT) each(name, (i, row) => {
    const b = boxes(name, i), to = aside(b, row[0], row[2], room);
    if (!to) { count(name, 'out'); hosts.push([row[0], row[2], null]); return null; }
    hosts.push([row[0], row[2], to]);
    if (to[0] || to[1]) { count(name, 'moved'); row = row.slice(); row[0] += to[0]; row[2] += to[1]; row[1] += ground(row[0], row[2]) - ground(row[0] - to[0], row[2] - to[1]); }
    shift(b, to); return row;
  });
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

  // plants last: a trunk needs the ground it grows from, clear of what was built and of the next trunk
  const grown = new Cells(), trees = geo.trees, kept = [];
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
    grown.add([px, pz, gap], px - 1.8, pz - 1.8, px + 1.8, pz + 1.8);
    kept.push(px, to[0] || to[1] ? y + ground(px, pz) - ground(x, z) : y, pz, trees[i + 3], trees[i + 4], trees[i + 5], trees[i + 6]);
  }
  geo.props = props; geo.trees = new Float32Array(kept);
  return done;
}
