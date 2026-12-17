// Vehicles and people, moved along the district's own streets: each city has its fleet and its
// side of the road. Boats find their way along its water.

import { Water } from './water.js';
import { getLookProfile } from './look.js';

export const KINDS = ['car', 'suv', 'van', 'taxi', 'decker', 'bus', 'scooter', 'person', 'walker', 'train', 'boat'];
const PERSON = KINDS.indexOf('person'), WALKER = KINDS.indexOf('walker');       // road vehicles come before
export const isPerson = kind => kind === PERSON || kind === WALKER;
// how close to the eye each kind is drawn in detail, in metres
const DETAIL = KINDS.map(kind => ({ person: 110, walker: 110, scooter: 130, train: 420, boat: 600 })[kind] || 190);
export const FLOATS = 9;       // x, y, z, scale, heading x, heading z, r, g, b

const WIDTH = [1.8, 3.8, 6.5, 8.5, 10.5, 13, 14, 15, 5.5, 4, 4];      // 10 is a railway
const BUSY = [0, 0.06, 0.3, 0.7, 0.9, 1, 1, 1, 0, 0, 0];              // share of traffic per road kind
const SPEED = [0, 3, 5, 7, 8, 9, 11, 13, 0, 0, 14];                   // metres per second
const RAILWAY = 10, CAR = 20.6;                                       // coach length with its coupling
const LIVERY = { tokyo: ['#8fc31f', '#f39800', '#00a7db'], paris: ['#0a9f8f'], newyork: ['#8b939c'],
                 london: ['#c4162a', '#1f4e9c'], denpasar: ['#1f6fd1'],
                 seoul: ['#00a84d', '#0052a4', '#ef7c1c'], busan: ['#f06a00', '#81bf48', '#217dcb'] };

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const PAINT = ['#f2f3f5', '#f2f3f5', '#e9eaec', '#c3c8cf', '#aeb3bb', '#14161b', '#1d2026', '#3a3f49', '#5a6270', '#1f4e8c',
               '#2d4f86', '#a3222a', '#8e2a2e', '#2e5d46'].map(hex);
const COATS = ['#23262e', '#39435a', '#5a5f6b', '#8a4a3c', '#c9c4b8', '#2f5d50', '#b03a3a', '#e0d8c8', '#2a4a7a', '#d3a23a'].map(hex);

/// Streets meet where their points coincide, at the same height.
const node = (p, path, i) => Math.round(p[0]) + ':' + Math.round(p[1]) + ':' + Math.round(path.lift ? path.lift[i] : 0);

function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Traffic {
  constructor(lanes, { city, districtId, ground, pois, water, level = 0, bounds, seed = 7 }) {
    this.city = city;
    this.heads = [];
    this.rules = getLookProfile(city, districtId).traffic;
    this.ground = ground;
    this.rnd = random(seed);
    this.paths = [];
    this.nodes = new Map();
    this.items = [];
    this.crowd = [];
    this.level = level;
    this.water = water && bounds ? new Water(water, bounds) : null;
    this.eye = [0, 1e5, 0];                   // until the camera says where it is, everything is far
    this.lastPlanes = null;
    this.lastBudget = 1;
    this.build(lanes);
    this.populate(pois || []);
    this.launch();
    const counts = KINDS.map(() => 0);
    for (const item of this.items) counts[item.kind]++;
    const list = count => ({ data: new Float32Array(count * FLOATS), count: 0 });
    this.lists = counts.map(count => ({ total: count, near: list(count), far: list(count) }));
    this.fill();
  }

  /// Boats on the open water, each city's own.
  launch() {
    if (!this.water) return;
    const jukung = this.city === 'denpasar', hulls = (this.rules.hulls || ['#2f5ea8']).map(hex), boat = KINDS.indexOf('boat');
    const most = this.rules.boatMax ?? (jukung ? 14 : 6), room = jukung ? 9 : 17;
    for (const [n, [x, z]] of this.water.moorings(most, room, this.rnd).entries()) {
      const a = this.rnd() * Math.PI * 2;
      this.items.push({ kind: boat, boat: true, x, z, dx: Math.cos(a), dz: Math.sin(a), scale: 1, room,
                        speed: (jukung ? 2.2 : 4) * (0.8 + this.rnd() * 0.4), rgb: hulls[n % hulls.length] });
    }
  }

  build(lanes) {
    const { coords, starts, kinds, lift, double } = lanes;
    for (let r = 0; r + 1 < starts.length; r++) {
      const points = [];
      for (let k = starts[r]; k < starts[r + 1]; k++) points.push([coords[k * 2], coords[k * 2 + 1]]);
      const at = [0];
      for (let i = 1; i < points.length; i++) {
        at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
      }
      if (at[at.length - 1] < 1) continue;
      const up = lift ? lift.subarray(starts[r], starts[r + 1]) : null;
      const path = { points, at, length: at[at.length - 1], kind: kinds[r], double: double && double[r],
                     lift: up && up.some(h => h > 0) ? up : null };
      this.paths.push(path);
      points.forEach((p, i) => {
        const key = node(p, path, i);
        if (!this.nodes.has(key)) this.nodes.set(key, []);
        this.nodes.get(key).push({ path, i });
      });
    }
  }

  /// A path chosen in proportion to its weight, and a point along it.
  sampler(weigh) {
    const sums = [];
    let total = 0;
    for (const path of this.paths) { total += weigh(path); sums.push(total); }
    return { total, pick: () => {
      const goal = this.rnd() * total;
      let low = 0, high = sums.length - 1;
      while (low < high) { const mid = (low + high) >> 1; if (sums[mid] < goal) low = mid + 1; else high = mid; }
      return this.paths[low];
    } };
  }

  populate(pois) {
    const { rnd, rules } = this;
    const choose = () => {
      let roll = rnd();
      for (const [name, share] of Object.entries(rules.mix)) { roll -= share; if (roll <= 0) return KINDS.indexOf(name); }
      return 0;
    };
    const tint = kind => {
      const name = KINDS[kind];
      if (name === 'taxi') return hex(rules.taxi[Math.floor(rnd() * rules.taxi.length)]);
      if (name === 'bus' || name === 'decker') return hex(rules.bus[Math.floor(rnd() * rules.bus.length)]);
      return PAINT[Math.floor(rnd() * PAINT.length)];
    };

    const moving = this.sampler(p => p.length * BUSY[p.kind]);
    const count = moving.total ? Math.min(1200, Math.round(moving.total / rules.spacing)) : 0;
    for (let n = 0; n < count; n++) {
      const path = moving.pick();
      let kind = choose();
      if ((KINDS[kind] === 'bus' || KINDS[kind] === 'decker') && path.kind < 3) kind = 0;
      const scale = KINDS[kind] === 'scooter' ? 0.96 + rnd() * 0.08 : 1;        // riders differ
      this.items.push({ kind, path, s: rnd() * path.length, dir: rnd() < 0.5 ? 1 : -1, seg: 1, scale,
                        speed: SPEED[path.kind] * (0.8 + rnd() * 0.4), side: 0, rgb: tint(kind) });
    }
    // parked along the quiet streets
    const quiet = this.sampler(p => p.kind === 2 && !p.lift ? p.length : 0);
    const parked = quiet.total ? Math.min(600, Math.round(quiet.total / 38)) : 0;
    for (let n = 0; n < parked; n++) {
      const path = quiet.pick();
      let kind = choose();
      if (KINDS[kind] === 'bus' || KINDS[kind] === 'decker' || KINDS[kind] === 'taxi') kind = 0;
      this.items.push({ kind, path, s: rnd() * path.length, dir: rnd() < 0.5 ? 1 : -1, seg: 1, scale: 1,
                        speed: 0, side: (WIDTH[2] / 2 - 1) * (rnd() < 0.5 ? 1 : -1), rgb: tint(kind) });
    }

    const near = path => {
      const [x, z] = path.points[path.points.length >> 1];
      let best = Infinity;
      for (const p of pois) best = Math.min(best, Math.hypot(p.x - x, p.z - z));
      return best < 90 ? 4 : best < 220 ? 2 : 1;
    };
    const walked = this.sampler(p => p.lift ? 0
      : p.length * (p.kind === 8 ? 3 : p.kind === 0 ? 0.8 : p.kind >= 2 && p.kind <= 5 ? 0.6 : 0) * near(p));
    const people = walked.total ? Math.min(900, Math.round(walked.total / 45 * (rules.pedestrianScale ?? 1))) : 0;
    const either = () => rnd() < 0.45 ? WALKER : PERSON;
    for (let n = 0; n < people; n++) {
      const path = walked.pick();
      const beside = path.kind >= 2 && path.kind <= 5 ? (WIDTH[path.kind] / 2 + 1.5) * (rnd() < 0.5 ? 1 : -1)
        : (rnd() - 0.5) * WIDTH[path.kind] * 0.8;
      this.items.push({ kind: either(), path, s: rnd() * path.length, dir: rnd() < 0.5 ? 1 : -1, seg: 1,
                        scale: 0.92 + rnd() * 0.16, speed: 0.9 + rnd() * 0.6, side: beside,
                        rgb: COATS[Math.floor(rnd() * COATS.length)] });
    }
    this.trains();
    // the scramble crossing is never empty
    const scramble = pois.find(p => /scramble crossing/i.test(p.name));
    if (scramble) {
      for (let n = 0; n < 160; n++) {
        const a = rnd() * Math.PI * 2, b = a + Math.PI + (rnd() - 0.5) * 1.6, r = 12 + rnd() * 14;
        const item = { kind: either(), scale: 0.92 + rnd() * 0.16, speed: 0.9 + rnd() * 0.5, t: rnd(), dir: 1,
                       from: [scramble.x + Math.cos(a) * r, scramble.z + Math.sin(a) * r],
                       to: [scramble.x + Math.cos(b) * r, scramble.z + Math.sin(b) * r],
                       rgb: COATS[Math.floor(rnd() * COATS.length)] };
        this.items.push(item);
        this.crowd.push(item);
      }
    }
  }

  /// Trains shuttle along the longer viaducts, coach behind coach.
  trains() {
    const colours = (LIVERY[this.city] || LIVERY.tokyo).map(hex), train = KINDS.indexOf('train');
    let shown = 0;
    for (const path of this.paths) {
      if (path.kind !== RAILWAY || path.length < 170) continue;
      const cars = Math.min(8, Math.floor(path.length * 0.6 / CAR));
      if (cars < 3) continue;
      const rgb = colours[shown % colours.length];
      for (let n = 0; n < Math.max(1, Math.floor(path.length / 800)) && shown < 14; n++, shown++) {
        const length = (cars - 1) * CAR;
        const head = { path, s: length + this.rnd() * (path.length - length), dir: 1, speed: SPEED[RAILWAY], length };
        this.heads.push(head);
        for (let k = 0; k < cars; k++) {
          this.items.push({ kind: train, path, head, behind: k * CAR, s: 0, dir: 1, seg: 1, scale: 1, speed: 0, side: 0, rgb });
        }
      }
    }
  }

  /// At the end of a street, take another one through the same junction, or turn back.
  turn(item, end) {
    const key = node(item.path.points[end], item.path, end);
    const options = [];
    for (const { path, i } of this.nodes.get(key) || []) {
      if (path === item.path || (item.kind < PERSON && !BUSY[path.kind])) continue;
      if (i < path.points.length - 1) options.push({ path, i, dir: 1 });
      if (i > 0) options.push({ path, i, dir: -1 });
    }
    if (!options.length) { item.dir = -item.dir; return; }
    const next = options[Math.floor(this.rnd() * options.length)];
    item.path = next.path;
    item.dir = next.dir;
    item.s = next.path.at[next.i];
    item.seg = Math.max(1, next.i);
    if (item.kind < PERSON) item.speed = SPEED[next.path.kind] * (0.8 + this.rnd() * 0.4);
  }

  step(dt, planes = this.lastPlanes, budget = this.lastBudget) {
    for (const head of this.heads) {
      head.s += head.dir * head.speed * dt;
      // at the end of the line the last coach becomes the first
      if (head.dir > 0 && head.s >= head.path.length) { head.s = head.path.length - head.length; head.dir = -1; }
      else if (head.dir < 0 && head.s <= 0) { head.s = head.length; head.dir = 1; }
    }
    for (const item of this.items) {
      if (item.boat) { this.water.sail(item, dt); continue; }
      if (item.from) {
        const l = Math.hypot(item.to[0] - item.from[0], item.to[1] - item.from[1]);
        item.t += dt * item.speed / l;
        if (item.t > 1) { item.t -= 1; [item.from, item.to] = [item.to, item.from]; }
        continue;
      }
      if (!item.speed) continue;
      item.s += item.dir * item.speed * dt;
      if (item.s > item.path.length) { item.s = item.path.length; this.turn(item, item.path.points.length - 1); }
      else if (item.s < 0) { item.s = 0; this.turn(item, 0); }
    }
    this.fill(planes, budget);
  }

  /// Writes every instance into its kind's near or far list, as seen from `this.eye`.
  /// Applies frustum culling and caps road vehicles to <= 40 near / <= 80 far (scaled by `budget`).
  fill(planes = null, budget = 1) {
    this.lastPlanes = planes;
    this.lastBudget = budget;
    for (const list of this.lists) list.near.count = list.far.count = 0;
    const side = this.rules.left ? -1 : 1, [ex, ey, ez] = this.eye;
    this.filledAt = [ex, ey, ez];
    const maxNearVeh = Math.max(8, Math.round(40 * budget));
    const maxFarVeh = Math.max(16, Math.round(80 * budget));
    const maxNearWalk = Math.max(8, Math.round(40 * budget));
    const maxFarWalk = Math.max(12, Math.round(60 * budget));
    const nearVeh = [], farVeh = [], nearWalk = [], farWalk = [];

    for (const item of this.items) {
      let x, z, dx, dz, y;
      if (item.boat) {
        ({ x, z, dx, dz } = item);
        y = this.level;
      } else if (item.from) {
        dx = item.to[0] - item.from[0]; dz = item.to[1] - item.from[1];
        x = item.from[0] + dx * item.t; z = item.from[1] + dz * item.t;
        const l = Math.hypot(dx, dz) || 1;
        dx /= l; dz /= l;
        y = this.ground ? this.ground(x, z) : 0;
      } else {
        const { points, at, lift } = item.path;
        if (item.head) { item.s = item.head.s - item.head.dir * item.behind; item.dir = item.head.dir; }
        let i = Math.min(item.seg, points.length - 1);
        while (i > 1 && at[i - 1] > item.s) i--;
        while (i < points.length - 1 && at[i] < item.s) i++;
        item.seg = i;
        const a = points[i - 1], b = points[i], l = at[i] - at[i - 1] || 1;
        const t = Math.max(0, Math.min(1, (item.s - at[i - 1]) / l));
        dx = (b[0] - a[0]) / l * item.dir; dz = (b[1] - a[1]) / l * item.dir;
        x = a[0] + (b[0] - a[0]) * t; z = a[1] + (b[1] - a[1]) * t;
        const up = lift ? lift[i - 1] + (lift[i] - lift[i - 1]) * t : 0;
        const off = item.head ? (item.path.double ? side * 1.9 : 0)
          : isPerson(item.kind) || !item.speed ? item.side : side * WIDTH[item.path.kind] * (KINDS[item.kind] === 'scooter' ? 0.3 : 0.23);
        x -= dz * off; z += dx * off;
        y = (this.ground ? this.ground(x, z) : 0) + up;
      }

      if (planes) {
        let out = false;
        for (let p = 0; p < planes.length; p++) {
          const pl = planes[p];
          if (pl[0] * x + pl[1] * y + pl[2] * z + pl[3] < -14) { out = true; break; }
        }
        if (out) continue;
      }

      const d2 = (x - ex) ** 2 + (y - ey) ** 2 + (z - ez) ** 2;
      const reach = DETAIL[item.kind];
      const rec = { item, x, y, z, dx, dz, d2 };
      if (isPerson(item.kind)) {
        if (d2 < reach * reach) nearWalk.push(rec);
        else if (d2 < 260 * 260) farWalk.push(rec);
      } else {
        if (d2 < reach * reach) nearVeh.push(rec);
        else farVeh.push(rec);
      }
    }

    const byDist = (a, b) => a.d2 - b.d2;
    if (nearVeh.length > maxNearVeh) nearVeh.sort(byDist);
    if (farVeh.length > maxFarVeh) farVeh.sort(byDist);
    if (nearWalk.length > maxNearWalk) nearWalk.sort(byDist);
    if (farWalk.length > maxFarWalk) farWalk.sort(byDist);

    const emit = (rec, near) => {
      const pair = this.lists[rec.item.kind];
      const list = near ? pair.near : pair.far;
      const d = list.data, o = list.count++ * FLOATS;
      d[o] = rec.x; d[o + 1] = rec.y; d[o + 2] = rec.z; d[o + 3] = rec.item.scale;
      d[o + 4] = rec.dx; d[o + 5] = rec.dz; d[o + 6] = rec.item.rgb[0]; d[o + 7] = rec.item.rgb[1]; d[o + 8] = rec.item.rgb[2];
    };
    for (let i = 0; i < Math.min(nearVeh.length, maxNearVeh); i++) emit(nearVeh[i], true);
    for (let i = 0; i < Math.min(farVeh.length, maxFarVeh); i++) emit(farVeh[i], false);
    for (let i = 0; i < Math.min(nearWalk.length, maxNearWalk); i++) emit(nearWalk[i], true);
    for (let i = 0; i < Math.min(farWalk.length, maxFarWalk); i++) emit(farWalk[i], false);
  }
}
