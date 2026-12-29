// Island Story: the ambulance. Somebody run over, or unwell in the street, or the visitor after a bad fall: one calls, or a
// witness does, and it comes by the streets with its siren. The traffic pulls over for it (priority.js). Two people get out
// by its back doors, kneel beside whoever is hurt, look after them with their own hands, say what they find, and either
// leave them on their feet or take them along. What it was, whose fault, and who pays are said, and people remember it.
// Nobody dies, nothing is shown that would make one look away, and no guard has anything to do with it.

import { rp } from './economy.js';
import { drivable, indexAt, lasting, pointAt } from './streets.js';
import { roll } from './hail.js';
import { MODELS } from './rides.js';
import { KINDS } from './traffic.js';
import { REST } from './impact.js';
import { KEEP_OPEN as KEEP } from './activities.js';
import { gait } from './characters.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, soft = u => { const k = clamp(u, 0, 1); return k * k * (3 - 2 * k); };
/// What is paid: looked after where one is, taken to the clinic, or for somebody one has knocked down.
export const HERE = 75000, CLINIC = 180000, THEIRS = 90000;
/// Seconds: the longest it may take to come; how long a witness waits for somebody else to call; how long they tend.
export const LATEST = 60, WITNESS = 8, TENDS = 11;
const FAST = 1.32, HEARD = 190, NEAR = 7, GONE = 46, STAYS = 40;      // how much faster than the others; metres its siren carries, one helps from, one has left at; seconds it waits for the visitor
const PULSE = 1.5, NOTE = 0.68;                                       // seconds from one lamp to the same one again, and of each note

/// The two who come. Made up.
export const CREW = [
  { id: 'medis0', name: 'Wira', tone: { skin: 'medium', hair: 'short', hairColor: '#120d0a', topKind: 'shirt', top: '#eef2ee', bottomKind: 'trousers', bottom: '#1f4a3a', accent: '#1f8f5a', trade: '' } },
  { id: 'medis1', name: 'Sinta', tone: { body: 'woman', skin: 'deep', hair: 'low', hairColor: '#17100d', topKind: 'shirt', top: '#eef2ee', bottomKind: 'trousers', bottom: '#1f4a3a', accent: '#1f8f5a', trade: '' } },
];

/// What they say while they work: who speaks (0 and 1: the crew, 2: the patient), and what. By what happened.
export const CARE_WORDS = {
  choc: [
    [[0, 'Don’t get up. I’m Wira, this is Sinta. Can you tell me your name?'], [2, 'Yes… yes. Everything is ringing.'], [1, 'Breathe in. Does it hurt there? And here?'], [2, 'The knee. Only the knee, I think.'], [0, 'Good. Squeeze my hand. Harder. Very good.']],
    [[1, 'Selamat siang, we’re here now. Look at me, please. Follow my finger.'], [2, 'I didn’t even see it coming.'], [0, 'Nobody ever does. I’m going to clean this, it will sting.'], [2, 'Aduh! You might have counted to three.'], [1, 'He never does. The knee holds, nothing is broken.']],
    [[0, 'Give us some room, please. Can you move your toes for me?'], [2, 'All ten. I counted them.'], [1, 'Then we are off to a fine start. Pulse is quick, that’s the fright.'], [2, 'My mother is going to be furious.'], [0, 'We can tell her it was a very small one.']],
  ],
  soleil: [
    [[1, 'Into the shade of the van. A wet cloth on the neck, there.'], [0, 'Thirty-nine and a half. How long were you out in it?'], [2, 'Since this morning… I had a very good book.'], [1, 'Small sips. Small! Nobody is going to take it away from you.']],
    [[0, 'Skin dry and burning. That’s the sun, not the food.'], [2, 'I thought it was the prawns.'], [1, 'Everyone accuses the prawns. Drink this, it tastes awful, it works.'], [0, 'No sea and no scooter until tomorrow. Janji?']],
  ],
  zat: [
    [[0, 'Hello. We’re not the police, we’re not your parents. What did you take?'], [2, 'I don’t know. Somebody gave it to me.'], [1, 'Pulse a hundred and forty. Stay with me, look at the lamp.'], [0, 'Nobody knows what is in those things, not even the one who sells them. You’re coming with us.']],
    [[1, 'You’re safe. The lights are only lights. Breathe with me: in… and out.'], [2, 'The ground keeps moving.'], [0, 'It isn’t, I’m sitting on it. We’ll keep an eye on you tonight, all right?'], [1, 'Good that somebody called. Most people walk past.']],
  ],
};
/// How it ends for those who stay, for those who are taken along, and what is left to say when nobody is there any more.
const ENDS = {
  up: ['There. Slowly. Knee bandaged, nothing broken: you’re a lucky one.', 'Up you come. Ice tonight, no football this week.', 'That will do. If your head aches tonight, call us, whatever the time.'],
  thanks: ['Suksma. I owe you both a coffee.', 'Thank you. My legs are still shaking.', 'Terima kasih… I’ll walk home, slowly.'],
  along: ['Can you stand? Lean on us. There are three steps, then you can lie down.', 'We’ll take you along. Slowly, we have all the time in the world.'],
  nobody: ['Nobody here any more? So much the better.', 'They’ve walked off on their own two feet. That’s the best kind of call.'],
  you: ['There you are. That was a nasty one, people say. Will you let us have a look?', 'You’re on your feet, good. Two minutes, just to be sure?'],
  bye: ['Hati-hati. We’d rather meet you somewhere else.', 'Look after yourself. And look both ways.'],
};
const CALLS = ['Halo? Yes, somebody’s hurt! In the street, come quickly!', 'I’m calling an ambulance, don’t move them!', 'Ambulance, please! Yes, by the road. They’re breathing, yes.'];

/// How bright each of the two lamps is, `t` seconds on: one swells while the other fades, slowly, neither ever goes out.
/// `calm`: both are simply on.
export function lamps(t, calm = false) { if (calm) return [0.75, 0.75]; const u = 0.5 + 0.5 * Math.sin(t / PULSE * TAU); return [0.28 + 0.72 * soft(u), 0.28 + 0.72 * soft(1 - u)]; }

/// The way it takes: in the middle of the road as long as it drives, so that the others have room on both sides, and at the
/// edge where it stops.
export function wayOf(route) {
  const mid = drivable(route, 'car', { left: 0.15, start: 8 }), edge = drivable(route, 'car', { left: 1, start: 8 }); if (!mid || !edge || mid.p.length !== edge.p.length) return edge;
  mid.p = mid.p.map((q, i) => { const k = soft((mid.s[i] - (mid.length - 20)) / 15); return [q[0] + (edge.p[i][0] - q[0]) * k, q[1] + (edge.p[i][1] - q[1]) * k]; });
  return mid;
}

/// Where somebody on the ground has their chest and their knees, seen from their feet (falls.js): [x, z] both.
export function lain(at, h, way, side) {
  const f = way === 'back' ? [-Math.sin(h), Math.cos(h)] : way === 'front' ? [Math.sin(h), -Math.cos(h)] : [Math.cos(h) * (side < 0 ? -1 : 1), Math.sin(h) * (side < 0 ? -1 : 1)];
  return { chest: [at.x + f[0] * 1.18, at.z + f[1] * 1.18], knees: [at.x + f[0] * 0.48, at.z + f[1] * 0.48], f };
}

export class Rescue {
  constructor(story, dice = Math.random) { this.story = story; this.dice = dice; this.run = null; this.count = 0; this.heard = []; }

  /// `run`: { key, at, why, state, m, crew, … }. State by state: 'asks' (somebody is down, nobody has called yet), 'comes',
  /// 'goes' (the two on their way over), 'tends', 'waits' (for a word of the visitor), 'back' and then it is gone.
  reset() { if (this.run?.key === 'you') this.story.drunk.down = null; this.let(); this.run = null; }
  pick(list) { return list[Math.floor(this.dice() * list.length) % list.length]; }
  get hail() { return this.story.city.hail; }

  // ------------------------------------------------------------------------------ somebody needs it

  /// Asks for one. `at`: whoever is hurt, as they stand ({ x, z }, read again while it comes). `by`: 'you' when the visitor called.
  /// False when it has something else to do, or no street leads there.
  call({ key, at, why = 'choc', by = null }) {
    const st = this.story, was = this.run; if (was && !(was.state === 'asks' && was.key === key) || !st.city?.live) return false;
    const to = this.hail.kerb(at.x, at.z, 'car'); if (!to || to.walk > 60) return false;
    const line = this.from(to); if (!line) return false;
    for (const npc of this.npcs()) st.crew?.expect?.(npc);
    this.run = { ...was, key, at, why, by, to, state: 'comes', t: 0, m: this.van(line), crew: null, lines: [], i: 0 };
    st.stage?.rides?.ask?.('ambulance', 1); this.count++;
    st.toast?.(`${by === 'you' ? 'An ambulance is on its way' : 'Somebody has called an ambulance'} · ${lasting(Math.min(LATEST, line.time / FAST))}`, 3400);
    st.w.redraw(); return true;
  }

  /// Whether it is on its way to them, or with them.
  minds(key) { return !!this.run && this.run.key === key && this.run.state !== 'back' && this.run.state !== 'asks'; }

  /// From some way off, by streets that lead there.
  from(to) {
    const { streets } = this.story.city, ways = [], turn = this.dice() * TAU; if (!streets) return null;
    for (let i = 0; i < 9 && ways.length < 3; i++) { const a = turn + i * 2.4, r = 190 - 14 * i, way = streets.route({ x: to.x + Math.sin(a) * r, z: to.z - Math.cos(a) * r }, to, 'car'); if (way && way.length > 60 && way.from.d < 60) ways.push(way); }
    const way = ways.sort((a, b) => Math.abs(a.length - 230) - Math.abs(b.length - 230))[0]; return way ? wayOf(way) : null;
  }
  van(line, at = 0, v = 8) { const [x, z] = pointAt(line, at), b = pointAt(line, at + 1.5), a = pointAt(line, Math.max(0, at - 1.5)); return { how: 'car', look: 'ambulance', half: MODELS.ambulance.half, line, at, v, x, z, h: Math.atan2(b[0] - a[0], -(b[1] - a[1])), roll: 0, steer: 0, pitch: 0, spin: 0, aside: 0 }; }

  /// Somebody whom the visitor has knocked down badly (bodies.js): they stay on the ground until they are seen to.
  hit(b) {
    if (this.run || !this.story.city?.live || !this.hail.kerb(b.x, b.z, 'car')) return false;
    const st = this.story, { npc } = b.actor; b.o.down.held = true;
    this.run = { key: b.id, id: st.uproar?.bond?.(b.actor) || null, who: npc.name || npc.life?.name || 'They', down: b.o.down, at: { x: b.x, z: b.z }, body: true, mine: true, why: 'choc', state: 'asks', t: 0, lines: [], i: 0 };
    return true;
  }

  /// While the visitor is out: the two of them are made ready, so that they are there when the eyes open.
  soon() { for (const npc of this.npcs()) this.story.crew?.has?.(npc, 1); }

  /// The visitor has come round after passing out: found, and already being looked after. False when no street leads there.
  finds(why) {
    const st = this.story, { s } = st; if (!['choc', 'zat', 'soleil'].includes(why) || !st.city?.live || st.roam?.swims || st.drive?.riding || this.run && this.run.key !== 'you') return false;
    const to = this.hail.kerb(s.x, s.z, 'car'), line = to && to.walk < 45 && this.from(to), d = st.drunk.down; if (!line || !d) return false;
    const m = this.van(line, line.length, 0), r = this.run = { key: 'you', at: s, why, by: null, to, state: 'waits', found: true, t: 0, m, lines: [], i: 0 }; st.stage?.rides?.ask?.('ambulance', 0);
    st.bazaar?.wait(240); this.out(r); const spots = this.spots(r); r.crew.forEach((p, i) => { p.at.x = spots[i][0]; p.at.z = spots[i][1]; p.at.heading = Math.atan2(spots[i][2] - p.at.x, -(spots[i][3] - p.at.z)); p.there = true; });
    this.ask(FOUND[why], [
      ['Take me to the clinic.', () => { this.clinic(why); }],
      [`Can you see to it here? (${rp(HERE)})`, () => this.stays(HERE)],
      ['I can’t pay for any of this.', () => this.stays(0)],
    ]);
    return true;
  }
  /// Looked after on the spot, and back on one's feet: paid for, or for nothing when one has nothing.
  stays(price) {
    const st = this.story, r = this.run, paid = price ? st.bazaar.charge(price, 'Ambulance', 'care') : '', s = st.body.s; s.health = Math.max(s.health, paid ? 62 : 38); s.water = Math.max(s.water, 45);
    st.drunk.s.hurt = paid ? 0 : Math.max(st.drunk.s.hurt, 40); r.settled = true; this.rise();
    this.ask(paid ? `There. Bandaged, watered, and scolded a little. ${paid}, and the scolding is free.` : 'Then you don’t pay. Nobody is left on the ground here for that. Drink, stay in the shade, and tell us if your head aches.', [['Suksma. Both of you.', () => { st.gain?.({ pawongan: 1 }); this.leaves(r); }]]);
  }
  /// To the clinic with them, and out of it some hours later.
  clinic(why) { const st = this.story; this.run = null; st.drunk.taken(why); }
  /// The visitor gets up, as after any fall.
  rise() { const { drunk, now } = this.story; if (drunk.down) drunk.down = { ...drunk.down, sleeps: false, level: 3, since: now - 560 - REST[3].lie, long: 560 + REST[3].lie + REST[3].sit + REST[3].rise }; }

  ask(text, choices, name = 'Wira') { const st = this.story; st.render({ till: true, name, role: 'Ambulance' }, { clear: true, text, choices: choices.map(([label, go]) => ({ label, go: () => { const said = st.talking; go(); if (st.talking === said) st.close(); return KEEP; } })) }); if (this.run) this.run.asked = st.now; }

  // ------------------------------------------------------------------------------ what one can do about it

  offer() {
    const st = this.story, r = this.run; if (!r || st.talking || st.drive?.riding) return null; const d = Math.hypot(r.at.x - st.s.x, r.at.z - st.s.z);
    if (r.state === 'asks') return d < NEAR ? { id: 'rescue', d: 0.2, label: 'Call an ambulance' } : null;
    if (r.key === 'you') return r.state === 'waits' && !r.settled && Math.min(...r.crew.map(p => Math.hypot(p.at.x - st.s.x, p.at.z - st.s.z))) < 2.6 ? { id: 'rescue', d: 0.2, label: 'Let them have a look' } : null;
    return r.mine && !r.owned && (r.state === 'tends' || r.state === 'waits') && d < 4.5 ? { id: 'rescue', d: 0.3, label: 'Talk to the ambulance crew' } : null;
  }
  begin() {
    const st = this.story, r = this.run; if (!r) return;
    if (r.state === 'asks') { st.act?.('phone', 'hold_phone'); if (st.acting) st.acting.until = st.now + 2600; if (this.call({ key: r.key, at: r.at, why: r.why, by: 'you' })) { this.run.kind = true; st.bonds?.touch?.(r.id, 'sorry', r.who); } else { st.toast?.('No street leads here. Somebody runs to fetch the midwife.', 3200); this.up(r); this.run = null; } return; }
    if (r.key === 'you') { this.look(r); return; }
    this.own(r);
  }

  /// Who did this, and who pays for it.
  own(r) {
    const st = this.story, name = r.who === 'They' ? 'them' : r.who, done = (deed, gain, words) => { r.owned = true; if (deed) st.bonds?.touch?.(r.id, deed, r.who); const g = gain && st.gain?.(gain); if (words) st.toast?.([words, ...(g || [])].filter(Boolean).join(' · '), 4200); };
    const pay = () => { const paid = st.bazaar.charge(THEIRS, 'Ambulance', 'care'); done('aid', { pawongan: 4 }, `You paid for the care${paid ? ': ' + paid : ''}`); st.uproar?.soothe?.(null, 0.9); this.ask(`That’s decent of you. I’ll tell ${name} when the head has stopped ringing.`, [['Tell them I’m sorry.', () => {}]], 'Sinta'); };
    this.ask('You were here, weren’t you? What happened?', [
      ...(st.bazaar.eco.balance >= THEIRS ? [[`I did this. I’ll pay for the care. (${rp(THEIRS)})`, pay]] : []),
      ['I did this. I was going too fast.', () => { done('sorry', { pawongan: 2 }, 'You owned up to it'); st.uproar?.soothe?.(null, 0.7); this.ask('Thank you for saying so, and for staying. Half of them are over the hill by the time we get here.', [['I’ll go slower.', () => {}]], 'Sinta'); }],
      ['No idea. I was only passing.', () => { const seen = st.accident?.watched?.(); done('rude', { pawongan: -4 }, seen ? `${seen} saw it all, and says so` : 'You said nothing. You will remember it'); this.ask(seen ? 'Funny. That’s not what the people behind you are saying.' : 'Hm. Well. If it comes back to you…', [['…', () => {}]], 'Sinta'); }],
    ], 'Sinta');
  }

  /// The visitor, on their own feet, and two people who would like to be sure.
  look(r) {
    const st = this.story, price = st.bazaar.eco.balance >= HERE ? HERE : 0;
    this.ask('Sit down a moment, that was quite a fall. Any headache? Do you know what day it is?', [
      [price ? `Please, have a look. (${rp(HERE)})` : 'Please. But I have nothing to pay with.', () => { r.state = 'tends'; r.t = 0; r.lines = [[0, 'Look at the light. Now at me. Good.'], [1, 'This will sting a little.'], [0, 'Nothing broken. A bandage, and no heroics today.']]; r.i = 0; r.next = 0.4; r.paid = price; }],
      ['It’s only a scratch, thank you.', () => { r.settled = true; this.say(r.crew[0], 'As you like. Water, shade, and if your head aches tonight, call us.'); st.gain?.({ pawongan: 1 }); this.leaves(r, 2.6); }],
    ]);
  }

  // ------------------------------------------------------------------------------ each frame

  /// True while it needs frames.
  step(dt) {
    const st = this.story, r = this.run; this.heard = this.heard.filter(v => v.until > st.now); if (!r || !st.city?.live) return false;
    r.t += dt; const you = Math.hypot(r.at.x - st.s.x, r.at.z - st.s.z); if (r.body) this.hold(r);
    if (!this.run) return false;
    if (r.mine && !r.owned && !r.fled && you > GONE && r.state !== 'back') { r.fled = true; st.bonds?.touch?.(r.id, 'rude', r.who); const gains = st.gain?.({ pawongan: -6 }) || []; st.toast?.(['You left somebody lying in the road', ...gains].join(' · '), 4400); }
    if (r.state === 'asks') { if (r.t > WITNESS && !this.witness(r)) { this.up(r); this.run = null; } return true; }
    if (r.m && r.state !== 'back') { const m = r.m; if (r.state !== 'comes') { m.v = 0; m.steer *= 1 - Math.min(1, dt * 4); m.roll *= 1 - Math.min(1, dt * 6); m.pitch *= 1 - Math.min(1, dt * 6); } }
    if (r.state === 'comes') this.comes(dt, r); else if (r.state === 'goes') this.goes(dt, r); else if (r.state === 'tends') this.tends(dt, r); else if (r.state === 'waits') this.waits(dt, r); else if (r.state === 'back') this.back(dt, r);
    for (const p of r.crew || []) if (p.line && p.line.until < st.now) p.line = null;
    return true;
  }

  /// Somebody else has seen it, and calls.
  witness(r) { const st = this.story, near = (st.stage?.walkers || []).map(w => w.at).concat(st.crowd || []).filter(p => p && p !== r.at && Math.hypot(p.x - r.at.x, p.z - r.at.z) < 26 && Math.hypot(p.x - r.at.x, p.z - r.at.z) > 0.6)[0]; if (near) this.heard.push({ text: this.pick(CALLS), x: near.x, z: near.z, until: st.now + 4200 }); return this.call({ key: r.key, at: r.at, why: r.why }); }

  /// Whoever lies there goes on lying there, wherever they were going.
  hold(r) {
    const st = this.story, o = st.bodies?.of.get(r.key), b = st.bodies?.list.find(q => q.id === r.key);
    if (r.risen) return; if (!b || o?.down !== r.down) { if (b || (r.lost = (r.lost || 0) + 1) > 90) { r.missing = true; if (r.state === 'asks') this.run = null; } return; }
    r.lost = 0; r.at.x = b.x; r.at.z = b.z; r.lies = { h: b.actor.heading || 0, way: r.down.way, side: r.down.side };
    const p = st.stage?.company?.met?.get(r.key); if (p) { p.stops = st.now + 600; st.stage.company.holds?.(p, 0.8); } const life = b.actor.npc?.life; if (life) life.hold = Math.max(life.hold || 0, 0.6);
  }
  /// They sit up, and get to their feet.
  up(r) { r.risen = true; const d = r.down, rest = REST[d?.level] || REST[3]; if (d) { d.held = false; d.since = this.story.now - 560 - rest.lie; d.long = 560 + rest.lie + rest.sit + rest.rise; } }
  let() { if (this.run?.down) this.up(this.run); }

  /// By road, siren on. When something holds it up for too long, it is there all the same, out of sight.
  comes(dt, r) {
    const st = this.story, { m } = r, before = m.at;
    if (roll(m, dt * FAST, this.ahead(m)) || m.line.length - m.at < 0.4) { m.v = 0; this.out(r); r.state = 'goes'; r.t = 0; return; }
    st.w.traffic?.yieldTo?.({ x: m.x, z: m.z, dx: Math.sin(m.h), dz: -Math.cos(m.h), speed: m.v, long: m.half[0], wide: m.half[1] }, dt);
    if (r.t > LATEST - 8 && m.line.length - m.at > 24) { const [x, z] = pointAt(m.line, m.line.length - 20); if (!st.city.moments.seen(x, z) && !st.city.moments.seen(m.x, m.z) || r.t > LATEST) { m.at = m.line.length - 20; m.v = 7; } }
    m.gone = (m.gone || 0) + m.at - before; this.siren(m);
    if (r.key === 'you' && Math.hypot(st.s.x - r.to.x, st.s.z - r.to.z) > 40) this.follow(r);
  }
  /// The visitor has walked on since: it comes where they are, once; then it gives up.
  follow(r) { const st = this.story, to = !r.again && this.hail.kerb(st.s.x, st.s.z, 'car'), way = to && st.city.streets.route(r.m, to, 'car'), line = way && wayOf(way); r.again = true; if (line) { r.to = to; Object.assign(r.m, { line, at: 0 }); } else { r.to = { x: st.s.x, z: st.s.z }; r.missing = true; } }

  /// Two notes, one after the other, as loud as it is near; what has ears turns to it.
  siren(m) {
    const st = this.story, t = st.now / 1000, n = Math.floor(t / NOTE); if (n === this.note) return; this.note = n;
    const d = Math.hypot(m.x - st.s.x, m.z - st.s.z), k = clamp(1 - d / HEARD, 0, 1) ** 1.6; if (k > 0.01) st.sound?.play?.('siren', n % 2, k); if (n % 5 === 0) st.fauna?.hear?.('siren', m.x, m.z);
  }
  /// Where its siren is, for the traffic: the vehicles before it pull over (priority.js).
  sounding() { const r = this.run; return r?.state === 'comes' ? r.m : null; }

  /// Metres free ahead of it: somebody in the road, a vehicle that has not made room yet. After a while it goes round.
  ahead(m) {
    const st = this.story, fx = Math.sin(m.h), fz = -Math.cos(m.h); let free = Infinity;
    const see = (x, z, wide, back) => { const dx = x - m.x, dz = z - m.z, f = dx * fx + dz * fz; if (f > 0 && f < 18 && Math.abs(dz * fx - dx * fz) < m.half[1] + wide) free = Math.min(free, f - m.half[0] - back); };
    for (const i of st.w.traffic?.items || []) { if (i.px === undefined || i.free || i.boat || Math.abs(i.px - m.x) > 20 || Math.abs(i.pz - m.z) > 20) continue; const kind = KINDS[i.kind]; if (kind !== 'person' && kind !== 'walker') see(i.px, i.pz, kind === 'scooter' ? 0.42 : 0.95, kind === 'scooter' ? 0.9 : 2.3); }
    if (!st.city.aboard) see(st.s.x, st.s.z, 0.45, 0.4); for (const n of st.crowd || []) see(n.x, n.z, 0.35, 0.4); see(this.run.at.x, this.run.at.z, 0.6, 1.6);
    m.stuck = free < 3 && m.v < 0.3 ? (m.stuck || 0) + 1 / 60 : Math.max(0, (m.stuck || 0) - 1 / 240); return m.stuck > 2.5 ? Infinity : free;
  }

  npcs() { const { town } = this.story; if (this.of !== town.id) { this.of = town.id; this.two = CREW.map(who => ({ id: who.id, name: who.name, tone: { ...who.tone, town: town.id } })); } return this.two; }

  /// They get out at the back.
  out(r) {
    const { m } = r, npcs = this.npcs();
    r.crew = CREW.map((who, i) => { const a = -m.half[0] - 0.25, b = i ? 0.42 : -0.42; return { ...who, who, npc: npcs[i], at: { x: m.x + Math.sin(m.h) * a + Math.cos(m.h) * b, z: m.z - Math.cos(m.h) * a + Math.sin(m.h) * b, heading: m.h + Math.PI }, key: who.id, state: 'idle', phase: i * 2, pace: 1, v: 0, way: null, leg: 0, stuck: 0, more: {}, late: 0.5 + 0.7 * i, in: 0 }; });
  }
  /// Beside whoever is hurt, one at the chest, one at the knees across from them: [x, z, and what they look at] each.
  spots(r) {
    const st = this.story, d = r.key === 'you' && st.drunk.down ? { h: st.heading, way: st.drunk.down.way || 'side', side: st.drunk.down.side } : r.risen ? null : r.lies, { at } = r;
    if (!d) { const from = Math.atan2(r.m.x - at.x, -(r.m.z - at.z)); return [-0.6, 0.75].map(a => { for (const k of [a, a + 0.8, a - 0.8, a + 1.6, a - 1.6]) { const x = at.x + Math.sin(from + k) * 0.72, z = at.z - Math.cos(from + k) * 0.72; if (st.open(x, z)) return [x, z, at.x, at.z]; } return [at.x + Math.sin(from + a) * 0.72, at.z - Math.cos(from + a) * 0.72, at.x, at.z]; }); }
    const { chest, knees, f } = lain(at, d.h, d.way, d.side), n = [-f[1], f[0]], near = Math.sign((r.m.x - at.x) * n[0] + (r.m.z - at.z) * n[1]) || 1;
    return [[chest, near], [knees, -near]].map(([c, s]) => { const put = k => [c[0] + n[0] * k, c[1] + n[1] * k, c[0], c[1]], a = put(s * 0.56), b = put(-s * 0.56); return st.open(a[0], a[1]) || !st.open(b[0], b[1]) ? a : b; });
  }

  /// Over to them, on foot.
  goes(dt, r) {
    const st = this.story, { moments } = st.city, moved = r.goal && Math.hypot(r.at.x - r.goal[0], r.at.z - r.goal[1]) > 1.4; if (r.missing) { this.say(r.crew[0], this.pick(ENDS.nobody)); this.leaves(r, 2.4); return; }
    if (!r.goal || moved) { r.goal = [r.at.x, r.at.z]; const spots = this.spots(r); r.crew.forEach((p, i) => { p.there = p.push = false; p.spot = spots[i]; p.face = [spots[i][2], spots[i][3]]; this.send(p, spots[i]); }); }
    let there = 0; for (const p of r.crew) { p.in = Math.min(1, p.in + dt * 2.5); if ((p.late -= dt) > 0) continue; if (!p.there && p.way) p.there = this.nears(p, dt, moments, r.t > 20); if (p.there) { there++; p.v = 0; p.at.heading += clamp(wrap(Math.atan2(p.face[0] - p.at.x, -(p.face[1] - p.at.z)) - p.at.heading), -5 * dt, 5 * dt); } }
    if (r.key === 'you') { if (Math.hypot(st.s.x - r.m.x, st.s.z - r.m.z) > GONE) { r.missing = true; return; } if (there) { r.state = 'waits'; r.t = 0; this.say(r.crew[0], this.pick(ENDS.you)); } return; }
    if (there === 2 || r.t > 45) { r.state = 'tends'; r.t = 0; r.i = 0; r.next = 0.5; r.lines = this.pick(CARE_WORDS[r.why] || CARE_WORDS.choc); }
  }
  /// One step nearer; whoever finds no way round those standing about asks for room, and goes straight there.
  nears(p, dt, moments, late) {
    const dx = p.spot[0] - p.at.x, dz = p.spot[1] - p.at.z, d = Math.hypot(dx, dz);
    if (!p.push) { const done = moments.walk(p, dt, 2.5); if (done && d < 0.4) return true; if (!done && !late && (p.stuck < 2.5 || d > 8)) return false; p.push = true; this.say(p, 'A little room, please. Thank you.'); }
    if (d < 0.08) return true;
    const step = Math.min(d, 1.1 * dt); p.at.x += dx / d * step; p.at.z += dz / d * step; p.at.heading += clamp(wrap(Math.atan2(dx, -dz) - p.at.heading), -5 * dt, 5 * dt); p.v = step / dt; p.pace = 1; p.state = 'walk'; p.phase += step * gait('walk', p.who.tone, 1).rate; return false;
  }
  send(p, [x, z]) { this.story.city.moments.send(p, [x, z], way => { if (!way) { p.way = [[p.at.x, p.at.z], [x, z]]; p.leg = 1; } }); }

  /// Both hands on them; word by word.
  tends(dt, r) {
    const st = this.story; if (r.missing) { r.state = 'goes'; return; }
    if (r.key === 'you' && Math.min(...r.crew.map(p => Math.hypot(p.at.x - st.s.x, p.at.z - st.s.z))) > 2.4) { this.say(r.crew[0], 'And off they go. All right, then.'); this.leaves(r, 2); return; }
    if ((r.next -= dt) <= 0 && r.i < r.lines.length) { const [who, text] = r.lines[r.i++], long = 1.5 + text.length * 0.045; if (who === 2) this.heard = [{ text, x: r.at.x, z: r.at.z, until: st.now + long * 1000 }]; else this.say(r.crew[who], text, long); r.next = long + 0.15; }
    if (r.t < TENDS && r.key !== 'you' || r.i < r.lines.length || r.next > 0) return;
    if (r.key === 'you') {
      const paid = r.paid ? st.bazaar.charge(r.paid, 'Ambulance', 'care') : ''; st.body.s.health = Math.max(st.body.s.health, 90); st.drunk.s.hurt = 0; st.body.ui?.(true); st.ui?.(); st.save?.(); r.settled = true;
      st.toast?.(`Looked after${paid ? ': ' + paid : ', free of charge'}. Your leg no longer hurts`, 3800); this.say(r.crew[0], this.pick(ENDS.bye)); this.leaves(r, 2.6); return;
    }
    const part = this.part(r); if (r.why === 'zat' && part) { r.along = part; part.aided = true; part.rests = false; this.say(r.crew[0], this.pick(ENDS.along)); this.leaves(r, 2.2); return; }
    this.say(r.crew[0], this.pick(ENDS.up)); if (r.body) this.up(r); r.state = 'waits'; r.t = 0; r.said = false;
  }
  part(r) { return this.story.city.moments.parts.find(p => p.key === r.key) || null; }

  /// A last word, or the visitor's.
  waits(dt, r) {
    const st = this.story;
    if (r.found) { if (!st.talking && st.now - (r.asked || 0) > 500 && !r.settled) this.stays(0); else if (r.settled && !st.talking) this.leaves(r); return; }
    if (r.key === 'you') { const d = Math.min(...r.crew.map(p => Math.hypot(p.at.x - st.s.x, p.at.z - st.s.z))); if (d > 9 || r.t > STAYS) { this.say(r.crew[0], 'No? As you like. Look after yourself.'); this.leaves(r, 2); } return; }
    if (!r.said && r.t > 2.6) { r.said = true; this.heard = [{ text: this.pick(ENDS.thanks), x: r.at.x, z: r.at.z, until: st.now + 3400 }]; }
    if (r.t > 6 && !st.talking) this.leaves(r);
  }

  leaves(r, after = 0) { if (r.state === 'back') return; r.state = 'back'; r.t = -after; r.sent = false; }
  /// Back to the van, with whoever comes along between them, and away without the siren.
  back(dt, r) {
    const st = this.story, { moments } = st.city, { m } = r; if (r.t < 0) return;
    const door = b => [m.x - Math.sin(m.h) * (m.half[0] + 0.55) + Math.cos(m.h) * b, m.z + Math.cos(m.h) * (m.half[0] + 0.55) + Math.sin(m.h) * b], along = r.along, all = along ? [...r.crew, along] : r.crew;
    if (!r.sent) { r.sent = true; for (const [i, p] of all.entries()) { p.there = false; p.in = 1; p.late = i === 1 ? 0.5 : 0; this.send(p, door(p === along ? 0 : i ? 0.4 : -0.4)); } }
    let gone = 0; for (const p of all) {
      if (p.there) { p.in = p === along ? 1 : Math.max(0, p.in - dt * 2.5); if (p === along) p.taken = true; if (p.taken || p.in <= 0) gone++; continue; }
      if ((p.late -= dt) > 0 || !p.way) continue; p.there = moments.walk(p, dt, along ? 0.95 : 1.5); if (p === along && !(p.v > 0.05)) p.state = 'idle';
    }
    if (gone < all.length && r.t < 40) return;
    if (along) along.taken = true; m.paint = [0, 0, 0]; this.run = null; this.hail.leave(m, { name: '', sort: 'man' });
  }

  say(p, text, long = 0) { p.line = { text, until: this.story.now + 1000 * (long || 1.6 + text.length * 0.045) }; }

  // ------------------------------------------------------------------------------ what is seen of it

  rides() { const r = this.run, m = r?.m; if (!m) return []; const { w, drunk, now } = this.story, [a, b] = lamps(now / 1000, drunk.calm); return [{ name: 'ambulance', x: m.x, y: w.ground(m.x, m.z), z: m.z, h: m.h, pitch: m.pitch, roll: m.roll, steer: m.steer, spin: m.spin, paint: [a, b, 0], seed: 0.42, parked: false }]; }
  all() { return this.run?.m ? [this.run.m] : []; }
  props() { const r = this.run; if (!r?.crew || r.state !== 'tends' && r.state !== 'waits' || !r.crew[1].there) return []; const { at } = r.crew[1], x = at.x + Math.cos(at.heading) * 0.42 - Math.sin(at.heading) * 0.05, z = at.z + Math.sin(at.heading) * 0.42 + Math.cos(at.heading) * 0.05; return [{ name: 'medkit', x, z, y: this.story.w.ground(x, z), yaw: at.heading }]; }

  /// The two of them, for this frame.
  actors() {
    const st = this.story, r = this.run; if (!r?.crew) return []; const t = st.now / 1000, works = r.state === 'tends' || r.state === 'waits' && r.found && !r.settled;
    return r.crew.filter(p => p.in > 0 || p.there).map((p, i) => {
      const a = { npc: p.npc, x: p.at.x, z: p.at.z, heading: p.at.heading, t: t + i * 1.9, phase: p.phase, pace: p.pace, gaze: null }, goes = p.v > 0.05 && !p.there, bag = i === 1 && !r.along && (r.state === 'goes' || r.state === 'back');
      if (goes) return { ...a, state: bag ? 'haul' : p.state, clip: bag ? 'walk' : p.state, hold: bag ? 'medkit' : null, time: p.phase / TAU * 1.15 };
      if (works && p.there) { const s = this.touches(r, i); return { ...a, ...s, clip: 'idle', time: t }; }
      return { ...a, state: bag ? 'haulstill' : p.line ? 'talk' : 'listen', hold: bag ? 'medkit' : null, clip: 'idle', time: t + i, gaze: r.key === 'you' ? st.s : r.at };
    });
  }
  /// Where the hands are: on the chest and the knee of somebody lying there, on the shoulders of somebody sitting, on the arm of the visitor.
  touches(r, i) {
    const st = this.story, up = r.key === 'you' && !st.drunk.down, sits = !up && r.key !== 'you' && !r.lies, d = r.key === 'you' ? { h: st.heading, way: st.drunk.down?.way || 'side', side: st.drunk.down?.side } : r.lies, g = st.w.ground(r.at.x, r.at.z), t = Math.max(0.6, r.t);
    if (up || sits) { const p = r.crew[i].at, dx = p.x - r.at.x, dz = p.z - r.at.z, l = Math.hypot(dx, dz) || 1, high = up ? (i ? 1.02 : 1.3) : i ? 0.5 : 0.82; return { state: 'touch', how: i ? 'stroke' : 'lay', both: false, at: { x: r.at.x + dx / l * 0.2, y: g + high, z: r.at.z + dz / l * 0.2 }, normal: null, up: high, phase: t, last: 1e9, gaze: { x: r.at.x, z: r.at.z, eye: up ? 1.5 : 1 } }; }
    const { chest, knees, f } = lain(r.at, d.h, d.way, d.side), c = i ? knees : chest; return { state: 'touch', how: i ? 'stroke' : 'lay', both: true, wide: 0.17, at: { x: c[0], y: st.w.ground(c[0], c[1]) + 0.24, z: c[1] }, along: f, up: 0.24, phase: t, last: 1e9, gaze: { x: c[0], z: c[1], eye: 0.3 } };
  }

  /// On coming round: the three of them, seen from the side the van does not stand on, above the panel.
  camera() {
    const st = this.story, r = this.run; if (!r?.found || r.settled || !st.talking) return null; const { x, z } = st.s, d = st.drunk.down;
    if (!r.view) { const [cx, cz] = d ? lain(r.at, st.heading, d.way || 'side', d.side).knees : [x, z]; let best = [0, cx, cz + 3]; for (let k = 0; k < 16; k++) { const q = k * TAU / 16, ex = cx + Math.sin(q) * 3.3, ez = cz - Math.cos(q) * 3.3, far = Math.min(6, Math.hypot(ex - r.m.x, ez - r.m.z)) + (st.open(cx + Math.sin(q) * 1.8, cz - Math.cos(q) * 1.8) ? 1 : 0); if (st.open(ex, ez) && far > best[0]) best = [far, ex, ez]; } r.view = [best[1], best[2], cx, cz]; }
    const [ex, ez, cx, cz] = r.view, g = st.w.ground(cx, cz); return { eye: [ex, Math.max(g, st.w.ground(ex, ez)) + 2.0, ez], target: [cx, g - 0.35, cz], near: 0.1 };
  }

  voices() { return [...(this.run?.crew || []).filter(p => p.line && p.line.until > this.story.now).map(p => ({ text: p.line.text, x: p.at.x, z: p.at.z })), ...this.heard.filter(v => v.until > this.story.now)]; }
  /// What is left of its way, for the map.
  way() { const m = this.run?.state === 'comes' && this.run.m; if (!m) return null; const i = indexAt(m.line, m.at); return [[m.x, m.z], ...m.line.p.slice(i + 1)]; }
}

/// What one hears on coming round.
const FOUND = {
  choc: 'Easy, don’t sit up. You were out for four minutes. I’m Wira, this is Sinta, and that noise was us. You’ve taken a hard knock: the clinic has a bed, or we bandage you here and you promise to rest.',
  zat: 'There you are. You were on the ground with your heart going like a drum. No, we’re not going to tell anybody. Nobody knows what is in those things, least of all whoever gave it to you. I’d like to keep an eye on you tonight.',
  soleil: 'Slowly. That was the sun: you’ve stopped sweating, and that’s when it gets serious. Sinta has a wet cloth for your neck. The clinic is cool and quiet, or you stay here in the shade with a litre of water.',
};
