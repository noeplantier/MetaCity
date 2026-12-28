// The whole of Bali for the Island Story: node tools/build_bali.mjs <distilled-dir> <relief-dir> <out-dir>
//   <distilled-dir>  written by tools/extract_bali.mjs from an OpenStreetMap extract (© OpenStreetMap contributors, ODbL)
//   <relief-dir>     S09E114.hgt.gz and S09E115.hgt.gz (SRTM, one arc second, as served by the Terrain Tiles of AWS open data)
// Writes <out-dir>/t/<i>_<j>.bin, one tile for each 0.02 degree square that has land (format: tile() below; read by
// web/island/js/country.js, and by js/land.js for the map), and <out-dir>/island.bin with <out-dir>/island.json, what the map
// of the island needs at once. <out-dir> is web/island/data/bali. It takes about ten seconds; the same input gives the same files.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import zlib from 'node:zlib';
export const W0 = 114.40, S0 = -8.92, D = 0.02, NI = 67, NJ = 44, U = 1e-6, SIDE = 20000, DEM = 40;       // the grid of tiles; a unit is a millionth of a degree
const [DIST, RELIEF, OUT] = process.argv.slice(2), LAT = 111320, LON = 111320 * Math.cos(8.45 * Math.PI / 180), t0 = Date.now();
const say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s', ...a);
const fnv = seed => { let v = 2166136261; for (const c of Buffer.from(seed)) v = Math.imul(v ^ c, 16777619) >>> 0; return (v % 1000) / 1000; };      // as build_web_data.py: the same house has the same looks in a town's own ground
const STYLES = ['modernGlass', 'modernConcrete', 'colonial', 'government', 'religious', 'balinese'], BALINESE = 5;
const TROPICAL = [[40, 3, 2], [100, 4, 2.5], [250, 5.5, 3], [600, 7, 4], [1e9, 9, 6]], CONCRETE = [[60, 4, 3], [150, 6, 4], [400, 8.5, 5.5], [900, 11, 7], [1e9, 14, 8]], OFFICE = [[80, 5, 5], [200, 7, 7], [500, 10, 10], [1e9, 12, 13]], HOLY = [[60, 4, 4], [150, 6, 6], [400, 8, 10], [1e9, 10, 14]];
const TABLE = { 1: CONCRETE, 3: OFFICE, 4: HOLY, 5: TROPICAL };
const lines = name => fs.readFileSync(path.join(DIST, name), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));

// ---- geometry, in units from the south-west corner of the grid (x east, y north)
const ux = o => Math.round(o / 10 - W0 / U), uy = a => Math.round(a / 10 - S0 / U);                       // from the extract's ten-millionths
const pts = p => { const out = []; for (let i = 0; i < p.length; i += 2) out.push([ux(p[i + 1]), uy(p[i])]); return out; };
const MX = LON * U, MY = LAT * U;                                                                          // metres in a unit
const area = r => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2 * MX * MY; };       // m², positive when it turns to the left
function thin(line, tol) {                    // Douglas and Peucker, in metres
  if (line.length < 3) return line; const keep = new Uint8Array(line.length), stack = [[0, line.length - 1]]; keep[0] = keep[line.length - 1] = 1;
  while (stack.length) { const [a, b] = stack.pop(), [ax, ay] = line[a], dx = (line[b][0] - ax) * MX, dy = (line[b][1] - ay) * MY, l = dx * dx + dy * dy; let far = tol, at = 0; for (let i = a + 1; i < b; i++) { const px = (line[i][0] - ax) * MX, py = (line[i][1] - ay) * MY, t = l ? Math.max(0, Math.min(1, (px * dx + py * dy) / l)) : 0, d = Math.hypot(px - t * dx, py - t * dy); if (d > far) { far = d; at = i; } } if (at) { keep[at] = 1; stack.push([a, at], [at, b]); } }
  return line.filter((_, i) => keep[i]);
}
const thinRing = (r, tol) => { const open = r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r; if (open.length < 5) return open; const half = open.length >> 1; return [...thin(open.slice(0, half + 1), tol).slice(0, -1), ...thin([...open.slice(half), open[0]], tol).slice(0, -1)]; };
function cutRing(r, x0, y0, x1, y1) {         // Sutherland and Hodgman
  for (const [k, lim, sign] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) { const out = []; for (let i = 0; i < r.length; i++) { const a = r[(i + r.length - 1) % r.length], b = r[i], ia = (a[k] - lim) * sign >= 0, ib = (b[k] - lim) * sign >= 0; if (ia !== ib) { const t = (lim - a[k]) / (b[k] - a[k]), o = 1 - k, q = []; q[k] = lim; q[o] = Math.round(a[o] + (b[o] - a[o]) * t); out.push(q); } if (ib) out.push(b); } r = out; if (!r.length) return r; }
  return r;
}
/// A line cut where it crosses from one tile to the next: [[i, j, points]]. Both sides end on the very same point.
function cutLine(line) {
  const out = []; let run = [line[0]], cell = null;
  const key = (a, b) => [Math.min(NI - 1, Math.max(0, Math.floor((a[0] + b[0]) / 2 / SIDE))), Math.min(NJ - 1, Math.max(0, Math.floor((a[1] + b[1]) / 2 / SIDE)))];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], ts = [];
    for (const k of [0, 1]) for (let c = Math.floor(Math.min(a[k], b[k]) / SIDE) + 1; c * SIDE < Math.max(a[k], b[k]); c++) { const t = (c * SIDE - a[k]) / (b[k] - a[k]), q = []; q[k] = c * SIDE; q[1 - k] = Math.round(a[1 - k] + (b[1 - k] - a[1 - k]) * t); ts.push([t, q]); }
    ts.sort((p, q) => p[0] - q[0]);
    for (const q of [...ts.map(t => t[1]), b]) { const p = run[run.length - 1]; if (q[0] === p[0] && q[1] === p[1]) continue; const c = key(p, q); if (cell && (c[0] !== cell[0] || c[1] !== cell[1])) { out.push([...cell, run]); run = [p]; } cell = c; run.push(q); }
  }
  if (cell && run.length > 1) out.push([...cell, run]); return out;
}

// ---- tiles being filled
const DOUBTFUL = new Set(['Elvis Presley Boulevard']);       // written on the map by somebody, and not a street's name there
const tiles = new Map(), tileAt = (i, j) => { const k = i * 100 + j; return tiles.get(k) || tiles.set(k, { i, j, rects: [], polys: [], lines: [], greens: [], names: [], text: [], known: new Map() }).get(k); };
const of = (x, y) => tileAt(Math.min(NI - 1, Math.max(0, Math.floor(x / SIDE))), Math.min(NJ - 1, Math.max(0, Math.floor(y / SIDE))));
const word = (t, s) => { if (!s) return 0; if (!t.known.has(s)) { t.text.push(s); t.known.set(s, t.text.length); } return t.known.get(s); };

// ---- the coast and the great waters
const raw = lines('lines.jsonl'), coast = [];
{ const open = raw.filter(l => l[1] === 'coast').map(l => pts(l[3])); const same = (a, b) => a[0] === b[0] && a[1] === b[1], ends = new Map(); for (const l of open) ends.set(l[0].join(), l); const used = new Set();
  for (const l of open) { if (used.has(l)) continue; let ring = l.slice(); used.add(l); for (;;) { const e = ring[ring.length - 1]; if (same(e, ring[0])) break; const n = ends.get(e.join()); if (!n || used.has(n)) break; used.add(n); ring = ring.concat(n.slice(1)); } if (same(ring[0], ring[ring.length - 1]) && Math.abs(area(ring)) > 300) coast.push(thinRing(ring, 1.2)); else if (!same(ring[0], ring[ring.length - 1])) say('open coast', ring.length); } }
coast.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a))); say('islands', coast.length, 'points', coast.reduce((s, r) => s + r.length, 0), 'land', (coast.reduce((s, r) => s + Math.abs(area(r)), 0) / 1e6).toFixed(0), 'km²');
const areas = lines('areas.jsonl'), waters = [];
const inRing = (r, x, y) => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit; return hit; };
// which side of the coast a point is on, by rows: the crossings of each row of DEM nodes
const step = SIDE / DEM, NX = NI * DEM + 1, NY = NJ * DEM + 1, land = new Uint8Array(NX * NY);
{ const rows = Array.from({ length: NY }, () => []); for (const r of coast) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, ay] = r[j], [bx, by] = r[i]; for (let q = Math.ceil(Math.min(ay, by) / step); q * step < Math.max(ay, by); q++) if (q >= 0 && q < NY) rows[q].push(ax + (bx - ax) * (q * step - ay) / (by - ay)); }
  rows.forEach((xs, q) => { xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let p = Math.max(0, Math.ceil(xs[k] / step)); p * step <= xs[k + 1] && p < NX; p++) land[q * NX + p] = 1; }); }

// ---- the relief: what the survey took for ground is shaved of roofs and trees, smoothed, and brought down to the beaches
const height = new Float32Array(NX * NY);
{ const N = 3601, dem = new Float32Array((2 * N - 1) * N), wide = 2 * N - 1;
  for (const [k, name] of ['S09E114', 'S09E115'].entries()) { const b = zlib.gunzipSync(fs.readFileSync(path.join(RELIEF, name + '.hgt.gz'))); for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const v = b.readInt16BE((r * N + c) * 2); dem[r * wide + c + k * (N - 1)] = v < 0 ? 0 : v; } }
  const pass = (src, f) => { const mid = new Float32Array(src.length), out = new Float32Array(src.length); for (let r = 0; r < N; r++) for (let c = 0; c < wide; c++) { const q = r * wide + c; mid[q] = f(src[q - (c > 0)], src[q], src[q + (c < wide - 1)]); } for (let r = 0; r < N; r++) for (let c = 0; c < wide; c++) { const q = r * wide + c; out[q] = f(mid[q - (r > 0 ? wide : 0)], mid[q], mid[q + (r < N - 1 ? wide : 0)]); } return out; };
  const mean = (a, b, c) => (a + b + c) / 3; let g = pass(pass(dem, Math.min), Math.max); g = pass(pass(g, mean), mean);
  for (let q = 0; q < NY; q++) for (let p = 0; p < NX; p++) { const fx = (W0 + p * step * U - 114) * 3600, fy = (-8 - (S0 + q * step * U)) * 3600, c = Math.floor(fx), r = Math.floor(fy), u = fx - c, v = fy - r, k = r * wide + c; height[q * NX + p] = (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + wide] * (1 - u) + g[k + wide + 1] * u) * v; } }
// how far each node is from the sea, in nodes (two sweeps), so that low shores run down to the water; cliffs stay
{ const far = new Float32Array(NX * NY); for (let k = 0; k < far.length; k++) far[k] = land[k] ? 99 : 0; const at = (k, d, w) => { if (far[k + d] + w < far[k]) far[k] = far[k + d] + w; };
  for (let q = 1; q < NY - 1; q++) for (let p = 1; p < NX - 1; p++) { const k = q * NX + p; at(k, -1, 1); at(k, -NX, 1); at(k, -NX - 1, 1.41); at(k, -NX + 1, 1.41); } for (let q = NY - 2; q > 0; q--) for (let p = NX - 2; p > 0; p--) { const k = q * NX + p; at(k, 1, 1); at(k, NX, 1); at(k, NX + 1, 1.41); at(k, NX - 1, 1.41); }
  for (let k = 0; k < far.length; k++) { if (!land[k]) height[k] = 0; else if (height[k] < 14) { const f = Math.min(1, Math.max(0, (far[k] - 0.5) / 3)); height[k] *= f * f * (3 - 2 * f); } } }
// the towns whose own ground is level: the land comes down to it over a kilometre
export const LEVEL = [['Biaung', -8.654, 115.269, -700, 700, -700, 700]];
for (let q = 0; q < NY; q++) for (let p = 0; p < NX; p++) { let f = 1; const la = S0 + q * step * U, lo = W0 + p * step * U; if (la > -8.60 || la < -8.76 || lo < 115.08 || lo > 115.32) continue; for (const [, a, o, x0, x1, z0, z1] of LEVEL) { const x = (lo - o) * LAT * Math.cos(a * Math.PI / 180), z = -(la - a) * LAT, d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)), u = Math.max(0, Math.min(1, (d - 900) / 1200)); f = Math.min(f, u * u * (3 - 2 * u)); } height[q * NX + p] *= f; }
// and those that have a relief of their own (tools/build_relief.mjs, to be run before this): round them the land is theirs, so that nothing moves when one walks out of town
{ const here = p => path.resolve('web/island', p), box = vm.createContext({ module: { exports: {} }, console, performance, TextDecoder, Uint8Array }); box.importScripts = (...f) => f.forEach(n => vm.runInContext(fs.readFileSync(here('js/' + n), 'utf8'), box)); vm.runInContext(fs.readFileSync(here('js/worker.js'), 'utf8'), box);
  for (const name of ['Seminyak', 'Kuta', 'Sanur', 'Canggu']) {
    const b = fs.readFileSync(here(`data/${name}.bin`)), [a, o] = JSON.parse(fs.readFileSync(here(`data/${name}.json`), 'utf8')).anchor; box.file_ = b.buffer.slice(b.byteOffset, b.byteOffset + b.length); const land_ = vm.runInContext('parse(file_)', box).terrain; if (!land_) continue;
    const { nx, nz, x0, z0, step: wide, heights } = land_, kx = LAT * Math.cos(a * Math.PI / 180);
    for (let q = 0; q < NY; q++) { const z = -(S0 + q * step * U - a) * LAT, v = (z - z0) / wide, j = Math.floor(v); if (j < 0 || j > nz - 2) continue;
      for (let p = 0; p < NX; p++) { const u = ((W0 + p * step * U - o) * kx - x0) / wide, i = Math.floor(u); if (i < 0 || i > nx - 2 || !land[q * NX + p]) continue;
        const s = u - i, t = v - j, k = j * nx + i, own = (heights[k] * (1 - s) + heights[k + 1] * s) * (1 - t) + (heights[k + nx] * (1 - s) + heights[k + nx + 1] * s) * t, f = Math.min(1, Math.min(u, nx - 1 - u, v, nz - 1 - v) * wide / 500), g = f * f * (3 - 2 * f), n = q * NX + p; height[n] = height[n] * (1 - g) + Math.max(0, own) * g; } } } }
const heightAt = (x, y) => { const p = Math.max(0, Math.min(NX - 1.001, x / step)), q = Math.max(0, Math.min(NY - 1.001, y / step)), i = Math.floor(p), j = Math.floor(q), u = p - i, v = q - j, k = j * NX + i; return (height[k] * (1 - u) + height[k + 1] * u) * (1 - v) + (height[k + NX] * (1 - u) + height[k + NX + 1] * u) * v; };
say('relief', NX, '×', NY, 'highest', Math.max(...Array.from({ length: NY }, (_, q) => height.subarray(q * NX, q * NX + NX).reduce((a, b) => Math.max(a, b), 0))).toFixed(0), 'm');

// ---- fields, woods, beaches, ponds; lakes, rivers and harbours apart
const GREEN = { 'n:wood': 1, 'l:forest': 1, 'n:wetland': 1, 'n:scrub': 2, 'n:heath': 2, 'n:grassland': 3, 'l:meadow': 3, 'l:grass': 3, 'l:greenery': 3, 'l:village_green': 3, 'l:recreation_ground': 3, 'l:cemetery': 3, 'l:greenfield': 3, 'p:pitch': 3, 'p:stadium': 3, 'l:farmland': 4, 'l:orchard': 5, 'l:vineyard': 5, 'l:plant_nursery': 5, 'l:farmyard': 6, 'l:allotments': 6, 'p:park': 0, 'p:garden': 0, 'p:golf_course': 0, 'p:playground': 0, 'n:water': 7, 'l:reservoir': 7, 'l:basin': 7, 'l:aquaculture': 7, 'l:salt_pond': 7, 'n:beach': 8, 'n:sand': 8, 'n:shingle': 8, 'm:pier': 9, 'm:breakwater': 10, 'm:groyne': 10 };
const holy = [], tally = {};
for (const [id, kind, tags, rings, outers = 1] of areas) {
  const all = rings.map(pts), outer = all.slice(0, outers);
  if (kind === 'l:religious' || kind === 'x:hindu') { for (const r of outer) holy.push([id, tags.name, r]); continue; }
  const g = GREEN[kind]; if (g === undefined || tags.tunnel === 'yes' || tags.covered === 'yes') continue;
  const size = outer.reduce((s, r) => s + Math.abs(area(r)), 0), c = outer[0][0], low = heightAt(...c) < 4;
  if (g === 7 && low && size > 600 && (/river|canal|dock|harbour|basin|lagoon/.test(tags.water || '') || size > 30000)) { waters.push([1, ...all.map(r => thinRing(r, 0.8))]); continue; }         // at the level of the sea: real water
  if (g === 7 && size > 30000) waters.push([Math.round(heightAt(...outer[0].reduce((s, p) => [s[0] + p[0] / outer[0].length, s[1] + p[1] / outer[0].length], [0, 0]))) || 2, ...all.map(r => thinRing(r, 2))]);       // a lake, at its own height: also on the map
  for (const r of outer) { if (Math.abs(area(r)) < (g === 7 ? 25 : 60)) continue; const s = thinRing(r, g === 9 ? 0.4 : g === 7 || g === 8 || g === 10 ? 0.8 : 2), xs = s.map(p => p[0]), ys = s.map(p => p[1]);
    for (let i = Math.floor(Math.min(...xs) / SIDE); i <= Math.floor(Math.max(...xs) / SIDE); i++) for (let j = Math.floor(Math.min(...ys) / SIDE); j <= Math.floor(Math.max(...ys) / SIDE); j++) { if (i < 0 || j < 0 || i >= NI || j >= NJ) continue; const part = cutRing(s, i * SIDE, j * SIDE, (i + 1) * SIDE, (j + 1) * SIDE); if (part.length > 2) { tileAt(i, j).greens.push([g, part]); tally['green ' + g] = (tally['green ' + g] || 0) + 1; } } }
}
say('waters', waters.length, 'temple grounds', holy.length, JSON.stringify(tally));

// ---- streets, rivers and bridges
const ROAD = { footway: 0, path: 0, steps: 0, cycleway: 0, bridleway: 0, service: 1, track: 1, residential: 2, unclassified: 2, living_street: 2, road: 2, yes: 2, tertiary: 3, tertiary_link: 3, secondary: 4, secondary_link: 4, primary: 5, primary_link: 5, trunk: 6, trunk_link: 6, motorway: 7, motorway_link: 7, pedestrian: 8 };
const WIDE = [2.4, 4, 6.5, 8.5, 10.5, 13, 14, 15, 5.5], STREAM = { river: 9, stream: 3, canal: 3.5, drain: 1.6, ditch: 1.2 }, wetIndex = waters.filter(w => w[0] === 1).map(([, ...r]) => { const xs = r[0].map(p => p[0]), ys = r[0].map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), r]; });
const landAt = (x, y) => { const p = Math.round(x / step), q = Math.round(y / step); return p < 0 || q < 0 || p >= NX || q >= NY ? 0 : land[q * NX + p]; }, wet = (x, y) => (!landAt(x, y) && !coast.some(r => inRing(r, x, y))) || wetIndex.some(([a, b, c, d, r]) => x > a && x < c && y > b && y < d && r.reduce((h, q) => h !== inRing(q, x, y), false));
const long = l => l.slice(1).reduce((s, p, i) => s + Math.hypot((p[0] - l[i][0]) * MX, (p[1] - l[i][1]) * MY), 0), main = []; let count = 0;
for (const [id, kind, tags, p] of raw) {
  const [family, sort] = kind.split(':'); let line = pts(p); if (line.some(([x, y]) => x < 0 || y < 0 || x > NI * SIDE || y > NJ * SIDE)) continue;
  if (family === 'w' && STREAM[sort] && !(tags.tunnel && tags.tunnel !== 'no')) { for (const [i, j, run] of cutLine(thin(line, 1))) tileAt(i, j).lines.push([32, Math.round(STREAM[sort] * 5), 0, run]); if (sort === 'river') main.push([9, tags.name || '', thin(line, 18)]); continue; }
  if (family === 'ferry') { main.push([10, '', thin(line, 60)]); continue; }
  if (family !== 'h' || ROAD[sort] === undefined || tags.tunnel && tags.tunnel !== 'no' || String(tags.layer || '').startsWith('-')) continue;
  const k = ROAD[sort], name = DOUBTFUL.has(tags.name) ? '' : tags.name || ''; if (k >= 3 && k < 8) main.push([k, name, thin(line, 14)]);
  line = thin(line, 0.5); const lanes = parseFloat(tags.lanes) || 0, width = Math.min(34, Math.max(2.4, parseFloat(tags.width) || Math.max(WIDE[k], lanes * 3.3)));
  if (tags.bridge && tags.bridge !== 'no') { const seen = []; for (let i = 1; i < line.length; i++) for (let t = 0; t <= 1; t += 0.125) seen.push([line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t]); const over = seen.some(q => wet(...q)), layer = parseInt(tags.layer) || 0, raised = !over && layer >= 1 && k >= 3 && k < 8 && long(line) >= 24;
    if (over || raised) { for (const [i, j, run] of cutLine(line)) tileAt(i, j).lines.push([48 + (over ? 0 : Math.min(4, layer) * 2), Math.round(width * 2), 0, run]); if (raised) continue; } }
  for (const [i, j, run] of cutLine(line)) { const t = tileAt(i, j); t.lines.push([k, 0, k > 0 && k < 8 ? word(t, name) : 0, run]); count++; }
}
say('street pieces', count, 'on the map', main.length);

// ---- houses; `code` 40: the map says it is a hotel, 41: a large shop, an office or a warehouse (hotels.js draws both)
const FLOORS = { 1450773814: 10 };                    // the ten floors of Sanur's one tall hotel, older than the rule that keeps the others under the palms; the map does not say them
const b = fs.readFileSync(path.join(DIST, 'buildings.bin')); let p = 0, rect = 0, poly = 0, sunk = 0; const near = new Map(), cellOf = (x, y) => Math.floor(x / 900) * 100000 + Math.floor(y / 900);
while (p < b.length) {
  const id = b.readDoubleLE(p), k = b[p + 8], mapped = b[p + 9], tall = b.readUInt16LE(p + 10) / 10, n = b[p + 12], rings = []; p += 13;
  for (let r = 0; r < n; r++) { const m = b.readUInt16LE(p), ring = []; p += 2; for (let i = 0; i < m; i++, p += 8) ring.push([ux(b.readInt32LE(p + 4)), uy(b.readInt32LE(p))]); rings.push(ring); }
  const r = rings[0]; if (r.length < 3 || r.some(([x, y]) => x < 0 || y < 0 || x >= NI * SIDE || y >= NJ * SIDE)) continue;
  const cx = r.reduce((s, q) => s + q[0], 0) / r.length, cy = r.reduce((s, q) => s + q[1], 0) / r.length; if (!landAt(cx, cy) && !coast.some(q => inRing(q, cx, cy))) { sunk++; continue; }
  const size = Math.abs(area(r)); if (size < 5) continue;
  const osm = id < 0 ? 'r' + -id : String(id), levels = FLOORS[id] || mapped, code = k === 3 || FLOORS[id] ? 40 : size >= 500 && [5, 6, 8, 15].includes(k) ? 41 : 0, hint = tall || levels * 3.3, style = k === 7 || k === 12 ? 3 : k === 13 || k === 14 ? 4 : hint >= 15 ? 1 : BALINESE, seed = Math.floor(fnv(osm) * 256) % 256;
  const [, base, spread] = TABLE[style].find(t => size < t[0]), h = tall || (levels ? levels * 3.1 + 1 : base + fnv(osm + '_h') * spread), t = of(cx, cy);
  const e = r.length === 4 && [0, 1].map(i => [(r[i + 1][0] - r[i][0]) * MX, (r[i + 1][1] - r[i][1]) * MY]), w = e && Math.hypot(...e[0]), d = e && Math.hypot(...e[1]), skew = e && Math.abs(e[0][0] * e[1][0] + e[0][1] * e[1][1]) / (w * d), shut = e && Math.hypot((r[0][0] + r[2][0] - r[1][0] - r[3][0]) * MX, (r[0][1] + r[2][1] - r[1][1] - r[3][1]) * MY);
  { const c = cellOf(cx, cy); if (!near.has(c)) near.set(c, []); near.get(c).push(r); }
  if (e && skew < 0.03 && shut < 0.5 && w < 63 && d < 63 && h <= 25.5 && style === BALINESE && !code) { let a = Math.atan2(e[0][1], e[0][0]) / Math.PI * 256; a = Math.round(a < 0 ? a + 256 : a) % 256; t.rects.push([Math.min(65535, Math.round(cx) - t.i * SIDE), Math.round(cy) - t.j * SIDE, Math.round(w * 4), Math.round(d * 4), a, seed, Math.round(h * 10)]); rect++; }
  else { t.polys.push([code ? BALINESE : style, code, seed, Math.round(Math.min(650, Math.max(2.5, h)) * 10), rings.map(q => thinRing(q, 0.2)).filter(q => q.length > 2 && q.length < 256).slice(0, 8)]); poly++; }
}
say('houses', rect, 'other shapes', poly, 'in the sea', sunk);

// ---- temples on their mapped grounds, as build_web_data.py lays them out: the wall follows the outline, the gate faces the street, the towers are typical
const TIERS = { 1: 2.6, 3: 3.6, 5: 4.4 }, m2 = (x, y) => [x / MX, y / MY], seg = (x, y, a, c) => { const dx = (c[0] - a[0]) * MX, dy = (c[1] - a[1]) * MY, px = (x - a[0]) * MX, py = (y - a[1]) * MY, t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - t * dx, py - t * dy); };
const ringFar = (x, y, r) => Math.min(...r.map((a, i) => seg(x, y, a, r[(i + 1) % r.length]))); let temples = 0; const sites = [];
for (const [id, name, given] of holy) {
  let ring = thinRing(given, 0.5); const size = Math.abs(area(ring)); if (size < 60 || size > 30000 || ring.length < 3 || ring.length > 200) continue; if (area(ring) > 0) ring.reverse();       // as the worker expects them, once z runs south
  const c = ring.reduce((s, q) => [s[0] + q[0] / ring.length, s[1] + q[1] / ring.length], [0, 0]); if (sites.some(s => Math.hypot((s[0] - c[0]) * MX, (s[1] - c[1]) * MY) < 12)) continue; sites.push([...c, name || '']);
  const t = of(...c), streets = []; for (const di of [-1, 0, 1]) for (const dj of [-1, 0, 1]) { const o = tiles.get((t.i + di) * 100 + t.j + dj); if (o) for (const [k, , , l] of o.lines) if (k < 9) for (let i = 1; i < l.length; i++) if (Math.abs(l[i][0] - c[0]) < 3000 && Math.abs(l[i][1] - c[1]) < 3000) streets.push([l[i - 1], l[i]]); }
  const len = i => Math.hypot((ring[(i + 1) % ring.length][0] - ring[i][0]) * MX, (ring[(i + 1) % ring.length][1] - ring[i][1]) * MY), mid = i => [(ring[i][0] + ring[(i + 1) % ring.length][0]) / 2, (ring[i][1] + ring[(i + 1) % ring.length][1]) / 2]; let wide = ring.map((_, i) => i).filter(i => len(i) >= 9); if (!wide.length) wide = [ring.map((_, i) => i).sort((a, q) => len(q) - len(a))[0]];
  const close = i => streets.length ? Math.min(...streets.map(([a, q]) => seg(...mid(i), a, q))) : -len(i), gate = wide.map(i => [close(i), i]).sort((a, q) => a[0] - q[0])[0][1]; ring = [...ring.slice(gate), ...ring.slice(0, gate)];
  const [gx, gy] = mid(0), span = len(0), ax = (ring[1][0] - ring[0][0]) * MX / span, ay = (ring[1][1] - ring[0][1]) * MY / span, seed = Math.floor(fnv(String(Math.abs(id))) * 256) % 256, small = size < 400;
  const box = (x, y, l, w) => [[-l, -w], [l, -w], [l, w], [-l, w]].map(([u, v]) => { const [dx, dy] = m2((u * ax - v * ay) / 2, (u * ay + v * ax) / 2); return [Math.round(x + dx), Math.round(y + dy)]; });
  t.polys.push([BALINESE, 25, seed, 26, [ring]], [BALINESE, 27, seed, small ? 52 : 74, [box(gx, gy, Math.min(small ? 5.9 : 8.4, span), 2.4)]]);
  const built = []; for (const di of [-900, 0, 900]) for (const dj of [-900, 0, 900]) built.push(...(near.get(cellOf(c[0] + di, c[1] + dj)) || [])); const xs = ring.map(q => q[0]), ys = ring.map(q => q[1]), grid = [], [sx, sy] = m2(Math.max(1.5, Math.sqrt(size) / 40), Math.max(1.5, Math.sqrt(size) / 40));
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += sx) for (let y = Math.min(...ys); y <= Math.max(...ys); y += sy) if (inRing(ring, x, y)) grid.push([x, y]); grid.sort((a, q) => Math.hypot((q[0] - gx) * MX, (q[1] - gy) * MY) - Math.hypot((a[0] - gx) * MX, (a[1] - gy) * MY)); const placed = [];
  for (const n of size > 5000 ? [5, 5, 3, 3, 3, 1, 1] : small ? [3, 1] : [5, 3, 3, 1]) { const side = TIERS[n]; for (const [x, y] of grid) if (ringFar(x, y, ring) >= side / 2 + 1 && placed.every(([a, q]) => Math.hypot((x - a) * MX, (y - q) * MY) >= side + 2.5) && !built.some(o => Math.abs(o[0][0] - x) < 900 && (inRing(o, x, y) || ringFar(x, y, o) < side / 2 + 0.5))) { t.polys.push([BALINESE, 26, seed, Math.round((3.4 + n * 1.3) * 10), [box(x, y, side, side)]]); placed.push([x, y]); break; } }
  temples++;
}
say('temples', temples);

// ---- names: villages for everybody, and what is public by its name; a business only by its kind
const POI = [[1, t => t.amenity === 'place_of_worship' || t.historic === 'wayside_shrine', 1], [2, t => /^(restaurant|cafe|fast_food|bar|pub|ice_cream|food_court)$/.test(t.amenity)], [3, t => t.amenity === 'marketplace', 1], [4, t => t.shop], [5, t => /^(hotel|guest_house|hostel|chalet|apartment|resort)$/.test(t.tourism) || t.leisure === 'resort'], [6, t => /^(school|kindergarten|university|college|library|townhall|community_centre|police|post_office)$/.test(t.amenity)], [7, t => /^(hospital|clinic|pharmacy|doctors)$/.test(t.amenity)], [8, t => /^(bank|atm|bureau_de_change)$/.test(t.amenity)], [9, t => t.amenity === 'fuel'], [10, t => t.tourism === 'viewpoint' || t.tourism === 'attraction' || t.natural === 'waterfall' || t.historic && t.historic !== 'wayside_shrine', 1], [11, t => t.natural === 'peak' || t.natural === 'volcano', 1], [12, t => t.leisure && /^(park|pitch|stadium|sports_centre|fitness_centre)$/.test(t.leisure)], [13, t => t.natural === 'beach', 1], [14, t => t.natural === 'tree'], [15, t => t.highway === 'traffic_signals']];
// what one goes to see keeps its name when it is a place of Bali's own; whatever might be somebody's business is only told by its kind
const SEEN = /^(pura|puri|taman|air terjun|air panas|pantai|goa|danau|bukit|istana|kertha|bunut|desa budaya|kolam|pasar|sangeh$|garuda wisnu|kanto lampo|tibumana|nyang nyang)|(rice terraces?|water palace|waterfall|beach|billabong|blowhole|tear|lava field)$/i, COMMON = /^(rice|sunset|sunrise|view|small|local|hidden|black sand|golden|bukit (chili|timbis|tele))|raft|paragl|swing|coffee|resort|school|10\.000|https?:/i;
const seen = name => !!name && name.length < 34 && SEEN.test(name) && !COMMON.test(name);
const SPELT = { 'Tahan Lot': 'Tanah Lot' };                                        // slips of the pen in the map
const places = [], peaks = [], sights = []; let marks = 0;
for (const [, la, lo, tags] of lines('points.jsonl')) {
  const x = ux(lo), y = uy(la); if (x < 0 || y < 0 || x >= NI * SIDE || y >= NJ * SIDE || !landAt(x, y)) continue;
  if (tags.place && tags.name) { const rank = { city: 0, town: 1, suburb: 2, village: 2, neighbourhood: 3, hamlet: 3, quarter: 3, island: 1, islet: 3 }[tags.place]; if (rank !== undefined) places.push([x, y, rank, SPELT[tags.name] || tags.name]); continue; }
  const kind = POI.find(q => q[1](tags)); if (!kind) continue; const t = of(x, y); t.names.push([x, y, kind[0], kind[2] && !(kind[0] === 10 && (!seen(tags.name) || tags.website || tags.phone || tags.brand || tags.operator || tags['contact:phone'] || tags['contact:website'])) ? word(t, tags.name) : 0]); marks++;
  if (kind[0] === 11 && tags.name) peaks.push([x, y, Math.round(parseFloat(tags.ele) || heightAt(x, y)), tags.name]); if (kind[0] === 10 && tags.name && /viewpoint|attraction/.test(tags.tourism || '') && !(tags.website || tags.phone || tags.brand || tags.operator) && seen(tags.name)) sights.push([x, y, tags.name]);
}
say('villages', places.length, 'peaks', peaks.length, 'sights', sights.length, 'marks', marks);

// ---- written out
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(path.join(OUT, 't'), { recursive: true });
class Out { constructor() { this.b = Buffer.alloc(1 << 22); this.p = 0; } u8(v) { this.b[this.p++] = v; } u16(v) { this.b.writeUInt16LE(Math.max(0, Math.min(65535, v)), this.p); this.p += 2; } i16(v) { this.b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v))), this.p); this.p += 2; } i32(v) { this.b.writeInt32LE(Math.round(v), this.p); this.p += 4; } text(s) { const t = Buffer.from(s).subarray(0, 255); this.u8(t.length); t.copy(this.b, this.p); this.p += t.length; } get done() { return this.b.subarray(0, this.p); } }
/// "BAL1", u16 × 7: rects, polys, lines, greens, marks, words, and 1 when there is relief; the rects by column: x, y (u16, millionths of a degree from the
/// tile's south-west corner), w, d (u8, quarters of a metre), a (u8, 256ths of a half turn from the east), seed, height (u8, decimetres); polys: u8 style,
/// code, seed, rings, u16 height (dm), then rings of u8 n, n × (i16 x, i16 y); lines: u8 kind, wide, u16 word, n, points; greens: u8 kind, 0, u16 n, points;
/// marks: i16 x, y, u8 kind, 0, u16 word; words: u8 length, UTF-8; relief: 41 × 41 i16 (dm), rows from the south.
function tile(t) {
  const o = new Out(), x0 = t.i * SIDE, y0 = t.j * SIDE; o.b.write('BAL1', 0, 'latin1'); o.p = 4; let any = 0; for (let q = 0; q <= DEM; q++) for (let c = 0; c <= DEM; c++) any = Math.max(any, height[(t.j * DEM + q) * NX + t.i * DEM + c]);
  t.rects.sort((a, c) => a[1] - c[1] || a[0] - c[0]); for (const n of [t.rects, t.polys, t.lines, t.greens, t.names, t.text]) o.u16(n.length); o.u16(any > 0.05 ? 1 : 0);
  for (const k of [0, 1]) for (const r of t.rects) o.u16(r[k]); for (const k of [2, 3, 4, 5, 6]) for (const r of t.rects) o.u8(r[k]);
  const points = l => { for (const [x, y] of l) { o.i16(x - x0); o.i16(y - y0); } };
  for (const [style, code, seed, h, rings] of t.polys) { o.u8(style); o.u8(code); o.u8(seed); o.u8(rings.length); o.u16(h); for (const r of rings) { o.u8(r.length); points(r); } }
  for (const [k, wide, name, l] of t.lines) { o.u8(k); o.u8(wide); o.u16(name); o.u16(l.length); points(l); } for (const [k, l] of t.greens) { o.u8(k); o.u8(0); o.u16(l.length); points(l); }
  for (const [x, y, k, name] of t.names) { o.i16(x - x0); o.i16(y - y0); o.u8(k); o.u8(0); o.u16(name); } for (const s of t.text) o.text(s);
  if (any > 0.05) for (let q = 0; q <= DEM; q++) for (let c = 0; c <= DEM; c++) o.i16(height[(t.j * DEM + q) * NX + t.i * DEM + c] * 10); return o.done;
}
for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) { let any = false; for (let q = 0; q <= DEM && !any; q++) for (let c = 0; c <= DEM && !any; c++) any = !!land[(j * DEM + q) * NX + i * DEM + c]; if (any) tileAt(i, j); }
let total = 0, most = 0; const have = Array.from({ length: NJ }, () => Array(NI).fill('.')); for (const t of tiles.values()) { const d = tile(t); fs.writeFileSync(path.join(OUT, 't', `${t.i}_${t.j}.bin`), d); total += d.length; most = Math.max(most, d.length); have[t.j][t.i] = '#'; }
// the island: coast and great waters whole (to play with and for the map), the main roads and rivers, a coarse relief, the names
const o = new Out(); o.b = Buffer.alloc(1 << 24); o.b.write('BAI1', 0, 'latin1'); o.p = 4; const C = 8, cx = Math.floor((NX - 1) / C) + 1, cy = Math.floor((NY - 1) / C) + 1;
o.i32(coast.length); o.i32(waters.length); o.i32(main.length); o.u16(cx); o.u16(cy); const chain = l => { o.i32(l.length); let [x, y] = [0, 0]; for (const q of l) { let dx = q[0] - x, dy = q[1] - y; if (q === l[0]) { o.i32(q[0]); o.i32(q[1]); } else { if (Math.abs(dx) > 32767 || Math.abs(dy) > 32767) throw new Error('a step too long'); o.i16(dx); o.i16(dy); } [x, y] = q; } };
const joined = l => { const out = [l[0]]; for (const q of l.slice(1)) { const a = out[out.length - 1], n = Math.ceil(Math.max(Math.abs(q[0] - a[0]), Math.abs(q[1] - a[1])) / 32000); for (let k = 1; k < n; k++) out.push([Math.round(a[0] + (q[0] - a[0]) * k / n), Math.round(a[1] + (q[1] - a[1]) * k / n)]); out.push(q); } return out; };
for (const r of coast) chain(joined(r)); for (const [level, ...rings] of waters) { o.i16(level); o.u16(rings.length); for (const r of rings) chain(joined(r)); } for (const [k, , l] of main) { o.i16(k); chain(joined(l)); }
for (let q = 0; q < cy; q++) for (let c = 0; c < cx; c++) o.i16(land[q * C * NX + c * C] ? Math.max(1, height[q * C * NX + c * C]) : 0); fs.writeFileSync(path.join(OUT, 'island.bin'), o.done);
const regencies = lines('regencies.jsonl').map(([, name, rings]) => [name, ...rings.map(pts).sort((a, q) => Math.abs(area(q)) - Math.abs(area(a))).slice(0, 1).map(r => { const s = thinRing(r, 60); return s.reduce((v, q) => [v[0] + q[0] / s.length, v[1] + q[1] / s.length], [0, 0]).map(Math.round); })]);
places.sort((a, c) => a[2] - c[2]); peaks.sort((a, c) => c[2] - a[2]);
// the towns of the game: where each lies, and the box it is played in (metres from its own origin, x0 z0 x1 z1)
const DATA = path.resolve(OUT, '..'), json = f => JSON.parse(fs.readFileSync(path.join(DATA, f)));
const towns = !fs.existsSync(path.join(DATA, 'cities')) ? [] : fs.readdirSync(path.join(DATA, 'cities'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => json(`cities/${d.name}/city.json`)).map(c => {
  const [lat, lon] = c.anchor || json(fs.existsSync(path.join(DATA, c.id + '.json')) ? c.id + '.json' : `story/${c.id}.json`).anchor, { minX, minZ, maxX, maxZ } = c.area;
  return { id: c.id, name: c.short || c.name, at: [Math.round((lon - W0) * 1e6), Math.round((lat - S0) * 1e6)], lat, area: [minX, minZ, maxX, maxZ] };
});
fs.writeFileSync(path.join(OUT, 'island.json'), JSON.stringify({ towns, grid: { west: W0, south: S0, tile: D, wide: NI, high: NJ }, tiles: have.map(r => r.join('')), regencies, places, peaks: peaks.slice(0, 160), sights: sights.slice(0, 260), roads: [...new Set(main.map(m => m[1]).filter(Boolean))].length }));
say('tiles', tiles.size, (total / 1e6).toFixed(1), 'MB, largest', (most / 1000).toFixed(0), 'KB; island', (o.p / 1000).toFixed(0), 'KB', (fs.statSync(path.join(OUT, 'island.json')).size / 1000).toFixed(0), 'KB of names');
