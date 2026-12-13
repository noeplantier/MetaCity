// Turns a district's compact binary (tools/build_web_data.py) into GPU-ready meshes, off the
// main thread: extruded buildings with their roofs, landmark shapes, ground layers and trees.
'use strict';

const STRIDE = 24;   // f32 position x3, i8 normal x3 + material, i16 uv x2, u8 seed/style/cols/flags

// Materials, shared with the shaders in renderer.js.
const M = {
  WALL: 0, FLAT: 1, TILE: 2, ZINC: 3, EQUIPMENT: 4, WOOD: 5, GLASS: 6, GHERKIN: 7, WHITE: 8,
  VERMILION: 9, TEMPLE_ROOF: 10, LANTERN: 11, CLOCK: 12, LEAD: 13, STEEL: 14, STONE: 15,
  THATCH: 16, BEACON: 17, SIGN: 18, BRACED: 19, GOTHIC: 20,
};

const STYLE = {
  modernGlass: 0, modernConcrete: 1, colonial: 2, government: 3, religious: 4, balinese: 5,
  javanese: 6, haussmannien: 7, medieval: 8, bordelaisClassical: 9, londonBrick: 10,
  madrileno: 11, romanOchre: 12, nycBrick: 13, laStucco: 14,
};

// Window spacing along a facade, per style. The fragment shader uses the same table.
const SPACING = [1.6, 2.8, 2.6, 3.0, 3.2, 3.6, 3.2, 2.4, 2.4, 2.5, 2.4, 2.5, 2.6, 2.2, 3.0];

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
// (dz, -dx) the outward normal of each edge.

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

function turn(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

/// Ear clipping. Returns index triples with the same (positive) orientation as the ring.
function triangulate(ring) {
  const order = ring.map((_, i) => i);
  if (signedArea(ring) < 0) order.reverse();
  const out = [];
  while (order.length > 3) {
    let cut = -1;
    for (let i = 0; i < order.length && cut < 0; i++) {
      const a = ring[order[(i + order.length - 1) % order.length]];
      const b = ring[order[i]];
      const c = ring[order[(i + 1) % order.length]];
      if (turn(a, b, c) <= 1e-6) continue;
      let blocked = false;
      for (const j of order) {
        const p = ring[j];
        if (p === a || p === b || p === c) continue;
        if (turn(a, b, p) > 0 && turn(b, c, p) > 0 && turn(c, a, p) > 0) { blocked = true; break; }
      }
      if (!blocked) cut = i;
    }
    if (cut < 0) { order.splice(0, 1); continue; }   // degenerate ring: drop a point and go on
    out.push(order[(cut + order.length - 1) % order.length], order[cut], order[(cut + 1) % order.length]);
    order.splice(cut, 1);
  }
  if (order.length === 3) out.push(order[0], order[1], order[2]);
  return out;
}

function scaled(ring, c, s) {
  return ring.map(p => [c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s]);
}

/// Moves every edge inward by d. Returns null when the shape would fold over itself.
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
  return signedArea(out) > 0 ? out : null;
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

function circle(cx, cz, r, sides) {
  const out = [];
  for (let i = 0; i < sides; i++) {
    const a = i / sides * Math.PI * 2;
    out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return oriented(out);
}

// ---------------------------------------------------------------------------------- mesh

class Mesh {
  constructor() {
    this.capacity = 0;
    this.n = 0;
    this.index = [];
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
    const o = this.n * STRIDE;
    this.f32[o / 4] = x; this.f32[o / 4 + 1] = y; this.f32[o / 4 + 2] = z;
    this.i8[o + 12] = Math.round(nx * 127); this.i8[o + 13] = Math.round(ny * 127);
    this.i8[o + 14] = Math.round(nz * 127); this.i8[o + 15] = mat;
    this.i16[o / 2 + 8] = Math.max(-32767, Math.min(32767, Math.round(u * 20)));
    this.i16[o / 2 + 9] = Math.max(-32767, Math.min(32767, Math.round(v * 20)));
    this.u8[o + 20] = info.seed; this.u8[o + 21] = info.style;
    this.u8[o + 22] = info.cols || 0; this.u8[o + 23] = info.flags || 0;
    const min = this.min, max = this.max;
    if (x < min[0]) min[0] = x; if (x > max[0]) max[0] = x;
    if (y < min[1]) min[1] = y; if (y > max[1]) max[1] = y;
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

  /// Vertical walls around a positive-area ring. uv: metres from the middle of the edge, and
  /// metres below the top of the wall.
  walls(ring, y0, y1, mat, info, spacing) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      if (l < 0.05) continue;
      const step = spacing || SPACING[info.style];
      const edge = { seed: info.seed, style: info.style, flags: info.flags,
                     cols: Math.max(0, Math.min(255, Math.floor((l - 0.7) / step))) };
      this.face([[b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]]],
                mat, edge, [dz, 0, -dx],
                [[l / 2, y0 - y1], [-l / 2, y0 - y1], [-l / 2, 0], [l / 2, 0]]);
    }
  }

  cap(ring, y, mat, info) {
    const triangles = triangulate(ring);
    const first = this.n;
    for (const p of ring) this.vertex(p[0], y, p[1], 0, 1, 0, mat, 0, 0, info);
    // positive area in (x, z) is clockwise seen from above, so each triangle is emitted reversed
    for (let i = 0; i < triangles.length; i += 3) {
      this.index.push(first + triangles[i], first + triangles[i + 2], first + triangles[i + 1]);
    }
  }

  prism(ring, y0, y1, wall, roof, info, spacing) {
    this.walls(ring, y0, y1, wall, info, spacing);
    this.cap(ring, y1, roof, info);
  }

  /// Sloped sides from one ring to another with the same number of points (roofs, tapers).
  loft(low, y0, high, y1, mat, info) {
    const c = centroid(low);
    let run = 0;
    for (let i = 0; i < low.length; i++) {
      const j = (i + 1) % low.length;
      const a = low[i], b = low[j], d = high[i], e = high[j];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const rise = Math.hypot(y1 - y0, Math.hypot((d[0] + e[0] - a[0] - b[0]) / 2, (d[1] + e[1] - a[1] - b[1]) / 2));
      const out = [(a[0] + b[0]) / 2 - c[0], 0.01, (a[1] + b[1]) / 2 - c[1]];
      if (y1 > y0) out[1] = l * 0.2;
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

function mansard(mesh, ring, y, info) {
  for (const depth of [1.1, 0.6]) {
    const top = inset(ring, depth);
    if (top) {
      mesh.loft(ring, y, top, y + 2.5, M.ZINC, info);
      const peak = inset(top, depth * 0.9);
      if (peak) { mesh.loft(top, y + 2.5, peak, y + 3.1, M.ZINC, info); mesh.cap(peak, y + 3.1, M.ZINC, info); }
      else mesh.cap(top, y + 2.5, M.ZINC, info);
      return;
    }
  }
  mesh.cap(ring, y, M.ZINC, info);
}

/// Low wall around a flat roof, so it reads as a roof from above.
function parapet(mesh, ring, y, height, info) {
  mesh.walls(ring, y, y + height, M.STONE, info);
  mesh.walls(ring.slice().reverse(), y, y + height, M.STONE, info);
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

  4(mesh, b, info) {            // Elizabeth Tower
    const [cx, cz] = b.c;
    const stone = { ...info, style: STYLE.colonial };
    mesh.walls(rect(cx, cz, 12.5, 12.5), 0, 58, M.WALL, stone, 2.4);
    mesh.box(cx, cz, 14.5, 14.5, 58, 70, M.STONE, stone);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cx + dx * 7.35, z = cz + dz * 7.35, sx = -dz * 4.6, sz = dx * 4.6;
      mesh.face([[x - sx, 59.4, z - sz], [x + sx, 59.4, z + sz], [x + sx, 68.6, z + sz], [x - sx, 68.6, z - sz]],
                M.CLOCK, info, [dx, 0, dz], [[-1, -1], [1, -1], [1, 1], [-1, 1]]);
    }
    mesh.box(cx, cz, 12, 12, 70, 76, M.WALL, stone);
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

  17(mesh, b, info) {           // Scramble Square: tower with its open roof deck
    const { ring, c, h } = b;
    mesh.walls(ring, 0, h, M.GLASS, info);
    mesh.cap(ring, h, M.EQUIPMENT, info);
    parapet(mesh, scaled(ring, c, 0.97), h, 4, info);
    mesh.lathe(c[0], c[1], [[9, h + 0.3], [9, h + 1.2]], 24, M.STEEL, info);
  },

  18(mesh, b, info) { temple(mesh, b.ring, b.h, info); },
};

// ---------------------------------------------------------------------------------- buildings

const JAPAN = 'tokyo', BALI = 'denpasar';

function building(mesh, b, city) {
  const { ring, h, style, seed } = b;
  const info = { seed, style, flags: 0 };
  const rnd = random(seed * 131 + Math.round(b.c[0] * 7 + b.c[1] * 13));
  if (b.landmark && LANDMARKS[b.landmark] && b.box) {
    LANDMARKS[b.landmark](mesh, b, info);
    return;
  }
  const box = b.box;
  const size = Math.abs(signedArea(ring));
  if (!box) { mesh.prism(ring, 0, h, M.WALL, M.FLAT, info); return; }

  if (style === STYLE.religious) {
    if (city === JAPAN) { temple(mesh, ring, h, info); return; }
    if (city === BALI) {
      if (size < 60) { meru(mesh, b.c, Math.min(2.4, h * 0.4), info, rnd); return; }
      mesh.walls(ring, 0, h * 0.55, M.STONE, info);
      pitched(mesh, ring, h * 0.55, 0.95, 3.5, 0.9, M.THATCH, info);
      return;
    }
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

  if (style === STYLE.balinese || style === STYLE.javanese ||
      (style === STYLE.colonial && city === BALI)) {
    const eave = Math.max(2.4, h * 0.68);
    info.flags = 1;
    mesh.walls(ring, 0, eave, M.WALL, info);
    const thatched = size < 45 && rnd() < 0.5;
    pitched(mesh, ring, eave, 0.78, 3.6, 0.75, thatched ? M.THATCH : M.TILE, info);
    return;
  }

  if (style === STYLE.colonial && city === JAPAN) {
    const eave = Math.max(2.6, h * 0.72);
    info.flags = 1;
    mesh.walls(ring, 0, eave, M.WALL, info);
    pitched(mesh, ring, eave, 0.55, 3.0, 0.7, M.TEMPLE_ROOF, info);
    return;
  }

  if (style === STYLE.colonial || style === STYLE.medieval || style === STYLE.bordelaisClassical ||
      style === STYLE.romanOchre || style === STYLE.laStucco) {
    const eave = Math.max(2.8, h - 2);
    mesh.walls(ring, 0, eave, M.WALL, info);
    pitched(mesh, ring, eave, 0.62, 3.6, 0.3, M.TILE, info);
    return;
  }

  if (style === STYLE.haussmannien && h >= 9) {
    const eave = h - 2.6;
    info.flags = 1;
    mesh.walls(ring, 0, eave, M.WALL, info);
    parapet(mesh, ring, eave - 0.05, 0.35, info);
    mansard(mesh, ring, eave, info);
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
    pitched(mesh, ring, eave, 0.5, 4.5, 0.2, M.ZINC, info);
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
  mesh.cap(ring, h, M.FLAT, info);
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
  if (city === JAPAN && h > 11 && h < 55 && style !== STYLE.government && rnd() < 0.3) {
    // the vertical shop sign that runs up one corner of a Tokyo block
    let longest = 0, length = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (l > length) { length = l; longest = i; }
    }
    if (length > 5) {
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
  }
}

// ---------------------------------------------------------------------------------- ground

// Kinds understood by the ground shader, in painting order.
const G = {
  SIDEWALK: 0, PARK: 1, FOREST: 2, SCRUB: 3, MEADOW: 4, FARM: 5, ORCHARD: 6, ALLOTMENT: 7,
  WATER: 8, BEACH: 9, FOOTWAY: 10, SERVICE: 11, STREET: 12, TERTIARY: 13, SECONDARY: 14,
  PRIMARY: 15, TRUNK: 16, MOTORWAY: 17, PEDESTRIAN: 18,
};
const GREEN_KIND = [G.PARK, G.FOREST, G.SCRUB, G.MEADOW, G.FARM, G.ORCHARD, G.ALLOTMENT, G.WATER, G.BEACH];
const GREEN_ORDER = [G.BEACH, G.FARM, G.MEADOW, G.PARK, G.FOREST, G.SCRUB, G.ORCHARD, G.ALLOTMENT, G.WATER];
const ROAD_KIND = [G.FOOTWAY, G.SERVICE, G.STREET, G.TERTIARY, G.SECONDARY, G.PRIMARY, G.TRUNK, G.MOTORWAY, G.PEDESTRIAN];
const ROAD_WIDTH = [1.8, 3.8, 6.5, 8.5, 10.5, 13, 14, 15, 5.5];

class Flat {
  constructor() { this.data = []; this.index = []; this.n = 0; }

  vertex(x, z, u, v, kind) {
    this.data.push(x, 0, z, u, v, kind);
    return this.n++;
  }

  ribbon(points, width, kind) {
    const half = width / 2;
    let run = 0, first = this.n, placed = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i], a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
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
    const triangles = triangulate(ring), first = this.n;
    for (const p of ring) this.vertex(p[0], p[1], p[0], p[1], kind);
    for (const t of triangles) this.index.push(first + t);
  }

  pack() {
    const buffer = new ArrayBuffer(this.n * 24);
    const f32 = new Float32Array(buffer), u8 = new Uint8Array(buffer);
    for (let i = 0; i < this.n; i++) {
      f32.set(this.data.slice(i * 6, i * 6 + 5), i * 6);
      u8[i * 24 + 20] = this.data[i * 6 + 5];
    }
    return { vertices: buffer, indices: new Uint32Array(this.index) };
  }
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

function plant(city, buildings, roads, greens, bounds) {
  const trees = [];
  const rnd = random(911);
  const solid = new Grid(40), lanes = new Grid(40);
  for (const b of buildings) {
    const xs = b.ring.map(p => p[0]), zs = b.ring.map(p => p[1]);
    solid.add(b.ring, Math.min(...xs) - 2, Math.min(...zs) - 2, Math.max(...xs) + 2, Math.max(...zs) + 2);
  }
  for (const r of roads) {
    const half = ROAD_WIDTH[r.kind] / 2;
    for (let i = 0; i < r.points.length - 1; i++) {
      const a = r.points[i], b = r.points[i + 1];
      lanes.add({ a, b, half }, Math.min(a[0], b[0]) - half - 2, Math.min(a[1], b[1]) - half - 2,
                Math.max(a[0], b[0]) + half + 2, Math.max(a[1], b[1]) + half + 2);
    }
  }
  const free = (x, z, margin) =>
    !solid.at(x, z).some(ring => inRing(x, z, ring)) &&
    !lanes.at(x, z).some(s => segmentDistance(x, z, s.a, s.b) < s.half + margin);
  const bali = city === BALI;
  const add = (x, z, type, size) => trees.push(x, z, size, rnd() * Math.PI * 2, type, rnd());

  // parks and woods
  const cap = 6000;
  for (const g of greens) {
    if (g.kind === 7 || g.kind === 8 || g.kind === 4) continue;   // water, beach, farmland
    const xs = g.ring.map(p => p[0]), zs = g.ring.map(p => p[1]);
    const gap = g.kind === 1 ? 7.5 : g.kind === 3 ? 18 : 10.5;
    for (let x = Math.min(...xs); x < Math.max(...xs) && trees.length / 6 < cap; x += gap) {
      for (let z = Math.min(...zs); z < Math.max(...zs) && trees.length / 6 < cap; z += gap) {
        const px = x + (rnd() - 0.5) * gap * 0.8, pz = z + (rnd() - 0.5) * gap * 0.8;
        if (inRing(px, pz, g.ring) && free(px, pz, 1)) {
          add(px, pz, bali && rnd() < 0.55 ? 1 : (g.kind === 1 && rnd() < 0.35 ? 2 : 0), 0.7 + rnd() * 0.6);
        }
      }
    }
  }
  // trees along the avenues
  const street = trees.length / 6 + 3500;
  for (const r of roads) {
    if (r.kind < 3 || r.kind > 5) continue;
    const off = ROAD_WIDTH[r.kind] / 2 + 1.6;
    let carry = 6;
    for (let i = 0; i < r.points.length - 1 && trees.length / 6 < street; i++) {
      const a = r.points[i], b = r.points[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.1) continue;
      const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
      for (; carry < l; carry += 15) {
        for (const side of [off, -off]) {
          const x = a[0] + dx * carry - dz * side, z = a[1] + dz * carry + dx * side;
          if (free(x, z, 0.3)) add(x, z, bali ? 1 : 0, 0.62 + rnd() * 0.25);
        }
      }
      carry -= l;
    }
  }
  // Bali grows palms in every yard
  if (bali) {
    for (let tries = 0, planted = 0; tries < 14000 && planted < 3800; tries++) {
      const b = buildings[Math.floor(rnd() * buildings.length)];
      if (!b) break;
      const x = b.c[0] + (rnd() - 0.5) * 34, z = b.c[1] + (rnd() - 0.5) * 34;
      if (free(x, z, 1.5)) { add(x, z, rnd() < 0.75 ? 1 : 0, 0.65 + rnd() * 0.55); planted++; }
    }
  }
  return new Float32Array(trees);
}

// ---------------------------------------------------------------------------------- district

function parse(buffer) {
  const view = new DataView(buffer);
  if (view.getUint32(0, false) !== 0x4d434431) throw new Error('Not a district file');
  const counts = [view.getUint32(4, true), view.getUint32(8, true), view.getUint32(12, true)];
  const scale = view.getFloat32(16, true);
  let o = 20;
  const points = () => {
    const n = view.getUint16(o, true); o += 2;
    const out = [];
    for (let i = 0; i < n; i++, o += 4) {
      const p = [view.getInt16(o, true) * scale, view.getInt16(o + 2, true) * scale];
      const last = out[out.length - 1];
      if (!last || Math.abs(last[0] - p[0]) + Math.abs(last[1] - p[1]) > 0.05) out.push(p);
    }
    return out;
  };
  const buildings = [], roads = [], greens = [];
  for (let i = 0; i < counts[0]; i++) {
    const style = view.getUint8(o), seed = view.getUint8(o + 1);
    const h = view.getUint16(o + 2, true) / 10, landmark = view.getUint8(o + 4);
    o += 6;
    buildings.push({ style, seed, h, landmark, ring: points(), index: i });
  }
  for (let i = 0; i < counts[1]; i++) {
    const kind = view.getUint8(o); o += 2;
    roads.push({ kind, points: points() });
  }
  for (let i = 0; i < counts[2]; i++) {
    const kind = view.getUint8(o); o += 2;
    greens.push({ kind, ring: points() });
  }
  return { buildings, roads, greens };
}

function build(buffer, city) {
  const district = parse(buffer);
  const all = district.buildings;
  const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, maxH: 0 };
  let sumX = 0, sumZ = 0, weight = 0;
  for (const b of all) {
    b.ring = b.ring.length >= 3 ? oriented(b.ring) : null;
    if (!b.ring) continue;
    b.c = centroid(b.ring);
    b.box = orientedBox(b.ring);
    const size = Math.min(4000, Math.abs(signedArea(b.ring)));
    sumX += b.c[0] * size; sumZ += b.c[1] * size; weight += size;
    for (const p of b.ring) {
      bounds.minX = Math.min(bounds.minX, p[0]); bounds.maxX = Math.max(bounds.maxX, p[0]);
      bounds.minZ = Math.min(bounds.minZ, p[1]); bounds.maxZ = Math.max(bounds.maxZ, p[1]);
    }
    bounds.maxH = Math.max(bounds.maxH, b.h);
  }

  // Sixteen tiles, so whatever is off screen is skipped.
  const side = 4;
  const tiles = Array.from({ length: side * side }, () => new Mesh());
  const cell = (v, low, high) => Math.max(0, Math.min(side - 1, Math.floor((v - low) / (high - low + 1) * side)));
  const heights = new Float32Array(all.length);
  const starts = new Uint32Array(all.length + 1);
  const ranges = new Uint32Array(all.length * 3);
  const coords = [];
  for (const b of all) {
    starts[b.index] = coords.length / 2;
    if (!b.ring) continue;
    const t = cell(b.c[0], bounds.minX, bounds.maxX) + side * cell(b.c[1], bounds.minZ, bounds.maxZ);
    const mesh = tiles[t];
    const from = mesh.index.length;
    building(mesh, b, city);
    ranges.set([t, from, mesh.index.length - from], b.index * 3);
    heights[b.index] = b.h;
    for (const p of b.ring) coords.push(p[0], p[1]);
    starts[b.index + 1] = coords.length / 2;
  }
  for (let i = 1; i <= all.length; i++) if (starts[i] < starts[i - 1]) starts[i] = starts[i - 1];

  const flat = new Flat();
  for (const kind of GREEN_ORDER) {
    for (const g of district.greens) {
      if (GREEN_KIND[g.kind] === kind && g.ring.length >= 3) flat.polygon(g.ring, kind);
    }
  }
  for (const r of district.roads) if (r.kind === 0) flat.ribbon(r.points, ROAD_WIDTH[0], G.FOOTWAY);
  for (const r of district.roads) {
    if (r.kind >= 2 && r.kind <= 6) flat.ribbon(r.points, ROAD_WIDTH[r.kind] + 4.4, G.SIDEWALK);
  }
  for (const kind of [1, 8, 2, 3, 4, 5, 6, 7]) {
    for (const r of district.roads) if (r.kind === kind) flat.ribbon(r.points, ROAD_WIDTH[kind], ROAD_KIND[kind]);
  }

  const trees = plant(city, all.filter(b => b.ring), district.roads, district.greens, bounds);

  // streets a visitor can be put down on
  const walkCoords = [], walkStarts = [0];
  for (const r of district.roads) {
    if (!(r.kind >= 1 && r.kind <= 5 || r.kind === 8) || r.points.length < 2) continue;
    for (const p of r.points) walkCoords.push(p[0], p[1]);
    walkStarts.push(walkCoords.length / 2);
  }
  const chunks = tiles.filter(m => m.n > 0);
  const remap = new Map();
  tiles.forEach((m, i) => { if (m.n > 0) remap.set(i, chunks.indexOf(m)); });
  for (let i = 0; i < all.length; i++) ranges[i * 3] = remap.get(ranges[i * 3]) || 0;

  return {
    chunks: chunks.map(m => ({ vertices: m.buffer.slice(0, m.n * STRIDE), indices: new Uint32Array(m.index),
                              min: m.min, max: m.max })),
    ground: flat.pack(),
    trees,
    pick: { heights, starts, ranges, coords: new Float32Array(coords) },
    walk: { coords: new Float32Array(walkCoords), starts: new Uint32Array(walkStarts) },
    center: weight ? [sumX / weight, sumZ / weight] : [0, 0],
    bounds,
  };
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof window === 'undefined') {
  self.onmessage = event => {
    const { id, buffer, city } = event.data;
    try {
      const out = build(buffer, city);
      const transfer = [out.ground.vertices, out.ground.indices.buffer, out.trees.buffer,
                        out.pick.heights.buffer, out.pick.starts.buffer, out.pick.ranges.buffer,
                        out.pick.coords.buffer, out.walk.coords.buffer, out.walk.starts.buffer];
      for (const c of out.chunks) transfer.push(c.vertices, c.indices.buffer);
      self.postMessage({ id, district: out }, transfer);
    } catch (error) {
      self.postMessage({ id, error: String(error && error.stack || error) });
    }
  };
} else if (typeof module !== 'undefined') {
  module.exports = { build, parse, triangulate, signedArea, orientedBox };
}
