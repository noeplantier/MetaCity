// Island Story: people do not take everything. Hit somebody with a scooter, push them about, tear past their children, and
// the street answers: whoever it was done to comes up to one and says what they think, a finger in the air, for as long as it
// deserves; those who saw it stop, shake their heads, side with them, or film it from a distance. How bad it was decides how
// many come, how near, how far they follow, and how long it takes them to cool down. Words of regret count, and so does help.
// Here people stay polite much longer than elsewhere, and are all the firmer for it: nobody insults, nobody raises a hand,
// and nobody calls the guards for it. That is for fights, and for the kulkul (kulkul.js).

import { own } from './counterpart.js';
import { gait } from './characters.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (list, dice) => list[Math.floor(dice() * list.length) % list.length], bend = a => Math.atan2(Math.sin(a), Math.cos(a));
/// By how bad it was, 1 to 4: how far it is noticed, how many join in, how long the one it was done to is beside themself
/// (seconds), how far they follow (metres), how near they come.
export const LEVELS = [null, { r: 6, most: 1, long: 14, after: 3, near: 1.5 }, { r: 10, most: 3, long: 34, after: 8, near: 1.35 }, { r: 15, most: 5, long: 75, after: 16, near: 1.25 }, { r: 20, most: 7, long: 140, after: 28, near: 1.2 }];

const SAYS = {
  bump: { first: ['Hey! Do you even look where you’re walking?', 'Aduh! That’s the third time. What is wrong with you?', 'Excuse me? A sorry would be nice!'], more: ['You can’t just walk through people!', 'I’m talking to you. Look at me when I’m talking to you.', 'Is that how people walk where you come from?'] },
  shove: { first: ['Did you just push me? Did you really just push me?', 'Hands off! Who do you think you are?', 'Don’t you touch me! Don’t you ever touch me!'], more: ['What did I do to you? Go on, tell me!', 'You think you can push people around here?', 'Say you’re sorry. I’m not moving until you do.', 'My mother is seventy and she has better manners than you!'] },
  hit: { first: ['Astaga! You ran into me! With a scooter!', 'Aduh! My leg! Are you blind?', 'You hit me! You could have killed me!'], more: ['Get off that thing and look at what you did!', 'Do you even have a licence? Do you?', 'There are children on this street! Children!', 'Who is going to pay for the clinic? You?', 'You don’t get to just ride away from this!', 'Look at my knee. No, look at it!'] },
  fast: { first: ['Woi! Pelan-pelan! There are kids here!', 'Slow down! This is not a racetrack!', 'Hati-hati! Are you crazy?'], more: ['Every day it’s the same with these scooters!', 'One day you’ll kill somebody!'] },
  crash: { first: ['Astaga! Look what you did!', 'Hey! Somebody owns that, you know!', 'You’ve wrecked it! Completely wrecked it!'], more: ['You think that repairs itself?', 'Do you know how many months I worked for that?', 'You’re not going anywhere before we’ve talked.', 'At least say something!'] },
  strike: { first: ['You hit them! I saw you! Everybody saw you!', 'Stop! What is the matter with you?', 'Enough! Stop it, now!'], more: ['We don’t do that here. We don’t do that!', 'You should be ashamed of yourself.', 'Go home. Go home and think about what you did.', 'Shame on you! In the middle of the street!'] },
  pest: { first: ['There! This one! I have asked, and I have asked, and I have asked!', 'Four times I said no. Is there another word for it where you come from?', 'I only wanted to be left in peace. Is that so difficult?'], more: ['Go on, tell them why you wouldn’t stop!', 'A person’s time is not a public bench.', 'I’m not angry. I’m finished.'] },
  rude: { first: ['What did you just say to me?', 'Excuse me? Say that again!', 'I was being polite with you!'], more: ['Nobody talks to me like that. Nobody.', 'You owe me an apology.'] },
};
/// Those who only saw it.
const SIDES = ['I saw everything. That was no accident.', 'They’re right! You should be ashamed!', 'Say sorry, at least!', 'I’m filming this. I’m filming all of it.', 'Is anyone hurt? Somebody bring some water!', 'Unbelievable. Just unbelievable.', 'Leave them alone, you’ve done enough!', 'Every week it’s somebody like this.'];
const COOLS = ['…All right. All right. But watch yourself.', 'Fine. You said sorry. Now be careful.', 'Hm. Tidak apa-apa. But never again, yes?', 'All right… Thank you for saying it.'], LEAVES = ['Yes, run away! That’s all you’re good for!', 'We know your face now!', 'And don’t come back!', 'Coward! Come back here!'], ENDS = ['Unbelievable…', 'I’ve wasted enough time on you.', 'Next time, think!', 'Pfff. Some people.'];

/// What somebody in that state does with their hands from one moment to the next.
const LOUD = ['scold', 'argue', 'fist', 'argue', 'scold', 'hips'], FIRM = ['argue', 'hips', 'scold', 'crossed', 'argue'], LOOKS = ['crossed', 'hips', 'argue', 'crossed', 'photo', 'scold'], AFRAID = ['plead', 'photo', 'crossed'];

export class Uproar {
  constructor(story, dice = Math.random) { this.story = story; this.dice = dice; this.of = new Map(); this.quiet = 0; this.count = 0; this.actors = []; }
  reset() { this.of.clear(); this.quiet = 0; this.actors = []; }
  get now() { return this.story.now / 1000; }
  get loud() { let most = 0; for (const r of this.of.values()) if (!r.goes) most = Math.max(most, r.anger); return most; }

  /// It happened at (x, z): `level` 1 to 4, `why` as above, `who`: the actor's id it was done to, if anybody. Those already
  /// up in arms only get angrier.
  raise({ x, z, level = 1, why = 'bump', who = null, but = null }) {
    const L = LEVELS[level = clamp(Math.round(level), 1, 4)], st = this.story, t = this.now; let n = 0; this.count++;
    if (who) who = this.actors.find(a => a.npc && (a.npc.id === who || this.bond(a) === who))?.npc.id ?? who;
    const near = this.actors.filter(a => a.npc && a.npc.id !== but && this.may(a)).map(a => ({ a, d: Math.hypot(a.x - x, a.z - z) })).filter(o => o.d < L.r || o.a.npc.id === who).sort((p, q) => (q.a.npc.id === who) - (p.a.npc.id === who) || p.d - q.d);
    for (const { a, d } of near) {
      const id = a.npc.id, victim = id === who, was = this.of.get(id); if (!victim && n > L.most) break;
      const hot = own(id, 21), shy = own(id, 22), fond = st.bonds?.regard(this.bond(a)) ?? 0;
      if (!victim && !was && (fond > 45 || this.dice() > (0.35 + 0.16 * level) * (0.55 + hot) * (1 - 0.4 * d / L.r))) continue;
      const long = L.long * (0.7 + 0.6 * hot) * (victim ? 1 : 0.62) * (fond > 30 ? 0.6 : 1), local = this.local(a);
      const r = was && !was.goes ? was : { x: a.x, z: a.z, heading: a.heading, phase: 0, says: null, next: t + (victim ? 0.35 : 1.2 + n * 1.3 + this.dice()), pace: 0, step: 0, since: t, told: 0, walked: 0 };
      Object.assign(r, { id, why, level: Math.max(level, was && !was.goes ? was.level : 0), victim: victim || r.victim, role: victim ? (shy > 0.86 && level < 3 ? 'afraid' : 'face') : shy > hot + 0.15 ? 'afraid' : n < 2 && hot > 0.45 ? 'face' : 'crowd', hot, local, anger: clamp((r.anger || 0) * 0.5 + 0.35 + 0.17 * level + 0.2 * hot, 0, 1), till: Math.max(r.till || 0, t + long), from: [x, z], place: r.place ?? own(id, 24), goes: false, sorry: false });
      this.of.set(id, r); n++; if (this.of.size > 12) break;
    }
    return n;
  }
  /// Somebody will not leave it at that, once one is done talking or fighting with them.
  grudge(id, why, level) { this.owed = (this.owed || []).filter(o => o.id !== id).concat([{ id, why, level, at: this.now }]).slice(-4); }
  /// Who may be drawn into it: those on their feet, or who can get up from where they are.
  may(a) { return !(a.seat || a.on || a.gear || a.tilt || a.load || a.y > 0.5 || a.dance || a.npc?.real && a.sits) && !['swim', 'ride', 'sail', 'paddle', 'pedal', 'drive', 'surf', 'pray', 'rest', 'climb', 'carry', 'shade', 'haul'].includes(a.state); }
  bond(a) { return a.npc.life?.id || String(a.npc.id).replace(/^extra/, 'e').replace(/[^a-z0-9.]/g, ''); }
  local(a) { const { tone } = a.npc; return a.npc.life ? true : !tone?.visitor; }

  /// Sorry, or a hand held out: it does count, though not all at once.
  soothe(id = null, by = 0.65) {
    let done = false;
    for (const r of this.of.values()) if (!r.goes && (!id || r.id === id || r.role !== 'face')) { r.till = this.now + (r.till - this.now) * (1 - by); r.anger *= 1 - 0.6 * by; if (r.role === 'face' && !r.sorry) { r.sorry = true; r.says = { text: pick(COOLS, this.dice), until: this.story.now + 3400 }; r.next = this.now + 5; r.till = Math.min(r.till, this.now + 7); done = true; } }
    return done;
  }

  /// Every frame, once everybody is where they were going to be: those who are up in arms are where that takes them instead.
  step(dt, actors) {
    this.actors = actors; this.watch(actors); if (!this.of.size) return; this.gather(actors, this.now);
    const st = this.story, you = st.s, t = this.now, ride = st.drive?.riding, v = ride ? Math.abs(ride.m.v) : st.speed || 0, seen = new Set(); let k = 0;
    for (const a of actors) {
      const r = a.npc && this.of.get(a.npc.id); if (!r) continue; seen.add(r.id);
      if (a.fall || a.tilt?.y || !this.may(a) && !r.moved) { r.x = a.x; r.z = a.z; r.heading = a.heading; if (a.fall) r.till = Math.max(r.till, t + 10 + 8 * r.level); r.next = Math.max(r.next, t + 0.6); continue; }        // down: it starts once they are up
      if (st.talking && st.kept === a.npc.id || st.together?.key === a.npc.id) { this.of.delete(r.id); continue; }        // they have it out with one: folk.js, scuffle.js
      this.keep(a, r);
      const dx = you.x - r.x, dz = you.z - r.z, d = Math.hypot(dx, dz) || 1, L = LEVELS[r.level], over = t > r.till, lost = d > L.r * 1.6 + 6;
      if (!r.goes && (over || lost || r.walked > L.after && d > 5)) { if (d < 24 && !r.sorry) r.says = { text: pick(d > 6 && v > 1 ? LEAVES : ENDS, this.dice), until: st.now + 2600 }; r.goes = true; r.left = t; }
      if (r.goes) { if (this.back(a, r, dt, d)) { this.of.delete(r.id); this.free(a); continue; } }
      else this.face(a, r, dt, { d, dx, dz, v, L, t, k: k++ });
      r.moved = true;
      Object.assign(a, { x: r.x, z: r.z, heading: r.heading, phase: r.phase, pace: r.pace, state: r.state, clip: r.state === 'walk' || r.state === 'run' ? r.state : 'idle', gaze: r.goes ? null : you, hold: r.state === 'photo' ? 'hold_phone' : null, sits: null, at: null, smile: 0, hail: 0, y: 0 });
      a.feel = r.role === 'afraid' ? { ...a.feel, fear: 0.6, doubt: 0.4 } : { ...a.feel, anger: Math.max(0.25, r.anger * clamp((r.till - t) / 8, 0.35, 1)), surprise: t - r.since < 2 ? 0.7 : 0 };
    }
    for (const [id, r] of this.of) if (!seen.has(id) && t - (r.since || 0) > 1) this.of.delete(id);
  }
  /// Whoever comes by in the meantime does not walk through it with a smile: they slow down, look, and some stay.
  gather(actors, t) {
    if (t < (this.sees || 0)) return; this.sees = t + 0.6; const main = [...this.of.values()].filter(r => !r.goes && !r.sorry && r.anger > 0.35 && r.till - t > 5).sort((a, b) => b.level - a.level)[0]; if (!main) return;
    const L = LEVELS[main.level]; let crowd = [...this.of.values()].filter(r => !r.goes).length;
    for (const a of actors) {
      if (!a.npc || this.of.has(a.npc.id) || this.seen?.has(a.npc.id) || !this.may(a) || a.npc.young) continue; const d = Math.hypot(a.x - main.x, a.z - main.z); if (d > 6.5) continue;
      (this.seen ||= new Set()).add(a.npc.id); if (this.seen.size > 80) this.seen.clear(); const hot = own(a.npc.id, 21), shy = own(a.npc.id, 22); if (crowd > L.most || hot < 0.25) continue; crowd++;
      this.of.set(a.npc.id, { x: a.x, z: a.z, heading: a.heading, phase: 0, says: null, next: t + 2.5 + 3 * this.dice(), pace: 0, step: 0, since: t, told: 0, walked: 0, id: a.npc.id, why: main.why, level: main.level, victim: false, role: shy > 0.7 ? 'afraid' : 'crowd', hot, local: this.local(a), anger: 0.3 + 0.3 * hot, till: Math.min(main.till, t + 9 + 16 * hot), from: main.from, place: own(a.npc.id, 24), goes: false, sorry: false, curious: hot < 0.6 });
    }
  }
  /// What was put off till now, and a scooter that tears past somebody's knees.
  watch(actors) {
    const st = this.story, t = this.now, ride = st.drive?.riding;
    if (this.owed?.length) this.owed = this.owed.filter(o => { if (st.kept === o.id || st.together?.scuffle.now || st.talking) return t - o.at < 120; const a = actors.find(q => q.npc && (q.npc.id === o.id || this.bond(q) === o.id)); if (a) this.raise({ x: a.x, z: a.z, level: o.level, why: o.why, who: a.npc.id }); return false; });
    if (!ride || Math.abs(ride.m.v) < 7.5 || t < (this.tore || 0)) return;
    for (const a of actors) { if (!a.npc || a.on || a.fall) continue; const d = Math.hypot(a.x - ride.m.x, a.z - ride.m.z); if (d < 1.9 && this.may(a)) { this.tore = t + 9; this.raise({ x: a.x, z: a.z, level: Math.abs(ride.m.v) > 12 ? 2 : 1, why: 'fast', who: a.npc.id }); return; } }
  }
  /// What they were about waits for them.
  keep(a, r) { const st = this.story, p = st.stage?.company?.met?.get(r.id); if (p) { p.stops = st.now + 400; st.stage.company.holds?.(p, 0.6); } const life = a.npc.life; if (life) life.hold = Math.max(life.hold || 0, 0.4); }
  free(a) { const p = this.story.stage?.company?.met?.get(a.npc.id); if (p?.at) p.at.heading = a.heading; }

  go(a, r, to, speed, dt) {
    const st = this.story, sx = Math.sin(to) * speed * dt, sz = -Math.cos(to) * speed * dt; let moved = 0;
    for (const [ox, oz] of [[sx, sz], [sx, 0], [0, sz]]) if ((ox || oz) && st.open(r.x + ox, r.z + oz)) { r.x += ox; r.z += oz; moved = Math.hypot(ox, oz); break; }
    r.pace += (Math.max(0.5, speed / 1.1) - r.pace) * Math.min(1, dt * 5); r.phase += moved * gait(speed > 2.3 ? 'run' : 'walk', a.npc.tone || {}, speed > 2.3 ? speed / 4.8 : r.pace).rate;
    if (speed > 2.3) r.pace = speed / 4.8; r.state = moved > dt * 0.1 ? (speed > 2.3 ? 'run' : 'walk') : 'hips'; r.walked += moved; return moved;
  }
  /// Up to one, or in a half circle round it: everybody has their place, so that nobody stands in anybody.
  face(a, r, dt, { d, dx, dz, v, L, t, k }) {
    const st = this.story, face = Math.atan2(dx, -dz), wants = r.role === 'face' ? L.near + k * 0.28 : r.role === 'afraid' ? 4.6 + r.place * 2 : 2.5 + r.place * 1.4; let to = face, gap = d - wants;
    if (r.role !== 'face' || k) { const q = (r.place - 0.5) * 2.4 + (k - 1) * 0.55, bx = Math.atan2(-dx, dz) + q * 0.35; const gx = st.s.x + Math.sin(bx) * wants - r.x, gz = st.s.z - Math.cos(bx) * wants - r.z; if (Math.hypot(gx, gz) > 0.4 && d < 12) { to = Math.atan2(gx, -gz); gap = Math.max(gap, 0); if (gap < 0.3) gap = Math.min(0.5, Math.hypot(gx, gz)); } }
    const goes = r.step ? gap > 0.15 : gap > 0.55, backs = gap < -0.55;
    if (goes && t - r.since > 0.5 && r.walked < L.after) { r.step = 1; r.heading += clamp(bend(to - r.heading), -6 * dt, 6 * dt); this.go(a, r, r.heading, clamp(0.9 + gap * 0.7, 0.9, r.role === 'face' && r.level > 2 ? 3.4 : r.role === 'face' ? 2.2 : 1.6), dt); }
    else if (backs && r.role !== 'face') { r.step = 0; r.heading += clamp(bend(face - r.heading), -6 * dt, 6 * dt); const w = r.walked; this.go(a, r, face + Math.PI, 0.8, dt); r.walked = w; }
    else {
      r.step = 0; r.heading += clamp(bend(face - r.heading), -5 * dt, 5 * dt);
      const list = r.role === 'afraid' ? AFRAID : r.role === 'crowd' ? LOOKS : r.local && r.hot < 0.7 ? FIRM : LOUD;
      if (!(r.turn > t)) { r.turn = t + 1.9 + 2.2 * this.dice(); r.does = t - r.since < 0.9 && r.victim ? 'startle' : pick(list, this.dice); r.did = t; }
      r.state = r.says && r.says.until > st.now && (r.does === 'crossed' || r.does === 'hips') ? 'argue' : r.does; r.phase = t - r.did;
    }
    if (t > r.next && t > this.quiet && d < 16) {
      const list = r.role === 'face' ? (r.told ? SAYS[r.why].more : SAYS[r.why].first) : SIDES; let text = pick(list, this.dice); if (text === r.last) text = list[(list.indexOf(text) + 1) % list.length];
      const long = 1500 + text.length * 48; r.last = text; r.says = { text, until: st.now + long }; r.told++; r.next = t + long / 1000 + (r.role === 'face' ? 0.9 + 1.8 * this.dice() + r.told * 0.35 : 6 + 7 * this.dice()); this.quiet = t + Math.min(1.6, long / 1000 * 0.6);
      if (d < 12) st.sound?.play?.('breath', 0.6 + r.anger, 1);
    }
  }
  /// Back to where they were going; true once they are there, or out of sight.
  back(a, r, dt, d) {
    const dx = a.x - r.x, dz = a.z - r.z, far = Math.hypot(dx, dz); if (far < 0.35 || d > 45 || this.now - r.left > 25) return true;
    const to = Math.atan2(dx, -dz); r.heading += clamp(bend(to - r.heading), -4 * dt, 4 * dt); if (!this.go(a, r, r.heading, Math.min(1.7, 0.7 + far), dt)) { r.stuck = (r.stuck || 0) + dt; if (r.stuck > 1.5) return true; } return false;
  }

  voices() { const { now } = this.story; return [...this.of.values()].filter(r => r.says && r.says.until > now).sort((a, b) => b.victim - a.victim).map(r => ({ text: r.says.text, x: r.x, z: r.z })); }
}
