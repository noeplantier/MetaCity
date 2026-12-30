// Island Story: the street of the night. In the evening a woman minds the entrance of the lane; inside, somebody who has had one
// too many comes up to one with a song, a compliment, half a dance, and does not hear the first answer; or does the same to
// somebody else, who would rather be left alone. One may say no, kindly or clearly, walk on, find them water, dance if one
// feels like it, fetch whoever minds the door; one may step in for the other, laugh along, or look at one's shoes. A no costs
// nothing, ever. What one does for somebody, or lets happen, is remembered by them, by the door and by the town (bonds.js).
// Where: the great place whose plan has a `night` (data/clubs.json). How people come, stand, talk and go is that of the small
// scenes of the street (moments.js), which keep quiet meanwhile. The words are in night-words.js.

import { DANCES } from './moves.js';
import { plan } from './clubs.js';
import { Moments, lasts } from './moments.js';
import { BOTHERS, CLEAR, DANCED, FOLLOWS, FRIEND, GRUMBLE, LET_DOWN, LOST, MINDER, RELIEVED, SUITORS } from './night-words.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), NOBODY = [];
/// Seconds: before the first of an evening, between two, how long a silence is left for an answer. Metres: how near they come, from where they come after one, from where they give up.
export const NIGHT = { first: [12, 22], every: [48, 90], gap: 3.4, near: 1.45, after: 3.2, gone: 9 };
/// From which regard on the door treats one, and under which it keeps the games shut until one has said sorry.
export const REGARD = { treat: 14, shut: -12 };
const free = id => id.replace(/[^a-z0-9.]/g, '');

export class Nights extends Moments {
  moved() { super.moved(); this.guard = null; this.treat = false; this.spotAt = null; this.used = []; this.seenIn = false; this.kept_ = null; this.wait = this.between(NIGHT.first); }

  // ------------------------------------------------------------------------------ where, and when

  /// The lane, in the world: { at, heading, in(x, z), plan }; null where there is none.
  get lane() {
    const all = this.story.w.clubs; if (this.kept_?.all === all) return this.kept_.lane; const c = (all || []).find(q => q.night) || null; if (!c) return (this.kept_ = { all, lane: null }).lane;
    const { at, heading } = plan(c), a = c.turn * Math.PI / 180, ux = -Math.cos(a), uz = -Math.sin(a), [hu, hw] = c.half;
    return (this.kept_ = { all, lane: { c, at, heading, night: c.night, off: Math.hypot(hu, hw), in: (x, z, m = 0) => { const dx = x - c.x, dz = z - c.z; return Math.abs(dx * ux + dz * uz) < hu + m && Math.abs(dz * ux - dx * uz) < hw + m; } } }).lane;
  }
  /// Whether it is its hour, and one is close enough for it to matter.
  get open() { const l = this.lane, st = this.story; return !!l && st.sky === 'evening' && Math.hypot(st.s.x - l.c.x, st.s.z - l.c.z) < l.off + 34; }
  get inside() { const l = this.lane, { x, z } = this.story.s; return !!l && l.in(x, z, 0.4); }
  /// Rather in a room one does not see into than round a corner.
  hidden(x, z) {
    const l = this.lane, st = this.story; if (!l) return super.hidden(x, z);
    const list = l.night.doors.map(([u, w]) => l.at(u, w)).filter(([px, pz]) => st.open(px, pz) && Math.hypot(px - st.s.x, pz - st.s.z) > 5 && !this.seen(px, pz)).sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z)), at = list[Math.floor(this.dice() * Math.min(3, list.length))];
    return at ? { x: at[0], z: at[1] } : super.hidden(x, z, 12, 40);
  }
  /// The walls of the lane hide people too.
  seen(x, z, up = 1.4) {
    if (!super.seen(x, z, up)) return false; const st = this.story, eye = st.pose?.eye, solid = st.obstacles; if (!eye || !solid?.hit) return true;
    const dx = x - eye[0], dz = z - eye[2], d = Math.hypot(dx, dz), n = Math.min(120, Math.ceil(d / 0.09)); let walls = 0; for (let i = 1; i < n && !walls; i++) { const o = solid.hit(eye[0] + dx * i / n, eye[2] + dz * i / n, 0.03); if (o && o.top > 1.8 && !o.r) walls++; } return walls < 1;
  }

  // ------------------------------------------------------------------------------ whoever minds the door

  /// She is there from nightfall on.
  mind() {
    const l = this.lane, [u, w, deg] = l.night.minder, [x, z] = l.at(u, w), who = this.folk.once(`${this.folk.town}~minder`, id => ({ id, kin: 'warga', local: true, age: 52, what: MINDER.what, does: null, tone: { body: 'woman', visitor: false, skin: 'medium', skinHex: '#a06c48', eyes: '#2e1d14', hair: 'bun', hairColor: '#4a4442', topKind: 'shirt', top: '#22283a', bottomKind: 'sarong', bottom: '#5a2f55', pattern: 'batik', belt: true, accent: '#e8b23c', gear: null, sandals: '#4a3424', earrings: '#d9b45c', tall: 0.94, slim: 1.1, shape: { muscle: 0.4, fat: 0.5 }, traits: { age: 0.62 } } }));
    const g = this.guard = this.part(MINDER.id, 3, who, { x, z }, { name: MINDER.name, what: MINDER.what, job: MINDER.job, does: MINDER.does, likes: MINDER.likes }); g.post = [x, z, l.heading(deg)]; g.at.heading = g.post[2]; g.mode = 'post'; g.brisk = 1.7; g.greets = -1e9; this.list = null; return g;
  }
  /// She comes over to whoever stands at `to()`, then does `then`.
  fetchHer(to, then) { const g = this.guard; if (!g) { then?.(); return; } Object.assign(g, { mode: 'goes', to, then, asked: false, stuck: 0, for: 0, way: null, sent: null }); }
  regard() { return this.story.bonds?.regard(MINDER.id) ?? 0; }
  staff(deed) { this.story.bonds?.touch(MINDER.id, deed, MINDER.name); }
  /// What the door has to say about a game or a song in the lane: { no } it is not for one tonight, { free } it is paid for; null, nothing.
  door(room) {
    const l = this.lane; if (!l || room?.club !== l.c.id || !this.guard) return null;
    if (this.regard() <= REGARD.shut && this.story.bonds?.recent(MINDER.id) !== 'sorry') return { no: `${MINDER.name} shakes her head from the door. “Say sorry first. Then we’ll see.”` };
    if (this.treat) { this.treat = false; return { free: `${MINDER.name} waves from the door: this one’s on the house.` }; } return null;
  }
  /// Is the next game in that room on the house?
  gift(room) { return !!(this.treat && this.guard && this.lane && room?.club === this.lane.c.id); }
  /// Told of what one does to people, wherever it happens (story.js): in the lane, she sees it.
  heard(id, deed) {
    if (!this.guard || !this.inside || id === MINDER.id) return; const g = this.guard, st = this.story;
    if (deed === 'insist') { this.staff('frown'); if (g.mode === 'post') this.fetchHer(() => st.s, () => this.say(g, MINDER.insist)); }
    else if (deed === 'strike' || deed === 'shove') { if (!(g.cried > st.now)) { g.cried = st.now + 20000; this.say(g, MINDER.hands); this.staff('frown'); } }
  }
  guards(dt) {
    const g = this.guard, st = this.story, { x, z } = st.s, d = Math.hypot(g.at.x - x, g.at.z - z), t = st.now / 1000; g.more.gaze = null; g.more.smile = 0.45; if (g.line && g.line.until < st.now) g.line = null;
    if (g.key === st.kept && !(g.v > 0.1)) { g.state = st.now > st.speakUntil ? 'listen' : 'talk'; g.more.gaze = st.s; g.at.heading += clamp(wrap(Math.atan2(x - g.at.x, -(z - g.at.z)) - g.at.heading), -4 * dt, 4 * dt); return; }
    if (g.mode === 'goes') {
      const to = g.to(), off = Math.hypot(to.x - g.at.x, to.z - g.at.z); g.for += dt;
      if (off < 1.7 || g.for > 13) { g.mode = 'there'; g.for = 0; g.v = 0; g.way = null; const then = g.then; g.then = null; then?.(); }
      else { if (!g.sent || Math.hypot(to.x - g.sent[0], to.z - g.sent[1]) > 1.6) { g.sent = [to.x, to.z]; this.send(g, g.sent); } if (g.way) this.walk(g, dt, 1.75); if (!(g.v > 0.05)) g.state = 'idle'; }
      return;
    }
    if (g.mode === 'back') { if (g.way && this.walk(g, dt, 1.25)) { g.mode = 'post'; g.v = 0; } if ((g.for += dt) > 26 && !this.seen(...g.post)) { [g.at.x, g.at.z] = g.post; g.mode = 'post'; } if (!(g.v > 0.05) && g.mode === 'back') g.state = 'idle'; return; }
    g.v = 0; if (g.mode === 'there') { const to = g.to(); g.at.heading += clamp(wrap(Math.atan2(to.x - g.at.x, -(to.z - g.at.z)) - g.at.heading), -4 * dt, 4 * dt); g.more.gaze = to; if (!g.line && (g.for += dt) > 2.2 && !(this.now?.cues?.some(c => c[0] === 'g'))) { g.mode = 'back'; g.for = 0; this.send(g, g.post.slice(0, 2)); } }
    else {
      const met = d < 4.2 && !st.drive?.riding; g.at.heading += clamp(wrap((met ? Math.atan2(x - g.at.x, -(z - g.at.z)) : g.post[2]) - g.at.heading), -2.4 * dt, 2.4 * dt); if (met) g.more.gaze = st.s;
      if (met && d < 3.4 && t - g.greets > 260 && !st.talking && !this.now) { g.greets = t; const r = this.regard(); if (r >= REGARD.treat) this.treat = true; this.say(g, this.pick(r >= REGARD.treat ? MINDER.good : r <= REGARD.shut ? MINDER.bad : MINDER.hello)); }
      if (st.drive?.riding && this.inside && !(g.cried > st.now)) { g.cried = st.now + 30000; this.say(g, MINDER.engine); }
    }
    const was = g.state; g.state = g.line ? (g.mode === 'post' && met_(g, st) ? 'hail' : 'talk') : 'idle'; if (g.state !== was) g.t0 = t; g.phase = t - (g.t0 || 0); g.pace = 1;
  }

  // ------------------------------------------------------------------------------ each frame

  step(dt) {
    const st = this.story; if (!this.city.live || !this.folk) return false; this.own?.work();
    if (!this.open) { if (this.guard || this.now) { this.now = null; this.parts = NOBODY; this.guard = null; this.list = null; this.wait = this.between(NIGHT.first); } return false; }
    if (!this.guard) this.mind(); this.guards(dt); const m = this.now, inside = this.inside;
    if (inside) { const other = this.city.moments; if (!other.now) other.wait = Math.max(other.wait, 20); }                             // the lane has its own
    if (!m) { if (inside && this.free) this.wait -= dt; if (this.wait > 0) return true; this.wait = 5; this.start(); return true; }
    const taken = st.together?.partner, hers = taken && this.parts.find(p => p.key === taken.key || p.key === st.together.key); if (hers && !m.broken) { m.broken = hers; this.scatter(hers); }
    const p = this.parts[0]; if (!p) { this.drop(); return true; } const d = Math.hypot(p.at.x - st.s.x, p.at.z - st.s.z), held = st.talking && (this.talk || this.parts.some(q => q.key === st.talking.folk?.key)); m.t += dt; m.d = d;
    if (d > 60) { this.drop(); return true; }
    if (m.mode === 'come') { if (m.kind === 'suitor') this.nears(dt, m, p, d); else this.come(dt, m); } else if (m.mode === 'on') { if (!held) { if (m.kind === 'suitor') this.woos(dt, m, p, d); else this.go(dt, m, d); } }
    else if (m.mode === 'cue') { if (!held) this.says(dt, m); } else if (m.mode === 'dance') this.party(dt, m, d); else if (m.mode === 'leave') this.leave(dt, m);
    if (m.kind === 'suitor' && m.mode !== 'leave') p.face = Math.atan2(st.s.x - p.at.x, -(st.s.z - p.at.z)); this.look(dt, m, held); return true;
  }
  drop() { super.drop(); this.list = null; this.wait = this.between(NIGHT.every); }

  /// `kind`: 'suitor' or 'bother'; one after the other when nobody says. `at`: which of them, by its name.
  start(kind = null, id = null) {
    if (this.now || !this.folk || !this.lane) return false; kind ||= this.last ? (this.last === 'suitor' ? 'bother' : 'suitor') : this.dice() < 0.5 ? 'suitor' : 'bother';
    const all = kind === 'suitor' ? SUITORS : BOTHERS, fresh = all.filter(q => !this.used.includes(q.id)), words = all.find(q => q.id === id) || this.pick(fresh.length ? fresh : all), st = this.story; this.used = this.used.concat(words.id).slice(-6);
    const grown = who => who.age >= 24 && !who.does?.young, spot = kind === 'suitor' ? [st.s.x, st.s.z] : this.place(0.95); if (!spot) return false; const home = this.hidden(...spot); if (!home) return false;
    this.last = kind; this.parts = []; const m = this.now = { kind, words, at: spot, mode: 'come', t: 0, i: 0, next: 0, turn: null, pose: null, asked: 0, follows: 0, n: kind === 'suitor' ? 1 : 2, marks: [], lines: words.lines || [], glad: kind === 'suitor' };
    const p = this.hire(kind === 'suitor' ? words.cast : words.cast[0], home, grown); p.drunk = true; p.brisk = 1.05; p.late = 0; if (this.dice() < 0.7) p.more.hold = this.dice() < 0.5 ? 'hold_bottle' : 'hold_glass'; this.parts = [p];
    if (kind === 'bother') { const from = this.hidden(...spot) || home, q = this.hire(words.cast[1], from, grown); q.late = 0; this.parts = [p, q]; const a = this.dice() * Math.PI * 2; m.marks = [0, 1].map(i => { const b = a + i * Math.PI; return [spot[0] + Math.sin(b) * 0.56, spot[1] - Math.cos(b) * 0.56, wrap(b + Math.PI)]; }); p.late = 1.6; this.parts.forEach((o, i) => this.send(o, m.marks[i])); }
    this.list = null; return true;
  }
  /// In the lane, before one, not in anybody's way.
  place(wide) {
    const l = this.lane, st = this.story, { x, z } = st.s, yaw = st.cam?.yaw ?? st.heading, others = this.others(); let best = null;
    for (const [u, w] of l.night.spots) { const [px, pz] = l.at(u, w), d = Math.hypot(px - x, pz - z); if (d < 3 || d > 14 || !this.room(px, pz, wide, others)) continue; const cost = Math.abs(d - 6) * 0.2 + Math.abs(wrap(Math.atan2(px - x, -(pz - z)) - yaw)) * 0.5 + this.dice() * 0.4; if (!best || cost < best[2]) best = [px, pz, cost]; }
    return best && best.slice(0, 2);
  }

  // ------------------------------------------------------------------------------ somebody comes up to one

  /// Where they stop: before one and a little to the side, where one sees them.
  before(m) {
    const st = this.story, yaw = st.cam?.yaw ?? st.heading, { x, z } = st.s; m.side ||= this.dice() < 0.5 ? -1 : 1;
    for (const a of [0.62, 0.95, 0.3, -0.62, -0.95, 1.6, -1.6]) { const b = yaw + a * m.side, px = x + Math.sin(b) * NIGHT.near, pz = z - Math.cos(b) * NIGHT.near; if (st.open(px, pz)) return [px, pz]; } return [x, z];
  }
  nears(dt, m, p, d) {
    const st = this.story, [gx, gz] = this.before(m); if (Math.hypot(p.at.x - gx, p.at.z - gz) < 0.35 || d < NIGHT.near + 0.35 && (d > 1.05 || m.t > 21) && (m.t > 15 || p.stuck > 1.5 || m.follows && m.t > 2.5)) { m.mode = 'on'; m.t = 0; p.v = 0; p.way = null; if (!m.said) { m.said = true; this.tells(m, m.words.open); } return; }
    if (!m.sent || Math.hypot(gx - m.sent[0], gz - m.sent[1]) > 1 && m.t - m.sentAt > 0.7) { m.sent = [gx, gz]; m.sentAt = m.t; this.send(p, m.sent); }
    if (p.way) this.walk(p, dt, d > 6 ? 1.5 : 1.15); if (m.said && d > NIGHT.gone || m.t > (m.said ? 9 : 26)) this.loses(m);
  }
  tells(m, text, pose = 'talk') { m.turn = 0; m.pose = pose; this.say(this.parts[0], text); m.next = lasts(text) + NIGHT.gap; }
  /// They talk, leave one the time to answer, and go on when one does not.
  woos(dt, m, p, d) {
    m.at = [p.at.x, p.at.z]; if (d > NIGHT.after) { if (m.follows++ < 2 && d < NIGHT.gone) { m.mode = 'come'; m.t = 0; m.sent = null; this.say(p, this.pick(FOLLOWS)); } else this.loses(m); return; }
    if ((m.next -= dt) > 0) return; const line = m.words.push[m.i++]; if (line) { this.tells(m, line, m.i % 2 ? 'talk' : 'laugh'); return; }
    if (!m.called) this.calls(m, [['g', MINDER.asks], [0, this.pick(MINDER.going), 'sore']]);                                  // she has been watching
  }
  loses(m) { m.out = 'left'; if (!m.said) { this.home(m); return; } this.cue(m, [[0, this.pick(LOST), 'hail']], () => this.home(m)); }
  /// Lines said one after the other, by one of them or by her ('g'), then what follows.
  cue(m, list, then) { Object.assign(m, { mode: 'cue', cues: list.slice(), then, next: 0.25, t: 0 }); }
  says(dt, m) {
    if ((m.next -= dt) > 0) return; const c = m.cues.shift(); if (!c) { const then = m.then; m.then = null; m.turn = null; then?.(); return; }
    const [who, text, pose] = c, p = who === 'g' ? this.guard : this.parts[who]; if (!p) return; m.turn = who === 'g' ? null : who; m.pose = pose || 'talk'; this.say(p, text); m.next = lasts(text) + 0.35;
  }
  /// She comes over: the scene waits for her, she says her word, they go.
  calls(m, list, then) { m.called = true; Object.assign(m, { mode: 'held', turn: null }); this.fetchHer(() => (this.parts[0] || this.guard).at, () => { if (this.now === m) this.cue(m, list, then || (() => this.home(m))); }); }
  home(m) { this.disperse(true); for (const p of this.parts) p.late = Math.min(p.late, 0.3); }
  leave(dt, m) {
    super.leave(dt, m); if (this.now !== m) { this.list = null; return; }
    const left = this.parts.filter(p => !(p.goal && Math.hypot(p.goal[0] - p.at.x, p.goal[1] - p.at.z) < 0.7 && !this.seen(p.at.x, p.at.z))); if (left.length !== this.parts.length) { this.parts = left; this.list = null; if (!left.length) this.drop(); }
  }

  // ------------------------------------------------------------------------------ what one does about it

  offer() {
    const m = this.now, st = this.story; if (!m || m.broken || m.out || m.mode !== 'on' || st.together?.busy) return null; const d = Math.min(...this.parts.map(p => Math.hypot(p.at.x - st.s.x, p.at.z - st.s.z)));
    return d > 3 || m.kind === 'bother' && m.i < 2 ? null : { id: 'night', d: 0.2, label: m.kind === 'suitor' ? 'Answer them' : 'Step in' };
  }
  begin() { const m = this.now; if (!m) return; const p = this.parts[0], st = this.story; st.heading = Math.atan2(p.at.x - st.s.x, -(p.at.z - st.s.z)); if (m.kind === 'suitor') this.answers(m); else this.steps(m); }
  near_() { const g = this.guard, { x, z } = this.story.s; return !!g && Math.hypot(g.at.x - x, g.at.z - z) < 16; }
  /// A word from the door, when it is close enough to have seen.
  nods(list, text) { if (this.near_()) list.push(['g', text]); return list; }
  /// Something good was done here: she remembers, and the next game is hers.
  pleased(m, deed, p) { const st = this.story; st.bonds?.touch(free(p.key), deed, this.called(p)); this.staff('vouch'); this.treat = true; st.gain?.({ pawongan: 2 }); st.save?.(); st.ui?.(); }

  /// To somebody who has come up to one.
  reply(how) {
    const m = this.now, { words } = m, st = this.story, p = this.parts[0], go = () => this.home(m), end = (list, out) => { m.out = out; this.cue(m, list, go); };
    if (how === 'no') {
      const enough = words.temper === 'soft' || m.asked++ > 0; if (enough && words.temper !== 'stubborn') { end([[0, words.sure || words.no, 'hail']], 'no'); return; }
      if (!enough) { this.cue(m, [[0, words.no]], () => { m.mode = 'on'; m.next = NIGHT.gap; }); return; } m.out = 'no'; this.calls(m, [['g', this.pick(MINDER.parts)], [0, this.pick(MINDER.going), 'sore']]);
    } else if (how === 'firm') end([[0, words.firm || this.pick(CLEAR), 'plead']], 'no');
    else if (how === 'water') { p.more.hold = 'hold_bottle'; st.act?.('hand'); this.pleased(m, 'aid', p); end(this.nods([[0, words.water]], this.pick(MINDER.kind)), 'water'); }
    else if (how === 'dance') { m.out = 'dance'; m.mode = 'dance'; m.t = 0; m.long = 13; m.dance = 'groove'; m.lines = []; m.turn = null; st.bonds?.touch(free(p.key), 'dance', this.called(p)); st.together?.dance?.(Math.max(0, DANCES.findIndex(q => q.id === 'groove'))); }
    else if (how === 'door') { m.out = 'door'; this.calls(m, [['g', this.pick(MINDER.parts)], [0, this.pick(MINDER.going), 'sore']]); }
    else if (how === 'jeer') { st.bonds?.touch(free(p.key), 'jeer', this.called(p)); this.staff('frown'); this.treat = false; end(this.nods([[0, words.jeer, 'sore']], MINDER.cruel), 'jeer'); }
  }
  /// For somebody else.
  help(how) {
    const m = this.now, { words } = m, st = this.story, [p, q] = this.parts, go = () => this.home(m), end = (list, out) => { m.out = out; this.cue(m, list, go); }, thanks = [1, this.pick(RELIEVED), 'hail'];
    if (how === 'friend') { this.pleased(m, 'standup', q); end(this.nods([...FRIEND, thanks], this.pick(MINDER.saw)), 'standup'); }
    else if (how === 'no') { this.pleased(m, 'standup', q); if (words.temper === 'stubborn') { m.out = 'standup'; this.cue(m, [[0, this.pick(GRUMBLE), 'argue']], () => this.calls(m, [['g', this.pick(MINDER.parts)], [0, words.sorry, 'sore'], thanks, ['g', this.pick(MINDER.saw)]])); } else end(this.nods([[0, words.sorry, 'sore'], thanks], this.pick(MINDER.saw)), 'standup'); }
    else if (how === 'water') { st.act?.('hand'); p.more.hold = 'hold_bottle'; this.pleased(m, 'aid', p); st.bonds?.touch(free(q.key), 'standup', this.called(q)); end(this.nods([[0, 'Noodles? You’re inviting me? No. You’re moving me. All right. Move me.'], thanks], this.pick(MINDER.kind)), 'standup'); }
    else if (how === 'door') { this.pleased(m, 'standup', q); m.out = 'standup'; this.calls(m, [['g', this.pick(MINDER.parts)], [0, words.sorry, 'sore'], thanks]); }
    else if (how === 'laugh') { st.bonds?.touch(free(q.key), 'jeer', this.called(q)); this.staff('frown'); this.treat = false; m.out = 'laugh'; this.cue(m, [[1, LET_DOWN.laugh, 'argue']], () => this.calls(m, [['g', this.pick(MINDER.parts)], [0, words.sorry, 'sore'], ['g', MINDER.cruel]])); }
    else { st.bonds?.touch(free(q.key), 'lookaway', this.called(q)); this.staff('frown'); m.out = 'away'; this.cue(m, [[1, LET_DOWN.away, 'plead']], () => this.calls(m, [['g', this.pick(MINDER.parts)], [0, words.sorry, 'sore'], ['g', MINDER.shoes]])); }
  }
  answers(m) {
    const say = (label, how) => [label, () => this.reply(how)];
    this.ask('Somebody has had one too many', this.called(this.parts[0]), { text: m.asked ? 'They’re still there. A no is a no, however many times it takes.' : 'They sway, they smile, they’ve come rather close. What do you say?', choices: [say(m.asked ? 'It’s still no. Good night.' : 'That’s sweet, but no. Good night.', 'no'), say('No. That’s a clear one.', 'firm'), say('Let’s get you some water and find your friends.', 'water'), say('One dance, then we each go our way.', 'dance'), say(`${MINDER.name}? A hand, please.`, 'door'), say('Look at the state of you.', 'jeer'), ['(Say nothing.)', () => {}]] });
  }
  steps(m) {
    const say = (label, how) => [label, () => this.help(how)], [p, q] = this.parts;
    this.ask('They’ve said no already', `${this.called(p)} and ${this.called(q)}`, { text: 'One of them won’t stop. The other looks past them, straight at you.', choices: [say('“There you are! We’ve been looking for you.”', 'friend'), say('“You’ve been told no. That’s the end of it.”', 'no'), say('“Come on, noodles and water. My treat.”', 'water'), say(`Wave to ${MINDER.name}.`, 'door'), say('Laugh along.', 'laugh'), say('Look at your shoes.', 'away')] });
  }
  /// The lines are over: nobody did anything, so she does. The dance is over: they thank one, and go.
  after(m) {
    if (m.mode === 'dance' || m.out === 'dance') { this.cue(m, DANCED, () => this.home(m)); return; }
    if (m.kind === 'bother' && !m.out && !m.called) this.calls(m, [['g', this.pick(MINDER.parts)], [0, m.words.sorry, 'sore'], [1, this.pick(RELIEVED), 'hail']]);
  }
  tell(m, lines) { if (m.out === 'dance') { this.after(m); return; } super.tell(m, lines); }

  // ------------------------------------------------------------------------------ what is seen of it

  clear(p, x, z) { const g = this.guard; if (g && g !== p) { const now = Math.hypot(g.at.x - x, g.at.z - z); if (now < 0.45 && now < Math.hypot(g.at.x - p.at.x, g.at.z - p.at.z)) return false; } return super.clear(p, x, z); }
  /// Always the same list while nobody comes or goes (story.js looks at which list it is).
  people() { const g = this.guard; if (!g) return this.parts; if (!this.list || this.listOf !== this.parts) { this.listOf = this.parts; this.list = this.parts.concat(g); } return this.list; }
  voices() { const g = this.guard, out = super.voices(); if (g?.line && g.line.until > this.story.now) out.push({ text: g.line.text, x: g.at.x, z: g.at.z }); return out; }
  vehicles() { return NOBODY; }
  bump() { return false; }
}
const met_ = (g, st) => Math.hypot(g.at.x - st.s.x, g.at.z - st.s.z) < 4.2;
