// What the one played wears on their head, shaped to that very head (the skull of human.js) rather than set on a ball:
// a temple udeng, a cap, a scooter helmet, a rice-field hat, a fisherman's band, a straw hat with a wide brim. And what is
// worn on the face, at the neck and round the wrist: spectacles, dark glasses, a chain, a watch. Plain, without a mark or a name.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const bell = (v, at, wide) => Math.exp(-(((v - at) / wide) ** 2));
const off = az => Math.abs(((az % TAU) + TAU + Math.PI) % TAU - Math.PI);                     // 0 ahead, pi behind

/// Adds it to the shape `s`. `mats`: { CLOTH, BATIK, GLOSS } of characters.js; `accent`: its colour.
export function headwear(s, look, meta, hi, accent, { CLOTH, BATIK, GLOSS }, body = s.v) {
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
    const cols = hi ? 22 : 14, rows = 6, wide = 0.86;                 // the peak, curved like one that has been worn
    const peak = (thick, lip) => Array.from({ length: rows + 1 }, (_, k) => Array.from({ length: cols + 1 }, (_, q) => {
      const u = q / cols * 2 - 1, az = u * wide, p = on(az, low(az) + 0.002, 0.012), f = k / rows * (lip ? 1 : 0.985), len = 0.078 * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.6)) * f;
      return [p[0] + Math.sin(az) * len * 0.04, p[1] - 0.02 * f - 1.05 * Math.abs(p[0]) ** 1.6 * f - thick, p[2] + len];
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
  } else if (look.gear === 'udeng') {                // a square of cloth folded into a band and tied in front: two wings that rise from the knot, the right one higher, over a thin crown
    const cloth = look.udeng ? hex(look.udeng) : accent, shade = f => cloth.map(c => c * f), W = Math.PI, fold = az => ((az + W) % TAU + TAU) % TAU - W;      // -pi to pi: below 0 their right
    const base = az => C[1] + (0.027 - 0.016 * ease(0.9, 2.7, off(az)) + 0.007 * bell(off(az), 0, 0.3)) * up;                                              // low on the nape, lifted a little under the knot
    const wing = (az, right) => { const a = fold(az) * (right ? -1 : 1); return (right ? 0.082 : 0.054) * ease(-0.16, 0.66, a) * (1 - 0.62 * ease(0.85, 2.6, a)) * (a > -0.16 ? 1 : 0); };   // its height, from the knot to behind the ear
    dome(az => base(az) + 0.03 * up, 0.0105, shade(0.8), BATIK);
    // the band under both, turned over at its foot
    s.loft([[-0.004, 0.004], [-0.0045, 0.0125], [0, 0.0155], [0.012, 0.0165], [0.026, 0.0155], [0.031, 0.0085]].map(([d, e]) => ring(az => on(az, base(az) + d * up, e))), shade(0.95), BATIK, 2);
    // each wing: a leaf of cloth folded double, standing off the head at its top, lying over the band at its foot
    const cols = hi ? 34 : 20;
    for (const right of [false, true]) {
      const from = -0.34, to = 2.86, sheet = (t, e) => Array.from({ length: cols + 1 }, (_, q) => {
        const a = from + (to - from) * q / cols, az = right ? -a : a, tall = (0.012 + 0.030 * ease(-0.34, 0.05, a) * (1 - ease(2.3, 2.86, a))) * up + wing(az, right) * up * 0.62;
        const y = base(az) + 0.004 * up + tall * t + 0.0016 * Math.sin(a * 5 + (right ? 1 : 0)) * t, lean = 0.005 * t * t + 0.0025 * Math.sin(t * Math.PI);
        const foot = base(az) + 0.02 * up, p = on(az, Math.min(y, foot), e + lean + (right ? 0.0028 : 0)), in_ = 1 - 2.6 * Math.max(0, y - foot) - 14 * Math.max(0, y - foot) ** 2;      // it stands up by itself, leaning in, clear of the crown
        return [C[0] + (p[0] - C[0]) * in_, y, C[2] + (p[2] - C[2]) * in_];
      });
      const rows = [[0, 0.013], [0.03, 0.0185], [0.35, 0.0195], [0.7, 0.0185], [0.97, 0.018], [1, 0.0155], [0.7, 0.0125]].map(([t, e]) => sheet(t, e));
      s.loft(right ? rows.map(r => r.reverse()) : rows, shade(right ? 1 : 0.92), BATIK, 2, 2, 0, false);
    }
    // the knot, and its two short ends standing up like leaves
    const f = on(0, base(0) + 0.024 * up, 0.0235);
    s.ball(f, 0.0125, 0.0105, 0.0072, 2, shade(1), BATIK, 12, 7);
    for (const d of [-1, 1]) {
      const long = d < 0 ? 0.047 : 0.04, leaf = [[0, 0.0052], [0.2, 0.0085], [0.45, 0.0105], [0.7, 0.0082], [0.9, 0.0038], [1, 0.0006]].map(([t, w]) => {
        const x = f[0] + d * (0.004 + 0.017 * t), y = f[1] + 0.004 + long * t, z = f[2] - 0.0005 + 0.003 * Math.sin(t * 2.6) - 0.004 * t; return [x, y, z, w];
      });
      s.loft(leaf.map(([x, y, z, w]) => Array.from({ length: 8 }, (_, k) => { const c = Math.cos(k / 8 * TAU), i = Math.sin(k / 8 * TAU); return [x + c * w, y - c * w * d * 0.35, z + i * 0.0016 - 0.0018 * (1 - Math.abs(c))]; })), shade(d < 0 ? 1 : 0.94), BATIK, 2);
    }
  } else if (look.gear === 'panama') {               // straw, a crown pinched in front and creased along the top, a brim that dips before the eyes
    const straw = hex(look.hat || '#ece2cb'), y0 = C[1] + 0.044 * up, top = C[1] + R[1] + 0.017, foot = az => on(az, y0, 0.0115), weave = (az, k) => 0.0006 * Math.cos(az * 60 + k * Math.PI);
    const rim = az => { const p = foot(az), pinch = 0.013 * bell(off(az), 0.62, 0.3); return [C[0] + (p[0] - C[0]) * (0.86 - pinch * 5), 0, C[2] + (p[2] - C[2]) * (0.88 - pinch * 3)]; };
    const lie = (x, z) => 0.021 * Math.exp(-((x / 0.022) ** 2)) * ease(-R[2] * 1.05, -R[2] * 0.4, z - C[2]);
    const rows = [0.02, 0.3, 0.55, 0.78, 0.93, 1].map((f, k) => ring(az => { const p = rim(az), x = C[0] + (p[0] - C[0]) * f, z = C[2] + (p[2] - C[2]) * f; return [x, top - lie(x, z) * (1 - 0.45 * f ** 4) - 0.0075 * f ** 5 + weave(az, k), z]; }));
    for (const t of [0.12, 0.35, 0.6, 0.82, 1]) rows.push(ring(az => { const a = rim(az), b = foot(az), hold = 0.0035 * bell(t, 0.3, 0.25) * bell(off(az), 0.62, 0.4); return [a[0] + (b[0] - a[0]) * t ** 0.9 - Math.sin(az) * hold, top - 0.0165 - (top - 0.0165 - y0) * t, a[2] + (b[2] - a[2]) * t ** 0.9 - Math.cos(az) * hold]; }));
    s.loft(rows, straw, CLOTH, 2);
    const wide = look.brim || 0.082, brim = (f, thick) => ring(az => { const p = foot(az), c = Math.cos(az), i = Math.sin(az); return [p[0] + i * wide * f, y0 + (0.02 * i * i - 0.017 * Math.max(0, c) ** 2 - 0.004) * f * f - thick, p[2] + c * wide * f * 1.04]; });
    s.loft([0, 0.25, 0.5, 0.75, 1].map(f => brim(f, 0)), straw, CLOTH, 2); s.loft([1, 0.75, 0.5, 0.25, 0].map(f => brim(f, 0.0024)), straw.map(c => c * 0.72), CLOTH, 2);
    cord(brim(1, 0.0012), 0.0019, 0.0019, straw.map(c => c * 0.9), CLOTH);
    s.loft([0.0005, 0.004, 0.022, 0.0255].map((d, k) => ring(az => { const p = foot(az), t = d / (top - 0.0165 - y0), a = rim(az), e = k === 0 || k === 3 ? 0.0004 : 0.0022; return [p[0] + (a[0] - p[0]) * t + Math.sin(az) * e, y0 + d, p[2] + (a[2] - p[2]) * t + Math.cos(az) * e]; })).reverse(), accent, CLOTH, 2);
  }

  // where the skin or the cloth is, read from the body itself: the furthest forward at (x, y), the furthest out at (y, z)
  const surface = (axis, keep) => { let far = -1; for (let i = 0; i < body.length; i += 13) if (keep(body[i], body[i + 1], body[i + 2], body[i + 9]) && body[i + axis] > far) far = body[i + axis]; return far; };
  if (look.glasses) {
    const [x0, ey, ez] = meta.eyes[0], big = look.glasses === 'round', dark = look.glasses === 'dark', fine = !big && !dark, ex = x0 + (big ? 0.0045 : fine ? 0.0012 : 0.002), rx = big ? 0.0322 : fine ? 0.0242 : 0.0272, ry = big ? 0.0305 : fine ? 0.0188 : 0.0215, frame = hex(look.frame || (dark ? '#15130f' : '#1d1a18')), fat = big ? 0.0034 : fine ? 0.00125 : 0.0021;
    const ahead = Math.max(ez + meta.eyeR + 0.0125, surface(2, (x, y) => Math.abs(Math.abs(x) - ex) < 0.02 && y > ey - ry - 0.004 && y < ey + ry) + 0.0035), z = x => ahead - 2.4 * Math.max(0, Math.abs(x) - 0.012) ** 2, cy = ey - (big ? 0.0035 : 0.002);
    const ear = meta.ear || [0.09, ey, C[2]];
    for (const side of [1, -1]) {
      const at = (a, f) => { const x = side * ex + Math.cos(a) * rx * f, y = cy + Math.sin(a) * ry * f * (dark && Math.sin(a) > 0 ? 0.86 : 1); return [x, y, z(x)]; }, n = hi ? 26 : 16, loop = Array.from({ length: n }, (_, q) => at(q / n * TAU, 1));
      cord2(s, loop, fat, frame, GLOSS, true);
      if (dark) s.loft([1, 0.7, 0.35, 0.02].map((f, k) => loop.map((_, q) => { const p = at(q / n * TAU, f); p[2] += 0.0016 * (1 - f * f) - 0.0004; return p; })), [0.035, 0.032, 0.03], GLOSS, 2);
      // the arm: from the hinge along the temple, over the ear, and down behind it
      const hinge = [side * (ex + rx * 0.98), cy + ry * 0.35, z(ex + rx) - 0.001], out = zz => surface(0, (x, y, w, mat) => mat < 14 && Math.abs(y - ear[1] - 0.022) < 0.012 && Math.abs(w - zz) < 0.012) + 0.0022, arm = [hinge];
      for (const t of [0.12, 0.35, 0.6, 0.85, 1]) { const zz = hinge[2] + (ear[2] + 0.004 - hinge[2]) * t; arm.push([side * Math.max(Math.abs(hinge[0]) + 0.002, Math.min(out(zz), ear[0])), hinge[1] + (ear[1] + 0.024 - hinge[1]) * t, zz]); }
      const last = arm[arm.length - 1]; arm.push([last[0], last[1] - 0.012, last[2] - 0.014], [last[0] - side * 0.002, last[1] - 0.03, last[2] - 0.018]);
      cord2(s, arm, fat * 0.85, frame, GLOSS, false);
    }
    const inner = ex - rx; cord2(s, [-1, -0.4, 0, 0.4, 1].map(u => [u * inner, cy + ry * 0.3 + 0.0045 * (1 - u * u), z(0) + 0.001 * (1 - u * u)]), fat, frame, GLOSS, false);
  }
  if (look.earrings) {                               // a hoop at each ear, hanging from the lobe
    const gold = hex(look.earrings), [far, y, z] = meta.ear || [0.09, C[1] - 0.02, C[2]], r = look.hoop || 0.017, n = hi ? 22 : 14;
    for (const side of [1, -1]) cord2(s, Array.from({ length: n }, (_, q) => { const a = q / n * TAU; return [side * (far - 0.004 + 0.002 * Math.cos(a)), y - 0.027 - r + Math.cos(a) * r, z + 0.006 + Math.sin(a) * r]; }), 0.0017, gold, GLOSS, true);
  }
  if (look.watch) {                                  // round the right wrist, just below the cuff: a leather strap, a steel case, a dark dial
    const strap = hex(look.watch), steel = [0.78, 0.75, 0.72], y = 0.868, n = hi ? 20 : 12, bone = 6, pts = [];
    for (let i = 0; i < body.length; i += 13) if (body[i] < -0.12 && Math.abs(body[i + 1] - y) < 0.012 && (body[i + 10] === bone || body[i + 11] === bone) && body[i + 9] === 1) pts.push([body[i], body[i + 2]]);
    if (pts.length > 5) {
      const lo = [0, 1].map(j => Math.min(...pts.map(p => p[j]))), up_ = [0, 1].map(j => Math.max(...pts.map(p => p[j]))), mid = lo.map((v, j) => (v + up_[j]) / 2), r = lo.map((v, j) => (up_[j] - v) / 2 + 0.0012);
      const round = (h, e) => Array.from({ length: n }, (_, k) => { const a = k / n * TAU; return [mid[0] + Math.cos(a) * (r[0] + e), y + h, mid[1] + Math.sin(a) * (r[1] + e)]; });
      s.loft([[-0.0088, -0.001], [-0.0088, 0.0016], [-0.0078, 0.0024], [0.0078, 0.0024], [0.0088, 0.0016], [0.0088, -0.001]].map(([h, e]) => round(h, e)), strap, CLOTH, bone);
      const x = mid[0] - r[0], disc = (rad, out_, m = n) => Array.from({ length: m }, (_, k) => { const a = -k / m * TAU; return [x - out_, y + Math.sin(a) * rad, mid[1] + Math.cos(a) * rad]; });
      s.loft([disc(0.0175, -0.002), disc(0.0188, 0.0012), disc(0.0188, 0.0062), disc(0.0172, 0.0078), disc(0.0162, 0.0072)], steel, GLOSS, bone);
      s.loft([disc(0.0162, 0.0072), disc(0.008, 0.0074), disc(0.0004, 0.0074)], [0.2, 0.09, 0.075], GLOSS, bone);
      if (hi) for (const [a, from, to, w] of [...Array.from({ length: 12 }, (_, k) => [k / 12 * TAU, 0.0118, 0.0146, 0.0005]), [0.9, -0.002, 0.0085, 0.0007], [2.6, -0.003, 0.0125, 0.0005]]) {      // the hours, and the two hands
        const c = Math.cos(a), i = Math.sin(a), at = (d, e) => [x - 0.0079, y + i * d + c * e, mid[1] + c * d - i * e]; s.loft([[at(from, -w), at(from, w)], [at(to, -w), at(to, w)]], [0.9, 0.86, 0.8], GLOSS, bone, bone, 0, false);
      }
    }
  }
  if (look.chain) {                                  // round the neck, down to the breastbone, lying on whatever is there
    const gold = hex(look.chain), n = hi ? 26 : 16, drop = look.bodice || 0.112;
    cord2(s, Array.from({ length: n + 1 }, (_, k) => { const a = (k / n - 0.5) * Math.PI, x = 0.071 * Math.sin(a), y = 1.482 - drop * Math.max(0, Math.cos(a)) ** 1.25; return [x, y, surface(2, (px, py, pz, mat) => mat < 14 && Math.abs(px - x) < 0.012 && Math.abs(py - y) < 0.013) + 0.0032]; }), 0.0024, gold, GLOSS, false, 1);
  }
}

const hex = v => [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16) / 255);
/// A round cord `r` thick along the points of `line`, whichever way it turns.
function cord2(s, line, r, colour, mat, closed, bone = 2) {
  const n = line.length, sides = 6;
  const rings = line.map((p, q) => {
    const b = line[closed ? (q + 1) % n : Math.min(n - 1, q + 1)], a = line[closed ? (q + n - 1) % n : Math.max(0, q - 1)], t = b.map((v, j) => v - a[j]), l = Math.hypot(...t) || 1, d = t.map(v => v / l);
    const w = Math.abs(d[2]) > 0.8 ? [0, 1, 0] : [0, 0, 1], u = [d[1] * w[2] - d[2] * w[1], d[2] * w[0] - d[0] * w[2], d[0] * w[1] - d[1] * w[0]], m = Math.hypot(...u) || 1, e = u.map(v => v / m), f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]];
    return Array.from({ length: sides }, (_, k) => { const c = Math.cos(k / sides * TAU) * r, i = Math.sin(k / sides * TAU) * r; return p.map((v, j) => v + e[j] * c + f[j] * i); });
  });
  if (closed) rings.push(rings[0]);
  s.loft(rings, colour, mat, bone);
}
