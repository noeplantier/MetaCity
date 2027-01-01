// Island Story: the daring side of an errand. Four kinds of step that ask for legs, nerve or stealth instead of a walk and a word:
//   race    from flag to flag before somebody else gets there, on foot, on two wheels or in the water
//   chase   somebody's hen, loose in the lane: it is quick, it turns short, and it tires
//   leap    off the rock into the sea, from a place where the water is deep enough
//   sneak   past whoever keeps watch, out of their sight, without running
// Nobody fails an errand here. What goes wrong is told with a smile and begins again from where it begins, as often as one likes,
// and the third time the other one is a little tired too. The times are kept: an errand done can be run again to beat one's own.
// The rules are in daring.js.

import { EASY, RUN } from './gait.js';
import { gait } from './characters.js';
import { rp } from './economy.js';

import { Course, WAYS, WIDE, DARES, eased, flight, gaze, height, medal, purse, rival, seen } from './daring.js';
import { SCOOTERS } from './scooters.js';

const TAU = Math.PI * 2, wrap = v => Math.atan2(Math.sin(v), Math.cos(v)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), $ = id => document.getElementById(id);
const COUNT = 3, FALSE = 2.5, GRAB = 1.75, SURE = 1.05, HEN = 5.15, OFF = 12, FRESH = 4;      // seconds; metres; metres a second; seconds one may be off two wheels, and a hen is too quick for anybody

const SLIPS = ['It goes between your hands, with a few feathers.', 'Left! No, right!', 'So close. It looks back at you, offended.', 'A wing in the face.'];
const FALSES = ['Too soon! Back to the flag.', 'False start. Everybody saw it.'];
const time = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

// ------------------------------------------------------------------------------------------------ in the street

export class Dares {
  constructor(story, dice = Math.random) { Object.assign(this, { story, dice, run: null, hen: null, tries: 0, told: '' }); }
  reset() { this.free(); this.run = this.rerun = null; this.tries = 0; this.key = ''; this.show(); }

  /// The daring step one is at, or null. `rerun`: a race of an errand already done, run again for the sake of it.
  get step_() { if (this.rerun) return this.rerun.s; const st = this.story, q = st.quest?.(), s = q && q.steps[st.s.step]; return s && DARES.includes(s.type) ? s : null; }
  /// The races of this place that are behind one: [errand, its race].
  get races() { const st = this.story; return (st.quests || []).filter(q => st.s.done.includes(q.id)).map(q => [q, q.steps.find(s => s.type === 'race')]).filter(([, s]) => s); }
  /// Where one may jump again for the fun of it: [errand, its leap].
  get edges() { const st = this.story; return (st.quests || []).filter(q => st.s.done.includes(q.id)).map(q => [q, q.steps.find(s => s.type === 'leap')]).filter(([, s]) => s); }
  /// One's own times and tries, kept with the rest of this place.
  get kept() { return (this.story.s.dares ||= {}); }
  pick(list) { return list[Math.floor(this.dice() * list.length) % list.length]; }

  /// In the air: nobody walks there.
  get held() { return this.run?.phase === 'flies' || this.run?.phase === 'breathes'; }

  /// Where the step leads just now: the next flag, the hen, the edge.
  target(s) {
    const r = this.run;
    if (s.type === 'race') { const [x, z] = s.course[r?.phase === 'on' ? r.gate : 0]; return { x, z }; }
    if (s.type === 'chase') return this.hen ? { x: this.hen.x, z: this.hen.z } : { x: s.at.x, z: s.at.z };
    if (s.type === 'leap') return { x: s.from.x, z: s.from.z };
    return { x: s.target.x, z: s.target.z };
  }

  step(dt) {
    const st = this.story, s = this.step_, key = this.rerun ? 'again:' + this.rerun.q.id : s ? st.s.quest + ':' + st.s.step : '';
    if (this.rerun && (s.type === 'leap' ? !this.run : !['count', 'on'].includes(this.run?.phase) && Math.hypot(st.s.x - s.course[0][0], st.s.z - s.course[0][1]) > 45)) { this.rerun = null; return false; }      // walked away: it is over
    if (key !== this.key) { this.free(); this.run = null; this.tries = 0; this.key = key; this.show(); }
    if (!s || st.away) return false;
    this[s.type](s, dt); this.show(); return !!this.run;
  }

  // ------------------------------------------------------------------------------ a race

  race(s, dt) {
    const st = this.story, me = st.s, w = WAYS[s.by], r = this.run, ride = st.drive?.riding?.m, [x0, z0] = s.course[0], home = Math.hypot(me.x - x0, me.z - z0), v = ride ? Math.abs(ride.v) : st.speed;
    const able = s.by === 'ride' ? !!ride && ride.type !== 'car' : s.by === 'foot' ? !ride : !ride;
    if (!r || r.phase === 'lost') {
      if (home < w.r && !st.talking && !st.caught) {
        if (!able) { if (!this.asked || st.now - this.asked > 9000) { this.asked = st.now; st.toast?.(s.by === 'ride' ? 'This one is run on two wheels. Find a scooter and come back to the flag' : 'This one is run without an engine: get off first', 3600); } return; }
        if (v < w.calm) { this.run = { phase: 'count', t: 0, line: new Course(s.course), time: eased(s.time, ++this.tries), said: -1, rival: { phase: 0 } }; if (st.drunk?.s) st.drunk.s.hurt = 0; st.hand?.({ on: 'touch' }); }      // one shakes out one's legs: no limp from the last go
      }
      return;
    }
    r.t += dt;
    if (r.phase === 'count') {
      if (home > w.r + FALSE) { this.run = null; this.tries--; st.toast?.(this.pick(FALSES), 2200); st.sound?.play?.('clap', 0, 1); return; }
      const n = Math.ceil(COUNT - r.t); if (n !== r.said) { r.said = n; st.sound?.play?.('drum', 0, n ? 1 : 1.6); st.hand?.({ on: n ? 'touch' : 'knock' }); }
      if (r.t >= COUNT) Object.assign(r, { phase: 'on', t: 0, gate: 1 });
      return;
    }
    const [x, z] = s.course[r.gate];
    r.mine = r.line.done(r.gate, me.x, me.z); r.theirs = r.line.long * rival(r.t, r.time);
    if (able && Math.hypot(me.x - x, me.z - z) < w.r) {
      r.gate++; st.hand?.({ on: 'touch' }); st.sound?.play?.('gangsa', 277 * 1.06 ** r.gate);
      if (r.gate >= s.course.length) return this.won(s, r);
    }
    if (able) r.off = 0;
    else if (s.by !== 'ride') return this.lost(s, 'With an engine it does not count.');
    else { if (!r.off) st.toast?.('Get back on! The race goes on', 2600); r.off += dt; if (r.off > OFF) return this.lost(s, 'Too long off two wheels: the other one is there.'); }      // a fall is not the end of it
    if (r.t > r.time) return this.lost(s, s.lost);
    if (Math.hypot(me.x - x, me.z - z) > 190) return this.lost(s, 'You are far off the course.');
  }

  won(s, r) {
    const st = this.story, free = this.rerun, q = free ? free.q : st.quest(), id = q.id, was = this.kept[id], m = medal(r.t, s), extra = purse(q.pay, m), best = !was || r.t < was.best;
    this.kept[id] = { best: Math.round(Math.min(was?.best ?? 1e9, r.t) * 10) / 10, medal: m === 'gold' || was?.medal === 'gold' ? 'gold' : m, tries: (was?.tries || 0) + this.tries };
    if (extra && m !== was?.medal) st.bazaar?.wage?.(extra, s.rival);
    st.sound?.play?.('applause'); st.hand?.({ on: 'good' }); st.talents?.cheer?.(3200);
    this.run = null; st.toast?.(`${time(r.t)}, ${m}${extra ? ` · +${rp(extra)}` : ''}${was && best ? ' · your best' : ''} — ${s.rival}: “${s.won}”`, 6200);
    if (free) { this.rerun = null; st.save?.(); } else st.advance();
  }
  lost(s, why) { const st = this.story; this.run = { phase: 'lost', t: 0 }; st.sound?.play?.('clap', 0, 0.8); st.hand?.({ on: 'refuse' }); st.toast?.(`${why === s.lost ? `${s.rival}: “${why}”` : why} Back to the first flag when you like`, 5200); }

  /// Straight back to where it begins, for whoever would rather not walk.
  again() {
    const st = this.story, s = this.step_; if (!s) return; const at = s.type === 'race' ? { x: s.course[0][0], z: s.course[0][1], h: Math.atan2(s.course[1][0] - s.course[0][0], -(s.course[1][1] - s.course[0][1])) } : { ...s.from, h: Math.atan2(s.target.x - s.from.x, -(s.target.z - s.from.z)) };
    st.drunk?.faded?.(true);
    setTimeout(() => {
      const m = st.drive?.riding?.m; if (m) Object.assign(m, { x: at.x, z: at.z, h: at.h, v: 0 }); Object.assign(st.s, { x: at.x, z: at.z }); st.heading = st.cam.yaw = at.h; st.speed = 0; st.roam?.rest?.();
      if (this.run?.phase === 'lost') this.run = null; st.w.redraw(); st.drunk?.faded?.(false);
    }, 420);
  }

  // ------------------------------------------------------------------------------ a chase

  chase(s, dt) {
    const st = this.story, me = st.s, list = st.fauna?.list; if (!list) return;
    if (!this.hen) {
      if (Math.hypot(me.x - s.at.x, me.z - s.at.z) > 90) return;
      const from = st.fauna.spawn({ kind: 'chicken', at: [s.at.x, s.at.z], r: Math.min(5, s.at.r), coat: s.coat }); if (!from) return;
      this.hen = Object.assign(from, { led: true, breath: 1, tired: 0, slips: 0, quick: 0 }); list.push(this.hen); this.run = { phase: 'loose', t: 0 };
    }
    const a = this.hen, r = this.run, dx = a.x - me.x, dz = a.z - me.z, d = Math.hypot(dx, dz) || 1, out = Math.hypot(a.x - s.at.x, a.z - s.at.z); r.t += dt; r.d = d; if (d < 12) r.near = true;
    a.quick = Math.max(0, a.quick - dt); a.pecks = false;
    if (a.tired > 0) { a.tired -= dt; if (a.tired <= 0) a.breath = 0.55 + 0.1 * this.dice(); return; }                         // it stands there, beak open: now
    const scared = d < 7.5 || a.quick > 0; if (!scared) { a.breath = Math.min(1, a.breath + dt * 0.1); a.pecks = d > 9; return; }
    a.breath -= dt * (a.quick > 0 ? 0.10 : 0.15); if (a.breath <= 0) { a.tired = 1.5 + 0.35 * Math.min(5, a.slips); st.sound?.play?.('cluck'); return; }
    // away from whoever runs after it, not too far from home, and round whatever is in the way
    const flee = Math.atan2(dx / d + (s.at.x - a.x) / s.at.r * clamp(out / s.at.r - 0.45, 0, 1) * 1.7, -(dz / d + (s.at.z - a.z) / s.at.r * clamp(out / s.at.r - 0.45, 0, 1) * 1.7)), jink = 0.5 * Math.sin(r.t * 2.7) + 0.3 * Math.sin(r.t * 5.9 + 1), v = (HEN + (a.quick > 0 ? 1.4 : 0)) * (0.7 + 0.3 * a.breath) * (d > 5 ? 0.75 : 1);
    for (const q of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
      const h = flee + jink + q, far = 0.7; if (!st.fauna.can(a, a.x + Math.sin(h) * far, a.z - Math.cos(h) * far)) continue;
      a.heading += clamp(wrap(h - a.heading), -11 * dt, 11 * dt); const x = a.x + Math.sin(h) * v * dt, z = a.z - Math.cos(h) * v * dt; if (st.fauna.can(a, x, z)) { a.x = x; a.z = z; } break;
    }
    if ((r.cluck = (r.cluck || 0) - dt) < 0) { r.cluck = 1.6; st.sound?.play?.('cluck'); }
  }

  grab(s) {
    const st = this.story, a = this.hen; if (!a) return; const d = Math.hypot(a.x - st.s.x, a.z - st.s.z); st.heading = Math.atan2(a.x - st.s.x, -(a.z - st.s.z));
    if (d < SURE && (a.slips || this.run.t > FRESH) || a.tired > 0 || a.slips >= 4) {
      st.act?.('take', null, { low: 0.1 }); st.sound?.play?.('cluck'); st.hand?.({ on: 'good' }); this.free(); this.run = null; st.advance(); return;
    }
    a.slips++; a.quick = 1.1; a.breath = Math.max(a.breath, 0.3); st.act?.('take', null, { low: 0.1 }); st.hand?.({ on: 'bump' }); st.sound?.play?.('cloth'); st.toast?.(this.pick(SLIPS), 1900);
  }
  free() { const list = this.story.fauna?.list, i = this.hen && list ? list.indexOf(this.hen) : -1; if (i >= 0) list.splice(i, 1); this.hen = null; }

  // ------------------------------------------------------------------------------ a leap

  leap(s, dt) {
    const r = this.run, st = this.story; if (!r) return; r.t += dt;
    if (r.phase === 'breathes') { if (r.t > 1.25) { Object.assign(r, { phase: 'flies', t: 0 }); st.sound?.play?.('breath', 1); st.hand?.({ on: 'knock' }); } return; }
    const u = clamp(r.t / r.long, 0, 1), ground = x => st.w.ground(x[0], x[1]); st.s.x = s.from.x + (s.to.x - s.from.x) * u; st.s.z = s.from.z + (s.to.z - s.from.z) * u;
    r.y = r.sea + height(r.drop, r.t); st.roam.up = r.y - ground([st.s.x, st.s.z]); st.roam.fall = 0; st.roam.water = 0; st.heading = r.h; st.speed = 0;
    if (u < 1) return;
    st.roam.up = -1.3; st.roam.water = 2; st.roam.swims = true; st.sound?.play?.('plop'); st.sound?.rush?.(900, 0.9, 0.22, 0.5); st.hand?.({ on: 'fall' }); this.run = null; this.view = null; st.cam.yaw = r.h + 2.5; st.w.redraw(); if (this.rerun) { this.rerun = null; st.save?.(); } else st.advance();
  }
  jump(s) {
    const st = this.story, sea = st.w.ground(s.to.x, s.to.z), drop = st.w.ground(s.from.x, s.from.z) - sea; if (st.drive?.riding) return;
    const h = Math.atan2(s.to.x - s.from.x, -(s.to.z - s.from.z)); Object.assign(st.s, { x: s.from.x, z: s.from.z }); st.heading = st.cam.yaw = h; st.speed = 0;
    this.run = { phase: 'breathes', t: 0, h, sea, drop, y: sea + drop, long: flight(drop) }; st.toast?.('Breathe in…', 1200); st.hand?.({ on: 'touch' });
  }

  /// How one is held in the air: a breath with the arms up, then over, head first, and straight into the water.
  body() {
    const r = this.run; if (!this.held) return null; if (r.phase === 'breathes') return { state: 'wave', clip: 'idle', phase: 0.35 + 0.1 * Math.sin(r.t * 4), y: 0, gaze: null, hold: null };
    const u = clamp(r.t / r.long, 0, 1), e = u * u * (3 - 2 * u), pitch = 0.25 + 2.55 * e, back = 0.9 * Math.sin(pitch), st = this.story;
    return { state: 'swim', clip: 'idle', phase: 0.4, pace: 1, x: st.s.x - Math.sin(r.h) * back * 0.4, z: st.s.z + Math.cos(r.h) * back * 0.4, y: st.roam.up + 0.9 * (1 - Math.cos(pitch)) * 0.5, tilt: { pitch, roll: 0, y: 0 }, hold: null, gaze: null };
  }
  /// Seen from over the water, to one side, all the way down.
  camera() {
    const r = this.run, s = this.step_, st = this.story; if (!this.held || s?.type !== 'leap') return null;
    const c = Math.cos(r.h), n = Math.sin(r.h), far = 5.5 + r.drop * 0.42, out = Math.hypot(s.to.x - s.from.x, s.to.z - s.from.z) + 2.5, eye = [s.from.x + n * out + c * far, r.sea + 1.6 + r.drop * 0.34, s.from.z - c * out + n * far], y = r.phase === 'flies' ? r.y : r.sea + r.drop;
    const target = [st.s.x, y + 0.9, st.s.z], was = this.view || { eye, target }, k = 1 - Math.exp(-(st.dt || 1 / 60) * 7); return this.view = { eye, target: was.target.map((v, i) => v + (target[i] - v) * k), near: 0.2, seen: [st.s.x, y + 0.9, st.s.z, 2] };
  }

  // ------------------------------------------------------------------------------ past the watch

  sneak(s, dt) {
    const st = this.story, me = st.s, near = Math.hypot(me.x - s.target.x, me.z - s.target.z), t = st.now / 1000;
    if (!this.run) { if (Math.hypot(me.x - s.from.x, me.z - s.from.z) < 16 || s.watch.some(w => Math.hypot(me.x - w.x, me.z - w.z) < w.reach + 3)) this.run = { phase: 'hides', t: 0, seen: 0, by: null }; return; }
    const r = this.run; r.t += dt; if (r.phase === 'lost') return;
    let most = 0; for (const w of s.watch) { const how = this.sees(w, t, me.x, me.z, { running: st.running && st.speed > 2.4, still: st.speed < 0.2 }); if (how > most) { most = how; r.by = w; } }
    const was = r.seen; r.seen = clamp(r.seen + (most > 0 ? most * 1.5 : -0.35) * dt, 0, 1); if (was < 0.4 && r.seen >= 0.4) { st.sound?.play?.('whistle'); st.hand?.({ on: 'touch' }); }
    if (r.seen >= 1) { this.tries++; this.run = { phase: 'lost', t: 0, seen: 0, by: r.by }; st.toast?.(`“${s.caught}”`, 4200); st.sound?.play?.('clap', 0, 1); st.hand?.({ on: 'refuse' }); this.again(); return; }
    if (near < s.target.r) { this.run = null; st.hand?.({ on: 'good' }); st.advance(); }
  }
  /// How much `w` sees at (x, z), walls counted.
  sees(w, t, x, z, how) { const k = seen(w, t, x, z, how); return k > 0 && this.clear(w, { x, z }) ? k : 0; }
  /// Whether nothing stands between the eyes of `w` and one.
  clear(w, { x, z }) { const st = this.story, d = Math.hypot(x - w.x, z - w.z), n = Math.ceil(d / 0.5); for (let i = 1; i < n; i++) { const px = w.x + (x - w.x) * i / n, pz = w.z + (z - w.z) * i / n; if (st.w.solid(px, pz) || st.obstacles?.inside?.(px, st.w.ground(px, pz) + 1.3, pz, 0.05, false)) return false; } return true; }

  // ------------------------------------------------------------------------------ what the button does, and what is seen

  /// What the button offers here (city.js asks): { id, label, d }.
  offer() {
    const st = this.story, s = this.step_, me = st.s; if (this.held) return null;
    if (!this.run && !this.rerun && s?.type !== 'race') for (const [q, r] of this.races) { const [x, z] = r.course[0], d = Math.hypot(me.x - x, me.z - z); if (d < 2.6 && !st.drive?.riding) return { id: 'dare:rerun', label: `Race ${r.rival} again`, d: 1.2 + d / 4, q }; }
    if (!this.run && !this.rerun && s?.type !== 'leap' && !st.drive?.riding) for (const [q, l] of this.edges) if (Math.hypot(me.x - l.from.x, me.z - l.from.z) < 2.4) return { id: 'dare:leap', label: 'Jump again', d: 0.6, q, s: l };
    if (!s || st.drive?.riding) return null;
    if (s.type === 'leap' && !this.run && Math.hypot(me.x - s.from.x, me.z - s.from.z) < 2.4) return { id: 'dare:leap', label: 'Jump', d: 0.2 };
    if (s.type === 'chase' && this.hen && !(this.hen.quick > 0) && Math.hypot(this.hen.x - me.x, this.hen.z - me.z) < GRAB) return { id: 'dare:grab', label: 'Grab it!', d: 0.1 };
    if (s.type === 'race' && this.run?.phase === 'lost') return { id: 'dare:again', label: 'Back to the start', d: 1.6 };
    return null;
  }
  begin(o) { const s = this.step_, what = o.id.split(':').find(w => ['leap', 'grab', 'again', 'rerun'].includes(w)); if (what === 'rerun') { const s2 = o.q.steps.find(x => x.type === 'race'), was = this.kept[o.q.id]; this.rerun = { q: o.q, s: s2 }; this.story.toast?.(`${was ? `Your best: ${time(was.best)}, ${was.medal}. ` : ''}${s2.by === 'ride' ? 'Come back to the flag on two wheels' : 'Stand still at the flag'}`, 3600); return; } if (what === 'leap' && o.q) { this.rerun = { q: o.q, s: o.s }; this.key = 'again:' + o.q.id; return this.jump(o.s); } if (!s) return; if (what === 'leap') this.jump(s); else if (what === 'grab') this.grab(s); else this.again(); }
  /// The same, on a vehicle, where the button gets one off otherwise.
  verb() { return this.step_?.type === 'race' && this.run?.phase === 'lost' ? 'Back to the start' : null; }

  /// The other one, in the race with one; whoever keeps watch.
  actors() {
    const st = this.story, s = this.step_, r = this.run; if (!s) return []; const t = st.now / 1000;
    const who = (i, tone) => ((this.npcs ||= {})[this.key + i] ||= { id: 'dare' + i, tone: { ...tone, town: st.town.id, trade: '' } });
    if (s.type === 'sneak') return s.watch.filter(w => Math.hypot(w.x - st.s.x, w.z - st.s.z) < 70).map((w, i) => ({ npc: who(i, w.tone || TONES[i % TONES.length]), x: w.x, z: w.z, heading: gaze(w, t), state: r?.by === w && r.seen > 0.35 ? 'talk' : 'idle', clip: 'idle', phase: 0, t: t + i * 2, time: t + i, gaze: r?.by === w && r.seen > 0.35 ? st.s : null }));
    if (s.type !== 'race' || !['count', 'on'].includes(r?.phase)) return [];
    if (s.by === 'ride') { const m = this.machine(), [a, up] = SCOOTERS[m.name].seat; return [{ npc: who('r', s.tone || TONES[0]), x: m.x + Math.sin(m.h) * a, z: m.z - Math.cos(m.h) * a, heading: m.h, state: 'ride', phase: 0, t, on: { type: m.name, steer: m.steer }, seat: { y: m.y + up, roll: m.roll, pitch: 0 }, gaze: null, smile: 0.7 }]; }
    const at = r.line.spot(r.phase === 'on' ? r.theirs || 0 : 0), side = 1.1, x = at.x + Math.cos(at.h) * side, z = at.z + Math.sin(at.h) * side, v = r.phase === 'on' ? r.line.long / r.time : 0, o = r.rival, tone = s.tone || TONES[0], npc = who('r', tone);
    o.h = o.h === undefined ? at.h : o.h + clamp(wrap(at.h - o.h), -0.12, 0.12);
    if (s.by === 'swim' && st.roam.depth(x, z) > 1) { o.phase = (t * 5) % (TAU * 4); return [{ npc, x, z, heading: o.h, state: 'swim', clip: 'idle', phase: o.phase, pace: 2, y: -0.33, tilt: { pitch: 1.36, roll: 0.3 * Math.sin(o.phase), y: 0 }, t, time: t, gaze: null }]; }
    const state = v > 2.3 ? 'run' : v > 0 ? 'walk' : 'idle'; if (v) o.phase += v * (st.dt || 0) * gait('walk', tone, v / EASY).rate;
    return [{ npc, x, z, heading: o.h, state, clip: state, phase: o.phase, pace: v / (state === 'run' ? RUN : EASY), t, time: v ? o.phase / TAU * 1.15 : t, gaze: null }];
  }
  /// On two wheels, the other one's scooter, where it is in this picture.
  /// The way the other one rides from flag to flag: along the street, not across the gardens.
  road() {
    const net = this.story.city?.net, c = this.step_.course, all = [c[0]]; if (!net) return this.run.line;
    for (let i = 1; i < c.length; i++) { const way = net.route({ x: c[i - 1][0], z: c[i - 1][1] }, { x: c[i][0], z: c[i][1] }, 'moto'), far = Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]); if (way && way.length < far * 1.7 && way.from.d + way.to.d < 9) all.push(...way.points.map(p => [p[0], p[1]])); all.push(c[i]); }
    return new Course(all.filter((p, i) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 0.4));
  }
  machine() {
    const st = this.story, r = this.run, on = r.phase === 'on', o = r.rival; if (o.at === st.now && o.m) return o.m;
    const road = r.road ||= this.road(), at = road.spot(on ? (r.theirs || 0) / r.line.long * road.long : 0), v = on ? road.long / r.time : 0, x = at.x + Math.cos(at.h) * 1.5, z = at.z + Math.sin(at.h) * 1.5, turn = o.h === undefined ? 0 : wrap(at.h - o.h);
    o.h = o.h === undefined ? at.h : o.h + clamp(turn, -0.07, 0.07); o.spin = ((o.spin || 0) + v * (st.dt || 0) / 0.28) % TAU; o.at = st.now;
    return o.m = { name: 'sharp', x, y: st.w.ground(x, z), z, h: o.h, pitch: 0, roll: clamp(turn, -0.35, 0.35), steer: clamp(turn, -0.3, 0.3), spin: o.spin, paint: [0.80, 0.16, 0.12], seed: 0.3, parked: false };
  }
  rides() { const s = this.step_; return s?.type === 'race' && s.by === 'ride' && ['count', 'on'].includes(this.run?.phase) ? [this.machine()] : []; }
  /// The flags: a pair of tall cloths at the next one and the one after, the first when nobody runs yet.
  props(eye) {
    const s = this.step_, r = this.run; if (s?.type === 'sneak' && s.thing && Math.hypot(s.target.x - eye[0], s.target.z - eye[2]) < 90) return [{ name: s.thing, x: s.target.x, y: this.story.w.ground(s.target.x, s.target.z) + (s.thing === 'surfboard' ? 0.14 : 0), z: s.target.z, yaw: 0.6 }];
    if (s?.type !== 'race') return []; const c = s.course, from = r?.phase === 'on' ? r.gate : 0, out = [], st = this.story;
    for (let i = from; i < Math.min(c.length, from + (r?.phase === 'on' ? 3 : 2)); i++) {
      const [x, z] = c[i], a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], h = Math.atan2(b[0] - a[0], -(b[1] - a[1])), half = s.by === 'ride' ? 3.6 : s.by === 'swim' ? 3 : 1.9; if (Math.hypot(x - eye[0], z - eye[2]) > 150) continue;
      for (const k of [-1, 1]) { const px = x + Math.cos(h) * half * k, pz = z + Math.sin(h) * half * k; out.push({ name: 'umbul', x: px, y: st.w.ground(px, pz), z: pz, yaw: h + (k > 0 ? Math.PI : 0), accent: i === Math.max(1, from) || !from && !i ? '#d5432f' : '#f2b830' }); }
    }
    return out;
  }

  /// Somebody one has raced wants another go, by message: [whose errand it was, the words, where it begins, its name]. Null when there is nobody, or no number.
  rematch(dice = this.dice) {
    const st = this.story, all = this.races.filter(([q]) => st.bonds && st.city?.handset.contacts.has(st.bonds.key(q.giver))); if (!all.length) return null;
    const [q, s] = all[Math.floor(dice() * all.length) % all.length], was = this.kept[q.id], [x, z] = s.course[0];
    return [st.bonds.key(q.giver), was ? `${s.rival} says ${time(was.best)} was luck. Same flags, any time you like.` : `${s.rival} is at the flags again and asking for you.`, [x, z, q.title]];
  }

  /// Drawn over the ground: what each of those on watch can see.
  paint(ctx, view) {
    const s = this.step_, st = this.story, r = this.run; if (s?.type !== 'sneak') return; const t = st.now / 1000;
    for (const w of s.watch) {
      if (Math.hypot(w.x - st.s.x, w.z - st.s.z) > 45) continue; const h = gaze(w, t), pts = [[w.x, w.z]]; for (let i = 0; i <= 8; i++) { const a = h + WIDE * (i / 4 - 1); pts.push([w.x + Math.sin(a) * w.reach, w.z - Math.cos(a) * w.reach]); }
      const p = pts.map(([x, z]) => st.project(view, x, st.w.ground(x, z) + 0.05, z)); if (p.some(q => q.q < 0.5)) continue;
      const hot = r?.by === w ? r.seen : 0; ctx.fillStyle = hot > 0.35 ? 'rgba(244, 105, 74, 0.34)' : 'rgba(255, 205, 96, 0.22)'; ctx.strokeStyle = hot > 0.35 ? 'rgba(255, 150, 120, 0.8)' : 'rgba(255, 226, 150, 0.55)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); p.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](q.x, q.y)); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }

  /// The clock in the middle of the picture, and the words under it. Written when it changes.
  words() {
    const s = this.step_, r = this.run; if (!s || !r || r.phase === 'lost') return null;
    if (s.type === 'race') {
      if (r.phase === 'count') return { big: String(Math.max(1, Math.ceil(COUNT - r.t))), small: `${s.course.length - 1} flags before ${s.rival}`, how: 'count', full: 0 };
      const ahead = Math.round((r.mine || 0) - (r.theirs || 0)); return { big: time(r.t), small: `Flag ${r.gate} of ${s.course.length - 1} · ${ahead === 0 ? `level with ${s.rival}` : ahead > 0 ? `${ahead} m ahead of ${s.rival}` : `${s.rival} is ${-ahead} m ahead`}`, how: ahead < 0 ? 'late' : 'on', full: clamp(r.t / r.time, 0, 1) };
    }
    if (s.type === 'chase' && r.near) return { big: this.hen?.tired > 0 ? 'Now!' : `${Math.max(1, Math.round(r.d))} m`, small: this.hen?.tired > 0 ? 'It is out of breath' : 'Keep at it: it tires before you do', how: this.hen?.tired > 0 ? 'on' : 'late', full: clamp(1 - (this.hen?.breath ?? 1), 0, 1) };
    if (s.type === 'sneak') return { big: r.seen > 0.35 ? 'They see something' : 'Out of sight', small: 'Keep out of the light of their eyes, and do not run', how: r.seen > 0.35 ? 'late' : 'on', full: r.seen };
    return null;
  }
  show() {
    const el = typeof document !== 'undefined' && $('story-dare'); if (!el) return; const w = this.words(), key = w ? `${w.big}|${w.small}|${w.how}|${Math.round(w.full * 60)}` : ''; if (key === this.told) return; this.told = key; el.hidden = !w; $('story')?.classList.toggle('daring', !!w); if (!w) return;
    el.dataset.how = w.how; el.querySelector('b').textContent = w.big; el.querySelector('small').textContent = w.small; el.querySelector('i').style.width = Math.round(w.full * 100) + '%';
  }
}

/// How those look whom an errand brings along without saying.
const TONES = [
  { skin: 'medium', hair: 'short', hairColor: '#120d0a', topKind: 'shirt', top: '#2f6d8f', bottomKind: 'trousers', bottom: '#2b2f38', accent: '#e8a21f' },
  { body: 'woman', skin: 'deep', hair: 'low', hairColor: '#17100d', topKind: 'shirt', top: '#8a3f2c', bottomKind: 'trousers', bottom: '#33382f', accent: '#2f8f8a' },
];
