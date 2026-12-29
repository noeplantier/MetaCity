// Island Story: the parking. Along the busy streets a pecalang, in checked cloth, minds each row of scooters: whoever pulls in
// there is walked up to and asked for two to ten thousand, for a reason that is true now and then. The answer that takes the
// reason seriously gets it for five. Paying ten without a word makes one the visitor who pays anything, and riding off without
// paying is remembered. It is a fee and a talk, nothing else: they mind the scooters, not how one drives or what one drank.

import { rp } from './economy.js';
import { KEEP_OPEN as KEEP } from './activities.js';
import { across } from './handover.js';

const digit = v => (Number.isFinite(v) && v > 0 ? Math.min(9, Math.trunc(v)) : 0);
export const parkOf = raw => { const o = raw && typeof raw === 'object' ? raw : {}; return { easy: digit(o.easy), owed: digit(o.owed) }; };
export const FAIR = 5000, MOST = 10000, LASTS = 1800;           // rupiah: what it comes to for who asks nicely, the most; seconds a place stays paid
const REACH = 17, LEAVES = 24, PATIENT = 40, SOON = 10;         // metres a pecalang minds, gone at; seconds they stand by, one may change one's mind in

/// In a car park the price is the one on the sign, and nobody argues with a sign.
const SIGNED = ['{x}, Kak, as the sign says. You’re between the lines: I noticed.', '{x}. It’s painted up there, so for once I don’t have to explain it.'], CROOKED = '{x}, as the sign says. And the lines are only a suggestion, I see.';
export const straight = (lot, m) => { for (let i = 0; i < lot.bays.length; i += 5) { const [x, z, dx, dz] = lot.bays.slice(i, i + 4); if (Math.hypot(x - m.x, z - m.z) < 0.7 && Math.abs(Math.sin(m.h) * dx - Math.cos(m.h) * dz) > 0.96) return true; } return false; };
const MINDED = new Set(['scooter', 'car', 'minibus']);
/// Why ten: what they say, the answer that fits, and what they say to that.
export const REASONS = {
  upacara: { says: ['Sepuluh ribu tonight, Kak. There’s a ceremony, and the lamps for it don’t pay for themselves.', 'Ten thousand. The banjar is putting up the bamboo, and bamboo has become very proud.'], fits: 'Then five for the parking, and I’ll bring flowers to the ceremony myself.', yes: 'Flowers! Nah, now you’re talking like a neighbour. Lima ribu, and come before the rain.' },
  penuh: { says: ['Ten thousand. It’s packed: I moved four scooters by hand so that yours could breathe.', 'Look at that row. That’s not parking, that’s weaving. Ten.'], fits: 'I saw you at it. I’ll help you straighten the row, and we say five?', yes: 'With those arms? …All right. Lima ribu, and you take the heavy one at the end.' },
  tamu: { says: ['For visitors it’s ten, Kak. It’s on the sign.', 'Ten thousand. Visitor’s price. Very exclusive.'], fits: 'Lima ribu, Bli, like everybody who comes every day. And which sign?', yes: '…The sign is being painted. Lima ribu. Who taught you to say that so well?' },
  mobil: { says: ['A car takes the place of six scooters. Ten thousand, and I’m being poetic: it’s seven.', 'With four wheels it’s ten. I counted them.'], fits: 'It’s in the corner no scooter wanted. Call it five, and I’ll fold the mirrors?', yes: 'Fold them. Both. …Good. Lima ribu.' },
  lupa: { fair: true, says: ['You. Last time your scooter left without saying goodbye. Ten: five for then, five for now.', 'Ah, my favourite ghost. Ten thousand, and the last visit is forgotten.'], fits: 'That’s fair. I left without paying, I’m sorry.', yes: 'It takes something to say it. Suksma. Nothing owed, nothing remembered.' },
};
const SMALL = ['{x}, Kak. I’ll turn it so that you leave nose first.', '{x} for the shade, and for me watching it.', 'Just {x}. In the shade, next to the red one. Nobody touches the red one.'];
const FRIEND = 'For you {x}, and only because somebody might see me not asking.';
const CALLS = ['Kak! Over here, over here. Stop. Good!', 'Permisi! The parking, Kak!', 'Left, left… there. I’m coming!'], MISSES = ['That’s kind, and it’s another subject. {x}.', 'I heard you. I also heard something else entirely. {x}.', 'You practised that one for somebody else. {x}.'];
const DONE = ['Aman. It’ll be here when you are.', 'Suksma! I’ll keep an eye on it. Both, if it’s quiet.'], REFUSED = 'Then it stands in the sun, and I’ll be admiring the clouds.', LATER = 'On the way out, then. I have a good memory for wheels.', AGAIN = 'Already paid, Kak. Go, go, enjoy.', FREED = 'Gone already? Then you never parked. Hati-hati!';
export const TALK = { SMALL, FRIEND, CALLS, MISSES, DONE, REFUSED, LATER, AGAIN, FREED };

/// What is asked, and why. `friend`: liked around here; `owed`: how often one left without paying; `easy`: how often one paid ten at once.
export function terms({ car = false, evening = false, friend = false, owed = 0, easy = 0 } = {}, dice = Math.random) {
  if (owed) return { ask: MOST, why: 'lupa' }; if (friend && !car) return { ask: 2000, why: 'teman' };
  const r = dice() + (evening ? 0.3 : 0) + 0.12 * easy; if (car) return r < 0.2 ? { ask: FAIR, why: 'biasa' } : { ask: MOST, why: 'mobil' };
  if (r < 0.55) return { ask: r < 0.2 ? 2000 : r < 0.38 ? 3000 : FAIR, why: 'biasa' };
  return { ask: r < 0.72 ? 8000 : MOST, why: ['upacara', 'penuh', 'tamu'][Math.floor(dice() * 3)] };
}
const one = (list, dice) => list[Math.min(list.length - 1, Math.floor(dice() * list.length))];

export class Parking {
  constructor(city, dice = Math.random) { Object.assign(this, { city, story: city.story, dice, now: null, was: null, paid: new Map(), said: null, back: null }); }

  get eco() { return this.story.bazaar.eco; }
  get s() { return (this.city.s.park ||= parkOf()); }
  get clock() { return this.eco.s.clock; }
  reset() { for (const o of [this.now, this.back]) if (o) o.p.to = null; this.now = this.back = this.was = this.said = null; this.paid.clear(); }
  /// Whoever minds the row at (x, z), or null.
  minder(x, z) { let best = null, near = REACH; for (const p of this.story.streetlife?.about || []) if (p.post.kind === 'minder') { const d = Math.hypot(p.home.x - x, p.home.z - z); if (d < near) { near = d; best = p; } } return best; }
  says(text, long = 0) { const p = this.now?.p || this.last; if (p) this.said = { text, p, until: this.story.now + (long || 1600 + text.length * 46) }; }

  /// One has just got off `v`: whoever minds the row sets off.
  parked(v) {
    const st = this.story, { m } = v; if (m.down || !MINDED.has(m.type) || st.roam?.swims) return false; const p = this.minder(m.x, m.z); if (!p) return false; const key = p.post.x + ':' + p.post.z;
    const lot = p.post.lot && st.w.lots?.find(l => l.id === p.post.lot); if (lot?.gates.length) return false;          // there one pays at the barrier (lots.js)
    if (this.now) this.over(); if (this.paid.get(key) > this.clock) { this.last = p; this.says(AGAIN); return false; }
    const t = lot ? { ask: (lot.rate || {})[m.type] || FAIR, why: 'sign', neat: straight(lot, m) } : terms({ car: m.type !== 'scooter', evening: st.sky === 'evening' || st.sky === 'golden', friend: (st.bonds?.regard?.(p.npc.id) || 0) > 30, ...this.s }, this.dice);
    this.back = null; this.now = { p, v, key, ...t, since: st.now, left: PATIENT, tries: 0, state: 'comes' }; p.to = { who: st.s, near: 1.3 }; this.says(one(CALLS, this.dice)); st.sound?.play?.('whistle'); return true;
  }
  /// Settled, one way or the other: they go back to their place, once the note has changed hands.
  over(wait = 0) { const n = this.now; if (!n) return; this.last = n.p; this.now = null; if (wait) this.back = { p: n.p, at: this.story.now + wait }; else n.p.to = { home: true, near: 0.05 }; }

  offer() { const n = this.now, { s } = this.story; if (!n || this.story.drive?.riding) return null; const d = Math.hypot(n.p.at.x - s.x, n.p.at.z - s.z); return d < 2.3 ? { id: 'park', d: 0.18 + d * 0.05, label: 'Talk to the pecalang' } : null; }
  begin() {
    const n = this.now, st = this.story; if (!n) return; st.heading = Math.atan2(n.p.at.x - st.s.x, -(n.p.at.z - st.s.z)); const r = REASONS[n.why], x = rp(n.ask);
    this.tell(n.asked ? `${x}, Kak. I’m still here.` : r ? n.ask === MOST ? one(r.says, this.dice) : `${one(r.says, this.dice)} …Eight, because you smiled.` : (n.why === 'sign' ? n.neat ? one(SIGNED, this.dice) : CROOKED : n.why === 'teman' ? FRIEND : one(SMALL, this.dice)).replace('{x}', x)); n.asked = true;
  }
  tell(text) {
    const n = this.now, st = this.story, r = REASONS[n.why], keep = go => () => { go(); return KEEP; }, wrong = Object.keys(REASONS).filter(k => k !== n.why && !REASONS[k].fair && (k !== 'mobil' || n.why === 'mobil'));
    n.order ||= r ? [n.why, ...wrong.slice(0, r.fair ? 0 : 2)].map(k => [this.dice(), k]).sort((a, b) => a[0] - b[0]).map(([, k]) => k) : [];
    st.render({ till: true, name: 'The pecalang', role: 'Minds the parking' }, { clear: true, text, choices: [
      ...(r?.fair ? [] : [{ label: `Here you are: ${rp(n.ask)}`, go: keep(() => this.pays(n.ask, n.ask >= MOST && n.why !== 'sign')) }]),
      ...(n.tries < 2 ? n.order.map(k => ({ label: REASONS[k].fits, go: keep(() => this.argues(k)) })) : []),
      { label: 'I’ll pay on my way out', go: keep(() => { st.close(); this.says(LATER); this.waits(); }) },
      { label: 'I’m not paying for that', go: keep(() => { st.close(); this.says(REFUSED); this.leaves(-3); }) }] });
  }
  /// The answer that takes their reason seriously, or one meant for another.
  argues(k) {
    const n = this.now, r = REASONS[n.why]; if (k === n.why) { this.pays(r.fair ? MOST : FAIR, false, r.yes); return; }
    n.tries++; n.order = n.order.filter(o => o !== k); if (n.tries === 1 && n.ask === MOST) n.ask = 8000; this.tell(one(MISSES, this.dice).replace('{x}', rp(n.ask)));
  }
  pays(sum, easy, words = '') {
    const st = this.story, n = this.now, talked = !!words && !REASONS[n.why].fair; if (!this.eco.pay(sum, 'The pecalang', 'vehicle', 'Parking')) { st.close(); this.city.stores.short(sum); return false; }
    this.paid.set(n.key, this.clock + LASTS); st.close(); st.handover?.begin(n.p, { gives: 'hold_note' }); st.bazaar.after(); this.says(words || one(DONE, this.dice)); let by = [];
    if (easy) { this.s.easy = digit(this.s.easy + 1); by = st.gain?.({ pawongan: -2 }) || []; st.toast(['Word gets round: this one pays whatever is asked', ...by].join(' · '), 3600); }
    else if (talked || n.why === 'lupa') { if (n.why === 'lupa') this.s.owed = 0; by = st.gain?.({ pawongan: 1 }) || []; st.bonds?.touch(n.p.npc.id, talked ? 'charm' : 'sorry'); st.toast([talked ? 'Five thousand, and a grin' : 'Nothing owed any more', ...by].join(' · '), 3000); } else st.bonds?.touch(n.p.npc.id, n.neat ? 'charm' : 'buy');
    this.over(3600); st.save?.(); return true;
  }
  /// Back to their place: it can still be paid there.
  waits() { const n = this.now; if (n) { n.state = 'waits'; n.p.to = { home: true, near: 0.05 }; } }
  /// Gone without paying, or refused to.
  leaves(cost = -2) { const st = this.story; this.s.owed = digit(this.s.owed + 1); const by = st.gain?.({ pawongan: cost }) || []; st.toast(['The pecalang will remember your scooter', ...by].join(' · '), 3400); this.over(); st.save?.(); }

  step(dt) {
    const st = this.story, on = st.drive?.riding || null, n = this.now; if (this.was && !on && !st.drive?.moment) this.parked(this.was); if (!st.drive?.moment) this.was = on; if (this.said && st.now > this.said.until) this.said = null; if (this.back && st.now > this.back.at) { this.back.p.to = { home: true, near: 0.05 }; this.back = null; }
    if (!n || n !== this.now) return !!(this.now || this.back); if (!(st.streetlife?.about || []).includes(n.p)) { this.now = null; n.p.to = null; return false; }
    if (on === n.v) { const far = Math.hypot(on.m.x - n.p.home.x, on.m.z - n.p.home.z); if (far > LEAVES) { if (st.now - n.since < SOON * 1000 + 6000) { this.says(FREED); this.over(); } else this.leaves(); } else if (!n.called && st.now - n.since > SOON * 1000) { n.called = true; this.says('Kak! Kak! The parking!'); st.sound?.play?.('whistle'); } return true; }
    if (n.state === 'comes' && !(st.talking?.name === 'The pecalang')) { n.left -= dt; if (n.left <= 0) { this.says(LATER); this.waits(); } }
    return true;
  }
  voice() { const v = this.said; return v ? { text: v.text, x: v.p.at.x, z: v.p.at.z } : null; }
  camera() { const n = this.now, st = this.story, p = n?.p; return p && st.talking?.name === 'The pecalang' && Math.hypot(p.at.x - st.s.x, p.at.z - st.s.z) < 4 ? across(st, n, [st.s.x, st.s.z], [p.at.x, p.at.z]) : null; }
}
