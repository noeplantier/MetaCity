// Island Story: the shops of the town. Each keeps something one can really use: clothes one tries on before buying and
// keeps for good, drinks and snacks for the road, surf things, a scooter of one's own, a table at the warung (table.js).
// Which shops a town has is in its folder (places.json, `store`): `x`, `z`, `r`: where one stands before it; `keeper`: who
// holds it; `dear`: how its prices compare with the market's. Prices are the game's; shops, keepers and goods are made up.
import { GOODS, asked, rp } from './economy.js';
import { OUTFIT_PRICE, PIECES, STYLES, mayWear } from './cast.js';
import { NAMES } from './riding.js';
import { button, esc } from './drawer.js';
import { art } from './goods-art.js';
import { named } from './town.js';

/// What the warung serves, and what one is told of it.
export const MENU = {
  nasi: 'Rice, sweet tempeh, bean lawar, egg, sate and sambal, served on a leaf.',
  sate: 'Minced fish with coconut and lime, pressed onto lemongrass stalks and grilled.',
  betutu: 'Chicken rubbed with basa genep, cooked for hours in its leaf.',
  tipat: 'Rice cooked in a woven basket, crisp vegetables, peanut sauce.',
  injin: 'Warm black rice, coconut milk and banana.',
  laklak: 'Little pandan rice pancakes, grated coconut and palm sugar.',
  kopi: 'Finely ground, poured boiling. You wait for the grounds to settle.',
  haribaik: 'A sachet, boiling water, a spoon left standing in the glass. The whole island runs on it.',
  jeruk: 'Pressed mandarins and ice.',
  kelapa: 'A nut opened with one stroke of the blade. You drink it, then you scrape it.',
  air: 'Nice and cold.',
};
/// What other houses serve, those whose store has a `menu` of its own (places.json); MENU for the rest.
export const SERVED = { ...MENU,
  serundeng: 'Fried chicken, coconut grated and toasted with spices, rice and sambal.',
  mie: 'Wok-fried noodles, cabbage, a fried egg, a handful of keripik.',
  kentang: 'In their basket, with paper and a sauce that bites a little.',
  gorengan: 'Banana fritters, piping hot, palm sugar on top.',
  roti: 'Bread toasted in butter, chocolate and condensed milk. You share, or pretend to.',
  americano: 'Long and straightforward. The sea does the rest.',
  cappuccino: 'Thick foam, served on a round of wood.',
  kopisusu: 'Coffee, milk, palm sugar and a lot of ice.',
  jagung: 'Grilled over embers, butter, chilli and lime.',
  rosella: 'Hibiscus steeped overnight, lime, soda. Nothing in it that you’d regret.',
  sloki: 'Rice arak, clear as water. It is not water.',
  tuakgelas: 'Palm wine tapped this morning, cloudy, a little sour, still working.',
  birgelas: 'Cold, with two fingers of foam.',
  sour: 'Arak, passion fruit, lime and egg white, shaken until the tin freezes to the hand.',
  mule: 'Arak, tamarind, ginger beer and crushed ice, in a copper mug.',
  pandan: 'Arak infused with pandan leaf, lime, soda. Green, and proud of it.',
};
export const DRINKS = ['kopi', 'haribaik', 'jeruk', 'kelapa', 'air', 'americano', 'cappuccino', 'kopisusu'];
/// What one may order in the house `store`.
export const menuOf = store => store?.menu || Object.keys(MENU);

/// Second-hand scooters: the body each has (riding.js), and what it costs second hand.
export const MOTORS = { flat: 1150000, city: 1250000, sharp: 1400000, touring: 1650000 };
export const PAINTS = [['#c9402f', 'sambal red'], ['#2f8f86', 'rice-field green'], ['#e8a21f', 'turmeric'], ['#2b3340', 'midnight blue'], ['#efe9dc', 'rice white']];
export const REPAINT = 90000, TRADE = 0.4;
const NOTES_ON = { flat: 'Flat deck: the shopping fits between your feet.', city: 'Light, it slips through anywhere.', sharp: 'Lively. The belt is new.', touring: 'Wide and soft, made for long roads.' };
const price = v => `<strong>${rp(v)}</strong>`, plainName = look => NAMES[look].replace(/^l[ea] /, '').replace(/^./, c => c.toUpperCase());

/// What a garment looks like on its card, in its own colours.
export function garment(id) {
  const style = STYLES.find(s => s.id === id), piece = PIECES.find(p => p.id === id), t = style ? style.tone : piece.wear;
  const batik = c => `<path d="M14 30h20M13 36h22M12 42h24" stroke="${c}" stroke-width="1.500" stroke-dasharray="1.500 3" stroke-linecap="round"/>`, top = c => `<path d="M17 6l7 3 7-3 9 6-4 7-4-2v11H16V17l-4 2-4-7z" fill="${c}"/>`;
  const legs = (kind, c, pattern, y = 0) => (kind === 'sarong' ? `<path transform="translate(0 ${y})" d="M15 14h18l5 28H10z" fill="${c}"/><path transform="translate(0 ${y})" d="M22 14l-4 28" stroke="#fff" stroke-opacity="0.350" stroke-width="1.500"/>${pattern ? `<g transform="translate(0 ${y - 8})">${batik('#e8c27a')}</g>` : ''}`
    : `<path transform="translate(0 ${y})" d="M14 12h20l2 ${kind === 'shorts' ? 16 : 30}h-9l-3-12-3 12h-9z" fill="${c}"/>`);
  let art;
  if (style) art = `<g transform="translate(4 0) scale(0.84)">${t.topKind === 'bare' ? '<path d="M17 6l7 3 7-3 5 5-3 17H15l-3-17z" fill="#b9835c"/>' : top(t.top)}</g><g transform="translate(6 16) scale(0.74)">${legs(t.bottomKind, t.bottom, t.pattern)}</g>`;
  else if (piece.slot === 'top') art = `<g transform="translate(0 6)">${top(t.top)}${t.topKind === 'shirt' ? '<path d="M24 9v19M21 7l3 5 3-5" stroke="#fff" stroke-opacity="0.550" stroke-width="1.300" fill="none"/>' : ''}</g>`;
  else if (piece.slot === 'bottom') art = legs(t.bottomKind, t.bottom, t.pattern);
  else art = { hat: `<ellipse cx="24" cy="31" rx="20" ry="6" fill="${t.accent}"/><path d="M14 30c0-12 4-16 10-16s10 4 10 16c-6 3-14 3-20 0z" fill="${t.accent}"/><path d="M14 27c6 3 14 3 20 0v3c-6 3-14 3-20 0z" fill="#5b2a4e"/>`, cap: `<path d="M9 28c0-11 6-15 14-15s14 4 14 15z" fill="${t.accent}"/><path d="M34 26c6 0 10 2 11 5-4-1-9-1-14 0z" fill="${t.accent}"/><path d="M23 13v15" stroke="#fff" stroke-opacity="0.400"/>`,
    bandana: `<path d="M8 26c6-10 26-10 32 0-6 5-26 5-32 0z" fill="${t.accent}"/><path d="M38 27l8 3-3 5-7-6z" fill="${t.accent}"/><path d="M14 25h20" stroke="#fff" stroke-dasharray="2 3" stroke-opacity="0.700"/>`, helmet: `<path d="M8 30c0-14 7-19 16-19s16 6 16 17v6H28l-4-7H8z" fill="${t.accent}"/><path d="M24 27h16" stroke="#1d2226" stroke-width="2"/>` }[t.gear];
  return `<svg viewBox="0 0 48 48" aria-hidden="true">${art}</svg>`;
}
/// A scooter seen from its side, for its card.
const scooter = paint => `<svg viewBox="0 0 64 40" aria-hidden="true"><circle cx="14" cy="30" r="7" fill="none" stroke="#1d2226" stroke-width="3.500"/><circle cx="50" cy="30" r="7" fill="none" stroke="#1d2226" stroke-width="3.500"/><path d="M8 20c2-6 10-8 18-7l4 9h9l5-15h4l3 8 2 11-7 1-3 5H22c-2-6-8-9-14-6z" fill="${paint}"/><path d="M9 13c4-3 13-3 17 0l-2 3H11z" fill="#23272c"/><path d="M42 7l-5-3M46 7l3-3" stroke="#1d2226" stroke-width="2.200" stroke-linecap="round"/></svg>`;

export class Stores {
  constructor(city) { this.city = city; this.story = city.story; this.list = this.story.town.stores; this.demo = null; }

  get eco() { return this.story.bazaar.eco; }
  get wardrobe() { return this.story.wardrobe; }
  /// What `base` costs here today: a little less for someone the town likes.
  ask(id, base) { return asked(base, { dear: this.list[id].dear * (this.story.talents?.of('price') ?? 1), sky: 'day', gauge: this.story.s.gauges[1] }); }
  keeper(id) { return this.city.person(this.list[id].keeper); }
  /// The keeper's name, whether they are about or not.
  who(id) { return named(this.story.town, this.list[id].keeper); }

  /// The shop one stands before, if any.
  offer() {
    const { x, z } = this.story.s;
    let best = null;
    for (const [id, p] of Object.entries(this.list)) { const d = Math.hypot(p.x - x, p.z - z); if (p.r && d < p.r && (!best || d < best.d)) best = { id: 'store', store: id, d: 0.2 + d * 0.2, at: p, label: p.label }; }
    return best;
  }

  /// What a shopkeeper adds to the talk.
  choices(who) {
    const [id, p] = Object.entries(this.list).find(([, s]) => s.keeper === (who.id || who.key)) || [];
    if (!id) return [];
    if (p.table) return [{ label: 'Eat here', go: () => { this.city.table.keep(); return null; } }];
    return [{ label: p.gym ? 'I’d like a pass' : p.motors ? 'Do you sell scooters?' : p.clothes === 'all' ? 'May I try it?' : 'See the shop', go: () => { this.enter(id); return null; } }, ...(p.motors && this.city.gigs && !this.city.gigs.sale ? [{ label: 'Anything I could sell for you?', go: () => this.city.gigs.terms() }] : [])];
  }

  enter(id) {
    const p = this.list[id], st = this.story;
    if (p.r) st.heading = Math.atan2(st.s.x - p.x, -(st.s.z - p.z)) + 0;
    this.city.drawer.show(p.motors ? this.garage(id) : p.gym ? this.city.gym.desk(id) : this.shop(id));
  }

  short(ask) { const { till } = this.story.town; this.story.toast(`You are ${rp(ask - this.eco.balance)} short.${till ? ` The cash machine is ${till.at}.` : ''}`, 3600); }

  // ------------------------------------------------------------------------------ goods and clothes

  shop(id) {
    const p = this.list[id], st = this.story, page = {
      id: 'store-' + id, tabs: null, tab: null, tried: null,
      title: () => p.name, sub: () => `${this.keeper(id)?.name || ''} · you have ${rp(this.eco.balance)}`.replace(/^ · /, ''),
      body: () => (page.tab === 'goods' || !p.clothes ? this.goods(id) : this.rack(id, page)),
      foot: () => (page.tried ? this.fitting(id, page) : button(`Chat with ${esc(this.keeper(id)?.name || 'the shop')}`, 'talk')),
      on: (act, v) => this.deal(id, page, act, v),
      closed: () => { if (page.tried) st.setCast(this.wardrobe.choice); if (page.bought) st.handover?.begin(this.keeper(id), { gives: 'hold_note', gets: 'hold_bag' }); },
      pose: p.clothes ? () => this.wardrobe.pose() : null,
    };
    if (p.clothes === 'all') { page.tabs = [['set', 'Outfits'], ['top', 'Tops'], ['bottom', 'Bottoms'], ['head', 'Head']]; page.tab = 'set'; } else if (p.clothes) { if (p.goods?.length) page.tabs = [['set', 'Clothes'], ['goods', 'Gear']]; page.tab = 'set'; }
    return page;
  }

  goods(id) {
    return `<ul class="cards">${this.list[id].goods.map(g => { const ask = this.ask(id, GOODS[g].base), have = this.eco.hold(g); return `<li><span class="pic">${art(g)}</span><p><b>${esc(GOODS[g].name)}</b><small>${have ? `${have} in your bag` : GOODS[g].kind === 'thing' ? 'For someone who surfs' : GOODS[g].kind === 'drink' ? 'To drink on the way' : 'To eat on the way'}</small></p>${button(price(ask), 'good', g, { off: ask > this.eco.balance })}</li>`; }).join('')}</ul>`;
  }

  /// The clothes this shop has for the tab one looks at: whole outfits, or pieces.
  clothes(id, tab) {
    const all = this.list[id].clothes;
    if (all !== 'all') return all;
    return tab === 'set' ? Object.keys(OUTFIT_PRICE) : PIECES.filter(p => p.slot === tab).map(p => p.id);
  }

  thing(id) { const p = PIECES.find(x => x.id === id); return p ? { ...p } : { ...STYLES.find(x => x.id === id), slot: 'style', price: OUTFIT_PRICE[id] }; }

  rack(id, page) {
    const c = this.wardrobe.choice;
    return `<ul class="cards clothes">${this.clothes(id, page.tab).map(k => { const t = this.thing(k), own = mayWear(this.wardrobe.owned, c.who, k), on = c[t.slot] === k; return `<li class="${page.tried === k ? 'on' : ''}"><button class="try" data-do="try" data-v="${k}" aria-pressed="${page.tried === k}"><span class="pic">${garment(k)}</span><p><b>${esc(t.name)}</b><small>${esc(t.note)}</small></p><em>${on ? 'Worn' : own ? 'Yours' : rp(this.ask(id, t.price))}</em></button></li>`; }).join('')}</ul>`;
  }

  fitting(id, page) {
    const c = this.wardrobe.choice, t = this.thing(page.tried), own = mayWear(this.wardrobe.owned, c.who, page.tried), ask = this.ask(id, t.price), on = c[t.slot] === page.tried;
    const main = !own ? button(`Buy ·  ${rp(ask)}`, 'buy', page.tried, { kind: 'main', off: ask > this.eco.balance }) : on ? (t.slot === 'style' ? '<p>This is what you’re wearing.</p>' : button('Take off', 'off', t.slot, { kind: 'main' })) : button('Wear', 'wear', page.tried, { kind: 'main' });
    return `${!own && ask > this.eco.balance ? `<p>You are ${rp(ask - this.eco.balance)} short.</p>` : ''}${main}${button('Put it back', 'back')}`;
  }

  deal(id, page, act, v) {
    const st = this.story, box = this.city.drawer, c = this.wardrobe.choice, who = this.keeper(id);
    if (act === 'talk') { box.hide(); this.city.talkTo(this.list[id].keeper); return; }
    if (act === 'good') {
      const ask = this.ask(id, GOODS[v].base);
      if (!this.eco.pay(ask, who?.name || this.list[id].name, 'pay', GOODS[v].name)) return this.short(ask);
      this.eco.put(v); if (who) st.handover?.begin(who, { gives: 'hold_note', gets: 'hold_bag' }); st.bonds.touch(this.list[id].keeper, 'buy', who?.name); st.bazaar.after(); st.sound.play?.('coin');
      st.toast(`${GOODS[v].name}: in your bag`, 1800);
    }
    if (act === 'try') { page.tried = v; st.setCast(this.wardrobe.with(v)); }
    if (act === 'back') { page.tried = null; st.setCast(c); }
    if (act === 'buy') { const had = this.wardrobe.owned.has(v); if (!this.buy(id, v)) return; page.bought ||= !had; }       // what one tried on is paid for once the mirror is put away
    if (act === 'wear') this.wardrobe.wear(v);
    if (act === 'off') { this.wardrobe.takeOff(v); page.tried = null; }
    box.draw();
  }

  /// Pays for a garment, keeps it for good, and wears it.
  buy(id, thing) {
    const t = this.thing(thing), ask = this.ask(id, t.price), who = this.keeper(id), st = this.story;
    if (this.wardrobe.owned.has(thing)) return true;
    if (!this.eco.pay(ask, who?.name || this.list[id].name, 'clothes', t.name)) { this.short(ask); return false; }
    this.wardrobe.own(thing);
    this.wardrobe.wear(thing);
    st.bonds.touch(this.list[id].keeper, 'buy', who?.name);
    st.bazaar.after(); st.sound.play?.('coin');
    st.toast(`${t.name}: yours. It’s in your wardrobe (O).`, 3200);
    return true;
  }

  // ------------------------------------------------------------------------------ a scooter of one's own

  garage(id) {
    const mine = this.city.s.moto, seller = esc(this.who(id)), page = {
      id: 'store-motor', look: mine?.look || 'city', paint: mine?.paint || PAINTS[1][0],
      title: () => this.list[id].name, sub: () => `You have ${rp(this.eco.balance)}`,
      body: () => `<ul class="cards motors">${Object.keys(MOTORS).map(k => `<li class="${page.look === k ? 'on' : ''}"><button class="try" data-do="look" data-v="${k}" aria-pressed="${page.look === k}"><span class="pic wide">${scooter(page.look === k ? page.paint : '#8d989c')}</span><p><b>${esc(plainName(k))}</b><small>${esc(NOTES_ON[k])}</small></p><em>${this.city.s.moto?.look === k ? 'Yours' : rp(this.motorPrice(id, k))}</em></button></li>`).join('')}</ul>
        <h3>Colour</h3><div class="paints">${PAINTS.map(([hex, name]) => `<button data-do="paint" data-v="${hex}" aria-pressed="${page.paint === hex}" aria-label="${name}" title="${name}" style="background:${hex}"></button>`).join('')}</div>
        ${this.city.s.moto ? `<p class="tell">${seller} takes the old one for ${rp(this.tradeIn())}, already taken off the price of the others.</p>` : `<p class="tell">Tank full, game papers included. The price holds until ${seller}’s next joke.</p>`}`,
      foot: () => this.offerMotor(id, page), on: (act, v) => this.motorDeal(id, page, act, v),
      closed: () => { this.demo = null; }, pose: () => this.city.showroom(),
    };
    this.demo = page;
    return page;
  }

  tradeIn() { const m = this.city.s.moto; return m ? Math.round(MOTORS[m.look] * TRADE / 1000) * 1000 : 0; }
  motorPrice(id, look) { const m = this.city.s.moto; return m?.look === look ? 0 : Math.max(50000, this.ask(id, MOTORS[look]) - this.tradeIn()); }

  offerMotor(id, page) {
    const m = this.city.s.moto, ask = m?.look === page.look ? (m.paint === page.paint ? 0 : REPAINT) : this.motorPrice(id, page.look), bank = this.eco.s.bank, talk = button(`Chat with ${esc(this.who(id))}`, 'talk'), till = this.story.bazaar.till;
    if (!ask) return `<p>This one is yours.</p>${talk}`;
    const lacks = ask > this.eco.balance ? `<p>You are ${rp(ask - this.eco.balance)} short in your pocket${till && bank > ask - this.eco.balance ? ', but you have it on the account: go by the cash machine' : ''}.</p>` : '';
    return `${lacks}${button(`${m?.look === page.look ? 'Repaint' : m ? 'Trade in' : 'Buy'} · ${rp(ask)}`, 'motor', '', { kind: 'main', off: ask > this.eco.balance })}${lacks && till ? button('Show me the cash machine', 'atm') : talk}`;
  }

  motorDeal(id, page, act, v) {
    const st = this.story, box = this.city.drawer, m = this.city.s.moto;
    if (act === 'look') page.look = v;
    if (act === 'paint') page.paint = v;
    if (act === 'talk') { box.hide(); this.city.talkTo(this.list[id].keeper); return; }
    if (act === 'atm') { const t = st.bazaar.till; box.hide(); this.city.pin(t.x, t.z, 'The cash machine'); return; }
    if (act === 'motor') {
      const same = m?.look === page.look, ask = same ? REPAINT : this.motorPrice(id, page.look), name = same ? 'Scooter paint' : plainName(page.look), seller = this.who(id);
      if (!this.eco.pay(ask, seller, 'vehicle', name)) return this.short(ask);
      this.city.s.moto = { look: page.look, paint: page.paint };
      this.city.garageMoto(same ? null : this.city.demoSpot());
      st.bonds.touch(this.list[id].keeper, 'buy', seller); st.bazaar.after(); st.sound.play?.('coin');
      box.hide(); st.handover?.begin(this.keeper(id), { gives: 'hold_note' });
      st.toast(same ? 'Repainted. Let it dry by riding gently.' : `It’s yours. It’s waiting in front of ${seller}’s stall, tank full.`, 3800);
      return;
    }
    box.draw(); st.w.redraw();
  }
}

