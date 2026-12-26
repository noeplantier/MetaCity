// The large buildings of Bali's towns and shores, for the geometry worker (worker.js): what the map draws as one big outline
// by the sea is a hotel, a wide one inland a market hall or a shopping centre. The outline is OpenStreetMap's, and so is the
// number of floors where it is mapped; the rooms, the balconies and the roofs are typical of the island, not surveyed, and
// nothing here is any real house's sign, name or design.
'use strict';

const BAY = 3.9, GROUND_FLOOR = 3.9, FLOOR_UP = 3.3;       // metres: a room's front, and the two heights of a floor
const BY_THE_SEA = 430;                                    // metres from a beach
const HOTEL = {
  walls: [[226, 212, 184], [214, 192, 156], [234, 228, 214], [200, 178, 146], [222, 200, 172], [196, 146, 106]],
  roofs: [[150, 74, 48], [124, 66, 48], [172, 86, 52], [104, 72, 58]],
  trims: [[198, 186, 160], [228, 222, 208], [168, 156, 134], [118, 80, 52]],
};

/// How far (x, z) is from the nearest beach, up to BY_THE_SEA.
function toBeach(greens) {
  const grid = new Grid(200), R = BY_THE_SEA;
  for (const g of greens) if (g.kind === 8 && g.ring.length > 2) for (let i = 0; i < g.ring.length; i++) {
    const a = g.ring[i], b = g.ring[(i + 1) % g.ring.length]; grid.add([a, b], Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R);
  }
  return (x, z) => grid.at(x, z).reduce((d, [a, b]) => Math.min(d, segmentDistance(x, z, a, b)), R);
}

/// Tells which houses are large ones, `grand`: 'hotel' or 'hall', with their `floors`, and makes them as high as those are.
/// `b.grand` may say it already (country.js, from the map's own tags).
function largeHouses(all, greens) {
  const beach = toBeach(greens);
  for (const b of all) {
    if (!b.ring || !b.box || b.landmark || b.shop || b.flags & F.PART || b.style !== STYLE.balinese && !b.grand) { b.grand = null; continue; }
    const size = Math.abs(signedArea(b.ring)), wide = b.box.wid;
    if (!b.grand) {
      if (size >= 380 && wide >= 7 && beach(...b.c) < BY_THE_SEA) b.grand = wide > 38 && size / b.box.size > 0.7 ? 'hall' : 'hotel';
      else if (size >= 1500 && wide > 24) b.grand = 'hall';
      else continue;
    } else if (size < (b.grand === 'hall' ? 500 : 130) || wide < 6) { b.grand = null; continue; }
    b.floors = Math.max(2, Math.min(12, Math.round((b.h - 1) / 3.1)));
    if (b.grand === 'hall') b.floors = Math.min(b.floors, 4);
    b.eave = GROUND_FLOOR + FLOOR_UP * (b.floors - 1) + 0.3;
    b.h = b.eave + (b.floors > 5 ? 1 : 2.4);
  }
}

/// A roof of tiles over any outline, its eaves well out over the walls; a second tier on the wide ones, as on a wantilan.
/// `rise(deep)`: how far in the slope runs. Answers how high it got.
function wideRoof(mesh, b, y, colour, info, deep) {
  const { ring, box } = b, tidy = Math.abs(signedArea(ring)) / Math.max(1, box.size) > 0.9, over = 1.1, pitch = 0.62;
  mesh.tint = colour;
  if (tidy && box.wid < 22) {
    const top = hipRoof(mesh, box, y, pitch, Math.min(5.5, box.wid / 2 + over), over, M.TILE, info);
    mesh.tint = null; return top;
  }
  const eave = inset(ring, -over) || ring;
  for (const run of [deep, deep * 0.6, 1.4]) {
    const top = inset(ring, run); if (!top) continue;
    mesh.loft(eave, y - 0.15, top, y + (run + over) * pitch, M.TILE, info); let high = y + (run + over) * pitch;
    const step = inset(ring, run + 0.7), peak = step && inset(ring, run + 0.7 + deep * 0.8);
    if (peak) {
      painted(mesh, ISLE.shade, () => mesh.walls(step, high - 0.4, high + 0.5, M.STONE, info)); mesh.cap(top, high, M.FLAT, info); mesh.tint = colour;
      mesh.loft(inset(ring, run + 0.2) || step, high + 0.35, peak, high + 0.5 + deep * 0.8 * pitch, M.TILE, info); high += 0.5 + deep * 0.8 * pitch; mesh.cap(peak, high, M.TILE, info);
    } else mesh.cap(top, high, M.TILE, info);
    mesh.tint = null; return high;
  }
  mesh.cap(eave, y, M.TILE, info); mesh.tint = null;
  return y;
}

/// One storey's front along an edge, as so many rooms: the shader draws a glazed door, its frame and its curtain in each
/// (ROOMS). `u` counts rooms by fours, `v` floors by fours and then the metres above the floor.
function rooms(mesh, a, b, y0, y1, count, first, floor, info) {
  const dx = b[0] - a[0], dz = b[1] - a[1], u0 = first * 4, u1 = (first + count) * 4, v0 = floor * 4, v1 = floor * 4 + y1 - y0;
  mesh.face([[b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]]], M.ROOMS, info, [dz, 0, -dx], [[u1, v0], [u0, v0], [u0, v1], [u1, v1]]);
}

/// A hotel: glazed rooms at the ground, then floors of rooms behind balconies, each between two walls and behind a
/// parapet, a carved way in on the side of the street and tiles on top. The highest ones have a flat roof.
function hotel(mesh, b, info, rnd, front) {
  const pick = list => list[Math.floor(rnd() * list.length)], wall = b.wallColour || pick(HOTEL.walls), tiles = b.roofColour || pick(HOTEL.roofs), trim = pick(HOTEL.trims);
  const { rings, box, floors, eave } = b, own = { ...info, flags: Math.floor(rnd() * 3) }, deep = box.wid > 9.5 ? 1.5 : 0;
  let count = 0;
  for (const r of rings) {
    const n = r.length, back = deep ? inset(r, deep) : null, long = r.map((a, i) => Math.hypot(r[(i + 1) % n][0] - a[0], r[(i + 1) % n][1] - a[1])), open = long.map(l => !!back && l >= 3.4);
    for (let i = 0; i < n; i++) {
      const l = long[i]; if (l < 0.05) continue;
      const a = r[i], c = r[(i + 1) % n], m = Math.max(1, Math.round(l / BAY)), blank = l < 2.6, dx = (c[0] - a[0]) / l, dz = (c[1] - a[1]) / l, out = [dz, 0, -dx], on = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      mesh.tint = wall;
      rooms(mesh, a, c, 0, GROUND_FLOOR, blank ? 0 : m, count, 0, own);
      for (let f = 1; f < floors; f++) {
        const y = GROUND_FLOOR + FLOOR_UP * (f - 1), up = f === floors - 1 ? eave : y + FLOOR_UP;
        mesh.tint = wall;
        if (!open[i]) { rooms(mesh, a, c, y, up, blank ? 0 : m, count + f * 7, f, own); continue; }
        const p = back[i], q = back[(i + 1) % n];
        rooms(mesh, p, q, y, up, m, count + f * 7, f, { ...own, flags: own.flags | 4 });
        mesh.tint = trim;
        mesh.face([[a[0], y - 0.04, a[1]], [c[0], y - 0.04, c[1]], [q[0], y - 0.04, q[1]], [p[0], y - 0.04, p[1]]], M.LEAD, info, [0, -1, 0]);
        // the edge of the floor and the parapet on it, one face for both
        mesh.face([[c[0], y - 0.26, c[1]], [a[0], y - 0.26, a[1]], [a[0], y + 0.96, a[1]], [c[0], y + 0.96, c[1]]], M.PARAPET, own, out, [[l, 0], [0, 0], [0, 1.22], [l, 1.22]]);
        mesh.tint = wall;
        for (let k = i && open[i - 1] ? 1 : 0; k <= m; k++) {
          const t = k / m, e = on(a, c, t), g = on(p, q, t), w = 0.12 / l, s = on(a, c, Math.max(0, t - w)), d = on(a, c, Math.min(1, t + w)), o = 0.03;
          mesh.face([[e[0], y, e[1]], [g[0], y, g[1]], [g[0], up, g[1]], [e[0], up, e[1]]], M.LEAD, info, [dx, 0, dz]);
          mesh.face([[d[0] + dz * o, y - 0.26, d[1] - dx * o], [s[0] + dz * o, y - 0.26, s[1] - dx * o], [s[0] + dz * o, up, s[1] - dx * o], [d[0] + dz * o, up, d[1] - dx * o]], M.LEAD, info, out);
        }
      }
      if (open[i]) { mesh.tint = trim; const p = back[i], q = back[(i + 1) % n]; mesh.face([[a[0], eave - 0.02, a[1]], [c[0], eave - 0.02, c[1]], [q[0], eave - 0.02, q[1]], [p[0], eave - 0.02, p[1]]], M.LEAD, info, [0, -1, 0]); }
      count += m;
    }
  }
  mesh.tint = null;
  portal(mesh, b, trim, tiles, front);
  if (floors > 5 || rings.length > 1) {
    mesh.tint = trim; for (const r of rings) mesh.walls(r, eave - 0.1, eave + 0.9, M.STONE, info);
    mesh.tint = null; mesh.lid(rings, eave + 0.05, M.FLAT, info);
    if (rings.length < 2) equipment(mesh, b.ring, box, eave, rnd, info, 3);
    return;
  }
  wideRoof(mesh, b, eave, tiles, info, 3.4);
}

/// The way in: two stepped pillars of carved stone, a door of teak and gold, a small roof over it, on the longest side
/// that looks to the street. It stands no further out than its own steps.
function portal(mesh, b, trim, tiles, front) {
  const { ring, box } = b, side = [-box.uz * front, box.ux * front]; let best = null, most = 0;
  ring.forEach((a, i) => { const c = ring[(i + 1) % ring.length], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz), w = Math.min(l, 40) * Math.max(0, (dz * side[0] - dx * side[1]) / (l || 1)); if (l > 9 && w > most) { most = w; best = [a, c, l]; } });
  if (!best) return;
  const [a, c, l] = best, ux = (c[0] - a[0]) / l, uz = (c[1] - a[1]) / l, at = local(mesh, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, ux, uz, -1);       // w: out of the wall
  for (const s of [-1, 1]) for (const [w, d, y0, y1] of [[1.5, 0.75, 0, 1.1], [1.2, 0.62, 1.1, 3.3], [1.45, 0.72, 3.3, 3.7], [0.9, 0.5, 3.7, 4.4]]) at.box(s * 2.6, 0.1, w, d, y0, y1, y0 === 1.1 ? ISLE.brick : trim, M.STONE);
  at.box(0, 0.12, 3.7, 0.2, 0, 3.2, ISLE.teak, M.WOOD); at.box(0, 0.16, 2.1, 0.22, 0, 2.7, [92, 54, 30], M.WOOD); at.box(0, 0.2, 2.5, 0.2, 2.72, 3.02, ISLE.gold, M.STONE);
  at.loft(0, 0.9, 7.2, 2.6, 3.55, 5.6, 0.7, 4.5, tiles, M.TILE); at.box(0, 0.9, 7.0, 2.4, 3.42, 3.56, ISLE.teak, M.WOOD);
}

/// A market hall, a shopping centre: tall glazed fronts, plain floors above them, a skirt of tiles round a flat roof.
function hall(mesh, b, info, rnd, front) {
  const pick = list => list[Math.floor(rnd() * list.length)], wall = b.wallColour || pick(HOTEL.walls), tiles = pick(HOTEL.roofs), trim = pick(HOTEL.trims), { rings, ring, eave, floors, box } = b, own = { ...info, flags: 3 };
  let count = 0;
  for (const r of rings) for (let i = 0; i < r.length; i++) {
    const a = r[i], c = r[(i + 1) % r.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]), m = l < 2.6 ? 0 : Math.max(1, Math.round(l / 5.2)); if (l < 0.05) continue;
    mesh.tint = wall;
    for (let f = 0; f < floors; f++) { const y = f ? GROUND_FLOOR + FLOOR_UP * (f - 1) : 0; rooms(mesh, a, c, y, f === floors - 1 ? eave : y + (f ? FLOOR_UP : GROUND_FLOOR), m, count + f * 7, f, own); }
    count += m;
  }
  mesh.tint = null; portal(mesh, b, trim, tiles, front);
  const out = rings.length < 2 && inset(ring, -1), top = out && inset(ring, 1.8);
  if (top) { mesh.tint = tiles; mesh.loft(out, eave - 0.3, top, eave + 1.5, M.TILE, info); mesh.tint = null; mesh.cap(top, eave + 1.45, M.FLAT, info); equipment(mesh, top, box, eave + 1.45, rnd, info, 4); return; }
  mesh.tint = trim; for (const r of rings) mesh.walls(r, eave - 0.1, eave + 0.9, M.STONE, info); mesh.tint = null; mesh.lid(rings, eave + 0.05, M.FLAT, info);
}

/// The same from far off: its walls with their windows, and its roof.
function farLarge(mesh, b, info, rnd) {
  const pick = list => list[Math.floor(rnd() * list.length)], wall = pick(HOTEL.walls), tiles = pick(HOTEL.roofs), { rings, ring, eave, floors } = b; let count = 0;
  mesh.tint = wall;
  for (const r of rings) for (let i = 0; i < r.length; i++) { const a = r[i], c = r[(i + 1) % r.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]), m = l < 2.6 ? 0 : Math.max(1, Math.round(l / BAY)); if (l > 0.05) for (let f = 0; f < floors; f++) { const y = f ? GROUND_FLOOR + FLOOR_UP * (f - 1) : 0; rooms(mesh, a, c, y, f === floors - 1 ? eave : y + (f ? FLOOR_UP : GROUND_FLOOR), m, count + f * 7, f, info); } count += m; }
  mesh.tint = tiles;
  if (floors > 5 || rings.length > 1 || b.grand === 'hall') mesh.lid(rings, eave, M.FLAT, info); else pitched(mesh, ring, eave, 0.62, 5, 1, M.TILE, info);
  mesh.tint = null;
}
