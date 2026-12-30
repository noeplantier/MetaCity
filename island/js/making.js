// Island Story: what is worked out of a ground before it is shown — its streets made untidy and good to drive on, its
// pavements, the map of what grows where, its shores and ponds — in a worker of its own, so that the picture never waits
// for it: one goes on walking while the next ground is made. The page gives it what worker.js made of the place and gets
// that back, finished (`Making`). Where a worker cannot start, the page does it itself.
import { Traffic, KINDS, WIDTH } from './traffic.js';
import { tidy } from './tidy.js';
import { Pavements, lift } from './pavement.js';
import { MAP, mapBox, roadMap } from './roads.js';
import { keepers } from './streetlife.js';
import { Coast, Inland } from './coast.js';
import { reachOf } from './roam.js';
import { sown } from './field.js';
import { leisure, steady } from './steady.js';
import { fillLots } from './lots.js';

export const WET = 0.05;              // metres: where boats float, a hand above the ground

/// Height of the ground at (x, z) from the district's grid (the worker's groundFrom); flat without one.
export function groundFrom(terrain) {
  if (!terrain) return () => 0;
  const { nx, nz, x0, z0, step, heights, fine } = terrain;
  return (x, z) => {
    const u = Math.max(0, Math.min(nx - 1.001, (x - x0) / step)), v = Math.max(0, Math.min(nz - 1.001, (z - z0) / step));
    const n = fine && fine.of[Math.floor(v * step / fine.patch) * fine.wide + Math.floor(u * step / fine.patch)];
    if (n) {                                          // at the edge of a cliff there is a closer grid (cliffs.js)
      const { side, patch } = fine, a = (u * step % patch) / fine.step, b = (v * step % patch) / fine.step, i = Math.min(side - 2, Math.floor(a)), j = Math.min(side - 2, Math.floor(b)), s = a - i, t = b - j, k = (n - 1) * side * side + j * side + i, h = fine.heights;
      return (h[k] * (1 - s) + h[k + 1] * s) * (1 - t) + (h[k + side] * (1 - s) + h[k + side + 1] * s) * t;
    }
    const i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, k = j * nx + i;
    return (heights[k] * (1 - s) + heights[k + 1] * s) * (1 - t) + (heights[k + nx] * (1 - s) + heights[k + nx + 1] * s) * t;
  };
}
/// Whether (x, z) is on a cliff, where nobody can stand: a function, null where the ground has none.
export function sheerFrom(terrain) {
  if (!terrain?.fine) return null;
  const { x0, z0, fine: { of, wide, high, side, patch, step, sheer } } = terrain;
  return (x, z) => {
    const a = Math.floor((x - x0) / patch), b = Math.floor((z - z0) / patch), n = a >= 0 && b >= 0 && a < wide && b < high && of[b * wide + a]; if (!n) return false;
    const u = (x - x0 - a * patch) / step, v = (z - z0 - b * patch) / step, i = Math.min(side - 2, Math.floor(u)), j = Math.min(side - 2, Math.floor(v)), s = u - i, t = v - j, k = (n - 1) * side * side + j * side + i;
    return (sheer[k] * (1 - s) + sheer[k + 1] * s) * (1 - t) + (sheer[k + side] * (1 - s) + sheer[k + side + 1] * s) * t > 0.5;
  };
}
/// The same with what lies on it: the pavements, a step above the street, and the water, whose top it is there, not its bed.
export function heightOf(geo) {
  const land = groundFrom(geo.terrain), { pavements } = geo;
  const top = geo.terrain ? (x, z) => { const h = land(x, z); return h >= 0 ? h : h < -1 || geo.inland?.at(x, z) ? 0 : h * Math.max(0, Math.min(1, -(geo.coast?.off(x, z) ?? -9) / 4)); } : land;
  if (geo.terrain) pavements?.over?.(top);                                                  // over the sea, from the water and not from its bed
  return pavements ? (x, z) => { const y = top(x, z); return y + pavements.step(x, z, geo.terrain ? y : null); } : top;
}

const ABOUT = 400;                    // metres round where one goes before the next ground takes over: past that nobody could tell who is in the streets
/// The traffic of a ground, always the same for the same ground.
export const trafficOf = (geo, { city, district, pois, density, area }, ground) => new Traffic(geo.lanes, { city, districtId: district, ground, pois, water: geo.water, level: WET, bounds: geo.bounds, signals: geo.signals, density, ranked: !!geo.yards, sheet: geo.sheet,
  near: area && { minX: area.minX - ABOUT, maxX: area.maxX + ABOUT, minZ: area.minZ - ABOUT, maxZ: area.maxZ + ABOUT } });

/// Two lists of numbers as one, and two lists of where rows begin (the first of each: 0), `count` points being in the first.
const list = (a, b) => { if (!b?.length) return a; if (!a?.length) return b; const out = new a.constructor(a.length + b.length); out.set(a); out.set(b, a.length); return out; };
const following = (a, b, count) => list(a, b.subarray(1).map(v => v + count));

/// A town and the country round it (country.js, takenBy) as one ground: the town first, just as it is alone.
export function joined(own, round) {
  const lists = (a = {}, b = {}) => { const out = { ...a }; for (const [k, v] of Object.entries(b)) out[k] = list(out[k], v); return out; };
  const { pick, lanes, walk, water, land } = own, out = { ...own, sheet: own.bounds };
  const far = round.pick.ranges.slice(); for (let i = 0; i < far.length; i += 3) far[i] += own.chunks.length;
  out.pick = { heights: list(pick.heights, round.pick.heights), bases: list(pick.bases, round.pick.bases), coords: list(pick.coords, round.pick.coords), starts: following(pick.starts, round.pick.starts, pick.coords.length / 2), ranges: list(pick.ranges, far) };
  out.lanes = { coords: list(lanes.coords, round.lanes.coords), kinds: list(lanes.kinds, round.lanes.kinds), lift: list(lanes.lift, round.lanes.lift), double: list(lanes.double, round.lanes.double), starts: following(lanes.starts, round.lanes.starts, lanes.coords.length / 2) };
  out.walk = { coords: list(walk.coords, round.walk.coords), starts: following(walk.starts, round.walk.starts, walk.coords.length / 2) };
  out.water = { ...water, points: list(water.points, round.water.points), rings: following(water.rings, round.water.rings, water.points.length / 2), bodies: following(water.bodies, round.water.bodies, water.rings.length - 1) };
  out.land = { points: list(land.points, round.land.points), kinds: list(land.kinds, round.land.kinds), starts: following(land.starts, round.land.starts, land.points.length / 2) };
  for (const k of ['chunks', 'details', 'kerbs', 'spans', 'lots']) if (round[k]) out[k] = [...(own[k] || []), ...round[k]];
  out.ground = { ...own.ground, parts: [...own.ground.parts, ...round.ground.parts] };
  for (const k of ['trees', 'posts', 'pools', 'signals']) out[k] = list(own[k], round[k]);
  for (const k of ['props', 'kit']) out[k] = lists(own[k], round[k]);
  const a = own.bounds, b = round.bounds, most = (k, of) => of(a[k], b[k]);
  out.bounds = { minX: most('minX', Math.min), minZ: most('minZ', Math.min), maxX: most('maxX', Math.max), maxZ: most('maxZ', Math.max), maxH: most('maxH', Math.max), maxGround: most('maxGround', Math.max) };
  out.sunlit = { ...out.bounds, minX: Math.min(a.minX, b.minX + 700), minZ: Math.min(a.minZ, b.minZ + 700), maxX: Math.max(a.maxX, b.maxX - 700), maxZ: Math.max(a.maxZ, b.maxZ - 700) };      // shadows are for where one goes: further out they would only make those near coarse
  return Object.assign(out, { cover: round.cover, marks: round.marks, names: round.names });
}

/// The streets and the houses of a ground that come near the box `area`: what one can get to is worked out there, and what
/// lies further out is only seen. `lanes`, `pick`: only those; `whole(lanes)`: the streets given back with the others after them.
export function closeTo({ lanes, pick }, area, room = 260) {
  const x0 = area.minX - room, x1 = area.maxX + room, z0 = area.minZ - room, z1 = area.maxZ + room;
  const split = (coords, starts) => {
    const near = [], away = [];
    for (let i = 0; i + 1 < starts.length; i++) {
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (let k = starts[i]; k < starts[i + 1]; k++) { const x = coords[k * 2], z = coords[k * 2 + 1]; a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); }
      (c > x0 && a < x1 && d > z0 && b < z1 ? near : away).push(i);
    }
    return [near, away];
  };
  const rows = (list, coords, starts) => { let n = 0; for (const i of list) n += starts[i + 1] - starts[i]; const c = new Float32Array(n * 2), s = new Uint32Array(list.length + 1); let at = 0; list.forEach((i, k) => { c.set(coords.subarray(starts[i] * 2, starts[i + 1] * 2), at * 2); at += starts[i + 1] - starts[i]; s[k + 1] = at; }); return { coords: c, starts: s }; };
  const each = (list, a) => a.constructor.from(list, i => a[i]), points = (list, a, starts) => { const out = new a.constructor(list.reduce((n, i) => n + starts[i + 1] - starts[i], 0)); let at = 0; for (const i of list) { out.set(a.subarray(starts[i], starts[i + 1]), at); at += starts[i + 1] - starts[i]; } return out; };
  const some = list => ({ ...rows(list, lanes.coords, lanes.starts), kinds: each(list, lanes.kinds), lift: points(list, lanes.lift, lanes.starts), double: each(list, lanes.double) });
  const [mine, others] = split(lanes.coords, lanes.starts), [houses, far] = split(pick.coords, pick.starts), rest = others.length && some(others);
  return {
    lanes: others.length ? some(mine) : lanes, pick: far.length ? { ...rows(houses, pick.coords, pick.starts), heights: each(houses, pick.heights) } : pick,
    whole: l => (rest ? { coords: list(l.coords, rest.coords), kinds: list(l.kinds, rest.kinds), lift: list(l.lift, rest.lift), double: list(l.double, rest.double), starts: following(l.starts, rest.starts, l.coords.length / 2) } : l),
  };
}

/// In a town with a plan of its streets: pavements along the busy ones (pavement.js), and what stands on them or before a
/// shop put at their height.
function pave(geo, { plan = [] }, box, land, ways) {
  const laid = geo.pavements = new Pavements({ map: ways, box, lanes: geo.lanes, plan, indoors: geo.indoors, yards: [...(geo.yards || []), ...(geo.ramps || [])], rooms: geo.rooms, walls: geo.props?.wall || [] }).over(land);
  geo.details.push(...laid.meshes(land).map(mesh => ({ ...mesh, flat: true })));
  for (const lists of [geo.props, geo.wares, geo.kit]) lift(lists, laid, land);
  geo.wares = { ...geo.wares, ...geo.stock };
  const bars = geo.rooms.flatMap(r => r.bars.flat()), before = geo.posts || [];
  geo.posts = new Float32Array(before.length + bars.length); geo.posts.set(before); geo.posts.set(bars, before.length);
  if (geo.street) geo.street.posts.push(...keepers(geo.rooms, geo.street.rules));
}

/// The car parks: who stands in their bays, and who minds them.
function fill(geo, items) {
  const { row } = fillLots(geo.lots, items, KINDS, heightOf(geo), geo.props?.scooter || []);
  geo.props = { ...geo.props, scooter: Float32Array.from(row) };
  if (geo.street) for (const lot of geo.lots) for (const p of lot.posts) geo.street.posts.push({ kind: 'minder', lot: lot.id, x: p.x, z: p.z, people: [p] });
}

/// Finishes `geo`; `round`: the country round it, when it is a town. `what`: { area, rules, living, keep, beach, rows, lines, plan, coast, traffic: { city, district, pois, density } }.
export function finish(geo, what, round = null) {
  if (round) geo = joined(geo, round);
  const { area } = what, land = groundFrom(geo.terrain), box = mapBox(area);
  // nothing stands in a wall, and the streets are as untidy as the town's own file says
  const { pick } = geo, near = closeTo(geo, area);
  geo.lanes = near.lanes; geo.pick = near.pick;
  const { ways: laid } = tidy(geo, land, area, what), ways = roadMap(laid, box, MAP);
  geo.lanes = near.whole(geo.lanes); geo.pick = pick;
  if (geo.yards || geo.rooms?.length || geo.lots?.length) pave(geo, what, box, land, ways);      // a club out in the country has floors too
  const traffic = trafficOf(geo, what.traffic, heightOf(geo));
  if (geo.park) geo.park(traffic.items, KINDS);
  if (geo.lots?.length) fill(geo, traffic.items);
  geo.parked = traffic.items.flatMap((item, i) => (item.spot ? [[i, item.spot]] : item.gone ? [[i, null]] : []));
  geo.coast = new Coast(what.coast, area, geo.water, geo.decks);
  geo.inland = new Inland(reachOf(area, geo.bounds), geo.water, traffic.paths, WIDTH);
  geo.sown = sown(ways, { coast: geo.coast, box, pavements: geo.pavements, cover: geo.cover });
  delete geo.park; delete geo.indoors;
  return geo;
}

/// Gives what came through a message its classes back.
export function revived(geo) {
  if (geo.pavements) Pavements.revive(geo.pavements);
  Object.setPrototypeOf(geo.coast, Coast.prototype); Object.setPrototypeOf(geo.inland, Inland.prototype);
  return geo;
}

/// Every buffer in `o`, to be handed over rather than copied.
function buffers(o, out = new Set()) {
  if (!o || typeof o !== 'object') return out;
  if (o instanceof ArrayBuffer) out.add(o); else if (ArrayBuffer.isView(o)) out.add(o.buffer);
  else if (Array.isArray(o)) { if (o[0] && typeof o[0] === 'object') for (const v of o) buffers(v, out); }
  else if (o instanceof Map) for (const v of o.values()) buffers(v, out);
  else for (const v of Object.values(o)) buffers(v, out);
  return out;
}

export class Making {
  constructor() { this.jobs = new Map(); this.count = 0; this.worker = null; this.asked = 0; this.rests = leisure(() => { if (!this.worker || this.jobs.size || this.asked) return; this.worker.terminate(); this.worker = null; this.here = null; }); this.here = this.start(); }

  /// True once it is at work; false when it cannot be had, and everything is done on the spot.
  async start() {
    try { this.worker = await steady(() => new Worker(import.meta.url, { type: 'module' }), { patience: [12000, 25000] }); } catch { return false; }
    this.worker.onmessage = ({ data }) => { const job = this.jobs.get(data.id); this.jobs.delete(data.id); if (data.error) job?.reject(new Error(data.error)); else job?.resolve(data.out); this.rests(); };
    this.worker.onerror = event => { console.warn('making', event.message, event.filename, event.lineno); event.preventDefault?.(); const lost = [...this.jobs.values()]; this.worker = null; this.jobs.clear(); for (const job of lost) job.reject(new Error('the worker went away')); };
    return true;
  }

  ask(message) {
    return new Promise((resolve, reject) => { const id = ++this.count; this.jobs.set(id, { resolve, reject }); this.worker.postMessage({ id, ...message }, [...buffers(message)]); });
  }

  /// `geo` finished. It is given away: use what comes back.
  async finish(geo, what, round = null) { this.asked++; try { await (this.here ||= this.start()); return this.worker ? revived(await this.ask({ geo, what, round })) : finish(geo, what, round); } finally { this.asked--; } }
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = ({ data }) => {
    const { id, geo, what, round } = data;
    try {
      const out = finish(geo, what, round);
      self.postMessage({ id, out }, [...buffers(out)]);
    } catch (error) { self.postMessage({ id, error: String(error && error.stack || error) }); }
  };
  self.postMessage({ ready: true });
}
