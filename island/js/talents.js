// Island Story: what each of the five does better than anybody else. Gifts work all day without a thought: a blow that
// lands harder, a scooter that holds the road, a price that comes down. And each has one move of their own, on a button,
// that has to come back before it is used again. Whoever a gift touches asks `story.talents.of(...)`; nothing else here
// knows how a fight, a street or a stall works.

import { machine } from './drive.js';
import { fit } from './riding.js';
import { rp } from './economy.js';
import { dayOf } from './vitals.js';

const $ = id => (typeof document === 'undefined' ? null : document.getElementById(id)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/// What one is good at, out of five, for the panel where one picks who to play.
export const TRAITS = ['Strength', 'Speed', 'Charm', 'Nerve', 'Wits'];

/// `of`: the gifts, as numbers the rest of the game multiplies by (or adds: charm, parry). `move`: their own, and how long it takes to come back (seconds).
export const TALENTS = {
  komang: {
    title: 'Silat fighter', tint: '#d9533b', line: 'Twenty years of silat on the sand, before school and after. Komang never starts a fight, and has never needed a second round.',
    gifts: ['Blows land 70% harder', 'Parries one punch in three', 'Half the bruises in a fight'], traits: [5, 3, 3, 5, 3],
    of: { blow: 1.7, parry: 0.34, bruise: 0.5 }, move: { id: 'sweep', name: 'Silat', wait: 10, hint: 'In a fight: a low sweep, and they are on the ground. Anywhere else: a silat form, and for a minute your blows land twice as hard.' },
    icon: 'M6.500 5.500a2 2 0 1 0 0-.010M8 8.500l2.500 5L9 21M10.500 13.500 20.500 7M8.300 9.300 4 11.500M8.300 9.300l4.700.2',
  },
  kadek: {
    title: 'Legong dancer', tint: '#c2477f', line: 'On stage at seven, teaching at twenty. When Kadek dances, motorbikes stop, and so do conversations.',
    gifts: ['Almost nobody turns down a dance', 'Trust grows half as fast again', 'Breath lasts a third longer'], traits: [2, 3, 5, 4, 4],
    of: { charm: 0.24, breath: 0.75, fond: 1.5 }, move: { id: 'legong', name: 'Legong', wait: 40, hint: 'Dance where people pass: they stop, they watch, and they tip. The more of them, the better. Move to stop.' },
    icon: 'M12 5.500a2 2 0 1 0 0-.010M12 8.500v5M12 13.500 8.500 20M12 13.500l4 2.500-1.500 4.500M12 9.500 7.500 11 5 7.500M12 9.500l4.500 1.500L19 7.500M9 3l3-1.500L15 3',
  },
  rafi: {
    title: 'Street rider', tint: '#e39a24', line: 'Learned on Surabaya’s ring road, at night, in the rain. Rafi knows a cousin with a scooter in every street of the island.',
    gifts: ['Two wheels pull 35% harder, and hold', 'A tank lasts half as long again', 'Half the harm in a crash'], traits: [3, 5, 3, 4, 4],
    of: { pull: 1.35, top: 1.1, grip: 1.25, burn: 0.66, crash: 0.5 }, move: { id: 'boost', name: 'Full gas', wait: 11, hint: 'On two wheels: five seconds flat out. On foot: a whistle, and a cousin leaves a scooter by the road.' },
    icon: 'M6 17.500a2.500 2.500 0 1 0 0-.010M18 17.500a2.500 2.500 0 1 0 0-.010M8.500 17.500h7L13 9h3.500M6 15l3-4h5M2 8h4M3.500 11H6',
  },
  lea: {
    title: 'Street photographer', tint: '#2f8f8a', line: 'Came for three weeks, two years ago. Léa sells portraits to magazines and bargains like somebody’s grandmother.',
    gifts: ['Pays an eighth less at every stall', 'Freelance work pays a quarter more', 'Trust grows a fifth faster'], traits: [2, 3, 4, 3, 5],
    of: { price: 0.875, fee: 1.25, charm: 0.12, fond: 1.2 }, move: { id: 'portrait', name: 'Portrait', wait: 12, hint: 'Beside somebody: a portrait. They like it, and the magazine pays. Early and late light pays best; once a day each.' },
    icon: 'M4 8h4l2-3h4l2 3h4v11H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z',
  },
  jake: {
    title: 'Waterman', tint: '#2d7fb8', line: 'Lifeguard at sixteen, big waves at twenty. Jake swims out when everybody else is swimming in.',
    gifts: ['Swims 60% faster', 'Breath lasts half as long again', 'Over a wall in half the time'], traits: [4, 5, 3, 4, 2],
    of: { swim: 1.6, breath: 0.66, climb: 0.55, run: 1.05 }, move: { id: 'surge', name: 'Surge', wait: 13, hint: 'Four seconds as fast as anybody has ever seen: on the sand, in the street, and above all in the water.' },
    icon: 'M3 16c2 0 2-1.500 4.500-1.500S10 16 12 16s2-1.500 4.500-1.500S19 16 21 16M3 20c2 0 2-1.500 4.500-1.500S10 20 12 20s2-1.500 4.500-1.500S19 20 21 20M15 7.500a1.800 1.800 0 1 0 0-.010M5 12l5-4 3.500 3',
  },
};
export const giftsOf = who => TALENTS[who] || TALENTS.komang;

const BOOST = 5, SURGE = 4, FORM = 5.2, READY = 60, STAGE = 26, WATCH = 9.5;      // seconds; seconds the form lasts, and its strength; seconds of a dance; metres from which one watches
const PAYS = { dawn: 1.5, golden: 1.6, evening: 1.2 };                            // what the light is worth to a portrait
const LENT = 'cousin:scooter';
/// What a portrait of somebody brings, in rupiah, before the light: always the same for the same face.
export const worth = id => { let h = 7; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 9973; return 18000 + (h % 9) * 2000; };
/// What an audience leaves after `seconds` of a dance: nothing for a few steps, more for each who stayed.
export const tips = (watchers, seconds) => (seconds < 7 ? 0 : Math.round(watchers * (2500 + 220 * Math.min(STAGE, seconds)) / 500) * 500);

export class Talents {
  constructor(story, dice = Math.random) { this.story = story; this.dice = dice; this.back = 0; this.on = null; this.ready = 0; this.shots = new Map(); this.drawn = ''; $('story-gift')?.addEventListener('click', () => this.use()); }

  get who() { return this.story.wardrobe.choice.who; }
  get mine() { return giftsOf(this.who); }
  /// How good the one played is at something: 1 (or `none`) for everybody else.
  of(gift, none = 1) { return this.mine.of[gift] ?? none; }
  /// How hard a blow lands now: the form one has just gone through counts once.
  blow() { const twice = this.ready > 0 ? 2 : 1; return this.of('blow') * twice; }
  /// What is under way, by name, or null.
  doing(id) { return this.on?.id === id; }

  /// What the wheels get from whoever rides: how they pull, hold, drink.
  wheels(type) {
    const two = type === 'scooter' || type === 'bike', o = this.mine.of, on = this.doing('boost') && two; if (!two || !o.pull) return null;
    return { pull: o.pull * (on ? 1.9 : 1), top: o.top * (on ? 1.38 : 1), grip: o.grip, burn: o.burn * (on ? 2 : 1) };
  }
  /// How much faster one walks, runs or swims than one otherwise would.
  get stride() { const st = this.story, wet = st.roam?.swims, on = this.doing('surge'); return wet ? this.of('swim') * (on ? 1.6 : 1) : (st.running ? this.of('run') : 1) * (on ? 1.5 : 1); }

  /// Why the move cannot be made here and now, or '' when it can.
  why() {
    const st = this.story, { id } = this.mine.move, ride = st.drive?.riding;
    if (this.back > 0) return 'Give it a moment.';
    if (st.drunk?.held || st.accident?.held || st.body?.held || st.play?.now || st.city?.held) return 'Not now.';
    if (ride && id !== 'boost') return 'Get off first.';
    if (ride && !['scooter', 'bike'].includes(ride.m.type)) return 'Only on two wheels.';
    if (id === 'legong' && st.together.scuffle.on) return 'Not in the middle of a fight.';
    if ((id === 'legong' || id === 'sweep' && !st.together.scuffle.on) && st.drive?.temple(st.s.x, st.s.z) < 4) return 'Not here: this is a sacred place.';
    if (id !== 'surge' && id !== 'boost' && st.roam?.swims) return 'Not in the water.';
    if (id === 'portrait') { const p = this.sitter(); if (!p) return 'Walk up to somebody first.'; if (this.shots.get(p.id) === this.day) return `${cap(p.name)} has posed enough for today.`; }
    return '';
  }
  get day() { return dayOf(this.story.body.time); }

  /// Who would be in the picture: whoever one could speak to, prayers and processions left alone.
  sitter() { const st = this.story, p = st.near || st.other; if (!p || p.till || p.kind === 'procession' || p.x === undefined || p.m) return null; const who = st.folk.person(p); return who.live?.act === 'pray' ? null : { p, id: who.id, name: who.soul.name || who.soul.what || 'Somebody', who }; }

  use() {
    const st = this.story, { id, wait } = this.mine.move, no = this.why();
    if (this.on) { this.end(); return; }
    if (no) { st.toast?.(no, 2200); st.hand?.({ on: 'refuse' }); return; }
    if (this[id]() === false) return;
    this.back = id === 'legong' ? 6 : wait; st.hand?.({ on: 'good' }); this.ui();
  }

  // ------------------------------------------------------------------------------ the five moves

  /// Komang: low, round, and they are on the ground; with nobody before one, a whole form for whoever is about.
  sweep() {
    const st = this.story, s = st.together.scuffle;
    if (s.on) { s.act('sweep'); st.sound?.play?.('cloth', 0, 1); return; }
    st.together.enough(); st.speed = 0; this.on = { id: 'form', t: 0, long: FORM };
  }
  /// Kadek: the dance goes on for as long as one stays where one is.
  legong() { const st = this.story; st.together.enough(); st.speed = 0; this.on = { id: 'legong', t: 0, long: STAGE, seen: new Set(), next: 0 }; }
  /// Rafi: flat out; or a scooter by the road, for one who has none at hand.
  boost() {
    const st = this.story, v = st.drive?.riding; if (v) { this.on = { id: 'boost', t: 0, long: BOOST }; st.sound?.play?.('horn'); return; }
    const at = st.city.hail?.kerb(st.s.x, st.s.z, 'moto'), k = at && { ...at }, e = k && st.city.streets?.near(k.x, k.z)[0]; if (!k || !e) { st.toast?.('No street close enough for anybody to hear.', 2400); return false; }
    const h = Math.atan2(e.x - k.x, -(e.z - k.z)) + Math.PI / 2, look = 'sharp', accent = '#e39a24';
    for (const d of [2.6, -2.6, 4, -4]) { if (Math.hypot(k.x - st.s.x, k.z - st.s.z) > 1.6) break; const x = k.x + Math.sin(h) * d, z = k.z - Math.cos(h) * d; if (st.open(x, z)) { k.x = x; k.z = z; } }      // not on one's own feet
    st.drive.fleet.delete(LENT); st.drive.add(LENT, { m: Object.assign(machine('scooter', k.x, k.z, h), fit(look)), accent, loose: true, guest: { type: 'scooter', look, accent } });
    st.sound?.play?.('whistle'); st.city.pin?.(k.x, k.z, 'A cousin’s scooter'); st.toast?.('Two fingers, one whistle. A cousin leaves a scooter by the road: helmet on the mirror, tank full.', 3800);
  }
  /// Léa: one picture, and the magazine pays.
  portrait() {
    const st = this.story, { p, id, name, who } = this.sitter(), light = PAYS[st.hour || st.sky] || 1, sum = Math.round(worth(id) * light / 500) * 500;
    st.heading = Math.atan2(p.x - st.s.x, -(p.z - st.s.z)); st.act('photo', 'hold_phone'); st.flashUntil = st.now + 420; this.shots.set(id, this.day);
    if (who.live) { who.live.say(['Wait, my hair… all right. Now.', 'Is this my good side?', 'Send it to my mother!', 'One more? No? You’re sure?'][Math.floor(this.dice() * 4)], st.now, 2800); st.bonds?.touch(id, 'charm', name); }
    st.bazaar.eco.transfer(sum, 'The magazine', `Portrait of ${name}`); st.bazaar.after?.(); st.sound?.play?.('coin'); st.toast?.(`${cap(name)}, ${light > 1.3 ? 'in the best light of the day' : 'as they are'}: the magazine pays ${rp(sum)}`, 3400);
  }
  /// Jake: everything one has, at once.
  surge() { const st = this.story; this.on = { id: 'surge', t: 0, long: SURGE }; st.body.s.energy = Math.max(st.body.s.energy, 60); st.sound?.play?.('cloth', 0, 1); }

  /// It is over: what it leaves behind.
  end() {
    const st = this.story, o = this.on; this.on = null; if (!o) return;
    if (o.id === 'form' && o.t > FORM * 0.9) { this.ready = READY; this.cheer(4200); st.toast?.('Breath low, hands warm. For a minute your blows land twice as hard.', 3200); }
    if (o.id === 'legong') {
      const sum = tips(o.seen.size, o.t); this.back = this.mine.move.wait; if (o.t > 7) this.cheer(4600);
      if (sum) { st.bazaar.eco.receive(sum, 'People watching', 'tip', 'Legong in the street'); st.bazaar.after?.(); st.gain?.({ pawongan: 1 }); st.sound?.play?.('coin'); }
      st.toast?.(sum ? `${o.seen.size} ${o.seen.size > 1 ? 'people' : 'person'} stayed to the end: ${rp(sum)} in the basket` : o.t > 7 ? 'Beautiful, and nobody saw it. Try where people pass.' : 'You stop before it has really begun.', 3600);
    }
    this.ui();
  }
  /// Whoever is about claps (manners.js sees to their hands).
  cheer(long) { const st = this.story, { x, z } = st.s; st.together.song.praise = { how: 'fine', x, z, until: st.now + long }; st.sound?.play?.('applause', 0, 0.7); st.lives?.stir('cheer', x, z); }

  // ------------------------------------------------------------------------------ each frame

  step(dt) {
    const st = this.story, o = this.on; this.back = Math.max(0, this.back - dt); this.ready = Math.max(0, this.ready - dt);
    if (o) {
      o.t += dt;
      if (o.id === 'boost' && !st.drive?.riding || (o.id === 'form' || o.id === 'legong') && (st.moving || st.talking || st.together.scuffle.on || st.drunk?.held)) { this.end(); return true; }
      if (o.id === 'legong' && (o.next -= dt) <= 0) { o.next = 1.4; this.gather(o); }
      if (o.t >= o.long) this.end();
    }
    if (st.now - (this.uiAt || 0) > 120) { this.uiAt = st.now; this.ui(); }
    return !!o;
  }

  /// Those near enough to see turn their heads, one after the other, and stay.
  gather(o) {
    const st = this.story, { x, z } = st.s, near = (st.lives?.people || []).filter(p => Math.hypot(p.b.x - x, p.b.z - z) < WATCH * (0.6 + 0.4 * Math.min(1, o.t / 8)) && p.act !== 'pray');
    for (const p of near) o.seen.add(p.id); for (const p of st.folk?.around?.(x, z, WATCH) || []) o.seen.add(p.key || p.id);
    st.lives?.stir('song', x, z);
  }

  /// One's own body while it goes on; null when it is somebody else's turn to say.
  body(moves) {
    const o = this.on; if (!o || moves) return null;
    if (o.id === 'form') return { state: 'form', clip: 'idle', phase: o.t / FORM, hold: null, smile: 0, gaze: null };
    if (o.id === 'legong') return { state: 'dance', clip: 'idle', dance: 'legong', phase: o.t, hold: null, smile: 0.35, gaze: null };
    return null;
  }

  /// The button: whose move it is, whether it can be made, and how much of it has come back.
  ui() {
    const b = $('story-gift'); if (!b) return; const st = this.story, { move, tint, icon } = this.mine, ride = st.drive?.riding;
    const off = !!(st.talking || st.city?.held && !st.city.table?.now || st.play?.now || st.drunk?.held || st.body?.held || st.wardrobe.open || ride && move.id !== 'boost');
    const left = this.on ? 1 - this.on.t / this.on.long : this.back / move.wait, key = [this.who, off, !!this.on, Math.round(left * 40), this.ready > 0].join(); if (key === this.drawn) return; this.drawn = key;
    b.hidden = off; if (off) return; if (b.dataset.who !== this.who) { b.dataset.who = this.who; b.style.setProperty('--tint', tint); b.querySelector('path').setAttribute('d', icon); b.setAttribute('aria-label', `${move.name} (R): ${move.hint}`); b.title = `${move.name} (R)`; }
    b.style.setProperty('--left', clamp(left, 0, 1).toFixed(3)); b.classList.toggle('on', !!this.on); b.classList.toggle('wait', !this.on && this.back > 0); b.classList.toggle('strong', this.ready > 0);
  }

  reset() { this.on = null; this.back = 0; this.ready = 0; this.drawn = ''; }
}
