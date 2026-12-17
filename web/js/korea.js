// Seoul's and Busan's monuments, drawn by hand: landmark codes 60 to 68. tools/build_web_data.py says which
// building of which district each one stands for; worker.js adds them to LANDMARKS. The shapes are typical
// ones, not surveyed: the outline gives the place, the size and the way a building faces.
'use strict';

const KOREAN_GRANITE = [201, 199, 193];

/// The axes of a hall that faces south: u runs west to east, w towards its front, whichever way the outline's
/// long side runs. `wide` is its extent along u, `deep` along w.
function koreanFrame(box) {
  let { ux, uz } = box, wide = box.len, deep = box.wid;
  if (Math.abs(uz) > Math.abs(ux)) { [ux, uz] = [-uz, ux]; [wide, deep] = [deep, wide]; }
  if (ux < 0) { ux = -ux; uz = -uz; }
  return { cx: box.cx, cz: box.cz, ux, uz, wide, deep, at: (u, w) => [box.cx + ux * u - uz * w, box.cz + uz * u + ux * w] };
}

/// A tiled roof tier: eaves of len x wid at y rise to a top of tlen x twid (a ridge when twid is 0). The corners
/// are swept up and out and each side dips between them, as on a Korean hall.
function koreanRoof(mesh, f, y, len, wid, tlen, twid, rise, flare, info, mat = M.TEMPLE_ROOF) {
  const a = len / 2 + flare * 0.6, c = wid / 2 + flare * 0.6, ta = tlen / 2, tc = twid / 2;
  const walk = [[-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0]];     // corner, middle, corner...
  const eave = walk.map(([i, j], k) => { const [x, z] = f.at(i * (i && j ? a : len / 2), j * (i && j ? c : wid / 2)); return [x, y + (i && j ? flare : 0), z]; });
  const top = walk.map(([i, j]) => { const [x, z] = f.at(i * ta, j * tc); return [x, y + rise, z]; });
  for (let k = 0; k < 8; k++) {
    const n = (k + 1) % 8;
    const l = Math.hypot(eave[n][0] - eave[k][0], eave[n][2] - eave[k][2]);
    const s = Math.hypot(top[k][0] - eave[k][0], top[k][1] - eave[k][1], top[k][2] - eave[k][2]);
    const mx = (eave[k][0] + eave[n][0]) / 2 - f.cx, mz = (eave[k][2] + eave[n][2]) / 2 - f.cz;
    mesh.face([eave[k], eave[n], top[n], top[k]], mat, info, [mx, 0.8 * Math.hypot(mx, mz), mz], [[0, 0], [l, 0], [l, s], [0, s]]);
  }
  if (twid > 0.2) mesh.face([top[0], top[2], top[4], top[6]], mat, info, [0, 1, 0]);
}

/// The ridge's cap and the tall ornaments at its two ends.
function koreanRidge(mesh, f, y, len, info) {
  mesh.box(f.cx, f.cz, len, 0.9, y, y + 0.9, M.TEMPLE_ROOF, info, f.ux, f.uz);
  for (const s of [-1, 1]) {
    const [x, z] = f.at(s * (len / 2 + 0.1), 0);
    mesh.box(x, z, 1.3, 1.1, y, y + 2.1, M.TEMPLE_ROOF, info, f.ux, f.uz);
  }
}

/// A flight of stone steps going south from w0, between heights y0 and y1.
function koreanSteps(mesh, f, u, w0, width, y0, y1, count, info) {
  painted(mesh, KOREAN_GRANITE, () => {
    for (let k = 0; k < count; k++) {
      const top = y1 - (k + 1) * (y1 - y0) / (count + 1);
      mesh.box(...f.at(u, w0 + 0.7 * (k + 0.5)), width, 0.7, y0, top, M.STONE, info, f.ux, f.uz);
    }
  });
}

/// A rounded-top opening drawn as a dark panel on a wall's face, `at` metres from the centre of the building.
function koreanArch(mesh, f, u, w, width, spring, crown, info, way) {
  const pts = [[-width / 2, 0], [-width / 2, spring]];
  for (let k = 1; k < 8; k++) pts.push([-Math.cos(k / 8 * Math.PI) * width / 2, spring + Math.sin(k / 8 * Math.PI) * (crown - spring)]);
  pts.push([width / 2, spring], [width / 2, 0]);
  const face = pts.map(([du, y]) => { const [x, z] = f.at(u + du, w); return [x, y, z]; });
  const [nx, nz] = [-f.uz * way, f.ux * way];
  mesh.face(face, M.METAL, info, [nx, 0, nz]);
}

const KOREA_LANDMARKS = {
  60(mesh, b, info) {           // Geunjeongjeon: the throne hall of Gyeongbokgung, two tiled roofs on two terraces
    const f = koreanFrame(b.box), W = f.wide, D = f.deep, hall = { ...info, style: STYLE.government };
    painted(mesh, KOREAN_GRANITE, () => {
      mesh.box(f.cx, f.cz, W + 22, D + 19, 0, 1.3, M.STONE, hall, f.ux, f.uz);
      mesh.box(f.cx, f.cz, W + 12, D + 10, 1.3, 2.9, M.STONE, hall, f.ux, f.uz);
      parapet(mesh, rect(f.cx, f.cz, W + 11, D + 9, f.ux, f.uz), 2.9, 0.9, hall);
    });
    koreanSteps(mesh, f, 0, (D + 19) / 2, 9, 0, 1.3, 3, hall);
    koreanSteps(mesh, f, 0, (D + 10) / 2, 7, 1.3, 2.9, 4, hall);
    mesh.walls(rect(f.cx, f.cz, W - 7, D - 6, f.ux, f.uz), 2.9, 9.1, M.VERMILION, hall);
    koreanRoof(mesh, f, 9.1, W + 2, D + 2, W * 0.7, D * 0.68, 4.2, 0.9, hall);
    mesh.walls(rect(f.cx, f.cz, W * 0.7, D * 0.68, f.ux, f.uz), 13.3, 16.7, M.VERMILION, hall);
    koreanRoof(mesh, f, 16.7, W * 0.95, D * 0.93, W * 0.5, 0, 5.4, 1.3, hall);
    koreanRidge(mesh, f, 22.0, W * 0.5, hall);
  },

  61(mesh, b, info) {           // Gyeonghoeru: the banqueting pavilion, a hall on 48 stone pillars
    const f = koreanFrame(b.box), W = Math.min(f.wide, 37), D = Math.min(f.deep, 31), hall = { ...info, style: STYLE.government };
    painted(mesh, KOREAN_GRANITE, () => {
      mesh.box(f.cx, f.cz, W + 3, D + 3, 0, 0.7, M.STONE, hall, f.ux, f.uz);
      for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 6; j++) {
          const u = (i - 3.5) * (W - 6) / 7, w = (j - 2.5) * (D - 6) / 5;
          const outer = i === 0 || i === 7 || j === 0 || j === 5;
          mesh.box(...f.at(u, w), outer ? 1.1 : 0.9, outer ? 1.1 : 0.9, 0.7, 4.6, M.STONE, hall, f.ux, f.uz);
        }
      }
    });
    mesh.box(f.cx, f.cz, W - 1, D - 1, 4.6, 5.2, M.WOOD, hall, f.ux, f.uz);
    mesh.walls(rect(f.cx, f.cz, W - 2.2, D - 2.2, f.ux, f.uz), 5.2, 6.2, M.WOOD, hall);
    mesh.walls(rect(f.cx, f.cz, W - 6, D - 6, f.ux, f.uz), 5.2, 9.8, M.VERMILION, hall);
    koreanRoof(mesh, f, 9.8, W, D, W * 0.45, 0, 6.8, 1.3, hall);
    koreanRidge(mesh, f, 16.4, W * 0.45, hall);
  },

  62(mesh, b, info) {           // Gwanghwamun: the main gate, a two-storey timber pavilion on a granite base with three arches
    const f = koreanFrame(b.box), gate = { ...info, style: STYLE.government };
    const half = 6.3;
    painted(mesh, KOREAN_GRANITE, () => {
      mesh.box(f.cx, f.cz, 35, 12.6, 0, 5.8, M.STONE, gate, f.ux, f.uz);
      for (const s of [-1, 1]) mesh.box(...f.at(s * 21.2, 0), 7.4, 3.6, 0, 3.4, M.STONE, gate, f.ux, f.uz);      // the wall to either side
    });
    for (const way of [1, -1]) {
      koreanArch(mesh, f, 0, way * (half + 0.04), 5.0, 3.6, 5.0, gate, way);
      for (const s of [-1, 1]) koreanArch(mesh, f, s * 10, way * (half + 0.04), 3.6, 2.6, 3.8, gate, way);
    }
    mesh.walls(rect(...f.at(0, 0), 19.6, 8.6, f.ux, f.uz), 5.8, 9.2, M.VERMILION, gate);
    koreanRoof(mesh, f, 9.2, 25, 14, 17.6, 7.6, 1.8, 0.5, gate);
    mesh.walls(rect(...f.at(0, 0), 17.6, 7.6, f.ux, f.uz), 11.0, 14.4, M.VERMILION, gate);
    koreanRoof(mesh, f, 14.4, 24.5, 13.6, 9, 0, 5.2, 1.3, gate);
    koreanRidge(mesh, f, 19.4, 9, gate);
  },

  63(mesh, b, info) {           // the main hall of Jogyesa: one wide tiled roof on a granite terrace
    const f = koreanFrame(b.box), W = f.wide, D = f.deep, hall = { ...info, style: STYLE.government };
    painted(mesh, KOREAN_GRANITE, () => mesh.box(f.cx, f.cz, W + 6, D + 6, 0, 2.9, M.STONE, hall, f.ux, f.uz));
    koreanSteps(mesh, f, 0, (D + 6) / 2, 6, 0, 2.9, 4, hall);
    mesh.walls(rect(f.cx, f.cz, W - 6, D - 5, f.ux, f.uz), 2.9, 9.4, M.VERMILION, hall);
    koreanRoof(mesh, f, 9.4, W + 0.5, D + 0.5, W * 0.5, 0, 6.6, 1.1, hall);
    koreanRidge(mesh, f, 16.0, W * 0.5, hall);
  },

  64(mesh, b, info) {           // Myeongdong Cathedral: red brick Gothic; its bell tower is a building of its own (code 68)
    const { ring, box } = b, brick = [166, 98, 80], slate = [84, 90, 98];
    let { ux, uz } = box;
    const along = p => (p[0] - box.cx) * ux + (p[1] - box.cz) * uz, across = p => -(p[0] - box.cx) * uz + (p[1] - box.cz) * ux;
    const reach = way => {          // how wide the outline is near one end: narrow at the tower, wide round the apse
      let lo = Infinity, hi = -Infinity;
      for (const p of ring) if (way * along(p) > box.len / 2 - 9) { lo = Math.min(lo, across(p)); hi = Math.max(hi, across(p)); }
      return hi - lo;
    };
    if (reach(1) < reach(-1)) { ux = -ux; uz = -uz; }                      // the tower is at -u
    const at = (u, w) => [box.cx + ux * u - uz * w, box.cz + uz * u + ux * w];
    const church = { ...info, style: STYLE.government };
    const tw = box.len * 0.187, ap = box.len * 0.267, body = box.len - tw - ap, uc = (tw - ap) / 2;
    const wid = box.wid, nave = wid * 0.5;
    const apse = oriented(Array.from({ length: 7 }, (_, k) => {          // a half oval closing the body at +u
      const t = (-90 + k * 30) * Math.PI / 180;
      return at(uc + body / 2 + ap * Math.cos(t), wid / 2 * 0.96 * Math.sin(t));
    }));
    painted(mesh, brick, () => {
      const hull = rect(...at(uc, 0), body, wid, ux, uz);
      mesh.walls(hull, 0, 12, M.GOTHIC, church);
      mesh.walls(rect(...at(uc, 0), body, nave, ux, uz), 12, 19.5, M.GOTHIC, church);
      mesh.walls(apse, 0, 14, M.GOTHIC, church);
      for (const s of [-1, 1]) {                                          // the turrets at the corners of the front
        const [x, z] = at(-box.len / 2 + tw + 1.2, s * (wid / 2 - 1.8));
        mesh.box(x, z, 3.2, 3.2, 0, 17, M.GOTHIC, church, ux, uz);
      }
      for (let k = 0; k < 5; k++) {                                       // buttresses along the aisles, flying to the nave
        const u = uc - body / 2 + (k + 0.5) * body / 5;
        for (const s of [-1, 1]) {
          const [x, z] = at(u, s * (wid / 2 + 0.3)), [ix, iz] = at(u, s * (nave / 2 + 0.1));
          mesh.box(x, z, 1.2, 1.8, 0, 11.5, M.GOTHIC, church, ux, uz);
          tube(mesh, [x, 11.2, z], [ix, 17.5, iz], 0.34, 0.34, 4, M.GOTHIC, church);
          mesh.spire(x, z, 0.5, 11.5, 14, M.GOTHIC, church, 4);
        }
      }
    });
    painted(mesh, slate, () => {
      mesh.cap(rect(...at(uc, 0), body, wid, ux, uz), 12, M.LEAD, church);
      gabled(mesh, rect(...at(uc, 0), body + 0.6, nave + 1.2, ux, uz), 19.5, 7.5, M.LEAD, M.GOTHIC, church);
      pyramid(mesh, apse, 14, 7, M.LEAD, church);
      for (const s of [-1, 1]) mesh.spire(...at(-box.len / 2 + tw + 1.2, s * (wid / 2 - 1.8)), 2.3, 17, 25, M.LEAD, church, 8);
    });
  },

  68(mesh, b, info) {           // the bell tower of Myeongdong Cathedral: brick, a belfry and a slate spire
    const { c, box } = b, side = Math.min(box.len, box.wid), church = { ...info, style: STYLE.government };
    const [cx, cz] = c, { ux, uz } = box;
    painted(mesh, [166, 98, 80], () => {
      mesh.box(cx, cz, side, side, 0, 27, M.GOTHIC, church, ux, uz);
      mesh.box(cx, cz, side + 0.8, side + 0.8, 27, 28.2, M.GOTHIC, church, ux, uz);
      mesh.box(cx, cz, side - 1.8, side - 1.8, 28.2, 35, M.GOTHIC, church, ux, uz);
    });
    painted(mesh, [84, 90, 98], () => {
      mesh.spire(cx, cz, side * 0.5, 35, b.h, M.LEAD, church, 8);
      for (const [du, dw] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        const x = cx + ux * du * side * 0.42 - uz * dw * side * 0.42, z = cz + uz * du * side * 0.42 + ux * dw * side * 0.42;
        mesh.spire(x, z, 0.9, 35, 40, M.LEAD, church, 4);
      }
    });
  },

  65(mesh, b, info) {           // Busan Tower: a slim white shaft with a two-floor lookout under a pagoda-like roof
    const [cx, cz] = b.c, white = [226, 229, 232];
    painted(mesh, white, () => {
      for (let k = 0; k < 3; k++) {                                       // the three legs it stands on
        const t = k * Math.PI * 2 / 3 + 0.5;
        tube(mesh, [cx + Math.cos(t) * 5.8, 0, cz + Math.sin(t) * 5.8], [cx + Math.cos(t) * 1.2, 24, cz + Math.sin(t) * 1.2], 0.75, 0.55, 6, M.STEEL, info);
      }
      mesh.lathe(cx, cz, [[3.6, 9], [3.6, 9.7]], 12, M.STEEL, info);
      mesh.lathe(cx, cz, [[1.9, 22], [1.7, 64]], 16, M.STEEL, info);
      mesh.lathe(cx, cz, [[1.8, 64], [5.4, 66], [6.6, 68.5], [6.6, 74], [5.8, 75.5], [6.3, 76.6], [6.3, 80.4], [5.4, 82]], 16, M.GLASS, info);
    });
    painted(mesh, [176, 182, 188], () => {
      mesh.lathe(cx, cz, [[8.8, 81.4], [7.6, 82.4], [4.6, 87.4], [2.2, 91], [0.8, 93]], 8, M.LEAD, info);
      mesh.spire(cx, cz, 0.6, 93, 120, M.STEEL, info, 6);
      for (const y of [101, 109]) mesh.lathe(cx, cz, [[1.0, y], [1.0, y + 0.6]], 8, M.STEEL, info);
    });
  },

  66(mesh, b, info) {           // Jagalchi Market: seven floors under a long roof that rises in the middle like a gull's wings
    const { ring, box } = b, h = 24.5;
    let { ux, uz } = box;
    if (ux < 0) { ux = -ux; uz = -uz; }
    const at = (u, w, y) => [box.cx + ux * u - uz * w, y, box.cz + uz * u + ux * w];
    mesh.walls(ring, 0, h, M.WALL, info);
    const half = box.len / 2 + 1, hw = box.wid / 2 + 1.2, N = 28, J = 6;
    const crest = u => 2.2 + 7.5 * Math.cos(u / half * Math.PI / 2) ** 2;
    const lift = (u, w) => h + crest(u) + 3.2 * (1 - (w / hw) ** 2);
    painted(mesh, [96, 156, 210], () => {
      for (let i = 0; i < N; i++) {
        const u0 = -half + 2 * half * i / N, u1 = -half + 2 * half * (i + 1) / N;
        for (let j = 0; j < J; j++) {
          const w0 = -hw + 2 * hw * j / J, w1 = -hw + 2 * hw * (j + 1) / J;
          mesh.face([at(u0, w0, lift(u0, w0)), at(u1, w0, lift(u1, w0)), at(u1, w1, lift(u1, w1)), at(u0, w1, lift(u0, w1))], M.LEAD, info, [0, 1, 0],
                    [[u0, w0], [u1, w0], [u1, w1], [u0, w1]]);
        }
      }
    });
    for (const s of [-1, 1]) {                                           // the gable of the wing above each long wall
      for (let i = 0; i < N; i++) {
        const u0 = -half + 2 * half * i / N, u1 = -half + 2 * half * (i + 1) / N, w = s * (hw - 1.2);
        mesh.face([at(u0, w, h), at(u1, w, h), at(u1, w, lift(u1, s * hw)), at(u0, w, lift(u0, s * hw))], M.WALL, info,
                  [-uz * s, 0, ux * s], [[u0, 0], [u1, 0], [u1, lift(u1, s * hw) - h], [u0, lift(u0, s * hw) - h]]);
      }
    }
  },

  67(mesh, b, info) {           // Paldakjeong: the octagonal pavilion of Yongdusan Park
    const [cx, cz] = b.c, R = 5.6, octagon = r => oriented(Array.from({ length: 8 }, (_, k) => [cx + Math.cos(k * Math.PI / 4) * r, cz + Math.sin(k * Math.PI / 4) * r]));
    painted(mesh, KOREAN_GRANITE, () => {
      mesh.lathe(cx, cz, [[R + 2.6, 0], [R + 2.6, 0.9]], 8, M.STONE, info);
      mesh.cap(octagon(R + 2.6), 0.9, M.STONE, info);
    });
    for (let k = 0; k < 8; k++) mesh.box(cx + Math.cos(k * Math.PI / 4) * (R - 0.4), cz + Math.sin(k * Math.PI / 4) * (R - 0.4), 0.55, 0.55, 0.9, 5.2, M.VERMILION, info);
    mesh.lathe(cx, cz, [[R - 0.2, 0.9], [R - 0.2, 1.9]], 8, M.VERMILION, info);
    mesh.lathe(cx, cz, [[R, 5.2], [R, 5.9]], 8, M.VERMILION, info);
    mesh.lathe(cx, cz, [[R + 3, 5.7], [R + 2.1, 6.0], [R - 0.8, 7.5], [R - 3.4, 9.6], [0.5, 12]], 8, M.TEMPLE_ROOF, info);
    mesh.spire(cx, cz, 0.5, 11.8, 13.8, M.STEEL, info, 6);
  },
};
