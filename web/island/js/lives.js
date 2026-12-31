// Island Story: what people do when nobody asks them anything. Each neighbour and each regular of the town has wants
// (hunger, company, their own habits) and picks what to do next among what the place offers at that hour: eat at a table,
// look over the stalls, sweep the court, stretch on the sand, stop for a word with someone. They walk there by a way that
// goes round what stands there. They notice the visitor, or not: it depends on who they are, on what they are doing and on
// how things stand between them. What happens nearby makes them turn, step back or come and help.
//
// It costs little: ways are searched for a third of a millisecond at a time, decisions are taken four times a second, and those far from
// the visitor do not walk at all, they are simply somewhere else later.

import { gait } from './characters.js';
import { SPORTSWEAR, WARDROBE } from './crowd.js';
import { bodied, wearing } from './looks.js';
import { LASTS } from './gestures.js';
import { servedAt, tableAt } from './kits.js';
import { chatter, hailing } from './parley.js';
import { Mind } from './minds.js';
import { soulOf } from './souls.js';
import { between, placed, routine, stance } from './training.js';
import { afoot, grade } from './slopes.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const bend = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (from, to, by) => from + clamp(bend(to - from), -by, by), face = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z));
const FAR = 130, STROLL = 1.2, JOG = 2.9;               // metres from the visitor beyond which nobody walks; metres a second

/// What one may be doing. `free`, 0 to 1: how easily one leaves it for a word. `last`: seconds. `hour`: how much it tempts by
/// day, at sunset, in the evening. `me` and `they`: how it is told, by them and of them.
/// A spot one gets onto and off again: a seat, or a machine.
const holds = spot => !!spot && !!(spot.seat || spot.gear);
export const ACTS = {
  idle: { pose: 'idle', free: 1, last: [6, 14], hour: [0.5, 0.5, 0.5], me: 'Nothing, just a little break', they: 'is taking a break' },
  eat: { pose: 'eat', hold: 'hold_plate', free: 0.6, last: [24, 44], hour: [0.8, 0.8, 1.8], feeds: 1, me: 'I’m eating, as you can see. Nasi campur', they: 'is eating a nasi campur' },
  drink: { pose: 'drink', hold: 'hold_glass', free: 0.9, last: [18, 34], hour: [0.8, 0.8, 1.2], slakes: 1, me: 'I’m having something cold', they: 'is drinking a juice' },
  phone: { pose: 'phone', hold: 'hold_phone', free: 0.75, last: [12, 26], hour: [0.6, 0.4, 0.8], me: 'I’m answering messages. Three people, same question', they: 'is tapping on a phone' },
  sit: { pose: 'sit', free: 1, last: [20, 46], hour: [0.7, 0.9, 0.8], rests: 1, me: 'I’m resting my legs', they: 'is resting in the shade' },
  shop: { pose: 'browse', free: 0.85, last: [12, 24], hour: [1.2, 0.7, 0.15], me: 'I’m choosing fruit. I squeeze, I sniff, I put it back', they: 'is doing the shopping' },
  watch: { pose: 'idle', free: 1, last: [16, 36], hour: [0.7, 1.2, 0.6], me: 'I’m watching people go by', they: 'is watching people go by' },
  round: { pose: 'idle', free: 0.9, last: [5, 11], hour: [1.6, 1.2, 0.5], me: 'I’m doing my round with the basket. Mangosteen?', they: 'is going round the market, basket on the head' },
  sea: { pose: 'idle', free: 0.95, last: [18, 40], hour: [0.9, 2.4, 0.4], me: 'I’m looking at the sea. It changes all the time', they: 'is looking at the sea' },
  photo: { pose: 'photo', hold: 'hold_phone', free: 0.6, last: [4, 8], hour: [0.5, 2, 0.3], me: 'I’m taking a photo. The fifteenth', they: 'is taking photos' },
  pray: { pose: 'offer', free: 0, last: [12, 20], hour: [0.7, 1, 0.4], me: 'I’m laying an offering', they: 'is praying at the door' },
  code: { pose: 'type', hold: 'hold_laptop', free: 0.7, last: [40, 80], hour: [2.2, 1.2, 1], me: 'I’m fixing a bug. There’s always one left', they: 'is working on a laptop' },
  sing: { pose: 'sing', hold: 'hold_mic', free: 0.1, last: [40, 70], hour: [0.02, 0.6, 2.4], me: 'I’m singing. Let me finish the chorus and I’m all yours', they: 'is singing at the microphone' },
  sweep: { pose: 'sweep', hold: 'hold_broom', free: 0.7, last: [18, 34], hour: [1, 0.8, 0.2], me: 'I’m sweeping. The leaves are ahead of me', they: 'is sweeping' },
  stretch: { pose: 'stretch', free: 0.7, last: [18, 32], hour: [1, 1.4, 0.2], tires: 1, me: 'I’m stretching before my back decides for me', they: 'is stretching' },
  jog: { pose: 'run', free: 0.1, last: [30, 50], hour: [0.8, 1.3, 0], tires: 1, me: 'I’m running! Well, I was', they: 'is running on the sand' },
  fish: { pose: 'angle', hold: 'play_rod', free: 0.8, last: [50, 100], hour: [0.9, 1.6, 0.9], me: 'I’m waiting for a bite. That’s the job', they: 'is fishing with a line' },
  rest: { pose: 'rest', free: 0.8, last: [30, 60], hour: [0.8, 1, 0.1], rests: 1, me: 'I’m having a nap. Well, I was', they: 'is having a nap by the water' },
  tinker: { pose: 'crouch', free: 0.6, last: [14, 28], hour: [1, 0.7, 0.2], me: 'I’m tightening a screw. Always the same one', they: 'is fixing a scooter' },
  work: { pose: 'work', free: 0.7, last: [20, 40], hour: [1.4, 1, 0.7], me: 'I’m working', they: 'is working' },
  sell: { pose: 'idle', free: 1, last: [14, 30], hour: [1.4, 1.2, 1], me: 'I’m minding the stall', they: 'is minding the stall' },
  serve: { pose: 'idle', free: 0.6, last: [2.5, 4], hour: [1.2, 1.2, 1.6], me: 'I’m serving. A table is already waiting', they: 'is serving the tables' },
  // at the gym: `train` is the movement (training.js)
  bench: { pose: 'sit', train: 'bench', free: 0.2, last: [44, 70], hour: [1, 1.4, 1.2], me: 'I’m pushing here. Wait until the set is over', they: 'is bench-pressing' },
  deadlift: { pose: 'idle', train: 'dead', free: 0.2, last: [40, 62], hour: [1, 1.4, 1.2], me: 'I’m lifting. Straight back, always', they: 'is lifting a bar' },
  curl: { pose: 'idle', train: 'curl', free: 0.4, last: [36, 56], hour: [1, 1.2, 1.2], me: 'Arms, to finish the session', they: 'is working with dumbbells' },
  pulldown: { pose: 'sit', train: 'pull', free: 0.2, last: [40, 60], hour: [1, 1.3, 1.1], me: 'Pull-downs, for the back', they: 'is pulling the high bar' },
  legs: { pose: 'sit', train: 'legs', free: 0.3, last: [40, 60], hour: [1, 1.2, 1], me: 'Legs. Tomorrow I’ll be walking downstairs backwards', they: 'is working the legs' },
  crunch: { pose: 'sit', train: 'crunch', free: 0.3, last: [34, 50], hour: [1, 1.2, 0.9], me: 'Abs. Don’t make me laugh', they: 'is doing sit-ups' },
  tread: { pose: 'idle', train: 'run', free: 0.2, last: [50, 90], hour: [1.2, 1.2, 1], me: 'I’m running without getting anywhere, it’s very philosophical', they: 'is running on the treadmill' },
  coach: { pose: 'idle', free: 0.9, last: [14, 28], hour: [1, 1.3, 1], me: 'I’m watching backs. Backs above all', they: 'is watching over the sets' },
  chat: { pose: 'talk', free: 0.7, last: [16, 30], hour: [1, 1, 1.2], me: 'We’re talking', they: 'is chatting' },
};
const HOURS = ['day', 'golden', 'evening'];
/// How much more an act tempts whoever lacks what it gives.
const eases = (a, { hunger: h, thirst: d, tired: t, heat }) => (a.feeds ? 0.25 + 2.6 * h * h : a.slakes ? 0.5 + 1.9 * d * d : a.rests ? 0.7 + 1.2 * t * t + 0.5 * heat * heat : a.tires ? 1.15 - 0.6 * t - 0.4 * heat : 1);

// ------------------------------------------------------------------------------------------------ finding one's way

/// Ways over the ground, searched on a grid a little at a time. `open(x, z)`: whether one may stand there; `slow(x, z)`: how
/// much one would rather not (a road).
export class Paths {
  constructor(open, slow = () => 1, cell = 0.6) { this.open = open; this.slow = slow; this.cell = cell; this.jobs = []; this.known = new Map(); this.found = new Map(); }

  can(i, j) {
    const key = i * 65536 + j;
    let v = this.known.get(key);
    if (v === undefined) { if (this.known.size > 60000) this.known.clear(); v = this.open(i * this.cell, j * this.cell) ? this.slow(i * this.cell, j * this.cell) : 0; this.known.set(key, v); }
    return v;
  }

  /// Asks for a way from `a` to `b`; `then` gets its points, or null.
  ask(a, b, then) {
    const key = [a.x, a.z, b.x, b.z].map(v => Math.round(v * 2)).join(), was = this.found.get(key);
    if (was) { then(was.map(p => p.slice())); return; }
    this.jobs.push({ search: this.search(a, b), key, then });
  }

  /// Goes on searching for `ms` milliseconds at most; to be called each frame.
  work(ms = 0.35) {
    const end = performance.now() + ms;
    while (this.jobs.length && performance.now() < end) {
      const job = this.jobs[0];
      let r;
      do r = job.search.next(); while (!r.done && performance.now() < end);
      if (!r.done) return;
      this.jobs.shift();
      if (r.value) { if (this.found.size > 300) this.found.clear(); this.found.set(job.key, r.value); }
      job.then(r.value && r.value.map(p => p.slice()));
    }
  }

  /// The nearest place to stand by (x, z), as grid cells, or null.
  foot(x, z) {
    const i = Math.round(x / this.cell), j = Math.round(z / this.cell);
    let best = null, near = 1e9;
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const d = Math.hypot((i + a) * this.cell - x, (j + b) * this.cell - z); if (d < near && this.can(i + a, j + b)) { near = d; best = [i + a, j + b]; } }
    return best;
  }

  /// Whether there is room to walk around cell (i, j): not a pocket between a table and its stools.
  wide(i, j) { let n = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (this.can(i + a, j + b)) n++; return n >= 5; }

  roomy(x, z) { return this.wide(Math.round(x / this.cell), Math.round(z / this.cell)); }

  * search(a, b, most = 6000) {
    const from = this.foot(a.x, a.z), to = this.foot(b.x, b.z);
    if (!from || !to) return null;
    const key = (i, j) => i * 65536 + j, cost = new Map([[key(...from), 0]]), back = new Map(), shut = new Set(), heap = [[0, ...from]];
    const left = (i, j) => { const x = Math.abs(i - to[0]), y = Math.abs(j - to[1]); return Math.max(x, y) + 0.414 * Math.min(x, y); };
    const push = e => { let k = heap.push(e) - 1; while (k && heap[k][0] < heap[k - 1 >> 1][0]) { const up = k - 1 >> 1; [heap[k], heap[up]] = [heap[up], heap[k]]; k = up; } };
    const pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; for (let k = 0; ;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[k][0]) break; [heap[k], heap[c]] = [heap[c], heap[k]]; k = c; } } return top; };
    for (let n = 0; heap.length && n < most; n++) {
      const [, i, j] = pop(), here = key(i, j);
      if (shut.has(here)) continue;
      shut.add(here);
      if (i === to[0] && j === to[1]) {
        const cells = [[i, j]];
        for (let k = here; back.has(k);) { k = back.get(k); const u = Math.round(k / 65536); cells.unshift([u, k - u * 65536]); }
        return yield* this.straight(cells.map(([u, v]) => [u * this.cell, v * this.cell]));
      }
      for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) {
        if (!u && !v) continue;
        const w = this.can(i + u, j + v), k = key(i + u, j + v);
        if (!w || shut.has(k) || (u && v && !(this.can(i + u, j) && this.can(i, j + v)))) continue;
        const g = cost.get(here) + Math.hypot(u, v) * w;
        if (g < (cost.get(k) ?? Infinity)) { cost.set(k, g); back.set(k, here); push([g + left(i + u, j + v), i + u, j + v]); }
      }
      yield;
    }
    return null;
  }

  /// Cuts the corners that may be cut.
  * straight(points) {
    const out = [points[0]];
    for (let i = 0; i < points.length - 1;) { let j = Math.min(points.length - 1, i + 24); while (j > i + 1 && !this.sees(points[i], points[j])) { j--; yield; } out.push(points[j]); i = j; }
    return out;
  }

  sees([ax, az], [bx, bz]) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2);
    let load = 0;
    for (let i = 1; i < n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, w = this.can(Math.round(x / this.cell), Math.round(z / this.cell)); if (!w || !this.open(x, z)) return false; load += w; }
    return load <= n * 1.35;                                     // a short cut along the road is no short cut
  }
}

// ------------------------------------------------------------------------------------------------ people

export class Person {
  /// `body` has x, z and heading: a neighbour of story.js, or nothing for a regular, who is their own. `mind`: minds.js.
  constructor(id, soul, body = null, mind = null) {
    Object.assign(this, { id, soul, mind: mind || new Mind(id, soul), b: body || this, x: 0, z: 0, heading: 0, phase: Math.random() * 6, speed: 0, mode: 'do', act: 'idle', spot: null, since: 0, until: 0, way: null, leg: 0, seated: 0, hold: 0, cool: 0, quiet: 2 + Math.random() * 8, says: null, talk: null, loves: {}, pace: 1, haunt: null });
  }

  get hunger() { return this.mind.needs.hunger; }
  set hunger(v) { this.mind.needs.hunger = v; }
  get mood() { return this.mind.v; }
  set mood(v) { this.mind.v = v; }

  get at() { return this.b; }
  get walking() { return this.mode === 'go'; }
  say(text, now, ms = 1400 + text.length * 62) { this.says = { text, until: now + ms }; this.quiet = 14 + Math.random() * 26; }
  feel(by) { this.mind.feel(by); }
}

/// One of a town's regulars (people.json) as the crew draws them: the clothes they are `dress`ed in, and all of their looks.
export function regular(r, town) {
  const dress = [...WARDROBE, ...SPORTSWEAR].find(w => w.id === r.outfit), name = `${r.id}-${town}`;
  const tone = r.own ? bodied(name, { ...dress.tone, ...r.wear }, { local: !!dress.local }) : { ...wearing({ ...dress, tone: { ...dress.tone, ...(r.wear?.old ? { old: true } : {}) } }, name), ...r.wear };
  return { dress, tone: { ...tone, town, trade: '' } };
}

export class Lives {
  /// `story`: what is asked of the game (open, s, w, crowd, bonds, stage). `scene.life`: the places and what one may do there.
  constructor(story, dice = Math.random) {
    this.story = story; this.dice = dice; this.now = 0; this.tick = 0;
    this.life = story.town.scene.life;
    this.paths = new Paths((x, z) => story.open(x, z), (x, z) => (this.kerb?.(x, z) > 0.3 ? 2.4 : 1));
    this.spots = this.life.spots.map(s => ({ ...s, haunt: [].concat(s.haunt) }));
    const beaches = Object.entries(this.life.haunts).filter(([, h]) => h.loungers);              // how far from its middle a beach has the loungers of the district
    for (const p of beaches.length ? story.play?.seats?.() || [] : []) for (const [id, h] of beaches) if (Math.hypot(p.x - h.x, p.z - h.z) < h.loungers) this.spots.push({ haunt: [id], acts: ['rest'], x: p.x, z: p.z, seat: p.y - story.w.ground(p.x, p.z), face: p.yaw, lounger: p });
    this.spots = this.spots.filter(s => !s.lounger || this.paths.foot(s.x, s.z));                  // one that cannot be walked up to is nobody's
    this.parade = (story.stage?.walkers || []).filter(w => w.parade);
    this.served = []; this.lay();
    const { regulars, souls } = story.town;
    this.regulars = regulars.map((r, i) => {
      const { dress, tone } = regular(r, story.town.id), soul = soulOf(r, i, !!dress.local, dress.tone.body === 'woman'), p = new Person(r.id, soul, null, story.inner?.of(r.id, soul));
      return Object.assign(p, { key: r.id, dress: dress.id, load: r.load, loves: r.loves || {}, pace: r.pace || 1, haunts: r.haunt, haunt: r.haunt[0], npc: { id: r.id, stranger: true, tone } });
    });
    this.neighbours = story.crowd.filter(n => souls[n.id]).map((n, i) => { const soul = soulOf({ ...souls[n.id], name: n.name }, 50 + i, true, n.tone.body === 'woman'), p = new Person(n.id, soul, n, story.inner?.of(n.id, soul)); n.life = p; p.haunt = '@' + n.id; p.haunts = [p.haunt, p.haunt, p.haunt]; return p; });
    this.people = [...this.neighbours, ...this.regulars];
    this.talks = [];
    this.trouble = null;
    for (const p of this.neighbours) { this.begin(p, 'idle', null); p.until = this.now + 1 + this.dice() * 5; }      // they were there already: from here on they live
    for (const p of this.regulars) this.settle(p, this.choose(p, true));
  }

  /// Where whoever serves sets a plate: before the seat that is nearest, and they stand as near to it as there is room.
  lay() {
    for (const s of this.spots.filter(q => typeof q.counter === 'number')) s.sets = { x: s.x + Math.sin(s.face) * 0.74, z: s.z - Math.cos(s.face) * 0.74, y: this.story.w.ground(s.x, s.z) + s.counter, yaw: s.face };
    const seats = this.spots.filter(s => s.seat && s.acts.includes('eat')).map(s => ({ s, ...servedAt(s, false) }));
    for (const spot of this.spots.filter(s => s.acts.includes('serve') && !s.counter)) {
      const at = seats.map(q => ({ q, d: d2(q, spot) })).filter(o => o.d < 2.4).sort((a, b) => a.d - b.d)[0]; if (!at) continue;
      const { q } = at, x = spot.x, z = spot.z; let near = 0;
      for (let k = 0.05; k <= 1 && at.d * (1 - k) > 0.55 && this.story.open(x + (q.x - x) * k, z + (q.z - z) * k); k += 0.05) near = k;
      Object.assign(spot, { x: x + (q.x - x) * near, z: z + (q.z - z) * near, face: face(spot, q), sets: { x: q.x, z: q.z, y: this.story.w.ground(q.s.x, q.s.z) + q.up, yaw: q.s.face + Math.PI }, low: q.up, seat_: q.s });
    }
  }

  get sky() { return Math.max(0, HOURS.indexOf(this.story.sky || 'day')); }
  get hour() { return this.story.hour || HOURS[this.sky]; }
  find(id) { return this.people.find(p => p.id === id) || null; }
  you() { return this.story.s; }

  // ------------------------------------------------------------------------------ what next

  /// Somebody comes to hand them something: they wait, and turn to it; and they take it.
  hold(p) { p.hold = Math.max(p.hold, 5); p.look = { until: this.now + 5, live: true }; }
  gets(p, name) { this.hold(p); p.got = { name, since: this.now }; }

  /// Whoever has a counter to mind does not leave it for a chat.
  keeps(p) { return this.spots.some(s => s.fixed && (s.haunt.includes('@' + p.id) || s.who?.includes(p.id))); }

  /// The best thing to do for `p`: { act, spot } or { act: 'chat', with }.
  choose(p, first = false) {
    const h = this.sky, wants = [], taken = new Set(this.people.filter(q => q !== p).flatMap(q => [q.spot, q.plan?.spot])), dice = this.dice;
    if (p.carries) {                                                       // a plate in hand goes to a table, whatever else one would like
      const spot = this.spots.filter(s => s.haunt.includes(p.haunt) && s.acts.includes('serve') && !s.counter && !taken.has(s)).sort(() => dice() - 0.5)[0];
      if (spot && !first) return { act: 'serve', spot };
      p.carries = false;
    }
    for (const spot of this.spots) {
      if (!spot.haunt.includes(p.haunt) || taken.has(spot) || spot.shut > this.now || (spot.who && !spot.who.includes(p.id)) || (spot.lounger && this.story.play?.now?.at === spot.lounger)) continue;
      for (const act of spot.acts) {
        if (act === 'serve' && !spot.counter) continue;
        const a = ACTS[act], love = p.loves[act] ?? (spot.who || p.load || spot.haunt[0] === '@' + p.id ? 1 : { sweep: 0, serve: 0, jog: 0, fish: 0, tinker: 0, stretch: 0, coach: 0, code: 0, sing: 0, pray: 0.12, photo: p.soul.local ? 0 : 0.4, work: 0 }[act] ?? (a.train ? 0 : 0.5));
        if (!love || !a.hour[h] || (p.load ? act !== 'round' : act === 'round')) continue;
        const need = eases(a, p.mind.needs) * p.mind.tempts(act, this.hour), way = 1 + d2(p.b, spot) / 40, again = spot === p.spot ? (spot.who ? 0.7 : 0.15) : act === p.act ? 0.45 : 1;
        wants.push([love * a.hour[h] * need * again * (0.45 + dice()) / (first ? 1 : way), { act, spot }]);
      }
    }
    if (!first && !p.load && !this.keeps(p)) for (const q of this.people) {
      if (q === p || q.haunt !== p.haunt && d2(p.b, q.b) > 14 || q.mode !== 'do' || q.talk || q.hold > 0 || ACTS[q.act].free < 0.5 || d2(p.b, q.b) > 22 || q.id === this.spoken) continue;
      const tie = p.soul.ties?.[q.id];
      wants.push([(p.loves.chat ?? 0.7) * ACTS.chat.hour[h] * (tie ? 1.5 : 0.35) * (p.act === 'chat' ? 0.1 : 1) * (0.3 + dice()) / (1 + d2(p.b, q.b) / 25), { act: 'chat', with: q }]);
    }
    return wants.sort((a, b) => b[0] - a[0])[0]?.[1] || { act: 'idle', spot: null };
  }

  /// Already there: the start of the visit, or someone nobody was looking at.
  settle(p, { act, spot }) {
    if (act === 'chat') act = 'idle';
    if (spot) { const at = holds(spot) ? spot : this.stand(spot); p.b.x = at.x; p.b.z = at.z; p.b.heading = spot.face ?? p.b.heading; p.out = holds(spot) ? this.stand(spot) : null; p.spot0 = holds(spot) ? spot : null; } else p.spot0 = null;
    this.begin(p, act, spot);
    p.seated = holds(spot) ? 1 : 0;
    p.until = this.now + (p.until - this.now) * this.dice();
  }

  /// Where one stands to be there: on the spot itself, or beside a seat, on the side one comes from (behind it, away from the table).
  stand(spot) {
    if (spot.fixed) return spot;
    if (spot.foot) return spot.foot;
    if (holds(spot)) for (const r of spot.gear ? [0.7, 0.9, 1.1, 1.3, 1.5, 1.7] : [0.6, 0.8, 1, 1.2]) for (const k of [Math.PI, 2.5, -2.5, 1.9, -1.9, 1.5, -1.5]) {
      const x = spot.x + Math.sin(spot.face + k) * r, z = spot.z - Math.cos(spot.face + k) * r, f = this.story.open(x, z) && this.paths.foot(x, z);
      if (f && this.paths.wide(...f)) return (spot.foot = { x, z });
    }
    const f = this.story.open(spot.x, spot.z) ? null : this.paths.foot(spot.x, spot.z);
    return (spot.foot = f ? { x: f[0] * this.paths.cell, z: f[1] * this.paths.cell } : { x: spot.x, z: spot.z });
  }

  begin(p, act, spot) {
    const a = ACTS[act], [lo, hi] = a.last;
    Object.assign(p, { mode: 'do', act, spot, since: this.now, until: this.now + lo + (hi - lo) * this.dice(), way: null, wait: 0, hurry: 1 });
    p.sets = null;
    if (act === 'serve') { p.carries = !!spot?.counter; p.brings = null; p.sets = spot && { at: spot.sets || null, low: spot.low ?? (spot.counter > 0.5 && spot.counter !== true ? spot.counter : null), fetch: !!spot.counter, done: false }; }
    if (a.feeds) p.hunger *= 0.3;
  }

  /// On the way to what was chosen.
  set(p, plan) {
    if (!plan || plan.act === 'chat' && !plan.with) return;
    const goal = plan.act === 'chat' ? this.beside(p, plan.with) : this.stand(plan.spot || p.b);
    if (!goal) { p.until = this.now + 4; return; }
    if (plan.act !== 'chat' && !plan.spot) { this.begin(p, 'idle', null); return; }
    if (d2(p.b, goal) < 0.5 && !(p.seated > 0)) { p.plan = plan; if (plan.spot) p.spot = plan.spot; this.sitOr(p); return; }
    p.mode = 'think'; p.plan = plan;
    this.paths.ask(p.seated > 0 && p.out ? p.out : p.b, goal, way => {
      if (p.plan !== plan || p.mode !== 'think') return;
      if (!way) { if (plan.spot) { plan.spot.bad = (plan.spot.bad || 0) + 1; plan.spot.shut = this.now + 45 * plan.spot.bad; } this.begin(p, 'idle', null); return; }
      way.push([goal.x, goal.z]);
      Object.assign(p, { mode: p.seated > 0 ? 'rise' : 'go', way, leg: 1, run: false });
      if (plan.spot) p.spot = plan.spot;
    });
  }

  /// A place to stand and talk to `q`, a step away and in front of them where that is free.
  beside(p, q) {
    for (const k of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.2, -2.2]) { const a = q.b.heading + k, x = q.b.x + Math.sin(a) * 1.15, z = q.b.z - Math.cos(a) * 1.15; if (this.story.open(x, z) && this.people.every(o => o === p || o === q || Math.hypot(o.b.x - x, o.b.z - z) > 0.7)) return { x, z }; }
    return null;
  }

  arrive(p, plan = p.plan) {
    p.plan = null; p.b.speed = 0;
    if (plan.errand) { plan.errand(); return; }
    if (plan.act === 'chat') {
      const q = plan.with;
      if (q.mode !== 'do' || q.talk || q.id === this.spoken || d2(p.b, q.b) > 2.2) { this.begin(p, 'idle', null); return; }
      this.begin(p, 'chat', null);
      const heat = (p.soul.ties?.[q.id]?.[1] ?? 1) < 0.35 && this.dice() < 0.5, talk = { a: p, b: q, heat, lines: chatter(p.soul, q.soul, { sky: this.hour, rumour: this.story.bonds?.rumour(), dice: this.dice, heat }), k: -1, next: this.now + 0.6, until: p.until };
      p.talk = q.talk = talk; q.until = Math.max(q.until, p.until); this.talks.push(talk);
      if (heat) for (const o of this.people) if (o !== p && o !== q && d2(o.b, p.b) < 9) this.glance(o, p.b, 3);
      return;
    }
    this.begin(p, plan.act, plan.spot);
    if (plan.spot?.loop && plan.act === 'jog') { p.mode = 'go'; p.way = Array.from({ length: 2 }, () => plan.spot.loop).flat().map(q => q.slice()); p.leg = 0; p.run = true; p.plan = { act: 'stretch', spot: plan.spot }; }
  }

  // ------------------------------------------------------------------------------ a frame

  /// True while someone near moves. `spoken`: the id of whoever the visitor is talking to.
  step(dt, now, spoken = null) {
    this.now = now / 1000; this.spoken = spoken;
    const you = this.you(), tick = (this.tick += dt) >= 0.25;
    if (tick) this.tick = 0;
    this.paths.work();
    let busy = false;
    for (const p of this.people) {
      const d = d2(p.b, you), far = d > FAR;
      if (p.says && now > p.says.until) p.says = null;
      p.hold = Math.max(0, p.hold - dt); p.cool -= dt; p.quiet -= dt;
      if (!this.story.inner) p.mind.pass(dt);              // else minds.js sees to it, and further off more seldom
      if (p.id === spoken) { p.until += dt; p.b.speed = 0; if (!(p.seated > 0) && !p.spot?.fixed) p.b.heading = turn(p.b.heading, face(p.b, you), dt * 4); busy ||= d < 60; continue; }
      if (far) { this.elsewhere(p, d); continue; }
      if (tick) this.notice(p, you, d);
      if (p.jolt) { p.jolt.left -= dt; const x = p.b.x + p.jolt.x * dt, z = p.b.z + p.jolt.z * dt; if (p.jolt.left > 0.35 && this.story.open(x, z)) { p.b.x = x; p.b.z = z; } if (p.jolt.left <= 0) p.jolt = null; busy = true; continue; }
      if (p.mode === 'settle' || p.mode === 'rise') this.seat(p, dt);
      else if (p.mode === 'go') { if (p.hold <= 0) this.walk(p, dt); else { p.b.speed = 0; if (p.look && p.look.until > this.now) p.b.heading = turn(p.b.heading, face(p.b, p.look.live ? you : p.look), dt * 3); } busy ||= d < 60; }
      else if (p.mode === 'do') {
        if (p.sets && !p.sets.done && !p.sets.fetch && !p.sets.mine && this.now - p.since > 0.8) {        // it is on the table: it stays there a while, unless someone eats from theirs
          p.sets.done = true; const { at } = p.sets, eats = p.spot?.seat_ && this.people.some(q => q.spot0 === p.spot.seat_ && q.act === 'eat'); this.served = this.served.filter(q => q.until > now);
          if (at && !eats) this.served = [...this.served.filter(q => d2(q, at) > 0.3), { name: 'hold_plate', ...at, seat: p.spot?.seat_, until: now + 40000 }];
        }
        const to = p.talk ? this.other(p).b : p.spot?.face !== undefined ? null : undefined, aim = to ? face(p.b, to) : to === null ? p.spot.face : p.b.heading;
        if (!(p.seated > 0)) p.b.heading = turn(p.b.heading, p.hold > 0 ? face(p.b, you) : aim, dt * 3.2);
        if (tick && this.now > p.until && !p.talk && p.hold <= 0) { const next = this.choose(p); if (next.spot && next.spot === p.spot) this.begin(p, next.act, next.spot); else this.set(p, next); }
      }
      if (tick && d < 14 && p.quiet < 0 && !p.talk && !p.says && p.b.ambient && p.mode === 'do' && !this.story.talking) p.say(p.b.ambient[Math.floor(this.dice() * p.b.ambient.length)], now, 5200);
    }
    for (const t of this.talks) this.converse(t, now, you);
    this.talks = this.talks.filter(t => !t.over);
    if (tick) { this.passersby(now, you); this.respect(); }
    return busy;
  }

  /// Nobody looks: no walking, one is there, and later somewhere else, or in another part of town with the hour.
  elsewhere(p, d) {
    if (p.talk) p.talk.until = 0;
    if (p.mode !== 'do') { const plan = p.plan; p.plan = null; this.settle(p, plan?.spot ? plan : this.choose(p, true)); return; }
    if (this.now < p.until || p.talk) return;
    const want = p.haunts[this.sky], place = this.life.haunts[want], you = this.you();
    if (want !== p.haunt && place && Math.hypot(place.x - you.x, place.z - you.z) > FAR) p.haunt = want;
    this.settle(p, this.choose(p, true));
  }

  seat(p, dt) {
    const down = p.mode === 'settle', spot = p.spot0 || p.spot, out = p.out || p.b;
    p.seated = clamp(p.seated + (down ? dt : -dt) / 0.75, 0, 1);
    const f = p.seated * p.seated * (3 - 2 * p.seated);
    p.b.x = out.x + (spot.x - out.x) * f; p.b.z = out.z + (spot.z - out.z) * f; p.b.heading = turn(p.b.heading, spot.face, dt * 5);
    if (down && p.seated >= 1) { p.mode = 'do'; p.b.heading = spot.face; } else if (!down && p.seated <= 0) { p.mode = 'go'; p.spot0 = null; p.lay = undefined; }
  }

  walk(p, dt) {
    const b = p.b, goal = p.way[p.leg], last = p.leg === p.way.length - 1;
    if (!goal) { this.sitOr(p); return; }
    const dx = goal[0] - b.x, dz = goal[1] - b.z, d = Math.hypot(dx, dz);
    if (p.toward !== goal) { p.toward = goal; p.best = Infinity; }
    const nearer = d < p.best - 0.01;                                                              // `wait`: the seconds one has got no nearer
    if (nearer) p.best = d;
    p.wait = Math.max(0, (p.wait || 0) + dt * (nearer ? -3 : 1));
    if (d < (last ? 0.12 : 0.4) || (last && p.plan?.errand && d < 0.9 && p.wait > 0.5)) { p.leg++; if (last) this.sitOr(p); return; }      // a plate can be handed over a chair
    if (p.wait > 5) { p.plan = null; p.spot = null; p.wait = 0; this.begin(p, 'idle', null); return; }  // no way through: something else, then
    const course = Math.atan2(dx, -dz), off = Math.abs(bend(course - b.heading)), top = (p.run ? JOG : STROLL * p.pace * p.mind.pace * (p.hurry || 1)) * afoot(grade(this.story.w.ground, b.x, b.z, b.heading));
    const want = Math.min(top, last && !p.run ? 0.25 + 1.5 * d : top) * (off > 1.2 ? 0.25 : 1);
    b.speed = b.speed + clamp(want - b.speed, -dt * 4, dt * 2.2);
    const step = Math.min(d, b.speed * dt), round = p.wait > 0.25 || p.round > 0;
    p.round = Math.max(0, (p.round || 0) - dt);
    if (round) p.side ||= this.dice() < 0.5 ? 1 : -1;
    for (const a of round ? [0, 0.8, 1.5, 1.9, -0.8, -1.5, -1.9].map(k => k * p.side) : [0]) {     // round it, and on along the same side: one who stops at each step never gets past
      const x = b.x + Math.sin(course + a) * step, z = b.z - Math.cos(course + a) * step;
      if (!this.free(p, x, z)) continue;
      if (a) { p.round = 0.7; p.side = Math.sign(a); }
      b.heading = turn(b.heading, course + a * 0.7, dt * 5);
      b.x = x; b.z = z; b.phase = (b.phase || 0) + step * gait(p.run ? 'run' : 'walk', p.npc?.tone || b.tone, p.run ? b.speed / 4.6 : b.speed / 1.1).rate;
      return;
    }
    b.heading = turn(b.heading, course, dt * 5); b.speed = Math.max(0, b.speed - dt * 6);
  }

  sitOr(p) {
    const plan = p.plan, spot = plan?.spot;
    if (holds(spot) && plan.act !== 'chat') { p.out = { x: p.b.x, z: p.b.z }; this.arrive(p, plan); p.mode = 'settle'; p.spot0 = spot; return; }
    p.out = null; this.arrive(p, plan || { act: 'idle', spot: null });
  }

  /// Room for one more step: the ground is clear, and nobody is walked into.
  free(p, x, z) {
    const you = this.you(), closer = (o, r) => { const now = Math.hypot(o.x - x, o.z - z); return now < r && now < Math.hypot(o.x - p.b.x, o.z - p.b.z); };
    const room = p.wait > (p.carries ? 0.8 : 2.5) ? 0.32 : 0.55;                                   // no other way: one squeezes past, and sooner with a plate in hand
    if (closer(you, 0.75) || this.people.some(q => q !== p && closer(q.b, q.seated > 0 ? Math.min(room, 0.42) : room)) || this.parade.some(w => w.at && closer(w.at, 1.1))) return false;
    return this.story.open(x, z) || !this.story.open(p.b.x, p.b.z);                                // one who is caught in something may always get out
  }

  // ------------------------------------------------------------------------------ the visitor, and what happens

  /// How things stand with the visitor, seen from `p`: what decides between a word, a wave, a nod and nothing.
  notice(p, you, d) {
    const st = this.story, tie = st.inner?.tie(p.id), regard = Math.min(st.bonds?.regard(p.id) ?? 0, tie?.fear > 30 || st.inner?.all.get(p.id)?.shut > st.inner?.clock ? -26 : 100), a = ACTS[p.act], free = p.talk ? 0.4 : p.mode === 'go' ? (p.run ? 0.1 : p.plan?.act === 'serve' ? 0.4 : 0.8) : a.free;
    const fast = st.drive?.riding ? Math.abs(st.drive.riding.m?.v || 0) : 0, foot = st.drive?.riding ? 0 : st.speed || 0;
    if (fast > 7 && d < 5) { this.startle(p, you, 'Hey! Easy!'); st.bonds?.touch(p.id, 'fast', p.soul.name); return; }
    if (foot > 2.4 && d < 1.3 && Math.abs(bend(face(you, p.b) - st.heading)) < 0.9) { this.startle(p, you, ['Oops! Pelan-pelan.', 'Hey, look where you’re going!', 'Easy!'][Math.floor(this.dice() * 3)]); st.bonds?.touch(p.id, 'bump', p.soul.name); return; }
    if (free <= 0 || st.talking || p.plan?.errand) return;
    if (d < 2.5 && foot < 0.4 && free > 0.35 && regard > -25) {                                  // someone stands there: they stop, and look up
      p.near = (p.near || 0) + 0.25;
      if (p.near > 0.5) { if (p.mode === 'go') p.hold = Math.max(p.hold, 0.8); this.glance(p, you, 1); if (p.cool <= 0) this.greet(p, you, regard, 1); }
      return;
    }
    p.near = 0;
    if (d > 8 || p.cool > 0) return;
    const seen = Math.abs(bend(face(p.b, you) - p.b.heading)) < 1.5;
    if (!seen) return;
    p.cool = 5;                                                                                 // whatever comes of it, not twice in a moment
    const will = p.soul.temper.warm * 0.75 + regard / 110 + (free - 0.7) * 0.5 + p.mood * 0.2 - (st.drunk?.b > 55 ? 0.35 : 0);
    if (regard < -25) { p.cool = 40; p.feel(-0.1); this.glance(p, you, 0.8); if (p.mode === 'go') p.hurry = 1.35; if (this.dice() < 0.3) p.say('Tss.', this.now * 1000); return; }
    if (this.dice() < will * 0.55) this.greet(p, you, regard, will);
    else if (d < 5) this.glance(p, you, 1.6);
  }

  /// A greeting that fits: a stop and a wave, or a hand up on the way, or a nod.
  greet(p, you, regard, will) {
    p.cool = 45 + this.dice() * 50;
    this.glance(p, you, 2.6);
    if (this.story.uproar?.loud > 0.3) return;             // not in the middle of that
    const line = hailing(this.story.folk?.scene?.(p) || { regard, soul: p.soul, sky: this.hour, me: {}, known: false }, this.dice);
    if (line && will > 0.45) p.say(line, this.now * 1000, 2400);
    if (will <= 0.35 || p.seated > 0) { p.nod = this.now; if (p.seated > 0) return; }
    if (will <= 0.35) return;
    p.wave = this.now;
    if (p.mode === 'go' && !p.run && !p.load && (will > 0.85 || regard > 30)) p.hold = 2;
  }

  glance(p, at, seconds) { p.look = { x: at.x, z: at.z, until: this.now + seconds, live: at === this.you() }; }

  startle(p, from, words) {
    if (p.jolt || p.stung > this.now) return;
    const a = face(from, p.b), v = p.seated > 0 ? 0 : 0.9;
    p.stung = this.now + 6; p.jolt = { left: 0.75, x: Math.sin(a) * v, z: -Math.cos(a) * v };
    p.feel(-0.25); p.say(words, this.now * 1000, 2200); this.glance(p, from, 2.5);
  }

  /// Something everyone near hears: heads turn, and after a fall someone comes.
  stir(kind, x, z) {
    const near = this.people.filter(p => Math.hypot(p.b.x - x, p.b.z - z) < 28 && p.id !== this.spoken);
    for (const p of near) { this.glance(p, { x, z }, 2.5 + this.dice() * 2); p.feel(STIRS[kind] ?? -0.12); }
    this.story.manners?.heard(kind, x, z); this.story.fauna?.hear?.(kind, x, z); if (SEEN[kind]) this.story.feelings?.scene(SEEN[kind], x, z, kind === 'fight' ? 14 : 11, 6);
    if (kind !== 'crash') return null;
    const help = near.filter(p => !(p.seated > 0) && p.act !== 'pray' && !p.load && (this.story.bonds?.regard(p.id) ?? 0) > -30).sort((a, b) => b.soul.temper.warm - a.soul.temper.warm)[0];
    if (!help) return null;
    if (help.talk) help.talk.until = 0;
    const you = this.you(), plan = { act: 'idle', spot: null, errand: () => { this.begin(help, 'idle', null); help.hold = 9; help.say(['Are you all right? Nothing broken?', 'Don’t move too fast. Are you all right?'][Math.floor(this.dice() * 2)], this.now * 1000, 4200); this.glance(help, you, 6); } };
    help.mode = 'think'; help.plan = plan; help.spot = null; help.talk = null;
    this.paths.ask(help.b, { x: x + 0.9, z: z + 0.9 }, way => { if (help.plan !== plan) return; if (!way) { this.begin(help, 'idle', null); help.plan = null; return; } Object.assign(help, { mode: 'go', way, leg: 1, run: false, hurry: 1.6 }); });
    return help;
  }

  /// The procession goes by: those close to it stop what they do, look, and join their hands once.
  respect() {
    const head = this.parade[0]?.at;
    if (!head || d2(head, this.you()) > FAR) return;
    for (const p of this.people) {
      if (p.talk || p.id === this.spoken || !(d2(p.b, head) < 30)) continue;
      const w = this.parade.find(w => w.at && d2(w.at, p.b) < 5.5);
      if (!w) continue;
      this.glance(p, w.at, 1);
      if (p.mode === 'go') p.hold = Math.max(p.hold, 0.6);
      if (!(p.bowed > this.now) && !(p.seated > 0) && p.act !== 'pray') { p.bowed = this.now + 60; p.wave = this.now + this.dice() * 0.8; }
    }
  }

  other(p) { return p.talk.a === p ? p.talk.b : p.talk.a; }

  /// Two of them talking: each in turn, for as long as it lasts.
  converse(t, now, you) {
    const { a, b } = t, end = () => { t.over = true; for (const p of [a, b]) if (p.talk === t) { p.talk = null; p.until = Math.min(p.until, this.now + 1 + this.dice() * 2); p.feel(t.heat ? -0.05 : 0.15); } };
    if (this.now > t.until || a.talk !== t || b.talk !== t || a.id === this.spoken || b.id === this.spoken || a.jolt || b.jolt) { end(); return; }
    if (this.now < t.next) return;
    t.k++;
    const line = t.lines[t.k];
    if (!line) { t.turn = (t.turn || 0) ^ 1; t.next = this.now + 2.5 + this.dice() * 2; return; }            // and on, out of earshot
    t.turn = line[0];
    const who = line[0] ? b : a;
    if (d2(who.b, you) < 13 && !this.story.talking) who.say(line[1], now);
    if (/^(Ha|Hihi)/.test(line[1])) who.laugh = this.now;
    t.next = this.now + 1.2 + line[1].length * 0.055;
  }

  /// The traffic's own passers-by only call out, now and then.
  passersby(now, you) {
    for (const p of this.story.stage?.company?.passers || []) {
      if (p.says && now > p.says.until) p.says = null;
      if (p.asked > now || Math.hypot(p.at.x - you.x, p.at.z - you.z) > 4.5 || this.story.talking) continue;
      if (this.story.uproar?.loud > 0.3) { p.asked = now + 6000; continue; }
      p.asked = now + 60000; p.soul ||= soulOf(p.base || null, p.seed, !!p.who.local, p.who.tone.body === 'woman', p.who.does);
      if (this.dice() > p.soul.temper.warm * 0.7) continue;
      p.wave = now / 1000;
      const line = hailing({ regard: this.story.bonds?.s.rep || 0, soul: p.soul, sky: this.hour, me: {}, known: false }, this.dice);
      if (line) p.says = { text: line, until: now + 2200 };
    }
  }

  // ------------------------------------------------------------------------------ what is seen

  /// How a person is held at this moment, for the crew (characters.js). `speaking`: it is their turn to talk to the visitor.
  pose(p, t, speaking = true) {
    const b = p.b, a = ACTS[p.act], spoken0 = p.id === this.spoken, out = { x: b.x, z: b.z, heading: b.heading, phase: b.phase || 0, t, pace: 1, load: p.load, smile: clamp(p.mood * 0.7, 0, 0.9), feel: heartOf(p) }, s = this.now - p.since, wave = this.now - (p.wave ?? -9), still = p.seated > 0 && p.spot0 ? p.spot0 : p.seated > 0 ? p.spot : null;
    if (still?.seat) out.sits = { h: still.seat, f: p.seated * p.seated * (3 - 2 * p.seated), back: still.back };
    if (this.now - (p.laugh ?? -9) < 2.4) { out.state = 'laugh'; out.phase = this.now - p.laugh; if (spoken0) out.gaze = this.you(); return out; }
    const sign = p.mind.sign, clock = this.story.inner?.clock ?? 0;
    if (sign && clock - sign.since < sign.long && !(p.seated > 0) && !p.load && !p.jolt && !(p.mode === 'go' && b.speed > 0.06 && !(p.hold > 0) && !spoken0)) { out.state = sign.state; out.phase = clock - sign.since; if (spoken0 || sign.state === 'halt') out.gaze = this.you(); return out; }
    if (p.got && this.now - p.got.since < LASTS.hand) return Object.assign(out, { state: 'hand', hold: p.got.name, gives: false, phase: this.now - p.got.since, gaze: this.you() });
    if (p.look && this.now < p.look.until) out.gaze = p.look.live ? this.you() : p.look;
    if (this.now - (p.nod ?? -9) < 0.9) out.dip = Math.sin((this.now - p.nod) / 0.9 * Math.PI);
    const spoken = p.id === this.spoken, walks = p.mode === 'go' && b.speed > 0.06 && !(p.hold > 0) && !spoken;
    const gear = still?.gear ? still : p.mode === 'do' && p.spot?.gear && a.train ? p.spot : null;
    if (gear && !walks) { if (this.trains(p, a, gear, out, still)) return out; }
    if (p.load) { out.state = walks ? 'carry' : 'held'; out.pace = Math.max(0.1, b.speed / 1.1); if (spoken || p.look) out.gaze ||= this.you(); return out; }
    if (spoken) { out.state = speaking ? 'talk' : 'listen'; out.gaze = this.you(); return out; }
    if (p.jolt) { out.state = 'startle'; out.phase = 0.75 - p.jolt.left; return out; }
    if (walks) {
      const tray = p.carries && p.plan?.act === 'serve';
      out.state = p.run ? 'run' : tray ? 'tray' : 'walk'; out.pace = Math.max(0.1, p.run ? b.speed / 4.6 : b.speed / 1.1);
      if (tray) { out.hold = p.brings?.name || 'hold_plate'; out.wide = p.brings?.wide; }
      if (wave >= 0 && wave < 1.6 && !tray) out.hail = Math.sin(clamp(wave / 1.6, 0, 1) * Math.PI) ** 0.6;
      return out;
    }
    if (wave >= 0 && wave < 1.4 && !p.talk && !(p.seated > 0) && (p.mode !== 'do' || a.free > 0.45)) { out.state = 'wave'; out.phase = wave; return out; }
    if (p.talk) { const mine = (p.talk.turn || 0) === (p.talk.b === p ? 1 : 0); out.state = mine ? (p.talk.heat ? 'argue' : 'talk') : 'listen'; out.gaze = this.other(p).b; return out; }
    if (p.mode !== 'do' && p.mode !== 'settle') { if (p.seated > 0 && !still?.seat) { out.state = 'walk'; out.pace = 0.5; out.phase = p.seated * 4; } else out.state = p.seated > 0 ? 'sit' : 'idle'; return out; }
    if (p.mode === 'settle' && a.hold) { out.state = 'sit'; return out; }
    out.state = p.spot?.pose || (a.pose === 'run' ? 'idle' : a.pose); out.hold = p.spot?.pose ? null : a.hold;
    if (p.spot?.pose && a.hold) { out.state = a.pose; out.hold = a.hold; }
    if (p.act === 'serve') {                                       // a plate set down, or taken from the counter; then a moment's rest
      const q = p.sets; if (!q || s > 1.6 && !q.fetch) { out.state = 'idle'; out.hold = null; return out; }
      return Object.assign(out, { state: 'traystill', hold: q.name || 'hold_plate', wide: q.wide, at: q.at, low: q.low, fetch: q.fetch, done: q.done, phase: s });
    }
    const board = p.spot && tableAt(p.spot);                        // a table before one: the plate stays on it, the glass goes back to it
    if (board) { out.board = board; out.reach = p.spot.reach; if (out.state === 'eat') out.state = 'dine'; }
    if (GESTURED.has(out.state)) out.phase = out.state === 'drink' ? s % 9 : s;
    return out;
  }

  /// The regulars, for this frame.
  actors(speaking) {
    const t = this.now;
    return this.regulars.map((p, i) => ({ npc: p.npc, ...this.pose(p, t + i * 2.3, speaking) }));
  }

  /// Someone at a machine: gets on it, trains, sits up to talk. False when this is not the moment for it.
  trains(p, a, spot, out, still) {
    const busy = a.train && p.mode === 'do' && p.id !== this.spoken && !p.talk && !(p.hold > 0) && !(this.now - (p.laugh ?? -9) < 2.4), g = this.story.w.ground(spot.x, spot.z), dt = clamp(this.now - (p.laidAt ?? this.now), 0, 0.2), k = p.id.length % 3;
    p.laidAt = this.now; p.lay = clamp((p.lay ?? (busy ? 1 : 0)) + (busy ? dt : -dt) / 0.9, 0, 1);
    out.gear = spot.gear; out.kg = p.soul.woman ? [25, 30, 35][k] : [45, 60, 50][k];
    if (a.train === 'run') {
      if (!busy) { out.y = (spot.y || 0) * (still ? p.seated : 1); return false; }
      const v = 2.5 + 0.35 * k; p.belt = (p.belt || 0) + (v - (p.belt || 0)) * Math.min(1, dt * 1.2); p.b.phase = (p.b.phase || 0) + p.belt * dt * gait('walk', p.npc?.tone, p.belt / 1.1).rate;
      Object.assign(out, { y: spot.y, state: p.belt > 2.2 ? 'run' : 'walk', pace: p.belt > 2.2 ? p.belt / 4.6 : Math.max(0.1, p.belt / 1.1), phase: p.b.phase }); return true;
    }
    if (p.lay <= 0) { p.lay = busy ? p.lay : undefined; return false; }
    const now = routine(a.train, this.now - p.since), seated = { back: 0, y: spot.seat ?? null, pitch: 0 }, to = placed(between(seated, stance(now.state, now.u), p.lay), spot, g);
    out.sits = undefined; out.gaze = null;
    Object.assign(out, to, { state: p.lay < 0.45 && spot.seat ? 'sit' : now.state, phase: now.u, hold: now.on && p.lay >= 1 ? { bench: 'bar_' + out.kg, dead: 'bar_' + (out.kg + 20), curl: 'bell_' + (p.soul.woman ? 6 : 10 + 2 * k), pull: 'gym_latbar' }[a.train] || null : null });
    if (a.train === 'dead') out.kg += 20;
    if (out.hold) this.story.city?.gym.ready(out.hold);
    return true;
  }

  /// Who is saying something aloud within `reach` of the visitor, the nearest first: { x, z, text }.
  voices(reach = 15) {
    const you = this.you(), all = [...this.people.map(p => [p.b, p.says]), ...(this.story.stage?.company?.passers || []).map(p => [p.at, p.says])];
    return all.filter(([b, s]) => s && d2(b, you) < reach).sort((a, b) => d2(a[0], you) - d2(b[0], you)).map(([b, s]) => ({ x: b.x, z: b.z, text: s.text }));
  }

  /// Where someone is and what they are at, in words, for those who are asked about them. On a beach, at a stall: at the stall.
  whereabouts(p) {
    const area = Object.values(this.life.haunts).filter(h => h.name && Math.hypot(h.x - p.b.x, h.z - p.b.z) < h.r).sort((a, b) => a.r - b.r)[0], walks = p.mode !== 'do' && p.plan?.act;
    const told = p.talk ? `is talking with ${this.other(p).soul.name}` : p.spot?.they || ACTS[p.act].they;
    return { place: area?.name || null, doing: walks ? 'is walking over there' : told, me: this.now - p.since < 0.2 || walks ? 'Just passing, I’m going a little further' : (p.spot?.acts.includes(p.act) && p.spot.me) || ACTS[p.act].me };
  }
}
/// What a thing that happens in the street does to the mood of those who see it; a fight more than the rest.
/// And what it looks like on their faces for a moment.
const SEEN = { fight: { fear: 0.55, surprise: 0.4 }, crash: { surprise: 0.8, sad: 0.4 }, row: { doubt: 0.6 }, song: { joy: 0.45 }, cheer: { joy: 0.7 }, drums: { doubt: 0.6, fear: 0.25 } };
/// What one is about shows too, and so does a bad day, or an empty stomach.
const ABOUT = { sea: { awe: 0.55, calm: 0.4 }, watch: { calm: 0.4 }, eat: { joy: 0.3 }, drink: { joy: 0.2 }, code: { doubt: 0.5 }, tinker: { doubt: 0.45 }, sweep: { calm: 0.3 }, work: { effort: 0.25 }, pray: { prayer: 0.8, calm: 0.5 }, jog: { effort: 0.5 }, sing: { joy: 0.5, tender: 0.4 }, phone: { doubt: 0.25 }, photo: { joy: 0.4 } };
function heartOf(p) {
  const feel = { ...(p.mode === 'do' ? ABOUT[p.act] : null) };
  if (p.mood < -0.2) feel.sad = Math.min(0.8, -p.mood * 0.9); if (p.hunger > 0.8) feel.tired = 0.4;
  if (p.talk?.heat) feel.anger = 0.55;
  return feel;
}
const STIRS = { crash: -0.05, row: -0.04, song: 0.1, cheer: 0.07 };
const GESTURED = new Set(['eat', 'dine', 'drink', 'phone', 'photo', 'stretch', 'browse', 'sweep']);
