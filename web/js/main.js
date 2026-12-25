// The viewer: loading districts, the four camera modes, touch gestures, labels and panels.
import { Renderer, perspective, lookAt, multiply, invert, frustum } from './renderer.js';
import { Traffic, KINDS, FLOATS } from './traffic.js';
import { Drone, dronePose, PAINTS } from './drone.js';
import { getLookProfile } from './look.js';
import { track, startAnalytics } from './analytics.js';
import { loadPartners as loadPartnerConfig, getPartner, buildUrl, trackImpression } from './partners.js';

const $ = id => document.getElementById(id);
const canvas = $('view');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const store = {
  get: key => { try { return localStorage.getItem(key); } catch { return null; } },
  set: (key, value) => { try { localStorage.setItem(key, value); } catch { /* private browsing */ } },
};
const plain = text => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const number = n => n.toLocaleString('fr-FR');
const CACHE = 'metacity-web-58';                      // the same name as in sw.js
const canCache = 'caches' in window && window.isSecureContext;
const districtFiles = ({ id, ground = id }) => [`data/${ground}.bin`, `data/${ground}.json`];
const PARAMS = new URLSearchParams(location.search);
const DEBUG = PARAMS.get('debug') === '1';
const GOLDEN_PARAM = PARAMS.get('golden') === '1';
const EMBED = PARAMS.get('embed') === '1';
const STORY = PARAMS.get('story') === '1' && !EMBED;      // Island Story: a walk through a Bali town (js/story.js)
const STORY_TOWNS = ['Canggu', 'Seminyak', 'Kuta', 'Uluwatu', 'Sanur'];     // the Bali districts that have an Island Story
const STORY_QUARTERS = { Biaung: 'Sanur' };     // quarters too far to walk to, and the town each belongs to: a ground of their own (data/story/), no district of the viewer
const TOWN = [...STORY_TOWNS, ...Object.keys(STORY_QUARTERS)].find(t => t.toLowerCase() === (PARAMS.get('town') || '').toLowerCase()) || 'Canggu';   // ?story=1&town=Kuta
if (STORY) document.body.classList.add('story');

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
    : { antialias: true, minQ: clamp(dpr / 2, 1, 1.5), maxQ: top, initQ: top };
  if (mobile) return { name: 'mobile', ...sharp, shadowBroad: 2048, shadowClose: 1024, shadowTexel: 2, planTexel: 2, planCompact: true, canopyReach: 380 };
  if (tablet) return { name: 'tablet', ...sharp, shadowBroad: 3072, shadowClose: 1536, canopyReach: 550 };
  return { name: 'desktop', ...sharp, shadowBroad: 4096, shadowClose: 2048, canopyReach: 950 };
}
const TIER = detectTier();

let renderer = null;
let index = null;
let current = null;            // { city, district, meta, geo, grid }
let mode = 'overview';
let dirty = true;
let selected = -1;             // building index
let openPlace = null;
let lost = false, own = null;             // `own`: what the scene of a story town has besides the district's, given again with a new 3D context
let loadToken = 0;
let traffic = null;
let trafficDirty = false;      // the simulation moved since the last instance-buffer upload
let clock = 0;                 // seconds of animation: water, clouds, leaves and traffic
let touched = performance.now(), drawn = 0;
const still = window.matchMedia('(prefers-reduced-motion: reduce)');
const IDLE = 120000;           // after this long untouched, the city holds still to spare the battery

const orbit = { x: 0, y: 0, z: 0, dist: 700, azimuth: 0.45, elevation: 0.66 };
const street = { x: 0, z: 0, yaw: 0, pitch: 0.12 };
const spin = { azimuth: 0, elevation: 0 };
let flight = null;
let modeBlend = null;          // smooth camera transition between modes
const AMBIANCES = { day: 'jour', golden: 'doré', evening: 'soir' };
let ambiance = GOLDEN_PARAM ? 'golden' : PARAMS.get('evening') === '1' ? 'evening' : 'day';
let goldenHour = ambiance === 'golden';
let walking = null;            // { x, z } or 'forward'
const drone = new Drone();
let piloting = false;          // the visitor holds the controls; otherwise the drone tours by itself
let view = 'chase';            // 'cockpit' is written too (drone.js): no button offers it for now
const look = { yaw: 0, pitch: 0, zoom: 1 };      // turning one's head, in the drone
const keys = new Set();
const sticks = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } };
let hintTimer = 0, readAt = 0;
let story = null;              // the Island Story mode, loaded only with ?story=1
let town = null;               // and its town, from data/cities/ (cities.js)

// ---------------------------------------------------------------------------------- loading

const worker = new Worker('js/worker.js');
const pending = new Map();
worker.onmessage = event => {
  const { id, district, error } = event.data;
  const job = pending.get(id);
  pending.delete(id);
  if (job) error ? job.reject(new Error(error)) : job.resolve(district);
};

function build(buffer, city, pois, profile, walk = false) {
  return new Promise((resolve, reject) => {
    const id = ++loadToken;
    pending.set(id, { resolve, reject });
    worker.postMessage({ id, buffer, city, pois, profile, walk }, [buffer]);
  });
}

/// Height of the ground at (x, z) from the district's grid (the worker's groundFrom); flat without one.
function groundFrom(terrain) {
  if (!terrain) return () => 0;
  const { nx, nz, x0, z0, step, heights } = terrain;
  return (x, z) => {
    const u = clamp((x - x0) / step, 0, nx - 1.001), v = clamp((z - z0) / step, 0, nz - 1.001);
    const i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, k = j * nx + i;
    return (heights[k] * (1 - s) + heights[k + 1] * s) * (1 - t) + (heights[k + nx] * (1 - s) + heights[k + nx + 1] * s) * t;
  };
}

async function fetchChecked(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(url + ' ' + response.status);
  return response;
}

function progress(text, share) {
  $('loader').hidden = false;
  $('loader-text').textContent = text;
  $('loader-bar').style.width = Math.round(share * 100) + '%';
}

function findDistrict(path) {
  const [queryCity, queryDistrict] = (path || '').replace(/^#/, '').split('/');
  const cityId = queryCity || PARAMS.get('city');
  const districtId = queryDistrict || PARAMS.get('district');
  const city = index.cities.find(c => c.id === cityId) || index.cities[0];
  const district = city.districts.find(d => d.id === districtId) || city.districts[0];
  return { city, district };
}

/// The ground of the story: its town's district, or that of a quarter, opened the same way under its town's light.
function storyGround() {
  const town = STORY_QUARTERS[TOWN], { city, district } = findDistrict('denpasar/' + (town || TOWN));
  return { city, district: town ? { ...district, id: TOWN, name: TOWN, ground: 'story/' + TOWN, home: town } : district };
}

// Partner card: one compact CTA per district, loaded once without delaying the 3D boot.
async function loadPartners() {
  await loadPartnerConfig();
  if (current) showPartner(current.district.id);
}

// SEO: keep the single-page app's title, description and canonical in sync with the district.
function updateMeta(city, district) {
  const title = `MetaCity — Visite 3D de ${district.name}`;
  const description = `Explorez ${district.name} à ${city.name} en visite 3D interactive, quartier par quartier.`;
  const canonical = new URL(location.href);
  canonical.hash = city.id + '/' + district.id;
  canonical.searchParams.delete('utm_source');
  canonical.searchParams.delete('utm_medium');
  document.title = title;
  for (const [selector, attribute, value] of [
    ['meta[name="description"]', 'content', description],
    ['meta[property="og:title"]', 'content', title],
    ['meta[property="og:description"]', 'content', description],
    ['meta[property="og:url"]', 'content', canonical.href],
    ['meta[name="twitter:title"]', 'content', title],
    ['meta[name="twitter:description"]', 'content', description],
    ['link[rel="canonical"]', 'href', canonical.href],
  ]) {
    const el = document.head.querySelector(selector);
    if (el) el.setAttribute(attribute, value);
  }
}

function showPartner(districtId) {
  const card = $('partner');
  const partner = getPartner(districtId);
  // An unconfirmed partner stays invisible: never invent a live booking link.
  if (!partner) { card.hidden = true; return; }
  $('partner-name').textContent = partner.name;
  $('partner-category').textContent = partner.category || '';
  $('partner-disclosure').textContent = partner.disclosure || 'Partenaire';
  const cta = $('partner-cta');
  cta.textContent = partner.cta || 'Réserver';
  cta.href = buildUrl(partner);
  cta.target = '_blank';
  cta.rel = 'noopener';
  cta.onclick = () => track('booking_click', { partner: partner.name, district: districtId });
  card.hidden = false;
  trackImpression(partner, districtId);
}

let loading = 0, lastLoadMs = 0;
const prefetched = new Set();

function prefetchNext(city, district) {
  if (!index || !canCache || district.home) return;
  const i = city.districts.indexOf(district);
  let next = city.districts[i + 1];
  if (!next) {
    const ci = index.cities.indexOf(city);
    const nextCity = index.cities[(ci + 1) % index.cities.length];
    next = nextCity.districts[0];
  }
  if (!next || next.id === district.id || prefetched.has(next.id)) return;
  prefetched.add(next.id);
  const run = () => caches.open(CACHE).then(c => c.addAll(districtFiles(next))).catch(() => {});
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 2500 });
  else setTimeout(run, 1500);
}

/// The Island Story, in a town with a plan of its streets: pavements along the busy ones (pavement.js), and what stands on
/// them or before a shop put at their height. Answers the height of the ground with them.
async function pave(geo, town, land) {
  const [{ Pavements, lift }, { MAP, mapBox, roadMap }, { keepers }] = await Promise.all([import('./pavement.js'), import('./roads.js'), import('./streetlife.js')]), box = mapBox(town.area);
  geo.ways = roadMap(geo.lanes, geo.pick, box, MAP, geo.floors);
  const laid = geo.pavements = new Pavements({ map: geo.ways, box, lanes: geo.lanes, plan: town.plan, indoors: geo.indoors, yards: geo.yards, rooms: geo.rooms, walls: geo.props?.wall || [] });
  geo.details.push(...laid.meshes(land).map(mesh => ({ ...mesh, flat: true })));
  for (const lists of [geo.props, geo.wares, geo.kit]) lift(lists, laid, land);
  geo.wares = { ...geo.wares, ...geo.stock };
  const bars = geo.rooms.flatMap(r => r.bars.flat()), before = geo.posts || [];
  geo.posts = new Float32Array(before.length + bars.length); geo.posts.set(before); geo.posts.set(bars, before.length);
  if (geo.street) geo.street.posts.push(...keepers(geo.rooms, geo.street.rules));
  return (x, z) => land(x, z) + laid.step(x, z);
}

async function open(city, district) {
  const ticket = ++loading;
  const loadStart = performance.now();
  select(-1);
  closeCard();
  closeSheet();
  progress('Chargement de ' + district.name + '…', 0.15);
  try {
    const island = STORY && city.id === 'denpasar';
    const [buffer, meta, cities] = await Promise.all([
      fetchChecked(districtFiles(district)[0]).then(r => r.arrayBuffer()),
      fetchChecked(districtFiles(district)[1]).then(r => r.json()),
      island ? import('./cities.js').then(async m => ({ ...m, town: await m.loadCity(TOWN, path => fetchChecked(path).then(r => r.json())) })) : null,
    ]);
    if (ticket !== loading) return;
    progress('Construction de ' + district.name + '…', 0.55);
    const lookProfile = getLookProfile(city.id, district.id);
    const plan = cities?.town.plan.length ? await Promise.all([import('./disorder.js'), import('./streetware.js')]).then(([{ reserved }, { STROKES }]) => ({ plan: cities.town.plan, keep: reserved(cities.town), letters: STROKES, area: cities.town.area })) : island;
    const geo = await build(buffer, city.id, meta.pois, lookProfile, plan);
    if (ticket !== loading) return;
    progress('Lumières et ombres…', 0.85);
    await new Promise(resolve => setTimeout(resolve, 30));      // let the bar paint
    if (ticket !== loading) return;
    let ground = groundFrom(geo.terrain);
    if (island) {                                 // on the island walk nothing stands in a wall, and the streets are as untidy as the town's own file says
      const [{ tidy }, { reserved }] = await Promise.all([import('./tidy.js'), import('./disorder.js')]);
      town = cities.town;
      tidy(geo, ground, town.area, { rules: town.streets.disorder, living: town.streets.living, keep: reserved(town), beach: town.beach, rows: town.scene.rows, lines: town.scene.lines });
      town.scene.props.push(...geo.rows);
      if (geo.yards) ground = await pave(geo, town, ground);
    }
    renderer.load(geo, district.mood, city.id, district.id);
    own = island ? { fields: cities.LANDS[town.land], low: town.ambiance.golden, ridge: town.horizon && new Float32Array(town.horizon.flat()) } : null;
    Object.assign(renderer.scene, own);
    // A new district starts at the device's sharp target; it must not inherit a degraded
    // resolution/shadow/traffic budget from a heavier district visited just before it.
    quality = TIER.initQ;
    ceiling = TIER.maxQ;
    falls = 0;
    shadowLevel = 2;
    trafficBudget = 1.0;
    avgFrameMs = 14;
    recoveryStreak = 0;
    traffic = new Traffic(geo.lanes, { city: city.id, districtId: district.id, ground, pois: meta.pois, water: geo.water,
                                       level: renderer.waterLevel, bounds: geo.bounds, signals: geo.signals, density: island ? town.streets.traffic : null, ranked: !!geo.yards });
    if (geo.park) { geo.park(traffic.items, KINDS); geo.park = null; }
    lastPlanes = null;
    traffic.fill(null, trafficBudget);
    renderer.setTraffic(traffic);
    current = { city, district, meta, geo, ground, look: lookProfile, grid: makeGrid(geo.pick) };
    lastLoadMs = Math.round(performance.now() - loadStart);
    touched = performance.now();
    if (!STORY) store.set('mc-last', city.id + '/' + district.id);
    history.replaceState(null, '', '#' + city.id + '/' + (district.home || district.id));
    $('city-name').textContent = city.name;
    $('district-name').textContent = district.name;
    offerStory(city, district);
    showPartner(district.id);
    updateMeta(city, district);
    track('preview_open', { city: city.id, district: district.id, embed: EMBED, referrer: document.referrer });
    if (EMBED) track('embed_open', { city: city.id, district: district.id });
    makeLabels();
    setMode('overview', true);
    arrive();
    $('loader').hidden = true;
    // cache current district and prefetch only the single next likely district
    if (canCache) caches.open(CACHE).then(cache => cache.addAll(districtFiles(district))).catch(() => {});
    prefetchNext(city, district);
  } catch (error) {
    if (ticket !== loading) return;
    console.error(error);
    progress('Impossible de charger ce quartier. Vérifiez la connexion, puis choisissez-le à nouveau.', 0);
    setTimeout(() => { if (ticket === loading && current) $('loader').hidden = true; else openSheet(); }, 2600);
  }
}

// ---------------------------------------------------------------------------------- geometry queries

function ringOf(pick, i) {
  return [pick.starts[i], pick.starts[i + 1]];
}

function makeGrid(pick) {
  const cells = new Map(), size = 50;
  for (let i = 0; i < pick.heights.length; i++) {
    const [a, b] = ringOf(pick, i);
    if (b - a < 3) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = a; k < b; k++) {
      x0 = Math.min(x0, pick.coords[k * 2]); x1 = Math.max(x1, pick.coords[k * 2]);
      z0 = Math.min(z0, pick.coords[k * 2 + 1]); z1 = Math.max(z1, pick.coords[k * 2 + 1]);
    }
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

/// Nearest building hit by a ray, against its walls and its flat top.
function castRay(origin, dir) {
  const { heights, bases, starts, coords } = current.geo.pick;
  let best = Infinity, hit = -1;
  for (let i = 0; i < heights.length; i++) {
    const a = starts[i], b = starts[i + 1], h = heights[i], base = bases[i];
    if (b - a < 3) continue;
    for (let k = a, j = b - 1; k < b; j = k++) {
      const px = coords[j * 2], pz = coords[j * 2 + 1];
      const ex = coords[k * 2] - px, ez = coords[k * 2 + 1] - pz;
      const det = dir[0] * ez - dir[2] * ex;
      if (Math.abs(det) < 1e-9) continue;
      const t = ((px - origin[0]) * ez - (pz - origin[2]) * ex) / det;
      const u = ((px - origin[0]) * dir[2] - (pz - origin[2]) * dir[0]) / det;
      if (t <= 0 || t >= best || u < 0 || u > 1) continue;
      const y = origin[1] + dir[1] * t;
      if (y >= base - 4 && y <= base + h) { best = t; hit = i; }
    }
    if (dir[1] < 0) {
      const t = (base + h - origin[1]) / dir[1];
      if (t > 0 && t < best && insideRing(origin[0] + dir[0] * t, origin[2] + dir[2] * t, current.geo.pick, i)) {
        best = t; hit = i;
      }
    }
  }
  return { hit, distance: best };
}

/// How far along the ray the ground is, or Infinity.
function groundHit(origin, dir) {
  if (!current.geo.terrain) return dir[1] < -0.01 ? -origin[1] / dir[1] : Infinity;
  const above = t => origin[1] + dir[1] * t - current.ground(origin[0] + dir[0] * t, origin[2] + dir[2] * t);
  for (let t = 0, last = 0, i = 0; i < 500; i++) {
    if (above(t) <= 0) {
      let low = last, high = t;
      for (let k = 0; k < 12; k++) {
        const middle = (low + high) / 2;
        if (above(middle) <= 0) high = middle; else low = middle;
      }
      return high;
    }
    last = t;
    t += Math.max(2, t * 0.02);
  }
  return Infinity;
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

/// The highest roof over (x, z) that starts below `y`, or -Infinity over open ground.
function roofAt(x, z, y) {
  const { grid, geo } = current, { bases } = geo.pick;
  let top = -Infinity;
  for (const i of grid.cells.get(Math.floor(x / grid.size) * 100000 + Math.floor(z / grid.size)) || []) {
    if (bases[i] < y + 1.5 && insideRing(x, z, geo.pick, i)) top = Math.max(top, topOf(i));
  }
  return top;
}

const world = { ground: (x, z) => current.ground(x, z), top: roofAt, get bounds() { return current.geo.bounds; } };

/// The Island Story: the shop open to the street that (x, z) is in, or null.
const roomAt = (x, z) => current.geo.pavements?.room(x, z) || null;

/// Is the point (x, y, z) inside a building's volume?
function insideVolume(x, y, z) {
  const room = roomAt(x, z);
  if (room && y < room.base + room.at[6] - 0.15) return false;
  const { grid, geo } = current, { bases } = geo.pick;
  for (const i of grid.cells.get(Math.floor(x / grid.size) * 100000 + Math.floor(z / grid.size)) || []) {
    if (y < topOf(i) && y > Math.min(bases[i], current.ground(x, z)) - 1 && insideRing(x, z, geo.pick, i)) return true;       // on a slope, its walls go down to the ground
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
        visit(geo.pick.coords, geo.pick.starts[i], geo.pick.starts[i + 1]);
      }
    }
  }
}

/// What the Island Story mode (js/story.js) may ask of the viewer. It draws on its own canvas and never
/// touches the renderer: the camera pose it computes is read back by cameraPose().
const storyWorld = {
  canvas, store, stick: sticks.left,
  ground: (x, z) => current.ground(x, z),
  get bounds() { return current.geo.bounds; },
  solid: (x, z) => buildingAt(x, z) >= 0 && !roomAt(x, z),
  room: (x, z) => roomAt(x, z),                               // the open shop there, or null (shops.js)
  /// How high the edge of a roof hangs here, metres in the world; Infinity where none does (bali.js: it reaches 0.8 m past its walls, a little lower than their top).
  eaves(x, z) { let low = Infinity; for (let k = 0; k < 8; k++) { const i = buildingAt(x + Math.cos(k * Math.PI / 4), z + Math.sin(k * Math.PI / 4)); if (i >= 0) { const { heights, bases } = current.geo.pick; low = Math.min(low, bases[i] + Math.max(2.5, heights[i] * 0.68) - 0.8); } } return low; },
  inside: insideVolume,
  eachRing,
  occluded: (eye, x, y, z) => labelOccluded(eye, { x, y: y + 4, z }, Math.hypot(x - eye[0], z - eye[2])),
  redraw: () => { dirty = true; },
  get water() { return current.geo.water; },
  get land() { return current.geo.land; },                    // fields, woods, beaches: outlines for the map (chart.js)
  sea: (x, z) => seaAt(x, z),
  ambiance: setAmbiance,
  renderer: () => renderer,
  get traffic() { return traffic; },
  get trees() { return current.geo.trees; },                  // every plant of the district, seven numbers each (worker.js)
  get wares() { return current.geo.wares; },                  // what lies about in the streets, by name (disorder.js)
  get street() { return current.geo.street; },                // who may be where in the streets, and where a scooter may pull in (streetlife.js)
  get worn() { return current.geo.worn; },                    // the ground worn bare by feet: [x, z, wide, deep]
  get things() { return current.geo.props; },                 // the small things of Bali by name (bali.js)
  get streets() { return { lanes: current.geo.lanes, pick: current.geo.pick, floors: current.geo.floors, solid: (x, z) => buildingAt(x, z) >= 0, ways: current.geo.ways, pavements: current.geo.pavements }; },       // centre lines, houses and their raised floors, for the surface of the streets (roads.js)
  get posts() { return current.geo.posts; },                  // the lines on the ground nobody walks through, four numbers each
  get blooms() { return current.geo.props?.bloom; },
  get walls() { return current.geo.props?.wall; },            // the yards' low walls, as the worker laid them (bali.js)
  stir: () => { trafficDirty = true; dirty = true; },
  /// The walled temple grounds, as rings of [x, z]: the only outlines without a height.
  yards() {
    const { heights, starts, coords } = current.geo.pick, out = [];
    for (let i = 0; i < heights.length; i++) if (!(heights[i] > 0)) out.push(Array.from({ length: starts[i + 1] - starts[i] }, (_, k) => [coords[(starts[i] + k) * 2], coords[(starts[i] + k) * 2 + 1]]));
    return out;
  },
  wide: () => canvas.clientWidth >= canvas.clientHeight,     // as matrices() picks the lens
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

/// Hands the view to the Island Story: a town, on foot, the drone and street modes switched off.
async function startStory() {
  const fade = $('story-fade');
  if (fade) { fade.hidden = false; fade.offsetHeight; fade.classList.add('active'); }
  try {
    const [{ Story }, clearances] = await Promise.all([import('./story.js'),
      fetchChecked('data/clearances.json').then(r => r.json()).catch(() => null)]);       // without it, no real brand
    storyWorld.clearances = clearances;
    flight = null;
    modeBlend = null;
    story = new Story(storyWorld, town);
    dirty = true;
    // Brief wait so the initial 3D frame / stage setup settles behind the black fade.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  } finally {
    if (fade) {
      fade.classList.remove('active');
      setTimeout(() => { fade.hidden = true; }, 320);
    }
  }
}

// ---------------------------------------------------------------------------------- camera

function cameraPose() {
  if (story) return story.pose;
  if (piloting) return dronePose(drone, view, look, world, canvas.clientWidth / Math.max(1, canvas.clientHeight));
  if (mode === 'street') {
    const eye = [street.x, current.ground(street.x, street.z) + 1.75, street.z];
    const c = Math.cos(street.pitch);
    return { eye, target: [eye[0] + Math.sin(street.yaw) * c, eye[1] + Math.sin(street.pitch), eye[2] - Math.cos(street.yaw) * c] };
  }
  const c = Math.cos(orbit.elevation), y = current.ground(orbit.x, orbit.z) + orbit.y;
  const eye = [orbit.x + Math.sin(orbit.azimuth) * c * orbit.dist, y + Math.sin(orbit.elevation) * orbit.dist,
               orbit.z + Math.cos(orbit.azimuth) * c * orbit.dist];
  eye[1] = Math.max(eye[1], current.ground(eye[0], eye[2]) + 3);       // never inside a hill
  return { eye, target: [orbit.x, y, orbit.z] };
}

function matrices() {
  const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight), tall = aspect < 1;
  const inside = piloting && view !== 'chase';
  // flying fast widens the view
  const fov = (piloting ? (inside ? (tall ? 86 : 66) : (tall ? 62 : 50)) + drone.speed * (inside ? 0.13 : 0.22)
    : story ? (tall ? 64 : 60) : mode === 'street' ? 72 : tall ? 54 : 42) * Math.PI / 180;
  let { eye, target, up } = cameraPose();
  if (modeBlend) {
    const t = ease(clamp((performance.now() - modeBlend.start) / modeBlend.length, 0, 1));
    const lerp3 = (a, b) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    eye = lerp3(modeBlend.fromEye, eye);
    target = lerp3(modeBlend.fromTarget, target);
    if (t >= 1) modeBlend = null;
  }
  const near = story ? (story.pose?.near || 0.4) : piloting ? 0.6 : mode === 'street' ? 0.5 : clamp(orbit.dist * 0.015, 1, 40);
  const far = story ? 6000 : piloting ? 12000 : mode === 'street' ? 6000 : orbit.dist * 7 + 7000;
  const looking = lookAt(eye, target, up);
  const viewProj = multiply(perspective(fov, aspect, near, far), looking);
  // the cabin around the visitor is centimetres away: it gets its own lens
  return { viewProj, eye, fov, inside: inside ? multiply(perspective(fov, aspect, 0.03, 40), looking) : null };
}

function flyTo(goal, seconds = 1.5) {
  const from = { ...orbit };
  let turn = goal.azimuth === undefined ? 0 : goal.azimuth - from.azimuth;
  turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
  flight = { from, to: { ...from, ...goal, azimuth: from.azimuth + turn }, start: performance.now(), length: seconds * 1000 };
  spin.azimuth = spin.elevation = 0;
}

function overviewGoal() {
  const { bounds, center, pick } = current.geo;
  const extent = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
  let dist = clamp(extent * 0.36, 560, 1050);
  let tallest = 0;                                   // stand back from a tower at the point of aim
  for (let i = 0; i < pick.heights.length; i++) {
    const k = pick.starts[i];
    if (pick.starts[i + 1] > k && Math.hypot(pick.coords[k * 2] - center[0], pick.coords[k * 2 + 1] - center[1]) < dist * 0.3) {
      tallest = Math.max(tallest, pick.heights[i]);
    }
  }
  dist = Math.max(dist, tallest * 3);
  let aim = center, y = 0;
  const sigHero = current.look?.signature?.heroLandmark;
  const hero = current.meta.landmarks[sigHero ? sigHero.idx : current.meta.hero] || current.geo.openOn;
  if (hero) {                                          // open on the district's landmark
    dist = Math.max(clamp(extent * 0.3, 480, 760), hero.h * 3.1);
    const from = [center[0] - hero.x, center[1] - hero.z];       // lean a little towards the rest of the district
    const lean = Math.min(0.15, dist * 0.08 / (Math.hypot(...from) || 1));
    aim = [hero.x + from[0] * lean, hero.z + from[1] * lean];
    y = hero.h * 0.16;
  }
  const tall = pick.heights.reduce((count, h) => count + (h > 20), 0);
  if (!hero && tall < pick.heights.length * 0.02) {    // low-rise: closer, on its busiest built-up spot
    aim = busiestSpot() || center;
    dist = clamp(extent * 0.2, 380, 620);
  }
  const elevation = 0.66;
  return { x: aim[0], y, z: aim[1], dist, elevation,
           azimuth: clearestAzimuth(aim, dist, elevation, sigHero?.bearing ?? current.meta.bearing) };
}

/// The middle of the densest few blocks, places of interest counting in favour. Some districts have
/// places beyond their mapped buildings, so the places alone can point at an empty field.
function busiestSpot() {
  const { pick } = current.geo, size = 160, cells = new Map();
  for (let i = 0; i < pick.heights.length; i++) {
    const k = pick.starts[i];
    if (pick.starts[i + 1] === k) continue;
    const x = pick.coords[k * 2], z = pick.coords[k * 2 + 1], cx = Math.floor(x / size), cz = Math.floor(z / size);
    const key = cx + ':' + cz, cell = cells.get(key) || { cx, cz, n: 0, x: 0, z: 0 };
    cell.n++; cell.x += x; cell.z += z;
    cells.set(key, cell);
  }
  let best = null, most = 0;
  for (const cell of cells.values()) {
    let n = 0, x = 0, z = 0;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const next = cells.get((cell.cx + dx) + ':' + (cell.cz + dz));
        if (next) { n += next.n; x += next.x; z += next.z; }
      }
    }
    const places = current.meta.pois.filter(p => Math.hypot(p.x - x / n, p.z - z / n) < 300).length;
    const score = n * (1 + 0.25 * places);
    if (score > most) { most = score; best = [x / n, z / n]; }
  }
  return best;
}

/// The side from which the fewest towers, and the least unbuilt ground, stand in front of the view.
function clearestAzimuth([x, z], dist, elevation, preferred) {
  const { pick } = current.geo;
  const height = Math.sin(elevation) * dist, ground = Math.cos(elevation) * dist;
  const usual = preferred ?? 0.45;
  let best = usual, least = Infinity;
  for (let turn = 0; turn < 12; turn++) {
    const azimuth = usual + turn * Math.PI / 6;
    const dx = Math.sin(azimuth), dz = Math.cos(azimuth);    // from the target towards the camera
    const away = Math.min(turn, 12 - turn);
    let blocked = away * (preferred === undefined ? 0.02 : 0.25);   // ties go to the usual angle
    const { bounds } = current.geo;
    for (const along of [0.15, 0.45, 0.75, 1.05]) {
      for (const side of [-0.25, 0, 0.25]) {
        const px = x + (dx * along + dz * side) * ground, pz = z + (dz * along - dx * side) * ground;
        if (px < bounds.minX || px > bounds.maxX || pz < bounds.minZ || pz > bounds.maxZ) blocked += 0.16;
      }
    }
    for (let i = 0; i < pick.heights.length; i++) {
      const h = pick.heights[i], k = pick.starts[i];
      if (h < 40 || pick.starts[i + 1] === k) continue;
      const px = pick.coords[k * 2] - x, pz = pick.coords[k * 2 + 1] - z;
      const along = px * dx + pz * dz, side = Math.abs(px * dz - pz * dx);
      if (along < ground * 0.12 || along > ground * 1.15 || side > 40 + (ground - along) * 0.3) continue;
      const sight = height * along / ground;                  // height of the line of sight there
      const hidden = h - sight * 0.55;
      if (hidden > 0) blocked += hidden / Math.max(60, ground - along);
    }
    if (blocked < least) { least = blocked; best = azimuth; }
  }
  return best;
}

function arrive() {
  const goal = overviewGoal();
  Object.assign(orbit, goal, { dist: goal.dist * 2.1, elevation: 1.05, azimuth: goal.azimuth - 0.7 });
  flyTo(goal, 2.6);
}

/// The button that opens the Island Story, shown only on a Bali district that has one (not inside the iOS app, which has its own).
function offerStory(city, district) {
  const town = city.id === 'denpasar' && !STORY && !EMBED && STORY_TOWNS.includes(district.id) ? district.id : null;
  $('story-go').hidden = !town;
  if (!town) return;
  $('story-go').href = '?story=1&town=' + town;
  $('story-go').querySelector('span').textContent = 'Jouer à ' + town;
}

function setMode(next, silent) {
  if (STORY && next !== 'overview') return;                // no drone, no street, no places on the island walk
  const previous = mode;
  if (piloting && next === 'drone' && !silent) return;       // already at the controls
  const fromPose = current && !silent ? cameraPose() : null;
  if (!silent) track('mode_change', { mode: next });
  if (piloting) leaveDrone();
  mode = next;
  walking = null;
  flight = null;
  modeBlend = null;
  spin.azimuth = spin.elevation = 0;
  for (const button of document.querySelectorAll('#modes button')) {
    button.setAttribute('aria-pressed', button.dataset.mode === mode);
  }
  $('places').hidden = mode !== 'places';
  $('walk').hidden = mode !== 'street';
  document.body.dataset.mode = mode;
  dirty = true;
  syncFlight();
  if (silent || !current) return;
  closeCard();
  if (previous === 'street' && mode !== 'street') {
    Object.assign(orbit, { x: street.x, z: street.z, y: 0, dist: 90, elevation: 0.5, azimuth: -street.yaw });
  }
  if (mode === 'overview') flyTo(overviewGoal(), 1.6);
  if (mode === 'places') showPlaces();
  if (mode === 'drone') startPilot();
  if (mode === 'street') enterStreet();
  if (fromPose && (mode === 'street' || mode === 'drone' || previous === 'drone')) {
    modeBlend = { fromEye: fromPose.eye, fromTarget: fromPose.target, start: performance.now(), length: 750 };
  }
}

function showPlaces() {
  const list = $('places');
  list.replaceChildren();
  const places = [...current.meta.pois].sort((a, b) => b.featured - a.featured);
  if (!places.length) {
    const empty = document.createElement('p');
    empty.textContent = 'Aucun lieu répertorié dans ce quartier.';
    list.append(empty);
    return;
  }
  for (const place of places) {
    const chip = document.createElement('button');
    chip.textContent = place.name;
    chip.onclick = () => visit(place, 'poi');
    list.append(chip);
  }
  visit(places[0], 'poi');
}

/// Flies to a place or landmark and shows its card.
function visit(item, kind) {
  if (mode === 'street' || piloting) setMode('overview', true);
  if (kind === 'poi') track('poi_open', { poi: item.name, district: current.district.id });
  const i = kind === 'landmark' ? item.i : buildingAt(item.x, item.z);
  const height = i >= 0 ? current.geo.pick.heights[i] : 0;
  const dist = clamp(height * 3.2, 230, 1500);
  select(kind === 'building' ? i : -1);
  flyTo({ x: item.x, z: item.z, y: height * 0.4, dist, elevation: height > 120 ? 0.3 : 0.52 }, 1.7);
  openPlace = item;
  const text = kind === 'poi' ? item.text : height ? `Environ ${Math.round(height)} m de haut.` : '';
  showCard(item.name || item.label, kind === 'poi' ? categoryName(item.category) : kind === 'landmark' ? 'Monument' : 'Bâtiment', text);
  for (const chip of $('places').querySelectorAll('button')) chip.setAttribute('aria-pressed', chip.textContent === item.name);
}

const categoryName = c => ({ attraction: 'Attraction', landmark: 'Monument', restaurant: 'Restaurant', shopping: 'Shopping',
  nightlife: 'Vie nocturne', culture: 'Culture', nature: 'Nature', temple: 'Temple', transport: 'Transport',
  hotel: 'Hôtel', cafe: 'Café', museum: 'Musée', entertainment: 'Loisirs', beach: 'Plage' }[c] || 'Lieu');

function showCard(title, tag, text) {
  $('card-title').textContent = title;
  $('card-tag').textContent = tag;
  $('card-text').textContent = text;
  $('card').hidden = false;
}

function closeCard() {
  $('card').hidden = true;
  openPlace = null;
}

function select(i) {
  selected = i;
  dirty = true;
}

// --------------------------------------------------------------------------- drone and street

function tourStops() {
  const { meta } = current;
  return [...meta.landmarks.map(l => ({ ...l, kind: 'landmark' })),
          ...meta.pois.filter(p => p.featured).map(p => ({ ...p, kind: 'poi' }))];
}

/// Takes the controls where the view is looking, a little above the rooftops there.
function startPilot() {
  const { x, z, azimuth, dist } = orbit;
  let y = current.ground(x, z) + clamp(dist * 0.12, 45, 90);
  for (const [dx, dz] of [[0, 0], [18, 0], [-18, 0], [0, 18], [0, -18]]) y = Math.max(y, roofAt(x + dx, z + dz, 1e4) + 14);
  drone.reset(x, y, z, -azimuth);
  Object.assign(look, { yaw: 0, pitch: 0, zoom: 1 });
  flight = null;
  piloting = true;
  select(-1);
  closeCard();
  syncFlight();
  $('flight-hint').textContent = matchMedia('(pointer: fine)').matches
    ? 'ZQSD ou flèches : avancer et pivoter · Espace / Maj : monter, descendre'
    : 'Joystick gauche : monter et pivoter · droit : avancer · glissez l’image pour regarder';
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => { $('flight-hint').textContent = ''; }, 8000);
}

/// Hands the view back to the orbit camera, where the drone was.
function leaveDrone() {
  if (current) {
    Object.assign(orbit, { x: drone.x, z: drone.z, y: Math.max(0, drone.y - current.ground(drone.x, drone.z) - 20),
                           dist: 190, elevation: 0.55, azimuth: -drone.yaw });
  }
  piloting = false;
  keys.clear();
  for (const stick of Object.values(sticks)) stick.x = stick.y = 0;
  clearTimeout(hintTimer);
}

function syncFlight() {
  const flying = mode === 'drone';
  $('flight').hidden = !flying;
  $('sticks').hidden = !piloting;
  $('hud').hidden = !piloting;
  $('flight-hint').hidden = !piloting;
  if (flying) document.body.dataset.flight = view;
  else delete document.body.dataset.flight;
}

/// What the joysticks and the keyboard ask for together.
function controls() {
  const held = (...codes) => codes.some(code => keys.has(code)) ? 1 : 0;
  const curve = v => Math.sign(v) * (Math.abs(v) < 0.1 ? 0 : 0.35 * Math.abs(v) + 0.65 * v * v);
  return {
    forward: clamp(curve(-sticks.right.y) + held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown'), -1, 1),
    strafe: clamp(curve(sticks.right.x) + held('KeyD') - held('KeyA'), -1, 1),
    climb: clamp(curve(-sticks.left.y) + held('Space', 'KeyR') - held('ShiftLeft', 'ShiftRight', 'KeyF'), -1, 1),
    turn: clamp(curve(sticks.left.x) + held('ArrowRight', 'KeyE') - held('ArrowLeft', 'KeyQ'), -1, 1),
  };
}

function readInstruments(now) {
  if (now - readAt < 90) return;
  readAt = now;
  const height = Math.max(0, drone.y - 1.25 - current.ground(drone.x, drone.z));
  const degrees = (Math.round(drone.yaw * 180 / Math.PI) % 360 + 360) % 360;
  $('hud-alt').textContent = Math.round(height);
  $('hud-speed').textContent = Math.round(drone.speed * 3.6);
  $('hud-heading').textContent = degrees + '° ' + ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(degrees / 45) % 8];
}

/// What the renderer needs to draw the drone itself this frame.
function droneFrame(inside) {
  const under = Math.max(current.ground(drone.x, drone.z), roofAt(drone.x, drone.z, drone.y));
  return {
    view, inside, model: drone.matrix(), at: [drone.x, drone.y, drone.z], floor: under, heading: drone.heading,
    roll: drone.roll, pitch: drone.pitch, speed: Math.min(1, drone.speed / 28),
    altitude: (drone.y - current.ground(drone.x, drone.z)) / 250, spin: clock * 23, paint: PAINTS[current.city.id] || PAINTS.tokyo,
  };
}

function enterStreet() {
  const { walk, center } = current.geo;
  const aim = [orbit.x, orbit.z];
  let best = null, distance = Infinity;
  for (let r = 0; r + 1 < walk.starts.length; r++) {
    for (let k = walk.starts[r]; k + 1 < walk.starts[r + 1]; k++) {
      const x = (walk.coords[k * 2] + walk.coords[k * 2 + 2]) / 2;
      const z = (walk.coords[k * 2 + 1] + walk.coords[k * 2 + 3]) / 2;
      const long = Math.hypot(walk.coords[k * 2 + 2] - walk.coords[k * 2], walk.coords[k * 2 + 3] - walk.coords[k * 2 + 1]);
      const d = Math.hypot(x - aim[0], z - aim[1]) - Math.min(long, 60);   // prefer long straight stretches
      if (d < distance && buildingAt(x, z) < 0) {
        distance = d;
        best = { x, z, yaw: Math.atan2(walk.coords[k * 2 + 2] - walk.coords[k * 2], -(walk.coords[k * 2 + 3] - walk.coords[k * 2 + 1])) };
      }
    }
  }
  best ||= { x: center[0], z: center[1], yaw: 0 };
  // face the way that points towards where the visitor was looking
  const towards = Math.atan2(aim[0] - best.x, -(aim[1] - best.z));
  if (Math.cos(best.yaw - towards) < 0) best.yaw += Math.PI;
  Object.assign(street, best, { pitch: 0.14 });
  showCard('À hauteur de piéton', 'Rue', 'Glissez pour regarder. Touchez le sol ou maintenez la flèche pour avancer.');
  setTimeout(() => { if (mode === 'street' && !openPlace) $('card').hidden = true; }, 4500);
}

function stepWalk(dt) {
  let dx, dz;
  if (walking === 'forward') {
    dx = Math.sin(street.yaw); dz = -Math.cos(street.yaw);
  } else {
    dx = walking.x - street.x; dz = walking.z - street.z;
    const l = Math.hypot(dx, dz);
    if (l < 0.6) { walking = null; return; }
    dx /= l; dz /= l;
  }
  const step = dt * 11, probe = step + 0.8;
  const blocked = (x, z) => buildingAt(x, z) >= 0;
  if (!blocked(street.x + dx * probe, street.z + dz * probe)) {
    street.x += dx * step;
    street.z += dz * step;
    return;
  }
  // Slide along the facade instead of jamming against the first sampled point.
  let slid = false;
  if (!blocked(street.x + dx * probe, street.z)) { street.x += dx * step; slid = true; }
  if (!blocked(street.x, street.z + dz * probe)) { street.z += dz * step; slid = true; }
  if (!slid && walking !== 'forward') walking = null;
}

// ---------------------------------------------------------------------------------- labels

let labels = [];
function makeLabels() {
  const layer = $('labels');
  layer.replaceChildren();
  const items = [
    ...current.meta.landmarks.map(l => ({ kind: 'landmark', item: l, text: l.label, x: l.x, z: l.z,
                                          y: current.ground(l.x, l.z) + l.h + 12 })),
    ...current.meta.pois.map(p => {
      const i = buildingAt(p.x, p.z);
      return { kind: 'poi', item: p, text: p.name, x: p.x, z: p.z,
               y: current.ground(p.x, p.z) + (p.top || (i >= 0 ? current.geo.pick.heights[i] : 4)) + 8 };
    }),
  ];
  // a landmark and a place of interest within a few metres are the same thing: keep the landmark
  labels = items.filter(a => a.kind === 'landmark' ||
    !current.meta.landmarks.some(l => Math.hypot(l.x - a.x, l.z - a.z) < 45));
  labels.sort((a, b) => (b.kind === 'landmark') - (a.kind === 'landmark') || (b.item.featured || 0) - (a.item.featured || 0));
  for (const label of labels) {
    const el = document.createElement('button');
    el.className = 'label ' + label.kind;
    el.textContent = label.text;
    el.onclick = () => visit(label.item, label.kind);
    layer.append(el);
    label.el = el;
    label.width = 0;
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

function placeLabels(viewProj, eye) {
  const w = canvas.clientWidth, h = canvas.clientHeight, taken = [];
  const m = viewProj, reach = piloting ? 750 : mode === 'street' ? 260 : orbit.dist * 2.6;
  // nothing under the header, nor under the flight's own panels
  // (inside the app the buttons sit under the native header, and labels may pass behind them)
  const header = document.body.classList.contains('in-app') ? 0 : document.querySelector('header').getBoundingClientRect().bottom + 4;
  const top = Math.max(96, header, piloting ? $('hud').getBoundingClientRect().bottom + 4 : 0);
  for (const label of labels) {
    const x = m[0] * label.x + m[4] * label.y + m[8] * label.z + m[12];
    const y = m[1] * label.x + m[5] * label.y + m[9] * label.z + m[13];
    const q = m[3] * label.x + m[7] * label.y + m[11] * label.z + m[15];
    const dist = Math.hypot(label.x - eye[0], label.z - eye[2]);
    let show = q > 1 && dist < reach;
    if (show) {
      const sx = (x / q + 1) / 2 * w, sy = (1 - y / q) / 2 * h;
      label.width ||= label.el.offsetWidth || label.text.length * 7 + 20;
      const box = [sx - label.width / 2, sy - 26, sx + label.width / 2, sy + 4];
      show = taken.length < 6 && box[0] > -20 && box[2] < w + 20 && box[1] > top && box[3] < h * (piloting && view !== 'chase' ? 0.55 : 1) - (piloting ? 0 : 120) &&
             !taken.some(o => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1]) &&
             !labelOccluded(eye, label, dist);
      if (show) {
        taken.push(box);
        label.el.style.transform = `translate(${Math.round(sx)}px, ${Math.round(sy)}px) translate(-50%, -100%)`;
      }
    }
    label.el.classList.toggle('on', show);
  }
}

// ---------------------------------------------------------------------------------- frame loop & budget

let quality = TIER.initQ;
let shadowLevel = 2;           // 2 full, 1 close/fast, 0 off
let trafficBudget = 1.0;       // 1.0 -> 0.6 -> 0.35 -> 0.2
let avgFrameMs = 14, recoveryStreak = 0, last = performance.now(), fpsSmooth = 60;
let ceiling = TIER.maxQ, falls = 0;                 // how high the resolution may climb back
let cadence = 1000 / 60, busy = false;              // what the screen allows, and whether we just drew
let lastPlanes = null;
const debugEl = DEBUG ? (() => { const el = document.createElement('div'); el.id = 'debug-hud'; document.body.append(el); return el; })() : null;

function applyBudget(frameMs) {
  avgFrameMs = avgFrameMs * 0.85 + frameMs * 0.15;
  // a screen held to 30 frames a second (Low Power Mode on a phone) is not an overloaded one
  if (avgFrameMs > Math.max(22, cadence * 1.35)) {
    recoveryStreak = 0;
    // Resolution above two pixels per CSS pixel goes first. Then the shadows and the traffic, and
    // only then the resolution that shows.
    if (quality > SHARP + 0.01) {
      quality = Math.max(SHARP, Math.round((quality - 0.25) * 100) / 100);
      if (++falls >= 3) ceiling = quality;          // stop going back and forth
    } else if (shadowLevel > 0) {
      shadowLevel--;
    } else if (trafficBudget > 0.25) {
      trafficBudget = Math.max(0.2, Math.round((trafficBudget - 0.25) * 100) / 100);
    } else if (quality > TIER.minQ + 0.01) {
      quality = Math.max(TIER.minQ, Math.round((quality - 0.12) * 100) / 100);
    }
    avgFrameMs = 17;
  } else if (avgFrameMs < 13) {
    if (++recoveryStreak > 60) {
      recoveryStreak = 0;
      // Recover in reverse order: sharpness first, then the effects that were dropped, then the
      // last step of sharpness.
      const sharpTo = Math.min(SHARP, TIER.maxQ);
      if (quality < sharpTo - 0.01) quality = Math.min(sharpTo, Math.round((quality + 0.08) * 100) / 100);
      else if (trafficBudget < 1.0) trafficBudget = Math.min(1.0, Math.round((trafficBudget + 0.2) * 100) / 100);
      else if (shadowLevel < 2) shadowLevel++;
      else if (quality < ceiling - 0.01) quality = Math.min(ceiling, Math.round((quality + 0.25) * 100) / 100);
    }
  } else {
    recoveryStreak = Math.max(0, recoveryStreak - 1);
  }
}

function resize() {
  const q = quality * (story ? story.drunk.coarse : 1);           // a blurred picture needs fewer points, which pays for the blur
  const w = Math.round(canvas.clientWidth * q), h = Math.round(canvas.clientHeight * q);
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
  const dt = Math.min(0.05, elapsed / 1000);
  if (!current || lost || document.hidden || renderer.gl.isContextLost()) return;       // a frame may come before the word that the 3D is gone
  let moving = false, fast = false;
  if (modeBlend) { moving = true; fast = true; }
  if (flight) {
    const t = ease(clamp((now - flight.start) / flight.length, 0, 1));
    for (const key of ['x', 'y', 'z', 'azimuth', 'elevation']) orbit[key] = flight.from[key] + (flight.to[key] - flight.from[key]) * t;
    orbit.dist = Math.exp(Math.log(flight.from.dist) + (Math.log(flight.to.dist) - Math.log(flight.from.dist)) * t);
    if (t >= 1) flight = null;
    moving = true; fast = true;
  }
  if (Math.abs(spin.azimuth) + Math.abs(spin.elevation) > 0.0006) {
    orbit.azimuth += spin.azimuth;
    orbit.elevation = clamp(orbit.elevation + spin.elevation, 0.12, 1.5);
    const decay = Math.exp(-dt * 5);
    spin.azimuth *= decay;
    spin.elevation *= decay;
    moving = true;
    if (Math.abs(spin.azimuth) + Math.abs(spin.elevation) > 0.015) fast = true;
  }
  if (pointers.size > 0) fast = true;
  if (walking) { stepWalk(dt); moving = true; }
  const played = story && story.step(dt, now);
  if (played === 'alive') touched = now;
  else if (played) { moving = true; fast = true; }
  if (piloting) {
    const input = controls(), busy = drone.busy(input);
    drone.step(dt, input, world);
    if (busy) moving = true;
    if (drone.speed > 14) fast = true;
    readInstruments(now);
  }
  if (moving) touched = now;
  resize();
  const alive = !still.matches && now - touched < IDLE;
  if (!moving && !dirty && !(alive && now - drawn >= 31)) return;
  const workStart = performance.now();
  const step = alive ? Math.min(0.1, (now - drawn) / 1000) : 0;
  if (step) {
    clock += step;
    traffic.step(step, lastPlanes, trafficBudget);
    trafficDirty = true;
  }
  drawn = now;
  busy = true;
  const relabel = moving || dirty;
  dirty = false;
  draw(relabel, fast);
  const renderCost = Math.max(performance.now() - workStart, moving ? elapsed : 0);
  if (elapsed > 0 && elapsed < 250) fpsSmooth = fpsSmooth * 0.85 + (1000 / elapsed) * 0.15;
  applyBudget(renderCost);
  if (debugEl) {
    const st = renderer.stats;
    const heapMB = performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0;
    const memMB = (st.memBytes / 1048576 + heapMB).toFixed(1);
    debugEl.textContent = `${TIER.name} q=${quality.toFixed(2)}/${window.devicePixelRatio || 1} ${canvas.width}×${canvas.height} sh=${shadowLevel} tr=${trafficBudget.toFixed(2)}\n` +
      `${Math.round(fpsSmooth)} fps | ${st.draws} draws | ${Math.round(st.tris / 1000)}k tris\n` +
      `mem ~${memMB} MB | load ${lastLoadMs} ms`;
  }
}

function draw(relabel = true, fast = false) {
  const { viewProj, eye, inside } = matrices();
  const planes = frustum(viewProj);
  lastPlanes = planes;
  const street_ = mode === 'street' || !!story;          // on foot: the island walk sees the street's way
  const height = piloting ? drone.y - current.ground(drone.x, drone.z) : 0;
  const highlight = selected >= 0 ? Array.from(current.geo.pick.ranges.subarray(selected * 3, selected * 3 + 3)) : null;
  // close up, sharpen the shadows where the visitor is looking; reduce distant shadows during fast motion
  const near = shadowLevel < 1 ? null : piloting
    ? (height < 170 ? { x: drone.x + drone.heading[0] * 60, z: drone.z + drone.heading[1] * 60, radius: clamp(height * 2 + 130, 170, 420) } : null)
    : story ? { x: story.x, z: story.z, radius: 170 }
    : street_ ? { x: street.x + Math.sin(street.yaw) * 70, z: street.z - Math.cos(street.yaw) * 70, radius: 170 }
    : orbit.dist < 620 ? { x: orbit.x, z: orbit.z, radius: clamp(orbit.dist * 0.7, 170, 420) } : null;
  if (near) near.y = current.ground(near.x, near.z);
  traffic.eye = eye;                            // what is close by is drawn in detail
  if (trafficDirty || Math.hypot(...eye.map((v, k) => v - traffic.filledAt[k])) > 20) {
    traffic.fill(planes, trafficBudget);
    renderer.setTraffic(traffic);
    trafficDirty = false;
  }
  const atmo = current.look?.atmosphere;
  const effectiveShadow = shadowLevel === 0 ? 0 : fast ? Math.min(shadowLevel, 1) : shadowLevel;
  renderer.draw({
    viewProj, planes, eye, focus: (flight || fast) ? undefined : near, shadowMode: effectiveShadow, time: clock,
    people: piloting ? height < 160 : street_ || orbit.dist < 520,
    fogStart: (piloting ? 300 + height * 2 : street_ ? 150 : orbit.dist * 1.15 + 150) * (atmo?.fogStart ?? 1),
    fogRange: (piloting ? 2000 + height * 6 : street_ ? 800 : orbit.dist * 2.4 + 1200) * (atmo?.fogRange ?? 1),
    highlight, drone: piloting ? droneFrame(inside) : null,
  });
  if (story) story.paint(viewProj, eye);
  else if (relabel) placeLabels(viewProj, eye);
  $('needle').style.transform = `rotate(${piloting ? -drone.yaw : street_ ? -street.yaw : orbit.azimuth}rad)`;
}

// ---------------------------------------------------------------------------------- gestures

const pointers = new Map();
let gesture = null, lastTap = 0;

function stopMotion() {
  flight = null;
  spin.azimuth = spin.elevation = 0;
}

function rayThrough(x, y) {
  const { viewProj, eye } = matrices();
  const inverse = invert(viewProj);
  const rect = canvas.getBoundingClientRect();
  const nx = (x - rect.left) / rect.width * 2 - 1, ny = 1 - (y - rect.top) / rect.height * 2;
  const p = [0, 1, 2, 3].map(r => inverse[r] * nx + inverse[4 + r] * ny + inverse[8 + r] * 0.5 + inverse[12 + r]);
  const dir = [p[0] / p[3] - eye[0], p[1] / p[3] - eye[1], p[2] / p[3] - eye[2]];
  const l = Math.hypot(...dir);
  return { origin: eye, dir: dir.map(v => v / l) };
}

function pan(dx, dy) {
  const scale = orbit.dist / canvas.clientHeight;
  const c = Math.cos(orbit.azimuth), s = Math.sin(orbit.azimuth);
  const ahead = dy / Math.max(0.35, Math.sin(orbit.elevation));
  const { bounds } = current.geo;
  orbit.x = clamp(orbit.x - (c * dx + s * ahead) * scale, bounds.minX - 200, bounds.maxX + 200);
  orbit.z = clamp(orbit.z - (-s * dx + c * ahead) * scale, bounds.minZ - 200, bounds.maxZ + 200);
}

function zoom(factor) {
  if (story) { story.zoom(factor); dirty = true; return; }
  if (mode === 'street') return;
  if (piloting) { look.zoom = clamp(look.zoom * factor, 0.5, 4); dirty = true; return; }
  orbit.dist = clamp(orbit.dist * factor, 70, 4200);
  dirty = true;
}

function tap(x, y) {
  if (story) return;                               // the walk has no cards to open
  const { origin, dir } = rayThrough(x, y);
  const { hit, distance } = castRay(origin, dir);
  const ground = groundHit(origin, dir);
  const now = performance.now(), twice = now - lastTap < 320;
  lastTap = now;
  if (piloting) {                                  // a double tap looks straight ahead again
    if (twice) Object.assign(look, { yaw: 0, pitch: 0, zoom: 1 });
    dirty = true;
    return;
  }
  if (mode === 'street') {
    const t = Math.min(ground, distance - 2, 90);
    if (Number.isFinite(t) && t > 1) walking = { x: origin[0] + dir[0] * t, z: origin[2] + dir[2] * t };
    closeCard();
    return;
  }
  if (twice && Number.isFinite(Math.min(ground, distance))) {
    const t = Math.min(ground, distance);
    flyTo({ x: origin[0] + dir[0] * t, z: origin[2] + dir[2] * t, y: 0, dist: Math.max(70, orbit.dist * 0.45) }, 0.9);
    return;
  }
  if (hit < 0) { select(-1); closeCard(); return; }
  select(hit);
  const known = current.meta.landmarks.find(l => l.i === hit);
  const named = current.meta.names.find(n => n[0] === hit);
  const height = current.geo.pick.heights[hit];
  showCard(known ? known.label : named ? named[1] : 'Bâtiment sans nom', known ? 'Monument' : 'Bâtiment',
           `Environ ${Math.round(height)} m de haut.`);
  openPlace = { i: hit };
}

for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) {
  window.addEventListener(type, () => { touched = performance.now(); }, { passive: true, capture: true });
}

canvas.addEventListener('pointerdown', event => {
  if (!current) return;
  canvas.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  stopMotion();
  if (pointers.size === 1) {
    gesture = { x: event.clientX, y: event.clientY, at: performance.now(), moved: 0,
                pan: event.button === 2 || event.shiftKey };
  }
});

canvas.addEventListener('pointermove', event => {
  const point = pointers.get(event.pointerId);
  if (!point || !current) return;
  const dx = event.clientX - point.x, dy = event.clientY - point.y;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const before = { d: Math.hypot(a.x - b.x, a.y - b.y), angle: Math.atan2(b.y - a.y, b.x - a.x) };
    point.x = event.clientX; point.y = event.clientY;
    const d = Math.hypot(a.x - b.x, a.y - b.y), angle = Math.atan2(b.y - a.y, b.x - a.x);
    if ((piloting || story) && before.d > 10 && d > 10) zoom(before.d / d);
    else if (mode !== 'street' && before.d > 10 && d > 10) {
      zoom(before.d / d);
      let turn = angle - before.angle;
      turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
      orbit.azimuth += turn;
      pan(dx / 2, dy / 2);
    }
    if (gesture) gesture.moved = 99;
    dirty = true;
    return;
  }
  point.x = event.clientX; point.y = event.clientY;
  if (!gesture) return;
  gesture.moved += Math.abs(dx) + Math.abs(dy);
  if (piloting) {                                  // inside, grab the view; outside, orbit the drone
    const way = view === 'chase' ? 1 : -1;
    look.yaw += dx * 0.005 * way;
    look.pitch = clamp(look.pitch + dy * 0.0035, -1, 1.2);
  } else if (story) {
    story.drag(dx, dy);
  } else if (mode === 'street') {
    street.yaw -= dx * 0.0045;
    street.pitch = clamp(street.pitch + dy * 0.0035, -0.6, 1.25);
  } else if (gesture.pan) {
    pan(dx, dy);
  } else {
    spin.azimuth = -dx * 0.0055;
    spin.elevation = dy * 0.004;
    orbit.azimuth += spin.azimuth;
    orbit.elevation = clamp(orbit.elevation + spin.elevation, 0.12, 1.5);
    gesture.moveAt = performance.now();
    spin.pending = { azimuth: spin.azimuth, elevation: spin.elevation };
    spin.azimuth = spin.elevation = 0;
  }
  dirty = true;
});

function release(event) {
  if (!pointers.delete(event.pointerId) || pointers.size) return;
  if (!gesture) return;
  const now = performance.now();
  if (event.type === 'pointerup' && gesture.moved < 9 && now - gesture.at < 400) tap(event.clientX, event.clientY);
  else if (spin.pending && gesture.moveAt && now - gesture.moveAt < 80 && mode !== 'street' && !piloting) {
    Object.assign(spin, spin.pending);                  // keep turning after a flick
  }
  spin.pending = null;
  gesture = null;
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('contextmenu', event => event.preventDefault());
canvas.addEventListener('wheel', event => {
  event.preventDefault();
  stopMotion();
  zoom(Math.exp(event.deltaY * 0.0012));
}, { passive: false });
document.addEventListener('gesturestart', event => event.preventDefault());   // Safari page zoom

const forward = $('walk');
forward.addEventListener('pointerdown', event => { event.preventDefault(); forward.setPointerCapture(event.pointerId); walking = 'forward'; });
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  forward.addEventListener(type, () => { if (walking === 'forward') walking = null; });
}
forward.addEventListener('contextmenu', event => event.preventDefault());

// two thumbsticks, each a disc whose knob follows the finger and springs back
for (const [name, value] of Object.entries(sticks)) {
  const pad = $('stick-' + name), knob = pad.querySelector('i');
  let held = null;
  const move = event => {
    const box = pad.getBoundingClientRect(), reach = box.width * 0.36;
    let x = (event.clientX - box.left - box.width / 2) / reach, y = (event.clientY - box.top - box.height / 2) / reach;
    const far = Math.max(1, Math.hypot(x, y));
    value.x = x / far;
    value.y = y / far;
    knob.style.transform = `translate(${value.x * reach}px, ${value.y * reach}px)`;
  };
  const drop = () => { held = null; value.x = value.y = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerdown', event => {
    event.preventDefault();
    held = event.pointerId;
    pad.setPointerCapture(held);
    move(event);
  });
  pad.addEventListener('pointermove', event => { if (event.pointerId === held) move(event); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    pad.addEventListener(type, event => { if (event.pointerId === held) drop(); });
  }
  pad.addEventListener('contextmenu', event => event.preventDefault());
}

const FLIGHT_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'ArrowUp', 'ArrowDown',
                             'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight']);
window.addEventListener('keydown', event => {       // `code` is the key's position, so ZQSD works on AZERTY
  if (!piloting || !$('sheet').hidden || event.metaKey || event.ctrlKey || event.altKey) return;
  if (FLIGHT_KEYS.has(event.code)) { event.preventDefault(); keys.add(event.code); }
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());

canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  lost = true;
  quality = Math.min(quality, SHARP);                 // a phone short of memory gets the lighter picture
  ceiling = quality;
});
canvas.addEventListener('webglcontextrestored', () => {
  renderer.init();
  lost = false;
  if (current) {
    renderer.load(current.geo, current.district.mood, current.city.id, current.district.id);
    if (own) { Object.assign(renderer.scene, own); renderer.setAmbiance(ambiance); }
    renderer.setTraffic(traffic);
  }
  dirty = true;
});
document.addEventListener('visibilitychange', () => {
  dirty = true;
  last = touched = performance.now();
});
// Browser back/forward and manually edited deep links change the hash without a reload.
window.addEventListener('hashchange', () => {
  if (!index || !current || piloting || STORY || !location.hash) return;
  const [cityId, districtId] = location.hash.replace(/^#/, '').split('/');
  const city = index.cities.find(c => c.id === cityId);
  const district = city?.districts.find(d => d.id === districtId);
  if (!district || (city.id === current.city.id && district.id === current.district.id)) return;
  open(city, district);
});
window.addEventListener('resize', () => { dirty = true; for (const l of labels) l.width = 0; });

// ---------------------------------------------------------------------------------- panels

let sheetCity = null;

function openSheet() {
  sheetCity = current ? current.city : index.cities[0];
  $('search').value = '';
  fillSheet();
  $('sheet').hidden = false;
}

function closeSheet() {
  $('sheet').hidden = true;
  $('search').blur();
}

function fillSheet() {
  const tabs = $('cities');
  tabs.replaceChildren(...index.cities.map(city => {
    const tab = document.createElement('button');
    tab.textContent = city.name;
    tab.setAttribute('aria-pressed', city === sheetCity);
    tab.onclick = () => { sheetCity = city; $('search').value = ''; fillSheet(); };
    return tab;
  }));
  const list = $('list'), query = plain($('search').value.trim());
  const row = (title, detail, onclick, active) => {
    const button = document.createElement('button');
    const name = document.createElement('span'), info = document.createElement('small');
    name.textContent = title;
    info.textContent = detail;
    button.append(name, info);
    button.onclick = onclick;
    if (active) button.setAttribute('aria-current', 'true');
    return button;
  };
  if (!query) {
    list.replaceChildren(...sheetCity.districts.map(district => row(
      district.name, number(district.buildings) + ' bâtiments', () => open(sheetCity, district),
      current && current.district.id === district.id)));
    return;
  }
  const found = [];
  for (const city of index.cities) {
    for (const district of city.districts) {
      if (plain(district.name + ' ' + city.name).includes(query)) {
        found.push(row(district.name, city.name, () => open(city, district)));
      }
    }
  }
  if (current) {
    const { meta, geo, district } = current;
    const known = new Set([...meta.landmarks.map(l => plain(l.label)), ...meta.pois.map(p => plain(p.name))]);
    const hits = [
      ...meta.landmarks.map(l => [l.label, 'Monument', () => visit(l, 'landmark')]),
      ...meta.pois.map(p => [p.name, categoryName(p.category), () => visit(p, 'poi')]),
      ...meta.names.filter(([, name]) => !known.has(plain(name))).map(([i, name]) => [name, 'Bâtiment · ' + district.name, () => {
        const k = geo.pick.starts[i];
        if (mode !== 'overview') setMode('overview', true);
        visit({ i, name, x: geo.pick.coords[k * 2], z: geo.pick.coords[k * 2 + 1] }, 'building');
      }]),
    ].filter(([name]) => plain(name).includes(query)).slice(0, 40);
    found.push(...hits.map(([name, detail, go]) => row(name, detail, () => { closeSheet(); go(); })));
  }
  if (!found.length) {
    const empty = document.createElement('p');
    empty.textContent = 'Rien ne correspond dans ce quartier.';
    found.push(empty);
  }
  list.replaceChildren(...found);
}

async function saveOffline() {
  const button = $('offline');
  const files = index.cities.flatMap(c => c.districts.flatMap(districtFiles));
  button.disabled = true;
  try {
    await navigator.serviceWorker.ready;
    const cache = await caches.open(CACHE);
    for (let i = 0; i < files.length; i++) {
      await cache.add(files[i]);
      button.textContent = `Enregistrement… ${Math.round((i + 1) / files.length * 100)} %`;
    }
    button.textContent = 'Les 7 villes sont disponibles hors ligne';
  } catch {
    button.textContent = 'Échec : réessayer avec une connexion';
    button.disabled = false;
  }
}

$('where').onclick = openSheet;
$('find').onclick = () => { openSheet(); $('search').focus(); };
$('sheet-close').onclick = closeSheet;
$('search').addEventListener('input', fillSheet);
$('card-close').onclick = () => { closeCard(); select(-1); };
/// The sky the city is seen under: 'day', 'golden' or 'evening'.
function setAmbiance(name) {
  ambiance = AMBIANCES[name] ? name : 'day';
  goldenHour = ambiance === 'golden';
  const btn = $('golden');
  btn.setAttribute('aria-pressed', ambiance !== 'day');
  btn.setAttribute('aria-label', 'Ambiance : ' + AMBIANCES[ambiance]);
  btn.title = 'Ambiance : ' + AMBIANCES[ambiance];
  btn.dataset.mood = ambiance;
  if (renderer) renderer.setAmbiance(ambiance);
  dirty = true;
}

function setGoldenHour(enabled) { setAmbiance(enabled ? 'golden' : 'day'); }

$('golden').onclick = () => { const order = Object.keys(AMBIANCES); setAmbiance(order[(order.indexOf(ambiance) + 1) % order.length]); };
if (ambiance !== 'day') setAmbiance(ambiance);
$('info').onclick = () => { $('about').hidden = false; };
$('about-close').onclick = () => { $('about').hidden = true; };
$('compass').onclick = () => {
  if (piloting) { drone.yaw = drone.camYaw = look.yaw = 0; }
  else if (mode === 'street') street.yaw = 0;
  else flyTo({ azimuth: 0 }, 0.6);
  dirty = true;
};
for (const button of document.querySelectorAll('#modes button')) button.onclick = () => setMode(button.dataset.mode);
$('offline').onclick = saveOffline;

// Share: native sheet when offered, otherwise clipboard, with a discreet 2-second confirmation.
async function shareDistrict() {
  if (!current) return;
  const url = new URL(location.href);
  url.searchParams.set('utm_source', 'share');
  url.searchParams.set('utm_medium', 'web');
  url.hash = current.city.id + '/' + current.district.id;
  const method = navigator.share ? 'native' : 'clipboard';
  track('share_click', { method });
  try {
    if (navigator.share) {
      await navigator.share({ title: `MetaCity — Visite 3D de ${current.district.name}`, url: url.href });
    } else {
      await navigator.clipboard.writeText(url.href);
    }
    const note = $('share-note');
    note.textContent = navigator.share ? 'Partagé' : 'Lien copié';
    note.hidden = false;
    clearTimeout(shareTimer);
    shareTimer = setTimeout(() => { note.hidden = true; }, 2000);
  } catch { /* a cancelled native share is not an error */ }
}
let shareTimer = 0;
$('share').onclick = shareDistrict;

// ---------------------------------------------------------------------------------- start

// The embeddable preview drops the chrome, keeps only the district name, modes, canvas and CTA.
if (EMBED) {
  document.body.classList.add('embed');
  $('install').hidden = true;
  $('about').hidden = true;
  $('info').hidden = true;
  $('find').hidden = true;
  $('compass').hidden = true;
  $('golden').hidden = true;
  $('card').hidden = true;
  $('sheet').hidden = true;
}
startAnalytics();
loadPartners().catch(() => {});
const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const apple = /iphone|ipad|ipod/i.test(navigator.userAgent);
if (apple && !standalone && !store.get('mc-hint') && !EMBED) $('install').hidden = false;
$('install-close').onclick = () => { $('install').hidden = true; store.set('mc-hint', '1'); };

if ('serviceWorker' in navigator && canCache) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    try { story?.save(); } catch { /* ignore save error on reload */ }
    location.reload();
  });
  navigator.serviceWorker.register('sw.js')
    .then(reg => reg.update?.().catch(() => {}))
    .catch(error => console.warn('offline mode unavailable', error));
} else {
  $('offline').hidden = true;
}

(async () => {
  try {
    renderer = new Renderer(canvas, TIER);
    renderer.goldenHour = goldenHour;
    renderer.evening = ambiance === 'evening';
  } catch (error) {
    console.error(error);
    progress(error.message === 'webgl2' ? 'Ce navigateur ne sait pas afficher la 3D (WebGL 2 requis : iOS 15 ou plus récent).'
                                        : 'La 3D n’a pas pu démarrer : ' + error.message, 0);
    return;
  }
  requestAnimationFrame(frame);
  try {
    index = await (await fetchChecked('data/index.json')).json();
  } catch (error) {
    console.error(error);
    progress('Impossible de joindre MetaCity. Vérifiez la connexion et rouvrez la page.', 0);
    return;
  }
  const startPath = PARAMS.has('city') || PARAMS.has('district') ? '' : location.hash || store.get('mc-last') || 'tokyo/Shibuya';
  const { city, district } = STORY ? storyGround() : findDistrict(startPath);
  await open(city, district);
  if (STORY && current) await startStory().catch(error => console.error(error));
})();

// inside the app, the native header already names the district: the instruments take that corner
if (location.protocol === 'metacity-web:') document.body.classList.add('in-app');

// for checking the view from the console
window.metacity = {
  get state() {
    return { mode, orbit: { ...orbit }, street: { ...street }, district: current?.district.id, quality, goldenHour,
             drone: piloting ? { view, x: drone.x, y: drone.y, z: drone.z, yaw: drone.yaw, speed: drone.speed } : null };
  },
  fly(values = {}) {
    if (!piloting) setMode('drone');
    modeBlend = null;
    if (values.view) { view = values.view; syncFlight(); }
    for (const key of ['x', 'y', 'z', 'yaw']) if (key in values) drone[key] = values[key];
    drone.camYaw = drone.yaw;
    if (values.look) Object.assign(look, values.look);
    for (const [name, value] of Object.entries(values.sticks || {})) Object.assign(sticks[name], value);
    dirty = true;
  },
  look(values) { flight = null; modeBlend = null; Object.assign(orbit, values); dirty = true; },
  walk(values) { setMode('street'); modeBlend = null; Object.assign(street, values); $('card').hidden = true; dirty = true; },
  advance(seconds = 1) { clock += seconds; traffic.step(seconds); renderer.setTraffic(traffic); draw(); },
  /// Flies on without waiting for the screen.
  run(seconds = 1) { for (let t = 0; t < seconds && piloting; t += 1 / 30) drone.step(1 / 30, controls(), world); readAt = 0; readInstruments(performance.now()); draw(); },
  redraw() { dirty = true; },
  /// Where the moving things of one kind are, and which way they head.
  movers(kind) {
    const { near, far } = traffic.lists[KINDS.indexOf(kind)];
    return [near, far].flatMap(list => Array.from({ length: list.count }, (_, i) => {
      const [x, y, z, , dx, dz] = list.data.subarray(i * FLOATS, i * FLOATS + 6);
      return { x, y, z, yaw: Math.atan2(dx, -dz) };
    }));
  },
  visit(label) { const l = labels.find(x => x.text === label); if (l) visit(l.item, l.kind); return !!l; },
  setMode,
  setGoldenHour,
  setAmbiance,
  open(path) { const found = findDistrict(path); return open(found.city, found.district); },
};
