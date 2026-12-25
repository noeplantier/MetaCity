// Meta City: Island Story. The game's own page: it opens a town of Bali, draws it, and hands it to the story (story.js).
// Nothing here or below is shared with the MetaCity viewer: this folder stands by itself.
import { Renderer, perspective, lookAt, multiply, frustum } from './renderer.js';
import { Traffic, KINDS, FLOATS } from './traffic.js';
import { getLookProfile } from './look.js';
import { loadCity, LANDS } from './cities.js';
import { tidy } from './tidy.js';
import { reserved } from './disorder.js';
import { Pavements, lift } from './pavement.js';
import { MAP, mapBox, roadMap } from './roads.js';
import { keepers } from './streetlife.js';
import { STROKES } from './streetware.js';

const $ = id => document.getElementById(id);
const canvas = $('view');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const store = {
  get: key => { try { return localStorage.getItem(key); } catch { return null; } },
  set: (key, value) => { try { localStorage.setItem(key, value); } catch { /* private browsing */ } },
};
const CACHE = 'island-61';                            // the same name as in sw.js
const canCache = 'caches' in window && window.isSecureContext;
const PARAMS = new URLSearchParams(location.search);
const DEBUG = PARAMS.get('debug') === '1';
const QUARTERS = { Biaung: 'Sanur' };                 // quarters too far to walk to, and the town each belongs to: a ground of their own (data/story/)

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
let dirty = true;
let lost = false, own = null;             // `own`: what the scene of a town has besides the district's, given again with a new 3D context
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

// ---------------------------------------------------------------------------------- loading

const worker = new Worker('js/worker.js');
let job = null;
worker.onmessage = ({ data }) => { if (data.error) job.reject(new Error(data.error)); else job.resolve(data.district); };

/// The shapes of the district, worked out aside (worker.js). `walk`: how the town's streets are planned.
const build = (buffer, city, pois, profile, walk) => new Promise((resolve, reject) => {
  job = { resolve, reject };
  worker.postMessage({ id: 1, buffer, city, pois, profile, walk }, [buffer]);
});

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
/// The ground to open: that of a town, or that of a quarter under its town's light.
function groundOf(name) {
  const city = index.cities[0], wanted = [...city.districts.map(d => d.id), ...Object.keys(QUARTERS)].find(t => t.toLowerCase() === (name || '').toLowerCase()) || 'Canggu';
  const home = QUARTERS[wanted], district = city.districts.find(d => d.id === (home || wanted));
  return { city, district: home ? { ...district, id: wanted, name: wanted, ground: 'story/' + wanted, home } : district };
}

/// In a town with a plan of its streets: pavements along the busy ones (pavement.js), and what stands on them or before a
/// shop put at their height. Answers the height of the ground with them.
function pave(geo, town, land) {
  const box = mapBox(town.area);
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
  progress('Chargement de ' + district.name + '…', 0.15);
  const files = [`data/${district.ground || district.id}.bin`, `data/${district.ground || district.id}.json`];
  const [buffer, meta, its] = await Promise.all([
    fetchChecked(files[0]).then(r => r.arrayBuffer()),
    fetchChecked(files[1]).then(r => r.json()),
    loadCity(district.id, path => fetchChecked(path).then(r => r.json())),
  ]);
  progress('Construction de ' + district.name + '…', 0.55);
  town = its;
  const look = getLookProfile(city.id, district.id), plan = town.plan.length ? { plan: town.plan, keep: reserved(town), letters: STROKES, area: town.area } : true;
  const geo = await build(buffer, city.id, meta.pois, look, plan);
  progress('Lumières et ombres…', 0.85);
  await new Promise(resolve => setTimeout(resolve, 30));      // let the bar paint
  let ground = groundFrom(geo.terrain);
  // nothing stands in a wall, and the streets are as untidy as the town's own file says
  tidy(geo, ground, town.area, { rules: town.streets.disorder, living: town.streets.living, keep: reserved(town), beach: town.beach, rows: town.scene.rows, lines: town.scene.lines });
  town.scene.props.push(...geo.rows);
  if (geo.yards) ground = pave(geo, town, ground);
  renderer.load(geo, district.mood, city.id, district.id);
  own = { fields: LANDS[town.land], low: town.ambiance.golden, ridge: town.horizon && new Float32Array(town.horizon.flat()) };
  Object.assign(renderer.scene, own);
  traffic = new Traffic(geo.lanes, { city: city.id, districtId: district.id, ground, pois: meta.pois, water: geo.water,
                                     level: renderer.waterLevel, bounds: geo.bounds, signals: geo.signals, density: town.streets.traffic, ranked: !!geo.yards });
  if (geo.park) { geo.park(traffic.items, KINDS); geo.park = null; }
  traffic.fill(null, trafficBudget);
  renderer.setTraffic(traffic);
  current = { city, district, meta, geo, ground, look, grid: makeGrid(geo.pick) };
  touched = performance.now();
  document.title = `${district.name} · Island Story`;
  if (canCache) caches.open(CACHE).then(cache => cache.addAll(files)).catch(() => {});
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
/// Hands the view to the game.
async function start(asked) {
  const fade = $('story-fade');
  fade.hidden = false; void fade.offsetHeight; fade.classList.add('active');
  try {
    const [{ Story }, clearances] = await Promise.all([asked, fetchChecked('data/clearances.json').then(r => r.json()).catch(() => null)]);       // without it, no real brand
    storyWorld.clearances = clearances;
    story = new Story(storyWorld, town);
    dirty = true;
    $('loader').hidden = true;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));       // the first pictures settle behind the veil
  } finally {
    fade.classList.remove('active');
    setTimeout(() => { fade.hidden = true; }, 320);
  }
}

// ---------------------------------------------------------------------------------- frames

function matrices() {
  const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight), fov = (aspect < 1 ? 64 : 60) * Math.PI / 180;
  const { eye, target, up, near = 0.4 } = story.pose;
  return { viewProj: multiply(perspective(fov, aspect, near || 0.4, 6000), lookAt(eye, target, up)), eye, fov };
}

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
  if (!story || lost || document.hidden || renderer.gl.isContextLost()) return;       // a frame may come before the word that the 3D is gone
  const played = story.step(Math.min(0.05, elapsed / 1000), now), moving = !!played && played !== 'alive', fast = moving || pointers.size > 0;
  if (played) touched = now;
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
  applyBudget(Math.max(performance.now() - workStart, moving ? elapsed : 0));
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
  quality = Math.min(quality, SHARP);                 // a phone short of memory gets the lighter picture
  ceiling = quality;
});
canvas.addEventListener('webglcontextrestored', () => {
  renderer.init();
  lost = false;
  if (current) {
    renderer.load(current.geo, current.district.mood, current.city.id, current.district.id);
    Object.assign(renderer.scene, own); renderer.setAmbiance(ambiance);
    renderer.setTraffic(traffic);
  }
  dirty = true;
});
document.addEventListener('visibilitychange', () => { dirty = true; last = touched = performance.now(); });
window.addEventListener('resize', () => { dirty = true; });

/// The sky the town is seen under: 'day', 'golden' or 'evening'.
function setAmbiance(name) {
  ambiance = SKIES.has(name) ? name : 'day';
  renderer?.setAmbiance(ambiance);
  dirty = true;
}

// ---------------------------------------------------------------------------------- start

if (location.protocol === 'metacity-web:') document.body.classList.add('in-app');       // inside the iOS app
if ('serviceWorker' in navigator && canCache) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    try { story?.save(); } catch { /* the page is about to go */ }
    location.reload();
  });
  navigator.serviceWorker.register('sw.js').then(reg => reg.update?.().catch(() => {})).catch(error => console.warn('offline mode unavailable', error));
}

(async () => {
  const asked = import('./story.js');               // its hundred modules come while the town is built
  asked.catch(() => {});
  try {
    renderer = new Renderer(canvas, TIER);
  } catch (error) {
    console.error(error);
    progress(error.message === 'webgl2' ? 'Ce navigateur ne sait pas afficher la 3D (WebGL 2 requis : iOS 15 ou plus récent).'
                                        : 'La 3D n’a pas pu démarrer : ' + error.message, 0);
    return;
  }
  requestAnimationFrame(frame);
  try {
    index = await (await fetchChecked('data/index.json')).json();
    const { city, district } = groundOf(PARAMS.get('town'));
    await open(city, district);
    await start(asked);
  } catch (error) {
    console.error(error);
    progress('Impossible de charger le jeu. Vérifie la connexion et rouvre la page.', 0);
  }
})();

// for checking the game from the console, and its tests
window.metacity = {
  get state() { return { district: current?.district.id, quality, ambiance }; },
  advance(seconds = 1) { clock += seconds; traffic.step(seconds); renderer.setTraffic(traffic); draw(); },
  redraw() { dirty = true; },
  setAmbiance,
};
