// Island Story: what stands on a quiet beach and along its promenade: the rocks of a groyne, sea kayaks, the benches and lamps
// of the path, a fisher's traps and net, the stand of the bicycle hire, a kitchen under a palm roof, the sarongs of a stall,
// a mat with breakfast on it, a boat painter's tins, a fenced turtle nest, a small shrine. All modelled here, none surveyed;
// the boards carry plain words, no brand.
// A thing with a `_far` form beside it is drawn in that lighter form away from the eye (models.js).

import { model } from './activities.js';
import { lump, rod, turned } from './refine.js';
import { brick } from './shapes.js';
import { Dye, folded, roof, sheet, word } from './townware.js';

const TAU = Math.PI * 2;
const chance = n => { const v = Math.sin(n * 91.7 + 47.3) * 43758.5453; return v - Math.floor(v); };

/// How a part is coloured: its own paint, the copy's accent, lit by evening, or a cloth that moves in the wind.
export const OWN = 0, ACCENT = 5 / 8, LIT = 7 / 8, CLOTH = 1;
/// `model` with some of its colours told apart: `ways` maps a colour's number to one of the above (OWN when it is left out).
/// `loose(x, y, z)`, 0 to 1: how freely a cloth moves there.
export function made(dye, build, ways = {}, loose = null) {
  const parts = [], m = model(dye.list, o => { build(o); for (let i = 6; i < o.length; i += 7) parts.push(o[i]); });
  parts.forEach((part, i) => { m.color[i * 4 + 3] = ways[part] ?? OWN; });
  if (loose) { m.uv = new Float32Array(parts.length * 2); parts.forEach((part, i) => { if (ways[part] === CLOTH) m.uv[i * 2 + 1] = loose(m.position[i * 3], m.position[i * 3 + 1], m.position[i * 3 + 2]); }); }
  return m;
}

/// A rock lying on the ground: a block with worn corners, flat enough on top to step on, turned and tipped a little; `foot`:
/// the colour of its lowest part, where the sea keeps it wet.
function boulder(o, x, z, r, high, seed, part, foot, rows, sides) {
  const spin = seed * 2.4, tip = 0.28 * Math.sin(seed * 5.1), tilt = 0.24 * Math.sin(seed * 3.3), round = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  const point = (i, k) => {
    const v = Math.min(rows, Math.max(0, i)) / rows * Math.PI / 2, u = k / sides * TAU, w = Math.sin(v), out = 1 + w * (0.13 * Math.sin(u * 2 + seed) + 0.09 * Math.sin(u * 3 + seed * 2.3 + v * 3) + 0.05 * Math.sin(u * 5 - seed + v * 5));
    const a = round(w, 0.62) * round(Math.cos(u), 0.72) * r * out, b = round(w, 0.62) * round(Math.sin(u), 0.72) * r * out * 0.8, y = round(Math.cos(v), 0.55) * high * (1 + tip * a / r + tilt * b / r);
    return [x + a * Math.cos(spin) - b * Math.sin(spin), y, z + a * Math.sin(spin) + b * Math.cos(spin)];
  };
  const at = (i, k) => {
    const p = point(i, k), a = point(i + 0.4, k), b = point(i - 0.4, k), c = point(i, k + 0.4), d = point(i, k - 0.4), s = [0, 1, 2].map(j => a[j] - b[j]), t = [0, 1, 2].map(j => c[j] - d[j]);
    let n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]];
    const l = Math.hypot(...n);
    n = l < 1e-6 ? [0, 1, 0] : n.map(q => q / l * (n[0] * (p[0] - x) + n[1] * (p[1] + 0.2) + n[2] * (p[2] - z) < 0 ? -1 : 1));
    return [...p, ...n];
  };
  for (let i = 0; i < rows; i++) for (let k = 0; k < sides; k++) {
    const c = i === rows - 1 ? foot : part;
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) o.push(...at(i + a, k + b), c);
  }
}

/// Four metres of a groyne, along z: rocks piled on either side of the path that runs on top of it, `kerb` small ones wedged
/// along its edges.
function groyne(rows, sides, kerb = 0) {
  const dye = new Dye(), stone = ['#8d8a80', '#7a776e', '#9c9789', '#6b6961'].map(h => dye.of(h)), wet = dye.of('#5d5a4c');
  return made(dye, o => {
    for (const s of [-1, 1]) for (let k = 0; k < 11; k++) {
      const q = n => chance(k * 7.3 + n + (s > 0 ? 40 : 0)), inner = k < 5, along = inner ? -1.7 + k * 0.85 : -1.75 + (k - 5) * 0.7;
      const r = inner ? 0.52 + q(1) * 0.16 : 0.44 + q(1) * 0.26;
      boulder(o, s * ((inner ? 1.42 : 2.25) + q(2) * 0.34), along + (q(3) - 0.5) * 0.3, r, inner ? 0.42 + q(4) * 0.2 : 0.24 + q(4) * 0.22, k * 1.9 + s * 3, stone[Math.floor(q(5) * 4)], wet, rows, sides);
    }
    for (const s of [-1, 1]) for (let k = 0; k < kerb; k++) { const q = n => chance(k * 5.9 + n + (s > 0 ? 90 : 60)); boulder(o, s * (1.10 + q(1) * 0.08), -2 + (k + 0.5) * 4 / kerb, 0.27 + q(2) * 0.07, 0.26 + q(3) * 0.07, k * 2.3 + s, stone[Math.floor(q(4) * 4)], wet, 3, 7); }
  });
}

/// A kayak one sits on: 3.1 m, its bow to +z, two hollows for the feet and the seat; the paddle `laid` along it while nobody has it.
function kayak(laid) {
  const dye = new Dye(), hull = dye.of('#ffffff'), deck = dye.of('#e9e4d8'), dark = dye.of('#2b2f33'), n = 16, sides = 12;
  const half = t => 0.36 * Math.pow(Math.sin(Math.PI * (0.03 + 0.94 * t)), 0.72), rise = t => 0.17 * Math.pow(Math.abs(t - 0.48) * 2, 2.4);
  const well = t => (t > 0.30 && t < 0.47 ? 0.075 : t > 0.52 && t < 0.70 ? 0.06 : 0);
  return made(dye, o => {
    sheet(o, (u, v) => { const a = Math.PI * (1 + v), w = half(u); return [Math.cos(a) * w, 0.20 + rise(u) + Math.sin(a) * 0.19, (u - 0.5) * 3.1]; }, n, sides, () => hull);
    sheet(o, (u, v) => { const x = v * 2 - 1, w = half(u), flat = Math.max(0, 1 - (x / 0.72) ** 6); return [x * w, 0.20 + rise(u) + 0.085 * (1 - x * x) - well(u) * flat, (u - 0.5) * 3.1]; }, 22, 10, (u, v) => (well(u) && Math.abs(v * 2 - 1) < 0.62 ? dark : deck));
    rod(o, [[0, 0.40, 1.42, 0.012], [0, 0.44, 1.48, 0.012], [0, 0.40, 1.52, 0.012]], dark, 5);
    if (!laid) return;
    rod(o, [[0.26, 0.31, -1.0, 0.016], [0.24, 0.32, 0.95, 0.016]], dark, 6);
    for (const z of [-1.12, 1.05]) sheet(o, (u, v) => [0.25 + (v - 0.5) * 0.17 * Math.sin(Math.PI * (0.15 + 0.8 * u)), 0.325, z + (u - 0.5) * 0.4], 5, 2, () => dark);
  }, { 0: ACCENT });
}

/// A bench of the promenade: two cast feet and six planks, looking along +z.
function bench() {
  const dye = new Dye(), cast = dye.of('#b9b2a3'), plank = [dye.of('#8a6340'), dye.of('#7b5636'), dye.of('#94704a')];
  return made(dye, o => {
    for (const x of [-0.62, 0.62]) { brick(o, x - 0.05, x + 0.05, 0, 0.40, -0.20, 0.20, cast); brick(o, x - 0.045, x + 0.045, 0.40, 0.86, -0.25, -0.18, cast); }
    for (let k = 0; k < 4; k++) brick(o, -0.86, 0.86, 0.405, 0.44, -0.18 + k * 0.105, -0.09 + k * 0.105, plank[k % 3]);
    for (const y of [0.58, 0.74]) brick(o, -0.86, 0.86, y, y + 0.1, -0.185, -0.155, plank[y > 0.6 ? 1 : 2]);
  });
}

/// A lamp of the path: a slim post with a carved collar, and one round light.
function lamp() {
  const dye = new Dye(), post = dye.of('#3f4a45'), stone = dye.of('#a39a88'), light = dye.of('#fff0cf');
  return made(dye, o => {
    turned(o, 0, 0, [[0.17, 0], [0.17, 0.12], [0.12, 0.16], [0.10, 0.34], [0.12, 0.38], [0, 0.39]], stone, 10);
    turned(o, 0, 0, [[0.045, 0.38], [0.04, 1.4], [0.055, 1.43], [0.055, 1.48], [0.035, 1.52], [0.03, 2.72], [0.09, 2.78], [0.09, 2.81], [0, 2.82]], post, 8);
    turned(o, 0, 0, [[0.06, 2.81], [0.13, 2.86], [0.165, 2.97], [0.15, 3.08], [0.08, 3.16], [0, 3.18]], light, 12);
    turned(o, 0, 0, [[0.09, 3.155], [0.05, 3.2], [0.015, 3.27], [0, 3.28]], post, 8);
  }, { 2: LIT });
}

/// Two fish traps of split bamboo, one leaning on the other.
function traps() {
  const dye = new Dye(), cane = dye.of('#b8935a'), dark = dye.of('#8a6a3c');
  const trap = (o, x, z, tip) => {
    const put = (a, y, r) => { const px = Math.cos(a) * r, pz = Math.sin(a) * r, c = Math.cos(tip), s = Math.sin(tip); return [x + px * c + y * s, 0.02 + (tip ? 0.30 * Math.abs(s) : 0) + y * c - px * s, z + pz]; };
    const wide = y => 0.31 - 0.10 * Math.pow(y / 0.62, 2);
    for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; rod(o, [0, 0.2, 0.42, 0.62].map(y => [...put(a, y, wide(y)), 0.008]), k % 2 ? cane : dark, 3); }
    for (const y of [0.02, 0.2, 0.42, 0.61]) rod(o, Array.from({ length: 13 }, (_, k) => [...put(k / 12 * TAU, y, wide(y) + 0.008), 0.010]), dark, 3);
  };
  return made(dye, o => { trap(o, -0.25, 0, 0); trap(o, 0.42, 0.06, -1.05); });
}

/// A net thrown down in a heap, its floats and its rope.
function net() {
  const dye = new Dye(), green = dye.of('#3f6b62'), deep = dye.of('#2f524c'), float_ = dye.of('#d9c9a2'), rope = dye.of('#8f8a72');
  return made(dye, o => {
    const high = (x, z) => 0.26 * Math.exp(-(x * x * 1.6 + z * z * 3.2)) + 0.035 * Math.sin(x * 9 + z * 5) * Math.exp(-(x * x + z * z) * 1.4);
    sheet(o, (u, v) => { const a = u * TAU, r = v * (0.95 + 0.14 * Math.sin(a * 3 + 1)), x = Math.cos(a) * r, z = Math.sin(a) * r * 0.66; return [x, Math.max(0.012, high(x, z) + 0.02), z]; }, 26, 7, (u, v) => (Math.floor(u * 26) + Math.floor(v * 7)) % 3 ? green : deep);
    rod(o, Array.from({ length: 22 }, (_, k) => { const a = k / 21 * 5.2, r = 0.5 + 0.10 * Math.sin(a * 3), x = Math.cos(a) * r, z = Math.sin(a) * r * 0.62; return [x, high(x, z) + 0.05, z, 0.011]; }), rope, 4);
    for (let k = 0; k < 9; k++) { const a = 0.2 + k * 0.58, r = 0.5 + 0.10 * Math.sin(a * 3), x = Math.cos(a) * r, z = Math.sin(a) * r * 0.62; rod(o, [[x - 0.045, high(x, z) + 0.07, z, 0.028], [x + 0.045, high(x, z) + 0.07, z + 0.01, 0.028]], float_, 6); }
  });
}

/// The board of the bicycle hire, and the bar the bicycles lean against, looking along +z.
function hire() {
  const dye = new Dye(), wood = dye.of('#7a5636'), blue = dye.of('#1f5f7a'), cream = dye.of('#f3ead4');
  return made(dye, o => {
    for (const x of [-2.3, 0, 2.3]) rod(o, [[x, 0, 0, 0.05], [x, 0.78, 0, 0.045]], wood, 8);
    rod(o, [[-2.45, 0.76, 0, 0.04], [2.45, 0.78, 0, 0.04]], wood, 8);
    for (const x of [2.75, 4.05]) rod(o, [[x, 0, 0.02, 0.045], [x, 1.86, 0.02, 0.04]], wood, 8);
    brick(o, 2.62, 4.18, 1.02, 1.78, 0.05, 0.09, blue);
    word(o, 'SEWA', 3.4, 1.46, 0.093, 0.2, cream); word(o, 'SEPEDA', 3.4, 1.14, 0.093, 0.2, cream);
  });
}

/// The kitchen of a warung by the sea, open to +z: 3.6 m wide, 2.4 m deep, a palm roof on four posts, a tiled counter with what
/// was cooked this morning behind glass, the stove, the kettle, bananas hanging, green coconuts in a heap.
function kitchen() {
  const dye = new Dye(), post = dye.of('#8a6a42'), plank = [dye.of('#a57c4c'), dye.of('#946d40'), dye.of('#b18857')], tile = [dye.of('#e9e2cf'), dye.of('#3f8f86')], steel = dye.of('#a9b0b2'), dark = dye.of('#33302c'), glass = dye.of('#cfe0de'), leaf = dye.of('#5f8f45'), nut = [dye.of('#6f9a4a'), dye.of('#8aa651')], ripe = dye.of('#e8c04a'), cream = dye.of('#f3ead4'), green = dye.of('#24563f'), flame = dye.of('#ffd9a0');
  const food = ['#c65a34', '#e9dcb8', '#7fa04e', '#8a4a2c', '#e0a83e', '#d8cdb2'].map(h => dye.of(h));
  return made(dye, o => {
    for (const x of [-1.7, 1.7]) for (const z of [-1.1, 1.05]) rod(o, [[x, 0, z, 0.06], [x, 2.3, z, 0.05]], post, 8);
    roof(o, dye, 4.5, 1.85, -1.6, 2.95, 2.3);
    for (let k = 0; k < 16; k++) brick(o, -1.7 + k * 0.2125, -1.7 + k * 0.2125 + 0.2, 0.02, 1.25, -1.13, -1.10, plank[k % 3]);                 // the wall behind, to the waist
    // the counter: tiles in front, a wooden top, the glass case on it
    for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) brick(o, -1.55 + i * 0.26, -1.55 + i * 0.26 + 0.25, 0.04 + j * 0.21, 0.04 + j * 0.21 + 0.2, 0.86, 0.90, tile[(i + j) % 5 === 0 ? 1 : 0]);
    for (const x of [-1.55, 1.52]) brick(o, x, x + 0.05, 0, 0.88, 0.32, 0.86, plank[1]);
    brick(o, -1.62, 1.64, 0.88, 0.93, 0.26, 0.94, plank[2]);
    brick(o, -1.45, -0.05, 0.93, 0.95, 0.36, 0.84, steel); brick(o, -1.45, -0.05, 1.36, 1.38, 0.36, 0.84, plank[1]);
    for (const x of [-1.44, -0.07]) for (const z of [0.37, 0.82]) brick(o, x, x + 0.02, 0.95, 1.36, z, z + 0.015, plank[0]);
    for (let k = 0; k < 6; k++) { const x = -1.30 + (k % 3) * 0.46, z = 0.48 + Math.floor(k / 3) * 0.22; turned(o, x, z, [[0, 0.955], [0.09, 0.957], [0.10, 1.0], [0.092, 1.0], [0, 0.975]], cream, 12); lump(o, x, 0.985, z, 0.082, 0.035, 0.082, food[k], 4, 9); for (let n = 0; n < 5; n++) lump(o, x + Math.cos(n * 1.26) * 0.045, 1.012, z + Math.sin(n * 1.26) * 0.045, 0.022, 0.014, 0.018, food[(k + 3) % 6], 3, 5); }
    for (const y of [0.95, 1.345]) brick(o, -1.44, -0.05, y, y + 0.012, 0.828, 0.842, glass); brick(o, -0.752, -0.738, 0.95, 1.36, 0.828, 0.842, glass);      // the edges of the panes
    // glasses upside down, a jar of straws, the thermos of coffee
    for (let k = 0; k < 8; k++) turned(o, 0.22 + (k % 4) * 0.085, 0.50 + Math.floor(k / 4) * 0.09, [[0.036, 0.932], [0.028, 1.04], [0, 1.042]], glass, 9);
    turned(o, 0.72, 0.56, [[0.07, 0.93], [0.075, 1.18], [0.05, 1.23], [0.045, 1.29], [0, 1.30]], dye.of('#b8433a'), 12); rod(o, [[0.79, 1.20, 0.56, 0.012], [0.85, 1.12, 0.56, 0.012], [0.79, 0.98, 0.56, 0.012]], dark, 6);
    // the stove at the back, its two flames, a wok and the kettle
    brick(o, 0.35, 1.5, 0, 0.72, -0.95, -0.42, steel); brick(o, 0.33, 1.52, 0.72, 0.76, -0.97, -0.40, dark);
    turned(o, 0.65, -0.68, [[0.10, 0.80], [0.20, 0.86], [0.235, 0.93], [0.225, 0.93], [0.17, 0.87], [0, 0.83]], dark, 14); lump(o, 0.65, 0.88, -0.68, 0.15, 0.03, 0.15, food[4], 4, 10);
    turned(o, 1.18, -0.68, [[0.11, 0.80], [0.125, 0.86], [0.11, 0.96], [0.05, 1.01], [0.02, 1.03], [0, 1.04]], steel, 14); rod(o, [[1.29, 0.88, -0.68, 0.02], [1.38, 0.96, -0.68, 0.012]], steel, 6); rod(o, [[1.09, 0.98, -0.68, 0.009], [1.18, 1.13, -0.68, 0.009], [1.27, 0.98, -0.68, 0.009]], dark, 5);
    for (const x of [0.65, 1.18]) turned(o, x, -0.68, [[0.07, 0.765], [0.05, 0.80], [0, 0.80]], dye.of('#5aa0d8'), 8);
    // shelves behind: bottles of water, tins; a lamp under the roof
    brick(o, -1.55, 0.2, 1.30, 1.33, -1.09, -0.84, plank[0]);
    for (let k = 0; k < 9; k++) { const x = -1.45 + k * 0.17; turned(o, x, -0.96, k % 3 === 2 ? [[0.055, 1.33], [0.055, 1.46], [0, 1.46]] : [[0.034, 1.33], [0.036, 1.50], [0.014, 1.55], [0.014, 1.58], [0, 1.58]], k % 3 === 2 ? food[k % 6] : glass, 9); }
    rod(o, [[0.1, 2.75, 0.3, 0.004], [0.1, 2.2, 0.3, 0.004]], dark, 4); lump(o, 0.1, 2.12, 0.3, 0.07, 0.085, 0.07, flame, 6, 10);
    // two hands of bananas, and the coconuts
    for (const x of [-1.25, -0.85]) { rod(o, [[x, 2.35, 0.95, 0.006], [x, 1.98, 0.95, 0.006]], dark, 4); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, c = Math.cos(a), s = Math.sin(a); rod(o, [[x, 1.98, 0.95, 0.012], [x + c * 0.07, 1.92, 0.95 + s * 0.07, 0.022], [x + c * 0.10, 1.82, 0.95 + s * 0.10, 0.021], [x + c * 0.085, 1.75, 0.95 + s * 0.085, 0.008]], k % 4 ? ripe : leaf, 6); } }
    for (let k = 0; k < 13; k++) { const row = k < 7 ? 0 : k < 11 ? 1 : 2, i = row ? (row > 1 ? k - 11 : k - 7) : k, x = 1.98 + (i % 2) * 0.22 + (row % 2) * 0.1, z = 0.95 - Math.floor(i / 2) * 0.23 - row * 0.1; lump(o, x, 0.12 + row * 0.18, z, 0.115, 0.13, 0.115, nut[k % 2], 6, 10); lump(o, x, 0.245 + row * 0.18, z, 0.03, 0.014, 0.03, leaf, 3, 6); }
    // the board over the counter
    brick(o, -0.95, 0.95, 1.86, 2.18, 1.10, 1.14, green); word(o, 'WARUNG', 0, 1.93, 1.143, 0.18, cream);
    for (const x of [-0.8, 0.8]) rod(o, [[x, 2.18, 1.12, 0.006], [x, 2.42, 1.10, 0.006]], dark, 4);
  }, { [flame]: LIT });
}

/// Sarongs for sale, hung on a line between two posts, and a low table of folded ones: 4.6 m wide, looking along +z.
function sarongs() {
  const dye = new Dye(), cane = dye.of('#b8935a'), knot = dye.of('#8a6a3c'), rope = dye.of('#cbbd97'), wood = dye.of('#7a5636'), cream = dye.of('#f3ead4');
  const cloths = [['#1f4a66', '#d9b45c', '#f0e2c0'], ['#a8443a', '#f0c25a', '#5b2a4e'], ['#2f7a6a', '#f0e2c0', '#c98a3a'], ['#d9892f', '#7a2f3a', '#f3ead4'], ['#5b2a4e', '#d98aa8', '#f0c25a'], ['#2e6db0', '#f3ead4', '#8fc0d8']].map(c => c.map(h => dye.of(h)));
  const top = 2.02, left = i => -1.98 + i * 0.67, line = x => top - 0.10 * (1 - (x / 2.2) ** 2);
  const m = made(dye, o => {
    for (const x of [-2.2, 2.2]) { rod(o, [[x, 0, 0, 0.045], [x, 2.2, 0, 0.038]], cane, 9); for (const y of [0.42, 0.86, 1.3, 1.74]) rod(o, [[x, y - 0.012, 0, 0.05], [x, y + 0.012, 0, 0.05]], knot, 9); }
    rod(o, Array.from({ length: 13 }, (_, k) => { const x = -2.2 + k / 12 * 4.4; return [x, line(x) + 0.012, 0, 0.007]; }), rope, 5);
    cloths.forEach(([ground, motif, light], i) => {
      const x0 = left(i), long = 1.42 + 0.1 * chance(i + 3), w = 0.61;
      sheet(o, (u, v) => { const x = x0 + u * w; return [x + 0.02 * Math.sin(v * 5 + i), line(x) - v * long, 0.012 + 0.035 * Math.sin(u * 13 + i * 2) * (0.25 + v * 0.75)]; }, 16, 36, (u, v) => {
        const a = Math.floor(u * 16), b = Math.floor(v * 36), n = i % 2 ? 8 : 6, p = (a + b) % n, q = (a - b + 96) % n;
        if (b < 4 || b > 31) return [motif, light, motif, ground][b < 4 ? b : 35 - b];                                // a border at either end
        return !p && !q ? light : !p || !q ? motif : p === n / 2 && q === n / 2 ? light : ground;
      });
    });
    brick(o, -1.5, 1.5, 0.40, 0.44, 0.42, 0.98, wood); for (const x of [-1.42, 1.42]) for (const z of [0.47, 0.93]) brick(o, x - 0.025, x + 0.025, 0, 0.40, z - 0.025, z + 0.025, wood);
    for (let k = 0; k < 7; k++) for (let n = 0; n < 4 - (k % 3); n++) folded(o, -1.26 + k * 0.42, 0.44 + n * 0.036, 0.70, 0.36, 0.44, cloths[(k + n) % 6][n % 2]);
    brick(o, -0.52, 0.52, 0.10, 0.36, 0.985, 1.005, cream); word(o, 'KAIN', 0, 0.15, 1.008, 0.16, cloths[0][0]);
  });
  // the cloths on the line are free towards their foot; the folded ones share their colours and lie still
  m.uv = new Float32Array(m.position.length / 3 * 2);
  for (let i = 0; i < m.position.length / 3; i++) { const y = m.position[i * 3 + 1], z = m.position[i * 3 + 2], x = m.position[i * 3]; if (z < 0.2 && Math.abs(x) < 2.12 && y < line(x) - 0.02 && y > 0.4) { m.color[i * 4 + 3] = CLOTH; m.uv[i * 2 + 1] = 0.55 * Math.min(1, (line(x) - y) / 1.4) ** 1.4; } }
  return m;
}

/// A woven mat for the family, and breakfast on it: a flask, glasses, a basket, what the leaves were folded round.
function mat() {
  const dye = new Dye(), straw = [dye.of('#d2b476'), dye.of('#c2a263'), dye.of('#a8443a')], cane = [dye.of('#b8935a'), dye.of('#94703f')], flask = dye.of('#2f7a8a'), lid = dye.of('#e9e2cf'), glass = dye.of('#c98a4a'), leaf = [dye.of('#5f8f45'), dye.of('#79a552')], rice = dye.of('#f2ecda'), cloth = dye.of('#e08a6b');
  return made(dye, o => {
    sheet(o, (u, v) => [(u - 0.5) * 2.2, 0.014 + 0.005 * Math.sin(u * 17 + v * 9), (v - 0.5) * 1.6], 22, 16, (u, v) => (v < 0.09 || v > 0.91 ? straw[2] : straw[(Math.floor(u * 22) + Math.floor(v * 16)) % 2]));
    turned(o, 0.28, -0.30, [[0.055, 0.02], [0.06, 0.03], [0.06, 0.25], [0.045, 0.28], [0, 0.28]], flask, 12); turned(o, 0.28, -0.30, [[0.042, 0.28], [0.042, 0.33], [0, 0.335]], lid, 12);
    for (const [x, z] of [[0.08, -0.12], [0.36, -0.06], [-0.18, 0.20]]) turned(o, x, z, [[0.026, 0.02], [0.033, 0.10], [0.029, 0.10], [0.024, 0.075], [0, 0.075]], glass, 10);
    const side = (u, v) => { const a = u * TAU, r = 0.17 + 0.05 * v; return [-0.30 + Math.cos(a) * r, 0.02 + v * 0.16, -0.26 + Math.sin(a) * r]; };
    sheet(o, side, 22, 5, (u, v) => cane[(Math.floor(u * 22) + Math.floor(v * 5)) % 2]); lump(o, -0.30, 0.14, -0.26, 0.19, 0.035, 0.19, cloth, 4, 12);
    for (const [x, z, a] of [[-0.02, 0.16, 0.3], [0.22, 0.22, 1.2], [0.0, -0.34, 2.2]]) { sheet(o, (u, v) => { const p = (u - 0.5) * 0.26, q = (v - 0.5) * 0.17; return [x + p * Math.cos(a) - q * Math.sin(a), 0.022 + 0.03 * (Math.abs(v - 0.5) * 2) ** 2, z + p * Math.sin(a) + q * Math.cos(a)]; }, 6, 4, u => leaf[Math.floor(u * 6) % 2]); lump(o, x, 0.045, z, 0.055, 0.022, 0.04, rice, 4, 9); }
  });
}

/// The tins of a boat painter on a plank, two brushes, a rag.
function tins() {
  const dye = new Dye(), tin = dye.of('#b9bdbb'), rim = dye.of('#8c908e'), wood = dye.of('#8a6340'), hair = dye.of('#3a2c20'), rag = dye.of('#d8cdb2'), paint = ['#2e8fb0', '#d9a63a', '#c9402f', '#f3ead4'].map(h => dye.of(h));
  return made(dye, o => {
    brick(o, -0.72, 0.72, 0.05, 0.08, -0.15, 0.15, wood); for (const x of [-0.6, 0.6]) brick(o, x - 0.05, x + 0.05, 0, 0.05, -0.15, 0.15, wood);
    paint.forEach((p, k) => { const x = -0.51 + k * 0.33, r = k === 3 ? 0.10 : 0.085, h = k === 3 ? 0.22 : 0.17; turned(o, x, 0, [[r, 0.08], [r, 0.08 + h], [r * 0.93, 0.08 + h], [r * 0.93, 0.05 + h]], tin, 14); turned(o, x, 0, [[r * 0.93, 0.05 + h], [0, 0.05 + h]], p, 14); for (const y of [0.09, 0.07 + h]) turned(o, x, 0, [[r + 0.004, y], [r + 0.004, y + 0.012]], rim, 14); for (let n = 0; n < 3; n++) lump(o, x + Math.cos(n * 2.1 + k) * r, 0.05 + h - n * 0.035, Math.sin(n * 2.1 + k) * r, 0.012, 0.03, 0.012, p, 3, 6); });
    rod(o, [[-0.48, 0.30, 0.02, 0.009], [-0.40, 0.42, 0.05, 0.008]], wood, 6); rod(o, [[0.50, 0.32, -0.02, 0.009], [0.60, 0.45, -0.06, 0.008]], wood, 6); rod(o, [[-0.56, 0.18, 0, 0.018], [-0.50, 0.27, 0.01, 0.014]], hair, 6);
    sheet(o, (u, v) => { const x = -0.05 + (u - 0.5) * 0.4, z = 0.34 + (v - 0.5) * 0.3; return [x, 0.018 + 0.02 * Math.abs(Math.sin(u * 7 + v * 4)), z]; }, 8, 6, (u, v) => (Math.floor(u * 8) + Math.floor(v * 6) * 3) % 7 === 0 ? paint[0] : rag);
  });
}

/// A turtle's nest, fenced for the eggs to be left alone: canes, a net, and the board that says so.
function nest() {
  const dye = new Dye(), cane = dye.of('#b8935a'), mesh = dye.of('#4a7a58'), board = dye.of('#2f6a8a'), cream = dye.of('#f3ead4'), sand = dye.of('#b9a27c'), n = 10, r = 0.72;
  return made(dye, o => {
    for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; rod(o, [[x, 0, z, 0.016], [x * 1.02, 0.78 + 0.05 * chance(k), z * 1.02, 0.012]], cane, 6); }
    for (const y of [0.12, 0.44, 0.74]) rod(o, Array.from({ length: n * 2 + 1 }, (_, k) => { const a = k / n / 2 * TAU; return [Math.cos(a) * (r + 0.012), y, Math.sin(a) * (r + 0.012), 0.006]; }), cane, 4);
    for (let k = 0; k < 40; k++) for (const s of [-1, 1]) { const a = k / 40 * TAU, b = a + s * 0.5; rod(o, [0, 0.5, 1].map(t => { const c = a + (b - a) * t; return [Math.cos(c) * (r + 0.004), 0.10 + 0.62 * t, Math.sin(c) * (r + 0.004), 0.0028]; }), mesh, 3); }
    lump(o, 0, 0, 0, 0.46, 0.09, 0.42, sand, 4, 14);
    rod(o, [[0.98, 0, 0.55, 0.024], [0.98, 1.15, 0.55, 0.02]], cane, 7); brick(o, 0.52, 1.44, 0.82, 1.12, 0.565, 0.59, board); word(o, 'PENYU', 0.98, 0.90, 0.593, 0.14, cream);
  });
}

/// A small shrine by the water: courses of brick and grey stone, a seat left empty at the top, its yellow and white cloth.
function shrine() {
  const dye = new Dye(), stone = [dye.of('#a39b89'), dye.of('#938b7a'), dye.of('#b0a896')], clay = [dye.of('#a35e42'), dye.of('#8f5038')], moss = dye.of('#7a7f60'), gold = dye.of('#e8b83c'), white = dye.of('#f4f0e4');
  const plate = (o, w, a, b, part, d = w) => brick(o, -w / 2, w / 2, a, b, -d / 2, d / 2, part);
  const horns = (o, w, y, s, part) => { for (const x of [-1, 1]) for (const z of [-1, 1]) rod(o, [[-0.35, 0, 0.36], [-0.05, 0.35, 0.34], [0.14, 0.8, 0.22], [0.16, 1.2, 0.11], [0.06, 1.5, 0.02]].map(([out, up, r]) => [x * (w / 2 + out * s), y + up * s, z * (w / 2 + out * s), r * s]), part, 7); };
  return made(dye, o => {
    plate(o, 1.30, 0, 0.10, moss); plate(o, 1.20, 0.10, 0.20, stone[1]); plate(o, 1.06, 0.20, 0.26, stone[0]);
    for (let j = 0; j < 4; j++) plate(o, 0.90 + (j % 2) * 0.012, 0.26 + j * 0.065, 0.26 + j * 0.065 + 0.058, clay[j % 2]);
    plate(o, 0.98, 0.52, 0.57, stone[2]); plate(o, 1.08, 0.57, 0.63, stone[0]); horns(o, 1.02, 0.63, 0.13, stone[2]); plate(o, 0.88, 0.63, 0.69, stone[1]);
    for (let j = 0; j < 7; j++) plate(o, 0.60 + (j % 2) * 0.012, 0.69 + j * 0.065, 0.69 + j * 0.065 + 0.058, clay[(j + 1) % 2]);
    for (const x of [-0.31, 0.31]) for (const z of [-0.31, 0.31]) brick(o, x - 0.045, x + 0.045, 0.69, 1.15, z - 0.045, z + 0.045, stone[0]);
    plate(o, 0.74, 1.15, 1.20, stone[2]); plate(o, 0.86, 1.20, 1.27, stone[0]); horns(o, 0.80, 1.27, 0.11, stone[2]); plate(o, 0.72, 1.27, 1.33, stone[1]);
    // the seat: a back that rises to a point, two arms
    for (let k = 0; k < 14; k++) { const t = k / 13, w = 0.62 * Math.cos(t * 1.45) ** 0.75 * (k % 3 === 2 ? 1.06 : 1); brick(o, -w / 2, w / 2, 1.33 + k * 0.053, 1.33 + (k + 1) * 0.053, -0.31, -0.19 - 0.02 * t, stone[k % 3 === 2 ? 2 : 0]); }
    for (const x of [-0.26, 0.26]) { brick(o, x - 0.05, x + 0.05, 1.33, 1.50, -0.19, 0.22, stone[2]); lump(o, x, 1.53, 0.18, 0.055, 0.06, 0.06, stone[2], 4, 7); }
    lump(o, 0, 1.62, -0.19, 0.12, 0.12, 0.022, stone[1], 5, 12); lump(o, 0, 1.62, -0.175, 0.06, 0.06, 0.02, stone[2], 5, 10);
    // the cloth, white over yellow, tied round the waist
    const wrap = (low, high, out, part) => { for (let k = 0; k < 4; k++) sheet(o, (u, v) => { const w = 0.36 + out + 0.008 * Math.sin(u * 22 + k), a = (u - 0.5) * 2 * w, [x, z] = [[a, w], [w, -a], [-a, -w], [-w, a]][k]; return [x, high - v * (high - low), z]; }, 6, 1, () => part); };
    wrap(0.74, 1.12, 0.03, gold); wrap(0.90, 1.13, 0.045, white);
    rod(o, Array.from({ length: 5 }, (_, k) => { const [x, z] = [[-0.42, 0.42], [0.42, 0.42], [0.42, -0.42], [-0.42, -0.42], [-0.42, 0.42]][k]; return [x, 1.06, z, 0.018]; }), gold, 5);
  });
}

/// A stack the sea has cut off from the cliff: limestone, eaten away at the tide line, flat and a little green on top, where its
/// origin is. So far out it is flat, so far out it is rock, so high it stands over the water (brink.js has one stand on it). The
/// rope of those who climb it hangs along +x, from a stake with a cloth round it.
export const STACK = [2.6, 4.7, 5.4];
const SIDE = [[-6.6, 3.3], [-5.9, 2.95], [-5.3, 2.45], [-4.7, 2.42], [-4.1, 2.85], [-3.5, 3.4], [-2.7, 3.62], [-1.9, 3.5], [-1.5, 3.62], [-0.9, 3.42], [-0.45, 3.3], [-0.14, 3.02], [0, 2.66], [0.03, 1.5], [0.035, 0.03]];
function stack(round, rows, fine) {
  const dye = new Dye(), [pale, warm, grey, dark, wet, weed, moss, grass, straw, soil] = ['#cdc2a8', '#b99f74', '#a39a88', '#6c6658', '#5b5546', '#44502f', '#7d8450', '#7f8a46', '#a9a35f', '#a08a62'].map(h => dye.of(h)), line = dye.of('#d8c38a'), wood = dye.of('#6e5334'), cloth = dye.of('#e8b83c');
  const n = SIDE.length - 1, soft = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const side = v => { const t = v * n, i = Math.min(n - 1, Math.floor(t)), k = t - i, e = k * k * (3 - 2 * k), [a, b] = [SIDE[i], SIDE[i + 1]]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * e]; };
  const at = (u, v) => {
    const a = -u * TAU, [y, r] = side(v), wall = soft(-y, 0, 0.55), turn = y * 0.5;      // the top stays level, and as wide as one may walk
    const out = r * (1 + wall * (0.085 * Math.sin(a * 2 + 1 + turn) + 0.055 * Math.sin(a * 3 - 2 - turn * 1.7) + 0.035 * Math.sin(a * 5 + 1 + y * 1.9) + 0.022 * Math.sin(a * 9 - y * 2.7) + 0.011 * Math.sin(a * 19 + y * 6))) + wall * (0.07 * Math.sin(y * 5.3 + Math.sin(a * 2) * 1.4) + 0.03 * Math.sin(y * 13 + a * 3));
    return [Math.cos(a) * out, y + (1 - wall) * 0.025 * (Math.sin(a * 3 + r * 2) + Math.sin(a * 5 - r)) * r / 2.6, Math.sin(a) * out];
  };
  // no seams in a rock: its colours run into each other, over the whole of it
  const tint = (x, y, z) => {
    const a = Math.atan2(z, x), r = Math.hypot(x, z), c = [...dye.list[pale]], to = (part, k) => dye.list[part].forEach((v, i) => { c[i] += (v - c[i]) * Math.min(1, Math.max(0, k)); });
    const cloud = (p, q) => 0.5 + 0.25 * Math.sin(p * 2.1 + Math.sin(q * 1.7) * 1.3) + 0.25 * Math.sin(q * 2.6 - Math.sin(p * 1.3 + 2) * 1.6), on = soft(y, -0.16, -0.02);
    to(warm, 0.75 * soft(cloud(a * 1.6 + 4, y * 1.5), 0.45, 0.95)); to(grey, 0.7 * soft(cloud(a * 2.3, y * 0.7 + 9), 0.5, 0.95));
    to(dark, 0.55 * soft(Math.sin(a * 13 + Math.sin(y * 0.9) * 0.9) + 0.6 * Math.sin(a * 29 + 1), 0.75, 1.5) * soft(y, -4.4, -0.6));                                // what the rain has run down
    to(dark, 0.3 * soft(Math.sin(y * 5.3 + Math.sin(a * 2) * 1.4), 0.1, -0.9)); to(moss, 0.8 * soft(y, -1.1 - 0.9 * cloud(a * 3, 2), -0.1) * (1 - on)); to(wet, soft(y, -4.1 + 0.35 * Math.sin(a * 3 + 1), -4.9)); to(weed, 0.9 * soft(y, -4.95 + 0.15 * Math.sin(a * 5), -5.35));
    if (on > 0) { const k = cloud(x * 1.3, z * 1.3), g = cloud(x * 2.4 + 5, z * 2.1); to(soil, on); to(grass, on * soft(k, 0.22, 0.55) * (1 - 0.6 * soft(r, 2, 2.7))); to(straw, on * 0.8 * soft(g, 0.5, 0.95)); }
    return c;
  };
  let rock = 0;
  const m = made(dye, o => {
    sheet(o, at, round, rows, () => pale); rock = o.length / 7;
    const x = 2.35; rod(o, [[x, -0.05, 0, 0.05], [x + 0.03, 0.78, 0, 0.042]], wood, fine ? 7 : 4);
    const out = y => { let r = 0; for (let k = 0; k <= 40; k++) { const p = at(1, k / 40); if (Math.abs(p[1] - y) < 0.35) r = Math.max(r, p[0]); } return r + 0.06; }, hang = [-0.4, -1.1, -1.9, -2.7, -3.5, -4.3, -5.1, -5.7], far = Math.max(...hang.map(out));      // over the rim, along the rock, then straight down
    const rope = hang.map((y, k) => [y > -2.2 ? out(y) : far, y, 0.05 * Math.sin(k * 1.7), 0.022]); rod(o, [[x + 0.05, 0.3, 0, 0.022], [2.75, 0.1, 0, 0.022], ...rope], line, fine ? 6 : 3);
    if (!fine) return;
    for (const [p, y, q] of rope.slice(1)) lump(o, p, y + 0.2, q, 0.045, 0.05, 0.045, line, 4, 7);
    turned(o, x + 0.02, 0, [[0.06, 0.48], [0.085, 0.5], [0.085, 0.6], [0.06, 0.62]], cloth, 9);
    for (let k = 0; k < 24; k++) { const a = k * 2.4 + 0.9, r = 0.4 + 2.05 * Math.sqrt(chance(k + 3)), h = 0.08 + 0.13 * chance(k * 5); if (Math.cos(a) * r > 1.6 && Math.abs(Math.sin(a) * r) < 0.6) continue; for (let j = 0; j < 8; j++) { const b = j * 0.8 + k, [p, q] = [Math.cos(a) * r, Math.sin(a) * r]; rod(o, [[p + Math.cos(b) * 0.03, 0.01, q + Math.sin(b) * 0.03, 0.011], [p + Math.cos(b) * 0.07, h, q + Math.sin(b) * 0.07, 0.008], [p + Math.cos(b) * 0.15, h * 1.5, q + Math.sin(b) * 0.15, 0.002]], [grass, straw, moss][(k + j) % 3], 3); } }
  });
  for (let i = 0; i < rock; i++) m.color.set(tint(m.position[i * 3], m.position[i * 3 + 1], m.position[i * 3 + 2]), i * 4);
  return m;
}

/// The bucket of those who clean the beach: two bottles, a hank of rope, a scrap of net.
function pail() {
  const dye = new Dye(), blue = dye.of('#2e6db0'), rim = dye.of('#24568c'), wire = dye.of('#a9b0b2'), glass = [dye.of('#9fc7b0'), dye.of('#c9dde2')], cap = dye.of('#c9402f'), rope = dye.of('#d9a63a'), mesh = dye.of('#4a7a58');
  return made(dye, o => {
    turned(o, 0, 0, [[0, 0.012], [0.115, 0.012], [0.12, 0.0], [0.165, 0.30], [0.155, 0.30], [0.125, 0.16], [0, 0.16]], blue, 16); turned(o, 0, 0, [[0.165, 0.275], [0.177, 0.285], [0.177, 0.305], [0.155, 0.305]], rim, 16);
    rod(o, Array.from({ length: 9 }, (_, k) => { const a = k / 8 * Math.PI; return [Math.cos(a) * 0.172, 0.29 + Math.sin(a) * 0.15, 0.05 * Math.sin(a), 0.005]; }), wire, 5);
    for (const [x, z, lean, k] of [[-0.05, 0.02, -0.3, 0], [0.06, -0.03, 0.35, 1]]) { const on = (t, r) => [x + lean * t * 0.36, 0.14 + t * 0.36, z + 0.05 * t, r]; rod(o, [on(0, 0.034), on(0.62, 0.035), on(0.82, 0.014), on(0.92, 0.014)], glass[k], 9); rod(o, [on(0.92, 0.017), on(1, 0.017)], cap, 9); }
    rod(o, Array.from({ length: 23 }, (_, k) => { const a = k / 22 * TAU * 2.4; return [0.015 + Math.cos(a) * (0.05 + k * 0.0012), 0.25 + k * 0.0022, 0.07 + Math.sin(a) * 0.045, 0.011]; }), rope, 5);
    sheet(o, (u, v) => { const a = u * 1.7 + 2.3, r = 0.10 + v * 0.085; return [Math.cos(a) * r, 0.30 - v * v * 0.16 + 0.012 * Math.sin(u * 19), Math.sin(a) * r]; }, 9, 4, (u, v) => (Math.floor(u * 9) + Math.floor(v * 4)) % 2 ? mesh : glass[0]);
  });
}

export const SEA_PROPS = { bucket: pail, groyne: () => groyne(5, 10, 8), groyne_far: () => groyne(3, 6), kayak: () => kayak(true), kayak_bare: () => kayak(false), bench_sea: bench, lamp_path: lamp, traps, net, bike_hire: hire, warung_pantai: kitchen, sarong_line: sarongs, tikar: mat, paint_tins: tins, turtle_nest: nest, pelinggih: shrine, karang: () => stack(76, 50, true), karang_far: () => stack(24, 25, false) };
