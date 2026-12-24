// Island Story: where the sea is, whichever way a town's coast faces. A town says it in its city.json (`coast`): either a
// measured `line` of [z, x] points with the sea to its west, or `sea`, one point of the open water; the shore is then found
// in the district's own water (OpenStreetMap), and a river that runs into it is left out. Everything that needs the sea
// asks here: the swell and the foam (field.js), the wet sand under the wheels (drive.js), how far one may walk (story.js).
// A coast may lie behind a reef (`reef`, metres out): the swell breaks there and the water before the beach is a calm lagoon.
// `Inland` is the rest of the water, rivers and ponds: nobody walks on them, but for the streets that cross.

/// The way to the open sea, as [x, z], from a coast that faces so.
const HALF = Math.SQRT1_2;
export const OPEN = { west: [-1, 0], south: [0, 1], east: [1, 0], north: [0, -1], southwest: [-HALF, HALF], southeast: [HALF, HALF], northeast: [HALF, -HALF], northwest: [-HALF, -HALF] };
/// Behind a reef the sea's distance is written with longer steps past `KNEE` metres, so that the map reaches beyond the reef.
export const KNEE = 135, FAR_STEP = 9;
const CELL = 4, PAD = 170, NARROW = 14, SURF = 8;             // metres: a step of the map of the shore; round the town; half the width under which water is a river; how near the sea one walks
const PIER = 1.05;                                             // half the width of the way on top of a groyne, metres
const PAINTED = [0.62, 0.55, 0.45];                            // the grey-brown sand the ground is painted with (renderer.js)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/// The x of a measured shoreline at depth z.
export function shoreX(line, z) {
  for (let i = 1; i < line.length; i++) {
    if (z <= line[i][0]) { const t = clamp((z - line[i - 1][0]) / (line[i][0] - line[i - 1][0]), 0, 1); return line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t; }
  }
  return line[line.length - 1][1];
}

/// For each cell of a grid, how many cells away the nearest one marked in `on` is (Felzenszwalb and Huttenlocher's two passes).
export function distances(on, w, h) {
  const far = 1e9, out = new Float64Array(w * h), n = Math.max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const pass = (from, step, count) => {
    for (let i = 0; i < count; i++) f[i] = out[from + i * step];
    let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < count; q++) {
      let s; do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * (q - p)); } while (s <= z[k] && --k >= 0);
      v[++k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < count; q++) { while (z[k + 1] < q) k++; out[from + q * step] = (q - v[k]) ** 2 + f[v[k]]; }
  };
  for (let i = 0; i < out.length; i++) out[i] = on[i] ? 0 : far;
  for (let x = 0; x < w; x++) pass(x, w, h);
  for (let y = 0; y < h; y++) pass(y * w, 1, w);
  for (let i = 0; i < out.length; i++) out[i] = Math.sqrt(out[i]);
  return out;
}

/// The cells of a grid whose middle lies in the water: `w` by `h` of them, `cell` metres wide, from (x0, z0). Row by row, where
/// the outlines cross it: in and out by turns.
export function flooded({ points, rings }, x0, z0, w, h, cell) {
  const wet = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) {
    const z = z0 + (j + 0.5) * cell, cuts = [];
    for (let r = 0; r < rings.length; r++) for (let k = rings[r], e = r + 1 < rings.length ? rings[r + 1] : points.length / 2, p = e - 1; k < e; p = k++) {
      const za = points[k * 2 + 1], zb = points[p * 2 + 1];
      if ((za > z) !== (zb > z)) cuts.push((points[p * 2] - points[k * 2]) * (z - za) / (zb - za) + points[k * 2]);
    }
    cuts.sort((a, b) => a - b);
    for (let c = 0; c + 1 < cuts.length; c += 2) for (let i = Math.max(0, Math.ceil((cuts[c] - x0) / cell - 0.5)), to = Math.min(w - 1, Math.floor((cuts[c + 1] - x0) / cell - 0.5)); i <= to; i++) wet[j * w + i] = 1;
  }
  return wet;
}

/// Whether (x, z) lies in the water.
export function inWater({ points, rings }, x, z) {
  let wet = false;
  for (let r = 0; r < rings.length; r++) for (let k = rings[r], e = r + 1 < rings.length ? rings[r + 1] : points.length / 2, p = e - 1; k < e; p = k++) {
    const za = points[k * 2 + 1], zb = points[p * 2 + 1];
    if ((za > z) !== (zb > z) && x < (points[p * 2] - points[k * 2]) * (z - za) / (zb - za) + points[k * 2]) wet = !wet;
  }
  return wet;
}

export class Inland {
  /// `area`: where one may walk; `streets`: the lines that cross, { points: [[x, z], ...], kind }; `wide`: metres of each kind.
  constructor(area, water, streets = [], wide = []) {
    this.x0 = area.minX; this.z0 = area.minZ; this.w = Math.ceil(area.maxX - area.minX); this.h = Math.ceil(area.maxZ - area.minZ);
    this.cells = water?.rings.length ? flooded(water, this.x0, this.z0, this.w, this.h, 1) : null;
    if (this.cells) for (const { points, kind } of streets) for (let i = 1; i < points.length; i++) this.cross(points[i - 1], points[i], (wide[kind] || 2) / 2 + 0.6);
  }

  /// Opens the way along a street, `half` metres on either side.
  cross([ax, az], [bx, bz], half) {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az))), r = Math.ceil(half);
    for (let k = 0; k <= n; k++) {
      const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, i = Math.floor(x - this.x0), j = Math.floor(z - this.z0);
      for (let v = j - r; v <= j + r; v++) for (let u = i - r; u <= i + r; u++) {
        if (u >= 0 && v >= 0 && u < this.w && v < this.h && this.cells[v * this.w + u] && Math.hypot(this.x0 + u + 0.5 - x, this.z0 + v + 0.5 - z) <= half) this.cells[v * this.w + u] = 0;
      }
    }
  }

  at(x, z) { const i = Math.floor(x - this.x0), j = Math.floor(z - this.z0); return !!this.cells && i >= 0 && j >= 0 && i < this.w && j < this.h && this.cells[j * this.w + i] === 1; }
}

export class Coast {
  /// `spec`: the town's `coast`; `area`: where one may walk; `water`: the district's own, { points, rings }.
  constructor(spec, area, water) {
    this.line = spec?.line || null;
    this.water = water;
    this.open = OPEN[spec?.faces] || OPEN.west;
    this.sand = spec?.sand ?? 0;                              // how many metres of beach there are behind the shore
    this.surf = spec?.surf ?? SURF;                           // and of foam before it, where nobody walks
    this.piers = spec?.piers || [];                           // what one may walk out to sea on: lines of points
    this.reef = spec?.reef || 0;                              // how far out the reef lies that keeps the swell away; 0: none
    this.tone = spec?.tone ? new Float32Array(PAINTED.map((v, i) => parseInt(spec.tone.slice(1 + i * 2, 3 + i * 2), 16) / 255 / v)) : null;      // its sand, against the one that is painted
    if (!this.line && spec?.sea && water?.rings.length) this.survey(spec.sea, area, water);
  }

  get known() { return !!(this.line || this.grid); }

  /// Metres out to sea from the shore at (x, z), negative on land; -Infinity in a town without a coast.
  off(x, z) {
    if (this.line) return shoreX(this.line, z) - x;
    const g = this.grid; if (!g) return -Infinity;
    const u = clamp((x - g.x0) / CELL - 0.5, 0, g.w - 1.001), v = clamp((z - g.z0) / CELL - 0.5, 0, g.h - 1.001), i = Math.floor(u), j = Math.floor(v), k = j * g.w + i, s = u - i, t = v - j, d = g.off;
    return (d[k] * (1 - s) + d[k + 1] * s) * (1 - t) + (d[k + g.w] * (1 - s) + d[k + g.w + 1] * s) * t;
  }

  /// Which way the open sea is from (x, z), as a heading (0 north, a quarter turn east).
  seaward(x, z) { const d = 2 * CELL; return Math.atan2(this.off(x + d, z) - this.off(x - d, z), this.off(x, z - d) - this.off(x, z + d)); }

  /// Whether one may walk at (x, z): out of the surf, or out on a groyne.
  dry(x, z) { return this.off(x, z) < -this.surf || this.pier(x, z); }

  /// Whether a groyne is at (x, z): the way on top of it, or with a larger `half` its rocks too.
  pier(x, z, half = PIER) { return this.piers.some(line => line.some(([bx, bz], i) => { if (!i) return false; const [ax, az] = line[i - 1], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(ax + dx * t - x, az + dz * t - z) < half; })); }

  /// Adds the sea to the path of a map, from `minZ` to `maxZ` and as far west as anyone looks (`minX`); a surveyed coast
  /// adds all of the district's water.
  trace(ctx, minX, minZ, maxZ) {
    if (this.line) {
      ctx.moveTo(minX - 3000, minZ); ctx.lineTo(shoreX(this.line, minZ), minZ);
      for (const [z, x] of this.line) if (z > minZ && z < maxZ) ctx.lineTo(x, z);
      ctx.lineTo(shoreX(this.line, maxZ), maxZ); ctx.lineTo(minX - 3000, maxZ); ctx.closePath();
    } else if (this.known) {
      const { points, rings } = this.water;
      for (let r = 0; r < rings.length; r++) {
        const a = rings[r], b = r + 1 < rings.length ? rings[r + 1] : points.length / 2;
        ctx.moveTo(points[a * 2], points[a * 2 + 1]);
        for (let i = a + 1; i < b; i++) ctx.lineTo(points[i * 2], points[i * 2 + 1]);
        ctx.closePath();
      }
    }
  }

  /// The open sea in cells of four metres, from the point given: water wide enough, then what touches it.
  survey([sx, sz], area, water) {
    const x0 = Math.min(area.minX, sx) - PAD, z0 = Math.min(area.minZ, sz) - PAD, w = Math.ceil((Math.max(area.maxX, sx) + PAD - x0) / CELL), h = Math.ceil((Math.max(area.maxZ, sz) + PAD - z0) / CELL), wet = flooded(water, x0, z0, w, h, CELL);
    const land = distances(wet.map(v => 1 - v), w, h), reach = NARROW / CELL, sea = new Uint8Array(w * h), start = clamp(Math.floor((sz - z0) / CELL), 0, h - 1) * w + clamp(Math.floor((sx - x0) / CELL), 0, w - 1), left = [start];
    if (land[start] <= reach) return;                         // the point given is not out at sea: better no coast than a wrong one
    sea[start] = 1;
    while (left.length) {
      const k = left.pop(), i = k % w;
      for (const n of [i ? k - 1 : -1, i < w - 1 ? k + 1 : -1, k - w, k + w]) if (n >= 0 && n < sea.length && !sea[n] && land[n] > reach) { sea[n] = 1; left.push(n); }
    }
    const near = distances(sea, w, h);
    for (let k = 0; k < sea.length; k++) if (wet[k] && near[k] <= reach + 1) sea[k] = 1;      // and back up to its edge
    const inland = distances(sea, w, h), out = distances(sea.map(v => 1 - v), w, h), off = new Float32Array(w * h);
    for (let k = 0; k < off.length; k++) off[k] = (sea[k] ? out[k] - 0.5 : 0.5 - inland[k]) * CELL;
    this.grid = { x0, z0, w, h, off };
  }

  /// Writes the sea's distance into every fourth byte of `data`, `size` by `size` over the box from (x0, z0), `wide` by `deep`
  /// metres: `inland` metres before the shore are 0, the shore is `inland`, a metre a step (behind a reef: FAR_STEP metres past KNEE).
  write(data, size, [x0, z0], wide, deep, inland) {
    if (!this.known) return;
    const far = this.reef > 0, put = (j, i, off) => { data[(j * size + i) * 4 + 1] = Math.max(0, Math.min(255, (far && off > KNEE ? KNEE + (off - KNEE) / FAR_STEP : off) + inland)); };
    for (let j = 0; j < size; j++) {
      const z = z0 + (j + 0.5) / size * deep;
      if (this.line) { const edge = shoreX(this.line, z); for (let i = 0; i < size; i++) put(j, i, edge - (x0 + (i + 0.5) / size * wide)); continue; }
      const step = 8;                                         // looked up every eighth texel, straight in between
      let a = this.off(x0 + 0.5 / size * wide, z);
      for (let i = 0; i < size; i += step) { const b = this.off(x0 + (i + step + 0.5) / size * wide, z); for (let k = 0; k < step && i + k < size; k++) put(j, i + k, a + (b - a) * k / step); a = b; }
    }
  }
}
