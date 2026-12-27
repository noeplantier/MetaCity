// Where high land ends in the sea, for the geometry worker (worker.js). A survey of the relief sees a cliff as a slope: it
// knows the height every 25 metres or more, and at the edge it mixes the plateau with the water. Here the plateau goes on
// to its edge, as high as it is behind it, the ground gets a finer grid along that edge, and a wall of limestone stands
// before it: layers one over the other, the soft ones worn back, buttresses, cracks, the notch the sea cuts at the foot
// and a broken rim on top. It works from the relief and the shore alone, for a town's ground as for the open country's.
'use strict';
const BEHIND = 75;                                     // metres inland from where the survey tells the height of the plateau
const LIP = 3, FOOT = 5.9;                             // metres inland where the plateau breaks off, and out in the water as far as its blocks lie
const BRINK = 5.6;                                     // and where one who walks stops
const TALL = 6;                                        // metres: a lower edge is a bank, not a cliff
const PATCH = 4;                                       // the finer ground comes in squares of so many steps of the relief
const FINE = 4.2;                                      // metres between two heights there, or a little less

const soft = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const speck = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/// Smooth noise from 0 to 1.
function wavy(x, y) { const i = Math.floor(x), j = Math.floor(y), s = soft(0, 1, x - i), t = soft(0, 1, y - j); return (speck(i, j) * (1 - s) + speck(i + 1, j) * s) * (1 - t) + (speck(i, j + 1) * (1 - s) + speck(i + 1, j + 1) * s) * t; }

/// Marks the dots of a grid that lie in `rings` (inside one and out of the next, as the map has its lakes and islands).
function dots(rings, { w, h, x0, z0, r }, mark) {
  const rows = Array.from({ length: h }, () => null);
  for (const ring of rings) for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
    const [ax, az] = ring[k], [bx, bz] = ring[i]; if (az === bz) continue;
    const from = Math.max(0, Math.ceil((Math.min(az, bz) - z0) / r)), to = Math.min(h - 1, Math.ceil((Math.max(az, bz) - z0) / r) - 1);
    for (let j = from; j <= to; j++) (rows[j] ||= []).push(ax + (bx - ax) * (z0 + j * r - az) / (bz - az));
  }
  rows.forEach((xs, j) => {
    if (!xs) return; xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.max(0, Math.ceil((xs[i] - x0) / r)), b = Math.min(w - 1, Math.floor((xs[i + 1] - x0) / r)); for (let k = a; k <= b; k++) mark(j * w + k); }
  });
}

/// How many steps each dot is from the nearest one that is `on` (Felzenszwalb and Huttenlocher, exact).
function reaches(on, w, h) {
  const far = 1e12, out = new Float64Array(w * h), n = Math.max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let i = 0; i < out.length; i++) out[i] = on[i] ? 0 : far;
  const line = (from, by, count) => {
    for (let q = 0; q < count; q++) f[q] = out[from + q * by];
    let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < count; q++) {
      let s; while ((s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])) <= z[k]) k--;
      v[++k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0; for (let q = 0; q < count; q++) { while (z[k + 1] < q) k++; out[from + q * by] = (q - v[k]) ** 2 + f[v[k]]; }
  };
  for (let i = 0; i < w; i++) line(i, w, h);
  for (let j = 0; j < h; j++) line(j * w, 1, w);
  for (let i = 0; i < out.length; i++) out[i] = Math.sqrt(out[i]);
  return out;
}

/// Makes cliffs of the high shores of a ground: `terrain` ({ nx, nz, x0, z0, step, heights }) is changed, and gets `fine`, the closer
/// grid along the edge ({ step, side, of, heights, sheer }: `of` says for each square of PATCH steps which one is its own, from
/// 1). `water`, `beaches`: rings; `close`: [x0, z0, x1, z1] where one may stand before the rock. Answers the rock, null without any.
/// `levels`: [x, z, r], the shelves where the town built, flat r metres round.
function cliffed(terrain, water, beaches, close, levels = []) {
  const { nx, nz, x0, z0, step, heights } = terrain, wet = k => heights[k] < 0;
  let a = Infinity, b = Infinity, c = -1, d = -1;                       // where high ground is next to the sea
  for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const k = j * nx + i; if (wet(k) || !(wet(k - 1) || wet(k + 1) || wet(k - nx) || wet(k + nx))) continue;
    let top = 0; for (let v = Math.max(0, j - 2); v <= Math.min(nz - 1, j + 2); v++) for (let u = Math.max(0, i - 2); u <= Math.min(nx - 1, i + 2); u++) top = Math.max(top, heights[v * nx + u]);
    if (top > 9) { a = Math.min(a, i); b = Math.min(b, j); c = Math.max(c, i); d = Math.max(d, j); }
  }
  if (c < 0) return null;
  const pad = Math.ceil((BEHIND + 30) / step) + 1, sub = Math.ceil(step / FINE), r = step / sub, i0 = Math.max(0, a - pad), j0 = Math.max(0, b - pad), i1 = Math.min(nx - 1, c + pad), j1 = Math.min(nz - 1, d + pad);
  const w = (i1 - i0) * sub + 1, h = (j1 - j0) * sub + 1, at = { w, h, x0: x0 + i0 * step, z0: z0 + j0 * step, r }, sea = new Uint8Array(w * h);
  for (const rings of water) dots(rings, at, k => { sea[k] = 1; });
  for (const ring of beaches) dots([ring], at, k => { sea[k] ||= 2; });
  const inland = reaches(sea, w, h), out = reaches(sea.map(v => (v ? 0 : 1)), w, h), off = new Float32Array(w * h);       // metres from the shore, the land's side positive
  for (let k = 0; k < off.length; k++) off[k] = (sea[k] ? 0.5 - out[k] : inland[k] - 0.5) * r;
  const read = (g, wide, high, u, v) => { u = Math.max(0, Math.min(wide - 1.001, u)); v = Math.max(0, Math.min(high - 1.001, v)); const i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, k = j * wide + i; return (g[k] * (1 - s) + g[k + 1] * s) * (1 - t) + (g[k + wide] * (1 - s) + g[k + wide + 1] * s) * t; };
  const was = (i, j) => read(heights, nx, nz, i0 + i / sub, j0 + j / sub), offAt = (x, z) => read(off, w, h, (x - at.x0) / r, (z - at.z0) / r);

  // how high the plateau is, carried out from where the survey is sure of it to the edge, capes and all
  const crest = new Float32Array(w * h), band = [];
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) { if (sea[k]) continue; crest[k] = was(i, j); if (off[k] < BEHIND) band.push(k); }
  band.sort((p, q) => off[q] - off[p]);
  const next = (k, use) => { const i = k % w; let sum = 0, n = 0; for (const q of [i ? k - 1 : -1, i < w - 1 ? k + 1 : -1, k - w, k + w]) if (q >= 0 && q < crest.length && !sea[q] && use(q)) { sum += crest[q]; n++; } return n ? sum / n : null; };
  for (const k of band) { const v = next(k, q => off[q] > off[k]); if (v !== null) crest[k] = v; }
  for (let pass = 0; pass < 40; pass++) for (let m = pass & 1 ? band.length - 1 : 0, by = pass & 1 ? -1 : 1; m >= 0 && m < band.length; m += by) { const k = band[m], v = next(k, () => true); if (v !== null) crest[k] += (v - crest[k]) * 1.6; }

  const ground = new Float32Array(w * h), steep = new Uint8Array(w * h);
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) ground[k] = sea[k] === 1 ? Math.min(was(i, j), -0.4) : was(i, j);
  const topAt = (k, m) => Math.max(0, crest[k] - 0.08 * (BEHIND - m) + (wavy((at.x0 + k % w * r) / 21, (at.z0 + Math.floor(k / w) * r) / 21) - 0.5) * 2.2);
  for (const k of band) { const share = soft(9, 17, crest[k]), h0 = ground[k]; ground[k] = h0 + (Math.max(h0, topAt(k, off[k])) - h0) * share; if (off[k] < BRINK && h0 + (topAt(k, LIP) - h0) * share > TALL) steep[k] = 1; }
  for (const [x, z, reach] of levels) {
    const ci = (x - at.x0) / r, cj = (z - at.z0) / r, far = (reach + 9) / r; if (!(ci > 0 && cj > 0 && ci < w - 1 && cj < h - 1)) continue;
    const flat = read(ground, w, h, ci, cj);
    for (let j = Math.max(0, Math.ceil(cj - far)); j <= Math.min(h - 1, cj + far); j++) for (let i = Math.max(0, Math.ceil(ci - far)); i <= Math.min(w - 1, ci + far); i++) { const k = j * w + i; if (sea[k] !== 1) ground[k] = flat + (ground[k] - flat) * soft(reach, reach + 9, Math.hypot(i - ci, j - cj) * r); }
  }
  // and the water at its foot, as far as the fallen blocks go: the drop itself lies between two dots where nobody comes
  for (let k = 0; k < sea.length; k++) if (sea[k] && off[k] > -FOOT) {
    const i = k % w, j = Math.floor(k / w); let by = false;
    for (let v = Math.max(0, j - 2); v <= Math.min(h - 1, j + 2) && !by; v++) for (let u = Math.max(0, i - 2); u <= Math.min(w - 1, i + 2); u++) if (!sea[v * w + u] && steep[v * w + u]) { by = true; break; }
    if (by) steep[k] = 1;
  }

  // the grid of the relief takes the new heights; the squares with an edge in them get their own closer one
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = (j - j0) * sub * w + (i - i0) * sub; if (!sea[k]) heights[j * nx + i] = ground[k]; }
  const bw = Math.ceil((nx - 1) / PATCH), bh = Math.ceil((nz - 1) / PATCH), of = new Uint16Array(bw * bh), side = PATCH * sub + 1; let count = 0;
  const dot = (bi, bj, u, v) => { const i = (bi * PATCH - i0) * sub + u, j = (bj * PATCH - j0) * sub + v; return i < 0 || j < 0 || i >= w || j >= h ? -1 : j * w + i; };
  for (let bj = 0; bj < bh; bj++) for (let bi = 0; bi < bw; bi++) { let some = false; for (let v = 0; v < side && !some; v++) for (let u = 0; u < side; u++) { const k = dot(bi, bj, u, v); if (k >= 0 && steep[k]) { some = true; break; } } if (some) of[bj * bw + bi] = ++count; }
  if (!count) return null;
  const fine = terrain.fine = { step: r, side, wide: bw, high: bh, patch: PATCH * step, of, heights: new Float32Array(count * side * side), sheer: new Uint8Array(count * side * side) };
  const base = (bi, bj, u, v) => read(heights, nx, nz, bi * PATCH + u / sub, bj * PATCH + v / sub), has = (bi, bj) => bi >= 0 && bj >= 0 && bi < bw && bj < bh && of[bj * bw + bi] > 0;
  for (let bj = 0; bj < bh; bj++) for (let bi = 0; bi < bw; bi++) {
    const n = of[bj * bw + bi]; if (!n) continue;
    for (let v = 0; v < side; v++) for (let u = 0; u < side; u++) {
      const k = dot(bi, bj, u, v), o = (n - 1) * side * side + v * side + u, edge = !u && !has(bi - 1, bj) || !v && !has(bi, bj - 1) || u === side - 1 && !has(bi + 1, bj) || v === side - 1 && !has(bi, bj + 1);
      fine.heights[o] = k < 0 || edge ? base(bi, bj, u, v) : ground[k];                  // on the way to the coarser ground, on its line: no gap between the two
      fine.sheer[o] = k < 0 ? 0 : steep[k];
    }
  }
  return rockOf(water, offAt, groundFrom(terrain), at, close, levels);
}

/// The wall itself along the shores `water` is drawn by: pieces of { vertices, indices, min, max }, a vertex being its place (three
/// floats), the way it faces and how open it lies (four signed bytes). `rim`: where bushes hold on to its edge, [x, z, size].
const ROWS = [30, 9], PACE = [2.6, 7], LONG = 48;       // near where one may stand and far from there: rows up the face, metres along it; and how many of those a piece has
function rockOf(water, offAt, ground, { x0, z0, w, h, r }, close, levels = []) {
  const swept = (x, z) => levels.reduce((most, [a, b, reach]) => Math.max(most, 1 - soft(reach - 1, reach + 6, Math.hypot(x - a, z - b))), 0);      // where the town built, the rim is as flat as its shelf
  const pieces = Object.assign([], { rim: [] }), inside = (x, z, m = 0) => x > x0 + m && z > z0 + m && x < x0 + (w - 1) * r - m && z < z0 + (h - 1) * r - m;
  const near = (x, z) => x > close[0] - 260 && z > close[1] - 260 && x < close[2] + 260 && z < close[3] + 260;
  for (const rings of water) for (const ring of rings) {
    // the shore, in even steps, its corners taken off
    let line = [];
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (!inside(...p, -400) && !inside(...q, -400)) continue;
      const n = Math.max(1, Math.round(l / PACE[0])); for (let k = 0; k < n; k++) { const x = p[0] + (q[0] - p[0]) * k / n, z = p[1] + (q[1] - p[1]) * k / n; if (inside(x, z, 12) && Math.abs(offAt(x, z)) < 7) line.push([x, z]); else if (line.length && line[line.length - 1]) line.push(null); }
    }
    for (let pass = 0; pass < 3; pass++) line = line.map((p, i) => { const a = line[i - 1], b = line[i + 1]; return p && a && b ? [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4] : p; });
    let run = [], along = 0, last = null;
    const done = () => { for (const level of [0, 1]) face(run, level, pieces); run = []; };
    for (const p of line) {
      if (!p) { done(); last = null; continue; }
      if (last) along += Math.hypot(p[0] - last[0], p[1] - last[1]); last = p;
      const e = r * 1.4, gx = offAt(p[0] + e, p[1]) - offAt(p[0] - e, p[1]), gz = offAt(p[0], p[1] + e) - offAt(p[0], p[1] - e), l = Math.hypot(gx, gz); if (l < 0.2) { done(); continue; }
      const n = [gx / l, gz / l], o = offAt(...p), x = p[0] - n[0] * o, z = p[1] - n[1] * o, top = Math.max(ground(x + n[0] * 7.5, z + n[1] * 7.5), ground(x + n[0] * 12, z + n[1] * 12) - 0.9);
      if (top < TALL - 1.5) { done(); continue; }
      run.push({ x, z, n, top, along, near: near(x, z) });
      if (wavy(along / 9, 140) > 0.42 && !swept(x, z) && speck(Math.round(x * 3), Math.round(z * 3)) < 0.42) { const m = 4.6 + 4 * speck(Math.round(z * 5), 7); pieces.rim.push([x + n[0] * m, z + n[1] * m, 0.6 + 0.9 * speck(Math.round(x * 5), 9)]); }
    }
    done();
  }
  return pieces;

  /// The stretches of `run` that are near (level 0) or far (1), as pieces.
  function face(run, level, to) {
    for (let i = 0; i < run.length;) {
      if (run[i].near === !!level) { i++; continue; }
      let j = i; while (j + 1 < run.length && run[j + 1].near === !level) j++;
      let part = run.slice(Math.max(0, i - level), Math.min(run.length, j + 1 + level)); i = j + 1;
      if (level) { const skip = Math.round(PACE[1] / PACE[0]); part = part.filter((_, k) => k % skip === 0 || k === part.length - 1); }
      for (let k = 0; k + 1 < part.length; k += LONG) to.push(wall(part, k, Math.min(part.length - 1, k + LONG), level));
    }
  }

  /// How far out of the straight wall the rock stands at a height: metres towards the sea.
  function relief(s, y, top) {
    const lies = y + (wavy(s / 31, 3) - 0.5) * 5 + (wavy(s / 9, 8) - 0.5) * 1.4, bed = lies / 5.6, f = bed - Math.floor(bed), hard = speck(Math.floor(bed), 77);        // one bed of stone, how hard it is, and where in it
    const ledge = (0.35 + 0.95 * hard) * (soft(0, 0.3, f) - soft(0.78, 1, f) * 0.9);
    const pillar = (wavy(s / 17, y / 60) - 0.5) * 3.0 + (wavy(s / 6.2, y / 26 + 9) - 0.5) * 1.7, crack = Math.max(0, 1 - Math.abs(wavy(s / 5.1, y / 40 + 30) - 0.5) * 14) * 1.1;
    return (ledge + pillar - crack + (wavy(s / 2.9, y / 2.3) - 0.5) * 0.8) * (0.45 + 0.55 * soft(0, 9, top - y));
  }

  function wall(part, from, to, level) {
    const rows = ROWS[level], n = to - from + 1, m = rows + 8, P = new Float32Array(n * m * 3), open = new Float32Array(n * m);
    for (let i = 0; i < n; i++) {
      const { x, z, n: [nx, nz], top, along: s } = part[from + i], put = (k, d, y) => { const o = (i * m + k) * 3; P[o] = x + nx * d; P[o + 1] = y; P[o + 2] = z + nz * d; };
      const wild = wavy(s / 7, 50), notch = 0.6 + 0.9 * wavy(s / 13, 61);
      put(0, -4.6 - 1.6 * wild, -1.7); put(1, -2.9 - 1.3 * wild, 0.35 + 0.7 * wavy(s / 3.1, 71)); put(2, -2.4 + notch, 1.1 + 0.4 * wild); put(3, -2.1 + notch, 2.3 + 0.5 * wild);       // blocks at the foot, and the notch the swell has cut
      const y0 = 3.6, y1 = top - 0.7;
      for (let k = 0; k < rows; k++) { const v = k / (rows - 1), y = y0 + (y1 - y0) * v, d = -3.1 + 3.6 * v - relief(s, y, top); put(4 + k, Math.min(3.4 * v - 1.7, d), y + (wavy(s / 5, k * 0.7 + 90) - 0.5) * Math.min(1.1, (y1 - y0) / rows)); }
      const bump = wavy(s / 3.3, 101), edge = Math.min(1.7, 0.5 - relief(s, y1, top));
      const rough = 1 - swept(x, z); put(rows + 4, edge + 0.7, top + (0.1 + 0.6 * bump) * rough - 0.05 * (1 - rough)); const lies = d => ground(x + nx * d, z + nz * d);
      put(rows + 5, 3.4, top + (0.12 + 0.6 * wavy(s / 2.7, 111)) * rough - 0.03 * (1 - rough)); put(rows + 6, 5.7 + bump * 0.7, lies(5.7 + bump * 0.7) + 0.05 * rough - 0.04 * (1 - rough)); put(rows + 7, 7.6 + bump * 2.6, lies(7.6 + bump * 2.6) - 0.45);
    }
    const buffer = new ArrayBuffer(n * m * 16), f32 = new Float32Array(buffer), i8 = new Int8Array(buffer), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], get = (i, k, c) => P[(Math.max(0, Math.min(n - 1, i)) * m + Math.max(0, Math.min(m - 1, k))) * 3 + c];
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) {
      const u = [0, 1, 2].map(c => get(i + 1, k, c) - get(i - 1, k, c)), v = [0, 1, 2].map(c => get(i, k + 1, c) - get(i, k - 1, c)), [ix, iz] = part[from + i].n;
      let a = u[1] * v[2] - u[2] * v[1], b = u[2] * v[0] - u[0] * v[2], c = u[0] * v[1] - u[1] * v[0]; if (b < 0 && k > rows + 4 || k <= rows + 4 && a * ix + c * iz > 0) { a = -a; b = -b; c = -c; }
      const l = Math.hypot(a, b, c) || 1, o = i * m + k, depth = q => (P[q * 3] - part[from + i].x) * ix + (P[q * 3 + 2] - part[from + i].z) * iz, kLow = Math.max(0, k - 2), kHigh = Math.min(m - 1, k + 2);
      open[o] = 1 - soft(0.1, 1.5, depth(o) - (depth(i * m + kLow) + depth(i * m + kHigh)) / 2) * 0.7;                     // what lies back under a ledge is dark
      for (let q = 0; q < 3; q++) { const p = f32[o * 4 + q] = P[o * 3 + q]; min[q] = Math.min(min[q], p); max[q] = Math.max(max[q], p); }
      i8[o * 16 + 12] = a / l * 127; i8[o * 16 + 13] = b / l * 127; i8[o * 16 + 14] = c / l * 127; i8[o * 16 + 15] = open[o] * 127;
    }
    const indices = new Uint16Array((n - 1) * (m - 1) * 6); let o = 0;
    for (let i = 0; i + 1 < n; i++) for (let k = 0; k + 1 < m; k++) { const a = i * m + k, b = a + m; indices.set([a, b, a + 1, a + 1, b, b + 1], o); o += 6; }
    return { vertices: buffer, indices, min, max };
  }
}

/// Whether (x, z) is on a cliff, too steep to stand on.
function sheerOf({ x0, z0, fine: { of, wide, high, side, patch, step, sheer } }) {
  return (x, z) => { const a = Math.floor((x - x0) / patch), b = Math.floor((z - z0) / patch), n = a >= 0 && b >= 0 && a < wide && b < high && of[b * wide + a]; return !!n && sheer[(n - 1) * side * side + Math.round((z - z0 - b * patch) / step) * side + Math.round((x - x0 - a * patch) / step)] === 1; };
}

/// A way as the parts of it that are not over the edge (`over`: sheerOf): a path of the map stops where the rock drops, and goes on after.
function ashore(points, over) {
  const parts = []; let run = [];
  const drops = ([x, z]) => over(x, z) || over(x + 1, z) || over(x - 1, z) || over(x, z + 1) || over(x, z - 1), end = () => { if (run.length > 1) parts.push(run); run = []; };
  for (let i = 0; i < points.length; i++) {
    if (drops(points[i])) end(); else run.push(points[i]);
    if (i + 1 === points.length) break;
    const [a, b] = [points[i], points[i + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
    for (let k = 1, was = !run.length; k < n; k++) { const p = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], off = drops(p); if (off && !was) { run.push(p); end(); } else if (!off && was) run.push(p); was = off; }
  }
  end();
  return parts.filter(p => p.length > 1 && p.some((q, i) => i && Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > 1.5));
}

/// Whether a house of the map would stand over the edge: its middle, or a third of its corners.
function hanging(ring, over) {
  let n = 0, x = 0, z = 0; for (const p of ring) { x += p[0] / ring.length; z += p[1] / ring.length; if (over(p[0], p[1])) n++; }
  return over(x, z) || n * 3 >= ring.length;
}

/// The closer ground as a mesh, in the layout of the flat layers (Flat.pack): it lies where reliefGrid leaves a hole.
function closer({ x0, z0, fine }) {
  const { side, of, wide, patch, step, heights, sheer } = fine, n = side * side, count = heights.length / n, buffer = new ArrayBuffer(count * n * 24), f32 = new Float32Array(buffer), u8 = new Uint8Array(buffer), indices = new Uint32Array(count * (side - 1) ** 2 * 6); let o = 0;
  of.forEach((q, b) => {
    if (!q) return; const from = (q - 1) * n, x = x0 + b % wide * patch, z = z0 + Math.floor(b / wide) * patch;
    for (let k = 0; k < n; k++) { const px = x + k % side * step, pz = z + Math.floor(k / side) * step; f32.set([px, heights[from + k], pz, px, pz], (from + k) * 6); u8[(from + k) * 24 + 20] = G.LAND; }
    for (let v = 0; v + 1 < side; v++) for (let u = 0; u + 1 < side; u++) { const a = from + v * side + u, four = [a, a + 1, a + side, a + side + 1]; if (four.every(k => sheer[k])) continue; indices.set([a + side, a, a + side + 1, a, a + 1, a + side + 1], o); o += 6; }       // there the rock is all one sees
  });
  return { vertices: buffer, indices: indices.slice(0, o) };
}
