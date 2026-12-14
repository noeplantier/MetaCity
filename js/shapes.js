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
