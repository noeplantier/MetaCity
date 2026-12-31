// Island Story: cloth that has been worn. A shirt just cut from a body is as smooth as a wetsuit; one that somebody lives in
// falls in folds from the shoulder blades, spills over its belt, gathers up a sleeve, and trousers pile on the feet. Here the
// surface of a garment is pushed out along itself by a few millimetres, by long shapes that follow each of its parts, never
// into the body, and never at a hem or a neckline. Everybody creases their clothes in their own way: `seed`.

const ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, bell = (v, at, wide) => Math.exp(-(((v - at) / wide) ** 2));
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/// Smooth chance in space, -1 to 1.
export function haze(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = v => v * v * (3 - 2 * v), u = s(x - i), v = s(y - j), w = s(z - k), mix = (a, b, t) => a + (b - a) * t;
  const row = (b, c) => mix(hash(i, j + b, k + c), hash(i + 1, j + b, k + c), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w) * 2 - 1;
}
/// A fold: round on top, narrow at the foot. 0 to 1.
const fold = n => 1 - Math.sqrt(n * n * 3.4 + 0.012) * 0.9;
const cut = v => Math.max(0, v);

/// How far out the cloth stands at a point of a shirt's trunk, of its sleeve, of a trouser leg: 0 to about 1. `a`: metres round it.
export function onTrunk(x, y, z, seed, tucked) {
  const back = ease(0.02, -0.05, z), wander = haze(x * 7 + seed, y * 5, z * 7) * 0.5, side = Math.abs(x);
  const falls = cut(fold(haze(x * 15 + wander, y * 3.1 + seed, z * 12))) * ease(1.42, 1.22, y) * (0.55 + 0.45 * back);        // down from the chest and from the shoulder blades
  const pull = cut(fold(haze((side - (1.36 - y) * 0.9) * 15, (side + y) * 3.5 + seed, z * 6))) * bell(y, 1.24, 0.09) * ease(0.05, 0.12, side);      // drawn towards the armpits
  const spill = cut(fold(haze(x * 7 + seed, y * 19 + wander * 1.6, z * 7))) * (tucked ? bell(y, 1.075, 0.05) * 1.25 : bell(y, 1.02, 0.07) * 0.55);      // over a belt
  return Math.max(falls * 0.8, pull * 0.75, spill) * (tucked ? ease(1.0, 1.05, y) : 1);
}
export function onSleeve(x, y, z, seed, low) {
  const turn = Math.atan2(Math.abs(x) - 0.205, z), wander = haze(x * 9 + seed, y * 8, z * 9) * 0.6, long = low < 1.1;
  const rings = cut(fold(haze(turn * 0.75 + seed, y * 17 + 0.55 * turn + wander, x > 0 ? 3.5 : 9.5)));
  return rings * (long ? 0.35 + 0.65 * Math.max(bell(y, 1.1, 0.075), bell(y, low + 0.055, 0.05)) : 0.5 * ease(1.34, 1.27, y));       // most at the elbow, and pushed up from the wrist
}
export function onLeg(x, y, z, seed, low) {
  const turn = Math.atan2(Math.abs(x) - 0.095, z), wander = haze(x * 8 + seed, y * 6, z * 8) * 0.6, side = x > 0 ? 5.5 : 11.5, long = low < 0.4;
  const across = cut(fold(haze(turn * 0.7 + seed, y * 14 + 0.5 * turn + wander, side))), down = cut(fold(haze(turn * 2.3 + wander, y * 2.6 + seed, side)));
  const seat = cut(fold(haze((Math.abs(x) + y) * 13 + wander, turn * 0.8 + seed, side))) * bell(y, 0.83, 0.06);
  return Math.max(long ? across * Math.max(bell(y, low + 0.07, 0.075) * 1.1, bell(y, 0.5, 0.075) * (z < 0 ? 0.95 : 0.5)) : 0, down * 0.6 * ease(0.92, 0.8, y), seat * 0.75);
}

/// Creases the cloth `S` (metres, three for each point) of one garment where it is worn (`list`), along its normals `M`.
/// `inside(i)`: metres from its nearest edge; `part(i)`: 'trunk', 'sleeve' or 'leg'; `loose`: how much more cloth than body there is.
export function crease(S, M, list, { seed = 0, part, inside, tucked = false, low = 0, loose = 1 }) {
  for (const i of list) {
    const o = i * 3, x = S[o], y = S[o + 1], z = S[o + 2], which = part(i), free = ease(0.002, 0.04, inside(i)); if (!free) continue;
    const h = which === 'sleeve' ? onSleeve(x, y, z, seed, low) * 0.0135 : which === 'leg' ? onLeg(x, y, z, seed, low) * 0.0155 : onTrunk(x, y, z, seed, tucked) * 0.0190;
    const by = h * free * loose; S[o] += M[o] * by; S[o + 1] += M[o + 1] * by * 0.6; S[o + 2] += M[o + 2] * by;
  }
  return S;
}
/// A number of somebody's own, from their name.
export const ownSeed = (who = '') => { let s = 5; for (const c of String(who)) s = Math.imul(s ^ c.charCodeAt(0), 16777619) >>> 0; return (s % 9973) / 37; };
