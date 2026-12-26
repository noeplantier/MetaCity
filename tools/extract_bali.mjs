// What the game needs of Bali, out of an OpenStreetMap extract (© OpenStreetMap contributors, ODbL): node tools/extract_bali.mjs <file.osm.pbf> <out-dir>
// The extract (.osm.pbf, that of the Lesser Sunda Islands is the one that has Bali) is read by hand: nothing to install. It is
// not kept in the repository. Out come buildings.bin, lines.jsonl (roads, rivers, coast), areas.jsonl (water, fields, woods,
// beaches), points.jsonl and named.jsonl (names, places), regencies.jsonl: what tools/build_bali.mjs reads.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
const BOX = { s: -8.92, n: -8.04, w: 114.40, e: 115.735 };               // Bali with Nusa Penida and Menjangan; Lombok begins at 115.82
const inside = (la, lo) => la >= BOX.s && la <= BOX.n && lo >= BOX.w && lo <= BOX.e;

class Reader {
  constructor(b, p = 0, e = b.length) { this.b = b; this.p = p; this.e = e; }
  varint() { let r = 0, m = 1, c; do { c = this.b[this.p++]; r += (c & 127) * m; m *= 128; } while (c & 128); return r; }           // sure up to 2^53
  zig() { const v = this.varint(); return v % 2 ? -(v + 1) / 2 : v / 2; }
  tag() { const t = this.varint(); this.f = Math.floor(t / 8); this.w = t % 8; return this.f; }
  sub() { const n = this.varint(), r = new Reader(this.b, this.p, this.p + n); this.p += n; return r; }
  skip() { if (this.w === 0) this.varint(); else if (this.w === 2) { const n = this.varint(); this.p += n; } else if (this.w === 5) this.p += 4; else if (this.w === 1) this.p += 8; else throw new Error('wire ' + this.w); }
  get more() { return this.p < this.e; }
  all(zig) { const r = this.sub(), out = []; while (r.more) out.push(zig ? r.zig() : r.varint()); return out; }
}
const text = (b, p, e) => Buffer.from(b.buffer, b.byteOffset + p, e - p).toString('utf8');

function blocks(file) {
  const d = fs.readFileSync(file), out = []; let p = 0;
  while (p < d.length) {
    const n = d.readUInt32BE(p), h = new Reader(d, p + 4, p + 4 + n); let type = '', size = 0; p += 4 + n;
    while (h.more) { h.tag(); if (h.f === 1) { const s = h.sub(); type = text(d, s.p, s.e); } else if (h.f === 3) size = h.varint(); else h.skip(); }
    if (type === 'OSMData') out.push([p, size]); p += size;
  }
  return out;
}
const inflate = (d, [p, size]) => { const r = new Reader(d, p, p + size); while (r.more) { r.tag(); if (r.f === 3) { const s = r.sub(); return zlib.inflateSync(d.subarray(s.p, s.e)); } if (r.f === 1) { const s = r.sub(); return d.subarray(s.p, s.e); } r.skip(); } throw new Error('empty blob'); };

/// One block: { nodes: [ids, lat, lon] in the box, tagged: [[id, lat, lon, tags]], ways: [[id, tags, refs]], relations: [[id, tags, [[role, type, ref]…]]] }
function read(raw) {
  const r = new Reader(raw), S = [], groups = []; let gran = 100, la0 = 0, lo0 = 0;
  while (r.more) { r.tag(); if (r.f === 1) { const t = r.sub(); while (t.more) { t.tag(); const s = t.sub(); S.push(text(raw, s.p, s.e)); } } else if (r.f === 2) groups.push(r.sub()); else if (r.f === 17) gran = r.varint(); else if (r.f === 19) la0 = r.varint(); else if (r.f === 20) lo0 = r.varint(); else r.skip(); }
  const out = { ids: [], la: [], lo: [], tagged: [], ways: [], relations: [] };
  for (const g of groups) while (g.more) {
    g.tag();
    if (g.f === 2) {
      const d = g.sub(); let ids, la, lo, kv = [];
      while (d.more) { d.tag(); if (d.f === 1) ids = d.all(true); else if (d.f === 8) la = d.all(true); else if (d.f === 9) lo = d.all(true); else if (d.f === 10) kv = d.all(false); else d.skip(); }
      let id = 0, a = 0, o = 0, k = 0;
      for (let i = 0; i < ids.length; i++) {
        id += ids[i]; a += la[i]; o += lo[i]; const A = (la0 + gran * a) * 1e-9, O = (lo0 + gran * o) * 1e-9, keep = inside(A, O); let tags = null;
        if (kv.length) { while (kv[k]) { if (keep) (tags ||= {})[S[kv[k]]] = S[kv[k + 1]]; k += 2; } k++; }
        if (keep) { out.ids.push(id); out.la.push(Math.round(A * 1e7)); out.lo.push(Math.round(O * 1e7)); if (tags) out.tagged.push([id, Math.round(A * 1e7), Math.round(O * 1e7), tags]); }
      }
    } else if (g.f === 3 || g.f === 4) {
      const w = g.sub(), way = g.f === 3; let id = 0, keys = [], vals = [], refs = [], roles = [], types = [];
      while (w.more) { w.tag(); if (w.f === 1) id = w.varint(); else if (w.f === 2) keys = w.all(); else if (w.f === 3) vals = w.all(); else if (way && w.f === 8) refs = w.all(true); else if (!way && w.f === 8) roles = w.all(); else if (!way && w.f === 9) refs = w.all(true); else if (!way && w.f === 10) types = w.all(); else w.skip(); }
      const tags = {}; keys.forEach((q, i) => { tags[S[q]] = S[vals[i]]; }); let at = 0; refs = refs.map(v => (at += v));
      if (way) out.ways.push([id, tags, refs]); else out.relations.push([id, tags, refs.map((v, i) => [S[roles[i]], types[i], v])]);
    } else g.skip();
  }
  return out;
}

if (!isMainThread) {
  const d = fs.readFileSync(workerData.file);
  parentPort.on('message', list => { for (const b of list) parentPort.postMessage([b[2], read(inflate(d, b))]); });
} else {
  const [file, out] = process.argv.slice(2), at = Date.now(), list = blocks(file).map((b, i) => [...b, i]), got = new Array(list.length);
  const crew = Array.from({ length: 4 }, () => new Worker(new URL(import.meta.url), { workerData: { file } }));
  await new Promise(done => { let left = list.length, next = 0; const give = w => { if (next < list.length) w.postMessage([list[next++]]); }; for (const w of crew) { w.on('message', ([i, r]) => { got[i] = r; if (!--left) done(); else give(w); }); give(w); give(w); } });
  for (const w of crew) w.terminate();
  const n = got.reduce((s, g) => s + g.ids.length, 0), ids = new Float64Array(n), la = new Int32Array(n), lo = new Int32Array(n); let k = 0;
  for (const g of got) { ids.set(g.ids, k); la.set(g.la, k); lo.set(g.lo, k); k += g.ids.length; g.ids = g.la = g.lo = null; }
  for (let i = 1; i < n; i++) if (ids[i] <= ids[i - 1]) throw new Error('nodes out of order');
  console.log('nodes of Bali', n, ((Date.now() - at) / 1000).toFixed(1) + ' s');
  const find = id => { let a = 0, b = n - 1; while (a <= b) { const m = (a + b) >> 1; if (ids[m] < id) a = m + 1; else if (ids[m] > id) b = m - 1; else return m; } return -1; };
  const line = refs => { const p = []; for (const r of refs) { const i = find(r); if (i >= 0) p.push(la[i], lo[i]); } return p; };
  const AREA = t => t.natural && /^(water|wood|scrub|grassland|heath|beach|sand|wetland|bare_rock|scree|reef|cliff|mangrove|lava|shingle)$/.test(t.natural) ? 'n:' + t.natural : t.waterway === 'riverbank' || t.waterway === 'dock' ? 'n:water' : t.landuse ? 'l:' + t.landuse : t.leisure && /^(park|garden|golf_course|pitch|nature_reserve|swimming_pool|marina|stadium|playground)$/.test(t.leisure) ? 'p:' + t.leisure : t.aeroway && /^(runway|taxiway|apron|aerodrome|terminal)$/.test(t.aeroway) ? 'a:' + t.aeroway : t.man_made === 'pier' || t.man_made === 'breakwater' || t.man_made === 'groyne' ? 'm:' + t.man_made : t.amenity === 'place_of_worship' && !t.building ? 'x:' + (t.religion || 'hindu') : t.amenity === 'parking' ? 'p:parking' : t['building:part'] ? 'b:part' : null;
  const LINE = t => t.highway ? 'h:' + t.highway : t.waterway && !/riverbank|dock/.test(t.waterway) ? 'w:' + t.waterway : t.natural === 'coastline' ? 'coast' : t.aeroway === 'runway' || t.aeroway === 'taxiway' ? 'a:' + t.aeroway : t.route === 'ferry' ? 'ferry' : t.barrier && /^(wall|city_wall|retaining_wall)$/.test(t.barrier) ? 'b:' + t.barrier : null;
  const KEEP = ['name', 'name:en', 'bridge', 'tunnel', 'layer', 'lanes', 'width', 'oneway', 'surface', 'water', 'crop', 'produce', 'intermittent', 'covered', 'service', 'ref', 'area', 'junction', 'leaf_type', 'place_of_worship', 'religion', 'amenity', 'shop', 'tourism', 'office', 'historic', 'leisure', 'ele', 'population', 'place', 'natural', 'man_made', 'sport', 'capital', 'attraction', 'height', 'building:levels', 'aerialway', 'aeroway', 'craft'];
  const few = t => { const o = {}; for (const q of KEEP) if (t[q] !== undefined) o[q] = t[q]; return o; };
  const lines = [], areas = [], points = [], kinds = {}, byId = new Map(), wanted = new Set(); const buildings = [];
  for (const g of got) for (const [id, tags, members] of g.relations) if (tags.type === 'multipolygon' && (AREA(tags) || tags.building) || tags.type === 'boundary' && tags.admin_level === '5') for (const m of members) if (m[1] === 1) wanted.add(m[2]);
  for (const g of got) for (const [id, tags, refs] of g.ways) {
    if (wanted.has(id)) { const p = line(refs); if (p.length >= 4) byId.set(id, p); }
    const closed = refs.length > 3 && refs[0] === refs[refs.length - 1];
    if (tags.building && tags.building !== 'no' && closed) { const p = byId.get(id) || line(refs); if (p.length >= 8 && p.length === refs.length * 2) { buildings.push([id, tags, [p]]); } continue; }
    const l = LINE(tags); if (l && !(tags.area === 'yes' && closed)) { const p = byId.get(id) || line(refs); if (p.length >= 4) { lines.push([id, l, few(tags), p]); kinds[l] = (kinds[l] || 0) + 1; } }
    const a = closed && AREA(tags); if (a) { const p = byId.get(id) || line(refs); if (p.length >= 8) { areas.push([id, a, few(tags), [p]]); kinds[a] = (kinds[a] || 0) + 1; } }
    if (closed && (tags.amenity || tags.shop || tags.tourism || tags.historic || tags.leisure) && tags.name) { const p = byId.get(id) || line(refs); if (p.length) { let A = 0, O = 0; for (let i = 0; i < p.length; i += 2) { A += p[i]; O += p[i + 1]; } points.push([-id, Math.round(A / p.length * 2), Math.round(O / p.length * 2), few(tags)]); } }
  }
  /// The rings of a multipolygon: its ways joined end to end
  const rings = list => { const open = list.map(p => p.slice()), done = []; while (open.length) { let p = open.pop(); for (let again = true; again;) { again = false; if (p[0] === p[p.length - 2] && p[1] === p[p.length - 1]) break; for (let i = 0; i < open.length; i++) { const q = open[i], [x, y] = p.slice(-2), z = q.length; if (q[0] === x && q[1] === y) p = p.concat(q.slice(2)); else if (q[z - 2] === x && q[z - 1] === y) { const b = []; for (let j = z - 4; j >= 0; j -= 2) b.push(q[j], q[j + 1]); p = p.concat(b); } else continue; open.splice(i, 1); again = true; break; } } if (p.length >= 8 && p[0] === p[p.length - 2] && p[1] === p[p.length - 1]) done.push(p); } return done; };
  const regencies = [];
  for (const g of got) for (const [id, tags, members] of g.relations) {
    if (tags.type === 'boundary' && tags.admin_level === '5') { const o = rings(members.filter(m => m[1] === 1 && m[0] !== 'inner').map(m => byId.get(m[2])).filter(Boolean)); if (o.length) regencies.push([id, tags.name, o]); continue; }
    if (tags.type !== 'multipolygon') continue; const a = AREA(tags); if (!a && !tags.building) continue;
    const of = role => rings(members.filter(m => m[1] === 1 && (role ? m[0] === 'inner' : m[0] !== 'inner')).map(m => byId.get(m[2])).filter(Boolean)), outer = of(false); if (!outer.length) continue;
    if (tags.building && tags.building !== 'no') buildings.push([-id, tags, [...outer.slice(0, 1), ...of(true)]]); else { areas.push([-id, a, few(tags), [...outer, ...of(true)], outer.length]); kinds['rel ' + a] = (kinds['rel ' + a] || 0) + 1; }
  }
  for (const g of got) for (const [id, A, O, tags] of g.tagged) if (tags.place || tags.name && (tags.amenity || tags.shop || tags.tourism || tags.historic || tags.leisure || tags.natural || tags.man_made || tags.office || tags.craft || tags.aerialway) || tags.natural === 'tree' || tags.natural === 'peak' || tags.natural === 'volcano' || tags.highway === 'traffic_signals') points.push([id, A, O, tags.highway ? { highway: tags.highway } : few(tags)]);
  // buildings: f64 id, u8 class, u8 levels, u16 height dm, u8 rings, then each ring: u16 n, n x (i32 lat, i32 lon) without the closing point; names apart
  const CLASS = ['yes', 'house', 'residential', 'hotel', 'temple', 'commercial', 'retail', 'school', 'industrial', 'roof', 'hut', 'apartments', 'hospital', 'mosque', 'church', 'warehouse', 'other'], tally = {}, named = [];
  let size = 0; for (const [, , rs] of buildings) size += 13 + rs.reduce((s, p) => s + 2 + (p.length - 2) * 4, 0);
  const b = Buffer.alloc(size); let p = 0;
  for (const [id, t, rs] of buildings) {
    const c = CLASS.indexOf({ detached: 'house', bungalow: 'house', villa: 'house', shrine: 'temple', shop: 'retail', supermarket: 'retail', kiosk: 'retail', office: 'commercial', resort: 'hotel', guest_house: 'hotel', university: 'school', kindergarten: 'school', shed: 'hut', carport: 'roof' }[t.building] || t.building), k = c < 0 ? 16 : t.amenity === 'place_of_worship' && c === 0 ? 4 : c; tally[CLASS[k]] = (tally[CLASS[k]] || 0) + 1;
    b.writeDoubleLE(id, p); b[p + 8] = k; b[p + 9] = Math.min(255, parseInt(t['building:levels']) || 0); b.writeUInt16LE(Math.min(65535, Math.round((parseFloat(t.height) || 0) * 10)), p + 10); b[p + 12] = rs.length; p += 13;
    for (const r of rs) { const m = r.length / 2 - 1; b.writeUInt16LE(m, p); p += 2; for (let i = 0; i < m * 2; i++) { b.writeInt32LE(r[i], p); p += 4; } }
    if (t.name) named.push([id, t.name, few(t)]);
  }
  fs.writeFileSync(path.join(out, 'buildings.bin'), b.subarray(0, p));
  const save = (name, v) => { const f = fs.openSync(path.join(out, name), 'w'); for (const x of v) fs.writeSync(f, JSON.stringify(x) + '\n'); fs.closeSync(f); };
  save('lines.jsonl', lines); save('areas.jsonl', areas); save('points.jsonl', points); save('named.jsonl', named); save('regencies.jsonl', regencies);
  console.log('buildings', buildings.length, JSON.stringify(tally)); console.log('lines', lines.length, 'areas', areas.length, 'points', points.length, 'named buildings', named.length, 'regencies', regencies.map(r => r[1]).join(', '));
  console.log(Object.entries(kinds).sort((x, y) => y[1] - x[1]).slice(0, 70).map(([k, v]) => k + ' ' + v).join(', ')); console.log(((Date.now() - at) / 1000).toFixed(1) + ' s');
}
