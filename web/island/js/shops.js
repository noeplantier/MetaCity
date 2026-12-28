// The built-up side of a Balinese town, for the Island Story: which street is a main road, a shopping street or a gang, the
// shops along the ones that have some, and houses that are not all of one height. Loaded by the geometry worker, and used
// only where a town's file has a street plan (data/cities/<town>/city.json, `streets.plan`).
// Streets, houses and their footprints are OpenStreetMap's. The shops that fill the gaps between them are a typical
// layout, not surveyed: a share of the open frontage of the streets the map shows as busy. Their signs say what is sold
// there, in common words; no shop here is a real one.
'use strict';

const SHOP = {
  walls: [[232, 226, 212], [224, 212, 190], [208, 194, 172], [222, 202, 168], [198, 140, 106], [170, 182, 156], [224, 196, 180], [190, 190, 184], [120, 116, 108], [158, 176, 182], [214, 178, 120]],
  signs: [[[38, 60, 52], [238, 232, 214]], [[196, 74, 52], [250, 244, 232]], [[34, 38, 44], [240, 214, 140]], [[240, 236, 224], [44, 44, 46]], [[38, 92, 132], [246, 246, 240]], [[222, 168, 62], [52, 40, 30]], [[122, 78, 44], [246, 236, 212]], [[94, 128, 104], [248, 246, 236]]],
  cloth: [[196, 82, 62], [232, 222, 200], [64, 104, 92], [214, 168, 82], [70, 92, 124], [168, 152, 128]],
  teak: [126, 84, 52], bamboo: [198, 172, 112], dark: [46, 46, 48], white: [240, 238, 232], concrete: [168, 164, 156], floor: [186, 176, 160], glass: [44, 54, 60], steel: [150, 154, 158],
  paving: [[140, 134, 122], [128, 125, 118], [150, 138, 118], [142, 116, 96]],
};
const KERB_HIGH = 0.12, FLOOR = 0.27;                   // the pavement and the forecourts (pavement.js), and the floor of a shop: a step up
/// What is sold, in words anyone uses.
const TRADES_OF = {
  ruko: ['LAUNDRY', 'APOTEK', 'SALON', 'HELM', 'PULSA', 'BENGKEL', 'SEWA MOTOR', 'PENJAHIT', 'FOTOKOPI', 'BUKU', 'BUNGA', 'TOKO KAIN', 'SEPATU', 'KUNCI', 'CAT DAN PAKU', 'SPA'],
  cafe: ['KOPI', 'ROTI', 'SARAPAN', 'JUS BUAH', 'ES KRIM', 'KOPI SUSU', 'KUE', 'DAPUR'],
  boutique: ['BATIK', 'LINEN', 'SURF', 'KERAMIK', 'PERAK', 'ROTAN', 'SANDAL', 'YOGA'],
  warung: ['WARUNG', 'NASI CAMPUR', 'BAKSO', 'SATE', 'NASI GORENG', 'MIE AYAM', 'ES KELAPA'],
  minimart: ['MINIMARKET', 'TOKO'],
  resto: ['RESTO', 'SEAFOOD', 'RUMAH_MAKAN'], spa: ['SPA'], karaoke: ['KARAOKE'], biliar: ['BILIAR'], club: ['CLUB'],
};
const OPEN = new Set(['resto', 'spa', 'karaoke', 'biliar', 'club']);
/// What stands on the shelves of each (signart.js), and the lists that hang by the door.
const SHELVED = { APOTEK: ['obat', 'obat', 'sabun'], PULSA: ['snack', 'kaleng'], BUKU: ['buku'], SEPATU: ['sepatu'], 'TOKO KAIN': ['kain'], PENJAHIT: ['kain'], KUNCI: ['cat', 'kaleng'], 'CAT DAN PAKU': ['cat', 'cat', 'kaleng'], FOTOKOPI: ['buku', 'kaleng'], HELM: ['cat'], SALON: ['sabun'],
  mart: ['snack', 'minuman', 'kaleng', 'sabun', 'snack', 'botol'], warung: ['snack', 'minuman', 'toples', 'kaleng'], cafe: ['toples', 'roti', 'toples', 'botol'], bar: ['botol', 'botol', 'toples'], toko: ['snack', 'sabun', 'kaleng', 'minuman'] };
const LISTED = { LAUNDRY: 'laundry', 'SEWA MOTOR': 'sewa', SURF: 'surf', YOGA: 'yoga', 'JUS BUAH': 'jus', SPA: 'pijat', KARAOKE: 'karaoke', BILIAR: 'happy', CLUB: 'musik', RESTO: 'menu_resto', SEAFOOD: 'menu_resto', cafe: 'menu_kopi', warung: 'menu_warung', resto: 'menu_warung' };
const HANGS = { cafe: 'cup', ROTI: 'bread', 'ES KRIM': 'cone', 'JUS BUAH': 'coconut', 'ES KELAPA': 'coconut', warung: 'bowl', RESTO: 'fish', SEAFOOD: 'fish', resto: 'bowl', SALON: 'scissors', PENJAHIT: 'scissors', APOTEK: 'cross', LAUNDRY: 'washer', KARAOKE: 'mic', BILIAR: 'ball', SPA: 'lotus', YOGA: 'lotus', SURF: 'wave', KUNCI: 'key', 'SEWA MOTOR': 'scooter', BENGKEL: 'scooter', HELM: 'scooter', minimart: 'card' };
/// A street of Bali is one place to eat after another. What the first draw made a shop-house is, more often than not, something
/// else: told by where it stands alone, so that the streets themselves stay as they were.
function recast(s) {
  const draw = k => { const v = Math.sin(s.x * 12.9898 + s.z * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); }, become = kind => { const list = TRADES_OF[kind]; s.kind = kind; s.word = list[Math.floor(draw(2) * list.length)]; }, r = draw(1);
  if (s.kind === 'ruko') {
    if (s.len >= 7.2 && s.wid >= 7 && r < 0.17) become(['karaoke', 'biliar', 'club', 'biliar', 'karaoke'][Math.floor(draw(3) * 5)]);
    else if (s.len >= 5.6 && s.wid >= 6.6 && r < 0.40) become(draw(4) < 0.55 ? 'resto' : 'cafe');
    else if (s.len * s.wid < 74 && r < 0.52) { become('warung'); s.storeys = 1; }
    else if (s.len >= 5 && r > 0.88) become('spa');
  } else if (s.kind === 'boutique' && s.len >= 6 && r < 0.18) become('resto');
  if ((OPEN.has(s.kind) || s.kind === 'cafe') && s.storeys > 2) s.storeys = 2;
  if (s.kind === 'club') s.storeys = 1;
  if (s.kind === 'minimart' && s.len >= 7.5) s.bank = ['biru', 'jingga', 'kuning'][Math.floor(draw(5) * 3)];
  return s;
}
const STOREY = 3.2, GROUND = 3.6, DOORWAY = 1.84;           // metres; the doorway of a closed front: two leaves of 0.92 (doors.js)

/// Gives each street the class and the rank its town's plan has for it: `r.kind`, `r.plan`.
function rankStreets(roads, plan) {
  const near = new Grid(60);
  for (const p of plan) for (const flat of p.lines) {
    const line = { p };
    for (let i = 0; i + 3 < flat.length; i += 2) {
      const a = [flat[i], flat[i + 1]], b = [flat[i + 2], flat[i + 3]];
      near.add({ a, b, line }, Math.min(a[0], b[0]) - 2, Math.min(a[1], b[1]) - 2, Math.max(a[0], b[0]) + 2, Math.max(a[1], b[1]) + 2);
    }
  }
  let ranked = 0;
  for (const r of roads) {
    if (r.kind < 2 || r.kind > 7 || r.points.length < 2) continue;
    let left = null;                                      // the lines of the plan that every point so far lies on
    for (const [x, z] of r.points) {
      const here = new Set(near.at(x, z).filter(s => segmentDistance(x, z, s.a, s.b) < 1.7).map(s => s.line));
      left = left ? new Set([...left].filter(l => here.has(l))) : here;
      if (!left.size) break;
    }
    if (left?.size) { r.plan = [...left][0].p; r.kind = r.plan.kind; ranked++; }
  }
  return ranked;
}

/// The map has no heights for the houses of these towns: every one is 7 m high. Most here have one or two floors, a few three.
function variedHeights(buildings) {
  for (const b of buildings) {
    if (b.landmark || b.flags & F.PART || b.style !== STYLE.balinese || Math.abs(b.h - 7) > 0.05 || !b.rings.length || b.rings[0].length < 3) continue;
    const [x, z] = b.rings[0][0], size = Math.abs(signedArea(b.rings[0])), r = random(Math.round(Math.abs(x) * 10) * 7 + Math.round(Math.abs(z) * 10) + b.seed)();
    b.h = size < 60 ? (r < 0.75 ? 4.8 : 7) : r < 0.46 ? 5 : r < 0.88 || size < 90 ? 7 : 9.8;
  }
}

/// Whether a point is within `room` metres of a rectangle { x, z, ux, uz, hl, hw } (along u, across), or in it.
const inside = (x, z, r, room) => { const dx = x - r.x, dz = z - r.z; return Math.abs(dx * r.ux + dz * r.uz) < r.hl + room && Math.abs(dz * r.ux - dx * r.uz) < r.hw + room; };
/// The same for a stretch of street { ax, az, dx, dz, l2 }.
const alongside = (x, z, s, room) => { const px = x - s.ax, pz = z - s.az, t = Math.max(0, Math.min(1, (px * s.dx + pz * s.dz) / s.l2)), qx = px - s.dx * t, qz = pz - s.dz * t; return qx * qx + qz * qz < room * room; };

/// The shops: which houses along the streets that have some keep one, and which stand where the map shows open ground.
/// New ones are added to `buildings`, each house with a shop gets `b.shop`; answers the ground before them, down to the street.
function shopRows({ roads, plan, buildings, water, greens, keep, area }) {
  const rnd = random(4127), yards = [], streets = roads.filter(r => r.plan?.shops && r.points.length > 1);
  const within = (x, z) => !area || x > area.minX - 60 && x < area.maxX + 60 && z > area.minZ - 60 && z < area.maxZ + 60;
  const solid = new Grid(40), lanes = new Grid(40), tight = new Grid(12), wet = wetness(water), rows = new Grid(40), holy = [];
  const bounds = (ring, more) => [Math.min(...ring.map(p => p[0])) - more, Math.min(...ring.map(p => p[1])) - more, Math.max(...ring.map(p => p[0])) + more, Math.max(...ring.map(p => p[1])) + more];
  for (const b of buildings) if (b.ring) { solid.add(b.ring, ...bounds(b.ring, 0)); if (b.landmark || b.style === STYLE.religious) holy.push(bounds(b.ring, 7)); }
  for (const r of roads) for (let i = 0; i + 1 < r.points.length; i++) {
    const a = r.points[i], b = r.points[i + 1], half = r.plan ? r.plan.half + r.plan.pavement : [0.8, 1.6, 2.4, 3.5, 4.4, 6, 6.5, 7, 2.75, 2, 2][r.kind];
    const dx = b[0] - a[0], dz = b[1] - a[1], s = { a, b, r, half, ax: a[0], az: a[1], dx, dz, l2: dx * dx + dz * dz || 1 }, m = half + 0.8;
    if (r.plan?.shops) lanes.add(s, Math.min(a[0], b[0]) - 14, Math.min(a[1], b[1]) - 14, Math.max(a[0], b[0]) + 14, Math.max(a[1], b[1]) + 14);
    tight.add(s, Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m);
  }
  const parks = greens.filter(g => [0, 1, 7, 8, 9].includes(g.kind) && g.ring.length >= 3).map(g => ({ ring: g.ring, box: bounds(g.ring, 0) }));
  const spared = (x, z, more) => keep.some(k => Math.hypot(k[0] - x, k[1] - z) < k[2] + more);
  const kindOf = (len, deep, roomy) => {
    const r = rnd();
    if (roomy && r < 0.05) return 'works';
    if (len >= 9 && deep >= 7 && r < 0.13) return 'minimart';
    if (len >= 7 && deep >= 7 && r < 0.42) return 'cafe';
    if (len >= 5 && r < 0.6) return 'boutique';
    return len * deep < 62 && r > 0.84 ? 'warung' : 'ruko';
  };
  const said = {};
  const word = kind => { const list = TRADES_OF[kind]; if (!list) return ''; said[kind] = (said[kind] ?? Math.floor(rnd() * list.length)) + 1; return list[said[kind] % list.length]; };
  const shop = (kind, x, z, ux, uz, len, wid, more) => recast({ kind, first: kind, x, z, ux, uz, len, wid, word: word(kind), storeys: kind === 'warung' ? 1 : kind === 'minimart' ? 1 + (rnd() < 0.35 ? 1 : 0) : kind === 'ruko' ? 2 + (rnd() < 0.3 ? 1 : 0) : 1 + (rnd() < 0.6 ? 1 : 0), ...more });

  // the houses that already stand along those streets
  for (const b of buildings) {
    if (!b.box || b.landmark || b.flags & F.PART || b.style !== STYLE.balinese || !within(...b.c)) continue;
    const size = Math.abs(signedArea(b.ring)), { cx, cz, ux, uz, len, wid } = b.box;
    if (size < 38 || size > 620 || size / b.box.size < 0.86 || Math.min(len, wid) < 4.4) continue;
    let best = null;
    for (const [vx, vz, long, deep] of [[ux, uz, len, wid], [-ux, -uz, len, wid], [-uz, ux, wid, len], [uz, -ux, wid, len]]) {
      const x = cx - vz * deep / 2, z = cz + vx * deep / 2;      // the middle of that side; it looks along (-vz, vx)
      for (const s of lanes.at(x, z)) {
        const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], t = ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / (dx * dx + dz * dz || 1);
        if (t < 0 || t > 1) continue;
        const px = s.a[0] + dx * t - x, pz = s.a[1] + dz * t - z, d = Math.hypot(px, pz), room = d - s.half;
        if (room < 0.2 || room > 7.5 || (px * -vz + pz * vx) / d < 0.86 || best && best.room <= room) continue;
        best = { room, d, vx, vz, long, deep, p: s.r.plan };
      }
    }
    if (!best || best.long > 26 || rnd() > best.p.shops * 0.95 || spared(cx, cz, best.deep / 2)) continue;
    const { vx, vz, long, deep, room } = best;
    // another house in between? then it is that one's street
    if ([0.25, 0.5, 0.75].some(k => { const x = cx - vz * (deep / 2 + room * k), z = cz + vx * (deep / 2 + room * k); return solid.at(x, z).some(ring => inRing(x, z, ring)); })) continue;
    b.shop = shop(kindOf(long, deep, false), cx, cz, vx, vz, long, deep, { room, was: true });
    if (b.shop.storeys * STOREY > 5 && size > 420) b.shop.storeys = 1;
    b.h = topOf(b.shop);
    const w = deep / 2 + room / 2;
    yards.push({ x: cx - vz * w, z: cz + vx * w, ux: vx, uz: vz, hl: long / 2 + 0.3, hw: room / 2 + 0.05, shop: b.shop });
  }

  // and the open ground between them
  const taken = [];
  const fits = (x, z, ux, uz, len, wid, host) => {
    const box = { x, z, ux, uz, hl: len / 2, hw: wid / 2 };
    if (keep.some(k => inside(k[0], k[1], box, k[2] + 0.5))) return false;
    const ring = rect(x, z, len, wid, ux, uz), [x0, z0, x1, z1] = bounds(ring, 0);
    if (holy.some(h => x0 < h[2] && x1 > h[0] && z0 < h[3] && z1 > h[1])) return false;
    if (rows.at(x, z).some(o => o !== null && overlap(box, o))) return false;
    for (let u = -len / 2 - 0.7; ; u = Math.min(u + 1.4, len / 2 + 0.7)) {
      for (let w = -wid / 2 - 0.9; ; w = Math.min(w + 1.5, wid / 2 + 0.3)) {
        const px = x + ux * u - uz * w, pz = z + uz * u + ux * w;
        if (tight.at(px, pz).some(s => alongside(px, pz, s, s.half + (s.r === host ? 0.2 : 0.7)))) return false;
        if (solid.at(px, pz).some(r => inRing(px, pz, r)) || wet(px, pz)) return false;
        if (parks.some(g => px > g.box[0] && px < g.box[2] && pz > g.box[1] && pz < g.box[3] && inRing(px, pz, g.ring))) return false;
        if (w >= wid / 2 + 0.3) break;
      }
      if (u >= len / 2 + 0.7) break;
    }
    return true;
  };
  const overlap = (a, b) => {                              // two rectangles, by their own axes
    for (const [ux, uz] of [[a.ux, a.uz], [-a.uz, a.ux], [b.ux, b.uz], [-b.uz, b.ux]]) {
      const reach = r => r.hl * Math.abs(r.ux * ux + r.uz * uz) + r.hw * Math.abs(-r.uz * ux + r.ux * uz);
      if (Math.abs((a.x - b.x) * ux + (a.z - b.z) * uz) > reach(a) + reach(b) - 0.05) return false;
    }
    return true;
  };
  for (const y of yards) { const r = y.hl + y.hw; rows.add(y, y.x - r - 14, y.z - r - 14, y.x + r + 14, y.z + r + 14); }
  let index = buildings.length;
  for (const r of streets) {
    const p = r.plan, pts = r.points, run = [0];
    for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = run[run.length - 1], at = s => { let i = 1; while (i < pts.length - 1 && run[i] < s) i++; const t = (s - run[i - 1]) / (run[i] - run[i - 1] || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]; };
    for (const side of [1, -1]) {
      let s = 2 + rnd() * 3, left = 0, back = 2.7;
      while (s < total - 5) {
        if (left <= 0) {
          if (rnd() > p.shops) { s += 8 + rnd() * 16; left = 1; continue; }
          left = 2 + Math.floor(rnd() * 5); back = 2.5 + rnd() * 0.6;
        }
        if (!within(...at(s))) { s += 12; continue; }
        const want = [[4.6 + rnd() * 6.4, 7 + rnd() * 4], [4.5 + rnd(), 6 + rnd() * 1.5]];
        let put = null;
        for (const [len, wid] of want) {
          if (s + len > total - 1) continue;
          const a = at(s), b = at(s + len), m = at(s + len / 2), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
          const bulge = (m[0] - (a[0] + b[0]) / 2) * -dz * side + (m[1] - (a[1] + b[1]) / 2) * dx * side;       // on a bend, further out
          if (Math.abs(bulge) > 1.4) continue;
          const off = p.half + p.pavement + back + Math.max(0, bulge) + wid / 2, x = (a[0] + b[0]) / 2 - dz * side * off, z = (a[1] + b[1]) / 2 + dx * side * off, ux = -dx * side, uz = -dz * side;
          if (!fits(x, z, ux, uz, len, wid, r)) continue;
          put = { x, z, ux, uz, len, wid }; break;
        }
        if (!put) { s += 2.4; continue; }
        const own = shop(kindOf(put.len, put.wid, true), put.x, put.z, put.ux, put.uz, put.len, put.wid, { room: back, was: false });
        const ring = rect(put.x, put.z, put.len, put.wid, put.ux, put.uz), seed = Math.floor(rnd() * 256);
        const b = { index: index++, style: STYLE.balinese, seed, h: topOf(own), landmark: 0, flags: 0, minH: 0, roof: 0, wallMaterial: 0, roofH: 0, wallColour: null, roofColour: null, rings: [ring], shop: own };
        taken.push(b);
        const box = { x: put.x, z: put.z, ux: put.ux, uz: put.uz, hl: put.len / 2, hw: put.wid / 2 }, reach = put.len + put.wid;
        rows.add(box, put.x - reach, put.z - reach, put.x + reach, put.z + reach);
        const w = put.wid / 2 + back / 2;
        yards.push({ x: put.x - put.uz * w, z: put.z + put.ux * w, ux: put.ux, uz: put.uz, hl: put.len / 2 + 0.2, hw: back / 2 + 0.05, shop: own });
        s += put.len + (own.first === 'ruko' && rnd() < 0.75 ? 0.06 : 0.9 + rnd() * 2.2);
        left--;
      }
    }
  }
  buildings.push(...taken);
  return { yards, added: taken.length, kept: yards.length - taken.length };
}
const topOf = s => s.kind === 'warung' ? 4.6 : GROUND + (s.storeys - 1) * STOREY + (s.kind === 'works' ? 0 : 0.6);

/// Where the shops' forecourts are, for what must stay off them: `free` with a hole for each.
function clearOf(free, yards) {
  const near = new Grid(12);
  for (const y of yards) { const r = y.hl + y.hw + 1; near.add(y, y.x - r, y.z - r, y.x + r, y.z + r); }
  return (x, z, margin) => free(x, z, margin) && !near.at(x, z).some(y => inside(x, z, y, 0.35));
}
/// The fields begin behind the first row of houses: `free`, but not along the streets of the plan that have shops.
function fieldsOff(free, roads) {
  const near = new Grid(30), deep = 18;
  for (const r of roads) if (r.plan?.shops) for (let i = 0; i + 1 < r.points.length; i++) {
    const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1], dx = bx - ax, dz = bz - az, m = r.plan.half + deep;
    near.add({ ax, az, dx, dz, l2: dx * dx + dz * dz || 1, m }, Math.min(ax, bx) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(az, bz) + m);
  }
  return (x, z, margin) => free(x, z, margin) && !near.at(x, z).some(s => alongside(x, z, s, s.m));
}

/// The ground along those streets, two triangles for each stretch, x and z of each corner: town ground, where no field is painted.
function builtUpStrips(roads) {
  const out = [];
  for (const r of roads) if (r.plan?.shops) for (let i = 0; i + 1 < r.points.length; i++) {
    const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1], l = Math.hypot(bx - ax, bz - az), m = r.plan.half + 17;
    if (l < 0.01) continue;
    const dx = (bx - ax) / l, dz = (bz - az) / l, at = (s, w) => [ax + dx * s - dz * w, az + dz * s + dx * w], more = Math.min(6, l * 0.5);
    out.push(...at(-more, -m), ...at(l + more, -m), ...at(l + more, m), ...at(-more, -m), ...at(l + more, m), ...at(-more, m));
  }
  return new Float32Array(out);
}

// ---------------------------------------------------------------------------------- one shop

/// What signboards.js will hang: `names` of pictures (signart.js) and nine numbers for each board.
const hangings = () => { const names = [], of = new Map(), list = []; return { names, list, id: name => of.get(name) ?? (of.set(name, names.push(name) - 1), names.length - 1), pack: () => ({ names, list: new Float32Array(list) }) }; };
/// Corrugated or slatted sheets: planks of the wood material, narrow, across or upright.
function slats(k, u, w, wide, y0, y1, colour, step, upright = false) {
  painted(k.mesh, colour, () => { const pts = [[u - wide / 2, y0], [u + wide / 2, y0], [u + wide / 2, y1], [u - wide / 2, y1]].map(([a, y]) => { const [x, z] = k.at(a, w); return [x, y, z]; }), [ox, oz] = k.at(0, 1), [cx, cz] = k.at(0, 0);
    const f = 0.4 / step, uv = upright ? [[0, 0], [wide * f, 0], [wide * f, 1], [0, 1]] : [[0, 0], [0, 1], [(y1 - y0) * f, 1], [(y1 - y0) * f, 0]];
    k.mesh.face(pts, M.WOOD, PLAIN, [ox - cx, 0, oz - cz], uv); });
}
/// A cloth over the front, sloping down to the street, on two arms.
function awning(k, u, wide, w, y, out, colour) {
  const a = u - wide / 2, b = u + wide / 2, d = y - 0.42;
  k.face([[a, y, w], [b, y, w], [b, d, w + out], [a, d, w + out]], [0, 1, 0.4], colour, M.FLAT);
  k.face([[a, y - 0.03, w], [b, y - 0.03, w], [b, d - 0.03, w + out], [a, d - 0.03, w + out]], [0, -1, -0.4], colour.map(v => v * 0.8), M.FLAT);
  k.face([[a, d - 0.2, w + out], [b, d - 0.2, w + out], [b, d, w + out], [a, d, w + out]], [0, 0, 1], colour, M.FLAT);
  for (const s of [a, b]) k.face([[s, y, w], [s, d, w + out], [s, y - 0.2, w]], [s - u, 0, 0], colour, M.FLAT);
}

/// A shop, a café, a warung or a house being built, on the footprint of `b`. `far` is seen from anywhere, `near` from close by;
/// what is repeated from shop to shop (shelves, tables, window frames...) goes into `stock`, by name (stock.js).
/// Answers the room one may walk into, or null: { at: [x, z, ux, uz, half its length, half its depth, its ceiling], base,
/// kind, word, keeper: [x, z, heading], seats: [[x, z, heading], ...], bars: [[ax, az, bx, bz], ...], plays: [[what one may do, x, z, heading, x and z of what it is done with], ...] }.
/// `hung`: where its boards go (hangings); `fronts`: how each is made and the colour of its ground (signart.js, FRONTS).
function shopHouse(mesh, fine, props, stock, b, hung = hangings(), fronts = {}) {
  const s = b.shop, rnd = random(b.seed * 197 + Math.round(Math.abs(s.x) * 3 + Math.abs(s.z) * 5)), of = list => list[Math.floor(rnd() * list.length)];
  mesh.base = fine.base = b.base; mesh.tint = fine.tint = null;
  const far = local(mesh, s.x, s.z, s.ux, s.uz), near = local(fine, s.x, s.z, s.ux, s.uz), info = { seed: b.seed, style: b.style, flags: 0 };
  const { len: L, wid: W } = s, face = W / 2, G = GROUND, top = G + (s.storeys - 1) * STOREY, wall = of(SHOP.walls), board = fronts[s.word]?.bg || of(SHOP.signs)[0], F0 = FLOOR;
  /// One of the things of stock.js at (u, w), `y` up, looking to the front or, turned by quarters, to a side; `sx`, `sy`: stretched.
  const set = (name, u, w, y = F0, { sx = 1, sy = 1, quarter = 0, paint = rnd() * 0.99 } = {}) => {
    const [x, z] = far.at(u, w); let ux = s.ux, uz = s.uz;
    for (let k = 0; k < quarter; k++) [ux, uz] = [-uz, ux];
    stock.put(name, x, b.base + y, z, ux, uz, sx, sy, Math.min(0.99, paint));
  };
  const roof = (len, wid, u, w, y, pitch, over, mat, colour) => { const [cx, cz] = far.at(u, w); mesh.tint = colour; const t = hipRoof(mesh, { cx, cz, ux: s.ux, uz: s.uz, len, wid }, y, pitch, 5, over, mat, PLAIN); mesh.tint = null; return t; };
  /// The ground floor open to the street: a room `deep` metres deep under what stands above it.
  const room = (deep, high, floor = SHOP.floor, inner = wall, outer = wall) => {
    const back = face - deep, clean = [...inner.slice(0, 3), 200], dim = [...inner.slice(0, 3).map(v => v * 0.82), 200], q = L / 2 - 0.186;
    far.sides(0, -deep / 2, L, W - deep, 0, high, outer, M.FLAT);
    for (const e of [-1, 1]) far.box(e * (L / 2 - 0.09), face - deep / 2, 0.18, deep, 0, high, outer, M.FLAT);
    far.face([[-q, F0, back + 0.006], [q, F0, back + 0.006], [q, high, back + 0.006], [-q, high, back + 0.006]], [0, 0, 1], clean, M.FLAT); for (const e of [-1, 1]) far.face([[e * q, F0, back], [e * q, F0, face - 0.01], [e * q, high, face - 0.01], [e * q, high, back]], [-e, 0, 0], clean, M.FLAT);       // what one sees from within is kept clean
    far.face([[-L / 2, F0, back], [L / 2, F0, back], [L / 2, F0, face], [-L / 2, F0, face]], [0, 1, 0], [...floor, 200], M.STONE);
    far.face([[-L / 2, 0, face], [L / 2, 0, face], [L / 2, F0, face], [-L / 2, F0, face]], [0, 0, 1], SHOP.concrete, M.FLAT);
    far.face([[-L / 2, high, back], [L / 2, high, back], [L / 2, high, face], [-L / 2, high, face]], [0, -1, 0], dim, M.FLAT);
    const [x, z] = far.at(0, face - deep / 2 + 0.12);
    open = { at: [x, z, s.ux, s.uz, L / 2 - 0.18, deep / 2 + 0.12, high], base: b.base, kind: s.kind, word: s.word, was: !!s.was, keeper: null, seats: [], bars: [], plays: [], doors: [] };
    return back;
  };
  let open = null;
  const keeper = (u, w) => { open.keeper = [...far.at(u, w), Math.atan2(-s.uz, -s.ux)]; };                // looks out to the street
  const long = (u, w) => { set('meja_panjang', u, w); for (const x of [-0.48, 0.48]) for (const e of [-1, 1]) open.seats.push([...far.at(u + x, w + e * 0.68), e > 0 ? Math.atan2(s.uz, s.ux) : Math.atan2(-s.uz, -s.ux)]); };
  const table = (u, w) => { set('meja_kafe', u, w); for (const e of [-1, 1]) open.seats.push([...far.at(u + e * 0.62, w), Math.atan2(-e * s.ux, e * s.uz)]); };
  const bar = (...line) => open.bars.push(...line.slice(1).map((p, i) => [...far.at(...line[i]), ...far.at(...p)]));
  const flat = (len, wid, u, w, y, colour) => { far.sides(u, w, len, wid, y, y + 0.55, colour, M.FLAT); far.box(u, w, len + 0.14, wid + 0.14, y + 0.55, y + 0.63, colour.map(v => v * 0.86), M.FLAT); mesh.tint = [176, 172, 162]; mesh.cap(far.around(u, w, len, wid), y + 0.02, M.FLAT, info); mesh.tint = null; };
  /// A picture hung at (u, w), its foot `y` up, `wide` by `high`, looking as `set` does; `whole`: all of it, else as much as keeps its shape.
  const hang = (name, u, w, y, wide, high, { deep = 0.03, quarter = 0, whole = true } = {}) => {
    const [x, z] = far.at(u, w); let ux = s.ux, uz = s.uz; for (let k = 0; k < quarter; k++) [ux, uz] = [-uz, ux];
    const crop = whole ? 1 : Math.min(1, wide / (high * 4)); hung.list.push(x, b.base + y, z, Math.atan2(-uz, ux), wide, high, deep, hung.id(name), crop < 1 ? Math.max(1, Math.round(crop * 999)) + 1000 * Math.floor(rnd() * 1000) : 0);
  };
  /// The shop's sign across its front, its foot at `y`, `wide` in all: the same twice or three times on a long one. Answers its height.
  const sign = (y, wide, w, tall = 1) => {
    const n = Math.max(1, Math.ceil(wide / 9.2)), one = wide / n, high = Math.min(1, Math.max(0.42, one / 7.8)) * tall;
    far.box(0, w + 0.06, wide, 0.12, y, y + high, board, M.FLAT); for (let i = 0; i < n; i++) hang('f:' + s.word, (i + 0.5) * one - wide / 2, w + 0.121, y, one - 0.02, high, { deep: 0.02 });
    return high;
  };
  /// Its small sign, out over the pavement, and the list by its door.
  const blade = (e, y = 2.62) => { const name = HANGS[s.word] || HANGS[s.kind]; if (!name || s.room < 0.9) return; const u = e * (L / 2 - 0.32); hang('r:' + name, u, face + 0.46, y, 0.62, 0.62, { deep: 0.07, quarter: 1 }); near.box(u - 0.035, face + 0.4, 0.03, 0.8, y + 0.64, y + 0.67, SHOP.dark, M.FLAT); };
  const posted = (u, w = face + 0.02, y = F0 + 0.95, size = 0.5) => hang('s:' + (LISTED[s.word] || LISTED[s.kind] || 'menu_warung'), u, w, y, size, size * 1.5, { deep: 0.02 });
  /// Shelves along the back from u0 to u1, full of what `kinds` says.
  const shelves = (u0, u1, w, kinds) => {
    const n = Math.max(1, Math.round(u1 - u0)), one = (u1 - u0) / n, bays = Math.max(1, Math.round((u1 - u0) / 1.8)), wide = (u1 - u0) / bays; if (u1 - u0 < 0.5) return;
    for (let i = 0; i < n; i++) set('rak_kosong', u0 + (i + 0.5) * one, w, F0, { sx: one });
    for (let i = 0; i < bays; i++) for (const y of [0.12, 0.62, 1.12, 1.62]) hang('p:' + of(kinds), u0 + (i + 0.5) * wide, w + 0.02, F0 + y + 0.002, wide - 0.04, 0.45, { deep: 0.27, whole: false });
  };
  const cooler = (u, w) => { set('kulkas', u, w); for (const y of [0.17, 0.56, 0.96, 1.36]) hang('p:' + (rnd() < 0.8 ? 'minuman' : 'kaleng'), u, w + 0.2, F0 + y, 0.61, 0.36, { deep: 0.26, whole: false }); };
  /// Something one may do there, standing at (u, w) and looking to the back, or to [along u, along w]; `on`: the middle of what it is done with.
  const play = (what, u, w, [a, c] = [0, -1], on = [u, w]) => open.plays.push([what, ...far.at(u, w), Math.atan2(s.ux * a - s.uz * c, -(s.uz * a + s.ux * c)), ...far.at(...on)]);
  /// Two leaves that turn (doors.js), `half` metres each, at `u` along the front.
  const door = (kind, u, half, w = face - 0.07) => open.doors.push([kind, ...far.at(u, w), half, b.base + F0]);
  /// A front closed but for a door `gap` wide at `du`: its two sides, `high` tall, which one does not walk through.
  const closed = (gap, high, skin, du = 0) => { for (const [a, c] of [[-L / 2, du - gap / 2], [du + gap / 2, L / 2]]) if (c - a > 0.1) { far.box((a + c) / 2, face - 0.07, c - a, 0.14, 0, high, skin, M.FLAT); bar([a, face - 0.07], [c, face - 0.07]); } far.box(du, face - 0.07, gap, 0.14, 2.35, high, skin, M.FLAT); };
  const tank = () => { const [x, z] = far.at(L * 0.24, -W * 0.22); painted(mesh, rnd() < 0.5 ? [222, 128, 44] : [58, 110, 178], () => mesh.lathe(x, z, [[0.5, top], [0.5, top + 1.05], [0.05, top + 1.3]], 8, M.LEAD, PLAIN)); };
  /// A window of a newer house on the front (side 0) or a side (1, -1), `v` along it: a frame and dark glass from afar, their thickness from near.
  const pane = (side, v, wide, y0, y1, pale) => {
    const colour = pale ? SHOP.white : [104, 72, 48], off = side ? L / 2 : face;
    const quad = (more, w, c, mat) => far.face([[-1, y0 - more], [1, y0 - more], [1, y1 + more], [-1, y1 + more]].map(([k, y]) => { const q = v + k * (wide / 2 + more); return side ? [side * (off + w), y, q] : [q, y, off + w]; }), side ? [side, 0, 0] : [0, 0, 1], c, mat);
    quad(0.05, 0.012, colour, M.FLAT); quad(0, 0.024, SHOP.glass, M.STEEL);
    set(pale ? 'kusen' : 'kusen_kayu', side ? side * off : v, side ? v : off, y0, { sx: wide, sy: y1 - y0, quarter: side ? (side > 0 ? 3 : 1) : 0 });
  };
  /// What a plastered house has all round: a darker foot, a line at each floor, and on its bare sides a window or two upstairs.
  const dress = (from = 0, foot = wall.map(v => v * 0.72)) => {
    if (!from) far.sides(0, 0, L + 0.03, W + 0.03, 0, 0.62, foot, M.FLAT);
    for (let f = 1; f < s.storeys; f++) far.box(0, 0, L + 0.1, W + 0.1, G + (f - 1) * STOREY - 0.09, G + (f - 1) * STOREY + 0.05, wall.map(v => v * 0.86), M.FLAT);
    if (W < 5) return;
    for (const e of [-1, 1]) for (let f = 1; f < s.storeys; f++) for (const v of W > 8 ? [-W * 0.24, W * 0.2] : [-W * 0.08]) if (rnd() < 0.62) pane(e, v, 0.9, G + (f - 1) * STOREY + 1, G + (f - 1) * STOREY + 2.2, rnd() < 0.6);
  };
  // the ground before it, laid down to the pavement
  { const deep = s.room, stone = of(SHOP.paving); const a = s.apron, reach = s.reach || L / 2 + 0.2, top = (u, w) => { if (!a) return KERB_HIGH; const p = u / reach * 0.5 + 0.5, q = (w - face + 0.05) / (deep + 0.1); return (a[0] * (1 - p) + a[1] * p) * (1 - q) + (a[2] * (1 - p) + a[3] * p) * q - b.base; };
    const e = L / 2 + 0.15, w1 = face + deep + 0.07, n = a && Math.abs(a[0] - a[1] - a[2] + a[3]) > 0.06 ? Math.ceil(L / 2) : 1, dark = stone.map(v => v * 0.8); far.face([[-e, top(-e, w1) - 0.5, w1], [e, top(e, w1) - 0.5, w1], [e, top(e, w1), w1], [-e, top(-e, w1), w1]], [0, 0, 1], dark, M.FLAT);
    for (let i = 0; i < n; i++) { const u0 = -e + 2 * e * i / n, u1 = -e + 2 * e * (i + 1) / n; far.face([[u0, top(u0, w1), w1], [u1, top(u1, w1), w1], [u1, top(u1, face - 0.02), face - 0.02], [u0, top(u0, face - 0.02), face - 0.02]], [0, 1, 0], stone, M.FLAT); }
    for (const k of [-1, 1]) { const q = [[k * e, top(k * e, w1), w1], [k * e, top(k * e, face), face], [k * e, Math.min(top(k * e, face), top(k * e, w1)) - 0.6, face], [k * e, top(k * e, w1) - 0.5, w1]]; far.face(k > 0 ? q.reverse() : q, [k, 0, 0], dark, M.FLAT); }
    for (let u = -L / 2 + 1.4; u < L / 2 - 0.6; u += 1.4) near.face([[u - 0.012, top(u, face) + 0.006, face], [u + 0.012, top(u, face) + 0.006, face], [u + 0.012, top(u, face + deep) + 0.006, face + deep], [u - 0.012, top(u, face + deep) + 0.006, face + deep]], [0, 1, 0], stone.map(v => v * 0.6), M.FLAT); }

  if (s.kind === 'works') {                                       // a house being built: posts, slabs, bricks half way up
    const n = Math.max(1, Math.round((L - 0.3) / 3.4)), m = Math.max(1, Math.round((W - 0.3) / 3.6)), grey = SHOP.concrete;
    for (let f = 0; f < s.storeys; f++) {
      const y = f ? G + (f - 1) * STOREY : 0, up = G + f * STOREY;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) if (i === 0 || i === n || j === 0 || j === m) far.sides(-L / 2 + 0.15 + i * (L - 0.3) / n, -W / 2 + 0.15 + j * (W - 0.3) / m, 0.3, 0.3, y, up - 0.16, grey, M.FLAT);
      far.box(0, 0, L, W, up - 0.16, up, grey, M.FLAT);
      far.face([[-L / 2, up - 0.16, -W / 2], [L / 2, up - 0.16, -W / 2], [L / 2, up - 0.16, W / 2], [-L / 2, up - 0.16, W / 2]], [0, -1, 0], [128, 124, 118], M.FLAT);
      const brick = f ? 1.1 : 2.4;
      far.box(0, -W / 2 + 0.15, L - 0.3, 0.14, y, y + (f ? 1.6 : G - 0.16), [172, 98, 70], M.STONE); for (const e of [-1, 1]) far.box(e * (L / 2 - 0.15), -W * 0.12, 0.14, W * 0.72, y, y + brick, [172, 98, 70], M.STONE);
      for (let i = 0; i < n * 2; i++) { const u = -L / 2 + (i + 0.5) * L / (n * 2), lean = (rnd() - 0.5) * 0.3; near.face([[u - 0.04, y, W / 2 - 0.5], [u + 0.04, y, W / 2 - 0.5], [u + 0.04 + lean, up - 0.16, W / 2 - 0.5], [u - 0.04 + lean, up - 0.16, W / 2 - 0.5]], [0, 0, 1], SHOP.bamboo, M.FLAT); }
    }
    for (let i = 0; i <= n; i++) for (const j of [-1, 1]) for (const [a, c] of [[0.08, 0.08], [-0.08, 0.08], [0.08, -0.08], [-0.08, -0.08]]) near.sides(-L / 2 + 0.15 + i * (L - 0.3) / n + a, j * (W / 2 - 0.15) + c, 0.02, 0.02, top, top + 0.75, [112, 78, 58], M.FLAT);       // the irons of the floor to come
    for (let i = 0; i * 1.02 < L - 0.5; i++) if (rnd() < 0.86) slats(far, -L / 2 + 0.6 + i * 1.02, face + 0.1, 1, 0.05, 1.9, i % 3 ? [138, 146, 150] : [92, 122, 134], 0.11, true);     // sheets along the street
    for (const e of [-1, 1]) far.sides(e * (L / 2 + 0.04), face + 0.1, 0.07, 0.07, 0, 2.1, SHOP.bamboo, M.FLAT);
    return;
  }

  if (s.kind === 'warung') {                                      // one storey under tiles, open in front
    const back = room(Math.min(2.8, W * 0.5), 2.95, [170, 112, 84]);
    far.sides(0, 0, L, W, 2.95, 3.1, wall, M.FLAT);
    roof(L, W, 0, 0, 3.1, 0.62, 0.75, M.TILE, of(ISLE.roofs));
    for (const e of [-1, 1]) near.sides(e * (L / 2 - 0.3), face - 0.1, 0.12, 0.12, F0, 2.95, SHOP.teak, M.WOOD);
    const eats = L > 7 ? 2 : 1; shelves(-L / 2 + 0.3, L / 2 - 1.85, back + 0.02, SHELVED.warung); set('kompor', L / 2 - 1.05, back + 0.36);
    set('saji', -L / 2 + 0.75, face - 0.6); hang('c:harga', -L / 2 + 0.75, face - 0.32, F0 + 0.34, 0.72, 0.4, { deep: 0.01 }); if (L > 5) { set('saji', -L / 2 + 1.78, face - 0.6); hang('c:kapur', -L / 2 + 1.78, face - 0.32, F0 + 0.34, 0.72, 0.4, { deep: 0.01 }); }
    if (eats > 1) long(L / 2 - 1.5, face - 1.05); else table(L / 2 - 1.15, face - 1); keeper(L > 5 ? -L / 2 + 1.26 : -L / 2 + 0.75, face - 1.3);
    const wide = Math.min(L * 0.96, 8.4), up = 2.5; for (const e of [-1, 1]) near.sides(e * (wide / 2 - 0.06), face + 0.86, 0.06, 0.06, 0.1, up + 0.9, SHOP.bamboo, M.FLAT); sign(up, wide, face + 0.8, 0.92);
    posted(L / 2 - 0.42, face - 0.02, F0 + 1.05, 0.46); blade(-1, 1.9); if (s.room > 1.4 && rnd() < 0.5) cooler(L / 2 - 0.42, face + 0.05);
    return open;
  }

  if (s.kind === 'cafe') {                                        // posts and a deck, a bar at the back, a thatched terrace above on some
    const deep = Math.min(4.6, W * 0.52), pale = rnd() < 0.7 ? SHOP.walls[Math.floor(rnd() * 3)] : wall, back = room(deep, G, [158, 122, 86], pale), up = s.storeys > 1;
    const posts = Math.max(1, Math.round(L / 3.2)); for (let i = 0; i <= posts; i++) far.sides(-L / 2 + 0.16 + i * (L - 0.32) / posts, face - 0.14, 0.2, 0.2, F0, G, SHOP.teak, M.WOOD);
    if (up) {
      const terrace = rnd() < 0.6 ? Math.min(3.4, W * 0.4) : 0, wide = W - terrace;
      far.sides(0, -terrace / 2, L, wide, G, top, pale, M.WALL, info);
      far.box(0, face + 0.02, L, 0.16, G - 0.28, G, pale, M.FLAT);
      if (terrace) {
        far.face([[-L / 2, G + 0.02, face - terrace], [L / 2, G + 0.02, face - terrace], [L / 2, G + 0.02, face], [-L / 2, G + 0.02, face]], [0, 1, 0], [158, 122, 86], M.WOOD);
        for (const e of [-1, 0, 1]) far.sides(e * (L / 2 - 0.2), face - 0.2, 0.14, 0.14, G, top - 0.35, SHOP.teak, M.WOOD);
        const bays = Math.max(1, Math.round((L - 0.4) / 1.2)); for (let i = 0; i < bays; i++) set('pagar', -L / 2 + 0.2 + (i + 0.5) * (L - 0.4) / bays, face - 0.2, G, { sx: (L - 0.4) / bays });
        for (let u = -L / 2 + 1.4; u < L / 2 - 1.1; u += 2.5) set('meja_kafe', u, face - terrace * 0.55, G + 0.02);
        const t = roof(L, W, 0, 0, top - 0.3, 0.72, 0.8, M.THATCH, null); props.put('finial', s.x, b.base + t - 0.12, s.z, s.ux, s.uz);
      } else { flat(L, W, 0, 0, top, pale); for (const e of [-0.27, 0.27]) pane(0, e * L, Math.min(1.9, L * 0.3), G + 0.75, top - 0.6, false); tank(); }
    } else if (rnd() < 0.5) { roof(L, W, 0, 0, G, 0.8, 0.9, M.THATCH, null); far.sides(0, 0, L, W, G - 0.2, G + 0.05, SHOP.teak, M.WOOD); } else flat(L, W, 0, 0, G, pale);
    // the bar, bottles behind it, lamps of woven cane over the tables
    const long = L * 0.46, u0 = -L / 2 + 0.5 + long / 2, n = Math.max(1, Math.round(long));
    far.box(u0, back + 1.15, long, 0.55, F0, F0 + 1.02, SHOP.teak, M.WOOD); far.box(u0, back + 1.15, long + 0.12, 0.68, F0 + 1.02, F0 + 1.08, [214, 208, 196], M.FLAT); near.box(u0 - long * 0.25, back + 1.12, 0.55, 0.4, F0 + 1.08, F0 + 1.46, SHOP.steel, M.STEEL);
    keeper(u0 + long * 0.15, back + 0.56); bar([-L / 2, back + 1.44], [u0 + long / 2 + 0.05, back + 1.44], [u0 + long / 2 + 0.05, back]);
    for (let i = 0; i < n; i++) set('rak_bar', u0 - long / 2 + (i + 0.5) * long / n, back + 0.02, F0, { sx: long / n });
    slats(far, L / 2 - 1.4, back + 0.03, 2, 0.6, 2.8, SHOP.teak, 0.12, true); for (const e of [-1, 0, 1]) hang(e ? 's:' + (e < 0 ? LISTED[s.word] || 'menu_kopi' : of(['yoga', 'musik', 'surf', 'happy'])) : 's:jus', L / 2 - 1.4 + e * 0.6, back + 0.05, F0 + 1.2, 0.5, 0.75, { deep: 0.02 });
    hang('c:kapur', u0 + long * 0.28, back + 1.43, F0 + 0.3, 0.9, 0.5, { deep: 0.01 }); hang('p:' + (['ROTI', 'KUE', 'SARAPAN'].includes(s.word) ? 'roti' : 'toples'), u0 - long * 0.02, back + 1.02, F0 + 1.085, Math.min(1.1, long * 0.4), 0.26, { deep: 0.26, whole: false }); hang('c:qr', u0 + long * 0.44, back + 1.3, F0 + 1.09, 0.2, 0.12, { deep: 0.01 });
    for (let u = -L / 2 + 1.3; u < L / 2 - 0.95; u += 2.3) { const w = face - deep * 0.32; table(u, w); set('lampu', u, w, G - 0.95); }
    if (s.room > 1.2) for (const e of [-1, 1]) { const [x, z] = far.at(e * (L / 2 - 0.85), face + 0.26); stock.put('bak', x, b.base + KERB_HIGH, z, s.ux, s.uz, 1, 1, rnd() * 0.99); }
    sign(G - (up ? -0.12 : 0.66), Math.min(L * 0.78, 6), up ? face + 0.08 : face - 0.04, 0.86); blade(1); posted(-L / 2 + 0.16, face + 0.02, F0 + 1.1, 0.42);
    return open;
  }

  if (s.kind === 'boutique') {                                    // lime-washed, a door and windows under round arches
    const pale = rnd() < 0.7 ? SHOP.walls[Math.floor(rnd() * 3)] : wall, n = L > 7.4 ? 3 : 2, door = Math.floor(rnd() * n), step = L / n, r = Math.min(step * 0.33, 1.05), N = 12;
    far.sides(0, 0, L, W, 0, top, pale, M.FLAT); flat(L, W, 0, 0, top, pale); dress(0, pale.map(v => v * 0.8));
    for (let i = 0; i < n; i++) {
      const u = -L / 2 + (i + 0.5) * step, foot = i === door ? KERB_HIGH + 0.1 : 0.72, spring = 2.05, arch = (q, w) => [[u - q, foot, w], [u + q, foot, w], ...Array.from({ length: N + 1 }, (_, k) => [u + Math.cos(k / N * Math.PI) * q, spring + Math.sin(k / N * Math.PI) * q, w])];
      far.face(arch(r + 0.14, face + 0.025), [0, 0, 1], pale.map(v => v * 0.88), M.FLAT);
      if (i === door) {
        far.face(arch(r, face + 0.05), [0, 0, 1], SHOP.teak, M.WOOD); near.box(u, face + 0.35, r * 2 + 0.5, 0.7, KERB_HIGH, foot, SHOP.concrete, M.STONE); near.sides(u + r * 0.5, face + 0.1, 0.03, 0.05, 1, 1.35, [206, 176, 104], M.FLAT); near.sides(u, face + 0.06, 0.02, 0.02, foot, spring + r, SHOP.dark, M.FLAT);
      } else {                                                       // a lit window: a wall behind, a dress or two, cloth on a shelf
        far.face(arch(r, face + 0.03), [0, 0, 1], [96, 84, 70], M.FLAT);
        near.box(u, face + 0.15, r * 2 + 0.34, 0.3, foot - 0.1, foot, pale.map(v => v * 0.94), M.FLAT);
        for (const e of r > 0.8 ? [-0.42, 0.42] : [0]) set('gaun', u + e * r, face + 0.16, foot, { sx: 0.8, sy: 0.92 });
      }
    }
    if (s.storeys > 1) for (let i = 0; i < n; i++) pane(0, -L / 2 + (i + 0.5) * step, Math.min(1.3, step * 0.5), G + 0.85, top - 0.55, false); else if (rnd() < 0.5) awning(far, 0, L * 0.9, face, G - 0.02, 1, of(SHOP.cloth));
    { const wide = Math.min(L * 0.94, 6.4); hang('f:' + s.word, 0, face + 0.04, s.storeys > 1 ? G + 0.04 : G - 0.12, wide, wide / 8.4, { deep: 0.012 }); } blade(-1); if (n > 2) posted(-L / 2 + step * ((door + 2) % n + 0.5) + r + 0.42 < L / 2 ? -L / 2 + step * ((door + 2) % n + 0.5) + r + 0.42 : -L / 2 + 0.34, face + 0.03, 1.1, 0.42);
    if (s.room > 1) { const [x, z] = far.at(L / 2 - 0.7, face + 0.45); stock.put('pot', x, b.base + KERB_HIGH, z, s.ux, s.uz, 1, 1, rnd() * 0.99); }
    if (rnd() < 0.5) set('kondensor', L / 2 - 0.8, face, top - 0.72); tank();
    return;
  }

  if (OPEN.has(s.kind)) {
    const up = s.storeys > 1, dark = s.kind === 'club' ? [66, 63, 78, 160] : s.kind === 'karaoke' ? [112, 82, 152, 160] : s.kind === 'biliar' ? [92, 142, 118, 160] : null, shell = SHOP.walls[Math.floor(rnd() * 3)], deep = Math.min({ resto: 6.4, spa: 4.4, karaoke: 4.8, biliar: 5.4, club: 7 }[s.kind], W * 0.78);
    const back = room(deep, G, { resto: [150, 112, 78], spa: [196, 180, 150], karaoke: [104, 70, 106], biliar: [134, 128, 118], club: [58, 56, 68] }[s.kind], dark || shell, shell), side = u => Math.sign(u);
    if (up) { far.sides(0, 0, L, W, G, top, shell, M.FLAT); dress(1); const n = Math.max(1, Math.round(L / 2.8)); for (let i = 0; i < n; i++) pane(0, -L / 2 + (i + 0.5) * L / n, Math.min(1.5, L / n * 0.6), G + 1.25, top - 0.5, true); if (rnd() < 0.7) set('kondensor', L / 2 - 0.7, face, G + 0.3); }
    if (s.kind === 'resto' && !up && rnd() < 0.6) { roof(L, W, 0, 0, G, 0.8, 0.9, M.THATCH, null); far.sides(0, 0, L, W, G - 0.2, G + 0.05, SHOP.teak, M.WOOD); } else { flat(L, W, 0, 0, top, shell); tank(); }
    open.lamps = [[...far.at(0, back + deep * (s.kind === 'karaoke' || s.kind === 'club' ? 0.9 : 0.5)), 2.6]];         // where there is a screen to look at, by the door
    if (s.kind === 'resto') {                                     // tables in rows down to the street, the kitchen in sight at the back
      const posts = Math.max(1, Math.round(L / 3.4)); for (let i = 0; i <= posts; i++) far.sides(-L / 2 + 0.16 + i * (L - 0.32) / posts, face - 0.14, 0.18, 0.18, F0, G, SHOP.teak, M.WOOD);
      const counter = L * 0.42, c0 = -L / 2 + 0.4 + counter / 2; far.box(c0, back + 1.35, counter, 0.5, F0, F0 + 1.0, SHOP.teak, M.WOOD); far.box(c0, back + 1.35, counter + 0.1, 0.62, F0 + 1.0, F0 + 1.05, [206, 198, 184], M.FLAT); bar([-L / 2, back + 1.62], [c0 + counter / 2 + 0.05, back + 1.62], [c0 + counter / 2 + 0.05, back]);
      set('kompor', c0 - counter * 0.2, back + 0.36); shelves(c0 + 0.45, c0 + counter / 2, back + 0.02, SHELVED.bar); keeper(c0 + counter * 0.18, back + 0.8); hang('s:' + (LISTED[s.word] || LISTED.resto), c0 + counter / 2 + 0.75, back + 0.03, F0 + 1.1, 0.7, 1.05, { deep: 0.03 }); hang('c:kapur', c0, back + 1.61, F0 + 0.28, 1.1, 0.55, { deep: 0.01 }); if (L > 6.6) cooler(L / 2 - 0.6, back + 0.02);
      const rows = Math.max(1, Math.floor((deep - 2.1) / 2)), many = Math.max(1, Math.floor((L - 0.6) / 2.5)); for (let r = 0; r < rows; r++) for (let i = 0; i < many; i++) { const u = -L / 2 + 0.3 + (i + 0.5) * (L - 0.6) / many, w = face - 1.15 - r * 2; long(u, w); set('lampu', u, w, G - 0.95); }
      if (s.room > 1.2) for (const e of [-1, 1]) { const [x, z] = far.at(e * (L / 2 - 0.85), face + 0.26); stock.put('bak', x, b.base + KERB_HIGH, z, s.ux, s.uz, 1, 1, rnd() * 0.99); }
      sign(up ? G + 0.06 : G - 0.72, Math.min(L * 0.86, 7.4), up ? face + 0.04 : face - 0.02, 0.92); posted(-L / 2 + 0.16, face + 0.02, F0 + 1.0, 0.5); blade(1);
    } else if (s.kind === 'biliar') {                             // two tables or three under their lamps, open to the street
      const many = Math.max(1, Math.floor((L - 1.6) / 2.75)), step = (L - 1.5) / many; for (let i = 0; i < many; i++) { const u = -L / 2 + 0.2 + (i + 0.5) * step, w = back + deep * 0.5; set('biliar', u, w, F0, { quarter: 1 }); set('bola', u, w, F0, { quarter: 1 }); play('pool', u, Math.min(face - 0.45, w + 1.66), [0, -1], [u, w]); }
      set('kasir', L / 2 - 0.85, back + 1.5); keeper(L / 2 - 0.85, back + 0.85); cooler(L / 2 - 0.5, back + 0.02); shelves(L / 2 - 2.0, L / 2 - 0.95, back + 0.02, SHELVED.bar); hang('c:skor', -L * 0.12, back + 0.03, F0 + 1.35, 1.7, 0.85, { deep: 0.03 });
      for (const e of [-1, 1]) set('kursi_bar', e * (L / 2 - 0.42), face - 0.6); sign(G - 0.16, L * 0.94, face + 0.02); posted(-L / 2 + 0.09, face + 0.02, F0 + 1.0, 0.4); blade(1);
    } else if (s.kind === 'karaoke') {                            // a door in a dark front; a screen with the words, two sofas, the desk
      const gap = DOORWAY, wide = Math.min(3, L * 0.42), h = wide * 0.56; closed(gap, G - 0.12, dark); door('dark', 0, gap / 2); far.box(0, back + 0.05, wide + 0.16, 0.08, F0 + 0.86, F0 + 1.02 + h, SHOP.dark, M.FLAT); hang('c:lirik', 0, back + 0.1, F0 + 0.94, wide, h, { deep: 0.03 });
      for (const e of [-1, 1]) { set('sofa', e * (L / 2 - 0.68), back + Math.min(deep * 0.42, 1.9), F0, { quarter: e < 0 ? 3 : 1 }); hang('c:panggung', e * (L / 2 - 0.2), back + deep * 0.42, F0 + 2.3, 2.2, 0.32, { deep: 0.02, quarter: e < 0 ? 3 : 1 }); posted(e * (gap / 2 + 0.5), face + 0.01, F0 + 0.75, 0.62); }
      set('kasir', L / 2 - 1.05, face - 0.75, F0, { quarter: 1 }); keeper(L / 2 - 0.6, face - 0.95); open.keeper[2] = Math.atan2(-s.uz, -s.ux); play('sing', 0, back + 1.75); sign(G - 0.16, L * 0.94, face + 0.02, 1.1); blade(1);
    } else if (s.kind === 'club') {                               // black, one door, a wall of lights behind whoever plays, a bar
      const gap = DOORWAY, wide = Math.min(5.2, L * 0.6); closed(gap, G - 0.1, dark); door('dark', 0, gap / 2); for (const e of [-1, 1]) near.box(e * (gap / 2 + 0.05), face + 0.02, 0.05, 0.05, F0, 2.35, [176, 107, 255], M.FLAT);
      hang('c:panggung', 0, back + 0.04, F0 + 0.95, wide, Math.min(wide * 0.46, G - 1.5), { deep: 0.04 }); set('dj', 0, back + 0.75); const a = -L / 2 + 0.95, w0 = back + deep * 0.62; far.box(a, w0, 0.55, deep * 0.44, F0, F0 + 1.05, [52, 36, 70], M.FLAT); far.box(a, w0, 0.66, deep * 0.46, F0 + 1.05, F0 + 1.1, [176, 107, 255], M.FLAT); bar([a + 0.34, w0 - deep * 0.23], [a + 0.34, w0 + deep * 0.23], [-L / 2, w0 + deep * 0.23]);
      for (const k of [-1, 0, 1]) { set('kursi_bar', a + 0.66, w0 + k * deep * 0.14); } for (const y of [1.3, 1.75]) hang('p:botol', -L / 2 + 0.2, w0, F0 + y, deep * 0.42, 0.36, { deep: 0.16, quarter: 3, whole: false }); keeper(a - 0.42, w0); play('party', L * 0.1, back + deep * 0.6); posted(gap / 2 + 0.6, face + 0.01, F0 + 0.8, 0.62); hang('s:happy', -gap / 2 - 0.6, face + 0.01, F0 + 0.8, 0.62, 0.93, { deep: 0.02 }); sign(G - 0.14, L * 0.9, face + 0.02, 1.1);
    } else {                                                      // a spa: massage tables between curtains, the desk by the door
      const gap = DOORWAY, du = L / 2 - gap / 2 - 0.35, many = Math.max(1, Math.floor((L - 0.6) / 1.75)); closed(gap, G - 0.12, shell, du); door('teak', du, gap / 2); slats(far, (-L / 2 + du - gap / 2) / 2, face + 0.012, du - gap / 2 + L / 2 - 0.5, 0.5, 2.5, SHOP.teak, 0.12, true);
      for (let i = 0; i < many; i++) { const u = -L / 2 + 0.3 + (i + 0.5) * (L - 0.6) / many; set('dipan', u, back + 1.25); if (i) set('tirai', u - (L - 0.6) / many / 2, back + 0.7, F0, { quarter: 1 }); if (i) set('tirai', u - (L - 0.6) / many / 2, back + 1.7, F0, { quarter: 1 }); play('spa', u + 0.62, back + 1.7, [-1, 0], [u, back + 1.25]); }
      set('kasir', du - gap / 2 - 0.75, face - 0.85); keeper(du - gap / 2 - 0.75, face - 1.45); set('pot', -L / 2 + 0.55, face - 0.6); hang('r:lotus', du - gap / 2 - 0.75, face - 0.56, F0 + 0.25, 0.5, 0.5, { deep: 0.02 }); sign(G - 0.16, L * 0.92, face + 0.02, 0.96); posted(du - gap / 2 - 0.42, face + 0.03, F0 + 0.8, 0.56); blade(1);
    }
    return open;
  }

  // a shop-house, or the larger one where one buys everything
  const mart = s.kind === 'minimart', deep = Math.min(mart ? 4 : 3, W * 0.45), shut = !mart && !s.was && rnd() < 0.16, inner = mart ? [228, 228, 222] : wall.map(v => Math.min(255, v * 1.02));
  const back = room(deep, G, mart ? [206, 204, 196] : SHOP.floor, inner);
  if (s.storeys > 1) {
    const old = rnd() < 0.35;
    far.sides(0, 0, L, W, G, top, wall, old ? M.WALL : M.FLAT, info);
    if (!old) {
      const n = Math.max(1, Math.round(L / 3)), step = L / n, sunk = rnd() < 0.4, bays = Math.max(1, Math.round(L / 1.2));
      dress(1);
      for (let f = 1; f < s.storeys; f++) {
        const y = G + (f - 1) * STOREY;
        for (let i = 0; i < n; i++) pane(0, -L / 2 + (i + 0.5) * step, Math.min(step * 0.66, 2.1), y + (sunk ? 0.35 : 0.9), y + 2.5, !sunk);
        far.box(0, face + 0.2, L, 0.55, y - 0.02, y + 0.12, wall.map(v => v * 0.9), M.FLAT);       // the slab over each floor stands out, and shades it
        if (sunk) for (let i = 0; i < bays; i++) set('pagar', -L / 2 + (i + 0.5) * L / bays, face + 0.44, y + 0.12, { sx: L / bays, sy: 0.9 });
      }
    }
    for (let f = 1; f < s.storeys; f++) if (rnd() < 0.75) set('kondensor', (rnd() < 0.5 ? -1 : 1) * (L / 2 - 0.6), face, G + (f - 1) * STOREY + (old ? 0.4 : 0.14));
  }
  flat(L, W, 0, 0, top, wall); tank();
  sign(G - 0.18, L - 0.1, face + (s.storeys > 1 ? 0.48 : 0.02), mart ? 1.08 : 1); if (!shut) blade(rnd() < 0.5 ? -1 : 1);
  if (shut) { slats(far, 0, face - 0.12, L - 0.36, F0, G - 0.18, of([[150, 156, 160], [96, 118, 132], [170, 160, 140]]), 0.1); return null; }
  if (!mart && rnd() < 0.5) awning(far, 0, L - 0.2, face + 0.05, G - 0.22, 1.35, of(SHOP.cloth));
  const row = (name, u0, u1, w, quarter = 0) => { const n = Math.max(1, Math.round(u1 - u0)), one = (u1 - u0) / n; for (let i = 0; i < n; i++) set(name, u0 + (i + 0.5) * one, w, F0, { sx: one, quarter }); };
  if (mart) {                                                     // glass doors in slim frames, tills, aisles
    const n = Math.max(2, Math.round(L / 1.9)); for (let i = 0; i <= n; i++) near.sides(-L / 2 + 0.2 + i * (L - 0.4) / n, face - 0.06, 0.06, 0.08, F0, G - 0.2, SHOP.steel, M.STEEL); near.box(0, face - 0.06, L - 0.3, 0.08, 2.45, 2.53, SHOP.steel, M.STEEL);
    const cabin = s.bank && deep > 3.1 ? 1.78 : 0, cold = Math.min(3, Math.floor(L / 3)); shelves(-L / 2 + 0.35, L / 2 - 0.4 - cold * 0.74, back + 0.02, SHELVED.mart); for (let i = 0; i < cold; i++) cooler(L / 2 - 0.78 - i * 0.74, back + 0.02);
    if (deep > 2.9) shelves(-L / 2 + (cabin ? cabin + 0.35 : 0.6), L / 2 - 2.7, back + 1.5, SHELVED.mart);
    set('kasir', L / 2 - 1.2, face - 1.2); hang('c:kasir', L / 2 - 1.4, face - 1.23, F0 + 1.1, 0.3, 0.2, { deep: 0.01 }); hang('c:rokok', L / 2 - 1.2, face - 0.9, F0 + 0.3, 0.9, 0.45, { deep: 0.01 }); keeper(L / 2 - 1.2, face - 1.85);
    for (const [name, u] of [['buka', 0.12], ['dorong', 0.36], ['parkir', 0.24]]) hang('c:' + name, L * u - (name === 'parkir' ? 0.1 : 0), face + 0.0, F0 + (name === 'parkir' ? 0.7 : 1.3), 0.36, 0.18, { deep: 0.006 });
    if (cabin) {                                                  // a cabin of its own for the cash machine: one walks in from the street
      const u = -L / 2 + 0.1 + cabin / 2, in_ = 1.72, colour = fronts.banks?.[s.bank] || [30, 70, 130], pale = [226, 232, 236, 200], left = -L / 2 + 0.192, up_ = 2.5;
      far.box(-L / 2 + 0.1 + cabin, face - in_ / 2, 0.08, in_, F0, 2.95, pale, M.FLAT); far.box(u, face - in_, cabin, 0.08, F0, 2.95, pale, M.FLAT); far.box(u, face - in_ / 2, cabin, in_, 2.5, 2.56, [240, 242, 244, 200], M.FLAT); far.face([[left, F0, face - in_], [left, F0, face - 0.02], [left, up_, face - 0.02], [left, up_, face - in_]], [1, 0, 0], pale, M.FLAT); far.box(u, face - in_ + 0.055, cabin - 0.1, 0.03, 1.95, 2.3, colour.concat(200), M.FLAT); far.box(u, face - in_ / 2, 1.0, 0.16, 2.47, 2.505, [255, 252, 240, 200], M.FLAT); far.box(u, face + 0.0, cabin + 0.08, 0.12, 2.36, 2.95, colour, M.FLAT);
      for (const e of [-1, 1]) far.box(u + e * (cabin / 2 - 0.02), face + 0.0, 0.1, 0.12, KERB_HIGH, 2.36, colour, M.FLAT); door('glass', u, 0.82, face - 0.02);
      hang('h:' + s.bank, u, face + 0.065, 2.42, cabin, 0.5, { deep: 0.03 }); set('mesin_atm', u, face - in_ + 0.05); hang('c:atm', u - 0.09, face - in_ + 0.352, F0 + 1.27, 0.42, 0.3, { deep: 0.006 }); hang('c:rokok', u + cabin / 2 - 0.05, face - 0.8, F0 + 1.4, 0.3, 0.15, { deep: 0.006, quarter: 1 }); hang('c:peta', u - cabin / 2 + 0.06, face - 0.9, F0 + 1.3, 0.44, 0.3, { deep: 0.006, quarter: 3 });
      bar([-L / 2 + 0.1 + cabin, face + 0.05], [-L / 2 + 0.1 + cabin, face - in_], [-L / 2, face - in_]); play('atm', u, face - in_ + 0.98, [0, -1], [u, face - in_ + 0.05]); open.bank = s.bank; open.lamps = [[...far.at(u, face - in_ / 2), 2.3]];
    }
    return open;
  }
  const u0 = -L / 2 + 0.3, u1 = L / 2 - 0.3, till = (rnd() < 0.5 ? -1 : 1) * L * 0.2;
  keeper(s.word === 'BENGKEL' || s.word === 'SEWA MOTOR' ? L * 0.1 : till, back + (s.word === 'BUNGA' ? 1.5 : 0.92));
  if (s.word === 'LAUNDRY') { for (let u = u0 + 0.4; u < u1 - 0.3; u += 0.7) set('mesin', u, back + 0.36); set('kasir', till, back + 1.6); }
  else if (s.word === 'BENGKEL' || s.word === 'SEWA MOTOR') { set('alat', -L * 0.12, back + 0.02); set('ban', L / 2 - 1.1, back + 0.6); if (L > 6) set('ban', -L / 2 + 1, back + 1.5); }
  else if (s.word === 'BUNGA') { for (let u = u0 + 0.8; u < u1 - 0.6; u += 1.6) set('bunga', u, back + 0.5); }
  else if (s.word === 'SALON') { set('kasir', till, back + 1.6); shelves(u0 + 0.3, u1 - 0.3, back + 0.02, SHELVED.SALON); set('bunga', -till, back + 0.6, F0, { sx: 0.6 }); }
  else {
    if (s.word === 'HELM') row('rak_helm', u0, u1, back + 0.02); else shelves(u0, u1, back + 0.02, SHELVED[s.word] || SHELVED.toko);
    set('etalase', till, back + 1.5); if (L > 5.6) set('etalase', till + (till < 0 ? 1.02 : -1.02), back + 1.5); if (s.word === 'PENJAHIT') set('gaun', -till, face - 0.6); if (s.word === 'FOTOKOPI') set('mesin_foto', -till, back + 0.95);
    hang('c:qr', till + 0.2, back + 1.52, F0 + 1.03, 0.2, 0.12, { deep: 0.01 });
  }
  posted((till < 0 ? 1 : -1) * (L / 2 - 0.09), face + 0.02, F0 + 1.05, 0.34); if (['PULSA', 'APOTEK'].includes(s.word) || rnd() < 0.3) cooler((till < 0 ? 1 : -1) * (L / 2 - 0.62), face - 0.8);
  return open;
}

/// What stands before a shop: a row of scooters, nose to the front, away from the door.
function parkBefore(yards, props) {
  for (const { x, z, ux, uz, hl, hw, shop: s } of yards) {
    const rnd = random(Math.round(Math.abs(x) * 13 + Math.abs(z) * 7));
    if (hw < 1 || s.kind === 'works' || rnd() < 0.24) continue;
    const from = rnd() < 0.5 ? -1 : 1, many = Math.min(6, Math.floor((hl * 2 - 1.8) / 0.74), 2 + Math.floor(rnd() * 5));
    for (let k = 0; k < many; k++) { const u = from * (hl - 0.75 - k * 0.72), w = hw - 1.1 + (rnd() - 0.5) * 0.2; props.on('scooter', x + ux * u - uz * w, z + uz * u + ux * w, ux, uz, 1, 1, rnd()); }
  }
}
