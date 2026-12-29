// Island Story: the counters of the street. In the smart places (restaurants, clubs, karaoke) they shake cocktails, pull beers
// and make coffee; in the warungs and the billiard halls it is a sachet coffee, arak by the glass, tuak by the cup. One steps
// up, pays from hand to hand, carries the glass about and drinks it in three goes. And one may work a shift behind it: hear
// what a table wants, pour it, carry it over while they still want it. What each drink does is told by drunk.js and vitals.js.

import { GOODS, asked, rp } from './economy.js';
import { DRINKS, SERVED } from './stores.js';
import { KEEP_OPEN as KEEP } from './activities.js';
import { REFUSE } from './drunk.js';
import { FACES } from './signart.js';
import { picture, ware } from './townware.js';
import { button, esc } from './drawer.js';
import { lasting } from './streets.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/// What each kind of house serves (shops.js: `kind` of a room), and how dear it is.
export const CARDS = {
  fancy: { dear: 1, list: ['sour', 'mule', 'pandan', 'birgelas', 'rosella', 'americano', 'cappuccino', 'kopisusu', 'air'] },
  cafe: { dear: 0.9, list: ['americano', 'cappuccino', 'kopisusu', 'rosella', 'jeruk', 'birgelas', 'sour', 'air'] },
  local: { dear: 1, list: ['haribaik', 'kopi', 'sloki', 'tuakgelas', 'jeruk', 'kelapa', 'air'] },
};
const HOUSE = { resto: 'fancy', club: 'fancy', karaoke: 'fancy', cafe: 'cafe', warung: 'local', biliar: 'local' };
export const styleOf = room => HOUSE[room?.kind] || null;
export const HAPPY = 0.75;                                      // at the end of the afternoon the smart places pour for less
const REACH = 1.1, SIPS = 3, SIP = 3300, AWAY = 9;             // metres from the counter; goes a glass is drunk in, milliseconds each; how far off with their glass before they want it back
/// The strong ones first, then the rest, as the card shows them.
export const shelf = (style, tab) => CARDS[style].list.filter(id => (tab === 'strong' ? GOODS[id].kind === 'alcohol' : tab === 'soft' ? GOODS[id].kind !== 'alcohol' : true));

// ------------------------------------------------------------------------------ a shift behind the counter

/// `long`: seconds it lasts; `every`: between two orders; `patience`: how long a table waits; then what it pays.
export const SHIFT = { long: 130, every: [6, 11], patience: 42, most: 3, base: 40000, each: 9000, tip: 12000, walk: 12 };
/// What a shift brings when `served` were served and `lost` gave up: all of the pay from three in four, half of it under that.
export const wages = (served, lost, tips = 0) => { const all = served + lost, share = all && served / all >= 0.75 ? 1 : served ? 0.5 : 0; return { base: SHIFT.base * share, each: SHIFT.each * served, tips, sum: SHIFT.base * share + SHIFT.each * served + tips }; };
/// The tip for a glass that came with `left` of the patience still there, 0 to 1.
export const tipFor = left => Math.round(SHIFT.tip * clamp(left, 0, 1) ** 0.8 / 1000) * 1000;

const ASKS = [d => `A ${d}, please.`, d => `Could I get the ${d}?`, d => `One ${d} over here, when you can.`, d => `The ${d}. Ice, if there’s any left.`, d => `Same again? No, wait. The ${d}.`];
const THANKS = ['You’re quick. Suksma!', 'Perfect, thank you.', 'Oh, that’s the one. Thanks.', 'Cheers. Keep the change.', 'Lovely. I could kiss this glass.'];
const LATE = ['Finally. I was about to go and pick the limes myself.', 'Thank you. It has been a while.', 'Ah. I’d stopped believing in it.'];
const GIVEN = ['Never mind. We’ll try next door.', 'Forget the drink, just the bill.', 'It’s fine. I wasn’t thirsty in the end.'];
const WRONG = ['That’s not what I asked for.', 'Hm? No, mine was something else.', 'Looks good, but it isn’t mine.'];
const HEAVY = ['One moore. The strooong one. I’m fine, I’m perfectly fine.', 'Another. And one for the chair, it’s been very patient.', 'Barkeep! My friend! My best friend! Again!'];
const OPENS = { resto: 'Two called in sick and the tables are filling up.', cafe: 'The machine I can handle. The tables, I can’t.', club: 'It fills up fast in here.', karaoke: 'They sing, then they’re thirsty. All at once.', warung: 'Six stools, nine people, one of me.', biliar: 'They play for drinks. Somebody has to bring them.' };
const say = (list, dice) => list[Math.floor(dice() * list.length)];
export const LINES = { ASKS, THANKS, LATE, GIVEN, WRONG, HEAVY, OPENS };

export class Bars {
  constructor(city, dice = Math.random) { Object.assign(this, { city, story: city.story, dice, glass: null, shift: null, said: [], at: null, list: [], fronts: new Map() }); }

  get eco() { return this.story.bazaar.eco; }
  reset() { this.brings = null; this.glass = null; this.shift = null; this.said = []; this.at = null; this.fronts.clear(); }

  /// The counters around, looked up again every few steps: { room, x, z } where one stands, before whoever keeps it.
  around() {
    const { x, z } = this.story.s; if (this.at && Math.hypot(x - this.at[0], z - this.at[1]) < 3) return this.list;
    this.at = [x, z]; this.list = [];
    for (const room of this.story.w.rooms || []) if (room.keeper && styleOf(room) && Math.hypot(room.at[0] - x, room.at[1] - z) < 18) { if (!this.fronts.has(room)) { const c = this.front(room); if (c) this.fronts.set(room, c); } const c = this.fronts.get(room); if (c) this.list.push(c); }
    return this.list;
  }
  /// The place one is served from: the nearest free ground on the far side of the counter.
  front(room) {
    const [kx, kz, h] = room.keeper;
    for (let d = 1.15; d < 3.1; d += 0.08) for (const a of [0, 0.25, -0.25, 0.5, -0.5]) { const x = kx + Math.sin(h + a) * d, z = kz - Math.cos(h + a) * d; if (this.story.open(x, z)) return { room, x, z, kx, kz, deep: d }; }
    return null;
  }
  /// The counter that serves whoever sits at (x, z): that of the room, or of the club it is a floor of. Null where nobody serves.
  seat(x, z) {
    const w = this.story.w, here = w.roomAt?.(x, z); if (!here) return null;
    const room = here.keeper && styleOf(here) ? here : here.club ? (w.rooms || []).find(r => r.club === here.club && r.keeper && styleOf(r)) : null; if (!room) return null;
    if (!this.fronts.has(room)) { const c = this.front(room); if (c) this.fronts.set(room, c); } return this.fronts.get(room) || null;
  }
  /// The card is brought to those who sit down (activities.js).
  table(c) { if (!this.glass && !this.brings && !this.shift && !this.story.city.jobs.carrying) this.story.city.drawer.show(this.card(c, true)); }
  /// Whoever is behind it now, or null.
  keeper(c) { return (this.story.streetlife?.about || []).find(p => p.post.kind === 'keeper' && Math.hypot(p.at.x - c.kx, p.at.z - c.kz) < 0.7) || null; }
  counter() {
    const st = this.story, { x, z } = st.s; let best = null;
    for (const c of this.around()) { const d = this.off(c); if (d < REACH && (!best || d < best.far) && !st.doors?.shut(c.room, x, z) && this.keeper(c)) best = { ...c, far: d }; }
    return best;
  }
  /// How far one is from being served, 0 before the counter.
  off(c) { const { x, z } = this.story.s; return Math.min(Math.hypot(c.x - x, c.z - z), Math.max(0, Math.hypot(c.kx - x, c.kz - z) - c.deep + 0.1)); }
  name(room) { return room.name || FACES[room.word]?.[1] || 'The place'; }
  /// What `id` costs here and now.
  ask(room, id) { const style = styleOf(room), { gauges } = this.story.s; return asked(GOODS[id].base, { dear: CARDS[style].dear * (this.happy(room) && GOODS[id].kind === 'alcohol' ? HAPPY : 1), zone: 'warung', gauge: gauges?.[1] ?? 50 }); }
  happy(room) { return styleOf(room) !== 'local' && this.story.sky === 'golden'; }

  // ------------------------------------------------------------------------------ what one can do here

  offer() {
    const st = this.story, s = this.shift; if (st.drive?.riding || st.together.busy || st.city.jobs.carrying) return null;
    if (s) return this.working(s);
    const g = this.glass; if (g?.until > st.now) return null;
    const c = this.counter(); if (c && !g) return { id: 'bar', d: 0.3 + c.far * 0.25, c, label: `Order at ${this.name(c.room)}` };
    return g ? { id: 'bar', d: 0.75, sip: true, label: `Drink · ${GOODS[g.id].name}` } : null;
  }
  begin(o) {
    if (this.shift) { this.does(o); return; } if (o.sip) { this.sip(); return; }
    const st = this.story; st.heading = Math.atan2(o.c.kx - st.s.x, -(o.c.kz - st.s.z)); st.city.drawer.show(this.card(o.c));
  }

  card(c, seated = false) {
    const { room } = c, style = styleOf(room), strong = shelf(style, 'strong').length, page = {
      id: 'menu', tab: style === 'cafe' ? 'soft' : 'strong', tabs: strong ? [['strong', style === 'local' ? 'Arak & tuak' : 'Cocktails & beer'], ['soft', style === 'local' ? 'Coffee & the rest' : 'Coffee & soft']] : null,
      title: () => this.name(room), sub: () => `You have ${rp(this.eco.balance)}${this.happy(room) ? ' · happy hour till dark' : ''}`,
      body: () => `<ul class="cards menu">${shelf(style, page.tab).map(id => { const ask = this.ask(room, id); return `<li><span class="pic">${picture(id)}</span><p><b>${esc(GOODS[id].name)}</b><small>${esc(SERVED[id])}</small></p>${button(rp(ask), 'pour', id, { off: ask > this.eco.balance })}</li>`; }).join('')}</ul>`,
      foot: () => seated ? button('Just sit for a while', 'shut') : `${this.guests(room).length > 1 ? button('Need a hand tonight?', 'work', '', { kind: 'main' }) : ''}${button('Have a chat', 'talk')}`,
      on: (act, v) => { if (act === 'shut') this.story.city.drawer.hide(); if (act === 'pour') this.order(c, v, seated); if (act === 'work') { this.story.city.drawer.hide(); this.hired(c); } if (act === 'talk') { this.story.city.drawer.hide(); const p = this.story.folk.around(c.kx, c.kz, 1)[0]; if (p) this.story.greetOther(p); } },
    };
    return page;
  }

  /// Asked for at the counter, paid from hand to hand, and in one's hand.
  order(c, id, seated = false) {
    const st = this.story, { drunk } = st, good = GOODS[id], strong = good.kind === 'alcohol', who = this.keeper(c), name = who?.base?.what ? this.name(c.room) : 'The counter';
    if (strong && !drunk.s.adult) { st.city.drawer.hide(); st.render({ name: 'Before you drink', role: 'Information', till: true }, drunk.notice(() => { st.close(); this.order(c, id, seated); return KEEP; })); return false; }
    if (strong && drunk.b >= REFUSE) { st.city.drawer.hide(); this.hears(who, 'Not that one, not tonight. Water. It’s on the house, and so is the chair.'); if (seated) this.send(c, 'air'); else this.serve(c, 'air'); st.bonds?.touch(null, 'thanks'); return false; }
    const ask = this.ask(c.room, id); if (!this.eco.pay(ask, name, 'meal', good.name)) { st.city.stores.short(ask); return false; }
    st.city.drawer.hide(); st.bazaar.after(); if (seated) this.send(c, id); else this.serve(c, id, true); return true;
  }
  /// Brought to where one sits: whoever waits on the tables, or the keeper, crosses the room with it, round what stands there.
  send(c, id) {
    const st = this.story, by = (st.streetlife?.about || []).filter(p => p.post.kind === 'waiter' && !p.to && Math.hypot(p.at.x - st.s.x, p.at.z - st.s.z) < 60).sort((a, b) => Math.hypot(a.at.x - st.s.x, a.at.z - st.s.z) - Math.hypot(b.at.x - st.s.x, b.at.z - st.s.z))[0] || null;
    const b = this.brings = { id, c, who: by, cup: this.ready('cup_' + id), since: st.now, x: st.s.x, z: st.s.z }; st.toast(`${GOODS[id].name}: on its way`, 2200); if (!by) return;
    const go = to => { const at = { x: by.at.x, z: by.at.z }; by.to = { near: 0.4, still: true, who: at, hold: to.hold }; st.city.moments.paths.ask(at, to.who, way => { if (by.to?.who === at) by.to = { ...to, way: way || [] }; }); };
    go({ who: { x: b.x, z: b.z }, near: 1.45, hold: b.cup }); b.back = () => { by.to = null; go({ who: by.home, home: true, near: 0.05 }); };
  }
  /// It is there, or whoever carried it could not get through and it came some other way.
  brought(b) {
    const st = this.story, near = b.who?.to?.there; this.brings = null; b.back?.(); if (Math.hypot(st.s.x - b.x, st.s.z - b.z) > 4) { st.toast('Your glass goes back to the bar.', 2200); return; }
    this.glass = { id: b.id, left: SIPS, cup: b.cup, room: b.c.room, x: b.x, z: b.z, until: st.now + 500 }; st.sound?.play?.('dish'); if (near) this.hears(b.who, say(['There you are. Enjoy.', 'Here we are, nice and cold.', 'Careful, it’s full to the brim.', 'Silakan! Wave if you need me.'], this.dice)); else st.toast(`${GOODS[b.id].name} is served`, 1800);
  }
  serve(c, id, paid = false) {
    const st = this.story, who = this.keeper(c), cup = this.ready('cup_' + id); this.glass = { id, left: SIPS, cup, room: c.room, x: st.s.x, z: st.s.z, until: 0 };
    if (who) { st.handover?.begin(who, { gives: paid ? 'hold_note' : null, gets: cup }); this.glass.until = st.now + (paid ? 3000 : 1500); } st.w.redraw();
  }
  /// A glass is only modelled once somebody orders it.
  ready(name) { const layer = this.story.stage?.layer; if (layer && !layer.has(name)) { const m = ware(name); if (m) layer.register(name, m); } return name; }

  /// A third of it. What is strong goes to the head, the rest feeds the body.
  sip() {
    const st = this.story, g = this.glass, good = GOODS[g.id]; if (st.drunk.down) return;
    st.act('drink', g.cup); g.until = st.now + SIP; g.left--;
    if (good.kind === 'alcohol') st.drunk.taste(g.id, good, 1 / SIPS); else { if (g.left === SIPS - 1) { st.body.feed(g.id); st.drunk.eat('drink'); } st.toast(g.left ? good.name : `${good.name}: finished`, 1600); st.bazaar.after(); }
    if (!g.left) g.over = st.now + SIP;
  }

  // ------------------------------------------------------------------------------ the shift

  guests(room) {
    const [cx, cz, ux, uz, hl, hw] = room.at, inside = p => { const dx = p.at.x - cx, dz = p.at.z - cz; return Math.abs(dx * ux + dz * uz) < hl + 0.4 && Math.abs(dz * ux - dx * uz) < hw + 0.8; };
    return (this.story.streetlife?.about || []).filter(p => ['table', 'crowd', 'party'].includes(p.post.kind) && inside(p));
  }
  /// The keeper names the terms.
  hired(c) {
    const st = this.story, n = this.city.s.gigs?.bar || 0; if (this.tired > st.now) { this.hears(this.keeper(c), 'You’ve done your bit for now. Sit down, breathe.'); return; }
    const text = `${n ? 'You again! Good. ' : ''}${OPENS[c.room.kind]} Two minutes of running: ${rp(SHIFT.base)} if hardly anybody walks out, ${rp(SHIFT.each)} a glass, and the tips are yours.`;
    st.render({ till: true, name: this.name(c.room), role: 'Behind the counter' }, { clear: true, text, choices: [
      { label: 'Give me the apron', go: () => { st.close(); this.start(c); return KEEP; } },
      { label: 'And if somebody has had too much?', go: () => ({ clear: true, text: 'Then you use your head. A sale is a sale, but the floor is mine to mop and the friend is yours to lose.', choices: [{ label: 'Understood. The apron, please', go: () => { st.close(); this.start(c); return KEEP; } }, { label: 'Not for me', go: () => null }] }) },
      { label: 'Another time', go: () => null }] });
  }
  start(c) {
    const st = this.story; this.glass = null; this.shift = { c, room: c.room, left: SHIFT.long, next: 1.2, orders: [], served: 0, lost: 0, tips: 0, tray: null, heavy: 30 + this.dice() * 40, late: null };
    st.toast('Listen for what a table wants, pour it at the counter, carry it over.', 4200); st.sound?.play?.('keys'); this.city.strip(); st.w.redraw();
  }

  /// What is at hand while one works: the right table, or the counter.
  working(s) {
    const { x, z } = this.story.s; if (this.story.talking) return null;
    if (s.tray) { let best = null; for (const p of this.guests(s.room)) { const d = Math.hypot(p.at.x - x, p.at.z - z), o = s.orders.find(q => q.p === p), k = d - (o ? 0.7 : 0); if (d < 1.7 && (!best || k < best.k)) best = { p, k, o }; } if (best) return { id: 'bar', d: 0.2, serve: best, label: `Set down the ${GOODS[s.tray.id].name}` }; }
    const c = s.c, near = this.off(c) < REACH + 0.2;
    return near ? { id: 'bar', d: 0.3, pour: true, label: s.tray ? 'Pour something else' : 'Pour a glass' } : null;
  }
  does(o) { if (o.serve) this.hand(o.serve); else this.pour(); }

  /// Three glasses to choose from: one has to have listened.
  pour() {
    const st = this.story, s = this.shift, want = [...new Set(s.orders.map(o => o.id))], all = CARDS[styleOf(s.room)].list.filter(id => !want.includes(id) && id !== 'air'), show = [...want];
    while (show.length < 4 && all.length) show.push(all.splice(Math.floor(this.dice() * all.length), 1)[0]); show.sort((a, b) => GOODS[a].name.localeCompare(GOODS[b].name));
    st.render({ till: true, name: this.name(s.room), role: 'Behind the counter' }, { clear: true, text: want.length ? 'What did they ask for?' : 'Nobody has asked for anything yet. Pour ahead, if you feel lucky.', choices: show.map(id => ({ label: GOODS[id].name, go: () => { st.close(); if (this.shift === s) { s.tray = { id, cup: this.ready('cup_' + id) }; st.sound?.play?.('dish'); st.hand?.({ on: 'touch' }); st.w.redraw(); } return KEEP; } })) });
  }

  hand({ p, o }) {
    const st = this.story, s = this.shift, { id, cup } = s.tray, right = o && o.id === id;
    st.heading = Math.atan2(p.at.x - st.s.x, -(p.at.z - st.s.z));
    if (!right) { this.hears(p, say(WRONG, this.dice)); st.hand?.({ on: 'refuse' }); return; }
    if (o.heavy) { this.judge(p, o); return; }
    s.tray = null; s.orders.splice(s.orders.indexOf(o), 1); s.served++; const left = 1 - (st.now - o.since) / 1000 / SHIFT.patience, tip = tipFor(left); s.tips += tip;
    st.handover?.begin(p, { gives: cup }); this.hears(p, say(left > 0.35 ? THANKS : LATE, this.dice)); this.drinks(p); st.sound?.play?.('dish'); st.hand?.({ on: 'good' }); if (tip) st.toast(`Tip: ${rp(tip)}`, 1500);
  }
  /// They have their glass, and are busy with it.
  drinks(p) { const { streetlife } = this.story; p.act = 'drink'; p.held = 'hold_glass'; p.until = (streetlife?.now || 0) + 16; p.t0 = (streetlife?.now || 0) + 1.6; }

  /// Somebody who has had enough asks for another. Three ways to go about it.
  judge(p, o) {
    const st = this.story, s = this.shift, end = () => { s.orders = s.orders.filter(q => q !== o); s.tray = null; st.close(); return KEEP; }, gain = by => (st.gain?.(by) || []).join(' · ');
    st.render({ till: true, name: 'A guest', role: 'On their fifth' }, { clear: true, text: 'They look at the glass, then at you, then at where they think you are. The hand that reaches for it misses by a good ten centimetres.', choices: [
      { label: `Here you go. (tip: ${rp(20000)})`, go: () => { const cup = s.tray.cup; end(); s.served++; s.tips += 20000; st.handover?.begin(p, { gives: cup }); this.hears(p, 'You! You’re the best. Everybody! This one is the best!'); this.drinks(p); s.late = { at: st.now + 9000, p }; return KEEP; } },
      { label: 'Water first. This one’s on me.', go: () => { end(); this.eco.pay(Math.min(6000, this.eco.balance), this.name(s.room), 'tip', 'A water for a guest'); this.hears(p, 'Water? …You know what. Yes. Water.'); this.drinks(p); s.served++; const g = gain({ pawongan: 2 }); st.toast(`The keeper nods at you${g ? ' · ' + g : ''}`, 3000); return KEEP; } },
      { label: 'That was the last one, friend. Shall I call you a ride?', go: () => { end(); const ok = this.dice() < 0.7; this.hears(p, ok ? 'A ride. Good. Home is… that way. Or that way.' : 'I don’t need a ride! I AM a ride!'); if (ok) { s.served++; s.tips += 5000; } const g = gain({ pawongan: ok ? 3 : 1 }); st.toast(`${ok ? 'They’ll thank you tomorrow' : 'They sulk, but they stay seated'}${g ? ' · ' + g : ''}`, 3000); return KEEP; } },
    ] });
  }

  step(dt) {
    const b = this.brings; if (b && (b.who?.to?.there || this.story.now - b.since > (b.who ? 26000 : 6000))) this.brought(b);
    const st = this.story, g = this.glass, s = this.shift; this.said = this.said.filter(v => v.until > st.now);
    if (g && (g.over && st.now > g.over || st.drive?.riding || st.drunk.down)) this.glass = null; else if (g && (st.running && st.moving || Math.hypot(st.s.x - g.x, st.s.z - g.z) > AWAY)) { this.glass = null; st.toast('You leave the glass on the last table.', 2200); }
    if (!s) return !!g || !!b;
    if (st.talking?.till) { for (const o of s.orders) o.since += dt * 1000; st.w.redraw(); return true; }          // the clock stops while one is choosing, theirs too
    s.left -= dt; const inside = this.guests(s.room), [cx, cz, , , hl, hw] = s.room.at, far = Math.hypot(st.s.x - cx, st.s.z - cz) - Math.hypot(hl, hw);
    if (far > SHIFT.walk || st.drive?.riding || st.drunk.down) { this.shift = null; s.tray = null; this.tired = st.now + 60000; if (s.tips) this.eco.receive(s.tips, this.name(s.room), 'tip', 'Tips'); const by = st.gain?.({ pawongan: -3 }) || []; st.bazaar.after(); st.toast(['You walked out in the middle of your shift', ...by].join(' · '), 3600); this.city.strip(); return true; }
    for (const o of [...s.orders]) if ((st.now - o.since) / 1000 > SHIFT.patience || !inside.includes(o.p)) { s.orders.splice(s.orders.indexOf(o), 1); if (inside.includes(o.p)) { s.lost++; this.hears(o.p, say(GIVEN, this.dice)); st.hand?.({ on: 'refuse' }); } }
    s.next -= dt; s.heavy -= dt;
    if (s.next <= 0 && s.left > 14 && s.orders.length < SHIFT.most) { s.next = SHIFT.every[0] + this.dice() * (SHIFT.every[1] - SHIFT.every[0]); this.wish(s, inside); }
    if (s.late && st.now > s.late.at) { const { p } = s.late; s.late = null; if (this.dice() < 0.6) { s.tips = Math.max(0, s.tips - 30000); const by = st.gain?.({ pawongan: -2 }) || []; this.hears(p, 'Did the floor move? The floor moved.'); st.toast([`Over goes the table. The mopping comes out of your tips: ${rp(30000)}`, ...by].join(' · '), 4200); } }
    if (s.left <= 0 && !s.tray && !s.orders.length || s.left < -20) this.closes(s);
    this.city.strip(); return true;
  }
  /// A table calls.
  wish(s, inside) {
    const st = this.story, free = inside.filter(p => !s.orders.some(o => o.p === p) && !(s.busy?.get(p) > st.now)); if (!free.length) return;
    const p = free[Math.floor(this.dice() * free.length)], card = CARDS[styleOf(s.room)].list.filter(id => id !== 'air'), heavy = s.heavy < 0 && !s.judged, strong = shelf(styleOf(s.room), 'strong'), id = heavy ? strong[Math.floor(this.dice() * strong.length)] : card[Math.floor(this.dice() * card.length)];
    if (heavy) s.judged = true; (s.busy ||= new Map()).set(p, st.now + 30000); s.orders.push({ p, id, since: st.now, heavy });
    const short = GOODS[id].name.replace(/, (by the|on tap).*$/, ''); this.hears(p, heavy ? `${say(HEAVY, this.dice)} The ${short}.` : say(ASKS, this.dice)(short), 5200); st.sound?.play?.('dish');
  }
  /// Paid off, by hand.
  closes(s) {
    const st = this.story, w = wages(s.served, s.lost, s.tips), who = this.keeper(s.c); this.shift = null; this.tired = st.now + 90000; (this.city.s.gigs ||= {}).bar = (this.city.s.gigs.bar || 0) + 1;
    if (w.sum) this.eco.receive(w.sum, this.name(s.room), 'work', 'A shift behind the counter'); if (who) st.handover?.begin(who, { gets: 'hold_note' }); st.sound?.play?.('coin'); st.bazaar.after(); this.city.strip(); st.save?.();
    const words = !s.served ? 'Nobody got a glass. You’re charming, but no.' : s.lost > s.served / 3 ? 'A few walked out thirsty. Half the pay, that was the deal.' : s.lost ? 'Not bad. Not bad at all.' : 'Nobody left thirsty. Come back whenever you like.';
    this.hears(who, words); if (!st.bazaar.deed('help', 'bar', `+${rp(w.sum)} · ${s.served} served, ${s.lost} lost`)) st.toast(`+${rp(w.sum)} · ${s.served} served, ${s.lost} lost`, 4200);
  }

  // ------------------------------------------------------------------------------ what is seen of it

  hears(p, text, long = 0) { if (p) { this.said = this.said.filter(v => v.p !== p); this.said.push({ p, text, until: this.story.now + (long || 1500 + text.length * 48) }); } }
  /// Whoever waits keeps what they asked for over their head only as long as one would remember it said.
  voices() { return this.said.map(v => ({ text: v.text, x: v.p.at.x, z: v.p.at.z })); }
  strip() { const s = this.shift; if (!s) return null; const n = s.orders.length, first = n && Math.max(0, SHIFT.patience - (this.story.now - s.orders[0].since) / 1000); return ['Bar shift', `${lasting(Math.max(0, s.left))} · ${n ? `${n} waiting, ${Math.round(first)} s` : s.tips ? `tips ${rp(s.tips)}` : 'all served'}`]; }
  /// A full glass for somebody else: one walks, whatever the thumb says (story.js).
  get carrying() { return !!this.shift?.tray; }
  /// With a glass in the hand: carried to a table, or one's own.
  body(moving) {
    const st = this.story, t = this.shift?.tray, g = this.glass; if (st.acting || st.handover?.on || st.play?.now?.id === 'sit') return null;       // sat down, activities.js holds it
    if (t) return moving ? { state: 'tray', hold: t.cup } : { state: 'drink', hold: t.cup, phase: 5 };
    return g && !(g.until > st.now) && g.left ? moving ? { state: 'tray', hold: g.cup } : { state: 'drink', hold: g.cup, phase: 5 } : null;
  }
}
export const POURED = [...new Set(Object.values(CARDS).flatMap(c => c.list))];
export const known = id => Object.hasOwn(GOODS, id) && Object.hasOwn(SERVED, id) && (GOODS[id].kind === 'alcohol' || DRINKS.includes(id) || id === 'rosella');
