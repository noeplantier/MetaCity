// Island Story: a bar built by hand on the black sand of Biaung, after the user's own pictures of put.in: a long white hut
// open to the sea, a roof beside it, and a garden of odd tables and beach chairs between painted pallets. What was looked at
// is the arrangement, the shapes and the colours; every thing here is modelled anew, and its paintings are drawn for the game.
// Nothing is measured on the spot. The bar's own sign and its name on a board (`…_own`) are only shown once its owners have
// agreed (data/clearances.json); plain ones stand in for them until then.
// All stand on y = 0 and look along their +z.

import { brick, quad, triangle } from './shapes.js';
import { lump, rod, turned } from './refine.js';
import { Dye, sheet, word } from './townware.js';
import { advance, pen, span } from './signs.js';
import { ACCENT, CLOTH, LIT, OWN, made } from './seaware.js';

const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t;
const chance = n => { const v = Math.sin(n * 78.233 + 19.17) * 43758.5453; return v - Math.floor(v); };
const pick = (list, n) => list[Math.floor(chance(n) * list.length)];

/// What `build` makes, set at `at`, tipped about its x, then turned about y.
function placed(o, [x, y, z], yaw, tip, build) {
  const q = [], c = Math.cos(yaw), s = Math.sin(yaw), a = Math.cos(tip), b = Math.sin(tip);
  build(q);
  const turn = (px, py, pz) => { const u = py * a - pz * b, v = py * b + pz * a; return [px * c + v * s, u, v * c - px * s]; };
  for (let i = 0; i < q.length; i += 7) { const p = turn(q[i], q[i + 1], q[i + 2]), n = turn(q[i + 3], q[i + 4], q[i + 5]); o.push(x + p[0], y + p[1], z + p[2], ...n, q[i + 6]); }
}

// ------------------------------------------------------------------------------------------- paintings, on a plane facing +z
// `z`: how far before the plane, a number or what it is at (x, y).

const depth = (z, x, y) => (typeof z === 'function' ? z(x, y) : z);
/// A brush stroke through `points`, `wide` across, thinner where it ends.
function stroke(o, points, wide, part, z = 0) {
  const n = points.length, side = i => { const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const at = (i, k) => { const [x, y] = points[i], [sx, sy] = side(i), w = wide / 2 * (i === 0 || i === n - 1 ? 0.6 : 1) * k, px = x + sx * w, py = y + sy * w; return [px, py, depth(z, px, py)]; };
  for (let i = 0; i + 1 < n; i++) quad(o, at(i, -1), at(i + 1, -1), at(i + 1, 1), at(i, 1), part);
}
/// A painted shape: its outline, going round against the clock.
function patch(o, points, part, z = 0) {
  const cx = points.reduce((s, p) => s + p[0], 0) / points.length, cy = points.reduce((s, p) => s + p[1], 0) / points.length, at = ([x, y]) => [x, y, depth(z, x, y)];
  points.forEach((p, i) => triangle(o, at([cx, cy]), at(p), at(points[(i + 1) % points.length]), part));
}
const ring = (x, y, rx, ry = rx, n = 16, from = 0, to = TAU) => Array.from({ length: n + (to - from < TAU - 0.01 ? 1 : 0) }, (_, k) => { const a = from + (to - from) * k / n; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
const loop = p => [...p, p[0]];

function sun(o, x, y, r, part, z) { patch(o, ring(x, y, r * 0.55), part, z); for (let k = 0; k < 11; k++) { const a = k / 11 * TAU + 0.2, q = r * (k % 2 ? 1 : 0.86); stroke(o, [[x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68], [x + Math.cos(a) * q, y + Math.sin(a) * q]], r * 0.13, part, z); } }
function waves(o, x0, x1, y, high, long, wide, part, z) { const n = Math.max(4, Math.round((x1 - x0) / long * 8)); stroke(o, Array.from({ length: n + 1 }, (_, k) => { const x = lerp(x0, x1, k / n); return [x, y + high * Math.sin((x - x0) / long * TAU)]; }), wide, part, z); }
function fish(o, x, y, s, part, eye, z) {
  const way = Math.sign(s), r = Math.abs(s);
  patch(o, way > 0 ? ring(x, y, r, r * 0.46) : ring(x, y, r, r * 0.46), part, z);
  const tail = [[x - way * r * 0.85, y], [x - way * r * 1.45, y + r * 0.42], [x - way * r * 1.25, y], [x - way * r * 1.45, y - r * 0.42]];
  patch(o, way > 0 ? tail : [...tail].reverse(), part, z);
  patch(o, ring(x + way * r * 0.55, y + r * 0.1, r * 0.1, r * 0.1, 8), eye, typeof z === 'function' ? (a, b) => z(a, b) + 0.001 : (z || 0) + 0.001);
  stroke(o, ring(x + way * r * 0.25, y, r * 0.18, r * 0.36, 8, -1.2, 1.2), r * 0.06, eye, typeof z === 'function' ? (a, b) => z(a, b) + 0.001 : (z || 0) + 0.001);
}
function turtle(o, x, y, s, shell, skin, z) {
  const over = typeof z === 'function' ? (a, b) => z(a, b) + 0.001 : (z || 0) + 0.001;
  for (const [a, l] of [[0.55, 1.5], [2.6, 1.5], [3.9, 1.2], [5.5, 1.2]]) { const c = Math.cos(a), d = Math.sin(a); patch(o, ring(x + c * s * l * 0.8, y + d * s * l * 0.72, s * 0.3, s * 0.2, 10), skin, z); }
  patch(o, ring(x, y + s * 1.12, s * 0.24, s * 0.3, 10), skin, z); patch(o, ring(x, y, s * 0.82, s), shell, over);
  for (const [a, b, c, d] of [[-0.4, 0.35, 0.4, 0.35], [-0.5, -0.3, 0.5, -0.3], [0, 0.35, 0, -0.75], [-0.4, 0.35, -0.7, 0.1], [0.4, 0.35, 0.7, 0.1]]) stroke(o, [[x + a * s, y + b * s], [x + c * s, y + d * s]], s * 0.07, skin, typeof z === 'function' ? (p, q) => z(p, q) + 0.002 : (z || 0) + 0.002);
}
function palm(o, x, y, high, trunk, leaf, z) {
  stroke(o, [[x, y], [x + high * 0.05, y + high * 0.35], [x + high * 0.15, y + high * 0.72]], high * 0.05, trunk, z);
  const cx = x + high * 0.15, cy = y + high * 0.72;
  for (const [dx, dy, drop] of [[0.34, 0.12, 0.22], [0.2, 0.26, 0.16], [-0.02, 0.3, 0.05], [-0.26, 0.2, 0.18], [-0.36, 0.04, 0.24]]) stroke(o, [0, 0.35, 0.7, 1].map(t => [cx + dx * high * t, cy + dy * high * t - drop * high * t * t]), high * 0.055, leaf, z);
}
const drops = (o, x, y, s, part, z) => { for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + 0.3; patch(o, ring(x + Math.cos(a) * s * 0.62, y + Math.sin(a) * s * 0.62, s * 0.34, s * 0.34, 9), part, z); } };      // a flower of five petals

// ------------------------------------------------------------------------------------------- palm thatch

const STRAW = ['#ab8f5c', '#9f8453', '#b4986a', '#937a4d', '#a58a60', '#8b7349'];
/// A hanging fringe from (x0) to (x1) at height y: strands side by side, each of its own length and leaning a little.
function fringe(o, x0, x1, y, z, long, wide, dyes, seed, out = 0.12) {
  const n = Math.round((x1 - x0) / wide);
  for (let k = 0; k < n; k++) {
    const x = x0 + (k + 0.5) * wide, s = k * 1.37 + seed, l = long * (0.62 + 0.5 * chance(s)), lean = (chance(s + 3) - 0.5) * 0.09, w = wide * 0.66, dz = l * out + 0.02 * chance(s + 5), part = dyes[Math.floor(chance(s + 8) * dyes.length)], a = [x - w, y, z], b = [x + w, y, z], c = [x + lean + w * 0.25, y - l, z + dz], d = [x + lean - w * 0.35, y - l * 0.94, z + dz];
    quad(o, d, c, b, a, part); quad(o, a, b, c, d, part);
  }
}
/// Two slopes of it, laid in courses, its ridge bound with a roll: `front` and `back` along z, `high` at the ridge, `low` at the eaves.
function thatch(o, dye, w, front, back, high, low) {
  const straw = STRAW.map(h => dye.of(h)), pole = dye.of('#7a5c36'), ridge = back + (front - back) * 0.5, NU = 84, ROWS = 7;
  for (const end of [front, back]) for (let row = 0; row < ROWS; row++) {
    const a = row / ROWS, b = Math.min(1.05, (row + 1.45) / ROWS), at = (u, v) => { const t = a + (b - a) * v, k = Math.round(u * NU) + row * 131 + (end === front ? 0 : 57); return [(u - 0.5) * w + 0.012 * Math.sin(k), high + (low - high) * t + 0.075 * (1 - v) + 0.022 * chance(k) - (v === 1 ? 0.05 * chance(k + 9) : 0), ridge + (end - ridge) * t]; };
    sheet(o, end === front ? at : (u, v) => at(1 - u, v), NU, 1, u => { const k = Math.floor(u * NU); return straw[Math.floor((0.5 * chance(k + row * 91) + 0.5 * chance(Math.floor(k / 5) + row * 37)) * 5.99)]; });
  }
  rod(o, [[-w / 2 - 0.04, high + 0.08, ridge, 0.085], [0, high + 0.06, ridge, 0.09], [w / 2 + 0.04, high + 0.08, ridge, 0.085]], straw[3], 9);
  for (let k = 0; k < 9; k++) { const x = (k / 8 - 0.5) * (w - 0.3); rod(o, [[x, low + 0.02, back + 0.06, 0.02], [x, high - 0.02, ridge, 0.022], [x, low + 0.02, front - 0.06, 0.02]], pole, 5); rod(o, [[x + 0.02, high + 0.075, ridge - 0.12, 0.012], [x + 0.02, high + 0.16, ridge, 0.012], [x + 0.02, high + 0.075, ridge + 0.12, 0.012]], pole, 4); }
}

// ------------------------------------------------------------------------------------------- the hut

const WHITES = ['#eae7dd', '#dfdbcf', '#f0ede5', '#d6d2c5'];
const BOTTLES = ['#2f5d3a', '#7a4a22', '#cfdad6', '#8a2f2a', '#3b4a63', '#b98a3a', '#dfe5dc'];

function bottle(o, x, y, z, high, part, cap, sides = 8) { const r = high * 0.13; turned(o, x, z, [[r, y], [r, y + high * 0.58], [r * 0.45, y + high * 0.72], [r * 0.36, y + high * 0.94], [r * 0.36, y + high * 0.95]], part, sides); turned(o, x, z, [[r * 0.42, y + high * 0.93], [r * 0.42, y + high], [0, y + high]], cap, sides); }
function jar(o, x, y, z, r, high, glass, what, lid) { turned(o, x, z, [[r * 0.92, y], [r * 0.92, y + high * 0.6], [0, y + high * 0.6]], what, 10); turned(o, x, z, [[r, y + high * 0.6], [r, y + high * 0.84], [r * 0.8, y + high * 0.9]], glass, 10); turned(o, x, z, [[r * 0.86, y + high * 0.88], [r * 0.86, y + high], [0, y + high]], lid, 10); }
/// A pot with leaves falling out of it.
function hanging(o, x, y, z, seed, pot, leaves, cord) {
  for (const a of [0.4, 2.5, 4.6]) rod(o, [[x, y + 0.55, z, 0.004], [x + Math.cos(a) * 0.09, y + 0.12, z + Math.sin(a) * 0.09, 0.004]], cord, 3);
  turned(o, x, z, [[0.05, y], [0.09, y + 0.05], [0.1, y + 0.13], [0.085, y + 0.13], [0, y + 0.11]], pot, 10);
  for (let k = 0; k < 9; k++) {
    const a = k / 9 * TAU + seed, long = 0.22 + 0.34 * chance(k + seed * 7), c = Math.cos(a), s = Math.sin(a);
    for (let j = 0; j < 5; j++) { const t = (j + 0.6) / 5, r = 0.08 + 0.09 * Math.sin(t * 2.2), py = y + 0.13 + 0.05 * Math.sin(t * 3) - long * t * t; leaf(o, [x + c * r, py, z + s * r], a + (j % 2 ? 0.9 : -0.9), 0.075, 0.5, leaves[(k + j) % leaves.length]); }
  }
}
/// One leaf, pointing along `turn`, `long` metres, falling by `fall`; seen from both sides.
function leaf(o, [x, y, z], turn, long, fall, part) {
  const c = Math.cos(turn), s = Math.sin(turn), w = long * 0.34, tip = [x + c * long, y - long * fall, z + s * long], a = [x + c * long * 0.45 - s * w, y - long * fall * 0.2, z + s * long * 0.45 + c * w], b = [x + c * long * 0.45 + s * w, y - long * fall * 0.2, z + s * long * 0.45 - c * w], foot = [x, y, z];
  triangle(o, foot, a, tip, part); triangle(o, foot, tip, b, part); triangle(o, foot, tip, a, part); triangle(o, foot, b, tip, part);
}
/// Shells on a string, from one point to another, hanging a little.
function garland(o, a, b, sag, n, parts, cord) {
  const at = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)];
  rod(o, [0, 0.25, 0.5, 0.75, 1].map(t => [...at(t), 0.003]), cord, 3);
  for (let k = 0; k < n; k++) { const [x, y, z] = at((k + 0.5) / n), s = 0.013 + 0.008 * chance(k * 3.1 + a[0]); lump(o, x, y - s * 0.6, z, s, s * 0.8, s * 0.55, pick(parts, k + a[1] * 9), 3, 5); }
}
/// A coffee machine of no make: a steel body, two groups, cups warming on its top.
function espresso(o, x, y, z, dye) {
  const steel = dye.of('#c3c8c9'), dark = dye.of('#2c2b2a'), red = dye.of('#a83a2c'), cup = dye.of('#f3f0e6');
  brick(o, x - 0.36, x + 0.36, y + 0.03, y + 0.10, z - 0.24, z + 0.22, dark); brick(o, x - 0.36, x + 0.36, y + 0.10, y + 0.46, z - 0.24, z - 0.02, steel); brick(o, x - 0.36, x + 0.36, y + 0.32, y + 0.46, z - 0.02, z + 0.12, red, steel);
  for (const s of [-1, 1]) { turned(o, x + s * 0.17, z + 0.06, [[0.045, y + 0.24], [0.05, y + 0.32]], steel, 10); rod(o, [[x + s * 0.17, y + 0.25, z + 0.08, 0.016], [x + s * 0.17, y + 0.23, z + 0.24, 0.018]], dark, 7); rod(o, [[x + s * 0.31, y + 0.34, z + 0.12, 0.007], [x + s * 0.32, y + 0.2, z + 0.17, 0.006]], steel, 5); turned(o, x + s * 0.17, z + 0.05, [[0.022, y + 0.10], [0.032, y + 0.16], [0.028, y + 0.16], [0, y + 0.12]], cup, 9); }
  for (let k = 0; k < 10; k++) turned(o, x - 0.28 + (k % 5) * 0.14, z - 0.16 + Math.floor(k / 5) * 0.12, [[0.024, y + 0.46], [0.036, y + 0.53], [0.032, y + 0.53], [0, y + 0.48]], cup, 9);
  for (const a of [-0.3, 0.3]) for (const b of [-0.2, 0.18]) turned(o, x + a, z + b, [[0.02, y], [0.018, y + 0.03]], dark, 6);
  // and its mill, the beans showing
  turned(o, x + 0.55, z - 0.06, [[0.08, y], [0.08, y + 0.05], [0.06, y + 0.07], [0.065, y + 0.3], [0.04, y + 0.32]], dark, 10); turned(o, x + 0.55, z - 0.06, [[0.035, y + 0.32], [0.085, y + 0.42], [0.085, y + 0.5]], dye.of('#5a3820'), 10); turned(o, x + 0.55, z - 0.06, [[0.09, y + 0.5], [0.08, y + 0.52], [0, y + 0.525]], dark, 10);
}

/// The hut: ten metres long, four deep, white boards under a tin roof, its counter to the sea, a hatch beside it.
function hut() {
  const dye = new Dye(), white = WHITES.map(h => dye.of(h)), dark = dye.of('#46301f'), wood = ['#6d4729', '#5f3d23', '#7b5232'].map(h => dye.of(h)), tin = ['#c6cbca', '#b7bdbb', '#d2d6d3', '#bfb5a6', '#a88d72'].map(h => dye.of(h)), ochre = ['#c78f3e', '#bd8536', '#cf9a4a'].map(h => dye.of(h)), ink = dye.of('#f8f4e8'), night = dye.of('#24272a'), chalk = dye.of('#e8e6da'), tan = ['#cdb48c', '#c2a87e'].map(h => dye.of(h)), light = dye.of('#ffdf9c'), cane = ['#b98d55', '#9f7641'].map(h => dye.of(h)), steel = dye.of('#b9bfc1'), black = dye.of('#2c2b2a'), cord = dye.of('#d9cfb4'), shells = ['#f1e7d3', '#e2cdb0', '#d8b8a0', '#f8f4ea'].map(h => dye.of(h)), green = ['#4f8a3f', '#6fa54c', '#3c7034'].map(h => dye.of(h)), clay = dye.of('#b06a45'), glass = dye.of('#dbe6e4'), hex = ['#b3a48f', '#a59580', '#c0b29d', '#9b8a76'].map(h => dye.of(h)), straw = STRAW.map(h => dye.of(h)), brew = BOTTLES.map(h => dye.of(h)), blue = dye.of('#5aa0c8');
  return made(dye, o => {
    // the floor, and six-sided pavers before the counter
    brick(o, -5.25, 5.25, -0.02, 0.05, -4.02, 0.62, dye.of('#9c9384'));
    for (let j = 0; j < 6; j++) for (let i = 0; i < 37; i++) { const r = 0.165, x = -5.18 + i * 0.29 + (j % 2) * 0.145, z = 0.66 + j * 0.252; if (x > 5.3 || j === 5 && chance(i * 3.7) < 0.35) continue; const y = 0.045 + 0.012 * chance(i + j * 41), p = Array.from({ length: 6 }, (_, k) => { const a = (k + 0.5) / 6 * TAU; return [x + Math.cos(a) * r * 0.95, y, z + Math.sin(a) * r * 0.95]; }), c = pick(hex, i * 7 + j * 13); for (let k = 0; k < 6; k++) triangle(o, [x, y, z], p[(k + 1) % 6], p[k], c); }
    for (const x of [-5.15, -1.72, 2.08, 5.15]) for (const z of [-3.9, 0]) rod(o, [[x, 0, z, 0.07], [x + 0.015, 1.2, z, 0.062], [x, z ? 2.36 : 2.62, z, 0.058]], white[2], 8);
    // the walls: boards behind, tin on one side, the painted one on the other
    for (let k = 0; k < 52; k++) brick(o, -5.2 + k * 0.2, -5.2 + k * 0.2 + 0.194, 0.02, 2.36 + 0.02 * chance(k), -4.0 + 0.012 * chance(k + 9), -3.965, pick(white, k * 1.7));
    sheet(o, (u, v) => [5.2 + 0.014 * Math.sin(u * TAU * 26), 0.03 + v * 2.4, -4 + u * 4], 104, 1, u => (chance(Math.floor(u * 5) + 3) < 0.25 ? tin[3] : white[Math.floor(u * 5) % 2 ? 0 : 2]));
    for (let k = 0; k < 16; k++) brick(o, -5.225, -5.19, 0.02 + k * 0.15, 0.02 + k * 0.15 + 0.146, -4.0, 0.02, pick(ochre, k * 2.3));
    placed(o, [-5.232, 0, -2], -Math.PI / 2, 0, q => { sun(q, -1.25, 1.75, 0.34, ink, 0); palm(q, 1.05, 0.35, 1.5, ink, ink, 0); turtle(q, -0.1, 1.05, 0.27, ink, ochre[1], 0); fish(q, -1.15, 0.75, 0.22, ink, ochre[1], 0); fish(q, 0.55, 1.72, -0.16, ink, ochre[1], 0); for (const y of [0.2, 0.32]) waves(q, -1.8, 1.8, y, 0.035, 0.42, 0.028, ink, 0); drops(q, 1.55, 1.95, 0.13, ink, 0); drops(q, -0.55, 0.42, 0.1, ink, 0); });
    // the counter: white boards, a thick dark top worn at its edge, a rail for the feet
    for (let k = 0; k < 42; k++) brick(o, -4.74 + k * 0.16, -4.74 + k * 0.16 + 0.154, 0.05, 0.98, 0.29, 0.325 + 0.006 * chance(k * 3), pick(white, k * 2.9));
    for (const x of [-4.74, 1.94]) brick(o, x, x + 0.04, 0.05, 0.98, -0.1, 0.3, white[1]);
    for (let j = 0; j < 4; j++) { const z0 = -0.18 + j * 0.2; sheet(o, (u, v) => [-4.86 + u * 6.94, 1.045 + 0.004 * Math.sin(u * 40 + j), z0 + v * 0.196 + (j === 3 ? v * 0.045 * Math.sin(u * 33) : 0)], 24, 1, u => pick(wood, Math.floor(u * 3) + j * 5)); }
    brick(o, -4.86, 2.08, 0.985, 1.042, -0.18, 0.6, dark);
    rod(o, [[-4.7, 0.21, 0.44, 0.022], [1.95, 0.21, 0.44, 0.022]], cane[1], 7); for (const x of [-4.3, -2.2, -0.1, 1.7]) rod(o, [[x, 0.21, 0.44, 0.016], [x, 0.24, 0.32, 0.016]], cane[1], 5);
    // on it: a jar of biscuits, coasters, a bell, two plants, the tips
    jar(o, -4.45, 1.045, 0.1, 0.08, 0.24, glass, dye.of('#c08a4a'), dark); jar(o, -4.24, 1.045, 0.05, 0.065, 0.19, glass, dye.of('#8a5a34'), dark); for (let k = 0; k < 5; k++) turned(o, -1.4, 0.2, [[0.052, 1.045 + k * 0.012], [0.052, 1.055 + k * 0.012], [0, 1.055 + k * 0.012]], wood[k % 3], 12);
    turned(o, 1.55, 0.12, [[0.075, 1.045], [0.09, 1.10], [0.095, 1.18], [0.08, 1.18], [0, 1.16]], clay, 12); for (let k = 0; k < 22; k++) leaf(o, [1.55, 1.17, 0.12], k * 2.4, 0.13 + 0.09 * chance(k), -0.9 + 0.09 * k, green[k % 3]);
    turned(o, -0.35, 0.22, [[0.045, 1.045], [0.05, 1.07], [0.03, 1.105], [0, 1.112]], dye.of('#c9a24a'), 12); turned(o, -2.95, 0.02, [[0.05, 1.045], [0.058, 1.13], [0.054, 1.13], [0, 1.07]], glass, 10);
    // behind: the long shelf, the machine, what is kept cold, the water
    brick(o, -4.95, 1.5, 0.05, 0.86, -3.94, -3.36, wood[1]); brick(o, -5.0, 1.55, 0.86, 0.90, -3.96, -3.32, wood[0]); for (let k = 0; k < 8; k++) brick(o, -4.9 + k * 0.8, -4.9 + k * 0.8 + 0.76, 0.12, 0.82, -3.355, -3.345, wood[2]);
    espresso(o, -3.75, 0.90, -3.62, dye);
    for (const y of [1.36, 1.74]) { brick(o, -4.95, -0.62, y, y + 0.03, -3.94, -3.72, wood[2]); for (const x of [-4.8, -2.8, -0.75]) brick(o, x - 0.02, x + 0.02, y - 0.12, y, -3.94, -3.76, dark); }
    for (let k = 0; k < 26; k++) { const up = k < 13, x = -4.82 + (k % 13) * 0.325; if (chance(k * 5.3) < 0.24) jar(o, x, up ? 1.39 : 1.77, -3.83, 0.055, 0.17, glass, pick(brew, k), dark); else bottle(o, x + 0.03 * chance(k), up ? 1.39 : 1.77, -3.83, 0.25 + 0.08 * chance(k * 2.1), pick(brew, k * 1.31), pick([dark, steel, cane[0]], k)); }
    for (let k = 0; k < 12; k++) turned(o, -2.6 + (k % 6) * 0.1, -3.7 + Math.floor(k / 6) * 0.1, [[0.034, 0.90], [0.028, 1.02], [0, 1.02]], glass, 8);
    turned(o, 1.2, -3.62, [[0.15, 0.90], [0.15, 1.24], [0.12, 1.29], [0.045, 1.33], [0.045, 1.37], [0, 1.37]], blue, 14); jar(o, 0.72, 0.90, -3.6, 0.09, 0.26, glass, dye.of('#e0a83e'), steel); jar(o, 0.48, 0.90, -3.62, 0.08, 0.22, glass, dye.of('#3f7a4a'), steel);
    // the slate: headings, and lines of chalk where the prices are
    brick(o, -0.42, 1.46, 1.40, 2.26, -3.95, -3.92, dark); brick(o, -0.37, 1.41, 1.45, 2.21, -3.922, -3.915, night);
    word(o, 'KOPI', 0.06, 2.06, -3.913, 0.1, chalk); word(o, 'MAKAN', 0.98, 2.06, -3.913, 0.1, chalk);
    for (const x of [-0.3, 0.6]) for (let k = 0; k < 7; k++) { const y = 1.97 - k * 0.072, w = 0.28 + 0.16 * chance(k + x * 9); stroke(o, [[x, y], [x + w * 0.5, y + 0.006], [x + w, y - 0.002]], 0.017, chalk, -3.913); stroke(o, [[x + 0.55, y], [x + 0.66, y]], 0.017, chalk, -3.913); }
    // the kitchen behind the hatch: a stove, a wok, pans on hooks, enamel plates with a blue rim
    brick(o, 2.3, 4.9, 0.05, 0.84, -3.9, -3.3, steel); brick(o, 2.25, 4.95, 0.84, 0.88, -3.92, -3.26, dye.of('#8d9496')); turned(o, 2.95, -3.6, [[0.08, 0.92], [0.17, 0.97], [0.23, 1.05], [0.22, 1.05], [0, 0.95]], black, 14); rod(o, [[3.16, 1.04, -3.55, 0.013], [3.42, 1.12, -3.42, 0.014]], wood[0], 6); turned(o, 3.75, -3.6, [[0.14, 0.92], [0.15, 1.10], [0.13, 1.10], [0, 1.08]], steel, 14); for (const x of [2.95, 3.75]) turned(o, x, -3.6, [[0.12, 0.88], [0.09, 0.92], [0, 0.92]], black, 10);
    brick(o, 2.4, 4.8, 1.72, 1.75, -3.95, -3.74, wood[2]); rod(o, [[2.4, 1.6, -3.78, 0.008], [4.8, 1.6, -3.78, 0.008]], steel, 5); for (let k = 0; k < 6; k++) { const x = 2.6 + k * 0.4; rod(o, [[x, 1.6, -3.78, 0.006], [x, 1.42, -3.77, 0.006]], black, 4); turned(o, x, -3.76, k % 2 ? [[0.02, 1.26], [0.075, 1.31], [0.07, 1.42], [0, 1.41]] : [[0.015, 1.3], [0.045, 1.33], [0.05, 1.42], [0, 1.41]], k % 2 ? steel : black, 10); }
    for (let k = 0; k < 9; k++) { turned(o, 4.45, -0.02 - 0.02, [[0.05, 0.99 + k * 0.014], [0.12, 1.004 + k * 0.014]], white[2], 16); turned(o, 4.45, -0.04, [[0.12, 1.004 + k * 0.014], [0.126, 1.008 + k * 0.014], [0.118, 1.01 + k * 0.014]], dye.of('#3f6ea0'), 16); }
    // the hatch: its sill, its shutter propped up, shells along the edge
    for (let k = 0; k < 19; k++) brick(o, 2.16 + k * 0.157, 2.16 + k * 0.157 + 0.151, 0.05, 0.94, -0.015, 0.02, pick(white, k * 4.1));
    brick(o, 2.1, 5.16, 0.94, 0.985, -0.22, 0.24, dark, wood[0]);
    placed(o, [3.62, 2.2, 0.03], 0, -1.18, q => { for (let k = 0; k < 14; k++) brick(q, -1.46 + k * 0.209, -1.46 + k * 0.209 + 0.203, -1.1, 0, -0.012, 0.014, pick(white, k * 3.3)); for (const y of [-0.95, -0.15]) brick(q, -1.46, 1.46, y - 0.04, y + 0.04, 0.014, 0.034, white[1]); });
    for (const x of [2.32, 4.92]) rod(o, [[x, 0.99, 0.18, 0.014], [x, 1.8, 1.0, 0.013]], cane[1], 6);
    for (let k = 0; k < 4; k++) garland(o, [2.2 + k * 0.73, 1.77, 1.05], [2.93 + k * 0.73, 1.77, 1.05], 0.13, 12, shells, cord);
    for (let k = 0; k < 13; k++) { const x = 2.25 + k * 0.235, long = 0.16 + 0.2 * chance(k * 1.9); rod(o, [[x, 1.77, 1.05, 0.003], [x, 1.77 - long, 1.05, 0.003]], cord, 3); lump(o, x, 1.76 - long, 1.05, 0.02, 0.022, 0.012, pick(shells, k * 1.3), 3, 6); }
    // over the counter: a beam, the tan cloth of the ceiling, the lamps of woven cane, two plants
    brick(o, -5.22, 5.22, 2.40, 2.54, -0.04, 0.05, dark); for (const z of [-1.3, -2.6]) brick(o, -5.2, 5.2, 2.40, 2.48, z - 0.03, z + 0.03, dark);
    sheet(o, (u, v) => [-5.1 + u * 10.2, 2.40 - 0.13 * Math.abs(Math.sin(u * Math.PI * 4)) * Math.sin(v * Math.PI) - 0.02 * Math.sin(u * 60) * v * (1 - v), -3.85 + v * 3.8], 48, 6, u => tan[Math.floor(u * 4) % 2]);
    for (const [x, z] of [[-3.9, 0.12], [-1.75, 0.16], [0.4, 0.1], [3.6, -1.6]]) {
      rod(o, [[x, 2.42, z, 0.005], [x, 2.02, z, 0.005]], black, 4);
      sheet(o, (u, v) => { const a = u * TAU, r = 0.05 + 0.17 * Math.sin(Math.min(1, v * 1.15) * 1.45); return [x + Math.cos(a) * r, 2.06 - v * 0.27, z + Math.sin(a) * r]; }, 22, 6, (u, v) => ((Math.floor(u * 22) + Math.floor(v * 6)) % 2 ? cane[0] : cane[1]));
      lump(o, x, 1.87, z, 0.05, 0.062, 0.05, light, 5, 9);
    }
    hanging(o, -2.85, 1.72, 0.34, 1, clay, green, cord); hanging(o, 1.72, 1.74, 0.32, 3, white[2], green, cord);
    // the roof: sheets of tin, one of them older; palm thatch hangs along its front
    sheet(o, (u, v) => [-5.55 + u * 11.1, 2.72 - v * 0.34 + 0.017 * Math.sin(u * TAU * 82), 1.32 - v * 5.9], 246, 1, u => { const n = Math.floor(u * 13); return n === 9 ? tin[4] : n === 4 ? tin[3] : tin[n % 3]; });
    brick(o, -5.5, 5.5, 2.60, 2.68, 1.16, 1.22, dark);
    fringe(o, -5.6, 5.6, 2.71, 1.25, 0.40, 0.045, straw.slice(3), 1, 0.05); fringe(o, -5.62, 5.62, 2.74, 1.29, 0.30, 0.055, straw, 2, 0.1);
  }, { [light]: LIT });
}

/// The roof beside it: four trunks, palm thatch, a white wall drawn on, a cold cabinet, a door of shells.
function terrace() {
  const dye = new Dye(), trunk = ['#8a6a48', '#7b5c3c'].map(h => dye.of(h)), white = WHITES.map(h => dye.of(h)), ink = dye.of('#2b3a4a'), red = dye.of('#c4452f'), sea = dye.of('#2f7f9a'), gold = dye.of('#dca02f'), leaf_ = dye.of('#3f7f45'), slab = ['#a79c8b', '#b2a796'].map(h => dye.of(h)), clay = ['#a8573d', '#96492f', '#b5664a'].map(h => dye.of(h)), tin = ['#3f7fa8', '#366f95', '#4b8db6'].map(h => dye.of(h)), hole = dye.of('#17130f'), shells = ['#f1e7d3', '#e2cdb0', '#d8b8a0', '#f8f4ea', '#c9a98a'].map(h => dye.of(h)), cord = dye.of('#d9cfb4'), frame = dye.of('#25282b'), cold = dye.of('#e9f4f4'), brew = BOTTLES.map(h => dye.of(h)), light = dye.of('#ffdf9c'), black = dye.of('#2c2b2a');
  return made(dye, o => {
    // concrete, a border of bricks laid on edge
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) brick(o, -3 + i, -3 + i + 0.985, -0.02, 0.055 + 0.004 * chance(i + j * 7), -4.2 + j * 1.03, -4.2 + j * 1.03 + 1.015, slab[(i + j) % 2]);
    for (let k = 0; k < 40; k++) brick(o, -3.06 + k * 0.153, -3.06 + k * 0.153 + 0.143, -0.02, 0.07 + 0.006 * chance(k), -0.07, 0.16, pick(clay, k)); for (const x of [-3.2, 3.0]) for (let k = 0; k < 27; k++) brick(o, x, x + 0.2, -0.02, 0.07 + 0.006 * chance(k + x), -4.2 + k * 0.155, -4.2 + k * 0.155 + 0.145, pick(clay, k * 2 + x));
    for (const [x, z, high] of [[-2.9, -0.15, 2.42], [2.9, -0.15, 2.42], [0, -0.12, 2.42], [-2.9, -4.1, 2.42], [2.9, -4.1, 2.42]]) rod(o, [0, 0.3, 0.6, 1].map(t => [x + 0.05 * Math.sin(t * 5 + x), t * high, z + 0.03 * Math.cos(t * 4 + x), 0.085 - 0.02 * t]), trunk[x > 0 ? 0 : 1], 9);
    for (const z of [-0.13, -4.1]) rod(o, [[-3.3, 2.44, z, 0.055], [0, 2.41, z, 0.05], [3.3, 2.44, z, 0.055]], trunk[0], 8);
    thatch(o, dye, 7.1, 0.75, -4.95, 3.4, 2.44); for (const [z, s] of [[0.75, 1], [-4.95, -1]]) fringe(o, -3.55, 3.55, 2.47, z, 0.2, 0.06, STRAW.map(h => dye.of(h)), 7 + s, 0.05 * s);
    // the wall and what was drawn on it; then the blue tin, its opening and the shells across it
    for (let k = 0; k < 21; k++) brick(o, -2.95 + k * 0.2, -2.95 + k * 0.2 + 0.196, 0.05, 2.2, -4.1, -4.06, pick(white, k * 1.9));
    const z = -4.055; sun(o, -2.35, 1.72, 0.32, gold, z); fish(o, -1.25, 1.62, 0.26, sea, white[2], z); fish(o, -0.35, 1.32, -0.19, red, white[2], z); turtle(o, -1.95, 0.98, 0.26, leaf_, ink, z); palm(o, 0.42, 0.62, 1.35, ink, leaf_, z);
    for (const [y, c] of [[0.38, sea], [0.5, ink], [0.62, sea]]) waves(o, -2.85, 1.1, y, 0.045, 0.5, 0.035, c, z); drops(o, -0.85, 0.95, 0.14, red, z); drops(o, 0.05, 1.86, 0.11, gold, z); patch(o, ring(-0.85, 0.95, 0.05), gold, z + 0.002); word(o, 'SENYUM', -1.0, 2.0, z, 0.1, ink);
    sheet(o, (u, v) => [1.27 + u * 0.32, 0.05 + v * 2.15, -4.08 + 0.014 * Math.sin(u * TAU * 3)], 18, 1, () => tin[0]); sheet(o, (u, v) => [2.55 + u * 0.38, 0.05 + v * 2.15, -4.08 + 0.014 * Math.sin(u * TAU * 4)], 22, 1, () => tin[2]); sheet(o, (u, v) => [1.59 + u * 0.96, 2.0 + v * 0.2, -4.08 + 0.014 * Math.sin(u * TAU * 9)], 36, 1, () => tin[1]);
    quad(o, [1.59, 0.05, -4.3], [2.55, 0.05, -4.3], [2.55, 2.0, -4.3], [1.59, 2.0, -4.3], hole);
    for (let k = 0; k < 11; k++) { const x = 1.64 + k * 0.087; rod(o, [[x, 2.0, -4.05, 0.003], [x, 0.22, -4.05, 0.003]], cord, 3); for (let j = 0; j < 11; j++) lump(o, x + 0.004 * Math.sin(j * 3 + k), 1.92 - j * 0.155 - 0.05 * chance(k), -4.045, 0.021, 0.026, 0.012, pick(shells, k * 13 + j), 2, 5); }
    // the cold cabinet: its shelves full, no name on it
    brick(o, 0.55, 1.2, 0.05, 0.22, -4.0, -3.42, frame); brick(o, 0.55, 1.2, 1.72, 1.92, -4.0, -3.42, frame); brick(o, 0.55, 0.59, 0.22, 1.72, -4.0, -3.42, frame); brick(o, 1.16, 1.2, 0.22, 1.72, -4.0, -3.42, frame); brick(o, 0.59, 1.16, 0.22, 1.72, -4.0, -3.97, cold);
    for (let j = 0; j < 4; j++) { const y = 0.26 + j * 0.36; brick(o, 0.59, 1.16, y - 0.014, y, -3.97, -3.48, cold); for (let k = 0; k < 6; k++) bottle(o, 0.64 + k * 0.092, y, -3.56, 0.24, brew[(j * 2 + (k >> 1)) % brew.length], pick([gold, red, white[2]], j + k), 7); }
    rod(o, [[1.13, 0.8, -3.40, 0.012], [1.13, 1.25, -3.40, 0.012]], cold, 5);
    for (const x of [-1.6, 0.2, 1.9]) { rod(o, [[x, 3.3, -1.9, 0.005], [x, 2.24, -1.9, 0.005]], black, 4); lump(o, x, 2.18, -1.9, 0.055, 0.07, 0.055, light, 5, 9); turned(o, x, -1.9, [[0.02, 2.24], [0.05, 2.23]], black, 8); }
  }, { [light]: LIT, [cold]: OWN });
}

// ------------------------------------------------------------------------------------------- what one sits at

const TIMBER = ['#8a6238', '#7a5430', '#9a7044', '#6b4828'];
/// A slab of a tree with its own edge, for four, and its two benches.
function slab() {
  const dye = new Dye(), wood = TIMBER.map(h => dye.of(h)), bark = dye.of('#54391f'), leg = dye.of('#5f4226');
  const plank = (o, z, long, wide, top, thick, seed) => {
    const edge = (u, s) => s * (wide / 2 + 0.035 * Math.sin(u * 9 + seed + s) + 0.02 * Math.sin(u * 23 + seed * 3 + s * 2));
    sheet(o, (u, v) => [(u - 0.5) * long + 0.02 * Math.sin(v * 7 + seed), top + 0.003 * Math.sin(v * 21), z + lerp(edge(u, -1), edge(u, 1), v)], 18, 7, (u, v) => (v < 0.09 || v > 0.91 ? bark : wood[Math.floor(chance(Math.floor(v * 7) * 5 + seed) * 4)]));
    for (const s of [-1, 1]) sheet(o, (u, v) => [(u - 0.5) * long, top - v * thick, z + edge(u, s) - s * v * 0.02], 18, 1, () => bark);
    for (const s of [-0.5, 0.5]) quad(o, [s * long, top - thick, z + edge(s + 0.5, 1) * Math.sign(s) * 0.95], [s * long, top - thick, z - edge(s + 0.5, 1) * Math.sign(s) * 0.95], [s * long, top, z - edge(s + 0.5, 1) * Math.sign(s)], [s * long, top, z + edge(s + 0.5, 1) * Math.sign(s)], wood[2]);
  };
  return made(dye, o => {
    plank(o, 0, 1.9, 0.74, 0.745, 0.06, 1); for (const s of [-1, 1]) { plank(o, s * 0.64, 1.7, 0.28, 0.465, 0.05, 3 + s); for (const x of [-0.6, 0.6]) brick(o, x - 0.05, x + 0.05, 0, 0.42, s * 0.64 - 0.11, s * 0.64 + 0.11, leg); }
    for (const x of [-0.66, 0.66]) brick(o, x - 0.045, x + 0.045, 0, 0.69, -0.26, 0.26, leg); brick(o, -0.62, 0.62, 0.22, 0.28, -0.03, 0.03, leg);
  });
}

/// The white hull that became a table: slats across it, two logs to sit on, and over it a bent bamboo with cloths tied to it.
function boat() {
  const dye = new Dye(), hull = dye.of('#eeebe2'), worn = dye.of('#cfc8b8'), stripe = dye.of('#3a7ca5'), red = dye.of('#b8483a'), slat = ['#e4dfd2', '#d3ccbb', '#ece8dd', '#b9a88c'].map(h => dye.of(h)), log = dye.of('#6f5238'), cut = dye.of('#c9a877'), bark = dye.of('#5a4029'), cane = dye.of('#b99a5c'), knot = dye.of('#8d7140'), cloths = ['#c8553d', '#f2ead6', '#e0a83e', '#3f7f8f', '#f6f1e2'].map(h => dye.of(h));
  const long = 3.7, wide = u => 0.47 * Math.pow(Math.sin(Math.PI * (0.045 + 0.91 * u)), 0.62), rise = u => 0.13 * Math.pow(Math.abs(u - 0.5) * 2, 3), arch = t => [lerp(-2.35, 2.3, t), 0.02 + 2.62 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.78 + 0.0)), 0.7), -0.98 + 0.5 * Math.sin(t * 2.6)];
  return made(dye, o => {
    sheet(o, (u, v) => { const a = Math.PI * v, w = wide(u); return [(u - 0.5) * long, 0.62 + rise(u) - Math.pow(Math.sin(a), 0.7) * (0.56 + rise(u) * 0.4), Math.cos(a) * w]; }, 26, 14, (u, v) => { const k = Math.abs(v - 0.5) * 2; return k > 0.86 ? stripe : k > 0.80 ? hull : k < 0.24 ? red : chance(Math.floor(u * 26) * 7 + Math.floor(v * 14)) < 0.16 ? worn : hull; });
    for (const s of [-1, 1]) rod(o, Array.from({ length: 15 }, (_, k) => { const u = k / 14; return [(u - 0.5) * long, 0.632 + rise(u), s * wide(u), 0.022]; }), worn, 6);
    for (let k = 0; k < 24; k++) { const u = (k + 1.1) / 25.2, w = wide(u) + 0.035, x = (u - 0.5) * long; brick(o, x - 0.062, x + 0.062, 0.615 + rise(u) * 0.55, 0.640 + rise(u) * 0.55 + 0.004 * chance(k), -w, w, pick(slat, k * 1.7)); }
    for (const s of [-1, 1]) { rod(o, [[-1.55, 0.335, s * 0.92, 0.132], [-0.4, 0.33, s * 0.90, 0.136], [0.7, 0.34, s * 0.93, 0.128], [1.5, 0.33, s * 0.91, 0.125]], bark, 12); for (const x of [-1.55, 1.5]) placed(o, [x, 0.332, s * 0.915], Math.sign(x) * Math.PI / 2, 0, q => { patch(q, ring(0, 0, x < 0 ? 0.131 : 0.124, undefined, 12), cut, 0.001); stroke(q, loop(ring(0, 0, 0.07, undefined, 10)), 0.008, log, 0.003); }); for (const x of [-1.05, 1.0]) rod(o, [[x, 0.1, s * 0.92 - 0.17, 0.10], [x, 0.1, s * 0.92 + 0.17, 0.10]], log, 8); }
    rod(o, Array.from({ length: 17 }, (_, k) => [...arch(k / 16), lerp(0.042, 0.02, k / 16)]), cane, 8);
    for (let k = 1; k < 16; k++) { const [x, y, z] = arch(k / 16), r = lerp(0.046, 0.024, k / 16); lump(o, x, y, z, r, r, r, knot, 3, 7); }
    [[0.36, 0], [0.47, 1], [0.58, 2], [0.69, 3], [0.80, 4]].forEach(([t, c]) => { const [x, y, z] = arch(t); sheet(o, (u, v) => [x + (u - 0.5) * 0.44 * (1 - 0.25 * v), y - 0.02 - v * (0.62 + 0.2 * chance(c)) - 0.05 * Math.sin(u * 3.1), z + 0.03 * Math.sin(u * 8 + v * 4 + c) * v], 7, 8, () => cloths[c]); });
  }, Object.fromEntries(cloths.map(c => [c, CLOTH])), (x, y, z) => { let up = 0; for (const t of [0.36, 0.47, 0.58, 0.69, 0.80]) { const a = arch(t); if (Math.abs(a[0] - x) < 0.3) up = Math.max(up, (a[1] - y) / 0.8); } return Math.min(1, Math.max(0, up)) * 0.7; });
}

/// A round top at the height of a knee, for the beach chairs. `kind`: broken tiles on a block, pale with a hole through it on a
/// log, or painted by hand on two tyres.
function low(kind) {
  const dye = new Dye(), grey = dye.of('#b8b0a2'), pale = dye.of('#ddd6c6'), block_ = dye.of('#9d9484'), dark = dye.of('#2a2622'), tiles = ['#b9583a', '#e9dfc8', '#c97a52', '#f2ead8', '#8f4630', '#d8c9a8'].map(h => dye.of(h)), wood = dye.of('#6f5238'), cut = dye.of('#c9a877'), tyre = dye.of('#e8e4d9'), groove = dye.of('#b9b4a8'), yellow = dye.of('#e3b23a'), orange = dye.of('#d96f2f'), red = dye.of('#b8352a'), black = dye.of('#1f1c1a'), blue = dye.of('#2f7f9a'), R = kind === 'mosaic' ? 0.47 : 0.43, top = 0.50;
  return made(dye, o => {
    if (kind === 'mosaic') {
      brick(o, -0.17, 0.17, 0, top - 0.05, -0.17, 0.17, block_); turned(o, 0, 0, [[0, top - 0.055], [R, top - 0.055], [R + 0.012, top - 0.03], [R, top - 0.002], [0, top - 0.002]], grey, 28);
      for (let r = 0; r < 6; r++) { const n = [5, 9, 14, 18, 23, 27][r], a0 = r * 0.073, a1 = (r + 1) * 0.073; for (let k = 0; k < n; k++) { const s = k * 7 + r * 31, a = (k + 0.08 + 0.12 * chance(s)) / n * TAU, b = (k + 0.92 - 0.12 * chance(s + 5)) / n * TAU, p = a0 + 0.007 + 0.008 * chance(s + 2), q = a1 - 0.004 - 0.01 * chance(s + 3), y = top + 0.002 * chance(s + 4), at = (t, w) => [Math.cos(t) * w, y, Math.sin(t) * w]; quad(o, at(b, p), at(b, q), at(a, q), at(a, p), pick(tiles, s * 1.3)); } }
    } else if (kind === 'hole') {
      rod(o, [[0.02, 0, 0, 0.19], [0, 0.24, 0, 0.175], [0, top - 0.06, 0, 0.18]], wood, 12); turned(o, 0, 0, [[0.055, top - 0.07], [R - 0.02, top - 0.07], [R, top - 0.055], [R, top - 0.01], [R - 0.012, top], [0.062, top], [0.055, top - 0.008], [0.055, top - 0.07]], pale, 30); turned(o, 0, 0, [[0.055, top - 0.06], [0, top - 0.06]], dark, 14);
      for (let k = 0; k < 26; k++) { const a = chance(k) * TAU, r = 0.09 + 0.31 * Math.sqrt(chance(k + 50)); lump(o, Math.cos(a) * r, top, Math.sin(a) * r, 0.008 + 0.008 * chance(k + 9), 0.0015, 0.008, k % 3 ? grey : block_, 2, 5); }
    } else {
      for (let k = 0; k < 2; k++) turned(o, 0, 0, [[0.19, 0.02 + k * 0.2], [0.27, 0.01 + k * 0.2], [0.315, 0.05 + k * 0.2], [0.32, 0.11 + k * 0.2], [0.315, 0.17 + k * 0.2], [0.27, 0.205 + k * 0.2], [0.19, 0.2 + k * 0.2]], tyre, 26); for (let k = 0; k < 2; k++) for (const y of [0.085, 0.135]) turned(o, 0, 0, [[0.321, y - 0.006 + k * 0.2], [0.316, y + k * 0.2], [0.321, y + 0.006 + k * 0.2]], groove, 26);
      turned(o, 0, 0, [[0, top - 0.085], [R - 0.01, top - 0.085], [R, top - 0.07], [R, top - 0.012], [R - 0.01, top], [0, top]], yellow, 30);
      placed(o, [0, top + 0.002, 0], 0, -Math.PI / 2, q => { patch(q, ring(0, 0, 0.17, undefined, 20), orange, 0); patch(q, ring(0, 0, 0.075, undefined, 14), black, 0.001); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, c = Math.cos(a), s = Math.sin(a), w = 0.13; patch(q, [[c * 0.19, s * 0.19], [Math.cos(a + w) * 0.27, Math.sin(a + w) * 0.27], [c * 0.35, s * 0.35], [Math.cos(a - w) * 0.27, Math.sin(a - w) * 0.27]].reverse().reverse(), k % 2 ? red : black, 0); } stroke(q, loop(ring(0, 0, 0.385, undefined, 28)), 0.022, blue, 0); for (let k = 0; k < 24; k++) { const a = (k + 0.5) / 24 * TAU; patch(q, ring(Math.cos(a) * 0.355, Math.sin(a) * 0.355, 0.009, undefined, 6), k % 2 ? orange : red, 0.001); } });
    }
  });
}

/// A folding beach chair: a white tube frame, a cloth hung between two bars, striped in the copy's own colour.
function chair() {
  const dye = new Dye(), tube = dye.of('#ece9e1'), own = dye.of('#ffffff'), light = dye.of('#f0ead9'), arm = dye.of('#a87f50'), line = v => (v < 0.45 ? [0.36 - v / 0.45 * 0.10 - 0.07 * Math.sin(v / 0.45 * Math.PI), 0.36 - v / 0.45 * 0.46] : [0.26 + (v - 0.45) / 0.55 * 0.66, -0.10 - (v - 0.45) / 0.55 * 0.34 - 0.05 * Math.sin((v - 0.45) / 0.55 * Math.PI)]);
  return made(dye, o => {
    sheet(o, (u, v) => { const [y, z] = line(v), x = (u - 0.5) * 0.5; return [x, y - 0.02 * (1 - (2 * u - 1) ** 2) * Math.sin(v * Math.PI), z]; }, 15, 14, u => { const k = Math.floor(u * 15); return k % 5 === 0 || k % 5 === 1 && k > 7 || k % 5 === 4 && k < 7 ? light : own; });
    for (const s of [-1, 1]) { const x = s * 0.275; rod(o, [[x, 0.01, 0.44, 0.0125], [x, 0.37, 0.37, 0.0125], [x, 0.34, 0.10, 0.0125], [x, 0.27, -0.12, 0.0125], [x, 0.94, -0.46, 0.0125]], tube, 7); rod(o, [[x + s * 0.012, 0.01, -0.44, 0.0125], [x + s * 0.012, 0.30, -0.16, 0.0125], [x + s * 0.012, 0.57, 0.20, 0.0125]], tube, 7); rod(o, [[x, 0.585, 0.22, 0.012], [x, 0.57, -0.27, 0.012]], tube, 6); brick(o, x - 0.024, x + 0.024, 0.592, 0.606, -0.2, 0.2, arm); }
    for (const [y, z] of [[0.37, 0.37], [0.94, -0.46], [0.012, 0.44], [0.012, -0.44]]) rod(o, [[-0.28, y, z, 0.0125], [0.28, y, z, 0.0125]], tube, 7);
  }, { [own]: ACCENT });
}

/// A stool cut from a trunk, ringed with white; and the high round one of the counter.
function stump() {
  const dye = new Dye(), bark = dye.of('#7a5a3c'), cut = dye.of('#d0ad7a'), ring_ = dye.of('#a67f50'), white = dye.of('#efece3');
  return made(dye, o => {
    turned(o, 0, 0, [[0.185, 0], [0.176, 0.06]], bark, 14); turned(o, 0, 0, [[0.179, 0.06], [0.175, 0.14]], white, 14); turned(o, 0, 0, [[0.173, 0.14], [0.168, 0.33]], bark, 14); turned(o, 0, 0, [[0.172, 0.33], [0.172, 0.39]], white, 14); turned(o, 0, 0, [[0.169, 0.39], [0.166, 0.455], [0.155, 0.465]], bark, 14); turned(o, 0, 0, [[0.155, 0.465], [0, 0.466]], cut, 14);
    placed(o, [0, 0.468, 0], 0, -Math.PI / 2, q => { for (const r of [0.05, 0.095, 0.13]) stroke(q, loop(ring(0.006, 0, r, r * 0.95, 14)), 0.006, ring_, 0); });
  });
}
function high() {
  const dye = new Dye(), wood = TIMBER.map(h => dye.of(h)), dark = dye.of('#4a3222');
  return made(dye, o => {
    turned(o, 0, 0, [[0, 0.70], [0.155, 0.70], [0.165, 0.715], [0.165, 0.735], [0.15, 0.748], [0, 0.75]], wood[0], 16);
    for (let k = 0; k < 4; k++) { const a = (k + 0.5) / 4 * TAU, c = Math.cos(a), s = Math.sin(a); rod(o, [[c * 0.19, 0, s * 0.19, 0.019], [c * 0.105, 0.71, s * 0.105, 0.021]], wood[3], 7); }
    rod(o, Array.from({ length: 13 }, (_, k) => { const a = k / 12 * TAU; return [Math.cos(a) * 0.165, 0.25, Math.sin(a) * 0.165, 0.011]; }), dark, 5);
  });
}

/// A long seat of split bamboo with a leaning back.
function lounge() {
  const dye = new Dye(), cane = ['#c3a063', '#b48f52', '#cdae74'].map(h => dye.of(h)), knot = dye.of('#8d7140'), cloth = ['#c8553d', '#f2ead6'].map(h => dye.of(h));
  const bar = (o, a, b, r, k) => { rod(o, [[...a, r], [...b, r]], pick(cane, k), 7); for (const t of [0.22, 0.5, 0.78]) { const p = a.map((v, i) => lerp(v, b[i], t + 0.05 * Math.sin(k))); lump(o, ...p, r * 1.12, r * 1.12, r * 1.12, knot, 2, 6); } };
  return made(dye, o => {
    for (const x of [-0.92, 0.92]) { bar(o, [x, 0, 0.34], [x, 0.62, 0.34], 0.03, x); bar(o, [x, 0, -0.32], [x, 0.98, -0.46], 0.03, x + 2); bar(o, [x, 0.60, 0.38], [x, 0.62, -0.42], 0.026, x + 4); }
    for (const z of [0.34, -0.32]) bar(o, [-0.98, 0.34, z], [0.98, 0.34, z], 0.03, z * 9); for (let k = 0; k < 13; k++) rod(o, [[-0.96, 0.385, 0.33 - k * 0.054, 0.024], [0.96, 0.385, 0.33 - k * 0.054, 0.024]], cane[k % 3], 6);
    for (let k = 0; k < 15; k++) { const x = -0.84 + k * 0.12; rod(o, [[x, 0.40, -0.35, 0.018], [x, 0.94, -0.465, 0.017]], cane[(k + 1) % 3], 6); } bar(o, [-0.98, 0.96, -0.47], [0.98, 0.96, -0.47], 0.03, 5);
    for (const x of [-0.62, 0.55]) lump(o, x, 0.55, -0.31, 0.21, 0.17, 0.075, cloth[x > 0 ? 1 : 0], 7, 14);
  });
}

// ------------------------------------------------------------------------------------------- the garden

/// Painted pallets, stood on edge: 4.8 m of fence.
function pallets() {
  const dye = new Dye(), paint = ['#7d5aa0', '#e0739a', '#e58a35', '#e9c440', '#5f9e55', '#c9463a', '#4a90ae'].map(h => dye.of(h)), bare = dye.of('#9a8262');
  return made(dye, o => {
    for (const y of [0.2, 0.62, 1.0]) brick(o, -2.4, 2.4, y, y + 0.09, -0.055, -0.02, bare);
    for (let k = 0; k < 32; k++) { const x = -2.36 + k * 0.15, top = 1.16 + 0.05 * Math.floor(k / 8 % 2) + 0.025 * chance(k), c = paint[Math.floor(k / 32 * 7 + chance(k * 3.3) * 2.4) % 7]; brick(o, x, x + 0.115, 0.03 + 0.02 * chance(k + 4), top, -0.02, 0.004, c); }
    for (const x of [-2.36, -0.8, 0.8, 2.3]) brick(o, x, x + 0.08, 0, 1.12, -0.12, -0.055, bare);
  });
}
/// 2.4 m of low white pickets, each its own height; and as much of rough branches, driven in and tied.
function pickets() {
  const dye = new Dye(), white = WHITES.map(h => dye.of(h)), wire = dye.of('#8a7a5e');
  return made(dye, o => {
    for (const y of [0.2, 0.48]) brick(o, -1.2, 1.2, y, y + 0.05, -0.04, -0.012, white[1]);
    for (let k = 0; k < 16; k++) { const x = -1.17 + k * 0.15, h = 0.62 + 0.09 * chance(k * 2.7), l = 0.03 * (chance(k + 7) - 0.5), c = pick(white, k); placed(o, [x + 0.045, 0, 0], 0, 0, q => { quad(q, [-0.045, 0, 0.012], [0.045, 0, 0.012], [0.045 + l, h - 0.05, 0.012], [-0.045 + l, h - 0.05, 0.012], c); triangle(q, [-0.045 + l, h - 0.05, 0.012], [0.045 + l, h - 0.05, 0.012], [l, h, 0.012], c); quad(q, [0.045, 0, -0.012], [-0.045, 0, -0.012], [-0.045 + l, h - 0.05, -0.012], [0.045 + l, h - 0.05, -0.012], c); triangle(q, [0.045 + l, h - 0.05, -0.012], [-0.045 + l, h - 0.05, -0.012], [l, h, -0.012], c); for (const s of [-1, 1]) quad(q, [s * 0.045, 0, -0.012 * s], [s * 0.045, 0, 0.012 * s], [s * 0.045 + l, h - 0.05, 0.012 * s], [s * 0.045 + l, h - 0.05, -0.012 * s], c); }); }
    rod(o, [[-1.2, 0.36, 0.016, 0.004], [1.2, 0.35, 0.016, 0.004]], wire, 3);
  });
}
function branches() {
  const dye = new Dye(), wood = ['#8f7d66', '#7c6a54', '#a3917a', '#6b5a46'].map(h => dye.of(h)), rope = dye.of('#c9b68c');
  return made(dye, o => {
    for (let k = 0; k < 9; k++) { const x = -1.16 + k * 0.29, h = 0.85 + 0.4 * chance(k * 3.1), l = 0.16 * (chance(k + 11) - 0.5); rod(o, [[x, -0.05, 0, 0.026], [x + l * 0.4, h * 0.5, 0.02 * Math.sin(k), 0.022], [x + l, h, 0.03 * Math.cos(k), 0.013]], wood[k % 4], 6); if (k % 2) rod(o, [[x + l * 0.6, h * 0.66, 0, 0.013], [x + l + 0.13, h * 0.9, 0.05, 0.008]], wood[(k + 1) % 4], 5); }
    for (const [y, s] of [[0.36, 1], [0.70, 2]]) rod(o, Array.from({ length: 7 }, (_, k) => [-1.24 + k * 0.413, y + 0.05 * Math.sin(k * 1.9 + s), 0.032 * (k % 2 ? 1 : -1), 0.017]), wood[s], 6);
    for (let k = 0; k < 9; k += 2) for (const y of [0.37, 0.71]) lump(o, -1.16 + k * 0.29, y, 0, 0.035, 0.028, 0.035, rope, 3, 6);
  });
}

/// The trunk by the way in, white rope round it, a board for everywhere one could go from here.
const WAYS = [['PANTAI', '#3f7f8f', 0.35], ['KOPI', '#8a4a2c', -0.5], ['OMBAK', '#2f6a9a', 0.8], ['NUSA PENIDA', '#d9892f', 0.12], ['KOTA', '#5f9e55', -0.95], ['PULANG', '#b8483a', -0.2], ['BULAN', '#4b4a78', 1.05]];
function signs() {
  const dye = new Dye(), bark = dye.of('#6f5840'), rope = dye.of('#ece7da'), cream = dye.of('#f5efde'), back = dye.of('#8d7350'), paints = WAYS.map(w => dye.of(w[1]));
  return made(dye, o => {
    rod(o, [[0, -0.05, 0, 0.13], [0.03, 0.8, 0.01, 0.115], [-0.01, 1.7, -0.02, 0.10], [0.03, 2.55, 0, 0.085], [0.10, 2.95, 0.03, 0.05]], bark, 10); rod(o, [[0.03, 2.3, 0, 0.05], [-0.28, 2.75, 0.05, 0.03], [-0.36, 3.05, 0.02, 0.014]], bark, 7);
    rod(o, Array.from({ length: 61 }, (_, k) => { const a = k / 60 * TAU * 10; return [0.02 + Math.cos(a) * 0.125, 0.42 + k / 60 * 0.42, Math.sin(a) * 0.125, 0.021]; }), rope, 5);
    WAYS.forEach(([text, , turn], k) => { const y = 1.12 + k * 0.225, w = text.length * 0.036 + 0.17, s = turn < 0 ? -1 : 1; placed(o, [0.01, y, 0], turn, 0.05 * (chance(k) - 0.5), q => { brick(q, -w, w, 0, 0.155, 0.115, 0.135, back, paints[k]); quad(q, [-w, 0, 0.136], [w, 0, 0.136], [w, 0.155, 0.136], [-w, 0.155, 0.136], paints[k]); triangle(q, ...(s > 0 ? [[w, 0, 0.136], [w + 0.1, 0.0775, 0.136], [w, 0.155, 0.136]] : [[-w, 0.155, 0.136], [-w - 0.1, 0.0775, 0.136], [-w, 0, 0.136]]), paints[k]); word(q, text, 0, 0.04, 0.138, 0.075, cream); }); });
  });
}

/// The plain one that stands by the way in until then: an oval, green with white letters, a cup under the word.
function sign(name) {
  const dye = new Dye(), green = dye.of('#23493a'), edge = dye.of('#f1ecdd'), post = dye.of('#7a5a3c');
  return made(dye, o => {
    for (const x of [-0.5, 0.5]) rod(o, [[x, -0.05, -0.03, 0.045], [x * 0.98, 2.35, -0.03, 0.036]], post, 8);
    placed(o, [0, 1.72, 0], 0, 0, q => {
      for (const [r, h, z, c, out] of [[0.82, 0.52, 0.02, edge, 1], [0.78, 0.48, 0.022, green, 1]]) patch(q, ring(0, 0, r, h, 36), c, z);
      patch(q, ring(0, 0, 0.82, 0.52, 36).reverse(), green, -0.02); const rim = ring(0, 0, 0.82, 0.52, 36); rim.forEach((p, i) => { const n = rim[(i + 1) % 36]; quad(q, [p[0], p[1], -0.02], [n[0], n[1], -0.02], [n[0], n[1], 0.02], [p[0], p[1], 0.02], green); });
      stroke(q, loop(ring(0, 0, 0.71, 0.41, 36)), 0.012, edge, 0.024); word(q, name, 0, 0.0, 0.024, 0.22, edge);
      patch(q, [[-0.1, -0.12], [-0.075, -0.24], [0.075, -0.24], [0.1, -0.12]], edge, 0.024); stroke(q, ring(0.1, -0.165, 0.04, 0.04, 8, -1.4, 1.5), 0.014, edge, 0.024); stroke(q, [[-0.15, -0.265], [0.15, -0.265]], 0.014, edge, 0.024);
      for (const s of [-1, 1]) { stroke(q, [[s * 0.42, -0.08], [s * 0.27, -0.24]], 0.018, edge, 0.024); patch(q, ring(s * 0.43, -0.07, 0.03, 0.045, 10), edge, 0.024); }
    });
  });
}

/// The house's own sign, drawn by hand after it: a round green plate, « put.in Coffee » in broad round letters, a line, a cup
/// that steams, a fork and a spoon. The plate is one unit across; x to the right, y up, from its middle.
function plate(q, z, dyes) {
  const { green, white } = dyes, B = 0.034, X = 0.143, foot = -0.076, T = 0.0065;      // a letter's stroke, its height, the line it stands on; the fine line of the drawings
  const arc = (x, y, rx, ry, w, from, to, n) => { const at = (k, d) => { const a = (from + (to - from) * k / n) * Math.PI / 180; return [x + Math.cos(a) * (rx - d), y + Math.sin(a) * (ry - d), z + 0.003]; }; for (let k = 0; k < n; k++) quad(q, at(k, 0), at(k + 1, 0), at(k + 1, w), at(k, w), white); };
  const bar = (x0, x1, y0, y1) => quad(q, [x0, y0, z + 0.003], [x1, y0, z + 0.003], [x1, y1, z + 0.003], [x0, y1, z + 0.003], white);
  const pen = (points, w = T) => { for (let i = 1; i < points.length; i++) { const [a, b] = points[i - 1], [c, d] = points[i], l = Math.hypot(c - a, d - b) || 1, u = (c - a) / l * w / 2, v = (d - b) / l * w / 2; quad(q, [a - u * 0.6 + v, b - v * 0.6 - u, z + 0.003], [c + u * 0.6 + v, d + v * 0.6 - u, z + 0.003], [c + u * 0.6 - v, d + v * 0.6 + u, z + 0.003], [a - u * 0.6 - v, b - v * 0.6 + u, z + 0.003], white); } };
  patch(q, ring(0, 0, 0.5, 0.5, 56), green, z);
  arc(0, 0, 0.494, 0.494, 0.014, 0, 360, 56);
  // Coffee
  arc(-0.3385, foot + 0.1085, 0.1105, 0.1105, B, 42, 318, 22);
  arc(-0.165, foot + X / 2, 0.076, 0.0745, B, 0, 360, 24);
  for (const x of [-0.05, 0.034]) { bar(x, x + B, foot, foot + 0.181); arc(x + 0.054, foot + 0.181, 0.054, 0.054, B, 82, 180, 8); }
  bar(-0.076, 0.098, foot + X - 0.03, foot + X);
  for (const x of [0.189, 0.357]) { arc(x, foot + X / 2, 0.076, 0.0745, B, 0, 318, 22); bar(x - 0.05, x + 0.074, foot + X / 2 - 0.0135, foot + X / 2 + 0.0135); }
  // put.in, small, above
  const b = 0.0105, x = 0.041, on = 0.185, round = (cx, from, to) => arc(cx, on + x / 2, 0.021, 0.0212, b, from, to, 14), hump = (cx, up) => arc(cx, up ? on + x - 0.0195 : on + 0.0195, 0.0205, 0.0205, b, up ? 0 : 180, up ? 180 : 360, 9);
  bar(-0.414, -0.414 + b, on - 0.018, on + x); round(-0.391, 0, 360);
  hump(-0.338, false); bar(-0.3585, -0.3585 + b, on + 0.0195, on + x); bar(-0.3175 - b, -0.3175, on, on + x);
  bar(-0.3005, -0.3005 + b, on + 0.004, on + x + 0.015); bar(-0.309, -0.2785, on + x - 0.0095, on + x); arc(-0.2865, on + 0.0135, 0.014, 0.0135, b, 180, 285, 5);
  arc(-0.262, on + 0.0068, 0.0068, 0.0068, 0.0066, 0, 360, 9);
  bar(-0.245, -0.245 + b, on, on + x); arc(-0.23975, on + x + 0.0125, 0.0066, 0.0066, 0.0064, 0, 360, 9);
  hump(-0.2065, true); bar(-0.227, -0.227 + b, on, on + x); bar(-0.186 - b, -0.186, on, on + x - 0.0195);
  bar(-0.41, 0.44, -0.113, -0.097);
  // the cup and its saucer
  const cx = -0.085, side = 0.0575, top = -0.235, low = -0.351;
  pen([[cx - side, top], [cx + side, top]]); pen([[cx - side, top], ...Array.from({ length: 7 }, (_, k) => { const a = Math.PI * (1 + k / 12); return [cx - side + 0.034 + Math.cos(a) * 0.034, low + 0.034 + Math.sin(a) * 0.034]; }), ...Array.from({ length: 7 }, (_, k) => { const a = Math.PI * (1.5 + k / 12); return [cx + side - 0.034 + Math.cos(a) * 0.034, low + 0.034 + Math.sin(a) * 0.034]; }), [cx + side, top]]);
  pen([[cx - side + 0.012, top - 0.022], [cx + side - 0.012, top - 0.022]]);
  arc(cx + side, top - 0.043, 0.0285, 0.0285, T, -88, 88, 10);
  pen([[cx - 0.078, low - 0.012], [cx + 0.078, low - 0.012]]); pen([[cx - 0.05, low - 0.025], [cx + 0.05, low - 0.025]]);
  for (const s of [-0.031, 0, 0.031]) pen(Array.from({ length: 9 }, (_, k) => [cx + s + 0.0065 * Math.sin(k / 8 * TAU), top + 0.014 + k / 8 * 0.055]));
  // a fork and a spoon, crossed
  const mid = [0.207, -0.256], lean = 0.52, tip = (way, u, v) => [mid[0] + way * (u * Math.sin(lean)) + v * Math.cos(lean), mid[1] + u * Math.cos(lean) - way * v * Math.sin(lean)];
  pen(Array.from({ length: 17 }, (_, k) => { const a = k / 16 * TAU; return tip(1, 0.083 + Math.sin(a) * 0.031, Math.cos(a) * 0.0205); })); for (const v of [-0.0055, 0.0055]) pen([tip(1, 0.053, v), tip(1, -0.112, v)]); pen([tip(1, -0.112, -0.0055), tip(1, -0.112, 0.0055)]);
  pen([tip(-1, 0.114, -0.021), tip(-1, 0.066, -0.021), tip(-1, 0.05, -0.0055), tip(-1, -0.112, -0.0055), tip(-1, -0.112, 0.0055), tip(-1, 0.05, 0.0055), tip(-1, 0.066, 0.021), tip(-1, 0.114, 0.021)]); for (const v of [-0.007, 0.007]) pen([tip(-1, 0.114, v), tip(-1, 0.07, v)]);
}
/// It hangs from a beam between two posts, a bulb over it for the evening, and is read from either side.
function ownSign() {
  const dye = new Dye(), green = dye.of('#2b5a43'), rim = dye.of('#1a3427'), white = dye.of('#f6f3ea'), light = dye.of('#ffdc9a'), cap = dye.of('#2c2b2a'), post = dye.of('#7a5a3c'), beam = dye.of('#6a4d33'), rope = dye.of('#c9b68c'), D = 1.12, y = 1.66;
  return made(dye, o => {
    for (const x of [-0.72, 0.72]) rod(o, [[x, -0.05, 0, 0.047], [x * 0.985, 1.3, 0.006, 0.042], [x * 0.98, 2.5, 0, 0.037]], post, 9);
    rod(o, [[-0.9, 2.43, 0, 0.034], [0, 2.41, 0, 0.037], [0.9, 2.43, 0, 0.033]], beam, 9);
    for (const x of [-0.71, 0.71]) for (const h of [2.39, 2.42, 2.45]) rod(o, ring(x, h, 0.046, 0.046, 10).map(([a], k) => [a, h + 0.012 * Math.sin(k), Math.sin(k / 10 * TAU) * 0.047, 0.008]), rope, 4);
    for (const x of [-0.27, 0.27]) rod(o, [[x, 2.42, 0.036, 0.007], [x, 2.38, 0.03, 0.007], [x, y + Math.sqrt(0.25 * D * D - x * x) - 0.03, 0, 0.007]], rope, 5);
    const scaled = (turn, z) => placed(o, [0, y, 0], turn, 0, q => { const flat = []; plate(flat, 0, { green, white }); for (let i = 0; i < flat.length; i += 7) q.push(flat[i] * D, flat[i + 1] * D, z + flat[i + 2], flat[i + 3], flat[i + 4], flat[i + 5], flat[i + 6]); });
    scaled(0, 0.014); scaled(Math.PI, 0.014);
    rod(o, [[0, 2.41, 0, 0.006], [0, 2.355, 0, 0.006]], cap, 5); turned(o, 0, 0, [[0.014, 2.33], [0.017, 2.345], [0.014, 2.365], [0.001, 2.368]], cap, 10); lump(o, 0, 2.304, 0, 0.03, 0.036, 0.03, light, 7, 10);
    const edge = ring(0, y, D / 2, D / 2, 56); edge.forEach((p, i) => { const n = edge[(i + 1) % 56]; quad(o, [p[0], p[1], -0.014], [n[0], n[1], -0.014], [n[0], n[1], 0.014], [p[0], p[1], 0.014], rim); });
  }, { [light]: LIT });
}

/// Two boards against the fence: the big one painted with a palm, the sun and the sea, the other yellowed by the years.
/// `name`: what the big one also says, on its painted sea.
function boards(name = '') {
  const dye = new Dye(), blue = dye.of('#2f7fae'), deep = dye.of('#1f5a84'), cream = dye.of('#f1e8d2'), sand = dye.of('#e3c58d'), gold = dye.of('#eaa62f'), leaf_ = dye.of('#2f6f4a'), trunk = dye.of('#6b4528'), red = dye.of('#cf4f35'), wax = dye.of('#e2cf9a'), edge = dye.of('#b88a4a'), dark = dye.of('#2c2b2a');
  const half = (t, w) => w * Math.pow(Math.sin(Math.PI * (0.035 + 0.945 * t)), 0.6), THIN = 0.085;
  const one = (q, long, w, part, foot) => { turned(q, 0, 0, [[0, 0.015], ...Array.from({ length: 21 }, (_, k) => [half(k / 20, w), 0.02 + k / 20 * long]), [0, long + 0.022]], part, 22, THIN); if (foot) for (const x of [-0.12, 0, 0.12]) brick(q, x - 0.005, x + 0.005, 0.10 + Math.abs(x) * 0.6, 0.26 + Math.abs(x) * 0.6, -0.13, -0.015, dark); };
  return made(dye, o => {
    placed(o, [0, 0, 0.42], 0.06, -0.16, q => {
      const L = 2.75, W = 0.31, z = (x, y) => { const w = half(Math.min(1, Math.max(0, (y - 0.02) / L)), W); return THIN * Math.sqrt(Math.max(0, w * w - x * x)) + 0.004; }, in_ = (y, k = 0.97) => half((y - 0.02) / L, W) * k;
      one(q, L, W, cream, true);
      const band_ = (y0, y1, part, curl) => { const n = 10; for (let j = 0; j < 5; j++) { const a = lerp(y0, y1, j / 5), b = lerp(y0, y1, (j + 1) / 5); for (let k = 0; k < n; k++) { const u = k / n * 2 - 1, v = (k + 1) / n * 2 - 1, p = (s, y, up) => { const yy = y + (up ? curl * Math.sin(s * 5.5) : 0), x = s * in_(yy); return [x, yy, z(x, yy) + 0.001]; }; quad(q, p(u, a, j === 0 ? 0 : 0), p(v, a, 0), p(v, b, j === 4), p(u, b, j === 4), part); } } };
      band_(0.12, 0.98, deep, 0); band_(0.98, 1.34, blue, 0.05); const w2 = (x, y) => z(x, y) + 0.004;
      for (const [y, c] of [[0.42, blue], [name ? 0.56 : 0.64, cream], [name ? 0.92 : 0.86, blue], [1.14, cream], [1.28, cream]]) waves(q, -in_(y, 0.86), in_(y, 0.86), y, 0.028, 0.2, 0.024, c, w2);
      patch(q, [[-0.24, 1.42], [0.02, 1.40], [0.24, 1.44], [0.14, 1.53], [-0.1, 1.55]], sand, z); palm(q, -0.09, 1.50, 0.92, trunk, leaf_, w2); sun(q, 0.12, 2.05, 0.13, gold, z); fish(q, 0.03, 0.27, 0.085, gold, deep, w2); drops(q, -0.13, 1.03, 0.045, red, w2); stroke(q, [[-0.05, 2.5], [0.0, 2.54], [0.05, 2.5]], 0.012, dark, z); stroke(q, [[0.06, 2.42], [0.1, 2.45], [0.14, 2.42]], 0.012, dark, z);
      const k = 0.0168; let at = -span(name) / 2 * k; for (const c of name) { for (const line of pen(c)) stroke(q, line.map(([a, b]) => [at + a * k, 0.69 + b * k]), 0.026, gold, w2); at += advance(c) * k; }
    });
    placed(o, [0.92, 0, 0.36], -0.1, -0.15, q => { one(q, 2.35, 0.27, wax, true); const z = (x, y) => THIN * Math.sqrt(Math.max(0, half((y - 0.02) / 2.35, 0.27) ** 2 - x * x)) + 0.004; stroke(q, [[0, 0.1], [0, 1.2], [0, 2.3]], 0.014, edge, z); stroke(q, [[-0.2, 1.72], [0.21, 1.86]], 0.05, red, z); stroke(q, [[-0.2, 1.62], [0.21, 1.76]], 0.025, blue, z); });
  });
}

/// A seesaw in three colours, one end down.
function seesaw() {
  const dye = new Dye(), green = dye.of('#3f8f4f'), red = dye.of('#c9402f'), blue = dye.of('#2f6fa8'), yellow = dye.of('#e8b83c');
  return made(dye, o => {
    for (const s of [-1, 1]) { rod(o, [[-0.34, 0, s * 0.17, 0.04], [0, 0.5, s * 0.17, 0.04], [0.34, 0, s * 0.17, 0.04]], blue, 8); } rod(o, [[0, 0.49, -0.24, 0.035], [0, 0.49, 0.24, 0.035]], blue, 8);
    const tip = 0.24, c = Math.cos(tip), s = Math.sin(tip), at = (u, y) => [u * c - y * s, 0.53 + u * s + y * c], plank = (a, b, part) => { const p = [at(a, 0), at(b, 0), at(b, 0.05), at(a, 0.05)]; for (const z of [1, -1]) { const f = p.map(([x, y]) => [x, y, z * 0.13]); quad(o, ...(z > 0 ? f : f.reverse()), part); } quad(o, [...p[3], 0.13], [...p[2], 0.13], [...p[2], -0.13], [...p[3], -0.13], part); quad(o, [...p[0], -0.13], [...p[1], -0.13], [...p[1], 0.13], [...p[0], 0.13], part); };
    plank(-1.55, 0, green); plank(0, 1.55, red); for (const u of [-1.55, 1.55]) { const p = [at(u, 0), at(u, 0.05)], f = [[...p[0], -0.13], [...p[0], 0.13], [...p[1], 0.13], [...p[1], -0.13]]; quad(o, ...(u > 0 ? f.reverse() : f), yellow); }
    for (const u of [-1.05, 1.05]) { const a = at(u, 0.05), b = at(u, 0.30); rod(o, [[...a, 0, 0.016], [...b, 0, 0.016]], blue, 6); rod(o, [[...b, -0.14, 0.016], [...b, 0.14, 0.016]], blue, 6); const e = at(u * 1.3, 0.055); brick(o, e[0] - 0.13, e[0] + 0.13, e[1] - 0.012, e[1] + 0.014, -0.15, 0.15, yellow); }
  });
}
/// A swing between two trestles, facing the sea.
function swing() {
  const dye = new Dye(), pole = ['#8f7a5c', '#7d694c'].map(h => dye.of(h)), rope = dye.of('#d9cfb4'), seat = dye.of('#3f8f86'), flag = ['#e8b83c', '#c9402f', '#f3ead4'].map(h => dye.of(h));
  return made(dye, o => {
    for (const x of [-1.25, 1.25]) { rod(o, [[x * 1.12, -0.05, 0.85, 0.06], [x, 2.5, 0.04, 0.045]], pole[0], 8); rod(o, [[x * 1.12, -0.05, -0.85, 0.06], [x, 2.5, -0.04, 0.045]], pole[1], 8); rod(o, [[x * 1.05, 0.95, 0.56, 0.03], [x * 1.05, 0.95, -0.56, 0.03]], pole[1], 6); }
    rod(o, [[-1.55, 2.47, 0, 0.055], [0, 2.44, 0, 0.055], [1.55, 2.47, 0, 0.05]], pole[0], 8);
    for (const x of [-0.34, 0.34]) { rod(o, [[x, 2.42, 0, 0.011], [x, 1.4, 0.05, 0.011], [x, 0.5, 0.12, 0.011]], rope, 5); lump(o, x, 2.45, 0, 0.03, 0.07, 0.07, rope, 4, 8); } brick(o, -0.42, 0.42, 0.47, 0.505, 0.0, 0.24, seat);
    for (let k = 0; k < 9; k++) { const x = -1.1 + k * 0.25; triangle(o, [x, 2.38, 0.06], [x + 0.08, 2.2, 0.06], [x + 0.16, 2.38, 0.06], flag[k % 3]); triangle(o, [x + 0.16, 2.38, 0.06], [x + 0.08, 2.2, 0.06], [x, 2.38, 0.06], flag[k % 3]); }
  });
}
/// The shade sail, the green of old olives, on four poles.
function sail() {
  const dye = new Dye(), cloth = ['#b3a23c', '#a89736'].map(h => dye.of(h)), pole = dye.of('#8a6a48'), rope = dye.of('#d9cfb4'), C = [[-2.5, 2.85, 1.7], [2.5, 2.45, 1.8], [2.4, 3.05, -1.7], [-2.4, 2.4, -1.8]];
  const at = (u, v) => { const p = [0, 1, 2].map(k => lerp(lerp(C[3][k], C[2][k], u), lerp(C[0][k], C[1][k], u), v)), in_ = 0.34; return [p[0] * (1 - in_ * 0.32 * Math.sin(v * Math.PI)), p[1] - 0.22 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI), p[2] * (1 - in_ * Math.sin(u * Math.PI) * 0.5)]; };
  return made(dye, o => {
    sheet(o, at, 16, 12, (u, v) => (Math.floor(v * 6) % 2 ? cloth[0] : cloth[1]));
    for (const [x, y, z] of C) { const px = x * 1.12, pz = z * 1.14; rod(o, [[px, -0.05, pz, 0.055], [px * 1.015, y + 0.25, pz * 1.015, 0.04]], pole, 8); rod(o, [[px * 1.014, y + 0.1, pz * 1.014, 0.008], [x, y, z, 0.008]], rope, 4); }
  }, {}, null);
}
/// A round white tub for a tree, black sand in it.
function tub() {
  const dye = new Dye(), white = dye.of('#e6e2d7'), stain = dye.of('#c5bfb0'), soil = dye.of('#3a3632'), fallen = ['#b5793a', '#8f4a2c', '#c9a040'].map(h => dye.of(h));
  return made(dye, o => {
    turned(o, 0, 0, [[0.50, 0], [0.53, 0.05]], stain, 24); turned(o, 0, 0, [[0.53, 0.05], [0.585, 0.40], [0.60, 0.42], [0.60, 0.48], [0.585, 0.49], [0.52, 0.49], [0.51, 0.42]], white, 24); turned(o, 0, 0, [[0.52, 0.425], [0.2, 0.45], [0, 0.46]], soil, 18);
    for (let k = 0; k < 9; k++) leaf(o, [0.4 * (chance(k) - 0.5), 0.455, 0.4 * (chance(k + 20) - 0.5)], k * 2.1, 0.13, 0.05, fallen[k % 3]);
  });
}
/// What the sea leaves: a trunk worn grey, a root in the air. `n`: which of the two.
function drift(n) {
  const dye = new Dye(), wood = ['#a89a86', '#978a76', '#b8ab98', '#857863'].map(h => dye.of(h));
  return made(dye, o => {
    if (n) { rod(o, [[-1.5, 0.12, 0.1, 0.13], [-0.6, 0.15, 0, 0.16], [0.4, 0.2, 0.08, 0.15], [1.3, 0.3, -0.05, 0.10], [1.8, 0.52, -0.12, 0.05]], wood[0], 10); rod(o, [[-0.4, 0.2, 0, 0.08], [-0.2, 0.5, 0.3, 0.05], [0.05, 0.62, 0.55, 0.02]], wood[1], 7); rod(o, [[0.6, 0.24, 0.02, 0.06], [0.9, 0.55, -0.3, 0.03], [0.85, 0.8, -0.42, 0.012]], wood[2], 6); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; rod(o, [[-1.48, 0.14, 0.1, 0.05], [-1.7, 0.14 + Math.sin(a) * 0.2 + 0.08, 0.1 + Math.cos(a) * 0.22, 0.028], [-1.85, 0.2 + Math.sin(a) * 0.4, 0.1 + Math.cos(a) * 0.38, 0.01]], wood[k % 4], 5); } return; }
    rod(o, [[-0.9, 0.07, 0, 0.075], [-0.1, 0.09, 0.12, 0.085], [0.7, 0.10, 0.05, 0.06], [1.15, 0.2, -0.05, 0.02]], wood[2], 8); rod(o, [[0.1, 0.1, 0.1, 0.05], [0.35, 0.28, 0.4, 0.03], [0.4, 0.4, 0.62, 0.01]], wood[1], 6); rod(o, [[-0.6, 0.05, -0.35, 0.03], [0.1, 0.06, -0.5, 0.035], [0.6, 0.06, -0.38, 0.018]], wood[3], 6);
  });
}
/// The creeper of the upper beach: runners over the sand, leaves cut in two like a goat's foot, a few purple flowers.
function creeper(leaves) {
  const dye = new Dye(), green = ['#5c9440', '#4b8236', '#6fa34a', '#83ab4e'].map(h => dye.of(h)), stem = dye.of('#8a6a4a'), purple = ['#a65a9a', '#8a3f84'].map(h => dye.of(h)), R = 1.25;
  return made(dye, o => {
    if (leaves > 60) for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + 0.3; rod(o, [0, 0.4, 0.75, 1.1].map((r, i) => [Math.cos(a + r * 0.5 * Math.sin(k)) * r * R, 0.012 + 0.01 * (i % 2), Math.sin(a + r * 0.5 * Math.sin(k)) * r * R, 0.006]), stem, 3); }
    for (let k = 0; k < leaves; k++) {
      const r = Math.sqrt((k + 0.4) / leaves) * R * (0.82 + 0.3 * chance(k * 1.7)), a = k * 2.39996, x = Math.cos(a) * r, z = Math.sin(a) * r, s = (leaves > 60 ? 0.066 : 0.14) * (0.75 + 0.5 * chance(k + 31)), y = 0.02 + 0.07 * chance(k + 7) * (1 - r / R * 0.7), t = a + 2.2 * chance(k + 3), c = Math.cos(t), d = Math.sin(t), lift = 0.45 * (chance(k + 71) - 0.35);
      const at = (u, v, up) => [x + (c * u - d * v) * s, y + up * s, z + (d * u + c * v) * s], part = pick(green, k * 1.13);
      for (const w of [1, -1]) { const p = [at(-0.7, 0, 0), at(-0.35, w * 0.72, lift + 0.1), at(0.55, w * 0.72, lift + 0.2), at(0.92, w * 0.28, 0.18), at(0.62, 0, 0.05)]; for (const [i, j] of [[1, 2], [2, 3], [3, 4]]) w > 0 ? triangle(o, p[0], p[i], p[j], part) : triangle(o, p[0], p[j], p[i], part); }
    }
    if (leaves > 60) for (let k = 0; k < 4; k++) { const a = k * 1.9 + 0.7, r = 0.45 + 0.55 * chance(k + 90), x = Math.cos(a) * r, z = Math.sin(a) * r; turned(o, x, z, [[0.006, 0.09], [0.014, 0.12], [0.042, 0.142]], purple[0], 8); turned(o, x, z, [[0.042, 0.142], [0.012, 0.125]], purple[1], 8); }
  });
}

/// Where the songs come from on a good evening: a few boards on the sand, a crate to sit on, the microphone, the loudspeaker.
function corner() {
  const dye = new Dye(), wood = TIMBER.map(h => dye.of(h)), black = dye.of('#24262a'), mesh = dye.of('#3a3d42'), steel = dye.of('#b9bfc1'), rug = ['#8f2f36', '#d9b45c', '#2f4a63'].map(h => dye.of(h)), crate = dye.of('#c9a566'), red = dye.of('#c9402f');
  return made(dye, o => {
    for (let k = 0; k < 11; k++) brick(o, -1.3 + k * 0.237, -1.3 + k * 0.237 + 0.228, 0.05, 0.12 + 0.004 * chance(k), -0.95, 0.95, pick(wood, k * 1.9)); for (const z of [-0.8, 0.8]) brick(o, -1.3, 1.3, -0.02, 0.05, z - 0.05, z + 0.05, wood[3]);
    sheet(o, (u, v) => [-0.72 + u * 1.5, 0.13, -0.6 + v * 1.25], 16, 12, (u, v) => { const a = Math.min(u, 1 - u) * 16, b = Math.min(v, 1 - v) * 12; return a < 1 || b < 1 ? rug[1] : (Math.floor(u * 16) + Math.floor(v * 12)) % 5 === 0 ? rug[1] : (Math.floor(u * 4) + Math.floor(v * 3)) % 2 ? rug[0] : rug[2]; });
    for (const [x, z] of [[-0.2, -0.17], [0.17, -0.17], [-0.2, 0.17], [0.17, 0.17]]) brick(o, x, x + 0.03, 0.13, 0.55, z - 0.015, z + 0.015, crate); for (let k = 0; k < 4; k++) { const y = 0.16 + k * 0.1; brick(o, -0.2, 0.2, y, y + 0.07, -0.19, -0.175, crate); brick(o, -0.2, 0.2, y, y + 0.07, 0.175, 0.19, crate); } brick(o, -0.21, 0.21, 0.55, 0.585, -0.2, 0.2, wood[2]);
    rod(o, [[0.05, 0.13, 0.62, 0.011], [0.05, 1.18, 0.62, 0.010]], black, 6); rod(o, [[0.05, 1.16, 0.62, 0.009], [0.02, 1.24, 0.38, 0.008]], black, 6); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + 0.4; rod(o, [[0.05, 0.22, 0.62, 0.009], [0.05 + Math.cos(a) * 0.24, 0.135, 0.62 + Math.sin(a) * 0.24, 0.009]], black, 5); } rod(o, [[0.02, 1.235, 0.40, 0.014], [0.015, 1.255, 0.31, 0.017]], mesh, 7); lump(o, 0.013, 1.262, 0.28, 0.029, 0.029, 0.031, steel, 5, 9);
    brick(o, 0.78, 1.2, 0.12, 0.82, -0.72, -0.34, black); placed(o, [0.99, 0.12, -0.338], 0, 0, q => { patch(q, ring(0, 0.25, 0.155, undefined, 20), mesh, 0.002); patch(q, ring(0, 0.25, 0.05, undefined, 12), black, 0.006); patch(q, ring(0, 0.53, 0.075, undefined, 14), mesh, 0.002); patch(q, ring(0.16, 0.64, 0.012, undefined, 8), red, 0.003); });
    rod(o, Array.from({ length: 26 }, (_, k) => { const t = k / 25; return [lerp(0.8, 0.12, t) + 0.12 * Math.sin(t * 9), 0.138, lerp(-0.3, 0.6, t) + 0.10 * Math.cos(t * 11), 0.006]; }), black, 4);
  });
}
/// Corn over the coals: a small cart with bicycle wheels, painted, its tin roof, ears of corn in a row.
function cart() {
  const dye = new Dye(), blue = dye.of('#2f7f9a'), yellow = dye.of('#e8b83c'), cream = dye.of('#f3ead4'), wood = dye.of('#7a5636'), steel = dye.of('#a9b0b2'), black = dye.of('#26221f'), ember = dye.of('#ff9a4a'), corn = ['#e8c23f', '#d9a92f', '#b8752a'].map(h => dye.of(h)), husk = ['#9fb85a', '#7f9a45'].map(h => dye.of(h)), light = dye.of('#ffdf9c'), tin = ['#c6cbca', '#b7bdbb'].map(h => dye.of(h));
  const ear = (q, x, y, z, k) => { rod(q, [[x, y, z - 0.10, 0.012], [x, y, z - 0.06, 0.023], [x, y, z + 0.03, 0.024], [x, y, z + 0.10, 0.010]], corn[k % 3], 9); rod(q, [[x, y, z - 0.10, 0.014], [x, y - 0.004, z - 0.17, 0.008]], husk[k % 2], 5); };
  return made(dye, o => {
    for (let k = 0; k < 9; k++) brick(o, -0.8 + k * 0.178, -0.8 + k * 0.178 + 0.174, 0.38, 0.84, 0.30, 0.33, k % 3 === 1 ? yellow : blue); for (const x of [-0.8, 0.78]) brick(o, x, x + 0.03, 0.38, 0.84, -0.33, 0.30, blue); brick(o, -0.8, 0.8, 0.38, 0.84, -0.35, -0.33, blue); brick(o, -0.86, 0.86, 0.84, 0.88, -0.38, 0.38, wood);
    word(o, 'JAGUNG', 0, 0.52, 0.334, 0.15, cream);
    for (const x of [-0.93, 0.93]) { placed(o, [x, 0.32, 0], Math.PI / 2, 0, q => { stroke(q, loop(ring(0, 0, 0.30, undefined, 26)), 0.045, black, 0.02); stroke(q, loop(ring(0, 0, 0.30, undefined, 26)).reverse(), 0.045, black, -0.02); }); turned(o, x, 0, [[0.0, 0.29], [0.03, 0.32], [0.0, 0.35]], steel, 8); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI, c = Math.cos(a) * 0.29, s = Math.sin(a) * 0.29; rod(o, [[x, 0.32 - s, -c, 0.004], [x, 0.32 + s, c, 0.004]], steel, 3); } } rod(o, [[-0.95, 0.32, 0, 0.016], [0.95, 0.32, 0, 0.016]], steel, 6);
    for (const x of [-0.74, 0.74]) for (const z of [-0.3, 0.3]) rod(o, [[x, 0.86, z, 0.018], [x, 1.88, z, 0.018]], wood, 6); sheet(o, (u, v) => [(u - 0.5) * 2.0, 1.95 - 0.07 * Math.abs(v - 0.5) * 2 + 0.010 * Math.sin(u * TAU * 14), (v - 0.5) * 1.05], 84, 2, u => tin[Math.floor(u * 4) % 2]);
    brick(o, -0.72, 0.1, 0.88, 1.0, -0.2, 0.2, black); quad(o, [-0.69, 0.985, 0.17], [0.07, 0.985, 0.17], [0.07, 0.985, -0.17], [-0.69, 0.985, -0.17], ember); for (let k = 0; k < 12; k++) rod(o, [[-0.68 + k * 0.066, 1.012, -0.2, 0.004], [-0.68 + k * 0.066, 1.012, 0.2, 0.004]], steel, 3); for (let k = 0; k < 7; k++) ear(o, -0.62 + k * 0.105, 1.036, 0.02 * Math.sin(k * 2), k);
    for (let j = 0; j < 3; j++) for (let k = 0; k < 6 - j; k++) ear(o, 0.27 + (k + j * 0.5) * 0.085, 0.905 + j * 0.04, 0.12, k + j); turned(o, 0.62, -0.16, [[0.07, 0.88], [0.085, 0.98], [0.075, 0.98], [0, 0.95]], corn[1], 12); turned(o, 0.40, -0.17, [[0.05, 0.88], [0.055, 0.98], [0.045, 0.98], [0, 0.96]], dye.of('#b8342a'), 12);
    rod(o, [[0.3, 1.9, 0, 0.004], [0.3, 1.66, 0, 0.004]], black, 4); lump(o, 0.3, 1.61, 0, 0.045, 0.055, 0.045, light, 5, 9);
  }, { [light]: LIT, [ember]: LIT });
}

/// A piece of sea wall nobody put back: one length leans in the sand, its top broken off and its iron showing, another lies
/// flat, and the rest is rubble. The sea has greened what it reaches.
function broken() {
  const dye = new Dye(), grey = ['#97938a', '#8a867d', '#a5a197'].map(h => dye.of(h)), core = ['#7b766c', '#6d6960'].map(h => dye.of(h)), green = ['#5d6846', '#4c5a3c'].map(h => dye.of(h)), rust = dye.of('#7d4527');
  /// A slab cut to `outline` (x, y, against the clock), `thick` deep about z = 0.
  const slab = (q, outline, thick, wet = -9) => {
    const n = outline.length, cx = outline.reduce((s, p) => s + p[0], 0) / n, cy = outline.reduce((s, p) => s + p[1], 0) / n, t = thick / 2, low = y => y < wet;
    outline.forEach(([ax, ay], i) => {
      const [bx, by] = outline[(i + 1) % n], face = low((ay + by) / 2) ? green[i % 2] : grey[i % 3];
      triangle(q, [cx, cy, t], [ax, ay, t], [bx, by, t], face); triangle(q, [cx, cy, -t], [bx, by, -t], [ax, ay, -t], face);
      quad(q, [ax, ay, t], [ax, ay, -t], [bx, by, -t], [bx, by, t], (ay + by) / 2 > 0.55 || i % 2 ? core[i % 2] : face);
    });
  };
  const chunk = (o, x, z, r, k) => placed(o, [x, r * 0.42, z], k * 1.7, 0.35 * Math.sin(k * 2.3), q => slab(q, Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU + 0.2 * k, s = r * (0.75 + 0.35 * chance(k * 7 + i)); return [Math.cos(a) * s, Math.sin(a) * s * 0.72]; }), r * 1.1, k % 3 ? -9 : 0));
  return made(dye, o => {
    placed(o, [-0.35, -0.18, 0], 0.06, 0.26, q => {
      slab(q, [[-1.7, 0], [1.55, 0], [1.72, 0.5], [1.4, 0.72], [1.18, 0.66], [0.9, 1.02], [0.42, 1.1], [0.2, 0.98], [-0.35, 1.14], [-1.0, 1.12], [-1.22, 0.9], [-1.66, 0.96]], 0.3, 0.42);
      for (let k = 0; k < 5; k++) { const x = 1.36 - k * 0.12, y = 0.7 + 0.07 * k; rod(q, [[x, y - 0.05, 0.05 * (k % 2 ? 1 : -1), 0.008], [x + 0.1, y + 0.2, 0.06, 0.007], [x + 0.24 - 0.04 * k, y + 0.3 + 0.03 * k, 0.12 - 0.05 * k, 0.006]], rust, 5); }
      for (let k = 0; k < 3; k++) quad(q, [-1.5 + k * 1.02, 0.44, 0.1512], [-1.47 + k * 1.02, 0.44, 0.1512], [-1.45 + k * 1.02, 1.0, 0.1512], [-1.48 + k * 1.02, 1.0, 0.1512], core[1]);
    });
    placed(o, [0.95, 0.08, 1.15], -0.5, 1.45, q => slab(q, [[-0.85, -0.42], [0.7, -0.5], [0.92, 0.1], [0.5, 0.46], [-0.2, 0.36], [-0.9, 0.5]], 0.28, -0.2));
    for (const [x, z, r, k] of [[-1.5, 0.95, 0.3, 1], [-0.75, 0.75, 0.2, 2], [1.75, 0.35, 0.26, 3], [0.1, 1.0, 0.16, 4], [2.05, 1.35, 0.19, 5], [-2.0, 0.2, 0.18, 6], [-0.2, 1.75, 0.14, 7], [1.5, -0.6, 0.2, 8]]) chunk(o, x, z, r, k);
    for (let k = 0; k < 46; k++) { const x = -2.2 + 4.4 * chance(k + 3), z = -0.5 + 2.4 * chance(k * 3 + 1); lump(o, x, 0.012, z, 0.03 + 0.04 * chance(k + 9), 0.02 + 0.02 * chance(k), 0.03 + 0.035 * chance(k + 5), k % 4 ? grey[k % 3] : core[k % 2], 3, 6); }
  });
}

/// A candle in a glass, for the tables once it is dark.
function candle() {
  const dye = new Dye(), glass = dye.of('#cfdcd8'), wax = dye.of('#f3e7c8'), flame = dye.of('#ffd27a'), rim = dye.of('#9fb0ac');
  return made(dye, o => { turned(o, 0, 0, [[0.030, 0], [0.034, 0.004], [0.034, 0.03]], glass, 14); turned(o, 0, 0, [[0.034, 0.03], [0.036, 0.085], [0.0335, 0.085], [0.0325, 0.034]], rim, 14); turned(o, 0, 0, [[0.0325, 0.032], [0.0005, 0.033]], wax, 12); lump(o, 0, 0.052, 0, 0.006, 0.016, 0.006, flame, 5, 8); }, { [flame]: LIT });
}

/// Soft shade under what stands low ([along its own z, radius]), the light each gives by evening ([along its own x, up, reach]),
/// and what is seen from anywhere on the beach. models.js has the same for the rest of the towns' things.
export const BAR_RESTS = { bar_hut: [[-3, 2.9], [-0.4, 2.4]], bar_terrace: [[-3.2, 2.2], [-0.8, 2.2]], table_slab: [[-0.5, 0.75], [0.5, 0.75]], table_boat: [[-0.7, 1.2], [0.7, 1.2]], table_mosaic: [[0, 0.55]], table_hole: [[0, 0.55]], table_painted: [[0, 0.55]], chair_beach: [[-0.1, 0.42]], stool_stump: [[0, 0.3]], stool_high: [[0, 0.26]],
  bench_bamboo: [[0, 0.75]], fence_pallet: [[0, 0.5]], signpost: [[0, 0.22]], tub_tree: [[0, 0.45]], driftwood: [[0, 0.75]], song_corner: [[-0.4, 0.9], [0.4, 0.9]], cart_corn: [[0, 0.95]], wall_broken: [[0, 1.3], [1.1, 1]], bar_sign: [[0, 0.3]], bar_sign_own: [[-0.7, 0.24], [0.7, 0.24]], surf_painted: [[0.1, 0.5]], surf_painted_own: [[0.1, 0.5]] };
export const BAR_LIGHTS = { bar_sign_own: [[0, 2.28, 4.5]], bar_hut: [[-3.8, 2.2, 6.5], [0, 2.2, 6.5], [3.7, 2.1, 5.5]], bar_terrace: [[-1.6, 2.3, 6], [1.6, 2.3, 6]], cart_corn: [[0.3, 1.6, 5.5]], song_corner: [[0, 2, 6.5]] };
export const BAR_BIG = ['bar_hut', 'bar_terrace', 'fence_pallet', 'fence_branch', 'sail_shade', 'signpost', 'surf_painted', 'surf_painted_own', 'bar_sign_own', 'cart_corn', 'swing', 'wall_broken'];

export const BAR_PROPS = {
  wall_broken: broken, jar_candle: candle,
  bar_hut: hut, bar_terrace: terrace, table_slab: slab, table_boat: boat, table_mosaic: () => low('mosaic'), table_hole: () => low('hole'), table_painted: () => low('painted'), chair_beach: chair, stool_stump: stump, stool_high: high, bench_bamboo: lounge,
  fence_pallet: pallets, fence_picket: pickets, fence_branch: branches, signpost: signs, bar_sign: () => sign('KOPI'), bar_sign_own: ownSign, surf_painted: () => boards(), surf_painted_own: () => boards('PUT IN'), seesaw, swing, sail_shade: sail, tub_tree: tub, driftwood: () => drift(1), driftwood_small: () => drift(0),
  creeper: () => creeper(120), creeper_far: () => creeper(34), song_corner: corner, cart_corn: cart,
};
