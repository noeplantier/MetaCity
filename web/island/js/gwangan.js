// Great bridges: decks that hang at a height of their own, and the suspended span of Gwangan Bridge
// in Busan. Loaded by the geometry worker (worker.js), which calls `greatDecks` and `greatDeck` from
// `bridges()`.
//
// A crossing is coded by its level: 1 to 3 is an ordinary viaduct, 20 to 119 a deck at (level - 19) *
// 0.6 m above the sea (tools/build_web_data.py cuts a bridge into short pieces, each with its own
// level), and 125 and 126 are the lower and the upper deck of the suspended span, which also gets its
// truss, pylons and cables. The shapes are typical (a double deck, H-shaped pylons, 200 + 500 + 200 m),
// not surveyed.

const DECK_FIRST = 20, DECK_LAST = 119, DECK_STEP = 0.6;
const SPAN_HEIGHT = { 125: 49.2, 126: 56.4 };       // lower and upper deck of the suspended span (the sea is 3.5 m under y = 0)
const SPAN_HALF = 11.8;                             // the truss between the two decks
const SPAN_PLANE = 14;                              // each main cable hangs this far from the axis
const PYLON_TOP = 112.5, SADDLE = 111, PIER_EVERY = 46, GREAT_CONCRETE = [206, 204, 198], GREAT_STEEL = [214, 218, 224];

const greatIs = b => !b.rail && ((b.level >= DECK_FIRST && b.level <= DECK_LAST) || b.level in SPAN_HEIGHT);
const greatHeight = level => SPAN_HEIGHT[level] !== undefined ? SPAN_HEIGHT[level] : (level - 19) * DECK_STEP;
const greatKey = p => Math.round(p[0] * 4) + ':' + Math.round(p[1] * 4);

/// Where each deck of the list stands: its line, the height at every point of it, and the deck below it
/// where one runs under (the two carriageways of a double deck are separate crossings).
function greatDecks(list) {
  const decks = list.filter(greatIs), ends = new Map();
  for (const b of decks) {
    const h = greatHeight(b.level);
    for (const [end, p] of [[0, b.points[0]], [1, b.points[b.points.length - 1]]]) {
      const k = greatKey(p);
      if (!ends.has(k)) ends.set(k, []);
      ends.get(k).push({ b, end, h });
    }
  }
  const meet = new Map();                          // deck -> its heights at its first and last point
  for (const b of decks) meet.set(b, [greatHeight(b.level), greatHeight(b.level)]);
  for (const items of ends.values()) {
    items.sort((p, q) => p.h - q.h);               // decks one above the other meet at one point: each stack on its own
    for (let i = 0; i < items.length;) {
      let j = i;
      while (j + 1 < items.length && items[j + 1].h - items[j].h < 3.6) j++;
      const mean = items.slice(i, j + 1).reduce((sum, item) => sum + item.h, 0) / (j - i + 1);
      for (let k = i; k <= j; k++) meet.get(items[k].b)[items[k].end] = mean;
      i = j + 1;
    }
  }
  const found = new Map(), grid = new Map();
  for (const b of decks) {
    const line = densified(b.points, 9), run = [0];
    for (let i = 1; i < line.length; i++) run.push(run[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const total = run[run.length - 1], [h0, h1] = meet.get(b), own = greatHeight(b.level), span = b.level in SPAN_HEIGHT;
    const lift = run.map(s => span
      ? own + (h0 - own) * Math.max(0, 1 - s / 25) + (h1 - own) * Math.max(0, 1 - (total - s) / 25)
      : h0 + (h1 - h0) * (total ? s / total : 0));
    found.set(b, { line, run, total, lift, span });
    line.forEach((p, i) => {
      const k = Math.floor(p[0] / 12) + ':' + Math.floor(p[1] / 12);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push({ x: p[0], z: p[1], h: lift[i], b });
    });
  }
  const under = (deck, p, h) => {                  // the highest deck below this point, within the stack
    let best = null;
    const cx = Math.floor(p[0] / 12), cz = Math.floor(p[1] / 12);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        for (const q of grid.get((cx + i) + ':' + (cz + j)) || []) {
          if (q.b === deck || Math.hypot(q.x - p[0], q.z - p[1]) > 16) continue;
          if (h - q.h > 3 && h - q.h < 12 && (best === null || q.h > best)) best = q.h;
        }
      }
    }
    return best;
  };
  return { found, under };
}

/// Draws one deck (a piece of one) and returns the raised line the traffic follows.
function greatDeck(tiles, tileAt, bridge, decks, state) {
  const { line, run, lift, span } = decks.found.get(bridge), half = bridge.width / 2;
  const side = line.map((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  });
  const info = { seed: 0, style: 0, flags: 0, cols: Math.min(255, Math.round(bridge.width * 2)) };
  const floor = line.map((p, i) => span ? null : decks.under(bridge, p, lift[i]));
  const first = greatKey(line[0]);
  if (state.last !== first) state.carry = 14;      // a new run of decks: the piers start again
  state.last = greatKey(line[line.length - 1]);
  const at = (p, s, k, y) => [p[0] + s[0] * k, y, p[1] + s[1] * k];
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1], l = run[i + 1] - run[i];
    if (l < 0.05) continue;
    const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, v = run[i] % 91;
    const mesh = tiles[tileAt(a[0], a[1])];
    mesh.base = 0;
    mesh.tint = null;
    const ya = lift[i], yb = lift[i + 1];
    mesh.face([at(a, side[i], half, ya), at(b, side[i + 1], half, yb), at(b, side[i + 1], -half, yb), at(a, side[i], -half, ya)],
              M.DECK, info, [0, 1, 0], [[half, v], [half, v + l], [-half, v + l], [-half, v]]);
    mesh.face([at(a, side[i], half, ya - 1.1), at(b, side[i + 1], half, yb - 1.1), at(b, side[i + 1], -half, yb - 1.1),
               at(a, side[i], -half, ya - 1.1)], M.STONE, info, [0, -1, 0]);
    if (!span) {                                    // the span has the truss for its sides
      const fa = floor[i], fb = floor[i + 1];
      for (const k of [1, -1]) {
        const out = [-dz * k, 0, dx * k];
        const bottomA = fa === null ? ya - 1.1 : fa, bottomB = fb === null ? yb - 1.1 : fb;
        const wall = (y0a, y0b, y1a, y1b, facing) => mesh.face(
          [at(a, side[i], half * k, y0a), at(b, side[i + 1], half * k, y0b), at(b, side[i + 1], half * k, y1b), at(a, side[i], half * k, y1a)],
          M.STONE, info, facing, [[0, -1], [l, -1], [l, 0], [0, 0]]);
        painted(mesh, GREAT_CONCRETE, () => {
          wall(bottomA, bottomB, ya + 0.9, yb + 0.9, out);
          wall(ya, yb, ya + 0.9, yb + 0.9, [-out[0], 0, -out[2]]);
        });
      }
      for (; state.carry < l; state.carry += PIER_EVERY) {   // a pier under every other stretch, where nothing runs below
        const under = ya + (yb - ya) * state.carry / l - 1.1;
        if (fa === null && fb === null && under > 2) {
          const x = a[0] + dx * state.carry, z = a[1] + dz * state.carry;
          painted(mesh, GREAT_CONCRETE, () => {
            mesh.box(x, z, 4.2, Math.max(4, bridge.width * 0.42), -WATER_DEPTH - 0.4, under - 2.2, M.STONE, info, dx, dz);
            mesh.box(x, z, 3.4, bridge.width * 0.92, under - 2.2, under, M.STONE, info, dx, dz);
          });
        }
      }
      state.carry -= l;
    }
  }
  return { points: line, lift, half: half + 0.6, double: bridge.width > 6.5,
           kind: bridge.rail ? 10 : bridge.width > 11 ? 6 : bridge.width > 7.5 ? 4 : 2 };
}

/// The truss between the two decks of the suspended span, its two pylons, its main cables and hangers.
/// The pylons stand at the two inner points of the span's line.
function greatSpan(tiles, tileAt, bridge) {
  const pts = bridge.points, n = pts.length;
  if (n < 4) return;
  const e0 = pts[0], e1 = pts[n - 1], length = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]);
  const dx = (e1[0] - e0[0]) / length, dz = (e1[1] - e0[1]) / length, nx = -dz, nz = dx;
  const s1 = (pts[1][0] - e0[0]) * dx + (pts[1][1] - e0[1]) * dz, s2 = (pts[n - 2][0] - e0[0]) * dx + (pts[n - 2][1] - e0[1]) * dz;
  const lower = SPAN_HEIGHT[125], upper = SPAN_HEIGHT[126];
  const info = { seed: 0, style: 0, flags: 0, cols: 0 };
  const where = (s, lateral, y) => [e0[0] + dx * s + nx * lateral, y, e0[1] + dz * s + nz * lateral];
  const tile = s => { const m = tiles[tileAt(e0[0] + dx * s, e0[1] + dz * s)]; m.base = 0; m.tint = null; return m; };

  // the truss: a dark web on both sides, with white chords and one diagonal to each panel
  const bottom = lower - 1.1, topY = upper + 0.9, panel = 9;
  for (let s = 0; s < length - 0.1; s += panel) {
    const t = Math.min(length, s + panel), mesh = tile(s), l = t - s, flip = Math.round(s / panel) % 2 ? 1 : -1;
    for (const k of [1, -1]) {
      const a = where(s, SPAN_HALF * k, bottom), b = where(t, SPAN_HALF * k, bottom);
      const out = [nx * k, 0, nz * k];
      painted(mesh, [92, 100, 112], () => {
        for (const way of [1, -1]) {
          mesh.face([a, b, [b[0], topY, b[2]], [a[0], topY, a[2]]], M.STEEL, info, [out[0] * way, 0, out[2] * way]);
        }
      });
      const o = 0.35, shift = (p, y) => [p[0] + out[0] * o, y, p[2] + out[2] * o];
      painted(mesh, [232, 235, 240], () => {
        const lo = flip > 0 ? a : b, hi = flip > 0 ? b : a;
        tube(mesh, shift(lo, bottom + 0.4), shift(hi, topY - 0.4), 0.3, 0.3, 4, M.STEEL, info);
        tube(mesh, shift(a, bottom + 0.3), shift(b, bottom + 0.3), 0.4, 0.4, 4, M.STEEL, info);
        tube(mesh, shift(a, topY - 0.3), shift(b, topY - 0.3), 0.4, 0.4, 4, M.STEEL, info);
      });
    }
  }

  // the pylons: two legs a deck's width apart, tapering up, with four struts between them
  for (const s of [s1, s2]) {
    const mesh = tile(s), cx = e0[0] + dx * s, cz = e0[1] + dz * s;
    painted(mesh, GREAT_CONCRETE, () => mesh.box(cx, cz, 16.5, 38, -WATER_DEPTH - 0.4, 4, M.STONE, info, dx, dz));
    painted(mesh, GREAT_STEEL, () => {
      for (const k of [1, -1]) {
        const x = cx + nx * 14 * k, z = cz + nz * 14 * k;
        mesh.loft(rect(x, z, 12.7, 3.4, dx, dz), 4, rect(x, z, 7, 2.4, dx, dz), PYLON_TOP, M.STEEL, info);
        mesh.cap(rect(x, z, 7, 2.4, dx, dz), PYLON_TOP, M.STEEL, info);
      }
      for (const [y0, y1] of [[42, 46], [74, 78], [96, 100], [107, 111]]) {
        mesh.box(cx, cz, 6.4, 24, y0, y1, M.STEEL, info, dx, dz);
      }
    });
    for (const k of [1, -1]) mesh.box(cx + nx * 14 * k, cz + nz * 14 * k, 1.1, 1.1, PYLON_TOP, PYLON_TOP + 1.4, M.BEACON, info, dx, dz);
  }

  // the ends of the span: a mass of concrete under the decks, and a post for each cable to end in
  for (const s of [0, length]) {
    const mesh = tile(s), cx = e0[0] + dx * s, cz = e0[1] + dz * s;
    painted(mesh, GREAT_CONCRETE, () => {
      mesh.box(cx, cz, 14, 30, -WATER_DEPTH - 0.4, lower - 1.2, M.STONE, info, dx, dz);
      for (const k of [1, -1]) mesh.box(cx + nx * SPAN_PLANE * k, cz + nz * SPAN_PLANE * k, 6, 3.2, lower - 1.2, upper + 5, M.STONE, info, dx, dz);
    });
  }

  // the cables: a parabola over the main span, a slacker one down each side span to its anchor
  const middle = upper + 4, anchor = upper + 2.5, slope = 4 * (SADDLE - middle) / (s2 - s1);
  const cable = s => {
    if (s >= s1 && s <= s2) { const u = (s - s1) / (s2 - s1); return middle + (SADDLE - middle) * (1 - 2 * u) * (1 - 2 * u); }
    const t = s < s1 ? s1 - s : s - s2, reach = s < s1 ? s1 : length - s2;
    const c = (slope * reach - (SADDLE - anchor)) / (reach * reach);
    return SADDLE - slope * t + c * t * t;
  };
  const marks = [0];
  for (let s = 0; s < length;) { s = Math.min(length, s + 11); marks.push(s); }
  for (const k of [1, -1]) {
    for (let i = 0; i + 1 < marks.length; i++) {
      const mesh = tile(marks[i]);
      painted(mesh, GREAT_STEEL, () => tube(mesh, where(marks[i], SPAN_PLANE * k, cable(marks[i])),
                                            where(marks[i + 1], SPAN_PLANE * k, cable(marks[i + 1])), 0.5, 0.5, 6, M.STEEL, info));
    }
    for (let s = 14; s < length - 6; s += 15) {                       // hangers from the cable to the edge of the upper deck
      if (Math.abs(s - s1) < 7 || Math.abs(s - s2) < 7) continue;
      const mesh = tile(s);
      painted(mesh, GREAT_STEEL, () => tube(mesh, where(s, SPAN_PLANE * k, cable(s)), where(s, SPAN_HALF * k, upper + 0.9), 0.11, 0.11, 3, M.STEEL, info));
    }
  }
}
