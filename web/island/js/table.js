// Island Story: a table at the town's warung (the place whose store has tables: `eats`). One takes a free stool, looks at
// the menu, orders; someone of the house (`staff`) brings it; one eats with the right hand, as here; the bill comes when
// one gets up. What was eaten feeds the body (wellbeing.js).
import { GOODS, rp } from './economy.js';
import { DRINKS, SERVED, menuOf } from './stores.js';
import { DRINKS as CUPS, laid } from './hands.js';
import { servedAt } from './kits.js';
import { button, esc } from './drawer.js';
import { picture, ware, widthOf } from './townware.js';
import { LASTS } from './gestures.js';
import { named } from './town.js';

const COOK = [4, 7], PATIENCE = 24000;                        // seconds in the kitchen; ms after which it is on the table whoever carried it
/// Where whoever brings the plate stands, for a seat and the place `at` of its dish: at arm's length of whoever sits there, over the
/// shoulder or from the side. Against a wall or between two others: as near the dish as there is room, over the table if need be, with
/// nothing `tall` between; not in a pocket nobody gets into (`wide`).
export function handing({ x, z, face }, at, open, wide = () => true, tall = () => false) {
  const c = Math.cos(face), s = Math.sin(face), off = p => Math.hypot(at.x - p[0], at.z - p[1]);
  const near = [[0.6, 0.45], [-0.6, 0.45], [0.66, 0.2], [-0.66, 0.2], [0.8, 0], [-0.8, 0], [0.95, -0.1], [-0.95, -0.1], [0, -0.95]].map(([k, f]) => [x + c * k + s * f, z + s * k - c * f]).filter(p => open(...p) && off(p) > 0.42 && wide(...p)).sort((a, b) => off(a) - off(b))[0];
  if (near) return near;
  for (let r = 0.7; r < 2.2; r += 0.15) for (let k = 0; k < 9; k++) { const a = face + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * Math.PI / 8, p = [at.x + Math.sin(a) * r, at.z - Math.cos(a) * r]; if (open(...p) && wide(...p) && !Array.from({ length: Math.ceil(r / 0.06) }, (_, n) => n * 0.06 / r).some(t => tall(at.x + (p[0] - at.x) * t, at.z + (p[1] - at.z) * t))) return p; }
  return null;
}
const isDrink = id => DRINKS.includes(id);

export class Table {
  constructor(city) { this.city = city; this.story = city.story; this.now = null; this.left = []; }

  get eco() { return this.story.bazaar.eco; }
  /// The house, and who keeps it: null in a town where one does not eat out.
  get house() { const { town } = this.story; return town.stores[town.eats] || null; }
  get cook() { return named(this.story.town, this.house.keeper); }
  /// Where one may sit down to eat: the stools of a table, or the seats that have a counter (`top`, its height) or a low table (`board`: where, how high) before them;
  /// not those of someone else's stall. And where one only rests (`rest`: a hammock), with nothing to put a plate on.
  stools() { const { stores, eats } = this.story.town; return (this.stoolList ||= (this.story.lives?.spots || []).filter(s => (s.rest || (s.seat === 0.465 || s.top || s.board) && s.acts.includes('eat')) && ![s.haunt].flat().some(id => id !== eats && stores[id]))); }
  free(s) { const st = this.story; return !st.lives.people.some(p => p.spot === s || p.plan?.spot === s || p.spot0 === s && p.seated > 0 || Math.hypot(p.b.x - s.x, p.b.z - s.z) < 0.45); }

  /// The free stool one stands by.
  offer() {
    const { x, z } = this.story.s;
    let best = null;
    if (this.now || !this.story.lives || !this.house) return null;
    for (const s of this.stools()) { const d = Math.hypot(s.x - x, s.z - z); if (d < 1.5 && (!best || d < best.d) && this.free(s)) best = { id: 'stool', d, at: s, label: s.label || 'Sit at a table' }; }
    return best;
  }

  /// One is kept a place: a green pin on it.
  keep() {
    const { x, z } = this.story.s, s = this.stools().filter(q => !q.rest && this.free(q)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    if (!s) { this.story.toast('Every seat is taken. Come back in a while.', 2600); return; }
    if (Math.hypot(s.x - x, s.z - z) < 3) this.sit(s); else { this.city.pin(s.x, s.z, 'Your seat at the warung'); this.story.toast('There’s a free seat: follow the green marker.', 2800); }
  }

  sit(spot) {
    const st = this.story;
    st.keys.clear(); st.close();
    this.now = { spot, from: [st.s.x, st.s.z], since: st.now, plates: [], bill: [], act: null };
    spot.shut = Infinity;                                     // nobody else's
    [st.s.x, st.s.z] = [spot.x, spot.z];
    st.heading = st.cam.yaw = spot.face; st.speed = 0;
    if (st.atlas.pin && Math.hypot(st.atlas.pin.x - spot.x, st.atlas.pin.z - spot.z) < 8) st.atlas.pin = null;
    if (!spot.rest) this.city.drawer.show(this.menu()); else st.w.redraw();
  }

  total() { return this.now ? this.now.bill.reduce((sum, b) => sum + b.ask, 0) : 0; }
  ask(id) { return this.city.stores.ask(this.story.town.eats, GOODS[id].base); }

  menu() {
    const page = {
      id: 'menu', tab: 'food', tabs: [['food', 'To eat'], ['drink', 'To drink']],
      title: () => this.house.sign || this.house.name, sub: () => (this.total() ? `The slate: ${rp(this.total())}` : `You have ${rp(this.eco.balance)} · you pay when you leave`),
      body: () => `<ul class="cards menu">${menuOf(this.house).filter(id => isDrink(id) === (page.tab === 'drink')).map(id => { const ask = this.ask(id), off = ask + this.total() > this.eco.balance || !!this.waiting(isDrink(id)); return `<li><span class="pic">${picture(id)}</span><p><b>${esc(GOODS[id].name)}</b><small>${esc(SERVED[id])}</small></p>${button(`<strong>${rp(ask)}</strong>`, 'order', id, { off })}</li>`; }).join('')}</ul>`,
      foot: () => { const w = this.waiting(page.tab === 'drink'); return `${w ? `<p>${esc(GOODS[w.id].name)} ${w.state === 'table' ? 'is in front of you.' : 'is coming.'}</p>` : ''}${this.now?.bill.length ? button('Put the menu down', 'shut', '', { kind: 'main' }) : button('Just sit for a while', 'shut')}`; },
      on: (act, v) => { if (act === 'order') { this.order(v); this.city.drawer.draw(); } if (act === 'shut') this.city.drawer.hide(); },
    };
    return page;
  }

  /// The plate or the glass one has not finished, or that is on its way.
  waiting(drink) { return this.now?.plates.find(p => isDrink(p.id) === drink && p.state !== 'gone' && !(p.state === 'table' && p.left <= 0)) || null; }

  order(id) {
    const st = this.story, ask = this.ask(id), n = this.now;
    if (!n || this.waiting(isDrink(id))) return false;
    if (ask + this.total() > this.eco.balance) { this.city.stores.short(ask + this.total()); return false; }
    n.plates = n.plates.filter(p => isDrink(p.id) !== isDrink(id));             // the empty one goes back
    n.bill.push({ id, ask });
    n.plates.push({ id, state: 'kitchen', due: st.now + (COOK[0] + (COOK[1] - COOK[0]) * Math.random()) * 1000, left: 1 });
    const kind = isDrink(id) ? 'cup_' : 'food_', layer = st.stage?.layer;
    for (const end of isDrink(id) ? ['', '_done', ...(CUPS['cup_' + id]?.under ? ['_up', '_under'] : [])] : ['', '_half', '_done']) if (layer && !layer.has(kind + id + end)) layer.register(kind + id + end, ware(kind + id + end));
    st.toast(`${GOODS[id].name}: noted`, 2000);
    return true;
  }

  /// Whoever of the house is nearest to the place one sits at and has nothing else in hand.
  waiter() {
    const L = this.story.lives, spot = this.now.spot, far = p => Math.hypot(p.b.x - spot.x, p.b.z - spot.z);
    return (this.house.staff || [this.house.keeper]).map(id => L?.find(id)).filter(p => p && !p.talk && L.spoken !== p.id && !(p.seated > 0) && !p.plan?.errand && far(p) < 45).sort((a, b) => far(a) - far(b))[0];
  }

  /// Somebody steps up with the bill, to within reach of where one will stand: it is paid from hand to hand, not across the garden.
  call() {
    const n = this.now, st = this.story, L = st.lives, who = this.waiter(); if (!who || n.calls) return; n.calls = who;
    const [x, z] = st.open(...n.from) ? n.from : st.wayOut(...n.from), away = p => Math.hypot(p[0] - who.b.x, p[1] - who.b.z), to = Array.from({ length: 12 }, (_, k) => [x + Math.sin(k * Math.PI / 6) * 1.2, z - Math.cos(k * Math.PI / 6) * 1.2]).filter(p => st.open(...p)).sort((a, b) => away(a) - away(b))[0];
    if (!to || away([x, z]) < 2.4) return;
    const plan = { act: 'idle', spot: null, errand: () => { L.begin(who, 'idle', null); who.b.heading = Math.atan2(x - who.b.x, -(z - who.b.z)); who.until = L.now + 14; } };
    Object.assign(who, { mode: 'think', plan, spot: null, act: 'idle' });
    L.paths.ask(who.b, { x: to[0], z: to[1] }, way => { if (who.plan !== plan) return; if (!way) { L.begin(who, 'idle', null); who.plan = null; return; } Object.assign(who, { mode: 'go', way, leg: 1, run: false, hurry: 1.35 }); });
  }

  /// Someone of the warung comes with it.
  send(plate) {
    const L = this.story.lives, spot = this.now.spot, who = this.waiter();
    plate.state = 'coming'; plate.since = this.story.now;
    if (!who) return;
    const at = this.place(plate), name = this.model(plate), wide = isDrink(plate.id) ? CUPS[name]?.under ? [0.062, 0.01] : CUPS[name]?.two ? [CUPS[name].r, CUPS[name].y] : null : widthOf(plate.id), low = at.y - this.story.w.ground(spot.x, spot.z);
    const side = handing(spot, at, (x, z) => this.story.open(x, z), (x, z) => L.paths.roomy?.(x, z) ?? true, (x, z) => !!this.story.obstacles?.inside(x, this.story.w.ground(x, z) + 1.5, z, 0.04, false));
    if (!side) return;
    const plan = { act: 'serve', spot: null, errand: () => { L.begin(who, 'serve', null); who.b.heading = Math.atan2(at.x - who.b.x, -(at.z - who.b.z)); who.until = L.now + 1.7; who.sets = { at, name, wide, low, done: false, mine: true }; plate.lands = this.story.now + 800; } };
    Object.assign(who, { mode: 'think', plan, spot: null, act: 'idle', carries: true, brings: { name, wide } });
    plate.by = who;
    L.paths.ask(who.b, { x: side[0], z: side[1] }, way => { if (who.plan !== plan) return; if (!way) { who.carries = false; L.begin(who, 'idle', null); who.plan = null; return; } Object.assign(who, { mode: 'go', way, leg: 1, run: false, hurry: Math.hypot(side[0] - who.b.x, side[1] - who.b.z) > 9 ? 1.7 : 1.35 }); });
  }

  land(plate, who = null) {
    if (plate.state === 'table' || !this.now?.plates.includes(plate)) return;
    plate.state = 'table';
    if (plate.by) { plate.by.carries = false; plate.by.brings = null; if (plate.by.sets) plate.by.sets.done = true; }
    this.story.sound.play?.('dish');
    if (who) who.say(isDrink(plate.id) ? ['There you are, nice and cold.', 'Careful, it’s full.'][Math.floor(Math.random() * 2)] : ['Selamat makan!', 'There you are. Go easy on the sambal.', 'It’s hot, take your time.'][Math.floor(Math.random() * 3)], this.story.now);
    else this.story.toast(`${GOODS[plate.id].name} is served`, 2000);
  }

  /// What the button says, seated.
  verb() {
    const n = this.now;
    if (n.act || this.story.talking) return null;
    if (n.spot.rest) return 'Get up';
    const on = n.plates.filter(p => p.state === 'table' && p.left > 0), food = on.find(p => !isDrink(p.id)), cup = on.find(p => isDrink(p.id));
    if (food && !(cup && n.last === 'food' && cup.left > 0)) return 'Eat';
    if (cup) return 'Drink';
    if (food) return 'Eat';
    if (n.plates.some(p => p.state === 'kitchen' || p.state === 'coming')) return 'See the menu';
    return n.bill.length ? `The bill · ${rp(this.total())}` : 'See the menu';
  }

  press() {
    const n = this.now, st = this.story, v = this.verb();
    if (!v) return;
    if (v === 'Get up') return this.rise();
    if (v === 'See the menu') return this.city.drawer.show(this.menu());
    if (v === 'Eat' || v === 'Drink') {
      const drink = v === 'Drink', plate = n.plates.find(p => p.state === 'table' && p.left > 0 && isDrink(p.id) === drink);
      n.last = drink ? 'drink' : 'food';
      n.act = { plate, state: drink ? 'drink' : 'dine', since: st.now, until: st.now + LASTS[drink ? 'drink' : 'dine'] * 1000 };
      st.w.redraw();
      return;
    }
    this.settle();
  }

  /// The end of a mouthful.
  bite({ plate }) {
    const st = this.story, drink = isDrink(plate.id);
    plate.left = drink ? 0 : plate.left - 0.5;
    if (plate.left > 0) return;
    st.drunk.eat(drink ? 'drink' : 'food'); st.body.feed(plate.id);
    this.city.s.ate = Math.round(this.eco.s.clock);
    if (!drink) { this.city.s.meals++; st.toast(`${GOODS[plate.id].name}: enak!`, 2200); }
  }

  /// Time to pay. Getting up without having ordered costs nothing.
  settle() {
    const n = this.now, st = this.story, total = this.total();
    if (!total) return this.rise();
    this.call();
    const waits = n.plates.some(p => p.state === 'kitchen' || p.state === 'coming'), pay = tip => ({ label: tip ? `Pay and leave ${rp(tip)} extra` : `Pay ${rp(total)}`, go: () => { this.pay(tip); return null; } });
    st.render({ name: this.cook, role: 'The bill', till: true }, { text: `${n.bill.map(b => `${GOODS[b.id].name} ${rp(b.ask)}`).join(', ')}. ${n.bill.length > 1 ? `That’s ${rp(total)}. ` : ''}${waits ? 'There’s still something in the kitchen, are you sure?' : 'Was it good?'}`, clear: true,
      choices: [pay(0), ...(total + 5000 <= this.eco.balance ? [pay(5000)] : []), { label: 'Stay a little longer', go: () => null }] });
  }

  pay(tip = 0) {
    const n = this.now, st = this.story, total = this.total(), due = Math.min(total, this.eco.balance), who = this.house.keeper, name = this.cook;
    this.eco.pay(due, name, 'meal', n.bill.map(b => GOODS[b.id].name).join(', '));
    if (tip && this.eco.tip(tip, name)) { st.bonds.touch(who, 'tip', name); st.bazaar.deed('tip', who); }
    st.bonds.touch(who, 'buy', name);
    st.sound.play?.('coin');
    st.toast(due < total ? `${name} writes the rest down in a notebook. Terima kasih!` : `Paid ${rp(due + tip)}. Terima kasih, see you tomorrow!`, 3200);
    this.rise();
    const near = (this.house.staff || [who]).map(id => st.lives?.find(id)).filter(p => p?.b).map(p => ({ p, d: Math.hypot(p.b.x - st.s.x, p.b.z - st.s.z) })).sort((a, b) => a.d - b.d)[0];
    if (due && near && !st.handover?.begin(near.p, { gives: 'hold_note' }) && n.calls) this.owes = { who: n.calls, until: st.now + 9000, at: [st.s.x, st.s.z] };      // from hand to hand, as soon as they are there
    st.bazaar.after();
  }

  rise() {
    const n = this.now, st = this.story;
    if (!n) return;
    n.spot.shut = 0;
    for (const p of n.plates) if (p.state === 'table') this.left.push({ ...this.place(p), name: this.model(p), until: st.now + 25000 }); else if (p.by) { p.by.carries = false; }
    [st.s.x, st.s.z] = st.open(...n.from) ? n.from : st.wayOut(...n.from);
    this.now = null;
    st.w.redraw();
  }

  /// True while it needs frames.
  step() {
    const n = this.now, st = this.story, t = st.now;
    this.left = this.left.filter(p => p.until > t);
    if (this.owes) { const { who, until, at } = this.owes; if (n || t > until || Math.hypot(st.s.x - at[0], st.s.z - at[1]) > 5) this.owes = null; else if (Math.hypot(who.b.x - st.s.x, who.b.z - st.s.z) < 2.6 && st.handover.begin(who, { gives: 'hold_note' })) this.owes = null; }
    if (!n) return this.left.length > 0 || !!this.owes;
    for (const p of n.plates) {
      if (p.state === 'kitchen' && t > p.due) this.send(p);
      if (p.state === 'coming' && p.lands) { if (t > p.lands) this.land(p, p.by); } else if (p.state === 'coming' && (t - p.since > PATIENCE || (!p.by && t - p.since > 2500) || (p.by && !p.by.plan && t - p.since > 1500))) this.land(p);
    }
    if (n.act && t > n.act.until) { const a = n.act; n.act = null; this.bite(a); }
    if (!n.act && !st.talking && !this.city.drawer.open && t - n.since > 600 && st.intent().mag > 0.3) { st.keys.clear(); this.settle(); }
    return true;
  }

  // ------------------------------------------------------------------------------ what is seen of it

  body() {
    const n = this.now, t = this.story.now, a = n.act, out = { state: 'sit', phase: 0, hold: null, sits: { h: n.spot.seat, f: 1, back: n.spot.back } };
    if (!a) return out;
    const name = this.model(a.plate), at = { name, ...this.place(a.plate) };
    // a drink goes from its place to the lips and back; a dish stays before one, or is taken on one's knees from beside the chair
    return Object.assign(out, { state: a.state === 'dine' && n.spot.board ? 'eat' : a.state, phase: (t - a.since) / 1000, hold: name }, a.state === 'drink' ? { cup: at } : n.spot.board ? { plate: at } : { hold: null, dish: at, sits: { ...out.sits, back: 0 } });
  }

  model(p) { const drink = isDrink(p.id); return (drink ? 'cup_' : 'food_') + p.id + (p.left <= 0 ? '_done' : !drink && p.left < 1 ? '_half' : ''); }
  /// The dish straight before one, the drink to its right, turned so that the hand takes it as it stands.
  place(p) {
    const { spot } = this.now, { x, z, up, left } = servedAt(spot, isDrink(p.id));
    return { x, z, y: this.story.w.ground(spot.x, spot.z) + up, yaw: isDrink(p.id) ? laid('cup_' + p.id, spot.face, left) : spot.face + Math.PI, left };
  }

  props() {
    const n = this.now, out = [...this.left, ...(this.story.lives?.served || []).filter(p => p.until > this.story.now && p.seat !== n?.spot)];
    if (n) for (const p of n.plates) if (p.state === 'table' && !(n.act?.plate === p && (n.act.state === 'drink' || n.spot.board))) out.push({ name: this.model(p), ...this.place(p) });       // the one in use: hands.js
    return out;
  }
}
