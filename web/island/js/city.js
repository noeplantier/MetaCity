// Island Story: the town as a place where one lives: what holds the wallet, the shops, the table at the warung, the rides,
// the errands and the streets together, and what story.js asks of them (what is at hand, what the button does, what is
// drawn). The wallet, the phone and its rides are everywhere; the shops, the table, the gym, the deliveries and the scooter
// seller are where the town's folder has them.
import { Stores, DRINKS, menuOf } from './stores.js';
import { named, shown } from './town.js';
import { GOODS, rp } from './economy.js';
import { BRAND, DELIVERY, Hail } from './hail.js';
import { Boats, ticketOf } from './boats.js';
import { Moments } from './moments.js'; import { Nights } from './nights.js';
import { Drawer, button, esc } from './drawer.js';
import { Jobs } from './jobs.js';
import { LOOKS } from './drive.js';
import { MODELS } from './rides.js';
import { Streets, lasting, metres } from './streets.js';
import { Table } from './table.js';
import { picture } from './townware.js';
import { walletPage } from './wallet.js';
import { Gym } from './gym.js';
import { Haunts } from './haunts.js';
import { Bars } from './bars.js';
import { Gigs, gigsOf } from './gigs.js';
import { Parking, parkOf } from './parking.js'; import { Lots } from './lots.js';
import { HOME, Quarters } from './quarters.js';

const $ = id => document.getElementById(id), count = v => (Number.isSafeInteger(v) && v > 0 ? v : 0);
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
export const TOW = 15000;                                     // to have one's scooter brought

/// What is kept in the save: the scooter one owns (and `in` which quarter it stands, once it has left the one it was bought in), how many meals, rides and errands, when one last ate (seconds of play), and the ticket one holds for a boat.
export function cityLife(raw) {
  const c = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, m = c.moto;
  return { moto: m && LOOKS.includes(m.look) && /^#[0-9a-f]{6}$/i.test(m.paint) ? { look: m.look, paint: m.paint, ...(typeof m.in === 'string' ? { in: m.in } : {}) } : null, meals: count(c.meals), rides: count(c.rides), jobs: count(c.jobs), ate: Number.isFinite(c.ate) && c.ate >= 0 ? c.ate : null, ...(c.gigs ? { gigs: gigsOf(c.gigs) } : {}), ...(c.park ? { park: parkOf(c.park) } : {}), ...(ticketOf(c.boat) ? { boat: ticketOf(c.boat) } : {}) };
}

export class City {
  constructor(story) {
    this.story = story;
    this.drawer = new Drawer(story);
    this.stores = new Stores(this);
    this.table = new Table(this);
    this.gym = new Gym(this);
    this.haunts = new Haunts(this);
    this.bars = new Bars(this);
    this.gigs = new Gigs(this);
    this.parking = new Parking(this); this.lots = new Lots(this.story);
    this.hail = new Hail(this);
    this.boats = new Boats(this);
    this.jobs = new Jobs(this);
    this.moments = new Moments(this); this.nights = new Nights(this);
    this.quarters = new Quarters(this);
    this.wayAt = 0;
  }

  bind() {
    this.drawer.bind();
    this.gym.bind();
    $('story-phone').onclick = () => this.phone();
    $('story-wheel-purse').onclick = () => this.wallet();
    $('story-trip').onclick = () => this.phone();
    $('story-phone').hidden = false;
  }

  /// On another ground: its shops, tables, gym and streets.
  moved() { this.net = this.placeList = null; this.stores = new Stores(this); this.table = new Table(this); this.hail = new Hail(this); this.boats.moved(); this.moments.moved(); this.nights.moved(); this.gym.now = null; this.haunts.reset(); this.bars.reset(); this.gigs.reset(); this.parking.reset(); this.lots.reset(); this.story.doors?.reset(); this.gym.hall = this.story.town.gym; }

  get s() { return (this.story.s.city ||= cityLife()); }
  /// Whether the town lives: its people are in their places, where they have any, and its streets are known.
  get live() { return this.story.settled && !!this.story.w.traffic?.paths?.length; }
  get streets() {
    const st = this.story;
    if (!this.net && st.w.traffic?.paths?.length && st.stage?.ready) this.net = new Streets(st.w.traffic.paths, (x, z) => st.w.solid(x, z) || !!st.obstacles.hit(x, z, 0.3));
    return this.net || null;
  }

  /// Where one may want to go: { id: { x, z, title } }.
  get places() { return (this.placeList ||= Object.fromEntries(shown(this.story.town, 'phone').map(p => [p.id, { x: p.x, z: p.z, title: p.name }]))); }
  /// Who sells scooters here, by name; '' where nobody does.
  get seller() { const { town } = this.story; return town.garage ? named(town, town.stores[town.garage].keeper) : ''; }

  person(id) { const p = this.story.lives?.find(id), n = this.story.npc(id); return p || n ? { id, name: n?.name || p?.soul.name || p?.soul.what } : null; }

  /// A word with a shopkeeper, from the counter.
  talkTo(id) {
    const st = this.story, n = st.npc(id), p = st.lives?.regulars.find(q => q.id === id);
    if (n) { st.near = n; st.interactWith(n); } else if (p) { const o = { key: p.id, kind: 'regular', x: p.x, z: p.z, seed: 0, local: p.soul.local, live: p }; st.greetOther(o); }
  }

  pin(x, z, title) { this.story.atlas.pin = { x, z, title }; this.story.w.redraw(); }
  reset() { this.drawer.hide(); this.table.now = null; this.gym.reset(); this.haunts.reset(); this.bars.reset(); this.gigs.reset(); this.parking.reset(); this.lots.reset(); this.hail.trip = null; this.hail.gone = []; this.boats.reset(); this.moments.reset(); this.nights.reset(); this.jobs.now = null; this.story.drive?.own(null); }

  // ------------------------------------------------------------------------------ what story.js asks

  /// Those of the scenes of the street and of the night: the same list as long as nobody comes or goes.
  scenes() { const a = this.moments.people(), b = this.nights.people(), w = this.met; return w?.a === a && w.b === b ? w.all : (this.met = { a, b, all: b.length ? a.concat(b) : a }).all; }

  /// Seated at a table, at the gym, taking a pause, asleep, on the way somewhere or leaving for another quarter: one does not walk.
  get held() { return !!this.table.now || !!this.gym.now || !!this.haunts.now || !!this.story.body?.held || this.aboard || !!this.quarters.off || !!this.story.doors?.holds; }
  /// Carried by someone else: a driver, a boat.
  get aboard() { return this.hail.aboard || this.boats.held; }
  rest(spot) { this.story.body.sit(spot); }

  /// True while it needs frames; 'ride' when it moves the player.
  step(dt) {
    if (!this.live) return null;
    const rode = this.hail.aboard, hail = this.hail.step(dt), sail = this.boats.step(), table = this.table.step(dt), gym = this.haunts.step(dt) || this.gym.step(dt), scene = [this.nights.step(dt), this.moments.step(dt)].some(Boolean), pours = this.bars.step(dt), earns = this.gigs.step(dt), minded = this.parking.step(dt), barred = this.lots.step(dt);
    if (this.jobs.now && this.jobs.carrying && this.story.now - (this.toldAt || 0) > 500) { this.toldAt = this.story.now; this.strip(); } else if (this.hail.trip && this.story.now - (this.toldAt || 0) > 500) { this.toldAt = this.story.now; this.strip(); if (this.drawer.page?.id === 'phone') this.drawer.draw(); }
    if (!this.hail.trip && !this.jobs.now && (!$('story-trip').hidden || this.boats.ticket || this.boats.held) && this.story.now - (this.toldAt || 0) > 500) { this.toldAt = this.story.now; this.strip(); }
    if (this.jobs.now && $('story-trip').hidden) this.strip();
    return rode || sail === 'ride' ? 'ride' : hail || sail || table || gym || scene || pours || earns || minded ? true : null;
  }

  /// What is at hand: a driver, a parcel, a stool, a shop.
  offer() {
    if (!this.live || this.held || this.drawer.open) return null;
    const all = [this.story.rescue?.offer(), this.hail.offer(), this.boats.offer(), this.jobs.offer(), this.table.offer(), this.stores.offer(), this.haunts.offer(), this.bars.offer(), this.gigs.offer(), this.parking.offer(), this.gym.offer(), this.quarters.offer(), this.moments.offer(), this.nights.offer(), this.story.together.song.offer(), this.story.brink.offer(), this.story.thieves.offer(), this.story.doors.offer()].filter(Boolean).sort((a, b) => a.d - b.d)[0];
    return all ? { ...all, city: true, id: 'city:' + all.id + ':' + all.label } : null;
  }

  begin(o) {
    const kind = o.id.split(':')[1];
    if (kind === 'rescue') this.story.rescue.begin(); else if (kind === 'bar') this.bars.begin(o); else if (kind === 'gig') this.gigs.begin(o); else if (kind === 'park') this.parking.begin(); else if (kind === 'hail') this.hail.begin(); else if (kind === 'boat') this.boats.begin(o); else if (kind === 'job') this.jobs.begin(); else if (kind === 'stool') this.table.sit(o.at); else if (kind === 'haunt') this.haunts.begin(o); else if (kind === 'gym') this.gym.begin(o); else if (kind === 'way') this.quarters.begin(o.way); else if (kind === 'moment') this.moments.begin(); else if (kind === 'night') this.nights.begin(); else if (kind === 'brink') this.story.brink.begin(); else if (kind === 'thief') this.story.thieves.begins(o); else if (kind === 'door') this.story.doors.begin(o); else if (kind === 'mic') this.story.together.song.choose(o.mic); else this.stores.enter(o.store);
  }

  verb() { return this.story.doors.holds ? null : this.haunts.now ? this.haunts.verb() : this.table.now ? this.table.verb() : this.gym.now ? this.gym.verb() : this.boats.held ? this.boats.verb() : this.hail.aboard ? this.hail.verb() : this.story.body.verb(); }
  press() { if (this.story.doors.holds) return; if (this.haunts.now) this.haunts.press(); else if (this.table.now) this.table.press(); else if (this.gym.now) this.gym.press(); else if (this.boats.held) this.boats.press(); else if (this.hail.aboard) this.hail.skip(); else this.story.body.rise(); }

  camera() { const there = this.haunts.camera(); return there ? there : this.hail.aboard ? this.hail.camera() : this.boats.held ? this.boats.camera() : this.gigs.camera() || this.parking.camera() || this.story.play?.now?.hand?.camera() || this.story.thieves?.camera() || this.story.rescue?.camera() || this.story.handover?.camera() || this.story.doors?.camera() || null; }
  body(moving) {
    if (this.hail.aboard) return this.hail.body();
    if (this.boats.held) return this.boats.body();
    if (this.haunts.now) return this.haunts.body();
    if (this.table.now) return this.table.body();
    if (this.gym.now) return this.gym.body3d();
    if (this.story.body.pause) return this.gigs.pose() || this.story.body.body();
    return this.jobs.carrying ? { state: moving ? 'haul' : 'haulstill', hold: 'parcel' } : this.bars.body(moving);
  }

  actors() { return this.live ? [...this.hail.actors(), ...this.boats.actors(), ...this.haunts.actors(), ...this.gigs.actors(), ...(this.story.rescue?.actors() || [])] : []; }
  rides() {
    const out = this.live ? [...this.hail.rides(), ...this.moments.vehicles(), ...(this.story.rescue?.rides() || [])] : [], d = this.stores.demo, at = this.story.drive?.stand;
    if (d && at) out.push({ name: d.look, x: at[0], y: this.story.w.ground(at[0], at[1]), z: at[1], h: at[2], pitch: 0, roll: -0.11, steer: -0.34, spin: 0, paint: hex(d.paint), seed: 0.4, parked: true });
    return out;
  }

  props() {
    const st = this.story, out = this.live ? [...this.table.props(), ...this.boats.props(), ...this.haunts.props(), ...st.doors.props(st.pose.eye), ...this.lots.props(st.pose.eye), ...(st.rescue?.props() || [])] : [], on = st.drive?.riding?.m, land = on && (on.look || on.type === 'bike') && !on.half;
    if (this.jobs.carrying && land) { const b = 0.72, up = 0.92, side = Math.sin(on.roll) * up; out.push({ name: 'parcel', x: on.x - Math.sin(on.h) * b + Math.cos(on.h) * side, z: on.z + Math.cos(on.h) * b + Math.sin(on.h) * side, y: st.w.ground(on.x, on.z) + on.y + Math.cos(on.roll) * up, yaw: on.h, roll: on.roll }); }
    return out;
  }

  /// Is a driver's vehicle standing there? As for the others: one may leave, not push in.
  bump(x, z, room, fromX, fromZ) {
    const off = (m, px, pz) => { const [l, w] = MODELS[m.look].half, dx = px - m.x, dz = pz - m.z, u = Math.abs(dx * Math.sin(m.h) - dz * Math.cos(m.h)) - l, v = Math.abs(dx * Math.cos(m.h) + dz * Math.sin(m.h)) - w; return Math.hypot(Math.max(0, u), Math.max(0, v)); };
    if (this.live && (this.boats.bump(x, z, room, fromX, fromZ) || this.moments.bump(x, z, room, fromX, fromZ))) return true;
    return !this.held && [...this.hail.all().map(v => v.m), ...(this.story.rescue?.all() || [])].some(m => Math.abs(m.x - x) < 5 && Math.abs(m.z - z) < 5 && off(m, x, z) < room && off(m, x, z) < off(m, fromX, fromZ));
  }

  voices() { return this.live ? [this.hail.voice(), this.boats.voice(), ...this.moments.voices(), ...this.nights.voices(), ...(this.story.rescue?.voices() || []), ...this.bars.voices(), this.parking.voice(), this.lots.voice(), this.story.doors.voice()].filter(Boolean) : []; }

  // ------------------------------------------------------------------------------ the way there

  /// Where one is going: the errand's next stop, or the green pin.
  goal() { return this.jobs.goal() || this.story.atlas.pin; }

  /// The way to it by the streets, worked out now and then: { points, length, time, how }, or null.
  way() {
    const st = this.story, g = this.goal(), { x, z } = st.s;
    if (!this.live || !this.streets) return null;
    const trip = this.hail.trip && (this.hail.trip.state === 'ride' || this.hail.trip.state === 'coming') ? this.hail.way() : null;
    if (trip) return { points: trip, how: 'ride' };
    if (!g || Math.hypot(g.x - x, g.z - z) < 25) return (this.route = null);
    const how = st.drive?.riding && !st.drive.riding.m.half ? 'moto' : st.drive?.riding ? 'car' : 'foot', r = this.route;
    if (r && r.x === g.x && r.z === g.z && r.how === how) {
      let k = 0, least = Infinity;
      r.points.forEach(([px, pz], i) => { const d = Math.hypot(px - x, pz - z); if (d < least) { least = d; k = i; } });
      if (least < 28 || st.now - this.wayAt < 2500) { if (k > 0 && least < 28) r.points.splice(0, k); return r; }
    }
    if (st.now - this.wayAt < 600) return null;
    this.wayAt = st.now;
    const found = this.streets.route({ x, z }, g, how);
    // points close together, so that what is behind can be let go
    const points = found && found.points.flatMap(([ax, az], i, all) => { const b = all[i + 1]; if (!b) return [[ax, az]]; const n = Math.max(1, Math.round(Math.hypot(b[0] - ax, b[1] - az) / 14)); return Array.from({ length: n }, (_, k) => [ax + (b[0] - ax) * k / n, az + (b[1] - az) * k / n]); });
    return (this.route = found ? { x: g.x, z: g.z, how, points, length: found.length + found.from.d + found.to.d } : null);
  }

  /// How far and how long to `m`, on foot and with a driver: for the map's card.
  reach(m) {
    if (!this.live || !this.streets) return null;
    const { x, z } = this.story.s, foot = this.streets.route({ x, z }, m, 'foot'), length = foot && foot.length + foot.from.d + foot.to.d;
    return { foot: foot ? { length, time: length / 1.35 } : null, moto: this.hail.quote(m, 'moto'), car: this.hail.quote(m, 'car') };
  }

  /// The line on the quest card: the driver, the errand, or the ticket for a boat.
  strip() {
    const el = $('story-trip'), t = this.hail.trip, j = this.jobs.now, left = t && this.hail.left(), task = !t && !j && this.live && (this.bars.strip() || this.gigs.strip()), sea = !t && !j && !task && this.live && this.boats.strip();
    el.hidden = !t && !j && !task && !sea;
    if (el.hidden) return;
    const [head, text] = task ? task : sea ? sea : t ? [BRAND, t.state === 'search' ? 'Looking for a driver…' : t.state === 'coming' ? `${t.who.name} is on the way · ${lasting(left)}` : t.state === 'here' ? `${t.who.name} is here · ${metres(Math.hypot(t.m.x - this.story.s.x, t.m.z - this.story.s.z))}` : `${t.to.title} · ${lasting(left || 1)}`]
      : ['Delivery', j.taken ? `${j.b.title} · ${this.jobs.left() > 0 ? `bonus: ${lasting(this.jobs.left())}` : 'bonus lost'}` : `To pick up: ${j.a.title}`];
    el.querySelector('b').textContent = head; el.querySelector('span').textContent = text;
  }

  // ------------------------------------------------------------------------------ the panels

  wallet() { this.drawer.show(this.purse ||= walletPage(this)); }
  /// Where the camera stands while a panel shows something to look at.
  pose() { return this.drawer.page?.pose?.() || null; }

  showroom() {
    const [x, z, h] = this.story.drive.stand, w = this.story.w, g = w.ground(x, z), narrow = (w.canvas?.clientWidth || 1000) < 700, a = h + 0.95, d = narrow ? 3.7 : 3.4, ex = x + Math.sin(a) * d, ez = z - Math.cos(a) * d, side = narrow ? 0 : 0.75;
    return { eye: [ex, g + 1.35, ez], target: [x + Math.cos(a) * -side, g + (narrow ? 0.1 : 0.5), z + Math.sin(a) * -side] };
  }

  /// The scooter one has bought: `at` moves it there, full tank.
  garageMoto(at) { const { moto } = this.s; if (at && moto && !this.quarters.keeps(moto)) moto.in = this.story.town.id; this.story.drive?.own(moto, at); }
  demoSpot() { return this.story.drive.stand; }

  phone(tab = null) {
    if (this.story.thieves?.gone === 'phone') { this.story.toast('A macaque has your phone. Trade it something to eat', 2800); return; }
    if (this.drawer.page?.id === 'phone') { this.drawer.hide(); return; }
    if (!this.live || !this.streets) { this.story.toast('No signal yet. One second.', 1800); return; }
    const page = this.phonePage();
    if (tab) page.tab = tab;
    this.drawer.show(page);
  }

  phonePage() {
    const st = this.story, { eats, errands, garage } = st.town, page = {
      id: 'phone', tab: this.jobs.now && !this.hail.trip ? 'work' : 'go', to: null,
      tabs: [['go', 'Rides'], eats && ['eat', 'Meals'], errands.length && ['work', 'Work'], (garage || this.s.moto) && ['moto', 'My scooter']].filter(Boolean),
      title: () => BRAND, sub: () => `Scooter, car${eats ? ', meals' : ''} · you have ${rp(st.bazaar.eco.balance)}`,
      body: () => ({ go: () => this.goBody(page), eat: () => this.eatBody(), work: () => this.workBody(), moto: () => this.motoBody() }[page.tab]()),
      foot: () => ({ go: () => this.goFoot(page), eat: () => '', work: () => '', moto: () => '' }[page.tab]()),
      on: (act, v) => this.tap(page, act, v),
    };
    return page;
  }

  /// Where a driver may take one, the nearest first; the pin and the mission's next step before all, the other quarters of the town (`way`) last.
  aims() {
    const st = this.story, { x, z } = st.s, q = st.target?.(), j = this.jobs.goal(), pin = st.atlas.pin, far = p => Math.hypot(p.x - x, p.z - z), out = [];
    const put = (id, p, note) => { if (far(p) > 70 && !out.some(o => Math.hypot(o.x - p.x, o.z - p.z) < 12)) out.push({ id, x: p.x, z: p.z, title: p.title, note }); };
    if (pin) put('pin', { ...pin, title: pin.title || 'Your marker' }, 'Your marker');
    if (j) put('job', { ...j, title: j.title.replace(/^[^:]+: /, '') }, 'The delivery');
    if (q) put('quest', { ...q, title: st.quest().title }, 'The mission');
    for (const [id, p] of Object.entries(this.places).sort((a, b) => far(a[1]) - far(b[1]))) put(id, p, '');
    return [...out, ...this.quarters.aims()];
  }

  tripCard() {
    const t = this.hail.trip, m = t.m, left = this.hail.left(), at = m ? m.at / m.line.length : 0;
    const say = { search: 'Looking for a driver…', coming: `Arriving in ${lasting(left || 5)}`, here: 'Waiting for you by the road', mount: 'On the way', ride: `${lasting(left || 5)} to go`, stop: 'Arrived' }[t.state];
    return `<div class="trip"><p><b>${t.state === 'search' ? BRAND : esc(t.who.name)}</b><small>${t.how === 'car' ? 'White car' : 'Plum scooter, saffron shirt'}</small></p><p class="say">${say}</p><u><i style="width:${Math.round((t.state === 'here' ? 1 : at) * 100)}%"></i></u>
      <dl><div><dt>${t.goods ? 'Order' : 'Destination'}</dt><dd>${esc(t.goods ? t.goods.map(id => GOODS[id].name).join(', ') : t.to.title)}</dd></div><div><dt>To pay</dt><dd>${rp(t.fare)}</dd></div>${t.time ? `<div><dt>Ride</dt><dd>${metres(t.length)} · ${lasting(t.time)}</dd></div>` : ''}</dl></div>`;
  }

  goBody(page) {
    if (this.hail.trip) return this.tripCard();
    const { x, z } = this.story.s, all = this.aims(), list = some => `<ul class="cards aims">${some.map(a => `<li class="${page.to?.id === a.id ? 'on' : ''}"><button class="try" data-do="aim" data-v="${a.id}" aria-pressed="${page.to?.id === a.id}"><p><b>${esc(a.title)}</b><small>${a.note || `A place in ${this.story.town.name}`}</small></p><em>${metres(a.way ? a.way.km * 1000 : Math.hypot(a.x - x, a.z - z))}</em></button></li>`).join('')}</ul>`, away = all.filter(a => a.way);
    return `<h3>Where to?</h3>${list(all.filter(a => !a.way))}${away.length ? `<h3>Further away</h3>${list(away)}` : ''}`;
  }

  goFoot(page) {
    const t = this.hail.trip;
    if (t) return t.state === 'ride' ? button('Skip the ride', 'skip', '', { kind: 'main', off: !this.hail.verb() }) : this.hail.aboard ? '' : button(t.goods ? 'Cancel the order' : 'Cancel the ride', 'cancel');
    if (!page.to) return '<p>Choose where to go: the price and the time are shown before you leave.</p>';
    const { moto, car } = page.to.quote, one = (q, how, name) => (q ? `<button class="fare" data-do="call" data-v="${how}"${q.fare > this.story.bazaar.eco.balance ? ' disabled' : ''}><b>${name}</b><strong>${rp(q.fare)}</strong><small>${lasting(q.time)} · ${metres(q.length)}</small></button>` : '');
    const left = Math.min(moto?.walk ?? 1e9, car?.walk ?? 1e9);                                      // the edge of a cliff, a field: no street goes there
    return moto || car ? `<div class="fares">${one(moto, 'moto', 'Scooter')}${one(car, 'car', 'Car')}</div>${left > 60 ? `<p>The street doesn’t go all the way: ${metres(left)} left on foot.</p>` : ''}` : '<p>It’s right there: you’re quicker on foot.</p>';
  }

  eatBody() {
    if (this.hail.trip) return this.tripCard();
    const { town } = this.story;
    return `<p class="tell">${esc(named(town, town.stores[town.eats].keeper))}’s cooking comes to you. ${rp(DELIVERY)} for delivery, to pay on arrival.</p><ul class="cards menu">${menuOf(town.stores[town.eats]).filter(id => !DRINKS.includes(id) || id === 'jeruk').map(id => { const ask = this.stores.ask(town.eats, GOODS[id].base); return `<li><span class="pic">${picture(id)}</span><p><b>${esc(GOODS[id].name)}</b><small>${rp(ask)} + delivery</small></p>${button(`<strong>${rp(ask + DELIVERY)}</strong>`, 'meal', id, { off: ask + DELIVERY > this.story.bazaar.eco.balance })}</li>`; }).join('')}</ul>`;
  }

  workBody() {
    const j = this.jobs.now;
    if (j) return `<div class="trip"><p><b>${esc(j.what)}</b><small>For ${esc(j.taker)}, from ${esc(j.giver)}</small></p><p class="say">${j.taken ? `Deliver to: ${esc(j.b.title)}` : `Pick up at: ${esc(j.a.title)}`}</p><dl><div><dt>Pays</dt><dd>${rp(j.pay)}</dd></div><div><dt>Bonus</dt><dd>${j.taken ? (this.jobs.left() > 0 ? `${rp(j.bonus)}, ${lasting(this.jobs.left())} left` : 'Too late') : `${rp(j.bonus)} in under ${lasting(j.limit)}`}</dd></div></dl></div>${button('Give up the errand', 'quit')}${this.gigs.cards()}`;
    return `<p class="tell">Pick up a parcel, take it on foot, by scooter or with a driver. Paid on delivery.</p><ul class="cards jobs">${this.jobs.list().map((o, k) => `<li><p><b>${esc(o.what)}</b><small>${esc(o.a.title)} → ${esc(o.b.title)} · ${metres(o.length)}</small><small>${rp(o.pay)}, plus ${rp(o.bonus)} in under ${lasting(o.limit)}</small></p>${button('Accept', 'job', k)}</li>`).join('')}</ul>${this.gigs.cards()}`;
  }

  motoBody() {
    const m = this.s.moto, v = this.story.drive?.fleet.get('mine'), { garage, stores } = this.story.town, shop = this.places[garage];
    if (m && !v) return `<p class="tell">Your scooter is still ${m.in === HOME ? 'by the road, further on' : `in ${esc(m.in || this.story.town.id)}`}.</p>${button(`Have it brought here · ${rp(TOW)}`, 'tow', '', { kind: 'main', off: TOW > this.story.bazaar.eco.balance })}`;
    if (!v) return `<p class="tell">You don’t have a scooter yet. ${esc(this.seller)} sells used ones, ${esc(stores[garage].at)}.</p>${button('Show me where', 'show', garage, { kind: 'main' })}`;
    const d = Math.hypot(v.m.x - this.story.s.x, v.m.z - this.story.s.z);
    return `<div class="trip"><p><b>Your scooter</b><small>Parked ${metres(d)} away</small></p></div><div class="stack">${button('Where is it?', 'mine', '', { kind: 'main' })}${button(`Have it brought here · ${rp(TOW)}`, 'tow', '', { off: d < 25 || TOW > this.story.bazaar.eco.balance })}${shop ? button(`Back to ${esc(this.seller)}’s`, 'show', garage) : ''}</div>`;
  }

  tap(page, act, v) {
    const st = this.story, why = { poor: 'You don’t have enough money for that.', far: 'No street close enough: get nearer to the road.', busy: 'A driver is already on the way.', hands: 'Finish what you’re doing first.' };
    if (act === 'aim') { const a = this.aims().find(o => o.id === v); page.to = a && { ...a, quote: { moto: this.hail.quote(a, 'moto'), car: this.hail.quote(a, 'car') } }; }
    if (act === 'call' || act === 'meal') { const no = act === 'call' ? this.hail.order(page.to, v) : this.hail.order(null, 'moto', [v]); if (no) st.toast(why[no], 2600); else page.to = null; this.strip(); }
    if (act === 'cancel') this.hail.cancel();
    if (act === 'skip') { this.hail.skip(); this.drawer.hide(); return; }
    if (act === 'job') { this.jobs.take(Number(v)); this.strip(); this.drawer.hide(); return; }
    if (act === 'quit') { this.jobs.drop(); this.strip(); }
    if (act === 'show') { const p = this.places[v]; this.pin(p.x, p.z, p.title); this.drawer.hide(); return; }
    if (act === 'mine') { const { m } = st.drive.fleet.get('mine'); this.pin(m.x, m.z, 'Your scooter'); this.drawer.hide(); return; }
    if (act === 'tow') this.tow();
    if (act === 'gig') { this.gigs.tap(v); return; }
    this.drawer.draw();
  }

  /// The nephew of whoever sold it brings the scooter to the nearest kerb.
  tow() {
    const st = this.story, k = this.hail.kerb(st.s.x, st.s.z, 'moto');
    if (!k) return st.toast('No street close enough to here.', 2400);
    if (!st.bazaar.eco.pay(TOW, this.seller || BRAND, 'vehicle', 'Scooter brought back')) return st.toast('You don’t have enough money for that.', 2400);
    const e = this.streets.near(k.x, k.z)[0], h = Math.atan2(e.x - k.x, -(e.z - k.z)) + Math.PI / 2;
    this.garageMoto([k.x, k.z, h]);
    st.sound.play?.('horn'); st.bazaar.after();
    this.pin(k.x, k.z, 'Your scooter');
    this.drawer.hide();
    st.toast(`${this.seller ? `${this.seller}’s nephew` : `A ${BRAND} driver`} left it by the road, tank full.`, 3200);
  }
}
