// Meta City: Island Story. The game's own page: it opens a town of Bali, draws it, and hands it to the story (story.js).
// Nothing here or below is shared with the MetaCity viewer: this folder stands by itself.
import { Renderer, perspective, lookAt, multiply, frustum } from './renderer.js';
import { getLookProfile } from './look.js';
import { loadCity, LANDS } from './cities.js';
import { among, hosting, settled, worksOf } from './clubs.js'; import { fullness } from './lots.js';
import { Land } from './land.js';
import { countryside, OPEN } from './countryside.js';
import { Journey } from './journey.js';
import { decked } from './brink.js';
import { Making, heightOf, sheerFrom, trafficOf } from './making.js';
import { Shaper, surely } from './steady.js';
import { reserved } from './disorder.js';
import { FRONTS } from './signart.js';
import { SAVE_KEY } from './story-data.js';
import { lengthen } from './coast.js';
import { hire } from './tailor.js';
import { welcome } from './welcome.js';
import { Pace } from './pace.js';
import { tuneIn } from './animals.js';
import { inApp } from './shell.js';
import { wanted, landing } from './landing.js'; import { configure, track } from './analytics.js';

const $ = id => document.getElementById(id);
const canvas = $('view');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const store = {
  get: key => { try { return localStorage.getItem(key); } catch { return null; } },
  set: (key, value) => { try { localStorage.setItem(key, value); } catch { /* private browsing */ } },
};
const CACHE = 'island-90';                            // the same name as in sw.js
const canCache = 'caches' in window && window.isSecureContext;
const PARAMS = new URLSearchParams(location.search);
const DEBUG = PARAMS.get('debug') === '1';
const QUARTERS = { Biaung: { of: 'Sanur', own: true }, Pelabuhan: { of: 'Sanur' } };      // quarters too far to walk to, and the town each belongs to; `own`: on a ground of their own (data/story/), else on the island's

const SHARP = 2;                // beyond two pixels per CSS pixel the gain is hard to see on a phone

function detectTier() {
  const dpr = window.devicePixelRatio || 1;
  const ua = navigator.userAgent || '';
  const shortSide = Math.min(screen.width || window.innerWidth, screen.height || window.innerHeight);
  const mobile = /iphone|ipod|android.*mobile/i.test(ua) || (matchMedia('(pointer: coarse)').matches && shortSide < 680);
  const tablet = !mobile && (/ipad|tablet|android/i.test(ua) || (matchMedia('(pointer: coarse)').matches && shortSide >= 680));
  // quality is backing pixels per CSS pixel. Phones and tablets go up to their own density (3 on an
  // iPhone): held at 2, the picture was enlarged 1.5 times on screen and looked soft. The budget
  // gives resolution back when frames run long, never below half the screen's density.
  // ?q=2 holds one value, to compare on a device.
  const forced = clamp(Number(PARAMS.get('q')) || 0, 0, 3);
  const top = clamp(dpr, 1, mobile || tablet ? 3 : SHARP);
  const sharp = forced ? { antialias: true, minQ: forced, maxQ: forced, initQ: forced }
    : { antialias: true, minQ: clamp(dpr / 2, 1, 1.5), maxQ: top, initQ: mobile || tablet ? top : Math.min(top, 1.5) };       // a computer's screen is large: it begins softer, and gets finer once it is seen to run
  if (mobile) return { name: 'mobile', ...sharp, shadowBroad: 2048, shadowClose: 1024, shadowTexel: 2, planTexel: 2, planCompact: true, canopyReach: 380 };
  if (tablet) return { name: 'tablet', ...sharp, shadowBroad: 3072, shadowClose: 1536, canopyReach: 550 };
  return { name: 'desktop', ...sharp, shadowBroad: 4096, shadowClose: 2048, canopyReach: 950 };
}
const TIER = detectTier();

let renderer = null;
let index = null;
let current = null;            // { city, district, meta, geo, grid }
let dirty = true;
let lost = false;
let traffic = null;
let trafficDirty = false;      // the simulation moved since the last instance-buffer upload
let clock = 0;                 // seconds of animation: water, clouds, leaves and traffic
let touched = performance.now(), drawn = 0;
const still = window.matchMedia('(prefers-reduced-motion: reduce)');
const IDLE = 120000;           // after this long untouched, the town holds still to spare the battery
const SKIES = new Set(['day', 'golden', 'evening']);
let ambiance = 'day';
const stick = { x: 0, y: 0 };
let story = null;              // the game itself (story.js)
let town = null;               // and its town, from data/cities/ (cities.js)
let journey = null;            // from one ground of the island to the next (journey.js)

// ---------------------------------------------------------------------------------- loading

/// The two that make the shapes of a place (worker.js): a town in one, the country in the other, at the same time.
const shaper = () => new Shaper(() => new Worker('js/worker.js'));
// Everything that has to be there is asked for now, side by side, not each when its turn comes: across a telephone's network every turn costs a tenth of a second.
for (const name of ['country', 'cliffs', 'furniture', 'bali', 'hotels', 'shops', 'korea', 'lct', 'gwangan']) surely(`js/${name}.js`).catch(() => {});       // the parts of worker.js, which it can only load one after the other
const townsman = shaper(), countryman = shaper();
const making = new Making();   // the worker that finishes a ground (making.js)
hire();                        // and those that dress people (tailor.js)
setTimeout(tuneIn, 60);        // the sound is opened behind the loading screen: a browser may stand still for seconds while it does
const listed = fetchChecked('data/index.json').then(r => r.json()), told = path => fetchChecked(path).then(r => r.json()).catch(() => null);
const clearances = told('data/clearances.json'), boats = told('data/boats.json'), showcase = told('data/showcase.json'), clubsOf = Promise.all([told('data/clubs.json'), told('data/parkings.json'), told('data/monuments.json')]).then(([a, b, m]) => ({ ...a, monuments: m?.monuments || [], lots: (b?.lots || []).map(l => ({ ...l, full: fullness(l.busy, new Date().getHours()) })) }));       // without the first no real brand, without the second no boat sails
listed.catch(() => {});
const things = import('./models.js'); things.catch(() => {});
const been = new Set();        // the files of the places one went to: the service worker keeps them too (sw.js)

/// The shapes of the district, worked out aside (worker.js). `walk`: how the town's streets are planned; `land`: open country instead of a `buffer`, round a point of the island or round a town (land.js).
const build = (buffer, city, pois, profile, walk, land = null) => (land ? countryman : townsman).ask({ buffer, city, pois, profile, walk, land }, [buffer, land?.town].filter(Boolean));

async function fetchChecked(url) {
  const response = await surely(url);
  if (!response.ok) throw new Error(url + ' ' + response.status);
  return response;
}

function progress(text, share) {
  $('loader').hidden = false;
  $('loader-text').textContent = text;
  $('loader-bar').style.width = Math.round(share * 100) + '%';
  $('loader').style.setProperty('--load', share.toFixed(3));      // the sun comes up with it
}
/// The ground to open: that of a town, or that of a quarter under its town's light.
function groundOf(name) {
  const city = index.cities[0], wanted = [...city.districts.map(d => d.id), ...Object.keys(QUARTERS)].find(t => t.toLowerCase() === (name || '').toLowerCase()) || 'Canggu';
  const quarter = QUARTERS[wanted], home = quarter?.of, district = city.districts.find(d => d.id === (home || wanted));
  return { city, district: home ? { ...district, id: wanted, name: wanted, ground: quarter.own ? 'story/' + wanted : null, home } : district };
}

/// The island, once it is asked for: its map and the tiles of its ground (land.js).
let island = null, island_ = null, given = false;
const theIsland = () => (island ||= Land.open(async path => { been.add(path); return (await fetchChecked(path)).arrayBuffer(); }).then(land => (island_ = land)));

/// Lets a picture go by, as long as one is about.
const breath = () => new Promise(resolve => (document.hidden ? setTimeout(resolve, 0) : requestAnimationFrame(() => setTimeout(resolve, 0))));

/// The sculptures of the monuments among `clubs`, each asked for once (monuments.js).
const carved = new Map(), works = clubs => worksOf(clubs, name => { const path = `assets/monuments/${name}.bin`; if (!carved.has(name)) carved.set(name, fetchChecked(path).then(r => { been.add(path); return r.arrayBuffer(); })); const got = carved.get(name); got.catch(() => carved.delete(name)); return got; });

/// The open country round `u`, a point of the island (land.js, units), in the coordinates of `frame`: all of it, made aside.
async function country(city, u, frame, rest) {
  const land = await theIsland(), ground = await land.ground(u, frame), look = getLookProfile(city.id, null), clubs = settled(await clubsOf, land, frame, await clearances);
  ground.clubs = among(clubs, { minX: ground.cx, maxX: ground.cx, minZ: ground.cz, maxZ: ground.cz }, ground.near);
  ground.works = await works(ground.clubs); const geo = await build(null, city.id, [], look, true, ground); await rest();
  const its = countryside(land, ground, geo, clubs); await rest();
  return raise({ city, district: { id: OPEN, name: its.name, mood: 'beachResort' }, meta: { pois: [] }, look, geo, town: its, frame, land: ground, clubs }, rest);
}
/// Where one left the game: the town, or the country and the point of it.
function lastPlace() {
  try { const { here, towns } = JSON.parse(store.get(SAVE_KEY)), { x, z } = towns[OPEN] || {}; return { here, at: Number.isFinite(x) && Number.isFinite(z) ? [x, z] : null }; } catch { return {}; }
}
async function roam(city, u) {
  progress('Loading Bali…', 0.15);
  const land = await theIsland(), made = await country(city, u, land.frame(u.map(Math.round)), () => { progress('Building the landscape…', 0.6); return shown(); });
  lay(made);
}
/// Lets the bar paint.
const shown = () => new Promise(resolve => setTimeout(resolve, 30));

/// A town, and the country round it as far as one sees. `frame`: the one its places are written down in; `tell(share)`: how far it has got; `arriving`: whether one will
/// find oneself in the middle of it, and not come in by the road.
async function village(city, district, rest, tell = () => {}, arriving = true) {
  const bare = district.ground === null, files = bare ? [] : [`data/${district.ground || district.id}.bin`, `data/${district.ground || district.id}.json`];       // bare: all its houses and streets are the island's
  const meta_ = bare ? { pois: [] } : fetchChecked(files[1]).then(r => r.json()), frameOf = async anchor => { const land = await theIsland(); return land.frame(land.at(...anchor), anchor[0]); }; let clubs = [];
  const [buffer, meta, its, land] = await Promise.all([
    bare ? null : fetchChecked(files[0]).then(r => r.arrayBuffer()),
    meta_,
    loadCity(district.id, path => fetchChecked(path).then(r => r.json()), async parts => { clubs = settled(await clubsOf, await theIsland(), await frameOf((await meta_).anchor || parts.city.anchor), await clearances); return hosting(parts, among(clubs, parts.city.area)); }),
    theIsland(),
  ]);
  tell(0.4);
  if (arriving) welcome(its, store.get, TIER.name === 'mobile', !story);        // whom one will see first, and what
  things.then(({ Stage }) => Stage.ahead(renderer, its.scene)).catch(() => {});
  const anchor = meta.anchor || its.anchor, frame = land.frame(land.at(...anchor), anchor[0]), look = getLookProfile(city.id, district.id), round = { ...await land.around(frame, its.area), ...(bare ? { level: true, laid: its.laid } : { town: buffer.slice(0) }) };
  const own = among(clubs, its.area); round.clubs = among(clubs, its.area, round.near).filter(c => !own.includes(c)); if (bare) round.clubs = own;
  [round.works, its.works] = await Promise.all([works(round.clubs), bare ? null : works(own)]);
  const plan = { plan: its.plan, keep: reserved(its), fronts: FRONTS, area: its.area, land: its.land, levels: its.scene.levels, lawns: its.scene.lawns, clubs: own, works: its.works };
  if (its.coast?.line) its.coast = { ...its.coast, line: lengthen(its.coast.line, round.coast, frame.to, round.cz - round.hd - round.far - 200, round.cz + round.hd + round.far + 200) };       // its measured shore, and that of the country on both sides
  const [geo, country] = bare ? [await build(null, city.id, [], look, plan, round), null] : await Promise.all([build(buffer, city.id, meta.pois, look, plan), build(null, city.id, [], getLookProfile(city.id, null), true, round)]);
  if (bare) { const { minX, maxX, minZ, maxZ } = its.area; geo.sunlit = { ...geo.bounds, minX: minX - 350, maxX: maxX + 350, minZ: minZ - 350, maxZ: maxZ + 350 }; }
  tell(0.75); await rest();
  const made = await raise({ city, district, meta, look, geo, round: country, town: its, frame, clubs, land: { cx: round.cx, cz: round.cz, hw: round.hw, hd: round.hd, near: round.near, far: round.far, town: district.id } }, rest);
  files.forEach(name => been.add(name));
  return made;
}
async function open(city, district) {
  progress('Loading ' + district.name + '…', 0.15);
  lay(await village(city, district, shown, share => progress('Building ' + district.name + '…', share)));
}

/// Finishes what the worker made of a place (making.js) and takes it to the graphics card, aside: what is in view stays
/// there until `lay`. `made`: { city, district, meta, look, geo, town, … }.
async function raise(made, rest) {
  const { city, district, meta, town } = made, { scene, streets } = town, its = { city: city.id, district: district.id, pois: meta.pois, density: streets.traffic, area: town.area };
  const geo = made.geo = await making.finish(made.geo, { area: town.area, rules: streets.disorder, living: streets.living, keep: reserved(town), beach: town.beach, rows: scene.rows, lines: scene.lines, plan: town.plan, coast: town.coast, traffic: its }, made.round); made.round = null;
  await rest();
  scene.props.push(...geo.rows);
  Object.assign(made, { ground: heightOf(geo), sheer: sheerFrom(geo.terrain), grid: makeGrid(geo.pick), own: {}, light: { fields: LANDS[town.land], low: town.ambiance.golden, ridge: town.horizon && new Float32Array(town.horizon.flat()) } });
  decked(made, scene.props, geo.ledges);
  renderer.aside(made.own, () => { renderer.load(geo, district.mood, city.id, district.id); Object.assign(renderer.scene, made.light); });
  await rest();
  made.traffic = trafficOf(geo, its, made.ground);
  for (const [i, spot] of geo.parked) Object.assign(made.traffic.items[i], spot ? { spot } : { gone: true });
  standing(made, () => made.traffic.pull((x, z) => buildingAt(x, z) >= 0));
  made.traffic.fill(null, trafficBudget);
  renderer.aside(made.own, () => renderer.setTraffic(made.traffic));
  return made;
}

/// In view, and underfoot.
function lay(made) {
  renderer.take(made.own); made.own = null;
  ({ traffic, town } = made);
  current = made;
  touched = performance.now(); dirty = trafficDirty = true;
}

/// Runs `fn` as though the page stood on the ground `made` already.
function standing(made, fn) {
  const was = { current, traffic, town };
  ({ traffic, town } = made); current = made;
  try { return renderer.aside(made.own, fn); } finally { ({ current, traffic, town } = was); }
}

/// Where `to` leads: a town ({ town: its id }), a point of the island ({ at: units }), or a place of this ground ([x, z]), made aside
/// with the story's part in it.
const FAR = 12000;                                        // metres from the origin a ground counts from: past that it takes another, for the numbers of a graphics card are short
async function prepare(to, arriving = true) {
  const { city, frame } = current; let made;
  if (to.town) made = await village(city, groundOf(to.town).district, breath, undefined, arriving);
  else { const here = Array.isArray(to), u = (here ? frame.from(...to) : to.at).map(Math.round); made = await country(city, u, here && Math.hypot(...to) < FAR ? frame : (await theIsland()).frame(u), breath); }
  made.next = await story.ahead(made.town, fn => standing(made, fn), breath);
  return made;
}
/// The address of the page says where one is, for when it is opened again.
function address() {
  const to = new URL(location.href); to.searchParams.delete('at'); to.searchParams.set('town', current.district.id); to.hash = '';
  if (to.href !== location.href) history.replaceState(null, '', to.href);
}

/// What the journey across the island asks of the page (journey.js).
const page = {
  async make(to) { const made = await prepare(to, false); return { ground: made.land, whole: made }; },
  swap({ whole }) {
    const from = story.part(whole.town, whole.frame === current.frame ? null : (x, z) => whole.frame.to(current.frame.from(x, z)));
    veil();
    lay(whole);
    story.move(whole.next, from); whole.next = null;
    address();
  },
  drop({ whole }) { renderer.discard(whole.own); },
  near(x, z) { const u = current.frame.from(x, z), t = island_.townBy(u); return t && { town: t.id, d: t.d }; },
};

/// The last picture stays over the view and melts away.
function veil() {
  const over = $('story-melt'), ctx = over.getContext('2d');
  over.width = canvas.width; over.height = canvas.height;
  draw();                                                   // a picture can only be copied right after it was drawn
  ctx.drawImage(canvas, 0, 0);
  over.style.transition = 'none'; over.style.opacity = 1; over.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => { over.style.transition = 'opacity 420ms linear'; over.style.opacity = 0; }));
  clearTimeout(veil.timer); veil.timer = setTimeout(() => { over.hidden = true; over.width = over.height = 1; }, 900);
}

// ---------------------------------------------------------------------------------- geometry queries

function ringOf(pick, i) {
  return [pick.starts[i], pick.starts[i + 1]];
}

function makeGrid(pick) {
  const cells = new Map(), size = 50, boxes = pick.boxes = new Float64Array(pick.heights.length * 4).fill(NaN);        // round each building, so that most are ruled out at a glance
  for (let i = 0; i < pick.heights.length; i++) {
    const [a, b] = ringOf(pick, i);
    if (b - a < 3) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = a; k < b; k++) {
      x0 = Math.min(x0, pick.coords[k * 2]); x1 = Math.max(x1, pick.coords[k * 2]);
      z0 = Math.min(z0, pick.coords[k * 2 + 1]); z1 = Math.max(z1, pick.coords[k * 2 + 1]);
    }
    boxes.set([x0, z0, x1, z1], i * 4);
    for (let cx = Math.floor(x0 / size); cx <= Math.floor(x1 / size); cx++) {
      for (let cz = Math.floor(z0 / size); cz <= Math.floor(z1 / size); cz++) {
        const key = cx * 100000 + cz;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(i);
      }
    }
  }
  return { size, cells };
}

function insideRing(x, z, pick, i) {
  const q = pick.boxes, k4 = i * 4; if (q && (x < q[k4] || x > q[k4 + 2] || z < q[k4 + 1] || z > q[k4 + 3])) return false;
  const [a, b] = ringOf(pick, i), c = pick.coords;
  let inside = false;
  for (let k = a, j = b - 1; k < b; j = k++) {
    if ((c[k * 2 + 1] > z) !== (c[j * 2 + 1] > z) &&
        x < (c[j * 2] - c[k * 2]) * (z - c[k * 2 + 1]) / (c[j * 2 + 1] - c[k * 2 + 1]) + c[k * 2]) inside = !inside;
  }
  return inside;
}

function buildingAt(x, z) {
  if (!current) return -1;
  const { grid, geo } = current;
  const list = grid.cells.get(Math.floor(x / grid.size) * 100000 + Math.floor(z / grid.size)) || [];
  return list.find(i => insideRing(x, z, geo.pick, i)) ?? -1;
}

/// Where building `i` really ends: its ridge, read off the vertices that are drawn. `pick.heights` stops at the
/// eaves, so a drone or a camera held to it could sit inside a roof, where the culled back faces make the roof vanish.
/// Worked out the first time a building is asked about, then kept.
function topOf(i) {
  const { geo } = current, pick = geo.pick;
  const tops = pick.tops || (pick.tops = new Float32Array(pick.heights.length).fill(NaN));
  if (tops[i] === tops[i]) return tops[i];
  let top = pick.bases[i] + pick.heights[i];
  const chunk = geo.chunks[pick.ranges[i * 3]];
  if (chunk && pick.heights[i] > 0) {                       // a walled yard has no height: it stays open
    const view = chunk.view || (chunk.view = new DataView(chunk.vertices)), from = pick.ranges[i * 3 + 1], to = from + pick.ranges[i * 3 + 2];
    for (let k = from; k < to; k++) top = Math.max(top, view.getUint16(chunk.indices[k] * 24 + 2, true) * chunk.scale[1] + chunk.origin[1]);
  }
  return tops[i] = top;
}
/// The shop open to the street that (x, z) is in, or null.
const roomAt = (x, z) => current.geo.pavements?.room(x, z) || null;

/// Is the point (x, y, z) inside a building's volume?
function insideVolume(x, y, z) {
  const room = roomAt(x, z);
  if (room && y < room.base + room.at[6] - 0.15) return false;
  const { grid, geo } = current, { bases } = geo.pick;
  for (const i of grid.cells.get(Math.floor(x / grid.size) * 100000 + Math.floor(z / grid.size)) || []) {
    if (insideRing(x, z, geo.pick, i) && y < topOf(i) && y > Math.min(bases[i], current.ground(x, z)) - 1) return true;       // on a slope, its walls go down to the ground
  }
  return false;
}

/// Calls visit(coords, from, to) for each building outline within r metres of (x, z).
function eachRing(x, z, r, visit) {
  const { grid, geo } = current, seen = new Set();
  for (let cx = Math.floor((x - r) / grid.size); cx <= Math.floor((x + r) / grid.size); cx++) {
    for (let cz = Math.floor((z - r) / grid.size); cz <= Math.floor((z + r) / grid.size); cz++) {
      for (const i of grid.cells.get(cx * 100000 + cz) || []) {
        if (seen.has(i)) continue;
        seen.add(i);
        visit(geo.pick.coords, geo.pick.starts[i], geo.pick.starts[i + 1], i);
      }
    }
  }
}

function labelOccluded(eye, label, dist) {
  if (!current?.grid || dist < 35) return false;
  const { grid, geo: { pick } } = current;
  const dx = (label.x - eye[0]) / dist, dy = (label.y - 4 - eye[1]) / dist, dz = (label.z - eye[2]) / dist;
  const maxT = dist - 18;
  const step = grid.size * 0.7;
  const seen = new Set();
  for (let s = 8; s < maxT; s += step) {
    const key = Math.floor((eye[0] + dx * s) / grid.size) * 100000 + Math.floor((eye[2] + dz * s) / grid.size);
    const list = grid.cells.get(key);
    if (!list) continue;
    for (let idx = 0; idx < list.length; idx++) {
      const i = list[idx];
      if (seen.has(i)) continue;
      seen.add(i);
      const a = pick.starts[i], b = pick.starts[i + 1], h = pick.heights[i], base = pick.bases[i];
      if (b - a < 3 || h <= 0) continue;
      for (let k = a, j = b - 1; k < b; j = k++) {
        const px = pick.coords[j * 2], pz = pick.coords[j * 2 + 1];
        const ex = pick.coords[k * 2] - px, ez = pick.coords[k * 2 + 1] - pz;
        const det = dx * ez - dz * ex;
        if (Math.abs(det) < 1e-8) continue;
        const t = ((px - eye[0]) * ez - (pz - eye[2]) * ex) / det;
        if (t <= 4 || t >= maxT) continue;
        const u = ((px - eye[0]) * dz - (pz - eye[2]) * dx) / det;
        if (u < 0 || u > 1) continue;
        const y = eye[1] + dy * t;
        if (y >= base - 2 && y <= base + h) return true;
      }
    }
  }
  return false;
}

/// What the game (story.js) may ask of its page. It draws on a canvas of its own; the camera it works out is read back by matrices().
const storyWorld = {
  canvas, store, stick,
  ground: (x, z) => current.ground(x, z),
  get clock() { return clock; },                              // the seconds the water goes by
  get deck() { return current.deck; },                        // (x, z): whether one stands on planks out over the edge; undefined without any (brink.js)
  get sheer() { return current.sheer; },                      // (x, z): whether that is a cliff, where nobody can stand; null without any (cliffs.js)
  get bounds() { return current.geo.bounds; },
  solid: (x, z) => buildingAt(x, z) >= 0 && !roomAt(x, z),
  /// Whether a building stands between (x, z), at the height of a head, and the sun.
  shaded(x, z, sun) {
    const flat = Math.hypot(sun[0], sun[2]), y = current.ground(x, z) + 1.5; if (flat < 1e-4 || !current?.grid) return false; const dx = sun[0] / flat, dz = sun[2] / flat, up = sun[1] / flat, far = Math.min(26, 13 / up); let dark = false;
    eachRing(x + dx * far / 2, z + dz * far / 2, far / 2 + 1, (c, from, to, i) => { if (dark || to - from < 3) return; const top = topOf(i); if (top <= y) return;
      for (let k = from, j = to - 1; k < to; j = k++) { const px = c[j * 2], pz = c[j * 2 + 1], ex = c[k * 2] - px, ez = c[k * 2 + 1] - pz, det = dx * ez - dz * ex; if (Math.abs(det) < 1e-8) continue; const t = ((px - x) * ez - (pz - z) * ex) / det, u = ((px - x) * dz - (pz - z) * dx) / det; if (t > 0 && t < far && u >= 0 && u <= 1 && y + t * up < top) { dark = true; return; } } });
    return dark;
  },
  room: (x, z) => roomAt(x, z),                               // the open shop there, or null (shops.js)
  /// How high the edge of a roof hangs here, metres in the world; Infinity where none does (bali.js: it reaches 0.8 m past its walls, a little lower than their top).
  eaves(x, z) { let low = Infinity; for (let k = 0; k < 8; k++) { const i = buildingAt(x + Math.cos(k * Math.PI / 4), z + Math.sin(k * Math.PI / 4)); if (i >= 0) { const { heights, bases } = current.geo.pick; low = Math.min(low, bases[i] + Math.max(2.5, heights[i] * 0.68) - 0.8); } } return low; },
  inside: insideVolume,
  eachRing,
  occluded: (eye, x, y, z) => labelOccluded(eye, { x, y: y + 4, z }, Math.hypot(x - eye[0], z - eye[2])),
  redraw: () => { dirty = true; },
  get frame() { return current.frame; },                      // from here to the points of the island and back (land.js)
  get island() { return island_; },
  get lots() { return current.geo.lots || []; },              // the car parks of this ground: their bays, their barriers, their rates (lots.js)
  get clubs() { return current.clubs || []; },                // the great places of the whole island, in this ground's coordinates (clubs.js)
  get asked() { return given; },                              // whether the address says where in the country to begin
  prepare: to => prepare(to),
  arrive(made) { given = made.land && !made.land.town; lay(made); story.move(made.next); made.next = null; address(); },       // from far: nothing goes along but what the save says
  get water() { return current.geo.water; },
  get land() { return current.geo.land; },                    // fields, woods, beaches: outlines for the map (chart.js)
  sea: (x, z) => seaAt(x, z),
  ambiance: setAmbiance,
  renderer: () => renderer,
  get traffic() { return traffic; },
  get trees() { return current.geo.trees; },                  // every plant of the district, seven numbers each (worker.js)
  get boards() { return current.geo.boards; },                // the signs, lists and full shelves of the shops (shops.js, signboards.js)
  get rooms() { return current.geo.rooms || []; },            // the shops one may walk into
  roomAt: (x, z) => roomAt(x, z),                             // the one whose floor one stands on, or null
  get wares() { return current.geo.wares; },                  // what lies about in the streets, by name (disorder.js)
  get street() { return current.geo.street; },                // who may be where in the streets, and where a scooter may pull in (streetlife.js)
  get worn() { return current.geo.worn; },                    // the ground worn bare by feet: [x, z, wide, deep]
  get things() { return current.geo.props; },                 // the small things of Bali by name (bali.js)
  get streets() { return { lanes: current.geo.lanes, pick: current.geo.pick, floors: current.geo.floors, solid: (x, z) => buildingAt(x, z) >= 0, sown: current.geo.sown, pavements: current.geo.pavements }; },       // centre lines, houses and their raised floors, for the surface of the streets (roads.js)
  get shore() { return current.geo; },                        // its coast and its ponds, as making.js surveyed them
  get pools() { return current.geo.pools; },                  // the pools behind the houses, seven numbers each (bali.js)
  get posts() { return current.geo.posts; },                  // the lines on the ground nobody walks through, four numbers each
  get blooms() { return current.geo.props?.bloom; },
  get rock() { return current.geo.rock; },
  get walls() { return current.geo.props?.wall; },            // the yards' low walls, as the worker laid them (bali.js)
  stir: () => { trafficDirty = true; dirty = true; },
  /// The walled temple grounds, as rings of [x, z]: the only outlines without a height.
  yards() {
    const { heights, starts, coords } = current.geo.pick, out = [];
    for (let i = 0; i < heights.length; i++) if (!(heights[i] > 0)) out.push(Array.from({ length: starts[i + 1] - starts[i] }, (_, k) => [coords[(starts[i] + k) * 2], coords[(starts[i] + k) * 2 + 1]]));
    return out;
  },
  get box() { return box; },                                  // how large the picture is on the page, without asking the page
  wide: () => box.w >= box.h,     // as matrices() picks the lens
};

/// Is (x, z) in the sea? The district's water rings, filled the even-odd way.
function seaAt(x, z) {
  const { points, rings } = current.geo.water;
  let inside = false;
  for (let r = 0; r < rings.length; r++) {
    for (let k = rings[r], e = r + 1 < rings.length ? rings[r + 1] : points.length / 2, j = e - 1; k < e; j = k++) {
      const xi = points[k * 2], zi = points[k * 2 + 1], xj = points[j * 2], zj = points[j * 2 + 1];
      if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
    }
  }
  return inside;
}
/// Hands the view to the game.
async function start(asked) {
  const fade = $('story-fade');
  try {
    const { Story } = await asked;
    Object.assign(storyWorld, { clearances: await clearances, boats: await boats, showcase: await showcase });
    story = new Story(storyWorld, town);
    journey = new Journey(page, story);
    dirty = true;
    progress('Everyone is on their way…', 0.9);
    await story.entire();                                     // behind the loader: the game opens on a place that is all there
    fade.hidden = false; void fade.offsetHeight; fade.classList.add('active');
    $('loader').hidden = true;
  } finally {
    fade.classList.remove('active');
    setTimeout(() => { fade.hidden = true; }, 320);
  }
}

// ---------------------------------------------------------------------------------- frames

function matrices() {
  const { eye, target, up, near = 0.4, fov: own } = story.pose, aspect = box.w / Math.max(1, box.h), fov = own || (aspect < 1 ? 64 : 60) * Math.PI / 180;       // `own`: a lens somebody chose (studio.js)
  return { viewProj: multiply(perspective(fov, aspect, near || 0.4, 6000), lookAt(eye, target, up)), eye, fov };
}

const pace = new Pace(TIER);     // how fine it is drawn: the resolution, the shadows (2 full, 1 close/fast, 0 off), the traffic (pace.js)
let { q: quality, shadow: shadowLevel, traffic: trafficBudget } = pace.now;
const paced = () => { ({ q: quality, shadow: shadowLevel, traffic: trafficBudget } = pace.now); };
let last = performance.now(), fpsSmooth = 60;
let cadence = 1000 / 60, busy = false;              // what the screen allows, and whether we just drew
// how large the picture is on the page: told when it changes, for to ask is to have the whole page laid out again, every frame
const box = { w: canvas.clientWidth, h: canvas.clientHeight }, measure = () => { box.w = canvas.clientWidth; box.h = canvas.clientHeight; dirty = true; };
new ResizeObserver(measure).observe(canvas);
let lastPlanes = null;
const debugEl = DEBUG ? (() => { const el = document.createElement('div'); el.id = 'debug-hud'; document.body.append(el); return el; })() : null;

function resize() {
  const q = quality * (story ? story.drunk.coarse : 1);           // a blurred picture needs fewer points, which pays for the blur
  const w = Math.round(box.w * q), h = Math.round(box.h * q);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    dirty = true;
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = now - last;
  last = now;
  // the pace of the screen itself, read on the frames that follow one where nothing was drawn
  if (!busy && elapsed > 4 && elapsed < 100) cadence = Math.min(34, cadence + (elapsed - cadence) * 0.1);
  busy = false;
  if (!story || lost || document.hidden || renderer.gl.isContextLost()) return;       // a frame may come before the word that the 3D is gone
  const played = story.step(Math.min(0.05, elapsed / 1000), now), moving = !!played && played !== 'alive', fast = moving || pointers.size > 0;
  if (played) touched = now;
  journey?.step(now, current.land);
  resize();
  const alive = !still.matches && now - touched < IDLE;
  if (!moving && !dirty && !(alive && now - drawn >= 31)) return;
  const workStart = performance.now(), step = alive ? Math.min(0.1, (now - drawn) / 1000) : 0;
  if (step) {
    clock += step;
    traffic.step(step, lastPlanes, trafficBudget);
    trafficDirty = true;
  }
  drawn = now;
  busy = true;
  dirty = false;
  draw(fast);
  if (elapsed > 0 && elapsed < 250) fpsSmooth = fpsSmooth * 0.85 + (1000 / elapsed) * 0.15;
  if (pace.frame(now / 1000, elapsed, performance.now() - workStart, moving, cadence)) { paced(); dirty = true; }
  if (debugEl) {
    const st = renderer.stats;
    debugEl.textContent = `${TIER.name} q=${quality.toFixed(2)}/${window.devicePixelRatio || 1} ${canvas.width}×${canvas.height} sh=${shadowLevel} tr=${trafficBudget.toFixed(2)}\n` +
      `${Math.round(fpsSmooth)} fps | ${st.draws} draws | ${Math.round(st.tris / 1000)}k tris`;
  }
}

function draw(fast = false) {
  const { viewProj, eye } = matrices(), planes = frustum(viewProj);
  lastPlanes = planes;
  const near = shadowLevel < 1 ? null : { x: story.x, y: current.ground(story.x, story.z), z: story.z, radius: 170 };       // the shadows are sharp round the player
  traffic.eye = eye;                            // what is close by is drawn in detail
  if (trafficDirty || Math.hypot(...eye.map((v, k) => v - traffic.filledAt[k])) > 20) {
    traffic.fill(planes, trafficBudget);
    renderer.setTraffic(traffic);
    trafficDirty = false;
  }
  const atmo = current.look?.atmosphere;
  renderer.draw({
    viewProj, planes, eye, focus: fast ? undefined : near, shadowMode: fast ? Math.min(shadowLevel, 1) : shadowLevel, time: clock, people: true,
    fogStart: 150 * (atmo?.fogStart ?? 1), fogRange: 800 * (atmo?.fogRange ?? 1), highlight: null, drone: null,
  });
  story.paint(viewProj, eye);
}

// ---------------------------------------------------------------------------------- touch, mouse, stick

const pointers = new Map();
for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) window.addEventListener(type, () => { touched = performance.now(); }, { passive: true, capture: true });

canvas.addEventListener('pointerdown', event => {
  if (!story) return;
  canvas.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
});
canvas.addEventListener('pointermove', event => {
  const point = pointers.get(event.pointerId);
  if (!point || !story) return;
  const dx = event.clientX - point.x, dy = event.clientY - point.y, [a, b] = [...pointers.values()], before = b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  point.x = event.clientX; point.y = event.clientY;
  if (pointers.size === 1) story.drag(dx, dy);
  else if (pointers.size === 2) { const after = Math.hypot(a.x - b.x, a.y - b.y); if (before > 10 && after > 10) story.zoom(before / after); }
  dirty = true;
});
for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, event => pointers.delete(event.pointerId));
canvas.addEventListener('contextmenu', event => event.preventDefault());
canvas.addEventListener('wheel', event => { event.preventDefault(); story?.zoom(Math.exp(event.deltaY * 0.0012)); dirty = true; }, { passive: false });
document.addEventListener('gesturestart', event => event.preventDefault());   // Safari page zoom

// the thumbstick: a disc whose knob follows the finger and springs back
{
  const pad = $('stick-left'), knob = pad.querySelector('i'), value = stick;
  let held = null;
  const move = event => {
    const box = pad.getBoundingClientRect(), reach = box.width * 0.36, x = (event.clientX - box.left - box.width / 2) / reach, y = (event.clientY - box.top - box.height / 2) / reach, far = Math.max(1, Math.hypot(x, y));
    value.x = x / far;
    value.y = y / far;
    knob.style.transform = `translate(${value.x * reach}px, ${value.y * reach}px)`;
  };
  const drop = () => { held = null; value.x = value.y = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerdown', event => { event.preventDefault(); held = event.pointerId; pad.setPointerCapture(held); move(event); });
  pad.addEventListener('pointermove', event => { if (event.pointerId === held) move(event); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(type, event => { if (event.pointerId === held) drop(); });
  pad.addEventListener('contextmenu', event => event.preventDefault());
}

canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  lost = true;
  pace.lighter(); paced();                            // short of memory, one gets the lighter picture
});
canvas.addEventListener('webglcontextrestored', () => {
  renderer.init();
  lost = false;
  if (current) {
    renderer.load(current.geo, current.district.mood, current.city.id, current.district.id);
    Object.assign(renderer.scene, current.light); renderer.setAmbiance(ambiance);
    renderer.setTraffic(traffic);
  }
  dirty = true;
});
document.addEventListener('visibilitychange', () => { dirty = true; last = touched = performance.now(); });
window.addEventListener('resize', measure);

/// The sky the town is seen under: 'day', 'golden' or 'evening'.
function setAmbiance(name) {
  ambiance = SKIES.has(name) ? name : 'day';
  renderer?.setAmbiance(ambiance);
  dirty = true;
}

// ---------------------------------------------------------------------------------- start

if (inApp()) document.body.classList.add('in-app');       // in the app of its own (shell.js)
/// Opens the game anew if this one is not the latest: while it is still loading, or as one comes back to it, never under one's feet.
/// Once for each version, should the network hold on to the old one.
async function renew() {
  try {
    const { version } = await (await fetch('files.json', { cache: 'no-cache' })).json(), before = 'mc-story-renewed';
    if (!version || version === CACHE || sessionStorage.getItem(before) === version || (story && performance.now() - back > 4000)) return;
    sessionStorage.setItem(before, version);
    story?.save(); location.reload();
  } catch { /* no network, or no room for a word: one plays on */ }
}
let left = 0, back = 0;        // when the page was last put aside, and last seen again
document.addEventListener('visibilitychange', () => { if (document.hidden) left = performance.now(); else { back = performance.now(); if (left && back - left > 60000) renew(); } });
if ('serviceWorker' in navigator && canCache) {
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!story) renew(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => reg.update?.().catch(() => {})).catch(error => console.warn('offline mode unavailable', error));
}

const SEEN = 'mc-island-played', seen = () => { try { return sessionStorage.getItem(SEEN) === '1'; } catch { return false; } };
window.addEventListener('island:quest', () => track('first-quest')); window.addEventListener('island:photo', () => track('photo-export'));
const greeted = told('config.json').catch(() => ({})).then(async read => {
  const config = read || {}, show = await showcase; configure(config);
  if (show && wanted(PARAMS, { app: inApp(), played: seen() })) { await landing({ config, show, saved: !!store.get(SAVE_KEY), track }); try { sessionStorage.setItem(SEEN, '1'); } catch { /* it is shown again */ } }
}).catch(error => console.warn('landing', error));

(async () => {
  const again = (error, wait) => new Promise(go => setTimeout(go, wait)).then(() => import('./story.js'));
  const asked = import('./story.js').catch(e => again(e, 500)).catch(e => again(e, 1500)).catch(e => again(e, 4000));               // its hundred modules come while the town is built; one refused, they are asked for again
  asked.catch(() => {});
  try {
    renderer = new Renderer(canvas, TIER);
  } catch (error) {
    console.error(error);
    progress(error.message === 'webgl2' ? 'This browser cannot show 3D (WebGL 2 needed: iOS 15 or later).'
                                        : 'The 3D could not start: ' + error.message, 0);
    return;
  }
  requestAnimationFrame(frame);
  try {
    index = await listed;
    const at = (PARAMS.get('at') || '').split(',').map(Number);
    const left = lastPlace(), want = PARAMS.get('town') || left.here;
    if (at.length === 2 && at.every(Number.isFinite)) { given = true; await roam(index.cities[0], (await theIsland()).at(...at)); }
    else if (want === OPEN && left.at) await roam(index.cities[0], left.at);
    else { const { city, district } = groundOf(want); await open(city, district); }
    await greeted;                                            // the page one lands on, while the town is made ready behind it
    await start(asked);
    setTimeout(() => track('5-min'), 300000);
    if ('serviceWorker' in navigator && canCache) navigator.serviceWorker.ready.then(({ active }) => active.postMessage({ settled: [...been] })).catch(() => {});       // and now for the rest, to play without a network
  } catch (error) {
    console.error(error);
    progress('The game could not be loaded. Check the connection and open the page again.', 0);
  }
})();

// for checking the game from the console, and its tests
window.metacity = {
  get state() { return { district: current?.district.id, quality, ambiance }; },
  advance(seconds = 1) { clock += seconds; traffic.step(seconds); renderer.setTraffic(traffic); draw(); },
  redraw() { dirty = true; },
  setAmbiance,
};
