// The streets of the Island Story as one surface. OpenStreetMap gives their centre lines and their class; the other
// views draw each as a strip of its own, square at both ends and as wide as its class whatever stands beside it. Here
// all of them become one map of distances to the nearest edge, positive on the road: a street narrows, or gives way
// sideways, where houses press on it; two that meet become one surface with rounded corners; an end is an end.

/// Half the width of each class of street, metres: footpath, service way, lane, street with traffic, and larger ones. A lane
/// of a Balinese town lets two cars pass each other slowly, no more.
export const HALF = [0.8, 1.6, 2.4, 3.5, 4.4, 6, 6.5, 7];
/// The class each rank of a town's street plan is drawn as (data/cities/<town>/city.json, `streets.plan`), and so how wide,
/// how fast and how busy it is: a main road, a shopping street, a road to the beach, a lane, a gang only one car wide.
export const RANKS = { main: 4, shops: 3, beach: 2, lane: 2, gang: 1 };
const CLEAR = 0.8, LEAST = 1.25, STEP = 2, TAPER = 0.22, CORNER = 4.5, REACH = 4, FAR = -99;       // room left to a house; narrowest half; metres between stations; how fast a side may close in; roundness

/// 0 to 255 for -4 to 4 metres.
export const encode = d => Math.max(0, Math.min(255, Math.round((d + REACH) * 31.875)));
export const decode = v => v / 31.875 - REACH;
const blend = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k / 4; };

/// The houses, to ask what stands across a street. `yards`: more of them, as rings: the raised floors a house is drawn on
/// (bali.js), which stick out of the outline it has on the map.
function builtUp(pick, yards = []) {
  const C = 24, cells = new Map(), coords = [], starts = [0];
  for (let i = 0; i + 1 < pick.starts.length; i++) {
    if (!(pick.heights[i] > 0)) continue;                 // a temple's ground is open: its walls stand elsewhere
    for (let k = pick.starts[i]; k < pick.starts[i + 1]; k++) coords.push(pick.coords[k * 2], pick.coords[k * 2 + 1]);
    starts.push(coords.length / 2);
  }
  for (const ring of yards) { for (const p of ring) coords.push(p[0], p[1]); starts.push(coords.length / 2); }
  for (let i = 0; i + 1 < starts.length; i++) {
    const from = starts[i], to = starts[i + 1]; let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let k = from; k < to; k++) { const x = coords[k * 2], z = coords[k * 2 + 1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let a = Math.floor((x0 - 9) / C); a <= Math.floor((x1 + 9) / C); a++) for (let b = Math.floor((z0 - 9) / C); b <= Math.floor((z1 + 9) / C); b++) { const k = a * 100003 + b, l = cells.get(k); l ? l.push(from, to) : cells.set(k, [from, to]); }
  }
  /// The stretches of the line through (x, z) along (nx, nz) that lie in a house, as [from, to] within 9 metres.
  return (x, z, nx, nz) => {
    const near = cells.get(Math.floor(x / C) * 100003 + Math.floor(z / C)), out = [];
    if (near) for (let q = 0; q < near.length; q += 2) {
      const cuts = [];
      for (let k = near[q], j = near[q + 1] - 1; k < near[q + 1]; j = k++) {
        const ax = coords[j * 2] - x, az = coords[j * 2 + 1] - z, bx = coords[k * 2] - x, bz = coords[k * 2 + 1] - z;
        const a = ax * nz - az * nx, b = bx * nz - bz * nx;              // which side of the line each corner is on
        if (a > 0 !== b > 0) { const t = a / (a - b); cuts.push((ax + (bx - ax) * t) * nx + (az + (bz - az) * t) * nz); }
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) if (cuts[i] < 9 && cuts[i + 1] > -9) out.push([cuts[i], cuts[i + 1]]);
    }
    return out.sort((a, b) => a[0] - b[0]);
  };
}

/// Where a street of half width `half` can pass across its line: [left edge, right edge], given what is `built` on it; or
/// null when houses leave it no room at all.
function opening(built, half) {
  let lo = -9, best = null, cost = Infinity;
  const gap = (a, b) => {
    if (b - a < LEAST * 2) return;
    const h = Math.min(half, (b - a) / 2), c = Math.max(a + h, Math.min(b - h, 0)), price = Math.abs(c) * 1.5 + (half - h);     // as near its line as it can, as wide as it may
    if (price < cost) { cost = price; best = [c - h, c + h]; }
  };
  for (const [a, b] of built) { gap(lo, a - CLEAR); lo = Math.max(lo, b + CLEAR); }
  gap(lo, 9);
  return best && Math.abs(best[0] + best[1]) < 8 ? best : null;
}
/// The same, never null: a house right across it leaves the line as mapped.
export const passage = (built, half) => opening(built, half) || [-LEAST, LEAST];

const BACK = 2.6;                                      // metres left between a wall and the end of the street it cuts: a car stops there
const WELD = 4.5;                                      // metres: a street that ends this close to another was meant to meet it
const off = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return [Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t), t]; };

/// A line without its last `by` metres.
const shorter = (p, by) => {
  const out = p.slice();
  while (out.length > 1) { const a = out[out.length - 2], b = out[out.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); out.pop(); if (l > by) { out.push([b[0] + (a[0] - b[0]) * by / l, b[1] + (a[1] - b[1]) * by / l]); return out; } by -= l; }
  return [];
};

/// The mapped lines made good to drive on, for the island walk; the other views keep them as they are. A bridge over a
/// ditch is a street like the two it joins, on the ground as they are; an end that stops just short of another street
/// meets it; and a street that a house stands right across ends before that house on either side, so that nobody drives
/// through a wall. Answers new `lanes`, and what was done.
export function mend({ coords, starts, kinds, lift, double }, pick, yards = []) {
  const done = { bridges: 0, joined: 0, cut: 0 }, spans = [], key = p => Math.round(p[0]) + ':' + Math.round(p[1]), drives = l => l.kind >= 1 && l.kind <= 7;
  let lines = [];
  for (let r = 0; r + 1 < starts.length; r++) {
    const p = []; let up = 0;
    for (let k = starts[r]; k < starts[r + 1]; k++) { p.push([coords[k * 2], coords[k * 2 + 1]]); up = Math.max(up, lift ? lift[k] : 0); }
    if (p.length) lines.push({ kind: kinds[r], double: double ? double[r] : 0, p, low: up > 0 && up < 1, lift: up >= 1 ? Array.from(lift.subarray(starts[r], starts[r + 1])) : null });
  }
  const near = (p, but, within) => {                       // the closest street to a point: [metres, line, segment, along it]
    let best = null;
    for (const l of lines) if (l !== but && drives(l) && !l.lift) for (let i = 1; i < l.p.length; i++) {
      const a = l.p[i - 1], b = l.p[i];
      if (Math.min(a[0], b[0]) - p[0] > within || p[0] - Math.max(a[0], b[0]) > within || Math.min(a[1], b[1]) - p[1] > within || p[1] - Math.max(a[1], b[1]) > within) continue;
      const [d, t] = off(p, a, b); if (d <= within && (!best || d < best[0])) best = [d, l, i, t];
    }
    return best;
  };
  for (const l of lines) if (l.low && drives(l)) {
    const ends = [l.p[0], l.p[l.p.length - 1]].map(p => near(p, l, WELD)).filter(Boolean);
    if (ends.length) l.kind = Math.max(...ends.map(e => e[1].kind));
    spans.push({ kind: l.kind, points: l.p });
    done.bridges++;
  }
  const met = new Map(); for (const l of lines) if (!l.lift) for (const p of l.p) met.set(key(p), (met.get(key(p)) || 0) + 1);
  const built = builtUp(pick, yards), clear = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[0] - a[0]) / (d || 1), nz = (b[1] - a[1]) / (d || 1); return !built(a[0], a[1], nx, nz).some(([u, v]) => u < d && v > 0); };
  for (const l of lines) if (drives(l) && !l.lift) for (const e of [0, 1]) {
    const p = l.p[e ? l.p.length - 1 : 0]; if (met.get(key(p)) > 1) continue;
    const found = near(p, l, WELD); if (!found) continue;
    const [, o, i, t] = found, a = o.p[i - 1], b = o.p[i], long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let to = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    if (!clear(p, to)) continue;
    if (t * long < 1.5) to = a; else if ((1 - t) * long < 1.5) to = b; else o.p.splice(i, 0, to);       // at a corner of the other street, or a new one in it
    met.set(key(to), (met.get(key(to)) || 1) + 1);
    if (e) l.p.push(to.slice()); else l.p.unshift(to.slice());
    done.joined++;
  }
  lines = lines.flatMap(l => {
    if (!drives(l) || l.lift) return [l];
    // every metre of it: where it is, the room houses leave it there, and whether one stands right across
    const steps = [];
    for (let i = 1; i < l.p.length; i++) {
      const [ax, az] = l.p[i - 1], [bx, bz] = l.p[i], d = Math.hypot(bx - ax, bz - az); if (d < 0.01) continue;
      const n = Math.max(1, Math.ceil(d)), nx = -(bz - az) / d, nz = (bx - ax) / d;
      for (let k = 0; k <= n; k++) {
        const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, across = built(x, z, nx, nz), way = opening(across, HALF[l.kind]);
        steps.push({ x, z, way, corner: k === n, house: !way && across.some(([u, v]) => u < 1 && v > -1) });
      }
    }
    // two houses that would have it jump from one side to the other within a metre shut it as well
    for (let i = 1; i < steps.length; i++) { const { way: a } = steps[i - 1], { way: b } = steps[i]; if (a && b && Math.min(a[1], b[1]) - Math.max(a[0], b[0]) < LEAST * 1.6) steps[i].house = true; }
    const parts = []; let part = [l.p[0]], last = null, shut = false, cut = false, after = false;
    const end = () => {
      if (shut && part.length) part = shorter(part, BACK);
      if (after && part.length) part = shorter(part.reverse(), BACK).reverse();
      let long = 0; for (let i = 1; i < part.length; i++) long += Math.hypot(part[i][0] - part[i - 1][0], part[i][1] - part[i - 1][1]);
      if (long > 5) parts.push({ ...l, p: part });
      part = []; after = shut;
    };
    for (const { x, z, house, corner } of steps) {
      if (house && !shut) { shut = cut = true; if (last) part.push(last); end(); }
      else if (!house && shut) { shut = false; part = [[x, z]]; }
      else if (!house && corner) part.push([x, z]);
      last = [x, z];
    }
    if (!cut) return [l];
    if (!shut) end();
    done.cut++;
    return parts;
  });
  const out = { coords: [], starts: [0], kinds: [], lift: [], double: [] };
  for (const l of lines) { for (const [i, p] of l.p.entries()) { out.coords.push(p[0], p[1]); out.lift.push(l.lift ? l.lift[i] : 0); } out.starts.push(out.coords.length / 2); out.kinds.push(l.kind); out.double.push(l.double); }
  return { lanes: { coords: new Float32Array(out.coords), starts: new Uint32Array(out.starts), kinds: new Uint8Array(out.kinds), lift: new Float32Array(out.lift), double: new Uint8Array(out.double) }, spans, done };
}

const DECK = 24, STONE = 15, SIZE = 24;                // materials as worker.js numbers them, and the bytes of one packed corner
/// Takes the slabs of those low bridges out of the town's meshes (worker.js, `bridges`), now that the street runs on the
/// ground there: each deck, and the stone that hangs from its edges, whose corners stand where a deck's do.
export function unslab(chunks) {
  let gone = 0;
  for (const c of chunks) {
    const bytes = new Uint8Array(c.vertices), at = new Uint16Array(c.vertices), of = i => bytes[i * SIZE + 11], place = i => at[i * SIZE / 2] * 65536 + at[i * SIZE / 2 + 2], edge = new Set();
    for (let i = 0; i < bytes.length / SIZE; i++) if (of(i) === DECK) edge.add(place(i));
    if (!edge.size) continue;
    let n = 0;
    for (let t = 0; t < c.indices.length; t += 3) {
      const three = [c.indices[t], c.indices[t + 1], c.indices[t + 2]];
      if (three.every(i => of(i) === DECK || of(i) === STONE && edge.has(place(i)))) { gone++; three.fill(three[0]); }      // drawn as nothing: the places of the others in the list still hold
      for (const i of three) c.indices[n++] = i;
    }
  }
  return gone;
}

/// The streets as stations every two metres or so: [{ kind, group, points: [x, z, nx, nz, left, right] }]. `open` ends are drawn in by half a width.
export function stations({ coords, starts, kinds }, pick, yards = []) {
  const built = builtUp(pick, yards), ways = [], touch = new Map(), ends = new Map(), key = (x, z) => Math.round(x * 2) + ':' + Math.round(z * 2);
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

/// The square round a town's `area` that the map covers, as (x0, z0, 1 / width, 1 / depth), and how many texels it has a side.
export const MAP = 2048, mapBox = area => new Float32Array([area.minX - 120, area.minZ - 120, 1 / (area.maxX - area.minX + 240), 1 / (area.maxZ - area.minZ + 240)]);
/// The map: for each of `size` x `size` squares of `box` (x0, z0, 1 / width, 1 / depth), two bytes, the distance to the
/// edge of the nearest carriageway and of the nearest footpath. `list`: the streets as `stations` tells them.
export function roadMap(list, box, size) {
  const out = new Uint8Array(size * size * 2), sx = 1 / box[2] / size, sz = 1 / box[3] / size;
  const all = [new Float32Array(size * size).fill(FAR), new Float32Array(size * size).fill(FAR)], own = new Float32Array(size * size).fill(FAR);
  const groups = new Map(); for (const s of list) { const k = (s.kind ? 0 : 1e6) + s.group; (groups.get(k) || groups.set(k, []).get(k)).push(s); }
  for (const [k, ways] of groups) {
    const into = all[k >= 1e6 ? 1 : 0], seen = [];
    for (const { points: pts, open } of ways) for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1]; if (a[6] !== b[6]) continue;
      let [ax, az, nx, nz, al, ar] = a, [bx, bz, , , bl, br] = b, l = Math.hypot(bx - ax, bz - az); if (l < 0.01) continue;
      const dx = (bx - ax) / l, dz = (bz - az) / l, wide = Math.max(-al, ar, -bl, br) + REACH + 0.5, most = Math.max(ar - al, br - bl) / 2 + 1e-6;
      // an end that meets nothing of its own street is drawn in, so that its round head stops where the mapped line does
      const s0 = open[0] ? along(pts, i, 0) : 1e3, s1 = open[1] ? along(pts, i + 1, 1) : 1e3;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - wide - box[0]) / sx)), i1 = Math.min(size - 1, Math.ceil((Math.max(ax, bx) + wide - box[0]) / sx));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - wide - box[1]) / sz)), j1 = Math.min(size - 1, Math.ceil((Math.max(az, bz) + wide - box[1]) / sz));
      for (let j = j0; j <= j1; j++) for (let q = i0, at = j * size + i0; q <= i1; q++, at++) {
        const px = box[0] + (q + 0.5) * sx - ax, pz = box[1] + (j + 0.5) * sz - az, s = px * dx + pz * dz, out = s < 0 ? -s : s > l ? s - l : 0, best = most - out;
        if (best < -REACH || best <= own[at]) continue;                     // too far past its end, or the piece beside it is nearer: most of the box is
        const t = s <= 0 ? 0 : s >= l ? 1 : s / l, lo = al + (bl - al) * t, hi = ar + (br - ar) * t, h = (hi - lo) / 2;
        const past = Math.max(out, h * 0.9 - s0 - s, h * 0.9 - s1 - (l - s)), side = px * nx + pz * nz - (lo + hi) / 2, d = h - Math.sqrt(side * side + past * past);
        if (d < -REACH) continue;
        if (own[at] === FAR) seen.push(at); if (d > own[at]) own[at] = d;
      }
    }
    for (const at of seen) { into[at] = into[at] === FAR ? own[at] : blend(into[at], own[at], CORNER); own[at] = FAR; }
  }
  for (let i = 0; i < size * size; i++) { out[i * 2] = encode(all[0][i]); out[i * 2 + 1] = encode(all[1][i]); }
  return out;
}

/// Metres from station `i` to the end `e` of its street, counted no further than matters.
function along(pts, i, e) { let s = 0; for (let k = i, d = e ? 1 : -1; k + d >= 0 && k + d < pts.length && s < 9; k += d) s += Math.hypot(pts[k + d][0] - pts[k][0], pts[k + d][1] - pts[k][1]); return s; }
