// What the one played wears on their head, shaped to that very head (the skull of human.js) rather than set on a ball:
// a temple udeng, a cap, a scooter helmet, a rice-field hat, a fisherman's band. Plain, without a mark or a name.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const bell = (v, at, wide) => Math.exp(-(((v - at) / wide) ** 2));
const off = az => Math.abs(((az % TAU) + TAU + Math.PI) % TAU - Math.PI);                     // 0 ahead, pi behind

/// Adds it to the shape `s`. `mats`: { CLOTH, BATIK, GLOSS } of characters.js; `accent`: its colour.
export function headwear(s, look, meta, hi, accent, { CLOTH, BATIK, GLOSS }) {
  const [C, R] = meta.skullFit, around = hi ? 48 : 30, up = R[1] / 0.1165, dark = accent.map(c => c * 0.55);
  const on = (az, y, e) => { const la = Math.asin(clamp((y - C[1]) / (R[1] + e), -0.98, 1)), c = Math.cos(la); return [C[0] + (R[0] + e) * c * Math.sin(az), y, C[2] + (R[2] + e) * c * Math.cos(az)]; };
  const ring = f => Array.from({ length: around }, (_, q) => f(q / around * TAU));
  // from the top of the head down to `low(az)`, `e` metres off it
  const dome = (low, e, colour, mat, rows = hi ? 14 : 9, more = () => 0) => s.loft(Array.from({ length: rows + 1 }, (_, k) => ring(az => {
    const t = k / rows, top = C[1] + R[1] + e, y0 = low(az), la0 = Math.asin(clamp((y0 - C[1]) / (R[1] + e), -0.98, 0.98)), la = Math.PI / 2 - 0.015 - (Math.PI / 2 - 0.015 - la0) * t;
    return on(az, Math.min(top, C[1] + (R[1] + e) * Math.sin(la)), e + more(az, t));
  })), colour, mat, 2);
  // a cord or a band along a line of points: `a` wide up and down, `b` thick
  const cord = (line, a, b, colour, mat, closed = true, bone = 2) => {
    const n = line.length, sides = 6;
    const rings = line.map((p, q) => {
      const p1 = line[closed ? (q + 1) % n : Math.min(n - 1, q + 1)], p0 = line[closed ? (q + n - 1) % n : Math.max(0, q - 1)], t = p1.map((v, j) => v - p0[j]), l = Math.hypot(...t) || 1;
      let o = [p[0] - C[0], (p[1] - C[1]) * 0.4, p[2] - C[2]];
      const d = (o[0] * t[0] + o[1] * t[1] + o[2] * t[2]) / l / l; o = o.map((v, j) => v - t[j] * d);
      const m = Math.hypot(...o) || 1; o = o.map(v => v / m);
      const w = [t[1] * o[2] - t[2] * o[1], t[2] * o[0] - t[0] * o[2], t[0] * o[1] - t[1] * o[0]].map(v => v / l);
      return Array.from({ length: sides }, (_, k) => { const c = Math.cos(k / sides * TAU) * b, i = Math.sin(k / sides * TAU) * a; return p.map((v, j) => v + o[j] * c + w[j] * i); });
    });
    if (closed) rings.push(rings[0]);
    s.loft(rings, colour, mat, bone);
  };

  if (look.flower) {                                 // a frangipani over the ear: five petals, each lying on the next, yellow at the heart
    const ear = meta.ear || [0.09, C[1], C[2]], petal = [1, 3, 5].map(i => parseInt(look.flower.slice(i, i + 2), 16) / 255), heart = [0.96, 0.72, 0.16];
    const c = [-(ear[0] - 0.004), ear[1] + 0.036, ear[2] + 0.012], n = [-0.86, 0.3, 0.42], l = Math.hypot(...n), out = n.map(v => v / l), a = [0, 0, 1].map((v, j) => v - out[j] * out[2]), al = Math.hypot(...a), e1 = a.map(v => v / al), e2 = [out[1] * e1[2] - out[2] * e1[1], out[2] * e1[0] - out[0] * e1[2], out[0] * e1[1] - out[1] * e1[0]];
    const long = hi ? 8 : 5, broad = hi ? 6 : 4;
    for (let k = 0; k < 5; k++) for (const [from, to, tone] of [[0, 0.42, heart], [0.36, 1, petal]]) {
      const q = k / 5 * TAU, rows = [];
      for (let j = 0; j <= long; j++) {
        const t = from + (to - from) * j / long, r = 0.0245 * t, w = 0.0092 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.86)) ** 0.8, row = [];
        for (let i = 0; i <= broad; i++) {
          const u = i / broad * 2 - 1, x = Math.cos(q) * r - Math.sin(q) * (u * w + 0.004 * t * t), y = Math.sin(q) * r + Math.cos(q) * (u * w + 0.004 * t * t);
          const up = 0.004 + 0.009 * t - 0.011 * t * t + u * 0.0022 * t + 0.0012 * u * u + (tone === heart ? 0.0004 : 0);      // one edge over, the other under
          row.push([0, 1, 2].map(d => c[d] + e1[d] * x + e2[d] * y + out[d] * up));
        }
        rows.push(row);
      }
      s.loft(rows, tone, CLOTH, 2, 2, 0, false);
    }
  }
  if (look.gear === 'cap') {
    const low = az => C[1] + (0.03 - 0.03 * ease(1.0, 2.8, off(az))) * up, seam = az => -0.0022 * Math.max(0, Math.cos(az * 3 + 0.0001)) ** 60 - 0.0022 * Math.max(0, -Math.cos(az * 3)) ** 60;
    const front = az => Math.max(0, Math.cos(az)) ** 1.5;            // the two front panels stand up straight, the crown is nearly flat
    dome(low, 0.012, accent, CLOTH, hi ? 16 : 10, (az, t) => seam(az) * ease(0, 0.2, t) + (0.004 + 0.012 * front(az)) * bell(t, 0.5, 0.26) + 0.004 * front(az) * bell(t, 0.8, 0.2) - 0.012 * (1 - ease(0, 0.34, t)));
    cord(ring(az => on(az, low(az) + 0.001, 0.0135)), 0.0026, 0.0014, dark, CLOTH);
    s.ball([C[0], C[1] + R[1] + 0.0008, C[2]], 0.0065, 0.003, 0.0065, 2, accent, CLOTH, 10, 4);
    const cols = hi ? 22 : 14, rows = 6, wide = 1.0;                 // the peak, curved like one that has been worn
    const peak = (thick, lip) => Array.from({ length: rows + 1 }, (_, k) => Array.from({ length: cols + 1 }, (_, q) => {
      const u = q / cols * 2 - 1, az = u * wide, p = on(az, low(az) + 0.002, 0.012), f = k / rows * (lip ? 1 : 0.985), len = 0.078 * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.6)) * f;
      return [p[0] + Math.sin(az) * len * 0.22, p[1] - 0.016 * f - 0.34 * Math.abs(p[0]) ** 1.6 * f - thick, p[2] + len];
    }));
    const over = peak(0, true), under = peak(0.0028, false);
    s.loft(over, accent.map(c => c * 0.9), CLOTH, 2, 2, 0, false); s.loft([...under].reverse(), dark, CLOTH, 2, 2, 0, false);
    cord(over[rows].map((p, q) => p.map((v, j) => (v + under[rows][q][j]) / 2)), 0.0019, 0.0019, accent.map(c => c * 0.8), CLOTH, false);
  } else if (look.gear === 'helmet') {               // open in front, down over the ears and the nape
    const low = az => { const a = off(az); return C[1] + (0.052 - 0.142 * ease(0.62, 1.12, a) + 0.022 * ease(1.9, 2.7, a)) * up; }, e = 0.032;
    dome(low, e, accent, GLOSS, hi ? 20 : 12);
    dome(low, e - 0.012, [0.09, 0.09, 0.1], CLOTH, hi ? 14 : 9);     // its lining
    cord(ring(az => on(az, low(az), e - 0.005)), 0.0042, 0.0072, [0.07, 0.07, 0.075], CLOTH);
    for (const at of [-0.24, 0.24]) {                 // two lines painted over the top
      const line = Array.from({ length: 19 }, (_, k) => { const a = (k / 18 - 0.5) * 2.1, x = Math.sin(at) * (R[0] + e); return [C[0] + x, C[1] + (R[1] + e + 0.0006) * Math.cos(at) * Math.cos(a), C[2] + (R[2] + e + 0.0006) * Math.cos(at) * Math.sin(a)]; });
      cord(line, 0.0045, 0.0007, [0.94, 0.93, 0.9], GLOSS, false);
    }
    const cols = hi ? 20 : 12, brim = thick => Array.from({ length: 5 }, (_, k) => Array.from({ length: cols + 1 }, (_, q) => {
      const u = q / cols * 2 - 1, az = u * 0.8, p = on(az, C[1] + 0.062 * up, e + 0.001), len = 0.05 * Math.sqrt(Math.max(0, 1 - u ** 4)) * k / 4;
      return [p[0] + Math.sin(az) * len * 0.3, p[1] - 0.1 * len - thick, p[2] + len];
    }));
    s.loft(brim(0), [0.08, 0.08, 0.09], GLOSS, 2, 2, 0, false); s.loft(brim(0.003).reverse(), [0.05, 0.05, 0.055], GLOSS, 2, 2, 0, false);
    const chin = meta.chin ?? C[1] - 0.13, jaw = Array.from({ length: 15 }, (_, k) => { const u = k / 14 * 2 - 1, y = chin - 0.006 + (C[1] - 0.075 * up - chin + 0.006) * Math.abs(u) ** 2.4; return [Math.sin(u * 1.45) * (R[0] + 0.004), y, C[2] + 0.022 + 0.018 * (1 - u * u)]; });
    cord(jaw, 0.0075, 0.0011, [0.08, 0.08, 0.085], CLOTH, false);
  } else if (look.gear === 'hat') {                  // woven, wide and pointed, on a band
    const wide = 0.205, y0 = C[1] + 0.052 * up, top = C[1] + R[1] + 0.052, straw = [0.79, 0.67, 0.44];
    const cone = (lift, from) => Array.from({ length: hi ? 16 : 10 }, (_, k, n = hi ? 15 : 9) => ring(az => { const t = k / n, r = 0.003 + wide * t, rib = 0.0011 * Math.cos(az * 24) * t + 0.0009 * Math.cos(t * 60); return [C[0] + Math.sin(az) * r, top - (top - y0) * t ** 0.86 - lift + rib, C[2] - 0.004 + Math.cos(az) * r]; }));
    s.loft(cone(0), straw, CLOTH, 2); s.loft(cone(0.004).reverse(), straw.map(c => c * 0.62), CLOTH, 2);
    cord(ring(az => [C[0] + Math.sin(az) * (wide + 0.002), y0 - 0.002, C[2] - 0.004 + Math.cos(az) * (wide + 0.002)]), 0.0034, 0.0034, straw.map(c => c * 0.72), CLOTH);
    cord(ring(az => on(az, C[1] + 0.044 * up, 0.008)), 0.011, 0.002, straw.map(c => c * 0.5), CLOTH);
  } else if (look.gear === 'bandana') {
    const mid = az => C[1] + (0.045 - 0.026 * ease(1.1, 2.9, off(az))) * up;
    s.loft([0.021, 0.02, 0.008, -0.004, -0.016, -0.02].map((d, k) => ring(az => on(az, mid(az) + d, (k === 0 || k === 5 ? 0.004 : 0.0095) + 0.0012 * Math.sin(d * 420 + Math.sin(az * 3))))), accent, CLOTH, 2);
    const knot = on(Math.PI, mid(Math.PI), 0.014); s.ball(knot, 0.012, 0.01, 0.009, 2, accent, CLOTH, 10, 6);
    for (const d of [-1, 1]) cord([knot, [knot[0] + d * 0.014, knot[1] - 0.022, knot[2] - 0.012], [knot[0] + d * 0.02, knot[1] - 0.062, knot[2] - 0.01]], 0.0016, 0.011, accent.map(c => c * 0.92), CLOTH, false);
  } else if (look.gear === 'udeng') {                // a folded cloth tied round the head, higher on one side, its knot standing in front
    const base = az => C[1] + (0.031 - 0.01 * ease(1.2, 2.8, off(az))) * up, tall = az => (0.044 + 0.014 * bell(off(az - 0.75), 0, 0.7) + 0.02 * bell(off(az), 0, 0.42)) * up;
    dome(az => base(az) + tall(az) * 0.6, 0.012, accent.map(c => c * 0.86), BATIK);
    for (let k = 0; k < 3; k++) {                     // three folds, each over the last
      const from = 0.3 * k, to = from + 0.42, e = 0.0185 - 0.0028 * k, slant = az => 0.006 * Math.sin(az + k * 1.4);
      s.loft([[from, -0.006], [from, 0], [(from + to) / 2, 0.0022], [to, 0], [to + 0.02, -0.007]].map(([t, d]) => ring(az => on(az, base(az) + tall(az) * t + slant(az) * (k ? 1 : 0.2), e + d))), accent.map(c => c * (1 - 0.05 * k)), BATIK, 2);
    }
    const f = on(0, base(0) + tall(0) * 0.62, 0.02);
    s.ball(f, 0.015, 0.011, 0.008, 2, accent, BATIK, 12, 7);
    for (const d of [-1, 1]) cord([f, [f[0] + d * 0.009, f[1] + 0.02, f[2] + 0.004], [f[0] + d * 0.017, f[1] + 0.038, f[2] - 0.002], [f[0] + d * 0.02, f[1] + 0.05, f[2] - 0.012]].map((p, k) => p), 0.0022, 0.0085, accent.map(c => c * 0.94), BATIK, false);
  }
}
