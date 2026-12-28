// Island Story: the roads are not billiard tables. Long waves in the asphalt, patches laid a finger's breadth too high, holes
// that the rain opens again every year. `bump(x, z)`: how much higher (metres) the road is there than the road as it was
// laid. Always the same at the same place, so that a wheel drops into the hole one sees (renderer.js paints them from the
// same numbers: `HOLE`), and whoever comes this way every day knows it.

/// A number between 0 and 1 for a cell; the same in GLSL (uints wrap the same way there).
export const cell = (i, j, k) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const SIZE = 7, SHARE = 0.17;                     // metres: one cell may hold one hole; how many of them do

/// The hole, or the patch, of the cell (i, j): { x, z, r, deep, patch } or null. A patch stands proud of the road.
export function hole(i, j) {
  const v = cell(i, j, 1); if (v > SHARE) return null;
  const patch = v < SHARE * 0.45, r = patch ? 0.45 + 0.5 * cell(i, j, 2) : 0.16 + 0.24 * cell(i, j, 2);
  return { x: (i + 0.2 + 0.6 * cell(i, j, 3)) * SIZE, z: (j + 0.2 + 0.6 * cell(i, j, 4)) * SIZE, r, deep: patch ? -0.014 : 0.024 + 0.034 * cell(i, j, 5), patch };
}

const smooth = v => { const f = v < 0 ? 0 : v > 1 ? 1 : v; return f * f * (3 - 2 * f); };
/// Waves of three lengths, a few millimetres each.
const waves = (x, z) => 0.0065 * Math.sin(x * 1.31 + 1.7 * Math.sin(z * 0.37)) + 0.0055 * Math.sin(z * 1.53 + 1.3 * Math.sin(x * 0.41)) + 0.0035 * Math.sin((x + z) * 3.9 + 2 * Math.sin(z * 1.1));

export function bump(x, z) {
  let y = waves(x, z); const i = Math.floor(x / SIZE), j = Math.floor(z / SIZE), h = hole(i, j);        // a hole lies well inside its cell
  if (h) { const d = Math.hypot(x - h.x, z - h.z) / h.r; if (d < 1.25) y -= h.deep * (1 - smooth((d - 0.55) / 0.6)); }
  return y;
}
/// The hole one is in at (x, z), if any.
export function inHole(x, z) { const h = hole(Math.floor(x / SIZE), Math.floor(z / SIZE)); return h && !h.patch && Math.hypot(x - h.x, z - h.z) < h.r ? h : null; }

/// The springs of one vehicle: what the wheels do under it, and what is left of that in the saddle.
export class Springs {
  constructor() { this.y = this.vy = this.p = this.vp = this.r = this.vr = 0; this.slope = this.bank = this.acc = 0; this.was = null; }

  /// `front`, `rear`: the height of the ground under each axle; `bank`: how the road leans; `v`: metres a second; `soft`:
  /// how many swings a second; `turn`: metres a second squared to the right. Leaves `y`, `pitch` and `roll`, over the ground at the middle.
  step(dt, { front, rear, base, bank = 0, v = 0, turn = 0, soft = 1.7, dive = 0.007, sway = 0.005 }) {
    const slope = Math.atan2(front - rear, base);
    if (this.was === null || dt > 0.3) { this.slope = slope; this.bank = bank; this.was = v; }
    const near = Math.min(1, dt * 9); this.slope += (slope - this.slope) * near; this.bank += (bank - this.bank) * near;
    if (dt > 0) { const a = Math.max(-9, Math.min(6, (v - this.was) / dt)); this.acc += (a - this.acc) * Math.min(1, dt * 7); this.was = v; }
    const w = soft * 6.283, c = 2 * 0.24 * w, up = this.lift || 0, nose = this.nose || 0;
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 90) {
      const h = Math.min(left, 1 / 90);
      this.vy += ((up - this.y) * w * w - c * this.vy) * h; this.y += this.vy * h;
      this.vp += ((nose + this.acc * dive - this.p) * w * w - c * this.vp) * h; this.p += this.vp * h;
      this.vr += ((-turn * sway - this.r) * w * w - c * this.vr) * h; this.r += this.vr * h;
    }
    this.pitch = this.slope + this.p; this.roll = this.bank + this.r;
  }
  /// The bumps under the two axles, for the next step.
  over(f, r, base) { this.lift = (f + r) / 2; this.nose = Math.atan2(f - r, base); }
}
