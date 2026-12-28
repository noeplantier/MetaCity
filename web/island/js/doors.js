// Island Story: doors. The two leaves of a yard's gate, the glass doors of a cash machine, the dark ones of a karaoke, the
// teak ones of a spa. Each turns on its own hinges, has its weight and swings to rest; a hand goes to the handle and pushes,
// and nobody goes through before there is room. Those of a shop fall shut behind one; a gate stays as it was left, for a
// while. On the door of a house one knocks, and somebody answers: kindly, then less so.
//
// A door stands at (x, z), its opening along (ux, uz) and `half` to each side; `a` is how far its leaves are open, positive
// towards (-uz, ux). `side(p)` is positive on that side too.
import { gait } from './characters.js';
import { aside } from './handover.js';
import { model } from './activities.js';
import { brick } from './shapes.js';
import { rod, turned } from './refine.js';

const wrap = v => Math.atan2(Math.sin(v), Math.cos(v)), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/// For each kind: how far it opens, how fast it is pushed and how it falls shut, where its handle is (`in` from the free edge, `up` above the floor,
/// `out` of the leaf), how a hand takes it, whether it shuts by itself, how it sounds.
export const KINDS = {
  gate: { wide: 1.36, push: 15, damp: 6.2, shut: 0, in: 0.17, up: 1.32, out: 0.03, how: 'lay', sound: 'creak', name: 'the gate' },
  glass: { wide: 1.44, push: 24, damp: 7, shut: 5.5, in: 0.09, up: 1.08, out: 0.055, how: 'hold', thick: 0.014, sound: 'swing', name: 'the door' },
  dark: { wide: 1.44, push: 17, damp: 6.6, shut: 4.2, in: 0.1, up: 1.08, out: 0.06, how: 'hold', thick: 0.016, sound: 'swing', name: 'the door' },
  teak: { wide: 1.4, push: 17, damp: 6.4, shut: 3.6, in: 0.16, up: 1.3, out: 0.03, how: 'lay', sound: 'creak', name: 'the door' },
};
export const THROUGH = 0.62;                                     // radians: from there on a body goes through
const NEAR = 26, STAND = 0.52, PACE = 1.3, LINGER = 22;          // metres: doors that move; how close one stands to push; metres a second; seconds a gate stays open once one has gone
const FEEL = 0.3, REACHED = 0.42;                                // metres round a body; seconds until the hand is there

/// Which side of the door somebody is on, and how far along it.
export const side = (d, x, z) => (z - d.z) * d.ux - (x - d.x) * d.uz;
export const along = (d, x, z) => (x - d.x) * d.ux + (z - d.z) * d.uz;

/// How the leaf hinged at `s` (-1, 1) lies: its hinge, and the way from there to its free edge.
export function leaf(d, s, a = d.a) {
  const c = Math.cos(a), n = Math.sin(a);
  return { x: d.x + s * d.half * d.ux, z: d.z + s * d.half * d.uz, dx: -s * c * d.ux - n * d.uz, dz: -s * c * d.uz + n * d.ux };
}
/// Where the hand goes on that leaf, for whoever stands on the side `w` (-1, 1).
export function handle(d, s, w, a = d.a) {
  const k = KINDS[d.kind], l = leaf(d, s, a), r = d.half - k.in, out = k.out * w * -s;      // square to the leaf, towards them
  return { x: l.x + l.dx * r - l.dz * out, y: d.y + k.up, z: l.z + l.dz * r + l.dx * out };
}

/// One moment of its swing: a spring towards where it is wanted, and what brakes it.
export function swing(d, dt) {
  const k = KINDS[d.kind], shut = d.to === 0, was = d.a;
  for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
    const t = Math.min(left, 1 / 120), pull = shut ? k.shut || 7 : k.push;
    d.v += ((d.to - d.a) * pull - d.v * (shut ? 2 * Math.sqrt(pull) * 0.92 : k.damp)) * t; d.a += d.v * t;
    if (Math.abs(d.a) > k.wide + 0.06) { d.a = Math.sign(d.a) * (k.wide + 0.06); d.v *= -0.25; }                // against its stop
  }
  if (shut && Math.abs(d.a) < 0.012 && Math.abs(d.v) < 0.12) { d.a = d.v = 0; }
  return was !== d.a;
}

/// What a voice says behind the door of a house, by the hour and by how often one has knocked: warm, puzzled, tired of it.
export const ANSWERS = {
  morning: ['Good morning! Mind the offering on the step, please.', 'One moment, the rice is on the fire!', 'Is that you, Kadek? The gate was open!', 'Good morning, friend. My husband is at the temple until ten.', 'Coming, coming! Let me put the baby down.'],
  day: ['Who is it? … Ah, a visitor! Everybody is at work, come back at sunset.', 'Yes? If it’s about the scooter, it’s still for rent!', 'We’re weaving for the ceremony, sorry. Hands full of palm leaves!', 'Hello, hello! Too hot to open, talk to me through the door.', 'The warung is next door, friend. But thank you for knocking so nicely.'],
  evening: ['Good evening! We’re eating. Have you eaten yet?', 'Who’s there? Grandmother says you may borrow the lamp again.', 'Come tomorrow, friend, the children are in their bath.', 'Sst, the gamelan starts at eight. See you there?'],
  night: ['… Do you know what time it is?', 'Who’s there? Go to bed, friend. The dog has barely closed one eye.', 'If it’s a gecko, it knocks very politely.', 'It’s the middle of the night. Is somebody hurt?'],
};
export const AGAIN = ['Yes, yes, I heard you the first time.', 'Still you? I’m smiling, but I’m tired.', 'Please. The baby is asleep now, and I’d like her to stay that way.', 'That is enough, friend. I’m not opening. Good day to you.', '…'];
const LEFT = ['Close the gate, please! The chickens!', 'Who left the gate open? The dog is in the kitchen again!', 'The gate, friend! Were you born in a rice field?'];
/// Which of them, by the clock and by the light outside.
export const hourly = (h, sky = null) => { const v = byClock(h); return sky === 'evening' ? (v === 'night' ? v : 'evening') : sky && (v === 'night' || v === 'evening') ? 'day' : v; };
const byClock = h => (h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 18 ? 'day' : h >= 18 && h < 22 ? 'evening' : 'night');

export class Doors {
  constructor(story) { this.story = story; this.known = new Map(); this.act = null; this.at = null; this.shops = []; this.says = null; this.knocks = new Map(); this.moved = 0; }

  reset() { this.known.clear(); this.act = null; this.at = null; this.shops = []; this.says = null; this.knocks.clear(); }

  /// The doors of the shops around, looked up again every few steps.
  around() {
    const { x, z } = this.story.s; if (this.at && Math.hypot(x - this.at[0], z - this.at[1]) < 3) return this.shops;
    this.at = [x, z]; this.shops = [];
    for (const room of this.story.w.rooms || []) for (const [i, [kind, px, pz, half, y]] of (room.doors || []).entries()) if (Math.hypot(px - x, pz - z) < NEAR + 4) {
      const key = `${room.at[0].toFixed(1)},${room.at[1].toFixed(1)},${i}`; let d = this.known.get(key);
      if (!d) this.known.set(key, d = { key, kind, x: px, z: pz, y, ux: room.at[2], uz: room.at[3], half, a: 0, v: 0, to: 0, idle: 0, room });
      this.shops.push(d);
    }
    const list = this.story.w.things?.door || []; this.houses = [];
    for (let i = 0; i < list.length; i += 7) if (Math.abs(list[i] - x) < 9 && Math.abs(list[i + 2] - z) < 9) this.houses.push({ key: 'h' + i, x: list[i], y: list[i + 1], z: list[i + 2], ux: Math.cos(list[i + 4]), uz: -Math.sin(list[i + 4]) });
    return this.shops;
  }

  /// The gate that is the thing number `i` of its list, as a door.
  gate(i) {
    const key = 'g' + i; let d = this.known.get(key);
    if (!d) { const [x, y, z, long, angle] = this.story.w.things.gate.subarray(i, i + 7); this.known.set(key, d = { key, kind: 'gate', i, x, y, z, ux: Math.cos(angle), uz: -Math.sin(angle), half: 0.68 * long, a: 0, v: 0, to: 0, idle: 0 }); }
    return d;
  }
  /// How far the leaves of that gate are open, for refine.js; and whether one walks through it, for obstacles.js.
  turned(i) { return this.known.get('g' + i)?.a || 0; }
  ajar(i) { return Math.abs(this.turned(i)) > THROUGH; }

  /// Every door within `far` metres of (x, z).
  near(x, z, far = 1.9) {
    const out = this.around().filter(d => Math.hypot(d.x - x, d.z - z) < far);
    for (const o of this.story.obstacles?.near(x, z) || []) if (o.door !== undefined && Math.hypot(o.x - x, o.z - z) < far) out.push(this.gate(o.door));
    return out;
  }

  /// Is that room behind a door that is shut, seen from (x, z)?
  shut(room, x, z) { return this.around().some(d => d.room === room && Math.abs(d.a) < THROUGH && side(d, x, z) > 0); }

  /// Does a leaf that is shut, or nearly, stand in the way? One may leave it, not push through.
  bump(x, z, room, fromX, fromZ) {
    return this.around().some(d => {
      if (Math.abs(d.a) > THROUGH || Math.abs(along(d, x, z)) > d.half + room) return false;
      const w = side(d, x, z), was = side(d, fromX, fromZ); return Math.abs(w) < FEEL && (Math.abs(w) < Math.abs(was) || Math.sign(w) !== Math.sign(was));
    });
  }

  // ------------------------------------------------------------------------------ what one may do

  /// The door one stands before and faces, for the button.
  offer() {
    const st = this.story, { x, z } = st.s; if (this.act || st.drive?.riding || st.together?.busy || st.roam?.swims) return null; let best = null;
    const faced = (px, pz) => { const d = Math.hypot(px - x, pz - z) || 1; return ((px - x) * Math.sin(st.heading) - (pz - z) * Math.cos(st.heading)) / d; };
    for (const d of this.near(x, z)) {
      const w = Math.abs(side(d, x, z)), u = Math.abs(along(d, x, z)), open = Math.abs(d.to) > 0; if (w > 1.7 || w < 0.2 || u > d.half + 0.35 || faced(d.x, d.z) < 0.5 || open && d.kind !== 'gate') continue;
      const far = 0.5 + 0.4 * w; if (!best || far < best.d) best = { id: 'door', d: far, door: d, label: open ? 'Close ' + KINDS[d.kind].name : 'Open ' + KINDS[d.kind].name };
    }
    if (best) return best;
    this.around(); for (const h of this.houses || []) { const w = side(h, x, z), u = Math.abs(along(h, x, z)), far = Math.hypot(h.x - x, h.z - z); if (w > 0.1 && w < 1.5 && u < 0.8 && Math.abs(st.w.ground(x, z) + (st.roam?.up || 0) - h.y) < 0.8 && faced(h.x, h.z) > 0.6 && (!best || 0.5 + far * 0.4 < best.d)) best = { id: 'door', d: 0.5 + far * 0.4, house: h, label: 'Knock' }; }
    return best;
  }

  begin(o) { const st = this.story; st.keys.clear(); st.close(); st.speed = 0; st.moving = false; if (o.house) this.knock(o.house); else this.push(o.door, true); }

  /// A hand to the door: from where one stands when one walked into it, or after a step up to it (`asked`).
  push(d, asked = false) {
    const { x, z } = this.story.s, w = side(d, x, z) < 0 ? -1 : 1, open = Math.abs(d.to) > 0, u = along(d, x, z);
    this.act = { d, w, s: u < 0 ? -1 : 1, t: 0, on: null, asked, close: open, done: false, view: null }; this.story.w.redraw?.();
  }

  /// Knuckles on the door of a house.
  knock(h) { this.act = { h, w: 1, t: 0, on: null, asked: true, done: false, view: null, beats: 0 }; this.story.w.redraw?.(); }

  /// Called when one pushes along (dx, dz) and gets nowhere: true when that was a door, which now gives way.
  against(dx, dz) {
    const st = this.story, { x, z } = st.s, l = Math.hypot(dx, dz) || 1; if (this.act) return true;
    const d = this.near(x, z, 1.5).find(q => { const w = side(q, x, z), into = (dz * q.ux - dx * q.uz) / l; return Math.abs(q.a) < THROUGH && Math.abs(along(q, x, z)) < q.half + 0.2 && Math.abs(w) < 0.85 && into * Math.sign(w) < -0.35; });
    if (!d) return false;
    if (Math.abs(d.to) > 0 && Math.sign(d.v || d.to) === Math.sign(d.to)) return true;          // on its way
    this.push(d); return true;
  }

  /// Whether one is kept where one is: until the leaf has given way.
  get holds() { return !!this.act && !this.act.free; }
  stop() { this.act = null; }

  // ------------------------------------------------------------------------------ from one picture to the next

  /// `all`: everybody as they are about to be drawn, the one played first. Changes how that one holds the hand.
  step(dt, all) {
    const st = this.story, near = this.around(), fine = st.stage?.refined; let busy = false; if (fine && !fine.swing) fine.swing = i => this.turned(i);
    if (this.act) { this.act.h ? this.rap(dt, all[0]) : this.work(dt, all[0]); busy = true; }
    for (const d of near) {
      const who = all.find(a => Math.abs(a.x - d.x) < 1.5 && Math.abs(a.z - d.z) < 1.5 && Math.abs(side(d, a.x, a.z)) < (d.to ? 1.15 : 0.85) && Math.abs(along(d, a.x, a.z)) < d.half + 0.1 && (d.to || a !== all[0]));
      if (who) { d.idle = 0; if (!d.to) { d.to = -Math.sign(side(d, who.x, who.z) || 1) * KINDS[d.kind].wide; this.hear(d); } } else if (d.to && !(this.act?.d === d) && (d.idle += dt) > 0.45) d.to = 0;
      busy = this.turn(d, dt) || busy;
    }
    for (const [key, d] of this.known) if (d.kind !== 'gate') { if (Math.hypot(d.x - st.s.x, d.z - st.s.z) > NEAR + 14) this.known.delete(key); } else {
      const far = Math.hypot(d.x - st.s.x, d.z - st.s.z);
      if (d.to) { if (far > 5) { d.idle += dt; if (d.idle > 6 && !d.told && far < 14) { d.told = true; if (this.call++ % 3 === 0) this.say(LEFT[Math.floor(Math.abs(d.x) * 7) % LEFT.length], d.x, d.z, 3600); } if (d.idle > LINGER) d.to = 0; } else d.idle = 0; }
      busy = this.turn(d, dt) || busy; if (!d.to && !d.a && far > 60) this.known.delete(key);
    }
    this.busy = busy; if (busy) st.w.redraw?.();
  }
  call = 0;

  turn(d, dt) {
    if (d.to === d.a && !d.v) return false;
    const was = Math.abs(d.a), gives = swing(d, dt); if (was && !d.a && Math.hypot(d.x - this.story.s.x, d.z - this.story.s.z) < 16) this.story.sound?.play?.('latch', 0, d.kind === 'gate' ? 1 : 0.6);
    return gives;
  }
  hear(d) { const far = Math.hypot(d.x - this.story.s.x, d.z - this.story.s.z); if (far < 14) this.story.sound?.play?.(KINDS[d.kind].sound, 0, 1 / (1 + far * 0.25)); }

  /// Walks to `goal`, facing (tx, tz). True once there.
  nears(goal, tx, tz, dt, you, most = 2.6) {
    const n = this.act, st = this.story, s = st.s, dx = goal[0] - s.x, dz = goal[1] - s.z, d = Math.hypot(dx, dz), way = Math.min(d, PACE * dt), x = s.x + dx / (d || 1) * way, z = s.z + dz / (d || 1) * way, free = d > 0.03 && st.free(x, z);
    if (free) { s.x = you.x = x; s.z = you.z = z; st.phase += way * gait('walk', st.playerTone, PACE / 1.1).rate; Object.assign(you, { state: 'walk', clip: 'walk', phase: st.phase, pace: PACE / 1.1 }); }
    const to = free && d > 0.3 ? Math.atan2(dx, -dz) : Math.atan2(tx - s.x, -(tz - s.z)); st.heading += clamp(wrap(to - st.heading), -7 * dt, 7 * dt); you.heading = st.heading;
    return !free && Math.abs(wrap(to - st.heading)) < 0.35 || n.t > most;
  }

  /// Up to the door, the hand on its handle, and the leaf goes with the hand.
  work(dt, you) {
    const n = this.act, { d, w } = n, st = this.story, s = st.s, k = KINDS[d.kind]; n.t += dt;
    if (!you || st.drive?.riding || n.t > 6 || /^(lie|down|reel|fall|swim)/.test(you.state) && you.state !== 'idle') { this.act = null; return; }
    let grip = handle(d, n.s, w);
    if (n.on === null) {
      if (n.asked) { const back = n.close ? 0.34 : STAND, u = along(d, grip.x, grip.z) + n.s * 0.12, g = [d.x + u * d.ux - w * back * d.uz, d.z + u * d.uz + w * back * d.ux], at = n.close ? [grip.x - Math.sin(Math.atan2(grip.x - s.x, -(grip.z - s.z))) * 0.45, grip.z + Math.cos(Math.atan2(grip.x - s.x, -(grip.z - s.z))) * 0.45] : g; if (!this.nears(at, grip.x, grip.z, dt, you)) return; }
      else st.heading += clamp(wrap(Math.atan2(-w * -d.uz, w * d.ux) - st.heading), -6 * dt, 6 * dt);
      if (Math.hypot(grip.x - s.x, grip.z - s.z) > 1.15) { if (n.asked) this.act = null; else if (n.t > 0.4) this.act = null; else return; return; }      // out of reach: nobody opens it from afar
      n.on = n.t;
    }
    const q = n.t - n.on; you.heading = st.heading;
    if (!n.felt && q >= REACHED) { n.felt = true; d.idle = 0; d.to = n.close ? 0 : -w * k.wide; d.told = false; st.hand?.({ on: 'touch', hard: d.kind === 'gate' ? 0.9 : 0.6 }); this.hear(d); }
    if (n.felt && (n.close ? Math.abs(d.a) < 0.4 : Math.abs(d.a) > THROUGH * 0.92) || q > 1.6) n.free = true;
    grip = handle(d, n.s, w); const far = Math.hypot(grip.x - s.x, grip.z - s.z);
    if (n.free && n.last === undefined && (far > 0.92 || st.moving || Math.abs(d.a) > k.wide * 0.8 || n.close && Math.abs(d.a) < 0.05)) n.last = q + 0.34;
    if (n.last !== undefined && (q > n.last || st.moving && q > n.last - 0.2)) { this.act = null; return; }
    if (st.moving && n.free) return;                                                             // on one's way through, the hand falls back by itself
    const c = Math.cos(st.heading), i = Math.sin(st.heading), l = leaf(d, n.s), out = w * -n.s, nx = -l.dz * out, nz = l.dx * out, left = (grip.x - s.x) * c + (grip.z - s.z) * i < -0.02;
    n.point = grip; Object.assign(you, { state: 'touch', clip: 'idle', how: k.how, at: grip, left, both: false, thick: k.thick, fingers: k.how === 'lay' ? [0, 1, 0.25] : null, normal: k.how === 'lay' ? [-(nx * c + nz * i), 0, nx * i - nz * c] : null, up: k.up, phase: q, last: n.last, hold: null, bag: false, low: undefined, more: null, gaze: { x: grip.x, z: grip.z, eye: d.y - st.w.ground(s.x, s.z) + 1.2 } });
  }

  /// Three knocks, a pause, and the voice.
  rap(dt, you) {
    const n = this.act, h = n.h, st = this.story, s = st.s; n.t += dt; if (!you || st.drive?.riding || n.t > 9) { this.act = null; return; }
    const at = { x: h.x + 0.24 * h.ux - 0.075 * h.uz, y: h.y + 1.42, z: h.z + 0.24 * h.uz + 0.075 * h.ux };
    if (n.on === null) { const g = [h.x + 0.05 * h.ux - 0.62 * h.uz, h.z + 0.05 * h.uz + 0.62 * h.ux]; if (!this.nears(g, h.x, h.z, dt, you)) return; if (Math.hypot(at.x - s.x, at.z - s.z) > 1.05) { this.act = null; return this.answer(h, true); } n.on = n.t; }
    const q = n.t - n.on, beat = Math.floor((q - 0.42) / RAP); if (beat >= 0 && beat < 3 && beat >= n.beats) { n.beats = beat + 1; st.sound?.play?.('knock'); if (!beat) st.fauna?.hear?.('knock', h.x, h.z); st.hand?.({ on: 'touch', hard: 0.7 }); }
    n.point = at; you.heading = st.heading; if (q > 2.1) n.free = true; if (q > 1.7 && !n.told) { n.told = true; this.answer(h); } if (q > 2.2) { this.act = null; return; }
    Object.assign(you, { state: 'touch', clip: 'idle', how: 'knock', at, left: false, both: false, up: 1.42, phase: q, last: 1.95, hold: null, bag: false, low: undefined, more: null, gaze: { x: h.x, z: h.z, eye: 1.5 } });
  }

  /// Whoever lives there: warm the first time, less so each time one insists; forgotten after a while.
  answer(h) {
    const st = this.story, known = this.knocks.get(h.key) || { n: 0, at: -1e9 }; if (st.now - known.at > 150000) known.n = 0;
    const list = ANSWERS[hourly((st.streetlife?.tides?.clock?.() || new Date()).getHours(), st.sky)], n = known.n++; known.at = st.now; this.knocks.set(h.key, known);
    this.say(n ? AGAIN[Math.min(n - 1, AGAIN.length - 1)] : list[Math.floor(Math.abs(h.x * 13 + h.z * 7)) % list.length], h.x - h.uz * 0.3, h.z + h.ux * 0.3, 4600);
    return known.n;
  }
  say(text, x, z, long) { this.says = { text, x, z, until: this.story.now + long }; }
  voice() { const v = this.says; return v && v.until > this.story.now ? v : null; }

  /// From the side and close, while the hand is on it; only when one asked for it, not when one walks through.
  camera() { const n = this.act, s = this.story.s; return n?.asked && n.on !== null && !n.free && n.point ? aside(this.story, n, [s.x, s.z], [n.point.x, n.point.z], { away: 1.5, up: 1.45, on: 1.2, over: 0.75, first: n.d ? n.s * n.w : 1 }) : null; }

  /// The leaves of the shops' doors, for models.js. Those of a gate are refine.js's.
  props(eye) {
    const out = []; for (const d of this.around()) if (Math.hypot(d.x - eye[0], d.z - eye[2]) < NEAR + 6) for (const s of [-1, 1]) { const l = leaf(d, s); out.push({ name: 'door_' + d.kind, x: l.x, y: d.y, z: l.z, yaw: Math.atan2(l.dz, l.dx) }); }
    return out;
  }
}
export const RAP = 0.24;                                         // seconds between two knocks

// ------------------------------------------------------------------------------ the leaves, hinged at x = 0, their free edge at x = `wide`

export const WIDTHS = { glass: 0.82, dark: 0.92, teak: 0.92 }, TALL = 2.06;
/// A frame of metal round nothing: glass that clean is not seen. A band across it, so that nobody walks into it.
const glass = () => model([[0.62, 0.64, 0.66], [0.86, 0.9, 0.92], [0.16, 0.36, 0.56], [0.95, 0.95, 0.93]], o => {
  const w = WIDTHS.glass; for (const [a, b, c, e] of [[0.012, 0.06, 0.012, TALL], [w - 0.056, w - 0.008, 0.012, TALL], [0.06, w - 0.056, 0.012, 0.13], [0.06, w - 0.056, TALL - 0.07, TALL]]) brick(o, a, b, c, e, -0.02, 0.02, 0);
  for (const [y0, y1] of [[1.36, 1.39], [1.42, 1.45]]) brick(o, 0.06, w - 0.056, y0, y1, -0.003, 0.003, 1); brick(o, 0.2, w - 0.24, 1.5, 1.62, -0.004, 0.004, 2); brick(o, 0.24, w - 0.28, 1.54, 1.58, -0.0055, 0.0055, 3);
  bars(o, w - 0.09, 0.72, 1.44, 0.055, 0.0125, 0);
});
/// A pull bar on each face of a leaf, on two feet.
function bars(o, x, y0, y1, out, r, part) { for (const k of [-1, 1]) { rod(o, [[x, y0, k * out, r], [x, y1, k * out, r]], part, 10); for (const y of [y0 + 0.09, y1 - 0.09]) rod(o, [[x, y, 0, r * 0.8], [x, y, k * out, r * 0.8]], part, 6); for (const [y, e] of [[y0, -1], [y1, 1]]) rod(o, [[x, y, k * out, r], [x, y + e * 0.006, k * out, r * 0.3]], part, 10); } }
/// Black, padded, a brass bar and a round window with a light behind it.
const dark = () => model([[0.075, 0.065, 0.085], [0.13, 0.11, 0.15], [0.74, 0.58, 0.28], [0.46, 0.3, 0.62], [0.05, 0.045, 0.06]], o => {
  const w = WIDTHS.dark; brick(o, 0.008, w - 0.006, 0.012, TALL, -0.024, 0.024, 0);
  for (const k of [-1, 1]) {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) { const x = 0.12 + i * 0.235, y = 0.2 + j * 0.24, cx = x + 0.105, cy = y + 0.11, z = k * 0.024, top = k * 0.041, c = [[x, y, z], [x + 0.21, y, z], [x + 0.21, y + 0.22, z], [x, y + 0.22, z]]; if (j === 4 && i === 2) continue; for (let e = 0; e < 4; e++) facet(o, c[e], c[(e + 1) % 4], [cx, cy, top], k, 1); }
    ring(o, w * 0.46, 1.64, k * 0.026, 0.15, 0.12, k, 2); disc(o, w * 0.46, 1.64, k * 0.0265, 0.12, k, 3); brick(o, 0.06, w - 0.06, 0.03, 0.15, Math.min(0, k * 0.027), Math.max(0, k * 0.027), 2);
  }
  bars(o, w - 0.1, 0.78, 1.4, 0.06, 0.0145, 2);
});
/// Teak, two panels with a lotus cut into the upper one, a plate where hands push it.
const teak = () => model([[0.36, 0.215, 0.115], [0.29, 0.165, 0.085], [0.46, 0.29, 0.16], [0.72, 0.56, 0.26]], o => {
  const w = WIDTHS.teak; for (const [a, b, c, e] of [[0.008, 0.12, 0.012, TALL], [w - 0.118, w - 0.006, 0.012, TALL], [0.12, w - 0.118, 0.012, 0.2], [0.12, w - 0.118, 0.86, 0.98], [0.12, w - 0.118, TALL - 0.13, TALL]]) brick(o, a, b, c, e, -0.024, 0.024, 0);
  brick(o, 0.12, w - 0.118, 0.2, TALL - 0.13, -0.011, 0.011, 1); const cx = w / 2;
  for (const k of [-1, 1]) {
    for (let i = 0; i < 7; i++) brick(o, 0.15 + i * 0.09, 0.2 + i * 0.09, 0.24, 0.82, Math.min(0, k * 0.017), Math.max(0, k * 0.017), 2);
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.34, dx = Math.sin(a), dy = Math.cos(a), nx = dy, ny = -dx, p = (r, u) => [cx + dx * r + nx * u, 1.28 + dy * r + ny * u, k * 0.0115], q = [cx + dx * 0.17, 1.28 + dy * 0.17, k * 0.03], c = [p(0.03, 0), p(0.17, 0.045), p(0.31, 0), p(0.17, -0.045)]; for (let e = 0; e < 4; e++) facet(o, c[e], c[(e + 1) % 4], q, k, 2); }
    brick(o, 0.2, w - 0.2, 1.215, 1.235, Math.min(0, k * 0.02), Math.max(0, k * 0.02), 2); brick(o, w - 0.108, w - 0.03, 1.12, 1.48, Math.min(0, k * 0.0275), Math.max(0, k * 0.0275), 3);
  }
  for (const y of [0.3, 1.8]) turned(o, 0.004, 0, [[0.012, y - 0.05], [0.012, y + 0.05]], 3, 8);
});
function facet(o, a, b, c, k, part) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1, turn = n[2] * k < 0; n = n.map(q => q / l * (turn ? -1 : 1)); for (const p of turn ? [a, c, b] : [a, b, c]) o.push(...p, ...n, part); }
function ring(o, x, y, z, r1, r0, k, part) { for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, b = (i + 1) / 20 * Math.PI * 2, p = (r, t, out = 0) => [x + Math.cos(t) * r, y + Math.sin(t) * r, z + k * out]; facet(o, p(r1, a), p(r1, b), p(r0, b, 0.008), k, part); facet(o, p(r1, a), p(r0, b, 0.008), p(r0, a, 0.008), k, part); } }
function disc(o, x, y, z, r, k, part) { for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, b = (i + 1) / 20 * Math.PI * 2; facet(o, [x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], k, part); } }
export const DOOR_PROPS = { door_glass: glass, door_dark: dark, door_teak: teak };
