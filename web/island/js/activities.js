// Island Story: what one can do in the village besides the errands. Sit down and look at the sea, lay an offering,
// plant rice, answer a phrase on the gangsa, fly a kite, fish from the shore, feed the hens, let a dog come close, take
// a picture. One button does it all: it says what it does, and says something else while the thing goes on.
//
// None of it is sold. The canang is given and laid down, not bought; small fish go back to the sea. Where each can be done
// is in the town's folder (places.json, by its `interaction`), and `with` whom.

import { rod, lump, stack, turned } from './refine.js';
import { quad, triangle, brick } from './shapes.js';
import { perlin, ease } from './drunk.js';
import { named } from './town.js';
import { Petting } from './petting.js';
import { GOODS } from './economy.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/// Where one may sit or lie on the things of the clubs: [across, along, how high, on a seat with the feet on the ground].
const SEATS = { daybed: [[-0.4, -0.16, 0.43], [0.4, -0.16, 0.43]], kantong: [[-0.66, 0.02, 0.34], [0.66, 0.02, 0.34]], sofa_teras: [[-0.82, -0.04, 0.42, true], [0, -0.04, 0.42, true], [0.82, -0.04, 0.42, true]] }, STOOL = 0.465;
export const LABELS = { pray: 'Lay a canang', gamelan: 'Play the gangsa', rice: 'Plant rice', kite: 'Fly the kite', fish: 'Fish with a line', sit: 'Sit down', pet: 'Hold out your hand', feed: 'Feed the hens' };
const NAMES = { pray: 'Offering', gamelan: 'Gangsa', rice: 'Rice field', kite: 'Kite', fish: 'Fishing' };
export const SHOOTS = 12, FIELDFUL = 72;                      // shoots in one go, and what the saved patch holds
export const BITE = 1300, KEEP = 24, BASKET = 2;              // ms to strike; centimetres under which a fish goes back; fish one may carry home

// ------------------------------------------------------------------------------------------------ rules, without a page

/// What was done here before, read back from a save; anything odd in it is dropped.
export function habits(raw) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, n = (v, most) => (Number.isFinite(v) ? clamp(Math.floor(v), 0, most) : 0);
  return { rice: n(r.rice, FIELDFUL), done: Object.fromEntries(Object.keys(LABELS).map(k => [k, n(r.done?.[k], 9999)]).filter(([, v]) => v)) };
}

/// The five notes of a selisir scale, as they are sung in Bali. Hertz, close to a village gong's; each pair of keys is tuned
/// a few beats apart so that the bronze shimmers.
export const NOTES = [['ding', 277], ['dong', 299], ['deng', 326], ['dung', 408], ['dang', 437]], BEATS = 7;

/// A phrase to answer: `long` notes, never the same one three times running.
export function phrase(long, dice = Math.random) {
  const out = [];
  while (out.length < long) { const n = Math.floor(dice() * NOTES.length); if (!(out.at(-1) === n && out.at(-2) === n)) out.push(n); }
  return out;
}

/// The flowers of a canang by the side they face: white to the east, red south, yellow west, blue north.
export const FLOWERS = [['the east', 'where the sun rises', 'white'], ['the south', 'towards Brahma', 'red'], ['the west', 'where it sets', 'yellow'], ['the north', 'towards Wisnu', 'blue']];
const COLOURS = ['red', 'blue', 'white', 'yellow'];

/// One step of a kite: `k` = { up, run, slack }. A pull lifts it, the wind holds it, a lull lets it sink.
export function fly(k, wind, pulled, dt) {
  const v = k.v + ((wind - 0.45) * 5 - k.v * 0.9) * dt + (pulled ? 3.6 : 0);
  const up = clamp(k.up + v * dt, 0, 42);
  return { up, v: up === 0 || up === 42 ? Math.min(0, v) : v };
}
export const gust = t => clamp(0.52 + perlin(t * 0.21 + 3) * 0.55 + perlin(t * 0.9 + 8) * 0.12, 0, 1);

/// How long is the fish on the hook? Most are small.
export const catchOf = dice => Math.round(11 + 34 * Math.pow(dice(), 1.7));

// ------------------------------------------------------------------------------------------------ things to hold

/// Corners (position, normal, colour index) as a model for models.js.
export function model(palette, build) {
  const o = []; build(o);
  const n = o.length / 7, m = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: new Float32Array(n * 2), color: new Float32Array(n * 4), index: new Uint16Array(n) };
  for (let i = 0; i < n; i++) { m.position.set(o.slice(i * 7, i * 7 + 3), i * 3); m.normal.set(o.slice(i * 7 + 3, i * 7 + 6), i * 3); m.color.set([...palette[o[i * 7 + 6]], 1], i * 4); m.index[i] = i; }
  return m;
}

const WOOD = [0.36, 0.22, 0.12], BRONZE = [0.74, 0.55, 0.24], RED = [0.62, 0.16, 0.12], GOLD = [0.84, 0.66, 0.26], CANE = [0.72, 0.62, 0.36], DARK = [0.14, 0.13, 0.13], CLOTH = [0.95, 0.92, 0.84];

/// A gangsa: ten bronze keys hung over bamboo tubes in a carved, painted case. The player sits on its +z side.
const gangsa = () => model([WOOD, BRONZE, RED, GOLD, CANE], o => {
  stack(o, 0, 0, [[1.36, 0], [1.36, 0.06], [1.26, 0.09], [1.26, 0.14]], 2, 0.34);
  for (const s of [-1, 1]) { stack(o, s * 0.6, 0, [[0.12, 0.12], [0.12, 0.5], [0.18, 0.54], [0.18, 0.62], [0.08, 0.72], [0.02, 0.86]], 2, 2.4); for (const y of [0.2, 0.34]) lump(o, s * 0.67, y + 0.04, 0, 0.02, 0.05, 0.09, 3, 4, 8); }
  for (const z of [-0.15, 0.15]) { brick(o, -0.56, 0.56, 0.14, 0.44, z - 0.012, z + 0.012, 2); for (let k = 0; k < 7; k++) lump(o, -0.45 + k * 0.15, 0.29, z * 1.1, 0.055, 0.075, 0.012, 3, 4, 8); brick(o, -0.56, 0.56, 0.44, 0.47, z - 0.02, z + 0.02, 3); }
  for (let k = 0; k < 10; k++) { const x = -0.48 + k * 0.1067, w = 0.042 - k * 0.0012; turned(o, x, 0, [[0.03, 0.16], [0.03, 0.5]], 4, 8); brick(o, x - w, x + w, 0.535, 0.55, -0.15, 0.15, 1); quad(o, [x - w, 0.55, 0.15], [x + w, 0.55, 0.15], [x + w * 0.5, 0.558, 0.13], [x - w * 0.5, 0.558, 0.13], 1); }
  rod(o, [[-0.56, 0.525, -0.09, 0.006], [0.56, 0.525, -0.09, 0.006]], 0, 5); rod(o, [[-0.56, 0.525, 0.09, 0.006], [0.56, 0.525, 0.09, 0.006]], 0, 5);
  stack(o, 0, 0.74, [[0.36, 0], [0.32, 0.26], [0.42, 0.28], [0.42, 0.32]], 0, 0.8); lump(o, 0, 0.33, 0.74, 0.21, 0.035, 0.17, 2, 4, 12);              // a stool and its cushion
});

/// A bebean, the fish-shaped kite of Bali: bamboo spine, cotton in three colours, a hollow tail. It lies in the XY plane.
const kite = () => model([CANE, [0.80, 0.14, 0.12], CLOTH, DARK], o => {
  const half = [[1.5, 0], [1.25, 0.42], [0.8, 0.95], [0.3, 1.3], [-0.1, 1.0], [-0.5, 0.42], [-0.9, 0.2], [-1.25, 0.55], [-1.7, 0.95]], belly = (y, x) => 0.16 * Math.cos(clamp(x / 1.3, 0, 1) * Math.PI / 2) + 0.05 * y;
  for (let i = 0; i + 1 < half.length; i++) for (const s of [-1, 1]) {
    const part = i < 2 ? 1 : i < 5 ? 2 : i < 6 ? 3 : 1, [y0, x0] = half[i], [y1, x1] = half[i + 1];
    const a = [0, y0, belly(y0, 0)], b = [s * x0, y0, belly(y0, x0)], c = [s * x1, y1, belly(y1, x1)], d = [0, y1, belly(y1, 0)];
    quad(o, a, b, c, d, part); quad(o, d, c, b, a, part);
  }
  rod(o, [[0, 1.6, 0.18, 0.018], [0, -1.6, 0.05, 0.012]], 0, 5); rod(o, [[-1.32, 0.3, -0.02, 0.01], [-0.6, 0.38, 0.13, 0.013], [0, 0.4, 0.2, 0.014], [0.6, 0.38, 0.13, 0.013], [1.32, 0.3, -0.02, 0.01]], 0, 5);
  for (const s of [-1, 1]) lump(o, s * 0.28, 1.0, 0.16, 0.09, 0.09, 0.012, 3, 4, 8);
});

/// A bamboo rod held forward (towards -z), its foot in the hands at the origin.
const pole = () => model([CANE, DARK], o => { rod(o, [[0.18, 0.95, 0.05, 0.016], [0.14, 1.5, -0.9, 0.012], [0.08, 2.25, -2.1, 0.008], [0, 2.75, -3.1, 0.004]], 0, 6); rod(o, [[0.18, 0.93, 0.09, 0.022], [0.17, 1.06, -0.16, 0.021]], 1, 7); });
const grain = () => model([[0.93, 0.88, 0.70]], o => lump(o, 0, 0.008, 0, 0.012, 0.007, 0.006, 0, 3, 5));
const catch_ = () => model([[0.55, 0.62, 0.66], [0.86, 0.87, 0.84], DARK], o => {
  lump(o, 0, 0, 0, 0.5, 0.17, 0.09, 0, 6, 12); lump(o, 0, -0.05, 0, 0.44, 0.13, 0.08, 1, 5, 10);
  for (const [a, b] of [[[-0.44, 0, 0], [-0.72, 0.2, 0]], [[-0.44, 0, 0], [-0.72, -0.2, 0]]]) { triangle(o, a, b, [-0.6, 0, 0], 0); triangle(o, a, [-0.6, 0, 0], b, 0); }
  triangle(o, [0.1, 0.15, 0], [-0.2, 0.28, 0], [-0.25, 0.13, 0], 0); lump(o, 0.36, 0.04, 0.05, 0.025, 0.025, 0.03, 2, 3, 6);
});
export const PLAY_PROPS = { play_gangsa: gangsa, play_kite: kite, play_rod: pole, play_grain: grain, play_fish: catch_ };

// ------------------------------------------------------------------------------------------------ in the town

export class Play {
  constructor(story) {
    this.story = story;
    this.spots = story.town.plays;                              // where: { pray: { x, z, r, … }, … }, what the town has
    this.now = null;                                            // what is going on: { id, since, ... }
    this.laid = [];                                             // offerings of this visit
    this.grains = [];
    this.dice = Math.random;
    this.time = 0;
  }

  get s() { return this.story.s.play; }
  /// Who shows one how, by name; '' where one is alone.
  teacher(id) { return named(this.story.town, this.spots[id]?.with); }
  reset() { this.now = null; this.laid = []; this.grains = []; }

  /// Counts it, and lets the gauges answer now and then (economy.js keeps the deeds apart in time).
  reward(id, deed, words) {
    this.s.done[id] = (this.s.done[id] || 0) + 1;
    if (!this.story.bazaar.deed(deed, id, words)) { this.story.toast(words, 3600); this.story.save(); }
  }

  /// The two places on each lounger by the sea: where one sits, and the way one looks.
  seats() {
    if (this.seatList) return this.seatList;
    const t = this.story.w.things, out = [];
    if (!t) return [];
    for (const list of [t.loungers, t.shade]) for (let i = 0; list && i < list.length; i += 7) {
      const c = Math.cos(list[i + 4]), s = Math.sin(list[i + 4]);
      for (const u of [-0.85, 0.85]) {                                // the frame of island.js: the head at -z, the feet at +z
        const at = (x, z) => [list[i] + x * c + z * s, list[i + 2] - x * s + z * c], [x, z] = at(u, 0.12), [fx, fz] = at(u, 1);
        out.push({ x, z, y: list[i + 1] + 0.42, yaw: Math.atan2(fx - x, -(fz - z)) });
      }
    }
    // the beds, bags and sofas of the clubs (clubware.js), and every chair at a table of a place one walks into
    const w = this.story.w; for (const [name, places] of Object.entries(SEATS)) { const list = w.wares?.[name]; for (let i = 0; list && i < list.length; i += 7) { const c = Math.cos(list[i + 4]), s = Math.sin(list[i + 4]); for (const [u, v, up, chair] of places) out.push({ x: list[i] + u * c + v * s, z: list[i + 2] - u * s + v * c, y: list[i + 1] + up, up, yaw: Math.atan2(s, -c), chair }); } }
    for (const room of w.rooms || []) for (const [x, z, h] of room.seats || []) out.push({ x, z, y: w.ground(x, z) + STOOL, up: STOOL, yaw: h, chair: true, near: 0.95 });
    return (this.seatList = out);
  }

  /// The nearest thing one could do here, or null: { id, d, at }.
  offer() {
    const st = this.story, { x, z } = st.s;
    if (this.now || !st.stage?.ready) return null;
    let best = null;
    const take = (id, d, reach, at) => { if (d < reach && (!best || d < best.d)) best = { id, d, at }; };
    for (const [id, p] of Object.entries(this.spots)) take(id, Math.hypot(p.x - x, p.z - z), p.r, p);
    for (const p of this.seats()) { const d = Math.hypot(p.x - x, p.z - z); if (d < (p.near || 1.5) && (!best || d < best.d) && !(st.streetlife?.about || []).some(q => Math.hypot(q.at.x - p.x, q.at.z - p.z) < 0.5)) take('sit', d, p.near || 1.5, p); }
    let hens = 0;
    for (const a of st.fauna.list) {
      const d = Math.hypot(a.x - x, a.z - z);
      if (a.kind === 'cat' || a.kind === 'dog' && !(a.mood?.shown.anger > 0.45) || a.kind === 'monkey' && a.act === 'ask' && d < 1.5) take('pet', d, 2.2, a);          // one that growls has said no; a monkey asks first
      if (a.kind === 'chicken' && d < 6) hens++;
    }
    if (hens && !this.grains.length) take('feed', 2.4, 9, null);
    return best;
  }

  label(o) { return LABELS[o.id]; }

  /// What the button says while something goes on; null hides it.
  verb() {
    const n = this.now;
    if (!n) return null;
    if (n.id === 'sit') { const g = this.story.city?.bars?.glass; return g?.left ? `Drink · ${GOODS[g.id].name}` : 'Stand up'; }
    if (n.id === 'pet') return n.hand.near && n.hand.out === null ? 'Let it go' : null;
    if (n.id === 'rice') return `Plant (${n.k}/${SHOOTS})`;
    if (n.id === 'kite') return n.held > 30 ? 'Bring the kite in' : 'Pull the string';
    if (n.id === 'fish') return n.bite ? 'Strike!' : n.shown ? null : 'Put the line away';
    return null;
  }

  begin(o) {
    const st = this.story, at = o.at;
    st.keys.clear();
    this.now = { id: o.id, at, since: st.now };
    const face = (x, z) => { st.heading = Math.atan2(x - st.s.x, -(z - st.s.z)); };
    if (o.id === 'sit') { Object.assign(this.now, { from: [st.s.x, st.s.z], calm: 0 }); st.s.x = at.x; st.s.z = at.z; st.heading = at.yaw; const c = st.city?.bars?.seat(at.x, at.z); if (c) st.city.bars.table(c); else st.toast('No hurry. Listen.', 2600); }
    if (o.id === 'pet') { at.held = 3; at.goal = null; at.fled = 0; this.now.hand = new Petting(st, at); }
    if (o.id === 'feed') this.scatter();
    if (o.id === 'pray') { const a = at.yaw || 0; face(at.x + Math.sin(a) * 4, at.z - Math.cos(a) * 4); this.canang(0); }
    if (o.id === 'gamelan') { const c = Math.cos(at.yaw), s = Math.sin(at.yaw); st.s.x = at.x - s * 0.74; st.s.z = at.z + c * 0.74; st.heading = at.yaw; this.listen(3); }
    if (o.id === 'rice') { Object.assign(this.now, { k: 0 }); st.s.x = at.x; st.s.z = at.z; st.heading = 0; st.toast('Three sprigs to a tuft, a hand’s span apart. You walk backwards as you plant.', 4200); }
    if (o.id === 'kite') { Object.assign(this.now, { up: 6, v: 2, held: 0, clock: 0 }); st.cam.yaw = 0.95; st.cam.dist = Math.max(st.cam.dist, 8); st.toast('The bebean takes the wind. Pull when it drops, let out when it holds.', 4600); }
    if (o.id === 'fish') this.cast();
    st.w.redraw();
  }

  /// The button, while something goes on.
  press() {
    const n = this.now, st = this.story;
    if (!n) return;
    if (n.id === 'sit') { const bars = this.story.city?.bars, g = bars?.glass; if (g?.left) { if (!(g.until > st.now)) bars.sip(); } else this.stop(); }
    if (n.id === 'pet') n.hand.leave();
    if (n.id === 'rice') this.plant();
    if (n.id === 'kite') { if (n.held > 30) { this.stop(); st.toast('The kite comes down and is folded with care.', 2600); } else n.pull = true; }
    if (n.id === 'fish') { if (n.bite) this.strike(); else if (!n.shown) { this.stop(); st.toast('Line put away.', 1800); } }
  }

  stop() {
    const n = this.now, st = this.story;
    this.now = null;
    if (!n) return;
    if (n.id === 'sit') [st.s.x, st.s.z] = n.from;
    if (n.id === 'pet' && n.at) { n.at.held = 0; n.at.fled = -1; }
    if (n.timers) n.timers.forEach(clearTimeout);
    st.w.redraw();
  }

  /// True while it needs frames.
  step(dt) {
    const st = this.story, n = this.now;
    this.time += dt;
    this.grains = this.grains.filter(g => g.until > st.now);
    this.laid = this.laid.filter(l => st.now - l.since < 6e5);
    if (!n) return this.grains.length > 0 || this.laid.some(l => Math.hypot(l.x - st.s.x, l.z - st.s.z) < 40);
    const go = st.intent();
    if (n.id !== 'kite' && go.mag > 0.3 && st.now - n.since > 500 && !st.talking) { if (n.id !== 'pet') this.stop(); else if (n.hand.near) n.hand.leave(); else this.stop(); if (!this.now) return true; }
    if ((n.id === 'pray' || n.id === 'gamelan') && !st.talking) { this.stop(); return true; }       // the panel was closed
    if (n.id === 'sit') {
      if (!n.counted) n.calm += dt;
      ease(st.s.drink, dt * 1.5);                                 // sitting down helps, as water does
      if (n.calm > 14 && !n.counted) { n.counted = true; this.reward('sit', 'rest', 'You took the time to look'); }
    }
    if (n.id === 'pet') {
      if (n.hand.out === null) n.at.held = 0.5; const said = n.hand.step(dt), cat = n.at.kind === 'cat', ape = n.at.kind === 'monkey';
      if (said === 'enough') st.toast(ape ? 'It lets go of your finger and bounds off, delighted' : cat ? 'Its tail beats: it has had enough' : 'It shakes itself and trots off, pleased', 2600);
      if (n.hand.over) this.stop();
      if (said === 'good') {
        const first = !this.s.done.pet;
        this.reward('pet', 'kind', first ? 'It comes to you by itself. When you travel, don’t touch an animal you don’t know: there is rabies in Bali' : ape ? 'It turns your hand over and looks at every finger' : cat ? 'The cat closes its eyes' : 'The dog leans against your leg');
      }
    }
    if (n.id === 'feed' && st.now - n.since > 1500) { this.stop(); this.reward('feed', 'kind', 'The hens come running'); }
    if (n.id === 'kite') this.kite(n, dt);
    if (n.id === 'fish') this.fish(n);
    return true;
  }

  // ---- the hens: a handful of grain, and they come

  scatter() {
    const st = this.story, h = st.heading, cx = st.s.x + Math.sin(h) * 1.6, cz = st.s.z - Math.cos(h) * 1.6;
    this.grains = Array.from({ length: 46 }, () => { const a = this.dice() * TAU, r = Math.sqrt(this.dice()) * 0.9; return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, yaw: a * 3, until: st.now + 5000 + this.dice() * 9000 }; });
    st.fauna.list.filter(a => a.kind === 'chicken' && Math.hypot(a.x - cx, a.z - cz) < 14).forEach((a, i) => { a.goal = [cx + Math.cos(i * 2.4) * 0.7, cz + Math.sin(i * 2.4) * 0.7]; a.wait = 0; a.fled = -1; a.eats = st.now + 12000; });
    st.sound.play?.('cluck');
  }

  // ---- the canang: four flowers, each to its side

  canang(k, wrong = false) {
    const st = this.story;
    if (k === FLOWERS.length) {
      const p = this.now.at, i = this.laid.length, a = p.yaw || 0, side = ((i % 5) - 2) * 0.42, on = 1.1 + Math.floor(i / 5) % 3 * 0.4, x = p.x + Math.cos(a) * side + Math.sin(a) * on, z = p.z + Math.sin(a) * side - Math.cos(a) * on;
      this.laid.push({ x, z, since: st.now });
      const text = `A little rice, a pinch of salt, the incense. ${this.teacher('pray') || 'Someone'} shows you: the right hand wafts the smoke upwards, three times. It is a thank-you, nothing else.`;
      this.s.done.pray = this.s.done.pray || 0;
      this.story.sound.play?.('bell');
      this.reward('pray', 'pray', 'Offering laid');
      return this.show(CANANG, { text, choices: [{ label: 'Stand up', go: () => null }] });
    }
    const [side, why] = FLOWERS[k];
    this.show(CANANG, { text: `${wrong ? 'Not that one: look again. ' : k ? '' : `${this.teacher('pray') || 'Someone'} hands you a canang woven this morning; it is never sold, it is given. `}Towards ${side}, ${why}: which flower?`,
      choices: COLOURS.map(c => ({ label: `The ${c} one`, go: () => { const ok = c === FLOWERS[k][2]; this.canang(ok ? k + 1 : k, !ok); return KEEP_OPEN; } })) });
  }

  // ---- the gangsa: listen, answer

  strikeKey(n, late = 0) {
    const s = this.story.sound;
    const ring = () => { this.hit = this.story.now; s.play?.('gangsa', NOTES[n][1]); };
    if (!late) { ring(); return; }
    this.now.timers.push(setTimeout(ring, late));
  }

  listen(long, again = null) {
    const n = this.now;
    n.timers?.forEach(clearTimeout); n.timers = [];
    n.long = long; n.tune = again || phrase(long, this.dice); n.got = 0;
    n.tune.forEach((k, i) => this.strikeKey(k, 350 + i * 520));
    this.keys(again ? 'Almost. Listen again: ' : long === 3 ? 'The metallophone always answers its neighbour. Listen: ' : 'Good! A little longer: ');
  }

  keys(before) {
    const n = this.now, tune = n.tune.map(k => NOTES[k][0]).join(' · ');
    this.show(GONG, { text: `${before}${tune}. Your turn${n.got ? ` (${n.got}/${n.tune.length})` : ''}.`, choices: NOTES.map(([name], k) => ({ label: name, go: () => { this.answer(k); return KEEP_OPEN; } })) });
  }

  answer(k) {
    const n = this.now;
    n.timers.forEach(clearTimeout);
    this.strikeKey(k);
    if (k !== n.tune[n.got]) return this.listen(n.long, n.tune);
    n.got++;
    if (n.got < n.tune.length) return this.keys('');
    if (n.long < 5) { n.timers.push(setTimeout(() => this.now === n && this.listen(n.long + 1), 900)); return this.keys(''); }
    this.reward('gamelan', 'play', 'The phrase is complete');
    this.show(GONG, { text: 'The phrase is complete. Nobody plays alone here: your half always waits for someone else’s.', choices: [{ label: 'Play it again', go: () => { this.listen(3); return KEEP_OPEN; } }, { label: 'Put the mallet down', go: () => null }] });
  }

  show(who, d) { this.story.render({ ...who, till: true }, { ...d, clear: true }); }

  // ---- the paddy: a row, then one step back

  /// Where the k-th shoot of the patch stands.
  shoot(k) { const p = this.spots.rice; return { x: p.x + ((k % 6) - 2.5) * 0.27, z: p.z - 0.55 + Math.floor(k / 6) * 0.29 }; }

  plant() {
    const n = this.now, st = this.story;
    if (n.k >= SHOOTS || st.now - (n.last || 0) < 260) return;
    n.last = st.now; n.k++;
    this.s.rice = this.s.rice >= FIELDFUL ? 1 : this.s.rice + 1;                                 // a full patch is harvested in thought: one begins again
    st.s.z = this.shoot(this.s.rice).z + 0.62;
    st.sound.play?.('plop');
    if (n.k < SHOOTS) return;
    this.stop();
    this.reward('rice', 'tend', `Twelve tufts, nice and straight${this.teacher('rice') ? `. ${this.teacher('rice')} nods` : ''}`);
  }

  // ---- the kite

  kite(n, dt) {
    const st = this.story;
    n.clock += dt;
    const wind = gust(this.time);
    Object.assign(n, fly(n, wind, n.pull, dt));
    n.pull = false; n.wind = wind;
    n.held = n.up > 20 ? n.held + dt : n.held;
    if (n.held > 30 && !n.counted) { n.counted = true; this.reward('kite', 'play', 'Thirty seconds up there: the children clap'); }
    if (n.up <= 0.2 && n.clock > 2) { this.stop(); st.toast('It dives and lands in the sand. Try again?', 3200); }
    else if (Math.hypot(n.at.x - st.s.x, n.at.z - st.s.z) > 70) { this.stop(); st.toast('You wind the string in before leaving the beach.', 3000); }
  }

  /// Where the kite is, for its height: downwind of the visitor, wagging a little.
  aloft() {
    const n = this.now, s = this.story.s, t = this.time, a = 0.95 + 0.16 * perlin(t * 0.35) + 0.02 * Math.sin(t * 3), far = 5 + n.up * 0.75;
    return { x: s.x + Math.sin(a) * far, z: s.z - Math.cos(a) * far, y: this.story.w.ground(s.x, s.z) + 1.4 + n.up, yaw: a, roll: 0.22 * Math.sin(t * 2.2) + 0.3 * perlin(t * 0.8 + 5) };
  }

  /// The camera steps back and looks up, so that both the visitor and the kite are in the picture.
  lookUp(pose) {
    const { eye, target } = pose, k = this.aloft(), t = 0.42 * clamp(this.now.up / 20, 0, 1);
    eye[1] = Math.max(this.story.w.ground(eye[0], eye[2]) + 0.6, eye[1] - 1.2 * t);
    target[1] += (Math.min(k.y, eye[1] + 14) - target[1]) * t * 0.55;
  }

  // ---- the line

  cast() {
    const st = this.story, n = this.now;
    const h = st.coast.seaward(st.s.x, st.s.z), fx = Math.sin(h), fz = -Math.cos(h), side = this.dice() * 2 - 1, sea = d => st.w.sea(n.float.x + fx * d, n.float.z + fz * d);
    st.heading = h;
    n.shown = null; n.bite = 0; n.since = st.now;
    n.due = st.now + 3000 + this.dice() * 6000;
    n.float = { x: st.s.x + fx * 6 - fz * side, z: st.s.z + fz * 6 + fx * side };
    for (let k = 0; k < 40 && !(sea(-3) && sea(0)); k++) { n.float.x += fx; n.float.z += fz; }       // past the foam
    st.toast('The line is in the water. Wait until the float goes under.', 3200);
  }

  fish(n) {
    const st = this.story;
    if (n.shown) { if (st.now - n.since > 2600) this.cast(); return; }
    if (!n.bite && st.now > n.due) { n.bite = st.now; st.sound.play?.('plop'); }
    else if (n.bite && st.now - n.bite > BITE) { n.bite = 0; n.due = st.now + 2500 + this.dice() * 5000; st.toast('Too late: it ate the bait.', 2200); }
  }

  strike() {
    const n = this.now, st = this.story, long = catchOf(this.dice), eco = st.bazaar.eco;
    n.bite = 0; n.shown = long; n.since = st.now;
    if (long < KEEP) this.reward('fish', 'tend', `${long} cm: too young, back into the water it goes`);
    else if (eco.hold('ikan') >= BASKET) this.reward('fish', 'tend', `${long} cm, but you have enough: back into the water it goes`);
    else { eco.put('ikan', 1); this.reward('fish', 'rest', `A ${long} cm fish: into your basket it goes`); }
    st.bazaar.ui();
  }

  // ------------------------------------------------------------------------------------------------ what is seen

  /// How the visitor's body is held meanwhile, or null.
  body() {
    const n = this.now;
    if (!n) return null;
    if (n.id === 'sit') {
      const { acting: a, city } = this.story, sits = n.at.up ? { h: n.at.up, f: 1, flat: !n.at.chair && (n.at.up > 0.4 ? 'bed' : true) } : null, cup = city?.bars?.glass?.cup || null;
      if (sits && a?.state === 'drink') return { state: 'drink', phase: (this.story.now - a.since) / 1000, hold: a.hold, sits };
      if (sits && cup) return { state: 'drink', phase: 5, hold: cup, sits };        // in the hand, between two mouthfuls
      return n.at.chair ? { state: 'sit', phase: 0, sits } : sits ? { state: 'rest', sits } : { state: 'rest', seat: { y: n.at.y, pitch: 0, roll: 0 } };
    }
    if (n.id === 'pet') return n.hand.body();
    if (n.id === 'gamelan') return { state: 'mallet', seat: { y: 0.38 + this.story.w.ground(n.at.x, n.at.z), pitch: 0, roll: 0 }, phase: this.hit && this.story.now - this.hit < 260 ? 1 - (this.story.now - this.hit) / 260 : 0 };
    return { state: { feed: 'scatter', pray: 'offer', rice: 'plant', kite: 'kite', fish: 'angle' }[n.id] };
  }

  /// The instances for the stage.
  props(eye) {
    const st = this.story, out = [], near = (p, r) => Math.hypot(p.x - eye[0], p.z - eye[2]) < r, put = (name, p, more) => out.push({ name, x: p.x, z: p.z, ...more });
    const { gamelan, kite, rice } = this.spots, n = this.now;
    if (gamelan && near(gamelan, 90)) put('play_gangsa', gamelan, { yaw: gamelan.yaw });
    if (rice && near(rice, 60)) for (let k = 0; k < this.s.rice; k++) put('sprout', this.shoot(k), { yaw: k * 2.4, scale: 1.0 });
    for (const l of this.laid) if (near(l, 60)) put('canang', l, { yaw: 0 });
    for (const g of this.grains) if (near(g, 25)) put('play_grain', g, { yaw: g.yaw });
    if (n?.id === 'kite') { const k = this.aloft(); put('play_kite', k, { y: k.y, yaw: k.yaw + Math.PI, roll: k.roll, pitch: -0.55, scale: 1.25 }); }
    else if (kite && near(kite, 90)) put('play_kite', kite, { y: st.w.ground(kite.x, kite.z) + 0.16, yaw: 0.6, pitch: -1.45 });
    if (n?.id === 'fish') {
      put('play_rod', { x: st.s.x, z: st.s.z }, { yaw: st.heading, pitch: n.bite ? 0.12 * Math.sin(st.now / 30) : 0 });
      if (n.shown) { const h = st.heading; put('play_fish', { x: st.s.x + Math.sin(h) * 0.55, z: st.s.z - Math.cos(h) * 0.55 }, { y: st.w.ground(st.s.x, st.s.z) + 1.15, yaw: h + Math.PI / 2, scale: n.shown / 100, roll: 0.25 * Math.sin(st.now / 60) }); }
    }
    return out;
  }

  /// Thread, float, smoke and the names of the places, drawn over the picture. `at(x, y, z)` gives { x, y, q }.
  paint(ctx, at, tag) {
    const st = this.story, n = this.now, s = st.s, ground = st.w.ground(s.x, s.z);
    const line = (a, b, sag, width) => {
      if (a.q < 0.3 || b.q < 0.3) return;
      ctx.strokeStyle = 'rgba(245, 245, 240, 0.75)'; ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + sag, b.x, b.y); ctx.stroke();
    };
    const h = st.heading;
    if (n?.id === 'kite') { const k = this.aloft(); line(at(s.x + Math.sin(h) * 0.3, ground + 1.5, s.z - Math.cos(h) * 0.3), at(k.x, k.y + 0.3, k.z), 30 * (1 - n.wind), 1); }
    if (n?.id === 'fish' && !n.shown) {
      const dip = n.bite ? -0.12 : 0.05 + 0.04 * Math.sin(st.now / 500), f = at(n.float.x, dip + 0.1, n.float.z);
      line(at(s.x + Math.sin(h) * 3.1, ground + 2.75, s.z - Math.cos(h) * 3.1), f, n.bite ? 0 : 24, 0.8);
      if (f.q > 0.3) { ctx.fillStyle = '#ff5a3c'; ctx.beginPath(); ctx.arc(f.x, f.y, n.bite ? 3 : 4.5, 0, TAU); ctx.fill(); if (n.bite) { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(f.x, f.y, 14, 5, 0, 0, TAU); ctx.stroke(); } }
    }
    for (const l of this.laid) {                                    // a thread of incense
      if (Math.hypot(l.x - s.x, l.z - s.z) > 25) continue;
      for (let i = 0; i < 9; i++) {
        const t = (i / 9 + this.time * 0.09) % 1, p = at(l.x + perlin(t * 2 + this.time * 0.2) * 0.35 * t, 0.12 + t * 1.5, l.z + t * 0.2);
        if (p.q > 0.3) { ctx.fillStyle = `rgba(235, 235, 240, ${(0.2 * (1 - t)).toFixed(3)})`; ctx.beginPath(); ctx.arc(p.x, p.y, (2 + t * 10) * Math.min(2, 8 / p.q), 0, TAU); ctx.fill(); }
      }
    }
    if (n || st.talking) return;
    for (const [id, p] of Object.entries(this.spots)) {
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d > 26 || d < p.r) continue;
      const a = at(p.x, st.w.ground(p.x, p.z) + 1.5, p.z);
      if (a.q > 0.5) tag(ctx, NAMES[id], a.x, a.y, 0, 'plain');
    }
  }

  /// Dots for the small map.
  marks() { return Object.values(this.spots).map(p => [p.x, p.z]); }
}

const KEEP_OPEN = Symbol('the panel already shows what comes next');
export { KEEP_OPEN };
const CANANG = { name: 'Canang sari', role: 'Offering of the day' }, GONG = { name: 'Gangsa', role: 'Bronze metallophone' };
