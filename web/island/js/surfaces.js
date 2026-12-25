// The painted surfaces: six small pictures that repeat, painted here by code, so there is nothing to download and
// nothing to license. The Island Story uses them, and every view in the golden hour and in the evening; by day the
// viewer draws as it did before them.
// Two channels a texel. The first is the tone: 128 leaves a surface as it is. The second marks where another
// colour shows through: dry tufts, fallen leaves, shell grit, road repairs, damp and moss.

export const SIZE = 512;
export const LAYERS = ['grass', 'earth', 'sand', 'asphalt', 'plaster', 'paving'];       // the shaders know them by number

/// Whether a view is painted: never the viewer by day.
export const painted = view => !!(view.stylized || view.goldenHour || view.evening);

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/// A sheet to paint on. Everything wraps from one side to the other, so the pictures repeat without a seam.
function sheet(seed) {
  const tone = new Float32Array(SIZE * SIZE).fill(0.5), mark = new Float32Array(SIZE * SIZE);
  let state = seed;
  const rand = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /// Smooth noise from -0.5 to 0.5, with `cells` values across the sheet.
  const noise = cells => {
    const grid = Float32Array.from({ length: cells * cells }, () => rand() - 0.5);
    return (x, y) => {
      const fx = x * cells / SIZE, fy = y * cells / SIZE, ix = Math.floor(fx), iy = Math.floor(fy);
      const u = smooth(0, 1, fx - ix), v = smooth(0, 1, fy - iy);
      const x0 = ix % cells, x1 = (ix + 1) % cells, y0 = (iy % cells) * cells, y1 = ((iy + 1) % cells) * cells;
      const top = grid[y0 + x0] + (grid[y0 + x1] - grid[y0 + x0]) * u;
      return top + (grid[y1 + x0] + (grid[y1 + x1] - grid[y1 + x0]) * u - top) * v;
    };
  };
  const each = paint => { for (let y = 0, i = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, i++) paint(x, y, i); };
  /// A soft-edged ellipse of `value`, half axes rx and ry, turned by `angle`.
  const blot = (into, cx, cy, rx, ry, angle, value, alpha = 1) => {
    const c = Math.cos(angle), s = Math.sin(angle), r = Math.ceil(Math.max(rx, ry)), thin = Math.min(rx, ry);
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const dx = x - cx, dy = y - cy, u = (dx * c + dy * s) / rx, v = (dy * c - dx * s) / ry, d = u * u + v * v;
        if (d >= 1) continue;
        const i = (y & (SIZE - 1)) * SIZE + (x & (SIZE - 1));
        into[i] += (value - into[i]) * alpha * Math.min(1, (1 - Math.sqrt(d)) * thin);
      }
    }
  };
  /// Something lying on the surface: its shade just below, then itself.
  const lay = (cx, cy, rx, ry, angle, value, shade = 0.28) => {
    blot(tone, cx + 1.5, cy + 2, rx, ry, angle, shade, 0.6);
    blot(tone, cx, cy, rx, ry, angle, value, 0.92);
  };
  return { tone, mark, rand, noise, each, blot, lay };
}

const PAINTERS = {
  grass({ tone, mark, rand, noise, each, lay }) {
    const wide = noise(5), mid = noise(22), dry = noise(7), fray = noise(40);
    each((x, y, i) => { tone[i] += wide(x, y) * 0.22 + mid(x, y) * 0.18; mark[i] = smooth(0.12, 0.28, dry(x, y) + fray(x, y) * 0.35); });
    for (let k = 0; k < 4200; k++) {                                  // blades, every which way
      lay(rand() * SIZE, rand() * SIZE, 7 + rand() * 11, 1.7, rand() * Math.PI, rand() < 0.55 ? 0.66 + rand() * 0.2 : 0.38 + rand() * 0.12);
    }
  },
  earth({ tone, mark, rand, noise, each, blot, lay }) {
    const wide = noise(4), mid = noise(18), grit = noise(128);
    each((x, y, i) => { tone[i] += wide(x, y) * 0.2 + mid(x, y) * 0.16 + grit(x, y) * 0.18; });
    for (let k = 0; k < 520; k++) lay(rand() * SIZE, rand() * SIZE, 2 + rand() * 5, 2 + rand() * 3, rand() * Math.PI, 0.6 + rand() * 0.18);
    for (let k = 0; k < 70; k++) {                                    // dry leaves, each with its rib
      const x = rand() * SIZE, y = rand() * SIZE, turn = rand() * Math.PI, long = 8 + rand() * 8;
      lay(x, y, long, long * 0.45, turn, 0.56 + rand() * 0.14, 0.3);
      blot(tone, x, y, long, 1, turn, 0.36);
      blot(mark, x, y, long, long * 0.45, turn, 1);
    }
  },
  sand({ tone, mark, rand, noise, each, blot }) {
    const warp = noise(6), bend = noise(17), grit = noise(180), mid = noise(40), calm = noise(5);
    each((x, y, i) => {                                              // wind ripples, broken up and fading in places
      const ripple = Math.sin(2 * Math.PI * 9 * (y + warp(x, y) * 90 + bend(x, y) * 26) / SIZE) * Math.max(0, 0.5 + calm(x, y) * 1.6);
      tone[i] += 0.05 * ripple + grit(x, y) * 0.24 + mid(x, y) * 0.14;
    });
    for (let k = 0; k < 900; k++) blot(tone, rand() * SIZE, rand() * SIZE, 1 + rand() * 1.4, 1 + rand(), rand() * Math.PI, rand() < 0.5 ? 0.78 : 0.28);
    for (let k = 0; k < 160; k++) blot(mark, rand() * SIZE, rand() * SIZE, 2 + rand() * 3, 1.5 + rand() * 1.5, rand() * Math.PI, 1);
  },
  asphalt({ tone, mark, rand, noise, each, blot }) {
    const grit = noise(170), coarse = noise(85), wide = noise(5), repair = noise(4), edge = noise(30);
    each((x, y, i) => { tone[i] += grit(x, y) * 0.3 + coarse(x, y) * 0.16 + wide(x, y) * 0.12; mark[i] = smooth(0.26, 0.29, repair(x, y) + edge(x, y) * 0.1); });
    for (let k = 0; k < 2400; k++) blot(tone, rand() * SIZE, rand() * SIZE, 1 + rand() * 1.5, 1 + rand() * 1.2, rand() * Math.PI, rand() < 0.5 ? 0.72 : 0.3, 0.8);
    for (let k = 0; k < 7; k++) {                                     // cracks, that wander and fork
      let x = rand() * SIZE, y = rand() * SIZE, a = rand() * 2 * Math.PI;
      for (let n = 40 + rand() * 70; n > 0; n--) {
        a += (rand() - 0.5) * 0.6;
        x += Math.cos(a) * 3; y += Math.sin(a) * 3;
        blot(tone, x, y, 2.6, 1.2, a, 0.1, 0.9);
        if (rand() < 0.03) a += rand() < 0.5 ? 1.2 : -1.2;
      }
    }
  },
  plaster({ tone, mark, rand, noise, each, blot, lay }) {
    const wide = noise(4), mid = noise(14), grit = noise(90), damp = noise(6), fray = noise(26);
    each((x, y, i) => { tone[i] += wide(x, y) * 0.22 + mid(x, y) * 0.14 + grit(x, y) * 0.1; mark[i] = smooth(0.08, 0.3, damp(x, y) + fray(x, y) * 0.4); });
    for (let k = 0; k < 46; k++) blot(tone, rand() * SIZE, rand() * SIZE, 1.5 + rand() * 2.5, 20 + rand() * 60, 0, 0.34, 0.35);      // where rain has run
    for (let k = 0; k < 34; k++) lay(rand() * SIZE, rand() * SIZE, 3 + rand() * 6, 2 + rand() * 4, rand() * Math.PI, 0.32, 0.72);    // chips
  },
  paving({ tone, mark, rand, noise, each }) {
    const tall = SIZE / 8, grit = noise(110), worn = noise(16), moss = noise(9);
    const rows = Array.from({ length: 8 }, () => {                    // bricks of uneven lengths that close up on the far side
      const lengths = Array.from({ length: 4 + Math.floor(rand() * 2) }, () => 0.75 + rand() * 0.5);
      const scale = SIZE / lengths.reduce((a, b) => a + b, 0), from = rand() * SIZE;
      let at = 0;
      return { from, bricks: lengths.map(l => ({ end: at += l * scale, tone: (rand() - 0.5) * 0.24 })) };
    });
    each((x, y, i) => {
      const row = rows[Math.floor(y / tall)], along = (x - row.from + SIZE) % SIZE, down = y % tall;
      let k = 0;
      while (k < row.bricks.length - 1 && along >= row.bricks[k].end) k++;
      const start = k ? row.bricks[k - 1].end : 0, side = Math.min(along - start, row.bricks[k].end - along);
      const joint = down < 4 || side < 2;
      tone[i] = joint ? 0.26 + grit(x, y) * 0.16
        : 0.54 + row.bricks[k].tone + grit(x, y) * 0.16 + worn(x, y) * 0.14 + (down < 8 ? 0.08 : down > tall - 5 ? -0.09 : 0);
      mark[i] = joint ? smooth(0.05, 0.2, moss(x, y)) : 0;
    });
  },
};

/// Every picture, one after the other, two bytes a texel: ready for a texture array.
export function paintSurfaces(size = SIZE) {
  const data = new Uint8Array(size * size * 2 * LAYERS.length);
  LAYERS.forEach((name, layer) => {
    const canvas = sheet(1009 * (layer + 1));
    PAINTERS[name](canvas);
    const { tone, mark } = canvas;
    let mean = 0;
    for (const value of tone) mean += value;
    mean /= tone.length;                                       // the average is neutral, so nothing shifts far away
    for (let i = 0, o = layer * size * size * 2; i < tone.length; i++) {
      data[o++] = Math.round(Math.min(1, Math.max(0, tone[i] + 0.5 - mean)) * 255);
      data[o++] = Math.round(Math.min(1, Math.max(0, mark[i])) * 255);
    }
  });
  return data;
}
