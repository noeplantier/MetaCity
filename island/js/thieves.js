// Island Story: the macaques that steal. One of them wants what somebody has on them: a telephone, dark glasses, a snack out
// of the bag. It comes from behind and sits down, all innocence, whenever it is looked at; then it is on one's back and gone
// again, up the path with the thing in its teeth. It bites into it, turns it over, looks up now and then. It gives it back for
// something to eat, as they do at the real temples; it lets go of it when it has been chased far enough, or when it is
// bored. A hand that snatches at it is bitten: a scratch, and in the real world a doctor the same day.
//
// Nothing is ever lost for good, nobody is hurt but the visitor, a little, and nothing an errand needs is taken.

import { BONE } from './macaqueform.js';
import { PACE } from './macaques.js';
import { skin } from './petting.js';
import { aside } from './handover.js';
import { GOODS } from './economy.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (a, b, v) => { const x = clamp((v - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const FIRST = 14, REST = [110, 220];                             // seconds near them before one tries; between two of them
const SEEN = 1.15, SNATCH = 0.74, GIVES = 3.6;                    // radians: what one has before one's eyes; seconds in the air; seconds a bargain takes
/// What they are after. `up`: how high they have to jump for it, metres; `hold`: what it looks like in a small hand.
export const LOOT = {
  phone: { name: 'phone', hold: 'hold_phone', up: 0.5 },
  glasses: { name: 'glasses', hold: 'hold_glasses', up: 1.02 },
  snack: { name: 'snack', hold: 'hold_fruit', up: 0.42 },
};
/// What is worth a telephone to a monkey, the best first.
export const BAIT = ['pisang', 'manggis', 'rambutan', 'jagung', 'gorengan', 'keripik', 'roti', 'laklak'];
const WORDS = {
  took: { phone: 'A macaque has your phone!', glasses: 'A macaque has your sunglasses!', snack: 'A macaque has your ' },
  advice: ['Don’t run after it. Offer it something better, and don’t smile: teeth are a threat.', 'Pelan-pelan! Fruit first, then the hand. It knows the price better than you do.', 'It’s that one again. It takes glasses in the morning and phones after lunch.', 'Give it something sweet. It only steals to trade.'],
  robbed: ['My phone! It’s got my phone!', 'Hey! That was my lunch!', 'No, no, no, give that back!', 'Did you see that? It looked me in the eye!'],
  laughs: ['Every day the same one.', 'It went for the snack, not for you. Be proud.'],
};
const pick = (list, dice) => list[Math.floor(dice() * list.length)];

export class Thieves {
  constructor(story, dice = Math.random) { this.story = story; this.dice = dice; this.reset(); }
  reset() { const n = this.now; if (n?.a) this.free(n.a); this.now = null; this.other = null; this.gone = null; this.clock = 0; this.near = 0; this.next = FIRST; this.view = null; this.tried = 0; this.mark(); }
  /// The phone's own button says that there is none.
  mark() { if (typeof document !== 'undefined') document.getElementById('story-phone')?.classList.toggle('gone', this.gone === 'phone'); }

  get troop() { return this.story.fauna?.apes; }
  between(a, b) { return a + this.dice() * (b - a); }
  /// It is one of the troop again.
  free(a, act = 'sit', time = 5) { a.plan = null; a.loot = null; a.treat = false; a.up = 0; a.touch = null; a.averted = false; if (a.body) a.body.feet = null; this.troop?.rest(a, act, time); }

  // ------------------------------------------------------------------------------------------- whose, and what

  /// What the visitor has that they may take now: never what an errand is waiting for.
  wants() {
    const st = this.story, eco = st.bazaar?.eco, q = st.quest?.(), step = q?.steps?.[st.s.step], out = []; if (!eco) return out;
    if (step?.type !== 'photo' && !st.city?.jobs?.now) out.push('phone');
    if (st.wears?.('glasses')) out.push('glasses', 'glasses'); if (BAIT.some(id => eco.hold(id))) out.push('snack', 'snack');
    return out;
  }
  /// Whether the visitor is about on their own two feet, with nothing else going on.
  get about() { const st = this.story, c = st.city; return !st.talking && !st.drive?.riding && !st.drunk?.down && !st.body?.held && !st.play?.now && !st.handover?.on && !st.together?.busy && !st.accident?.now && !c?.held && !c?.drawer?.open && !st.caught && !st.engaged?.now; }
  /// Those that would: grown, nosy, with nothing better to do.
  bold(x, z, reach) { return this.troop.pack.filter(a => a.build !== 'anak' && a.nosy > 0.3 && !a.goal && !a.with && !a.plan && !(a.held > 0) && a.mood.fear < 0.3 && ['sit', 'eat', 'forage', 'itch', 'upright', 'yawn'].includes(a.act) && Math.hypot(a.x - x, a.z - z) < reach).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)); }

  /// True while it needs frames.
  step(dt) {
    const st = this.story, T = this.troop; if (!T?.pack.length || !st.stage?.ready) return false; this.clock += dt;
    if (this.tells && this.clock > this.tells.at) { this.tells.p.say?.(this.tells.text, st.now, 5200); this.tells = null; }
    if (this.other) this.elsewhere(dt); else if (this.clock > (this.soon ??= 25)) { this.soon = this.clock + this.between(45, 90); this.rob(); }
    if (this.now) { this.run(dt); return true; }
    const { x, z } = st.s, close = T.pack.some(a => Math.hypot(a.x - x, a.z - z) < 9); this.near = close && this.about ? this.near + dt : 0;
    if (this.near < 2 || this.clock < this.next || this.gone) return !!this.other;
    this.next = this.clock + 1.5; if (this.dice() > 0.3) return false; const what = this.wants(), a = what.length && this.bold(x, z, 9)[0];
    if (a) this.begin(a, pick(what, this.dice)); return !!a;
  }

  begin(a, what) {
    this.troop.part(a); a.plan = 'stalk'; a.used = 0; a.mood.feel('keen', 1); this.now = { a, what, phase: 'stalk', t: 0, all: 0, seen: 0, runs: 0, look: 0 }; this.tried++; this.troop.rest(a, 'stalk', 1e9);
  }
  /// They think better of it.
  drop() { const n = this.now; this.now = null; this.next = this.clock + this.between(30, 60); if (n?.a) { n.a.mood.feel('sad', 0.4); this.free(n.a, 'itch', 3); } }

  // ------------------------------------------------------------------------------------------- the deed

  run(dt) {
    const n = this.now, st = this.story, a = n.a, s = st.s; n.t += dt; n.all += dt;
    if (n.phase === 'lies') { if (Math.hypot(n.x - s.x, n.z - s.z) > 60) this.back(`Somebody runs up with your ${LOOT[n.what].name}: you had left it lying there.`); else if (n.until && n.t > n.until) this.back(); return; }
    const dx = s.x - a.x, dz = s.z - a.z, d = Math.hypot(dx, dz);
    if (n.phase === 'stalk') {
      if (!this.about || d > 13 || n.all > 40 || n.seen > 11) return this.drop();
      const seen = d < 7 && Math.abs(wrap(Math.atan2(-dx, dz) - st.heading)) < SEEN && st.speed < 3; a.averted = seen;
      if (seen) { n.seen += dt; if (a.goal || a.act !== 'stalk') { a.goal = null; a.then = null; } a.plan = 'stalk'; this.troop.rest(a, 'stalk', 1e9); if (n.seen > 3 && !n.itched) { n.itched = true; a.plan = 'itch'; a.act = 'itch'; } else if (n.itched && n.seen < 6) a.act = 'itch'; return; }      // who, me?
      if (d < 1.75) { n.from = [a.x, a.z]; n.phase = 'leap'; n.t = 0; a.goal = null; a.then = null; a.plan = a.act = 'snatch'; a.wait = 1e9; st.sound?.play?.('chatter', 1.2, 0.5); return; }
      if ((n.look -= dt) <= 0) { n.look = 0.4; const l = d || 1, to = this.troop.way(a, s.x - dx / l * 1.2, s.z - dz / l * 1.2); if (!to) { if (n.stuck = (n.stuck || 0) + 1, n.stuck > 5) return this.drop(); } else { n.stuck = 0; this.troop.go(a, to, d > 5 ? PACE.trot : PACE.walk * 1.15, 'stalk'); } }
    } else if (n.phase === 'leap') {
      const f = clamp(n.t / SNATCH, 0, 1), up = LOOT[n.what].up, l = d || 1, near = 0.3; a.up = up * Math.sin(Math.PI * Math.min(1, f * 1.04)) ** 0.8; a.act = 'snatch'; a.goal = null; if (a.body) a.body.feet = null;
      if (f < 0.5) { const k = ease(0, 0.5, f), to = [s.x - dx / l * near, s.z - dz / l * near]; a.x = n.from[0] + (to[0] - n.from[0]) * k; a.z = n.from[1] + (to[1] - n.from[1]) * k; a.heading = Math.atan2(dx, -dz); n.away = [-dx / l, -dz / l]; n.at = null; }
      else { if (!n.taken) { n.taken = true; this.take(); } n.at ||= [a.x, a.z]; const k = ease(0.5, 1, f), x = n.at[0] + n.away[0] * 0.75 * k, z = n.at[1] + n.away[1] * 0.75 * k; if (this.troop.free(a, x, z)) { a.x = x; a.z = z; } a.heading += clamp(wrap(Math.atan2(n.away[0], -n.away[1]) - a.heading), -9 * dt, 9 * dt); }
      a.touch = [0, 0.33, 0.24]; if (f >= 1) { a.up = 0; a.touch = null; if (a.body) a.body.feet = null; this.flee(9); }
    } else if (n.phase === 'flee') {
      if (!a.goal) { n.phase = 'keep'; n.t = 0; a.plan = a.act = 'keep'; a.wait = 1e9; a.turnTo = Math.atan2(dx, -dz); if (n.drops) this.fall(a); }
      else if (n.t > 9) { a.goal = null; }
    } else if (n.phase === 'keep') {
      a.wait = 1e9; a.act = 'keep'; if (Math.abs(wrap(Math.atan2(dx, -dz) - a.heading)) > 0.9 && a.turnTo === undefined) a.turnTo = Math.atan2(dx, -dz);
      if (n.what === 'snack') { if (n.t > 11 || n.t > 5 && d < 1.2) { a.mood.feel('joy', 0.8); this.now = null; this.next = this.clock + this.between(...REST); this.free(a, 'yawn', 2.2); } return; }
      const rush = !st.drive?.riding && st.speed > 2.6 && st.moving;
      if (d < (rush ? 3.4 : 0.8)) { n.runs++; a.mood.feel('fear', rush ? 0.7 : 0.35); if (rush && (n.runs > 3 || n.runs > 1 && this.dice() < 0.35)) n.drops = true; this.flee(rush ? 9 : 5); return; }
      if (n.t > (d > 8 ? 50 : 95)) return this.fall(a);                     // it is not to eat, and nobody plays any more
      if (d > 70) this.back('One of the temple’s keepers comes after you: it let go of your ' + LOOT[n.what].name + ' for a banana.');
    } else if (n.phase === 'trade') this.bargain(n, dt);
  }

  /// It has it.
  take() {
    const n = this.now, st = this.story, a = n.a, eco = st.bazaar.eco; a.loot = n.what; a.mood.feel('joy', 0.7);
    if (n.what === 'snack') { n.id = BAIT.find(id => eco.hold(id)); if (n.id) { eco.put(n.id, -1); st.bazaar.after?.(); } } else { this.gone = n.what; this.mark(); st.redress?.(); }
    st.acting = { state: 'startle', since: st.now, until: st.now + 950 }; st.hand?.({ on: 'knock' }); this.troop.cry(a, a.x, a.z); st.sound?.play?.('screech', 1.1, 1);
    st.toast?.(n.what === 'snack' ? WORDS.took.snack + (GOODS[n.id]?.name.toLowerCase() || 'snack') + '!' : WORDS.took[n.what] + ' It will trade it for something to eat', 4600);
    const near = (st.lives?.people || []).filter(p => p.soul?.local && Math.hypot(p.b.x - st.s.x, p.b.z - st.s.z) < 16 && p.mode === 'do').sort((p, q) => Math.hypot(p.b.x - st.s.x, p.b.z - st.s.z) - Math.hypot(q.b.x - st.s.x, q.b.z - st.s.z))[0];
    if (near) { near.look = { until: st.lives.now + 6, live: true, x: st.s.x, z: st.s.z }; this.tells = { p: near, at: this.clock + 1.6, text: pick(n.what === 'snack' ? WORDS.laughs : WORDS.advice, this.dice) }; }
  }

  /// Off it bounds, the furthest it can get, and not past the visitor.
  flee(far) {
    const n = this.now, a = n.a, s = this.story.s, T = this.troop, l = Math.hypot(a.x - s.x, a.z - s.z) || 1, out = Math.atan2((a.x - s.x) / l, -(a.z - s.z) / l); let best = null;
    for (const q of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9]) { const h = out + q, to = T.way(a, a.x + Math.sin(h) * far, a.z - Math.cos(h) * far); if (!to) continue; const got = Math.hypot(to[0] - s.x, to[1] - s.z) - Math.hypot(to[0] - a.home[0], to[1] - a.home[1]) * 0.25 - Math.abs(q) * 0.6; if (!best || got > best.got) best = { to, got }; }
    n.phase = 'flee'; n.t = 0; a.plan = 'keep'; a.then = null; if (best) T.go(a, best.to, PACE.bound, 'flee'); else { a.goal = null; }
  }

  /// It lies there, where the monkey let go of it.
  fall(a) {
    const n = this.now, st = this.story; Object.assign(n, { phase: 'lies', t: 0, x: a.x + Math.sin(a.heading) * 0.24, z: a.z - Math.cos(a.heading) * 0.24, yaw: a.heading + 0.5, a: null, until: 0 }); this.free(a, 'stroll', 0.1); a.nerve = 6;
    if (Math.hypot(n.x - st.s.x, n.z - st.s.z) < 30) st.toast?.(`It lets go of your ${LOOT[n.what].name}`, 2600);
  }
  /// One has it again.
  back(words = null) { const n = this.now, st = this.story; if (n?.a) this.free(n.a); this.now = null; this.gone = null; this.mark(); this.view = null; this.next = this.clock + this.between(...REST); st.redress?.(); if (words) st.toast?.(words, 4200); }

  // ------------------------------------------------------------------------------------------- what one can do about it

  /// What the button offers: { id, label, d, at }.
  offer() {
    const n = this.now, st = this.story; if (!n || !['keep', 'lies'].includes(n.phase) || n.what === 'snack' || n.until || st.drive?.riding || !this.about) return null;
    const { x, z } = st.s, name = LOOT[n.what].name;
    if (n.phase === 'lies') { const d = Math.hypot(n.x - x, n.z - z); return d < 1.6 ? { id: 'thief', label: `Pick up your ${name}`, d: d * 0.5 } : null; }
    const d = Math.hypot(n.a.x - x, n.a.z - z), id = BAIT.find(q => st.bazaar.eco.hold(q));
    if (id && d < 4.2) return { id: 'thief', label: `Offer it: ${GOODS[id].name.toLowerCase()}`, d: Math.min(d, 0.9), what: id };
    return d < 1.7 ? { id: 'thief', label: `Snatch your ${name} back`, d: 0.9 } : null;
  }
  begins(o) {
    const n = this.now, st = this.story; if (!n) return; st.keys?.clear(); if (n.phase === 'lies') { this.stoop(); return; }
    const a = n.a, s = st.s, dx = a.x - s.x, dz = a.z - s.z, d = Math.hypot(dx, dz) || 1; st.heading = Math.atan2(dx, -dz);
    if (!o.what) { this.snatch(n); return; }
    const far = 0.55, y = st.w.ground(s.x, s.z) + 0.30, size = a.look?.size || 1, stand = far + 0.30 * size, to = d > stand + 0.08 ? this.troop.way(a, s.x + dx / d * stand, s.z + dz / d * stand) : [a.x, a.z];
    Object.assign(n, { phase: 'trade', t: 0, id: o.what, at: { x: s.x + dx / d * far, y, z: s.z + dz / d * far }, came: null, gave: false, side: 0, view: null }); a.plan = 'trade'; a.then = null; a.mood.feel('keen', 1);
    if (to && d > stand + 0.08) this.troop.go(a, to, PACE.walk, 'trade'); else this.troop.rest(a, 'trade', 1e9);
  }

  /// Fruit against telephone: it comes, looks at the one and at the other, and makes up its mind.
  bargain(n, dt) {
    const st = this.story, a = n.a, s = st.s, eco = st.bazaar.eco; if (st.speed > 1.2 || st.drive?.riding || n.t > 14) { a.plan = a.act = 'keep'; n.phase = 'keep'; n.t = 0; return; }
    if (a.goal) return; a.act = 'trade'; a.wait = 1e9; a.turnTo = Math.atan2(s.x - a.x, -(s.z - a.z)); n.came ??= n.t; const t = n.t - n.came;
    if (t > 0.9 && !n.gave) {
      if (Math.hypot(n.at.x - a.x, n.at.z - a.z) > 0.75) { st.toast?.('It won’t come that close. Go up to it slowly', 2800); a.plan = a.act = 'keep'; n.phase = 'keep'; n.t = 0; return; }
      n.gave = true; eco.put(n.id, -1); st.bazaar.after?.(); st.sound?.play?.('coo', 1.1, 1); st.hand?.({ on: 'pay' }); a.loot = null; a.treat = true; a.mood.ease('fear').feel('joy', 1);
      n.x = n.at.x - Math.cos(a.heading) * 0.16; n.z = n.at.z - Math.sin(a.heading) * 0.16; n.yaw = a.heading + 0.4; n.lies = true;                      // and lays the other thing down
    }
    if (n.gave && t > 2.1) { const name = LOOT[n.what].name; Object.assign(n, { phase: 'lies', a: null, t: 0 }); a.plan = null; a.treat = false; this.troop.rest(a, 'eat', 14); a.nerve = 14; a.used = 0; this.stoop(`A fair deal: one ${GOODS[n.id].name.toLowerCase().replace(/s$/, '')} for your ${name}`); }
  }
  /// One bends down for it.
  stoop(words = null) {
    const n = this.now, st = this.story, name = LOOT[n.what].name, at = { name: LOOT[n.what].hold, x: n.x, y: st.w.ground(n.x, n.z), z: n.z, yaw: n.yaw || 0 }; st.heading = Math.atan2(n.x - st.s.x, -(n.z - st.s.z));
    st.act?.('take', null, { at, low: 0.02 }); n.until = 1.3; n.t = 0; n.held = true; st.hand?.({ on: 'good' }); st.toast?.(words || `You have your ${name} back`, 3600);
  }
  /// With the bare hand.
  snatch(n) {
    const st = this.story, a = n.a, name = LOOT[n.what].name; st.acting = { state: 'startle', since: st.now, until: st.now + 800 }; st.sound?.play?.('screech', 0.9, 1);
    if (this.dice() < 0.38) { a.loot = null; a.mood.feel('anger', 1); this.now.a = null; this.free(a, 'threat', 2.4); a.nerve = 6; this.back(`You are quicker. It tells you what it thinks of you, and you have your ${name}`); return; }
    a.mood.feel('anger', 1).feel('fear', 0.4); st.body?.hurt(5); st.hand?.({ on: 'bump', hard: 1 }); st.toast?.('It bites your finger: a scratch. In real life, wash it with soap for fifteen minutes and see a doctor the same day', 6200);
    n.runs++; n.drops = this.dice() < 0.5; this.flee(6);
  }

  /// How one holds oneself while the bargain is struck: low, the fruit held out.
  body() {
    const n = this.now, st = this.story; if (n?.phase !== 'trade') return null; const last = GIVES + (n.came ?? 9);
    return { state: 'touch', clip: 'idle', how: 'pass', hold: n.gave ? null : BANANA, at: n.at, up: 0.30, phase: n.t, last: n.gave ? n.came + 2.2 : last + 9, gaze: { x: n.a.x, z: n.a.z, y: 0, eye: 0.35 } };
  }
  camera() { const n = this.now, s = this.story.s; return n?.phase === 'trade' && n.t > 0.3 ? aside(this.story, n, [s.x, s.z], [n.at.x, n.at.z], { away: 1.7, up: 0.86, on: 0.5, over: 0.3 }) : null; }

  // ------------------------------------------------------------------------------------------- the others have pockets too

  /// Now and then somebody else is robbed, where one can see it.
  rob() {
    const st = this.story, { x, z } = st.s, all = [...(st.stage?.company?.passers || []).filter(p => p.at && !p.more?.seat && p.state !== 'ride' && p.key !== st.kept && !p.local).map(p => ({ p, at: p.at })), ...(st.lives?.people || []).filter(p => !p.soul?.local && p.mode === 'do' && !st.lives.keeps(p)).map(p => ({ live: p, at: p.b }))].filter(o => Math.hypot(o.at.x - x, o.at.z - z) < 40);
    for (const o of all) { const a = this.bold(o.at.x, o.at.z, 8)[0]; if (!a || a === this.now?.a) continue; this.troop.part(a); a.plan = 'stalk'; this.other = { ...o, a, phase: 'goes', t: 0, what: this.dice() < 0.5 ? 'phone' : 'snack' }; return true; }
    return false;
  }
  elsewhere(dt) {
    const o = this.other, a = o.a, st = this.story, T = this.troop, d = Math.hypot(o.at.x - a.x, o.at.z - a.z); o.t += dt; const end = () => { this.other = null; this.free(a, 'eat', 6); };
    if (o.phase === 'goes') {
      if (d > 14 || o.t > 14) return end(); if (d > 1.1) { if ((o.look = (o.look || 0) - dt) <= 0) { o.look = 0.4; const to = T.way(a, o.at.x - (o.at.x - a.x) / d * 0.8, o.at.z - (o.at.z - a.z) / d * 0.8); if (!to) return end(); T.go(a, to, PACE.trot, 'stalk'); } return; }
      o.phase = 'runs'; o.t = 0; a.goal = null; a.loot = o.what; T.cry(a, a.x, a.z); const text = pick(WORDS.robbed, this.dice); if (o.live) o.live.say(text, st.now); else { const m = st.manners.mind(o.p.key); st.manners.react(o.p, m, { mood: 'upset', pose: 'startle', long: 1.1 }); m.says = { text, until: st.now + 3600 }; }
      const h = Math.atan2(a.x - o.at.x, -(a.z - o.at.z)), to = [0, 0.6, -0.6, 1.2, -1.2, 2].map(q => T.way(a, a.x + Math.sin(h + q) * 7, a.z - Math.cos(h + q) * 7)).find(Boolean); a.plan = 'keep'; if (to) T.go(a, to, PACE.bound, 'flee'); else T.rest(a, 'keep', 1e9);
    } else { if (!a.goal) { a.act = 'keep'; a.wait = 1e9; } if (o.t > 24) { a.mood.feel('joy', 0.6); end(); } }
  }

  // ------------------------------------------------------------------------------------------- what is seen of it

  /// The things themselves: in its teeth while it runs, in its hands while it sits, on the ground.
  props() {
    const out = [], n = this.now, st = this.story;
    for (const [a, what] of [[n?.a, n?.what], [this.other?.a, this.other?.what]]) if (a?.loot && a.body?.bones && what !== 'snack') {
      const runs = a.goal || a.up > 0.02, p = runs ? skin(a, BONE.jaw, [0, 0.434, 0.322]) : skin(a, BONE.limb[0] + 2, [0.066, -0.004, 0.166]);
      out.push({ name: LOOT[what].hold, x: p.x, y: p.y, z: p.z, yaw: a.heading + Math.PI, pitch: runs ? 0.2 : -0.5, roll: runs && what === 'phone' ? Math.PI / 2 : 0.2, scale: 0.92 });
    }
    if (n && (n.phase === 'lies' && !n.held || n.lies && n.phase === 'trade')) out.push({ name: LOOT[n.what].hold, x: n.x, y: st.w.ground(n.x, n.z) + 0.012, z: n.z, yaw: n.yaw || 0, pitch: n.what === 'phone' ? -Math.PI / 2 : 0, roll: 0 });
    return out;
  }
}
const BANANA = 'hold_fruit';
