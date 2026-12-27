// Island Story: calling a ride. « Kaki Angin » (feet of wind) is a made-up company of the town: one asks for a scooter or a
// car on the phone, a driver sets off from some street nearby, comes by the streets, stops at the kerb, says hello, takes
// one there on the left of the road, and is paid on arrival. The same drivers bring meals. Fares are the game's.
import { GOODS, rp } from './economy.js';
import { drivable, indexAt, lasting, metres, pointAt } from './streets.js';
import { MODELS } from './rides.js';
import { SCOOTERS } from './scooters.js';
import { TURN } from './riding.js';
import { KINDS } from './traffic.js';
import { PACE } from './quarters.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), pick = (list, dice) => list[Math.floor(dice() * list.length)];
export const BRAND = 'Kaki Angin', SAFFRON = '#e8a21f', PLUM = '#5b2a4e';
export const DELIVERY = 8000;                                 // on top of the meals
const LOOK = { moto: 'sharp', car: 'mpv' }, PAINT = { moto: '#5b2a4e', car: '#efe9dc' };
const REACH = { moto: 3.4, car: 4.2 }, HOP = 650, WAITS = 150000;
/// Behind the driver: where the hips are on the seat, from the middle of the scooter.
export const BEHIND = [-0.6, 0.845];

const PEOPLE = {
  man: { names: ['Pak Darma', 'Bli Oka', 'Bli Surya'], tone: { skin: 'deep', hair: 'short', hairColor: '#120d0a', topKind: 'shirt', top: SAFFRON, bottomKind: 'trousers', bottom: '#2f3844', accent: PLUM, gear: 'helmet', trade: 'Livreur' } },
  woman: { names: ['Mbok Yuni', 'Mbok Tari'], tone: { body: 'woman', skin: 'medium', hair: 'low', hairColor: '#17100d', topKind: 'shirt', top: SAFFRON, bottomKind: 'trousers', bottom: '#33303c', accent: PLUM, gear: 'helmet', trade: 'Livreur' } },
};
/// What they say on stopping: `to` is where one goes, `who` their name.
export const HELLOS = {
  day: ['Bike, bike ! C’est toi pour {to} ?', 'Om swastyastu ! {to}, c’est ça ?', 'Halo, selamat siang ! Grimpe, l’ombre est de l’autre côté.', 'Mau ke mana ? Ah oui : {to}. Ayo !', '{who}, Kaki Angin. Tiens-toi bien, pas trop.'],
  golden: ['Selamat sore ! {to}, on arrive avant le soleil.', 'Bike, bike ! La lumière est belle, on prend la petite route.', 'Halo ! {to} ? Tout le monde y va à cette heure.', '{who}, enchanté. On y va pelan-pelan, doucement.'],
  dawn: ['Selamat pagi ! {to}, la route est vide à cette heure.', 'Bike, bike ! On part avant la chaleur.', 'Halo, pagi ! {to} ? Tiens-toi bien, on a le soleil dans les yeux.', '{who}, enchanté. La première course du jour porte chance.'],
  evening: ['Selamat malam ! {to} ? Phare allumé, on file.', 'Bike, bike ! Tu as de la chance, je rentrais.', 'Halo, malam-malam begini ! {to}, d’accord.', 'Om swastyastu. {who}. La route est à nous.'],
};
const FOOD_HELLOS = ['Permisi ! Une commande de {shop}, encore chaude.', 'Halo, le repas ! J’ai roulé droit pour la soupe.', 'Bike, bike… et à manger, cette fois.'];
const CHAT = ['À gauche, toujours à gauche. Ici, c’est la règle.', 'Ce carrefour, on klaxonne pour dire bonjour.', 'Sing kenken : pas de souci, je connais le raccourci.', 'Attention au chien, il croit que la rue est à lui.', 'Mon cousin tient un warung par là. Tout le monde a un cousin par là.', 'Quand il pleut, je m’arrête et j’attends. La pluie finit toujours avant moi.', 'Penjor à droite ! Ils les ont posés ce matin.'];
const BYES = ['Voilà, {to}. Suksma !', 'On y est. Hati-hati, regarde avant de traverser.', 'Arrivé ! La prochaine fois, je te montre la route de la mer.', 'Terima kasih. Bonne balade !'];
const fill = (text, { to, who, shop }) => { const s = text.replace('{to}', to).replace('{who}', who).replace('{shop}', shop); return s[0].toUpperCase() + s.slice(1); };

/// What a ride costs: getting in, then by the metre; a little more once it is dark. In whole thousands.
export function fare(length, how, sky = 'day') {
  const [start, metre] = how === 'car' ? [14000, 7] : [6000, 4];
  return Math.round((start + length * metre) * (sky === 'evening' ? 1.2 : 1) / 1000) * 1000;
}

/// A vehicle following `line`: its place, its lean, the turn of its bars. `clear`: metres free ahead, `Infinity` when nothing is in the way.
export function roll(m, dt, clear = Infinity) {
  const was = m.v, [, , allowed] = pointAt(m.line, m.at), left = m.line.length - m.at;
  const top = Math.min(Math.max(allowed, left > 0.4 ? 0.9 : 0), clear < 14 ? Math.max(0, (clear - 2.2) * 0.75) : Infinity), aim = m.aside > 0.7 ? Math.min(top, 1.6) : top;
  m.v += clamp(aim - m.v, -5 * dt, 2.4 * dt);
  if (m.v < 0.05 && !aim) m.v = 0;
  m.at = Math.min(m.line.length, m.at + m.v * dt);
  [m.x, m.z] = pointAt(m.line, m.at);
  const a = pointAt(m.line, Math.max(0, m.at - 0.8)), b = pointAt(m.line, Math.min(m.line.length, m.at + 1.6)), course = Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.2 ? Math.atan2(b[0] - a[0], -(b[1] - a[1])) : m.h;
  const off = wrap(course - m.h), turn = clamp(off * 5, -2.4, 2.4) * Math.min(1, 0.25 + m.v / 3), base = m.how === 'car' ? 2.6 : 1.28;
  m.h += turn * dt; m.aside = Math.abs(off);
  m.steer += (clamp(Math.atan(turn * base / Math.max(1.5, m.v)), -TURN, TURN) - m.steer) * Math.min(1, dt * 7);
  m.roll += ((m.how === 'car' ? -0.012 * m.v * turn : clamp(Math.atan(m.v * turn / 9.81), -0.5, 0.5)) - m.roll) * Math.min(1, dt * 6);
  m.pitch += ((dt > 0 ? (m.v - was) / dt : 0) * (m.how === 'car' ? 0.011 : 0.007) - m.pitch) * Math.min(1, dt * 6);
  m.spin = ((m.spin || 0) + m.v * dt / MODELS[m.look].hubs[1]) % (TAU * 60);
  return m.at >= m.line.length - 0.15 && m.v < 0.6;
}

export class Hail {
  constructor(city, dice = Math.random) { this.city = city; this.story = city.story; this.dice = dice; this.trip = null; this.gone = []; this.kerbs = new Map(); }

  get eco() { return this.story.bazaar.eco; }

  /// Where the street comes closest on foot: { x, z, walk }.
  kerb(x, z, how) {
    const key = `${Math.round(x / 2)}:${Math.round(z / 2)}:${how}`;
    if (!this.kerbs.has(key)) this.kerbs.set(key, this.city.streets?.kerb(x, z, (a, b) => this.story.open(a, b), how) || null);
    return this.kerbs.get(key);
  }

  /// What going to (x, z) takes from where one stands: { fare, time, length, walk } or null. To another quarter (`way`,
  /// quarters.js) the big road is counted with it.
  quote(to, how, from = this.story.s) {
    const a = this.kerb(from.x, from.z, how), b = this.kerb(to.x, to.z, how) || { x: to.x, z: to.z, walk: 0 };
    const way = a && this.city.streets.route(a, b, how), line = way && drivable(way, how);
    if (to.way) { const far = to.way.km * 1000, near = line?.length || 0; return a && { fare: fare(near + far, how, this.story.sky), time: (line?.time || 0) + far / PACE[how], length: near + far, walk: 0 }; }
    return line && line.length > 60 ? { fare: fare(line.length, how, this.story.sky), time: line.time, length: line.length, walk: Math.round(Math.hypot(to.x - way.to.x, to.z - way.to.z)) } : null;
  }

  /// Asks for a driver. `to`: { x, z, title }. A meal has `goods` and comes to one instead. Null, or why not.
  order(to, how = 'moto', goods = null) {
    const st = this.story;
    if (this.trip) return 'busy';
    if (st.drive?.riding || st.play.now || this.city.table.now) return 'hands';
    const q = goods ? null : this.quote(to, how), cost = goods ? goods.reduce((sum, id) => sum + this.city.stores.ask(st.town.eats, GOODS[id].base), DELIVERY) : q?.fare;
    if (!cost || !this.kerb(st.s.x, st.s.z, how)) return 'far';
    if (cost > this.eco.balance) return 'poor';
    const sort = this.dice() < 0.62 ? 'man' : 'woman', name = pick(PEOPLE[sort].names, this.dice);
    this.trip = { how, goods, to, fare: cost, time: q?.time, length: q?.length, state: 'search', since: st.now, ready: st.now + 1400 + 1400 * this.dice(), who: { sort, name }, m: null };
    st.w.redraw();
    return null;
  }

  /// The driver starts some way off, on a street that leads here.
  setOff() {
    const t = this.trip, { x, z } = this.story.s, k = this.kerb(x, z, t.how), ways = [], turn = this.dice() * TAU;
    if (!k) return this.cancel('Aucune rue près d’ici : approche-toi de la route.');
    for (let i = 0; i < 7 && ways.length < 3; i++) { const a = turn + i * 2.4, r = 150 + 18 * i, way = this.city.streets.route({ x: x + Math.sin(a) * r, z: z - Math.cos(a) * r }, k, t.how); if (way && way.length > 90 && way.from.d < 60) ways.push(way); }
    const way = ways.sort((a, b) => Math.abs(a.length - 220) - Math.abs(b.length - 220))[0], line = way && drivable(way, t.how, { start: 6 });
    if (!line) return this.cancel('Personne ne peut venir jusqu’ici. Essaie depuis une rue plus large.');
    t.m = this.vehicle(t.how, line, 6);
    t.kerb = k;
    this.say('coming');
    this.story.toast(`${t.who.name} arrive · ${lasting(line.time)}`, 3200);
  }

  vehicle(how, line, v = 0) { const [x, z] = pointAt(line, 0), b = pointAt(line, 1.5); return { how, look: LOOK[how], line, at: 0, v, x, z, h: Math.atan2(b[0] - x, -(b[1] - z)), roll: 0, steer: 0, pitch: 0, spin: 0, aside: 0 }; }
  say(state) { Object.assign(this.trip, { state, since: this.story.now }); this.refresh(); }

  /// Seconds left of what the trip is at.
  left() { const t = this.trip, m = t?.m; return m ? m.line.time * (1 - m.at / m.line.length) + (t.to?.way && t.state === 'ride' ? t.to.way.km * 1000 / PACE[t.how] : 0) : null; }

  cancel(why = '') {
    const t = this.trip;
    if (!t || t.state === 'mount' || t.state === 'ride' || t.state === 'stop') return false;
    if (t.m) this.leave(t.m, t.who);
    this.trip = null;
    this.story.toast(why || 'Course annulée, sans frais.', 2600);
    this.refresh();
    return true;
  }
  refresh() { if (this.city.drawer.page?.id === 'phone') this.city.drawer.draw(); this.story.w.redraw(); }

  /// The driver goes on their way and is lost to sight.
  leave(m, who) {
    const a = this.dice() * TAU;
    for (let i = 0; i < 6; i++) {
      const way = this.city.streets.route(m, { x: m.x + Math.sin(m.h + (i % 2 ? 1 : -1) * i * 0.5) * 170, z: m.z - Math.cos(m.h + (i % 2 ? 1 : -1) * i * 0.5) * 170 }, m.how), line = way && way.length > 60 && drivable(way, m.how, { end: 8 });
      if (!line) continue;
      const old = { x: m.x, z: m.z, h: m.h };
      Object.assign(m, { line, at: 0 }); [m.x, m.z] = pointAt(line, 0);
      if (Math.hypot(m.x - old.x, m.z - old.z) > 3) Object.assign(m, old);
      m.from = old;
      this.gone.push({ m, who, until: this.story.now + 40000 + a });
      return;
    }
  }

  // ------------------------------------------------------------------------------ on foot, before it

  offer() {
    const t = this.trip, st = this.story;
    if (t?.state !== 'here') return null;
    const d = Math.hypot(t.m.x - st.s.x, t.m.z - st.s.z);
    return d < REACH[t.how] ? { id: 'hail', d: d * 0.2, label: t.goods ? 'Prendre la commande' : `Monter avec ${t.who.name}` } : null;
  }

  begin() {
    const t = this.trip, st = this.story;
    if (t?.state !== 'here') return;
    st.keys.clear();
    if (t.goods) {
      if (!this.eco.pay(t.fare, BRAND, 'delivery', t.goods.map(id => GOODS[id].name).join(', '))) return st.toast(`Il te manque ${rp(t.fare - this.eco.balance)}.`, 2600);
      for (const id of t.goods) this.eco.put(id);
      st.act('hand', 'parcel'); st.sound.play?.('coin'); st.bazaar.after();
      st.toast(`Payé ${rp(t.fare)}. Le repas est dans ton sac (I).`, 3400);
      this.speak(pick(['Selamat makan !', 'Bon appétit, je file.', 'Suksma !'], this.dice));
      const { m, who } = t; this.trip = null; this.leave(m, who);
      return;
    }
    const b = this.kerb(t.to.x, t.to.z, t.how) || t.to, way = this.city.streets.route(t.m, b, t.how), line = way && drivable(way, t.how);
    if (!line && !t.to.way) return this.cancel('La route est barrée. Course annulée, sans frais.');
    t.next = line || null;                                  // null: already where the big road begins t.foot = [st.s.x, st.s.z];
    if (st.atlas.pin && Math.hypot(st.atlas.pin.x - t.m.x, st.atlas.pin.z - t.m.z) < 6) st.atlas.pin = null;
    this.say('mount');
  }

  speak(text, ms = 4200) { this.said = { text, until: this.story.now + ms }; }

  // ------------------------------------------------------------------------------ each frame

  /// Metres free ahead of `m`: whoever drives the same way, someone standing in the lane.
  ahead(m) {
    const st = this.story, fx = Math.sin(m.h), fz = -Math.cos(m.h), half = MODELS[m.look].half[0], see = (x, z, wide) => { const dx = x - m.x, dz = z - m.z, f = dx * fx + dz * fz; return f > 0 && f < 18 && Math.abs(dz * fx - dx * fz) < wide ? f - half : Infinity; };
    let free = Infinity;
    for (const item of st.w.traffic?.items || []) {
      if (item.px === undefined || item.free || item.boat || Math.abs(item.px - m.x) > 20 || Math.abs(item.pz - m.z) > 20) continue;
      const kind = KINDS[item.kind], person = kind === 'person' || kind === 'walker';
      if (!person && item.hx * fx + item.hz * fz > 0.3) free = Math.min(free, see(item.px, item.pz, 1.15) - (kind === 'scooter' ? 0.9 : 2.3));
    }
    if (!this.aboard && !st.drive?.riding) free = Math.min(free, see(st.s.x, st.s.z, 1) - 0.4);
    for (const n of st.crowd) free = Math.min(free, see(n.x, n.z, 0.8) - 0.4);
    // whoever will not move on is gone round in the end
    m.stuck = free < 3 && m.v < 0.3 ? (m.stuck || 0) + 1 / 60 : Math.max(0, (m.stuck || 0) - 1 / 240);
    return m.stuck > 5 ? Infinity : free;
  }

  get aboard() { return ['mount', 'ride', 'stop'].includes(this.trip?.state); }

  /// True while it needs frames; 'ride' moves the player along.
  step(dt) {
    const t = this.trip, st = this.story;
    this.gone = this.gone.filter(g => { const end = roll(g.m, dt, this.ahead(g.m)); return !end && st.now < g.until && Math.hypot(g.m.x - st.s.x, g.m.z - st.s.z) < 130; });
    if (!st.drive?.riding) {
      const m = t?.m && t.state !== 'here' ? t.m : this.gone[0]?.m;
      if (m) { this.kept = true; st.w.traffic?.yieldTo({ x: m.x, z: m.z, dx: Math.sin(m.h), dz: -Math.cos(m.h), speed: m.v, long: MODELS[m.look].half[0], wide: MODELS[m.look].half[1] }, dt); } else if (this.kept) { this.kept = false; st.w.traffic?.yieldTo(null, dt); }
    }
    if (!t) return this.gone.length > 0;
    const age = st.now - t.since;
    if (t.state === 'search') { if (st.now > t.ready) this.setOff(); return true; }
    if (t.state === 'coming') {
      if (Math.hypot(st.s.x - t.kerb.x, st.s.z - t.kerb.z) > 40 && st.now - (t.asked || 0) > 4000) this.follow();
      if (roll(t.m, dt, this.ahead(t.m))) {
        this.speak(fill(pick(t.goods ? FOOD_HELLOS : HELLOS[st.hour || st.sky] || HELLOS.day, this.dice), { to: t.to?.title || '', who: t.who.name, shop: st.town.stores[st.town.eats]?.at || 'la cuisine' }), 6500);
        this.say('here');
        st.toast(t.goods ? `${t.who.name} est là avec ta commande.` : `${t.who.name} est là, au bord de la route.`, 3000);
        st.sound.play?.('horn');
      }
      return true;
    }
    if (t.state === 'here') {
      t.m.v = 0; t.m.steer *= 1 - Math.min(1, dt * 4); t.m.roll *= 1 - Math.min(1, dt * 6); t.m.pitch *= 1 - Math.min(1, dt * 6);
      if (age > WAITS / 2 && !t.called) { t.called = true; st.toast(`${t.who.name} t’attend encore un peu.`, 2600); }
      if (age > WAITS) this.cancel(`${t.who.name} est reparti. Rien à payer.`);
      return true;
    }
    if (t.state === 'mount') { if (age > HOP) { if (!t.next) { this.sit(); this.far(); return true; } Object.assign(t.m, { line: t.next, at: 0 }); t.talk = st.now + 9000; st.cam.yaw = t.m.h; this.say('ride'); } this.sit(); return true; }
    if (t.state === 'ride') {
      if (this.city.quarters.off) { this.sit(); return true; }
      const end = roll(t.m, dt, this.ahead(t.m));
      this.sit();
      if (!st.draggedAt || st.now - st.draggedAt > 1400) st.cam.yaw += wrap(t.m.h - st.cam.yaw) * Math.min(1, dt * 2.6);
      if (st.now > t.talk && this.left() > 14) { this.speak(pick(CHAT.filter(c => c !== t.last), this.dice), 5200); t.last = this.said.text; t.talk = st.now + 17000 + 9000 * this.dice(); }
      if (end && t.to.way) this.far(); else if (end) { t.foot = this.beside(t.m, t.to); this.say('stop'); }
      return true;
    }
    if (t.state === 'stop' && age > HOP) this.drop();
    return true;
  }

  /// The one who called has walked on: the driver comes where they are now.
  follow() {
    const t = this.trip, { x, z } = this.story.s, k = this.kerb(x, z, t.how);
    t.asked = this.story.now;
    if (!k || Math.hypot(k.x - t.kerb.x, k.z - t.kerb.z) < 15) return;
    const way = this.city.streets.route(t.m, k, t.how), line = way && drivable(way, t.how, { start: t.m.v });
    if (line) { t.kerb = k; Object.assign(t.m, { line, at: 0 }); }
  }

  /// The player goes where the seat goes.
  sit() { const m = this.trip.m, s = this.story; [s.s.x, , s.s.z] = this.seat(m, m.how === 'car' ? [0, 0.6] : BEHIND); s.heading = m.h; }
  seat(m, [a, up]) { const out = Math.sin(m.roll) * up; return [m.x + Math.sin(m.h) * a + Math.cos(m.h) * out, this.story.w.ground(m.x, m.z) + Math.cos(m.roll) * up, m.z - Math.cos(m.h) * a + Math.sin(m.h) * out]; }

  /// Where one sets foot: beside the vehicle, on the side one is going to.
  beside(m, to) {
    const st = this.story, half = MODELS[m.look].half, spots = [];
    for (const r of [0.75, 1.3, 2.2, 3.4]) for (const [a, b] of [[0, -1], [0, 1], [-0.6, -1], [-0.6, 1], [0.6, -1], [0.6, 1], [-1, 0]]) { const u = a * (half[0] + (b ? 0 : r)), v = b * (half[1] + r), x = m.x + Math.sin(m.h) * u + Math.cos(m.h) * v, z = m.z - Math.cos(m.h) * u + Math.sin(m.h) * v; if (st.open(x, z)) spots.push([Math.hypot(x - to.x, z - to.z) + r * 1.5, x, z]); }
    const best = spots.sort((p, q) => p[0] - q[0])[0];
    return best ? [best[1], best[2]] : st.wayOut(m.x, m.z);
  }

  drop() {
    const t = this.trip, st = this.story, due = Math.min(t.fare, this.eco.balance), d = Math.hypot(t.to.x - t.foot[0], t.to.z - t.foot[1]);
    [st.s.x, st.s.z] = t.foot; st.speed = 0;
    this.eco.pay(due, `${t.who.name} · ${BRAND}`, 'ride', `${t.how === 'car' ? 'Voiture' : 'Moto'} : ${t.to.title}`);
    this.city.s.rides++;
    st.sound.play?.('coin');
    this.speak(fill(pick(BYES, this.dice), { to: t.to.title, who: t.who.name }), 5200);
    if (d > 9) this.city.pin(t.to.x, t.to.z, t.to.title);
    st.toast(`Course payée : ${rp(due)}${d > 9 ? ` · encore ${metres(d)} à pied` : ''}`, 3800);
    this.trip = null;
    this.leave(t.m, t.who);
    st.bazaar.after(); this.refresh();
  }

  /// Where the big road begins, on the way to another quarter: it is paid now, and that quarter opens.
  far() {
    const t = this.trip, st = this.story, due = Math.min(t.fare, this.eco.balance);
    if (this.city.quarters.off) return;
    this.eco.pay(due, `${t.who.name} · ${BRAND}`, 'ride', `${t.how === 'car' ? 'Voiture' : 'Moto'} : ${t.to.title}`);
    this.city.s.rides++;
    st.sound.play?.('coin');
    this.city.quarters.leave(t.to.way, t);
  }

  /// Closes one's eyes until the last corner.
  skip() {
    const t = this.trip, st = this.story;
    if (t?.state !== 'ride' || t.skipped || this.left() < 8) return false;
    t.skipped = true;
    if (t.to.way) { st.bazaar.wait(this.left() - t.to.way.km * 1000 / PACE[t.how]); this.far(); return true; }
    st.drunk.faded(true);
    setTimeout(() => {
      if (this.trip === t && t.state === 'ride') { st.bazaar.wait(this.left()); t.m.at = Math.max(t.m.at, t.m.line.length - 16); t.m.v = 4; [t.m.x, t.m.z] = pointAt(t.m.line, t.m.at); const b = pointAt(t.m.line, t.m.at + 2); t.m.h = Math.atan2(b[0] - t.m.x, -(b[1] - t.m.z)); this.sit(); st.cam.yaw = t.m.h; st.held = null; }
      st.w.redraw(); st.drunk.faded(false);
    }, 380);
    return true;
  }

  verb() { return this.trip.state === 'ride' && !this.trip.skipped && this.left() > 8 ? 'Passer le trajet' : null; }

  // ------------------------------------------------------------------------------ what is seen of it

  camera() {
    const m = this.trip.m;
    if (this.story.eyes && this.trip.state === 'ride') {
      const [x, y, z] = this.seat(m, BEHIND), yaw = this.story.cam.yaw, side = m.how === 'car' ? -0.3 : 0.3, ex = x + Math.cos(m.h) * side, ez = z + Math.sin(m.h) * side, look = clamp(0.3 - this.story.cam.pitch, -0.6, 0.5);
      return { eye: [ex, y + 0.72, ez], target: [ex + Math.sin(yaw) * 8, y + 0.72 + Math.sin(look) * 8 - 0.6, ez - Math.cos(yaw) * 8], near: 0.16 };
    }
    return m.how === 'car' ? { far: 9 + m.v * 0.22, pitch: 0.24, up: 1.5 } : { far: 6 + m.v * 0.2, pitch: 0.2, up: 1.35 };
  }

  /// The passenger, for this frame.
  body() {
    const t = this.trip, m = t.m, st = this.story, k = clamp((st.now - t.since) / HOP, 0, 1), soft = k * k * (3 - 2 * k), on = t.state === 'mount' ? soft : t.state === 'stop' ? 1 - soft : 1;
    if (t.how === 'car' && on > 0.55) return { hidden: true };
    const seat = this.seat(m, t.how === 'car' ? [0, 0.5] : BEHIND), ground = st.w.ground(m.x, m.z), foot = t.foot || [seat[0], seat[2]];
    const at = { x: foot[0] + (seat[0] - foot[0]) * on, z: foot[1] + (seat[2] - foot[1]) * on, heading: m.h };
    if (on < 0.4 || t.how === 'car') return { ...at, state: 'walk', phase: st.now / 160, pace: 0.7 };
    return { ...at, state: 'ride', phase: 0, on: { type: m.look, steer: 0, behind: true }, seat: { y: ground + (seat[1] - ground) * on + Math.sin(k * Math.PI) * 0.18 * (1 - on), roll: m.roll * on, pitch: m.pitch * on } };
  }

  all() { return [...(this.trip?.m ? [{ m: this.trip.m, who: this.trip.who, here: this.trip.state === 'here' ? this.trip.since : null }] : []), ...this.gone]; }

  /// The drivers one can see: those of the scooters; in a car they are part of it.
  actors() {
    const st = this.story, t = st.now / 1000;
    return this.all().filter(v => v.m.how === 'moto').map(({ m, who, here }) => {
      const [a, up] = SCOOTERS[m.look].seat, [x, y, z] = this.seat(m, [a, up]), wave = here ? (st.now - here) / 1000 : 9;
      return { npc: (this.npcs ||= {})[who.sort] ||= { id: 'angin-' + who.sort, tone: { ...PEOPLE[who.sort].tone, town: st.town.id } }, x, z, heading: m.h, state: 'ride', phase: 0, t, on: { type: m.look, steer: m.steer }, seat: { y, roll: m.roll, pitch: m.pitch }, gaze: here ? st.s : null, hail: here && wave < 2.2 ? Math.sin(wave / 2.2 * Math.PI) ** 0.6 : 0, smile: 0.6 };
    });
  }

  rides() {
    return this.all().map(({ m, here }) => ({ name: m.look, x: m.x, y: this.story.w.ground(m.x, m.z), z: m.z, h: m.h, pitch: m.pitch, roll: m.roll, steer: m.steer, spin: m.spin, paint: hex(PAINT[m.how]), seed: 0.42, parked: false }));
  }

  /// What is left of the way, as points, while one is on it.
  way() { const t = this.trip; if (t?.state !== 'ride' && t?.state !== 'coming') return null; const i = indexAt(t.m.line, t.m.at); return [[t.m.x, t.m.z], ...t.m.line.p.slice(i + 1)]; }
  voice() { const m = this.trip?.m || this.gone[0]?.m; return m && this.said && this.said.until > this.story.now ? { text: this.said.text, x: m.x, z: m.z } : null; }
}
