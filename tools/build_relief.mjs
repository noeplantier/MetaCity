// The lie of the land under the towns of the Island Story: node tools/build_relief.mjs <relief-dir> [web/island] [Town…]
//   <relief-dir>  S09E115.hgt.gz (SRTM, one arc second, as served by the Terrain Tiles of AWS open data; see tools/build_bali.mjs)
// Their ground files (data/<Town>.bin) were made level. This writes the survey's relief at the end of each, the way
// Uluwatu has had its own from the start: shaved of roofs and trees, smoothed, brought down to the beaches and to the
// banks of the rivers, level where the game has built something by hand. Running it again gives the same files.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import zlib from 'node:zlib';
const [RELIEF, ROOT = 'web/island', ...only] = process.argv.slice(2), here = p => path.resolve(ROOT, p);
const TOWNS = ['Canggu', 'Seminyak', 'Kuta', 'Sanur'].filter(t => !only.length || only.includes(t));
const STEP = 16, ROUND = 1050 + 120 + STEP;          // metres between two heights; how far the country round a town is drawn (land.js, around)
const GAIN = 1.5;                                    // the survey sees one height every thirty metres, and an average at that: the slopes one walks are steeper
const STEEP = 0.125, SHORE = 0.045, BED = -1.6;       // the banks of a river, a beach, and the bottom

const { Land } = await import(here('js/land.js')), { loadCity } = await import(here('js/cities.js')), { reserved } = await import(here('js/disorder.js'));
const box = vm.createContext({ module: { exports: {} }, console, performance, TextDecoder, Uint8Array }); box.importScripts = (...f) => f.forEach(n => vm.runInContext(fs.readFileSync(here('js/' + n), 'utf8'), box)); vm.runInContext(fs.readFileSync(here('js/worker.js'), 'utf8'), box);
const bytes = p => { const b = fs.readFileSync(here(p)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const land = await Land.open(async p => bytes(p)), LAT = 111320;

// ---- the survey, shaved and smoothed; 0 to 40 metres of it matter here
const N = 3601, C0 = 0, R0 = Math.floor(0.55 * 3600), R1 = Math.ceil(0.80 * 3600), C1 = Math.ceil(0.34 * 3600), W = C1 - C0, H = R1 - R0, dem = new Float32Array(W * H);
{ const b = zlib.gunzipSync(fs.readFileSync(path.join(RELIEF, 'S09E115.hgt.gz'))); for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) dem[r * W + c] = Math.max(0, b.readInt16BE(((r + R0) * N + c + C0) * 2)); }
const pass = (src, f) => { const mid = new Float32Array(src.length), out = new Float32Array(src.length); for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const q = r * W + c; mid[q] = f(src[q - (c > 0)], src[q], src[q + (c < W - 1)]); } for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const q = r * W + c; out[q] = f(mid[q - (r > 0 ? W : 0)], mid[q], mid[q + (r < H - 1 ? W : 0)]); } return out; };
const mean = (a, b, c) => (a + 2 * b + c) / 4; let g = pass(pass(dem, Math.min), Math.max); for (let k = 0; k < 3; k++) g = pass(g, mean);
const survey = (lat, lon) => { const y = (-8 - lat) * 3600 - R0, x = (lon - 115) * 3600 - C0, r = Math.max(0, Math.min(H - 2, Math.floor(y))), c = Math.max(0, Math.min(W - 2, Math.floor(x))), v = y - r, u = x - c, k = r * W + c; return (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + W] * (1 - u) + g[k + W + 1] * u) * v; };

const soft = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/// The lower of the two, without an edge where they cross.
const under = (a, b, k) => { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h); };

for (const name of TOWNS) {
  const file = `data/${name}.bin`, buffer = bytes(file); box.file_ = buffer; const town = vm.runInContext('parse(file_)', box), T = await loadCity(name, async f => JSON.parse(fs.readFileSync(here(f), 'utf8')));
  const [lat, lon] = JSON.parse(fs.readFileSync(here(`data/${name}.json`), 'utf8')).anchor, kx = LAT * Math.cos(lat * Math.PI / 180), frame = land.frame(land.at(lat, lon), lat), { minX, maxX, minZ, maxZ } = T.area;
  const x0 = Math.floor((minX - ROUND) / STEP) * STEP, z0 = Math.floor((minZ - ROUND) / STEP) * STEP, nx = Math.ceil((maxX + ROUND - x0) / STEP) + 1, nz = Math.ceil((maxZ + ROUND - z0) / STEP) + 1;

  // where there is water: the sea, and the rivers as the town and the island have them, on a grid of four metres
  const r = 4, w = (nx - 1) * STEP / r + 1, h = (nz - 1) * STEP / r + 1, at = { w, h, x0, z0, r }, round = land.shores(frame.from((minX + maxX) / 2, (minZ + maxZ) / 2), ((maxX - minX) / 2 + ROUND) * 1e6 / kx, ((maxZ - minZ) / 2 + ROUND) * 1e6 / LAT);
  const local = c => { const out = []; for (let i = 0; i < c.length; i += 2) out.push(frame.to([c[i], c[i + 1]])); return out; }, size = q => Math.abs(q.reduce((s, p, i) => { const o = q[(i + q.length - 1) % q.length]; return s + o[0] * p[1] - p[0] * o[1]; }, 0) / 2);
  const dry = new Uint8Array(w * h), sea = new Uint8Array(w * h), river = new Uint8Array(w * h); box.at_ = at;
  const mark = (rings, fn) => { box.rings_ = rings; box.fn_ = fn; vm.runInContext('dots(rings_, at_, fn_)', box); };
  for (const c of round.coast) mark([local(c)], k => { dry[k] = 1; }); for (let k = 0; k < sea.length; k++) sea[k] = 1 - dry[k];
  for (const rings of round.waters) mark(rings.map(local), k => { river[k] = 1; });
  for (const rings of town.water) { const wide = size(rings[0]) > 1e5; mark(rings, k => { (wide ? sea : river)[k] = 1; }); }
  const reach = on => { box.on_ = on; return vm.runInContext('reaches(on_, at_.w, at_.h)', box); }, offSea = reach(sea), offRiver = reach(river), wetAll = sea.map((v, k) => v || river[k]), out = reach(wetAll.map(v => 1 - v));

  const heights = new Float32Array(nx * nz), sub = STEP / r;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * sub * w + i * sub, x = x0 + i * STEP, z = z0 + j * STEP; if (sea[k]) { heights[j * nx + i] = -Math.min(-BED, 0.1 + out[k] * r * 0.09); continue; } if (river[k]) { heights[j * nx + i] = 0.1; continue; }       // the sea is a sheet of its own; a river is drawn on its bed
    const top = survey(lat - z / LAT, lon + x / kx) * GAIN + 0.6, s = offSea[k] * r, v = offRiver[k] * r;
    const beach = 0.1 + s * SHORE + 0.0011 * s * s, bank = 0.35 + STEEP * v * (0.55 + 0.45 * soft(0, 40, v));      // low by the water, then up
    heights[j * nx + i] = Math.max(0.1, under(under(top, beach, 1.2), bank, 1.6));
  }
  // level where the game has built by hand, and round it a slope back to the land
  const read = (x, z) => { const u = (x - x0) / STEP, v = (z - z0) / STEP, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, k = j * nx + i; return (heights[k] * (1 - s) + heights[k + 1] * s) * (1 - t) + (heights[k + nx] * (1 - s) + heights[k + nx + 1] * s) * t; };
  const shelves = (T.scene.clearings || []).concat((T.scene.sacred || []).map(b => [b.x, b.z, Math.hypot(b.hw, b.hd)])).filter(([, , r]) => r > 6).map(([x, z, r]) => [x, z, r, read(x, z)]), was = heights.slice();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (was[k] < 0) continue; let sum = 0, all = 0; for (const [x, z, r, y] of shelves) { const f = 1 - soft(r + STEP * 0.8, r + STEP * 0.8 + 46, Math.hypot(x0 + i * STEP - x, z0 + j * STEP - z)); sum += f * y; all += f; } if (all > 0) heights[k] = Math.max(0.1, (was[k] * Math.max(0, 1 - all) + sum) / Math.max(1, all)); }

  // the end of the file: 1, 0, the grid, and its heights in tenths of a metre
  const body = Buffer.from(buffer), end = town.terrain ? body.length - (18 + town.terrain.heights.length * 2) : body.length - 1, tail = Buffer.alloc(18 + nx * nz * 2); if (body[end] !== (town.terrain ? 1 : 0)) throw new Error('Not the end of ' + file);
  tail.writeUInt8(1, 0); tail.writeUInt16LE(nx, 2); tail.writeUInt16LE(nz, 4); tail.writeFloatLE(x0, 6); tail.writeFloatLE(z0, 10); tail.writeFloatLE(STEP, 14); heights.forEach((v, k) => tail.writeInt16LE(Math.round(v * 10), 18 + k * 2));
  fs.writeFileSync(here(file), Buffer.concat([body.subarray(0, end), tail]));
  const slopes = []; for (let j = 1; j < nz; j++) for (let i = 1; i < nx; i++) { const x = x0 + i * STEP, z = z0 + j * STEP, k = j * nx + i; if (x > minX && x < maxX && z > minZ && z < maxZ && heights[k] > 0) slopes.push(Math.hypot(heights[k] - heights[k - 1], heights[k] - heights[k - nx]) / STEP * 100); } slopes.sort((a, b) => a - b);
  console.log(name, nx, '×', nz, 'highest', Math.max(...heights).toFixed(1), 'm; slopes in the town: median', slopes[slopes.length >> 1].toFixed(1) + '%, one in ten over', slopes[Math.floor(slopes.length * 0.9)].toFixed(1) + '%, steepest', slopes.at(-1).toFixed(1) + '%; shelves', shelves.length, '; file', (body.length / 1024).toFixed(0), '→', ((end + tail.length) / 1024).toFixed(0), 'KB');
}
