// Who stands on the Island Story's monuments: the game's own human body (MakeHuman, CC0), posed, bared and dressed in clay as the
// heroes of the wayang are: crown, collar, arm rings, pleated cloth. Used by tools/make_monuments.mjs.
import { readFileSync } from 'node:fs';
import { Clay, V, ball, block, both, curve, faceted, frame, hoop, moved, rock, rod, rope, strip, turned } from './sculpt.mjs';

const fetched = globalThis.fetch; globalThis.fetch = async url => { const b = readFileSync(url); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
const { loadHuman } = await import('../web/island/js/human.js'), { physique } = await import('../web/island/js/physique.js'), { skeleton } = await import('../web/island/js/characters.js');
const BUILDS = { man: await loadHuman('man-asian'), woman: await loadHuman('woman-asian') }; globalThis.fetch = fetched;
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
export const STONE = 0, CLOTH = 1, HAIR = 2, GOLD = 3, DARK = 4, WATER = 5;                      // what a part is made of: the sixth and seventh are free

export const at = (m, p) => [0, 1, 2].map(i => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]), along = (m, v) => [0, 1, 2].map(i => m[i] * v[0] + m[4 + i] * v[1] + m[8 + i] * v[2]);
export const times = (a, b) => { const r = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let w = 0; w < 4; w++) for (let k = 0; k < 4; k++) r[c * 4 + w] += a[k * 4 + w] * b[c * 4 + k]; return r; };
export const turn = (ax, ay, az, p = [0, 0, 0]) => { const [a, b, c] = [ax, ay, az].map(Math.cos), [d, e, f] = [ax, ay, az].map(Math.sin), x = [1, 0, 0, 0, 0, a, d, 0, 0, -d, a, 0, 0, 0, 0, 1], y = [b, 0, -e, 0, 0, 1, 0, 0, e, 0, b, 0, 0, 0, 0, 1], z = [c, f, 0, 0, -f, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], m = times(y, times(x, z)); m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; return m; };
const REST = { lean: 0, nod: 0, turn: 0, al: 0, ol: 0.12, el: 0.1, ar: 0, or: 0.12, er: 0.1, tl: 0, kl: 0, tr: 0, kr: 0, wave: 0, bl: 0, br: 0, spread: 0, out: 0 };

/// What the skin under the clothes is marked as, by its height on someone standing and the bone it is on.
const LEGS = b => b === 0 || b > 6, KILTED = (y, b) => (LEGS(b) && y < 1.03 && y > 0.56 ? CLOTH : STONE);
export const ROBED = (y, b) => (LEGS(b) && y < 1.06 && y > 0.14 || b === 1 && y < 1.33 ? CLOTH : STONE), UNIFORM = (y, b) => (b === 2 || (b === 4 || b === 6) && y < 0.9 || b === 1 && y > 1.47 ? STONE : LEGS(b) && y < 0.34 ? DARK : CLOTH);
/// A body in the pose `pose` (the numbers of characters.js), on its own matrix `m`.
export class Figure {
  constructor(pose = {}, { woman = false, muscle = 1, fat = 0, m = IDENTITY, clothes = KILTED } = {}) {
    const h = BUILDS[woman ? 'woman' : 'man'], { skin, index, bone, other, weight } = h, P = new Float32Array(h.n * 3); for (let i = 0; i < P.length; i++) P[i] = h.pos[i] / 1e4;
    physique(P, h.n, bone, other, weight, { muscle, fat }); this.bones = skeleton({ ...REST, ...pose }).bones.map(b => times(m, b)); this.woman = woman; this.m = m;
    const points = new Float32Array(h.n * 3), JOINT = { 4: [0.212, 1.11], 6: [-0.212, 1.11], 8: [0.095, 0.5], 10: [-0.095, 0.5] };
    for (let i = 0; i < h.n; i++) {
      const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], a = this.bones[bone[i]], b = this.bones[other[i]] || a, w = weight[i] / 255; let q = V.mix(at(a, p), at(b, p), w);
      const k = JOINT[Math.max(bone[i], other[i])]; if (k && w > 0.02) { const j = [k[0], k[1], 0], J = V.mix(at(a, j), at(b, j), 0.5), want = Math.hypot(...V.sub(p, j)), got = V.sub(q, J), l = Math.hypot(...got); if (l > 1e-4 && l < want) q = V.add(J, V.mul(got, 1 + (want / l - 1) * 0.7)); }      // a bent joint keeps its thickness
      points.set(q, i * 3);
    }
    const faces = [], marks = []; for (let t = 0; t < index.length; t += 3) if (index[t] < skin) { const i = index[t]; faces.push(i, index[t + 1], index[t + 2]); marks.push(clothes ? clothes(P[i * 3 + 1], bone[i]) : STONE); }
    this.mesh = { points, faces, marks }; this.box = [0, 1, 2].map(k => { let v = Infinity; for (let i = k; i < skin * 3; i += 3) v = Math.min(v, points[i]); return v; }).concat([0, 1, 2].map(k => { let v = -Infinity; for (let i = k; i < skin * 3; i += 3) v = Math.max(v, points[i]); return v; }));
  }
  on(b, shape) { return moved(shape, this.bones[b]); }
  p(b, point) { return at(this.bones[b], point); }
  hand(side) { return this.p(side > 0 ? 4 : 6, [side * 0.222, 0.765, 0.035]); }
  foot(side) { return this.p(side > 0 ? 11 : 12, [side * 0.095, 0, 0.05]); }
}

/// The body pressed into the clay, the hands in `fists` (1 left, -1 right) closed round what they hold.
export function press(c, f, fists = []) {
  for (const s of fists) { const b = s > 0 ? 4 : 6; const { points } = f.mesh, h = f.bones[b], o = at(h, [s * 0.215, 0.8, 0.03]), d = V.unit(along(h, [0, -1, 0])); for (let i = 0; i < points.length; i += 3) { const q = [points[i], points[i + 1], points[i + 2]], v = V.sub(q, o), l = V.dot(v, d); if (l > 0 && Math.hypot(...v) < 0.24) { const r = V.sub(v, V.mul(d, l)); points.set(V.add(o, V.add(V.mul(d, Math.min(l, 0.01) + l * 0.06), V.mul(r, 0.75))), i); } } }
  c.body(f.mesh);
  for (const s of fists) { const b = s > 0 ? 4 : 6, n = 4; c.add(f.on(b, ball([s * 0.222, 0.772, 0.03], [0.036, 0.05, 0.046])), { k: 0.012 }); for (let i = 0; i < n; i++) c.add(f.on(b, rod([s * 0.196, 0.748 + i * 0.006, 0.072 - i * 0.022], [s * 0.244, 0.75 + i * 0.006, 0.066 - i * 0.022], 0.0125, 0.012)), { k: 0.004 }); c.add(f.on(b, rod([s * 0.2, 0.795, 0.07], [s * 0.19, 0.758, 0.086], 0.013, 0.011)), { k: 0.006 }); }
  return c;
}

/// The crown of a wayang hero. `kind`: 'crown' (tiers to a point), 'curl' (the hair rolled up over the head like a crab's claw: Bima, Gatotkaca), 'bun'.
export function crown(c, f, kind = 'crown', mark = GOLD) {
  const on = s => f.on(2, s), hw = f.woman ? 0.083 : 0.089, y = 1.705, z = 0.042, R = [hw, hw * 1.2];
  c.add(on(hoop([0, y, z], R, 0.016, 0.022)), { mark }); c.add(on(hoop([0, y + 0.03, z], [R[0] * 0.98, R[1] * 0.98], 0.01, 0.012)), { mark });
  for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.3, x = Math.sin(a) * hw, w = z + Math.cos(a) * hw * 1.2, tall = 0.062 - Math.abs(i - 4) * 0.007; c.add(on(ball([x, y + 0.028 + tall * 0.4, w], [0.014, tall, 0.014])), { mark, k: 0.004 }); }      // the leaves over the forehead
  if (kind === 'crown') { const p = [[0.088, 0.02], [0.094, 0.05], [0.082, 0.075], [0.07, 0.082], [0.078, 0.1], [0.066, 0.13], [0.052, 0.138], [0.058, 0.155], [0.046, 0.185], [0.034, 0.192], [0.038, 0.207], [0.022, 0.24], [0.012, 0.285], [0.003, 0.3]]; c.add(on(moved(turned([0, 0, 0], p, [14, 0.05]), turn(-0.12, 0, 0, [0, y, z]))), { mark }); }
  else if (kind === 'curl') { c.add(on(ball([0, y + 0.02, z], [0.087, 0.07, 0.106])), { mark: HAIR, k: 0.01 }); const claw = curve([[0, y - 0.05, z - 0.11], [0, y + 0.03, z - 0.165], [0, y + 0.15, z - 0.15], [0, y + 0.215, z - 0.05], [0, y + 0.175, z + 0.04], [0, y + 0.12, z + 0.035], [0, y + 0.115, z - 0.01]], 5); c.add(on(rope(claw, t => 0.052 * (1 - t) ** 0.5 + 0.012)), { mark: HAIR, k: 0.012, skin: (x, y_, w) => Math.sin((x + y_ * 0.3) * 260) * 0.0016 }); }
  else if (kind === 'bun') { c.add(on(ball([0, y + 0.018, z], [0.087, 0.07, 0.106])), { mark: HAIR, k: 0.01 }); c.add(on(ball([0, y + 0.09, z - 0.05], [0.05, 0.045, 0.05])), { mark: HAIR, k: 0.02 }); }
  // behind it, the winged piece that looks back; at the ears, flowers
  if (kind !== 'bun') { for (const s of [-1, 1]) c.add(on(strip(curve([[s * 0.03, y - 0.02, z - 0.11], [s * 0.075, y + 0.03, z - 0.145], [s * 0.11, y + 0.095, z - 0.14], [s * 0.1, y + 0.14, z - 0.11]], 4), t => 0.03 * (1 - t) + 0.006, [0, 0.5, 0.85], 0.006)), { mark, k: 0.006 }); c.add(on(ball([0, y + 0.01, z - 0.125], [0.04, 0.035, 0.022])), { mark, k: 0.01 }); }
  for (const s of [-1, 1]) { c.add(on(ball([s * (hw + 0.006), 1.635, 0.04], [0.016, 0.022, 0.022])), { mark, k: 0.004 }); c.add(on(strip(curve([[s * (hw + 0.008), 1.665, 0.035], [s * (hw + 0.035), 1.7, 0.02], [s * (hw + 0.03), 1.755, 0.005]], 3), t => 0.02 * (1 - t) + 0.004, [0, 0.3, 1], 0.005)), { mark, k: 0.004 }); }
  return c;
}
/// Long hair down the back; a moustache.
export function hair(c, f, long = 0.34) { const l = curve([[0, 1.68, -0.06], [0, 1.58, -0.085], [0, 1.46, -0.125], [0.01, 1.46 - long * 0.5, -0.15], [-0.01, 1.46 - long, -0.13]], 5); for (const [x, r] of [[0, 0.05], [0.045, 0.038], [-0.045, 0.038]]) c.add(rope(l.map((p, i) => f.p(i < 7 ? 2 : 1, [p[0] + x * (1 - i / l.length * 0.4), p[1], p[2]])), t => r * (1 - t) ** 0.4 + 0.008), { mark: HAIR, k: 0.02 }); return c; }
export function moustache(c, f) { for (const s of [-1, 1]) c.add(f.on(2, rope(curve([[0, 1.606, 0.168], [s * 0.022, 1.604, 0.164], [s * 0.044, 1.607, 0.15], [s * 0.056, 1.622, 0.138]], 4), t => 0.0075 * (1 - t) + 0.002)), { mark: HAIR, k: 0.002 }); return c; }

/// Collar, belt, rings on the arms, the wrists and the ankles.
export function jewels(c, f, mark = GOLD, { collar = true } = {}) {
  if (collar) { const s = turned([0, 0, 0], [[0.072, 0.03], [0.09, 0.022], [0.125, 0.004], [0.158, -0.022], [0.16, -0.036], [0.07, 0.006]], [18, 0.05]); c.add(f.on(1, moved(s, turn(0.3, 0, 0, [0, 1.452, 0.012]))), { mark, k: 0.006, skin: (x, y, z) => 0 }); }
  for (const s of [-1, 1]) { const [u, l, k] = s > 0 ? [3, 4, 8] : [5, 6, 10];
    c.add(f.on(u, hoop([s * 0.203, 1.262, -0.002], [0.055, 0.06], 0.011, 0.02)), { mark }); c.add(f.on(u, ball([s * 0.258, 1.285, 0.0], [0.016, 0.042, 0.03])), { mark, k: 0.006 });
    c.add(f.on(l, hoop([s * 0.212, 0.885, 0.022], [0.034, 0.03], 0.012, 0.026)), { mark }); c.add(f.on(k, hoop([s * 0.095, 0.125, -0.016], [0.044, 0.05], 0.012, 0.018)), { mark }); }
  return c;
}

/// What of a shape is over the height `y`.
const above = (s, y) => ({ box: [s.box[0], Math.max(s.box[1], y - 0.01), s.box[2], ...s.box.slice(3)], f: (a, b, c) => Math.max(s.f(a, b, c), y - b) });
/// The pleated cloth of a hero, short of the knee, with its train between the legs; `poleng`: squares are carved into it.
export function kilt(c, f, { long = 0.42, mark = CLOTH, sash = true, sweep = [0, 0, 0], train = 0.5, full = 1, belt = GOLD } = {}) {
  const pleat = (b, s) => (x, y, z) => { const m = f.bones[b], v = [x - m[12], y - m[13], z - m[14]], a = V.dot(v, [m[0], m[1], m[2]]) - s * 0.095, d = V.dot(v, [m[8], m[9], m[10]]); return Math.sin(Math.atan2(d, a) * 13) * 0.0042; };
  for (const s of [-1, 1]) { const b = s > 0 ? 7 : 9; c.add(f.on(b, above(rod([s * 0.082, 0.93, -0.004], [s * 0.108, 0.95 - long - 0.1, 0.0], 0.122 * full, 0.146 * full), 0.95 - long)), { mark, k: 0.02, skin: pleat(b, s) }); }
  c.add(f.on(0, ball([0, 0.955, 0], [0.178 * full, 0.105, 0.142 * full])), { mark, k: 0.03 });
  c.add(f.on(0, hoop([0, 1.035, 0.006], f.woman ? [0.126, 0.096] : [0.142, 0.108], 0.02, 0.03)), { mark: belt }); c.add(f.on(0, ball([0, 1.035, 0.116], [0.036, 0.042, 0.02])), { mark: belt, k: 0.006 });
  const hang = (x, z, l, w, lean = 0) => { const a = f.p(0, [x, 1.01, z]), down = [sweep[0] * l, -l, sweep[2] * l], line = curve([a, V.add(a, V.add(V.mul(down, 0.35), [lean * 0.3, 0, z * 0.3])), V.add(a, V.add(V.mul(down, 0.7), [lean, sweep[1] * 0.3, z * 0.15])), V.add(a, V.add(down, [lean * 1.4, sweep[1], 0]))], 5); c.add(strip(line, t => w * (0.8 + 0.5 * t), along(f.bones[0], [1, 0, 0]), 0.011), { mark, k: 0.008, skin: (px, py, pz) => Math.sin(V.dot([px, py, pz], along(f.bones[0], [1, 0, 0])) * 190) * 0.0026 }); };
  hang(0, 0.118, train + 0.14, 0.042); if (sash) { hang(0.1, 0.1, train, 0.026, 0.06); hang(-0.1, 0.1, train, 0.026, -0.06); }
  return c;
}
/// A skirt to the ankles, for a woman or a priest.
export function skirt(c, f, { mark = CLOTH, hem = 0.1, wide = 0.15 } = {}) { const L = f.p(8, [0.095, hem, 0]), R = f.p(10, [-0.095, hem, 0]), H = f.p(0, [0, 0.99, 0]); for (const [p, s, k] of [[L, 1, 1], [R, -1, 1], [V.mix(L, R, 0.5), 0, 1], [V.mix(L, R, 0.25), 0.5, 1], [V.mix(L, R, 0.75), -0.5, 1]]) c.add(rod(V.add(H, [s * 0.03, 0, 0]), p, 0.13, wide * 0.85), { mark, k: 0.06, skin: (x, y, z) => Math.sin(Math.atan2(z - (L[2] + R[2]) / 2, x - (L[0] + R[0]) / 2) * 15) * 0.0035 }); return c; }
/// A sash blown by the wind from `from` through `points`.
export const sash = (c, points, wide = 0.05, across = [0, 1, 0.3], mark = CLOTH) => c.add(strip(curve(points, 7), t => wide * (0.7 + 0.5 * Math.sin(t * 3)), t => [across[0] + Math.sin(t * 7) * 0.5, across[1], across[2] + Math.cos(t * 6) * 0.5]), { mark, k: 0.006 });
/// A bow drawn or at rest, held in the fist at `p`, its tips along `up`.
export function bow(c, p, up, front, { tall = 0.72, string = null, mark = GOLD } = {}) { const m = frame(p, up, front), q = (y, z) => at(m, [0, y, z]), h = tall, line = curve([q(-h, -0.2), q(-h * 0.86, -0.1), q(-h * 0.5, 0.045), q(-0.1, 0.0), q(0.1, 0.0), q(h * 0.5, 0.045), q(h * 0.86, -0.1), q(h, -0.2)], 6); c.add(rope(line, t => 0.011 + 0.014 * Math.sin(Math.PI * t) ** 0.6), { mark }); for (const s of [-1, 1]) { c.add(strip(curve([q(s * h, -0.2), q(s * h * 1.06, -0.22), q(s * h * 1.08, -0.17)], 4), t => 0.018 * (1 - t) + 0.006, along(m, [1, 0, 0]), 0.008), { mark }); c.add(rod(q(s * h * 0.97, -0.185), string || q(0, -0.185), 0.0055), { mark }); } return c; }
/// A kris: a wavy blade from the fist at `p` along `way`.
export function kris(c, p, way, flat, { long = 0.42, mark = GOLD } = {}) { const w = V.unit(way), s = V.unit(V.cross(w, flat)), line = Array.from({ length: 30 }, (_, i) => { const t = i / 29; return V.add(p, V.add(V.mul(w, 0.05 + t * long), V.mul(s, Math.sin(t * 15) * 0.011 * (1 - t * 0.4)))); }); c.add(strip(line, t => 0.021 * (1 - t) ** 0.6 + 0.003, s, 0.005), { mark }); c.add(rod(V.add(p, V.mul(w, -0.1)), V.add(p, V.mul(w, 0.05)), 0.016, 0.02), { mark: DARK }); c.add(ball(V.add(p, V.mul(w, -0.11)), 0.024), { mark: DARK, k: 0.01 }); return c; }

/// A clay big enough for these boxes.
export const clayFor = (boxes, cell, pad = 0.12) => new Clay([0, 1, 2].map(i => Math.min(...boxes.map(b => b[i])) - pad).concat([0, 1, 2].map(i => Math.max(...boxes.map(b => b[i + 3])) + pad)), cell);
export { Clay, V, ball, block, both, curve, faceted, frame, hoop, moved, rock, rod, rope, strip, turned };
