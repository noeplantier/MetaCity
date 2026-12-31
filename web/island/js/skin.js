// Island Story: the colours skin really has. Measured in the light of day, human skin lies on a narrow road through all the
// colours there are: from very light to very dark its red hardly changes, and its yellow is strongest in the middle. A brown
// picked by eye is nearly always more orange than that, and reads as clay. A colour of the cast is drawn back to the road
// here, with some of its own difference kept, so that people still differ.

const D65 = [0.95047, 1, 1.08883];
const open = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), shut = v => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055), f = v => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116), g = v => (v ** 3 > 0.008856 ? v ** 3 : (v - 16 / 116) / 7.787);
/// A colour (0 to 1 each) as the eye measures it: how light, how red, how yellow; and back.
export function lab(c) {
  const [r, gr, b] = c.map(open), x = f((0.4124 * r + 0.3576 * gr + 0.1805 * b) / D65[0]), y = f(0.2126 * r + 0.7152 * gr + 0.0722 * b), z = f((0.0193 * r + 0.1192 * gr + 0.9505 * b) / D65[2]);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export function rgbOf([L, a, b]) {
  const y = (L + 16) / 116, X = g(y + a / 500) * D65[0], Y = g(y), Z = g(y - b / 200) * D65[2];
  return [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z].map(v => shut(Math.min(1, Math.max(0, v))));
}

/// [how light, how red, how yellow] of people's skin, from the darkest to the lightest.
const ROAD = [[24, 7.5, 8.5], [32, 10, 12.5], [40, 12, 16.5], [48, 13, 19], [56, 12.8, 20], [64, 11.6, 18.6], [72, 9.4, 15.8], [80, 6.8, 13]];
const KEPT = 0.22;                                        // of what is one's own beyond that
/// Where the road is at this lightness: [red, yellow].
export function road(L) {
  let i = 0; while (i < ROAD.length - 2 && L > ROAD[i + 1][0]) i++;
  const [p, q] = [ROAD[i], ROAD[i + 1]], t = Math.min(1, Math.max(0, (L - p[0]) / (q[0] - p[0]))); return [p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
}
/// The skin somebody would have whose colour was picked as `c`.
export function humanSkin(c) { const [L, a, b] = lab(c), [r, y] = road(L); return rgbOf([L, r + (a - r) * KEPT, y + (b - y) * KEPT]); }
