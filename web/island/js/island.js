// The small things of Bali, each modelled once and drawn as many times as the district asks
// (bali.js says where): walls and gates, veranda posts and doors, stalls, scooters, farmers,
// boats. x runs along the thing, z to its front, y up from the ground; a placed copy may be
// stretched along x and y.
// Parts, coloured by the tree shader: 1 foliage, 4 bloom, 10 pale stone, 11 brick, 12 teak,
// 13 gold, 14 black thatch, 15 dark stone, 16 white, 17 dark, 18 the lane's masonry, 19 a bright
// paint chosen per copy, 20 skin, 21 bamboo, 22 to 28 the foot, slab and ridge of a house, the brick
// and teak of a family temple and the two stones of an altar (flat colours that the shader darkens
// like the stone of the house walls they stand against).
// A copy may also be stretched along z (the shapes that say "a unit box" below): the paint number
// carries the stretch as whole twentieths of a metre before its fraction (see `put` in bali.js).

import { triangle, quad, brick, block, beam, outward, drum } from './shapes.js';

const STONE = 10, BRICK = 11, TEAK = 12, GOLD = 13, IJUK = 14, SHADE = 15, WHITE = 16, DARK = 17,
      WALL = 18, BRIGHT = 19, SKIN = 20, BAMBOO = 21, FOOT = 22, SLAB = 23, RIDGE = 24,
      TBRICK = 25, TTEAK = 26, ALTAR = 27, ALTAR_TOP = 28;

/// A four-sided point, `size` wide.
function spike(out, x, y0, y1, z, size, part) {
  const h = size / 2, top = [x, y1, z], ring = [[x - h, y0, z - h], [x + h, y0, z - h], [x + h, y0, z + h], [x - h, y0, z + h]];
  ring.forEach((p, i) => outward(out, [p, ring[(i + 1) % 4], top], [x, y0, z], part));
}

/// A roof tier: a wide square-cut eave drawn in towards its top.
const tier = (out, y0, w0, d0, y1, w1, d1, part) =>
  block(out, y0, [-w0 / 2, w0 / 2, -d0 / 2, d0 / 2], y1, [-w1 / 2, w1 / 2, -d1 / 2, d1 / 2], part);

/// A round-ish tuft of leaves or flowers.
function tuft(out, x, y, z, rx, ry, rz, part) {
  const ring = [[x + rx, y, z], [x, y, z + rz], [x - rx, y, z], [x, y, z - rz]];
  ring.forEach((p, i) => {
    outward(out, [p, ring[(i + 1) % 4], [x, y + ry, z]], [x, y, z], part);
    outward(out, [p, ring[(i + 1) % 4], [x, y - ry, z]], [x, y, z], part);
  });
}

/// A flat sheet seen from both sides.
function sheet(out, corners, part) {
  for (let i = 1; i + 1 < corners.length; i++) triangle(out, corners[0], corners[i], corners[i + 1], part);
}

/// A square bar from one point to another, `w0` wide at the start and `w1` at the end.
function taper(o, from, to, w0, w1, part) {
  const d = to.map((v, k) => v - from[k]), l = Math.hypot(...d) || 1, f = d.map(v => v / l);
  const ref = Math.abs(f[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0];
  const s0 = [f[1] * ref[2] - f[2] * ref[1], f[2] * ref[0] - f[0] * ref[2], f[0] * ref[1] - f[1] * ref[0]];
  const sl = Math.hypot(...s0) || 1, s = s0.map(v => v / sl);
  const u = [f[1] * s[2] - f[2] * s[1], f[2] * s[0] - f[0] * s[2], f[0] * s[1] - f[1] * s[0]];
  const ring = (p, w) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [0, 1, 2].map(k => p[k] + (s[k] * i + u[k] * j) * w / 2));
  const a = ring(from, w0), b = ring(to, w1), centre = [0, 1, 2].map(k => (from[k] + to[k]) / 2);
  for (let i = 0; i < 4; i++) outward(o, [a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]], centre, part);
  outward(o, b, centre, part);
}

/// A disc on an axle along z: a cart's wheel.
function disc(o, x, y, z, r, width, part, sides = 10) {
  const rim = (k, side) => [x + Math.cos(k / sides * Math.PI * 2) * r, y + Math.sin(k / sides * Math.PI * 2) * r, z + side * width / 2];
  const centre = [x, y, z];
  for (let k = 0; k < sides; k++) {
    outward(o, [rim(k, -1), rim(k + 1, -1), rim(k + 1, 1), rim(k, 1)], centre, part);
    outward(o, [rim(k, 1), rim(k + 1, 1), [x, y, z + width / 2]], centre, part);
    outward(o, [rim(k, -1), rim(k + 1, -1), [x, y, z - width / 2]], centre, part);
  }
}

/// A family temple: a walled corner whose gate looks to +z and, standing in it, a thatched tower
/// for each entry of `towers` (its number of roofs). Bali's yards hold these, so a district draws
/// hundreds of them; they are copies, not written into the meshes.
function temple(o, towers) {
  for (const [x, z, long, wide] of [[0, -2.45, 5.2, 0.3], [-2.45, 0, 0.3, 4.6], [2.45, 0, 0.3, 4.6], [-1.75, 2.45, 1.7, 0.3], [1.75, 2.45, 1.7, 0.3]]) {
    brick(o, x - long / 2, x + long / 2, -0.2, 1.15, z - wide / 2, z + wide / 2, TBRICK);
    brick(o, x - long / 2 - 0.07, x + long / 2 + 0.07, 1.15, 1.32, z - wide / 2 - 0.07, z + wide / 2 + 0.07, SLAB);
  }
  for (const x of [-0.75, 0.75]) {                               // the split gate
    brick(o, x - 0.21, x + 0.21, -0.2, 2.0, 2.2, 2.7, SLAB);
    spike(o, x, 2.0, 2.9, 2.45, 0.56, SLAB);
  }
  towers.forEach((tiers, i) => {
    const [x, z] = [[-1.3, -1.3], [1.25, -1.35], [-1.35, 0.9]][i];
    brick(o, x - 0.575, x + 0.575, -0.2, 1.0, z - 0.575, z + 0.575, SLAB);
    brick(o, x - 0.3, x + 0.3, 1.0, 1.7, z - 0.3, z + 0.3, TTEAK);
    let y = 1.6;
    for (let t = 0; t < tiers; t++) {
      const side = (i ? 1.7 : 2.3) - t * 0.24, top = side * 0.28;
      block(o, y, [x - side / 2, x + side / 2, z - side / 2, z + side / 2], y + 0.56, [x - top / 2, x + top / 2, z - top / 2, z + top / 2], RIDGE);
      y += 0.62;
    }
    spike(o, x, y - 0.1, y + 0.5, z, 0.28, GOLD);
  });
}

const SHAPES = {
  wall(o) {                                                    // one metre of compound wall
    brick(o, -0.5, 0.5, -0.2, 1.18, -0.15, 0.15, WALL);
    brick(o, -0.5, 0.5, -0.2, 0.28, -0.19, 0.19, SHADE);
    brick(o, -0.5, 0.5, 1.18, 1.36, -0.23, 0.23, STONE);
  },
  pillar(o) {
    brick(o, -0.26, 0.26, -0.2, 1.62, -0.26, 0.26, STONE);
    spike(o, 0, 1.62, 2.1, 0, 0.66, SHADE);
  },
  gate(o) {                                                    // angkul-angkul
    for (const x of [-0.95, 0.95]) {
      brick(o, x - 0.28, x + 0.28, -0.2, 2.6, -0.31, 0.31, BRICK);
      brick(o, x - 0.36, x + 0.36, -0.2, 0.32, -0.39, 0.39, SHADE);
      brick(o, x - 0.35, x + 0.35, 2.2, 2.36, -0.38, 0.38, STONE);
    }
    brick(o, -1.25, 1.25, 2.6, 2.84, -0.33, 0.33, STONE);
    tier(o, 2.84, 3.0, 1.4, 3.4, 1.7, 0.5, IJUK);
    tier(o, 3.4, 1.9, 0.8, 4.0, 0.4, 0.08, IJUK);
    spike(o, 0, 3.95, 4.5, 0, 0.3, GOLD);
    for (const z of [-0.06, 0.06]) {
      quad(o, [-0.68, 0, z], [0.68, 0, z], [0.68, 2.6, z], [-0.68, 2.6, z], TEAK);
      quad(o, [-0.05, 0.1, z * 1.2], [0.05, 0.1, z * 1.2], [0.05, 2.5, z * 1.2], [-0.05, 2.5, z * 1.2], GOLD);
    }
  },
  bloom(o) {                                                   // bougainvillea spilling over a wall
    tuft(o, 0, 1.5, 0, 0.75, 0.45, 0.4, 1);
    tuft(o, 0.55, 1.4, 0.16, 0.45, 0.36, 0.3, 4);
    tuft(o, -0.5, 1.62, -0.1, 0.4, 0.4, 0.3, 4);
    tuft(o, 0.05, 1.86, 0.06, 0.32, 0.28, 0.26, 4);
    tuft(o, 0.3, 1.12, 0.28, 0.24, 0.3, 0.16, 4);
  },
  plinth(o) { brick(o, -0.5, 0.5, 0, 1, -0.5, 0.5, FOOT); },             // a unit box: the foot of a house
  rock(o) {                                                    // one stone of a breakwater, a metre and a half across, its corners knocked off
    const ring = (y, r, n) => Array.from({ length: 7 }, (_, k) => { const a = (k + n * 0.4) / 7 * Math.PI * 2, w = r * (1 + 0.16 * Math.sin(k * 2.3 + n) + 0.1 * Math.sin(k * 4.1)); return [Math.cos(a) * w, y + 0.07 * Math.sin(k * 1.9 + n * 2), Math.sin(a) * w * 0.8]; });
    const rows = [ring(-0.25, 0.72, 0), ring(0.36, 0.82, 1), ring(0.82, 0.5, 2)], heart = [0, 0.3, 0], top = [0.05, 0.96, -0.03];
    for (let i = 0; i < 2; i++) for (let k = 0; k < 7; k++) { const n = (k + 1) % 7; outward(o, [rows[i][k], rows[i][n], rows[i + 1][n]], heart, SHADE); outward(o, [rows[i][k], rows[i + 1][n], rows[i + 1][k]], heart, SHADE); }
    for (let k = 0; k < 7; k++) outward(o, [rows[2][k], rows[2][(k + 1) % 7], top], heart, SHADE);
  },
  slab(o) { brick(o, -0.5, 0.5, 0, 1, -0.5, 0.5, SLAB); },               // a unit box in pale stone
  ridge(o) { brick(o, -0.5, 0.5, 0, 1, -0.5, 0.5, RIDGE); },             // a unit box in black thatch
  post(o) { brick(o, -0.08, 0.08, 0, 1, -0.08, 0.08, TEAK); },           // a metre high
  base(o) {
    brick(o, -0.17, 0.17, 0, 0.16, -0.17, 0.17, STONE);
    brick(o, -0.12, 0.12, 0.16, 0.28, -0.12, 0.12, GOLD);
  },
  beam(o) { brick(o, -0.5, 0.5, 0, 0.16, -0.06, 0.06, TEAK); },           // a metre long
  steps(o) {                                                    // two steps, a metre high
    brick(o, -0.8, 0.8, 0, 0.66, 0, 0.34, STONE);
    brick(o, -0.8, 0.8, 0, 0.33, 0.34, 0.68, STONE);
  },
  door(o) {                                                     // carved, 2.15 m high
    quad(o, [-0.6, 0, 0.04], [0.6, 0, 0.04], [0.6, 2.15, 0.04], [-0.6, 2.15, 0.04], TEAK);
    for (const x of [-0.3, 0.3]) {
      quad(o, [x - 0.18, 0.2, 0.05], [x + 0.18, 0.2, 0.05], [x + 0.18, 1.95, 0.05], [x - 0.18, 1.95, 0.05], BRICK);
    }
    quad(o, [-0.035, 0, 0.06], [0.035, 0, 0.06], [0.035, 2.15, 0.06], [-0.035, 2.15, 0.06], GOLD);
    for (const x of [-0.72, 0.72]) brick(o, x - 0.1, x + 0.1, 0, 2.15, -0.01, 0.13, BRICK);
    brick(o, -0.9, 0.9, 2.15, 2.35, -0.01, 0.15, GOLD);
    sheet(o, [[-0.72, 2.35, 0.1], [0.72, 2.35, 0.1], [0, 2.8, 0.1]], STONE);
    sheet(o, [[-0.34, 2.39, 0.11], [0.34, 2.39, 0.11], [0, 2.62, 0.11]], GOLD);
  },
  finial(o) {                                                   // ikut celedu at the end of a ridge
    spike(o, 0, 0, 0.45, 0, 0.36, STONE);
    spike(o, 0, 0.32, 0.8, 0, 0.14, IJUK);
  },
  corner(o) { spike(o, 0, 0, 0.56, 0, 0.3, STONE); },
  shrine(o) {
    brick(o, -0.43, 0.43, -0.2, 0.85, -0.43, 0.43, STONE);
    brick(o, -0.5, 0.5, 0.85, 1.0, -0.5, 0.5, SHADE);
    brick(o, -0.26, 0.26, 1.0, 1.55, -0.26, 0.26, BRICK);
    sheet(o, [[-0.14, 1.08, 0.27], [0.14, 1.08, 0.27], [0.14, 1.45, 0.27], [-0.14, 1.45, 0.27]], GOLD);
    tier(o, 1.55, 1.05, 1.05, 2.25, 0.12, 0.12, IJUK);
  },
  parasol(o) {                                                  // the tiered ceremonial umbrella
    brick(o, -0.025, 0.025, 0, 2.3, -0.025, 0.025, BAMBOO);
    spike(o, 0, 1.75, 2.05, 0, 1.15, BRIGHT);
    spike(o, 0, 2.08, 2.36, 0, 0.7, BRIGHT);
  },
  warung(o) {
    brick(o, -1.3, 1.3, 0, 2.3, -0.56, -0.44, WALL);
    brick(o, -1.15, 1.15, 0, 0.95, -0.02, 0.52, TEAK);
    for (const x of [-1.25, 1.25]) brick(o, x - 0.045, x + 0.045, 0, 2.15, 0.66, 0.75, BAMBOO);
    quad(o, [-1.55, 2.55, -0.65], [1.55, 2.55, -0.65], [1.55, 2.12, 0.95], [-1.55, 2.12, 0.95], BRIGHT);
    for (let k = 0; k < 7; k++) {                               // the awning's scalloped edge
      const x = -1.55 + k * 0.443;
      sheet(o, [[x, 2.12, 0.95], [x + 0.443, 2.12, 0.95], [x + 0.22, 1.9, 0.95]], k % 2 ? WHITE : BRIGHT);
    }
    [GOLD, BRICK, WHITE, 1, GOLD, 4].forEach((part, k) =>
      brick(o, -1.02 + k * 0.36, -0.78 + k * 0.36, 0.95, 1.15 + (k % 3) * 0.08, 0.1, 0.36, part));
  },
  scooter(o) {                                                  // stands across the kerb, nose to +z
    for (const z of [-0.55, 0.55]) brick(o, -0.065, 0.065, 0, 0.44, z - 0.23, z + 0.23, DARK);
    brick(o, -0.17, 0.17, 0.34, 0.72, -0.57, 0.33, BRIGHT);
    brick(o, -0.14, 0.14, 0.72, 0.82, -0.55, 0.07, DARK);
    block(o, 0.34, [-0.19, 0.19, 0.4, 0.56], 1.02, [-0.14, 0.14, 0.36, 0.48], BRIGHT);
    brick(o, -0.31, 0.31, 1.02, 1.09, 0.4, 0.47, DARK);
    brick(o, -0.07, 0.07, 0.9, 1.0, 0.48, 0.54, WHITE);
  },
  farmer(o) {
    for (const x of [-0.13, 0.13]) brick(o, x - 0.07, x + 0.07, 0, 0.62, -0.08, 0.08, DARK);
    block(o, 0.62, [-0.23, 0.23, -0.15, 0.15], 1.18, [-0.2, 0.2, -0.02, 0.32], BRIGHT);
    for (const x of [-0.24, 0.24]) beam(o, [x, 1.1, 0.12], [x * 0.7, 0.55, 0.45], 0.09, SKIN);
    brick(o, -0.13, 0.13, 1.16, 1.42, 0.03, 0.29, SKIN);
    spike(o, 0, 1.36, 1.68, 0.16, 0.86, BAMBOO);
  },
  flags(o) {                                                    // twelve metres of bird scarers
    for (const x of [-6, 6]) brick(o, x - 0.045, x + 0.045, 0, 2.3, -0.045, 0.045, BAMBOO);
    brick(o, -6, 6, 2.14, 2.17, -0.013, 0.013, SHADE);
    for (let k = -5; k <= 5; k++) sheet(o, [[k, 2.14, 0], [k + 0.5, 2.14, 0], [k + 0.34, 1.5, 0.05]], k % 2 ? WHITE : BRIGHT);
  },
  duck(o) {
    tuft(o, 0, 0.22, 0, 0.23, 0.14, 0.12, WHITE);
    brick(o, 0.12, 0.25, 0.28, 0.48, -0.055, 0.055, WHITE);
    brick(o, 0.25, 0.34, 0.34, 0.4, -0.035, 0.035, GOLD);
  },
  shade(o) {                                                    // a parasol over two loungers
    brick(o, -0.035, 0.035, 0, 2.25, -0.035, 0.035, WHITE);
    for (let k = 0; k < 8; k++) {
      const at = i => [Math.cos(i / 8 * Math.PI * 2) * 1.35, 1.98, Math.sin(i / 8 * Math.PI * 2) * 1.35];
      sheet(o, [at(k), at(k + 1), [0, 2.55, 0]], k % 2 ? WHITE : BRIGHT);
    }
    SHAPES.loungers(o);
  },
  loungers(o) {                                                 // heads towards -z
    for (const x of [-0.85, 0.85]) {
      brick(o, x - 0.31, x + 0.31, 0.22, 0.36, -0.4, 1.1, TEAK);
      brick(o, x - 0.27, x + 0.27, 0.36, 0.44, -0.4, 1.02, WHITE);
      sheet(o, [[x - 0.31, 0.4, -0.4], [x + 0.31, 0.4, -0.4], [x + 0.31, 0.92, -0.84], [x - 0.31, 0.92, -0.84]], WHITE);
    }
  },
  boards(o) {                                                   // surfboards waiting to be hired
    for (const x of [-1.2, 1.2]) brick(o, x - 0.045, x + 0.045, 0, 1.2, -0.045, 0.045, BAMBOO);
    brick(o, -1.25, 1.25, 1.1, 1.18, -0.03, 0.03, BAMBOO);
    [BRIGHT, WHITE, BRIGHT, GOLD, BRIGHT].forEach((part, k) => {
      const x = -0.9 + k * 0.45;
      sheet(o, [[x - 0.05, 0.05, 0.3], [x + 0.05, 0.05, 0.3], [x + 0.19, 0.9, 0.16], [x + 0.11, 1.75, 0.02],
                [x, 2.05, -0.03], [x - 0.11, 1.75, 0.02], [x - 0.19, 0.9, 0.16]], part);
    });
  },
  jukung(o) {                                                   // the outrigger boat, bow to +z
    const hull = [[-2.5, 0.5, 0.78, 0.04], [-1.6, 0.12, 0.64, 0.3], [0, 0.05, 0.6, 0.42], [1.6, 0.12, 0.66, 0.3], [2.6, 0.55, 0.95, 0.04]];
    for (let i = 0; i + 1 < hull.length; i++) {
      const ring = ([z, y0, y1, w]) => [[-w * 0.5, y0, z], [w * 0.5, y0, z], [w, y1, z], [-w, y1, z]];
      const a = ring(hull[i]), b = ring(hull[i + 1]), centre = [0, (hull[i][1] + hull[i][2] + hull[i + 1][1] + hull[i + 1][2]) / 4, (hull[i][0] + hull[i + 1][0]) / 2];
      for (let k = 0; k < 4; k++) outward(o, [a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]], centre, k === 2 ? TEAK : BRIGHT);
    }
    spike(o, 0, 0.9, 1.45, 2.55, 0.22, WHITE);
    for (const x of [-1.8, 1.8]) brick(o, x - 0.06, x + 0.06, 0.24, 0.36, -1.8, 1.9, BAMBOO);
    for (const z of [-1.1, 1.1]) beam(o, [-1.8, 0.36, z], [0, 0.74, z], 0.08, WHITE);
    for (const z of [-1.1, 1.1]) beam(o, [1.8, 0.36, z], [0, 0.74, z], 0.08, WHITE);
    brick(o, -0.035, 0.035, 0.55, 3.2, 0.35, 0.42, BAMBOO);
    sheet(o, [[0.04, 3.1, 0.4], [0.04, 0.95, 0.4], [0.04, 0.95, -1.5]], WHITE);
  },
  surfer(o) {                                                   // lying on the board, waiting
    tuft(o, 0, 0.1, 0, 0.3, 0.06, 1.05, BRIGHT);
    brick(o, -0.19, 0.19, 0.14, 0.34, -0.5, 0.25, DARK);
    for (const x of [-0.11, 0.11]) brick(o, x - 0.07, x + 0.07, 0.14, 0.26, -1.0, -0.5, SKIN);
    brick(o, -0.13, 0.13, 0.24, 0.5, 0.28, 0.54, SKIN);
  },
  rider(o) {                                                    // standing on it
    tuft(o, 0, 0.1, 0, 0.3, 0.06, 1.05, BRIGHT);
    for (const [x, z] of [[-0.12, -0.3], [0.12, 0.25]]) beam(o, [x, 0.12, z], [x * 0.5, 0.82, z * 0.3], 0.13, DARK);
    brick(o, -0.19, 0.19, 0.8, 1.36, -0.14, 0.14, DARK);
    for (const x of [-1, 1]) beam(o, [x * 0.18, 1.26, 0], [x * 0.66, 1.05, x * 0.2], 0.09, SKIN);
    brick(o, -0.12, 0.12, 1.38, 1.62, -0.12, 0.12, SKIN);
  },
  // the family temples: two or three towers, the tallest of three or five roofs (bali.js picks one)
  temple23(o) { temple(o, [3, 1]); },
  temple25(o) { temple(o, [5, 2]); },
  temple33(o) { temple(o, [3, 1, 2]); },
  temple35(o) { temple(o, [5, 2, 1]); },
  penjor(o) {                                                   // the tall bowed bamboo of the festivals, bowing to +z
    const bend = [[0, 0, 0], [0, 2.6, 0], [0, 4.8, 0.15], [0, 6.2, 0.7], [0, 6.8, 1.6], [0, 6.6, 2.5], [0, 5.9, 3.1]];
    for (let i = 0; i + 1 < bend.length; i++) taper(o, bend[i], bend[i + 1], 0.22 - i * 0.024, 0.196 - i * 0.024, BAMBOO);
    for (let i = 2; i < bend.length; i++) {
      const [x, y, z] = bend[i];
      for (const side of [-0.2, 0.2]) taper(o, [x, y, z], [x + side, y - 0.7, z], 0.14, 0.02, i % 2 ? GOLD : WHITE);
    }
    drum(o, 0, 5.2, 5.45, 3.1, 0.02, 0.16, GOLD, 6);
    drum(o, 0, 5.45, 5.9, 3.1, 0.16, 0.02, GOLD, 6);
  },
  altar(o) {                                                    // a family altar under black thatch
    brick(o, -0.45, 0.45, 0, 0.55, -0.45, 0.45, ALTAR);
    brick(o, -0.3, 0.3, 0.55, 1.25, -0.3, 0.3, ALTAR_TOP);
    for (const [x, z] of [[-0.24, -0.24], [0.24, -0.24], [0.24, 0.24], [-0.24, 0.24]]) brick(o, x - 0.0175, x + 0.0175, 1.25, 1.75, z - 0.0175, z + 0.0175, TEAK);
    brick(o, -0.15, 0.15, 1.25, 1.5, -0.15, 0.15, GOLD);
    drum(o, 0, 1.75, 2.05, 0, 0.58, 0.34, IJUK, 4);
    drum(o, 0, 2.05, 2.35, 0, 0.34, 0.12, IJUK, 4);
    drum(o, 0, 2.35, 2.55, 0, 0.12, 0.03, IJUK, 4);
    brick(o, -0.11, 0.11, 0, 0.04, 0.51, 0.73, 1);                // canang
  },
  vendor(o) {                                                   // a street vendor's cart under its umbrella (BRIGHT: the umbrella)
    brick(o, -0.9, 0.9, 0.35, 1.15, -0.45, 0.45, WHITE);
    for (const x of [-0.65, 0.65]) for (const z of [-0.46, 0.46]) disc(o, x, 0.24, z, 0.24, 0.08, DARK);
    brick(o, -0.015, 0.015, 1.15, 2.3, -0.015, 0.015, DARK);
    drum(o, 0, 2.15, 2.42, 0, 1.25, 0.7, BRIGHT, 10);
    drum(o, 0, 2.42, 2.6, 0, 0.7, 0.04, BRIGHT, 10);
  },
};

/// Every shape by name, ready for the GPU: position, normal, part.
export function islandShapes() {
  return Object.fromEntries(Object.entries(SHAPES).map(([name, build]) => {
    const out = [];
    build(out);
    return [name, new Float32Array(out)];
  }));
}
