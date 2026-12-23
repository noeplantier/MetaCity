// The streets of the Island Story as one surface. OpenStreetMap gives their centre lines and their class; the other
// views draw each as a strip of its own, square at both ends and as wide as its class whatever stands beside it. Here
// all of them become one map of distances to the nearest edge, positive on the road: a street narrows, or gives way
// sideways, where houses press on it; two that meet become one surface with rounded corners; an end is an end.

/// Half the width of each class of street, metres: footpath, service way, lane, street with traffic, and larger ones.
export const HALF = [0.8, 1.7, 2.9, 3.8, 4.8, 6, 6.5, 7];
const CLEAR = 0.8, LEAST = 1.25, STEP = 2, TAPER = 0.22, CORNER = 4.5, REACH = 4, FAR = -99;       // room left to a house; narrowest half; metres between stations; how fast a side may close in; roundness

/// 0 to 255 for -4 to 4 metres.
export const encode = d => Math.max(0, Math.min(255, Math.round((d + REACH) * 31.875)));
export const decode = v => v / 31.875 - REACH;
const blend = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k / 4; };

/// The houses, to ask what stands across a street.
function builtUp(pick) {
  const C = 24, cells = new Map();
  for (let i = 0; i + 1 < pick.starts.length; i++) {
    const from = pick.starts[i], to = pick.starts[i + 1]; let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    if (!(pick.heights[i] > 0)) continue;                 // a temple's ground is open: its walls stand elsewhere
    for (let k = from; k < to; k++) { const x = pick.coords[k * 2], z = pick.coords[k * 2 + 1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let a = Math.floor((x0 - 8) / C); a <= Math.floor((x1 + 8) / C); a++) for (let b = Math.floor((z0 - 8) / C); b <= Math.floor((z1 + 8) / C); b++) { const k = a * 100003 + b, l = cells.get(k); l ? l.push(from, to) : cells.set(k, [from, to]); }
  }
  /// The stretches of the line through (x, z) along (nx, nz) that lie in a house, as [from, to] within 9 metres.
  return (x, z, nx, nz) => {
    const near = cells.get(Math.floor(x / C) * 100003 + Math.floor(z / C)), out = [];
    if (near) for (let q = 0; q < near.length; q += 2) {
      const cuts = [];
      for (let k = near[q], j = near[q + 1] - 1; k < near[q + 1]; j = k++) {
        const ax = pick.coords[j * 2] - x, az = pick.coords[j * 2 + 1] - z, bx = pick.coords[k * 2] - x, bz = pick.coords[k * 2 + 1] - z;
        const a = ax * nz - az * nx, b = bx * nz - bz * nx;              // which side of the line each corner is on
        if (a > 0 !== b > 0) { const t = a / (a - b); cuts.push((ax + (bx - ax) * t) * nx + (az + (bz - az) * t) * nz); }
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) if (cuts[i] < 9 && cuts[i + 1] > -9) out.push([cuts[i], cuts[i + 1]]);
    }
    return out.sort((a, b) => a[0] - b[0]);
  };
}

/// Where a street of half width `half` can pass across its line: [left edge, right edge], given what is `built` on it.
export function passage(built, half) {
  let lo = -9, best = null, cost = Infinity;
  const gap = (a, b) => {
    if (b - a < LEAST * 2) return;
    const h = Math.min(half, (b - a) / 2), c = Math.max(a + h, Math.min(b - h, 0)), price = Math.abs(c) * 1.5 + (half - h);     // as near its line as it can, as wide as it may
    if (price < cost) { cost = price; best = [c - h, c + h]; }
  };
  for (const [a, b] of built) { gap(lo, a - CLEAR); lo = Math.max(lo, b + CLEAR); }
  gap(lo, 9);
  return best && Math.abs(best[0] + best[1]) < 7 ? best : [-LEAST, LEAST];                      // a house right across it: the line as mapped
}

/// The streets as stations every two metres or so: [{ kind, group, points: [x, z, nx, nz, left, right] }]. `open` ends are drawn in by half a width.
export function stations({ coords, starts, kinds }, pick) {
  const built = builtUp(pick), ways = [], touch = new Map(), ends = new Map(), key = (x, z) => Math.round(x * 2) + ':' + Math.round(z * 2);
  for (let r = 0; r + 1 < starts.length; r++) {
    if (kinds[r] > 7) continue;
    const line = []; for (let k = starts[r]; k < starts[r + 1]; k++) { const p = [coords[k * 2], coords[k * 2 + 1]], q = line[line.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05) line.push(p); }
    if (line.length < 2) continue;
    const way = { kind: kinds[r], line, group: ways.length, open: [true, true] }; ways.push(way);
    for (const p of line) touch.set(key(...p), (touch.get(key(...p)) || 0) + 1);
    if (!way.kind) continue;
    for (const e of [0, 1]) { const p = line[e ? line.length - 1 : 0], q = line[e ? line.length - 2 : 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = key(...p); (ends.get(k) || ends.set(k, []).get(k)).push({ way, e, dx: (q[0] - p[0]) / l, dz: (q[1] - p[1]) / l }); }
  }
  // a street drawn in several pieces is one street: at each node the two that go on most nearly straight are joined
  const root = w => { while (ways[w].group !== w) w = ways[w].group; return w; };
  for (const [k, list] of ends) {
    if (touch.get(k) > list.length) continue;                    // a street passes here: these end on it
    while (list.length > 1) {
      let best = null, most = list.length === 2 ? 2 : -0.7;
      for (const a of list) for (const b of list) if (a !== b && a.dx * b.dx + a.dz * b.dz < most) { most = a.dx * b.dx + a.dz * b.dz; best = [a, b]; }
      if (!best) break;
      for (const a of best) { a.way.open[a.e] = false; list.splice(list.indexOf(a), 1); }
      ways[root(ways.indexOf(best[0].way))].group = root(ways.indexOf(best[1].way));
      if (list.length < 2) break;
    }
  }
  return ways.map((way, w) => {
    const half = HALF[way.kind], pts = [], { line } = way;
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, az] = line[i], [bx, bz] = line[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / STEP)), nx = -(bz - az) / l, nz = (bx - ax) / l;
      for (let q = 0; q <= n; q++) { const x = ax + (bx - ax) * q / n, z = az + (bz - az) * q / n; pts.push([x, z, nx, nz, ...passage(built(x, z, nx, nz), half), i]); }
    }
    // a side closes in and opens again over several metres
    const ease = (from, to, d) => { for (let i = from + d; i !== to; i += d) { const a = pts[i - d], b = pts[i], t = Math.hypot(a[0] - b[0], a[1] - b[1]) * TAPER; b[4] = Math.max(b[4], a[4] - t); b[5] = Math.min(b[5], a[5] + t); if (b[5] - b[4] < LEAST * 2) { const m = (b[4] + b[5]) / 2; b[4] = m - LEAST; b[5] = m + LEAST; } } };
    ease(0, pts.length, 1); ease(pts.length - 1, -1, -1);
    return { kind: way.kind, group: root(w), open: way.open, points: pts };
  });
}

/// The map: for each of `size` x `size` squares of `box` (x0, z0, 1 / width, 1 / depth), two bytes, the distance to the
/// edge of the nearest carriageway and of the nearest footpath.
export function roadMap(lanes, pick, box, size) {
  const list = stations(lanes, pick), out = new Uint8Array(size * size * 2), sx = 1 / box[2] / size, sz = 1 / box[3] / size;
  const all = [new Float32Array(size * size).fill(FAR), new Float32Array(size * size).fill(FAR)], own = new Float32Array(size * size).fill(FAR);
  const groups = new Map(); for (const s of list) { const k = (s.kind ? 0 : 1e6) + s.group; (groups.get(k) || groups.set(k, []).get(k)).push(s); }
  for (const [k, ways] of groups) {
    const into = all[k >= 1e6 ? 1 : 0], seen = [];
    for (const { points: pts, open } of ways) for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1]; if (a[6] !== b[6]) continue;
      let [ax, az, nx, nz, al, ar] = a, [bx, bz, , , bl, br] = b, l = Math.hypot(bx - ax, bz - az); if (l < 0.01) continue;
      const dx = (bx - ax) / l, dz = (bz - az) / l, wide = Math.max(-al, ar, -bl, br) + REACH + 0.5;
      // an end that meets nothing of its own street is drawn in, so that its round head stops where the mapped line does
      const s0 = open[0] ? along(pts, i, 0) : 1e3, s1 = open[1] ? along(pts, i + 1, 1) : 1e3;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - wide - box[0]) / sx)), i1 = Math.min(size - 1, Math.ceil((Math.max(ax, bx) + wide - box[0]) / sx));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - wide - box[1]) / sz)), j1 = Math.min(size - 1, Math.ceil((Math.max(az, bz) + wide - box[1]) / sz));
      for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) {
        const px = box[0] + (q + 0.5) * sx - ax, pz = box[1] + (j + 0.5) * sz - az, s = px * dx + pz * dz, t = Math.max(0, Math.min(1, s / l)), lo = al + (bl - al) * t, hi = ar + (br - ar) * t, h = (hi - lo) / 2;
        const past = Math.max(-s, s - l, 0, h * 0.9 - s0 - s, h * 0.9 - s1 - (l - s)), d = h - Math.hypot(px * nx + pz * nz - (lo + hi) / 2, past);
        if (d < -REACH) continue;
        const at = j * size + q; if (own[at] === FAR) seen.push(at); if (d > own[at]) own[at] = d;
      }
    }
    for (const at of seen) { into[at] = into[at] === FAR ? own[at] : blend(into[at], own[at], CORNER); own[at] = FAR; }
  }
  for (let i = 0; i < size * size; i++) { out[i * 2] = encode(all[0][i]); out[i * 2 + 1] = encode(all[1][i]); }
  return out;
}

/// Metres from station `i` to the end `e` of its street, counted no further than matters.
function along(pts, i, e) { let s = 0; for (let k = i, d = e ? 1 : -1; k + d >= 0 && k + d < pts.length && s < 9; k += d) s += Math.hypot(pts[k + d][0] - pts[k][0], pts[k + d][1] - pts[k][1]); return s; }
