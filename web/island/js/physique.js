// Island Story: what training and food do to the shape of a body. Muscle and fat go from -1 to 1 around the figure
// someone came with; each part answers in its own way (arms, chest, back, thighs, belly, hips), and it all fades to nothing
// at the neck, the hands and the feet. human.js calls it before the clothes are cut, so that they follow.
// Two more numbers say how someone is built, whatever they eat: `vee`, broad shoulders over narrow hips, and `curve`, a
// drawn-in waist between the chest and fuller hips.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), bell = (y, at, wide) => Math.exp(-(((y - at) / wide) ** 2)), ease = (a, b, v) => { const f = clamp((v - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); };
const ARM = b => b >= 3 && b <= 6, LEG = b => b >= 7 && b <= 10;
const STEP = 0.02, ROWS = 76;

/// How much wider a limb gets at height `y`, as a share of its radius.
const arm = (y, m, f) => ease(0.88, 0.94, y) * (m * (m > 0 ? 1 : 0.7) * (0.24 * bell(y, 1.235, 0.075) + 0.15 * bell(y, 1.35, 0.05) + 0.12 * bell(y, 1.04, 0.05)) + f * (f > 0 ? 1 : 0.6) * (0.17 * bell(y, 1.25, 0.09) + 0.05 * bell(y, 1.03, 0.06)));
const leg = (y, m, f) => ease(0.13, 0.2, y) * (m * (m > 0 ? 1 : 0.7) * (0.11 * bell(y, 0.72, 0.13) + 0.1 * bell(y, 0.37, 0.07)) + f * (f > 0 ? 1 : 0.6) * (0.14 * bell(y, 0.8, 0.14) + 0.05 * bell(y, 0.36, 0.09)));
/// How someone is built: the same for the trunk, as a share of its width, and of its depth in front and behind.
const built = (y, v, c) => v * (0.085 * bell(y, 1.37, 0.07) + 0.05 * bell(y, 1.25, 0.07) - 0.075 * bell(y, 1.03, 0.08)) + c * (0.115 * bell(y, 0.9, 0.08) - 0.2 * bell(y, 1.085, 0.07) - 0.045 * bell(y, 1.38, 0.06));
const sunk = (y, v, c, ahead) => v * (ahead ? 0.05 * bell(y, 1.31, 0.05) - 0.07 * bell(y, 1.06, 0.07) : 0.05 * bell(y, 1.3, 0.09)) + c * (ahead ? -0.13 * bell(y, 1.07, 0.08) : 0.15 * bell(y, 0.9, 0.065) - 0.1 * bell(y, 1.09, 0.065));
/// The trunk: its width, then its depth in front (`ahead` 1) and behind (0).
const wide = (y, m, f) => m * (0.075 * bell(y, 1.3, 0.075) + 0.03 * bell(y, 1.18, 0.06) - 0.02 * bell(y, 1.04, 0.05)) + f * (f > 0 ? 1 : 0.55) * (0.15 * bell(y, 1.05, 0.085) + 0.09 * bell(y, 0.92, 0.07) + 0.045 * bell(y, 1.28, 0.08));
const deep = (y, m, f, ahead) => m * (ahead ? 0.11 * bell(y, 1.3, 0.055) - 0.03 * bell(y, 1.08, 0.06) : 0.07 * bell(y, 1.31, 0.09)) + f * (f > 0 ? 1 : 0.5) * (ahead ? 0.36 * bell(y, 1.045, 0.08) + 0.08 * bell(y, 1.28, 0.06) : 0.1 * bell(y, 1.08, 0.09) + 0.12 * bell(y, 0.92, 0.06));

/// Moves the points `P` (metres, three for each of the first `count`). `bone`, `other`, `weight` (0 to 255): what each hangs from.
export function physique(P, count, bone, other, weight, { muscle: m = 0, fat: f = 0, vee: v = 0, curve: c_ = 0 } = {}) {
  if (!m && !f && !v && !c_) return P;
  // the middle of each limb and of the trunk, slice by slice
  const mid = { l: new Float32Array(ROWS * 3), r: new Float32Array(ROWS * 3), L: new Float32Array(ROWS * 3), R: new Float32Array(ROWS * 3), t: new Float32Array(ROWS * 3) };
  const row = y => clamp(y / STEP, 0, ROWS - 1.01), share = (i, is) => { const w = weight[i] / 255; return (is(bone[i]) ? 1 - w : 0) + (is(other[i]) ? w : 0); };
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], b = bone[i];
    if (b === 2 || b > 10) continue;
    const c = ARM(b) ? (x > 0 ? mid.l : mid.r) : LEG(b) ? (x > 0 ? mid.L : mid.R) : mid.t, k = Math.round(row(y));
    c[k * 3] += x; c[k * 3 + 1] += z; c[k * 3 + 2]++;
  }
  for (const c of Object.values(mid)) {
    const some = []; for (let k = 0; k < ROWS; k++) if (c[k * 3 + 2] > 3) { c[k * 3] /= c[k * 3 + 2]; c[k * 3 + 1] /= c[k * 3 + 2]; some.push(k); }
    if (!some.length) continue;
    for (let k = 0; k < ROWS; k++) if (!some.includes(k)) { const q = some.reduce((a, b) => (Math.abs(b - k) < Math.abs(a - k) ? b : a)); c[k * 3] = c[q * 3]; c[k * 3 + 1] = c[q * 3 + 1]; }
    for (let pass = 0; pass < 6; pass++) for (let j = 0; j < 2; j++) { let last = c[j]; for (let k = 1; k < ROWS - 1; k++) { const was = c[k * 3 + j]; c[k * 3 + j] = (last + was * 2 + c[k * 3 + 3 + j]) / 4; last = was; } }
  }
  const at = (c, y) => { const v = row(y), k = Math.floor(v), t = v - k; return [c[k * 3] * (1 - t) + c[k * 3 + 3] * t, c[k * 3 + 1] * (1 - t) + c[k * 3 + 4] * t]; };
  for (let i = 0; i < count; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], b = bone[i];
    if (b === 2 && y > 1.5 || b > 10 || y < 0.12) continue;
    const a = share(i, ARM), l = share(i, LEG), t = Math.max(0, 1 - a - l), end = 1 - ease(1.42, 1.5, y);
    let dx = 0, dz = 0;
    if (a > 0) { const [cx, cz] = at(x > 0 ? mid.l : mid.r, y), g = a * (arm(y, m, f) - 0.13 * c_ * ease(0.9, 1.0, y) * (1 - ease(1.34, 1.42, y))); dx += (x - cx) * g; dz += (z - cz) * g; }
    if (l > 0) { const [cx, cz] = at(x > 0 ? mid.L : mid.R, y), g = l * (leg(y, m, f) + 0.07 * c_ * bell(y, 0.84, 0.1)); dx += (x - cx) * g; dz += (z - cz) * g; }
    if (t > 0 || a > 0) {
      const [, cz] = at(mid.t, y), ahead = ease(-0.02, 0.05, z - cz), flat = 1 - ease(0.1, 0.17, Math.abs(x)) * 0.75;
      const s = t * end, out = wide(y, m, f) + built(y, v, c_);
      dx += x * out * s + (a > 0 ? Math.sign(x) * 0.18 * wide(Math.max(y, 1.26), m, 0) * a * ease(1.0, 1.25, y) + Math.sign(x) * (0.0125 * v - 0.009 * c_) * a * ease(1.0, 1.25, y) + Math.sign(x) * 0.16 * Math.max(0, f) * 0.12 * a : 0);      // the arms are carried outwards by the back and the flanks
      dz += (z - cz) * ((deep(y, m, f, true) + sunk(y, v, c_, true)) * ahead * flat + (deep(y, m, f, false) + sunk(y, v, c_, false)) * (1 - ahead)) * s;
      if (c_) dz += 0.013 * c_ * bell(y, 1.255, 0.05) * bell(Math.abs(x), 0.078, 0.05) * ahead * s;
    }
    P[i * 3] = (LEG(b) || b === 0 && y < 0.88) && Math.abs(x) > 0.002 ? Math.sign(x) * Math.max(Math.min(0.003, Math.abs(x)), (x + dx) * Math.sign(x)) : x + dx;
    P[i * 3 + 2] = z + dz;
  }
  return P;
}
