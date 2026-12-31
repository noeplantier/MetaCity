// Island Story: put.in as it stands on the black sand of Biaung, after the user's own pictures of December 2026: a white tin
// kiosk with its hatch, long dark counters under hessian and palm thatch, a wall of painted pallets, concrete tables painted
// by hand, and chairs of every kind. The arrangement, the shapes and the colours are the house's; the paintings and the words
// on the boards are drawn anew for the game, and nothing here is measured on the spot. Its small things (stools, candles, the
// swing, its sign) are in barware.js. All stand on y = 0 and look along their +z.

import { brick, quad, triangle } from './shapes.js';
import { lump, rod, turned } from './refine.js';
import { Dye, sheet } from './townware.js';
import { span, write } from './signs.js';
import { CLOTH, LIT, made } from './seaware.js';
import { bottle, espresso, jar, leaf, patch, placed, plate, ring, stroke, sun, waves } from './barware.js';

const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const chance = n => { const v = Math.sin(n * 63.137 + 7.43) * 43758.5453; return v - Math.floor(v); };
const pick = (list, n) => list[Math.floor(chance(n) * list.length)];
const loop = p => [...p, p[0]];
/// The same paint a little darker and a little lighter, as sun and salt leave it from one board to the next.
const shade = (hex, f) => '#' + [1, 3, 5].map(i => Math.round(clamp(parseInt(hex.slice(i, i + 2), 16) * f, 0, 255)).toString(16).padStart(2, '0')).join('');
const tones = (dye, hex, spread = 0.08, n = 4) => Array.from({ length: n }, (_, k) => dye.of(shade(hex, 1 + spread * (k / (n - 1) * 2 - 1))));
const dyes = (dye, list) => list.map(h => dye.of(h));
/// The colours that are cloth: they take the weather as cloth does (models.js), and move only where `loose` says so.
const clothes = parts => Object.fromEntries(parts.map(p => [p, CLOTH]));

// ------------------------------------------------------------------------------------------- small parts

/// A flat shape seen from both sides.
const both = (o, points, part, z = 0) => { patch(o, points, part, z); patch(o, [...points].reverse(), part, z - 0.002); };
/// A shell, a wooden pearl: eight faces.
function bead(o, x, y, z, r, h, part) { const at = [[r, 0], [0, r], [-r, 0], [0, -r]].map(([a, b]) => [x + a, y, z + b]); for (let k = 0; k < 4; k++) { triangle(o, [x, y + h, z], at[(k + 1) % 4], at[k], part); triangle(o, [x, y - h, z], at[k], at[(k + 1) % 4], part); } }
/// A cord from a to b, a ribbon seen from both sides.
function cord(o, a, b, part, w = 0.0035) { const p = [[a[0] - w, a[1], a[2]], [a[0] + w, a[1], a[2]], [b[0] + w, b[1], b[2]], [b[0] - w, b[1], b[2]]]; quad(o, p[0], p[3], p[2], p[1], part); quad(o, p[0], p[1], p[2], p[3], part); }
/// Shells on a string, hanging from (x, top, z).
function shells(o, x, top, z, long, every, parts, thread, seed) { cord(o, [x, top, z], [x + 0.01 * Math.sin(seed), top - long, z], thread, 0.0025); for (let y = every * (0.5 + 0.5 * chance(seed)), k = 0; y < long; y += every * (0.8 + 0.4 * chance(seed + k)), k++) bead(o, x + 0.004 * Math.sin(k * 2.1 + seed), top - y, z, 0.012 + 0.006 * chance(k + seed * 3), 0.02 + 0.008 * chance(k * 2 + seed), pick(parts, k * 1.7 + seed)); }
/// Ribbed tin from a to b ([x, z]), its good side to the left of the way: flat, then two narrow ribs, over and over.
const RIB = [[0, 0], [0.14, 0], [0.15, 0.018], [0.178, 0.018], [0.188, 0], [0.204, 0], [0.214, 0.018], [0.242, 0.018], [0.252, 0], [0.262, 0]];
function ribbed(o, a, b, y0, y1, parts, seed = 0) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / long, dz = (b[1] - a[1]) / long, at = ([s, off], y) => { const t = Math.min(s, long); return [a[0] + dx * t - dz * off, y, a[1] + dz * t + dx * off]; };
  for (let n = 0; n * 0.262 < long; n++) for (let k = 0; k + 1 < RIB.length; k++) { const p = [RIB[k][0] + n * 0.262, RIB[k][1]], q = [RIB[k + 1][0] + n * 0.262, RIB[k + 1][1]]; if (p[0] >= long) break; quad(o, at(p, y0), at(q, y0), at(q, y1), at(p, y1), parts[Math.floor((n + seed) / 4) % parts.length]); }
}
/// The pieces a round tile breaks into: `n` of them within `R`, `gap` of grout between two.
function broken(n, R, gap, seed) {
  const sites = Array.from({ length: n }, (_, k) => { const r = R * Math.sqrt((k + 0.45) / n) * (0.9 + 0.2 * chance(k + seed)), a = k * 2.39996 + 0.7 * chance(k * 3 + seed); return [Math.cos(a) * r, Math.sin(a) * r]; });
  return sites.map(([sx, sy], i) => {
    let cut = ring(0, 0, R, R, 32);
    sites.forEach(([tx, ty], j) => {
      if (j === i || cut.length < 3) return;
      const l = Math.hypot(tx - sx, ty - sy), nx = (tx - sx) / l, ny = (ty - sy) / l, edge = nx * (sx + tx) / 2 + ny * (sy + ty) / 2 - gap / 2, over = p => p[0] * nx + p[1] * ny - edge, kept = [];
      cut.forEach((p, k) => { const q = cut[(k + 1) % cut.length], a = over(p), b = over(q); if (a <= 0) kept.push(p); if (a <= 0 !== b <= 0) { const t = a / (a - b); kept.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]); } }); cut = kept;
    });
    return cut;
  }).filter(p => p.length > 2);
}
/// Boards of a live tree, laid flat: `edge(u, side)` how far each side runs from the middle at u, `mid(u)` where the middle is.
function plank(o, long, top, thick, mid, edge, wood, bark, nu, nv, seed) {
  const at = (u, v, y) => { const a = mid(u) - edge(u, -1), b = mid(u) + edge(u, 1); return [(u - 0.5) * long, y, lerp(a, b, v)]; };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const u = i / nu, w = (i + 1) / nu, v = j / nv, q = (j + 1) / nv, run = Math.floor(j + 2.2 * Math.sin(u * 7 + seed) + 40), part = j === 0 || j === nv - 1 ? bark[(i + j) % bark.length] : wood[Math.floor(chance(run * 3.1 + seed) * wood.length)], rise = (a, b) => top + 0.0025 * Math.sin(a * 60 + b * 9);
    quad(o, at(u, q, rise(u, q)), at(w, q, rise(w, q)), at(w, v, rise(w, v)), at(u, v, rise(u, v)), part);
    if (j === 0) { quad(o, at(u, 0, top - thick), at(u, 0, top), at(w, 0, top), at(w, 0, top - thick), bark[i % bark.length]); quad(o, at(w, 1, top - thick), at(w, 1, top), at(u, 1, top), at(u, 1, top - thick), bark[(i + 1) % bark.length]); quad(o, at(u, 0, top - thick), at(w, 0, top - thick), at(w, 1, top - thick), at(u, 1, top - thick), bark[0]); }
  }
  for (const u of [0, 1]) { const p = [at(u, 0, top - thick), at(u, 1, top - thick), at(u, 1, top), at(u, 0, top)]; quad(o, ...(u ? p.reverse() : p), wood[0]); }
}

// ------------------------------------------------------------------------------------------- the house

const TIN = ['#eceeec', '#e2e5e4', '#f3f4f1'], TIMBER = ['#5a3420', '#4c2b1a', '#693f27', '#75482d'], DARK = ['#2b1d17', '#33231b', '#241813'], SHELL = ['#f1e7d3', '#e2cdb0', '#d8b8a0', '#f8f4ea', '#c9a98a'];

/// The kiosk where one orders and pays: 3.6 m of white ribbed tin, a hatch whose wooden flap is lifted, and all that lives on its sill.
function kiosk() {
  const dye = new Dye(), tin = dyes(dye, TIN), wood = dyes(dye, ['#b79a72', '#a88a62', '#c4a980']), ply = dyes(dye, ['#e2dacd', '#dbd2c3', '#e6dfd3']), dark = dye.of('#1d1a18'), wall = dyes(dye, ['#24221f', '#2a2825']), cane = dyes(dye, ['#5a3a22', '#4b2f1b', '#694628']), drape = dyes(dye, ['#6a3a22', '#57301c', '#7b452a', '#46261a']), steel = dye.of('#b9bfc1'), light = dye.of('#ffd592'), shell = dyes(dye, SHELL), thread = dye.of('#cdbd97'), gold = dye.of('#c99a4a'), nacre = dyes(dye, ['#e9e3d3', '#d9d2bd', '#f4f0e4']), red = dye.of('#c22a2c'), white = dye.of('#f6f4ee'), black = dye.of('#1b1a1a'), aqua = dyes(dye, ['#7fd0c0', '#5fb8aa', '#96dccf']), teal = dye.of('#2f9aa0'), yellow = dyes(dye, ['#f2b51f', '#eaa314', '#f8c73a']), heart = dye.of('#4a2c18'), green = dyes(dye, ['#3f7a35', '#569648', '#2f6129']), glass = dye.of('#cfe3e6'), blue = dye.of('#2b63a8'), nut = dyes(dye, ['#c99a62', '#b98850', '#d8ae78']), basket = dyes(dye, ['#a8683c', '#935730']), foil = dyes(dye, ['#c9cfca', '#5b6f45', '#e3e4dc']), grey = dye.of('#8f9491'), glow = dye.of('#cfd6d6'), bin = dyes(dye, ['#1f2022', '#292a2d']), pot = dye.of('#f1f0ea');
  const W = 1.8, D = -2.3, H = 2.44, A = 1.18, LOW = 1.02, UP = 2.02;
  return made(dye, o => {
    // four sides of tin, black within, a floor
    ribbed(o, [-W, 0], [-A, 0], 0.03, H, tin); ribbed(o, [A, 0], [W, 0], 0.03, H, tin, 2); ribbed(o, [-A, 0], [A, 0], 0.03, LOW, tin, 1); ribbed(o, [-A, 0], [A, 0], UP, H, tin, 3); ribbed(o, [W, 0], [W, D], 0.03, H, tin); ribbed(o, [W, D], [-W, D], 0.03, H, tin, 1); ribbed(o, [-W, D], [-W, 0], 0.03, H, tin, 2);
    for (const x of [-W, W]) brick(o, x - 0.025, x + 0.025, 0.03, H, -0.02, 0.03, tin[2]);
    quad(o, [-W, 0.03, D + 0.03], [W, 0.03, D + 0.03], [W, H, D + 0.03], [-W, H, D + 0.03], wall[0]); quad(o, [-W + 0.02, 0.03, 0], [-W + 0.02, 0.03, D], [-W + 0.02, H, D], [-W + 0.02, H, 0], wall[1]); quad(o, [W - 0.02, 0.03, D], [W - 0.02, 0.03, 0], [W - 0.02, H, 0], [W - 0.02, H, D], wall[1]); quad(o, [-W, 0.06, 0], [W, 0.06, 0], [W, 0.06, D], [-W, 0.06, D], cane[1]);
    for (const [x0, x1, y0, y1] of [[-W, -A, 0.03, H], [A, W, 0.03, H], [-A, A, 0.03, LOW], [-A, A, UP, H]]) quad(o, [x1, y0, -0.02], [x0, y0, -0.02], [x0, y1, -0.02], [x1, y1, -0.02], wall[1]);
    for (let k = 0; k < 24; k++) rod(o, [[-W + 0.08 + k * 0.152, 2.36, -0.04, 0.03], [-W + 0.08 + k * 0.152, 2.3, D + 0.05, 0.03]], pick(cane, k), 5);                    // a ceiling of split bamboo
    // the frame of the hatch, its sill, and the flap held up by a cord
    for (const [x0, x1, y0, y1] of [[-A - 0.05, -A, LOW, UP + 0.05], [A, A + 0.05, LOW, UP + 0.05], [-A, A, UP, UP + 0.05]]) brick(o, x0, x1, y0, y1, -0.05, 0.035, wood[0]);
    brick(o, -A - 0.1, A + 0.22, LOW - 0.02, LOW + 0.012, -0.34, 0.31, wood[1], ply[1]);
    placed(o, [0, UP + 0.045, 0.045], 0, -1.7, q => {
      for (let k = 0; k < 3; k++) brick(q, -A - 0.06 + k * 0.827, -A - 0.06 + k * 0.827 + 0.822, -0.98, 0, -0.004, 0.008, ply[k]);
      for (const y of [-0.98, -0.05]) brick(q, -A - 0.06, A + 0.06, y, y + 0.05, -0.045, -0.004, wood[2]); for (const x of [-A - 0.06, A + 0.01]) brick(q, x, x + 0.05, -0.93, -0.05, -0.045, -0.004, wood[0]); brick(q, -A + 0.02, -A + 0.13, -0.99, -0.97, -0.06, -0.045, steel);
    });
    cord(o, [0.62, UP + 0.16, 0.98], [0.56, 2.6, 0.7], thread);
    // inside: the bench, the machine, jars and bottles on their shelf, a pair of brown curtains, the lamp
    brick(o, -1.7, 0.1, 0.06, 0.9, D + 0.05, -1.66, wall[1], cane[2]); espresso(o, -1.02, 0.9, -1.96, dye);
    brick(o, -1.7, 0.1, 1.62, 1.65, D + 0.05, -2.02, cane[0]); for (let k = 0; k < 9; k++) k % 3 === 2 ? jar(o, -1.58 + k * 0.2, 1.65, -2.13, 0.055, 0.17, glass, pick(nut, k), dark) : bottle(o, -1.58 + k * 0.2, 1.65, -2.13, 0.25 + 0.05 * chance(k), pick([green[0], drape[1], glass, blue], k * 1.3), pick([gold, red, black], k));
    for (const [x0, x1, s] of [[0.18, 0.72, 0], [0.74, 1.3, 2]]) sheet(o, (u, v) => [lerp(x0, x1, u) + 0.02 * Math.sin(v * 3 + s), lerp(0.1, 2.24, v), -1.5 + 0.045 * Math.sin(u * TAU * 4.5 + s) * (1.1 - 0.4 * v)], 34, 2, u => drape[Math.floor((Math.sin(u * TAU * 4.5 + s) * 0.5 + 0.5) * 3.99)]);
    cord(o, [-0.22, 2.3, -0.72], [-0.22, 1.96, -0.72], black); turned(o, -0.22, -0.72, [[0.02, 1.98], [0.05, 1.95], [0.15, 1.905], [0.152, 1.898], [0.13, 1.9], [0, 1.93]], gold, 16); lump(o, -0.22, 1.905, -0.72, 0.07, 0.028, 0.07, light, 4, 12);
    // hung across the opening: shells in long and short loops, a string of red baubles and little figures, two lotus flowers of wood
    for (let k = 0; k < 17; k++) { const x = -0.92 + k * 0.106, z = -0.02 - 0.05 * (k % 3), deep = 0.16 + 0.16 * chance(k * 2.3); garlandOf(o, [x, UP - 0.005, z], [x + 0.1, UP - 0.005, z + 0.01], deep, 9 + Math.floor(deep * 22), shell, thread, k); }
    for (const [x, l] of [[-0.62, 0.52], [-0.24, 0.3], [0.42, 0.42]]) shells(o, x, UP, -0.04, l, 0.042, shell, thread, x * 9);
    const line = t => [lerp(-0.96, 1.0, t), 1.92 - 0.2 * Math.sin(t * Math.PI) + 0.05 * t, 0.015]; for (let k = 0; k < 14; k++) cord(o, line(k / 14), line((k + 1) / 14), gold, 0.003);
    for (let k = 0; k < 13; k++) { const [x, y, z] = line((k + 0.7) / 14); if (k % 2) figure(o, x, y - 0.028, z, 0.033, pick([red, white, blue, green[1]], k * 1.9), white, dye.of('#e8c39a')); else { cord(o, [x, y, z], [x, y - 0.03, z], gold, 0.002); lump(o, x, y - 0.048, z, 0.021, 0.021, 0.021, red, 4, 7); } }
    lotus(o, -0.98, 1.72, 0.02, 1, gold, nacre, thread, false); lotus(o, 1.0, 1.72, 0.02, 0.92, gold, nacre, thread, true);
    // on the sill, from left to right: water, peanuts by the tub, what is sweet, the board with the way to pay, the menus, flowers, a gourd, the offering tray
    const y = LOW + 0.012; for (const [x, z] of [[-1.08, 0.16], [-0.98, 0.21], [-1.03, 0.04]]) { bottle(o, x, y, z, 0.24, glass, blue, 10); turned(o, x, z, [[0.0325, y + 0.075], [0.0325, y + 0.125]], blue, 10); }
    for (const [x, z, n] of [[-0.86, 0.2, 4], [-0.76, 0.21, 4], [-0.82, 0.1, 5], [-0.71, 0.11, 3]]) for (let k = 0; k < n; k++) { const b = y + k * 0.052; turned(o, x, z, [[0.036, b], [0.043, b + 0.04]], nut[(k + n) % 3], 10); turned(o, x, z, [[0.046, b + 0.04], [0.046, b + 0.049], [0, b + 0.05]], glow, 10); }
    turned(o, -0.44, 0.14, [[0.1, y], [0.15, y + 0.03], [0.17, y + 0.075], [0.16, y + 0.08], [0.13, y + 0.04], [0, y + 0.035]], basket[0], 18); turned(o, -0.44, 0.14, [[0.173, y + 0.068], [0.177, y + 0.078], [0.165, y + 0.084]], basket[1], 18); for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 0.03 + 0.075 * chance(k + 4); lump(o, -0.44 + Math.cos(a) * r, y + 0.085 + 0.03 * chance(k), 0.14 + Math.sin(a) * r, 0.045, 0.026, 0.035, foil[k % 3], 3, 6); }
    placed(o, [-0.12, y, 0.12], 0.06, 0.14, q => { brick(q, -0.075, 0.075, 0, 0.215, -0.004, 0.004, white); patch(q, [[-0.075, 0.02], [-0.02, 0.0], [-0.075, 0.09]].reverse(), red, 0.0055); patch(q, [[0.075, 0.03], [0.075, 0.0], [0.03, 0.0]], red, 0.0055); for (const [a, b, w] of [[-0.045, 0.19, 0.09], [-0.045, 0.176, 0.05]]) stroke(q, [[a, b], [a + w, b]], 0.007, grey, 0.0055); patch(q, [[-0.045, 0.06], [0.045, 0.06], [0.045, 0.15], [-0.045, 0.15]], dark, 0.0055); write(q, 'PAY', -0.03, 0.094, 0.007, 0.024, white); });
    placed(o, [0.25, y, 0.1], -0.05, 0.1, q => { brick(q, -0.225, 0.225, 0, 0.155, -0.005, 0.005, white); write(q, 'ORDER &', -0.05, 0.088, 0.0065, 0.045, black); write(q, 'PAY HERE', -0.05, 0.022, 0.0065, 0.045, black); patch(q, [[-0.2, 0.025], [-0.075, 0.025], [-0.085, 0.075], [-0.19, 0.075]], black, 0.0065); patch(q, [[-0.175, 0.08], [-0.12, 0.08], [-0.12, 0.13], [-0.175, 0.13]], black, 0.0065); for (let k = 0; k < 6; k++) patch(q, ring(-0.175 + (k % 3) * 0.035, 0.038 + Math.floor(k / 3) * 0.02, 0.006, 0.006, 6), white, 0.008); });
    for (const [x, z, a] of [[0.02, 0.23, 0.08], [0.36, 0.235, -0.05]]) placed(o, [x, y + 0.003, z], a, -Math.PI / 2, q => { patch(q, [[-0.15, -0.1], [0.15, -0.1], [0.15, 0.1], [-0.15, 0.1]], black, 0); write(q, 'MENU', -0.05, 0.055, 0.001, 0.026, white); for (let k = 0; k < 5; k++) for (const s of [-0.12, 0.02]) stroke(q, [[s, 0.03 - k * 0.022], [s + 0.06 + 0.035 * chance(k + s), 0.03 - k * 0.022]], 0.005, glow, 0.001); });
    turned(o, 0.62, 0.12, [[0.035, y], [0.045, y + 0.05], [0.028, y + 0.12], [0.036, y + 0.145]], glass, 12); for (let k = 0; k < 6; k++) { const a = k * 2.2, r = 0.02 + 0.075 * chance(k + 2), up = y + 0.2 + 0.1 * chance(k * 3), x = 0.68 + Math.cos(a) * r, z = 0.1 + Math.sin(a) * r * 0.7; cord(o, [0.63, y + 0.12, 0.12], [x, up, z], green[2]); placed(o, [x, up, z + 0.01], 0.5 * Math.cos(a), -0.35, q => { for (let j = 0; j < 12; j++) { const b = j / 12 * TAU, c = Math.cos(b), s = Math.sin(b), w = 0.22; both(q, [[c * 0.015, s * 0.015], [Math.cos(b - w) * 0.034, Math.sin(b - w) * 0.034], [c * 0.055, s * 0.055], [Math.cos(b + w) * 0.034, Math.sin(b + w) * 0.034]], yellow[(j + k) % 3]); } lump(q, 0, 0, 0.004, 0.02, 0.02, 0.009, heart, 3, 9); }); for (let j = 0; j < 2; j++) leaf(o, [0.66, y + 0.15 + 0.03 * j, 0.1], a + j * 2, 0.11, 0.2, green[(k + j) % 3]); }
    lump(o, 0.84, y + 0.07, 0.2, 0.085, 0.07, 0.075, teal, 7, 14); lump(o, 0.93, y + 0.06, 0.24, 0.035, 0.032, 0.032, teal, 5, 9); turned(o, 0.84, 0.2, [[0.03, y + 0.13], [0.022, y + 0.16], [0.03, y + 0.18]], teal, 10); for (let k = 0; k < 7; k++) bead(o, 0.78 + k * 0.02, y + 0.125 + 0.008 * Math.sin(k), 0.265, 0.005, 0.005, yellow[2]);
    turned(o, 1.13, 0.18, [[0.1, y], [0.12, y + 0.015], [0.125, y + 0.045], [0.115, y + 0.045], [0.11, y + 0.02], [0, y + 0.02]], gold, 22); for (let k = 0; k < 22; k++) { const a = k / 22 * TAU; bead(o, 1.13 + Math.cos(a) * 0.126, y + 0.028, 0.18 + Math.sin(a) * 0.126, 0.008, 0.01, k % 3 ? yellow[0] : red); } turned(o, 1.13, 0.18, [[0.02, y + 0.02], [0.028, y + 0.05], [0.014, y + 0.085]], yellow[1], 9); for (const a of [-0.03, 0, 0.03]) cord(o, [1.13, y + 0.07, 0.18], [1.13 + a, y + 0.24, 0.18], heart, 0.002);
    for (const [x, z, s, a] of [[-1.0, -0.08, 1, 0.15], [1.06, -0.1, 0.94, -0.2]]) placed(o, [x, y, z], a, 0, q => { for (const [dx, h] of [[0, 0.3], [0.075, 0.17]]) { stroke(q, [[dx - 0.012, 0], [dx + 0.006, h * s * 0.5], [dx, h * s]], 0.024, aqua[1], 0.004); stroke(q, [[dx, h * s], [dx + 0.006, h * s * 0.5], [dx - 0.012, 0]], 0.024, aqua[1], -0.004); for (let k = 0; k < 7; k++) { const t = Math.PI * (k / 6 * 1.36 - 0.18), l = 0.115 * s * (dx ? 0.7 : 1), c = Math.cos(t), v = Math.sin(t); both(q, [[dx, h * s], [dx + c * l * 0.5 + v * l * 0.17, h * s + v * l * 0.55 - c * l * 0.17], [dx + c * l, h * s + v * l * 0.75 - l * 0.28], [dx + c * l * 0.5 - v * l * 0.17, h * s + v * l * 0.55 + c * l * 0.17]], aqua[k % 3], 0.006); } } brick(q, -0.06, 0.12, 0, 0.012, -0.03, 0.03, aqua[1]); });
    // beside it: the black bin, a white pot with thick green stems
    brick(o, 1.94, 2.36, 0, 0.62, -0.5, -0.08, bin[0]); brick(o, 1.92, 2.38, 0.62, 0.78, -0.52, -0.06, bin[1]); placed(o, [2.15, 0.68, -0.058], 0, 0, q => { patch(q, [[-0.13, -0.045], [0.13, -0.045], [0.13, 0.045], [-0.13, 0.045]], glow, 0); write(q, 'PUSH', -0.09, -0.024, 0.002, 0.05, black); });
    turned(o, 2.15, -0.86, [[0.1, 0], [0.15, 0.1], [0.185, 0.25], [0.175, 0.26], [0, 0.235]], pot, 18); for (let k = 0; k < 9; k++) { const a = k * 2.4, l = 0.34 + 0.3 * chance(k), c = Math.cos(a), s = Math.sin(a), top = t => [2.15 + c * (0.05 + t * 0.2), 0.24 + l * t, -0.86 + s * (0.05 + t * 0.2)]; rod(o, [0, 0.5, 1].map(t => [...top(t), 0.012 - 0.006 * t]), green[1], 5); for (let j = 1; j < 8; j++) for (const w of [-1.2, 1.2]) leaf(o, top(j / 7), a + w, 0.075, 0.15, green[(k + j) % 3]); }
  }, { [light]: LIT });
}
/// Shells threaded on a loop between two points.
function garlandOf(o, a, b, sag, n, parts, thread, seed) { const at = t => [lerp(a[0], b[0], t), a[1] - sag * (1 - Math.pow(Math.abs(t * 2 - 1), 2.4)), lerp(a[2], b[2], t)]; for (let k = 0; k < 6; k++) cord(o, at(k / 6), at((k + 1) / 6), thread, 0.002); for (let k = 0; k < n; k++) { const [x, y, z] = at((k + 0.5) / n); bead(o, x, y, z, 0.009 + 0.005 * chance(k + seed * 7), 0.015 + 0.007 * chance(k * 3 + seed), pick(parts, k * 1.3 + seed)); } }
/// A little figure of painted wood, a string through its hat.
function figure(o, x, y, z, s, coat, trim, skin) { lump(o, x, y - s * 1.1, z, s * 0.5, s * 0.6, s * 0.36, coat, 3, 6); lump(o, x, y - s * 0.28, z, s * 0.34, s * 0.34, s * 0.32, skin, 3, 6); turned(o, x, z, [[s * 0.36, y - s * 0.1], [s * 0.05, y + s * 0.5]], coat, 6); for (const w of [-1, 1]) { rod(o, [[x + w * s * 0.35, y - s * 0.8, z, s * 0.13], [x + w * s * 0.8, y - s * 0.62, z, s * 0.12]], coat, 4); lump(o, x + w * s * 0.24, y - s * 1.75, z, s * 0.18, s * 0.2, s * 0.2, trim, 2, 5); } }
/// A lotus cut out of wood, five petals, and under it strings of mother-of-pearl: rounds, or hearts.
function lotus(o, x, y, z, s, wood, nacre, thread, hearts) {
  for (const [a, l, w] of [[0, 0.17, 0.05], [-0.55, 0.155, 0.045], [0.55, 0.155, 0.045], [-1.1, 0.145, 0.035], [1.1, 0.145, 0.035]]) for (const side of [-1, 1]) rod(o, [0, 0.25, 0.55, 0.8, 1].map(t => { const u = side * w * Math.sin(Math.PI * t), v = l * t; return [x + (Math.sin(a) * v + Math.cos(a) * u) * s, y + (Math.cos(a) * v - Math.sin(a) * u) * s, z, 0.0042]; }), wood, 4);
  cord(o, [x, y + 0.17 * s, z], [x, y + 0.29, z], thread, 0.002);
  const shape = r => (hearts ? [[0, -1.1], [0.62, -0.42], [0.98, 0.2], [0.78, 0.72], [0.4, 0.8], [0, 0.42], [-0.4, 0.8], [-0.78, 0.72], [-0.98, 0.2], [-0.62, -0.42]].map(([a, b]) => [a * r, b * r]) : ring(0, 0, r, r, 9));
  for (let k = 0; k < 6; k++) { const u = (k - 2.5) * 0.036 * s, n = [3, 4, 5, 5, 4, 3][k], top = y - 0.01; cord(o, [x + u, top, z], [x + u, top - n * 0.052 * s, z], thread, 0.0015); for (let j = 0; j < n; j++) placed(o, [x + u, top - (j + 0.65) * 0.052 * s, z], 0.7 * (chance(k * 7 + j) - 0.5), 0, q => both(q, shape(0.0215 * s), nacre[(k + j) % 3], 0.001)); }
}

/// The long counter over the sand: 6.4 m of one tree, its edge as it grew, on four slabs; and what is left lying on it.
const bend = u => 0.1 * Math.sin(u * 8.2 + 0.6) + 0.03 * Math.sin(u * 17);
function counter() {
  const dye = new Dye(), wood = dyes(dye, ['#33231c', '#30201a', '#37261e', '#2d1e18']), bark = dyes(dye, ['#4b2e1e', '#45291b', '#523322']), leg = dyes(dye, ['#8a4a2a', '#7b4025', '#95532f']), black = dye.of('#1c1b1c'), white = dye.of('#eeece4'), glass = dye.of('#d5e2e2'), orange = dyes(dye, ['#e08a1e', '#f0a83a']), ice = dye.of('#eef4f3'), cork = dye.of('#a8653a'), steel = dye.of('#b9bfc1'), pink = dye.of('#e0628a'), cup = dye.of('#c9a57a');
  const L = 6.4, z = x => bend(x / L + 0.5), y = 1.045;
  return made(dye, o => {
    plank(o, L, y, 0.075, bend, (u, s) => 0.23 + 0.05 * Math.sin(u * 11 + s * 1.7) + 0.02 * Math.sin(u * 31 + s), wood, bark, 72, 7, 2);
    for (const x of [-2.95, -1.05, 1.0, 2.95]) { const c = z(x); brick(o, x - 0.05, x + 0.05, 0, y - 0.07, c - 0.19, c + 0.19, pick(leg, x * 3)); } for (const [a, b] of [[-2.9, -1.1], [-1.0, 0.95], [1.05, 2.9]]) rod(o, [[a, 0.27, z(a), 0.028], [b, 0.27, z(b), 0.028]], leg[1], 7);
    // the menus, a tub of straws, a black ashtray, a glass half empty with its slice of orange on a round of wood
    for (const [x, a] of [[2.25, 0.25], [-0.45, -0.3]]) placed(o, [x, y + 0.004, z(x)], a, -Math.PI / 2, q => { patch(q, [[-0.16, -0.11], [0.16, -0.11], [0.16, 0.11], [-0.16, 0.11]], black, 0); write(q, 'MENU', -0.05, 0.055, 0.001, 0.03, white); for (let k = 0; k < 5; k++) for (const s of [-0.13, 0.02]) stroke(q, [[s, 0.025 - k * 0.024], [s + 0.07 + 0.035 * chance(k + s), 0.025 - k * 0.024]], 0.005, white, 0.001); });
    turned(o, 2.7, z(2.7) - 0.05, [[0.065, y], [0.08, y + 0.12], [0.075, y + 0.12], [0, y + 0.06]], cup, 14); for (let k = 0; k < 7; k++) cord(o, [2.7 + 0.03 * Math.cos(k * 2), y + 0.05, z(2.7) - 0.05 + 0.03 * Math.sin(k * 2)], [2.7 + 0.06 * Math.cos(k * 2), y + 0.24, z(2.7) - 0.05 + 0.06 * Math.sin(k * 2)], white); bottle(o, 2.9, y, z(2.9), 0.15, pink, white);
    for (const x of [-1.95, 1.35]) turned(o, x, z(x) + 0.1, [[0.06, y], [0.075, y + 0.012], [0.08, y + 0.04], [0.07, y + 0.04], [0.06, y + 0.015], [0, y + 0.014]], black, 16);
    for (const [x, s] of [[-2.5, 0.04], [0.5, 0.06]]) { const c = z(x) + s; turned(o, x, c, [[0.075, y], [0.078, y + 0.012], [0, y + 0.0125]], cork, 14); turned(o, x, c, [[0.03, y + 0.014], [0.034, y + 0.05], [0, y + 0.05]], orange[0], 10); turned(o, x, c, [[0.0355, y + 0.05], [0.042, y + 0.125]], glass, 12); for (let k = 0; k < 3; k++) lump(o, x + 0.014 * Math.cos(k * 2.1), y + 0.058 + k * 0.006, c + 0.014 * Math.sin(k * 2.1), 0.013, 0.012, 0.013, ice, 2, 4); lump(o, x + 0.01, y + 0.045, c - 0.012, 0.022, 0.006, 0.022, orange[1], 3, 8); cord(o, [x - 0.02, y + 0.03, c], [x + 0.05, y + 0.19, c + 0.01], black, 0.004); }
    turned(o, 1.75, z(1.75), [[0.028, y], [0.032, y + 0.07], [0.029, y + 0.07], [0, y + 0.03]], steel, 10);
  });
}

/// Behind the tables: a white wall with black lines painted on it, a cold cabinet, a sheet for the films, pickets; and the small
/// white counter by the way in.
function back() {
  const dye = new Dye(), white = dyes(dye, ['#efece4', '#e9e6dd', '#f4f1ea']), black = dye.of('#1d1c1d'), red = dye.of('#b8402f'), skin = dye.of('#b9714a'), grey = dyes(dye, ['#8f8470', '#7f745f', '#a0957f', '#746a57']), wood = dyes(dye, TIMBER), cloth = dyes(dye, ['#e6dccb', '#ddd2bf']), frame = dye.of('#25282b'), cold = dye.of('#e9f4f4'), brew = dyes(dye, ['#2f5d3a', '#7a4a22', '#cfdad6', '#8a2f2a', '#3b4a63', '#b98a3a']), slate = dye.of('#22262a'), chalk = dye.of('#e8e6da'), cap = dyes(dye, ['#dca02f', '#c4452f', '#f0ede5']), crate = dyes(dye, ['#2f63b8', '#c8a46a']), dark = dyes(dye, DARK), green = dyes(dye, ['#4f8a3f', '#6fa54c', '#3c7034']);
  const ground = 0.02, z = 0.012;
  return made(dye, o => {
    for (let k = 0; k < 6; k++) brick(o, -3.9 + k * 1.16, -3.9 + k * 1.16 + 1.155, ground, 2.5, -0.03, 0, white[k % 3]); for (let k = 1; k < 6; k++) brick(o, -3.9 + k * 1.16 - 0.02, -3.9 + k * 1.16 + 0.02, ground, 2.5, 0, 0.012, white[2]);
    // the painting: lines that follow one another like the tide's, a dancer in red, waves along the foot
    for (let i = 0; i < 11; i++) stroke(o, Array.from({ length: 25 }, (_, k) => { const t = k / 24; return [-0.3 + i * 0.062 + 0.17 * Math.sin(t * 6.4 + i * 0.05) + 0.05 * Math.sin(t * 13), 0.34 + t * 1.78]; }), 0.024, black, z);
    for (let i = 0; i < 8; i++) stroke(o, Array.from({ length: 25 }, (_, k) => { const a = k / 24 * TAU, r = 0.09 + i * 0.062; return [2.02 + Math.cos(a) * r * (1 + 0.1 * Math.sin(a * 3 + i * 0.4)), 1.35 + Math.sin(a) * r * (1.12 + 0.12 * Math.sin(a * 2 + i * 0.3))]; }), 0.022, black, z);
    patch(o, [[-1.12, 0.42], [-0.62, 0.36], [-0.74, 0.9], [-0.82, 1.22], [-0.7, 1.52], [-0.94, 1.6], [-1.06, 1.3], [-1.04, 0.95]], red, z); patch(o, ring(-0.83, 1.8, 0.115, 0.14, 14), skin, z); patch(o, [[-1.02, 1.62], [-0.9, 1.72], [-0.88, 1.86], [-0.74, 1.94], [-0.8, 2.02], [-0.98, 1.98], [-1.08, 1.82]], black, z + 0.002); stroke(o, [[-0.74, 1.5], [-0.5, 1.72], [-0.42, 2.02]], 0.055, skin, z); stroke(o, [[-1.0, 1.52], [-1.26, 1.36], [-1.16, 1.08]], 0.055, skin, z); stroke(o, [[-0.96, 0.44], [-0.98, 0.18]], 0.05, skin, z); stroke(o, [[-0.76, 0.42], [-0.68, 0.18]], 0.05, skin, z); for (const [x, w] of [[-0.98, 0.12], [-0.9, -0.1]]) stroke(o, [[x, 0.55], [x + w, 0.95], [x + w * 0.4, 1.35]], 0.012, white[2], z + 0.002);
    sun(o, 1.0, 1.9, 0.2, black, z); waves(o, -2.4, 2.9, 0.13, 0.04, 0.46, 0.022, black, z); waves(o, -2.4, 2.9, 0.22, 0.03, 0.46, 0.014, black, z);
    // the slate, a shelf with a plant that falls from it
    brick(o, 0.52, 1.3, 1.02, 1.66, 0.012, 0.03, wood[0]); patch(o, [[0.56, 1.06], [1.26, 1.06], [1.26, 1.62], [0.56, 1.62]], slate, 0.032); write(o, 'TODAY', 0.72, 1.5, 0.034, 0.075, chalk); for (let k = 0; k < 5; k++) { stroke(o, [[0.62, 1.42 - k * 0.07], [0.86 + 0.14 * chance(k), 1.42 - k * 0.07]], 0.013, chalk, 0.034); stroke(o, [[1.1, 1.42 - k * 0.07], [1.2, 1.42 - k * 0.07]], 0.013, chalk, 0.034); }
    brick(o, 2.7, 3.2, 1.86, 1.89, 0.0, 0.2, wood[2]); turned(o, 2.95, 0.1, [[0.05, 1.89], [0.075, 1.99], [0, 1.985]], cap[1], 12); for (let k = 0; k < 16; k++) { const a = k * 2.4, l = 0.1 + 0.4 * chance(k); leaf(o, [2.95 + Math.cos(a) * 0.08, 2.0 - l * 0.8, 0.12 + Math.abs(Math.sin(a)) * 0.09], a, 0.1, 0.4, green[k % 3]); }
    // the cold cabinet by the kiosk: its shelves full, no name on it
    const X = -3.6; brick(o, X - 0.32, X + 0.32, ground, 0.2, 0.04, 0.62, frame); brick(o, X - 0.32, X + 0.32, 1.7, 1.92, 0.04, 0.62, frame); for (const s of [-0.32, 0.28]) brick(o, X + s, X + s + 0.04, 0.2, 1.7, 0.04, 0.62, frame); brick(o, X - 0.28, X + 0.28, 0.2, 1.7, 0.04, 0.07, cold); for (let j = 0; j < 4; j++) { const y = 0.24 + j * 0.36; brick(o, X - 0.28, X + 0.28, y - 0.014, y, 0.07, 0.56, cold); for (let k = 0; k < 6; k++) bottle(o, X - 0.23 + k * 0.092, y, 0.48, 0.24, brew[(j * 2 + (k >> 1)) % brew.length], pick(cap, j + k), 7); }
    // the sheet for the films, rolled on its bar; pickets of old wood under it, and what grows behind them
    const S = 3.3; rod(o, [[S, 2.27, 0.24, 0.035], [S, 2.27, 2.76, 0.035]], frame, 8); brick(o, S - 0.012, S + 0.012, 1.24, 1.27, 0.3, 2.7, frame); for (const s of [1, -1]) for (let k = 0; k < 4; k++) { const a = 0.3 + k * 0.6, b = a + 0.6, x = S - 0.006 * s, p = [[x, 1.27, a], [x, 1.27, b], [x, 2.26, b], [x, 2.26, a]]; quad(o, ...(s > 0 ? p : p.reverse()), cloth[s > 0 ? 0 : 1]); }
    for (let k = 0; k < 20; k++) { const a = 0.05 + k * 0.155, h = 1.02 + 0.13 * chance(k * 2.7), x = S + 0.1; brick(o, x, x + 0.022, 0, h, a, a + 0.09, pick(grey, k * 1.3)); quad(o, [x, h, a], [x, h, a + 0.09], [x + 0.01, h + 0.05, a + 0.05], [x + 0.01, h + 0.05, a + 0.04], pick(grey, k)); } for (const y of [0.3, 0.8]) brick(o, S + 0.122, S + 0.15, y, y + 0.05, 0, 3.15, grey[1]);
    for (let k = 0; k < 60; k++) { const a = chance(k) * 3.1, y = 0.2 + 1.0 * chance(k + 70); leaf(o, [S + 0.22 + 0.16 * chance(k + 9), y, a], chance(k + 33) * TAU, 0.14 + 0.08 * chance(k + 5), 0.35, green[k % 3]); }
    // the small white counter: boards, a dark top, the crates and the box of the day
    for (let k = 0; k < 5; k++) for (const [a, b] of [[4.42, 4.44], [4.9, 4.92]]) brick(o, 1.45 + k * 0.15, 1.45 + k * 0.15 + 0.146, 0.02, 1.0, a, b, white[(k + 1) % 3]); for (const x of [1.45, 2.18]) brick(o, x, x + 0.02, 0.02, 1.0, 4.44, 4.9, white[1]); brick(o, 1.38, 2.27, 1.0, 1.045, 4.36, 4.98, dark[1]);
    brick(o, 1.5, 1.86, 1.045, 1.2, 4.5, 4.8, crate[0]); brick(o, 1.52, 1.84, 1.2, 1.29, 4.52, 4.78, crate[1]); brick(o, 1.94, 2.16, 1.045, 1.06, 4.55, 4.8, frame); placed(o, [2.05, 1.06, 4.56], Math.PI, -0.3, q => brick(q, -0.11, 0.11, 0, 0.16, -0.004, 0.004, frame));
  });
}

/// What holds it all: white trunks with a bamboo tied to each, beams, tin under palm thatch, five lengths of brown hessian
/// hanging in folds, lamps of woven cane; shells by the post, the board that says it is open, a chime.
const ROOF = { wide: 12.2, front: 2.0, back: -5.2, high: 3.42, low: 2.44 }, BAYS = 5;
const LAMPS = [[-3.5, -1.35], [-0.45, -2.15], [1.6, -3.3], [2.05, -1.3], [4.4, -2.5]];
function roof() {
  const dye = new Dye(), white = dyes(dye, ['#e6e1d5', '#dcd6c8']), cane = dyes(dye, ['#cbb482', '#bda371']), knot = dye.of('#9a8250'), trunk = dyes(dye, ['#5b4a3a', '#4d3e30', '#6a5745']), beam = dyes(dye, ['#8a7358', '#5b3524', '#74604a']), tie = dye.of('#4a3b2c'), hemp = tones(dye, '#ad6d34', 0.36, 9), tin = dyes(dye, ['#9ba09d', '#8b908d', '#a9a49a']), straw = dyes(dye, ['#8a7552', '#83704e', '#927d58', '#796646', '#867250', '#978260']), under = dyes(dye, ['#6a4a2c', '#553a22', '#7c5733', '#48311d', '#8a6238']), weave = dyes(dye, ['#c98a3c', '#b97c36', '#d29a50']), light = dye.of('#ffcf82'), black = dye.of('#1d1c1c'), chalk = dye.of('#f1efe6'), shell = dyes(dye, SHELL), thread = dye.of('#cdbd97'), steel = dyes(dye, ['#6f7678', '#8a9193']);
  const { wide, front, back, high, low } = ROOF, half = wide / 2, ridge = (front + back) / 2, up = z => high + (low - high) * Math.abs(z - ridge) / (front - ridge);
  return made(dye, o => {
    // thatch outside, laid in courses; the same seen from below, darker, on its rafters
    const NU = 168, ROWS = 9;
    for (const end of [front, back]) for (let row = 0; row < ROWS; row++) for (let i = 0; i < NU; i++) {
      const a = row / ROWS, b = Math.min(1.03, (row + 1.4) / ROWS), at = (n, v) => { const t = a + (b - a) * v, k = n + row * 131 + (end === front ? 0 : 57); return [(n / NU - 0.5) * wide + 0.02 * Math.sin(k * 2.3), high + (low - high) * t + 0.09 * (1 - v) + 0.026 * chance(k) - (v ? 0.06 * chance(k + 9) : 0), ridge + (end - ridge) * t]; };
      const p = [at(i, 1), at(i + 1, 1), at(i + 1, 0), at(i, 0)]; quad(o, ...(end === front ? p : p.reverse()), straw[Math.floor((0.5 * chance(i + row * 91) + 0.5 * chance(Math.floor(i / 5) + row * 37)) * 5.99)]);
    }
    for (const end of [front, back]) for (let i = 0, n = end > 0 ? 190 : 30; i < n; i++) { const x0 = -half + i * wide / n, x1 = x0 + wide / n, p = [[x0, high - 0.05, ridge], [x1, high - 0.05, ridge], [x1, low - 0.03, end], [x0, low - 0.03, end]]; quad(o, ...(end === front ? p : p.reverse()), pick(under, i + (end > 0 ? 0 : 50))); }
    rod(o, [[-half - 0.05, high + 0.08, ridge, 0.1], [0, high + 0.05, ridge, 0.105], [half + 0.05, high + 0.08, ridge, 0.1]], straw[3], 9); for (let k = 0; k < 14; k++) { const x = -half + 0.3 + k * 0.862; rod(o, [[x, high + 0.03, ridge - 0.2, 0.013], [x, high + 0.18, ridge, 0.013], [x, high + 0.03, ridge + 0.2, 0.013]], cane[1], 4); }
    for (const s of [-1, 1]) { const p = [[s * (half - 0.12), low, back + 0.1], [s * (half - 0.12), high - 0.06, ridge], [s * (half - 0.12), low, front - 0.1]]; triangle(o, ...(s > 0 ? p : [...p].reverse()), under[1]); triangle(o, ...(s > 0 ? [...p].reverse() : p), under[2]); }
    for (let k = 0; k < 12; k++) { const x = -half + 0.25 + k * 1.03; rod(o, [[x, up(0.1) - 0.08, 0.1, 0.032], [x, low - 0.05, front - 0.06, 0.028]], beam[1], 6); } for (const z of [0.75, 1.35]) rod(o, [[-half + 0.05, up(z) - 0.12, z, 0.024], [half - 0.05, up(z) - 0.12, z, 0.024]], beam[2], 6);
    // under the rafters by the counter: a strip of grey tin that lets no rain on it
    for (let n = 0; n < 78; n++) for (let k = 0; k < 2; k++) { const x0 = -half + 0.1 + (n + k / 2) * 0.1487, x1 = x0 + 0.0744, y0 = 0.02 * k, y1 = 0.02 * (1 - k); quad(o, [x0, up(-0.25) - 0.14 + y0, -0.25], [x1, up(-0.25) - 0.14 + y1, -0.25], [x1, up(0.95) - 0.16 + y1, 0.95], [x0, up(0.95) - 0.16 + y0, 0.95], tin[Math.floor(n / 11) % 3]); }
    // the posts: white trunks in a row by the counter, a bamboo beside each, tied; rough ones out on the sand
    for (const [x, z] of [[-4.95, 0.56], [-1.15, 0.58], [2.62, 0.55], [5.45, 0.5]]) {
      rod(o, [0, 0.3, 0.65, 1].map(t => [x + 0.02 * Math.sin(t * 6 + x), t * 2.62, z + 0.016 * Math.cos(t * 5 + x), 0.092 - 0.016 * t]), white[0], 10); const b = [x + 0.12, z + 0.05]; rod(o, [[b[0], 0, b[1], 0.034], [b[0] - 0.01, 2.6, b[1], 0.03]], cane[0], 7); for (let k = 0; k < 7; k++) turned(o, b[0], b[1], [[0.0365, 0.2 + k * 0.36], [0.039, 0.215 + k * 0.36], [0.036, 0.23 + k * 0.36]], knot, 7);
      for (const y of [0.55, 1.3, 2.1]) for (let k = 0; k < 3; k++) rod(o, Array.from({ length: 11 }, (_, i) => { const a = i / 10 * TAU; return [x + 0.055 + Math.cos(a) * 0.15, y + k * 0.018, z + 0.022 + Math.sin(a) * 0.108, 0.006]; }), tie, 3);
    }
    for (const [x, z, l] of [[-5.55, 1.72, 0.1], [0.85, 1.78, -0.08], [5.5, 1.7, 0.06]]) { rod(o, [0, 0.25, 0.55, 0.8, 1].map(t => [x + l * Math.sin(t * 4), t * 2.44 - 0.2 * (t === 0), z + 0.05 * Math.sin(t * 5 + x), 0.095 - 0.025 * t]), trunk[0], 9); rod(o, [[x + l * 0.6, 1.62, z, 0.04], [x + 0.3, 2.1, z + 0.02, 0.03], [x + 0.42, 2.4, z, 0.022]], trunk[1], 6); }
    rod(o, [[-half + 0.05, low - 0.02, 1.76, 0.042], [0, low - 0.045, 1.78, 0.045], [half - 0.05, low - 0.02, 1.74, 0.04]], beam[0], 8); brick(o, -half + 0.1, half - 0.1, 2.52, 2.62, 0.5, 0.6, beam[0]); brick(o, -half + 0.1, half - 0.1, 2.52, 2.62, -4.62, -4.54, beam[2]);
    for (let k = 0; k <= BAYS; k++) { const x = lerp(-5.7, 5.35, k / BAYS); rod(o, [[x, 2.6, -4.58, 0.034], [x, 2.62, 0.54, 0.034]], beam[1], 6); }
    // hessian, swag after swag, its folds running the way it hangs; pulled tight above the hatch, and none over the kiosk, which has its own roof
    const tight = (x, z) => 1 - 0.86 * clamp((-1.55 - x) / 0.8, 0, 1) * clamp((0.12 - z) / 0.5, 0, 1);
    sheet(o, (u, v) => { const n = Math.min(BAYS - 1e-6, u * BAYS), t = n % 1, k = Math.floor(n), sag = 0.42 + 0.1 * chance(k + 3), s = Math.sin(Math.PI * t); return [lerp(-5.7, 5.35, u), 2.6 - tight(lerp(-5.7, 5.35, u), lerp(-4.5, 0.46, v)) * sag * Math.pow(s, 0.8) * (0.45 + 0.55 * Math.sin(Math.PI * (0.1 + 0.8 * v))) - 0.016 * Math.sin(v * 44 + 5 * t + k) * s, lerp(-4.5, 0.46, v) + 0.03 * Math.sin(u * 60)]; }, BAYS * 13, 12, (u, v) => { const t = u * BAYS % 1, k = Math.floor(u * BAYS); return lerp(-5.7, 5.35, u) < -2.2 && lerp(-4.5, 0.46, v) < -1.35 ? null : hemp[Math.floor(clamp(1.2 + 5.6 * Math.sin(Math.PI * t) + 0.7 * Math.sin(v * 44 + 5 * t + k) + 0.8 * (chance(k) - 0.5), 0, 8.99))]; });
    LAMPS.forEach(([x, z], k) => {
      const y = 2.13 + 0.05 * (k % 2); cord(o, [x, 2.5, z], [x, y, z], black, 0.005);
      sheet(o, (u, v) => { const a = u * TAU, r = 0.045 + 0.125 * Math.sin(Math.min(1, v * 1.12) * 1.9); return [x + Math.cos(a) * r, y - v * 0.27, z + Math.sin(a) * r]; }, 20, 7, (u, v) => ((Math.floor(u * 20) + Math.floor(v * 7)) % 3 === 0 ? null : weave[(Math.floor(u * 20) + Math.floor(v * 7)) % 3])); lump(o, x, y - 0.17, z, 0.066, 0.08, 0.066, light, 5, 9);
    });
    // by the post in the middle, over the stone: shells down to the shoulder; the board; and the chime at the other end
    for (let k = 0; k < 12; k++) shells(o, 2.02 + k * 0.045, 2.5, 0.52 + 0.05 * Math.sin(k * 2.2), 0.7 + 0.42 * chance(k * 1.3), 0.05, shell, thread, k + 20);
    placed(o, [4.05, 1.76, 0.56], 0, 0, q => { for (const [z, r] of [[0.013, 0], [-0.013, Math.PI]]) placed(q, [0, 0, z], r, 0, p => { patch(p, [[-0.27, 0], [0.27, 0], [0.27, 0.25], [-0.27, 0.25]], black, 0); write(p, 'OPEN', -span('OPEN') * 0.0125, 0.085, 0.002, 0.15 / 2 * 1.0, chalk); for (const y of [0.05, 0.2]) stroke(p, [[-0.22, y], [0.22, y]], 0.008, chalk, 0.002); }); for (const x of [-0.22, 0.22]) cord(q, [x, 0.25, 0], [x, 0.78, 0], black); });
    const cx = -4.4, cz = 1.76; cord(o, [cx, 2.42, cz], [cx, 2.3, cz], black); turned(o, cx, cz, [[0.02, 2.34], [0.09, 2.3], [0.095, 2.285], [0, 2.285]], black, 12); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, r = 0.06, l = 0.3 + 0.05 * k; cord(o, [cx + Math.cos(a) * r, 2.285, cz + Math.sin(a) * r], [cx + Math.cos(a) * r, 2.23, cz + Math.sin(a) * r], thread, 0.002); rod(o, [[cx + Math.cos(a) * r, 2.24, cz + Math.sin(a) * r, 0.015], [cx + Math.cos(a) * r, 2.24 - l, cz + Math.sin(a) * r, 0.015]], steel[k % 2], 7); } cord(o, [cx, 2.285, cz], [cx, 1.96, cz], thread, 0.002); turned(o, cx, cz, [[0.028, 2.04], [0.03, 2.055], [0, 2.056]], beam[1], 9); placed(o, [cx, 1.86, cz], 0.4, 0, q => both(q, ring(0, 0, 0.035, 0.05, 10), beam[2], 0.001));
  }, { [light]: LIT, [weave[0]]: LIT, ...clothes(hemp) });
}

/// The fringe of its eaves: grass left long and ragged, down to the forehead, that the wind combs. `far`: a few broad strands.
function eaves(far = false) {
  const dye = new Dye(), straw = dyes(dye, ['#6b4526', '#4d3320', '#83552b', '#38261a', '#96683a', '#5a3b22', '#a5743c']), { wide, front, back, low } = ROOF, half = wide / 2, top = low + 0.05, least = 1.75;
  const strand = (o, x, z, along, out, long, w, seed) => {                     // `along`, `out`: unit vectors in plan; one side of it is enough, the light comes to both
    const lean = (chance(seed + 1) - 0.5) * 0.34, bow = 0.04 + 0.12 * chance(seed + 2), at = (t, s) => { const u = lean * t * t * long + s * w * (1 - 0.35 * t), v = bow * Math.sin(t * 1.9) * long; return [x + along[0] * u + out[0] * v, Math.max(least, top - long * t), z + along[1] * u + out[1] * v]; }, part = straw[Math.floor(chance(seed + 3) * 6.99)];
    const a = at(0, -1), b = at(0, 1), c = at(0.55, 1), d = at(0.55, -1); quad(o, d, c, b, a, part); triangle(o, at(1, 0), c, d, part);
  };
  const row = (o, from, to, out, deep, long, step, w, seed) => {
    const dx = to[0] - from[0], dz = to[1] - from[1], l = Math.hypot(dx, dz), along = [dx / l, dz / l], n = Math.round(l / step);
    for (let k = 0; k < n; k++) { const s = (k + 0.5 + 0.9 * (chance(k + seed) - 0.5)) * step, lock = 0.5 + 0.5 * Math.sin(s * 4.1 + seed) * Math.sin(s * 11.3 + seed * 2), h = long * (0.4 + 0.26 * lock + 0.42 * chance(k * 1.9 + seed) ** 2); strand(o, from[0] + along[0] * s - out[0] * deep, from[1] + along[1] * s - out[1] * deep, along, out, h, w * (0.6 + 0.8 * chance(k + seed * 3)), k * 1.37 + seed * 101); }
  };
  return made(dye, o => {
    const S = far ? 4 : 1, W = far ? 0.05 : 0.0068, sides = [[[half, back], [half, front], [1, 0]], [[-half, front], [-half, back], [-1, 0]], [[half, back], [-half, back], [0, -1]]];
    for (const [deep, long, step] of far ? [[0, 0.62, 0.028]] : [[0, 0.6, 0.0105], [0.05, 0.68, 0.0105], [0.11, 0.7, 0.012], [0.19, 0.66, 0.015]]) row(o, [-half, front], [half, front], [0, 1], deep, long, step * S, W, deep * 90 + 1);
    sides.forEach(([a, b, out], i) => { for (const [deep, long, step] of far || i ? [[0, 0.5, 0.024]] : [[0, 0.55, 0.013], [0.08, 0.62, 0.015]]) row(o, a, b, out, deep, long, step * (far ? 5 : 1), far ? W : i ? 0.014 : 0.008, i * 17 + deep * 50 + 9); });
  }, Object.fromEntries(straw.map(s => [s, CLOTH])), (x, y) => clamp((top - y) / 0.7, 0, 1) * 0.42);
}

/// The floor under the roof: pavers two by two, now along, now across, and a kerb towards the sand. Its top is y = 0: the
/// ground is raised to it (brink.js), so that people and tables stand on it.
const FLOOR = [-6.3, 5.3, -4.65, 0.66];
function floor() {
  const dye = new Dye(), clay = dyes(dye, ['#7a6256', '#6d574d', '#85695b', '#614e46', '#8c7163', '#74594c']), joint = dye.of('#3f3631'), kerb = dyes(dye, ['#8d857a', '#7e776d']), [x0, x1, z0, z1] = FLOOR, S = 0.215;
  return made(dye, o => {
    brick(o, x0, x1, -0.24, -0.014, z0, z1, joint);
    const nx = Math.floor((x1 - x0 - 0.2) / S), nz = Math.floor((z1 - z0 - 0.14) / S);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (const s of [0, 1]) {
      const k = i * 97 + j * 13 + s, flat = (i + j) % 2, a = x0 + 0.1 + i * S, b = z0 + 0.02 + j * S, g = 0.008, w = S / 2, [p, q, r, t] = flat ? [a + g / 2, a + S - g / 2, b + s * w + g / 2, b + (s + 1) * w - g / 2] : [a + s * w + g / 2, a + (s + 1) * w - g / 2, b + g / 2, b + S - g / 2], y = -0.004 + 0.005 * chance(k), tx = 0.006 * (chance(k + 5) - 0.5), tz = 0.006 * (chance(k + 9) - 0.5);
      quad(o, [p, y - tx + tz, t], [q, y + tx + tz, t], [q, y + tx - tz, r], [p, y - tx - tz, r], pick(clay, k * 1.7));
    }
    for (let k = 0; k * 0.4 < x1 - x0; k++) brick(o, x0 + k * 0.4, Math.min(x1, x0 + k * 0.4 + 0.39), -0.24, 0.012 + 0.008 * chance(k), z1 - 0.12, z1 + 0.02, kerb[k % 2]);
    for (const x of [x0 - 0.02, x1 - 0.1]) for (let k = 0; k * 0.4 < z1 - z0; k++) brick(o, x, x + 0.12, -0.24, 0.012 + 0.008 * chance(k + x), z0 + k * 0.4, Math.min(z1, z0 + k * 0.4 + 0.39), kerb[(k + 1) % 2]);
  });
}

/// The guardian by the end of the counter: a boulder worked into a face, white lime on it, a red mouth full of teeth.
function guardian() {
  const dye = new Dye(), lime = dyes(dye, ['#e9e4d8', '#dcd5c5', '#c8bca6', '#f1ede3']), moss = dye.of('#8d7d62'), red = dyes(dye, ['#b8322a', '#a02822']), black = dye.of('#201c1a'), white = dye.of('#f6f2e6'), gold = dye.of('#c9952f'), green = dye.of('#3f7a5a');
  const H = 0.78, R = y => 0.31 * Math.pow(Math.sin(Math.PI * clamp(0.16 + 0.8 * y / H, 0.03, 0.985)), 0.55), front = (x, y) => Math.sqrt(Math.max(0.0004, R(y) ** 2 - x * x)) + 0.006, over = d => (x, y) => front(x, y) + d;
  return made(dye, o => {
    sheet(o, (u, v) => { const a = u * TAU, r = R(v * H) * (1 + 0.025 * Math.sin(a * 3 + v * 7) + 0.02 * Math.sin(a * 7 + v * 13)); return [Math.cos(a) * r, v * H, Math.sin(a) * r]; }, 30, 14, (u, v) => { const n = chance(Math.floor(u * 30) * 3.1 + Math.floor(v * 14) * 17); return n < 0.13 ? moss : v < 0.1 ? lime[2] : lime[Math.floor(n * 3.99)]; });
    // brows, eyes that stand out, a broad nose
    for (const s of [-1, 1]) { const arch = Array.from({ length: 9 }, (_, k) => { const a = Math.PI * (0.05 + 0.9 * k / 8); return [s * 0.12 + Math.cos(a) * 0.095, 0.53 + Math.sin(a) * 0.075]; }); rod(o, arch.map(([x, y]) => [x, y, front(x, y), 0.021]), lime[3], 6); lump(o, s * 0.115, 0.525, front(0.115, 0.525) - 0.012, 0.062, 0.058, 0.045, white, 6, 12); lump(o, s * 0.11, 0.52, front(0.11, 0.52) + 0.022, 0.028, 0.03, 0.016, black, 5, 10); stroke(o, arch.map(([x, y]) => [x * 0.98, y - 0.02]), 0.012, black, over(0.018)); lump(o, s * 0.05, 0.415, front(0.05, 0.41) + 0.004, 0.045, 0.035, 0.04, lime[0], 4, 9); lump(o, s * 0.3, 0.48, 0.02, 0.04, 0.095, 0.06, lime[1], 5, 8); lump(o, s * 0.315, 0.38, 0.03, 0.022, 0.03, 0.022, gold, 4, 8); }
    lump(o, 0, 0.445, front(0, 0.44) + 0.006, 0.045, 0.065, 0.045, lime[3], 5, 9);
    // the mouth: red lips drawn wide, the dark, two rows of teeth and four fangs
    const lip = k => { const a = k / 26 * TAU; return [Math.cos(a) * 0.205, 0.235 + Math.sin(a) * 0.092 + 0.035 * Math.pow(Math.abs(Math.cos(a)), 3)]; }; patch(o, Array.from({ length: 26 }, (_, k) => lip(k)), black, over(0.004)); rod(o, Array.from({ length: 27 }, (_, k) => { const [x, y] = lip(k); return [x, y, front(x, y) + 0.006, 0.022]; }), red[0], 6);
    for (let k = 0; k < 9; k++) { const x = -0.15 + k * 0.0375; for (const [y, h] of [[0.262, 0.036], [0.168, 0.034]]) brick(o, x - 0.016, x + 0.016, y, y + h, front(x, y) - 0.02, front(x, y) + 0.012, white); } for (const s of [-1, 1]) { rod(o, [[s * 0.16, 0.3, front(0.16, 0.3) + 0.01, 0.018], [s * 0.168, 0.22, front(0.168, 0.22) + 0.025, 0.005]], white, 6); rod(o, [[s * 0.13, 0.165, front(0.13, 0.165) + 0.01, 0.017], [s * 0.145, 0.245, front(0.145, 0.245) + 0.028, 0.005]], white, 6); }
    patch(o, ring(0, 0.19, 0.075, 0.03, 12), red[1], over(0.012));
    // the band over the brow, its leaves
    for (let k = 0; k < 17; k++) { const a = Math.PI * (0.02 + k / 16 * 0.96), r = R(0.65) + 0.004; lump(o, Math.cos(a) * r, 0.64, Math.sin(a) * r, 0.022, 0.024, 0.016, k % 4 === 0 ? red[0] : k % 2 ? gold : green, 3, 6); } placed(o, [0, 0.655, R(0.68) - 0.02], 0, -0.25, q => { both(q, [[-0.055, 0], [0.055, 0], [0.075, 0.06], [0, 0.15], [-0.075, 0.06]], gold, 0.01); both(q, [[-0.03, 0.02], [0.03, 0.02], [0.038, 0.06], [0, 0.11], [-0.038, 0.06]], red[0], 0.014); });
  });
}

// ------------------------------------------------------------------------------------------- the garden

/// Seven columns of painted pallets, from the house to the sea (+x to −x): how wide, then each pallet from the foot up:
/// how high, whether its boards lie or stand, its paint.
const WALL = [[1.14, [1.0, 1, '#dfae1e'], [1.04, 0, '#df6c2b']], [1.08, [1.0, 0, '#b79bc4'], [1.06, 1, '#b2405a']], [1.0, [0.96, 1, '#6d8c4a'], [1.05, 0, '#3b97b3']], [1.02, [0.95, 0, '#cc3340'], [1.06, 1, '#ecb61d'], [0.86, 0, '#d2455c']], [0.96, [0.9, 1, '#7b9357'], [1.02, 0, '#e99226'], [0.94, 1, '#8b5484']], [0.92, [0.92, 0, '#8d4267'], [1.0, 1, '#cf323c'], [0.9, 0, '#2e92b0']], [0.74, [0.95, 0, '#3f8f7c'], [0.98, 1, '#c8603a'], [0.86, 1, '#efc129']]];
function wall() {
  const dye = new Dye(), paints = WALL.map(([, ...rows]) => rows.map(r => tones(dye, r[2], 0.09))), bare = dyes(dye, ['#6f5d47', '#5f4f3b']), pole = dyes(dye, ['#8a7a66', '#6f5f4c', '#a3937d']), green = dyes(dye, ['#4f8a3f', '#6fa54c', '#3c7034', '#89b356']), shell = dyes(dye, SHELL), thread = dye.of('#cdbd97'), long = WALL.reduce((s, c) => s + c[0], 0), scrap = dyes(dye, ['#c9463a', '#eceae0', '#d9a63a']), cut = dye.of('#c9a877');
  return made(dye, o => {
    let x = long / 2;
    WALL.forEach(([w, ...rows], i) => {
      const a = x - w, tilt = 0.012 * (chance(i + 2) - 0.5); let y = 0.02; x = a;
      rows.forEach(([h, stand, ], j) => {
        const seed = i * 31 + j * 7, z = 0.012 * chance(seed), paint = paints[i][j], n = Math.round((stand ? w : h) / 0.128), step = (stand ? w - 0.03 : h - 0.02) / n;
        if (stand) for (const at of [0.06, 0.46, 0.86]) brick(o, a + 0.01, a + w - 0.02, y + at * h, y + at * h + 0.085, z - 0.1, z - 0.02, paint[0]); else for (const at of [0.01, 0.46, 0.91]) brick(o, a + at * w, a + at * w + 0.07, y, y + h - 0.02, z - 0.1, z - 0.02, paint[0]);
        for (let k = 0; k < n; k++) { const s = seed * 5 + k, off = 0.006 * chance(s), c = paint[Math.floor(chance(s + 3) * 4)], cutBy = 0.02 * chance(s + 8), slip = 0.006 * (chance(s + 6) - 0.5); if (stand) brick(o, a + 0.015 + k * step + slip, a + 0.015 + k * step + step * 0.76 + slip, y + cutBy, y + h - 0.02 - cutBy * 0.6, z - 0.02, z + off, c); else brick(o, a + 0.004 + cutBy, a + w - 0.016 - cutBy * 0.5, y + 0.005 + k * step + slip, y + 0.005 + k * step + step * 0.74 + slip, z - 0.02 + tilt, z + off + tilt, c); }
        y += h;
      });
      for (const s of [a + 0.03, a + w - 0.1]) brick(o, s, s + 0.06, 0, Math.min(y, 2.7) - 0.05, -0.17, -0.1, bare[i % 2]);
    });
    // what holds it from behind, and what climbs there
    for (let k = 0; k < 6; k++) { const p = -long / 2 + 0.5 + k * 1.2; rod(o, [[p, -0.05, -0.75, 0.05], [p + 0.12 * Math.sin(k * 2), 1.4, -0.42, 0.042], [p + 0.3 * Math.sin(k * 2), 2.5 + 0.7 * chance(k), -0.2, 0.026]], pole[k % 3], 6); if (k % 2) rod(o, [[p + 0.1, 1.7, -0.36, 0.024], [p + 0.5, 2.3 + 0.4 * chance(k + 4), -0.3, 0.014]], pole[(k + 1) % 3], 5); }
    for (let k = 0; k < 190; k++) { const p = (chance(k) - 0.5) * (long + 0.5), h = Math.pow(chance(k + 200), 1.5) * 2.4; leaf(o, [p, 0.1 + h, -0.24 - 0.3 * chance(k + 50)], chance(k + 90) * TAU, 0.13 + 0.12 * chance(k + 7), 0.3 + 0.5 * chance(k + 31), green[k % 4]); }
    // before it: strings of shells from its top, logs and stumps leaning at its foot, boards the paint has left
    for (const [p, top, l] of [[2.9, 2.0, 1.1], [2.1, 2.05, 1.25], [0.9, 2.0, 0.8], [-0.3, 2.75, 1.7], [-1.5, 2.7, 1.2]]) shells(o, p, top, 0.05, l, 0.052, shell, thread, p * 7);
    for (const [p, z, r, h, l] of [[-0.6, 0.2, 0.11, 0.62, 0.22], [0.1, 0.24, 0.15, 0.4, 0], [-1.35, 0.3, 0.13, 0.5, -0.14], [-2.55, 0.34, 0.17, 0.44, 0.05]]) { rod(o, [[p, -0.03, z, r], [p + l * 0.5, h * 0.5, z - 0.03, r * 0.93], [p + l, h, z - 0.06, r * 0.88]], pole[Math.floor(r * 90) % 3], 9); placed(o, [p + l, h + 0.002, z - 0.06], 0, -Math.PI / 2, q => patch(q, ring(0, 0, r * 0.87, r * 0.87, 10), cut, 0)); }
    rod(o, [[-2.0, 0, 0.42, 0.085], [-1.86, 0.42, 0.36, 0.075], [-2.08, 0.85, 0.3, 0.068], [-1.9, 1.3, 0.36, 0.058], [-2.02, 1.72, 0.26, 0.04], [-1.8, 2.15, 0.2, 0.022]], pole[2], 9); rod(o, [[-1.92, 1.25, 0.36, 0.04], [-2.3, 1.66, 0.4, 0.026], [-2.42, 2.05, 0.34, 0.012]], pole[2], 7);
    rod(o, [[-0.35, 0.09, 0.62, 0.095], [-1.15, 0.1, 0.52, 0.085]], pole[0], 9); for (const [p, z, a, c] of [[-2.6, 0.95, 0.4, 0], [-2.95, 0.8, 1.1, 1], [-3.05, 1.12, -0.3, 2], [-2.35, 1.2, 1.4, 0]]) placed(o, [p, 0.02, z], a, 0, q => brick(q, -0.24, 0.24, 0, 0.018, -0.05, 0.05, scrap[c]));
  });
}

/// A pole on a spring, red with black rings, on a cross of steel: one leans on it, it gives.
function spring() {
  const dye = new Dye(), red = dye.of('#c5281f'), black = dye.of('#1d1a1a'), steel = dyes(dye, ['#4a3a34', '#5b4840']), lean = y => 0.02 * y * y;
  return made(dye, o => {
    for (const s of [-1, 1]) { brick(o, -0.31, 0.31, 0, 0.035, s * 0.29 - 0.02, s * 0.29 + 0.02, steel[0]); brick(o, s * 0.29 - 0.02, s * 0.29 + 0.02, 0.0, 0.034, -0.27, 0.27, steel[1]); } brick(o, -0.27, 0.27, 0.004, 0.032, -0.02, 0.02, steel[1]); brick(o, -0.02, 0.02, 0.005, 0.031, -0.27, 0.27, steel[0]);
    rod(o, Array.from({ length: 49 }, (_, k) => { const a = k / 48 * TAU * 6; return [Math.cos(a) * 0.036, 0.04 + k / 48 * 0.24, Math.sin(a) * 0.036, 0.0075]; }), black, 4); turned(o, 0, 0, [[0.02, 0.03], [0.02, 0.3]], steel[0], 6);
    for (let k = 0; k < 13; k++) { const a = 0.28 + k * 0.152, b = a + (k % 2 ? 0.045 : 0.152), c = a + 0.152; rod(o, [[lean(a), a, 0, 0.0215], [lean(b), b, 0, 0.0215]], k % 2 ? black : red, 8); if (k % 2) rod(o, [[lean(b), b, 0, 0.0215], [lean(c), c, 0, 0.0215]], red, 8); } lump(o, lean(2.26), 2.26, 0, 0.022, 0.02, 0.022, black, 3, 8);
  });
}

/// A slab of concrete on two blocks, painted by hand: `faces`, two of them on the bare grey; or `maze`, a red way in on orange.
function painted(kind) {
  const dye = new Dye(), grey = dyes(dye, ['#aaa69e', '#a5a199', '#b0aca4', '#9f9b93']), side = dye.of(kind === 'maze' ? '#d8d2c4' : '#b9b4a9'), block_ = dyes(dye, ['#3a3531', '#4a443f']), red = dyes(dye, ['#cf3a2e', '#b92f27']), orange = dyes(dye, ['#e8962a', '#dd8420']), yellow = dye.of('#f0b429'), black = dye.of('#1f1c1b'), white = dye.of('#e9e5d9'), teal = dye.of('#3f7f78'), steel = dyes(dye, ['#c3c8c9', '#8f9597']), wine = dye.of('#8c2a3a'), A = 0.55, B = 0.39, T = kind === 'maze' ? 0.62 : 0.6;
  const rim = Array.from({ length: 30 }, (_, k) => { const a = k / 30 * TAU, c = Math.cos(a), s = Math.sin(a), r = 1 / Math.max(Math.abs(c) / A, Math.abs(s) / B), chip = 1 - (kind === 'faces' ? 0.05 : 0.02) * chance(k * 3.3); return [c * r * chip, s * r * chip]; });
  const curl = (x, y, r, turns, way = 1) => Array.from({ length: Math.round(turns * 11) }, (_, k, all = turns * 11) => { const a = way * k / 11 * TAU, q = r * (1 - k / all * 0.9); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
  return made(dye, o => {
    placed(o, [0, T, 0], 0, -Math.PI / 2, q => {
      const over = -0.09, inside = (x, y) => Math.abs(x) < A * 0.955 && Math.abs(y) < B * 0.955;
      patch(q, rim, grey[0], 0); if (kind === 'maze') { patch(q, [[-0.335, -0.355], [0.335, -0.355], [0.335, 0.355], [-0.335, 0.355]], orange[0], 0.001); for (let k = 0; k < 60; k++) { const x = (chance(k * 3.1) < 0.5 ? -1 : 1) * (0.345 + 0.18 * chance(k * 1.3)), y = (chance(k * 2.3) - 0.5) * 0.72, r = 0.008 + 0.012 * chance(k); patch(q, ring(x, y, r, r * 0.8, 5), [red[0], grey[3], black, yellow, white][k % 5], 0.0009); } } else { for (let i = 0; i < 26; i++) for (let j = 0; j < 18; j++) { const x = (i / 26 - 0.5) * 2 * A * 0.95, y = (j / 18 - 0.5) * 2 * B * 0.95, w = 2 * A * 0.95 / 26, h = 2 * B * 0.95 / 18, n = chance(i * 19 + j * 7); if (n > 0.3) patch(q, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], grey[Math.floor(n * 3.99)], 0.0008); } }
      rim.forEach((p, k) => { const n = rim[(k + 1) % rim.length]; quad(q, [p[0], p[1], over], [n[0], n[1], over], [n[0], n[1], 0], [p[0], p[1], 0], k % 5 === 2 ? grey[1] : side); }); patch(q, [...rim].reverse(), grey[3], over);
      if (kind === 'maze') {
        // a red way that turns in on itself, two curls that look back, shards of white and wine
        const way = []; for (let k = 0; k < 6; k++) { const r = 0.27 - k * 0.043, h = r * 0.98; way.push([-r, -h], [r, -h], [r, h - 0.043], [-r + 0.043, h - 0.043]); } for (let k = 1; k < way.length - 4; k++) stroke(q, [way[k - 1], way[k]], 0.02, red[k % 2], 0.0015); stroke(q, loop([[-0.31, -0.33], [0.31, -0.33], [0.31, 0.33], [-0.31, 0.33]]), 0.014, black, 0.002);
        for (const y of [-0.17, 0.17]) { patch(q, ring(-0.43, y, 0.1, 0.12, 16), wine, 0.001); stroke(q, curl(-0.43, y, 0.088, 2.6, y > 0 ? 1 : -1), 0.017, yellow, 0.002); stroke(q, loop(ring(-0.43, y, 0.1, 0.12, 16)), 0.01, black, 0.0025); }
        broken(26, 0.4, 0.01, 4).forEach((p, k) => { const m = p.map(([x, y]) => [0.425 + x * 0.24, y * 0.88]); patch(q, m, [white, orange[1], red[1], white, yellow, steel[0]][k % 6], 0.0015); }); for (let k = 0; k < 14; k++) stroke(q, [[-0.3 + k * 0.046, 0.355], [-0.277 + k * 0.046, 0.335]], 0.012, k % 2 ? red[0] : black, 0.002);
      } else {
        // scribbles first, all over; then two heads that have been talking for years
        for (let k = 0; k < 74; k++) { const x = (chance(k * 1.7) - 0.5) * 1.04, y = (chance(k * 2.9 + 1) - 0.5) * 0.74; if (!inside(x, y)) continue; if (k % 4 === 0) stroke(q, curl(x, y, 0.03 + 0.03 * chance(k), 2.2, k % 8 ? 1 : -1), 0.005, black, 0.0015); else if (k % 4 === 1) { stroke(q, ring(x, y, 0.045, 0.02, 12), 0.005, black, 0.0015); patch(q, ring(x, y, 0.012, 0.012, 7), black, 0.0016); } else if (k % 4 === 2) for (let j = 0; j < 3; j++) stroke(q, Array.from({ length: 6 }, (_, i) => [x - 0.05 + i * 0.02, y + j * 0.018 + 0.006 * Math.sin(i * 2.2)]), 0.005, black, 0.0015); else for (let j = 0; j < 5; j++) patch(q, ring(x + 0.02 * j - 0.04, y + 0.012 * Math.sin(j * 2), 0.006, 0.006, 6), black, 0.0015); }
        const head = (x, y, hair, skin, glasses) => {
          patch(q, [[-0.15, -0.17], [-0.06, -0.14], [0.08, -0.15], [0.165, -0.12], [0.17, 0.08], [0.11, 0.19], [0.0, 0.225], [-0.11, 0.2], [-0.17, 0.1]].map(([a, b]) => [x + a, y + b]), hair, 0.002); const face = [[-0.07, -0.2], [0.02, -0.215], [0.085, -0.15], [0.115, -0.02], [0.1, 0.08], [-0.085, 0.1], [-0.12, 0.0], [-0.105, -0.12]].map(([a, b]) => [x + a, y + b]); patch(q, face, skin, 0.003); stroke(q, loop(face), 0.009, black, 0.004);
          stroke(q, [[x + 0.0, y + 0.03], [x + 0.022, y - 0.06], [x - 0.018, y - 0.065]], 0.009, black, 0.004); stroke(q, [[x - 0.045, y - 0.125], [x + 0.0, y - 0.135], [x + 0.05, y - 0.118]], 0.012, glasses ? wine : black, 0.004);
          for (const s of [-1, 1]) if (glasses) { patch(q, ring(x + s * 0.052, y + 0.015, 0.042, 0.036, 14), white, 0.0045); stroke(q, loop(ring(x + s * 0.052, y + 0.015, 0.042, 0.036, 14)), 0.01, black, 0.005); patch(q, ring(x + s * 0.052, y + 0.012, 0.012, 0.012, 7), black, 0.0052); } else { stroke(q, [[x + s * 0.09, y + 0.03], [x + s * 0.055, y + 0.05], [x + s * 0.02, y + 0.028]], 0.009, black, 0.0045); patch(q, ring(x + s * 0.054, y + 0.02, 0.016, 0.02, 8), black, 0.0045); }
        }; head(-0.25, 0.02, red[0], yellow, true); head(0.24, 0.04, orange[0], red[1], false);
        patch(q, [[-0.03, -0.3], [0.05, -0.3], [0.065, -0.2], [-0.045, -0.2]], teal, 0.002); stroke(q, loop([[-0.03, -0.3], [0.05, -0.3], [0.065, -0.2], [-0.045, -0.2]]), 0.007, black, 0.003); stroke(q, curl(0.42, -0.25, 0.075, 1.02), 0.009, black, 0.002);
      }
    });
    for (const s of [-1, 1]) { brick(o, s * 0.24 - 0.1, s * 0.24 + 0.1, 0, T - 0.088, -0.21, 0.21, block_[s > 0 ? 0 : 1]); brick(o, s * 0.24 - 0.12, s * 0.24 + 0.12, 0, 0.12, -0.23, 0.23, block_[0]); }
    if (kind === 'maze') { turned(o, 0.03, -0.02, [[0.045, T + 0.002], [0.058, T + 0.02], [0.066, T + 0.022], [0.05, T + 0.01], [0, T + 0.008]], steel[0], 18); for (const a of [0.4, 2.5, 4.6]) rod(o, [[0.03 + Math.cos(a) * 0.035, T + 0.021, -0.02 + Math.sin(a) * 0.035, 0.005], [0.03 + Math.cos(a) * 0.068, T + 0.024, -0.02 + Math.sin(a) * 0.068, 0.005]], steel[1], 4); }
  });
}

/// A great round of broken tiles, at the height of a knee: `terracotta` on a black drum, or `white`.
function mosaic(kind) {
  const white = kind === 'white', dye = new Dye(), tiles = dyes(dye, white ? ['#f1efe8', '#e8e5dc', '#f7f5ef', '#dfdbd0'] : ['#dc9a63', '#e6ad79', '#d0854e', '#ebc49a', '#d9a36f', '#c97a45']), grout = dye.of(white ? '#8a8379' : '#efe7d6'), edge = dyes(dye, ['#cfc9bc', '#bdb6a8']), base = dyes(dye, white ? ['#8d867b', '#7d766b'] : ['#1f1d1c', '#2b2826']), R = 0.6, top = 0.5;
  return made(dye, o => {
    turned(o, 0, 0, white ? [[0.2, 0], [0.17, 0.2], [0.24, top - 0.07]] : [[0.36, 0], [0.36, top - 0.09], [0.34, top - 0.075]], base[0], 18); if (!white) for (const y of [0.1, 0.24]) turned(o, 0, 0, [[0.362, y], [0.37, y + 0.012], [0.362, y + 0.024]], base[1], 18);
    const lip = (k, y, out) => { const a = k / 36 * TAU, r = R + out + 0.012 * chance(k % 36 + (white ? 5 : 60)); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
    for (let k = 0; k < 36; k++) { quad(o, lip(k + 1, top - 0.075, -0.015), lip(k, top - 0.075, -0.015), lip(k, top - 0.004, 0), lip(k + 1, top - 0.004, 0), edge[k % 7 === 3 ? 1 : 0]); triangle(o, [0, top - 0.075, 0], lip(k, top - 0.075, -0.015), lip(k + 1, top - 0.075, -0.015), edge[1]); triangle(o, [0, top - 0.004, 0], lip(k + 1, top - 0.004, 0), lip(k, top - 0.004, 0), grout); }
    placed(o, [0, top, 0], 0, -Math.PI / 2, q => { broken(white ? 24 : 40, R - 0.012, white ? 0.009 : 0.013, white ? 3 : 11).forEach((p, k) => patch(q, p, pick(tiles, k * 1.9), 0.001 * chance(k))); if (!white) patch(q, ring(0.03, 0.02, 0.04, 0.036, 12), base[0], 0.002); });
  });
}
/// A thick white round of rough concrete, on two blocks.
function round() {
  const dye = new Dye(), white = dyes(dye, ['#dedcd6', '#d3d0c9', '#e7e5df', '#c5c1b8']), block_ = dyes(dye, ['#a79d8d', '#948a7a']), top = 0.47, R = 0.62;
  return made(dye, o => {
    for (const s of [-1, 1]) { brick(o, s * 0.27 - 0.1, s * 0.27 + 0.1, 0, 0.19, -0.2, 0.2, block_[0]); brick(o, s * 0.26 - 0.1, s * 0.26 + 0.1, 0.192, top - 0.1, -0.2, 0.2, block_[1]); }
    const at = (k, r, y) => { const a = k / 40 * TAU; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, wob = k => R * (1 + 0.012 * Math.sin(k * 0.9) + 0.01 * chance(k % 40)); for (let k = 0; k < 40; k++) {
      quad(o, at(k + 1, wob(k + 1) - 0.02, top - 0.105), at(k, wob(k) - 0.02, top - 0.105), at(k, wob(k), top - 0.012), at(k + 1, wob(k + 1), top - 0.012), pick(white, k)); quad(o, at(k + 1, wob(k + 1), top - 0.012), at(k, wob(k), top - 0.012), at(k, wob(k) - 0.014, top), at(k + 1, wob(k + 1) - 0.014, top), white[2]); triangle(o, [0, top - 0.105, 0], at(k, wob(k) - 0.02, top - 0.105), at(k + 1, wob(k + 1) - 0.02, top - 0.105), white[3]);
      for (let r = 0; r < 5; r++) { const a = r / 5, b = (r + 1) / 5, y = q => top + (q < 1 ? 0.003 * Math.sin(k * 1.3 + q * 14) * q : 0); const p = [at(k + 1, (wob(k + 1) - 0.014) * b, b < 1 ? y(b) : top), at(k, (wob(k) - 0.014) * b, b < 1 ? y(b) : top), at(k, (wob(k) - 0.014) * a, top), at(k + 1, (wob(k + 1) - 0.014) * a, top)]; if (r) quad(o, p[1], p[2], p[3], p[0], pick(white, k * 5 + r)); else triangle(o, p[2], p[0], p[1], white[k % 3]); }
    }
  });
}
/// Teak: a round of slats on crossed legs.
function teakTable() {
  const dye = new Dye(), wood = dyes(dye, ['#a8683a', '#9a5c31', '#b57545', '#8b5029']), top = 0.71, R = 0.54;
  return made(dye, o => {
    for (let k = 0; k < 13; k++) { const x = -R + (k + 0.5) * R * 2 / 13, w = R / 13 - 0.003, l = Math.sqrt(Math.max(0, R * R - x * x)); if (l > 0.05) brick(o, x - w, x + w, top - 0.022, top, -l * 0.985, l * 0.985, pick(wood, k * 1.9)); }
    for (let k = 0; k < 30; k++) { const a = k / 30 * TAU, b = (k + 1) / 30 * TAU, at = (t, r, y) => [Math.cos(t) * r, y, Math.sin(t) * r]; quad(o, at(b, R + 0.012, top - 0.03), at(a, R + 0.012, top - 0.03), at(a, R + 0.012, top + 0.002), at(b, R + 0.012, top + 0.002), wood[1]); quad(o, at(b, R + 0.012, top + 0.002), at(a, R + 0.012, top + 0.002), at(a, R - 0.03, top + 0.002), at(b, R - 0.03, top + 0.002), wood[2]); }
    for (const s of [-1, 1]) for (const z of [-0.26, 0.26]) rod(o, [[s * 0.36, 0, z + 0.02 * s, 0.02], [-s * 0.3, top - 0.025, z + 0.02 * s, 0.02]], wood[3], 6); for (const s of [-0.32, 0.32]) rod(o, [[s, 0.06, -0.27, 0.014], [s, 0.06, 0.27, 0.014]], wood[1], 5); brick(o, -0.3, 0.3, top - 0.06, top - 0.022, -0.28, -0.24, wood[1]); brick(o, -0.3, 0.3, top - 0.06, top - 0.022, 0.24, 0.28, wood[1]);
  });
}
/// The parasol through its middle: a wooden pole, eight pale panels gone soft, a short skirt. No name on it.
function shadeTeak() {
  const dye = new Dye(), wood = dyes(dye, ['#8a5a34', '#74492a']), pale = dyes(dye, ['#3d5c4d', '#365345', '#456555']), under = dyes(dye, ['#2b4137', '#263a31']), R = 1.42, low = 2.14, high = 2.66;
  return made(dye, o => {
    turned(o, 0, 0, [[0.21, 0], [0.21, 0.05], [0.05, 0.07], [0.03, 0.25]], wood[1], 14); rod(o, [[0, 0.05, 0, 0.024], [0, high + 0.05, 0, 0.022]], wood[0], 9); lump(o, 0, high + 0.08, 0, 0.035, 0.045, 0.035, wood[1], 5, 9);
    const N = 32, at = (k, t, d = 0) => { const a = k / N * TAU, e = k % 4 / 4, fall = 1 - 0.065 * Math.sin(e * Math.PI) * t, r = R * t * fall; return [Math.cos(a) * r, high + (low - high) * Math.pow(t, 1.15) - 0.035 * Math.sin(e * Math.PI) * t + d, Math.sin(a) * r]; };
    for (let k = 0; k < N; k++) { for (let j = 0; j < 4; j++) { const a = Math.max(0.02, j / 4), b = (j + 1) / 4, c = Math.floor(k / 4); quad(o, at(k + 1, b), at(k, b), at(k, a), at(k + 1, a), pale[c % 2 ? 1 : c % 3 ? 0 : 2]); quad(o, at(k + 1, a, -0.006), at(k, a, -0.006), at(k, b, -0.006), at(k + 1, b, -0.006), under[c % 2]); } const p = at(k, 1), q = at(k + 1, 1), drop = i => 0.12 + 0.02 * Math.sin(i * 2.4), a = [p[0], p[1] - drop(k), p[2]], b = [q[0], q[1] - drop(k + 1), q[2]]; quad(o, b, a, p, q, pale[Math.floor(k / 4) % 2]); quad(o, q, p, a, b, under[Math.floor(k / 4) % 2]); }
    for (let k = 0; k < 8; k++) { const e = at(k * 4, 0.97, -0.02), m = at(k * 4, 0.5, -0.02); rod(o, [[0, high - 0.01, 0, 0.008], [...m, 0.009], [...e, 0.007]], wood[1], 4); rod(o, [[0, 1.95, 0, 0.008], [...m, 0.008]], wood[1], 4); }
  }, clothes([...pale, ...under]));
}

// ------------------------------------------------------------------------------------------- chairs, each looking along its +z

/// Canvas the colour of ochre between gold poles that cross: a camping chair, its back slung low.
function camp() {
  const dye = new Dye(), canvas = tones(dye, '#c8841f', 0.13, 5), pole = dyes(dye, ['#c9a457', '#b48e42']), black = dye.of('#26221f'), W = 0.27;
  return made(dye, o => {
    for (const [z, a, b] of [[0.27, 0.42, 0.42], [-0.27, 0.36, 0.36]]) for (const s of [-1, 1]) rod(o, [[s * W, 0.01, z, 0.0095], [-s * W, a, z * 0.92, 0.0095]], pole[s > 0 ? 0 : 1], 6); for (const x of [-1, 1]) for (const s of [-1, 1]) rod(o, [[x * W, 0.01, s * 0.27, 0.0095], [x * W, s > 0 ? 0.36 : 0.42, -s * 0.25, 0.0095]], pole[s > 0 ? 1 : 0], 6);
    for (const s of [-1, 1]) { rod(o, [[s * W, 0.34, -0.25, 0.0095], [s * (W + 0.035), 0.8, -0.33, 0.0095]], pole[0], 6); rod(o, [[s * W, 0.4, 0.25, 0.0095], [s * (W + 0.02), 0.58, 0.24, 0.0095]], pole[0], 6); rod(o, [[s * (W + 0.03), 0.7, -0.315, 0.0135], [s * (W + 0.036), 0.815, -0.335, 0.0135]], black, 6); for (const z of [-0.27, 0.27]) lump(o, s * W, 0.014, z, 0.02, 0.014, 0.02, black, 3, 6); sheet(o, (u, v) => [s * (W + 0.03) + s * 0.035 * Math.sin(v * Math.PI), lerp(0.67, 0.585, u) - 0.035 * Math.sin(u * Math.PI), lerp(-0.31, 0.25, u) + 0 * v].map((c, i) => (i === 0 ? c + s * (v - 0.5) * 0.07 : c)), 7, 2, () => canvas[3]); }
    sheet(o, (u, v) => { const x = (u - 0.5) * 2 * W; return [x, lerp(0.35, 0.425, v) - 0.07 * (1 - (2 * u - 1) ** 2) * Math.sin(Math.PI * (0.15 + 0.7 * v)), lerp(-0.25, 0.25, v)]; }, 10, 8, (u, v) => canvas[Math.floor(clamp(1.2 + 2.6 * Math.abs(u - 0.5) * 2 + chance(Math.floor(u * 10) + Math.floor(v * 8) * 13), 0, 4.99))]);
    sheet(o, (u, v) => { const x = (u - 0.5) * 2 * (W + 0.03 * v), c = 1 - (2 * u - 1) ** 2; return [x, lerp(0.35, 0.79, v) - (0.07 + 0.03 * v) * c * v, lerp(-0.25, -0.33, v) - 0.085 * c * Math.sin(Math.PI * (0.25 + 0.6 * v))]; }, 12, 8, (u, v) => (v > 0.88 ? canvas[4] : canvas[Math.floor(clamp(0.6 + 3 * v + 1.2 * chance(Math.floor(u * 12) * 7 + Math.floor(v * 8)), 0, 4.99))]));
  }, clothes(canvas));
}
/// White tube, a cloth with stripes across, brick and grey-blue on cream: the folding chair of every holiday.
function fold() {
  const dye = new Dye(), tube = dye.of('#ecebe6'), rust = dye.of('#a8714a'), cream = dye.of('#ece4d4'), red = dye.of('#c0594a'), blue = dye.of('#8fa3ad'), sand = dye.of('#d9b7a0'), arm = dye.of('#f3f2ee'), bands = [cream, red, cream, sand, cream, blue, cream, cream, red, sand, cream, blue], W = 0.25;
  return made(dye, o => {
    const cloth = v => (v < 0.44 ? [lerp(0.385, 0.33, v / 0.44) - 0.03 * Math.sin(v / 0.44 * Math.PI), lerp(0.27, -0.16, v / 0.44)] : [lerp(0.36, 0.83, (v - 0.44) / 0.56), lerp(-0.19, -0.4, (v - 0.44) / 0.56) - 0.035 * Math.sin((v - 0.44) / 0.56 * Math.PI)]);
    sheet(o, (u, v) => { const [y, z] = cloth(v); return [(u - 0.5) * 2 * (W - 0.012), y - 0.018 * (1 - (2 * u - 1) ** 2), z]; }, 6, 34, (u, v) => (Math.abs(v - 0.44) < 0.02 ? null : bands[Math.floor(v * 34) % 12]));
    for (const s of [-1, 1]) { const x = s * W, q = s * (W + 0.022); rod(o, [[x, 0.375, 0.28, 0.011], [x, 0.325, -0.17, 0.011]], tube, 7); rod(o, [[x, 0.3, -0.13, 0.011], [x, 0.85, -0.41, 0.011]], tube, 7); rod(o, [[q, 0.012, 0.34, 0.011], [q, 0.3, 0.03, 0.011], [q, 0.575, -0.25, 0.011]], tube, 7); rod(o, [[q, 0.012, -0.36, 0.011], [q, 0.3, -0.03, 0.011], [q, 0.57, 0.2, 0.011]], tube, 7); brick(o, q - 0.022, q + 0.022, 0.572, 0.594, -0.3, 0.24, arm); lump(o, q, 0.3, 0, 0.014, 0.014, 0.014, rust, 3, 6); }
    for (const [y, z, w] of [[0.378, 0.285, W], [0.852, -0.41, W], [0.012, 0.34, W + 0.022], [0.012, -0.36, W + 0.022]]) rod(o, [[-w, y, z, 0.011], [w, y, z, 0.011]], tube, 7); rod(o, [[-W, 0.02, -0.352, 0.0116], [-W + 0.1, 0.02, -0.352, 0.0116]], rust, 6);
  }, clothes([cream, red, blue, sand]));
}
/// Its big brother: a high back of deep blue net, one leans far into it.
function deck() {
  const dye = new Dye(), tube = dye.of('#eeeeea'), blue = dyes(dye, ['#27418c', '#223a7f', '#2d4a9a']), band = dye.of('#1b2c5e'), arm = dye.of('#f4f4f1'), W = 0.275;
  return made(dye, o => {
    sheet(o, (u, v) => [(u - 0.5) * 2 * (W - 0.02), lerp(0.36, 0.3, v) - 0.035 * Math.sin(v * Math.PI) - 0.012 * (1 - (2 * u - 1) ** 2), lerp(0.32, -0.12, v)], 5, 7, (u, v) => blue[(Math.floor(v * 7) + 1) % 3]);
    sheet(o, (u, v) => [(u - 0.5) * 2 * (W - 0.02), lerp(0.3, 1.1, v), lerp(-0.14, -0.52, v) - 0.05 * Math.sin(v * Math.PI) - 0.012 * (1 - (2 * u - 1) ** 2)], 5, 14, (u, v) => (v > 0.86 ? band : v > 0.8 ? blue[1] : blue[Math.floor(chance(Math.floor(v * 14) + 3) * 2.99)]));
    for (const s of [-1, 1]) { const x = s * W, q = s * (W + 0.024); rod(o, [[x, 0.365, 0.34, 0.012], [x, 0.31, -0.13, 0.012]], tube, 7); rod(o, [[x, 0.26, -0.11, 0.012], [x, 1.06, -0.5, 0.012], [x * 0.92, 1.125, -0.53, 0.012]], tube, 7); rod(o, [[q, 0.012, 0.36, 0.012], [q, 0.3, 0.1, 0.012], [q, 0.57, -0.24, 0.012]], tube, 7); rod(o, [[q, 0.012, -0.46, 0.012], [q, 0.31, -0.08, 0.012], [q, 0.58, 0.22, 0.012]], tube, 7); rod(o, [[q, 0.59, 0.26, 0.017], [q, 0.6, 0.0, 0.019], [q, 0.585, -0.27, 0.015]], arm, 7); }
    for (const [y, z, w] of [[0.368, 0.345, W], [1.125, -0.53, W * 0.92], [0.012, 0.36, W + 0.024], [0.012, -0.46, W + 0.024]]) rod(o, [[-w, y, z, 0.012], [w, y, z, 0.012]], tube, 7);
  }, clothes([...blue, band]));
}
/// Teak slats that fold: seat, back, crossed legs.
function teakChair() {
  const dye = new Dye(), wood = dyes(dye, ['#a8623a', '#985632', '#b56f44', '#874a29']), W = 0.23;
  return made(dye, o => {
    for (let k = 0; k < 7; k++) { const z = 0.2 - k * 0.062; brick(o, -W + 0.01, W - 0.01, 0.435 - k * 0.004, 0.452 - k * 0.004, z - 0.026, z + 0.026, wood[k % 4]); }
    for (const s of [-1, 1]) { const x = s * W, q = s * (W + 0.028); rod(o, [[q, 0.0, 0.3, 0.017], [q, 0.42, -0.12, 0.017], [q * 0.99, 0.93, -0.4, 0.016]], wood[0], 6); rod(o, [[x, 0.0, -0.36, 0.016], [x, 0.43, 0.22, 0.016]], wood[3], 6); rod(o, [[x, 0.42, 0.22, 0.013], [x, 0.4, -0.2, 0.013]], wood[1], 5); }
    const at = y => -0.12 - (y - 0.42) * 0.55; for (const [y, h] of [[0.52, 0.04], [0.875, 0.07]]) placed(o, [0, y, at(y)], 0, -0.5, q => brick(q, -W - 0.01, W + 0.01, 0, h, -0.012, 0.012, wood[2])); for (let k = 0; k < 8; k++) { const x = -W + 0.045 + k * 0.0525; rod(o, [[x, 0.55, at(0.55), 0.0095], [x, 0.89, at(0.89), 0.0095]], wood[(k + 1) % 4], 4); }
    rod(o, [[-W, 0.09, -0.24, 0.012], [W, 0.09, -0.24, 0.012]], wood[1], 5); rod(o, [[-W - 0.02, 0.12, 0.18, 0.012], [W + 0.02, 0.12, 0.18, 0.012]], wood[1], 5);
  });
}

// ------------------------------------------------------------------------------------------- further out

/// An old white hull with a deck of dark boards for a table, two long benches on stumps beside it.
function boat() {
  const dye = new Dye(), hull = dyes(dye, ['#e6e3da', '#d8d3c6', '#efece4']), worn = dye.of('#b3a58e'), dark = dyes(dye, ['#3b2b2a', '#463331', '#322423', '#50403c']), bark = dyes(dye, ['#6b5038', '#5b432e']), cut = dye.of('#b8925f'), long = 3.8, wide = u => 0.46 * Math.pow(Math.sin(Math.PI * (0.05 + 0.9 * u)), 0.6), rise = u => 0.12 * Math.pow(Math.abs(u - 0.5) * 2, 3);
  return made(dye, o => {
    sheet(o, (u, v) => { const a = Math.PI * v, w = wide(u); return [(u - 0.5) * long, 0.58 + rise(u) - Math.pow(Math.sin(a), 0.7) * (0.56 + rise(u) * 0.4), Math.cos(a) * w]; }, 26, 14, (u, v) => (chance(Math.floor(u * 26) * 7 + Math.floor(v * 14)) < 0.14 ? worn : hull[Math.floor(chance(Math.floor(u * 9) + Math.floor(v * 14) * 5) * 2.99)])); for (const s of [-1, 1]) rod(o, Array.from({ length: 15 }, (_, k) => { const u = k / 14; return [(u - 0.5) * long, 0.592 + rise(u), s * wide(u), 0.024]; }), hull[1], 6);
    for (let k = 0; k < 30; k++) { const x = (k / 29 - 0.5) * 3.5; brick(o, x - 0.054, x + 0.054, 0.615, 0.638 + 0.005 * chance(k), -0.385 - 0.012 * chance(k + 3), 0.385 + 0.012 * chance(k + 6), pick(dark, k * 1.7)); } for (const s of [-0.3, 0.3]) brick(o, -1.75, 1.75, 0.585, 0.615, s - 0.03, s + 0.03, dark[2]); brick(o, -1.9, -1.72, 0.64, 0.74, -0.34, 0.34, dark[0]); brick(o, -1.92, -1.7, 0.74, 0.77, -0.38, 0.38, dark[1]);
    for (const s of [-1, 1]) { for (let k = 0; k < 2; k++) brick(o, -1.55, 1.65, 0.415, 0.465, s * (0.85 + k * 0.155) - 0.072, s * (0.85 + k * 0.155) + 0.072, dark[(k + (s > 0 ? 0 : 2)) % 4]); for (const x of [-1.2, 0.1, 1.35]) { turned(o, x, s * 0.93, [[0.145, 0], [0.135, 0.2], [0.13, 0.415]], bark[x > 0 ? 0 : 1], 11); turned(o, x, s * 0.93, [[0.13, 0.415], [0, 0.4155]], cut, 11); } }
  });
}
/// A net to lie in, hung between a short trunk and a mast with a yard.
function hammock() {
  const dye = new Dye(), wood = dyes(dye, ['#9a8a74', '#83735e', '#b0a08a']), net = dyes(dye, ['#efe6d2', '#dccfb4']), rope = dye.of('#c9b68c'), A = [1.35, 1.16, 0], B = [-1.35, 2.02, 0];
  return made(dye, o => {
    rod(o, [[1.42, -0.05, 0, 0.075], [1.36, 0.6, 0.02, 0.066], [1.38, 1.26, 0, 0.058]], wood[0], 9); rod(o, [[-1.38, -0.05, 0, 0.07], [-1.34, 0.9, 0.02, 0.06], [-1.4, 1.8, 0, 0.05], [-1.36, 2.75, 0.02, 0.036]], wood[1], 9); rod(o, [[-1.36, 2.1, -0.95, 0.026], [-1.37, 2.04, 0, 0.032], [-1.35, 2.12, 0.95, 0.024]], wood[2], 7); lump(o, -1.37, 2.05, 0.01, 0.06, 0.06, 0.06, rope, 4, 7);
    // the net: a wide trough, tied at one end to a point, at the other along the yard; and the thin strings that hold it there
    const at = (u, v) => { const w = 0.05 + 0.5 * Math.pow(Math.sin(Math.PI * clamp(u * 0.9 + 0.06, 0, 1)), 0.8), s = v * 2 - 1; return [lerp(1.2, -0.95, u), lerp(1.02, 1.32, u) - 0.62 * Math.sin(Math.PI * u) + 0.2 * s * s * Math.sin(Math.PI * u), s * w]; };
    for (let k = 0; k <= 22; k++) for (let j = 0; j < 9; j++) { const a = at(k / 22, j / 9), b = at(Math.min(1, (k + 0.5) / 22), (j + 1) / 9), c = at(k / 22, (j + 1) / 9), d = at(Math.min(1, (k + 0.5) / 22), j / 9), line = (p, q, z) => { const w = 0.0045; quad(o, [p[0] - w, p[1], p[2]], [p[0] + w, p[1], p[2]], [q[0] + w, q[1], q[2]], [q[0] - w, q[1], q[2]], net[z]); quad(o, [q[0] - w, q[1], q[2]], [q[0] + w, q[1], q[2]], [p[0] + w, p[1], p[2]], [p[0] - w, p[1], p[2]], net[z]); }; line(a, b, 0); line(d, c, 1); }
    for (let j = 0; j <= 9; j++) { const a = at(0, j / 9), b = at(1, j / 9); rod(o, [[...a, 0.003], [A[0], A[1], A[2], 0.004]], rope, 3); rod(o, [[...b, 0.003], [B[0], B[1] + 0.06 * Math.abs(j - 4.5) / 4.5, (j / 9 * 2 - 1) * 0.82, 0.003]], rope, 3); } for (const v of [0, 1]) rod(o, Array.from({ length: 13 }, (_, k) => [...at(k / 12, v), 0.007]), net[1], 4);
  });
}
/// The gate that leads nowhere but to the sea: two posts laced with rope, a bough across, shells for a curtain, leaves at its feet.
function gate() {
  const dye = new Dye(), white = dyes(dye, ['#e7dfcb', '#d8ceb6']), wood = dyes(dye, ['#8f7b62', '#a8947a', '#77654e']), rope = dye.of('#f0e9d8'), shell = dyes(dye, SHELL), thread = dye.of('#cdbd97'), green = dyes(dye, ['#4f8a3f', '#6fa54c', '#3c7034', '#89b356']), W = 0.98;
  return made(dye, o => {
    for (const s of [-1, 1]) { for (const d of [-0.07, 0.07]) rod(o, [[s * W + d, -0.05, 0, 0.026], [s * W + d * 0.9, 1.1, 0.012 * s, 0.024], [s * W + d * 0.8, 2.22, 0, 0.022]], white[d > 0 ? 0 : 1], 7); for (let k = 0; k < 9; k++) for (const w of [-1, 1]) rod(o, [[s * W - w * 0.07, 0.12 + k * 0.23, 0.02 * w, 0.011], [s * W + w * 0.066, 0.35 + k * 0.23, 0.02 * w, 0.011]], rope, 4); brick(o, s * W - 0.1, s * W + 0.1, 2.2, 2.24, -0.05, 0.05, wood[1]); }
    rod(o, [[-1.42, 2.36, 0.03, 0.03], [-0.8, 2.29, 0, 0.055], [0.1, 2.33, -0.03, 0.062], [0.8, 2.28, 0, 0.058], [1.5, 2.42, 0.04, 0.034]], wood[0], 9); rod(o, [[-0.5, 2.31, 0, 0.034], [-0.95, 2.52, 0.05, 0.022], [-1.2, 2.66, 0.02, 0.01]], wood[1], 6); rod(o, [[0.55, 2.31, 0, 0.03], [0.86, 2.55, -0.04, 0.012]], wood[2], 6);
    for (let k = 0; k < 19; k++) shells(o, -0.82 + k * 0.091, 2.27, 0.012 * Math.sin(k * 2.7), 0.62 + 0.85 * chance(k * 1.7), 0.075, shell, thread, k + 3);
    for (let k = 0; k < 130; k++) { const s = k % 2 ? 1 : -1, up = k % 5 === 0, a = chance(k) * TAU, r = up ? 0.12 : 0.1 + 0.55 * chance(k + 9), y = up ? 0.2 + 1.5 * chance(k + 40) : 0.05 + 0.16 * chance(k + 77); leaf(o, [s * W + Math.cos(a) * r, y, Math.sin(a) * r * 0.7], a + 1.3 * (chance(k + 3) - 0.5), 0.11 + 0.05 * chance(k + 21), up ? 0.5 : 0.1, green[k % 4]); }
  });
}
/// Boards of every colour on one post, as people brought them, words of the house and places one came from.
const BOARDS = [['#e9b93a', '#2b2a28', 0.2, 1], ['#d9a02f', '#7a2418', -0.14, 0], ['#b8402f', '#f5efde', 0.1, 1], ['#2f6f9a', '#f5efde', -0.22, -1], ['#e2c23c', '#2b2a28', 0.08, 0], ['#d8b23c', '#2b2a28', -0.06, 1], ['#c65a24', '#f7d85c', 0.05, 0], ['#e0a02c', '#8a2f1f', 0.0, 0], ['#eef0e8', '#2f7f7a', 0.16, -1], ['#efefe8', '#33506e', -0.1, 1], ['#2f5570', '#f4f1e6', 0.04, 0], ['#efeadd', '#c05a2f', -0.18, -1]];
export function boards(words = '') {
  const texts = words.split('|').filter(Boolean).slice(0, BOARDS.length);
  const dye = new Dye(), post = dyes(dye, ['#8a8174', '#776e61']), rope = dye.of('#ece7da'), back = dye.of('#8d7350'), paint = BOARDS.map(b => tones(dye, b[0], 0.05, 3)), ink = BOARDS.map(b => dye.of(b[1])), edge = dye.of('#5a4631');
  return made(dye, o => {
    rod(o, [[0, -0.05, 0, 0.105], [0.01, 0.9, 0, 0.098], [-0.01, 1.8, 0.01, 0.085], [0.0, 2.72, 0, 0.07]], post[0], 10); for (const [y, h] of [[0.42, 0.1], [0.72, 0.05]]) turned(o, 0.006, 0, [[0.106, y], [0.106, y + h]], rope, 10);
    texts.forEach((text, k) => {
      const [, , turn, point] = BOARDS[k], y = 2.6 - k * 0.158, high = 0.064, w = Math.min(0.5, span(text) * high / 6 / 2 + 0.06), h = 0.128 + 0.012 * chance(k), c = paint[k][k % 3], size = Math.min(high, (w * 2 - 0.09) * 6 / span(text));
      placed(o, [0, y, 0], turn, 0.03 * (chance(k + 5) - 0.5), q => { brick(q, -w, w, 0, h, 0.1, 0.12, edge, c); patch(q, [[-w, 0], [w, 0], ...(point > 0 ? [[w + 0.08, h / 2]] : []), [w, h], [-w, h], ...(point < 0 ? [[-w - 0.08, h / 2]] : [])], c, 0.1212); patch(q, [[-w, 0], [w, 0], ...(point > 0 ? [[w + 0.08, h / 2]] : []), [w, h], [-w, h], ...(point < 0 ? [[-w - 0.08, h / 2]] : [])].reverse(), back, 0.0995); write(q, text, -span(text) * size / 12, (h - size) / 2, 0.123, size, ink[k]); if (k % 3 === 0) stroke(q, [[-w + 0.02, h * 0.12], [w - 0.02, h * 0.1]], 0.008, ink[k], 0.123); });
    });
  });
}
/// A stump painted white, red and black, to sit on or to put a glass down.
function painted_stump() {
  const dye = new Dye(), bark = dyes(dye, ['#a8623a', '#94532f']), white = dye.of('#ebe7db'), black = dye.of('#22201f'), red = dye.of('#b8402f'), cut = dye.of('#d8c39a');
  return made(dye, o => {
    turned(o, 0, 0, [[0.18, 0], [0.172, 0.1], [0.166, 0.27]], bark[0], 16); turned(o, 0, 0, [[0.168, 0.27], [0.168, 0.44]], white, 16); turned(o, 0, 0, [[0.166, 0.44], [0.158, 0.465], [0, 0.4655]], cut, 16);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; placed(o, [Math.sin(a) * 0.1685, 0.355, Math.cos(a) * 0.1685], a, 0, q => { patch(q, k % 2 ? ring(0, 0, 0.032, 0.05, 10) : [[-0.045, -0.06], [0.045, -0.06], [0, 0.065]], k % 2 ? red : black, 0.002); if (k % 2) patch(q, ring(0, 0, 0.012, 0.022, 8), white, 0.004); }); } for (const y of [0.276, 0.43]) turned(o, 0, 0, [[0.1685, y], [0.1705, y + 0.004], [0.1685, y + 0.009]], black, 16);
    placed(o, [0, 0.467, 0], 0, -Math.PI / 2, q => { for (const r of [0.05, 0.1, 0.135]) stroke(q, loop(ring(0.004, 0, r, r * 0.96, 16)), 0.006, bark[1], 0); });
  });
}
/// Stones from the beach laid round a clump of palms, dry leaves and logs among them.
function stones() {
  const dye = new Dye(), grey = dyes(dye, ['#7b776f', '#8d887e', '#67635c', '#a39c8e', '#b8a98c']), husk = dyes(dye, ['#7a5a3a', '#94714a', '#5e452c']), green = dyes(dye, ['#4f8a3f', '#6fa54c', '#3c7034']);
  return made(dye, o => {
    for (let k = 0; k < 34; k++) { const a = k / 34 * TAU + 0.1 * chance(k), r = 0.72 + 0.16 * (chance(k + 9) - 0.5) + 0.06 * Math.sin(a * 3), s = 0.05 + 0.065 * Math.pow(chance(k + 21), 2); lump(o, Math.cos(a) * r, s * 0.55, Math.sin(a) * r * 0.86, s * 1.2, s * 0.8, s, pick(grey, k * 1.3), 4, 7); }
    for (const [x, z, h, r] of [[-0.42, 0.3, 0.52, 0.12], [0.45, -0.22, 0.34, 0.14]]) { rod(o, [[x, -0.03, z, r], [x + 0.03, h, z, r * 0.92]], husk[2], 9); placed(o, [x + 0.03, h + 0.002, z], 0, -Math.PI / 2, q => patch(q, ring(0, 0, r * 0.9, r * 0.9, 10), husk[1], 0)); }
    for (let k = 0; k < 44; k++) { const a = chance(k) * TAU, r = 0.62 * Math.sqrt(chance(k + 60)), low = k % 3; leaf(o, [Math.cos(a) * r, low ? 0.05 + 0.03 * chance(k) : 0.16 + 0.2 * chance(k + 8), Math.sin(a) * r], chance(k + 5) * TAU, low ? 0.22 : 0.2, low ? 0.1 : 0.5, low ? husk[k % 3] : green[k % 3]); }
  });
}
/// What the house put on its wall: its own sign once its owners have agreed, a painted sun until then.
function wallSign(own) {
  const dye = new Dye(), green = dye.of('#2b5a43'), white = dye.of('#f6f3ea'), gold = dye.of('#d99a2f'), edge = dye.of('#1a3427'), D = 0.86, y = 1.5;
  return made(dye, o => { placed(o, [0, y, 0], 0, 0, q => { turnedDisc(q, D / 2 + 0.012, own ? edge : gold); if (own) { const p = []; plate(p, 0, { green, white }); for (let i = 0; i < p.length; i += 7) q.push(p[i] * D, p[i + 1] * D, p[i + 2] * D + 0.022, p[i + 3], p[i + 4], p[i + 5], p[i + 6]); } else { patch(q, ring(0, 0, D / 2, D / 2, 32), white, 0.022); sun(q, 0, 0, D * 0.4, gold, 0.024); } }); brick(o, -0.02, 0.02, 0, 0.02, -0.01, 0, green); });
}
const turnedDisc = (o, r, part) => { const rim = ring(0, 0, r, r, 32); patch(o, rim, part, 0.02); rim.forEach((p, i) => { const n = rim[(i + 1) % 32]; quad(o, [p[0], p[1], 0], [n[0], n[1], 0], [n[0], n[1], 0.02], [p[0], p[1], 0.02], part); }); };

// ------------------------------------------------------------------------------------------- what grows in it

/// The tree by the painted tables: two thin dark trunks that lean apart, its broad leaves hanging down to one's face.
function twinTree(far = false) {
  const dye = new Dye(), bark = dyes(dye, ['#3a3029', '#463a31', '#302721']), green = dyes(dye, ['#4c7a2c', '#5d8c33', '#3d6826', '#73a03d', '#35591f', '#8aa845', '#5a7f2b']), old = dyes(dye, ['#b0702c', '#8d4a28']);
  return made(dye, o => {
    const tips = [], limb = (from, dir, long, r, depth, seed) => {
      const pts = [], n = depth > 1 ? 3 : 5, turn = (chance(seed) - 0.5) * 0.9, up = 0.3 + 0.3 * chance(seed + 1); let p = from, d = dir;
      for (let i = 0; i <= n; i++) { pts.push([...p, r * (1 - 0.55 * i / n)]); d = [d[0] + turn * 0.16 * d[2], d[1] + up * 0.05, d[2] - turn * 0.16 * d[0]]; const l = Math.hypot(...d); d = d.map(v => v / l); p = p.map((v, k) => v + d[k] * long / n); }
      if (!far || depth < 2) rod(o, pts, bark[depth % 3], depth > 1 ? 3 : depth ? 5 : 9);
      if (depth === 2) { tips.push(p); return; }
      const kids = depth === 0 ? 4 : 3; for (let k = 0; k < kids; k++) { const a = Math.atan2(d[2], d[0]) + (k - (kids - 1) / 2) * 1.15 + (chance(seed + k * 7) - 0.5) * 0.5, lift = 0.32 + 0.4 * chance(seed + k * 3), q = k === kids - 1 && depth ? pts[n - 2] : pts[n]; limb([q[0], q[1], q[2]], [Math.cos(a) * (1 - lift), lift, Math.sin(a) * (1 - lift)], long * (depth ? 0.68 : 0.5), r * 0.5, depth + 1, seed * 3.1 + k * 5.7 + depth); if (depth) tips.push(pts[n - 1].slice(0, 3)); }
    };
    limb([0, -0.1, 0], [-0.3, 0.92, 0.12], 2.15, 0.088, 0, 3); limb([0.3, -0.1, 0.12], [0.24, 0.95, -0.05], 2.05, 0.08, 0, 11); limb([0.12, 0.1, 0.05], [0.05, 0.8, 0.55], 1.9, 0.05, 0, 23);
    const leaf_ = (x, y, z, a, fall, long, w, part) => { const c = Math.cos(a), s = Math.sin(a), at = (t, v, up) => [x + c * t * long * Math.cos(fall * t) - s * v * w, y - Math.sin(fall) * t * t * long + up, z + s * t * long * Math.cos(fall * t) + c * v * w], base = at(0, 0, 0), l = at(0.62, 1, 0.012), r = at(0.62, -1, 0.012), m = at(0.6, 0, -0.012), e = at(1, 0, 0); if (far) { quad(o, base, l, e, r, part); return; } triangle(o, base, l, m, part); triangle(o, base, m, r, part); triangle(o, l, e, m, part); triangle(o, m, e, r, part); };
    const per = far ? 9 : 26, size = far ? 1.6 : 1; tips.forEach((p, i) => { for (let k = 0; k < per; k++) { const n = i * 17 + k, a = k * 2.4 + chance(n) * 1.2, out = 0.05 + 0.2 * chance(n + 2); leaf_(p[0] + Math.cos(a) * out, p[1] - 0.24 * chance(n + 4) + 0.08, p[2] + Math.sin(a) * out, a, 0.25 + 1.0 * chance(n + 6), (0.17 + 0.1 * chance(n + 8)) * size, (0.045 + 0.022 * chance(n + 1)) * size, chance(n + 9) > 0.975 ? pick(old, n) : pick(green, n * 1.7)); } });
    // shoots from its foot
    if (!far) for (let k = 0; k < 9; k++) { const a = k * 0.72, r = 0.22 + 0.1 * chance(k), x = 0.14 + Math.cos(a) * r, z = 0.06 + Math.sin(a) * r, h = 0.3 + 0.55 * chance(k + 3); rod(o, [[x, 0, z, 0.008], [x + Math.cos(a) * 0.12, h, z + Math.sin(a) * 0.12, 0.004]], bark[1], 4); for (let j = 0; j < 7; j++) leaf_(x + Math.cos(a) * 0.12 * j / 7, h * (0.4 + j * 0.1), z + Math.sin(a) * 0.12 * j / 7, a + j * 2.4, 0.5, 0.26, 0.055, pick(green, k * 7 + j)); }
  }, Object.fromEntries([...green, ...old].map(g => [g, CLOTH])), (x, y) => 0.02 + 0.03 * clamp(y / 4, 0, 1));
}

/// A clump of cane palms: thin ringed stems that come up together, their fronds arching down to the stones.
function palmClump(far = false) {
  const dye = new Dye(), stem = dyes(dye, ['#8d9a52', '#7b8a4a', '#a39a5c']), sheath = dye.of('#6f8f3f'), green = dyes(dye, ['#4f8a36', '#5f9a3e', '#42772d', '#76a847', '#386627']), dry = dye.of('#a98a4e');
  return made(dye, o => {
    for (let s = 0; s < 8; s++) {
      const a = s * 2.4, r = 0.05 + 0.26 * chance(s), x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.45 + 1.1 * chance(s + 4), lean = 0.1 + 0.13 * chance(s + 5), tx = x + Math.cos(a) * lean * h, tz = z + Math.sin(a) * lean * h;
      rod(o, [[x, -0.04, z, 0.036], [x + (tx - x) * 0.3, h * 0.5, z + (tz - z) * 0.3, 0.029], [tx, h, tz, 0.027]], stem[s % 3], 6); rod(o, [[tx, h - 0.02, tz, 0.032], [tx + Math.cos(a) * 0.03, h + 0.32, tz + Math.sin(a) * 0.03, 0.016]], sheath, 6); if (!far) for (let k = 1; k < 7; k++) { const t = k / 7; turned(o, x + (tx - x) * t * t, z + (tz - z) * t * t, [[0.031 - 0.004 * t, h * t], [0.0355 - 0.004 * t, h * t + 0.006], [0.031 - 0.004 * t, h * t + 0.012]], stem[(s + 1) % 3], 6); }
      for (let f = 0; f < 5; f++) {
        const b = f * 1.32 + s * 0.9, long = 1.05 + 0.6 * chance(s * 7 + f), rise = 1.35 - 0.2 * f, out = 0.5 + 0.08 * f, at = t => [tx + Math.cos(b) * long * out * t * (1 + 0.25 * t), h + 0.28 + rise * 0.78 * t * long - (0.62 + 0.1 * f) * t * t * t * long, tz + Math.sin(b) * long * out * t * (1 + 0.25 * t)], n = far ? 8 : 27;
        rod(o, [0, 0.3, 0.6, 0.85, 1].map(t => [...at(t), 0.0075 * (1.15 - t)]), stem[0], 3);
        for (let k = 1; k <= n; k++) for (const side of [-1, 1]) { const t = 0.16 + 0.84 * k / n, p = at(t), q = at(Math.min(1.02, t + (far ? 0.06 : 0.034))), w = 0.31 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.72)) + 0.04, sx = -Math.sin(b) * side, sz = Math.cos(b) * side, on = 0.85 + 0.2 * chance(k + f); triangle(o, p, q, [p[0] + (sx * 0.72 + Math.cos(b) * 0.6) * w * on, p[1] + 0.1 * w - 0.42 * w * on * chance(k * 3 + s), p[2] + (sz * 0.72 + Math.sin(b) * 0.6) * w * on], s === 6 && f > 2 ? dry : pick(green, s * 31 + f * 5 + (k >> 3))); }
      }
    }
  }, Object.fromEntries([...green, dry].map(g => [g, CLOTH])), (x, y) => 0.05 * clamp(y / 2, 0, 1));
}

/// A stool of the counter: four legs that splay, two rings of bars, the seat worn hollow, all of it nearly red.
function barStool() {
  const dye = new Dye(), wood = dyes(dye, ['#5b2f1e', '#4d2719', '#683824']), y = 0.72;
  return made(dye, o => {
    turned(o, 0, 0, [[0.13, y - 0.045], [0.168, y - 0.035], [0.175, y - 0.012], [0.165, y], [0.12, y - 0.006], [0, y - 0.01]], wood[0], 22); turned(o, 0, 0, [[0, y - 0.045], [0.13, y - 0.045]], wood[1], 22);
    const leg = (k, h) => { const a = k * TAU / 4 + TAU / 8, r = 0.115 + 0.075 * (1 - h / y); return [Math.cos(a) * r, h, Math.sin(a) * r]; };
    for (let k = 0; k < 4; k++) { rod(o, [[...leg(k, 0), 0.017], [...leg(k, y - 0.04), 0.021]], wood[k % 2 ? 0 : 2], 8); for (const h of [0.2 + 0.05 * (k % 2), 0.45 + 0.04 * (k % 2)]) rod(o, [[...leg(k, h), 0.011], [...leg(k + 1, h), 0.011]], wood[1], 6); }
  });
}

/// A green tarpaulin tied from the eave out to two poles, heavy in its middle: against the sun of four o'clock.
function tarpaulin() {
  const dye = new Dye(), green = tones(dye, '#2f4438', 0.22, 6), pole = dyes(dye, ['#6a5745', '#5b4a3a']), rope = dye.of('#c9bfa8'), hem = dye.of('#24352c');
  return made(dye, o => {
    const at = (u, v) => [lerp(-1.9, 1.9, u) * (1 - 0.05 * Math.sin(Math.PI * v)), lerp(2.42, 2.3, v) - 0.3 * Math.sin(Math.PI * u) * (0.35 + 0.65 * Math.sin(Math.PI * (0.15 + 0.8 * v))) - 0.012 * Math.sin(u * 34 + v * 9), lerp(-1.1, 1.25, v) - 0.08 * Math.sin(Math.PI * u) * (v - 0.5)];
    sheet(o, at, 26, 12, (u, v) => (v > 0.93 || u < 0.03 || u > 0.97 ? hem : green[Math.floor(clamp(2.6 + 2 * Math.sin(u * 34 + v * 9) + 1.4 * Math.sin(Math.PI * u), 0, 5.99))]));
    for (const s of [-1, 1]) { const p = at(s > 0 ? 1 : 0, 1); rod(o, [[p[0] + s * 0.12, -0.1, p[2] + 0.1, 0.034], [p[0] + s * 0.08, 1.3, p[2] + 0.07, 0.03], [p[0] + s * 0.07, 2.52, p[2] + 0.06, 0.026]], pole[s > 0 ? 0 : 1], 7); cord(o, p, [p[0] + s * 0.07, 2.4, p[2] + 0.06], rope, 0.006); cord(o, [p[0] + s * 0.07, 2.46, p[2] + 0.06], [p[0] + s * 0.3, 1.95, p[2] + 0.2], rope, 0.005); }
  }, clothes([...green, hem]));
}

// ------------------------------------------------------------------------------------------- how they are drawn

/// What stands low and leaves a soft shade where it touches: [along its own z, radius].
export const PUTIN_RESTS = { bar_kiosk: [[-1.1, 1.9]], bar_counter: [[0, 0.5]], bar_wall: [[0, 0.7]], stone_guardian: [[0, 0.42]], pole_spring: [[0, 0.32]], table_faces: [[0, 0.62]], table_maze: [[0, 0.62]], table_terracotta: [[0, 0.66]], table_tiles: [[0, 0.62]], table_round: [[0, 0.68]], table_teak: [[0, 0.5]], chair_camp: [[0, 0.4]], chair_fold: [[0, 0.4]], chair_deck: [[-0.05, 0.44]], chair_teak: [[0, 0.36]], table_hull: [[-0.7, 1.2], [0.7, 1.2]], stump_painted: [[0, 0.3]], signpost_beach: [[0, 0.2]], ring_stones: [[0, 0.95]], tree_twin: [[0.05, 0.5]], stool_dark: [[0, 0.26]] };
/// Its lamps in the evening: [along its own x, up, reach, along its own z].
export const PUTIN_LIGHTS = { bar_kiosk: [[-0.2, 1.75, 3.6, -0.5]], bar_roof: LAMPS.map(([x, z]) => [x, 2.0, 5.5, z]) };
/// Seen from anywhere in the quarter.
export const PUTIN_BIG = ['bar_kiosk', 'bar_back', 'bar_roof', 'bar_wall', 'gate_shells', 'hammock_net', 'signpost_beach', 'shade_teak', 'shade_tarp', 'tree_twin', 'palm_clump'];
/// Under what one walks: [half its width, back, front, how high its lowest cloth hangs]; the camera stays below (models.js).
/// The floor one steps up on: [x from, to, z from, to, how far above the ground].
export const PUTIN_FLOORS = { bar_floor: [...FLOOR, 0.05] };
export const PUTIN_COVERS = { bar_roof: [ROOF.wide / 2, ROOF.back, ROOF.front, 2.08] };

/// What one walks into, where its leaves would say more: boxes as footprint() gives them (obstacles.js).
export const PUTIN_FEET = { palm_clump: [[0, 0, 0.36, 0.36, 2]], tree_twin: [[0.1, 0.06, 0.36, 0.2, 2.2]] };

/// What bears words of the scene's (signs.js): the boards' own, from the top down, a stroke between two.
export const PUTIN_WORDS = { signpost_beach: boards };

export const PUTIN_PROPS = {
  bar_kiosk: kiosk, bar_counter: counter, bar_back: back, bar_roof: roof, bar_eaves: () => eaves(), bar_eaves_far: () => eaves(true), bar_floor: floor, stone_guardian: guardian, bar_plate: () => wallSign(false), bar_plate_own: () => wallSign(true),
  bar_wall: wall, pole_spring: spring, table_faces: () => painted('faces'), table_maze: () => painted('maze'), table_terracotta: () => mosaic('terracotta'), table_tiles: () => mosaic('white'), table_round: round, table_teak: teakTable, shade_teak: shadeTeak,
  chair_camp: camp, chair_fold: fold, chair_deck: deck, chair_teak: teakChair, table_hull: boat, hammock_net: hammock, gate_shells: gate, signpost_beach: () => boards(), stump_painted: painted_stump, ring_stones: stones,
  tree_twin: () => twinTree(), tree_twin_far: () => twinTree(true), palm_clump: () => palmClump(), palm_clump_far: () => palmClump(true), stool_dark: barStool, shade_tarp: tarpaulin,
};
