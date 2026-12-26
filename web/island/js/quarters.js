// Island Story: the road to another quarter of the same town, too far to walk to and on a ground of its own. A quarter says
// which town it is `of`, and each of the two where its road out begins (`ways`, data/cities/README.md). One goes there
// with a driver of Kaki Angin, called from the phone, the map or the road sign, or on the vehicle one drives, from the sign
// on. The page of the other quarter then opens where one arrives.
//
// One leads one life in all of Bali: what one is, has and knows (LIFE) is saved with the island, and each town keeps where
// one stands in it, its own missions and its own vehicles.
import { lasting, metres } from './streets.js';
import { START, SAVINGS } from './economy.js';
import { TYPES } from './drive.js';
import { WARN } from './drunk.js';

export const LIFE = ['gauges', 'purse', 'drink', 'play', 'social', 'body', 'city'];
export const PACE = { moto: 9.5, car: 11, scooter: 9.5, bike: 4.5, minibus: 10 };              // metres a second on the big road
const THIRST = { scooter: 0.1, car: 0.25, minibus: 0.3 };                                      // litres for a kilometre
const SPARE = 0.4;                                                                             // litres one does not set off without

// ------------------------------------------------------------------------------------------------ the saves

/// The open country between the towns: the id it is kept under, and with it the life one leads in the whole of Bali.
export const HOME = 'Bali';
const life = raw => Object.fromEntries(LIFE.filter(k => raw?.[k] !== undefined).map(k => [k, raw[k]]));

/// The save of `town` with the life one leads in all of Bali; null for someone who never came.
export function joined(towns, town) {
  const own = towns[town.id], home = towns[HOME];
  return home && town.id !== HOME ? { ...own, ...life(home) } : own || null;
}

/// The name under which people's opinions are kept: a town and its quarters are one; none out in the country (bonds.js).
export const place = town => (town.id === HOME ? null : (town.of || town.id).toLowerCase());

/// All the saves once `s` is written for `town`: what goes for the whole of the island is kept with it.
export function parted(towns, town, s) {
  if (town.id === HOME) return { ...towns, [HOME]: s };
  const own = { ...s, of: HOME };
  for (const k of LIFE) delete own[k];
  return { ...towns, [town.id]: own, [HOME]: { ...towns[HOME], ...life(s) } };
}

/// The saves of before, each town with a life of its own, as one: nothing earned, learnt or bought in any of them is lost.
/// What one feels just now is what one felt where one played last.
export function gathered(towns) {
  if (!towns || towns[HOME]) return towns || {};
  const clock = t => t?.purse?.clock || 0, homes = Object.entries(towns).filter(([, t]) => t && !t.of && LIFE.some(k => t[k] !== undefined)).sort((a, b) => clock(b[1]) - clock(a[1]));
  if (!homes.length) return towns;
  const out = Object.fromEntries(Object.entries(towns).map(([id, t]) => { const own = { ...t, of: HOME }; for (const k of LIFE) delete own[k]; return [id, own]; }));
  const all = homes.map(([, t]) => t), [now] = all, sum = (of, start = 0) => all.reduce((s, t) => s + (Number.isFinite(of(t)) ? of(t) - start : 0), start), count = maps => maps.reduce((o, m) => { for (const [k, v] of Object.entries(m || {})) o[k] = (o[k] || 0) + v; return o; }, {});
  const best = (maps, better = Math.max) => maps.reduce((o, m) => { for (const [k, v] of Object.entries(m || {})) o[k] = k in o ? better(o[k], v) : v; return o; }, {}), any = of => all.find(of);
  const moto = any(t => t.city?.moto), garage = homes.find(([, t]) => t === moto)?.[0];
  out[HOME] = {
    ...life(now),
    ...(now.purse || any(t => t.purse) ? { purse: { ...now.purse, rp: sum(t => t.purse?.rp, START), bank: sum(t => t.purse?.bank, SAVINGS), items: count(all.map(t => t.purse?.items)), deeds: best(all.map(t => t.purse?.deeds)), log: all.flatMap(t => t.purse?.log || []).reverse(), clock: clock(now) } } : {}),
    ...(any(t => t.social) ? { social: { ...now.social, me: Object.assign({}, ...all.map(t => t.social?.me).reverse()), bonds: Object.assign({}, ...homes.map(([id, t]) => Object.fromEntries(Object.entries(t.social?.bonds || {}).map(([who, b]) => [id.toLowerCase() + '.' + who, b])))), news: all.flatMap(t => t.social?.news || []).reverse() } } : {}),
    ...(any(t => t.play) ? { play: { rice: Math.max(...all.map(t => t.play?.rice || 0)), done: count(all.map(t => t.play?.done)) } } : {}),
    ...(any(t => t.body) ? { body: { ...now.body, who: best(all.map(t => t.body?.who), a => a), best: best(all.map(t => t.body?.best)), load: best(all.map(t => t.body?.load)), book: all.flatMap(t => t.body?.book || []).reverse() } } : {}),
    ...(any(t => t.city) ? { city: { ...now.city, moto: moto ? { in: garage, ...moto.city.moto } : null, meals: sum(t => t.city?.meals), rides: sum(t => t.city?.rides), jobs: sum(t => t.city?.jobs) } } : {}),
  };
  return out;
}

/// What a vehicle of the quarter `from` is called in the quarter `to`: its own name where it is at home and for one's own
/// scooter, else with where it comes from before it. Those of the open country are known by where they stood.
export const called = (id, from, to, home = null) => (id === 'mine' ? id : id.startsWith(to + ':') && to !== HOME ? id.slice(to.length + 1) : id.includes(':') ? id : from === HOME && home ? `${from}:${Math.round(home[0])}_${Math.round(home[1])}` : `${from}:${id}`);

/// The save of the quarter one gets to by `way`, from `town`: on `v` ({ id, type, look, accent, fuel, home }) where the road
/// comes in, or set down by a driver at the usual place.
export function arrival(save, way, town, v = null) {
  const { x, z, yaw, came, ...kept } = save || {}, out = { ...kept, ...(way.to === HOME ? {} : { of: HOME }), came: { from: town.name, km: way.km } };
  const fleet = { ...kept.fleet, at: { ...kept.fleet?.at }, on: null };
  if (v) {
    const id = called(v.id, town.id, way.to, v.home);
    fleet.at[id] = [...way.there, v.fuel];
    fleet.on = id;
    if (id.includes(':')) fleet.guests = { ...fleet.guests, [id]: { type: v.type, ...(v.look ? { look: v.look } : {}), accent: v.accent } };
    [out.x, out.z, out.yaw] = way.there;
  }
  return { ...out, fleet };
}

/// A save of the open country with its places moved by `way`: they are kept as points of the island, and lived in as metres.
export function moved(save, way) {
  if (!save) return save;
  const out = { ...save }; if (Number.isFinite(save.x) && Number.isFinite(save.z)) [out.x, out.z] = way(save.x, save.z);
  if (save.fleet?.at) out.fleet = { ...save.fleet, at: Object.fromEntries(Object.entries(save.fleet.at).map(([id, [x, z, ...more]]) => [id, [...way(x, z), ...more]])) };
  return out;
}

// ------------------------------------------------------------------------------------------------ in the town

export class Quarters {
  constructor(city) { this.city = city; this.story = city.story; this.off = null; }

  get ways() { return this.story.town.ways || []; }
  /// The road out one stands by: near enough to its sign.
  here() { const { x, z } = this.story.s; return this.ways.find(w => Math.hypot(w.x - x, w.z - z) < w.r) || null; }
  /// The same as somewhere a driver may take one.
  aim(w) { return { id: 'way:' + w.to, x: w.x, z: w.z, title: w.name, way: w, note: `${metres(w.km * 1000)} par ${w.by}` }; }
  aims() { return this.ways.map(w => this.aim(w)); }

  /// Whether one's own scooter stands in this quarter: where one bought it, or where one last left it.
  keeps(moto) { return !!moto && (moto.in || this.story.town.id) === this.story.town.id; }

  // ------------------------------------------------------------------------------ by the road sign

  /// On foot: a driver, for one does not walk that far.
  offer() {
    const w = !this.city.hail.trip && this.here();
    return w ? { id: 'way', d: Math.hypot(w.x - this.story.s.x, w.z - this.story.s.z), label: `Aller à ${w.name}`, way: w } : null;
  }
  begin(w) { this.city.phone('go'); if (this.city.drawer.page?.id === 'phone') { this.city.tap(this.city.drawer.page, 'aim', 'way:' + w.to); this.city.drawer.reveal(); } }

  /// On a vehicle with wheels: what the button says there.
  verb() { const v = this.story.drive?.riding, w = v && !TYPES[v.m.type].boat && this.here(); return w ? `Vers ${w.name}` : null; }

  /// One is asked before taking the big road.
  ask(w = this.here()) {
    const st = this.story, { m } = st.drive.riding, k = TYPES[m.type], pump = st.drive.pump(k);
    Object.assign(m, { v: 0, u: 0 });
    st.keys.clear();
    const drunk = st.drunk.b >= WARN, dry = k.tank && m.fuel < SPARE, text = drunk ? 'Tu as trop bu pour la grande route. Laisse le véhicule ici : un pilote t’y emmène.' : dry ? `Le réservoir est presque vide. ${pump?.out || 'Fais le plein avant de partir.'}` : `${metres(w.km * 1000)} par ${w.by}. Compte ${lasting(w.km * 1000 / PACE[m.type])}. ${m.type === 'bike' ? 'À vélo, on roule sur le bas-côté et on boit avant de partir.' : 'On roule à gauche.'}`;
    st.render({ name: `Vers ${w.name}`, role: 'La route', till: true }, { text, clear: true, choices: [
      ...(drunk || dry ? [] : [{ label: `Rouler jusqu’à ${w.name}`, go: () => { this.leave(w); return null; } }]),
      { label: 'Descendre ici', go: () => { st.drive.leave(); return null; } },
      { label: 'Rester par ici', go: () => null }] });
  }

  // ------------------------------------------------------------------------------ on the way

  /// Leaves for the other quarter, with a driver or on what one drives; the page of that quarter opens.
  leave(w, driver = null) {
    const st = this.story, { town } = st, v = driver ? null : st.drive?.riding, type = driver ? driver.how : v?.m.type;
    if (this.off || !type) return;
    this.off = w;
    st.keys.clear(); st.close(); this.city.drawer.hide();
    st.bazaar.wait(w.km * 1000 / PACE[type], true);
    const with_ = v && { id: v.id, type, look: v.m.look, accent: v.accent, home: v.home, fuel: Math.round(Math.max(TYPES[type].tank ? 0.2 : 0, v.m.fuel - w.km * (THIRST[type] || 0)) * 100) / 100 };
    const kept = v && { id: v.id, in: this.city.s.moto?.in };
    st.travel({ town: w.to }, `En route vers ${w.name} · ${metres(w.km * 1000)}`, {
      pack: () => {
        if (v?.id === 'mine') this.city.s.moto.in = w.to;
        if (v) st.drive.send(v);
        st.save();
        const all = st.saves(); all.towns[w.to] = arrival(all.towns[w.to], w, town, with_); st.keep(all);
      },
      done: ok => { this.off = null; if (!ok && kept?.id === 'mine') this.city.s.moto.in = kept.in; },
    });
  }

  /// The first words where one arrives.
  hello(came) { if (came && typeof came.from === 'string' && Number.isFinite(came.km)) this.story.toast(`${this.story.town.name} · ${metres(came.km * 1000)} depuis ${came.from}`, 4200); }
}
