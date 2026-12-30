// The untidiness of a Balinese street, for the Island Story: scooters left at all angles, a stall's gas bottles and
// stools, petrol by the bottle, sand and bricks before a house being built, vehicles pulled up on the verge. One set of
// rules for every town; how much of it there is comes from the town's own file (data/cities/<town>/city.json,
// `streets.disorder`), and what it does not say stays tidy. Nothing here is left to luck twice: the same place always
// gets the same things.
// Each thing is tried where it would be, against the houses, the street and what already stands there (tidy.js), and is
// left out when it does not fit: never on the carriageway, in a wall, before a gate or in the rice.

import { HALF } from './roads.js';

/// What a town's file may say, and a town that says nothing.
///   scooterTurn           how far from square a parked scooter may stand, radians
///   scooterStray          share of them left along the street, or nose out
///   vehicleIrregularity   how askew a car pulls up, radians
///   stallGoods            chance of each thing a stall sets out: bottles, stools, a board, crates
///   merchandise, petrol   chance that a stall also sells fruit or clothes, or petrol by the bottle
///   gatePaving            share of the gates with paving down to the street
///   construction, furniture, banners, litter     how many a kilometre of street: works; pots and benches; feast-day cloths; bins
export const TIDY = { scooterTurn: 0, scooterStray: 0, vehicleIrregularity: 0, stallGoods: 0, merchandise: 0, petrol: 0, gatePaving: 0, construction: 0, furniture: 0, banners: 0, litter: 0 };

/// 0 to 1, always the same for the same place.
export const chance = (x, z, k) => { const v = Math.sin(Math.round(x * 10) * 12.9898 + Math.round(z * 10) * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };

/// The rows of scooters as people leave them: a row leans one way, each a little differently, further apart than they need
/// to be; some are backed in, one or another stands along the street. Same length and order as `list`.
export function rough(list, rules) {
  const out = list.slice();
  for (let i = 0; i < list.length;) {
    let n = 1;                                          // the row this one begins
    while (i + n * 7 < list.length && Math.hypot(list[i + n * 7] - list[i + n * 7 - 7], list[i + n * 7 + 2] - list[i + n * 7 - 5]) < 0.95) n++;
    const x0 = list[i], z0 = list[i + 2], slant = (chance(x0, z0, 1) - 0.5) * 2 * rules.scooterTurn;
    let run = 0;
    for (let k = 0; k < n; k++) {
      const o = i + k * 7, x = list[o], z = list[o + 2], angle = list[o + 4], ux = Math.cos(angle), uz = -Math.sin(angle), r = q => chance(x, z, q);
      const way = k ? Math.sign((x - x0) * ux + (z - z0) * uz) || 1 : 1, stray = r(2) < rules.scooterStray;
      if (k) run += (0.05 + 0.5 * r(3) ** 2) * Math.min(1, rules.scooterTurn * 2);
      const along = way * run, deep = (r(4) - 0.5) * 0.7 * Math.min(1, rules.scooterTurn * 2);
      out[o] = x + ux * along - uz * deep; out[o + 2] = z + uz * along + ux * deep;
      out[o + 4] = angle + slant + (r(5) - 0.5) * rules.scooterTurn * 0.6 + (stray ? (r(6) < 0.5 ? Math.PI / 2 : Math.PI) : 0);
    }
    i += n * 7;
  }
  return out;
}

/// Lays the rest out. `kit` is what tidy.js lends: `fit(name, x, z, angle, more)` stands a thing where it has room, or as
/// near as it can, and answers its row or null; `clear(x, z, room)`: no house, street, wall, thing or trunk within `room`;
/// `street(x, z, room)`; `free(x, z)`: not a place the story needs (its market, its temple, someone's spot).
export class Disorder {
  constructor(rules, kit) { this.rules = { ...TIDY, ...rules }; this.kit = kit; this.worn = []; }

  /// What a stall sets out: `rows` of warungs and carts, each looking at the street.
  stalls(rows, cart = false) {
    const { rules, kit } = this;
    for (const [x, , z, , angle] of rows) {
      if (!kit.free(x, z)) continue;
      const ux = Math.cos(angle), uz = -Math.sin(angle), r = k => chance(x, z, 20 + k), out = (u, v) => [x + ux * u - uz * v, z + uz * u + ux * v];
      const put = (name, u, v, turn, reach) => kit.fit(name, ...out(u, v), angle + turn, { reach });
      const s = r(0) < 0.5 ? 1 : -1;
      this.worn.push([...out(0, 1.1), 2.6, 2.2]);
      if (r(1) < rules.stallGoods) put('bangku', s * (cart ? 1.9 : 2.5), 0.15, (r(2) - 0.5) * 0.5, 1.4);
      if (r(3) < rules.stallGoods) put('tabung', -s * (cart ? 1.4 : 1.95), -0.1, (r(4) - 0.5) * 0.8, 0.9);
      if (!cart && r(5) < rules.stallGoods * 0.8) put('papan_kopi', -s * 1.2, 1.55, (r(6) - 0.5) * 0.9, 0.8);
      if (!cart && r(7) < rules.stallGoods * 0.7) put('krat', s * 0.7, 0.95, (r(8) - 0.5) * 0.4, 0.6);
      if (r(9) < rules.petrol) put('bensin', -s * 3.1, 0.35, (r(10) - 0.5) * 0.4, 1.6);
      if (r(11) < rules.merchandise) put(r(12) < 0.5 ? 'buah' : 'gantungan', s * 4.8, 0.1, (r(13) - 0.5) * 0.3, 2.4);
      if (r(14) < rules.stallGoods * 0.6) put('sampah', -s * 2.3, -0.75, r(15) * 6.28, 1);
    }
  }

  /// From each gate down to the street: paving, or earth worn by feet.
  gates(rows) {
    const { rules, kit } = this;
    for (const [x, , z, , angle] of rows) {
      const ux = Math.cos(angle), uz = -Math.sin(angle), fx = -uz, fz = ux;
      if (!kit.free(x, z)) continue;
      let far = 0; for (let v = 0.9; v < 8 && !far; v += 0.2) { if (kit.street(x + fx * v, z + fz * v, 0)) far = v; else if (kit.indoors(x + fx * v, z + fz * v)) break; }
      if (!far) continue;
      for (let v = 0.9; v < far; v += 0.7) this.worn.push([x + fx * v, z + fz * v, 1.7, 1.7]);
      const deep = far - 0.75;
      if (deep > 0.8 && deep < 6.5 && chance(x, z, 41) < rules.gatePaving) kit.pave(x + fx * (0.8 + deep / 2), z + fz * (0.8 + deep / 2), angle, 1.5, deep, chance(x, z, 42));
      if (rules.furniture && chance(x, z, 43) < 0.4) { const s = chance(x, z, 44) < 0.5 ? 1 : -1; kit.fit('pot', x + ux * s * 1.95 + fx * 0.55, z + uz * s * 1.95 + fz * 0.55, angle, { reach: 0.6 }); }
    }
  }

  /// Along the streets themselves, a step at a time: works, benches, bins, cloths on their bamboos.
  verges(ways) {
    const { rules, kit } = this, total = rules.construction + rules.furniture + rules.litter + rules.banners;
    if (!total) return;
    for (const { kind, points: p } of ways) {
      if (kind < 1 || kind > 4) continue;
      let since = 9;
      for (let i = 1; i + 1 < p.length; i++) {
        const [x, z, nx, nz, lo, hi] = p[i], step = Math.hypot(x - p[i - 1][0], z - p[i - 1][1]); since += step;
        if (since < 6 || !kit.within(x, z) || chance(x, z, 50) > total * step / 1000) continue;
        since = 0;
        const s = chance(x, z, 51) < 0.5 ? 1 : -1, edge = s > 0 ? hi : -lo, angle = Math.atan2(-s * nx, -s * nz), at = (v, u = 0) => [x + nx * s * (edge + v) - nz * u, z + nz * s * (edge + v) + nx * u];       // turned to look at the street
        if (!kit.free(...at(1))) continue;
        let goal = chance(x, z, 52) * total;
        if ((goal -= rules.construction) < 0) { if (kit.fit('proyek', ...at(1.45), angle, { reach: 0.8 })) this.worn.push([...at(1.4), 4.6, 4.6]); }
        else if ((goal -= rules.litter) < 0) kit.fit('sampah', ...at(1.1), angle + (chance(x, z, 53) - 0.5), { reach: 1 });
        else if ((goal -= rules.banners) < 0) for (let k = 0; k < 4; k++) kit.fit('umbul', ...at(0.8, k * 3.4), angle, { reach: 0.4, paint: ((chance(x, z, 54) * 6 | 0) + k % 2 * 3) % 6 / 6 + 0.08 });
        else if (kind > 1 && chance(x, z, 55) < 0.45) { if (kit.fit('bale', ...at(1.7), angle, { reach: 0.9 })) this.worn.push([...at(1.2), 1.9, 1.7]); }
        else kit.fit(chance(x, z, 56) < 0.8 ? 'pot' : 'krat', ...at(1.6), angle, { reach: 1 });
      }
    }
  }

  /// The low walls of a small bridge, on either side of its street: `spans` as roads.js mended them.
  bridges(spans) {
    for (const { kind, points: p } of spans) for (let i = 0; i + 1 < p.length; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 1.5)), dx = (bx - ax) / l, dz = (bz - az) / l;
      if (l < 0.8) continue;
      for (const s of [1, -1]) for (let k = 0; k < n; k++) { const t = (k + 0.5) / n * l, off = s * (HALF[kind] + 0.35), wide = off + s * 1.6; if (!this.kit.street(ax + dx * t - dz * wide, az + dz * t + dx * wide, 1.2)) this.kit.wall(ax + dx * t - dz * off, az + dz * t + dx * off, Math.atan2(-dz, dx), l / n); }       // open where another street comes in
    }
  }

  /// Where the traffic's parked vehicles really stand (traffic.js: `spot`): off the carriageway, on ground where they have
  /// room, near where chance had put them; one with nowhere to go is left out (`gone`). The list keeps its order, which
  /// the saved games count on.
  park(items, kinds) {
    const { kit, rules } = this, ways = new Map(), done = { stood: 0, gone: 0 };
    for (const way of kit.ways) if (way.kind >= 1 && way.kind <= 4) for (const p of way.points) { const k = Math.floor(p[0] / 40) * 100003 + Math.floor(p[1] / 40), l = ways.get(k); l ? l.push([p, way.group]) : ways.set(k, [[p, way.group]]); }
    items.forEach((item, n) => {
      if (item.cruise || item.speed || !item.path || item.head || !SIZES[kinds[item.kind]]) return;
      const name = kinds[item.kind], [hl, hw] = SIZES[name], [px, pz] = at(item);
      if (!kit.within(px, pz)) return;
      const two = name === 'scooter', r = k => chance(px, pz, 70 + k), near = [];
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of ways.get((Math.floor(px / 40) + a) * 100003 + Math.floor(pz / 40) + b) || []) { const d = Math.hypot(p[0][0] - px, p[0][1] - pz); if (d < 42) near.push([d, ...p]); }
      near.sort((a, b) => a[0] - b[0]);
      for (const [, [x, z, nx, nz, lo, hi], group] of near.slice(0, 40)) for (const s of r(1) < 0.5 ? [1, -1] : [-1, 1]) {
        const askew = (r(2) - 0.5) * 2 * rules.vehicleIrregularity, across = two && r(3) < 0.6;       // a scooter is as often nose to the wall
        const h = Math.atan2(nz, nx) + (across ? (s > 0 ? 0 : Math.PI) : Math.PI / 2 * (s > 0 ? 1 : -1) * (r(4) < 0.85 ? 1 : -1)) + (two ? askew * 2.4 : askew), dx = Math.cos(h), dz = Math.sin(h);
        const wide = Math.abs(dx * nx + dz * nz) * hl + Math.abs(-dz * nx + dx * nz) * hw, off = (s > 0 ? hi : -lo) + wide + 0.5 + r(5) * (two ? 0.9 : 0.3), cx = x + nx * s * off, cz = z + nz * s * off;
        if (!kit.free(cx, cz) || !kit.room(cx, cz, dx, dz, hl, hw)) continue;
        if (near.some(([, p, other]) => other !== group && Math.hypot(p[0] - cx, p[1] - cz) < (p[5] - p[4]) / 2 + hl + 1.2)) continue;       // nobody parks in a junction, where the corners are round
        item.spot = { x: cx, z: cz, dx, dz }; kit.take(cx, cz, dx, dz, hl, hw);
        done.stood++; return;
      }
      item.gone = true; done.gone++;
    });
    return done;
  }
}
/// Half the length and half the width of what may be left at the side of a street, metres.
const SIZES = { scooter: [0.95, 0.34], car: [2.15, 0.9], suv: [2.35, 0.97], van: [2.45, 0.97], taxi: [2.15, 0.9], bus: [2.45, 0.97] };
const at = ({ path: { points, at: run }, s, dir, side }) => {
  let i = 1; while (i < points.length - 1 && run[i] < s) i++;
  const a = points[i - 1], b = points[i], l = run[i] - run[i - 1] || 1, t = Math.max(0, Math.min(1, (s - run[i - 1]) / l)), dx = (b[0] - a[0]) / l * dir, dz = (b[1] - a[1]) / l * dir;
  return [a[0] + (b[0] - a[0]) * t - dz * side, a[1] + (b[1] - a[1]) * t + dx * side];
};

/// The places the story needs clear, as [x, z, radius]: its squares, its models, where people stand and walk, and whatever
/// `places` of the town one is sent to.
export function reserved({ scene, places = {}, npcs = [], start } = {}) {
  if (!scene) return start ? [[start.x, start.z, 3]] : [];
  const { clearings = [], lots = [], props = [], people = [], life, sacred = [], procession } = scene;
  return [...[...clearings, ...lots].map(([x, z, r]) => [x, z, r + 1]), ...props.filter(p => !p.area).map(p => [p.x, p.z, 1.8]), ...people.map(p => [p.x, p.z, 1.5]), ...(life?.spots || []).map(p => [p.x, p.z, 1.3]),
    ...Object.values(places).filter(p => p.shown.includes('talk')).map(p => [p.x, p.z, 3]), ...npcs.flatMap(n => [[n.x, n.z, 2], ...(n.home ? [[...n.home, 2]] : [])]), ...sacred.map(b => [b.x, b.z, Math.hypot(b.hw, b.hd)]),
    ...(procession?.path || []).map(([x, z]) => [x, z, 3]), ...(start ? [[start.x, start.z, 3]] : [])].filter(p => p.every(Number.isFinite));
}
