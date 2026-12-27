// The country round and between the towns, for the geometry worker (worker.js): the tiles of the island (data/bali/, made by
// tools/build_bali.mjs from OpenStreetMap and a survey of the relief) become a district like those of the towns. Two grounds
// that overlap agree on everything in the part they share: heights are read at the same spots of the island, and each small
// thing throws its dice by where it stands there (`dice`), not by when its turn comes.
'use strict';
const SIDE = 20000, NODES = 40;                        // a tile: so many millionths of a degree wide, and so many steps of relief
const RELIEF_STEP = 25;                                // metres between two heights of a ground
const DRAWN = new Set([7, 8, 9, 10, 11]);                  // water, beaches, piers and breakwaters keep a clean edge: drawn as they are, like the streets
const STONES = [[208, 202, 184], [190, 112, 84], [104, 98, 92]];      // what the temples are built of: limestone on the Bukit, brick in the plains, lava stone by the volcanoes

const BED = Math.fround(-1.6);                         // metres: how deep the relief lies under the sea

const DRY = 145000;                                    // south of here, in units, the island is limestone: nothing much grows on the Bukit

/// Where the origin of the ground's coordinates lies on the island, in metres; null in a town, whose things keep the one run of dice they always had.
let islandAt = null;
/// Dice for the small things. `at(x, z)`: from here on, those of the thing that stands there.
function dice(seed) {
  let roll = random(seed); const rnd = () => roll();
  rnd.at = (x, z) => { if (islandAt) rnd.on(Math.imul(Math.round((x + islandAt[0]) * 2), 73856093) ^ Math.imul(Math.round((z + islandAt[1]) * 2), 19349663)); };
  rnd.on = key => { if (islandAt) roll = random((Math.imul(key, 31) + seed) >>> 0); };
  return rnd;
}

/// The first line of the island's own grid of `step` metres at or after `v`, on the ground: axis 0 runs east, 1 south.
const onGrid = (v, axis, step) => Math.ceil((v + islandAt[axis]) / step) * step - islandAt[axis];

/// One tile as it is in its file (tools/build_bali.mjs says how).
function readTile(buffer) {
  const v = new DataView(buffer); if (v.getUint32(0, false) !== 0x42414c31) throw new Error('Not a tile of the island');
  const [rects, polys, lines, greens, marks, words, high] = [0, 1, 2, 3, 4, 5, 6].map(i => v.getUint16(4 + i * 2, true)); let o = 18;
  const u16 = n => { const a = new Uint16Array(n); for (let i = 0; i < n; i++, o += 2) a[i] = v.getUint16(o, true); return a; }, u8 = n => { const a = new Uint8Array(buffer, o, n); o += n; return a; };
  const points = n => { const a = new Int16Array(n * 2); for (let i = 0; i < n * 2; i++, o += 2) a[i] = v.getInt16(o, true); return a; };
  const t = { n: rects, x: u16(rects), y: u16(rects), w: u8(rects), d: u8(rects), a: u8(rects), seed: u8(rects), h: u8(rects), polys: [], lines: [], greens: [], marks: [], words: [], relief: null };
  for (let i = 0; i < polys; i++) { const p = { style: v.getUint8(o), code: v.getUint8(o + 1), seed: v.getUint8(o + 2), h: v.getUint16(o + 4, true) / 10, rings: [] }, n = v.getUint8(o + 3); o += 6; for (let k = 0; k < n; k++) { const m = v.getUint8(o++); p.rings.push(points(m)); } t.polys.push(p); }
  for (let i = 0; i < lines; i++) { const l = { kind: v.getUint8(o), wide: v.getUint8(o + 1), name: v.getUint16(o + 2, true) }, n = v.getUint16(o + 4, true); o += 6; l.p = points(n); t.lines.push(l); }
  for (let i = 0; i < greens; i++) { const kind = v.getUint8(o), n = v.getUint16(o + 2, true); o += 4; t.greens.push({ kind, p: points(n) }); }
  for (let i = 0; i < marks; i++, o += 8) t.marks.push([v.getInt16(o, true), v.getInt16(o + 2, true), v.getUint8(o + 4), v.getUint16(o + 6, true)]);
  const text = new TextDecoder(); for (let i = 0; i < words; i++) { const n = v.getUint8(o++); t.words.push(text.decode(new Uint8Array(buffer, o, n))); o += n; }
  if (high) { t.relief = new Int16Array((NODES + 1) ** 2); for (let i = 0; i < t.relief.length; i++, o += 2) t.relief[i] = v.getInt16(o, true); }
  return t;
}

/// A ring cut to a box, [x0, z0, x1, z1] (Sutherland and Hodgman).
function boxed(ring, [x0, z0, x1, z1]) {
  for (const [k, lim, sign] of [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]]) {
    const out = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[(i + ring.length - 1) % ring.length], b = ring[i], ia = (a[k] - lim) * sign >= 0, ib = (b[k] - lim) * sign >= 0;
      if (ia !== ib) { const t = (lim - a[k]) / (b[k] - a[k]), q = []; q[k] = lim; q[1 - k] = a[1 - k] + (b[1 - k] - a[1 - k]) * t; out.push(q); }
      if (ib) out.push(b);
    }
    ring = out; if (ring.length < 3) return [];
  }
  return ring;
}

/// The houses of a tile, each given to `put(house, x, z)` with where it stands, on a ground that counts its metres from { ox, oy }.
const PLAIN_HOUSE = { landmark: 0, flags: 0, minH: 0, roof: 0, wallMaterial: 0, roofH: 0, wallColour: null, roofColour: null }, GRAND = { 40: 'hotel', 41: 'hall' };
function housesOf(t, { ox, oy, kx, kz }, within, put, stone) {
  const x0 = t.i * SIDE, y0 = t.j * SIDE;
  for (let i = 0; i < t.n; i++) {
    const X = x0 + t.x[i], Y = y0 + t.y[i], x = (X - ox) * kx, z = (oy - Y) * kz; if (!within(x, z)) continue;
    const a = t.a[i] / 256 * Math.PI, c = Math.cos(a), s = Math.sin(a), w = t.w[i] / 8, d = t.d[i] / 8;
    put({ ...PLAIN_HOUSE, style: STYLE.balinese, seed: t.seed[i], h: t.h[i] / 10, key: Math.imul(X, 31) + Y | 0, rings: [[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + u * w * c - v * d * s, z - u * w * s - v * d * c])] }, x, z);
  }
  for (const p of t.polys) {
    const rings = p.rings.map(r => { const out = []; for (let i = 0; i < r.length; i += 2) out.push([(x0 + r[i] - ox) * kx, (oy - y0 - r[i + 1]) * kz]); return out; }), [x, z] = rings[0][0], grand = GRAND[p.code]; if (!within(x, z)) continue;
    put({ ...PLAIN_HOUSE, style: p.style, seed: p.seed, h: p.h, key: Math.imul(x0 + p.rings[0][0], 31) + y0 + p.rings[0][1] | 0, rings, ...(grand ? { grand } : p.code && { landmark: p.code, flags: F.WALL_COLOUR, wallColour: stone }) }, x, z);
  }
}

/// The houses the map has today in the area of a town whose own file has only some of them. `fill`: { ox, oy, kx, kz, tiles, as
/// for `country`; area; keep: the places the story needs clear, [x, z, radius] }.
function missing(town, { tiles, area: [x0, z0, x1, z1], keep, ...frame }) {
  const out = [], mine = new Grid(40), streets = new Grid(40), within = (x, z) => x > x0 && x < x1 && z > z0 && z < z1, size = r => { const xs = r.map(p => p[0]), zs = r.map(p => p[1]); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; };
  for (const b of town.buildings) if (b.rings[0]?.length > 2) mine.add(b.rings[0], ...size(b.rings[0]));
  for (const r of town.roads) if (r.kind) for (let i = 1; i < r.points.length; i++) { const a = r.points[i - 1], b = r.points[i], half = ROAD_WIDTH[r.kind] / 2 + 0.2; streets.add([a, b, half], Math.min(a[0], b[0]) - half, Math.min(a[1], b[1]) - half, Math.max(a[0], b[0]) + half, Math.max(a[1], b[1]) + half); }
  const put = b => {
    const r = b.rings[0], c = centroid(r), at = r.concat([c], r.map((p, i) => { const q = r[(i + 1) % r.length]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; })), box = size(r);
    if (b.landmark || at.some(([x, z]) => mine.at(x, z).some(o => inRing(x, z, o)) || streets.at(x, z).some(([p, q, half]) => segmentDistance(x, z, p, q) < half))) return;
    if (town.buildings.some(o => o.rings[0]?.length > 2 && o.rings[0][0][0] > box[0] - 60 && o.rings[0][0][0] < box[2] + 60 && o.rings[0][0][1] > box[1] - 60 && o.rings[0][0][1] < box[3] + 60 && inRing(...centroid(o.rings[0]), r))) return;
    if (keep.some(([x, z, room]) => x > box[0] - room && x < box[2] + room && z > box[1] - room && z < box[3] + room && (inRing(x, z, r) || r.some((p, i) => segmentDistance(x, z, p, r[(i + 1) % r.length]) < room)))) return;
    b.index = town.buildings.length + out.length; out.push(b);
  };
  for (const t of tiles) housesOf({ ...readTile(t.buffer), i: t.i, j: t.j }, frame, within, put, null);
  return out;
}

/// What a town has already of the country round it, for that country to leave out: its houses, its streets, its sea.
function takenBy(land) {
  const { town, area } = land, sheet = land.sheet = [Infinity, Infinity, -Infinity, -Infinity];      // all it draws houses on
  const houses = new Grid(40), middles = new Grid(40), streets = new Grid(40), inside = ([x0, z0, x1, z1], x, z) => x > x0 && x < x1 && z > z0 && z < z1;
  for (const b of town.buildings) { const r = b.rings[0]; if (!(r?.length > 2)) continue; const xs = r.map(p => p[0]), zs = r.map(p => p[1]), c = centroid(r); [sheet[0], sheet[1], sheet[2], sheet[3]] = [Math.min(sheet[0], ...xs), Math.min(sheet[1], ...zs), Math.max(sheet[2], ...xs), Math.max(sheet[3], ...zs)]; houses.add(r, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)); middles.add(c, ...c, ...c); }
  for (const r of town.roads) for (let i = 1; i < r.points.length; i++) { const a = r.points[i - 1], b = r.points[i]; streets.add([a, b], Math.min(a[0], b[0]) - 6, Math.min(a[1], b[1]) - 6, Math.max(a[0], b[0]) + 6, Math.max(a[1], b[1]) + 6); }
  // the sea of the town is a rectangle: whatever it is wet in, the island's is left out of
  const sea = [Infinity, Infinity, -Infinity, -Infinity]; let most = 0;
  for (const rings of town.water) { if (!(rings[0]?.length > 2)) continue; const a = Math.abs(signedArea(rings[0])); if (a < most) continue; most = a; const xs = rings[0].map(p => p[0]), zs = rings[0].map(p => p[1]); [sea[0], sea[1], sea[2], sea[3]] = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; }
  const same = (a, b) => { const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return inside(area, mx, mz) || streets.at(mx, mz).some(([p, q]) => segmentDistance(mx, mz, p, q) < 5 && Math.abs((b[0] - a[0]) * (q[0] - p[0]) + (b[1] - a[1]) * (q[1] - p[1])) > 0.88 * l * (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1)); };
  // the parts of a line that are not taken, cut finely enough for a long straight one to be told from its beginning
  const left = (points, gone) => {
    const out = []; let run = null;
    for (let i = 1; i < points.length; i++) { const p = points[i - 1], q = points[i], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 25));
      for (let k = 1; k <= n; k++) { const a = [p[0] + (q[0] - p[0]) * (k - 1) / n, p[1] + (q[1] - p[1]) * (k - 1) / n], b = [p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]; if (gone(a, b)) { run = null; continue; } if (!run) out.push(run = [a]); if (k > 1 && run.length > 1) run.pop(); run.push(b); } }
    return out;
  };
  return {
    sea: most ? sea : null, sheet: (x, z) => inside(sheet, x, z),
    house(ring) { const [x, z] = centroid(ring); return inside(area, x, z) || houses.at(x, z).some(r => inRing(x, z, r)) || middles.at(x, z).some(c => inRing(...c, ring)); },
    street: points => left(points, same), stream: points => left(points, (a, b) => inside(sheet, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)),
  };
}

/// The four strips of a box round another; the box itself without one.
function strips([x0, z0, x1, z1], hole) {
  if (!hole) return [[x0, z0, x1, z1]];
  const [a, b, c, d] = [Math.max(x0, hole[0]), Math.max(z0, hole[1]), Math.min(x1, hole[2]), Math.min(z1, hole[3])];
  return [[x0, z0, x1, b], [x0, d, x1, z1], [x0, b, a, d], [c, b, x1, d]].filter(s => s[2] - s[0] > 1 && s[3] - s[1] > 1);
}

/// The ground asked for. `land`: { ox, oy: where the origin of its coordinates is on the island, in units; kx, kz: metres a unit is
/// wide and high; cx, cz: its middle, in those coordinates, which stay the same from one ground to the next as one goes; near:
/// within so many metres of the middle houses are drawn whole, with what stands round them; far: up to where there are any;
/// tiles: [{ i, j, buffer }]; coast: the shores of the islands, waters: what else lies level with the sea, as units;
/// round a town (land.js, around) also hw, hd: how far the town reaches from the middle, near and far being counted from
/// there; area: the part of it that is played in, [x0, z0, x1, z1]; town: the town itself, as `parse` reads it; level: a town
/// without a file of its own, whose houses and streets are these ones, on level ground }.
function country(land) {
  const { ox, oy, kx, kz, cx, cz, near, far, hw = 0, hd = 0 } = land, taken = land.town && takenBy(land), tiles = land.tiles.map(t => ({ ...readTile(t.buffer), i: t.i, j: t.j })).sort((a, b) => a.i - b.i || a.j - b.j);
  islandAt = [ox * kx, -oy * kz];
  land.box = [cx - hw - far, cz - hd - far, cx + hw + far, cz + hd + far]; land.close = [cx - hw - near, cz - hd - near, cx + hw + near, cz + hd + near];
  land.dry = oy - cz / kz < DRY;
  const out = { buildings: [], roads: [], greens: [], water: [], shores: [], bridges: [], terrain: null, streams: [], marks: [], land };
  const north = oy - cz / kz, stone = STONES[north < DRY ? 0 : north > 480000 ? 2 : 1], within = (x, z, more = 0) => Math.abs(x - cx) < hw + far + more && Math.abs(z - cz) < hd + far + more, ring = (p, x0, y0) => { const r = []; for (let i = 0; i < p.length; i += 2) r.push([(x0 + p[i] - ox) * kx, (oy - y0 - p[i + 1]) * kz]); return r; };
  const put = (b, x, z) => { const d = Math.max(Math.abs(x - cx) - hw, Math.abs(z - cz) - hd); if (d > far || taken?.house(b.rings[0])) return; b.index = out.buildings.length; b.far = d > near; out.buildings.push(b); };
  for (const t of tiles) {
    const x0 = t.i * SIDE, y0 = t.j * SIDE;
    housesOf(t, land, within, put, stone);
    for (const l of t.lines) {
      const points = ring(l.p, x0, y0), key = Math.imul(x0 + l.p[0], 31) + y0 + l.p[1] ^ l.kind; if (!points.some(([x, z]) => within(x, z, 60))) continue;
      if (l.kind < 9) for (const part of taken ? taken.street(points) : [points]) out.roads.push({ kind: l.kind, points: part, key, name: l.name ? t.words[l.name - 1] : '' });
      else if (l.kind === 32 && !land.dry) for (const part of taken ? taken.stream(points) : [points]) out.streams.push({ points: part, half: l.wide / 10, key });
      else if (!taken?.sheet(...points[0])) out.bridges.push({ rail: 0, level: (l.kind - 48) >> 1, width: l.wide / 2, points });
    }
    for (const g of t.greens) { const r = ring(g.p, x0, y0); if (!(r.some(([x, z]) => within(x, z, 60)) || inRing(cx, cz, r))) continue;
      if (taken && DRAWN.has(g.kind)) for (const strip of strips(land.box, land.area)) { const cut = boxed(r, strip); if (cut.length > 2 && Math.abs(signedArea(cut)) > 4) out.greens.push({ kind: g.kind, ring: cut }); }      // what is drawn stays out of where one plays
      else out.greens.push({ kind: g.kind, ring: r }); }
    for (const [x, y, kind, name] of t.marks) { const p = [(x0 + x - ox) * kx, (oy - y0 - y) * kz]; if (within(...p)) out.marks.push([...p, kind, name ? t.words[name - 1] : '']); }
  }

  for (const [kind, rings] of [[8, land.laid?.sand], [11, land.laid?.paved]]) for (const r of rings || []) out.greens.push({ kind, ring: r });      // what the map leaves out and the town adds (cities.js)

  // the sea: the ground's square less the islands; and the lagoons and river mouths that lie level with it
  const box = [cx - hw - far - 700, cz - hd - far - 700, cx + hw + far + 700, cz + hd + far + 700], whole = [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]], local = flat => { const r = []; for (let i = 0; i < flat.length; i += 2) r.push([(flat[i] - ox) * kx, (oy - flat[i + 1]) * kz]); return r; };
  const shores = land.coast.map(c => boxed(local(c), box)).filter(r => r.length > 2 && Math.abs(signedArea(r)) > 20), dry = shores.length === 1 && Math.abs(signedArea(shores[0])) > (box[2] - box[0]) * (box[3] - box[1]) - 1;
  if (!dry && !taken) { out.water.push([whole, ...shores]); out.sea = offing(shores, cx, cz); }
  if (!dry && taken) for (const strip of strips(box, taken.sea)) out.water.push([[[strip[0], strip[1]], [strip[2], strip[1]], [strip[2], strip[3]], [strip[0], strip[3]]], ...shores.map(r => boxed(r, strip)).filter(r => r.length > 2 && Math.abs(signedArea(r)) > 20)]);
  for (const rings of land.waters) { const cut = rings.map(r => boxed(local(r), box)).filter(r => r.length > 2 && Math.abs(signedArea(r)) > 20); if (cut.length && !taken?.sheet(...cut[0][0])) out.water.push(cut); }

  // the relief, read between the nodes of the tiles by a curve through them, so that slopes have no edges
  if (taken) out.terrain = land.town.terrain;
  else if (!land.level && tiles.some(t => t.relief)) {
    const i0 = Math.min(...tiles.map(t => t.i)), j0 = Math.min(...tiles.map(t => t.j)), wide = (Math.max(...tiles.map(t => t.i)) - i0 + 1) * NODES + 1, high = (Math.max(...tiles.map(t => t.j)) - j0 + 1) * NODES + 1, all = new Float32Array(wide * high);
    for (const t of tiles) if (t.relief) for (let q = 0; q <= NODES; q++) for (let p = 0; p <= NODES; p++) all[((t.j - j0) * NODES + q) * wide + (t.i - i0) * NODES + p] = t.relief[q * (NODES + 1) + p] / 10;
    const reach = far + 120, x0 = onGrid(cx - reach, 0, RELIEF_STEP), z0 = onGrid(cz - reach, 1, RELIEF_STEP), n = Math.floor(reach * 2 / RELIEF_STEP), heights = new Float32Array(n * n), wet = out.water.length ? wetness(out.water) : () => false;
    const curve = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))), node = (p, q) => all[Math.max(0, Math.min(high - 1, q)) * wide + Math.max(0, Math.min(wide - 1, p))]; let top = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = x0 + i * RELIEF_STEP, z = z0 + j * RELIEF_STEP, u = (ox + x / kx) / (SIDE / NODES) - i0 * NODES, v = (oy - z / kz) / (SIDE / NODES) - j0 * NODES, p = Math.floor(u), q = Math.floor(v), s = u - p, t = v - q;
      const rows = [-1, 0, 1, 2].map(k => curve(node(p - 1, q + k), node(p, q + k), node(p + 1, q + k), node(p + 2, q + k), s)), h = Math.max(0, curve(...rows, t)); top = Math.max(top, h); heights[j * n + i] = wet(x, z) ? BED : h;
    }
    // the steps on both sides of the shore are as high and as deep as they lie far from it: the land meets the water where the map has it, not half a step on
    const dry = heights.map(h => (h === BED ? 0 : 1)), ways = Array.from({ length: 8 }, (_, k) => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)]);
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const k = j * n + i, d = dry[k]; if (dry[k - 1] === d && dry[k + 1] === d && dry[k - n] === d && dry[k + n] === d && dry[k - n - 1] === d && dry[k - n + 1] === d && dry[k + n - 1] === d && dry[k + n + 1] === d) continue;
      const x = x0 + i * RELIEF_STEP, z = z0 + j * RELIEF_STEP; let off = 1; while (off < RELIEF_STEP && !ways.some(([a, b]) => wet(x + a * off, z + b * off) === !!d)) off += 1;
      heights[k] = d ? Math.min(heights[k], 0.08 + off * (0.2 + 0.25 * Math.max(0, heights[k] - 2.5))) : -Math.min(1.6, 0.08 + off * 0.2);
    }
    if (top > 0.6) out.terrain = { nx: n, nz: n, x0, z0, step: RELIEF_STEP, heights };
  }
  out.cover = coverOf(out.greens, land, dry ? null : shores);
  return out;
}

/// Points out at sea where one plays, the nearest to the middle first: from there the shore is found (coast.js).
function offing(shores, cx, cz) {
  const out = [];
  for (let z = cz - 780; z <= cz + 780; z += 60) for (let x = cx - 780; x <= cx + 780; x += 60) if (!shores.some(r => inRing(x, z, r))) out.push([x, z]);
  return out.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cz) - Math.hypot(b[0] - cx, b[1] - cz));
}

/// What the open ground is, seen from above: a picture of the outlines of the map, a kind (GREEN_KIND) for each dot, 0 where
/// the map says nothing. Fields and woods are painted from it, instead of being cut up to follow the slopes.
const COVER = 2048, AS_TOWN = 255, AT_SEA = 254;      // the last two: as the town's own sheet says, and the sea (renderer.js)
function coverOf(greens, { box: [x0, z0, x1, z1], sheet }, shores) {
  const map = new Uint8Array(COVER * COVER), size = (x1 - x0) / COVER, deep = (z1 - z0) / COVER;
  const paint = (r, kind) => {
    const zs = r.map(p => p[1]), j0 = Math.max(0, Math.ceil((Math.min(...zs) - z0) / deep - 0.5)), j1 = Math.min(COVER - 1, Math.floor((Math.max(...zs) - z0) / deep - 0.5));
    for (let j = j0; j <= j1; j++) {
      const z = z0 + (j + 0.5) * deep, xs = [];
      for (let i = 0, k = r.length - 1; i < r.length; k = i++) if ((r[i][1] > z) !== (r[k][1] > z)) xs.push((r[k][0] - r[i][0]) * (z - r[i][1]) / (r[k][1] - r[i][1]) + r[i][0]);
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) map.fill(kind, j * COVER + Math.max(0, Math.ceil((xs[i] - x0) / size - 0.5)), j * COVER + Math.max(0, Math.min(COVER, Math.floor((xs[i + 1] - x0) / size - 0.5) + 1)));
    }
  };
  if (shores) { map.fill(AT_SEA); for (const r of shores) paint(r, 0); }
  for (const kind of GREEN_ORDER) for (const g of greens) if (GREEN_KIND[g.kind] === kind && !DRAWN.has(g.kind)) paint(g.ring, kind);
  if (sheet) for (let j = Math.max(0, Math.round((sheet[1] - z0) / deep)); j < Math.min(COVER, Math.round((sheet[3] - z0) / deep)); j++) map.fill(AS_TOWN, j * COVER + Math.max(0, Math.round((sheet[0] - x0) / size)), j * COVER + Math.min(COVER, Math.round((sheet[2] - x0) / size)));
  return { size: COVER, box: [x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)], map };
}

/// A house too far to be walked up to on this ground: its walls and one roof, in the colours it has from near.
function farHouse(mesh, b) {
  const { ring, h, box } = b, rnd = random(b.seed * 131 + (b.key & 0xffff)), pick = list => list[Math.floor(rnd() * list.length)], info = { seed: b.seed, style: b.style, flags: 0 };
  if (b.grand) { farLarge(mesh, b, info, rnd); return; }
  const wall = b.wallColour || pick(ISLE.plaster), tiles = b.roofColour || pick(ISLE.roofs);
  if (b.landmark || b.style !== STYLE.balinese || !box) { mesh.tint = b.wallColour; mesh.walls(ring, 0, h, b.landmark ? M.STONE : M.WALL, info); if (b.landmark !== 25) mesh.cap(ring, h, M.FLAT, info); mesh.tint = null; return; }
  const eave = Math.max(2.5, h * 0.68); mesh.tint = wall; mesh.walls(ring, 0, eave, M.WALL, info); mesh.tint = tiles; hipRoof(mesh, box, eave, 0.78, 3.8, 0.8, M.TILE, info); mesh.tint = null;
}

/// Whether (x, z) lies in a field, by the outlines of the map.
function paddies(greens) {
  const cells = new Grid(80);
  for (const g of greens) if (g.kind === 4) { const xs = g.ring.map(p => p[0]), zs = g.ring.map(p => p[1]); cells.add(g.ring, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)); }
  return (x, z) => cells.at(x, z).some(r => inRing(x, z, r));
}

/// The streets with a name: [name, kind, x, z halfway along], one of each name.
function roadNames(roads) {
  const seen = new Map();
  for (const r of roads) if (r.name) { const m = r.points[r.points.length >> 1], d = Math.hypot(...m), old = seen.get(r.name); if (!old || d < old[4]) seen.set(r.name, [r.name, r.kind, ...m, d]); }
  return [...seen.values()].map(n => n.slice(0, 4));
}
