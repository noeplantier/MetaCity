// Island Story: finding one's way through the town. The streets are those the viewer already has (OpenStreetMap, the same
// the traffic uses): they are tied together here into a network, and asked for the quickest way between two spots, for the
// drivers one calls (hail.js) and for the map (atlas.js). Nothing here knows of the page.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/// Metres per second in each class of street (see WIDTH in traffic.js); 0: not for this one. A lane one car wide is slow.
export const PACE = {
  moto: [0, 6.5, 9.5, 11, 12.5, 14, 14, 14, 0, 0, 0],
  car: [0, 4, 7.5, 9.5, 11.5, 13, 13, 13, 0, 0, 0],
  foot: [1.35, 1.35, 1.35, 1.35, 1.35, 1.35, 1.35, 1.35, 1.35, 1.35, 0],
};
/// Half the width of each class, a little over what roads.js lays.
const HALF = [0.9, 1.7, 2.5, 3.6, 4.5, 6.1, 6.6, 7.1, 2.75, 2, 2], CELL = 40;
const PULL = { moto: 1.7, car: 1.4 }, BRAKE = { moto: 2.3, car: 2.1 }, SIDEWAYS = { moto: 3, car: 2.3 };        // m/s²

/// A list of [cost, node] that gives back the cheapest first.
class Heap {
  constructor() { this.a = []; }
  push(v) { const a = this.a; let i = a.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= v[0]) break; a[i] = a[p]; i = p; } a[i] = v; }
  pop() {
    const a = this.a, top = a[0], v = a.pop();
    if (!a.length) return top;
    let i = 0;
    for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[c][0] >= v[0]) break; a[i] = a[c]; i = c; }
    a[i] = v;
    return top;
  }
}

export class Streets {
  /// `paths`: { points: [[x, z], ...], kind, lift } as in traffic.js. `rough(x, z)`: whether something stands on the road there.
  constructor(paths, rough = null) {
    this.rough = rough;
    this.nodes = [];                                       // [x, z, [edge, ...]]
    this.cells = new Map();
    const at = new Map(), put = ([x, z]) => { const k = Math.round(x) + ':' + Math.round(z); let i = at.get(k); if (i === undefined) { i = this.nodes.push([x, z, []]) - 1; at.set(k, i); } return i; };
    for (const p of paths) {
      if (p.lift || !(PACE.foot[p.kind] > 0)) continue;
      for (let i = 1; i < p.points.length; i++) {
        const a = put(p.points[i - 1]), b = put(p.points[i]);
        if (a === b) continue;
        const [ax, az] = this.nodes[a], [bx, bz] = this.nodes[b], e = { a, b, d: Math.hypot(bx - ax, bz - az), kind: p.kind, slow: null };
        this.nodes[a][2].push(e); this.nodes[b][2].push(e);
        for (let cx = Math.floor(Math.min(ax, bx) / CELL); cx <= Math.floor(Math.max(ax, bx) / CELL); cx++) for (let cz = Math.floor(Math.min(az, bz) / CELL); cz <= Math.floor(Math.max(az, bz) / CELL); cz++) {
          const k = cx * 10000 + cz; (this.cells.get(k) || this.cells.set(k, []).get(k)).push(e);
        }
      }
    }
    this.parts = {};
  }

  /// Which separate piece of the network each node belongs to, for `how`, and how long each piece is.
  part(how) {
    if (this.parts[how]) return this.parts[how];
    const of = new Int32Array(this.nodes.length).fill(-1), long = [];
    this.nodes.forEach((_, i) => {
      if (of[i] >= 0) return;
      let sum = 0; const queue = [i], n = long.length; of[i] = n;
      while (queue.length) { const k = queue.pop(); for (const e of this.nodes[k][2]) { if (!PACE[how][e.kind]) continue; sum += e.d / 2; const o = e.a === k ? e.b : e.a; if (of[o] < 0) { of[o] = n; queue.push(o); } } }
      long.push(sum);
    });
    return (this.parts[how] = { of, long });
  }

  /// The closest spot of a street to (x, z), one for each piece of the network worth going to: { x, z, d, e, t, part }.
  near(x, z, how = 'moto', reach = 240) {
    const { of, long } = this.part(how), best = new Map();
    for (let ring = 0; ring * CELL <= reach + CELL; ring++) {
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      for (let i = cx - ring; i <= cx + ring; i++) for (let j = cz - ring; j <= cz + ring; j++) {
        if (Math.max(Math.abs(i - cx), Math.abs(j - cz)) !== ring) continue;
        for (const e of this.cells.get(i * 10000 + j) || []) {
          const n = of[e.a];
          if (!PACE[how][e.kind] || long[n] < 600) continue;
          const [ax, az] = this.nodes[e.a], [bx, bz] = this.nodes[e.b], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (e.d * e.d || 1), 0, 1), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
          if (d <= reach && (!best.has(n) || d < best.get(n).d)) best.set(n, { x: px, z: pz, d, e, t, part: n });
        }
      }
      const found = [...best.values()]; if (found.length && ring * CELL > Math.min(...found.map(f => f.d)) + CELL * 2) break;
    }
    return [...best.values()].sort((a, b) => a.d - b.d);
  }

  /// Whether (x, z) is on a street of the network, or at its very edge: the edge itself, or null.
  on(x, z, how = 'moto', more = 0.6) {
    const { of, long } = this.part(how);
    for (const e of this.cells.get(Math.floor(x / CELL) * 10000 + Math.floor(z / CELL)) || []) {
      if (!PACE[how][e.kind] || long[of[e.a]] < 600) continue;
      const [ax, az] = this.nodes[e.a], [bx, bz] = this.nodes[e.b], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (e.d * e.d || 1), 0, 1);
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < HALF[e.kind] + more) return e;
    }
    return null;
  }

  /// Where someone at (x, z) meets the street on foot, going round the walls: { x, z, walk }, or null within `reach` metres.
  kerb(x, z, open, how = 'moto', reach = 90, cell = 1.5) {
    const seen = new Set(['0:0']);
    let ring = [[0, 0]];
    for (let walk = 0; ring.length && walk <= reach; walk += cell) {
      const next = [];
      for (const [i, j] of ring) {
        const px = x + i * cell, pz = z + j * cell;
        if (this.on(px, pz, how)) return { x: px, z: pz, walk };
        for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
          const key = a + ':' + b;
          if (!seen.has(key) && (seen.add(key), open(x + a * cell, z + b * cell))) next.push([a, b]);
        }
      }
      ring = next;
    }
    return null;
  }

  cost(e, how) {
    if (how === 'foot') return e.d / PACE.foot[e.kind];
    if (e.slow === null) {                                 // what stands on the road is gone round, if there is another way
      e.slow = 1;
      if (this.rough) { const [ax, az] = this.nodes[e.a], [bx, bz] = this.nodes[e.b], n = Math.max(1, Math.ceil(e.d / 3)); for (let i = 0; i <= n; i++) if (this.rough(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) { e.slow = 5; break; } }
    }
    return e.d / PACE[how][e.kind] * e.slow;
  }

  /// The quickest way: { points: [[x, z, kind], ...], length, from, to }, or null. It begins and ends at the closest spots
  /// of the streets; how far those are from what was asked is in from.d and to.d.
  route(from, to, how = 'moto') {
    const A = this.near(from.x, from.z, how), B = this.near(to.x, to.z, how);
    let pair = null, least = Infinity;
    for (const a of A) for (const b of B) if (a.part === b.part && a.d + b.d < least) { least = a.d + b.d; pair = [a, b]; }
    if (!pair) return null;
    const [a, b] = pair, N = this.nodes, cost = new Map(), back = new Map(), heap = new Heap(), done = new Set();
    const made = nodes => {
      const points = [[a.x, a.z, a.e.kind], ...nodes, [b.x, b.z, b.e.kind]].filter((p, i, all) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 0.05);
      let length = 0; for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
      return { points, length, from: a, to: b };
    };
    if (a.e === b.e) return made([]);
    const see = (n, c, by, e) => { if (c < (cost.get(n) ?? Infinity)) { cost.set(n, c); back.set(n, [by, e]); heap.push([c, n]); } };
    see(a.e.a, this.cost(a.e, how) * a.t, -1, a.e); see(a.e.b, this.cost(a.e, how) * (1 - a.t), -1, a.e);
    const ends = [[b.e.a, this.cost(b.e, how) * b.t], [b.e.b, this.cost(b.e, how) * (1 - b.t)]];
    let end = null, total = Infinity;
    while (heap.a.length) {
      const [c, n] = heap.pop();
      if (c >= total) break;
      if (done.has(n)) continue;
      done.add(n);
      for (const [node, more] of ends) if (node === n && c + more < total) { total = c + more; end = n; }
      for (const e of N[n][2]) if (PACE[how][e.kind]) { const o = e.a === n ? e.b : e.a; if (!done.has(o)) see(o, c + this.cost(e, how), n, e); }
    }
    if (end === null) return null;
    const nodes = [];
    for (let n = end; n >= 0; n = back.get(n)[0]) nodes.unshift([N[n][0], N[n][1], back.get(n)[1].kind]);
    return made(nodes);
  }
}

/// A way as it is driven: on the left, as in Bali, and cut into short steps with the speed one can hold at each: slower
/// before a corner, from a standstill and back to one. { p: [[x, z], ...], v: [m/s, ...], s: [m, ...], length, time }.
export function drivable(route, how = 'moto', { left = 1, step = 2, start = 0, end = 0 } = {}) {
  const raw = [], p = [], s = [0], v = [];
  for (let i = 1; i < route.points.length; i++) {
    const [ax, az] = route.points[i - 1], [bx, bz, kind] = route.points[i], d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(d / step));
    for (let k = i > 1 ? 1 : 0; k <= n; k++) raw.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n, kind]);
  }
  if (raw.length < 2) return null;
  // round the corners a little, then keep to one's side
  const soft = raw.map((q, i) => { let x = 0, z = 0, w = 0; for (let k = -2; k <= 2; k++) { const o = raw[clamp(i + k, 0, raw.length - 1)], f = 3 - Math.abs(k); x += o[0] * f; z += o[1] * f; w += f; } return [x / w, z / w, q[2]]; });
  soft.forEach((q, i) => {
    const a = soft[Math.max(0, i - 1)], b = soft[Math.min(soft.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, half = HALF[q[2]], off = left * Math.min(how === 'car' ? half - 1.35 : half * 0.5, 2.4);
    p.push([q[0] + (b[1] - a[1]) / l * off, q[1] - (b[0] - a[0]) / l * off, q[2]]);
  });
  for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  for (let i = 0; i < p.length; i++) {
    const a = p[Math.max(0, i - 2)], b = p[i], c = p[Math.min(p.length - 1, i + 2)], u = Math.atan2(b[0] - a[0], -(b[1] - a[1])), w = Math.atan2(c[0] - b[0], -(c[1] - b[1])), arc = (Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 2;
    const bend = a === b || b === c ? 0 : Math.abs(Math.atan2(Math.sin(w - u), Math.cos(w - u))) / (arc || 1);
    v.push(Math.min(PACE[how][b[2]] || 3, Math.max(2.2, Math.sqrt(SIDEWAYS[how] / (bend || 1e-6)))));
  }
  v[0] = Math.min(v[0], start); v[v.length - 1] = Math.min(v[v.length - 1], end);
  for (let i = v.length - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * BRAKE[how] * (s[i + 1] - s[i])));
  for (let i = 1; i < v.length; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * PULL[how] * (s[i] - s[i - 1])));
  let time = 0;
  for (let i = 1; i < v.length; i++) time += (s[i] - s[i - 1]) / Math.max(0.6, (v[i] + v[i - 1]) / 2);
  return { p: p.map(q => [q[0], q[1]]), v, s, length: s[s.length - 1], time };
}

/// The index of the last step of `line` at or before `at` metres.
export function indexAt(line, at, from = 0) { let i = Math.max(0, from); while (i + 1 < line.s.length && line.s[i + 1] <= at) i++; while (i > 0 && line.s[i] > at) i--; return i; }
/// Where one is `at` metres along: [x, z, speed allowed].
export function pointAt(line, at) {
  const a = clamp(at, 0, line.length), i = Math.min(line.p.length - 2, indexAt(line, a)), f = clamp((a - line.s[i]) / ((line.s[i + 1] - line.s[i]) || 1), 0, 1);
  return [0, 1].map(k => line.p[i][k] + (line.p[i + 1][k] - line.p[i][k]) * f).concat(line.v[i] + (line.v[i + 1] - line.v[i]) * f);
}

/// « 40 s », « 3 min »: how long, as one says it.
export const lasting = seconds => (seconds < 55 ? `${Math.max(5, Math.round(seconds / 5) * 5)} s` : `${Math.max(1, Math.round(seconds / 60))} min`);
export const metres = d => (d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`);
