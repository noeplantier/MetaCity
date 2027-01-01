// The towns of the Island Story as OpenStreetMap has them today: node tools/build_island_towns.mjs <distilled-dir> [web/island] [Town…]
//   <distilled-dir>  written by tools/extract_bali.mjs from an OpenStreetMap extract (© OpenStreetMap contributors, ODbL)
// The game has its own copy of a town's ground (web/island/data/<Town>.bin); that of the viewer and of the app is left alone.
// Here it is brought up to date: houses the map no longer has go, those it has got since stand, streets are added, and fields,
// meadows, woods and gardens lie where the map has them. What a town has of its own stays as it is: beaches, ponds, water,
// temples laid out by hand, the relief under it, the look of every house that is still there; one that stood in a street is cut back to its side. No house is put on a place, a seat
// or a path of the game, nor across a street. Running it again on the same extract gives the same files.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
const [DIST, ROOT = 'web/island', ...only] = process.argv.slice(2), here = p => path.resolve(ROOT, p), LAT = 111320;
const TOWNS = ['Canggu', 'Seminyak', 'Kuta', 'Sanur', 'Uluwatu'].filter(t => !only.length || only.includes(t));
const { loadCity } = await import(here('js/cities.js')), { reserved } = await import(here('js/disorder.js'));
const list = name => fs.readFileSync(path.join(DIST, name), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));

// ---- as tools/build_bali.mjs has them, so that a house looks the same from either side of a town's edge
const GREEN = { 'n:wood': 1, 'l:forest': 1, 'n:wetland': 1, 'n:scrub': 2, 'n:heath': 2, 'n:grassland': 3, 'l:meadow': 3, 'l:grass': 3, 'l:greenery': 3, 'l:village_green': 3, 'l:recreation_ground': 3, 'l:cemetery': 3, 'l:greenfield': 3, 'p:pitch': 3, 'l:farmland': 4, 'l:orchard': 5, 'l:vineyard': 5, 'l:plant_nursery': 5, 'l:farmyard': 6, 'l:allotments': 6, 'p:park': 0, 'p:garden': 0, 'p:golf_course': 0, 'p:playground': 0 };
const ROAD = { footway: 0, path: 0, steps: 0, cycleway: 0, bridleway: 0, service: 1, track: 1, residential: 2, unclassified: 2, living_street: 2, road: 2, yes: 2, tertiary: 3, tertiary_link: 3, secondary: 4, secondary_link: 4, primary: 5, primary_link: 5, trunk: 6, trunk_link: 6, pedestrian: 8 };
const HALF = [0.9, 1.9, 3.25, 4.25, 5.25, 6.5, 7, 7.5, 2.75, 2], EAVES = 0.9, CROWN = 1.4;      // metres: half of what the game draws a street with (ROAD_WIDTH, worker.js), and what a roof and its posts take beyond the wall; what nobody may stand on
const fnv = seed => { let v = 2166136261; for (const c of Buffer.from(seed)) v = Math.imul(v ^ c, 16777619) >>> 0; return (v % 1000) / 1000; };
const TROPICAL = [[40, 3, 2], [100, 4, 2.5], [250, 5.5, 3], [600, 7, 4], [1e9, 9, 6]], CONCRETE = [[60, 4, 3], [150, 6, 4], [400, 8.5, 5.5], [900, 11, 7], [1e9, 14, 8]], OFFICE = [[80, 5, 5], [200, 7, 7], [500, 10, 10], [1e9, 12, 13]], HOLY = [[60, 4, 4], [150, 5, 5], [400, 7, 7], [1000, 9, 9], [1e9, 11, 11]];
const TABLE = { 1: CONCRETE, 3: OFFICE, 4: HOLY, 5: TROPICAL }, PART = 4;

// ---- plain geometry, in metres
const area = r => Math.abs(r.reduce((s, p, i) => { const o = r[(i + r.length - 1) % r.length]; return s + o[0] * p[1] - p[0] * o[1]; }, 0) / 2), middle = r => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
const inRing = (r, x, y) => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit; return hit; };
const toLine = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); };
const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), cross = (a, b, c, d) => turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0, sides = r => r.map((p, i) => [p, r[(i + 1) % r.length]]);
/// Whether two outlines share more than a wall: the middle of one, or a corner drawn in by a tenth, lies in the other, or their sides cross.
const over = (p, q) => { const [a, b] = [middle(p), middle(q)], drawn = (r, m) => r.map(([x, z]) => [x + (m[0] - x) * 0.1, z + (m[1] - z) * 0.1]), P = drawn(p, a), Q = drawn(q, b); return inRing(q, ...a) || inRing(p, ...b) || P.some(c => inRing(q, ...c)) || Q.some(c => inRing(p, ...c)) || sides(P).some(([m, n]) => sides(Q).some(([o, k]) => cross(m, n, o, k))); };
function boxed(r, [x0, z0, x1, z1]) {        // Sutherland and Hodgman
  for (const [k, lim, sign] of [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]]) { const out = []; for (let i = 0; i < r.length; i++) { const a = r[(i + r.length - 1) % r.length], b = r[i], ia = (a[k] - lim) * sign >= 0, ib = (b[k] - lim) * sign >= 0; if (ia !== ib) { const t = (lim - a[k]) / (b[k] - a[k]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } if (ib) out.push(b); } r = out; if (r.length < 3) return []; }
  return r;
}
function thin(line, tol) {                  // Douglas and Peucker
  if (line.length < 3) return line; const keep = new Uint8Array(line.length), stack = [[0, line.length - 1]]; keep[0] = keep[line.length - 1] = 1;
  while (stack.length) { const [a, b] = stack.pop(); let far = tol, at = 0; for (let i = a + 1; i < b; i++) { const d = toLine(...line[i], line[a], line[b]); if (d > far) { far = d; at = i; } } if (at) { keep[at] = 1; stack.push([a, at], [at, b]); } }
  return line.filter((_, i) => keep[i]);
}
class Cells {                                // things by where they are
  constructor(size) { this.size = size; this.map = new Map(); }
  add(v, x0, z0, x1 = x0, z1 = z0) { const s = this.size; for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) { const k = i * 65536 + j; if (!this.map.has(k)) this.map.set(k, []); this.map.get(k).push(v); } }
  round(x0, z0, x1 = x0, z1 = z0) { const s = this.size, out = new Set(); for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) for (const v of this.map.get(i * 65536 + j) || []) out.add(v); return out; }
}
const span = (r, more = 0) => { const xs = r.map(p => p[0]), zs = r.map(p => p[1]); return [Math.min(...xs) - more, Math.min(...zs) - more, Math.max(...xs) + more, Math.max(...zs) + more]; };

// ---- a town's file, each thing kept as the bytes it was
function open(b) {
  const n = [0, 1, 2, 3, 4, 5].map(i => b.readUInt32LE(4 + i * 4)), scale = b.readFloatLE(28); let o = 32;
  const points = () => { const m = b.readUInt16LE(o), r = []; o += 2; for (let i = 0; i < m; i++, o += 4) r.push([b.readInt16LE(o) * scale, b.readInt16LE(o + 2) * scale]); return r; }, from = read => { const at = o, v = read(); return { ...v, raw: b.subarray(at, o) }; };
  const houses = Array.from({ length: n[0] }, () => from(() => { const code = b[o + 4], flags = b[o + 5]; o += 12; const style = b[o - 12]; o += (flags & 1 ? 3 : 0) + (flags & 2 ? 3 : 0); const m = b[o++], rings = []; for (let k = 0; k < m; k++) rings.push(points()); return { style, code, flags, rings }; }));
  const line = () => from(() => { const kind = b[o]; o += 2; return { kind, points: points() }; }), roads = Array.from({ length: n[1] }, line), greens = Array.from({ length: n[2] }, line);
  return { n, scale, houses, roads, greens, rest: b.subarray(o), whole: b };
}
const packed = (points, scale) => { const b = Buffer.alloc(2 + points.length * 4); b.writeUInt16LE(points.length, 0); points.forEach(([x, z], i) => { b.writeInt16LE(Math.round(x / scale), 2 + i * 4); b.writeInt16LE(Math.round(z / scale), 4 + i * 4); }); return b; };
const ground = (kind, points, scale) => Buffer.concat([Buffer.from([kind, 0]), packed(points, scale)]);

// ---- the map
const lines = list('lines.jsonl').filter(l => l[1].startsWith('h:')), areas = list('areas.jsonl').filter(a => GREEN[a[1]] !== undefined), clubs = JSON.parse(fs.readFileSync(here('data/clubs.json'))), parkings = JSON.parse(fs.readFileSync(here('data/parkings.json')));
const towns = await Promise.all(TOWNS.map(async name => {
  const meta = JSON.parse(fs.readFileSync(here(`data/${name}.json`), 'utf8')), [lat, lon] = meta.anchor, kx = LAT * Math.cos(lat * Math.PI / 180), T = await loadCity(name, async f => JSON.parse(fs.readFileSync(here(f), 'utf8'))), file = open(fs.readFileSync(here(`data/${name}.bin`)));
  const all = file.houses.flatMap(h => h.rings[0]), sheet = all.reduce((s, [x, z]) => [Math.min(s[0], x), Math.min(s[1], z), Math.max(s[2], x), Math.max(s[3], z)], [Infinity, Infinity, -Infinity, -Infinity]), { minX, maxX, minZ, maxZ } = T.area;
  return { name, meta, T, file, sheet, area: [minX, minZ, maxX, maxZ], to: (la, lo) => [(lo / 1e7 - lon) * kx, -(la / 1e7 - lat) * LAT], map: [] };
}));
{ const b = fs.readFileSync(path.join(DIST, 'buildings.bin')); let p = 0;
  while (p < b.length) {
    const id = b.readDoubleLE(p), k = b[p + 8], levels = b[p + 9], tall = b.readUInt16LE(p + 10) / 10, n = b[p + 12], at = []; p += 13; for (let r = 0; r < n; r++) { const m = b.readUInt16LE(p); at.push([p + 2, m]); p += 2 + m * 8; }
    for (const t of towns) { const [x, z] = t.to(b.readInt32LE(at[0][0]), b.readInt32LE(at[0][0] + 4)); if (x < Math.min(t.sheet[0], t.area[0]) - 60 || x > Math.max(t.sheet[2], t.area[2]) + 60 || z < Math.min(t.sheet[1], t.area[1]) - 60 || z > Math.max(t.sheet[3], t.area[3]) + 60) continue;
      const rings = at.map(([q, m]) => { const r = Array.from({ length: m }, (_, i) => t.to(b.readInt32LE(q + i * 8), b.readInt32LE(q + i * 8 + 4))); return r.length > 1 && Math.hypot(r[0][0] - r.at(-1)[0], r[0][1] - r.at(-1)[1]) < 0.01 ? r.slice(0, -1) : r; }).filter(r => r.length > 2); if (rings.length) t.map.push({ id, k, levels, tall, rings, c: middle(rings[0]) }); }
  } }

/// Brings a town up to date; answers whether anything changed.
function renew(t) {
  const { name, T, file, scale = file.scale, sheet } = t, near = new Cells(30); for (const h of t.map) near.add(h, ...span(h.rings[0]));
  // ---- the places of the game: [x, z, metres], and the ways people take
  const kept = [...reserved({ ...T, start: T.start }), ...Object.values(T.places || {}).map(p => [p.x, p.z, 5]), ...Object.values(T.vehicles || {}).map(v => [v[1] ?? v.x, v[2] ?? v.z, 3])].filter(p => p.every(Number.isFinite));
  for (const c of [...clubs.clubs, ...parkings.lots]) if (c.at) kept.push([...t.to(c.at[0] * 1e7, c.at[1] * 1e7), Math.hypot(...(c.half || [15, 15])) + 3]);
  const ways = Object.values(T.scene.lines || {}).filter(l => l.length > 1);
  const spots = new Cells(40); for (const [x, z, r] of kept) spots.add([x, z, r], x - r, z - r, x + r, z + r);

  const streets = new Cells(30), lay = (kind, points) => { for (let i = 1; i < points.length; i++) { const s = [points[i - 1], points[i], HALF[kind] ?? 2]; streets.add(s, ...span([s[0], s[1]], 8)); } };
  for (const r of file.roads) lay(r.kind, r.points);
  // ---- a lane is drawn wider than many are, and a house has its eaves: what would stand in it is cut off along the street. Null: too little is left
  const offStreet = whole => cutBack(whole, EAVES) || cutBack(whole, 0.25), cutBack = (whole, eaves) => {
    const c = middle(whole), size = area(whole); let r = whole, cut = false; for (let turn = 0; turn < 3; turn++) for (const [a, b, half] of streets.round(...span(r))) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.1 || r.length < 3) continue; const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, off = ([x, z]) => (x - a[0]) * nx + (z - a[1]) * nz, side = off(c) < 0 ? -1 : 1, free = half + eaves;
      if (!(inRing(r, ...a) || inRing(r, ...b) || sides(r).some(([p, q]) => cross(p, q, a, b)) || r.some(([x, z]) => toLine(x, z, a, b) < free - 0.05))) continue;
      const out = []; r.forEach((q, i) => { const p = r[(i + r.length - 1) % r.length], u = off(p) * side - free, v = off(q) * side - free; if (u >= 0 !== v >= 0) out.push([p[0] + (q[0] - p[0]) * u / (u - v), p[1] + (q[1] - p[1]) * u / (u - v)]); if (v >= 0) out.push(q); }); r = out; cut = true;
    }
    if (cut) { r = r.length > 2 ? thin(r.concat([r[0]]), 0.15).slice(0, -1) : r; const [x0, z0, x1, z1] = r.length ? span(r) : [0, 0, 0, 0]; if (r.length < 3 || area(r) < Math.max(12, size * 0.4) || Math.min(x1 - x0, z1 - z0) < 2.4) return null; }
    return { cut, ring: r.map(p => p.map(v => Math.round(v / scale) * scale)) };
  };

  // ---- houses: those the map still has, then those it has got since
  const still = [], gone = [], stand = new Cells(30), number = new Map(); let hands = 0, trimmed = 0;
  file.houses.forEach((h, i) => {
    const r = h.rings[0], c = middle(r), box = span(r), there = [...near.round(...span(r, 6))].some(m => { const f = area(m.rings[0]) / (area(r) || 1); return f > 0.4 && f < 2.5 && (Math.hypot(m.c[0] - c[0], m.c[1] - c[1]) < 6 || inRing(m.rings[0], ...c) || inRing(r, ...m.c)); });
    const own = h.code || h.flags & PART || h.style === 4 || [...spots.round(...span(r, 12))].some(([x, z, q]) => Math.hypot(c[0] - x, c[1] - z) < Math.min(q, 14) + 12); if (!there && own) hands++;
    if (!there && !own) { gone.push(h); return; } number.set(i, still.length);
    // the engine takes off what stands on the crown of a street (offStreets, worker.js): such a house is cut here, and stays
    const across = !own && [...streets.round(...box)].some(([a, b, half]) => half > 2 && (inRing(r, ...a) || inRing(r, ...b) || sides(r).some(([p, q]) => cross(p, q, a, b)) || r.some(([x, z]) => toLine(x, z, a, b) < CROWN))), clear = across && offStreet(r);
    if (clear) { trimmed++; const at = 12 + (h.flags & 1 ? 3 : 0) + (h.flags & 2 ? 3 : 0); still.push(Buffer.concat([h.raw.subarray(0, at), Buffer.from([1]), packed(clear.ring, scale)])); stand.add(clear.ring, ...span(clear.ring)); } else { still.push(h.raw); stand.add(r, ...box); }
  });
  const water = file.greens.filter(g => g.kind >= 7).map(g => g.points), inside = ([x, z], [a, b, c, d]) => x > a && x < c && z > b && z < d, why = { overlap: 0, street: 0, place: 0, shore: 0, small: 0 }, fresh = [];
  for (const h of t.map.sort((a, b) => area(b.rings[0]) - area(a.rings[0]) || a.id - b.id)) {
    const whole = thin(h.rings[0].concat([h.rings[0][0]]), 0.15).slice(0, -1), size = area(whole); if (!inside(h.c, t.area) || whole.length < 3 || whole.length > 250) continue; if (size < 8) { why.small++; continue; }
    if ([...stand.round(...span(whole))].some(q => over(whole, q))) { why.overlap++; continue; }
    const clear = offStreet(whole); if (!clear) { why.street++; continue; } const { cut, ring: r } = clear; if (cut) why.cut = (why.cut || 0) + 1;
    if ([...spots.round(...span(r))].some(([x, z, q]) => inRing(r, x, z) || sides(r).some(([a, b]) => toLine(x, z, a, b) < q)) || ways.some(l => l.some((p, i) => i && sides(r).some(([a, b]) => cross(a, b, l[i - 1], p) || toLine(...p, a, b) < 4)))) { why.place++; continue; }
    if (water.some(w => inRing(w, ...h.c))) { why.shore++; continue; }
    const osm = h.id < 0 ? 'r' + -h.id : String(h.id), hint = h.tall || h.levels * 3.3, style = h.k === 7 || h.k === 12 ? 3 : h.k === 13 || h.k === 14 ? 4 : hint >= 15 ? 1 : 5, [, base, spread] = TABLE[style].find(q => size < q[0]), high = Math.min(650, Math.max(2.5, h.tall || (h.levels ? h.levels * 3.1 + 1 : base + fnv(osm + '_h') * spread)));
    const head = Buffer.alloc(13); head[0] = style; head[1] = Math.floor(fnv(osm) * 256) % 256; head.writeUInt16LE(Math.round(high * 10), 2); const holes = (cut ? [] : h.rings.slice(1)).map(q => thin(q, 0.3)).filter(q => q.length > 2 && q.length < 250).slice(0, 6); head[12] = 1 + holes.length;
    for (const [x, z] of r) { sheet[0] = Math.min(sheet[0], x); sheet[1] = Math.min(sheet[1], z); sheet[2] = Math.max(sheet[2], x); sheet[3] = Math.max(sheet[3], z); }
    fresh.push(Buffer.concat([head, packed(r, scale), ...holes.map(q => packed(q, scale))])); stand.add(r, ...span(r));
  }

  // ---- streets the map has and the town has not: the parts of them no street of the town lies along
  const beside = (x, z) => [...streets.round(x, z)].some(([a, b]) => toLine(x, z, a, b) < 7), added = []; let metres = 0;
  for (const [, kind, tags, p] of lines) {
    const k = ROAD[kind.slice(2)]; if (k === undefined || tags.tunnel && tags.tunnel !== 'no' || tags.bridge && tags.bridge !== 'no' || String(tags.layer || '').startsWith('-') || tags.indoor) continue; const l = []; for (let i = 0; i < p.length; i += 2) l.push(t.to(p[i], p[i + 1])); if (!l.some(q => inside(q, t.area))) continue;
    let run = []; const end = () => { const long = run.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - run[i][0], q[1] - run[i][1]), 0); if (long > 14) { const q = thin(run, 0.4); added.push([k, q]); metres += long; } run = []; };
    for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5)); for (let j = i === 1 ? 0 : 1; j <= n; j++) { const q = [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n], free = inside(q, t.area) && !beside(...q) && ![...stand.round(...q)].some(r => inRing(r, ...q)) && ![...spots.round(...q)].some(([x, z, d]) => Math.hypot(x - q[0], z - q[1]) < d); if (free) { run.push(q); } else end(); } } end();
  }

  // ---- what grows: the map's, over all the ground the town answers for (country.js, AS_TOWN)
  const edge = [sheet[0] - 20, sheet[1] - 20, sheet[2] + 20, sheet[3] + 20], own = file.greens.filter(g => g.kind >= 7), tally = {}, grown = [];
  for (const [, kind, tags, rings, outers = 1] of areas) for (const flat of rings.slice(0, outers)) {
    const [x, z] = t.to(flat[0], flat[1]); if (Math.abs(x) > 12000 || Math.abs(z) > 12000 || tags.covered === 'yes') continue; const r = []; for (let i = 0; i < flat.length; i += 2) r.push(t.to(flat[i], flat[i + 1])); if (Math.hypot(r[0][0] - r.at(-1)[0], r[0][1] - r.at(-1)[1]) < 0.01) r.pop();
    const cut = boxed(thin(r.concat([r[0]]), 1).slice(0, -1), edge), size = cut.length > 2 ? area(cut) : 0; if (size < 60) continue; const g = GREEN[kind]; tally[g] = (tally[g] || 0) + size / 1e4; grown.push([g, cut]);
  }

  const greens = [...own.map(g => g.raw), ...grown.map(([k, r]) => ground(k, r, scale))], roads = [...file.roads.map(r => r.raw), ...added.map(([k, r]) => ground(k, r, scale))], houses = [...still, ...fresh], head = Buffer.alloc(32); head.write('MCD2', 0, 'latin1'); [houses.length, roads.length, greens.length, ...file.n.slice(3)].forEach((v, i) => head.writeUInt32LE(v, 4 + i * 4)); head.writeFloatLE(scale, 28);
  const made = Buffer.concat([head, ...houses, ...roads, ...greens, file.rest]), same = made.equals(file.whole);
  const names = t.meta.names.filter(([i]) => number.has(i)).map(([i, n]) => [number.get(i), n]), marks = t.meta.landmarks.filter(m => number.has(m.i)).map(m => ({ ...m, i: number.get(m.i) })); t.meta = { ...t.meta, names, landmarks: marks }; t.file = open(made); if (same) return false;
  console.log(`${name.padEnd(9)} houses ${file.houses.length} -> ${houses.length} (gone ${gone.length}, new ${fresh.length}, trimmed ${trimmed}, kept by hand ${hands}; left out ${JSON.stringify(why)}) | streets +${added.length} (${(metres / 1000).toFixed(1)} km) | green ${file.greens.length - own.length} -> ${grown.length}, ha ${Object.entries(tally).map(([k, v]) => k + ':' + v.toFixed(1)).join(' ')} | ${(made.length / 1024).toFixed(0)} KB`);
  return true;
}
for (const t of towns) {       // again until nothing moves: a house cut back leaves room for its neighbour
  for (let turn = 0; turn < 6 && renew(t); turn++); fs.writeFileSync(here(`data/${t.name}.bin`), t.file.whole); fs.writeFileSync(here(`data/${t.name}.json`), JSON.stringify(t.meta));
}
