// Island Story: the beach clubs and the cantina one walks into, wherever on the island they stand: in a town, or out in the open
// country. Their plans are data/clubs.json; the geometry worker builds them (clubhouse.js), and here they are put on the ground
// one is on and told to the town that has them: a place on the map, a haunt for those who go out, a ground kept clear. The car parks
// (data/parkings.json) and the monuments (data/monuments.json) are put down the same way.

import { cleared } from './economy.js';

/// Circles [u, w, metres] over the whole of a car park, its corners too: no shop is built on it, no vehicle of the street left there.
/// Each covers a cell of a grid, less the metre that `reserved` (disorder.js) adds.
const cover = ([hu, hw]) => {
  const side = Math.min(hu, hw, 10), [m, n] = [hu, hw].map(h => Math.ceil(h * 2 / side)), a = hu * 2 / m, b = hw * 2 / n, r = +(Math.hypot(a, b) / 2 - 0.6).toFixed(2);
  return Array.from({ length: m * n }, (_, i) => [((i % m) + 0.5) * a - hu, (Math.floor(i / m) + 0.5) * b - hw, r]);
};
/// Each club where it stands in the coordinates of `frame` (land.js).
/// The name of a real place is shown only once its people have agreed to it (data/clearances.json).
export const settled = (all, land, frame, clearances = null) => [...(all?.clubs || []), ...(all?.lots || []), ...(all?.monuments || [])].map(c => { const [x, z] = frame.to(land.at(...c.at)); return { ...c, x, z, ...(c.lot && { clear: cover(c.half) }), ...(c.works && { floors: [], half: [c.round, c.round], clear: [[0, 0, c.round]], ...c }), name: cleared(clearances, c.after) ? clearances[c.after].mark : c.name }; });
/// Those whose middle is in the box `area`, `room` metres round it included.
export const among = (clubs, { minX, maxX, minZ, maxZ }, room = 0) => clubs.filter(c => { const r = room && Math.max(room, c.seen || 0); return c.x > minX - r && c.x < maxX + r && c.z > minZ - r && c.z < maxZ + r; });       // `seen`: from how far off it is looked at, when that is further
/// The files the works of these are in (monuments.js), by their names: `bring(name)` gets one.
export async function worksOf(clubs, bring) { const names = [...new Set(clubs.flatMap(c => (c.works || []).map(w => w.work)))]; return Object.fromEntries(await Promise.all(names.map(async n => [n, await bring(n).catch(() => null)]))); }

/// A point of a plan in the world, and a direction of it as a heading (clubhouse.js does the same).
export function plan({ x, z, turn }) {
  const a = turn * Math.PI / 180, ux = -Math.cos(a), uz = -Math.sin(a);
  return { at: (u, w) => [x + ux * u - uz * w, z + uz * u + ux * w], heading: deg => { const s = Math.sin(deg * Math.PI / 180), k = Math.cos(deg * Math.PI / 180); return Math.atan2(ux * s - uz * k, -(uz * s + ux * k)); } };
}

/// Where one stands before its door, looking in: { x, z, yaw }.
export function doorstep(c) { const { at, heading } = plan(c), [u, w, deg] = c.door, [x, z] = at(u, w); return { x: +x.toFixed(2), z: +z.toFixed(2), yaw: heading(deg) }; }

/// The files of a town (cities.js) with its clubs in them.
export function hosting(parts, clubs) {
  if (!clubs.length) return parts;
  const { places, scene } = parts, round = c => (c.clear || []).map(([u, w, r]) => [...plan(c).at(u, w).map(v => +v.toFixed(2)), r, 1]);
  return { ...parts,
    places: { ...places, places: [...places.places || [], ...clubs.map(c => ({ id: 'club_' + c.id, kind: c.kind, name: c.name, x: +c.x.toFixed(2), z: +c.z.toFixed(2), interaction: 'visit', source: 'game', hours: c.hours || null, what: c.what, text: c.text, shown: ['talk', 'phone', 'map'], ...(!c.lot && !c.works && { haunt: { r: Math.min(...c.half), name: `at ${c.name}` } }) }))] },
    scene: { ...scene, clearings: [...scene.clearings || [], ...clubs.filter(c => !c.lot).flatMap(round)], lots: clubs.filter(c => c.lot).flatMap(round),
      spots: [...scene.spots || [], ...clubs.flatMap(c => (c.spots || []).map(([acts, u, w, deg, more]) => [['club_' + c.id], acts, ...plan(c).at(u, w).map(v => +v.toFixed(2)), +plan(c).heading(deg).toFixed(3), more]))] } };
}
