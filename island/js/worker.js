// Turns a district's compact binary (tools/build_web_data.py) into GPU-ready meshes, off the
// main thread: terrain, extruded buildings with their roofs and 3D parts, landmark shapes, river
// walls and bridges, ground layers, street furniture and trees.
'use strict';
importScripts('country.js', 'cliffs.js', 'furniture.js', 'bali.js', 'hotels.js', 'shops.js', 'clubhouse.js', 'monuments.js', 'parkyard.js', 'korea.js');

// f32 position x3, i8 normal x3 + material, i16 uv x2, u8 seed/style/cols/flags,
// u8 r/g/b + 255 when the colour is used, f32 height of the ground under the building
const STRIDE = 32;

// Materials, shared with the shaders in renderer.js.
const M = {
  WALL: 0, FLAT: 1, TILE: 2, ZINC: 3, EQUIPMENT: 4, WOOD: 5, GLASS: 6, GHERKIN: 7, WHITE: 8,
  VERMILION: 9, TEMPLE_ROOF: 10, LANTERN: 11, CLOCK: 12, LEAD: 13, STEEL: 14, STONE: 15,
  THATCH: 16, BEACON: 17, SIGN: 18, BRACED: 19, GOTHIC: 20, METAL: 21, QUAY: 22, SCREEN: 23, DECK: 24, TRACK: 25,
  BAROQUE: 26, POOL: 27, KERB: 28, ROOMS: 29, PARAPET: 30, WORK: 31,
};

const STYLE = {
  modernGlass: 0, modernConcrete: 1, colonial: 2, government: 3, religious: 4, balinese: 5,
  javanese: 6, haussmannien: 7, medieval: 8, bordelaisClassical: 9, londonBrick: 10,
  madrileno: 11, romanOchre: 12, nycBrick: 13, laStucco: 14,
};

// Building flags and roof shapes, as written by tools/build_web_data.py.
const F = { WALL_COLOUR: 1, ROOF_COLOUR: 2, PART: 4 };
const ROOF = { AUTO: 0, FLAT: 1, GABLED: 2, HIPPED: 3, PYRAMIDAL: 4, DOME: 5, ONION: 6, SKILLION: 7, ROUND: 8, MANSARD: 9 };
const WALL_MATERIAL = [null, M.GLASS, M.STONE, M.WALL, M.STEEL, M.WOOD, M.WHITE, M.BAROQUE];

// Window spacing along a facade, per style. The fragment shader uses the same table.
const SPACING = [1.6, 2.8, 2.6, 3.0, 3.2, 3.6, 3.2, 2.4, 2.4, 2.5, 2.4, 2.5, 2.6, 2.2, 3.0];

const ROAD_WIDTH = [1.8, 3.8, 6.5, 8.5, 10.5, 13, 14, 15, 5.5, 4];
const WATER_DEPTH = 3.5;       // quays stand this high above the river in the flat cities

// ---------------------------------------------------------------------------------- random

function random(seed) {
  let state = (seed * 2654435761 + 977) >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------------- polygons
// A ring is an array of [x, z]. After `oriented`, its shoelace area is positive, which makes
// (dz, -dx) the outward normal of each edge. Holes are oriented the other way round.

function signedArea(ring) {
  let total = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    total += a[0] * b[1] - b[0] * a[1];
  }
  return total / 2;
}

function oriented(ring) {
  return signedArea(ring) < 0 ? ring.slice().reverse() : ring;
}

function centroid(ring) {
  let x = 0, z = 0, a = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    const cross = p[0] * q[1] - q[0] * p[1];
    a += cross;
    x += (p[0] + q[0]) * cross;
    z += (p[1] + q[1]) * cross;
  }
  if (Math.abs(a) < 1e-3) {
    return [ring.reduce((s, p) => s + p[0], 0) / ring.length,
            ring.reduce((s, p) => s + p[1], 0) / ring.length];
  }
  return [x / (3 * a), z / (3 * a)];
}

function inRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

/// The houses without those that shut a street. Outlines and centre lines come from different hands and do not always agree:
/// where the houses leave no way through (`PASS` metres, or most of a narrower lane) between the two sides of a street, the
/// smallest of those in it goes, then the next; and none stands on the crown of a real street (`CROWN` metres either side of its line). Temples, landmarks, the grounds of a large hotel and what stands on stilts stay,
/// and a way may end inside a house.
const PASS = 2.5, CROWN = 1.3, GROUNDS = 700;
function offStreets({ buildings, roads }) {
  const cells = new Map(), size = 16, key = (i, j) => i * 100003 + j, gone = new Set(), met = new Map(), boxes = [];
  buildings.forEach((b, n) => {
    const ring = b.rings[0]; if (!ring || ring.length < 3 || b.landmark || b.minH > 0 || !(b.h > 0)) return;
    const area = Math.abs(signedArea(ring)); if (area > GROUNDS) return;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    boxes[n] = [x0, z0, x1, z1, area];       // known in every cell from which a street can touch it
    for (let i = Math.floor((x0 - 7.5) / size); i <= Math.floor((x1 + 7.5) / size); i++) for (let j = Math.floor((z0 - 7.5) / size); j <= Math.floor((z1 + 7.5) / size); j++) { const k = key(i, j); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(n); }
  });
  for (const r of roads) for (const p of r.points) { const k = key(Math.round(p[0]), Math.round(p[1])); if (!met.has(k)) met.set(k, new Set()); met.get(k).add(r); }
  const ends = (r, [x, z]) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const o of met.get(key(Math.round(x) + i, Math.round(z) + j)) || []) if (o !== r) return false; return true; };       // no other street has a point there
  const NOBODY = [], about = (x, z, r) => { const l = cells.get(key(Math.floor(x / size), Math.floor(z / size))); return l ? l.filter(n => { const b = boxes[n]; return !gone.has(n) && x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r; }) : NOBODY; };
  const at = (x, z, near = about(x, z, 0)) => near.filter(n => { const b = boxes[n]; return x > b[0] && x < b[2] && z > b[1] && z < b[3] && inRing(x, z, buildings[n].rings[0]); });
  for (const r of roads) {
    if (!(r.kind >= 0 && r.kind < 10)) continue;
    const wide = ROAD_WIDTH[r.kind], need = Math.min(PASS, wide * 0.7), across = [], line = []; for (let u = -wide / 2 + 0.2; u <= wide / 2 - 0.19; u += (wide - 0.4) / Math.max(4, Math.ceil(wide / 0.4))) across.push(u);
    const gap = across[1] - across[0];
    for (let k = 0; k + 1 < r.points.length; k++) { const [ax, az] = r.points[k], [bx, bz] = r.points[k + 1], l = Math.hypot(bx - ax, bz - az); if (l < 0.01) continue; for (let d = 0; d < l; d += 1.2) line.push([ax + (bx - ax) * d / l, az + (bz - az) * d / l, -(bz - az) / l, (bx - ax) / l]); }
    if (ends(r, r.points[0])) while (line.length && at(line[0][0], line[0][1]).length) line.shift();
    if (ends(r, r.points.at(-1))) while (line.length && at(line.at(-1)[0], line.at(-1)[1]).length) line.pop();
    for (const [x, z, nx, nz] of line) {
      const near = about(x, z, wide / 2); if (!near.length) continue;
      const inWay = across.map(u => at(x + nx * u, z + nz * u, near)); if (inWay.every(l => !l.length)) continue;
      if (r.kind > 1) inWay.forEach((l, i) => { if (Math.abs(across[i]) < CROWN) l.forEach(n => gone.add(n)); });
      for (;;) {
        let best = 0, run = 0; for (const l of inWay) { run = l.some(n => !gone.has(n)) ? 0 : run + gap; best = Math.max(best, run); }
        if (best >= need) break;
        let least = null, small = Infinity; for (const l of inWay) for (const n of l) if (!gone.has(n) && boxes[n][4] < small) { small = boxes[n][4]; least = n; }
        gone.add(least);
      }
    }
  }
  if (!gone.size) return buildings;
  const kept = buildings.filter((b, n) => !gone.has(n)); kept.forEach((b, i) => { b.index = i; }); return kept;
}

function turn(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

/// Ear clipping. Returns index triples with the same (positive) orientation as the ring.
function triangulate(ring) {
  const order = ring.map((_, i) => i);
  if (signedArea(ring) < 0) order.reverse();
  const out = [];
  while (order.length > 3) {
    const n = order.length;
    const reflex = [];
    for (let i = 0; i < n; i++) {
      if (turn(ring[order[(i + n - 1) % n]], ring[order[i]], ring[order[(i + 1) % n]]) <= 1e-9) reflex.push(order[i]);
    }
    let cut = -1;
    for (let i = 0; i < n && cut < 0; i++) {
      const a = ring[order[(i + n - 1) % n]], b = ring[order[i]], c = ring[order[(i + 1) % n]];
      if (turn(a, b, c) <= 1e-6) continue;
      let blocked = false;
      for (const j of reflex) {
        const p = ring[j];
        if (p === a || p === b || p === c) continue;
        if (turn(a, b, p) > 0 && turn(b, c, p) > 0 && turn(c, a, p) > 0) { blocked = true; break; }
      }
      if (!blocked) cut = i;
    }
    if (cut < 0) { order.splice(0, 1); continue; }   // degenerate ring: drop a point and go on
    out.push(order[(cut + n - 1) % n], order[cut], order[(cut + 1) % n]);
    order.splice(cut, 1);
  }
  if (order.length === 3) out.push(order[0], order[1], order[2]);
  return out;
}

/// Joins each hole to the outline by a two-way slit, so ear clipping can fill around them.
function bridged(rings) {
  let outline = oriented(rings[0]).slice();
  const holes = rings.slice(1).map(h => (signedArea(h) > 0 ? h.slice().reverse() : h))
    .sort((a, b) => Math.max(...b.map(p => p[0])) - Math.max(...a.map(p => p[0])));
  for (const hole of holes) {
    let m = 0;
    for (let i = 1; i < hole.length; i++) if (hole[i][0] > hole[m][0]) m = i;
    const from = hole[m];
    let best = Infinity, at = -1;
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i], b = outline[(i + 1) % outline.length];
      if ((a[1] - from[1]) * (b[1] - from[1]) > 0 || a[1] === b[1]) continue;
      const x = a[0] + (from[1] - a[1]) * (b[0] - a[0]) / (b[1] - a[1]);
      if (x >= from[0] - 1e-6 && x < best) { best = x; at = a[0] > b[0] ? i : (i + 1) % outline.length; }
    }
    if (at < 0) continue;
    // a reflex corner inside the sight triangle would hide the chosen one: take the flattest
    const corner = outline[at], hit = [best, from[1]];
    let flattest = Infinity;
    for (let i = 0; i < outline.length; i++) {
      const p = outline[i];
      if (p[0] < from[0] || (p[0] === corner[0] && p[1] === corner[1])) continue;
      const side = [turn(from, hit, p), turn(hit, corner, p), turn(corner, from, p)];
      if (side.every(s => s >= 0) || side.every(s => s <= 0)) {
        const slope = Math.abs(p[1] - from[1]) / Math.max(1e-6, p[0] - from[0]);
        if (slope < flattest) { flattest = slope; at = i; }
      }
    }
    const loop = [];
    for (let i = 0; i <= hole.length; i++) loop.push(hole[(m + i) % hole.length]);
    outline = [...outline.slice(0, at + 1), ...loop.map(p => [p[0], p[1]]), [outline[at][0], outline[at][1]],
               ...outline.slice(at + 1)];
  }
  return outline;
}

function scaled(ring, c, s) {
  return ring.map(p => [c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s]);
}

/// Moves every edge inward by d (into the building, so a hole grows). Returns null when the
/// shape would fold over itself.
function inset(ring, d) {
  const n = ring.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = ring[(i + n - 1) % n], q = ring[i], r = ring[(i + 1) % n];
    let ax = q[0] - p[0], az = q[1] - p[1], bx = r[0] - q[0], bz = r[1] - q[1];
    const al = Math.hypot(ax, az) || 1, bl = Math.hypot(bx, bz) || 1;
    ax /= al; az /= al; bx /= bl; bz /= bl;
    // inward normals of the two edges
    const n1x = -az, n1z = ax, n2x = -bz, n2z = bx;
    const k = Math.max(0.35, 1 + n1x * n2x + n1z * n2z);
    out.push([q[0] + (n1x + n2x) * d / k, q[1] + (n1z + n2z) * d / k]);
  }
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], c = out[i], e = out[(i + 1) % n];
    if ((b[0] - a[0]) * (e[0] - c[0]) + (b[1] - a[1]) * (e[1] - c[1]) <= 0) return null;
  }
  return signedArea(out) * signedArea(ring) > 0 ? out : null;
}

/// Smallest rectangle around the ring: centre, long axis (ux, uz), length and width.
function orientedBox(ring) {
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.5) continue;
    let ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    let u0 = Infinity, u1 = -Infinity, w0 = Infinity, w1 = -Infinity;
    for (const p of ring) {
      const u = p[0] * ux + p[1] * uz, w = -p[0] * uz + p[1] * ux;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); w0 = Math.min(w0, w); w1 = Math.max(w1, w);
    }
    const size = (u1 - u0) * (w1 - w0);
    if (!best || size < best.size) {
      const cu = (u0 + u1) / 2, cw = (w0 + w1) / 2;
      best = { size, ux, uz, len: u1 - u0, wid: w1 - w0, cx: cu * ux - cw * uz, cz: cu * uz + cw * ux };
    }
  }
  if (!best) return null;
  if (best.wid > best.len) {
    [best.len, best.wid] = [best.wid, best.len];
    [best.ux, best.uz] = [-best.uz, best.ux];
  }
  return best;
}

/// The four corners of a rectangle centred at (cx, cz), long side along (ux, uz), positive area.
function rect(cx, cz, len, wid, ux = 1, uz = 0) {
  const a = len / 2, b = wid / 2, vx = -uz, vz = ux;
  return oriented([
    [cx - ux * a - vx * b, cz - uz * a - vz * b], [cx + ux * a - vx * b, cz + uz * a - vz * b],
    [cx + ux * a + vx * b, cz + uz * a + vz * b], [cx - ux * a + vx * b, cz - uz * a + vz * b],
  ]);
}

// ---------------------------------------------------------------------------------- mesh

class Mesh {
  constructor() {
    this.capacity = 0;
    this.n = 0;
    this.index = [];
    this.base = 0;          // height of the ground under what is being built
    this.tint = null;       // [r, g, b] in 0..255 when the map gives a colour
    this.min = [Infinity, Infinity, Infinity];
    this.max = [-Infinity, -Infinity, -Infinity];
    this.grow(2048);
  }

  grow(cap) {
    const buffer = new ArrayBuffer(cap * STRIDE);
    if (this.buffer) new Uint8Array(buffer).set(new Uint8Array(this.buffer));
    this.buffer = buffer;
    this.f32 = new Float32Array(buffer);
    this.i16 = new Int16Array(buffer);
    this.i8 = new Int8Array(buffer);
    this.u8 = new Uint8Array(buffer);
    this.capacity = cap;
  }

  vertex(x, y, z, nx, ny, nz, mat, u, v, info) {
    if (this.n === this.capacity) this.grow(this.capacity * 2);
    const o = this.n * STRIDE, high = y + this.base;
    this.f32[o / 4] = x; this.f32[o / 4 + 1] = high; this.f32[o / 4 + 2] = z;
    this.i8[o + 12] = Math.round(nx * 127); this.i8[o + 13] = Math.round(ny * 127);
    this.i8[o + 14] = Math.round(nz * 127); this.i8[o + 15] = mat;
    this.i16[o / 2 + 8] = Math.max(-32767, Math.min(32767, Math.round(u * 20)));
    this.i16[o / 2 + 9] = Math.max(-32767, Math.min(32767, Math.round(v * 20)));
    this.u8[o + 20] = info.seed; this.u8[o + 21] = info.style;
    this.u8[o + 22] = info.cols || 0; this.u8[o + 23] = info.flags || 0;
    if (this.tint) {
      this.u8[o + 24] = this.tint[0]; this.u8[o + 25] = this.tint[1]; this.u8[o + 26] = this.tint[2];
      this.u8[o + 27] = this.tint[3] || 255;                         // below 255 (never under 128): kept clean, no rain or street dirt
    }
    this.f32[o / 4 + 7] = this.base;
    const min = this.min, max = this.max;
    if (x < min[0]) min[0] = x; if (x > max[0]) max[0] = x;
    if (high < min[1]) min[1] = high; if (high > max[1]) max[1] = high;
    if (z < min[2]) min[2] = z; if (z > max[2]) max[2] = z;
    return this.n++;
  }

  /// A flat convex face. `out` points to the visible side; `uv` gives each corner's coordinates.
  face(points, mat, info, out, uv) {
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < points.length; i++) {   // Newell's method
      const a = points[i], b = points[(i + 1) % points.length];
      nx += (a[1] - b[1]) * (a[2] + b[2]);
      ny += (a[2] - b[2]) * (a[0] + b[0]);
      nz += (a[0] - b[0]) * (a[1] + b[1]);
    }
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-6) return;
    nx /= length; ny /= length; nz /= length;
    const flip = nx * out[0] + ny * out[1] + nz * out[2] < 0;
    if (flip) { nx = -nx; ny = -ny; nz = -nz; }
    const first = this.n;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      this.vertex(p[0], p[1], p[2], nx, ny, nz, mat, uv ? uv[i][0] : 0, uv ? uv[i][1] : 0, info);
    }
    for (let i = 1; i < points.length - 1; i++) {
      if (flip) this.index.push(first, first + i + 1, first + i);
      else this.index.push(first, first + i, first + i + 1);
    }
  }

  /// Vertical walls around a ring (outline or hole). uv: metres from the middle of the edge, and
  /// metres below the top of the wall.
  walls(ring, y0, y1, mat, info, spacing) {
    for (let i = 0; i < ring.length; i++) this.wall(ring[i], ring[(i + 1) % ring.length], y0, y1, mat, info, spacing);
  }

  /// One wall, seen from the right of a to b.
  wall(a, b, y0, y1, mat, info, spacing) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    if (l < 0.05) return;
    const step = spacing || SPACING[info.style];
    const edge = { seed: info.seed, style: info.style, flags: info.flags,
                   cols: Math.max(0, Math.min(255, Math.floor((l - 0.7) / step))) };
    this.face([[b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]]],
              mat, edge, [dz, 0, -dx],
              [[l / 2, y0 - y1], [-l / 2, y0 - y1], [-l / 2, 0], [l / 2, 0]]);
  }

  cap(ring, y, mat, info) {
    const triangles = triangulate(ring);
    const first = this.n;
    for (const p of ring) this.vertex(p[0], y, p[1], 0, 1, 0, mat, p[0] % 1000, p[1] % 1000, info);
    // positive area in (x, z) is clockwise seen from above, so each triangle is emitted reversed
    for (let i = 0; i < triangles.length; i += 3) {
      this.index.push(first + triangles[i], first + triangles[i + 2], first + triangles[i + 1]);
    }
  }

  /// A flat top with its courtyards left open.
  lid(rings, y, mat, info) {
    this.cap(rings.length > 1 ? bridged(rings) : rings[0], y, mat, info);
  }

  prism(ring, y0, y1, wall, roof, info, spacing) {
    this.walls(ring, y0, y1, wall, info, spacing);
    this.cap(ring, y1, roof, info);
  }

  /// Sloped sides from one ring to another with the same number of points (roofs, tapers).
  loft(low, y0, high, y1, mat, info) {
    const c = centroid(low);
    const hole = signedArea(low) < 0;
    let run = 0;
    for (let i = 0; i < low.length; i++) {
      const j = (i + 1) % low.length;
      const a = low[i], b = low[j], d = high[i], e = high[j];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const rise = Math.hypot(y1 - y0, Math.hypot((d[0] + e[0] - a[0] - b[0]) / 2, (d[1] + e[1] - a[1] - b[1]) / 2));
      let out = [(a[0] + b[0]) / 2 - c[0], 0.01, (a[1] + b[1]) / 2 - c[1]];
      if (y1 > y0) out[1] = l * 0.2;
      if (hole) out = [-out[0], Math.abs(out[1]), -out[2]];
      this.face([[a[0], y0, a[1]], [b[0], y0, b[1]], [e[0], y1, e[1]], [d[0], y1, d[1]]],
                mat, info, out, [[run, 0], [run + l, 0], [run + l, rise], [run, rise]]);
      run += l;
    }
  }

  box(cx, cz, len, wid, y0, y1, mat, info, ux = 1, uz = 0, top = mat) {
    this.prism(rect(cx, cz, len, wid, ux, uz), y0, y1, mat, top, info);
  }

  /// Solid of revolution from a profile of [radius, height] pairs, bottom to top.
  lathe(cx, cz, profile, sides, mat, info) {
    for (let k = 0; k < profile.length - 1; k++) {
      const [r0, y0] = profile[k], [r1, y1] = profile[k + 1];
      for (let i = 0; i < sides; i++) {
        const a = i / sides * Math.PI * 2, b = (i + 1) / sides * Math.PI * 2, m = (a + b) / 2;
        const points = [
          [cx + Math.cos(a) * r0, y0, cz + Math.sin(a) * r0], [cx + Math.cos(b) * r0, y0, cz + Math.sin(b) * r0],
          [cx + Math.cos(b) * r1, y1, cz + Math.sin(b) * r1], [cx + Math.cos(a) * r1, y1, cz + Math.sin(a) * r1]];
        const u0 = a * r0, u1 = b * r0;
        this.face(points, mat, info, [Math.cos(m), (r0 - r1) / Math.max(0.1, y1 - y0), Math.sin(m)],
                  [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]);
      }
    }
  }

  spire(cx, cz, radius, y0, y1, mat, info, sides = 8) {
    this.lathe(cx, cz, [[radius, y0], [radius * 0.45, y0 + (y1 - y0) * 0.45], [0.05, y1]], sides, mat, info);
  }
}

// ---------------------------------------------------------------------------------- roofs

/// Hip roof on a near-rectangular footprint: eaves over the walls, a ridge or flat top above.
function hipRoof(mesh, box, y, pitch, maxInset, overhang, mat, info) {
  const len = box.len + overhang * 2, wid = box.wid + overhang * 2;
  const run = Math.min(wid / 2, maxInset);
  const rise = run * pitch;
  const eave = rect(box.cx, box.cz, len, wid, box.ux, box.uz);
  const top = rect(box.cx, box.cz, Math.max(0.05, len - run * 2), Math.max(0.05, wid - run * 2), box.ux, box.uz);
  mesh.loft(eave, y - 0.15, top, y + rise, mat, info);
  if (wid - run * 2 > 0.2) mesh.cap(top, y + rise, mat, info);
  return y + rise;
}

/// Pitched roof for any footprint: a box hip when the shape is close to a rectangle, an inset
/// polygon otherwise, and a flat top when neither is possible.
function pitched(mesh, ring, y, pitch, maxInset, overhang, mat, info) {
  const box = orientedBox(ring);
  if (box && Math.abs(signedArea(ring)) / Math.max(1, box.size) > 0.72) {
    return hipRoof(mesh, box, y, pitch, maxInset, overhang, mat, info);
  }
  for (const depth of [maxInset * 0.8, maxInset * 0.45]) {
    const top = inset(ring, depth);
    if (top) {
      mesh.loft(ring, y, top, y + depth * pitch, mat, info);
      mesh.cap(top, y + depth * pitch, mat, info);
      return y + depth * pitch;
    }
  }
  mesh.cap(ring, y, mat, info);
  return y;
}

/// Zinc mansard over a block, courtyards included.
/// Returns false when the footprint is too narrow for slopes and only a flat lid went on.
function mansard(mesh, rings, y, info, rise = 2.5) {
  for (const depth of [1.1, 0.6]) {
    const tops = rings.map(r => inset(r, depth * rise / 2.5));
    if (tops.every(Boolean)) {
      rings.forEach((r, i) => mesh.loft(r, y, tops[i], y + rise, M.ZINC, info));
      const peak = rings.length === 1 && inset(tops[0], depth * 0.9);
      if (peak) { mesh.loft(tops[0], y + rise, peak, y + rise + 0.6, M.ZINC, info); mesh.cap(peak, y + rise + 0.6, M.ZINC, info); }
      else mesh.lid(tops, y + rise, M.ZINC, info);
      return true;
    }
  }
  mesh.lid(rings, y, M.ZINC, info);
  return false;
}

function pyramid(mesh, ring, y, rise, mat, info) {
  const c = centroid(ring);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    mesh.face([[a[0], y, a[1]], [b[0], y, b[1]], [c[0], y + rise, c[1]]], mat, info,
              [(a[0] + b[0]) / 2 - c[0], 1, (a[1] + b[1]) / 2 - c[1]], [[0, 0], [l, 0], [l / 2, rise]]);
  }
}

const DOME = [[1, 0], [0.97, 0.26], [0.88, 0.5], [0.72, 0.71], [0.5, 0.87], [0.26, 0.97], [0.03, 1]];
const ONION = [[1, 0], [1.14, 0.17], [1.11, 0.33], [0.86, 0.5], [0.5, 0.66], [0.22, 0.81], [0.03, 1]];

function domed(mesh, ring, y, rise, mat, info, profile) {
  const c = centroid(ring);
  for (let k = 0; k + 1 < profile.length; k++) {
    mesh.loft(scaled(ring, c, profile[k][0]), y + rise * profile[k][1],
              scaled(ring, c, profile[k + 1][0]), y + rise * profile[k + 1][1], mat, info);
  }
}

function gabled(mesh, ring, y, rise, mat, wall, info) {
  const box = orientedBox(ring);
  if (!box || Math.abs(signedArea(ring)) / Math.max(1, box.size) < 0.72) {
    return void pitched(mesh, ring, y, rise / 4, 4, 0.1, mat, info);
  }
  const { cx, cz, ux, uz, len, wid } = box;
  const at = (u, w, h) => [cx + ux * u - uz * w, y + h, cz + uz * u + ux * w];
  const l = len / 2, b = wid / 2;
  for (const side of [-1, 1]) {
    mesh.face([at(-l, b * side, 0), at(l, b * side, 0), at(l, 0, rise), at(-l, 0, rise)], mat, info,
              [-uz * side, 0.8, ux * side], [[0, 0], [len, 0], [len, Math.hypot(b, rise)], [0, Math.hypot(b, rise)]]);
    mesh.face([at(l * side, -b, 0), at(l * side, b, 0), at(l * side, 0, rise)], wall, { ...info, cols: 0 },
              [ux * side, 0, uz * side], [[-b, -rise], [b, -rise], [0, 0]]);
  }
}

/// One slope from one long side to the other.
function skillion(mesh, ring, y, rise, mat, wall, info) {
  const box = orientedBox(ring);
  if (!box) return void mesh.cap(ring, y, mat, info);
  const { ux, uz, wid, cx, cz } = box;
  const top = p => y + rise * Math.max(0, Math.min(1, ((-(p[0] - cx) * uz + (p[1] - cz) * ux) / Math.max(0.1, wid)) + 0.5));
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    mesh.face([[b[0], y, b[1]], [a[0], y, a[1]], [a[0], top(a), a[1]], [b[0], top(b), b[1]]], wall,
              { ...info, cols: 0 }, [b[1] - a[1], 0, a[0] - b[0]], [[l, 0], [0, 0], [0, top(a) - y], [l, top(b) - y]]);
  }
  const triangles = triangulate(ring);
  for (let i = 0; i < triangles.length; i += 3) {
    const corners = [0, 1, 2].map(k => ring[triangles[i + k]]);
    mesh.face(corners.map(p => [p[0], top(p), p[1]]), mat, info, [0, 1, 0]);
  }
}

/// A barrel vault along the long axis.
function vault(mesh, ring, y, rise, mat, info) {
  const box = orientedBox(ring);
  if (!box) return void mesh.cap(ring, y, mat, info);
  const { cx, cz, ux, uz, len, wid } = box;
  const at = (u, w, h) => [cx + ux * u - uz * w, y + h, cz + uz * u + ux * w];
  const steps = 8, arc = k => [-wid / 2 * Math.cos(k / steps * Math.PI), rise * Math.sin(k / steps * Math.PI)];
  for (let k = 0; k < steps; k++) {
    const [w0, h0] = arc(k), [w1, h1] = arc(k + 1);
    const side = (w0 + w1) / 2 / Math.max(1, wid / 2);
    mesh.face([at(-len / 2, w0, h0), at(len / 2, w0, h0), at(len / 2, w1, h1), at(-len / 2, w1, h1)], mat, info,
              [-uz * side, 1 - Math.abs(side) + 0.2, ux * side]);
    for (const end of [-1, 1]) {
      mesh.face([at(len / 2 * end, 0, 0), at(len / 2 * end, w0, h0), at(len / 2 * end, w1, h1)], mat, info,
                [ux * end, 0, uz * end]);
    }
  }
}

/// Low wall around a flat roof, so it reads as a roof from above.
/// The low wall round a roof. `inside` is the face towards the roof: a mansard rises right behind
/// the parapet and hides it, so those roofs leave it out.
function parapet(mesh, ring, y, height, info, inside = true) {
  mesh.walls(ring, y, y + height, M.STONE, info);
  if (inside) mesh.walls(ring.slice().reverse(), y, y + height, M.STONE, info);
}

/// The stone foot of a building on a slope, down to the ground along each wall. A wall whose ground
/// is level with the foot (or higher) has nothing to show: it is left out.
function footing(mesh, b, ground) {
  const info = { seed: 0, style: 0, flags: 0 };
  for (const ring of b.rings) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length];
      const steps = Math.max(2, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 2));
      let low = Infinity;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        low = Math.min(low, ground(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t));
      }
      if (low > b.base - (b.shop ? 0.03 : 0.2)) continue;
      mesh.wall(a, c, low - b.base - 0.4, 0, M.STONE, info);
    }
  }
}

/// A point well inside the ring, or null.
function pointInside(ring, box, rnd, margin) {
  for (let tries = 0; tries < 8; tries++) {
    const u = (rnd() - 0.5) * Math.max(0, box.len - margin * 2), w = (rnd() - 0.5) * Math.max(0, box.wid - margin * 2);
    const x = box.cx + u * box.ux - w * box.uz, z = box.cz + u * box.uz + w * box.ux;
    if (inRing(x, z, ring)) return [x, z];
  }
  return null;
}

function equipment(mesh, ring, box, y, rnd, info, count) {
  for (let i = 0; i < count; i++) {
    const p = pointInside(ring, box, rnd, 3);
    if (!p) continue;
    mesh.box(p[0], p[1], 1.6 + rnd() * 3.2, 1.2 + rnd() * 2, y, y + 0.7 + rnd() * 1.8, M.EQUIPMENT, info,
             box.ux, box.uz);
  }
}

function waterTower(mesh, p, y, info) {
  const [x, z] = p;
  for (const [dx, dz] of [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]]) {
    mesh.box(x + dx, z + dz, 0.25, 0.25, y, y + 2.6, M.EQUIPMENT, info);
  }
  mesh.lathe(x, z, [[0.1, y + 2.5], [2.1, y + 2.6], [1.95, y + 6.0]], 10, M.WOOD, info);
  mesh.lathe(x, z, [[2.25, y + 6.0], [0.05, y + 7.5]], 10, M.WOOD, info);
}

// ---------------------------------------------------------------------------------- temples

/// Japanese hall: red timber walls under one or two wide tiled roofs.
function temple(mesh, ring, height, info) {
  const box = orientedBox(ring);
  if (!box) return;
  const big = box.wid > 14 && height > 9;
  const eave = height * (big ? 0.34 : 0.55);
  mesh.walls(ring, 0, eave, M.VERMILION, info);
  if (big) {
    hipRoof(mesh, box, eave, 0.45, box.wid * 0.22, 3.2, M.TEMPLE_ROOF, info);
    const upper = rect(box.cx, box.cz, box.len * 0.72, box.wid * 0.6, box.ux, box.uz);
    mesh.walls(upper, eave, height * 0.56, M.VERMILION, info);
    hipRoof(mesh, orientedBox(upper), height * 0.56, (height * 0.44) / (box.wid * 0.3 + 3),
            box.wid * 0.3 + 3, 3.0, M.TEMPLE_ROOF, info);
  } else {
    hipRoof(mesh, box, eave, 0.6, box.wid / 2 + 1, Math.min(1.6, box.wid * 0.18), M.TEMPLE_ROOF, info);
  }
}

function pagoda(mesh, c, height, info) {
  const tier = height * 0.72 / 5;
  let y = 0;
  for (let i = 0; i < 5; i++) {
    const side = 10.5 - i * 0.9;
    mesh.walls(rect(c[0], c[1], side, side), y, y + tier * 0.62, M.VERMILION, info);
    const roof = rect(c[0], c[1], side + 6, side + 6);
    mesh.loft(roof, y + tier * 0.6, rect(c[0], c[1], side * 0.55, side * 0.55), y + tier, M.TEMPLE_ROOF, info);
    y += tier;
  }
  mesh.spire(c[0], c[1], 0.7, y, height, M.STEEL, info);
  for (let k = 1; k < 7; k++) {
    const ry = y + (height - y) * k / 8;
    mesh.lathe(c[0], c[1], [[1.5, ry], [1.5, ry + 0.35]], 10, M.STEEL, info);
  }
}

/// Temple gate: two red wings, an open passage, one roof over all, and the great red lantern.
function gate(mesh, ring, height, info) {
  const box = orientedBox(ring);
  if (!box) return;
  const len = Math.max(box.len, 11), wid = Math.max(box.wid, 7);
  const eave = height * 0.62;
  for (const side of [-1, 1]) {
    const off = side * len * 0.36;
    mesh.prism(rect(box.cx + box.ux * off, box.cz + box.uz * off, len * 0.28, wid * 0.8, box.ux, box.uz),
               0, eave, M.VERMILION, M.VERMILION, info);
  }
  mesh.box(box.cx, box.cz, len, wid * 0.8, eave - 1.2, eave, M.VERMILION, info, box.ux, box.uz);
  hipRoof(mesh, { cx: box.cx, cz: box.cz, ux: box.ux, uz: box.uz, len, wid }, eave, 0.55,
          wid / 2 + 2, 2.2, M.TEMPLE_ROOF, info);
  const y = eave - 1.2;
  mesh.lathe(box.cx, box.cz, [[0.9, y - 4.6], [1.9, y - 3.8], [2.0, y - 2.0], [1.7, y - 0.8], [0.8, y - 0.3]],
             14, M.LANTERN, info);
}

/// Balinese shrine tower: stacked thatched roofs on a stone base.
function meru(mesh, c, base, info, rnd) {
  mesh.box(c[0], c[1], 3.2, 3.2, 0, base, M.STONE, info);
  let y = base;
  const tiers = 3 + Math.floor(rnd() * 3);
  for (let i = 0; i < tiers; i++) {
    const side = 5.2 - i * 0.65;
    mesh.box(c[0], c[1], side * 0.34, side * 0.34, y, y + 0.5, M.WOOD, info);
    mesh.loft(rect(c[0], c[1], side, side), y + 0.5, rect(c[0], c[1], side * 0.3, side * 0.3), y + 1.6,
              M.THATCH, info);
    y += 1.5;
  }
}

// ---------------------------------------------------------------------------------- landmarks

/// A round bar from one point [x, y, z] to another, thinning from r0 to r1.
function tube(mesh, a, b, r0, r1, sides, mat, info) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
  if (l < 0.01) return;
  const n = d.map(v => v / l);
  const [px, pz] = Math.abs(n[1]) > 0.99 ? [1, 0] : [-n[2], n[0]], pl = Math.hypot(px, pz);
  const p = [px / pl, 0, pz / pl];
  const q = [n[1] * p[2] - n[2] * p[1], n[2] * p[0] - n[0] * p[2], n[0] * p[1] - n[1] * p[0]];
  const around = (c, r, i) => {
    const t = i / sides * Math.PI * 2;
    return c.map((v, k) => v + (p[k] * Math.cos(t) + q[k] * Math.sin(t)) * r);
  };
  for (let i = 0; i < sides; i++) {
    const out = around([0, 0, 0], 1, i + 0.5);
    mesh.face([around(a, r0, i), around(a, r0, i + 1), around(b, r1, i + 1), around(b, r1, i)], mat, info, out,
              [[i, 0], [i + 1, 0], [i + 1, l], [i, l]]);
  }
  for (const [c, r, way] of [[a, r0, -1], [b, r1, 1]]) {
    if (r > 0.12) mesh.face(Array.from({ length: sides }, (_, i) => around(c, r, i)), mat, info, n.map(v => v * way));
  }
}

/// Draws in a colour of its own, on a material that takes it (stone, lead or steel).
function painted(mesh, colour, draw) {
  mesh.tint = colour;
  draw();
  mesh.tint = null;
}

/// Landmarks that add to the ordinary building under them instead of replacing it.
const ADDED = new Set([30]);

const LANDMARKS = {
  1(mesh, b, info) {            // Sacré-Cœur
    const { ring, box } = b;
    const white = { ...info, style: STYLE.government };
    mesh.walls(ring, 0, 24, M.WHITE, white, 6);
    mesh.cap(ring, 24, M.WHITE, white);
    const [cx, cz] = [box.cx, box.cz];
    const dome = (x, z, r, y, h) => {
      mesh.lathe(x, z, [[r, y], [r, y + h * 0.3]], 20, M.WHITE, white);
      mesh.lathe(x, z, [[r * 1.04, y + h * 0.3], [r, y + h * 0.55], [r * 0.82, y + h * 0.76],
                        [r * 0.5, y + h * 0.92], [r * 0.16, y + h]], 20, M.WHITE, white);
      mesh.spire(x, z, r * 0.14, y + h, y + h + r * 0.9, M.WHITE, white);
    };
    dome(cx, cz, 10, 24, 46);
    for (const [dx, dz] of [[-13, -15], [13, -15], [-13, 15], [13, 15]]) dome(cx + dx, cz + dz, 4.6, 24, 17);
    const back = cz - box.len * 0.38;            // the bell tower stands at the north end
    mesh.box(cx, back, 11, 11, 24, 62, M.WHITE, white);
    dome(cx, back, 5, 62, 16);
  },

  2(mesh, b, info) {            // Notre-Dame
    const { ring, box } = b;
    const stone = { ...info, style: STYLE.government };
    let { ux, uz } = box;
    if (ux < 0) { ux = -ux; uz = -uz; }          // +u runs east; the towers face west
    const half = Math.min(box.len, 120) / 2;
    const at = (u, w) => [box.cx + ux * u - uz * w, box.cz + uz * u + ux * w];
    mesh.walls(ring, 0, 13, M.STONE, stone);
    mesh.cap(ring, 13, M.LEAD, stone);
    const nave = rect(...at(0, 0), half * 1.9, 34, ux, uz);
    mesh.walls(nave, 13, 32, M.GOTHIC, stone);
    hipRoof(mesh, orientedBox(nave), 32, 0.75, 17, 0.6, M.LEAD, stone);
    const cross = rect(...at(half * 0.12, 0), 48, 14, -uz, ux);
    mesh.walls(cross, 13, 32, M.GOTHIC, stone);
    hipRoof(mesh, orientedBox(cross), 32, 1.5, 7, 0.4, M.LEAD, stone);
    for (const w of [-12, 12]) {
      const [x, z] = at(-half + 9, w);
      mesh.box(x, z, 15, 14, 0, 69, M.GOTHIC, stone, ux, uz, M.STONE);
      parapet(mesh, rect(x, z, 15, 14, ux, uz), 69, 1.2, stone);
    }
    const [sx, sz] = at(half * 0.12, 0);
    mesh.spire(sx, sz, 3.2, 40, 96, M.LEAD, stone);
  },

  3(mesh, b, info) {            // Grande Arche: a hollow cube on the historic axis
    const { box } = b;
    let { ux, uz } = box;
    if (Math.abs(ux * 0.9 + uz * 0.44) < Math.abs(-uz * 0.9 + ux * 0.44)) [ux, uz] = [-uz, ux];
    const at = w => [box.cx - uz * w, box.cz + ux * w];
    const white = { ...info, style: STYLE.government };
    for (const w of [-45, 45]) mesh.box(...at(w), 108, 20, 0, 110, M.WHITE, white, ux, uz);
    mesh.box(...at(0), 108, 71, 90, 110, M.WHITE, white, ux, uz);
    mesh.box(...at(0), 108, 71, 0, 5, M.STONE, white, ux, uz);
  },

  30(mesh, b, info) {           // Tower Bridge: the blue suspension chains of the two side spans, added to the surveyed towers
    const stone = { ...info, style: STYLE.government };
    // tower centres and the axis between them, read off the surveyed parts
    const north = [932.8, 862.0], south = [900.8, 938.1];
    const span = Math.hypot(south[0] - north[0], south[1] - north[1]);
    const ax = (south[0] - north[0]) / span, az = (south[1] - north[1]) / span, rx = az, rz = -ax;
    const at = (tower, u, r, y) => [tower[0] + ax * u + rx * r, y, tower[1] + az * u + rz * r];
    const blue = [44, 92, 156], white = [232, 236, 240];
    for (const [tower, way] of [[north, -1], [south, 1]]) {
      for (const side of [-8.6, 8.6]) {
        const from = at(tower, way * 11.5, side, 43), to = at(tower, way * 92, side, 24);
        // the abutment pylon the chain is anchored to
        const [px, , pz] = at(tower, way * 94, side * 1.05, 0);
        painted(mesh, [206, 200, 188], () => {
          mesh.box(px, pz, 6.2, 6.2, 0, 22, M.STONE, stone, ax, az);
          mesh.loft(rect(px, pz, 7, 7, ax, az), 22, rect(px, pz, 0.8, 0.8, ax, az), 28, M.LEAD, stone);
        });
        // the chain, sagging between tower and pylon, with a hanger down to the deck every 5 m
        const point = s => {
          const sag = 4 * s * (1 - s) * 9;
          return [from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s - sag, from[2] + (to[2] - from[2]) * s];
        };
        const N = 16;
        painted(mesh, blue, () => {
          for (let i = 0; i < N; i++) tube(mesh, point(i / N), point((i + 1) / N), 0.55, 0.55, 6, M.STEEL, info);
        });
        painted(mesh, white, () => {
          for (let i = 1; i < N; i += 1) {
            const p = point(i / N);
            if (p[1] > 10.5) tube(mesh, p, [p[0], 9.2, p[2]], 0.1, 0.1, 4, M.STEEL, info);
          }
        });
      }
    }
  },

  4(mesh, b, info) {            // Elizabeth Tower
    const [cx, cz] = b.c;
    const stone = { ...info, style: STYLE.colonial };
    mesh.walls(rect(cx, cz, 12.5, 12.5), 0, 58, M.GOTHIC, stone, 2.4);
    mesh.box(cx, cz, 14.5, 14.5, 58, 70, M.STONE, stone);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cx + dx * 7.35, z = cz + dz * 7.35, sx = -dz * 4.6, sz = dx * 4.6;
      mesh.face([[x - sx, 59.4, z - sz], [x + sx, 59.4, z + sz], [x + sx, 68.6, z + sz], [x - sx, 68.6, z - sz]],
                M.CLOCK, info, [dx, 0, dz], [[-1, -1], [1, -1], [1, 1], [-1, 1]]);
    }
    mesh.box(cx, cz, 12, 12, 70, 76, M.GOTHIC, stone);
    mesh.loft(rect(cx, cz, 13.5, 13.5), 76, rect(cx, cz, 4, 4), 88, M.LEAD, stone);
    mesh.spire(cx, cz, 2, 88, 96, M.STEEL, stone);
  },

  5(mesh, b, info) {            // St Paul's
    const { ring, box } = b;
    const stone = { ...info, style: STYLE.government };
    mesh.walls(ring, 0, 30, M.GOTHIC, stone);
    mesh.cap(ring, 30, M.LEAD, stone);
    let { ux, uz } = box;
    if (ux < 0) { ux = -ux; uz = -uz; }
    const [cx, cz] = [box.cx + ux * box.len * 0.06, box.cz + uz * box.len * 0.06];
    mesh.lathe(cx, cz, [[19, 30], [19, 40]], 28, M.STONE, stone);
    mesh.lathe(cx, cz, [[16.5, 40], [16.5, 56]], 28, M.WHITE, stone);
    mesh.lathe(cx, cz, [[17.5, 56], [17, 64], [14.5, 72], [10, 79], [4.5, 83]], 28, M.LEAD, stone);
    mesh.lathe(cx, cz, [[4.5, 83], [3.8, 95], [1.2, 101]], 12, M.WHITE, stone);
    mesh.spire(cx, cz, 0.8, 101, 111, M.STEEL, stone);
    for (const w of [-17, 17]) {
      const x = box.cx - ux * box.len * 0.43 - uz * w, z = box.cz - uz * box.len * 0.43 + ux * w;
      mesh.box(x, z, 13, 13, 0, 52, M.STONE, stone, ux, uz);
      mesh.lathe(x, z, [[6, 52], [5, 58], [2, 63], [0.3, 68]], 14, M.LEAD, stone);
    }
  },

  6(mesh, b, info) {            // 30 St Mary Axe
    const [cx, cz] = b.c;
    const radius = Math.min(29, Math.sqrt(Math.abs(signedArea(b.ring)) / Math.PI));
    const shape = [[0, 0.86], [0.09, 0.92], [0.2, 0.98], [0.34, 1], [0.48, 0.97], [0.6, 0.9],
                   [0.7, 0.8], [0.8, 0.66], [0.88, 0.49], [0.94, 0.32], [0.98, 0.17], [1, 0.02]];
    mesh.lathe(cx, cz, shape.map(([t, r]) => [r * radius, t * b.h]), 36, M.GHERKIN, info);
  },

  7(mesh, b, info) {            // Leadenhall: the wedge that leans away from St Paul's
    const zs = b.ring.map(p => p[1]);
    const north = Math.min(...zs), span = Math.max(1, Math.max(...zs) - north);
    const top = p => 190 - (p[1] - north) / span * 108;
    for (let i = 0; i < b.ring.length; i++) {
      const a = b.ring[i], c = b.ring[(i + 1) % b.ring.length];
      const dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz);
      mesh.face([[c[0], 0, c[1]], [a[0], 0, a[1]], [a[0], top(a), a[1]], [c[0], top(c), c[1]]],
                M.BRACED, info, [dz, 0, -dx], [[l, 0], [0, 0], [0, top(a)], [l, top(c)]]);
    }
    const triangles = triangulate(b.ring);
    for (let i = 0; i < triangles.length; i += 3) {
      const corners = [0, 1, 2].map(k => b.ring[triangles[i + k]]);
      mesh.face(corners.map(p => [p[0], top(p), p[1]]), M.GLASS, info, [0, 1, 0]);
    }
  },

  8(mesh, b, info) {            // Empire State: setbacks, crown and antenna
    const { ring, box, c } = b;
    const stone = { ...info, style: STYLE.government };
    mesh.walls(ring, 0, 24, M.WALL, stone);
    mesh.cap(ring, 24, M.FLAT, stone);
    const tier = (len, wid, y0, y1) => mesh.prism(rect(c[0], c[1], len, wid, box.ux, box.uz), y0, y1,
                                                  M.WALL, M.FLAT, stone);
    tier(96, 56, 24, 82);
    tier(72, 46, 82, 118);
    tier(56, 38, 118, 300);
    tier(44, 30, 300, 326);
    tier(34, 24, 326, 364);
    mesh.lathe(c[0], c[1], [[9, 364], [8, 374], [5, 381], [3.4, 396]], 12, M.STEEL, stone);
    mesh.spire(c[0], c[1], 1.6, 396, 443, M.STEEL, stone);
  },

  9(mesh, b, info) {            // Chrysler: stepped steel crown and needle
    const { ring, box, c } = b;
    const stone = { ...info, style: STYLE.government };
    mesh.walls(ring, 0, 40, M.WALL, stone);
    mesh.cap(ring, 40, M.FLAT, stone);
    mesh.prism(rect(c[0], c[1], 46, 40, box.ux, box.uz), 40, 196, M.WALL, M.FLAT, stone);
    mesh.prism(rect(c[0], c[1], 32, 30, box.ux, box.uz), 196, 244, M.WALL, M.FLAT, stone);
    let side = 30, y = 244;
    for (let i = 0; i < 6; i++) {
      const next = side * 0.8, rise = 8.5 - i * 0.5;
      mesh.loft(rect(c[0], c[1], side, side, box.ux, box.uz), y,
                rect(c[0], c[1], next * 0.82, next * 0.82, box.ux, box.uz), y + rise, M.STEEL, stone);
      side = next;
      y += rise * 0.92;
    }
    mesh.spire(c[0], c[1], 2.4, y, 319, M.STEEL, stone);
  },

  10(mesh, b, info) {           // One Vanderbilt: tapering glass and spire
    const { ring, c } = b;
    const at = s => scaled(ring, c, s);
    mesh.walls(ring, 0, 40, M.GLASS, info);
    mesh.cap(ring, 40, M.FLAT, info);
    let y = 40;
    for (const [from, to, top] of [[0.82, 0.74, 200], [0.68, 0.58, 300], [0.5, 0.36, 372]]) {
      mesh.loft(at(from), y, at(to), top, M.GLASS, info);
      mesh.cap(at(to), top, M.STEEL, info);
      y = top;
    }
    mesh.spire(c[0], c[1], 4, y, 427, M.STEEL, info);
  },

  11(mesh, b, info) {           // One World Trade Center: a square base twisting to a square top
    const { box, c } = b;
    const side = 62;
    const base = rect(c[0], c[1], side, side, box.ux, box.uz);
    const top = base.map((p, i) => [(p[0] + base[(i + 1) % 4][0]) / 2, (p[1] + base[(i + 1) % 4][1]) / 2]);
    mesh.walls(base, 0, 57, M.GLASS, info);
    for (let i = 0; i < 4; i++) {
      const a = base[i], d = base[(i + 1) % 4], m = top[i], n = top[(i + 1) % 4];
      const out = p => [p[0] - c[0], 8, p[1] - c[1]];
      const l = Math.hypot(d[0] - a[0], d[1] - a[1]);
      mesh.face([[a[0], 57, a[1]], [d[0], 57, d[1]], [m[0], 417, m[1]]], M.GLASS, info, out(m),
                [[0, 0], [l, 0], [l / 2, 360]]);
      mesh.face([[d[0], 57, d[1]], [n[0], 417, n[1]], [m[0], 417, m[1]]], M.GLASS, info, out(d),
                [[l / 2, 0], [l, 360], [0, 360]]);
    }
    mesh.cap(oriented(top), 417, M.STEEL, info);
    mesh.lathe(c[0], c[1], [[11, 417], [11, 424]], 20, M.STEEL, info);
    mesh.spire(c[0], c[1], 2.6, 424, 541, M.STEEL, info);
  },

  39(mesh, b, info) {           // Grand Central Terminal: Beaux-Arts front on 42nd Street, three arches, Mercury and his group
    const { ring, c } = b;
    const stone = { ...info, style: STYLE.government };
    mesh.walls(ring, 0, 36, M.WALL, stone);
    // the copper roof, green with age, stepping in from the cornice
    const inset = k => ring.map(p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]);
    painted(mesh, [112, 150, 132], () => {
      mesh.loft(ring, 36, inset(0.86), 41, M.LEAD, stone);
      mesh.loft(inset(0.86), 41, inset(0.7), 46, M.LEAD, stone);
      mesh.cap(inset(0.7), 46, M.LEAD, stone);
    });
    // the front on 42nd Street, read off the surveyed outline: its middle, and the way it faces (south)
    const m = [543.25, 296.3], ex = 0.871, ez = 0.489, nx = -ez, nz = ex;
    const at = (r, f, y) => [m[0] + ex * r + nx * f, y, m[1] + ez * r + nz * f];
    const arch = (r, width, y0, y1) => {                                       // an arched window: a rectangle under a half-circle
      const pts = [at(r - width / 2, 0.35, y0), at(r + width / 2, 0.35, y0)];
      for (let k = 0; k <= 10; k++) {
        const t = Math.PI * k / 10;
        pts.push(at(r + Math.cos(t) * width / 2, 0.35, y1 + Math.sin(t) * width / 2));
      }
      return pts;
    };
    for (const r of [-26, 0, 26]) {
      mesh.face(arch(r, 15, 8.5, 19), M.GLASS, info, [nx, 0, nz]);
      painted(mesh, [206, 196, 176], () => {                                     // the stone frame of each arch
        for (let k = 0; k < 10; k++) {
          const a = Math.PI * k / 10, d = Math.PI * (k + 1) / 10, R = 7.9;
          mesh.face([at(r + Math.cos(a) * 7.5, 0.3, 19 + Math.sin(a) * 7.5), at(r + Math.cos(d) * 7.5, 0.3, 19 + Math.sin(d) * 7.5),
                     at(r + Math.cos(d) * R, 0.55, 19 + Math.sin(d) * R), at(r + Math.cos(a) * R, 0.55, 19 + Math.sin(a) * R)],
                    M.STONE, stone, [nx, 0, nz]);
        }
      });
    }
    // paired columns on the piers between and beside the arches
    painted(mesh, [222, 212, 192], () => {
      for (const r of [-39, -13, 13, 39]) {
        for (const s of [-2.9, 2.9]) {
          tube(mesh, at(r + s, 1.1, 6), at(r + s, 1.1, 31), 1.15, 1.0, 8, M.STONE, stone);
          tube(mesh, at(r + s, 1.1, 31), at(r + s, 1.1, 32.2), 1.5, 1.5, 8, M.STONE, stone);
        }
      }
      const [bx, , bz] = at(0, 1.2, 0);
      mesh.box(bx, bz, 104, 2.6, 31.5, 36.4, M.STONE, stone, ex, ez);          // the entablature
    });
    // the clock and the Glory of Commerce above it: Mercury between Hercules and Minerva
    const [px, , pz] = at(0, 0.8, 0);
    painted(mesh, [214, 204, 184], () => mesh.box(px, pz, 22, 2.6, 36.4, 39, M.STONE, stone, ex, ez));
    const face = at(0, 2.2, 0), s = 2.3;
    mesh.face([[face[0] - ex * s, 40.4, face[2] - ez * s], [face[0] + ex * s, 40.4, face[2] + ez * s],
               [face[0] + ex * s, 45, face[2] + ez * s], [face[0] - ex * s, 45, face[2] - ez * s]],
              M.CLOCK, info, [nx, 0, nz], [[-1, -1], [1, -1], [1, 1], [-1, 1]]);
    painted(mesh, [208, 202, 190], () => {
      mesh.box(face[0] - nx * 0.9, face[2] - nz * 0.9, 5.4, 2.4, 39, 46.2, M.STONE, stone, ex, ez);
      for (const r of [-6.6, 6.6]) {
        const [x, , z] = at(r, 1.2, 0);
        mesh.lathe(x, z, [[1.5, 39], [1.1, 42], [1.4, 46], [0.8, 50], [0.1, 51.4]], 8, M.STONE, stone);
      }
      const [x, , z] = at(0, 1.4, 0);
      mesh.lathe(x, z, [[1.0, 46.2], [0.7, 49], [0.9, 52], [0.5, 54.5], [0.1, 56]], 8, M.STONE, stone);
    });
  },

  12(mesh, b, info) { pagoda(mesh, b.c, b.h, info); },
  13(mesh, b, info) { gate(mesh, b.ring, b.h, info); },
  14(mesh, b, info) { gate(mesh, b.ring, b.h, info); },

  15(mesh, b, info) {           // Wako: stone department store with its clock tower
    const { ring, c, h } = b;
    const stone = { ...info, style: STYLE.government };
    mesh.walls(ring, 0, h, M.WALL, stone);
    mesh.cap(ring, h, M.FLAT, stone);
    mesh.box(c[0], c[1], 7, 7, h, h + 9, M.STONE, stone);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = c[0] + dx * 3.55, z = c[1] + dz * 3.55, sx = -dz * 2.3, sz = dx * 2.3;
      mesh.face([[x - sx, h + 2.6, z - sz], [x + sx, h + 2.6, z + sz], [x + sx, h + 7.2, z + sz], [x - sx, h + 7.2, z - sz]],
                M.CLOCK, info, [dx, 0, dz], [[-1, -1], [1, -1], [1, 1], [-1, 1]]);
    }
    mesh.lathe(c[0], c[1], [[4.2, h + 9], [3.4, h + 11.5], [1.4, h + 13], [0.2, h + 16]], 12, M.LEAD, stone);
  },

  16(mesh, b, info) {           // Mori Tower: glass shaft with a stepped crown
    const { ring, c, h } = b;
    mesh.walls(ring, 0, h - 14, M.GLASS, info);
    mesh.cap(ring, h - 14, M.FLAT, info);
    mesh.walls(scaled(ring, c, 0.9), h - 14, h - 5, M.GLASS, info);
    mesh.cap(scaled(ring, c, 0.9), h - 5, M.STEEL, info);
    mesh.walls(scaled(ring, c, 0.74), h - 5, h, M.STEEL, info);
    mesh.cap(scaled(ring, c, 0.74), h, M.FLAT, info);
  },

  17(mesh, b, info) {           // Scramble Square: tower with illuminated crown, fins and spire
    const { ring, c, h } = b;
    mesh.walls(ring, 0, h, M.GLASS, info);
    mesh.cap(ring, h, M.EQUIPMENT, info);
    parapet(mesh, scaled(ring, c, 0.97), h, 4.5, info);
    mesh.walls(scaled(ring, c, 0.82), h, h + 7, M.GLASS, info);
    mesh.cap(scaled(ring, c, 0.82), h + 7, M.STEEL, info);
    mesh.lathe(c[0], c[1], [[10, h + 0.5], [10, h + 2.2]], 24, M.STEEL, info);
    mesh.spire(c[0], c[1], 1.1, h + 7, h + 24, M.BEACON, info);
  },

  18(mesh, b, info) { temple(mesh, b.ring, b.h, info); },

  19(mesh, b, info) {           // Tour Saint-Jacques: the flamboyant gothic bell tower left standing
    const [cx, cz] = b.c, { ux, uz } = b.box;
    const stone = { ...info, style: STYLE.government };
    const at = (u, w) => [cx + ux * u - uz * w, cz + uz * u + ux * w];
    mesh.box(cx, cz, 14, 14, 0, 1.2, M.STONE, stone, ux, uz);
    mesh.box(cx, cz, 10.4, 10.4, 1.2, 52, M.GOTHIC, stone, ux, uz, M.LEAD);
    for (const y of [17.6, 35.6, 51.4]) mesh.box(cx, cz, 12, 12, y, y + 0.8, M.STONE, stone, ux, uz);
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      for (const [from, to, size] of [[0, 18, 3], [18, 36, 2.4], [36, 52, 1.8]]) {      // stepped buttresses
        const [x, z] = at(a * (5.2 + size / 4), c * (5.2 + size / 4));
        mesh.box(x, z, size, size, from, to, M.STONE, stone, ux, uz);
        mesh.spire(x, z, size * 0.28, to, to + 2.6, M.STONE, stone, 4);
      }
      const [x, z] = at(a * 4.8, c * 4.8);
      mesh.box(x, z, 1.5, 1.5, 52, 56, M.STONE, stone, ux, uz);
      mesh.spire(x, z, 1, 56, 61, M.STONE, stone, 4);
    }
    parapet(mesh, rect(cx, cz, 10.6, 10.6, ux, uz), 52, 1.4, stone);
    for (const k of [-2.6, 0, 2.6]) {                                          // the lace of the parapet
      for (const [u, w] of [[k, -5.3], [k, 5.3], [-5.3, k], [5.3, k]]) mesh.spire(...at(u, w), 0.3, 53.4, 55.4, M.STONE, stone, 4);
    }
    const [sx, sz] = at(-4.8, -4.8);                                           // Saint James on his corner
    mesh.lathe(sx, sz, [[0.7, 61], [0.5, 62.4], [0.7, 63.2], [0.35, 64], [0.5, 64.6], [0.1, 65.2]], 8, M.STONE, stone);
  },

  20(mesh, b, info) {           // Centre Pompidou: the building worn inside out
    const { box } = b;
    const [cx, cz] = [box.cx, box.cz];
    let { ux, uz } = box;
    if (-uz < 0) { ux = -ux; uz = -uz; }           // +w faces east (rue Beaubourg), -w the piazza
    const half = box.len / 2 - 1, deep = box.wid / 2 - 6, top = 42;
    const at = (u, w) => [cx + ux * u - uz * w, cz + uz * u + ux * w];
    const point = (u, y, w) => { const [x, z] = at(u, w); return [x, y, z]; };
    const white = [232, 234, 232];
    painted(mesh, [70, 92, 112], () => mesh.box(cx, cz, half * 2, deep * 2, 0, top, M.GLASS, info, ux, uz, M.EQUIPMENT));
    painted(mesh, white, () => {
      for (let floor = 1; floor <= 6; floor++) mesh.box(cx, cz, half * 2 + 1.6, deep * 2 + 1.6, floor * 7 - 0.6, floor * 7, M.STONE, info, ux, uz);
      const bays = 13, pitch = half * 2 / bays;
      for (let i = 0; i <= bays; i++) {
        const u = -half + i * pitch;
        for (const w of [-deep - 5, deep + 5]) {
          tube(mesh, point(u, 0, w), point(u, top + 3, w), 0.45, 0.45, 6, M.STEEL, info);
          const inner = Math.sign(w) * deep;
          for (let y = 7; y <= top; y += 7) tube(mesh, point(u, y - 0.3, inner), point(u, y - 0.3, w), 0.25, 0.25, 4, M.STEEL, info);
        }
        if (i < bays) {
          for (let y = 0; y < top; y += 14) {                                  // the crossed ties
            tube(mesh, point(u, y, -deep - 5), point(u + pitch, y + 14, -deep - 5), 0.12, 0.12, 4, M.STEEL, info);
            tube(mesh, point(u + pitch, y, -deep - 5), point(u, y + 14, -deep - 5), 0.12, 0.12, 4, M.STEEL, info);
          }
        }
      }
    });
    // east: blue for air, green for water, yellow for power, red for the lifts
    const colours = [[36, 104, 196], [36, 104, 196], [52, 150, 78], [236, 190, 40], [36, 104, 196]];
    for (let i = 0, u = -half + 7; u < half - 4; i++, u += 6.2) {
      const colour = colours[i % colours.length], r = colour[2] > 150 ? 1.5 : 0.8, w = deep + 2.4;
      painted(mesh, colour, () => {
        tube(mesh, point(u, 0, w), point(u, top + 1.5, w), r, r, 8, M.LEAD, info);
        tube(mesh, point(u, top + 1.5, w), point(u, top + 1.5, deep - 9), r, r, 8, M.LEAD, info);   // and over the roof
      });
    }
    painted(mesh, [200, 40, 36], () => {
      for (const u of [-half * 0.62, -half * 0.1, half * 0.42]) mesh.box(...at(u, deep + 3.6), 5, 3.2, 0, 9, M.LEAD, info, ux, uz);
    });
    // west: the escalator climbing the front in its clear tube
    const steps = 6, run = half * 2 / steps, out = -deep - 8;
    for (let i = 0; i < steps; i++) {
      const u = -half + i * run;
      const a = point(u, i * 7 + 1.5, out), m = point(u + run * 0.6, i * 7 + 8.5, out), c = point(u + run, i * 7 + 8.5, out);
      for (const [from, to] of [[a, m], [m, c]]) {
        if (from[1] > top + 2) continue;
        painted(mesh, [178, 205, 220], () => tube(mesh, from, to, 2, 2, 8, M.STEEL, info));
        painted(mesh, [200, 40, 36], () => tube(mesh, [from[0], from[1] - 2.1, from[2]], [to[0], to[1] - 2.1, to[2]], 0.45, 0.45, 4, M.LEAD, info));
      }
    }
  },

  21(mesh, b, info) {           // Unicorn Gundam, in front of DiverCity
    const [cx, cz] = b.c;
    let fx = -b.box.uz, fz = b.box.ux;             // it faces across its shoulders, to the south
    if (fz < 0) { fx = -fx; fz = -fz; }
    const P = (l, y, f) => [cx + fz * l + fx * f, y, cz - fx * l + fz * f];
    const block = (l, f, wide, deep, y0, y1, mat = M.STONE) => {
      const [x, , z] = P(l, 0, f);
      mesh.box(x, z, wide, deep, y0, y1, mat, info, fz, -fx);
    };
    const WHITE = [236, 237, 240], FRAME = [104, 112, 128], RED = [206, 44, 56], GOLD = [232, 188, 60];
    painted(mesh, [150, 152, 158], () => block(0, 0, 11, 6, 0, 0.5));
    painted(mesh, WHITE, () => {
      for (const s of [-1, 1]) {
        block(s * 2.3, 0.5, 2.3, 3.6, 0.5, 1.7);                                              // foot
        tube(mesh, P(s * 2.3, 1.7, -0.1), P(s * 1.8, 6.4, 0), 1.25, 0.85, 8, M.STONE, info);  // shin
        block(s * 1.8, 0.75, 1.5, 0.9, 6.1, 7.4);                                             // knee
        tube(mesh, P(s * 1.75, 7, 0), P(s * 1.25, 10.3, 0), 0.8, 1.05, 8, M.STONE, info);     // thigh
        block(s * 1.6, 0.9, 1.6, 0.6, 8.6, 10.4);                                             // front skirt
        block(s * 3, 0, 0.8, 2.6, 8.8, 11);                                                   // side skirt
        block(s * 3.7, 0, 2.5, 3, 14, 16.4);                                                  // shoulder
        tube(mesh, P(s * 4.1, 11.6, 0.1), P(s * 4.35, 8.4, 0.7), 0.85, 0.95, 8, M.STONE, info); // forearm
      }
      block(0, 0, 4.4, 2.6, 10.2, 11.6);                                                      // hips
      block(0, 0, 5.4, 3.2, 13.2, 15.8);                                                      // chest
      block(0, -2, 3.6, 1.4, 12.6, 16.2);                                                     // backpack
      block(0, 0.1, 1.5, 1.7, 16.5, 17.9);                                                    // head
    });
    painted(mesh, FRAME, () => {
      block(0, 0, 2.6, 2, 11.6, 13.2);                                                        // waist
      tube(mesh, P(0, 15.8, 0), P(0, 16.6, 0), 0.55, 0.45, 8, M.STONE, info);                 // neck
      for (const s of [-1, 1]) {
        tube(mesh, P(s * 3.6, 14.4, 0), P(s * 4.1, 11.6, 0.1), 0.6, 0.6, 6, M.STONE, info);  // upper arm
        block(s * 4.4, 0.85, 1, 1.1, 7.2, 8.5);                                               // hand
        tube(mesh, P(s * 1.1, 15.4, -2.5), P(s * 2.3, 19, -3), 0.22, 0.22, 6, M.STONE, info);  // sabre grips
      }
    });
    painted(mesh, RED, () => {                                                                // chest vents
      for (const s of [-1, 1]) block(s * 1.45, 1.66, 1.5, 0.3, 14.2, 15);
      block(0, 1.66, 0.9, 0.4, 12.9, 13.8);
      block(0, 1.35, 1.2, 0.3, 10.3, 11.2);
    });
    for (const s of [-1, 1]) {                     // the psycho frame, glowing through the seams
      tube(mesh, P(s * 2.2, 2.4, 1.2), P(s * 1.82, 5.8, 0.9), 0.09, 0.09, 4, M.BEACON, info);
      tube(mesh, P(s * 5, 14.3, 0.8), P(s * 5, 16.1, 0.8), 0.09, 0.09, 4, M.BEACON, info);
      tube(mesh, P(s * 4.95, 11.2, 0.35), P(s * 5.2, 9, 0.85), 0.09, 0.09, 4, M.BEACON, info);
      tube(mesh, P(s * 0.5, 13.4, 1.64), P(s * 2.4, 15.6, 1.64), 0.08, 0.08, 4, M.BEACON, info);
    }
    painted(mesh, [70, 210, 140], () => block(0, 0.99, 1, 0.12, 17.1, 17.45));                // eyes
    painted(mesh, GOLD, () => {                                                               // the horn, opened in a V
      for (const s of [-1, 1]) tube(mesh, P(s * 0.15, 17.8, 0.9), P(s * 1.9, 20, 0.6), 0.18, 0.03, 5, M.LEAD, info);
      block(0, 0.95, 0.4, 0.3, 17.6, 18.1);
    });
  },

  22(mesh, b, info) {           // Shibuya 109: silver drum on the corner that faces the crossing
    const { ring, c } = b;
    const corner = ring.reduce((best, p) => (p[0] - c[0]) > (best[0] - c[0]) ? p : best);
    const [dx, dz] = [-corner[0], -corner[1]], l = Math.hypot(dx, dz);       // toward the scramble
    const [fx, fz] = [dx / l, dz / l];
    painted(mesh, [196, 200, 208], () => {
      mesh.walls(ring, 4.5, 31, M.STEEL, info);
      mesh.cap(ring, 31, M.FLAT, info);
    });
    mesh.walls(ring, 0, 4.5, M.GLASS, info);
    const [x, z] = [corner[0] - fx * 6, corner[1] - fz * 6];
    painted(mesh, [214, 218, 226], () => mesh.lathe(x, z, [[9, 0], [9, 46]], 28, M.STEEL, info));
    mesh.lathe(x, z, [[9, 46], [8.2, 46.8], [0.1, 47]], 28, M.EQUIPMENT, info);
    const R = 9.4, P = (u, y, f = R) => [x + fx * f - fz * u, y, z + fz * f + fx * u];
    const board = (u0, u1, y0, y1, mat, f) => mesh.face([P(u0, y0, f), P(u1, y0, f), P(u1, y1, f), P(u0, y1, f)], mat, info, [fx, 0, fz]);
    painted(mesh, [246, 246, 248], () => board(-6, 6, 36, 44.5, M.LEAD, R));
    const digits = ['010,110,010,010,111', '111,101,101,101,111', '111,101,111,001,111'];    // 1 0 9
    digits.forEach((digit, n) => digit.split(',').forEach((row, r) => [...row].forEach((on, k) => {
      const u = 4.7 - n * 3.6 - k * 1.05, y = 43.4 - r * 1.45;
      if (on === '1') painted(mesh, [208, 30, 70], () => board(u - 1.02, u, y - 1.42, y, M.LEAD, R + 0.12));
    })));
  },

  36(mesh, b, info) {           // Jiyu Gakuen Myonichikan: Wright's school, a tall hall between two low wings
    const { ring, box } = b;
    const school = { ...info, style: STYLE.government };
    let { ux, uz } = box;
    let wx = -uz, wz = ux;                                  // w runs across the building, towards the lawn (south)
    if (wz < 0) { wx = -wx; wz = -wz; ux = -ux; uz = -uz; }
    const at = (u, w, y) => [box.cx + ux * u + wx * w, y, box.cz + uz * u + wz * w];
    const L = box.len, W = box.wid, eave = 8.4;
    // the wings and the cross band: pale stucco over a low stone foot, a stone cornice, a low green copper roof
    painted(mesh, [168, 156, 126], () => mesh.walls(ring, 0, 1.1, M.STONE, school));
    painted(mesh, [236, 224, 190], () => mesh.walls(ring, 1.1, eave - 0.6, M.WALL, school, 2.7));
    painted(mesh, [206, 194, 160], () => mesh.walls(ring, eave - 0.6, eave, M.STONE, school));
    const strip = (u0, u1, w0, w1) => [at(u0, w0, 0), at(u1, w0, 0), at(u1, w1, 0), at(u0, w1, 0)].map(p => [p[0], p[2]]);
    const green = [86, 124, 108];
    for (const roof of [strip(-L * 0.51, L * 0.49, -W * 0.35, -W * 0.14),               // the cross band
                        strip(-L * 0.485, -L * 0.28, -W * 0.15, W * 0.5), strip(L * 0.3, L * 0.51, -W * 0.15, W * 0.46)]) {   // the wings
      painted(mesh, green, () => pitched(mesh, oriented(roof), eave, 0.28, 5, 0.7, M.LEAD, school));
    }
    // the hall at the back, taller, with its tall window wall facing the lawn under a low gable
    const a = L * 0.17, d = W * 0.19, hu = L * 0.02, hw = -W / 2 + d;       // half width, half depth, centre
    const wall = 10.2, ridge = 14.2, front = hw + d;
    const hall = rect(box.cx + ux * hu + wx * hw, box.cz + uz * hu + wz * hw, a * 2, d * 2, ux, uz);
    painted(mesh, [232, 220, 186], () => mesh.walls(hall, eave, wall, M.WALL, school, 3.2));
    painted(mesh, [206, 194, 160], () => mesh.walls(hall, wall - 0.5, wall, M.STONE, school));
    const over = 0.9;
    painted(mesh, green, () => {
      for (const side of [-1, 1]) {
        mesh.face([at(hu - (a + over) * side, hw - d - over, wall - 0.2), at(hu - (a + over) * side, hw + d + over, wall - 0.2),
                   at(hu, hw + d + over, ridge), at(hu, hw - d - over, ridge)], M.LEAD, school,
                  [-ux * side * 0.8, 0.6, -uz * side * 0.8],
                  [[0, 0], [2 * (d + over), 0], [2 * (d + over), Math.hypot(a + over, ridge - wall)], [0, Math.hypot(a + over, ridge - wall)]]);
      }
    });
    painted(mesh, [232, 220, 186], () => {                  // the gables, front and back
      for (const side of [-1, 1]) {
        const w = hw + (d + 0.05) * side;
        mesh.face([at(hu - a, w, wall - 0.2), at(hu + a, w, wall - 0.2), at(hu, w, ridge - 0.9)], M.WALL, { ...school, cols: 0 },
                  [wx * side, 0, wz * side], [[-a, -4], [a, -4], [0, 0]]);
      }
    });
    // the window wall: a great glazed screen between stone piers, cut by thin mullions and transoms
    const glass = at(hu, front + 0.06, 0);
    painted(mesh, [58, 78, 82], () => mesh.face([at(hu - a * 0.82, front + 0.06, 1.4), at(hu + a * 0.82, front + 0.06, 1.4),
                                                 at(hu + a * 0.82, front + 0.06, 9.4), at(hu - a * 0.82, front + 0.06, 9.4)],
                                                M.GLASS, school, [wx, 0, wz], [[0, 0], [a * 1.64, 0], [a * 1.64, 8], [0, 8]]));
    painted(mesh, [206, 194, 160], () => {
      for (let k = -4; k <= 4; k++) {
        const u = hu + k * a * 0.82 / 4;
        tube(mesh, at(u, front + 0.1, 1.2), at(u, front + 0.1, 9.6), 0.09, 0.09, 4, M.STONE, school);
      }
      for (const y of [1.3, 5.2, 9.5]) tube(mesh, at(hu - a * 0.84, front + 0.1, y), at(hu + a * 0.84, front + 0.1, y), 0.09, 0.09, 4, M.STONE, school);
      for (const side of [-1, 1]) {
        const u = hu + side * (a * 0.82 + 0.8);
        mesh.box(box.cx + ux * u + wx * (front + 0.2), box.cz + uz * u + wz * (front + 0.2), 1.4, 0.9, 0, wall, M.STONE, school, ux, uz);
      }
    });
  },

  37(mesh, b, info) {           // National Museum of Western Art: Le Corbusier's concrete box raised on pilotis
    const { ring } = b;
    const concrete = { ...info, style: STYLE.modernConcrete };
    const foot = 4.4, top = 16.4;
    // the mass: pale panels of precast concrete with pebbles in them, nothing but blank walls and slits
    painted(mesh, [204, 197, 180], () => mesh.walls(ring, foot, top, M.STONE, concrete, 2.2));
    painted(mesh, [196, 189, 172], () => mesh.walls(ring, top - 0.5, top + 0.5, M.STONE, concrete));
    mesh.cap(ring, top + 0.5, M.FLAT, concrete);
    // its underside, in the shade of the pilotis
    painted(mesh, [86, 82, 76], () => {
      const tri = triangulate(ring);
      for (let i = 0; i < tri.length; i += 3) {
        mesh.face([[ring[tri[i]][0], foot, ring[tri[i]][1]], [ring[tri[i + 1]][0], foot, ring[tri[i + 1]][1]],
                   [ring[tri[i + 2]][0], foot, ring[tri[i + 2]][1]]], M.LEAD, concrete, [0, -1, 0]);
      }
    });
    // the pilotis: square concrete columns set back from the edge, about every six metres
    painted(mesh, [200, 193, 176], () => {
      for (let i = 0; i < ring.length; i++) {
        const p = ring[i], q = ring[(i + 1) % ring.length];
        const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz);
        if (l < 8) continue;
        const ex = dx / l, ez = dz / l, nx = -ez, nz = ex;             // along the edge, and in from it
        const n = Math.max(2, Math.round(l / 6.3));
        for (let k = 0; k <= n; k++) {
          const s = 2.4 + (l - 4.8) * k / n;
          mesh.box(p[0] + ex * s + nx * 2.4, p[1] + ez * s + nz * 2.4, 0.9, 0.9, 0, foot, M.STONE, concrete, ex, ez);
        }
      }
    });
  },

  38(mesh, b, info) {           // Nihonkan, the Japan Gallery of the National Museum of Nature and Science: an aeroplane in plan
    const { ring } = b;
    const [cx, cz] = b.c;
    const gallery = { ...info, style: STYLE.government };
    const eave = 16.2;
    painted(mesh, [172, 160, 134], () => mesh.walls(ring, 0, 3, M.STONE, gallery));
    painted(mesh, [206, 184, 146], () => mesh.walls(ring, 3, eave - 1, M.WALL, gallery, 3.2));
    painted(mesh, [214, 204, 178], () => mesh.walls(ring, eave - 1, eave, M.STONE, gallery));
    painted(mesh, [98, 110, 104], () => pitched(mesh, ring, eave, 0.3, 6, 0.4, M.TILE, gallery));
    // over the central hall a drum and a low copper dome with its lantern
    const sides = 12, r = 7.6;
    const drum = Array.from({ length: sides }, (_, k) => [cx + Math.cos(k / sides * Math.PI * 2) * r, cz + Math.sin(k / sides * Math.PI * 2) * r]);
    painted(mesh, [206, 184, 146], () => mesh.walls(oriented(drum), eave - 1, eave + 3.2, M.WALL, { ...gallery, cols: 0 }, 3.2));
    painted(mesh, [214, 204, 178], () => mesh.walls(oriented(drum), eave + 2.6, eave + 3.2, M.STONE, gallery));
    painted(mesh, [112, 154, 134], () => domed(mesh, oriented(drum), eave + 3.2, 5.4, M.ZINC, gallery,
                                                [[1.02, 0], [0.96, 0.22], [0.82, 0.52], [0.56, 0.8], [0.3, 0.95], [0.12, 1]]));
    painted(mesh, [112, 154, 134], () => mesh.lathe(cx, cz, [[0.9, eave + 8.4], [0.9, eave + 10.2], [0.05, eave + 11.4]], 8, M.ZINC, gallery));
  },

  40(mesh, b, info) {           // the museum's other halls around the Japan Gallery, as a plain block that stays below its cornice
    const { ring } = b;
    const hall = { ...info, style: STYLE.government };
    const eave = 13.2;
    painted(mesh, [180, 170, 146], () => mesh.walls(ring, 0, 2.6, M.STONE, hall));
    painted(mesh, [214, 206, 188], () => mesh.walls(ring, 2.6, eave - 0.7, M.WALL, hall, 3.2));
    painted(mesh, [200, 190, 166], () => mesh.walls(ring, eave - 0.7, eave, M.STONE, hall));
    mesh.cap(ring, eave, M.FLAT, hall);
  },

  23(mesh, b, info) {           // the Oculus: white ribs spread like a bird's wings
    const { box } = b;
    const [cx, cz] = [box.cx, box.cz], { ux, uz } = box;
    const half = Math.min(box.len, 96) / 2, wide = Math.min(box.wid, 44) / 2;
    const P = (u, y, w) => [cx + ux * u - uz * w, y, cz + uz * u + ux * w];
    const ribs = 26, shell = [];
    painted(mesh, [242, 244, 246], () => {
      for (let i = 0; i <= ribs; i++) {
        const t = i / ribs * 2 - 1, u = t * half;
        const w = wide * Math.sqrt(1 - t * t * 0.86), crown = 9 + 15 * (1 - t * t * 0.7);
        for (const s of [-1, 1]) {
          const foot = P(u, 0, s * w), knee = P(u * 1.02, crown * 0.62, s * w * 0.82), head = P(u * 1.05, crown, s * 2.2);
          tube(mesh, foot, knee, 0.5, 0.42, 5, M.STEEL, info);
          tube(mesh, knee, head, 0.42, 0.34, 5, M.STEEL, info);
          tube(mesh, head, P(u * 1.28, crown + 4 + 15 * (1 - t * t), s * (w * 0.75 + 7)), 0.34, 0.05, 5, M.STEEL, info);
        }
        tube(mesh, P(u * 1.05, crown, -2.2), P(u * 1.05, crown, 2.2), 0.2, 0.2, 4, M.STEEL, info);
        shell.push([-1, 1].map(s => [P(u, 0, s * w * 0.96), P(u * 1.02, crown * 0.62, s * w * 0.78), P(u * 1.05, crown - 0.3, s * 2.2)]));
      }
    });
    painted(mesh, [150, 176, 196], () => {
      for (let i = 0; i < ribs; i++) {
        for (const side of [0, 1]) {
          for (const j of [0, 1]) {
            const a = shell[i][side][j], c = shell[i + 1][side][j], d = shell[i + 1][side][j + 1], e = shell[i][side][j + 1];
            const s = side ? 1 : -1;
            mesh.face([a, c, d, e], M.GLASS, info, [-uz * s, 0.5, ux * s], [[0, 0], [4, 0], [4, 8], [0, 8]]);
          }
        }
      }
    });
  },

  24(mesh, b, info) {           // Moulin de la Galette: the wooden windmill left on the hill
    const [cx, cz] = b.c;
    const stone = { ...info, style: STYLE.government };
    mesh.lathe(cx, cz, [[4.4, 0], [4, 6]], 8, M.STONE, stone);
    mesh.cap(rect(cx, cz, 7.4, 7.4), 6, M.FLAT, stone);
    mesh.lathe(cx, cz, [[3.2, 6], [2.5, 13.5]], 8, M.WOOD, stone);
    painted(mesh, [70, 58, 52], () => mesh.lathe(cx, cz, [[3, 13.5], [1.6, 15.8], [0.1, 17]], 8, M.LEAD, stone));
    const hub = [cx, 13, cz + 3.6];
    tube(mesh, [cx, 13, cz + 2], hub, 0.35, 0.35, 6, M.WOOD, stone);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + k * Math.PI / 2, d = [Math.cos(a), Math.sin(a)], n = [-d[1], d[0]];
      const P = (r, side) => [hub[0] + d[0] * r + n[0] * side, hub[1] + d[1] * r + n[1] * side, hub[2] + 0.15];
      tube(mesh, P(0, 0), P(8.4, 0), 0.16, 0.12, 4, M.WOOD, stone);
      tube(mesh, P(2, 1.5), P(8.4, 1.5), 0.07, 0.07, 4, M.WOOD, stone);
      for (let r = 2; r <= 8.4; r += 0.8) tube(mesh, P(r, 0), P(r, 1.5), 0.06, 0.06, 4, M.WOOD, stone);
    }
  },
  34(mesh, b, info) {           // Musée d'Orsay: the 1900 station, a stone front around a barrel-vaulted hall
    const { ring, box } = b;
    const stone = { ...info, style: STYLE.government };
    let { ux, uz } = box;
    let wx = -uz, wz = ux;                                  // across the building; the Seine is on the north side
    if (wz > 0) { wx = -wx; wz = -wz; ux = -ux; uz = -uz; }
    const at = (u, w, y) => [box.cx + ux * u + wx * w, y, box.cz + uz * u + wz * w];
    const L = box.len, W = box.wid, eave = 23, crown = 36, half = Math.min(21, W * 0.3);
    mesh.walls(ring, 0, eave, M.WALL, stone);
    mesh.cap(ring, eave, M.FLAT, stone);
    // the cornice that runs round the stone front
    painted(mesh, [216, 208, 190], () => mesh.walls(ring.map(p => [p[0] - (p[0] - box.cx) * 0.012, p[1] - (p[1] - box.cz) * 0.012]), eave - 0.9, eave + 0.7, M.STONE, stone));
    // two end pavilions with mansard roofs, where the station's hotel and its clocks stand
    for (const side of [-1, 1]) {
      const u = side * (L / 2 - 15), ring2 = rect(box.cx + ux * u, box.cz + uz * u, 24, W - 7, ux, uz);
      painted(mesh, [220, 212, 194], () => mesh.walls(ring2, eave, eave + 6.5, M.STONE, stone));
      const top = rect(box.cx + ux * u, box.cz + uz * u, 17, W - 14, ux, uz);
      painted(mesh, [96, 104, 112], () => mesh.loft(ring2, eave + 6.5, top, eave + 11, M.LEAD, stone));
      painted(mesh, [96, 104, 112], () => mesh.cap(top, eave + 11, M.LEAD, stone));
    }
    // the barrel vault of the great hall, in zinc, with a glazed arch at each end
    const SEG = 14, u0 = -L / 2 + 31, u1 = L / 2 - 31;
    const arc = k => { const t = Math.PI * k / SEG; return [Math.cos(t) * half, eave + Math.sin(t) * (crown - eave)]; };
    painted(mesh, [138, 148, 156], () => {
      for (let k = 0; k < SEG; k++) {
        const [w0, y0] = arc(k), [w1, y1] = arc(k + 1), tm = Math.PI * (k + 0.5) / SEG;
        mesh.face([at(u0, w0, y0), at(u1, w0, y0), at(u1, w1, y1), at(u0, w1, y1)], M.LEAD, stone,
                  [wx * Math.cos(tm), Math.sin(tm), wz * Math.cos(tm)], [[0, 0], [u1 - u0, 0], [u1 - u0, 2.5], [0, 2.5]]);
      }
    });
    for (const [u, dir] of [[u0, -1], [u1, 1]]) {
      const fan = [];
      for (let k = 0; k <= SEG; k++) { const [w, y] = arc(k); fan.push(at(u, w, y)); }
      mesh.face(fan, M.GLASS, stone, [ux * dir, 0, uz * dir]);
      for (let k = 1; k < SEG; k += 2) {                       // the iron ribs of the glass
        const [w, y] = arc(k);
        painted(mesh, [58, 62, 66], () => tube(mesh, at(u, w, y), at(u, w * 0.0, eave), 0.12, 0.12, 4, M.STEEL, stone));
      }
    }
    // the two big clocks on the Seine front, set in its end pavilions
    for (const side of [-1, 1]) {
      const [x, , z] = at(side * (L / 2 - 15), -(W - 7) / 2 - 0.15, 0), s = 3.6;
      const sx = ux * s, sz = uz * s;
      mesh.face([[x - sx, eave + 1.6, z - sz], [x + sx, eave + 1.6, z + sz], [x + sx, eave + 8.8, z + sz], [x - sx, eave + 8.8, z - sz]],
                M.CLOCK, info, [wx, 0, wz], [[-1, -1], [1, -1], [1, 1], [-1, 1]]);
    }
    // the long arcade along the Seine front: columns between tall arched bays
    painted(mesh, [210, 202, 184], () => {
      const bays = Math.floor((L - 56) / 7);
      for (let i = 0; i <= bays; i++) {
        const u = -(L - 56) / 2 + (L - 56) / bays * i;
        mesh.box(...[box.cx + ux * u + wx * (-W / 2 - 0.4), box.cz + uz * u + wz * (-W / 2 - 0.4)], 0.9, 1.6, 0, eave - 1, M.STONE, stone, ux, uz);
      }
    });
  },

  35(mesh, b, info) {           // Moulin Rouge: the red windmill over the cabaret's entrance
    const { ring, h } = b;
    const stone = { ...info, style: STYLE.government };
    mesh.walls(ring, 0, h, M.WALL, stone);
    mesh.cap(ring, h, M.FLAT, stone);
    // the entrance is the front edge on the Boulevard de Clichy (read off the surveyed outline): its
    // middle and the way it faces, to the south and a little west
    const front = [-792.4, 290.4], fx = -0.335, fz = 0.945, rx = fz, rz = -fx, red = [186, 28, 30];
    const at = (r, f, y) => [front[0] + rx * r + fx * f, y, front[1] + rz * r + fz * f];
    const [mx, , mz] = at(0, -4.2, 0);
    // a red tower that stands above the front, tapering to a pointed cap
    painted(mesh, red, () => {
      mesh.loft(rect(mx, mz, 8.4, 8.4, rx, rz), h - 1, rect(mx, mz, 6.4, 6.4, rx, rz), h + 8, M.STONE, stone);
      mesh.loft(rect(mx, mz, 7.2, 7.2, rx, rz), h + 8, rect(mx, mz, 0.5, 0.5, rx, rz), h + 14, M.LEAD, stone);
    });
    // a lit red band along the front, under the roofline
    painted(mesh, red, () => mesh.box(front[0] + fx * 0.15, front[1] + fz * 0.15, 21, 0.4, h - 3.2, h - 1.4, M.STONE, stone, rx, rz));
    // the four sails on the face of the tower, lit along their ribs
    const hub = at(0, 0.3, h + 4.4);
    tube(mesh, at(0, -2, h + 4.4), hub, 0.5, 0.5, 8, M.STEEL, info);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + k * Math.PI / 2, d = [Math.cos(a), Math.sin(a)];
      const tip = at(d[0] * 7.6, 0.3, h + 4.4 + d[1] * 7.6);
      painted(mesh, red, () => tube(mesh, hub, tip, 0.3, 0.2, 5, M.STEEL, info));
      for (const s of [-1.2, 1.2]) {                                        // the lit ribs on each side of the arm
        const from = at(d[0] * 1.9 - d[1] * s, 0.5, h + 4.4 + d[1] * 1.9 + d[0] * s);
        const to = at(d[0] * 7.6 - d[1] * s, 0.5, h + 4.4 + d[1] * 7.6 + d[0] * s);
        painted(mesh, [250, 226, 150], () => tube(mesh, from, to, 0.08, 0.08, 4, M.STEEL, info));
      }
    }
  },

  25(mesh, b, info) {           // a Balinese temple ground: its wall follows the slope, edge by edge
    const stone = [214, 208, 190], brick = b.wallColour || [190, 112, 84];
    const height = (x, z) => (b.ground ? b.ground(x, z) : 0);
    const gap = Math.abs(signedArea(b.ring)) < 400 ? 3.1 : 4.4;               // half the gate's width
    b.ring.forEach((a, i) => {
      const c = b.ring[(i + 1) % b.ring.length];
      const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (l < 0.3) return;
      const ux = (c[0] - a[0]) / l, uz = (c[1] - a[1]) / l, pieces = Math.ceil(l / 2.4), long = l / pieces;
      for (let k = 0; k <= pieces; k++) {
        const at = (k + 0.5) * long, x = a[0] + ux * at, z = a[1] + uz * at;
        if (k < pieces && !(i === 0 && Math.abs(at - l / 2) < gap)) {       // the gate has its own opening
          mesh.base = height(x, z);
          painted(mesh, brick, () => mesh.box(x, z, long + 0.05, 0.45, -1.4, 1.85, M.STONE, info, ux, uz));
          painted(mesh, stone, () => mesh.box(x, z, long + 0.05, 0.66, 1.85, 2.1, M.STONE, info, ux, uz));
        }
        const px = a[0] + ux * k * long, pz = a[1] + uz * k * long;
        if (k % 2 === 0 && !(i === 0 && Math.abs(k * long - l / 2) < gap)) {   // pillars with their caps
          mesh.base = height(px, pz);
          painted(mesh, stone, () => {
            mesh.box(px, pz, 0.7, 0.7, -1.4, 2.35, M.STONE, info, ux, uz);
            mesh.lathe(px, pz, [[0.55, 2.35], [0.3, 2.6], [0.4, 2.75], [0.03, 3.1]], 4, M.STONE, info);
          });
        }
      }
    });
  },
  26(mesh, b, info) {           // meru: a stepped plinth, a shrine, and black palm-fibre roofs
    const [cx, cz] = b.c, { ux, uz, len } = b.box, side = len;
    const stone = [214, 208, 190], brick = b.wallColour || [190, 112, 84], wood = [120, 78, 44], fibre = [46, 40, 36];
    const tiers = Math.max(1, Math.round((b.h - 3.4) / 1.3));
    const block = (long, y0, y1, colour, mat = M.STONE) =>
      painted(mesh, colour, () => mesh.box(cx, cz, long, long, y0, y1, mat, info, ux, uz));
    block(side, b.low - b.base - 0.4, 0.55, stone);
    block(side * 0.82, 0.55, 1.05, brick);
    block(side * 0.9, 1.05, 1.25, stone);
    block(side * 0.56, 1.25, 2.2, brick);
    painted(mesh, [210, 170, 70], () => mesh.box(cx, cz, side * 0.2, side * 0.6, 1.4, 2.05, M.STONE, info, ux, uz));   // carved doors
    let y = 2.2;
    for (let i = 0; i < tiers; i++) {
      const wide = side * (1.12 - 0.62 * (tiers > 1 ? i / (tiers - 1) : 0.3));
      block(wide * 0.34, y, y + 0.55, wood);
      painted(mesh, [222, 186, 80], () => mesh.box(cx, cz, wide * 0.98, wide * 0.98, y + 0.5, y + 0.58, M.LEAD, info, ux, uz));
      painted(mesh, fibre, () => mesh.loft(rect(cx, cz, wide, wide, ux, uz), y + 0.58,
                                           rect(cx, cz, wide * 0.36, wide * 0.36, ux, uz), y + 1.3, M.LEAD, info));
      y += 1.3;
    }
    painted(mesh, stone, () => mesh.lathe(cx, cz, [[0.22, y], [0.12, y + 0.25], [0.2, y + 0.4], [0.02, y + 0.85]], 6, M.STONE, info));
  },
  27(mesh, b, info) {           // candi bentar: the split gate, its two halves mirrored
    const [cx, cz] = b.c, { ux, uz, len } = b.box, s = len < 7 ? 0.7 : 1;       // a smaller gate at a shrine
    const stone = [214, 208, 190], brick = b.wallColour || [190, 112, 84];
    const block = (u, w, long, wide, y0, y1, colour) => painted(mesh, colour, () =>
      mesh.box(cx + (ux * u - uz * w) * s, cz + (uz * u + ux * w) * s, long * s, wide * s, y0 * s, y1 * s, M.STONE, info, ux, uz));
    // [from, to, how far it reaches from the opening, how deep]; the thin ones are the cornices
    const steps = [[-1.2, 0.4, 3.1, 2.2], [0.4, 1.5, 2.8, 1.8], [1.5, 1.8, 3.1, 2.15], [1.8, 3.1, 2.25, 1.55],
                   [3.1, 3.4, 2.55, 1.85], [3.4, 4.45, 1.7, 1.3], [4.45, 4.7, 2, 1.55], [4.7, 5.55, 1.15, 1.05],
                   [5.55, 5.75, 1.4, 1.25], [5.75, 6.45, 0.75, 0.8], [6.45, 6.65, 0.9, 0.9]];
    for (const hand of [-1, 1]) {
      steps.forEach(([y0, y1, reach, deep]) => {
        block(hand * (1.1 + reach / 2), 0, reach, deep, y0, y1, y1 - y0 < 0.35 ? stone : brick);
        if (y1 - y0 < 0.35) block(hand * (1.1 + reach - 0.15), 0, 0.3, deep * 0.8, y1, y1 + 0.4, stone);   // upswept ends
      });
      block(hand * 1.35, 0, 0.4, 0.5, 6.65, 7.4, stone);
      for (const w of [-2, 2]) {                                                 // parasols at the threshold
        const u = hand * 2.2, x = cx + (ux * u - uz * w) * s, z = cz + (uz * u + ux * w) * s;
        painted(mesh, [120, 80, 44], () => tube(mesh, [x, 0, z], [x, 2.7 * s, z], 0.05, 0.04, 5, M.LEAD, info));
        painted(mesh, w < 0 ? [236, 200, 50] : [240, 238, 226],
                () => mesh.lathe(x, z, [[0.85 * s, 2.35 * s], [0.8 * s, 2.45 * s], [0.06, 2.95 * s]], 10, M.LEAD, info));
      }
    }
  },

  28(mesh, b, info) {           // London Eye: a wheel hung from an A-frame on the land side, 32 capsules
    const { box } = b;
    const { ux, uz } = box;
    let wx = uz, wz = -ux;                      // across the wheel; the A-frame leans back, away from the river (east)
    if (wx < 0) { wx = -wx; wz = -wz; }
    const HUB = 69.9, RIM = [56, 62], POD = 65.4, SEG = 48, SPOKES = 32;     // as surveyed: axle height, rim, capsule radius
    const at = (u, y, w) => [box.cx + ux * u + wx * w, y, box.cz + uz * u + wz * w];
    const on = (radius, turn, w) => at(radius * Math.sin(turn), HUB + radius * Math.cos(turn), w);
    const tau = Math.PI * 2, steel = (colour, ...bar) => painted(mesh, colour, () => tube(mesh, ...bar, M.STEEL, info));
    const white = [238, 240, 243], pale = [224, 226, 228], glass = [128, 166, 196], frame = [230, 228, 224];

    // the rim: a truss of four chords with its lacing, 8.4 m across
    for (const w of [-4.2, 4.2]) {
      for (const [radius, r] of [[RIM[1], 0.48], [RIM[0], 0.36]]) {
        for (let i = 0; i < SEG; i++) steel(white, on(radius, i / SEG * tau, w), on(radius, (i + 1) / SEG * tau, w), r, r, 5);
      }
      for (let i = 0; i < SEG; i += 2) {              // between the chords, in a zig-zag
        const a = i / SEG * tau, c = (i + 1) / SEG * tau;
        steel(pale, on(RIM[0], a, w), on(RIM[1], c, w), 0.16, 0.16, 3);
        steel(pale, on(RIM[1], c, w), on(RIM[0], c + tau / SEG, w), 0.16, 0.16, 3);
      }
    }
    for (let i = 0; i < SEG; i += 2) {                // across the rim
      for (const radius of RIM) steel(pale, on(radius, i / SEG * tau, -4.2), on(radius, i / SEG * tau, 4.2), 0.14, 0.14, 3);
    }

    // the hub, and the cable spokes from each end of it to the inside of the rim
    steel(white, at(0, HUB, -5.2), at(0, HUB, 6.4), 2.7, 2.7, 12);
    for (const w of [-4.2, 4.2]) steel(white, at(0, HUB, w * 0.82), at(0, HUB, w * 1.02), 4.2, 4.2, 12);
    for (const side of [-1, 1]) {
      for (let i = 0; i < SPOKES; i++) {
        const turn = (i + (side > 0 ? 0.5 : 0)) / SPOKES * tau;
        steel(pale, on(3.6, turn, side * 3.6), on(RIM[0], turn + side * 0.03, side * 4.2), 0.1, 0.1, 3);
      }
    }

    // the capsules sit outside the rim, 8 m long across the wheel, 4 m through
    const profile = [[-4, 0.02], [-3.5, 1.0], [-2.6, 1.6], [-1.2, 1.94], [1.2, 1.94], [2.6, 1.6], [3.5, 1.0], [4, 0.02]];
    for (let k = 0; k < 32; k++) {
      const turn = (k + 0.5) / 32 * tau, s = Math.sin(turn), c = Math.cos(turn);
      const centre = on(POD, turn, 0);
      const radial = [ux * s, c, uz * s], tangent = [ux * c, -s, uz * c], across = [wx, 0, wz];
      const ring = (t, r, a) => {
        const k1 = Math.cos(a) * r, k2 = Math.sin(a) * r;
        return [0, 1, 2].map(n => centre[n] + across[n] * t + radial[n] * k1 + tangent[n] * k2);
      };
      mesh.tint = glass;
      for (let j = 0; j < profile.length - 1; j++) {
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * tau, a2 = (i + 1) / 8 * tau, m = (a + a2) / 2;
          const [t0, r0] = profile[j], [t1, r1] = profile[j + 1];
          mesh.face([ring(t0, r0, a), ring(t0, r0, a2), ring(t1, r1, a2), ring(t1, r1, a)], M.STEEL, info,
                    [0, 1, 2].map(n => radial[n] * Math.cos(m) + tangent[n] * Math.sin(m)));
        }
      }
      mesh.tint = null;
      steel(pale, on(RIM[1], turn, -2.2), on(POD - 1.6, turn, -2.2), 0.2, 0.2, 4);    // the arms that hold it
      steel(pale, on(RIM[1], turn, 2.2), on(POD - 1.6, turn, 2.2), 0.2, 0.2, 4);
    }

    // the A-frame: two legs from the axle's rear bearing down to feet 25 m behind the wheel, braced between
    const apex = [at(-0.5, HUB, 4.8), at(0.5, HUB, 4.8)];
    for (const [side, top] of [[-1, apex[0]], [1, apex[1]]]) {
      const foot = at(side * 12.6, 0, 36.4);
      steel(frame, top, foot, 1.35, 1.85, 8);
      painted(mesh, [150, 152, 156], () => mesh.box(foot[0], foot[2], 6, 5, 0, 1.4, M.STEEL, info, ux, uz));
    }
    const leg = (side, t) => at(side * (0.5 + 12.1 * t), HUB * (1 - t), 4.8 + 31.6 * t);
    for (const t of [0.35, 0.65]) steel(frame, leg(-1, t), leg(1, t), 0.5, 0.5, 6);
    steel(frame, apex[0], apex[1], 1.2, 1.2, 8);
  },
};

Object.assign(LANDMARKS, KOREA_LANDMARKS);          // Seoul's and Busan's monuments: web/js/korea.js

// ---------------------------------------------------------------------------------- buildings

const JAPAN = 'tokyo', BALI = 'denpasar';
const KOREA = new Set(['seoul', 'busan']);

const roofMaterial = (city, style) => city === BALI ? M.TILE
  : city === JAPAN ? (style === STYLE.religious ? M.TEMPLE_ROOF : M.ZINC)
  : city === 'paris' && style !== STYLE.religious ? M.ZINC : M.LEAD;       // no dormers on a cathedral

/// Walls of a place of worship: pointed windows, red timber or bare stone.
const sacredWall = city => city === JAPAN ? M.VERMILION : city === BALI ? M.STONE : M.GOTHIC;

/// A pitched roof running round courtyards: slopes up from the street and courtyard walls, to a
/// flat ridge.
function ringRoof(mesh, rings, y, rise, mat, info) {
  for (const depth of [5, 3.5, 2.2, 1.2]) {
    const tops = rings.map(r => inset(r, depth));
    if (!tops.every(Boolean)) continue;
    rings.forEach((r, i) => mesh.loft(r, y, tops[i], y + rise, mat, info));
    const tint = mesh.tint;
    mesh.tint = null;
    mesh.lid(tops, y + rise, M.FLAT, info);
    mesh.tint = tint;
    return;
  }
  mesh.lid(rings, y + rise, M.FLAT, info);
}

importScripts('lct.js');              // the crown of Busan's Landmark Tower (landmark code 69)

/// Walls up to the eaves and the roof the map describes. Holes stay open courtyards.
function shaped(mesh, b, city, info, y0, wall) {
  const { rings, ring, h, roof, style } = b;
  const eave = Math.max(y0 + 0.5, h - b.roofH);
  const rise = h - eave;
  const paint = () => { mesh.tint = b.roofColour; };
  for (const r of rings) mesh.walls(r, y0, eave, wall, info);
  paint();
  const mat = roof === ROOF.PYRAMIDAL && rise > 150 ? M.GLASS : roofMaterial(city, style);   // a glass spire
  if (rings.length > 1 && rise >= 0.3 && (roof === ROOF.GABLED || roof === ROOF.HIPPED)) {
    ringRoof(mesh, rings, eave, rise, mat, info);
  } else if (rings.length > 1 || roof === ROOF.FLAT || roof === ROOF.AUTO || rise < 0.3) {
    if (roof === ROOF.MANSARD) mansard(mesh, rings, eave, info, Math.max(2, rise));
    else mesh.lid(rings, h, M.FLAT, info);
  } else if (roof === ROOF.GABLED) gabled(mesh, ring, eave, rise, mat, wall, info);
  else if (roof === ROOF.HIPPED) pitched(mesh, ring, eave, 1, rise, 0.1, mat, info);
  else if (roof === ROOF.PYRAMIDAL) pyramid(mesh, ring, eave, rise, mat, info);
  else if (roof === ROOF.DOME) domed(mesh, ring, eave, rise, M.LEAD, info, DOME);
  else if (roof === ROOF.ONION) domed(mesh, ring, eave, rise, M.LEAD, info, ONION);
  else if (roof === ROOF.SKILLION) skillion(mesh, ring, eave, rise, mat, wall, info);
  else if (roof === ROOF.ROUND) vault(mesh, ring, eave, rise, mat, info);
  else if (roof === ROOF.MANSARD) mansard(mesh, rings, eave, info, rise);
  mesh.tint = null;
}

function building(mesh, b, city, island) {
  const { ring, h, style, seed } = b;
  const info = { seed, style, flags: 0 };
  const rnd = random(seed * 131 + (b.key !== undefined ? b.key & 0xffff : Math.round(b.c[0] * 7 + b.c[1] * 13)));       // the same house, whichever ground it is on (country.js)
  mesh.tint = b.wallColour;
  if (b.landmark && LANDMARKS[b.landmark] && b.box) {
    mesh.tint = null;
    LANDMARKS[b.landmark](mesh, b, info);
    if (!ADDED.has(b.landmark)) return;
    mesh.tint = b.wallColour;                    // the others add to the building, which is drawn as usual
  }
  const box = b.box;
  const size = Math.abs(signedArea(ring));
  if (!box) { mesh.prism(ring, b.minH, h, M.WALL, M.FLAT, info); return; }

  if (b.flags & F.PART) {                               // a piece of a building, as surveyed
    info.flags = 0;
    const glassy = !b.wallMaterial && (style === STYLE.modernGlass || h > 90);
    const wall = WALL_MATERIAL[b.wallMaterial] ?? (style === STYLE.religious ? sacredWall(city) : glassy ? M.GLASS : M.WALL);
    shaped(mesh, b, city, info, b.minH, wall);
    return;
  }

  if (style === STYLE.religious) {
    if (city === JAPAN) { temple(mesh, ring, h, info); return; }
    if (city === BALI) {
      if (size < 60) { meru(mesh, b.c, Math.min(2.4, h * 0.4), info, rnd); return; }
      mesh.walls(ring, 0, h * 0.55, M.STONE, info);
      pitched(mesh, ring, h * 0.55, 0.95, 3.5, 0.9, M.THATCH, info);
      return;
    }
    if (b.rings.length === 1) {
      mesh.walls(ring, 0, h, M.GOTHIC, info);
      const ridge = pitched(mesh, ring, h, 1.1, 7, 0.4, M.LEAD, info);
      if (h > 14 && size > 250) {
        const x = box.cx - box.ux * box.len * 0.4, z = box.cz - box.uz * box.len * 0.4;
        mesh.box(x, z, 6, 6, 0, ridge + 6, M.STONE, info, box.ux, box.uz);
        mesh.loft(rect(x, z, 6.6, 6.6, box.ux, box.uz), ridge + 6,
                  rect(x, z, 0.3, 0.3, box.ux, box.uz), ridge + 18, M.LEAD, info);
      }
      return;
    }
  }

  if (b.roof !== ROOF.AUTO && b.roof !== ROOF.FLAT) {       // the map says what the roof looks like
    info.flags = h < 40 && style !== STYLE.government ? 1 : 0;
    if (style === STYLE.religious) info.flags = 0;
    shaped(mesh, b, city, info, 0, style === STYLE.religious ? sacredWall(city) : M.WALL);
    return;
  }

  if (b.grand && island) { (b.grand === 'hall' ? hall : hotel)(mesh, b, info, rnd, island.front); return; }       // hotels.js

  if (b.rings.length > 1) {                                  // a block around its courtyards
    info.flags = h < 60 && style !== STYLE.government ? 1 : 0;
    const eave = style === STYLE.haussmannien && h >= 9 ? h - 2.6 : h;
    for (const r of b.rings) mesh.walls(r, 0, eave, style === STYLE.religious ? sacredWall(city) : M.WALL, info);
    mesh.tint = b.roofColour;
    if (eave < h) mansard(mesh, b.rings, eave, info);
    else if (city === JAPAN || city === 'newyork' || style === STYLE.modernConcrete) mesh.lid(b.rings, h, M.FLAT, info);
    else mesh.lid(b.rings, h, M.ZINC, info);
    return;
  }

  const tropical = style === STYLE.balinese || style === STYLE.javanese ||
    (style === STYLE.colonial && city === BALI);
  if (tropical && island) {
    baliHouse(mesh, island.props, b, info, rnd, island.front, island.paved);
    return;
  }
  if (tropical) {
    const eave = Math.max(2.4, h * 0.68);
    info.flags = 1;
    mesh.walls(ring, 0, eave, M.WALL, info);
    const thatched = size < 45 && rnd() < 0.5;
    mesh.tint = b.roofColour;
    pitched(mesh, ring, eave, 0.78, 3.6, 0.75, thatched ? M.THATCH : M.TILE, info);
    return;
  }

  if (style === STYLE.colonial && city === JAPAN) {
    const eave = Math.max(2.6, h * 0.72);
    info.flags = 1;
    mesh.walls(ring, 0, eave, M.WALL, info);
    mesh.tint = b.roofColour;
    pitched(mesh, ring, eave, 0.55, 3.0, 0.7, M.TEMPLE_ROOF, info);
    return;
  }

  if (style === STYLE.colonial || style === STYLE.medieval || style === STYLE.bordelaisClassical ||
      style === STYLE.romanOchre || style === STYLE.laStucco) {
    const eave = Math.max(2.8, h - 2);
    mesh.walls(ring, 0, eave, M.WALL, info);
    mesh.tint = b.roofColour;
    pitched(mesh, ring, eave, 0.62, 3.6, 0.3, M.TILE, info);
    return;
  }

  if (style === STYLE.haussmannien && h >= 9) {
    const eave = h - 2.6;
    info.flags = 1;
    mesh.walls(ring, 0, eave, M.WALL, info);
    mesh.tint = b.roofColour;
    const sloped = mansard(mesh, [ring], eave, info);
    mesh.tint = null;
    parapet(mesh, ring, eave - 0.05, 0.35, info, !sloped);   // the slope hides the inside of it
    const count = Math.min(4, Math.floor(box.len / 7));
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count * box.len * 0.8 - box.len * 0.4;
      const x = box.cx + box.ux * u, z = box.cz + box.uz * u;
      if (inRing(x, z, ring)) {
        mesh.box(x, z, 0.7, Math.min(3, box.wid * 0.35), eave + 1.5, h + 1.6 + rnd() * 0.6,
                 M.STONE, info, box.ux, box.uz, M.TILE);
      }
    }
    return;
  }

  if (style === STYLE.londonBrick && h < 18 && size < 450) {
    const eave = Math.max(3, h - 1.6);
    info.flags = 1;
    mesh.walls(ring, 0, eave, M.WALL, info);
    mesh.tint = b.roofColour;
    pitched(mesh, ring, eave, 0.5, 4.5, 0.2, M.ZINC, info);
    mesh.tint = b.wallColour;
    for (let i = 0; i < 2; i++) {
      const p = pointInside(ring, box, rnd, 1.5);
      if (p) mesh.box(p[0], p[1], 1.5, 0.6, eave, eave + 3.2, M.WALL, info, box.ux, box.uz, M.TILE);
    }
    return;
  }

  // Everything left has a flat roof.
  const glassTower = style === STYLE.modernGlass || (h > 100 && style !== STYLE.haussmannien);
  const wall = glassTower ? M.GLASS : M.WALL;
  info.flags = h < 60 && style !== STYLE.government ? 1 : 0;

  if (style === STYLE.nycBrick && h >= 70 && !glassTower || (city === 'newyork' && h >= 120)) {
    const c = b.c;                                   // stepped Art Deco setbacks
    mesh.walls(ring, 0, h * 0.42, wall, info);
    mesh.cap(ring, h * 0.42, M.FLAT, info);
    const middle = scaled(ring, c, 0.8), crown = scaled(ring, c, 0.56);
    mesh.walls(middle, h * 0.42, h * 0.78, wall, info);
    mesh.cap(middle, h * 0.78, M.FLAT, info);
    mesh.walls(crown, h * 0.78, h, wall, info);
    mesh.cap(crown, h, M.FLAT, info);
    if (h > 150 && rnd() < 0.5) mesh.spire(c[0], c[1], 1.4, h, h + 18 + rnd() * 30, M.STEEL, info);
    return;
  }

  mesh.walls(ring, 0, h, wall, info);
  mesh.tint = b.roofColour;
  mesh.cap(ring, h, M.FLAT, info);
  mesh.tint = null;
  if (size > 60) parapet(mesh, ring, h, glassTower ? 2.2 : 0.8, info);

  if (size > 150 && box.wid > 7) {
    equipment(mesh, ring, box, h, rnd, info, Math.min(4, 1 + Math.floor(size / 500)));
  }
  if (h >= 100) {
    const crown = inset(ring, 4);
    if (crown) { mesh.walls(crown, h, h + 5, M.STEEL, info); mesh.cap(crown, h + 5, M.EQUIPMENT, info); }
    for (let i = 0; i < ring.length; i += Math.max(1, Math.floor(ring.length / 3))) {
      mesh.box(ring[i][0], ring[i][1], 1.3, 1.3, h + 2.2, h + 3.6, M.BEACON, info);
    }
    if (h > 150 && rnd() < 0.5) mesh.spire(b.c[0], b.c[1], 1.3, h + 5, h + 24 + rnd() * 20, M.STEEL, info);
  }
  if (style === STYLE.nycBrick && h > 16 && h < 70 && size > 180 && rnd() < 0.45) {
    const p = pointInside(ring, box, rnd, 4);
    if (p) waterTower(mesh, p, h, info);
  }
  if ((city === JAPAN || KOREA.has(city)) && h > 11 && h < 55 && style !== STYLE.government && rnd() < (KOREA.has(city) ? 0.4 : 0.3)) shopSign(mesh, ring, h, info, rnd);
}

/// The vertical shop sign that runs up one corner of a Tokyo block.
function shopSign(mesh, ring, h, info, rnd) {
  let longest = 0, length = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], c = ring[(i + 1) % ring.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (l > length) { length = l; longest = i; }
  }
  if (length <= 5) return;
  const a = ring[longest], c = ring[(longest + 1) % ring.length];
  const dx = (c[0] - a[0]) / length, dz = (c[1] - a[1]) / length;
  const x = a[0] + dx * 1.4 + dz * 0.45, z = a[1] + dz * 1.4 - dx * 0.45;
  const sx = dz * 0.45, sz = -dx * 0.45, top = Math.min(h - 0.8, 4 + rnd() * 30);
  for (const side of [1, -1]) {
    const ox = dx * 0.12 * side, oz = dz * 0.12 * side;
    mesh.face([[x - sx + ox, 3.6, z - sz + oz], [x + sx + ox, 3.6, z + sz + oz],
               [x + sx + ox, top, z + sz + oz], [x - sx + ox, top, z - sz + oz]],
              M.SIGN, info, [dx * side, 0, dz * side],
              [[-0.45, 0], [0.45, 0], [0.45, top - 3.6], [-0.45, top - 3.6]]);
  }
}

/// Giant screens on the fronts that face a famous crossroads.
function screens(mesh, b, focus, rnd) {
  const { ring, h } = b;
  let best = null, score = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], c = ring[(i + 1) % ring.length];
    const dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz);
    if (l < 9) continue;
    const to = [focus[0] - (a[0] + c[0]) / 2, focus[1] - (a[1] + c[1]) / 2];
    const facing = (dz * to[0] - dx * to[1]) / (l * (Math.hypot(...to) || 1));
    if (facing > 0.35 && facing * Math.min(l, 30) > score) { score = facing * Math.min(l, 30); best = [a, dx / l, dz / l, l]; }
  }
  if (!best) return;
  const [a, ux, uz, l] = best;
  const wide = Math.min(l * 0.8, 16), tall = Math.min(wide * (0.5 + rnd() * 0.5), h * 0.45);
  const u = (l - wide) / 2, y = 5.5 + rnd() * Math.max(0, h - tall - 8);
  const at = (s, high) => [a[0] + ux * s + uz * 0.35, high, a[1] + uz * s - ux * 0.35];
  mesh.tint = null;
  mesh.face([at(u + wide, y), at(u, y), at(u, y + tall), at(u + wide, y + tall)], M.SCREEN,
            { seed: b.seed, style: 0, flags: 0 }, [uz, 0, -ux], [[wide / 2, -tall / 2], [-wide / 2, -tall / 2], [-wide / 2, tall / 2], [wide / 2, tall / 2]]);
}

// ---------------------------------------------------------------------------------- ground

// Kinds understood by the ground shader, in painting order.
const G = {
  SIDEWALK: 0, PARK: 1, FOREST: 2, SCRUB: 3, MEADOW: 4, FARM: 5, ORCHARD: 6, ALLOTMENT: 7,
  WATER: 8, BEACH: 9, FOOTWAY: 10, SERVICE: 11, STREET: 12, TERTIARY: 13, SECONDARY: 14,
  PRIMARY: 15, TRUNK: 16, MOTORWAY: 17, PEDESTRIAN: 18, LAND: 19, CROSSING: 20, PIER: 21,
  YARD: 22, GRAVEL: 23,          // the ground of a car park (parkyard.js): asphalt, packed earth and stones
};
const GREEN_KIND = [G.PARK, G.FOREST, G.SCRUB, G.MEADOW, G.FARM, G.ORCHARD, G.ALLOTMENT, G.WATER, G.BEACH, G.PIER, G.PEDESTRIAN, G.PEDESTRIAN];      // the last two: the top of a breakwater, and a square laid with slabs
const GREEN_ORDER = [G.BEACH, G.FARM, G.MEADOW, G.PARK, G.FOREST, G.SCRUB, G.ORCHARD, G.ALLOTMENT, G.WATER, G.PEDESTRIAN, G.PIER];
const ROAD_KIND = [G.FOOTWAY, G.SERVICE, G.STREET, G.TERTIARY, G.SECONDARY, G.PRIMARY, G.TRUNK, G.MOTORWAY, G.PEDESTRIAN, G.PIER];

/// How far a flat layer may sit off the ground it follows, in metres. The layers float 12 cm above it.
const FOLLOW = 0.02;

class Flat {
  constructor(ground, terrain) {
    this.data = []; this.index = []; this.n = 0; this.ground = ground; this.terrain = terrain;
    this.marks = [];                                  // where each piece starts, to cut the mesh into parts of 16-bit indices
  }

  /// A piece (a strip, a polygon, a crossing) starts here; its triangles use only its own vertices.
  begin() { this.marks.push([this.n, this.index.length]); }

  /// Whether the ground under the triangle stays within FOLLOW of its plane. The ground is a grid of
  /// bilinear cells, so the corner of every cell the triangle touches is enough to tell.
  flatUnder(a, b, c) {
    const { nx, nz, x0, z0, step, heights, fine } = this.terrain;
    if (fine && [a, b, c].some(([x, z]) => fine.of[Math.floor((z - z0) / fine.patch) * fine.wide + Math.floor((x - x0) / fine.patch)])) return false;
    const ha = this.ground(a[0], a[1]), hb = this.ground(b[0], b[1]), hc = this.ground(c[0], c[1]);
    const dx1 = b[0] - a[0], dz1 = b[1] - a[1], dx2 = c[0] - a[0], dz2 = c[1] - a[1];
    const det = dx1 * dz2 - dx2 * dz1;
    if (Math.abs(det) < 1e-6) return false;
    const gx = ((hb - ha) * dz2 - (hc - ha) * dz1) / det, gz = ((hc - ha) * dx1 - (hb - ha) * dx2) / det;
    const edge = (lo, hi, from, count) => [Math.max(0, Math.min(count - 1, Math.floor((lo - from) / step))),
                                           Math.max(0, Math.min(count - 1, Math.floor((hi - from) / step) + 1))];
    const [i0, i1] = edge(Math.min(a[0], b[0], c[0]), Math.max(a[0], b[0], c[0]), x0, nx);
    const [j0, j1] = edge(Math.min(a[1], b[1], c[1]), Math.max(a[1], b[1], c[1]), z0, nz);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = x0 + i * step, z = z0 + j * step;
        if (Math.abs(heights[j * nx + i] - (ha + gx * (x - a[0]) + gz * (z - a[1]))) > FOLLOW) return false;
      }
    }
    return true;
  }

  /// Cuts a triangle of a field along the squares of the relief and their diagonals (reliefGrid), so that it lies on them exactly. The fields
  /// of Canggu, halved until they were short, came to 386 000 triangles that still left it by some centimetres; this way they are 112 000.
  alongGrid(a, b, c, push) {
    const { x0, z0, step } = this.terrain, near = v => Math.round(v * 1000) / 1000;
    const keep = (shape, side) => {
      const out = [];
      for (let i = 0; i < shape.length; i++) {
        const p = shape[i], q = shape[(i + 1) % shape.length], here = side(p), next = side(q);
        if (here >= 0) out.push(p);
        if (here > 0 && next < 0 || here < 0 && next > 0) { const t = here / (here - next); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
      }
      return out;
    };
    const span = (shape, k) => { let lo = Infinity, hi = -Infinity; for (const p of shape) { lo = Math.min(lo, p[k]); hi = Math.max(hi, p[k]); } return [Math.floor(lo + 1e-6), Math.ceil(hi - 1e-6)]; };
    const whole = [a, b, c].map(p => [(p[0] - x0) / step, (p[1] - z0) / step]), [j0, j1] = span(whole, 1);
    for (let j = j0; j < j1; j++) {
      const row = keep(keep(whole, p => p[1] - j), p => j + 1 - p[1]); if (row.length < 3) continue;
      const [i0, i1] = span(row, 0);
      for (let i = i0; i < i1; i++) {
        const square = keep(keep(row, p => p[0] - i), p => i + 1 - p[0]); if (square.length < 3) continue;
        for (const way of [1, -1]) {
          const piece = keep(square, p => (p[0] - i - p[1] + j) * way).map(p => [near(p[0] * step + x0), near(p[1] * step + z0)]);
          for (let k = 2; k < piece.length; k++) {
            const [p, q, r] = [piece[0], piece[k - 1], piece[k]];
            if (Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) > 0.02) { push(p); push(q); push(r); }
          }
        }
      }
    }
  }

  /// Where along a to b (0 to 1) a strip of this half-width has to bend to follow the ground: a
  /// piece is cut only where its edges would otherwise leave the ground by more than FOLLOW, and
  /// never shorter than 7 m.
  bends(a, b, half) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]), spacing = 1.5, least = Math.ceil(7 / spacing);
    if (length < 7) return [];
    const n = Math.ceil(length / spacing), nx = -(b[1] - a[1]) / length * half, nz = (b[0] - a[0]) / length * half;
    const edges = [-1, 1].map(side => Array.from({ length: n + 1 }, (_, k) =>
      this.ground(a[0] + (b[0] - a[0]) * k / n + nx * side, a[1] + (b[1] - a[1]) * k / n + nz * side)));
    const out = [];
    const cut = (i, j) => {
      if (j - i < 2 * least) return;
      let worst = 0, at = -1;
      for (const h of edges) {
        for (let k = i + least; k <= j - least; k++) {
          const off = Math.abs(h[k] - (h[i] + (h[j] - h[i]) * (k - i) / (j - i)));
          if (off > worst) { worst = off; at = k; }
        }
      }
      if (worst <= FOLLOW) return;
      cut(i, at); out.push(at / n); cut(at, j);
    };
    cut(0, n);
    return out;
  }

  vertex(x, z, u, v, kind) {
    this.data.push(x, (this.ground ? this.ground(x, z) : 0) + (this.over || 0), z, u, v, kind);          // `over`: laid over the others, whatever way each was cut up to follow the land
    return this.n++;
  }

  /// A strip along the line. Over relief, long stretches are cut up so that they follow it.
  ribbon(points, width, kind) {
    this.begin();
    let line = points;
    if (this.ground) {
      line = [points[0]];
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        for (const t of this.bends(a, b, width / 2)) line.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        line.push(b);
      }
    }
    const half = width / 2;
    let run = 0, first = this.n, placed = 0;
    for (let i = 0; i < line.length; i++) {
      const p = line[i], a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
      let n1x = -(p[1] - a[1]), n1z = p[0] - a[0], n2x = -(b[1] - p[1]), n2z = b[0] - p[0];
      const l1 = Math.hypot(n1x, n1z), l2 = Math.hypot(n2x, n2z);
      if (l1 < 1e-3 && l2 < 1e-3) continue;
      if (l1 >= 1e-3) { n1x /= l1; n1z /= l1; } else { n1x = n2x / l2; n1z = n2z / l2; }
      if (l2 >= 1e-3) { n2x /= l2; n2z /= l2; } else { n2x = n1x; n2z = n1z; }
      const k = Math.max(0.5, 1 + n1x * n2x + n1z * n2z);
      const ox = (n1x + n2x) * half / k, oz = (n1z + n2z) * half / k;
      if (i > 0) run += Math.hypot(p[0] - a[0], p[1] - a[1]);
      this.vertex(p[0] + ox, p[1] + oz, half, run, kind);
      this.vertex(p[0] - ox, p[1] - oz, -half, run, kind);
      placed++;
    }
    for (let i = 0; i < placed - 1; i++) {
      const o = first + i * 2;
      this.index.push(o, o + 1, o + 3, o, o + 3, o + 2);
    }
  }

  polygon(ring, kind) {
    this.begin();
    const triangles = triangulate(ring);
    if (!this.ground) {
      const first = this.n;
      for (const p of ring) this.vertex(p[0], p[1], p[0], p[1], kind);
      for (const t of triangles) this.index.push(first + t);
      return;
    }
    const shared = new Map();                         // a corner met again is the same vertex
    const corner = p => {
      const key = p[0] + ':' + p[1];
      if (!shared.has(key)) shared.set(key, this.vertex(p[0], p[1], p[0], p[1], kind));
      return shared.get(key);
    };
    const split = (a, b, c) => {                      // halve the longest side until it is short or the ground under it is flat
      const d = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
      const ab = d(a, b), bc = d(b, c), ca = d(c, a), most = Math.max(ab, bc, ca);
      if (most > 100 && !this.flatUnder(a, b, c)) {
        if (most === ab) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; split(a, m, c); split(m, b, c); }
        else if (most === bc) { const m = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2]; split(a, b, m); split(a, m, c); }
        else { const m = [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2]; split(a, b, m); split(m, b, c); }
        return;
      }
      for (const p of [a, b, c]) this.index.push(corner(p));
    };
    const over = kind >= G.PARK && kind <= G.ALLOTMENT && !this.terrain.fine;
    for (let i = 0; i < triangles.length; i += 3) (over ? (a, b, c) => this.alongGrid(a, b, c, p => this.index.push(corner(p))) : split)(ring[triangles[i]], ring[triangles[i + 1]], ring[triangles[i + 2]]);
  }

  /// A painted crossing: bars of 62 cm every 1.20 m across a road, u across it and v along. Each bar is a shape of its own, for the ground's
  /// shader must leave out nothing it is given (renderer.js, GROUND_FS).
  crossing(centre, dx, dz, width, length) {
    this.begin();
    const at = (s, t) => this.vertex(centre[0] + dx * s - dz * t, centre[1] + dz * s + dx * t, t, s, G.CROSSING);
    const h = width / 2, l = length / 2;
    for (let k = Math.floor(-h / 1.2); k * 1.2 < h; k++) {
      const from = Math.max(-h, k * 1.2), to = Math.min(h, k * 1.2 + 0.624); if (to - from < 0.1) continue;
      const a = at(-l, from), b = at(-l, to), c = at(l, to), d = at(l, from);
      this.index.push(a, b, c, a, c, d);
    }
  }

  /// Parts in drawing order, each with fewer than 65535 vertices so that its indices take two bytes.
  pack() {
    const ends = [...this.marks.slice(1), [this.n, this.index.length]];
    const parts = [];
    let from = this.marks.length ? this.marks[0] : [0, 0], last = from;
    const close = to => {
      if (to[0] === from[0]) return;
      const count = to[0] - from[0];
      const buffer = new ArrayBuffer(count * 24), f32 = new Float32Array(buffer), u8 = new Uint8Array(buffer);
      for (let i = 0; i < count; i++) {
        f32.set(this.data.slice((from[0] + i) * 6, (from[0] + i) * 6 + 5), i * 6);
        u8[i * 24 + 20] = this.data[(from[0] + i) * 6 + 5];
      }
      const indices = (count < 65535 ? Uint16Array : Uint32Array).from(this.index.slice(from[1], to[1]), v => v - from[0]);
      parts.push({ vertices: buffer, indices });
      from = to;
    };
    for (const end of ends) {
      if (end[0] - from[0] >= 65535 && last[0] > from[0]) close(last);
      last = end;
    }
    close(last);
    return { parts };
  }
}

/// Where streets meet, the crossings; at Shibuya, the diagonals of the scramble too.
function paintCrossings(flat, roads, scramble) {
  const nodes = new Map();
  const key = p => Math.round(p[0]) + ':' + Math.round(p[1]);
  for (const r of roads) {
    if (r.kind < 2 || r.kind > 6) continue;
    r.points.forEach((p, i) => {
      const at = nodes.get(key(p)) || { p, arms: [] };
      for (const j of [i - 1, i + 1]) {
        const q = r.points[j];
        if (!q) continue;
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (l > 0.5) at.arms.push({ dx: (q[0] - p[0]) / l, dz: (q[1] - p[1]) / l, l, kind: r.kind });
      }
      nodes.set(key(p), at);
    });
  }
  const placed = [], junctions = [];
  for (const { p, arms } of nodes.values()) {
    if (arms.length < 3 || !arms.some(a => a.kind >= 3)) continue;
    const widest = Math.max(...arms.map(a => ROAD_WIDTH[a.kind]));
    for (const arm of arms) {
      const away = widest / 2 + 3;
      if (arm.kind < 3 && widest < 10 || arm.l < away + 1) continue;
      const centre = [p[0] + arm.dx * away, p[1] + arm.dz * away];
      if (placed.some(o => Math.hypot(o[0] - centre[0], o[1] - centre[1]) < 9)) continue;
      placed.push(centre);
      junctions.push({ centre, dx: arm.dx, dz: arm.dz, width: ROAD_WIDTH[arm.kind], node: p, back: away + 5 });
      flat.crossing(centre, arm.dx, arm.dz, ROAD_WIDTH[arm.kind], 3.6);
    }
  }
  if (!scramble) return junctions;
  const around = placed.filter(c => Math.hypot(c[0] - scramble[0], c[1] - scramble[1]) < 45)
    .sort((a, b) => Math.atan2(a[1] - scramble[1], a[0] - scramble[0]) - Math.atan2(b[1] - scramble[1], b[0] - scramble[0]));
  for (let i = 0; i < around.length >> 1; i++) {
    const a = around[i], b = around[(i + (around.length >> 1)) % around.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l > 12) flat.crossing([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], -(b[1] - a[1]) / l, (b[0] - a[0]) / l, l, 3.6);
  }
  return junctions;
}

// ---------------------------------------------------------------------------------- trees

class Grid {
  constructor(size) { this.size = size; this.cells = new Map(); }
  add(item, x0, z0, x1, z1) {
    for (let i = Math.floor(x0 / this.size); i <= Math.floor(x1 / this.size); i++) {
      for (let j = Math.floor(z0 / this.size); j <= Math.floor(z1 / this.size); j++) {
        const key = i * 100000 + j;
        if (!this.cells.has(key)) this.cells.set(key, []);
        this.cells.get(key).push(item);
      }
    }
  }
  at(x, z) { return this.cells.get(Math.floor(x / this.size) * 100000 + Math.floor(z / this.size)) || []; }
}

function segmentDistance(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

/// Raised kerbs along the carriageways, and the paint that goes with them: a low stone strip on the
/// pavement side of each edge, cut wherever another street runs in. What lies beside it depends on
/// the city: Paris has a gutter of granite setts, London double yellow lines, Tokyo a white line
/// on the wider streets. Typical of each city, not surveyed. `seed` tells the shader which it is.
const KERB = { STONE: 0, SETTS: 1, WHITE: 2, YELLOW: 3 };
function kerbs(meshes, at, roads, ground, city, relief) {
  if (city === BALI) return;
  const lift = relief ? 0.12 : 0;
  const grid = new Grid(30);
  roads.forEach((r, ri) => {
    if (r.kind < 1 || r.kind > 7 || r.points.length < 2) return;
    for (let i = 0; i + 1 < r.points.length; i++) {
      const a = r.points[i], b = r.points[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.5) continue;
      grid.add({ a, b, ri, half: ROAD_WIDTH[r.kind] / 2, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l },
               Math.min(a[0], b[0]) - 9, Math.min(a[1], b[1]) - 9, Math.max(a[0], b[0]) + 9, Math.max(a[1], b[1]) + 9);
    }
  });
  // inside the carriageway of another street that crosses this one
  const crossed = (x, z, dx, dz, ri) => {
    for (const s of grid.at(x, z)) {
      if (s.ri === ri || Math.abs(s.dx * dz - s.dz * dx) < 0.3) continue;
      if (segmentDistance(x, z, s.a, s.b) < s.half + 0.5) return true;
    }
    return false;
  };
  const info = seed => ({ seed, style: 0, flags: 0 });
  const meshAt = (x, z) => {
    const key = at(x, z);
    if (!meshes.has(key)) meshes.set(key, new Mesh());
    return meshes.get(key);
  };
  roads.forEach((r, ri) => {
    if (r.kind < 2 || r.kind > 6 || r.points.length < 2) return;
    const half = ROAD_WIDTH[r.kind] / 2;
    const line = [r.points[0]];                                   // in pieces of at most six metres
    for (let i = 1; i < r.points.length; i++) {
      const a = r.points[i - 1], b = r.points[i];
      const parts = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6));
      for (let k = 1; k <= parts; k++) line.push([a[0] + (b[0] - a[0]) * k / parts, a[1] + (b[1] - a[1]) * k / parts]);
    }
    // the line moved sideways by `d`, mitred at the bends
    const beside = d => line.map((p, i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
      let n1x = -(p[1] - a[1]), n1z = p[0] - a[0], n2x = -(b[1] - p[1]), n2z = b[0] - p[0];
      const l1 = Math.hypot(n1x, n1z), l2 = Math.hypot(n2x, n2z);
      if (l1 < 1e-3 && l2 < 1e-3) return null;
      if (l1 >= 1e-3) { n1x /= l1; n1z /= l1; } else { n1x = n2x / l2; n1z = n2z / l2; }
      if (l2 >= 1e-3) { n2x /= l2; n2z /= l2; } else { n2x = n1x; n2z = n1z; }
      const k = Math.max(0.5, 1 + n1x * n2x + n1z * n2z);
      return [p[0] + (n1x + n2x) * d / k, p[1] + (n1z + n2z) * d / k];
    });
    for (const side of [1, -1]) {
      const edge = beside(side * (half + 0.09));
      const ok = edge.map((p, i) => {                             // whether the piece from here to the next is clear
        const q = edge[i + 1];
        if (!p || !q) return false;
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (l < 0.2) return false;
        const dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l;
        return ![p, q, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]].some(c => crossed(c[0], c[1], dx, dz, ri));
      });
      const inner = beside(side * half), outer = beside(side * (half + 0.18));
      const gutter = city === 'paris' && beside(side * (half - 0.5));
      let run = 0;
      for (let i = 0; i + 1 < edge.length; i++) {
        const A = edge[i], B = edge[i + 1];
        if (!A || !B) continue;
        const l = Math.hypot(B[0] - A[0], B[1] - A[1]);
        if (!ok[i]) { run += l; continue; }
        const mesh = meshAt((A[0] + B[0]) / 2, (A[1] + B[1]) / 2);
        const at0 = ground ? ground(A[0], A[1]) : 0, at1 = ground ? ground(B[0], B[1]) : 0;
        mesh.base = (at0 + at1) / 2 + lift;
        const up = [0, 1, 0], dx = (B[0] - A[0]) / l, dz = (B[1] - A[1]) / l;
        const toRoad = [dz * side, 0, -dx * side];                // from the kerb towards the carriageway
        const away = [-toRoad[0], 0, -toRoad[2]];
        const y = (p, g, h) => g + lift - mesh.base + h;
        const corner = (p, g, h) => [p[0], y(p, g, h), p[1]];
        const strip = (P, Q, w, seed, h) => {                    // paint or setts lying on the road
          const p0 = P[i], p1 = P[i + 1], q0 = Q[i], q1 = Q[i + 1];
          if (!p0 || !p1 || !q0 || !q1) return;
          mesh.face([corner(p0, at0, h), corner(p1, at1, h), corner(q1, at1, h), corner(q0, at0, h)], M.KERB, info(seed), up,
                    [[run, 0], [run + l, 0], [run + l, w], [run, w]]);
        };
        const I0 = inner[i], I1 = inner[i + 1], O0 = outer[i], O1 = outer[i + 1];
        if (I0 && I1 && O0 && O1) {
          const top = 0.15, foot = -0.03;
          mesh.face([corner(I0, at0, top), corner(I1, at1, top), corner(O1, at1, top), corner(O0, at0, top)], M.KERB, info(KERB.STONE), up,
                    [[run, 0], [run + l, 0], [run + l, 0.18], [run, 0.18]]);
          mesh.face([corner(I0, at0, foot), corner(I1, at1, foot), corner(I1, at1, top), corner(I0, at0, top)], M.KERB, info(KERB.STONE), toRoad,
                    [[run, foot], [run + l, foot], [run + l, top], [run, top]]);
          mesh.face([corner(O0, at0, foot), corner(O1, at1, foot), corner(O1, at1, top), corner(O0, at0, top)], M.KERB, info(KERB.STONE), away,
                    [[run, foot], [run + l, foot], [run + l, top], [run, top]]);
          if (i === 0 || !ok[i - 1]) {
            mesh.face([corner(I0, at0, foot), corner(O0, at0, foot), corner(O0, at0, top), corner(I0, at0, top)], M.KERB, info(KERB.STONE), [-dx, 0, -dz]);
          }
          if (!ok[i + 1]) {
            mesh.face([corner(I1, at1, foot), corner(O1, at1, foot), corner(O1, at1, top), corner(I1, at1, top)], M.KERB, info(KERB.STONE), [dx, 0, dz]);
          }
        }
        if (city === 'paris') strip(inner, gutter, 0.5, KERB.SETTS, 0.012);
        else if (city === 'london' && r.kind >= 2) {
          strip(beside(side * (half - 0.12)), beside(side * (half - 0.19)), 0.07, KERB.YELLOW, 0.016);
          strip(beside(side * (half - 0.30)), beside(side * (half - 0.37)), 0.07, KERB.YELLOW, 0.016);
        } else if (city === 'tokyo' && r.kind >= 3) {
          strip(beside(side * (half - 0.40)), beside(side * (half - 0.52)), 0.12, KERB.WHITE, 0.016);
        }
        run += l;
      }
    }
  });
}

/// Where nothing may stand: inside a building, on a road, in the water.
/// Whether (x, z) is in one of the bodies of water. The shores' edges are sorted into bands, so
/// that only those level with the point are looked at.
function wetness(water) {
  const bands = new Map(), size = 8;
  water.forEach((rings, body) => rings.forEach(ring => ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    for (let k = Math.floor(Math.min(a[1], b[1]) / size); k <= Math.floor(Math.max(a[1], b[1]) / size); k++) {
      if (!bands.has(k)) bands.set(k, []);
      bands.get(k).push([a, b, body]);
    }
  })));
  return (x, z) => {
    const odd = new Set();
    for (const [a, b, body] of bands.get(Math.floor(z / size)) || []) {
      if ((a[1] > z) !== (b[1] > z) && x < a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) {
        if (!odd.delete(body)) odd.add(body);
      }
    }
    return odd.size > 0;
  };
}

function occupancy(buildings, roads, water) {
  const solid = new Grid(40), lanes = new Grid(40);
  for (const b of buildings) {
    const xs = b.ring.map(p => p[0]), zs = b.ring.map(p => p[1]);
    solid.add(b.ring, Math.min(...xs) - 2, Math.min(...zs) - 2, Math.max(...xs) + 2, Math.max(...zs) + 2);
  }
  for (const r of roads) {
    const half = r.half ?? ROAD_WIDTH[r.kind] / 2;
    for (let i = 0; i < r.points.length - 1; i++) {
      const a = r.points[i], b = r.points[i + 1];
      lanes.add({ a, b, half }, Math.min(a[0], b[0]) - half - 2, Math.min(a[1], b[1]) - half - 2,
                Math.max(a[0], b[0]) + half + 2, Math.max(a[1], b[1]) + half + 2);
    }
  }
  const wet = wetness(water);
  return (x, z, margin) =>
    !solid.at(x, z).some(ring => inRing(x, z, ring)) &&
    !lanes.at(x, z).some(s => segmentDistance(x, z, s.a, s.b) < s.half + margin) && !wet(x, z);
}

/// The free ground, less the places one is sent to ([x, z, radius]) and the squares.
function keeping(free, keep, squares) {
  const near = new Map(), cell = v => Math.floor(v / 12);
  for (const [x, z, r] of keep) for (let i = cell(x - r - 1); i <= cell(x + r + 1); i++) for (let j = cell(z - r - 1); j <= cell(z + r + 1); j++) { const k = i * 10007 + j; near.get(k)?.push([x, z, r]) || near.set(k, [[x, z, r]]); }
  return (x, z, margin) => free(x, z, margin) && !near.get(cell(x) * 10007 + cell(z))?.some(k => (x - k[0]) ** 2 + (z - k[1]) ** 2 < k[2] * k[2]) && !squares.some(g => inRing(x, z, g.ring));
}

/// The parts of a way that are not on a jetty.
function offDecks(points, decks) {
  const out = []; let run = null;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if (decks.some(g => inRing(mx, mz, g.ring))) { run = null; continue; }
    if (!run) out.push(run = [a]); run.push(b);
  }
  return out;
}

/// The old trees: one outside the wall of most temples, not before its gate, and here and there one that a village grew round.
/// Each only where a crown that wide has room.
function banyans(buildings, free, room, ground, box, stand) {
  const even = (x, z) => !ground || Math.abs(ground(x + 2, z) - ground(x - 2, z)) + Math.abs(ground(x, z + 2) - ground(x, z - 2)) < 1.4;
  const fits = (x, z, size) => free(x, z, 1.4 * size + 0.4) && !room.cut(x, z, 11, size) && even(x, z), done = [];
  const settle = (x, z, size) => { stand(x, z, size); done.push([x, z]); return true; };
  const temple = ({ ring, c }) => {
    const own = speck(Math.round(c[0]), Math.round(c[1])), gate = Math.atan2((ring[0][1] + ring[1][1]) / 2 - c[1], (ring[0][0] + ring[1][0]) / 2 - c[0]);
    for (const size of [0.85 + own * 0.35, 0.85, 0.68, 0.55]) for (let k = 0; k < 14; k++) {
      const a = own * 6.28 + k * 2.399, off = Math.abs(((a - gate) % 6.2832 + 9.4248) % 6.2832 - 3.1416); if (off < 0.7) continue;
      let out = 0; for (let r = 1; r < 90; r++) if (inRing(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, ring)) out = r;
      for (const more of [3.4, 5.5, 8]) { const r = out + more * Math.max(0.8, size), x = c[0] + Math.cos(a) * r, z = c[1] + Math.sin(a) * r; if (fits(x, z, size)) return settle(x, z, size); }
    }
  };
  const area = box || [Infinity, Infinity, -Infinity, -Infinity], each = 230;
  for (const b of buildings) { if (b.landmark === 25 && b.ring && b.c) temple(b); if (!box && b.c) { area[0] = Math.min(area[0], b.c[0]); area[1] = Math.min(area[1], b.c[1]); area[2] = Math.max(area[2], b.c[0]); area[3] = Math.max(area[3], b.c[1]); } }
  for (let i = Math.floor(area[0] / each); i <= Math.floor(area[2] / each); i++) for (let j = Math.floor(area[1] / each); j <= Math.floor(area[3] / each); j++) {
    if (speck(i * 7 + 3, j * 5 + 1) > 0.62) continue;
    for (let k = 0; k < 26; k++) {
      const x = (i + speck(i * 31 + k, j)) * each, z = (j + speck(i, j * 31 + k)) * each, size = 0.62 + 0.45 * speck(i + k, j - k);
      if (!done.some(d => Math.hypot(d[0] - x, d[1] - z) < 90) && fits(x, z, size)) { settle(x, z, size); break; }
    }
  }
}

/// The rocks a breakwater is made of, thrown along each of its sides that stands in the sea.
function riprap(greens, water, props) {
  const wet = wetness(water), rnd = dice(4127);
  for (const { ring } of greens.filter(g => g.kind === 10 && g.ring.length > 2)) ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / long, uz = (b[1] - a[1]) / long; if (!(long > 0.5)) return;
    const side = inRing((a[0] + b[0]) / 2 - uz * 0.6, (a[1] + b[1]) / 2 + ux * 0.6, ring) ? -1 : 1, nx = -uz * side, nz = ux * side;      // outwards
    for (let s = 0.5; s < long; s += 1.25 + rnd() * 0.5) for (const [out, y, size] of [[-0.5, -0.28, 0.85], [0.9, -0.62, 1.05], [2.3, -0.9, 1.1]]) {
      const w = out + (rnd() - 0.5) * 0.7, x = a[0] + ux * s + nx * w, z = a[1] + uz * s + nz * w, turn = rnd() * Math.PI * 2, k = size * (0.75 + rnd() * 0.6);
      if (wet(x + nx * 5, z + nz * 5)) props.put('rock', x, y, z, Math.cos(turn), Math.sin(turn), k, 0.75 + rnd() * 0.5, rnd());
    }
  });
}

/// The leaves of a tree of size 1, by its type in the list: how far they reach from the trunk, and how high up they begin.
const LEAVES = { 0: [4.6, 3.1], 6: [4.6, 3.1], 10: [3.5, 1.9], 11: [7.4, 3.5], 8: [2.6, 2.2], 1: [3.6, 6.2], 7: [3.9, 7.8], 4: [1.7, 1.5], 3: [1.7, 1.0] };

/// A tree is always whole: none grows through a house. (x, z, type, size) => [x, z, type, size] where it has room, smaller, a step
/// away or as a palm that stands over the roof instead; null where nothing would do.
function roomy(buildings, free) {
  const grid = new Grid(16);
  for (const b of buildings) {
    if (!b.ring || b.landmark === 25) continue;
    const xs = b.ring.map(p => p[0]), zs = b.ring.map(p => p[1]);
    const box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; grid.add({ ring: b.ring, top: (b.h || 3) + (b.minH || 0) + 0.8, box }, box[0] - 9, box[1] - 9, box[2] + 9, box[3] + 9);
  }
  const cut = (x, z, type, size) => {                 // the house in the way, and which way is out
    const [wide, low] = LEAVES[type]; let worst = null;
    for (const { ring, top, box: [x0, z0, x1, z1] } of grid.at(x, z)) {
      const near = Math.min(worst ? worst.d : Infinity, wide * size * 0.85); if (top <= low * size || x < x0 - near || x > x1 + near || z < z0 - near || z > z1 + near) continue;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))), dx = x - a[0] - ux * t, dz = z - a[1] - uz * t, d = Math.hypot(dx, dz);
        if (d < wide * size * 0.85 && (!worst || d < worst.d)) worst = { d, dx, dz, top };
      }
    }
    return worst;
  };
  const room = (x, z, type, size) => {
    if (!LEAVES[type]) return [x, z, type, size];
    const first = cut(x, z, type, size); if (!first) return [x, z, type, size];
    const tall = type === 1 || type === 7, palm = Math.max(size, (first.top + 0.4) / LEAVES[7][1]);
    if (tall && palm <= 1.5 && !cut(x, z, type, Math.max(size, (first.top + 0.4) / LEAVES[type][1])) && (first.top + 0.4) / LEAVES[type][1] <= 1.6) return [x, z, type, Math.max(size, (first.top + 0.4) / LEAVES[type][1])];
    const l = first.d || 1;
    for (const [step, less] of [[2, 1], [3.5, 1], [0, 0.78], [2, 0.8], [3.5, 0.75], [0, 0.6], [2.5, 0.6]]) {
      const s = size * less, px = x + first.dx / l * step, pz = z + first.dz / l * step; if (s < 0.45 || step && !free(px, pz, 1)) continue;
      if (!cut(px, pz, type, s)) return [px, pz, type, s];
    }
    return !tall && type !== 11 && palm <= 1.5 && !cut(x, z, 7, palm) ? [x, z, 7, palm] : null;
  };
  return Object.assign(room, { cut });
}

/// `dry`: on limestone, where the coconuts are few: thorn trees, frangipani and bushes instead.
function plant(city, buildings, roads, greens, free, ground, land = null, dry = false, rim = [], kept = null) {
  const trees = [];
  const rnd = dice(911);
  const bali = city === BALI;
  const room = bali ? roomy(buildings, free) : null, old = [];      // `old`: the banyans, and the ground each keeps to itself
  const venerable = (x, z, size) => { old.push([x, z, (5.4 * size) ** 2]); trees.push(x, ground ? ground(x, z) : 0, z, size, speck(Math.round(x * 4), Math.round(z * 4)) * 6.28, 11, speck(Math.round(z * 4), Math.round(x * 4))); };
  if (room) banyans(buildings, free, room, ground, land ? land.close || land.box : null, venerable);
  const put = (x, z, type, size) => {
    const turn = rnd() * Math.PI * 2, tint = rnd(), at = room ? room(x, z, type, size) : [x, z, type, size]; if (!at || old.some(b => (b[0] - at[0]) ** 2 + (b[1] - at[1]) ** 2 < b[2]) || kept && !kept(at[0], at[1], 0)) return;       // nor where somebody of the story stands
    trees.push(at[0], ground ? ground(at[0], at[1]) : 0, at[1], at[3], turn, at[2], tint);
  };
  const add = !dry ? put : (x, z, type, size) => {
    const pick = speck(Math.round(x * 4), Math.round(z * 4)), tall = type === 1 || type === 7; if (type === 10 && pick >= 0.16) type = 6;
    if (type === 3) return put(x, z, pick < 0.25 ? 3 : 9, size);
    if (type === 4 || type === 5) return put(x, z, type === 5 && pick < 0.45 ? 9 : type, size);
    if (tall && pick < 0.09 || !tall && pick < 0.16) return put(x, z, type, size * 0.85);
    if (pick < (tall ? 0.5 : 0.74)) return put(x, z, 8, 0.75 + size * 0.45);
    if (pick < 0.86) put(x, z, pick < 0.8 ? 9 : 4, 0.7 + size * 0.5);
  };
  const count = () => trees.length / 7;

  // parks and woods
  const cap = land ? 14000 : 6000, planted = g => !(g.kind === 7 || g.kind === 8 || g.kind === 4 || g.kind >= 9 || g.bare), apart = g => (g.kind === 1 ? 7.5 : g.kind === 3 ? 18 : 10.5);       // not water, beach, farmland, pier, breakwater
  const wider = land ? 1 : Math.max(1, Math.sqrt(greens.reduce((n, g) => n + (planted(g) && g.ring.length > 2 ? Math.abs(signedArea(g.ring)) / apart(g) ** 2 : 0), 0) / (cap * 0.92)));       // more woods than trees: they stand further apart everywhere, and no wood is left without
  for (const g of greens) {
    if (!planted(g)) continue;
    const xs = g.ring.map(p => p[0]), zs = g.ring.map(p => p[1]);
    const gap = apart(g) * wider;
    const [x0, x1, z0, z1] = land ? [onGrid(Math.max(land.box[0], Math.min(...xs) - gap), 0, gap), Math.min(land.box[2], Math.max(...xs)), onGrid(Math.max(land.box[1], Math.min(...zs) - gap), 1, gap), Math.min(land.box[3], Math.max(...zs))] : [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    for (let x = x0; x < x1 && count() < cap; x += gap) {
      for (let z = z0; z < z1 && count() < cap; z += gap) {
        rnd.at(x, z);
        const px = x + (rnd() - 0.5) * gap * 0.8, pz = z + (rnd() - 0.5) * gap * 0.8;
        if (inRing(px, pz, g.ring) && free(px, pz, 1)) {
          if (dry && g.kind === 1) { const old_ = rnd() < 0.24; put(px, pz, old_ ? 6 : 8, (old_ ? 0.8 : 1.05) + rnd() * 0.55); continue; }       // a wood of the Bukit: thorn trees whose crowns meet, and an older one here and there
          add(px, pz, bali && rnd() < 0.55 ? 1 : (g.kind === 1 && rnd() < 0.35 && !bali ? 2 : 0), 0.7 + rnd() * 0.6);
        }
      }
    }
  }
  // trees along the avenues
  const street = count() + 3500;
  for (const r of roads) {
    if (r.kind < 3 || r.kind > 5) continue;
    const off = ROAD_WIDTH[r.kind] / 2 + 1.6;
    let carry = 6;
    for (let i = 0; i < r.points.length - 1 && count() < street; i++) {
      const a = r.points[i], b = r.points[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.1) continue;
      const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
      for (; carry < l; carry += city === 'paris' ? 10 : 15) {
        for (const side of [off, -off]) {
          const x = a[0] + dx * carry - dz * side, z = a[1] + dz * carry + dx * side;
          rnd.at(x, z);
          if (free(x, z, 0.3)) add(x, z, bali ? 1 : 0, 0.62 + rnd() * 0.25);
        }
      }
      carry -= l;
    }
  }
  // Bali grows palms in every yard
  if (bali) {
    if (land) for (const b of buildings) {
      rnd.on(b.key ^ 9); if (rnd() > (b.far ? 0.3 : 0.5)) continue;
      const x = b.c[0] + (rnd() - 0.5) * 34, z = b.c[1] + (rnd() - 0.5) * 34; if (free(x, z, 1.5)) add(x, z, rnd() < 0.75 ? 1 : 0, 0.65 + rnd() * 0.55);
    }
    for (let tries = 0, planted = 0; tries < 14000 && planted < 3800 && !land; tries++) {
      const b = buildings[Math.floor(rnd() * buildings.length)];
      if (!b) break;
      const x = b.c[0] + (rnd() - 0.5) * 34, z = b.c[1] + (rnd() - 0.5) * 34;
      if (free(x, z, 1.5)) { add(x, z, rnd() < 0.75 ? 1 : 0, 0.65 + rnd() * 0.55); planted++; }
    }
    const mine = land ? buildings.filter(b => !b.far) : buildings;
    baliGardens(mine, free, add);
    baliCanopy(mine, free, add, land);
    for (const [x, z, size] of rim) if (free.edge ? free.edge(x, z, 0.6) : free(x, z, 0.6)) put(x, z, 9, size);
    if (dry) {                                        // low bushes all over, closer together where some earth has gathered
      const [x0, z0, x1, z1] = land ? land.close : buildings.reduce((b, { c }) => [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[0]), Math.max(b[3], c[1])], [Infinity, Infinity, -Infinity, -Infinity]), gap = 8.5;
      let left = 9000;
      for (let gx = land ? onGrid(x0, 0, gap) : x0; gx < x1 && left > 0; gx += gap) for (let gz = land ? onGrid(z0, 1, gap) : z0; gz < z1; gz += gap) {
        rnd.at(gx, gz); const x = gx + rnd() * gap, z = gz + rnd() * gap, thick = wavy(x / 34 + 5, z / 34) * 0.6 + wavy(x / 11, z / 11 + 3) * 0.4;
        if (rnd() > (thick - 0.36) * 2.6 || !free(x, z, 0.9)) continue;
        put(x, z, rnd() < 0.13 ? 8 : 9, 0.5 + rnd() * rnd() * 1.4); left--;
      }
    }
  }
  return new Float32Array(trees);
}

/// Lamp posts, street kit and roof kit emitted as lightweight instanced records [x, y, z, scale, rot, type, tint].
function makeKit() {
  const lists = {
    lamp: [], sign: [], bench: [], bin: [], bollard: [], cable: [],
    chimney: [], stack: [], cluster: [], antenna: [], dormer: [], tank: [], ac: [], solar: [],
    lantern: [], awning: [], steam: [], scaffold: [], terrace: [], flag: [], surfboard: [],
  };
  return {
    add(name, x, y, z, scale, rot, type = 0, tint = 0.5) {
      const a = lists[name];
      if (a) a.push(x, y, z, scale, rot, type, tint);
    },
    pack(without = []) {
      const out = {};
      for (const [k, v] of Object.entries(lists)) if (v.length && !without.includes(k)) out[k] = new Float32Array(v);
      return out;
    },
  };
}

function defaultProfile(city) {
  return {
    roof: { chimney: city === 'paris' || city === 'london' ? 0.85 : 0.15, antenna: 0.35, dormer: city === 'paris' ? 0.75 : 0.1,
            tank: city === 'newyork' ? 0.75 : 0.1, ac: city === 'tokyo' || city === 'newyork' ? 0.8 : 0.2, solar: 0.15 },
    street: { lamp: 1, sign: 0.8, bench: 0.7, bin: 0.7, bollard: 0.7, cable: city === 'tokyo' || city === 'denpasar' ? 0.7 : 0,
              lampSpacing: 30, propSpacing: 36 },
  };
}

function furnishKit(kit, roads, free, ground, profile) {
  const st = profile.street;
  const rnd = dice(9137);
  let lamps = 0;
  if (st.lamp > 0) {
    for (const r of roads) {
      if (r.kind < 3 || r.kind > 6) continue;
      const off = ROAD_WIDTH[r.kind] / 2 + 0.7, step = st.lampSpacing || 30;
      let carry = 12, side = 1;
      for (let i = 0; i < r.points.length - 1 && lamps < 650; i++) {
        const a = r.points[i], b = r.points[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 0.1) continue;
        const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
        for (; carry < l && lamps < 650; carry += step, side = -side) {
          const x = a[0] + dx * carry - dz * side * off, z = a[1] + dz * carry + dx * side * off;
          rnd.at(x, z);
          if (!free(x, z, -0.2)) continue;
          const rot = Math.atan2(dx * side, dz * side);
          kit.add('lamp', x, (ground ? ground(x, z) : 0) - 0.04, z, 1, rot, 0, rnd());
          lamps++;
        }
        carry -= l;
      }
    }
  }

  const weighted = [['bench', st.bench], ['bin', st.bin], ['bollard', st.bollard], ['sign', st.sign]].filter(w => w[1] > 0.05);
  const totalW = weighted.reduce((s, w) => s + w[1], 0);
  let props = 0;
  if (totalW > 0) {
    const pickKind = () => {
      let r = rnd() * totalW;
      for (const [k, w] of weighted) { r -= w; if (r <= 0) return k; }
      return weighted[0][0];
    };
    const pStep = st.propSpacing || 36;
    for (const r of roads) {
      if (r.kind < 2 || r.kind > 5) continue;
      rnd.on(r.key);
      let carry = 10 + rnd() * 14, side = rnd() < 0.5 ? 1 : -1;
      for (let i = 0; i < r.points.length - 1 && props < 750; i++) {
        const a = r.points[i], b = r.points[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 0.1) continue;
        const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
        const off = ROAD_WIDTH[r.kind] / 2 + 0.9;
        for (; carry < l && props < 750; carry += pStep * (0.7 + rnd() * 0.6), side = -side) {
          rnd.at(a[0] + dx * carry, a[1] + dz * carry);
          const kind = pickKind();
          const x = a[0] + dx * carry - dz * side * off, z = a[1] + dz * carry + dx * side * off;
          if (!free(x, z, 0.05)) continue;
          const rot = Math.atan2(dx * side, dz * side);
          kit.add(kind, x, (ground ? ground(x, z) : 0) - 0.04, z, 0.92 + rnd() * 0.16, rot, 0, rnd());
          props++;
        }
        carry -= l;
      }
    }
  }

  if (st.cable > 0.15) {
    let cables = 0;
    for (const r of roads) {
      if (r.kind < 1 || r.kind > 3) continue;
      let carry = 18;
      for (let i = 0; i < r.points.length - 1 && cables < 240; i++) {
        const a = r.points[i], b = r.points[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 4) continue;
        const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
        for (; carry < l && cables < 240; carry += 34) {
          const x = a[0] + dx * carry, z = a[1] + dz * carry;
          rnd.at(x, z);
          if (rnd() > st.cable) continue;
          const span = ROAD_WIDTH[r.kind] + 2.2;
          kit.add('cable', x, (ground ? ground(x, z) : 0) + 8.8, z, span, Math.atan2(dx, -dz), 1, rnd());
          cables++;
        }
        carry -= l;
      }
    }
  }

  const sigProps = profile.signature?.props;
  if (sigProps) {
    for (const [kind, cap] of Object.entries(sigProps)) {
      if (!cap) continue;
      let placed = 0;
      const minKind = kind === 'lantern' || kind === 'surfboard' ? 1 : 2;
      const maxKind = kind === 'steam' || kind === 'flag' || kind === 'scaffold' ? 5 : 4;
      const stepBase = kind === 'steam' ? 48 : kind === 'scaffold' ? 68 : 26;
      for (const r of roads) {
        if (r.kind < minKind || r.kind > maxKind) continue;
        let carry = 8 + rnd() * 14, side = rnd() < 0.5 ? 1 : -1;
        for (let i = 0; i < r.points.length - 1 && placed < cap; i++) {
          const a = r.points[i], b = r.points[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (l < 1) continue;
          const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
          const off = kind === 'steam' ? ROAD_WIDTH[r.kind] * 0.34 : ROAD_WIDTH[r.kind] / 2 + (kind === 'terrace' || kind === 'scaffold' ? 1.45 : 0.95);
          for (; carry < l && placed < cap; carry += stepBase * (0.7 + rnd() * 0.6), side = -side) {
            const x = a[0] + dx * carry - dz * side * off, z = a[1] + dz * carry + dx * side * off;
            if (kind !== 'steam' && !free(x, z, 0.1)) continue;
            const rot = Math.atan2(dx * side, dz * side);
            const yOff = kind === 'steam' ? 0.02 : -0.04;
            kit.add(kind, x, (ground ? ground(x, z) : 0) + yOff, z, 0.95 + rnd() * 0.15, rot, 0, rnd());
            placed++;
          }
          carry -= l;
        }
      }
    }
  }
}

/// Where a district with no landmark of its own opens: the temple ground nearest its middle.
function nearestTemple(buildings, center) {
  let found = null, best = Infinity;
  for (const b of buildings) {
    if (b.landmark !== 25 || !b.c) continue;
    const d = Math.hypot(b.c[0] - center[0], b.c[1] - center[1]);
    if (d < best) { best = d; found = { x: b.c[0], z: b.c[1], h: b.h }; }
  }
  return found;
}

function canHostRoofKit(b) {
  if (!b.box || (b.flags & F.PART) || b.landmark || b.minH > 0 || b.h < 4) return false;
  if (Math.abs(signedArea(b.ring)) < 55 || b.box.wid < 4.5) return false;
  if (b.style === STYLE.haussmannien || b.style === STYLE.londonBrick) return true;
  return b.roof === ROOF.AUTO || b.roof === ROOF.FLAT;
}

function populateRoofKit(kit, b, profile, rnd) {
  if (!b.box || (b.flags & F.PART) || b.landmark || b.minH > 0 || b.h < 4) return;
  const size = Math.abs(signedArea(b.ring));
  if (size < 55 || b.box.wid < 4.5) return;
  const rf = profile.roof, y = b.base + b.h, yaw = Math.atan2(b.box.uz, b.box.ux);
  const place = (kind, scale, margin = 2.2, yOff = -0.05) => {
    const p = pointInside(b.ring, b.box, rnd, margin);
    if (p) kit.add(kind, p[0], y + yOff, p[1], scale, yaw + (rnd() - 0.5) * 0.25, 0, rnd());
  };
  if (b.style === STYLE.haussmannien || b.style === STYLE.londonBrick) {
    const m = Math.min(4.0, b.box.wid * 0.28);
    if (rf.clutter > 0 && b.box.len >= 9) {
      // several stacks along the roof, each with its pots, and a row of dormers: Paris and London
      // roofs are crowded. The long side of a stack follows the building.
      const paris = b.style === STYLE.haussmannien, spaced = [];
      const crowd = (kind, count, scale, gap, yOff) => {
        for (let k = 0, tries = 0; k < count && tries < count * 4; tries++) {
          const p = pointInside(b.ring, b.box, rnd, m);
          if (!p || spaced.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < gap)) continue;
          spaced.push(p);
          kit.add(kind, p[0], y + yOff, p[1], scale * (0.9 + rnd() * 0.2), -yaw + (rnd() < 0.5 ? 0 : Math.PI), 0, rnd());
          k++;
        }
      };
      if (rnd() < rf.chimney) crowd(paris ? 'stack' : 'cluster', Math.min(paris ? 4 : 5, 1 + Math.floor(b.box.len / (paris ? 11 : 9))), 1, 4.5, -0.9);
      if (paris && rnd() < rf.dormer) crowd('dormer', Math.min(4, 1 + Math.floor(b.box.len / 9)), 0.95, 3.6, -1.9);
      return;
    }
    if (rnd() < rf.chimney) place('chimney', 0.9 + rnd() * 0.25, m, -0.9);
    if (b.style === STYLE.haussmannien && rnd() < rf.dormer) place('dormer', 0.95, m, -1.9);
    return;
  }
  if (b.roof !== ROOF.AUTO && b.roof !== ROOF.FLAT) return;
  if (b.style === STYLE.balinese || b.style === STYLE.javanese) {
    if (rnd() < rf.solar) place('solar', 1.0, 2.2, -0.35);
    return;
  }
  if (rnd() < rf.ac) place('ac', 0.85 + rnd() * 0.35, 2.2, -0.05);
  if (b.h > 14 && rnd() < rf.antenna) place('antenna', 0.85 + rnd() * 0.45, 2.5, -0.05);
  if (b.h > 16 && b.h < 75 && size > 180 && rnd() < rf.tank) place('tank', 0.85 + rnd() * 0.25, 3.2, -0.05);
  if (rnd() < rf.solar) place('solar', 1.0 + rnd() * 0.25, 2.4, -0.05);
  if (rnd() < rf.chimney * 0.45) place('chimney', 0.85, 2.2, -0.05);
}

// ---------------------------------------------------------------------------------- water's edge

/// River walls under every shore, with a low parapet where a city walks along it.
function quays(tiles, tileAt, shores, city) {
  const info = { seed: 0, style: 0, flags: 0 };
  for (const line of shores) {
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i], b = line[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      if (l < 0.1) continue;
      const mesh = tiles[tileAt(a[0], a[1])], out = [-dz, 0, dx];    // the water is on the right
      mesh.base = 0;
      mesh.tint = null;
      mesh.face([[a[0], -WATER_DEPTH - 0.4, a[1]], [b[0], -WATER_DEPTH - 0.4, b[1]], [b[0], 0, b[1]], [a[0], 0, a[1]]],
                M.QUAY, info, out, [[0, -WATER_DEPTH], [l, -WATER_DEPTH], [l, 0], [0, 0]]);
      if (city === 'paris' || city === 'london') {
        for (const side of [out, [dz, 0, -dx]]) {
          mesh.face([[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 1.05, b[1]], [a[0], 1.05, a[1]]], M.STONE, info, side,
                    [[0, -1], [l, -1], [l, 0], [0, 0]]);
        }
      }
    }
  }
}

/// The sides of a bridge over water and its piers; the road itself is painted with the other roads.
function waterBridge(tiles, tileAt, bridge, mat) {
    const info = { seed: 0, style: 0, flags: 0, cols: Math.min(255, Math.round(bridge.width * 2)) };
    const half = bridge.width / 2;
    let carry = 14, run = 0;
    for (let i = 0; i + 1 < bridge.points.length; i++) {
      const a = bridge.points[i], b = bridge.points[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.3) continue;
      const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
      const mesh = tiles[tileAt(a[0], a[1])];
      mesh.base = 0;
      mesh.tint = null;
      if (bridge.rail) {                                  // no road is painted under a railway
        const ox = -dz * half, oz = dx * half, v = run % 91;
        mesh.face([[a[0] + ox, 0.14, a[1] + oz], [b[0] + ox, 0.14, b[1] + oz], [b[0] - ox, 0.14, b[1] - oz], [a[0] - ox, 0.14, a[1] - oz]],
                  M.TRACK, info, [0, 1, 0], [[half, v], [half, v + l], [-half, v + l], [-half, v]]);
      }
      run += l;
      for (const side of [1, -1]) {
        const ox = -dz * half * side, oz = dx * half * side, out = [-dz * side, 0, dx * side];
        for (const [y0, y1] of [[-1.3, 0.02], [0.02, 1.1]]) {
          mesh.face([[a[0] + ox, y0, a[1] + oz], [b[0] + ox, y0, b[1] + oz], [b[0] + ox, y1, b[1] + oz], [a[0] + ox, y1, a[1] + oz]],
                    mat, info, out, [[0, y0 - y1], [l, y0 - y1], [l, 0], [0, 0]]);
          if (y0 > 0) {
            mesh.face([[a[0] + ox, y0, a[1] + oz], [b[0] + ox, y0, b[1] + oz], [b[0] + ox, y1, b[1] + oz], [a[0] + ox, y1, a[1] + oz]],
                      mat, info, [-out[0], 0, -out[2]], [[0, -1], [l, -1], [l, 0], [0, 0]]);
          }
        }
      }
      for (; carry < l; carry += 28) {
        mesh.box(a[0] + dx * carry, a[1] + dz * carry, 2.6, bridge.width * 0.8, -WATER_DEPTH - 0.4, -1.2,
                 M.QUAY, info, dx, dz);
      }
      carry -= l;
    }
}

function densified(points, step) {
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], parts = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 1; k <= parts; k++) out.push([a[0] + (b[0] - a[0]) * k / parts, a[1] + (b[1] - a[1]) * k / parts]);
  }
  return out;
}

/// Where the segments a–b and c–d cross, or null.
function crossing(a, b, c, d) {
  const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1], den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + rx * t, a[1] + rz * t] : null;
}

/// The road decks that are really at street level. One that is short, stands alone and has nothing
/// passing under it was tagged as a bridge over a railway cutting, a ditch or a channel: raised, it
/// is a slab in mid-air. Footbridges and high walks do hang in the air, and are left as they are.
function atStreetLevel(list, roads) {
  const decks = list.filter(b => b.level && !b.rail);
  const parent = decks.map((_, i) => i), first = new Map();        // decks that touch are one structure
  const root = i => parent[i] === i ? i : (parent[i] = root(parent[i]));
  decks.forEach((b, i) => {
    for (const p of b.points) {
      const k = Math.round(p[0] / 2) + ':' + Math.round(p[1] / 2);
      if (first.has(k)) parent[root(i)] = root(first.get(k));
      else first.set(k, i);
    }
  });
  const structures = new Map();
  decks.forEach((b, i) => structures.set(root(i), [...(structures.get(root(i)) || []), b]));
  const flat = new Set();
  const length = line => line.reduce((sum, p, i) => i ? sum + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0, 0);
  for (const members of structures.values()) {
    if (members.some(b => b.width <= 3.6) || members.reduce((sum, b) => sum + length(b.points), 0) > 60) continue;
    const level = Math.max(...members.map(b => b.level));
    const ends = members.flatMap(b => [b.points[0], b.points[b.points.length - 1]]);
    const passes = other => members.some(b => b.points.some((q, i) => i && other.points.some((d, j) => {
      const at = j && crossing(b.points[i - 1], q, other.points[j - 1], d);
      return at && ends.every(e => Math.hypot(at[0] - e[0], at[1] - e[1]) > 2.5);    // a junction is not under
    })));
    if (!roads.some(passes) && !list.some(o => o.level < level && !members.includes(o) && passes(o))) {
      for (const b of members) flat.add(b);
    }
  }
  const lowered = [...flat];                        // the pavements of those bridges come down with them
  const beside = p => lowered.some(road => road.points.some((b, i) =>
    i && segmentDistance(p[0], p[1], road.points[i - 1], b) < road.width / 2 + 4));
  for (const path of decks) if (path.width <= 3.6 && path.points.every(beside)) flat.add(path);
  return flat;
}

importScripts('gwangan.js');         // the great bridges: decks with a height of their own, the suspension span

/// Bridges over water get sides and piers; viaducts get a deck in the air, on pillars, that comes
/// down to the street where a road viaduct ends. Returns the lines vehicles and trains follow up there.
function bridges(tiles, tileAt, list, city, free, ground, roads, spans) {
  const mat = city === 'newyork' || city === 'tokyo' ? M.STEEL : M.STONE;
  const key = p => Math.round(p[0] / 2) + ':' + Math.round(p[1] / 2);
  const shared = new Map();
  for (const b of list) {
    if (b.level && !b.rail) for (const k of new Set(b.points.map(key))) shared.set(k, (shared.get(k) || 0) + 1);
  }
  const raised = [], flat = atStreetLevel(list, roads);
  const great = greatDecks(list), piers = { carry: 14, last: null };     // gwangan.js: decks with a height of their own
  for (const bridge of list) {
    if (great.found.has(bridge)) {
      raised.push(greatDeck(tiles, tileAt, bridge, great, piers));
      if (bridge.level === 125) greatSpan(tiles, tileAt, bridge);
      continue;
    }
    if (!bridge.level && spans && !bridge.rail) { spans.push({ width: bridge.width, points: bridge.points }); continue; }      // the island walk builds these itself, to be seen on foot (tidy.js)
    if (!bridge.level) { waterBridge(tiles, tileAt, bridge, mat); continue; }
    const half = bridge.width / 2, line = densified(bridge.points, 9);
    const run = [0];
    for (let i = 1; i < line.length; i++) run.push(run[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const total = run[run.length - 1];
    // Bali has no flyovers: what is tagged as a raised bridge there crosses a ditch, a stream or a
    // ravine at road level
    const low = city === BALI || flat.has(bridge);
    if (total < 6 && !low) continue;                  // at road level even a short culvert carries its road
    const top = low ? 0.25 : 5.4 * bridge.level + 0.6, ramp = Math.min(45, total / 2);
    const down = p => !bridge.rail && total > 30 && shared.get(key(p)) < 2;
    const first = down(line[0]), last = down(line[line.length - 1]);
    const lift = run.map(s => Math.min(top, first ? 0.25 + (top - 0.25) * s / ramp : top,
                                       last ? 0.25 + (top - 0.25) * (total - s) / ramp : top));
    const side = line.map((p, i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l * half, (b[0] - a[0]) / l * half];
    });
    const info = { seed: 0, style: 0, flags: 0, cols: Math.min(255, Math.round(bridge.width * 2)) };
    let carry = 8;
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i], b = line[i + 1], l = run[i + 1] - run[i];
      if (l < 0.05) continue;
      const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, v = run[i] % 91;
      const mesh = tiles[tileAt(a[0], a[1])];
      mesh.base = ground ? ground(a[0], a[1]) : 0;
      mesh.tint = null;
      const at = (p, s, k, y) => [p[0] + s[0] * k, y, p[1] + s[1] * k];
      const ya = lift[i], yb = lift[i + 1];
      mesh.face([at(a, side[i], 1, ya), at(b, side[i + 1], 1, yb), at(b, side[i + 1], -1, yb), at(a, side[i], -1, ya)],
                bridge.rail ? M.TRACK : M.DECK, info, [0, 1, 0], [[half, v], [half, v + l], [-half, v + l], [-half, v]]);
      mesh.face([at(a, side[i], 1, ya - 1.1), at(b, side[i + 1], 1, yb - 1.1), at(b, side[i + 1], -1, yb - 1.1), at(a, side[i], -1, ya - 1.1)],
                M.STONE, info, [0, -1, 0]);
      for (const k of [1, -1]) {
        const out = [-dz * k, 0, dx * k];
        const wall = (y0a, y0b, y1a, y1b, facing) => mesh.face(
          [at(a, side[i], k, y0a), at(b, side[i + 1], k, y0b), at(b, side[i + 1], k, y1b), at(a, side[i], k, y1a)],
          mat, info, facing, [[0, -1], [l, -1], [l, 0], [0, 0]]);
        wall(ya - 1.1, yb - 1.1, ya + 0.9, yb + 0.9, out);
        wall(ya, yb, ya + 0.9, yb + 0.9, [-out[0], 0, -out[2]]);
      }
      for (; carry < l; carry += 24) {
        const x = a[0] + dx * carry, z = a[1] + dz * carry, under = ya + (yb - ya) * carry / l - 1.1;
        if (under > 1.6 && free(x, z, -0.3)) {
          mesh.base = ground ? ground(x, z) : 0;
          mesh.box(x, z, 1.6, Math.max(1.3, bridge.width * 0.42), -0.3, under, M.STONE, info, dx, dz);
        }
      }
      carry -= l;
    }
    raised.push({ points: line, lift, half: half + 0.6, double: bridge.width > 6.5,
                  kind: bridge.rail ? 10 : bridge.width > 11 ? 6 : bridge.width > 7.5 ? 4 : 2 });
  }
  return raised;
}

// ---------------------------------------------------------------------------------- district

function parse(buffer) {
  const view = new DataView(buffer);
  if (view.getUint32(0, false) !== 0x4d434432) throw new Error('Not a district file');
  const counts = [0, 1, 2, 3, 4, 5].map(i => view.getUint32(4 + i * 4, true));
  const scale = view.getFloat32(28, true);
  let o = 32;
  const byte = () => view.getUint8(o++);
  const short = () => { const v = view.getUint16(o, true); o += 2; return v; };
  const float = () => { const v = view.getFloat32(o, true); o += 4; return v; };
  const points = () => {
    const n = short();
    const out = [];
    for (let i = 0; i < n; i++, o += 4) {
      const p = [view.getInt16(o, true) * scale, view.getInt16(o + 2, true) * scale];
      const last = out[out.length - 1];
      if (!last || Math.abs(last[0] - p[0]) + Math.abs(last[1] - p[1]) > 0.05) out.push(p);
    }
    return out;
  };
  const buildings = [], roads = [], greens = [], water = [], shores = [], crossings = [];
  for (let i = 0; i < counts[0]; i++) {
    const b = { index: i, style: byte(), seed: byte(), h: short() / 10, landmark: byte(), flags: byte(),
                minH: short() / 10, roof: byte(), wallMaterial: byte(), roofH: short() / 10,
                wallColour: null, roofColour: null };
    if (b.flags & F.WALL_COLOUR) b.wallColour = [byte(), byte(), byte()];
    if (b.flags & F.ROOF_COLOUR) b.roofColour = [byte(), byte(), byte()];
    const rings = byte();
    b.rings = [];
    for (let k = 0; k < rings; k++) b.rings.push(points());
    buildings.push(b);
  }
  for (let i = 0; i < counts[1]; i++) { const kind = byte(); byte(); roads.push({ kind, points: points() }); }
  for (let i = 0; i < counts[2]; i++) { const kind = byte(); byte(); greens.push({ kind, ring: points() }); }
  for (let i = 0; i < counts[3]; i++) {
    const rings = byte(); byte();
    const body = [];
    for (let k = 0; k < rings; k++) body.push(points());
    water.push(body);
  }
  for (let i = 0; i < counts[4]; i++) shores.push(points());
  for (let i = 0; i < counts[5]; i++) {
    const kind = byte(), width = byte() / 2;
    crossings.push({ rail: kind & 1, level: kind >> 1, width, points: points() });
  }
  let terrain = null;
  if (byte()) {
    byte();
    const nx = short(), nz = short(), x0 = float(), z0 = float(), step = float();
    const heights = new Float32Array(nx * nz);
    for (let i = 0; i < nx * nz; i++, o += 2) heights[i] = view.getInt16(o, true) / 10;
    terrain = { nx, nz, x0, z0, step, heights };
  }
  return { buildings, roads, greens, water, shores, bridges: crossings, terrain };
}

/// Height of the ground at (x, z), from the grid; the edge value holds beyond it.
function groundFrom(terrain) {
  if (!terrain) return null;
  const { nx, nz, x0, z0, step, heights, fine } = terrain;
  return (x, z) => {
    const u = Math.max(0, Math.min(nx - 1.001, (x - x0) / step)), v = Math.max(0, Math.min(nz - 1.001, (z - z0) / step));
    const n = fine && fine.of[Math.floor(v * step / fine.patch) * fine.wide + Math.floor(u * step / fine.patch)];
    if (n) {                                          // at the edge of a cliff there is a closer grid (cliffs.js)
      const { side, patch } = fine, a = (u * step % patch) / fine.step, b = (v * step % patch) / fine.step, i = Math.min(side - 2, Math.floor(a)), j = Math.min(side - 2, Math.floor(b)), s = a - i, t = b - j, k = (n - 1) * side * side + j * side + i, h = fine.heights;
      return (h[k] * (1 - s) + h[k + 1] * s) * (1 - t) + (h[k + side] * (1 - s) + h[k + side + 1] * s) * t;
    }
    const i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, k = j * nx + i;
    return (heights[k] * (1 - s) + heights[k + 1] * s) * (1 - t) + (heights[k + nx] * (1 - s) + heights[k + nx + 1] * s) * t;
  };
}

/// The relief as the grid it comes from: heights in tenths of a metre, and the indices of one tile of
/// it. The page works out x and z from the vertex number, and draws the grid in tiles of under 65535
/// vertices so that indices take two bytes. A strip runs along each pair of rows, the lower one first,
/// which keeps the diagonal of every cell where it always was. The strips are joined by degenerate
/// triangles: the iOS simulator's WebKit ignores primitive restart (65535) here and draws the grid's
/// rows joined, so the sea vanished under the land.
function reliefGrid(terrain) {
  const { nx, nz, x0, z0, step, heights, fine } = terrain;
  const tenths = new Int16Array(nx * nz);
  for (let i = 0; i < tenths.length; i++) tenths[i] = Math.round(heights[i] * 10);
  if (fine) {                                       // out of sight under the closer grid, but for the line where the two meet (cliffs.js)
    const per = Math.round(fine.patch / step), own = (i, j) => { const a = Math.floor(i / per), b = Math.floor(j / per); return i >= 0 && j >= 0 && i < nx - 1 && j < nz - 1 && fine.of[b * fine.wide + a] > 0; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (own(i, j) && own(i - 1, j) && own(i, j - 1) && own(i - 1, j - 1)) tenths[j * nx + i] = Math.min(tenths[j * nx + i], 0) - 900;
  }
  const rows = Math.min(nz, Math.max(2, Math.floor(65535 / nx)));
  const indices = new Uint16Array((rows - 1) * (nx * 2 + 2) - 2);      // the last strip has nothing to join to
  let at = 0;
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < nx; i++) { indices[at++] = (j + 1) * nx + i; indices[at++] = j * nx + i; }
    if (j < rows - 2) {                             // the last vertex again, then the next strip's first
      indices[at++] = j * nx + nx - 1;
      indices[at++] = (j + 2) * nx;
    }
  }
  return { grid: [nx, nz, x0, z0, step], heights: tenths, rows, indices };
}

/// Cliffs where the high ground of a district ends in the sea (cliffs.js); `close`: the box one may stand in.
const edged = ({ terrain, water, greens }, close, levels) => cliffed(terrain, water, greens.filter(g => g.kind === 8 && g.ring.length > 2).map(g => g.ring), close, levels);

/// Places whose surroundings carry giant screens.
function focuses(city, pois) {
  if (city === 'tokyo') {
    return pois.filter(p => p.featured && /scramble|kabukicho|akihabara station|ikebukuro station|shibuya 109|yodobashi/i.test(p.name));
  }
  return city === 'newyork' ? pois.filter(p => /times square/i.test(p.name)) : [];
}

/// `walk`: for the Island Story, where one goes on foot; it answers the bridges over water as lines (`spans`) instead of drawing them.
/// `walk.plan`: a town with a plan of its streets has shops along them (shops.js); { plan, keep, fronts, area }.
/// `land`: instead of a town's file, a piece of the island cut out of its tiles (country.js).
function build(buffer, city, pois = [], profile = null, walk = false, land = null) {
  const look = profile || defaultProfile(city);
  islandAt = null;
  if (walk && land?.town?.terrain) edged(land.town, land.area);
  const district = land ? country(land) : parse(buffer), rock = walk && district.terrain && !land?.town ? edged(district, land ? land.level ? land.area : [land.cx - 500, land.cz - 500, land.cx + 500, land.cz + 500] : walk.area ? [walk.area.minX, walk.area.minZ, walk.area.maxX, walk.area.maxZ] : [-400, -400, 400, 400], [...walk.levels || [], ...clubShelves(land ? land.clubs : walk.clubs)]) : null;
  for (const ring of walk?.lawns || []) district.greens.push({ kind: 0, ring, bare: true });      // grass the map leaves out, with no tree in it
  const clubs = (land ? land.clubs : walk?.clubs) || []; if (clubs.length) clubGround(district, clubs);      // the great places of the story (clubhouse.js)
  const over = district.terrain?.fine && sheerOf(district.terrain);                         // the rock of a cliff: no street of the map crosses it and no house hangs from it
  if (over) { district.roads = district.roads.flatMap(r => ashore(r.points, over).map(points => ({ ...r, points }))); district.buildings = district.buildings.filter(b => b.landmark || !b.rings[0]?.length || !hanging(b.rings[0], over)); district.buildings.forEach((b, i) => { b.index = i; }); }
  const town = walk && walk.plan?.length ? walk : null; if (town) rankStreets(district.roads, town.plan);
  if (walk) district.buildings = offStreets(district);
  const all = district.buildings; if (town) variedHeights(all);
  const ground = groundFrom(district.terrain);
  if (walk && walk.land === 'scrub') district.greens = district.greens.filter(g => { if (g.kind !== 7) return true; const h = g.ring.map(p => ground(p[0], p[1])); return Math.max(...h) - Math.min(...h) < 0.6; });      // a pond on a slope is no water on dry ground
  const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, maxH: 0, maxGround: 0 };
  let sumX = 0, sumZ = 0, weight = 0;
  const survey = b => {
    b.rings = b.rings.filter(r => r.length >= 3);
    if (!b.rings.length) { b.ring = null; return; }
    b.rings = b.rings.map((r, i) => (signedArea(r) > 0) === (i === 0) ? r : r.slice().reverse());
    b.ring = b.rings[0];
    b.c = centroid(b.ring);
    b.box = orientedBox(b.ring);
    b.base = 0;
    b.low = 0;
    if (ground) {
      const under = b.ring.map(p => ground(p[0], p[1]));
      b.base = under.reduce((s, v) => s + v, 0) / under.length;
      b.low = Math.min(...under);
      bounds.maxGround = Math.max(bounds.maxGround, b.base);
    }
    const size = Math.min(4000, Math.abs(signedArea(b.ring)));
    sumX += b.c[0] * size; sumZ += b.c[1] * size; weight += size;
    for (const p of b.ring) {
      bounds.minX = Math.min(bounds.minX, p[0]); bounds.maxX = Math.max(bounds.maxX, p[0]);
      bounds.minZ = Math.min(bounds.minZ, p[1]); bounds.maxZ = Math.max(bounds.maxZ, p[1]);
    }
    bounds.maxH = Math.max(bounds.maxH, b.h + b.base);
  };
  all.forEach(survey);
  /// The floor of a shop: over the land everywhere, as far as a step or two up from the street allow.
  const level = b => { const s = b.shop; if (!s) return; let most = -Infinity; for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [s.wid / 2, s.wid / 2 - 2, s.wid / 2 - 4]) most = Math.max(most, ground(s.x + s.ux * u * s.len / 2 - s.uz * v, s.z + s.uz * u * s.len / 2 + s.ux * v)); s.base = b.base += Math.max(0, Math.min(0.6, most - 0.25 - b.base)); };
  if (city === BALI && walk) { largeHouses(all, district.greens); for (const b of all) if (b.grand) bounds.maxH = Math.max(bounds.maxH, b.h + b.base); }
  if (land) Object.assign(bounds, { minX: land.box[0], maxX: land.box[2], minZ: land.box[1], maxZ: land.box[3], maxH: Math.max(bounds.maxH, 12) });
  const close = land ? all.filter(b => !b.far) : all, lines = land ? district.roads.filter(r => r.points.some(([x, z], i) => { const [a, c] = r.points[Math.max(0, i - 1)]; return Math.min(x, a) < land.close[2] && Math.max(x, a) > land.close[0] && Math.min(z, c) < land.close[3] && Math.max(z, c) > land.close[1]; })) : district.roads;       // where one may get to: what is worth its details
  const rooms = [], ramps = [], yards = [], hung = town || clubs.length ? hangings() : null;                                        // the ground before the shops, down to the street
  if (town) { const first = all.length; yards.push(...shopRows({ ...town, roads: district.roads, buildings: all, water: district.water, greens: district.greens }).yards); all.slice(first).forEach(survey); if (ground) { all.slice(first).forEach(level); all.slice(0, first).forEach(level); for (const y of yards) {          // each forecourt from its floor down to the street
    const s = y.shop, at = (u, v) => ground(y.x + u * y.hl * y.ux - v * y.hw * y.uz, y.z + u * y.hl * y.uz + v * y.hw * y.ux); if (s?.base !== undefined) s.apron = y.tops = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, v]) => (v < 0 ? Math.max(s.base + 0.12, at(u, v) + 0.03) : at(u, v) + 0.12)); if (s) s.reach = y.hl;
  } } }

  // Tiles, so whatever is off screen is skipped (and each can number its vertices in 16 bits).
  const side = land ? 12 : 8;
  const tiles = Array.from({ length: side * side }, () => new Mesh());
  const cell = (v, low, high) => Math.max(0, Math.min(side - 1, Math.floor((v - low) / (high - low + 1) * side)));
  const tileAt = (x, z) => cell(x, bounds.minX, bounds.maxX) + side * cell(z, bounds.minZ, bounds.maxZ);
  const heights = new Float32Array(all.length), bases = new Float32Array(all.length);
  const starts = new Uint32Array(all.length + 1);
  const ranges = new Uint32Array(all.length * 3);
  const coords = [];
  const lit = focuses(city, pois);
  // street furniture and whatever else is small goes into its own, smaller tiles: it is only
  // drawn close to the camera
  const fine = land ? 14 : 10;
  const details = Array.from({ length: fine * fine }, () => new Mesh());
  const fineCell = (v, low, high) => Math.max(0, Math.min(fine - 1, Math.floor((v - low) / (high - low + 1) * fine)));
  const detailAt = (x, z) => fineCell(x, bounds.minX, bounds.maxX) + fine * fineCell(z, bounds.minZ, bounds.maxZ);
  const shopParts = new Map(), shopPart = (x, z) => { const k = Math.floor(x / 90) * 10007 + Math.floor(z / 90); return shopParts.get(k) || shopParts.set(k, new Mesh()).get(k); };
  const front = city === BALI ? baliFronts(lines) : null;
  const props = city === BALI ? islandProps(ground) : null, stock = hung ? islandProps(ground) : null;       // stock: what the shops are filled with (stock.js)
  const kit = makeKit();
  // Keep the original budget (the eligible buildings among the first 1600 in the
  // OSM file), but spread those candidates over the whole district.
  const eligibleKit = close.filter(canHostRoofKit);
  const kitTarget = land ? eligibleKit.length : Math.min(eligibleKit.length, all.slice(0, 1600).filter(canHostRoofKit).length);
  const kitStep = eligibleKit.length / Math.max(1, kitTarget);
  const kitChosen = new Set();
  for (let i = 0, at = 0; i < eligibleKit.length; i++) if (i >= at) { kitChosen.add(eligibleKit[i]); at += kitStep; }
  for (const b of all) {
    starts[b.index] = coords.length / 2;
    if (!b.ring) continue;
    const t = tileAt(b.c[0], b.c[1]);
    const mesh = tiles[t];
    const from = mesh.index.length;
    mesh.base = b.base;
    mesh.tint = null;
    b.ground = ground;
    if (b.base - b.low > (b.shop ? 0.04 : 0.5) && !(b.minH > 0) && b.landmark !== 25) {   // footing on a slope
      footing(mesh, b, ground);
    }
    if (b.shop) { const open = shopHouse(mesh, shopPart(...b.c), props, stock, b, hung, town.fronts); if (open) rooms.push(open); }
    else if (b.far) farHouse(mesh, b);
    else building(mesh, b, city, front && { props, front: front(b), paved: walk ? front.paved : null });
    if (kitChosen.has(b) && (!land || (b.key & 7) === 0)) populateRoofKit(kit, b, look, random(b.seed * 53 + (land ? b.key & 0xffff : b.index)));
    const near = !(b.flags & F.PART) && !b.landmark && b.h > 14 && b.h < 140 && b.style <= 1 &&
      lit.find(p => Math.hypot(p.x - b.c[0], p.z - b.c[1]) < 130);
    if (near) {
      const rnd = random(b.seed * 31 + b.index);
      if (rnd() < 0.7) screens(mesh, b, [near.x, near.z], rnd);
    }
    ranges.set([t, from, mesh.index.length - from], b.index * 3);
    heights[b.index] = b.h;
    bases[b.index] = b.base;
    if (b.landmark === 25) { heights[b.index] = 0; bases[b.index] = b.low - 10; }   // a walled yard, not a block
    for (const p of b.ring) coords.push(p[0], p[1]);
    starts[b.index + 1] = coords.length / 2;
  }
  for (let i = 1; i <= all.length; i++) if (starts[i] < starts[i - 1]) starts[i] = starts[i - 1];

  const flat = new Flat(ground, district.terrain);
  for (const kind of GREEN_ORDER) {
    for (const g of district.greens) {
      if (GREEN_KIND[g.kind] === kind && g.ring.length >= 3 && (!land || DRAWN.has(g.kind))) flat.polygon(g.ring, kind);
    }
  }
  for (const c of clubs) for (const [kind, rings] of [[G.PEDESTRIAN, c.lot ? null : c.paved], [G.BEACH, c.sand]]) for (const r of rings || []) flat.polygon(r.map(p => c.place.at(...p)), kind);
  for (const s of district.streams || []) flat.ribbon(s.points, s.half * 2, G.WATER);
  const decks = walk ? district.greens.filter(g => g.kind === 9 && g.ring.length > 2) : [], paved = decks.length ? points => offDecks(points, decks) : points => [points];      // a jetty is its own floor: no paving on its boards
  for (const r of district.roads) if (r.kind === 0) for (const p of paved(r.points)) flat.ribbon(p, ROAD_WIDTH[0], G.FOOTWAY);
  for (const r of district.roads) {
    if (r.kind >= 2 && r.kind <= 6) flat.ribbon(r.points, ROAD_WIDTH[r.kind] + 4.4, G.SIDEWALK);
  }
  flat.over = 0.01; for (const c of clubs) if (c.lot) for (const r of c.paved) flat.polygon(r.map(p => c.place.at(...p)), PARK_GROUND[c.ground]); flat.over = 0;          // a car park goes over the verge, up to the street
  for (const kind of [9, 1, 8, 2, 3, 4, 5, 6, 7]) {
    for (const r of district.roads) if (r.kind === kind) for (const p of paved(r.points)) flat.ribbon(p, ROAD_WIDTH[kind], ROAD_KIND[kind]);
  }
  for (const c of clubs) if (c.lot) { flat.over = 0.02; for (const r of parkDrives(c, district.roads, r => (r.plan ? r.plan.half : ROAD_WIDTH[r.kind] / 2))) flat.polygon(r, PARK_GROUND[c.ground]); flat.over = 0.035; for (const r of parkPaint(c)) flat.polygon(r.map(p => c.place.at(...p)), PAINT_KIND); flat.over = 0; }
  const scramble = city === 'tokyo' && pois.find(p => /scramble crossing/i.test(p.name));
  const junctions = city === BALI ? [] : paintCrossings(flat, district.roads, scramble && [scramble.x, scramble.z]);

  const standing = all.filter(b => b.ring), room = roads => { const all_ = occupancy(standing, [...roads, ...(district.streams || []), ...(land?.town?.roads || [])], [...district.water, ...(land?.town?.water || [])]), free = clubs.length ? clubFree(all_, clubs.map(c => c.place)) : all_, s = land?.sheet; return yards.length ? clearOf(free, yards) : s ? (x, z, margin) => !(x > s[0] && x < s[2] && z > s[1] && z < s[3]) && free(x, z, margin) : free; };
  const open = room(district.roads);
  const spans = walk ? [] : null, raised = bridges(tiles, tileAt, district.bridges, city, open, ground, district.roads, spans);
  const free = raised.length ? room([...district.roads, ...raised]) : open;
  // in Bali the pools come first, so that nothing is planted or parked in them
  const posts = city === BALI ? [] : null;                  // the lines on the ground nobody walks through (bali.js: feet)
  const pools = city === BALI ? [] : null;                  // where one can swim among the houses: middle, direction, half length, half width, the water's height
  const own = district.land?.level && walk ? keeping(free, walk.keep, district.greens.filter(g => g.kind === 11)) : free;      // a quarter drawn from the island's map: its places and its squares have no hedge or wall across them
  const clear = city === BALI
    ? baliPools({ tiles, tileAt, buildings: land ? standing.filter(b => !b.far) : standing, free: own, ground, props, posts, pools }) : free;
  const sheer = over;                                                                       // nothing is planted on the edge of a cliff but what holds on there (rockOf)
  const trees = plant(city, standing, district.roads, district.greens, sheer ? Object.assign((x, z, m) => !sheer(x, z) && clear(x, z, m), { edge: clear }) : clear, ground, district.land, walk && (land ? land.dry : walk.land === 'scrub'), rock?.rim, walk?.keep?.length ? keeping(() => true, walk.keep, []) : null);
  const own_ = [], lots = [], skins = []; for (const c of clubs) { const made = (c.lot ? parkYard : c.works ? monument : clubHouse)(c, { mesh: tiles[tileAt(c.x, c.z)], fine: shopPart(c.x, c.z), stock, hung, pools, trees: own_, posts, ground, works: (land || walk).works }); if (made.skins) skins.push(...made.skins); if (made.lot) { lots.push(made.lot); continue; } rooms.push(...made.rooms); ramps.push(...made.ramps); }
  const grove = own_.length ? new Float32Array([...trees, ...own_]) : trees;
  furnishKit(kit, lines, free, ground, look);
  furnish(details, detailAt, lines, junctions, free, ground, city, { tube, painted, M, ROAD_WIDTH, random, props, posts });
  const kerbMeshes = new Map();
  kerbs(kerbMeshes, detailAt, lines, ground, city, !!district.terrain);
  if (city === BALI) {
    const beaches = district.greens.filter(g => g.kind === 8 && g.ring.length >= 3);
    baliLife({
      tiles, tileAt, props, buildings: land ? standing.filter(b => !b.far) : standing, roads: lines, greens: district.greens,
      free: land ? (x, z, margin) => x > land.close[0] && x < land.close[2] && z > land.close[1] && z < land.close[3] && clear(x, z, margin) : clear, ground, bounds: land ? { minX: land.close[0], maxX: land.close[2], minZ: land.close[1], maxZ: land.close[3] } : bounds, near: baliNeighbours(standing),
      paddies: land ? true : !district.terrain, paddy: land && paddies(district.greens),
      beach: (x, z) => beaches.some(g => inRing(x, z, g.ring)),
      wet: wetness(district.water), posts, plan: !!town, fields: town && fieldsOff(clear, district.roads),
    });
    if (town) parkBefore(yards, props);
    if (walk) riprap(district.greens, district.water, props);
  }
  quays(tiles, tileAt, district.shores, city);
  const center = weight ? [sumX / weight, sumZ / weight] : [0, 0];

  // streets a visitor can be put down on
  const walkCoords = [], walkStarts = [0];
  for (const r of district.roads) {
    if (!(r.kind >= 1 && r.kind <= 5 || r.kind === 8) || r.points.length < 2) continue;
    for (const p of r.points) walkCoords.push(p[0], p[1]);
    walkStarts.push(walkCoords.length / 2);
  }
  // every line people and vehicles move along
  const lanes = [], laneStarts = [0], laneKinds = [], laneLift = [], laneDouble = [];
  for (const r of [...district.roads, ...raised]) {
    if ((r.kind > 8 && r.kind !== 10) || r.points.length < 2) continue;
    r.points.forEach((p, i) => { lanes.push(p[0], p[1]); laneLift.push(r.lift ? r.lift[i] : 0); });
    laneStarts.push(lanes.length / 2);
    laneKinds.push(r.kind);
    laneDouble.push(r.double ? 1 : 0);
  }

  const chunks = tiles.filter(m => m.n > 0);
  const remap = new Map();
  tiles.forEach((m, i) => { if (m.n > 0) remap.set(i, chunks.indexOf(m)); });
  for (let i = 0; i < all.length; i++) ranges[i * 3] = remap.get(ranges[i * 3]) || 0;

  // water as triangle fans: the renderer fills them by parity, so islands stay dry
  const waterPoints = [], waterRings = [0], waterBodies = [0];
  for (const rings of district.water) {
    for (const ring of rings) {
      for (const p of ring) waterPoints.push(p[0], p[1]);
      waterRings.push(waterPoints.length / 2);
    }
    waterBodies.push(waterRings.length - 1);
  }

  /// Positions (and the building's ground height) as 16-bit steps inside the mesh's own box: 24 bytes a vertex
  /// instead of 32. The renderer turns a step back into metres with `origin` and `scale`.
  const packed = m => {
    const n = m.n, words = n * 8, f = new Float32Array(m.buffer, 0, words), w = new Uint32Array(m.buffer, 0, words);
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let o = 0; o < words; o += 8) {
      const x = f[o], y = f[o + 1], z = f[o + 2], g = f[o + 7];
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (g < y0) y0 = g; if (g > y1) y1 = g;
    }
    const out = new ArrayBuffer(n * 24), u16 = new Uint16Array(out), d32 = new Uint32Array(out);
    if (n === 0) { x0 = y0 = z0 = 0; x1 = y1 = z1 = 1; }
    const sx = Math.max(x1 - x0, 0.001) / 65535, sy = Math.max(y1 - y0, 0.001) / 65535, sz = Math.max(z1 - z0, 0.001) / 65535;
    const ix = 1 / sx, iy = 1 / sy, iz = 1 / sz;
    for (let i = 0, o = 0, p = 0, q = 0; i < n; i++, o += 8, p += 12, q += 6) {
      u16[p] = (f[o] - x0) * ix + 0.5;
      u16[p + 1] = (f[o + 1] - y0) * iy + 0.5;
      u16[p + 2] = (f[o + 2] - z0) * iz + 0.5;
      u16[p + 3] = (f[o + 7] - y0) * iy + 0.5;
      d32[q + 2] = w[o + 3]; d32[q + 3] = w[o + 4]; d32[q + 4] = w[o + 5]; d32[q + 5] = w[o + 6];   // normal and material, uv, info, colour
    }
    // 16-bit indices when the block is small enough to be numbered with them
    return { vertices: out, indices: n <= 65536 ? new Uint16Array(m.index) : new Uint32Array(m.index),
             min: m.min, max: m.max, origin: [x0, y0, z0], scale: [sx, sy, sz] };
  };
  return {
    chunks: chunks.map(packed),
    details: [...details.filter(m => m.n > 0).map(packed), ...[...shopParts.values()].filter(m => m.n > 0).map(m => ({ ...packed(m), reach: 110, flat: true })), ...skins.flatMap(s => [{ ...packed(s.near), reach: s.reach, solid: true }, { ...packed(s.far), from: s.reach, reach: s.seen, solid: true }])],
    ...(clubs.length && { lots, ledges: clubLedges(clubs), rooms, ramps, stock: stock.pack(), boards: hung.pack() }),
    ...(town && { yards: yards.map(({ x, z, ux, uz, hl, hw, tops }) => [x, z, ux, uz, hl, hw, ...(tops || [])]), rooms, stock: stock.pack(), boards: hung.pack(), urban: builtUpStrips(district.roads) }),
    kerbs: [...kerbMeshes.values()].filter(m => m.n > 0).map(packed),
    ground: flat.pack(),
    terrain: district.terrain,
    relief: district.terrain && !land?.town ? reliefGrid(district.terrain) : null,
    ...(rock && { rock, closer: closer(district.terrain) }),
    water: { points: new Float32Array(waterPoints), rings: new Uint32Array(waterRings), bodies: new Uint32Array(waterBodies),
             quays: district.shores.length > 0 },
    trees: grove,
    props: props ? props.pack() : {},
    posts: new Float32Array(posts || []),
    pools: new Float32Array(pools || []),
    kit: kit.pack(walk ? ['cable'] : []),                 // on foot, one sees that those hang from nothing: the poles have wires of their own (furniture.js)
    lanes: { coords: new Float32Array(lanes), starts: new Uint32Array(laneStarts), kinds: new Uint8Array(laneKinds),
             lift: new Float32Array(laneLift), double: new Uint8Array(laneDouble) },
    pick: { heights, bases, starts, ranges, coords: new Float32Array(coords) },
    walk: { coords: new Float32Array(walkCoords), starts: new Uint32Array(walkStarts) },
    signals: new Float32Array(furnish.signals || []),        // where furnish put the signals
    center,
    bounds,
    ...(spans && { spans }), ...(land && { cover: district.cover, marks: district.marks, names: roadNames(district.roads), sea: district.sea }),
    ...(walk && { land: landOf(district.greens), decks: [...decks.map(g => g.ring), ...clubLedges(clubs)] }),        // what grows where, for the story's map (chart.js); the jetties one walks out on (coast.js)
    openOn: look.signature?.openOnTemple ? nearestTemple(standing, center) : null,
  };
}

/// Fields, woods, parks and beaches as flat lists: { points, starts, kinds }, a kind being the index in GREEN_KIND.
function landOf(greens) {
  const points = [], starts = [0], kinds = [];
  for (const g of greens) {
    if (g.ring.length < 3) continue;
    for (const p of g.ring) points.push(p[0], p[1]);
    starts.push(points.length / 2); kinds.push(g.kind);
  }
  return { points: new Float32Array(points), starts: new Uint32Array(starts), kinds: new Uint8Array(kinds) };
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof window === 'undefined') {
  self.onmessage = event => {
    const { id, buffer, city, pois, profile, walk, land } = event.data;
    try {
      if (land?.town) land.town = parse(land.town);          // the country round a town: all but the town
      const out = build(buffer, city, pois, profile, walk, land);
      const transfer = [out.trees.buffer,
                        out.pick.heights.buffer, out.pick.bases.buffer, out.pick.starts.buffer,
                        out.pick.ranges.buffer, out.pick.coords.buffer, out.walk.coords.buffer,
                        out.walk.starts.buffer, out.lanes.coords.buffer, out.lanes.starts.buffer,
                        out.lanes.kinds.buffer, out.lanes.lift.buffer, out.lanes.double.buffer, out.signals.buffer,
                        out.water.points.buffer, out.water.rings.buffer,
                        out.water.bodies.buffer];
      for (const c of [...out.chunks, ...out.details, ...out.kerbs]) transfer.push(c.vertices, c.indices.buffer);
      for (const list of Object.values(out.props)) transfer.push(list.buffer);
      for (const list of Object.values(out.kit)) transfer.push(list.buffer);
      if (out.cover) transfer.push(out.cover.map.buffer);
      if (out.relief) transfer.push(out.relief.heights.buffer, out.relief.indices.buffer);
      if (out.rock) for (const piece of [...out.rock, out.closer]) transfer.push(piece.vertices, piece.indices.buffer);
      for (const part of out.ground.parts) transfer.push(part.vertices, part.indices.buffer);
      self.postMessage({ id, district: out }, transfer);
    } catch (error) {
      self.postMessage({ id, error: String(error && error.stack || error) });
    }
  };
  self.postMessage({ ready: true });                               // all its parts are here (steady.js)
} else if (typeof module !== 'undefined') {
  module.exports = { build, parse, triangulate, signedArea, orientedBox, bridged, inset };
}
