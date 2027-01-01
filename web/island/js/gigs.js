// Island Story: two ways of earning more than errands pay, for whoever keeps their word. A website for somebody who works from
// their laptop: how much of it, for how much, by when; then hours at a café table, a client who keeps thinking of one more
// thing, and the choice between testing it and sending it. And a scooter to sell for the garage, or one's own: ride it to
// whoever wants one, say what is wrong with it or don't, and hold one's price. The third, a shift at a bar, is bars.js.

import { rp } from './economy.js';
import { MOTORS, PAINTS } from './stores.js';
import { KEEP_OPEN as KEEP } from './activities.js';
import { HAPPY } from './bars.js';
import { cost } from './damage.js';
import { across, aside, shoulder } from './handover.js';
import { machine } from './drive.js';
import { fit } from './riding.js';
import { gait } from './characters.js';
import { button, esc } from './drawer.js';
import { lasting, metres } from './streets.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), round = v => Math.round(v / 5000) * 5000, hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
export const LAPTOP = 'hold_laptop';

// ------------------------------------------------------------------------------ the website

/// What one can agree to make: `units` of work, and what it goes for.
export const SCOPES = [
  { id: 'page', units: 3, list: 180000, say: 'One good page: photos, prices, a map' },
  { id: 'booking', units: 5, list: 320000, say: 'A site people can book on' },
  { id: 'app', units: 8, list: 520000, say: 'A small app, for their phones' },
];
export const CLIENTS = [
  { id: 'solveig', name: 'Solveig', does: 'repairs surfboards and answers messages at three in the morning', me: 'I repair surfboards. I also answer messages at three in the morning, sorry about that.', wants: 'People find me by accident. I would like them to find me on purpose.', creep: 'It’s lovely. Could it also have a dark mode? And a counter of all the boards I’ve saved? And my dog?' },
  { id: 'mateus', name: 'Mateus', does: 'teaches breathing to people who already breathe', me: 'I teach breathing. To people who already breathe. It’s harder than it sounds.', wants: 'My bookings are on eleven paper napkins. One of them got wet.', creep: 'I showed my mother. She asks if it can play music. By itself. As soon as it opens.' },
  { id: 'anouk', name: 'Anouk', does: 'rents out three bicycles and has plans for a fourth', me: 'I rent out bicycles. Three of them. I have plans for a fourth.', wants: 'Everyone asks me the price. I would like a place that says the price.', creep: 'Small thing! Tiny! What if it were also in Dutch, French and, well, whale?' },
];
/// Seconds a unit of work takes at one's best; the time one has, asked for by tonight or without hurry.
export const UNIT = 6, HURRY = { tight: { a: 60, unit: 11, pays: 1.25 }, calm: { a: 240, unit: 32, pays: 1 } };
export const due = (units, how) => HURRY[how].a + HURRY[how].unit * units;
/// How long a unit takes for somebody that tired and that drunk; and how likely it leaves something broken behind.
export const pace = ({ tired = 0, drunk = 0 } = {}) => UNIT * (0.9 + 0.5 * clamp(tired / 100, 0, 1) + 0.6 * clamp(drunk / 60, 0, 1));
export const slips = ({ tired = 0, drunk = 0 } = {}) => clamp(0.1 + 0.22 * clamp((tired - 40) / 60, 0, 1) + 0.6 * clamp(drunk / 60, 0, 1), 0, 0.9);
/// Whether they pay `amount` for what goes for `list`: { yes } or { yes: false, counter }. `trust` from -0.2 to 0.3.
export function bid(list, amount, { trust = 0, dice = Math.random } = {}) {
  const r = amount / list, yes = dice() < clamp(1.75 - 1.1 * r + trust, 0, 1);
  return yes ? { yes } : { yes, counter: round(Math.max(list * 0.75, list * (0.75 + Math.min(r, 1.1)) / 2)) };
}
/// What is paid in the end. Late costs a quarter; every fault left in it a tenth, up to three.
export function settled({ fee, bonus = 0, late = false, bugs = 0 }) { return round(fee * (late ? 0.75 : 1) * (1 - 0.1 * Math.min(3, bugs)) + (late ? 0 : bonus)); }

/// A site under way, as it is saved: anything odd in it and there is none.
export function siteOf(raw) {
  const o = raw && typeof raw === 'object' ? raw : null, n = v => Number.isFinite(v) && v >= 0; if (!o || !CLIENTS.some(c => c.id === o.who) || !SCOPES.some(s => s.id === o.scope)) return null;
  return n(o.fee) && o.fee <= 1e6 && n(o.bonus) && o.bonus <= 1e6 && n(o.due) && n(o.done) && n(o.units) && o.units >= 1 && o.units <= 14 ? { who: o.who, scope: o.scope, fee: Math.trunc(o.fee), bonus: Math.trunc(o.bonus), due: o.due, units: Math.trunc(o.units), done: Math.min(o.done, Math.trunc(o.units)), bugs: clamp(Math.trunc(o.bugs) || 0, 0, 14), asked: !!o.asked } : null;
}
export function gigsOf(raw) { const o = raw && typeof raw === 'object' ? raw : {}, n = v => (Number.isFinite(v) && v > 0 ? Math.trunc(v) : 0), now = siteOf(o.now); return { bar: n(o.bar), site: n(o.site), moto: n(o.moto), ...(now ? { now } : {}) }; }

// ------------------------------------------------------------------------------ the scooter

const hers = { body: 'woman', skin: 'deep', hair: 'bun', hairColor: '#241b16', topKind: 'kebaya', top: '#c9695a', bottomKind: 'sarong', bottom: '#4a3a5c', accent: '#e8b923', trade: '' };
export const BUYERS = [
  { id: 'wirya', name: 'Pak Wirya', role: 'Grows rice and opinions', needs: 'It has to carry two sacks of rice and my wife. Not always in that order.', patience: 5, sharp: 0.7, tone: { skin: 'deep', hair: 'short', hairColor: '#8d8a86', topKind: 'shirt', top: '#8fa27a', bottomKind: 'trousers', bottom: '#3d3a34', accent: '#d9c39a', trade: '' } },
  { id: 'lastri', name: 'Bu Lastri', role: 'Sells cakes door to door', needs: 'I climb that hill forty times a day with the cakes on my head. My neck has had enough.', patience: 4, sharp: 0.45, tone: hers },
  { id: 'angga', name: 'Angga', role: 'First job, first scooter', needs: 'I start at the hotel on Monday. It’s eleven kilometres. My uncle says I could also run.', patience: 4, sharp: 0.25, tone: { skin: 'medium', hair: 'short', hairColor: '#120d0a', topKind: 'shirt', top: '#e9e4d8', bottomKind: 'trousers', bottom: '#22303d', accent: '#17b3b8', trade: '' } },
];
export const WAITS = 480, FIX = 40000, FAULT = 90000;           // seconds a buyer waits; mending the brake; what it takes off the price
/// What a used one is worth, in rupiah: its make, less what it would cost to put right.
export const worth = (look, { hurt = null, fault = false } = {}) => Math.max(200000, round(MOTORS[look] * 0.82 - cost(hurt, true) * 1000 - (fault ? FAULT : 0)));

/// One's side of the bargain. What one says moves their offer; said twice it only tries their patience, and somebody who knows
/// scooters catches a tall story. `say(kind)`: 'firm', 'true', 'bluff', 'honest'. Answers { state, offer, patience, caught, again }.
export function bargain(value, { patience = 4, sharp = 0.5, dice = Math.random } = {}) {
  const b = { offer: round(value * 0.76), top: round(value * (1.04 + 0.1 * dice())), patience, state: 'open', said: new Set() };
  b.say = kind => {
    const again = b.said.has(kind) && kind !== 'firm'; b.said.add(kind); let up = 0, caught = false;
    if (b.state !== 'open') return { state: b.state, offer: b.offer, patience: b.patience, caught, again };
    if (again) b.patience--; else if (kind === 'firm') { up = 0.07 * clamp(b.patience / patience, 0.3, 1); b.patience--; } else if (kind === 'true') up = 0.06; else if (kind === 'honest') { up = -0.05; b.patience += 2; b.top = round(b.top * 0.98); }
    else { caught = dice() < sharp; up = caught ? -0.08 : 0.1; if (caught) b.patience -= 2; }
    b.offer = round(clamp(b.offer + value * up, value * 0.5, b.top)); if (b.patience <= 0) b.state = 'over';
    return { state: b.state, offer: b.offer, patience: b.patience, caught, again };
  };
  return b;
}

const STANDS = 3400, WALKS = 1.35;                              // milliseconds the hands take; metres a second, over to what one has just bought
const say = (list, dice) => list[Math.floor(dice() * list.length)];
export const TALK = {
  firm: ['Hm. You don’t blink much, do you. {x}.', 'My cousin sold his for less. But my cousin is an idiot. {x}.', 'You’re taking rice out of somebody’s mouth. Mine. {x}.'],
  true: ['Started first time. All right, that’s worth something. {x}.', 'No scratches. Did you ever ride it? {x}, then.', 'My uncle would like the sound of it. {x}.'],
  bluff: ['To the temple and back? Then it’s practically blessed. {x}.', 'Only on Sundays! Listen to that. {x}.'],
  caught: ['On Sundays. With that much dust under the seat? Try another one. {x}.', 'One owner. And who are the two names on the paper? {x}, and I’m counting the wheels.'],
  honest: ['…You’re telling me yourself? People don’t. {x}, because it needs mending, and thank you.', 'The brake. Good that you say so, my knees thank you. {x}.'],
  again: ['You said that already. I heard it the first time too.', 'Yes. Yes. You mentioned it.'],
  over: ['No. My feet are free, and they start every morning. Selamat jalan.', 'I’ll wait for my cousin’s. Thank you for the afternoon.'],
};

export class Gigs {
  constructor(city, dice = Math.random) { Object.assign(this, { city, story: city.story, dice, sale: null, work: null, later: null, view: null, room: null }); }

  get eco() { return this.story.bazaar.eco; }
  get s() { return (this.city.s.gigs ||= gigsOf()); }
  get site() { return this.s.now || null; }
  get clock() { return this.eco.s.clock; }
  get client() { return CLIENTS.find(c => c.id === this.site?.who) || CLIENTS[this.s.site % CLIENTS.length]; }
  reset() { this.drop(); this.later = this.last = this.work = this.view = this.seats = null; }
  tell(name, role, text, choices) { this.story.render({ till: true, name, role }, { clear: true, text, choices: choices.map(([label, go]) => ({ label, go: () => { const r = go(); return r === undefined ? KEEP : r; } })) }); }
  shut() { this.story.close(); return KEEP; }

  // ---------------------------------------------------------------------------- the website: agreeing on it

  meet() {
    const c = this.client; if (this.site) { this.shut(); this.story.toast(`One client at a time: ${c.name} is waiting for theirs.`, 2800); return KEEP; }
    const good = this.story.talents?.of('fee') ?? 1;
    this.tell(c.name, 'On their laptop', `I’m ${c.name}. ${c.me} ${c.wants} What could you make me?`, [...SCOPES.map(s => [s.say, () => this.price(good > 1 ? { ...s, list: round(s.list * good) } : s)]), ['Nothing right now, sorry', () => null]]); return KEEP;
  }
  price(scope, trust = 0, shown = false, text = '') {
    const c = this.client, low = round(scope.list * 0.75), high = round(scope.list * 1.25), done = this.s.site;
    const ask = amount => { const r = bid(scope.list, amount, { trust, dice: this.dice }); if (r.yes) return this.when(scope, amount); this.tell(c.name, 'On their laptop', `${rp(amount)}? I sell ${c.id === 'anouk' ? 'bicycles' : c.id === 'mateus' ? 'air' : 'glue and patience'}, not land. ${rp(r.counter)}. That’s my real number.`, [[`${rp(r.counter)} it is`, () => this.when(scope, r.counter)], ['Then find somebody cheaper', () => null]]); };
    this.tell(c.name, 'On their laptop', text || `Good. I was thinking of ${rp(low)}. I think that a lot.`, [
      [`${rp(low)} is fine`, () => this.when(scope, low)], [`It’s ${rp(scope.list)}, for that much work`, () => ask(scope.list)], [`${rp(high)}, and you’ll never think about it again`, () => ask(high)],
      ...(shown ? [] : [[done ? 'Look: this is the last one I made' : 'I’ve made dozens of these', () => { const ok = done || this.dice() < 0.5; this.price(scope, ok ? 0.25 : -0.2, true, ok ? `Oh, that’s pretty. It even moves when I move. So. ${rp(low)}, or are we going to talk?` : `Dozens! Send me one. …Any one. …I see. ${rp(low)}, then.`); }]])]);
  }
  when(scope, fee) {
    const c = this.client, bonus = round(fee * (HURRY.tight.pays - 1)), take = how => { this.s.now = { who: c.id, scope: scope.id, fee, bonus: how === 'tight' ? bonus : 0, due: this.clock + due(scope.units, how), units: scope.units, done: 0, bugs: 0, asked: false }; this.shut(); this.guide(); this.story.toast(`Deal with ${c.name}: ${rp(fee)}. Find a café table and open the laptop.`, 4200); this.city.strip(); this.story.save?.(); };
    this.tell(c.name, 'On their laptop', `${rp(fee)}. And when would I have it?`, [[`Tonight: ${lasting(due(scope.units, 'tight'))}, and ${rp(bonus)} on top`, () => take('tight')], [`When it’s right: ${lasting(due(scope.units, 'calm'))}, no hurry`, () => take('calm')]]);
  }

  // ---------------------------------------------------------------------------- the website: making it

  /// The café seats around, looked up again every few steps.
  tables() {
    const { x, z } = this.story.s; if (this.seats && Math.hypot(x - this.seats.x, z - this.seats.z) < 4) return this.seats.list;
    this.seats = { x, z, list: (this.story.w.rooms || []).filter(r => ['cafe', 'resto', 'warung'].includes(r.kind) && Math.hypot(r.at[0] - x, r.at[1] - z) < 16).flatMap(room => room.seats.map(q => ({ room, x: q[0], z: q[1], h: q[2] }))) }; return this.seats.list;
  }
  taken(q) { const st = this.story, near = p => Math.hypot(p.x - q.x, p.z - q.z) < 0.5; return (st.streetlife?.about || []).some(p => near(p.at)) || (st.lives?.people || []).some(p => near(p.b)); }
  /// To the nearest café, on the map.
  guide() { const { x, z } = this.story.s, r = (this.story.w.rooms || []).filter(r => r.kind === 'cafe' && r.seats.length).sort((a, b) => Math.hypot(a.at[0] - x, a.at[1] - z) - Math.hypot(b.at[0] - x, b.at[1] - z))[0]; if (r) this.city.pin(r.at[0], r.at[1], 'A café, a table, a plug'); return r; }

  sits(q) {
    const st = this.story; if (st.drunk.b >= 60) { st.toast('The keys keep moving. Not in this state.', 2600); return; }
    if (this.city.bars.glass) this.city.bars.glass = null; st.body.sit({ x: q.x, z: q.z, face: q.h, seat: 0.45 }); this.work = { q, t: 0, view: {} };
  }
  makes(dt) {
    const st = this.story, g = this.site, w = this.work, { pause } = st.body; if (!pause || !g) { this.work = null; this.view = null; st.w.redraw(); return; }
    if (pause.out || pause.f < 1 || st.talking) return; const how = { tired: st.body.s.tired, drunk: st.drunk.b }, was = Math.floor(g.done + 1e-6); w.t += dt;
    if (g.done < g.units) g.done = Math.min(g.units, g.done + dt / pace(how));
    const at = Math.floor(g.done + 1e-6); if (at > was && this.dice() < slips(how)) g.bugs++;
    if (!g.asked && g.done >= g.units / 2) { g.asked = true; this.creeps(); return; }
    if (g.done >= g.units && !(st.now - w.ends < 3500)) { w.ends = st.now; this.ends(); return; }       // closed without an answer: the button is still there
    this.city.strip(); st.w.redraw();
  }
  /// One more thing.
  creeps() {
    const c = this.client, g = this.site, more = Math.max(1, Math.round(g.units * 0.3)), extra = round(g.fee * 0.25), st = this.story;
    this.tell(c.name, 'A message', c.creep, [
      ['Of course. Why not.', () => { g.units += more; g.bonus += round(g.fee * 0.08); this.shut(); st.toast(`${more} more to do, and a grateful client`, 2800); }],
      [`Of course. That’s ${rp(extra)} more.`, () => { const ok = this.dice() < 0.65; if (ok) { g.units += more; g.fee += extra; } this.tell(c.name, 'A message', ok ? 'Fair. Fair! I had to try.' : 'Oh. Then no. It was a lovely idea for about a minute.', [['Back to it', () => this.shut()]]); }],
      ['Not in this version.', () => { this.tell(c.name, 'A message', 'You’re right. You’re right. I’ll put it on a napkin.', [['Back to it', () => this.shut()]]); }],
    ]);
  }
  ends() {
    const c = this.client, g = this.site;
    this.tell(c.name, 'Your screen', 'The last button does what it says. It’s finished, unless it isn’t.', [
      [`Try everything once (${lasting(UNIT * 2)})`, () => { const n = g.bugs; g.bugs = Array.from({ length: n }).filter(() => this.dice() < 0.12).length; this.eco.s.clock += UNIT * 2; this.shut(); this.story.toast(n ? `${n - g.bugs} of ${n} faults found and mended` : 'Nothing broken. This time.', 2600); this.send(); }],
      ['Send it as it is', () => { this.shut(); this.send(); }]]);
  }
  send() {
    const st = this.story, g = this.site, c = this.client, late = this.clock > g.due, sum = settled({ ...g, late }); delete this.s.now; this.s.site++;
    this.eco.transfer(sum, c.name, SCOPES.find(s => s.id === g.scope).id === 'app' ? 'An app' : 'A website'); st.bazaar.after(); st.sound?.play?.('coin'); st.body.rise(); this.work = null; this.city.strip();
    const text = g.bugs ? `The ${['menu opens the map', 'price of everything is “undefined”', 'back button goes forward'][g.bugs % 3]}. I’ve paid you for the parts that work: ${rp(sum)}.` : late ? `It’s beautiful, and it’s late. ${rp(sum)}, and we stay friends.` : `It’s exactly it. No, it’s better. ${rp(sum)}, on your account.`;
    this.tell(c.name, 'A message', text, [[g.bugs ? 'I’ll do better' : 'A pleasure', () => { this.shut(); if (!g.bugs && !late) st.bazaar.deed('help', 'site' + this.s.site, `+${rp(sum)} on your account`); else if (g.bugs > 1) { const by = st.gain?.({ pawongan: -2 }) || []; if (by.length) st.toast(by.join(' · '), 2400); } st.save?.(); }]]);
  }

  // ---------------------------------------------------------------------------- the scooter: taking it on

  get shop() { const { town } = this.story; return town.garage && this.city.seller ? { seller: this.city.seller, stand: this.story.drive?.stand } : null; }
  terms() {
    const st = this.story, shop = this.shop; if (this.sale) { this.shut(); st.toast('One at a time: sell the one you have first.', 2600); return KEEP; } if (!shop) return null;
    const looks = Object.keys(MOTORS), look = looks[(this.s.moto * 3 + 1) % looks.length], paint = PAINTS[this.s.moto % PAINTS.length][0], floor = round(worth(look, { fault: true }) * 0.8), mine = !!this.city.s.moto && !!st.drive.fleet.get('mine');
    const go = fixed => { if (fixed && !this.eco.pay(FIX, shop.seller, 'vehicle', 'A brake mended')) { this.city.stores.short(FIX); return this.shut(); } this.starts({ look, paint, floor, fault: !fixed }); };
    this.tell(shop.seller, 'Used scooters', `I have one that needs a home, and a friend of a friend who needs one. Bring me ${rp(floor)}. What you get above that is yours. One thing: the front brake is soft. It stops. It just thinks about it first.`, [
      ['I’ll take it as it is', () => go(false)], [`Mend the brake first (${rp(FIX)}, from me)`, () => go(true)],
      ...(mine ? [['I’d rather sell my own', () => this.starts({ look: this.city.s.moto.look, paint: this.city.s.moto.paint, floor: 0, own: true, fault: false })]] : []), ['Not today', () => null]]); return KEEP;
  }
  /// Where whoever wants one waits: by a road, at one of the places one knows, neither round the corner nor across the island.
  spot(from) {
    const { hail, places } = this.city, all = Object.values(places).map(p => ({ p, d: Math.hypot(p.x - from.x, p.z - from.z) })).filter(o => o.d > 130 && o.d < 900).sort((a, b) => Math.abs(a.d - 330) - Math.abs(b.d - 330));
    for (const { p } of all.slice(0, 4)) { const k = hail.kerb(p.x, p.z, 'moto'); if (!k) continue; for (let i = 0; i < 10; i++) { const a = i * 0.63, x = k.x + Math.sin(a) * 1.9, z = k.z - Math.cos(a) * 1.9; if (this.story.open(x, z) && this.story.open(k.x, k.z)) return { x, z, title: p.title, kerb: k, h: Math.atan2(k.x - x, -(k.z - z)) }; } }
    return null;
  }
  starts({ look, paint, floor, own = false, fault }) {
    const st = this.story, stand = st.drive.stand, v = own ? st.drive.fleet.get('mine') : null, at = this.spot(own ? v.m : { x: stand[0], z: stand[1] }), who = BUYERS[this.s.moto % BUYERS.length]; if (!at) { this.shut(); st.toast('Nobody is looking for one just now.', 2600); return; }
    const car = v || st.drive.add('sale', { m: Object.assign(machine('scooter', ...stand), fit(look)), accent: paint, loose: true, sale: true });
    this.sale = { look, paint, floor, own, fault, told: false, v: car, who, at, left: WAITS, deal: null, npc: { id: 'buyer-' + who.id, name: who.name, tone: { ...who.tone, town: st.town.id } }, seller: this.shop?.seller };
    this.shut(); this.city.pin(at.x, at.z, `${who.name}, for the scooter`); st.toast(`${who.name} is waiting by ${at.title.replace(/^The /, 'the ')}. ${own ? 'Ride yours there' : 'The scooter is outside, the key is in it'}.`, 4600); st.sound?.play?.('keys'); this.city.strip(); st.w.redraw();
  }
  /// Given up, or somebody left: the garage has its own back, and what was broken on the way is paid for.
  drop(why = '') {
    const s = this.sale, st = this.story; if (!s) return; this.sale = null; const owes = !s.own && cost(s.v.hurt, true) * 1000;
    if (!s.own) { if (st.drive?.riding === s.v) st.drive.leave(); s.v.gone = true; this.later = { away: s.v, at: st.now + 1800 }; if (owes) st.bazaar.charge?.(owes, s.seller || 'The garage', 'vehicle'); }
    if (st.atlas?.pin?.title?.startsWith(s.who.name)) st.atlas.pin = null; if (why) st.toast(owes ? `${why} The damage comes to ${rp(owes)}.` : why, 3600); this.city.strip();
  }

  // ---------------------------------------------------------------------------- the scooter: selling it

  near() { const s = this.sale; return !!s && Math.hypot(s.v.m.x - s.at.x, s.v.m.z - s.at.z) < 11; }
  talk() {
    const s = this.sale, st = this.story, { who } = s; st.heading = Math.atan2(s.at.x - st.s.x, -(s.at.z - st.s.z));
    if (!this.near()) { this.tell(who.name, who.role, 'You’re the one with the scooter? I see the one. I don’t see the scooter.', [['It’s on its way', () => this.shut()]]); return; }
    s.value ||= worth(s.look, { hurt: s.v.hurt, fault: s.fault }); s.deal ||= bargain(s.value, { ...who, dice: this.dice });
    this.haggles(`${who.needs} I had ${rp(s.deal.offer)} in mind.`);
  }
  haggles(text) {
    const s = this.sale, d = s.deal, { who } = s, clean = cost(s.v.hurt, true) === 0, words = (kind, r) => say(TALK[r.state === 'over' ? 'over' : r.again ? 'again' : r.caught ? 'caught' : kind], this.dice).replace('{x}', rp(r.offer));
    const says = kind => { const r = d.say(kind); if (kind === 'honest') s.told = true; if (r.state === 'over') { this.shut(); this.tell(who.name, who.role, words(kind, r), [['Selamat jalan', () => { this.shut(); this.drop(`${who.name} has changed their mind.`); }]]); return; } this.haggles(words(kind, r)); };
    this.tell(who.name, who.role, text, [
      d.offer >= s.floor ? [`Deal: ${rp(d.offer)}`, () => this.sold(d.offer)] : [`I can’t go under ${rp(s.floor)}`, () => says('firm')],
      ...(d.offer >= s.floor ? [['It’s worth more than that', () => says('firm')]] : []),
      ...(d.said.has('true') ? [] : [[clean ? 'Look: not a scratch on it' : 'It starts first time, even in the rain', () => says('true')]]),
      ...(d.said.has('bluff') ? [] : [['One owner. To the temple and back, on Sundays', () => says('bluff')]]),
      ...(s.fault && !s.told ? [['One thing: the front brake is soft', () => says('honest')]] : []),
      ['Let me think about it', () => this.shut()]]);
  }
  sold(price) {
    const s = this.sale, st = this.story, share = price - s.floor, { who, v } = s; this.sale = null; this.shut(); if (st.drive.riding === v) st.drive.leave();
    st.handover?.begin({ at: s.at }, { gets: 'hold_note' }); const d = Math.hypot(v.m.x - s.at.x, v.m.z - s.at.z), on = st.now + STANDS + Math.max(0, d - 0.55) / WALKS * 1000; this.last = { npc: s.npc, at: s.at, m: v.m, since: st.now + STANDS, until: on }; if (share) this.eco.receive(share, who.name, 'work', s.own ? 'Your scooter' : 'A scooter sold for the garage'); st.bazaar.after(); st.sound?.play?.('coin'); this.s.moto++; if (s.own) this.city.s.moto = null;       // theirs from now on, whatever becomes of the page
    this.later = { rides: v, own: s.own, look: s.look, paint: s.paint, npc: s.npc, at: on, regret: s.fault && !s.told ? { at: st.now + 40000, name: who.name } : null };
    if (st.atlas?.pin?.title?.startsWith(who.name)) st.atlas.pin = null;
    const words = s.own ? `+${rp(price)}. It was a good scooter.` : `${rp(price)}: ${rp(s.floor)} for ${s.seller}, ${rp(share)} for you`; if (s.told || !s.fault) { if (!st.bazaar.deed('help', 'moto' + this.s.moto, words)) st.toast(words, 4200); } else st.toast(words, 4200); this.city.strip(); st.save?.();
  }
  /// The buyer rides off on it.
  rides(o) {
    const st = this.story, { m } = o.rides, k = this.city.hail.kerb(m.x, m.z, 'moto') || m; st.drive.fleet.delete(o.rides.id); if (o.own && !this.city.s.moto) st.drive.own(null);
    this.city.hail.leave({ ...this.city.hail.vehicle('moto', { p: [[k.x, k.z], [k.x + Math.sin(m.h), k.z - Math.cos(m.h)]], s: [0, 1], v: [0, 0], length: 1, time: 1 }), look: o.look, x: m.x, z: m.z, h: m.h, paint: hex(o.paint) }, { name: o.npc.name, npc: o.npc }); st.w.redraw();
  }

  // ---------------------------------------------------------------------------- what the town asks

  offer() {
    const st = this.story, { x, z } = st.s, s = this.sale; if (st.drive?.riding) return null;
    if (s) { const d = Math.hypot(s.at.x - x, s.at.z - z); if (d < 2.4) return { id: 'gig', d: 0.2 + d * 0.1, label: `Talk to ${s.who.name}` }; const r = Math.hypot(s.v.m.x - x, s.v.m.z - z); if (r < 1.7 && !this.near()) return { id: 'gig', d: 0.1 + r * 0.05, ride: true, label: `Ride it to ${s.who.name}` }; }
    if (this.site && !this.city.bars.shift) { let best = null; for (const q of this.tables()) { const d = Math.hypot(q.x - x, q.z - z); if (d < 1.4 && (!best || d < best.far) && !this.taken(q)) best = { id: 'gig', d: 0.35 + d * 0.15, far: d, q, label: 'Open the laptop' }; } return best; }
    return null;
  }
  begin(o) { if (o.q) this.sits(o.q); else if (o.ride) this.story.drive.board(this.sale.v); else this.talk(); }

  step(dt) {
    const st = this.story, s = this.sale, { later } = this; if (this.last && st.now > this.last.until) this.last = null;
    if (this.work) this.makes(dt);
    if (later) {
      if (later.away && st.now > later.at) { if (st.drive?.riding !== later.away) { st.drive?.fleet.delete(later.away.id); this.later = null; } } else if (later.rides && st.now > later.at) { this.rides(later); this.later = later.regret ? { regret: later.regret } : null; }
      else if (later.regret && !later.rides && st.now > later.regret.at) { this.later = null; const by = st.gain?.({ pawongan: -5 }) || []; st.toast([`${later.regret.name} went through a hedge: the brake. They’re fine, and they know who sold it`, ...by].join(' · '), 5200); }
    }
    if (s) { if (!st.talking) s.left -= dt; if (s.left <= 0) this.drop(`${s.who.name} couldn’t wait any longer.`); else if (!st.drive?.fleet.has(s.v.id)) this.drop('No scooter, no sale.'); }
    if ((s || this.site) && st.now - (this.told || 0) > 900) { this.told = st.now; this.city.strip(); }
    return !!(this.work || this.last || s && Math.hypot(s.at.x - st.s.x, s.at.z - st.s.z) < 60);
  }
  strip() {
    const s = this.sale, g = this.site; if (s) return ['Scooter sale', `${lasting(Math.max(0, s.left))} · ${metres(Math.hypot(s.at.x - this.story.s.x, s.at.z - this.story.s.z))} to ${s.who.name}`];
    if (!g) return null; const left = g.due - this.clock; return [g.scope === 'app' ? 'App' : 'Website', `${Math.min(g.units, Math.floor(g.done + 1e-6))}/${g.units} done · ${left > 0 ? `${lasting(left)} left` : 'late'}`];
  }
  /// At the keys, on the table before one.
  pose() { const w = this.work, { pause } = this.story.body; return w && pause && pause.f >= 1 && !pause.out ? { state: 'type', hold: LAPTOP, board: 0.755, sits: { h: 0.45, f: 1 }, heading: this.story.heading, phase: w.t } : null; }
  camera() {
    const w = this.work, st = this.story, { pause } = st.body, b = this.sale || this.last;
    if (b && (st.talking?.name === b.npc.name || b === this.last && st.handover?.on) && Math.hypot(b.at.x - st.s.x, b.at.z - st.s.z) < 4) return st.talking ? across(st, b, [st.s.x, st.s.z], [b.at.x, b.at.z]) : aside(st, b, [st.s.x, st.s.z], [b.at.x, b.at.z], { away: 2.3, up: 1.45, on: 1.05, over: 0.4 });
    if (!w || !pause || pause.f < 1 || pause.out) return null; const h = w.q.h; return shoulder(st, w.view, [st.s.x, st.s.z], [st.s.x + Math.sin(h) * 0.7, st.s.z - Math.cos(h) * 0.7]);
  }
  actors() {
    const st = this.story, t = st.now / 1000, o = this.sale || this.last; if (!o || Math.hypot(o.at.x - st.s.x, o.at.z - st.s.z) > 70) return [];
    if (o.m && st.now > o.since) {                               // over to the scooter, and on it
      const dx = o.m.x - o.at.x, dz = o.m.z - o.at.z, d = Math.hypot(dx, dz) || 1, go = Math.min(Math.max(0, d - 0.55), (st.now - o.since) / 1000 * WALKS); return [{ npc: o.npc, x: o.at.x + dx / d * go, z: o.at.z + dz / d * go, heading: Math.atan2(dx, -dz), t, state: 'walk', clip: 'walk', phase: go * gait('walk', o.npc.tone, WALKS / 1.1).rate, pace: WALKS / 1.1, hold: null, gaze: null }];
    }
    const talks = st.talking?.name === o.npc.name, near = Math.hypot(o.at.x - st.s.x, o.at.z - st.s.z) < 9; return [{ npc: o.npc, x: o.at.x, z: o.at.z, heading: near ? Math.atan2(st.s.x - o.at.x, -(st.s.z - o.at.z)) : o.at.h, t, state: talks ? 'talk' : 'listen', clip: 'idle', time: t, hold: null, phase: 0, pace: 1, gaze: near ? st.s : null }];
  }

  /// What the phone's Work page says of them.
  cards() {
    const g = this.site, s = this.sale, li = (title, sub, more, does) => `<li><p><b>${esc(title)}</b><small>${esc(sub)}</small>${more ? `<small>${esc(more)}</small>` : ''}</p>${does}</li>`;
    return `<h3>Bigger jobs</h3><ul class="cards jobs">${g ? li(`${this.client.name}: ${SCOPES.find(q => q.id === g.scope).say.toLowerCase()}`, `${Math.floor(g.done + 1e-6)} of ${g.units} done · ${rp(g.fee)}${g.bonus ? ` + ${rp(g.bonus)}` : ''}`, g.due > this.clock ? `${lasting(g.due - this.clock)} left. Any free café table will do.` : 'Late: they will pay less.', `${button('Find a table', 'gig', 'table')}${button('Give it up', 'gig', 'nosite')}`) : li('A website for a nomad', `${this.client.name} ${this.client.does}`, `${rp(round(SCOPES[0].list * 0.75))} to ${rp(round(SCOPES[2].list * 1.5))}`, button('Call', 'gig', 'site'))}${s ? li(`A scooter for ${s.who.name}`, `${s.at.title} · ${lasting(Math.max(0, s.left))}`, s.floor ? `At least ${rp(s.floor)} for ${s.seller}` : 'Your own', `${button('Show me', 'gig', 'buyer')}${button('Give it up', 'gig', 'nosale')}`) : this.shop ? li('A scooter to sell', `For ${this.shop.seller}: what is above their price is yours`, '', button('Ask', 'gig', 'moto')) : ''}${li('Behind a counter', 'Bars and restaurants with full tables take you on', `Ask whoever keeps the counter. At sunset the smart ones pour at −${Math.round((1 - HAPPY) * 100)} %.`, button('Show me one', 'gig', 'bar'))}</ul>`;
  }
  tap(v) {
    const st = this.story, { drawer } = this.city;
    if (v === 'site') { drawer.hide(); this.meet(); } if (v === 'moto') { drawer.hide(); this.terms(); } if (v === 'table') { drawer.hide(); this.guide(); }
    if (v === 'buyer' && this.sale) { drawer.hide(); this.city.pin(this.sale.at.x, this.sale.at.z, `${this.sale.who.name}, for the scooter`); }
    if (v === 'nosite') { const { name } = this.client; delete this.s.now; if (this.work) st.body.rise(); const by = st.gain?.({ pawongan: -2 }) || []; st.toast([`${name} will find somebody else`, ...by].join(' · '), 2800); this.city.strip(); drawer.draw(); }
    if (v === 'nosale') { drawer.hide(); this.drop('The scooter goes back to the garage.'); }
    if (v === 'bar') { drawer.hide(); const { x, z } = st.s, r = (st.w.rooms || []).filter(r => r.kind === 'resto' && r.keeper).sort((a, b) => Math.hypot(a.at[0] - x, a.at[1] - z) - Math.hypot(b.at[0] - x, b.at[1] - z))[0]; if (r) this.city.pin(r.at[0], r.at[1], this.city.bars.name(r)); else st.toast('None around here.', 2000); }
  }
}
