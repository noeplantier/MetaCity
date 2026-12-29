// The car parks of the island, for the Island Story: the ground one parks on, its painted bays, the shelters over the scooters,
// the way in and the way out. Their plans are data (data/parkings.json); they stand on real ground that OpenStreetMap draws as a
// car park, or beside a busy street, under signs of our own. Part of the geometry worker, like clubhouse.js, which builds what a
// car park has in common with the great places: posts, walls, roofs, boards, palms, whatever stands about.
//
// A plan counts in metres as those of clubhouse.js do, but nothing here has a floor: everything follows the land, slope and all.
// A bay is [x, z, dx, dz, what for]: where the middle of what parks there stands, which way its nose points, 0 for a scooter,
// 1 for a car, 2 for a van or a small bus.

/// Long and wide, metres, of the bays painted for each: a scooter, a car, a van.
const PARK_BAY = { m: [2.0, 0.78], c: [5.0, 2.5], b: [6.4, 3.1] }, PARK_BAY_OF = { m: 0, c: 1, b: 2 };
/// What the ground is made of (the kinds of worker.js: G).
const PARK_GROUND = { asphalt: 22, paving: 18, dirt: 23, sand: 9 }, PAINT_KIND = 20;

/// Everything of the plan `c` that counts from the ground is put at the height the land has there.
function parkPlan(c, rise) {
  const up = (list, at, ys) => (list || []).map(v => { const o = v.slice(), h = rise(...at(v)); for (const i of ys) if (typeof o[i] === 'number') o[i] += h; return o; }), first = v => [v[0], v[1]], second = v => [v[1], v[2]];
  return { ...c, floors: [], stairs: [], pools: [], lamps: [], folk: [], plays: [],
    // a fence along a slope goes down it a panel at a time
    walls: (c.walls || []).flatMap(([u0, w0, u1, w1, y0, y1, ...how]) => { const l = Math.hypot(u1 - u0, w1 - w0), n = Math.max(1, Math.round(l / 5)), out = []; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, at = t => [u0 + (u1 - u0) * t, w0 + (w1 - w0) * t], h = (rise(...at(a)) + rise(...at(b))) / 2; out.push([...at(a), ...at(b), y0 + h, y1 + h, ...how]); } return out; }),
    posts: up(c.posts, first, [2, 3]), blocks: up(c.blocks, first, [4, 5]), boards: up(c.boards, second, [3]),
    roofs: (c.roofs || []).map(r => ({ ...r, y: r.y + rise(r.at[0], r.at[1]) })), lines: (c.lines || []).map(([name, unit, u0, w0, y0, u1, w1, y1, sag]) => [name, unit, u0, w0, y0 + rise(u0, w0), u1, w1, y1 + rise(u1, w1), sag]) };
}

/// The bays of a plan, in its own metres: [{ kind, u, w, deg }]. A row is [kind, u, w, u, w, how many, which way the noses point].
function parkBays(c) {
  return (c.bays || []).flatMap(([kind, u0, w0, u1, w1, n, deg]) => Array.from({ length: n }, (_, i) => { const t = n > 1 ? i / (n - 1) : 0.5; return { kind, u: u0 + (u1 - u0) * t, w: w0 + (w1 - w0) * t, deg }; }));
}

/// What is painted on the ground: rings in the plan's metres. A line on either side of each bay, one along the noses of a row, arrows, the letters of its lane.
function parkPaint(c) {
  const out = [], strip = (u0, w0, u1, w1, wide = 0.1) => { const l = Math.hypot(u1 - u0, w1 - w0) || 1, a = -(w1 - w0) / l * wide / 2, b = (u1 - u0) / l * wide / 2; out.push([[u0 + a, w0 + b], [u1 + a, w1 + b], [u1 - a, w1 - b], [u0 - a, w0 - b]]); };
  for (const [kind, u0, w0, u1, w1, n, deg] of c.bays || []) {
    const s = Math.sin(deg * Math.PI / 180), k = Math.cos(deg * Math.PI / 180), [long, wide] = PARK_BAY[kind], l = Math.hypot(u1 - u0, w1 - w0) || 1, du = (u1 - u0) / l, dw = (w1 - w0) / l, step = n > 1 ? l / (n - 1) : wide, each = kind === 'm' ? 4 : 1;
    const at = (along, deep) => [u0 + du * along + s * deep, w0 + dw * along + k * deep];
    for (let i = 0; i <= n; i += each) strip(...at((i - 0.5) * step, -long / 2), ...at((i - 0.5) * step, long / 2), kind === 'm' ? 0.07 : 0.1); if (kind === 'm') strip(...at(-0.5 * step, -long / 2), ...at((n - 0.5) * step, -long / 2), 0.07);
    strip(...at(-0.5 * step, long / 2), ...at((n - 0.5) * step, long / 2), kind === 'm' ? 0.07 : 0.1);
  }
  for (const [u, w, deg, size = 1] of c.arrows || []) {
    const s = Math.sin(deg * Math.PI / 180), k = Math.cos(deg * Math.PI / 180), P = (a, b) => [u + (k * a + s * b) * size, w + (-s * a + k * b) * size]; out.push([P(-0.08, -1.1), P(0.08, -1.1), P(0.08, 0.35), P(-0.08, 0.35)], [P(-0.34, 0.3), P(0.34, 0.3), P(0, 1.15)]);
  }
  for (const [u, w, long, deep, n = 6] of c.hatch || []) for (let i = 0; i < n; i++) { const a = u - long / 2 + (i + 0.5) * long / n, lean = Math.min(deep, long / n) * 0.5; strip(a - lean, w - deep / 2, a + lean, w + deep / 2, 0.14); }          // nobody stops there
  return out;
}

/// The ways from the street into it, over the verge: outlines in the world. A drive of the plan is [u, how wide]; each of its two
/// sides runs from the front to where the carriageway begins (`half(road)`: half its width), however askew the street.
function parkDrives(c, roads, half) {
  const { at } = c.place, front = c.half[1], near = roads.filter(r => r.kind > 0 && r.kind < 8 && r.points.some((p, i) => { const q = r.points[i + 1]; return q && alongLine(p, q, c.x, c.z) < c.half[0] + front + 30; }));
  const reach = u => { for (let w = front; w < front + 14; w += 0.25) { const [x, z] = at(u, w); if (near.some(r => r.points.some((p, i) => { const q = r.points[i + 1]; return q && alongLine(p, q, x, z) < half(r) - 0.3; }))) return w; } return front; };
  return (c.drives || []).flatMap(([u, wide]) => { const n = Math.max(1, Math.round(wide / 3)), top = Array.from({ length: n + 1 }, (_, i) => { const v = u + wide / 2 - i * wide / n; return [v, reach(v)]; }); return top.some(p => p[1] > front) ? [[[u - wide / 2, front - 0.3], [u + wide / 2, front - 0.3], ...top].map(p => at(...p))] : []; });
}
/// Metres from (x, z) to the line from p to q.
function alongLine(p, q, x, z) { const dx = q[0] - p[0], dz = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z); }

/// Builds the car park `c` with the tools of clubHouse. Answers { lot }: what the game needs to know of it, in the world.
function parkYard(c, kit) {
  const { ground } = kit, { at, look } = c.place, land = (u, w) => (ground ? ground(...at(u, w)) : 0), base = land(0, 0), rise = (u, w) => land(u, w) - base;
  clubHouse(parkPlan(c, rise), { ...kit, from: base });
  const bays = []; for (const { kind, u, w, deg } of parkBays(c)) { const a = look(deg), [x, z] = at(u, w); bays.push(x, z, Math.sin(a.h), -Math.cos(a.h), PARK_BAY_OF[kind]); }
  return { lot: { id: c.id, name: c.name, rate: c.rate, full: c.full, bays,
    gates: (c.gates || []).map(([way, u, w, deg, long = 3.6]) => { const a = look(deg), [x, z] = at(u, w); return { way, x, z, y: ground ? ground(x, z) : 0, ux: a.ux, uz: a.uz, long }; }),
    ring: c.paved[0].map(p => at(...p)), lamps: (c.lamps || []).map(([u, w, y]) => { const [x, z] = at(u, w); return [x, (ground ? ground(x, z) : 0) + y, z, y > 3.5 ? 13 : 5.5]; }),          // a mast lights the bays, a tube under a roof what is under it
    posts: (c.minders || []).map(([u, w, deg]) => { const [x, z] = at(u, w); return { x, z, h: look(deg).h }; }) } };
}
