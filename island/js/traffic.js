// Vehicles and people, moved along the district's own streets: each city has its fleet and its
// side of the road. Boats find their way along its water.

import { Water } from './water.js';
import { getLookProfile } from './look.js';
import { ahead as onward } from './priority.js';

export const KINDS = ['car', 'suv', 'van', 'taxi', 'decker', 'bus', 'scooter', 'person', 'walker', 'train', 'boat', 'lamp'];
const PERSON = KINDS.indexOf('person'), WALKER = KINDS.indexOf('walker'), SCOOTER = KINDS.indexOf('scooter');       // road vehicles come before
const LAMP = KINDS.indexOf('lamp');                                             // the lit lens of a signal, not a mover
export const isPerson = kind => kind === PERSON || kind === WALKER;
// how close to the eye each kind is drawn in detail, in metres
const DETAIL = KINDS.map(kind => ({ person: 110, walker: 110, scooter: 130, train: 420, boat: 600 })[kind] || 190);
export const FLOATS = 9;       // x, y, z, scale, heading x, heading z, r, g, b
/// How many of each the streets have, against what their length calls for: the Island Story's towns each have their own.
export const DENSITY = { vehicles: 1, parked: 1, people: 1 };

export const WIDTH = [1.8, 3.8, 6.5, 8.5, 10.5, 13, 14, 15, 5.5, 4, 4];      // 10 is a railway
const UTURN = -0.8;                                                      // sharper than this, one turns round
const BUSY = [0, 0.06, 0.3, 0.7, 0.9, 1, 1, 1, 0, 0, 0];              // share of traffic per road kind
const SPEED = [0, 3, 5, 7, 8, 9, 11, 13, 0, 0, 14];                   // metres per second
const RAILWAY = 10, CAR = 20.6;                                       // coach length with its coupling
const LAG = 0.3;                                                     // seconds before a driver who sees somebody step out touches the brakes
const LENGTH = [4.5, 4.5, 4.8, 4.6, 10.4, 10.8, 1.8];                 // road vehicles, bumper to bumper
const GIRTH = [0.92, 0.98, 1, 0.92, 1.28, 1.28, 0.38];                 // and half their width
// A signal: one street in two has green at a time, with amber and a moment of red for all between.
const GREEN = 11, AMBER = 3, CLEAR = 2, HALF = GREEN + AMBER + CLEAR, CYCLE = HALF * 2;
const LENS = [[1, 0.13, 0.1], [1, 0.72, 0.1], [0.2, 1, 0.55]];        // red, amber, green
const LIT = [2, 1, 0];                                                // the lens that shows for green, amber, red
const phase = (t, axis) => { const at = (t + CYCLE - axis * HALF) % CYCLE; return at < GREEN ? 0 : at < GREEN + AMBER ? 1 : 2; };
const LIVERY = { tokyo: ['#8fc31f', '#f39800', '#00a7db'], paris: ['#0a9f8f'], newyork: ['#8b939c'],
                 london: ['#c4162a', '#1f4e9c'], denpasar: ['#1f6fd1'],
                 seoul: ['#00a84d', '#0052a4', '#ef7c1c'], busan: ['#f06a00', '#81bf48', '#217dcb'] };

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const PAINT = ['#f2f3f5', '#f2f3f5', '#e9eaec', '#c3c8cf', '#aeb3bb', '#14161b', '#1d2026', '#3a3f49', '#5a6270', '#1f4e8c',
               '#2d4f86', '#a3222a', '#8e2a2e', '#2e5d46'].map(hex);
const COATS = ['#23262e', '#39435a', '#5a5f6b', '#8a4a3c', '#c9c4b8', '#2f5d50', '#b03a3a', '#e0d8c8', '#2a4a7a', '#d3a23a'].map(hex);

const byPlace = (a, b) => a.s - b.s;
const HANDS = 0.16, BENDS = [4, 8, 13];                   // seconds the wheel lags behind what the driver wants; metres ahead a bend is looked for

/// The point `s` metres along a street.
function along(path, s) {
  const { points, at } = path;
  let i = 1;
  while (i < points.length - 1 && at[i] < s) i++;
  const t = Math.max(0, Math.min(1, (s - at[i - 1]) / (at[i] - at[i - 1] || 1))), a = points[i - 1], b = points[i];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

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

/// One vehicle, passer-by or boat. All that is ever written on it is there from the start, by name and in one order: when each
/// grew its fields in an order of its own, every loop over them was slower. Something new to remember about one goes here too.
class Mover {
  constructor(o) {
    this.kind = o.kind; this.path = o.path; this.s = o.s; this.dir = o.dir; this.seg = o.seg; this.scale = o.scale; this.speed = o.speed; this.cruise = o.cruise; this.side = o.side; this.rgb = o.rgb;
    this.lo = o.lo; this.hi = o.hi; this.hot = o.hot; this.place = o.place; this.boat = o.boat; this.x = o.x; this.z = o.z; this.dx = o.dx; this.dz = o.dz; this.room = o.room;
    this.next = this.spot = this.gone = this.free = this.dead = undefined;                                                    // where it goes, or stands, or that it is somebody's
    this.px = this.py = this.pz = this.hx = this.hz = this.aside = this.wanted = this.looked = this.off = this.ox = this.oz = undefined;        // where it was drawn, and why there
    this.wait = this.hold = this.waited = this.kept = this.saw = this.stood = this.tries = this.slips = undefined;              // what it waits for
    this.minded = this.pace = this.block = this.waits = this.through = this.freed = this.veer = this.swerve = this.towed = this.box = this.spotted = undefined;      // among the others (priority.js)
    this.look = this.n = this.half = this.seenH = this.turned = this.lean = this.clock = this.kept_at = this.pinch = undefined;                                         // how it is drawn (riding.js, rides.js)
  }
}

export class Traffic {
  constructor(lanes, { city, districtId, ground, pois, water, level = 0, bounds, seed = 7, signals, density, ranked = false, near = null, sheet = null }) {
    this.city = city;
    this.density = { ...DENSITY, ...density }; this.ranked = ranked;
    this.near = near;                         // a box: nobody is about in the streets that keep out of it, seen from too far to tell
    this.sheet = sheet;                       // the town's own part of a ground that goes on into the country: as many are about there as without the country
    this.heads = [];
    this.rules = getLookProfile(city, districtId).traffic;
    this.ground = ground;
    this.rnd = random(seed);
    this.paths = [];
    this.nodes = new Map();
    this.items = [];
    this.crowd = [];
    this.time = 0;                            // seconds the signals have run
    this.lights = new Map();                  // junction -> its signals
    this.signs = [];
    this.touched = [];
    this.close = [];                          // the road vehicles drawn in detail this time
    this.level = level;
    this.water = water && bounds ? new Water(water, bounds) : null;
    this.eye = [0, 1e5, 0];                   // until the camera says where it is, everything is far
    this.lastPlanes = null;
    this.lastBudget = 1;
    this.signalise(signals);
    this.build(lanes);
    this.halves();
    this.populate(pois || []);
    this.sort();
    this.launch();
    const counts = KINDS.map(() => 0);
    for (const item of this.items) counts[item.kind]++;
    counts[LAMP] = this.signs.length;
    const list = count => ({ data: new Float32Array(count * FLOATS), count: 0 });
    this.lists = counts.map(count => ({ total: count, near: list(count), far: list(count) }));
    this.fill();
  }

  /// Boats on the open water, each city's own.
  launch() {
    if (!this.water) return;
    const jukung = this.city === 'denpasar', hulls = (this.rules.hulls || ['#2f5ea8']).map(hex), boat = KINDS.indexOf('boat');
    const most = this.rules.boatMax ?? (jukung ? 14 : 6), room = jukung ? 9 : 17;
    for (const [n, [x, z]] of this.water.moorings(most, room, this.rnd, this.near).entries()) {
      const a = this.rnd() * Math.PI * 2;
      this.items.push(new Mover({ kind: boat, boat: true, x, z, dx: Math.cos(a), dz: Math.sin(a), scale: 1, room,
                        speed: (jukung ? 2.2 : 4) * (0.8 + this.rnd() * 0.4), rgb: hulls[n % hulls.length] }));
    }
  }

  /// The signals the worker set up: which junction, which way the street leaves it, where the lenses are.
  signalise(list) {
    if (!list) return;
    for (let k = 0; k + 14 <= list.length; k += 14) {
      const key = Math.round(list[k]) + ':' + Math.round(list[k + 1]) + ':0';
      let light = this.lights.get(key);
      if (!light) {
        light = { offset: Math.abs(Math.round(list[k] * 7 + list[k + 1] * 13)) % CYCLE, arms: [], state: [0, 2] };
        this.lights.set(key, light);
      }
      const dx = list[k + 2], dz = list[k + 3];
      const arm = { dx, dz, back: list[k + 4], axis: Math.abs(dx) > Math.abs(dz) ? 0 : 1, lens: Array.from(list.subarray(k + 5, k + 14)) };
      light.arms.push(arm);
      this.signs.push({ light, arm });
    }
    this.shine();
  }

  /// Which street has green now, at every junction.
  shine() {
    for (const light of this.lights.values()) {
      const t = (this.time + light.offset) % CYCLE;
      light.state[0] = phase(t, 0);
      light.state[1] = phase(t, 1);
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
                     lift: up && up.some(h => h > 0) ? up : null, stops: null, fwd: [], rev: [] };
      this.paths.push(path);
      if (this.near && !this.passes(points)) { path.away = true; continue; }        // no way into it either: one turns back
      points.forEach((p, i) => {
        const key = node(p, path, i);
        if (!this.nodes.has(key)) this.nodes.set(key, []);
        this.nodes.get(key).push({ path, i });
        const light = this.lights.get(key);
        if (light) (path.stops || (path.stops = [])).push({ s: at[i], light });
      });
    }
  }

  /// A wide street is often mapped as two lines side by side: each is one way then (`oneway`: 1 along its points, -1 against),
  /// the other half (`twin`) on the right of whoever keeps left.
  halves() {
    const cells = new Map(), key = (x, z) => Math.floor(x / 24) * 65536 + Math.floor(z / 24), marks = new Map();
    for (const path of this.paths) {
      if (path.kind < 3 || path.kind > 7) continue;
      const list = [], n = Math.max(1, Math.round(path.length / 12));
      for (let k = 0; k < n; k++) {
        const s = path.length * (k + 0.5) / n, [x, z] = along(path, s), a = along(path, s - 1), b = along(path, s + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = { path, x, z, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l };
        list.push(m); (cells.get(key(x, z)) || cells.set(key(x, z), []).get(key(x, z))).push(m);
      }
      marks.set(path, list);
    }
    for (const [path, list] of marks) {
      let right = 0, left = 0; const others = new Map();
      for (const m of list) {
        let best = null, side = 0;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cells.get(key(m.x + i * 24, m.z + j * 24)) || []) {
          if (o.path === path || o.path.kind !== path.kind || Math.abs(o.dx * m.dx + o.dz * m.dz) < 0.96) continue;
          const x = o.x - m.x, z = o.z - m.z, off = -x * m.dz + z * m.dx;
          if (Math.abs(x * m.dx + z * m.dz) > 9 || Math.abs(off) < 4 || Math.abs(off) > 24 || best && Math.abs(side) <= Math.abs(off)) continue;
          best = o; side = off;
        }
        if (!best) continue;
        if (side > 0) right++; else left++;
        others.set(best.path, (others.get(best.path) || 0) + 1);
      }
      if (Math.max(right, left) < list.length * 0.6 || Math.min(right, left) > list.length * 0.2) continue;
      path.oneway = (right > left ? 1 : -1) * (this.rules.left ? 1 : -1);
      path.twin = [...others].sort((a, b) => b[1] - a[1])[0][0];
    }
    for (const path of this.paths) if (path.twin && !path.twin.oneway) { path.oneway = 0; path.twin = null; }        // both halves, or neither
    const beside = new Map();
    for (const [path, list] of marks) {                               // a lane that runs along one of them goes its way
      if (path.oneway) continue;
      let with_ = 0, against = 0;
      for (const m of list) {
        let best = null, near = 20;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cells.get(key(m.x + i * 24, m.z + j * 24)) || []) {
          if (!o.path.oneway || o.path.kind < path.kind || Math.abs(o.dx * m.dx + o.dz * m.dz) < 0.96) continue;
          const x = o.x - m.x, z = o.z - m.z, off = Math.abs(-x * m.dz + z * m.dx); if (Math.abs(x * m.dx + z * m.dz) < 9 && off > 2 && off < near) { best = o; near = off; }
        }
        if (best) { if ((best.dx * m.dx + best.dz * m.dz) * best.path.oneway > 0) with_++; else against++; }
      }
      if (Math.max(with_, against) >= list.length * 0.6) beside.set(path, with_ > against ? 1 : -1);
    }
    for (const [path, way] of beside) path.oneway = way;
    // a short link one can only leave by turning right round, against the flow it meets, is taken the other way
    for (let round = 0; round < 3; round++) for (const path of this.paths) {
      if (path.oneway || path.kind < 2 || path.kind > 6 || path.length > 120) continue;
      const bad = [1, -1].filter(dir => { const out = this.exits(path, dir, true); return out.length && !out.some(o => o.on > UTURN); });
      if (bad.length === 1) path.oneway = -bad[0];
    }
  }

  /// The streets one can take at the end of `path`, gone along in the direction `dir`: { path, i, dir, on: 1 straight on … -1 right round }.
  exits(path, dir, wide = false) {
    const last = path.points.length - 1, end = dir > 0 ? last : 0, p = path.points[end], q = path.points[end - dir], l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, out = [];
    for (const { path: to, i } of this.nodes.get(node(p, path, end)) || []) {
      if (to === path || !BUSY[to.kind] || (wide && to.kind < 2)) continue;
      for (const d of [1, -1]) {
        const a = to.points[i], b = to.points[i + d]; if (!b || (to.oneway && d !== to.oneway)) continue;
        out.push({ path: to, i, dir: d, on: ((p[0] - q[0]) * (b[0] - a[0]) + (p[1] - q[1]) * (b[1] - a[1])) / l / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) });
      }
    }
    return out;
  }

  /// Once everyone has a place by chance: nobody drives up a one-way street, and only two wheels go into the narrow lanes.
  /// The list keeps its length and its order, which the saved games count on: who finds no room is `gone`.
  sort() {
    const full = new Map();
    for (const item of this.items) {
      if (!item.cruise) continue;
      const was = [item.kind, item.dir];
      if (item.path.kind < 2) item.kind = SCOOTER;
      if (item.path.oneway) { item.dir = item.path.oneway; (full.get(item.path) || full.set(item.path, []).get(item.path)).push(item); }
      if (was[0] !== item.kind || was[1] !== item.dir) this.route(item);
    }
    for (const list of full.values()) {
      list.sort((a, b) => (b.s - a.s) * a.dir); let edge = Infinity;
      for (const item of list) {
        const half = LENGTH[item.kind] / 2, run = item.dir > 0 ? item.s : item.path.length - item.s, at = Math.min(run, edge - half);
        if (at < half) { item.gone = true; item.cruise = item.speed = 0; continue; }
        item.s = item.dir > 0 ? at : item.path.length - at; edge = at - half - 3;
      }
    }
  }

  /// Vehicles parked where nobody has given them a place (`spot`, disorder.js): at the edge of their street, not on it.
  /// `solid(x, z)`: whether a house stands there. One with no room is `gone`.
  pull(solid) {
    for (const item of this.items) {
      if (item.cruise || item.speed || item.spot || item.gone || item.boat || item.free || !item.path || item.head || item.kind > SCOOTER) continue;
      const { path } = item, long = LENGTH[item.kind] / 2, wide = GIRTH[item.kind]; let spot = null;
      for (const move of [0, 9, -9, 20, -20]) for (const side of [Math.sign(item.side) || 1, -Math.sign(item.side) || -1]) {
        const s = item.s + move; if (spot || s < 9 || s > path.length - 9) continue;                 // nobody parks in a junction
        const [x0, z0] = along(path, s), a = along(path, s - 0.5), b = along(path, s + 0.5), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l * item.dir, dz = (b[1] - a[1]) / l * item.dir;
        const off = side * (WIDTH[path.kind] / 2 + wide + 0.35), x = x0 - dz * off, z = z0 + dx * off;
        if ([[0, 0], [long, wide], [long, -wide], [-long, wide], [-long, -wide]].some(([u, v]) => solid(x + dx * u - dz * v, z + dz * u + dx * v))) continue;
        spot = { x, z, dx, dz };
      }
      if (spot) item.spot = spot; else item.gone = true;
    }
  }

  /// Whether a street comes into the box `near`.
  passes(points) {
    const { minX, maxX, minZ, maxZ } = this.near; let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
    for (const [x, z] of points) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }
    return b > minX && a < maxX && d > minZ && c < maxZ;
  }

  /// How many to put in the streets, `rate` for each unit of weight and `most` in all, and a path for each, chosen in
  /// proportion to its weight. The country round a town has what is left, never thicker than in town.
  sampler(weigh, rate, most) {
    const { sheet } = this, weights = this.paths.map(weigh), home = ({ points }) => { const [x, z] = points[points.length >> 1]; return x > sheet.minX && x < sheet.maxX && z > sheet.minZ && z < sheet.maxZ; };
    const own = this.paths.map(path => !sheet || home(path)), sum = of => weights.reduce((s, w, i) => (of(i) ? s + w : s), 0), near = i => !this.paths[i].away;
    const all = sum(i => own[i] && (sheet || near(i))), each = all ? Math.min(rate, most / all) : rate, here = sum(i => own[i] && near(i)) * each, round = sheet ? sum(i => !own[i] && near(i)) * each : 0, thin = round ? Math.min(1, (most - here) / round) : 0;
    const sums = [];
    let total = 0;
    for (const [i, path] of this.paths.entries()) { total += path.away ? 0 : weights[i] * (own[i] ? 1 : thin); sums.push(total); }
    const count = Math.round(here + round * thin);
    return { count, pick: n => {                         // one from each equal share of the whole: no quarter is left empty by chance
      const goal = (n + this.rnd()) / count * total;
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

    const moving = this.sampler(p => p.length * BUSY[p.kind], this.density.vehicles / rules.spacing, 1200);
    for (let n = 0; n < moving.count; n++) {
      const path = moving.pick(n);
      let kind = choose();
      if ((KINDS[kind] === 'bus' || KINDS[kind] === 'decker') && path.kind < 3) kind = 0;
      const scale = KINDS[kind] === 'scooter' ? 0.96 + rnd() * 0.08 : 1;        // riders differ
      const cruise = SPEED[path.kind] * (0.8 + rnd() * 0.4);
      this.items.push(new Mover({ kind, path, s: rnd() * path.length, dir: rnd() < 0.5 ? 1 : -1, seg: 1, scale,
                        speed: cruise, cruise, side: 0, rgb: tint(kind) }));
    }
    this.spread();
    for (const item of this.items) if (item.cruise) this.route(item);
    // parked along the quiet streets
    const quiet = this.sampler(p => (p.kind === 2 || this.ranked && p.kind === 1) && !p.lift ? p.length : 0, this.density.parked / 38, 600);       // `ranked`: a town that tells its narrow lanes apart (cities.js, `plan`)
    for (let n = 0; n < quiet.count; n++) {
      const path = quiet.pick(n);
      let kind = choose();
      if (KINDS[kind] === 'bus' || KINDS[kind] === 'decker' || KINDS[kind] === 'taxi') kind = 0;
      this.items.push(new Mover({ kind, path, s: rnd() * path.length, dir: rnd() < 0.5 ? 1 : -1, seg: 1, scale: 1,
                        speed: 0, side: (WIDTH[2] / 2 - 1) * (rnd() < 0.5 ? 1 : -1), rgb: tint(kind) }));
    }

    const near = path => {
      const [x, z] = path.points[path.points.length >> 1];
      let best = Infinity;
      for (const p of pois) best = Math.min(best, Math.hypot(p.x - x, p.z - z));
      return best < 90 ? 4 : best < 220 ? 2 : 1;
    };
    const walked = this.sampler(p => p.lift ? 0
      : p.length * (p.kind === 8 ? 3 : p.kind === 0 ? 0.8 : p.kind >= 2 && p.kind <= 5 ? 0.6 : 0) * near(p), (rules.pedestrianScale ?? 1) * this.density.people / 45, 900);
    const either = () => rnd() < 0.45 ? WALKER : PERSON;
    for (let n = 0; n < walked.count; n++) {
      const path = walked.pick(n);
      const beside = path.kind >= 2 && path.kind <= 5 ? (WIDTH[path.kind] / 2 + 1.5) * (rnd() < 0.5 ? 1 : -1)
        : (rnd() - 0.5) * WIDTH[path.kind] * 0.8;
      this.items.push(new Mover({ kind: either(), path, s: rnd() * path.length, dir: rnd() < 0.5 ? 1 : -1, seg: 1,
                        scale: 0.92 + rnd() * 0.16, speed: 0.9 + rnd() * 0.6, side: beside,
                        rgb: COATS[Math.floor(rnd() * COATS.length)] }));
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
        item.hot = true;
        this.items.push(item);
        this.crowd.push(item);
      }
    }
    // and the places where a crowd belongs: stations, markets, the streets everyone walks
    for (const place of pois) {
      const rule = (rules.crowds || []).find(r => new RegExp(r.match, 'i').test(place.name));
      if (rule) this.gather(place, rule, either);
    }
  }

  /// A crowd that keeps to the streets around a place, walking up and down them.
  gather(place, { people, reach = 60 }, either) {
    const { rnd } = this, spots = [];
    for (const path of this.paths) {
      if (path.lift || path.away || !(path.kind === 0 || path.kind === 8 || path.kind >= 2 && path.kind <= 5)) continue;
      let lo = Infinity, hi = -Infinity;
      for (let s = 0; s <= path.length; s += 6) {
        const [x, z] = along(path, s);
        if (Math.hypot(x - place.x, z - place.z) < reach) { lo = Math.min(lo, s); hi = Math.max(hi, s); }
      }
      if (hi < lo) continue;
      lo = Math.max(0, lo - 6); hi = Math.min(path.length, hi + 6);
      spots.push({ path, lo, hi, weight: (hi - lo + 6) * (path.kind === 0 || path.kind === 8 ? 3 : 1) });
    }
    const total = spots.reduce((sum, spot) => sum + spot.weight, 0);
    if (!total) return;
    for (let n = 0, most = Math.round(people * this.density.people); n < most; n++) {
      let goal = rnd() * total, spot = spots[0];
      for (const candidate of spots) { spot = candidate; goal -= candidate.weight; if (goal <= 0) break; }
      const { path } = spot, kind = path.kind;
      const beside = kind >= 2 && kind <= 5 ? (WIDTH[kind] / 2 + 1.5) * (rnd() < 0.5 ? 1 : -1) : (rnd() - 0.5) * WIDTH[kind] * 0.8;
      this.items.push(new Mover({ kind: either(), path, s: spot.lo + rnd() * (spot.hi - spot.lo), dir: rnd() < 0.5 ? 1 : -1, seg: 1,
                        scale: 0.92 + rnd() * 0.16, speed: 0.6 + rnd() * 0.7, side: beside, lo: spot.lo, hi: spot.hi, hot: true, place: place.name,
                        rgb: COATS[Math.floor(rnd() * COATS.length)] }));
    }
  }

  /// Nobody starts inside the car ahead: push each one back to a safe distance, or drop it.
  spread() {
    const lanes = new Map();
    for (const item of this.items) {
      if (!item.cruise) continue;
      if (!lanes.has(item.path)) lanes.set(item.path, { fwd: [], rev: [] });
      lanes.get(item.path)[item.dir > 0 ? 'fwd' : 'rev'].push(item);
    }
    const need = (a, b) => (LENGTH[a.kind] + LENGTH[b.kind]) / 2 + 3;
    for (const { fwd, rev } of lanes.values()) {
      fwd.sort((a, b) => a.s - b.s);
      for (let k = fwd.length - 2; k >= 0; k--) fwd[k].s = Math.min(fwd[k].s, fwd[k + 1].s - need(fwd[k], fwd[k + 1]));
      rev.sort((a, b) => a.s - b.s);
      for (let k = 1; k < rev.length; k++) rev[k].s = Math.max(rev[k].s, rev[k - 1].s + need(rev[k], rev[k - 1]));
      for (const item of [...fwd, ...rev]) if (item.s < 0 || item.s > item.path.length) item.dead = true;
    }
    this.items = this.items.filter(item => !item.dead);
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
    // a vehicle chose its way when it entered the street, so that the one behind can see who is there
    const next = item.cruise ? item.next : this.choose(item, end);
    if (!next) { item.dir = -item.dir; if (item.cruise) this.route(item); return; }
    item.path = next.path;
    item.dir = next.dir;
    item.s = next.path.at[next.i];
    item.seg = Math.max(1, next.i);
    if (item.cruise) {
      item.cruise = SPEED[next.path.kind] * (0.8 + this.rnd() * 0.4);
      this.route(item);
    }
  }

  /// Puts a vehicle on another street, where nobody sees it come (tides.js). False: there is no room for it.
  move(item, path, s, dir) {
    if (path.oneway) dir = path.oneway; const name = KINDS[item.kind];
    if (s < 2 || s > path.length - 2 || path.kind < 3 && (name === 'bus' || name === 'decker')) return false;
    for (const o of this.items) if (o !== item && o.cruise && o.path === path && o.dir === dir && Math.abs(o.s - s) < (LENGTH[o.kind] + LENGTH[item.kind]) / 2 + 4) return false;
    item.path = path; item.s = s; item.dir = dir; item.seg = 1; item.cruise = SPEED[path.kind] * (0.8 + this.rnd() * 0.4); item.speed = item.cruise * 0.8;
    item.px = item.pz = item.hx = item.hz = item.room = undefined; item.block = item.towed = null; item.swerve = item.veer = item.stood = item.tries = item.waited = item.kept = item.wait = 0; item.hold = false;
    this.route(item); return true;
  }

  /// Another street through the junction at `end`, chosen by chance; none at a dead end.
  choose(item, end) {
    const key = node(item.path.points[end], item.path, end);
    const options = [], drives = item.kind < PERSON;
    for (const { path, i } of this.nodes.get(key) || []) {
      if (path === item.path || (drives && !BUSY[path.kind])) continue;
      if (i < path.points.length - 1) options.push({ path, i, dir: 1 });
      if (i > 0) options.push({ path, i, dir: -1 });
    }
    if (!options.length) return null;
    const roll = this.rnd(); let open = options;
    if (drives) {
      const all = this.exits(item.path, end ? 1 : -1, item.kind !== SCOOTER), on = all.filter(o => o.on > UTURN); open = on.length ? on : all;
    }
    return open.length ? open[Math.floor(roll * open.length)] : null;
  }

  /// Where this vehicle goes when its street ends.
  route(item) {
    const { path } = item, end = item.dir > 0 ? path.points.length - 1 : 0;
    item.next = this.choose(item, end);
    if (item.next || !path.oneway) return;                            // one does not turn back up a one-way street: across to its other half, or in again at the far end
    const { twin } = path, [x, z] = path.points[end], from = q => (q.oneway > 0 ? 0 : q.points.length - 1), away = q => Math.hypot(q.points[from(q)][0] - x, q.points[from(q)][1] - z);
    const to = twin?.oneway && away(twin) < 40 ? twin : path; item.next = { path: to, i: from(to), dir: to.oneway };
  }

  /// Every vehicle's speed for the next moment: its own, unless the one ahead or a red signal says less.
  drive(dt) {
    const lanes = this.touched;
    this.sense?.look(dt);
    for (const item of this.items) {
      if (!item.cruise || item.spot) continue;                         // `spot`: the story has it out of its lane (streetlife.js)
      const lane = item.dir > 0 ? (item.path.fwd || (item.path.fwd = [])) : (item.path.rev || (item.path.rev = []));
      if (!lane.length) lanes.push(lane);
      lane.push(item);
    }
    for (const lane of lanes) if (lane.length > 1) lane.sort(byPlace);
    for (const lane of lanes) {
      const forward = lane[0].dir > 0;
      for (let k = 0; k < lane.length; k++) {
        const item = lane[k];
        let target = item.cruise * (item.springs?.slope ? Math.max(0.55, Math.min(1.1, 1 - 1.7 * item.springs.slope)) : 1), lead = lane[forward ? k + 1 : k - 1], gap, beyond = false;
        if (lead) gap = Math.abs(lead.s - item.s);
        else if (item.next && (item.dir > 0 ? item.path.length - item.s : item.s) < 45) {      // nobody ahead on this street: look into the next
          const { path, i, dir } = item.next, ahead = (dir > 0 ? path.fwd : path.rev) || [], entry = path.at[i];
          const left = item.dir > 0 ? item.path.length - item.s : item.s;
          for (let n = 0; n < ahead.length; n++) {
            const other = ahead[dir > 0 ? n : ahead.length - 1 - n];
            if (dir > 0 ? other.s >= entry - 1 : other.s <= entry + 1) { lead = other; gap = left + Math.abs(other.s - entry); beyond = true; break; }
          }
        }
        // keep a second and a bit behind the one ahead, and two metres when it stops
        if (beyond && this.sense && item.speed < 0.05 && lead.speed < 0.05) {         // the first of a line, and the street it wants is full: it takes another, so that a ring of streets never locks
          item.stood = (item.stood || 0) + dt;
          if (item.stood > 3) { item.tries = (item.tries || 0) + 1; item.stood = 1; if (item.tries > 3) { item.tries = 0; item.slips = this.time + 3; } else this.route(item); }
        } else if (item.speed > 1) item.stood = item.tries = 0;
        if (lead && !(beyond && item.slips > this.time)) { const close = beyond && item.through > this.time; target = Math.min(target, Math.max(0, (gap - (LENGTH[lead.kind] + LENGTH[item.kind]) / 2 - (close ? 0.4 : 2)) / (close ? 0.7 : 1.3))); }
        if (item.path.stops) target = Math.min(target, this.obey(item));
        if (item.hold || item.wait > this.time) target = 0;
        let brakes = 6;
        if (this.walker) {
          const free = this.spare(item);
          item.saw = free < target ? (item.saw || 0) + dt : 0;
          if (free < target && (item.saw > LAG || item.speed < 1)) { target = free; brakes = 8; }
          item.kept = free === 0 && item.speed < 0.3 ? (item.kept || 0) + dt : 0;
          if (item.kept > 3) { this.calls = true; item.kept = -7; }    // a short horn, and again if nothing moves
        }
        if (item.minded && !item.free) target = Math.min(target, this.sense.cap(item, dt), this.bend(item), item.pinch ? 4.5 : Infinity);       // near the visitor, whatever else is in the way (priority.js)
        const change = target - item.speed;
        item.speed += change > 0 ? Math.min(change, 2.5 * dt) : Math.max(change, -brakes * dt);
        if (item.speed < 0.05 && target < 0.05) item.speed = 0;
      }
    }
    for (const lane of lanes) lane.length = 0;
    lanes.length = 0;
  }

  /// The speed that lets it stop short of the story's visitor on foot (`walker`), wherever they are on its way.
  spare(item) {
    const rx = this.walker.x - item.px, rz = this.walker.z - item.pz;
    if (!(Math.abs(rx) < 32 && Math.abs(rz) < 32)) return Infinity;
    const long = LENGTH[item.kind], ahead = rx * item.hx + rz * item.hz - long / 2, off = Math.abs(rz * item.hx - rx * item.hz);
    if (ahead < -long) return Infinity;
    const wide = GIRTH[item.kind] + 0.45, stop = free => Math.sqrt(2 * 3.4 * Math.max(0, free - 1.2));
    if (off <= wide) return stop(ahead);
    // not straight ahead, but the street may turn that way
    const most = item.path ? Math.min(28, item.speed * item.speed / 5 + long / 2 + 5) : 0;
    let slow = Infinity;
    for (let far = Math.max(long / 2, Math.hypot(rx, rz) - wide); far < most; far += wide) {      // no way is shorter than the straight line
      const p = onward(item, far, item.off || 0); if (!p) break;
      const gap = Math.hypot(this.walker.x - p.x, this.walker.z - p.z);
      if (gap < wide + 0.15) return stop(far - long / 2);
      if (gap < wide + 1 && p.hx * item.hx + p.hz * item.hz < 0.985) slow = Math.min(slow, Math.max(4, stop(far - long / 2)));      // past somebody just where the street turns: slowly
    }
    return slow;
  }

  /// The speed the signals ahead allow: brake for red, and for amber unless it is too late to stop.
  obey(item) {
    const { points, at, stops } = item.path;
    let i = Math.min(Math.max(item.seg, 1), points.length - 1);
    while (i > 1 && at[i - 1] > item.s) i--;
    while (i < points.length - 1 && at[i] < item.s) i++;
    const a = points[i - 1], b = points[i], l = at[i] - at[i - 1] || 1;
    const hx = (b[0] - a[0]) / l * item.dir, hz = (b[1] - a[1]) / l * item.dir;
    let target = Infinity;
    for (const stop of stops) {
      const ahead = (stop.s - item.s) * item.dir;
      if (ahead < 0 || ahead > 90) continue;
      let arm = null, best = 0.6;
      for (const candidate of stop.light.arms) {
        const comes = -(candidate.dx * hx + candidate.dz * hz);        // the arm this street comes in by
        if (comes > best) { best = comes; arm = candidate; }
      }
      const state = arm ? stop.light.state[arm.axis] : 0;
      if (!state) continue;
      const room = ahead - arm.back;
      if (room < -1.5) continue;                                       // already across the line
      if (state === 1 && room < item.speed * item.speed / 7 + item.speed * 0.3) continue;      // too late to stop
      target = Math.min(target, room < 0.3 ? 0 : Math.sqrt(2 * 3.2 * (room - 0.3)));
    }
    return target;
  }

  /// Where an item is and which way it looks, before `fill` has ever placed it.
  place(item) {
    if (item.spot) return [item.spot.x, item.spot.z, item.spot.dx, item.spot.dz];
    const p = along(item.path, item.s), q = along(item.path, Math.min(item.path.length, item.s + 0.5)), r = along(item.path, Math.max(0, item.s - 0.5));
    const l = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1, dx = (q[0] - r[0]) / l * item.dir, dz = (q[1] - r[1]) / l * item.dir;
    return [p[0] - dz * item.side, p[1] + dx * item.side, dx, dz];
  }

  /// People step out of the way of the vehicle `v` that the story's visitor drives, and the traffic waits behind it, for
  /// ten seconds at most. {x, z, dx, dz, speed, long, wide}, or null once nobody drives.
  yieldTo(v, dt) {
    for (const item of this.items) {
      if (item.px === undefined || item.free) continue;
      const rx = v ? item.px - v.x : 1e9, rz = v ? item.pz - v.z : 1e9, close = Math.abs(rx) < 26 && Math.abs(rz) < 26;
      if (isPerson(item.kind)) {
        const ahead = close ? rx * v.dx + rz * v.dz : 1e9, across = close ? -rx * v.dz + rz * v.dx : 0;
        if (close && v.speed > 0.3 && ahead > -v.long && ahead < v.long + 2 + v.speed * 1.3 && Math.abs(across) < v.wide + 1) {
          const push = (across < 0 ? -1 : 1) * 3.2 * dt;
          item.ox = (item.ox || 0) - v.dz * push; item.oz = (item.oz || 0) + v.dx * push;
        } else if (item.ox || item.oz) {
          const ease = Math.max(0, 1 - dt * 0.7);
          item.ox = Math.abs(item.ox) < 0.02 ? 0 : item.ox * ease; item.oz = Math.abs(item.oz) < 0.02 ? 0 : item.oz * ease;
        }
      } else if (item.cruise) {
        const before = close ? -(rx * item.hx + rz * item.hz) : 1e9, off = close ? Math.abs(-rx * item.hz + rz * item.hx) : 1e9;
        const near = before > 0 && before < 11 && off < 1 + v.wide;
        item.waited = near ? (item.waited || 0) + dt : 0;
        item.hold = near && item.waited < 10 && !this.sense;           // priority.js knows every vehicle of the story
      }
    }
  }

  /// Whoever is near is really steered: it looks for a point of its lane some way ahead (pure pursuit), turns the front wheel
  /// for the arc that leads there, a little late as hands do, and the back wheel follows. So it holds the middle of its lane,
  /// takes a corner as an arc, and never twitches. (x, z), (dx, dz): where its lane is now, `off` metres beside the street's
  /// line. Answers { x, z, dx, dz }.
  steer(item, x, z, dx, dz, off) {
    const base = LENGTH[item.kind] * 0.58, t = item.towed, dt = t ? this.time - t.at : 9;
    if (!t || dt > 0.6 || dt < 0 || Math.hypot(x - t.x, z - t.z) > 7) return item.towed = { at: this.time, x, z, dx, dz, h: Math.atan2(dx, -dz), wheel: 0, base };
    t.at = this.time; t.base = base; if (!(dt > 0)) return t;
    const { speed } = item, behind = (x - t.x) * dx + (z - t.z) * dz, v = speed < 0.05 && Math.abs(behind) < 1 ? 0 : Math.max(0, speed + Math.max(-0.35 * speed - 0.1, Math.min(0.35 * speed + 0.4, behind * 1.2)));
    const look = base * 0.7 + 1.1 + v * 0.55, p = onward(item, look, off), tx = p ? p.x : x + dx * look, tz = p ? p.z : z + dz * look;
    for (let left = dt; left > 1e-6; left -= 1 / 30) {
      const step = Math.min(left, 1 / 30); let bx = t.x - Math.sin(t.h) * base / 2, bz = t.z + Math.cos(t.h) * base / 2;
      const rx = tx - bx, rz = tz - bz, a = Math.atan2(Math.sin(Math.atan2(rx, -rz) - t.h), Math.cos(Math.atan2(rx, -rz) - t.h)), most = Math.abs(a) > 1.2 ? 1.05 : 0.62;
      const want = Math.abs(a) > Math.PI / 2 ? Math.sign(a) * most : Math.max(-most, Math.min(most, Math.atan(2 * base * Math.sin(a) / Math.max(1.2, Math.hypot(rx, rz)))));
      t.wheel += (want - t.wheel) * (1 - Math.exp(-step / HANDS));
      bx += Math.sin(t.h) * v * step; bz -= Math.cos(t.h) * v * step; t.h += v / base * Math.tan(t.wheel) * step;
      t.x = bx + Math.sin(t.h) * base / 2; t.z = bz - Math.cos(t.h) * base / 2;
    }
    t.dx = Math.sin(t.h); t.dz = -Math.cos(t.h);
    return t;
  }

  /// How fast one takes the bend ahead: its street, or the one it turns into, seen from here and a little further on.
  bend(item) {
    let most = Infinity; if (item.hx === undefined) return most;
    for (const far of BENDS) { const p = onward(item, far, 0); if (!p) break; const turn = Math.acos(Math.max(-1, Math.min(1, p.hx * item.hx + p.hz * item.hz))); if (turn > 0.2) most = Math.min(most, Math.max(1.9, Math.sqrt(2.3 * far / turn))); }
    return most;
  }

  step(dt, planes = this.lastPlanes, budget = this.lastBudget) {
    for (let left = dt; left > 1e-6; left -= 0.25) this.advance(Math.min(left, 0.25));
    this.fill(planes, budget);
  }

  advance(dt) {
    this.time += dt;
    this.shine();
    this.drive(dt);
    for (const head of this.heads) {
      head.s += head.dir * head.speed * dt;
      // at the end of the line the last coach becomes the first
      if (head.dir > 0 && head.s >= head.path.length) { head.s = head.path.length - head.length; head.dir = -1; }
      else if (head.dir < 0 && head.s <= 0) { head.s = head.length; head.dir = 1; }
    }
    for (const item of this.items) {
      if (item.boat) { this.water.sail(item, dt); continue; }
      if (item.still > this.time) continue;                            // the story: somebody has stopped to talk
      if (item.from) {
        const l = Math.hypot(item.to[0] - item.from[0], item.to[1] - item.from[1]);
        item.t += dt * item.speed / l;
        if (item.t > 1) { item.t -= 1; [item.from, item.to] = [item.to, item.from]; }
        continue;
      }
      if (!item.speed || item.spot) continue;
      item.s += item.dir * item.speed * dt;
      if (item.hi !== undefined) {                                    // a crowd stays about its place
        if (item.s > item.hi) { item.s = item.hi; item.dir = -1; } else if (item.s < item.lo) { item.s = item.lo; item.dir = 1; }
        continue;
      }
      if (item.s > item.path.length) { item.s = item.path.length; this.turn(item, item.path.points.length - 1); }
      else if (item.s < 0) { item.s = 0; this.turn(item, 0); }
    }
  }

  /// Writes every instance into its kind's near or far list, as seen from `this.eye`.
  /// Applies frustum culling and caps road vehicles to <= 40 near / <= 80 far (scaled by `budget`).
  fill(planes = null, budget = 1) {
    this.lastPlanes = planes;
    this.lastBudget = budget;
    for (const list of this.lists) list.near.count = list.far.count = 0;
    const side = this.rules.left ? -1 : 1, [ex, ey, ez] = this.eye;
    this.filledAt = [ex, ey, ez];
    this.close.length = 0;
    const maxNearVeh = Math.max(8, Math.round(40 * budget));
    const maxFarVeh = Math.max(16, Math.round(80 * budget));
    const maxNearWalk = Math.max(8, Math.round(40 * budget));
    const maxFarWalk = Math.max(12, Math.round(60 * budget));
    const maxNearCrowd = Math.max(10, Math.round(80 * budget));
    const maxFarCrowd = Math.max(12, Math.round(50 * budget));
    const nearVeh = [], farVeh = [], nearWalk = [], farWalk = [], nearCrowd = [], farCrowd = [];

    for (const item of this.items) {
      let x, z, dx, dz, y;
      if (item.gone) continue;                                        // the story: parked, and no room for it anywhere (disorder.js)
      if (item.boat || item.free || item.spot) {                      // free: taken out of the traffic by the story's visitor; spot: where it is really parked
        ({ x, z, dx, dz } = item.spot && !item.free ? item.spot : item);
        y = item.boat ? this.level : this.ground ? this.ground(x, z) : 0;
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
        let off = item.head ? (item.path.double ? side * 1.9 : 0)
          : isPerson(item.kind) || !item.speed && !item.cruise ? item.side : side * WIDTH[item.path.kind] * (KINDS[item.kind] === 'scooter' ? 0.3 : 0.23);
        if (item.minded && item.cruise && KINDS[item.kind] === 'scooter') off += ((item.n * 0.37) % 1 - 0.5) * 0.5 + 0.14 * Math.sin(this.time * 0.22 + item.n * 2.4);       // each on a line of their own, and they do not hold it to the centimetre
        if (this.keep) { item.clock = this.time; off = this.keep(item, x, z, -dz, dx, off, isPerson(item.kind)); }      // the story: on the road as it is drawn (field.js), out of the houses
        if (item.swerve) off += item.swerve;
        item.off = off;
        x -= dz * off; z += dx * off;
        if (item.minded && item.cruise) ({ x, z, dx, dz } = this.steer(item, x, z, dx, dz, off)); else item.towed = null;
        y = (this.ground ? this.ground(x, z) : 0) + up;
      }
      if (item.ox || item.oz) { x += item.ox; z += item.oz; }          // stepping aside
      item.px = x; item.py = y; item.pz = z; item.hx = dx; item.hz = dz;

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
        if (d2 < reach * reach) (item.hot ? nearCrowd : nearWalk).push(rec);
        else if (d2 < 260 * 260) (item.hot ? farCrowd : farWalk).push(rec);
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
    if (nearCrowd.length > maxNearCrowd) nearCrowd.sort(byDist);
    if (farCrowd.length > maxFarCrowd) farCrowd.sort(byDist);

    const emit = (rec, near) => {
      const pair = this.lists[rec.item.kind];
      const list = near ? pair.near : pair.far;
      const d = list.data, o = list.count++ * FLOATS;
      d[o] = rec.x; d[o + 1] = rec.y; d[o + 2] = rec.z; d[o + 3] = rec.item.scale;
      d[o + 4] = rec.dx; d[o + 5] = rec.dz; d[o + 6] = rec.item.rgb[0]; d[o + 7] = rec.item.rgb[1]; d[o + 8] = rec.item.rgb[2];
    };
    for (let i = 0; i < Math.min(nearVeh.length, maxNearVeh); i++) { emit(nearVeh[i], true); this.close.push(nearVeh[i].item); }
    for (let i = 0; i < Math.min(farVeh.length, maxFarVeh); i++) emit(farVeh[i], false);
    for (let i = 0; i < Math.min(nearWalk.length, maxNearWalk); i++) emit(nearWalk[i], true);
    for (let i = 0; i < Math.min(farWalk.length, maxFarWalk); i++) emit(farWalk[i], false);
    for (let i = 0; i < Math.min(nearCrowd.length, maxNearCrowd); i++) emit(nearCrowd[i], true);
    for (let i = 0; i < Math.min(farCrowd.length, maxFarCrowd); i++) emit(farCrowd[i], false);

    // the lens that is lit at each signal in view
    const lit = this.lists[LAMP].near, data = lit.data;
    for (const { light, arm } of this.signs) {
      const state = light.state[arm.axis], k = LIT[state] * 3;
      const x = arm.lens[k], y = arm.lens[k + 1], z = arm.lens[k + 2];
      if ((x - ex) ** 2 + (y - ey) ** 2 + (z - ez) ** 2 > 130 * 130) continue;
      if (planes && planes.some(pl => pl[0] * x + pl[1] * y + pl[2] * z + pl[3] < -2)) continue;
      const o = lit.count++ * FLOATS, [r, g, b] = LENS[LIT[state]];
      data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = 1;
      data[o + 4] = arm.dx; data[o + 5] = arm.dz; data[o + 6] = r; data[o + 7] = g; data[o + 8] = b;
    }
  }
}
