// Island Story: what the shops of the town are made of and what they put on the table: the clothes kiosk, the corner
// shop, the board of the scooter seller, a parcel, and the dishes of the warung. All modelled here, none surveyed; the
// signs carry plain words, no brand. The dishes are one list of what lies on the plate: the 3D dish and its picture on
// the menu are both made from it.

import { brick, quad } from './shapes.js';
import { lump, rod, turned } from './refine.js';
import { model } from './activities.js';

const TAU = Math.PI * 2, rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const chance = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

/// Colours by name, handed to `model` in the order they are first asked for.
export class Dye {
  constructor() { this.list = []; this.at = new Map(); }
  of(hex) { if (!this.at.has(hex)) { this.at.set(hex, this.list.length); this.list.push(rgb(hex)); } return this.at.get(hex); }
}

/// A soft sheet: `at(u, v)` for u and v from 0 to 1, seen from both sides, with the light of a curved thing. `dye(u, v)`: its colour.
export function sheet(o, at, nu, nv, dye) {
  const e = 1e-3, point = (i, j) => {
    const u = i / nu, v = j / nv, p = at(u, v), a = at(Math.min(1, u + e), v), b = at(Math.max(0, u - e), v), c = at(u, Math.min(1, v + e)), d = at(u, Math.max(0, v - e));
    const s = [0, 1, 2].map(k => a[k] - b[k]), t = [0, 1, 2].map(k => c[k] - d[k]), n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], l = Math.hypot(...n) || 1;
    return [p, n.map(k => k / l)];
  };
  const grid = Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => point(i, j)));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const part = dye((i + 0.5) / nu, (j + 0.5) / nv);
    if (part === null) continue;
    for (const side of [1, -1]) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const [p, n] = grid[i + a][j + b]; o.push(p[0] + n[0] * side * 5e-4, p[1] + n[1] * side * 5e-4, p[2] + n[2] * side * 5e-4, n[0] * side, n[1] * side, n[2] * side, part); }
  }
}

// painted capitals, five by five
const LETTERS = {
  A: '01110 10001 11111 10001 10001', B: '11110 10001 11110 10001 11110', I: '01110 00100 00100 00100 01110', J: '00111 00010 00010 10010 01100', K: '10010 10100 11000 10100 10010', M: '10001 11011 10101 10001 10001',
  O: '01110 10001 10001 10001 01110', R: '11110 10001 11110 10010 10001', S: '01111 10000 01110 00001 11110', T: '11111 00100 00100 00100 00100', U: '10001 10001 10001 10001 01110',
  E: '11111 10000 11110 10000 11111', W: '10001 10001 10101 11011 10001', P: '11110 10001 11110 10000 10000', D: '11110 10001 10001 10001 11110',
  G: '01111 10000 10111 10001 01110', L: '10000 10000 10000 10000 11111', N: '10001 11001 10101 10011 10001', Y: '10001 01010 00100 00100 00100',
};
/// A word on the plane z = `z`, `high` tall, centred on x, its foot at y.
export function word(o, text, x, y, z, high, part) {
  const px = high / 5, left = x - (text.length * 6 - 1) * px / 2;
  [...text].forEach((c, k) => (LETTERS[c] || '').split(' ').forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] !== '1') continue;
      let n = i; while (row[n + 1] === '1') n++;
      const a = left + (k * 6 + i) * px, b = left + (k * 6 + n + 1) * px, t = y + (5 - j) * px;
      quad(o, [a, t - px * 1.02, z], [b, t - px * 1.02, z], [b, t, z], [a, t, z], part);
      i = n;
    }
  }));
}

/// A shirt on its hanger, facing +z: shoulders, short sleeves, a hem that waves. `turn`: how far it is turned on the rail.
function shirt(o, x, y, z, turn, k, dye, wood) {
  const c = Math.cos(turn), s = Math.sin(turn), put = ([a, b, d]) => [x + a * c - d * s, y + b, z + a * s + d * c];
  rod(o, [[x, y + 0.13, z, 0.004], [x + 0.012, y + 0.09, z, 0.004], [x, y + 0.05, z, 0.004]], wood, 4);
  rod(o, [[-0.2, -0.015, 0], [0, 0.05, 0], [0.2, -0.015, 0]].map(p => [...put(p), 0.008]), wood, 5);
  const wide = v => (v < 0.12 ? 0.13 + 0.1 * Math.sqrt(v / 0.12) : 0.225 - 0.01 * Math.sin(v * 5));
  for (const face of [1, -1]) sheet(o, (u, v) => { const w = (u - 0.5) * 2, fold = Math.sin(w * 7 + k * 1.7 + v * 2) * 0.012 * v; return put([w * wide(v), 0.045 - v * 0.66 - 0.05 * w * w * (1 - v) + 0.008 * Math.sin(w * 9 + k) * v, face * (0.045 * Math.sqrt(1 - w * w * 0.98) + fold)]); }, 8, 7, (u, v) => dye(u, v, face > 0));
  for (const side of [1, -1]) sheet(o, (u, v) => { const a = u * TAU, r = 0.062 - 0.006 * v; return put([side * (0.205 + v * 0.13) + side * Math.cos(a) * r * 0.45, -0.035 - v * 0.15 + Math.cos(a) * r * 0.8 * -1 * 0.6, Math.sin(a) * r * 0.75]); }, 7, 2, () => dye(0.02, 0.5, true));
}

/// A folded cloth on a pile.
export const folded = (o, x, y, z, w, d, part) => { lump(o, x, y + 0.017, z, w / 2, 0.02, d / 2, part, 4, 14); brick(o, x - w * 0.42, x + w * 0.42, y + 0.004, y + 0.032, z - d * 0.4, z + d * 0.46, part); };

/// The roof of a kiosk: palm thatch laid in courses over a light frame, its edge uneven.
export function roof(o, dye, w, front, back, high, low) {
  const straw = ['#b89a63', '#a88a55', '#c4a872', '#96794a'].map(h => dye.of(h)), pole = dye.of('#7a5c36');
  for (let row = 0; row < 7; row++) {
    const a = row / 7, b = (row + 1.55) / 7;
    sheet(o, (u, v) => { const t = clamp(a + (b - a) * v, 0, 1.06), z = back + (front - back) * t, x = (u - 0.5) * w; return [x, low + (high - low) * (1 - Math.abs(t - 0.42) / 0.58) + 0.055 - v * 0.05 - 0.03 * v * chance(Math.round(u * 40) + row * 53), z]; }, 30, 1, (u, v) => straw[Math.floor(chance(Math.floor(u * 30) * 3 + row * 17) * 4)]);
  }
  for (let k = 0; k < 9; k++) { const x = (k / 8 - 0.5) * (w - 0.16); rod(o, [[x, low - 0.015, back + 0.05, 0.018], [x, high - 0.02, back + (front - back) * 0.42, 0.02], [x, low - 0.015, front - 0.05, 0.018]], pole, 5); }
}

/// The clothes kiosk, open to +z: 4.4 m wide, 2.5 m deep.
export function kiosk() {
  const dye = new Dye(), cane = dye.of('#c9a566'), knot = dye.of('#8d6c3c'), wood = dye.of('#6b4a2e'), mat = dye.of('#b99b68'), dark = dye.of('#4b3421'), cream = dye.of('#f3ead4'), plum = dye.of('#5b2a4e'), glass = dye.of('#b9d3dc'), brass = dye.of('#c79a45');
  return model(dye.list, o => {
    const post = (x, z, top) => { rod(o, [[x, 0, z, 0.052], [x, top, z, 0.046]], cane, 10); for (let y = 0.34; y < top; y += 0.41) rod(o, [[x, y - 0.012, z, 0.057], [x, y + 0.012, z, 0.057]], knot, 10); };
    for (const x of [-2.12, 2.12]) { post(x, -1.12, 2.4); post(x, 1.12, 2.42); }
    // woven panels at the back and halfway along the sides, a rail over them
    const weave = [dye.of('#cdb27c'), dye.of('#b99a62')];
    sheet(o, (u, v) => [(u - 0.5) * 4.2, 0.08 + v * 2.24, -1.12 + 0.004 * Math.sin(u * 160)], 24, 13, (u, v) => weave[(Math.floor(u * 24) + Math.floor(v * 13)) % 2]);
    for (const x of [-2.12, 2.12]) sheet(o, (u, v) => [x, 0.08 + v * 1.0, -1.1 + u * 2.2], 12, 6, (u, v) => weave[(Math.floor(u * 12) + Math.floor(v * 6)) % 2]);
    for (const x of [-2.12, 2.12]) rod(o, [[x, 1.1, -1.12, 0.03], [x, 1.1, 1.12, 0.03]], cane, 8);
    roof(o, dye, 4.95, 1.72, -1.5, 2.86, 2.4);
    // a mat on the ground, the rails and what hangs on them
    sheet(o, (u, v) => [(u - 0.5) * 3.9, 0.012 + 0.004 * Math.sin(u * 40), -1 + v * 1.95], 18, 9, (u, v) => (v > 0.93 || v < 0.07 ? plum : (Math.floor(u * 18) + Math.floor(v * 9)) % 2 ? mat : weave[0]));
    rod(o, [[-2.05, 1.86, -0.86, 0.018], [0.35, 1.86, -0.86, 0.018]], wood, 8);
    const plain = hex => { const a = dye.of(hex), b = dye.of('#' + rgb(hex).map(c => Math.round(clamp(c * 0.82, 0, 1) * 255).toString(16).padStart(2, '0')).join('')); return (u, v, front) => (front && Math.abs(u - 0.5) < 0.045 && v < 0.9 ? b : a); };
    const batik = (ground, motif) => { const a = dye.of(ground), b = dye.of(motif), c = dye.of('#f0e2c0'); return (u, v) => { const i = Math.floor(u * 12), j = Math.floor(v * 10); return (i + j * 2) % 5 === 0 ? b : (i * 2 + j) % 7 === 0 ? c : a; }; };
    const line = [plain('#e07a4a'), batik('#5b2a4e', '#c98a3a'), plain('#2f8fa3'), plain('#5f8a63'), batik('#1f4a66', '#d0a04a'), plain('#22304f')];
    line.forEach((d, k) => shirt(o, -1.82 + k * 0.41, 1.72, -0.84, 0.16 * Math.sin(k * 2.3), k, d, wood));
    rod(o, [[1.86, 1.62, -0.75, 0.018], [1.86, 1.62, 0.75, 0.018]], wood, 8);
    for (const z of [-0.75, 0.75]) rod(o, [[1.86, 1.62, z, 0.018], [1.86, 0.02, z, 0.022]], wood, 8);
    ['#e2694f', '#f0e6cf', '#3f7f6a', '#d9b45c', '#8a3f52', '#2f6a8a', '#e9e1cf', '#c76a7a', '#33404a'].forEach((hex, k) => shirt(o, 1.86, 1.48, -0.6 + k * 0.15, Math.PI / 2 + 0.12 * Math.sin(k * 3.1), k + 9, plain(hex), wood));
    // shelves of folded sarongs, hats on their pegs
    for (const y of [0.42, 0.84, 1.26]) brick(o, 0.5, 1.62, y - 0.022, y, -1.06, -0.66, wood);
    for (const x of [0.5, 1.6]) brick(o, x, x + 0.03, 0, 1.3, -1.06, -0.66, wood);
    const cloth = ['#5b2a4e', '#1f4a66', '#7a2f3a', '#2c3f74', '#6b4a2e', '#c98a3a', '#3f7f6a', '#a8443a', '#f0e2c0'].map(h => dye.of(h));
    [0.42, 0.84, 1.26].forEach((y, r) => { for (let c = 0; c < 3; c++) for (let n = 0; n < (r === 2 ? 3 : 6 - c); n++) folded(o, 0.72 + c * 0.35, y + n * 0.036, -0.86, 0.3, 0.32, cloth[(r * 4 + c * 2 + n) % cloth.length]); });
    for (const [x, y, h] of [[0.72, 2.0, '#d9b45c'], [1.1, 2.06, '#c4a872'], [1.48, 1.98, '#e2c98a']]) { const p = dye.of(h), q = plum; for (const [r, d] of [[0.19, 0], [0.145, 0.012], [0.105, 0.03]]) rod(o, [[x, y, -1.09 + d, r], [x, y, -1.075 + d + 0.01, r * 0.97]], p, 18); rod(o, [[x, y, -1.05, 0.1], [x, y, -0.98, 0.088]], p, 16); rod(o, [[x, y, -1.045, 0.103], [x, y, -1.02, 0.1]], q, 16); lump(o, x, y, -0.98, 0.088, 0.088, 0.02, p, 4, 14); }
    // the low table in front: cloths laid out, a bowl of brass pins, a small mirror; and the tall mirror one looks at oneself in
    brick(o, -1.95, -0.55, 0.62, 0.66, 0.42, 1.02, wood);
    for (const x of [-1.88, -0.62]) for (const z of [0.48, 0.96]) brick(o, x - 0.03, x + 0.03, 0, 0.62, z - 0.03, z + 0.03, dark);
    [['#a8443a', 0], ['#1f4a66', 1], ['#c98a3a', 2], ['#5b2a4e', 3]].forEach(([h, k]) => { for (let n = 0; n < 3 - (k % 2); n++) folded(o, -1.76 + k * 0.34, 0.66 + n * 0.036, 0.72, 0.3, 0.42, n === 2 - (k % 2) ? dye.of(h) : cloth[(k + n * 3) % cloth.length]); });
    const lean = (y, up) => [0.92 - 0.12 * (y / 1.7) + up, y];
    quad(o, [0.5, lean(0.04, 0)[1], 0.98], [1.12, 0.04, 0.98], [1.12, 1.72, 0.76], [0.5, 1.72, 0.76], glass);
    for (const x of [0.5, 1.12]) rod(o, [[x, 0.02, 0.985, 0.024], [x, 1.74, 0.76, 0.024]], dark, 8);
    for (const [y, z] of [[0.04, 0.982], [1.73, 0.762]]) rod(o, [[0.5, y, z, 0.022], [1.12, y, z, 0.022]], dark, 8);
    rod(o, [[0.81, 1.5, 0.77, 0.018], [0.81, 0.02, 0.36, 0.018]], dark, 6);
    // the board over the front
    brick(o, -1.15, 1.15, 2.06, 2.42, 1.2, 1.24, plum); word(o, 'KIOS BAJU', 0, 2.15, 1.243, 0.18, cream);
    for (const x of [-0.95, 0.95]) rod(o, [[x, 2.42, 1.22, 0.006], [x, 2.62, 1.2, 0.006]], brass, 4);
  });
}

/// The corner shop, open to +z behind its counter: 3.4 m wide, 2.1 m deep.
export function corner() {
  const dye = new Dye(), wall = dye.of('#3f8f86'), wallDark = dye.of('#2f6f6a'), wood = dye.of('#8a6238'), dark = dye.of('#4b3421'), cream = dye.of('#f5ecd6'), tin = dye.of('#9aa3a6'), glass = dye.of('#cfe3e4'), white = dye.of('#eeeae0'), coral = dye.of('#d9604a'), blue = dye.of('#4f9fd0'), cap = dye.of('#2f6a8a');
  return model(dye.list, o => {
    for (let k = 0; k < 17; k++) { const x = -1.7 + k * 0.2; brick(o, x + 0.004, x + 0.196, 0, 2.42, -1.05, -1.02, k % 2 ? wall : wallDark); }
    for (const x of [-1.7, 1.67]) for (let k = 0; k < 10; k++) brick(o, x, x + 0.03, 0, 2.4, -1.02 + k * 0.17, -0.855 + k * 0.17, k % 2 ? wall : wallDark);
    for (const x of [-1.66, 1.66]) rod(o, [[x, 0, 0.95, 0.045], [x, 2.36, 0.95, 0.045]], dark, 8);
    sheet(o, (u, v) => [(u - 0.5) * 3.8, 2.62 - v * 0.34 + 0.02 * Math.abs(Math.sin(u * 38)), -1.2 + v * 2.5], 48, 2, () => tin);                              // a tin roof
    sheet(o, (u, v) => [(u - 0.5) * 3.5, 2.28 - v * 0.42 - 0.03 * Math.abs(Math.sin(u * 7 * Math.PI)) * v, 1.1 + v * 0.72], 28, 4, u => (Math.floor(u * 14) % 2 ? coral : cream));   // its awning
    // the counter, its jars of crackers and sweets
    brick(o, -1.62, 0.72, 0.9, 0.95, 0.42, 0.96, wood);
    for (let k = 0; k < 12; k++) brick(o, -1.6 + k * 0.193, -1.6 + k * 0.193 + 0.185, 0.04, 0.9, 0.9, 0.93, k % 2 ? wood : dark);
    brick(o, -1.62, -1.59, 0, 0.9, 0.44, 0.93, dark); brick(o, 0.69, 0.72, 0, 0.9, 0.44, 0.93, dark);
    [['#e8b04a', '#c9402f'], ['#d98a4a', '#3f7f6a'], ['#c7485a', '#e8b04a'], ['#e9dcb8', '#2f6a8a'], ['#8a5a34', '#c9402f']].forEach(([fill, lid], k) => {
      const x = -1.38 + k * 0.42, a = dye.of(fill), b = dye.of(lid);
      turned(o, x, 0.7, [[0.085, 0.952], [0.095, 0.97], [0.095, 1.17], [0.07, 1.2]], glass, 14); turned(o, x, 0.7, [[0.076, 1.2], [0.08, 1.21], [0.076, 1.235], [0.001, 1.24]], b, 14);
      for (let n = 0; n < 16; n++) { const t = n * 2.4, r = 0.092; lump(o, x + Math.cos(t) * r, 0.985 + n * 0.011, 0.7 + Math.sin(t) * r, 0.02, 0.014, 0.02, a, 3, 6); }
    });
    // shelves: boxes, tins, packets; sachets hanging in strips
    for (const y of [1.12, 1.5, 1.88]) brick(o, -1.62, 0.7, y - 0.02, y, -1.0, -0.72, wood);
    const packs = ['#e2694f', '#f0b62c', '#2f8fa3', '#f3ead4', '#7a3f8f', '#3f8f3a', '#c9402f', '#e8d2a0'].map(h => dye.of(h));
    [1.12, 1.5, 1.88].forEach((y, r) => { for (let k = 0; k < 13; k++) { const x = -1.5 + k * 0.168, h = 0.14 + 0.1 * chance(k + r * 31), p = packs[(k * 3 + r * 2 + Math.floor(k / 2)) % packs.length]; if ((k + r) % 3 === 0) { turned(o, x, -0.84, [[0.05, y], [0.052, y + h * 0.9], [0.046, y + h], [0.001, y + h]], p, 10); turned(o, x, -0.84, [[0.0525, y + h * 0.3], [0.0525, y + h * 0.65]], cream, 10); } else { brick(o, x - 0.06, x + 0.06, y, y + h, -0.92, -0.78, p); quad(o, [x - 0.04, y + h * 0.35, -0.779], [x + 0.04, y + h * 0.35, -0.779], [x + 0.04, y + h * 0.7, -0.779], [x - 0.04, y + h * 0.7, -0.779], cream); } } });
    for (let k = 0; k < 7; k++) for (let n = 0; n < 6; n++) { const x = -1.45 + k * 0.33, y = 2.1 - n * 0.1; quad(o, [x - 0.05, y - 0.092, 0.98 + 0.01 * (n % 2)], [x + 0.05, y - 0.092, 0.98 + 0.01 * (n % 2)], [x + 0.05, y, 0.98], [x - 0.05, y, 0.98], packs[(k * 2 + (n % 2)) % packs.length]); }
    // the cold cabinet and its bottles
    brick(o, 0.86, 1.6, 0, 1.86, 0.2, 0.24, white); brick(o, 0.86, 0.92, 0, 1.86, 0.24, 0.8, white); brick(o, 1.54, 1.6, 0, 1.86, 0.24, 0.8, white); brick(o, 0.86, 1.6, 1.56, 1.86, 0.24, 0.84, blue); brick(o, 0.86, 1.6, 0, 0.16, 0.24, 0.82, white);
    word(o, 'TOKO', 1.23, 1.66, 0.843, 0.1, white);
    [0.2, 0.64, 1.08].forEach((y, r) => { brick(o, 0.92, 1.54, y - 0.015, y, 0.26, 0.76, tin); for (let k = 0; k < 6; k++) { const x = 0.985 + k * 0.1, p = [glass, dye.of('#e8a21f'), dye.of('#7fbf6a')][(r + (k > 2 ? 1 : 0)) % 3]; turned(o, x, 0.66, [[0.034, y], [0.036, y + 0.02], [0.036, y + 0.2], [0.014, y + 0.27], [0.014, y + 0.29]], p, 8); turned(o, x, 0.66, [[0.016, y + 0.285], [0.016, y + 0.31], [0.001, y + 0.311]], cap, 8); } });
    for (const x of [0.89, 1.57]) rod(o, [[x, 0.17, 0.825, 0.014], [x, 1.55, 0.825, 0.014]], tin, 6);
    // big water bottles on the ground, a crate of fruit
    for (const [x, z] of [[-1.44, 1.24], [-1.1, 1.26], [-1.27, 1.5]]) { turned(o, x, z, [[0.12, 0], [0.135, 0.03], [0.135, 0.14], [0.128, 0.16], [0.135, 0.18], [0.135, 0.32], [0.05, 0.4], [0.045, 0.44]], blue, 14); turned(o, x, z, [[0.05, 0.43], [0.05, 0.465], [0.001, 0.467]], white, 10); }
    brick(o, 0.95, 1.5, 0.02, 0.26, 1.08, 1.44, wood); for (let k = 0; k < 15; k++) lump(o, 1.03 + (k % 5) * 0.1, 0.285 + 0.02 * chance(k), 1.14 + Math.floor(k / 5) * 0.12, 0.055, 0.05, 0.055, k % 4 ? dye.of('#e8a21f') : dye.of('#9fbf4a'), 5, 9);
    // the board
    brick(o, -1.4, 0.5, 2.46, 2.84, 1.02, 1.06, cream); word(o, 'TOKO', -0.45, 2.55, 1.063, 0.2, coral);
  });
}

/// The seller's board, two painted faces on a folding stand; it looks to +z and -z.
export function board() {
  const dye = new Dye(), wood = dye.of('#6b4a2e'), face = dye.of('#22455a'), cream = dye.of('#f3ead4'), sun = dye.of('#e8a21f'), dark = dye.of('#1d2226');
  return model(dye.list, o => {
    for (const side of [1, -1]) {
      const at = (x, y, out = 0) => [x * side, y, side * (0.3 - 0.26 * (y / 1.2) + out)];
      quad(o, at(-0.42, 0.16), at(0.42, 0.16), at(0.42, 1.16), at(-0.42, 1.16), face); quad(o, at(0.42, 0.16, -0.02), at(-0.42, 0.16, -0.02), at(-0.42, 1.16, -0.02), at(0.42, 1.16, -0.02), wood);
      for (const x of [-0.44, 0.44]) rod(o, [[x, 0, side * 0.31, 0.022], [x, 1.22, side * 0.035, 0.022]], wood, 6);
      for (const y of [0.16, 1.16]) rod(o, [[...at(-0.44, y), 0.018], [...at(0.44, y), 0.018]], wood, 6);
      // MOTOR, and a scooter in a few strokes
      const letters = []; word(letters, 'MOTOR', 0, 0, 0, 0.14, cream);
      for (let k = 0; k < letters.length; k += 7) { const [x, y] = [letters[k], letters[k + 1]], p = at(x, 0.93 + y, 0.004); o.push(...p, 0, 0.2, side, cream); }
      const wheel = (x, y) => { for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, b = (k + 1) / 16 * TAU, r = 0.085, q = 0.06; quad(o, at(x + Math.cos(a) * r, y + Math.sin(a) * r, 0.004), at(x + Math.cos(b) * r, y + Math.sin(b) * r, 0.004), at(x + Math.cos(b) * q, y + Math.sin(b) * q, 0.004), at(x + Math.cos(a) * q, y + Math.sin(a) * q, 0.004), cream); } };
      wheel(-0.2, 0.44); wheel(0.2, 0.44);
      for (const [a, b, w] of [[[-0.2, 0.44], [-0.12, 0.6], 0.03], [[-0.28, 0.61], [-0.02, 0.61], 0.045], [[-0.04, 0.6], [0.02, 0.47], 0.035], [[0.02, 0.46], [0.14, 0.46], 0.03], [[0.2, 0.44], [0.13, 0.76], 0.028], [[0.05, 0.78], [0.17, 0.75], 0.022]]) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * w / 2, ny = (b[0] - a[0]) / l * w / 2; quad(o, at(a[0] - nx, a[1] - ny, 0.004), at(b[0] - nx, b[1] - ny, 0.004), at(b[0] + nx, b[1] + ny, 0.004), at(a[0] + nx, a[1] + ny, 0.004), sun); }
      quad(o, at(-0.36, 0.2, 0.004), at(0.36, 0.2, 0.004), at(0.36, 0.3, 0.004), at(-0.36, 0.3, 0.004), sun);
    }
    rod(o, [[-0.46, 1.215, 0, 0.026], [0.46, 1.215, 0, 0.026]], dark, 8);
  });
}

/// A parcel: board, a string both ways, a leaf tucked under the knot.
export function parcel() {
  const dye = new Dye(), box = dye.of('#b98c57'), edge = dye.of('#9c7344'), string = dye.of('#efe3c6'), leaf = dye.of('#4f8f4a');
  return model(dye.list, o => {
    brick(o, -0.19, 0.19, 0, 0.24, -0.14, 0.14, box); quad(o, [-0.19, 0.2405, 0.012], [0.19, 0.2405, 0.012], [0.19, 0.2405, -0.012], [-0.19, 0.2405, -0.012], edge);
    for (const [a, b] of [[[-0.193, 0.12], [0.193, 0.12]]]) for (const z of [-0.143, 0.143]) rod(o, [[a[0], a[1], z, 0.004], [b[0], b[1], z, 0.004]], string, 5);
    rod(o, [[0.05, 0, 0.143, 0.004], [0.05, 0.243, 0.143, 0.004], [0.05, 0.243, -0.143, 0.004], [0.05, 0, -0.143, 0.004]], string, 5); rod(o, [[-0.193, 0.243, 0.02, 0.004], [0.193, 0.243, 0.02, 0.004]], string, 5);
    lump(o, 0.05, 0.25, 0.02, 0.014, 0.01, 0.014, string, 4, 8);
    sheet(o, (u, v) => [0.06 + u * 0.13, 0.247 + 0.02 * Math.sin(u * Math.PI), 0.02 + (v - 0.5) * 0.07 * Math.sin(Math.PI * Math.min(1, u * 0.95 + 0.05))], 6, 2, () => leaf);
  });
}

/// The bag of the ambulance: white, red along its lid, a green cross on both sides, a handle.
export function medkit() {
  const dye = new Dye(), white = dye.of('#eef0ec'), red = dye.of('#b3232a'), green = dye.of('#1f8f5a'), dark = dye.of('#2b2f33');
  return model(dye.list, o => {
    brick(o, -0.19, 0.19, 0, 0.2, -0.11, 0.11, white); brick(o, -0.194, 0.194, 0.168, 0.186, -0.114, 0.114, red);
    for (const s of [1, -1]) for (const [w, h] of [[0.055, 0.018], [0.018, 0.055]]) { const z = s * 0.1115; quad(o, [-w * s, 0.09 - h, z], [w * s, 0.09 - h, z], [w * s, 0.09 + h, z], [-w * s, 0.09 + h, z], green); }
    rod(o, [[-0.07, 0.2, 0, 0.009], [-0.06, 0.24, 0, 0.009], [0.06, 0.24, 0, 0.009], [0.07, 0.2, 0, 0.009]], dark, 6);
  });
}

// ------------------------------------------------------------------------------------------------ the dishes

// What lies on the plate, seen from above, x to the right and z towards whoever eats, in centimetres: [shape, x, z, ...].
// 'pile': a mound [rx, rz, high, colour, grain colour]; 'bits': small things strewn [radius, how many, size, colour, colour];
// 'stick': sate on its lemongrass [angle, colour]; 'leg': a piece of chicken; 'disc': something round and flat [r, high, colour, top].
const RICE = '#f4efe2', LEAFY = '#4f8a3f', CHILLI = '#c23a24', PEANUT = '#a8703a', TURMERIC = '#d99a34', COCONUT = '#f6f0df', SUGAR = '#5a3218';
export const DISHES = {
  nasi: { on: 'ingke', what: [['pile', 0, 0, 4.2, 4, 3.6, RICE, '#fffaf0'], ['bits', -6, -2.6, 2.6, 26, 0.7, '#c98a4a', '#e0b070'], ['pile', -5.4, 3.4, 2.5, 2, 1.3, LEAFY, '#dfe8c0'], ['bits', -5.4, 3.4, 2, 12, 0.35, COCONUT, '#7fae5a'], ['disc', 5.6, 3.6, 2, 1.3, '#fbf6ea', '#eda52e'], ['stick', 5.4, -2.6, -0.5, '#b9713a'], ['bits', 0.8, -6.4, 1.9, 16, 0.5, PEANUT, '#c48a4c'], ['pile', 2.4, 6.4, 1.6, 1.2, 0.8, CHILLI, '#e05a34']] },
  sate: { on: 'ingke', what: [['pile', -4.6, 1.4, 3.6, 3.4, 3, RICE, '#fffaf0'], ['stick', 0.4, -2.2, -0.24, '#c0803f'], ['stick', 2.8, -1.4, -0.12, '#b9713a'], ['stick', 5.2, -0.8, 0, '#c78a48'], ['stick', 7.4, 0, 0.12, '#b47038'], ['bits', -4.4, -5, 2.1, 20, 0.5, '#d8a0b0', '#8fbf5a'], ['bits', -4.4, -5, 1.8, 8, 0.4, CHILLI, COCONUT]] },
  betutu: { on: 'ingke', what: [['leg', 2.4, -0.6, 0, '#a35a22'], ['pile', -5, 0.4, 3.6, 3.5, 3.1, RICE, '#fffaf0'], ['bits', 2.6, -5.8, 3, 18, 0.45, TURMERIC, CHILLI], ['pile', -1.6, 6, 2.6, 1.4, 1, LEAFY, '#8fbf5a'], ['bits', 6.4, 4.6, 1.7, 14, 0.45, CHILLI, '#e8c060']] },
  tipat: { on: 'ingke', what: [...[[-3.4, -2.6], [0.4, -3.4], [3.8, -1.6], [-4.4, 1.4], [-0.4, 0.8], [3.4, 2.4], [-1.6, 4.6]].map(([x, z]) => ['disc', x, z, 1.7, 2, '#eee6cc', '#e6dcb8']), ['pile', 0, 0, 5.4, 4.8, 1.5, PEANUT, '#c48a4c'], ['bits', 0, 0, 5.8, 34, 0.5, '#7fae5a', '#e9efd0'], ['bits', 0.6, 0.4, 4.6, 16, 0.4, CHILLI, '#d8a060']] },
  injin: { on: 'bowl', what: [['pile', 0, 0, 6.6, 6.6, 1.2, '#2a1620', '#4a2636'], ['pile', 1.2, -0.4, 3.4, 2.4, 1.5, COCONUT, '#ffffff'], ['bits', -2.6, 2.4, 2.2, 10, 0.5, COCONUT, '#e8dcc0'], ['disc', -3, -2.4, 1.2, 2.2, '#f0d890', '#f6e6b0'], ['disc', -1, -3.6, 1.2, 2.2, '#f0d890', '#f6e6b0']] },
  serundeng: { on: 'enamel', what: [['pile', -3.6, 0.4, 4, 4, 3.4, RICE, '#fffaf0'], ['leg', 3.6, -2, 0, '#b5702c'], ['bits', 1.6, -1.2, 4.4, 60, 0.5, '#d9a44c', '#b57f30'], ['disc', 4.4, 4.4, 1.6, 0.8, '#9fc070', '#cfe0a0'], ['disc', 2.2, 5.6, 1.6, 0.8, '#9fc070', '#cfe0a0'], ['pile', -4.6, -5, 1.8, 1.5, 0.9, CHILLI, '#d9503a']] },
  mie: { on: 'enamel', what: [['pile', 0, 0, 6.2, 5.6, 2.6, '#c98f3f', '#e6b765'], ['logs', 0, 0, 5.6, 44, 4.4, 0.22, '#dca550', '#b97c30', 2.2], ['bits', 0, 0, 5.4, 26, 0.5, '#7fae5a', '#e08a4a'], ['disc', 1.8, -1.4, 3.1, 0.8, '#fbf6ea', '#fbf6ea'], ['disc', 2, -1.4, 1.2, 2.4, '#eda52e', '#f2b84a']] },
  kentang: { on: 'basket', what: [['logs', 0, 0, 5, 52, 5.4, 0.42, '#edc25a', '#d99f38', 3], ['pile', 6.6, 4.4, 1.7, 1.7, 0.9, '#c9402f', '#e06a4a']] },
  gorengan: { on: 'basket', what: [['logs', 0, 0, 3.8, 9, 7, 1.15, '#d08a34', '#b9702a', 2.4], ['bits', 0, 0, 4.4, 24, 0.5, '#5a3216', '#f3e2c0']] },
  roti: { on: 'basket', what: [['slices', -2, 0.6, 7.4, 7, 1.5, '#a9682c', '#e2b36a', 0.2], ['slices', 2, -0.8, 7.2, 6.8, 1.5, '#a9682c', '#dca85c', -0.25, 1.6], ['bits', 1.6, -0.8, 3.2, 26, 0.55, '#4a2414', '#f6ecd8', 3.2]] },
  jagung: { on: 'ingke', what: [['cob', 0, 0, 0.5, '#e3b33a', '#9a5a20']] },
  laklak: { on: 'ingke', what: [...[[-3.6, -3], [0.6, -3.6], [4.4, -2], [-4.6, 1.4], [-0.4, 0.8], [3.8, 2.4], [-2, 5]].map(([x, z]) => ['disc', x, z, 2, 1, '#8fbf6a', '#a8d080']), ['bits', 0, 0.4, 5.6, 60, 0.42, COCONUT, '#ffffff'], ['bits', 0.2, 0.2, 5, 18, 0.55, SUGAR, '#7a4522']] },
};
/// The drinks: a tumbler, a small glass on a saucer, a young coconut with its lid cut off.
/// How wide a dish is where two hands take it, and how high up it, by what it is served on.
export const RIMS = { ingke: [0.143, 0.024], bowl: [0.083, 0.042], enamel: [0.13, 0.021], basket: [0.128, 0.03] };
export const widthOf = id => RIMS[DISHES[id]?.on || 'ingke'];
export const CUPS = { jeruk: '#f0a02c', air: '#cfe6ee', kopi: '#2a1710', kelapa: '#5f9a48', americano: '#2a1710', cappuccino: '#d9b88a', kopisusu: '#b98458', haribaik: '#8f5a34', sloki: '#e3ecea', tuakgelas: '#ece4cd', birgelas: '#e2a32c', sour: '#f0b03c', mule: '#b5652e', pandan: '#a9cf74', rosella: '#b3243c' };
const ICE = '#e6f1f3', FOAM = '#fbf5e4', LIME = '#9cc24a';

const WEAVE = ['#c9a56a', '#b18c52', '#a07c46'];
/// A mound on a flat place: the upper half of a lump.
function mound(o, x, y, z, rx, ry, rz, part, rows = 5, sides = 16) {
  const at = (i, k) => { const v = i / rows * Math.PI / 2, u = k / sides * TAU, n = [Math.cos(v) * Math.cos(u), Math.sin(v), Math.cos(v) * Math.sin(u)], m = [n[0] / rx, n[1] / ry, n[2] / rz], l = Math.hypot(...m); return [x + n[0] * rx, y + n[1] * ry, z + n[2] * rz, ...m.map(c => c / l), part]; };
  for (let i = 0; i < rows; i++) for (let k = 0; k < sides; k++) o.push(...at(i, k), ...at(i + 1, k), ...at(i + 1, k + 1), ...at(i, k), ...at(i + 1, k + 1), ...at(i, k + 1));
}

/// The dish `id`, or what is left of it: 1 all, 0 only the leaf. Its foot at the origin.
export function dish(id, left = 1) {
  const dye = new Dye(), d = DISHES[id], cm = 0.0108, K = d.on === 'bowl' ? 0.024 : 0.011;
  return model(dye.list, o => {
    if (d.on === 'bowl') { const shell = dye.of('#4a3120'), rim = dye.of('#6b4a30'); turned(o, 0, 0, [[0.03, 0], [0.034, 0.004], [0.062, 0.018], [0.08, 0.044], [0.083, 0.048], [0.078, 0.047], [0.06, 0.022], [0.001, 0.014]], shell, 24); turned(o, 0, 0, [[0.0835, 0.0465], [0.082, 0.05], [0.078, 0.047]], rim, 24); }
    else if (d.on === 'enamel') { const white = dye.of('#f1efe7'), blue = dye.of('#2f5f9a'); turned(o, 0, 0, [[0.05, 0], [0.086, 0.006], [0.128, 0.02], [0.128, 0.0225], [0.086, 0.0095], [0.001, 0.0085]], white, 36); turned(o, 0, 0, [[0.1265, 0.0195], [0.131, 0.021], [0.131, 0.0235], [0.1265, 0.0235]], blue, 36); }
    else if (d.on === 'basket') {                      // a small dark basket, a sheet of paper in it, its corners up
      const w = ['#24211e', '#332e29', '#1b1917'].map(h => dye.of(h)), paper = dye.of('#efe6d2'), fold = dye.of('#dccfb4');
      for (let r = 0; r < 5; r++) { const y = 0.002 + r * 0.0095, p = 0.098 + r * 0.0065; turned(o, 0, 0, [[p, y], [p + 0.0045, y + 0.0048], [p, y + 0.0096], [p - 0.003, y + 0.0048], [p, y]], w[r % 3], 28); } turned(o, 0, 0, [[0.1, 0.002], [0.001, 0.003]], w[1], 24);
      sheet(o, (u, v) => { const a = u * TAU, r = v * (0.118 + 0.03 * Math.max(0, Math.cos(a * 4)) ** 3); return [Math.cos(a) * r, 0.007 + 0.05 * Math.max(0, (r - 0.078) / 0.05) ** 1.4, Math.sin(a) * r]; }, 48, 6, (u, v) => (Math.cos(u * TAU * 4) > 0.75 && v > 0.8 ? fold : paper));
    }
    else {
      const w = WEAVE.map(h => dye.of(h)), leaf = dye.of('#4c8a3a'), vein = dye.of('#6fae50');
      for (let r = 0; r < 7; r++) for (let k = 0; k < 40; k++) { const a = k / 40 * TAU, b = (k + 1) / 40 * TAU, p = 0.026 + r * 0.0165, q = p + 0.0165, h = t => 0.004 + 0.02 * Math.max(0, (t - 0.09) / 0.052) ** 1.6; quad(o, [Math.cos(b) * p, h(p) + 0.001 * ((k + r) % 2), Math.sin(b) * p], [Math.cos(b) * q, h(q), Math.sin(b) * q], [Math.cos(a) * q, h(q), Math.sin(a) * q], [Math.cos(a) * p, h(p) + 0.001 * ((k + r) % 2), Math.sin(a) * p], w[(k + r) % 2 + (r === 6 ? 1 : 0)]); }
      turned(o, 0, 0, [[0.139, 0.02], [0.144, 0.026], [0.14, 0.031], [0.135, 0.026]], w[2], 40);
      sheet(o, (u, v) => { const a = u * TAU, r = v * (0.118 + 0.006 * Math.sin(a * 3) + 0.005 * Math.sin(a * 5 + 1)); return [Math.cos(a) * r, 0.0085 + 0.012 * (r / 0.12) ** 3 + 0.0012 * Math.sin(Math.cos(a) * r * 260), Math.sin(a) * r]; }, 32, 5, (u, v) => (Math.abs(Math.sin(u * TAU)) * v < 0.05 ? vein : leaf));
    }
    let n = 0;
    for (const [shape, x, z, ...a] of d.what) {
      n++;
      const X = x * cm, Z = z * cm, keep = left >= 1 || chance(n * 7.7 + id.length) < left * 1.25;
      if (shape === 'pile' && left > 0) {
        const [rx, rz, high, body, grain] = a, s = left < 1 ? 0.62 : 1, A = dye.of(body), B = dye.of(grain), RX = rx * cm * s, RZ = rz * cm * s, H = high * cm * s;
        mound(o, X, K, Z, RX, H, RZ, A);
        for (let k = 0; k < Math.round(34 * s * Math.min(1.6, rx / 3)); k++) { const u = k * 2.39996, r = Math.sqrt((k + 0.5) / (34 * Math.min(1.6, rx / 3))) * 0.97, y = Math.sqrt(1 - r * r); lump(o, X + Math.cos(u) * r * RX, K + y * H, Z + Math.sin(u) * r * RZ, 0.0038, 0.0024, 0.0026, k % 3 ? B : A, 2, 5); }
      } else if (shape === 'bits') {
        const [r, many, size, c1, c2] = a, A = dye.of(c1), B = dye.of(c2);
        for (let k = 0; k < Math.round(many * (0.12 + 0.88 * left)); k++) { const u = chance(k * 3 + n * 11) * TAU, q = Math.sqrt(chance(k * 5 + n)) * r * cm, s = size * cm * (0.7 + 0.6 * chance(k + 40)), over = d.what.some(([sh, px, pz, pr, , ph]) => sh === 'pile' && left > 0 && Math.hypot(X + Math.cos(u) * q - px * cm, Z + Math.sin(u) * q - pz * cm) < pr * cm * 0.7) ? 1.6 : 0; lump(o, X + Math.cos(u) * q, K + s * 0.5 + over * cm + 0.004 * chance(k + 9) * left, Z + Math.sin(u) * q, s, s * 0.55, s * 0.62, chance(k * 2 + n) < 0.5 ? A : B, 3, 6); }
      } else if (shape === 'stick') {
        const [turn, colour] = a, stalk = dye.of('#b9c88a'), end = dye.of('#dfe6c0'), c = Math.sin(turn), s = Math.cos(turn), at = t => [X + c * t, K + 0.012, Z - s * t];
        rod(o, [[...at(-0.035), 0.0035], [...at(0.03), 0.004], [...at(0.085), 0.0045]], stalk, 6); rod(o, [[...at(0.085), 0.0046], [...at(0.1), 0.004]], end, 6);
        if (keep) for (let k = 0; k < 6; k++) { const [px, py, pz] = at(-0.04 + k * 0.012); lump(o, px, py, pz, 0.0115 - 0.001 * Math.abs(k - 2.5), 0.0105, 0.0115, k % 2 ? dye.of(colour) : dye.of('#8a4a20'), 5, 9); }
      } else if (shape === 'logs') {                     // chips, noodles, fritters: short rods thrown one over another
        const [r, many, long, fat, c1, c2, high] = a, A = dye.of(c1), B = dye.of(c2);
        for (let k = 0; k < Math.round(many * left); k++) { const u = chance(k * 3 + n) * TAU, q = Math.sqrt(chance(k * 5 + 2)) * r * cm, t = chance(k * 7 + 4) * TAU, h = K + fat * cm + high * cm * (1 - q / (r * cm)) * chance(k + 60) * left, l = long * cm * (0.38 + 0.18 * chance(k + 8)), tip = 0.006 * (chance(k + 31) - 0.5), x0 = X + Math.cos(u) * q, z0 = Z + Math.sin(u) * q; rod(o, [[x0 - Math.cos(t) * l, h - tip, z0 - Math.sin(t) * l, fat * cm * 0.8], [x0, h + fat * cm * 0.3, z0, fat * cm], [x0 + Math.cos(t) * l, h + tip, z0 + Math.sin(t) * l, fat * cm * 0.75]], k % 3 ? A : B, fat > 0.6 ? 8 : 4); }
      } else if (shape === 'slices' && keep) {
        const [w, deep, high, crust, top, turn, lift = 0] = a, c = Math.cos(turn), s = Math.sin(turn), y = K + lift * cm, at = (u, v, h) => [X + (u * c - v * s) * cm, y + h * cm, Z + (u * s + v * c) * cm], P = [[-w / 2, -deep / 2], [w / 2, -deep / 2], [w / 2, deep / 2], [-w / 2, deep / 2]], C = dye.of(crust), T = dye.of(top);
        quad(o, at(...P[3], high), at(...P[2], high), at(...P[1], high), at(...P[0], high), T); P.forEach((p, i) => { const q = P[(i + 1) % 4]; quad(o, at(...p, 0), at(...p, high), at(...q, high), at(...q, 0), C); quad(o, at(...q, 0), at(...q, high), at(...p, high), at(...p, 0), C); });
      } else if (shape === 'cob') {
        const [turn, grain, burnt] = a, G = dye.of(grain), D = dye.of(burnt), stem = dye.of('#c9b98a'), c = Math.sin(turn), s = Math.cos(turn), at = t => [X + c * t, K + 0.022, Z - s * t];
        rod(o, [[...at(-0.13), 0.005], [...at(-0.07), 0.008]], stem, 7); if (left > 0) rod(o, [[...at(-0.075), 0.017], [...at(-0.04), 0.0225], [...at(0.05), 0.0215], [...at(0.095), 0.008]], G, 14); else rod(o, [[...at(-0.075), 0.011], [...at(0.09), 0.008]], stem, 8);
        for (let k = 0; k < 90 * left; k++) { const t = -0.065 + 0.145 * chance(k * 3), u = chance(k * 7) * Math.PI, [x, y, z] = at(t), q = 0.0215; lump(o, x + Math.cos(u) * q * s, y + Math.sin(u) * q, z + Math.cos(u) * q * c, 0.0042, 0.003, 0.0042, k % 3 ? D : G, 3, 5); }
      } else if (shape === 'leg' && left > 0) {
        const skin = dye.of(a[1]), char = dye.of('#7a3c14'), bone = dye.of('#efe2c4');
        rod(o, [[X + 0.028, K + 0.016, Z + 0.012, 0.006], [X + 0.052, K + 0.014, Z + 0.026, 0.0055]], bone, 7); lump(o, X + 0.056, K + 0.014, Z + 0.028, 0.008, 0.007, 0.008, bone, 4, 8);
        if (left >= 1) { lump(o, X - 0.012, K + 0.018, Z - 0.008, 0.036, 0.024, 0.027, skin, 8, 14); lump(o, X + 0.016, K + 0.016, Z + 0.006, 0.024, 0.016, 0.016, skin, 7, 12); } else lump(o, X + 0.004, K + 0.014, Z, 0.024, 0.014, 0.014, skin, 7, 12);
        for (let k = 0; k < 14 * left; k++) { const u = k * 2.4; lump(o, X - 0.012 + Math.cos(u) * 0.026, K + 0.03 + 0.007 * chance(k), Z - 0.008 + Math.sin(u) * 0.017, 0.005, 0.002, 0.004, k % 2 ? char : dye.of(TURMERIC), 2, 6); }
      } else if (shape === 'disc' && keep && left > 0) {
        const [r, high, body, top] = a, R = r * cm, H = high * cm, y = K; turned(o, X, Z, [[R * 0.9, y], [R, y + H * 0.3], [R * 0.97, y + H * 0.8], [R * 0.8, y + H]], dye.of(body), 14); turned(o, X, Z, [[R * 0.8, y + H], [R * 0.4, y + H * 1.12], [0.0005, y + H * 1.15]], dye.of(top), 14);
      }
    }
    if (left < 1) { const smear = dye.of('#8a5a2c'); for (let k = 0; k < 9; k++) lump(o, (chance(k + 3) - 0.5) * 0.13, K + 0.0015, (chance(k + 21) - 0.5) * 0.13, 0.005 + 0.007 * chance(k), 0.0012, 0.004, smear, 2, 7); }
  });
}

/// The drink `id` on the table: `left` 1 full, 0 empty. `only`: 'up', what the hand takes to the lips; 'under', what stays
/// on the table meanwhile (a saucer, a round of wood, a spoon).
export function cup(id, left = 1, only = '') {
  const dye = new Dye(), glass = dye.of('#dce9ea'), full = dye.of(CUPS[id]), straw = dye.of('#c9402f'), up = only !== 'under', under = only !== 'up';
  return model(dye.list, o => {
    if (id === 'kelapa') {
      const husk = full, pale = dye.of('#e9e2c4'), flesh = dye.of('#fbf8ee'), water = dye.of('#dfe6d6');
      turned(o, 0, 0, [[0.045, 0], [0.072, 0.02], [0.083, 0.07], [0.078, 0.115], [0.058, 0.142]], husk, 18); turned(o, 0, 0, [[0.058, 0.142], [0.046, 0.15], [0.04, 0.147]], pale, 18); turned(o, 0, 0, [[0.04, 0.147], [0.036, 0.13], [0.03, 0.12]], flesh, 18); turned(o, 0, 0, [[0.034, 0.12 + 0.012 * left], [0.0005, 0.12 + 0.012 * left]], left ? water : flesh, 18);
      rod(o, [[0.012, 0.1, 0.004, 0.0032], [0.03, 0.19, 0.008, 0.0032], [0.052, 0.215, 0.01, 0.0032]], straw, 6); return;
    }
    if (id === 'americano' || id === 'cappuccino') {      // a cup on a round of wood, a small spoon
      const wood = dye.of('#b98a54'), bark = dye.of('#5a3d26'), clay = dye.of(id === 'cappuccino' ? '#e9e4d8' : '#39433f'), top = dye.of(id === 'cappuccino' ? '#e6cfa6' : '#3a2114'), heart = dye.of('#a9744a');
      if (under) { turned(o, 0, 0, [[0.064, 0], [0.066, 0.002], [0.066, 0.011], [0.064, 0.012]], bark, 24); turned(o, 0, 0, [[0.064, 0.012], [0.0005, 0.0122]], wood, 24); }
      if (under) { rod(o, [[-0.02, 0.0145, 0.052, 0.0022], [0.045, 0.0145, 0.044, 0.0022]], dye.of('#b9bfc2'), 5); lump(o, 0.052, 0.0145, 0.043, 0.009, 0.0022, 0.006, dye.of('#b9bfc2'), 3, 8); }
      if (!up) return;
      turned(o, 0, 0, [[0.022, 0.0125], [0.034, 0.019], [0.042, 0.04], [0.0435, 0.062], [0.041, 0.062], [0.038, 0.04], [0.02, 0.022]], clay, 22); rod(o, Array.from({ length: 7 }, (_, k) => { const a = -1.25 + k * 0.42; return [0.040 + Math.cos(a) * 0.021, 0.042 + Math.sin(a) * 0.016, 0, 0.0036]; }), clay, 6);
      if (left) { turned(o, 0, 0, [[0.0405, 0.056], [0.0005, 0.0565]], top, 22); if (id === 'cappuccino') { turned(o, 0.002, 0.002, [[0.013, 0.0572], [0.0005, 0.0576]], heart, 12); turned(o, 0.016, 0.006, [[0.007, 0.0572], [0.0005, 0.0575]], heart, 10); } } else turned(o, 0, 0, [[0.03, 0.028], [0.0005, 0.0282]], dye.of('#4a2a18'), 16);
      return;
    }
    if (id === 'kopi') {
      const plate = dye.of('#efe9da'), grounds = dye.of('#1a0e08');
      if (under) { turned(o, 0, 0, [[0.03, 0], [0.058, 0.007], [0.062, 0.011], [0.056, 0.01], [0.0005, 0.005]], plate, 22); rod(o, [[0.034, 0.012, 0.03, 0.0022], [0.052, 0.014, -0.012, 0.0022]], dye.of('#b9bfc2'), 5); }
      if (!up) return;
      turned(o, 0, 0, [[0.026, 0.008], [0.028, 0.012], [0.028, 0.02]], grounds, 16); if (left) { turned(o, 0, 0, [[0.028, 0.02], [0.032, 0.072]], full, 16); turned(o, 0, 0, [[0.032, 0.072], [0.0005, 0.072]], dye.of('#4a2a18'), 16); }
      turned(o, 0, 0, [[0.0325, 0.074], [0.0338, 0.088], [0.031, 0.088], [0.0302, 0.074]], glass, 16); return;
    }
    if (id === 'haribaik') {                              // a plain ribbed glass, froth on top, the spoon left in it
      turned(o, 0, 0, [[0.026, 0], [0.029, 0.008]], glass, 14); if (left) { turned(o, 0, 0, [[0.029, 0.008], [0.0335, 0.07]], full, 14); turned(o, 0, 0, [[0.0335, 0.07], [0.034, 0.078], [0.02, 0.081], [0.0005, 0.08]], dye.of('#d9b48a'), 14); }
      turned(o, 0, 0, [[0.0342, 0.078], [0.0352, 0.094], [0.0328, 0.094], [0.032, 0.078]], glass, 14); rod(o, [[-0.008, 0.02, 0.006, 0.0018], [-0.03, 0.128, 0.012, 0.0018]], dye.of('#b9bfc2'), 5); return;
    }
    if (id === 'sloki') {                                 // thick-bottomed, three swallows and it is empty
      turned(o, 0, 0, [[0.0185, 0], [0.0195, 0.012], [0.0005, 0.0125]], glass, 14); if (left) { turned(o, 0, 0, [[0.0195, 0.012], [0.0222, 0.046]], full, 14); turned(o, 0, 0, [[0.0222, 0.046], [0.0005, 0.046]], dye.of('#f5faf9'), 14); }
      turned(o, 0, 0, [[0.0225, 0.046], [0.0235, 0.058], [0.0212, 0.058], [0.0205, 0.046]], glass, 14); return;
    }
    if (id === 'tuakgelas') {                             // half a joint of bamboo, planed at the lip
      const cane = dye.of('#c5a45e'), knot = dye.of('#a5843f'), pale = dye.of('#e8d6a4'); turned(o, 0, 0, [[0.036, 0], [0.0365, 0.004], [0.0355, 0.012], [0.0365, 0.05], [0.0385, 0.088]], cane, 18); turned(o, 0, 0, [[0.0372, 0.004], [0.0385, 0.0075], [0.0372, 0.011]], knot, 18); turned(o, 0, 0, [[0.0385, 0.088], [0.0325, 0.088], [0.031, left ? 0.074 : 0.02]], pale, 18);
      turned(o, 0, 0, [[0.0315, left ? 0.074 : 0.02], [0.0005, left ? 0.0745 : 0.0205]], left ? full : dye.of('#b99a5c'), 18); if (left) for (let k = 0; k < 7; k++) lump(o, 0.024 * Math.cos(k * 2.1), 0.0748, 0.024 * Math.sin(k * 2.1), 0.0035, 0.0014, 0.0035, dye.of('#fbf7ea'), 2, 6); return;
    }
    if (id === 'birgelas') {                              // tall, dewy, two fingers of foam
      turned(o, 0, 0, [[0.027, 0], [0.0285, 0.012], [0.0005, 0.0125]], glass, 18); if (left) { turned(o, 0, 0, [[0.0285, 0.012], [0.032, 0.05], [0.037, 0.122]], full, 18); turned(o, 0, 0, [[0.037, 0.122], [0.0382, 0.148], [0.034, 0.158], [0.018, 0.162], [0.0005, 0.161]], dye.of(FOAM), 18); }
      turned(o, 0, 0, [[0.0375, left ? 0.14 : 0.1], [0.0385, 0.152], [0.0365, 0.152], [0.0355, left ? 0.14 : 0.1]], glass, 18); if (!left) turned(o, 0, 0, [[0.03, 0.02], [0.0005, 0.0205]], dye.of(FOAM), 18); return;
    }
    if (id === 'sour') {                                  // a coupe on its stem, foam to the brim, half a passion fruit afloat
      turned(o, 0, 0, [[0.034, 0], [0.034, 0.002], [0.006, 0.006], [0.0042, 0.02], [0.004, 0.07], [0.008, 0.082]], glass, 20); if (left) { turned(o, 0, 0, [[0.008, 0.084], [0.03, 0.098], [0.0445, 0.124]], full, 20); turned(o, 0, 0, [[0.0445, 0.124], [0.0452, 0.131], [0.03, 0.1335], [0.0005, 0.133]], dye.of(FOAM), 20); lump(o, 0.014, 0.1365, 0.008, 0.013, 0.006, 0.013, dye.of('#5a2a4a'), 4, 10); turned(o, 0.014, 0.008, [[0.0105, 0.1415], [0.0005, 0.142]], dye.of('#efb02e'), 10); for (let k = 0; k < 5; k++) lump(o, 0.014 + 0.0055 * Math.cos(k * 1.26), 0.1425, 0.008 + 0.0055 * Math.sin(k * 1.26), 0.0016, 0.001, 0.0016, dye.of('#231a14'), 2, 5); }
      turned(o, 0, 0, [[0.0085, 0.083], [0.031, 0.097], [0.0462, 0.126], [0.0472, 0.137], [0.0452, 0.137], [0.0445, 0.127], [0.029, 0.0995], [0.0005, 0.086]], left ? glass : dye.of('#cfdfe0'), 20); return;
    }
    if (id === 'mule') {                                  // hammered copper, crushed ice, lime and a sprig
      const dark = dye.of('#8a4720'), warm = dye.of('#d38a4c'); for (let r = 0; r < 6; r++) turned(o, 0, 0, [[0.0385 + r * 0.0006, r * 0.0148], [0.0408 + r * 0.0004, r * 0.0148 + 0.0074], [0.0391 + r * 0.0006, (r + 1) * 0.0148]], r % 2 ? warm : full, 20); turned(o, 0, 0, [[0.0425, 0.0888], [0.0433, 0.092], [0.0405, 0.092], [0.0395, 0.07], [0.0005, 0.07]], dark, 20);
      rod(o, Array.from({ length: 8 }, (_, k) => { const a = -1.35 + k * 0.386; return [0.0395 + Math.cos(a) * 0.024, 0.046 + Math.sin(a) * 0.027, 0, 0.0038]; }), warm, 7);
      if (left) { for (let k = 0; k < 16; k++) { const a = k * 2.4, r = 0.031 * Math.sqrt((k + 0.5) / 16); lump(o, r * Math.cos(a), 0.083 + 0.006 * chance(k + 3), r * Math.sin(a), 0.0085, 0.006, 0.0075, dye.of(k % 3 ? ICE : '#c9dde0'), 3, 6); } turned(o, 0.012, -0.012, [[0.0135, 0.094], [0.0145, 0.0965], [0.0005, 0.0968]], dye.of(LIME), 12); for (let k = 0; k < 5; k++) lump(o, -0.014 + 0.007 * Math.cos(k * 1.3), 0.1 + 0.005 * k, -0.01 + 0.006 * Math.sin(k * 1.7), 0.0075, 0.003, 0.0055, dye.of(k % 2 ? '#3f7d3a' : '#5a9a46'), 3, 7); } return;
    }
    if (id === 'pandan') {                                // a long glass, ice all the way up, a knotted leaf
      turned(o, 0, 0, [[0.0285, 0], [0.0295, 0.01], [0.0005, 0.0105]], glass, 16); if (left) { turned(o, 0, 0, [[0.0295, 0.01], [0.0328, 0.128]], full, 16); turned(o, 0, 0, [[0.0328, 0.128], [0.0005, 0.128]], dye.of('#c4e096'), 16); for (let k = 0; k < 5; k++) lump(o, 0.015 * Math.cos(k * 1.35), 0.129, 0.015 * Math.sin(k * 1.35), 0.0095, 0.007, 0.009, dye.of(ICE), 3, 6); sheet(o, (u, v) => [0.02 + 0.014 * (v - 0.5) - 0.016 * u, 0.118 + 0.092 * u, -0.012 + 0.012 * u * u], 6, 1, () => dye.of('#4c8a3a')); }
      turned(o, 0, 0, [[0.0332, left ? 0.128 : 0.012], [0.0345, 0.152], [0.0325, 0.152], [0.0315, left ? 0.128 : 0.012]], glass, 16); rod(o, [[0.002, 0.02, 0, 0.003], [0.026, 0.198, 0.007, 0.003]], dye.of('#e9e2d0'), 6); return;
    }
    turned(o, 0, 0, [[0.03, 0], [0.032, 0.006]], glass, 16);
    if (id === 'rosella') { rod(o, [[0.004, 0.02, 0, 0.003], [-0.026, 0.176, 0.008, 0.003]], dye.of('#e9e2d0'), 6); if (left) turned(o, 0.03, -0.006, [[0.0005, 0.12], [0.017, 0.121], [0.018, 0.124], [0.0005, 0.125]], dye.of(LIME), 12); }
    if (left) { turned(o, 0, 0, [[0.032, 0.006], [0.037, 0.1]], full, 16); turned(o, 0, 0, [[0.037, 0.1], [0.0005, 0.1]], full, 16); for (let k = 0; k < 4; k++) lump(o, 0.016 * Math.cos(k * 1.7), 0.1, 0.016 * Math.sin(k * 1.7), 0.011, 0.007, 0.01, glass, 3, 6); }
    turned(o, 0, 0, [[0.0375, 0.1], [0.039, 0.125], [0.0365, 0.125], [0.0355, 0.1]], glass, 16);
    if (id === 'kopisusu') { if (left) turned(o, 0, 0, [[0.0325, 0.0065], [0.0338, 0.03]], dye.of('#5a3018'), 16); rod(o, [[0.004, 0.02, 0, 0.003], [-0.024, 0.168, 0.008, 0.003]], dye.of('#2f6f5a'), 6); }
    if (id === 'jeruk') { rod(o, [[0.006, 0.02, 0, 0.003], [0.03, 0.17, 0.006, 0.003]], straw, 6); turned(o, 0.036, 0, [[0.0005, 0.118], [0.02, 0.119], [0.021, 0.122], [0.0005, 0.123]], dye.of('#f2b23c'), 12); }
  });
}

/// The same dish as a picture for the menu.
const POURED = {
  haribaik: c => `<ellipse cx="24" cy="42" rx="12" ry="2.6" fill="#10323c" opacity=".16"/><path d="M14 12h20l-2.500 30h-15z" fill="#dce9ea" opacity="0.6"/><path d="M14.800 19h18.400l-1.900 22H16.700z" fill="${c}"/><path d="M14.500 15.500h19l-.400 5c-6 2-12.500 2-18.200 0z" fill="#d9b48a"/><path d="M20 30L15 5" stroke="#aab2b5" stroke-width="2" stroke-linecap="round"/><path d="M27 9c-2-3 2-4 0-7M32 9c-2-3 2-4 0-7" stroke="#b9a58c" stroke-width="1.500" fill="none" opacity="0.8"/>`,
  sloki: c => `<ellipse cx="24" cy="41" rx="11" ry="2.600" fill="#10323c" opacity=".16"/><path d="M14 14h20l-2.400 27H16.400z" fill="#c3d5d6"/><path d="M15 20h18l-1.500 15h-15z" fill="${c}"/><path d="M18 17l1.500 20" stroke="#fff" stroke-width="2" opacity=".7" stroke-linecap="round"/>`,
  tuakgelas: c => `<ellipse cx="24" cy="42" rx="13" ry="2.600" fill="#10323c" opacity=".16"/><path d="M12 13h24l-1.200 29H13.200z" fill="#c5a45e"/><path d="M13 31h22" stroke="#a5843f" stroke-width="2.600"/><ellipse cx="24" cy="13" rx="12" ry="4.200" fill="#e8d6a4"/><ellipse cx="24" cy="13.500" rx="9.500" ry="3" fill="${c}"/><path d="M17 19v20" stroke="#dcc07e" stroke-width="2.200" stroke-linecap="round"/>`,
  birgelas: c => `<ellipse cx="24" cy="44" rx="10" ry="2.200" fill="#10323c" opacity=".16"/><path d="M14 7h20l-3 37H17z" fill="#dce9ea" opacity="0.6"/><path d="M15 15h18l-2.300 27H17.300z" fill="${c}"/><path d="M14 9c0-4 5-5 7-3 2-3 7-3 8 0 4-1 6 2 5 5l-.400 6H14.600z" fill="#fbf5e4"/><path d="M19 21l1 17" stroke="#fff" stroke-width="2" opacity=".5" stroke-linecap="round"/>`,
  sour: c => `<ellipse cx="24" cy="43" rx="11" ry="2.400" fill="#cfdfe0"/><path d="M24 26v16" stroke="#cfdfe0" stroke-width="2.200"/><path d="M8 10h32c0 9-7 16-16 16S8 19 8 10z" fill="#dce9ea" opacity=".7"/><path d="M9.500 13h29c-1.500 7-7.500 12-14.500 12S11 20 9.500 13z" fill="${c}"/><ellipse cx="24" cy="11.500" rx="15" ry="3.200" fill="#fbf5e4"/><circle cx="28" cy="10" r="4.600" fill="#5a2a4a"/><circle cx="28" cy="10" r="3.300" fill="#efb02e"/><path d="M27 9.500v.1M29 9.400v.1M28 11.200v.1" stroke="#231a14" stroke-width="1.300" stroke-linecap="round"/>`,
  mule: c => `<ellipse cx="22" cy="42" rx="14" ry="2.600" fill="#10323c" opacity=".16"/><path d="M34 19h3a6 6 0 0 1 0 14h-4" stroke="#d38a4c" stroke-width="3" fill="none"/><path d="M9 14h26l-1 28H10z" fill="${c}"/><path d="M9.300 21h25.400M9.600 28h24.800M9.800 35h24.400" stroke="#d38a4c" stroke-width="1.600" opacity=".8"/><path d="M10 13l4-5 5 3 4-5 5 4 6 3z" fill="#e6f1f3"/><circle cx="27" cy="9" r="4.500" fill="#9cc24a"/><path d="M15 9c-1-4 1-7 4-8 1 4 0 7-4 8z" fill="#3f7d3a"/>`,
  pandan: c => `<ellipse cx="24" cy="44" rx="10" ry="2.200" fill="#10323c" opacity=".16"/><path d="M15 6h18l-2 38H17z" fill="#dce9ea" opacity="0.6"/><path d="M15.700 13h16.600L30.500 42h-13z" fill="${c}"/><rect x="18" y="14" width="7" height="7" rx="1.500" fill="#fff" opacity=".55"/><rect x="23" y="22" width="7" height="7" rx="1.500" fill="#fff" opacity=".45"/><path d="M20 16C16 9 15 5 17 1c5 4 6 9 5 15z" fill="#4c8a3a"/><path d="M26 34l5-32" stroke="#e9e2d0" stroke-width="2.200" stroke-linecap="round"/>`,
  rosella: c => `<ellipse cx="24" cy="43" rx="11" ry="2.400" fill="#10323c" opacity=".16"/><path d="M13 8h22l-3 34H16z" fill="#dce9ea" opacity="0.55"/><path d="M14 14h20l-2.400 27H16.400z" fill="${c}"/><circle cx="33" cy="11" r="5.500" fill="#9cc24a"/><circle cx="33" cy="11" r="3.600" fill="#cfe59a"/><path d="M22 32L17 3" stroke="#e9e2d0" stroke-width="2.200" stroke-linecap="round"/>`,
};
export function picture(id) {
  const circle = (x, y, r, fill, more = '') => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}"${more}/>`;
  if (!DISHES[id]) {
    const c = CUPS[id] || '#e8a21f';
    if (id === 'kelapa') return `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M9 24c0-9 6-13 15-13s15 4 15 13-6 19-15 19S9 33 9 24z" fill="${c}"/><ellipse cx="24" cy="15" rx="10" ry="4.500" fill="#e9e2c4"/><ellipse cx="24" cy="15" rx="7" ry="3" fill="#fbf8ee"/><path d="M26 15l6-12 5-1" stroke="#c9402f" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
    if (id === 'americano' || id === 'cappuccino') return `<svg viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="23" cy="38" rx="19" ry="5" fill="#b98a54"/><path d="M9 17h28v7a13 13 0 0 1-13 13h-2A13 13 0 0 1 9 24z" fill="${id === 'cappuccino' ? '#e9e4d8' : '#4a5651'}"/><path d="M37 20h3a5 5 0 0 1 0 10h-4" stroke="${id === 'cappuccino' ? '#e9e4d8' : '#4a5651'}" stroke-width="2.500" fill="none"/><ellipse cx="23" cy="17" rx="14" ry="4" fill="${id === 'cappuccino' ? '#e6cfa6' : '#2a1710'}"/></svg>`;
    if (id === 'kopi') return `<svg viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="39" rx="17" ry="4" fill="#efe9da"/><path d="M14 12h20l-2.500 26h-15z" fill="#dce9ea" opacity="0.55"/><path d="M15 18h18l-2 20H17z" fill="${c}"/><path d="M20 9c-2-3 2-4 0-7M27 9c-2-3 2-4 0-7" stroke="#f3ead4" stroke-width="1.600" fill="none" opacity="0.7"/></svg>`;
    const pour = POURED[id]; if (pour) return `<svg viewBox="0 0 48 48" aria-hidden="true">${pour(c)}</svg>`;
    return `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M13 8h22l-3 34H16z" fill="#dce9ea" opacity="0.55"/><path d="M14 15h20l-2.400 26H16.400z" fill="${c}"/><path d="M26 30l6-26" stroke="#c9402f" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  const s = 2.05, at = v => 24 + v * s, out = [];
  let n = 0;
  for (const [shape, x, z, ...a] of DISHES[id].what) {
    n++;
    if (shape === 'pile') out.push(`<ellipse cx="${at(x).toFixed(1)}" cy="${at(z).toFixed(1)}" rx="${(a[0] * s).toFixed(1)}" ry="${(a[1] * s).toFixed(1)}" fill="${a[3]}"/><ellipse cx="${(at(x) - a[0] * 0.5).toFixed(1)}" cy="${(at(z) - a[1] * 0.6).toFixed(1)}" rx="${(a[0] * s * 0.55).toFixed(1)}" ry="${(a[1] * s * 0.45).toFixed(1)}" fill="${a[4]}" opacity="0.7"/>`);
    if (shape === 'bits') for (let k = 0; k < Math.min(18, a[1]); k++) { const u = chance(k * 3 + n * 11) * TAU, q = Math.sqrt(chance(k * 5 + n)) * a[0] * s; out.push(circle(at(x) + Math.cos(u) * q, at(z) + Math.sin(u) * q, Math.max(0.8, a[2] * s * 0.8), a[k % 2 ? 3 : 4])); }
    if (shape === 'stick') out.push(`<g transform="translate(${at(x).toFixed(1)} ${at(z).toFixed(1)}) rotate(${(a[0] * 57).toFixed(0)})"><path d="M0 7V-18" stroke="#b9c88a" stroke-width="1.800" stroke-linecap="round"/><rect x="-2.500" y="-6" width="5" height="14" rx="2.500" fill="${a[1]}"/></g>`);
    if (shape === 'leg') out.push(`<ellipse cx="${(at(x) - 2).toFixed(1)}" cy="${(at(z) - 1).toFixed(1)}" rx="8" ry="6" fill="${a[1]}"/><path d="M${at(x + 2).toFixed(1)} ${at(z + 1).toFixed(1)}l6 4" stroke="#efe2c4" stroke-width="3" stroke-linecap="round"/>`);
    if (shape === 'logs') for (let k = 0; k < Math.min(26, a[1]); k++) { const u = chance(k * 3 + n) * TAU, q = Math.sqrt(chance(k * 5 + 2)) * a[0] * s, t = chance(k * 7 + 4) * TAU, l = a[2] * s * 0.42, px = at(x) + Math.cos(u) * q, py = at(z) + Math.sin(u) * q; out.push(`<path d="M${(px - Math.cos(t) * l).toFixed(1)} ${(py - Math.sin(t) * l).toFixed(1)}L${(px + Math.cos(t) * l).toFixed(1)} ${(py + Math.sin(t) * l).toFixed(1)}" stroke="${a[k % 3 ? 4 : 5]}" stroke-width="${Math.max(1.3, a[3] * s * 1.8).toFixed(1)}" stroke-linecap="round"/>`); }
    if (shape === 'slices') out.push(`<g transform="translate(${at(x).toFixed(1)} ${at(z).toFixed(1)}) rotate(${(a[5] * 57).toFixed(0)})"><rect x="${(-a[0] * s / 2).toFixed(1)}" y="${(-a[1] * s / 2).toFixed(1)}" width="${(a[0] * s).toFixed(1)}" height="${(a[1] * s).toFixed(1)}" rx="3" fill="${a[4]}" stroke="${a[3]}" stroke-width="2"/></g>`);
    if (shape === 'cob') out.push(`<g transform="rotate(35 24 24)"><path d="M24 40v6" stroke="#c9b98a" stroke-width="3" stroke-linecap="round"/><rect x="18" y="6" width="12" height="35" rx="6" fill="${a[1]}"/><path d="M21 12v2M26 16v2M22 21v2M26 26v2M21 31v2" stroke="${a[2]}" stroke-width="2.500" stroke-linecap="round"/></g>`);
    if (shape === 'disc') out.push(circle(at(x), at(z), a[0] * s, a[2]), circle(at(x), at(z), a[0] * s * 0.7, a[3]));
  }
  const { on } = DISHES[id], bowl = on === 'bowl'; if (on === 'enamel' || on === 'basket') return `<svg viewBox="0 0 48 48" aria-hidden="true">${circle(24, 24, 23, on === 'enamel' ? '#2f5f9a' : '#24211e')}${circle(24, 24, 21.5, on === 'enamel' ? '#f1efe7' : '#3a342e')}${on === 'basket' ? circle(24, 24, 18.5, '#efe6d2') : ''}${out.join('')}</svg>`;
  return `<svg viewBox="0 0 48 48" aria-hidden="true">${circle(24, 24, 23, bowl ? '#5a3c28' : '#b18c52')}${circle(24, 24, bowl ? 19 : 20.5, bowl ? '#2a1620' : '#c9a56a')}${bowl ? '' : circle(24, 24, 18.5, '#4c8a3a')}${out.join('')}</svg>`;
}

/// What stands in town, made with the other places.
/// A coil of cable, a knot every metre; a grey log the sea has smoothed.
const coil = () => { const dye = new Dye(), black = dye.of('#24262a'), plug = dye.of('#a9adb0'); return model(dye.list, o => {
  for (let k = 0; k < 4; k++) rod(o, Array.from({ length: 23 }, (_, i) => { const a = (i + k * 5) / 22 * Math.PI * 2, r = 0.105 + 0.012 * Math.sin(k * 2.3 + i * 0.3); return [Math.cos(a) * r, 0.009 + k * 0.0135 + 0.003 * Math.sin(i * 1.7 + k), Math.sin(a) * r, 0.0068]; }), black, 6);
  for (const a of [0.7, 2.9, 4.8]) lump(o, Math.cos(a) * 0.106, 0.055, Math.sin(a) * 0.106, 0.014, 0.012, 0.014, black, 4, 8); rod(o, [[0.1, 0.05, 0.03, 0.007], [0.15, 0.03, 0.05, 0.0095], [0.19, 0.012, 0.06, 0.0095]], plug, 8);
}); };
const driftwood = () => { const dye = new Dye(), grey = dye.of('#a59c8e'), pale = dye.of('#c3baa9'), dark = dye.of('#7d7468'); return model(dye.list, o => {
  rod(o, [[-0.37, 0.05, 0.02, 0.03], [-0.3, 0.052, 0.012, 0.046], [-0.12, 0.05, -0.012, 0.05], [0.08, 0.054, -0.02, 0.047], [0.25, 0.052, 0.004, 0.05], [0.34, 0.05, 0.016, 0.042], [0.37, 0.05, 0.02, 0.03]], grey, 12);
  rod(o, [[0.04, 0.07, -0.03, 0.022], [0.09, 0.1, -0.09, 0.015], [0.11, 0.118, -0.13, 0.008]], grey, 8); for (const [x, z] of [[-0.2, 0.034], [0.02, 0.026], [0.2, 0.036]]) lump(o, x, 0.075, z, 0.07, 0.006, 0.006, dark, 3, 7); for (const x of [-0.372, 0.372]) lump(o, x, 0.05, 0.02, 0.004, 0.026, 0.026, pale, 3, 10);
}); };
/// The gate of a subak channel, stood in its bank: two posts, boards that slide between them, and the leaf that jams it.
const gate = () => { const dye = new Dye(), wood = dye.of('#5f4732'), pale = dye.of('#86694a'), planks = ['#75593d', '#7d6145', '#6c5239', '#806548'].map(c => dye.of(c)), stone = dye.of('#8b887e'), moss = dye.of('#6c7752'), leaf = dye.of('#5d9a3a'), rib = dye.of('#b3c46a'), dry = dye.of('#a88f4c'); return model(dye.list, o => {
  for (const x of [-0.45, 0.45]) { brick(o, x - 0.052, x + 0.052, -0.9, 1.0, -0.052, 0.052, wood); brick(o, x - 0.095, x + 0.095, -0.9, 0.16, -0.12, 0.3, stone); lump(o, x, 0.155, 0.09, 0.085, 0.022, 0.19, moss, 4, 10); }
  brick(o, -0.6, 0.6, 1.0, 1.1, -0.062, 0.062, pale); brick(o, -0.4, 0.4, 0.64, 0.7, -0.034, 0.034, pale); rod(o, [[0, 0.6, 0, 0.02], [0, 1.0, 0, 0.02]], wood, 8);
  planks.forEach((c, k) => brick(o, -0.392 + k * 0.197, -0.204 + k * 0.197, -0.7, 0.58 + 0.014 * (k % 2) - 0.02 * (k === 3), -0.021, 0.021, c));
  for (const x of [-0.45, 0.45]) for (const z of [-0.053, 0.053]) lump(o, x, 1.05, z * 1.2, 0.011, 0.011, 0.006, wood, 3, 8);
  sheet(o, (u, v) => { const w = 0.15 * Math.pow(Math.sin(Math.PI * (0.04 + 0.92 * u)), 0.6), s = v - 0.5; return [0.62 - 1.05 * u, 0.42 - 0.62 * u * u + 0.16 * Math.sin(u * 3) + s * w * 1.5, 0.075 + 0.16 * Math.sin(u * 2.6) + 0.1 * Math.abs(s) * w * 8 * 0.5]; }, 14, 6, (u, v) => (Math.abs(v - 0.5) < 0.1 ? rib : u > 0.86 || Math.abs(v - 0.5) > 0.42 && u % 0.3 > 0.2 ? dry : leaf));
}); };
/// What one who fishes from the beach carries: woven bamboo, a handle over it, a bit of net and its floats.
const creel = () => { const dye = new Dye(), cane = dye.of('#b08b52'), split = dye.of('#c9a86a'), dark = dye.of('#7d5d33'), nets = [dye.of('#3f7d6a'), dye.of('#2f6152')], float = dye.of('#e0632d'), white = dye.of('#e8e3d4'); return model(dye.list, o => {
  const girth = y => 0.205 + 0.055 * Math.sin(Math.min(1, y / 0.33) * 1.9); turned(o, 0, 0, [[0, 0.012], [0.19, 0.012], [girth(0), 0], [girth(0.08), 0.08], [girth(0.17), 0.17], [girth(0.26), 0.26], [girth(0.33), 0.33], [girth(0.33) - 0.012, 0.33], [girth(0.2) - 0.012, 0.2], [0, 0.18]], cane, 22);
  for (let r = 0; r < 7; r++) { const y = 0.025 + r * 0.045; rod(o, Array.from({ length: 45 }, (_, k) => { const a = k / 44 * Math.PI * 2, d = girth(y) + 0.0035 * Math.sin(a * 11 + r * Math.PI); return [Math.cos(a) * d, y, Math.sin(a) * d, 0.0085]; }), r % 2 ? split : cane, 4); }
  for (let k = 0; k < 22; k++) { const a = (k + 0.5) / 22 * Math.PI * 2; rod(o, [0, 0.11, 0.22, 0.33].map(y => [Math.cos(a) * (girth(y) + 0.003), y, Math.sin(a) * (girth(y) + 0.003), 0.0055]), dark, 4); }
  rod(o, Array.from({ length: 29 }, (_, k) => { const a = k / 28 * Math.PI * 2; return [Math.cos(a) * girth(0.33), 0.335, Math.sin(a) * girth(0.33), 0.0125]; }), dark, 7);
  for (const z of [-0.008, 0.008]) rod(o, Array.from({ length: 17 }, (_, k) => { const a = k / 16 * Math.PI; return [Math.cos(a) * 0.248, 0.24 + Math.pow(Math.sin(a), 0.7) * 0.44, z + 0.004 * Math.sin(k * 1.7), 0.0095]; }), split, 7);
  sheet(o, (u, v) => { const a = u * Math.PI * 2, r = 0.232 * v, y = 0.335 - 0.05 * v * v + 0.022 * Math.sin(a * 3 + v * 5) * (1 - v * 0.5) + 0.012 * Math.sin(a * 7 - v * 9); return [Math.cos(a) * r, y, Math.sin(a) * r]; }, 30, 8, (u, v) => nets[(Math.floor(u * 30) + Math.floor(v * 8)) % 2]);
  for (const [x, y, z, c] of [[0.09, 0.36, 0.06, float], [-0.07, 0.355, -0.1, white]]) lump(o, x, y, z, 0.036, 0.03, 0.036, c, 7, 12);
  sheet(o, (u, v) => { const a = 2.2 + (v - 0.5) * 0.7, out = u < 0.3 ? 0.2 + u * 0.26 : 0.278 + 0.012 * Math.sin(v * 9), y = u < 0.3 ? 0.33 + 0.035 * Math.sin(u / 0.3 * Math.PI) : 0.33 - (u - 0.3) * 0.3; return [Math.cos(a) * out, y, Math.sin(a) * out]; }, 8, 6, (u, v) => nets[(Math.floor(u * 8) + Math.floor(v * 6)) % 2]);
}); };
export const TOWN_PROPS = { kios_baju: kiosk, kios_toko: corner, papan_motor: board, parcel, medkit, cable: coil, driftwood, sluice: gate, basket: creel };
/// What is only made once somebody orders it: `food_nasi`, `food_nasi_half`, `food_nasi_done`, `cup_kopi`, `cup_kopi_done`,
/// and, while one drinks, `cup_kopi_up` and `cup_kopi_under`.
export function ware(name) {
  const [, kind, id, state, only] = /^(food|cup)_([a-z]+?)(?:_(half|done))?(?:_(up|under))?$/.exec(name) || [];
  if (kind === 'food' && DISHES[id]) return dish(id, state === 'half' ? 0.5 : state === 'done' ? 0 : 1);
  return kind === 'cup' && CUPS[id] ? cup(id, state ? 0 : 1, only) : null;
}
