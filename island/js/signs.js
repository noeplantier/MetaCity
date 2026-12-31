// Island Story: the green signs of the big roads, a direction and an arrow, written stroke by stroke. What one says is in
// the town's scene: { text } on a `road_sign`, in capitals.
import { brick, quad } from './shapes.js';
import { rod } from './refine.js';
import { Dye } from './townware.js';
import { made } from './seaware.js';

// Letters as lines on a grid 6 high, their widths taken from the points.
const PEN = {
  A: [[[0, 0], [2.1, 6], [4.2, 0]], [[0.8, 2.1], [3.4, 2.1]]],
  B: [[[2.6, 3.1], [0, 3.1], [0, 6], [2.5, 6], [3.5, 5.3], [3.5, 3.9], [2.6, 3.1], [3.9, 2.3], [3.9, 0.9], [2.8, 0], [0, 0], [0, 3.1]]],
  C: [[[4, 4.7], [3.1, 5.7], [2, 6], [0.9, 5.6], [0, 4.2], [0, 1.8], [0.9, 0.4], [2, 0], [3.1, 0.3], [4, 1.3]]],
  D: [[[0, 0], [0, 6], [2.2, 6], [3.5, 5.2], [4, 3.8], [4, 2.2], [3.5, 0.8], [2.2, 0], [0, 0]]],
  E: [[[3.6, 6], [0, 6], [0, 0], [3.6, 0]], [[0, 3.1], [3, 3.1]]],
  F: [[[3.6, 6], [0, 6], [0, 0]], [[0, 3.1], [3, 3.1]]],
  G: [[[4, 4.7], [3.1, 5.7], [2, 6], [0.9, 5.6], [0, 4.2], [0, 1.8], [0.9, 0.4], [2, 0], [3.2, 0.3], [4, 1.2], [4, 2.8], [2.3, 2.8]]],
  H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3.1], [4, 3.1]]],
  I: [[[0, 0], [0, 6]]],
  J: [[[2.8, 6], [2.8, 1.6], [2.2, 0.4], [1.3, 0], [0.4, 0.4], [0, 1.4]]],
  K: [[[0, 0], [0, 6]], [[3.8, 6], [0, 2.4]], [[1.3, 3.6], [4, 0]]],
  L: [[[0, 6], [0, 0], [3.4, 0]]],
  M: [[[0, 0], [0, 6], [2.4, 1.8], [4.8, 6], [4.8, 0]]],
  N: [[[0, 0], [0, 6], [4, 0], [4, 6]]],
  O: [[[2, 0], [0.9, 0.4], [0, 1.8], [0, 4.2], [0.9, 5.6], [2, 6], [3.1, 5.6], [4, 4.2], [4, 1.8], [3.1, 0.4], [2, 0]]],
  P: [[[0, 0], [0, 6], [2.6, 6], [3.7, 5.2], [3.7, 3.6], [2.6, 2.8], [0, 2.8]]],
  R: [[[0, 0], [0, 6], [2.6, 6], [3.7, 5.2], [3.7, 3.8], [2.6, 3], [0, 3]], [[2, 3], [3.9, 0]]],
  S: [[[3.8, 4.9], [3, 5.7], [2, 6], [0.9, 5.7], [0.2, 4.8], [0.6, 3.7], [2, 3.1], [3.4, 2.4], [3.9, 1.4], [3.2, 0.3], [2, 0], [0.8, 0.3], [0, 1.2]]],
  T: [[[0, 6], [4, 6]], [[2, 6], [2, 0]]],
  U: [[[0, 6], [0, 1.8], [0.8, 0.4], [2, 0], [3.2, 0.4], [4, 1.8], [4, 6]]],
  V: [[[0, 6], [2, 0], [4, 6]]],
  W: [[[0, 6], [1.3, 0], [2.6, 4.6], [3.9, 0], [5.2, 6]]],
  Y: [[[0, 6], [2, 3], [4, 6]], [[2, 3], [2, 0]]],
};
Object.assign(PEN, {
  0: PEN.O, 1: [[[0, 4.7], [1.5, 6], [1.5, 0]]], 2: [[[0, 4.6], [0.8, 5.7], [2, 6], [3.3, 5.6], [3.8, 4.4], [3.3, 3.2], [0, 0], [3.9, 0]]],
  3: [[[0.2, 5.3], [1.8, 6], [3.3, 5.5], [3.5, 4.2], [2.6, 3.2], [1.4, 3.2]], [[2.6, 3.2], [3.8, 2.2], [3.7, 0.9], [2, 0], [0, 0.7]]], 4: [[[2.9, 0], [2.9, 6], [0, 1.7], [4, 1.7]]],
  5: [[[3.6, 6], [0.5, 6], [0.2, 3.3], [2, 3.7], [3.6, 2.9], [3.8, 1.6], [3, 0.3], [1.4, 0], [0, 0.7]]], 6: [[[3.4, 5.7], [1.6, 5.4], [0.3, 3.6], [0, 1.7], [0.9, 0.2], [2.2, 0], [3.6, 0.7], [3.8, 2.1], [2.8, 3.3], [1.4, 3.3], [0.2, 2.4]]],
  7: [[[0, 6], [3.8, 6], [1.3, 0]]], 8: [[[2, 3.2], [0.5, 4], [0.5, 5.3], [2, 6], [3.5, 5.3], [3.5, 4], [2, 3.2], [0.1, 2.2], [0.1, 0.8], [2, 0], [3.9, 0.8], [3.9, 2.2], [2, 3.2]]],
  9: [[[0.5, 0.3], [2.3, 0.6], [3.6, 2.4], [3.9, 4.3], [3, 5.8], [1.7, 6], [0.3, 5.3], [0.1, 3.9], [1.1, 2.7], [2.5, 2.7], [3.7, 3.6]]], '.': [[[0, 0.35], [0.7, 0.35]]], '-': [[[0, 2.9], [2, 2.9]]],
  '&': [[[4.2, 0], [0.7, 4.6], [1, 5.7], [2, 6], [2.8, 5.4], [2.6, 4.2], [0.3, 2.2], [0, 1.2], [0.6, 0.2], [1.8, 0], [3, 0.6], [4.2, 2.4]]],
});
const GAP = 1.7, wide = c => Math.max(0, ...(PEN[c] || []).flat().map(p => p[0]));
/// Whether a text can be written: every letter of it has its strokes.
export const writable = text => [...text].every(c => c === ' ' || Object.hasOwn(PEN, c));
/// A letter's strokes, 6 high; and how far on the next one starts.
export const pen = c => PEN[c] || [], advance = c => (c === ' ' ? 2.4 : wide(c) + GAP);
/// How long a text is, for letters 6 high.
export const span = text => [...text].reduce((sum, c) => sum + (c === ' ' ? 2.4 : wide(c) + GAP), -GAP);

/// A line `thick` across on the plane at `z`, its ends drawn a little past its points so that it is whole at the bends.
function line(o, points, thick, z, part) {
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i], l = Math.hypot(bx - ax, by - ay) || 1, u = (bx - ax) / l * thick / 2, v = (by - ay) / l * thick / 2;
    quad(o, [ax - u + v, ay - v - u, z], [bx + u + v, by + v - u, z], [bx + u - v, by + v + u, z], [ax - u - v, ay - v + u, z], part);
  }
}

/// Text `high` tall from x on, its foot at y.
export function write(o, text, x, y, z, high, part) {
  const k = high / 6;
  for (const c of text) {
    for (const stroke of PEN[c] || []) line(o, stroke.map(([a, b]) => [x + a * k, y + b * k]), k * 0.95, z, part);
    x += (c === ' ' ? 2.4 : wide(c) + GAP) * k;
  }
}

/// A direction on two posts, 2.6 m high, read from the front (+z): straight on for `text`.
export function roadSign(text = '') {
  const dye = new Dye(), green = dye.of('#0d6b46'), white = dye.of('#f2f4ee'), steel = dye.of('#9aa3a3'), back = dye.of('#7f8888'), HIGH = 0.27, long = span(text) * HIGH / 6, W = Math.max(1.1, long + 0.78), H = 0.62, y = 1.98;
  return made(dye, o => {
    for (const s of [-1, 1]) rod(o, [[s * (W / 2 - 0.24), 0, -0.05, 0.035], [s * (W / 2 - 0.24), y + H - 0.06, -0.05, 0.035]], steel, 10);
    brick(o, -W / 2, W / 2, y, y + H, -0.02, 0, back);
    const face = (m, z, part) => quad(o, [-W / 2 + m, y + m, z], [W / 2 - m, y + m, z], [W / 2 - m, y + H - m, z], [-W / 2 + m, y + H - m, z], part);
    face(0, 0.004, green);
    const m = 0.045, frame = [[-W / 2 + m, y + m], [W / 2 - m, y + m], [W / 2 - m, y + H - m], [-W / 2 + m, y + H - m], [-W / 2 + m, y + m]];
    line(o, frame, 0.02, 0.007, white);
    const ax = -W / 2 + 0.27, foot = y + (H - HIGH) / 2;                                        // straight on: an arrow up
    line(o, [[ax, foot - 0.02], [ax, foot + HIGH]], 0.05, 0.007, white);
    line(o, [[ax - 0.1, foot + HIGH - 0.1], [ax, foot + HIGH + 0.005], [ax + 0.1, foot + HIGH - 0.1]], 0.05, 0.007, white);
    write(o, text, ax + 0.24, foot, 0.007, HIGH, white);
  });
}
/// What bears a text of the scene's: made once for each text.
export const WRITTEN = { road_sign: roadSign };
