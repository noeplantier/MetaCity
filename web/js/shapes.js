// Flat-shaded solids for the things that move, as seven floats a vertex: position, normal and a part
// number that the shaders turn into a material. Local frame: +x forward, +y up, +z to the right.

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export function triangle(out, a, b, c, part) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  for (const p of [a, b, c]) out.push(p[0], p[1], p[2], n[0], n[1], n[2], part);
}

export function quad(out, a, b, c, d, part) {
  triangle(out, a, b, c, part);
  triangle(out, a, c, d, part);
}

/// A block from a bottom rectangle to a top one (x0, x1, z0, z1 each), open underneath.
export function block(out, y0, low, y1, high, side, top = side, ends = side) {
  const at = (r, x, y, z) => [r[x], y, r[z]];
  quad(out, at(low, 0, y0, 3), at(low, 1, y0, 3), at(high, 1, y1, 3), at(high, 0, y1, 3), side);   // right
  quad(out, at(low, 1, y0, 2), at(low, 0, y0, 2), at(high, 0, y1, 2), at(high, 1, y1, 2), side);   // left
  quad(out, at(low, 1, y0, 3), at(low, 1, y0, 2), at(high, 1, y1, 2), at(high, 1, y1, 3), ends);   // front
  quad(out, at(low, 0, y0, 2), at(low, 0, y0, 3), at(high, 0, y1, 3), at(high, 0, y1, 2), ends);   // back
  quad(out, at(high, 0, y1, 3), at(high, 1, y1, 3), at(high, 1, y1, 2), at(high, 0, y1, 2), top);
}

export const brick = (out, x0, x1, y0, y1, z0, z1, part, top) =>
  block(out, y0, [x0, x1, z0, z1], y1, [x0, x1, z0, z1], part, top ?? part);

/// A body lofted through cross-sections along x, each [x, bottom, top, half width below, half width
/// above]: bonnets that slope, noses that round off, boat hulls.
export function loft(out, sections, part, top = part) {
  const ring = ([x, y0, y1, w0, w1]) => [[x, y0, -w0], [x, y0, w0], [x, y1, w1], [x, y1, -w1]];
  for (let i = 0; i + 1 < sections.length; i++) {
    const a = ring(sections[i]), b = ring(sections[i + 1]);
    const centre = [0, 1, 2].map(k => [...a, ...b].reduce((sum, p) => sum + p[k], 0) / 8);
    for (let side = 0; side < 4; side++) {
      const next = (side + 1) % 4;
      outward(out, [a[side], a[next], b[next], b[side]], centre, side === 2 ? top : part);
    }
    if (i === 0) outward(out, a, centre, part);
    if (i + 2 === sections.length) outward(out, b, centre, part);
  }
}

/// A closed face, wound so that its normal points away from `centre`.
export function outward(out, corners, centre, part) {
  const [a, b, c] = corners;
  const flip = dot(cross(sub(b, a), sub(c, a)), sub(a, centre)) < 0;
  const ring = flip ? [...corners].reverse() : corners;
  for (let i = 1; i + 1 < ring.length; i++) triangle(out, ring[0], ring[i], ring[i + 1], part);
}

/// A square bar from one point to another.
export function beam(out, from, to, width, part) {
  const d = unit(sub(to, from));
  const s = unit(cross(d, Math.abs(d[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0]));
  const u = cross(s, d), h = width / 2;
  const corner = (p, i, j) => [0, 1, 2].map(k => p[k] + s[k] * i * h + u[k] * j * h);
  const [a, b, c, e] = [corner(from, -1, -1), corner(from, 1, -1), corner(from, 1, 1), corner(from, -1, 1)];
  const [f, g, i, j] = [corner(to, -1, -1), corner(to, 1, -1), corner(to, 1, 1), corner(to, -1, 1)];
  const centre = [0, 1, 2].map(k => (from[k] + to[k]) / 2);
  for (const face of [[a, b, c, e], [f, g, i, j], [a, b, g, f], [b, c, i, g], [c, e, j, i], [e, a, f, j]]) {
    outward(out, face, centre, part);
  }
}

/// An upright prism, narrowing from `r0` to `r1`, closed at both ends.
export function drum(out, x, y0, y1, z, r0, r1, part, sides = 10) {
  const centre = [x, (y0 + y1) / 2, z];
  const at = (k, r, y) => [x + Math.cos(k / sides * Math.PI * 2) * r, y, z + Math.sin(k / sides * Math.PI * 2) * r];
  for (let k = 0; k < sides; k++) {
    outward(out, [at(k, r0, y0), at(k + 1, r0, y0), at(k + 1, r1, y1), at(k, r1, y1)], centre, part);
    outward(out, [at(k, r1, y1), at(k + 1, r1, y1), [x, y1, z]], centre, part);
    outward(out, [at(k, r0, y0), at(k + 1, r0, y0), [x, y0, z]], centre, part);
  }
}

/// A short open tube with a thick wall: a fan's duct.
export function duct(out, x, y0, y1, z, inner, outer, part, lip = part, sides = 20) {
  const at = (k, r, y) => [x + Math.cos(k / sides * Math.PI * 2) * r, y, z + Math.sin(k / sides * Math.PI * 2) * r];
  for (let k = 0; k < sides; k++) {
    quad(out, at(k, outer, y0), at(k + 1, outer, y0), at(k + 1, outer, y1), at(k, outer, y1), part);
    quad(out, at(k + 1, inner, y0), at(k, inner, y0), at(k, inner, y1), at(k + 1, inner, y1), 2);
    quad(out, at(k, outer, y1), at(k + 1, outer, y1), at(k + 1, inner, y1), at(k, inner, y1), lip);
    quad(out, at(k, inner, y0), at(k + 1, inner, y0), at(k + 1, outer, y0), at(k, outer, y0), part);
  }
}

/// A ten-sided tyre on an axle along z, with a hub cap on each face named in `faces` (-1, 1).
export function wheel(out, x, z, r, width, faces) {
  const rim = (k, size, side) => {
    const a = k / 10 * Math.PI * 2;
    return [x + Math.cos(a) * size, r + Math.sin(a) * size, z + side * width / 2];
  };
  for (let k = 0; k < 10; k++) {
    triangle(out, rim(k, r, -1), rim(k + 1, r, -1), rim(k + 1, r, 1), 2);           // tread
    triangle(out, rim(k, r, -1), rim(k + 1, r, 1), rim(k, r, 1), 2);
    for (const side of faces) {
      const turn = (inner, outer, part) => {                                       // a ring of the face
        const [a, b] = side > 0 ? [k, k + 1] : [k + 1, k];
        triangle(out, rim(a, outer, side), rim(b, outer, side), rim(b, inner, side), part);
        if (inner > 0) triangle(out, rim(a, outer, side), rim(b, inner, side), rim(a, inner, side), part);
      };
      turn(r * 0.6, r, 2);
      turn(0, r * 0.6, 7);
    }
  }
}

export function wheels(out, xs, half, size) {
  for (const x of xs) {
    if (half < 0.01) wheel(out, x, 0, size / 2, 0.14, [-1, 1]);                    // a two-wheeler
    else for (const side of [-1, 1]) wheel(out, x, side * half, size / 2, 0.26, [side]);
  }
}

export function lights(out, front, back, y, half) {
  for (const z of [-half, half]) {
    brick(out, front - 0.02, front + 0.03, y, y + 0.16, z - 0.14, z + 0.14, 3);
    brick(out, back - 0.03, back + 0.02, y, y + 0.16, z - 0.14, z + 0.14, 6);
  }
}

// Shared instanced street & roof kit shapes with 3 distance LODs: near (<80m), mid (80-250m), far (>250m).
// Part codes >= 30 are shaded by TREE_FS: 30 dark iron, 31 galvanized steel, 32 luminaire/warm glow,
// 33 weathered brick/terracotta, 34 timber/wood, 35 solar PV blue, 36 sign/bright accent, 37 concrete/stone,
// 41 painted cast iron (green), 42 green plastic. A name ending in _city replaces that shape there.
const KIT_BUILDERS = {
  lamp: {
    near(o) {
      drum(o, 0, 0, 0.45, 0, 0.16, 0.12, 30, 6);
      drum(o, 0, 0.45, 6.2, 0, 0.08, 0.055, 30, 6);
      beam(o, [0, 6.1, 0], [1.25, 6.35, 0], 0.08, 30);
      brick(o, 0.9, 1.55, 6.24, 6.38, -0.18, 0.18, 31, 30);
      brick(o, 0.96, 1.5, 6.18, 6.24, -0.13, 0.13, 32);
    },
    mid(o) {
      brick(o, -0.07, 0.07, 0, 6.3, -0.07, 0.07, 30);
      brick(o, 0.0, 1.35, 6.18, 6.38, -0.15, 0.15, 32, 30);
    },
    far(o) {
      quad(o, [-0.15, 0, 0], [0.15, 0, 0], [0.15, 6.4, 0], [-0.15, 6.4, 0], 30);
      quad(o, [0, 6.1, -0.2], [1.2, 6.1, -0.2], [1.2, 6.4, 0.2], [0, 6.4, 0.2], 32);
    },
  },
  sign: {
    near(o) {
      drum(o, 0, 0, 2.75, 0, 0.045, 0.04, 31, 5);
      brick(o, -0.06, 0.06, 2.25, 2.75, -0.34, 0.34, 36, 31);
      brick(o, -0.07, 0.07, 2.34, 2.66, -0.27, 0.27, 31);
    },
    mid(o) {
      brick(o, -0.04, 0.04, 0, 2.75, -0.04, 0.04, 31);
      brick(o, -0.05, 0.05, 2.25, 2.75, -0.32, 0.32, 36);
    },
  },
  bench: {
    near(o) {
      for (const z of [-0.72, 0.72]) brick(o, -0.26, 0.26, 0, 0.45, z - 0.04, z + 0.04, 30);
      for (const x of [-0.18, 0, 0.18]) brick(o, x - 0.06, x + 0.06, 0.45, 0.5, -0.88, 0.88, 34);
      for (const y of [0.64, 0.82]) brick(o, -0.26, -0.21, y, y + 0.11, -0.88, 0.88, 34);
    },
    mid(o) {
      brick(o, -0.26, 0.26, 0, 0.48, -0.88, 0.88, 34);
    },
  },
  bin: {
    near(o) {
      drum(o, 0, 0, 0.12, 0, 0.26, 0.25, 30, 8);
      drum(o, 0, 0.12, 0.92, 0, 0.24, 0.24, 31, 8);
      drum(o, 0, 0.92, 1.06, 0, 0.26, 0.18, 30, 8);
    },
    mid(o) {
      brick(o, -0.23, 0.23, 0, 1.02, -0.23, 0.23, 30);
    },
  },
  bollard: {
    near(o) {
      drum(o, 0, 0, 0.72, 0, 0.10, 0.085, 30, 6);
      drum(o, 0, 0.58, 0.66, 0, 0.095, 0.095, 32, 6);
      drum(o, 0, 0.72, 0.82, 0, 0.085, 0.02, 30, 6);
    },
    mid(o) {
      brick(o, -0.09, 0.09, 0, 0.8, -0.09, 0.09, 30);
    },
  },
  lamp_paris: {                                      // the green cast-iron post and its lantern
    near(o) {
      drum(o, 0, 0, 0.5, 0, 0.19, 0.11, 41, 8);
      drum(o, 0, 0.5, 3.9, 0, 0.075, 0.05, 41, 6);
      drum(o, 0, 3.82, 3.92, 0, 0.11, 0.17, 41, 6);
      drum(o, 0, 3.92, 4.5, 0, 0.17, 0.28, 32, 6);
      drum(o, 0, 4.5, 4.74, 0, 0.34, 0.07, 41, 6);
      drum(o, 0, 4.74, 4.95, 0, 0.05, 0.01, 41, 5);
    },
    mid(o) {
      brick(o, -0.07, 0.07, 0, 3.9, -0.07, 0.07, 41);
      brick(o, -0.22, 0.22, 3.9, 4.5, -0.22, 0.22, 32, 41);
    },
    far(o) {
      quad(o, [-0.1, 0, 0], [0.1, 0, 0], [0.1, 3.9, 0], [-0.1, 3.9, 0], 41);
      quad(o, [-0.25, 3.9, 0], [0.25, 3.9, 0], [0.25, 4.6, 0], [-0.25, 4.6, 0], 32);
    },
  },
  lamp_london: {                                     // black post, ladder bar, square lantern
    near(o) {
      drum(o, 0, 0, 0.62, 0, 0.17, 0.11, 30, 8);
      drum(o, 0, 0.62, 3.6, 0, 0.075, 0.052, 30, 6);
      brick(o, -0.035, 0.035, 3.36, 3.43, -0.38, 0.38, 30);
      drum(o, 0, 3.6, 4.18, 0, 0.19, 0.3, 32, 4);
      drum(o, 0, 4.18, 4.44, 0, 0.36, 0.09, 30, 4);
      drum(o, 0, 4.44, 4.62, 0, 0.06, 0.01, 30, 5);
    },
    mid(o) {
      brick(o, -0.07, 0.07, 0, 3.6, -0.07, 0.07, 30);
      brick(o, -0.21, 0.21, 3.6, 4.3, -0.21, 0.21, 32, 30);
    },
    far(o) {
      quad(o, [-0.1, 0, 0], [0.1, 0, 0], [0.1, 3.6, 0], [-0.1, 3.6, 0], 30);
      quad(o, [-0.24, 3.6, 0], [0.24, 3.6, 0], [0.24, 4.4, 0], [-0.24, 4.4, 0], 32);
    },
  },
  lamp_tokyo: {                                      // slim grey pole, flat head
    near(o) {
      drum(o, 0, 0, 0.3, 0, 0.11, 0.09, 31, 6);
      drum(o, 0, 0.3, 5.6, 0, 0.065, 0.048, 31, 6);
      beam(o, [0, 5.55, 0], [0.75, 5.62, 0], 0.06, 31);
      brick(o, 0.6, 1.12, 5.58, 5.68, -0.15, 0.15, 31);
      brick(o, 0.66, 1.08, 5.54, 5.58, -0.11, 0.11, 32);
    },
    mid(o) {
      brick(o, -0.06, 0.06, 0, 5.6, -0.06, 0.06, 31);
      brick(o, 0.0, 1.1, 5.54, 5.68, -0.12, 0.12, 32, 31);
    },
    far(o) {
      quad(o, [-0.11, 0, 0], [0.11, 0, 0], [0.11, 5.6, 0], [-0.11, 5.6, 0], 31);
      quad(o, [0, 5.5, -0.15], [1.0, 5.5, -0.15], [1.0, 5.7, 0.15], [0, 5.7, 0.15], 32);
    },
  },
  bollard_paris: {                                   // the slim potelet with its knob
    near(o) {
      drum(o, 0, 0, 0.92, 0, 0.042, 0.038, 30, 6);
      drum(o, 0, 0.92, 0.99, 0, 0.04, 0.078, 30, 6);
      drum(o, 0, 0.99, 1.07, 0, 0.078, 0.02, 30, 6);
    },
    mid(o) {
      brick(o, -0.045, 0.045, 0, 1.03, -0.045, 0.045, 30);
    },
  },
  bollard_london: {                                  // City bollard: black, a white band and a red head
    near(o) {
      drum(o, 0, 0, 0.66, 0, 0.12, 0.095, 30, 8);
      drum(o, 0, 0.66, 0.74, 0, 0.11, 0.11, 37, 8);
      drum(o, 0, 0.74, 0.88, 0, 0.095, 0.095, 36, 8);
      drum(o, 0, 0.88, 0.96, 0, 0.095, 0.02, 30, 8);
    },
    mid(o) {
      brick(o, -0.1, 0.1, 0, 0.72, -0.1, 0.1, 30);
      brick(o, -0.09, 0.09, 0.72, 0.92, -0.09, 0.09, 36, 30);
    },
  },
  bollard_tokyo: {                                   // stainless post with a pale reflective band
    near(o) {
      drum(o, 0, 0, 0.78, 0, 0.057, 0.057, 31, 8);
      drum(o, 0, 0.62, 0.7, 0, 0.063, 0.063, 37, 8);
      drum(o, 0, 0.78, 0.83, 0, 0.057, 0.015, 31, 8);
    },
    mid(o) {
      brick(o, -0.055, 0.055, 0, 0.8, -0.055, 0.055, 31);
    },
  },
  bin_paris: {                                       // a green bag hung in a hoop
    near(o) {
      beam(o, [0, 0, -0.26], [0, 1.0, -0.26], 0.05, 30);
      drum(o, 0, 0.91, 0.96, 0, 0.245, 0.245, 41, 10);
      drum(o, 0, 0.2, 0.9, 0, 0.15, 0.22, 42, 10);
    },
    mid(o) {
      brick(o, -0.19, 0.19, 0.2, 0.96, -0.19, 0.19, 42);
    },
  },
  bin_newyork: {                                     // the green wire basket
    near(o) {
      drum(o, 0, 0, 0.08, 0, 0.24, 0.25, 41, 10);
      for (let k = 0; k < 10; k++) {
        const a = k / 10 * Math.PI * 2;
        beam(o, [Math.cos(a) * 0.24, 0.06, Math.sin(a) * 0.24], [Math.cos(a) * 0.3, 0.94, Math.sin(a) * 0.3], 0.03, 41);
        const b = (k + 1) / 10 * Math.PI * 2;
        beam(o, [Math.cos(a) * 0.31, 0.95, Math.sin(a) * 0.31], [Math.cos(b) * 0.31, 0.95, Math.sin(b) * 0.31], 0.045, 41);
      }
    },
    mid(o) {
      brick(o, -0.25, 0.25, 0, 0.96, -0.25, 0.25, 41);
    },
  },
  cable: {
    near(o) {
      beam(o, [-0.5, 0, 0], [0, -0.18, 0], 0.035, 30);
      beam(o, [0, -0.18, 0], [0.5, 0, 0], 0.035, 30);
      beam(o, [-0.5, 0.18, 0.25], [0, 0.02, 0.25], 0.03, 30);
      beam(o, [0, 0.02, 0.25], [0.5, 0.18, 0.25], 0.03, 30);
    },
    mid(o) {
      beam(o, [-0.5, 0, 0], [0.5, -0.08, 0], 0.045, 30);
    },
  },
  chimney: {
    near(o) {
      brick(o, -0.45, 0.45, 0, 1.55, -0.32, 0.32, 33, 37);
      brick(o, -0.52, 0.52, 1.55, 1.72, -0.38, 0.38, 37);
      for (const z of [-0.14, 0.14]) drum(o, 0, 1.72, 2.25, z, 0.1, 0.085, 33, 6);
    },
    mid(o) {
      brick(o, -0.45, 0.45, 0, 2.0, -0.32, 0.32, 33, 37);
    },
    far(o) {
      brick(o, -0.45, 0.45, 0, 2.1, -0.32, 0.32, 33);
    },
  },
  stack: {                                           // Haussmann: a wide stack with a pot on each flue
    near(o) {
      brick(o, -0.95, 0.95, 0, 1.6, -0.3, 0.3, 33, 37);
      brick(o, -1.02, 1.02, 1.6, 1.72, -0.36, 0.36, 37);
      for (let i = 0; i < 5; i++) {
        const x = -0.72 + i * 0.36, h = 0.42 + ((i * 7) % 3) * 0.12, part = i % 2 ? 31 : 33;
        drum(o, x, 1.72, 1.72 + h + 0.09, 0, 0.095, 0.14, part, 6);               // narrow at the foot, flared at the rim
      }
    },
    mid(o) {
      brick(o, -0.95, 0.95, 0, 2.0, -0.3, 0.3, 33, 37);
    },
    far(o) {
      brick(o, -0.95, 0.95, 0, 2.1, -0.3, 0.3, 33);
    },
  },
  cluster: {                                         // London: a square stack crowded with clay pots
    near(o) {
      brick(o, -0.5, 0.5, 0, 1.5, -0.4, 0.4, 33, 37);
      brick(o, -0.57, 0.57, 1.5, 1.62, -0.47, 0.47, 37);
      let k = 0;
      for (const x of [-0.3, 0, 0.3]) {
        for (const z of [-0.2, 0.2]) {
          const h = 0.55 + ((k++ * 5) % 4) * 0.12;
          drum(o, x, 1.62, 1.62 + h + 0.08, z, 0.085, 0.125, 33, 6);
        }
      }
    },
    mid(o) {
      brick(o, -0.5, 0.5, 0, 2.1, -0.4, 0.4, 33, 37);
    },
    far(o) {
      brick(o, -0.5, 0.5, 0, 2.2, -0.4, 0.4, 33);
    },
  },
  antenna: {
    near(o) {
      drum(o, 0, 0, 5.2, 0, 0.14, 0.04, 31, 5);
      beam(o, [-0.7, 3.4, 0], [0.7, 3.4, 0], 0.06, 31);
      beam(o, [0, 4.1, -0.55], [0, 4.1, 0.55], 0.05, 31);
      brick(o, -0.1, 0.1, 5.15, 5.4, -0.1, 0.1, 36);
    },
    mid(o) {
      brick(o, -0.08, 0.08, 0, 5.2, -0.08, 0.08, 31);
    },
    far(o) {
      quad(o, [-0.15, 0, 0], [0.15, 0, 0], [0.04, 5.4, 0], [-0.04, 5.4, 0], 31);
      quad(o, [0, 0, -0.15], [0, 0, 0.15], [0, 5.4, 0.04], [0, 5.4, -0.04], 31);
    },
  },
  dormer: {
    near(o) {
      brick(o, -0.65, 0.65, 0, 1.35, -0.75, 0.75, 37, 31);
      brick(o, -0.5, 0.5, 0.25, 1.15, 0.74, 0.80, 35);
      block(o, 1.35, [-0.72, 0.72, -0.82, 0.82], 1.75, [-0.12, 0.12, -0.75, 0.75], 31);
    },
    mid(o) {
      brick(o, -0.65, 0.65, 0, 1.55, -0.75, 0.75, 37, 31);
    },
  },
  tank: {
    near(o) {
      for (const [x, z] of [[-1.0, -1.0], [1.0, -1.0], [1.0, 1.0], [-1.0, 1.0]]) {
        brick(o, x - 0.12, x + 0.12, 0, 2.2, z - 0.12, z + 0.12, 30);
      }
      drum(o, 0, 2.2, 5.0, 0, 1.45, 1.35, 34, 8);
      drum(o, 0, 5.0, 6.1, 0, 1.55, 0.05, 30, 8);
    },
    mid(o) {
      drum(o, 0, 0, 2.2, 0, 1.1, 1.1, 30, 5);
      drum(o, 0, 2.2, 5.6, 0, 1.4, 1.2, 34, 6);
    },
    far(o) {
      drum(o, 0, 0, 5.6, 0, 1.4, 1.2, 34, 5);
    },
  },
  ac: {
    near(o) {
      brick(o, -0.65, 0.65, 0, 0.95, -0.42, 0.42, 37, 31);
      brick(o, -0.45, 0.45, 0.15, 0.80, 0.40, 0.45, 30);
      drum(o, 0, 0.95, 1.08, 0, 0.28, 0.28, 30, 6);
    },
    mid(o) {
      brick(o, -0.65, 0.65, 0, 0.98, -0.42, 0.42, 37);
    },
  },
  solar: {
    near(o) {
      for (const z of [-0.65, 0.65]) brick(o, -0.8, 0.8, 0, 0.35, z - 0.04, z + 0.04, 31);
      quad(o, [-0.95, 0.25, -0.85], [0.95, 0.72, -0.85], [0.95, 0.72, 0.85], [-0.95, 0.25, 0.85], 35);
      quad(o, [-0.95, 0.24, 0.85], [0.95, 0.71, 0.85], [0.95, 0.71, -0.85], [-0.95, 0.24, -0.85], 31);
    },
    mid(o) {
      quad(o, [-0.95, 0.25, -0.85], [0.95, 0.72, -0.85], [0.95, 0.72, 0.85], [-0.95, 0.25, 0.85], 35);
    },
  },
  lantern: {
    near(o) {
      drum(o, 0, 0, 2.75, 0, 0.04, 0.035, 30, 5);
      beam(o, [0, 2.68, 0], [0.55, 2.68, 0], 0.04, 30);
      drum(o, 0.5, 2.02, 2.58, 0, 0.16, 0.16, 39, 8);
      drum(o, 0.5, 2.58, 2.66, 0, 0.12, 0.06, 30, 6);
      drum(o, 0.5, 1.94, 2.02, 0, 0.06, 0.12, 30, 6);
    },
    mid(o) {
      brick(o, 0.36, 0.64, 2.0, 2.6, -0.14, 0.14, 39);
    },
  },
  awning: {
    near(o) {
      for (const z of [-1.2, 1.2]) beam(o, [0, 2.8, z], [1.1, 2.35, z], 0.04, 30);
      quad(o, [0, 2.85, -1.25], [1.15, 2.35, -1.25], [1.15, 2.35, 1.25], [0, 2.85, 1.25], 40);
      quad(o, [1.15, 2.35, -1.25], [1.15, 2.12, -1.25], [1.15, 2.12, 1.25], [1.15, 2.35, 1.25], 40);
    },
    mid(o) {
      quad(o, [0, 2.85, -1.25], [1.15, 2.35, -1.25], [1.15, 2.35, 1.25], [0, 2.85, 1.25], 40);
    },
  },
  steam: {
    near(o) {
      brick(o, -0.42, 0.42, 0, 0.06, -0.42, 0.42, 30);
      for (let i = 0; i < 4; i++) {
        const y0 = 0.25 + i * 1.15, y1 = y0 + 1.45, w = 0.28 + i * 0.16;
        quad(o, [-w, y0, 0], [w, y0, 0], [w * 1.2, y1, 0], [-w * 1.2, y1, 0], 38);
        quad(o, [0, y0, -w], [0, y0, w], [0, y1, w * 1.2], [0, y1, -w * 1.2], 38);
      }
    },
    mid(o) {
      quad(o, [-0.5, 0.2, 0], [0.5, 0.2, 0], [0.85, 4.8, 0], [-0.85, 4.8, 0], 38);
      quad(o, [0, 0.2, -0.5], [0, 0.2, 0.5], [0, 4.8, 0.85], [0, 4.8, -0.85], 38);
    },
    far(o) {
      quad(o, [-0.6, 0.3, 0], [0.6, 0.3, 0], [1.0, 5.2, 0], [-1.0, 5.2, 0], 38);
    },
  },
  scaffold: {
    near(o) {
      for (const x of [-1.1, 1.1]) for (const z of [-2.4, 0, 2.4]) brick(o, x - 0.06, x + 0.06, 0, 3.3, z - 0.06, z + 0.06, 31);
      brick(o, -1.2, 1.2, 3.25, 3.65, -2.55, 2.55, 34, 31);
      for (const x of [-1.1, 1.1]) beam(o, [x, 0.2, -2.4], [x, 3.2, 2.4], 0.05, 31);
    },
    mid(o) {
      brick(o, -1.2, 1.2, 3.25, 3.65, -2.55, 2.55, 34);
    },
  },
  terrace: {
    near(o) {
      drum(o, 0, 0, 0.74, 0, 0.05, 0.05, 30, 5);
      drum(o, 0, 0.72, 0.77, 0, 0.42, 0.42, 37, 8);
      for (const x of [-0.65, 0.65]) brick(o, x - 0.18, x + 0.18, 0, 0.45, -0.18, 0.18, 34);
      drum(o, 0, 0.77, 2.35, 0, 0.03, 0.03, 34, 4);
      drum(o, 0, 2.15, 2.52, 0, 1.15, 0.06, 40, 8);
    },
    mid(o) {
      drum(o, 0, 2.15, 2.52, 0, 1.15, 0.06, 40, 6);
    },
  },
  flag: {
    near(o) {
      drum(o, 0, 0, 4.8, 0, 0.05, 0.035, 31, 5);
      quad(o, [0, 3.6, 0], [1.35, 3.55, 0.12], [1.35, 4.55, 0.12], [0, 4.6, 0], 36);
      quad(o, [1.35, 3.55, 0.12], [0, 3.6, 0], [0, 4.6, 0], [1.35, 4.55, 0.12], 36);
    },
    mid(o) {
      brick(o, -0.04, 0.04, 0, 4.8, -0.04, 0.04, 31);
      quad(o, [0, 3.6, 0], [1.3, 3.6, 0], [1.3, 4.6, 0], [0, 4.6, 0], 36);
    },
    far(o) {
      quad(o, [0, 3.5, 0], [1.35, 3.5, 0], [1.35, 4.6, 0], [0, 4.6, 0], 36);
    },
  },
  surfboard: {
    near(o) {
      brick(o, -0.7, 0.7, 0, 0.75, -0.16, 0.16, 34);
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 0.42;
        brick(o, x - 0.16, x + 0.16, 0.1, 1.95, -0.04, 0.04, i === 1 ? 36 : 40);
      }
    },
    mid(o) {
      brick(o, -0.6, 0.6, 0, 1.8, -0.14, 0.14, 36);
    },
  },
};

export function kitShapes() {
  const out = {};
  for (const [name, tiers] of Object.entries(KIT_BUILDERS)) {
    out[name] = {};
    for (const [lod, build] of Object.entries(tiers)) {
      const data = [];
      build(data);
      out[name][lod] = new Float32Array(data);
    }
  }
  return out;
}
