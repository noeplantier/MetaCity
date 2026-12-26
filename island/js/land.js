// The whole island of Bali for the Island Story: which part of it one is on, what of it has to be fetched, and where things
// lie on it. Its files, data/bali/, are made by tools/build_bali.mjs from OpenStreetMap (© its contributors, ODbL) and the
// Terrain Tiles; the worker makes ground out of them (country.js), the big map draws them (atlas.js).
//
// Places on the island are told in units, a millionth of a degree from the south-west corner of its map, east and north; on
// a ground they are metres from its own origin, x east and z south, as everywhere in the game.

export const SIDE = 20000;                                                  // a tile is so many units wide
const LAT = 0.11132, LON = LAT * Math.cos(8.45 * Math.PI / 180);            // metres in a unit, north and east, in the middle of the island

/// island.bin as it is in its file: the shores, the waters, the main roads and rivers, a coarse relief.
export function readIsland(buffer) {
  const v = new DataView(buffer); if (v.getUint32(0, false) !== 0x42414931) throw new Error('Not the island');
  const [coasts, waters, lines, wide, high] = [v.getInt32(4, true), v.getInt32(8, true), v.getInt32(12, true), v.getUint16(16, true), v.getUint16(18, true)]; let o = 20;
  const chain = () => { const n = v.getInt32(o, true), a = new Int32Array(n * 2); o += 4; if (!n) return a; let x = a[0] = v.getInt32(o, true), y = a[1] = v.getInt32(o + 4, true); o += 8; for (let i = 1; i < n; i++, o += 4) { a[i * 2] = x += v.getInt16(o, true); a[i * 2 + 1] = y += v.getInt16(o + 2, true); } return a; };
  const out = { coast: [], waters: [], lines: [] };
  for (let i = 0; i < coasts; i++) out.coast.push(chain());
  for (let i = 0; i < waters; i++) { const level = v.getInt16(o, true), n = v.getUint16(o + 2, true); o += 4; out.waters.push({ level, rings: Array.from({ length: n }, chain) }); }
  for (let i = 0; i < lines; i++) { const kind = v.getInt16(o, true); o += 2; out.lines.push({ kind, p: chain() }); }
  const relief = new Int16Array(wide * high); for (let i = 0; i < relief.length; i++, o += 2) relief[i] = v.getInt16(o, true);
  return { ...out, relief: { wide, high, step: 4000, h: relief } };
}

/// What the map shows of a tile: its houses as rings, its streets and its greens, in units from its south-west corner. The
/// worker reads the rest too (country.js); tools/build_bali.mjs says how the file is made.
export function plan(buffer) {
  const v = new DataView(buffer), [rects, polys, lines, greens] = [4, 6, 8, 10].map(i => v.getUint16(i, true)), houses = [], streets = [], green = []; let o = 18;
  const points = n => { const a = new Int16Array(n * 2); for (let i = 0; i < n * 2; i++, o += 2) a[i] = v.getInt16(o, true); return a; };
  for (let k = 0; k < rects; k++) {
    const x = v.getUint16(o + k * 2, true), y = v.getUint16(o + (rects + k) * 2, true), p = o + rects * 4, w = v.getUint8(p + k) / 8, d = v.getUint8(p + rects + k) / 8, a = v.getUint8(p + rects * 2 + k) * Math.PI / 256, c = Math.cos(a), s = Math.sin(a);
    houses.push([[-w, -d], [w, -d], [w, d], [-w, d]].flatMap(([m, n]) => [x + (m * c - n * s) / LON, y + (m * s + n * c) / LAT]));
  }
  o += rects * 9;
  for (let k = 0; k < polys; k++) { const n = v.getUint8(o + 3); o += 6; for (let r = 0; r < n; r++) { const ring = points(v.getUint8(o++)); if (!r) houses.push(ring); } }
  for (let k = 0; k < lines; k++) { const kind = v.getUint8(o), n = v.getUint16(o + 4, true); o += 6; streets.push({ kind, p: points(n) }); }
  for (let k = 0; k < greens; k++) { const kind = v.getUint8(o), n = v.getUint16(o + 2, true); o += 4; green.push({ kind, p: points(n) }); }
  return { houses, streets, greens: green };
}

export class Land {
  /// `read(path)` answers the bytes of a file, null for one that is not there; `names`: island.json.
  constructor(island, names, read) { Object.assign(this, island, names, { read }); this.kept = new Map(); }

  static async open(read) {
    const [bytes, names] = await Promise.all([read('data/bali/island.bin'), read('data/bali/island.json')]);
    return new Land(readIsland(bytes), JSON.parse(new TextDecoder().decode(names)), read);
  }

  // ------------------------------------------------------------------------------ where things are

  /// Units of a latitude and a longitude.
  at(lat, lon) { return [Math.round((lon - this.grid.west) * 1e6), Math.round((lat - this.grid.south) * 1e6)]; }
  geo([x, y]) { return [this.grid.south + y / 1e6, this.grid.west + x / 1e6]; }
  /// The frame of a ground with its origin at `u`: from units to its metres and back. A town has the scale of its own latitude.
  frame(u, lat = null) { const kx = lat === null ? LON : LAT * Math.cos(lat * Math.PI / 180); return { ox: u[0], oy: u[1], kx, kz: LAT, to: ([x, y]) => [(x - u[0]) * kx, (u[1] - y) * LAT], from: (x, z) => [u[0] + x / kx, u[1] - z / LAT] }; }
  get scale() { return { kx: LON, kz: LAT }; }
  /// Metres between two places of the island.
  far(a, b) { return Math.hypot((a[0] - b[0]) * LON, (a[1] - b[1]) * LAT); }
  /// Whether there is land in the tile (i, j).
  has(i, j) { return this.tiles[j]?.[i] === '#'; }
  /// Height above the sea, from the coarse relief; 0 at sea.
  height([x, y]) { const { wide, high, step, h } = this.relief, p = Math.max(0, Math.min(wide - 1.001, x / step)), q = Math.max(0, Math.min(high - 1.001, y / step)), i = Math.floor(p), j = Math.floor(q), u = p - i, v = q - j, k = j * wide + i; return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + wide] * (1 - u) + h[k + wide + 1] * u) * v; }
  dry([x, y]) { let hit = false; for (const c of this.coast) for (let i = 0, j = c.length - 2; i < c.length; j = i, i += 2) if ((c[i + 1] > y) !== (c[j + 1] > y) && x < (c[j] - c[i]) * (y - c[i + 1]) / (c[j + 1] - c[i + 1]) + c[i]) hit = !hit; return hit; }
  /// The point of the shore nearest a place at sea, a few steps inland.
  shore(u) {
    let best = u, d = Infinity;
    for (const c of this.coast) for (let i = 0; i < c.length; i += 2) { const l = Math.hypot((c[i] - u[0]) * LON, (c[i + 1] - u[1]) * LAT); if (l < d) { d = l; best = [c[i], c[i + 1]]; } }
    for (let k = 0; k < 24; k++) for (const r of [450, 900, 1600]) { const p = [best[0] + Math.cos(k * Math.PI / 12) * r, best[1] + Math.sin(k * Math.PI / 12) * r]; if (this.dry(p)) return p.map(Math.round); }
    return best;
  }
  /// The village or town nearest a place, and how far it is; `rank`: only from so high up (0 city, 1 town, 2 village, 3 hamlet).
  near(u, rank = 3) { let best = null, d = Infinity; for (const p of this.places) if (p[2] <= rank) { const f = this.far(p, u), l = f < [4000, 2500, 0, 0][p[2]] ? f * [0.35, 0.6][p[2]] : f; if (l < d) { d = l; best = p; } } return best && { name: best[3], at: [best[0], best[1]], rank: best[2], d: this.far(best, u) }; }
  /// The town of the game nearest `u`, and how many metres its edge is away, negative inside it: { id, d }.
  townBy(u) { let best = null; for (const t of this.towns) { const kx = LAT * Math.cos(t.lat * Math.PI / 180), x = (u[0] - t.at[0]) * kx, z = (t.at[1] - u[1]) * LAT, [x0, z0, x1, z1] = t.area, d = Math.max(x0 - x, x - x1, z0 - z, z - z1); if (!best || d < best.d) best = { id: t.id, d }; } return best; }
  regency(u) { let best = null, d = Infinity; for (const [name, at] of this.regencies) if (at) { const l = this.far(at, u); if (l < d) { d = l; best = name; } } return best; }

  // ------------------------------------------------------------------------------ what a ground is made of

  /// The tiles that lie within `reach` metres of `u`, fetched, the last ones kept.
  async tiles_(u, reach) {
    const dx = reach / LON, dy = reach / LAT, want = [];
    for (let i = Math.floor((u[0] - dx) / SIDE); i <= Math.floor((u[0] + dx) / SIDE); i++) for (let j = Math.floor((u[1] - dy) / SIDE); j <= Math.floor((u[1] + dy) / SIDE); j++) if (this.has(i, j)) want.push([i, j]);
    const out = await Promise.all(want.map(async ([i, j]) => {
      return { i, j, buffer: await this.bytes(i, j) };
    }));
    return out;
  }

  bytes(i, j) {
    const key = `${i}_${j}`; let bytes = this.kept.get(key); if (bytes) { this.kept.delete(key); this.kept.set(key, bytes); return bytes; }
    bytes = this.read(`data/bali/t/${key}.bin`); this.kept.set(key, bytes); bytes.catch(() => this.kept.delete(key)); while (this.kept.size > 24) this.kept.delete(this.kept.keys().next().value);
    return bytes;
  }

  /// How far houses are worth their details round `u`, and how far there are any: less where they stand close together.
  span(tiles, u) {
    const count = new Uint32Array(40);                                       // houses by their distance, 100 metres at a time
    for (const { i, j, buffer } of tiles) { const v = new DataView(buffer), n = v.getUint16(4, true); for (let k = 0; k < n; k++) { const d = Math.max(Math.abs(i * SIDE + v.getUint16(18 + k * 2, true) - u[0]) * LON, Math.abs(j * SIDE + v.getUint16(18 + (n + k) * 2, true) - u[1]) * LAT); if (d < 4000) count[Math.floor(d / 100)]++; } }
    for (let k = 1; k < 40; k++) count[k] += count[k - 1];
    const within = (most, low, high) => { let k = low; while (k < high && count[k] <= most) k++; return k * 100; };
    return { near: within(6500, 8, 15), far: within(21000, 14, 25) };
  }

  /// All the worker needs to make the country round a town: `frame` is the town's own, `area` the part of it that is played in.
  async around(frame, { minX, maxX, minZ, maxZ }, near = 450, far = 1050) {
    const { ox, oy, kx, kz } = frame, cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, hw = (maxX - minX) / 2, hd = (maxZ - minZ) / 2, u = frame.from(cx, cz), wide = hw + far, deep = hd + far;
    const tiles = (await this.tiles_(u, Math.max(wide, deep) + 200)).filter(({ i, j }) => (i + 1) * SIDE > u[0] - wide / kx && i * SIDE < u[0] + wide / kx && (j + 1) * SIDE > u[1] - deep / kz && j * SIDE < u[1] + deep / kz);
    return { ox, oy, kx, kz, cx, cz, hw, hd, near, far, area: [minX, minZ, maxX, maxZ], tiles, ...this.shores(u, (wide + 900) / kx, (deep + 900) / kz) };
  }

  /// The shores, and the waters level with the sea, that come within so many units of `u`.
  shores(u, dx, dy) {
    const round = c => { for (let i = 0; i < c.length; i += 2) if (Math.abs(c[i] - u[0]) < dx && Math.abs(c[i + 1] - u[1]) < dy) return true; return false; };
    return { coast: this.coast.filter((c, i) => i === 0 || round(c)), waters: this.waters.filter(w => w.level === 1 && w.rings.some(round)).map(w => w.rings) };
  }

  /// All the worker needs to make the ground round `u`, in the coordinates of `frame`.
  async ground(u, frame = this.frame(u.map(Math.round))) {
    const { ox, oy, kx, kz } = frame, all = await this.tiles_(u, 2600), { near, far } = this.span(all, u), [cx, cz] = frame.to(u).map(Math.round), dx = (far + 200) / kx, dy = (far + 200) / kz;
    const tiles = all.filter(({ i, j }) => (i + 1) * SIDE > u[0] - dx && i * SIDE < u[0] + dx && (j + 1) * SIDE > u[1] - dy && j * SIDE < u[1] + dy);
    return { ox, oy, kx, kz, cx, cz, near, far, tiles, ...this.shores(u, (far + 900) / kx, (far + 900) / kz) };
  }
}
