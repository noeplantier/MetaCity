// Island Story: where the sea is, whichever way a town's coast faces. A town says it in its city.json (`coast`): either a
// measured `line` of [z, x] points with the sea to its west, or `sea`, a point of the open water or several, the nearest first; the shore is then found
// in the district's own water (OpenStreetMap), and a river that runs into it is left out. Everything that needs the sea
// asks here: the swell and the foam (field.js), the wet sand under the wheels (drive.js), how far one may walk (story.js).
// A coast may lie behind a reef (`reef`, metres out): the swell breaks there and the water before the beach is a calm lagoon.
// Or it is open (`breaks`): the waves stand up so many metres out and break on the beach itself (WAVELIB of renderer.js, breakers.js).
// `Inland` is the rest of the water, rivers and ponds: nobody walks on them, but for the streets that cross.

/// The way to the open sea, as [x, z], from a coast that faces so.
const HALF = Math.SQRT1_2;
export const OPEN = { west: [-1, 0], south: [0, 1], east: [1, 0], north: [0, -1], southwest: [-HALF, HALF], southeast: [HALF, HALF], northeast: [HALF, -HALF], northwest: [-HALF, -HALF] };
/// Behind a reef the sea's distance is written with longer steps past `KNEE` metres, so that the map reaches beyond the reef.
export const KNEE = 135, FAR_STEP = 9;
const CELL = 4, PAD = 170, NARROW = 14, SURF = 8;             // metres: a step of the map of the shore; round the town; half the width under which water is a river (a coast's own `river`); how near the sea one walks
const CREST = 40;                         // how far off a cliff the line of the breakers is told from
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

/// Evens a grid out along one of its ways: each cell becomes the mean of the two before it, itself and the two after. `along`: from one cell to the next; `n`: how many in a row; `rows`, `down`: the rows.
function even(data, along, n, rows, down) {
  const row = new Float32Array(n);
  for (let r = 0; r < rows; r++) {
    const at = r * down;
    for (let i = 0; i < n; i++) row[i] = data[at + i * along];
    for (let i = 0; i < n; i++) { let sum = 0; for (let k = -2; k <= 2; k++) sum += row[Math.max(0, Math.min(n - 1, i + k))]; data[at + i * along] = sum / 5; }
  }
}

export class Inland {
  /// `area`: where one may walk; `streets`: the lines that cross, { points: [[x, z], ...], kind }; `wide`: metres of each kind.
  constructor(area, water, streets = [], wide = []) {
    this.x0 = area.minX; this.z0 = area.minZ; this.w = Math.ceil(area.maxX - area.minX); this.h = Math.ceil(area.maxZ - area.minZ);
    this.cells = water?.rings.length ? flooded(water, this.x0, this.z0, this.w, this.h, 1) : null;
    if (!this.cells) return;
    // most streets come near no water: squares of 16 metres tell which do
    const n = Math.ceil(this.w / 16), wet = new Uint8Array(n * Math.ceil(this.h / 16)), { cells, w, h } = this;
    for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) if (cells[k]) wet[(j >> 4) * n + (i >> 4)] = 1;
    const near = (a, b, by) => {
      const [i0, i1, j0, j1] = [Math.min(a[0], b[0]) - by - this.x0, Math.max(a[0], b[0]) + by - this.x0, Math.min(a[1], b[1]) - by - this.z0, Math.max(a[1], b[1]) + by - this.z0].map(v => Math.floor(v / 16));
      for (let j = Math.max(0, j0); j <= j1 && j * 16 < h; j++) for (let i = Math.max(0, i0); i <= i1 && i < n; i++) if (wet[j * n + i]) return true;
      return false;
    };
    for (const { points, kind } of streets) { const half = (wide[kind] || 2) / 2 + 0.6; for (let i = 1; i < points.length; i++) if (near(points[i - 1], points[i], half + 2)) this.cross(points[i - 1], points[i], half); }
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

/// A measured shore, [[z, x], ...], carried on past both its ends to `z0` and `z1` along the shores of the island: `chains` of points,
/// and `to`, which gives a point of them in metres. Where the sea comes in twice, the shore nearest the last one is followed. An
/// end that was only drawn on, more than `amiss` metres from the island's own shore, goes.
export function lengthen(line, chains, to, z0, z1, step = 25, amiss = 120) {
  const rings = chains.map(c => Array.from({ length: c.length / 2 }, (_, i) => to([c[i * 2], c[i * 2 + 1]])));
  const at = (z, last) => {
    let best = null;
    for (const r of rings) for (let i = 0, p = r.length - 1; i < r.length; p = i++) { const [ax, az] = r[p], [bx, bz] = r[i]; if ((az > z) === (bz > z)) continue; const x = ax + (bx - ax) * (z - az) / (bz - az); if (best === null || Math.abs(x - last) < Math.abs(best - last)) best = x; }
    return best;
  };
  const off = ([z, x]) => { const shore = at(z, x); return shore !== null && Math.abs(shore - x) > amiss; }, own = [...line];
  while (own.length > 2 && off(own[0])) own.shift();
  while (own.length > 2 && off(own[own.length - 1])) own.pop();
  const from = ([z, last], way, end) => { const out = []; for (z += way * step; way > 0 ? z <= end : z >= end; z += way * step) { const x = at(z, last); if (x === null) break; out.push([z, last = x]); } return out; };
  return [...from(own[0], -1, z0).reverse(), ...own, ...from(own[own.length - 1], 1, z1)];
}

export const within = (x, z, ring) => { let odd = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, az] = ring[i], [bx, bz] = ring[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) odd = !odd; } return odd; };

export class Coast {
  /// `spec`: the town's `coast`; `area`: where one may walk; `water`: the district's own, { points, rings }; `decks`: the outlines of its jetties.
  constructor(spec, area, water, decks = []) {
    this.line = spec?.line || null;
    this.water = water;
    this.open = OPEN[spec?.faces] || OPEN.west;
    this.sand = spec?.sand ?? 0;                              // how many metres of beach there are behind the shore
    this.surf = spec?.surf ?? SURF;                           // and of foam before it, where nobody walks
    this.strand = spec?.strand ?? (spec?.reef || spec?.breaks ? 7 : 0);      // and of bare sand down to the water, whatever the map leaves between
    this.piers = spec?.piers || [];                           // what one may walk out to sea on: lines of points
    this.decks = decks.map(ring => ({ ring, box: [Math.min(...ring.map(p => p[0])), Math.min(...ring.map(p => p[1])), Math.max(...ring.map(p => p[0])), Math.max(...ring.map(p => p[1]))] }));      // and jetties, by their outlines
    this.reef = spec?.reef || 0;                              // how far out the reef lies that keeps the swell away; 0: none
    this.breaks = spec?.breaks || 0;                          // how far out the waves of an open beach rise; 0: the shore has no waves that stand up
    this.tone = spec?.tone ? new Float32Array(PAINTED.map((v, i) => parseInt(spec.tone.slice(1 + i * 2, 3 + i * 2), 16) / 255 / v)) : null;      // its sand, against the one that is painted
    if (!this.line && spec?.sea && water?.rings.length) this.survey(spec.sea, area, water, spec.river || NARROW);
  }

  get known() { return !!(this.line || this.grid); }

  /// Metres out to sea from the shore at (x, z), negative on land; -Infinity in a town without a coast.
  off(x, z) {
    if (this.line) return shoreX(this.line, z) - x;
    const g = this.grid; if (!g) return -Infinity;
    const u = clamp((x - g.x0) / CELL - 0.5, 0, g.w - 1.001), v = clamp((z - g.z0) / CELL - 0.5, 0, g.h - 1.001), i = Math.floor(u), j = Math.floor(v), k = j * g.w + i, s = u - i, t = v - j, d = g.off;
    return (d[k] * (1 - s) + d[k + 1] * s) * (1 - t) + (d[k + g.w] * (1 - s) + d[k + g.w + 1] * s) * t;
  }

  /// Whether the shore is known at (x, z): on the surveyed grid, or beside the measured line.
  covers(x, z) { const g = this.grid; return this.line ? z > this.line[0][0] - 60 && z < this.line[this.line.length - 1][0] + 60 : !!g && x > g.x0 && z > g.z0 && x < g.x0 + g.w * CELL && z < g.z0 + g.h * CELL; }

  /// Which way the open sea is from (x, z), as a heading (0 north, a quarter turn east).
  seaward(x, z) { const d = 2 * CELL; return Math.atan2(this.off(x + d, z) - this.off(x - d, z), this.off(x, z - d) - this.off(x, z + d)); }

  /// Whether one may walk at (x, z): out of the surf, or out on a groyne.
  dry(x, z) { return this.off(x, z) < -this.surf || this.pier(x, z); }

  /// Whether a groyne or a jetty is at (x, z): the way on top of it, or with a larger `half` its rocks too.
  pier(x, z, half = PIER) { return this.decks.some(({ ring, box: [x0, z0, x1, z1] }) => x > x0 && x < x1 && z > z0 && z < z1 && within(x, z, ring)) || this.piers.some(line => line.some(([bx, bz], i) => { if (!i) return false; const [ax, az] = line[i - 1], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(ax + dx * t - x, az + dz * t - z) < half; })); }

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
  survey(from, area, water, narrow) {
    const out_ = Array.isArray(from[0]) ? from : [from], xs = out_.map(p => p[0]), zs = out_.map(p => p[1]);
    const x0 = Math.min(area.minX, ...xs) - PAD, z0 = Math.min(area.minZ, ...zs) - PAD, w = Math.ceil((Math.max(area.maxX, ...xs) + PAD - x0) / CELL), h = Math.ceil((Math.max(area.maxZ, ...zs) + PAD - z0) / CELL), wet = flooded(water, x0, z0, w, h, CELL);
    const land = distances(wet.map(v => 1 - v), w, h), reach = narrow / CELL, sea = new Uint8Array(w * h), cell = ([x, z]) => clamp(Math.floor((z - z0) / CELL), 0, h - 1) * w + clamp(Math.floor((x - x0) / CELL), 0, w - 1), good = out_.filter(p => land[cell(p)] > reach), left = good.map(cell);
    if (!good.length) return;                                 // no point given is out at sea: better no coast than a wrong one
    for (const k of left) sea[k] = 1;
    while (left.length) {
      const k = left.pop(), i = k % w;
      for (const n of [i ? k - 1 : -1, i < w - 1 ? k + 1 : -1, k - w, k + w]) if (n >= 0 && n < sea.length && !sea[n] && land[n] > reach) { sea[n] = 1; left.push(n); }
    }
    const near = distances(sea, w, h);
    for (let k = 0; k < sea.length; k++) if (wet[k] && near[k] <= reach + 1) sea[k] = 1;      // and back up to its edge
    const inland = distances(sea, w, h), out = distances(sea.map(v => 1 - v), w, h), off = new Float32Array(w * h);
    for (let k = 0; k < off.length; k++) off[k] = (sea[k] ? out[k] - 0.5 : 0.5 - inland[k]) * CELL;
    if (this.breaks) for (let pass = 0; pass < 2; pass++) for (const [along, n] of [[1, w], [w, h]]) even(off, along, n, w * h / n, along === 1 ? w : 1);      // waves come in on a line without corners
    this.grid = { x0, z0, w, h, off };
    this.from = good[0];
  }

  /// The shore as points `step` metres apart, each with the way out to sea there: [x, z, east, south], the sea on their right.
  /// Off a cliff (waves that break, no sand) it is told from the line the waves break on, `CREST` metres out: that one passes the coves the shore turns into.
  shoreline(step = 2) {
    if (!this.grid) return [];
    const { x0, z0, w, h } = this.grid, inside = (x, z) => x > x0 + 20 && z > z0 + 20 && x < x0 + w * CELL - 20 && z < z0 + h * CELL - 20;
    const out = (x, z) => { const a = this.off(x + 6, z) - this.off(x - 6, z), b = this.off(x, z + 6) - this.off(x, z - 6), l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
    const cliff = this.breaks && !this.strand, level = cliff ? CREST : 0, turned = cliff ? -0.2 : 0.25; let [x, z] = this.from;
    for (let k = 0; k < 3000 && this.off(x, z) > level; k++) { const [nx, nz] = out(x, z); x -= nx * 0.8; z -= nz * 0.8; }
    const follow = way => {
      const list = [];
      for (let px = x, pz = z; list.length < 4000 && inside(px, pz);) {
        for (let k = 0; k < 3; k++) { const [nx, nz] = out(px, pz), off = this.off(px, pz) - level; px -= nx * off; pz -= nz * off; }
        const [nx, nz] = out(px, pz);
        if (nx * this.open[0] + nz * this.open[1] < turned) break;      // it turns away from the open sea: a river mouth, a bay
        list.push([px - nx * level, pz - nz * level, nx, nz]);
        px += nz * way * step; pz -= nx * way * step;
      }
      return list;
    };
    return [...follow(-1).reverse(), ...follow(1).slice(1)];
  }

  /// `off` metres out to sea as the map has it, in a byte: `inland` metres before the shore are 0, then a metre a step (behind a
  /// reef: FAR_STEP metres past KNEE). An open beach is measured closely, four steps a metre as far as 40 m out, then 13 m a step: its waves climb the sand by hand's breadths.
  code(off, inland) {
    const step = this.breaks ? (off < 40 ? (off + inland) * 4 : (40 + inland) * 4 + (off - 40) / 13) : (this.reef > 0 && off > KNEE ? KNEE + (off - KNEE) / FAR_STEP : off) + inland;
    return Math.max(0, Math.min(255, step));
  }

  /// Writes the sea's distance (`code`) into every fourth byte of `data`, `size` by `size` over the box from (x0, z0), `wide` by `deep` metres.
  write(data, size, [x0, z0], wide, deep, inland) {
    if (!this.known) return;
    const put = (j, i, off) => { data[(j * size + i) * 4 + 1] = this.code(off, inland); };
    for (let j = 0; j < size; j++) {
      const z = z0 + (j + 0.5) / size * deep;
      if (this.line) { const edge = shoreX(this.line, z); for (let i = 0; i < size; i++) put(j, i, edge - (x0 + (i + 0.5) / size * wide)); continue; }
      const step = 8;                                         // looked up every eighth texel, straight in between
      let a = this.off(x0 + 0.5 / size * wide, z);
      for (let i = 0; i < size; i += step) { const b = this.off(x0 + (i + step + 0.5) / size * wide, z); for (let k = 0; k < step && i + k < size; k++) put(j, i + k, a + (b - a) * k / step); a = b; }
    }
  }
}
