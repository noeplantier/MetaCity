// Island Story: a body or a thing made out of rings, leaves and balls, as arrays the graphics card takes. Thirteen numbers a
// corner: where it is, which way it looks, its colour, what it is made of, the two bones it follows and how much the second.
const TAU = Math.PI * 2;

export class Shape {
  constructor() { this.v = []; this.i = []; this.uv = []; }

  /// Rings [x, y, z, rx, rz, bone, other bone, its weight] joined into a closed surface.
  tube(rings, sides, colour, mat, keep) {
    const list = rings[rings.length - 1][1] < rings[0][1] ? [...rings].reverse() : [...rings];
    const lid = r => [r[0], r[1], r[2], 0.0004, 0.0004, r[5], r[6], r[7]];
    list.unshift(lid(list[0])); list.push(lid(list[list.length - 1]));
    const base = this.v.length / 13, last = Math.max(1, list.length - 1);
    for (let rk = 0; rk < list.length; rk++) {
      const [x, y, z, rx, rz, a, b, w] = list[rk], vCoord = rk / last;
      for (let s = 0; s < sides; s++) {
        const q = s / sides * TAU, px = x + rx * Math.cos(q), pz = z + rz * Math.sin(q);
        const other = typeof b === 'function' ? b(px) : b ?? a, weight = typeof w === 'function' ? w(px) : w || 0;
        this.v.push(px, y, pz, 0, 0, 0, ...colour, mat, a, other, weight);
        this.uv.push(s / sides, vCoord);
      }
    }
    for (let k = 0; k < list.length - 1; k++) {
      for (let s = 0; s < sides; s++) {
        const a = base + k * sides + s, b = base + k * sides + (s + 1) % sides, c = a + sides, d = b + sides;
        if (keep && !keep((this.v[a * 13] + this.v[d * 13]) / 2, (this.v[a * 13 + 1] + this.v[d * 13 + 1]) / 2, (this.v[a * 13 + 2] + this.v[d * 13 + 2]) / 2)) continue;
        this.i.push(a, c, b, b, c, d);
      }
    }
  }

  /// Custom sculpted rings of explicit [x, y, z] points (allows anatomical contours, eyelids, ears, noses).
  loft(rings, colour, mat, bone, other = bone, weight = 0, closed = true, vScale = 1) {
    const sides = rings[0].length, base = this.v.length / 13, rows = rings.length;
    for (let rk = 0; rk < rows; rk++) {
      const ring = rings[rk], vCoord = rows > 1 ? rk / (rows - 1) * vScale : 0;
      for (let s = 0; s < sides; s++) {
        const p = ring[s];
        const b = p.length > 3 ? p[3] : other, w = p.length > 4 ? p[4] : weight;
        this.v.push(p[0], p[1], p[2], 0, 0, 0, ...colour, mat, bone, b, w);
        this.uv.push(s / (closed ? sides : Math.max(1, sides - 1)), vCoord);
      }
    }
    const segs = closed ? sides : sides - 1;
    for (let rk = 0; rk < rows - 1; rk++) {
      for (let s = 0; s < segs; s++) {
        const ns = (s + 1) % sides;
        const a = base + rk * sides + s, b = base + rk * sides + ns, c = a + sides, d = b + sides;
        this.i.push(a, c, b, b, c, d);
      }
    }
  }

  /// Alpha-test curved strand ribbon card for hair, beard and eyebrows. `rows`: [[center, right, uShift], ...].
  card(rows, halfW, colour, mat, bone, other = bone, weight = 0) {
    const base = this.v.length / 13, count = rows.length;
    for (let k = 0; k < count; k++) {
      const [c, r, taper = 1] = rows[k], vCoord = count > 1 ? k / (count - 1) : 0;
      const w = halfW * taper;
      for (const side of [-1, 1]) {
        const px = c[0] + r[0] * w * side, py = c[1] + r[1] * w * side, pz = c[2] + r[2] * w * side;
        this.v.push(px, py, pz, 0, 0, 0, ...colour, mat, bone, other, weight);
        this.uv.push(side < 0 ? 0 : 1, vCoord);
      }
    }
    for (let k = 0; k < count - 1; k++) {
      const a = base + k * 2, b = a + 1, c = a + 2, d = a + 3;
      this.i.push(a, c, b, b, c, d);
    }
  }

  ball([x, y, z], rx, ry, rz, bone, colour, mat, sides = 8, lats = 5, keep) {
    const rings = [];
    for (let i = 0; i <= lats; i++) {
      const f = -Math.PI / 2 + Math.PI * i / lats, c = Math.max(0.04, Math.cos(f));
      rings.push([x, y + ry * Math.sin(f), z, rx * c, rz * c, bone]);
    }
    this.tube(rings, sides, colour, mat, keep);
  }

  /// Smooth normals, then the arrays the GPU takes.
  done() {
    const v = this.v, at = i => [v[i * 13], v[i * 13 + 1], v[i * 13 + 2]];
    for (let t = 0; t < this.i.length; t += 3) {
      const [a, b, c] = [this.i[t], this.i[t + 1], this.i[t + 2]], p = at(a), q = at(b), r = at(c);
      const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], wx = r[0] - p[0], wy = r[1] - p[1], wz = r[2] - p[2];
      const n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
      for (const k of [a, b, c]) for (let j = 0; j < 3; j++) v[k * 13 + 3 + j] += n[j];
    }
    return { vertices: new Float32Array(v), indices: new Uint16Array(this.i), uvs: new Float32Array(this.uv), ...(this.skin && { skin: this.skin }) };
  }
}
