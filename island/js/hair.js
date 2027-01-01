// The hair of the one played, grown from the scalp of their own head (human.js) instead of being set on it: the skin of
// the skull is drawn again a few times, a little further out and further along the way the hair is combed, and the
// shader (HAIR_GLSL, in characters.js) keeps only the strands, thinner layer after layer. The hairline is worked out a
// pixel at a time, so it is soft and uneven like a real one. Long hair adds sheets that fall from the skull.

export const SHELL = 14, STUBBLE = 15, SHEET = 16;          // materials: hair on the scalp, a short beard, falling hair

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };

/// How each is cut, in metres: on top, at the sides, at the nape; how much it stands up rather than lies down, how
/// uneven it is; `pole` is where it all springs from (a crown at the back, a parting) or, `gathered`, where it goes.
export const CUTS = {
  komang: { top: 0.04, side: 0.0042, nape: 0.0034, stand: 0.66, messy: 0.5, pole: [0.3, 0.5, 0.81] },       // swept up and back from the forehead, close at the sides
  rafi: { top: 0.042, side: 0.0032, nape: 0.0026, stand: 0.42, messy: 0.4, pole: [0.56, 0.72, -0.4] },
  jake: { top: 0.05, side: 0.018, nape: 0.016, stand: 0.56, messy: 0.6, pole: [0.34, 0.3, 0.89], fall: { end: 1.487, front: 1.5, wave: 0.0105, turns: 64, full: 0.006, open: 2.02 } },       // a surfer's, down to the collar
  kadek: { top: 0.018, side: 0.011, nape: 0.01, stand: 0.42, messy: 0.08, pole: [0.03, 0.4, 0.92], fall: { end: 1.235, front: 1.375, wave: 0.005, turns: 28, full: 0.006, open: 1.04 } },       // straight and heavy, half-way down the back
  lea: { top: 0.027, side: 0.013, nape: 0.01, stand: 0.5, messy: 0.25, pole: [0.3, 0.34, 0.89], fall: { end: 1.27, front: 1.385, wave: 0.0125, turns: 44, full: 0.013, open: 0.98 } },       // loose waves the sea has been through
};
const PLAIN = { top: 0.026, side: 0.007, nape: 0.005, stand: 0.72, messy: 0.45, pole: [0.12, 0.82, -0.56] }, KNOT = { top: 0.024, side: 0.014, nape: 0.008, stand: 0.62, messy: 0.12, pole: [0, 0.62, -0.78], gathered: true };
/// Where long hair ends, behind and in front of the shoulders (metres from the ground); how much it waves and how often, how full it is, how far it opens round the face.
const FALL = { end: 1.462, front: 1.462, wave: 0.0085, turns: 52, full: 0, open: 1.16 };
const KINDS = {                                   // a neighbour's, by the kind of hair they have
  bun: KNOT, long: { top: 0.012, side: 0.01, nape: 0.01, stand: 0.4, messy: 0.2, pole: [0.13, 0.6, 0.79] },
  tail: { ...KNOT, pole: [0, 0.5, -0.86] },
  low: { ...KNOT, pole: [0, -0.12, -0.99] },               // the knot at the nape, which leaves room for what is carried on the head
  short: { top: 0.017, side: 0.007, nape: 0.005, stand: 0.55, messy: 0.35, pole: [0.2, 0.84, -0.5] },
  crop: { top: 0.0155, side: 0.0036, nape: 0.0028, stand: 0.6, messy: 0.3, pole: [0.62, 0.3, 0.72] },      // clipped at the sides, brushed up and across from one temple
  curly: { top: 0.03, side: 0.017, nape: 0.013, stand: 0.85, messy: 1, pole: [0.1, 0.9, -0.42] },
  wavy: { top: 0.046, side: 0.026, nape: 0.024, stand: 0.36, messy: 0.8, pole: [-0.34, 0.86, 0.1] },
  afro: { top: 0.052, side: 0.05, nape: 0.044, stand: 1, messy: 0.12, pole: [0, 1, -0.1] },
};
const TIED = new Set(['bun', 'low', 'tail']);
export const cutOf = look => (TIED.has(look.hair) ? KINDS[look.hair] : CUTS[look.who] || KINDS[look.hair] || PLAIN);

/// What long hair lies on: for a place across (x) and a height, how far back the body comes there and how far forward, arms left out.
function bodice(P) {
  const W = 21, H = 36, back = new Float32Array(W * H).fill(9), front = new Float32Array(W * H).fill(-9), at = (x, y) => [clamp((x + 0.2) / 0.02, 0, W - 1.01), clamp((y - 1.18) / 0.01, 0, H - 1.01)];
  for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1]; if (y < 1.175 || y > 1.535 || Math.abs(x) > 0.2) continue; const [c, r] = at(x, y), q = Math.round(r) * W + Math.round(c); back[q] = Math.min(back[q], P[i + 2]); front[q] = Math.max(front[q], P[i + 2]); }
  for (let pass = 0; pass < 10; pass++) for (const [G, none] of [[back, 9], [front, -9]]) { const was = G.slice(); for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { let sum = 0, n = 0; for (const [dc, dr] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = c + dc >= 0 && c + dc < W && r + dr >= 0 && r + dr < H ? was[(r + dr) * W + c + dc] : none; if (v !== none) { sum += v; n++; } } if (n && (was[r * W + c] === none || pass > 6)) G[r * W + c] = sum / n; } }
  return (x, y) => { const [c, r] = at(x, y), a = Math.floor(c), b = Math.floor(r), u = c - a, v = r - b; return [back, front].map(G => (G[b * W + a] * (1 - u) + G[b * W + a + 1] * u) * (1 - v) + (G[(b + 1) * W + a] * (1 - u) + G[(b + 1) * W + a + 1] * u) * v); };
}

/// How far inside the hairline a point of the head is, in metres (negative on bare skin). The shader has the same one.
export function hairline(x, y, z, meta) {
  const [C] = meta.skullFit, ey = meta.eyes[0][1], az = Math.atan2(Math.abs(x), z - C[2]);
  const line = 0.064 + 0.006 * Math.exp(-(((az - 0.52) / 0.2) ** 2)) - 0.074 * ease(0.72, 1.22, az) - 0.066 * ease(1.86, 2.5, az) - (meta.low || 0) * (1 - ease(0.7, 1.15, az));
  return y - ey - line;
}

/// The hair of `look` over `head` (points P, normals N, triangles, where the ears are), added to the shape `s`:
/// `deep` layers of it on the scalp.
export function growHair(s, look, head, meta, hi, rim, deep = hi ? 14 : 8) {
  const cut = cutOf(look), [C, R] = meta.skullFit, ey = meta.eyes[0][1], { P, N, index, ear } = head, pole = unit(cut.pole);
  const covered = rim < 9, layers = look.hair === 'afro' ? Math.round(deep * 1.75) : look.hair === 'long' && cut.fall ? Math.round(deep * 0.7) : deep;
  const at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
  const inside = i => { const [x, y, z] = at(i); return hairline(x, y, z, meta) > -0.014 && !(Math.abs(x) > ear[0] - 0.007 && Math.hypot((y - ear[1]) / 0.03, (z - ear[2]) / 0.02) < 1); };
  const grown = (list, layers, mat, reach) => {
    const id = new Map();
    for (const i of list) if (!id.has(i)) id.set(i, id.size);
    const base = s.v.length / 13, n = id.size;
    for (let k = 0; k < layers; k++) {
      const f = layers > 1 ? k / (layers - 1) : 0;
      for (const i of id.keys()) {
        const p = at(i), nrm = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], { length, along, stand } = reach(i, p, nrm);
        const out = length * stand * (f + 0.35 * f * (1 - f)), lay = length * (1 - stand * 0.55) * f ** 1.5;
        s.v.push(p[0] + nrm[0] * (out + 0.0007) + along[0] * lay, p[1] + nrm[1] * (out + 0.0007) + along[1] * lay, p[2] + nrm[2] * (out + 0.0007) + along[2] * lay,
          ...nrm, ...p, mat, 2, 2, f);
        s.uv.push(length, stand);
      }
    }
    for (let k = 0; k < layers; k++) for (const i of list) s.i.push(base + k * n + id.get(i));
  };
  const pick = test => { const list = []; for (let t = 0; t < index.length; t += 3) if (test(index[t]) && test(index[t + 1]) && test(index[t + 2])) list.push(index[t], index[t + 1], index[t + 2]); return list; };

  // off the skull: which way the hair lies there, how long it is
  const wave = (a, b) => Math.sin(a * 91 + b * 57) * 0.5 + Math.sin(a * 47 - b * 83 + 1.7) * 0.5;
  grown(pick(inside), covered ? Math.min(7, layers) : layers, SHELL, (i, p, nrm) => {
    const d = unit([(p[0] - C[0]) / R[0], (p[1] - C[1]) / R[1], (p[2] - C[2]) / R[2]]), c = d[0] * pole[0] + d[1] * pole[1] + d[2] * pole[2];
    let along = unit([d[0] * c - pole[0], d[1] * c - pole[1], d[2] * c - pole[2]]);
    if (cut.gathered) along = along.map(v => -v);
    const up = along[0] * nrm[0] + along[1] * nrm[1] + along[2] * nrm[2];
    along = unit(along.map((v, j) => v - nrm[j] * up));
    const high = ease(0.02, 0.085, p[1] - ey), back = ease(-0.01, -0.05, p[1] - ey) * ease(0, -0.04, p[2] - C[2]);
    let length = cut.side + (cut.top - cut.side) * high + (cut.nape - cut.side) * back;
    length *= 1 + cut.messy * 0.45 * wave(p[0] * 1.3 + p[2], p[1] + p[2] * 0.4) * (0.4 + 0.6 * high);
    length *= (cut.gathered ? 0.12 : 0.4) + (cut.gathered ? 0.88 : 0.6) * ease(-0.004, 0.022, hairline(p[0], p[1], p[2], meta));            // shorter where it starts
    if (covered) length = Math.min(length, 0.012) * (1 - 0.96 * ease(rim - 0.02, rim - 0.004, p[1]));
    return { length, along, stand: cut.stand };
  });

  if (look.beard === 'full' || look.beard === 'thick') {      // a beard, grown the same way over jaw, chin and lip: short, or dense and fuller at the chin
    const [, my, mz] = meta.mouth, thick = look.beard === 'thick';
    const cheek = (ax, z) => ax < 0.03 ? 0.026 : thick ? Math.min(0.039 - 0.4 * Math.max(0, z - ear[2] - 0.012), 0.006 + (ax - 0.03) * 0.9 + (ax - 0.03) ** 2 * 11) : 0.012 + (ax - 0.03) * 1.3;      // up to where it grows: a dense one is shaved to a line from the ear to the lip, and stops short of the hair
    const jaw = i => { const [x, y, z] = at(i), ax = Math.abs(x), dy = y - my; return z > C[2] - 0.004 && ax < 0.086 && dy > -0.075 && dy < cheek(ax, z) && !(ax < 0.026 && Math.abs(dy) < 0.006); };
    grown(pick(jaw), (hi ? 6 : 3) + (thick ? 3 : 0), STUBBLE, (i, p, nrm) => {
      const along = unit([nrm[0] * nrm[1], nrm[1] * nrm[1] - 1, nrm[2] * nrm[1] + 0.15]), low = ease(0.01, -0.03, p[1] - my), ahead = ease(mz - 0.09, mz - 0.03, p[2]);
      if (!thick) return { length: 0.0032 + 0.0045 * low * ahead, along, stand: 0.6 };
      const ax = Math.abs(p[0]), dy = p[1] - my, in_ = Math.min(cheek(ax, p[2]) - dy, dy + 0.075);      // trimmed close where it starts, on the cheek and under the jaw
      return { length: (0.0042 + 0.005 * low * (0.3 + 0.7 * ahead)) * (0.3 + 0.7 * ease(0, 0.013, in_)), along, stand: 0.62 };
    });
  }

  if (look.beard === 'moustache') {                // over the lip and down past its corners, combed outwards
    const [, my, mz, high] = meta.mouth, lip = i => { const [x, y, z] = at(i), ax = Math.abs(x), dy = y - my; return z > mz - 0.05 && ax < 0.046 && dy > (ax < 0.022 ? 0.001 : -0.028) && dy < high + 0.016; };
    grown(pick(lip), hi ? 6 : 4, STUBBLE, (i, p, nrm) => { const sd = Math.sign(p[0]) || 1, u = Math.min(1, Math.abs(p[0]) / 0.034), t = [sd * (1 - 0.5 * u), -0.35 - 0.9 * u, 0], d = t[0] * nrm[0] + t[1] * nrm[1]; return { length: 0.0054, along: unit(t.map((v, j) => v - nrm[j] * d)), stand: 0.62 }; });
  }

  if (look.hair === 'bun') {                       // gathered high at the back of the head
    const r = 0.047, c = [0, C[1] + R[1] * 0.88 + r * 0.5, C[2] - R[2] * 0.5 - r * 0.42], rows = hi ? 14 : 9, cols = hi ? 22 : 14;
    for (let k = 0; k < (hi ? 6 : 4); k++) {
      const f = k / (hi ? 5 : 3), base = s.v.length / 13;
      for (let j = 0; j <= rows; j++) for (let q = 0; q <= cols; q++) {
        const la = Math.PI * j / rows, a = q / cols * Math.PI * 2, n = [Math.sin(la) * Math.cos(a), Math.sin(la) * Math.sin(a), -Math.cos(la)];
        const twist = 1 + 0.07 * Math.sin(a * 2 + la * 4.2), w = (r + 0.0035 * f) * twist;
        const t = unit([-Math.sin(a) - n[0] * 0.2, Math.cos(a) - n[1] * 0.2, 0.55 * Math.sin(la)]);      // wound round itself
        s.v.push(c[0] + n[0] * w * 1.12, c[1] + n[1] * w, c[2] + n[2] * w * 0.85, ...n, ...t, SHEET, 2, 2, f);
        s.uv.push((la + a * 0.32) * r, 0.3);
      }
      for (let j = 0; j < rows; j++) for (let q = 0; q < cols; q++) { const a = base + j * (cols + 1) + q; s.i.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1); }
    }
  }

  if (look.hair === 'long') {                      // framing the face, down to the shoulders or past them
    const fall_ = cut.fall || FALL, far = Math.max(0, 1.462 - fall_.end), cols = hi ? 44 : 30, rows = (hi ? 17 : 12) + Math.round(far * (hi ? 40 : 26)), sheets = hi ? 7 : 5, lie = far || fall_.front < 1.45 ? bodice(P) : null;
    const spanned = (x, y) => { let b = 9, a = -9; for (const d of [-0.05, 0, 0.05]) for (let h = y - 0.05; h < 1.45; h += 0.025) { const [p, q] = lie(x + d, h); b = Math.min(b, p); a = Math.max(a, q); } return [b, a]; };      // it hangs from whatever stands out above, and goes straight across a hollow, as cloth does
    for (let k = 0; k < sheets; k++) {
      const f = k / (sheets - 1), base = s.v.length / 13;
      for (let q = 0; q <= cols; q++) {
        const u = q / cols * 2 - 1, side = u < 0 ? -1 : 1, away = Math.abs(u);                     // -1 and 1 by the cheeks, 0 behind
        const lock = Math.sin(u * 23 + k * 0.7) * 0.6 + Math.sin(u * 41 - k * 1.3) * 0.4, back = 1 - ease(0.42, 0.66, away), ahead = ease(0.7, 0.9, away), over = 1 - back - ahead;      // down the back, over the shoulder, in front of it
        const low = fall_.end * back + Math.max(1.472, Math.min(fall_.end, fall_.front)) * Math.max(0, over) + fall_.front * ahead - (far ? 0 : 0.02 * ease(0.62, 1, away)) + (0.012 + far * 0.16) * lock + 0.006 * f;
        const top = Math.min(C[1] + R[1] * 0.93, rim - 0.006), from = Math.PI + (0.24 - Math.PI) * away, to = Math.PI + (fall_.open - Math.PI) * away;
        for (let j = 0; j <= rows; j++) {
          const t = (j / rows) ** 1.25, y = top + (low - top) * t, la = clamp((y - C[1]) / R[1], -1, 0.93), skull = y > C[1] ? Math.sqrt(1 - la * la) : 1, h = clamp((top - y) / (top - 1.455), 0, 1);      // h: how far down to the shoulders
          const az = from + (to - from) * ease(-0.12, 0.42, h);                                     // from the parting, sideways and back, past the cheek
          const fall = ease(C[1] + 0.01, 1.455, y), open = ease(0, 0.4, h), wide = 1 - 0.1 * fall * ease(1.1, 2.4, az);
          const lift = 0.0025 + (0.0065 + fall_.full) * open + k * (0.0007 + 0.0014 * open) + 0.004 * lock * fall;
          const curl = fall_.wave * ease(C[1] + 0.03, 1.47, y) * Math.sin(y * fall_.turns + u * 9 + k * 0.25);
          const n = unit([Math.sin(az) * side, 0.9 * (1 - ease(0, 0.4, h)), Math.cos(az)]);
          let x = side * Math.sin(az) * (R[0] * skull * wide + lift) + Math.cos(az) * curl * side, z = C[2] + Math.cos(az) * (R[2] * skull * (1 - 0.26 * fall * ease(1.5, 2.7, az)) + lift) + Math.sin(az) * curl * 0.7;
          const down = ease(1.535, 1.47, y); if (lie && down) {                                       // below the neck it lies on whoever wears it: on the back, or down the front of a shoulder
            x *= 1 + down * (0.3 * back + 0.12 * ahead); const [b, a] = spanned(x, y), rest = 0.022 + fall_.wave * 0.4 + k * 0.0016 + 0.003 * lock;
            z += down * (back * (Math.min(z, b - rest) - z) + ahead * (Math.max(z, a + rest + 0.009) - z)) + curl * 0.35 * down;
          }
          s.v.push(x, y, z, ...n, side * Math.sin(az) * 0.25 * (1 - fall), -1, 0.05, SHEET, 2, 2, f);
          s.uv.push(u * 0.32, t);
        }
      }
      for (let q = 0; q < cols; q++) for (let j = 0; j < rows; j++) { const a = base + q * (rows + 1) + j, b = a + rows + 1; s.i.push(a, a + 1, b, b, a + 1, b + 1); }
    }
  }

  if (look.hair === 'tail') {                      // tied high behind, and falling from there
    const knot = [0, C[1] + R[1] * 0.62, C[2] - R[2] * 0.93], rows = hi ? 22 : 13, cols = hi ? 18 : 12, lie = bodice(P), end = 1.36;
    for (let k = 0; k < (hi ? 5 : 3); k++) {
      const f = k / (hi ? 4 : 2), base = s.v.length / 13;
      for (let j = 0; j <= rows; j++) {
        const t = j / rows, y0 = knot[1] + 0.012 * Math.sin(Math.min(1, t * 5) * Math.PI) - (knot[1] - end) * t ** 1.35, out = 0.052 * Math.sin(Math.min(1, t * 2.6) * Math.PI / 2) - 0.02 * ease(0.3, 0.9, t), r = (0.011 + 0.019 * ease(0, 0.28, t) - 0.021 * ease(0.55, 1, t)) * (1 + 0.1 * f);
        const sway = 0.006 * Math.sin(t * 7.5), b = y0 < 1.5 ? lie(0, y0)[0] - 0.014 - r * 0.8 : 9, cz = Math.min(knot[2] - out, b);
        for (let q = 0; q <= cols; q++) {
          const a = q / cols * Math.PI * 2, n = [Math.cos(a), 0.15, Math.sin(a)], uneven = 1 + 0.12 * Math.sin(a * 3 + t * 5);
          s.v.push(knot[0] + sway + n[0] * r * 1.25 * uneven, y0 - 0.012 * f * t, cz + n[2] * r * uneven, ...unit(n), 0, -1, -0.2 * (1 - t), SHEET, 2, 2, f);
          s.uv.push(a * 0.02 * 2, t);
        }
      }
      for (let j = 0; j < rows; j++) for (let q = 0; q < cols; q++) { const a = base + j * (cols + 1) + q; s.i.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1); }
    }
  }
}
