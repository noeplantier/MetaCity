// The people of a Balinese street, for the Island Story, besides its neighbours (lives.js) and its passers-by (crowd.js):
// those who keep a stall, eat at its table, wait for an order beside their scooter, look after a row of parked ones, shovel
// sand before a house being built, sit on a bench, chat at a gate. Where each may be is found once, among the stalls and
// benches of the town (`places`, called by tidy.js); how many there are comes from the town's own file
// (data/cities/<town>/city.json, `streets.living`), and a town that says nothing has none of them. Here too: people on
// foot who come and go near the visitor instead of at the other end of the district, those who cross the street, and
// scooters that pull in at a stall and set off again.
// All of it is a typical street, not a survey, and nobody in it is anyone real.

import { beat } from './moves.js';
import { chance } from './disorder.js';
import { KINDS, WIDTH } from './traffic.js';
import { WARDROBE } from './crowd.js';
import { Tides } from './tides.js';
import { gait } from './characters.js';

/// What a town's file may say, and a town that says nothing.
///   dogs                  how many a kilometre of street
///   sellers, stools       chance that a stall is kept; that each of its stools is taken
///   benches, talkers      chance that each half of a bench is taken; that two people chat before a gate
///   riders, attendants    chance of a delivery rider waiting by a stall's scooters; of someone minding a row of them
///   workers               chance that a building site is at work
///   walkers               how many people on foot there are within a hundred metres (a phone shows two thirds of them)
///   crossings, calls      how many times a minute somebody near by crosses the street; a scooter pulls in at a stall
///   evening               how many people on foot there are once it is dark, against the day: 1 as many, 0.5 half
export const LIVING = { dogs: 0, sellers: 0, stools: 0, benches: 0, talkers: 0, riders: 0, attendants: 0, workers: 0, walkers: 0, crossings: 0, calls: 0, evening: 1 };
/// The heights one sits at: a stool, a bench of bamboo, the seat of a scooter.
const STOOL = 0.45, SOFA = 0.42, BENCH = 0.45, SADDLE = 0.76;
const SCOOTER = KINDS.indexOf('scooter'), TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// ------------------------------------------------------------------------------------------------ where they may be

/// Goes through the stalls, gates and benches and answers { posts, stops, dogs }. A post is { kind, x, z, people: [{ x, z,
/// h, act, seat }] }; a stop, where a scooter may pull in: { x, z, dx, dz }; a dog's place: [x, z, 0 to 1]. `kit` is what
/// tidy.js lends (disorder.js); `rows(name)` and `wares` list the things already standing.
export function places(rules, kit, rows, wares, ways) {
  const say = { ...LIVING, ...rules }, posts = [], stops = [], dogs = [];
  const on = (row, u, v) => { const ux = Math.cos(row[4]), uz = -Math.sin(row[4]); return [row[0] + ux * u - uz * v, row[2] + uz * u + ux * v]; };
  const facing = (row, du, dv) => { const ux = Math.cos(row[4]), uz = -Math.sin(row[4]); return Math.atan2(ux * du - uz * dv, -(uz * du + ux * dv)); };       // the heading of someone looking (du, dv) in the thing's own directions
  const room = (x, z) => kit.free(x, z) && kit.room(x, z, 1, 0, 0.24, 0.24);
  const add = (kind, row, people) => { if (people.length) posts.push({ kind, x: row[0], z: row[2], people }); };
  const list = name => { const l = wares[name] || [], out = []; for (let i = 0; i < l.length; i += 7) out.push(l.slice(i, i + 7)); return out; };
  const scooters = rows('scooter'), sites = [];

  for (const [name, cart] of [['warung', false], ['vendor', true]]) for (const row of rows(name)) {
    if (!kit.free(row[0], row[2])) continue;
    const r = k => chance(row[0], row[2], 80 + k); sites.push(row);
    if (r(0) < say.sellers) {
      if (!cart) { const [x, z] = on(row, 0.2 - 0.5 * r(1), -0.22); add('seller', row, [{ x, z, h: facing(row, 0, 1) }]); }
      else { const at = [[0, -0.85], [1.35, 0.1], [-1.35, 0.1]].map(([u, v]) => [...on(row, u, v), facing(row, -u * 0.6, u ? 0.8 : 1)]).find(([x, z]) => room(x, z)); if (at) add('seller', row, [{ x: at[0], z: at[1], h: at[2] }]); }
    }
    // someone who came to fetch an order: beside a scooter left near by
    if (r(2) < say.riders) {
      const by = scooters.filter(s => Math.hypot(s[0] - row[0], s[2] - row[2]) < 13).sort((a, b) => Math.hypot(a[0] - row[0], a[2] - row[2]) - Math.hypot(b[0] - row[0], b[2] - row[2]));
      for (const s of by.slice(0, 5)) {
        const side = [1, -1].find(k => room(...on(s, k * 0.82, -0.2)));
        if (side) { const [x, z] = on(s, side * 0.1, -0.22); add('rider', s, [{ x, z, h: facing(s, side, 0), seat: SADDLE }]); break; }
        const v = [1.5, -1.5].find(k => room(...on(s, 0.1, k))); if (v) { const [x, z] = on(s, 0.1, v); add('rider', s, [{ x, z, h: facing(s, 0, -v) }]); break; }
      }
    }
    // where a scooter may stop a moment: on the verge beside the stall, along the street
    if (say.calls) stop: for (const u of [2.6, -2.6, 3.4, -3.4, 4.4, -4.4, 5.6, -5.6, 7, -7]) for (const v of [1.5, 1.1, 0.7, 0.3]) {
      const [x, z] = on(row, u, v), dx = Math.cos(row[4]), dz = -Math.sin(row[4]);
      if (!kit.free(x, z) || !kit.street(x, z, 1.9) || !kit.room(x, z, dx, dz, 0.95, 0.36)) continue;
      stops.push({ x, z, dx, dz }); kit.take(x, z, dx, dz, 0.95, 0.36); break stop;
    }
  }
  for (const row of list('bangku')) add('table', row, [[-0.72, 0.02], [0.72, -0.04], [0.06, 0.6]].flatMap(([u, v], k) => { const [x, z] = on(row, u, v); return chance(row[0], row[2], 90 + k) < say.stools ? [{ x, z, h: facing(row, -u, -v), seat: STOOL }] : []; }));
  for (const row of list('bale')) add('bench', row, [-0.42, 0.42].flatMap((u, k) => { const [x, z] = on(row, u, 0.02); return chance(row[0], row[2], 94 + k) < say.benches ? [{ x, z, h: facing(row, -u * 0.35, 1), seat: BENCH }] : []; }));
  for (const row of list('proyek')) {
    if (chance(row[0], row[2], 97) > say.workers) continue;
    const by = (u0, v0, act, spots) => { for (const [u, v] of spots) { const [x, z] = on(row, u, v); if (room(x, z)) return [{ x, z, h: facing(row, u0 - u, v0 - v), act }]; } return []; };       // about the heap of sand, and about the bricks
    add('site', row, [...by(-0.95, 0, 'dig', [[-0.95, 1.4], [0.05, 1.05], [-2.3, -0.2], [-0.95, -1.4], [-1.95, -1.05], [0.02, -1.1]]), ...by(0.8, -0.2, 'lay', [[0.8, -1.05], [1.6, -0.95], [0.85, 1.0], [2.0, -0.3]])]);
  }
  for (const row of rows('gate')) {
    const r = k => chance(row[0], row[2], 100 + k), s = r(1) < 0.5 ? 1 : -1; if (r(0) > say.talkers || !kit.free(row[0], row[2])) continue;
    const a = on(row, s * 1.75, 1.15), b = on(row, s * 1.55, 2.05); if (room(...a) && room(...b)) add('chat', row, [{ x: a[0], z: a[1], h: facing(row, -0.2, 0.9) }, { x: b[0], z: b[1], h: facing(row, 0.2, -0.9) }]);
  }
  // a row of five scooters or more has someone to mind it, at the end nearest the street
  for (let i = 0; i < scooters.length;) {
    let n = 1; while (i + n < scooters.length && Math.hypot(scooters[i + n][0] - scooters[i + n - 1][0], scooters[i + n][2] - scooters[i + n - 1][2]) < 1.5) n++;
    const row = scooters.slice(i, i + n); i += n;
    if (n < 4 || chance(row[0][0], row[0][2], 105) > say.attendants) continue;
    const ends = [row[0], row[n - 1]].flatMap(s => { const o = s === row[0] ? row[1] : row[n - 2], d = Math.hypot(s[0] - o[0], s[2] - o[2]) || 1, ux = (s[0] - o[0]) / d, uz = (s[2] - o[2]) / d; return [1.1, 1.5].flatMap(k => [0, 0.9, -0.9].map(q => [s[0] + ux * k - uz * q, s[2] + uz * k + ux * q])); });
    const spot = ends.find(([x, z]) => kit.street(x, z, 3.5) && room(x, z)); if (!spot) continue;
    let h = 0; for (let k = 0, near = 9; k < 16; k++) for (let d = 0.6; d < near; d += 0.4) if (kit.street(spot[0] + Math.sin(k * TAU / 16) * d, spot[1] - Math.cos(k * TAU / 16) * d, 0)) { near = d; h = k * TAU / 16; }
    posts.push({ kind: 'minder', x: spot[0], z: spot[1], people: [{ x: spot[0], z: spot[1], h }] });
  }
  if (say.dogs) for (const { kind, points: p } of ways) {
    if (kind < 0 || kind > 4) continue;
    for (let i = 1; i < p.length; i++) {
      const [x, z, nx, nz, lo, hi] = p[i], step = Math.hypot(x - p[i - 1][0], z - p[i - 1][1]); if (chance(x, z, 110) > say.dogs * step / 1000) continue;
      const s = chance(x, z, 111) < 0.5 ? 1 : -1, off = (s > 0 ? hi : -lo) + 0.9, at = [x + nx * s * off, z + nz * s * off]; if (kit.free(...at) && kit.room(...at, 1, 0, 0.35, 0.35)) dogs.push([...at, chance(x, z, 112)]);
    }
  }
  return { posts, stops, dogs };
}

/// Who comes to the places of the evening: a floor full of people before whoever plays, friends on the sofas of the karaoke,
/// two or three round a billiard table. `hours`: from when to when, by the player's own clock.
export function guests({ at: [cx, cz, ux, uz, hl, hw], kind, plays, club }, say = LIVING) {
  const at = (u, v) => [cx + ux * u - uz * v, cz + uz * u + ux * v], inward = Math.atan2(uz, ux), out = [], one = (u, v, h, more) => { const [x, z] = at(u, v); return { x, z, h, ...more }; }, own = i => chance(cx + i * 3.7, cz - i * 1.9, 143);
  if (club) return out;                                                      // its plan says who is there
  if (kind === 'club' && plays?.[0]) {
    const [, px, pz] = plays[0], floor = []; for (let i = 0; i < 60 && floor.length < 9; i++) { const u = -hl * 0.36 + own(i) * hl * 1.18, v = -hw + 2.1 + own(i + 70) * (2 * hw - 3.1), p = one(u, v, inward + (own(i + 140) - 0.5) * 2.2, { act: 'party' }); if (Math.hypot(p.x - px, p.z - pz) > 0.95 && floor.every(q => Math.hypot(q.x - p.x, q.z - p.z) > 0.92)) floor.push(p); }
    for (const p of floor) out.push({ kind: 'party', x: p.x, z: p.z, people: [p], hours: [20, 4] });
  } else if (kind === 'karaoke') {
    for (const e of [-1, 1]) { const v = Math.min(hw - 1.2, -hw + 0.12 + Math.min(2 * hw * 0.42, 1.9)), people = [-0.42, 0.42].filter((k, i) => own(e * 5 + i + 20) < 0.85).map((k, i) => one(e * (hl - 0.62), v + k, Math.atan2(-e * ux, e * uz), { seat: SOFA, act: 'crowd' })); if (people.length) out.push({ kind: 'crowd', x: people[0].x, z: people[0].z, people, hours: [16, 2] }); }
  } else if (kind === 'biliar') for (const [what, , , , ax, az] of plays || []) {
    if (what !== 'pool' || chance(ax, az, 144) > 0.55) continue; const du = (ax - cx) * ux + (az - cz) * uz, dv = (az - cz) * ux - (ax - cx) * uz, people = [[0.95, -0.9], [1.0, 0.3]].map(([a, b], i) => one(du + a, dv + b, Math.atan2(-ux, uz) + (i ? 0.5 : -0.5), { act: 'crowd' })); out.push({ kind: 'crowd', x: people[0].x, z: people[0].z, people, hours: [11, 1] });
  }
  return say.stools ? out : [];
}
/// Whether something that goes on from one hour to another does so at `h`, past midnight too.
export const during = ([from, to], h) => (from <= to ? h >= from && h < to : h >= from || h < to);

/// The shops one may walk into (shops.js: shopHouse), as posts: who keeps each, and who sits at its tables.
export function keepers(rooms, rules) {
  const say = { ...LIVING, ...rules }, posts = [];
  for (const { at: [cx, cz], kind, word, keeper, seats, club } of rooms) {
    if (keeper && (club || chance(cx, cz, 140) < say.sellers)) posts.push({ kind: 'keeper', trade: TRADE[word] || TRADE[kind] || TRADE.ruko, x: keeper[0], z: keeper[1], people: [{ x: keeper[0], z: keeper[1], h: keeper[2] }] });
    for (let i = 0; i + 1 < seats.length; i += 2) {
      const people = [0, 1].filter(k => chance(...seats[i + k], 141) < say.stools).map(k => ({ x: seats[i + k][0], z: seats[i + k][1], h: seats[i + k][2], seat: STOOL }));
      if (people.length) posts.push({ kind: 'table', x: seats[i][0], z: seats[i][1], people });
    }
  }
  for (const room of rooms) posts.push(...guests(room, say), ...(room.folk || []).map(p => (p.trade ? { ...p, trade: TRADE[p.trade] || TRADE.club } : p)));      // those of a club: its own plan says (clubhouse.js)
  return posts;
}

// ------------------------------------------------------------------------------------------------ what they do there

/// What each may be doing: how likely, how it looks (characters.js), what is in the hand.
const DOES = {
  seller: [[5, 'idle'], [3, 'browse'], [2, 'phone', 'hold_phone']],
  keeper: [[6, 'idle'], [3, 'browse'], [2, 'phone', 'hold_phone']],
  table: [[5, 'eat', 'hold_plate'], [3, 'drink', 'hold_glass'], [2, 'phone', 'hold_phone'], [4, 'talk']],
  bench: [[4, 'sit'], [3, 'phone', 'hold_phone'], [2, 'drink', 'hold_bottle'], [4, 'talk']],
  rider: [[6, 'phone', 'hold_phone'], [2, 'idle'], [1, 'drink', 'hold_bottle']],
  minder: [[5, 'idle'], [2, 'phone', 'hold_phone'], [1, 'drink', 'hold_bottle']],
  chat: [[7, 'talk'], [1, 'phone', 'hold_phone']],
  party: [[14, 'dance'], [2, 'cheer'], [2, 'drink', 'hold_glass'], [1, 'photo', 'hold_phone']],
  waiter: [[6, 'idle'], [3, 'browse'], [1, 'phone', 'hold_phone']],
  dj: [[9, 'dance'], [3, 'browse'], [1, 'cheer']],
  crowd: [[6, 'talk'], [3, 'drink', 'hold_glass'], [2, 'clap'], [1, 'phone', 'hold_phone']],
  game: [[9, 'browse'], [1, 'cheer'], [1, 'idle']],
  dig: [[6, 'dig', 'hold_spade'], [1, 'idle'], [1, 'drink', 'hold_bottle']],
  lay: [[5, 'crouch'], [2, 'squat'], [1, 'idle']],
};
const TRADES = {
  rider: { id: 'kurir', local: true, tone: { skin: 'medium', hair: 'short', hairColor: '#120d0a', topKind: 'shirt', top: '#c98a2b', bottomKind: 'trousers', bottom: '#2f3844', accent: '#5b2a4e', gear: 'helmet', tall: 0.98 } },
  waiter: { id: 'pelayan', local: true, tone: { skin: 'medium', hair: 'short', hairColor: '#140f0c', topKind: 'shirt', top: '#f1ede2', bottomKind: 'sarong', bottom: '#3c5a63', accent: '#e0b25a', tall: 0.98 } },
  minder: { id: 'jukir', local: true, tone: { body: 'man', skin: 'deep', hair: 'short', hairColor: '#17100d', topKind: 'shirt', top: '#1d1d20', bottomKind: 'sarong', bottom: '#2a2a2e', pattern: 'poleng', accent: '#c8553d', saput: true, gear: 'udeng', trade: 'pecalang', tall: 1 } },
};
const PAIRS = new Set(['table', 'bench', 'chat', 'crowd']);
/// What those who are at work say of it (souls.js: `what` they are to someone who does not know them, their job, what they do).
const WORDS = {
  seller: [{ what: 'the person who minds the stall', job: 'street vendor', does: 'I’ve been at the stall since five. Coffee first, change after.', likes: ['cuisine'] }, { what: 'the person behind the counter', job: 'snack seller', does: 'Fritters in the morning, ice in the afternoon. In the evening the leftovers are for the neighbours.', likes: ['marche'] }, { what: 'the person serving here', job: 'street cook', does: 'Rice, sambal, egg. Three things, but the same every day, and that’s the job.', likes: ['cuisine'] }],
  rider: [{ what: 'the delivery driver', job: 'delivery driver', does: 'I’m waiting for an order. Four minutes, says the phone. It has said so for a quarter of an hour.', likes: ['scooter'] }, { what: 'the delivery driver', job: 'delivery driver', does: 'Two nasi campur for the same street, at two different gates. Nobody put a number up.', likes: ['scooter'] }],
  minder: [{ what: 'the pecalang at the parking', job: 'pecalang', does: 'I mind the parking for the banjar. I line up the scooters. Ten come in, twenty go out, and everybody finds their own.', likes: ['scooter'] }, { what: 'the pecalang at the parking', job: 'pecalang', does: 'The banjar gave me this street and a whistle. I turn all the handlebars the same way. Nobody notices, but without it everything falls over.', likes: ['village'] }],
  site: [{ what: 'the person from the building site', job: 'mason', does: 'We’re putting up a wall. Sand, water, cement, and shade when it comes by.', likes: ['travail'] }, { what: 'the person from the building site', job: 'tiler', does: 'I lay, I tap, I check the level. The level is always right.', likes: ['travail'] }],
};

/// What those who keep a shop say of it: by the word over its door, or by its kind.
const TRADE = {
  cafe: [{ what: 'the person behind the bar', job: 'barista', does: 'I make the coffee. The beans come from Kintamani, the patience comes from me.', likes: ['cuisine'] }, { what: 'the person behind the bar', job: 'barista', does: 'In the morning they want coffee, in the afternoon they want shade. We have both here.', likes: ['cuisine'] }],
  warung: [{ what: 'the person who runs the warung', job: 'neighbourhood kitchen', does: 'Everything in the glass case was cooked this morning. By tonight it will be gone.', likes: ['cuisine'] }, { what: 'the person who runs the warung', job: 'neighbourhood kitchen', does: 'Rice, vegetables, sambal. You point, I serve, we count afterwards.', likes: ['cuisine'] }],
  minimart: [{ what: 'the person at the till', job: 'minimarket till', does: 'Water, batteries, flip-flops. When it rains I sell twenty ponchos in ten minutes.', likes: ['marche'] }],
  ruko: [{ what: 'the person from the shop', job: 'local shop', does: 'We open when the street wakes up and close when it yawns.', likes: ['marche'] }, { what: 'the person from the shop', job: 'local shop', does: 'The shop is small, but I know where everything is. Almost everything.', likes: ['marche'] }],
  resto: [{ what: 'the person who runs the restaurant', job: 'restaurant', does: 'The fish came off the boat at six. By nine it will be a memory and a bill.', likes: ['cuisine'] }, { what: 'the person who runs the restaurant', job: 'restaurant', does: 'I cook the way my aunt did. She would still find something to say about it.', likes: ['cuisine'] }],
  spa: [{ what: 'the person from the spa', job: 'massage', does: 'Shoulders are where people keep their work. I ask them to leave it at the door, with the shoes.', likes: ['travail'] }, { what: 'the person from the spa', job: 'massage', does: 'Coconut oil, an hour, no telephone. The telephone is the difficult part.', likes: ['travail'] }],
  karaoke: [{ what: 'the person at the desk', job: 'karaoke', does: 'Everybody says they don’t sing. Then I can’t get the microphone back.', likes: ['musique'] }, { what: 'the person at the desk', job: 'karaoke', does: 'We have four thousand songs. People ask for the same nine.', likes: ['musique'] }],
  biliar: [{ what: 'the person who keeps the tables', job: 'billiard hall', does: 'I brush the cloth every evening. By midnight I know who is in love: they stop looking at the balls.', likes: ['village'] }, { what: 'the person who keeps the tables', job: 'billiard hall', does: 'The table on the left runs a little to the wall. The regulars know. You didn’t hear it from me.', likes: ['village'] }],
  layar: [{ what: 'the person behind the bar', job: 'bar', does: 'The counter was a fishing boat. It went out for thirty years; now the sea comes to it.', likes: ['musique'] }, { what: 'the person behind the bar', job: 'bar', does: 'At half past five nobody orders. They all turn to the water, and I look at their backs.', likes: ['village'] }],
  ombak: [{ what: 'the person behind the bar', job: 'bar', does: 'Fourteen metres of bar and I walk all of it, forty times a day. That’s my beach.', likes: ['musique'] }, { what: 'the person behind the bar', job: 'bar', does: 'Water first, then the other thing. In this sun I don’t argue about it.', likes: ['village'] }],
  luna: [{ what: 'the person behind the bar', job: 'bar', does: 'Lime, salt, and my grandmother’s sambal in the salsa. Nobody has complained in Spanish yet.', likes: ['cuisine'] }, { what: 'the person behind the bar', job: 'bar', does: 'We painted it ourselves. The pink was a mistake. Then everybody took its picture.', likes: ['musique'] }],
  tebing: [{ what: 'the person behind the bar', job: 'bar', does: 'The ice arrives by road, the wind arrives by itself. I only do the lemons.', likes: ['musique'] }, { what: 'the person behind the bar', job: 'bar', does: 'People come in saying one drink before sunset. The sunset is at six. It is now nine.', likes: ['village'] }],
  sarang: [{ what: 'the person behind the bar', job: 'bar', does: 'The music is at the back, the billiards are upstairs, and the thirst is right here with me.', likes: ['musique'] }, { what: 'the person behind the bar', job: 'bar', does: 'We built it round the trees. The trees have not said what they think of the music.', likes: ['village'] }],
  tepi: [{ what: 'the person who keeps the house', job: 'guest house', does: 'Two rooms, one kitchen, one view. Nobody has ever asked for a second view.', likes: ['cuisine'] }, { what: 'the person who keeps the house', job: 'guest house', does: 'My uncle carried every plank down on his shoulder. He tells it at each breakfast.', likes: ['village'] }],
  host_tebing: [{ what: 'the host at the door', job: 'host', does: 'Welcome to Casa Tebing! Tables here, the pool one step down, and the sunset seats right at the bottom.', likes: ['village'] }, { what: 'the host at the door', job: 'host', does: 'Hold your hat past the glass, please. The sea has a fine collection of them.', likes: ['musique'] }],
  host_sarang: [{ what: 'the host at the door', job: 'host', does: 'Come in, come in! Billiards up on the left, sofas up on the right, and a bridge between the two.', likes: ['musique'] }, { what: 'the host at the door', job: 'host', does: 'The bridge holds twelve people. Eleven, if one of them is dancing.', likes: ['village'] }],
  host_tepi: [{ what: 'the host at the steps', job: 'host', does: 'Kitchen on this floor, sofas one stair down, and the edge one stair below that. Hold the rail.', likes: ['village'] }, { what: 'the host at the steps', job: 'host', does: 'At night you hear the waves under the floor. Some guests love it. Some ask for the other room.', likes: ['cuisine'] }],
  host_layar: [{ what: 'the host at the gate', job: 'host', does: 'Welcome to Layar! Beds by the pool are first come, first served. The stairs over there go up to the lookout.', likes: ['village'] }, { what: 'the host at the gate', job: 'host', does: 'Every board you see washed up or came off a boat. Mind the splinters, and enjoy the sunset.', likes: ['travail'] }],
  host_ombak: [{ what: 'the host at the entrance', job: 'host', does: 'Welcome to Ombak! Two pools, one beach. The music starts softly at four and forgets itself by six.', likes: ['musique'] }, { what: 'the host at the entrance', job: 'host', does: 'Straight up the steps for the bar, down again for the water. If you get lost, follow the towels.', likes: ['village'] }],
  host_luna: [{ what: 'the host at the door', job: 'host', does: 'Good evening, come in! Tables to the right, dancing to the left, trouble nowhere, please.', likes: ['musique'] }, { what: 'the host at the door', job: 'host', does: 'The fountain is not for feet. I say it every night, and every night somebody has feet.', likes: ['village'] }],
  // the street of the night at Sanur
  nada: [{ what: 'the person at the desk', job: 'karaoke', does: 'Room one is for the shy, room two for the loud. Room three is for Wayan. He has a list.', likes: ['musique'] }, { what: 'the person at the desk', job: 'karaoke', does: 'The machine gives a mark out of a hundred. I turned that off. People were crying.', likes: ['musique'] }],
  bola_biru: [{ what: 'the person who keeps the tables', job: 'billiard hall', does: 'Green light, blue ball, no money on the table. My mother’s rules. She still comes to check.', likes: ['village'] }, { what: 'the person who keeps the tables', job: 'billiard hall', does: 'The third table has a leg shorter than the others. We call it the hard one and charge the same.', likes: ['village'] }],
  kedip: [{ what: 'the person at the coins', job: 'arcade', does: 'Coins in, toys out. No betting: the police don’t like it, and neither did my father, after.', likes: ['marche'] }, { what: 'the person at the coins', job: 'arcade', does: 'I fill the claw machine myself. Aim for the middle of the belly. That’s all the secret there is.', likes: ['marche'] }],
  begadang: [{ what: 'the person behind the bar', job: 'bar', does: '“Begadang” is staying up all night for no reason. We sell the reasons. The water is free.', likes: ['musique'] }, { what: 'the person behind the bar', job: 'bar', does: 'I count the glasses in front of people, not to charge them. To know when to start bringing water.', likes: ['musique'] }],
  lapar: [{ what: 'the cook at the cart', job: 'night cook', does: 'Nobody is polite at midnight until they’ve eaten. Then everybody is family.', likes: ['cuisine'] }, { what: 'the cook at the cart', job: 'night cook', does: 'Fried rice, extra hot, hot, or “for visitors”. The last one is also hot.', likes: ['cuisine'] }],
  waiter: [{ what: 'the person who waits on the tables', job: 'waiter', does: 'Eleven kilometres yesterday, says my phone. All of it between the bar and people’s elbows.', likes: ['travail'] }, { what: 'the person who waits on the tables', job: 'waiter', does: 'Sit anywhere you like. I’ll find you. I always find you.', likes: ['village'] }],
  dj: [{ what: 'the person at the decks', job: 'DJ', does: 'Slow until the sun touches the water. After that it’s out of my hands.', likes: ['musique'] }, { what: 'the person at the decks', job: 'DJ', does: 'I take requests. I also forget them.', likes: ['musique'] }],
  club: [{ what: 'the person behind the bar', job: 'bar', does: 'Before ten it’s a room with lights. After ten it’s the only place in the street.', likes: ['musique'] }, { what: 'the person behind the bar', job: 'bar', does: 'I pour water for anyone who asks, and for a few who don’t.', likes: ['musique'] }],
  LAUNDRY: [{ what: 'the person from the laundry', job: 'laundry', does: 'We weigh it by the kilo and give it back the next day. The single socks wait in the box.', likes: ['travail'] }],
  BENGKEL: [{ what: 'the person from the garage', job: 'repairs', does: 'Tyres, brakes, chains. The salt from the sea keeps me in work all year.', likes: ['scooter'] }],
  'SEWA MOTOR': [{ what: 'the person who rents out scooters', job: 'scooter rental', does: 'I rent out scooters. First I show you where the brakes are, then I give you the key.', likes: ['scooter'] }],
  BUNGA: [{ what: 'the person with the flowers', job: 'florist', does: 'Frangipani, marigold, hibiscus. For the offerings you have to come before eight.', likes: ['village'] }],
  APOTEK: [{ what: 'the person from the pharmacy', job: 'pharmacy', does: 'Sunburn, scraped knees, delicate stomachs. I know the order they come in.', likes: ['travail'] }],
  'TOKO KAIN': [{ what: 'the person with the fabrics', job: 'fabric shop', does: 'Endek, batik, plain cotton. Touch first, choose after.', likes: ['travail'] }],
  PENJAHIT: [{ what: 'the person who sews', job: 'tailoring', does: 'A hem, ten minutes. A shirt, two days, and it fits better than a new one.', likes: ['travail'] }],
};

export class Streetlife {
  /// `story`: open, kerb, w; `where`: what `places` found; `folk`: who the town's strangers are (crowd.js, Population);
  /// `rules`: the town's `living`.
  constructor(story, where, folk, rules, dice = Math.random) {
    Object.assign(this, { story, folk, dice, rules: { ...LIVING, ...rules }, posts: where?.posts || [], stops: where?.stops || [], now: 0 });
    this.people = new Map(); this.calls = new Map(); this.crossing = []; this.next = { look: 0, gather: 0, cross: 4, call: 6 }; this.about = []; this.tides = new Tides(story, dice);
  }

  between(a, b) { return a + this.dice() * (b - a); }

  /// Who has this post: always the same person.
  hire(post, i) {
    const p = post.people[i], seed = Math.floor(chance(p.x, p.z, 120) * 1000), key = 'd' + Math.round(p.x * 10) + '.' + Math.round(p.z * 10), { folk } = this, about = new Set([...this.people.values()].map(o => o.who.id));
    const who = TRADES[post.kind] ? folk.as(TRADES[post.kind], seed) : post.kind === 'site' ? folk.as(WARDROBE.find(w => w.id === (i ? 'pemuda' : 'tukang')), seed) : post.kind === 'seller' || post.kind === 'keeper' ? folk.of(['warung', 'toko'], seed) : folk.who(post.kind === 'chat' ? seed - seed % 10 : seed, about);
    return { key, seed, who, post, i, home: p, duty: true, base: (post.trade || WORDS[post.kind])?.[seed % (post.trade || WORDS[post.kind]).length], phase: 0, pace: 1, t0: this.now, seen: 0, at: { x: p.x, z: p.z, heading: p.h }, npc: folk.npc(key, who) };
  }

  /// What comes next for them.
  choose(p) {
    const list = DOES[p.home.act || p.post.kind], friends = PAIRS.has(p.post.kind) && p.post.people.length > 1, all = list.filter(([, act]) => act !== 'talk' || friends);
    let roll = this.dice() * all.reduce((s, [w]) => s + w, 0), it = all[0]; for (const a of all) { it = a; roll -= a[0]; if (roll <= 0) break; }
    p.act = it[1]; p.held = it[2] || null; p.until = this.now + this.between(9, 26); p.t0 = this.now;
    if (p.act === 'talk') for (const o of this.people.values()) if (o !== p && o.post === p.post) { o.act = 'talk'; o.held = null; o.until = p.until; o.t0 = this.now; }
  }

  /// On their way to somebody ({ who, near }) or back to their post ({ home }), round what stands between. False once there.
  strides(p, dt, now) {
    const { at, home, to } = p; if (to.still) return false; while (to.way?.length && Math.hypot(to.way[0][0] - at.x, to.way[0][1] - at.z) < 0.35) to.way.shift();
    const next = to.way?.[0], goal = next ? { x: next[0], z: next[1] } : to.home ? home : to.who, dx = goal.x - at.x, dz = goal.z - at.z, d = Math.hypot(dx, dz); if (!next && d <= to.near + (to.there ? 0.9 : 0)) { if (to.home) { at.x = home.x; at.z = home.z; p.to = null; } else to.there = true; p.until = 0; return false; }
    to.there = false; const h = Math.atan2(dx, -dz), l = Math.min(1.45 * dt, next ? d : d - to.near * 0.98), way = [0, 0.5, -0.5, 1, -1, 1.5, -1.5].find(a => this.story.open(at.x + Math.sin(h + a) * (l + 0.12), at.z - Math.cos(h + a) * (l + 0.12))); if (way === undefined) { if (to.home) { at.x = home.x; at.z = home.z; p.to = null; } return false; }
    at.x += Math.sin(h + way) * l; at.z -= Math.cos(h + way) * l; at.heading += clamp(wrap(h + way - at.heading), -6 * dt, 6 * dt); p.phase = (p.strode = (p.strode || 0) + l * gait('walk', p.npc.tone, 1.2).rate); p.pace = 1.2; p.state = 'walk'; p.seen = now; p.more = { hold: to.hold || null, gaze: to.home || next ? null : goal, smile: 0.35 }; return true;
  }

  /// Everyone at their post near the visitor, as crowd.js wants its passers. `most`: how many at once.
  step(dt, now, visitor, spoken = null, speaking = true, most = 14) {
    this.now = now / 1000;
    if (this.now > this.next.look) {
      this.next.look = this.now + 0.6; const d = p => Math.hypot(p.x - visitor[0], p.z - visitor[1]);
      const hour = this.tides.clock().getHours(), late = this.story.sky === 'evening', near = this.posts.map(p => [d(p), p]).filter(([m, p]) => m < 78 && (!p.hours || late || during(p.hours, hour))).sort((a, b) => a[0] - b[0]); this.about = []; let n = 0;
      const kept = near.filter(([m, p]) => m < 26 && (p.kind === 'seller' || p.kind === 'keeper')).slice(0, 2).concat(near.filter(([m, p]) => m < 40 && p.kind === 'waiter').slice(0, 1));       // however many eat there, somebody keeps the stall
      for (const [, post] of new Set([...kept, ...near])) { if (n >= most) break; post.people.forEach((h, i) => { const key = post.x + ':' + post.z + ':' + i; if (!this.people.has(key)) this.people.set(key, this.hire(post, i)); this.about.push(this.people.get(key)); n++; }); }
      for (const [key, p] of this.people) if (d(p.home) > 160) this.people.delete(key);
    }
    this.traffic(dt, visitor, most);
    const out = [], you = { x: visitor[0], z: visitor[1] };
    for (const p of this.about) {
      if (p.to && this.strides(p, dt, now)) { out.push(p); continue; }
      if (!(p.until > this.now)) this.choose(p);
      const s = this.now - p.t0, { home, at } = p, talked = p.key === spoken, more = p.more = { ...(home.y && { y: home.y }), sits: home.seat ? { h: home.seat, f: 1 } : null, hold: null, gaze: null, smile: 0.35 };
      let state = p.act; p.phase = state === 'drink' ? s % 9 : s; more.hold = p.held;
      if (state === 'talk') {
        const o = this.about.find(q => q !== p && q.post === p.post && q.act === 'talk'), turn = Math.floor((this.now + p.post.x) / 5.5) % p.post.people.length;
        if (!o) state = home.seat ? 'sit' : 'idle'; else { state = turn === p.i ? 'talk' : 'listen'; more.gaze = o.at; if (turn !== p.i && Math.floor(this.now / 5.5 + p.post.z) % 7 === 0) { state = 'laugh'; p.phase = (this.now + p.post.x) % 5.5; if (p.phase > 2.4) state = 'listen'; } }
      }
      if (p.post.kind === 'minder' && this.wheels) { const r = this.story.drive?.riding?.m, w = [...(r && Math.abs(r.v) > 0.8 ? [{ px: r.x, pz: r.z, hx: Math.sin(r.h), hz: -Math.cos(r.h) }] : []), ...this.wheels].find(v => Math.hypot(v.px - at.x, v.pz - at.z) < 13 && (at.x - v.px) * v.hx + (at.z - v.pz) * v.hz > -2); if (w) { state = 'signal'; more.hold = null; more.gaze = { x: w.px, z: w.pz }; p.phase = this.now; if (!(p.blown > this.now)) { p.blown = this.now + 14; if (Math.hypot(at.x - you.x, at.z - you.z) < 22) this.story.sound?.play?.('whistle'); } } }
      if (talked) { state = speaking ? 'talk' : 'listen'; more.hold = null; more.gaze = you; }
      else if (state === 'idle' && Math.hypot(at.x - you.x, at.z - you.z) < 5) more.gaze = you;
      if (home.seat && state === 'idle') state = 'sit';
      if (state === 'dance') { more.dance = p.dance ||= p.seed % 3 ? 'club' : 'groove'; p.phase = beat(p.dance, now / 1000) + (p.seed % 7 < 5 ? 0 : 0.5); more.smile = 0.7; }
      const want = !home.seat && talked ? Math.atan2(you.x - at.x, -(you.z - at.z)) : home.h; at.heading += clamp(wrap(want - at.heading), -3 * dt, 3 * dt);
      p.state = state; p.seen = now; out.push(p);
    }
    return out;
  }

  // ------------------------------------------------------------------------------ on foot, and on two wheels

  traffic(dt, [x, z], most) {
    const T = this.story.w?.traffic; if (!T?.paths) return;
    this.wheels = (T.close || []).filter(v => v.speed > 0.8 && !v.free && v.px !== undefined && Math.abs(v.px - x) < 90 && Math.abs(v.pz - z) < 90);
    this.tides.step(dt, T, x, z, T.density?.vehicles ?? 1, most < 14);
    if (this.now > this.next.gather || this.tides.fresh) { this.next.gather = this.now + 0.7; if (this.rules.walkers) this.gather(T, x, z, this.rules.walkers * Math.min(1, most / 14) * this.tides.now.feet * (this.tides.now.late ? this.rules.evening : 1)); }
    if (this.now > this.next.cross) { this.next.cross = this.now + 60 / Math.max(0.01, this.rules.crossings) * this.between(0.6, 1.4); if (this.rules.crossings) this.cross(T, x, z); }
    if (this.now > this.next.call) { this.next.call = this.now + 1.1; if (this.rules.calls) this.pull(T, x, z); }
    this.over(T, dt);
    for (const c of this.calls.values()) this.drive(T, c, dt, x, z);
  }

  /// People on foot are spread over the whole district: the furthest, whom nobody sees, are put on a street sixty to a
  /// hundred metres from the visitor until there are as many about as the town has.
  gather(T, x, z, goal) {
    if (!this.walks) {
      this.walks = [];
      for (const path of T.paths) if (!path.lift && (path.kind <= 5 || path.kind === 8)) for (let s = 6; s < path.length; s += 14) { const [px, pz] = pointOn(path, s); this.walks.push([px, pz, path, s]); }
      this.walkers = T.items.filter(i => i.path && !i.hot && !i.cruise && !i.head && i.speed && !i.boat);
    }
    let about = 0; const spare = [];
    for (const i of this.walkers) { if (i.px === undefined) continue; const d = Math.hypot(i.px - x, i.pz - z); if (d < 105) about++; else if (d > 190) spare.push(i); }
    const { fresh, passing } = this.tides, main = p => passing?.get(p) < 16; let need = Math.min(fresh ? 60 : 3, goal - about); this.tides.fresh = false; if (need <= 0) return;
    const look = this.story.cam?.yaw || 0, spots = this.walks.filter(([px, pz]) => { const d = Math.hypot(px - x, pz - z), ahead = ((px - x) * Math.sin(look) - (pz - z) * Math.cos(look)) / d; return d > (fresh ? 5 : ahead > 0.4 ? 84 : 45) && d < 104; }), along = spots.filter(p => main(p[2]));       // further off where one is looking
    if (!spots.length) return;                                      // far out at sea there is no street to put anybody on
    for (; need > 0 && spare.length; need--) {
      const from = along.length && this.dice() < 0.7 ? along : spots, [, , path, s] = from[Math.floor(this.dice() * from.length)], item = spare.splice(Math.floor(this.dice() * spare.length), 1)[0];
      Object.assign(item, { path, s, seg: 1, dir: this.dice() < 0.5 ? 1 : -1, side: path.kind >= 2 && path.kind <= 5 ? (WIDTH[path.kind] / 2 + 1.5) * (this.dice() < 0.5 ? 1 : -1) : (this.dice() - 0.5) * WIDTH[path.kind] * 0.8, aside: undefined, looked: undefined, wanted: undefined, px: undefined });
      if (this.dice() < 0.4 && spare.length) {                      // two who walk together
        const other = spare.pop(); Object.assign(other, { path, s: clamp(s - 0.1, 0, path.length), seg: 1, dir: item.dir, side: item.side + (item.side > 0 ? 0.75 : -0.75), speed: item.speed, aside: undefined, looked: undefined, wanted: undefined, px: undefined });
      }
    }
  }

  /// Somebody on the side of a street goes over to the other, once nothing comes.
  cross(T, x, z) {
    const able = (this.walkers || []).filter(i => i.px !== undefined && Math.abs(i.side) > 2 && i.path.kind >= 2 && i.path.kind <= 5 && !i.over && Math.hypot(i.px - x, i.pz - z) < 60 && i.s > 8 && i.s < i.path.length - 8);
    const p = able[Math.floor(this.dice() * able.length)]; if (!p) return;
    if (this.wheels.some(v => { const rx = p.px - v.px, rz = p.pz - v.pz, a = rx * v.hx + rz * v.hz; return a > -3 && a < 6 + v.speed * 2.6 && Math.abs(-rx * v.hz + rz * v.hx) < 8; })) { this.next.cross = this.now + 1.2; return; }
    p.over = { until: this.now + 14, speed: p.speed }; p.side = -p.side; p.wanted = undefined; p.looked = 11; p.speed *= 0.3; this.crossing.push(p);
  }

  /// Whoever is on the road is let pass.
  over(T) {
    this.crossing = this.crossing.filter(p => {
      const done = this.now > p.over.until || (p.aside !== undefined && Math.sign(p.aside) === Math.sign(p.side) && Math.abs(p.aside) > Math.abs(p.side) * 0.75);
      if (done) { p.speed = p.over.speed; p.over = null; return false; }
      for (const v of this.wheels) { const rx = p.px - v.px, rz = p.pz - v.pz, ahead = rx * v.hx + rz * v.hz; if (v.cruise && ahead > 0 && ahead < 5 + v.speed * 1.5 && Math.abs(-rx * v.hz + rz * v.hx) < 2.2) v.wait = T.time + 0.3; }
      return true;
    });
  }

  /// A scooter near a stall, with nothing in the way: it leaves the traffic, stops there a while, and goes back into it.
  pull(T, x, z) {
    if (this.calls.size >= 3 || this.now < (this.next.free || 0)) return;
    for (const at of this.stops) {
      const d = Math.hypot(at.x - x, at.z - z); if (d > 75 || d < 4 || (at.busy || 0) > this.now) continue;
      for (const v of this.wheels) {
        if (!v.cruise || v.spot || v.call || v.kind !== SCOOTER || v.speed < 2) continue;
        const rx = at.x - v.px, rz = at.z - v.pz, ahead = rx * v.hx + rz * v.hz, across = Math.abs(-rx * v.hz + rz * v.hx);
        if (ahead < 7 || ahead > 21 || across > 7.5 || (v.dir > 0 ? v.path.length - v.s : v.s) < ahead + 14) continue;
        v.off = this.side(v); const way = at.dx * v.hx + at.dz * v.hz >= 0 ? 1 : -1, end = { x: at.x, z: at.z, dx: at.dx * way, dz: at.dz * way }, road = curve({ x: v.px, z: v.pz, dx: v.hx, dz: v.hz }, end);
        if (Math.abs(end.dx * v.hx + end.dz * v.hz) < 0.6 || !this.clear(road, 0.35) || !this.clear(curve(end, this.lane(v, this.beyond(v, v.s, ahead))), 0.2)) continue;       // in, and out again
        at.busy = this.now + 90; v.call = { item: v, at, road, u: 0, v: Math.min(v.speed, 5), state: 'in', from: v.s, end }; v.spot = { x: v.px, z: v.pz, dx: v.hx, dz: v.hz }; this.calls.set(v, v.call); this.next.free = this.now + 60 / this.rules.calls * this.between(0.5, 1.3); return;
      }
    }
  }

  /// How far along its street a scooter that stopped `ahead` metres past `s` is back in its lane.
  beyond(v, s, ahead) { return s + v.dir * (ahead + 11); }

  /// That place in the lane, as far to the side of the street's line as it was, and which way it leads.
  lane(v, s) {
    const a = pointOn(v.path, s - v.dir * 0.5), b = pointOn(v.path, s + v.dir * 0.5), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, m = pointOn(v.path, s), off = v.off;
    return { x: m[0] - dz * off, z: m[1] + dx * off, dx, dz };
  }

  /// How far to the side of that line it drives.
  side(v) { const m = pointOn(v.path, v.s); return (v.pz - m[1]) * v.hx - (v.px - m[0]) * v.hz; }

  /// Can a scooter ride along this curve?
  clear(road, from = 0, to = 1) { for (let u = from; u <= to; u += 0.1) { const p = road.at(u); if (!this.story.open(p.x, p.z)) return false; } return true; }

  /// One of those scooters, from the lane to the stall and back.
  drive(T, c, dt, x, z) {
    const v = c.item;
    if (v.free) { this.calls.delete(v); v.call = null; return; }           // somebody took it
    if (c.state === 'wait') {
      v.speed = 0; if (this.now < c.until) return;
      const s = this.beyond(v, c.from, Math.hypot(c.at.x - c.start.x, c.at.z - c.start.z)), far = Math.hypot(v.spot.x - x, v.spot.z - z) > 170;
      if (s < 2 || s > v.path.length - 2 || far) { this.back(v, clamp(s, 1, v.path.length - 1)); return; }
      const to = this.lane(v, s);
      const busy = this.wheels.some(w => w !== v && (Math.hypot(w.px - to.x, w.pz - to.z) < 7 || ((to.x - w.px) * w.hx + (to.z - w.pz) * w.hz) > 0 && Math.hypot(w.px - to.x, w.pz - to.z) < 6 + w.speed * 2.2)), road = curve(v.spot, to);
      if (busy || !this.clear(road, 0.2, 0.8)) { c.until = this.now + 1.4; if (this.now > c.leave) this.back(v, s); return; }
      Object.assign(c, { state: 'out', road, u: 0, v: 0.3, to: s }); return;
    }
    const left = c.road.length * (1 - c.u), want = c.state === 'in' ? Math.min(5, Math.sqrt(2 * 1.5 * Math.max(0.02, left))) : 4.2, ahead = c.road.at(Math.min(1, c.u + 1.7 / c.road.length));
    const held = Math.hypot(ahead.x - x, ahead.z - z) < 1.3 || Math.hypot(v.spot.x - x, v.spot.z - z) < 1.1 && (x - v.spot.x) * v.spot.dx + (z - v.spot.z) * v.spot.dz > 0;
    c.v += clamp((held ? 0 : want) - c.v, -6 * dt, 1.9 * dt); if (c.v < 0) c.v = 0;
    c.u = Math.min(1, c.u + c.v * dt / c.road.length); Object.assign(v.spot, c.road.at(c.u)); v.speed = c.v;
    if (c.state === 'in') { c.start ||= { x: v.spot.x, z: v.spot.z }; if (c.u > 0.995 || c.v < 0.03 && left < 0.1) { c.state = 'wait'; c.until = this.now + this.between(9, 30); c.leave = this.now + 80; c.at.busy = c.leave + 20; } }
    else if (c.u >= 1) this.back(v, c.to);
  }

  back(v, s) { this.calls.delete(v); v.call = null; v.spot = undefined; v.s = s; v.seg = 1; }
}

/// The point `s` metres along a street of the traffic.
function pointOn({ points, at }, s) {
  let i = 1; while (i < points.length - 1 && at[i] < s) i++;
  const t = clamp((s - at[i - 1]) / (at[i] - at[i - 1] || 1), 0, 1), a = points[i - 1], b = points[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/// A bend from one place to another, each { x, z, dx, dz }: leaves the way the first looks, arrives the way the second does.
export function curve(a, b) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), k = d * 0.38, P = [[a.x, a.z], [a.x + a.dx * k, a.z + a.dz * k], [b.x - b.dx * k, b.z - b.dz * k], [b.x, b.z]];
  const raw = t => { const q = 1 - t, w = [q * q * q, 3 * q * q * t, 3 * q * t * t, t * t * t]; return [0, 1].map(i => P.reduce((s, p, j) => s + p[i] * w[j], 0)); }, N = 24, run = [0];
  for (let i = 1; i <= N; i++) { const p = raw((i - 1) / N), q = raw(i / N); run.push(run[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
  const length = run[N] || 1e-3;
  return { length, at(u) {                                       // u: the share of the way done, in metres and not in the curve's own time
    const s = clamp(u, 0, 1) * length; let i = 1; while (i < N && run[i] < s) i++;
    const t = (i - 1 + (s - run[i - 1]) / (run[i] - run[i - 1] || 1)) / N, [x, z] = raw(t), p = raw(Math.max(0, t - 0.02)), q = raw(Math.min(1, t + 0.02)), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return { x, z, dx: (q[0] - p[0]) / l, dz: (q[1] - p[1]) / l };
  } };
}
