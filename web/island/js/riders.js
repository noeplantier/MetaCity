// Island Story: whoever rides and drives in the traffic. Ten people with a face, a build and clothes of their own, on the
// same human bodies as everybody else (human.js, tailor.js). Close by they are drawn like the neighbours (rides.js hands
// them to the crew); further off they are these shapes, made from the very same bodies, seated once and for all; and in the
// cars they are pictures taken from all sides, which the glass shows where the seats are. A worker makes them (ridework.js).

import { posture, skeleton, lookOf } from './characters.js';
import { measure } from './tailor.js';
import { SCOOTERS } from './scooters.js';
import { Form, KIND, M } from './ridekit.js';
import { PILLION, footDown, seated } from './riding.js';

/// What they wear besides their shirt, and their skin: the shader of the vehicles has the same lists (rides.js).
export const TROUSERS = ['#232b3a', '#1c1c1f', '#6b5c45', '#44536a'], HELMETS = ['#17181b', '#dbd8cf', '#8e1a1c', '#1d3c70'], SKINS = ['#c08f6b', '#b27f5c', '#8f6044', '#d0a184'];
const TONES = ['light', 'medium', 'deep', 'fair'];
const HAIRS = { black: '#17100d', brown: '#4a3020', fair: '#8a6a42' };
/// body, tone, shirt, trousers, helmet, hair, its colour, and what else is theirs.
export const FOLK = [
  ['man', 2, '#2f8f4e', 0, 0, 'short', 'black'], ['woman', 1, '#e9e6dc', 1, 2, 'low', 'black'], ['man', 1, '#2b2f38', 2, 1, 'short', 'black', { slim: 1.06 }], ['woman', 0, '#b85a7a', 0, 1, 'low', 'black'], ['man', 2, '#c8452f', 3, 0, 'short', 'black', { slim: 0.95 }],
  ['man', 1, '#e2b03a', 1, 3, 'short', 'black', { beard: 'short' }], ['woman', 1, '#2e5f9a', 2, 0, 'low', 'black', { slim: 1.05 }], ['man', 3, '#efe9da', 2, 1, 'short', 'brown', { visitor: true, beard: 'short' }], ['man', 2, '#7a8188', 1, 2, 'short', 'black', { slim: 1.1 }], ['woman', 3, '#3b4a3a', 3, 3, 'low', 'fair', { visitor: true }],
].map(([body, tone, top, bottom, helmet, hair, colour, more], k) => ({
  k, top, body, code: (bottom + 4 * helmet + 16 * tone + 0.5) / 64,        // `code`: the last three, for the shader
  tone: { body, skin: tone === 3 ? 'light' : TONES[tone], hair, hairColor: HAIRS[colour], topKind: 'shirt', top, bottomKind: 'trousers', bottom: TROUSERS[bottom], accent: HELMETS[helmet], gear: 'helmet', sandals: '#2a211c', trade: '', ...more },
}));

const mark = { topKind: 'shirt', top: '#ff0000', bottomKind: 'trousers', bottom: '#00ff00', accent: '#0000ff', skin: 'medium', hairColor: '#17100d', shoes: '#1b1917' };
const bodies = new Map();
/// One body for all shapes of its sort, in colours that say what is what: red the shirt, green the trousers, blue the helmet.
const bodyOf = (body, gear) => { const key = body + gear; if (!bodies.has(key)) bodies.set(key, measure(lookOf('folk', { ...mark, body, hair: body === 'woman' ? 'low' : 'short', gear }), false)); return bodies.get(key); };

const CLOTH = 0, SKIN = 1, STRANDS = 14, EYELIKE = new Set([10, 12, 13]), LIPS = 11;
/// The same body in fewer points: those of one cell of space, one bone and one cloth become their middle. `head`, `rest`: how large a cell is, metres.
function thinned({ vertices: v, indices }, head, rest, hair) {
  const n = v.length / 13, to = new Int32Array(n).fill(-1), cells = new Map(), out = [], tris = [], seen = new Set();
  for (let i = 0; i < n; i++) {
    const o = i * 13, mat = v[o + 9]; if (mat === STRANDS && !hair || mat >= 7 && mat <= 13 && mat !== LIPS) continue;
    const c = v[o + 1] > 1.46 ? head : rest, key = [Math.round(v[o] / c), Math.round(v[o + 1] / c), Math.round(v[o + 2] / c), mat, v[o + 10], Math.round(v[o + 3] * 0.8), Math.round(v[o + 4] * 0.8), Math.round(v[o + 5] * 0.8)].join();
    let at = cells.get(key); if (at === undefined) { cells.set(key, at = out.length); out.push({ p: [0, 0, 0], n: [0, 0, 0], many: 0, c: [v[o + 6], v[o + 7], v[o + 8]], mat, a: v[o + 10], b: v[o + 11], w: mat === STRANDS ? 0 : v[o + 12] }); }
    const s = out[at]; s.many++; for (let k = 0; k < 3; k++) { s.p[k] += v[o + k]; s.n[k] += v[o + 3 + k]; } to[i] = at;
  }
  for (const s of out) { const l = Math.hypot(...s.n) || 1; s.p = s.p.map(x => x / s.many); s.n = s.n.map(x => x / l); }
  for (let t = 0; t < indices.length; t += 3) {
    const a = to[indices[t]], b = to[indices[t + 1]], c = to[indices[t + 2]]; if (a < 0 || b < 0 || c < 0 || a === b || b === c || a === c) continue;
    const [x, y, z] = [a, b, c].sort((p, q) => p - q), key = (x * n + y) * n + z; if (!seen.has(key)) { seen.add(key); tris.push([out[a], out[b], out[c]]); }
  }
  return tris;
}

const by = (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
/// A point of the body, and which way it looks, in the pose of `bones`; as the vehicles have it: ahead, up, to the right.
function posed(bones, p, n, a, b, w) {
  const P = [0, 0, 0], N = [0, 0, 0];
  for (const [k, f] of [[a, 1 - w], [b, w]]) { if (!f) continue; const m = bones[k], q = by(m, p); for (let i = 0; i < 3; i++) { P[i] += q[i] * f; N[i] += (m[i] * n[0] + m[i + 4] * n[1] + m[i + 8] * n[2]) * f; } }
  const l = Math.hypot(...N) || 1; return [P[2], P[1], -P[0], N[2] / l, N[1] / l, -N[0] / l];
}

const SEAT = 0.86, SHAPES = { man: ['man'], woman: ['woman'], pillion: ['woman', 'behind'], man_stop: ['man', 'stops'], woman_stop: ['woman', 'stops'] };
const cloth = rgb => ({ kind: KIND.cloth, rgb }), skin = { kind: KIND.skin, rgb: [1, 1, 1] }, lips = { kind: KIND.skin, rgb: [0.86, 0.62, 0.6] }, hair = cloth([0.075, 0.055, 0.045]);
/// One of them on the seat of a scooter, its origin the scooter's own; `q`: 0 the finest, 2 for far away.
export async function makeRider(name, q = 0) {
  const [body, how] = SHAPES[name], made = await bodyOf(body, 'helmet'), s = SCOOTERS.sharp;
  const { bones } = skeleton(how === 'behind' ? { ...posture('ride', {}, 0, 0), ...PILLION } : how === 'stops' ? footDown(seated('sharp'), s) : seated('sharp')), dx = how === 'behind' ? -0.6 : s.seat[0], up = (how === 'behind' ? 0.845 : s.seat[1]) - SEAT, o = new Form(q);
  const put = (p, n, a, b, w) => { const r = posed(bones, p, n, a, b, w); r[0] += dx; r[1] += up; return r; }, kinds = new Map();
  const what = v => {
    if (v.mat === STRANDS) return hair; if (v.mat === LIPS) return lips; if (v.mat === SKIN) return v.p[1] < 0.1 ? M.dark : skin;
    const key = v.mat + ':' + v.c.join(); if (!kinds.has(key)) { const [r, g, b] = v.c, most = Math.max(r, g, b); kinds.set(key, most < 0.3 || most - Math.min(r, g, b) < 0.4 ? cloth(v.c.map(c => c * 0.9)) : cloth(r === most ? [most, 0, 0] : g === most ? [0, most, 0] : [0, 0, most])); }
    return kinds.get(key);
  };
  for (const [a, b, c] of thinned(made, ...[[0.0125, 0.03], [0.024, 0.062], [0.058, 0.15]][q], q === 0)) { const m = [a, b, c].map(what); o.tri(...[a, b, c].map(v => put(v.p, v.n, v.a, v.b, v.w)), m[0] === m[1] || m[0] === m[2] ? m[0] : m[1]); }
  if (q < 2) for (const [x, y, z] of made.meta.eyes) {                  // too small for these cells: the eyes, and the brows over them
    const flat = (cx, cy, cz, w, h, m) => { const at = (i, j) => put([cx + w * i, cy + h * j - Math.abs(i) * h * 0.25, cz - 0.22 * Math.abs(cx + w * i - Math.sign(cx) * 0.02)], [Math.sign(cx) * 0.2, 0, 1], 2, 2, 0); o.tri(at(-1, 0), at(0, -1), at(0, 1), m); o.tri(at(0, -1), at(1, 0), at(0, 1), m); };
    flat(x, y, z + 0.0145, 0.0135, 0.0058, cloth([0.8, 0.78, 0.74])); flat(x, y, z + 0.0156, 0.0058, 0.0056, M.dark); flat(x * 1.02, y + 0.0195, z + 0.0225, 0.0175, 0.0032, hair);
  }
  return o;
}

// ------------------------------------------------------------------------------------------------ in the cars

/// The pictures of those who sit in the cars: seen from behind, then turning by their left to in front of them (the other side is
/// the same in a mirror), a row for each person, so large each. A picture
/// shows `wide` by `high` metres, its middle `middle` ahead of the hips and its foot `foot` over them; the eyes are at `eyes`.
export const ABOARD = { views: 13, cell: { phone: 160, computer: 192 }, wide: 1.1, high: 1.02, middle: 0.2, foot: -0.05, eyes: 0.79 };
const DRIVES = { lean: -0.14, nod: 0.1, turn: 0, tl: 1.35, tr: 1.35, kl: 0.95, kr: 0.95, al: 0.98, ar: 0.98, el: 0.62, er: 0.62, ol: 0.02, or: 0.02, spread: 0.12 }, IDLE = { ...DRIVES, al: 0.35, ar: 0.35, el: 0.74, er: 0.74, ol: -0.05, or: -0.05, turn: 0.18 };
const SITTERS = [['man', 'medium', 'short', DRIVES], ['woman', 'medium', 'low', DRIVES], ['man', 'deep', 'short', IDLE], ['woman', 'light', 'long', IDLE]]
  .map(([body, tone, hair, pose]) => ({ look: lookOf('aboard-' + body + tone, { ...mark, body, skin: tone, top: '#eceae4', hair, bottom: '#2a2f3a' }), pose }));      // all in white: each car has its own shirts (rides.js)
/// How many people the whole picture holds: those above, and the one played under them.
export const SEATED = SITTERS.length + 1;
const RIM = 0.185, GRIP = [0.024, 0.822, 0.012];

/// Someone seated, ready to be drawn: where each point is and looks, what colour it has, and the triangles.
async function sitter({ look, pose }) {
  const made = await measure(look, false), { bones } = skeleton({ ...posture('ride', {}, 0, 0), ...pose }), v = made.vertices, n = v.length / 13, { eyes, mouth } = made.meta, [ex, ey, ez] = eyes[0];
  const at = [], colour = [], tris = [...made.indices.subarray(made.indices.length - made.few)], woman = look.body === 'woman';
  for (let i = 0; i < n; i++) {
    const o = i * 13, mat = v[o + 9], [x, y, z] = v.subarray(o, o + 3), own = mat === STRANDS || !v[o + 12];
    at.push(posed(bones, [x, y, z], [v[o + 3], v[o + 4], v[o + 5]], v[o + 10], own ? v[o + 10] : v[o + 11], own ? 0 : v[o + 12]));
    colour.push({ mat, x: Math.abs(x), y, z, c: mat >= STRANDS && mat <= 16 || mat === 2 ? [0.075, 0.055, 0.045] : [v[o + 6], v[o + 7], v[o + 8]] });
  }
  if (pose === DRIVES) {                                               // the wheel their hands are on
    const hands = [[4, 1], [6, -1]].map(([b, side]) => by(bones[b], [side * (0.19 * (look.slim || 1) + GRIP[0]), GRIP[1], GRIP[2]])), up = (hands[0][1] + hands[1][1]) / 2, ahead = (hands[0][2] + hands[1][2]) / 2 + 0.02, first = at.length;
    for (let i = 0; i < 28; i++) for (let j = 0; j < 4; j++) { const a = i / 28 * Math.PI * 2, b = j / 4 * Math.PI * 2, r = RIM + 0.014 * Math.cos(b), u = Math.sin(a) * r, q = 0.014 * Math.sin(b); at.push([ahead + u * 0.42 + q * 0.9, up - 0.05 + u * 0.9 - q * 0.42, Math.cos(a) * r, -0.9, 0.42, 0]); colour.push({ mat: 0, c: [0.06, 0.06, 0.065] }); }
    for (let i = 0; i < 28; i++) for (let j = 0; j < 4; j++) { const [a, b, c, d] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([p, q]) => first + (p % 28) * 4 + q % 4); tris.push(a, b, c, a, c, d); }
  }
  const paint = p => {                                                 // the face is too fine for the points: worked out dot by dot
    if (p.mat !== SKIN && p.mat !== LIPS || p.y < 1.5 || p.z < ez - 0.03) return p.c;
    const u = p.x - Math.abs(ex), w = p.y - ey, eye = (u / 0.0145) ** 2 + (w / 0.0066) ** 2, brow = (u / 0.02) ** 2 + ((w - 0.0195) / 0.0036) ** 2, lip = (p.x / 0.024) ** 2 + ((p.y - mouth[1]) / 0.0095) ** 2;
    if (eye < 1) return u * u + w * w < 0.0062 ** 2 ? [0.05, 0.035, 0.03] : [0.72, 0.70, 0.67];
    if (brow < 1) return [0.10, 0.07, 0.055];
    return p.c.map((k, i) => k * (p.mat === LIPS ? 1 : lip < 1 ? (woman ? [0.9, 0.7, 0.7] : [0.86, 0.74, 0.72])[i] : eye < 2.6 ? 0.8 : 1));
  };
  return { at, colour, tris, paint };
}

/// The pictures of the `nth` of them, or of someone of this `look` at the wheel, side by side: { wide, tall, data }, four bytes a
/// dot, the last one how much of it they cover, by which the others are multiplied.
export async function aboard({ nth = 0, look, cell }) {
  const { views, wide, high, middle, foot } = ABOARD, W = views * cell, data = new Uint8Array(W * cell * 4), { at, colour, tris, paint } = await sitter(look ? { look, pose: DRIVES } : SITTERS[nth]), seen = new Float32Array(at.length * 3);
  const fine = cell * 2, depth = new Float32Array(fine * fine), of = new Int32Array(fine * fine), at1 = new Float32Array(fine * fine), at2 = new Float32Array(fine * fine);        // drawn twice as fine, for soft outlines
  for (let j = 0; j < views; j++) {
    const a = j / (views - 1) * Math.PI, nx = Math.cos(a), nz = Math.sin(a); depth.fill(Infinity);
    at.forEach(([x, y, z], i) => { seen[i * 3] = (-(x - middle) * nz + z * nx) / wide * fine + fine / 2; seen[i * 3 + 1] = fine - (y - SEAT - foot) / high * fine; seen[i * 3 + 2] = (x - middle) * nx + z * nz; });
    for (let t = 0; t < tris.length; t += 3) {                       // first who is in front at each dot
      const A = tris[t] * 3, B = tris[t + 1] * 3, C = tris[t + 2] * 3, ax = seen[A], ay = seen[A + 1], bx = seen[B] - ax, by_ = seen[B + 1] - ay, cx = seen[C] - ax, cy = seen[C + 1] - ay, area = bx * cy - by_ * cx; if (Math.abs(area) < 1e-6) continue;
      const x0 = Math.max(2, Math.floor(ax + Math.min(0, bx, cx))), x1 = Math.min(fine - 3, Math.ceil(ax + Math.max(0, bx, cx))), y0 = Math.max(2, Math.floor(ay + Math.min(0, by_, cy))), y1 = Math.min(fine - 1, Math.ceil(ay + Math.max(0, by_, cy)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5 - ax, py = y + 0.5 - ay, w1 = (px * cy - py * cx) / area, w2 = (bx * py - by_ * px) / area; if (w1 < -0.02 || w2 < -0.02 || w1 + w2 > 1.02) continue;
        const d = seen[A + 2] * (1 - w1 - w2) + seen[B + 2] * w1 + seen[C + 2] * w2, q = y * fine + x; if (d < depth[q]) { depth[q] = d; of[q] = t; at1[q] = w1; at2[q] = w2; }
      }
    }
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {   // then its colour, once
      let n = 0, q = 0; for (const o of [0, 1, fine, fine + 1]) { const p = y * 2 * fine + x * 2 + o; if (depth[p] !== Infinity) { n++; q = p; } }
      if (!n) continue;
      const [A, B, C] = [0, 1, 2].map(i => tris[of[q] + i]), w1 = at1[q], w2 = at2[q], w0 = 1 - w1 - w2, a_ = colour[A], b_ = colour[B], c_ = colour[C], mix = f => f(a_) * w0 + f(b_) * w1 + f(c_) * w2, no = f => at[A][f] * w0 + at[B][f] * w1 + at[C][f] * w2;
      const c = paint({ mat: a_.mat, x: mix(i => i.x), y: mix(i => i.y), z: mix(i => i.z), c: [0, 1, 2].map(f => mix(i => i.c[f])) }), l = Math.hypot(no(3), no(4), no(5)) || 1, lit = (0.62 + 0.26 * no(4) / l + 0.24 * Math.abs((no(3) * nx + no(5) * nz) / l)) * n / 4, s = (y * W + j * cell + x) * 4;
      for (let i = 0; i < 3; i++) data[s + i] = Math.max(0, Math.min(255, c[i] * lit * 255)); data[s + 3] = n * 63.75;       // the darker the less there is of them: undone where it is read
    }
  }
  return { wide: W, tall: cell, data };
}
