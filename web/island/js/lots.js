// Island Story: the car parks. Their plans are data/parkings.json, put on the ground and on the map like the great places
// (clubs.js) and built by the geometry worker (parkyard.js). Here: which bays are taken at this hour, and by what; the barrier
// that lifts, the ticket one takes on the way in and what it comes to on the way out. The price is the one on the sign.

import { rp } from './economy.js';
import { brick } from './shapes.js';
import { model } from './activities.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/// 0 to 1, always the same for the same place.
const chance = (x, z, k) => { const v = Math.sin(Math.round(x * 10) * 12.9898 + Math.round(z * 10) * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };

/// How much of a car park is taken at `hour`: `busy` [from, to] are its full hours, the nights are nearly empty.
export function fullness(busy = [10, 20], hour = 12) {
  const [a, b] = busy, inside = a < b ? hour >= a && hour < b : hour >= a || hour < b, near = Math.min(...[a, b].map(e => { const d = Math.abs(hour - e) % 24; return Math.min(d, 24 - d); }));
  return inside ? 0.82 : near < 2 ? 0.55 : hour < 6 || hour >= 23 ? 0.16 : 0.34;
}
/// What stands in a bay for a scooter, a car, a van.
const PARKS = [['scooter'], ['car', 'suv', 'taxi'], ['van', 'bus']];
const FLOATS = 5;

/// Fills the bays of `lots`. Cars are those of the traffic that are left somewhere: first those the streets had no room for, then
/// the ones farthest from any car park; their list keeps its length and its order, which saved games count on. Scooters are added
/// to `row`, the list the streets' own are drawn from. `high(x, z)`: the ground. At least one bay in five stays free for whoever comes.
export function fillLots(lots, items, kinds, high, row = []) {
  const cars = [[], [], []], middle = lots.map(l => l.ring.reduce((s, p) => [s[0] + p[0] / l.ring.length, s[1] + p[1] / l.ring.length], [0, 0])), scooters = [...row], done = { scooters: 0, cars: 0 };
  items.forEach(item => { if (item.cruise || item.speed || !item.path || item.head) return; const kind = PARKS.findIndex(l => l.includes(kinds[item.kind])); if (kind < 1) return; const at = item.spot || (item.gone ? null : { x: item.x || 0, z: item.z || 0 }); cars[kind].push([item.gone ? Infinity : Math.min(...middle.map(m => Math.hypot(m[0] - at.x, m[1] - at.z))), item]); });
  for (const l of cars) l.sort((a, b) => a[0] - b[0]);          // the last first: gone, then far away
  for (const lot of lots) {
    const free = [0, 0, 0], all = [0, 0, 0], b = lot.bays; lot.taken = []; for (let i = 4; i < b.length; i += FLOATS) all[b[i]]++;
    for (let i = 0, n = 0; i < b.length; i += FLOATS, n++) {
      const [x, z, dx, dz, kind] = b.slice(i, i + FLOATS), left = all[kind] - Math.ceil(all[kind] * 0.2); if (chance(x, z, 61) > (lot.full ?? 0.5) || free[kind] >= left) continue;
      const off = (chance(x, z, 62) - 0.5) * (kind ? 0.5 : 0.24), side = (chance(x, z, 63) - 0.5) * (kind ? 0.24 : 0.1), turn = (chance(x, z, 64) - 0.5) * (kind ? 0.06 : 0.14), c = Math.cos(turn), s = Math.sin(turn), hx = dx * c - dz * s, hz = dz * c + dx * s, px = x + dx * off - dz * side, pz = z + dz * off + dx * side;
      if (!kind) { scooters.push(px, high(px, pz), pz, 1, Math.PI - Math.atan2(hx, -hz), 1, chance(x, z, 65)); done.scooters++; }
      else { const next = cars[kind].pop(); if (!next) continue; const flip = chance(x, z, 66) < 0.3 ? -1 : 1; next[1].gone = undefined; next[1].spot = { x: px, z: pz, dx: hx * flip, dz: hz * flip }; done.cars++; }          // three in ten back in
      free[kind]++; lot.taken.push(n);
    }
  }
  return { row: scooters, ...done };
}
/// Is (x, z) inside the outline `ring`?
export function within(ring, x, z) { let on = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, az] = ring[i], [bx, bz] = ring[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) on = !on; } return on; }

// ------------------------------------------------------------------------------------------------ the barriers and the tickets

const ARM = 60;               // kilos an arm counts for in a shock: it gives, and stops one without throwing anybody off at the pace of a car park
const NEAR = 6.5, OPEN = 1.42, FREE = 60, WAITS = 7;            // metres at which a barrier sees one coming; how far its arm lifts; seconds within which one owes nothing; and after which somebody lifts it by hand
export const RATES = { scooter: 2000, car: 5000, minibus: 10000 };
const FEES = new Set(Object.keys(RATES));
const PAID = ['Terima kasih! Hati-hati.', 'Paid. Safe road, Kak.', 'Suksma! Mind the scooters on your left.'], HAND = 'The machine is asleep again. Go, go, next time.';

export class Lots {
  constructor(story) { this.story = story; this.reset(); }
  reset() { this.arms = new Map(); this.ticket = null; this.said = null; this.held = 0; }
  get list() { return this.story.w.lots || []; }
  /// The car park (x, z) lies in, or null.
  at(x, z) { return this.list.find(l => Math.abs(l.ring[0][0] - x) < 200 && Math.abs(l.ring[0][1] - z) < 200 && within(l.ring, x, z)) || null; }
  arm(g) { let a = this.arms.get(g); if (!a) this.arms.set(g, a = { up: 0 }); return a; }
  /// What one owes for `type` with the ticket `t`, by the game's clock.
  due(t, type, clock) { return !t || clock - t.since < FREE ? 0 : (t.rate || RATES)[type] || 0; }
  /// The arm as a box a vehicle runs into, while it is down (wheels.js).
  boxes(x, z) {
    const out = []; for (const l of this.list) for (const g of l.gates) { if (Math.hypot(g.x - x, g.z - z) > g.long + 4 || this.arm(g).up > 0.8) continue; out.push({ what: 'barrier', b: { x: g.x + g.ux * g.long / 2, z: g.z + g.uz * g.long / 2, hx: g.ux, hz: g.uz, l: g.long / 2, w: 0.06, v: 0, m: ARM } }); }
    return out;
  }
  say(text, g) { this.said = { text, x: g.x, z: g.z, until: this.story.now + 1800 + text.length * 44 }; }
  step(dt) {
    const st = this.story, r = st.drive?.riding?.m, clock = st.bazaar?.eco?.s.clock ?? st.now / 1000; let moves = false; if (this.said && st.now > this.said.until) this.said = null;
    for (const l of this.list) for (const g of l.gates) {
      const a = this.arm(g), dx = (r ? r.x : 1e9) - g.x, dz = (r ? r.z : 1e9) - g.z, along = dx * g.ux + dz * g.uz, off = dx * -g.uz + dz * g.ux, by = !!r && FEES.has(r.type) && along > -1.2 && along < g.long + 1.2 && Math.abs(off) < NEAR;
      if (by) { if (!a.seen) { a.seen = true; a.lift = this.meets(l, g, r, clock); this.held = 0; } if (!a.lift) { this.held += dt; if (this.held > WAITS) { a.lift = true; this.say(HAND, g); st.sound?.play?.('whistle'); this.ticket = null; this.owes(); } } }
      else if (a.seen && Math.abs(off) > NEAR + 0.5) { a.seen = a.lift = false; }
      const want = a.lift ? OPEN : 0; if (Math.abs(a.up - want) > 1e-3) { a.up += clamp(want - a.up, -1.1 * dt, 1.5 * dt); moves = true; }
    }
    return moves || !!this.said;
  }
  /// Somebody has come up to the barrier `g` of `l`: true when it lifts.
  meets(l, g, r, clock) {
    const st = this.story; if (g.way === 'in') { if (this.ticket?.lot !== l.id) { this.ticket = { lot: l.id, name: l.name, since: clock, rate: l.rate }; st.sound?.play?.('ding'); st.toast(`${l.name}: ticket taken · ${rp((l.rate || RATES)[r.type] || 0)} on the way out`, 3200); } return true; }
    const sum = this.ticket?.lot === l.id ? this.due(this.ticket, r.type, clock) : 0; if (!sum) { if (this.ticket) st.toast('Less than a minute: nothing to pay', 2400); this.ticket = null; return true; }
    if (!st.bazaar.eco.pay(sum, l.name, 'vehicle', 'Parking')) { st.toast(`${rp(sum)} for the parking, and your wallet disagrees`, 3000); return false; }
    this.ticket = null; st.sound?.play?.('ding'); this.say(PAID[Math.floor(Math.abs(g.x + clock) % PAID.length)], g); st.toast(`${l.name}: ${rp(sum)} paid`, 2600); st.bazaar.after?.(); st.save?.(); return true;
  }
  owes() { const p = this.story.city?.parking; if (p) p.s.owed = Math.min(9, p.s.owed + 1); }
  props(eye) {
    const out = []; for (const l of this.list) for (const g of l.gates) if (Math.hypot(g.x - eye[0], g.z - eye[2]) < 110) out.push({ name: 'lot_arm', x: g.x, y: g.y + 0.98, z: g.z, yaw: Math.atan2(g.uz, g.ux), roll: this.arm(g).up, scale: g.long / 3.6 });
    return out;
  }
  voice() { return this.said ? { text: this.said.text, x: this.said.x, z: this.said.z } : null; }
}

/// The arm, hinged at x = 0, three metres sixty long: white with red bands, a lamp at its end.
const arm = () => model([[0.93, 0.93, 0.9], [0.78, 0.12, 0.1], [0.2, 0.2, 0.22], [1, 0.36, 0.2]], o => {
  brick(o, -0.42, -0.02, -0.07, 0.07, -0.05, 0.05, 2); for (let k = 0; k < 9; k++) brick(o, k * 0.4, k * 0.4 + 0.4, -0.05, 0.05, -0.022, 0.022, k % 2); brick(o, 3.52, 3.6, -0.06, 0.08, -0.03, 0.03, 3);
});
export const LOT_PROPS = { lot_arm: arm };
