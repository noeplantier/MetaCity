// Island Story: rupiah, prices, bargaining and what the village thinks of it all.
//
// `Economy` is the wallet: whole rupiah only, never below zero, never above a ceiling, the last fifty movements written
// down. It knows nothing of the page. `Bazaar` puts it in the town: who sells what, tips and gifts, the cash machine and
// the wheel that holds the things, the money and the three gauges. The money is the game's own: no real note is shown.
//
// Offerings are not goods. A canang is made to be given; nobody here sells one and nobody will buy one from the visitor.

import { art } from './goods-art.js';
import { ALERT as ALARM, ARC, HARMONIES, arcOf } from './minimap.js';

export const START = 150000, SAVINGS = 1500000, CEILING = 10000000, LOG = 50, FEE = 7500, MOST = 1000000, STEP = 50000;
/// The game's own notes and coins: values no real rupiah has, drawn in wallet.js.
export const NOTES = [200000, 80000, 40000, 8000, 4000, 800, 400, 100];
export const TRIES = 3, LOW = 25, HIGH = 75;
const MEMORY = 180;                                                   // seconds a seller remembers how the last bargain went
const FADE = 150;                                                     // seconds of play for a gauge to lose one point
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const whole = v => Number.isSafeInteger(v) && v > 0;
const round = v => Math.max(500, Math.round(v / 500) * 500);

/// 50000 → « Rp 50.000 ».
export const rp = n => (n < 0 ? '−' : '') + 'Rp ' + String(Math.abs(Math.trunc(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/// What each deed does to the gauges, one for one with the three of them.
export const DEEDS = {
  pray: { parahyangan: 3 }, tend: { palemahan: 3 }, play: { pawongan: 3 }, rest: { palemahan: 1 }, kind: { palemahan: 1 },
  gift: { parahyangan: 4 }, tip: { pawongan: 2 }, share: { pawongan: 3 }, help: { pawongan: 3, palemahan: 1 },
  drunk: { pawongan: -6, parahyangan: -3 }, tipsy: { pawongan: -4, palemahan: -2 }, crash: { pawongan: -3, palemahan: -3 }, seen: { pawongan: -8, palemahan: -3 }, reckless: { pawongan: -4, palemahan: -2 },
};
const REST = { pray: 600, tend: 240, play: 300, rest: 240, kind: 180, gift: 600, tip: 600, share: 240, help: 60, drunk: 120, tipsy: 90, reckless: 12 };      // seconds before the same deed counts again

export const GOODS = {
  nasi: { name: 'Nasi campur', base: 35000, kind: 'food', hold: 'hold_plate' },
  jeruk: { name: 'Es jeruk', base: 12000, kind: 'drink', hold: 'hold_glass' },
  air: { name: 'Water', base: 6000, kind: 'drink' },
  manggis: { name: 'Mangosteens', base: 30000, kind: 'food' },
  pisang: { name: 'Bananas', base: 15000, kind: 'food' },
  rambutan: { name: 'Rambutans', base: 20000, kind: 'food' },
  beras: { name: 'Red rice', base: 25000, kind: 'food', hold: 'hold_plate' },
  ikan: { name: 'Catch of the day', base: 40000, kind: 'food', hold: 'hold_plate' },
  sate: { name: 'Sate lilit', base: 40000, kind: 'food', hold: 'hold_plate' },
  betutu: { name: 'Ayam betutu', base: 55000, kind: 'food', hold: 'hold_plate' },
  tipat: { name: 'Tipat cantok', base: 20000, kind: 'food', hold: 'hold_plate' },
  injin: { name: 'Bubur injin', base: 18000, kind: 'food', hold: 'hold_plate' },
  laklak: { name: 'Jaje laklak', base: 15000, kind: 'food', hold: 'hold_plate' },
  kelapa: { name: 'Kelapa muda', base: 20000, kind: 'drink', hold: 'hold_glass' },
  kopi: { name: 'Kopi Bali', base: 10000, kind: 'drink', hold: 'hold_glass' },
  americano: { name: 'Americano', base: 15000, kind: 'drink', hold: 'hold_glass' },
  cappuccino: { name: 'Cappuccino', base: 20000, kind: 'drink', hold: 'hold_glass' },
  kopisusu: { name: 'Es kopi susu', base: 20000, kind: 'drink', hold: 'hold_glass' },
  serundeng: { name: 'Nasi ayam serundeng', base: 35000, kind: 'food', hold: 'hold_plate' },
  mie: { name: 'Mie goreng', base: 28000, kind: 'food', hold: 'hold_plate' },
  kentang: { name: 'Fries', base: 22000, kind: 'food', hold: 'hold_plate' },
  gorengan: { name: 'Pisang goreng', base: 18000, kind: 'food', hold: 'hold_plate' },
  roti: { name: 'Roti bakar', base: 20000, kind: 'food', hold: 'hold_plate' },
  jagung: { name: 'Grilled corn', base: 15000, kind: 'food', hold: 'hold_fruit' },
  keripik: { name: 'Banana keripik', base: 12000, kind: 'food' },
  lilin: { name: 'Surf wax', base: 25000, kind: 'thing' },
  boneka: { name: 'Soft toy', base: 30000, kind: 'thing', keeps: 'It sits in your bag and looks out. Give it to somebody.' },
  kacamata: { name: 'Sunglasses', base: 60000, kind: 'wear', wears: 'glasses' },
  tabir: { name: 'Sunscreen', base: 45000, kind: 'cream' },
  // alcohol: points added to the level of js/drunk.js. doubt: nobody knows what is in the bottle
  tuak: { name: 'Tuak', base: 15000, kind: 'alcohol', alcohol: 14 },
  arak: { name: 'Village arak', base: 60000, kind: 'alcohol', alcohol: 26 },
  arakgelap: { name: 'Unlabelled arak', base: 30000, kind: 'alcohol', alcohol: 30, doubt: true },
  bir: { name: 'Lintang Lager', base: 35000, kind: 'alcohol', alcohol: 12 },
  // poured at a counter and drunk there, never in the bag (js/bars.js)
  haribaik: { name: 'Hari Baik coffee', base: 5000, kind: 'drink', hold: 'hold_glass', glass: true },
  rosella: { name: 'Rosella Cooler', base: 45000, kind: 'drink', hold: 'hold_glass', glass: true },
  sloki: { name: 'Arak, by the glass', base: 15000, kind: 'alcohol', alcohol: 15, glass: true },
  tuakgelas: { name: 'Tuak, by the cup', base: 10000, kind: 'alcohol', alcohol: 9, glass: true },
  birgelas: { name: 'Lintang Lager, on tap', base: 40000, kind: 'alcohol', alcohol: 11, glass: true },
  sour: { name: 'Passion Arak Sour', base: 95000, kind: 'alcohol', alcohol: 15, glass: true },
  mule: { name: 'Tamarind Mule', base: 90000, kind: 'alcohol', alcohol: 13, glass: true },
  pandan: { name: 'Pandan Collins', base: 90000, kind: 'alcohol', alcohol: 13, glass: true },
};
/// Whether a real name, brand or sign may be shown as it is: only with a written agreement (data/clearances.json).
export const cleared = (clearances, id) => { const c = clearances?.[id]; return !!c && c.cleared === true && typeof c.proof === 'string' && !!c.proof.trim() && typeof c.mark === 'string'; };
/// The name on the beer: the real brand once cleared, else a made-up one.
export const beer = clearances => (cleared(clearances, 'beer') ? clearances.beer.mark : 'Lintang Lager');
/// The sachet coffee of every warung, likewise.
export const sachet = clearances => (cleared(clearances, 'sachet') ? clearances.sachet.mark : 'Hari Baik');
export const RITUAL = ['canang', 'gebogan', 'offrande', 'banten'];
/// May this be bought or sold at all? Never what is meant for a rite.
export const tradable = id => !RITUAL.includes(id) && Object.hasOwn(GOODS, id);

/// How prices stand where a seller is (a shop's `zone`, in people.json). Who sells what in a town is there too.
export const PLACE = { warung: 1, market: 0.95, beach: 1.2, fields: 0.9 };
/// The market is dearest while the fruit is fresh and clears its tables by evening; the beach does the opposite.
const HOUR = { day: { warung: 1, market: 1.05, beach: 1, fields: 1 }, dawn: { warung: 1, market: 1.05, beach: 0.95, fields: 1 }, golden: { warung: 1, market: 0.95, beach: 1.15, fields: 1 }, evening: { warung: 1.05, market: 0.8, beach: 1.05, fields: 1 } };

/// What one asks for `id`: the same everywhere but for the seller, the place, the hour and what they think of you.
export const price = (id, how) => (tradable(id) ? asked(GOODS[id].base, how) : null);
/// The same for anything else that has a price.
export function asked(base, { dear = 1, zone = 'market', sky = 'day', gauge = 50 } = {}) {
  const regard = gauge < LOW ? 1.25 : gauge < 40 ? 1.1 : gauge > HIGH ? 0.9 : 1;
  return round(base * dear * (PLACE[zone] || 1) * (HOUR[sky]?.[zone] || 1) * regard);
}

/// The notes and coins that make up `n` exactly, largest first: [[value, how many], ...]. What is under a hundred
/// goes last, in single rupiah.
export function notes(n) {
  const out = [];
  for (const v of NOTES) { const k = Math.floor(n / v); if (k) out.push([v, k]); n -= k * v; }
  if (n) out.push([1, n]);
  return out;
}

/// A bargain over `base`, over in `attempts` offers at most. Each counter-offer costs patience, a rude one twice as much.
/// offer(amount) → { state: 'deal' | 'counter' | 'over', price, patience, left }.
export function haggle(base, attempts = TRIES, { patience = 100, floor = 0.72 } = {}) {
  const least = round(base * floor), b = { base, price: base, patience: clamp(patience, 0, 100), left: clamp(Math.trunc(attempts) || 0, 0, TRIES), state: 'open' };
  const tell = () => ({ state: b.state, price: b.price, patience: b.patience, left: b.left });
  if (!b.left || !b.patience) b.state = 'over';
  b.offer = amount => {
    if (b.state === 'deal' || b.state === 'over') return tell();
    b.left--;
    if (whole(amount) && amount >= b.price) { b.state = 'deal'; return tell(); }                    // never more than was asked
    const rude = !whole(amount) || amount < base * 0.5;
    if (!rude && amount >= least + (b.price - least) * (1 - b.patience / 100) * 0.5) { b.price = amount; b.state = 'deal'; return tell(); }
    b.patience = Math.max(0, b.patience - (rude ? 60 : 30));
    if (!rude) b.price = Math.max(least, round((b.price + Math.max(amount, least)) / 2));
    if (!b.patience) b.price = base;                                                               // offended: back to the first price
    b.state = b.left && b.patience ? 'counter' : 'over';
    return tell();
  };
  return b;
}

// ------------------------------------------------------------------------------------------------ the wallet

export const KINDS = ['pay', 'receive', 'tip', 'gift', 'atm', 'fee', 'fine', 'care', 'meal', 'clothes', 'ride', 'delivery', 'vehicle', 'work', 'fuel', 'reward', 'gym', 'loan', 'repay', 'send', 'bank'];
/// A movement read back: [kind, amount, who], and for the later ones what it was for and when (seconds of play).
const entry = l => (Array.isArray(l) && KINDS.includes(l[0]) && Number.isSafeInteger(l[1]) && typeof l[2] === 'string'
  ? [l[0], l[1], l[2], ...(typeof l[3] === 'string' && Number.isFinite(l[4]) ? [l[3].slice(0, 60), l[4]] : [])] : null);

/// A wallet read back from a save: anything odd in it falls back to its default, nothing else is lost.
export function purse(raw) {
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, sum = (v, most, or) => (Number.isFinite(v) ? clamp(Math.trunc(v), 0, most) : or);
  const items = {};
  for (const id of Object.keys(GOODS)) { const n = sum(p.items?.[id], 99, 0); if (n) items[id] = n; }
  return {
    rp: sum(p.rp, CEILING, START), bank: sum(p.bank, CEILING, SAVINGS), items,
    log: Array.isArray(p.log) ? p.log.map(entry).filter(Boolean).slice(-LOG) : [],
    clock: Number.isFinite(p.clock) && p.clock >= 0 ? p.clock : 0,
    deeds: Object.fromEntries(Object.entries(p.deeds && typeof p.deeds === 'object' ? p.deeds : {}).filter(([, t]) => Number.isFinite(t))),
  };
}

export class Economy {
  constructor(state) { this.s = state; }
  get balance() { return this.s.rp; }

  /// `what`: what it was for, where there is something to say; then the moment is written down too.
  write(kind, amount, who, what = '') {
    this.s.log.push([kind, amount, String(who || ''), ...(what ? [String(what).slice(0, 60), Math.round(this.s.clock || 0)] : [])]);
    if (this.s.log.length > LOG) this.s.log.splice(0, this.s.log.length - LOG);
  }

  /// Pays all of it or nothing: false when it is not a whole sum or not in the wallet.
  pay(amount, merchant, kind = 'pay', what = '') {
    if (!whole(amount) || amount > this.s.rp) return false;
    this.s.rp -= amount;
    this.write(kind, -amount, merchant, what);
    return true;
  }

  /// Takes money in, up to the ceiling. Returns how much of it was kept.
  receive(amount, source, kind = 'receive', what = '') {
    if (!whole(amount)) return 0;
    const kept = Math.min(amount, CEILING - this.s.rp);
    if (kept) { this.s.rp += kept; this.write(kind, kept, source, what); }
    return kept;
  }

  /// What comes back on `tendered` for something at `amount`; null when it does not cover it.
  change(amount, tendered) { return Number.isSafeInteger(amount) && amount >= 0 && Number.isSafeInteger(tendered) && tendered >= amount ? tendered - amount : null; }

  /// The one note a person would hand over for `amount`, if the wallet has as much; else the exact sum.
  tender(amount) { return [...NOTES].reverse().find(v => v >= amount && v <= this.s.rp) || amount; }

  /// Paid into the account rather than into the hand. Returns how much of it was kept.
  transfer(amount, source, what = '', kind = 'work') { if (!whole(amount)) return 0; const kept = Math.min(amount, CEILING - this.s.bank); if (kept) { this.s.bank += kept; this.write(kind, kept, source, what + ', on the account'); } return kept; }
  /// Paid out of the account: all of it or nothing.
  draw(amount, who, kind = 'send', what = '') { if (!whole(amount) || amount > this.s.bank) return false; this.s.bank -= amount; this.write(kind, -amount, who, what + ', on the account'); return true; }
  /// What is in the pocket, paid into the account. Returns how much was taken.
  deposit(amount) { if (!whole(amount) || amount > this.s.rp) return 0; const kept = Math.min(amount, CEILING - this.s.bank); if (kept) { this.s.rp -= kept; this.s.bank += kept; this.write('bank', kept, 'Travel account', 'Paid in'); } return kept; }

  tip(amount, who) { return this.pay(amount, who, 'tip'); }
  haggle(base, attempts, how) { return haggle(base, attempts, how); }

  /// Cash from the savings, by steps of Rp 50.000, for a made-up fee taken from the savings too.
  atm(amount) {
    const no = why => ({ ok: false, why, got: 0, fee: 0 });
    if (!whole(amount) || amount % STEP || amount > MOST) return no('sum');
    if (amount + FEE > this.s.bank) return no('savings');
    if (amount > CEILING - this.s.rp) return no('full');
    this.s.bank -= amount + FEE;
    this.receive(amount, 'Cash machine', 'atm', 'Withdrawal');
    this.write('fee', -FEE, 'Cash machine', 'Fee, on the account');
    return { ok: true, got: amount, fee: FEE };
  }

  /// May this deed count now? The same one towards the same person has to rest before it moves the gauges again.
  counts(deed, who = '') {
    const key = deed + ':' + who, last = this.s.deeds[key];
    if (last !== undefined && this.s.clock - last < REST[deed]) return false;
    this.s.deeds[key] = Math.round(this.s.clock);
    return true;
  }

  hold(id) { return this.s.items[id] || 0; }
  put(id, n = 1) { if (tradable(id)) this.s.items[id] = clamp(this.hold(id) + n, 0, 99); if (!this.s.items[id]) delete this.s.items[id]; }

  /// Lets time pass: true each time the gauges are due to lose a point.
  pass(dt) {
    const before = Math.floor(this.s.clock / FADE);
    this.s.clock += Math.max(0, dt);
    return Math.floor(this.s.clock / FADE) > before;
  }
}

/// The three gauges after a change, kept within 0 and 100.
export const moved = (gauges, by) => ['parahyangan', 'pawongan', 'palemahan'].map((id, i) => clamp((gauges[i] ?? 50) + (by[id] || 0), 0, 100));

// ------------------------------------------------------------------------------------------------ in the town

const $ = id => document.getElementById(id);
const COLD = ['The temple remembers everything, even steps taken in a hurry. Start by lowering your voice.', 'They talk about you at the banjar, and not to congratulate you.', 'The land here doesn’t like to be rushed. Neither do I.'];
const WARM = ['The priests asked who you were. That’s a good sign.', 'Ah, there you are! We always keep a place for you.', 'The fields speak well of you. And they don’t lie.'];
const SVG = (inside, name = '') => `<svg viewBox="0 0 24 24" aria-hidden="true"${name ? ` class="${name}"` : ''}>${inside}</svg>`;
const ALERT = '<path d="M12 3L2 21h20zM12 10v5M12 18h.01"/>';

export class Bazaar {
  constructor(story) {
    this.story = story;
    GOODS.bir.name = beer(story.w.clearances); GOODS.birgelas.name = GOODS.bir.name + ', on tap'; GOODS.haribaik.name = sachet(story.w.clearances) + ' coffee';
    this.eco = new Economy(story.s.purse);
    this.shops = story.town.shops;
    this.till = story.town.till && (story.town.scene.props.find(p => p.model === 'atm') || story.town.till);     // the machine itself
    this.open = false;
    this.deals = new Map();
    this.bind();
  }

  /// On another ground: its shops and its cash machine; the purse is the same.
  moved() {
    const { town, s } = this.story;
    this.eco.s = s.purse; this.shops = town.shops; this.till = town.till && (town.scene.props.find(p => p.model === 'atm') || town.till); this.deals.clear();
  }

  /// The save was replaced (a fresh start): the wallet with it.
  reset() { this.eco = new Economy(this.story.s.purse); this.deals.clear(); this.show(false); this.ui(); }

  bind() {
    $('story-bag').hidden = false;
    $('story-bag').onclick = () => this.show(!this.open);
    $('story-wheel-close').onclick = () => this.show(false);
  }

  step(dt) {
    if (!this.eco.pass(dt)) return;
    this.story.s.gauges = moved(this.story.s.gauges, { parahyangan: -1, pawongan: -1, palemahan: -1 });
    this.story.ui();
  }

  /// Seconds that go by while the visitor is out of it; `calm`: on the big road, where harmony neither grows nor fades.
  wait(seconds, calm = false) {
    for (let left = seconds; left > 0; left -= FADE) if (this.eco.pass(Math.min(left, FADE)) && !calm) this.story.s.gauges = moved(this.story.s.gauges, { parahyangan: -1, pawongan: -1, palemahan: -1 });
  }

  /// A deed that always counts: its effect, in words, for whoever is telling it.
  blame(name) { return this.story.gain(DEEDS[name]); }

  /// Takes what there is up to `amount`, and says how much; '' when the wallet was empty.
  charge(amount, who, kind) { const due = Math.min(amount, this.eco.balance); return this.eco.pay(due, who, kind) ? rp(due) : ''; }
  fine(amount) { return this.charge(amount, 'Fine', 'fine'); }
  care(amount) { this.wait(600); return this.charge(amount, 'Care', 'care'); }

  /// A deed and what it does; says so. False when it is too soon for it to count again.
  deed(name, who, words = '') {
    if (!this.eco.counts(name, who)) return false;
    const gains = this.story.gain(DEEDS[name]);
    this.story.toast([words, ...gains].filter(Boolean).join(' · '), 3600);
    this.story.ui();
    this.story.save();
    return true;
  }

  /// Which of the three gauges `n` judges by: 0 the temple, 1 the people, 2 the land.
  judges(n) { return this.story.town.gauges[n.id] ?? 1; }
  gaugeOf(n) { return this.story.s.gauges[this.judges(n)]; }

  /// How someone greets the visitor once the village has made up its mind; nothing in between.
  greeting(n) {
    const i = this.judges(n), v = this.story.s.gauges[i];
    return v < LOW ? COLD[i] + ' ' : v > HIGH ? WARM[i] + ' ' : '';
  }

  // ------------------------------------------------------------------------------ talking business

  /// What to add to someone's small talk: their goods, a tip, a gift to the temple.
  choices(n) {
    const out = [...(this.story.city?.stores.choices(n) || [])], thanks = this.story.town.thanks[n.id];
    if (this.shops[n.id]) out.push({ label: 'See what you sell', go: () => this.shop(n) });
    if (thanks === 'temple') out.push({ label: 'Give for the temple', go: () => this.give(n) });
    else if (thanks !== 'none') out.push({ label: 'Leave a tip', go: () => this.tips(n) });
    return out;
  }

  asks(n, id) { const { dear, zone } = this.shops[n.id], ask = price(id, { dear, zone, sky: this.story.hour || this.story.sky || 'day', gauge: this.gaugeOf(n) }), { talents } = this.story; return talents && ask ? round(ask * talents.of('price')) : ask; }

  shop(n) {
    const shop = this.shops[n.id];
    const goods = shop.goods.map(id => ({ label: `${GOODS[id].name} · ${rp(this.asks(n, id))}`, go: () => this.bid(n, id) }));
    const extra = shop.canang ? [{ label: 'Any canang to resell?', go: () => this.refuse(n) }] : [];
    return { text: this.greeting(n) + shop.hello, choices: [...goods, ...extra, { label: 'Nothing, thanks', go: () => null }] };
  }

  refuse(n) {
    return { text: 'A canang is never resold. You weave it, you give it, and the wind does the rest. Come and watch instead, tomorrow at dawn.', choices: [{ label: 'I see', go: () => this.shop(n) }] };
  }

  /// The bargain under way for this thing, or a new one: walking off and coming back does not wipe the slate clean.
  bargain(n, id) {
    const key = n.id + ':' + id, now = this.eco.s.clock, kept = this.deals.get(key);
    if (kept && kept.until > now) return kept.b;
    const b = this.eco.haggle(this.asks(n, id), TRIES, { patience: clamp(60 + this.gaugeOf(n) * 0.8, 40, 100) });
    this.deals.set(key, { b, until: now + MEMORY });
    return b;
  }

  bid(n, id, said = '') {
    if (GOODS[id].alcohol) {
      const drunk = this.story.drunk;
      if (drunk.b >= 75) return { clear: true, text: 'No. You’ve had enough. I’ll pour you some water, and you walk home.', choices: [{ label: 'All right', go: () => null }] };
      if (!drunk.s.adult) return drunk.notice(() => this.bid(n, id));
    }
    const shop = this.shops[n.id], deal = shop.bargains ? this.bargain(n, id) : null, ask = deal ? deal.price : this.asks(n, id), g = GOODS[id];
    const take = { label: `Pay ${rp(ask)}`, go: () => this.buy(n, id, ask) }, leave = { label: 'No, thanks', go: () => this.shop(n) };
    if (!shop.bargains) return { text: `${g.name}: ${rp(ask)}. As on the board.`, choices: [take, leave] };
    const b = deal, talk = b.state === 'open' || b.state === 'counter';
    const offers = talk ? [0.85, 0.7].map(k => round(b.price * k)).filter(v => v < b.price).map(v => ({ label: `Offer ${rp(v)}`, go: () => this.answer(n, id, b, v) })) : [];
    return { text: said || `${g.name}: ${rp(ask)}. ${b.state === 'open' ? 'That’s the first price, not the last.' : 'That’s where we were, I haven’t forgotten.'}`, choices: [take, ...offers, leave] };
  }

  answer(n, id, b, offered) {
    const r = b.offer(offered);
    if (r.state === 'deal') return { text: `${rp(r.price)} it is. You have a nice smile, that’s part of the payment.`, choices: [{ label: `Pay ${rp(r.price)}`, go: () => this.buy(n, id, r.price) }, { label: 'No, thanks', go: () => this.shop(n) }] };
    const said = r.state === 'counter'
      ? `${r.patience > 50 ? 'Hmm.' : 'You drive a hard bargain.'} ${rp(r.price)}, and I’ll pick you good ones. (${r.left === 1 ? 'last offer' : `${r.left} offers left`})`
      : r.patience ? `${rp(r.price)}, and not another word.` : `Let’s stop here. It’s ${rp(r.price)}, same as for everyone.`;
    return this.bid(n, id, said);
  }

  buy(n, id, ask) {
    const eco = this.eco, given = eco.tender(ask);
    if (!eco.pay(ask, n.name, 'pay', GOODS[id].name)) return this.short(n, ask);
    const back = eco.change(ask, given);
    eco.put(id);
    this.story.bonds?.touch(n.id, 'buy', n.name); this.story.handover?.begin(n, { gives: 'hold_note', gets: 'hold_bag' });
    this.deals.delete(n.id + ':' + id);
    this.after();
    this.story.toast(back ? `You hand over ${rp(given)}, you get ${rp(back)} back` : `Paid ${rp(ask)}, exact change`, 3600);
    return { text: `${GOODS[id].name}, for you. Terima kasih!`, choices: [{ label: 'Something else', go: () => this.shop(n) }, { label: 'Thank you', go: () => null }] };
  }

  short(n, ask) {
    return { text: `You are ${rp(ask - this.eco.balance)} short. ${this.till ? `The cash machine is ${this.story.town.till.at}.` : 'Come back whenever you like.'}`, choices: [{ label: 'All right', go: () => null }] };
  }

  tips(n) {
    return { text: 'You don’t have to. A thank-you will do.', choices: [...[5000, 10000, 20000].map(v => ({ label: rp(v), go: () => this.tipped(n, v) })), { label: 'Just thank you', go: () => null }] };
  }

  tipped(n, amount) {
    if (!this.eco.tip(amount, n.name)) return this.short(n, amount);
    this.after();
    this.story.bonds?.touch(n.id, 'tip', n.name);
    if (!this.deed('tip', n.id, rp(amount))) return { text: 'Again? Keep it, you’ve spoiled me already. Well… thank you.', choices: [] };
    return { text: 'Terima kasih. This goes in the neighbourhood box, for the school.', choices: [] };
  }

  give(n) {
    return { text: this.greeting(n) + 'Palm roofs are redone every season. Everyone gives what they like, and nobody looks at how much.', choices: [...[10000, 20000, 50000].map(v => ({ label: rp(v), go: () => {
      if (!this.eco.pay(v, 'Temple', 'gift')) return this.short(n, v);
      this.after();
      this.deed('gift', n.id, rp(v));
      this.story.bonds?.touch(n.id, 'gift', n.name);
      return { text: 'Suksma. It will turn into palm, wood and time.', choices: [] };
    } })), { label: 'Another time', go: () => null }] };
  }

  /// What a paid errand brings (`pay` in the town's quests.json). Those about water, offerings and the procession have
  /// none: one helps, that is all.
  wage(pay, who) {
    const got = this.eco.receive(pay, who, 'work', 'A favour done');
    if (got) this.after();
    return got;
  }

  /// Filling a tank: `litres` missing, sold by `n`. Whoever cannot pay is not left by the road.
  /// The one who sells petrol also has a box of spanners, and a cousin with spare mirrors.
  mend(n, asks, what, done) {
    const cost = round(asks), poor = cost > this.eco.balance;
    return { text: `${what ? what + '. ' : ''}Aduh, what happened? ${poor ? `That’s ${rp(cost)} of parts, and you don’t have it. Come back when you do.` : `I have the parts. ${rp(cost)}, and it’s like new.`}`,
      choices: [...(poor ? [] : [{ label: `Repair it, ${rp(cost)}`, go: () => { if (this.eco.pay(cost, n.name, 'vehicle', 'Repair')) { done(); this.after(); this.story.handover?.begin(n, { gives: 'hold_note' }); } return null; } }]), { label: 'It still runs', go: () => null }] };
  }

  fuel(n, litres, fill) {
    const cost = round(litres * 12000), poor = cost > this.eco.balance;
    return { text: poor ? `A full tank would be ${rp(cost)}. You don’t have that? Take a litre, you’ll owe me a smile.` : `${litres.toFixed(1)} litres short: ${rp(cost)} for a full tank.`,
      choices: [poor ? { label: 'Thanks for the litre', go: () => { fill(1); return null; } } : { label: `Pay ${rp(cost)}`, go: () => { if (this.eco.pay(cost, n.name, 'fuel', 'Fill it up')) { fill(litres); this.after(); this.story.handover?.begin(n, { gives: 'hold_note' }); } return null; } }, { label: 'No, thanks', go: () => null }] };
  }

  // ------------------------------------------------------------------------------ the cash machine

  atTill(x, z) { return !!this.till && Math.hypot(this.till.x - x, this.till.z - z) < 2.4; }

  machine() {
    const { bank } = this.eco.s;
    return { text: `Travel account (made up): ${rp(bank)}. Game fee: ${rp(FEE)} per withdrawal.`,
      choices: [...[100000, 300000, 500000].map(v => ({ label: rp(v), go: () => {
        const r = this.eco.atm(v);
        if (r.ok) { this.after(); return { text: `${notes(v).map(([n, k]) => `${k} × ${rp(n)}`).join(', ')}. Fee: ${rp(r.fee)}. ${rp(this.eco.s.bank)} left.`, choices: [{ label: 'Done', go: () => null }] }; }
        return { text: r.why === 'full' ? 'Your wallet is full.' : 'There isn’t enough left on the account.', choices: [{ label: 'Come back later', go: () => this.machine() }] };
      } })), { label: 'Done', go: () => null }] };
  }

  // ------------------------------------------------------------------------------ the wheel

  after() { this.story.save(); this.ui(); }

  /// Uses one thing: given to whoever stands near, else eaten or drunk. A thing that is neither stays in the bag.
  use(id) {
    const s = this.story, g = GOODS[id], n = s.near && s.near.role ? s.near : null;
    if (!this.eco.hold(id)) return;
    if (g.wears) { s.wear(g.wears); return; }
    if (g.kind === 'cream') { this.eco.put(id, -1); s.states?.cream(); s.act?.('rub', null); this.after(); return; }
    if (g.alcohol) { this.story.drunk.sip(id, g, this.eco); return; }
    if (n) {
      this.eco.put(id, -1); s.handover?.begin(n, { gives: 'hold_bag' });
      if (!this.deed('share', n.id, `${g.name} for ${n.name}`)) s.toast(`${g.name} for ${n.name}. Terima kasih!`, 2600);
    } else if (g.kind === 'thing') { s.toast(g.keeps || 'Keep it for someone who surfs.', 2600); return; } else { this.taste(id); return; }
    this.after();
  }

  /// Eats or drinks one thing out of the bag, whoever stands near.
  taste(id) {
    const s = this.story, g = GOODS[id]; if (!this.eco.hold(id)) return;
    if (g.alcohol) { s.drunk.sip(id, g, this.eco); return; }
    this.eco.put(id, -1); s.drunk.eat(g.kind); s.body.feed(id); if (g.kind === 'drink') s.states?.drank();
    s.act(g.kind === 'drink' ? 'drink' : 'eat', g.hold || (g.kind === 'drink' ? 'hold_bottle' : 'hold_fruit'), { bag: true });
    s.toast(g.kind === 'drink' ? `${g.name}: nice and cold.` : `${g.name}: enak!`, 2600);
    this.after();
  }

  show(on) {
    this.open = on;
    $('story-wheel').hidden = !on;
    $('story-bag').setAttribute('aria-expanded', String(on));
    if (on) { this.story.close(); this.draw(); }
  }

  ui() {
    const low = this.story.s.gauges.some(v => v < LOW), bag = $('story-bag');
    bag.querySelector('b').textContent = rp(this.eco.balance);
    this.story.board?.purse(this.eco.balance);
    bag.classList.toggle('low', low);
    bag.setAttribute('aria-label', `Item wheel, ${rp(this.eco.balance)}${low ? ', one gauge is low' : ''}`);
    if (this.open) this.draw();
  }

  draw() {
    const s = this.story, held = Object.keys(GOODS).filter(id => this.eco.hold(id)), giving = s.near?.role ? s.near.name : null;
    const ring = $('story-wheel-ring'), hint = $('story-wheel-hint'), slots = Math.max(6, held.length), verb = g => (g.wears ? (s.wears(g.wears) ? 'Take off' : 'Put on') : g.alcohol ? 'Drink' : giving ? 'Give to ' + giving : g.kind === 'drink' ? 'Drink' : g.kind === 'food' ? 'Eat' : 'Keep');
    const said = !held.length ? 'Your bag is empty' : giving ? `Tap: give to ${giving}` : 'Tap: eat or drink';
    ring.classList.toggle('full', slots > 8);
    ring.replaceChildren(...Array.from({ length: slots }, (_, i) => {
      const id = held[i], el = document.createElement(id ? 'button' : 'span'), a = i / slots * Math.PI * 2 - Math.PI / 2;
      el.style.left = 50 + Math.cos(a) * 34.5 + '%'; el.style.top = 50 + Math.sin(a) * 34.5 + '%';
      if (!id) return el;
      const g = GOODS[id];
      el.innerHTML = `${art(id)}<em>${this.eco.hold(id)}</em>`;
      el.onpointerenter = el.onfocus = () => { hint.textContent = `${g.name}: ${verb(g).toLowerCase()}`; }; el.onpointerleave = el.onblur = () => { hint.textContent = said; };
      el.setAttribute('aria-label', `${g.name}, ${this.eco.hold(id)}. ${verb(g)}`);
      el.onclick = () => this.use(id);
      return el;
    }));
    $('story-wheel-sum').textContent = rp(this.eco.balance);
    hint.textContent = said;
    // round the wheel, the rim of the small map: the three harmonies
    $('story-wheel-arcs').innerHTML = HARMONIES.map(([, colour], i) => { const v = s.s.gauges[i], long = ARC / (Math.PI * 2) * 360, arc = (part, stroke) => `<circle cx="150" cy="150" r="144" pathLength="360" stroke="${stroke}" stroke-dasharray="${(long * part).toFixed(1)} 360" transform="rotate(${(arcOf(i) * 180 / Math.PI).toFixed(1)} 150 150)"/>`; return arc(1, 'rgba(255,255,255,.14)') + arc(Math.max(0.02, v / 100), v < LOW ? ALARM : colour); }).join('');
    $('story-wheel-notes').replaceChildren(...notes(this.eco.balance).slice(0, 5).map(([v, k]) => { const el = document.createElement('i'); el.dataset.v = v; el.textContent = `${k} × ${v >= 1000 ? v / 1000 + 'k' : v}`; return el; }));
    $('story-wheel-gauges').replaceChildren(...['Parahyangan', 'Pawongan', 'Palemahan'].map((name, i) => {
      const v = s.s.gauges[i], el = document.createElement('div');
      el.className = 'gauge' + (v < LOW ? ' low' : ''); el.dataset.gauge = name.toLowerCase();
      el.innerHTML = `<span>${name}</span><b><i style="width:${v}%"></i></b><em>${v < LOW ? SVG(ALERT, 'alert') : ''}${Math.round(v)}</em>`;
      return el;
    }));
    $('story-wheel-log').replaceChildren(...this.eco.s.log.slice(-4).reverse().map(([, sum, who, what]) => { const li = document.createElement('li'); li.innerHTML = '<span></span><b></b>'; li.firstChild.textContent = what || who; li.lastChild.textContent = (sum > 0 ? '+' : '') + rp(sum); return li; }));
  }
}
