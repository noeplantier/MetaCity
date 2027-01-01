// Island Story: vehicles one may take, and how each of them moves.
//
// The first half is the driving itself, free of the page: a fixed step of 1/60 s, a kinematic bicycle on land
// (R = L / tan(steer), capped by the grip of the ground), thrust, water drag and sideways drift afloat. The second half,
// `Drive`, finds the vehicles of the town, puts the visitor on them and off again, and keeps where each was left.
//
// A heading h looks along (sin h, -cos h), as everywhere in the story; its right is (cos h, sin h).

import { KINDS, WIDTH } from './traffic.js';
import { EXTRA, WARN, stagger, tipsy } from './drunk.js';
import { CADENCE, SADDLE, bicycle } from './bicycle.js';
import { rp } from './economy.js';
import { LEFT, NAMES, TURN, dressTraffic, fit, typeOf } from './riding.js';
import { named } from './town.js';
import { HOME, called } from './quarters.js';
import { Priority } from './priority.js';
import { MASS, box, closing, touch } from './impact.js';
import { cost, knock, limps, read, told, whole, written } from './damage.js';
import { Wheels, glide } from './wheels.js';
import { Saddle, grade, rest, tug } from './slopes.js';

export const STEP = 1 / 60;
const G = 9.81, TAU = Math.PI * 2, RAILWAY = 10;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const toward = (v, to, most) => v + clamp(to - v, -most, most);

export const GRIP = { road: 1.0, soil: 0.8, wet: 0.7, sand: 0.55 };

/// Metres, seconds, radians. half: half length and half width. top: speed in the open. ease: the speed at which the
/// steering has halved. under: how much a car runs wide. seat: where the rider sits, ahead and up (none: inside, unseen).
/// burn: seconds of full throttle in a tank (none: no engine). cam: how far and how high the camera stands.
export const TYPES = {
  scooter: { name: 'scooter', the: 'the scooter', half: [0.89, 0.36], base: 1.22, steer: 0.62, ease: 6, top: 15, acc: 3.6, brake: 6.5, lean: true, seat: [-0.26, 0.77], tank: 5, burn: 900, cam: [4.6, 0.1, 1.15] },
  bike: { name: 'bicycle', the: 'the bicycle', half: [0.86, 0.3], base: 1.04, steer: 0.7, ease: 4.5, top: 7, acc: 1.7, brake: 4.5, lean: true, seat: SADDLE, tank: 0, burn: 0, cam: [4.6, 0.12, 1.25] },
  car: { name: 'car', the: 'the car', half: [2.25, 0.92], base: 2.75, steer: 0.6, ease: 8, top: 20, acc: 3.4, brake: 8, under: 0.004, tank: 40, burn: 1500, cam: [7.2, 0.2, 1.5] },
  minibus: { name: 'minibus', the: 'the minibus', half: [1.95, 0.86], base: 2.44, steer: 0.56, ease: 7, top: 17, acc: 2.5, brake: 7, under: 0.006, tank: 45, burn: 1500, cam: [7.8, 0.22, 1.9] },
  jukung: { name: 'jukung', the: 'the jukung', boat: true, half: [3.7, 1.9], top: 5.5, acc: 1.3, rudder: 0.6, seat: [-1.7, 0.5], tank: 12, burn: 1500, cam: [9, 0.26, 1.6] },
  kayak: { name: 'kayak', the: 'the kayak', boat: true, half: [1.55, 0.4], draught: 0.15, top: 2.3, acc: 0.8, rudder: 1.15, seat: [-0.34, 0.17], tank: 0, burn: 0, cam: [5.2, 0.2, 1.3] },
  speedboat: { name: 'speedboat', the: 'the speedboat', boat: true, half: [2.7, 0.95], top: 16, acc: 4, rudder: 0.95, seat: [-0.35, 0.62], tank: 60, burn: 1100, cam: [8.4, 0.2, 1.5] },
};

/// The height of the sea at (x, z): three long waves crossing one another.
export const swell = (x, z, t) => 0.13 * Math.sin(0.17 * x + 0.05 * z + 0.95 * t) + 0.08 * Math.sin(0.24 * z - 0.07 * x - 1.25 * t) + 0.04 * Math.sin(0.5 * x + 0.43 * z + 1.9 * t);

export const machine = (type, x, z, h, fuel = TYPES[type].tank) =>
  ({ type, x, z, h, fuel, v: 0, u: 0, steer: 0, roll: 0, pitch: 0, y: 0, side: 0, slip: 0, stun: 0, hit: 0, left: 0, t: 0 });

/// Half length and half width: those of the very type it is (js/riding.js), else the common ones.
const size = m => m.half || TYPES[m.type].half;

/// The points of a hull that may touch something.
export function outline(type, x, z, h, [l, w] = TYPES[type].half) {
  const s = Math.sin(h), c = Math.cos(h), at = (a, b) => [x + s * a + c * b, z - c * a + s * b];
  return [at(l, w), at(l, 0), at(l, -w), at(0, w), at(0, -w), at(-l, w), at(-l, 0), at(-l, -w)];
}
/// What a vehicle on land takes up of the ground: two wheels are slimmer than the arms that hold them.
export const footing = m => { const [l, w] = size(m); return TYPES[m.type].lean ? [l, w * 0.72] : [l, w]; };

/// How far (x, z) is from the sides of a vehicle; 0 when against it or on it.
export function gap(m, x, z) {
  const [l, w] = size(m), s = Math.sin(m.h), c = Math.cos(m.h), dx = x - m.x, dz = z - m.z;
  return Math.hypot(Math.max(0, Math.abs(dx * s - dz * c) - l), Math.max(0, Math.abs(dx * c + dz * s) - w));
}

/// Moves by real time, in steps of 1/60 s whatever the screen does; what is left of a step waits for the next frame.
/// input: go and turn, -1 to 1. env: hits(m, x, z, h): what its footprint stands in (wheels.js); solid(x, z): where no hull
/// goes; grip(x, z), limit(m, dir), deep(x, z), swell(x, z, t).
export function advance(m, dt, input, env) {
  m.left += Math.min(dt, 0.1);
  while (m.left > STEP - 1e-9) {
    m.left -= STEP;
    m.t += STEP;
    m.stun = Math.max(0, m.stun - STEP);
    m.hit = 0;
    (TYPES[m.type].boat ? sail : roll)(m, skilled(TYPES[m.type], env.gift), m.b ? tipsy(m, input, STEP) : input, env);
  }
}

/// The same vehicle under better hands (talents.js): { pull, top, grip, burn }, or nothing for everybody else.
const skilled = (k, g) => (g ? { ...k, acc: k.acc * g.pull, top: k.top * g.top, hold: g.grip, burn: k.burn / g.burn } : k);

/// Throttle after the tank and a knock have had their say. An empty tank leaves enough to push the vehicle along.
function drive(m, k, go) {
  if (m.stun) return 0;
  if (!k.tank || m.fuel <= 0) return go;
  m.fuel = Math.max(0, m.fuel - Math.abs(go) * k.tank / k.burn * STEP);
  return go;
}
const dry = (m, k) => k.tank > 0 && m.fuel <= 0;

function roll(m, k, input, env) {
  const go = drive(m, k, clamp(input.go, -1, 1)), mu = env.grip(m.x, m.z) * (m.skid ? 0.5 : 1), hold = mu * G * (k.hold || 1), over = 1 + EXTRA * (m.b || 0) / 100;       // m.b: how drunk the driver is (js/drunk.js)
  const top = dry(m, k) ? 1.2 : k.top, still = 0.3, drag = (k.acc - still) / (top * top);
  let push = 0;
  if (go > 0) push = m.v < -0.05 ? Math.min(k.brake * go, hold) : Math.min(k.acc * go, hold * 0.7);
  else if (go < 0) push = m.v > 0.05 ? -Math.min(k.brake * -go, hold) : m.v > -2.2 ? k.acc * 0.5 * go : 0;
  const before = m.v, rest = (still + drag * m.v * m.v + (1 - mu) * 1.6) * STEP;
  const pull = tug(env.slope ? env.slope(m) : 0, m.v, go, push);                                // downhill it runs, uphill it labours
  m.v += (push + pull) * STEP;
  m.v = Math.abs(m.v) <= rest && !push && !pull ? 0 : m.v - Math.sign(m.v) * Math.min(rest, Math.abs(m.v));
  const dir = Math.sign(m.v) || Math.sign(go) || 1, most = env.limit(m, dir);
  if (Math.abs(m.v) > most) m.v = dir * Math.max(most, Math.abs(m.v) - (env.last?.() ? 40 : 9) * STEP);      // on the last half metre before a temple's court or a drop the wheels lock
  const a = (m.v - before) / STEP;

  m.steer = toward(m.steer, clamp(input.turn, -1, 1) * k.steer / (1 + (m.v / k.ease) ** 2), 2.4 * STEP);
  // braking loads the front wheels, throttle frees them; a car also runs a little wide with speed
  const front = k.lean ? 1 : clamp(1 - 0.3 * a / G, 0.75, 1.2), bite = Math.tan(m.steer) / (1 + (k.under || 0) * m.v * m.v);
  const spent = Math.min(0.85, Math.abs(a) / (hold + 1e-6)), room = hold * front * Math.sqrt(1 - spent * spent) * 0.85;
  const base = m.base || k.base, asked = m.v * m.v * bite / base;                             // v² / R
  m.side = clamp(asked, -room, room);
  m.slip += ((Math.abs(asked) > room ? Math.min(1, Math.abs(asked) / room - 1) : 0) - m.slip) * 6 * STEP;
  const h = m.h + (Math.abs(m.v) > 0.3 ? m.side / m.v : m.v * bite / base) * STEP;
  const lean = k.lean ? clamp(Math.atan(m.side / G) * (m.v < 0 ? 0.2 : 1), -0.72, 0.72) * over : -0.014 * m.side;
  m.roll += (lean - m.roll) * 7 * STEP;
  if (m.b && k.lean) stagger(m, k.top, STEP);
  m.pitch += ((k.lean ? 0.008 : 0.013) * a - m.pitch) * 6 * STEP;
  const wide = h - Math.sign(m.side) * m.slip * 0.16;                  // sliding: the vehicle goes wider than it points
  glide(m, m.x + Math.sin(wide) * m.v * STEP, m.z - Math.cos(wide) * m.v * STEP, h, env);
}

function sail(m, k, input, env) {
  const go = drive(m, k, clamp(input.go, -1, 1)), deep = env.deep(m.x, m.z), top = dry(m, k) && deep ? 1.2 : deep ? k.top : Math.min(3.6, k.top);
  const push = (go > 0 ? k.acc : k.acc * 0.4) * go, still = deep ? 0.05 : 0.5, drag = Math.max(0.02, k.acc - still) / (top * top);
  m.v += push * STEP;
  const rest = (still + drag * m.v * m.v) * STEP;
  m.v -= Math.sign(m.v) * Math.min(rest, Math.abs(m.v));
  const dir = Math.sign(m.v) || 1, most = env.limit(m, dir);
  if (Math.abs(m.v) > most) m.v = dir * Math.max(most, Math.abs(m.v) - 5 * STEP);
  m.steer = toward(m.steer, clamp(input.turn, -1, 1), 2.2 * STEP);
  // the hull turns, the way it was carrying goes on: that is the drift, and the water wears it off
  const d = m.steer * k.rudder * clamp(m.v / (k.top * 0.45) + 0.25 * Math.max(0, go), -0.5, 1) * STEP, c = Math.cos(d), s = Math.sin(d);
  [m.v, m.u] = [m.v * c + m.u * s, (m.u * c - m.v * s) * (1 - 1.3 * STEP)];
  const h = m.h + d, [l, w] = k.half, calm = deep ? 1 : 0.15, wave = (a, b) => env.swell(m.x + Math.sin(h) * a + Math.cos(h) * b, m.z - Math.cos(h) * a + Math.sin(h) * b, m.t) * calm;
  const bow = wave(l * 0.8, 0), stern = wave(-l * 0.8, 0), right = wave(0, w), left = wave(0, -w);
  m.y += ((bow + stern + right + left) / 4 - m.y) * 5 * STEP;
  m.pitch += (Math.atan2(bow - stern, l * 1.6) + 0.1 * clamp(m.v / k.top, 0, 1) * (k.top > 8 ? 1 : 0.2) - m.pitch) * 5 * STEP;
  m.roll += (Math.atan2(left - right, w * 2) * 0.8 + m.steer * clamp(m.v / k.top, 0, 1) * (k.top > 8 ? 0.24 : 0.07) - m.roll) * 4 * STEP;
  m.slip = Math.min(1, Math.abs(m.u) / 3);
  move(m, m.x + (Math.sin(h) * m.v + Math.cos(h) * m.u) * STEP, m.z + (Math.sin(h) * m.u - Math.cos(h) * m.v) * STEP, h, env);
}

/// A hull takes the new place if it is free. Otherwise slides along what is in the way when it was met at a slant, and else
/// gives back a fifth of the speed, with the throttle cut for a quarter of a second so that nothing shivers.
function move(m, x, z, h, env) {
  const old = outline(m.type, m.x, m.z, m.h, m.half);
  const free = (px, pz, ph) => outline(m.type, px, pz, ph, m.half).every((p, i) => !env.solid(p[0], p[1]) || env.solid(old[i][0], old[i][1]));       // what already stands inside may leave
  if (free(x, z, h)) { m.x = x; m.z = z; m.h = h; return; }
  const dx = x - m.x, dz = z - m.z, along = Math.hypot(dx, dz) || 1;
  if (Math.abs(m.v) > 0.6) {
    for (const [sx, sz] of Math.abs(dx) > Math.abs(dz) ? [[dx, 0], [0, dz]] : [[0, dz], [dx, 0]]) {
      if (Math.hypot(sx, sz) < along * 0.8 || !free(m.x + sx, m.z + sz, m.h)) continue;
      m.x += sx; m.z += sz; m.v *= 0.985; m.u *= 0.9;
      const line = sx ? Math.PI / 2 : 0, turn = Math.sin(2 * (line - m.h)) * 0.02;        // and comes round to lie along it
      if (free(m.x, m.z, m.h + turn)) m.h += turn;
      return;
    }
  }
  m.hit = Math.abs(m.v);
  m.knock = Math.max(m.knock || 0, m.hit);
  m.v = m.hit > 1.2 ? -m.v * 0.2 : 0;
  m.u = 0;
  m.stun = m.hit > 1.2 ? 0.25 : 0.35;
}

// ------------------------------------------------------------------------------------------------ in the town

const LEFT_ABOUT = 16;                                                // how many of the things one left about are remembered
const NOBODY = [];
const FORD = 0.42;                                                    // metres of water a vehicle still goes through
const AWAY = 1e6;                                                     // metres: where what went to another quarter stands
const NEAR = 2;                                                       // metres from its side: close enough to get on
const MOUNT = 620;                                                    // milliseconds to get on or off
const PROPS = { scooter: 'scooter', parked_van: 'minibus' };          // the street's own, already standing there
const PARKED = { car: 'car', suv: 'car', taxi: 'car', van: 'minibus' };         // and the traffic's
const FLIP = { jukung: -1 };                                          // the models look along +z, the outrigger along -z
const MODEL = { jukung: 'jukung', bike: 'ride_bike', speedboat: 'ride_speedboat', kayak: 'kayak' };       // a bicycle is drawn in its parts (bicycle.js)
const REACH = { bike: 90, speedboat: 320, jukung: 320, kayak: 160 };
const STROKE = 1.35;                                                  // how far round the paddle has gone for each metre of water
const HUNDRED = v => Math.round(v * 100) / 100;

const inside = (ring, x, z) => {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) odd = !odd;
  }
  return odd;
};
const reachTo = (ax, az, bx, bz, x, z) => {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};

/// The streets in cells of 16 m, to know what is under the wheels.
export function pave(traffic) {
  const cells = new Map();
  for (const path of traffic?.paths || []) {
    if (path.kind === RAILWAY || path.lift) continue;
    const half = WIDTH[path.kind] / 2 + 0.4;
    for (let i = 1; i < path.points.length; i++) {
      const [ax, az] = path.points[i - 1], [bx, bz] = path.points[i], seg = [ax, az, bx, bz, half];
      for (let cx = Math.floor((Math.min(ax, bx) - half) / 16); cx <= Math.floor((Math.max(ax, bx) + half) / 16); cx++)
        for (let cz = Math.floor((Math.min(az, bz) - half) / 16); cz <= Math.floor((Math.max(az, bz) + half) / 16); cz++) {
          const key = cx * 100000 + cz;
          (cells.get(key) || cells.set(key, []).get(key)).push(seg);
        }
    }
  }
  return cells;
}

/// The four scooters one may buy (scooters.js draws them).
export const LOOKS = ['flat', 'city', 'sharp', 'touring'];

export class Drive {
  /// `roads`: its streets in cells, when they were laid out before (pave).
  constructor(story, roads = null) {
    this.story = story;
    this.traffic = story.w.traffic;
    this.riding = null;                                               // the vehicle one is on
    this.moment = null;                                               // getting on or off: {from, to, since, off}
    this.first = false;                                               // over the handlebars
    this.fleet = new Map();
    this.around = [];
    this.saidAt = -1e9;
    this.paid = new Set();                                            // what one has hired: it is one's own from then on
    Object.entries(story.town.vehicles).forEach(([id, [type, x, z, h, accent, more]], i) => this.add(id, { m: Object.assign(machine(type, x, z, h), type === 'scooter' ? fit(typeOf(type, i)) : null), accent, loose: true, ...more }));
    for (const p of story.town.scene.props) {                        // still part of the scenery until someone takes one
      if (PROPS[p.model]) this.add(p.id, { m: Object.assign(machine(PROPS[p.model], p.x, p.z, (p.yaw || 0) + Math.PI), fit(typeOf(LEFT[p.model], +p.id.slice(1)))), accent: p.accent, prop: p });
    }
    dressTraffic(this.traffic);
    this.rolling = [];                                                // the traffic within reach, as boxes: nobody walks or drives through it
    if (this.traffic && story.accident !== null) this.traffic.sense = new Priority(this.traffic, { at: () => story.s, folk: (x, z, r) => story.accident?.folk(x, z, r) || [], fleet: () => story.accident?.fleet() || [], open: (x, z) => story.accident?.open(x, z) ?? true, siren: () => story.rescue?.sounding() || null });
    this.lots = this.traffic ? this.traffic.items.map((item, i) => ({ item, id: 't' + i })).filter(({ item }) => !item.cruise && !item.speed && PARKED[KINDS[item.kind]]) : [];
    this.roads = roads || pave(this.traffic);
    this.sacred = [...story.town.scene.sacred.map(({ x, z, hw, hd }) => [[x - hw, z - hd], [x + hw, z - hd], [x + hw, z + hd], [x - hw, z + hd]]), ...(story.w.yards ? story.w.yards() : [])];
    this.wheels = new Wheels(story, this);
    this.env = { solid: (x, z) => this.solid(x, z), hits: (m, x, z, h) => this.wheels.hits(x, z, h, footing(m), this.others), grip: (x, z) => this.grip(x, z), limit: (m, dir) => this.limit(m, dir), slope: m => grade(this.story.w.ground, m.x, m.z, m.h, 0.9), last: () => this.last, deep: (x, z) => this.deep(x, z), swell };
    const { moto } = story.s.city || {};
    if (moto && (moto.in || story.town.of || story.town.id) === story.town.id) this.own(moto);      // before the saved places: it has one too; unless it stands in another quarter (quarters.js)
    this.restore(story.s.fleet);
  }

  add(id, v) {
    v.id = id;
    v.home = [v.m.x, v.m.z, v.m.h];
    this.fleet.set(id, v);
    return v;
  }

  /// Where a scooter for sale stands: x, z and where it looks.
  get stand() { const { stores, garage, start } = this.story.town; return stores[garage]?.stand || [start.x, start.z, start.yaw]; }

  /// The scooter one bought ({ look, paint }), or none. `at`: brought there, full tank; else it keeps its place.
  own(moto, at = null) {
    const old = this.fleet.get('mine');
    if (!moto) { if (old) { if (this.riding === old) { this.riding = this.moment = null; this.dash(); } this.fleet.delete('mine'); } return; }
    const m = Object.assign(machine('scooter', ...(at || (old ? [old.m.x, old.m.z, old.m.h] : this.stand))), fit(moto.look));
    if (old && !at) m.fuel = old.m.fuel;
    if (old) { Object.assign(old.m, m); old.accent = moto.paint; if (at) this.story.save(); } else this.add('mine', { m, accent: moto.paint, loose: true, mine: true });
  }

  // ------------------------------------------------------------------------------ saving

  /// How many things move or are parked here: what tells whether the numbers of a saved game are still the same vehicles'.
  get street() { return this.traffic ? this.traffic.items.length : 0; }

  /// Every vehicle that was moved or used: {on: the one being ridden, at: {id: [x, z, heading, fuel]}, paid: the ones hired,
  /// guests: {id: what came from another quarter of the town}, street: `street`}.
  dump() {
    const at = {}, guests = {};
    for (const [id, { guest }] of this.fleet) if (guest) guests[id] = guest;
    for (const [id, { m, home, sale }] of this.fleet)
      if (!sale && (m.x !== home[0] || m.z !== home[1] || m.fuel !== TYPES[m.type].tank || guests[id])) at[id] = [HUNDRED(m.x), HUNDRED(m.z), Math.round(m.h * 1000) / 1000, HUNDRED(m.fuel)];
    const on = this.riding && !this.moment?.off && !this.riding.sale ? this.riding.id : null;            // one that is being sold for somebody is not kept (gigs.js)
    const hurt = this.scars(id => id, [...this.fleet].filter(([, v]) => !v.sale));
    return on || hurt || Object.keys(at).length || this.paid.size ? { on, at, street: this.street, ...(hurt ? { hurt } : {}), ...(this.paid.size ? { paid: [...this.paid] } : {}), ...(Object.keys(guests).length ? { guests } : {}) } : null;
  }

  /// What is dented here, under the names `name` gives: { id: how (damage.js) }, or null.
  scars(name, of = [...this.fleet]) { const out = {}; for (const [id, v] of of) { const w = written(v.hurt); if (w) out[name(id)] = w; } return Object.keys(out).length ? out : null; }

  /// What was moved here, as things from elsewhere: the next ground has other vehicles standing about, and one's own stay where one left them.
  uproot() {
    const kept = this.dump(); if (!kept) return null;
    const { town } = this.story, name = id => called(id, town.id, HOME, this.fleet.get(id).home), at = {}, guests = {};
    for (const [id, place] of Object.entries(kept.at).sort(([a], [b]) => (a === 'mine') - (b === 'mine')).slice(-LEFT_ABOUT)) {
      const { m, accent, guest } = this.fleet.get(id), look = guest ? guest.look : m.look; at[name(id)] = place;
      if (id !== 'mine') guests[name(id)] = guest || { type: m.type, ...(look ? { look } : {}), accent: /^#[0-9a-f]{6}$/i.test(accent) ? accent : '#8a8f94' };
    }
    if (kept.on && !at[name(kept.on)]) return { ...kept, on: null };
    const hurt = this.scars(name, [...this.fleet].filter(([id]) => at[name(id)])); return { on: kept.on && name(kept.on), at, guests, ...(hurt ? { hurt } : {}) };
  }

  restore(saved) {
    if (!saved || typeof saved !== 'object') return;
    for (const [id, g] of Object.entries(saved.guests || {})) {
      const type = g && Object.hasOwn(TYPES, g.type) && g.type, place = saved.at?.[id];
      if (!type || !/^#[0-9a-f]{6}$/i.test(g.accent) || !Array.isArray(place) || !place.every(Number.isFinite)) continue;
      this.add(id, { m: Object.assign(machine(type, ...place), Object.hasOwn(NAMES, g.look || '') ? fit(g.look) : null), accent: g.accent, loose: true, guest: { type, ...(g.look ? { look: g.look } : {}), accent: g.accent } });
    }
    if (Array.isArray(saved.paid)) this.paid = new Set(saved.paid.filter(id => this.fleet.get(id)?.hire));
    const same = saved.street === undefined ? !this.story.town.plan?.length : saved.street === this.street;       // the scenery's vehicles go by their number: another street, other vehicles
    for (const [id, place] of Object.entries(saved.at || {})) {
      if (!same && /^t\d+$/.test(id)) continue;
      if (!Array.isArray(place) || place.length !== 4 || !place.every(Number.isFinite)) continue;
      const lot = this.lots.find(l => l.id === id), v = this.fleet.get(id) || (lot && this.fromLot(lot));
      if (!v) continue;
      this.take(v);
      Object.assign(v.m, { x: place[0], z: place[1], h: place[2], fuel: clamp(place[3], 0, TYPES[v.m.type].tank) });
    }
    for (const [id, w] of Object.entries(saved.hurt || {})) { const v = this.fleet.get(id), h = read(w); if (v && h) { v.hurt = h; if (v.item) v.item.hurt = h; } }
    const on = this.fleet.get(saved.on);
    if (on) { this.take(on); this.riding = on; this.first = false; this.sync(); this.story.cam.yaw = on.m.h; }
  }

  /// What one drives goes off to another quarter with its rider: here it is out of sight until it comes back.
  send(v) {
    if (this.riding === v) { this.riding = this.moment = null; this.leaving = false; }
    if (v.id === 'mine' || v.guest) this.fleet.delete(v.id); else Object.assign(v.m, { x: AWAY, z: AWAY, v: 0, u: 0 });
    this.dash();
  }

  /// What goes along to another town: the vehicle one drives, and those one left within `reach` metres. Here they are gone;
  /// there they come as { at, guests, on }, like a saved fleet.
  along(to, reach = 260) {
    const { s, town } = this.story, kept = this.dump(), at = {}, guests = {}, hurt = {}; let on = null;
    for (const [id, v] of [...this.fleet]) {
      const ridden = v === this.riding, { m, accent, guest } = v, look = guest ? guest.look : m.look;
      if (!ridden && (!kept?.at[id] || Math.hypot(m.x - s.x, m.z - s.z) > reach)) continue;
      const name = called(id, town.id, to, v.home); at[name] = [HUNDRED(m.x), HUNDRED(m.z), Math.round(m.h * 1000) / 1000, HUNDRED(m.fuel)];
      if (name.includes(':')) guests[name] = guest || { type: m.type, ...(look ? { look } : {}), accent: /^#[0-9a-f]{6}$/i.test(accent) ? accent : '#8a8f94' };
      if (id === 'mine') s.city.moto.in = to;
      if (ridden) on = name; if (written(v.hurt)) hurt[name] = written(v.hurt);
      this.send(v);
    }
    return { at, guests, on, ...(Object.keys(hurt).length ? { hurt } : {}) };
  }

  /// Everything back where it stood, with a full tank.
  reset() {
    this.riding = this.moment = null; this.paid.clear();
    for (const [id, v] of this.fleet) if (v.guest) this.fleet.delete(id);
    for (const v of this.fleet.values()) { const fresh = machine(v.m.type, ...v.home); Object.assign(v.m, fresh); v.hurt = null; if (v.item) v.item.hurt = null; }
    this.dash();
  }

  // ------------------------------------------------------------------------------ what the town is made of

  grip(x, z) {
    const near = this.roads.get(Math.floor(x / 16) * 100000 + Math.floor(z / 16));
    if (near && near.some(([ax, az, bx, bz, half]) => reachTo(ax, az, bx, bz, x, z) < half)) return GRIP.road;
    if (this.story.city?.lots?.at(x, z)) return GRIP.road;          // a car park is as firm as a street
    const { coast } = this.story, off = coast.off(x, z);
    return off > -coast.surf - 6 ? GRIP.wet : off > -coast.sand ? GRIP.sand : GRIP.soil;
  }

  /// Water a hull floats on. Between it and the dry beach lies a strip where a boat is pushed rather than sailed.
  deep(x, z) { return this.story.w.sea(x, z) || !!this.traffic?.water?.wet(x, z); }

  temple(x, z) {
    let best = Infinity;
    for (const ring of this.sacred) {
      if (Math.hypot(ring[0][0] - x, ring[0][1] - z) > 140) continue;
      let d = Infinity;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) d = Math.min(d, reachTo(ring[j][0], ring[j][1], ring[i][0], ring[i][1], x, z));
      best = Math.min(best, inside(ring, x, z) ? -d : d);
    }
    return best;
  }

  /// Is there something at (x, z) that a hull cannot pass?
  solid(x, z) {
    const s = this.story;
    if (s.brink?.at(x, z)) return true;                  // the foot of a cliff
    const wet = s.coast.off(x, z) > 1 - s.coast.surf || this.deep(x, z);
    if (!wet || !(x > s.w.bounds.minX && x < s.w.bounds.maxX && z > s.w.bounds.minZ && z < s.w.bounds.maxZ)) return true;
    return s.coast.pier(x, z, 2.6) || s.solidAt(x, 0.4, z) || this.bump(x, z, 0.1);
  }

  /// A vehicle as a box on the ground.
  boxOf(m) { const [l, w] = footing(m); return box(m.x, m.z, m.h, [l, w], m.v, MASS[m.type] || MASS.car); }

  /// Why wheels may not go on at (x, z) though nothing stands there: 'cliff', 'temple' (its court is crossed on foot), 'edge'
  /// (the next ground is still on its way), 'water' (over the hubs); null when they may. A street that runs through a court is a street.
  bars(x, z) {
    const s = this.story, r = s.reach;
    if (s.brink?.at(x, z)) return 'cliff';
    if (r && !(x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ)) return 'edge';
    if (this.temple(x, z) < 0 && this.grip(x, z) !== GRIP.road) return 'temple';
    return (s.roam?.depth?.(x, z) || 0) > FORD ? 'water' : null;
  }

  /// How far `m` may still go the way it is going before something bars it, looking no further than it needs to stop: metres.
  /// Looked at once a frame; a wall is not its business (wheels.js).
  sight(m) {
    const dir = Math.sign(m.v) || 1, [l] = size(m), s = Math.sin(m.h) * dir, c = -Math.cos(m.h) * dir, far = 1.6 + m.v * m.v / 7; this.barred = null; this.way = dir;
    const here = this.bars(m.x, m.z);
    if (here) { if (here === 'temple' && this.temple(m.x + s, m.z + c) < this.temple(m.x, m.z)) { this.barred = here; return 0; } return Infinity; }       // it is in it already: it may leave whichever way it can, but goes no further into a temple
    for (let d = 0, clear = 0; ; clear = d, d = Math.min(far, d + 0.8)) {
      const why = this.bars(m.x + s * (l + d), m.z + c * (l + d));
      if (!why) { if (d >= far) return Infinity; continue; }
      this.barred = why; for (let k = 0; k < 4 && d > clear; k++) { const half = (clear + d) / 2; if (this.bars(m.x + s * (l + half), m.z + c * (l + half))) d = half; else clear = half; }
      return Math.max(0, clear - 0.15);
    }
  }

  /// Does a vehicle stand at (x, z), left by someone or part of the scenery? Whoever is already against it may walk away.
  bump(x, z, room, fromX, fromZ) {
    const against = m => {
      if (Math.abs(m.x - x) > 6 || Math.abs(m.z - z) > 6) return false;
      const d = gap(m, x, z);
      if (d >= room) return false;
      if (fromX === undefined) return true;
      const was = gap(m, fromX, fromZ);
      return was >= room || Math.hypot(x - m.x, z - m.z) < Math.hypot(fromX - m.x, fromZ - m.z);
    };
    for (const v of this.fleet.values()) if (v !== this.riding && against(v.m)) return true;
    for (const b of this.rolling) { const hit = touch(b, x, z, room); if (hit && (fromX === undefined || hit.deep > (touch(b, fromX, fromZ, room)?.deep || 0))) return true; }
    return this.lots.some(lot => !lot.item.free && !this.fleet.has(lot.id) && lot.item.px !== undefined && Math.abs(lot.item.px - x) < 6 && Math.abs(lot.item.pz - z) < 6 && against(this.lotMachine(lot)));
  }

  /// The most speed allowed going `dir`: it falls to nothing before what bars the way (sight), or somebody who lies there; afloat, before a person.
  limit(m, dir) {
    const k = TYPES[m.type], half = size(m), s = Math.sin(m.h) * dir, c = Math.cos(m.h) * dir;
    let most = Infinity; this.last = false;
    for (const o of k.boat ? this.around : NOBODY) {               // on wheels, whoever stands there steps aside or is hit (bodies.js)
      if (o.long) continue;
      const dx = o.x - m.x, dz = o.z - m.z, ahead = dx * s - dz * c - half[0];
      if (ahead < 13 && ahead > -half[0] && Math.abs(dx * c + dz * s) < half[1] + 0.6) most = Math.min(most, Math.max(0, (ahead - 0.8) * 1.4));
    }
    if (k.boat) return most;
    if (this.story.bodies?.lying(m.x + s * (half[0] + 0.45), m.z - c * (half[0] + 0.45), half[1] + 0.55)) most = 0;       // nobody drives over someone who lies there
    if (this.barred && dir === this.way) {
      const left = this.room - Math.hypot(m.x - this.from[0], m.z - this.from[1]); most = Math.min(most, left < 0.05 ? 0 : Math.sqrt(2 * 3.4 * left)); this.last = left < 0.6;
      if (left < 2.5) this.refused = this.barred;
    }
    return most;
  }

  // ------------------------------------------------------------------------------ getting on and off

  /// The closest vehicle one could take from here, with how far its side is.
  offer() {
    if (this.riding || this.moment || this.story.drunk?.down) return null;
    const { x, z } = this.story.s;
    let best = null, nearest = NEAR;
    const look = (m, found) => { const d = Math.hypot(m.x - x, m.z - z) < 9 ? gap(m, x, z) : 99; if (d < nearest) { nearest = d; best = found; } };
    for (const v of this.fleet.values()) look(v.m, v);
    for (const lot of this.lots) if (!lot.item.free && lot.item.px !== undefined && Math.hypot(lot.item.px - x, lot.item.pz - z) < 9) look(this.lotMachine(lot), lot);
    if (!best) return null;
    const m = best.m || this.lotMachine(best);
    return { v: best, d: nearest, the: best.mine ? 'your scooter' : NAMES[m.look] || TYPES[m.type].the, fee: this.fee(best) };
  }

  /// What it costs to take, for one that is for hire and not paid yet.
  fee(v) { return v.hire && !this.paid.has(v.id) ? v.hire : 0; }

  lotMachine({ item }) {
    const at = item.px !== undefined ? [item.px, item.pz, item.hx, item.hz] : this.traffic.place(item);
    return Object.assign(machine(PARKED[KINDS[item.kind]], at[0], at[1], Math.atan2(at[2], -at[3])), fit(item.look));
  }

  fromLot(lot) { return this.fleet.get(lot.id) || this.add(lot.id, { m: this.lotMachine(lot), item: lot.item, accent: lot.item.rgb && '#' + lot.item.rgb.map(v => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join('') }); }       // its colour goes along where the traffic does not

  /// Out of the scenery or of the parked traffic, into the visitor's hands.
  take(v) {
    if (v.loose) return;
    v.loose = true; v.hurt ||= v.item?.hurt || null;
    if (v.item) v.item.free = true;
    if (v.prop) this.story.gone.add(v.prop);
  }

  board(found) {
    const v = found.item && !found.m ? this.fromLot(found) : found, s = this.story, fee = this.fee(v);
    if (fee) {
      const { eco } = s.bazaar, k = TYPES[v.m.type];
      if (!eco.pay(fee, named(s.town, v.from) || 'The rental', 'ride', `Rental: ${k.the}`)) { s.toast(`You are ${rp(fee - eco.balance)} short to rent ${k.the}.`, 3000); return; }
      this.paid.add(v.id); s.bazaar.ui();
    }
    this.take(v);
    if (v.m.down) Object.assign(v.m, { down: false, roll: 0, y: 0 });     // picked up from the ground
    this.moment = { from: [s.s.x, s.s.z, s.heading], since: s.now, off: false };
    this.riding = v;
    this.first = false;
    this.leaving = false;
    s.close();
    s.save();
    if (s.drunk.b >= WARN) s.toast('You’ve had too much to drink to drive: leave it there and walk.', 4200);
    else if (fee) s.toast(`Paid, ${rp(fee)}: ${TYPES[v.m.type].the} is yours for the stay.`, 3600);
    else if (v.m.type === 'kayak') s.toast('Paddle: left thumb or WASD / arrows. Come back to the shore to get off.', 3200);
    else s.toast(TYPES[v.m.type].tank ? 'Go and steer: left thumb or WASD / arrows' : 'Pedal: left thumb or WASD / arrows', 2600);
  }

  /// Asks to get off: the vehicle brakes first, then the first free spot beside it is taken.
  leave() {
    if (!this.riding || this.moment) return;
    this.leaving = true;
  }

  /// Off it at once: it stays where it is, one goes elsewhere.
  park() { if (!this.riding) return; Object.assign(this.riding.m, { v: 0, u: 0 }); this.riding = this.moment = null; this.leaving = false; this.dash(); }

  /// The first free spot beside the vehicle, or null.
  beside() {
    const { m } = this.riding, k = TYPES[m.type], half = size(m), s = this.story, sin = Math.sin(m.h), cos = Math.cos(m.h);
    for (const more of k.boat ? [0.8, 1.6, 2.6, 3.8, 5] : [0.65, 1.1, 1.8, 2.8]) for (const [a, b] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-0.7, -1], [-0.7, 1], [0.7, -1], [0.7, 1]]) {
      const along = a * (half[0] + (b ? 0 : more)), across = b * (half[1] + more), x = m.x + sin * along + cos * across, z = m.z - cos * along + sin * across;
      if (this.bump(x, z, 0.5) || gap(m, x, z) < 0.5 || !s.open(x, z)) continue;
      return [x, z];
    }
    return null;
  }

  alight() {
    const { m } = this.riding, k = TYPES[m.type], s = this.story, to = this.beside();
    this.leaving = false;
    if (to) {
      const seat = this.seat();
      this.moment = { from: [seat[0], seat[2], m.h], to, since: s.now, off: true, lift: seat[1] - s.w.ground(m.x, m.z) };
      Object.assign(m, { v: 0, u: 0, steer: 0, stun: 0 });
      this.refill(m, k);
      return;
    }
    s.toast(k.boat ? 'Get closer to the shore to get off' : 'No room to get off here', 2600);
  }

  /// What a knock leaves on the machine one drives, and on the other one: `own` its speed before, `it` what it met (accident.js).
  harm(v, own, it, fell = 0) {
    const s = this.story, { m } = v; if (!m.look || TYPES[m.type].boat || !fell && s.now < (v.harmedAt || 0) + 260) return []; v.harmedAt = s.now;
    const rides = s.stage?.rides, two = !!TYPES[m.type].lean, speed = fell ? Math.abs(it?.speed || 0) : closing(it.vx, it.vz, own.vx, own.vz, it.nx, it.nz), now = s.now / 1000;
    const hit = (h, heading, lean, nx, nz, soft, down, at, vel, paint) => {
      const fx = Math.sin(heading), fz = -Math.cos(heading), ahead = -(nx * fx + nz * fz), right = -(-nx * fz + nz * fx), long = lean ? 0.75 : 1.9, wide = lean ? 0.25 : 0.8;
      const broken = knock(h, { two: lean, ahead, right, speed, soft, fell: down }, this.dice || Math.random); if (!broken.length) return broken;
      const a = down ? 0.2 : ahead * long, r = down ? down * 0.4 : right * wide, x = at.x + fx * a - fz * r, z = at.z + fz * a + fx * r;
      rides?.shards.burst(broken, { x, y: s.w.ground(x, z) + (down ? 0.25 : lean ? 0.75 : 0.8), z, vx: vel[0] * 0.8, vz: vel[1] * 0.8, paint, now }); return broken;
    };
    const rgb = c => (typeof c === 'string' ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255) : c || [0.5, 0.5, 0.5]);
    const broken = hit(v.hurt ||= whole(), m.h, two, fell ? 0 : it.nx, fell ? 0 : it.nz, it?.kilos === MASS.foot, fell, m, [own.vx, own.vz], rgb(v.item?.rgb || v.accent)); if (v.item) v.item.hurt = v.hurt;
    const other = !fell && it.item; let theirs = [];
    if (other && other.look && other.hx !== undefined) theirs = hit(other.hurt ||= whole(), Math.atan2(other.hx, -other.hz), KINDS[other.kind] === 'scooter', -it.nx, -it.nz, false, 0, { x: other.px, z: other.pz }, [it.vx, it.vz], rgb(other.rgb));
    const all = [...broken, ...theirs]; if (all.length) { if (all.some(k => /windscreen|crack|lamp|mirror/.test(k))) s.sound?.play('glass', 0, all.includes('windscreen') ? 1 : 0.5); if (speed > 3) s.sound?.play('crunch', 0, Math.min(1, speed / 12)); s.hand?.({ on: 'crash', hard: Math.min(1, speed / 12) }); }
    const line = told(broken); if (line) { v.told = line; s.toast?.(line + '.', 4200); }
    if (broken.length) s.save?.(); return broken;
  }

  /// Off the saddle: the rider beside it, the scooter on its side until someone picks it up.
  /// `how`: a shock did it (accident.js), which then says what follows.
  tumble(how = null) {
    const { m } = this.riding, s = this.story, side = m.roll < 0 ? -1 : 1, to = this.beside();
    if (to) [s.s.x, s.s.z] = to;
    this.harm(this.riding, { vx: Math.sin(m.h) * m.v, vz: -Math.cos(m.h) * m.v }, { speed: Math.max(Math.abs(m.v), how ? 4 : 1.5) }, side);          // it slides on that flank
    Object.assign(m, { v: 0, u: 0, steer: 0, stun: 0, skid: 0, fell: false, roll: 1.32 * side, pitch: 0, y: 0.24, down: true });
    this.riding = this.moment = null;
    this.leaving = false;
    this.dash();
    if (!how) s.drunk.crashed(m, to && (to[0] - m.x) * Math.cos(m.h) + (to[1] - m.z) * Math.sin(m.h) < 0 ? -1 : 1);        // away from the scooter, not onto it
  }

  /// Who sells petrol here, for what floats or for the rest: near enough to `m`, or wherever they are.
  pump(k, m = null) { return this.story.town.fuel.map(f => ({ ...f, n: this.story.npc(f.who) })).find(f => f.n && f.boat === !!k.boat && (!m || Math.hypot(f.n.x - m.x, f.n.z - m.z) < f.reach)); }

  refill(m, k) {
    const mends = this.pump({}, m), v = this.riding, asks = v?.hurt && !k.boat ? cost(v.hurt, !!k.lean) : 0; this.toMend = mends && asks ? { v, asks, n: mends.n } : null;
    if (!k.tank || m.fuel > k.tank * 0.95) return;
    const host = this.pump(k, m);
    this.toFill = host && k.tank - m.fuel > 0.2 ? { m, k, n: host.n } : null;                       // asked once one stands on the ground
  }

  /// The neighbour by whom one stopped sells what the tank lacks.
  sell() {
    const f = this.toFill, r = this.toMend;
    this.toFill = this.toMend = null;
    if (r) { this.story.render(r.n, this.story.bazaar.mend(r.n, r.asks * 1000, r.v.told, () => { r.v.hurt = null; if (r.v.item) r.v.item.hurt = null; r.v.told = ''; this.story.sound?.play('iron'); this.story.save?.(); }), true); return; }
    if (!f) return;
    this.story.render(f.n, this.story.bazaar.fuel(f.n, f.k.tank - f.m.fuel, litres => { f.m.fuel = Math.min(f.k.tank, f.m.fuel + litres); }), true);
  }

  // ------------------------------------------------------------------------------ each frame

  /// Drives, or gets on or off. Null when the visitor is on foot, else whether the view moved.
  step(dt) {
    const s = this.story, v = this.riding;
    this.watch(dt);
    if (this.moment && s.now - this.moment.since >= MOUNT) {
      if (this.moment.off) { [s.s.x, s.s.z] = this.moment.to; this.riding = null; this.moment = null; this.dash(); s.save(); this.sell(); return true; }
      this.moment = null;
    }
    if (!v) return null;
    const input = this.moment ? { go: 0, turn: 0 } : this.leaving ? { go: Math.abs(v.m.v) > 0.4 ? -Math.sign(v.m.v) : 0, turn: 0 } : this.controls();
    const was = v.m.v, x0 = v.m.x, z0 = v.m.z, bent = limps(v.hurt); if (input.go > 0) input.go *= bent.fast; if (bent.pull && Math.abs(was) > 1) input.turn = clamp(input.turn + bent.pull * Math.min(1, Math.abs(was) / 7), -1, 1);
    this.refused = null; this.others = TYPES[v.m.type].boat ? undefined : this.wheels.others(v.m.x, v.m.z);
    this.room = TYPES[v.m.type].boat ? Infinity : this.sight(v.m); this.from = [v.m.x, v.m.z];
    v.m.b = s.drunk.b; this.env.gift = s.talents?.wheels(v.m.type) || null;
    advance(v.m, dt, input, this.env);
    if (v.m.fell) { this.tumble(); return true; }
    if (!TYPES[v.m.type].boat) this.jolt(v, dt);
    const { struck } = v.m; v.m.struck = null;
    if (struck && s.accident?.ridden(v, struck, struck.it) && !this.riding) return true;
    if (!TYPES[v.m.type].boat && this.ran(v, was, x0, z0, dt)) return true;
    if (s.drunk.b >= WARN && Math.abs(v.m.v) > 4) s.bazaar.deed('tipsy', '', 'You’re driving drunk: stop');
    if (this.leaving && Math.abs(v.m.v) < 0.5) this.alight();
    if (this.refused && input.go) this.forbid(this.refused);
    if ((v.m.knock > 5 && !s.accident) || (this.scare > 9 && Math.abs(v.m.v) > 6)) s.bazaar.deed('reckless', '', v.m.knock > 5 ? 'Crash: slow down' : 'You’re brushing past people: slow down');
    v.m.knock = this.scare = 0;
    if (TYPES[v.m.type].tank && v.m.fuel <= 0 && input.go && s.now - this.saidAt > 9000) {
      this.saidAt = s.now;
      s.toast(this.pump(TYPES[v.m.type])?.out || 'Out of petrol', 4200);
    }
    this.sync();
    if (!s.draggedAt || s.now - s.draggedAt > 1400) {
      const d = ((v.m.h - s.cam.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
      s.cam.yaw += d * Math.min(1, dt * (this.first ? 12 : 3.2));
    }
    if (s.now - (this.dashAt || 0) > 120) this.dash();
    return !!this.moment || Math.abs(v.m.v) > 0.02 || was !== 0 || !!TYPES[v.m.type].boat;
  }

  /// Whom it reached on the way from (x0, z0): they go down, it is slowed, and on two wheels one may come off. True when one did.
  ran(v, was, x0, z0, dt) {
    const s = this.story, { m } = v, got = s.bodies?.meet(box(m.x, m.z, m.h, size(m), m.v, MASS[m.type]), x0, z0, dt); if (!got) return false;
    if (!got.level && !got.down) return false;
    const part = clamp((got.part || 0) / Math.max(dt, 1e-3), 0, 1); m.x = x0 + (m.x - x0) * part; m.z = z0 + (m.z - z0) * part;       // where they met, however long the frame was
    if (!got.level) { m.v = 0; return false; } this.scare = 0;
    const kilos = MASS[m.type]; m.v *= kilos / (kilos + MASS.foot * 1.5); m.stun = Math.max(m.stun, 0.2);
    s.bazaar.deed('reckless', '', got.level > 1 ? 'You knocked someone down' : 'You bumped into someone');
    return !!s.accident?.ridden(v, { vx: Math.sin(m.h) * was, vz: -Math.cos(m.h) * was }, { nx: got.nx, nz: got.nz, vx: 0, vz: 0, kilos: MASS.foot }) && !this.riding;
  }

  /// It lies along the road, on its springs; a hole is heard, felt in the hands, and costs a little speed.
  jolt(v, dt) {
    const { m } = v, k = TYPES[m.type], half = (m.base || k.base) / 2, hit = (v.saddle ||= new Saddle()).step(m, dt, this.story.w.ground, [half, -half], k.lean ? 0 : 0.7, m.type === 'bike' ? 3.4 : k.lean ? 2.2 : 1.5);
    if (hit > 0.25) { m.v *= 1 - 0.05 * hit; this.story.sound?.play('thud', 0, 0.4 * hit); this.story.hand?.({ on: 'bump', hard: hit }); }
  }

  controls() {
    const { keys, w: { stick } } = this.story, held = (...codes) => (codes.some(c => keys.has(c)) ? 1 : 0), dead = v => (Math.abs(v) < 0.14 ? 0 : v);
    return { go: clamp(held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown') - dead(stick.y), -1, 1), turn: clamp(held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') + dead(stick.x), -1, 1) };
  }

  /// The visitor goes where the vehicle goes; one drawn by the traffic is told too.
  sync() {
    const { m, item } = this.riding, s = this.story;
    if (!this.moment?.off) { s.s.x = m.x; s.s.z = m.z; }
    s.heading = m.h;
    if (item) this.hand(item, m);
  }

  hand(item, m) {
    Object.assign(item, { x: m.x, z: m.z, dx: Math.sin(m.h), dz: -Math.cos(m.h) });
    this.story.w.stir?.();
  }

  /// Who is near enough to matter, once a frame; those in the way step aside, and the traffic stops for a vehicle.
  watch(dt) {
    const s = this.story, m = this.riding?.m, { x, z } = m || s.s, list = this.around = [];
    if (this.traffic) {                                              // on foot one is seen too: the traffic stops, and lets one know
      this.traffic.walker = m || s.city?.aboard || !s.settled ? null : s.s;
      this.rolling = (this.traffic.sense?.wheels || []).filter(i => i.box && !i.free && !i.gone && Math.abs(i.px - x) < 14 && Math.abs(i.pz - z) < 14).map(i => i.box);
      if (this.traffic.calls) { this.traffic.calls = false; s.sound?.play?.('horn'); s.fauna?.hear?.('horn', x, z); }
    }
    if (!m && ![...this.fleet.values()].some(v => v.item?.free)) { if (this.kept) { this.kept = false; this.traffic?.yieldTo(null, dt); } }
    for (const v of this.fleet.values()) if (v.item?.free && v !== this.riding) Object.assign(v.item, { x: v.m.x, z: v.m.z, dx: Math.sin(v.m.h), dz: -Math.cos(v.m.h) });
    if (m) {
      const half = size(m), fx = Math.sin(m.h), fz = -Math.cos(m.h);
      this.kept = true;
      this.traffic?.yieldTo({ x, z, dx: fx, dz: fz, speed: Math.abs(m.v), long: half[0], wide: half[1] }, dt);
      for (const item of this.traffic?.items || []) {
        if (item.px === undefined || item.free || item.boat || Math.abs(item.px - x) > 24 || Math.abs(item.pz - z) > 24) continue;
        const kind = KINDS[item.kind], person = kind === 'person' || kind === 'walker';
        list.push({ x: item.px, z: item.pz, hx: item.hx, hz: item.hz, long: person ? 0 : kind === 'scooter' ? 1 : 2.4 });
      }
      for (const w of s.stage?.walkers || []) if (w.at) list.push({ x: w.at.x, z: w.at.z });
      for (const n of s.crowd) {
        list.push(n);
        const dx = n.x - x, dz = n.z - z, ahead = dx * fx + dz * fz, across = -dx * fz + dz * fx;
        if (Math.abs(m.v) < 0.6 || s.talking === n || ahead < 0 || ahead > half[0] + 3 + Math.abs(m.v) || Math.abs(across) > half[1] + 1.1) continue;
        if (ahead < half[0] + 5) this.scare = Math.abs(m.v);
      }
    }
  }

  /// Says why it goes no further.
  forbid(why) {
    const s = this.story;
    if (why === 'cliff') { s.brink.edge(); return; }
    if (why === 'edge') { s.roam.edge(); return; }
    if (s.now - this.saidAt < 7000) return;
    this.saidAt = s.now;
    if (why === 'water') { s.toast('The water is over the hubs: any deeper and the engine drowns', 3200); return; }
    const n = s.npc(s.town.guardian) || { name: 'A neighbour', role: 'Temple keeper' };
    s.render(n, { text: 'Engines stop here: the temple’s court is crossed on foot, sarong tied. Leave the vehicle outside, nobody will touch it.', choices: [] }, true);
    clearTimeout(this.hush);
    this.hush = setTimeout(() => { if (s.talking === n && s.remote) s.close(); }, 5200);
  }

  dash() {
    const v = this.riding, box = document.getElementById('story-dash');
    if (!box) return;
    this.dashAt = this.story.now;
    box.hidden = !v;
    document.getElementById('stick-left').setAttribute('aria-label', v ? 'Drive' : 'Walk');
    if (!v) return;
    const k = TYPES[v.m.type];
    box.querySelector('b').textContent = Math.round(Math.abs(v.m.v) * 3.6);
    box.querySelector('i').style.width = (k.tank ? v.m.fuel / k.tank * 100 : 0) + '%';
    box.querySelector('u').hidden = !k.tank;
    box.classList.toggle('low', k.tank > 0 && v.m.fuel < k.tank * 0.15);
    document.getElementById('story-view').hidden = !k.lean;
  }

  // ------------------------------------------------------------------------------ what is seen

  toggleView() { if (this.riding && TYPES[this.riding.m.type].lean) { this.first = !this.first; this.story.w.redraw(); } }

  /// Where the rider sits, in the world.
  seat() {
    const { m } = this.riding, [a, up] = m.seat || TYPES[m.type].seat || [0, 0.6], out = Math.sin(m.roll) * up, tip = m.lie?.pitch || 0, on = a * Math.cos(tip) - up * Math.sin(tip);
    return [m.x + Math.sin(m.h) * on + Math.cos(m.h) * out, this.story.w.ground(m.x, m.z) + m.y + (m.lie?.y || 0) + Math.cos(m.roll) * Math.cos(tip) * up + a * Math.sin(tip), m.z - Math.cos(m.h) * on + Math.sin(m.h) * out];
  }

  /// The camera's wishes: {eye, target} over the handlebars, else how far, how low and how high it stands.
  camera() {
    if (!this.riding) return null;
    const { m } = this.riding, k = TYPES[m.type], [far, pitch, up] = k.cam;
    if (this.first && k.lean && !this.moment) {
      const [x, y, z] = this.seat(), sin = Math.sin(this.story.cam.yaw), cos = Math.cos(this.story.cam.yaw), back = this.story.w.wide() ? 0.12 : 0.5;       // a phone held upright sees less to the sides
      return { eye: [x - sin * back, y + 0.8, z + cos * back], target: [x + sin * 6, y - 1.1, z - cos * 6] };
    }
    return { far: far + Math.abs(m.v) * 0.24, pitch: pitch - clamp((m.lie?.pitch || 0) * 0.5, -0.12, 0.12), up: up + (m.lie?.y || 0) * 0.7 };          // it looks along the road, up a hill or down
  }

  /// The visitor's body while on a vehicle: null on foot, {hidden} inside a car, else where it sits and how it leans.
  rider() {
    if (!this.riding) return null;
    const { m } = this.riding, k = TYPES[m.type], s = this.story, t = this.moment ? clamp((s.now - this.moment.since) / MOUNT, 0, 1) : 1, soft = t * t * (3 - 2 * t);
    const off = this.moment?.off, in_ = off ? 1 - soft : soft, ground = s.w.ground(m.x, m.z);
    if (!k.seat && !this.moment || this.first && t === 1) return { hidden: true };
    const seat = this.seat(), foot = off ? this.moment.to : this.moment?.from || [seat[0], seat[2]], hop = Math.sin(t * Math.PI) * 0.22;
    const state = in_ < 0.4 ? 'walk' : !k.seat ? 'idle' : m.type === 'kayak' ? 'paddle' : k.boat ? 'sail' : m.type === 'bike' ? 'pedal' : 'ride';
    return { x: foot[0] + (seat[0] - foot[0]) * in_, z: foot[1] + (seat[2] - foot[1]) * in_, state, phase: state === 'pedal' || m.type === 'bike' ? this.pedal(m, CADENCE) : m.type === 'kayak' ? this.pedal(m, STROKE) : s.now / 160, hold: state === 'paddle' ? 'hold_paddle' : undefined, heading: m.h, on: m.seat ? { type: m.look, steer: clamp(m.steer, -TURN, TURN) } : null,
             seat: in_ < 0.4 ? null : { y: ground + (seat[1] - ground) * in_ + hop * (1 - in_), roll: m.roll * in_, pitch: (m.pitch + (m.lie?.pitch || 0) * 0.85) * in_ } };
  }

  /// How far the pedals, or the paddle, have gone round: as one has gone along, and not when one rolls back. `rate`: for a metre.
  pedal(m, rate) {
    const [x, z] = this.rolled || [m.x, m.z], gone = (m.x - x) * Math.sin(m.h) - (m.z - z) * Math.cos(m.h);
    this.rolled = [m.x, m.z]; if (gone > 0 && gone < 1) m.turned = (m.turned || 0) + gone * rate;
    return m.turned || 0;
  }

  /// The bicycles and the boats near enough to be seen, for the stage; what has an engine and wheels is drawn by rides.js.
  props(eye) {
    const out = [], stage = this.story.stage;
    for (const v of this.fleet.values()) {
      const { m, accent } = v, name = m.type === 'kayak' && m === this.riding?.m && !this.moment ? 'kayak_bare' : MODEL[m.type], away = Math.hypot(m.x - eye[0], m.z - eye[2]);      // the paddle is in one's hands
      if (!name || away > REACH[m.type]) continue;
      const k = TYPES[m.type], s = FLIP[m.type] || 1, ground = this.story.w.ground(m.x, m.z), afloat = k.boat && this.deep(m.x, m.z);
      if (m.type === 'bike') { const on = v === this.riding && m.lie || rest(v, this.story.w.ground, true); out.push(...bicycle({ x: m.x, y: ground + m.y + (on.y || 0), z: m.z, h: m.h, roll: m.roll, pitch: -m.pitch - on.pitch, turned: m.turned, accent, away, shade: k.half })); continue; }
      out.push({ name: away > 40 && stage?.layer.has(name + '_far') ? name + '_far' : name, x: m.x, z: m.z, y: ground + m.y - (afloat ? k.draught || 0.08 : 0), yaw: m.h + (s > 0 ? Math.PI : 0),
                 roll: m.roll * s, pitch: -m.pitch * s, accent, shade: afloat ? 0 : k.half });
    }
    return out;
  }

  /// Dots for the small map: what one could take, within `reach` metres.
  marks(reach) {
    const { x, z } = this.story.s, near = (a, b) => Math.abs(a - x) < reach && Math.abs(b - z) < reach, out = [];
    for (const v of this.fleet.values()) if (v !== this.riding && near(v.m.x, v.m.z)) out.push([v.m.x, v.m.z]);
    for (const { item } of this.lots) if (!item.free && item.px !== undefined && near(item.px, item.pz)) out.push([item.px, item.pz]);
    return out;
  }
}
