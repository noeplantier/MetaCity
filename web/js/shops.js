// The built-up side of a Balinese town, for the Island Story: which street is a main road, a shopping street or a gang, the
// shops along the ones that have some, and houses that are not all of one height. Loaded by the geometry worker, and used
// only where a town's file has a street plan (data/cities/<town>/city.json, `streets.plan`).
// Streets, houses and their footprints are OpenStreetMap's. The shops that fill the gaps between them are a typical
// layout, not surveyed: a share of the open frontage of the streets the map shows as busy. Their signs say what is sold
// there, in common words; no shop here is a real one.
'use strict';

const SHOP = {
  walls: [[244, 240, 230], [232, 222, 202], [214, 202, 182], [226, 208, 176], [203, 146, 110], [178, 188, 164], [232, 208, 194], [198, 196, 190], [122, 118, 110]],
  signs: [[[38, 60, 52], [238, 232, 214]], [[196, 74, 52], [250, 244, 232]], [[34, 38, 44], [240, 214, 140]], [[240, 236, 224], [44, 44, 46]], [[38, 92, 132], [246, 246, 240]], [[222, 168, 62], [52, 40, 30]], [[122, 78, 44], [246, 236, 212]], [[94, 128, 104], [248, 246, 236]]],
  cloth: [[196, 82, 62], [232, 222, 200], [64, 104, 92], [214, 168, 82], [70, 92, 124], [168, 152, 128]],
  goods: [[196, 74, 58], [222, 178, 74], [74, 116, 156], [92, 140, 98], [236, 232, 220], [150, 96, 132], [214, 126, 66], [58, 62, 70], [176, 200, 208]],
  teak: [126, 84, 52], bamboo: [198, 172, 112], dark: [46, 46, 48], white: [240, 238, 232], concrete: [168, 164, 156], floor: [186, 176, 160], glass: [44, 54, 60], steel: [150, 154, 158],
  leaf: [[74, 116, 58], [98, 138, 66], [58, 98, 62], [120, 150, 78]], bloom: [[206, 74, 122], [236, 156, 74], [244, 236, 226]],
};
/// What is sold, in words anyone uses.
const TRADES_OF = {
  ruko: ['LAUNDRY', 'APOTEK', 'SALON', 'HELM', 'PULSA', 'BENGKEL', 'SEWA MOTOR', 'PENJAHIT', 'FOTOKOPI', 'BUKU', 'BUNGA', 'TOKO KAIN', 'SEPATU', 'KUNCI', 'CAT DAN PAKU', 'SPA'],
  cafe: ['KOPI', 'ROTI', 'SARAPAN', 'JUS BUAH', 'ES KRIM', 'KOPI SUSU', 'KUE', 'DAPUR'],
  boutique: ['BATIK', 'LINEN', 'SURF', 'KERAMIK', 'PERAK', 'ROTAN', 'SANDAL', 'YOGA'],
  warung: ['WARUNG', 'NASI CAMPUR', 'BAKSO', 'SATE', 'NASI GORENG', 'MIE AYAM', 'ES KELAPA'],
  minimart: ['MINIMARKET', 'TOKO'],
};
const STOREY = 3.2, GROUND = 3.6;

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

/// How far a point is from a rectangle { x, z, ux, uz, hl, hw } (along u, across), nought inside it.
const outOf = (x, z, r) => { const dx = x - r.x, dz = z - r.z; return Math.hypot(Math.max(Math.abs(dx * r.ux + dz * r.uz) - r.hl, 0), Math.max(Math.abs(dz * r.ux - dx * r.uz) - r.hw, 0)); };

/// The shops: which houses along the streets that have some keep one, and which stand where the map shows open ground.
/// New ones are added to `buildings`, each house with a shop gets `b.shop`; answers the ground before them, down to the street.
function shopRows({ roads, plan, buildings, water, greens, keep, area }) {
  const rnd = random(4127), yards = [], streets = roads.filter(r => r.plan?.shops && r.points.length > 1);
  const within = (x, z) => !area || x > area.minX - 60 && x < area.maxX + 60 && z > area.minZ - 60 && z < area.maxZ + 60;
  const solid = new Grid(40), lanes = new Grid(40), wet = wetness(water), rows = new Grid(40), holy = [];
  const bounds = (ring, more) => [Math.min(...ring.map(p => p[0])) - more, Math.min(...ring.map(p => p[1])) - more, Math.max(...ring.map(p => p[0])) + more, Math.max(...ring.map(p => p[1])) + more];
  for (const b of buildings) if (b.ring) { solid.add(b.ring, ...bounds(b.ring, 0)); if (b.landmark || b.style === STYLE.religious) holy.push(bounds(b.ring, 7)); }
  for (const r of roads) for (let i = 0; i + 1 < r.points.length; i++) {
    const a = r.points[i], b = r.points[i + 1], half = r.plan ? r.plan.half + r.plan.pavement : [0.8, 1.6, 2.4, 3.5, 4.4, 6, 6.5, 7, 2.75, 2, 2][r.kind];
    lanes.add({ a, b, r, half }, Math.min(a[0], b[0]) - 14, Math.min(a[1], b[1]) - 14, Math.max(a[0], b[0]) + 14, Math.max(a[1], b[1]) + 14);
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
  const shop = (kind, x, z, ux, uz, len, wid, more) => ({ kind, x, z, ux, uz, len, wid, word: word(kind), storeys: kind === 'warung' ? 1 : kind === 'minimart' ? 1 + (rnd() < 0.35 ? 1 : 0) : kind === 'ruko' ? 2 + (rnd() < 0.3 ? 1 : 0) : 1 + (rnd() < 0.6 ? 1 : 0), ...more });

  // the houses that already stand along those streets
  for (const b of buildings) {
    if (!b.box || b.landmark || b.flags & F.PART || b.style !== STYLE.balinese || !within(...b.c)) continue;
    const size = Math.abs(signedArea(b.ring)), { cx, cz, ux, uz, len, wid } = b.box;
    if (size < 38 || size > 620 || size / b.box.size < 0.86 || Math.min(len, wid) < 4.4) continue;
    let best = null;
    for (const [vx, vz, long, deep] of [[ux, uz, len, wid], [-ux, -uz, len, wid], [-uz, ux, wid, len], [uz, -ux, wid, len]]) {
      const x = cx - vz * deep / 2, z = cz + vx * deep / 2;      // the middle of that side; it looks along (-vz, vx)
      for (const s of lanes.at(x, z)) {
        if (!s.r.plan?.shops) continue;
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
    if (keep.some(k => outOf(k[0], k[1], box) < k[2] + 0.5)) return false;
    const ring = rect(x, z, len, wid, ux, uz), [x0, z0, x1, z1] = bounds(ring, 0);
    if (holy.some(h => x0 < h[2] && x1 > h[0] && z0 < h[3] && z1 > h[1])) return false;
    if (rows.at(x, z).some(o => o !== null && overlap(box, o))) return false;
    for (let u = -len / 2 - 0.7; ; u = Math.min(u + 1.4, len / 2 + 0.7)) {
      for (let w = -wid / 2 - 0.9; ; w = Math.min(w + 1.5, wid / 2 + 0.3)) {
        const px = x + ux * u - uz * w, pz = z + uz * u + ux * w;
        if (solid.at(px, pz).some(r => inRing(px, pz, r)) || wet(px, pz)) return false;
        if (lanes.at(px, pz).some(s => segmentDistance(px, pz, s.a, s.b) < s.half + (s.r === host ? 0.2 : 0.7))) return false;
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
        const kind = kindOf(put.len, put.wid, true), own = shop(kind, put.x, put.z, put.ux, put.uz, put.len, put.wid, { room: back, was: false });
        const ring = rect(put.x, put.z, put.len, put.wid, put.ux, put.uz), seed = Math.floor(rnd() * 256);
        const b = { index: index++, style: STYLE.balinese, seed, h: topOf(own), landmark: 0, flags: 0, minH: 0, roof: 0, wallMaterial: 0, roofH: 0, wallColour: null, roofColour: null, rings: [ring], shop: own };
        taken.push(b);
        const box = { x: put.x, z: put.z, ux: put.ux, uz: put.uz, hl: put.len / 2, hw: put.wid / 2 }, reach = put.len + put.wid;
        rows.add(box, put.x - reach, put.z - reach, put.x + reach, put.z + reach);
        const w = put.wid / 2 + back / 2;
        yards.push({ x: put.x - put.uz * w, z: put.z + put.ux * w, ux: put.ux, uz: put.uz, hl: put.len / 2 + 0.2, hw: back / 2 + 0.05, shop: own });
        s += put.len + (kind === 'ruko' && rnd() < 0.75 ? 0.06 : 0.9 + rnd() * 2.2);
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
  const near = new Grid(40);
  for (const y of yards) { const r = y.hl + y.hw + 2; near.add(y, y.x - r, y.z - r, y.x + r, y.z + r); }
  return (x, z, margin) => free(x, z, margin) && !near.at(x, z).some(y => outOf(x, z, y) < 0.35);
}

// ---------------------------------------------------------------------------------- one shop

/// `word` painted in strokes round (u, y), `high` tall, standing off the wall at `w`. Never wider than `most`.
function painted_words(k, letters, word, u, y, w, high, most, ink) {
  const step = 5.6, wide = word.length * step - 1.6, s = Math.min(high / 6, most / wide), half = 0.46 * s, from = u - wide * s / 2, foot = y - 3 * s;
  [...word].forEach((c, i) => (letters[c] || []).forEach(line => {
    for (let n = 0; n + 3 < line.length; n += 2) {
      const ax = from + (i * step + line[n]) * s, ay = foot + line[n + 1] * s, bx = from + (i * step + line[n + 2]) * s, by = foot + line[n + 3] * s, l = Math.hypot(bx - ax, by - ay) || 1, dx = (bx - ax) / l * half, dy = (by - ay) / l * half;
      k.face([[ax - dx + dy, ay - dy - dx, w], [bx + dx + dy, by + dy - dx, w], [bx + dx - dy, by + dy + dx, w], [ax - dx - dy, ay - dy + dx, w]], [0, 0, 1], ink, M.FLAT);
    }
  }));
}
/// The front and the top of a box: all one sees of what stands on a shelf.
function thing_(k, u, w, wide, deep, y, high, colour, mat = M.FLAT) {
  const a = u - wide / 2, b = u + wide / 2, f = w + deep / 2, g = w - deep / 2;
  k.face([[a, y, f], [b, y, f], [b, y + high, f], [a, y + high, f]], [0, 0, 1], colour, mat);
  k.face([[a, y + high, g], [b, y + high, g], [b, y + high, f], [a, y + high, f]], [0, 1, 0], colour, mat);
}
/// A disc looking along w (a drum's door, a fan, a clock).
function disc(k, u, y, w, r, colour, mat = M.FLAT, sides = 10) {
  k.face(Array.from({ length: sides }, (_, i) => [u + Math.cos(i / sides * 6.2832) * r, y + Math.sin(i / sides * 6.2832) * r, w]), [0, 0, 1], colour, mat);
}
/// Broad leaves out of a pot or a box, `size` metres high.
function foliage(k, rnd, u, w, y, size, bloom) {
  const n = 7 + Math.floor(rnd() * 4), turn = rnd() * 6.28, colour = SHOP.leaf[Math.floor(rnd() * SHOP.leaf.length)];
  for (let i = 0; i < n; i++) {
    const a = turn + i * 2.4, out = size * (0.25 + 0.3 * (i % 3)), up = y + size * (1 - 0.2 * (i % 3)), c = Math.cos(a), s = Math.sin(a), wide = size * 0.15;
    const foot = [u, y, w], mid = [u + c * out * 0.6, up, w + s * out * 0.6], tip = [u + c * out * 1.25, up - size * 0.12, w + s * out * 1.25];
    k.face([foot, [mid[0] - s * wide, mid[1], mid[2] + c * wide], tip, [mid[0] + s * wide, mid[1], mid[2] - c * wide]], [c * 0.4, 1, s * 0.4], colour, M.FLAT);
  }
  if (bloom) for (let i = 0; i < 4; i++) { const a = turn + i * 1.7, r = size * 0.3; thing_(k, u + Math.cos(a) * r, w + Math.sin(a) * r, 0.07, 0.07, y + size * (0.7 + 0.1 * i), 0.06, bloom); }
}
const pot = (k, rnd, u, w, y, r, size, colour, bloom) => {
  const [x, z] = k.at(u, w); painted(k.mesh, colour, () => k.mesh.lathe(x, z, [[r * 0.7, y], [r, y + r * 1.5], [r * 0.8, y + r * 1.5], [0.01, y + r * 1.4]], 8, M.FLAT, PLAIN));
  foliage(k, rnd, u, w, y + r * 1.35, size, bloom);
};
/// A chair, looking along +w or, turned, along -w.
function chair(k, u, w, y, way, colour) {
  k.box(u, w, 0.42, 0.42, y + 0.42, y + 0.46, colour, M.FLAT); k.box(u, w - way * 0.2, 0.42, 0.04, y + 0.6, y + 0.86, colour, M.FLAT);
  for (const a of [-0.18, 0.18]) for (const b of [-0.18, 0.18]) k.sides(u + a, w + b, 0.035, 0.035, y, y + (b * way < 0 ? 0.86 : 0.42), colour, M.FLAT);
}
function table_(k, u, w, y, colour) {
  const [x, z] = k.at(u, w); painted(k.mesh, colour, () => k.mesh.lathe(x, z, [[0.2, y], [0.03, y + 0.05], [0.03, y + 0.7], [0.34, y + 0.71], [0.34, y + 0.75], [0.01, y + 0.75]], 9, M.FLAT, PLAIN));
}
/// Shelves against a back wall at `w`, and what is on them.
function shelves(k, rnd, u0, u1, w, floors, high, palette, board = SHOP.teak) {
  for (const y of floors) {
    thing_(k, (u0 + u1) / 2, w + 0.17, u1 - u0, 0.34, y - 0.04, 0.04, board);
    for (let u = u0 + 0.12; u < u1 - 0.15;) {
      const wide = 0.11 + rnd() * 0.24, tall = high * (0.45 + rnd() * 0.55);
      if (rnd() < 0.86) thing_(k, u + wide / 2, w + 0.17, wide, 0.22, y, tall, palette[Math.floor(rnd() * palette.length)]);
      u += wide + 0.02 + rnd() * 0.07;
    }
  }
}
/// A window of a newer house: dark glass in a slim frame, a sill under it. The glass is seen from afar, the rest from near.
function pane(far, near, u, w, wide, y0, y1, frame) {
  far.face([[u - wide / 2, y0, w + 0.02], [u + wide / 2, y0, w + 0.02], [u + wide / 2, y1, w + 0.02], [u - wide / 2, y1, w + 0.02]], [0, 0, 1], SHOP.glass, M.STEEL);
  for (const [a, b, c, d] of [[-wide / 2 - 0.05, -wide / 2 + 0.02, y0, y1], [wide / 2 - 0.02, wide / 2 + 0.05, y0, y1], [-0.02, 0.02, y0, y1], [-wide / 2 - 0.05, wide / 2 + 0.05, y1 - 0.02, y1 + 0.05]]) near.box(u + (a + b) / 2, w + 0.03, b - a, 0.08, c, d, frame, M.FLAT);
  near.box(u, w + 0.08, wide + 0.24, 0.2, y0 - 0.08, y0, SHOP.concrete, M.FLAT);
}
/// The outdoor half of a cooler, on its bracket.
function cooler(near, u, y, w) {
  near.box(u, w + 0.2, 0.78, 0.28, y, y + 0.54, SHOP.white, M.FLAT); disc(near, u - 0.12, y + 0.27, w + 0.345, 0.2, SHOP.dark); disc(near, u - 0.12, y + 0.27, w + 0.35, 0.06, SHOP.steel);
}
/// Corrugated or slatted sheets: planks of the wood material, narrow, across or upright.
function slats(k, u, w, wide, y0, y1, colour, step, upright = false) {
  painted(k.mesh, colour, () => { const pts = [[u - wide / 2, y0], [u + wide / 2, y0], [u + wide / 2, y1], [u - wide / 2, y1]].map(([a, y]) => { const [x, z] = k.at(a, w); return [x, y, z]; }), [ox, oz] = k.at(0, 1), [cx, cz] = k.at(0, 0);
    const f = 0.4 / step, uv = upright ? [[0, 0], [wide * f, 0], [wide * f, 1], [0, 1]] : [[0, 0], [0, 1], [(y1 - y0) * f, 1], [(y1 - y0) * f, 0]];
    k.mesh.face(pts, M.WOOD, PLAIN, [ox - cx, 0, oz - cz], uv); });
}
/// A cloth over the front, sloping down to the street.
function awning(k, u, wide, w, y, out, colour) {
  const a = u - wide / 2, b = u + wide / 2, d = y - 0.42;
  k.face([[a, y, w], [b, y, w], [b, d, w + out], [a, d, w + out]], [0, 1, 0.4], colour, M.FLAT);
  k.face([[a, d - 0.2, w + out], [b, d - 0.2, w + out], [b, d, w + out], [a, d, w + out]], [0, 0, 1], colour, M.FLAT);
  for (const s of [a, b]) k.face([[s, y, w], [s, d, w + out], [s, y - 0.2, w]], [s - u, 0, 0], colour, M.FLAT);
}

/// A shop, a café, a warung or a house being built, on the footprint of `b`. `far` is seen from anywhere, `near` from close by.
function shopHouse(mesh, fine, props, b, letters) {
  const s = b.shop, rnd = random(b.seed * 197 + Math.round(Math.abs(s.x) * 3 + Math.abs(s.z) * 5)), of = list => list[Math.floor(rnd() * list.length)];
  mesh.base = fine.base = b.base; mesh.tint = fine.tint = null;
  const far = local(mesh, s.x, s.z, s.ux, s.uz), near = local(fine, s.x, s.z, s.ux, s.uz), info = { seed: b.seed, style: b.style, flags: 0 };
  const { len: L, wid: W } = s, face = W / 2, G = GROUND, top = G + (s.storeys - 1) * STOREY, wall = of(SHOP.walls), [board, ink] = s.kind === 'minimart' ? [[46, 120, 92], [246, 246, 238]] : of(SHOP.signs), F0 = 0.15;
  const roof = (len, wid, u, w, y, pitch, over, mat, colour) => { const [cx, cz] = far.at(u, w); mesh.tint = colour; const t = hipRoof(mesh, { cx, cz, ux: s.ux, uz: s.uz, len, wid }, y, pitch, 5, over, mat, PLAIN); mesh.tint = null; return t; };
  /// The ground floor open to the street: a room `deep` metres deep under what stands above it.
  const room = (deep, high, floor = SHOP.floor, inner = wall) => {
    const back = face - deep, dim = inner.map(v => v * 0.82);
    far.sides(0, -deep / 2, L, W - deep, 0, high, inner, M.FLAT);
    for (const e of [-1, 1]) far.box(e * (L / 2 - 0.09), face - deep / 2, 0.18, deep, 0, high, wall, M.FLAT);
    far.face([[-L / 2, F0, back], [L / 2, F0, back], [L / 2, F0, face], [-L / 2, F0, face]], [0, 1, 0], floor, M.STONE);
    far.face([[-L / 2, 0, face], [L / 2, 0, face], [L / 2, F0, face], [-L / 2, F0, face]], [0, 0, 1], SHOP.concrete, M.FLAT);
    far.face([[-L / 2, high, back], [L / 2, high, back], [L / 2, high, face], [-L / 2, high, face]], [0, -1, 0], dim, M.FLAT);
    return back;
  };
  const flat = (len, wid, u, w, y, colour) => { far.sides(u, w, len, wid, y, y + 0.55, colour, M.FLAT); mesh.tint = [176, 172, 162]; mesh.cap(far.around(u, w, len, wid), y + 0.02, M.FLAT, info); mesh.tint = null; };
  const sign = (y, high, wide, w, words = s.word) => { far.box(0, w + 0.06, wide, 0.12, y, y + high, board, M.FLAT); painted_words(near, letters, words, 0, y + high / 2, w + 0.135, high * 0.56, wide - 0.5, ink); };
  const tank = () => { const [x, z] = far.at(L * 0.24, -W * 0.22); painted(mesh, rnd() < 0.5 ? [222, 128, 44] : [58, 110, 178], () => mesh.lathe(x, z, [[0.5, top], [0.5, top + 1.05], [0.05, top + 1.3]], 8, M.LEAD, PLAIN)); };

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
    for (let i = 0; i * 1.02 < L - 0.5; i++) if (rnd() < 0.86) slats(near, -L / 2 + 0.6 + i * 1.02, face + 0.1, 1, 0.05, 1.9, i % 3 ? [138, 146, 150] : [92, 122, 134], 0.11, true);     // sheets along the street
    for (const e of [-1, 1]) far.sides(e * (L / 2 + 0.04), face + 0.1, 0.07, 0.07, 0, 2.1, SHOP.bamboo, M.FLAT);
    return;
  }

  if (s.kind === 'warung') {                                      // one storey under tiles, open in front
    const back = room(Math.min(2.8, W * 0.5), 2.9, [170, 112, 84]);
    far.sides(0, 0, L, W, 2.9, 3.05, wall, M.FLAT);
    roof(L, W, 0, 0, 3.05, 0.62, 0.75, M.TILE, of(ISLE.roofs));
    for (const e of [-1, 1]) near.sides(e * (L / 2 - 0.3), face - 0.1, 0.12, 0.12, F0, 2.9, SHOP.teak, M.WOOD);
    shelves(near, rnd, -L / 2 + 0.4, L / 2 - 0.4, back, [1.35, 1.85], 0.32, SHOP.goods);
    const wide = L * 0.52, u = -L / 2 + 0.35 + wide / 2;           // the counter, its glass case and what was cooked this morning
    near.box(u, face - 0.75, wide, 0.55, F0, 1, SHOP.teak, M.WOOD);
    for (let i = 0; i * 0.36 < wide - 0.3; i++) { const [x, z] = near.at(u - wide / 2 + 0.24 + i * 0.36, face - 0.75); painted(fine, SHOP.white, () => fine.lathe(x, z, [[0.09, 1], [0.15, 1.05], [0.01, 1.03]], 8, M.FLAT, PLAIN)); thing_(near, u - wide / 2 + 0.24 + i * 0.36, face - 0.75, 0.17, 0.17, 1.04, 0.05, of([[150, 82, 44], [206, 150, 62], [92, 122, 58], [178, 62, 44]])); }
    for (const e of [-1, 1]) for (const d of [-0.25, 0.25]) near.sides(u + e * (wide / 2 - 0.03), face - 0.75 + d, 0.03, 0.03, 1, 1.55, SHOP.dark, M.FLAT); near.box(u, face - 0.75, wide, 0.54, 1.55, 1.58, SHOP.dark, M.FLAT);
    table_(near, L / 2 - 0.95, face - 0.9, F0, SHOP.teak); chair(near, L / 2 - 0.95, face - 1.5, F0, 1, [190, 62, 52]);
    awning(far, 0, L * 0.94, face, 2.86, 1.25, of(SHOP.cloth));
    far.box(0, face + 0.5, Math.min(L * 0.7, 3.4), 0.06, 2.95, 3.5, board, M.FLAT); painted_words(near, letters, s.word, 0, 3.22, face + 0.54, 0.32, Math.min(L * 0.7, 3.4) - 0.3, ink);
    for (const e of [-1, 1]) near.sides(e * Math.min(L * 0.3, 1.5), face + 0.5, 0.05, 0.05, 2.45, 2.95, SHOP.teak, M.FLAT);
    return;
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
        near.box(0, face - 0.2, L - 0.3, 0.07, G + 0.95, G + 1.02, SHOP.teak, M.WOOD); for (let u = -L / 2 + 0.45; u < L / 2 - 0.3; u += 0.34) near.sides(u, face - 0.2, 0.03, 0.03, G, G + 0.95, SHOP.dark, M.FLAT);
        for (let u = -L / 2 + 1.3; u < L / 2 - 1; u += 2.5) { table_(near, u, face - terrace * 0.55, G, SHOP.teak); chair(near, u + 0.62, face - terrace * 0.55, G, 1, SHOP.bamboo); }
        const t = roof(L, W, 0, 0, top - 0.3, 0.72, 0.8, M.THATCH, null); props.put('finial', s.x, b.base + t - 0.12, s.z, s.ux, s.uz);
      } else { flat(L, W, 0, 0, top, pale); for (const e of [-0.27, 0.27]) pane(far, near, e * L, face, Math.min(1.9, L * 0.3), G + 0.75, top - 0.6, SHOP.teak); tank(); }
    } else if (rnd() < 0.5) { roof(L, W, 0, 0, G, 0.8, 0.9, M.THATCH, null); far.sides(0, 0, L, W, G - 0.2, G + 0.05, SHOP.teak, M.WOOD); } else flat(L, W, 0, 0, G, pale);
    // the bar, bottles behind it, lamps of woven cane over the tables
    const bar = L * 0.46, u0 = -L / 2 + 0.5 + bar / 2;
    near.box(u0, back + 1.15, bar, 0.55, F0, 1.18, SHOP.teak, M.WOOD); near.box(u0, back + 1.15, bar + 0.12, 0.68, 1.18, 1.24, [214, 208, 196], M.FLAT); near.box(u0 - bar * 0.25, back + 1.12, 0.55, 0.4, 1.24, 1.62, SHOP.steel, M.STEEL);
    shelves(near, rnd, u0 - bar / 2, u0 + bar / 2, back, [1.5, 1.95, 2.4], 0.3, [[92, 122, 86], [206, 188, 150], [150, 92, 54], [226, 222, 210], [70, 86, 92]]);
    slats(near, L / 2 - 1.4, back + 0.03, 2, 0.6, 2.8, SHOP.teak, 0.12, true);
    for (let u = -L / 2 + 1.25; u < L / 2 - 0.9; u += 2.1) {
      const w = face - deep * 0.32, seat = rnd() < 0.5 ? SHOP.bamboo : SHOP.teak; table_(near, u, w, F0, SHOP.teak); chair(near, u - 0.62, w, F0, 1, seat); if (rnd() < 0.7) chair(near, u + 0.62, w + 0.05, F0, -1, seat);
      const [x, z] = near.at(u, w); painted(fine, SHOP.bamboo, () => fine.lathe(x, z, [[0.1, 2.36], [0.24, 2.48], [0.2, 2.66], [0.03, 2.74], [0.012, G]], 8, M.FLAT, PLAIN));
    }
    for (const e of [-1, 1]) { near.box(e * (L / 2 - 0.85), face + 0.2, 1.3, 0.34, 0, 0.5, pale.map(v => v * 0.86), M.FLAT); for (const d of [-0.42, 0, 0.42]) foliage(near, rnd, e * (L / 2 - 0.85) + d, face + 0.2, 0.46, 0.5 + rnd() * 0.45, rnd() < 0.25 ? of(SHOP.bloom) : null); }
    sign(G - (up ? -0.12 : 0.62), 0.5, Math.min(L * 0.5, 3.6), up ? face + 0.08 : face - 0.04);
    return;
  }

  if (s.kind === 'boutique') {                                    // lime-washed, a door and windows under round arches
    const pale = SHOP.walls[Math.floor(rnd() * 3)], n = L > 7.4 ? 3 : 2, door = Math.floor(rnd() * n), step = L / n, r = Math.min(step * 0.33, 1.05);
    far.sides(0, 0, L, W, 0, top, pale, M.FLAT); flat(L, W, 0, 0, top, pale);
    for (let i = 0; i < n; i++) {
      const u = -L / 2 + (i + 0.5) * step, foot = i === door ? 0.12 : 0.7, spring = 2.05, arch = (q, w) => [[u - q, foot, w], [u + q, foot, w], ...Array.from({ length: 9 }, (_, k) => [u + Math.cos(k / 8 * Math.PI) * q, spring + Math.sin(k / 8 * Math.PI) * q, w])];
      far.face(arch(r + 0.14, face + 0.02), [0, 0, 1], pale.map(v => v * 0.9), M.FLAT); far.face(arch(r, face + 0.05), [0, 0, 1], i === door ? SHOP.teak : [54, 50, 46], i === door ? M.WOOD : M.STEEL);
      if (i === door) { near.box(u, face + 0.35, r * 2 + 0.5, 0.7, 0, 0.13, SHOP.concrete, M.STONE); near.sides(u + r * 0.5, face + 0.1, 0.03, 0.05, 1, 1.35, [206, 176, 104], M.FLAT); }
      else {                                                       // cloth on two hangers, jars on a ledge
        near.box(u, face + 0.12, r * 2 + 0.24, 0.26, foot - 0.1, foot, pale.map(v => v * 0.94), M.FLAT);
        for (const e of [-0.4, 0.4]) { const c = of(SHOP.cloth), y = 1.95, q = r * 0.3; near.face([[u + e * r - q * 0.6, y, face + 0.07], [u + e * r + q * 0.6, y, face + 0.07], [u + e * r + q, y - 0.85, face + 0.07], [u + e * r - q, y - 0.85, face + 0.07]], [0, 0, 1], c, M.FLAT); }
      }
    }
    if (s.storeys > 1) for (let i = 0; i < n; i++) pane(far, near, -L / 2 + (i + 0.5) * step, face, Math.min(1.3, step * 0.5), G + 0.85, top - 0.55, SHOP.teak); else if (rnd() < 0.5) awning(far, 0, L * 0.9, face, G - 0.02, 1, of(SHOP.cloth));
    painted_words(near, letters, s.word, 0, s.storeys > 1 ? G + 0.32 : G + 0.24, face + 0.03, 0.3, L * 0.6, SHOP.dark);
    pot(near, rnd, -L / 2 + 0.4, face + 0.42, 0, 0.22, 0.8, [176, 112, 78], null); pot(near, rnd, L / 2 - 0.4, face + 0.42, 0, 0.2, 0.6, [214, 206, 190], rnd() < 0.5 ? of(SHOP.bloom) : null);
    if (rnd() < 0.5) cooler(near, L / 2 - 0.8, top - 0.62, face); tank();
    return;
  }

  // a shop-house, or the larger one where one buys everything
  const mart = s.kind === 'minimart', deep = Math.min(mart ? 4 : 3, W * 0.45), shut = !mart && !s.was && rnd() < 0.16, inner = mart ? [232, 232, 226] : wall.map(v => Math.min(255, v * 1.02));
  const back = room(deep, G, mart ? [206, 204, 196] : SHOP.floor, inner);
  if (s.storeys > 1) {
    const old = rnd() < 0.35;
    far.sides(0, 0, L, W, G, top, wall, old ? M.WALL : M.FLAT, info);
    if (!old) {
      const n = Math.max(1, Math.round(L / 3)), step = L / n, sunk = rnd() < 0.4;
      for (let f = 1; f < s.storeys; f++) {
        const y = G + (f - 1) * STOREY;
        for (let i = 0; i < n; i++) pane(far, near, -L / 2 + (i + 0.5) * step, face, Math.min(step * 0.66, 2.1), y + (sunk ? 0.35 : 0.9), y + 2.5, sunk ? SHOP.dark : SHOP.white);
        far.box(0, face + 0.2, L, 0.55, y - 0.02, y + 0.12, wall.map(v => v * 0.9), M.FLAT);       // the slab over each floor stands out, and shades it
        if (sunk) { near.box(0, face + 0.44, L - 0.1, 0.05, y + 0.98, y + 1.03, SHOP.dark, M.FLAT); for (let u = -L / 2 + 0.12; u < L / 2; u += 0.3) near.sides(u, face + 0.44, 0.025, 0.025, y + 0.12, y + 0.98, SHOP.dark, M.FLAT); }
      }
    }
    for (let f = 1; f < s.storeys; f++) if (rnd() < 0.75) cooler(near, (rnd() < 0.5 ? -1 : 1) * (L / 2 - 0.55), G + (f - 1) * STOREY + 0.2, face + (old ? 0.02 : 0.48));
  }
  flat(L, W, 0, 0, top, wall); tank();
  sign(G - 0.18, mart ? 0.95 : 0.72, L - 0.1, face + (s.storeys > 1 ? 0.3 : 0.02));
  if (shut) { slats(far, 0, face - 0.12, L - 0.36, F0, G - 0.18, of([[150, 156, 160], [96, 118, 132], [170, 160, 140]]), 0.1); return; }
  if (!mart && rnd() < 0.5) awning(far, 0, L - 0.2, face + 0.05, G - 0.22, 1.35, of(SHOP.cloth));
  if (mart) {                                                     // glass doors in slim frames, tills, aisles
    const n = Math.max(2, Math.round(L / 1.9)); for (let i = 0; i <= n; i++) near.sides(-L / 2 + 0.2 + i * (L - 0.4) / n, face - 0.06, 0.06, 0.08, F0, G - 0.2, SHOP.steel, M.STEEL); near.box(0, face - 0.06, L - 0.3, 0.08, 2.35, 2.43, SHOP.steel, M.STEEL);
    for (const w of [back + 1.5, back + 0.02]) shelves(near, rnd, -L / 2 + 0.5, L / 2 - 2.2, w, [0.45, 0.9, 1.35], 0.36, SHOP.goods, SHOP.white);
    near.box(L / 2 - 1.2, face - 1.3, 1.2, 0.6, F0, 1.1, SHOP.white, M.FLAT); near.box(L / 2 - 1.3, face - 1.35, 0.4, 0.3, 1.1, 1.42, SHOP.dark, M.FLAT);
    for (const e of [-0.8, 0.9]) thing_(near, -L * 0.18 + e, face - 0.03, 0.55, 0.01, 1.2, 0.75, of(SHOP.goods));
    return;
  }
  const u0 = -L / 2 + 0.35, u1 = L / 2 - 0.35;
  if (s.word === 'LAUNDRY') { for (let u = u0 + 0.4; u < u1 - 0.3; u += 0.72) { near.box(u, back + 0.36, 0.64, 0.6, F0, F0 + 0.88, SHOP.white, M.FLAT); disc(near, u, F0 + 0.45, back + 0.67, 0.2, SHOP.dark, M.STEEL); near.box(u, back + 0.36, 0.64, 0.6, F0 + 0.9, F0 + 1.76, SHOP.white, M.FLAT); disc(near, u, F0 + 1.34, back + 0.67, 0.2, SHOP.dark, M.STEEL); } }
  else if (s.word === 'BENGKEL' || s.word === 'SEWA MOTOR') {      // tyres in piles, tools on the wall
    slats(near, 0, back + 0.03, L * 0.5, 1.1, 2.3, [150, 124, 88], 0.2); for (let i = 0; i < 9; i++) thing_(near, -L * 0.2 + i * L * 0.05, back + 0.06, 0.05 + (i % 3) * 0.02, 0.03, 1.35 + (i % 2) * 0.35, 0.3, SHOP.steel);
    for (const u of [u0 + 0.35, u0 + 1.02]) for (let k = 0; k < 4 + Math.floor(rnd() * 2); k++) { const [x, z] = near.at(u, back + 0.5), y = F0 + k * 0.13; painted(fine, [42, 42, 44], () => fine.lathe(x, z, [[0.2, y], [0.3, y + 0.02], [0.3, y + 0.11], [0.2, y + 0.13], [0.17, y + 0.06]], 12, M.FLAT, PLAIN)); }
    near.box(u1 - 0.7, back + 0.6, 1.2, 0.6, F0, 0.95, [170, 62, 50], M.FLAT);
  } else if (s.word === 'BUNGA') { for (let u = u0 + 0.3; u < u1; u += 0.5) for (const w of [back + 0.5, back + 1.3]) pot(near, rnd, u, w, F0 + (w < back + 1 ? 0.5 : 0), 0.15, 0.5, of([[176, 112, 78], SHOP.steel]), of(SHOP.bloom)); near.box(0, back + 0.5, u1 - u0, 0.5, F0, F0 + 0.5, SHOP.teak, M.WOOD); }
  else {
    shelves(near, rnd, u0, u1, back, s.word === 'TOKO KAIN' ? [0.5, 0.95, 1.4, 1.85, 2.3] : [0.55, 1.1, 1.65, 2.2], s.word === 'TOKO KAIN' ? 0.42 : 0.38, s.word === 'APOTEK' ? [[238, 240, 236], [96, 160, 126], [206, 222, 214], [90, 134, 172]] : SHOP.goods, s.word === 'APOTEK' ? SHOP.white : SHOP.teak);
    near.box((rnd() < 0.5 ? -1 : 1) * L * 0.18, back + 1.5, L * 0.42, 0.5, F0, 1.05, s.word === 'APOTEK' ? SHOP.white : SHOP.teak, M.WOOD);
  }
}

/// What stands before a shop: a row of scooters, nose to the front, away from the door.
function parkBefore(yards, props) {
  for (const { x, z, ux, uz, hl, hw, shop: s } of yards) {
    const rnd = random(Math.round(Math.abs(x) * 13 + Math.abs(z) * 7));
    if (hw < 1 || s.kind === 'works' || rnd() < 0.24) continue;
    const from = rnd() < 0.5 ? -1 : 1, many = Math.min(6, Math.floor((hl * 2 - 1.8) / 0.74), 2 + Math.floor(rnd() * 5));
    for (let k = 0; k < many; k++) { const u = from * (hl - 0.75 - k * 0.72), w = (rnd() - 0.5) * 0.24; props.on('scooter', x + ux * u - uz * w, z + uz * u + ux * w, ux, uz, 1, 1, rnd()); }
  }
}
