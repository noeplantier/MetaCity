// Island Story: the island between the towns. A town is written down (data/cities/); open country is made up from what the
// island's own map says of the place one is at (land.js): its name, its temples, markets and beaches, what lies on the
// horizon, how busy its roads are. What comes out has the shape of a town (cities.js), so that the one engine plays it.
import { among, hosting, doorstep } from './clubs.js';
import { assemble } from './cities.js';
import { WIDTH } from './traffic.js';

export const OPEN = 'Bali';                              // the id of the country as a town, in the saves

/// The marks of the island's map, by their number (tools/build_bali.mjs): what kind of place it is, and what it is called without a name of its own.
export const MARKS = [null, ['temple', 'Temple'], ['warung', 'Warung'], ['marche', 'Market'], ['boutique', 'Shop'], ['chambre', 'Guest rooms'], ['banjar', 'School'], ['rue', 'Clinic'], ['argent', 'Cash machine'], ['rue', 'Petrol station'], ['falaise', 'Viewpoint'], ['falaise', 'Summit'], ['sport', 'Sports field'], ['plage', 'Beach'], ['riziere', 'Big tree'], ['rue', 'Traffic lights']];
const TOLD = [0, 3, 1, 3, 0, 0, 0, 0, 1, 1, 3, 3, 1, 3, 0, 0];       // how much each is worth telling of; 0: only a mark on the map

/// What the sea and its beaches are like round the island: a point of the coast, and which of the shores below lies about it; the
/// nearest one counts. The east of the south lies behind a reef, the surf comes in on the west, the sand of the volcanoes is black.
const SHORES = {
  lagoon: { reef: 480, tone: '#c4ae88', surf: 1, sand: 30 },                   // white sand, a reef far out
  swell: { surf: 8, sand: 55, strand: 11 },                                            // long pale beaches under the surf
  grey: { surf: 10, sand: 55, strand: 11, tone: '#80766a' },                               // the same, with the grey sand of the west
  cliff: { surf: 8, sand: 0, strand: 3 },                                             // the feet of the limestone
  black: { breaks: 32, tone: '#4b4845', surf: 8, sand: 60, river: 10 },        // the waves break on the beach itself
  calm: { reef: 260, tone: '#6f685f', surf: 1, sand: 16 },                     // the sea of Java, without swell
};
const ALONG = [
  ['lagoon', -8.690, 115.267], ['lagoon', -8.722, 115.236], ['lagoon', -8.760, 115.226], ['lagoon', -8.800, 115.236], ['lagoon', -8.838, 115.215], ['cliff', -8.852, 115.170], ['cliff', -8.830, 115.085], ['cliff', -8.795, 115.115],
  ['swell', -8.775, 115.165], ['swell', -8.720, 115.166], ['swell', -8.665, 115.137], ['grey', -8.622, 115.087], ['grey', -8.540, 114.950], ['grey', -8.420, 114.800], ['grey', -8.400, 114.590], ['calm', -8.230, 114.440], ['calm', -8.120, 114.560],
  ['calm', -8.150, 115.020], ['calm', -8.060, 115.200], ['calm', -8.200, 115.500], ['calm', -8.340, 115.670], ['calm', -8.400, 115.710], ['lagoon', -8.505, 115.580], ['lagoon', -8.530, 115.510], ['black', -8.560, 115.450], ['black', -8.575, 115.360], ['black', -8.654, 115.273],
  ['lagoon', -8.680, 115.450], ['cliff', -8.750, 115.450], ['cliff', -8.730, 115.600], ['lagoon', -8.670, 115.560],
];
const FACES = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
/// The coast of a ground, as a town says it (coast.js). `sea`: points out there (country.js), (cx, cz) the middle; null far from any.
export function shoreAt(land, u, sea, cx, cz) {
  if (!sea?.length) return null;
  let e = 0, s = 0, best = null, far = Infinity;
  for (const [x, z] of sea) { const l = Math.hypot(x - cx, z - cz) || 1; e += (x - cx) / l; s += (z - cz) / l; }
  for (const [kind, lat, lon] of ALONG) { const d = land.far(land.at(lat, lon), u); if (d < far) { far = d; best = kind; } }
  return { ...SHORES[best], faces: FACES[(Math.round(Math.atan2(e, -s) / (Math.PI / 4)) + 8) % 8], sea };
}

const BUKIT = 145000;                                 // south of here, in units, it is all limestone (country.js: DRY)
const FAR = 90000, SIGHT = 950, ROUND = 6371000;

/// The mountains one sees from `u` at `eye` metres above the sea, over the country that is drawn: [bearing, degrees high],
/// 24 points at most, the bearings going up. The island's coarse relief, sunk by the roundness of the earth.
export function horizon(land, u, eye) {
  const n = 180, high = new Float64Array(n), kx = 0.11132 * Math.cos(8.45 * Math.PI / 180);
  for (let b = 0; b < n; b++) {
    const a = b * 2 * Math.PI / n, dx = Math.sin(a) / kx, dy = Math.cos(a) / 0.11132;
    for (let d = 2600; d < FAR; d *= 1.035) {
      const h = land.height([u[0] + dx * d, u[1] + dy * d]); if (h < 20) continue;
      high[b] = Math.max(high[b], Math.atan2(h - eye - d * d / (2 * ROUND), d) * 180 / Math.PI);
    }
  }
  // the 24 bearings that keep its line best: the one whose loss changes it least goes, one after the other
  const left = Array.from({ length: n }, (_, i) => [i * 360 / n, Math.min(10, Math.max(0, high[i]))]);
  const loss = i => { const [a, p, c] = [left[i - 1], left[i], left[i + 1]]; return a && c ? Math.abs(p[1] - (a[1] + (c[1] - a[1]) * (p[0] - a[0]) / (c[0] - a[0]))) * (c[0] - a[0]) : Infinity; };
  while (left.length > 24) { let at = 1; for (let i = 2; i < left.length - 1; i++) if (loss(i) < loss(at)) at = i; left.splice(at, 1); }
  return left.some(p => p[1] > 0.15) ? left.map(([a, h]) => [+a.toFixed(1), +h.toFixed(2)]) : null;
}

/// The point of a street nearest (x, z) and which way it runs there; the kinds of the lanes from `least` on.
export function byRoad({ coords, starts, kinds }, x, z, least = 1) {
  let best = null, far = Infinity;
  for (let i = 0; i < kinds.length; i++) if (kinds[i] >= least) for (let k = starts[i] + 1; k < starts[i + 1]; k++) {
    const [ax, az, bx, bz] = [coords[k * 2 - 2], coords[k * 2 - 1], coords[k * 2], coords[k * 2 + 1]], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(px - x, pz - z);
    if (d < far) { far = d; best = { x: px, z: pz, dx: dx / Math.sqrt(l2), dz: dz / Math.sqrt(l2), kind: kinds[i], d }; }
  }
  return best;
}

/// Where one stands by a street found by `byRoad`: at its edge, out of the traffic, on the side where no house is; in it when both are built up.
export function edgeOf({ x, z, dx, dz, kind }, { coords, starts }) {
  const off = WIDTH[kind] / 2 + 0.9;
  const built = (px, pz) => { for (let i = 0; i + 1 < starts.length; i++) { let odd = false; if (Math.abs(coords[starts[i] * 2] - px) > 120 || Math.abs(coords[starts[i] * 2 + 1] - pz) > 120) continue;
    for (let a = starts[i], b = starts[i + 1] - 1; a < starts[i + 1]; b = a++) { const ax = coords[a * 2], az = coords[a * 2 + 1], bx = coords[b * 2], bz = coords[b * 2 + 1]; if (az > pz !== bz > pz && px < (bx - ax) * (pz - az) / (bz - az) + ax) odd = !odd; } if (odd) return true; } return false; };
  for (const s of [1, -1]) { const [px, pz] = [x + dz * off * s, z - dx * off * s]; if (!built(px, pz) && !built(px + dz * s, pz - dx * s)) return { x: px, z: pz }; }
  return { x, z };
}

/// The country round the middle of the ground `g` (land.js, ground), once the worker has made it.
export function countryside(land, g, geo, clubs = []) {
  const u = [g.ox + g.cx / g.kx, g.oy - g.cz / g.kz], near = land.near(u, 3), beside = near && near.d < 5000 ? near.name : land.regency(u) || 'Bali';
  const area = { minX: g.cx - 700, maxX: g.cx + 700, minZ: g.cz - 700, maxZ: g.cz + 700 }, inside = ([x, z]) => Math.abs(x - g.cx) < 690 && Math.abs(z - g.cz) < 690;
  const way = byRoad(geo.lanes, g.cx, g.cz), road = way?.d < 600 ? way : { x: g.cx, z: g.cz, dx: 0, dz: -1 }, by = way && road === way ? edgeOf(way, geo.pick) : road, houses = geo.pick.heights.length, busy = Math.min(1, houses / 9000), eye = Math.max(2, land.height(u));
  const places = geo.marks.filter(m => TOLD[m[2]] && inside(m)).sort((a, b) => TOLD[b[2]] * !!b[3] - TOLD[a[2]] * !!a[3]).slice(0, 14)
    .map(([x, z, kind, name], i) => ({ id: 'm' + i, kind: MARKS[kind][0], name: name || MARKS[kind][1], x: +x.toFixed(1), z: +z.toFixed(1), interaction: 'visit', source: 'game', hours: null, shown: ['talk', 'phone', 'map'], haunt: { r: 14, name: 'around here' } }));
  const goal = clubs.find(c => Math.hypot(c.x - g.cx, c.z - g.cz) < 4);            // one came for that very place: to its door
  const lies = horizon(land, u, eye), shore = shoreAt(land, u, geo.sea, g.cx, g.cz);
  const city = {
    id: OPEN, name: beside, short: beside, area, start: goal ? doorstep(goal) : { x: +by.x.toFixed(2), z: +by.z.toFixed(2), yaw: Math.atan2(road.dx, -road.dz) }, land: u[1] < BUKIT ? 'scrub' : 'rice',
    ambiance: { light: 'day', golden: u[0] > 845000 ? 'dawn' : 'golden', tint: [255, 214, 170, 0.02], sound: [...(shore ? ['surf'] : []), 'birds', 'crickets', ...(eye > 700 ? ['wind'] : [])] }, ...(lies ? { horizon: lies } : {}), fauna: [], events: [], ...(shore ? { coast: shore } : {}),
    streets: { traffic: { vehicles: 0.35 + 0.5 * busy, parked: 0.5, people: 0.5 + 0.3 * busy }, disorder: { stallGoods: 0.55, merchandise: 0.2, petrol: 0.5, gatePaving: 0.85, construction: 0.6, furniture: 6, banners: 0.8, litter: 3 }, living: { dogs: 8, sellers: 0.5, stools: 0.5, benches: 0.5, workers: 0.6, walkers: 8, calls: 2 } },
    population: { visitors: 0.1, kin: { warga: 24, keluarga: 16, tetua: 10, warung: 10, toko: 6 } },
    moments: { every: [120, 260], kinds: { reunion: 4, dispute: 2.4, party: 2.4, dancers: 0.4, nomads: 0, creators: 0.3, leavers: 0, brawl: 0 } },
  };
  const sayings = { where: { text: 'What are you looking for? The temple, the market, the road?', suggest: ['Where is the temple?', 'Where is the market?'] }, price: 'Ask at the warung, by the road.', hungry: ['There’s always a warung by the road. Follow the smell of grilled chicken.'], eaten: 'Not yet? Stop at the next warung.', advice: { day: ['Take the small roads. You go slower, you see more.'], golden: ['Go and see the rice fields now, while the light is low.'], evening: ['Go home by the main road, it’s lit.'], dawn: ['Look up at the volcano: at daybreak it has no clouds.'] } };
  return assemble(hosting({ city, places: { places, errands: [], vehicles: {} }, people: { neighbours: [], regulars: [], extras: [], experts: {}, sayings }, scene: { clearings: [], sets: [], spots: [] }, quests: [] }, among(clubs, area)));
}
