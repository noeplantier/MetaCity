// The monuments of the island: the statues of its crossroads and its squares, for the Island Story. Where they stand, on what and how
// large is data (data/monuments.json, written like the plans of clubs.json: floors, stairs, blocks, pools); what is sculpted is in
// assets/monuments (tools/make_monuments.mjs), each work once from near and once from afar. Part of the geometry worker: what the
// clubs have is built by them (clubhouse.js), and the works are set on it here, in meshes of their own.

/// What each mark of a work is (tools/monument-figures.mjs): its skin, its cloth, its hair, its ornaments, its hollows, its water.
const MADE_OF = ['stone', 'cloth', 'hair', 'gold', 'dark', 'water'];
/// How a monument is finished: a colour for each mark, and what it is, as the shader knows it (M.WORK): 0 stone, 1 paint, 2 bronze, 3 copper, 4 gold.
const FINISH = {
  andesite: { stone: [150, 146, 136, 0], cloth: [158, 153, 142, 0], hair: [126, 122, 114, 0], gold: [164, 158, 145, 0], dark: [100, 97, 91, 0], water: [142, 139, 131, 0] },
  paras: { stone: [176, 164, 142, 0], cloth: [184, 172, 150, 0], hair: [150, 139, 119, 0], gold: [190, 178, 155, 0], dark: [128, 117, 100, 0], water: [168, 157, 137, 0] },
  white: { stone: [226, 222, 212, 1], cloth: [232, 229, 220, 1], hair: [204, 200, 190, 1], gold: [222, 214, 196, 1], dark: [150, 146, 138, 1], water: [214, 214, 208, 1] },
  bronze: { stone: [112, 84, 56, 2], cloth: [120, 92, 62, 2], hair: [82, 64, 46, 2], gold: [150, 116, 70, 2], dark: [70, 54, 38, 2], water: [100, 82, 60, 2] },
  copper: { stone: [128, 166, 149, 3], cloth: [136, 174, 156, 3], hair: [112, 148, 134, 3], gold: [206, 164, 72, 4], dark: [70, 100, 92, 3], water: [130, 166, 152, 3] },
  painted: { stone: [214, 172, 134, 1], cloth: [236, 232, 224, 1], hair: [44, 38, 34, 1], gold: [212, 170, 66, 4], dark: [52, 40, 34, 1], water: [90, 140, 158, 1] },
  candi: { stone: [150, 142, 128, 0], cloth: [158, 150, 136, 0], hair: [120, 113, 102, 0], gold: [206, 166, 74, 4], dark: [38, 35, 32, 0], water: [150, 142, 128, 0] },
};

/// One of the two skins of a work (sculpt.mjs, packed), put into `mesh`: its middle at [x, y, z], `k` times its size and `tall` times that
/// upwards, its front where (ux, uz) has its own x run.
function setWork(mesh, data, [x, y, z], ux, uz, k, tall, tones) {
  const d = new DataView(data.buffer, data.byteOffset, data.byteLength), n = d.getUint32(0, true), m = d.getUint32(4, true), lo = [0, 1, 2].map(i => d.getFloat32(8 + i * 4, true)), size = [0, 1, 2].map(i => (d.getFloat32(20 + i * 4, true) - lo[i]) / 65535), first = mesh.n, kinds = MADE_OF.map(name => tones[name]), info = { seed: 0, style: 0, cols: 0, flags: 0 };
  for (let i = 0, o = 32; i < n; i++, o += 10) {
    const a = (lo[0] + d.getUint16(o, true) * size[0]) * k, b = (lo[1] + d.getUint16(o + 2, true) * size[1]) * k * tall, c = (lo[2] + d.getUint16(o + 4, true) * size[2]) * k, na = d.getInt8(o + 6), nb = d.getInt8(o + 7) / tall, nc = d.getInt8(o + 8), l = Math.hypot(na, nb, nc) || 1, last = d.getUint8(o + 9), tone = kinds[last >> 5];
    info.style = last >> 5; info.flags = tone[3]; mesh.tint = tone.length > 3 ? [tone[0], tone[1], tone[2], 255] : tone;
    mesh.vertex(x + ux * a - uz * c, y + b, z + uz * a + ux * c, (ux * na - uz * nc) / l, nb / l, (uz * na + ux * nc) / l, M.WORK, (last & 31) / 31 * 50, b, info);        // u: how much of the sky it sees, baked; v: how high on the work
  }
  mesh.tint = null;
  for (let i = 0, o = 32 + n * 10; i < m; i += 3, o += 6) mesh.index.push(first + d.getUint16(o, true), first + d.getUint16(o + 2, true), first + d.getUint16(o + 4, true));
}

/// Builds the monument `c`. `kit`: what clubHouse takes, and `works`: the files its works are in, by their names. Answers what clubHouse does, and
/// `skins`: [{ near, far, reach, seen }], two meshes of which one is drawn, by how far one stands.
function monument(c, kit) {
  const { ground, works, posts, mesh } = kit, { at, look } = c.place; let from = -Infinity;
  for (let i = 0; i < 9; i++) { const a = i * Math.PI / 4, r = i < 8 ? c.foot || 3 : 0; from = Math.max(from, ground ? ground(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r) : 0); }
  const made = clubHouse(c, { ...kit, from }), skins = [], far = local(mesh, c.x, c.z, c.place.ux, c.place.uz); mesh.base = kit.fine.base = c.base;
  // drums: [u, w, radius at the foot, foot, radius at the top, top, sides, colour, of what, whether one walks into it]
  for (const [u, w, r0, y0, r1, y1, sides = 24, colour = [170, 160, 142], mat = 'STONE', solid = y1 - y0 > 0.5] of c.drums || []) {
    const [px, pz] = at(u, w), ring = Array.from({ length: sides }, (_, i) => { const a = (i + 0.5) / sides * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; }), on = ([p, q], r) => at(u + p * r, w + q * r), low = Math.min(y0, (ground ? Math.min(...ring.map(p => ground(...on(p, r0)))) : 0) - c.base);
    painted(mesh, colour, () => { ring.forEach((p, i) => { const q = ring[(i + 1) % sides], [a, b, e, f] = [on(p, r0), on(q, r0), on(q, r1), on(p, r1)], mid = on([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]); mesh.face([[a[0], y0 > 0.2 ? y0 : low, a[1]], [b[0], y0 > 0.2 ? y0 : low, b[1]], [e[0], y1, e[1]], [f[0], y1, f[1]]], M[mat], PLAIN, [mid[0] - px, (r0 - r1) / Math.max(0.1, y1 - y0), mid[1] - pz], [[i * l, 0], [(i + 1) * l, 0], [(i + 1) * l, y1 - y0], [i * l, y1 - y0]]); });
      mesh.cap(ring.map(p => on(p, r1)), y1, M[mat], PLAIN); });
    if (solid && y0 < 1) for (let i = 0; i < sides; i += Math.max(1, Math.round(sides / 12))) posts.push(...on(ring[i], r0), ...on(ring[(i + Math.max(1, Math.round(sides / 12))) % sides], r0));
  }
  // nobody wades into a fountain
  for (const p of (c.pools || []).filter(p => !p.open)) { const ring = clubCurve(p.ring, p.round ?? 4), step = Math.max(1, Math.floor(ring.length / 24)); for (let i = 0; i < ring.length; i += step) posts.push(...at(...ring[i]), ...at(...ring[Math.min(i + step, ring.length) % ring.length])); }
  // the lines nobody walks through, beyond those of its blocks: [u, w, u, w]
  for (const [u0, w0, u1, w1] of c.fence || []) posts.push(...at(u0, w0), ...at(u1, w1));
  const near = new Mesh(), away = new Mesh(); near.base = away.base = c.base; let most = 0;
  for (const { work, at: [u, y, w], turn = 0, size = 1, tall = 1, made: finish = c.finish } of c.works) {
    const file = works?.[work]; if (!file) continue; const bytes = new Uint8Array(file), long = new DataView(file).getUint32(4, true), [px, pz] = at(u, w), { ux, uz } = look(turn), tones = { ...FINISH[finish] || FINISH.andesite };
    setWork(near, bytes.subarray(8, 8 + long), [px, y, pz], ux, uz, size, tall, tones); setWork(away, bytes.subarray(8 + long + (-long & 3)), [px, y, pz], ux, uz, size, tall, tones); most = Math.max(most, size);
  }
  if (near.n) { for (let i = 0; i < 3; i++) { near.min[i] = away.min[i] = Math.min(near.min[i], away.min[i]); near.max[i] = away.max[i] = Math.max(near.max[i], away.max[i]); } skins.push({ near, far: away, reach: 28 + most * 15, seen: c.seen || 900 }); }       // the same box for both: one of them is always there
  return { ...made, skins };
}

if (typeof module !== 'undefined') module.exports = { FINISH, MADE_OF };
