// Island Story: what makes a harbour of small fast boats: the boat itself with its cabin, its open stern and its outboards, the
// ticket windows, the board of departures, the gate of a jetty, the number of a berth, rows of seats, luggage, a bollard, a
// rail, a life ring; and the great kites that a village flies over the sea. All modelled here, none surveyed. The words painted
// on them are plain ones, no company's.

import { beam, brick, quad } from './shapes.js';
import { lump, rod, turned } from './refine.js';
import { ACCENT, CLOTH, LIT, OWN, made } from './seaware.js';
import { Dye, sheet } from './townware.js';
import { span, write } from './signs.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, f) => a + (b - a) * f;
/// Text `high` tall centred on x.
const centred = (o, text, x, y, z, high, part) => write(o, text, x - span(text) * high / 12, y, z, high, part);

// ------------------------------------------------------------------------------------------------ the boat

/// Metres, from the middle of the boat: its bow is at +z. `deck`: the floor of the open stern, over the water.
export const BOAT = { stern: -7.4, long: 15, half: 1.75, deck: 0.62, seat: [-4.75, 1.07], door: -4.2 };
const LEVEL = 1.12;                                                // the gunwale amidships
const wide = t => BOAT.half * (t < 0.5 ? 0.95 + 0.05 * Math.sin(Math.PI * t) : Math.max(0.03, 1 - ((t - 0.5) / 0.5) ** 2.3));
const sheer = t => LEVEL + 0.72 * Math.max(0, t - 0.38) ** 2 / 0.38, keel = t => -0.4 + 1.25 * Math.max(0, t - 0.72) ** 2 / 0.078;
const at = t => BOAT.stern + BOAT.long * t;

/// Its hull across: from one gunwale down round the chine to the keel and up again, v from 0 to 1.
function skin(t, v) {
  const s = Math.abs(v * 2 - 1), side = v < 0.5 ? -1 : 1, w = wide(t), top = sheer(t), low = Math.min(keel(t), top - 0.06), chine = mix(low, top, 0.3);
  const f = s < 0.45 ? s / 0.45 : (s - 0.45) / 0.55;
  return s < 0.45 ? [side * w * 0.8 * f, mix(low, chine, f ** 1.6), at(t)] : [side * w * mix(0.8, 1, f ** 0.8), mix(chine, top, f), at(t)];
}

function fastboat(fine) {
  const dye = new Dye(), white = dye.of('#eeece4'), paint = dye.of('#ffffff'), under = dye.of('#24465c'), glass = dye.of('#27363f'), pale = dye.of('#5d7580'), floor = dye.of('#b9b4a6'), dark = dye.of('#23272b'), steel = dye.of('#b9c0c2'), seat = dye.of('#2f5f7c');
  const orange = dye.of('#e2682a'), grey = dye.of('#8f979a'), red = dye.of('#c8202f'), lamp = dye.of('#fff1c9');
  const cabin = { back: -4.05, front: 2.55, low: 1.05, high: 2.62 }, inner = z => Math.min(1.56, wide((z - BOAT.stern) / BOAT.long) - 0.12);
  return made(dye, o => {
    sheet(o, (u, v) => skin(u, v), fine ? 26 : 10, fine ? 18 : 8, (u, v) => { const s = Math.abs(v * 2 - 1); return s < 0.52 ? under : s > 0.80 && s < 0.90 ? paint : white; });
    rod(o, Array.from({ length: fine ? 14 : 6 }, (_, i, a = i / (fine ? 13 : 5)) => [wide(a), sheer(a), at(a), 0.045]), dark, fine ? 6 : 4);
    rod(o, Array.from({ length: fine ? 14 : 6 }, (_, i, a = i / (fine ? 13 : 5)) => [-wide(a), sheer(a), at(a), 0.045]), dark, fine ? 6 : 4);
    // the transom, the open stern with its benches, the foredeck
    brick(o, -1.66, 1.66, -0.3, 0.98, BOAT.stern, BOAT.stern + 0.1, white);
    quad(o, [-1.62, BOAT.deck, cabin.back], [1.62, BOAT.deck, cabin.back], [1.62, BOAT.deck, BOAT.stern + 0.1], [-1.62, BOAT.deck, BOAT.stern + 0.1], floor);
    for (const s of [-1, 1]) brick(o, s > 0 ? 1.2 : -1.6, s > 0 ? 1.6 : -1.2, BOAT.deck, 1.0, -6.4, -4.7, white, seat);
    brick(o, -1.05, 1.05, BOAT.deck, 1.0, -5.95, -5.42, white, seat); brick(o, -1.05, 1.05, 1.0, 1.42, -6.0, -5.92, seat);
    sheet(o, (u, v) => { const t = mix(0.655, 0.995, u), w = wide(t) - 0.03; return [(v * 2 - 1) * w, sheer(t) - 0.04 + 0.07 * (1 - (v * 2 - 1) ** 2), at(t)]; }, fine ? 9 : 4, fine ? 6 : 2, () => white);
    // the cabin: a dark band of windows between white walls, its front raked
    for (const s of [-1, 1]) {
      const n = fine ? 7 : 1, zs = Array.from({ length: n + 1 }, (_, k) => mix(cabin.back, cabin.front - 0.25, k / n));
      for (let k = 0; k < n; k++) {
        const [a, b] = [zs[k], zs[k + 1]], wall = (y0, y1, za, zb, out, part) => { const xa = s * (inner(za) + out), xb = s * (inner(zb) + out), c = [[xa, y0, za], [xb, y0, zb], [xb, y1, zb], [xa, y1, za]]; quad(o, ...(s > 0 ? [c[1], c[0], c[3], c[2]] : c), part); };
        wall(cabin.low - 0.1, cabin.high, a, b, 0, white);
        const m = fine ? 0.07 : 0.05; wall(1.52, 2.26, a + m, b - m, 0.012, glass); if (fine) { wall(1.98, 2.2, a + m + 0.05, b - m - 0.2, 0.016, pale); wall(1.2, 1.28, a, b, 0.012, paint); }
      }
    }
    const f = cabin.front, wf = inner(f), top = [[-1.38, cabin.high, f - 0.75], [1.38, cabin.high, f - 0.75]];
    quad(o, [-wf, 1.5, f], [wf, 1.5, f], top[1], top[0], white); quad(o, [-wf, 1.0, f + 0.06], [wf, 1.0, f + 0.06], [wf, 1.5, f], [-wf, 1.5, f], white);
    for (const [a, b] of fine ? [[-0.94, -0.34], [-0.3, 0.3], [0.34, 0.94]] : [[-0.94, 0.94]]) { const p = (u, h) => [mix(wf, 1.38, h) * u, mix(1.5, cabin.high, h) , f - 0.75 * h + 0.02]; quad(o, p(a, 0.12), p(b, 0.12), p(b, 0.86), p(a, 0.86), glass); }
    for (const s of [-1, 1]) { const c = [[s * wf, 1.0, f], [s * wf, 1.5, f], [s * 1.38, cabin.high, f - 0.75], [s * inner(f - 0.25), cabin.low, f - 0.3]]; quad(o, ...(s > 0 ? c : [...c].reverse()), white); }
    brick(o, -1.52, -0.42, BOAT.deck, cabin.high, cabin.back - 0.04, cabin.back + 0.04, white); brick(o, 0.42, 1.52, BOAT.deck, cabin.high, cabin.back - 0.04, cabin.back + 0.04, white);
    quad(o, [-0.42, BOAT.deck, cabin.back + 0.03], [0.42, BOAT.deck, cabin.back + 0.03], [0.42, cabin.high - 0.25, cabin.back + 0.03], [-0.42, cabin.high - 0.25, cabin.back + 0.03], dark);
    if (fine) for (const s of [-1, 1]) quad(o, [s * 0.95 - 0.36, 1.5, cabin.back - 0.05], [s * 0.95 + 0.36, 1.5, cabin.back - 0.05], [s * 0.95 + 0.36, 2.2, cabin.back - 0.05], [s * 0.95 - 0.36, 2.2, cabin.back - 0.05], glass);
    // the roof, a little rounded, its edge painted; what is carried on it
    sheet(o, (u, v) => [(v * 2 - 1) * 1.66, cabin.high + 0.05 + 0.11 * (1 - (v * 2 - 1) ** 2), mix(cabin.back - 0.55, f - 0.5, u)], fine ? 6 : 2, fine ? 8 : 2, () => white);
    for (const s of [-1, 1]) brick(o, s > 0 ? 1.6 : -1.68, s > 0 ? 1.68 : -1.6, cabin.high - 0.05, cabin.high + 0.09, cabin.back - 0.55, f - 0.5, paint);
    brick(o, -1.66, 1.66, cabin.high - 0.05, cabin.high + 0.07, f - 0.52, f - 0.46, paint);
    brick(o, -0.7, 0.7, cabin.high + 0.12, cabin.high + 0.46, -1.9, -0.3, orange); brick(o, -0.5, 0.5, cabin.high + 0.12, cabin.high + 0.36, 0.1, 0.8, white);
    // the outboards
    for (const x of [-1.1, -0.37, 0.37, 1.1]) {
      if (fine) { turned(o, x, BOAT.stern - 0.28, [[0.1, 0.72], [0.19, 0.8], [0.21, 1.1], [0.19, 1.34], [0.1, 1.46], [0.01, 1.48]], dark, 10, 1.3); turned(o, x, BOAT.stern - 0.28, [[0.216, 1.12], [0.216, 1.2]], paint, 10, 1.3); } else brick(o, x - 0.19, x + 0.19, 0.74, 1.46, BOAT.stern - 0.52, BOAT.stern - 0.04, dark);
      brick(o, x - 0.08, x + 0.08, -0.55, 0.76, BOAT.stern - 0.38, BOAT.stern - 0.16, grey);
    }
    // a mast with its light, the flag at the stern
    rod(o, [[0, cabin.high + 0.1, 1.5, 0.03], [0, cabin.high + 0.95, 1.4, 0.02]], steel, 5); lump(o, 0, cabin.high + 0.99, 1.4, 0.06, 0.07, 0.06, lamp, 4, 8);
    rod(o, [[1.5, 0.9, BOAT.stern + 0.16, 0.018], [1.5, 2.5, BOAT.stern + 0.06, 0.014]], steel, 5);
    for (const [y, part] of [[2.26, red], [2.02, white]]) sheet(o, (u, v) => [1.5 + 0.02 * Math.sin(u * 7), y + v * 0.24, BOAT.stern + 0.05 - u * 0.62], fine ? 7 : 2, 1, () => part);
    if (!fine) return;
    // the rails: round the bow, along the roof, across the stern; fenders and mooring lines on the side of the jetty
    for (const s of [-1, 1]) {
      const run = [0.67, 0.75, 0.83, 0.91, 0.97].map(t => [s * Math.max(0.05, wide(t) - 0.08), sheer(t) + 0.62, at(t), 0.02]); rod(o, run, steel, 5);
      for (const p of run) rod(o, [[p[0], p[1] - 0.62, p[2], 0.016], [p[0], p[1], p[2], 0.016]], steel, 5);
      rod(o, [[s * 1.5, cabin.high + 0.34, cabin.back - 0.4, 0.018], [s * 1.5, cabin.high + 0.34, 1.4, 0.018]], steel, 5);
      for (const z of [-4.3, -2.6, -0.9, 0.8]) rod(o, [[s * 1.5, cabin.high + 0.08, z, 0.014], [s * 1.5, cabin.high + 0.34, z, 0.014]], steel, 4);
      rod(o, [[s * 1.55, 0.9, -7.2, 0.02], [s * 1.55, 1.5, -7.2, 0.02], [s * 1.55, 1.5, -6.5, 0.02], [s * 1.55, 0.9, -6.4, 0.02]], steel, 5);
      for (const z of [-5.6, -1.4, 2.2]) { rod(o, [[s * 1.72, 1.1, z, 0.012], [s * 1.87, 0.86, z, 0.012]], dark, 4); rod(o, [[s * 1.86, 0.86, z, 0.04], [s * 1.87, 0.78, z, 0.1], [s * 1.87, 0.34, z, 0.1], [s * 1.86, 0.26, z, 0.04]], orange, 8); }
      for (let k = 0; k < 3; k++) lump(o, s * 1.32, 1.12, -6.15 + k * 0.55, 0.13, 0.1, 0.2, orange, 4, 8);           // life jackets on the side benches
    }
  }, { [paint]: ACCENT, [lamp]: LIT });
}

// ------------------------------------------------------------------------------------------------ on the quay

/// Three ticket windows under one roof, seven metres wide, facing +z.
function windows() {
  const dye = new Dye(), wall = dye.of('#e9e3d4'), foot = dye.of('#8b8577'), blue = dye.of('#1f5a7a'), white = dye.of('#f7f5ee'), wood = dye.of('#8a5e39'), dark = dye.of('#2c3336'), glow = dye.of('#f2dca8'), paper = dye.of('#dcd4bd'), steel = dye.of('#a9b0b2'), tile = dye.of('#a9583c'), edge = dye.of('#8d4630');
  return made(dye, o => {
    brick(o, -3.5, 3.5, 0, 0.32, -1.5, 0.0, foot); brick(o, -3.45, 3.45, 0.32, 1.02, -1.45, -0.05, wall); brick(o, -3.45, 3.45, 2.12, 2.86, -1.45, -0.05, wall); brick(o, -3.45, 3.45, 1.02, 2.12, -1.45, -1.3, glow);
    for (const x of [-3.45, -1.27, 1.11, 3.19]) brick(o, x, x + 0.26, 1.02, 2.12, -1.45, -0.05, wall);
    [-2.23, 0.05, 2.28].forEach((x, k) => {
      brick(o, x - 0.98, x + 0.98, 0.98, 1.05, -0.2, 0.34, wood);
      quad(o, [x - 0.92, 1.3, -0.1], [x + 0.92, 1.3, -0.1], [x + 0.92, 1.36, -0.1], [x - 0.92, 1.36, -0.1], steel);
      for (const s of [-1, 1]) rod(o, [[x + s * 0.3, 1.05, -0.1, 0.012], [x + s * 0.3, 2.12, -0.1, 0.012]], steel, 5);
      brick(o, x + 0.44, x + 0.84, 1.05, 1.32, -0.66, -0.62, dark); brick(o, x - 0.8, x - 0.5, 1.05, 1.09, -0.5, -0.2, paper);
      brick(o, x - 0.24, x + 0.24, 2.17, 2.55, -0.05, 0.02, blue); centred(o, String(k + 1), x, 2.24, 0.03, 0.24, white);
    });
    // a tiled roof over whoever queues, on two posts
    for (const s of [-1, 1]) { rod(o, [[s * 3.3, 0, 1.75, 0.075], [s * 3.3, 2.72, 1.75, 0.065]], wood, 8); brick(o, s * 3.3 - 0.16, s * 3.3 + 0.16, 0, 0.3, 1.59, 1.91, foot); }
    beam(o, [-3.6, 2.76, 1.75], [3.6, 2.76, 1.75], 0.14, wood);
    for (let k = 0; k < 9; k++) { const a = k / 9, b = (k + 1.12) / 9, p = t => [mix(3.66, 2.78, t), mix(-1.7, 2.35, t)]; quad(o, [-3.95, p(b)[0] + 0.02, p(b)[1]], [3.95, p(b)[0] + 0.02, p(b)[1]], [3.95, p(a)[0] + 0.05, p(a)[1]], [-3.95, p(a)[0] + 0.05, p(a)[1]], k % 2 ? tile : edge); }
    quad(o, [3.95, 2.72, 2.35], [-3.95, 2.72, 2.35], [-3.95, 3.6, -1.7], [3.95, 3.6, -1.7], wood);
    brick(o, -1.5, 1.5, 2.86, 3.42, 2.2, 2.28, blue); centred(o, 'LOKET TIKET', 0, 3.0, 2.29, 0.27, white);
  }, { [glow]: LIT });
}

/// The board of departures: `text`, lines cut by a slash, each a place and its hours cut by a semicolon. Read from +z.
export function departures(text = '') {
  const dye = new Dye(), face = dye.of('#12394f'), rim = dye.of('#8a5e39'), white = dye.of('#f4f2ea'), gold = dye.of('#f2c14e'), dim = dye.of('#2c5a72'), foot = dye.of('#8b8577'), back = dye.of('#7f8888'), rows = text.split('/').map(r => r.split(';'));
  const W = 4.1, low = 1.05, H = 0.95 + rows.length * 0.36;
  return made(dye, o => {
    for (const s of [-1, 1]) { rod(o, [[s * (W / 2 - 0.2), 0, -0.1, 0.06], [s * (W / 2 - 0.2), low + H + 0.12, -0.1, 0.055]], rim, 8); brick(o, s * (W / 2 - 0.2) - 0.15, s * (W / 2 - 0.2) + 0.15, 0, 0.24, -0.25, 0.05, foot); }
    brick(o, -W / 2, W / 2, low, low + H, -0.05, 0, back); quad(o, [-W / 2 + 0.05, low + 0.05, 0.006], [W / 2 - 0.05, low + 0.05, 0.006], [W / 2 - 0.05, low + H - 0.05, 0.006], [-W / 2 + 0.05, low + H - 0.05, 0.006], face);
    for (const [y0, y1] of [[low - 0.03, low + 0.05], [low + H - 0.05, low + H + 0.03]]) brick(o, -W / 2 - 0.04, W / 2 + 0.04, y0, y1, -0.07, 0.03, rim);
    for (const s of [-1, 1]) brick(o, s * W / 2 - 0.04, s * W / 2 + 0.04, low, low + H, -0.07, 0.03, rim);
    centred(o, 'KEBERANGKATAN', 0, low + H - 0.44, 0.012, 0.24, gold);
    rows.forEach(([where, hours = ''], k) => {
      const y = low + H - 0.86 - k * 0.36; if (k % 2 === 0) quad(o, [-W / 2 + 0.1, y - 0.08, 0.009], [W / 2 - 0.1, y - 0.08, 0.009], [W / 2 - 0.1, y + 0.26, 0.009], [-W / 2 + 0.1, y + 0.26, 0.009], dim);
      write(o, where, -W / 2 + 0.2, y, 0.012, 0.18, white); write(o, hours, W / 2 - 0.2 - span(hours) * 0.03, y, 0.012, 0.18, gold);
    });
  });
}

/// The gate of a jetty, 3.2 m wide inside, read from +z: a beam with `text` and, on the right, the desk where one is checked in.
export function gate(text = 'DERMAGA') {
  const dye = new Dye(), post = dye.of('#e9e3d4'), blue = dye.of('#1f5a7a'), white = dye.of('#f7f5ee'), wood = dye.of('#8a5e39'), foot = dye.of('#8b8577'), red = dye.of('#b8432f'), gold = dye.of('#d9a63a'), dark = dye.of('#2c3336');
  return made(dye, o => {
    for (const s of [-1, 1]) { brick(o, s * 1.85 - 0.24, s * 1.85 + 0.24, 0, 0.5, -0.24, 0.24, foot); brick(o, s * 1.85 - 0.17, s * 1.85 + 0.17, 0.5, 2.75, -0.17, 0.17, post); brick(o, s * 1.85 - 0.21, s * 1.85 + 0.21, 2.3, 2.42, -0.21, 0.21, red); }
    brick(o, -2.25, 2.25, 2.75, 3.36, -0.13, 0.13, blue); for (const z of [0.135, -0.135]) if (z > 0) centred(o, text, 0, 2.92, z, 0.28, white);
    brick(o, -2.4, 2.4, 3.36, 3.46, -0.3, 0.3, red); for (let k = 0; k < 3; k++) brick(o, -2.1 + k * 0.4, 2.1 - k * 0.4, 3.46 + k * 0.13, 3.6 + k * 0.13, -0.24 + k * 0.05, 0.24 - k * 0.05, k % 2 ? gold : red);
    brick(o, 2.4, 3.6, 0, 0.98, 0.1, 0.62, wood); brick(o, 2.34, 3.66, 0.98, 1.03, 0.04, 0.68, post); brick(o, 2.6, 2.95, 1.03, 1.07, 0.2, 0.5, white); lump(o, 3.35, 1.1, 0.35, 0.11, 0.07, 0.08, dark, 4, 8);
  });
}

/// The number of a berth and where its boat goes, on a post at the head of the finger; read from +z.
export function berth(text = '1') {
  const dye = new Dye(), blue = dye.of('#1f5a7a'), white = dye.of('#f7f5ee'), gold = dye.of('#f2c14e'), steel = dye.of('#a9b0b2'), [n, where = ''] = text.split(';');
  return made(dye, o => {
    rod(o, [[0, 0, 0, 0.045], [0, 2.35, 0, 0.04]], steel, 8); brick(o, -0.62, 0.62, 1.52, 2.3, 0.03, 0.07, blue);
    centred(o, n, 0, 1.86, 0.075, 0.34, gold); centred(o, where, 0, 1.62, 0.075, 0.12, white);
  });
}

/// Four seats in a row, looking along +z.
function seats() {
  const dye = new Dye(), shell = dye.of('#2f6f8f'), steel = dye.of('#a9b0b2');
  return made(dye, o => {
    beam(o, [-1.1, 0.36, 0], [1.1, 0.36, 0], 0.07, steel); for (const s of [-1, 1]) { beam(o, [s * 0.85, 0, -0.24], [s * 0.85, 0, 0.26], 0.05, steel); beam(o, [s * 0.85, 0, 0], [s * 0.85, 0.36, 0], 0.06, steel); }
    for (const x of [-0.84, -0.28, 0.28, 0.84]) sheet(o, (u, v) => { const w = (u - 0.5) * 0.5, bow = 0.03 * (1 - (2 * u - 1) ** 2); return v < 0.5 ? [x + w, 0.435 - bow + 0.05 * Math.max(0, 0.12 - v) , 0.24 - v * 0.88] : [x + w, 0.435 + (v - 0.5) * 0.86, -0.2 - (v - 0.5) * 0.22 - bow]; }, 5, 9, () => shell);
  });
}

/// A roof to wait under: 9 m by 4.6, a white cloth stretched over a light frame, open all round.
function shade() {
  const dye = new Dye(), cloth = dye.of('#f1eee4'), post = dye.of('#c9cfd0'), foot = dye.of('#8b8577');
  return made(dye, o => {
    const xs = [-4.2, 0, 4.2], y = (u, v) => 3.35 - 0.55 * Math.abs(v * 2 - 1) ** 1.5 - 0.22 * Math.sin(Math.PI * ((u * 2) % 1)) * (0.4 + 0.6 * Math.abs(v * 2 - 1));
    sheet(o, (u, v) => [(u - 0.5) * 9, y(u, v), (v - 0.5) * 4.6], 24, 10, () => cloth);
    for (const x of xs) for (const s of [-1, 1]) { rod(o, [[x, 0, s * 2.05, 0.06], [x, 2.78, s * 2.05, 0.05]], post, 8); brick(o, x - 0.16, x + 0.16, 0, 0.12, s * 2.05 - 0.16, s * 2.05 + 0.16, foot); rod(o, [[x, 2.3, s * 2.05, 0.025], [x, 3.0, s * 1.1, 0.022]], post, 5); }
  });
}

/// A suitcase on its wheels, its handle drawn out along -z; the copy's colour.
function suitcase(o, x, z, w, h, d, shell, dark, steel, pulled = true) {
  brick(o, x - w / 2, x + w / 2, 0.06, h, z - d / 2, z + d / 2, shell); for (let k = -1; k <= 1; k++) brick(o, x + k * w * 0.28 - 0.012, x + k * w * 0.28 + 0.012, 0.09, h - 0.04, z + d / 2, z + d / 2 + 0.008, dark);
  for (const s of [-1, 1]) { lump(o, x + s * (w / 2 - 0.05), 0.035, z - d / 2 + 0.03, 0.02, 0.035, 0.035, dark, 3, 7); lump(o, x + s * (w / 2 - 0.05), 0.035, z + d / 2 - 0.03, 0.02, 0.035, 0.035, dark, 3, 7); if (pulled) rod(o, [[x + s * 0.09, h - 0.01, z - d / 2 + 0.03, 0.008], [x + s * 0.09, h + 0.42, z - d / 2 + 0.03, 0.008]], steel, 4); }
  if (pulled) rod(o, [[x - 0.1, h + 0.42, z - d / 2 + 0.03, 0.014], [x + 0.1, h + 0.42, z - d / 2 + 0.03, 0.014]], dark, 5);
}
const kit = dye => [dye.of('#ffffff'), dye.of('#24282b'), dye.of('#a9b0b2')];
const valise = () => { const dye = new Dye(), k = kit(dye); return made(dye, o => suitcase(o, 0, 0, 0.42, 0.62, 0.25, ...k), { 0: ACCENT }); };
/// The same with its handle down, to carry by the grip on top.
const koper = () => { const dye = new Dye(), k = kit(dye); k[0] = dye.of('#c9402f'); return made(dye, o => { suitcase(o, 0, 0, 0.42, 0.6, 0.25, ...k, false); rod(o, [[-0.07, 0.6, 0, 0.012], [-0.07, 0.635, 0, 0.012], [0.07, 0.635, 0, 0.012], [0.07, 0.6, 0, 0.012]], k[1], 6); }); };

/// A porter's trolley, loaded: its handle at -z.
function trolley() {
  const dye = new Dye(), k = kit(dye), wood = dye.of('#94694a'), others = ['#35506b', '#8b3b34', '#3f6b4c', '#c7a24b', '#5b5560'].map(h => dye.of(h));
  return made(dye, o => {
    brick(o, -0.5, 0.5, 0.27, 0.33, -0.8, 0.8, wood); for (const s of [-1, 1]) { for (const z of [-0.55, 0.55]) rod(o, [[s * 0.42 - 0.03, 0.13, z, 0.13], [s * 0.42 + 0.03, 0.13, z, 0.13]], k[1], 12); rod(o, [[s * 0.44, 0.33, -0.78, 0.018], [s * 0.44, 1.02, -0.98, 0.018]], k[2], 6); }
    rod(o, [[-0.44, 1.02, -0.98, 0.02], [0.44, 1.02, -0.98, 0.02]], k[2], 6);
    [[-0.22, -0.4, 0.46, 0.66, 0.26], [0.26, -0.42, 0.4, 0.56, 0.24], [-0.24, 0.02, 0.42, 0.6, 0.26], [0.22, 0.04, 0.46, 0.7, 0.26], [0, 0.46, 0.66, 0.44, 0.34]].forEach(([x, z, w, h, d], i) => { brick(o, x - w / 2, x + w / 2, 0.33, 0.33 + h, z - d / 2, z + d / 2, others[i]); brick(o, x - 0.09, x + 0.09, 0.33 + h, 0.36 + h, z - 0.015, z + 0.015, k[1]); });
    lump(o, -0.05, 1.06, 0.03, 0.3, 0.16, 0.2, others[2], 5, 10);
  }, { 0: ACCENT });
}

/// An iron bollard, a rope round it.
function bollard() {
  const dye = new Dye(), iron = dye.of('#3a3f42'), rope = dye.of('#b9a57c');
  return made(dye, o => { turned(o, 0, 0, [[0.19, 0], [0.19, 0.04], [0.11, 0.08], [0.1, 0.32], [0.17, 0.38], [0.17, 0.45], [0.02, 0.49]], iron, 12); rod(o, Array.from({ length: 27 }, (_, k) => { const a = k / 9 * TAU; return [Math.cos(a) * 0.125, 0.12 + k * 0.0055, Math.sin(a) * 0.125, 0.017]; }), rope, 5); });
}

/// Two metres of a jetty's rail, along z.
function rail() {
  const dye = new Dye(), post = dye.of('#d5dadb'), rope = dye.of('#f0ede3');
  return made(dye, o => { rod(o, [[0, 0, 0, 0.035], [0, 1.02, 0, 0.032]], post, 7); lump(o, 0, 1.03, 0, 0.045, 0.04, 0.045, post, 4, 8); for (const y of [0.55, 0.95]) rod(o, Array.from({ length: 6 }, (_, k) => [0, y - 0.05 * Math.sin(k / 5 * Math.PI), k * 0.4, 0.016]), rope, 5); });
}

/// The bridge from the shore to a jetty: thirty metres along z, 2.4 wide, a light frame of steel on either side.
function gangway(fine) {
  const dye = new Dye(), steel = dye.of('#c9d0d2'), plank = dye.of('#a08a6c'), gap = dye.of('#6f5f4a'), pale = dye.of('#eef0ee'), L = 15, bays = fine ? 12 : 6;
  return made(dye, o => {
    brick(o, -1.2, 1.2, 0.02, 0.1, -L, L, gap); const n = fine ? 100 : 1; for (let k = 0; k < n; k++) { const z = -L + k * 2 * L / n; quad(o, [-1.18, 0.112, z + 2 * L / n - (fine ? 0.02 : 0)], [1.18, 0.112, z + 2 * L / n - (fine ? 0.02 : 0)], [1.18, 0.112, z], [-1.18, 0.112, z], plank); }
    for (const s of [-1, 1]) {
      const x = s * 1.24; beam(o, [x, 0.14, -L], [x, 0.14, L], 0.09, steel); beam(o, [x, 1.1, -L], [x, 1.1, L], 0.07, pale);
      for (let k = 0; k <= bays; k++) { const z = -L + k * 2 * L / bays; beam(o, [x, 0.14, z], [x, 1.1, z], 0.05, steel); if (k < bays) { const e = z + 2 * L / bays; beam(o, k % 2 ? [x, 0.18, z] : [x, 1.06, z], k % 2 ? [x, 1.06, e] : [x, 0.18, e], 0.035, steel); if (fine) beam(o, [x, 0.62, z], [x, 0.62, e], 0.025, steel); } }
    }
  });
}

/// A lamp of the jetty with a life ring on it.
function beacon() {
  const dye = new Dye(), post = dye.of('#d5dadb'), glow = dye.of('#fff0c4'), red = dye.of('#d2452f'), white = dye.of('#f4f1e8'), cap = dye.of('#2f3b40');
  return made(dye, o => {
    rod(o, [[0, 0, 0, 0.06], [0, 2.9, 0, 0.045]], post, 8); turned(o, 0, 0, [[0.1, 2.9], [0.13, 2.95], [0.12, 3.18], [0.1, 3.2]], glow, 10); turned(o, 0, 0, [[0.19, 3.2], [0.17, 3.24], [0.02, 3.32]], cap, 10);
    const ring = Array.from({ length: 21 }, (_, k) => { const a = k / 20 * TAU; return [Math.cos(a) * 0.27, 1.35 + Math.sin(a) * 0.27, 0.11, 0.055]; });
    for (let k = 0; k < 20; k += 5) { rod(o, ring.slice(k, k + 4), white, 7); rod(o, ring.slice(k + 3, k + 6), red, 7); }
  }, { [glow]: LIT });
}

// ------------------------------------------------------------------------------------------------ the kites of the coast

/// A village kite high over the shore, with its line down to the ground at the middle: `fish`, the broad one that sways, or
/// `dragon`, whose tail is as long as a street is wide. They fly downwind, towards -z.
function kite(kind) {
  const dye = new Dye(), red = dye.of('#c5342b'), black = dye.of('#1f1d1e'), white = dye.of('#f3efe2'), gold = dye.of('#e0ab38'), cane = dye.of('#b48f52'), line_ = dye.of('#e8e4d6'), high = kind === 'dragon' ? 52 : 38, away = kind === 'dragon' ? -44 : -30;
  const p = (x, y, z) => [x, high + y * 0.86 - z * 0.3, away + y * -0.5 - z * 0.95];           // its own plane leans on the wind
  return made(dye, o => {
    rod(o, Array.from({ length: 13 }, (_, k) => { const t = k / 12; return [0, 1.1 + (high - 1.1) * (t * 0.8 + 0.2 * t * t), away * (1.12 * t - 0.12 * t * t), 0.022]; }), line_, 3);
    turned(o, 0, 0, [[0.05, 0.75], [0.13, 0.8], [0.13, 1.1], [0.05, 1.15]], cane, 8);
    const wing = kind === 'dragon' ? 3.1 : 2.6;
    for (const s of [-1, 1]) sheet(o, (u, v) => { const w = u * wing, lead = 0.75 - 0.95 * u * u, trail = -0.55 + 0.75 * u ** 1.5 + 0.12 * Math.sin(u * 14); return p(s * w, mix(lead, Math.min(trail, lead - 0.02), v), 0.22 * u * u); }, 14, 4, (u, v) => (u > 0.72 ? black : v < 0.2 ? gold : u > 0.42 ? white : red));
    for (const s of [-1, 1]) sheet(o, (u, v) => p(s * (0.06 + u * (0.55 + v * 0.65)), -0.5 - v * 1.7, 0.1 * v), 4, 5, (u, v) => (v > 0.68 ? black : u > 0.6 ? white : red));
    rod(o, [[...p(-wing, -0.18, 0.2), 0.02], [...p(-1.2, 0.62, 0.02), 0.025], [...p(0, 0.76, 0), 0.03], [...p(1.2, 0.62, 0.02), 0.025], [...p(wing, -0.18, 0.2), 0.02]], cane, 4);
    if (kind === 'dragon') {
      lump(o, ...p(0, 1.05, -0.1), 0.3, 0.34, 0.42, red, 6, 10); lump(o, ...p(0, 1.35, 0), 0.2, 0.16, 0.2, gold, 5, 8);
      sheet(o, (u, v) => p((v - 0.5) * (0.95 - 0.4 * u), -2.1 - u * 19, 0.6 * Math.sin(u * 9) + 2.4 * u), 34, 2, u => [red, white, black][Math.floor(u * 34) % 3]);
    } else for (const s of [-0.75, 0.75]) sheet(o, (u, v) => p(s + (v - 0.5) * 0.3, -2.15 - u * 4.2, 0.3 * Math.sin(u * 7) + 0.5 * u), 12, 1, u => (Math.floor(u * 6) % 2 ? white : red));
  }, { [red]: CLOTH, [white]: CLOTH, [black]: CLOTH }, (x, y) => clamp((high - 1 - y) / (kind === 'dragon' ? 18 : 6), 0.06, 1));
}

export const BOAT_PROPS = {
  fastboat: () => fastboat(true), fastboat_far: () => fastboat(false), ticket_windows: windows, seat_row: seats, wait_shade: shade, suitcase: valise, koper, luggage_trolley: trolley, bollard, quay_rail: rail, quay_lamp: beacon, gangway: () => gangway(true), gangway_far: () => gangway(false),
  kite_fish: () => kite('fish'), kite_dragon: () => kite('dragon'),
};
/// What bears the words of a scene (signs.js, WRITTEN).
export const BOAT_WORDS = { boat_board: departures, boat_gate: gate, berth_sign: berth };
