// Island Story: going anywhere on foot. One steps up on whatever is knee high, climbs over a garden wall, wades into the sea
// or a river and swims once out of one's depth. What still stops one is what one sees: houses, trees, tall gates, and the
// end of the district's own ground. Only the player roams so; neighbours, dogs and vehicles keep to `story.open`.

import { BREATH, rolled } from './characters.js';

export const STEP = 0.55;                                // metres: a step up one takes without a thought
export const CLIMB = 2.05;                               // and the highest wall one gets over
export const DEEP = 1.22;                                // metres of water in which one swims
export const SWIM = 1.15, CRAWL = 2.1;                   // metres per second in the water, at ease and in a hurry
const FAR = [1, 2, 3, 4.5, 6, 8, 10, 12, 14, 17], ROUND = Array.from({ length: 8 }, (_, k) => [Math.sin(k * Math.PI / 4), Math.cos(k * Math.PI / 4)]);      // metres out, and which way, dry ground is looked for
const TAU = Math.PI * 2, CYCLE = TAU / 1.2;              // the crawl: one cycle of each arm in 1.2 s
const HARD = 8.5;                                         // metres per second: a fall of 3.7 m
const FALL = 9.81, RISE = 2.6, REACH = 1.9, PUSH = 0.2;   // seconds of pushing against a wall before one climbs it
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, f) => a + (b - a) * f, soft = v => { const f = clamp(v, 0, 1); return f * f * (3 - 2 * f); };

/// How deep the sea is `off` metres out from the shore: the beach goes on under it, gentler in a lagoon.
export const seabed = (off, reef = 0) => (off <= 0 ? 0 : Math.min(6, off * (reef ? 0.075 : 0.11)));

/// The ground of a district one may walk on: all that is drawn of it, and never less than the town's own `area`.
export function reachOf(area, bounds, room = 30) {
  if (!bounds || !Number.isFinite(bounds.minX)) return { ...area };
  return { minX: Math.min(area.minX, bounds.minX - room), maxX: Math.max(area.maxX, bounds.maxX + room), minZ: Math.min(area.minZ, bounds.minZ - room), maxZ: Math.max(area.maxZ, bounds.maxZ + room) };
}

export class Roam {
  constructor(story) {
    this.story = story;
    this.up = 0;                                         // how far the feet are above the ground, metres; below it in the water
    this.fall = 0;                                       // metres per second
    this.over = null;                                    // the wall being climbed
    this.pushed = 0;
    this.water = 0;                                      // how deep it is here, evened out
    this.swims = false; this.hard = 0;                   // hard: 0 breaststroke, 1 crawl
    this.flat = 0;                                       // 1: lying in the water, on the way; -1: floating on the back; 0: upright
    this.still = 0;
    this.stroke = 0;
    this.shore = null;                                   // the last dry place one stood on
    this.told = -1e9;
  }

  may(x, z) { const b = this.story.reach; return x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ; }

  /// Metres of water at (x, z): the deeper the further from where it is dry. The water is the one that is drawn, the district's own.
  depth(x, z) {
    const { coast, inland, w } = this.story, dry = w.ground(x, z) / 0.6;      // where the land has a relief, the foot of a cliff may lie over the outline of the sea
    if (dry >= 1 || !inland.at(x, z) || coast.pier(x, z)) return 0;
    let bank = FAR[FAR.length - 1];
    for (const r of FAR) if (ROUND.some(([a, b]) => !inland.at(x + a * r, z + b * r))) { bank = r; break; }
    return coast.known && coast.covers(x, z) && coast.off(x, z) > -40 ? seabed(bank, coast.reef) * (1 - Math.max(0, dry)) : Math.min(1.6, bank * 0.36);      // the bank of a river is steeper than a beach
  }

  /// The top of what one stands on at (x, z), metres in the world, for feet at `feet`: the ground, or something low enough to step on.
  floor(x, z, feet) {
    let y = this.story.w.ground(x, z);
    for (const o of this.story.obstacles.under(x, z)) { const top = o.y + o.top; if (top > y && top <= feet + STEP) y = top; }
    return y;
  }

  get feet() { return this.story.w.ground(this.story.s.x, this.story.s.z) + Math.max(0, this.up); }

  /// Whether a body fits at (x, z) with its feet as high as they are now: nothing taller than a step, no house, inside the district.
  passes(x, z, from = null, feet = this.feet) {
    const st = this.story;
    return this.may(x, z) && !st.obstacles.hit(x, z, st.girth, from, feet + STEP) && st.roomy(x, z);
  }

  /// Whether what stops one at (x, z) is slim enough to walk round.
  narrow(x, z) { const st = this.story, o = st.obstacles.hit(x, z, st.girth, st.s, this.feet + STEP); return !!o && (o.r || Math.max(o.hw, o.hd)) < 0.65; }

  /// Where one comes down on the other side of what stands ahead, going along (dx, dz): { x, z, top }, or null.
  beyond(dx, dz) {
    const st = this.story, { x, z } = st.s, feet = this.feet; let top = -Infinity;
    if (st.w.room?.(x, z)) return null;                  // nobody climbs a shop's counter
    for (let t = 0.25; t <= 0.8; t += 0.11) {            // a cliff: the next hold up, a body's reach at a time
      const px = x + dx * t, pz = z + dz * t, y = st.w.ground(px, pz);
      if (y - feet > STEP && y - feet < CLIMB && this.passes(px, pz, null, y)) return { x: px, z: pz, top: y };
    }
    for (let t = 0.1; t <= REACH; t += 0.1) {
      const px = x + dx * t, pz = z + dz * t, o = st.obstacles.hit(px, pz, st.girth, null, feet + STEP);
      if (!this.may(px, pz) || !st.roomy(px, pz)) return null;
      if (o) { if (!o.climb || o.y + o.top - feet > CLIMB) return null; top = Math.max(top, o.y + o.top); }
      else if (top > -Infinity && !st.crowd.some(n => Math.hypot(n.x - px, n.z - pz) < 0.7)) return { x: px, z: pz, top };
    }
    if (top === -Infinity) return null;
    const px = x + dx * 0.9, pz = z + dz * 0.9;          // too wide to get over in one go: one stands on it
    return this.floor(px, pz, top) >= top - 0.05 ? { x: px, z: pz, top } : null;
  }

  /// On a seat, a saddle, a bed: the ground has nothing to say.
  rest() { this.up = this.fall = this.water = this.flat = 0; this.swims = false; this.over = null; }

  /// The ground went down by `by` metres under one's feet: more than a step, and one is in the air.
  dropped(by) { if (by > STEP && !this.swims) this.up += by; }

  /// Called when one pushes along (dx, dz) and gets nowhere.
  against(dx, dz, dt) {
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const st = this.story, { x, z } = st.s;
    if (!this.may(x + dx * 0.8, z + dz * 0.8)) this.edge();
    if (st.brink?.at(x + dx * 0.8, z + dz * 0.8)) { st.brink.edge(); return false; }
    if ((this.pushed += dt) < PUSH || this.swims || st.city?.jobs.carrying) return false;
    const to = this.beyond(dx, dz); this.pushed = 0;
    if (!to) return false;
    const low = this.feet, high = to.top - low;
    this.over = { from: [x, z], to: [to.x, to.z], low, top: to.top, t: 0, long: 0.55 + 0.35 * high, high, heading: Math.atan2(dx, -dz) };
    return true;
  }

  edge() { const st = this.story; if (st.now - this.told > 9000) { this.told = st.now; st.toast?.('More of Bali is on its way. One moment…', 3200); } }

  /// The climb itself; true while it lasts.
  climbing(dt) {
    const o = this.over; if (!o) return false;
    const st = this.story, s = st.s; o.t = Math.min(1, o.t + dt / o.long);
    const u = o.t, go = 0.28 * soft(u / 0.4) + 0.72 * soft((u - 0.38) / 0.5);
    s.x = mix(o.from[0], o.to[0], go); s.z = mix(o.from[1], o.to[1], go);
    const land = this.floor(o.to[0], o.to[1], o.top), y = u < 0.55 ? mix(o.low, o.top, soft(u / 0.5)) : mix(o.top, land, soft((u - 0.62) / 0.38) ** 1.4);
    this.up = y - st.w.ground(s.x, s.z); this.fall = 0; st.heading = o.heading;
    if (u >= 1) { this.over = null; this.up = land - st.w.ground(s.x, s.z); st.speed = 0.6; }
    return true;
  }

  /// Each frame, after one has moved: the height of the feet, the water. `speed`: metres per second.
  step(dt, speed) {
    if (this.over) return;
    const st = this.story, { x, z } = st.s, ground = st.w.ground(x, z), deep = this.depth(x, z);
    this.water += (deep - this.water) * Math.min(1, dt * 5);
    const was = this.swims; this.swims = this.water > (was ? DEEP - 0.22 : DEEP);
    if (deep < 0.2 && st.open(x, z)) this.shore = [x, z];
    if (this.water > 0.04) {                             // in the water: the feet go down with the ground under it
      const to = -Math.min(this.water, DEEP + 0.1); this.up += (to - this.up) * Math.min(1, dt * 7); this.fall = 0;
    } else {
      const floor = this.floor(x, z, ground + Math.max(0, this.up)) - ground;
      if (this.up < floor) { this.up = Math.min(floor, this.up + Math.max(RISE, speed * 1.6) * dt); this.fall = 0; }
      else if (this.up > floor) {
        this.fall += FALL * dt; this.up = Math.max(floor, this.up - this.fall * dt);
        if (this.up === floor) { if (this.fall > HARD) { st.drunk?.fall('fall', 1); st.body?.hurt?.(Math.min(40, (this.fall - HARD) * 4)); } this.fall = 0; }      // a long way down: one lands badly
      }
      if (Math.abs(this.up) < 1e-3) this.up = 0;
    }
    if (this.swims) {
      const going = speed > 0.25; this.still = going ? 0 : this.still + dt;
      const to = going ? 1 : this.still > 7 ? -1 : 0;    // left alone a while, one lies back and floats
      this.flat += clamp(to - this.flat, -dt * 1.5, dt * 1.5);
      this.hard += clamp((speed > (SWIM + CRAWL) / 2 ? 1 : 0) - this.hard, -dt * 2, dt * 2);
      this.stroke = (this.stroke + dt * (going ? mix(2.2 + speed * 1.5, CYCLE * clamp(speed / CRAWL, 0.8, 1.1), this.hard) : 1.7)) % (TAU * BREATH);       // it never adds up
    } else { this.flat = this.hard = 0; this.still = 0; }
    if (was !== this.swims) st.toast?.(this.swims ? 'You’re swimming' : 'You can stand', 1400);
  }

  /// How fast one goes for a pace asked on land, `run`: in a hurry.
  pace(v, run) {
    if (this.swims) return v > 0.05 ? (run ? CRAWL : SWIM) * Math.min(1, v / 1.2) : 0;
    return v * (1 - 0.6 * clamp(this.water / DEEP, 0, 1));
  }

  /// How the body is held, for characters.js: null on dry ground.
  body(size = 1) {
    const o = this.over, st = this.story;
    if (o) return { state: 'climb', clip: 'idle', phase: o.t, y: this.up, tall: o.high };
    if (!this.swims) return Math.abs(this.up) > 0.004 ? { y: this.up } : null;
    const f = this.flat, k = soft(Math.abs(f)), bob = 0.025 * Math.sin(st.now / 700), lie = f >= 0 ? 1.36 : -1.4;
    const back = 0.82 * k * Math.sin(Math.abs(lie)) * size * Math.sign(lie), h = st.heading;                          // the middle of the body stays where one is
    return { state: 'swim', clip: 'idle', phase: this.stroke, pace: f < 0 ? -1 : k + this.hard * k, x: st.s.x - Math.sin(h) * back, z: st.s.z + Math.cos(h) * back,
      y: mix(-1.36, f >= 0 ? -0.33 : -0.2, k) * size + bob, tilt: { pitch: lie * k, roll: f > 0 ? rolled(this.stroke) * soft(this.hard) * k : 0, y: 0 } };
  }

  /// What the water shows of whoever is in it (wake.js), or null.
  wake(light) {
    if (this.water < 0.06 || this.over) return null;
    const st = this.story, { x, z } = st.s;
    return { x, y: st.w.ground(x, z), z, deep: this.water, heading: st.heading, speed: st.speed, lie: soft(Math.abs(this.flat)), t: st.now / 1000, light };
  }

  /// How much lower the camera looks from.
  get low() { return this.swims ? -0.95 : clamp(this.up, -1.1, 2.4); }
}
