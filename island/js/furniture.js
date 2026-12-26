// What stands on each city's pavements, built into the district's tiles: its own post boxes,
// kiosks, hydrants, vending machines or offerings, and the signals at its crossings.
// Loaded into the geometry worker; `kit` is the worker's: { tube, painted, M, ROAD_WIDTH, random }.

const GREEN_PARIS = [38, 74, 56], RED_LONDON = [186, 24, 30];

/// Leaves in `furnish.signals` where the signals stand, for traffic.js to light: per signal the junction it guards
/// (x, z), the way its street leaves it (dx, dz), how far back the traffic must stop, and where
/// the red, amber and green lenses are (x, y, z each).
function furnish(tiles, tileAt, roads, junctions, free, ground, city, kit) {
  const { tube, painted, M, ROAD_WIDTH, random, props, posts } = kit;
  const drawn = [];                                  // with `posts`: each tile drawn in, and where it stood before, to find what is in the way
  const signals = [];
  const info = { seed: 0, style: 0, flags: 0 };
  const rnd = dice(4177);                                    // country.js
  const pick = list => list[Math.floor(rnd() * list.length)];

  const settle = () => { for (const [mesh, from] of drawn.splice(0)) feet(mesh, from, posts); };

  /// Draws at (x, z) in a frame of its own: u along the street, w towards the roadway.
  const spot = (x, z, ux, uz, wx, wz) => {
    const mesh = tiles[tileAt(x, z)];
    mesh.base = ground ? ground(x, z) : 0;
    mesh.tint = null;
    if (posts) { settle(); drawn.push([mesh, mesh.index.length]); }
    const at = (u, w) => [x + ux * u + wx * w, z + uz * u + wz * w];
    const P = (u, y, w) => { const [px, pz] = at(u, w); return [px, y, pz]; };
    const box = (u, w, long, wide, y0, y1, colour, mat = M.LEAD) =>
      painted(mesh, colour, () => mesh.box(...at(u, w), long, wide, y0, y1, mat, info, ux, uz));
    const bar = (a, b, r0, r1, sides, colour, mat = M.LEAD) => painted(mesh, colour, () => tube(mesh, P(...a), P(...b), r0, r1, sides, mat, info));
    const turned = (u, w, profile, sides, colour, mat = M.LEAD) =>
      painted(mesh, colour, () => mesh.lathe(...at(u, w), profile, sides, mat, info));
    /// A flat panel facing the roadway (or away from it, `side` -1).
    const panel = (u0, u1, y0, y1, w, colour, side = 1, mat = M.LEAD) =>
      painted(mesh, colour, () => mesh.face([P(u0, y0, w), P(u1, y0, w), P(u1, y1, w), P(u0, y1, w)], mat, info, [wx * side, 0, wz * side]));
    return { mesh, at, P, box, bar, turned, panel };
  };

  const bench = s => {
    for (const u of [-0.75, 0.75]) s.box(u, 0, 0.08, 0.55, 0, 0.45, [52, 56, 60]);
    for (const w of [-0.16, 0.02, 0.2]) s.box(0, w, 1.8, 0.13, 0.45, 0.5, [150, 100, 58]);
    for (const y of [0.62, 0.8]) s.box(0, -0.27, 1.8, 0.05, y, y + 0.12, [150, 100, 58]);
  };

  const korea = city === 'seoul' || city === 'busan';
  const ITEMS = {
    kpost(s) {                                        // the red Korean post box on its stand
      s.box(0, 0, 0.1, 0.1, 0, 0.6, [150, 150, 156], M.STEEL);
      s.box(0, 0, 0.5, 0.44, 0.6, 1.5, [214, 40, 36]);
      s.box(0, 0, 0.56, 0.5, 1.5, 1.58, [214, 40, 36]);
      s.panel(-0.18, 0.18, 1.05, 1.15, 0.225, [22, 22, 24]);
      s.panel(-0.14, 0.14, 0.72, 0.96, 0.225, [244, 196, 40]);
    },
    ddareungi(s) {                                    // a bike-share dock: a rail and its green bicycles
      s.box(0, 0, 4.2, 0.4, 0, 0.12, [70, 74, 80], M.STONE);
      for (let k = 0; k < 3; k++) {
        const u = -1.0 + k * 1.0, green = [38, 170, 120];
        for (const du of [-0.42, 0.42]) s.bar([u + du, 0.35, -0.03], [u + du, 0.35, 0.03], 0.33, 0.33, 8, [30, 32, 36]);   // the wheels, as thin discs
        s.bar([u - 0.42, 0.35, 0], [u, 0.62, 0], 0.03, 0.03, 4, green);              // frame
        s.bar([u, 0.62, 0], [u + 0.42, 0.35, 0], 0.03, 0.03, 4, green);
        s.bar([u - 0.42, 0.35, 0], [u + 0.2, 0.7, 0], 0.03, 0.03, 4, green);
        s.bar([u + 0.2, 0.7, 0], [u + 0.36, 0.98, 0], 0.025, 0.025, 4, [40, 40, 44]);
        s.box(u - 0.3, 0, 0.55, 0.28, 0.72, 0.82, [40, 40, 44]);                    // the basket and the saddle
        s.box(u + 0.42, 0, 0.3, 0.34, 0.72, 0.9, green);
      }
    },
    phone(s) {                                        // the red kiosk, its crown and glazing
      s.box(0, 0, 0.96, 0.96, 0, 0.18, [60, 60, 64]);
      s.box(0, 0, 0.9, 0.9, 0.18, 2.35, RED_LONDON);
      for (const side of [1, -1]) {
        for (let k = 0; k < 6; k++) {
          s.panel(-0.3, -0.02, 0.45 + k * 0.27, 0.66 + k * 0.27, 0.46 * side, [150, 178, 190], side, M.STEEL);
          s.panel(0.02, 0.3, 0.45 + k * 0.27, 0.66 + k * 0.27, 0.46 * side, [150, 178, 190], side, M.STEEL);
        }
        s.panel(-0.3, 0.3, 2.1, 2.26, 0.462 * side, [236, 232, 220], side);
      }
      s.turned(0, 0, [[0.62, 2.35], [0.5, 2.52], [0.26, 2.66], [0.02, 2.72]], 8, RED_LONDON);
    },
    pillar(s) {
      s.turned(0, 0, [[0.29, 0], [0.29, 0.2]], 10, [28, 28, 30]);
      s.turned(0, 0, [[0.28, 0.2], [0.28, 1.42]], 10, RED_LONDON);
      s.turned(0, 0, [[0.34, 1.42], [0.34, 1.5], [0.22, 1.64], [0.02, 1.7]], 10, RED_LONDON);
      s.panel(-0.13, 0.13, 1.16, 1.22, 0.285, [20, 20, 22]);
    },
    busstop(s) {
      s.bar([0, 0, 0], [0, 3, 0], 0.05, 0.05, 6, [70, 72, 78]);
      s.box(0, 0, 0.55, 0.08, 2.5, 3.05, city === 'london' ? RED_LONDON : city === 'paris' ? [40, 130, 90] : korea ? pick([[34, 96, 196], [34, 96, 196], [46, 158, 80]]) : [34, 90, 170]);
      s.box(0, 0.05, 0.4, 0.02, 2.68, 2.86, [240, 240, 236]);
      for (const u of [-1.6, 1.6]) s.bar([u, 0, -0.9], [u, 2.4, -0.9], 0.05, 0.05, 4, [90, 94, 100]);    // the shelter
      s.box(0, -0.6, 3.6, 1.1, 2.4, 2.5, [70, 74, 82]);
      s.panel(-1.55, 1.55, 0.4, 2.2, -0.92, [170, 200, 214], 1, M.STEEL);
    },
    morris(s) {                                       // the Paris advertising column
      s.turned(0, 0, [[0.66, 0], [0.62, 0.35]], 12, GREEN_PARIS);
      s.turned(0, 0, [[0.54, 0.35], [0.54, 2.85]], 12, pick([[222, 200, 160], [200, 70, 60], [60, 110, 170], [236, 228, 210]]), M.STONE);
      for (const y of [1.3, 2.1]) s.turned(0, 0, [[0.552, y], [0.552, y + 0.34]], 12, pick([[40, 40, 48], [220, 170, 40], [160, 40, 90]]), M.STONE);
      s.turned(0, 0, [[0.56, 2.85], [0.74, 2.95], [0.74, 3.1], [0.6, 3.14]], 12, GREEN_PARIS);
      s.turned(0, 0, [[0.6, 3.14], [0.5, 3.5], [0.2, 3.8], [0.05, 3.9], [0.04, 4.25]], 12, GREEN_PARIS);
    },
    wallace(s) {                                      // the green drinking fountain and its four figures
      s.box(0, 0, 0.8, 0.8, 0, 0.3, GREEN_PARIS);
      s.turned(0, 0, [[0.34, 0.3], [0.22, 0.55], [0.3, 0.95]], 8, GREEN_PARIS);
      for (const [u, w] of [[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]]) s.turned(u, w, [[0.09, 0.95], [0.05, 1.3], [0.08, 1.6], [0.05, 1.85]], 6, GREEN_PARIS);
      s.turned(0, 0, [[0.36, 1.85], [0.36, 1.98], [0.28, 2.2], [0.14, 2.36], [0.03, 2.62]], 8, GREEN_PARIS);
    },
    kiosk(s) {
      s.turned(0, 0, [[1.25, 0], [1.25, 2.5]], 8, GREEN_PARIS);
      for (let k = 0; k < 5; k++) s.panel(-0.9 + k * 0.37, -0.6 + k * 0.37, 1, 1.7, 1.2, pick([[220, 60, 60], [240, 220, 90], [70, 120, 200], [240, 240, 236]]));
      s.turned(0, 0, [[1.6, 2.5], [1.55, 2.68], [1, 3.05], [0.35, 3.35], [0.05, 3.75]], 8, GREEN_PARIS);
    },
    hydrant(s) {
      const colour = pick([[232, 180, 30], [190, 44, 36], [46, 50, 58]]);
      s.turned(0, 0, [[0.2, 0], [0.2, 0.08], [0.14, 0.1], [0.14, 0.62], [0.19, 0.64], [0.19, 0.7], [0.1, 0.82], [0.02, 0.86]], 8, colour);
      s.bar([-0.22, 0.45, 0], [0.22, 0.45, 0], 0.075, 0.075, 6, colour);
      s.bar([0, 0.4, 0], [0, 0.4, 0.22], 0.1, 0.1, 6, [200, 204, 210], M.STEEL);
    },
    mailbox(s) {
      for (const u of [-0.24, 0.24]) s.box(u, 0, 0.07, 0.45, 0, 0.25, [24, 40, 90]);
      s.box(0, 0, 0.6, 0.55, 0.25, 1.05, [30, 62, 140]);
      s.bar([-0.3, 1.05, 0], [0.3, 1.05, 0], 0.27, 0.27, 10, [30, 62, 140]);
      s.panel(-0.2, 0.2, 0.7, 0.92, 0.28, [236, 236, 232]);
    },
    subway(s) {                                       // the railed stairwell and its green globes
      s.box(0, 0, 3.6, 1.7, 0, 0.03, [26, 28, 32], M.STONE);
      const rail = [34, 110, 62];
      for (let u = -1.8; u <= 1.81; u += 0.45) for (const w of [-0.85, 0.85]) s.bar([u, 0, w], [u, 1.05, w], 0.025, 0.025, 4, rail);
      for (const w of [-0.85, 0.85]) s.bar([-1.8, 1.05, w], [1.8, 1.05, w], 0.045, 0.045, 4, rail);
      for (const w of [-0.85, 0.85]) {
        s.bar([1.8, 0, w], [1.8, 2.4, w], 0.05, 0.05, 6, rail);
        s.turned(1.8, w, [[0.04, 2.4], [0.2, 2.52], [0.22, 2.64], [0.16, 2.76], [0.02, 2.82]], 8, [90, 220, 140]);
      }
    },
    cart(s) {                                         // a street vendor's cart under its umbrella
      s.box(0, 0, 1.8, 0.9, 0.35, 1.15, [196, 200, 206], M.STEEL);
      for (const u of [-0.65, 0.65]) for (const w of [-0.46, 0.46]) s.bar([u, 0.24, w - 0.04], [u, 0.24, w + 0.04], 0.24, 0.24, 10, [24, 24, 26]);
      s.bar([0, 1.15, 0], [0, 2.3, 0], 0.03, 0.03, 4, [90, 90, 96]);
      s.turned(0, 0, [[1.25, 2.15], [0.7, 2.42], [0.04, 2.6]], 10, pick([[226, 190, 40], [200, 50, 44], [36, 90, 180]]));
    },
    vending(s) {                                      // a row of drink machines, lit fronts and cans
      const count = 2 + Math.floor(rnd() * 2);
      for (let n = 0; n < count; n++) {
        const u = (n - (count - 1) / 2) * 1.02;
        s.box(u, 0, 0.98, 0.7, 0, 1.85, pick([[236, 238, 240], [196, 30, 36], [30, 80, 170], [236, 238, 240]]));
        s.panel(u - 0.4, u + 0.4, 0.75, 1.72, 0.36, [228, 240, 250], 1, M.STEEL);
        for (let row = 0; row < 3; row++) {
          for (let k = 0; k < 5; k++) {
            s.panel(u - 0.35 + k * 0.145, u - 0.26 + k * 0.145, 0.88 + row * 0.28, 1.08 + row * 0.28, 0.368, pick([[200, 40, 40], [40, 120, 60], [230, 180, 40], [40, 70, 160], [90, 50, 30]]));
          }
        }
        s.panel(u - 0.32, u + 0.32, 0.18, 0.42, 0.36, [26, 28, 32]);
      }
    },
    jpost(s) {
      s.box(0, 0, 0.14, 0.14, 0, 0.55, [120, 26, 28]);
      s.box(0, 0, 0.62, 0.45, 0.55, 1.35, [204, 36, 34]);
      s.box(0, 0, 0.68, 0.5, 1.35, 1.42, [204, 36, 34]);
      for (const u of [-0.14, 0.14]) s.panel(u - 0.11, u + 0.11, 1.12, 1.18, 0.23, [22, 22, 24]);
    },
    shrine(s) {                                       // a family altar under black thatch
      s.box(0, 0, 0.9, 0.9, 0, 0.55, [168, 120, 96], M.STONE);
      s.box(0, 0, 0.6, 0.6, 0.55, 1.25, [150, 108, 88], M.STONE);
      for (const [u, w] of [[-0.24, -0.24], [0.24, -0.24], [0.24, 0.24], [-0.24, 0.24]]) s.bar([u, 1.25, w], [u, 1.75, w], 0.035, 0.035, 4, [130, 80, 40]);
      s.box(0, 0, 0.3, 0.3, 1.25, 1.5, [236, 196, 60]);                                  // the cloth
      s.turned(0, 0, [[0.58, 1.75], [0.34, 2.05], [0.12, 2.35], [0.03, 2.55]], 4, [44, 36, 30], M.STONE);
      s.box(0, 0.62, 0.22, 0.22, 0, 0.04, [120, 160, 70]);                               // canang
      s.box(0.03, 0.62, 0.08, 0.08, 0.04, 0.08, [240, 130, 40]);
    },
    penjor(s) {                                       // the tall bowed bamboo of the festivals
      const bend = [[0, 0, 0], [0, 2.6, 0], [0, 4.8, 0.15], [0, 6.2, 0.7], [0, 6.8, 1.6], [0, 6.6, 2.5], [0, 5.9, 3.1]];
      for (let i = 0; i + 1 < bend.length; i++) s.bar(bend[i], bend[i + 1], 0.11 - i * 0.012, 0.098 - i * 0.012, 5, [196, 170, 90]);
      for (let i = 2; i < bend.length; i++) {
        const [u, y, w] = bend[i];
        const leaf = i % 2 ? [236, 214, 110] : [236, 238, 222];           // young palm leaf
        for (const side of [-0.2, 0.2]) s.bar([u, y, w], [u + side, y - 0.7, w], 0.14, 0.02, 4, leaf);
      }
      s.turned(0, 3.1, [[0.02, 5.2], [0.16, 5.45], [0.02, 5.9]], 6, [240, 200, 60]);
    },
    bench,
  };
  // repeated names set how common each thing is
  const times = (name, n) => Array(n).fill(name);
  const MIX = {
    london: [...times('bench', 7), ...times('busstop', 3), 'phone', 'pillar'],
    paris: [...times('bench', 7), ...times('busstop', 3), 'morris', 'morris', 'kiosk', 'wallace'],
    newyork: [...times('hydrant', 6), ...times('busstop', 2), 'mailbox', 'subway', 'cart'],
    tokyo: [...times('vending', 6), ...times('bench', 2), ...times('busstop', 2), 'jpost'],
    seoul: [...times('bench', 3), ...times('busstop', 3), 'vending', 'ddareungi', 'kpost'],
    busan: [...times('bench', 4), ...times('busstop', 3), 'kpost'],
    denpasar: [...times('penjor', 2), ...times('shrine', 2), 'cart'],
  }[city];
  if (!MIX) return;

  // along the pavements, one thing every so often, on alternate sides
  const bali = city === 'denpasar';
  const BALI_COPIES = { penjor: 'penjor', shrine: 'altar', cart: 'vendor' };     // the island.js shapes that stand in for them
  const CART_UMBRELLAS = [3, 0, 1];                                              // yellow, red, blue of the BRIGHT paints
  let count = 0;
  let docks = 0;
  for (const r of roads) {
    if (r.kind < (bali ? 1 : 2) || r.kind > 5) continue;
    rnd.on(r.key || 0);
    let carry = 8 + rnd() * 20, side = rnd() < 0.5 ? 1 : -1;
    for (let i = 0; i + 1 < r.points.length && count < 700; i++) {
      const a = r.points[i], b = r.points[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.1) continue;
      const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
      for (; carry < l; carry += (bali ? 24 : 38) + rnd() * 24, side = -side) {
        let name = pick(MIX);
        if (name === 'busstop' && r.kind < 3) name = 'bench';   // no buses down the lanes
        if (name === 'ddareungi' && docks++ >= 16) name = 'bench';   // a few dozen stations in a whole city
        const off = ROAD_WIDTH[r.kind] / 2 + (name === 'subway' || name === 'kiosk' ? 2 : 1.15);
        const x = a[0] + dx * carry - dz * side * off, z = a[1] + dz * carry + dx * side * off;
        if (!free(x, z, name === 'subway' || name === 'kiosk' ? 1 : 0.1)) continue;
        if (bali && props && BALI_COPIES[name]) {                   // seen only from close by: copies, not meshes
          const paint = name === 'cart' ? (CART_UMBRELLAS[Math.floor(rnd() * CART_UMBRELLAS.length)] + 0.5) / 6 : 0;
          props.on(BALI_COPIES[name], x, z, -dx * side, -dz * side, 1, 1, paint);     // their z axis is towards the roadway
        } else ITEMS[name](spot(x, z, dx, dz, dz * side, -dx * side));
        count++;
      }
      carry -= l;
    }
  }

  // Tokyo, Korea and Bali still string their power overhead: concrete poles and the wires between them
  if (city === 'tokyo' || korea || bali) {
    let poles = 0;
    for (const r of roads) {
      if (r.kind < 1 || r.kind > 3) continue;
      let carry = 6, last = null;
      for (let i = 0; i + 1 < r.points.length && poles < (korea ? 260 : 500); i++) {
        const a = r.points[i], b = r.points[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 0.1) continue;
        const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, off = ROAD_WIDTH[r.kind] / 2 + 0.25;
        for (; carry < l; carry += 28) {
          const x = a[0] + dx * carry - dz * off, z = a[1] + dz * carry + dx * off;
          if (!free(x, z, -0.3)) { last = null; continue; }
          const s = spot(x, z, dx, dz, dz, -dx);
          s.bar([0, 0, 0], [0, 10.5, 0], 0.17, 0.12, 6, [156, 154, 146], M.STONE);
          for (const y of [9.4, 10.1]) s.bar([0, y, -0.7], [0, y, 0.7], 0.05, 0.05, 4, [80, 78, 74]);
          if (poles % 3 === 0) s.turned(0, -0.34, [[0.02, 7.6], [0.26, 7.66], [0.26, 8.4], [0.02, 8.46]], 8, [130, 134, 140]);
          const tops = [[-0.65, 10.15], [0.65, 10.15], [0, 9.45]].map(([w, y]) => s.P(0, y + s.mesh.base, w));
          if (last && Math.hypot(tops[0][0] - last[0][0], tops[0][2] - last[0][2]) < 40) {
            painted(s.mesh, [40, 40, 44], () => {
              tops.forEach((top, k) => {
                const sag = [(top[0] + last[k][0]) / 2, (top[1] + last[k][1]) / 2 - 0.35, (top[2] + last[k][2]) / 2];
                const low = p => [p[0], p[1] - s.mesh.base, p[2]];
                tube(s.mesh, low(last[k]), low(sag), 0.018, 0.018, 3, M.LEAD, info);
                tube(s.mesh, low(sag), low(top), 0.018, 0.018, 3, M.LEAD, info);
              });
            });
          }
          last = tops;
          poles++;
        }
        carry -= l;
      }
    }
  }

  // signals where the crossings are, facing the traffic that must stop
  const left = city === 'london' || city === 'tokyo';
  for (const [n, { centre, dx, dz, width, node, back }] of junctions.entries()) {
    if (n >= 260) break;
    const s0 = left ? -1 : 1;
    // the kerb on the approaching driver's side; (dx, dz) points away from the junction
    const x = centre[0] + dz * s0 * (width / 2 + 0.7) + dx * 2.2, z = centre[1] - dx * s0 * (width / 2 + 0.7) + dz * 2.2;
    if (!free(x, z, -0.3)) continue;
    const s = spot(x, z, -dz * s0, dx * s0, dx, dz);        // u: over the road, w: towards the driver
    // the lenses stay dark here; traffic.js lights whichever one is on, and the cars obey it
    const lamp = (u, y, colour) => s.panel(u - 0.11, u + 0.11, y - 0.11, y + 0.11, 0.19, colour);
    const lamps = [[62, 20, 18], [64, 52, 16], [14, 44, 32]], lens = [];
    if (city === 'tokyo' || korea) {                    // Japan and Korea hang them level, out over the lane
      s.bar([0, 0, 0], [0, 5.6, 0], 0.09, 0.08, 6, [150, 154, 160], M.STEEL);
      s.bar([0, 5.45, 0], [2.6, 5.45, 0], 0.05, 0.05, 4, [150, 154, 160], M.STEEL);
      s.box(2.2, 0.02, 1.2, 0.3, 5.14, 5.5, [180, 184, 190]);
      [2, 1, 0].forEach((c, k) => { lamp(1.84 + k * 0.36, 5.32, lamps[c]); lens[c] = [1.84 + k * 0.36, 5.32]; });
    } else {
      const hung = city === 'newyork', u = hung ? 2.4 : 0, y = hung ? 4.9 : 2.7;
      const body = hung ? [224, 174, 30] : [34, 36, 40];
      s.bar([0, 0, 0], [0, hung ? 5.9 : 2.75, 0], 0.08, 0.07, 6, hung ? [60, 62, 66] : body);
      if (hung) s.bar([0, 5.85, 0], [2.6, 5.85, 0], 0.05, 0.05, 4, [60, 62, 66]);
      s.box(u, 0.02, 0.36, 0.3, y, y + 0.95, body);
      lamps.forEach((c, k) => { lamp(u, y + 0.79 - k * 0.3, c); lens[k] = [u, y + 0.79 - k * 0.3]; });
    }
    signals.push(node[0], node[1], dx, dz, back, ...lens.flatMap(([u, y]) => { const [px, , pz] = s.P(u, y, 0.2); return [px, s.mesh.base + y, pz]; }));
  }
  settle();
  furnish.signals = signals;
}
