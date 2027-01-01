// The great places of the island one walks into, for the Island Story: beach clubs, a cantina round its courtyard. Their plans are
// data (data/clubs.json: floors, pools, walls, roofs, what stands where), written after how such places are laid out in public,
// under names of our own; nothing is measured on the spot. Part of the geometry worker, like shops.js: floors, water, walls and
// roofs go into the meshes of the ground they stand on, what is repeated (beds, lamps, nets) into the things of the shops
// (stock.js, clubware.js), and each floor becomes a room of the kind shops.js makes, so that whoever knows a shop knows a club.
//
// A plan counts in metres from its middle: u to the right of someone who comes in from the front, w towards the front, y up
// from its lowest floor. A direction is told in degrees: 0 looks to the front, 90 along u, 180 to the back.

const PLANKED = { teak: [150, 108, 72], old: [140, 122, 100], white: [226, 222, 212], dark: [84, 62, 46], pale: [196, 172, 138], grey: [158, 152, 142], bambu: [198, 170, 110] };
/// What the cabinets of an arcade play, by the colour of their tubes (nightware.js: blue, violet, green, red).
const GAMES = ['game_ombak', 'game_kunang', 'game_ular', 'game_layang'];
/// What washed up and was nailed together again: the sides of old boats, each board with the paint it came with.
const DRIFTED = [[104, 140, 148], [176, 150, 116], [74, 112, 128], [204, 196, 178], [150, 118, 84], [128, 96, 70], [186, 96, 74], [150, 172, 160], [214, 184, 116], [118, 104, 92], [92, 126, 118], [198, 178, 150]];

/// The plan `c` ({ x, z, turn, … }) on its ground: `at(u, w)` in the world, `face(deg)` the direction of one of its angles as
/// [ux, uz] (which way a thing's own x runs when it looks there) and as a heading, `inside(x, z, margin)`.
function clubPlace(c) {
  const a = c.turn * Math.PI / 180, ux = -Math.cos(a), uz = -Math.sin(a), [hu, hw] = c.half;
  const at = (u, w) => [c.x + ux * u - uz * w, c.z + uz * u + ux * w];
  const look = (deg = 0) => { const s = Math.sin(deg * Math.PI / 180), k = Math.cos(deg * Math.PI / 180), fx = ux * s - uz * k, fz = uz * s + ux * k; return { ux: fz, uz: -fx, h: Math.atan2(fx, -fz) }; };
  const inside = c.round ? (x, z, m = 0) => Math.hypot(x - c.x, z - c.z) < c.round + m : (x, z, m = 0, ahead = 0) => { const dx = x - c.x, dz = z - c.z, w = dz * ux - dx * uz; return Math.abs(dx * ux + dz * uz) < hu + m && w > -hw - m && w < hw + ahead + m; };
  return { ux, uz, at, look, inside, front: c.front || 0, lawn: c.lawn || 0, ring: c.round ? Array.from({ length: 20 }, (_, i) => at(Math.cos(i * Math.PI / 10) * c.round, Math.sin(i * Math.PI / 10) * c.round)) : [[-hu, -hw], [hu, -hw], [hu, hw], [-hu, hw]].map(p => at(...p)) };
}
/// A closed line through `points`, rounded: `n` points between two of them.
function clubCurve(points, n = 4) {
  const m = points.length, out = [];
  for (let i = 0; i < m; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map(k => points[(i + k + m) % m]);
    for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map(j => b[j] + 0.5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j]))))); }
  }
  return out;
}
/// Nothing grows, is built or parked where a club stands, nor on the `front` metres before its door, nor on its `lawn` round it.
function clubFree(free, places) { return (x, z, margin) => free(x, z, margin) && !places.some(p => p.inside(x, z, (margin || 0) + p.lawn, p.front)); }
/// Where a plan stands at the edge of a cliff, the rock is as flat as its floor: [x, z, metres round] (cliffs.js).
function clubShelves(clubs) { return (clubs || []).flatMap(c => (c.shelf || []).map(([u, w, r]) => [...clubPlace(c).at(u, w), r])); }
/// Its floors, its stairs and the ground before its door, where it stands at the edge of a cliff: outlines one walks on, whatever drops beneath them (brink.js, coast.js).
function clubLedges(clubs) {
  const box = (c, [u, w, l, d]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => c.place.at(u + i * (l / 2 + 0.08), w + j * (d / 2 + 0.08)));       // no gap between two of them
  return clubs.filter(c => c.shelf).flatMap(c => [...c.floors.map(f => box(c, f.at)), ...c.stairs.map(([u, w, wide, long, , , deg]) => box(c, deg % 180 ? [u, w, long, wide] : [u, w, wide, long])), ...(c.paved || []).map(r => r.map(p => c.place.at(...p)))]);
}
/// The houses and the small ways of the map that lie on its ground give way to it.
function clubGround(district, clubs) {
  for (const c of clubs) {
    const place = c.place = clubPlace(c), on = p => place.inside(p[0], p[1], 0.6);
    district.buildings = district.buildings.filter(b => { const ring = b.rings[0]; if (!ring?.length || b.landmark) return true; const n = ring.length, mid = [ring.reduce((s, p) => s + p[0], 0) / n, ring.reduce((s, p) => s + p[1], 0) / n]; return !on(mid) && !ring.some(on); });
    district.roads = district.roads.flatMap(r => (r.points.length > 1 && r.points.some(on) ? offDecks(r.points, [{ ring: place.ring }]).filter(p => p.length > 1).map(points => ({ ...r, points, lift: null })) : [r]));
  }
  district.buildings.forEach((b, i) => { b.index = i; });
}

/// Builds the club `c`. `kit`: { mesh, fine (drawn close by only), stock, hung, pools, trees, posts, ground }. `from`: its height, when it has no floor. Answers { rooms, ramps }.
function clubHouse(c, { mesh, fine, stock, hung, pools, trees, posts, ground, from = -Infinity }) {
  const { at, look } = c.place, { x, z } = c, rnd = random(Math.round(Math.abs(x) * 7 + Math.abs(z) * 13) + 5), of = list => list[Math.floor(rnd() * list.length)];
  const land = (u, w) => (ground ? ground(...at(u, w)) : 0), rooms = [], ramps = [];
  // it stands clear of the ground wherever it has a floor
  let base = from;
  for (const f of c.floors) { const [u, w, l, d] = f.at; for (let i = -1; i <= 1; i += 0.25) for (let j = -1; j <= 1; j += 0.25) base = Math.max(base, land(u + i * l / 2, w + j * d / 2) + 0.05 - f.y); }
  c.base = base; mesh.base = fine.base = base; mesh.tint = fine.tint = null;
  const far = local(mesh, x, z, c.place.ux, c.place.uz), near = local(fine, x, z, c.place.ux, c.place.uz);
  const shade = (colour, by) => colour.map(v => Math.max(0, Math.min(255, v * by))), dyed = v => (typeof v === 'string' ? PLANKED[v] : v);
  const foot = (u, w, l, d) => { let low = Infinity; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) low = Math.min(low, land(u + i * l / 2, w + j * d / 2)); return Math.min(0, low - base) - 0.25; };
  /// Where what stands at the height y begins: on the floor hung there, or down in the land.
  const footing = (u, w, l, d, y) => { const f = c.floors.find(({ hung: h, at: [a, b, m, n], y: top }) => h && Math.abs(u - a) <= m / 2 + 0.1 && Math.abs(w - b) <= n / 2 + 0.1 && Math.abs(top - y) < 0.4); return f ? f.y - 0.1 : foot(u, w, l, d); };

  /// One of the things of the shops at (u, w), looking `deg`.
  const set = (name, u, w, deg = 0, y = 0, sx = 1, sy = 1, paint = rnd()) => { const [px, pz] = at(u, w), a = look(deg); stock.put(name, px, base + y, pz, a.ux, a.uz, sx, sy, Math.min(0.99, paint)); };
  /// A picture `wide` by `high`, its foot at y, looking `deg`.
  const hang = (name, u, w, y, wide, high, deg = 0, deep = 0.03) => { const [px, pz] = at(u, w), a = look(deg); hung.list.push(px, base + y, pz, Math.atan2(-a.uz, a.ux), wide, high, deep, hung.id(name), 0); };
  /// Boards of `step` metres laid side by side on the flat face through four points [u, y, w], running from the first to the second.
  const boards = (k, pts, out, colour, step = 0.16, mat = M.WOOD) => { const l = Math.hypot(...[0, 1, 2].map(i => pts[1][i] - pts[0][i])), d = Math.hypot(...[0, 1, 2].map(i => pts[3][i] - pts[0][i])), f = 0.4 / step; painted(k.mesh, colour, () => k.mesh.face(pts.map(([u, y, w]) => { const [px, pz] = k.at(u, w); return [px, y, pz]; }), mat, PLAIN, [c.place.ux * out[0] - c.place.uz * out[2], out[1], c.place.uz * out[0] + c.place.ux * out[2]], [[0, 0], [0, l], [d * f, l], [d * f, 0]])); };
  const both = (k, pts, out, colour, step, mat, under = 0.8) => { boards(k, pts, out, colour, step, mat); boards(k, pts.map(([u, y, w]) => [u - out[0] * 0.03, y - 0.03 * Math.abs(out[1]), w - out[2] * 0.03]), out.map(v => -v), shade(colour, under), step, mat); };
  const stop = (u0, w0, u1, w1) => posts.push(...at(u0, w0), ...at(u1, w1));
  const pole = (k, u, w, y0, y1, r, colour, lean = 0) => { const [px, pz] = at(u, w); painted(k.mesh, colour, () => k.mesh.lathe(px, pz, [[r * (1.12 + lean), y0], [r, y0 + (y1 - y0) * 0.4], [r * 0.9, y1]], 7, M.LEAD, PLAIN)); };

  // ------------------------------------------------------------------------------ the floors, and the room each of them is

  for (const f of c.floors) {
    const [u, w, l, d] = f.at, y = f.y, a = u - l / 2, b = u + l / 2, p = w - d / 2, q = w + d / 2, colour = dyed(f.colour || 'teak'), low = f.hung ? y - f.hung : foot(u, w, l, d);          // `hung`: only as thick as that, over the void, on its posts
    if (f.hung) far.box(u, w, l - 0.02, d - 0.02, low, y - 0.02, shade(colour, 0.7), M.WOOD);
    if (f.made === 'tile') {                                                 // small tiles in two colours, a border round them
      const step = f.step || 0.8, n = Math.max(1, Math.round((l - 0.8) / step)), m = Math.max(1, Math.round((d - 0.8) / step)), su = (l - 0.8) / n, sw = (d - 0.8) / m, [one, two] = f.tiles || [[214, 196, 164], [70, 122, 130]];
      far.box(u, w, l, d, low, y - 0.004, shade(one, 0.86), M.STONE);
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if ((i + j) % 2) { const u0 = a + 0.4 + i * su, w0 = p + 0.4 + j * sw; far.face([[u0, y, w0], [u0 + su, y, w0], [u0 + su, y, w0 + sw], [u0, y, w0 + sw]], [0, 1, 0], [...shade(two, 0.94 + 0.12 * rnd()), 220], M.STONE); }
    } else if (f.made === 'slab') { far.box(u, w, l, d, low, y, colour, M.STONE); }
    else {                                                                   // planks, a few of them at a time from another tree
      const n = Math.max(1, Math.round((f.across ? l : d) / 0.96)); far.sides(u, w, l, d, low, y, shade(colour, 0.72), M.WOOD);
      for (let i = 0; i < n; i++) { const tone = shade(colour, 0.92 + 0.16 * rnd()); if (f.across) { const u0 = a + i * l / n, u1 = u0 + l / n; boards(far, [[u0, y, p], [u0, y, q], [u1, y, q], [u1, y, p]], [0, 1, 0], [...tone, 230]); } else { const w0 = p + i * d / n, w1 = w0 + d / n; boards(far, [[a, y, w0], [b, y, w0], [b, y, w1], [a, y, w1]], [0, 1, 0], [...tone, 230]); } }
    }
    const [px, pz] = at(u, w), room = { at: [px, pz, c.place.ux, c.place.uz, l / 2, d / 2, f.high || 3.4], base: base + y - FLOOR, kind: f.kind || 'deck', word: f.word || c.id, name: f.name || c.name, club: c.id, keeper: null, seats: [], bars: [], plays: [], doors: [], lamps: [], folk: [], ...(f.tint ? { tint: f.tint } : {}), ...(f.reach ? { reach: f.reach } : {}), ...(f.shut ? { shut: true } : {}) };        // `tint`: the colour its lamps shine in; `shut`: walls all round and a door
    if (f.keeper) room.keeper = [...at(f.keeper[0], f.keeper[1]), look(f.keeper[2]).h];
    rooms.push(room);
  }
  const roomOf = (u, w) => { let best = -1; c.floors.forEach((f, i) => { const [a, b, l, d] = f.at; if (Math.abs(u - a) <= l / 2 && Math.abs(w - b) <= d / 2 && (best < 0 || f.y > c.floors[best].y)) best = i; }); return best; };
  const level = (u, w) => { const i = roomOf(u, w); return i < 0 ? Math.max(land(u, w) - base, -9) : c.floors[i].y; }, home = (u, w) => rooms[Math.max(0, roomOf(u, w))];

  // stairs: [u, w, wide, long, y at the foot, y at the head, the way up]
  for (const [u, w, wide, long, y0, y1, deg = 180, colour = 'teak'] of c.stairs || []) {
    const s = Math.sin(deg * Math.PI / 180), k = Math.cos(deg * Math.PI / 180), n = Math.max(2, Math.round((y1 - y0) / 0.19)), [px, pz] = at(u, w), turned = Math.abs(s) > 0.5, low = footing(u, w, turned ? long : wide, turned ? wide : long, y0), way = Math.sign(turned ? s : k);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5, y = y0 + (i + 1) * (y1 - y0) / n; far.box(u + s * t * long, w + k * t * long, turned ? long / n : wide, turned ? wide : long / n, i ? y0 + (i - 1) * (y1 - y0) / n : low, y, shade(dyed(colour), i % 2 ? 1 : 0.93), M.WOOD); }
    const foot0 = base + Math.max(y0, land(u - s * long / 2, w - k * long / 2) - base), head = base + y1, one = way > 0 ? [foot0, head] : [head, foot0];
    ramps.push([px, pz, c.place.ux, c.place.uz, (turned ? long : wide) / 2, (turned ? wide : long) / 2, ...(turned ? [one[0], one[1], one[0], one[1]] : [one[0], one[0], one[1], one[1]])]);
  }

  // ------------------------------------------------------------------------------ the water

  for (const p of c.pools || []) {
    const ring = clubCurve(p.ring, p.round ?? 4), y = p.y, area = signedArea(ring), way = area > 0 ? 1 : -1, n = ring.length;
    const outer = d => ring.map((q, i) => { const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] + (b[1] - a[1]) / l * d * way, q[1] - (b[0] - a[0]) / l * d * way]; }), rim = outer(p.rim || 0.42), lip = outer(-0.02), stone = p.stone || [206, 194, 170];
    mesh.cap(ring.map(q => at(...q)), y + 0.02, M.POOL, PLAIN);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, out = [rim[i][0] - ring[i][0], 0, rim[i][1] - ring[i][1]], tone = shade(stone, 0.93 + 0.14 * rnd());
      far.face([[lip[i][0], y + 0.075, lip[i][1]], [lip[j][0], y + 0.075, lip[j][1]], [rim[j][0], y + 0.075, rim[j][1]], [rim[i][0], y + 0.075, rim[i][1]]], [0, 1, 0], [...tone, 230], M.STONE);
      far.face([[lip[i][0], y - 0.05, lip[i][1]], [lip[j][0], y - 0.05, lip[j][1]], [lip[j][0], y + 0.075, lip[j][1]], [lip[i][0], y + 0.075, lip[i][1]]], [-out[0], 0, -out[2]], shade(p.tiles || [92, 168, 176], 0.9 + 0.2 * rnd()), M.LEAD);
      far.face([[rim[i][0], y - 0.4, rim[i][1]], [rim[j][0], y - 0.4, rim[j][1]], [rim[j][0], y + 0.075, rim[j][1]], [rim[i][0], y + 0.075, rim[i][1]]], out, shade(stone, 0.8), M.STONE);
    }
    for (const [u, w, hl, hw, deg = 90] of p.swim) { const a = look(deg - 90), [px, pz] = at(u, w); pools.push(px, pz, a.ux, a.uz, hl, hw, base + y + 0.02); }
  }

  // ------------------------------------------------------------------------------ walls: [u0, w0, u1, w1, foot, top, how it is made, its colour], or a colour alone for plaster and then its arches

  for (const [u0, w0, u1, w1, y0, y1, how, ...rest] of c.walls || []) {
    const [made, tint, more] = Array.isArray(how) ? ['plaster', how, rest[0]] : [how, ...rest];
    const l = Math.hypot(u1 - u0, w1 - w0), du = (u1 - u0) / l, dw = (w1 - w0) / l, on = s => [u0 + du * s, w0 + dw * s], out = [-dw, 0, du], low = made === 'net' ? y0 : Math.min(y0, footing((u0 + u1) / 2, (w0 + w1) / 2, Math.abs(u1 - u0), Math.abs(w1 - w0), y0));
    const pane = (k, s0, s1, a, b, colour, mat, step) => { const [p0, q0] = on(s0), [p1, q1] = on(s1), t = 0.05; for (const e of [1, -1]) { const pts = [[p0, a, q0], [p0, b, q0], [p1, b, q1], [p1, a, q1]].map(([u, y, w]) => [u + out[0] * t * e, y, w + out[2] * t * e]); boards(k, pts, [out[0] * e, 0, out[2] * e], colour, step || 0.16, mat); } boards(k, [[p0 + out[0] * t, b, q0 + out[2] * t], [p1 + out[0] * t, b, q1 + out[2] * t], [p1 - out[0] * t, b, q1 - out[2] * t], [p0 - out[0] * t, b, q0 - out[2] * t]], [0, 1, 0], shade(colour, 1.05), 0.4, M.LEAD); };
    if (made === 'boats') for (let s = 0; s < l - 0.05;) { const wide = Math.min(l - s, 0.24 + 0.34 * rnd()), top = y1 + (rnd() - 0.5) * 0.16; pane(far, s, s + wide - 0.012, low, top, shade(of(DRIFTED), 0.85 + 0.3 * rnd()), M.WOOD, 0.13); s += wide; }
    else if (made === 'cane') { pane(far, 0, l, low, y1, dyed(tint || 'bambu'), M.WOOD, 0.07); for (const y of [y0 + 0.35, (y0 + y1) / 2, y1 - 0.2]) for (const e of [1, -1]) { const [p0, q0] = on(0), [p1, q1] = on(l); boards(near, [[p0, y, q0], [p1, y, q1], [p1, y + 0.07, q1], [p0, y + 0.07, q0]].map(([u, v, w]) => [u + out[0] * 0.075 * e, v, w + out[2] * 0.075 * e]), [out[0] * e, 0, out[2] * e], shade(dyed(tint || 'bambu'), 0.72), 0.4, M.LEAD); } }
    else if (made === 'drift') { for (let s = 0.08; s < l; s += 0.17 + 0.1 * rnd()) { const [u, w] = on(s), [px, pz] = at(u, w), h = y1 - 0.45 * rnd(), r = 0.035 + 0.035 * rnd(), g = land(u, w) - base; fine.tint = shade(of([[176, 160, 136], [150, 132, 110], [196, 182, 160], [128, 110, 92]]), 0.9 + 0.2 * rnd()); fine.lathe(px, pz, [[r, g - 0.1], [r * 1.15, g + h * 0.5], [r * 0.5, g + h]], 5, M.LEAD, PLAIN); fine.tint = null; }
      for (const y of [0.4, 1.0]) { const [p0, q0] = on(0), [p1, q1] = on(l); for (const e of [1, -1]) boards(near, [[p0, y, q0], [p1, y, q1], [p1, y + 0.05, q1], [p0, y + 0.05, q0]].map(([u, v, w]) => [u + out[0] * 0.06 * e, v + (u === p0 ? land(p0, q0) : land(p1, q1)) - base, w + out[2] * 0.06 * e]), [out[0] * e, 0, out[2] * e], [120, 102, 82], 0.4, M.LEAD); } }
    else if (made === 'rail') { const n = Math.max(1, Math.round(l / 1.5)); for (let i = 0; i <= n; i++) { const [u, w] = on(i * l / n); pole(near, u, w, y0, y1 + 0.06 * rnd(), 0.045, dyed(tint || 'old')); } for (const y of [y1 - 0.06, (y0 + y1) / 2]) { const [p0, q0] = on(0), [p1, q1] = on(l); for (const e of [1, -1]) boards(near, [[p0, y, q0], [p1, y, q1], [p1, y + 0.07, q1], [p0, y + 0.07, q0]].map(([u, v, w]) => [u + out[0] * 0.04 * e, v, w + out[2] * 0.04 * e]), [out[0] * e, 0, out[2] * e], dyed(tint || 'old'), 0.4, M.WOOD); boards(near, [[p0, y + 0.07, q0], [p1, y + 0.07, q1], [p1, y + 0.07, q1], [p0, y + 0.07, q0]].map(([u, v, w], i) => [u + out[0] * (i > 1 ? 0.045 : -0.045), v, w + out[2] * (i > 1 ? 0.045 : -0.045)]), [0, 1, 0], shade(dyed(tint || 'old'), 1.08), 0.4, M.WOOD); } }
    else {                                                                   // plaster, with arches through it: `more` is where, how wide, how high
      const t = 0.14, holes = (more || []).slice().sort((a, b) => a[0] - b[0]), colour = dyed(tint), clean = [...colour.slice(0, 3), 215];
      const slab = (s0, s1, a, b) => { if (s1 - s0 < 0.02 || b - a < 0.02) return; const [p0, q0] = on(s0), [p1, q1] = on(s1); for (const e of [1, -1]) far.face([[p0, a, q0], [p1, a, q1], [p1, b, q1], [p0, b, q0]].map(([u, y, w]) => [u + out[0] * t * e, y, w + out[2] * t * e]), [out[0] * e, 0, out[2] * e], clean, M.FLAT); };
      let from = 0;
      for (const [s, wide, high, sill = 0] of holes) {                       // with a sill it is a window: filled below, and nobody walks through it
        const r = wide / 2, spring = high - r, n = 10; slab(from, s - r, low, y1); from = s + r; if (y0 + sill > low + 0.03) { slab(s - r, s + r, low, y0 + sill); const [p0, q0] = on(s - r), [p1, q1] = on(s + r); far.face([[p0 + out[0] * 0.2, y0 + sill, q0 + out[2] * 0.2], [p1 + out[0] * 0.2, y0 + sill, q1 + out[2] * 0.2], [p1 - out[0] * 0.2, y0 + sill, q1 - out[2] * 0.2], [p0 - out[0] * 0.2, y0 + sill, q0 - out[2] * 0.2]], [0, 1, 0], shade(colour, 1.16), M.FLAT); }
        for (let i = 0; i < n; i++) { const a = Math.PI * (1 - i / n), b = Math.PI * (1 - (i + 1) / n), sa = s + Math.cos(a) * r, sb = s + Math.cos(b) * r, ya = y0 + spring + Math.sin(a) * r, yb = y0 + spring + Math.sin(b) * r, [p0, q0] = on(sa), [p1, q1] = on(sb);
          for (const e of [1, -1]) far.face([[p0, ya, q0], [p1, yb, q1], [p1, y1, q1], [p0, y1, q0]].map(([u, y, w]) => [u + out[0] * t * e, y, w + out[2] * t * e]), [out[0] * e, 0, out[2] * e], clean, M.FLAT);
          far.face([[p0 + out[0] * t, ya, q0 + out[2] * t], [p1 + out[0] * t, yb, q1 + out[2] * t], [p1 - out[0] * t, yb, q1 - out[2] * t], [p0 - out[0] * t, ya, q0 - out[2] * t]], [0, -1, 0], shade(colour, 1.1), M.FLAT); }
        for (const e of [-1, 1]) { const [p, q] = on(s + e * r); far.face([[p + out[0] * t, low, q + out[2] * t], [p - out[0] * t, low, q - out[2] * t], [p - out[0] * t, y0 + spring, q - out[2] * t], [p + out[0] * t, y0 + spring, q + out[2] * t]], [-du * e, 0, -dw * e], shade(colour, 1.1), M.FLAT); }
      }
      slab(from, l, low, y1);
      const [p0, q0] = on(-0.06), [p1, q1] = on(l + 0.06); far.face([[p0 + out[0] * 0.2, y1, q0 + out[2] * 0.2], [p1 + out[0] * 0.2, y1, q1 + out[2] * 0.2], [p1 - out[0] * 0.2, y1, q1 - out[2] * 0.2], [p0 - out[0] * 0.2, y1, q0 - out[2] * 0.2]], [0, 1, 0], shade(colour, 1.16), M.FLAT); for (const e of [1, -1]) far.face([[p0, y1 - 0.12, q0], [p1, y1 - 0.12, q1], [p1, y1, q1], [p0, y1, q0]].map(([u, y, w]) => [u + out[0] * 0.2 * e, y, w + out[2] * 0.2 * e]), [out[0] * e, 0, out[2] * e], shade(colour, 1.16), M.FLAT);
      for (const s of [0, l]) { const [p, q] = on(s), e = s ? 1 : -1; far.face([[p + out[0] * t, low, q + out[2] * t], [p - out[0] * t, low, q - out[2] * t], [p - out[0] * t, y1, q - out[2] * t], [p + out[0] * t, y1, q + out[2] * t]], [du * e, 0, dw * e], clean, M.FLAT); }
      from = 0; for (const [s, wide, , sill] of holes) { if (sill > 0.5) continue; if (s - wide / 2 > from + 0.1) stop(...on(from), ...on(s - wide / 2)); from = s + wide / 2; } if (l > from + 0.1) stop(...on(from), ...on(l));
      continue;
    }
    if (made !== 'net') stop(u0, w0, u1, w1);
  }

  // ------------------------------------------------------------------------------ what holds the roofs, and the roofs

  for (const [u, w, y0, y1, r = 0.11, colour = 'old'] of c.posts || []) { const g = Math.min(y0, footing(u, w, 0.3, 0.3, y0)); pole(far, u, w, g, y1, r, shade(dyed(colour), 0.9 + 0.2 * rnd()), 0.1 * rnd()); const [px, pz] = at(u, w); posts.push(px - r, pz, px + r, pz); }
  // what holds a floor over the void: beams from one point to another, into the rock
  for (const [u0, w0, y0, u1, w1, y1, r = 0.14, colour = 'dark'] of c.struts || []) { const [a, b] = [[u0, w0, y0], [u1, w1, y1]].map(([u, w, y]) => { const [px, pz] = at(u, w); return [px, y, pz]; }); painted(far.mesh, shade(dyed(colour), 0.9 + 0.2 * rnd()), () => tube(far.mesh, a, b, r, r, 6, M.LEAD, PLAIN)); }
  // a roof counts along its ridge (p) and across it (q); the ridge runs along u, or along w when the plan says so
  for (const { at: [u, w, l, d], y, rise = 1.4, ridge = null, over = 0.7, made = 'thatch', colour = null, fringe = 0.3, along = 'u' } of c.roofs || []) {
    const turn = along === 'w' ? ([p, v, q]) => [-q, v, p] : v => v, P = v => { const [p, h, q] = turn(v); return [u + p, h, w + q]; };
    const skin = (pts, out, tone, mat) => far.face(pts.map(P), turn(out), tone, mat), plank = (pts, out, tone, step, mat) => boards(far, pts.map(P), turn(out), tone, step, mat);
    const bar = (p, q, long, wide, y0, y1, tone, mat = M.WOOD) => { const [a, , b] = P([p, 0, q]); if (along === 'w') far.box(a, b, wide, long, y0, y1, tone, mat); else far.box(a, b, long, wide, y0, y1, tone, mat); };
    const laid = (pts, out, tone, mat, uv) => painted(mesh, tone, () => mesh.face(pts.map(v => { const [a, h, b] = P(v), [px, pz] = at(a, b); return [px, h, pz]; }), mat, PLAIN, (([a, h, b]) => [c.place.ux * a - c.place.uz * b, h, c.place.uz * a + c.place.ux * b])(turn(out)), uv));
    const a = l / 2 + over, b = d / 2 + over, mat = made === 'thatch' ? M.THATCH : M.WOOD, tone = dyed(colour) || (made === 'thatch' ? [168, 138, 92] : [142, 128, 112]), step = made === 'thatch' ? 0.4 : 0.22;
    if (made === 'vault') {                                                  // bent bamboo under a white skin, open at both ends
      const n = 12, arc = k => { const t = Math.PI * k / n; return [y + Math.sin(t) * rise, -Math.cos(t) * b]; }, ribs = Math.max(2, Math.round(l / 2.6));
      for (let k = 0; k < n; k++) {
        const [y0, q0] = arc(k), [y1, q1] = arc(k + 1), m = (q0 + q1) / 2, out = [0, Math.abs(q1 - q0), Math.sign(m) * Math.abs(y1 - y0)];
        skin([[-a, y0, q0], [a, y0, q0], [a, y1, q1], [-a, y1, q1]], out, [...tone.slice(0, 3), 215], M.FLAT); plank([[-a, y0 - 0.05, q0], [a, y0 - 0.05, q0], [a, y1 - 0.05, q1], [-a, y1 - 0.05, q1]], out.map(v => -v), [206, 176, 118, 215], 0.09);
        for (let i = 0; i <= ribs; i++) { const p = -l / 2 + i * l / ribs, low = (v, q) => [v - 0.24, q * 0.98]; for (const e of [-1, 1]) skin([[p + e * 0.07, y0 - 0.02, q0], [p + e * 0.07, y1 - 0.02, q1], [p + e * 0.07, ...low(y1, q1)], [p + e * 0.07, ...low(y0, q0)]], [e, 0, 0], [168, 134, 82], M.LEAD); skin([[p - 0.07, ...low(y0, q0)], [p + 0.07, ...low(y0, q0)], [p + 0.07, ...low(y1, q1)], [p - 0.07, ...low(y1, q1)]], out.map(v => -v), [150, 118, 70], M.LEAD); }
        for (const e of [-1, 1]) skin([[e * a, y0, q0], [e * a, y1, q1], [e * a, y1 - 0.3, q1 * 0.975], [e * a, y0 - 0.3, q0 * 0.975]], [e, 0, 0], [226, 206, 160], M.LEAD);
      }
      continue;
    }
    if (made === 'flat') {                                                   // boards on beams, a flat roof over them
      bar(0, 0, l, d, y, y + 0.2, tone, M.STONE); plank([[-l / 2, y - 0.01, -d / 2], [l / 2, y - 0.01, -d / 2], [l / 2, y - 0.01, d / 2], [-l / 2, y - 0.01, d / 2]], [0, -1, 0], [176, 140, 98], 0.2); const n = Math.max(2, Math.round(l / 1.15));
      for (let i = 0; i <= n; i++) { const p = -l / 2 + 0.12 + i * (l - 0.24) / n; for (const e of [-1, 1]) skin([[p + e * 0.09, y, -d / 2], [p + e * 0.09, y, d / 2], [p + e * 0.09, y - 0.22, d / 2], [p + e * 0.09, y - 0.22, -d / 2]], [e, 0, 0], [112, 78, 52], M.LEAD); skin([[p - 0.09, y - 0.22, -d / 2], [p + 0.09, y - 0.22, -d / 2], [p + 0.09, y - 0.22, d / 2], [p - 0.09, y - 0.22, d / 2]], [0, -1, 0], [96, 66, 44], M.LEAD); }
      continue;
    }
    const long = ridge ?? Math.max(0, l - d) / 2, top = y + rise, E = [[-a, y, -b], [a, y, -b], [a, y, b], [-a, y, b]], R = [[-long, top, 0], [long, top, 0]];
    const sides = [[[E[0], E[1], R[1], R[0]], [0, 1, -0.6]], [[E[2], E[3], R[0], R[1]], [0, 1, 0.6]], [[E[1], E[2], R[1]], [0.6, 1, 0]], [[E[3], E[0], R[0]], [-0.6, 1, 0]]];
    for (const [pts, out] of sides) {
      const low = pts[0], next = pts[1], run = Math.hypot(next[0] - low[0], next[2] - low[2]), way = [(next[0] - low[0]) / run, (next[2] - low[2]) / run], uv = pts.map(p => { const s = (p[0] - low[0]) * way[0] + (p[2] - low[2]) * way[1], side = Math.abs((p[0] - low[0]) * way[1] - (p[2] - low[2]) * way[0]), up = Math.hypot(side, p[1] - low[1]); return made === 'thatch' ? [s, up] : [up * 0.4 / step, s]; });
      laid(pts.map(([p, v, q]) => [p, v - 0.14, q]), out.map(v => -v), shade(made === 'thatch' ? [150, 122, 82] : [168, 138, 98], 0.85), mat, uv);
      const left = pts[3] || pts[2], right = pts[2], rows = Math.max(3, Math.round(Math.hypot(left[1] - low[1], left[0] - low[0], left[2] - low[2]) / (made === 'thatch' ? 0.9 : 0.6))), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), edge = made === 'thatch' ? 0.09 : 0.05;
      for (let k = 0; k < rows; k++) {                                       // laid in courses, each a little over the one below, no two of the same tone
        const t0 = k / rows, t1 = (k + 1) / rows, a0 = mix(low, left, t0), b0 = mix(next, right, t0), a1 = mix(low, left, t1), b1 = mix(next, right, t1), wide = Math.hypot(b0[0] - a0[0], b0[2] - a0[2]), up = Math.hypot(a1[1] - a0[1], a1[0] - a0[0], a1[2] - a0[2]), own = shade(tone, 0.9 + 0.17 * rnd()), lift = v => [v[0], v[1] + edge, v[2]], s = 7 * k;
        laid([lift(a0), lift(b0), b1, a1], out, own, mat, made === 'thatch' ? [[s, 0], [s + wide, 0], [s + wide, up], [s, up]] : [[s, 0], [s, wide], [s + up * 0.4 / step, wide], [s + up * 0.4 / step, 0]]);
        if (k) plank([a0, b0, lift(b0), lift(a0)], [out[0], 0, out[2]], shade(own, 0.62), 0.4, M.LEAD);
      }
      const o = [Math.sign(out[0]) * 0.02, Math.sign(out[2]) * 0.02]; plank([[low[0], low[1] - fringe, low[2]], [next[0], next[1] - fringe, next[2]], [next[0] + o[0], next[1] + 0.02, next[2] + o[1]], [low[0] + o[0], low[1] + 0.02, low[2] + o[1]]], [out[0], 0, out[2]], shade(tone, 0.8), made === 'thatch' ? 0.1 : 0.4, mat); plank([[low[0], low[1] - fringe, low[2]], [next[0], next[1] - fringe, next[2]], [next[0], next[1], next[2]], [low[0], low[1], low[2]]], [-out[0], 0, -out[2]], shade(tone, 0.55), 0.1, mat);
    }
    for (const e of [-1, 1]) { bar(0, e * d / 2, l, 0.14, y - 0.2, y - 0.02, dyed('dark')); bar(e * l / 2, 0, 0.14, d, y - 0.2, y - 0.02, dyed('dark')); } bar(0, 0, long * 2 + 0.3, 0.16, top - 0.34, top - 0.14, dyed('dark'));
  }
  // solid things: [u, w, long, deep, foot, top, colour, of what]
  for (const [u, w, l, d, y0, y1, colour, mat = 'FLAT', body] of c.blocks || []) { far.box(u, w, l, d, y0, y1, dyed(colour), M[mat]); if (body !== 0 && y0 < 0.9 + level(u, w) && y1 > 0.5) for (const [p, q, r, s] of [[-l, -d, l, -d], [l, -d, l, d], [l, d, -l, d], [-l, d, -l, -d]]) stop(u + p / 2, w + q / 2, u + r / 2, w + s / 2); }

  // ------------------------------------------------------------------------------ what stands about, what hangs, who is there

  const seat = (u, w, deg) => { const r = home(u, w); r.seats.push([...at(u, w), look(deg).h]); };
  for (const [name, u, w, deg = 0, y = null, sx = 1, sy = 1, paint] of c.things || []) {
    const s = Math.sin(deg * Math.PI / 180), k = Math.cos(deg * Math.PI / 180), foot = y === null ? level(u, w) : y; set(name, u, w, deg, foot, sx, sy, paint);
    // a thing's own x runs towards (k, -s) in the plan and its front towards (s, k)
    if (name === 'dingdong') hang('c:' + GAMES[Math.floor((paint ?? 0) * 4) % 4], u + s * 0.045, w + k * 0.045, foot + 0.985, 0.58, 0.5, deg, 0.012);
    if (name === 'capit') set('cakar', u, w, deg, foot, sx, sy, paint);
    if (name === 'meja_kafe') for (const e of [-1, 1]) seat(u + e * 0.62 * k, w - e * 0.62 * s, deg - e * 90);
    if (name === 'meja_panjang' || name === 'meja_warna') for (const p of [-0.48, 0.48]) for (const e of [-1, 1]) seat(u + p * k + e * 0.68 * s, w - p * s + e * 0.68 * k, deg + (e > 0 ? 180 : 0));
  }
  // rows of the same: [name, from u, w, to u, w, how many, looking, y, stretched, painted]
  for (const [name, u0, w0, u1, w1, n, deg = 0, y = null, sx = 1, sy = 1, paint] of c.rows || []) for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5, u = u0 + (u1 - u0) * t, w = w0 + (w1 - w0) * t; set(name, u, w, deg, y === null ? level(u, w) : y, sx, sy, paint); }
  // what is hung from one point to another, a length of it at a time: [name, how long one is, u, w, y, u, w, y, how much it sags]
  for (const [name, unit, u0, w0, y0, u1, w1, y1, sag = 0.5] of c.lines || []) {
    const l = Math.hypot(u1 - u0, w1 - w0), n = Math.max(1, Math.round(l / unit)), deg = Math.atan2(-(w1 - w0), u1 - u0) * 180 / Math.PI, drop = t => y0 + (y1 - y0) * t - sag * 4 * t * (1 - t);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; set(name, u0 + (u1 - u0) * t, w0 + (w1 - w0) * t, deg, drop(t), l / n / unit, 1); }
  }
  for (const [name, u, w, y, wide, high, deg, deep] of c.boards || []) hang(name, u, w, y, wide, high, deg, deep);
  for (const [u, w, y, tint] of c.lamps || []) home(u, w).lamps.push([...at(u, w), y - (home(u, w).base - base), ...(tint ? [tint] : [])]);
  for (const line of c.bars || []) for (let i = 0; i + 1 < line.length; i++) stop(...line[i], ...line[i + 1]);
  for (const [what, u, w, deg, p = u, q = w] of c.plays || []) home(u, w).plays.push([what, ...at(u, w), look(deg).h, ...at(p, q)]);
  for (const { kind, hours, people } of c.folk || []) { const list = people.map(([u, w, deg, more]) => { const [px, pz] = at(u, w); return { x: px, z: pz, h: look(deg).h, ...more }; }); home(people[0][0], people[0][1]).folk.push({ kind, x: list[0].x, z: list[0].z, people: list, ...(hours ? { hours } : {}) }); }
  for (const [u, w, size = 1, type = 7] of c.palms || []) { const [px, pz] = at(u, w); trees.push(px, ground ? ground(px, pz) : 0, pz, size, rnd() * 6.28, type, rnd()); }
  return { rooms, ramps };
}
