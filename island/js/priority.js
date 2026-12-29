// Island Story: who gives way on the road. The traffic (traffic.js) keeps to its streets and behind the one ahead; near
// the visitor each driver also looks where they are going: at a crossing one of the two waits, a car left in the road is
// passed on the free side, nobody drives into someone on foot, and a street too narrow for two is taken in turn. Further
// away nobody would see it, and nothing is worked out. No chance in it: the same street plays out the same way.
//
// `cap(item, dt)` answers the most speed it may have now; `item.swerve` is how far it goes to the side of its line.

import { meet, touch } from './impact.js';
import { WIDTH, isPerson } from './traffic.js';

export const NEAR = 105, BRAKE = 3.2;                     // metres round the visitor; how hard a driver who saw it coming brakes
const CELL = 9, EVERY = 5, STEP = 1.3, SIDE = 0.14;       // metres of a cell; one look in so many steps; metres between two places looked at; elbow room
const PATIENCE = 5, THROUGH = 4;                         // seconds one waits for others on their way; then for how long one goes on whatever they do, so that no crossing ever jams
const STUCK = 14;                                         // the same for something left across the whole street, that is no one's to move
const ASIDE = [0.5, -0.5, 0.9, -0.9, 1.3, -1.3, 1.8, -1.8, 2.4, -2.4];
const NONE = [];

/// The place `far` metres further along the way of a vehicle, `off` metres to the side of its street's line, and into the
/// street it takes next: { x, z, hx, hz }. Null when its way ends before.
export function ahead(item, far, off) {
  let { path, dir } = item, s = item.s + dir * far;
  if (s < 0 || s > path.length) {
    if (!item.next) return null;
    const left = dir > 0 ? path.length - item.s : item.s; ({ path, dir } = item.next); s = path.at[item.next.i] + dir * (far - left);
    if (s < 0 || s > path.length) return null;
  }
  const { points, at } = path; let lo = 1, hi = points.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (at[mid] < s) lo = mid + 1; else hi = mid; }
  const a = points[lo - 1], b = points[lo], l = at[lo] - at[lo - 1] || 1, t = (s - at[lo - 1]) / l, hx = (b[0] - a[0]) / l * dir, hz = (b[1] - a[1]) / l * dir;
  return { x: a[0] + (b[0] - a[0]) * t - hz * off, z: a[1] + (b[1] - a[1]) * t + hx * off, hx, hz };
}

/// Whether `a` goes before `b` where their ways cross: the wider street first, then the heavier, then always the same one.
export const first = (a, b) => (a.path.kind - b.path.kind || (b.kind === 6) - (a.kind === 6) || b.n - a.n) > 0;

export class Priority {
  /// `world`: { at(): the visitor { x, z }, folk(x, z, r): people on foot [{ x, z }], fleet(): the story's vehicles as boxes,
  /// open(x, z): whether wheels may go there, siren(): an ambulance on its way { x, z, h } or null }.
  constructor(T, world) { this.T = T; this.world = world; this.turn = 0; this.cells = new Map(); this.wheels = NONE; this.afoot = NONE; this.all = []; this.from = [1e9, 1e9]; this.patience = PATIENCE; }

  /// Who is about, once a step. The list is made anew twice a second, the places every step.
  look(dt) {
    const { T } = this, { x, z } = this.world.at(); this.turn++; this.x = x; this.z = z; this.siren = this.world.siren?.() || null;
    if ((this.next = (this.next || 0) - dt) <= 0 || Math.abs(this.from[0] - x) + Math.abs(this.from[1] - z) > 10) {      // or the visitor is somewhere else all at once
      this.next = 0.5; this.from = [x, z]; const near = i => i.px !== undefined && !i.gone && Math.abs(i.px - x) < NEAR + 12 && Math.abs(i.pz - z) < NEAR + 12;
      const was = this.wheels; this.wheels = []; this.afoot = [];
      for (const i of T.items) if (!i.boat && !i.head && near(i)) { if (isPerson(i.kind)) this.afoot.push(i); else if (i.kind < 7) { this.wheels.push(i); i.minded = true; } } else if (i.minded === undefined) i.minded = false;
      for (const i of was) if (i.minded && !near(i)) { i.minded = false; i.room = Infinity; i.block = null; i.swerve = i.veer = 0; }
    }
    this.cells.clear(); this.all = []; let busy = 0;
    for (const i of this.wheels) {
      if (i.gone || i.free) continue;
      const b = i.box ||= { l: (i.half || [0.89, 0.36])[0], w: (i.half || [0.89, 0.36])[1] }; b.x = i.px; b.z = i.pz; b.hx = i.hx; b.hz = i.hz; b.v = i.cruise ? i.speed : 0; b.item = i; this.put(b); if (i.cruise) busy++;
    }
    this.patience = PATIENCE * Math.max(0.12, Math.min(1, 1.6 - busy / 40));             // the thicker the traffic, the sooner one goes
    for (const b of this.world.fleet()) this.put(b);
    for (const i of this.afoot) this.put(i.spotted ||= { r: 0.3, person: i }, i.px, i.pz);
    for (const p of this.world.folk(x, z, NEAR)) this.put({ r: 0.3, x: p.x, z: p.z, you: p.you });
  }

  put(b, x = b.x, z = b.z) {
    b.x = x; b.z = z; this.all.push(b); const key = Math.floor(x / CELL) * 65536 + Math.floor(z / CELL), l = this.cells.get(key);
    if (l) l.push(b); else this.cells.set(key, [b]);
  }

  /// The most speed `item` may have for the next moment, asked for whoever is `minded` (look). One look in five steps; between two of them it knows how far it has come.
  cap(item, dt) {
    if (!item.box || item.px === undefined || Math.abs(item.px - this.x) > NEAR || Math.abs(item.pz - this.z) > NEAR) return Infinity;
    if (item.room === undefined || (this.turn + item.n) % EVERY === 0) this.see(item, dt * EVERY); else if (item.room < 1e6) item.room -= item.speed * dt;
    if (item.veer !== item.swerve) { const most = Math.min(1.1, item.speed * 0.3) * dt, d = (item.veer || 0) - (item.swerve || 0); item.swerve = (item.swerve || 0) + Math.max(-most, Math.min(most, d)); }
    const slow = Math.abs((item.veer || 0) - (item.swerve || 0)) > 0.3 ? 2.2 : item.veer ? 3.6 : Infinity;                 // going round something is done slowly
    return Math.min(slow, item.room < 1e6 ? Math.sqrt(item.pace * item.pace + 2 * BRAKE * Math.max(0, item.room)) : Infinity);
  }

  /// Those who may come across the way of `item` in the next seconds: not whoever goes along with it.
  others(item) {
    this.moving = [];
    for (const b of this.all) if (!b.r && (b.v > 0.4 || b.item?.through > this.T.time) && b !== item.box && Math.abs(b.x - item.px) < 46 && Math.abs(b.z - item.pz) < 46) this.moving.push(b);
  }

  /// What is the first thing in the way within `reach` metres, going `off` metres to the side: { far, b, pace } or null.
  /// `goes`: it has waited long enough: whoever only stands about, or would come, does not count.
  way(item, off, reach, goes = false) {
    const { l, w } = item.box, { time } = this.T, v = Math.max(1.6, item.speed), me = this.me ||= { x: 0, z: 0, hx: 0, hz: 1, l: STEP / 2 + 0.05, w }, it = this.it ||= { x: 0, z: 0, hx: 0, hz: 1, l: 0, w: 0 };
    me.w = w + SIDE;
    for (let d = l + 0.35; d < reach + STEP; d += STEP) {
      const p = ahead(item, d, off); if (!p) return null;
      me.x = p.x; me.z = p.z; me.hx = p.hx; me.hz = p.hz;
      const i = Math.floor(p.x / CELL - 0.5), j = Math.floor(p.z / CELL - 0.5);
      for (let k = 0; k < 4; k++) {
        const list = this.cells.get((i + (k >> 1)) * 65536 + j + (k & 1)); if (!list) continue;
        for (const b of list) {
          if (b === item.box || goes && b.item?.cruise && b.v < 0.6) continue;
          if (b.r) { if (touch(me, b.x, b.z, b.r + 0.2)) return { far: d - l, b, pace: 0 }; continue; }
          const same = b.hx * p.hx + b.hz * p.hz;
          if (Math.abs(b.x - p.x) + Math.abs(b.z - p.z) < (b.l + 2) * 1.5 && meet(me, b)) return { far: d - l, b, pace: same > 0.6 ? b.v * same : 0 };
        }
      }
      if (goes || d > 22) continue;
      const t = Math.min(3, d / v);                                      // where the others will be by then
      for (const b of this.moving) {
        const turn = b.item?.through > time, u = turn ? Math.max(3, b.v) : b.v;        // one who has waited long enough is let in
        if (Math.abs(b.x - p.x) + Math.abs(b.z - p.z) > u * t + b.l + 6) continue;
        if (b.hx * p.hx + b.hz * p.hz > 0.6) continue;                   // the same way: one follows
        if (b.item && !turn && first(item, b.item)) continue;           // it waits for us
        if (b.item) { const q = ahead(b.item, u * t, b.item.off || 0); if (!q) continue; it.x = q.x; it.z = q.z; it.hx = q.hx; it.hz = q.hz; } else { it.x = b.x + b.hx * b.v * t; it.z = b.z + b.hz * b.v * t; it.hx = b.hx; it.hz = b.hz; }
        it.l = b.l + 0.5; it.w = b.w + 0.1;
        if (meet(me, it)) return { far: d - l, b, pace: 0, comes: true };
      }
    }
    return null;
  }

  see(item, dt) {
    const base = (item.off || 0) - (item.swerve || 0), v = item.speed, reach = v * v / (2 * BRAKE) + v * 0.5 + 3.2 + item.box.l, { time } = this.T;
    item.waits = v < 0.25 && item.block ? (item.waits || 0) + dt : v < 0.25 ? item.waits || 0 : 0;
    this.others(item);
    if (this.siren && this.pulls(item, dt)) return;
    if (item.waits > this.patience && (item.block?.item?.cruise || item.waits > STUCK && !item.block?.you)) { item.through = time + THROUGH; item.waits = 0; if (!item.block?.item?.cruise) { item.room = Infinity; item.block = null; item.freed = time + THROUGH; } }
    if (item.freed > time) return;
    const goes = item.through > time; let found = this.way(item, base + (item.veer || 0), reach + item.box.l, goes);
    // what stands there is passed, if the side is free; whoever only waits their turn is waited for
    const stands = found && !found.comes && !found.b.item?.cruise && (found.b.r ? item.waits > 1.6 : !(found.b.v > 0.3));
    if (stands) { const to = this.round(item, base, reach); if (to !== null) { item.veer = to; found = null; } }
    else if (!found && item.veer && !this.beside(item, base) && !this.way(item, base, reach + item.box.l + 3, goes)) item.veer = 0;                      // past it: back in line
    const { person } = found?.b || {}; if (person && item.waits > 0.6) {                     // whoever walks in the road steps to its edge
      const across = -(person.px - item.px) * item.hz + (person.pz - item.pz) * item.hx, push = (across < 0 ? -1 : 1) * 2.2 * dt;
      person.ox = (person.ox || 0) - item.hz * push; person.oz = (person.oz || 0) + item.hx * push;
    }
    if (!found) { item.room = Infinity; item.pace = 0; item.block = null; return; }
    item.room = found.far - (found.b.r ? 1.1 : stands ? 1.8 : 0.7); item.pace = found.pace; item.block = found.b;
  }

  /// An ambulance comes from behind, or towards one: to the edge of the road, and there one stops until it is past.
  pulls(item, dt) {
    if (!item.cruise) return false; const m = this.siren, fx = Math.sin(m.h), fz = -Math.cos(m.h), rx = item.px - m.x, rz = item.pz - m.z, along = rx * fx + rz * fz, across = -rx * fz + rz * fx;
    if (along < -4 || along > 38 || Math.abs(across) > 6 || Math.abs(item.hx * fx + item.hz * fz) < 0.6) return false;
    const base = (item.off || 0) - (item.swerve || 0), room = WIDTH[item.path.kind] / 2 + 0.25 - item.box.w - Math.abs(base), to = Math.sign(base || 1) * Math.max(0, Math.min(1, room));
    if (Math.abs(to) > 0.12 && item.veer !== to && !this.way(item, base + to, item.box.l + 5, true)) item.veer = to;
    item.room = 0; item.pace = Math.max(Math.abs((item.veer || 0) - (item.swerve || 0)) > 0.15 && along > 9 ? 2.2 : 0, item.speed - 3.4 * dt); item.block = null; item.waits = 0; return true;
  }

  /// Whether what one is passing is still beside one, where one would come back to.
  beside(item, off) {
    const p = ahead(item, 0, off), { l, w } = item.box; if (!p) return false;
    const me = { ...p, l: l + 1.1, w: w + SIDE };
    return this.all.some(b => b !== item.box && Math.abs(b.x - p.x) < 9 && Math.abs(b.z - p.z) < 9 && (b.r ? touch(me, b.x, b.z, b.r) : !(b.v > 0.3) && meet(me, b)));
  }

  /// How far to the side one can pass what stands ahead, with nobody coming; null when one cannot.
  round(item, base, reach) {
    const far = Math.max(reach, item.box.l * 2 + 9);
    for (const o of ASIDE) {
      if (Math.abs(base + o) > WIDTH[item.path.kind] / 2 + 0.5 || this.way(item, base + o, far, item.through > this.T.time)) continue;
      let clear = true;
      for (let d = item.box.l; clear && d < far; d += 1.6) {
        const p = ahead(item, d, base + o); if (!p) break;
        for (const s of [-1, 0, 1]) if (!this.world.open(p.x - p.hz * item.box.w * s, p.z + p.hx * item.box.w * s)) clear = false;
      }
      if (clear) return o;
    }
    return null;
  }
}
