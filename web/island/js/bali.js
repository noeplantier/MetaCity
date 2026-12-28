// Bali's own detail, loaded by the geometry worker: houses with their plinths, verandas and tiered
// roofs, the walls and split gates along the lanes, yard shrines, pools, stalls and parked
// scooters, gardens, what stands in the rice fields and on the beaches. The footprints, streets and
// beaches are OpenStreetMap's; everything added here is a typical layout, not surveyed, like the
// street furniture of the other cities.
'use strict';

const ISLE = {
  paras: [212, 202, 178], shade: [156, 147, 128], brick: [182, 96, 68], teak: [122, 78, 44],
  gold: [222, 176, 72], ijuk: [66, 55, 46], tile: [196, 150, 118], bamboo: [200, 174, 108],
  white: [236, 232, 222], dark: [44, 42, 40],
  plaster: [[240, 230, 204], [232, 212, 178], [246, 240, 228], [224, 194, 152], [238, 222, 194], [216, 154, 112]],
  roofs: [[192, 90, 50], [170, 74, 44], [206, 118, 62], [150, 76, 54], [124, 68, 52], [180, 84, 46]],
  awnings: [[196, 52, 44], [36, 104, 170], [40, 128, 84], [232, 176, 40], [150, 60, 130]],
  bikes: [[190, 36, 34], [30, 32, 36], [32, 80, 160], [222, 222, 226], [52, 130, 100]],
};
const PLAIN = { seed: 0, style: 0, flags: 0 };

/// The copies of each shape of island.js, seven numbers apiece: x, y, z, stretch along x, turn,
/// stretch along y, and which paint. A copy of a unit box also says how deep it is (`across`, in
/// metres): it rides in the paint number as whole twentieths of a metre ahead of the paint.
function islandProps(ground) {
  const lists = {};
  const put = (name, x, y, z, ux, uz, sx = 1, sy = 1, paint = 0, across = 0) =>
    (lists[name] || (lists[name] = [])).push(x, y, z, sx, Math.atan2(-uz, ux), sy, paint + (across > 0 ? Math.max(1, Math.round(across * 20)) : 0));
  const on = (name, x, z, ux, uz, sx, sy, paint) => put(name, x, ground ? ground(x, z) : 0, z, ux, uz, sx, sy, paint);
  return { put, on, pack: () => Object.fromEntries(Object.entries(lists).map(([n, list]) => [n, new Float32Array(list)])) };
}

/// Where what was drawn into `mesh` since its `from`-th corner stands in a body's way: the lines on the ground, in
/// metres, of its faces between the knee and the head, added to `out` as [ax, az, bx, bz].
function feet(mesh, from, out) {
  const at = new Float32Array(mesh.buffer), low = mesh.base + 0.25, high = mesh.base + 1.8, seen = new Set();
  for (let t = from; t < mesh.index.length; t += 3) {
    let cut = [0, 1, 2].map(k => { const o = mesh.index[t + k] * 8; return [at[o], at[o + 1], at[o + 2]]; });
    for (const [y, side] of [[low, 1], [high, -1]]) {
      const kept = [];
      cut.forEach((a, i) => {
        const b = cut[(i + 1) % cut.length], da = (a[1] - y) * side, db = (b[1] - y) * side;
        if (da >= 0) kept.push(a);
        if (da >= 0 !== db >= 0) { const f = da / (da - db); kept.push([a[0] + (b[0] - a[0]) * f, y, a[2] + (b[2] - a[2]) * f]); }
      });
      cut = kept;
    }
    let far = 0, line = null;
    for (const a of cut) for (const b of cut) { const d = Math.hypot(a[0] - b[0], a[2] - b[2]); if (d > far) { far = d; line = a[0] < b[0] || (a[0] === b[0] && a[2] < b[2]) ? [a[0], a[2], b[0], b[2]] : [b[0], b[2], a[0], a[2]]; } }
    const key = line && line.map(v => Math.round(v * 50)).join();
    if (line && !seen.has(key)) { seen.add(key); out.push(...line); }
  }
}

/// Drawing in a frame of its own: u along (ux, uz), w across it, towards `front` when positive.
function local(mesh, x, z, ux, uz, front = 1) {
  const at = (u, w) => [x + ux * u - uz * w * front, z + uz * u + ux * w * front];
  const around = (u, w, long, wide) => { const [px, pz] = at(u, w); return rect(px, pz, long, wide, ux, uz); };
  const box = (u, w, long, wide, y0, y1, colour, mat = M.LEAD, info = PLAIN) =>
    painted(mesh, colour, () => mesh.prism(around(u, w, long, wide), y0, y1, mat, mat, info));
  /// The four sides only: what stands under something else needs no top.
  const sides = (u, w, long, wide, y0, y1, colour, mat = M.LEAD, info = PLAIN) =>
    painted(mesh, colour, () => mesh.walls(around(u, w, long, wide), y0, y1, mat, info));
  const loft = (u, w, long, wide, y0, long1, wide1, y1, colour, mat = M.LEAD) =>
    painted(mesh, colour, () => mesh.loft(around(u, w, long, wide), y0, around(u, w, long1, wide1), y1, mat, PLAIN));
  const tip = (u, w, size, y0, y1, colour, mat = M.LEAD) => loft(u, w, size, size, y0, 0.03, 0.03, y1, colour, mat);
  /// A flat face through [u, y, w] points, seen from the side `out` points to (also [u, y, w]).
  const face = (points, out, colour, mat = M.LEAD) => painted(mesh, colour, () => mesh.face(
    points.map(([u, y, w]) => { const [px, pz] = at(u, w); return [px, y, pz]; }), mat, PLAIN,
    [ux * out[0] - uz * out[2] * front, out[1], uz * out[0] + ux * out[2] * front]));
  return { mesh, at, around, box, sides, loft, tip, face };
}

/// A house. `mesh` is seen from anywhere, the copies in `props` only from close by; `front` is the long side
/// that faces the street, `paved(x, z)` whether a street is there.
function baliHouse(mesh, props, b, info, rnd, front, paved) {
  const { ring, h, box } = b;
  const size = Math.abs(signedArea(ring));
  const pickOf = list => list[Math.floor(rnd() * list.length)];
  const wall = b.wallColour || pickOf(ISLE.plaster);
  const tiles = b.roofColour || pickOf(ISLE.roofs);
  const eave = Math.max(2.5, h * 0.68);
  const { cx, cz, ux, uz, len, wid } = box;

  if (size / Math.max(1, box.size) < 0.86) {                     // an irregular footprint
    painted(mesh, ISLE.shade, () => mesh.walls(ring, 0, 0.4, M.STONE, info));
    painted(mesh, wall, () => mesh.walls(ring, 0.4, eave, M.WALL, info));
    painted(mesh, tiles, () => pitched(mesh, ring, eave, 0.78, 3.6, 0.75, M.TILE, info));
    return;
  }

  const far = local(mesh, cx, cz, ux, uz, front);
  const put = (name, u, y, w, sx = 1, sy = 1, paint = 0, across = 0) => {
    const [x, z] = far.at(u, w);
    props.put(name, x, mesh.base + y, z, ux * front, uz * front, sx, sy, paint, across);
  };
  const roof = (len_, wid_, y, pitch, inset_, over, mat, colour) => {
    mesh.tint = colour;
    const top = hipRoof(mesh, { cx, cz, ux, uz, len: len_, wid: wid_ }, y, pitch, inset_, over, mat, info);
    mesh.tint = null;
    const run = Math.min(wid_ / 2 + over, inset_);
    return { top, ridge: Math.max(0, len_ + (over - run) * 2), flat: wid_ + (over - run) * 2 > 0.6 };
  };

  if (size < 45 && rnd() < 0.45) {                               // a bale: open, on its plinth
    put('slab', 0, 0, 0, len + 0.3, 0.7, 0, wid + 0.3);
    const top = Math.max(2.8, eave);
    for (const u of [-1, 1]) for (const w of [-1, 1]) put('post', u * (len / 2 - 0.2), 0.7, w * (wid / 2 - 0.2), 1.1, top - 0.7);
    put('beam', 0, 0.7, -wid * 0.16, len * 0.72, 2.4);
    const r = roof(len, wid, top, 1.0, 5, 0.7, M.THATCH, rnd() < 0.3 ? ISLE.ijuk : null);
    put('finial', 0, r.top - 0.1, 0);
    return;
  }

  if (size >= 60 && rnd() < 0.05) {                              // a newer house under a flat roof
    painted(mesh, wall, () => mesh.walls(ring, 0, h, M.WALL, info));
    painted(mesh, ISLE.white, () => { mesh.walls(ring, h, h + 0.35, M.FLAT, info); mesh.cap(ring, h, M.FLAT, info); });
    painted(mesh, rnd() < 0.5 ? [224, 128, 40] : [52, 112, 184], () => {
      const [x, z] = far.at(len * 0.25, -wid * 0.15);
      mesh.lathe(x, z, [[0.55, h], [0.55, h + 1.1], [0.05, h + 1.35]], 7, M.LEAD, info);
    });
    return;
  }

  const plinth = size < 45 ? 0.3 : 0.45;
  const porch = size < 45 || wid < 4.5 ? 0 : Math.max(1.1, Math.min(2.2, wid * 0.26));
  const back = -porch / 2, depth = wid - porch;                  // the body stands behind the veranda
  put('plinth', 0, 0, 0, len + 0.3, plinth, 0, wid + 0.3);        // the foot: only from close by, the wall goes down to the ground
  far.sides(0, back, len, depth, 0, eave, wall, M.WALL, info);

  // the roof: tiles, or thatch on the smaller ones; a second tier on many of the larger ones
  const thatched = size < 90 && rnd() < 0.14;
  const mat = thatched ? M.THATCH : M.TILE, colour = thatched ? null : tiles;
  let ridge;
  if (size >= 60 && wid >= 5 && rnd() < 0.55) {
    far.loft(0, 0, len + 1.6, wid + 1.6, eave - 0.15, len - 0.7, wid - 0.7, eave + 0.55, colour, mat);
    far.sides(0, 0, len - 0.9, wid - 0.9, eave + 0.5, eave + 0.95, ISLE.shade, M.STONE);
    ridge = roof(len - 0.5, wid - 0.5, eave + 1.05, 0.85, 3.8, 0.4, mat, colour);
  } else {
    ridge = roof(len, wid, eave, 0.78, 3.8, 0.8, mat, colour);
  }
  if (!ridge.flat && ridge.ridge > 0.6) put('ridge', 0, ridge.top - 0.06, 0, ridge.ridge + 0.2, 0.22, 0, 0.3);

  // from close by: finials, upturned corners, veranda posts and beam, steps, the carved door
  for (const u of ridge.ridge > 0.6 ? [-ridge.ridge / 2, ridge.ridge / 2] : [0]) put('finial', u, ridge.top, 0);
  for (const u of [-1, 1]) for (const w of [-1, 1]) put('corner', u * (len / 2 + 0.72), eave - 0.14, w * (wid / 2 + 0.72));
  const face = wid / 2 - porch;                                  // the front wall of the body
  if (porch) {
    const bays = Math.max(1, Math.min(5, Math.round((len - 0.4) / 2.8)));
    for (let i = 0; i <= bays; i++) {
      const u = -len / 2 + 0.2 + i * (len - 0.4) / bays;
      put('post', u, plinth, wid / 2 - 0.16, 1, eave - 0.12 - plinth);
      put('base', u, plinth, wid / 2 - 0.16);
    }
    put('beam', 0, eave - 0.34, wid / 2 - 0.16, len - 0.2);
    if (!paved?.(...far.at(0, wid / 2 + 0.55))) put('steps', 0, 0, wid / 2 + 0.15, 1, plinth);       // a house right on the street has its steps inside
  }
  put('door', 0, plinth, face, 1, Math.min(2.15, eave - plinth - 0.35) / 2.15);

  if (eave > 5.2 && porch) {                                     // a balcony on each floor above
    for (let y = plinth + 3.0; y < eave - 2.2; y += 3.0) {
      far.box(0, wid / 2 - porch / 2, len, porch, y, y + 0.16, ISLE.paras, M.STONE);
      put('beam', 0, y + 1.0, wid / 2 - 0.1, len, 0.7);
      for (let u = -len / 2 + 0.3; u < len / 2; u += 1.4) put('post', u, y + 0.16, wid / 2 - 0.1, 0.5, 0.86);
    }
  }
}

/// The long side of each house that faces the nearest street.
function baliFronts(roads) {
  const lanes = new Grid(40);
  for (const r of roads) {
    for (let i = 0; i + 1 < r.points.length; i++) {
      const a = r.points[i], b = r.points[i + 1];
      lanes.add({ a, b, half: ROAD_WIDTH[r.kind] / 2 || 0 }, Math.min(a[0], b[0]) - 30, Math.min(a[1], b[1]) - 30, Math.max(a[0], b[0]) + 30, Math.max(a[1], b[1]) + 30);
    }
  }
  const nearest = (x, z) => lanes.at(x, z).reduce((best, s) => Math.min(best, segmentDistance(x, z, s.a, s.b)), 60);
  const front = ({ box }) => {
    if (!box) return 1;
    const { cx, cz, ux, uz, wid } = box, out = wid / 2 + 3;
    return nearest(cx - uz * out, cz + ux * out) <= nearest(cx + uz * out, cz - ux * out) ? 1 : -1;
  };
  front.paved = (x, z) => lanes.at(x, z).some(s => segmentDistance(x, z, s.a, s.b) < s.half);
  return front;
}

/// Whether a house stands within `d` metres of (x, z), d up to 30.
function baliNeighbours(buildings) {
  const grid = new Grid(40);
  for (const b of buildings) {
    const xs = b.ring.map(p => p[0]), zs = b.ring.map(p => p[1]);
    const item = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    grid.add(item, item[0] - 30, item[1] - 30, item[2] + 30, item[3] + 30);
  }
  return (x, z, d) => grid.at(x, z).some(([x0, z0, x1, z1]) =>
    Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) < d);
}

/// Pools beside the larger houses. Answers where they are not, for whatever is placed after.
function baliPools(kit) {
  const { tiles, tileAt, buildings, free, ground, props } = kit;
  const rnd = dice(2207);
  const taken = new Grid(40);
  const clear = (x, z, margin) => free(x, z, margin) &&
    !taken.at(x, z).some(([x0, z0, x1, z1]) => x > x0 - margin && x < x1 + margin && z > z0 - margin && z < z1 + margin);
  let count = 0;
  for (const b of buildings) {
    rnd.on(b.key);
    const size = b.box && Math.abs(signedArea(b.ring));
    if (!b.box || size < 75 || size > 900 || count >= 700 || rnd() > 0.2) continue;
    const { cx, cz, ux, uz, len, wid } = b.box;
    for (const [du, dw] of [[0, -(wid / 2 + 3.4)], [len / 2 + 4.4, 0], [-(len / 2 + 4.4), 0], [0, wid / 2 + 3.4]]) {   // pool
      const x = cx + ux * du - uz * dw, z = cz + uz * du + ux * dw;
      const deck = rect(x, z, 7.6, 4.6, ux, uz);
      const middle = deck.map((p, i) => [(p[0] + deck[(i + 1) % 4][0]) / 2, (p[1] + deck[(i + 1) % 4][1]) / 2]);
      if (![[x, z], ...deck, ...middle].every(p => clear(p[0], p[1], 0.3))) continue;
      const xs = deck.map(p => p[0]), zs = deck.map(p => p[1]);
      const area = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
      taken.add(area, area[0] - 3, area[1] - 3, area[2] + 3, area[3] + 3);
      const mesh = tiles[tileAt(x, z)];
      mesh.base = ground ? ground(x, z) : 0;
      mesh.tint = null;
      const far = local(mesh, x, z, ux, uz);
      far.box(0, 0, 7.6, 4.6, -0.3, 0.14, rnd() < 0.5 ? ISLE.tile : ISLE.paras, M.STONE);
      mesh.cap(far.around(-0.6, 0, 5.2, 2.9), 0.16, M.POOL, PLAIN);
      for (const w of [-1.2, -0.6, 0, 0.6, 1.2]) kit.posts.push(...far.at(-2.95, w), ...far.at(1.75, w));    // nobody walks on the water
      const [lx, lz] = far.at(2.9, 0);                          // turned to look at the water
      props.on('loungers', lx, lz, uz, -ux, 0.7, 1, rnd());
      props.on('parasol', lx, lz, ux, uz, 1, 1, rnd());
      count++;
      break;
    }
  }

  // and in other yards the family temple, its towers standing over the roofs around
  let temples = 0;
  for (const b of buildings) {
    rnd.on(b.key ^ 77);
    const size = b.box && Math.abs(signedArea(b.ring));
    if (!b.box || size < 55 || size > 600 || temples >= 420 || rnd() > 0.2) continue;
    const { cx, cz, ux, uz, len, wid } = b.box;
    for (const [su, sw] of [[1, -1], [-1, -1], [1, 1], [-1, 1]]) {
      const du = su * (len / 2 + 2.2), dw = sw * (wid / 2 + 3.4);
      const x = cx + ux * du - uz * dw, z = cz + uz * du + ux * dw;
      const yard = rect(x, z, 5.4, 5.4, ux, uz);
      const middle = yard.map((p, i) => [(p[0] + yard[(i + 1) % 4][0]) / 2, (p[1] + yard[(i + 1) % 4][1]) / 2]);
      if (![[x, z], ...yard, ...middle].every(p => clear(p[0], p[1], 0.2))) continue;
      const area = [x - 3.6, z - 3.6, x + 3.6, z + 3.6];
      taken.add(area, area[0] - 3, area[1] - 3, area[2] + 3, area[3] + 3);
      const front = sw > 0 ? -1 : 1;                              // its gate faces the yard's open side
      props.on(familyTemple(rnd), x, z, ux * front, uz * front);
      temples++;
      break;
    }
  }
  return clear;
}

/// Which family temple stands in a yard: two or three towers, the tallest with three or five roofs.
/// It is drawn as a copy of the island.js shape of that name, walled corner, gate to the open side
/// and thatched towers (the roofs of the lower towers go with the kind, not by chance).
function familyTemple(rnd) {
  const towers = 2 + Math.floor(rnd() * 2);
  let tallest = 3;
  for (let i = 0; i < towers; i++) {
    const tiers = i ? 1 + Math.floor(rnd() * 2) : 3 + 2 * Math.floor(rnd() * 2);
    if (!i) tallest = tiers;
  }
  return `temple${towers}${tallest}`;
}

/// The tropical canopy, seen from anywhere: broad crowns and coconut palms crowding the yards,
/// gathered in groves and lined along the fields.
function baliCanopy(buildings, free, add, land = null) {
  const rnd = dice(1201);
  let count = 0;
  const plant = (x, z, palm, size, fruit = 0.35) => {
    if (count < 17000 && free(x, z, 1.6)) { add(x, z, palm ? 7 : speck(Math.round(x * 4 + 9), Math.round(z * 4)) < fruit ? 10 : 6, palm || size < 1.1 ? size : 1.1 + (size - 1.1) * 0.5); count++; }       // `fruit`: how many are mango trees
  };
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (const b of buildings) {
    const [x, z] = b.ring[0];
    bounds[0] = Math.min(bounds[0], x); bounds[1] = Math.min(bounds[1], z);
    bounds[2] = Math.max(bounds[2], x); bounds[3] = Math.max(bounds[3], z);
    if (!b.box) continue;
    rnd.on(b.key);
    for (let k = 0; k < 2 && rnd() < (k ? 0.4 : 0.75); k++) {
      const a = rnd() * Math.PI * 2, reach = Math.max(b.box.len, b.box.wid) / 2 + 1.5 + rnd() * 5;
      plant(b.box.cx + Math.cos(a) * reach, b.box.cz + Math.sin(a) * reach, rnd() < 0.45, 0.8 + rnd() * 0.75, 0.6);
    }
  }
  if (land) [bounds[0], bounds[1], bounds[2], bounds[3]] = [onGrid(land.box[0], 0, 44), onGrid(land.box[1], 1, 44), land.box[2], land.box[3]];
  for (let gx = bounds[0]; gx < bounds[2]; gx += 44) {
    for (let gz = bounds[1]; gz < bounds[3]; gz += 44) {
      rnd.at(gx, gz);
      const x = gx + rnd() * 36, z = gz + rnd() * 36, what = rnd();
      if (what < 0.17) {                                          // a grove
        for (let k = 4 + Math.floor(rnd() * 9); k > 0; k--) {
          plant(x + (rnd() - 0.5) * 20, z + (rnd() - 0.5) * 20, rnd() < 0.45, 0.75 + rnd() * 0.7);
        }
      } else if (what < 0.3) {                                    // palms along a bank
        const a = rnd() * Math.PI, dx = Math.cos(a), dz = Math.sin(a);
        for (let k = 0; k < 6; k++) plant(x + dx * k * 5.5 + rnd(), z + dz * k * 5.5 + rnd(), true, 0.8 + rnd() * 0.45);
      }
    }
  }
}

/// The walls of the compounds along the lanes: each lane its own masonry, pillars, now and then
/// the split gate with its tiered thatch.
function compoundWalls({ roads, free, near, props, buildings }) {
  const rnd = dice(3301);
  let pieces = 0;
  for (const r of roads) {
    if (r.kind < 1 || r.kind > (r.plan ? 4 : 3)) continue;
    // where the town has a plan of its streets, behind the pavement, and close by in a gang
    const off = r.plan ? r.plan.half + (r.plan.pavement ? r.plan.pavement + 0.5 : r.kind === 1 ? 0.75 : 2.6) : ROAD_WIDTH[r.kind] / 2 + (r.kind >= 2 ? 2.45 : 2.2), paint = (rnd.on(r.key), rnd());
    for (let i = 0; i + 1 < r.points.length; i++) {
      const a = r.points[i], b = r.points[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 6) continue;
      const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, count = Math.round(l / 8), step = l / count;
      for (const side of [-1, 1]) {
        for (let k = 0; k < count && pieces < 8000; k++) {
          const s = (k + 0.5) * step;
          const point = d => [a[0] + dx * d - dz * off * side, a[1] + dz * d + dx * off * side];
          const [x, z] = point(s);
          rnd.at(x, z);
          if (!near(x, z, 16) || ![point(s - step / 2 + 0.3), [x, z], point(s + step / 2 - 0.3)].every(p => free(p[0], p[1], 0.25))) continue;
          const long = step - 0.1;
          pieces++;
          if (rnd() < 0.3) {                                     // angkul-angkul
            props.on('gate', x, z, dx, dz);
            const part = long / 2 - 1.3;
            if (part > 0.3) for (const u of [-1, 1]) props.on('wall', ...point(s + u * (1.3 + part / 2)), dx, dz, part, 1, paint);
            continue;
          }
          props.on('wall', x, z, dx, dz, long, 1, paint);
          props.on('pillar', ...point(s - long / 2), dx, dz);
          if (rnd() < 0.16) props.on('bloom', ...point(s + (rnd() - 0.5) * (long - 1.6)), dx, dz, 1, 1, rnd() * 0.85);
        }
      }
    }
  }
}

/// The walls round a house and its yard, where nothing stands in their way.
function houseYards({ buildings, free, props }) {
  const rnd = dice(4409);
  let pieces = 0;
  for (const b of buildings) {
    rnd.on(b.key);
    const size = b.box && Math.abs(signedArea(b.ring));
    if (!b.box || size < 45 || size > 500 || pieces > 45000 || rnd() > 0.42) continue;
    const { cx, cz, ux, uz, len, wid } = b.box;
    const long = len / 2 + 2.9, wide = wid / 2 + 2.9, paint = rnd();
    for (const [u0, w0, u1, w1] of [[-long, -wide, long, -wide], [long, -wide, long, wide], [long, wide, -long, wide], [-long, wide, -long, -wide]]) {
      const at = t => {
        const u = u0 + (u1 - u0) * t, w = w0 + (w1 - w0) * t;
        return [cx + ux * u - uz * w, cz + uz * u + ux * w];
      };
      const total = Math.hypot(u1 - u0, w1 - w0), count = Math.max(1, Math.round(total / 4.5));
      const ax = (at(1)[0] - at(0)[0]) / total, az = (at(1)[1] - at(0)[1]) / total;
      for (let k = 0; k < count; k++) {
        if (![0.08, 0.5, 0.92].every(t => free(...at((k + t) / count), 0.15))) continue;
        props.on('wall', ...at((k + 0.5) / count), ax, az, total / count, 1, paint);
        props.on('pillar', ...at(k / count), ax, az);
        pieces++;
      }
    }
  }
}

/// Family shrines in the yards, some under their parasol.
function yardShrines({ buildings, free, props }) {
  const rnd = dice(5519);
  let count = 0;
  for (const b of buildings) {
    rnd.on(b.key);
    if (count >= 2600 || !b.box || rnd() > 0.34 || Math.abs(signedArea(b.ring)) < 45) continue;
    const { cx, cz, ux, uz, len, wid } = b.box;
    const u = (rnd() < 0.5 ? -1 : 1) * (len / 2 + 1.5), w = (rnd() < 0.5 ? -1 : 1) * (wid / 2 + 1.3);
    const x = cx + ux * u - uz * w, z = cz + uz * u + ux * w;
    if (!free(x, z, 0.8)) continue;
    props.on('shrine', x, z, ux, uz);
    if (rnd() < 0.25) props.on('parasol', x + 0.8, z + 0.5, ux, uz, 1, 1, rnd() < 0.5 ? 0.6 : 0.95);
    count++;
  }
}

/// Stalls with their awnings, and the rows of scooters left in front of them and of the houses.
function streetLife({ roads, free, near, props, stood }) {
  const rnd = dice(6007);
  let stalls = 0, rows = 0;
  for (const r of roads) {
    if (r.kind < 1 || r.kind > 5) continue;
    let carry = 8;
    for (let i = 0; i + 1 < r.points.length; i++) {
      const a = r.points[i], b = r.points[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.1) continue;
      const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
      for (; carry < l; carry += 22 + rnd() * 26) {
        rnd.at(a[0] + dx * carry, a[1] + dz * carry);
        const side = rnd() < 0.5 ? -1 : 1, off = ROAD_WIDTH[r.kind] / 2 + 1.35;
        const x = a[0] + dx * carry - dz * side * off, z = a[1] + dz * carry + dx * side * off;
        if (!near(x, z, 18) || !free(x, z, 0.3)) continue;
        const fx = -dx * side, fz = -dz * side;                  // turned so z looks at the road
        const scooters = (from, many) => {
          for (let k = 0; k < many; k++) {
            const u = from + k * 0.72;
            if (free(x + dx * u, z + dz * u, 0.3)) props.on('scooter', x + dx * u, z + dz * u, fx, fz, 1, 1, rnd());
          }
        };
        if (stalls < 420 && r.kind >= 2 && rnd() < 0.3) {       // a warung
          props.on('warung', x, z, fx, fz, 1, 1, rnd());
          scooters(2.0, 2 + Math.floor(rnd() * 3));
          stalls++;
          stood?.add([x, z, 3.4], x - 4, z - 4, x + 4, z + 4);
        } else if (rows < 900) {
          scooters(0, 1 + Math.floor(rnd() * 4));
          rows++;
          stood?.add([x + dx, z + dz, 2.6], x - 4, z - 4, x + 4, z + 4);
        }
      }
      carry -= l;
    }
  }
}

/// Open country: huts on stilts, farmers under their conical hats, strings of bird-scaring flags
/// and files of ducks. Not on the dry Bukit.
function riceFields({ tiles, tileAt, free, near, beach, bounds, ground, props, posts, paddy }) {
  const rnd = dice(7121);
  for (let gx = islandAt ? onGrid(bounds.minX, 0, 34) : bounds.minX; gx < bounds.maxX; gx += 34) {
    for (let gz = islandAt ? onGrid(bounds.minZ, 1, 34) : bounds.minZ; gz < bounds.maxZ; gz += 34) {
      rnd.at(gx, gz);
      const x = gx + rnd() * 26, z = gz + rnd() * 26, what = rnd(), turn = rnd() * Math.PI * 2;
      if (paddy && !paddy(x, z) || near(x, z, 24) || !free(x, z, 7) || beach(x, z)) continue;
      const ux = Math.cos(turn), uz = Math.sin(turn);
      if (what < 0.05) {                                         // pondok
        const mesh = tiles[tileAt(x, z)];
        mesh.base = ground ? ground(x, z) : 0;
        const h = local(mesh, x, z, ux, uz), from = mesh.index.length;
        for (const u of [-1.1, 1.1]) for (const w of [-0.8, 0.8]) h.sides(u, w, 0.14, 0.14, 0, 2.3, ISLE.bamboo);
        h.box(0, 0, 2.6, 2.0, 0.8, 0.98, ISLE.teak);
        h.loft(0, 0, 3.6, 3.0, 2.2, 1.3, 0.1, 3.5, ISLE.ijuk, M.STONE);
        feet(mesh, from, posts);
      } else if (what < 0.34) {
        const many = 1 + Math.floor(rnd() * 3);
        for (let k = 0; k < many; k++) props.on('farmer', x + ux * k * 1.6, z + uz * k * 1.6 + rnd(), ux, uz, 1, 1, rnd());
      } else if (what < 0.52) {
        props.on('flags', x, z, ux, uz, 1, 1, rnd());
      } else if (what < 0.66) {
        const many = 5 + Math.floor(rnd() * 7);
        for (let k = 0; k < many; k++) {
          const u = k * 0.62, w = Math.sin(k * 0.9) * 0.4;
          props.on('duck', x + ux * u - uz * w, z + uz * u + ux * w, -ux, -uz);
        }
      }
    }
  }
}

/// The beaches: parasols over loungers, surfboards for hire, outrigger boats drawn up by the
/// water and surfers out in it.
function beachLife({ greens, free, wet, props }) {
  const rnd = dice(8311);
  let shades = 0, boats = 0, surfers = 0;
  for (const g of greens) {
    if (g.kind !== 8 || g.ring.length < 3) continue;
    const xs = g.ring.map(p => p[0]), zs = g.ring.map(p => p[1]);
    for (let gx = islandAt ? onGrid(Math.min(...xs) - 9, 0, 9) : Math.min(...xs); gx < Math.max(...xs); gx += 9) {
      for (let gz = islandAt ? onGrid(Math.min(...zs) - 9, 1, 9) : Math.min(...zs); gz < Math.max(...zs); gz += 9) {
        rnd.at(gx, gz);
        const x = gx + rnd() * 6, z = gz + rnd() * 6, what = rnd();
        if (what > 0.34 || !inRing(x, z, g.ring) || !free(x, z, 1)) continue;
        let sea = null;                                          // which way the water lies
        for (let reach = 8; reach <= 40 && !sea; reach += 8) {
          for (let k = 0; k < 8 && !sea; k++) {
            const a = k / 8 * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
            if (wet(x + dx * reach, z + dz * reach)) sea = { dx, dz, reach };
          }
        }
        const dx = sea ? sea.dx : 1, dz = sea ? sea.dz : 0;      // (dz, -dx) turns z out to sea
        if (what < 0.17 && shades < 500) {
          props.on('shade', x, z, dz, -dx, 1, 1, rnd());
          shades++;
        } else if (what < 0.23) {
          props.on('boards', x, z, dz, -dx, 1, 1, rnd());
        } else if (sea && sea.reach <= 16 && boats < 90) {
          props.on('jukung', x, z, dz, -dx, 1, 1, rnd());
          boats++;
        }
        if (sea && surfers < 130 && rnd() < 0.3) {
          const out = sea.reach + 8 + rnd() * 34, along = (rnd() - 0.5) * 14;
          const px = x + dx * out + dz * along, pz = z + dz * out - dx * along;
          if (!wet(px, pz)) continue;
          props.put(rnd() < 0.4 ? 'rider' : 'surfer', px, 0, pz, dz, -dx, 1, 1, rnd());
          surfers++;
        }
      }
    }
  }
}

/// Everything around the houses. `near` answers whether one stands close by.
function baliLife(kit) {
  if (kit.plan) {                                                // the walls stand close to the street there: they leave room for the stalls
    const stood = new Grid(20), walls = { ...kit, free: (x, z, margin) => kit.free(x, z, margin) && !stood.at(x, z).some(([a, b, r]) => Math.hypot(a - x, b - z) < r) };
    streetLife({ ...kit, stood });
    compoundWalls(walls);
    houseYards(walls);
    yardShrines(kit);
  } else {
    compoundWalls(kit);
    houseYards(kit);
    yardShrines(kit);
    streetLife(kit);
  }
  if (kit.paddies) riceFields(kit.fields ? { ...kit, free: kit.fields } : kit);
  beachLife(kit);
}

/// Banana clumps, frangipani and flowering shrubs against the house walls.
function baliGardens(buildings, free, add) {
  const rnd = dice(9203);
  let count = 0;
  for (const b of buildings) {
    if (!b.box) continue;
    rnd.on(b.key ^ 5);
    const { cx, cz, ux, uz, len, wid } = b.box;
    for (let k = 0; k < 3 && count < 16000; k++) {
      if (rnd() > 0.6) continue;
      const side = rnd() < 0.5 ? -1 : 1, gap = 0.9 + rnd() * 1.8;
      const long = rnd() < 0.6;
      const u = long ? (rnd() - 0.5) * len : side * (len / 2 + gap);
      const w = long ? side * (wid / 2 + gap) : (rnd() - 0.5) * wid;
      const x = cx + ux * u - uz * w, z = cz + uz * u + ux * w;
      if (!free(x, z, 0.5)) continue;
      const what = rnd();
      add(x, z, what < 0.34 ? 3 : what < 0.55 ? 4 : 5, 0.75 + rnd() * 0.5);
      count++;
    }
  }
}
