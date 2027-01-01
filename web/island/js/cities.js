// Island Story: a town, read from its own folder. One engine plays every town; what makes Canggu Canggu is in
// data/cities/canggu/ and nowhere else (data/cities/README.md says what each field does, tools/test_web.mjs checks it).
//
//   city.json     bounds, where one arrives, the coast, the land, the light, the animals, how busy and untidy its streets are, events
//   places.json   its places: what each is, where, what one does there; small deliveries; vehicles one may take
//   people.json   its neighbours, its regulars, those who are part of the scenery, what they say of the town
//   scene.json    what stands at each place, and where people sit, work or watch
//   quests.json   its missions (story-quests.js)
//   streets.json  only with a street plan: the lines of its main roads, shopping streets, gangs... (tools/story_streets.py)
//
// `assemble` puts the five together into what the modules use. The houses, streets, trees and water are not here: they are
// the district's own (data/<Town>.bin, from OpenStreetMap), the same as in the viewer.

import { KITS, POSTS } from './kits.js';
import { gymAt } from './gymyard.js';
import { OPEN } from './coast.js';
import { TIDY } from './disorder.js';
import { LIVING } from './streetlife.js';
import { DENSITY } from './traffic.js';
import { SPORTSWEAR, WARDROBE } from './crowd.js';
import { KIN, bodied } from './looks.js';
import { checkQuests } from './story-quests.js';
import { SUBJECTS } from './souls.js';
import { PLACE, tradable } from './economy.js';
import { HALF, RANKS } from './roads.js';
import { checkFront } from './seafront.js';
import { checkPromenade } from './promenade.js';
import { checkSurf } from './surfers.js';
import { checkPort } from './boats.js';
import { ACTS } from './lives.js';
import { checkMoments } from './moments.js';

export const PARTS = ['city', 'places', 'people', 'scene', 'quests'];
export const folder = id => `data/cities/${id.toLowerCase()}/`;

/// What one may do at a place. The first five are things to do in themselves, one of each a town (activities.js).
export const PLAYS = ['pray', 'gamelan', 'rice', 'kite', 'fish'];
export const INTERACTIONS = [...PLAYS, 'visit', 'store', 'table', 'motors', 'gym', 'till', 'sleep'];
/// Where a place is told of: by people one asks, among the destinations of the phone, on the map.
export const SHOWN = ['talk', 'phone', 'map'];
/// What a place is, for everyone who speaks of it (parley.js knows the words) and for its mark on the map.
export const PLACE_KINDS = ['warung', 'marche', 'temple', 'plage', 'riziere', 'surf', 'argent', 'sport', 'boutique', 'chambre', 'jeu', 'banjar', 'falaise', 'rue', 'port', 'parkir', 'patung'];
/// What grows where nothing is built: the numbers the shaders know (renderer.js, field.js). 0: plain grass.
export const LANDS = { grass: 0, rice: 1, scrub: 2 };
export const SKIES = ['day', 'golden', 'evening'];
/// Which way one looks to see the open sea from the beach: where it is west, the sun sets over it.
export const FACES = Object.keys(OPEN);
/// How busy and untidy the streets are: `streets` in city.json, each number told of where it is used.
export const STREETS = { traffic: DENSITY, disorder: TIDY, living: LIVING };

/// The town `id`, fetched. `read(path)` answers the JSON of a file. What is wrong with it is said, not hidden.
export async function loadCity(id, read, hosts = parts => parts) {
  const files = await Promise.all(PARTS.map(part => read(folder(id) + part + '.json'))), parts = Object.fromEntries(PARTS.map((part, i) => [part, files[i]]));
  if (parts.city.streets?.plan) parts.streets = await read(folder(id) + 'streets.json');
  for (const words of check(parts)) console.error(`${folder(id)} ${words}`);
  return assemble(await hosts(parts));
}

const by = (list, of) => Object.fromEntries(list.map(v => [v.id, of(v)]).filter(([, v]) => v !== undefined));
const temper = ([warm, calm, curious, busy]) => ({ warm, calm, curious, busy });
/// Who someone is, as souls.js has it: their temper spelled out.
const soul = s => ({ ...s, temper: temper(s.temper) });
/// [model, x, z, yaw, accent, more]: one thing of the scenery.
const thing = ([model, x, z, yaw = 0, accent, more]) => ({ model, x, z, yaw, ...(accent ? { accent } : {}), ...more });
/// [haunt or haunts, what one may do, x, z, facing, more]: one place to be.
const spot = ([haunt, acts, x, z, face, more]) => ({ haunt, acts, x, z, face, ...more });

/// The five files as one town.
export function assemble({ city, places, people, scene, quests, streets = {} }) {
  const town = { ...city, quests, streets: Object.fromEntries(Object.entries(STREETS).map(([part, all]) => [part, { ...all, ...city.streets?.[part] }])), population: { visitors: 0.3, ...city.population } };
  town.plan = Object.entries(city.streets?.plan || {}).map(([rank, { pavement = 0, shops = 0 }]) => ({ rank, kind: RANKS[rank], half: HALF[RANKS[rank]], pavement, shops, lines: streets[rank] || [] }));
  town.dawn = city.ambiance?.golden === 'dawn';                                               // it looks east: the low light is the morning's
  const all = places.places || [], neighbours = people.neighbours || [], open = p => p.store && { name: p.name, kind: p.kind, hours: p.hours, x: p.x, z: p.z, ...p.store, ...(['table', 'motors', 'gym'].includes(p.interaction) ? { [p.interaction]: true } : {}) };

  // the gym first: its desk is where its place is
  const hall = all.find(p => p.gym);
  town.gym = hall ? { ...gymAt({ ...hall.gym, haunt: hall.id, keeper: hall.store.keeper }), id: hall.id, name: hall.store.name || hall.name } : null;
  const list = all.map(p => ({ ...p, ...(p === hall ? { x: town.gym.desk.x, z: town.gym.desk.z } : {}) }));

  town.places = by(list, p => p);
  town.stores = by(list, p => open(p));
  town.plays = Object.fromEntries(list.filter(p => PLAYS.includes(p.interaction)).map(p => [p.interaction, p]));
  town.bed = list.find(p => p.interaction === 'sleep') || null;
  town.till = list.find(p => p.interaction === 'till') || null;
  town.eats = Object.keys(town.stores).find(id => town.stores[id].table) || null;            // the store whose tables one sits at
  town.garage = Object.keys(town.stores).find(id => town.stores[id].motors) || null;         // the one that sells scooters
  town.wardrobe = Object.keys(town.stores).find(id => town.stores[id].clothes === 'all') || null;      // the one that sells whole outfits
  town.errands = places.errands || []; town.ways = city.ways || [];                            // the roads to its other quarters (quarters.js)
  town.vehicles = places.vehicles || {};

  town.npcs = neighbours.map(({ soul: _, shop, gauge, thanks, fuel, guards, ...n }) => ({ ...n, tone: bodied(`${n.id}-${city.id}`, n.tone, { known: !!n.tone.face }) }));      // what the file leaves out of a body: looks.js
  town.souls = by(neighbours, n => n.soul && soul(n.soul));
  town.gauges = by(neighbours, n => n.gauge);                                                 // which of the three they judge by
  town.shops = by(neighbours, n => n.shop);
  town.thanks = by(neighbours, n => n.thanks);
  town.fuel = neighbours.filter(n => n.fuel).map(n => ({ who: n.id, ...n.fuel }));
  town.guardian = neighbours.find(n => n.guards)?.id || null;
  town.regulars = (people.regulars || []).map(soul);
  town.extras = (people.extras || []).map(e => e.who);
  town.experts = people.experts || {};
  town.sayings = people.sayings || {};

  town.scene = { base: 'assets/', clearings: [...(scene.clearings || []), ...(town.gym ? [town.gym.clearing] : [])], canopies: town.gym ? [town.gym.canopy] : [], lots: scene.lots || [], sacred: scene.sacred || [], solids: scene.solids || [], levels: scene.levels || [], lawns: scene.lawns || [],
    people: (people.extras || []).map(({ who, ...e }, i) => ({ ...e, tone: bodied(`extra${i}-${city.id}`, e.tone) })) };
  town.scene.props = (scene.sets || []).flatMap(set => set.things.flatMap(row => { const [name, x, z, yaw, accent] = row; return name[0] === '@' ? KITS[name.slice(1)](x, z, yaw, accent, town) : [thing(row)]; }));
  town.scene.lines = scene.lines || {}; town.scene.rows = scene.rows || []; town.scene.promenade = scene.promenade || null; town.scene.surf = scene.surf || null;                                                          // set out by tidy.js, once the houses and the streets are known
  const rite = (town.events || []).find(e => e.procession);
  if (rite) town.scene.procession = { ...rite.procession, when: rite.when };
  town.scene.life = {
    haunts: by(list, p => p.haunt && { name: p.name, x: p.x, z: p.z, ...p.haunt }),
    spots: (scene.spots || []).flatMap(row => (typeof row[0] === 'string' && row[0].startsWith('@@') ? POSTS[row[0].slice(2)](row[1], town) : [spot(row)])),
  };
  return town;
}

// ------------------------------------------------------------------------------------------------ is it sound?

const number = v => typeof v === 'number' && Number.isFinite(v), text = v => typeof v === 'string' && v.trim().length > 0;
const OUTFITS = Object.fromEntries([...WARDROBE, ...SPORTSWEAR].map(w => [w.id, w])), HEX = /^#[0-9a-f]{6}$/i, VEHICLES = ['bike', 'jukung', 'speedboat', 'scooter', 'kayak'];
/// What a regular may wear otherwise than their outfit has it; and, for one with `own`, all that makes them known from afar.
const colour = v => HEX.test(v), one = (...list) => v => list.includes(v), within = (a, b) => v => number(v) && v >= a && v <= b;
const WEAR = { top: colour, bottom: colour, accent: colour, hairColor: colour, gear: one('cap', 'hat', 'bandana', 'udeng', 'panama', null), old: one(true) };
const OWN = { ...WEAR, skinHex: colour, eyes: colour, hat: colour, frame: colour, chain: colour, flower: colour, sandals: v => v === 'bare' || HEX.test(v), hair: one('short', 'crop', 'curly', 'wavy', 'afro', 'long', 'bun', 'low'), topKind: one('tee', 'shirt', 'sweat', 'kebaya', 'singlet'), bottomKind: one('shorts', 'trousers', 'sarong'), pattern: one('batik', 'poleng', 'plain'),
  beard: one('stubble', 'full', 'thick', 'moustache', 'thin', null), roots: one('africa', 'east'), watch: colour, denim: one(true), glasses: one('round', 'fine', 'dark'), print: one(true), fitted: one(true), sleeve: one('short'), belt: one(true), earrings: colour, brim: within(0.04, 0.12), visitor: one(true, false), tall: within(0.8, 1.12), slim: within(0.8, 1.2), neck: one('open'), shape: v => within(-1, 2.4)(v?.fat ?? 0) && within(-1, 1.5)(v?.muscle ?? 0), traits: v => v && Object.values(v).every(t => number(t) || Array.isArray(t)) };
/// The trades that have gestures of their own (characters.js), and the parts of the scenery one may drive away (drive.js).
const GESTURES = ['elder', 'vendor', 'guide', 'youth', 'fisher', 'shaper', 'leader'], LEFT = new Set(['scooter', 'parked_van']);

/// Everything wrong with a town's five files, as sentences; none when it can be played. `known`: models that exist, if one can tell.
export function check(parts, known = null) {
  const bad = [], { city, places, people, scene, quests } = parts, say = (ok, words) => { if (!ok) bad.push(words); };
  for (const part of PARTS) if (!parts[part] || typeof parts[part] !== 'object') return [`${part}.json is missing`];
  const a = city.area || {}, inside = p => number(p.x) && number(p.z) && p.x > a.minX && p.x < a.maxX && p.z > a.minZ && p.z < a.maxZ;

  say(text(city.id) && text(city.name) && (city.short === undefined || text(city.short)), 'city: an id and a name');
  say([a.minX, a.maxX, a.minZ, a.maxZ].every(number) && a.minX < a.maxX && a.minZ < a.maxZ, 'city: an area with a size');
  say(city.start && inside(city.start) && number(city.start.yaw), 'city: one arrives inside the area');
  say(city.land in LANDS, `city: land is one of ${Object.keys(LANDS)}`);
  const c = city.coast;
  say(!c || Array.isArray(c.line) !== Array.isArray(c.sea) && [c.sand, c.surf].every(v => number(v) && v >= 0) && FACES.includes(c.faces), 'city: the coast is a line or a point at sea, has so much surf and so much sand, and faces somewhere');
  say(!c || (c.reef === undefined || c.reef >= 60 && c.reef <= 900) && (c.tone === undefined || HEX.test(c.tone)) && (c.piers || []).every(l => l.length > 1 && l.every(p => p.length === 2 && p.every(number))), 'city: the reef lies so many metres out, the sand has a colour, what one walks out on is a line');
  say(!c || (c.breaks === undefined || c.breaks >= 20 && c.breaks <= 60 && !c.reef && Array.isArray(c.sea)) && (c.river === undefined || c.river >= 4 && c.river <= 40), 'city: waves stand up so many metres out, off a surveyed coast without a reef; a river is so narrow');
  say(city.anchor === undefined || city.anchor.length === 2 && city.anchor.every(number) && Array.isArray(c?.sea), 'city: a quarter on the island’s own ground has the latitude and longitude its places are counted from, and a surveyed coast');
  for (const [kind, rings] of Object.entries(city.laid || {})) say(['sand', 'paved'].includes(kind) && rings.every(r => r.length > 2 && r.every(p => p.length === 2 && p.every(number))), `city: the outlines of the ${kind} laid there`);
  bad.push(...checkPort(city.port), ...checkMoments(city.moments));
  if (c?.line) say(c.line.length > 1 && c.line.every((p, i) => p.every(number) && (!i || p[0] > c.line[i - 1][0])), 'city: the shoreline runs north to south');
  say(city.of === undefined || text(city.of) && city.of !== city.id && (city.ways || []).some(w => w.to === city.of), 'city: a quarter of another town, with a road to it');
  for (const w of city.ways || []) say(text(w.to) && w.to !== city.id && text(w.name) && text(w.by) && w.km >= 1 && w.km <= 80 && inside(w) && w.r >= 4 && w.r <= 20 && w.there?.length === 3 && w.there.every(number), `city: the road to ${w.to}: a name, by which way, how many kilometres, where it leaves the area and where it comes in there`);
  const l = city.ambiance || {};
  say(SKIES.includes(l.light) && l.tint?.length === 4 && l.tint.every(number) && Array.isArray(l.sound), 'city: a light, a tint, sounds');
  say([undefined, 'golden', 'dawn'].includes(l.golden), 'city: the low sun is the evening’s (golden) or the morning’s (dawn)');
  const ridge = city.horizon || [];
  say(ridge.length <= 24 && ridge.every((p, i) => p.length === 2 && p.every(number) && p[0] >= 0 && p[0] <= 360 && p[1] >= 0 && p[1] <= 10 && (!i || p[0] > ridge[i - 1][0])), 'city: the horizon is 24 points at most, [bearing, degrees high], the bearings going up');
  for (const [name, all] of Object.entries(STREETS)) {
    for (const k of Object.keys(all)) say(number(city.streets?.[name]?.[k]) && city.streets[name][k] >= 0, `city: streets.${name}.${k} is a number`);
    for (const k of Object.keys(city.streets?.[name] || {})) say(k in all, `city: streets.${name} knows no ${k}`);
  }
  for (const [rank, plan] of Object.entries(city.streets?.plan || {})) {
    const lines = parts.streets?.[rank];
    say(rank in RANKS && Array.isArray(lines) && lines.length > 0 && lines.every(l => l.length >= 4 && l.length % 2 === 0 && l.every(number)), `city: streets.plan.${rank} is a rank (${Object.keys(RANKS)}) with its lines in streets.json (tools/story_streets.py)`);
    say(within(0, 2.5)(plan.pavement ?? 0) && within(0, 1)(plan.shops ?? 0) && (plan.names || []).every(text), `city: streets.plan.${rank}: names, a pavement up to 2.5 m wide, the share of its open frontage with shops`);
  }
  say(number(city.population?.visitors) && [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].includes(+(city.population.visitors * 10).toFixed(6)), 'city: the share of visitors among the people of the streets, in tenths');
  for (const [id, n] of Object.entries(city.population?.kin || {})) say(KIN.some(k => k.id === id) && number(n) && n >= 0, `city: population.kin knows no ${id}, or not how many`);
  say(city.population?.most === undefined || Number.isInteger(city.population.most) && city.population.most >= 20 && city.population.most <= 80, 'city: population.most is how many different strangers there are, 20 to 80');
  for (const f of city.fauna || []) say(text(f.kind) && number(f.at?.[0]) && number(f.at?.[1]) && f.n > 0 && f.r > 0, `city: fauna ${f.kind}`);
  const events = new Set();
  for (const e of city.events || []) { say(text(e.id) && !events.has(e.id) && text(e.name) && e.when?.length && e.when.every(w => SKIES.includes(w)), `city: event ${e.id} has a name and a time`); events.add(e.id); if (e.procession) say(e.procession.path?.length > 1 && e.procession.porters > 0 && e.procession.gap > 0 && e.procession.speed > 0, `city: the procession of ${e.id}`); }

  const folk = new Set(), ids = new Set(), haunts = new Set(), once = new Set();
  for (const p of [...(people.neighbours || []), ...(people.regulars || [])]) { say(text(p.id) && !folk.has(p.id) && text(p.name), `people: ${p.id} is there once, with a name`); folk.add(p.id); }
  for (const p of places.places || []) {
    say(p.called === undefined || Array.isArray(p.called) && p.called.length > 0 && p.called.every(text), `place ${p.id}: what else it is called`);
    const at = `place ${p.id}: `;
    say(text(p.id) && !ids.has(p.id), at + 'an id of its own'); ids.add(p.id); if (p.haunt) haunts.add(p.id);
    say(text(p.name), at + 'a name');
    say(PLACE_KINDS.includes(p.kind), at + `no such kind of place: ${p.kind}`);
    say(INTERACTIONS.includes(p.interaction), at + `one cannot ${p.interaction}`);
    say(inside(p.gym || p), at + 'inside the area');
    say(Array.isArray(p.shown) && p.shown.every(s => SHOWN.includes(s)), at + 'where it is told of');
    say(p.hours === null || p.hours?.length === 2 && p.hours.every(h => number(h) && h >= 0 && h <= 24) && p.hours[0] !== p.hours[1], at + 'hours as [from, to], or null when they are not known');
    say(p.source === 'game' || /^osm:(way|relation|node)\/\d+$/.test(p.source || '') || /^https:\/\/\S+$/.test(p.source || '') && p.geo?.length === 2 && p.geo.every(number), at + 'made up (game), in OpenStreetMap (osm:way/…), or published with its latitude and longitude (https://…, geo)');
    if (PLAYS.includes(p.interaction)) { say(number(p.r) && p.r > 1, at + 'how near one must be'); say(!once.has(p.interaction), at + `one place to ${p.interaction} a town`); once.add(p.interaction); }
    if (p.interaction === 'gym') say(p.gym && number(p.gym.yaw), at + 'where the hall stands');
    if (['store', 'table', 'motors', 'gym'].includes(p.interaction)) say(p.store && folk.has(p.store.keeper) && text(p.store.what) && text(p.store.text) && number(p.store.r) && p.store.dear > 0 && (!p.store.r || text(p.store.label)), at + 'a keeper who lives here, what it sells, its prices');
    if (p.with !== undefined) say(folk.has(p.with), at + `${p.with} does not live here`);
    if (p.interaction === 'motors') say(p.store?.stand?.length === 3 && p.store.stand.every(number), at + 'where a scooter is shown');
    for (const who of [...(p.store?.staff || []), ...(p.store?.coach ? [p.store.coach] : [])]) say(folk.has(who), at + `${who} does not live here`);
  }
  const listed = new Set((places.places || []).filter(p => p.shown?.includes('phone')).map(p => p.id));
  for (const [from, to, what, giver, taker] of places.errands || []) say(listed.has(from) && listed.has(to) && from !== to && [what, giver, taker].every(text), `errand ${what}: from one place of the phone to another, from someone to someone`);
  for (const [id, v] of Object.entries(places.vehicles || {})) say(VEHICLES.includes(v[0]) && v.slice(1, 4).every(number) && HEX.test(v[4]) && (v[5] === undefined || Number.isSafeInteger(v[5].hire) && v[5].hire > 0 && folk.has(v[5].from)), `vehicle ${id}: a kind, a place, a colour, and when it is for hire a price and someone who lives here`);

  for (const n of people.neighbours || []) {
    const at = `neighbour ${n.id}: `;
    say(text(n.role) && inside(n) && number(n.face) && n.tone, at + 'a trade, a place, clothes');
    say([undefined, ...GESTURES].includes(n.tone?.role) && [undefined, 'batik', 'poleng'].includes(n.tone?.pattern), at + 'known gestures and cloth');
    say([undefined, 'temple', 'none'].includes(n.thanks), at + 'thanks');
    say(n.ambient?.length === 2 && n.ambient.every(text) && text(n.talk?.text) && n.talk.choices?.length && n.talk.choices.every(o => text(o.label) && text(o.reply)), at + 'things to say');
    if (n.gauge !== undefined) say([0, 1, 2].includes(n.gauge), at + 'one of the three gauges');
    if (n.introduces) say(Array.isArray(n.introduces) && n.introduces.length && n.introduces.every(id => id !== n.id && [...people.neighbours, ...people.regulars || []].some(p => p.id === id)), at + 'introduces people of the town');
    if (n.shop) say(n.shop.goods?.length && n.shop.goods.every(tradable) && n.shop.dear > 0 && n.shop.zone in PLACE && text(n.shop.hello), at + 'a shop, with goods one may sell');
    if (n.fuel) say(n.fuel.reach > 0 && typeof n.fuel.boat === 'boolean' && text(n.fuel.out), at + 'fuel');
    if (n.soul) say(n.soul.temper?.length === 4 && text(n.soul.job) && text(n.soul.does), at + 'who they are');
  }
  for (const r of people.regulars || []) say(r.haunt?.length === 3 && r.haunt.every(h => haunts.has(h)) && OUTFITS[r.outfit] && r.temper?.length === 4 && text(r.job) && text(r.does) && Object.entries(r.wear || {}).every(([k, v]) => (r.own ? OWN : WEAR)[k]?.(v)), `regular ${r.id}: three haunts of the town, an outfit, a temper`);
  for (const p of [...(people.neighbours || []).map(n => ({ id: n.id, ties: n.soul?.ties })), ...(people.regulars || [])]) for (const other of Object.keys(p.ties || {})) say(folk.has(other), `people: ${p.id} knows ${other}, who does not live here`);
  for (const [subject, who] of Object.entries(people.experts || {})) say(SUBJECTS.includes(subject) && folk.has(who), `people: ${who} knows most about ${subject}`);
  say(people.sayings?.feeds === undefined || (people.neighbours || []).some(n => n.id === people.sayings.feeds && n.shop), `people: ${people.sayings?.feeds} feeds people, with something to sell`);
  say(l.golden !== 'dawn' || !people.sayings?.advice || people.sayings.advice.dawn?.length, 'people: sayings.advice.dawn, what to do while the sun rises');
  for (const p of [...(people.neighbours || []).map(n => n.soul && { id: n.id, ...n.soul }).filter(Boolean), ...(people.regulars || [])]) say([...(p.likes || []), ...(p.bores || []), ...Object.keys(p.about || {})].every(s => SUBJECTS.includes(s)), `people: ${p.id} speaks of things everyone has a word for`);
  for (const e of people.extras || []) say(inside(e) && number(e.heading) && text(e.clip) && e.tone && text(e.who?.what), `extra at ${e.x}, ${e.z}`);

  const parked = new Set();
  for (const set of scene.sets || []) {
    say(set.place === null || ids.has(set.place), `scene: a set for ${set.place}, which is no place of the town`);
    for (const row of set.things || []) {
      if (row[0][0] === '@') say(row[0].slice(1) in KITS, `scene: no kit ${row[0]}`);
      else {
        say(text(row[0]) && number(row[1]) && number(row[2]), `scene: ${row[0]} is somewhere`);
        if (known) say(known.has(row[0]), `scene: no model ${row[0]}`);
        if (LEFT.has(row[0])) { say(/^p\d+$/.test(row[5]?.id || '') && !parked.has(row[5].id), `scene: the ${row[0]} at ${row[1]}, ${row[2]} has an id of its own, p and a number, kept in the saves`); parked.add(row[5]?.id); }
      }
    }
  }
  for (const row of scene.spots || []) {
    if (typeof row[0] === 'string' && row[0].startsWith('@@')) { say(row[0].slice(2) in POSTS && haunts.has(row[1]), `scene: spots ${row[0]} ${row[1]}`); continue; }
    for (const h of [].concat(row[0])) say(h[0] === '@' ? folk.has(h.slice(1)) : haunts.has(h), `scene: nobody goes to ${h}`);
    say(row[1]?.length && row[1].every(a => a in ACTS) && row.slice(2, 5).every(number), `scene: a spot at ${row[0]}, for things people know how to do (${row[1]})`);
    for (const who of row[5]?.who || []) say(folk.has(who), `scene: a spot kept for ${who}, who does not live here`);
  }
  bad.push(...checkFront(city.beach, scene.rows, scene.lines), ...checkPromenade(scene.promenade, scene.lines), ...checkSurf(scene.surf, city.coast));
  return [...bad, ...checkQuests(quests, (people.neighbours || []).map(n => n.id)).map(words => 'quests: ' + words)];
}
