// Island Story: rupiah, prices, bargaining and what the village thinks of it all.
//
// `Economy` is the wallet: whole rupiah only, never below zero, never above a ceiling, the last fifty movements written
// down. It knows nothing of the page. `Bazaar` puts it in the town: who sells what, tips and gifts, the cash machine and
// the wheel that holds the things, the money and the three gauges. The money is the game's own: no real note is shown.
//
// Offerings are not goods. A canang is made to be given; nobody here sells one and nobody will buy one from the visitor.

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
  nasi: { name: 'Nasi campur', base: 35000, kind: 'food', hold: 'hold_plate', icon: '<path d="M3 12h18a9 9 0 0 1-18 0zM7 12a5 5 0 0 1 10 0M12 4v2"/>' },
  jeruk: { name: 'Es jeruk', base: 12000, kind: 'drink', hold: 'hold_glass', icon: '<path d="M6 7h12l-2 14H8zM7 12h10M14 7l2-5"/>' },
  air: { name: 'Eau', base: 6000, kind: 'drink', icon: '<path d="M10 2h4v4l2 3v12H8V9l2-3zM8 13h8"/>' },
  manggis: { name: 'Mangoustans', base: 30000, kind: 'food', icon: '<circle cx="12" cy="14" r="7"/><path d="M8 7c2 2 6 2 8 0M12 3v4"/>' },
  pisang: { name: 'Bananes', base: 15000, kind: 'food', icon: '<path d="M5 5c0 9 6 14 14 13-1 2-3 3-6 3C7 21 3 14 5 5zM5 5l2-1"/>' },
  rambutan: { name: 'Ramboutans', base: 20000, kind: 'food', icon: '<circle cx="12" cy="13" r="6"/><path d="M12 3v3M4 13H2M22 13h-2M6 7L4 5M18 7l2-2M6 19l-2 2M18 19l2 2"/>' },
  beras: { name: 'Riz rouge', base: 25000, kind: 'food', hold: 'hold_plate', icon: '<path d="M7 7c-4 5-4 14 5 14s9-9 5-14zM8 3h8l-1 4H9z"/>' },
  ikan: { name: 'Poisson du jour', base: 40000, kind: 'food', hold: 'hold_plate', icon: '<path d="M3 12c4-7 11-7 14 0-3 7-10 7-14 0zM17 12l4-4v8zM8 11h.01"/>' },
  sate: { name: 'Sate lilit', base: 40000, kind: 'food', hold: 'hold_plate', icon: '<path d="M4 20L14 10M8 22l8-8M10 8c2-3 5-4 7-3s2 4 0 6-4 3-6 2-2-3-1-5z"/>' },
  betutu: { name: 'Ayam betutu', base: 55000, kind: 'food', hold: 'hold_plate', icon: '<path d="M8 15c-3-3-2-9 3-10s9 3 7 7-7 6-10 3zM8 15l-4 4M3 18l2 3"/>' },
  tipat: { name: 'Tipat cantok', base: 20000, kind: 'food', hold: 'hold_plate', icon: '<path d="M12 3l7 7-7 7-7-7zM8.500 6.500l7 7M15.500 6.500l-7 7M4 20h16"/>' },
  injin: { name: 'Bubur injin', base: 18000, kind: 'food', hold: 'hold_plate', icon: '<path d="M3 11h18a9 9 0 0 1-18 0zM8 8c1-2 3-1 4-3M13 8c1-1 2-1 3-2"/>' },
  laklak: { name: 'Jaje laklak', base: 15000, kind: 'food', hold: 'hold_plate', icon: '<circle cx="8" cy="9" r="4"/><circle cx="16" cy="9" r="4"/><circle cx="12" cy="16" r="4"/>' },
  kelapa: { name: 'Kelapa muda', base: 20000, kind: 'drink', hold: 'hold_glass', icon: '<path d="M5 12a7 7 0 1 0 14 0c0-3-3-5-7-5s-7 2-7 5zM12 7l3-5"/>' },
  kopi: { name: 'Kopi Bali', base: 10000, kind: 'drink', hold: 'hold_glass', icon: '<path d="M6 9h10v7a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4zM16 11h2a2 2 0 0 1 0 5h-2M9 3v3M13 3v3"/>' },
  americano: { name: 'Americano', base: 15000, kind: 'drink', hold: 'hold_glass', icon: '<path d="M5 9h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11h2a2 2 0 0 1 0 5h-2M8 3v3M12 3v3"/>' },
  cappuccino: { name: 'Cappuccino', base: 20000, kind: 'drink', hold: 'hold_glass', icon: '<path d="M5 10h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 12h2a2 2 0 0 1 0 5h-2M5 10c0-4 11-4 11 0"/>' },
  kopisusu: { name: 'Es kopi susu', base: 20000, kind: 'drink', hold: 'hold_glass', icon: '<path d="M7 6h10l-1 15H8zM7.500 12h9M14 6l2-4"/>' },
  serundeng: { name: 'Nasi ayam serundeng', base: 35000, kind: 'food', hold: 'hold_plate', icon: '<path d="M3 12h18a9 9 0 0 1-18 0zM6 12a4 4 0 0 1 8 0M16 11l3-5"/>' },
  mie: { name: 'Mie goreng', base: 28000, kind: 'food', hold: 'hold_plate', icon: '<path d="M3 12h18a9 9 0 0 1-18 0zM6 12c1-4 3-4 4 0M10 12c1-4 3-4 4 0M14 12c1-4 3-4 4 0"/>' },
  kentang: { name: 'Frites', base: 22000, kind: 'food', hold: 'hold_plate', icon: '<path d="M6 11h12l-2 10H8zM8 11V5M11 11V3M14 11V4M17 11V6"/>' },
  gorengan: { name: 'Pisang goreng', base: 18000, kind: 'food', hold: 'hold_plate', icon: '<path d="M4 15c6 2 11 0 14-7 3 8-6 15-14 7zM5 10c4 1 7-1 9-5"/>' },
  roti: { name: 'Roti bakar', base: 20000, kind: 'food', hold: 'hold_plate', icon: '<path d="M5 9a3 3 0 0 1 3-4h8a3 3 0 0 1 3 4v11H5zM8 11h8M8 15h8"/>' },
  jagung: { name: 'Maïs grillé', base: 15000, kind: 'food', hold: 'hold_fruit', icon: '<path d="M9 21c-2-6-1-14 3-18 4 4 5 12 3 18zM12 5v15M9 10h6M9 15h6"/>' },
  keripik: { name: 'Keripik de banane', base: 12000, kind: 'food', icon: '<path d="M6 4l12-1-1 18H7zM9 9h6M9 13h6"/>' },
  lilin: { name: 'Wax de surf', base: 25000, kind: 'thing', icon: '<path d="M5 9l7-4 7 4v7l-7 4-7-4zM5 9l7 4 7-4M12 13v7"/>' },
  // alcohol: points added to the level of js/drunk.js. doubt: nobody knows what is in the bottle
  tuak: { name: 'Tuak', base: 15000, kind: 'alcohol', alcohol: 14, icon: '<path d="M8 3h8v4l-1 1v11a2 2 0 0 1-6 0V8L8 7zM9 13h6"/>' },
  arak: { name: 'Arak du village', base: 60000, kind: 'alcohol', alcohol: 26, icon: '<path d="M10 2h4v5l3 4v10H7V11l3-4zM7 13h10v5H7z"/>' },
  arakgelap: { name: 'Arak sans étiquette', base: 30000, kind: 'alcohol', alcohol: 30, doubt: true, icon: '<path d="M10 2h4v5l3 4v10H7V11l3-4zM10.5 14a1.5 1.5 0 1 1 1.5 1.6v.9M12 18.5h.01"/>' },
  bir: { name: 'Lintang Lager', base: 35000, kind: 'alcohol', alcohol: 12, icon: '<path d="M10 2h4v6l2 3v11H8V11l2-3zM8 14h8M12 16l.6 1.2 1.4.2-1 1 .2 1.4-1.2-.7-1.2.7.2-1.4-1-1 1.4-.2z"/>' },
};
/// Whether a real name, brand or sign may be shown as it is: only with a written agreement (data/clearances.json).
export const cleared = (clearances, id) => { const c = clearances?.[id]; return !!c && c.cleared === true && typeof c.proof === 'string' && !!c.proof.trim() && typeof c.mark === 'string'; };
/// The name on the beer: the real brand once cleared, else a made-up one.
export const beer = clearances => (cleared(clearances, 'beer') ? clearances.beer.mark : 'Lintang Lager');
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

export const KINDS = ['pay', 'receive', 'tip', 'gift', 'atm', 'fee', 'fine', 'care', 'meal', 'clothes', 'ride', 'delivery', 'vehicle', 'work', 'fuel', 'reward', 'gym'];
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

  tip(amount, who) { return this.pay(amount, who, 'tip'); }
  haggle(base, attempts, how) { return haggle(base, attempts, how); }

  /// Cash from the savings, by steps of Rp 50.000, for a made-up fee taken from the savings too.
  atm(amount) {
    const no = why => ({ ok: false, why, got: 0, fee: 0 });
    if (!whole(amount) || amount % STEP || amount > MOST) return no('sum');
    if (amount + FEE > this.s.bank) return no('savings');
    if (amount > CEILING - this.s.rp) return no('full');
    this.s.bank -= amount + FEE;
    this.receive(amount, 'Distributeur', 'atm', 'Retrait');
    this.write('fee', -FEE, 'Distributeur', 'Frais, sur le compte');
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
const COLD = ['Le temple se souvient de tout, même des pas trop pressés. Commence par baisser la voix.', 'On parle de toi au banjar, et pas pour te féliciter.', 'La terre d’ici n’aime pas qu’on la bouscule. Moi non plus.'];
const WARM = ['Les prêtres ont demandé qui tu étais. C’est bon signe.', 'Ah, te voilà ! On garde toujours une place pour toi.', 'Les champs disent du bien de toi. Et ils ne mentent pas.'];
const SVG = (inside, name = '') => `<svg viewBox="0 0 24 24" aria-hidden="true"${name ? ` class="${name}"` : ''}>${inside}</svg>`;
const ALERT = '<path d="M12 3L2 21h20zM12 10v5M12 18h.01"/>';

export class Bazaar {
  constructor(story) {
    this.story = story;
    GOODS.bir.name = beer(story.w.clearances);
    this.eco = new Economy(story.s.purse);
    this.shops = story.town.shops;
    this.till = story.town.till && (story.town.scene.props.find(p => p.model === 'atm') || story.town.till);     // the machine itself
    this.open = false;
    this.deals = new Map();
    this.bind();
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
  fine(amount) { return this.charge(amount, 'Amende', 'fine'); }
  care(amount) { this.wait(600); return this.charge(amount, 'Soins', 'care'); }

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
    if (this.shops[n.id]) out.push({ label: 'Voir ce que tu vends', go: () => this.shop(n) });
    if (thanks === 'temple') out.push({ label: 'Donner pour le temple', go: () => this.give(n) });
    else if (thanks !== 'none') out.push({ label: 'Laisser un pourboire', go: () => this.tips(n) });
    return out;
  }

  asks(n, id) { const { dear, zone } = this.shops[n.id]; return price(id, { dear, zone, sky: this.story.hour || this.story.sky || 'day', gauge: this.gaugeOf(n) }); }

  shop(n) {
    const shop = this.shops[n.id];
    const goods = shop.goods.map(id => ({ label: `${GOODS[id].name} · ${rp(this.asks(n, id))}`, go: () => this.bid(n, id) }));
    const extra = shop.canang ? [{ label: 'Des canang, à revendre ?', go: () => this.refuse(n) }] : [];
    return { text: this.greeting(n) + shop.hello, choices: [...goods, ...extra, { label: 'Rien, merci', go: () => null }] };
  }

  refuse(n) {
    return { text: 'Un canang ne se revend pas. On le tresse, on le donne, et le vent fait le reste. Viens plutôt regarder faire, demain à l’aube.', choices: [{ label: 'Je comprends', go: () => this.shop(n) }] };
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
      if (drunk.b >= 75) return { clear: true, text: 'Non. Tu as assez bu. Je te sers de l’eau, et tu rentres à pied.', choices: [{ label: 'D’accord', go: () => null }] };
      if (!drunk.s.adult) return drunk.notice(() => this.bid(n, id));
    }
    const shop = this.shops[n.id], deal = shop.bargains ? this.bargain(n, id) : null, ask = deal ? deal.price : this.asks(n, id), g = GOODS[id];
    const take = { label: `Payer ${rp(ask)}`, go: () => this.buy(n, id, ask) }, leave = { label: 'Non merci', go: () => this.shop(n) };
    if (!shop.bargains) return { text: `${g.name} : ${rp(ask)}. Prix du tableau.`, choices: [take, leave] };
    const b = deal, talk = b.state === 'open' || b.state === 'counter';
    const offers = talk ? [0.85, 0.7].map(k => round(b.price * k)).filter(v => v < b.price).map(v => ({ label: `Proposer ${rp(v)}`, go: () => this.answer(n, id, b, v) })) : [];
    return { text: said || `${g.name} : ${rp(ask)}. ${b.state === 'open' ? 'C’est le premier prix, pas le dernier.' : 'On en était là, je n’ai pas oublié.'}`, choices: [take, ...offers, leave] };
  }

  answer(n, id, b, offered) {
    const r = b.offer(offered);
    if (r.state === 'deal') return { text: `Va pour ${rp(r.price)}. Tu as le sourire, c’est déjà ça de payé.`, choices: [{ label: `Payer ${rp(r.price)}`, go: () => this.buy(n, id, r.price) }, { label: 'Non merci', go: () => this.shop(n) }] };
    const said = r.state === 'counter'
      ? `${r.patience > 50 ? 'Hmm.' : 'Tu tires fort sur la corde.'} ${rp(r.price)}, et je t’en choisis de beaux. (${r.left === 1 ? 'dernière offre' : `${r.left} offres`})`
      : r.patience ? `${rp(r.price)}, et on n’en parle plus.` : `On s’arrête là. C’est ${rp(r.price)}, comme pour tout le monde.`;
    return this.bid(n, id, said);
  }

  buy(n, id, ask) {
    const eco = this.eco, given = eco.tender(ask);
    if (!eco.pay(ask, n.name, 'pay', GOODS[id].name)) return this.short(n, ask);
    const back = eco.change(ask, given);
    eco.put(id);
    this.story.bonds?.touch(n.id, 'buy', n.name);
    this.deals.delete(n.id + ':' + id);
    this.after();
    this.story.toast(back ? `Tu donnes ${rp(given)}, on te rend ${rp(back)}` : `Payé ${rp(ask)}, compte juste`, 3600);
    return { text: `${GOODS[id].name}, pour toi. Terima kasih !`, choices: [{ label: 'Autre chose', go: () => this.shop(n) }, { label: 'Merci', go: () => null }] };
  }

  short(n, ask) {
    return { text: `Il te manque ${rp(ask - this.eco.balance)}. ${this.till ? `Le distributeur est ${this.story.town.till.at}.` : 'Reviens quand tu veux.'}`, choices: [{ label: 'D’accord', go: () => null }] };
  }

  tips(n) {
    return { text: 'Rien ne t’y oblige. Un merci suffit aussi.', choices: [...[5000, 10000, 20000].map(v => ({ label: rp(v), go: () => this.tipped(n, v) })), { label: 'Juste merci', go: () => null }] };
  }

  tipped(n, amount) {
    if (!this.eco.tip(amount, n.name)) return this.short(n, amount);
    this.after();
    this.story.bonds?.touch(n.id, 'tip', n.name);
    if (!this.deed('tip', n.id, rp(amount))) return { text: 'Encore ? Garde-le, tu m’as déjà gâté. Bon… merci.', choices: [] };
    return { text: 'Terima kasih. Ça ira dans la boîte du quartier, pour l’école.', choices: [] };
  }

  give(n) {
    return { text: this.greeting(n) + 'Les toits de palme se refont chaque saison. Chacun donne ce qu’il veut, et personne ne regarde combien.', choices: [...[10000, 20000, 50000].map(v => ({ label: rp(v), go: () => {
      if (!this.eco.pay(v, 'Temple', 'gift')) return this.short(n, v);
      this.after();
      this.deed('gift', n.id, rp(v));
      this.story.bonds?.touch(n.id, 'gift', n.name);
      return { text: 'Suksma. Ce sera de la palme, du bois et du temps.', choices: [] };
    } })), { label: 'Une autre fois', go: () => null }] };
  }

  /// What a paid errand brings (`pay` in the town's quests.json). Those about water, offerings and the procession have
  /// none: one helps, that is all.
  wage(pay, who) {
    const got = this.eco.receive(pay, who, 'work', 'Service rendu');
    if (got) this.after();
    return got;
  }

  /// Filling a tank: `litres` missing, sold by `n`. Whoever cannot pay is not left by the road.
  fuel(n, litres, fill) {
    const cost = round(litres * 12000), poor = cost > this.eco.balance;
    return { text: poor ? `Le plein ferait ${rp(cost)}. Tu n’as pas ça ? Prends un litre, tu me rendras un sourire.` : `Il manque ${litres.toFixed(1).replace('.', ',')} litres : ${rp(cost)} pour le plein.`,
      choices: [poor ? { label: 'Merci pour le litre', go: () => { fill(1); return null; } } : { label: `Payer ${rp(cost)}`, go: () => { if (this.eco.pay(cost, n.name, 'fuel', 'Le plein')) { fill(litres); this.after(); } return null; } }, { label: 'Non merci', go: () => null }] };
  }

  // ------------------------------------------------------------------------------ the cash machine

  atTill(x, z) { return !!this.till && Math.hypot(this.till.x - x, this.till.z - z) < 2.4; }

  machine() {
    const { bank } = this.eco.s;
    return { text: `Compte de voyage (fictif) : ${rp(bank)}. Frais du jeu : ${rp(FEE)} par retrait.`,
      choices: [...[100000, 300000, 500000].map(v => ({ label: rp(v), go: () => {
        const r = this.eco.atm(v);
        if (r.ok) { this.after(); return { text: `${notes(v).map(([n, k]) => `${k} × ${rp(n)}`).join(', ')}. Frais : ${rp(r.fee)}. Il reste ${rp(this.eco.s.bank)}.`, choices: [{ label: 'Terminer', go: () => null }] }; }
        return { text: r.why === 'full' ? 'Ton portefeuille est plein.' : 'Il ne reste pas assez sur le compte.', choices: [{ label: 'Revenir', go: () => this.machine() }] };
      } })), { label: 'Terminer', go: () => null }] };
  }

  // ------------------------------------------------------------------------------ the wheel

  after() { this.story.save(); this.ui(); }

  /// Uses one thing: given to whoever stands near, else eaten or drunk. A thing that is neither stays in the bag.
  use(id) {
    const s = this.story, g = GOODS[id], n = s.near && s.near.role ? s.near : null;
    if (!this.eco.hold(id)) return;
    if (g.alcohol) { this.story.drunk.sip(id, g, this.eco); return; }
    if (n) {
      this.eco.put(id, -1);
      if (!this.deed('share', n.id, `${g.name} pour ${n.name}`)) s.toast(`${g.name} pour ${n.name}. Terima kasih !`, 2600);
    } else if (g.kind === 'thing') { s.toast('Garde-la pour quelqu’un qui surfe.', 2600); return; } else {
      this.eco.put(id, -1);
      s.drunk.eat(g.kind); s.body.feed(id);
      s.act(g.kind === 'drink' ? 'drink' : 'eat', g.hold || (g.kind === 'drink' ? 'hold_bottle' : 'hold_fruit'), { bag: true });
      s.toast(g.kind === 'drink' ? `${g.name} : bien frais.` : `${g.name} : enak !`, 2600);
    }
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
    bag.classList.toggle('low', low);
    bag.setAttribute('aria-label', `Roue d’objets, ${rp(this.eco.balance)}${low ? ', une jauge est basse' : ''}`);
    if (this.open) this.draw();
  }

  draw() {
    const s = this.story, held = Object.keys(GOODS).filter(id => this.eco.hold(id)), giving = s.near?.role ? s.near.name : null;
    const ring = $('story-wheel-ring'), slots = Math.max(6, held.length);
    ring.classList.toggle('full', slots > 10);
    ring.replaceChildren(...Array.from({ length: slots }, (_, i) => {
      const id = held[i], el = document.createElement(id ? 'button' : 'span'), a = i / slots * Math.PI * 2 - Math.PI / 2;
      el.style.left = 50 + Math.cos(a) * 39 + '%'; el.style.top = 50 + Math.sin(a) * 39 + '%';
      if (!id) return el;
      const g = GOODS[id];
      el.innerHTML = `${SVG(g.icon)}<em>${this.eco.hold(id)}</em><small>${g.name}</small>`;
      el.setAttribute('aria-label', `${g.name}, ${this.eco.hold(id)}. ${g.alcohol ? 'Boire' : giving ? 'Offrir à ' + giving : g.kind === 'drink' ? 'Boire' : g.kind === 'food' ? 'Manger' : 'Garder'}`);
      el.onclick = () => this.use(id);
      return el;
    }));
    $('story-wheel-sum').textContent = rp(this.eco.balance);
    $('story-wheel-hint').textContent = !held.length ? 'Le sac est vide' : giving ? `Toucher : offrir à ${giving}` : 'Toucher : manger ou boire';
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
