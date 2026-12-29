// Island Story: what happens in the street by itself. Now and then a few people come from round a corner and something takes
// place between them: two of them argue over a scooter or a bill, old friends find each other, somebody has finished a roof,
// a phone plays and three people dance, others hold a meeting under a tree, film themselves for the eleventh time, leave a
// place for the night; seldom, an argument goes too far and somebody parts the two; and in some towns there is the one
// everybody has a story about. One may watch, walk on, or have a hand in it. Then they go their ways.
// One scene at a time, never beside a temple nor in the way of a procession, never on top of one, with a good while between
// two of them; how often, and which, a town says in its city.json (`moments`). Those who play in them are strangers like
// the others of the street (crowd.js), one may speak to them, and none of them is anyone real. The words are in moment-words.js.

import { gait } from './characters.js';
import { BLOWS, DANCES, beat } from './moves.js';
import { own } from './counterpart.js';
import { KEEP_OPEN as KEEP } from './activities.js';
import { drivable } from './streets.js';
import { roll } from './hail.js';
import { SCOOTERS } from './scooters.js';
import { Paths } from './lives.js';
import { CREATORS, DANCERS, DISPUTES, GILA, HARD, LEAVERS, NOMADS, PARTIES, REUNIONS, STRUCK, WIRED } from './moment-words.js';

/// What a town may say, and one that says nothing. `every`: seconds between two scenes; `first`: before the first; `kinds`:
/// how likely each is against the others, 0 never.
export const MOMENTS = { every: [70, 150], first: [16, 34], kinds: { dispute: 3, reunion: 3, party: 2, dancers: 1.5, nomads: 1.5, creators: 1.5, leavers: 1.5, struck: 0.9, wired: 0.7, brawl: 0.35, gila: 0 } };
/// And how much of that is left by day, in the low sun, in the evening.
const HOURS = { dispute: [1, 0.8, 0.6], reunion: [1, 1, 0.8], party: [0.6, 1, 1], dancers: [0.2, 0.8, 1.4], nomads: [1.2, 0.8, 0], creators: [1, 1.4, 0.2], leavers: [0, 0.3, 1.5], struck: [1.4, 0.3, 0], wired: [0, 0.4, 1.5], brawl: [0.1, 0.3, 1], gila: [0.35, 0.9, 1.6] };
const SKIES = ['day', 'golden', 'evening'], TAU = Math.PI * 2;
const NEAR = 15, LOST = 70, REACH = 3.4;                 // metres: from where one hears them; from where they are let go; to have a hand in it
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), soft = v => { const f = clamp(v, 0, 1); return f * f * (3 - 2 * f); };
const NOBODY = [];

/// The rules of a town, whole.
export const rulesOf = said => ({ every: said?.every || MOMENTS.every, first: said?.first || MOMENTS.first, kinds: { ...MOMENTS.kinds, ...said?.kinds } });
/// Everything wrong with a town's `moments`, as sentences.
export function checkMoments(said) {
  if (said === undefined) return [];
  const pair = v => v === undefined || Array.isArray(v) && v.length === 2 && v.every(n => Number.isFinite(n) && n >= 5) && v[0] <= v[1];
  return [[pair(said.every) && pair(said.first), 'city: moments.every and moments.first are [least, most], in seconds'],
    [Object.entries(said.kinds || {}).every(([k, v]) => k in MOMENTS.kinds && v >= 0), 'city: moments.kinds has only kinds the game knows']].filter(([ok]) => !ok).map(([, words]) => words);
}
/// Which kind is next: by weight, never the same twice in a row; null when the hour has none.
export function draw(kinds, sky, last, f) {
  const h = Math.max(0, SKIES.indexOf(sky)), list = Object.entries(kinds).map(([k, w]) => [k, k === last ? 0 : w * HOURS[k][h]]).filter(([, w]) => w > 0); let left = f * list.reduce((s, [, w]) => s + w, 0);
  for (const [k, w] of list) if ((left -= w) < 0) return k;
  return list[0]?.[0] || null;
}
/// Where `n` people stand to face one another round (x, z): [x, z, heading] each.
export function round(x, z, n, turn = 0) { const r = n < 3 ? 0.56 : 0.62 + 0.13 * n; return Array.from({ length: n }, (_, i) => { const a = turn + i / n * TAU; return [x + Math.sin(a) * r, z - Math.cos(a) * r, wrap(a + Math.PI)]; }); }
/// Said by somebody who has had too many: vowels that drag, and every word still a word. Always the same for the same line.
export function drawl(text) { let n = text.length; return text.replace(/\p{L}{4,}/gu, word => { n = (Math.imul(n, 31) + word.length * 7 + word.charCodeAt(1)) >>> 0; const v = n % 10 < 4 ? word.slice(1).search(/[aeiouéèô](?![aeiouéèô])/) + 1 : 0; return v > 0 ? word.slice(0, v) + word[v].repeat(2) + word.slice(v) : word; }); }
/// How long a line stays in the air, in seconds.
export const lasts = text => 1.25 + text.length * 0.052;

export class Moments {
  constructor(city, dice = Math.random) { this.city = city; this.story = city.story; this.dice = dice; this.count = 0; this.last = null; this.moved(); }

  /// On another ground, or starting again: whoever was there is gone.
  moved() { this.now = this.own = null; this.parts = NOBODY; this.ride = null; this.wait = this.between(rulesOf(this.story.town?.moments).first); }
  reset() { this.moved(); }
  between([a, b]) { return a + this.dice() * (b - a); }
  pick(list) { return list[Math.floor(this.dice() * list.length)]; }
  get rules() { const said = this.story.town.moments; if (this.said !== said || !this.kept) { this.said = said; this.kept = rulesOf(said); } return this.kept; }
  /// Ways on foot: those of the people of the town, or, where it has none of its own, some of one's own.
  get paths() { const st = this.story; return st.lives?.paths || (this.own ||= new Paths((x, z) => st.open(x, z), (x, z) => ((st.kerb?.(x, z) ?? 0) > 0.3 ? 2.4 : 1))); }
  get folk() { return this.story.stage?.company?.folk || null; }

  // ------------------------------------------------------------------------------ where, who, and from where

  /// Whether this is a time for it: one is on foot, free, on dry land and in a town that lives.
  get free() {
    const st = this.story;
    return !!(this.folk && !st.talking && !st.together?.busy && !st.drive?.riding && !this.city.held && !this.city.drawer.open && !st.play?.now && !st.drunk?.held && !(st.swim || st.roam?.swims));
  }
  /// Whether it is within `r` metres of a temple's ground, or near a procession.
  holy(x, z, r = 10) { const st = this.story; return st.drive?.temple(x, z) < r || !!st.stage?.company?.procession.some(w => w.at && Math.hypot(w.at.x - x, w.at.z - z) < r + 8); }

  /// Everybody who stands about, besides those of the scene.
  others() { const st = this.story; return [...(st.crowd || []), ...(st.lives?.regulars || []), ...(st.stage?.company?.passers || []).filter(p => !this.parts.includes(p)).map(p => p.at)]; }

  /// Room for people `wide` metres round (x, z): flat, dry, clear of the road, of others and of where somebody has something to do.
  room(x, z, wide, others) {
    const st = this.story, g = st.w.ground(x, z); if (!st.open(x, z) || (st.kerb?.(x, z) ?? 0) > 0.3 || this.holy(x, z)) return false;
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, px = x + Math.sin(a) * wide, pz = z - Math.cos(a) * wide; if (!st.open(px, pz) || (st.kerb?.(px, pz) ?? 0) > 0.3 || Math.abs(st.w.ground(px, pz) - g) > 0.35) return false; }
    if (st.drive?.bump(x, z, wide + 1.1, 1e9, 1e9)) return false;
    return !others.some(o => Math.hypot(o.x - x, o.z - z) < wide + 0.7) && !(st.lives?.spots || []).some(s => Math.hypot(s.x - x, s.z - z) < wide + 0.5);
  }
  seen(x, z, up = 1.4) { const st = this.story, eye = st.pose?.eye; if (!eye) return true; const dx = x - eye[0], dz = z - eye[2], d = Math.hypot(dx, dz), t = st.pose.target || [st.s.x, 0, st.s.z], tx = t[0] - eye[0], tz = t[2] - eye[2]; return (dx * tx + dz * tz) / (d * Math.hypot(tx, tz) || 1) > 0.35 && !st.w.occluded?.(eye, x, st.w.ground(x, z) + up, z); }

  /// A place for it, a few steps ahead of one and in the open; null when the street has none.
  place(wide) {
    const st = this.story, { x, z } = st.s, yaw = st.cam?.yaw ?? st.heading, others = this.others(); let best = null;
    for (let i = 0; i < 90; i++) {
      const a = yaw + (this.dice() - 0.5) * (i < 60 ? 1.8 : TAU), r = 7 + this.dice() * (i < 45 ? 7 : 13), px = x + Math.sin(a) * r, pz = z - Math.cos(a) * r;
      if (!this.room(px, pz, wide, others)) continue;
      let shut = 0; for (let k = 0; k < 8; k++) { const b = k / 8 * TAU; if (!st.open(px + Math.sin(b) * (wide + 1.6), pz - Math.cos(b) * (wide + 1.6))) shut++; }      // rather in the open than in a corner
      const cost = shut * 0.35 + Math.abs(r - 10) * 0.15 + Math.abs(wrap(a - yaw)) * 0.6 + (this.seen(px, pz) ? 0 : 2.5); if (!best || cost < best[2]) best = [px, pz, cost];
      if (i > 30 && best[2] < 0.9) break;
    }
    return best && best.slice(0, 2);
  }
  /// Somewhere one does not see, `from` to `to` metres away from (x, z).
  hidden(x, z, from = 16, to = 42) {
    const st = this.story;
    for (let i = 0; i < 80; i++) { const a = this.dice() * TAU, r = from + this.dice() * (to - from), px = x + Math.sin(a) * r, pz = z - Math.cos(a) * r; if (st.open(px, pz) && Math.hypot(px - st.s.x, pz - st.s.z) > 12 && !this.seen(px, pz)) return { x: px, z: pz }; }
    return null;
  }

  /// Somebody new, of one of these kinds of people.
  hire(kinds, at, suits = () => true) {
    const seed = Math.floor(this.dice() * 1000), about = new Set(this.parts.map(p => p.who.id)); let who = this.folk.of(kinds, seed); for (let i = 1; (about.has(who.id) || !suits(who)) && i < 12; i++) who = this.folk.of(kinds, seed + i * kinds.length);
    const key = `p.m${++this.count}`;
    return this.part(key, seed, who, at);
  }
  part(key, seed, who, at, base = null) { return { key, seed, who, base, duty: true, npc: this.folk.npc(key, who), at: { x: at.x, z: at.z, heading: 0 }, state: 'idle', phase: this.dice() * 6, pace: 1, more: {}, v: 0, way: null, leg: 0, brisk: 1.12 + 0.3 * own(key, 2), stuck: 0 }; }

  // ------------------------------------------------------------------------------ a scene begins

  /// `kind`: which; by itself, or when asked for (`at`: [x, z]). True when somebody is on the way.
  start(kind = null, at = null) {
    if (this.now || !this.folk) return false;
    kind ||= draw(this.rules.kinds, this.story.sky, this.last, this.dice()); if (!kind) return false;
    const made = this.make(kind), small = this.small, n = Math.min(made.cast.length, small ? 3 : 4), spot = at || this.place(n > 2 ? 1.35 : 0.95); if (!spot) return false;
    const m = this.now = { kind, ...made, n, at: spot, marks: round(...spot, n, this.dice() * TAU), mode: 'come', t: 0, i: 0, next: 0, due: 0, turn: null, pose: null };
    this.last = kind; this.parts = [];
    if (made.rides && this.setOff(m)) return true;
    const home = this.hidden(...spot, 11, 24) || this.hidden(...spot); if (!home) { this.now = null; return false; }
    for (let i = 0; i < n; i++) {
      const from = i && made.apart ? this.hidden(...spot, 11, 24) || home : home, p = this.hireFor(m, i, { x: from.x, z: from.z }); p.late = made.apart ? 0 : i * 0.75; this.parts = this.parts.concat(p);
      if (made.ails && !i) { p.ails = made.ails === 'zat' ? 'high' : 'faint'; p.brisk = made.ails === 'zat' ? 1.5 : 0.7; }
      this.bring(m, p, m.marks[i]);
    }
    return true;
  }
  /// `p` on the way to the place, from somewhere nearer or from another side when it is a long way round.
  bring(m, p, to, tries = 0) {
    this.send(p, to, way => {
      if (this.now !== m || !this.parts.includes(p)) return; const far = way ? way.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - way[i][0], q[1] - way[i][1]), 0) : Infinity; if (far < 34 + tries * 6) return;
      const from = tries < 5 ? this.hidden(...m.at, 9 + tries * 2, 20 + tries * 4) : null; if (from && !this.seen(p.at.x, p.at.z)) { Object.assign(p.at, from); this.bring(m, p, to, tries + 1); } else if (!way) this.drop();
    });
  }
  hireFor(m, i, at) {
    if (m.kind === 'gila' && i === 0) return this.buzz(at);
    return this.hire(m.cast[i], at, m.ails && !i ? who => !who.tone.glasses && !who.tone.hat && !who.does?.young : undefined);      // one has to see their eyes, and why the sun got them
  }
  /// A phone shows fewer people.
  get small() { return this.story.w.renderer?.()?.tier?.name === 'mobile'; }

  make(kind) {
    if (kind === 'dispute' || kind === 'brawl') { const d = this.pick(kind === 'brawl' ? DISPUTES.filter(q => ['vague', 'course', 'musique'].includes(q.id)) : DISPUTES); return { cast: d.cast, lines: d.lines, words: d, heat: true, hard: kind === 'brawl' }; }
    if (kind === 'reunion') return { cast: [['warga', 'keluarga', 'surfeur', 'vacances'], ['warga', 'hotel', 'fit', 'vacances']], lines: this.pick(REUNIONS), apart: true };
    if (kind === 'party') { const p = this.pick(PARTIES); return { cast: p.cast, lines: p.lines, words: p, glad: true }; }
    if (kind === 'dancers') return { cast: DANCERS.cast, lines: DANCERS.lines, words: DANCERS, glad: true };
    if (kind === 'nomads') return { cast: NOMADS.cast, lines: this.pick(NOMADS.lines), words: NOMADS };
    if (kind === 'creators') return { cast: CREATORS.cast, lines: CREATORS.lines, words: CREATORS };
    if (kind === 'struck') return { cast: STRUCK.cast, lines: STRUCK.lines, words: STRUCK, ails: 'soleil' };
    if (kind === 'wired') return { cast: WIRED.cast, lines: WIRED.lines, words: WIRED, ails: 'zat' };
    if (kind === 'leavers') return { cast: LEAVERS.cast, lines: LEAVERS.lines, words: LEAVERS };
    return { cast: [[], ['resto', 'warga', 'hotel']], lines: GILA.pesters, words: GILA, apart: true, rides: this.dice() < 0.4 };
  }

  /// Finds `p` a way to (x, z).
  send(p, [x, z], then = null) { p.way = null; this.paths.ask(p.at, { x, z }, way => { p.way = way; p.leg = 1; p.goal = [x, z]; then?.(way); }); }

  /// They all go at once, those who can see one included: only when there is nothing else for it.
  drop() { this.now = null; this.parts = NOBODY; this.ride = null; this.wait = this.between(this.rules.every); }

  // ------------------------------------------------------------------------------ each frame

  /// True while something moves.
  step(dt) {
    const st = this.story, m = this.now; if (!this.city.live) return false;
    this.own?.work();
    if (!m) {
      if (this.free) this.wait -= dt;
      if (this.wait > 0) return false;
      this.wait = 6; if (!this.holy(st.s.x, st.s.z, 10)) this.start();                               // no room here: again a little further on
      return !!this.now;
    }
    const taken = st.together?.partner, hers = taken && this.parts.find(p => p.key === taken.key || p.key === st.together.key);
    if (hers && !m.broken) { m.broken = hers; this.scatter(hers); }
    const d = Math.hypot(m.at[0] - st.s.x, m.at[1] - st.s.z); m.t += dt; m.d = d;
    if (d > LOST && m.mode !== 'come' || d > LOST * 1.6) { this.drop(); return false; }
    const held = st.talking && (this.talk || this.parts.some(p => p.key === st.talking.folk?.key));
    if (this.ride) this.rides_(dt, m);
    if (m.mode === 'come') this.come(dt, m); else if (m.mode === 'on') { if (!held) this.go(dt, m, d); } else if (m.mode === 'fight') this.bout(dt, m); else if (m.mode === 'dance') this.party(dt, m, d); else if (m.mode === 'wait') this.await_(m); else if (m.mode === 'leave') this.leave(dt, m);
    this.look(dt, m, held);
    return true;
  }

  /// One step along their way, round whoever is in it; true when they are there.
  walk(p, dt, speed) {
    const to = p.way?.[p.leg]; if (!to) { p.v = 0; return !!p.way; }
    const dx = to[0] - p.at.x, dz = to[1] - p.at.z, d = Math.hypot(dx, dz), last = p.leg === p.way.length - 1; if (d < (last ? 0.12 : 0.3)) { p.leg++; return p.leg >= p.way.length; }
    const course = Math.atan2(dx, -dz), v = Math.min(speed, last ? 0.35 + d * 1.6 : speed), step = Math.min(d, v * dt);
    for (const a of p.stuck > 4 ? [0] : [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
      const x = p.at.x + Math.sin(course + a) * step, z = p.at.z - Math.cos(course + a) * step; if (!this.clear(p, x, z)) continue;
      p.at.x = x; p.at.z = z; p.v = step / dt; p.stuck = Math.max(0, p.stuck - dt); p.at.heading += clamp(wrap(course + a - p.at.heading), -5 * dt, 5 * dt);
      const runs = p.v > 2.2, pace = p.v / (runs ? 4.6 : 1.1); p.phase += step * gait(runs ? 'run' : 'walk', p.who.tone, pace).rate; p.pace = Math.max(0.1, pace); p.state = runs ? 'run' : 'walk'; return false;
    }
    p.v = 0; p.stuck += dt; if (p.stuck > 1.2 && !p.asked) { p.asked = true; if (Math.hypot(p.at.x - this.story.s.x, p.at.z - this.story.s.z) < 1.4) this.say(p, this.pick(['Sorry…', 'Permisi!', 'Excuse me, coming through.'])); }
    return p.stuck > 9;
  }
  clear(p, x, z) {
    const st = this.story, closer = (o, r) => { const now = Math.hypot(o.x - x, o.z - z); return now < r && now < Math.hypot(o.x - p.at.x, o.z - p.at.z); };
    if (closer(st.s, p.stuck > 2.5 ? 0.45 : 0.75) || this.parts.some(q => q !== p && closer(q.at, 0.45)) || (st.crowd || []).some(o => closer(o, 0.5)) || (st.lives?.regulars || []).some(o => closer(o, 0.45))) return false;
    return st.open(x, z) || !st.open(p.at.x, p.at.z);
  }

  come(dt, m) {
    let there = 0;
    for (const [i, p] of this.parts.entries()) {
      if (p.flies || p.done) { there++; continue; }
      if (!p.way) continue;
      if ((p.late -= dt) > 0) continue;
      p.done = this.walk(p, dt, p.drunk ? 0.85 : p.brisk * (m.heat ? 1.15 : 1)); if (p.done) there++; else if (p.drunk) this.shout(p, dt);
      if (p.done && m.marks[i]) p.face = m.marks[i][2];
    }
    if (there === this.parts.length && !this.ride) { m.mode = 'on'; m.t = 0; m.next = 0.6; }
    else if (m.t > 45) { if (there > 1) { m.mode = 'on'; m.t = 0; } else this.disperse(); }
  }

  say(p, text, ms = 0) { p.line = { text: p.drunk ? drawl(text) : text, until: this.story.now + (ms || lasts(text) * 1000) }; }

  /// The lines, one after the other, as long as one is near enough to hear them; otherwise they talk on, out of earshot.
  go(dt, m, d) {
    m.next -= dt; if (m.next > 0) return;
    if (d > NEAR && m.i === 0 && m.t < 40) { m.turn = Math.floor(m.t / 3) % this.parts.length; m.pose = m.heat ? 'argue' : 'talk'; m.next = 1; return; }
    if (m.ails === 'soleil' && !m.out && this.parts[0].ails) this.parts[0].rests = true;                  // down on one's heels: the legs have had enough
    const line = m.lines[m.i++];
    if (!line) { this.after(m); return; }
    const [who, text, pose] = line; m.turn = who % this.parts.length; m.pose = pose || (m.heat ? 'argue' : 'talk'); m.since = this.story.now; this.say(this.parts[m.turn], text); m.next = lasts(text) + 0.25;
    if (pose === 'cheer') this.cheer(m); if (m.heat && m.i === 2) this.story.lives?.stir('row', ...m.at);
  }
  cheer(m) { const st = this.story; if (m.d < 24) st.sound?.play('applause', 0, clamp(1.1 - m.d / 26, 0.15, 1)); st.lives?.stir('cheer', ...m.at); }
  tell(m, lines) { m.lines = lines; m.i = 0; m.next = 0.3; m.mode = 'on'; m.t = 0; }

  /// The lines are over: what comes of it.
  after(m) {
    const { words } = m;
    if (m.kind === 'dispute' || m.kind === 'brawl') {
      if (m.over) { this.disperse(m.over === 'split'); return; }
      if (m.warm) { m.mode = 'fight'; m.t = 0; m.blow = null; m.next = 0.4; m.anger = 0; this.story.lives?.stir('fight', ...m.at); this.fetch(m); return; }
      if (m.hard && !m.out) { m.warm = true; this.tell(m, HARD.lines); return; }
      m.over = m.out || (this.dice() < 0.62 ? 'peace' : 'split'); this.tell(m, words[m.over]); return;
    }
    if (m.kind === 'reunion') { this.disperse(false, true); return; }
    if (m.kind === 'party' || m.kind === 'dancers') { if (m.danced) { this.disperse(); return; } m.danced = true; m.mode = 'dance'; m.t = 0; m.long = m.kind === 'dancers' ? 30 : 20; return; }
    if (m.kind === 'nomads') { if (!m.bye && this.dice() < 0.5) { m.bye = true; this.tell(m, NOMADS.lines.find(l => l !== m.lines) || m.lines); return; } if (!m.last) { m.last = true; this.tell(m, NOMADS.bye.map((t, i) => [i, t, 'hail'])); return; } this.disperse(true); return; }
    if (m.kind === 'creators') { if (!m.last) { m.last = true; this.tell(m, [[0, 'Wait, let me see… We’re keeping it!', 'phone'], [1, 'Hallelujah.', 'laugh']]); return; } this.disperse(false, true); return; }
    if (m.kind === 'gila') { this.told(m); return; }
    if (m.ails) { this.worse(m); return; }
    this.disperse(true);
  }

  /// Somebody is unwell and nobody has done anything about it yet: they talk on, it gets worse, and the friend calls for help.
  worse(m) {
    const { words } = m, p = this.parts[0], rescue = this.story.rescue;
    if (m.out) { p.rests = false; if (m.out !== 'left') { m.out = 'left'; this.tell(m, words.bye ? words.bye.map((t, i) => [1 - i, t]) : [[1, words.thanks, 'hail']]); return; } this.disperse(); return; }
    if (!m.last) { m.last = true; this.tell(m, words.more); return; }
    if (words.fall && !m.falls) { m.falls = true; p.rests = true; this.tell(m, words.fall); return; }
    if (rescue?.call?.({ key: p.key, at: p.at, why: m.ails, with: 1 })) { m.out = 'called'; m.mode = 'wait'; m.t = 0; this.say(this.parts[1], words.call); return; }
    this.say(this.parts[1] || p, words.alone || words.bye[0]); p.rests = false; this.disperse();
  }
  /// The ambulance is on its way, or there: it says when it has done with them.
  await_(m) { if (this.story.rescue?.minds?.(this.parts[0].key) && m.t < 420) return; const p = this.parts[0]; p.rests = false; if (p.taken) this.parts = this.parts.filter(q => q !== p); m.mode = 'on'; if (this.parts.length) this.disperse(true); else this.drop(); }
  /// The three things one can do for them, and the one question there is no answer to.
  tend(m) {
    const st = this.story, [p, q] = this.parts, { words } = m, eco = st.bazaar?.eco, id = p.key.replace(/[^a-z0-9.]/g, ''), done = (who, line, deed = 'aid') => { m.out = 'helped'; m.i = m.lines.length; this.say(who, line); m.next = lasts(line) + 0.6; if (deed) { st.bonds?.touch(id, deed, this.called(p)); st.gain?.({ pawongan: 2 }); st.save?.(); st.ui?.(); } };
    const list = []; if (eco?.hold('air')) list.push([m.ails === 'zat' ? 'Small sips. I’ll hold the bottle. (water)' : 'Here, drink, slowly. (water)', () => { eco.put('air', -1); st.bazaar.after?.(); p.more.hold = 'hold_bottle'; st.act?.('give', 'hold_bottle'); done(p, words.water); }]);
    if (m.ails === 'soleil') list.push(['Lean on me. Into the shade, now.', () => { st.act?.('hand'); done(p, words.shade); }]); else list.push(['Sit with them until it passes.', () => { p.rests = true; done(q || p, words.thanks); st.toast?.(words.stay, 5600); }]);
    if (st.rescue?.call) list.push(['I’m calling an ambulance.', () => { if (st.rescue.call({ key: p.key, at: p.at, why: m.ails, by: 'you' })) { m.out = 'called'; m.mode = 'wait'; m.t = 0; p.rests = true; this.say(q || p, words.call); st.bonds?.touch(id, 'aid', this.called(p)); } else done(q || p, words.thanks); }]);
    if (m.ails === 'zat') list.push(['What have they taken?', () => { this.say(q || p, words.what_); m.next = lasts(words.what_) + 0.4; if (!m.shown) { m.shown = true; st.render?.({ till: true, name: this.called(p), role: 'Holding out a closed hand' }, st.states.offered(p, how => { if (how === 'yes') this.say(q || p, 'Oh, brilliant. Now there are two of you.'); })); return true; } }]);
    list.push(['Leave them to it.', () => {}]);
    this.ask(m.ails === 'zat' ? 'Something is wrong' : 'Too much sun', `${this.called(p)} and ${q ? this.called(q) : 'nobody'}`, { text: words.ask, choices: list });
  }

  /// Everyone on their way: `apart`, each by theirs, or all by the same one; `side`: side by side.
  disperse(apart = false) {
    const m = this.now; m.mode = 'leave'; m.t = 0; m.turn = null; let to = null;
    for (const [i, p] of this.parts.entries()) { p.done = false; p.stuck = 0; p.asked = false; p.late = i * 0.5; p.act = null; if (apart || !to) to = this.hidden(p.at.x, p.at.z, 20, 46) || { x: p.at.x + 24 * Math.sin(i * 2.4), z: p.at.z + 24 * Math.cos(i * 2.4) }; this.send(p, [to.x, to.z]); }
  }
  leave(dt, m) {
    const st = this.story;
    for (const p of this.parts) {
      if ((p.late -= dt) > 0 || p.lies) continue;
      const end = this.walk(p, dt, p.drunk ? 0.8 : p.runs ? 3.6 : p.brisk), far = Math.hypot(p.at.x - st.s.x, p.at.z - st.s.z);
      if (far > 16 && !this.seen(p.at.x, p.at.z) || far > 48) p.gone = true; else if ((end || !p.way && m.t > 6) && !(p.again > m.t)) { p.again = m.t + 4; const to = this.hidden(p.at.x, p.at.z, 18, 50); if (to) this.send(p, [to.x, to.z]); }
    }
    if (this.parts.some(p => p.gone)) this.parts = this.parts.filter(p => !p.gone);
    if (!this.parts.length || m.t > 120) this.drop();
  }
  /// Somebody laid hands on one of them: the others want none of it.
  scatter(who) { const st = this.story; for (const p of this.parts) if (p !== who) { p.runs = true; this.say(p, this.pick(['Hey! What’s wrong with you?', 'Aduh! Let’s get out of here!', 'Stop it! Leave them alone!'])); } st.lives?.stir('fight', ...this.now.at); this.disperse(true); }

  // ------------------------------------------------------------------------------ dancing, and blows

  party(dt, m, d) {
    const st = this.story, id = (m.dance ||= this.pick(['groove', 'club', 'joged'])), n = Math.floor(beat(id, st.now / 1000) / Math.PI * 2);
    if (n !== m.beat && d < 22) { m.beat = n; st.sound?.play(n % 4 === 0 ? 'drum' : n % 4 === 2 ? 'clap' : 'shaker', 0, clamp(1 - d / 24, 0.1, 0.9)); }
    const along = st.together?.dancing && d < 5; if (along && !m.along) { m.along = true; m.long += 14; this.say(this.pick(this.parts), this.pick(['Yes! Come on!', 'Ayo, ayo!', 'That’s it! Just like that!'])); this.cheer(m); }
    if (m.t > m.long) { const bye = m.words.bye || ['Suksma, everyone!', 'Same again tomorrow!']; this.tell(m, bye.map((t, i) => [i, t, i ? 'hail' : 'laugh'])); }
  }

  /// Two of them at it, for a few seconds: one swings, the other takes it or guards. Nobody bleeds and nobody falls.
  bout(dt, m) {
    const [a, b, c] = this.parts, st = this.story, d = Math.hypot(a.at.x - b.at.x, a.at.z - b.at.z) || 1;
    for (const [p, q] of [[a, b], [b, a]]) {
      p.at.heading += clamp(wrap(Math.atan2(q.at.x - p.at.x, -(q.at.z - p.at.z)) - p.at.heading), -6 * dt, 6 * dt);
      const by = (d - 1.08) * Math.min(1, dt * 3) / 2 + (p.slid || 0) * Math.min(1, dt * 7); p.slid = (p.slid || 0) * (1 - Math.min(1, dt * 7));
      const x = p.at.x + (q.at.x - p.at.x) / d * by, z = p.at.z + (q.at.z - p.at.z) / d * by; if (st.open(x, z)) { p.at.x = x; p.at.z = z; }
      if (p.act && (p.act.t += dt) > p.act.long) p.act = null;
    }
    const w = m.blow;
    if (w) { w.t += dt; if (!w.done && w.t > w.hit) { w.done = true; const { on } = w; if (this.dice() < 0.42) on.act = { state: 'shield', t: 0, long: 0.4 }; else { on.act = { state: 'reel', t: 0, long: 0.55 }; on.slid = -(w.kind === 'shove' ? 0.55 : 0.16); } if (m.d < 24) st.sound?.play('thud', 0, clamp(1 - m.d / 26, 0.1, 0.9)); } if (w.t > w.long + 0.1) m.blow = null; }
    else if ((m.next -= dt) < 0) { const [p, q] = this.dice() < 0.5 ? [a, b] : [b, a]; if (p.act?.state !== 'reel') { const kind = m.anger++ ? this.pick(['jab', 'cross', 'jab', 'shove']) : 'shove', [long, hit] = BLOWS[kind]; p.act = { state: kind, t: 0, long }; m.blow = { kind, t: 0, long, hit: long * hit, on: q }; } m.next = 0.45 + this.dice() * 0.8; }
    if (c && !c.done && c.way) { c.done = this.walk(c, dt, 3.9); if (Math.hypot(c.at.x - m.at[0], c.at.z - m.at[1]) < 1.7) { c.done = true; this.halt(m); return; } }
    if (m.t > 13) this.halt(m);
  }
  /// Somebody has seen it, and comes running.
  fetch(m) { const from = this.hidden(...m.at, 14, 30); if (!from) return; const p = this.hire(['warga', 'supir', 'toko'], from); p.late = 0; this.parts = this.parts.concat(p); this.send(p, m.at); }
  /// It is over: hands open, a step back each, and a word for both.
  halt(m, by = null) {
    const [a, b, c] = this.parts, st = this.story, d = Math.hypot(a.at.x - b.at.x, a.at.z - b.at.z) || 1; m.blow = null; m.over = 'split'; a.act = b.act = null;
    for (const [p, q] of [[a, b], [b, a]]) { const x = p.at.x + (p.at.x - q.at.x) / d * 0.45, z = p.at.z + (p.at.z - q.at.z) / d * 0.45; if (st.open(x, z)) { p.at.x = x; p.at.z = z; } }
    if (!by && c) this.say(c, this.pick(HARD.stop));
    this.tell(m, HARD.after.filter(([who]) => who < this.parts.length)); m.next = by || !c ? 0.4 : 1.8; st.lives?.stir('row', ...m.at);
  }

  // ------------------------------------------------------------------------------ the one everybody has a story about

  /// Always the same person, whom the town remembers, and who remembers what one did for him.
  buzz(at) {
    const who = this.folk.once(`${this.folk.town}~gila`, id => ({ id, kin: 'plage', local: false, age: 33, what: GILA.what, does: null, outfit: 'gila', tone: { visitor: true, skin: 'light', skinHex: '#c98f72', hair: 'short', hairColor: '#8a6a45', topKind: 'singlet', top: '#e9e4d6', print: 'beer', bottomKind: 'shorts', bottom: '#2f6f86', accent: '#c7342f', beard: 'stubble', gear: null, tall: 1.03, slim: 1.0, shape: { muscle: 0.15, fat: 0.55 }, traits: { age: 0.22 }, eyes: '#5b7f8c' } }));
    const p = this.part('bulegila', 0, who, at, { name: GILA.name, what: GILA.what, job: GILA.job, does: GILA.told, likes: ['mer', 'soir'] }); p.drunk = true; p.more.hold = 'hold_bottle'; p.brisk = 0.85; return p;
  }
  shout(p, dt) { p.quiet = (p.quiet ?? 1.5) - dt; if (p.quiet < 0) { p.quiet = 4.5 + this.dice() * 4; if (!p.line || p.line.until < this.story.now) this.say(p, this.pick(GILA.shouts)); } }
  /// He has been told no: whoever he bothered walks off, somebody else has a word with him, and he sits down.
  told(m) {
    const [p, other] = this.parts;
    if (!m.told) { m.told = true; if (other) { other.late = 0; other.leaves = true; const to = this.hidden(other.at.x, other.at.z, 18, 40); if (to) this.send(other, [to.x, to.z]); } const by = (this.story.lives?.people || []).filter(q => Math.hypot(q.b.x - p.at.x, q.b.z - p.at.z) < 14 && !q.soul.real).sort(() => this.dice() - 0.5)[0]; by?.say(this.pick(GILA.scolds), this.story.now, 2600); m.lines = [[0, this.pick(GILA.sorry), 'sore']]; m.i = 0; m.next = by ? 2.2 : 0.4; return; }
    if (!m.down) { m.down = true; m.t = 0; p.rests = true; m.next = 1; return; }
    if (other?.leaves && other.way && !other.done) { m.next = 0.5; }
    if (m.t > 55 || m.out) { p.rests = false; this.disperse(true); return; }
    m.i = m.lines.length; m.next = 0.5;
  }

  /// He comes riding, all over the road, and does not get far. False when no street leads here.
  setOff(m) {
    const st = this.story, streets = this.city.streets, k = streets && this.city.hail.kerb(...m.at, 'moto'); if (!k || Math.hypot(k.x - m.at[0], k.z - m.at[1]) > 14 || this.city.hail.trip) return false;
    for (let i = 0; i < 8; i++) {
      const a = this.dice() * TAU, r = 60 + i * 9, way = streets.route({ x: m.at[0] + Math.sin(a) * r, z: m.at[1] - Math.cos(a) * r }, k, 'moto'), line = way && way.length > 45 && way.length < 220 && drivable(way, 'moto', { start: 3 }); if (!line || this.seen(line.p[0][0], line.p[0][1])) continue;
      const v = this.city.hail.vehicle('moto', line, 3); line.v = line.v.map(q => Math.min(q, 5.2));
      this.ride = { m: v, t: 0, state: 'rides', off: 0, h: v.h, x: v.x, z: v.z, roll: 0 }; const p = this.buzz(v); p.flies = true; p.more.hold = null; this.parts = [p]; m.n = 1; m.lines = []; m.fell = false; this.seat(p); return true;
    }
    return false;
  }
  seat(p) { const r = this.ride, [a, up] = SCOOTERS[r.m.look].seat, g = this.story.w.ground(r.x, r.z), out = Math.sin(r.roll) * up; Object.assign(p.at, { x: r.x + Math.sin(r.h) * a + Math.cos(r.h) * out, z: r.z - Math.cos(r.h) * a + Math.sin(r.h) * out, heading: r.h }); p.state = 'ride'; p.phase = 0; Object.assign(p.more, { on: { type: r.m.look, steer: r.steer || 0 }, seat: { y: g + Math.cos(r.roll) * up, roll: r.roll, pitch: 0 } }); }
  rides_(dt, m) {
    const r = this.ride, p = this.parts[0], st = this.story, v = r.m; r.t += dt; if (!p) return;
    if (r.state === 'rides') {
      const near = v.line.length - v.at < 7 || m.t > 60; v.v = Math.min(v.v, 5.2); const done = roll(v, dt, this.city.hail.ahead(v)), swing = Math.sin(r.t * 1.7) * 0.62 + Math.sin(r.t * 0.83 + 1) * 0.4, was = r.off; r.off += (clamp(swing, -0.95, 0.95) - r.off) * Math.min(1, dt * 2.5);
      const c = Math.cos(v.h), s = Math.sin(v.h), side = dt > 0 ? (r.off - was) / dt : 0; r.x = v.x + c * r.off; r.z = v.z + s * r.off; r.h = v.h + clamp(side / Math.max(2, v.v), -0.4, 0.4); r.roll = v.roll + clamp(side * 0.35, -0.4, 0.4); r.steer = clamp(side * 0.4, -0.5, 0.5);
      this.shout(p, dt); this.seat(p); if (near || done) { r.state = 'falls'; r.t = 0; r.side = r.off >= 0 ? 1 : -1; r.v = Math.max(1.5, v.v); r.from = r.roll; st.sound?.play('horn'); }
    } else if (r.state === 'falls') {
      const f = clamp(r.t / 0.55, 0, 1), k = f * f, go = r.v * (1 - soft(r.t / 0.9)) * dt; r.x += Math.sin(r.h) * go; r.z -= Math.cos(r.h) * go; r.roll = r.from + (r.side * 1.32 - r.from) * k;
      if (f < 0.45) this.seat(p); else { if (!p.lies) { p.lies = { t: 0 }; Object.assign(p.more, { on: null, seat: null }); const x = r.x + Math.cos(r.h) * r.side * 1.15, z = r.z + Math.sin(r.h) * r.side * 1.15; if (st.open(x, z)) Object.assign(p.at, { x, z }); m.at = [p.at.x, p.at.z]; st.sound?.play('thud', 0, 1); st.sound?.play('iron'); st.lives?.stir('crash', p.at.x, p.at.z, p.at); this.say(p, 'Oh oh oh…'); } }
      if (r.t > 1.1) { r.state = 'down'; r.t = 0; }
    } else if (r.state === 'down') {
      if (r.t > 3.2 || r.helped) { r.state = 'up'; r.t = 0; this.say(p, this.pick(GILA.fell)); }
    } else if (r.state === 'up') { if (r.t > 1.3) { p.lies = null; r.state = 'left'; r.t = 0; p.flies = false; p.done = true; p.face = Math.atan2(st.s.x - p.at.x, -(st.s.z - p.at.z)); m.told = true; m.fell = true; this.tell(m, [[0, GILA.after, 'sore']]); } }
    if (p.lies) p.lies.t += dt * (r.state === 'up' ? -2.4 : 2.4), p.lies.t = clamp(p.lies.t, 0, 1);
    if (r.state === 'left' && r.stood) r.roll += (-0.11 - r.roll) * Math.min(1, dt * 3);
    st.w.traffic?.yieldTo(r.state === 'left' ? null : { x: r.x, z: r.z, dx: Math.sin(r.h), dz: -Math.cos(r.h), speed: r.state === 'rides' ? v.v : 0, long: 1, wide: 0.6 }, dt);
  }
  /// His scooter, for whoever draws those that are ridden.
  vehicles() { const r = this.ride; return r ? [{ name: r.m.look, x: r.x, y: this.story.w.ground(r.x, r.z) + 0.1 * Math.abs(Math.sin(r.roll)), z: r.z, h: r.h, pitch: 0, roll: r.roll, steer: r.steer || 0, spin: r.m.spin, paint: [0.78, 0.2, 0.18], seed: 0.7, parked: false }] : NOBODY; }

  // ------------------------------------------------------------------------------ what is seen and heard of it

  /// How each of them is held at this moment.
  look(dt, m, held) {
    const st = this.story, t = st.now / 1000, spoken = st.kept, you = st.s, partner = st.together?.partner?.key;
    for (const [i, p] of this.parts.entries()) {
      const more = p.more; more.gaze = null; more.smile = m.glad ? 0.75 : m.heat && !m.over ? 0 : 0.35; more.tilt = null; more.dance = null; more.sits = null; if (!p.drunk) more.hold = null;
      if (p.line && p.line.until < st.now) p.line = null;
      if (partner === p.key || p.more.seat || p.aided) continue;                     // or in the hands of the ambulance's two (rescue.js)
      if (p.lies) { const k = soft(p.lies.t); p.state = 'reel'; p.phase = 0.3 + 0.7 * k; more.tilt = { pitch: -1.45 * k, roll: 0.12 * k, y: 0.12 * k }; more.hold = null; continue; }
      if (p.key === spoken && !(p.v > 0.1)) { p.state = st.now > st.speakUntil ? 'listen' : 'talk'; more.gaze = you; p.at.heading += clamp(wrap(Math.atan2(you.x - p.at.x, -(you.z - p.at.z)) - p.at.heading), -4 * dt, 4 * dt); continue; }
      if (m.mode === 'come' && !p.done || m.mode === 'leave' || p.leaves) {
        if (p.leaves && m.mode !== 'leave') p.done = this.walk(p, dt, 1.45);
        if (!(p.v > 0.05)) p.state = p.line ? 'hail' : 'idle';
        if (p.drunk) this.sway(p, t, dt); continue;
      }
      const q = this.parts[m.turn], on = i === m.turn, c = m.turn !== null && q && !on ? q.at : null, face = p.act || m.mode === 'fight' ? null : c ? Math.atan2(c.x - p.at.x, -(c.z - p.at.z)) : p.face ?? null;
      if (face !== null && i < 4) p.at.heading += clamp(wrap(face - p.at.heading), -3 * dt, 3 * dt);
      p.pace = 1;
      if (p.act) { p.state = p.act.state; p.phase = p.act.state === 'reel' ? p.act.t / p.act.long : BLOWS[p.act.state] ? Math.min(1, p.act.t / p.act.long) : p.act.t; more.smile = 0; continue; }
      if (m.mode === 'fight') { p.state = i < 2 ? 'guard' : p.v > 0.1 ? p.state : 'plead'; if (p.state === 'guard') p.phase = m.t; continue; }
      if (m.mode === 'dance') { p.state = 'dance'; p.phase = beat(m.dance || 'groove', t) + (i % 2) * Math.PI; more.dance = m.dance || 'groove'; continue; }
      if (p.ails) { more.feel = { [p.ails]: m.out && m.out !== 'called' ? 0.4 : 1 }; if (p.ails === 'high' && !p.rests && !p.line && m.mode === 'on' && !held) { p.state = 'dance'; p.phase = beat('groove', t * 1.25); more.dance = 'groove'; more.smile = 0.6; continue; } }
      if (p.rests) { p.state = 'squat'; p.phase = t; more.gaze = m.d < 5 ? you : null; more.hold = null; continue; }
      const talks = on && p.line; more.gaze = held ? you : c || (m.d < 4 ? you : null);
      p.state = held ? (m.heat ? 'listen' : 'idle') : talks || on && m.i === 0 ? m.pose || 'talk' : m.pose === 'cheer' && m.next > 0.4 ? 'clap' : m.pose === 'laugh' && own(p.key, 4) > 0.4 && m.next > 0.8 ? 'laugh' : 'listen';
      if (m.kind === 'creators' && i === 0) { p.state = 'photo'; more.hold = 'hold_phone'; }
      if (p.state === 'phone') more.hold = 'hold_phone';
      if (p.state !== p.was) { p.was = p.state; p.t0 = t; } p.phase = p.state === 'plead' || p.state === 'sore' ? t : t - p.t0;
      if (p.drunk) this.sway(p, t, 0);
    }
  }
  /// The way he stands and goes: never quite upright, never quite straight on.
  sway(p, t, dt) { const s = Math.sin(t * 1.3) + 0.6 * Math.sin(t * 2.17 + 1); p.more.tilt = { pitch: 0.07 * Math.sin(t * 0.9 + 2), roll: 0.09 * s, y: 0 }; if (dt && p.v > 0.1) p.at.heading += 0.5 * Math.cos(t * 1.3) * dt; }

  /// Those of the scene, for whoever draws the passers-by.
  people() { return this.parts; }
  voices() { return this.parts.filter(p => p.line && p.line.until > this.story.now).map(p => ({ text: p.line.text, x: p.at.x, z: p.at.z })); }
  /// A scooter on its side stops one, like any other.
  bump(x, z, room, fromX, fromZ) { const r = this.ride; if (!r || r.state === 'rides') return false; const d = Math.hypot(r.x - x, r.z - z); return d < room + 0.45 && d < Math.hypot(r.x - fromX, r.z - fromZ); }

  // ------------------------------------------------------------------------------ having a hand in it

  /// What one may do about it from here, for the main button.
  offer() {
    const m = this.now, st = this.story; if (!m || m.broken || m.mode === 'come' && !this.ride || m.mode === 'leave' || st.together?.busy) return null;
    const d = Math.min(...this.parts.map(p => Math.hypot(p.at.x - st.s.x, p.at.z - st.s.z))); if (d > REACH - 0.6) return null;
    const what = this.does(m); return what ? { id: 'moment', d: 0.25, label: what[0] } : null;
  }
  does(m) {
    if (m.kind === 'dispute' || m.kind === 'brawl') return m.mode === 'fight' ? ['Pull them apart', () => this.partThem(m)] : !m.over && !m.warm ? ['Calm things down', () => this.mediate(m)] : null;
    if (m.kind === 'party' && !m.praised && m.mode !== 'dance') return ['Congratulate them', () => { m.praised = true; this.say(this.parts[0], m.words.thanks); m.next = Math.max(m.next, lasts(m.words.thanks)); this.near('cheer'); }];
    if ((m.kind === 'party' || m.kind === 'dancers') && m.mode === 'dance' && !this.story.together?.dancing) return ['Dance with them', () => { const i = DANCES.findIndex(d => d.id === (m.dance || 'groove')); this.near('cheer'); this.story.together.dance(Math.max(0, i)); }];
    if (m.kind === 'nomads' && !m.joined && m.mode === 'on') return ['Join them', () => { m.joined = true; this.say(this.parts[0], m.words.join); m.turn = 0; m.pose = 'talk'; m.next = lasts(m.words.join) + 0.3; this.near('chat'); }];
    if (m.kind === 'creators' && !m.held && !m.last) return ['Hold the phone', () => { m.held = true; this.story.act?.('photo', 'hold_phone'); m.last = true; this.tell(m, m.words.held.map((t, i) => [i, t, i ? 'laugh' : 'cheer'])); this.near('chat'); }];
    if (m.ails) return m.mode === 'on' && !m.out ? [m.ails === 'zat' ? 'Give them a hand' : 'Help them', () => this.tend(m)] : null;
    if (m.kind === 'gila') { const r = this.ride; if (r && r.state === 'down') return ['Help him up', () => { r.helped = true; this.story.act?.('hand'); this.story.bonds?.touch('bulegila', 'aid', GILA.name); }]; return !m.out && (m.told || m.fell) && !this.parts[0].lies && r?.state !== 'rides' ? ['Look after him', () => this.care(m)] : null; }
    return null;
  }
  begin() { const m = this.now, what = m && this.does(m); what?.[1](); }
  near(deed, id = null, who = '') { this.story.bonds?.touch(id, deed, who); }

  /// How each of the two is called: by a first name when it is known, else by what one sees of them.
  called(p) { const who = p.who; return who.what || 'someone'; }
  ask(title, role, d) { const st = this.story; this.talk = true; const done = go => () => { this.talk = false; if (!go()) st.close(); return KEEP; }; st.render({ till: true, name: title, role }, { text: d.text, clear: true, choices: d.choices.map(([label, go]) => ({ label, go: done(go) })) }); }

  mediate(m) {
    const [a, b] = this.parts, st = this.story, A = this.called(a), B = this.called(b), peace = deed => { m.out = 'peace'; m.i = m.lines.length; m.next = 0.6; m.hard = false; if (deed) this.near('mediate'); }, side = (p, q) => { m.out = 'split'; m.hard = false; m.i = m.lines.length; m.next = 1.6; this.say(p, 'Ah! Thank you. You see?'); this.say(q, 'Of course…'); st.bonds?.touch(p.key.replace(/[^a-z0-9.]/g, ''), 'compliment'); };
    this.ask('A quarrel', `${A} and ${B}`, { text: 'They fall silent and look at you, both of them. It’s your turn to speak.', choices: [['Breathe. We can talk about this without shouting.', () => peace(true)], [`I think ${A} is right.`, () => side(a, b)], [`I think ${B} is right.`, () => side(b, a)], ['Don’t stop on my account.', () => { this.say(a, '…We’re being silly, aren’t we?'); peace(false); m.next = 1.8; }]] });
  }
  partThem(m) { const st = this.story; st.sound?.play('clap', 0, 1); this.near('mediate'); st.act?.('hand'); this.halt(m, st); st.toast?.('You stepped in between them. It ends there.', 2800); }

  care(m) {
    const st = this.story, p = this.parts[0], eco = st.bazaar?.eco, b = st.bonds, known = b?.known('bulegila') && b.of('bulegila').n > 0, regard = b?.regard('bulegila') ?? 0; b?.meet('bulegila');
    const off = (words, deed) => { m.out = deed; this.say(p, words); m.next = lasts(words); if (deed === 'calm') this.near('mediate'); else if (deed) b?.touch('bulegila', deed, GILA.name); };
    const list = [[m.fell ? 'Give me the keys. You’re walking home.' : 'Come on, I’ll show you the way to your hotel.', () => { if (this.ride) this.ride.stood = true; off(m.fell ? GILA.keys : this.pick(GILA.home), 'aid'); }]];
    if (eco?.hold('air')) list.push(['Drink this first. (water)', () => { eco.put('air', -1); st.bazaar.after?.(); p.more.hold = 'hold_bottle'; off(GILA.water, 'gift'); }]);
    list.push(['That’s enough. Leave people alone.', () => off('Yes, boss. Sorry, boss.', 'calm')], ['I’ll leave you to it.', () => {}]);
    this.ask(GILA.name, GILA.what[0].toUpperCase() + GILA.what.slice(1), { text: drawl(known ? (regard > 5 ? GILA.met.good : regard < -10 ? GILA.met.bad : GILA.met.first) : GILA.met.first), choices: list });
  }
}
