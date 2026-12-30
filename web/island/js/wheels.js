// Island Story: what a vehicle can run into, seen from above. Its own footprint, a rectangle on the ground, against the
// outlines of the houses, and against whatever stands between the hubs and the roof: walls, trunks, posts, stalls, other
// vehicles. Nothing else counts: not a kerb or a slab one rolls over, not a canopy one passes under, not the box somebody
// drew round a thing, not water. So what stops a vehicle is always something one sees.
// `hits` lists what a footprint stands in; `glide` moves a vehicle and lets it slide along what it meets.

import { MASS, box, meet, touch } from './impact.js';

export const SILL = 0.24, ROOF = 1.35;                   // metres: what is lower one rolls over, what hangs higher one passes under
const CELL = 12, KEEP = 500, SKIN = 0.004, MOST = 0.45;  // metres; cells remembered; what is left between two things; and the most one is moved out of something at a time
const NONE = [];

export class Wheels {
  constructor(story, drive) { this.story = story; this.drive = drive; this.cells = new Map(); this.told = null; }

  forget() { this.cells.clear(); }

  /// What stands still in the cell of (x, z) and reaches into it: { b: a box } or { x, z, r }, with `what` it is.
  near(x, z) {
    const { own } = this.story.obstacles; if (own && this.own !== own.length) { this.own = own.length; this.cells.clear(); }       // the places' own models have come
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL), key = i * 100000 + j, known = this.cells.get(key); if (known) return known;
    const { w, obstacles } = this.story, mx = (i + 0.5) * CELL, mz = (j + 0.5) * CELL, reach = CELL * 0.71 + 0.2, list = [];
    const pick = w.streets?.pick;
    w.eachRing?.(mx, mz, reach + 3, (c, from, to, k) => {
      if (pick && !(pick.heights[k] > 0) || to - from < 3) return;                       // a walled yard: its walls stand there by themselves
      if (pick && pick.bases[k] > w.ground(c[from * 2], c[from * 2 + 1]) + ROOF) return;    // a floor on stilts
      let area = 0; for (let a = to - 1, b = from; b < to; a = b++) area += c[a * 2] * c[b * 2 + 1] - c[b * 2] * c[a * 2 + 1];
      for (let a = to - 1, b = from; b < to; a = b++) {
        const ax = c[a * 2], az = c[a * 2 + 1], bx = c[b * 2], bz = c[b * 2 + 1], l = Math.hypot(bx - ax, bz - az); if (l < 0.05) continue;
        const t = Math.max(0, Math.min(1, ((mx - ax) * (bx - ax) + (mz - az) * (bz - az)) / (l * l))); if (Math.hypot(ax + (bx - ax) * t - mx, az + (bz - az) * t - mz) > reach) continue;
        const hx = (bx - ax) / l, hz = (bz - az) / l, s = area > 0 ? 1 : -1;
        list.push({ what: 'house', key: `h${b3(ax)},${b3(az)},${b3(bx)}`, nx: hz * s, nz: -hx * s, b: { x: (ax + bx) / 2, z: (az + bz) / 2, hx, hz, l: l / 2, w: 0.02 } });
      }
    });
    const seen = new Set();
    for (const [dx, dz] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) for (const o of obstacles.near?.(mx + dx * CELL * 0.49, mz + dz * CELL * 0.49) || NONE) {
      if (seen.has(o) || o.leaves) continue; seen.add(o);
      const at = w.ground(o.x, o.z); if (o.y + o.top <= at + SILL || o.y >= at + ROOF) continue;
      if (Math.hypot(o.x - mx, o.z - mz) > reach + (o.r || Math.hypot(o.hw, o.hd))) continue;
      const key = `t${b3(o.x)},${b3(o.z)},${b3(o.r || o.hw)}`; list.push(o.r ? { what: 'thing', key, x: o.x, z: o.z, r: o.r } : { what: 'thing', key, b: { x: o.x, z: o.z, hx: o.ux, hz: o.uz, l: o.hw, w: o.hd } });
    }
    if (this.cells.size > KEEP) this.cells.clear();
    this.cells.set(key, list); return list;
  }

  /// The other vehicles about: those that roll by, those left somewhere, those parked.
  others(x, z) {
    const { drive } = this, out = [], close = m => Math.abs(m.x - x) < 8 && Math.abs(m.z - z) < 8;
    for (const b of drive.rolling) if (close(b)) out.push({ what: 'traffic', key: b, b });
    for (const v of drive.fleet.values()) if (v !== drive.riding && close(v.m)) out.push({ what: 'vehicle', key: v, b: drive.boxOf(v.m) });
    for (const lot of drive.lots) { const { item } = lot; if (!item.free && !drive.fleet.has(lot.id) && item.px !== undefined && Math.abs(item.px - x) < 8 && Math.abs(item.pz - z) < 8 && !item.box) out.push({ what: 'vehicle', key: lot, b: drive.boxOf(drive.lotMachine(lot)) }); }
    out.push(...this.story.city?.lots?.boxes(x, z) || []);          // a barrier that is down (lots.js)
    return out;
  }

  /// All that the footprint [half length, half width] stands in at (x, z), looking along `h`: { what, nx, nz: the way out, deep, o }.
  hits(x, z, h, [l, w], others = this.others(x, z)) {
    const me = box(x, z, h, [l, w]), s = me.hx * l, c = me.hz * l, out = [], cells = new Set([this.near(x, z), this.near(x + s, z + c), this.near(x - s, z - c)]), done = new Set();
    const far = Math.hypot(l, w), put = (o, hit) => { if (hit && hit.deep > SKIN) out.push({ what: o.what, o, ...hit }); };
    const test = o => {
      if (o.r) { const dx = o.x - x, dz = o.z - z; if (dx * dx + dz * dz < (far + o.r) ** 2) { const t = touch(me, o.x, o.z, o.r); if (t) put(o, { deep: t.deep, nx: -t.nx, nz: -t.nz }); } return; }
      const { b } = o; if (Math.abs(b.x - x) > far + b.l + b.w || Math.abs(b.z - z) > far + b.l + b.w) return;
      const hit = meet(me, b); if (!hit) return;
      if (o.nx !== undefined) {                           // a wall has an outside: one comes out on that side, whichever is nearer
        const along = Math.abs((x - b.x) * b.hx + (z - b.z) * b.hz) < b.l, away = (x - b.x) * o.nx + (z - b.z) * o.nz;
        if (along && away > -0.6 && hit.nx * o.nx + hit.nz * o.nz < 0.9) { const span = Math.abs(me.hx * o.nx + me.hz * o.nz) * l + Math.abs(-me.hz * o.nx + me.hx * o.nz) * w; put(o, { deep: span + b.w - away, nx: o.nx, nz: o.nz }); return; }
      }
      put(o, hit);
    };
    for (const list of cells) for (const o of list) if (!done.has(o.key)) { done.add(o.key); test(o); }
    for (const o of others) test(o);
    return out;
  }

  /// The outlines of what counts here, for the eye (the collision overlay): lines on the ground, [[x, z], …] with their kind.
  outlines(x, z, r = 26) {
    const out = [], ring = b => [[1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]].map(([a, c]) => [b.x + b.hx * b.l * a - b.hz * b.w * c, b.z + b.hz * b.l * a + b.hx * b.w * c]), seen = new Set();
    for (let i = -r; i <= r; i += CELL) for (let j = -r; j <= r; j += CELL) for (const o of this.near(x + i, z + j)) if (!seen.has(o)) { seen.add(o); out.push([o.what, o.r ? Array.from({ length: 13 }, (_, k) => [o.x + Math.cos(k * Math.PI / 6) * o.r, o.z + Math.sin(k * Math.PI / 6) * o.r]) : ring(o.b)]); }
    for (const o of this.others(x, z)) out.push([o.what, ring(o.b)]);
    return out;
  }
}
const b3 = v => Math.round(v * 1000);

/// Moves `m` to (x, z, h), or as far as what stands there lets it: it is set back out of it, keeps the speed it has along
/// it and turns to lie along it. What it already stood in may be left. `m.struck` keeps the hardest knock until someone reads it.
export function glide(m, x, z, h, env) {
  let hits = env.hits(m, x, z, h); if (!hits.length) { m.x = x; m.z = z; m.h = h; return; }
  const was = new Map(env.hits(m, m.x, m.z, m.h).map(c => [c.o.key, c.deep])), stands = c => c.deep > (was.get(c.o.key) ?? 0) + 1e-3 && (!was.has(c.o.key) || c.deep > 0.02);
  const s0 = Math.sin(m.h), c0 = -Math.cos(m.h), v = m.v; let worst = null, hard = 0, moved = 0;
  for (let k = 0; k < 6; k++) {
    const c = hits.filter(stands).sort((a, b) => b.deep - a.deep)[0]; if (!c) break;
    const into = -(s0 * v * c.nx + c0 * v * c.nz); if (into > hard || !worst) { hard = Math.max(hard, into); worst = c; }
    const by = Math.min(c.deep, MOST) + SKIN / 2; x += c.nx * by; z += c.nz * by; moved += by; if (moved > MOST * 1.6) break;
    hits = env.hits(m, x, z, h);
  }
  if (!worst) { m.x = x; m.z = z; m.h = h; return; }       // only leaving what it stood in
  const free = !hits.some(stands), along = s0 * worst.nx + c0 * worst.nz, side = s0 * worst.nz - c0 * worst.nx;
  if (free) { m.x = x; m.z = z; m.h = h; }
  if (hard > 0.6) m.hit = hard;
  const { nx, nz, o } = worst;
  if (hard > 0.5 && (!m.struck || hard > m.struck.hard)) m.struck = { hard, v, at: [x - nx * 0.5, z - nz * 0.5], vx: s0 * v, vz: c0 * v, it: { nx, nz, vx: o.b?.v ? o.b.hx * o.b.v : 0, vz: o.b?.v ? o.b.hz * o.b.v : 0, kilos: ['traffic', 'vehicle', 'barrier'].includes(worst.what) ? o.b.m || MASS.car : MASS.wall, item: o.b?.item, b: o.b } };
  m.knock = Math.max(m.knock || 0, m.hit);
  if (Math.abs(along) > 0.8 || !free) {                    // straight into it: a fifth of the speed comes back, and the throttle is cut for a moment so that nothing shivers
    m.v = hard > 1.2 ? -v * 0.2 : 0; m.stun = Math.max(m.stun, hard > 1.2 ? 0.25 : 0.12); return;
  }
  m.v = v * (1 - along * along) * 0.995;                   // at a slant: on along it, and round to lie along it
  const turn = Math.sign(side || 1) * -Math.sign(along || 1) * Math.min(0.03, Math.abs(along) * 0.12);
  if (free && !env.hits(m, x, z, h + turn).some(stands)) m.h = h + turn;
}
