// The drone the visitor flies: how it moves, where each point of view stands, and what it looks
// like. It is a four-rotor air taxi, so there is a cockpit to sit in and a cabin to look around.
// Local frame: +x forward, +y up, +z to the right, in metres, the middle of the body at the origin.

import { triangle, quad, block, brick, beam, drum, duct } from './shapes.js';

export const VIEWS = ['cockpit', 'chase', 'cabin'];
// speeds in m/s; `turn` in radians per second; `ease`: how quickly it answers the stick
export const MODES = {
  cine: { label: 'Ciné', top: 9, side: 6, climb: 4, turn: 0.7, ease: 1.1 },       // about 30 km/h
  normal: { label: 'Normal', top: 28, side: 16, climb: 9, turn: 1.5, ease: 1.8 },  // 100 km/h
  sport: { label: 'Sport', top: 62, side: 30, climb: 18, turn: 1.9, ease: 2.3 },   // 220 km/h
};
const SLIDES = [0.45, -0.45, 0.95, -0.95, 1.35, -1.35];   // how a wall may turn the flight aside
const BELLY = 1.25;                          // from the middle of the body down to the skids
const SPAN = 2.8;                            // half the width that must clear a wall
const CEILING = 600;                         // metres over the ground

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const toward = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
const turnTo = angle => angle - Math.round(angle / (Math.PI * 2)) * Math.PI * 2;
const AROUND = [[0, 0], [SPAN, 0], [-SPAN, 0], [0, SPAN], [0, -SPAN]];

// --------------------------------------------------------------------------- flight

/// `world` answers ground(x, z), top(x, z, y): the highest roof there that starts below y, or
/// -Infinity, and bounds: the district's.
export class Drone {
  constructor() {
    this.mode = MODES.normal;
    this.reset(0, 60, 0, 0);
  }

  reset(x, y, z, yaw) {
    Object.assign(this, { x, y, z, yaw, camYaw: yaw, vx: 0, vy: 0, vz: 0, turnRate: 0, pitch: 0, roll: 0,
                          goal: null, lift: 0, arrived: null });
  }

  /// Where to fly by itself: { x, z, height, name }, height being the monument's.
  goTo(goal) {
    this.goal = goal;
    this.arrived = null;
  }

  /// The stick positions that take the drone to its goal: turn to it, climb over what is in the
  /// way, and stop far enough back to see it.
  steer(world) {
    const { goal, mode } = this;
    const dx = goal.x - this.x, dz = goal.z - this.z, far = Math.hypot(dx, dz) || 1;
    const aim = Math.atan2(dx, -dz), off = turnTo(aim - this.yaw);
    const ground = world.ground(goal.x, goal.z);
    if (goal.stop === undefined) {
      // beyond the monument's own walls on the side it is approached from, then back to see it
      let edge = 0;
      const [bx, bz] = far < 25 ? this.heading.map(v => -v) : [-dx / far, -dz / far];
      const tall = d => world.top(goal.x + bx * d, goal.z + bz * d, 1e4) > ground + goal.height * 0.6;
      while (edge < 200 && tall(edge + 6)) edge += 6;
      goal.stop = edge + Math.max(60, goal.height * 1.4);
    }
    const left = far - goal.stop, way = Math.sign(left), clear = Math.abs(left) > 30 ? 16 : 6;
    // half way up the monument, higher wherever roofs lie between here and there
    let want = ground + Math.max(8, goal.height * 0.5 + 4);
    for (let d = 0; d <= Math.min(Math.abs(left), 320); d += 10) {
      want = Math.max(want, world.top(this.x + Math.sin(aim) * d * way, this.z - Math.cos(aim) * d * way, 1e4) + clear);
    }
    const rise = want - this.y;
    if (Math.abs(left) < 8 && Math.abs(off) < 0.08 && Math.abs(rise) < 8) {
      this.arrived = goal.name;
      this.goal = null;
    }
    const ready = Math.abs(off) < 0.6 && rise < 10;        // turn and climb before setting off
    return {
      // right over it, there is no bearing to take: back off first
      forward: far < 25 ? -0.4 : clamp(left / (mode.top * 1.4), -0.3, 1) * (ready ? 1 : 0.15),
      strafe: 0,
      climb: clamp(rise / 12, -1, 1),
      turn: far < 25 ? 0 : clamp(off * 1.8, -1, 1),
    };
  }

  get heading() { return [Math.sin(this.yaw), -Math.cos(this.yaw)]; }

  get speed() { return Math.hypot(this.vx, this.vy, this.vz); }

  /// Whether a roof stands in the way of the body at (x, z), at the drone's height.
  blocked(x, z, world) {
    return AROUND.some(([dx, dz]) => world.top(x + dx, z + dz, this.y) > this.y - BELLY + 0.05);
  }

  /// The lowest the drone can go where it is: onto the ground, or onto a roof.
  floor(world) {
    let y = world.ground(this.x, this.z);
    for (const [dx, dz] of AROUND) y = Math.max(y, world.top(this.x + dx, this.z + dz, this.y));
    return y + BELLY;
  }

  /// `controls`: forward, strafe, climb and turn, each from -1 to 1. Touching them ends an
  /// automatic flight.
  step(dt, controls, world) {
    if (controls.forward || controls.strafe || controls.climb || controls.turn) this.goal = this.arrived = null;
    else if (this.goal) controls = this.steer(world);
    const mode = this.mode;
    this.turnRate = toward(this.turnRate, controls.turn * mode.turn, 6, dt);
    this.yaw += this.turnRate * dt;
    const [fx, fz] = this.heading, ahead = controls.forward * mode.top, aside = controls.strafe * mode.side;
    this.vx = toward(this.vx, fx * ahead - fz * aside, mode.ease, dt);
    this.vz = toward(this.vz, fz * ahead + fx * aside, mode.ease, dt);
    this.lift = Math.max(0, this.lift - dt);
    this.vy = toward(this.vy, Math.max(controls.climb, this.lift > 0 ? 1 : -1) * mode.climb, 3, dt);

    // a wall turns the flight along itself; pushed hard against one, the drone climbs over it
    let x = this.x + this.vx * dt, z = this.z + this.vz * dt;
    if (this.blocked(x, z, world) && !this.blocked(this.x, this.z, world)) {
      if (controls.forward > 0.6) this.lift = 0.6;
      const clear = SLIDES.map(a => {
        const c = Math.cos(a), k = Math.cos(a) * 0.92, sn = Math.sin(a);
        return [(this.vx * c - this.vz * sn) * k, (this.vx * sn + this.vz * c) * k];
      }).find(([vx, vz]) => !this.blocked(this.x + vx * dt, this.z + vz * dt, world));
      [this.vx, this.vz] = clear || [0, 0];
      x = this.x + this.vx * dt;
      z = this.z + this.vz * dt;
    }
    const { bounds } = world;
    this.x = clamp(x, bounds.minX - 400, bounds.maxX + 400);
    this.z = clamp(z, bounds.minZ - 400, bounds.maxZ + 400);

    const floor = this.floor(world), y = this.y + this.vy * dt;
    this.y = clamp(y, floor, Math.max(floor, world.ground(this.x, this.z) + CEILING));
    if (this.y !== y) this.vy = 0;

    // the body leans into what it is doing
    const forward = this.vx * fx + this.vz * fz, right = this.vz * fx - this.vx * fz;
    this.pitch = toward(this.pitch, -forward / mode.top * 0.17 - controls.forward * 0.05, 4, dt);
    this.roll = toward(this.roll, right / mode.top * 0.3 + this.turnRate * Math.abs(forward) / mode.top * 0.14, 4, dt);
    this.camYaw += turnTo(this.yaw - this.camYaw) * (1 - Math.exp(-5 * dt));
  }

  /// How hard the motors are working, from 0 to 1.
  get effort() {
    return Math.min(1, this.speed / MODES.sport.top + Math.abs(this.vy) / 30 + Math.abs(this.turnRate) * 0.08);
  }

  /// Whether anything is still changing and needs drawing at full rate.
  busy(controls) {
    return controls.forward || controls.strafe || controls.climb || controls.turn || this.goal || this.lift > 0 || this.speed > 0.08 ||
      Math.abs(this.turnRate) > 0.003 || Math.abs(this.pitch) > 0.002 || Math.abs(this.roll) > 0.002 ||
      Math.abs(turnTo(this.yaw - this.camYaw)) > 0.003;
  }

  /// The body's forward, up and right in the world.
  axes() {
    const [fx, fz] = this.heading;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), cr = Math.cos(this.roll), sr = Math.sin(this.roll);
    const forward = [fx * cp, sp, fz * cp], lifted = [-fx * sp, cp, -fz * sp], side = [-fz, 0, fx];
    return [forward, [0, 1, 2].map(k => lifted[k] * cr + side[k] * sr), [0, 1, 2].map(k => side[k] * cr - lifted[k] * sr)];
  }

  place(x, y, z) {
    const [f, u, r] = this.axes();
    return [0, 1, 2].map(k => [this.x, this.y, this.z][k] + f[k] * x + u[k] * y + r[k] * z);
  }

  matrix() {
    const [f, u, r] = this.axes();
    return new Float32Array([...f, 0, ...u, 0, ...r, 0, this.x, this.y, this.z, 1]);
  }
}

// --------------------------------------------------------------------------- points of view

// where the visitor's head is inside the body
const SEATS = { cockpit: { at: [0.8, 0.66, 0], down: 0.14, turn: 0 },
                cabin: { at: [-0.8, 0.94, -0.55], down: 0.2, turn: 0.22 } };

/// `look`: how far the visitor has turned away from straight ahead, and the chase camera's zoom.
/// `aspect` is the screen's width over its height: an upright phone stands further back.
export function dronePose(drone, view, look, world, aspect) {
  const seat = SEATS[view];
  if (seat) {
    const eye = drone.place(...seat.at), yaw = drone.yaw + seat.turn + look.yaw;
    const pitch = clamp(look.pitch - seat.down + drone.pitch * 0.6, -1.3, 1.3), c = Math.cos(pitch);
    const dir = [Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c];
    const lean = drone.roll * 0.7 * Math.cos(look.yaw), [fx, fz] = drone.heading;
    return { eye, target: eye.map((v, k) => v + dir[k] * 10), up: [-fz * Math.sin(lean), Math.cos(lean), fx * Math.sin(lean)] };
  }
  const yaw = drone.camYaw + look.yaw, elevation = clamp(0.36 + look.pitch, -0.05, 1.5);
  const back = [-Math.sin(yaw) * Math.cos(elevation), Math.sin(elevation), Math.cos(yaw) * Math.cos(elevation)];
  const from = [drone.x, drone.y + 0.4, drone.z];
  // the camera drops back a little as the drone gathers speed
  let distance = clamp(15 / Math.min(1, aspect * 1.5), 15, 23) * look.zoom * (1 + Math.min(1, drone.speed / MODES.sport.top) * 0.35);
  for (let d = 3; d <= distance; d += 1) {                     // stay out of the buildings behind
    const p = from.map((v, k) => v + back[k] * d);
    if (world.top(p[0], p[2], p[1]) > p[1] - 0.5) { distance = Math.max(3, d - 1); break; }
  }
  const eye = from.map((v, k) => v + back[k] * distance);
  eye[1] = Math.max(eye[1], world.ground(eye[0], eye[2]) + 1.5);
  return { eye, target: [drone.x + Math.sin(yaw) * 2, drone.y + 0.9, drone.z - Math.cos(yaw) * 2], up: [0, 1, 0] };
}

// --------------------------------------------------------------------------- shapes

export const HUBS = [[1.85, 2.35], [1.85, -2.35], [-1.85, 2.35], [-1.85, -2.35]];
export const ROTOR_HEIGHT = 0.86;
export const PAINTS = { tokyo: [0.91, 0.92, 0.94], paris: [0.12, 0.23, 0.44], newyork: [0.96, 0.76, 0.07],
                        london: [0.77, 0.09, 0.16], denpasar: [0.05, 0.56, 0.52] };
// the dashboard screens: height, then each one's left edge and width
export const SCREEN = { y: 0.088, height: 0.224, left: [-0.43, -0.135, 0.16], width: 0.27 };

/// The body seen from outside: hull, canopy and roof. Not drawn around a visitor who is inside.
function shell() {
  const out = [];
  block(out, -0.62, [-1.55, 1.7, -0.72, 0.72], -0.05, [-1.95, 2.15, -1.02, 1.02], 0);
  brick(out, -1.55, 1.7, -0.68, -0.62, -0.72, 0.72, 2);                                  // belly
  brick(out, -1.96, 2.17, -0.05, 0.08, -1.04, 1.04, 7);                                  // waist
  block(out, -0.45, [2.1, 2.3, -0.55, 0.55], 0.04, [2.1, 2.55, -0.75, 0.75], 0);         // nose
  block(out, 0.08, [-1.95, -1.2, -1.0, 1.0], 0.46, [-1.82, -1.2, -0.88, 0.88], 0);       // behind the cabin
  block(out, 0.08, [-1.2, 2.05, -0.98, 0.98], 0.98, [-0.95, 1.05, -0.74, 0.74], 1);      // canopy
  for (const s of [-1, 1]) {
    beam(out, [2.06, 0.1, 0.985 * s], [1.06, 1.0, 0.745 * s], 0.08, 0);
    beam(out, [0.15, 0.1, 0.99 * s], [0.1, 1.0, 0.75 * s], 0.07, 0);
    beam(out, [-1.2, 0.1, 0.99 * s], [-0.95, 1.0, 0.75 * s], 0.13, 0);
    brick(out, -1.2, 1.75, -0.32, -0.25, 0.97 * s - 0.04, 0.97 * s + 0.04, 4);           // stripe
    brick(out, 2.5, 2.57, -0.2, -0.07, 0.4 * s - 0.11, 0.4 * s + 0.11, 3);               // headlight
  }
  block(out, 0.98, [-0.98, 1.08, -0.76, 0.76], 1.13, [-0.78, 0.82, -0.6, 0.6], 0);       // roof
  drum(out, -0.1, 1.13, 1.22, 0, 0.09, 0.05, 6);                                         // beacon
  return out;
}

/// Tail, arms, fan ducts and skids: seen from outside, and through the windows.
function frame() {
  const out = [];
  beam(out, [-1.8, 0.25, 0], [-2.3, 0.4, 0], 0.18, 0);
  block(out, 0.3, [-2.4, -2.0, -0.05, 0.05], 1.35, [-2.65, -2.3, -0.03, 0.03], 0);       // fin
  brick(out, -2.66, -2.28, 1.05, 1.11, -0.85, 0.85, 7);                                  // tailplane
  for (const [x, z] of HUBS) {
    const s = Math.sign(z);
    beam(out, [x * 0.6, 0.2, s * 0.9], [x, 0.56, z], 0.17, 0);
    drum(out, x, 0.46, 0.8, z, 0.19, 0.15, 2);                                           // motor
    drum(out, x, 0.88, 0.96, z, 0.07, 0.03, 7);                                          // spinner
    duct(out, x, 0.62, 0.96, z, 1.18, 1.3, 0, 7);
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * Math.PI * 2 + 0.5;
      beam(out, [x, 0.66, z], [x + Math.cos(a) * 1.2, 0.66, z + Math.sin(a) * 1.2], 0.05, 7);
    }
    if (x > 0) brick(out, x - 0.09, x + 0.09, 0.73, 0.85, z + s * 1.29, z + s * 1.34, s < 0 ? 6 : 14);
  }
  for (const s of [-1, 1]) {
    beam(out, [-1.5, -1.18, 0.95 * s], [1.65, -1.18, 0.95 * s], 0.1, 7);
    beam(out, [1.65, -1.18, 0.95 * s], [2.02, -0.97, 0.95 * s], 0.1, 7);
    for (const x of [-0.9, 1.1]) beam(out, [x, -0.6, 0.6 * s], [x, -1.18, 0.95 * s], 0.08, 2);
  }
  return out;
}

function rotor() {
  const out = [];
  for (let b = 0; b < 3; b++) {
    const a = b / 3 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const at = (r, chord, y) => [c * r - s * chord, y, s * r + c * chord];
    quad(out, at(0.1, -0.08, 0.015), at(1.0, -0.055, 0.01), at(1.0, 0.055, -0.01), at(0.1, 0.08, -0.015), 2);
    quad(out, at(1.0, -0.055, 0.01), at(1.13, -0.04, 0.01), at(1.13, 0.04, -0.01), at(1.0, 0.055, -0.01), 4);
  }
  return out;
}

/// The blur a spinning rotor leaves, drawn see-through.
function disc() {
  const out = [];
  const at = (k, r) => [Math.cos(k / 24 * Math.PI * 2) * r, 0, Math.sin(k / 24 * Math.PI * 2) * r];
  for (let k = 0; k < 24; k++) triangle(out, [0, 0, 0], at(k + 1, 1.15), at(k, 1.15), 4);
  return out;
}

/// The inside: floor, walls, window frames, dashboard with its screens, seats and the pilot's legs.
function cabin() {
  const out = [];
  quad(out, [-1.75, -0.4, -1], [0.6, -0.4, -1], [0.6, -0.4, 1], [-1.75, -0.4, 1], 11);
  quad(out, [0.6, -0.4, -1], [1.92, -0.4, -0.46], [1.92, -0.4, 0.46], [0.6, -0.4, 1], 11);
  for (const s of [-1, 1]) {
    quad(out, [-1.75, -0.4, 0.98 * s], [0.6, -0.4, 0.98 * s], [0.6, 0.2, 0.98 * s], [-1.75, 0.2, 0.98 * s], 12);
    quad(out, [0.6, -0.4, 0.98 * s], [1.9, -0.4, 0.44 * s], [1.9, 0.3, 0.44 * s], [0.6, 0.2, 0.98 * s], 12);
    beam(out, [-1.75, 0.2, 0.98 * s], [0.6, 0.2, 0.98 * s], 0.06, 7);                    // sills
    beam(out, [0.6, 0.2, 0.98 * s], [1.9, 0.32, 0.44 * s], 0.06, 7);
    beam(out, [1.9, 0.32, 0.44 * s], [1.55, 1.12, 0.36 * s], 0.055, 2);                  // pillars
    beam(out, [0.6, 0.2, 0.98 * s], [0.52, 1.16, 0.8 * s], 0.07, 2);
    beam(out, [-1.2, 0.2, 0.98 * s], [-1.2, 1.15, 0.8 * s], 0.11, 12);
    beam(out, [-1.75, 1.16, 0.8 * s], [0.52, 1.16, 0.8 * s], 0.08, 12);                  // roof rails
    beam(out, [0.52, 1.16, 0.8 * s], [1.55, 1.12, 0.36 * s], 0.06, 2);
  }
  beam(out, [1.9, 0.32, -0.44], [1.9, 0.32, 0.44], 0.06, 2);
  beam(out, [1.55, 1.12, -0.36], [1.55, 1.12, 0.36], 0.07, 2);
  quad(out, [1.91, -0.4, -0.44], [1.91, -0.4, 0.44], [1.91, 0.3, 0.44], [1.91, 0.3, -0.44], 2);
  brick(out, 0.95, 1.35, 1.13, 1.17, -0.18, 0.18, 2);                                    // overhead switches
  for (let k = 0; k < 4; k++) brick(out, 1.02, 1.06, 1.12, 1.13, -0.13 + k * 0.08, -0.1 + k * 0.08, k % 2 ? 6 : 14);
  brick(out, -1.75, 0.2, 1.18, 1.21, -0.8, 0.8, 12);                                     // headliner
  brick(out, -1.8, -1.72, -0.4, 0.5, -0.98, 0.98, 12);                                   // rear wall
  beam(out, [-1.74, 1.12, -0.8], [-1.74, 1.12, 0.8], 0.09, 12);
  beam(out, [-1.74, 0.5, 0], [-1.74, 1.12, 0], 0.07, 12);

  block(out, 0.06, [1.52, 1.9, -0.47, 0.47], 0.34, [1.66, 1.9, -0.45, 0.45], 2);        // dashboard
  brick(out, 1.62, 1.93, 0.34, 0.37, -0.48, 0.48, 2);                                    // glare shield
  brick(out, 1.66, 1.9, -0.4, 0.06, -0.3, 0.3, 2);
  const face = y => 1.512 + (y - 0.06) / 0.28 * 0.14;
  const { y, height, left, width } = SCREEN;
  left.forEach((z, k) => quad(out, [face(y), y, z], [face(y), y, z + width], [face(y + height), y + height, z + width],
                              [face(y + height), y + height, z], 8 + k));
  for (let k = 0; k < 7; k++) brick(out, 1.618, 1.632, 0.348, 0.362, -0.18 + k * 0.06, -0.15 + k * 0.06, k === 3 ? 6 : 14);

  brick(out, 1.15, 1.56, -0.4, -0.07, -0.14, 0.14, 2);                                   // centre console
  brick(out, 0.78, 1.16, -0.2, -0.1, 0.22, 0.34, 11);                                    // armrest and stick
  beam(out, [1.1, -0.1, 0.28], [1.08, 0.12, 0.28], 0.04, 2);
  drum(out, 1.08, 0.12, 0.19, 0.28, 0.035, 0.022, 6);

  brick(out, 0.45, 0.94, -0.38, -0.14, -0.24, 0.24, 11);                                 // pilot's seat
  block(out, -0.14, [0.36, 0.5, -0.23, 0.23], 0.34, [0.32, 0.43, -0.19, 0.19], 11);
  brick(out, 0.31, 0.39, 0.34, 0.47, -0.07, 0.07, 11);                                  // headrest
  for (const s of [-1, 1]) {
    beam(out, [0.7, -0.08, 0.11 * s], [1.14, -0.03, 0.13 * s], 0.13, 13);                // legs
    beam(out, [1.14, -0.03, 0.13 * s], [1.32, -0.38, 0.13 * s], 0.11, 13);
    brick(out, -1.12, -0.6, -0.4, -0.16, 0.5 * s - 0.23, 0.5 * s + 0.23, 11);            // passenger seats
    block(out, -0.16, [-1.2, -1.06, 0.5 * s - 0.23, 0.5 * s + 0.23], 0.56, [-1.3, -1.17, 0.5 * s - 0.2, 0.5 * s + 0.2], 11);
  }
  return out;
}

/// The pilot, seen from the back of the cabin.
function pilot() {
  const out = [];
  block(out, -0.14, [0.5, 0.74, -0.18, 0.18], 0.4, [0.48, 0.7, -0.22, 0.22], 15);
  drum(out, 0.6, 0.4, 0.48, 0, 0.055, 0.05, 5);
  drum(out, 0.6, 0.47, 0.62, 0, 0.085, 0.105, 5);
  drum(out, 0.6, 0.62, 0.72, 0, 0.108, 0.055, 16);
  beam(out, [0.6, 0.735, -0.125], [0.6, 0.735, 0.125], 0.03, 2);                         // headset
  for (const s of [-1, 1]) {
    brick(out, 0.565, 0.635, 0.52, 0.62, 0.118 * s - 0.022, 0.118 * s + 0.022, 2);
    beam(out, [0.6, 0.34, 0.23 * s], [0.82, 0.08, 0.28 * s], 0.09, 15);
    beam(out, [0.82, 0.08, 0.28 * s], [1.07, 0.1, 0.28 * s], 0.075, 15);
  }
  return out;
}

export function droneShapes() {
  const shapes = { shell: shell(), frame: frame(), rotor: rotor(), disc: disc(), cabin: cabin(), pilot: pilot() };
  for (const key in shapes) shapes[key] = new Float32Array(shapes[key]);
  return shapes;
}

// --------------------------------------------------------------------------- shaders

export const DRONE_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aPart;
uniform mat4 uViewProj, uModel;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vLocal;
flat out int vPart;
void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorld = world.xyz;
  vNormal = mat3(uModel) * aNormal;
  vLocal = aPos;
  vPart = int(aPart + 0.5);
  gl_Position = uViewProj * world;
}`;

/// Appended to the renderer's common shader code, which lights, shadows and tones everything alike.
export const DRONE_FS = `
uniform vec3 uPaint;
uniform float uAlpha, uRoll, uPitch, uSpeed, uAltitude, uInside;
uniform vec2 uHeading, uDroneAt;
uniform sampler2D uInfo;
uniform vec4 uBox;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vLocal;
flat in int vPart;
out vec4 outColor;

// the dashboard: an artificial horizon, a map of the district under the drone, and two gauges
vec3 screen(int which) {
  float left = which == 0 ? ${SCREEN.left[0]} : which == 1 ? ${SCREEN.left[1]} : ${SCREEN.left[2]};
  vec2 uv = vec2((vLocal.z - left) / ${SCREEN.width}, (vLocal.y - ${SCREEN.y}) / ${SCREEN.height});
  vec2 q = uv - 0.5;
  if (abs(q.x) > 0.475 || abs(q.y) > 0.47) return vec3(0.02, 0.03, 0.05);        // bezel
  vec2 f = uHeading, r = vec2(-f.y, f.x);
  vec3 back = vec3(0.04, 0.09, 0.16);
  if (which == 0) {
    float line = -q.x * 1.2 * sin(uRoll) + q.y * cos(uRoll) + uPitch * 1.6;
    vec3 col = line > 0.0 ? vec3(0.20, 0.48, 0.88) : vec3(0.47, 0.31, 0.16);
    col = mix(vec3(1.0), col, smoothstep(0.008, 0.018, abs(line)));
    if (abs(q.x) < 0.1 && abs(line) > 0.06 && abs(fract(line * 6.0 + 0.5) - 0.5) < 0.05) col = vec3(0.92);
    if ((abs(q.y) < 0.014 && abs(abs(q.x) - 0.17) < 0.08) || length(q * vec2(1.2, 1.0)) < 0.022) col = vec3(1.0, 0.76, 0.1);
    return col;
  }
  if (which == 1) {
    vec2 at = uDroneAt + r * q.x * 320.0 + f * (q.y + 0.12) * 265.0;
    vec4 t = texture(uInfo, (at - uBox.xy) * uBox.zw);
    vec3 col = mix(back, vec3(0.18, 0.46, 0.78), smoothstep(0.35, 0.65, t.g));
    col = mix(col, vec3(0.20, 0.47, 0.30), t.a);
    col = mix(col, vec3(0.64, 0.74, 0.88), smoothstep(0.25, 0.6, t.r));
    vec2 me = q + vec2(0.0, 0.12);
    if (me.y > -0.06 && me.y < 0.09 && abs(me.x) < (0.09 - me.y) * 0.38) col = vec3(1.0, 0.36, 0.30);
    return col;
  }
  vec3 col = back;
  for (int i = 0; i < 2; i++) {
    float x = i == 0 ? -0.33 : 0.33, level = clamp(i == 0 ? uSpeed : uAltitude, 0.0, 1.0);
    if (abs(q.x - x) < 0.08 && abs(q.y) < 0.38) {
      col = vec3(0.12, 0.19, 0.29);
      if (q.y + 0.38 < level * 0.76) col = i == 0 ? vec3(0.20, 0.86, 0.96) : vec3(1.0, 0.72, 0.22);
      if (fract((q.y + 0.38) / 0.076) < 0.12) col *= 0.5;
    }
  }
  vec2 c = q * vec2(1.2, 1.0), north = vec2(-r.y, -f.y);
  float d = length(c);
  if (abs(d - 0.2) < 0.012) col = vec3(0.55, 0.65, 0.82);
  if (d < 0.19 && dot(c, north) > 0.0 && abs(c.x * north.y - c.y * north.x) < 0.02) col = vec3(1.0, 0.36, 0.30);
  if (d < 0.19 && dot(c, north) < 0.0 && abs(c.x * north.y - c.y * north.x) < 0.014) col = vec3(0.8, 0.86, 0.95);
  return col;
}

void main() {
  if (vPart >= 8 && vPart <= 10) {
    outColor = vec4(finish(lin(screen(vPart - 8)) * 1.15, vWorld), 1.0);
    return;
  }
  vec3 V = normalize(uEye - vWorld);
  vec3 N = normalize(vNormal);
  if (dot(N, V) < 0.0) N = -N;                       // walls are seen from both sides
  vec3 albedo = uPaint, emissive = vec3(0.0);
  float gloss = 0.5;
  if (vPart == 1) { albedo = vec3(0.14, 0.22, 0.33); gloss = 1.0; }
  else if (vPart == 2) { albedo = vec3(0.10, 0.11, 0.13); gloss = 0.08; }
  else if (vPart == 3) { albedo = vec3(0.98, 0.95, 0.84); emissive = albedo * 0.5; }
  else if (vPart == 4) { albedo = vec3(0.93, 0.94, 0.95); gloss = 0.25; }
  else if (vPart == 5) { albedo = vec3(0.79, 0.59, 0.46); gloss = 0.0; }
  else if (vPart == 6) { albedo = vec3(0.92, 0.08, 0.06); emissive = albedo * (0.35 + 0.65 * step(0.75, fract(uTime * 0.9))); }
  else if (vPart == 7) { albedo = vec3(0.70, 0.73, 0.78); gloss = 0.65; }
  else if (vPart == 11) { albedo = vec3(0.14, 0.20, 0.33); gloss = 0.0; }
  else if (vPart == 12) { albedo = vec3(0.60, 0.62, 0.66); gloss = 0.06; }
  else if (vPart == 13) { albedo = vec3(0.16, 0.17, 0.22); gloss = 0.0; }
  else if (vPart == 14) { albedo = vec3(0.05, 0.85, 0.35); emissive = albedo * 0.55; }
  else if (vPart == 15) { albedo = vec3(0.80, 0.38, 0.14); gloss = 0.05; }
  else if (vPart == 16) { albedo = vec3(0.17, 0.11, 0.08); gloss = 0.0; }
  float shade = sunShadow(vWorld, uSunDir) * (1.0 - uInside * 0.45);
  vec3 ambient = mix(uBounce, mix(uHorizon, uZenith, 0.55), N.y * 0.5 + 0.5) * (0.85 + uInside * 0.3);
  vec3 col = lin(albedo) * (uSunColor * max(dot(N, uSunDir), 0.0) * shade * 1.35 + ambient) + lin(emissive);
  if (gloss > 0.0) {
    vec3 R = reflect(-V, N);
    float fresnel = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
    col = mix(col, skyColor(vec3(R.x, abs(R.y), R.z)), fresnel * gloss * (1.0 - uInside * 0.7));
    col += uSunColor * pow(max(dot(R, uSunDir), 0.0), 60.0) * shade * gloss * 0.6;
  }
  outColor = vec4(finish(col, vWorld), uAlpha);
}`;
