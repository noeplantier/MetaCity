// Island Story: the hens and cocks of the yards, one skin over breast, neck and thighs (dogform.js, the dogs' way), with
// what makes a bird of it on top: wings laid along the sides, a tail of real feathers, the sickles of a cock, comb and
// wattles, legs with four toes. Bones: 0 body, 1 head, 2 and 3 legs, 6 tail, 7 and 8 wings, as animals.js moves them. This
// file is also the worker that makes the meshes, so that the first hen one meets does not hold the picture up.
import { clamp, ease, field, lines, near, nursery, skinOf } from './dogform.js';
import { Shape } from './form.js';

const PLAIN = 6, BILL = [0.80, 0.60, 0.28], SHANK = [0.78, 0.62, 0.24], COMB = [0.70, 0.09, 0.07], EYE = [0.05, 0.035, 0.03], IRIS = [0.72, 0.36, 0.08];
/// Plumages: body, hackle (the cape of the neck), wing, tail, and how much each feather's edge shows. A cock where `cock`.
export const PLUMES = {
  white: { body: [0.90, 0.87, 0.79], hackle: [0.93, 0.90, 0.80], wing: [0.86, 0.83, 0.76], tail: [0.80, 0.78, 0.73], edge: 0.07 },
  red: { body: [0.50, 0.25, 0.11], hackle: [0.66, 0.38, 0.14], wing: [0.42, 0.21, 0.10], tail: [0.15, 0.10, 0.08], edge: 0.24 },
  dark: { body: [0.19, 0.15, 0.12], hackle: [0.36, 0.25, 0.14], wing: [0.16, 0.13, 0.11], tail: [0.09, 0.08, 0.08], edge: 0.32 },
  jago: { cock: true, body: [0.17, 0.08, 0.05], hackle: [0.80, 0.42, 0.10], wing: [0.44, 0.13, 0.05], tail: [0.035, 0.085, 0.07], edge: 0.18 },
};
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), noise = (x, y, z) => { const v = Math.sin(x * 911.3 + y * 437.7 + z * 721.1) * 43758.5453; return v - Math.floor(v); };

/// Breast, back, neck, head and thighs as swellings that run into one another.
function masses(cock) {
  const list = [], add = (a, b, ra, rb, k, bone, more = {}) => list.push({ a, b, ra, rb, k, bone, flat: 1, ...more }), up = cock ? 0.02 : 0;
  add([0, 0.194 + up, 0.048], [0, 0.220 + up, -0.062], 0.074, 0.055, 0.03, 0, { flat: 0.94 });          // the keel, forward and low, to the rump
  add([0, 0.232 + up, 0.066], [0, 0.236 + up, -0.030], 0.052, 0.054, 0.03, 0);                         // shoulders
  add([0, 0.236 + up, -0.062], [0, 0.284 + up, -0.134], 0.047, 0.020, 0.04, 0, { flat: 0.85 });         // where the tail grows
  add([0, 0.246 + up, 0.078], [0, 0.318 + up * 2.2, 0.108], 0.049, 0.026, 0.028, 1);                    // the neck, in its cape
  add([0, 0.336 + up * 2.2, 0.112], [0, 0.334 + up * 2.2, 0.130], 0.0245, 0.0200, 0.014, 1, { flat: 0.9 });
  add([0.036, 0.176 + up, 0.004], [0.038, 0.116 + up * 0.6, 0.008], 0.034, 0.0135, 0.02, 2, { pair: true });      // drumsticks
  return list;
}

/// One bird. `fine`: near one's feet; without it a lighter one, for across the yard.
export function fowlShape(kind = 'red', fine = true) {
  const plume = PLUMES[kind] || PLUMES.red, cock = !!plume.cock, up = cock ? 0.02 : 0, hy = up * 2.2, s = new Shape(), list = masses(cock), f = field(list), step = fine ? 1 : 1.8, got = { t: 0 };
  const skin = skinOf(f, lines(-0.088, 0.088, () => 0.0088 * step), lines(0.088, 0.372 + hy, y => (y > 0.3 ? 0.0066 : 0.0092) * step), lines(-0.168, 0.158, z => (z > 0.095 ? 0.0066 : 0.0096) * step)), base = s.v.length / 13;
  for (let i = 0; i < skin.points.length; i += 3) {
    const [x, y, z] = [skin.points[i], skin.points[i + 1], skin.points[i + 2]], cape = ease(0.222 + up, 0.262 + up, y + (z - 0.06) * 0.3) * ease(0.02, 0.06, z), under = ease(0.19, 0.14, y);
    let leg = 0, best = 9; for (const q of list) { const d = near(q, x, y, z, got); if (d < best) { best = d; leg = q.bone === 2 ? ease(0.166 + up, 0.135 + up, y) : 0; } }
    const head = leg ? 0 : ease(0.235 + up, 0.292 + hy, y) * ease(0.03, 0.07, z), row = (z * 58 + Math.floor(y * 62) * 0.5) % 1, lay = Math.abs((row + 1) % 1 - 0.5) * 2, face = ease(0.128, 0.142, z) * ease(0.318 + hy, 0.328 + hy, y);
    let c = mix(plume.body, plume.hackle, cape); c = c.map(v => v * (1 - plume.edge * ease(0.55, 1, lay) * (1 - 0.4 * cape) - 0.18 * under + 0.10 * (noise(Math.round(x * 90), Math.round(y * 90), Math.round(z * 90)) - 0.5))); if (cock || face > 0.3) c = mix(c, COMB, face * 0.8);
    s.v.push(x, y, z, 0, 0, 0, ...c, PLAIN, leg ? (x > 0 ? 2 : 3) : 0, leg ? 0 : 1, leg ? 1 - leg : head); s.uv.push(0, 0);
  }
  for (const k of skin.index) s.i.push(base + k);
  /// A feather: a long leaf from `at`, along `dir` and falling by `drop`, `wide` across `side`, its edge darker.
  const feather = (at, dir, side, long, wide, drop, colour, bone, n = fine ? 5 : 3, tip = 0.35, over = false) => {
    const rows = []; for (let k = 0; k <= n; k++) { const t = k / n, w = wide * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84) ** 0.8) * (1 - tip * t) + 0.0008, m = [0, 1, 2].map(q => at[q] + dir[q] * long * t - (q === 1 ? drop * long * t * t : 0)), keel = 0.18 * w; rows.push([-1, 0, 1].map(e => [m[0] + side[0] * w * e, m[1] + side[1] * w * e + (e ? 0 : keel), m[2] + side[2] * w * e])); }
    s.loft(over ? rows.map(r => r.reverse()) : rows, colour, PLAIN, bone, bone, 0, false);       // one sheet, for both of its sides are drawn
  };
  /// How far out the skin is at that height and that far along; feathers are laid on it.
  const out = (y, z) => { let a = 0, b = 0.11; if (f(0, y, z) > 0) return 0; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (f(m, y, z) < 0) a = m; else b = m; } return a; };
  const laid = (e, y, z, dy, dz, long, wide, lift, colour, bone, n, tip) => {
    const l = Math.hypot(dy, dz), v = dy / l, w = dz / l, rows = []; let last = out(y, z);
    for (let k = 0; k <= n; k++) { const t = k / n, half = wide * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78) ** 0.8) * (1 - tip * t) + 0.0006, my = y + v * long * t, mz = z + w * long * t, mid = out(my, mz); last = mid > 0.012 ? mid : last * 0.86; rows.push([-1, 0, 1].map(q => { const py = my - w * half * q, pz = mz + v * half * q, at = mid > 0.012 ? out(py, pz) || last * 0.9 : last; return [e * (Math.max(at, last * 0.8) + lift * (1 - 0.25 * t) + (q ? 0 : 0.0016)), py, pz]; })); }
    s.loft(e > 0 ? rows : rows.map(r => r.reverse()), colour, PLAIN, bone, bone, 0, false);
  };
  const glossy = (c, k) => c.map((v, i) => clamp(v * (0.86 + 0.28 * k), 0, 1));
  // the tail: a fan held upright, and on a cock the sickles that bend over it
  const root = [0, 0.284 + up, -0.132], fan = cock ? 5 : 6;
  for (let i = 0; i < fan; i++) for (const e of [1, -1]) { const a = 0.95 - i * 0.13, out = 0.05 + i * 0.055; feather([e * 0.008, root[1] - i * 0.004, root[2]], [e * out, Math.sin(a), -Math.cos(a)], [0.35, 0.5 * e, 0.8 * e], cock ? 0.105 : 0.092 - i * 0.003, 0.0125, 0.05, glossy(plume.tail, (i * 0.37) % 1), 6); }
  if (cock) for (let i = 0; i < (fine ? 6 : 3); i++) for (const e of [1, -1]) { const long = 0.27 - i * 0.026, a = 1.12 - i * 0.10; feather([e * 0.005, root[1] + 0.012 - i * 0.005, root[2] + 0.01], [e * (0.05 + i * 0.05), Math.sin(a), -Math.cos(a)], [0.9, 0.1, 0.3 * e], long, 0.0125 - i * 0.0008, 0.98 - i * 0.04, glossy(plume.tail, (i * 0.61) % 1), 6, fine ? 9 : 5, 0.55, true); }
  // the saddle: soft pointed feathers down either side of the rump
  for (let i = 0; i < (fine ? 8 : 4); i++) for (const e of [1, -1]) laid(e, 0.272 + up - (i % 4) * 0.012, -0.038 - i * 0.008, -0.50, -0.80, cock ? 0.088 : 0.044, 0.0080, 0.0015, glossy(cock ? plume.hackle : plume.body, (i * 0.43) % 1), 0, 3, 0.72);
  for (const [e, wing, leg] of [[1, 7, 2], [-1, 8, 3]]) {
    // a wing laid along the side: the shoulder, two rows of coverts, the long quills folded under them
    const y = 0.262 + up, rows = fine ? [[0, 6, 0.118, 0.0170, 0.80, 0.030], [1, 6, 0.074, 0.0160, 1, 0.014], [2, 5, 0.046, 0.0150, 1.14, 0], [3, 4, 0.028, 0.0130, 1.02, -0.012]] : [[0, 4, 0.118, 0.022, 0.80, 0.026], [1, 4, 0.064, 0.021, 1.05, 0]];
    for (const [row, count, long, wide, shade, back] of rows) for (let i = 0; i < count; i++) { const k = i / (count - 1), dy = k * (0.070 - row * 0.006); laid(e, y - dy, 0.052 - back - 0.030 * (2 * k - 0.9) ** 2, -0.10 + 0.26 * k, -1, long * (1 - 0.22 * k), wide, 0.0020 + row * 0.0022, plume.wing.map(v => clamp(v * shade * (0.90 + 0.20 * noise(row, i, 3)), 0, 1)), wing, fine ? 4 : 2, 0.45); }
    // the leg: shank, spur, three toes ahead and one behind, a nail on each
    const x = e * 0.038, z = 0.008, hock = 0.106 + up * 0.6; s.tube([[x, 0.012, z, 0.0056, 0.0056, leg], [x, 0.03, z, 0.0046, 0.005, leg], [x, hock - 0.02, z + 0.001, 0.0048, 0.0054, leg], [x, hock + 0.008, z, 0.0078, 0.0085, leg]], fine ? 7 : 5, SHANK, PLAIN);
    for (const [a, l] of [[0, 0.046], [0.62, 0.037], [-0.62, 0.037], [Math.PI - 0.25 * e, 0.019]]) { const row = [0, 0.4, 0.8, 1].map((t, k) => { const r = [0.0052, 0.0044, 0.0036, 0.0012][k], cx = x + Math.sin(a) * l * t, cz = z + Math.cos(a) * l * t, cy = 0.0062 - 0.003 * t; return Array.from({ length: 5 }, (_, q) => { const b = q / 5 * Math.PI * 2; return [cx + Math.cos(a) * r * Math.cos(b), Math.max(0.0008, cy + r * Math.sin(b)), cz - Math.sin(a) * r * Math.cos(b)]; }); }); s.loft(row, SHANK, PLAIN, leg); }
    if (cock) s.tube([[x - e * 0.004, 0.042, z - 0.004, 0.0032, 0.0032, leg], [x - e * 0.008, 0.049, z - 0.020, 0.0006, 0.0006, leg]], 5, [0.45, 0.38, 0.26], PLAIN);
    // the eye, an orange ring round a black bead; the lobe; the wattle
    s.ball([e * 0.0192, 0.342 + hy, 0.1285], 0.0046, 0.0062, 0.0062, 1, IRIS, PLAIN, 8, 5); s.ball([e * 0.0222, 0.342 + hy, 0.1290], 0.0030, 0.0036, 0.0036, 1, EYE, PLAIN, 8, 5);
    s.ball([e * 0.0150, 0.327 + hy, 0.1160], 0.0034, 0.0062, 0.0050, 1, [0.86, 0.78, 0.70], PLAIN, 6, 4); const w = cock ? 1.75 : 1; s.ball([e * 0.0058, 0.3105 + hy - 0.004 * w, 0.1390], 0.0032, 0.0100 * w, 0.0070 * Math.sqrt(w), 1, COMB, PLAIN, 7, 5);
  }
  // the bill: two halves; the comb: a thin blade cut into points
  s.tube([[0, 0.327 + hy, 0.1430, 0.0078, 0.0050, 1], [0, 0.3300 + hy, 0.1500, 0.0072, 0.0100, 1], [0, 0.3375 + hy, 0.1480, 0.0046, 0.0060, 1]], fine ? 8 : 6, BILL, PLAIN); s.tube([[0, 0.3235 + hy, 0.1640, 0.0014, 0.0030, 1], [0, 0.3300 + hy, 0.1590, 0.0040, 0.0080, 1], [0, 0.3352 + hy, 0.1540, 0.0040, 0.0060, 1]], fine ? 8 : 6, BILL, PLAIN);
  const tall = cock ? 0.026 : 0.0115, points = 5, blade = []; for (let k = 0; k <= points * 2; k++) { const t = k / (points * 2), z = 0.146 - 0.052 * t, foot = 0.352 + hy + 0.006 * Math.sin(Math.PI * t) - (t > 0.8 ? 0.012 * (t - 0.8) * 5 : 0), high = foot + tall * (k % 2 ? 1 : 0.42) * Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.78)); blade.push([[0.0028, foot - 0.004, z], [0.0016, (foot + high) / 2, z], [0, high, z - 0.002 * t], [-0.0016, (foot + high) / 2, z], [-0.0028, foot - 0.004, z]]); }
  s.loft(blade, COMB, PLAIN, 1, 1, 0, false);
  return s.done();
}

/// The same, made elsewhere while the game goes on; `fine` 1 at one's feet, 2 across a yard.
export const hatch = nursery(import.meta.url, (kind, fine) => fowlShape(kind, fine < 2));
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = ({ data: [build, fine] }) => { const mesh = fowlShape(build, fine < 2); self.postMessage({ key: build + ':' + fine, mesh }, [mesh.vertices.buffer, mesh.indices.buffer, mesh.uvs.buffer]); };
