// Island Story: the shape of a face, from what one would measure on it. The game has four heads (human.js), a man's and a
// woman's of two ancestries, over the same points: what differs between two of them is therefore a move for each point. A
// face takes as much of it as it likes, feature by feature (its eyes from one, its nose half-way to another), then its
// features go where its own measures say, in millimetres. The heads as they come have the middle of the face too long, too
// wide and too flat, and gave the same look to everybody.
//
// Nothing here knows a name: who has which face is in features.js. All faces are made up.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, f) => a + (b - a) * f;
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/// What is usual for a grown man and a grown woman of the region, and for those from elsewhere: millimetres, but for `eye`,
/// `wings`, `wide`, `skull` (against the head as it comes) and `tilt` (degrees).
/// ipd: between the pupils. eye: size of the eyes. tilt: how much the outer corner is higher. lid: how open.
/// noseAt, mouthAt, chinAt: how far below the pupils the tip, the line of the lips and the point of the chin are.
/// out: how far the tip of the nose stands before the lips. bridge: how high its root is; hump: its back; wings: its width; up: the tip.
/// wide: the width of the mouth; upper, lower: how full the lips; corner: up or down.
/// cheekWide, jawWide: across the face; bone: how much the cheekbones show; full: round cheeks, or hollow; brow: its ridge; point: the chin forward; square: its width; temple, forehead, ears: fuller, rounder, further out.
/// from: how much of the other ancestry's shape goes into [eyes, nose, mouth, jaw, cheeks, skull]; sex: the same for the other sex.
export const USUAL = {
  'man-asian': { ipd: 63.5, eye: 1.09, tilt: 1, lid: 0, noseAt: 41, mouthAt: 68, chinAt: 113, out: 11.5, bridge: 0.1, hump: 0, wings: 1.02, up: 0, wide: 1.08, upper: 0.25, lower: 0.3, corner: 0.6, cheekWide: 142, jawWide: 121, bone: 0.25, full: 0, brow: 0.2, point: 0, square: 0, skull: 0.97, neck: 0.95, temple: 0, forehead: 0, ears: 0, from: [0.5, 0.35, 0.35, 0.4, 0.45, 0.5], sex: [0, 0, 0, 0, 0, 0] },
  'woman-asian': { ipd: 62, eye: 1.12, tilt: 2, lid: 0, noseAt: 37.5, mouthAt: 63, chinAt: 104, out: 10.5, bridge: 0.1, hump: 0, wings: 0.94, up: 0.2, wide: 1.06, upper: 0.3, lower: 0.35, corner: 0.75, cheekWide: 137, jawWide: 111, bone: 0.25, full: 0.2, brow: -0.2, point: 0, square: -0.2, skull: 0.965, neck: 0.92, temple: 0, forehead: 0, ears: -0.3, from: [0.5, 0.4, 0.4, 0.4, 0.45, 0.45], sex: [0, 0, 0, 0, 0, 0] },
  'man-caucasian': { ipd: 62.5, eye: 1.07, tilt: -0.5, lid: 0, noseAt: 43, mouthAt: 69.5, chinAt: 115.5, out: 14, bridge: 0, hump: 0, wings: 1, up: 0, wide: 1.08, upper: 0.05, lower: 0.15, corner: 0.6, cheekWide: 139, jawWide: 120, bone: 0.2, full: 0, brow: 0.3, point: 0.2, square: 0.1, skull: 1.03, neck: 0.98, temple: 0, forehead: 0, ears: 0, from: [0, 0, 0, 0, 0, 0], sex: [0, 0, 0, 0, 0, 0] },
  'woman-caucasian': { ipd: 61.5, eye: 1.09, tilt: 1, lid: 0, noseAt: 38.5, mouthAt: 64, chinAt: 106, out: 13, bridge: 0, hump: 0, wings: 0.95, up: 0.2, wide: 1.08, upper: 0.2, lower: 0.3, corner: 0.75, cheekWide: 135, jawWide: 110, bone: 0.25, full: 0.15, brow: -0.2, point: 0, square: -0.2, skull: 0.965, neck: 0.92, temple: 0, forehead: 0, ears: -0.3, from: [0, 0, 0, 0, 0, 0], sex: [0, 0, 0, 0, 0, 0] },
};
const REGIONS = 6;                                        // eyes, nose, mouth, jaw, cheeks, skull: as in `from` and `sex`

/// Moves the points `P` (metres, three numbers each) of the head of the build `own` into the face `f`, both sides alike.
/// `head(i)`: whether point i is of the head. `kin`: { race, sex }: the heads of the other ancestry and of the other sex over the
/// same points, each { pos (tenths of a millimetre), meta }; without them the face is only measured. Answers its landmarks, how
/// wide the mouth is against the usual and how much higher its corners are than its middle.
export function mold(P, count, head, meta, f, kin = null) {
  const A = P.slice(0, count * 3), [ex0, ey, ez] = meta.eyes[0], list = [], mm = 1e-3;
  for (let i = 0; i < count; i++) if (head(i)) list.push(i);
  // the landmarks follow the skin next to them
  const nearest = (x, y, z, n) => { const best = []; for (const i of list) { const d = (A[i * 3] - x) ** 2 + (A[i * 3 + 1] - y) ** 2 + (A[i * 3 + 2] - z) ** 2; if (best.length < n || d < best[n - 1][0]) { best.push([d, i]); best.sort((a, b) => a[0] - b[0]); if (best.length > n) best.pop(); } } return best.map(b => b[1]); };
  const lips = nearest(0, meta.mouth[1], meta.mouth[2], 6), brows = meta.brows[0].map(([x, y, z]) => nearest(x, y, z < ez - 0.05 ? ez + 0.02 : z, 3));      // one of the builds has a brow's first point behind the head
  const moved = ids => [0, 1, 2].map(k => ids.reduce((s, i) => s + P[i * 3 + k] - A[i * 3 + k], 0) / ids.length);
  const mouthY = () => meta.mouth[1] + moved(lips)[1], mouthZ = () => meta.mouth[2] + moved(lips)[2];
  const tipOf = () => { let t = [0, 0, -1]; const my = mouthY(); for (const i of list) if (Math.abs(A[i * 3]) < 0.004 && P[i * 3 + 1] > my + 0.006 && P[i * 3 + 1] < ey - 0.012 && P[i * 3 + 2] > t[2]) t = [0, P[i * 3 + 1], P[i * 3 + 2], i]; return t; };
  const chinOf = () => { let y = 9; const mz = mouthZ(); for (const i of list) if (Math.abs(A[i * 3]) < 0.004 && P[i * 3 + 2] > mz - 0.03) y = Math.min(y, P[i * 3 + 1]); return y; };

  // ---- shapes from the other heads, feature by feature. Each point belongs a little to several, a whole in all.
  const own = [], my0 = meta.mouth[1], mz0 = meta.mouth[2], tip0 = tipOf(), chin0 = chinOf(), bump = (x, y, z, c, r) => Math.exp(-1.4 * Math.max(0, Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]) - 0.55) ** 2 * 2);
  let ex = ex0, eyeR = meta.eyeR, fit = meta.skullFit.map(v => v.slice()), lip = [meta.mouth[3], meta.mouth[4]];
  const share = i => {
    const x = Math.abs(A[i * 3]), y = A[i * 3 + 1], z = A[i * 3 + 2], w = [
      3 * bump(x, y, z, [ex0, ey, ez + 0.004], [0.023, 0.0165, 0.03]), 3 * bump(x, y, z, [0, (tip0[1] + ey) / 2 - 0.004, tip0[2] - 0.012], [0.017, 0.028, 0.03]), 2.5 * bump(x, y, z, [0, my0, mz0], [0.03, 0.015, 0.03]),
      1.2 * ease(my0 + 0.03, my0 - 0.03, y), 0.8 * bump(x, y, z, [0.052, ey - 0.032, ez - 0.025], [0.03, 0.03, 0.05]), 0.3 + ease(ey + 0.012, ey + 0.04, y) + ease(ez - 0.06, ez - 0.1, z)];
    const all = w.reduce((a, b) => a + b); return w.map(v => v / all);
  };
  const low = chin0 - 0.012, end = chin0 - 0.05;           // from the chin down the neck is left more and more as it is
  if (kin) for (const [key, much] of [['race', f.from], ['sex', f.sex]]) {
    const other = kin[key]; if (!other || !much?.some(v => v)) continue;
    const [ox, oy, oz] = other.meta.eyes[0], Q = other.pos;
    for (const [k, i] of list.entries()) {
      const w = own[k] ||= share(i); let a = 0; for (let r = 0; r < REGIONS; r++) a += w[r] * (much[r] || 0);
      a *= ease(end, low, A[i * 3 + 1]); if (!a) continue;
      P[i * 3] += a * (Q[i * 3] / 1e4 - A[i * 3]); P[i * 3 + 1] += a * (Q[i * 3 + 1] / 1e4 - oy - A[i * 3 + 1] + ey); P[i * 3 + 2] += a * (Q[i * 3 + 2] / 1e4 - oz - A[i * 3 + 2] + ez);
    }
    ex += much[0] * (ox - ex0); lip = lip.map((v, j) => v + much[2] * (other.meta.mouth[3 + j] - meta.mouth[3 + j]));
    for (let j = 1; j < 3; j++) { const from = [0, ey, ez][j], to = [0, oy, oz][j]; fit[0][j] += much[5] * (other.meta.skullFit[0][j] - to - meta.skullFit[0][j] + from); }
    for (let j = 0; j < 3; j++) fit[1][j] += much[5] * (other.meta.skullFit[1][j] - meta.skullFit[1][j]);
  }

  // ---- the skull and the neck: how wide
  const each = fn => { for (const i of list) { const o = i * 3, side = P[o] < 0 ? -1 : 1, x = Math.abs(P[o]), d = fn(x, P[o + 1], P[o + 2], A[o + 1], A[o + 2]); if (d) { P[o] = side * Math.max(0, x + d[0]); P[o + 1] += d[1]; P[o + 2] += d[2]; } } };
  each((x, y, z, y0) => { const up = ease(low, ey - 0.03, y0), k = mix(1, f.skull, up) * mix(1, f.neck, ease(end - 0.03, end, y0) * (1 - ease(low, low + 0.03, y0)) ); return [x * (k - 1), 0, 0]; });
  fit[1][0] *= f.skull; ex *= f.skull;

  // ---- the eyes: apart, larger, at a slant; the lids stay round the eyeball
  const half = f.ipd * mm / 2, slant = f.tilt * Math.PI / 180;
  each((x, y, z) => {
    if (z < ez - 0.045) return null;
    const u = x - ex, v = y - ey, d = Math.hypot(u / 0.021, v / 0.0145), on = 1 - ease(0.95, 2.3, d), k = (f.eye - 1) * on, a = slant * on * ease(0.004, 0.012, x), wide = f.lid * Math.exp(-((u / 0.016) ** 2) - (v / 0.0085) ** 2);
    return [(half - ex) * (1 - ease(1.05, 2.5, d)) * ease(0, 0.011, x) + u * k - v * a, v * k + u * a + v * wide * 1.4, (z - ez) * k * 0.9];
  });
  ex = half; eyeR *= f.eye;

  // ---- heights: the tip of the nose, the lips, the chin
  const front = z => ease(ez - 0.135, ez - 0.075, z);
  let tip = tipOf(), my = mouthY(), chin = chinOf();
  const stops = [[ey - 0.008, 0], [tip[1], ey - f.noseAt * mm - tip[1]], [my, ey - f.mouthAt * mm - my], [chin, ey - f.chinAt * mm - chin], [chin - 0.05, 0]];
  const slope = stops.map((s, k) => k && k < stops.length - 1 ? (stops[k - 1][1] - stops[k + 1][1]) / (stops[k - 1][0] - stops[k + 1][0]) : 0);      // one smooth curve through them: a corner in it would show as a crease across the cheeks
  const down = y => {
    if (y >= stops[0][0]) return 0;
    for (let k = 1; k < stops.length; k++) if (y >= stops[k][0]) {
      const h = stops[k - 1][0] - stops[k][0], t = (y - stops[k][0]) / h, a = t * t, b = a * t;
      return (2 * b - 3 * a + 1) * stops[k][1] + (b - 2 * a + t) * h * slope[k] + (3 * a - 2 * b) * stops[k - 1][1] + (b - a) * h * slope[k - 1];
    }
    return 0;
  };
  const whole = y => stops[3][1] * (y > chin ? ease(ey - 0.008, chin, y) : 1 - ease(chin, chin - 0.05, y));      // the cheeks only follow the chin: what the nose and the lips do would fold them
  each((x, y, z) => { const d = mix(down(y), whole(y), ease(0.026, 0.056, x)); return d ? [0, d * mix(0.25, 1, front(z)), 0] : null; });

  // ---- widths, measured on the outline; what is in the middle of the face stays
  my = mouthY(); chin = chinOf(); tip = tipOf(); let mz = mouthZ();
  const across = (y, thick, back) => { let a = 0; for (const i of list) if (Math.abs(P[i * 3 + 1] - y) < thick && P[i * 3 + 2] > back) a = Math.max(a, Math.abs(P[i * 3])); return a; };
  const cy = ey - 0.02, atCheeks = f.cheekWide * mm / 2 / (across(cy, 0.01, ez - 0.06) || 0.07), jy = my + 0.002, atJaw = f.jawWide * mm / 2 / (across(jy, 0.008, mz - 0.1) || 0.06);
  each((x, y, z, y0) => {
    const c = Math.exp(-(((y - cy) / 0.034) ** 2)), j = y < jy ? ease(chin - 0.03, chin + 0.014, y) : Math.exp(-(((y - jy) / 0.026) ** 2)), all = c + j, k = ((atCheeks - 1) * c + (atJaw - 1) * j) / (all < 0.8 ? 1 : 1 + (all - 0.8) ** 2 / (all - 0.6));
    return k ? [x * k * ease(0.012, 0.046, x) * mix(0.35, 1, front(z)) * ease(end, low, y0), 0, 0] : null;
  });

  // ---- the features themselves
  const old = f.age || 0, scale = (x, y, z, c, r, reach, k) => x * (k - 1) * Math.exp(-(((y - c[0]) / r[0]) ** 2) - ((z - c[1]) / r[1]) ** 2 - (x / reach) ** 4);
  const out = f.out * mm - (tip[2] - mz), jawX = f.jawWide * mm / 2;
  const pulls = [                                           // how much, where, how far it reaches, and which way at full strength (metres; x away from the middle)
    [1, [0, tip[1], tip[2]], 0.0135, [0, 0, out]], [out > 0 ? 0.55 : 0.3, [0, (tip[1] + ey) / 2, tip[2] - 0.008], 0.015, [0, 0, out]],
    [f.bridge, [0, ey - 0.004, ez + 0.026], 0.016, [0, 0, 0.0048]], [f.hump, [0, mix(ey, tip[1], 0.45), tip[2] - 0.006], 0.011, [0, 0, 0.0034]], [f.up, [0, tip[1], tip[2]], 0.012, [0, 0.0042, 0.0006]],
    [f.bone, [0.052, ey - 0.024, ez - 0.012], 0.023, [0.0042, 0.0016, 0.005]], [f.full, [0.045, my + 0.02, mz - 0.03], 0.027, [0.0062, 0, 0.0052]], [f.brow, [0.02, ey + 0.021, ez + 0.02], 0.018, [0.0004, -0.0012, 0.0044]],
    [f.point, [0, chin + 0.012, mz - 0.012], 0.021, [0, -0.0006, 0.006]], [f.square, [0.02, chin + 0.01, mz - 0.014], 0.017, [0.006, -0.0008, 0.0012]], [Math.max(0, f.square), [jawX * 0.92, my - 0.016, mz - 0.07], 0.024, [0.0036, -0.0024, 0]],
    [f.corner, [0.0245, my, mz - 0.008], 0.0125, [0.0003, 0.0036, 0]], [f.temple, [0.062, ey + 0.022, ez - 0.03], 0.024, [0.0045, 0, 0.002]], [f.forehead, [0, ey + 0.052, ez + 0.012], 0.034, [0, 0, 0.0055]],
    [old, [0.05, my - 0.004, mz - 0.034], 0.017, [-0.0032, 0, -0.0028]], [old, [0.036, my - 0.024, mz - 0.02], 0.014, [0.0026, -0.003, 0.0012]], [old, [0, tip[1] - 0.003, tip[2]], 0.012, [0, -0.0022, 0.0008]],      // cheeks that have thinned, what hangs beside the chin, a nose that goes down
  ].filter(p => p[0]);
  each((x, y, z, y0, z0) => {
    if (z < ez - 0.12) return null;
    const quiet = ease(1.0, 1.5, Math.hypot((x - ex) / 0.0205, (y - ey) / 0.0125, (z - ez) / 0.03)), d = [0, 0, 0];      // the lids are done with
    for (const [much, at, reach, move] of pulls) { const d2 = ((x - at[0]) ** 2 + (y - at[1]) ** 2 + (z - at[2]) ** 2) / (reach * reach); if (d2 < 6) { const w = Math.exp(-d2) * much; d[0] += move[0] * w * Math.min(1, x / 0.004); d[1] += move[1] * w; d[2] += move[2] * w; } }
    d[0] += scale(x, y, z, [tip[1] - 0.003, tip[2] - 0.016], [0.0115, 0.02], 0.026, f.wings) + scale(x, y, z, [ey - 0.012, ez + 0.02], [0.016, 0.02], 0.016, f.root ?? 1) + scale(x, y, z, [my, mz - 0.006], [0.013, 0.03], 0.04, f.wide);
    const over = y - my, by = Math.exp(-((x / 0.024) ** 2)) * ease(mz - 0.02, mz - 0.008, z), much = over > 0 ? f.upper : f.lower;
    if (much) { const w = Math.exp(-((over / 0.012) ** 2)) * by * much; d[1] += 0.0018 * w * clamp(over / 0.005, -1, 1); d[2] += 0.0022 * w; }
    return d.map(v => v * quiet);
  });
  if (f.ears) each((x, y, z) => { const e = ease(f.skull * 0.071, f.skull * 0.082, x) * Math.exp(-(((z - ez + 0.09) / 0.03) ** 2)); return e ? [e * f.ears * 0.006, 0, 0] : null; });

  tip = tipOf(); const m = moved(lips);
  return {
    eyes: [[ex, ey, ez], [-ex, ey, ez]], eyeR, skullFit: fit, top: meta.top, chin: chinOf(), tip: tip.slice(0, 3), brows: [0, 1].map(s => meta.brows[s].map((b, k) => { const g = moved(brows[k]); return [b[0] + (s ? -g[0] : g[0]), b[1] + g[1], b[2] + g[2]]; })),
    mouth: [0, meta.mouth[1] + m[1], meta.mouth[2] + m[2], 0.86 * lip[0] + 0.0014 * f.upper, 0.86 * lip[1] + 0.0014 * f.lower], wide: f.wide, lift: 0.0034 * f.corner,
  };
}
