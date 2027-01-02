// Checks of the Island Story (web/island/) that need no browser: node --test tools/test_island.mjs
// (CI runs them on every pull request). What needs a browser is played by story-play.mjs and the other suites; the viewer's own checks are in test_web.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decodeModel, parseGLB, variety } from '../web/island/js/glb.js';
import { paintSurfaces, painted, SIZE, LAYERS } from '../web/island/js/surfaces.js';
import { Renderer, forNight, GRADES, LIT, SKIES, unTone } from '../web/island/js/renderer.js';
import { ModelLayer, PLANTED, Stage, withSigns } from '../web/island/js/models.js';
import { BARE, IDS, QUARTERS, TOWNS, everyone, groundOf, mapOf, partsOf } from './cities-lib.mjs';
import { FACES, INTERACTIONS, LANDS, PARTS, PLACE_KINDS, PLAYS, SHOWN, STREETS, assemble, check, folder } from '../web/island/js/cities.js';
import { named, shown } from '../web/island/js/town.js';
import { Coast, Inland, OPEN as SEAWARD, distances } from '../web/island/js/coast.js';
import { beer, CEILING, cleared, DEEDS, Economy, FEE, GOODS, KINDS as PAYMENTS, NOTES, RITUAL, haggle, moved, notes, price, purse, rp, tradable } from '../web/island/js/economy.js';
import { EASE, LAG, RATE, drink, ease, eyes, perlin, slur, sober, sobriety, tipsy, weave } from '../web/island/js/drunk.js';
import { Story, namePlace } from '../web/island/js/story.js';
import { Lens } from '../web/island/js/lens.js';
import { FIELDFUL, FLOWERS, LABELS, NOTES as TONES, PLAY_PROPS, Play, catchOf, fly, gust, habits, phrase } from '../web/island/js/activities.js';
import { fineShapes } from '../web/island/js/refine.js';
import { CROWNS, KIND_OF, PLANTS, Wild, ball, plant as growShape, shrunk } from '../web/island/js/wild.js';
import { Drive, GRIP, TYPES, advance, footing, machine, outline, swell } from '../web/island/js/drive.js';
import { ROOF, SILL, Wheels } from '../web/island/js/wheels.js';
import { Bodies, CORE, GIRTH, part } from '../web/island/js/bodies.js';
import { MASS as WEIGHT, SLIDE, box as boxOf, eases, meet as meets } from '../web/island/js/impact.js';
import { BICYCLE, CADENCE, GEAR, bicycle } from '../web/island/js/bicycle.js';
import { SEA_PROPS, STACK } from '../web/island/js/seaware.js';
import { SURF_PROPS } from '../web/island/js/surfware.js';
import { Surfers, checkSurf, waterAt, waveAt } from '../web/island/js/surfers.js';
import { decked } from '../web/island/js/brink.js';
import { BOAT, BOAT_PROPS, BOAT_WORDS } from '../web/island/js/boatware.js';
import { MINUTE, Passage, SHUT, STAY, checkBoats, checkPort, clock, nextOf, phase, sailings, ticketOf } from '../web/island/js/boats.js';
import { BAR_BIG, BAR_LIGHTS, BAR_PROPS, BAR_RESTS } from '../web/island/js/barware.js';
import { PUTIN_BIG, PUTIN_COVERS, PUTIN_FEET, PUTIN_FLOORS, PUTIN_LIGHTS, PUTIN_PROPS, PUTIN_RESTS } from '../web/island/js/putinware.js';
import { WRITTEN, roadSign, span, writable } from '../web/island/js/signs.js';
import { HOME, LIFE, PACE, arrival, called as ridden, gathered, joined, moved as resettled, parted, place as opinions } from '../web/island/js/quarters.js';
import { DRINKS, SERVED, menuOf } from '../web/island/js/stores.js';
import { PLANTS as ROWED, setOut, stretch, thinned } from '../web/island/js/seafront.js';
import { Promenade, beside, checkPromenade } from '../web/island/js/promenade.js';
import { RIDE_PROPS } from '../web/island/js/props3d.js';
import { BREATH, Crew, dressed, lain, personShape, gait, posture, rolled, seatedLegs, skeleton } from '../web/island/js/characters.js';
import { EASY, RUN, Steps, cycle, measured } from '../web/island/js/gait.js';
import { GESTURES, PALM, wrist } from '../web/island/js/gestures.js';
import { animalShape, beasts, garden, plants, plantShape, SOLID_ANIMALS } from '../web/island/js/animals.js';
import { FLOATS, KINDS } from '../web/island/js/traffic.js';
import * as V from '../web/island/js/vitals.js';
import { TRAINING, routine, stance } from '../web/island/js/training.js';
import { gymAt } from '../web/island/js/gymyard.js';
import { GYM_WARE, weight } from '../web/island/js/gymware.js';
import { HELD_PROPS } from '../web/island/js/gestures.js';
import { TOWN_PROPS, ware } from '../web/island/js/townware.js';
import { physique } from '../web/island/js/physique.js';
import { LOOKS, LUT, graded, luma, paintLook } from '../web/island/js/grade.js';
import { headTexel } from './people_atlas.mjs';
import { fitArea, marksOf } from '../web/island/js/atlas.js';
import { GLYPHS } from '../web/island/js/glyphs.js';
import { PAINTED, art } from '../web/island/js/goods-art.js';
import { ARC, HARMONIES, arcOf } from '../web/island/js/minimap.js';
import { metresAway } from '../web/island/js/hud.js';
import { PAD } from '../web/island/js/chart.js';
import { KULKUL, PECALANG_FINE, QUIET, VIOLENCE, Watch, drums } from '../web/island/js/kulkul.js';
import { Roam, reachOf } from '../web/island/js/roam.js';
import { HEROES, STYLES, HERO_SKINS, chosen, classic, outfit } from '../web/island/js/cast.js';
import { Crowd, Population, SPORTSWEAR, WARDROBE, Way, called, parade } from '../web/island/js/crowd.js';
import { Folk, far, towards } from '../web/island/js/folk.js';
import { DEEDS as DONE_TO, BANDS, Bonds, band, social } from '../web/island/js/bonds.js';
import { ACTS, Lives, Paths } from '../web/island/js/lives.js';
import { handing } from '../web/island/js/table.js';
import { servedAt } from '../web/island/js/kits.js';
import { LOCAL, chatter, ideas, opening, understand } from '../web/island/js/parley.js';
import { SUBJECTS, soulOf } from '../web/island/js/souls.js';
import { KIN, RESTS } from '../web/island/js/looks.js';
import { TERMS, TROUBLE, Voice } from '../web/island/js/voice.js';
import { CARS, carHalf } from '../web/island/js/cars.js';
import { SCOOTERS } from '../web/island/js/scooters.js';
import { LEFT, NAMES, RIDER_KINDS, TURN, fit, seated, typeOf } from '../web/island/js/riding.js';
import { build } from '../web/island/js/ridework.js';
import { ABOARD, FOLK, HELMETS, SEATED, SKINS, TROUSERS } from '../web/island/js/riders.js';
import { Obstacles, footprint } from '../web/island/js/obstacles.js';
import { ENV_PROPS, PLACE_PROPS, QUEST_PROPS } from '../web/island/js/props3d.js';
import { islandShapes } from '../web/island/js/island.js';
import { BUDGETS, imageSize } from './prep_asset.mjs';
import { Engaged, Engagement, NEXT, Watchdog } from '../web/island/js/engage.js';
import { handOf, inHand, placed as placedAt, reach } from '../web/island/js/arms.js';
import { FINDS, Hands, laid, palmed } from '../web/island/js/hands.js';
import { curled } from '../web/island/js/fingers.js';
import { measure } from '../web/island/js/tailor.js';
import { loadHuman } from '../web/island/js/human.js';
import { RETIRED, ahead, filesOf, printOf, written } from './island_files.mjs';
import { Pickup } from '../web/island/js/pickup.js';
import { HANDWORK, checkQuests } from '../web/island/js/story-quests.js';
import { Course, DARES, WAYS, checkDare, eased, flight, height, medal, purse as daringPurse, records, rival, seen } from '../web/island/js/daring.js';
import { Dares } from '../web/island/js/dares.js';
import { held as inBag, meant, needs, ring, stepped } from '../web/island/js/actions.js';
import { Pad, pushed } from '../web/island/js/pad.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB = path.join(ROOT, 'web', 'island');
const read = file => fs.readFileSync(path.join(WEB, file), 'utf8');

/// The files kept to play without a network (files.json, which the service worker goes by), and those kept once one went there.
function shell() {
  const { version, kept, asked } = JSON.parse(read('files.json'));
  return { list: Object.keys(kept), later: Object.keys(asked), version };
}

const models = () => fs.readdirSync(path.join(WEB, 'assets', 'models')).filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4)).sort();

test('every script parses', () => {
  for (const dir of ['web/island/js', 'web/island', 'tools'])
    for (const file of fs.readdirSync(path.join(ROOT, dir)))
      if (/\.m?js$/.test(file)) execFileSync(process.execPath, ['--check', path.join(ROOT, dir, file)], { stdio: 'pipe' });
});

test('files.json has the print of every file as it is now, and index.html the modules to fetch ahead', () => {
  assert.equal(read('files.json'), written(filesOf(WEB)), 'run: node tools/island_files.mjs');
  assert.equal(read('index.html'), ahead(WEB), 'run: node tools/island_files.mjs');
  const { list, later, version } = shell(), [, cache] = /const CACHE = '([^']+)'/.exec(read('js/main.js'));
  assert.equal(version, cache); assert.match(read('sw.js'), new RegExp(`const VERSION = '${version}'`));
  for (const name of ['index.html', 'app.css', 'js/main.js', 'js/story.js', 'js/worker.js', 'js/country.js', 'js/tailor.js', 'data/index.json', 'assets/LICENSES.txt', 'data/cities/canggu/people.json']) assert.ok(list.includes(name), name);
  for (const name of ['data/Canggu.bin', 'data/Canggu.json']) assert.ok(later.includes(name), name);
  assert.ok(![...list, ...later].some(name => ['sw.js', 'files.json'].includes(name)), 'neither the list nor who reads it is kept');
  const modules = [...read('index.html').matchAll(/modulepreload" href="js\/([\w-]+\.js)"/g)].map(m => m[1]);
  assert.ok(modules.length > 100 && modules.includes('story.js') && new Set(modules).size === modules.length && modules[0] === 'main.js');
});

test('every model is on the offline list', () => {
  const listed = shell().list.filter(e => e.startsWith('assets/models/')).map(e => e.slice(14, -4)).sort();
  assert.deepEqual(listed, models().filter(name => !RETIRED.includes(name)));
});

test('every script a listed script imports is listed too', () => {
  const { list } = shell(), missing = new Set();
  for (const entry of list.filter(e => e.startsWith('js/') && e.endsWith('.js')))
    for (const [, target] of read(entry).matchAll(/(?:\bfrom\s+|\bimport(?:Scripts)?\s*\(\s*|\bimport\s+|new URL\(\s*)['"]([^'":]+\.js)['"]/g)) {
      const name = path.posix.join(path.posix.dirname(entry), target);
      if (!list.includes(name)) missing.add(`${entry} -> ${name}`);
    }
  assert.deepEqual([...missing], []);
});

test('the page and the service worker name the same cache', () => {
  assert.equal(read('js/main.js').match(/const CACHE = '([^']+)'/)[1], shell().version);
});

test('every model has a licence line, and every line a model', () => {
  const lines = read('assets/LICENSES.txt').split('\n').filter(l => l.startsWith('models/'));
  for (const line of lines) assert.equal(line.split(' | ').filter(Boolean).length, 5, `incomplete licence line: ${line}`);
  assert.deepEqual(lines.map(l => l.split(' | ')[0].slice(7, -4)).sort(), models());
});

test('every model is within its budget', () => {
  for (const name of models()) {
    const file = fs.readFileSync(path.join(WEB, 'assets', 'models', name + '.glb'));
    const { json, bin } = parseGLB(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
    const kind = name.endsWith('_far') ? 'far' : /^(man|woman)(_|$)/.test(name) ? 'character' : /^(jukung|jukung_beached|lantern_post|terrace|gebogan|tedung_hand|basket_.*)$/.test(name) ? 'close' : 'prop';
    const triangles = json.meshes.flatMap(m => m.primitives).reduce((n, p) => n + json.accessors[p.indices].count / 3, 0);
    assert.ok(triangles <= BUDGETS[kind].triangles && triangles >= (BUDGETS[kind].least || 0), `${name}: ${triangles} triangles`);
    assert.ok(file.length <= BUDGETS[kind].bytes, `${name}: ${file.length} bytes`);
    for (const image of json.images || []) {
      const view = json.bufferViews[image.bufferView];
      const [w, h] = imageSize(bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength));
      assert.ok(Math.max(w, h) <= BUDGETS[kind].texture, `${name}: texture ${w}x${h}`);
    }
  }
});

// ------------------------------------------------------------------------------------------------ the people

const PEOPLE = ['man', 'man_shorts', 'woman'];
const SKIN = 1, HAIR = 4;
const person = name => {
  const file = fs.readFileSync(path.join(WEB, 'assets', 'models', name + '.glb'));
  const buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  const model = decodeModel(buffer), n = model.position.length / 3;
  const vertex = Array.from({ length: n }, (_, i) => ({ x: model.position[i * 3], y: model.position[i * 3 + 1], z: model.position[i * 3 + 2],
    u: model.uv[i * 2], v: model.uv[i * 2 + 1], slot: Math.round(model.color[i * 4 + 3] * 8), region: Math.floor(model.uv[i * 2] / 10 + 0.001) }));
  const triangles = Array.from({ length: model.index.length / 3 }, (_, t) => [0, 1, 2].map(k => vertex[model.index[t * 3 + k]]));
  return { model, vertex, triangles, gltf: parseGLB(buffer) };
};

test('a person is one mesh, so one draw call', () => {
  for (const name of PEOPLE.flatMap(n => [n, n + '_far']))
    assert.equal(person(name).gltf.json.meshes.flatMap(m => m.primitives).length, 1, name);
});

test('no triangle of a person mixes two paints, and hair is not a paint at all', () => {
  for (const name of PEOPLE.flatMap(n => [n, n + '_far'])) {
    const { triangles, vertex } = person(name);
    assert.equal(triangles.filter(([a, b, c]) => a.slot !== b.slot || a.slot !== c.slot).length, 0, `${name}: paints bleed`);
    assert.equal(vertex.filter(v => v.slot === HAIR).length, 0, `${name}: hair belongs to the head's picture`);
    const head = vertex.filter(v => v.region === 9);
    assert.ok(head.length > 40 && head.every(v => v.slot === SKIN && v.v >= 0 && v.v <= 0.3751), `${name}: the head is not on the head's part of the atlas`);
    assert.ok(vertex.filter(v => v.region === 8).every(v => v.v >= 0.3749 && v.v <= 0.7501), `${name}: the torso strays out of its part of the atlas`);
  }
});

test('people have a head, shoulders and fingers of human measure', () => {
  for (const name of PEOPLE) {
    const { vertex, triangles } = person(name);
    const crown = Math.max(...vertex.map(v => v.y)), chin = Math.min(...vertex.filter(v => v.region === 9 && v.z < -0.07).map(v => v.y));
    const heads = crown / (crown - chin);
    assert.ok(heads >= 6.8 && heads <= 7.8, `${name}: ${heads.toFixed(2)} heads tall`);
    const shoulders = 2 * Math.max(...vertex.filter(v => v.y > 1.28 && v.y < 1.45).map(v => Math.abs(v.x))) / crown;
    const [narrow, broad] = name === 'woman' ? [0.25, 0.31] : [0.28, 0.34];
    assert.ok(shoulders >= narrow && shoulders <= broad, `${name}: shoulders ${shoulders.toFixed(3)} of the height`);
    // the finger ends of the right hand: how many separate pieces of surface reach down there
    const low = v => v.x > 0.18 && v.y > 0.7 && v.y < 0.775, group = new Map();
    const of = v => (group.get(v) === v ? v : (group.set(v, of(group.get(v))), group.get(v)));
    for (const corners of triangles.filter(t => t.every(low))) {
      for (const v of corners) if (!group.has(v)) group.set(v, v);
      for (const v of corners.slice(1)) group.set(of(v), of(corners[0]));
    }
    const fingers = new Set([...group.keys()].map(of)).size;
    assert.equal(fingers, 4, `${name}: ${fingers} fingers stand apart`);
  }
});

test('the six bodies share two 512 px pictures, one a sex', () => {
  const keys = {};
  for (const name of PEOPLE.flatMap(n => [n, n + '_far'])) {
    const { model } = person(name);
    assert.equal(model.paint, 2, name);
    assert.deepEqual(imageSize(model.image.bytes), [512, 512], name);
    (keys[name.startsWith('woman') ? 'woman' : 'man'] ||= new Set()).add(model.imageKey);
  }
  assert.deepEqual([keys.man.size, keys.woman.size], [1, 1]);
  assert.notDeepEqual([...keys.man], [...keys.woman]);
});

test('the face is painted where a face is', () => {
  assert.ok(headTexel([0, 1.65, -0.09], false)[0] < 0.1, 'hair on the forehead');
  assert.ok(headTexel([0, 1.72, -0.02], false)[0] > 0.9, 'a bald crown');
  assert.ok(headTexel([0, 1.62, 0.1], false)[0] > 0.9, 'a bald back of the head');
  assert.ok(headTexel([0.031, 1.617, -0.09], false)[1] > 0.9, 'no iris');
  assert.ok(headTexel([0.042, 1.617, -0.088], false)[2] > 0.5, 'no white of the eye');
  assert.ok(headTexel([0, 1.552, -0.095], true)[1] > 0.4 && headTexel([0, 1.535, -0.095], true)[1] < 0.2, 'no lips');
  const temple = [0.085, 1.655, -0.05];
  assert.ok(headTexel(temple, true)[0] > headTexel(temple, false)[0], 'her hair does not come down over the temples');
});

test('a crowd does not move as one', () => {
  const idle = Array.from({ length: 24 }, (_, i) => variety(i, 'idle', 3)), walk = Array.from({ length: 24 }, (_, i) => variety(i, 'walk', 3));
  assert.equal(new Set(idle.map(p => p.clip)).size, 3);
  assert.equal(new Set(walk.map(p => p.clip)).size, 2);
  assert.ok(new Set(idle.map(p => p.time.toFixed(2))).size > 20 && new Set(walk.map(p => p.time.toFixed(2))).size > 20);
  for (let seed = 0; seed < 24; seed++)                          // a walk only shifts: feet keep to the ground covered
    assert.ok(Math.abs(variety(seed, 'walk', 2).time - variety(seed, 'walk', 1).time - 1) < 1e-9);
  const known = new Set(person('man').gltf.json.animations.map(a => a.name));
  for (const pose of [...idle, ...walk]) assert.ok(known.has(pose.clip), `no clip ${pose.clip}`);
  assert.equal(new Set(person('woman').gltf.json.animations.map(a => a.name)).size, known.size);
});

test('every painted surface repeats without a seam and leaves the colour as it is on average', () => {
  const data = paintSurfaces();
  assert.equal(data.length, SIZE * SIZE * 2 * LAYERS.length);
  LAYERS.forEach((name, layer) => {
    const tone = (x, y) => data[(layer * SIZE * SIZE + y * SIZE + x) * 2];
    let sum = 0, squares = 0;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { sum += tone(x, y); squares += tone(x, y) ** 2; }
    const mean = sum / SIZE ** 2;
    assert.ok(Math.abs(mean - 128) < 2, `${name} averages ${mean.toFixed(1)}`);
    assert.ok(Math.sqrt(squares / SIZE ** 2 - mean ** 2) > 8, `${name} is flat`);
    for (const [axis, at] of [['across', tone], ['down', (x, y) => tone(y, x)]]) {
      const steps = Array.from({ length: SIZE }, (_, x) => {          // the average jump from one line of texels to the next
        let step = 0;
        for (let y = 0; y < SIZE; y++) step += Math.abs(at(x, y) - at((x + 1) % SIZE, y));
        return step / SIZE;
      });
      const seam = steps.pop();
      assert.ok(seam <= Math.max(...steps) * 1.05, `${name} shows a seam ${axis}: ${seam.toFixed(1)}`);
    }
  });
});

test('by day the viewer is never painted', () => {
  assert.equal(painted({}), false);
  assert.equal(painted({ stylized: false, goldenHour: false, evening: false }), false);
  for (const on of ['stylized', 'goldenHour', 'evening']) assert.equal(painted({ [on]: true }), true, on);
});

test('no shader reads the painted surfaces outside its switch', () => {
  let reads = 0;
  for (const file of ['js/renderer.js', 'js/models.js']) {
    const source = read(file), switched = [];
    for (const open of source.matchAll(/if \(uPaint > 0\.5[^{]*\{/g)) {
      let depth = 1, end = open.index + open[0].length;
      for (; depth > 0 && end < source.length; end++) depth += source[end] === '{' ? 1 : source[end] === '}' ? -1 : 0;
      switched.push([open.index, end]);
    }
    for (const use of source.matchAll(/texture(Grad)?\(uSurf/g)) {
      reads++;
      assert.ok(switched.some(([from, to]) => use.index > from && use.index < to), `${file} reads uSurf whatever the view, at ${use.index}`);
    }
  }
  assert.ok(reads >= 9, `only ${reads} reads found`);
  assert.match(read('js/renderer.js'), /^const float uPaint = 1\.0;/m);                      // the game's own ground is always painted
  assert.doesNotMatch(read('js/renderer.js'), /uniform1f\(p\.at\('uPaint'\)/, 'nothing is sent there: the people have ten vectors of that name, and to send them one number is an error with every picture');
});

test('the night changes nothing by day or by golden hour', () => {
  const renderer = read('js/renderer.js'), shaders = renderer + read('js/models.js');
  let apart = false, darkened = 0;
  for (const line of shaders.split('\n')) {                        // what only the night uses is left out by day
    if (/^#ifdef NIGHT/.test(line)) apart = true;
    else if (/^#(else|endif)/.test(line)) apart = false;
    else if (/NIGHT_AMBIENT|shine \+=|doors and shop|doors spill/.test(line)) {
      assert.ok(apart, `compiled by day too: ${line.trim()}`);
      if (/\*= mix\(vec3\(1\.0\), NIGHT_AMBIENT/.test(line)) darkened++;
    }
  }
  assert.equal(darkened, 5, 'walls, ground, trees, movers and models each dim the sky\'s light');
  assert.equal(forNight('#version 300 es\nvoid main() {}'), '#version 300 es\n#define NIGHT 1\nvoid main() {}');
  assert.match(renderer, /dusk = this\.evening && this\.night\[name\];/);
  assert.match(renderer, /const p = dusk \? \(this\.programs\[name \+ 'Night'\] \|\|= this\.program\(dusk\[0\], forNight\(dusk\[1\]\)\)\) : this\.programs\[name\];/);
  const scene = { lamps: [[0, 4, 0, 16]] };
  assert.equal(Renderer.prototype.nearLamps.call({ scene, evening: false }, { eye: [0, 2, 0] }), 0);
  assert.equal(Renderer.prototype.nearLamps.call({ scene, evening: true }, { eye: [0, 2, 0] }), 1);
  assert.match(renderer, /if \(this\.evening\) \{ this\.drawBeams\(frame\); this\.drawGlows\(frame\); \}/);
});

test('the cinema colours: teal shadows, warm lights, and no colour turned inside out', () => {
  for (const [name, look] of Object.entries(LOOKS)) {
    const dark = graded([0.15, 0.15, 0.15], look), mid = graded([0.5, 0.5, 0.5], look), bright = graded([0.85, 0.85, 0.85], look), much = name === 'dawn' ? 0.5 : 1;       // the morning's colours are the quieter ones
    assert.ok(dark[2] > dark[0] + 0.02 * much, `${name}: shadows lean blue-green`);
    assert.ok(mid[0] > mid[2] + 0.03 * much, `${name}: middle tones are warm`);
    assert.ok(bright[0] > bright[2] + 0.05 * much, `${name}: lights are warm`);
    let last = -1;
    for (let i = 0; i <= 32; i++) {
      const y = luma(graded([i / 32, i / 32, i / 32], look));
      assert.ok(y > last, `${name}: a lighter grey stays lighter (step ${i})`);
      assert.ok(Math.abs(y - i / 32) < 0.08, `${name}: the grade tints, it does not re-expose (step ${i})`);
      last = y;
    }
    const table = paintLook(name), at = ((3 * LUT + 7) * LUT + 11) * 4;           // red 11, green 7, blue 3
    assert.equal(table.length, LUT ** 3 * 4);
    assert.deepEqual([...table.slice(at, at + 4)], [...graded([11 / (LUT - 1), 7 / (LUT - 1), 3 / (LUT - 1)], look).map(v => Math.round(v * 255)), 255]);
  }
});

test('the finishing is for the golden hour and the evening only', () => {
  const renderer = read('js/renderer.js');
  assert.match(renderer, /const film = scene && \(this\.aloof \|\| this\.evening \|\| this\.goldenHour\) \? this\.filmBuffers\(\) : null;/);
  assert.match(renderer, /const gl = this\.gl, day = !this\.evening && !this\.goldenHour, mood/); assert.match(renderer, /if \(day\) \{[^\n]*\n[^\n]*programs\.plain[^\n]*\n[^\n]*return;\n/);       // by day a computer's picture is laid on the page as it is
  assert.match(renderer, /if \(film\) this\.develop\(film\);/);
  assert.deepEqual(Object.keys(GRADES).sort(), ['dawn', 'evening', 'golden']);
  assert.deepEqual([Object.keys(LOOKS).sort(), Object.keys(SKIES).sort()], [Object.keys(GRADES).sort(), Object.keys(GRADES).sort()], 'each sky with its colours and its finishing');
  assert.match(renderer, /this\.looks\[mood\] \|\|= this\.lookTexture\(mood\)/);
  assert.match(renderer, /c = texture\(uLook, /);                                   // the table is read, not only made
});

test('what the procession carries is drawn each frame and then forgotten', () => {
  const gl = new Proxy({}, { get: () => () => {} });
  const layer = Object.assign(Object.create(ModelLayer.prototype), { renderer: { gl }, models: new Map(), blobs: [], row: 0, blobShape: {}, bones: new Float32Array(1) });
  const parasol = { list: [], instances: {} };
  layer.models.set('tedung', parasol);
  layer.place('tedung', [{ x: 1, y: 0, z: 1 }, { x: 3, y: 0, z: 1 }]);
  for (let frame = 0; frame < 5; frame++) { layer.begin(); layer.add('tedung', { x: 2, y: 0, z: 2 }); layer.commit(); }
  assert.equal(parasol.used, 3, 'the two that stand, and the one carried');
  assert.equal(parasol.list.length, 3 * 23, 'nothing piles up frame after frame');
  layer.begin(); layer.commit();
  assert.equal(parasol.used, 2, 'and the carried one goes when its bearer does');
});

test('headlights are for what drives', () => {
  assert.deepEqual([...LIT].filter(kind => !KINDS.includes(kind)), []);
  for (const kind of ['person', 'walker', 'train', 'boat', 'lamp']) assert.ok(!LIT.has(kind), kind);
});

/// A town's own places as obstacles, from the models it is drawn with.
function placed(scene) {
  const flat = { things: {}, trees: new Float32Array(0), posts: new Float32Array(0), ground: () => 0 }, ways = new Obstacles(flat), feet = {};
  for (const p of scene.props) {
    if (p.area || p.y > 0.3 || LEFT[p.model]) continue;
    const file = path.join(WEB, 'assets/models', p.model + '.glb'), made = { ...ENV_PROPS, ...PLACE_PROPS, ...SEA_PROPS, ...BOAT_PROPS, ...SURF_PROPS }[p.model];
    if (!feet[p.model]) {
      if (!made && !fs.existsSync(file)) continue;                    // a plant: wild.js grows it
      const model = made ? made() : decodeModel(new Uint8Array(fs.readFileSync(file)).buffer);
      feet[p.model] = footprint(model.position, { index: model.index });
    }
    ways.add(feet[p.model], p);
  }
  return { ways, feet };
}

test('a footprint is what a body meets between the knee and the head', () => {
  const box = (x0, x1, y0, y1, z0, z1) => { const v = [x0, x1].flatMap(x => [y0, y1].flatMap(y => [z0, z1].map(z => [x, y, z]))), out = []; for (const [a, b, c, d] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) for (const k of [a, b, c, a, c, d]) out.push(...v[k]); return out; };
  const [crate, ...rest] = footprint(new Float32Array(box(-0.5, 0.5, 0, 1, -0.3, 0.3)));
  assert.equal(rest.length, 0, 'a closed box is one full block, not four sides');
  crate.forEach((v, i) => assert.ok(Math.abs(v - [0, 0, 0.5, 0.3, 1][i]) < 0.02, crate.join()));
  assert.deepEqual(footprint(new Float32Array(box(-2, 2, 0, 0.2, -2, 2))), [], 'a step is stepped over');
  assert.deepEqual(footprint(new Float32Array(box(-2, 2, 2.1, 2.4, -2, 2))), [], 'a roof is walked under');
  const posts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([x, z]) => box(x - 0.05, x + 0.05, 0, 2.2, z - 0.05, z + 0.05)), shelter = footprint(new Float32Array([...posts, ...box(-1.3, 1.3, 2.2, 2.4, -1.3, 1.3)]));
  assert.equal(shelter.length, 4, 'four posts and room between them');
  assert.ok(shelter.every(b => b[4] > 2.3), 'and what each one carries counts in its height');
});

test('everything the town puts on the ground stands in the way, but in nobody\'s', () => {
  const { scene, npcs } = TOWNS.Canggu, { ways, feet } = placed(scene);
  for (const name of ['candi_bentar', 'meru', 'statue', 'tedung', 'stall', 'crates', 'pot_plant', 'warung_table', 'trash', 'umbul', 'penjor', 'lantern_post', 'warung_sign', 'atm', 'terrace', 'jukung']) assert.ok(feet[name]?.length, `one walks through ${name}`);
  const { path: way } = scene.procession;
  way.forEach((a, i) => {
    const b = way[(i + 1) % way.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2);
    for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; assert.equal(ways.hit(x, z, 0.25), null, `something stands in the procession's way at ${x.toFixed(1)}, ${z.toFixed(1)}`); }
  });
  for (const p of scene.life.spots) if (!p.seat && !p.fixed) assert.equal(ways.hit(p.x, p.z, 0.25), null, `nobody can stand at ${p.x}, ${p.z} to ${p.acts[0]}`);
  for (const n of npcs) if (n.id !== 'nengah') assert.equal(ways.hit(n.x, n.z, 0.3), null, `${n.id} is walled in`);      // she stands behind her stall
});

test('walls, gates, trunks and posts are solid as they are drawn: turned, stretched and shut', () => {
  const fine = fineShapes(), plain = islandShapes(), at = (x, z, long, angle, tall = 1, paint = 0) => [x, 0, z, long, angle, tall, paint];
  for (const name of ['wall', 'pillar', 'gate', 'post', 'shrine', 'parasol', 'warung', 'farmer', 'flags', 'shade', 'loungers', 'boards', 'jukung', 'penjor', 'altar', 'vendor', 'temple23', 'temple35']) assert.ok(footprint(fine[name] || plain[name], { stride: 7 }).length, name);
  const w = { things: { wall: new Float32Array(at(100, 100, 6, Math.PI / 2)), gate: new Float32Array(at(140, 100, 1, 0)), scooter: new Float32Array(at(180, 100, 1, 0)), plinth: new Float32Array(at(220, 100, 8, 0, 0.45, 5 * 20 + 0.3)) },
    trees: new Float32Array([100, 0, 140, 1, 0, 6, 0, 140, 0, 140, 1, 0, 5, 0]), posts: new Float32Array([200, 140, 204, 140]), ground: () => 0 };
  const o = new Obstacles(w, (x, z) => x === 140 && z === 140);
  for (let z = 97.2; z <= 102.8; z += 0.2) assert.ok(o.hit(100, z, 0), `the wall has a hole at ${z.toFixed(1)}`);
  assert.equal(o.hit(100, 104, 0.3), null);
  assert.equal(o.hit(101.5, 100, 0.3), null);
  for (let x = 138.8; x <= 141.2; x += 0.1) assert.ok(o.hit(x, 100, 0.3), `one slips through the gate at ${x.toFixed(1)}`);
  assert.ok(o.hit(180, 100.8, 0) && !o.hit(180.8, 100, 0.3), 'a parked scooter is long, not round');
  assert.ok(o.hit(223.9, 102.4, 0) && !o.hit(220, 103, 0.3), 'a house\'s foot takes its own length and depth');
  assert.ok(o.hit(100, 140.3, 0) && !o.hit(101.5, 140, 0.3), 'a trunk, not its crown');
  assert.equal(o.hit(140, 140, 0.3), null, 'the bush the town cleared away is gone');
  assert.ok(o.hit(202, 140.2, 0.3) && !o.hit(205, 140, 0.3));
  assert.equal(o.hit(100.45, 100, 0.3, { x: 100.4, z: 100 }), null, 'whoever is too close may step back');
  assert.ok(o.hit(100.35, 100, 0.3, { x: 100.4, z: 100 }), 'not closer');
  assert.ok(o.inside(101.2, 4.5, 140) && !o.inside(101.2, 4.5, 140, 0.3, false), 'a camera keeps out of the leaves');
  assert.ok(o.inside(140, 3.5, 100, 0.02) && !o.inside(100, 1.9, 100), 'it looks over a wall, not through a gate\'s roof');
});

test('a placed thing is drawn when one of its copies is near, wherever the others stand', () => {
  const gl = new Proxy({}, { get: () => () => {} });
  const layer = Object.assign(Object.create(ModelLayer.prototype), { renderer: { gl }, models: new Map(), blobs: [], row: 0 });
  const crates = { list: [], instances: {} };
  layer.models.set('crates', crates);
  layer.place('crates', [{ x: 0, y: 0, z: 0 }, { x: 600, y: 0, z: 0 }], 120);
  for (const x of [0, 100, 600, 700]) assert.ok(layer.shown(crates, [x, 2, 0]), `from ${x}`);
  for (const x of [300, 800, -200]) assert.ok(!layer.shown(crates, [x, 2, 0]), `from ${x}`);
});

const lit = (evening, golden, low) => {
  const scene = { mood: { elevation: 40, azimuth: 200, sun: '#fff2d0', zenith: '#4a8ad8', horizon: '#c8dcea', bounce: '#8a8a70' },
    profile: { atmosphere: { depthDensity: 0.0003, hazeWarmth: 0.2 }, facade: { emissive: 0.1 } }, look: { atmo: [0, 1, 0, 0], depth: [0.0003, 0.008] }, low };
  Renderer.prototype.applyLighting.call({ scene, evening }, golden);
  return scene;
};

test('by day the sky and the air are the ones that light the streets', () => {
  const day = lit(false, false);
  assert.equal(day.skyTop, day.zenith);
  assert.equal(day.skyLow, day.horizon);
  assert.deepEqual(day.away, [0.60, 0.72, 0.88]);
  assert.deepEqual(day.look.depth, [0.0003, 0.008]);
  const renderer = read('js/renderer.js');
  assert.match(renderer, /const painting = this\.evening \|\| this\.goldenHour;/);
  assert.match(renderer, /this\.use\(painting \? 'skyDusk' : 'sky', frame\)/);
});

test('golden hour and evening have painted skies of their own, and thicker air', () => {
  for (const [scene, sky] of [[lit(false, true), SKIES.golden], [lit(true, false), SKIES.evening]]) {
    assert.equal(scene.skyTop, sky.top);
    assert.equal(scene.skyLow, sky.low);
    assert.ok(scene.look.depth[0] > 0.0003 * 1.3);
  }
  const [r, , b] = SKIES.evening.top;
  assert.ok(b > r * 4, 'the evening zenith is navy');
  assert.ok(SKIES.golden.low[0] > SKIES.golden.low[2] * 2, 'the golden horizon is warm');
  const dawn = lit(false, true, 'dawn'), dusk = lit(false, true);
  assert.equal(dawn.painting, SKIES.dawn); assert.ok(dawn.sun[0] > 0.8 && dusk.sun[0] < -0.8, 'the morning’s sun is in the east, the evening’s in the west');
  assert.ok(luma(dawn.zenith) > luma(dusk.zenith) * 1.5 && SKIES.dawn.haze < SKIES.golden.haze, 'and the air is clearer');
  assert.equal(lit(true, false, 'dawn').painting, SKIES.evening); assert.equal(lit(false, false, 'dawn').painting, null, 'by day it changes nothing');
});

test('a painted colour comes through the tone curve as it was given', () => {
  const tone = c => Math.sqrt(Math.min(1, Math.max(0, (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14))));
  assert.ok(read('js/renderer.js').includes('c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);'), 'the curve this test inverts');
  for (const hex of ['#140c42', '#685694', '#f4b375', '#000000', '#ffffff']) {
    unTone(hex).forEach((c, i) => assert.ok(Math.abs(tone(c) - parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255) < 0.004, `${hex} channel ${i}: ${tone(c)}`));
  }
});

const camera = (wide, inside = () => false, things = () => false) => {
  const story = { lens: new Lens(), obstacles: { inside: things }, roam: AFOOT, s: { x: 0, z: 0 }, cam: { yaw: 0, pitch: 0.3, dist: 7.5 }, w: { ground: () => 0, inside, wide: () => wide } };
  Story.prototype.follow.call(story);
  return story.pose;
};
const behind = pose => Math.hypot(pose.eye[0], pose.eye[1] - 1.45, pose.eye[2]);

/// Somebody on plain ground: nothing to climb, no water.
const AFOOT = { low: 0, swims: false, fall: 0, passes: () => true, narrow: () => false, climbing: () => false, against: () => false, pace: v => v, step() {}, rest() {}, dropped() {} };

test('on a wide screen the story opens to 60 degrees and the character keeps their size', () => {
  const lens = read('js/main.js').match(/aspect < 1 \? (\d+) : (\d+)\)/).slice(1).map(Number);
  for (const fov of lens) assert.ok(fov >= 60 && fov <= 70, `${fov} degrees`);
  const tan = fov => Math.tan(fov * Math.PI / 360);
  assert.ok(Math.abs(behind(camera(false)) - 7.5) < 1e-9, 'an upright screen is as it was');
  assert.ok(Math.abs(behind(camera(true)) * tan(lens[1]) - 7.5 * tan(50)) < 1e-9, 'as tall on a wide screen as through 50 degrees at 7.5 m');
  assert.match(read('js/main.js'), /wide: \(\) => box\.w >= box\.h/);
});

test('the camera still comes in before a wall', () => {
  for (const wide of [false, true]) assert.ok(behind(camera(wide, (x, y, z) => z > 3)) < 3.2);
  assert.ok(behind(camera(true, undefined, (x, y, z) => z > 3 && z < 3.4)) < 3.2, 'and before a gate, which would hide the one played');
  assert.ok(behind(camera(false, undefined, (x, y, z) => Math.abs(x) < 0.15 && z > 3 && z < 3.4)) > 7.4, 'a post may pass between');
  assert.ok(behind(camera(false, undefined, (x, y, z, room, leaves = true) => leaves && z > 5)) < 5.4, 'it stops short of a tree\'s leaves');
});

const islander = { skin: 'medium', hair: 'bun', hairColor: '#17100d', topKind: 'kebaya', top: '#e0679a', bottomKind: 'sarong', bottom: '#2d5c8a', sandals: '#c9a56a', accent: '#ff9bb8', flower: '#fff4d6', gear: 'udeng' };

test('a figure stays within its triangle budget, near and far', () => {
  for (const [near, most] of [[true, 7500], [false, 2500]]) {
    const shape = personShape(dressed('nengah', { ...islander, role: 'vendor' }), near);
    assert.ok(shape.indices.length / 3 <= most, `${shape.indices.length / 3} triangles`);
    assert.ok(shape.vertices.every(Number.isFinite) && shape.vertices.length / 13 < 65536);
  }
});

test('a walking figure swings each arm against its leg and keeps a foot on the ground', () => {
  const look = dressed('putu', { ...islander, role: 'youth', bottomKind: 'trousers' });
  const steps = Array.from({ length: 48 }, (_, i) => posture('walk', look, 1, i / 48 * Math.PI * 2)), mean = k => steps.reduce((s, p) => s + p[k], 0) / 48;
  const along = (a, b) => { const [x, y] = [mean(a), mean(b)], c = steps.reduce((s, p) => s + (p[a] - x) * (p[b] - y), 0), d = Math.sqrt(steps.reduce((s, p) => s + (p[a] - x) ** 2, 0) * steps.reduce((s, p) => s + (p[b] - y) ** 2, 0)); return c / d; };
  assert.ok(along('al', 'tl') < -0.8 && along('ar', 'tr') < -0.8 && along('tl', 'tr') < -0.8, 'an arm goes with the other side\'s leg');
  for (const p of steps) assert.ok(Math.abs(skeleton(p).sole) < 0.12);
  for (let t = 0; t < 30; t += 0.5) {                    // at rest the weight goes from one leg to the other: both feet stay down, and where they are
    const { bones, sole } = skeleton(posture('idle', look, t, 0));
    for (const [m, x] of [[bones[11], 0.095], [bones[12], -0.095]]) {
      const heel = m[1] * x - m[9] * 0.045 + m[13], toe = m[1] * x + m[9] * 0.13 + m[13];
      assert.ok(Math.min(heel, toe) - sole < 0.005, `a foot ${Math.min(heel, toe) - sole} m off the ground`);
      assert.ok(Math.abs(m[0] * x + m[8] * 0.04 + m[12] - x) < 0.008);
    }
  }
});

test('those who carry really hold it: a hand at the rim on the head, two hands on the pole', () => {
  const palm = (state, side, t) => { const { bones, sole } = skeleton(posture(state, { role: 'youth', bottomKind: 'sarong' }, t, t * 5)), m = bones[side > 0 ? 4 : 6], p = [0.183 * side, 0.756, 0.053]; return [0, 1, 2].map(k => m[k] * p[0] + m[4 + k] * p[1] + m[8 + k] * p[2] + m[12 + k] - (k === 1 ? sole : 0)); };
  for (const [walking, still] of [['carry', 'held'], ['shade', 'shaded']]) for (const state of [walking, still]) for (let t = 0; t < 3; t += 0.35) {
    const hands = [palm(state, 1, t), palm(state, -1, t)];
    if (walking === 'carry') { const up = hands.filter(h => h[1] > 1.6); assert.equal(up.length, 1, `${state}: one hand up, not ${up.length}`); assert.ok(Math.abs(up[0][0]) < 0.26, `the hand is ${up[0][0].toFixed(2)} m aside`); }
    else {
      assert.ok(Math.hypot(hands[0][0] - hands[1][0], hands[0][2] - hands[1][2]) < 0.12, `${state}: the hands are not on one upright pole`);
      assert.ok(Math.abs(hands[0][1] - hands[1][1]) > 0.12 && hands.every(h => h[2] > 0.2), `${state}: one above the other, in front`);
    }
  }
});

test('the crowd: everyone dressed and named, on their way, out of the walls, and still when spoken to', () => {
  assert.equal(new Set(WARDROBE.map(w => w.id)).size, WARDROBE.length);
  const all = folk => Array.from({ length: 1000 }, (_, seed) => folk.who(seed)), met = all(new Population()), share = met.filter(w => w.local).length / 1000;
  for (const town of Object.values(TOWNS)) { const here = all(new Population(town)); assert.ok(Math.abs(here.filter(w => !w.local).length / 1000 - town.population.visitors) < 1e-9, `${town.id}: another share of visitors than its file says`); }
  assert.ok(share > 0.6 && share < 0.8 && new Set(met).size === 50 && met.every((w, i) => called(w, i)));
  const round = new Way([[0, 0], [10, 0], [10, 10], [0, 10]]), there = new Way([[0, 0], [10, 0]], true);
  assert.equal(round.total, 40); assert.equal(there.total, 20);
  assert.ok(Math.abs(round.at(5).heading - Math.PI / 2) < 1e-6 && Math.abs(there.at(15).x - 5) < 1e-6 && Math.abs(there.at(15).heading + Math.PI / 2) < 1e-6);
  assert.deepEqual(parade(TOWNS.Canggu.scene.procession).map(w => w.load), ['tedung', 'tedung', ...Array(6).fill('gebogan')]);

  const row = (x, z, size) => [x, 0, z, size, 1, 0, 0, 0].concat(Array(16).fill(0)).slice(0, FLOATS), source = list => ({ lists: { [KINDS.indexOf('person')]: { near: { count: list.length, data: Float32Array.from(list.flat()) } } } });
  const wall = (x, z) => !(x > 4 && x < 6 && z > -0.3), crowd = new Crowd({}, wall);
  let seen = 0;
  for (let i = 0; i <= 200; i++) {                       // they walk east along z = 0, where a wall comes down to z = -0.3
    const [a] = crowd.step(i * 50, [0, 5], source([row(i * 0.05, 0, 0.97)]));
    if (a) { seen++; assert.ok(i < 5 || wall(a.x, a.z) || a.x < 4.2 || a.x > 5.8, `in the wall at ${a.x.toFixed(2)}, ${a.z.toFixed(2)}`); }
  }
  assert.ok(seen > 190 && crowd.strangers()[0].x > 9, 'and get past it');
  const { key, x } = crowd.strangers()[0];
  for (let i = 201; i < 240; i++) crowd.step(i * 50, [9, 2], source([row(i * 0.05, 0, 0.97)]), key);
  assert.ok(Math.abs(crowd.strangers()[0].x - x) < 0.01 && crowd.passers[0].state === 'talk', 'stands still to talk');
  assert.deepEqual(new Crowd({}, () => false).step(0, [0, 0], source([row(0, 0, 0.97)])), [], 'nobody is drawn inside a wall');
});

test('the stride is a human one: hips and knees bend as measured, at a human cadence', () => {
  const D = 180 / Math.PI;
  for (const [v, kind, hip, knee, low, high] of [[1.1, 'walk', 4, 5, 95, 120], [1.6, 'walk', 5, 5, 115, 140], [4.8, 'run', 6, 11, 155, 185]]) {
    const c = cycle(v), N = c.legs.length, off = (of, joint) => D * Math.sqrt(c.legs.reduce((s, l, i) => s + (l[of] - measured(kind, joint, i / N, c.off)) ** 2, 0) / N);
    assert.ok(off('thigh', 'hip') < hip, `${v} m/s: the hip is ${off('thigh', 'hip').toFixed(1)} degrees off`);
    assert.ok(off('knee', 'knee') < knee, `${v} m/s: the knee is ${off('knee', 'knee').toFixed(1)} degrees off`);
    const pace = v / c.long * 120; assert.ok(pace > low && pace < high, `${v} m/s: ${pace.toFixed(0)} steps a minute`);
    assert.ok(c.legs.every(l => l.knee > 0 && l.knee < 2.1), 'a knee never bends backwards');
  }
  assert.ok(cycle(1.6).legs.every((l, i, all) => l.down || all[(i + 32) % 64].down), 'walking, a foot is always down');
  assert.ok(cycle(4.8).legs.some((l, i, all) => !l.down && !all[(i + 32) % 64].down), 'running, there is a moment in the air');
  for (let v = 0.2; v < 5.2; v += 0.1) { const a = cycle(v).long, b = cycle(v + 0.1).long; assert.ok(b > a - 0.02 && b - a < 0.24, `the stride jumps at ${v.toFixed(1)} m/s`); }
});

/// Walks someone over the ground at 60 frames a second and says how far the feet that are down slide.
function trek(plan, look = { role: 'player' }) {
  const feet = new Steps(), at = { x: 0, z: 0, heading: 0, size: 1, ground: 0 }, dt = 1 / 60, held = [null, null]; let phase = 0, slid = 0, sunk = 0, last = null;
  for (const [seconds, v, turn] of plan) for (let i = 0; i < seconds * 60; i++) {
    at.heading += turn * dt; at.x += Math.sin(at.heading) * v * dt; at.z -= Math.cos(at.heading) * v * dt; phase += v * dt * gait('walk', look, v / EASY).rate;
    const p = posture(v > 2.3 ? 'run' : v > 0.05 ? 'walk' : 'idle', look, 1, phase, v / (v > 2.3 ? RUN : EASY)), { bones, sole } = skeleton(p), drop = feet.settle(bones, p, at, dt, () => 0);
    const sh = Math.sin(at.heading), ch = Math.cos(at.heading);
    [[11, 0.095], [12, -0.095]].forEach(([b, x], k) => {
      const f = feet.feet[k], pitch = (k ? p.fr : p.fl) || 0, m = bones[b], z = pitch < 0 ? -0.045 : 0.13, q = [0, 1, 2].map(j => m[j] * x + m[8 + j] * z + m[12 + j]), w = [at.x - ch * q[0] + sh * q[2], at.z - sh * q[0] - ch * q[2]];
      if (f.down && !f.step) { if (held[k] && Math.sign(pitch) === held[k].s) slid = Math.max(slid, Math.hypot(w[0] - held[k].w[0], w[1] - held[k].w[1])); if (!held[k] || Math.sign(pitch) !== held[k].s) held[k] = { w, s: Math.sign(pitch) }; sunk = Math.max(sunk, Math.abs(q[1] - sole - drop)); } else held[k] = null;
    });
    last = { feet, bones };
  }
  return { slid, sunk, last };
}
test('a foot that is down stays where it was put: straight on, in a bend, and once stopped', () => {
  const straight = trek([[3, 1.6, 0]]), bend = trek([[1, 1.6, 0], [2, 1.6, 0.9]]), run = trek([[1, 1.6, 0], [2, 4.8, 0]]), sarong = trek([[3, 1.6, 0]], { role: 'player', bottomKind: 'sarong' });
  for (const [name, r, most] of [['straight', straight, 0.03], ['a bend', bend, 0.05], ['running', run, 0.05], ['in a sarong', sarong, 0.03]]) {
    assert.ok(r.slid < most, `${name}: a foot slides ${(r.slid * 100).toFixed(1)} cm`); assert.ok(r.sunk < 0.03, `${name}: a sole is ${(r.sunk * 100).toFixed(1)} cm off the ground`);
  }
  const stopped = trek([[1.3, 1.6, 0], [2, 0, 0]]), spun = trek([[0.5, 0, 0], [0.8, 0, 2.4], [1.6, 0, 0]]);
  for (const { last } of [stopped, spun]) for (const f of last.feet.feet) assert.ok(!f.step && Math.hypot(f.dx, f.dz) < 0.08 && Math.abs(f.turn) < 0.45, 'both feet come back under the body');
});

test('hands reach what they are said to reach, and nothing in a posture is ever undefined', () => {
  const hand = (state, s, side) => { const p = posture(state, {}, 0.4, s), { bones, sole } = skeleton(p), m = bones[side > 0 ? 4 : 6], q = wrist([PALM[0] * side, PALM[1], PALM[2]], side, side > 0 ? p.wl : p.wr, side > 0 ? p.hl : p.hr); return [0, 1, 2].map(k => m[k] * q[0] + m[4 + k] * q[1] + m[8 + k] * q[2] + m[12 + k] - (k === 1 ? sole : 0)); };
  const away = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  assert.ok(away(hand('eat', 1, -1), [0, 1.54, 0.12]) < 0.16 && away(hand('drink', 1.4, -1), [0, 1.54, 0.12]) < 0.16);
  assert.ok(away(hand('greet', 0.6, 1), hand('greet', 0.6, -1)) < 0.06, 'palms joined'); assert.ok(hand('take', 0.62, -1)[1] < 0.28, 'down to the ground');
  assert.ok(away(hand('phone', 1, 1), hand('phone', 1, -1)) < 0.16);
  for (const state of ['idle', 'talk', 'wave', 'walk', 'run', 'sit', 'rest', 'ride', ...GESTURES]) for (const v of Object.values(posture(state, { role: 'player' }, 3, 0.7))) assert.ok(Number.isFinite(v), state);
});

test('animals near the eye become solid bodies, the far ones and the small ones do not', () => {
  for (const kind of SOLID_ANIMALS) if (kind !== 'chicken') assert.ok(animalShape(kind, '#b5652c').vertices.every(Number.isFinite), kind);
  const at = (kind, x) => ({ a: { kind, coat: '#555', heading: 1, phase: 2, goal: null }, x, z: 0, y: 0 });
  const posed = beasts([at('dog', 5), at('chicken', 300), at('fish', 5), at('bird', 150)], [0, 2, 0], 1000, () => 0);
  assert.deepEqual(posed.map(p => p.id), ['dog#555', 'bird#555']); const high = beasts([{ ...at('dog', 5), y: 14 }, { ...at('bird', 9), y: 26 }], [0, 16, 0], 1000, () => 14); assert.deepEqual(high.map(p => p.data[13]), [14, 26], 'on a hill they stand on it, not twice as high');
  assert.ok(posed.every(p => p.data.length === 208 && p.data.every(Number.isFinite)));
});

test('garden plants keep to open ground and only the eight nearest are drawn', () => {
  const beds = garden([[0, 0], [40, 0], [80, 0]], x => x > 0);
  assert.ok(beds.length > 8 && beds.every(p => p.x > 0));
  assert.equal(plants(beds, [20, 2, 0], () => 0).length, 8);
  for (const kind of ['banana', 'frangipani']) assert.ok(plantShape(kind).vertices.every(Number.isFinite) && plantShape(kind).vertices.length / 13 < 65536);
});

test('service worker clears what older versions kept, and a page never reloads under one\'s feet', () => {
  const sw = read('sw.js'), main = read('js/main.js');
  assert.match(sw, /skipWaiting\(\)/);
  assert.match(sw, /clients\.claim\(\)/);
  assert.match(sw, /keys\.filter\(key => key\.startsWith\('island-'\) && key !== VERSION\)\.map\(key => caches\.delete\(key\)\)/);
  assert.match(main, /addEventListener\('controllerchange', \(\) => \{ if \(!story\) renew\(\); \}\)/);
  assert.equal(main.match(/location\.reload\(\)/g).length, 1, 'only renew() does');
  assert.match(main, /updateViaCache: 'none'/);
});

test('those who stand where one arrives are dressed beforehand, just as the crew will want them', async () => {
  const { first } = await import('../web/island/js/welcome.js'), { SAVE_KEY } = await import('../web/island/js/story-data.js'), town = TOWNS.Canggu, all = first(town, () => null);
  assert.equal(all[0].id, 'you'); assert.ok(all.length > 5 && all.length <= 15 && all.every((p, i) => p.tone && p.away < 40 && (i < 2 || p.away >= all[i - 1].away)), JSON.stringify(all.map(p => [p.id, p.away])));
  const far = first(town, key => (key === SAVE_KEY ? JSON.stringify({ v: 2, towns: { Canggu: { x: -4000, z: 4000 } } }) : null)); assert.deepEqual(far.map(p => p.id), ['you'], 'where one was when one left, not where one first came');
  for (const bad of ['', '{', '{"towns":3}', 'null', '{"v":2,"towns":{"Canggu":{"x":"a","body":{"who":7}}}}']) assert.equal(first(town, () => bad)[0].id, 'you', `a spoilt save: ${bad}`);
  const { welcome } = await import('../web/island/js/welcome.js'), { warn } = console, told = []; console.warn = (...words) => told.push(words[0]);
  try { assert.doesNotThrow(() => welcome({ ...town, npcs: [{ id: 'x', get x() { throw new Error('spoilt'); } }] }, () => null, true), 'the game opens all the same'); } finally { console.warn = warn; } assert.deepEqual(told, ['welcome']);
});

test('passers-by behind one\'s back are known before they come into view, and only then', async () => {
  const { Crowd, Population } = await import('../web/island/js/crowd.js'), { KINDS } = await import('../web/island/js/traffic.js'), walker = KINDS.indexOf('walker');
  const crowd = new Crowd({}, () => true, new Population({ id: 'Kota' })), at = (px, scale, more = {}) => ({ kind: walker, px, pz: 0, scale, ...more }), items = [at(5, 0.93), at(20, 0.97), at(80, 1.01), at(6, 1.03, { gone: true }), { kind: KINDS.indexOf('scooter'), px: 3, pz: 0, scale: 1 }];
  const soon = crowd.around(1000, [0, 0], { items }); assert.deepEqual(soon.map(n => n.id), ['p' + Math.fround(0.93), 'p' + Math.fround(0.97)]); assert.ok(soon.every(n => n.tone && n.dress));
  assert.deepEqual(crowd.around(1200, [0, 0], { items }), [], 'looked for twice a second'); assert.deepEqual(crowd.around(1600, [0, 0], null), []);
  const row = Array(8).fill(0); row[0] = 5; row[3] = Math.fround(0.93); row[4] = 1; const { FLOATS } = await import('../web/island/js/traffic.js'), data = new Float32Array(FLOATS); data.set(row.slice(0, FLOATS));
  const [seen] = crowd.step(2000, [0, 0], { lists: { [walker]: { near: { count: 1, data } } } }); assert.equal(seen.npc, soon[0], 'the very one who was made ready');
});

test('copies are sorted by squares, and each square knows its room', async () => {
  const { squared } = await import('../web/island/js/renderer.js'), list = [10, 1, 10, 1, 2, 3, 4, -300, 5, 20, 5, 6, 7, 8, 12, 2, 40, 9, 10, 11, 12], { data, parts } = squared(list, 100, 3, 6);
  assert.deepEqual(parts, [{ start: 0, count: 2, min: [7, -2, 7], max: [15, 8, 43] }, { start: 2, count: 1, min: [-303, 2, 17], max: [-297, 11, 23] }]);
  assert.deepEqual([...data], [...list.slice(0, 7), ...list.slice(14), ...list.slice(7, 14)]);
});

test('the neighbours of a point, one after the other, have the same mean as in their lists', async () => {
  const { flattened } = await import('../web/island/js/features.js'), near = [[1, 2, 2, 3, 3, 1], [0, 2, 0], [], [0, 0]], { from, list } = flattened(near, 4);
  assert.deepEqual([...from], [0, 3, 6, 6, 7]); assert.deepEqual([...list], [1, 2, 3, 0, 2, 0, 0], 'named once where each is named as often as the others'); assert.equal(flattened(near, 4).list, list);
});

/// sw.js at work: `site` holds what the server serves ({ name: text }), `net` says how ({ down, stale }: `stale` is what a cache on the way still answers for the plain name).
async function keeper(site, net = {}, stores = new Map()) {
  const base = 'https://bali.example/island/', on = {}, log = [], abs = v => new URL(typeof v === 'string' ? v : v.url, base).href;
  const caches = {
    open: async name => { const m = stores.get(name) || stores.set(name, new Map()).get(name); return { match: async k => m.get(abs(k))?.clone(), put: async (k, v) => { m.set(abs(k), v); }, delete: async k => m.delete(abs(k)), keys: async () => [...m.keys()].map(url => ({ url })) }; },
    keys: async () => [...stores.keys()], delete: async name => stores.delete(name),
  };
  const fetch = async (what, { cache = 'default' } = {}) => {
    const url = new URL(abs(what)), name = url.pathname.slice('/island/'.length); if (net.down) throw new Error('no network');
    log.push(name + url.search); const text = !url.search && net.stale?.[name] !== undefined && cache !== 'reload' ? net.stale[name] : site[name];
    return text === undefined ? new Response('', { status: 404 }) : new Response(text);
  };
  const self = { location: new URL('sw.js', base), addEventListener: (type, fn) => { on[type] = fn; }, skipWaiting() {}, clients: { claim() {} } };
  vm.runInNewContext(read('sw.js'), { self, caches, fetch, crypto: globalThis.crypto, URL, Response, Blob, AbortController, clearTimeout, Uint8Array, Array, JSON, setTimeout: (fn, ms, ...more) => setTimeout(fn, Math.min(ms, 20), ...more).unref?.(), console });
  const until = async type => { const all = []; on[type]({ waitUntil: p => all.push(p) }); await Promise.all(all); }; await until('install'); await until('activate');
  const get = async (name, mode = 'cors') => { let answer = null; on.fetch({ request: { method: 'GET', url: base + name, mode }, respondWith: p => { answer = p; } }); return answer && (await answer).text(); };
  return { log, stores, get, open: () => get('', 'navigate'), settled: async names => { const all = []; on.message({ data: { settled: names }, waitUntil: p => all.push(p) }); await Promise.all(all); }, taken: () => log.splice(0) };
}
const sited = (files, version = 'island-1', later = []) => {
  const of = names => Object.fromEntries(names.map(n => [n, printOf(Buffer.from(files[n]))]));
  return { ...files, 'files.json': JSON.stringify({ version, kept: of(Object.keys(files).filter(n => !later.includes(n))), asked: of(later) }) };
};

test('the service worker fetches a file once, a changed one alone and at once, and nothing older than the list', async () => {
  const files = { 'index.html': '<one>', 'js/a.js': 'a1', 'js/b.js': 'b1', 'data/Kota.bin': 'town', 'data/Jauh.bin': 'elsewhere' }, later = ['data/Kota.bin', 'data/Jauh.bin'], site = sited(files, 'island-1', later), net = {};
  const w = await keeper(site, net, new Map([['island-0', new Map()], ['another-app', new Map()]])); assert.deepEqual([...w.stores.keys()], ['another-app'], 'what older versions of the game had put by goes, and nothing else');
  assert.equal(await w.open(), '<one>'); await Promise.all([w.get('js/a.js'), w.get('js/a.js'), w.get('data/Kota.bin')]);
  assert.deepEqual(w.taken(), ['files.json', 'index.html', 'js/a.js', 'data/Kota.bin'], 'the page and its workers may want the same file at the same moment');
  await w.settled(['data/Kota.bin']); assert.deepEqual(w.taken(), ['js/b.js'], 'the rest once the page has all it wanted; not the towns one never went to');
  await w.open(); for (const n of ['js/a.js', 'js/b.js', 'data/Kota.bin']) await w.get(n); assert.deepEqual(w.taken(), ['files.json'], 'a second visit asks for the list alone');

  // the next version is published, while a cache on the way still has the old file under the plain name
  Object.assign(site, sited({ ...files, 'js/a.js': 'a2' }, 'island-2', later)); net.stale = { 'js/a.js': 'a1' };
  await w.open(); assert.equal(await w.get('js/a.js'), 'a2'); assert.equal(await w.get('js/b.js'), 'b1');
  assert.deepEqual(w.taken(), ['files.json', 'js/a.js', `js/a.js?v=${printOf(Buffer.from('a2'))}`]);
  await w.settled(['data/Kota.bin']); assert.deepEqual([...w.stores.get('story-files').keys()].filter(k => k.includes('a.js')).length, 1, 'the old one is not kept beside it'); w.taken();

  // no network: the last version that was whole, and one that is not yet whole is not begun
  net.down = true; await w.open(); assert.equal(await w.get('js/a.js'), 'a2'); net.down = false;
  Object.assign(site, sited({ ...files, 'js/a.js': 'a3', 'js/b.js': 'b3' }, 'island-3', later)); net.stale = {}; await w.open(); assert.equal(await w.get('js/a.js'), 'a3');
  const again = await keeper(site, { down: true }, w.stores); await again.open(); assert.deepEqual([await again.get('js/a.js'), await again.get('js/b.js')], ['a2', 'b1'], 'never two versions at once');
});

test('story saves migrate mc-story-v1 to mc-story-v2 with defaults and without losing progress', () => {
  const data = new Map([['mc-story-v1', JSON.stringify({ quest: 'warung', step: 1, done: ['subak'], gauges: [62] })]]);
  const store = { get: k => data.get(k) ?? null, set: (k, v) => data.set(k, v) };
  const quests = [
    { id: 'subak', steps: [{}, {}, {}] },
    { id: 'warung', steps: [{}, {}, {}] },
    { id: 'planche', steps: [{}, {}, {}] },
  ];
  const ctx = {
    w: { store, solid: () => false },
    town: { id: 'Canggu', start: { x: -522, z: 40, yaw: -0.82 } },
    quests,
    land: () => true,
    fresh: Story.prototype.fresh,
    parseEnvelope: Story.prototype.parseEnvelope,
    saves: Story.prototype.saves,
    keep: Story.prototype.keep,
    normalizeSave: Story.prototype.normalizeSave,
  };
  const loaded = Story.prototype.load.call(ctx);
  assert.equal(loaded.quest, 'warung');
  assert.equal(loaded.step, 1);
  assert.deepEqual(loaded.done, ['subak']);
  assert.deepEqual(loaded.gauges, [62, 50, 50]);
  assert.equal(loaded.x, -522);
  assert.equal(loaded.z, 40);
  assert.ok(data.has('mc-story-v1'), 'legacy backup preserved');
  assert.equal(JSON.parse(data.get('mc-story-v2')).v, 2);
});

// ---------------------------------------------------------------------------------- driving (js/drive.js)

const OPEN = { solid: () => false, hits: () => [], grip: () => GRIP.road, limit: () => Infinity, deep: () => true, swell: () => 0 };
/// What a vehicle on wheels stands in when these boxes are all there is.
const among = (...boxes) => (m, x, z, h) => boxes.flatMap((b, i) => { const hit = meets(boxOf(x, z, h, footing(m)), b); return hit && hit.deep > 0.004 ? [{ what: 'house', o: { key: i, b }, ...hit }] : []; });
const LAND = ['scooter', 'bike', 'car', 'minibus'], AFLOAT = ['jukung', 'speedboat', 'kayak'];
/// Drives for `seconds` at `fps` and returns the vehicle.
function ride(type, input, seconds, env = {}, { fps = 60, from = {} } = {}) {
  const m = Object.assign(machine(type, 0, 0, 0), from), all = { ...OPEN, ...env };
  for (let i = 0; i < Math.round(seconds * fps); i++) advance(m, 1 / fps, typeof input === 'function' ? input(m) : input, all);
  return m;
}

test('the driving step is fixed: 30, 60 and 144 frames a second end in the same place', () => {
  for (const type of Object.keys(TYPES)) {
    const [a, b, c] = [30, 60, 144].map(fps => ride(type, { go: 1, turn: 0.4 }, 4, {}, { fps }));
    for (const m of [b, c]) assert.ok(Math.hypot(m.x - a.x, m.z - a.z) < 0.4, `${type}: ${a.x},${a.z} then ${m.x},${m.z}`);
  }
});

test('each vehicle reaches its own top speed, never more, and stops when it brakes', () => {
  for (const [type, k] of Object.entries(TYPES)) {
    const m = ride(type, { go: 1, turn: 0 }, 40);
    assert.ok(m.v > k.top * 0.85 && m.v <= k.top + 0.01, `${type} ${m.v}`);
    if (LAND.includes(type)) { const after = ride(type, x => ({ go: x.v > 0.1 ? -1 : 0, turn: 0 }), 6, {}, { from: { ...m } }); assert.ok(Math.abs(after.v) < 0.2, `${type} still at ${after.v}`); }
  }
});

test('a two-wheeler turns on R = L / tan(steer) and leans by v² / R', () => {
  for (const type of ['scooter', 'bike']) {
    const k = TYPES[type], m = ride(type, x => ({ go: x.v < 3 ? 0.5 : 0, turn: 0.5 }), 6), h = m.h, v = m.v;
    advance(m, 1 / 60, { go: 0, turn: 0.5 }, OPEN);
    const R = v / ((m.h - h) * 60), wanted = k.base / Math.tan(m.steer);
    assert.ok(Math.abs(R / wanted - 1) < 0.03, `${type}: R ${R}, L / tan ${wanted}`);
    assert.ok(Math.abs(m.roll - Math.atan(v * v / R / 9.81)) < 0.03 && m.roll > 0.05, `${type} leans ${m.roll}`);
  }
});

test('grip decides: sand and wet ground turn wider and brake longer than asphalt', () => {
  const wide = mu => { const m = ride('scooter', x => ({ go: x.v < 9 ? 1 : 0, turn: 0 }), 5, { grip: () => mu }, { from: { v: 9 } }), h = m.h, n = ride('scooter', { go: 0.2, turn: 1 }, 1, { grip: () => mu }, { from: { ...m } }); return n.h - h; };
  assert.ok(wide(GRIP.road) > wide(GRIP.wet) && wide(GRIP.wet) > wide(GRIP.sand), 'turned in a second');
  const stop = (type, mu) => { const m = ride(type, x => ({ go: x.v > 0 ? -1 : 0, turn: 0 }), 5, { grip: () => mu }, { from: { v: 12 } }); return -m.z; };
  for (const type of ['scooter', 'car', 'minibus']) assert.ok(stop(type, GRIP.sand) > stop(type, GRIP.road) * 1.05, type);
});

test('a car runs wider than its wheels point, and braking loads its nose', () => {
  const turn = go => { const m = ride('car', { go, turn: 1 }, 0.5, {}, { from: { v: 14, steer: 0.1 } }); return m; };
  const m = ride('car', x => ({ go: x.v < 12 ? 1 : 0, turn: 0.3 }), 5), h = m.h, v = m.v;
  advance(m, 1 / 60, { go: 0, turn: 0.3 }, OPEN);
  assert.ok(v / ((m.h - h) * 60) > TYPES.car.base / Math.tan(m.steer) * 1.05, 'understeer');
  assert.ok(turn(-1).pitch < -0.01 && turn(1).pitch > -0.01, 'the nose dips under the brakes');
  assert.ok(m.roll < 0, 'the body leans out of the turn');
});

test('a wall gives the vehicle back gently: outside it, slower, and without shivering', () => {
  const wall = { hits: among({ x: 0, z: -25, hx: 1, hz: 0, l: 60, w: 5 }) };
  for (const type of LAND) {
    const m = ride(type, { go: 1, turn: 0 }, 9, wall), seen = [];
    assert.ok(outline(type, m.x, m.z, m.h, footing(m)).every(p => p[1] >= -20.02), type + ' went in');
    for (let i = 0; i < 180; i++) { advance(m, 1 / 60, { go: 1, turn: 0 }, { ...OPEN, ...wall }); seen.push(m.z); }
    assert.ok(Math.max(...seen) - Math.min(...seen) < 0.25, `${type} shivers over ${Math.max(...seen) - Math.min(...seen)} m`);
  }
  const m = ride('scooter', { go: 1, turn: 0 }, 1.5, wall, { from: { v: 14, z: -10 } });
  assert.ok(m.v > -3.2, 'the rebound is damped');
  // at a slant it slides along, and is not held
  const s = ride('scooter', { go: 1, turn: 0 }, 6, wall, { from: { v: 8, z: -14, h: 0.9 } }); assert.ok(s.x > 30 && s.z > -20.1 && s.v > 4 && s.h > 1.3, `${s.x.toFixed(1)}, ${s.z.toFixed(1)}: ${s.v.toFixed(1)} m/s`);
});

test('a boat drifts in a turn, rolls and pitches on the swell, and stays on the water', () => {
  for (const type of AFLOAT) {
    const m = ride(type, x => ({ go: 1, turn: x.t > 8 ? 1 : 0 }), 9.5, { swell, solid: (x, z) => x > 30 });
    assert.ok(Math.abs(m.u) > 0.3, `${type} drifts by ${m.u}`);
    const roll = [], pitch = [];
    for (let i = 0; i < 600; i++) { advance(m, 1 / 60, { go: 0, turn: 0 }, { ...OPEN, swell }); roll.push(m.roll); pitch.push(m.pitch); }
    for (const list of [roll, pitch]) { const span = Math.max(...list) - Math.min(...list); assert.ok(span > 0.005 && span < 0.6, `${type} ${span}`); }
    const bound = ride(type, { go: 1, turn: 0 }, 20, { solid: (x, z) => z < -40 });
    assert.ok(outline(type, bound.x, bound.z, bound.h).every(p => p[1] >= -40), type + ' left the water');
  }
});

test('fuel burns with the throttle, never below zero, and an empty tank only lets one push', () => {
  const m = ride('scooter', { go: 1, turn: 0 }, 5);
  assert.ok(m.fuel < TYPES.scooter.tank && m.fuel > TYPES.scooter.tank - 0.1);
  assert.equal(ride('scooter', { go: 0, turn: 0 }, 5).fuel, TYPES.scooter.tank);
  const dry = ride('scooter', { go: 1, turn: 0 }, 20, {}, { from: { fuel: 0.001 } });
  assert.equal(dry.fuel, 0);
  assert.ok(dry.v < 1.5 && dry.v > 0.3, String(dry.v));
});

test('a save keeps where the vehicles were left, and an older one loads without them', () => {
  const quests = [{ id: 'subak', steps: [{}, {}] }], proto = Story.prototype;
  const ctx = { w: { solid: () => false }, town: { id: 'Canggu', start: { x: -522, z: 40, yaw: 0 } }, quests, land: () => true, fresh: proto.fresh };
  const load = raw => proto.normalizeSave.call(ctx, raw), old = { x: 1, z: 2, yaw: 0, quest: 'subak', step: 1, done: [], gauges: [10, 20, 30] };
  const fleet = { on: 'bike1', at: { bike1: [1, 2, 0.5, 0], t12: [4, 5, 1, 12.5] } };
  assert.deepEqual(load({ ...old, fleet }).fleet, fleet);
  assert.ok(!('fleet' in load(old)));
  assert.ok(!('fleet' in load({ ...old, fleet: [1] })) && !('fleet' in load({ ...old, fleet: 'x' })));
  assert.deepEqual({ ...load(old) }, { ...old, paused: {}, purse: purse(), drink: sobriety(), play: habits(), social: social(), body: V.vitals() });
});

test('a mission left for another keeps its step in the save; nonsense in it is dropped', () => {
  const quests = [{ id: 'a', steps: [{}, {}, {}] }, { id: 'b', steps: [{}, {}] }, { id: 'c', steps: [{}, {}] }], proto = Story.prototype;
  const ctx = { w: { solid: () => false }, town: { id: 'Canggu', start: { x: 0, z: 0, yaw: 0 } }, quests, land: () => true, fresh: proto.fresh };
  const load = raw => proto.normalizeSave.call(ctx, { x: 1, z: 2, yaw: 0, quest: 'b', step: 1, done: ['c'], gauges: [50, 50, 50], ...raw });
  assert.deepEqual(load({ paused: { a: 2 } }).paused, { a: 2 });
  assert.deepEqual(load({ paused: { a: 9, b: 1, c: 1, z: 1, x: 'no' } }).paused, { a: 2 });
  assert.deepEqual(load({ paused: [1] }).paused, {});
});

test('the driving module and its shapes are in the offline list', () => {
  assert.ok(shell().list.includes('js/drive.js'));
  for (const [name, make] of Object.entries(RIDE_PROPS)) { const m = make(); assert.ok(m.index.length / 3 < 1500 && m.position.every(Number.isFinite), name); }
});

// ---------------------------------------------------------------------------------- money and gauges (js/economy.js)

const wallet = (rp = 100000, more = {}) => new Economy(purse({ rp, ...more }));

test('rupiah are written with dots', () => {
  assert.deepEqual([0, 500, 50000, 1234567, -7500].map(rp), ['Rp 0', 'Rp 500', 'Rp 50.000', 'Rp 1.234.567', '−Rp 7.500']);
});

test('one pays the whole sum or nothing, never below zero', () => {
  const e = wallet(20000);
  assert.equal(e.pay(20001, 'Ayu'), false);
  for (const odd of [0, -5000, 1.5, NaN, Infinity, '5000', undefined]) assert.equal(e.pay(odd, 'Ayu'), false, String(odd));
  assert.equal(e.balance, 20000);
  assert.equal(e.s.log.length, 0);
  assert.equal(e.pay(20000, 'Ayu'), true);
  assert.equal(e.balance, 0);
  assert.equal(e.tip(1, 'Ayu'), false);
  assert.deepEqual(e.s.log, [['pay', -20000, 'Ayu']]);
});

test('the wallet has a ceiling and keeps its last fifty movements', () => {
  const e = wallet(CEILING - 1000);
  assert.equal(e.receive(5000, 'Ayu'), 1000);
  assert.equal(e.balance, CEILING);
  assert.equal(e.receive(5000, 'Ayu'), 0);
  assert.equal(e.receive(-5000, 'Ayu'), 0);
  for (let i = 1; i <= 60; i++) e.pay(i, 'n' + i);
  assert.equal(e.s.log.length, 50);
  assert.equal(e.s.log[49][2], 'n60');
  assert.equal(e.s.log[0][2], 'n11');
});

test('change is exact, in notes that add up', () => {
  const e = wallet();
  assert.equal(e.change(28000, 50000), 22000);
  assert.equal(e.change(50000, 50000), 0);
  assert.equal(e.change(50000, 49999), null);
  assert.equal(e.change(1.5, 5000), null);
  for (const n of [0, 100, 500, 22000, 43700, 187600, 1234567]) assert.equal(notes(n).reduce((sum, [v, k]) => sum + v * k, 0), n);
  assert.deepEqual(notes(22000), [[8000, 2], [4000, 1], [800, 2], [400, 1]]);          // the game's own values, none of them a real note's
  for (const real of [1000, 2000, 5000, 10000, 20000, 50000, 100000]) assert.ok(!NOTES.includes(real), String(real));
  for (const [cost, held, given] of [[28000, 100000, 40000], [28000, 30000, 28000], [80000, 80000, 80000]]) assert.equal(wallet(held).tender(cost), given);
});

test('the cash machine takes its fee from the savings and refuses what it cannot give', () => {
  const e = wallet(0, { bank: 200000 });
  assert.deepEqual(e.atm(100000), { ok: true, got: 100000, fee: FEE });
  assert.equal(e.balance, 100000);
  assert.equal(e.s.bank, 100000 - FEE);
  assert.equal(e.atm(100000).why, 'savings');
  for (const odd of [0, -50000, 60000, 1050000, 50000.5]) assert.equal(e.atm(odd).ok, false, String(odd));
  assert.equal(wallet(CEILING, { bank: 1000000 }).atm(50000).why, 'full');
  assert.equal(e.s.bank, 100000 - FEE);
});

test('a bargain ends within three offers, at a fair price, and patience only falls', () => {
  for (const base of [6000, 33000, 95000]) for (const start of [40, 70, 100]) for (const share of [0.1, 0.3, 0.55, 0.7, 0.8, 0.9, 1]) for (const asked of [1, 3, 12]) {
    const b = haggle(base, asked, { patience: start });
    let n = 0, r = { state: 'open', patience: start }, before;
    do { before = r.patience; r = b.offer(Math.round(base * share)); n++; assert.ok(r.patience <= before && (r.state === 'deal' || r.patience < before)); } while (r.state === 'counter');
    assert.ok(n <= Math.min(3, asked), `${n} offers`);
    assert.ok(['deal', 'over'].includes(r.state));
    assert.ok(r.price <= base && r.price >= Math.min(base * 0.7, base) && Number.isInteger(r.price), `${base} × ${share}: ${r.price}`);
    assert.deepEqual(b.offer(base), r, 'nothing changes once it is over');
  }
  assert.equal(haggle(30000, 3).offer(1000).patience, 40);
  assert.equal(haggle(30000, 0).offer(30000).state, 'over');
});

test('prices change with the seller, the place, the hour and what the village thinks', () => {
  const at = more => price('manggis', { zone: 'market', sky: 'day', gauge: 50, ...more });
  assert.ok(at({ dear: 1.2 }) > at() && at({ zone: 'beach' }) > at() && at({ sky: 'evening' }) < at());
  assert.ok(at({ gauge: 10 }) > at() && at({ gauge: 90 }) < at());
  assert.ok(Object.keys(GOODS).every(id => price(id) % 500 === 0));
});

test('what is meant for a rite is not for sale', () => {
  const e = wallet();
  for (const id of RITUAL) { assert.equal(tradable(id), false); assert.equal(price(id), null); e.put(id); assert.equal(e.hold(id), 0); }
});

test('gauges stay within 0 and 100, fade slowly, and a deed must rest', () => {
  assert.deepEqual(moved([99, 1, 50], { parahyangan: 14, pawongan: -14, palemahan: 3 }), [100, 0, 53]);
  for (const by of Object.values(DEEDS)) assert.ok(moved([0, 0, 0], by).concat(moved([100, 100, 100], by)).every(v => v >= 0 && v <= 100));
  const e = wallet();
  let fades = 0;
  for (let i = 0; i < 600; i++) fades += e.pass(1);
  assert.equal(fades, 4);
  assert.equal(e.counts('tip', 'ayu'), true);
  assert.equal(e.counts('tip', 'ayu'), false);
  assert.equal(e.counts('tip', 'made'), true);
  e.pass(600);
  assert.equal(e.counts('tip', 'ayu'), true);
});

test('a wallet survives the save, and a damaged one starts again without harm', () => {
  const e = wallet(77000);
  e.put('nasi', 2); e.pay(7000, 'Ayu'); e.pass(12); e.counts('tip', 'ayu');
  assert.deepEqual(purse(JSON.parse(JSON.stringify(e.s))), e.s);
  assert.deepEqual(purse('x'), purse());
  const odd = purse({ rp: -5, bank: 1e12, items: { nasi: 2.7, canang: 9, constructor: 1 }, log: [['pay', -1, 'a'], ['pay', 'x', 'b'], 3], clock: -1, deeds: [null] });
  assert.deepEqual(odd, { rp: 0, bank: CEILING, items: { nasi: 2 }, log: [['pay', -1, 'a']], clock: 0, deeds: {} });
  assert.ok(shell().list.includes('js/economy.js'));
});

// ---------------------------------------------------------------------------------- drinking (js/drunk.js)

const flat = { solid: () => false, hits: () => [], grip: () => 1, limit: () => Infinity, deep: () => false, swell: () => 0 };
/// The same ride for everyone: full speed ahead, a bend left, a bend right, again and again.
const circuit = (b, { seconds = 20, top = 11, seed = 0, type = 'scooter' } = {}) => {
  const m = Object.assign(machine(type, 0, 0, 0), { b, n: seed * 9973, t: seed * 50 }), out = { slip: 0, roll: 0, fell: null, path: [] };
  for (let i = 0; i < seconds * 60; i++) {
    advance(m, 1 / 60, { go: m.v < top ? 1 : 0, turn: Math.sin(i / 60 * 0.9) * 0.55 }, flat);
    out.slip += m.slip / 60; out.roll = Math.max(out.roll, Math.abs(m.roll)); out.path.push(m.x, m.z);
    if (m.fell) { out.fell = i / 60; break; }
  }
  return Object.assign(out, { skids: m.skids || 0 });
};

test('each drink raises the level, time lowers it, water and food sooner', () => {
  const s = sobriety();
  for (const id of ['tuak', 'bir', 'arak', 'arakgelap']) { const before = s.b; drink(s, GOODS[id].alcohol); assert.ok(s.b > before, id); }
  drink(s, 500);
  assert.equal(s.b, 100);
  for (let i = 0; i < 600; i++) sober(s, 0.1);
  assert.ok(Math.abs(s.b - (100 - RATE)) < 1e-6, 'a minute of play costs RATE points');
  ease(s, 60);
  for (let i = 0; i < 600; i++) sober(s, 0.1);
  assert.ok(Math.abs(s.b - (100 - RATE - RATE * EASE)) < 1e-6);
  sober(s, 1e6);
  assert.deepEqual([s.b, s.ease, s.hurt], [0, 0, 0]);
  ease(s, 9999);
  assert.equal(s.ease, 240);
});

test('reduced effects leave the picture alone at any level', () => {
  for (let b = 0; b <= 100; b += 5) { assert.equal(eyes(b, true), 0); assert.ok(eyes(b, false) >= 0 && eyes(b, false) <= 1); }
  assert.equal(eyes(0, false), 0);
  assert.equal(eyes(100, false), 1);
});

test('the hands wander about 0.7 times a second, as widely as one is drunk, always the same way', () => {
  let turns = 0, last = 0, most = 0;
  for (let i = 0; i < 60 * 2000; i++) { const v = weave(i / 60, 100); if (v * last < 0) turns++; if (v) last = v; most = Math.max(most, Math.abs(v)); assert.ok(Math.abs(perlin(i / 60 + 1 / 60) - perlin(i / 60)) < 0.1); }
  assert.ok(Math.abs(turns / 2 / 2000 - 0.7) < 0.08, `${turns / 2 / 2000} Hz`);
  assert.ok(most > 0.2 && most <= 1);
  assert.ok(weave(12.3, 0) === 0);
  assert.ok(Math.abs(weave(12.3, 50) * 2 - weave(12.3, 100)) < 1e-12);
  assert.deepEqual(circuit(80).path, circuit(80).path);
});

test('the brakes come late, by a fifth of a second at worst', () => {
  const wait = b => { const m = { b, v: 8, t: 0 }; let n = 0; while (tipsy(m, { go: -1, turn: 0 }, 1 / 60).go === 0) n++; return n / 60; };
  assert.ok(Math.abs(wait(100) - LAG) < 0.02 && Math.abs(wait(50) - LAG / 2) < 0.02);
  const stop = b => { const m = Object.assign(machine('scooter', 0, 0, 0), { v: 10, b }); let n = 0; while (m.v > 0.1 && n++ < 600) advance(m, 1 / 60, { go: -1, turn: 0 }, flat); return -m.z; };
  assert.ok(stop(100) > stop(0) + 1.5, `${stop(0)} then ${stop(100)} m`);
});

test('on the same road a drunken scooter skids more than a sober one, and ends up falling', () => {
  const all = b => Array.from({ length: 20 }, (_, seed) => circuit(b, { seed })), sum = (l, k) => l.reduce((n, r) => n + r[k], 0);
  const dry = all(0), half = all(50), full = all(100);
  assert.equal(sum(dry, 'skids'), 0);
  assert.ok(dry.every(r => r.fell === null));
  assert.ok(sum(half, 'skids') > 0 && sum(half, 'slip') > sum(dry, 'slip'));
  assert.ok(full.filter(r => r.fell !== null).length > half.filter(r => r.fell !== null).length);
  assert.ok(Math.max(...full.map(r => r.roll)) > Math.max(...dry.map(r => r.roll)));
  const skids = top => Array.from({ length: 20 }, (_, seed) => circuit(60, { seed, top })).reduce((n, r) => n + r.skids, 0);
  assert.ok(skids(12) > skids(6) && skids(6) > skids(2), 'more with speed');
  assert.ok(Array.from({ length: 10 }, (_, seed) => circuit(100, { seed, type: 'car', top: 15 })).every(r => r.fell === null), 'a car does not fall over');
});

test('slurred words keep their figures, and a sober ear hears them right', () => {
  const line = 'Mangosteens: Rp 33.000. That’s the first price, not the last.';
  assert.equal(slur(line, 0), line);
  assert.equal(slur(line, 30), line);
  const heard = slur(line, 100);
  assert.notEqual(heard, line);
  assert.ok(heard.includes('Rp 33.000') && heard === slur(line, 100));
});

test('the drink is saved, and an older or damaged save is sober', () => {
  assert.deepEqual(sobriety(), { b: 0, ease: 0, hurt: 0, ill: 0, adult: false });
  assert.deepEqual(sobriety({ b: 400, ease: -3, hurt: 'x', ill: 5, adult: 'yes' }), { b: 100, ease: 0, hurt: 0, ill: 5, adult: false });
  const s = { b: 42.5, ease: 12, hurt: 8, ill: 0, adult: true };
  assert.deepEqual(sobriety(JSON.parse(JSON.stringify(s))), s);
});

test('a real beer is named only with a written agreement', () => {
  const shipped = JSON.parse(fs.readFileSync(new URL('../web/island/data/clearances.json', import.meta.url), 'utf8'));
  assert.equal(beer(shipped), 'Lintang Lager');
  assert.equal(beer(null), 'Lintang Lager');
  assert.equal(beer({ beer: { ...shipped.beer, cleared: true } }), 'Lintang Lager', 'no proof');
  assert.equal(beer({ beer: { ...shipped.beer, cleared: true, proof: 'contract, page 2' } }), shipped.beer.mark);
  assert.ok(shell().list.includes('js/drunk.js') && shell().list.includes('data/clearances.json'));
});

test('what was done in the village is saved, and an older or damaged save starts empty', () => {
  assert.deepEqual(habits(), { rice: 0, done: {} });
  assert.deepEqual(habits({ rice: 1e9, done: { sit: 2, fly: 9, pet: -4, kite: 'x' } }), { rice: FIELDFUL, done: { sit: 2 } });
  assert.deepEqual(habits([1]), habits());
  const kept = { rice: 12, done: { rice: 1, pray: 3 } };
  assert.deepEqual(habits(JSON.parse(JSON.stringify(kept))), kept);
});

test('every place to do something has a name and stands on its own', () => {
  for (const { area, plays } of Object.values(TOWNS)) {
    const list = Object.entries(plays);
    for (const [id, p] of list) assert.ok(LABELS[id] && p.r > 1 && p.x > area.minX && p.x < area.maxX && p.z > area.minZ && p.z < area.maxZ, id);
    for (const [a, p] of list) for (const [b, q] of list) if (a < b) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > p.r + q.r, `${a} and ${b} overlap`);
  }
  assert.ok(!GOODS.canang && !tradable('canang'), 'an offering is never sold');
  assert.deepEqual(FLOWERS.map(f => f[2]), ['white', 'red', 'yellow', 'blue']);
});

test('a phrase for the gangsa is long enough and never hammers one key', () => {
  let n = 7; const dice = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 200; i++) {
    const p = phrase(5, dice);
    assert.equal(p.length, 5);
    assert.ok(p.every(k => k >= 0 && k < TONES.length) && !p.some((k, j) => j > 1 && k === p[j - 1] && k === p[j - 2]));
  }
  assert.ok(TONES.every(([, hz], i) => !i || hz > TONES[i - 1][1]));
});

test('a kite rises when pulled, comes down in a lull, and stays within its thread', () => {
  const run = (wind, every) => { let k = { up: 10, v: 0 }; for (let i = 0; i < 600; i++) k = fly(k, wind, every && i % every === 0, 1 / 60); return k.up; };
  assert.ok(run(0.05, 0) < 1 && run(0.05, 50) > run(0.05, 0) + 5 && run(1, 0) > 12);
  assert.ok(run(1, 5) <= 42);
  for (let t = 0; t < 300; t += 0.5) assert.ok(gust(t) >= 0 && gust(t) <= 1);
  for (const d of [0, 0.5, 0.999]) assert.ok(catchOf(() => d) >= 11 && catchOf(() => d) <= 45);
});

test('the finer shapes are sound, stand where the plain ones do, and stay light', () => {
  const check = (name, data, floats) => { for (let i = 0; i < data.length; i += floats) { const n = Math.hypot(data[i + 3], data[i + 4], data[i + 5]); assert.ok(Number.isFinite(data[i]) && n > 0.9 && n < 1.1, `${name}: a corner's normal is ${n}`); } };
  const shapes = fineShapes();
  for (const [name, data] of Object.entries(shapes)) { assert.equal(data.length % 21, 0, name); assert.ok(data.length / 21 < 3200, name + ' is too heavy'); check(name, data, 7); }
  for (const [name, make] of Object.entries(PLAY_PROPS)) { const m = make(); assert.ok(m.position.length / 9 < 2600 && m.position.every(Number.isFinite) && m.index.length === m.position.length / 3, name); }
  for (const kind of PLANTS) assert.ok(growShape(kind, true).length > growShape(kind, false).length, kind + ' is lighter from afar');
});

test('a tree is always whole: its light form is part of the full one, and nothing of it is left out when it is looked for', () => {
  const N = 15, corners = data => Array.from({ length: data.length / N }, (_, i) => data.subarray(i * N, i * N + N));
  for (const kind of PLANTS) {
    const near = corners(growShape(kind, true)), far = corners(growShape(kind, false));
    // far off, the full form is drawn as small as it can be: each corner at its point of growth, let out by the last number
    const small = near.filter(c => c[14] > 0).map(c => [0, 1, 2].map(k => c[11 + k] + (c[k] - c[11 + k]) * c[14])), cards = far.filter(c => c[14] === 0), met = c => small.some(q => Math.abs(q[0] - c[0]) + Math.abs(q[1] - c[1]) + Math.abs(q[2] - c[2]) < 0.004);
    assert.ok(cards.length && cards.filter(met).length > cards.length * (kind === 'coconut' || kind === 'palm' || kind === 'banana' ? 0.25 : 0.99), `${kind}: the leaves of the light form are those of the full one at the distance where they meet`);
    assert.ok(near.some(c => c[14] === 0), `${kind}: more grows out as one comes near`);
    for (const form of [growShape(kind, true), growShape(kind, false)]) { const [mid, r] = ball(form); assert.ok(corners(form).every(c => Math.hypot(c[0], c[1] - mid, c[2]) <= r), kind + ' is looked for by a ball it fits in'); }
    assert.equal(CROWNS[kind].length, 5, kind);
  }
  for (const kind of ['banyan', 'frangipani', 'coconut', 'banana', 'mango']) assert.ok(PLANTS.includes(kind) && Object.values(KIND_OF).includes(kind), kind + ' grows in Bali');
  // the smaller sizes of a picture are as much leaf as the first
  const size = 64, picture = new Uint8Array(size * size * 4); for (let i = 0; i < size * size; i++) { const x = i % size, y = i / size | 0; picture.set([60, 90, 40, Math.max(0, Math.min(255, 128 + 160 * (Math.sin(x * 0.61) + Math.sin(y * 0.47 + 1) + Math.sin((x - y) * 0.83) - 0.4)))], i * 4); }
  const share = a => { let n = 0; for (let i = 3; i < a.length; i += 4) if (a[i] >= 0.42 * 255) n++; return n / (a.length / 4); }, whole = share(picture);
  shrunk(picture, size, 4).forEach((level, i) => { assert.equal(level.length, (size >> (i + 1)) ** 2 * 4); assert.ok(Math.abs(share(level) - whole) < 0.13, `size ${i + 1}: ${share(level)} of it is leaf, not ${whole}`); });
});

test('what stands before the camera goes thin as a whole and comes back; the camera stays under a crown', () => {
  const tree = { kind: 'mango', x: 0, z: -3, y: 0, size: 1 }, aside = { kind: 'mango', x: 14, z: -3, y: 0, size: 1 }, palm = { kind: 'coconut', x: 0.1, z: -4, y: 0, size: 1 }, wild = Object.create(Wild.prototype);
  Object.assign(wild, { renderer: { seen: [0, 0.95, 0, 1.2] }, eye: [0, 3.2, -7], faded: new Map(), then: 0, cells: new Map([['0:-1', [tree, aside, palm]], ['-1:-1', []]]), hand: null });
  for (let k = 1; k <= 30; k++) wild.fade(k / 60); assert.equal(wild.faded.get(tree), 0.2); assert.ok(wild.faded.has(palm), 'its trunk is in the way'); assert.ok(!wild.faded.has(aside));
  const half = []; wild.eye = [9, 3.2, 0]; for (let k = 31; k <= 60; k++) { wild.fade(k / 60); half.push(wild.faded.get(tree) ?? 1); }
  assert.equal(wild.faded.size, 0, 'and is whole again'); assert.ok(half.every((v, i) => !i || v - half[i - 1] < 0.08), 'not from one frame to the next');
  assert.equal(wild.under(1, -3), CROWNS.mango[3]); assert.equal(wild.under(30, 30), Infinity);
});

test('no tree grows through a house: it stands a step away, smaller, or as a palm over the roof', () => {
  const W = new URL('../web/island/', import.meta.url), read = f => fs.readFileSync(new URL(f, W), 'utf8'), box = vm.createContext({ module: { exports: {} }, console, performance, TextDecoder }); box.importScripts = (...f) => f.forEach(n => vm.runInContext(read('js/' + n), box)); vm.runInContext(read('js/worker.js') + '\n;module.exports.roomy = roomy;', box);
  const { build, roomy } = box.module.exports, bytes = f => { const b = fs.readFileSync(new URL('data/' + f, W)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
  const house = (x0, z0, x1, z1, h) => ({ ring: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], h }), room = roomy([house(0, 0, 10, 10, 7), house(100, 0, 110, 10, 3)], () => true);
  assert.deepEqual([...room(40, 40, 6, 1.2)], [40, 40, 6, 1.2], 'in the open it stays as it is');
  for (const [type, size] of [[6, 1], [10, 1.1], [11, 0.7], [0, 0.8]]) for (let d = 0.8; d < 8; d += 0.9) { const at = room(-d, 5, type, size); if (at) assert.ok(!room.cut(...at), `${type} ${d}: ${at}`); else assert.ok(type === 11 || d < 6, `${type} ${d} finds nowhere`); }
  const over = room(-1.5, 5, 7, 0.9); assert.ok(over && over[3] * 7.8 > 7.8, 'a coconut palm grows over the roof: ' + over);
  const geo = build(bytes('Sanur.bin'), 'denpasar', [], null, true), types = {}; for (let i = 0; i < geo.trees.length; i += 7) types[KIND_OF[geo.trees[i + 5]]] = (types[KIND_OF[geo.trees[i + 5]]] || 0) + 1;
  for (const kind of ['banyan', 'mango', 'frangipani', 'coconut', 'banana']) assert.ok(types[kind] > 10, `${kind} in Sanur: ${types[kind]}`);
});

test('the new modules of the story are in the offline list', () => {
  for (const file of ['js/roam.js', 'js/wake.js', 'js/shops.js', 'js/stock.js', 'js/pavement.js', 'data/cities/canggu/streets.json', 'js/hud.js', 'js/minimap.js', 'js/chart.js', 'js/glyphs.js', 'js/goods-art.js', 'js/vitals.js', 'js/wellbeing.js', 'js/physique.js', 'js/training.js', 'js/gym.js', 'js/gymyard.js', 'js/gymware.js', 'js/city.js', 'js/drawer.js', 'js/wallet.js', 'js/stores.js', 'js/table.js', 'js/hail.js', 'js/jobs.js', 'js/streets.js', 'js/townware.js', 'js/wild.js', 'js/field.js', 'js/refine.js', 'js/activities.js', 'js/body.js', 'js/atlas.js', 'js/kulkul.js', 'js/cast.js', 'js/wardrobe.js', 'js/folk.js', 'js/human.js', 'js/ridekit.js', 'js/scooters.js', 'js/cars.js', 'js/riding.js', 'js/ridework.js', 'js/rides.js', 'assets/human/human.bin', 'assets/human/man-asian.bin', 'assets/human/woman-caucasian.bin']) assert.ok(shell().list.includes(file), file);
});

// ---------------------------------------------------------------------------------- the vehicles seen (js/scooters.js, cars.js, riding.js)

test('every vehicle and rider is sound at its three levels of detail, stands on the ground and stays light', () => offline(async () => {
  const most = name => (SCOOTERS[name] ? [32000, 6500, 1200] : RIDER_KINDS.includes(name) ? [18000, 6800, 2500] : [60000, 13000, 2400]);
  for (const name of [...Object.keys(SCOOTERS), ...Object.keys(CARS), 'taxi', ...RIDER_KINDS]) for (const q of [0, 1, 2]) {
    const { vertices, index } = await build(name, q), at = new Float32Array(vertices.buffer), normal = new Int8Array(vertices.buffer), n = vertices.length / 24, low = [9, 9, 9], high = [-9, -9, -9];
    assert.ok(index.length % 3 === 0 && index.length / 3 < most(name)[q], `${name} ${q}: ${index.length / 3} triangles`);
    assert.ok(index.every(i => i < n), `${name} ${q}: a corner that is not there`);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) { const v = at[i * 6 + k]; assert.ok(Number.isFinite(v)); low[k] = Math.min(low[k], v); high[k] = Math.max(high[k], v); }
      const l = Math.hypot(normal[i * 24 + 12], normal[i * 24 + 13], normal[i * 24 + 14]); assert.ok(l > 100 && l < 140, `${name} ${q}: a normal of ${l}`);
    }
    if (RIDER_KINDS.includes(name)) { assert.ok(low[1] > (name.endsWith('_stop') ? -0.03 : 0.15) && (!name.endsWith('_stop') || low[1] < 0.05) && high[1] < 1.85, `${name} sits from ${low[1]} to ${high[1]}`); continue; }
    assert.ok(Math.abs(low[1]) < 0.03, `${name} ${q} stands at ${low[1]}`);
    if (!SCOOTERS[name]) { const [l, w] = carHalf(CARS[name === 'taxi' ? 'mpv' : name]); assert.ok(high[0] - low[0] < l * 2 + 0.45 && Math.abs(high[2] + low[2]) < 0.05 && high[2] < w + 0.3, `${name} is ${high[0] - low[0]} m long`); }
  }
}));

test('whoever rides has the head of a person: a face of skin looking ahead, eyes, and a helmet round the skull that leaves it free', () => offline(async () => {
  for (const name of RIDER_KINDS) for (const q of [0, 1]) {
    const { vertices: b } = await build(name, q), at = new Float32Array(b.buffer), n = b.length / 24, head = { skin: [], hat: [], eyes: 0 }; let top = 0;
    for (let i = 0; i < n; i++) top = Math.max(top, at[i * 6 + 1]);
    for (let i = 0; i < n; i++) {
      const [x, y, z] = at.subarray(i * 6, i * 6 + 3), [r, g, l, kind] = b.subarray(i * 24 + 16, i * 24 + 20), ahead = (b[i * 24 + 12] << 24 >> 24) / 127; if (y < top - 0.27) continue;
      if (kind === 12) head.skin.push([x, y, z, ahead]); else if (kind === 11 && l > 120 && r < 60 && g < 60) head.hat.push([x, y, z]); else if (kind === 11 && r > 190 && r < 220 && g < 205) head.eyes++;
    }
    const span = (l, k) => Math.max(...l.map(p => p[k])) - Math.min(...l.map(p => p[k])), front = head.skin.filter(p => p[3] > 0.4);
    assert.ok(front.length > (q ? 25 : 90), `${name} ${q}: ${front.length} points of a face`); assert.ok(head.eyes >= 8, `${name} ${q}: no eyes`);
    assert.ok(span(front, 2) > 0.07 && span(front, 2) < 0.19, `${name} ${q}: a face ${span(front, 2)} m wide`);
    assert.ok(span(head.hat, 2) > 0.19 && span(head.hat, 2) < 0.29 && span(head.hat, 0) < 0.36, `${name} ${q}: a helmet of ${span(head.hat, 2)} by ${span(head.hat, 0)} m`);
  }
}));

test('those in the cars are pictured from all sides: nothing cut off, a back first and a face last, and the one played alone', () => offline(async () => {
  const { lookOf } = await import('../web/island/js/characters.js'), cell = 64, { views } = ABOARD;
  const cellAt = (p, j) => { let some = 0, edge = 0, skin = 0; for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) { const s = (y * p.wide + j * cell + x) * 4; if (!p.data[s + 3]) continue; some++; if (!x || x === cell - 1 || !y) edge++; if (y < cell * 0.26 && p.data[s] > p.data[s + 2] * 1.3 && p.data[s] > 70) skin++; } return { some, edge, skin }; };
  for (let k = 0; k < SEATED - 1; k++) { const one = await build('aboard', { cell, nth: k }); assert.deepEqual([one.wide, one.tall], [views * cell, cell]); for (let j = 0; j < views; j++) { const c = cellAt(one, j); assert.ok(c.some > cell * cell * 0.15 && !c.edge, `${k} from side ${j}: ${JSON.stringify(c)}`); } assert.ok(cellAt(one, views - 1).skin > 2 * cellAt(one, 0).skin + 8, `${k} has no face`); }
  const you = await build('aboard', { cell, look: lookOf('you', outfit(chosen(null))) }); assert.deepEqual([you.wide, you.tall], [views * cell, cell]); assert.ok(cellAt(you, views - 1).skin > 20);
}));

test('the people of the traffic: adults of their own, always the same on the same scooter, the nearest few drawn by the crew', async () => {
  const { Rides } = await import('../web/island/js/rides.js');
  assert.equal(FOLK.length, 10); assert.ok(FOLK.filter(f => f.body === 'woman').length >= 4);
  for (const f of FOLK) { const n = Math.floor(f.code * 64); assert.equal(TROUSERS[n & 3], f.tone.bottom); assert.equal(HELMETS[(n >> 2) & 3], f.tone.accent); assert.ok(n >> 4 < SKINS.length && f.tone.gear === 'helmet' && !f.tone.young); }
  const rides = Object.assign(Object.create(Rides.prototype), { faces: new Set(), phone: false, eye: [0, 1.6, 0], crew: { has: npc => npc.dress !== 'folk99' } }), item = (n, x) => ({ n, look: 'city', px: x, pz: 0, speed: 4 });
  const street = Array.from({ length: 30 }, (_, n) => item(n, 2 + n)); rides.face(street); assert.deepEqual([...rides.faces].map(i => i.n), [0, 1, 2, 3]);
  rides.phone = true; rides.face(street); assert.equal(rides.faces.size, 2); rides.phone = false; street[0].free = true; street[1].speed = 0; rides.face(street); assert.deepEqual([...rides.faces].map(i => i.n), [2, 3, 4, 5]);
  rides.crew.has = () => false; rides.face(street); assert.equal(rides.faces.size, 0, 'nobody is handed over before their body is there');
  const who = n => rides.riders(item(n, 0)).map(r => r?.dress); for (let n = 0; n < 80; n++) { assert.deepEqual(who(n), who(n)); assert.notEqual(who(n)[0], who(n)[1]); } assert.ok(new Set(Array.from({ length: 80 }, (_, n) => who(n)[0])).size === 10);
});

test('the n-th vehicle of a kind is always of the same type, and every type has a name and its own size', () => {
  for (const kind of ['scooter', 'car', 'suv', 'van', 'taxi']) for (let n = 0; n < 60; n++) { const type = typeOf(kind, n); assert.equal(type, typeOf(kind, n)); assert.ok(NAMES[type] && (SCOOTERS[type] || CARS[type] || type === 'taxi'), type); }
  for (const type of Object.keys(SCOOTERS)) assert.ok(Array.from({ length: 60 }, (_, n) => typeOf('scooter', n)).includes(type), type + ' is never met');
  assert.equal(typeOf('person', 3), null);
  assert.deepEqual(TOWNS.Canggu.scene.props.filter(p => LEFT[p.model]).map(p => LEFT[p.model]).filter((k, i, a) => a.indexOf(k) === i).sort(), ['scooter', 'van']);
  const m = Object.assign(machine('car', 0, 0, 0), fit('hatch'));
  assert.ok(m.half[0] < TYPES.car.half[0] && outline('car', 0, 0, 0, m.half)[0][1] > outline('car', 0, 0, 0)[0][1]);
});

test('a rider of any size has both hands on the grips and both feet on the board, however the bars are turned', () => {
  const place = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
  for (const [type, s] of Object.entries(SCOOTERS)) for (const look of [{}, { tall: 0.94, slim: 0.92 }, { tall: 1.05, slim: 1.06 }]) for (const steer of [-TURN, 0, TURN / 2]) {
    const tall = look.tall || 1, k = look.slim || 1, { bones } = skeleton(seated(type, steer, look), 0, k), at = (b, x, y, z) => { const p = place(bones[b], x, y, z); return [p[2] * tall + s.seat[0], (p[1] - 0.86) * tall + s.seat[1], -p[0] * tall]; };
    for (const side of [1, -1]) {
      const hand = at(side > 0 ? 4 : 6, side * (0.19 * k + 0.024), 0.822, 0.012), foot = at(side > 0 ? 8 : 10, side * 0.095 * k, 0.08, 0);
      if (!steer) assert.ok(Math.hypot(hand[0] - s.grip[0], hand[1] - s.grip[1] - 0.03, hand[2] + side * s.grip[2]) < 0.03, `${type}: a hand at ${hand}`);
      else assert.ok(Math.hypot(hand[0] - s.grip[0], hand[2] + side * s.grip[2]) < 0.24);
      assert.ok(Math.hypot(foot[0] - s.foot[0] + 0.05, foot[1] - s.foot[1] - 0.055) < 0.04, `${type}: a foot at ${foot}`);
    }
  }
});

test('no maker or model of vehicle is named in the game', () => {
  const makers = /\b(honda|yamaha|suzuki|toyota|daihatsu|mitsubishi|kawasaki|nmax|vario|scoopy|lexi|avanza|xenia|innova|brio|agya|ayla|jimny|carry|gran ?max|xpander|hiace)\b/i;
  for (const file of ['js/scooters.js', 'js/cars.js', 'js/riding.js', 'js/riders.js', 'js/rides.js', 'js/ridework.js', 'js/drive.js', 'js/story-data.js']) assert.ok(!makers.test(read(file)), `${file}: ${read(file).match(makers)?.[0]}`);
});

// ---------------------------------------------------------------------------------- the town's economy and transport

/// A ring road and a street across it, a short lane apart, and a bridge that must not count.
const TOWN_PATHS = [
  { kind: 3, points: [[0, 0], [100, 0], [200, 0], [200, 200], [100, 200], [0, 200], [0, 0]] },
  { kind: 2, points: [[100, 0], [100, 200]] },
  { kind: 1, points: [[400, 400], [430, 400]] },
  { kind: 3, lift: 6, points: [[0, 100], [100, 100]] },
];

test('the streets: the shortest way, in order, and a lane apart is never where a driver is sent from', async () => {
  const { Streets, drivable, pointAt } = await import('../web/island/js/streets.js'), net = new Streets(TOWN_PATHS);
  const way = net.route({ x: 20, z: 0 }, { x: 180, z: 200 }, 'moto');
  assert.ok(way.length >= 358 && way.length <= 362, `${way.length} m`);
  for (let i = 1; i < way.points.length; i++) assert.ok(Math.hypot(way.points[i][0] - way.points[i - 1][0], way.points[i][1] - way.points[i - 1][1]) < 201);
  const line = drivable(way, 'moto');
  assert.ok(line.length > 330 && line.time > line.length / 14 && line.p.every(q => q.every(Number.isFinite)));
  for (let i = 1; i < line.s.length; i++) assert.ok(line.s[i] > line.s[i - 1], 'the distance along the way only grows');
  const [x, z] = pointAt(line, 0), [ex, ez] = pointAt(line, line.length + 50);
  assert.ok(Math.hypot(x - 20, z) < 6 && Math.hypot(ex - 180, ez - 200) < 6, 'from one end to the other');
  assert.ok(net.on(100, 40, 'moto') && !net.on(50, 100, 'moto'), 'not on the bridge');
  const kerb = net.kerb(100, 20, () => true, 'moto');
  assert.ok(kerb && kerb.walk === 0);
  assert.ok(net.kerb(50, 60, () => true, 'moto').walk > 10);
  assert.equal(net.kerb(410, 400, () => true, 'moto'), null, 'the lane apart leads nowhere');
  assert.equal(net.kerb(50, 60, () => false, 'moto'), null, 'nowhere to walk to');
});

test('a ride: whole thousands, dearer when longer, by car and in the evening; the driver gets there and stops', async () => {
  const { fare, roll, HELLOS } = await import('../web/island/js/hail.js'), { Streets, drivable } = await import('../web/island/js/streets.js');
  for (const how of ['moto', 'car']) for (let d = 60; d < 2000; d += 130) {
    assert.equal(fare(d, how) % 1000, 0);
    assert.ok(fare(d + 400, how) > fare(d, how) && fare(d, how, 'evening') >= fare(d, how));
    assert.ok(fare(d, 'car') > fare(d, 'moto'));
  }
  assert.ok(Object.values(HELLOS).flat().length >= 6, 'more than one phrase');
  const way = new Streets(TOWN_PATHS).route({ x: 20, z: 0 }, { x: 180, z: 200 }, 'moto'), line = drivable(way, 'moto');
  const m = { line, at: 0, v: 0, h: 0, how: 'moto', look: 'flat', steer: 0, roll: 0, pitch: 0, spin: 0 };
  let t = 0, there = false, fastest = 0;
  while (!there && t < 240) { there = roll(m, 1 / 30); t += 1 / 30; fastest = Math.max(fastest, m.v); assert.ok(Number.isFinite(m.x + m.z + m.h) && Math.abs(m.roll) <= 0.5); }
  assert.ok(there && fastest < 14.1, `${t.toFixed(0)} s, ${fastest.toFixed(1)} m/s`);
  const stuck = { ...m, at: 5, v: 5 };
  for (let i = 0; i < 300; i++) roll(stuck, 1 / 30, 1.5);
  assert.equal(stuck.v, 0, 'nobody is run over: it waits behind what is in the way');
});

test('errands: between places that exist, paid in whole thousands, the bonus within reach', async () => {
  const { wage } = await import('../web/island/js/jobs.js');
  assert.ok(TOWNS.Canggu.errands.length > 5);
  for (const { places, errands } of Object.values(TOWNS)) for (const [from, to, what, giver, taker] of errands) assert.ok(places[from]?.shown.includes('phone') && places[to]?.shown.includes('phone') && from !== to && what && giver !== taker, `${from} to ${to}`);
  for (let d = 80; d < 1500; d += 90) { const w = wage(d, d / 8); assert.ok(w.pay % 1000 === 0 && w.bonus % 1000 === 0 && w.bonus < w.pay && w.limit > d / 8); }
});

test('the wallet: every kind of payment has a name, sums leave out the cash machine, no note looks like a real one', async () => {
  const { LABELS, money, totals } = await import('../web/island/js/wallet.js');
  for (const kind of PAYMENTS) assert.ok(LABELS[kind], kind);
  assert.deepEqual(totals([['receive', 5000, 'a'], ['meal', -2000, 'b'], ['atm', 50000, 'c'], ['fee', -7500, 'd'], ['ride', -7000, 'e']]), { came: 5000, went: 9000 });
  for (const v of NOTES) { const art = money(v); assert.ok(/"Game (coin|note), /.test(art)); if (v >= 1000) assert.ok(art.includes('PLAY MONEY')); assert.ok(!/bank indonesia|garuda/i.test(art)); }
});

test('clothes: one’s own, lent or bought; what was worn before the shops opened stays; a damaged closet is empty', async () => {
  const { closet, mayWear, PIECES, OUTFIT_PRICE, LENT } = await import('../web/island/js/cast.js');
  assert.deepEqual([...closet(null, { style: 'surf' })], ['surf']);
  assert.deepEqual([...closet('["harian", "nope", 4, "topi-anyam"]')], ['harian', 'topi-anyam']);
  assert.deepEqual([...closet('{oops')], []);
  const none = new Set();
  assert.ok(mayWear(none, 'komang', 'adat') && mayWear(none, 'komang', LENT) && !mayWear(none, 'komang', 'surf') && mayWear(new Set(['surf']), 'komang', 'surf'));
  for (const p of PIECES) assert.ok(p.price > 0 && p.price % 500 === 0 && !Object.hasOwn(OUTFIT_PRICE, p.id));
});

test('the town’s save: old ones load, damaged ones do no harm', async () => {
  const { cityLife } = await import('../web/island/js/city.js'), empty = cityLife(undefined);
  assert.equal(empty.moto, null);
  for (const odd of [null, 3, [], 'x', { moto: { look: 'spaceship', paint: '#ffffff' }, meals: -2, rides: 1.5, jobs: 'a', ate: NaN }]) assert.deepEqual(cityLife(odd), empty, JSON.stringify(odd));
  const kept = cityLife({ moto: { look: 'city', paint: '#2f8f86', extra: 1 }, meals: 2, rides: 3, jobs: 4 });
  assert.deepEqual([kept.moto, kept.meals, kept.rides, kept.jobs], [{ look: 'city', paint: '#2f8f86' }, 2, 3, 4]);
});

// ---------------------------------------------------------------------------------- the map and the kulkul

test('the map fits the whole town, and marks every mission, place to do something and neighbour', () => {
  const area = { minX: -1280, maxX: 450, minZ: -560, maxZ: 1150 }, v = fitArea(area, 1000, 700);
  assert.ok((area.maxX - area.minX) * v.scale <= 1000 && (area.maxZ - area.minZ) * v.scale <= 700);
  assert.equal(v.cx, -415);
  const quests = [{ id: 'a', giver: 'n1', title: 'A', reward: 'r', after: 'x', steps: [{ text: 'go' }, { text: 'back' }] },
    { id: 'b', giver: 'n2', title: 'B', reward: 'r', after: 'y', steps: [{ text: 'hi' }, { text: 'bye' }] }];
  const crowd = [{ id: 'n1', name: 'Wayan', role: 'r', x: 1, z: 2 }, { id: 'n2', name: 'Ayu', role: 'r', x: 5, z: 6 }];
  const story = { s: { quest: 'a', step: 1, done: [], paused: {} }, quests, crowd, npc: id => crowd.find(n => n.id === id), quest: () => quests[0],
    target: () => ({ x: 9, z: 9 }), play: { spots: { pray: { x: 3, z: 3 } } }, drive: { marks: () => [[7, 7]] } };
  const marks = marksOf(story);
  assert.deepEqual(marks.map(m => m.kind), ['quest', 'quest', 'act', 'ride', 'npc', 'npc']);
  assert.deepEqual([marks[0].x, marks[0].on, marks[0].text], [9, true, 'back']);       // the mission followed points where its step does
  assert.deepEqual([marks[1].x, marks[1].on, marks[1].sub], [5, false, 'Available']);
  const beyond = { ...story, town: { area }, drive: { marks: () => [[7, 7], [900, 7], [0, -700]] } };
  assert.deepEqual(marksOf(beyond).filter(m => m.kind === 'ride').map(m => m.x), [7], 'nothing to ride where one cannot go');
});

test('the map has a sign of its own for every kind of place, shop and thing to do', () => {
  for (const kind of [...PLACE_KINDS, ...PLAYS, ...Object.keys(LABELS), 'route', 'till', 'scooter', 'person', 'bowl', 'weights', 'shirt', 'board', 'basket']) assert.ok(GLYPHS.includes(kind), 'no sign for ' + kind);
});

test('the names on the map are streets of the town, long enough to be written along', () => {
  for (const id of IDS) {
    const names = JSON.parse(fs.readFileSync(new URL(`../web/island/${folder(id)}names.json`, import.meta.url))), { area } = TOWNS[id];
    assert.ok(names.length > 4 && JSON.stringify(names).length < 12000, `${id}: ${names.length} names`);
    for (const [name, rank, line] of names) {
      let long = 0;
      for (let i = 2; i < line.length; i += 2) long += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]);
      assert.ok(name.trim() && [1, 2, 3].includes(rank) && line.length % 2 === 0 && long >= 44, `${id}: ${name}, ${Math.round(long)} m`);
      assert.ok(line.every((v, i) => (i % 2 ? v >= area.minZ - PAD - 1 && v <= area.maxZ + PAD + 1 : v >= area.minX - PAD - 1 && v <= area.maxX + PAD + 1)), `${id}: ${name} leaves the map`);
    }
  }
});

test('the interface is one thing: every part of it is in the page once, and in its place', () => {
  const page = fs.readFileSync(new URL('../web/island/index.html', import.meta.url), 'utf8'), count = id => page.split(`id="${id}"`).length - 1;
  for (const file of ['hud', 'minimap', 'atlas', 'economy', 'wellbeing', 'kulkul']) for (const [, id] of fs.readFileSync(new URL(`../web/island/js/${file}.js`, import.meta.url), 'utf8').matchAll(/\$\('((?:story|atlas)-[\w-]+)'\)/g)) assert.equal(count(id), 1, `${file}.js wants #${id}`);
  const part = (from, to) => page.slice(page.indexOf(`id="${from}"`), page.indexOf(`id="${to}"`)), hud = part('story-hud', 'story-panel'), menu = part('story-panel', 'story-wheel');
  for (const id of ['story-menu', 'story-quest', 'story-vitals', 'story-kulkul', 'story-need', 'story-toast', 'story-map', 'story-bag', 'story-phone']) assert.ok(hud.includes(`id="${id}"`), id);
  for (const id of ['story-gauges', 'story-who', 'story-mood', 'story-eye', 'story-full', 'story-reset']) assert.ok(menu.includes(`id="${id}"`), id + ' is in the menu');
  assert.ok((hud.match(/<button/g) || []).length <= 6, 'few buttons while one plays');
});

test('the rim of the small map is three equal arcs that do not touch, in the order of the gauges', () => {
  const ends = HARMONIES.map((_, i) => [arcOf(i), arcOf(i) + ARC]);
  for (let i = 0; i < 3; i++) assert.ok((ends[(i + 1) % 3][0] - ends[i][1] + Math.PI * 4) % (Math.PI * 2) > 0.1, 'a gap after ' + HARMONIES[i][0]);
  assert.deepEqual(HARMONIES.map(h => h[0]), ['parahyangan', 'pawongan', 'palemahan']);
  assert.deepEqual([4, 96, 204, 996, 1240].map(metresAway), ['4 m', '96 m', '200 m', '1.0 km', '1.2 km']);
});

test('everything one can hold is painted, and nothing is painted for nothing', () => {
  for (const id of Object.keys(GOODS)) assert.match(art(id), /^<svg viewBox="0 0 48 48"(?!.*(?:NaN|undefined))/, id);
  for (const id of PAINTED) assert.ok(GOODS[id], id);
});

test('a name keeps off the HUD and off the names before it, and stays by its head', () => {
  const card = { l: 6, t: 6, r: 248, b: 228 }, side = { l: 260, t: 6, r: 390, b: 380 }, first = { l: 68, t: 298, r: 132, b: 322, name: true }, at = (x, top, taken, sought) => namePlace(x, top, 60, 390, taken, sought);
  assert.deepEqual(at(100, 300, [card, side]), { left: 70, top: 300 }, 'room enough: right over the head');
  assert.deepEqual(at(200, 215, [card]), { left: 170, top: 228 }, 'at the edge of the card: just below');
  assert.deepEqual(at(110, 300, [first]), { left: 80, top: 278 }, 'above the name it would lie on');
  assert.equal(at(110, 210, [card, { ...first, t: 226, b: 250 }]).top, 250, 'below the card and the name that is there already');
  assert.deepEqual(at(100, 60, [card]), { left: 70, top: 60 }, 'behind the card with its head, not dragged away');
  assert.equal(at(270, 250, [side]).left, 240); assert.equal(at(270, 250, [side], true).left, 200, 'whom one looks for steps out');
  assert.equal(at(2, 300, []).left, 4, 'whole at the edge of the screen'); assert.equal(at(-40, 300, []).left, -70, 'gone with who is gone');
});

test('choosing a mission on the map keeps the step of the one left, and gives it back later', () => {
  const quests = [{ id: 'a', steps: [{}, {}, {}] }, { id: 'b', steps: [{}, {}] }];
  const story = { s: { quest: 'a', step: 2, done: [], paused: {} }, quests, ui() {}, save() {}, w: { redraw() {} } };
  assert.ok(Story.prototype.choose.call(story, 'b'));
  assert.deepEqual([story.s.quest, story.s.step, story.s.paused], ['b', 0, { a: 2 }]);
  assert.ok(Story.prototype.choose.call(story, 'a'));
  assert.deepEqual([story.s.quest, story.s.step, story.s.paused], ['a', 2, { b: 0 }].slice(0, 2).concat([{}]));
  assert.ok(!Story.prototype.choose.call(story, 'a'), 'the one already followed');
  story.s.done.push('b');
  assert.ok(!Story.prototype.choose.call(story, 'b'), 'a finished one');
});

test('the kulkul: only violence strikes them, calm silences them, five bring the pecalang', () => {
  const said = [], fines = [], walker = { x: 0, z: 3 };
  const story = { toast: t => said.push(t), crowd: [walker], drunk: { b: 90 }, bazaar: { fine: n => (fines.push(n), 'Rp 150.000') }, ui() {}, save() {},
    drive: { riding: { m: { x: 0, z: 0, v: 22 } }, moment: null, leave() { this.riding = null; } } };
  const watch = new Watch(story);
  for (let t = 0; t < 120; t += 0.1) watch.step(0.1);
  assert.equal(watch.level, 0, 'neither speed beside people nor drink at the handlebars is their business');
  for (const why of ['fast', 'tipsy', 'crash', 'rude', undefined]) watch.raise(KULKUL, why);
  assert.equal(watch.level, 0, 'nor a fall, nor a loud word');
  assert.deepEqual([said, fines], [[], []]);
  watch.raise(1, 'attack'); watch.raise(1, 'fight');
  assert.equal(drums(watch.level), 2, 'a blow is');
  for (let t = 0; t < QUIET + 70; t += 0.1) watch.step(0.1);
  assert.equal(drums(watch.level), 0, 'a quiet while silences it');
  watch.raise(KULKUL, 'fight');
  assert.deepEqual(fines, [PECALANG_FINE]);
  assert.equal(story.drive.riding, null, 'the pecalang send the visitor on foot');
  assert.equal(drums(watch.level), 1);
  assert.match(said.at(-1), /pecalang/);
  for (const [file, text] of ['drunk', 'drive', 'lives', 'bonds', 'city', 'riding'].map(f => [f, fs.readFileSync(new URL(`../web/island/js/${f}.js`, import.meta.url), 'utf8')])) for (const [, why] of text.matchAll(/watch\??\.raise\([^)]*'(\w+)'\)/g)) assert.ok(VIOLENCE[why], file + ' calls the pecalang for ' + why);
});

// ---------------------------------------------------------------------------------- going anywhere

/// Flat ground, a terrace, a wall, a tree and a house in a row to the north, the sea to the west.
function open_ground({ ground = () => 0, things = [], solid = () => false } = {}) {
  const obstacles = new Obstacles({ things: {}, ground, trees: [], posts: [] });
  for (const o of things) obstacles.put({ ux: 1, uz: 0, y: ground(o.x, o.z), ...o });
  const area = { minX: -60, maxX: 60, minZ: -60, maxZ: 60 }, sea = { points: [-400, -400, -20, -400, -20, 400, -400, 400], rings: [0] };
  const story = Object.assign(Object.create(Story.prototype), { w: { ground, solid, bounds: { minX: -300, maxX: 300, minZ: -300, maxZ: 300 }, room: () => null }, town: { area }, obstacles, crowd: [], keys: new Set(), now: 0, s: { x: 0, z: 0 }, heading: 0, speed: 0, side: 1, said: [], toast(t) { this.said.push(t); } });
  story.reach = reachOf(area, story.w.bounds); story.coast = new Coast({ faces: 'west', sea: [-200, 0], surf: 8 }, area, sea); story.inland = new Inland(story.reach, sea); story.roam = new Roam(story);
  story.go = (dx, dz, seconds, v = dx || dz ? 1.6 : 0) => { let highest = 0; for (let t = 0; t < seconds; t += 1 / 30) { story.now += 33; const { x, z } = story.s; if (!story.roam.climbing(1 / 30)) { story.speed = story.roam.pace(v, v > 3); story.heading = Math.atan2(dx, -dz); story.slide(dx * story.speed / 30, dz * story.speed / 30); if (Math.hypot(story.s.x - x, story.s.z - z) < 0.01) story.roam.against(dx, dz, 1 / 30); story.roam.step(1 / 30, story.speed); } highest = Math.max(highest, story.roam.up); } return highest; };
  return story;
}

test('one goes past the town, up a terrace, over a garden wall and down again; a tree and a house still stand in the way', () => {
  const far = open_ground(); far.s.x = 55; far.go(1, 0, 20);
  assert.ok(far.s.x > 80, 'no edge at the end of the town: ' + far.s.x);
  far.s.x = 328; far.go(1, 0, 3); assert.ok(far.s.x < 330 && far.said.length === 1, 'the end of the ground says so, once: ' + far.said);
  const step = open_ground({ things: [{ x: 0, z: -4, hw: 3, hd: 1.5, top: 0.4 }] }), high = step.go(0, -1, 2.4);
  assert.ok(Math.abs(high - 0.4) < 0.01 && Math.abs(step.roam.up - 0.4) < 0.01, 'on the terrace: ' + step.roam.up); step.go(0, -1, 3); assert.ok(step.s.z < -6 && step.roam.up === 0, 'and down behind it');
  const wall = open_ground({ things: [{ x: 0, z: -3, hw: 6, hd: 0.12, top: 1.4, climb: true }] }), over = wall.go(0, -1, 6);
  assert.ok(wall.s.z < -4 && over > 1.3 && wall.roam.up === 0, 'over the wall: ' + [wall.s.z, over, wall.roam.up]);
  for (const [why, o] of [['too high', { top: 2.6, climb: true }], ['not to be climbed', { top: 1.4 }]]) { const shut = open_ground({ things: [{ x: 0, z: -3, hw: 6, hd: 0.12, ...o }] }); shut.go(0, -1, 6); assert.ok(shut.s.z > -2.7, why); }
  const house = open_ground({ things: [{ x: 0, z: -3, hw: 6, hd: 0.12, top: 1.4, climb: true }], solid: (x, z) => z < -3.6 }); house.go(0, -1, 6); assert.ok(house.s.z > -3.2, 'nobody lands inside a house: ' + house.s.z);
  const tree = open_ground({ things: [{ x: 0, z: -3, r: 0.3, top: 6 }] }); tree.go(0, -1, 5); assert.ok(tree.s.z < -4.5, 'one walks round a trunk: ' + tree.s.z);
  const cliff = open_ground({ ground: (x, z) => (z < -5 ? -6 : 0) }); cliff.go(0, -1, 4.2); assert.ok(cliff.roam.up > 0.5 || cliff.roam.fall > 0 || cliff.s.z < -5, 'off the edge one falls'); cliff.go(0, 0, 3); assert.equal(cliff.roam.up, 0);
});

test('the sea is entered, waded and swum, and one comes out of it where one went in', () => {
  const s = open_ground(); s.s.x = -7; assert.equal(s.roam.depth(-14, 0), 0); let last = -1;
  for (const x of [-21, -23, -26, -30, -36]) { const d = s.roam.depth(x, 0); assert.ok(d > last, `deeper at ${x}: ${d}`); last = d; }
  s.go(-1, 0, 11); assert.ok(s.roam.water > 0.1 && s.roam.up < 0 && !s.roam.swims, 'up to the knees: ' + s.roam.up); assert.equal(s.roam.body().state, undefined);
  s.go(-1, 0, 14); assert.ok(s.roam.swims && s.s.x < -30, 'out of one\'s depth: ' + s.s.x); const b = s.roam.body();
  assert.equal(b.state, 'swim'); assert.ok(b.tilt.pitch > 1.2 && b.y < 0, 'lying in the water'); assert.ok(s.roam.pace(4.8, true) > s.roam.pace(1.6, false));
  s.go(0, 0, 4); assert.equal(s.roam.flat, 0, 'upright when still'); s.go(0, 0, 6); assert.equal(s.roam.flat, -1, 'then on the back');
  assert.ok(s.roam.shore[0] > -20 && s.open(...s.roam.shore), 'where one is found again after a pause'); assert.ok(s.roam.wake(1).lie > 0.9);
  s.go(1, 0, 24); assert.ok(!s.roam.swims && s.s.x > -18 && s.roam.up === 0, 'back on the sand: ' + [s.s.x, s.roam.up]); assert.equal(s.roam.wake(1), null);
  for (const state of ['swim', 'climb']) for (const pace of state === 'swim' ? [-1, 0, 0.5, 1, 1.5, 2, 3] : [1]) for (let k = 0; k <= 12; k++) { const p = posture(state, {}, k / 3, state === 'swim' ? k / 2 : k / 12, pace); for (const [key, v] of Object.entries(p)) assert.ok(Number.isFinite(v) && Math.abs(v) < 7, `${state} ${pace} ${key}: ${v}`); }
});

test('the crawl: in at the width of the shoulder, under the body, out by the hip, back over the water with the elbow high', () => {
  const at = (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]], turn = Math.PI * 2, steps = 120;
  // seen from the water: to the side, ahead of the shoulder, up
  const seen = (u, pace = 2) => { const ph = u * turn, roll = rolled(ph), p = posture('swim', {}, 1, ph, pace), { bones } = skeleton(p, 0, 1), w = q => { const [x, y, z] = q; return [x * Math.cos(roll) + z * Math.sin(roll), y - 1.38, x * Math.sin(roll) - z * Math.cos(roll)]; }; return { p, roll, l: w(at(bones[4], [0.212, 0.83, 0])), le: w(at(bones[3], [0.212, 1.11, 0])), r: w(at(bones[6], [-0.212, 0.83, 0])), nose: at(bones[2], [0, 1.6, 0.12]) }; };
  let last = seen(0), high = 0, deep = 0, back = 0;
  for (let i = 1; i <= steps * BREATH; i++) {
    const s = seen(i / steps), u = (i / steps) % 1;
    for (const key of ['al', 'ar', 'ol', 'or', 'el', 'er']) { assert.ok(s.p[key] > -0.6 && s.p[key] < 3.1, `the shoulder never goes right round: ${key} ${s.p[key]}`); assert.ok(Math.abs(s.p[key] - last.p[key]) < 0.13, `${key} leaps at ${u}`); }
    assert.ok(Math.hypot(...s.l.map((v, k) => v - last.l[k])) < 0.1, `the hand leaps at ${u}`);
    const o = seen(i / steps + 0.5); for (const [k, sign] of [[0, -1], [1, 1], [2, 1]]) assert.ok(Math.abs(o.l[k] - sign * s.r[k]) < 0.02, 'one arm does what the other did half a cycle before');
    if (u > 0.68 && u < 0.86) { assert.ok(s.le[2] > s.l[2] && s.le[2] > 0.2, `back over the water, the elbow above the hand, at ${u}: ${s.le[2]} ${s.l[2]}`); back++; }
    high = Math.max(high, s.l[2]); deep = Math.min(deep, s.l[2]); last = s;
  }
  assert.ok(back && high > 0.15 && deep < -0.5, `out of the water and well into it: ${high} ${deep}`);
  const enter = seen(0.08), pull = seen(0.32), out = seen(0.55);
  assert.ok(Math.abs(enter.l[0] - 0.21) < 0.09 && enter.l[1] > 0.45, 'in ahead of the shoulder: ' + enter.l); assert.ok(Math.abs(pull.l[0]) < 0.12 && pull.l[2] < -0.5, 'under the body: ' + pull.l); assert.ok(out.l[1] < -0.45 && out.l[0] > 0.2, 'out by the hip: ' + out.l);
  const roll = Array.from({ length: steps }, (_, i) => rolled(i / steps * turn)), most = Math.max(...roll) * 180 / Math.PI; assert.ok(Math.abs(most - 35) < 1.5 && Math.abs(Math.min(...roll) + Math.max(...roll)) < 0.01, 'thirty-five degrees to each side: ' + most);
  const beats = Array.from({ length: steps }, (_, i) => Math.sign(seen((i + 0.5) / steps).p.tl - 0.02)).filter((v, i, all) => v !== all.at(i - 1)).length; assert.equal(beats, 6, 'six beats of the legs in a cycle');
  const breaths = Array.from({ length: steps * BREATH }, (_, i) => seen(i / steps)).map(s => s.p.turn + s.roll < -0.6).filter((v, i, all) => v && !all.at(i - 1)).length; assert.equal(breaths, 1, 'one breath in three cycles');
  const s = open_ground(); s.s.x = -40; s.go(-1, 0, 3); const from = s.roam.stroke; assert.ok(from < turn * BREATH, 'the stroke does not add up');
  Object.assign(s.roam, { swims: true, water: 3, hard: 1, flat: 1, stroke: 1 }); s.roam.depth = () => 3; for (let i = 0; i < 60; i++) s.roam.step(1 / 60, 2.1); assert.ok(Math.abs((s.roam.stroke - 1) / turn - 1 / 1.2) < 0.02, 'a cycle in 1.2 s: ' + (s.roam.stroke - 1) / turn);
});

// ---------------------------------------------------------------------------------- who is played, and everyone else

test('four people to play, each with a skin, a build and a first outfit that exists', () => {
  assert.equal(HEROES.length, 4);
  assert.equal(new Set(HEROES.map(h => h.id)).size, 4);
  for (const h of HEROES) assert.ok(HERO_SKINS[h.skin] && ['man', 'woman'].includes(h.body) && STYLES.some(s => s.id === h.style), h.id);
  assert.ok(STYLES.filter(s => s.group === 'local').length >= 4 && STYLES.filter(s => s.group === 'visitor').length >= 4);
  for (const s of STYLES) assert.ok(s.name && s.note && s.tone.topKind && s.tone.bottomKind && s.tone.top && s.tone.bottom, s.id);
});

test('any choice is worn: a damaged one falls back, temple dress is offered to all, a woman is never bare-chested', () => {
  assert.deepEqual(chosen('nonsense'), { who: 'komang', style: 'silat' });
  assert.deepEqual(chosen(JSON.stringify({ who: 'lea', style: 'nope' })), { who: 'lea', style: HEROES.find(h => h.id === 'lea').style });
  assert.ok(classic({ who: 'komang', style: 'adat' }) && !classic(chosen(null)) && outfit(chosen(null)).role === 'player', 'all four wear the one human body');
  for (const h of HEROES) for (const s of STYLES) {
    const look = outfit({ who: h.id, style: s.id });
    assert.equal(look.body, h.body);
    if (h.body === 'woman') assert.notEqual(look.topKind, 'bare', h.id + ' ' + s.id);
    if (h.body === 'woman') assert.notEqual(look.gear, 'udeng');
  }
  assert.equal(outfit({ who: 'jake', style: 'adat' }).bottomKind, 'sarong');
  assert.equal(outfit({ who: 'jake', style: 'adat' }).role, 'player');
});

test('anyone met can be greeted once for a little harmony, and asked the way', () => {
  assert.equal(towards({ x: 0, z: 0 }, 0, { x: 0, z: -10 }), 'straight ahead of you');
  assert.equal(towards({ x: 0, z: 0 }, 0, { x: 10, z: 0 }), 'on your right');
  assert.equal(towards({ x: 0, z: 0 }, Math.PI / 2, { x: 10, z: 0 }), 'straight ahead of you');
  assert.deepEqual([far(10), far(143), far(1240)], ['right there', '140 m away', '1.2 km away']);
  const gained = [], story = { town: TOWNS.Canggu, s: { x: 0, z: 0 }, heading: 0, now: 0, stage: { extras: [{ x: 1, z: 1 }], walkers: [] }, gain: h => (gained.push(h), ['+1 Pawongan']), toast() {}, ui() {}, save() {},
    target: () => ({ x: 0, z: -300 }), quest: () => ({ title: 'The market' }), atlas: { pin: null }, w: { redraw() {} } };
  const folk = new Folk(story), p = folk.nearest(0, 0, 3);
  assert.equal(p.kind, 'extra');
  const hello = folk.talk(p), greet = hello.choices.find(c => c.label === 'Om Swastiastu');
  greet.go(); greet.go();
  assert.equal(gained.length, 1, 'kindness counts once a person');
  const way = hello.choices.find(c => c.label === 'Ask the way').go();
  assert.match(way.text, /The market.*300 m.*straight ahead/);
  assert.deepEqual(story.atlas.pin, { x: 0, z: -300, title: 'The market' });
});

test('the human bodies: every vertex tied to a bone of the skeleton, standing on the ground, two eyes either side', async () => {
  const { readFileSync } = await import('node:fs');
  const buf = readFileSync(new URL('../web/island/assets/human/human.bin', import.meta.url)), meta = JSON.parse(readFileSync(new URL('../web/island/assets/human/human.json', import.meta.url), 'utf8'));
  const [n, skin, tris] = new Uint32Array(buf.buffer, buf.byteOffset, 4);
  assert.ok(n > 13000 && n < 65536 && skin <= n && tris > 20000);
  const bones = new Uint8Array(buf.buffer, buf.byteOffset + 16, n * 2);
  assert.ok(bones.every(b => b <= 12));
  for (const build of ['man-asian', 'woman-asian', 'man-caucasian', 'woman-caucasian']) {
    const f = readFileSync(new URL(`../web/island/assets/human/${build}.bin`, import.meta.url)), p = new Int16Array(f.buffer, f.byteOffset, f.length / 2);
    assert.equal(p.length, n * 3);
    let low = Infinity, high = -Infinity;
    for (let i = 1; i < p.length; i += 3) { low = Math.min(low, p[i]); high = Math.max(high, p[i]); }
    assert.ok(Math.abs(low) < 150 && high > 16500 && high < 18500, build + ' stands 1.65-1.85 m on the ground');
    const [l, r] = meta.builds[build].eyes;
    assert.ok(l[0] > 0.02 && r[0] < -0.02 && Math.abs(l[1] - r[1]) < 1e-3, build);
  }
  assert.match(readFileSync(new URL('../web/island/assets/LICENSES.txt', import.meta.url), 'utf8'), /human\/man-asian\.bin .*CC0 1\.0/);
});

test('faces have the measures of real ones, nobody has the face of another, and the four are the furthest apart', async () => {
  const { readFileSync } = await import('node:fs'), { loadHuman, buildOf } = await import('../web/island/js/human.js'), { mold } = await import('../web/island/js/mold.js'), { measuresOf } = await import('../web/island/js/features.js');
  const cast = await import('../web/island/js/cast.js'), { someone, KIN } = await import('../web/island/js/looks.js'), kept = globalThis.fetch, read = async url => { const b = readFileSync(url); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
  globalThis.fetch = read;
  try {
    const shaped = async look => {
      const h = await loadHuman(buildOf(look)), P = Float32Array.from(h.pos, v => v / 1e4), m = mold(P, h.n, i => h.bone[i] === 2, h.meta, measuresOf(look), h.kin), [ex, ey, ez] = m.eyes[0], bare = i => h.bone[i] === 2 && i < h.skin;
      const across = (y, back) => { let a = 0; for (let i = 0; i < h.n; i++) if (bare(i) && Math.abs(P[i * 3 + 1] - y) < 0.009 && P[i * 3 + 2] > back) a = Math.max(a, Math.abs(P[i * 3])); return a * 2000; };
      return { h, P, m, eyes: ex * 2000, nose: (ey - m.tip[1]) * 1000, mouth: (ey - m.mouth[1]) * 1000, chin: (ey - m.chin) * 1000, out: (m.tip[2] - m.mouth[2]) * 1000, cheeks: across(ey - 0.02, ez - 0.06), jaw: across(m.mouth[1], m.mouth[2] - 0.1) };
    };
    const looks = [...cast.HEROES.map(h => cast.outfit({ who: h.id, style: h.style })), ...KIN.flatMap(k => [1, 2].map(n => ({ ...someone(`face~${n}`, k.id).tone, who: `~face-${k.id}-${n}` })))], all = [];
    for (const look of looks) {
      const f = await shaped(look), { h, P } = f, name = `${look.who}: ${JSON.stringify(Object.fromEntries(Object.entries(f).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, +v.toFixed(1)])))}`;
      const inside = (v, a, b) => v >= a && v <= b;
      assert.ok(P.every(Number.isFinite) && [...f.m.eyes.flat(), ...f.m.mouth, ...f.m.tip, ...f.m.brows.flat(2)].every(Number.isFinite), name);
      assert.ok(inside(f.eyes, 55, 71) && inside(f.nose, 31, 52) && inside(f.mouth, 55, 80) && inside(f.chin, 92, 131) && inside(f.out, 5, 20) && inside(f.cheeks, 118, 158) && inside(f.jaw, 92, 146) && f.jaw < f.cheeks + 2, name);
      assert.ok(f.mouth / f.eyes > 0.88 && f.mouth / f.eyes < 1.3 && f.eyes / f.cheeks > 0.38 && f.eyes / f.cheeks < 0.53, `the features of ${name} are where one expects them`);
      let skew = 0, far = 0; for (let i = 0; i < h.n; i++) { if (h.bone[i] !== 2) far = Math.max(far, Math.abs(P[i * 3] - h.pos[i * 3] / 1e4)); else if (h.pos[i * 3] === 0) skew = Math.max(skew, Math.abs(P[i * 3])); }
      assert.ok(skew < 1e-4 && far < 1e-6, `${name}: the middle stays in the middle, the body is left alone`);
      const lids = (V, [x, y, z], R) => { let near = 1; for (let i = 0; i < h.skin; i++) if (h.bone[i] === 2 && V[i * 3 + 2] > z) near = Math.min(near, Math.hypot(V[i * 3] - x, V[i * 3 + 1] - y, V[i * 3 + 2] - z) - R); return near; };
      const lid = lids(P, f.m.eyes[0], f.m.eyeR), first = lids(Float32Array.from(h.pos, v => v / 1e4), h.meta.eyes[0], h.meta.eyeR);
      assert.ok(lid > first - 0.0012, `${name}: the lids lie round the eyeball as on the head it comes from (${(lid * 1000).toFixed(1)} mm, ${(first * 1000).toFixed(1)})`);
      all.push(f);
    }
    // the same points, compared over the front of the face, their eyes brought together: millimetres apart on average
    const gap = (a, b) => { let sum = 0, c = 0; const [, ya, za] = a.m.eyes[0], [, yb, zb] = b.m.eyes[0]; for (let i = 0; i < a.h.skin; i++) if (a.h.bone[i] === 2 && a.P[i * 3 + 2] > za - 0.03 && a.P[i * 3 + 1] < ya + 0.03 && a.P[i * 3 + 1] > ya - 0.13) { sum += Math.hypot(a.P[i * 3] - b.P[i * 3], a.P[i * 3 + 1] - ya - b.P[i * 3 + 1] + yb, a.P[i * 3 + 2] - za - b.P[i * 3 + 2] + zb); c++; } return sum / c * 1000; };
    let least = 99, four = 99; for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) { const d = gap(all[i], all[j]); least = Math.min(least, d); if (i < 4) four = Math.min(four, d); }
    assert.ok(least > 1.1, `two people have nearly the same face: ${least.toFixed(2)} mm`); assert.ok(four > 3, `two of the four are alike: ${four.toFixed(2)} mm`);
    // a face is the same each time, and without the other heads it still has its measures
    const lone = await loadHuman('man-asian'), Q = Float32Array.from(lone.pos, v => v / 1e4), m = mold(Q, lone.n, i => lone.bone[i] === 2, lone.meta, measuresOf(looks[0]), null), again = await shaped(looks[0]);
    assert.ok(Math.abs(m.eyes[0][0] - again.m.eyes[0][0]) < 1e-9 && Math.abs(m.mouth[1] - again.m.mouth[1]) < 0.003 && Q.every(Number.isFinite)); assert.deepEqual([...again.P], [...all[0].P]);
    assert.equal(new Set(cast.HEROES.map(h => [h.tall, h.shape.muscle, h.shape.fat].join())).size, 4, 'no two of the four have the same build'); assert.equal(new Set(cast.HEROES.map(h => h.skin)).size, 4);
  } finally { globalThis.fetch = kept; }
});

test('four people, four heads: each has a face, a hairline and clothes of their own, and no skin comes through a shirt', async () => {
  const { readFileSync } = await import('node:fs');
  const { loadHuman, dressHuman, buildOf } = await import('../web/island/js/human.js'), { Crew, npcBody, personShape, painted } = await import('../web/island/js/characters.js'), cast = await import('../web/island/js/cast.js');
  const { hairline, SHELL } = await import('../web/island/js/hair.js');
  const kept = globalThis.fetch;
  globalThis.fetch = async url => { const b = readFileSync(url); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
  try {
    for (const hero of cast.HEROES) for (const style of ['adat', 'nomade', 'ojek', 'harian']) {
      const look = Crew.prototype.lookOf('you', cast.outfit({ who: hero.id, style })), name = hero.id + ' ' + style;
      const body = painted(look, dressHuman(await loadHuman(buildOf(look)), npcBody(look, false, true), { FLAT: 6 })), { vertices: v, indices } = personShape(look, true, true, false, body);
      assert.ok(body.paint.length === 44 && body.paint.every(Number.isFinite) && body.crown.every(Number.isFinite), name + ' can be painted');
      const used = new Set(indices);
      let shells = 0, low = 1, bare = 0, out = 0;
      const [C, R] = body.meta.skullFit;
      for (const i of used) {
        const o = i * 13, mat = v[o + 9];
        if (mat === SHELL) { shells++; low = Math.min(low, hairline(v[o + 6], v[o + 7], v[o + 8], body.meta)); if (look.gear === 'helmet' && v[o + 1] > C[1] + 0.05) out = Math.max(out, Math.hypot((v[o] - C[0]) / (R[0] + 0.032), (v[o + 1] - C[1]) / (R[1] + 0.032), (v[o + 2] - C[2]) / (R[2] + 0.032))); }
        if (mat === 1 && v[o + 1] > 1.07 && v[o + 1] < 1.27 && Math.abs(v[o]) < 0.11) bare++;
      }
      assert.ok(shells > 800 && low > -0.0141, `${name}: hair grows from the scalp (${shells}, ${low})`);
      assert.equal(bare, 0, name + ': no skin is drawn behind the front of a shirt');
      assert.ok(out < 1, `${name}: hair stays inside a helmet (${out})`);
    }
  } finally { globalThis.fetch = kept; }
  // the shader draws the hairline that hair.js grows it from
  const numbers = text => text.match(/\d+\.\d+/g).join(), js = readFileSync(new URL('../web/island/js/hair.js', import.meta.url), 'utf8').match(/const line = (0\.064.*);/)[1], gl = readFileSync(new URL('../web/island/js/characters.js', import.meta.url), 'utf8').match(/float az = atan\(abs.*\n\s*float line = (0\.064.*);/);
  assert.equal(numbers(js).replace('0.52,0.2,', ''), numbers(gl[1].replace('(1.0 - ', '(1 - ')), 'one hairline, written twice'); assert.ok(/meta\.low/.test(js) && /uPaint\[10\]\.w/.test(gl[1]), 'and as low in front in both');
});

test('the human bodies dressed: every person in every outfit is whole, light enough, and their lips are where the mouth is', async () => {
  const { readFileSync } = await import('node:fs');
  const { loadHuman, dressHuman, buildOf } = await import('../web/island/js/human.js'), { Crew, npcBody, personShape } = await import('../web/island/js/characters.js'), cast = await import('../web/island/js/cast.js');
  const kept = globalThis.fetch;
  globalThis.fetch = async url => { const b = readFileSync(url); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
  try {
    for (const hero of cast.HEROES) for (const style of cast.STYLES) {
      const look = Crew.prototype.lookOf('you', cast.outfit({ who: hero.id, style: style.id })), name = hero.id + ' ' + style.id;
      const body = dressHuman(await loadHuman(buildOf(look)), npcBody(look, false, true), { FLAT: 6 }), all = personShape(look, true, true, false, body);
      assert.ok(all.vertices.every(Number.isFinite), name + ' has no broken point');
      assert.ok(all.vertices.length / 13 < 65536 && all.indices.length / 3 < 66000, name + ' stays under the index and triangle limits');
      const [, y, , up, down] = body.meta.mouth, eye = body.meta.eyes[0][1];
      assert.ok(eye - y > 0.06 && eye - y < 0.09 && up > 0.003 && down > 0.003, name + ': the mouth is below the nose');
      const wall = []; for (let i = 0; i < body.vertices.length; i += 13) if (body.vertices[i + 9] === 11) wall.push(i);      // teeth behind the lips, never in front
      assert.ok(wall.length === 45 && wall.every(i => body.vertices[i + 10] === 2 && Math.abs(body.vertices[i + 1] - y) < 0.016 && body.vertices[i + 2] < body.meta.mouth[2] - 0.01), name + ' has a mouth behind the lips');
    }
  } finally { globalThis.fetch = kept; }
});

test('the neighbours of Canggu: each whole, and again in half the triangles over the same points, for distance and shadows', async () => {
  const { readFileSync } = await import('node:fs');
  const { measure } = await import('../web/island/js/tailor.js'), { Crew } = await import('../web/island/js/characters.js');
  const kept = globalThis.fetch;
  globalThis.fetch = async url => { const b = readFileSync(url); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
  try {
    for (const n of TOWNS.Canggu.npcs) {
      const b = await measure(Crew.prototype.lookOf(n.id, n.tone), true), points = b.vertices.length / 13, whole = b.indices.length - b.few;
      assert.ok(b.vertices.every(Number.isFinite) && points < 65536, n.id + ' has no broken point');
      const { far } = b;                                             // the same person from across a street
      assert.ok(far.indices.length / 3 > 1500 && far.indices.length / 3 < 7500 && far.vertices.length / 13 < 4500 && far.uvs.length / 2 === far.vertices.length / 13, `${n.id}: ${far.indices.length / 3} far triangles, ${far.vertices.length / 13} points`);
      assert.ok(far.vertices.every(Number.isFinite) && far.indices.every(i => i < far.vertices.length / 13));
      const tall = V => { let top = 0; for (let i = 1; i < V.length; i += 13) top = Math.max(top, V[i]); return top; };
      assert.ok(Math.abs(tall(far.vertices) - tall(b.vertices)) < 0.03, `${n.id} changes height with distance`);
      assert.ok(b.few % 3 === 0 && b.few > whole * 0.3 && b.few < whole * 0.62, `${n.id}: ${b.few / 3} light triangles of ${whole / 3}`);
      let head = 0, across = 0;                                     // a triangle from the inside of a lip to its outside shows as a hole
      for (let t = whole; t < b.indices.length; t += 3) {
        const V = b.vertices, at = [0, 1, 2].map(k => b.indices[t + k] * 13), facing = (i, j) => V[i + 3] * V[j + 3] + V[i + 4] * V[j + 4] + V[i + 5] * V[j + 5];
        if (V[at[0] + 1] < 1.44 || V[at[0] + 9] >= 14) continue;
        head++;
        if (Math.min(facing(at[0], at[1]), facing(at[1], at[2]), facing(at[2], at[0])) < -0.2) across++;
      }
      assert.ok(head > 3000 && across < head * 0.015, `${n.id}: ${across} of ${head} light triangles of the head join opposite sides`);
    }
  } finally { globalThis.fetch = kept; }
});

test('one known from afar by their clothes: a dense beard that stops short of the hair, a long-sleeved sweatshirt, washed jeans, a watch on the right wrist', async () => {
  const { readFileSync } = await import('node:fs');
  const { measure } = await import('../web/island/js/tailor.js'), { Crew } = await import('../web/island/js/characters.js'), { SHELL, STUBBLE, hairline } = await import('../web/island/js/hair.js');
  const kept = globalThis.fetch;
  globalThis.fetch = async url => { const b = readFileSync(url); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
  try {
    const { tone } = townsfolk([113, -110], { town: 'Biaung' }).lives.find('noe').npc; assert.deepEqual([tone.beard, tone.hair, tone.topKind, tone.denim], ['thick', 'crop', 'sweat', true]);
    let meta = null; const made = async more => { const { vertices: v, indices, few, ...rest } = await measure(Crew.prototype.lookOf('noe', { ...tone, ...more }), false), used = [...new Set(indices.subarray(0, indices.length - few))]; assert.ok(v.every(Number.isFinite) && v.length / 13 < 65536); meta = rest.meta; return used.map(i => v.subarray(i * 13, i * 13 + 13)); };
    const points = await made({}), hex = (c, h) => [1, 3, 5].every((at, j) => Math.abs(c[6 + j] - parseInt(h.slice(at, at + 2), 16) / 255) < 0.004), roots = mat => points.filter(p => p[9] === mat && p[12] === 0).map(p => p.slice(6, 9));
    // the skin between the beard and the hair, before the ear
    const beard = roots(STUBBLE), hair = roots(SHELL).filter(p => p[2] > meta.ear[2] && hairline(...p, meta) > -0.005); let gap = 9; for (const a of beard) for (const b of hair) gap = Math.min(gap, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
    assert.ok(beard.length > 200 && hair.length > 100 && gap > 0.014 && gap < 0.03, `${beard.length} points of beard, ${(gap * 1000).toFixed(1)} mm from the hair`);
    // sleeves to the wrist, the same on both sides, and the trousers to the ankle
    const low = (test, list = points) => Math.min(...list.filter(test).map(p => p[1])), sleeve = side => low(p => hex(p, tone.top) && p[0] * side > 0.15); assert.ok(sleeve(1) > 0.84 && sleeve(1) < 0.9 && Math.abs(sleeve(1) - sleeve(-1)) < 0.012, `${sleeve(1)} ${sleeve(-1)}`);
    const legs = points.filter(p => p[9] === 0 && p[10] >= 7 && p[10] <= 10 && p[1] < 0.8 && p[1] > 0.12), light = p => p[6] + p[7] + p[8], ahead = p => p[5] / Math.hypot(p[3], p[4], p[5]), of = test => { const l = legs.filter(test); return l.reduce((s, p) => s + light(p), 0) / l.length; };
    assert.ok(low(() => true, legs) < 0.14 && of(p => ahead(p) > 0.8 && p[1] > 0.62) > of(p => Math.abs(ahead(p)) < 0.3) * 1.15, 'paler on the front of the thighs than along the seams'); assert.ok(new Set((await made({ denim: undefined })).filter(p => p[9] === 0 && p[10] >= 7 && p[10] <= 10 && p[1] < 0.8 && p[1] > 0.12).map(light)).size === 1, 'other trousers are of one colour');
    const strap = points.filter(p => hex(p, tone.watch)); assert.ok(strap.length > 40 && strap.every(p => p[0] < -0.12 && p[10] === 6 && p[1] > 0.85 && p[1] < 0.885)); assert.equal((await made({ watch: undefined })).filter(p => hex(p, tone.watch)).length, 0);
  } finally { globalThis.fetch = kept; }
});

test('the streets of a story town: one surface with round corners, narrower or to one side where a house presses, and an end where the map has one', async () => {
  const { passage, roadMap, stations, decode, HALF } = await import('../web/island/js/roads.js');
  assert.deepEqual(passage([], 2.9), [-2.9, 2.9], 'nothing in the way: the width of its class');
  const [lo, hi] = passage([[1.6, 9]], 2.9);
  assert.ok(hi <= 0.81 && hi - lo > 4, `a house on the right: the road moves over (${lo.toFixed(2)} to ${hi.toFixed(2)})`);
  const [a, b] = passage([[-9, -2.4], [2.6, 9]], 2.9);
  assert.ok(a >= -1.61 && b <= 1.81, 'between two houses it narrows');
  // a street of 80 m from west to east, a lane ending on it from the south, and a house at the edge of the street
  const lanes = { coords: new Float32Array([-40, 0, 0, 0, 40, 0, 0, 0, 0, 40]), starts: new Uint32Array([0, 3, 5]), kinds: new Uint8Array([2, 2]) };
  const house = [[-30, -8], [-20, -8], [-20, -1.5], [-30, -1.5]], pick = { heights: new Float32Array([4]), starts: new Uint32Array([0, 4]), coords: new Float32Array(house.flat()) };
  const N = 512, box = [-64, -64, 1 / 128, 1 / 128], map = roadMap(stations(lanes, pick), box, N), at = (x, z) => decode(map[(Math.floor((z + 64) / 128 * N) * N + Math.floor((x + 64) / 128 * N)) * 2]);
  assert.ok(Math.abs(at(20, 0) - HALF[2]) < 0.2 && at(20, 2.9) < 0 && at(20, 1.9) > 0, 'as wide as its class in the open');
  assert.ok(at(-25, -1) < 0 && at(-25, 0.6) > 0, 'clear of the house');
  assert.ok(at(2.8, 2.8) > at(20, 2.8) + 0.3, 'the corner of the junction is filled in');
  assert.ok(at(0, -3.4) < 0, 'the lane does not come out on the far side of the street');
  assert.ok(at(39, 0) > 0 && at(41, 0) < 0 && at(39.6, 2.6) < 0, 'and ends round where the map ends it');
  assert.equal(stations(lanes, pick).length, 2);
});

test('nothing of a Balinese street stands in a wall, on the road or in something else, and what is far away is left alone', async () => {
  const { tidy } = await import('../web/island/js/tidy.js');
  const square = (x, z, h) => [x - h, z - h, x + h, z - h, x + h, z + h, x - h, z + h];
  const row = (x, z, long = 1) => [x, 0, z, long, 0, 1, 0.5];
  const make = () => ({
    pick: { heights: new Float32Array([5]), starts: new Uint32Array([0, 4]), coords: new Float32Array(square(0, 0, 4)) },
    lanes: { coords: new Float32Array([-60, 14, 60, 14]), starts: new Uint32Array([0, 2]), kinds: new Uint8Array([2]) },
    props: { scooter: new Float32Array([...row(3.9, 0), ...row(20, 0), ...row(20.1, 0), ...row(30, 14), ...row(500, 0), ...row(500.1, 0)]), wall: new Float32Array(row(6, 0, 8)), shrine: new Float32Array(row(4.2, -3)) },
    trees: new Float32Array([4.1, 0, 1, 1, 0, 1, 0.5, -20, 0, 14, 1, 0, 1, 0.5, -30, 0, -20, 1, 0, 1, 0.5]),
  });
  const geo = make(), was = make(), done = tidy(geo, () => 0, { minX: -100, maxX: 100, minZ: -100, maxZ: 100 });
  const rows = list => Array.from({ length: list.length / 7 }, (_, i) => [...list.subarray(i * 7, i * 7 + 7)]), indoors = (x, z) => Math.abs(x) < 4 && Math.abs(z) < 4;
  const near = rows(geo.props.scooter).filter(r => r[0] < 100);
  assert.ok(near.every(r => !indoors(r[0], r[2]) && Math.abs(r[2] - 14) > 2.4), 'scooters: out of the house and off the road');
  for (const a of near) for (const b of near) if (a !== b) assert.ok(Math.hypot(a[0] - b[0], a[2] - b[2]) > 0.3, 'never one in another');
  const [wall] = rows(geo.props.wall);
  assert.ok(wall[0] - wall[3] / 2 >= 3.9 && wall[3] < 7 && done.wall.cut === 1, `the wall stops at the house (${wall[0]}, ${wall[3]} m)`);
  assert.ok(rows(geo.trees).every(t => !indoors(t[0], t[2]) && Math.abs(t[2] - 14) > 2.4), 'trees too');
  assert.deepEqual(rows(geo.trees).at(-1), rows(was.trees).at(-1), 'a tree in the clear stays where it was');
  assert.deepEqual(rows(geo.props.scooter).filter(r => r[0] > 400), rows(was.props.scooter).filter(r => r[0] > 400), 'so does what nobody can walk to');
});

test('the mapped streets are made good to drive on: small bridges on the ground, near ends joined, an end before a house', async () => {
  const { mend, unslab } = await import('../web/island/js/roads.js');
  const line = (kind, up, ...p) => ({ kind, up, p }), pack = list => ({ coords: new Float32Array(list.flatMap(l => l.p.flat())), starts: new Uint32Array(list.reduce((a, l) => [...a, a[a.length - 1] + l.p.length], [0])), kinds: new Uint8Array(list.map(l => l.kind)), lift: new Float32Array(list.flatMap(l => l.p.map(() => l.up))), double: new Uint8Array(list.length) });
  const lanes = pack([line(3, 0, [-60, 0], [-10, 0]), line(2, 0.25, [-10, 0], [10, 0]), line(3, 0, [10, 0], [60, 0]), line(2, 0, [30, 3], [30, 60]), line(2, 0, [-40, 40], [20, 40]), line(6, 6, [-60, 90], [60, 90])]);
  const house = [[-14, 30], [-4, 30], [-4, 50], [-14, 50]], pick = { heights: new Float32Array([4]), starts: new Uint32Array([0, 4]), coords: new Float32Array(house.flat()) };
  const { lanes: out, spans, done } = mend(lanes, pick), ways = Array.from({ length: out.kinds.length }, (_, r) => Array.from({ length: out.starts[r + 1] - out.starts[r] }, (_, k) => [out.coords[(out.starts[r] + k) * 2], out.coords[(out.starts[r] + k) * 2 + 1]]));
  assert.deepEqual(done, { bridges: 1, joined: 1, cut: 1 });
  assert.ok(out.kinds[1] === 3 && spans.length === 1 && out.lift.slice(0, 6).every(v => v === 0), 'the bridge is as wide as the street it carries, and on the ground');
  assert.ok(ways[3][0][1] === 0 && ways[2].some(p => p[0] === 30 && p[1] === 0), 'the side street now meets the main one, at a corner both have');
  const cut = ways.filter(w => w.every(p => p[1] === 40));
  assert.equal(cut.length, 2, 'the street a house stands across is two');
  assert.ok(cut.every(w => w.every(p => p[0] < -16 || p[0] > -2)), 'neither goes into the house, nor up to its wall');
  assert.equal(Math.max(...out.lift), 6, 'a real viaduct stays up');
  // the slab of such a bridge: a deck and the stone at its edges go, the stone of a temple stays
  const corner = (x, z, mat) => { const b = new Uint8Array(24); new Uint16Array(b.buffer).set([x, 0, z, 0]); b[11] = mat; return b; }, all = [[0, 0, 24], [9, 0, 24], [9, 9, 24], [0, 0, 15], [9, 0, 15], [9, 9, 15], [50, 0, 15], [59, 0, 15], [59, 9, 15]].map(v => corner(...v));
  const chunk = { vertices: new Uint8Array(all.flatMap(b => [...b])).buffer, indices: new Uint16Array([0, 1, 2, 3, 4, 5, 6, 7, 8]) };
  assert.equal(unslab([chunk]), 2); assert.deepEqual([...chunk.indices], [0, 0, 0, 3, 3, 3, 6, 7, 8]);
});

test('an untidy street: what the town\'s file asks for, the same each time, never on the road, in a wall or where the story needs room', async () => {
  const [{ tidy }, { TIDY, rough, chance, reserved }, { wareShapes, SEEN, FLAT }, { footprint }, { KINDS }] = await Promise.all(['tidy', 'disorder', 'streetware', 'obstacles', 'traffic'].map(n => import(`../web/island/js/${n}.js`)));
  const rules = partsOf('Canggu').city.streets.disorder;
  assert.deepEqual(Object.keys(rules).sort(), Object.keys(TIDY).sort(), 'a number nobody reads, or one that is missing');
  for (const [name, shape] of Object.entries(wareShapes())) assert.ok(shape.length % 21 === 0 && shape.every(Number.isFinite) && shape.length / 21 < 4000 && (FLAT.has(name) || footprint(shape, { stride: 7 }).length), `${name}: a shape one can draw and walk into`);
  assert.ok(Object.keys(SEEN).every(n => wareShapes()[n]));
  const row = (x, z, turn = 0) => [x, 0, z, 1, turn, 1, 0.5], square = (x, z, h) => [x - h, z - h, x + h, z - h, x + h, z + h, x - h, z + h];
  // a street of 400 m, stalls and gates along its south side looking at it, scooters in rows, a house, a square to keep clear
  const make = () => ({ pick: { heights: new Float32Array([5]), starts: new Uint32Array([0, 4]), coords: new Float32Array(square(0, -9, 5)) }, lanes: { coords: new Float32Array([-200, 0, 200, 0]), starts: new Uint32Array([0, 2]), kinds: new Uint8Array([2]) }, trees: new Float32Array(0),
    props: { warung: new Float32Array([-150, -110, -70, 60, 100, 140].flatMap(x => row(x, 4.6, Math.PI))), gate: new Float32Array([-130, 80].flatMap(x => row(x, 6, Math.PI))), scooter: new Float32Array([-90, -89.28, -88.56, -87.84, 30, 30.72].flatMap(x => row(x, 4.6, Math.PI))) } });
  const lay = (r = rules) => { const geo = make(); tidy(geo, () => 0, { minX: -200, maxX: 200, minZ: -60, maxZ: 60 }, { rules: r, keep: [[100, 5, 9]] }); return geo; };
  const a = lay(), b = lay(), items = Object.entries(a.wares).flatMap(([name, l]) => Array.from({ length: l.length / 7 }, (_, i) => ({ name, x: l[i * 7], z: l[i * 7 + 2] })));
  assert.deepEqual(a.wares, b.wares, 'the same town twice'); assert.ok(items.length > 12, `${items.length} things laid out`);
  for (const { name, x, z } of items) { assert.ok(Math.hypot(x - 100, z - 5) >= 9, `${name} where the story needs room`); if (!FLAT.has(name)) assert.ok(Math.abs(z) > 2.4 && !(Math.abs(x) < 5 && Math.abs(z + 9) < 5), `${name} on the road or in the house (${x.toFixed(1)}, ${z.toFixed(1)})`); }
  const none = make(); tidy(none, () => 0, { minX: -200, maxX: 200, minZ: -60, maxZ: 60 });
  assert.ok(!none.wares && !none.park, 'a town that says nothing keeps its streets as they were');
  const s = make().props.scooter, r = rough(s, rules);
  assert.equal(r.length, s.length); assert.ok(new Set(Array.from({ length: 6 }, (_, i) => r[i * 7 + 4].toFixed(3))).size === 6, 'no two scooters stand alike');
  assert.deepEqual(rough(s, TIDY), s);
  // vehicles: off the carriageway, clear of one another, in the order they came in
  const path = { points: [[-200, 0], [200, 0]], at: [0, 400] }, parked = Array.from({ length: 14 }, (_, i) => ({ kind: KINDS.indexOf(i % 2 ? 'car' : 'scooter'), path, s: 20 + i * 26, dir: 1, side: 2.25, speed: 0 })), was = [...parked];
  const done = a.park(parked, KINDS), stood = parked.filter(p => p.spot);
  assert.deepEqual(parked, was); assert.ok(done.stood === stood.length && stood.length > 10, JSON.stringify(done));
  for (const { kind, spot: p } of stood) { const [hl, hw] = KINDS[kind] === 'car' ? [2.1, 0.88] : [0.9, 0.33]; for (const u of [-1, 1]) for (const v of [-1, 1]) assert.ok(Math.abs(p.z + p.dz * hl * u + p.dx * hw * v) > 2.4, 'all of it off the road'); }
  for (const p of stood) for (const q of stood) if (p !== q) assert.ok(Math.hypot(p.spot.x - q.spot.x, p.spot.z - q.spot.z) > 0.6);
  assert.ok(chance(3, 4, 1) === chance(3, 4, 1) && reserved(TOWNS.Canggu).length > 100 && reserved(TOWNS.Kuta).length >= 6 && reserved(undefined).length === 0);
});

test('stopped by a wall one stands, not in the middle of a step; only a person in the way is walked round', async () => {
  const { Story } = await import('../web/island/js/story.js'), proto = Story.prototype;
  const walker = free => Object.assign(Object.create(proto), {
    s: { x: 0, z: 0 }, w: { ground: () => 0 }, speed: 0, heading: 0, phase: 0, playerTone: {}, play: { now: null }, keys: new Set(),
    drunk: { gait: () => ({ pace: 1, run: true, off: 0 }), held: false }, body: { gait: () => ({ pace: 1, run: true, top: 1 }) }, intent: () => ({ dx: 0, dz: -1, mag: 1, run: false }), pickup: { lead: () => null }, engaged: {}, roam: { ...AFOOT, passes: free.open }, ...free });
  const wall = (x, z) => z > -1, a = walker({ free: wall, open: wall });
  for (let i = 0; i < 180; i++) a.walk(1 / 60);
  assert.ok(a.moving === false && Math.abs(a.s.z + 1) < 0.05, `stands at the wall (${a.s.z.toFixed(2)})`);
  const b = walker({ free: (x, z) => Math.hypot(x, z + 2) > 0.9, open: () => true });
  for (let i = 0; i < 300; i++) b.walk(1 / 60);
  assert.ok(b.s.z < -3 && b.moving, `past the person (${b.s.x.toFixed(2)}, ${b.s.z.toFixed(2)})`);
});

// ---------------------------------------------------------------------------------- the people of the story, and talking with them

test('everyone in town is somebody: a trade, a temper, things to say, ties that exist, places to be at each hour', () => {
  const acts = new Set(Object.keys(ACTS));
  for (const town of Object.values(TOWNS)) {
  const { scene, npcs, souls, regulars, experts, sayings } = town, all = everyone(town);
  assert.deepEqual(npcs.filter(n => !souls[n.id]), [], 'a neighbour without a life');
  assert.equal(new Set(Object.values(all).map(s => s.job)).size, Object.keys(all).length, 'two people with the same trade');
  for (const [id, base] of Object.entries(all)) {
    const soul = soulOf(base);
    for (const k of ['warm', 'busy']) assert.ok(soul.temper[k] >= 0 && soul.temper[k] <= 1, `${id}: ${k}`);
    assert.ok(soul.job && soul.from && soul.does && soul.likes.length, `${id} has nothing to tell`);
    for (const subject of [...soul.likes, ...Object.keys(soul.about)]) assert.ok(SUBJECTS.includes(subject), `${id} on ${subject}`);
    for (const other of Object.keys(soul.ties)) assert.ok(all[other] && other !== id, `${id} is tied to nobody called ${other}`);
  }
  for (const r of regulars) {
    assert.ok(r.name && r.what && r.haunt.length === 3 && r.haunt.every(h => scene.life.haunts[h]), r.id);
    assert.ok([...WARDROBE, ...SPORTSWEAR].some(w => w.id === r.outfit), `no outfit called ${r.outfit} for ${r.id}`);
    for (const act of Object.keys(r.loves || {})) assert.ok(acts.has(act), `${r.id} loves ${act}`);
    for (const h of new Set(r.haunt)) assert.ok(scene.life.spots.some(s => [].concat(s.haunt).includes(h) && (!s.who || s.who.includes(r.id))), `${r.id} has nothing to do at ${h}`);
  }
  for (const s of scene.life.spots) assert.ok(s.acts.every(a => acts.has(a)) && [].concat(s.haunt).every(h => scene.life.haunts[h] || souls[h.slice(1)]), JSON.stringify(s));
  assert.ok(Object.keys(experts).length > 6 && Object.values(experts).every(id => all[id]) && town.extras.length === scene.people.length);
  assert.ok(!sayings.feeds || town.shops[sayings.feeds], `${sayings.feeds} has nothing to eat`);
  }
});

test('a way goes round what stands there, a little at a time, and there may be none', () => {
  const wall = (x, z) => !(Math.abs(x) < 0.7 && z > -6) && Math.hypot(x, z) < 20, ways = new Paths(wall);
  let way, calls = 0;
  ways.ask({ x: -5, z: 0 }, { x: 5, z: 0 }, w => { way = w; });
  while (way === undefined && ++calls < 5000) ways.work(0.02);
  assert.ok(calls > 1, 'all of it in one go');
  let long = 0;
  for (let i = 1; i < way.length; i++) { const [a, b] = [way[i - 1], way[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); long += d; for (let k = 0; k <= 20; k++) assert.ok(wall(a[0] + (b[0] - a[0]) * k / 20, a[1] + (b[1] - a[1]) * k / 20), 'through the wall'); }
  assert.ok(long > 15 && long < 21 && way.length < 12, `${long.toFixed(1)} m in ${way.length} points`);
  const shut = new Paths((x, z) => Math.abs(x) > 0.7 && Math.hypot(x, z) < 12);
  let none; shut.ask({ x: -5, z: 0 }, { x: 5, z: 0 }, w => { none = w; });
  while (none === undefined) shut.work(5);
  assert.equal(none, null);
});

/// The town's people over a bare ground where only what stands there is in the way.
function townsfolk(at, { sky = 'day', dice = seeded(3), town = 'Canggu' } = {}) {
  const { scene, npcs } = TOWNS[town], { ways } = placed(scene), s = { x: at[0], z: at[1] };
  const story = { town: TOWNS[town], s, sky, heading: 0, speed: 0, open: (x, z) => ways.hit(x, z, 0.25) === null, w: { ground: () => 0 }, crowd: npcs.map(n => ({ ...n, heading: n.heading || 0, speed: 0, phase: 0 })), drunk: { b: 0 }, stage: { extras: [], walkers: [], company: { passers: [], strangers: () => [] } } };
  let now = 0;
  story.bonds = new Bonds(social(), () => now); story.folk = new Folk(Object.assign(story, { toast() {}, ui() {}, save() {}, gain: () => [], quest: () => null }));
  story.lives = new Lives(story, dice);
  const { paths } = story.lives, work = paths.work;
  paths.work = () => work.call(paths, 1e6);                // a way is found at once, not when this machine has the time: the same run everywhere
  return { story, lives: story.lives, live(seconds, each = () => {}, spoken = null) { for (let i = 0; i < seconds * 15; i++) { now += 1 / 15; story.lives.step(1 / 15, now * 1000, spoken); each(now); } } };
}
function seeded(n) { return () => { n = Math.imul(n ^ n >>> 15, n | 1) + 0x6d2b79f5 | 0; return ((n ^ n >>> 14) >>> 0) / 4294967296; }; }

test('people live on their own: they change what they do, walk round things, talk with each other, and never double up', t => {
  let throws = seeded(11);
  t.mock.method(Math, 'random', () => throws());
  let free = 0, lively = 0, spoke = 0, twice = 0, inside = 0, strayed = 0;
  for (const n of [1, 2, 3]) {                              // three days of five minutes, each with its own throws of the dice
    const { lives, story, live } = townsfolk([-676, 180], { dice: seeded(n * 7919) }), did = new Map(), near = p => Math.hypot(p.b.x + 676, p.b.z - 180) < 120;
    const minds = new Set(['murni', 'tono', 'gita']), post = new Map(lives.people.filter(p => minds.has(p.id)).map(p => [p.id, [p.b.x, p.b.z]]));
    assert.deepEqual([...post.keys()].sort(), ['gita', 'murni', 'tono']);
    let talks = 0;
    live(300, () => {
      talks = Math.max(talks, lives.talks.length);
      for (const p of lives.people) {
        if (!near(p)) continue;
        assert.ok(Number.isFinite(p.b.x + p.b.z + p.b.heading), p.id);
        if (minds.has(p.id)) { const [x, z] = post.get(p.id); if (Math.hypot(p.b.x - x, p.b.z - z) > 1) strayed++; continue; }
        if (!did.has(p.id)) did.set(p.id, new Set());
        did.get(p.id).add(p.act);
        if (!(p.seated > 0) && !p.spot?.fixed && p.mode === 'go' && !story.open(p.b.x, p.b.z)) inside++;
      }
      const spots = lives.people.filter(p => p.mode === 'do' && p.spot).map(p => p.spot);
      if (new Set(spots).size !== spots.length) twice++;
    });
    assert.ok(did.size >= 7, `${did.size} people about`);
    free += did.size; lively += [...did].filter(([, acts]) => acts.size >= 2).length; spoke += talks > 0;
  }
  assert.ok(lively >= free * 0.7, `only ${lively} of ${free} changed what they did`);
  assert.ok(spoke >= 2, `people spoke to each other on ${spoke} days of three`);
  assert.equal(strayed, 0, 'a shopkeeper left the counter');
  assert.equal(twice, 0, 'two people on one stool');
  assert.ok(inside < 90, `${inside} steps through things`);
});

test('one who finds something in the way gets round it at a walk, hands a plate over a chair, and gives up before a wall', () => {
  // a bare place, somebody walking eight metres straight on; `solid` is what stands there
  const walk = (solid, { plan = { act: 'idle', spot: null }, posted = false, seconds = 40 } = {}) => {
    const { lives, story } = townsfolk([-540, 30]), [p, q] = lives.regulars, start = [-540, 40]; let t = 0, done = null;
    story.open = (x, z) => !solid(x + 540, 40 - z); story.s.x = -500;
    lives.people = [p, q]; Object.assign(q.b, posted ? { x: -540, z: 36 } : { x: -400, z: 40 }); Object.assign(q, { mode: 'do', act: 'watch', seated: 0 });
    Object.assign(p.b, { x: start[0], z: start[1], heading: 0, speed: 0 }); Object.assign(p, { mode: 'go', way: [start, [-540, 32]], leg: 1, plan, seated: 0, hold: 0, pace: 1, hurry: 1, wait: 0, side: 1 });
    for (; p.mode === 'go' && t < seconds; t += 1 / 60) { lives.now = t; lives.walk(p, 1 / 60); assert.ok(story.open(p.b.x, p.b.z), 'inside what stands there'); }
    return { t, left: Math.hypot(p.b.x + 540, p.b.z - 32), mode: p.mode };
  };
  const free = walk(() => false); assert.ok(free.t < 9 && free.left < 0.2, JSON.stringify(free));
  const person = walk(() => false, { posted: true }); assert.ok(person.t < free.t + 2 && person.left < 0.2, `round somebody: ${JSON.stringify(person)}`);
  const crate = walk((x, z) => Math.abs(x) < 0.5 && Math.abs(z - 4) < 0.4); assert.ok(crate.t < free.t + 3 && crate.left < 0.2, `round a crate: ${JSON.stringify(crate)}`);
  let handed = 0; const table = walk((x, z) => Math.hypot(x, z - 8) < 0.6, { plan: { act: 'serve', spot: null, errand: () => { handed++; } }, seconds: 14 }); assert.ok(handed === 1 && table.left < 0.9, `a plate over a chair: ${handed} ${JSON.stringify(table)}`);
  const wall = walk((x, z) => Math.abs(z - 4) < 0.4 && Math.abs(x) < 30); assert.ok(wall.mode !== 'go' && wall.t < 16, `a wall: ${JSON.stringify(wall)}`);
});

test('the visitor is noticed by some, not by all: it depends on who, on what they are doing and on how things stand', () => {
  const one = townsfolk([-676, 180]);
  const waves = (t, warm) => { let n = 0; for (let k = 0; k < 40; k++) { const { lives, story } = one, p = lives.find('dewi'); lives.dice = seeded(k * 977 + 1); p.wave = p.look = undefined; p.soul = { ...p.soul, temper: { ...p.soul.temper, warm } }; Object.assign(p, { mode: 'do', act: 'watch', spot: null, talk: null, cool: 0 }); p.b.x = -676; p.b.z = 176; p.b.heading = Math.PI; story.bonds.of('dewi').t = t; lives.now = 10; lives.notice(p, story.s, 4); if (p.wave === 10) n++; } return n; };
  const warm = waves(0, 0.95), cool = waves(0, 0.2), sore = waves(-60, 0.95);
  assert.ok(warm > 10 && warm < 40, `${warm} of 40 waved`);
  assert.ok(cool < warm / 2, `${cool} against ${warm}`);
  assert.equal(sore, 0, 'nobody waves to one who insulted them');
  const { lives, story, live } = townsfolk([-540, 30]), p = lives.find('nyoman');
  Object.assign(p, { mode: 'do', act: 'pray', spot: null, talk: null, cool: 0 }); p.b.x = -540; p.b.z = 28.5;
  lives.now = 10; for (let i = 0; i < 8; i++) lives.notice(p, story.s, 1.5);
  assert.ok(!(p.look?.until > 10) && !p.wave, 'one who prays is left to it');
  assert.ok(!story.folk.around(-540, 30, 3).some(o => o.key === 'nyoman'), 'and is not spoken to');
  Object.assign(p, { act: 'sweep', until: 1e9 });
  live(3, () => {}, 'nyoman');
  assert.ok(Math.abs(Math.atan2(Math.sin(p.b.heading - Math.PI), Math.cos(p.b.heading - Math.PI))) < 0.3, 'whoever is spoken to turns to the visitor');
  assert.equal(lives.pose(p, 0, false).state, 'listen'); assert.equal(lives.pose(p, 0, true).state, 'talk');
  live(1); assert.equal(p.act, 'sweep', 'and goes back to what they were doing');
  p.wave = -9; assert.equal(lives.pose(p, 0).hold, 'hold_broom');
});

test('something happens: heads turn, and after a fall someone comes', () => {
  const { lives, live } = townsfolk([-676, 180]), help = lives.stir('crash', -676, 180);
  assert.ok(help, 'nobody helps');
  let said = false;
  live(25, () => { said ||= /are you all right/i.test(help.says?.text || '') && Math.hypot(help.b.x + 676, help.b.z - 180) < 3; });
  assert.ok(said, `${help.id} did not come`);
  assert.equal(lives.stir('drums', -676, 180), null);
});

test('words are understood as they are written, faults and all', () => {
  const names = { ayu: 'Ayu', made: 'Made', nyoman: 'Kakek Nyoman' }, wants = text => understand(text, names).wants;
  for (const [text, want] of [['Hi!', 'greet'], ['om swastiastu', 'greet'], ['whats ur name', 'name'], ['what are you doin', 'doing'], ['where r u from', 'from'], ['im hungry', 'hungry'], ['im ill', 'help'], ['thx', 'thanks'], ['What do you do for a living?', 'job'], ['Where are you from?', 'from'], ['where is Ayu', 'where'], ['im sorry', 'sorry'], ['thanks a lot', 'thanks'], ['do you want to go out with me?', 'flirt'], ['ok, goodbye', 'bye'], ['You’re an idiot', 'insult'], ['tell me a joke', 'joke'], ['all right', 'yes'], ['no thanks', 'no'],
    // who writes in French is understood as well
    ['coment tu tapelles ?', 'name'], ['Tu fais quoi dans la vie ?', 'job'], ['où est Ayu', 'where'], ['raconte une blague', 'joke'], ['allez, au revoir', 'bye']]) assert.ok(wants(text).includes(want), `“${text}” is ${wants(text)}, not ${want}`);
  assert.equal(understand('My name is Noé', names).name, 'Noé'); assert.equal(understand('Je m’appelle Noé', names).name, 'Noé');
  assert.equal(understand('do you know Made?', names).person, 'made');
  assert.ok(understand('tell me about surfing', names).about.includes('surf'));
  for (const text of ['', '???', '     ', 'x'.repeat(200), '🙂', '<b>salut</b>', '__proto__', 'constructor']) assert.ok(LOCAL.reply({ said: text, scene: sceneFor(), history: [] }).text.length > 3, JSON.stringify(text));
});

/// What the engine is given, for someone of the town.
function sceneFor(id = 'nyoman', over = {}, town = TOWNS.Canggu) {
  const all = everyone(town), name = k => town.npcs.find(n => n.id === k)?.name || all[k]?.name, soul = soulOf({ name: name(id), ...all[id] });
  return { id, soul, names: Object.fromEntries(Object.keys(all).map(k => [k, name(k)])), known: false, named: false, me: {}, sky: 'day', doing: 'I’m sweeping', with: null, regard: 0, rep: 0, level: 1, rumour: null, tipsy: 0, hurt: false, mood: 0.2, hunger: 0.3, busy: false, dice: seeded(5), memory: {},
    town: town.sayings, here: town.name, places: Object.fromEntries(shown(town, 'talk').map(p => [p.id, p.name])), experts: town.experts, host: town.stores[town.eats]?.keeper || null, sunset: town.coast?.faces === 'west',
    where: k => (all[k] ? { name: k, job: all[k].job, they: 'she', doing: 'is eating', at: '120 m away', pin: { x: 1, z: 2, title: k } } : null), spot: k => ({ name: k, at: '90 m away', pin: { x: 3, z: 4, title: k } }), sells: false, quest: null, heard: null, gossip: null, ...over };
}

test('an answer depends on who answers, on what they are doing and on what was said before', () => {
  const ask = (c, said) => LOCAL.reply({ said, scene: c, history: [] });
  const { souls } = TOWNS.Canggu, jobs = new Set(Object.keys(souls).map(id => ask(sceneFor(id), 'what’s your job?').text));
  assert.equal(jobs.size, Object.keys(souls).length, 'they all say the same');
  assert.match(ask(sceneFor(), 'what are you doing?').text, /sweeping/);
  assert.match(ask(sceneFor('nyoman', { doing: 'I’m eating' }), 'what are you doing?').text, /eating/);
  const c = sceneFor(), intro = ask(c, 'Hello, my name is Noé');
  assert.deepEqual(intro.facts, { name: 'Noé' }); assert.ok(intro.met && /Nyoman/.test(intro.text) && intro.deeds.includes('intro') && intro.deeds.includes('greet'), intro.text);
  const where = ask(c, 'where is Ayu?');
  assert.ok(/120 m/.test(where.text) && where.pin.title === 'ayu');
  const jokes = Array.from({ length: 4 }, () => ask(c, 'a joke?').text);
  assert.ok(new Set(jokes).size >= 3, 'always the same joke');
  assert.ok(ask(c, 'you stupid bastard').end && ask(c, 'you stupid bastard').deeds.some(d => d === 'insult' || d === 'rude'));
  assert.ok(/not|n’t|later|sorry|apolog/i.test(ask(sceneFor('nyoman', { regard: -50 }), 'what are you doing?').text), 'no grudge');
  const flirt = ask(sceneFor('clara'), 'I like you'); assert.ok(!flirt.court && !flirt.end && !flirt.deeds.includes('charm'), 'nobody is won over at first sight: ' + flirt.text);
  assert.ok(ask(sceneFor(), 'goodbye').end);
  assert.match(opening(sceneFor('nyoman', { heard: { name: 'Noé', from: 'Ketut' } })), /Noé.*Ketut/);
  assert.match(opening(sceneFor('nyoman', { regard: -60, rumour: ['you were rude to Ketut', ''] })), /rude to Ketut/);
  for (const town of Object.values(TOWNS)) for (const id of Object.keys(town.souls)) for (const idea of ideas(sceneFor(id, {}, town))) { const r = ask(sceneFor(id, {}, town), idea); assert.ok(!/je ne te suis pas|pas compris/.test(r.text), `${id} does not understand “${idea}”`); }
  assert.ok(chatter(soulOf(souls.ayu), soulOf(souls.nengah), { sky: 'day', dice: seeded(1) }).every(([who, line]) => who < 2 && line.length > 3));
});

test('trust is earned over several meetings, lost at once, told in town, and kept in the save', () => {
  let now = 0;
  const bonds = new Bonds(social(), () => now);
  bonds.meet('ayu');
  for (let i = 0; i < 200; i++) { now += 700; bonds.touch('ayu', 'greet', 'Ayu'); }
  assert.ok(bonds.of('ayu').t <= 30, 'a friend for life in one meeting');
  assert.equal(bonds.touch('ayu', 'greet'), 0, 'the same kindness, again and again');
  for (let i = 0; i < 6; i++) { now += 700; bonds.meet('ayu'); bonds.touch('ayu', 'quest', 'Ayu'); }
  assert.ok(BANDS[band(bonds.of('ayu').t)][1].includes('riendship'));
  const before = bonds.regard('made');
  bonds.touch('ketut', 'rude', 'Ketut');
  assert.ok(bonds.regard('made') < before && /Ketut/.test(bonds.rumour()[1]), 'the town does not hear of it');
  assert.equal(band(bonds.of('ketut').t), 0);
  bonds.meet('p12.5'); assert.ok(!bonds.s.bonds['p12.5'], 'passers-by are not kept');
  Object.assign(bonds.s.me, { name: 'Noé', from: 'Lyon' });
  assert.deepEqual(social(JSON.parse(JSON.stringify(bonds.s))), bonds.s);
  for (const odd of [null, 5, [], 'x', { rep: 'a', me: { name: '<img src=x>'.repeat(9) }, bonds: { '__proto__': { t: 9 }, 'A B': { t: 1 }, ayu: { t: 1e9, n: -4 }, made: null }, news: [['nothing', 'x'], ['quest', 7], 3] }]) { const s = social(odd); assert.ok(Number.isFinite(s.rep) && (s.me.name || '').length <= 24 && !/[<>=]/.test(s.me.name || '') && Object.values(s.bonds).every(b => Math.abs(b.t) <= 100 && b.n >= 0) && s.news.every(n => n[0] === 'quest')); }
});

test('another engine may answer, late or not at all, and the town always does', async () => {
  const story = { town: TOWNS.Canggu, s: { x: 0, z: 0 }, heading: 0, stage: { extras: [{ x: 1, z: 1 }], walkers: [] }, gain: () => [], toast() {}, ui() {}, save() {}, quest: () => null, target: () => null, bonds: new Bonds(social()), talking: true, shown: [], render(_, d) { this.shown.push(d.text); } }, folk = new Folk(story), p = folk.nearest(0, 0, 3);
  let given; folk.engine = { reply: turn => { given = turn; return { text: 'An answer', deeds: ['chat'] }; } };
  assert.equal(folk.say(p, 'hello').text, 'An answer'); assert.ok(given.scene.soul && given.said === 'hello');
  folk.engine = { reply: async () => ({ text: 'Later' }) };
  assert.ok(folk.say(p, 'hello').waiting); await new Promise(r => setTimeout(r, 5)); assert.deepEqual(story.shown, ['Later']);
  for (const reply of [() => { throw new Error('no'); }, async () => { throw new Error('no'); }, () => null]) { folk.engine = { reply }; const r = folk.say(p, 'hello'); await new Promise(r => setTimeout(r, 5)); assert.ok((r.waiting ? story.shown.at(-1) : r.text).length > 3); }
});

test('the microphone: one sentence, only once agreed, and words for every failure', async () => {
  class Ear { static made = []; constructor() { Ear.made.push(this); } start() { this.on = true; } stop() { this.stopped = true; this.onend(); } abort() { this.aborted = true; this.onend(); } hear(text, isFinal) { this.onresult({ results: [Object.assign([{ transcript: text }], { isFinal })] }); } }
  const kept = new Map(), store = { get: k => kept.get(k), set: (k, v) => kept.set(k, v) }, voice = new Voice({ scope: { webkitSpeechRecognition: Ear }, store });
  assert.ok(!new Voice({ scope: {} }).possible && !new Voice({ scope: { webkitSpeechRecognition: Ear }, inApp: true }).possible, 'offered where it cannot work');
  assert.equal(await voice.way(), 'service'); assert.ok(!voice.agreed('service') && TERMS.service.text.includes('service'));
  voice.agree('service'); assert.ok(voice.agreed('service') && voice.agreed('local') && !voice.agreed('pack'));
  const log = [], on = { part: t => log.push('~' + t), done: t => log.push(t), fail: t => log.push('!' + t), end: () => log.push('.') };
  assert.ok(voice.listen('service', on) && voice.listening && !voice.listen('service', on), 'two at once');
  const ear = Ear.made[0]; assert.ok(ear.continuous === false && ear.lang === 'en-US');
  ear.hear('hello', false); ear.hear('hello Ayu', true);
  assert.deepEqual(log, ['~hello', '~hello Ayu', 'hello Ayu', '.']); assert.ok(!voice.listening);
  log.length = 0; voice.listen('service', on); Ear.made[1].hear('half of', false); voice.stop();
  assert.deepEqual(log, ['~half of', '.'], 'what is cut short is not sent'); assert.ok(Ear.made[1].aborted);
  for (const [error, words] of Object.entries(TROUBLE)) { log.length = 0; voice.listen('service', on); const e = Ear.made.at(-1); e.onerror({ error }); e.onend(); assert.deepEqual(log, ['!' + words, '.']); }
  voice.withdraw(); assert.ok(!voice.agreed('service'));
  class Local extends Ear { static async available({ processLocally }) { return processLocally ? 'available' : 'unavailable'; } processLocally = false; }
  const near = new Voice({ scope: { SpeechRecognition: Local }, store }); assert.equal(await near.way(), 'local');
  near.listen('local', on); assert.equal(Ear.made.at(-1).processLocally, true); near.stop();
  assert.equal(await new Voice({ scope: { SpeechRecognition: class extends Ear { static async available() { return 'downloadable'; } } } }).way(), 'pack');
});

// ---------------------------------------------------------------------------------- the body and the gym (js/vitals.js, training.js, gym*.js)

const fresh = (raw, who = 'komang') => { const s = V.vitals(raw); return [s, V.frameOf(s, who)]; };
const spend = (s, f, seconds, how) => { for (let i = 0; i < seconds; i++) V.live(s, f, 1, how); return s; };

test('the body answers to what one does: running empties, heat dries, food fills, rest gives back', () => {
  const [still, fs] = fresh(), [ran, fr] = fresh();
  spend(still, fs, 40, { sky: 'evening' }); spend(ran, fr, 40, { sky: 'evening', running: true, speed: 4 });
  for (const k of ['food', 'water', 'energy']) assert.ok(ran[k] < still[k], k + ' goes faster when running');
  assert.ok(ran.tired > still.tired && fr.run >= fs.run);
  const [noon, fn] = fresh(), [roof, fo] = fresh();
  spend(noon, fn, 300, { sky: 'day' }); spend(roof, fo, 300, { sky: 'day', shade: true });
  assert.ok(noon.water < roof.water && roof.water < 84, 'the shade spares water');
  const [out, fu] = fresh({ energy: 6 }); spend(out, fu, 30, { running: true, speed: 4 });
  assert.equal(out.energy, 0); assert.equal(V.gaitOf(out, fu).run, false, 'out of breath, one walks');
  spend(out, fu, 6, {}); assert.equal(V.gaitOf(out, fu).run, false, 'not at once either'); spend(out, fu, 60, { rest: 1 }); assert.equal(V.gaitOf(out, fu).run, true);
  const [hungry, fh] = fresh({ food: 10, water: 10 }); const did = V.eat(hungry, fh, 'nasi'); assert.ok(did.food > 40 && hungry.food > 60); V.eat(hungry, fh, 'air'); assert.ok(hungry.water > 60);
  const [beer, fb] = fresh({ water: 50 }); V.eat(beer, fb, 'bir', true); assert.ok(beer.water < 50, 'alcohol dries');
  assert.equal(V.eat(beer, fb, 'canang'), null, 'an offering is not a meal');
  const [worn, fw] = fresh({ tired: 80 }), sat = fresh({ tired: 80 }); spend(worn, fw, 60, {}); spend(sat[0], sat[1], 60, { rest: 1 }); assert.ok(sat[0].tired < 80 && worn.tired > 80);
  V.sleep(sat[0], sat[1], 8); assert.ok(sat[0].tired < 5 && sat[0].slept === 800);
});

test('hunger and thirst are told before they hurt, and a body looked after heals', () => {
  assert.deepEqual(V.needs(V.vitals()), []);
  const ids = raw => V.needs(V.vitals(raw)).map(n => n.id + n.level);
  assert.deepEqual(ids({ water: 20 }), ['water1']); assert.deepEqual(ids({ food: 5, water: 20 }), ['food2', 'water1']); assert.ok(ids({ health: 12 }).includes('health2'));
  const [dry, fd] = fresh({ water: 0, food: 40 }); spend(dry, fd, 60, {}); assert.ok(dry.health < 100);
  const [well, fw] = fresh({ health: 40, food: 90, water: 90 }); spend(well, fw, 200, { rest: 1, sky: 'evening' }); assert.ok(well.health > 60);
  for (const raw of [{}, { water: 0, food: 0, tired: 100, energy: 0 }]) { const [s, f] = fresh(raw); spend(s, f, 3000, { running: true, speed: 4, sky: 'day', drunk: 100 }); for (const k of ['health', 'food', 'water', 'energy', 'tired', 'protein']) assert.ok(s[k] >= 0 && s[k] <= 100, k); }
});

test('training builds a body over days, never at once, and an idle one with too much food rounds', () => {
  const days = (n, train, meals) => {
    const [s, f] = fresh(); let quick = 0;
    for (let d = 0; d < n; d++) {
      if (train) for (const ex of ['bench', 'dead', 'pull', 'legs']) for (let set = 0; set < 3; set++) { const was = f.muscle, kg = V.advised(ex, f, 'komang'); for (let r = 0; r < 8; r++) { V.rep(s, f, ex, 'komang', kg, 0.9); } quick = Math.max(quick, f.muscle - was); spend(s, f, 70, { rest: 1 }); }
      for (const id of meals) { V.eat(s, f, id); V.eat(s, f, 'air'); spend(s, f, 240, { rest: train ? 0 : 1 }); }
      V.sleep(s, f, 8);
    }
    return { f, quick, shape: V.shapeOf(f, 'komang') };
  };
  const fed = ['nasi', 'sate', 'ikan'], strong = days(21, true, fed), idle = days(21, false, ['nasi', 'nasi', 'nasi', 'nasi', 'keripik', 'nasi']), from = V.FRAMES.komang;
  assert.ok(strong.f.muscle > from.muscle + 4, `three weeks gave ${strong.f.muscle - from.muscle}`); assert.ok(strong.f.muscle < from.muscle + 40);
  assert.ok(strong.quick < 0.6, 'a set changes nothing one can see'); assert.ok(strong.f.fit > from.fit + 3); assert.ok(strong.shape.muscle > 0);
  assert.ok(idle.f.fat > from.fat && idle.f.muscle <= from.muscle, `${idle.f.fat} and ${idle.f.muscle}`);
  assert.deepEqual(V.shapeOf(V.frame(null, 'lea'), 'lea'), { muscle: 0, fat: 0 }, 'one arrives as one is');
  for (const who of Object.keys(V.FRAMES)) for (const ex of Object.keys(V.LIFTS)) { const f = V.frame(null, who), kg = V.advised(ex, f, who), n = V.repsAt(ex, f, who, kg); assert.ok(n >= 5 && n <= 40, `${who} ${ex} ${kg} kg: ${n}`); if (kg) assert.ok(V.repsAt(ex, f, who, V.heavier(ex, f, who, kg, 1)) <= n); }
});

test('the body, the membership and the training book survive the save, whatever is in it', () => {
  const [s, f] = fresh(); V.eat(s, f, 'nasi'); V.note(s, { d: 2, ex: 'bench', kg: 45, n: 8, m: 0, s: 0 }); s.pass = V.extended(0, 100, 'semaine'); s.load.bench = 45;
  assert.deepEqual(V.vitals(JSON.parse(JSON.stringify(s))), s);
  assert.equal(V.extended(s.pass, 200, 'jour'), s.pass + V.DAY, 'a day more, on top of the week');
  for (const odd of [null, 7, 'x', [], { food: 'NaN', who: [1], book: {}, best: 3 }, { food: Infinity, health: -40, who: { nobody: {}, lea: { fit: 900 } }, book: [null, { ex: '<b>', d: 1 }, { ex: 'dead', d: 1, kg: 1e9, n: -3 }], load: { bench: -4 } }]) {
    const v = V.vitals(odd); for (const k of ['health', 'food', 'water', 'energy', 'tired']) assert.ok(v[k] >= 0 && v[k] <= 100, k);
    assert.ok(!v.who.nobody && v.book.every(l => V.LIFTS[l.ex] && l.kg <= 400 && l.n >= 0) && !v.load.bench);
  }
  for (let i = 0; i < 90; i++) V.note(s, { d: i + 1, ex: 'curl', kg: 10, n: 10 }); assert.equal(s.book.length, V.BOOK);
  assert.ok(PAYMENTS.includes('gym'), 'the pass is a payment like the others');
});

test('the gym: every machine is there, has room around it, and its regulars know which one they use', () => {
  const { gym, scene: { props, life } } = TOWNS.Canggu, { stations, spots } = gym;
  assert.ok(stations.length > 8 && gym.props.every(p => props.some(q => q.model === p.model && q.x === p.x && q.z === p.z)));
  for (const s of stations) { assert.ok(s.ex.every(ex => V.LIFTS[ex] || V.TIMED[ex]), s.id); for (const q of stations) if (q !== s) assert.ok(Math.hypot(q.x - s.x, q.z - s.z) > 1.1, `${s.id} and ${q.id}`); }
  assert.ok(spots.every(p => life.spots.some(q => q.x === p.x && q.z === p.z && q.gear === p.gear)));
  for (const spot of spots) for (const act of spot.acts) { assert.ok(ACTS[act], act); if (spot.gear) assert.ok(stations.find(s => s.id === spot.gear).ex.includes(ACTS[act].train || act), `${act} on ${spot.gear}`); }
  // the same hall anywhere, and turned any way: what is where, seen from its middle, does not change
  const there = gymAt({ x: 40, z: -900, yaw: gym.yaw + 1, haunt: 'hall', keeper: 'x' }), far = (h, s, k) => Math.hypot(h[k][s].x - h.x, h[k][s].z - h.z);
  assert.equal(there.stations.length, stations.length); stations.forEach((_, i) => assert.ok(Math.abs(far(gym, i, 'stations') - far(there, i, 'stations')) < 1e-6, stations[i].id));
  for (const [name, m] of [...Object.entries(GYM_WARE).map(([n, make]) => [n, typeof make === 'function' ? make() : make]), ...['bar_20', 'bar_60', 'bar_140', 'bell_6', 'bell_20'].map(n => [n, weight(n)])]) { assert.ok(m.position.length > 0 && m.position.every(Number.isFinite), name); assert.ok(m.position.length / 9 < 21800, name); }
});

test('every exercise bends the body smoothly, and nobody sinks into the floor', () => {
  for (const state of TRAINING) {
    let last = null;
    for (let u = 0; u <= 1.0001; u += 0.05) {
      const p = { hips: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0] }, now = stance(state, u);
      for (const v of [now.back, now.pitch]) assert.ok(Number.isFinite(v), state);
      if (now.y !== null) assert.ok(now.y > 0.1 && now.y < 1.1, `${state} at ${now.y}`);
      if (last) assert.ok(Math.abs(now.back - last.back) < 0.12 && Math.abs(now.pitch - last.pitch) < 0.12, state + ' jumps');
      last = now;
    }
  }
  for (const ex of Object.keys(V.LIFTS)) for (let t = 0, was = null; t < 60; t += 0.1) { const r = routine(ex, t); assert.ok(TRAINING.has(r.state) || r.state === 'sit' || r.state === 'idle', r.state); assert.ok(r.u >= 0 && r.u <= 1, `${ex} ${r.u}`); if (was && was.state === r.state) assert.ok(Math.abs(r.u - was.u) < 0.35, `${ex} jumps at ${t}`); was = r; }
});

test('the shape of a body: nothing moves at zero, the hands and the head stay, muscle and fat show where they should', () => {
  // a plain figure: a trunk, two arms, two legs, in rings
  const P = [], bone = [], ring = (b, cx, y, r, rz = r) => { for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; P.push(cx + Math.cos(a) * r, y, Math.sin(a) * rz); bone.push(b); } };
  for (let y = 0.9; y < 1.42; y += 0.02) ring(y < 1.05 ? 0 : 1, 0, y, 0.15, 0.1);
  for (const s of [1, -1]) { for (let y = 0.8; y < 1.38; y += 0.02) ring(s > 0 ? (y > 1.1 ? 3 : 4) : y > 1.1 ? 5 : 6, s * 0.21, y, 0.045); for (let y = 0.04; y < 0.88; y += 0.02) ring(s > 0 ? (y > 0.5 ? 7 : 8) : y > 0.5 ? 9 : 10, s * 0.09, y, 0.07); }
  for (let y = 1.5; y < 1.7; y += 0.02) ring(2, 0, y, 0.08);
  const n = bone.length, still = Float32Array.from(P), other = new Uint8Array(n), weight0 = new Uint8Array(n), go = shape => physique(Float32Array.from(P), n, bone, other, weight0, shape);
  assert.deepEqual(go({ muscle: 0, fat: 0 }), still); assert.deepEqual(go(undefined), still);
  const wide = (A, b, y, axis = 0) => { let lo = 9, hi = -9; for (let i = 0; i < n; i++) if (bone[i] === b && Math.abs(A[i * 3 + 1] - y) < 0.011) { lo = Math.min(lo, A[i * 3 + axis]); hi = Math.max(hi, A[i * 3 + axis]); } return hi - lo; };
  const strong = go({ muscle: 1, fat: 0 }), round = go({ muscle: 0, fat: 1 }), thin = go({ muscle: -1, fat: -1 });
  assert.ok(wide(strong, 3, 1.24) > wide(still, 3, 1.24) * 1.15, 'arms'); assert.ok(wide(strong, 1, 1.3) > wide(still, 1, 1.3) * 1.04, 'chest'); assert.ok(wide(round, 0, 1.04, 2) > wide(still, 0, 1.04, 2) * 1.12, 'belly');
  assert.ok(wide(thin, 3, 1.24) < wide(still, 3, 1.24) && wide(thin, 0, 1.04) < wide(still, 0, 1.04));
  for (const A of [strong, round, thin]) for (let i = 0; i < n; i++) { const y = still[i * 3 + 1]; assert.equal(A[i * 3 + 1], y); if (bone[i] === 2 || y < 0.12) assert.ok(A[i * 3] === still[i * 3] && A[i * 3 + 2] === still[i * 3 + 2], 'head and feet'); if ([7, 8].includes(bone[i])) assert.ok(A[i * 3] > 0, 'the legs do not cross'); }
});

test('a street dog: one closed skin on its bones, feet that stay where they are put, and every posture a real one', async () => {
  const [{ BONES, BUILDS, dogMesh }, { Body, POSTURES, gaitOf }] = await Promise.all(['dogform', 'dogmotion'].map(n => import(`../web/island/js/${n}.js`)));
  for (const build of Object.keys(BUILDS)) {
    const m = dogMesh(build, 3), f = new Float32Array(m.vertices.buffer), b = m.vertices, edges = new Map(); let top = 0;
    for (let i = 0; i < m.points; i++) { for (let q = 0; q < 3; q++) assert.ok(Number.isFinite(f[i * 7 + q])); top = Math.max(top, f[i * 7 + 1]); const at = i * 28 + 20; for (let q = 0; q < 4; q++) assert.ok(b[at + q] < BONES || !b[at + 4 + q], 'a bone it has'); assert.ok(Math.abs(b[at + 4] + b[at + 5] + b[at + 6] + b[at + 7] - 255) < 6, 'held by its bones, all of it'); }
    assert.ok(top > 0.3 && top < 0.95 && m.count / 3 < 5000 && m.index.every(i => i < m.points), `${build}: ${top.toFixed(2)} m, ${m.count / 3} triangles`);
  }
  const flat = () => 0, legs = v => { const b = new Body(0.3); let z = 0, last = null, slide = 0, held = 0; for (let i = 0; i < 300; i++) { z -= v / 60; b.pose({ x: 0, z, heading: 0, posture: 'walk', speed: v }, 1 / 60, flat); const now = b.feet.map(p => [p.x, p.z, p.lift]); if (i > 60) now.forEach((p, k) => { if (!p[2] && !last[k][2]) { held++; slide = Math.max(slide, Math.hypot(p[0] - last[k][0], p[1] - last[k][1])); } }); last = now; } return [slide, held]; };
  for (const v of [0.6, 1, 2.2, 5]) { const [slide, held] = legs(v); assert.ok(slide < 1e-4 && held > 100, `at ${v} m/s a foot slides ${slide}`); }
  assert.ok(gaitOf(5).rate > gaitOf(1).rate, 'quicker steps when it runs');
  for (const posture of Object.keys(POSTURES)) { const b = new Body(0.7); for (let i = 0; i < 240; i++) b.pose({ x: 3, z: 4, heading: 2, posture, speed: 0 }, 1 / 60, flat); assert.ok([...b.bones].every(v => Number.isFinite(v) && Math.abs(v) < 3), posture); }
});

test('a macaque: one skin on its bones, five fingers, locks of hair, a tail that lies on the ground and hands that reach', async () => {
  const [{ BONE, BONES, BUILDS, COAT, JOINTS, LOCK, REST: AT, macaqueMesh }, { Body, POSTURES, gaitOf }] = await Promise.all(['macaqueform', 'macaquemotion'].map(n => import(`../web/island/js/${n}.js`)));
  for (const build of Object.keys(BUILDS)) for (const fine of [2, 3]) {
    const m = macaqueMesh(build, fine), f = new Float32Array(m.vertices.buffer), b = m.vertices, used = new Set(), kinds = new Set(); let top = 0;
    for (let i = 0; i < m.points; i++) { const at = i * 28 + 20; assert.ok([0, 1, 2].every(q => Number.isFinite(f[i * 7 + q]))); top = Math.max(top, f[i * 7 + 1]); kinds.add(b[i * 28 + 19]); for (let q = 0; q < 4; q++) if (b[at + 4 + q] > 60) { assert.ok(b[at + q] < BONES); used.add(b[at + q]); } assert.ok(Math.abs(b[at + 4] + b[at + 5] + b[at + 6] + b[at + 7] - 255) < 6); }
    assert.ok(top > 0.45 && top < 0.58 && m.points < 65536 && m.count / 3 < 16000 && m.index.every(i => i < m.points), `${build} ${fine}: ${top}`);
    assert.equal(used.size, BONES, 'every bone moves some of it: brow, lip, jaw, two joints to the fingers, a thumb, eight to the tail'); assert.equal(m.locks > 6000, fine === 2); assert.equal(kinds.has(LOCK), fine === 2); assert.equal(m.skin + m.locks, m.count, 'the locks come last');
    // four fingers and a thumb: as many separate tips past the knuckles as there should be, on each limb
    const tips = z => { const xs = []; for (let i = 0; i < m.points; i++) if (b[i * 28 + 19] === COAT && f[i * 7 + 1] < 0.02 && f[i * 7] > 0 && f[i * 7 + 2] > z && f[i * 7 + 2] < z + 0.02) xs.push(f[i * 7]); xs.sort((p, q) => p - q); return xs.filter((x, k) => !k || x - xs[k - 1] > 0.0008).length; }; assert.ok(tips(0.165) >= 4 && tips(-0.098) >= 4);
  }
  const flat = () => 0;
  for (const v of [0.5, 0.75, 1.5, 3.6]) {
    const b = new Body(0.3); let z = 0, last = null, slide = 0, held = 0; for (let i = 0; i < 300; i++) { z -= v / 60; b.pose({ x: 0, z, heading: 0, posture: 'walk', speed: v }, 1 / 60, flat); const now = b.feet.map(p => [p.x, p.z, p.lift]); if (i > 60) now.forEach((p, k) => { if (!p[2] && !last[k][2]) { held++; slide = Math.max(slide, Math.hypot(p[0] - last[k][0], p[1] - last[k][1])); } }); last = now; }
    assert.ok(slide < 1e-4 && held > 100, `at ${v} m/s a hand slides ${slide}`);
  }
  assert.ok(gaitOf(3.6).run > 0.99 && gaitOf(0.7).run === 0);
  const where = (b, bone) => b.shape[bone][1], live = (posture, seconds = 5, each) => { const b = new Body(0.7); for (let i = 0; i < seconds * 60; i++) { b.pose({ x: 3, z: 4, heading: 2, posture, speed: 0 }, 1 / 60, flat); if (i > 90) each?.(b); } return b; };
  for (const posture of Object.keys(POSTURES)) { const b = live(posture); assert.ok([...b.bones].every(v => Number.isFinite(v) && Math.abs(v) < 2), posture); for (let i = 0; i < JOINTS; i++) assert.ok(where(b, BONE.tail + i)[1] > 0, `${posture}: the tail goes into the ground`); }
  let least = 9; live('eat', 9, b => { const tip = where(b, BONE.limb[1] + 4); least = Math.min(least, Math.hypot(...tip.map((v, q) => v - b.mouth[q]))); }); assert.ok(least < 0.05, `the hand gets no nearer the mouth than ${(least * 100).toFixed(1)} cm`);
  const calm = live('stand'), angry = live('threat'), lift = (b, bone, rest) => { const [H, at, r] = b.shape[BONE.head], p = [0, 1, 2].map(k => at[k] + H[k * 3] * (rest[0] - r[0]) + H[k * 3 + 1] * (rest[1] - r[1]) + H[k * 3 + 2] * (rest[2] - r[2])); return where(b, bone)[1] - p[1]; };
  assert.ok(lift(angry, BONE.brow, AT.brow) > lift(calm, BONE.brow, AT.brow) + 0.003, 'the brows go up'); assert.ok(where(live('sit'), BONE.head)[1] > 0.3);
});

test('a troop of macaques: they groom, eat and stroll about home, stare back, and bound away from who runs', async () => {
  const { Fauna } = await import('../web/island/js/animals.js'), { PACE: SPEED } = await import('../web/island/js/macaques.js'); let state = 11; const dice = () => { state = (state * 16807) % 2147483647; return state / 2147483647; }, chance = Math.random; Math.random = dice;
  try {
    const s = { s: { x: 60, z: 60 }, open: (x, z) => Math.hypot(x - 3, z) > 0.8, land: () => true, w: { solid: (x, z) => Math.hypot(x - 3, z) < 0.6, ground: () => 0, sea: () => false }, sound: { play() {} } }, f = new Fauna(s, [{ kind: 'monkey', at: [0, 0], n: 8, r: 9 }]), P = f.apes.pack; f.apes.dice = dice;
    assert.ok(P.length === 8 && f.items().length === 0 && f.items(true).length === 8, 'drawn as bodies, not as pictures'); assert.deepEqual([...new Set(P.map(a => a.build))].sort(), ['anak', 'betina', 'jantan']);
    const seen = new Set(); let now = 0, pairs = 0;
    const live = (seconds, each = () => {}) => { for (let i = 0; i < seconds * 30; i++) { now += 1000 / 30; const was = P.map(a => [a.x, a.z]); f.step(1 / 30, now); P.forEach((a, k) => { seen.add(a.act); assert.ok(Math.hypot(a.x - was[k][0], a.z - was[k][1]) < SPEED.bound / 30 + 0.01, 'no leaps'); assert.ok(!s.w.solid(a.x, a.z), 'inside something'); assert.ok(Math.hypot(a.x, a.z) < 20, 'gone from home'); if (a.act === 'pick') { pairs++; const d = Math.hypot(a.x - a.with.x, a.z - a.with.z); assert.ok(a.with.with === a && d < 0.85, `${d} m from the one it grooms`); } }); each(); } };
    live(500); for (const act of ['sit', 'eat', 'pick', 'groomed', 'forage', 'stroll', 'itch', 'chase']) assert.ok(seen.has(act), `none was ever seen to ${act}`); assert.ok(pairs > 300);
    const a = P[0]; a.nerve = 0; if (a.with) f.apes.part(a); f.apes.rest(a, 'sit', 30); a.goal = null; s.s.x = a.x + 1.5; s.s.z = a.z; live(1.2); assert.ok(['threat', 'flee'].includes(a.act), 'the male opens his mouth at who stands over him: ' + a.act);
    f.apes.rest(a, 'sit', 30); s.running = true; const from = [a.x, a.z]; live(2.5, () => {}); assert.ok(Math.hypot(a.x - from[0], a.z - from[1]) > 1.5, 'it does not wait for who runs');
  } finally { Math.random = chance; }
});

test('dogs lead their own lives: they sleep off the road, keep about home, make way, and come to a table', async () => {
  const { Fauna } = await import('../web/island/js/animals.js'), noise = [], wheels = [];
  let state = 5; const dice = () => { state = (state * 16807) % 2147483647; return state / 2147483647; }, chance = Math.random; Math.random = dice;
  try {
    const s = { s: { x: 60, z: 60 }, open: (x, z) => Math.hypot(x - 3, z) > 0.8, land: () => true, kerb: (x, z) => 2 - Math.abs(z - 9), w: { solid: () => false, ground: () => 0, sea: () => false, traffic: { close: wheels } }, sound: { play: n => noise.push(n) } };
    const f = new Fauna(s, [{ kind: 'dog', at: [0, 0], n: 3, r: 14 }, { kind: 'chicken', at: [30, -8], n: 2, r: 4 }]); f.settle([[-20, 9, 0.4]]);
    assert.ok(f.pack.length === 4 && f.items().length === 2 && f.items(true).length === 7 && f.cats.pack.length === 1, 'the kennel draws them, the flat pictures only where there is none');
    const seen = new Set(); let now = 0;
    const live = (seconds, each = () => {}) => { for (let i = 0; i < seconds * 30; i++) { now += 1000 / 30; const was = f.pack.map(a => [a.x, a.z]); f.step(1 / 30, now); f.pack.forEach((a, k) => { seen.add(a.act); assert.ok(Math.hypot(a.x - was[k][0], a.z - was[k][1]) < (now < 100 ? 12 : 0.4), 'no leaps'); if (a.act === 'sleep') assert.ok(s.kerb(a.x, a.z) <= 0, 'asleep on the road'); assert.ok(Math.hypot(a.x - a.home[0], a.z - a.home[1]) < 40); }); each(); } };
    live(600); for (const act of ['sleep', 'lie', 'sit', 'sniff', 'stroll']) assert.ok(seen.has(act), `none was ever seen to ${act}`);
    const d = f.pack[0]; Object.assign(d, { x: 0, z: 9, goal: null, act: 'stand', wait: 20, going: 0 }); s.s.x = 0; s.s.z = 20;
    const car = { px: -14, pz: 9, hx: 1, hz: 0, speed: 7, cruise: 7, kind: 0 }; wheels.push(car); let least = 9; live(4, () => { car.px += 7 / 30; least = Math.min(least, Math.hypot(d.x - car.px, d.z - car.pz)); }); wheels.length = 0;
    assert.ok(least > 0.8, `it lets the car go over it (${least.toFixed(2)} m)`);
    assert.ok(noise.every(n => n === 'bark'));
  } finally { Math.random = chance; }
});

test('the people of a street: each where their work is, off the road, the same ones each time, and only where a town asks for them', async () => {
  const [{ tidy }, { LIVING, Streetlife, curve, places }, { Traffic, KINDS: MOVERS }] = await Promise.all(['tidy', 'streetlife', 'traffic'].map(n => import(`../web/island/js/${n}.js`)));
  const town = TOWNS.Canggu.streets; assert.ok(places && LIVING);
  const row = (x, z, turn = 0) => [x, 0, z, 1, turn, 1, 0.5], south = Math.PI, stalls = Array.from({ length: 12 }, (_, i) => -275 + i * 50);
  const make = () => ({ pick: { heights: new Float32Array([5]), starts: new Uint32Array([0, 4]), coords: new Float32Array([-5, -14, 5, -14, 5, -6, -5, -6]) }, lanes: { coords: new Float32Array([-300, 0, 300, 0]), starts: new Uint32Array([0, 2]), kinds: new Uint8Array([3]) }, trees: new Float32Array(0),
    props: { warung: new Float32Array(stalls.flatMap(x => row(x, 6.4, south))), gate: new Float32Array(stalls.slice(0, 11).flatMap(x => row(x + 25, 8, south))), scooter: new Float32Array(stalls.flatMap(x => [0, 0.72, 1.44, 2.16, 2.88].flatMap(k => row(x + 9 + k, 6.2, south)))) } });
  const all = { ...town.living, sellers: 1, stools: 1, benches: 1, riders: 1, attendants: 1, workers: 1, talkers: 1, dogs: 40 }, lay = living => { const geo = make(); tidy(geo, () => 0, { minX: -300, maxX: 300, minZ: -60, maxZ: 60 }, { rules: { ...town.disorder, construction: 30 }, living, keep: [[-25, 6, 9]] }); return geo; };
  const a = lay(all), kinds = Object.groupBy(a.street.posts, p => p.kind); assert.deepEqual(a.street, lay(all).street, 'the same town twice'); assert.equal(lay(null).street, undefined, 'a town that says nothing has nobody more');
  for (const k of ['seller', 'table', 'rider', 'minder', 'site', 'chat']) assert.ok(kinds[k]?.length, `nobody to ${k}`); assert.ok(a.street.stops.length > 3 && a.street.dogs.length > 3);
  for (const p of a.street.posts) for (const q of p.people) { assert.ok(Math.abs(q.z) > 3.2, `${p.kind} on the road at ${q.x.toFixed(1)}, ${q.z.toFixed(1)}`); assert.ok(Number.isFinite(q.h) && !(Math.abs(q.x) < 5 && q.z > -14 && q.z < -6)); }
  for (const s of a.street.stops) assert.ok(Math.abs(s.z) > 3.6 && Math.abs(s.dx) > 0.9, 'a scooter stops along the street, off it');
  assert.ok(!a.street.posts.some(p => Math.hypot(p.x + 25, p.z - 6) < 9 && p.kind !== 'minder'), 'where the story needs room');
  // the bend a scooter takes leaves one way and arrives the other, at an even pace
  const c = curve({ x: 0, z: 0, dx: 1, dz: 0 }, { x: 10, z: 4, dx: 1, dz: 0 }), from = c.at(0), to = c.at(1); assert.ok(Math.hypot(from.x, from.z) < 1e-6 && Math.hypot(to.x - 10, to.z - 4) < 1e-6 && from.dx > 0.99 && to.dx > 0.99 && c.length > 10.7 && c.length < 12);
  for (let u = 0.1; u <= 1; u += 0.1) { const p = c.at(u), q = c.at(u - 0.1); assert.ok(Math.abs(Math.hypot(p.x - q.x, p.z - q.z) - c.length / 10) < 0.05); }

  // two minutes of it, with the viewer's own traffic
  let state = 11; const dice = () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
  const T = new Traffic(a.lanes, { city: 'denpasar', districtId: 'canggu', ground: () => 0 }), whistles = [], scooter = MOVERS.indexOf('scooter');
  for (let k = 0; k < 14; k++) T.items.push({ kind: scooter, path: T.paths[0], s: 20 + k * 40, dir: k % 2 ? 1 : -1, seg: 1, scale: 1 + k / 100, speed: 6, cruise: 6, side: 0, rgb: [1, 1, 1] });
  const walkers = Array.from({ length: 30 }, (_, k) => ({ kind: MOVERS.indexOf('person'), path: T.paths[0], s: 1 + k * 0.2, dir: 1, seg: 1, scale: 0.9 + k / 200, speed: 1.2, side: 5.8, rgb: [1, 1, 1] })); T.items = T.items.filter(i => i.kind === scooter && i.cruise).concat(walkers);
  T.lists[MOVERS.indexOf('person')] = { total: 30, near: { data: new Float32Array(30 * FLOATS), count: 0 }, far: { data: new Float32Array(30 * FLOATS), count: 0 } }; T.lists[scooter] = { total: 20, near: { data: new Float32Array(400 * FLOATS), count: 0 }, far: { data: new Float32Array(400 * FLOATS), count: 0 } };
  const you = [75, 3.8], story = { open: (x, z) => Math.abs(z) < 5.6, w: { traffic: T }, cam: { yaw: 0 }, sound: { play: n => whistles.push(n) } }, L = new Streetlife(story, a.street, new Population(), { ...all, calls: 30, crossings: 30, walkers: 12 }, dice); L.tides.clock = () => new Date(2026, 11, 30, 11); L.tides.read = 0;
  const was = new Map(), did = { in: 0, wait: 0, out: 0, over: new Set(), signal: 0 }, about = i => Math.hypot(i.px - you[0], i.pz - you[1]) < 105; let people = [];
  T.eye = [75, 2, 3]; for (let k = 1; k <= 120 * 20; k++) {
    T.step(0.05, null, 1); const calls = new Set(L.calls.keys()); people = L.step(0.05, k * 50, you, null, true, 14);
    for (const v of T.items) { const p = was.get(v); if (p && v.kind === scooter && Math.hypot(v.px - you[0], v.pz - you[1]) < 90 && Math.hypot(p[0] - you[0], p[1] - you[1]) < 200) assert.ok(Math.hypot(v.px - p[0], v.pz - p[1]) < 1.2, 'a scooter leaps'); was.set(v, [v.px, v.pz]); }
    for (const c of L.calls.values()) { if (!calls.has(c.item)) did.in++; if (c.state === 'wait') { did.wait++; assert.ok(Math.hypot(c.item.spot.x - c.at.x, c.item.spot.z - c.at.z) < 0.4); } if (c.state === 'out') did.out++; }
    for (const p of L.crossing) did.over.add(p); if (people.some(p => p.state === 'signal')) did.signal++;
  }
  assert.ok(did.in >= 2 && did.wait > 100 && did.out > 10, `scooters pull in and set off again: ${JSON.stringify({ ...did, over: did.over.size })}`);
  assert.ok(did.over.size >= 3 && walkers.every(p => p.over || p.speed > 1), 'people cross, and walk on at their own pace'); assert.ok(walkers.filter(about).length >= 6, `${walkers.filter(about).length} people about`);
  assert.ok(people.length > 5 && people.length < 20 && new Set(people.map(p => p.key)).size === people.length); for (const p of people) assert.ok(p.npc.tone.skin && Number.isFinite(p.at.heading) && (!p.home.seat || p.more.sits), p.key);
  const s = people.find(p => p.post.kind === 'seller'), told = L.step(0.05, 121000, you, s.key, true).find(p => p.key === s.key); assert.ok(told.state === 'talk' && told.more.gaze.x === you[0], 'they stop what they do and look at who speaks to them');
  assert.ok(soulOf(s.base, s.seed, true).does && /^(the person|the [a-z]+)/.test(s.base.what));
});

test('the bridges of Bali on foot: a street from bank to bank between low walls, nothing standing on it; the district views keep theirs', async () => {
  const { default: vm } = await import('node:vm'), W = new URL('../web/island/', import.meta.url), read = f => fs.readFileSync(new URL(f, W), 'utf8');
  const [{ tidy }, { getLookProfile }] = await Promise.all(['tidy', 'look'].map(n => import(`../web/island/js/${n}.js`)));
  const box = vm.createContext({ module: { exports: {} }, console, performance }); box.importScripts = (...f) => f.forEach(n => vm.runInContext(read('js/' + n), box)); vm.runInContext(read('js/worker.js'), box);
  const make = (town, walk) => { const b = fs.readFileSync(new URL(`data/${town}.bin`, W)); return box.module.exports.build(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), 'denpasar', JSON.parse(read(`data/${town}.json`)).pois, getLookProfile('denpasar', town), walk); };
  const at = (T, x, z) => { if (!T) return 0; const c = (v, n) => Math.max(0, Math.min(n - 1.001, v)), u = c((x - T.x0) / T.step, T.nx), v = c((z - T.z0) / T.step, T.nz), i = Math.floor(u), j = Math.floor(v), k = j * T.nx + i, s = u - i, t = v - j, h = T.heights; return (h[k] * (1 - s) + h[k + 1] * s) * (1 - t) + (h[k + T.nx] * (1 - s) + h[k + T.nx + 1] * s) * t; };
  const plain = make('Canggu', false), geo = make('Canggu', true), sum = g => g.chunks.reduce((s, c) => s + c.indices.length, 0) - g.pick.ranges.reduce((s, n, i) => s + (i % 3 === 2 ? n : 0), 0);      // all but the houses
  assert.ok(!('spans' in plain) && geo.spans.length >= 4, 'only the walk builds its own');
  assert.ok(geo.pick.heights.length < plain.pick.heights.length && geo.pick.heights.length > plain.pick.heights.length * 0.88, 'on the walk no house stands in the middle of a street');
  const T = geo.terrain, ground = (x, z) => at(T, x, z), done = tidy(geo, ground, TOWNS.Canggu.area), A = TOWNS.Canggu.area, walls = geo.wares.parapet; assert.equal(done.streets.water, geo.spans.length);
  let seen = 0; for (const { points: p } of geo.spans) for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1], [bx, bz] = p[i], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, x = (ax + bx) / 2, z = (az + bz) / 2; if (l < 6 || x < A.minX || x > A.maxX || z < A.minZ || z > A.maxZ) continue; seen++;
    const sides = [0, 0]; for (let k = 0; k < walls.length; k += 7) { const u = (walls[k] - ax) * dx + (walls[k + 2] - az) * dz, v = (walls[k + 2] - az) * dx - (walls[k] - ax) * dz; if (u > 0 && u < l && Math.abs(v) < 6) { assert.ok(Math.abs(v) > 1.4, 'a wall on the road'); assert.ok(Math.abs(walls[k + 1] - ground(walls[k], walls[k + 2])) < 1e-3, 'on the ground it stands on'); sides[v > 0 ? 1 : 0]++; } }
    assert.ok(Math.min(...sides) > l / 1.5 * 0.5, `walls along both sides of the bridge at ${x.toFixed(0)}, ${z.toFixed(0)}: ${sides}`);
  }
  assert.ok(seen >= 1, 'no bridge in the walkable area'); assert.ok(geo.street === undefined && geo.park === undefined && geo.worn === undefined, 'a town without a file of its own has the walls and nothing more');
});

// ------------------------------------------------------------------------------------------------ the towns

const clone = v => JSON.parse(JSON.stringify(v)), inWeb = (...at) => path.join(WEB, ...at);

test('each town of the story is a folder of five files and its street names, with nothing wrong in them, and what would be wrong is found', () => {
  const folders = fs.readdirSync(inWeb('data', 'cities'), { withFileTypes: true }).filter(d => d.isDirectory());
  assert.deepEqual(folders.map(d => d.name).sort(), IDS.map(id => id.toLowerCase()).sort());
  const known = new Set([...models(), 'scooter', 'parked_van', ...[QUEST_PROPS, ENV_PROPS, PLACE_PROPS, RIDE_PROPS, PLAY_PROPS, HELD_PROPS, TOWN_PROPS, GYM_WARE, SEA_PROPS, BAR_PROPS, PUTIN_PROPS, BOAT_PROPS, SURF_PROPS, BOAT_WORDS, WRITTEN, PLANTED].flatMap(Object.keys)]);
  for (const id of IDS) {
    assert.deepEqual(fs.readdirSync(inWeb(folder(id))).sort(), [...PARTS, 'names', ...(partsOf(id).city.streets.plan ? ['streets'] : [])].map(p => p + '.json').sort(), id);
    assert.deepEqual(check(partsOf(id), known), [], id); assert.equal(TOWNS[id].id, id);
    assert.ok(TOWNS[id].quests.length >= 3 && TOWNS[id].npcs.length >= 3 && Object.keys(TOWNS[id].shops).length >= 1, `${id}: not much to do there`);
  }
  const wrong = (id, spoil, words) => { const parts = clone(partsOf(id)); spoil(parts); assert.ok(check(parts, known).some(w => words.test(w)), `not found: ${words}, only ${check(parts)}`); };
  wrong('Kuta', p => { delete p.quests; }, /quests\.json is missing/);
  wrong('Kuta', p => { p.city.start.x = 9999; }, /arrives inside/);
  wrong('Kuta', p => { delete p.city.streets.living.dogs; }, /streets\.living\.dogs/);
  wrong('Kuta', p => { p.city.streets.disorder.chaos = 1; }, /knows no chaos/);
  wrong('Canggu', p => { delete p.streets.main; }, /streets\.plan\.main/); wrong('Canggu', p => { p.city.streets.plan.shops.pavement = 9; }, /streets\.plan\.shops/);
  wrong('Kuta', p => { p.city.population.visitors = 0.45; }, /in tenths/);
  wrong('Kuta', p => { p.city.coast.faces = 'up'; }, /coast/);
  wrong('Kuta', p => { p.places.places[1].source = 'osm:12'; }, /in OpenStreetMap/);
  wrong('Kuta', p => { p.places.places[1].id = p.places.places[0].id; }, /an id of its own/);
  wrong('Kuta', p => { p.places.places[1].hours = [8, 8]; }, /hours/);
  wrong('Kuta', p => { p.people.neighbours[0].shop = { goods: ['canang'], dear: 1, zone: 'market', hello: 'Halo' }; }, /goods one may sell/);
  wrong('Kuta', p => { p.people.sayings.feeds = 'nobody'; }, /feeds people/);
  wrong('Kuta', p => { p.people.neighbours[0].x = -5000; }, /a place/);
  wrong('Kuta', p => { p.quests[0].steps[0].type = 'dance'; }, /quests: /);
  wrong('Canggu', p => { p.places.places.find(q => q.store).store.keeper = 'nobody'; }, /a keeper who lives here/);
  wrong('Canggu', p => { p.people.regulars[0].haunt[0] = 'nowhere'; }, /three haunts/);
  wrong('Kuta', p => { p.scene.sets.push({ place: null, things: [['spaceship', 1, 1]] }); }, /no model spaceship/);
  wrong('Canggu', p => { const all = p.scene.sets.flatMap(s => s.things).filter(t => t[0] === 'scooter'); all[1][5].id = all[0][5].id; }, /an id of its own/);
  wrong('Sanur', p => { p.city.coast.reef = 12; }, /the reef lies/);
  wrong('Sanur', p => { p.city.coast.piers[0].length = 1; }, /walks out on is a line/);
  wrong('Sanur', p => { p.city.ambiance.golden = 'noon'; }, /low sun/);
  wrong('Sanur', p => { p.city.horizon.reverse(); }, /bearings going up/);
  wrong('Sanur', p => { p.city.beach.shade = 3; }, /share of the parasols/);
  wrong('Sanur', p => { delete p.people.sayings.advice.dawn; }, /while the sun rises/);
  wrong('Sanur', p => { p.people.regulars.find(r => r.wear).wear.shoes = '#ffffff'; }, /an outfit/);
  for (const [k, v] of [['watch', 'gold'], ['denim', 'blue'], ['beard', 'long'], ['topKind', 'jacket']]) wrong('Biaung', p => { p.people.regulars.find(r => r.own).wear[k] = v; }, /an outfit/);
  wrong('Sanur', p => { Object.values(p.places.vehicles).find(v => v[5])[5].from = 'nobody'; }, /for hire a price and someone/);
  wrong('Sanur', p => { p.places.places.find(q => q.called).called = []; }, /what else it is called/);
  wrong('Sanur', p => { delete p.places.places.find(q => q.geo).geo; }, /latitude and longitude/);
  wrong('Sanur', p => { p.places.places.find(q => q.id === p.places.errands[0][0]).shown = ['talk']; }, /one place of the phone/);
  wrong('Sanur', p => { p.scene.rows[0].along = 'nowhere'; }, /something to set out, a line/);
  wrong('Sanur', p => { p.scene.promenade.line = 'nowhere'; }, /follows one of the lines/);
});

/// A module without its comments.
const bare = file => fs.readFileSync(inWeb('js', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
test('one engine for every town: no module knows a town or somebody who lives there', () => {
  // the districts have their light, the list of towns is main's, the oldest saves are Canggu's, and the characters one plays come from somewhere
  const may = { 'main.js': IDS, 'look.js': IDS, 'renderer.js': IDS, 'story-data.js': ['Canggu'], 'cast.js': ['Canggu'] }, heroes = HEROES.map(h => h.id), files = fs.readdirSync(inWeb('js')).filter(f => f.endsWith('.js') && !['worker.js', 'bali.js', 'furniture.js'].includes(f));
  const folk = [...new Set(Object.values(TOWNS).flatMap(t => Object.keys(everyone(t))))].filter(id => !heroes.includes(id)); assert.ok(folk.length > 25 && files.length > 60);
  for (const f of files) {
    const code = bare(f);
    for (const id of IDS) assert.ok((may[f] || []).includes(id) || !new RegExp(`\\b${id}\\b`, 'i').test(code), `${f} names ${id}`);
    for (const id of folk) assert.ok(!new RegExp(`(['"\`])${id}\\1|\\bnpc\\(['"\`]${id}`).test(code), `${f} names ${id}, who lives in a town`);
  }
});

test('a place that is not made up is where OpenStreetMap has it, under the same name', () => {
  const temples = JSON.parse(fs.readFileSync(new URL('./web_temples.json', import.meta.url), 'utf8')).districts;
  for (const id of BARE) {                                  // on the island's own ground: its streets by the lines of their names
    const lines = JSON.parse(read(`${folder(id)}names.json`)), town = TOWNS[id], real = Object.values(town.places).filter(p => p.source !== 'game'); assert.ok(real.length >= 3 && real.every(p => /^osm:(node|way|relation)\/\d{3,}$/.test(p.source)), id);
    for (const p of real.filter(p => p.kind === 'rue')) {
      const away = Math.min(...lines.filter(([name]) => name === p.name).flatMap(([, , l]) => Array.from({ length: l.length / 2 - 1 }, (_, i) => { const [ax, az, bx, bz] = l.slice(i * 2, i * 2 + 4), dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - p.x, az + dz * t - p.z); })));
      assert.ok(away < 14, `${id}: ${p.name} is ${away.toFixed(0)} m from its street`);
    }
  }
  for (const id of IDS) {
    if (BARE.includes(id)) continue;
    const d = JSON.parse(fs.readFileSync(mapOf(id), 'utf8')), osm = new Map();
    for (const e of [...d.buildings, ...d.roads, ...(d.greenZones || [])]) if (e.osmID) osm.set(String(e.osmID), { name: e.name, points: (e.points || e.polygon).map(p => [p.x, p.z]), closed: !!e.polygon });
    for (const t of temples[id] || []) osm.set(String(t.osm), { name: t.name, points: Array.from({ length: t.r.length / 2 }, (_, i) => [t.r[i * 2] / 10, t.r[i * 2 + 1] / 10]), closed: true });
    let real = 0;
    for (const p of Object.values(TOWNS[id].places)) {
      if (p.source === 'game') continue;
      if (p.source.startsWith('https:')) {                             // published by somebody else, as a latitude and a longitude
        const { anchorLatitude: lat, anchorLongitude: lon } = d, x = (p.geo[1] - lon) * 111320 * Math.cos(lat * Math.PI / 180), z = (lat - p.geo[0]) * 111320;
        assert.ok(Math.hypot(x - p.x, z - p.z) < 40, `${id}: ${p.name} is ${Math.hypot(x - p.x, z - p.z).toFixed(0)} m from where ${p.source} has it`); real++; continue;
      }
      const e = osm.get(p.source.split('/')[1]); assert.ok(e, `${id}: ${p.name}, ${p.source} is not in the district`); real++;
      const n = e.points.length, away = Math.min(...e.points.map((a, i) => { const b = e.points[(i + 1) % n]; if (!e.closed && i === n - 1) return Infinity; const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a[0] + dx * t - p.x, a[1] + dz * t - p.z); }));
      const inside = e.closed && e.points.reduce((c, a, i) => { const b = e.points[(i + n - 1) % n]; return (a[1] > p.z) !== (b[1] > p.z) && p.x < (b[0] - a[0]) * (p.z - a[1]) / (b[1] - a[1]) + a[0] ? !c : c; }, false);
      assert.ok(inside || away < (p.kind === 'rue' ? 12 : 30), `${id}: ${p.name} is ${away.toFixed(0)} m from ${p.source}`);
      if (p.kind === 'rue') assert.ok(e.name.startsWith(p.name) || p.name.startsWith(e.name), `${id}: ${p.source} is ${e.name}, not ${p.name}`);
    }
    assert.ok(id === 'Canggu' || real >= 3, `${id}: ${real} real places`);
  }
});

test('the coast of a town: which way the sea is, how far, and a river is not the sea', () => {
  for (const [side, [x, z]] of Object.entries(SEAWARD)) assert.ok(Math.abs(Math.hypot(x, z) - 1) < 1e-12 && FACES.includes(side));
  const ring = (...p) => p, sea = ring(100, -500, 1500, -500, 1500, 500, 100, 500), river = ring(-300, -6, 101, -6, 101, 6, -300, 6), pond = ring(-140, -220, -100, -220, -100, -180, -140, -180);
  const flat = [...sea, ...river, ...pond], water = { points: Float32Array.from(flat), rings: [0, 4, 8] }, area = { minX: -300, maxX: 160, minZ: -300, maxZ: 300 };
  const c = new Coast({ faces: 'east', surf: 4, sand: 30, sea: [600, 100] }, area, water), about = (a, b, by = 4) => Math.abs(a - b) <= by;
  assert.ok(c.known && about(c.off(0, 150), -100) && about(c.off(180, 150), 80) && about(c.off(100, -200), 0), `${c.off(0, 150)}, ${c.off(180, 150)}, ${c.off(100, -200)}`);
  assert.ok(c.off(-100, 0) < -150, 'the river is not the sea'); assert.ok(c.off(-120, -200) < -180, 'nor is the pond');
  assert.ok(c.dry(86, 150) && !c.dry(99, 150), 'one walks as far as the foam'); assert.ok(about(c.seaward(100, 150), Math.PI / 2, 0.1), 'the sea is to the east');
  assert.ok(!new Coast({ faces: 'east', sea: [-250, 200] }, area, water).known, 'a point on land is no sea');
  const none = new Coast(undefined, area, water); assert.ok(!none.known && none.off(5, 5) === -Infinity && none.dry(5, 5));
  const west = new Coast({ faces: 'west', surf: 14, line: [[-400, -50], [0, -50], [400, -90]] }, area, null);
  assert.ok(about(west.off(-80, -100), 30, 1e-9) && about(west.off(-90, 400), 0, 1e-9) && !west.dry(-60, 0) && west.dry(-30, 0) && about(west.seaward(-50, -200), -Math.PI / 2, 1e-6));
  const size = 64, data = new Uint8Array(size * size * 4); c.write(data, size, [-28, 100], 256, 256, 20);
  const at = x => data[(30 * size + Math.floor((x + 28) / 4)) * 4 + 1]; assert.ok(at(0) === 0 && about(at(100), 20, 5) && about(at(180), 100, 6), 'what the picture of the sea is drawn from');
  // the towns' own: the open sea is on the side they say, and the start is on dry land
  for (const id of IDS) { const s = TOWNS[id].coast; if (s) assert.ok(s.line ? s.faces === 'west' : Math.sign((s.sea[0] - TOWNS[id].start.x) * SEAWARD[s.faces][0] + (s.sea[1] - TOWNS[id].start.z) * SEAWARD[s.faces][1]) === 1, id); }
  const d = distances(Uint8Array.from([0, 0, 0, 0, 1, 0, 0, 0, 0]), 3, 3); assert.ok(d[4] === 0 && d[3] === 1 && about(d[0], Math.SQRT2, 1e-9));
});

test('nobody walks on a river or a pond, but the streets cross them', () => {
  const water = { points: Float32Array.from([-50, -5, 50, -5, 50, 5, -50, 5]), rings: [0] }, area = { minX: -60, maxX: 60, minZ: -60, maxZ: 60 };
  const w = new Inland(area, water, [{ points: [[10, -40], [10, 40]], kind: 1 }], [0, 6]);
  assert.ok(w.at(-20, 0) && w.at(40, 3) && !w.at(-20, 8), 'the river');
  for (let z = -40; z <= 40; z++) for (const x of [7.5, 10, 12.5]) assert.ok(!w.at(x, z), `the bridge is shut at ${x}, ${z}`);
  assert.ok(w.at(4, 0) && w.at(16, 0), 'beside the bridge there is water'); assert.ok(!w.at(500, 0) && !new Inland(area, null).at(0, 0));
});

test('in every town one is told the way by name, and sent to eat where there is something to eat', () => {
  for (const town of Object.values(TOWNS)) {
    const told = shown(town, 'talk'), names = Object.fromEntries(told.map(p => [p.id, p.name])), folk = Object.keys(town.souls), ask = (c, said) => LOCAL.reply({ said, scene: c, history: [] });
    const spot = k => { const p = told.find(q => q.id === k) || told.find(q => q.kind === k); return p ? { name: p.name, at: '90 m away', pin: { x: p.x, z: p.z, title: p.name } } : null; };
    for (const p of told) for (const who of folk) {
      const said = `Where is ${p.name}?`, u = understand(said, {}, town.name, names); assert.ok(u.wants.includes('where') && (u.place === p.id || told.find(q => q.kind === u.place)?.kind === p.kind), `${town.id}: “${said}” is ${u.place}`);
      const r = ask(sceneFor(who, { spot }, town), said); assert.ok(r.pin && r.text.length > 5, `${town.id}: ${who} does not know the way to ${p.name}`);
    }
    for (const who of folk) {
      const r = ask(sceneFor(who, { spot }, town), 'I’m hungry'), feeds = town.sayings.feeds;
      assert.ok(r.text.length > 5 && !/undefined|null/.test(r.text), r.text);
      if (feeds === who) assert.ok(r.shop, `${who} has something to sell`); else if (town.eats && town.stores[town.eats].keeper === who) assert.match(r.text, /sit down/i, `${town.id}: ${who} has tables`); else if (feeds) assert.ok(r.pin?.title === feeds || told.some(p => p.name === r.pin?.title), `${town.id}: ${who} sends one nowhere: ${r.text}`);
    }
  }
});

test('the towns are not equally busy: Kuta and Canggu are the untidy ones, Sanur the calm one', () => {
  const of = (id, part, ...keys) => keys.reduce((s, k) => s + TOWNS[id].streets[part][k], 0), mess = id => of(id, 'disorder', 'scooterStray', 'vehicleIrregularity', 'merchandise') * 10 + of(id, 'disorder', 'litter') / 2, busy = id => of(id, 'traffic', 'vehicles', 'parked', 'people');
  for (const calm of ['Sanur', 'Uluwatu']) for (const lively of ['Kuta', 'Canggu', 'Seminyak']) assert.ok(busy(calm) < busy(lively), `${calm} is busier than ${lively}`);
  for (const id of IDS) if (id !== 'Sanur') assert.ok(mess('Sanur') < mess(id), `Sanur is less tidy than ${id}`);
  assert.ok(mess('Kuta') > mess('Seminyak') && mess('Canggu') > mess('Sanur') * 1.5 && new Set(IDS.map(busy)).size === IDS.length);
  const plain = { ...clone(partsOf('Kuta')) }; delete plain.city.streets.living.dogs; assert.equal(assemble(plain).streets.living.dogs, STREETS.living.dogs, 'what a town does not say is what the engine does by itself');
});

// ------------------------------------------------------------------------------------------------ a seafront

/// A town's district as the page builds it, without a browser: { geo, ground, water }.
async function district(id) {
  const [{ tidy }, { reserved }, { getLookProfile }] = await Promise.all(['tidy', 'disorder', 'look'].map(n => import(`../web/island/js/${n}.js`))), town = TOWNS[id];
  const box = vm.createContext({ module: { exports: {} }, console, performance }); box.importScripts = (...f) => f.forEach(n => vm.runInContext(read('js/' + n), box)); vm.runInContext(read('js/worker.js'), box);
  const b = fs.readFileSync(inWeb(groundOf(id) + '.bin')), geo = box.module.exports.build(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), 'denpasar', JSON.parse(read(groundOf(id) + '.json')).pois, getLookProfile('denpasar', QUARTERS[id] || id), true), ground = () => 0;
  tidy(geo, ground, town.area, { rules: town.streets.disorder, living: town.streets.living, keep: reserved(town), beach: town.beach, rows: town.scene.rows, lines: town.scene.lines });
  return { town, geo, ground, coast: new Coast(town.coast, town.area, geo.water) };
}

test('the things of the seafront and the bicycle: whole, on the ground, light enough, and lighter still from afar', () => {
  const size = {};
  for (const [name, make] of Object.entries({ ...SEA_PROPS, ...BICYCLE, ...SURF_PROPS })) {
    const m = make(), p = m.position; let low = Infinity, high = -Infinity; size[name] = m.index.length / 3;
    for (let i = 1; i < p.length; i += 3) { low = Math.min(low, p[i]); high = Math.max(high, p[i]); }
    assert.ok(p.every(Number.isFinite) && m.color.every(Number.isFinite) && size[name] > 0 && size[name] < 21800, `${name}: ${size[name]} triangles`);
    if (/^karang/.test(name)) { assert.ok(low < -STACK[2] - 0.5 && high < 1 && Math.max(...p.filter((_, i) => i % 3 !== 1).map(Math.abs)) < STACK[1] + 0.25, `${name}: in the sea from ${low.toFixed(1)} to ${high.toFixed(1)} m, its origin on top`); continue; }
    if (['cliff_deck', 'cliff_stairs'].includes(name)) { assert.ok(name === 'cliff_deck' ? low < -3 && high < 3 : low < -23 && low > -27 && high < 1.1, `${name}: ${low.toFixed(1)} to ${high.toFixed(1)} m, held by the rock`); continue; }      // over the edge of a cliff
    if (/^surfboard/.test(name)) { assert.ok(low > -0.16 && high < 0.13, `${name} lies on the water, its fins in it`); continue; }
    if (!['ride_wheel', 'ride_crank', 'ride_bike'].includes(name)) assert.ok(low > -0.1 && low < 0.06 && high < 3.4, `${name} stands from ${low.toFixed(2)} to ${high.toFixed(2)} m`);
  }
  assert.ok(size.groyne_far < size.groyne / 3 && size.ride_bike_far < (size.ride_bike + 2 * size.ride_wheel + size.ride_crank) / 10);
  // the wheels stand on the road wherever the bicycle goes, and turn as far as it has gone
  assert.ok(Math.abs(CADENCE * GEAR * 0.33 - 1) < 1e-9, 'a wheel slides on the road');
  for (const h of [0, 0.7, 2.5, -1.9]) for (const roll of [0, 0.2]) {
    const [body, front, back, pedals, ...rest] = bicycle({ x: 10, y: 1, z: -4, h, roll, turned: 3, away: 5 }), on = w => (w.x - 10) * Math.sin(h) - (w.z + 4) * Math.cos(h);
    assert.ok(!rest.length && Math.abs(front.y - 1 - 0.33 * Math.cos(roll)) < 1e-9 && Math.abs(on(front) - 0.56) < 1e-9 && Math.abs(on(back) + 0.5) < 1e-9 && on(pedals) > on(back) && front.pitch > body.pitch, `heading ${h}, leaning ${roll}`);
  }
  assert.deepEqual(bicycle({ x: 0, y: 0, z: 0, h: 0, away: 60 }).map(p => p.name), ['ride_bike_far']);
});

// ------------------------------------------------------------------------------------------------ another quarter, a black beach, a bar

test('a quarter belongs to its town, with a road there and back, a ground of its own or the island’s, and nobody called like somebody next door', () => {
  assert.ok(Object.keys(QUARTERS).length >= 1); const listed = JSON.parse(read('data/index.json')).cities.flatMap(c => c.districts.map(d => d.id));
  const inside = ({ minX, maxX, minZ, maxZ }, x, z) => x > minX && x < maxX && z > minZ && z < maxZ, folk = t => [...t.npcs, ...t.regulars].map(p => p.id);
  for (const [id, of] of Object.entries(QUARTERS)) {
    const here = TOWNS[id], there = TOWNS[of]; assert.equal(here.of, of); assert.ok(!there.of, 'a quarter of a town, not of a quarter'); assert.ok(!listed.includes(id), 'no district of the viewer');
    for (const ext of ['.bin', '.json']) assert.equal(fs.existsSync(inWeb(groundOf(id) + ext)), !BARE.includes(id), groundOf(id) + ext); assert.equal(!!here.anchor, BARE.includes(id), `${id}: where it lies is in one place only`);
    for (const [from, to] of [[here, there], [there, here]]) {
      const way = from.ways.find(w => w.to === to.id), back = to.ways.find(w => w.to === from.id); assert.ok(way && back, `from ${from.id} to ${to.id}`);
      assert.ok(inside(to.area, way.there[0], way.there[1]) && Math.hypot(way.there[0] - back.x, way.there[1] - back.z) < 25 && Math.abs(way.km - back.km) < 2, 'one comes in where one goes out');
      const sign = from.scene.props.find(p => p.model === 'road_sign' && Math.hypot(p.x - way.x, p.z - way.z) < 16); assert.ok(sign && writable(sign.text), `the sign of the road to ${to.id}`);
    }
    assert.deepEqual(folk(here).filter(k => folk(there).includes(k)), [], 'whoever one knows in one is not somebody else in the other');
  }
  for (const [spoil, words] of [[p => { delete p.city.ways; }, /a road to it/], [p => { p.city.ways[0].x = 9000; }, /the road to/], [p => { p.city.ways[0].km = 0; }, /the road to/], [p => { p.city.coast.breaks = 200; }, /waves/], [p => { p.people.neighbours[0].introduces = ['nobody']; }, /introduces/], [p => { p.people.regulars.find(r => r.own && r.wear).wear.tall = 3; }, /regular/]]) {
    const parts = clone(partsOf('Biaung')); spoil(parts); const bad = check(parts); assert.ok(bad.some(w => words.test(w)), `not found: ${words}, only ${bad}`);
  }
});

test('one life in all of Bali: what one is and has goes along, where one stands and what one drives stay', () => {
  const town = { id: 'Kota', name: 'Kota' }, quarter = { id: 'Pasir', name: 'Pasir', of: 'Kota' }, open = { id: HOME, name: 'Batuan' }, life = { gauges: [61, 50, 40], purse: { rp: 90000 }, drink: { b: 0 }, play: {}, social: { rep: 3 }, body: { health: 80 }, city: { meals: 2 }, states: { sun: 12 } }, place = { x: 1, z: 2, yaw: 0, quest: 'a', step: 1, done: [], fleet: { at: {}, on: null } };
  assert.deepEqual(Object.keys(life).sort(), [...LIFE].sort());
  let towns = parted({ Canggu: { x: 9 } }, quarter, { ...life, ...place });
  assert.deepEqual(towns, { Canggu: { x: 9 }, Pasir: { ...place, of: HOME }, [HOME]: life }); assert.deepEqual(joined(towns, quarter), { ...place, of: HOME, ...life });
  towns = parted(towns, town, { ...life, purse: { rp: 10 }, x: 7, z: 8, quest: null, done: [] }); const again = joined(towns, quarter); assert.ok(again.purse.rp === 10 && again.x === 1 && again.quest === 'a', 'spent in one, spent in the other');
  towns = parted(towns, open, { ...life, purse: { rp: 11 }, x: 500, z: 600 }); assert.ok(joined(towns, open).x === 500 && joined(towns, town).purse.rp === 11 && joined(towns, town).x === 7, 'and out in the country');
  assert.ok(joined({}, town) === null && joined({}, open) === null); assert.deepEqual(joined({ [HOME]: life }, quarter), life, 'a first visit');
  assert.deepEqual([town, quarter, open].map(opinions), ['kota', 'kota', null], 'a quarter thinks what its town thinks');

  assert.deepEqual([ridden('scooter1', 'Kota', 'Pasir'), ridden('Kota:scooter1', 'Pasir', 'Kota'), ridden('mine', 'Kota', 'Pasir'), ridden('Kota:scooter1', 'Pasir', 'Third')], ['Kota:scooter1', 'scooter1', 'mine', 'Kota:scooter1']);
  const way = { to: 'Pasir', name: 'Pasir', km: 8, there: [30, 40, 0.5] }, v = { id: 'scooter1', type: 'scooter', look: 'city', accent: '#c9402f', fuel: 3.2 }, over = arrival(towns.Pasir, way, town, v);
  assert.deepEqual([over.x, over.z, over.yaw, over.quest, over.step, over.of], [30, 40, 0.5, 'a', 1, HOME]); assert.deepEqual(over.came, { from: 'Kota', km: 8 });
  assert.deepEqual(over.fleet, { at: { 'Kota:scooter1': [30, 40, 0.5, 3.2] }, on: 'Kota:scooter1', guests: { 'Kota:scooter1': { type: 'scooter', look: 'city', accent: '#c9402f' } } });
  const home = arrival(towns.Kota, { ...way, to: 'Kota' }, quarter, { ...v, id: 'Kota:scooter1' }); assert.ok(home.fleet.on === 'scooter1' && home.fleet.at.scooter1 && !home.fleet.guests, 'back where it belongs, it is no guest');
  const set = arrival(null, way, town); assert.ok(set.x === undefined && set.fleet.on === null && set.of === HOME, 'a driver sets one down at the usual place');
  assert.notEqual(ridden('t4', HOME, 'Kota', [120, 80]), ridden('t4', HOME, 'Kota', [900, 80]), 'two of the open country are never taken for one another');
  for (const [type, pace] of Object.entries(PACE)) assert.ok(pace * 3.6 > 15 && pace * 3.6 < 45, `${type}: ${(pace * 3.6).toFixed(0)} km/h through the town`);
});

test('the saves of before, a life in each town, become one, and nothing in them is lost', () => {
  const canggu = { x: 1, z: 2, quest: 'kopi', done: ['a'], gauges: [50, 40, 30], purse: { rp: 240000, clock: 900, items: { kelapa: 2 }, deeds: { talk: 3 }, log: [] }, social: { rep: 5, me: { name: 'Sri' }, bonds: { wayan: [30, 4] } }, city: { moto: { look: 'city' }, meals: 3, rides: 1, jobs: 0 } };
  const sanur = { x: 5, z: 6, quest: null, done: ['b'], gauges: [80, 70, 60], purse: { rp: 90000, clock: 2000, items: { kelapa: 1, kopi: 1 }, deeds: { talk: 1 }, log: [] }, social: { rep: 1, me: {}, bonds: { wayan: [-9, 1] } }, city: { moto: null, meals: 1, rides: 2, jobs: 1 } };
  const before = clone({ Canggu: canggu, Sanur: sanur, Biaung: { x: 7, z: 8, of: 'Sanur', quest: null, done: ['c'] } }), all = gathered(before), one = all[HOME];
  assert.deepEqual(before, clone({ Canggu: canggu, Sanur: sanur, Biaung: { x: 7, z: 8, of: 'Sanur', quest: null, done: ['c'] } }), 'the old ones are left as they were');
  for (const [id, old] of Object.entries(before)) { const now = all[id]; assert.ok(now.of === HOME && now.x === old.x && now.quest === old.quest && LIFE.every(k => now[k] === undefined), id); assert.deepEqual(now.done, old.done); }
  const start = new Economy({ state: {} }).s?.rp ?? purse(null).rp; assert.equal(one.purse.rp, 240000 + 90000 - start, 'what was earned in each, once the money one starts with');
  assert.deepEqual(one.purse.items, { kelapa: 3, kopi: 1 }); assert.deepEqual(one.gauges, sanur.gauges, 'one feels as where one played last'); assert.equal(one.social.me.name, 'Sri');
  assert.ok(one.city.moto.look === 'city' && one.city.moto.in === 'Canggu' && one.city.meals === 4 && one.city.rides === 3 && one.city.jobs === 1);
  const kept = JSON.stringify(one.social.bonds); assert.ok(kept.includes('30') && kept.includes('-9'), 'the Wayan of one town is not that of the other');
  assert.equal(gathered(all), all, 'once'); assert.deepEqual(gathered({}), {}); assert.deepEqual(gathered(null), {}); assert.ok(gathered({ Canggu: { x: 1 } }).Canggu.x === 1);
});

test('an open beach: waves that rise well out and break on an even shore, and everyone on dry sand', async () => {
  const { town, coast } = await district('Biaung'); assert.ok(coast.known && coast.breaks === town.coast.breaks && !coast.reef);
  const shore = coast.shoreline(4); assert.ok(shore.length > 100, `${shore.length} points`); let turns = 0;
  for (let i = 1; i < shore.length; i++) { const [x, z, nx, nz] = shore[i], [px, pz, mx, mz] = shore[i - 1]; assert.ok(Math.abs(coast.off(x, z)) < 1.2 && Math.abs(Math.hypot(nx, nz) - 1) < 1e-6 && nx * SEAWARD.southeast[0] + nz * SEAWARD.southeast[1] > 0.2, `${x.toFixed(0)}, ${z.toFixed(0)}`); assert.ok(Math.hypot(x - px, z - pz) < 7); if (nx * mx + nz * mz < 0.9) turns++; }
  assert.ok(turns <= shore.length * 0.02, `${turns} corners`);
  const wet = [...town.scene.life.spots, ...town.scene.props.filter(p => !['play_kite'].includes(p.model)), ...town.npcs].filter(p => coast.off(p.x, p.z) > -2); assert.deepEqual(wet, []);
  assert.ok(coast.off(town.places.plage.x, town.places.plage.z) < -30 && coast.off(town.start.x, town.start.z) < -20 && coast.off(...town.coast.sea) > 100);
  assert.deepEqual(new Coast(town.coast, town.area, null).shoreline(4), [], 'no map of the water, no shore');
});

test('what stands at the bar: whole, on the ground, light enough; its real sign only with a written word', () => {
  const all = { ...BAR_PROPS, ...PUTIN_PROPS }; assert.equal(Object.keys(all).length, Object.keys(BAR_PROPS).length + Object.keys(PUTIN_PROPS).length, 'no name twice');
  for (const [name, make] of Object.entries(all)) {
    const m = make(), p = m.position, n = m.index.length / 3; let low = Infinity, high = -Infinity; for (let i = 1; i < p.length; i += 3) { low = Math.min(low, p[i]); high = Math.max(high, p[i]); }
    assert.ok(p.every(Number.isFinite) && m.normal.every(Number.isFinite) && m.color.every(Number.isFinite) && n > 0 && n < 21800, `${name}: ${n} triangles`); assert.ok(low > -0.25 && low < (/^bar_eaves/.test(name) ? 2 : 0.06) && high < (/^tree_/.test(name) ? 4.3 : 3.7), `${name} stands from ${low.toFixed(2)} to ${high.toFixed(2)} m`);
  }
  for (const list of [Object.keys(BAR_RESTS), Object.keys(BAR_LIGHTS), BAR_BIG]) for (const name of list) assert.ok(name in BAR_PROPS, name);
  for (const list of [PUTIN_RESTS, PUTIN_LIGHTS, PUTIN_COVERS, PUTIN_FLOORS].map(Object.keys).concat([PUTIN_BIG])) for (const name of list) assert.ok(name in PUTIN_PROPS, name);
  const word = JSON.parse(read('data/clearances.json')).putin, yes = { mark: 'x', cleared: true, proof: 'letter of 1 January' };
  assert.ok(cleared({ a: yes }, 'a') && !cleared({ a: { ...yes, proof: ' ' } }, 'a') && !cleared({ a: { ...yes, cleared: 'true' } }, 'a') && !cleared({}, 'a') && !cleared(null, 'a')); assert.ok(word.mark && (!word.cleared || word.proof), 'nothing is cleared without its proof');
  const signs = partsOf('Biaung').scene.sets.flatMap(s => s.things).filter(r => r[5]?.sign); assert.ok(signs.length && signs.every(r => r[5].sign === 'putin' && r[0] + '_own' in all));
  const props = TOWNS.Biaung.scene.props, shown = clearances => withSigns(props, clearances).filter(p => p.sign).map(p => p.model).sort(), plain = signs.map(r => r[0]).sort();
  assert.deepEqual(shown({ putin: { ...word, cleared: true, proof: 'a letter' } }), plain.map(m => m + '_own')); for (const none of [null, {}, { putin: { ...word, cleared: false } }, { putin: { ...word, cleared: true, proof: '' } }]) assert.deepEqual(shown(none), plain, 'without their word, plain ones');
  for (const text of ['BIAUNG', 'SANUR', 'NUSA PENIDA']) { const m = roadSign(text), xs = m.position.filter((_, i) => i % 3 === 0), wide = Math.max(...xs) - Math.min(...xs); assert.ok(wide > span(text) * 0.045 + 0.3 && m.index.length / 3 < 600, `${text}: ${wide.toFixed(2)} m`); }
  assert.ok(writable('NUSA PENIDA') && !writable('É') && !writable('x'));
});

test('put.in is laid out so that one walks through it: in from the scooters, along the counter, out into the garden and between the tables', () => {
  const town = TOWNS.Biaung, all = { ...BAR_PROPS, ...PUTIN_PROPS }, round = { ketapang: 0.24, palem: 0.12, scooter: 0.4, crates: 0.5, pot_plant: 0.25, trash: 0.3 }, ways = new Obstacles({ ground: () => 0, things: {}, wares: {}, trees: [], posts: [] }), feet = {};
  const things = partsOf('Biaung').scene.sets.find(s => s.place === 'putin').things, roof = things.find(r => r[0] === 'bar_roof'), c = Math.cos(roof[3]), s = Math.sin(roof[3]), at = (u, v) => [roof[1] + u * c - v * s, roof[2] + u * s + v * c];
  for (const [name, x, z, yaw, , o] of things) { if (all[name]) ways.add(feet[name] ||= PUTIN_FEET[name] || footprint(all[name]().position), { x, z, yaw, scale: o?.scale || 1 }); else if (round[name]) ways.put({ x, z, r: round[name], y: 0, top: 2 }); else assert.equal(name, 'string_lights'); }
  for (const name of ['bar_roof', 'bar_eaves', 'shade_tarp']) assert.ok(all[name]().position.every((v, i, p) => i % 3 !== 1 || !/eaves/.test(name) || v > 1.72), `${name}: nothing at the height of a face`);
  const step = 0.2, cells = new Set(), key = (i, j) => i * 1000 + j, queue = [[0, 0]], home = [20, 24], [ox, oz] = at(12.2, 4); cells.add(0);
  while (queue.length) { const [i, j] = queue.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, x = ox + u * step, z = oz + v * step; if (cells.has(key(u, v)) || Math.hypot(x - town.places.putin.haunt.x, z - town.places.putin.haunt.z) > home[1] || ways.hit(x, z, 0.27)) continue; cells.add(key(u, v)); queue.push([u, v]); } }
  const reached = (x, z) => [0, 1].some(a => [0, 1].some(b => cells.has(key(Math.floor((x - ox) / step) + a, Math.floor((z - oz) / step) + b))));
  for (const [place, acts, x, z, , o] of partsOf('Biaung').scene.spots) if ((place === 'putin' || place === '@arik') && !o?.fixed && !acts.includes('sing')) assert.ok(reached(x, z), `${acts} at ${x}, ${z} is shut in`);
  assert.ok(reached(...at(1.5, -1.6)) && reached(...at(-3.8, -1.5)) && !reached(...at(-1.7, 0)), 'along the counter, not through it');
  // whoever serves gets to every seat, by the way of the game itself, and has room to hand the plate over
  const can = (x, z) => !ways.hit(x, z, 0.27), P = new Paths(can), way = (a, b) => { const j = P.search(a, b); let r; do r = j.next(); while (!r.done); return r.value ? r.value.reduce((n, p, i, l) => n + (i ? Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0) : Infinity; };
  const posts = town.scene.life.spots.filter(q => q.haunt === 'putin' && q.acts.includes('serve')), eat = town.scene.life.spots.filter(q => q.haunt === 'putin' && q.seat && q.acts.includes('eat')); assert.ok(posts.length > 8 && eat.length > 25);
  for (const q of eat) { const dish = servedAt(q, false), to = handing(q, dish, can, (x, z) => P.roomy(x, z), (x, z) => ways.inside(x, 1.5, z, 0.04, false)); assert.ok(to, `nobody can serve at ${q.x}, ${q.z}`); assert.ok(posts.every(p => way(p, { x: to[0], z: to[1] }) < 30), `too far round to ${q.x}, ${q.z}`); }
  const [a, b] = [at(-4.1, -1.62), at(2.05, -1.75)]; assert.ok(way({ x: a[0], z: a[1] }, { x: b[0], z: b[1] }) < 8, 'straight along the counter, not round by the garden');
  const boards = things.find(r => r[0] === 'signpost_beach')[5].text.split('|'); assert.ok(boards.length === 12 && boards.every(writable), 'every board can be written');
  assert.deepEqual(things.filter(r => r[0] in PUTIN_COVERS).length, 1); const [half, back, front, high] = PUTIN_COVERS.bar_roof; assert.ok(half > 5 && back < 0 && front > 0 && high > 1.95 && high < 2.4);
  const stage = { covers: [{ x: roof[1], z: roof[2], cos: c, sin: s, half, back, front, y: high }] }, under = (x, z) => Stage.prototype.under.call(stage, x, z), hall = (...a) => Stage.prototype.hall.call(stage, ...a);        // the camera stays with one under it
  assert.ok(under(...at(0, 0)) === high && under(...at(0, front + 0.2)) === Infinity && under(...at(half + 0.2, 0)) === Infinity);
  assert.ok(Math.abs(hall(...at(0, -1), -s, c) - (front + 1 - 0.4)) < 1e-6 && Math.abs(hall(...at(0, -1), c, s) - (half - 0.4)) < 1e-6 && hall(...at(0, front - 0.5), -s, c) === null && hall(...at(0, front + 1), -s, c) === null);
});

test('at put.in one sits where there is something to put a plate on, orders from its own card, and hears who is who', () => {
  const town = TOWNS.Biaung, house = town.stores[town.eats], { haunt } = town.places[town.eats], seats = town.scene.life.spots.filter(s => s.haunt === town.eats && s.seat), eat = seats.filter(s => s.acts.includes('eat'));
  assert.ok(eat.length > 25 && seats.every(s => Math.hypot(s.x - haunt.x, s.z - haunt.z) < haunt.r + 1.5), 'none of the stumps by the corn');
  for (const s of eat) assert.ok(s.top > 0.6 && s.top < 1.1 || s.board && Math.hypot(s.board[0] - s.x, s.board[1] - s.z) < 1.35 && s.board[2] < 0.75, JSON.stringify(s));
  seats.forEach((a, i) => seats.slice(i + 1).forEach(b => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.42, `two seats in one: ${JSON.stringify([a, b])}`))); assert.deepEqual([...new Set(eat.map(s => s.label || ''))].sort(), ['', 'Lean back in the blue chair', 'Pull up a chair', 'Sit down at the bar', 'Sit down at the boat']);
  const rest = seats.filter(s => s.rest); assert.ok(rest.length === 1 && rest[0].label === 'Lie down in the hammock' && !rest[0].acts.includes('eat') && !rest[0].board);
  const card = menuOf(house); assert.ok(card.length > 5 && card.every(id => SERVED[id] && GOODS[id] && tradable(id)) && card.some(id => DRINKS.includes(id)) && card.some(id => !DRINKS.includes(id)) && !card.includes('bir'));
  assert.ok(menuOf(TOWNS.Canggu.stores.warung).includes('nasi') && !menuOf(TOWNS.Canggu.stores.warung).includes('serundeng'), 'the warung keeps its own');

  // Arik names his people, once
  const { story, lives } = townsfolk([113, -110], { town: 'Biaung', sky: 'golden' }), said = []; story.toast = t => said.push(t); story.npc = id => town.npcs.find(n => n.id === id); assert.ok(lives.regulars.length === town.regulars.length);
  const arik = { ...story.npc('arik'), key: 'arik' }, folk = story.folk, elsa = lives.find('elsa'), seen = () => folk.named(folk.person({ ...elsa, key: 'elsa', x: elsa.b.x, z: elsa.b.z }));
  const c = folk.scene(arik); assert.ok(!story.bonds.known('elsa') || !story.bonds.of('elsa').met); folk.meet(c); assert.equal(said.length, 1); assert.match(said[0], /^Arik introduces Olin, Oka, Redo, Noé, Elsa, Tomas, Marijeanne, Pakde and Pak Mangku\.$/); assert.ok(story.bonds.of('elsa').met && story.bonds.of('noe').met); folk.meet(c); assert.equal(said.length, 1, 'once is enough');
});

test('what a town sets out along a line: in turn, a little uneven, the same each time; and what it has not is not there', () => {
  assert.deepEqual(stretch([[0, 0], [10, 0], [10, 10]], [5, 15]), [[5, 0], [10, 0], [10, 5]]); assert.deepEqual(stretch([[0, 0], [10, 0]]), [[0, 0], [10, 0]]);
  const rows = [{ what: ['kelapa', 'bench_sea'], along: 'path', span: [10, 90], every: 10, aside: [4, 6], loose: 0.5 }, { what: 'jukung_beached', along: [[0, 0], [0, 30]], every: 10, aside: [-3, -3], turn: 0.4, paint: ['#ffffff'], afloat: true }], out = setOut(rows, { path: [[0, 0], [100, 0]] });
  assert.deepEqual(out, setOut(rows, { path: [[0, 0], [100, 0]] }), 'the same town twice'); assert.equal(out.length, 11);
  const [walk, boats] = [out.slice(0, 8), out.slice(8)];
  assert.ok(walk.every((p, i) => (i % 2 ? p.model === 'bench_sea' : p.plant === ROWED.kelapa) && p.x > 10 && p.x < 90 && p.z >= 4 && p.z <= 6), 'to the right of a way east is the south');
  assert.ok(new Set(walk.map(p => (p.x % 10).toFixed(2))).size > 5, 'as if by hand'); assert.ok(boats.every(p => Math.abs(p.x - 3) < 1e-9 && p.afloat && p.accent === '#ffffff' && Math.abs(Math.sin(p.yaw - Math.PI - 0.4)) < 1e-9), 'to the left of a way south is the east, and a boat looks along its bow');
  assert.equal(setOut([{ ...rows[0], gaps: 1 }], { path: [[0, 0], [100, 0]] }).length, 0);
  const shade = new Float32Array(Array.from({ length: 400 }, (_, i) => [i * 3.1, 0, i % 7, 1, 0, 1, 0]).flat()), all = { shade, boards: shade, wall: shade }, left = thinned(all, { none: ['boards'], shade: 0.35 });
  assert.ok(!('boards' in left) && 'boards' in all && left.wall === shade && Math.abs(left.shade.length / shade.length - 0.35) < 0.08, 'a third of the parasols, and nobody else’s list is touched');
});

test('Sanur by the sea: boats on the sand and boats afloat, trees and lamps beside the promenade, and nothing on it', async () => {
  const { town, geo, coast } = await district('Sanur'), line = town.scene.lines.promenade, { pick } = geo, half = town.scene.promenade.wide / 2; assert.ok(coast.known && coast.reef > 0);
  const indoors = (x, z) => { for (let r = 0; r + 1 < pick.starts.length; r++) { let c = false; for (let k = pick.starts[r], e = pick.starts[r + 1], p = e - 1; k < e; p = k++) { const ax = pick.coords[k * 2], az = pick.coords[k * 2 + 1], bx = pick.coords[p * 2], bz = pick.coords[p * 2 + 1]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } if (c) return true; } return false; };
  const of = name => geo.rows.filter(p => p.model === name), boats = of('jukung_beached'), up = boats.filter(p => !p.afloat), out = boats.filter(p => p.afloat);
  assert.ok(up.length > 25 && out.length > 25 && of('lamp_path').length > 25 && of('bench_sea').length > 15 && of('groyne').length > 15, JSON.stringify(Object.groupBy(geo.rows, p => p.model), (k, v) => (Array.isArray(v) ? v.length : v)));
  for (const p of up) assert.ok(coast.off(p.x, p.z) < 0, `a beached boat is in the water at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`); for (const p of out) assert.ok(coast.off(p.x, p.z) > 3 && !coast.pier(p.x, p.z, 4), `a boat afloat is aground at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
  for (const p of geo.rows) if (!p.afloat && !p.over) assert.ok(beside(line, p.x, p.z)[1] > half + 0.2 && !indoors(p.x, p.z), `${p.model} on the promenade or indoors, at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
  const A = town.area; let near = 0; for (let i = 0; i < geo.trees.length; i += 7) { const [x, , z] = geo.trees.subarray(i, i + 3); if (x < A.minX || x > A.maxX || z < A.minZ || z > A.maxZ) continue; const [, d] = beside(line, x, z); if (d < 9) near++; assert.ok(d > half, `a trunk on the promenade at ${x.toFixed(1)}, ${z.toFixed(1)}: ${d.toFixed(2)} m from its middle`); }
  assert.ok(near > 200, `${near} trees along the promenade`); for (const name of ['boards', 'surfer', 'rider', 'jukung']) assert.ok(!geo.props[name], `${name} on this beach`);
  // on foot: from the promenade to the end of each groyne, the sea on either side; and the start is on dry land
  assert.ok(coast.dry(town.start.x, town.start.z)); for (const pier of town.coast.piers) for (let i = 1; i < pier.length; i++) { const [ax, az] = pier[i - 1], [bx, bz] = pier[i]; for (let u = 0; u <= 1; u += 0.02) assert.ok(coast.dry(ax + (bx - ax) * u, az + (bz - az) * u)); }
  const [ex, ez] = town.coast.piers[0].at(-1), [px, pz] = town.coast.piers[0].at(-2), l = Math.hypot(ex - px, ez - pz), n = [-(ez - pz) / l, (ex - px) / l]; for (const s of [-1, 1]) assert.ok(!coast.dry(ex + n[0] * 1.6 * s, ez + n[1] * 1.6 * s) && coast.pier(ex + n[0] * 1.6 * s, ez + n[1] * 1.6 * s, 2.6), 'one falls off its side');
  const { ways } = placed(town.scene); for (const s of town.scene.life.spots) { assert.ok(coast.dry(s.x, s.z), `someone would stand in the sea at ${s.x}, ${s.z} to ${s.acts[0]}`); if (!s.seat && !s.fixed) assert.equal(ways.hit(s.x, s.z, 0.25), null, `nobody can stand at ${s.x}, ${s.z} to ${s.acts[0]}`); }
  for (const [name, v] of Object.entries(town.vehicles)) if (TYPES[v[0]].boat) assert.ok(coast.off(v[1], v[2]) > 1 - coast.surf, `${name} is on dry land`); else assert.ok(coast.dry(v[1], v[2]), `${name} is in the water`);
});

test('along the promenade: they keep to their right, go round who stands there, stop for who speaks to them, and nobody appears close by', () => {
  const line = [[0, 0], [260, 0], [520, 60]], rung = [], story = { open: () => true, w: { ground: () => 0 }, sound: { play: n => rung.push(n) } }, still = [{ x: 128, z: 1.2 }, { x: 150, z: -1.4 }], you = [140, 0.9];
  const P = new Promenade(story, line, { wide: 4.6, bikes: [4, 4, 1], runners: [3, 4, 0] }, new Population(), seeded(8)), was = new Map(), dt = 1 / 30; let seen = 0, touched = 0, right = 0, stood = 0;
  assert.deepEqual(beside(line, 130, 3), [130, 3]);
  for (let k = 0; k < 240 / dt; k++) for (const p of P.step(dt, k * dt * 1000, you, 'golden', null, true, still)) {
    const o = was.get(p.key), side = p.kind === 'bike' ? p.wheel : p.at; seen++;
    if (o) assert.ok(Math.hypot(side.x - o[0], side.z - o[1]) < 0.4, 'someone leaps'); else if (k > 1) assert.ok(Math.hypot(side.x - you[0], side.z - you[1]) > 25, 'someone appears close by');
    was.set(p.key, [side.x, side.z]); assert.ok(Math.abs(p.side) < 2.3 && Number.isFinite(p.at.heading), 'off the paving'); right += p.side > 0; stood += p.v < 0.2;
    for (const s of [...still, { x: you[0], z: you[1] }]) if (Math.hypot(s.x - side.x, s.z - side.z) < 0.45) touched++;
  }
  assert.ok(seen / (240 / dt) > 5 && right / seen > 0.85 && stood / seen < 0.03 && touched / seen < 0.0003, `${(seen / 240 * dt).toFixed(1)} about, ${(right / seen * 100).toFixed(0)} % on their right, ${(stood / seen * 100).toFixed(1)} % standing, ${(touched / seen * 100).toFixed(2)} % touching`);
  assert.ok(P.props([140, 2, 5]).some(p => p.name === 'ride_wheel') && rung.every(n => n === 'ring'));
  const at = P.people.find(p => p.kind === 'run') || P.people[0], close = [at.at.x + 1, at.at.z + 1]; for (let k = 0; k < 90; k++) P.step(dt, 240000 + k * dt * 1000, close, 'golden', at.key, true, []);
  assert.ok(at.v < 0.1 && at.more.gaze && (at.kind === 'bike' || at.state === 'talk'), 'stops and looks at who speaks'); for (let k = 0; k < 120; k++) P.step(dt, 243000 + k * dt * 1000, close, 'golden', null, true, []); assert.ok(at.v > 1, 'and goes on');
  const evening = new Promenade(story, line, P.rules, new Population(), seeded(5)); evening.step(dt, 1000, you, 'evening'); assert.ok(evening.people.length <= 1); assert.equal(P.step(dt, 300000, [140, 400], 'golden').length, 0, 'nobody where nobody looks');
  // the way is shut from edge to edge: they stop before it and turn round, rather than wait there for ever
  const shut = new Promenade({ ...story, open: x => Math.abs(x - 170) > 1 }, line, P.rules, new Population(), seeded(3)), since = new Map(); let turned = 0;
  for (let k = 0; k < 120 / dt; k++) for (const p of shut.step(dt, k * dt * 1000, you, 'golden', null, true, [])) {
    const o = since.get(p.key) || { dir: p.dir, still: 0 }; o.still = p.v < 0.1 ? o.still + dt : 0; turned += o.dir !== p.dir; o.dir = p.dir; since.set(p.key, o);
    assert.ok(o.still < 8, `${p.key} stands before it for good`); assert.ok(Math.abs((p.kind === 'bike' ? p.wheel : p.at).x - 170) > 0.6, `${p.key} goes through it`);
  }
  assert.ok(turned > 0, 'nobody met it');
  assert.deepEqual(checkPromenade({ line: 'x', bikes: [1, 1, 1], runners: [1, 1, 1] }, {}).length, 1);
});

/// Sanur's fleet without a browser: its own coast, bare ground, `rupiah` in one's pocket.
class Fleet extends Drive { dash() {} watch() { this.around = []; } }
async function fleet({ rupiah = 100000, saved = null, at = [0, 0] } = {}) {
  const { town, coast } = fleet.of ||= await district('Sanur'), told = [], eco = wallet(rupiah);
  const s = { town, coast, s: { x: at[0], z: at[1], fleet: saved }, now: 0, heading: 0, cam: { yaw: 0 }, crowd: [], drunk: { b: 0 }, gone: new Set(), bazaar: { eco, ui() {} }, toast: t => told.push(t), close() {}, save() {}, solidAt: () => false, obstacles: { hit: () => null }, land: (x, z) => coast.dry(x, z), open: (x, z) => coast.dry(x, z),
    w: { traffic: null, ground: () => 0, sea: (x, z) => coast.off(x, z) > 0, bounds: { minX: -1100, maxX: 1200, minZ: -2100, maxZ: 0 } }, npc: () => null };
  return { d: new Fleet(s), s, eco, told, town };
}

test('for hire: the price is told, paid once and to the one who hires out; the save keeps it; without the money one stays on foot', async () => {
  const { town } = await fleet(), hired = Object.entries(town.vehicles).filter(([, v]) => v[5]?.hire); assert.ok(hired.length >= 5 && hired.some(([, v]) => v[0] === 'kayak'));
  for (const [id, [type, x, z, , , { hire, from }]] of hired) {
    const { d, s, eco, told } = await fleet({ rupiah: 200000, at: [x + 0.7, z] }), v = d.fleet.get(id), o = d.offer(); assert.equal(o?.fee, hire, id);
    d.board(v); assert.ok(eco.balance === 200000 - hire && d.riding === v && d.fee(v) === 0 && told.at(-1).includes(rp(hire)), id); const [kind, sum, who] = eco.s.log.at(-1); assert.ok(kind === 'ride' && sum === -hire && who === named(town, from), `${id}: ${who}`);
    d.riding = d.moment = null; d.board(v); assert.equal(eco.balance, 200000 - hire, 'paid twice');
    const kept = JSON.parse(JSON.stringify(d.dump())); assert.deepEqual(kept.paid, [id]); assert.equal((await fleet({ saved: kept })).d.fee(v), 0); assert.equal(s.s.fleet, null);
  }
  const [id] = hired[0], poor = await fleet({ rupiah: 1000 }); poor.d.board(poor.d.fleet.get(id)); assert.ok(!poor.d.riding && poor.eco.balance === 1000 && /You are Rp.* short/.test(poor.told[0]));
  const odd = await fleet({ saved: { on: null, at: {}, paid: ['scooter1', 'nothing', 7] } }); assert.equal(odd.d.paid.size, 0, 'only what is for hire'); assert.equal(odd.d.dump(), null); odd.d.paid.add(id); odd.d.reset(); assert.equal(odd.d.paid.size, 0);
});

test('a kayak: on the water, never up the beach nor through a groyne, at the pace of who paddles; its paddle is in their hands', async () => {
  const { d, s, town } = await fleet({ rupiah: 500000 }), v = [...d.fleet.values()].find(q => q.m.type === 'kayak'), { m } = v, [end] = town.coast.piers.map(p => p.at(-1)); d.riding = v;
  assert.ok(!d.solid(m.x, m.z) && d.solid(town.start.x, town.start.z) && d.solid(...end), 'water, a beach, rocks');
  const home = [m.x, m.z], input = { go: 1, turn: 0 }; let most = 0;
  for (const h of [0, 0.8, 1.6, 2.4, 3.2, 4, 4.8, 5.6]) { Object.assign(m, machine('kayak', ...home, h)); for (let k = 0; k < 30 * 40; k++) { advance(m, 1 / 30, input, d.env); most = Math.max(most, m.v); assert.ok(s.coast.off(m.x, m.z) > 0 && !s.coast.pier(m.x, m.z, 2), `heading ${h}: at ${m.x.toFixed(1)}, ${m.z.toFixed(1)}`); } }
  assert.ok(most > 2 && most <= TYPES.kayak.top + 0.01, `${most} m/s`); Object.assign(m, machine('kayak', ...home, 0));
  const drawn = () => d.props([home[0], 2, home[1]]).filter(p => /^kayak/.test(p.name) && Math.hypot(p.x - m.x, p.z - m.z) < 1).map(p => p.name); assert.deepEqual(drawn(), ['kayak_bare']); const r = d.rider?.() || d.pose?.(); if (r) assert.equal(r.hold, 'hold_paddle'); d.riding = null; assert.deepEqual(drawn(), ['kayak']);
});

test('nobody is somebody else in other clothes: the strangers of a town are adults, each their own, always the same', () => {
  const nation = /austral|americ|russian|chinese|japan|korea|french|german|english|indian|javanese|\bwhite |\bblack /i, kinds = new Set(), HEX = /^#[0-9a-f]{6}$/, apart = (a, b) => [Math.abs(a.tall - b.tall) > 0.012, Math.abs(a.shape.fat - b.shape.fat) > 0.15, Math.abs(a.shape.muscle - b.shape.muscle) > 0.15, a.body !== b.body, a.visitor !== b.visitor, a.hair !== b.hair, a.hairColor !== b.hairColor, a.skinHex !== b.skinHex, Math.abs(a.traits.age - b.traits.age) > 0.08, a.topKind !== b.topKind, a.top !== b.top, a.bottomKind !== b.bottomKind, a.bottom !== b.bottom, a.gear !== b.gear, a.manner.rest !== b.manner.rest].filter(Boolean).length;
  for (const k of KIN) { assert.ok(k.age[0] >= 21 && k.who.length === 2 && k.does.length > 1 && k.him.length && k.her.length, k.id); assert.ok(![...k.who, ...k.does.flat()].some(w => nation.test(w)), `${k.id}: people are what they do, not where they are from`); assert.ok(k.does.every(([, , like]) => SUBJECTS.includes(like)), k.id); }
  for (const town of Object.values(TOWNS)) {
    const { all } = new Population(town), again = new Population(town).all; assert.deepEqual(all, again); assert.equal(all.length, 50);
    for (const p of all) { kinds.add(p.kin); assert.ok(p.age >= 21 && p.age <= 80 && p.tone.tall >= 0.86 && p.tone.tall <= 1.09, `${p.id}: ${p.age}, ${p.tone.tall}`); assert.ok(['skinHex', 'hairColor', 'top', 'bottom', 'eyes', 'accent'].every(k => HEX.test(p.tone[k])), p.id); }
    let least = 99; for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) least = Math.min(least, apart(all[i].tone, all[j].tone)); assert.ok(least >= 5, `${town.id}: two people differ by ${least} things only`);
    const of = f => all.map(f).sort((a, b) => a - b), wide = l => l.at(-3) - l[2]; assert.ok(wide(of(p => p.tone.tall)) > 0.1 && wide(of(p => p.tone.shape.fat)) > 0.9 && wide(of(p => p.age)) > 25, `${town.id}: all of one height, one build or one age`);
    const women = all.filter(p => p.tone.body === 'woman').length; assert.ok(women >= 14 && women <= 36, `${town.id}: ${women} women of 50`);
    // those who live there and are known by name have a body of their own too
    const known = [...town.npcs.map(n => n.tone), ...townsfolk([0, 0], { town: town.id }).lives.regulars.map(r => r.npc.tone)]; assert.ok(known.every(t => t.shape && t.manner && t.traits !== null && t.tall > 0.8), town.id); assert.equal(new Set(known.map(t => [t.tall, t.slim, t.shape.fat, t.shape.muscle].join())).size, known.length, `${town.id}: two bodies alike`);
  }
  assert.equal(kinds.size, KIN.length, 'every kind of people is met somewhere');
  // in a street full of people, the one who comes is somebody who is not there yet; and one meets the same person again
  const folk = new Population(TOWNS.Canggu), about = new Set(); for (let seed = 0; seed < 30; seed++) { const p = folk.who(seed * 10 + 1, about); assert.ok(!about.has(p.id)); about.add(p.id); } assert.equal(folk.who(41), folk.who(41, new Set()));
  const row = (x, size) => [x, 0, 0, size, 1, 0, 0, 0].concat(Array(16).fill(0)).slice(0, FLOATS), crowd = new Crowd({}, () => true, folk), source = list => ({ lists: { [KINDS.indexOf('person')]: { near: { count: list.length, data: Float32Array.from(list.flat()) } } } });
  const many = Array.from({ length: 30 }, (_, i) => row(i * 2, 0.9 + i * 0.0037)); crowd.step(0, [30, 3], source(many)); crowd.step(50, [30, 3], source(many)); const first = crowd.strangers().map(p => p.who.id); assert.ok(first.length === 30 && new Set(first).size === 30, `${new Set(first).size} people in a crowd of ${first.length}`);
  for (let t = 1; t < 4; t++) crowd.step(t * 9000, [30, 3], source([])); crowd.step(40000, [30, 3], source(many.slice(0, 5))); assert.deepEqual(crowd.strangers().map(p => p.who.id), first.slice(0, 5));
  // they stand and walk in their own ways, and wear what they are at work in
  const [a, b] = folk.all.filter(p => p.tone.bottomKind !== 'sarong').slice(0, 2).map(p => p.tone), walk = t => posture('walk', t, 3, 1, 1, {}); assert.notDeepEqual(walk(a), walk(b)); for (const rest of RESTS) for (let t = 0; t < 60; t += 1.3) assert.ok(Object.values(posture('idle', { ...a, shape: { fat: 0 }, manner: { ...a.manner, rest, often: 0.7 } }, t, 0, 1, {})).every(Number.isFinite), rest);
  const w = folk.as(WARDROBE[4], 3); assert.ok(w === folk.as(WARDROBE[4], 7) && w !== folk.as(WARDROBE[4], 6) && w.tone.top === WARDROBE[4].tone.top && w.tone.gear === 'cap');
});

test('the shade at one’s feet lies on the ground as it slopes: its depth is worked out from the pixel alone', () => {
  const vp = [1.2, 0.1, 0.3, 0.29, 0, 1.7, -0.4, -0.39, -0.5, 0.2, -0.9, -0.88, 0.3, -2.1, 5.2, 5.6], to = (x, y, z) => { const c = [0, 1, 2, 3].map(r => vp[r] * x + vp[4 + r] * y + vp[8 + r] * z + vp[12 + r]); return c.slice(0, 3).map(v => v / c[3]); }, at = [1.2, 0.4, -0.7], [sx, sz] = [0.08, -0.05];
  const { lies, low, high } = lain(vp, ...at, sx, sz, 0.006, 0.045);
  for (const [u, v] of [[0, 0], [0.6, -0.4], [-1.1, 0.9]]) for (const [up, depth] of [[0.006, low], [0.045, high]]) {
    const [nx, ny, nz] = to(at[0] + u, at[1] + up + sx * u + sz * v, at[2] + v), d = depth[0] * nx + depth[1] * ny + depth[2], on = [0, 1, 2].map(r => lies[r] * nx + lies[3 + r] * ny + lies[6 + r]);
    assert.ok(Math.abs(d - nz) < 1e-9, `${d} for ${nz}`); if (up < 0.01) assert.ok(Math.abs(on[0] / on[2] - u) < 1e-9 && Math.abs(on[1] / on[2] - v) < 1e-9);
  }
});

test('people name a place by other words than its sign, are where they are said to be, and wear what is theirs', () => {
  for (const town of Object.values(TOWNS)) { const told = shown(town, 'talk'), names = Object.fromEntries(told.map(p => [p.id, p.called ? [p.name, ...p.called] : p.name])); for (const p of told) for (const word of p.called || []) assert.equal(understand(`Where is ${word}?`, {}, town.name, names).place, p.id, `${town.id}: ${word}`); }
  const { lives } = townsfolk([40, -1270], { town: 'Sanur', sky: 'golden' }), life = TOWNS.Sanur.scene.life, stall = life.haunts.warung, beach = life.haunts.plage; assert.ok(stall && beach);
  const p = lives.regulars[0]; Object.assign(p, { mode: 'do', act: 'idle', spot: null, talk: null }); Object.assign(p.b, { x: stall.x, z: stall.z }); assert.equal(lives.whereabouts(p).place, stall.name, 'at the stall, not on the beach it stands by');
  const inside = Object.values(life.haunts).filter(h => Math.hypot(h.x - p.b.x, h.z - p.b.z) < h.r); assert.ok(inside.every(h => h.r >= stall.r)); p.b.x += 5000; assert.equal(lives.whereabouts(p).place, null);
  for (const r of TOWNS.Sanur.regulars) if (r.wear) { const { npc } = lives.find(r.id), dress = [...WARDROBE, ...SPORTSWEAR].find(w => w.id === r.outfit).tone; assert.ok(!npc.dress && npc.tone.top === (r.wear.top || dress.top) && npc.tone.hairColor === (r.wear.hairColor || dress.hairColor), `${r.id}: a body of their own, in what their town's file says`); }
});

test('the people of Sanur live on their own through a dawn: they fish, stretch, pray, sell and talk', t => {
  let throws = seeded(23); t.mock.method(Math, 'random', () => throws()); const did = new Set();
  for (const at of [[60, -1280], [300, -1450]]) for (const more of [0, 6, 7]) { const { lives, live } = townsfolk(at, { town: 'Sanur', sky: 'golden', dice: seeded(at[0] + more) }); let twice = 0; live(150, () => { for (const p of lives.people) if (p.mode === 'do') did.add(p.act); const spots = lives.people.filter(p => p.mode === 'do' && p.spot).map(p => p.spot); twice += new Set(spots).size !== spots.length; }); assert.equal(twice, 0, 'two people on one spot'); }
  for (const act of ['fish', 'stretch', 'pray', 'sell', 'sea', 'chat']) assert.ok(did.has(act), `nobody was seen to ${act}, only ${[...did]}`);
});

test('an offering is laid before the shrine, whichever way it looks', () => {
  for (const yaw of [0, Math.PI / 2, -2.2]) { const laid = [], me = { story: { now: 0, toast() {}, s: {}, sound: {}, ui() {}, save() {} }, now: { at: { x: 10, z: 20, yaw } }, laid, s: { done: {} }, teacher: () => '', reward() {} }; try { Play.prototype.canang.call(me, FLOWERS.length); } catch (e) { if (!laid.length) throw e; } const { x, z } = laid[0], on = (x - 10) * Math.sin(yaw) - (z - 20) * Math.cos(yaw); assert.ok(on > 1 && on < 1.2, `${on.toFixed(2)} m ahead`); }
});

// ------------------------------------------------------------------------------ hands, and what one is in the middle of

/// One moment after another of `what`, 60 a second, until it is over: `at(s)` says what the stick does and what happens.
function lived(what, seconds, at = () => ({})) {
  const e = new Engagement(what, 0), me = { x: 0, z: 0, push: false, away: false }; let s = 0;
  for (; s < seconds && e.phase !== 'over'; s += 1 / 60) { Object.assign(me, at(s, e)); e.step(s, me); }
  return { e, s };
}

test('an interaction begins, goes on, counts once, and one is oneself again; given up, it says why and never counts', () => {
  const told = [], what = (more = {}) => { told.length = 0; return { kind: 'x', key: 'k', active: 1, begun: () => told.push('begun'), done: () => told.push('done'), undone: why => told.push(why), after: () => told.push('after'), ...more }; };
  const whole = lived(what(), 5); assert.deepEqual(whole.e.trail, ['start', 'active', 'completion', 'recovery', 'over']); assert.deepEqual(told, ['begun', 'done', 'after']); assert.ok(whole.s > 1.3 && whole.s < 1.6, `${whole.s}`);
  const there = { x: 0.5, z: 0 }; let gone = false;
  for (const [why, more, at] of [
    ['gone', { other: () => (gone ? null : there) }, s => { gone = s > 0.4; return {}; }], ['far', { other: () => there, reach: 2 }, s => ({ x: s > 0.4 ? 5 : 0 })], ['barred', { barred: () => gone }, s => { gone = s > 0.4; return {}; }],
    ['moved', { still: true }, s => ({ push: s > 0.4 })], ['late', { ready: () => false, start: 0.7 }, () => ({})], ['silence', { active: undefined, silence: 2 }, () => ({})]]) {
    gone = false; const { e, s } = lived(what(more), 9, at); assert.equal(e.why, why); assert.equal(e.phase, 'over', why); assert.ok(!told.includes('done') && told.filter(t => t === why).length === 1 && told.at(-1) === 'after', `${why}: ${told}`); assert.ok(s < 3, `${why} takes ${s} s`);
  }
  // what already counted is not undone by letting go; a stick that was already pushed says nothing, unless it leads elsewhere
  lived(what({ still: true, counts: 0.3 }), 5, s => ({ push: s > 0.5 })); assert.deepEqual(told, ['begun', 'done', 'after']);
  assert.equal(lived(what({ still: true }), 5, () => ({ push: true })).e.why, null); assert.equal(lived(what({ still: true }), 5, () => ({ push: true, away: true })).e.why, 'moved');
  assert.deepEqual(lived(what({ ready: () => false, late: 'go', start: 0.5 }), 5).e.trail, ['start', 'active', 'completion', 'recovery', 'over']);
});

test('whatever happens, in whatever order, nobody is left in the middle of something', () => {
  const dice = seeded(54), one = list => list[Math.floor(dice() * list.length)];
  for (let n = 0; n < 1500; n++) {
    const told = { begun: 0, done: 0, undone: 0, after: 0 }, set = { other: { x: dice(), z: dice() }, barred: false, ready: false }, quiet = 3;
    const what = { kind: one(['talk', 'reach']), key: n, start: 1 + dice() * 2, active: dice() < 0.7 ? dice() * 3 : undefined, silence: quiet, counts: dice() < 0.4 ? dice() * 2 : undefined, still: dice() < 0.5, late: one(['go', 'stop']), ready: dice() < 0.6 ? () => set.ready : undefined,
      other: dice() < 0.6 ? () => set.other : undefined, barred: () => set.barred, begun: () => { told.begun++; if (dice() < 0.05) throw new Error('told'); }, done: () => { told.done++; }, undone: () => { told.undone++; }, after: () => { told.after++; } };
    const E = new Engaged(), first = E.begin(what, 0), me = { x: 0, z: 0, push: false, away: false }; let s = 0, last = 0; const error = console.error; console.error = () => {};
    for (; s < 30 && E.now; s += 1 / 30) {
      if (s < 6 && dice() < 0.06) { last = s; const w = one(['push', 'loose', 'gone', 'bar', 'free', 'ready', 'go', 'touch', 'finish', 'drop']); if (w === 'push') Object.assign(me, { push: true, away: dice() < 0.5 }); else if (w === 'loose') me.push = false; else if (w === 'gone') set.other = null; else if (w === 'bar') set.barred = true; else if (w === 'free') set.barred = false; else if (w === 'ready') set.ready = true; else if (w === 'go') me.x += 2; else if (w === 'touch') first.touch(s); else if (w === 'finish') E.finish(what.kind, s); else E.drop('other', s); }
      E.step(s, me);
    }
    console.error = error; assert.equal(first.phase, 'over', `${n}: ${first.trail}`); assert.ok(s < last + 3 + quiet + 3 + 1, `${n}: over ${s - last} s after the last thing that happened`);
    for (let i = 1; i < first.trail.length; i++) assert.ok(NEXT[first.trail[i - 1]].includes(first.trail[i]), `${first.trail}`); assert.ok(told.done + told.undone === 1 && told.after === 1 && told.begun <= 1, `${n}: ${JSON.stringify(told)} ${first.trail}`);
  }
});

test('one thing at a time: a new one gives up the last; what was just given up does not begin again by itself; a hold without a way out lets go', () => {
  const E = new Engaged(), why = [], what = key => ({ kind: 'reach', key, active: 5, still: true, undone: w => why.push(key + ' ' + w) }), me = { x: 0, z: 0, push: false };
  E.begin(what('a'), 0); E.step(0.1, me); assert.ok(E.is('reach') && E.still); E.begin(what('b'), 0.2); assert.deepEqual(why, ['a other']); assert.equal(E.begin(what('a'), 0.3), null, 'a was given up a moment ago'); assert.ok(E.now.what.key === 'b');
  for (let s = 0.3; s < 0.7; s += 0.05) E.step(s, { ...me, push: s > 0.35 }); assert.deepEqual(why, ['a other', 'b moved']); assert.ok(!E.still, 'one may walk while straightening up'); for (let s = 0.7; s < 1.4; s += 0.05) E.step(s, me); assert.equal(E.now, null);
  assert.ok(E.shuns('b', 2) && !E.shuns('b', 5)); assert.ok(E.begin(what('b'), 5)); E.reset(); assert.ok(!E.now && !E.shuns('b', 2));
  let freed = 0; const dog = new Watchdog(() => freed++, 2); for (let k = 0; k < 100; k++) dog.step(0.05, true, true); assert.equal(freed, 0, 'there is a button'); for (let k = 0; k < 100; k++) dog.step(0.05, true, false); assert.equal(freed, 2, 'and again as long as nothing comes of it'); dog.step(0.05, false, false); assert.equal(dog.t, 0);
});

/// What `work` reads of the site comes from the folder.
async function offline(work) {
  const kept = globalThis.fetch;
  globalThis.fetch = async url => { const b = fs.readFileSync(url); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length), json: async () => JSON.parse(b) }; };
  try { return await work(); } finally { globalThis.fetch = kept; }
}
/// Two of the heroes as they are cut and sewn, and what is needed to pose them.
const bodies = () => (bodies.of ||= offline(() => Promise.all(['komang', 'lea'].map(async id => { const look = Crew.prototype.lookOf('you', outfit({ who: id, style: 'nomade' })), { meta } = await measure(look, false); return { id, look, k: look.slim || 1, tall: look.tall || 1, meta, j: meta.hand }; }))));
/// One of them through a whole action: `actor` is what the crew is told; `each` gets every moment.
function acted(q, actor, seconds, each, fps = 30) {
  const own = new Hands(), size = q.tall;
  for (let i = 0; i <= seconds * fps; i++) {
    const s = i / fps, a = { x: 0, z: 0, heading: 0, t: s + 3, phase: s, ...actor }, want = posture(a.state, q.look, a.t, a.phase, 1, a); if (a.sits) seatedLegs(want, a.sits.h / size, 1); if (a.sits?.back) want.lean = (want.lean || 0) - a.sits.back * (1 - (want.up || 0));
    const { bones, sole } = skeleton(want, 0, q.k), root = [-size, 0, 0, 0, 0, size, 0, 0, 0, 0, -size, 0, 0, a.sits ? a.sits.h - 0.86 * size : -sole * size, 0, 1], inside = ([x, y, z]) => [-x / size, (y - root[13]) / size, -z / size];
    const c = { a, state: a.state, s, t: a.t, want, bones, j: q.j, mouth: q.meta.mouth, eyes: [0, q.meta.eyes[0][1], q.meta.eyes[0][2]], k: q.k, size, floor: sole, now: s, inside, level: h => (h - root[13]) / size, then: t => { const { bones: [, chest], sole: floor } = skeleton(posture(a.state, q.look, a.t, t, 1, a), 0, q.k); return { chest, floor }; } };
    own.pose(c); const of = side => handOf(bones[side > 0 ? 4 : 6], side, side > 0 ? want.wl : want.wr, side > 0 ? want.hl : want.hr, own.grip[side > 0 ? 15 : 31]), out = p => placedAt(root, p);
    each({ s, own, bones, size, things: own.where(c, root) || [], lips: out(placedAt(bones[2], q.meta.mouth)), palm: side => out(inHand(of(side), side, [side * q.j.palm, 0.745, q.j.middle])), tips: side => q.j.tips.map((p, f) => { const u = curled(p, f + 1, q.j, own.grip.subarray(side > 0 ? 0 : 16, side > 0 ? 16 : 32)); return out(inHand(of(side), side, [side * u[0], u[1], u[2]])); }) });
  }
}
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/// How near the skin of a thing that is held comes to a point.
const SKINS_OF = new Map(), skinOf = name => { if (!SKINS_OF.has(name)) { const make = { ...HELD_PROPS, ...QUEST_PROPS, ...TOWN_PROPS }[name]; SKINS_OF.set(name, /^(cup|food)_/.test(name) ? ware(name) : make ? make() : decodeModel(new Uint8Array(fs.readFileSync(path.join(WEB, `assets/models/${name}.glb`))).buffer)); } return SKINS_OF.get(name); };
function onto(p, a, b, c) {                                        // the point of a triangle nearest to p
  const d = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], less = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]], ab = less(b, a), ac = less(c, a), at = (u, v) => a.map((x, i) => x + ab[i] * u + ac[i] * v), edge = (o, e) => Math.max(0, Math.min(1, d(less(p, o), e) / (d(e, e) || 1)));
  const ap = less(p, a), aa = d(ab, ab), bb = d(ac, ac), m = d(ab, ac), u = d(ap, ab), v = d(ap, ac), w = aa * bb - m * m, s = (bb * u - m * v) / w, t = (aa * v - m * u) / w; if (w > 1e-14 && s >= 0 && t >= 0 && s + t <= 1) return at(s, t);
  const f = edge(b, less(c, b)); return [at(edge(a, ab), 0), at(0, edge(a, ac)), at(1 - f, f)].sort((x, y) => apart(x, p) - apart(y, p))[0];
}
function nearest(t, to) {
  const { position: P, index: I } = skinOf(t.name), k = t.scale ?? 1, v = to.map((x, i) => x - t.at[i]), p = [t.X, t.Y, t.Z].map(A => (A[0] * v[0] + A[1] * v[1] + A[2] * v[2]) / k), at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; let d = Infinity;
  for (let i = 0; i < I.length; i += 3) d = Math.min(d, apart(p, onto(p, at(I[i]), at(I[i + 1]), at(I[i + 2]))) * k); return d;
}

test('an arm reaches: the hand is where it was asked to be, no bone longer or shorter, no elbow through the trunk', async () => {
  const dice = seeded(9), long = (m, a, b) => apart(placedAt(m, a), placedAt(m, b));
  for (const q of await bodies()) for (let n = 0; n < 400; n++) {
    const { bones } = skeleton(posture('idle', q.look, n, 0, 1), 0, q.k), side = n % 2 ? 1 : -1, W = placedAt(bones[1], [side * (0.02 + 0.3 * dice()), 1 + 0.4 * dice(), 0.2 + 0.22 * dice()]), Q = palmed([side * -0.3, 0.2 * dice(), 1], [-side, 0, 0], side), r = reach(bones[1], side, q.k, W, Q);
    assert.ok(apart(r.W, W) < 1e-6 && r.short === 0, `${q.id} ${W}`); assert.ok(apart(placedAt(r.fore, [side * 0.212, 0.845, 0.026]), W) < 0.002, 'the wrist is at the end of the forearm');
    const up = [side * 0.19 * q.k, 1.38, 0], el = [side * (0.19 * q.k + 0.022), 1.11, 0]; assert.ok(Math.abs(long(r.upper, up, el) - apart(up, el)) < 1e-6); assert.ok(apart(placedAt(r.upper, el), placedAt(r.fore, el)) < 1e-6, 'one elbow'); const e = placedAt(bones[1], [0, 0, 0]); assert.ok(side * (r.E[0] - e[0]) > 0.02, `${q.id}: elbow at ${r.E}`);
  }
  const [q] = await bodies(), { bones } = skeleton(posture('idle', q.look, 0, 0, 1), 0, q.k); assert.ok(reach(bones[1], 1, q.k, [2, 1, 2], palmed([0, 0, 1], [-1, 0, 0], 1)).short > 1, 'what is out of reach is said to be');
});

test('a drink comes to the lips and food too, whatever it is in; it never leaves the hand on the way', async () => {
  const sits = { h: 0.465, f: 1 }, low = { h: 0.28, f: 1, back: 0.4 }, at = (name, x, y, z, left) => ({ name, x, y, z, left, yaw: laid(name, 0, left) });
  for (const q of await bodies()) for (const [actor, long] of [[{ state: 'drink', hold: 'hold_glass', bag: true }, 3.6], [{ state: 'drink', hold: 'hold_bottle', bag: true }, 3.6], [{ state: 'drink', hold: 'cup_kopi', sits, cup: at('cup_kopi', 0.24, 0.745, -0.5) }, 3.6], [{ state: 'drink', hold: 'cup_jeruk', sits, cup: at('cup_jeruk', -0.24, 0.745, -0.5, true) }, 3.6], [{ state: 'drink', hold: 'cup_kopi', sits: low, cup: at('cup_kopi', 0.52, 0.5, -0.33) }, 3.6]]) {
    let least = 1, was = null, jumps = 0; const side = actor.cup?.left ? 1 : -1;
    acted(q, actor, long, m => { const t = m.things.find(t => t.X && !/_under/.test(t.name)); if (!t) { was = null; return; } least = Math.min(least, nearest(t, m.lips)); const held = apart(t.at, m.palm(side)); if (was !== null && t.scale > 0.98) jumps = Math.max(jumps, Math.abs(held - was)); was = t.scale > 0.98 ? held : null; });
    assert.ok(least < 0.016, `${q.id}, ${actor.hold}: ${(least * 100).toFixed(1)} cm from the lips`); assert.ok(jumps < 0.012, `${q.id}, ${actor.hold}: moves ${(jumps * 100).toFixed(1)} cm in the hand`);
  }
  for (const q of await bodies()) for (const actor of [{ state: 'eat', hold: 'hold_plate' }, { state: 'dine', sits, dish: { x: 0.02, y: 0.745, z: -0.43 } }]) { let least = 1; acted(q, actor, 3.4, m => { least = Math.min(least, ...m.tips(-1).map(p => apart(p, m.lips))); }); assert.ok(least < 0.022, `${q.id}, ${actor.state}: fingers ${(least * 100).toFixed(1)} cm from the lips`); }
});

test('a dish from the low table beside a reclined chair is brought before one as a plate, level, and put back', async () => {
  for (const q of await bodies()) for (const left of [false, true]) {
    const plate = { name: 'food_nasi', x: left ? -0.59 : 0.59, y: 0.5, z: -0.07, yaw: 0, left, wide: [0.15, 0.012] }; let before = 9, tilt = 1, last = null, first = null;
    acted(q, { state: 'eat', hold: 'food_nasi', sits: { h: 0.28, f: 1, back: 0.4 }, plate }, 5.2, m => { const t = m.things.find(t => t.name === 'food_nasi'); assert.ok(t, `${m.s.toFixed(2)} s: where is it?`); first ||= t.at; last = t.at; if (t.Y) tilt = Math.min(tilt, t.Y[1]); before = Math.min(before, Math.hypot(t.at[0], t.at[2] + 0.3)); assert.ok(t.at[1] < m.lips[1] - 0.25, 'not at the face'); });
    assert.ok(before < 0.2, `${q.id}: ${before}`); assert.ok(tilt > 0.9, `${q.id}: tips over, ${tilt}`); assert.ok(apart(first, [plate.x, plate.y, plate.z]) < 0.005 && apart(last, [plate.x, plate.y, plate.z]) < 0.03, `${q.id}: ${last}`);
  }
});

test('what is picked up is where the hands are when it leaves the ground, and does not leap', async () => {
  const { 'parcel': parcel } = FINDS; assert.ok(parcel.two && parcel.light);
  for (const q of await bodies()) for (const [name, yaw] of [['parcel', 0], ['canang', 0], ['driftwood', 0], ['cable', 0.4], ['basket', 0], ['basket', 1.2]]) {
    const w = FINDS[name], at = { name, x: 0, y: 0, z: -w.gap, yaw }; let was = null, far = 0, high = 0, left = null, seen = 0;
    acted(q, { state: 'take', low: w.up, at }, 1.85, m => {
      const all = m.things.filter(t => t.name === name); assert.ok(all.length <= 1, `${name} twice at ${m.s}`); const [t] = all; if (!t) return; seen++;
      if (was && t.scale > 0.9) far = Math.max(far, apart(t.at, was)); if (t.at[1] > 0.04 && left === null) left = Math.min(...(w.two ? [1, -1] : [-1]).map(side => nearest(t.X ? t : { ...t, X: [Math.cos(yaw), 0, Math.sin(yaw)], Y: [0, 1, 0], Z: [-Math.sin(yaw), 0, Math.cos(yaw)] }, m.palm(side)))); high = Math.max(high, t.at[1]); was = t.at;
    });
    assert.ok(seen > 30 && high > 0.25, `${name} is lifted: ${high}`); assert.ok(left !== null && left < 0.07, `${q.id}, ${name}: the palm is ${(left * 100).toFixed(1)} cm away`); assert.ok(far < 0.13, `${q.id}, ${name}: ${(far * 100).toFixed(1)} cm in a thirtieth of a second`);
  }
});

test('knees and elbows fold where the bones turn, a shoulder without a step', async () => {
  for (const [y, child, parent] of [[0.5, 8, 7], [1.11, 4, 3]]) {
    const h = await offline(() => loadHuman('man-asian')), n = h.bone.length; let below = 0, above = 0, half = [];
    for (let i = 0; i < n; i++) { const b = h.bone[i], o = h.other[i], w = h.weight[i] / 255; if (!(b === child && o === parent || b === parent && o === child)) continue; const share = b === child ? 1 - w : w, d = h.pos[i * 3 + 1] / 1e4 - y; if (share > 0.4 && share < 0.6) half.push(d); if (d > 0.09) above = Math.max(above, share); if (d < -0.09) below = Math.max(below, 1 - share); }
    assert.ok(half.length > 3 && Math.abs(half.reduce((a, b) => a + b, 0) / half.length) < 0.012, `at ${y}: ${half.length} points, ${half.reduce((a, b) => a + b, 0) / half.length}`); assert.ok(above < 0.05 && below < 0.05, `at ${y}: ${above}, ${below}`);
  }
});

/// The story as pickup.js sees it: bare ground, one errand, whoever is there.
function errand(step, { crowd = [], open = () => true } = {}) {
  const s = { s: { x: 0, z: 0, step: 0 }, heading: 0, speed: 0, now: 0, crowd, engaged: new Engaged(), stage: { ready: true, layer: new Map([[step.prop, 1]]) }, w: { ground: () => 0 }, coast: { seaward: () => 0 }, quest: () => ({ id: 'q', steps: [step] }), open, moving: false, told: [], advance() { this.told.push('advance'); }, act(state, hold, more) { this.told.push(state); this.acting = { state, hold, since: this.now, ...more }; }, lives: null };
  const p = s.pickup = new Pickup(s); s.go = (seconds, push = null) => { for (let k = 0; k < seconds * 60; k++) {
    s.now += 1000 / 60; const lead = p.lead(), t = s.now / 1000; s.engaged.step(t, { x: s.s.x, z: s.s.z, push: !!push, away: push ? p.away(push) : false }); const go = lead || (push && !s.engaged.still ? push : null); s.moving = !!go && go.mag > 0.05;
    if (go) { s.speed = 1.4 * go.mag; s.s.x += go.dx * s.speed / 60; s.s.z += go.dz * s.speed / 60; if (go.course !== undefined) s.heading += Math.atan2(Math.sin(go.course - s.heading), Math.cos(go.course - s.heading)) * 0.2; } else s.speed = 0;
    const d = Math.hypot(s.s.x - step.target.x, s.s.z - step.target.z); if (!s.told.includes('advance') && d < 2.5) p.reach(step, d, 1 / 60); p.step(); if (s.acting && t - s.acting.since / 1000 > 2) s.acting = null; } }; return s;
}

test('an errand: one steps up to the thing, it counts when the hand is on it, letting go undoes it, and it can be done again', () => {
  const step = { type: 'goto', prop: 'parcel', target: { x: 1.2, z: 0 } }, s = errand(step); s.go(6); assert.deepEqual(s.told, ['take', 'advance']); const d = Math.hypot(s.s.x - 1.2, s.s.z); assert.ok(Math.abs(d - FINDS.parcel.gap) < 0.1, `${d}`); assert.ok(Math.abs(Math.atan2(Math.sin(s.heading - Math.atan2(1.2 - s.s.x, s.s.z)), Math.cos(s.heading - Math.atan2(1.2 - s.s.x, s.s.z)))) < 0.3, 'turned to it'); assert.ok(!s.engaged.now, 'and free again');
  const back = errand(step); for (let k = 0; k < 400 && !back.told.includes('take'); k++) back.go(1 / 60); assert.ok(back.engaged.is('reach')); back.go(0.4, { dx: -1, dz: 0, mag: 1 }); assert.deepEqual(back.told, ['take'], 'given up before the hand was on it'); assert.ok(!back.engaged.still && !back.acting); back.go(4, { dx: -1, dz: 0, mag: 1 }); assert.ok(back.s.x < -2, 'one walks away');
  Object.assign(back.s, { x: 0.3, z: 0 }); back.go(8); assert.deepEqual(back.told, ['take', 'take', 'advance']);
  // whoever it is for goes away while one steps up to them; nobody there: it is put down for them
  const to = { id: 'gede', x: 1.6, z: 0 }, give = { ...step, do: 'give', to: 'gede' }, lost = errand(give, { crowd: [to] }); lost.go(0.7); assert.ok(lost.engaged.is('reach')); lost.crowd.length = 0; lost.go(0.6); assert.ok(!lost.engaged.is('reach') && !lost.told.includes('advance')); lost.go(12); assert.deepEqual(lost.told, ['put', 'advance']);
  assert.deepEqual((() => { const g = errand(give, { crowd: [{ ...to }] }); g.go(7); return g.told; })(), ['hand', 'advance']);
  // whoever gave it still has their last words on screen: one listens where they were said, and gets to work once one has walked on
  const told = errand(step); Object.assign(told, { talking: { id: 'ketut' }, saidAt: [0, 0] }); told.go(5); assert.deepEqual(told.told, []); told.saidAt = [-1.5, 0]; told.go(6); assert.deepEqual(told.told, ['take', 'advance']);
  // no way up to it: it simply counts, as it always did
  const shut = errand(step, { open: (x, z) => Math.hypot(x - 1.2, z) > 1 }); assert.equal(shut.pickup.reach(step, 1.2, 1), false); assert.ok(!shut.engaged.now);
});

test('a boat to push: one gets to its stern from anywhere beside it, past a palm that grows along the outrigger', () => {
  const step = { type: 'goto', prop: 'jukung', do: 'push', yaw: 0, target: { x: 0, z: 0 } }, palm = [2.45, -0.6];
  for (const [x, z] of [[0.2, -2], [1.5, -2], [-1.5, 0], [1.5, 1.5], [2.45, -2.2], [0, -4.4], [3.4, 0], [-3.4, 1]]) for (const grown of [false, true]) {
    const s = errand(step, { open: (px, pz) => !grown || Math.hypot(px - palm[0], pz - palm[1]) > 0.55 }), free = s.open; let hit = 0; Object.assign(s.s, { x, z });
    for (let k = 0; k < 60 * 16 && !s.told.length; k++) { s.go(1 / 60); if (!s.told.length) s.pickup.reach(step, 1, 1 / 60); if (!free(s.s.x, s.s.z)) hit++; }
    assert.equal(s.told[0], 'heave', `from ${x}, ${z}${grown ? ', with the palm' : ''}: ${s.told} at ${s.s.x.toFixed(1)}, ${s.s.z.toFixed(1)}`); assert.equal(hit, 0, `from ${x}, ${z}: through the palm`);
  }
});

test('no class says the same thing twice: the later one would quietly take the place of the first', () => {
  for (const file of fs.readdirSync(new URL('../web/island/js/', import.meta.url)).filter(f => f.endsWith('.js'))) {
    let own = null, name = '';
    for (const line of fs.readFileSync(new URL('../web/island/js/' + file, import.meta.url), 'utf8').split('\n')) {
      const starts = /^(?:export )?(?:default )?class (\w+)/.exec(line); if (starts) { own = new Set(); name = starts[1]; continue; } if (/^}/.test(line)) own = null;
      const m = own && /^  (static |async |get |set |\*)*([\w$#]+)\(.*\) \{/.exec(line); if (!m) continue; const key = (/^  (?:static )?(get|set) /.exec(line)?.[1] || '') + ' ' + m[2];
      assert.ok(!own.has(key), `${file}: ${name}.${m[2]} is written twice`); own.add(key);
    }
  }
});

test('every errand asks for something hands know how to do, with a thing they know how to hold', () => {      // three are still drawn flat, and simply count: a flute, a frame, a torch
  for (const town of Object.values(TOWNS)) for (const q of town.quests) for (const st of q.steps) { if (st.do) assert.ok(st.do in HANDWORK, `${town.name}, ${q.id}: ${st.do}`); if (st.type === 'goto' && st.prop && HANDWORK[st.do || 'take'] && !FINDS[st.prop] && !['flute', 'frame', 'torch'].includes(st.prop)) assert.fail(`${town.name}, ${q.id}: no hand knows a ${st.prop}`); if (st.do === 'give') assert.ok(st.to in everyone(town), `${q.id}: given to nobody`); }
  for (const [name, w] of Object.entries(FINDS)) { assert.ok({ ...QUEST_PROPS, ...TOWN_PROPS, ...SEA_PROPS, ...HELD_PROPS }[name] || name === 'canang' || name === 'offering' || name === 'jukung' || BOAT_PROPS[name], `${name} has no shape`); assert.ok(w.up > 0 && w.gap > 0.3, name); }
});

test('one is found again where one left off, in a yard too, as long as its wall can be climbed', () => {
  const yard = (top, climb = true) => { const me = { s: { x: 0, z: 0 }, obstacles: { pass: false, hit: (x, z, room, from, over) => { const d = Math.max(Math.abs(x), Math.abs(z)); return d > 5.5 && d < 6.5 && top > over ? { y: 0, top, climb } : null; } }, w: { ground: () => 0 }, girth: 0.3, roomy: () => true, open(x, z) { return !this.obstacles.hit(x, z, 0.3, null, -Infinity); } }; me.roam = Object.assign(Object.create(Roam.prototype), { story: me, may: () => true }); Object.defineProperty(me.roam, 'feet', { value: 0 }); for (const f of ['stays', 'roams', 'reaches']) me[f] = Story.prototype[f]; return me; };
  assert.ok(!yard(1.6).roams(0, 0), 'no gate in it'); assert.ok(yard(1.6).stays(0, 0), 'a garden wall'); assert.ok(!yard(3).stays(0, 0), 'too high to get over'); assert.ok(!yard(1.6, false).stays(0, 0), 'nothing one may climb'); assert.ok(!yard(1.6).stays(6, 0), 'inside the wall itself'); assert.ok(yard(0.2).stays(0, 0)); const me = yard(1.6); me.stays(0, 0); assert.equal(me.obstacles.pass, false, 'the gates are shut again');
});

test('one may always step away from somebody, never into them; walled in, one is let out', () => {
  const n = { x: 0, z: 0 }, story = { s: { x: 0.8, z: 0 }, crowd: [n], open: () => true, roam: AFOOT }, free = (x, z) => Story.prototype.free.call(story, x, z);
  assert.ok(free(0.75, 0), 'near, as one passes in a street'); story.s.x = 0.4; assert.ok(free(0.43, 0) && free(0.4, 0.05), 'away, and round'); assert.ok(!free(0.36, 0)); story.s.x = 2; assert.ok(free(1.9, 0) && !free(CORE - 0.02, 0));
  // a nook half a metre wide with somebody standing in the way out of it
  const wall = (x, z) => Math.abs(z) > 0.3 && Math.abs(x) < 3 || x > 1.4 && x < 3 && Math.abs(z) < 4, me = { s: { x: 0.95, z: 0 }, crowd: [n], heading: 0, phase: 0, playerTone: {}, stuck: 2, open: (x, z) => !wall(x, z), roam: { ...AFOOT, passes: (x, z) => !wall(x, z) }, roams: x => x < -1 || x > 3, wayOut: () => assert.fail('no need to be carried off') };
  for (const f of ['free', 'leads', 'squeeze']) me[f] = Story.prototype[f]; assert.ok(!me.leads(0.95, 0) && me.leads(-3.4, 0)); let k = 0; for (me.squeeze(1 / 60); me.exit && k < 600; k++) me.squeeze(1 / 60); assert.ok(k > 10 && k < 400 && me.leads(me.s.x, me.s.z) && !wall(me.s.x, me.s.z), `${k}: ${me.s.x}, ${me.s.z}`);
  const open = { ...me, open: () => true, roam: AFOOT, crowd: [], stuck: 2, exit: null, s: { x: 0, z: 0 } }; open.squeeze(1 / 60); assert.ok(open.s.x === 0 && open.stuck < 1, 'against a wall there is another way: nothing moves one');
});

test('the traffic stops for whoever stands in its way on foot, lets one know, and goes on', async () => {
  const { Traffic } = await import('../web/island/js/traffic.js'), kind = k => KINDS.indexOf(k), line = [[0, 0], [300, 0]], T = Object.create(Traffic.prototype);
  for (const [k, v, off] of [['car', 7, 0.6], ['scooter', 8, 0.2], ['bus', 6, 1], ['scooter', 8, 3]]) {
    const path = { points: line, at: [0, 300], length: 300, kind: 4 }, item = { kind: kind(k), path, s: 100, dir: 1, seg: 1, speed: v, cruise: v, px: 100, pz: 0, hx: 1, hz: 0 }; Object.assign(T, { items: [item], touched: [], time: 0, walker: { x: 130, z: off }, calls: false });
    const run = s => { for (let i = 0; i < s * 60; i++) { T.time += 1 / 60; T.drive(1 / 60); item.s += item.speed / 60; item.px = item.s; } }; run(12);
    if (off > 2) { assert.ok(item.speed === v && item.s > 190, 'one on the pavement stops nobody'); continue; }
    const nose = item.s + { car: 2.25, scooter: 0.9, bus: 5.4 }[k]; assert.ok(item.speed < 0.1 && nose < 129.3 && nose > 126.5, `${k}: ${item.speed.toFixed(2)} m/s, ${(130 - nose).toFixed(2)} m away`); assert.ok(T.calls, `${k}: a horn`); T.walker = null; run(6); assert.ok(item.speed > v - 0.5 && item.s > 135);
  }
});

// ---------------------------------------------------------------------------------- shocks on the road (js/impact.js, falls.js, priority.js, accident.js)

const { FALL, FRAIL, MASS, REST, box, closing, fallsClear, fallsTo, lasts: downFor, meet, pall, sweep, thrown, touch, weigh } = await import('../web/island/js/impact.js'), { fallen, grounded, stumble } = await import('../web/island/js/falls.js');

test('two things on the road touch where their real outlines do, and one is told which way is out', () => {
  const car = box(0, 0, 0, [2.25, 0.92], 8), at = (x, z, h = 0) => meet(box(x, z, h, [0.89, 0.36]), car);          // it looks north, along -z
  assert.ok(!at(1.35, 0) && at(1.2, 0) && !at(0, -3.2) && at(0, -3.1), 'beside it and before its nose');
  assert.ok(at(1.2, 0).nx > 0.99 && Math.abs(at(1.2, 0).deep - 0.08) < 1e-6); assert.ok(at(0, -3.1).nz < -0.99);
  assert.ok(!at(1.807, 0, Math.PI / 4) && at(1.807, 0, Math.PI / 2), 'turned, it reaches further'); const both = meet(car, box(1.2, 0, 0, [0.89, 0.36])); assert.ok(both.nx < -0.99, 'the other way for the other');
  assert.ok(!touch(car, 1.3, 0, 0.32) && touch(car, 1.2, 0, 0.32).nx > 0.99); const corner = touch(car, 1.1, -2.4, 0.32); assert.ok(corner.nx > 0.5 && corner.nz < -0.5, 'round a corner'); const inside = touch(car, 0.5, 0, 0.32); assert.ok(inside.nx > 0.99 && Math.abs(inside.deep - 0.74) < 1e-6);
  const fast = box(0, 0, 0, [0.89, 0.36], 20); assert.ok(!touch(fast, 0, -4, 0.32) && !touch({ ...fast, z: -8 }, 0, -4, 0.32)); const hit = sweep(fast, 0, -4, 0.32, 0, 0, 0.4); assert.ok(hit && Math.abs(hit.t - (4 - 0.89 - 0.32) / 20) < 0.01, 'nobody is jumped over between two pictures'); assert.equal(sweep(fast, 2, -4, 0.32, 0, 0, 0.4), null);
});

test('how hard a shock is: by the speed they close in at, the way they touch and what each weighs', () => {
  assert.equal(closing(0, -8, 0, 0, 0, -1), 8); assert.equal(closing(0, -8, 0, -8, 0, -1), 0, 'running along with it'); assert.equal(closing(0, -8, 0, 4, 0, -1), 12, 'towards it'); assert.equal(closing(0, -8, 0, 0, 1, 0), 0, 'brushed past'); assert.equal(closing(0, 8, 0, 0, 0, -1), 0, 'it goes away');
  for (const who of ['foot', 'two', 'car']) { let last = { level: 0, hurt: 0, shock: 0 }; for (let v = 0; v < 40; v += 0.25) { const now = weigh(who, v, MASS[{ foot: 'foot', two: 'scooter', car: 'car' }[who]], MASS.wall); assert.ok(now.level >= last.level && now.hurt >= last.hurt && now.hurt <= FRAIL[who].most && now.hurt < 50, `${who} at ${v}`); assert.equal(!now.level, !now.hurt); assert.deepEqual(now, weigh(who, v, 1, MASS.wall)); last = now; } assert.equal(last.level, 3); }
  const foot = (v, by) => weigh('foot', v, MASS.foot, MASS[by]); assert.equal(foot(0.8, 'car').level, 0, 'a car that creeps only pushes'); assert.equal(foot(2, 'car').level, 1); assert.equal(foot(4, 'car').level, 2); assert.equal(foot(8, 'car').level, 3); assert.ok(foot(6, 'scooter').shock < foot(6, 'car').shock);
  assert.ok(weigh('two', 9, MASS.scooter, MASS.wall).level === 3 && weigh('car', 9, MASS.car, MASS.wall).level === 2 && weigh('car', 9, MASS.car, MASS.scooter).level === 0, 'the belt holds, and a scooter is light');
});

test('one goes down the way one was pushed, on ground where there is room to lie', () => {
  for (const h of [0, 1, 2.5, -2]) { const f = [Math.sin(h), -Math.cos(h)], r = [Math.cos(h), Math.sin(h)]; assert.equal(fallsTo(h, ...f).way, 'front'); assert.equal(fallsTo(h, -f[0], -f[1]).way, 'back'); assert.deepEqual(fallsTo(h, ...r), { way: 'side', side: 1 }); assert.deepEqual(fallsTo(h, -r[0], -r[1]), { way: 'side', side: -1 });
    assert.equal(fallsClear(h, ...f, () => true).way, 'front'); assert.notEqual(fallsClear(h, ...f, (x, z) => x * f[0] + z * f[1] < 0.3).way, 'front', 'not into the wall it hit'); assert.deepEqual(fallsClear(h, ...f, (x, z) => x * r[0] + z * r[1] < -0.3), { way: 'side', side: -1 }); assert.ok(fallsClear(h, ...f, () => false).way); }
  assert.ok(thrown({ level: 2, shock: 3 }) < thrown({ level: 3, shock: 6 }) && thrown({ level: 3, shock: 40 }) <= 2.6 && thrown({ level: 1, shock: 2 }) <= 0.35);
});

test('a fall: down in half a second, on the ground and never in it, and one always gets back to one\'s feet', () => {
  for (const way of ['back', 'front', 'side']) for (const side of [1, -1]) for (const level of [2, 3]) {
    const long = downFor(level), d = { way, side, level }, order = []; let last = null;
    for (let t = 0; t <= long; t += 20) {
      const b = fallen(d, t); if (order.at(-1) !== b.stage) order.push(b.stage); assert.ok([b.pitch, b.roll, b.f, ...Object.values(b.p)].every(Number.isFinite), `${way} ${t}`);
      if (last) assert.ok(Math.hypot(b.pitch - last.pitch, b.roll - last.roll) < 0.16, `${way}: jumps at ${t}`); last = b;
      const { bones, sole } = skeleton({ ...posture('stand', 0), ...b.p }), up = grounded(bones, sole, b.pitch, b.roll); assert.ok(up > -0.2 && up < 0.9, `${way} at ${t}: raised by ${up}`);
    }
    assert.deepEqual(order, ['struck', 'lie', 'sit', 'rise', 'stand']); assert.ok(Math.abs(last.pitch) < 0.02 && Math.abs(last.roll) < 0.02 && last.f < 0.02, 'upright at the end');
    const down = fallen(d, FALL + 100); assert.ok(Math.max(Math.abs(down.pitch), Math.abs(down.roll)) > 1.2 && down.f === 1); if (way === 'side') assert.ok(down.roll * side > 1.2);
  }
  const s = stumble({ way: 'front', side: 1 }, 0.4); assert.ok(s.pitch > 0.03 && s.pitch < 0.3); for (const u of [0, 1]) assert.ok(Math.abs(stumble({ way: 'back' }, u).pitch) < 1e-6); assert.ok(downFor(3) > downFor(2) && downFor(3) < 7000 && !downFor(1));
});

test('the colour goes once and comes back once: never black, nothing that flashes', () => {
  let up = 0, down = 0, last = 0, most = 0; for (let t = 0; t < 9000; t += 16) { const k = pall(t); assert.ok(k >= 0 && k <= 0.88); if (k > last + 1e-9) { up++; assert.equal(down, 0, 'it never comes back a second time'); } if (k < last - 1e-9) down++; assert.ok(Math.abs(k - last) < 0.09); last = k; most = Math.max(most, k); }
  assert.ok(up && down && most > 0.85 && last === 0 && pall(-1) === 0); assert.ok(pall(FALL + REST[3].lie + REST[3].sit + 800) === 0, 'all of it is back before one stands');
});

/// Streets of a small town made for a test: [kind, [x, z], [x, z], …], with the vehicles one puts there and nobody else.
const roads = async list => {
  const { Traffic } = await import('../web/island/js/traffic.js'), { Priority } = await import('../web/island/js/priority.js');
  const lanes = { coords: new Float32Array(list.flatMap(([, ...p]) => p.flat())), starts: new Uint32Array(list.reduce((s, [, ...p]) => [...s, s.at(-1) + p.length], [0])), kinds: new Uint8Array(list.map(l => l[0])), lift: null, double: null };
  const T = new Traffic(lanes, { city: 'denpasar', districtId: 'canggu', ground: () => 0 }); T.items = []; T.eye = [0, 40, 0];
  const HALF = { car: [2.25, 0.92], scooter: [0.89, 0.36] };
  T.add = (kind, path, s, dir, v, more) => { const i = { kind: KINDS.indexOf(kind), path: T.paths[path], s, dir, seg: 1, scale: 1, speed: v, cruise: v, side: 0, rgb: [1, 1, 1], half: HALF[kind], n: T.items.length, ...more }; T.items.push(i); if (v) T.route(i); return i; };
  T.mind = (world = {}) => { T.sense = new Priority(T, { at: () => ({ x: 0, z: 0 }), folk: () => [], fleet: () => [], open: () => true, ...world }); T.fill(); };
  /// Runs `s` seconds; how many of them two vehicles spent in one another, and how long the longest stood still.
  T.watch = s => { let into = 0, still = 0; const wheels = T.items.filter(i => i.kind < 7), stood = new Map(), b = i => ({ x: i.px, z: i.pz, hx: i.hx, hz: i.hz, l: i.half[0] - 0.08, w: i.half[1] - 0.08 });
    for (let k = 0; k < s * 60; k++) { T.step(1 / 60); for (const [a, i] of wheels.entries()) { if (i.cruise) { const q = i.speed < 0.05 ? (stood.get(i) || 0) + 1 / 60 : 0; stood.set(i, q); still = Math.max(still, q); } for (const j of wheels.slice(a + 1)) if (meet(b(i), b(j))) into += 1 / 60; } } return { into, still }; };
  return T;
};

test('at a crossing one of the two waits: whoever comes by the wider street goes first, and both get through', async () => {
  const run = async mind => { const T = await roads([[4, [-120, 0], [0, 0]], [4, [0, 0], [120, 0]], [2, [0, -120], [0, 0]], [2, [0, 0], [0, 120]]]), a = T.add('car', 0, 78, 1, 8), b = T.add('car', 2, 78, 1, 8); a.next = { path: T.paths[1], i: 0, dir: 1 }; b.next = { path: T.paths[3], i: 0, dir: 1 }; if (mind) T.mind(); else T.fill(); let slowest = [9, 9]; const w = { into: 0, still: 0 }; for (let k = 0; k < 10; k++) { const r = T.watch(1); w.into += r.into; if (a.path === T.paths[0]) slowest[0] = Math.min(slowest[0], a.speed); if (b.path === T.paths[2]) slowest[1] = Math.min(slowest[1], b.speed); } return { ...w, slowest, a, b, T }; };
  const blind = await run(false), minded = await run(true); assert.ok(blind.into > 0.2, `they used to go through one another: ${blind.into.toFixed(2)} s`); assert.equal(minded.into, 0); assert.ok(minded.slowest[0] > 7 && minded.slowest[1] < 4, `the wide street ${minded.slowest[0].toFixed(1)}, the narrow one ${minded.slowest[1].toFixed(1)} m/s`); assert.ok(minded.a.path === minded.T.paths[1] && minded.b.path === minded.T.paths[3], 'both are across');
  const again = await run(true); assert.ok(again.a.px === minded.a.px && again.b.pz === minded.b.pz, 'the same street plays out the same way');
});

test('a driver sees who is in the road round the bend, and not who stands beside it', async () => {
  const { Traffic } = await import('../web/island/js/traffic.js'), points = [], at = [0];
  for (let k = 0; k <= 40; k++) points.push(k < 10 ? [0, -k] : [15 - 15 * Math.cos((k - 10) / 30 * Math.PI / 2), -10 - 15 * Math.sin((k - 10) / 30 * Math.PI / 2)]);      // ten metres straight, then a quarter turn to the right
  for (let k = 1; k <= 40; k++) at.push(at[k - 1] + Math.hypot(points[k][0] - points[k - 1][0], points[k][1] - points[k - 1][1]));
  const path = { points, at, length: at[40] };
  for (const kind of [0, 2, 6]) for (let k = 6; k <= 36; k++) {
    const item = { kind, path, s: 2, dir: 1, speed: 11, px: 0, pz: -2, hx: 0, hz: -1, off: 0 }, on = points[k], turn = (k - 10) / 30 * Math.PI / 2, out = [on[0] - 4.5 * Math.cos(turn), on[1] - 4.5 * Math.sin(turn)], to = at[k] - 2, see = (x, z) => Traffic.prototype.spare.call({ walker: { x, z } }, item);
    if (to < 26) assert.ok(see(...on) < Math.sqrt(2 * 3.4 * to), `kind ${kind}: somebody ${to.toFixed(1)} m along the bend is seen`);
    if (k > 26) assert.equal(see(...out), Infinity, `kind ${kind}: somebody beside the bend at ${k} holds nobody up`);
    if (k > 20 && to < 24) { const by = [on[0] - 1.6 * Math.cos(turn), on[1] - 1.6 * Math.sin(turn)]; assert.ok(see(...by) >= 4 || kind !== 6, `one goes past somebody at the edge of the bend at ${k}, if slowly`); }
  }
});

test('a driver holds the middle of the lane, steers for a point ahead and takes a corner as one arc: no twitching, whatever the frame rate', async () => {
  for (const kind of ['car', 'scooter']) for (const fps of [20, 60]) {
    const T = await roads([[4, [-140, 0], [-60, 0], [0, 0]], [4, [0, 0], [0, 140]]]), v = T.add(kind, 0, 30, 1, 8); v.next = { path: T.paths[1], i: 0, dir: 1 }; T.mind(); let was = null, sign = 0, flips = 0, off = 0, slowest = 9, tight = 0;
    for (let k = 0; k < fps * 24 && v.pz < 90; k++) {
      T.step(1 / fps); const h = Math.atan2(v.hx, -v.hz); if (was) {
        const rate = Math.atan2(Math.sin(h - was.h), Math.cos(h - was.h)) * fps, gone = Math.hypot(v.px - was.x, v.pz - was.z) * fps; if (Math.abs(rate) > 0.05) { if (sign && Math.sign(rate) !== sign) flips++; sign = Math.sign(rate); }
        if (gone > 0.5) { const slip = Math.atan2((v.px - was.x) * -v.hz + (v.pz - was.z) * v.hx, (v.px - was.x) * v.hx + (v.pz - was.z) * v.hz); assert.ok(Math.abs(slip) < 0.32, `${kind} slides sideways by ${slip.toFixed(2)} rad`); tight = Math.max(tight, Math.abs(rate) / gone); }
      }
      was = { x: v.px, z: v.pz, h }; if (v.px < -14) off = Math.max(off, Math.abs(v.pz - v.off)); if (Math.abs(v.px) < 6 && Math.abs(v.pz) < 8) slowest = Math.min(slowest, v.speed);
    }
    assert.ok(v.pz > 60 && Math.abs(v.hx) < 0.05 && v.hz > 0.99, `${kind} at ${fps}: round the corner and straight again, at ${v.px.toFixed(1)}, ${v.pz.toFixed(1)}`);
    assert.ok(off < 0.5 && flips <= 2 && slowest < 5 && tight < 0.75, `${kind} at ${fps}: ${off.toFixed(2)} m off its line, ${flips} changes of hand, ${slowest.toFixed(1)} m/s in the corner, radius ${(1 / tight).toFixed(1)} m`);
  }
});

test('what stands in the road is passed on the free side, and nobody drives into someone who walks there', async () => {
  const T = await roads([[4, [-150, 0], [150, 0]]]), car = T.add('car', 0, 60, 1, 7), left = { x: 0, z: -2.4, hx: 1, hz: 0, l: 2.25, w: 0.92, v: 0 }; T.mind({ fleet: () => [left] }); let near = 9, side = 0; const own = car.off ?? 0;
  for (let k = 0; k < 60 * 26; k++) { T.step(1 / 60); const m = { x: car.px, z: car.pz, hx: car.hx, hz: car.hz, l: 2.25, w: 0.92 }; assert.ok(!meet(m, left), `into it at ${car.px.toFixed(1)}`); side = Math.max(side, Math.abs(car.swerve || 0)); near = Math.min(near, Math.hypot(car.px, car.pz + 2.4)); }
  assert.ok(car.px > 30 && side > 1.2, `passed, ${side.toFixed(1)} m aside`); assert.ok(Math.abs(car.swerve) < 0.05 && Number.isFinite(own), 'and back in its lane');
  const W = await roads([[4, [-150, 0], [150, 0]]]), v = W.add('scooter', 0, 100, 1, 8), p = W.add('person', 0, 150, 1, 0); W.mind({ folk: () => [{ x: 20, z: v.pz ?? -3 }] }); for (let k = 0; k < 60 * 5; k++) { W.step(1 / 60); assert.ok(!touch({ x: v.px, z: v.pz, hx: v.hx, hz: v.hz, l: 0.89, w: 0.36 }, 20, W.sense.world.folk()[0].z, 0.2)); } assert.ok(v.px < 19 || v.px > 20 && p, `at ${v.px}`);
});

test('a ring of streets full of traffic never locks for good', async () => {
  const c = [[0, 0], [40, 0], [40, 40], [0, 40]], T = await roads([...c.map((p, i) => [4, p, c[(i + 1) % 4]]), [4, [-90, 0], [0, 0]], [4, [40, 40], [130, 40]], [4, [40, 0], [40, -90]], [4, [0, 40], [0, 130]]]);
  for (let i = 0; i < 4; i++) for (const s of [6, 14, 22, 30]) T.add(s % 4 ? 'car' : 'scooter', i, s, 1, 7); for (const [p, d] of [[4, 1], [5, -1], [6, -1], [7, -1]]) for (const s of [30, 45, 60]) T.add('scooter', p, s, d, 8);
  T.mind(); const { still } = T.watch(90); assert.ok(still < 25, `one stood ${still.toFixed(0)} s`); const at = T.items.map(i => [i.px, i.pz]); T.watch(20); assert.ok(T.items.every((i, k) => Math.hypot(i.px - at[k][0], i.pz - at[k][1]) > 2), 'everyone has moved on');
});

test('a wide street mapped as two lines is one way on each, a lane beside it goes along with it, and only two wheels take the narrow lanes', async () => {
  const T = await roads([[6, [-200, 0], [200, 0]], [6, [-200, 12], [200, 12]], [3, [-150, 18], [150, 18]], [4, [-300, 200], [300, 200]], [1, [0, 200], [0, 300]]]), [a, b, c, d] = T.paths;
  assert.ok(a.oneway && b.oneway === -a.oneway && a.twin === b && b.twin === a, `${a.oneway}, ${b.oneway}`); assert.equal(a.oneway, 1, 'they keep left: whoever goes east is north of the other'); assert.equal(c.oneway, b.oneway); assert.ok(!d.oneway, 'a street on its own goes both ways');
  const { Traffic } = await import('../web/island/js/traffic.js'), full = new Traffic({ coords: new Float32Array([-900, 0, 900, 0, -900, 12, 900, 12, -900, 60, 900, 60]), starts: new Uint32Array([0, 2, 4, 6]), kinds: new Uint8Array([6, 6, 1]), lift: null, double: null }, { city: 'denpasar', districtId: 'canggu', ground: () => 0 });
  const goes = full.items.filter(i => i.cruise && i.kind < 7); assert.ok(goes.length > 20); for (let k = 0; k < 400; k++) { full.step(0.25); assert.ok(goes.every(i => !i.path.oneway || i.dir === i.path.oneway), 'nobody comes the wrong way'); assert.ok(goes.every(i => i.path.kind > 1 || KINDS[i.kind] === 'scooter')); }
});

test('a vehicle on the road and the visitor: a shock by its weight and speed, one fall at a time, then up on free ground', async () => {
  const { Accident } = await import('../web/island/js/accident.js');
  const make = (v, more = {}) => {
    const b = { x: 0, z: 1.6, hx: 0, hz: -1, l: 0.89, w: 0.36, v, item: { kind: KINDS.indexOf('scooter'), cruise: 8, speed: v, box: null }, m: MASS.scooter }; b.item.box = b; const log = [];
    const st = { s: { x: 0, z: 0 }, now: 1000, heading: 0, keys: new Set(['KeyW']), speed: 2, crowd: [], roam: {}, w: { traffic: { time: 5, sense: { wheels: [b.item] } }, solid: () => false, redraw() {}, renderer: () => st.gl }, gl: { pall: 0 }, obstacles: { hit: () => false }, body: { s: { health: 100 }, hurt(p) { this.s.health -= p; }, collapse() { log.push('collapse'); } },
      drunk: { s: { hurt: 0 }, get held() { return !!this.down; }, fall(kind, side, how) { this.down = { since: st.now, ...how, side }; }, limp(k) { this.s.hurt = 60 * k; } }, slide(x, z) { st.s.x += x; st.s.z += z; }, shoved(x, z) { st.s.x += x; st.s.z += z; }, open: () => true, free: () => true, wayOut: (x, z) => [x + 3, z], toast: t => log.push(t), ui() {}, save() {}, log, b, ...more };
    st.accident = new Accident(st); st.accident.was = [0, 0]; return st;
  }, run = (st, s) => { for (let i = 0; i < s * 60; i++) { st.now += 1000 / 60; st.b.z += st.b.hz * st.b.item.speed / 60; st.b.v = st.b.item.speed; st.accident.step(1 / 60); } };
  const doc = globalThis.document; globalThis.document = { getElementById: () => null };
  try {
    const slow = make(0.7); run(slow, 4); assert.ok(slow.body.s.health === 100 && !slow.accident.now, 'one that creeps only pushes');
    const st = make(7); run(st, 0.3); const n = st.accident.now; assert.ok(n?.level >= 2 && st.drunk.down && st.caught !== false && st.accident.held && !st.keys.size && !st.speed, 'down, and nothing held on to'); const left = st.body.s.health; assert.ok(left < 95 && left > 60); assert.ok(st.b.item.speed < 3 && st.b.item.wait > 6, 'it brakes and waits'); assert.ok(st.s.z < -0.1, 'thrown the way it was going');
    st.b.item.speed = 7; st.b.z = st.s.z + 3; run(st, 2); assert.equal(st.body.s.health, left, 'never struck again on the ground'); assert.ok(st.accident.voice()?.text, 'the driver says something'); run(st, 6); assert.ok(!st.accident.held && !st.drunk.down && st.gl.pall === 0 && st.drunk.s.hurt > 0); assert.ok(st.log.some(t => t.startsWith('Back on your feet')));
    const carried = make(7); for (let i = 0; i < 60; i++) { carried.s.x += 0.5; carried.b.x = carried.s.x; carried.now += 1000 / 60; carried.b.z = 0.9; carried.accident.step(1 / 60); } assert.ok(!carried.accident.count, 'taken along at thirty metres a second by something else than their feet, nobody is struck');
    const off = make(7, { free: () => false }); run(off, 8); assert.ok(off.s.x > 2.5, 'never left where one could not stand'); const spent = make(8); spent.body.s.health = 9; run(spent, 8); assert.ok(spent.log.includes('collapse'), 'without strength one is looked after');
    const parked = make(0); parked.b.item.cruise = 0; run(parked, 2); assert.equal(parked.body.s.health, 100); const calm = make(9); calm.drunk.calm = true; run(calm, 1); assert.equal(calm.gl.pall, 0, 'fewer effects: the colour stays'); const badly = make(9); run(badly, 1); assert.ok(badly.accident.now.level === 3 && badly.gl.pall > 0.6 && badly.gl.pall < 0.9);
  } finally { globalThis.document = doc; }
});

// ---------------------------------------------------------------------------------- the busy streets of a town (js/shops.js, stock.js, pavement.js)

test('Canggu has shops along its busy streets: off the road, off one another, each open one kept and filled with things that have a shape', async () => {
  const { reserved } = await import('../web/island/js/disorder.js'), { CELLS, FRONTS, WIDE } = await import('../web/island/js/signart.js'), { STOCK, STOCK_SEEN, INDOORS } = await import('../web/island/js/stock.js'), { HALF } = await import('../web/island/js/roads.js'), { keepers } = await import('../web/island/js/streetlife.js');
  const box = vm.createContext({ module: { exports: {} }, console, performance }); box.importScripts = (...f) => f.forEach(n => vm.runInContext(read('js/' + n), box)); vm.runInContext(read('js/worker.js'), box);
  const b = fs.readFileSync(inWeb('data/Canggu.bin')), town = TOWNS.Canggu, make = walk => box.module.exports.build(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), 'denpasar', [], null, walk), geo = make({ plan: town.plan, keep: reserved(town), fronts: FRONTS, area: town.area }), plain = make(true);
  assert.ok(!plain.yards && !plain.rooms && !plain.stock, 'without a plan there is none of it');
  assert.ok(geo.yards.length > 500 && geo.rooms.length > 300, `${geo.yards.length} forecourts, ${geo.rooms.length} open shops`);
  const { coords, starts, kinds } = geo.lanes, cells = new Map(), cell = (x, z) => Math.floor(x / 40) * 10007 + Math.floor(z / 40);
  for (let r = 0; r + 1 < starts.length; r++) for (let k = starts[r]; k + 1 < starts[r + 1]; k++) { const s = [coords[k * 2], coords[k * 2 + 1], coords[k * 2 + 2], coords[k * 2 + 3], HALF[kinds[r]] || 0], seen = new Set(); for (let t = 0; t <= 1; t += 0.02) for (const a of [-20, 0, 20]) for (const c of [-20, 0, 20]) seen.add(cell(s[0] + (s[2] - s[0]) * t + a, s[1] + (s[3] - s[1]) * t + c)); for (const k of seen) (cells.get(k) || cells.set(k, []).get(k)).push(s); }
  const off = (x, z) => Math.min(99, ...(cells.get(cell(x, z)) || []).map(([ax, az, bx, bz, half]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t) - half; }));
  let over = 0;                                            // a house of the map may touch a narrow lane, and did before it was a shop
  for (const { at: [x, z, ux, uz, hl, hw], word, was, keeper, seats, bars } of geo.rooms) {
    const near = Math.min(...[-hl, 0, hl].flatMap(u => [-hw, hw].map(w => off(x + ux * u - uz * w, z + uz * u + ux * w)))); if (near < 0) over++;
    assert.ok(near > (was ? -1.2 : 0), `${word} at ${x.toFixed()}, ${z.toFixed()} stands on a road: ${near.toFixed(2)}`);
    const inside = ([a, c]) => { const dx = a - x, dz = c - z; return Math.abs(dx * ux + dz * uz) < hl && Math.abs(dz * ux - dx * uz) < hw; };
    assert.ok(keeper && inside(keeper), `${word}: nobody can keep it`); assert.ok(seats.every(inside), `${word}: a chair outside`); assert.ok(bars.flat().every(Number.isFinite));
    assert.ok(Math.sin(keeper[2]) * -uz - Math.cos(keeper[2]) * ux > 0.99, `${word}: its keeper looks at the wall`);
  }
  for (const [name, list] of Object.entries(geo.stock)) assert.ok((STOCK[name] || name === 'pot') && (STOCK_SEEN[name] || name === 'pot') && list.length % 7 === 0 && list.every(Number.isFinite), name);
  assert.ok(over < geo.rooms.length * 0.02, `${over} on the edge of a lane`); assert.ok(INDOORS.every(n => STOCK[n]));
  const posts = keepers(geo.rooms, { ...town.streets.living, sellers: 1, stools: 1 }); assert.equal(posts.filter(p => p.kind === 'keeper').length, geo.rooms.length); assert.ok(posts.every(p => p.kind !== 'keeper' || p.trade.every(t => t.what && t.job && t.does)));
  assert.equal(keepers(geo.rooms, { sellers: 0, stools: 0 }).length, 0);
  // signs, menus and shelves: every one is a picture that is painted, of a size one could hang; and there is something to do in the places for it
  const { names, list } = geo.boards; assert.ok(names.every(n => CELLS[n]), names.filter(n => !CELLS[n]).join()); assert.ok(list.length % 9 === 0 && list.every(Number.isFinite) && list.length / 9 > 4000, `${list.length / 9} boards`);
  for (let i = 0; i < list.length; i += 9) assert.ok(names[list[i + 7]] && list[i + 4] > 0.1 && list[i + 4] < 10 && list[i + 5] > 0.08 && list[i + 5] < 3.2 && list[i + 6] < 0.4, `${names[list[i + 7]]}: ${list.slice(i + 4, i + 7)}`);
  const does = new Map(); for (const { at: [x, z, ux, uz, hl, hw], plays, word, bank } of geo.rooms) for (const [what, px, pz, h, ax, az] of plays) { does.set(what, (does.get(what) || 0) + 1); assert.ok(what !== 'atm' || bank); for (const [a, c] of [[px, pz], [ax, az]]) assert.ok(Math.abs((a - x) * ux + (c - z) * uz) < hl + 0.2 && Math.abs((c - z) * ux - (a - x) * uz) < hw + 0.1, `${word}: ${what} outside`); assert.ok(what === 'party' || what === 'sing' || Math.sin(h) * (ax - px) - Math.cos(h) * (az - pz) > 0, `${word}: one turns one's back to the ${what}`); }
  for (const [what, least] of [['atm', 6], ['spa', 20], ['sing', 5], ['pool', 10], ['party', 3]]) assert.ok(does.get(what) >= least, `${what}: ${does.get(what)}`);
});

test('every picture of the shops has its own place on the sheet, and no real bank is named before its owner said yes', async () => {
  const { BANKS, CELLS, FACES, FRONTS, WIDE } = await import('../web/island/js/signart.js'), { cleared } = await import('../web/island/js/economy.js'), all = Object.entries(CELLS).filter(([, c]) => Array.isArray(c)), clearances = JSON.parse(read('data/clearances.json'));
  assert.ok(all.length > 60); for (const [n, [x, y, w, h]] of all) assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= WIDE && y + h <= CELLS.tall, n);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const [a, [x, y, w, h]] = all[i], [b, [p, q, r, s]] = all[j]; assert.ok(x + w <= p || p + r <= x || y + h <= q || q + s <= y, `${a} over ${b}`); }
  for (const word of Object.keys(FACES)) assert.ok(CELLS['f:' + word] && FRONTS[word] && (FRONTS[word].bg || [0]).every(v => v >= 0 && v <= 255), word);
  const real = /\b(BNI|BRI|BCA|MANDIRI|MUAMALAT|INDOMARET|ALFAMART|CIRCLE K|BINTANG|TELKOMSEL|PERTAMINA)\b/i, told = JSON.stringify([FACES, BANKS]); assert.ok(!real.test(told), told.match(real)?.[0]);
  for (const id of Object.keys(BANKS)) { const c = clearances['bank_' + id]; assert.ok(c && c.mark && c.fallback, id); assert.equal(cleared(clearances, 'bank_' + id), false); }
});

test('billiards: the balls roll, drop, never leave the table, and a good eye clears it', async () => {
  const { BALL, LONG, SHOTS, WIDE, easiest, rack, respot, roll, rolling, sight, strike } = await import('../web/island/js/billiards.js'), { outline, praise, station, swing } = await import('../web/island/js/haunts.js');
  const fresh = rack(); assert.equal(fresh.length, 10); for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) assert.ok(Math.hypot(fresh[i].p - fresh[j].p, fresh[i].q - fresh[j].q) >= BALL * 2, `${i} in ${j}`);
  let seed = 11; const dice = () => (seed = seed * 16807 % 2147483647) / 2147483647; let shots = 0;
  for (let game = 0; game < 6; game++) {
    const b = rack(); let n = 0; while (b.some(x => x.n && !x.in) && n < 60) {
      strike(b, easiest(b) + (dice() - 0.5) * 0.01, n ? 0.45 : 1); n++; let t = 0; for (; rolling(b) && t < 15; t += 1 / 60) for (const e of roll(b, 1 / 60)) assert.ok(e.hard >= 0); assert.ok(t < 12, `it rolled for ${t.toFixed(1)} s`); respot(b); assert.ok(b.every(x => x.in || Math.abs(x.p) < 1.14 && Math.abs(x.q) < 0.6));
    } shots += n; } assert.ok(shots / 6 < SHOTS + 6, `${(shots / 6).toFixed(1)} shots a game`);
  const s = sight(fresh, Math.PI); assert.equal(s.ball.n, 1); assert.ok(Math.abs(s.far - (0.55 + 0.42 - 2 * BALL)) < 1e-6 && sight(fresh, 0).ball === null && Math.abs(sight(fresh, 0).p - (LONG - BALL)) < 1e-6);
  const w = rack(); w[0].in = true; assert.ok(respot(w) && !w[0].in && !respot(w));
  for (let a = 0; a < 6.3; a += 0.3) { const [p, q] = outline(station({ p: 0.4, q: -0.2 }, a)); assert.ok(Math.abs(p) > 1.4 || Math.abs(q) > 0.9, 'one stands on the table'); assert.ok((0.4 - p) * Math.cos(a) + (-0.2 - q) * Math.sin(a) > 0.5 && Math.abs((0.4 - p) * Math.sin(a) - (-0.2 - q) * Math.cos(a)) < 1e-6, 'behind the ball, in line'); }
  assert.ok(swing(0) === 0 && swing(Math.PI / 2.5) > 0.99 && praise(9) !== praise(0) && WIDE < LONG);
});

test('a pavement runs along both sides of a busy street, away from the road, and one steps up onto it little by little', async () => {
  const { MAP, mapBox, roadMap, stations } = await import('../web/island/js/roads.js'), { HIGH, FLOOR, Pavements, lift } = await import('../web/island/js/pavement.js'), area = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 }, box = mapBox(area);
  const none = { coords: new Float32Array(0), starts: new Uint32Array([0]), heights: new Float32Array(0), bases: new Float32Array(0) }, lanes = { coords: new Float32Array([-150, 0, 150, 0, 0, -150, 0, -20]), starts: new Uint32Array([0, 2, 4]), kinds: new Uint8Array([3, 1]) };
  const map = roadMap(stations(lanes, none), box, MAP), house = (x, z) => Math.abs(z) > (x > 20 && x < 40 && z > 0 ? 4.2 : 7.5) && Math.abs(x) > 4, laid = new Pavements({ map, box, lanes, plan: [{ kind: 3, pavement: 1.4 }, { kind: 1, pavement: 0 }], indoors: house, yards: [[-40, 8, 1, 0, 5, 2]], walls: [80, 0, 4, 12, 0, 1, 0], rooms: [{ at: [-40, 12, 1, 0, 5, 2, 3], base: 0 }] });
  assert.ok(laid.length > 300, `${laid.length} m`);
  const across = x => { let from = null, to = null; for (let z = 0; z < 9; z += 0.02) if (laid.on(x, z)) { from ??= z; to = z; } return [from, to]; };
  for (const x of [-80, -20, 60]) { const [from, to] = across(x); assert.ok(from > 2.4 && from < 5 && to - from > 1.2 && to - from < 1.6, `${x}: ${from} to ${to}`); assert.ok(laid.on(x, -(from + to) / 2), 'the other side too'); assert.ok(!laid.on(x, 0) && laid.raise(x, 0) === 0, 'nothing on the road'); }
  assert.ok(!laid.on(4, -60), 'none along a lane'); assert.ok(!laid.on(30, 6), 'none in a house'); assert.ok(!laid.on(80, 4) && laid.on(80, -4), 'nor through the wall of a yard');
  assert.equal(laid.raise(-40, 8), HIGH); assert.equal(laid.raise(-40, 12), FLOOR); assert.ok(laid.room(-40, 12) && !laid.room(-40, 8));
  let was = 0; for (let z = 0; z < 13; z += 0.05) { const h = laid.step(-40, z); assert.ok(Math.abs(h - was) < 0.09, `a step of ${(h - was).toFixed(2)} at ${z}`); was = h; } assert.ok(Math.abs(was - FLOOR) < 1e-6);
  const things = { a: new Float32Array([-40, 0, 8, 1, 0, 1, 0, -40, 0, 0, 1, 0, 1, 0, -40, 3, 8, 1, 0, 1, 0]) }; assert.equal(lift(things, laid), 1); assert.ok(Math.abs(things.a[1] - HIGH) < 1e-6 && things.a[8] === 0 && things.a[15] === 3, 'only what stands on it');
  for (const { vertices, indices, min, max } of laid.meshes(null)) { assert.ok(vertices.byteLength % 24 === 0 && indices.every(i => i < vertices.byteLength / 24)); assert.ok(max[1] <= HIGH + 0.05 && min[1] >= -0.6, `${min[1]} to ${max[1]}`); }
});

test('a vehicle of the scenery that was moved is found again only in the same street', () => {
  const restore = (street, saved, plan) => { const taken = [], me = { story: { town: { plan } }, street, fleet: new Map(), lots: [{ id: 't4' }], fromLot: () => ({ m: { type: 'scooter' } }), take: v => taken.push(v) }; Drive.prototype.restore.call(me, saved); return taken.length; }, at = { t4: [1, 2, 0, 3] };
  assert.equal(restore(50, { at, street: 50 }), 1); assert.equal(restore(50, { at, street: 49 }), 0); assert.equal(restore(50, { at }), 1, 'a game saved before still finds it'); assert.equal(restore(50, { at }, [{}]), 0, 'but not where the streets have changed since');
});

// ---------------------------------------------------------------------------- dancing, courting, a quarrel (together.js)

const { DANCES, QUARREL, beat } = await import('../web/island/js/moves.js'), { Together, willing } = await import('../web/island/js/together.js'), { answer, nerve, spared } = await import('../web/island/js/scuffle.js'), { feels, court } = await import('../web/island/js/hearts.js');
/// Two people on open ground, and the clock in one's hands.
function two(calm, { soul = {}, old = false, seed = 7 } = {}) {
  const dice = () => (seed = seed * 16807 % 2147483647) / 2147483647, n = { id: 'budi', name: 'Budi', x: 0, z: -1.2, heading: Math.PI, tone: {} }, told = [], deeds = [];
  const story = { s: { x: 0, z: 0 }, heading: 0, now: 0, cam: { yaw: 0 }, crowd: [n], near: n, other: null, town: { id: 'T' }, sky: 'day', open: () => true, free: () => true, toast: t => told.push(t), sound: { play() {} }, lives: { people: [], stir() {} }, bonds: { touch: (id, d) => deeds.push(d), regard: () => 0 }, bazaar: { fine: () => 'Rp 150 000' },
    drunk: { held: false, fall() { this.held = true; } }, body: { lost: 0, hurt(v) { this.lost += v; } }, shoved(x, z) { this.s.x += x; this.s.z += z; }, folk: { aged: () => old, person: p => ({ id: p.id, soul: { name: 'Budi', job: 'mason', temper: { calm, warm: 0.6, busy: 0.2, curious: 0.5 }, ...soul }, live: null, npc: p }) } };
  story.watch = new Watch(story); const T = story.together = new Together(story, dice);
  const run = (seconds, each = () => {}) => { const modes = []; for (let k = 0; k < seconds * 30; k++) { story.now += 1000 / 30; T.step(1 / 30); story.watch.step(1 / 30); each(k / 30); const m = T.scuffle.now?.mode || (T.dancing ? 'dance' : '-'); if (modes.at(-1) !== m) modes.push(m); } return modes; };
  return { story, n, T, told, deeds, run };
}

test('every dance and every posture of a quarrel is one a body can take, and a dance is never still', () => {
  const joints = p => Object.entries(p).filter(([, v]) => typeof v === 'number');
  for (const d of DANCES) { let low = 9, high = -9; for (let k = 0; k < 60; k++) { const p = posture('dance', {}, k / 10, beat(d.id, k / 10), 1, { dance: d.id }); for (const [j, v] of joints(p)) assert.ok(Number.isFinite(v) && Math.abs(v) < 3.3, `${d.id}.${j} = ${v}`); assert.ok(p.kl >= 0 && p.kr >= 0 && p.el >= 0 && p.er >= 0, d.id + ': knees and elbows bend one way'); low = Math.min(low, p.shift); high = Math.max(high, p.shift); } assert.ok(high - low > 0.06, d.id + ' moves the hips'); }
  for (const s of QUARREL) for (let k = 0; k <= 30; k++) { const p = posture(s, {}, k / 9, k / 30, 1, {}); for (const [j, v] of joints(p)) assert.ok(Number.isFinite(v) && Math.abs(v) < 3.3, `${s}.${j} = ${v}`); assert.ok(p.kl >= 0 && p.kr >= 0 && p.el >= 0 && p.er >= 0, s); }
});

test('a shove gets a word and not the pecalang; a blow does; and most people do not fight back', () => {
  const w = two(0.95); w.T.go(w.n, 'shove'); const seen = w.run(10);
  assert.deepEqual(seen.filter(m => m !== '-'), ['stand', 'reel', 'scold', 'leave']); assert.equal(w.story.watch.level, 0); assert.ok(w.deeds.includes('shove')); assert.equal(w.T.partner, null, 'and they are let go');
  const calm = two(0.95); calm.T.go(calm.n, 'strike'); const after = calm.run(3); assert.ok(after.includes('flee') && !after.includes('fight')); assert.ok(calm.story.watch.level >= 1, 'a kulkul sounds'); const off = calm.T.leaving[0]; assert.ok(off.how === 'flee' && Math.hypot(off.p.x, off.p.z) > 4, 'they are off'); assert.equal(calm.T.partner, null, 'and one is free for somebody else');
  assert.equal(answer({ nerve: 0.9, anger: 1, struck: false }), 'scold'); assert.equal(answer({ nerve: 0.9, anger: 2, struck: true }), 'fight'); assert.equal(answer({ nerve: 0.2, anger: 2, struck: true }), 'flee');
  const n = Array.from({ length: 200 }, (_, i) => nerve({ temper: { calm: 0.3 + 0.65 * (i % 20) / 20 } }, (i * 0.137) % 1)).filter(v => v > 0.52).length; assert.ok(n > 20 && n < 130, n + ' of 200 would fight');
});

test('a fight has blows both ways, an end, and nobody is struck on the ground', () => {
  let hurt = 0, ends = 0; for (let i = 1; i <= 12; i++) { const w = two(0.05, { seed: i * 31 }); w.T.go(w.n, 'strike'); let last = 0, blows = 0; const seen = w.run(40, t => { if (w.T.verb() === 'Punch' && t - last > 0.8) { last = t; w.T.main(); } if (w.T.scuffle.now?.mode === 'lies') { const a = w.T.scuffle.now.anger; w.T.scuffle.act('cross'); blows += a - w.T.scuffle.now.anger; } }); hurt += w.story.body.lost; ends += !w.T.scuffle.now; assert.ok(seen.includes('fight')); assert.equal(blows, 0); assert.ok(w.story.watch.level < 5); }
  assert.ok(hurt / 12 > 5 && hurt / 12 < 60, 'costs something: ' + hurt / 12); assert.equal(ends, 12);
  const w = two(0.05); w.T.go(w.n, 'strike'); w.run(1.5); assert.equal(w.T.verb(), 'Punch'); w.T.press('KeyF'); w.run(4); assert.equal(w.story.body.lost, 0, 'behind one’s arms nothing lands'); w.T.press('KeyF', false); w.T.enough(); w.run(3); assert.equal(w.T.scuffle.now, null, 'one may always stop');
});

// ---------------------------------------------------------------------------- what each of the four does best (talents.js)

const { TALENTS, TRAITS, Talents, giftsOf, tips, worth } = await import('../web/island/js/talents.js');
/// One of the four on open ground, with an account and people about.
function gifted(who, more = {}) {
  const told = [], paid = [], at = { x: 0, z: -1, key: 'p1' };
  const story = { now: 1000, s: { x: 0, z: 0 }, heading: 0, sky: 'day', wardrobe: { choice: { who } }, body: { time: 0, s: { energy: 20 } }, near: null, other: at, open: () => true, toast: t => told.push(t), act() {}, sound: { play() {} }, gain() {},
    folk: { person: () => ({ id: 'p1', soul: { name: null, what: 'the young man' }, live: null }), around: () => [] }, lives: { people: [], stir() {} }, together: { scuffle: { on: false, acts: [], act(k) { this.acts.push(k); } }, song: {}, enough() {} },
    drive: { riding: null, temple: () => 99, fleet: new Map(), add(id, v) { this.fleet.set(id, v); } }, city: { hail: { kerb: () => ({ x: 0, z: 0 }) }, streets: { near: () => [{ x: 1, z: 0 }] }, pin() {} },
    bazaar: { eco: { transfer: (v, by) => paid.push([v, by]), receive: (v, by) => paid.push([v, by]) } }, ...more };
  return { story, told, paid, T: story.talents = new Talents(story, () => 0.5) };
}

test('each of the four is the best at something, nobody at everything, and the panel says so in a few words', () => {
  assert.deepEqual(Object.keys(TALENTS).sort(), HEROES.map(h => h.id).sort()); const list = Object.values(TALENTS);
  for (const key of ['title', 'tint', 'icon']) assert.equal(new Set(list.map(t => t[key])).size, 4, key); assert.equal(new Set(list.map(t => t.move.id)).size, 4);
  for (const t of list) { assert.ok(t.traits.length === TRAITS.length && t.traits.every(v => v >= 1 && v <= 5)); const sum = t.traits.reduce((a, b) => a + b); assert.ok(sum >= 17 && sum <= 20, `${t.title}: ${sum}`); assert.ok(t.gifts.length === 3 && t.gifts.every(g => g.length < 44) && t.line.length < 150 && t.move.hint.length < 150, t.title); assert.ok(t.move.wait >= 8 && /^#[0-9a-f]{6}$/.test(t.tint)); if (t.ride) assert.ok(t.ride.wait >= 8 && t.ride.hint.length < 150); }
  assert.equal(TALENTS.dian.ride.id, 'boost');
  for (let i = 0; i < 5; i++) assert.ok(new Set(list.map(t => t.traits[i])).size > 1, TRAITS[i]); assert.equal(list.filter(t => t.traits.filter(v => v === 5).length > 2).length, 0);
  assert.equal(giftsOf('nobody'), TALENTS.komang); const { T } = gifted('lea'); assert.equal(T.of('blow'), 1); assert.equal(T.of('parry', 0), 0); assert.equal(T.of('price'), 0.875);
});

test('a silat form makes the next minute count twice, and is not for a temple', () => {
  const { T, story } = gifted('komang'); assert.equal(T.why(), ''); T.use(); assert.ok(T.doing('form')); assert.equal(T.body(false).state, 'form'); assert.equal(T.body(true), null, 'walking on, one walks');
  for (let k = 0; k < 180; k++) T.step(1 / 30); assert.ok(!T.on && T.ready > 55); assert.ok(Math.abs(T.blow() - 3.4) < 1e-9); assert.match(T.why(), /moment/); for (let k = 0; k < 62 * 30; k++) T.step(1 / 30); assert.equal(T.blow(), 1.7);
  story.drive.temple = () => 2; assert.match(T.why(), /sacred/); story.drive.temple = () => 99; story.together.scuffle.on = true; T.use(); assert.deepEqual(story.together.scuffle.acts, ['sweep'], 'in a fight it is a sweep');
});

test('a sweep goes to them, under their blow, and ends the fight; a good arm is there before the punch', () => {
  const w = two(0.05); w.T.go(w.n, 'strike'); w.run(1.5); const f = w.T.scuffle; assert.ok(f.on); w.story.s.z += 1.4; f.act('sweep'); w.run(1.2); assert.equal(f.now?.mode, 'lies');
  const took = parry => { let sum = 0; for (let i = 1; i <= 10; i++) { const w = two(0.05, { seed: i * 77 }); w.story.talents = { of: (g, none = 1) => (g === 'parry' ? parry : g === 'bruise' ? (parry ? 0.5 : 1) : none), blow: () => 1 }; w.T.go(w.n, 'strike'); w.run(9); sum += w.story.body.lost; } return sum; };
  const plain = took(0), silat = took(0.34); assert.ok(silat < plain * 0.5 && silat > 0, `${silat} against ${plain}`);
});

test('a dance is worth what the people who stayed give; a portrait is paid once a day, and better in good light', () => {
  assert.equal(tips(5, 4), 0); assert.ok(tips(6, 20) > tips(3, 20) && tips(3, 24) > tips(3, 10)); assert.ok(tips(20, 99) < 250000, 'nobody gets rich in one street'); assert.equal(tips(3, 20) % 500, 0);
  const k = gifted('dian'); k.T.use(); assert.equal(k.T.body(false).dance, 'legong'); k.story.folk.around = () => [{ key: 'a' }, { key: 'b' }]; for (let i = 0; i < 300; i++) k.T.step(1 / 30); k.T.use(); assert.equal(k.paid.length, 1); assert.ok(k.T.back > 30);
  assert.ok(worth('p1') === worth('p1') && worth('p1') >= 18000 && worth('p1') <= 34000); const l = gifted('lea'); l.T.use(); assert.deepEqual(l.paid, [[worth('p1'), 'The magazine']]); assert.match(l.told[0], /^The young man/); l.T.back = 0; assert.match(l.T.why(), /^The young man has posed enough/);
  l.story.body.time = 1e7; assert.equal(l.T.why(), '', 'tomorrow is another day'); l.story.sky = 'golden'; l.T.use(); assert.ok(l.paid[1][0] > l.paid[0][0] * 1.5); l.story.other = null; l.T.back = 0; assert.match(l.T.why(), /Walk up/);
});

test('two wheels for Dian, water for Jake: faster for a few seconds, then it has to come back', () => {
  const d = gifted('dian'); assert.equal(d.T.moved.id, 'legong'); assert.equal(d.T.wheels('car'), null); const plain = d.T.wheels('scooter').pull;
  d.story.drive.riding = { m: { type: 'scooter' } }; assert.equal(d.T.moved.id, 'boost'); d.T.use(); assert.ok(d.T.wheels('scooter').pull > plain * 1.5); for (let i = 0; i < 160; i++) d.T.step(1 / 30); assert.equal(d.T.wheels('scooter').pull, plain);
  d.story.drive.riding = { m: { type: 'car' } }; assert.equal(d.T.moved.id, 'legong'); d.story.drive.riding = null;
  const j = gifted('jake', { roam: { swims: true } }); assert.equal(j.T.stride, 1.6); j.T.use(); assert.ok(j.T.stride > 2.4 && j.story.body.s.energy >= 60); for (let i = 0; i < 130; i++) j.T.step(1 / 30); assert.equal(j.T.stride, 1.6); assert.equal(gifted('dian').T.stride, 1);
  const p = k => { const q = posture('dance', {}, k / 10, beat('legong', k / 10), 1, { dance: 'legong' }); return Object.entries(q).filter(([, v]) => typeof v === 'number'); }; for (let k = 0; k < 90; k++) for (const [n, x] of p(k)) assert.ok(Number.isFinite(x) && Math.abs(x) < 3.3, `legong.${n} = ${x}`);
});

test('five kulkul bring two pecalang who part people, and only then is one fined', () => {
  const w = two(0.05); w.T.go(w.n, 'strike'); w.run(1.2); w.story.watch.raise(5, 'fight');
  assert.ok(w.T.scuffle.guards, 'they are on their way'); assert.ok(!w.told.some(t => /pull you apart/.test(t))); assert.equal(w.T.cast([[]]).length, 2);
  w.run(9); assert.ok(w.told.some(t => /pull you apart/.test(t))); assert.ok(!w.T.scuffle.on); w.run(20); assert.equal(w.T.scuffle.guards, null, 'and they leave');
});

test('nobody lays a hand on the elders, those at prayer or those met under their real first name', async () => {
  for (const o of [{ soul: { real: true } }, { old: true }]) { const w = two(0.5, o), ids = w.T.menu().map(m => m.id); assert.ok(!ids.includes('shove') && !ids.includes('strike') && ids.includes('invite')); }
  assert.ok(spared({ soul: { job: 'village priest' } })); assert.ok(spared({ soul: { young: true } })); assert.ok(two(0.5).T.menu().some(m => m.id === 'strike'));
  const { neighbours, regulars } = JSON.parse(fs.readFileSync(new URL('../web/island/data/cities/biaung/people.json', import.meta.url))); const real = [...neighbours.filter(n => n.soul.real), ...regulars.filter(r => r.real)].map(p => p.name);
  for (const name of ['Arik', 'Olin', 'Oka', 'Redo', 'Noé', 'Elsa', 'Tomas', 'Marijeanne', 'Pakde', 'Pak Mangku']) assert.ok(real.includes(name), name);
});

/// Somebody with a bag, before `near`, at a table or not: what the wheel asks them.
function hungry(bag = {}, { near = null, thanks = 'tip', shop = false, table = null } = {}) {
  const did = [], eco = { hold: id => bag[id] || 0 }, st = { near, town: { thanks: { [near?.id]: thanks } }, render: (n, d) => did.push(d), city: { table, drawer: { show: d => did.push(d) } }, bazaar: { eco, shops: shop ? { [near.id]: {} } : {}, taste: id => did.push(id), shop: () => 'shop', tips: () => 'tips', give: () => 'give' } };
  return { st, did, by: Object.fromEntries(needs(st).map(o => [o.id, o])) };
}

test('hens and cocks: whole bodies that stand on their feet, a cock taller and with a longer tail, light enough across a yard', async () => {
  const { PLUMES, fowlShape, hatch } = await import('../web/island/js/fowlform.js'), size = {};
  for (const kind of Object.keys(PLUMES)) for (const fine of [true, false]) {
    const s = fowlShape(kind, fine), n = s.vertices.length / 13, at = (i, k) => s.vertices[i * 13 + k], all = k => Array.from({ length: n }, (_, i) => at(i, k)); assert.ok(s.vertices.every(Number.isFinite) && n < 65536 && s.uvs.length === n * 2); assert.ok(s.indices.every(i => i < n));
    assert.ok(s.indices.length / 3 < (fine ? 11000 : 5000), `${kind}: ${s.indices.length / 3} triangles`); const y = all(1), z = all(2); assert.ok(Math.min(...y) >= 0 && Math.min(...y) < 0.004, 'on the ground'); for (const k of [6, 7, 8]) assert.ok(all(k).every(v => v >= 0 && v <= 1.05), 'a colour'); assert.ok(new Set(all(10)).size >= 6, 'body, head, legs, wings and tail each follow a bone');
    let out = 0, many_ = 0; for (let i = 0; i < n; i++) if (at(i, 10) === 7 || at(i, 10) === 8) { many_++; if (at(i, 3) * (at(i, 10) === 7 ? 1 : -1) > 0) out++; } assert.ok(out > many_ * 0.93, `${kind}: ${out} of ${many_} of the wings look outwards`);
    if (fine) size[kind] = [Math.max(...y), -Math.min(...z)];
  }
  assert.ok(size.jago[0] > size.red[0] + 0.03 && size.jago[1] > size.red[1] + 0.04, JSON.stringify(size)); assert.ok((await hatch('white', 2)).indices.length > 5000, 'made here when there is no worker');
});

test('however many people eat round a stall, somebody keeps it', async () => {
  const { Streetlife } = await import('../web/island/js/streetlife.js');
  const post = (kind, x, z) => ({ kind, x, z, people: [{ x, z, h: 0 }] }), where = { posts: [...Array.from({ length: 14 }, (_, i) => post('table', Math.sin(i) * 4, Math.cos(i) * 4)), post('seller', 17, 0), post('keeper', 60, 0)] };
  const story = { open: () => true, sky: 'day', w: { traffic: null }, cam: { yaw: 0 }, sound: { play() {} } }, L = new Streetlife(story, where, new Population(), { stools: 1, walkers: 0, calls: 0, crossings: 0 }, () => 0.4); L.traffic = () => {}; L.tides.clock = () => new Date(2026, 11, 28, 12);
  L.step(1 / 60, 1000, [0, 0], null, false, 9); const kinds = L.about.map(p => p.post.kind); assert.ok(kinds.length >= 9 && kinds.length <= 10); assert.ok(kinds.includes('seller') && kinds.includes('table') && !kinds.includes('keeper'), kinds.join());
});

test('eat, drink and pay: what is in the bag or on the table, whoever sells or helped; and a reason when there is none', () => {
  const none = hungry(); for (const id of ['eat', 'drink', 'pay']) assert.ok(!none.by[id].go && none.by[id].note.length > 8, id);
  const bag = hungry({ pisang: 2, bir: 1, air: 1 }); bag.by.eat.go(); bag.by.drink.go(); assert.deepEqual(bag.did, ['pisang', 'air'], 'water before beer'); assert.equal(inBag({ hold: id => id === 'bir' }, 'drink'), 'bir');
  const who = { id: 'ayu', name: 'Ayu', role: 'cook' }; for (const [o, said] of [[{ shop: true }, 'shop'], [{}, 'tips'], [{ thanks: 'temple' }, 'give']]) { const w = hungry({}, { near: who, ...o }); w.by.pay.go(); assert.deepEqual(w.did, [said]); }
  assert.ok(!hungry({}, { near: who, thanks: 'none' }).by.pay.go);
  const press = [], table = { now: { act: null, plates: [{ id: 'nasi', state: 'table', left: 1 }, { id: 'jeruk', state: 'kitchen', left: 1 }] }, verb: () => 'Eat', press: v => press.push(v), total: () => 47000, settle: () => press.push('settle'), menu: () => 'menu' };
  const sat = hungry({ air: 1 }, { table }); sat.by.eat.go(); sat.by.pay.go(); assert.deepEqual(press, ['Eat', 'settle']); sat.by.drink.go(); assert.deepEqual(sat.did, ['menu'], 'not one’s own bottle at a table');
  table.now.act = {}; const full = hungry({}, { table }); assert.ok(!full.by.eat.go && !full.by.drink.go, 'one mouthful at a time');
});

test('what one can do: everybody’s words in one window, and a finger or a stick finds each', () => {
  for (const o of [{}, { old: true }]) {
    const w = two(0.5, o), wants = hungry().st, list = ring(w.T.menu(), needs(wants)); assert.deepEqual(list.slice(0, 4).map(x => x.id), ['wave', 'eat', 'drink', 'pay']); assert.ok(list.length <= 10 && list.filter(x => x.id === 'dance')[0].sub.length >= 3, list.map(x => x.id).join());
    const all = new Set(list.flatMap(x => (x.sub || [x]).map(k => k.id))); for (const m of w.T.menu()) assert.ok(all.has(m.id), m.id + ' can be reached');
    const at = list.map((_, i) => ({ x: -190 + (i % 2) * 150, y: -60 - Math.floor(i / 2) * 55, w: 140, h: 48 })); at.forEach((b, i) => { assert.equal(meant(at, b.x, b.y), i); assert.equal(meant(at, b.x + 60, b.y + 20), i, 'anywhere on it'); }); assert.equal(meant(at, 5, -8), -1, 'still on the button'); assert.equal(meant(at, -190, 90), -1);
    const seen = new Set(); for (let k = 0, i = -1; k < 12; k++) { i = stepped(list.length, 2, i, k % 2 ? 0 : -1, k % 2 ? -1 : 0); seen.add(i); assert.ok(i >= 0 && i < list.length); } assert.ok(seen.size >= 4); assert.equal(stepped(7, 2, -1, 1, 0), 6, 'next to the thumb'); assert.equal(stepped(7, 2, 5, 0, 1), 6); assert.equal(stepped(7, 2, 1, 1, 0), 1, 'it stops at the edge'); assert.equal(stepped(0, 2, -1, 1, 0), -1);
  }
  const w = two(0.5); w.story.uproar = { loud: true }; assert.equal(ring(w.T.menu(), needs(hungry().st))[0].id, 'sorry');
  assert.deepEqual(two(0.5).T.menu().filter(m => m.sway).map(m => m.id), ['invite', 'groove', 'club', 'joged']);
});

test('a pad: its sticks walk and look, its buttons are the game’s keys, and nothing stays held when it goes', () => {
  assert.deepEqual(pushed(0.1, 0.1), [0, 0]); assert.ok(Math.abs(Math.hypot(...pushed(1, 0)) - 1) < 1e-9 && Math.hypot(...pushed(0.5, 0.5)) < 1); const small = pushed(0.3, 0); assert.ok(small[0] > 0 && small[0] < 0.2, 'it starts softly');
  const keys = [], pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; let there = [null, pad]; const looks = [];
  const story = { w: { stick: { x: 0, y: 0 } }, look: (a, b) => looks.push([a, b]), together: { show: on => keys.push('wheel ' + on), point: () => {}, let: () => keys.push('let') }, drive: { riding: null } };
  const P = new Pad(story, { getGamepads: () => there }, (code, down) => keys.push((down ? '+' : '-') + code)), press = (i, on) => { pad.buttons[i] = { pressed: on, value: on ? 1 : 0 }; P.step(1 / 60); };
  assert.equal(P.step(1 / 60), false, 'left alone it does nothing'); pad.axes = [0, -1, 0.9, 0]; assert.equal(P.step(1 / 60), true); assert.ok(story.w.stick.y < -0.99); assert.ok(looks[0][0] > 0.02 && looks[0][1] === 0);
  pad.axes = [0, 0, 0, 0]; P.step(1 / 60); assert.equal(story.w.stick.y, 0, 'let go, one stands'); story.w.stick.y = -0.5; P.step(1 / 60); assert.equal(story.w.stick.y, -0.5, 'a finger on the other stick is left alone');
  press(0, true); P.step(1 / 60); press(0, false); assert.deepEqual(keys.splice(0), ['+KeyE', '-KeyE'], 'once, however long it is held');
  press(7, true); assert.deepEqual(keys.splice(0), ['+ShiftLeft']); story.drive.riding = {}; P.step(1 / 60); assert.deepEqual(keys.splice(0).sort(), ['+KeyW', '-ShiftLeft'], 'at the wheel the trigger drives');
  press(3, true); press(3, false); assert.deepEqual(keys.splice(0), ['wheel true', 'let']); story.together.scuffle = { on: true }; press(3, true); press(3, false); assert.deepEqual(keys.splice(0), ['+KeyF', '-KeyF'], 'one’s guard, in a fight'); story.together.scuffle = null; there = []; pad.axes = [1, 0, 0, 0]; P.mine = true; P.step(1 / 60); assert.deepEqual(keys.splice(0), ['-KeyW']); assert.equal(story.w.stick.x, 0);
  assert.equal(new Pad(story, { getGamepads() { throw new Error('not here'); } }).step(1 / 60), false);
});

test('one dances with whoever says yes, and they go back to what they did', () => {
  const w = two(0.6); w.T.invite(w.n, true); w.run(2); assert.equal(w.T.dancing.with.pose.state, 'dance'); assert.equal(w.T.body(false).state, 'dance'); assert.equal(w.T.body(true), null, 'walking off one walks'); assert.equal(w.T.verb(), 'Stop dancing');
  const d = Math.hypot(w.T.partner.x - w.story.s.x, w.T.partner.z - w.story.s.z); assert.ok(d > 0.5 && d < 1, 'close: ' + d); w.T.enough(); w.run(8); assert.equal(w.T.partner, null); assert.equal(w.T.leaving.length, 0);
  assert.ok(!willing({ soul: { temper: { warm: 1 } }, id: 'x', regard: 50, busy: true })); assert.ok(willing({ soul: { temper: { warm: 1 } }, id: 'x', regard: 50 }));
});

test('courting: a no stays a no, trust comes first, and it is always the same for the same person', () => {
  const of = (id, regard, soul = {}) => ({ id, regard, soul: { temper: { warm: 0.6 }, ...soul }, memory: {}, dice: () => 0.4, spot: () => null }), ids = Array.from({ length: 200 }, (_, i) => 'p' + i), all = r => ids.map(id => feels(of(id, r)));
  assert.deepEqual(all(0), all(0)); assert.ok(!all(0).includes('yes') && all(40).filter(f => f === 'yes').length > 60 && all(40).includes('taken') && all(40).includes('never'));
  assert.equal(feels(of('p1', 90, { real: true })), 'apart'); assert.equal(feels({ ...of('p1', 90), old: true }), 'apart');
  const no = of(ids[all(40).indexOf('never')], 40); assert.ok(!court(no).end); const again = court(no); assert.ok(again.end && again.deeds.includes('insist'));
  const yes = of(ids[all(40).indexOf('yes')], 40); assert.deepEqual(court(yes).deeds, ['charm']); assert.ok(court(yes).court);
});

test('a step in a quarrel goes past whoever stands by, or round them, and never into a wall', () => {
  const at = (crowd, wall = () => false) => { const s = Object.create(Story.prototype); Object.defineProperty(s, 'crowd', { value: crowd }); return Object.assign(s, { s: { x: 0, z: 0 }, w: { redraw() {} }, roam: { passes: (x, z) => !wall(x, z) } }); };
  const beside = at([{ x: 0.45, z: 0.2 }]); assert.ok(!beside.free(0.12, 0), 'on a walk one does not go through people'); for (let i = 0; i < 8; i++) beside.shoved(0.1, 0); assert.ok(beside.s.x > 0.6, 'past them: ' + beside.s.x);
  const before = at([{ x: 0.6, z: 0 }]); for (let i = 0; i < 14; i++) before.shoved(0.1, 0); assert.ok(before.s.x > 0.7 && Math.abs(before.s.z) > 0.2, 'round them: ' + [before.s.x, before.s.z]);
  const shut = at([], x => x > 0.35); for (let i = 0; i < 14; i++) shut.shoved(0.1, 0); assert.ok(shut.s.x <= 0.35, 'not into a wall');
});

// ------------------------------------------------------------------------------------------------ bodies and wheels

test('nobody passes through anybody: bodies that meet part softly, whoever cannot move stays, and an empty place takes one back', () => {
  const one = (n, x, z, more) => ({ n, x, z, r: GIRTH.person, w: 1, y: 0, ...more }), run = (list, s, each = () => {}) => { let least = Infinity, jump = 0; for (let t = 0; t < s; t += 1 / 60) { each(1 / 60); part(list, 1 / 60); for (const b of list) { b.x += b.px; b.z += b.pz; jump = Math.max(jump, Math.hypot(b.px, b.pz)); } for (const a of list) for (const b of list) if (a.n < b.n) least = Math.min(least, Math.hypot(a.x - b.x, a.z - b.z)); } return { least, jump }; };
  // two who walk straight at each other: they go round, and both get there
  const a = one(0, -2, 0, { go: true }), b = one(1, 2, 0, { go: true }), { least } = run([a, b], 4, dt => { a.x += 1.3 * dt; b.x -= 1.3 * dt; }); assert.ok(least > GIRTH.person * 1.2, `${least} m between them`); assert.ok(a.x > 2 && b.x < -2 && Math.abs(a.z) < 1, `${a.x}, ${b.x}`);
  // a crowd in one spot opens up; somebody seated does not move
  const seat = one(0, 0, 0, { w: 0 }), crowd = [seat, ...Array.from({ length: 14 }, (_, i) => one(i + 1, Math.sin(i) * 0.3, Math.cos(i * 1.7) * 0.3))]; run(crowd, 3); assert.ok(seat.x === 0 && seat.z === 0);
  for (const p of crowd) for (const q of crowd) if (p.n < q.n) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > GIRTH.person * 2 - 0.04, 'still in one another');
  // on a bridge over the lane, or arm in arm: not in each other's way
  const up = one(0, 0, 0, { y: 3 }), down = one(1, 0.1, 0); run([up, down], 1); assert.ok(down.x === 0.1); const l = one(0, 0, 0), m = one(1, 0.3, 0, { with: l }); run([l, m], 1); assert.ok(m.x === 0.3);
});

/// Bodies in an open place: `people` as the crew draws them, the visitor first.
function bodied(people, more = {}) {
  const s = { s: { x: people[0].x, z: people[0].z }, now: 1000, open: () => true, slide(dx, dz) { this.s.x += dx; this.s.z += dz; }, fauna: { can: () => true }, ...more }, b = new Bodies(s), dt = 1 / 60;
  const tick = (move = () => {}, animals = []) => { s.now += dt * 1000; for (const p of people) { p.x = p.px ?? p.x; p.z = p.pz ?? p.z; } people[0].x = s.s.x; people[0].z = s.s.z; move(dt); for (const p of people) { p.px = p.x; p.pz = p.z; p.state = 'idle'; } b.step(dt, people, animals); return b; };
  return { s, b, tick, dt };
}

test('the visitor meets people, dogs and wheels: solid, never stuck; a scooter that comes slowly is stepped away from, a fast one hurts, and a real person never falls', () => {
  const you = { x: 0, z: 0 }, ayu = { x: 0.2, z: 0, npc: { id: 'ayu' } }, w = bodied([you, ayu]); for (let i = 0; i < 90; i++) w.tick(); assert.ok(Math.hypot(w.s.s.x - (ayu.px + w.b.shift('ayu')[0]), w.s.s.z - (ayu.pz + w.b.shift('ayu')[1])) > 0.5, 'they stand in each other');
  assert.ok(w.b.blocks(w.s.s.x * 0 + ayu.x, ayu.z, w.s.s.x, w.s.s.z), 'into somebody'); const dx = w.s.s.x - ayu.x, dz = w.s.s.z - ayu.z; assert.ok(!w.b.blocks(w.s.s.x + dx, w.s.s.z + dz, w.s.s.x, w.s.s.z), 'away from them');
  const dog = { kind: 'dog', x: 5, z: 0, heading: 0 }, tail = { kind: 'dog', x: 5.1, z: 0, act: 'sleep', heading: 0 }, d = bodied([{ x: 4.95, z: 0.05 }]); for (let i = 0; i < 90; i++) d.tick(() => {}, [dog, tail]); assert.ok(tail.x === 5.1 && Math.hypot(dog.x - tail.x, dog.z - tail.z) > GIRTH.dog * 1.7, 'a dog in a dog');
  // a scooter from the south towards somebody
  const hit = (v, person, seconds = 3) => { const st = bodied([{ x: 30, z: 0 }, person]); let z = 9, worst = 0; for (let i = 0; i < seconds * 60; i++) { st.tick(); const z0 = z; z -= v / 60; worst = Math.max(worst, st.b.meet(boxOf(0, z, 0, footing(machine('scooter', 0, 0, 0)), v, WEIGHT.scooter), 0, z0, 1 / 60)?.level || 0); } return { worst, ...st }; };
  assert.equal(hit(3, { x: 0.1, z: 0, npc: { id: 'a' } }).worst, 0, 'one steps aside in time'); assert.equal(hit(11, { x: 0.1, z: -9, heading: Math.PI, npc: { id: 'a' } }).worst, 0, 'one sees it come'); const seated = { x: 0.1, z: 0, seat: {}, npc: { id: 'b' } }; assert.ok(hit(10, seated).worst === 1, 'held: only shaken');
  const fast = hit(13, { x: 0.05, z: 0, npc: { id: 'c' } }, 1.1); assert.ok(fast.worst >= 2 && fast.b.lying(...['x', 'z'].map((k, i) => fast.b.list.find(b => b.id === 'c')[k])), `level ${fast.worst}`); assert.ok(/[A-Za-z]/.test(fast.b.said.text));
  assert.ok(hit(13, { x: 0.05, z: 0, npc: { id: 'd', real: true } }, 1.1).worst <= 1, 'a real person never falls');
});

test('what stops wheels is something one sees: outlines and things between the hubs and the roof, not a slab, a canopy or a box round a yard', () => {
  const ring = [[0, 0], [10, 0], [10, 6], [0, 6]], yard = [[20, 0], [40, 0], [40, 20], [20, 20]], hut = [[60, 0], [66, 0], [66, 6], [60, 6]], rings = [ring, yard, hut, ring.map(([x, z]) => [100 - x, z])], coords = rings.flat(2), starts = [0, 4, 8, 12, 16];
  const things = [{ x: 0, z: 30, ux: 1, uz: 0, hw: 1, hd: 1, y: 0, top: SILL - 0.04 }, { x: 10, z: 30, ux: 1, uz: 0, hw: 1, hd: 1, y: ROOF + 0.1, top: 1 }, { x: 20, z: 30, ux: 1, uz: 0, hw: 1, hd: 1, y: 0, top: 1 }, { x: 30, z: 30, r: 0.2, y: 0, top: 4 }, { x: 40, z: 30, r: 2, y: 0, top: 4, leaves: true }];
  const story = { w: { ground: () => 0, streets: { pick: { heights: [4, 0, 4, 4], bases: [0, 0, 3, 0], starts, coords } }, eachRing: (x, z, r, visit) => rings.forEach((_, i) => visit(coords, starts[i], starts[i + 1], i)) }, obstacles: { near: (x, z) => things.filter(o => Math.hypot(o.x - x, o.z - z) < 16) } };
  const W = new Wheels(story, { rolling: [], fleet: new Map(), lots: [], riding: null }), half = [0.92, 0.25], at = (x, z, h = 0) => W.hits(x, z, h, half).map(c => c.what);
  assert.ok(at(5, 0.4).includes('house') && at(95, 0.4).includes('house')); assert.deepEqual(at(5, -1.2), []); assert.deepEqual(at(20.1, 8), [], 'the edge of a yard'); assert.deepEqual(at(60, 3), [], 'under a hut on stilts');
  assert.deepEqual([at(0, 30), at(10, 30), at(40, 30)], [[], [], []], 'a slab, a canopy, a crown'); assert.ok(at(20, 28.5).includes('thing') && at(30, 29.2).includes('thing'));
  for (const c of W.hits(5, 0.4, 0, half)) assert.ok(c.nz < -0.9 && c.deep < 2, 'one comes out on the side of the street');
  assert.ok(W.outlines(5, 0).some(([what, line]) => what === 'house' && line.length === 5));
});

// ------------------------------------------------------------------------------------------------ the whole island

const buffered = async f => { const b = fs.readFileSync(inWeb(f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
let island = null, houseMap = null;
/// The island, a worker that makes ground, and `open(lat, lon, frame)`: the country round a point as the worker makes it.
const theIsland = () => (island ||= (async () => {
  const { Land } = await import('../web/island/js/land.js'), land = await Land.open(buffered), box = vm.createContext({ module: { exports: {} }, console, performance, TextDecoder });
  box.importScripts = (...f) => f.forEach(n => vm.runInContext(read('js/' + n), box)); vm.runInContext(read('js/worker.js') + '\n;module.exports.parse = parse; module.exports.country = { housesOf, readTile };', box); const { build, parse } = box.module.exports; houseMap = () => box.module.exports.country;
  const open = async (u, frame) => { const ground = await land.ground(u, frame); return { ground, geo: build(null, 'denpasar', [], null, true, ground) }; };
  return { land, build, parse, open };
})());

test('the map of the island: every town lies where its own files say, and everything has a name of its own', async () => {
  const { land } = await theIsland(); assert.deepEqual(land.towns.map(t => t.id).sort(), Object.keys(TOWNS).sort());
  for (const t of land.towns) {
    const { area } = TOWNS[t.id], meta = BARE.includes(t.id) ? TOWNS[t.id] : JSON.parse(read(groundOf(t.id) + '.json')); assert.deepEqual(t.area, [area.minX, area.minZ, area.maxX, area.maxZ], t.id); assert.deepEqual(t.at, land.at(...meta.anchor), t.id); assert.equal(t.lat, meta.anchor[0]);
    const frame = land.frame(t.at, t.lat), mid = frame.from((area.minX + area.maxX) / 2, (area.minZ + area.maxZ) / 2), by = land.townBy(mid); assert.ok(by.id === t.id && by.d < 0, `${t.id}: ${JSON.stringify(by)}`);
    const [x, z] = frame.to(frame.from(812.4, -355.1)); assert.ok(Math.abs(x - 812.4) < 1e-6 && Math.abs(z + 355.1) < 1e-6); assert.ok(land.dry(frame.from(TOWNS[t.id].start.x, TOWNS[t.id].start.z)), `${t.id}: one arrives on land`);
  }
  for (const [name, lat, lon] of [['Ubud', -8.5069, 115.2625], ['Lovina', -8.166, 115.025], ['Kintamani', -8.24, 115.33]]) assert.ok(land.dry(land.at(lat, lon)), `${name} is on land`);
  for (const [lat, lon] of [[-8.9, 114.7], [-8.05, 114.9], [-8.75, 115.32]]) assert.ok(!land.dry(land.at(lat, lon)) && land.dry(land.shore(land.at(lat, lon))), `${lat}, ${lon} is at sea, and one gets off on the shore`);
  assert.ok(land.height(land.at(-8.3433, 115.5071)) > 2500, 'Agung stands high'); assert.ok(land.places.length > 1000 && land.places.every(p => p[3].trim() === p[3] && p[3].length));
  const { near } = await import('../web/island/js/land.js').then(() => ({ near: land.near(land.at(-8.8005, 115.2345), 3) })); assert.ok(near && near.d < 5000);
  const trade = /\b(hotel|resort|villa|spa|caf[eé]|restaurant|bar|club|shop|store|mart|homestay|guest ?house|hostel|rental|tours?)\b/i; for (const p of land.sights) assert.ok(!trade.test(JSON.stringify(p)), `a business by its name: ${JSON.stringify(p)}`);
});

test('a tile of the island is read the same by the map and by the worker, and none is missing or too heavy', async () => {
  const { land } = await theIsland(), { plan, SIDE } = await import('../web/island/js/land.js'); let n = 0, all = 0;
  for (let j = 0; j < land.grid.high; j++) for (let i = 0; i < land.grid.wide; i++) { const file = inWeb(`data/bali/t/${i}_${j}.bin`); assert.equal(fs.existsSync(file), land.has(i, j), `${i}_${j}`); if (land.has(i, j)) { n++; const size = fs.statSync(file).size; all += size; assert.ok(size < 320e3, `${i}_${j}: ${size}`); } }
  assert.ok(n > 1000 && all < 34e6, `${n} tiles, ${(all / 1e6).toFixed(1)} MB`);
  const u = land.at(-8.5069, 115.2625), key = [Math.floor(u[0] / SIDE), Math.floor(u[1] / SIDE)], drawn = plan(await buffered(`data/bali/t/${key.join('_')}.bin`)); assert.ok(drawn.houses.length > 500 && drawn.streets.length > 50 && drawn.greens.length > 5);
  const { geo, ground } = await (await theIsland()).open(u), { ox, oy, kx, kz } = ground, starts = geo.pick.starts, seen = new Set();
  for (let i = 0; i + 1 < starts.length; i++) { let x = 0, z = 0; const c = starts[i + 1] - starts[i]; for (let k = starts[i]; k < starts[i + 1]; k++) { x += geo.pick.coords[k * 2] / c; z += geo.pick.coords[k * 2 + 1] / c; } seen.add(`${Math.round(x / 4)}_${Math.round(z / 4)}`); }
  let close = 0, found = 0;
  for (const h of drawn.houses) { let x = 0, y = 0; for (let k = 0; k < h.length; k += 2) { x += h[k] / (h.length / 2); y += h[k + 1] / (h.length / 2); } const px = (key[0] * SIDE + x - ox) * kx, pz = (oy - key[1] * SIDE - y) * kz; if (Math.abs(px - ground.cx) > 500 || Math.abs(pz - ground.cz) > 500) continue; close++;
    const [a, b] = [Math.round(px / 4), Math.round(pz / 4)]; if ([-1, 0, 1].some(m => [-1, 0, 1].some(q => seen.has(`${a + m}_${b + q}`)))) found++; }
  assert.ok(close > 200 && found / close > 0.97, `${found} houses of the map out of ${close} stand on the ground`);
});

test('from one ground to the next nothing moves: the same houses, heights, streets and things by the road', async () => {
  const { land, open } = await theIsland(), u = land.at(-8.5170, 115.2640), one = await open(u), frame = land.frame(u), two = await open(frame.from(330, -120), frame), { groundFrom } = await import('../web/island/js/making.js');
  const near = (x, z) => Math.abs(x) < 420 && Math.abs(z) < 420 && Math.abs(x - 330) < 420 && Math.abs(z + 120) < 420, close = (x, z) => near(x, z);
  const houses = ({ geo: { pick } }) => { const out = []; for (let i = 0; i + 1 < pick.starts.length; i++) { const x = pick.coords[pick.starts[i] * 2], z = pick.coords[pick.starts[i] * 2 + 1]; if (close(x, z)) out.push([x.toFixed(1), z.toFixed(1), pick.heights[i].toFixed(1)].join()); } return out.sort(); };
  const things = ({ geo: { props } }) => Object.entries(props).flatMap(([k, v]) => { const out = []; for (let i = 0; i + 6 < v.length; i += 7) if (close(v[i], v[i + 2])) out.push([k, v[i].toFixed(1), v[i + 2].toFixed(1)].join()); return out; }).sort();
  const lanes = ({ geo: { lanes: l } }) => { const out = []; for (let i = 0; i < l.kinds.length; i++) for (let k = l.starts[i]; k < l.starts[i + 1]; k++) if (close(l.coords[k * 2], l.coords[k * 2 + 1])) out.push([l.kinds[i], l.coords[k * 2].toFixed(1), l.coords[k * 2 + 1].toFixed(1)].join()); return out.sort(); };
  assert.ok(houses(one).length > 60 && lanes(one).length > 40, `${houses(one).length} houses, ${lanes(one).length} points of streets`); assert.deepEqual(houses(two), houses(one)); assert.deepEqual(lanes(two), lanes(one));
  const a = things(one), b = new Set(things(two)), same = a.filter(k => b.has(k)).length; assert.ok(a.length > 100 && same / a.length > 0.97, `${same} of ${a.length} things by the road where they were`);
  const [h1, h2] = [one, two].map(g => groundFrom(g.geo.terrain)); for (let x = -80; x <= 400; x += 37) for (let z = -400; z <= 250; z += 41) assert.ok(Math.abs(h1(x, z) - h2(x, z)) < 0.05, `${x}, ${z}: ${h1(x, z)} then ${h2(x, z)}`);
});

test('a town keeps its own ground, and the country begins where that ends', async () => {
  const { land, build, parse } = await theIsland(), { joined: together } = await import('../web/island/js/making.js'), { lengthen } = await import('../web/island/js/coast.js'), { getLookProfile } = await import('../web/island/js/look.js');
  for (const id of ['Seminyak', 'Canggu']) {
    const town = TOWNS[id], buffer = await buffered(groundOf(id) + '.bin'), meta = JSON.parse(read(groundOf(id) + '.json')), frame = land.frame(land.at(...meta.anchor), meta.anchor[0]), g = await land.around(frame, town.area);
    const own = build(buffer.slice(0), 'denpasar', meta.pois, getLookProfile('denpasar', id), true), before = own.pick.heights.length, round = build(null, 'denpasar', [], null, true, { ...g, town: parse(buffer) }), all = together(own, round), n = all.pick.heights.length;
    assert.ok(n > before + 500 && all.pick.starts.length === n + 1 && all.pick.starts[n] === all.pick.coords.length / 2 && all.pick.bases.length === n, `${id}: ${before} houses, then ${n}`);
    assert.deepEqual([...all.pick.heights.subarray(0, before)], [...own.pick.heights]); assert.ok(all.lanes.starts.length === all.lanes.kinds.length + 1 && all.lanes.starts.at(-1) === all.lanes.coords.length / 2);
    const { coords, starts } = all.pick, mid = i => { let x = 0, z = 0; for (let k = starts[i]; k < starts[i + 1]; k++) { x += coords[k * 2] / (starts[i + 1] - starts[i]); z += coords[k * 2 + 1] / (starts[i + 1] - starts[i]); } return [x, z]; };
    const within = ([x, z], i) => { let hit = false; for (let k = starts[i], q = starts[i + 1] - 1; k < starts[i + 1]; q = k++) { const [ax, az, bx, bz] = [coords[k * 2], coords[k * 2 + 1], coords[q * 2], coords[q * 2 + 1]]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) hit = !hit; } return hit; };
    const cells = new Map(), cell = (x, z) => `${Math.floor(x / 20)}_${Math.floor(z / 20)}`; for (let i = 0; i < before; i++) { const k = cell(...mid(i)); cells.set(k, [...cells.get(k) || [], i]); }
    let twice = 0; for (let i = before; i < n; i++) { const m = mid(i); if ([-20, 0, 20].some(a => [-20, 0, 20].some(b => (cells.get(cell(m[0] + a, m[1] + b)) || []).some(k => within(m, k))))) twice++; } assert.ok(twice <= 3, `${id}: ${twice} houses of the country stand in one of the town's`);
    if (town.coast?.line) { const line = lengthen(town.coast.line, g.coast, frame.to, -2500, 2500); for (let i = 1; i < line.length; i++) assert.ok(line[i][0] > line[i - 1][0] && Math.abs(line[i][1] - line[i - 1][1]) < 260, `${id}: the shore at ${line[i]}`); assert.ok(line.length > town.coast.line.length && line[0][0] < town.area.minZ - 600 && line.at(-1)[0] > town.area.maxZ + 600); }
  }
});

test('wherever one goes on the island there is a town for the engine: a name, a way in, a light, and a shore where there is one', async () => {
  const { land, open } = await theIsland(), { countryside, horizon } = await import('../web/island/js/countryside.js'), { heightOf } = await import('../web/island/js/making.js');
  for (const [lat, lon, name, coast] of [[-8.5069, 115.2625, 'Ubud', null], [-8.7765, 115.1665, 'Jimbaran', { reef: 0, breaks: 0 }], [-8.8005, 115.2345, null, { reef: 480 }], [-8.5655, 115.4445, 'Kusamba', { breaks: 32 }], [-8.1588, 115.0262, null, { reef: 260 }], [-8.2570, 115.4050, null, null]]) {
    const u = land.at(lat, lon), { ground, geo } = await open(u), town = countryside(land, ground, geo), where = `${lat}, ${lon} (${town.name})`; assert.equal(town.id, HOME); if (name) assert.equal(town.name, name);
    assert.ok(town.name && Math.hypot(town.start.x - ground.cx, town.start.z - ground.cz) < 700 && Number.isFinite(town.start.yaw), where); for (const p of Object.values(town.places)) assert.ok(p.name && PLACE_KINDS.includes(p.kind), `${where}: ${p.kind}`);
    assert.equal(!!town.coast, !!coast, where); if (!coast) continue;
    const shore = new Coast(town.coast, town.area, geo.water); assert.ok(shore.known && (shore.reef || 0) === (coast.reef || 0) && (shore.breaks || 0) === (coast.breaks || 0), where);
    const sea = town.coast.sea.find(p => shore.off(...p) > 30); assert.ok(sea, `${where}: no open water`); const inland = new Inland(town.area, geo.water, [], []), top = heightOf({ ...geo, coast: shore, inland });
    assert.equal(top(...sea), 0, `${where}: one swims at the top of the water`); assert.ok(shore.off(town.start.x, town.start.z) < 0, `${where}: one arrives on land`);
  }
  assert.equal(horizon(land, land.at(-8.7, 114.6), 2) === null || horizon(land, land.at(-8.7, 114.6), 2).length <= 24, true); const seen = horizon(land, land.at(-8.70, 115.27), 3); assert.ok(seen.length <= 24 && seen.some(([b, h]) => (b < 60 || b > 330) && h > 1.5), 'Agung from Sanur');
});

test('the next ground is asked for in time, ahead of where one goes, and not while one stays about', async () => {
  const { onward, off, Journey } = await import('../web/island/js/journey.js'), g = { cx: 0, cz: 0 };
  assert.equal(onward(g, 0, 0, 0, 0), null); assert.equal(onward(g, 100, 50, 1.4, 0), null, 'a walk about the middle'); const next = onward(g, 380, 0, 14, 0); assert.ok(next && next[0] > 600 && Math.abs(next[1]) < 1, `ahead: ${next}`);
  const slow = [...Array(60).keys()].map(k => k * 10), from = making => slow.find(x => onward(g, x, 0, 14, 0, making)); assert.ok(from(12) < from(5) && from(5) < from(3), `the longer one takes to make, the sooner it is begun: ${[12, 5, 3].map(from)}`);
  const town = { cx: 0, cz: 0, hw: 340, hd: 440, town: 'Kota' }; assert.ok(off(town, 340, 0) === 0 && onward(town, 300, 0, 1.4, 0) === null && onward(town, 520, 0, 1.4, 0), 'one leaves a town past its edge');
  const log = [], ground = { cx: 0, cz: 0 }, story = { s: { x: 0, z: 0 }, idle: true }, page = { near: () => null, make: async at => { log.push(['make', ...at]); return { ground: { cx: at[0], cz: at[1] } }; }, swap: made => log.push(['swap', made.ground.cx]), drop: () => log.push(['drop']) }, j = new Journey(page, story);
  let now = 1000; const go = async (dx, n, at = ground) => { for (let i = 0; i < n; i++) { story.s.x += dx; now += 320; j.step(now, at); await null; await null; } };
  await go(4, 130); assert.equal(log[0][0], 'make'); assert.ok(log[0][1] > 500); const swapped = log.findIndex(l => l[0] === 'swap'); assert.ok(swapped === 1, JSON.stringify(log.slice(0, 4)));
  log.length = 0; Object.assign(story.s, { x: NaN }); const lost = new Journey(page, story); await go(0, 3); for (let i = 0; i < 6; i++) { now += 320; lost.step(now, ground); await null; } assert.ok(!log.some(l => l[0] === 'make'), 'no ground round nowhere');
  log.length = 0; story.s.x = 0; story.idle = false; const k = new Journey(page, story); now = 1e6; for (let i = 0; i < 130; i++) { story.s.x += 4; now += 320; k.step(now, ground); await null; await null; } assert.ok(!log.some(l => l[0] === 'swap'), 'never in the middle of something');
});

test('a town is as busy with the country round it as it was alone, and nobody is counted in streets too far to see', async () => {
  const { Traffic } = await import('../web/island/js/traffic.js');
  const streets = (x0, x1) => { const out = []; for (let x = x0; x < x1; x += 50) for (let z = -1000; z < 1000; z += 100) out.push([[x, z], [x, z + 100]]); return out; };
  const lanes = list => ({ coords: new Float32Array(list.flat(2)), starts: new Uint32Array(list.length + 1).map((_, i) => i * 2), kinds: new Uint8Array(list.length).fill(2), lift: new Float32Array(list.length * 2), double: new Uint8Array(list.length) });
  const town = streets(-400, 400), all = [...town, ...streets(-4000, -400), ...streets(400, 4000)], its = { city: 'denpasar', districtId: 'canggu', ground: () => 0 }, sheet = { minX: -410, maxX: 390, minZ: -1000, maxZ: 1000 };
  const count = (T, inside) => ['cruise', 'walk', 'parked'].map(k => T.items.filter(i => (i.cruise ? 'cruise' : i.speed ? 'walk' : 'parked') === k && Math.abs(i.path.points[0][0]) <= inside).length);
  const alone = new Traffic(lanes(town), its), round = new Traffic(lanes(all), { ...its, sheet, near: { minX: -900, maxX: 900, minZ: -900, maxZ: 900 } }), lost = new Traffic(lanes(all), its);
  const [a, b, c] = [alone, round, lost].map(T => count(T, 400)); assert.ok(a.every((n, i) => n > 20 && b[i] > n * 0.85), `${a} alone, ${b} with the country`); assert.ok(c[0] < a[0] * 0.5, `and ${c} when all of it counts alike`);
  assert.ok(round.items.every(i => Math.abs(i.path.points[0][0]) <= 900) && round.items.length <= 2700); for (let k = 0; k < 40; k++) round.step(0.5); assert.ok(round.items.every(i => !i.path.away), 'and nobody drives there');
});

// ------------------------------------------------------------------------------------------------ the harbour of Sanur

const SAILING = JSON.parse(read('data/boats.json')), portOf = id => TOWNS[id].port, HARBOUR = 'Pelabuhan';

test('the boats have a timetable: hours by day, a next one until the last, a ticket that survives the save', () => {
  assert.deepEqual(checkBoats(SAILING), []); for (const [spoil, words] of [[d => { d.lines[0].every = 20; }, /how often/], [d => { d.lines[1].last = '23:00'; }, /by day/], [d => { d.lines[2].to = 'nowhere'; }, /one harbour to another/], [d => { d.onward[0].by = 'nowhere'; }, /is reached/]]) { const d = clone(SAILING); spoil(d); assert.ok(checkBoats(d).some(w => words.test(w)), String(words)); }
  assert.deepEqual(checkPort(portOf(HARBOUR), SAILING), []); assert.ok(checkPort({ ...portOf(HARBOUR), berths: [] }, SAILING).length === 1);
  const l = SAILING.lines[0], all = sailings(l); assert.ok(all.length > 4 && nextOf(l, 0) === all[0] && nextOf(l, all[0] - SHUT) === all[1] && nextOf(l, all.at(-1)) === null); assert.equal(clock(485), '8 h 05');
  assert.equal(phase(l, all[0] - STAY - 30, 10), null); assert.ok(phase(l, all[0] - 3, 10).p === -3 && phase(l, all[0] + 4, 10).p === 4);
  for (const o of SAILING.onward) assert.ok(!SAILING.lines.some(q => SAILING.harbours[q.to].short === o.name), `${o.name}: either direct or on the way`);
  assert.deepEqual(ticketOf({ line: 'penida', from: 'sanur', checked: 1, more: 2 }), { line: 'penida', from: 'sanur', checked: false }); assert.equal(ticketOf({ line: 4 }), null); assert.equal(ticketOf(null), null);
  const { port } = TOWNS[HARBOUR]; assert.ok(port.berths.every(b => SAILING.lines.some(q => q.id === b.line && q.from === port.id)) && SAILING.lines.every(q => port.berths.some(b => b.line === q.id)), 'every line has a berth');
});

test('no two boats ever meet in the harbour, whatever the hour, and each one keeps going forward, turns and stops where it should', () => {
  const port = portOf(HARBOUR), ways = port.berths.map(b => new Passage(b, port.out)), line = b => SAILING.lines.find(l => l.id === b.line);
  for (const [i, w] of ways.entries()) {
    assert.ok(w.seconds > 40 && w.seconds < 160, `${port.berths[i].line}: ${w.seconds} s to the open sea`); const moored = w.at(0, true); assert.ok(Math.abs(Math.atan2(Math.sin(moored.h - port.berths[i].heading), Math.cos(moored.h - port.berths[i].heading))) < 0.03, `${port.berths[i].line} comes in askew`); const last = w.at(0); assert.ok(Math.hypot(last.x - port.berths[i].at[0], last.z - port.berths[i].at[1]) < 0.1);
    for (const coming of [false, true]) for (let t = 0.5, last = w.at(0, coming); t < w.seconds; t += 0.5) { const p = w.at(t, coming); assert.ok(Math.hypot(p.x - last.x, p.z - last.z) < 8 && Math.abs(Math.atan2(Math.sin(p.h - last.h), Math.cos(p.h - last.h))) < 0.2, `${port.berths[i].line} jumps at ${t} s`); last = p; }
  }
  const corners = b => [[1, 1], [1, -1], [-1, -1], [-1, 1], [1, 0], [-1, 0]].map(([a, c]) => [b.x + Math.sin(b.h) * a * BOAT.long / 2 + Math.cos(b.h) * c * BOAT.half, b.z - Math.cos(b.h) * a * BOAT.long / 2 + Math.sin(b.h) * c * BOAT.half]);
  const off = (b, [x, z]) => { const dx = x - b.x, dz = z - b.z; return Math.hypot(Math.max(0, Math.abs(dx * Math.sin(b.h) - dz * Math.cos(b.h)) - BOAT.long / 2), Math.max(0, Math.abs(dx * Math.cos(b.h) + dz * Math.sin(b.h)) - BOAT.half)); };
  let near = Infinity, when = 0; for (let m = 7 * 60; m < 18 * 60; m += 0.1) {
    const at = port.berths.flatMap((b, i) => { const on = phase(line(b), m, ways[i].lag); if (!on) return []; const { p } = on; return [p < -STAY ? ways[i].at((-STAY - p) * MINUTE, true) : ways[i].at(Math.max(0, p) * MINUTE)]; });
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) if (Math.hypot(at[i].x - at[j].x, at[i].z - at[j].z) < 24) { const d = Math.min(...corners(at[i]).map(c => off(at[j], c)), ...corners(at[j]).map(c => off(at[i], c))); if (d < near) { near = d; when = m; } }
  }
  assert.ok(near > 3, `two hulls ${near.toFixed(1)} m apart at ${clock(when)}`);
});

test('what stands in a harbour is whole and light enough, and its words can be painted', () => {
  const size = {};
  for (const [name, make] of [...Object.entries(BOAT_PROPS), ['boat_board', () => BOAT_WORDS.boat_board('NUSA PENIDA;08.00-16.00/SAMPALAN;07.45-15.45')], ['boat_gate', () => BOAT_WORDS.boat_gate('DERMAGA')], ['berth_sign', () => BOAT_WORDS.berth_sign('1;SANUR')]]) {
    const m = make(), p = m.position; let low = Infinity; size[name] = m.index.length / 3; for (let i = 1; i < p.length; i += 3) low = Math.min(low, p[i]);
    assert.ok(p.every(Number.isFinite) && m.color.every(Number.isFinite) && size[name] > 0 && size[name] < 16000, `${name}: ${size[name]} triangles`); if (!/^(fastboat|kite)/.test(name)) assert.ok(low > -1.2 && low < 0.1, `${name} stands at ${low.toFixed(2)}`);
  }
  assert.ok(size.fastboat_far < size.fastboat / 4 && size.gangway_far < size.gangway / 2);
  for (const town of Object.values(TOWNS)) for (const p of town.scene.props) if (p.text && BOAT_WORDS[p.model]) assert.ok(p.text.split(/[;/]/).every(writable), p.text);
});

/// The harbour's ground as the worker makes it out of the island's map: there is no other.
let quay = null;
const theQuay = () => (quay ||= (async () => {
  const { land, build } = await theIsland(), { reserved } = await import('../web/island/js/disorder.js'), town = TOWNS[HARBOUR], frame = land.frame(land.at(...town.anchor), town.anchor[0]), ground = { ...await land.around(frame, town.area), level: true, laid: town.laid };
  const geo = build(null, 'denpasar', [], null, { plan: town.plan, keep: reserved(town), letters: null, area: town.area }, ground); return { town, geo, land, frame, ground, coast: new Coast({ ...town.coast }, town.area, geo.water, geo.decks) };
})());

test('a quarter without a file of its own stands on the island’s map: level, with its large buildings, its jetties over the water, and room round its places', async () => {
  const { town, geo, coast } = await theQuay(), { heights, coords, starts } = geo.pick, inside = i => { const x = coords[starts[i] * 2], z = coords[starts[i] * 2 + 1]; return x > town.area.minX && x < town.area.maxX && z > town.area.minZ && z < town.area.maxZ; };
  const mine = [...heights.keys()].filter(inside); assert.ok(mine.length > 900 && mine.filter(i => heights[i] > 9).length > 40, `${mine.length} houses, ${mine.filter(i => heights[i] > 9).length} of three floors or more`); assert.ok(!geo.relief, 'level ground');
  assert.ok(geo.decks.length >= 1 && geo.props.rock.length / 7 > 500, 'jetties, and the rocks of the breakwater');
  for (const b of town.port.berths) assert.ok(coast.dry(...b.step), `one stands at the berth of ${b.line}`); const [ax, az] = town.coast.piers[0][0], [bx, bz] = town.coast.piers[0].at(-1);
  for (let f = 0; f <= 1; f += 0.05) assert.ok(coast.dry(ax + (bx - ax) * f, az + (bz - az) * f), 'and walks there from the sand');
  assert.ok(!coast.dry(...town.port.berths[0].at) && coast.off(...town.port.out.at(-1)) > 60, 'the boats float');
  const plants = []; for (let i = 0; i < geo.trees.length; i += 7) plants.push([geo.trees[i], geo.trees[i + 2]]);
  for (const p of Object.values(town.places)) if (p.shown.includes('talk')) assert.ok(!plants.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 2.9), `something is planted at ${p.name}`);
  const [square] = town.laid.paved, within = (x, z) => square.reduce((c, a, i) => { const b = square[(i + square.length - 1) % square.length]; return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !c : c; }, false);
  assert.ok(!plants.some(p => within(...p)) && within(...town.port.desk) && within(town.start.x, town.start.z), 'the forecourt is clear, and one arrives on it');
});

test('the islands across the water have open sand for a landing where the boats go', async () => {
  const { land } = await theIsland(); for (const [id, h] of Object.entries(SAILING.harbours)) { const u = land.at(...h.at); if (h.town) { assert.ok(TOWNS[h.town].port.id === id); continue; } assert.ok(land.dry(u) || land.dry(land.shore(u)), id); const near = [0, 1, 2, 3, 4, 5, 6, 7].some(k => !land.dry([u[0] + Math.sin(k * Math.PI / 4) * 700, u[1] + Math.cos(k * Math.PI / 4) * 700])); assert.ok(near, `${id} is by the sea`); }
});

test('nothing grows where somebody of the story stands, in any of the towns', async () => {
  const { build } = await theIsland(), { reserved } = await import('../web/island/js/disorder.js'), { getLookProfile } = await import('../web/island/js/look.js');
  for (const id of ['Canggu', 'Seminyak', 'Kuta', 'Sanur', 'Uluwatu']) {
    const town = TOWNS[id], geo = build(await buffered(groundOf(id) + '.bin'), 'denpasar', JSON.parse(read(groundOf(id) + '.json')).pois, getLookProfile('denpasar', id), { plan: town.plan, keep: reserved(town), fronts: [], area: town.area, land: town.land, levels: town.scene.levels, lawns: town.scene.lawns, clubs: [] }); assert.ok(geo.trees.length > 7 * 500, id);
    for (const n of town.npcs) for (let i = 0; i < geo.trees.length; i += 7) assert.ok(Math.hypot(geo.trees[i] - n.x, geo.trees[i + 2] - n.z) >= 2, `${id}: a plant on ${n.id}`);
  }
});

test('a town has the houses, the fields and the woods of today’s map, none across a street, none on a place of the story', async () => {
  const { land, parse } = await theIsland(), { reserved } = await import('../web/island/js/disorder.js'), inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  const middle = r => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length], size = r => Math.abs(r.reduce((s, p, i) => { const o = r[(i + r.length - 1) % r.length]; return s + o[0] * p[1] - p[0] * o[1]; }, 0) / 2), CELL = 40, cell = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL), found = {};
  for (const id of ['Canggu', 'Seminyak', 'Kuta', 'Sanur', 'Uluwatu']) {
    const town = TOWNS[id], file = parse(await buffered(groundOf(id) + '.bin')), meta = JSON.parse(read(groundOf(id) + '.json')), frame = land.frame(land.at(...meta.anchor), meta.anchor[0]), { minX, maxX, minZ, maxZ } = town.area, round = await land.around(frame, town.area), cells = new Map();
    for (const b of file.buildings) { const r = b.rings[0]; if (r.length < 3) continue; const xs = r.map(p => p[0]), zs = r.map(p => p[1]); for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i++) for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.floor(Math.max(...zs) / CELL); j++) { const k = i * 65536 + j; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(r); } }
    const { housesOf, readTile } = houseMap(), theirs = []; for (const t of round.tiles) housesOf({ ...readTile(t.buffer), i: t.i, j: t.j }, round, (x, z) => x > minX && x < maxX && z > minZ && z < maxZ, b => theirs.push(b.rings[0]), null);
    const seen = theirs.filter(r => size(r) > 8), has = seen.filter(r => { const c = middle(r); return (cells.get(cell(...c)) || []).some(o => inRing(o, ...c) || Math.hypot(middle(o)[0] - c[0], middle(o)[1] - c[1]) < 5); }).length / seen.length; assert.ok(has > 0.9, `${id}: only ${(has * 100).toFixed(0)} % of the houses of the map`);
    for (const [x, z] of reserved(town)) assert.ok(!(cells.get(cell(x, z)) || []).some(r => inRing(r, x, z) && size(r) < 60 && r.length < 5 && id === 'Sanur'), `${id}: a house on a place of the story, ${x}, ${z}`);
    assert.ok(meta.names.every(([i, name]) => file.buildings[i] && name), `${id}: a name without its house`); assert.ok(file.terrain?.heights.length > 1000, `${id} has lost its relief`); found[id] = file.greens.reduce((o, g) => { o[g.kind] = (o[g.kind] || 0) + size(g.ring) / 1e4; return o; }, {});
  }
  assert.ok(found.Uluwatu[1] > 50, 'the woods round the temple of Uluwatu'); assert.ok(found.Sanur[2] > 5 && found.Sanur[8] > 5, 'the scrub and the beach of Sanur'); assert.ok(found.Canggu[4] > 100 && found.Canggu[3] > 15 && found.Canggu[1] > 5, 'the rice, the meadows and the river woods of Canggu');
});

// ---------------------------------------------------------------------------- the street: scenes, manners, singing (moments.js, manners.js, song.js)

const { MOMENTS, Moments, checkMoments, drawl, draw, lasts, round, rulesOf } = await import('../web/island/js/moments.js'), said = await import('../web/island/js/moment-words.js'), { Manners, FEELINGS, taken } = await import('../web/island/js/manners.js'), { SONGS, NEAR: LATE, claps, judge, score, verdict } = await import('../web/island/js/song.js');
const dicer = (seed = 11) => () => (seed = seed * 16807 % 2147483647) / 2147483647;

test('every song holds together: words, beats and notes go by the same count, and there is always time to press', () => {
  assert.equal(new Set(SONGS.map(s => s.id)).size, SONGS.length);
  for (const song of SONGS) {
    const { notes, marks, long } = score(song);
    for (const words of song.lines) { assert.ok(words.every(w => w.text && w.beats > 0 && Number.isFinite(w.step)), song.id); assert.equal(words.reduce((s, w) => s + w.beats, 0), 8, `${song.id}: a line lasts two bars`); }
    assert.equal(song.chords.length, song.lines.length * 2, song.id); assert.ok(long > 15 && long < 32, `${song.id} lasts ${long}`);
    assert.ok(marks.length >= 10); for (let i = 1; i < marks.length; i++) assert.ok(marks[i].t - marks[i - 1].t > LATE * 2, `${song.id}: two marks too close`);
    assert.ok(notes.every((n, i) => !i || n.t >= notes[i - 1].end - 1e-9));
  }
});

test('a press counts for the nearest syllable, once; and the song is judged by all of them', () => {
  const { marks } = score(SONGS[0]), done = new Map(), m = marks[3];
  assert.deepEqual(judge(marks, m.t + 0.05, done), [m, 1]); assert.deepEqual(judge(marks, m.t - 0.2, done), [m, 0.55]); assert.equal(judge(marks, m.t + LATE + 0.05, done), null);
  done.set(m, 1); assert.equal(judge(marks, m.t, done), null);
  const all = k => new Map(marks.slice(0, k).map(q => [q, 1]));
  assert.deepEqual([0, 2, Math.ceil(marks.length * 0.6), marks.length].map(k => verdict(all(k), marks)), ['hum', 'brave', 'good', 'fine']);
  for (const own of [0.1, 0.5, 0.9]) assert.ok(['hum', 'brave', 'good', 'fine'].map(how => +claps(own, 4, how)).every((v, i, l) => !i || v >= l[i - 1])); assert.ok(!claps(0, 40, 'fine'));
});

test('street scenes: never the same twice running, none the town does not want, and fights and drunks are of the evening', () => {
  const kinds = rulesOf({ kinds: { gila: 2 } }).kinds, dice = dicer(), count = sky => { const n = {}; let last = null; for (let i = 0; i < 4000; i++) { const k = draw(kinds, sky, last, dice()); assert.notEqual(k, last); n[last = k] = (n[k] || 0) + 1; } return n; }, day = count('day'), night = count('evening');
  assert.ok(!day.leavers && !night.nomads); assert.ok(night.brawl > (day.brawl || 0) * 3 && night.gila > day.gila * 2); assert.ok(night.brawl < 4000 * 0.08, `${night.brawl} fights`);
  assert.equal(draw({ ...Object.fromEntries(Object.keys(kinds).map(k => [k, 0])), party: 1 }, 'day', 'party', 0.5), null);
});

test('what a town says of its street scenes is checked, and the quiet towns stay quiet', () => {
  assert.deepEqual(checkMoments(undefined), []); assert.equal(checkMoments({ every: [90, 20] }).length, 1); assert.equal(checkMoments({ kinds: { riot: 1 } }).length, 1); assert.equal(checkMoments({ kinds: { party: -1 }, first: [1, 2] }).length, 2);
  for (const town of Object.values(TOWNS)) { assert.deepEqual(checkMoments(town.moments), []); const { every, kinds } = rulesOf(town.moments); assert.ok(every[0] >= 50, `${town.id}: not one scene after another`); assert.ok(kinds.brawl <= MOMENTS.kinds.brawl); }
  for (const id of ['Sanur', 'Biaung']) { const { kinds } = rulesOf(TOWNS[id].moments); assert.equal(kinds.brawl, 0); assert.equal(kinds.gila, 0); }
});

test('the words of the street: each said by somebody who is there, short, and naming no real person, brand or country', async () => {
  const lines = []; const walk = (v, n = 9) => { if (typeof v === 'string') lines.push(v); else if (Array.isArray(v)) { if (typeof v[0] === 'number' && typeof v[1] === 'string') { assert.ok(v[0] < n, v[1]); lines.push(v[1]); } else v.forEach(q => walk(q, n)); } else if (v && typeof v === 'object') Object.entries(v).forEach(([k, q]) => { if (k !== 'cast' && k !== 'id') walk(q, v.cast?.length || n); }); };
  for (const [k, v] of Object.entries(said)) walk(v); assert.ok(lines.length > 80, `${lines.length}`);
  for (const text of lines) { assert.ok(text.length <= 105, text); assert.ok(!/bintang|australi|russia|german|english|american|instagram|tiktok|gojek|\bgrab (bike|car)/i.test(text), text); }
  const real = ['Arik', 'Olin', 'Oka', 'Redo', 'Noé', 'Elsa', 'Tomas', 'Marijeanne', 'Pakde', 'Mangku']; for (const text of lines) assert.ok(!real.some(n => new RegExp(`(^|[^\\p{L}])${n}([^\\p{L}]|$)`, 'u').test(text)), text);
  const once = v => v.replace(/(.)\1+/g, '$1'), shouts = said.GILA.shouts; for (const text of shouts) { assert.equal(drawl(text), drawl(text)); assert.equal(once(drawl(text)), once(text)); } assert.ok(shouts.some(text => drawl(text) !== text));
});

test('people of a scene stand round, face one another, and leave each other room', () => {
  for (const n of [2, 3, 4]) { const at = round(5, -3, n, 0.7); for (const [x, z, h] of at) { const d = Math.hypot(5 - x, -3 - z); assert.ok(Math.abs(Math.sin(h) - (5 - x) / d) < 1e-6 && Math.abs(-Math.cos(h) - (-3 - z) / d) < 1e-6); } for (let i = 0; i < n; i++) for (let k = 0; k < i; k++) assert.ok(Math.hypot(at[i][0] - at[k][0], at[i][1] - at[k][1]) > 0.95, `${n}`); }
  assert.ok(lasts('Oui.') > 1 && lasts('x'.repeat(100)) < 8);
});

/// An open square with one visitor, for the scenes.
function square({ temple = 99, walls = () => true } = {}) {
  const deeds = [], stirs = [], story = { s: { x: 0, z: 0 }, heading: 0, now: 0, sky: 'day', cam: { yaw: 0 }, crowd: [], town: { id: 'T' }, open: walls, kerb: () => 0, drive: { temple: () => temple, bump: () => false, riding: false }, bonds: { touch: (id, d) => deeds.push(d), known: () => false, of: () => ({ n: 0 }), regard: () => 0, meet() {} }, sound: { play() {} }, toast() {}, act() {},
    lives: { regulars: [], spots: [], people: [], stir: k => stirs.push(k) }, pose: { eye: [0, 3, 6], target: [0, 1, 0] }, w: { ground: () => 0, occluded: (eye, x, y, z) => Math.hypot(x, z) > 13, renderer: () => ({ tier: { name: 'desktop' } }) }, stage: { company: { passers: [], procession: [], folk: null } } };
  const folk = new Population(); story.stage.company.folk = folk; const city = { story, live: true, drawer: {}, held: false, streets: null, hail: {} }, M = new Moments(city, dicer(5));
  const run = (seconds, each = () => {}) => { const modes = []; for (let k = 0; k < seconds * 30; k++) { story.now += 1000 / 30; M.step(1 / 30); each(M); const m = M.now?.mode || '-'; if (modes.at(-1) !== m) modes.push(m); if (m === '-') break; } return modes; };
  return { story, M, deeds, stirs, run };
}

test('every kind of street scene comes, is played and leaves by itself; and none is held on holy ground', () => {
  for (const kind of Object.keys(MOMENTS.kinds)) {
    const { M, run, stirs } = square(); assert.ok(M.start(kind), `${kind} starts`); const heard = new Set(), modes = run(150, () => M.parts.forEach(p => p.line && heard.add(p.line.text)));
    assert.equal(modes[0], 'come', kind); assert.ok(modes.includes('on'), `${kind}: ${modes}`); assert.equal(M.now, null, `${kind} ends: ${modes}`); assert.equal(M.parts.length, 0); assert.ok(heard.size >= 3, `${kind}: ${[...heard]}`);
    assert.equal(modes.includes('fight'), kind === 'brawl', `${kind}: ${modes}`); if (kind === 'brawl') assert.ok(stirs.includes('fight'));
  }
  assert.equal(square({ temple: 4 }).M.start('party'), false);
});

test('a dispute one calms does not turn into a fight, and is remembered', () => {
  const { M, run, deeds, story } = square(); let asked = null; story.render = (who, d) => (asked = d); story.close = () => {}; M.start('brawl'); run(60, () => { if (!asked && M.now?.mode === 'on') { const p = M.parts[0].at; Object.assign(story.s, { x: p.x + 1, z: p.z }); assert.equal(M.offer()?.label, 'Calm things down'); M.begin(); asked.choices[0].go(); } });
  assert.ok(asked && deeds.includes('mediate')); assert.ok(!M.now || M.now.mode !== 'fight'); assert.ok(M.parts.every(p => p.state !== 'guard'));
});

test('being walked into is taken lightly; again, or running, less and less; and nobody strikes for it', () => {
  let heat = 0; const says = []; for (let i = 0; i < 6; i++) { const how = taken({ heat, hot: 0.8, shy: 0.2 }); assert.ok(how.heat > heat); heat = how.heat; says.push(how.says); } assert.equal(says[0], 'brush'); assert.equal(says.at(-1), 'enough');
  assert.equal(taken({ run: true }).pose, 'startle'); assert.equal(taken({ heat: 2, hot: 0.2, shy: 0.9 }).mood, 'afraid'); assert.ok(FEELINGS.cross && FEELINGS.afraid);
  const { story } = square(), M = new Manners(story, dicer()), p = { key: 'p0.5', at: { x: 0, z: -0.9, heading: Math.PI }, state: 'walk' }; story.stage.company.passers = [p]; story.speed = 3; story.now = 1e4;
  M.step(1 / 30); const m = M.minds.get('p0.5'); assert.ok(m.says && m.pose === 'startle' && p.stops > story.now); assert.equal(M.over(p).state, 'startle'); const { heat: once } = m; M.step(1 / 30); assert.ok(m.heat <= once, 'one knock is one knock');
  story.speed = 0; story.now += 60000; M.step(1 / 30); assert.equal(M.over(p), null); assert.equal(M.feeling({ id: 'p05' }, 'p0.5'), '');
});

test('somebody whose way one bars stops, asks to pass, and goes round without walking through', () => {
  const { story } = square(), M = new Manners(story, dicer()), crowd = Object.assign(Object.create(Crowd.prototype), { met: new Map(), is: new Map(), standing: [], open: () => true, folk: new Population() }); let z = 6, near = 9, p = null, asked = false;
  for (let k = 0; k < 30 * 14; k++) { story.now += 1000 / 30; z -= 1.2 / 30; p = crowd.passer(0.5, 0.1, z, 0, 1 / 30, story.now, null, [0, 0]); story.stage.company.passers = [p]; near = Math.min(near, Math.hypot(p.at.x, p.at.z)); M.step(1 / 30); asked ||= !!M.minds.get(p.key)?.says; }
  assert.ok(asked, 'they ask'); assert.ok(near > 0.8, `came within ${near} m`); assert.ok(p.at.z < -6, `is at ${p.at.z}`); assert.ok(Math.abs(p.at.z - z) < 0.6, 'and has caught up');
});

// ------------------------------------------------------------------------------------------------ the street of the night

test('the claw takes what it is over, better in the middle, and nothing in it is rigged; a toy let go falls', async () => {
  await import('../web/island/js/streetware.js'); await import('../web/island/js/stock.js'); const { FIRM, HOLDS, REACHES, TAKES, TIME, coin, falls, lower, turn, under } = await import('../web/island/js/arcade.js'), { CLAW, toys } = await import('../web/island/js/nightware.js'), all = toys();
  assert.ok(all.length >= 10 && all.every(t => Math.abs(t.x) < CLAW.half && Math.abs(t.z) < CLAW.half && !(t.x < -0.05 && t.z > 0.05)), 'the toys lie in the box, and none on the slide');
  const go = (dx, dz, toy) => { const c = coin(); c.x = toy.x + dx; c.z = toy.z + dz; lower(c); const said = []; for (let i = 0; i < 1200 && c.phase !== 'over'; i++) { const what = turn(c, 1 / 60); if (what) said.push(what); assert.ok([c.x, c.y, c.z, c.open].every(Number.isFinite)); } assert.equal(c.phase, 'over'); return { c, said }; };
  for (const toy of all) { const { c, said } = go(0, 0, toy); assert.equal(said.join(), 'grab,won'); assert.equal(c.won, toy); }                       // right over it, it always holds
  const alone = all.find(t => all.every(o => o === t || Math.hypot(o.x - t.x, o.z - t.z) > 0.16)), off = f => { const best = [0, 1, 2, 3, 4, 5, 6, 7].map(k => [Math.sin(k) * f * REACHES, Math.cos(k) * f * REACHES]).find(([x, z]) => under({ x: alone.x + x, z: alone.z + z })?.toy === alone); return go(...best, alone).said.join(); };
  assert.equal(off(1 - (HOLDS + FIRM) / 2), 'grab,slip,lost'); assert.equal(off(1 - HOLDS * 0.5), 'miss,lost');
  const slow = coin(); let t = 0; while (slow.phase === 'aim' && t++ < 60 * 60) turn(slow, 1 / 60, 1, 1); assert.ok(Math.abs(t / 60 - TIME) < 0.1 && slow.x <= CLAW.half && slow.z >= -CLAW.half, 'it comes down by itself, and never leaves its box');
  const f = { y: 1.5, v: 0 }; let last = 2; for (let i = 0; i < 60; i++) { falls(f, 1 / 60); assert.ok(f.y <= last); last = f.y; } assert.equal(f.y, CLAW.floor); assert.ok(Object.values(TAKES).every(v => v > 0.3 && v < 2));
});

test('the light of the cabinets: it stays on its row, a good eye goes through all of it, and three misses are the end', async () => {
  const { LIVES, ROUNDS, TABLE, light, place, play, press, width } = await import('../web/island/js/arcade.js'), dice = dicer(3);
  for (let r = 0; r < ROUNDS; r++) for (let t = 0; t < 6; t += 0.05) { const v = light(t, r); assert.ok(v >= 0 && v <= 1); } assert.ok(width(0) > width(ROUNDS - 1) && width(ROUNDS - 1) >= 0.045);
  const good = play(dice); while (!good.over) { assert.ok(good.mark > 0.05 && good.mark < 0.95); for (good.t = 0; Math.abs(light(good.t, good.round) - good.mark) > 0.01; good.t += 0.002) assert.ok(good.t < 6, 'the light comes to the mark'); assert.ok(press(good, dice).hit); }
  assert.equal(good.round, ROUNDS); assert.equal(good.lives, LIVES); assert.equal(place(good.score), 0, `${good.score}`); const bad = play(dice); let n = 0; while (!bad.over) { bad.t = 0; bad.mark = 0.9; press(bad, dice); n++; } assert.equal(n, LIVES); assert.equal(bad.score, 0); assert.equal(place(0), TABLE.length);
});

const NIGHTLANE = JSON.parse(read('data/clubs.json')).clubs.find(c => c.night), { Nights, NIGHT, REGARD } = await import('../web/island/js/nights.js'), nightly = await import('../web/island/js/night-words.js'), { Bonds: Ties, social: tied } = await import('../web/island/js/bonds.js');

test('what is said at night: short, naming no real person, brand or country, nothing about anybody’s body, and a no is always heard', () => {
  const lines = []; const walk = v => { if (typeof v === 'string') lines.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.entries(v).forEach(([k, q]) => { if (!['cast', 'id', 'temper', 'likes', 'does'].includes(k)) walk(q); }); }; walk({ ...nightly }); assert.ok(lines.length > 90, `${lines.length}`);
  for (const text of lines) { assert.ok(text.length <= 125, text); assert.ok(!/bintang|australi|russia|german|english|american|chinese|instagram|tiktok|gojek|sexy|\bhot\b|naked|\bass\b|\blegs\b (?!will)|breast|prostitut|escort|bitch|slut/i.test(text), text); }
  const real = ['Arik', 'Olin', 'Oka', 'Redo', 'Noé', 'Elsa', 'Tomas', 'Marijeanne', 'Pakde', 'Mangku']; for (const text of lines) assert.ok(!real.some(n => new RegExp(`(^|[^\\p{L}])${n}([^\\p{L}]|$)`, 'u').test(text)), text);
  for (const w of nightly.SUITORS) { assert.ok(['soft', 'slow', 'stubborn'].includes(w.temper) && w.push.length >= 2 && w.push.length <= 3 && w.open && w.no && w.water && w.jeer, w.id); assert.ok(w.temper !== 'slow' || w.sure, w.id); assert.ok(w.temper !== 'stubborn' || w.firm, w.id); }
  for (const w of nightly.BOTHERS) { assert.equal(w.cast.length, 2); assert.ok(w.lines.filter(([who]) => who === 1).some(([, text]) => /\bno\b|rather|don’t|excuse me|back, please|home/i.test(text)), w.id); assert.ok(w.sorry); }
  assert.ok(Object.values(TOWNS).every(t => !(t.npcs || []).some(n => n.name === nightly.MINDER.name)), 'she has a name of her own');
});

/// The lane, open and empty, in the evening, with one visitor in the middle of it.
function lane() {
  const { story } = square(), rounds = []; Object.assign(story, { sky: 'evening', bonds: new Ties(tied(null), () => story.now / 1000, 'T'), render: (who, d) => rounds.push([who, d]), close() {}, speakUntil: 0 }); story.w.clubs = [{ ...NIGHTLANE, x: 0, z: 0 }];
  const other = { now: null, wait: 1 }, N = new Nights({ story, live: true, drawer: {}, held: false, streets: null, hail: {}, moments: other }, dicer(7)); story.bonds.told = (id, deed) => N.heard(id, deed); const said = [], say = N.say.bind(N); N.say = (p, text, ms) => { said.push([p.key, text]); say(p, text, ms); };
  const run = (seconds, until = () => false) => { for (let k = 0; k < seconds * 30; k++) { story.now += 1000 / 30; N.step(1 / 30); if (until()) return true; } return false; }, at = (u, w) => { [story.s.x, story.s.z] = N.lane.at(u, w); }; at(0.4, 3); run(0.2);
  return { story, N, said, run, at, other, rounds };
}

test('the lane: somebody minds it in the evening only, welcomes one, and the scenes of the street keep quiet in it', () => {
  const { story, N, said, run, at, other } = lane(); assert.ok(N.guard && N.people().includes(N.guard) && N.people() === N.people(), 'the same list while nobody comes or goes'); assert.ok(other.wait >= 20);
  const [u, w] = NIGHTLANE.night.minder; at(u + 0.4, w + 2.2); run(2); assert.ok(said.some(([k, t]) => k === 'kunang' && nightly.MINDER.hello.includes(t))); said.length = 0; run(20); assert.ok(!said.some(([k]) => k === 'kunang'), 'once');
  story.sky = 'day'; run(0.1); assert.equal(N.guard, null); assert.equal(N.people().length, 0); assert.equal(N.start('suitor') && N.offer(), null);
});

test('somebody who has had one too many: every answer ends it, a no costs nothing, and kindness and unkindness are remembered', () => {
  for (const w of nightly.SUITORS) for (const how of ['no', 'firm', 'water', 'dance', 'door', 'jeer', 'walk', 'silence']) {
    const { story, N, said, run, at } = lane(), who = `${w.id}, ${how}`; assert.ok(N.start('suitor', w.id), who); const p = N.parts[0]; assert.ok(p.drunk && p.who.age >= 24 && !p.who.does?.young, `${who}: grown up`);
    assert.ok(run(30, () => N.offer()), `${who}: they come`); assert.equal(N.offer().label, 'Answer them'); const d = Math.hypot(p.at.x - story.s.x, p.at.z - story.s.z); assert.ok(d > 0.9 && d < 2.2, `${who}: ${d.toFixed(2)} m`); let asked = 0;
    if (how === 'walk') at(0.4, -14); else if (how !== 'silence') while (N.offer() && asked++ < 4) { N.reply(how); run(30, () => N.offer() || !N.now || N.now.mode === 'leave' || N.now.mode === 'dance'); }
    assert.equal(asked > 1, how === 'no' && w.temper !== 'soft', `${who}: asked ${asked} times`); assert.ok(run(90, () => !N.now), `${who} ends: ${N.now?.mode}`); assert.equal(N.parts.length, 0);
    const rep = story.bonds.s.rep, door = N.regard(); assert.ok(said.length >= 2); if (['no', 'firm', 'walk', 'door', 'silence'].includes(how)) assert.ok(rep === 0 && door === 0 && !N.treat, `${who}: a no costs nothing, ${rep}, ${door}`);
    else if (how === 'water') assert.ok(rep > 0 && door > 0 && N.treat, who); else if (how === 'dance') assert.ok(rep > 0, who); else assert.ok(rep < 0 && door < 0 && !N.treat, who);
    if (how === 'silence' || how === 'door') assert.ok(said.some(([k]) => k === 'kunang'), `${who}: she comes`); run(40, () => N.guard.mode === 'post'); assert.equal(N.guard.mode, 'post', `${who}: and goes back to her door`);
  }
});

test('stepping in for somebody: thanked and remembered; laughing or looking away as well; and she is never late for long', () => {
  for (const w of nightly.BOTHERS) for (const how of ['friend', 'no', 'water', 'door', 'laugh', 'away', 'wait']) {
    const { story, N, said, run, at } = lane(), who = `${w.id}, ${how}`; assert.ok(N.start('bother', w.id), who); const { at: spot } = N.now; [story.s.x, story.s.z] = [spot[0] + 1.6, spot[1] + 1.2]; assert.ok(run(40, () => N.offer()), `${who}: it begins, ${N.now?.mode}`); assert.equal(N.offer().label, 'Step in'); const [, q] = N.parts;
    if (how !== 'wait') N.help(how); assert.ok(run(120, () => !N.now), `${who} ends: ${N.now?.mode}`); const { rep } = story.bonds.s, door = N.regard(), them = story.bonds.regard?.(q.key.replace(/[^a-z0-9.]/g, '')) ?? 0;
    if (how === 'wait') assert.ok(rep === 0 && door === 0 && said.some(([k]) => k === 'kunang'), who); else if (how === 'laugh' || how === 'away') assert.ok(rep < 0 && door < 0 && them < 0 && !N.treat, `${who}: ${rep}, ${door}, ${them}`); else assert.ok(rep > 0 && door > 0 && them > 0 && N.treat && said.some(([k, t]) => k === q.key && nightly.RELIEVED.includes(t)), `${who}: ${rep}, ${door}, ${them}`);
  }
});

test('the door: one game on the house for a good deed; twice unkind and the games are shut, until one says sorry', () => {
  const { story, N, run } = lane(), room = { club: NIGHTLANE.id }; assert.equal(N.door(room), null); assert.equal(N.door({ club: 'luna' }), null); assert.ok(!N.gift(room)); N.treat = true; assert.ok(N.gift(room) && !N.gift({ club: 'luna' })); assert.ok(N.door(room).free); assert.equal(N.door(room), null, 'once');
  N.staff('frown'); assert.equal(N.door(room), null, 'one mistake is forgiven'); run(50); story.bonds.touch('p.m9', 'insist'); assert.ok(N.regard() <= REGARD.shut && N.door(room).no); assert.equal(N.guard.mode, 'goes', 'she comes over when one insists'); run(1); story.bonds.touch('kunang', 'sorry'); assert.equal(N.door(room), null);
  assert.ok(NIGHT.every[0] >= 40);
});

// ------------------------------------------------------------------------------------------------ cliffs, and those who surf below them

/// A town's whole ground, the island's around it included, as main.js has it made.
async function cliffside(id) {
  const [{ reserved }, { getLookProfile }, { finish, heightOf, sheerFrom }, { STROKES }, { Land }] = await Promise.all(['disorder', 'look', 'making', 'streetware', 'land'].map(n => import(`../web/island/js/${n}.js`))), town = structuredClone(TOWNS[id]);
  const box = vm.createContext({ module: { exports: {} }, console, performance, TextDecoder }); box.importScripts = (...f) => f.forEach(n => vm.runInContext(read('js/' + n), box)); vm.runInContext(read('js/worker.js') + '\n;module.exports.parse = parse;', box);
  const bytes = f => { const b = fs.readFileSync(inWeb(f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, { build, parse } = box.module.exports, land = await Land.open(async f => bytes(f)), own = groundOf(id), meta = JSON.parse(read(own + '.json'));
  const frame = land.frame(land.at(...meta.anchor), meta.anchor[0]), around = { ...await land.around(frame, town.area), town: parse(bytes(own + '.bin')) }, { scene, streets } = town, keep = reserved(town);
  const near = structuredClone(build(bytes(own + '.bin'), 'denpasar', meta.pois, getLookProfile('denpasar', id), { plan: town.plan, keep, letters: STROKES, area: town.area, land: town.land, levels: scene.levels })), far = structuredClone(build(null, 'denpasar', [], getLookProfile('denpasar', null), true, around));
  const geo = finish(near, { area: town.area, rules: streets.disorder, living: streets.living, keep, beach: town.beach, rows: scene.rows, lines: scene.lines, plan: town.plan, coast: town.coast, traffic: { city: 'denpasar', district: id, pois: meta.pois, density: streets.traffic, area: town.area } }, far);
  return { town, geo, ...decked({ ground: heightOf(geo), sheer: sheerFrom(geo.terrain) }, scene.props, geo.ledges), coast: geo.coast };
}

test('a high coast is a cliff: ground up to its edge, rock below it, and nothing of the map over the drop; a low town has none of it', async () => {
  const { town, geo, ground, sheer, deck, coast } = await cliffside('Uluwatu'), P = town.places; assert.ok(geo.rock.length > 20 && geo.closer.indices.length > 1000 && geo.terrain.fine.heights.every(Number.isFinite), `${geo.rock.length} pieces of rock`);
  for (const piece of geo.rock) { const f = new Float32Array(piece.vertices); for (let i = 0; i < f.length; i += 4) assert.ok(Number.isFinite(f[i]) && f[i + 1] > -3 && f[i + 1] < 130, 'the rock is somewhere'); assert.ok(piece.min.every((v, k) => v < piece.max[k])); }
  // along the whole of it one goes from the plateau to the water over ground nobody stands on
  const shore = coast.shoreline(2).filter((_, i) => i % 4 === 0); let high = 0; assert.ok(Math.min(...shore.map(p => Math.hypot(p[0] - P.suluban.x, p[1] - P.suluban.z))) < 45 && Math.min(...shore.map(p => Math.hypot(p[0] - P.temple.x, p[1] - P.temple.z))) < 140, `the breakers know the coast from the temple to the cove: ${shore.length} points, ${[P.suluban, P.temple].map(p => Math.min(...shore.map(q => Math.hypot(q[0] - p.x, q[1] - p.z))).toFixed(0))} m`);
  for (const [x, z, nx, nz] of shore) {
    if (z < town.area.minZ || z > town.area.maxZ) continue; const line = Array.from({ length: 70 }, (_, k) => { const d = 34 - k; return [ground(x + nx * d, z + nz * d), sheer(x + nx * d, z + nz * d)]; });
    for (let k = 1; k < line.length; k++) if (Math.abs(line[k][0] - line[k - 1][0]) > 3.2) assert.ok(line[k][1] || line[k - 1][1], `a drop of ${(line[k][0] - line[k - 1][0]).toFixed(1)} m one could walk over near ${x.toFixed(0)}, ${z.toFixed(0)}`);
    if (Math.max(...line.map(l => l[0])) > 15) high++;
  }
  assert.ok(high > 60, `${high} high places`);
  const { coords, starts } = geo.pick; for (let i = 0; i + 1 < starts.length; i++) { let x = 0, z = 0; const n = starts[i + 1] - starts[i]; assert.ok(n > 2, 'a house without walls'); for (let k = starts[i]; k < starts[i + 1]; k++) { x += coords[k * 2] / n; z += coords[k * 2 + 1] / n; } if (geo.pick.heights[i] > 0) assert.ok(!sheer(x, z), `a house hangs at ${x.toFixed(0)}, ${z.toFixed(0)}`); }
  for (let k = 0; k < geo.lanes.coords.length; k += 2) assert.ok(!sheer(geo.lanes.coords[k], geo.lanes.coords[k + 1]) || deck(geo.lanes.coords[k], geo.lanes.coords[k + 1]), 'a street over the edge');
  // what the town built stands on it: the shelf is level, the deck reaches past the edge, and everybody has ground under them
  const [x, z, r] = town.scene.levels[0]; for (let a = 0; a < 6.3; a += 0.4) assert.ok(Math.abs(ground(x + Math.cos(a) * r * 0.55, z + Math.sin(a) * r * 0.55) - ground(x, z)) < 0.3, 'the terrace slopes');
  const planks = town.scene.props.find(p => p.model === 'cliff_deck'), out = [planks.x - 1.6, planks.z]; assert.ok(deck(...out) && !sheer(...out) && Math.abs(ground(...out) - ground(x, z)) < 0.4 && sheer(planks.x - 3.4, planks.z), 'one walks out on the deck, and no further');
  for (const s of [...town.scene.life.spots, ...town.npcs, ...Object.values(town.places)]) assert.ok(!sheer(s.x, s.z) && ground(s.x, s.z) > 5, `nobody stands at ${s.x}, ${s.z}`);
  const plants = geo.trees, kinds = new Set(); for (let i = 5; i < plants.length; i += 7) kinds.add(plants[i]); assert.ok(kinds.has(8) && kinds.has(9), 'thorn trees and dry bushes on the plateau');
  const low = (await district('Canggu')).geo; assert.ok(!low.rock && !low.terrain?.fine);
});

test('the ground leaves out nothing it is given, so that what is hidden is not painted; and no wave runs up a coast without sand', () => {
  const js = fs.readFileSync(inWeb('js/renderer.js'), 'utf8'), from = js.indexOf('const GROUND_FS ='), body = js.slice(from, js.indexOf('const WATER_FS =', from)); assert.ok(from > 0 && body.length > 9000);
  for (const name of ['GROUND_FS', 'COMMON', 'SURFLIB', 'WATERLIB', 'WETLIB', 'RICELIB', 'WAVELIB']) { const at = js.search(new RegExp('const ' + name + ' = ')), end = js.indexOf('`;', js.indexOf('`', at)); assert.ok(at > 0 && !/\bdiscard\b/.test(js.slice(js.indexOf('`', at), end)), `${name} has a discard: 2 to 3 ms a frame`); }
  assert.ok(body.includes('#ifndef NO_BEACH') && /surf\(this\.breakers\?\.kind/.test(js));
});

test('the surfers take the waves that are drawn: they wait, paddle, stand up on most they go for, and never lie on each other', async () => {
  const lib = fs.readFileSync(inWeb('js/renderer.js'), 'utf8'); for (const line of ['7.0 + 11.0 * w.strong + max(0.0, rise - 40.0) * 0.5', 'rise / 3.15', '1.15 / takes']) assert.ok(lib.includes(line), `surfers.js tells the waves as WAVELIB does: ${line}`);
  for (let i = 0; i < 300; i++) { const w = waveAt(i % 4, i * 3.7, 500 + i * 1.3, 60); assert.ok(Number.isFinite(w.off) && w.strong > 0 && w.strong <= 1 && w.broken >= 0 && w.broken <= 1); const on = waterAt(w.off, i * 3.7, 500 + i * 1.3, 60); if (w.off > 1 && w.off < 60) assert.ok(on.y > 0 && on.y < 2.2, `${on.y}`); }
  const coast = { breaks: 60, open: [-1, 0], shoreline: () => Array.from({ length: 200 }, (_, i) => [0, i * 2, -1, 0]) }, folk = { of: (kinds, n) => ({ id: 'x' + n, tone: {} }), npc: key => ({ id: key }) };
  const crew = new Surfers({ coast }, { at: [0, 200], n: [7, 9, 0], long: 150 }, folk, dicer()), was = new Map(), n = { chase: 0, up: 0 }; let now = 0, clock = 100, near = 99, top = 0;
  for (let i = 0; i < 30 * 240; i++) {
    now += 1000 / 30; clock += 1 / 30; const all = crew.step(1 / 30, now, [-30, 200], clock);
    for (const p of all) {
      if (was.get(p.key) !== p.does && p.does in n) n[p.does]++; was.set(p.key, p.does); if (p.does === 'up') top = Math.max(top, p.board.y);
      assert.ok([p.at.x, p.at.z, p.at.heading, p.board.y, p.more.tilt.y].every(Number.isFinite) && p.off > 2 && p.off < 60 && p.board.y > -0.6 && p.board.y < 2, `${p.does} at ${p.off}`);
      if (p.does !== 'up') for (const o of all) if (o !== p && o.does !== 'up') near = Math.min(near, Math.hypot(p.board.x - o.board.x, p.board.z - o.board.z));
    }
  }
  assert.equal(crew.people.length, 7); assert.ok(n.chase > 12 && n.up >= n.chase * 0.8, JSON.stringify(n)); assert.ok(near > 0.8 && top > 0.6, `${near.toFixed(2)} m apart, ${top.toFixed(2)} m up`);
  assert.equal(crew.step(1 / 30, now + 40, [-30, 900], clock).length, 0, 'nobody is there to be seen'); assert.equal(crew.step(1 / 30, now + 4000, [-30, 200], clock, 'evening').length, 0, 'nor in the dark');
  assert.equal(checkSurf({ at: [1, 2], n: [1, 2, 3] }, { breaks: 60 }).length, 0); assert.equal(checkSurf({ at: [1, 2], n: [1, 2, 3] }, {}).length, 1); assert.equal(checkSurf({ at: [1], n: [1, 2, 3] }, { breaks: 60 }).length, 1); assert.deepEqual(checkSurf(null, null), []);
});

test('whoever is thrown goes as far on a slow machine as on a quick one', () => {
  for (const dt of [1 / 120, 1 / 60, 1 / 30, 0.1, 0.4, 2]) { let left = SLIDE, far = 0; while (left > 0) { far += eases(left, dt); left -= dt; } assert.ok(Math.abs(far - SLIDE / 2) < 1e-9, `${dt}: ${far}`); }
  assert.equal(eases(-0.1, 0.1), 0);
});

// ---------------------------------------------------------------------------- what is felt, and how it shows (feelings.js)

const { AFTER, DOING, FEELS, Feelings, Heart, MOODS, MUSCLES, NAMES: FELT, Sight, blend, read: feltBy, rest: atEase } = await import('../web/island/js/feelings.js');

test('a feeling comes quickly, goes slowly, and no two are the same face', () => {
  for (const [name, f] of Object.entries(FEELS)) for (const k in f) assert.ok(k === 'up' || k === 'off' || MUSCLES.includes(k), `${name}: no such muscle as ${k}`);
  for (const list of [AFTER, DOING, MOODS]) for (const [what, feel] of Object.entries(list)) for (const k in feel) assert.ok(FELT.includes(k) && feel[k] > 0 && feel[k] <= 1, `${what}: ${k}`);
  for (const deed of Object.keys(AFTER)) assert.ok(deed in DONE_TO, deed + ' is not a deed of bonds.js');
  const face = n => { const h = new Heart('someone'); return Array.from(h.step({ [n]: 1 }, 0)); }, faces = FELT.map(face);
  faces.forEach((a, i) => faces.forEach((b, j) => { if (i < j) assert.ok(Math.hypot(...a.map((v, k) => v - b[k])) > 0.35, `${FELT[i]} and ${FELT[j]} look the same`); }));
  const h = new Heart('someone'); h.step({}, 0); const calm = h.get('furrow'); let t = 0, up = 0, down = 0;
  while (h.get('furrow') < 0.6 && up < 5) { h.step({ anger: 0.9 }, 1 / 30, t += 1 / 30); up += 1 / 30; } while (h.get('furrow') > 0.2 && down < 30) { h.step({}, 1 / 30, t += 1 / 30); down += 1 / 30; }
  assert.ok(calm < 0.2 && up < 0.6 && down > up * 4 && down < 9, `${up.toFixed(2)} s to come, ${down.toFixed(2)} s to go`);
  for (let k = 0; k < 300; k++) { const all = Object.fromEntries(FELT.map(n => [n, Math.random()])); h.step(all, 0.05, k); for (const [i, v] of h.face.entries()) assert.ok(Number.isFinite(v) && v >= -1.4 && v <= 1, MUSCLES[i] + ' ' + v); }
  const both = new Heart('x'); both.step({ joy: 1, anger: 1 }, 0); assert.ok(both.get('smile') < 0.5, 'nobody beams while they are furious');
  const kinds = new Set(); for (let k = 0; k < 60; k++) kinds.add(Object.keys(atEase('p' + k))[0]); assert.ok(kinds.size >= 4, 'faces at rest differ'); assert.deepEqual(atEase('p7'), atEase('p7'));
});

test('eyes go to a face, look away at times, and never leave their lids', () => {
  const on = (opts, to = [0.1, 0.05, 1.2]) => { const s = new Sight(0.37); let n = 0, off = 0; for (let k = 0; k < 6000; k++) { const [x, y] = s.step(to, k / 60, 1 / 60, opts); assert.ok(Math.abs(x) <= 0.42 && Math.abs(y) <= 0.26); if (Math.hypot(x - to[0], y - to[1]) > 0.09) off++; n++; } return off / n; };
  const listens = on({}), talks = on({ talk: true }), shy = on({ shy: 1 });
  assert.ok(listens < 0.22, `listening, they look away ${(listens * 100).toFixed(0)} % of the time`); assert.ok(talks > listens && shy > talks, `${listens} ${talks} ${shy}`);
  const s = new Sight(0.2), seen = new Set(); for (let k = 0; k < 3000; k++) { const [x, y] = s.step(null, k / 60, 1 / 60); seen.add(Math.round(x * 10) + ':' + Math.round(y * 10)); } assert.ok(seen.size > 8, 'with nobody there they look about');
  const low = new Sight(0.4); for (let k = 0; k < 600; k++) assert.ok(low.step([0, 0.6, 1], k / 60, 1 / 60, { lids: -1 })[1] < 0.05, 'under lowered lids nobody looks up');
});

test('what one does to people shows on their faces, and fades', () => {
  let clock = 100; const bonds = { deeds: new Map(), clock: () => clock, regard: id => (id === 'made' ? 60 : id === 'gede' ? -60 : 0) }, story = { now: 5000, s: { x: 0, z: 0 }, bonds, manners: { minds: new Map([['p1', { mood: 'afraid', till: 99 }]]) }, drunk: { b: 60 }, body: { s: { water: 80, food: 80, tired: 10, health: 100 }, heat: 1 }, talking: null };
  const f = new Feelings(story), of = (id, x = 1, more = {}) => { const a = { npc: { id }, x, z: 0, state: 'idle', ...more }; f.tell([{ npc: null, x: 0, z: 0, state: 'idle' }, a]); return a.feel; };
  bonds.deeds.set('luh', ['insult', clock]); const hot = of('luh').anger; clock += 9; const cooler = of('luh').anger; clock += 80; assert.ok(hot > 0.9 && Math.abs(cooler - hot / 2) < 0.01 && !of('luh').anger, `${hot} then ${cooler}`);
  assert.ok(of('p1').fear > 0.7); assert.ok(of('made').tender > 0.2 && of('gede').anger > 0.3); assert.deepEqual(of('made', 40), undefined, 'nobody is told of those far away');
  const me = { npc: null, x: 0, z: 0, state: 'idle' }; f.tell([me]); assert.ok(me.feel.drunk > 0.5 && me.feel.heat > 0.3);
  f.scene({ fear: 0.6 }, 3, 0, 10, 4); const near = of('kid', 2).fear, far = of('kid', 11).fear || 0; story.now += 5000; assert.ok(near > 0.5 && far < near && !of('kid', 2).fear, `${near} ${far}`);
  const kept = { anger: 0.2 }, into = blend({ anger: 0.5 }, kept); assert.equal(into.anger, 0.5); assert.ok(feltBy({ state: 'laugh' }).joy === 1 && feltBy({ state: 'idle', feel: { sad: 0.4 } }).sad === 0.4);
});

// ---------------------------------------------------------------------------------------- a street that answers back

test('the worse it is the longer the street stays angry, and words of regret cut it short', async () => {
  const { Uproar, LEVELS } = await import('../web/island/js/uproar.js');
  let state = 11; const dice = () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
  const world = () => {
    const st = { now: 0, s: { x: 0, z: 0 }, speed: 0, open: () => true, stage: { company: { met: new Map(), holds() {} } }, bonds: { regard: () => 0 } }, u = st.uproar = new Uproar(st, dice);
    const people = Array.from({ length: 12 }, (_, i) => ({ npc: { id: 'p' + i / 7, tone: {} }, x: Math.cos(i * 0.52) * (3 + i * 0.6), z: Math.sin(i * 0.52) * (3 + i * 0.6), heading: 0, state: 'walk' }));
    const live = s => { let angry = 0; for (let t = 0; t < s; t += 0.1) { st.now += 100; u.step(0.1, people.map(p => ({ ...p }))); if ([...u.of.values()].some(r => r.victim && !r.goes)) angry += 0.1; } return angry; };
    return { st, u, people, live };
  };
  const lasts = [1, 2, 3, 4].map(level => { const w = world(); w.live(0.1); const n = w.u.raise({ x: 3, z: 0, level, why: level > 1 ? 'hit' : 'bump', who: 'p0' }); return [n, w.live(260)]; });
  for (let i = 1; i < 4; i++) { assert.ok(lasts[i][1] > lasts[i - 1][1] * 1.3, `level ${i + 1} lasts ${lasts[i][1]} s after ${lasts[i - 1][1]}`); assert.ok(lasts[i][0] >= lasts[i - 1][0]); }
  assert.ok(lasts[0][1] > 6 && lasts[3][1] > 80 && lasts[3][1] < 240, JSON.stringify(lasts)); assert.ok(lasts[3][0] >= 4, 'others side with them');
  const w = world(); w.live(0.1); w.u.raise({ x: 3, z: 0, level: 3, why: 'hit', who: 'p0' }); w.live(6); const r = w.u.of.get('p0'); assert.ok(Math.hypot(r.x, r.z) < 1.8, 'they come up to one'); assert.ok(r.told >= 1 && w.u.voices().length <= 12);
  assert.ok(w.u.soothe('p0')); assert.ok(w.live(60) < 12, 'said sorry'); assert.equal(LEVELS.length, 5);
  const gone = world(); gone.live(0.1); gone.u.raise({ x: 3, z: 0, level: 2, why: 'hit', who: 'p0' }); gone.live(2); gone.st.s.x = 80; assert.ok(gone.live(40) < 8, 'nobody runs after one across the town');
});

test('two who pass each other may stop and talk, and their place in the traffic waits', async () => {
  const { Mingle, MEETS } = await import('../web/island/js/mingle.js'), { GESTURES } = await import('../web/island/js/gestures.js');
  for (const m of Object.values(MEETS)) for (const s of [...m.a, ...m.b]) assert.ok(GESTURES.has(s) || s === 'talk', s);
  let state = 5; const dice = () => { state = (state * 16807) % 2147483647; return state / 2147483647; }, held = new Map(), a = { key: 'p1', at: { x: 0, z: 0, heading: 0 } }, b = { key: 'p2', at: { x: 1.5, z: 0, heading: 0 } };
  const st = { now: 0, s: { x: 0, z: 0 }, open: () => true, w: {}, stage: { company: { met: new Map([['p1', a], ['p2', b]]), holds: (p, s) => held.set(p.key, s) } } }, m = new Mingle(st, dice); let met = 0;
  for (let i = 0; i < 6000 && !met; i++) { st.now += 1000; m.met.clear(); const cast = [a, b].map(p => ({ npc: { id: p.key, tone: {}, stranger: true }, state: 'walk', x: p.at.x, z: p.at.z, heading: 0 })); m.step(0.05, cast); if (m.pairs.length) { m.step(0.05, cast); met = cast[0].state !== 'walk' && cast[1].state !== 'walk' ? 1 : 0; } }
  assert.ok(met, 'they never spoke'); assert.deepEqual([...held.keys()].sort(), ['p1', 'p2']); assert.ok(a.stops > st.now && b.stops > st.now);
});

test('a pool behind a house is water one goes into, not a wall', async () => {
  const { Roam, DEEP } = await import('../web/island/js/roam.js'), pools = new Float32Array([10, 20, 0, 1, 2.6, 1.45, 0.16]);
  const roam = new Roam({ w: { pools, ground: () => 0 }, inland: { at: () => false }, coast: { pier: () => false } });
  assert.equal(roam.depth(10, 24), 0); assert.equal(roam.depth(12, 20), 0); assert.ok(roam.depth(10, 21.5) > DEEP, 'deep at one end'); assert.ok(roam.depth(10, 17.6) < 0.9, 'one can stand at the other');
});

test('a road is the same for everybody: its holes are found where they are, and wheels are thrown by them', async () => {
  const { bump, hole, inHole, Springs, SIZE } = await import('../web/island/js/bumps.js'); let holes = 0, cells = 0, deepest = 0;
  for (let i = -30; i < 30; i++) for (let j = -30; j < 30; j++) { cells++; const h = hole(i, j); if (h) { holes++; assert.deepEqual(h, hole(i, j)); } }
  assert.ok(holes > cells * 0.08 && holes < cells * 0.4, `${holes} of ${cells}`);
  for (let x = 0; x < 60; x += 0.2) for (let z = 0; z < 60; z += 0.2) { const b = bump(x, z); assert.ok(Number.isFinite(b) && b > -0.2 && b < 0.1); deepest = Math.min(deepest, b); }
  assert.ok(deepest < -0.015); assert.equal(typeof inHole(3, 3) === 'boolean' || inHole(3, 3) === null || typeof inHole(3, 3) === 'object' || typeof inHole(3, 3) === 'number', true); assert.ok(SIZE > 2);
  const s = new Springs(); let most = 0; for (let t = 0; t < 6; t += 1 / 60) { const x = t * 8, q = s.step(1 / 60, { front: bump(x + 0.6, 3), rear: bump(x - 0.6, 3), base: 1.2, bank: 0, v: 8, turn: 0, soft: 1, dive: 0, sway: 0 }) || s; assert.ok(Number.isFinite(q.y ?? s.y ?? 0)); most = Math.max(most, Math.abs(q.pitch ?? s.pitch ?? 0)); }
  assert.ok(most > 0.002 && most < 0.5, 'thrown by ' + most);
});

test('a hill is felt: slower up it, further down it, wheels along the road, and nothing ever stuck on it', async () => {
  const L = await import('../web/island/js/slopes.js'), { TYPES, advance, machine } = await import('../web/island/js/drive.js'), hill = g => (x, z) => -z * g;            // north (h = 0) is up
  assert.ok(Math.abs(L.grade(hill(0.12), 5, 5, 0) - 0.12) < 1e-9 && Math.abs(L.grade(hill(0.12), 5, 5, Math.PI) + 0.12) < 1e-9 && Math.abs(L.grade(hill(0.12), 5, 5, Math.PI / 2)) < 1e-9);
  assert.ok(L.afoot(0) > 0.97 && L.afoot(0) <= 1.08 && L.afoot(0.1) < 0.85 && L.afoot(0.1) > 0.7 && L.afoot(0.25) < L.afoot(0.1) && L.afoot(-0.05) >= L.afoot(0) && L.afoot(-0.3) < 0.8 && L.afoot(2) >= 0.4);
  assert.ok(L.leaning(0.2) > 0.08 && L.leaning(-0.2) < -0.08 && L.labour(0.02, 1.4) === 0 && L.labour(0.15, 1.4) > 0.1 && L.labour(0.15, 4) > L.labour(0.15, 1.4) && L.labour(5, 5) <= 1);
  const run = (type, g, go, time, v = 0) => { const m = machine(type, 0, 0, 0), ground = hill(g), env = { solid: () => false, hits: () => [], grip: () => 0.8, limit: () => 99, last: () => 0, deep: () => false, swell: () => 0, slope: m_ => L.grade(ground, m_.x, m_.z, m_.h, 0.9) }; m.v = v; for (let t = 0; t < time; t += 1 / 60) advance(m, 1 / 60, { go, turn: 0 }, env); return m; };
  for (const type of ['scooter', 'bike', 'car', 'minibus']) {
    const flat = run(type, 0, 1, 14).v, up = run(type, 0.12, 1, 14).v, wall = run(type, 0.24, 1, 14).v, down = run(type, -0.12, 0, 9, 2).v; assert.ok(up < flat * 0.92 && up > 0.6, `${type} up: ${up} of ${flat}`); assert.ok(wall > 0.5 && wall <= up, `${type} on the steepest street: ${wall}`);
    assert.ok(down > 4, `${type} runs away downhill: ${down}`); assert.equal(run(type, 0.2, 0, 3).v, 0, 'left standing it stays'); assert.ok(Math.abs(run(type, -0.2, -1, 6, 6).v) < 2.6, 'its brakes hold downhill'); assert.ok(TYPES[type].acc > 0);
  }
  const { hole } = await import('../web/island/js/bumps.js'); let deep = null; for (let i = 0; i < 40 && !deep; i++) { const h = hole(i, -4); if (h && !h.patch) deep = h; }
  const m = machine('scooter', deep.x, deep.z + 20, 0), S = new L.Saddle(); m.v = 6; let hits = 0; for (let t = 0; t < 5; t += 1 / 60) { m.z -= m.v / 60; const hit = S.step(m, 1 / 60, hill(0.1), [0.61, -0.61]); assert.ok(hit >= 0 && hit <= 1); hits += hit > 0; assert.ok(Math.abs(m.lie.y) < 0.12 && Math.abs(m.lie.pitch - Math.atan(0.1)) < 0.2 && Number.isFinite(m.lie.roll)); }
  assert.ok(hits > 0 && hits < 5, 'a hole is felt once: ' + hits); const left = { x: 0, z: 0, h: 0 }, on = L.rest(left, hill(0.1), true); assert.ok(Math.abs(on.pitch - Math.atan(0.1)) < 1e-6 && on.roll === 0 && L.rest(left, hill(0.5), true) === on, 'worked out once');
  assert.ok(L.rest({ x: 0, z: 0, h: Math.PI / 2 }, hill(0.1), false).roll > 0.09, 'its left is higher: it leans right');
});

test('the palm feels what is touched, hit or ridden over: once at a time, as hard as it was, not when one asked for calm', async () => {
  const { Haptics } = await import('../web/island/js/haptics.js'), sent = [], pads = []; let calm = false;
  const h = new Haptics(() => calm, { vibrate: p => (sent.push(p), true), getGamepads: () => [null, { vibrationActuator: { playEffect: (kind, how) => { pads.push(how); return Promise.resolve(); } } }] });
  assert.equal(h.feel({ on: 'knock' }, 1000), true); assert.equal(h.feel({ on: 'touch' }, 1020), false, 'too soon'); assert.equal(h.feel({ on: 'bump', hard: 0.5 }, 1200), true); assert.equal(h.feel({ on: 'nothing known' }, 1400), true);
  assert.deepEqual(sent.map(p => p.length), [1, 1, 1]); assert.ok(sent[1][0] < 16 && sent[1][0] >= 5); assert.ok(pads.length === 3 && pads[0].strongMagnitude > pads[1].strongMagnitude && pads.every(p => p.strongMagnitude <= 1 && p.duration > 0));
  calm = true; assert.equal(h.feel({ on: 'knock' }, 9000), false); assert.equal(new Haptics(() => false, {}).feel({ on: 'knock' }, 5), false, 'a device that cannot'); assert.equal(new Haptics(() => false, { vibrate: () => { throw new Error('no'); } }).feel({ on: 'knock' }, 5), false);
});

test('a knock breaks what it hits: the nose, a mirror, the windscreen, the flank one goes down on, and it is kept', async () => {
  const D = await import('../web/island/js/damage.js'); let state = 3; const dice = () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
  const h = D.whole(); assert.deepEqual(D.knock(h, { speed: 0.8 }, dice), []); assert.equal(D.hurtOf(h), 0, 'a touch leaves nothing');
  D.knock(h, { speed: 3 }, dice); assert.ok(h.front > 0.1 && h.front < 0.5 && !h.rear && !h.left && h.glass < 0.3); const hard = D.whole(), broke = D.knock(hard, { speed: 14 }, dice); assert.ok(hard.front > 0.9 && hard.glass > 0.72 && hard.lamp > 0.7 && broke.includes('bumper') && broke.includes('windscreen'), broke.join()); assert.ok(!hard.rear);
  const back = D.whole(); D.knock(back, { ahead: -1, speed: 9 }, dice); assert.ok(back.rear > 0.5 && !back.front && !back.glass); const body = D.whole(); D.knock(body, { speed: 9, soft: true }, dice); assert.ok(body.front < hard.front && body.front > 0);
  let gone = 0; for (let i = 0; i < 60; i++) { const s = D.whole(); D.knock(s, { two: true, fell: 1, speed: 7 }, dice); assert.ok(s.right > 0.4 && !s.left && !s.lefty); gone += s.righty > 0; } assert.ok(gone > 30, 'the mirror of the side it falls on'); 
  for (const k of [h, hard, back, body]) { const w = D.written(k); assert.match(w, /^\d{8}$/); const r = D.read(w); for (const p of D.PARTS) assert.ok(Math.abs(r[p] - k[p]) < 0.07); assert.equal(D.pack(k).length, 8); }
  assert.equal(D.written(D.whole()), ''); for (const bad of [null, 5, 'x', '9999999', '999999999', {}]) assert.equal(D.read(bad), null); assert.equal(D.cost(D.whole(), true), 0); assert.ok(D.cost(hard, false) > D.cost(h, false) && D.cost(hard, false) < 2000);
  assert.match(D.told(['mirror left', 'lamp']), /^The left mirror has snapped off and the headlight is out$/); assert.equal(D.told([]), ''); assert.ok(D.limps(hard).pull && D.limps(hard).fast < 1 && !D.limps(h).pull);
  const s = new D.Shards(dice); s.burst(['windscreen', 'bumper'], { x: 0, y: 1, z: 0, vx: 5, now: 0 }); assert.ok(s.list.length > 40); for (let t = 0; t < 8; t += 1 / 60) s.step(1 / 60, t, () => 0); assert.ok(!s.moving && s.list.every(b => b.still && b.y < 0.05 && Math.hypot(b.x, b.z) < 14)); for (let i = 0; i < 20; i++) s.burst(['windscreen'], { x: 0, y: 1, z: 0, now: 9 }); assert.ok(s.list.length <= D.MOST); s.step(0.02, 9 + D.LIES + 1, () => 0); assert.equal(s.list.length, 0);
});

test('the streets fill by the player\'s own clock: the jam before sunset, a quiet night, and who comes in is never seen to', async () => {
  const { tide, Tides, WHEELS, FEET } = await import('../web/island/js/tides.js'), at = (h, day = 30, m = 0) => tide(new Date(2026, 11, day, h, m)); assert.equal(WHEELS.length, 24); assert.equal(FEET.length, 24);
  assert.ok(at(17).wheels > at(11).wheels && at(11).wheels > 1 && at(3).wheels < 0.5 && at(19).feet > at(9).feet && at(3).feet < 0.6); assert.ok(at(2).late && at(21).late && !at(12).late);
  for (let h = 0; h < 24; h++) for (const m of [0, 59]) assert.ok(Math.abs(at(h, 30, m).wheels - at((h + (m > 0)) % 24).wheels) < 0.02, 'no jump at ' + h); assert.ok(at(8, 27).wheels < at(8).wheels, 'no school run on a Sunday');
  const road = (z, kind) => ({ kind, points: [[-400, z], [400, z]], at: [0, 800], length: 800 }), paths = [road(0, 4), road(60, 2), road(-900, 3)], placed = [];
  const T = { paths, time: 0, items: Array.from({ length: 200 }, (_, n) => ({ n, cruise: 8, kind: 6, px: 900 + n, pz: -900 })), move(item, path, s, dir) { const x = -400 + s, z = path.points[0][1]; placed.push([x, z, dir]); item.px = x; item.pz = z; return true; } };
  let state = 9; const dice = () => { state = (state * 16807) % 2147483647; return state / 2147483647; }, run = hour => { const t = new Tides({ cam: { yaw: Math.PI / 2 } }, dice, () => new Date(2026, 11, 30, hour)); t.step(0.5, T, 0, 0); first = placed.length; for (let k = 0; k < 40; k++) { if (k % 8 === 7) for (const i of T.items) if (Math.hypot(i.px, i.pz) < 60) i.px = 900; t.step(0.5, T, 0, 0); } return t; }; let first = 0;
  const rush = run(17), later = placed.slice(first); assert.ok(first > 20 && placed.slice(0, first).every(p => Math.hypot(p[0], p[1]) < 160), 'full as soon as one comes'); assert.ok(later.length > 8); assert.ok(rush.about >= rush.goal - 1 && rush.goal > 20 && rush.about <= 58, rush.about + ' of ' + rush.goal);
  for (const [x, z, dir] of later) { const d = Math.hypot(x, z); assert.ok(d < 160 && d > (x / d > 0.3 ? 96 : 30), 'seen to come in at ' + x + ', ' + z); assert.ok(-x * dir >= -40, 'they come this way'); } assert.ok(placed.every(p => p[1] > -100), 'and by a street that is near'); assert.ok(placed.filter(p => p[1] === 0).length > placed.length * 0.6, 'most by the one the visitor is in');
  for (const i of T.items) if (i.pz !== -900) i.speed = 8; const was = placed.length; assert.ok(run(3).goal < rush.goal / 3); assert.equal(placed.length, was, 'at three nobody is added'); const small = new Tides({}, dice, () => new Date(2026, 11, 30, 17)); small.step(0.5, T, 0, 0, 1, true); assert.ok(small.goal <= 26);
});

test('a wall is got over like a cat: laid out on its side, a hand on the coping, never through it, and down on bent knees', async () => {
  const { leaping } = await import('../web/island/js/roam.js');
  for (const [top, lands, tall] of [[0.9, 0, false], [1.2, 0.4, false], [1.8, 0, true], [2.05, 1, true]]) for (const side of [1, -1]) {
    const at = t => leaping({ t, tall, top, lands, low: 0, side, grip: [0, top, 0], other: [0, top, 0] }), run = Array.from({ length: 101 }, (_, k) => at(k / 100));
    assert.ok(Math.abs(run[0].hips - 0.9) < 0.02 && Math.abs(run[100].hips - lands - 0.9) < 0.02 && Math.abs(run[0].roll) < 0.02 && Math.abs(run[100].roll) < 0.02, 'on two feet before and after');
    const mid = run.filter(p => p.over > 0.9); assert.ok(mid.length > 12 && mid.every(p => Math.abs(p.roll) > 1.1 && Math.sign(p.roll) === side), 'sideways over the top'); assert.ok(run.slice(44, 58).every(p => p.hips > top + 0.1), 'clear of it');
    for (let k = 1; k <= 100; k++) assert.ok(Math.abs(run[k].hips - run[k - 1].hips) < 0.16 && Math.abs(run[k].roll - run[k - 1].roll) < 0.2, 'no jump at ' + k);
    assert.ok(Math.min(...run.slice(80).map(p => p.hips)) < lands + 0.75, 'and knees that give'); assert.ok(run[10].hips < 0.85 || tall, 'it gathers first');
  }
});

test('the cats: each its own coat, a day of sleep and washing, a hiss and away before a dog, and a hand that is liked for so long', async () => {
  const { CATS, Cats, lookOf, PACE } = await import('../web/island/js/cats.js'), { POSTURES, BUILDS, catMesh } = await import('../web/island/js/catform.js');
  const looks = Array.from({ length: 60 }, (_, n) => lookOf(n / 60)); assert.ok(new Set(looks.map(l => l.a.join() + l.b.join() + l.mark.join())).size >= 6); for (const l of looks) assert.ok(BUILDS[l.build] && l.size > 0.3 && l.size < 0.6); assert.deepEqual(lookOf(0.31), lookOf(0.31));
  for (const build of Object.keys(BUILDS)) { const m = catMesh(build, 0.5), all = Object.values(m).filter(v => ArrayBuffer.isView(v)); assert.ok(all.length > 1 && all.every(v => v.length && v.every(Number.isFinite)), build); }
  let state = 5; const dice = () => { state = (state * 16807) % 2147483647; return state / 2147483647; }, heard = [], s = { s: { x: 100, z: 100 }, now: 0, open: () => true, kerb: () => null, w: { traffic: null, ground: () => 0 }, sound: { play: n => heard.push(n) }, city: null, drive: null, moving: false, running: false };
  const cats = new Cats(s, dice), a = cats.born({ x: 0, z: 0, heading: 0, home: [0, 0], r: 12 }), live = (seconds, each) => { for (let t = 0; t < seconds; t += 0.05) { s.now += 50; cats.step(a, 0.05, Math.hypot(a.x - s.s.x, a.z - s.s.z), s.now); each?.(); } }, seen = new Set(); let slept = 0, was = [0, 0];
  live(2400, () => { seen.add(a.posture); if (a.act === 'sleep') slept++; assert.ok(Math.hypot(a.x - was[0], a.z - was[1]) <= (PACE.run + 0.5) * 0.05 && POSTURES[a.posture], a.posture); was = [a.x, a.z]; }); assert.ok(slept / 48000 > 0.25 && seen.has('loaf') && seen.has('wash') && seen.has('walk'), [...seen].join());
  const dog = { x: a.x + 2, z: a.z, act: 'walk' }; cats.foes = () => [dog]; a.act = 'sit'; a.goal = null; a.wait = 30; s.s.x = a.x + 12; s.s.z = a.z; const from = Math.hypot(a.x - dog.x, a.z - dog.z); let arched = 0; live(8, () => { arched += a.posture === 'arch'; }); assert.ok(arched > 20 && heard.includes('hiss')); assert.ok(Math.hypot(a.x - dog.x, a.z - dog.z) > from + 1, 'and gone'); cats.foes = null;
  Object.assign(a, { goal: null, act: 'sit', wait: 20, trust: 0.5, cross: 0, fright: 0 }); s.s.x = a.x + 0.6; s.s.z = a.z; let liked = 0, left = false; live(40, () => { if (!left) a.held = 1; if (a.squint > 0.5) liked++; if (a.act === 'flee') left = true; }); assert.ok(liked > 40 && left, 'stroked for ' + liked / 20 + ' s'); assert.match(cats.feels(a), /./);
  assert.equal(CATS.name, 'cat');
});

test('what is dropped with a ground is what is kept apart while the next one is made: nothing of the town in view goes with it', () => {
  const code = fs.readFileSync(new URL('../web/island/js/renderer.js', import.meta.url), 'utf8'), own = [...code.match(/const GROUND_OWN = \[([^\]]*)\]/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]);
  const dropped = [...code.match(/\n  unload\(\) \{[\s\S]*?\n  \}/)[0].matchAll(/this\.(\w+)(?= = )/g)].map(m => m[1]); assert.ok(dropped.length > 5);
  assert.deepEqual(dropped.filter(k => !own.includes(k)), []);
});

test('those who come out in the evening: a floor to dance on, friends on the sofas, players round a table, at their own hours', async () => {
  const { during, guests } = await import('../web/island/js/streetlife.js'), at = [100, 50, 0.8, 0.6, 4.6, 3.6, 3.2], place = (kind, plays) => ({ at, kind, plays, seats: [] });
  let floors = 0; for (let i = 0; i < 12; i++) {
    const here = { ...place('club', [['party', 100, 50, 0, 100, 48]]), at: [100 + i * 17, 50 - i * 9, 0.8, 0.6, 4.6, 3.6, 3.2] }, all = guests({ ...here, plays: [['party', here.at[0], here.at[1], 0, 0, 0]] }, { stools: 1 }), people = all.flatMap(p => p.people); floors = Math.max(floors, people.length);
    for (const p of people) { const dx = p.x - here.at[0], dz = p.z - here.at[1], u = dx * 0.8 + dz * 0.6, v = dz * 0.8 - dx * 0.6; assert.ok(Math.abs(u) < 4.5 && Math.abs(v) < 3.5, 'inside the four walls'); assert.ok(Math.hypot(dx, dz) > 0.9, 'room for the one played'); assert.equal(people.filter(q => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 0.9).length, 0, 'nobody in another'); }
    for (const post of all) assert.ok(during(post.hours, 23) && during(post.hours, 2) && !during(post.hours, 12));
  }
  assert.ok(floors >= 5, String(floors)); assert.deepEqual(guests(place('warung', []), { stools: 1 }), []); assert.deepEqual(guests(place('club', [['party', 100, 50, 0, 100, 48]]), { stools: 0 }), [], 'a town that is kept quiet');
  assert.ok(during([11, 1], 0) && during([11, 1], 11) && !during([11, 1], 1) && during([8, 17], 8) && !during([8, 17], 17));
});

test('in a room with a wall towards the street the camera stays between the walls', async () => {
  const { Haunts } = await import('../web/island/js/haunts.js'), room = { kind: 'karaoke', at: [10, 20, 0.6, 0.8, 3, 2.4, 3.2] }, haunts = new Haunts({ story: { w: { rooms: [room] } } }), on = (u, v) => [10 + 0.6 * u - 0.8 * v, 20 + 0.8 * u + 0.6 * v];
  assert.equal(haunts.inside(...on(0, 0)), room); assert.equal(haunts.inside(...on(0, 2.0)), null, 'on the doorstep one is still outside'); assert.equal(haunts.inside(...on(3.4, 0)), null);
  for (let a = 0; a < 12; a++) for (const [u, v] of [[0, 0], [2.5, -2], [-2, 1.2]]) { const [x, z] = on(u, v), dx = Math.cos(a / 2), dz = Math.sin(a / 2), far = Haunts.room(room, x, z, dx, dz), px = x + dx * far - 10, pz = z + dz * far - 20; assert.ok(Math.abs(px * 0.6 + pz * 0.8) < 2.73 && Math.abs(pz * 0.6 - px * 0.8) < 2.13 && far >= 0); }
});

test('hand to hand: two people reach for the same point between them, the thing goes over once, and nobody pays from afar', async () => {
  const { GAP, FAR, Handover } = await import('../web/island/js/handover.js'), make = far => { const st = { now: 0, s: { x: 0, z: 0 }, heading: 0, phase: 0, w: { ground: () => 2, redraw() {} }, open: () => true, playerTone: {} }; return { st, hand: new Handover(st), who: { x: far, z: 0 } }; };
  const run = (far, things, open) => { const { st, hand, who } = make(far); if (open) st.open = open; const began = hand.begin(who, things), seen = []; for (let i = 0; i < 700 && hand.on; i++) { const all = [{ npc: null, x: st.s.x, z: st.s.z, state: 'idle' }, { npc: { id: 'a' }, x: who.x, z: who.z, heading: 1, state: 'idle' }]; hand.step(1 / 60, all); if (hand.on) seen.push(all); } return { began, seen, st }; };
  const paid = run(2.6, { gives: 'hold_note', gets: 'hold_bag' }), met = paid.seen.filter(([a]) => a.state === 'touch'); assert.ok(paid.began && Math.abs(paid.st.s.x - (2.6 - GAP)) < 0.05, 'one steps up'); assert.ok(met.length > 150 && met.length < 200);
  for (const [a, b] of met) { assert.deepEqual(a.at, b.at); assert.ok(Math.abs(Math.hypot(a.at.x - a.x, a.at.z - a.z) - Math.hypot(b.at.x - b.x, b.at.z - b.z)) < 0.01 && Math.hypot(a.at.x - a.x, a.at.z - a.z) < 0.62); assert.equal([a.hold, b.hold].filter(Boolean).length, 1, 'it is in one hand, never in both nor in none'); }
  assert.equal(met.filter(([a], i) => i && a.hold !== met[i - 1][0].hold).length, 2, 'the note goes, the bag comes');
  assert.equal(make(9).hand.begin({ x: 9, z: 0 }, {}), false); assert.equal(run(FAR + 0.9, { gives: 'hold_note' }, () => false).seen.some(([a]) => a.state === 'touch'), false, 'behind something wide, no hand is held out into the air');
  const shake = run(1.6, {}).seen.filter(([a]) => a.how === 'shake'); assert.ok(shake.length > 100 && shake.every(([a, b]) => !a.hold && !b.hold));
});

test('the land goes up and down: four towns have their relief, the country round them is as high, their rivers lie low and rice stands on it', async () => {
  const { sown } = await import('../web/island/js/field.js'), box = vm.createContext({ module: { exports: {} }, console, performance, TextDecoder, Uint8Array }), at = p => new URL('../web/island/' + p, import.meta.url); box.importScripts = (...f) => f.forEach(n => vm.runInContext(fs.readFileSync(at('js/' + n), 'utf8'), box)); vm.runInContext(fs.readFileSync(at('js/worker.js'), 'utf8'), box);
  const SIDE = 20000, NODES = 40, U = 1e-6, LAT = 111320, bytes = p => { const b = fs.readFileSync(at(p)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
  for (const [name, most] of [['Canggu', 30], ['Seminyak', 14], ['Kuta', 8], ['Sanur', 10]]) {
    box.file_ = bytes(`data/${name}.bin`); const { terrain: T } = vm.runInContext('parse(file_)', box), [lat, lon] = JSON.parse(fs.readFileSync(at(`data/${name}.json`), 'utf8')).anchor; assert.ok(T, name); assert.ok(Math.max(...T.heights) > most, name);
    const high = (x, z) => { const u = (x - T.x0) / T.step, v = (z - T.z0) / T.step, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, k = j * T.nx + i, h = T.heights; return (h[k] * (1 - s) + h[k + 1] * s) * (1 - t) + (h[k + T.nx] * (1 - s) + h[k + T.nx + 1] * s) * t; };
    // the tile the middle of the town is on: the same heights, at the spots where it has them
    const ux = (lon - 114.40) / U, uy = (lat + 8.92) / U, kx = U * LAT * Math.cos(lat * Math.PI / 180), mx = T.x0 + (T.nx - 1) * T.step / 2, mz = T.z0 + (T.nz - 1) * T.step / 2, i = Math.floor((ux + mx / kx) / SIDE), j = Math.floor((uy - mz / U / LAT) / SIDE), b = fs.readFileSync(at(`data/bali/t/${i}_${j}.bin`)), n = NODES + 1, from = b.length - n * n * 2; let off = 0, sum = 0, all = 0;
    for (let q = 0; q < n; q += 2) for (let p = 0; p < n; p += 2) { const x = (i * SIDE + p * SIDE / NODES - ux) * kx, z = -(j * SIDE + q * SIDE / NODES - uy) * U * LAT; if (Math.abs(x - mx) > 600 || Math.abs(z - mz) > 600) continue; const theirs = b.readInt16LE(from + (q * n + p) * 2) / 10, ours = high(x, z); if (ours < 0.2 || theirs === 0) continue; off = Math.max(off, Math.abs(theirs - ours)); sum += ours; all++; }
    assert.ok(all > 20 && sum / all > 0.8, `${name}: ${all} spots, ${(sum / all).toFixed(1)} m`); assert.ok(off < 0.25, `${name}: ${off.toFixed(2)} m apart`);
  }
  // rice where a town says itself what lies there (255), and where the picture of the country has rice; grass elsewhere
  const cover = kind => ({ size: 4, box: [0, 0, 1 / 100, 1 / 100], map: new Uint8Array(16).fill(kind) }), bare = kind => sown(null, { box: [0, 0, 1 / 100, 1 / 100], cover: cover(kind) })[0];
  assert.equal(bare(255), 0); assert.equal(bare(5), 0); assert.equal(bare(3), 51); assert.equal(bare(0), 0);
});

test('a field lies on the squares of the relief: whole, without a gap, in few triangles', () => {
  const read = f => fs.readFileSync(inWeb(f), 'utf8'), box = vm.createContext({ module: { exports: {} }, console, performance }); box.importScripts = (...f) => f.forEach(n => vm.runInContext(read('js/' + n), box)); vm.runInContext(read('js/worker.js'), box);
  const nx = 12, nz = 12, step = 16, heights = Float32Array.from({ length: nx * nz }, (_, k) => 6 + 3 * Math.sin(k % nx * 0.7) + 2 * Math.cos(Math.floor(k / nx) * 0.9)); box.land_ = { nx, nz, x0: -40, z0: -30, step, heights };
  box.ring_ = [[-20, -11], [97, 3], [120, 88], [31, 71], [-9, 120]];
  const { data, index } = vm.runInContext('(() => { const f = new Flat(groundFrom(land_), land_); f.polygon(ring_, G.FARM); return f; })()', box), at = i => [data[i * 6], data[i * 6 + 1], data[i * 6 + 2]];
  let area = 0, worst = 0; const on = (x, z) => { const u = (x + 40) / step, v = (z + 30) / step, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, h = (a, b) => heights[(j + b) * nx + i + a]; return s > t ? h(0, 0) + (h(1, 0) - h(0, 0)) * s + (h(1, 1) - h(1, 0)) * t : h(0, 0) + (h(1, 1) - h(0, 1)) * s + (h(0, 1) - h(0, 0)) * t; };
  for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [0, 1, 2].map(k => at(index[i + k])); area += Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) / 2; const m = [0, 1, 2].map(k => (a[k] + b[k] + c[k]) / 3); worst = Math.max(worst, Math.abs(m[1] - on(m[0], m[2]))); }
  let whole = 0; box.ring_.forEach(([x, z], i) => { const [p, q] = box.ring_[(i + 1) % box.ring_.length]; whole += (x * q - p * z) / 2; }); whole = Math.abs(whole);
  assert.ok(Math.abs(area - whole) < whole * 0.001, `${area.toFixed(1)} m² of ${whole.toFixed(1)}`); assert.ok(worst < 0.2, `${worst.toFixed(3)} m off the land`); assert.ok(index.length / 3 < whole / 256 * 6, `${index.length / 3} triangles for ${(whole / 256).toFixed(0)} squares`);
});

test('the bill of a table: somebody of the house steps up, and the note passes when they are there', async () => {
  const { Table } = await import('../web/island/js/table.js'), ayu = { id: 'ayu', b: { x: 9, z: 0, heading: 0 } }, passed = []; let asked = null;
  const st = { now: 1000, s: { x: 0, z: 0 }, open: () => true, wayOut: (x, z) => [x, z], w: { redraw() {}, ground: () => 0 }, render() {}, toast() {}, sound: {}, talking: null, bonds: { touch() {} }, bazaar: { deed() {}, after() {} },
    lives: { now: 1, find: id => (id === 'ayu' ? ayu : null), begin() {}, paths: { ask: (b, to, then) => { asked = to; then([[b.x, b.z], [to.x, to.z]]); } } }, handover: { begin: who => { const near = Math.hypot(who.b.x - st.s.x, who.b.z - st.s.z) < 4.4; if (near) passed.push(who.id); return near; } } };
  const T = new Table({ story: st, s: {} }); Object.defineProperty(T, 'house', { value: { keeper: 'ayu' }, configurable: true }); Object.defineProperty(T, 'eco', { value: { balance: 90000, pay() {}, tip: () => false }, configurable: true }); Object.defineProperty(T, 'cook', { value: 'Ayu', configurable: true });
  T.now = { spot: { x: 0.6, z: 0, face: 0 }, from: [0, 0], plates: [], bill: [{ id: 'nasi', ask: 35000 }], since: 0 };
  T.settle(); assert.ok(asked && Math.abs(Math.hypot(asked.x, asked.z) - 1.2) < 1e-6 && asked.x > 0.9, JSON.stringify(asked)); assert.equal(ayu.mode, 'go');
  T.pay(0); assert.equal(passed.length, 0, 'nothing passes across the garden'); assert.equal(T.step(), true);
  ayu.b.x = 1.2; st.now += 2000; T.step(); assert.deepEqual(passed, ['ayu']); assert.equal(T.step(), false);
});

test('past the relief the land goes on at the height of its edge, and at the sea by the sea', async () => {
  const { edgeOf } = await import('../web/island/js/renderer.js'), of = heights => edgeOf({ grid: [3, 3], heights: Int16Array.from(heights) });
  assert.equal(of([10400, 10300, 10500, 10280, 900, 10400, 10310, 10290, 10450]), 1028); assert.equal(of([300, 0, -20, 400, 500, 0, 200, 100, 0]), 0);
});

test('a door: the leaf turns on its hinge, swings open, falls shut, and stands in the way until it has given way', async () => {
  const { Doors, KINDS: SORTS, THROUGH, ANSWERS, AGAIN, handle, hourly, leaf, side, swing } = await import('../web/island/js/doors.js');
  for (const kind of Object.keys(SORTS)) for (const s of [-1, 1]) for (const turn of [0, 0.7, 2.4]) {
    const d = { kind, x: 5, z: -3, y: 2, ux: Math.cos(turn), uz: Math.sin(turn), half: 0.9, a: 0, v: 0, to: 0 }, hinge = leaf(d, s);
    assert.ok(Math.abs(Math.hypot(hinge.x - 5, hinge.z + 3) - 0.9) < 1e-9 && Math.hypot(hinge.x + hinge.dx * 0.9 - 5, hinge.z + hinge.dz * 0.9 + 3) < 1e-9, 'shut, both leaves meet in the middle');
    for (const w of [-1, 1]) { const shut = handle(d, s, w); assert.ok(side(d, shut.x, shut.z) * w > 0 && Math.hypot(shut.x - 5, shut.z + 3) < 0.3 && Math.abs(shut.y - 2 - SORTS[kind].up) < 1e-9, 'the handle is on one’s own side, by the free edge'); }
    d.to = -SORTS[kind].wide; let t = 0, through = 0; for (; t < 4; t += 1 / 60) { swing(d, 1 / 60); assert.ok(Math.abs(d.a) <= SORTS[kind].wide + 0.061, 'past its stop'); if (!through && Math.abs(d.a) > THROUGH) through = t; }
    assert.ok(through > 0.05 && through < 0.9, `${kind}: ${through.toFixed(2)} s before one gets through`); assert.ok(Math.abs(d.a - d.to) < 0.02 && Math.abs(d.v) < 0.05, `${kind} never comes to rest`);
    const open = leaf(d, s); assert.ok(side(d, open.x + open.dx * 0.9, open.z + open.dz * 0.9) < -0.8, 'it opens away from who pushed'); d.to = 0; for (t = 0; t < 6; t += 1 / 60) swing(d, 1 / 60); assert.equal(d.a, 0, `${kind} does not fall shut`);
  }
  // a shop's door, walked into, opened by hand, walked through, and shut behind one
  const heard = [], room = { at: [0, 0, 1, 0], base: 0, doors: [['glass', 0, 0, 0.82, 0.12]] }, st = { now: 0, s: { x: 0.1, z: 0.62 }, heading: 0, moving: true, speed: 1, keys: new Set(), close() {}, free: () => true, phase: 0, playerTone: {}, hand() {}, sound: { play: n => heard.push(n) }, w: { rooms: [room], things: {}, ground: () => 0, redraw() {} }, obstacles: { near: () => [] } }, D = new Doors(st);
  assert.equal(D.bump(0.1, 0.2, 0.22, 0.1, 0.62), true, 'a shut door is no hole in the wall'); assert.equal(D.bump(1.6, 0.2, 0.22, 1.6, 0.62), false); assert.equal(D.bump(0.1, 0.62, 0.22, 0.1, 0.25), false, 'one may step back from it'); assert.equal(D.shut(room, 0, 3), true); assert.equal(D.offer().label, 'Open the door');
  assert.equal(D.against(1, 0), false, 'along it is not into it'); assert.equal(D.against(0, -1), true); assert.ok(D.holds); const you = { x: 0.1, z: 0.62, state: 'idle' }; let reach = 9, freed = 0;
  for (let i = 0; i < 120 && D.act; i++) { st.now += 1000 / 60; if (D.act.free) { st.s.z -= 1.2 / 60; you.z = st.s.z; } D.step(1 / 60, [you]); if (D.act?.point) reach = Math.min(reach, Math.hypot(D.act.point.x - st.s.x, D.act.point.z - st.s.z)); if (!freed && !D.holds) freed = i / 60; }
  assert.ok(reach < 0.85, `the handle is ${reach.toFixed(2)} m away`); assert.ok(freed > 0.3 && freed < 1.4, `${freed.toFixed(2)} s`); assert.equal(D.bump(0.1, 0.2, 0.22, 0.1, 0.62), false); assert.equal(D.shut(room, 0, 3), false); assert.ok(heard.includes('swing'));
  st.s.z = you.z = -4; for (let i = 0; i < 400; i++) D.step(1 / 60, [you]); assert.equal(D.around()[0].a, 0, 'it shuts by itself'); assert.ok(heard.includes('latch'));
  // others go through as well, and nobody has to be asked
  D.step(1 / 60, [you, { x: 0, z: 0.7, state: 'walk' }]); assert.ok(D.around()[0].to < 0);
  for (const when of ['morning', 'day', 'evening', 'night']) assert.ok(ANSWERS[when].length > 3 && ANSWERS[when].every(l => /^[\x20-\x7e…’éü]+$/u.test(l)), when); assert.ok(AGAIN.length > 3); assert.deepEqual([hourly(7), hourly(13), hourly(20), hourly(2), hourly(2, 'day'), hourly(13, 'evening')], ['morning', 'day', 'evening', 'night', 'day', 'evening']);
});

test('the gate of a yard is a wall until it is open, and the camera still minds its roof', async () => {
  const { Obstacles } = await import('../web/island/js/obstacles.js'), gate = new Float32Array([0, 0, 0, 1, 0, 1, 0.5]), o = new Obstacles({ things: { gate }, trees: new Float32Array(0), posts: new Float32Array(0), ground: () => 0 });
  const leaves = o.near(0, 0).find(b => b.door === 0); assert.ok(leaves, 'its leaves are a thing of their own'); assert.ok(o.hit(0, 0, 0.2)); o.doors = { ajar: i => i === 0 }; assert.ok(!o.hit(0, 0, 0.2), 'open, one walks through'); assert.ok(o.hit(1, 0, 0.2) || o.hit(-1, 0, 0.2) || o.hit(1.2, 0, 0.2), 'its pillars stay');
});

test('the floor of a shop is level, whatever the land does, and its forecourt runs down to the street', async () => {
  const { Pavements } = await import('../web/island/js/pavement.js'), { roadMap: mapped, stations: along } = await import('../web/island/js/roads.js').catch(() => ({})); assert.ok(Pavements);
  const land = (x, z) => 4 + x * 0.12 + z * 0.05, P = Object.create(Pavements.prototype), rooms = [{ at: [0, 0, 1, 0, 4, 3], base: 4.4 }], yard = [0, 5, 1, 0, 4, 2, 4.52, 4.52, 4.2, 4.9];
  Object.defineProperty(P, 'land', { value: land }); P.courts = { at: () => [yard] }; P.room = undefined;
  const top = (x, z) => land(x, z) + P.apron(x, z); assert.ok(Math.abs(top(-3.9, 3.02) - 4.52) < 0.02 && Math.abs(top(3.9, 3.02) - Math.max(4.52, land(3.9, 3.02) + 0.02)) < 0.02, 'level with the floor at the door'); assert.ok(Math.abs(top(-3.99, 6.99) - 4.2) < 0.02, 'down to the street'); assert.equal(P.apron(9, 9), 0);
  for (let x = -3.9; x < 3.8; x += 0.25) for (let z = 3.05; z < 6.8; z += 0.25) assert.ok(Math.abs(top(x + 0.25, z) - top(x, z)) < 0.2 && P.apron(x, z) >= 0.02, 'a step in it');
});

test('what an animal feels comes at once, goes slowly, and shows: by its ears, its tail, its back', async () => {
  const [{ FEELS, HEARD, Mood, SHOWS, felt, showing }, { Body, POSTURES }, { REST: AT }] = await Promise.all(['instinct', 'dogmotion', 'dogform'].map(n => import(`../web/island/js/${n}.js`)));
  const m = new Mood('dog'); assert.equal(m.top, null); m.feel('joy', 1); const glad = m.joy; assert.ok(glad > 0.8 && new Mood('monkey').feel('joy', 1).joy > glad && new Mood('cat').feel('joy', 1).joy < glad && new Mood('chicken').feel('joy', 1).joy < 0.3, 'by their wits');
  m.feel('joy', 0.2); assert.equal(m.joy, glad, 'told twice, it is no less glad'); m.step(1); assert.ok(m.joy < glad && m.joy > glad - 0.2); m.feel('fear', 1); assert.equal(m.top, 'fear'); assert.ok(m.shown.joy < 0.3, 'fear hides the rest'); for (let i = 0; i < 60; i++) m.step(1); assert.equal(m.top, null); for (const f of FEELS) assert.equal(m[f], 0);
  for (const kind in SHOWS) for (const f in SHOWS[kind]) for (const k in SHOWS[kind][f]) assert.ok(Number.isFinite(SHOWS[kind][f][k])); for (const h of Object.values(HEARD)) assert.ok(h.r > 5 && h.r <= 40 && h.fear <= 1 && h.keen > 0);
  assert.equal(showing(SHOWS.dog, null), null); assert.equal(showing(SHOWS.dog, { joy: 0 }), null); assert.ok(Math.abs(felt([[{ t0: -2 }, 1]], 't0', 0.5, true)) < 0.5, 'sitting, its tail stays on the ground');
  const seen = (moods, posture = 'stand', more = {}) => { const b = new Body(0.4); for (let i = 0; i < 90; i++) b.pose({ x: 0, z: 0, heading: 0, posture, speed: 0, moods, ...more }, 1 / 30, () => 0); const at = (bone, p) => [0, 1, 2].map(r => b.bones[bone * 12 + r * 4] * p[0] + b.bones[bone * 12 + r * 4 + 1] * p[1] + b.bones[bone * 12 + r * 4 + 2] * p[2] + b.bones[bone * 12 + r * 4 + 3]); return { tail: at(22, AT.tip)[1], ear: at(23, [0.034, 0.75, 0.338])[2], back: at(1, AT.chest)[1], nose: at(3, [0, 0.64, 0.42])[1], b, at }; };
  const calm = seen(null), fear = seen({ fear: 1 }), anger = seen({ anger: 1 }), joy = seen({ joy: 1 }), sad = seen({ sad: 1 }), keen = seen({ keen: 1 });
  assert.ok(fear.tail < 0.3 && fear.tail < calm.tail - 0.25, `between its legs: ${fear.tail.toFixed(2)} of ${calm.tail.toFixed(2)}`); assert.ok(anger.tail > calm.tail && sad.tail < calm.tail - 0.1, 'up, and down'); assert.ok(fear.back < calm.back - 0.02 && anger.back >= calm.back - 0.005, 'low, and tall');
  assert.ok(fear.nose < calm.nose - 0.03 && keen.nose > calm.nose, 'its head too'); assert.ok(fear.ear > keen.ear, 'ears back, ears up'); assert.ok(joy.b.p.tongue > 0.3);
  for (const p of ['shake', 'belly', 'cower', 'howl', 'yawn'].filter(p => POSTURES[p])) { const s = seen({ joy: 0.5 }, p); assert.ok([...s.b.bones].every(Number.isFinite), p); assert.ok(s.nose > -0.02, `${p}: its head is in the ground`); }
  const back = seen(null, 'belly'), paws = [25, 26, 27, 28].map((bone, i) => back.at(bone, (i < 2 ? AT.front : AT.hind)[3].map((v, k) => (k || i % 2 === 0 ? v : -v)))[1]); assert.ok(paws.every(y => y > 0.12), `on its back, its paws are in the air: ${paws.map(y => y.toFixed(2))}`);
});

test('dogs feel: one hides from a crash and shakes it off, one barks at it; a friend comes when waved to, rolls over, sees you off, and comes to you when you are down', async () => {
  const { Fauna } = await import('../web/island/js/animals.js'), noise = []; let state = 9; const dice = () => { state = (state * 16807) % 2147483647; return state / 2147483647; }, chance = Math.random; Math.random = dice;
  try {
    const s = { now: 0, s: { x: 30, z: 0 }, open: () => true, land: () => true, kerb: () => -5, w: { solid: () => false, ground: () => 0, sea: () => false, traffic: { close: [] } }, sound: { play: n => noise.push(n) } }, f = new Fauna(s, [{ kind: 'dog', at: [0, 0], n: 3, r: 3 }]), [shy, bold, mild] = f.pack; f.dogs.dice = dice;
    const put = (a, x, z, temper) => Object.assign(a, { x, z, home: [0, 0], r: 20, temper, goal: null, then: null, act: 'stand', wait: 30, going: 0, placed: true, barks: 0, chatAt: 1e9, metAt: 1e9 }), live = (seconds, each = () => {}) => { for (let i = 0; i < seconds * 30; i++) { s.now += 1000 / 30; f.step(1 / 30, s.now); each(); } };
    put(shy, 0, 0, 0.1); put(bold, 0, 6, 0.9); put(mild, 0, -6, 0.45); live(0.5); f.hear('crash', 4, 0); const were = new Set(); live(1); assert.ok(noise.includes('bark'), 'nobody barks at it'); assert.ok(shy.mood.fear > 0.5 && bold.mood.anger > 0.3 && mild.mood.keen > 0.3, JSON.stringify([shy.mood, bold.mood]));
    live(16, () => were.add(shy.act)); for (const act of ['cower', 'shake']) assert.ok(were.has(act), `it does not ${act}: ${[...were]}`); assert.ok(Math.hypot(shy.x - 4, shy.z) > 5, 'it stays by the crash');
    // waved to
    for (const a of [shy, bold]) put(a, 0, 90, a.temper); put(mild, 24, 0, 0.45); mild.mood.fear = 0; live(0.3); f.beckon(); live(0.4); assert.ok(Math.abs(mild.tilt) > 0.2 || mild.goal, 'it does not even tilt its head'); live(7.5); assert.ok(Math.hypot(mild.x - 30, mild.z) < 1.6, 'it does not come'); assert.equal(mild.act, 'meet');
    // stroked: glad, then on its back; then it shakes itself, and goes along
    live(3, () => { mild.held = 0.5; }); assert.equal(mild.posture, 'sit'); assert.ok(mild.wag > 0.8 && mild.friend === 1); live(4, () => { mild.held = 0.5; }); assert.equal(mild.posture, 'belly'); mild.held = 0; live(0.3); assert.equal(mild.act, 'shake'); live(1.2); assert.notEqual(mild.act, 'shake');
    s.moving = true; let far = 0; live(8, () => { s.s.x += 1.2 / 30; far = Math.max(far, Math.hypot(mild.x - s.s.x, mild.z)); }); s.moving = false; assert.ok(far < 9, `it stays behind: ${far.toFixed(1)} m`);
    mild.follow = 1; live(1); assert.equal(mild.act, 'miss'); assert.ok(mild.mood.sad > 0.6 && mild.wag < 0.2); live(2); assert.ok(noise.includes('whine'), 'and says nothing');
    // back after a while: at a run, and beside itself
    s.s.x += 300; live(60); s.s.x = mild.x + 10; s.s.z = mild.z; put(mild, mild.x, mild.z, 0.45); live(0.6); assert.ok(mild.mood.joy > 0.7 && mild.going > 1.5, `${mild.act} ${mild.going}`); live(5); assert.ok(noise.includes('yip')); assert.ok(Math.hypot(mild.x - s.s.x, mild.z - s.s.z) < 9);
    // and when one lies on the ground
    put(mild, s.s.x + 7, s.s.z, 0.45); s.accident = { held: true }; live(5); assert.equal(mild.act, 'worry'); assert.ok(Math.hypot(mild.x - s.s.x, mild.z - s.s.z) < 1.3); s.accident.held = false; live(0.5); assert.equal(mild.act, 'meet'); assert.ok(mild.mood.joy > 0.6);
    // one that holds the street to be its own growls at who comes too near, and touches nobody
    put(bold, s.s.x + 2, s.s.z, 0.9); Object.assign(bold.mood, { joy: 0, fear: 0, sad: 0 }); bold.friend = 0; put(mild, 0, 90, 0.45); live(0.5); assert.equal(bold.act, 'warn'); assert.ok(noise.includes('growl')); live(12); assert.ok(Math.hypot(bold.x - s.s.x, bold.z - s.s.z) > 0.6);
  } finally { Math.random = chance; }
});

test('macaques feel: a frightened young one goes to its mother’s arms, a male says no three times, and a nosy one holds out its hand to who keeps still', async () => {
  const { Fauna } = await import('../web/island/js/animals.js'), { skin } = await import('../web/island/js/petting.js'), { MACAQUES } = await import('../web/island/js/macaques.js'), noise = []; let state = 21; const dice = () => { state = (state * 16807) % 2147483647; return state / 2147483647; }, chance = Math.random; Math.random = dice;
  try {
    const s = { now: 0, s: { x: 60, z: 60 }, open: () => true, land: () => true, w: { solid: () => false, ground: () => 0, sea: () => false }, sound: { play: n => noise.push(n) } }, f = new Fauna(s, [{ kind: 'monkey', at: [0, 0], n: 6, r: 4 }]), T = f.apes, P = T.pack, of = b => P.find(a => a.build === b); T.dice = dice;
    const live = (seconds, each = () => {}) => { for (let i = 0; i < seconds * 30; i++) { s.now += 1000 / 30; f.step(1 / 30, s.now); each(); } }, calm = () => { for (const a of P) { T.part(a); a.then = null; T.rest(a, 'sit', 30); a.goal = null; a.nerve = 0; a.used = 0; for (const k of ['joy', 'fear', 'anger', 'sad', 'keen', 'tender']) a.mood[k] = 0; } };
    calm(); const young = of('anak'), was = new Set(); f.hear('crash', young.x + 3, young.z); live(6, () => { was.add(young.act); if (young.act === 'hug') { assert.equal(young.with.act, 'hug'); assert.ok(Math.hypot(young.x - young.with.x, young.z - young.with.z) < 0.6 && young.touch); } }); assert.ok(was.has('hug'), `it does not go to its mother: ${[...was]}`);
    // the male: each time a little plainer, and never a hand on anybody
    calm(); const male = of('jantan'), steps = []; for (const a of P) if (a !== male) { a.x += 40; a.home = [a.x, a.z]; } s.s.x = male.x + 1.6; s.s.z = male.z; live(24, () => { if (['threat', 'slap'].includes(male.act) && steps.at(-1) !== male.act) steps.push(male.act); assert.ok(Math.hypot(male.x - s.s.x, male.z - s.s.z) > 0.55, 'on top of one'); }); assert.ok(steps[0] === 'threat' && steps.includes('slap'), steps.join()); assert.ok(noise.includes('chatter'));
    // keep still, and one comes
    calm(); const she = of('betina'); Object.assign(she, { nosy: 0.9 }); for (const a of P) if (a !== she) { a.nosy = 0; a.x += 50; a.home = [a.x, a.z]; } s.s.x = she.x + 3; s.s.z = she.z; s.moving = false; live(14, () => { if (she.act === 'ask') she.wait = 5; }); assert.equal(she.act, 'ask', 'it does not come'); const gap = Math.hypot(she.x - s.s.x, she.z - s.s.z); assert.ok(gap < 1.2, `${gap.toFixed(2)} m`);
    live(2, () => { she.held = 0.5; MACAQUES.pose(she, 1 / 30, () => 0); }); assert.equal(she.posture, 'ask'); assert.ok(she.mood.tender > 0.4); const palm = skin(she, 16, [-0.07, 0, 0.17]); assert.ok(palm.y > 0.12 && Math.hypot(palm.x - s.s.x, palm.z - s.s.z) < gap - 0.12, 'its hand is not held out');
    she.held = 0; live(0.4); assert.ok(she.mood.joy > 0.8 && noise.includes('coo')); live(4); assert.ok(Math.hypot(she.x - s.s.x, she.z - s.s.z) > gap + 0.5, 'it does not bound off');
    calm(); s.s.x = she.x + 3; live(14, () => { if (she.act === 'ask') { s.moving = true; } }); assert.ok(she.act !== 'ask', 'one step, and it is gone');
  } finally { Math.random = chance; }
});

test('the hand strays: along a wall, over a coping, round a trunk, through ripe rice; it lies on them, keeps to what one passes, and lets go', async () => {
  const { Brush, nearest: near, paddy, stands } = await import('../web/island/js/brush.js'), wall = { x: 0.55, z: 0, ux: 0, uz: 1, hw: 8, hd: 0.1, y: 0, top: 1.9 }, low = { x: -0.5, z: 0, ux: 0, uz: 1, hw: 8, hd: 0.12, y: 0, top: 0.95 }, trunk = { x: 0.62, z: -1.5, r: 0.2, y: 0, top: 6 };
  assert.deepEqual([near(wall, 0, 0).x, near(wall, 0, 3).z, near(trunk, 0.62, -1.5)], [0.55 - 0.1, 3, null]); assert.ok(Math.abs(near(trunk, 0, -1.5).d - 0.42) < 1e-9);
  const place = (list, solid = () => false, field = null, fields = 1) => ({ s: { x: 0, z: 0 }, heading: 0, moving: true, obstacles: { near: () => list }, w: { ground: () => 0, solid, inside: () => true, renderer: () => ({ field, scene: { fields } }) }, hand() { this.felt = (this.felt || 0) + 1; }, sound: { rush() { heard++; } } }); let heard = 0;
  const go = (st, seconds, more = {}, each = () => {}) => { const b = st.brush ||= new Brush(st); for (let i = 0; i < seconds * 60; i++) { if ((more.state || 'walk') === 'walk') st.s.z -= 1.2 / 60; const you = { x: st.s.x, z: st.s.z, heading: 0, state: 'walk', ...more }; b.step(1 / 60, [you]); each(you.brush, b); } return b; };
  // a wall on the right, higher than one: flat on its face; for a while, and then not at once again
  let st = place([wall]), most = 0, on = 0; st.s.z = 4; go(st, 14, {}, b => { if (b) { on++; most = Math.max(most, b.k); assert.equal(b.side, -1); assert.ok(b.z < st.s.z + 0.35 && b.z > st.s.z - 0.6, 'it stays behind'); if (b.k > 0.9) { assert.ok(Math.abs(b.x - 0.45) < 0.03, `${b.x}`); assert.ok(b.n[0] < -0.95 && b.y > 0.9 && b.y < 1.3); } } }); assert.equal(most, 1); assert.ok(on > 60 * 7 && on < 60 * 11, `${on / 60} s of 14`); assert.ok(st.felt >= 1 && st.felt < 3 && heard > 4);
  // it does not reach for what is too far, behind a step, or before one; nor with something in it, nor at a run
  for (const [list, more] of [[[{ ...wall, x: 0.9 }], {}], [[{ ...wall, x: 0, z: -9, ux: 1, uz: 0 }], {}], [[{ ...low, top: 0.5 }], {}], [[{ ...low, rough: true }], {}], [[wall], { hold: 'hold_bag' }], [[wall], { state: 'run' }], [[wall], { state: 'idle' }]]) go(place(list), 1.5, more, b => assert.ok(!b));
  // a coping: on top of it, palm down; standing still, it stays a moment and drops
  st = place([low]); go(st, 2, {}, b => { most = b?.k || 0; }); assert.equal(st.brush.now.what, 'top'); assert.ok(most > 0.99 && st.brush.now.side === 1 && Math.abs(st.brush.now.y - 0.95) < 1e-6 && Math.abs(st.brush.now.x + 0.45) < 0.1); go(st, 1, { state: 'idle' }); assert.ok(st.brush.k > 0.9); go(st, 3, { state: 'idle' }); assert.equal(st.brush.now, null);
  // the wall of a house, known only as solid ground; a trunk one passes
  st = place([], x => x < -0.42); go(st, 1); assert.equal(st.brush.now.what, 'wall'); assert.ok(Math.abs(st.brush.now.x + 0.42) < 0.02 && st.brush.now.n[0] > 0.95); st = place([trunk]); let held = 0; go(st, 3, {}, b => { if (b?.k > 0.9) held++; }); assert.ok(held > 8, `${held}`); assert.equal(st.brush.now, null);
  // rice: only where it is high enough, never on the banks, among the houses, or where nothing is sown
  const spots = []; for (let x = 0; x < 200; x += 3.7) for (let z = 0; z < 200; z += 4.3) { const p = paddy(x, z); assert.ok(p.pick >= 0 && p.pick < 1); spots.push(p); } assert.ok(spots.filter(p => p.bank).length / spots.length < 0.14 && spots.some(p => p.bank)); assert.deepEqual([0.1, 0.5, 0.7, 0.9].map(stands), [0.74, 0, 0.86, 0]);
  let at = null; for (let x = 0; x < 300 && !at; x += 5) for (let z = 0; z < 300 && !at; z += 5) if ([0, 1, 2, 3].every(d => { const p = paddy(x + 0.46, z - d); return !p.bank && stands(p.pick) > 0.8; })) at = [x, z]; const plain = { plain: () => true };
  for (const [solid, field, fields, yes] of [[undefined, plain, 1, true], [undefined, plain, 2, false], [undefined, { plain: () => false }, 1, false], [(x, z) => Math.hypot(x - at[0], z - at[1]) > 12, plain, 1, false]]) { st = place([], solid, field, fields); [st.s.x, st.s.z] = at; go(st, 1); assert.equal(st.brush.now?.what === 'rice', yes); }
  // and the palm lies there, on all bodies, with the arm it has (measured 4.5 cm nearer the wrist than where it lies)
  for (const q of await bodies()) for (const side of [1, -1]) for (const [what, p, n, off] of [['wall', [0.44, 1.1, -0.12], [-1, 0, 0], 0.065], ['wall', [0.3, 1.1, -0.34], [-1, 0, 0], 0.065], ['top', [0.45, 0.95, -0.1], [0, 1, 0], 0.065], ['trunk', [0.42, 1.1, -0.2], [-1, 0, 0], 0.065], ['rice', [0.46, 0.77, -0.1], [0, 1, 0], 0.085]]) {
    const b = { side, x: -side * p[0], y: p[1], z: p[2], n: [-side * n[0], n[1], n[2]], k: 1, what }; let far = 0; acted(q, { state: 'walk', brush: b }, 1.2, m => { if (m.s > 0.4) far = Math.max(far, apart(m.palm(side), [b.x, b.y, b.z])); }); assert.ok(far < off, `${q.id}, ${what}, ${side}: ${(far * 100).toFixed(1)} cm`);
  }
});

// ---------------------------------------------------------------------------- what goes on in people's heads (minds.js, bonds.js)

const { FINE, LADDER, Mind, Minds, NEEDS, dayOf, flawOf, projectOf, recallLine } = await import('../web/island/js/minds.js'), heads = await import('../web/island/js/mind-words.js'), { RECALLS, STIRS } = await import('../web/island/js/bonds.js');
const temperOf = (warm, calm, curious = 0.5, busy = 0.4) => ({ warm, calm, curious, busy });

test('affection, trust and fear move apart, the last ten things are remembered by the meeting they belong to, and an old save is right as it is', () => {
  let now = 0; const old = { rep: 4, me: { name: 'Mia' }, bonds: { 'canggu.ayu': { t: 40, n: 6, met: true, told: true, d: 'gift' } }, news: [] }, s = social(old), b = new Bonds(s, () => now, 'canggu');
  assert.deepEqual(s.bonds, old.bonds, 'nothing lost, nothing made up'); assert.deepEqual(b.feels('ayu'), { trust: 40, affection: 0, fear: 0 }); assert.deepEqual(b.past('ayu'), []);
  for (const deed of Object.keys(STIRS)) assert.ok(DONE_TO[deed], deed);
  b.meet('ayu'); b.touch('ayu', 'dance'); now += 300; b.meet('ayu'); b.touch('ayu', 'strike'); let f = b.feels('ayu'); assert.ok(f.trust > 15 && f.fear > 40 && f.affection < 0, JSON.stringify(f));      // trusted a little still, and feared
  now += 5; b.touch('ayu', 'strike'); now += 5; b.touch('ayu', 'sorry'); assert.deepEqual(b.past('ayu'), [{ deed: 'dance', ago: 1, times: 1 }, { deed: 'strike', ago: 0, times: 2 }, { deed: 'sorry', ago: 0, times: 1 }]); assert.ok(b.feels('ayu').fear < 90);
  const fear = b.feels('ayu').fear; b.pass(240); b.pass(240); assert.ok(b.feels('ayu').fear < fear * 0.6, 'fear goes first');
  for (let i = 0; i < 30; i++) { now += 1000; b.meet('ayu'); b.touch('ayu', ['greet', 'interest', 'tip'][i % 3]); } assert.equal(b.past('ayu').length, RECALLS);
  const again = social(JSON.parse(JSON.stringify(s))); assert.deepEqual(again.bonds, s.bonds, 'and it comes back whole'); assert.ok(JSON.stringify(s.bonds['canggu.ayu']).length < 320);
  // what is odd in a save goes, the rest stays
  const odd = social({ bonds: { x: { t: 3, n: 1, a: 'much', f: -4, p: [['strike', 1, 1], ['fly', 1, 1], 7, ['greet', 'x', 1]], j: [1] }, y: { t: 1, n: 1, a: 1e9, f: 1e9, j: [2, 400] } } }).bonds; assert.deepEqual(odd.x, { t: 3, n: 1, met: false, told: false, p: [['strike', 1, 1]] }); assert.deepEqual([odd.y.a, odd.y.f, odd.y.j], [100, 100, [2, 100]]);
  // those of the road are forgotten with the visit
  b.touch('p0.4', 'aid'); assert.ok(b.feels('p0.4').affection > 0); b.moved('Kuta'); assert.equal(b.feels('p0.4').affection, 0);
});

test('a mind: the same person every time, a mood that comes back, a body that asks, and time that may pass all at once', () => {
  const soul = { temper: temperOf(0.7, 0.6), local: true, job: 'fruit seller', likes: ['marche'] }, a = new Mind('sari', soul), b = new Mind('sari', soul); assert.deepEqual([a.v, a.a, a.needs, a.flaw, a.project.id], [b.v, b.a, b.needs, b.flaw, b.project.id]);
  assert.notDeepEqual(new Mind('ayu', soul).needs, a.needs);
  for (let i = 0; i < 240; i++) a.pass(0.25, { sun: 0.7 }); b.pass(60, { sun: 0.7 }); assert.ok(Math.abs(a.v - b.v) < 0.03 && NEEDS.every(n => Math.abs(a.needs[n] - b.needs[n]) < 0.04), 'a minute is a minute');
  a.feel(-1.4); assert.ok(['tense', 'low'].includes(a.mood)); const low = a.v; a.needs = { hunger: 0, thirst: 0, tired: 0, heat: 0 }; for (let i = 0; i < 80; i++) a.pass(1, { sun: 0.1 }); assert.ok(a.v > low + 0.5, 'it passes');
  // each need, and what answers it
  a.needs = { hunger: 1, thirst: 1, tired: 1, heat: 1 }; assert.ok(a.lack && a.pace < 0.95); const worst = { ...a.needs }; a.pass(20, { eats: true, drinks: true, rests: true, sun: 0.1 }); for (const n of NEEDS) assert.ok(a.needs[n] < worst[n], n);
  a.pass(5000, { sun: 0.7 }); assert.equal(a.lack, null, 'whoever was out of sight for an hour has seen to it');
  // it shows
  const face = (v, wound, needs = {}, tie = null, near = 0) => { const m = new Mind('x', soul); Object.assign(m, { v, a: wound }); Object.assign(m.needs, { hunger: 0, thirst: 0, tired: 0, heat: 0 }, needs); return m.face(tie, near); };
  assert.ok(face(0.8, 0.7).joy > 0.3 && face(0.35, 0.1).calm > 0.1 && face(-0.7, 0.1).sad > 0.5 && face(-0.7, 0.8).doubt > 0.4 && face(0, 0, { tired: 1 }).tired > 0.8 && face(0, 0, { heat: 1 }).heat > 0.7);
  assert.ok(face(0, 0, {}, { trust: 0, affection: 0, fear: 80 }, 1).fear > 0.6 && !face(0, 0, {}, { trust: 0, affection: 0, fear: 80 }, 0).fear && face(0, 0, {}, { trust: 0, affection: 80, fear: 0 }, 1).tender > 0.3);
  for (const f of [face(1, 1), face(-1, 1, { tired: 1, heat: 1, hunger: 1 }, { trust: -90, affection: -90, fear: 90 }, 1)]) for (const [k, v] of Object.entries(f)) assert.ok(FELT.includes(k) && v > 0 && v <= 1, k);
});

test('being bothered goes up one rung at a time, sooner for some than for others, and comes down with time and a word', () => {
  const kind = new Mind('kind', { temper: temperOf(0.9, 0.95), local: true }), curt = new Mind('curt', { temper: temperOf(0.2, 0.1), local: false }), climb = (m, fond = 0) => { const rungs = []; let n = 0; while (m.rung < 4 && n++ < 400) { const r = m.bother(0.12, fond); if (r) rungs.push([r, n]); } return rungs; };
  const k = climb(kind), c = climb(curt); assert.deepEqual(k.map(r => r[0]), [1, 2, 3, 4]); assert.deepEqual(c.map(r => r[0]), [1, 2, 3, 4]); assert.ok(k[2][1] > c[2][1] * 1.7, `${k[2][1]} times against ${c[2][1]}`);
  const fresh = () => new Mind('kind', { temper: temperOf(0.9, 0.95), local: true }); assert.ok(climb(fresh(), 80)[2][1] > climb(fresh(), 0)[2][1] && climb(fresh(), -80)[2][1] < climb(fresh(), 0)[2][1], 'one forgives those one is fond of');
  const one = fresh(); assert.equal(one.bother(9), 1, 'never two at once, whatever was done'); assert.equal(one.bother(0.001), 0); one.bother(9); assert.equal(one.rung, 2); assert.equal(one.bother(9, 0, 2), 0, 'some do not go further'); one.soothe(0.55); assert.equal(one.rung, 0);
  const cools = fresh(); climb(cools); for (let i = 0; i < 400; i++) cools.pass(1); assert.equal(cools.rung, 0); assert.ok(LADDER.every((v, i) => !i || v > LADDER[i - 1]));
});

test('the words for all this: nothing missing, nothing twice, nothing too long for the panel, and in proper English', () => {
  const all = [], walk = (v, at) => { if (typeof v === 'string') { if (/\s/.test(v)) all.push([v, at]); } else if (v instanceof RegExp) return; else if (v && typeof v === 'object') for (const [k, o] of Object.entries(v)) if (!['id', 'side', 'fits', 'acts'].includes(k)) walk(o, `${at}.${k}`); };
  for (const [k, v] of Object.entries(heads)) if (typeof v === 'object') walk(v, k); assert.ok(all.length > 330, `${all.length} lines`); assert.equal(new Set(all.map(l => l[0])).size, all.length, 'one line is there twice');
  for (const [l, at] of all) { assert.ok(l.length < 215, `${at}: ${l.length}`); assert.ok(!/['"]|\.\.\.|\s\s|\bis,\b/.test(l), `${at}: ${l}`); assert.ok(!/\b(bule|natives?|Asians?|whites|Russians?|Australians?|French|Germans?|Americans?|Chinese|Indians?)\b/i.test(l), `${at} speaks for a country: ${l}`); }
  for (const s of ['local', 'visitor']) { for (const m of ['glow', 'serene', 'tense', 'low', 'even']) assert.ok(heads.MOODS[s][m].length >= 4); for (const n of NEEDS) assert.ok(heads.LACKS[s][n].length >= 3); for (const r of ['stare', 'sigh', 'warn', 'refuse', 'help', 'shut']) assert.ok(heads.RUNGS[s][r].length >= 3); }
  for (const [day] of heads.TRADED) assert.ok(heads.DAYBOOKS[day], day); for (const [id, b] of Object.entries(heads.DAYBOOKS)) for (const part of Object.values(b.acts)) for (const act of Object.keys(part)) assert.ok(ACTS[act], `${id}: ${act}`);
  for (const p of heads.PROJECTS) { assert.equal(p.now.length, 3); assert.ok(!!p.cost !== !!p.long, p.id); assert.ok(p.fits.every(f => heads.DAYBOOKS[f] || SUBJECTS.includes(f)), p.id); }
  for (const deed of Object.keys(DONE_TO)) if (!['crash', 'drums'].includes(deed)) assert.ok(heads.REMEMBERED[deed], deed);
  // everybody of every town has a day, something they work towards, and a side
  let flawed = 0, n = 0; for (const town of Object.values(TOWNS)) for (const [id, base] of Object.entries(everyone(town))) { const soul = soulOf(base), p = projectOf(id, soul); assert.ok(heads.DAYBOOKS[dayOf(soul)]); assert.equal(p.side, soul.local === false ? 'visitor' : 'local'); assert.notEqual(projectOf(id, soul, 1).id, p.id); n++; if (flawOf(id, soul)) flawed++; }
  assert.ok(n > 60 && flawed > n * 0.2 && flawed < n * 0.6, `${flawed} of ${n}`); assert.equal(flawOf('x', { real: true }), null);
});

test('what they say comes from their mood, their day, what they are working towards and what one did to them', () => {
  const ask = (c, said) => LOCAL.reply({ said, scene: c, history: [] }), tie = { trust: 0, affection: 0, fear: 0 };
  const with_ = (id, over = {}, set = {}) => { const c = sceneFor(id, { tie: { ...tie }, past: [], ...over }); c.mind = Object.assign(new Mind(id, c.soul), set); c.mind.needs = { hunger: 0, thirst: 0, tired: 0, heat: 0, ...(set.needs || {}) }; return c; };
  assert.ok(heads.MOODS.local.glow.some(l => ask(with_('ayu', {}, { v: 0.9, a: 0.8 }), 'How are you?').text.startsWith(l))); assert.ok(heads.MOODS.local.low.some(l => ask(with_('ayu', {}, { v: -0.6, a: 0.1 }), 'How are you?').text.startsWith(l)));
  const dry = with_('ayu', { dice: () => 0.1 }, { needs: { thirst: 0.95 } }); assert.ok(heads.LACKS.local.thirst.some(l => ask(dry, 'How are you feeling?').text.includes(l)));
  for (const said of ['What are you working towards?', 'What do you hope for?', 'How is the project coming along?', 'What’s your dream?']) assert.ok(understand(said).wants.includes('project'), said);
  for (const said of ['What is your day like?', 'What are you doing tonight?', 'What do you do today?']) assert.ok(understand(said).wants.includes('day'), said); assert.ok(understand('What are you doing?').wants.includes('doing') && understand('What do you do for a living?').wants.includes('job'));
  const c = with_('ayu'), why = ask(c, 'What are you working towards?'); assert.ok(why.text.startsWith(c.mind.project.why) && c.memory.project === 'told'); assert.ok(ideas({ ...c, known: true, memory: { greeted: true } })[0] !== undefined);
  assert.ok(ask(c, 'What is your day like?').text.startsWith(heads.DAYBOOKS[c.mind.day].day));
  // memory, told back
  const hit = with_('ayu', { tie: { trust: -20, affection: -30, fear: 10 }, past: [{ deed: 'dance', ago: 1, times: 1 }, { deed: 'chat', ago: 0, times: 1 }, { deed: 'strike', ago: 0, times: 2 }] }), told = ask(hit, 'Do you remember me?').text; assert.match(told, /we danced\. .*you hit me, twice\./i); assert.ok(heads.VERDICTS.cold.some(v => told.endsWith(v)), told); assert.equal(recallLine({ ...hit, past: [{ deed: 'chat', ago: 0, times: 1 }] }), null);
  // afraid: few words; asked three times the same: it wears on them
  const scared = with_('made', { tie: { trust: 0, affection: 0, fear: 70 } }); assert.ok(heads.WARY.local.includes(opening(scared))); assert.ok(heads.WARY.local.includes(ask(scared, 'What’s your name?').text)); assert.ok((ask(scared, 'Where are you from?').text.match(/[.!?…](\s|$)/g) || []).length <= 1);
  const again = with_('made'); assert.ok(!ask(again, 'What’s your name?').bother); assert.ok(ask(again, 'What’s your name?').bother > 0.2 && ask(again, 'What’s your name?').bother > 0.3);
  // nothing anybody may say is without an answer, whoever is asked and in whatever state
  for (const town of Object.values(TOWNS)) for (const id of Object.keys(everyone(town)).slice(0, 12)) for (const set of [{ v: 0.9, a: 0.9 }, { v: -0.9, a: 0.9, needs: { heat: 1 } }]) { const q = { ...sceneFor(id, { tie: { trust: 40, affection: 60, fear: 0 }, past: [{ deed: 'aid', ago: 3, times: 1 }] }, town) }; q.mind = Object.assign(new Mind(id, q.soul), set); for (const said of ['hi', 'How are you?', 'What is your day like?', 'What are you working towards?', 'Do you remember me?', 'What’s new?', 'tell me about surfing', '…']) { const { text } = ask(q, said); assert.ok(text.length > 1 && !/undefined|null|NaN/.test(text), `${id}: ${text}`); } }
});

test('minds near and far: those within forty metres are thought through, one of the others at a time; staring and following wear on them', () => {
  const { story, lives } = townsfolk([0, 0]), said = [], inner = story.inner = new Minds(story, seeded(8)); inner.reset(); story.bonds.told = (id, deed) => inner.told(id, deed); story.uproar = { raise: o => said.push(o) }; story.moving = false;
  const near = lives.people[0], P = lives.people; P.forEach((p, i) => { p.b.x = i ? 500 + i * 9 : 0; p.b.z = i ? 0 : -1.4; p.b.heading = Math.PI; Object.assign(p, { mode: 'do', act: 'watch', until: 1e9, talk: null }); });
  const passes = new Map(); for (const p of P) { const { pass } = p.mind; p.mind.pass = function (...a) { passes.set(p.id, (passes.get(p.id) || 0) + 1); return pass.apply(this, a); }; }
  for (let i = 0; i < 20; i++) inner.step(0.25); assert.equal(passes.get(near.id), 20); assert.equal(inner.fine, 1); const others = P.slice(1).reduce((s, p) => s + (passes.get(p.id) || 0), 0); assert.equal(others, 20, 'one at a time'); assert.ok(FINE === 40);
  // one stands there and looks: first a question, then a sigh, a warning, and they have had enough
  const heard = [], had = []; near.say = text => heard.push(text); lives.keeps = () => true; for (let i = 0; i < 4 * 400 && near.mind.rung < 4; i++) { inner.step(0.25); if (near.mind.rung !== had.at(-1)) had.push(near.mind.rung); }
  assert.ok(heads.RUNGS.local.stare.includes(heard[0]), heard[0]); const most = story.quest?.() ? 2 : 4; assert.deepEqual(had.filter(Boolean).slice(0, 3), [1, 2, 3]); assert.equal(near.mind.rung, most); assert.equal(said.length, 1); assert.equal(said[0].why, 'pest'); assert.ok(inner.shuts(near.id)); assert.ok(story.bonds.past(near.id).some(e => e.deed === 'pester'));
  assert.ok(story.folk.talk(near).choices.some(c => /sorry/.test(c.label)), 'they will not talk'); story.folk.say(near, 'I’m really sorry'); assert.equal(inner.shuts(near.id), null, 'until one says sorry');
  // whoever an errand needs never sends one away
  const giver = P[1]; story.quest = () => ({ giver: giver.id, steps: [], title: 'x' }); for (let i = 0; i < 60; i++) inner.bother(giver.id, 0.5, { quiet: true }); assert.equal(giver.mind.rung, 2); assert.equal(inner.shuts(giver.id), null);
  // somebody else keeps it to themselves until a rung is reached; once shut, an errand opens them again
  const other = P[2]; other.mind.strain = 0; other.mind.rung = 0; assert.equal(inner.bother(other.id, 0.01, { quiet: true }), null); let end = null; for (let i = 0; i < 60 && !end?.end; i++) end = inner.bother(other.id, 0.3, { quiet: true }) || end; assert.ok(end.text && end.rung === 3); assert.ok(inner.shuts(other.id)); assert.equal(story.folk.shuts(other, story.folk.scene(other)).choices.length, 2);
  story.quest = () => ({ giver: 'nobody', steps: [{ type: 'talk', target: other.id }], title: 'x' }); story.s.step = 0; assert.equal(inner.shuts(other.id), null); assert.equal(story.folk.shuts(other, story.folk.scene(other)), null);
});

test('water for whoever is parched, a hand with what they are working on; and those who live here see it when one is in a bad way', () => {
  const { story, lives } = townsfolk([0, 0]), inner = story.inner = new Minds(story, seeded(4)), eco = new Economy(purse({ rp: 100000 })); inner.reset(); let waited = 0; story.bazaar = { eco, after() {}, wait: s => { waited += s; }, shops: {} }; story.bonds.told = (id, deed) => inner.told(id, deed); story.lives.now = 0;
  const p = lives.people.find(q => q.soul.local && q.mind.project), c = () => story.folk.scene(p); p.mind.needs = { hunger: 0, thirst: 0.9, tired: 0, heat: 0 }; assert.deepEqual(inner.offers(c()), [], 'with nothing in the bag'); eco.put('air');
  const offer = inner.offers(c())[0]; assert.equal(offer.id, 'care'); const v = p.mind.v, r = inner.take(c(), offer); assert.ok(r.text && r.gives); assert.equal(eco.hold('air'), 0); assert.ok(p.mind.needs.thirst < 0.2 && p.mind.v > v && story.bonds.feels(p.id).affection > 5); assert.equal(inner.offers(c()).length, 0);
  story.folk.say(p, 'What are you working towards?'); const { project } = p.mind, was = p.mind.done, hand = inner.offers(c()).find(o => o.id === 'hand'), cash = eco.balance; assert.ok(hand.label.includes(project.hand)); inner.take(c(), hand); assert.ok(p.mind.done > was); assert.ok(project.cost ? eco.balance === cash - project.cost : waited === project.long);
  assert.deepEqual(story.bonds.of(p.id).j, [0, Math.round(p.mind.done * 100)]); assert.equal(inner.offers(c()).length, 0, 'once a visit'); const m = new Minds(story).of(p.id, p.soul); assert.ok(Math.abs(m.done - p.mind.done) < 0.01, 'it is there the next time');
  p.mind.done = 0.9; story.folk.minds.clear(); story.folk.say(p, 'What are you working towards?'); const end = story.folk.give(p, inner.offers(c()).find(o => o.id === 'hand')); assert.equal(end.text, project.done); assert.notEqual(p.mind.project.id, project.id); assert.ok(story.bonds.rumour()[0].includes('see something through'));
  // kindness comes unasked, once in a while, and never from somebody one has frightened
  Object.assign(p.mind.nature, { warm: 0.9 }); story.body = { s: { water: 10, food: 60, tired: 10 } }; const k = inner.kindness(c()); assert.equal(k.need, 'water'); assert.ok(story.body.s.water > 40); story.body.s.water = 5; assert.equal(inner.kindness(c()), null); inner.hosted = 0; story.bonds.touch(p.id, 'strike'); assert.equal(inner.kindness(c()), null);
});

test('hunger and thirst keep the pace of a healthy adult: nobody faints for having walked about', () => {
  const until = how => { const s = V.vitals(), f = V.frameOf(s, 'komang'); let t = 0, dry = 0; while (t < 20000 && s.health > 1) { V.live(s, f, 1, how); t++; if (!dry && s.water <= V.EMPTY) dry = t; } return { dry, t }; }, DAY = 2400;
  const walk = until({ speed: 1.4 }), run = until({ running: true, speed: 4 }), rest = until({});
  assert.ok(walk.dry > DAY, `${walk.dry} s on foot before one is parched`); assert.ok(walk.t > DAY * 2, `${walk.t} s without a crumb or a drop before one drops`); assert.ok(run.t > DAY && run.t < walk.t && rest.t > walk.t, 'running costs more, resting less');
  const s = V.vitals({ health: 40, food: 70, water: 70, tired: 20 }), f = V.frameOf(s, 'dian'); for (let t = 0; t < 300; t++) V.live(s, f, 1, { speed: 1.4 }); assert.ok(s.health > 65, 'fed and watered, one mends in minutes');
});

test('each moment has its music: made of notes only, the same each time, and none of it inside a temple', async () => {
  const { TRACKS, MOMENTS, score, lengthOf } = await import('../web/island/js/music.js'), { momentOf } = await import('../web/island/js/tunes.js'), ids = new Set(TRACKS.map(t => t.id));
  for (const style of ['dangdut', 'breakbeat', 'electro', 'rock']) assert.ok(TRACKS.filter(t => t.style === style).length >= 2, style);
  for (const t of TRACKS) { const a = score(t), long = lengthOf(t); assert.ok(long > 20 && long < 40 && a.length > 300, t.id); assert.deepEqual(a, score(t), t.id); assert.ok(a.every(e => e.at >= 0 && e.at < long && e.level > 0 && e.level <= 1 && Math.abs(e.pan) <= 1), t.id); }
  for (const [m, list] of Object.entries(MOMENTS)) assert.ok(list.every(i => ids.has(i)) && (list.length || m === 'temple'), m);
  const style = m => TRACKS.find(t => t.id === MOMENTS[m][0]).style; assert.deepEqual(['fight', 'race', 'beach', 'market'].map(style), ['rock', 'breakbeat', 'electro', 'dangdut']);
  const st = o => ({ s: { x: 0, z: 0 }, sky: 'day', town: { places: { places: [{ kind: 'marche', x: 300, z: 0 }] } }, drive: { riding: null, temple: () => 90 }, ...o });
  assert.equal(momentOf(st()), 'town'); assert.equal(momentOf(st({ sky: 'evening' })), 'night'); assert.equal(momentOf(st({ drive: { riding: null, temple: () => -2 } })), 'temple'); assert.equal(momentOf(st({ drive: { riding: { m: { v: 9 } }, temple: () => 90 } })), 'ride');
  assert.equal(momentOf(st({ together: { scuffle: { on: true } }, drive: { riding: null, temple: () => 90 } })), 'fight'); assert.equal(momentOf(st({ s: { x: 290, z: 0 } })), 'market'); assert.equal(momentOf(st({ roam: { swims: true } })), 'swim'); assert.equal(momentOf(st({ dares: { run: { phase: 'on' }, step_: { type: 'race' } } })), 'race');
});

test('the sun adds up in the open and goes in the shade; past a point only shade and water help', async () => {
  const { States, states, exposed, trip, TRIP, WARM, STROKE, OVER } = await import('../web/island/js/states.js'), run = (s, seconds, how) => { for (let t = 0; t < seconds; t += 0.5) exposed(s, 0.5, { sky: 'day', water: 80, ...how }); return s.sun; }, time = how => { const s = states(); let t = 0; while (s.sun < STROKE && t < 5000) { exposed(s, 1, { sky: 'day', water: 80, ...how }); t++; } return t; };
  assert.equal(time({}), 5000, 'a healthy adult who drinks sweats it off, all day long'); assert.ok(time({ water: 10 }) > 900 && time({ water: 10 }) < 1500, `${time({ water: 10 })} s of midday sun before a stroke, parched`); assert.ok(time({ water: 10, hat: true, glasses: true }) > time({ water: 10 }) * 1.6, 'a hat helps'); assert.equal(time({ sky: 'evening', water: 10 }), 5000, 'the moon burns nobody'); assert.equal(time({ shade: true }), 5000);
  const s = states(); run(s, 1400, { water: 10 }); assert.ok(s.stroke); run(s, 20, { shade: true }); assert.ok(s.stroke, 'it does not go at once'); run(s, 60, { shade: true }); assert.ok(!s.stroke && s.sun < OVER);
  const creamed = states(); creamed.cream = 900; assert.ok(run(creamed, 200, {}) < WARM * 0.5, 'cream'); assert.ok(run({ ...states(), sun: 90 }, 20, { swims: true }) < 45, 'the sea cools');
  // the other thing: it comes, it stays, and it is paid for
  assert.deepEqual(trip(0), { up: 0, down: 0 }); assert.ok(trip(TRIP[0] + 20).up > 0.95 && trip(TRIP[0] + 20).down === 0); const after = trip(TRIP[0] + TRIP[1] + 45); assert.ok(after.up < 0.05 && after.down > 0.9, 'the price comes when the rest has gone'); assert.ok(trip(TRIP[0] + TRIP[1] + TRIP[2]).down < 0.01);
  // anything odd in a save is nothing at all
  assert.deepEqual(states({ sun: 'NaN', hearts: { 'canggu.ayu': 2, '<b>': 3, x: -1 }, high: -4, stroke: 1 }), { ...states(), hearts: { 'canggu.ayu': 2 } }); assert.deepEqual(states(JSON.parse(JSON.stringify(states({ sun: 40, cream: 100 })))), states({ sun: 40, cream: 100 }));

  const told = [], liking = { 'canggu.ayu': 70 }, st = { s: { x: 0, z: 0, states: states() }, w: { ground: () => 0, renderer: () => ({ scene: { sun: [0, 0.9, -0.43] } }), shaded: x => x > 20, things: { shade: [40, 0, 40, 1, 0, 1, 0] } }, stage: { wild: { close: () => [{ kind: 'mango', x: -30, z: -2, size: 1 }] } }, sky: 'day', body: { s: { water: 80, health: 100, energy: 100, tired: 0 }, roof: false }, drunk: { calm: false, faint: why => told.push('faint ' + why) }, toast: t => told.push(t), bonds: { feels: id => ({ affection: liking[id] || 0 }), rep: () => 0 }, lives: { people: [{ id: 'canggu.ayu', b: { x: 2, z: 0 }, soul: { name: 'Ayu' } }] }, save: () => 0 };
  const S = new States(st); assert.ok(!S.shade(0, 0)); assert.ok(S.shade(25, 0), 'a wall'); assert.ok(S.shade(-30, 0), 'a tree'); assert.ok(S.shade(40.5, 40), 'a parasol');
  assert.equal(S.fondness('canggu.ayu'), 0, 'fond of somebody is not in love'); for (let i = 0; i < 3; i++) S.fall('canggu.ayu'); S.step(0.6); const face = S.mine({}); assert.ok(face.love > 0.6, JSON.stringify(face)); assert.equal(told.filter(t => /heart goes/.test(t)).length, 1); S.fall('canggu.ayu', false); assert.equal(S.fondness('canggu.ayu'), 0, 'a no is a no');
  // sunstroke slows one down, and is said; fewer effects: nothing moves, and it is no less serious
  if (st.body?.s) st.body.s.water = 10; S.s.sun = 99.9; for (let i = 0; i < 4; i++) S.step(0.5); assert.ok(S.s.stroke && !S.gait().run && S.gait().pace < 0.8 && S.needs()[0].id === 'sun' && S.swim > 0); st.drunk.calm = true; assert.equal(S.swim, 0); assert.equal(S.needs()[0].level, 2); st.drunk.calm = false;
  // held out in the street: every way but one is a no, and what it risks is said before the yes
  const words = []; let d = S.offered({}, how => words.push(how)); assert.equal(d.choices.length, 3); d.choices[2].go(); d = d.choices[1].go(); assert.equal(d.choices.length, 2); d = d.choices[1].go(); assert.match(d.text, /law is merciless/); assert.equal(S.s.high, 0); d.choices[1].go(); assert.ok(S.s.high > 0); assert.deepEqual(words, ['no', 'yes']);
  S.s.bad = false; st.s.x = 25; const health = st.body.s.health; for (let i = 0; i < 700; i++) S.step(0.5); assert.equal(S.s.high, 0, 'it ends'); assert.ok(st.body.s.health < health - 5 && st.body.s.tired > 25, 'and is paid for'); S.take(() => 0); assert.ok(S.s.bad); for (let i = 0; i < 300; i++) S.step(0.5); assert.ok(told.includes('faint zat'), 'or ends on the ground');
});

test('an ambulance comes: the traffic goes to the edge of the road and waits, then goes on; its lamps swell and fade, nothing flashes', async () => {
  const { lamps, lain, wayOf, CARE_WORDS, LATEST } = await import('../web/island/js/rescue.js');
  // slow and soft: never dark, never faster than once in a second and a half, and still when one asked for less
  let last = lamps(0), turns = 0, dir = 0; for (let t = 1 / 60; t < 9; t += 1 / 60) { const v = lamps(t); for (const k of [0, 1]) { assert.ok(v[k] >= 0.27 && v[k] <= 1); assert.ok(Math.abs(v[k] - last[k]) < 0.06, 'it jumps'); } const d = Math.sign(v[0] - last[0]); if (d && d !== dir) { turns++; dir = d; } last = v; } assert.ok(turns <= 13, `${turns} turns in nine seconds`); assert.deepEqual(lamps(1, true), lamps(1.4, true));
  // where hands go on somebody lying there: the chest further from the feet than the knees, on the side one fell to
  for (const h of [0, 1.3, -2]) for (const [way, side, want] of [['back', 1, [-Math.sin(h), Math.cos(h)]], ['front', 1, [Math.sin(h), -Math.cos(h)]], ['side', 1, [Math.cos(h), Math.sin(h)]], ['side', -1, [-Math.cos(h), -Math.sin(h)]]]) { const { chest, knees } = lain({ x: 5, z: 7 }, h, way, side); assert.ok(Math.abs((chest[0] - 5) * want[0] + (chest[1] - 7) * want[1] - 1.18) < 1e-9); assert.ok(Math.hypot(chest[0] - knees[0], chest[1] - knees[1]) > 0.5); }
  // in the middle of the road as long as it drives, at its edge where it stops
  const points = Array.from({ length: 61 }, (_, i) => [0, -i * 4, 4]), line = wayOf({ points, length: 240 }), mid = line.p[Math.floor(line.p.length / 2)], end = line.p.at(-1); assert.ok(Math.abs(mid[0]) < 0.5 && Math.abs(end[0]) > 1.2, `${mid[0]} then ${end[0]}`); for (let i = 1; i < line.p.length; i++) assert.ok(Math.abs(line.p[i][0] - line.p[i - 1][0]) < 0.5, 'no jump to the side'); assert.ok(line.time < LATEST);
  // a car and a scooter ahead of it, one coming the other way, one in another street
  const T = await roads([[4, [0, -200], [0, 200]], [4, [60, -200], [60, 200]]]), ahead = T.add('car', 0, 200, 1, 8), two = T.add('scooter', 0, 214, 1, 8), other = T.add('car', 1, 200, 1, 8); let siren = null; T.mind({ siren: () => siren });
  const run = (s, more = () => {}) => { for (let k = 0; k < s * 60; k++) { more(1 / 60); T.step(1 / 60); } }; run(2); const was = [ahead.px, two.px]; siren = { x: 0, z: ahead.pz - 24 * Math.sign(ahead.hz), h: Math.atan2(ahead.hx, -ahead.hz) }; const v = 11 * Math.sign(ahead.hz);
  run(8, dt => { siren.z += v * dt * (Math.abs(siren.z - ahead.pz) > 12 ? 1 : 0); }); assert.ok(ahead.speed < 0.3 && two.speed < 0.3, `they stop: ${ahead.speed}, ${two.speed}`); assert.ok(Math.abs(two.px) > Math.abs(was[1]) + 0.2, 'at the edge of the road'); assert.ok(other.speed > 5, 'the next street goes on as before');
  siren = null; run(5); assert.ok(ahead.speed > 4 && two.speed > 4, 'and they go on'); assert.ok(Math.abs(two.swerve || 0) < 0.4);
  for (const [why, sets] of Object.entries(CARE_WORDS)) for (const lines of sets) for (const [who, text] of lines) { assert.ok([0, 1, 2].includes(who) && text.length < 125, `${why}: ${text}`); assert.ok(!/\bmg\b|\bdose|gram/i.test(text)); }
});

test('somebody knocked down badly stays down until they are seen to: one calls or a witness does, the two kneel by them, and one is asked what happened', async () => {
  const { Rescue, WITNESS, LATEST, THEIRS, HERE } = await import('../web/island/js/rescue.js');
  const place = ({ rp = 200000 } = {}) => {
    const eco = new Economy(purse({ rp })), log = [], bonds = [], b = { id: 'p.1', x: 8, z: -6, actor: { heading: 0.4, npc: { id: 'p.1', name: '' } }, o: { down: { since: 0, level: 3, way: 'back', side: 1, long: 5000 } } };
    const st = { now: 0, sky: 'day', heading: 0, crowd: [], town: { id: 'canggu', start: { x: 0, z: 0, yaw: 0 } }, s: { x: 6, z: -6, gauges: [50, 50, 50] }, open: () => true, toast: t => log.push(t), act: () => {}, close() { st.talking = null; }, render(n, d) { st.talking = n; st.panel = d; }, gain: g => { log.push(g); return []; }, w: { ground: () => 0, redraw() {}, traffic: { items: [], yieldTo() {} } }, body: { s: { health: 30, water: 20 } }, drunk: { s: { hurt: 50 }, down: null, calm: false, taken: why => log.push('clinic ' + why) }, bodies: { of: new Map([[b.id, b.o]]), list: [b] }, bonds: { touch: (id, d) => bonds.push(d) }, uproar: { soothe: () => log.push('soothed'), bond: () => 'p.1' }, accident: { watched: () => 'Somebody' } };
    st.bazaar = { eco, wait() {}, charge(a, w, k) { const due = Math.min(a, eco.balance); return eco.pay(due, w, k) ? 'Rp ' + due : ''; } };
    const straight = (from, to) => { const n = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 4); return { length: n * 4, from: { d: 0 }, to: { x: to.x, z: to.z }, points: Array.from({ length: n + 1 }, (_, i) => [from.x + (to.x - from.x) * i / n, from.z + (to.z - from.z) * i / n, 4]) }; };
    st.city = { live: true, streets: { route: straight }, hail: { kerb: (x, z) => (st.far ? null : { x: 0, z, walk: Math.abs(x) }), leave: () => log.push('gone') }, moments: { parts: [], seen: () => false, send: (p, to, then) => { p.way = [[p.at.x, p.at.z], to]; p.leg = 1; then(p.way); }, walk(p, dt, v) { const [x, z] = p.way[1], d = Math.hypot(x - p.at.x, z - p.at.z), k = Math.min(1, v * dt / (d || 1)); p.at.x += (x - p.at.x) * k; p.at.z += (z - p.at.z) * k; p.v = v; return d < 0.1; } } };
    const R = st.rescue = new Rescue(st, seeded(4)), go = (s, until = () => false) => { for (let i = 0; i < s * 30; i++) { st.now += 1000 / 30; R.step(1 / 30); if (until()) return i / 30; } return null; };
    return { st, R, b, go, log, bonds, eco };
  };
  // one calls oneself: in time, on the ground until then, hands on the chest and the knee
  let p = place(); assert.ok(p.R.hit(p.b)); assert.equal(p.R.offer().label, 'Call an ambulance'); assert.ok(p.b.o.down.held); p.R.begin(); assert.equal(p.R.run.state, 'comes'); assert.ok(p.R.sounding() && p.R.minds('p.1')); const took = p.go(LATEST + 5, () => p.R.run.state !== 'comes'); assert.ok(took !== null && took <= LATEST, `${took} s`); assert.equal(p.R.sounding(), null);
  assert.ok(p.go(20, () => p.R.run.state === 'tends') !== null); assert.ok(p.b.o.down.held); const two = p.R.actors(); assert.equal(two.length, 2); for (const a of two) { assert.equal(a.state, 'touch'); assert.ok(Math.hypot(a.x - a.at.x, a.z - a.at.z) < 0.9, 'within reach'); assert.ok(a.at.y < 0.4); } assert.equal(p.R.props()[0].name, 'medkit');
  // somebody stands in their way and does not move: they ask for room, and kneel where they should all the same
  let w = place(), walk = w.st.city.moments.walk; w.st.city.moments.walk = (q, dt, v) => { if (q.key === 'medis1' && Math.hypot(q.way[1][0] - q.at.x, q.way[1][1] - q.at.z) < 2) { q.v = 0; q.stuck += dt; return q.stuck > 9; } return walk(q, dt, v); };
  assert.ok(w.R.hit(w.b)); w.R.begin(); assert.ok(w.go(LATEST + 30, () => w.R.run.state === 'tends') !== null); assert.ok(w.R.run.crew[1].push && !w.R.run.crew[0].push); for (const q of w.R.actors()) { assert.equal(q.state, 'touch'); assert.ok(Math.hypot(q.x - q.at.x, q.z - q.at.z) < 0.9, 'within reach'); }
  // asked what happened, one owns up and pays
  assert.match(p.R.offer().label, /ambulance crew/); p.R.begin(); assert.equal(p.st.panel.choices.length, 3); p.st.panel.choices[0].go(); assert.equal(p.eco.balance, 200000 - THEIRS); assert.deepEqual(p.bonds, ['sorry', 'aid']); assert.equal(p.R.offer(), null, 'once is enough'); p.st.talking = null;
  assert.ok(p.go(40, () => !p.R.run) !== null); assert.ok(!p.b.o.down.held && p.log.includes('gone'), 'they get up, and it leaves');
  // nobody calls: a witness does; one drives off, and that is remembered; without money no price is named
  p = place({ rp: 1000 }); p.R.hit(p.b); p.st.s.x = 90; p.go(1); assert.deepEqual(p.bonds, ['rude']); assert.ok(p.log.some(t => /left somebody lying/.test(t))); p.go(WITNESS + 1); assert.ok(p.R.minds('p.1')); p.go(60, () => p.R.run.state === 'tends'); p.st.s.x = 6; assert.ok(p.R.offer(), 'one may still come back'); p.R.own(p.R.run); assert.equal(p.st.panel.choices.length, 2); p.st.panel.choices[1].go(); assert.equal(p.bonds.at(-1), 'rude'); assert.match(p.st.panel.text, /people behind you/);
  // no street leads there: nobody is left lying for ever
  p = place(); p.st.far = true; assert.equal(p.R.hit(p.b), false); assert.ok(!p.b.o.down.held); assert.equal(p.R.call({ key: 'x', at: { x: 0, z: 0 } }), false);
  // the visitor, found on the ground: three ways out of it, none of which holds them there
  for (const [i, left, health] of [[0, 200000, 30], [1, 200000 - HERE, 62], [2, 200000, 38]]) { p = place(); p.st.drunk.down = { since: 0, long: 1e9, side: 1, way: 'side', level: 2, sleeps: true }; assert.ok(p.R.finds('choc')); assert.equal(p.st.panel.choices.length, 3); assert.equal(p.R.actors().length, 2); p.st.panel.choices[i].go(); assert.equal(p.eco.balance, left); assert.equal(p.st.body.s.health, health); if (!i) { assert.ok(p.log.includes('clinic choc')); assert.equal(p.R.run, null); } else { assert.ok(!p.st.drunk.down.sleeps); p.st.talking = null; assert.ok(p.go(40, () => !p.R.run) !== null); } }
  p = place(); p.st.drunk.down = { since: 0, long: 1e9, side: 1, way: 'side', level: 2, sleeps: true }; p.R.finds('zat'); p.st.talking = null; p.go(2); assert.ok(!p.st.drunk.down.sleeps, 'the panel closed without an answer: one is helped up all the same'); assert.equal(place().R.finds('arak'), false);
  // on one's feet again: a look, paid for, and the limp is gone
  p = place(); assert.ok(p.R.call({ key: 'you', at: p.st.s })); assert.ok(p.go(90, () => p.R.run.state === 'waits') !== null); assert.match(p.R.offer().label, /have a look/); p.R.begin(); p.st.panel.choices[0].go(); p.st.talking = null; p.go(20, () => p.R.run?.state === 'back'); assert.equal(p.st.drunk.s.hurt, 0); assert.equal(p.st.body.s.health, 90); assert.equal(p.eco.balance, 200000 - HERE);
});

test('a macaque that steals: from behind, all innocence when looked at; it gives it back for fruit, lets go when chased, bites a hand', async () => {
  const { Fauna } = await import('../web/island/js/animals.js'), { Thieves, LOOT, BAIT } = await import('../web/island/js/thieves.js'), chance = Math.random; let n = 7; Math.random = () => { n = Math.imul(n ^ n >>> 15, n | 1) + 0x6d2b79f5 | 0; return ((n ^ n >>> 14) >>> 0) / 4294967296; };
  try {
    const place = (items = {}, dice = seeded(5)) => {
      const eco = new Economy(purse({ rp: 50000 })), told = [], st = { s: { x: 4, z: 0, step: 0, worn: {} }, heading: 0, speed: 0, moving: false, now: 0, stage: { ready: true }, w: { ground: () => 0, solid: () => false, sea: () => false }, open: () => true, land: () => true, toast: t => told.push(t), hurt: 0, act: (...a) => { st.acted = a; }, wears: w => st.s.worn[w] && !!eco.hold('kacamata') && st.thieves?.gone !== w, redress: () => { st.dressed = (st.dressed || 0) + 1; } };
      st.bazaar = { eco, after() {} }; st.body = { hurt: h => { st.hurt += h; } }; for (const [id, k] of Object.entries(items)) eco.put(id, k); st.fauna = new Fauna(st, [{ kind: 'monkey', at: [0, 0], n: 6, r: 3 }]); st.thieves = new Thieves(st, dice);
      const T = st.fauna.apes, go = (seconds, until = () => false) => { for (let i = 0; i < seconds * 30; i++) { st.now += 1000 / 30; for (const a of T.pack) T.step(a, 1 / 30, Math.hypot(a.x - st.s.x, a.z - st.s.z), st.now); st.thieves.step(1 / 30); if (until()) return true; } return false; };
      const she = T.pack.find(a => a.build === 'betina'); for (const a of T.pack) { a.nosy = a === she ? 0.9 : 0; if (a !== she) { a.x += 60; a.home = [a.x, a.z]; } } Object.assign(she, { x: 0, z: 0, home: [0, 0], r: 11 }); T.rest(she, 'sit', 1e9); return { st, T, she, go, eco, told, th: st.thieves };
    };
    // it comes from behind, by itself; it never takes what an errand waits for
    let p = place(); p.st.heading = Math.PI / 2; assert.ok(p.go(90, () => p.th.gone === 'phone'), 'nobody steals'); assert.match(p.told[0], /has your phone/); assert.equal(p.she.loot, 'phone'); assert.ok(p.go(10, () => p.th.now.phase === 'keep')); assert.ok(Math.hypot(p.she.x - 4, p.she.z) > 4, 'it stays within reach'); assert.equal(p.she.up || 0, 0);
    p = place(); p.st.quest = () => ({ steps: [{ type: 'photo', target: {} }] }); assert.deepEqual(p.th.wants(), []); assert.ok(!p.go(60, () => p.th.gone));
    // looked at, it sits there and scratches, and in the end gives up
    p = place(); p.st.heading = Math.PI / 2; p.th.begin(p.she, 'phone'); p.go(0.6); p.st.heading = -Math.PI / 2; p.go(2); const at = p.she.x; assert.ok(p.she.averted && !p.she.goal); p.go(2.5); assert.equal(p.she.posture, 'itch'); assert.ok(Math.abs(p.she.x - at) < 0.05, 'it goes on under one’s eyes'); p.go(9); assert.equal(p.th.now, null); assert.equal(p.she.plan, null); assert.equal(p.th.gone, null);
    // on one's back: as high as a face for the glasses, and down again
    const steal = (q, what) => { q.st.heading = Math.PI / 2; q.th.begin(q.she, what); let top = 0; assert.ok(q.go(20, () => { top = Math.max(top, q.she.up || 0); return q.th.now?.phase === 'keep'; }), what); return top; };
    p = place({ kacamata: 1 }); p.st.s.worn.glasses = true; assert.ok(steal(p, 'glasses') > 0.95); assert.equal(p.st.wears('glasses'), false); assert.equal(p.eco.hold('kacamata'), 1, 'they are still one’s own'); assert.equal(p.th.offer(), null, 'from six metres nobody bargains');
    // fruit for the glasses: it comes, takes it, lays them down, one picks them up
    p.eco.put('pisang'); p.st.s.x = p.she.x + 2.4; p.st.s.z = p.she.z; const o = p.th.offer(); assert.match(o.label, /^Offer it: bananas/); p.th.begins(o); assert.equal(p.th.body().state, 'touch'); assert.ok(p.go(8, () => p.th.now?.gave), 'it does not come'); assert.equal(p.eco.hold('pisang'), 0); assert.ok(Math.hypot(p.she.x - p.st.s.x, p.she.z - p.st.s.z) < 1); assert.equal(p.th.props().length, 1); assert.ok(p.go(6, () => !p.th.now)); assert.equal(p.th.gone, null); assert.ok(p.st.wears('glasses')); assert.equal(p.st.acted[0], 'take');
    // a snack is eaten, and that is that
    p = place({ pisang: 2 }); steal(p, 'snack'); assert.equal(p.eco.hold('pisang'), 1); assert.equal(p.th.offer(), null); assert.ok(p.go(14, () => !p.th.now)); assert.equal(p.she.loot, null);
    // chased, it runs further, and sooner or later lets go of it; one picks it up
    p = place(); steal(p, 'phone'); let runs = 0; for (; runs < 12 && p.th.now.phase !== 'lies'; runs++) { p.st.s.x = p.she.x + 2.5; p.st.s.z = p.she.z; p.st.speed = 4; p.st.moving = true; p.go(0.2); p.st.speed = 0; p.st.moving = false; p.go(10, () => ['keep', 'lies'].includes(p.th.now.phase)); } assert.ok(runs > 1 && runs < 8, `${runs} runs`); p.st.s.x = p.th.now.x + 0.6; p.st.s.z = p.th.now.z; assert.match(p.th.offer().label, /^Pick up your phone/); p.th.begins(p.th.offer()); assert.ok(p.go(3, () => !p.th.now)); assert.equal(p.th.gone, null);
    // the bare hand: mostly it bites, never badly; sometimes one is quicker
    let bitten = 0, quick = 0; const luck = seeded(9); for (let k = 0; k < 24; k++) { const q = place({}, luck); steal(q, 'phone'); q.st.s.x = q.she.x + 1.3; q.st.s.z = q.she.z; const it = q.th.offer(); assert.match(it.label, /^Snatch/); q.th.begins(it); if (q.st.hurt) { bitten++; assert.equal(q.st.hurt, 5); assert.ok(q.th.gone); } else { quick++; assert.equal(q.th.gone, null); } } assert.ok(bitten > quick && quick > 2, `${bitten} bitten, ${quick} quick`);
    // left alone it is bored; far away somebody brings it back; and leaving town, one has everything
    p = place(); steal(p, 'phone'); assert.ok(p.go(100, () => p.th.now.phase === 'lies'), 'it keeps it for ever'); p.st.s.x += 90; p.go(1); assert.equal(p.th.gone, null); assert.match(p.told.at(-1), /runs up with your phone/); p = place(); steal(p, 'phone'); p.th.reset(); assert.equal(p.th.gone, null); assert.equal(p.she.loot, null);
    for (const id of BAIT) assert.ok(GOODS[id], id); for (const l of Object.values(LOOT)) assert.ok(HELD_PROPS[l.hold], l.hold);
  } finally { Math.random = chance; }
});

// ------------------------------------------------------------------------------ the counters and the bigger jobs (bars.js, gigs.js)

test('the counters: each kind of house has its own card, every glass can be seen, held and drunk, and brand names stay behind made-up ones', async () => {
  const { Bars, CARDS, POURED, known, shelf, styleOf } = await import('../web/island/js/bars.js'), { CUPS, picture } = await import('../web/island/js/townware.js'), { DRINKS: HELD } = await import('../web/island/js/hands.js'), { GOODS, sachet } = await import('../web/island/js/economy.js'), clear = JSON.parse(fs.readFileSync(new URL('../web/island/data/clearances.json', import.meta.url), 'utf8'));
  assert.deepEqual(['resto', 'club', 'karaoke', 'cafe', 'warung', 'biliar', 'boutique'].map(kind => styleOf({ kind })), ['fancy', 'fancy', 'fancy', 'cafe', 'local', 'local', null]);
  for (const id of POURED) { assert.ok(known(id), `${id} has a name, a price and a line`); assert.ok(HELD['cup_' + id], `${id} is held some way`); const m = ware('cup_' + id); if (GOODS[id].glass) assert.ok(m?.index.length > 200 && [...m.position].every(Number.isFinite), `${id} is a thing`); assert.match(picture(id), /^<svg viewBox="0 0 48 48"(?!.*(?:NaN|undefined))/, id); }
  assert.ok(['sour', 'mule', 'pandan', 'birgelas', 'cappuccino'].every(id => CARDS.fancy.list.includes(id))); assert.ok(['haribaik', 'kopi', 'sloki', 'tuakgelas'].every(id => CARDS.local.list.includes(id))); assert.ok(!CARDS.local.list.includes('sour'));
  for (const style of Object.keys(CARDS)) { assert.deepEqual([...shelf(style, 'strong'), ...shelf(style, 'soft')].sort(), [...CARDS[style].list].sort()); assert.ok(shelf(style, 'soft').length >= 3, 'nobody has to drink'); }
  assert.equal(sachet(clear), 'Hari Baik'); assert.equal(clear.sachet.cleared, false); assert.equal(sachet({ sachet: { ...clear.sachet, cleared: true, proof: 'letter' } }), 'Good Day'); assert.ok(CUPS && Bars);
});

/// A room with its counter, its keeper and three guests; what story.js lends the counters, reduced to what they ask of it.
const barAt = async ({ kind = 'resto', b = 0, sky = 'day', dice = () => 0.3 } = {}) => {
  const { Bars } = await import('../web/island/js/bars.js'), st = { now: 1000, s: { x: 0, z: -1.2, gauges: [50, 50, 50] }, heading: 0, sky, w: { rooms: [{ at: [0, -4, 1, 0, 6, 5, 3], kind, word: 'RESTO', keeper: [0, 0, 0], seats: [], plays: [] }], redraw() {} }, open: (x, z) => z < -1.1, said: [], toasts: [], gone: {}, bank: 0, cash: 500000 };
  const seat = (kind, x, z) => ({ post: { kind }, at: { x, z, heading: 0 }, base: { what: 'x' }, act: 'sit' }); st.streetlife = { now: 0, about: [seat('keeper', 0, 0), seat('table', -3, -4), seat('table', 0, -5), seat('table', 3, -4)] };
  st.drunk = { b, s: { adult: true }, down: null, taste: (id, g, share) => { st.drunk.b += g.alcohol * share; }, eat() {}, notice: f => ({ text: 'n', choices: [{ label: 'ok', go: f }] }) }; st.body = { feed: id => { st.fed = id; } }; st.act = (state, hold) => { st.acted = [state, hold]; }; st.toast = t => st.toasts.push(t); st.render = (n, p) => { st.panel = p; st.talking = n; }; st.close = () => { st.panel = st.talking = null; }; st.gain = h => { for (const k in h) st.gone[k] = (st.gone[k] || 0) + h[k]; return [`${h.pawongan} Pawongan`]; };
  st.bazaar = { eco: { get balance() { return st.cash; }, pay: v => (v <= st.cash ? (st.cash -= v, true) : false), receive: v => { st.cash += v; return true; } }, after() {}, deed: () => false }; st.together = { busy: false }; st.handover = { begin: (to, o) => { st.gave = o; return true; } }; st.city = { s: {}, jobs: {}, drawer: { show: p => { st.page = p; }, hide: () => { st.page = null; } }, strip() {}, stores: { short: v => { st.short = v; } }, story: st };
  const bars = new Bars(st.city, dice); st.city.bars = bars; return { st, bars, run: s => { for (let t = 0; t < s; t += 0.1) { st.now += 100; bars.step(0.1); } } };
};

test('at a counter: paid from hand to hand, carried about, gone in three goes; too much and it is water; happy hour at sunset; a glass left behind is gone', async () => {
  const { st, bars, run } = await barAt(), o = bars.offer(); assert.match(o.label, /^Order at /); bars.begin(o); assert.ok(st.page.body().includes('Passion Arak Sour')); assert.ok(!st.page.body().includes('Americano')); const ask = bars.ask(o.c.room, 'sour');
  st.page.on('pour', 'sour'); assert.equal(st.cash, 500000 - ask); assert.deepEqual(st.gave, { gives: 'hold_note', gets: 'cup_sour' }); assert.equal(bars.offer(), null, 'not while hands are busy'); run(3.2); assert.equal(bars.body(true).state, 'tray'); assert.equal(bars.body(false).state, 'drink');
  for (let k = 3; k > 0; k--) { const d = bars.offer(); assert.ok(d.sip); bars.begin(d); assert.deepEqual(st.acted, ['drink', 'cup_sour']); assert.equal(bars.glass.left, k - 1); run(3.6); } assert.equal(bars.glass, null); assert.ok(Math.abs(st.drunk.b - 15) < 1e-9, 'a glass is a glass, however it is drunk');
  const far = await barAt({ b: 80 }), c = far.bars.counter(); assert.equal(far.bars.order(c, 'mule'), false); assert.equal(far.bars.glass.id, 'air'); assert.equal(far.st.cash, 500000, 'water is on the house'); assert.match(far.bars.said[0].text, /[Ww]ater/); far.st.s.z = -14; far.run(0.2); assert.equal(far.bars.glass, null);
  const dusk = await barAt({ sky: 'golden' }), r = dusk.st.w.rooms[0]; assert.ok(dusk.bars.ask(r, 'sour') < ask * 0.85); assert.equal(dusk.bars.ask(r, 'americano'), bars.ask(r, 'americano')); const poor = await barAt(); poor.st.cash = 1000; assert.equal(poor.bars.order(poor.bars.counter(), 'sour'), false); assert.ok(poor.st.short); assert.equal(poor.bars.glass, null);
  const local = await barAt({ kind: 'warung' }); local.bars.begin(local.bars.offer()); assert.ok(local.st.page.body().includes('Arak, by the glass')); const spa = await barAt({ kind: 'spa' }); assert.equal(spa.bars.offer(), null); const empty = await barAt(); empty.st.streetlife.about.shift(); assert.equal(empty.bars.offer(), null, 'nobody behind it, nothing poured');
});

test('a shift: what was asked for, poured, carried and set down within reach; the wrong glass is not taken; those who wait too long leave; walking out costs', async () => {
  const { SHIFT, tipFor, wages } = await import('../web/island/js/bars.js'); assert.deepEqual(wages(5, 0, 20000), { base: 40000, each: 45000, tips: 20000, sum: 105000 }); assert.equal(wages(1, 3).base, 20000); assert.equal(wages(0, 4).sum, 0); assert.ok(tipFor(1) > tipFor(0.5) && tipFor(0) === 0);
  const { st, bars, run } = await barAt({ dice: () => 0.4 }); bars.hired(bars.counter()); st.panel.choices[0].go(); assert.ok(bars.shift); run(1.5); const o = bars.shift.orders[0]; assert.ok(o); assert.ok(bars.voices().some(v => v.x === o.p.at.x)); assert.match(bars.strip()[1], /1 waiting/);
  let w = bars.offer(); assert.ok(w.pour); bars.begin(w); const { GOODS } = await import('../web/island/js/economy.js'), right = GOODS[o.id].name; assert.equal(st.panel.choices.length, 4); assert.ok(st.panel.choices.some(c => c.label === right)); st.panel.choices.find(c => c.label !== right).go(); Object.assign(st.s, { x: o.p.at.x, z: o.p.at.z + 1 });
  w = bars.offer(); assert.ok(w.serve); bars.begin(w); assert.equal(bars.shift.served, 0); assert.ok(bars.shift.tray); Object.assign(st.s, { x: 0, z: -1.2 }); bars.begin(bars.offer()); st.panel.choices.find(c => c.label === right).go(); Object.assign(st.s, { x: o.p.at.x, z: o.p.at.z + 1 }); bars.begin(bars.offer()); assert.equal(bars.shift.served, 1); assert.equal(bars.shift.tray, null); assert.equal(o.p.act, 'drink'); assert.ok(bars.shift.tips > 0);
  run(SHIFT.patience + 14); assert.ok(bars.shift.lost >= 1, 'nobody waits for ever'); const had = st.cash; bars.shift.orders = []; bars.shift.left = 0; run(0.2); assert.equal(bars.shift, null); assert.ok(st.cash > had); assert.equal(st.city.s.gigs.bar, 1); bars.hired(bars.counter() || { c: 0, room: st.w.rooms[0], kx: 0, kz: 0 }); assert.equal(bars.shift, null, 'not straight again');
  const off = await barAt(); off.bars.start(off.bars.counter()); off.bars.shift.tips = 5000; off.st.s.z = -60; off.run(0.2); assert.equal(off.bars.shift, null); assert.equal(off.st.gone.pawongan, -3); assert.equal(off.st.cash, 505000, 'the tips are one’s own');
  for (const [k, pay] of [[0, true], [1, false], [2, false]]) { const q = await barAt({ dice: () => 0.1 }), { shift } = (q.bars.start(q.bars.counter()), q.bars); shift.heavy = -1; q.run(1.4); const h = shift.orders[0]; assert.ok(h.heavy); shift.tray = { id: h.id, cup: 'cup_x' }; q.bars.hand({ p: h.p, o: h }); assert.equal(q.st.panel.choices.length, 3); q.st.panel.choices[k].go(); assert.equal(shift.tray, null); assert.equal(!!shift.late, pay); if (!pay) assert.ok(q.st.gone.pawongan > 0); }
});

test('a website: more work pays more, a hurry pays best, tired or drunk hands leave faults, and what is late or broken pays less; an odd save is no site', async () => {
  const { CLIENTS, SCOPES, UNIT, bid, due, gigsOf, pace, settled, siteOf, slips } = await import('../web/island/js/gigs.js');
  assert.ok(SCOPES.every((s, i) => !i || s.units > SCOPES[i - 1].units && s.list > SCOPES[i - 1].list)); for (const s of SCOPES) { assert.ok(due(s.units, 'tight') > s.units * UNIT * 1.4, 'by tonight can be done'); assert.ok(due(s.units, 'calm') > due(s.units, 'tight') * 2); }
  assert.ok(pace({ tired: 80 }) > pace() && pace({ drunk: 50 }) > pace({ tired: 80 })); assert.ok(slips({ drunk: 50 }) > slips({ tired: 80 }) && slips() < 0.15); const often = (r, trust) => { let n = 0; for (let k = 0; k < 400; k++) n += bid(100000, 100000 * r, { trust, dice: () => (k + 0.5) / 400 }).yes; return n / 400; };
  assert.ok(often(0.75) > 0.9 && often(1) > 0.55 && often(1.25) < 0.45 && often(1.25, 0.25) > often(1.25)); assert.ok(bid(320000, 400000, { dice: () => 0.99 }).counter < 320000); const fee = 320000; assert.equal(settled({ fee, bonus: 80000 }), 400000); assert.equal(settled({ fee, bonus: 80000, late: true }), 240000); assert.ok(settled({ fee, bugs: 2 }) < fee && settled({ fee, bugs: 9 }) === settled({ fee, bugs: 3 }));
  const ok = { who: 'mateus', scope: 'app', fee: 520000, bonus: 0, due: 400, units: 8, done: 2.5, bugs: 1, asked: false }; assert.deepEqual(siteOf(JSON.parse(JSON.stringify(ok))), ok); for (const odd of [null, 4, { ...ok, who: 'x' }, { ...ok, fee: 1e9 }, { ...ok, units: 99 }, { ...ok, due: NaN }]) assert.equal(siteOf(odd), null); assert.deepEqual(gigsOf({ bar: 2, site: -1, moto: 'x', now: ok }), { bar: 2, site: 0, moto: 0, now: ok }); assert.deepEqual(gigsOf(7), { bar: 0, site: 0, moto: 0 }); assert.ok(CLIENTS.every(c => c.me && c.wants && c.creep));
  const { cityLife } = await import('../web/island/js/city.js'), keep = cityLife({ jobs: 3, gigs: { site: 1, now: ok } }); assert.equal(keep.jobs, 3); assert.deepEqual(keep.gigs.now, ok); assert.ok(!('gigs' in cityLife({ jobs: 3 })), 'an older save stays as it was');
});

test('a scooter to sell: worth what its state is worth; arguments move the offer once, a tall story can be caught, saying what is wrong buys patience; nobody is held for ever', async () => {
  const { BUYERS, FAULT, FIX, bargain, worth } = await import('../web/island/js/gigs.js'), clean = worth('city'), hurt = worth('city', { hurt: { front: 0.8, rear: 0, left: 0.5, right: 0, glass: 0, lefty: 0, righty: 0, lamp: 0 } }); assert.ok(hurt < clean); assert.equal(clean - worth('city', { fault: true }), FAULT); assert.ok(FIX < FAULT, 'mending it pays');
  let b = bargain(900000, { patience: 5, sharp: 0.5, dice: () => 0.9 }), before = b.offer; assert.ok(before < 700000 && before > 600000); assert.ok(b.say('true').offer > before); before = b.offer; const twice = b.say('true'); assert.ok(twice.again && twice.offer === before && twice.patience === 4); assert.ok(b.say('bluff').offer > before); b = bargain(900000, { patience: 5, sharp: 0.5, dice: () => 0.1 }); before = b.offer; const c = b.say('bluff'); assert.ok(c.caught && c.offer < before && c.patience === 3);
  before = b.patience; assert.equal(b.say('honest').patience, before + 2); for (let k = 0; k < 9; k++) b.say('firm'); assert.equal(b.state, 'over'); assert.ok(b.offer <= b.top);
  const rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(77), earns = (who, mended) => { let sum = 0; for (let n = 0; n < 300; n++) { const value = worth('city', { fault: !mended }), floor = Math.round(worth('city', { fault: true }) * 0.8 / 5000) * 5000, b = bargain(value, { ...who, dice: rnd }); b.say('true'); if (!mended) b.say('honest'); while (b.patience > 1 && b.offer < b.top) b.say('firm'); sum += Math.max(0, b.offer - floor) - (mended ? FIX : 0); } return sum / 300; };
  for (const who of BUYERS) { assert.ok(earns(who, true) > 60000, `${who.name}: an honest sale pays`); assert.ok(earns(who, false) > 40000); }
});

// ------------------------------------------------------------------------------ the parking (parking.js)

test('the parking: two to ten thousand, each reason with an answer that fits; ten at once and leaving unpaid are remembered', async () => {
  const { FAIR, MOST, REASONS, TALK, parkOf, terms } = await import('../web/island/js/parking.js'), rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(41);
  const day = Array.from({ length: 500 }, () => terms({}, rnd)), dusk = Array.from({ length: 500 }, () => terms({ evening: true }, rnd)), cars = Array.from({ length: 200 }, () => terms({ car: true }, rnd)), mean = l => l.reduce((n, t) => n + t.ask, 0) / l.length;
  for (const t of [...day, ...dusk, ...cars]) { assert.ok(t.ask >= 2000 && t.ask <= MOST && t.ask % 1000 === 0); assert.equal(t.ask > FAIR, !!REASONS[t.why], t.why); } assert.ok(new Set(day.map(t => t.ask)).size >= 4); assert.ok(mean(dusk) > mean(day) && mean(cars) > mean(day)); assert.ok(mean(Array.from({ length: 500 }, () => terms({ easy: 5 }, rnd))) > mean(day), 'whoever pays anything is asked more');
  assert.deepEqual(terms({ friend: true }), { ask: 2000, why: 'teman' }); assert.deepEqual(terms({ owed: 1, friend: true }), { ask: MOST, why: 'lupa' }); assert.deepEqual(parkOf({ easy: 40, owed: -2 }), { easy: 9, owed: 0 }); assert.deepEqual(parkOf('x'), { easy: 0, owed: 0 });
  const lines = [...Object.values(REASONS).flatMap(r => [...r.says, r.fits, r.yes]), ...Object.values(TALK).flat()]; assert.ok(lines.every(l => l.length < 130)); assert.ok(!lines.some(l => /drunk|drink|alcohol|fast|speed|slow down|fell|helmet/i.test(l)), 'they mind the scooters, not the rider');
});

test('a pecalang walks up when one pulls in, and is talked down to five by the right answer; paid stays paid; riding off is not forgotten, changing one’s mind at once is', async () => {
  const { Parking, REASONS, LASTS } = await import('../web/island/js/parking.js'), { Streetlife } = await import('../web/island/js/streetlife.js');
  const place = (roll = 0.99, more = {}) => {
    const st = { now: 0, sky: 'day', s: { x: 3, z: 5, gauges: [] }, heading: 0, cash: 100000, toasts: [], gone: 0, open: () => true, w: { redraw() {} }, drive: { riding: null, moment: null } }, p = { post: { kind: 'minder', x: 0, z: 0, people: [{}] }, home: { x: 0, z: 0, h: 0 }, at: { x: 0, z: 0, heading: 0 }, npc: { id: 'jukir1', tone: {} }, more: {} };
    st.streetlife = { about: [p] }; st.toast = t => st.toasts.push(t); st.render = (n, q) => { st.panel = q; st.talking = n; }; st.close = () => { st.panel = st.talking = null; }; st.gain = h => { st.gone += h.pawongan; return []; }; st.handover = { begin: (to, o) => { st.gave = [to, o]; } };
    st.bazaar = { eco: { s: { clock: 0 }, pay: v => (v <= st.cash ? (st.cash -= v, true) : false) }, after() {} }; const city = { story: st, s: {}, stores: { short: v => { st.short = v; } } }, P = new Parking(city, () => roll), v = { m: { type: 'scooter', x: 2, z: 5, h: 0, v: 0, ...more } };
    const step = s => { for (let t = 0; t < s; t += 0.05) { st.now += 50; st.bazaar.eco.s.clock += 0.05; if (p.to) Streetlife.prototype.strides.call({ story: st }, p, 0.05, st.now); P.step(0.05); } }, pull = () => { st.drive.riding = v; step(0.1); st.drive.riding = null; step(0.1); }, says = l => { const c = st.panel.choices.find(c => c.label === l); assert.ok(c, l); return c.go(); }; return { st, p, P, v, step, pull, says, city };
  };
  let q = place(); q.pull(); assert.ok(q.P.now); assert.equal(q.P.now.ask, 10000); assert.ok(q.P.voice()); assert.equal(q.P.offer(), null, 'not from over there'); q.step(5); assert.ok(Math.hypot(q.p.at.x - 3, q.p.at.z - 5) < 1.5, 'they come up to one'); assert.equal(q.P.offer().label, 'Talk to the pecalang'); q.P.begin(); const { why } = q.P.now, wrong = Object.keys(REASONS).find(k => k !== why && k !== 'mobil' && k !== 'lupa');
  assert.equal(q.st.panel.choices.length, 6); q.says(REASONS[wrong].fits); assert.equal(q.P.now.ask, 8000); assert.equal(q.st.cash, 100000); q.says(REASONS[why].fits); assert.equal(q.st.cash, 95000); assert.equal(q.st.gone, 1); assert.equal(q.st.gave[1].gives, 'hold_note'); assert.equal(q.P.now, null); q.step(3); assert.ok(Math.hypot(q.p.at.x - 3, q.p.at.z - 5) < 1.5, 'not before the note has changed hands'); q.step(8); assert.ok(Math.hypot(q.p.at.x, q.p.at.z) < 0.1 && !q.p.to, 'and go back to their place');
  q.pull(); assert.equal(q.P.now, null, 'paid is paid'); assert.match(q.P.voice().text, /paid/); q.st.bazaar.eco.s.clock += LASTS; q.pull(); assert.ok(q.P.now);
  q = place(); q.pull(); q.step(5); q.P.begin(); q.says('Here you are: Rp 10.000'); assert.equal(q.st.cash, 90000); assert.equal(q.st.gone, -2); assert.equal(q.city.s.park.easy, 1);
  q = place(); q.pull(); q.step(30); q.st.drive.riding = q.v; q.step(1); Object.assign(q.v.m, { x: 60, z: 5 }); q.step(0.2); assert.equal(q.P.now, null); assert.equal(q.st.gone, -2); assert.equal(q.city.s.park.owed, 1); Object.assign(q.v.m, { x: 2, z: 5 }); Object.assign(q.p.at, { x: 0, z: 0 }); q.p.to = null; q.st.drive.riding = null; q.step(0.1); assert.equal(q.P.now.why, 'lupa'); q.step(5); q.P.begin(); q.says(REASONS.lupa.fits); assert.equal(q.city.s.park.owed, 0); assert.equal(q.st.cash, 90000);
  q = place(); q.pull(); q.step(2); q.st.drive.riding = q.v; Object.assign(q.v.m, { x: 60 }); q.step(0.2); assert.equal(q.st.gone, 0, 'gone again at once is no parking'); q = place(); q.pull(); q.step(5); q.P.begin(); q.says('I’m not paying for that'); assert.equal(q.st.gone, -3); q = place(); q.pull(); q.step(60); assert.equal(q.P.now.state, 'waits'); assert.ok(!q.p.to); assert.equal(q.st.gone, 0, 'one may pay on the way out');
  for (const [more, comes] of [[{ type: 'bike' }, false], [{ type: 'kayak' }, false], [{ down: true }, false], [{ x: 40 }, false], [{ type: 'car' }, true]]) { q = place(0.99, more); q.pull(); assert.equal(!!q.P.now, comes, JSON.stringify(more)); } q = place(); q.st.cash = 500; q.pull(); q.step(5); q.P.begin(); q.says('Here you are: Rp 10.000'); assert.equal(q.st.short, 10000); assert.ok(q.P.now);
});

test('a file of which nothing comes is asked for again, one refused is too, one that comes slowly is left alone', async () => {
  const { surely } = await import('../web/island/js/steady.js'), quick = [40, 60, 80]; let asked = 0;
  const silent = (url, { signal }) => new Promise((_, no) => { asked++; signal.addEventListener('abort', () => no(signal.reason)); });
  const dribble = n => new Response(new ReadableStream({ async start(c) { for (let i = 0; i < n; i++) { await new Promise(r => setTimeout(r, 25)); c.enqueue(new Uint8Array([i])); } c.close(); } }), { headers: { 'content-type': 'text/x' } });
  const late = await surely('a', { patience: quick, get: (u, i) => (asked < 1 ? silent(u, i) : (asked++, Promise.resolve(dribble(2)))) }); assert.equal(asked, 2); assert.deepEqual([...new Uint8Array(await late.arrayBuffer())], [0, 1]); assert.equal(late.headers.get('content-type'), 'text/x');
  asked = 0; const slow = await surely('b', { patience: quick, get: async () => { asked++; return dribble(6); } }); assert.equal(asked, 1); assert.equal((await slow.arrayBuffer()).byteLength, 6);
  asked = 0; await assert.rejects(surely('c', { patience: quick, get: silent }), /nothing came of c/); assert.equal(asked, 3);
  asked = 0; await assert.rejects(surely('d', { patience: quick, pauses: [5, 5], get: async () => { asked++; throw new TypeError('no network'); } }), /no network/); assert.equal(asked, 3);
  asked = 0; const back = await surely('e', { patience: quick, pauses: [5, 5], get: async () => { asked++; if (asked === 1) throw new TypeError('dropped'); if (asked === 2) return new Response('', { status: 503 }); return dribble(2); } }); assert.equal(asked, 3); assert.equal((await back.arrayBuffer()).byteLength, 2, 'dropped, refused, then there');
  asked = 0; assert.equal((await surely('f', { patience: quick, pauses: [5, 5], get: async () => { asked++; return new Response('', { status: 404 }); } })).status, 404); assert.equal(asked, 1, 'what is not there is not asked for again');
  assert.equal((await surely('e', { patience: quick, get: async () => new Response('x', { status: 404 }) })).status, 404);
});

test('a worker that never comes is let go and another takes its place, and what it was asked is answered in order', async () => {
  const { steady, Shaper } = await import('../web/island/js/steady.js'), rules = { patience: [30, 40], pause: 1 }; let made = [];
  class Fake { constructor(ready, answer = d => ({ data: { district: d * 2 } })) { this.answer = answer; made.push(this); if (ready) setTimeout(() => this.onmessage?.({ data: { ready: true } }), 5); } postMessage(m) { setTimeout(() => (m === 'die' ? this.onerror({ message: 'dead' }) : this.onmessage(this.answer(m))), 2); } terminate() { this.gone = true; } }
  const got = await steady(() => new Fake(made.length > 0), rules); assert.equal(made.length, 2); assert.equal(got, made[1]); assert.ok(made[0].gone && !made[1].gone);
  made = []; await assert.rejects(steady(() => new Fake(false), rules), /did not come/); assert.ok(made.length === 2 && made.every(w => w.gone));
  made = []; const shaper = new Shaper(() => new Fake(made.length > 0), rules); assert.deepEqual(await Promise.all([shaper.ask(1), shaper.ask(2), shaper.ask(3)]), [2, 4, 6]);
  await assert.rejects(shaper.ask('die'), /dead/); assert.equal(await shaper.ask(5), 10); assert.equal(made.length, 3);
  let up = false; made = []; const later = new Shaper(() => new Fake(up), rules); await assert.rejects(later.ask(1)); up = true; assert.equal(await later.ask(4), 8);          // asked again, it is tried again
});

test('the camera is never in a wall: with one’s back to it, it looks over the shoulder that is free, and stands back again in the open', async () => {
  const { hidden, masked, CLOSE, SHOULDER } = await import('../web/island/js/lens.js');
  // facing north (−z): behind is +z, the right is +x
  const seen = (solid, frames = 90, lens = new Lens(), z = 0) => { let v; const at = (d, side) => ({ eye: [side, 1.7, z + d], target: [side, 1, z - 1.5] }), room = side => { if (side && solid(side * 1.4, 1.5, z)) return 0; let d = CLOSE; for (let t = CLOSE; t <= 5; t += 0.1) { if (solid(side, 1.7, z + t)) return Math.max(CLOSE, d - 0.2); d = t; } return 5; };
    for (let i = 0; i < frames; i++) v = lens.choose({ room, at, solid, chest: [0, 1.2, z], far: 5, aspect: 1.6, half: Math.PI / 6, dt: 1 / 60, key: [0, z, 0, i < 2 ? 0 : 0.3] }); return v; };
  assert.deepEqual(seen(() => false), { d: 5, side: 0 }, 'nothing about');
  const wall = (x, y, z) => z > 0.8, close = seen(wall); assert.ok(close.d < 0.8 && Math.abs(Math.abs(close.side) - SHOULDER) < 1e-6, JSON.stringify(close));
  const corner = (x, y, z) => z > 0.8 || x > 0.4; assert.ok(Math.abs(seen(corner).side + SHOULDER) < 1e-6, 'the shoulder away from the corner');
  const alley = (x, y, z) => z > 0.8 || Math.abs(x) > 0.35, tight = seen(alley); assert.equal(tight.side, 0); assert.ok(tight.d >= CLOSE && tight.d < 0.8);
  const beam = (x, y, z) => z > 2.4 && z < 3.2 && x > -0.3 && x < 1.4, beside = seen(beam); assert.ok(beside.d < 2.4 || beside.side < -0.4, 'not behind what hides the one played: ' + JSON.stringify(beside));
  const lens = new Lens(); seen(wall, 90, lens); const back = seen(() => false, 260, lens, 40); assert.deepEqual([+back.d.toFixed(2), back.side], [5, 0]);
  assert.equal(hidden(() => true, [0, 1.7, 2], [0, 1, -1], 2, 1.6, 0.5), 1); assert.equal(hidden(() => false, [0, 1.7, 2], [0, 1, -1], 2, 1.6, 0.5), 0); const half = hidden((x) => x > 0, [0, 1.7, 2], [0, 1, -1], 2, 1.6, 0.5); assert.ok(half >= 0.4 && half <= 0.6, 'the right half: ' + half);
  assert.equal(masked((x, y, z) => z > 1 && z < 1.4, [0, 1.7, 4], [0, 1.2, 0]), 1); assert.equal(masked((x, y, z) => z > 1 && z < 1.4 && x > 0.05, [0, 1.7, 4], [0, 1.2, 0]), 0.5);
});

// ------------------------------------------------------------------------------------------------ the clubs one walks into

test('the clubs: their plans hold together, under names of our own', async () => {
  await import('../web/island/js/streetware.js'); const [{ STOCK, STOCK_SEEN }, { FACES, SHEETS, CARDS, ROUNDS }, { cleared }] = await Promise.all(['stock', 'signart', 'economy'].map(n => import(`../web/island/js/${n}.js`)));
  const { clubs } = JSON.parse(read('data/clubs.json')), clearances = JSON.parse(read('data/clearances.json')), signs = read('js/signart.js') + read('data/clubs.json') + read('js/streetlife.js'), art = { f: Object.keys(FACES), s: SHEETS, c: CARDS, r: ROUNDS };
  assert.ok(clubs.length >= 3 && new Set(clubs.map(c => c.id)).size === clubs.length);
  for (const c of clubs) {
    const [hu, hw] = c.half, on = (u, w, m = 0) => Math.abs(u) <= hu + m && Math.abs(w) <= hw + m, real = clearances[c.after], floor = (u, w) => c.floors.some(({ at: [a, b, l, d] }) => Math.abs(u - a) <= l / 2 + 0.01 && Math.abs(w - b) <= d / 2 + 0.01);
    if (c.invented) assert.ok(!c.after && !Object.values(clearances).some(r => r.mark === c.name || r.fallback === c.name) && FACES[c.id]?.[1] === c.name, `${c.id}: made up from end to end, and so is its name`); else assert.ok(real && !cleared(clearances, c.after) && real.fallback === c.name && !signs.includes(real.mark), `${c.id}: the real name waits for its people's word`);
    for (const { at: [u, w, l, d], y } of c.floors) assert.ok(on(Math.abs(u) + l / 2, Math.abs(w) + d / 2, 0.01) || on(u, w) && l / 2 + Math.abs(u) <= hu + 0.01 && d / 2 + Math.abs(w) <= hw + 0.01, `${c.id}: a floor leaves its ground: ${u}, ${w}, ${y}`);
    // a stair leads from one height one stands at to another
    for (const [u, w, wide, long, y0, y1, deg = 180] of c.stairs) { const s = Math.sin(deg * Math.PI / 180), k = Math.cos(deg * Math.PI / 180), head = c.floors.filter(({ at: [a, b, l, d] }) => Math.abs(u + s * (long / 2 + 0.3) - a) < l / 2 && Math.abs(w + k * (long / 2 + 0.3) - b) < d / 2); assert.ok(head.some(f => Math.abs(f.y - y1) < 0.02), `${c.id}: the stair at ${u}, ${w} leads nowhere`); assert.ok((y1 - y0) / long < 1.05, `${c.id}: too steep at ${u}, ${w}`); }
    for (const [name, u, w] of [...c.things, ...(c.rows || [])]) { assert.ok(STOCK[name] && STOCK_SEEN[name], `${c.id}: no such thing: ${name}`); assert.ok(on(u, w, 4), `${c.id}: ${name} at ${u}, ${w}`); }
    for (const [name] of c.lines) assert.ok(STOCK[name], name); for (const [name] of c.boards) { const [kind, id] = name.split(':'); assert.ok(art[kind]?.includes(id), `${c.id}: no such board: ${name}`); }
    for (const p of c.pools || []) for (const [u, w, a, b] of p.swim) for (const [i, j] of [[-0.6, 0], [0.6, 0], [0, -0.6], [0, 0.6]]) { const x = u + i * a, z = w + j * b; let odd = false; p.ring.forEach(([ax, az], k) => { const [bx, bz] = p.ring[(k + 1) % p.ring.length]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) odd = !odd; }); assert.ok(odd, `${c.id}: one swims beside the water at ${x}, ${z}`); }
    for (const { kind, people } of c.folk) for (const [u, w, , more] of people) assert.ok(floor(u, w) || kind === 'keeper' && on(u, w), `${c.id}: somebody stands off its floors at ${u}, ${w}`), assert.ok(!more?.y || c.pools.some(p => p.swim.some(([a, b, l, d]) => Math.abs(u - a) < l && Math.abs(w - b) < d)), `${c.id}: somebody sunk into the floor at ${u}, ${w}`);
  }
});

test('the clubs on their ground: every floor clear of the land, under two megabytes each, gone from where nobody has them', async () => {
  const { land, build } = await theIsland(), { settled, among, hosting, plan } = await import('../web/island/js/clubs.js'), all = JSON.parse(read('data/clubs.json')), weigh = g => [...g.chunks, ...g.details, ...g.kerbs].reduce((s, c) => s + c.vertices.byteLength + c.indices.byteLength, 0);
  const u = land.at(-8.6589135, 115.130455), frame = land.frame(u, -8.6589135), placed = settled(all, land, frame), make = async clubs => { const g = await land.ground(u, frame); g.clubs = clubs.map(c => ({ ...c })); return build(null, 'denpasar', [], null, true, g); };
  const luna = placed.find(c => c.id === 'luna'); assert.ok(Math.hypot(luna.x, luna.z) < 1.5 && among(placed, { minX: 0, maxX: 0, minZ: 0, maxZ: 0 }, 100).length === 1);
  const bare = await make([]), full = await make([luna]), more = weigh(full) - weigh(bare); assert.ok(!bare.rooms && !bare.stock && more > 4e4 && more + Object.values(full.stock).reduce((s, l) => s + l.byteLength, 0) < 2 * 1024 * 1024, `${more} bytes`);
  assert.equal(full.rooms.map(r => r.club).join(), 'luna,luna,luna'); assert.equal(full.ramps.length, luna.stairs.length); assert.ok(full.rooms[0].keeper && full.rooms.flatMap(r => r.seats).length >= 40 && full.rooms.flatMap(r => r.folk).length >= 6);
  const T = full.terrain, high = (x, z) => { const c = (v, n) => Math.max(0, Math.min(n - 1.001, v)), a = c((x - T.x0) / T.step, T.nx), b = c((z - T.z0) / T.step, T.nz), i = Math.floor(a), j = Math.floor(b), k = j * T.nx + i, s = a - i, t = b - j; return (T.heights[k] * (1 - s) + T.heights[k + 1] * s) * (1 - t) + (T.heights[k + T.nx] * (1 - s) + T.heights[k + T.nx + 1] * s) * t; };
  if (T) for (const { at: [x, z, ux, uz, hl, hw], base } of full.rooms) for (const i of [-0.95, 0, 0.95]) for (const j of [-0.95, 0, 0.95]) { const px = x + ux * i * hl - uz * j * hw, pz = z + uz * i * hl + ux * j * hw; assert.ok(base + 0.27 > high(px, pz) - 0.1, `the land comes through the floor at ${px}, ${pz}`); }
  const p = plan(luna), [ax, az] = p.at(3, 0), [bx, bz] = p.at(0, 5); assert.ok(Math.abs(Math.hypot(ax - luna.x, az - luna.z) - 3) < 1e-9 && Math.abs((ax - luna.x) * (bx - luna.x) + (az - luna.z) * (bz - luna.z)) < 1e-9); assert.ok(Math.abs(Math.sin(p.heading(0)) - (bx - luna.x) / 5) < 1e-9, 'looking to the front is looking along w');
  const parts = hosting({ places: { places: [] }, scene: {} }, [luna]); assert.equal(parts.places.places[0].id, 'club_luna'); assert.ok(parts.scene.clearings.every(k => k[3] === 1), 'kept clear of grass, not of people');
});

test('a club hung from a cliff: one stands on its floors, over the land and over the sea, and the rock stays under them', async () => {
  const { land, build } = await theIsland(), [{ settled, among, plan }, { countryside }, { reserved }, { finish, heightOf }] = await Promise.all(['clubs', 'countryside', 'disorder', 'making'].map(n => import(`../web/island/js/${n}.js`))), all = JSON.parse(read('data/clubs.json'));
  const c = all.clubs.find(k => k.id === 'tepi'), u = land.at(...c.at), frame = land.frame(u, c.at[0]), clubs = settled(all, land, frame), ground = await land.ground(u, frame); ground.clubs = among(clubs, { minX: 0, maxX: 0, minZ: 0, maxZ: 0 }, 60);
  const raw = build(null, 'denpasar', [], null, true, ground), town = countryside(land, ground, raw, clubs), { scene, streets } = town, bare = heightOf({ ...raw, pavements: null });
  const geo = finish(raw, { area: town.area, rules: streets.disorder, living: streets.living, keep: reserved(town), beach: town.beach, rows: scene.rows, lines: scene.lines, plan: town.plan, coast: town.coast, traffic: { city: 'denpasar', district: null, pois: [], density: 0, area: town.area } }), high = heightOf(geo);
  const here = clubs.find(k => k.id === 'tepi'), { at } = plan(here), top = geo.rooms.reduce((m, r) => Math.max(m, r.base), -1e9) - Math.max(...c.floors.map(f => f.y)); let over = 0, seen = 0;
  const stair = (a, b) => c.stairs.some(([p, q, w, l]) => Math.abs(a - p) < w / 2 + 0.4 && Math.abs(b - q) < l / 2 + 0.4);
  for (const { at: [a, b, l, d], y } of c.floors.slice(0, 3)) for (let i = -0.92; i < 0.93; i += 0.115) for (let j = -0.92; j < 0.93; j += 0.115) {
    const p = a + i * l / 2, q = b + j * d / 2; if (stair(p, q) || c.floors.some(f => f.y > y && Math.abs(p - f.at[0]) < f.at[2] / 2 + 0.3 && Math.abs(q - f.at[1]) < f.at[3] / 2 + 0.3)) continue;
    const [x, z] = at(p, q); seen++; if (bare(x, z) < 1) over++;
    assert.ok(Math.abs(high(x, z) - top - y - 0.27) < 0.03, `at ${p.toFixed(1)}, ${q.toFixed(1)} one stands ${(high(x, z) - top - y - 0.27).toFixed(2)} m off the floor`); assert.ok(bare(x, z) < top + y + 0.27, `the rock comes through the floor at ${p.toFixed(1)}, ${q.toFixed(1)}`);
  }
  assert.ok(seen > 400 && over > 200, `${over} of ${seen} over the sea`);
});

test('the great places are on the map from anywhere on the island, and one arrives before their door', async () => {
  const { land } = await theIsland(), { settled, doorstep } = await import('../web/island/js/clubs.js'), { openAt } = await import('../web/island/js/atlas.js'), all = JSON.parse(read('data/clubs.json')), frame = land.frame(land.at(-8.6478, 115.1385), -8.6478), clubs = settled(all, land, frame);
  const story = { s: { done: [] }, quest: () => null, quests: [], town: { id: 'Canggu', area: { minX: -900, maxX: 900, minZ: -900, maxZ: 900 }, places: { club_layar: { id: 'club_layar', kind: 'plage', name: 'Layar Beach House', x: 1, z: 2, interaction: 'visit', shown: ['map'], hours: '10 am – 11 pm', what: 'Beach house', text: 'x' } } }, w: { island: null, frame, clubs } };
  const marks = marksOf(story).filter(m => m.id.startsWith('club_')); assert.equal(marks.length, all.clubs.length); assert.equal(new Set(marks.map(m => m.id)).size, marks.length, 'each once'); assert.ok(marks.every(m => m.title && m.sub && m.text && /am|pm/.test(m.hours))); assert.ok(marks.filter(m => m.far).length === all.clubs.length - 1);
  assert.equal(openAt('4 pm – 2 am'), '4 pm – 2 am'); assert.equal(openAt([8, 22]), 'from 8:00 to 22:00');
  for (const c of clubs) { const d = doorstep(c), [fx, fz] = [Math.sin(d.yaw), -Math.cos(d.yaw)], to = [c.x - d.x, c.z - d.z], far = Math.hypot(...to), [u, w] = c.door; assert.ok(!c.floors.some(({ at: [a, b, l, h] }) => Math.abs(u - a) < l / 2 && Math.abs(w - b) < h / 2) && far < Math.hypot(...c.half) + 8 && (to[0] * fx + to[1] * fz) / far > 0.3, `${c.id}: before the door, looking in`); }
});

// ------------------------------------------------------------------------------------------------ the monuments

const CARVED = JSON.parse(read('data/monuments.json')).monuments, carving = name => buffered(`assets/monuments/${name}.bin`);

test('the monuments: where the map has them, under names of our own, the memorials left in peace', async () => {
  const { cleared } = await import('../web/island/js/economy.js'), clearances = JSON.parse(read('data/clearances.json')), { FINISH, MADE_OF } = (() => { const box = vm.createContext({ module: { exports: {} }, M: {}, PLAIN: {} }); vm.runInContext(read('js/monuments.js'), box); return box.module.exports; })(), licences = read('assets/LICENSES.txt'), files = fs.readdirSync(inWeb('assets/monuments'));
  assert.ok(CARVED.length >= 18 && new Set(CARVED.map(c => c.id)).size === CARVED.length); const words = read('data/monuments.json') + read('js/monuments.js');
  for (const c of CARVED) {
    const real = clearances[c.after]; assert.ok(real && !cleared(clearances, c.after) && real.fallback === c.name && real.mark !== c.name && !words.includes(real.mark), `${c.id}: the real name waits for its makers' word`);
    assert.ok(c.kind === 'patung' && c.what && c.text.length > 60 && c.works.length && FINISH[c.finish] && c.round > 2 && Math.hypot(c.door[0], c.door[1]) < c.round, c.id); assert.ok(c.at[0] < -8 && c.at[0] > -8.9 && c.at[1] > 114.4 && c.at[1] < 115.8, `${c.id} is not in Bali`);
    for (const w of c.works) { assert.ok(files.includes(w.work + '.bin') && w.size > 0 && (!w.made || FINISH[w.made]), `${c.id}: ${w.work}`); assert.ok(Math.hypot(w.at[0], w.at[2]) < c.round, `${c.id}: ${w.work} stands off its ground`); }
    for (const [u, w, l, d] of c.blocks || []) assert.ok(Math.hypot(Math.abs(u) + l / 2, Math.abs(w) + d / 2) < c.round + 3, `${c.id}: a block off its ground`); for (const p of c.pools || []) for (const [u, w] of p.ring) assert.ok(Math.hypot(u, w) < c.round, `${c.id}: its water on the road`);
    if (c.what === 'Memorial') assert.ok(!c.spots && !c.folk && !c.things && !c.night, `${c.id}: one only stands there`);
  }
  for (const f of files) assert.ok(CARVED.some(c => c.works.some(w => w.work + '.bin' === f)), `${f}: nobody shows it`); assert.ok(licences.includes('monuments/*.bin') && Object.values(FINISH).every(f => MADE_OF.every(k => f[k]?.length === 4)));
});

test('the sculptures: whole skins, a light one of each for afar, nothing heavy to fetch', async () => {
  let heaviest = 0, sum = 0; for (const f of fs.readdirSync(inWeb('assets/monuments'))) {
    const file = await carving(f.slice(0, -4)), top = new DataView(file); assert.equal(String.fromCharCode(...new Uint8Array(file, 0, 4)), 'PATG'); const long = top.getUint32(4, true); heaviest = Math.max(heaviest, file.byteLength); sum += file.byteLength; const counts = [];
    for (const from of [8, 8 + long + (-long & 3)]) {
      const d = new DataView(file, from), n = d.getUint32(0, true), m = d.getUint32(4, true), to = 32 + n * 10; counts.push(m / 3); assert.ok(n > 100 && m % 3 === 0 && from + to + m * 2 <= file.byteLength, f); let least = 1, lit = 0; for (let i = 0; i < m; i++) assert.ok(d.getUint16(to + i * 2, true) < n, `${f}: a corner that is not there`);
      for (let i = 0, o = 32; i < n; i++, o += 10) { const l = Math.hypot(d.getInt8(o + 6), d.getInt8(o + 7), d.getInt8(o + 8)) / 127, last = d.getUint8(o + 9); least = Math.min(least, l); lit += (last & 31) / 31; assert.ok(last >> 5 < 6, `${f}: made of nothing known`); } assert.ok(least > 0.9 && lit / n > 0.2, `${f}: ${least}, ${lit / n}`);
      const edges = new Map(); for (let i = 0; i < m; i += 3) for (let k = 0; k < 3; k++) { const a = d.getUint16(to + (i + k) * 2, true), b = d.getUint16(to + (i + (k + 1) % 3) * 2, true), key = Math.min(a, b) * 65536 + Math.max(a, b); edges.set(key, (edges.get(key) || 0) + 1); } const open = [...edges.values()].filter(v => v === 1).length; assert.ok(open / edges.size < 0.03, `${f}: ${open} open edges of ${edges.size}`);
    }
    assert.ok(counts[1] < counts[0] * 0.25, `${f}: ${counts}`);
  }
  assert.ok(heaviest < 800e3 && sum < 6e6, `${heaviest}, ${sum}`);
  assert.ok(!Object.keys(filesOf(WEB).kept).some(name => name.startsWith('assets/monuments/')), 'fetched where one meets them, not on the first visit');
});

test('the monuments on their ground: on their island of the crossroads, no house in them, one shape near and one from afar', async () => {
  const { land, build } = await theIsland(), { settled, among, worksOf } = await import('../web/island/js/clubs.js'), weigh = g => [...g.chunks, ...g.details, ...g.kerbs].reduce((s, c) => s + c.vertices.byteLength + c.indices.byteLength, 0);
  for (const id of ['catur', 'banda']) {
    const c = CARVED.find(m => m.id === id), u = land.at(...c.at), frame = land.frame(u, c.at[0]), placed = settled({ monuments: CARVED }, land, frame), make = async list => { const g = await land.ground(u, frame); g.clubs = list; g.works = await worksOf(list, carving); return build(null, 'denpasar', [], null, true, g); }, here = placed.find(m => m.id === id);
    assert.ok(Math.hypot(here.x, here.z) < 1.5 && here.half[0] === c.round && here.clear[0][2] === c.round); const near = among(placed, { minX: 0, maxX: 0, minZ: 0, maxZ: 0 }, 450), full = await make(near), skins = full.details.filter(d => d.from || full.details.some(o => o.from && o.from === d.reach)), more = weigh({ chunks: skins, details: [], kerbs: [] }); assert.ok(near.includes(here) && more > 1e5 && more < 6e6, `${id}: ${more} bytes`);
    const pairs = full.details.filter(d => d.from); assert.equal(pairs.length, near.length); for (const far of pairs) { const close = full.details.find(d => d.reach === far.from && d.min.join() === far.min.join() && d.max.join() === far.max.join()); assert.ok(close && !close.from && close.solid && far.solid && far.reach > far.from && far.indices.length < close.indices.length * 0.3, `${id}: one of its two shapes is always there`); }
    const p = full.pick; for (let i = 0; i + 1 < p.starts.length; i++) for (let k = p.starts[i]; k < p.starts[i + 1]; k++) assert.ok(Math.hypot(p.coords[k * 2] - here.x, p.coords[k * 2 + 1] - here.z) > c.round, `${id}: a house in it`); let round = 0; for (let i = 0; i < full.posts.length; i += 4) if (Math.hypot(full.posts[i] - here.x, full.posts[i + 1] - here.z) < c.round) round++; assert.ok(round > 11, `${id}: one walks through it`);
    // its ground is the island the roads leave: none of them, on the island's own map, comes nearer than that
    const q = full.lanes; let nearest = 1e9; for (let i = 0; i + 1 < q.starts.length; i++) if (q.kinds[i] > 2) for (let k = q.starts[i]; k < q.starts[i + 1]; k++) nearest = Math.min(nearest, Math.hypot(q.coords[k * 2] - here.x, q.coords[k * 2 + 1] - here.z)); assert.ok(nearest > c.round + 1.5 && nearest < c.round + 30, `${id}: a road at ${nearest}`);
  }
  { const c = CARVED.find(m => m.id === 'gwk'), u = land.at(...c.at), frame = land.frame(u, c.at[0]), placed = settled({ monuments: CARVED }, land, frame); assert.ok(among(placed, { minX: 1000, maxX: 1000, minZ: 0, maxZ: 0 }, 450).some(m => m.id === 'gwk') && !among(placed, { minX: 1400, maxX: 1400, minZ: 0, maxZ: 0 }, 450).length, 'the tallest of them is seen from a kilometre off'); }
});

// ------------------------------------------------------------------------------------------------ the car parks

const LOTS = JSON.parse(read('data/parkings.json')), BAYS = { m: [2.0, 0.72], c: [5.0, 2.4], b: [6.4, 3.0] };
/// Do two rectangles { u, w, l, d, deg } (l along deg) lie over each other by more than `skin`?
const overlaps = (a, b, skin = 0.06) => { const axes = r => { const t = r.deg * Math.PI / 180; return [[Math.sin(t), Math.cos(t)], [Math.cos(t), -Math.sin(t)]]; }, A = axes(a), B = axes(b), on = (r, R, n) => Math.abs(R[0][0] * n[0] + R[0][1] * n[1]) * r.l / 2 + Math.abs(R[1][0] * n[0] + R[1][1] * n[1]) * r.d / 2; return [...A, ...B].every(n => Math.abs((a.u - b.u) * n[0] + (a.w - b.w) * n[1]) < on(a, A, n) + on(b, B, n) - skin); };
const baysOf = c => c.bays.flatMap(([kind, u0, w0, u1, w1, n, deg]) => Array.from({ length: n }, (_, i) => { const t = n > 1 ? i / (n - 1) : 0.5; return { kind, u: u0 + (u1 - u0) * t, w: w0 + (w1 - w0) * t, l: BAYS[kind][0], d: BAYS[kind][1], deg }; }));

test('the car parks: their plans hold together, under signs of our own', async () => {
  await import('../web/island/js/streetware.js'); const [{ STOCK, STOCK_SEEN, INDOORS }, { FACES, SHEETS, CARDS }, { cleared }, { PLACE_KINDS }, { PARKWARE }] = await Promise.all(['stock', 'signart', 'economy', 'cities', 'parkware'].map(n => import(`../web/island/js/${n}.js`)));
  const clearances = JSON.parse(read('data/clearances.json')), signs = read('js/signart.js') + read('data/parkings.json'), art = { f: Object.keys(FACES), s: SHEETS, c: CARDS }, { lots } = LOTS;
  assert.equal(lots.map(c => c.id).join(), 'lot_kelapa,lot_tebing,lot_fajar,lot_aman,lot_senja'); for (const [k, c] of Object.entries(clearances)) if (/park/.test(k)) assert.ok(!cleared(clearances, k) && !signs.includes(c.mark) && lots.some(l => l.after === k && l.name === c.fallback), `${k}: the real name waits for its people's word`);
  for (const c of lots) {
    const [hu, hw] = c.half, bays = baysOf(c), on = (u, w, m = 0) => Math.abs(u) <= hu + m && Math.abs(w) <= hw + m;
    assert.ok(c.lot && PLACE_KINDS.includes(c.kind) && FACES[c.id]?.[1] === c.name && c.text && c.hours && c.rate.scooter < c.rate.car && c.rate.car < c.rate.minibus, c.id); assert.ok(c.boards.some(b => b[0] === 'f:' + c.id) && c.boards.some(b => b[0].startsWith('s:tarif')), `${c.id}: its sign and its prices hang there`);
    // the prices painted are the prices asked
    const board = c.boards.find(b => b[0].startsWith('s:tarif'))[0].slice(2), list = read('js/signart.js').match(new RegExp(`\\b${board}: \\[.*?\\], null\\]`))[0]; for (const [k, v] of Object.entries(c.rate)) assert.ok(list.toLowerCase().includes(`${k} ${String(v).replace(/(\d)(?=(\d{3})+$)/g, '$1.')}`), `${c.id}: ${k} ${v} is not what ${board} says`);
    for (const b of bays) { const t = b.deg * Math.PI / 180, eu = Math.abs(Math.sin(t)) * b.l / 2 + Math.abs(Math.cos(t)) * b.d / 2, ew = Math.abs(Math.cos(t)) * b.l / 2 + Math.abs(Math.sin(t)) * b.d / 2; assert.ok(Math.abs(b.u) + eu <= hu + 0.05 && Math.abs(b.w) + ew <= hw + 0.05, `${c.id}: a bay leaves the ground at ${b.u.toFixed(1)}, ${b.w.toFixed(1)}`); }
    bays.forEach((a, i) => bays.slice(i + 1).forEach(b => assert.ok(!overlaps(a, b), `${c.id}: two bays share the ground at ${a.u.toFixed(1)}, ${a.w.toFixed(1)}`)));
    const solids = [...c.posts.map(([u, w, , , r]) => [u, w, r * 2, 'post']), ...c.things.filter(t => !INDOORS.includes(t[0])).map(([n, u, w]) => [u, w, 0.3, n]), ...(c.palms || []).map(([u, w]) => [u, w, 0.5, 'palm'])];
    for (const [u, w, s, what] of solids) assert.ok(!bays.some(b => overlaps(b, { u, w, l: s, d: s, deg: 0 })), `${c.id}: ${what} stands in a bay at ${u}, ${w}`);
    for (const [name, u, w] of [...c.things, ...c.rows]) { assert.ok(STOCK[name] && STOCK_SEEN[name], `${c.id}: no such thing: ${name}`); assert.ok(on(u, w), `${c.id}: ${name} at ${u}, ${w}`); }
    for (const [name] of c.boards) { const [kind, id] = name.split(':'); assert.ok(art[kind]?.includes(id), `${c.id}: no such board: ${name}`); }
    for (const [way, u, w, deg, long] of c.gates) { const e = deg ? -1 : 1, lane = { u: u + e * long / 2, w, l: 5, d: long - 0.7, deg: 0 }; assert.ok(way === 'in' || way === 'out'); assert.ok(!bays.some(b => overlaps(b, lane)) && !solids.some(([a, b, s, n]) => n !== 'palang' && overlaps({ u: a, w: b, l: s, d: s, deg: 0 }, lane)), `${c.id}: the way ${way} is not clear`); assert.ok(c.things.some(([n, a, b]) => n === 'palang' && Math.hypot(a - u, b - w) < 0.4), `${c.id}: an arm without its box`); }
    assert.ok(c.gates.length === 0 || c.gates.length === 2 && c.gates.some(g => g[0] === 'out')); assert.equal(c.minders.length, 1); assert.ok(c.drives.length, c.id);
  }
  for (const [name, make] of Object.entries(PARKWARE)) { const o = []; make(o); assert.ok(o.length % 7 === 0 && o.length / 7 < 9000 && o.every(Number.isFinite), `${name}: ${o.length / 7} corners`); }
});

test('the bays fill up: by the hour, one in five always free, and the list of the parked keeps its order', async () => {
  const { fillLots, fullness, within } = await import('../web/island/js/lots.js'), kinds = ['car', 'suv', 'van', 'taxi', 'decker', 'bus', 'scooter', 'person'];
  assert.ok(fullness([10, 20], 14) > fullness([10, 20], 21) && fullness([10, 20], 21) > fullness([10, 20], 3)); assert.ok(fullness([17, 2], 23) === fullness([17, 2], 1) && fullness([17, 2], 1) > 0.8 && fullness([17, 2], 9) < 0.5);
  const bays = []; for (let i = 0; i < 20; i++) bays.push(i * 0.8, 0, 0, 1, 0); for (let i = 0; i < 10; i++) bays.push(i * 2.6, 10, 0, 1, 1);
  const lot = full => ({ id: 'a', full, bays, ring: [[-2, -2], [30, -2], [30, 14], [-2, 14]] }), path = {}, items = () => [...Array.from({ length: 6 }, (_, i) => ({ kind: 0, path, spot: { x: 200 + i * 50, z: 0, dx: 1, dz: 0 } })), { kind: 0, path, gone: true }, { kind: 1, path, gone: true }, { kind: 0, path, cruise: 5 }, { kind: 6, path, spot: { x: 1, z: 1, dx: 1, dz: 0 } }, { kind: 7 }];
  const all = items(), before = all.slice(), l = lot(0.82), done = fillLots([l], all, kinds, () => 3, [9, 9, 9, 1, 0, 1, 0.5]); assert.deepEqual(all, before); assert.ok(all.every((v, i) => v === before[i]), 'the same, in the same order');
  assert.ok(done.scooters > 8 && done.scooters <= 16 && done.row.length === (done.scooters + 1) * 7 && done.row[8] === 3, `${done.scooters} scooters`); assert.ok(done.cars >= 4 && done.cars <= 8, `${done.cars} cars`); assert.equal(l.taken.length, done.scooters + done.cars);
  assert.ok(!all[6].gone && !all[7].gone && within(l.ring, all[6].spot.x, all[6].spot.z), 'those the streets had no room for come first'); assert.ok(!all[8].spot && all[9].spot.x === 1, 'nobody who drives by, and no scooter of the street'); const moved = all.slice(0, 6).map(v => v.spot.x < 40); assert.ok(!moved[0] || moved.every(Boolean), 'the farthest go before the nearest');
  const again = lot(0.82); fillLots([again], items(), kinds, () => 3, []); assert.deepEqual(again.taken, l.taken); const night = lot(0.16); assert.ok(fillLots([night], items(), kinds, () => 3, []).row.length / 7 < done.scooters / 2);
});

test('the barrier: a ticket on the way in, the price of the sign on the way out, and never shut for good', async () => {
  const { Lots, RATES } = await import('../web/island/js/lots.js'), gate = (way, z) => ({ way, x: 0, z, y: 0, ux: 1, uz: 0, long: 4 }), lot = { id: 'a', name: 'Aman Parkir', rate: RATES, gates: [gate('in', 0), gate('out', 40)], ring: [[-10, -10], [10, -10], [10, 50], [-10, 50]], bays: [] };
  const m = { type: 'scooter', x: 2, z: -20 }, paid = [], eco = { s: { clock: 1000 }, rich: true, pay(sum) { if (!this.rich) return false; paid.push(sum); return true; } }, park = { s: { owed: 0 } }, said = [], story = { now: 0, w: { lots: [lot] }, drive: { riding: { m } }, bazaar: { eco, after() {} }, toast: x => said.push(x), save() {}, city: { parking: park } };
  const L = new Lots(story), run = s => { for (let t = 0; t < s; t += 0.05) { story.now += 50; L.step(0.05); } }, [i, o] = lot.gates;
  run(1); assert.ok(L.arm(i).up === 0 && L.boxes(2, 0).length === 1, 'down while nobody comes'); const { weigh, MASS } = await import('../web/island/js/impact.js'), arm = L.boxes(2, 0)[0].b.m; assert.ok(weigh('two', 7, MASS.scooter, arm).level < 2 && weigh('two', 16, MASS.scooter, arm).level > 1, 'one is held by it, and thrown only at the speed of a road'); m.z = -5; run(1.4); assert.ok(L.arm(i).up > 1.2 && L.boxes(2, 0).length === 0 && L.ticket.lot === 'a' && /2.000/.test(said[0])); m.z = 9; run(2); assert.ok(L.arm(i).up < 0.05, 'and down again behind one');
  assert.equal(L.at(0, 20), lot); assert.equal(L.at(30, 20), null); eco.s.clock += 30; m.z = 36; run(1); assert.ok(!paid.length && L.arm(o).up > 0.8 && L.ticket === null, 'the first minute is free');
  m.z = 60; run(2); L.ticket = { lot: 'a', since: 0, rate: RATES }; m.type = 'car'; m.z = 36; run(1); assert.deepEqual(paid, [5000]); assert.ok(L.arm(o).up > 0.8); m.z = 60; run(2); eco.rich = false; L.ticket = { lot: 'a', since: 0, rate: RATES }; m.z = 36; run(5); assert.ok(L.arm(o).up === 0 && L.boxes(2, 40).length === 1, 'no money: it stays down'); run(4); assert.ok(L.arm(o).up > 0.8 && park.s.owed === 1 && L.voice(), 'then somebody lifts it, and remembers');
  m.type = 'kayak'; m.z = 60; run(3); m.z = 36; run(2); assert.equal(L.arm(o).up, 0); assert.equal(L.props([0, 0, 0]).length, 2); assert.equal(L.props([900, 0, 0]).length, 0); story.drive.riding = null; run(1); L.reset(); assert.ok(!L.ticket && !L.voice());
});

test('the car parks on their ground: nothing built on them, everything on the slope, under two megabytes each', async () => {
  const { land, build } = await theIsland(), [{ settled, among, plan }, { countryside }, { reserved }, { finish, heightOf }, { within }] = await Promise.all(['clubs', 'countryside', 'disorder', 'making', 'lots'].map(n => import(`../web/island/js/${n}.js`))), weigh = g => [...g.chunks, ...g.details, ...g.kerbs].reduce((s, c) => s + c.vertices.byteLength + c.indices.byteLength, 0) + g.ground.parts.reduce((s, c) => s + (c.vertices?.byteLength || 0) + (c.indices?.byteLength || 0), 0);
  for (const id of ['lot_tebing', 'lot_kelapa']) {
    const c = LOTS.lots.find(l => l.id === id), u = land.at(...c.at), frame = land.frame(u, c.at[0]), clubs = settled({ clubs: [], lots: [{ ...c, full: 0.8 }] }, land, frame), here = clubs[0], make = async list => { const g = await land.ground(u, frame); g.clubs = list; return [g, build(null, 'denpasar', [], null, true, g)]; };
    assert.ok(Math.hypot(here.x, here.z) < 1.5 && here.clear.length > 2); { const [hu, hw] = c.half, kept = reserved({ scene: { lots: here.clear } }); for (let a = -1; a <= 1; a += 0.1) for (let b = -1; b <= 1; b += 0.1) assert.ok(kept.some(([x, z, r]) => Math.hypot(a * hu - x, b * hw - z) < r), `${id}: the street may park at ${(a * hu).toFixed(1)}, ${(b * hw).toFixed(1)}`); } const [, bare] = await make([]), [ground, raw] = await make(among(clubs, { minX: 0, maxX: 0, minZ: 0, maxZ: 0 }, 60)), more = weigh(raw) - weigh(bare); assert.ok(more > 2e4 && more < 2 * 1024 * 1024, `${id}: ${more} bytes`); assert.equal(raw.lots.length, 1);
    const [lot] = raw.lots, { at } = plan(here), p = raw.pick; for (let i = 0; i + 1 < p.starts.length; i++) for (let k = p.starts[i]; k < p.starts[i + 1]; k++) assert.ok(!within(lot.ring, p.coords[k * 2], p.coords[k * 2 + 1]), `${id}: a house in the car park`);
    const town = countryside(land, ground, raw, clubs), geo = finish(raw, { area: town.area, rules: town.streets.disorder, living: town.streets.living, keep: reserved(town), beach: town.beach, rows: town.scene.rows, lines: town.scene.lines, plan: town.plan, coast: town.coast, traffic: { city: 'denpasar', district: null, pois: [], density: 1, area: town.area } }), high = heightOf(geo);
    assert.equal(lot.bays.length / 5, baysOf(c).length); const [bx, bz] = at(baysOf(c)[0].u, baysOf(c)[0].w); assert.ok(Math.hypot(lot.bays[0] - bx, lot.bays[1] - bz) < 1e-6); const row = geo.props.scooter, inside = []; for (let i = 0; i < row.length; i += 7) if (within(lot.ring, row[i], row[i + 2])) inside.push(i);
    assert.equal(inside.length, lot.taken.filter(i => lot.bays[i * 5 + 4] === 0).length, `${id}: the scooters in it are those of its bays`); for (const i of inside) assert.ok(Math.abs(row[i + 1] - high(row[i], row[i + 2])) < 0.02);
    const all = ['loket', 'tiket', 'palang', 'ganjal', 'lampu_parkir'].map(n => [n, geo.wares[n]]); for (const [n, l] of all) { assert.ok(l?.length >= 7, `${id}: no ${n}`); for (let i = 0; i < l.length; i += 7) assert.ok(Math.abs(l[i + 1] - high(l[i], l[i + 2])) < 0.12, `${id}: ${n} hangs ${(l[i + 1] - high(l[i], l[i + 2])).toFixed(2)} m off the ground`); }
    for (const g of lot.gates) assert.ok(Math.abs(g.y - high(g.x, g.z)) < 0.12); assert.ok(raw.street === undefined || geo.street.posts.some(q => q.lot === id));
  }
});

test('the picture gets softer when a computer is out of breath, not for one late frame, and finer again once it runs', async () => {
  const { Pace, PACE, ladder } = await import('../web/island/js/pace.js'), mac = { maxQ: 2, minQ: 1, initQ: 1.5 }, phone = { maxQ: 3, minQ: 1.5, initQ: 3 };
  for (const tier of [mac, phone, { maxQ: 1, minQ: 1, initQ: 1 }, { maxQ: 2, minQ: 2, initQ: 2 }]) { const l = ladder(tier); assert.ok(l.every((s, i) => s.q >= tier.minQ && s.q <= tier.maxQ && (!i || (s.q <= l[i - 1].q && s.shadow <= l[i - 1].shadow && s.traffic <= l[i - 1].traffic)))); }
  let t = 0; const run = (p, s, ms, { work = 5, moving = true, cadence = 1000 / 60 } = {}) => { let n = 0; for (const end = t + s; t < end;) { t += ms / 1000; if (p.frame(t, ms, work, moving, cadence)) n++; } return n; };
  const p = new Pace(mac); assert.deepEqual(p.now, { q: 1.5, shadow: 2, traffic: 1 }); assert.equal(new Pace(phone).now.q, 3);
  assert.equal(run(p, 5, 16.7) + run(p, 0.4, 400) + run(p, 0.5, 16.7), 0, 'one frame that hung costs nothing');
  run(p, 14, 16.7); assert.equal(p.now.q, 2, 'it runs: the finest there is'); assert.equal(p.now.shadow, 2);
  run(p, 3, 30); assert.ok(p.now.q < 2); const low = new Pace(mac); run(low, 30, 60); assert.deepEqual(low.now, { q: 1, shadow: 0, traffic: 0.2 });
  run(low, 90, 16.7); assert.equal(low.now.q, 2, 'and all the way back');
  const saver = new Pace(mac); run(saver, 20, 33.3, { cadence: 33.3 }); assert.equal(saver.now.q, 2, 'a screen held at thirty is not a slow computer');
  const cap = new Pace(mac); run(cap, 60, 33.3); assert.equal(cap.now.q, 2, 'nor is one that was never told'); assert.equal(run(cap, 60, 33.3), 0); run(cap, 4, 60); assert.ok(cap.now.q < 2);
  const heavy = new Pace(mac), end = t + 60; while (t < end) run(heavy, 1, heavy.now.q > 1.1 ? 33.3 : 16.7); assert.ok(heavy.now.q <= 1.25 && !heavy.held, 'one that is really too heavy stays light');
  // a step that is too much for it is tried less and less often
  const edge = new Pace(mac), at = t; let ups = 0; while (t < at + 900) { const was = edge.now.q; run(edge, 1, edge.now.q > 1.8 ? 30 : 16.7); if (edge.now.q > was && edge.now.q > 1.8) ups++; } assert.ok(ups > 1 && ups < 12, ups + ' times up in a quarter of an hour');
  const hurt = new Pace(mac); hurt.lighter(); run(hurt, 120, 16.7); assert.ok(hurt.now.shadow < 2 && hurt.now.q <= 1.5, 'once the card gave up, never again'); assert.ok(PACE.spell >= 1);
});

test('a worker with nothing left to do goes home, and comes back when it is asked', async () => {
  const { Shaper } = await import('../web/island/js/steady.js'), made = [], wait = ms => new Promise(r => setTimeout(r, ms));
  class Fake { constructor() { made.push(this); setTimeout(() => this.onmessage?.({ data: { ready: true } }), 2); } postMessage(n) { setTimeout(() => this.onmessage?.({ data: { district: n * 2 } }), 15); } terminate() { this.gone = true; } }
  const s = new Shaper(() => new Fake(), { idle: 40 }); assert.equal(await s.ask(1), 2); assert.ok(!made[0].gone); await wait(20); assert.equal(await s.ask(2), 4); await wait(25); assert.ok(!made[0].gone, 'still about'); await wait(60); assert.ok(made[0].gone);
  assert.deepEqual(await Promise.all([s.ask(3), s.ask(4)]), [6, 8]); assert.equal(made.length, 2); assert.ok(!made[1].gone);
});

test('the tides only go through the streets near the visitor, and miss none of them', async () => {
  const { Tides } = await import('../web/island/js/tides.js'), paths = []; let k = 7; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 400; n++) { const x = (rnd() - 0.5) * 3000, z = (rnd() - 0.5) * 3000, a = rnd() * 6.28, l = 40 + rnd() * 200; paths.push({ kind: 1 + (n % 7), points: [[x, z], [x + Math.cos(a) * l, z + Math.sin(a) * l]], at: [0, l], length: l }); }
  const t = new Tides({ cam: { yaw: 0 } }), T = { paths }, all = [...t.lay(T).values()].flat(); assert.ok(all.length > 2000);
  for (const [x, z] of [[0, 0], [-900, 740], [135, -135], [1500, 1500]]) { const near = [...t.round(T, x, z)], want = all.filter(p => Math.hypot(p.x - x, p.z - z) <= 135); assert.ok(want.every(p => near.includes(p))); assert.equal(new Set(near).size, near.length); assert.ok(near.length < all.length / 8); }
});

test('skin stays on the narrow road human skin lies on, and people still differ', async () => {
  const { lab, rgbOf, road, humanSkin } = await import('../web/island/js/skin.js'), { HERO_SKINS } = await import('../web/island/js/cast.js'), { SKINS } = await import('../web/island/js/characters.js');
  const of = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), off = c => { const [L, a, b] = lab(c), [r, y] = road(L); return Math.hypot(a - r, b - y); };
  for (const c of [[0.2, 0.5, 0.8], [1, 1, 1], [0.05, 0.02, 0.01]]) rgbOf(lab(c)).forEach((v, i) => assert.ok(Math.abs(v - c[i]) < 0.002, 'there and back'));
  const clay = of('#b9794f'), skin = humanSkin(clay); assert.ok(off(clay) > 9 && off(skin) < off(clay) * 0.3, `${off(clay).toFixed(1)} to ${off(skin).toFixed(1)}`); assert.ok(Math.abs(lab(skin)[0] - lab(clay)[0]) < 0.6, 'as light as it was picked');
  for (const h of [...Object.values(HERO_SKINS), ...Object.values(SKINS)]) assert.ok(off(of(h)) < 6, `${h} is ${off(of(h)).toFixed(1)} off the road`);
  for (let L = 24; L <= 80; L += 4) { const c = rgbOf([L, ...road(L)]); assert.ok(c[0] > c[1] && c[1] > c[2], 'red, then green, then blue at ' + L); }
  assert.ok(Math.hypot(...humanSkin(of('#c8906a')).map((v, i) => v - humanSkin(of('#c89a80'))[i])) > 0.01, 'two people of one lightness are not one person');
});

test('worn cloth: folds stand out from the body, never into it, leave the hems alone, and are nobody else\'s', async () => {
  const { crease, ownSeed, onTrunk, onSleeve, onLeg } = await import('../web/island/js/drapery.js'), P = [], M = [], n = 60 * 40;
  for (let j = 0; j < 40; j++) for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; P.push(0.17 * Math.sin(a), 1.0 + j * 0.011, 0.12 * Math.cos(a)); M.push(Math.sin(a), 0, Math.cos(a)); }
  const all = [...Array(n).keys()], worn = (who, more = {}) => crease(Float64Array.from(P), M, all, { seed: ownSeed(who), part: () => 'trunk', inside: i => (P[i * 3 + 1] - 1.0), ...more }), out = S => all.map(i => (S[i * 3] - P[i * 3]) * M[i * 3] + (S[i * 3 + 2] - P[i * 3 + 2]) * M[i * 3 + 2]);
  const a = out(worn('komang')), b = out(worn('dian')); assert.ok(a.every(v => v >= -1e-9 && v < 0.026), 'out, and by no more than 26 mm'); assert.ok(Math.max(...a) > 0.006, 'and it shows'); assert.ok(all.slice(0, 60).every(i => a[i] === 0), 'the hem stays where it is');
  assert.ok(all.some(i => Math.abs(a[i] - b[i]) > 0.004)); assert.deepEqual(out(worn('komang')), a, 'the same every time'); assert.ok(Math.max(...out(worn('komang', { loose: 0.45 }))) < Math.max(...a) * 0.6, 'a fitted one hardly creases');
  for (let k = 0; k < 4000; k++) { const x = Math.sin(k) * 0.3, y = 0.1 + (k % 140) / 100, z = Math.cos(k * 1.7) * 0.15; for (const v of [onTrunk(x, y, z, 3, true), onTrunk(x, y, z, 3, false), onSleeve(x, y, z, 3, 0.9), onLeg(x, y, z, 3, 0.1)]) assert.ok(v >= 0 && v < 1.35, String(v)); }
});

test('a talk shows the face of the other: from beside one\'s shoulder, never through a wall, nor with somebody else in between', async () => {
  const { faced } = await import('../web/island/js/handover.js'), stand = (over = {}) => ({ w: { ground: () => 5, inside: () => false }, obstacles: { inside: () => false }, dt: 1, pose: { eye: [0, 8, 6], target: [0, 6, 0] }, ...over }), face = [0, 6.55, -1.3];
  const settle = (st, o = {}, others) => { let v; for (let k = 0; k < 12; k++) v = faced(st, o, [0, 0], [0, -1.3], face, others); return v; }, v = settle(stand());
  assert.ok(Math.hypot(v.eye[0], v.eye[2] + 1.3) < 2.3 && v.eye[2] > 0, 'near, and from one\'s own side'); assert.ok(Math.abs(v.eye[0]) > 0.3, 'not through one\'s own head'); assert.ok(v.eye[1] > 6.4 && v.eye[1] < 6.8, 'at the height of the eyes'); assert.ok(v.target[1] < face[1], 'the face stands above what is written');
  const walled = settle(stand({ w: { ground: () => 5, inside: x => x > 0.1 } })); assert.ok(v.eye[0] > 0 && walled.eye[0] < 0, 'a wall on that side: over the other shoulder');
  assert.ok(settle(stand(), {}, [[0.24, -0.5]]).eye[0] < 0, 'somebody stands there: over the other shoulder'); assert.ok(settle(stand(), {}, [[0.2, -0.5], [-0.2, -0.5]]), 'on both sides: it cannot be helped');
  assert.equal(faced(stand({ w: { ground: () => 5, inside: () => true } }), {}, [0, 0], [0, -1.3], face), null); assert.equal(faced(stand(), {}, [0, 0], [0, -5], face), null, 'nor from across the street');
});

test('the opening shows Bali: the split gate as the mark, the scene, tips in English, and all of it before the game itself has come', () => {
  const read = f => fs.readFileSync(new URL('../web/island/' + f, import.meta.url), 'utf8'), page = read('index.html'), loader = page.slice(page.indexOf('<div id="loader">'), page.indexOf('import(\'./js/main.js\')'));
  for (const id of ['loader-text', 'loader-tip', 'loader-bar']) assert.equal(page.split(`id="${id}"`).length - 1, 1, id);
  assert.ok(/<symbol id="mc-mark"/.test(page) && (page.match(/href="#mc-mark"/g) || []).length >= 4, 'one mark, everywhere'); assert.ok(!page.includes('mc-grad'), 'the old one is gone');
  for (const name of ['mark', 'title', 'scene']) assert.match(page, new RegExp(`<!-- art: ${name} -->\\s*<\\S`), name + ' is drawn (node tools/island_art.mjs)');
  assert.ok(!/<(img|link|script src)|url\((?!#)/.test(loader), 'nothing else to fetch for it'); assert.ok((loader.match(/<path/g) || []).length < 90 && loader.length < 24000, 'and it is light');
  for (const size of [180, 192, 512]) { const png = fs.readFileSync(new URL(`../web/island/icons/icon-${size}.png`, import.meta.url)); assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [size, size]); }
  assert.match(read('js/story.js'), /const MOODS = \{ day: 'day', golden: 'golden hour', evening: 'evening' \}/, 'the hours are told in English');
});

test('everyone one may play has a portrait, with and without what they wear on their head, and it is small', async () => {
  const { Wardrobe } = await import('../web/island/js/wardrobe.js'), named = choice => Object.getOwnPropertyDescriptor(Wardrobe.prototype, 'portrait').get.call({ choice });
  for (const h of HEROES) for (const end of ['', '-bare']) { const f = fs.readFileSync(new URL(`../web/island/assets/portraits/${h.id}${end}.webp`, import.meta.url)); assert.equal(f.toString('latin1', 8, 12), 'WEBP'); assert.ok(f.length > 1500 && f.length < 14000, `${h.id}${end}: ${f.length}`); }
  assert.equal(named({ who: 'komang', style: 'silat' }), 'komang'); assert.equal(named({ who: 'komang', style: 'ojek' }), 'komang-bare', 'another thing on the head'); assert.equal(named({ who: 'dian', style: 'adat' }), 'dian');
  assert.match(fs.readFileSync(new URL('../web/island/assets/LICENSES.txt', import.meta.url), 'utf8'), /portraits\/\*\.webp/);
});

test('an old save with kadek becomes dian, rafi becomes komang, and rf.* phone threads are dropped quietly', async () => {
  const { closet } = await import('../web/island/js/cast.js');
  const fromKadek = chosen(JSON.stringify({ who: 'kadek', style: 'pesta' })), fromRafi = chosen(JSON.stringify({ who: 'rafi', style: 'rider' }));
  assert.deepEqual(fromKadek, { who: 'dian', style: 'pesta' });
  assert.deepEqual(fromRafi, { who: 'komang', style: 'rider' });
  assert.deepEqual([...closet(null, fromKadek)], ['pesta']);
  assert.deepEqual([...closet('["adat","rider"]', fromRafi)], ['adat', 'rider']);
  assert.equal(giftsOf('kadek'), TALENTS.dian);
  assert.equal(giftsOf('rafi'), TALENTS.komang);
  const kept = lineOf({ begun: ['kadek', 'rafi'], t: { 'rf.mama': 90, 'kd.mirah': 80 }, log: { 'rf.mama': [[0, 'hi', 1]], 'kd.mirah': [[0, 'hey', 2]] }, fresh: { 'rf.mama': 1, 'kd.mirah': 2 }, owe: { 'rf.anton': [50000, 1, 0] }, lent: { 'rf.nabila': [40000, 9] }, calls: [['rf.yoga', 'out', 1], ['kd.mirah', 'in', 2]], said: ['rf.mama0', 'kd.mirah0'] });
  assert.deepEqual(kept.begun, ['dian', 'komang']);
  assert.deepEqual(Object.keys(kept.t), ['kd.mirah']); assert.deepEqual(Object.keys(kept.log), ['kd.mirah']); assert.deepEqual(Object.keys(kept.fresh), ['kd.mirah']);
  assert.deepEqual(kept.owe, {}); assert.deepEqual(kept.lent, {}); assert.deepEqual(kept.calls, [['kd.mirah', 'in', 2]]); assert.deepEqual(kept.said, ['kd.mirah0']);
  const p = phoneOf('kadek'); p.c.s.log['rf.mama'] = [[0, 'old', 1]]; assert.equal(p.c.me, 'dian'); assert.ok(p.c.all().every(c => !c.key.startsWith('rf.'))); assert.ok(p.c.threads().every(c => !c.key.startsWith('rf.')));
  for (const file of fs.readdirSync(inWeb('js')).filter(f => f.endsWith('.js'))) {
    const code = bare(file);
    if (file === 'vitals.js') assert.equal((code.match(/\brafi\b/g) || []).length, 1, 'vitals.js only names rafi in renamed()');
    else assert.ok(!/\brafi\b/.test(code), `${file} still has the id rafi`);
  }
});

test('the small map names the street one is in, and nothing when one is in none', async () => {
  const { streetAt } = await import('../web/island/js/minimap.js'), names = [{ name: 'Jalan A', points: [[0, 0], [100, 0]] }, { name: 'Gang B', points: [[50, 0], [50, 80]] }];
  assert.equal(streetAt(names, 20, 4), 'Jalan A'); assert.equal(streetAt(names, 52, 40), 'Gang B'); assert.equal(streetAt(names, 20, 40), null); assert.equal(streetAt(names, 112, 0), 'Jalan A', 'just past its end'); assert.equal(streetAt([], 0, 0), null);
});

test('an udeng is tied as in Bali: a knot over the brow with two short ends, the right wing higher than the left, clear of the eyes', async () => {
  const { headwear } = await import('../web/island/js/headwear.js'), { Shape } = await import('../web/island/js/form.js'), s = new Shape(), meta = { skullFit: [[0, 1.63, 0], [0.08, 0.1165, 0.098]], eyes: [[0.031, 1.625, 0.08]], eyeR: 0.012 };
  headwear(s, { gear: 'udeng', udeng: '#efe2c4' }, meta, true, [0.9, 0.7, 0.3], { CLOTH: 0, BATIK: 4, GLOSS: 17 }); const top = [-9, -9]; let low = 9, front = 0;
  for (let i = 0; i < s.v.length; i += 13) { const [x, y, z] = s.v.slice(i, i + 3); assert.ok([x, y, z].every(Number.isFinite)); if (Math.abs(x) > 0.045 && y > top[+(x > 0)]) top[+(x > 0)] = y; low = Math.min(low, y); if (Math.abs(x) < 0.02 && z > 0.1 && y > 1.68) front++; assert.equal(s.v[i + 10], 2, 'it goes with the head'); }
  assert.ok(top[0] > top[1] + 0.008, `right ${top[0].toFixed(3)}, left ${top[1].toFixed(3)}`); assert.ok(low > 1.63, 'above the eyes'); assert.ok(front > 30, 'the knot stands in front');
});

// ---------------------------------------------------------------------------------------------------- the phone (contacts.js, handset-art.js, phone-words.js)

const { Contacts, LATE: REMIND, NAGS, STEP: TEN, THREAD, amount, judge: lends, lineOf, wanted } = await import('../web/island/js/contacts.js');
/// A phone with nobody but the family on it: `go(s)` lets time pass, in steps of a tenth of a second.
const phoneOf = (who = 'komang', money = {}, dice = seeded(3)) => {
  const eco = new Economy(purse({ rp: 150000, bank: 1500000, ...money })), told = [], story = { now: 0, hour: 'day', s: { x: 0, z: 0, body: { health: 100, food: 90 } }, town: { name: 'Canggu' }, wardrobe: { choice: { who } }, city: { s: {} }, toast: t => told.push(t), save() {} }; eco.s.clock = 1000; story.bazaar = { eco, after() {} };
  const c = new Contacts(story, dice); c.s.quiet = true;
  return { c, eco, story, told, go(s) { for (let i = 0; i < s * 10; i++) { story.now += 100; eco.s.clock += 0.1; c.step(0.1); } }, last: key => c.s.log[key].at(-1) };
};

test('the phone: every voice answers everything, nobody on it bears a name twice, and what is said is short and in English', async () => {
  const { CHIPS, KEYS, KIN, TOWNSFOLK, TOWN_NEEDS, VOICES } = await import('../web/island/js/phone-words.js'), ids = new Set();
  for (const [name, v] of Object.entries(VOICES)) for (const k of KEYS) assert.ok(v[k]?.length && v[k].every(t => t.length > 1 && t.length < 190), `${name}.${k}`);
  assert.deepEqual(Object.keys(KIN).sort(), HEROES.map(h => h.id).sort());
  for (const h of HEROES) { assert.ok(KIN[h.id].length >= 4); for (const k of KIN[h.id]) { assert.ok(!ids.has(k.id), k.id); ids.add(k.id); assert.match(k.id, /^[a-z]{2}\.[a-z]+$/); assert.ok(VOICES[k.voice], k.voice); assert.ok(k.nudges.length >= 2 && k.needs.every(([sum, text]) => sum % TEN === 0 && text.length > 8), k.id); assert.ok(k.trust >= 20 && k.purse >= 50000); } for (const what of Object.keys(CHIPS)) assert.ok(CHIPS[what][h.id] || CHIPS[what].komang, `${what} ${h.id}`); }
  assert.ok(TOWNSFOLK.local.length && TOWNSFOLK.visitor.length && TOWN_NEEDS.local.length);
});

test('the phone: sums are read as people write them, and a message is taken for what it is', () => {
  for (const [text, sum] of [['lend me 100k', 100000], ['50 ribu please', 50000], ['1 juta', 1000000], ['200.000', 200000], ['can I have 50', 50000], ['1.5 juta', 1500000], ['99 million', 5000000], ['money', 0]]) assert.equal(amount(text), sum, text);
  for (const [text, what] of [['can you lend me some money', 'money'], ['tu peux me preter de l’argent ?', 'money'], ['where are you?', 'where'], ['I will pay you back', 'repay'], ['tell me a joke', 'joke'], ['love you', 'love'], ['you idiot', 'insult'], ['hello', 'hello'], ['come over', 'come'], ['what are you doing', 'doing'], ['sorry', 'sorry']]) assert.equal(wanted(text)[0], what, text);
  assert.deepEqual(wanted('the temple by the river'), []);
});

test('the phone: a friend lends what they can, and not to somebody who has not paid back', () => {
  assert.equal(lends({ trust: 90, purse: 400000 }, 300000).why, 'lend'); const some = lends({ trust: 40, purse: 400000 }, 400000); assert.equal(some.why, 'part'); assert.ok(some.sum > 0 && some.sum < 400000 && some.sum % TEN === 0);
  assert.equal(lends({ trust: 90, purse: 100000 }, 2000000).why, 'short'); assert.equal(lends({ trust: 5, purse: 400000 }, 20000).why, 'early'); assert.equal(lends({ trust: 90, purse: 400000, owes: 10000 }, 20000).why, 'owed'); assert.equal(lends({ trust: 90, purse: 400000, just: true }, 20000).why, 'again');
});

test('the phone: money asked of a friend comes on the account, is given back once, and is reminded three times at most', () => {
  const p = phoneOf(), key = p.c.all()[0].key, had = p.eco.s.bank, trust = p.c.trust(key);
  p.c.write(key, 'Can you lend me 100k?'); assert.equal(p.eco.s.bank, had, 'they think about it first'); assert.ok(p.c.due.length); p.go(12);
  const lent = p.c.owes(key); assert.ok(lent > 0 && lent <= 100000); assert.equal(p.eco.s.bank, had + lent); assert.equal(p.last(key)[3], 'in'); assert.equal(p.eco.s.log.at(-1)[0], 'loan');
  p.c.write(key, 'and 50k more?'); p.go(12); assert.equal(p.eco.s.bank, had + lent, 'nothing more before it is paid back'); assert.ok(p.c.trust(key) <= trust);
  p.c.s.quiet = false; p.c.s.next = 1e9; p.go(REMIND + 60); assert.equal(p.c.s.owe[key][2], 1, 'one reminder'); p.go(2400); assert.equal(p.c.s.owe[key][2], NAGS, 'and no more than three'); const was = p.c.trust(key);
  assert.ok(p.c.repay(key)); assert.equal(p.eco.s.bank, had); assert.equal(p.c.owes(key), 0); assert.ok(p.c.trust(key) > was); assert.ok(!p.c.repay(key), 'only once'); assert.equal(p.eco.s.bank, had);
  const poor = phoneOf('komang', { bank: 20000, rp: 0 }); poor.c.s.owe[key] = [90000, 0, 0]; assert.ok(!poor.c.repay(key)); assert.equal(poor.eco.s.bank, 20000); assert.equal(poor.c.owes(key), 90000); assert.match(poor.told[0], /You need Rp 90\.000/);
});

test('the phone: a friend may ask as well; what one lends leaves the account and comes back', () => {
  const p = phoneOf('lea'), key = p.c.all()[1].key, had = p.eco.s.bank; p.c.get(key, 'asks you for', 'ask', 60000); assert.equal(p.c.open(key), 60000);
  p.c.write(key, 'yes'); assert.equal(p.eco.s.bank, had - 60000); assert.equal(p.c.lent(key), 60000); assert.equal(p.c.open(key), 0); assert.ok(!p.c.settle(key, true), 'once'); p.go(1000); assert.equal(p.eco.s.bank, had, 'it has come back'); assert.equal(p.c.lent(key), 0);
  p.c.get(key, 'asks you for', 'ask', 60000); const t = p.c.trust(key); p.c.settle(key, false); assert.equal(p.eco.s.bank, had); assert.ok(p.c.trust(key) < t && p.c.trust(key) > t - 5, 'a no is not the end of a friendship');
});

test('the phone: a call is answered, talked through and hung up; a missed one becomes a message', () => {
  const p = phoneOf('komang', {}, () => 0.9), key = p.c.all()[0].key; p.c.ring(key); assert.equal(p.c.call.state, 'rings'); assert.equal(p.c.ring(key), null, 'one call at a time'); p.go(6); assert.equal(p.c.call.state, 'talks'); assert.equal(p.c.call.lines.length, 1);
  p.c.tell('how', 'How are you?'); p.go(3); assert.equal(p.c.call.lines.length, 3); const had = p.eco.s.bank; p.c.tell('money', 'Could you lend me 50?', 50000); p.go(3); assert.ok(p.eco.s.bank > had); p.c.tell('bye', 'Bye'); p.go(6); assert.equal(p.c.call, null); assert.deepEqual(p.c.s.calls.map(c => c[1]), ['out']);
  p.c.incoming(key, 'Are you eating?'); p.go(16); assert.equal(p.c.call, null); assert.equal(p.c.s.calls.at(-1)[1], 'miss'); assert.equal(p.last(key)[1], 'Are you eating?'); p.c.incoming(key, 'Again'); p.c.accept(); assert.equal(p.c.call.state, 'talks'); p.c.hang(); assert.equal(p.c.call, null);
});

test('the phone: people write first, never in a fight nor when one does not want to be disturbed, and never the same thing twice in a row', () => {
  const p = phoneOf('jake'); p.go(5); assert.equal(Object.keys(p.c.s.log).length, 2, 'two messages were waiting'); assert.equal(p.c.unread, 2); p.go(1200); assert.equal(p.c.unread, 2, 'do not disturb'); p.c.s.quiet = false; p.story.scuffle = { now: {} }; p.go(600); assert.equal(p.c.unread, 2, 'in a fight'); p.story.scuffle = null;
  p.go(3000); assert.ok(p.c.unread >= 6, `${p.c.unread}`); assert.ok(Object.values(p.c.s.log).every(l => l.length <= THREAD)); const said = p.c.s.said; assert.equal(new Set(said).size, said.length);
  p.c.read(p.c.threads()[0].key); const left = p.c.unread; p.c.read(null); assert.ok(left < 6 + 20 && !p.c.s.fresh[p.c.threads()[0].key]);
});

test('the phone: what is kept of it is checked, and a life from before it starts with an empty one', async () => {
  const p = phoneOf('dian'); p.c.take('canggu.ayu', { name: 'Ayu', job: 'flower seller', local: true, town: 'Canggu' }); assert.ok(!p.c.take('canggu.ayu', { name: 'Ayu' })); const key = p.c.all()[0].key; p.c.write(key, 'lend me 20k'); p.go(10); p.c.show(key, 'p1');
  assert.deepEqual(lineOf(JSON.parse(JSON.stringify(p.c.s))), p.c.s); assert.deepEqual(lineOf(null), lineOf({})); assert.equal(lineOf().begun.length, 0);
  const odd = lineOf({ t: { 'kg.ibu': 9999, nope: 3, 'a.b': 'x' }, folk: { 'canggu.x': { name: '' }, '__proto__': 4 }, log: { 'kg.ibu': [[0, 'hi', 1], [1, 'x', 1, 'in', -5], 'z', [0, 'y', 2, 'hack', 1]] }, owe: { 'kg.ibu': [-4, 0, 0], 'kg.surya': [1e12, 1, 99] }, calls: [['kg.ibu', 'out', 1], 7], said: [4, 'a'] });
  assert.deepEqual(odd.t, { 'kg.ibu': 100 }); assert.deepEqual(odd.log['kg.ibu'], [[0, 'hi', 1]]); assert.deepEqual(odd.owe, { 'kg.surya': [5000000, 1, NAGS] }); assert.equal(odd.calls.length, 1); assert.deepEqual(odd.said, ['a']); assert.deepEqual(odd.folk, {});
  const { cityLife } = await import('../web/island/js/city.js'); assert.ok(!('phone' in cityLife({}))); assert.deepEqual(cityLife({ phone: p.c.s }).phone, p.c.s);
});

test('the phone: money sent or paid in never makes any, and the account never goes under', () => {
  const eco = new Economy(purse({ rp: 70000, bank: 100000 })); assert.ok(!eco.draw(200000, 'Surya')); assert.ok(eco.draw(40000, 'Surya', 'send', 'Sent')); assert.equal(eco.s.bank, 60000); assert.equal(eco.deposit(50000), 50000); assert.equal(eco.s.bank, 110000); assert.equal(eco.s.rp, 20000); assert.ok(!eco.deposit(90000) || eco.s.rp === 0); assert.ok(eco.s.rp >= 0 && eco.s.bank + eco.s.rp === 130000); for (const k of ['loan', 'repay', 'send', 'bank']) assert.ok(PAYMENTS.includes(k), k);
});

test('the phone: the Balinese calendar says the right day, and every application has a drawing of its own', async () => {
  const { APPS, DOCK, GRID, PAPERS, icon, paper, pawukon, timeOf } = await import('../web/island/js/handset-art.js'), on = (y, m, d) => pawukon(new Date(y, m - 1, d, 12));
  for (const [y, m, d, feast] of [[2026, 6, 17, 'Galungan'], [2026, 6, 27, 'Kuningan'], [2027, 1, 13, 'Galungan'], [2026, 4, 4, 'Saraswati']]) { const p = on(y, m, d); assert.equal(p.next[0], 0, `${feast} ${y}-${m}-${d}: ${p.next}`); assert.match(p.next[1], new RegExp(feast)); }
  const drawn = new Set(); for (const id of [...DOCK, ...GRID]) { assert.ok(APPS[id], id); const s = icon(id).replace(/id="[^"]*"|url\([^)]*\)/g, ''); assert.ok(s.length > 120 && !drawn.has(s), id); drawn.add(s); }
  for (const id of Object.keys(PAPERS)) for (const hour of ['dawn', 'day', 'golden', 'evening']) assert.ok(paper(id, hour, '#c9532f').length > 200); for (const hour of ['dawn', 'day', 'golden', 'evening']) assert.match(timeOf(hour, 4000), /^\d{1,2}:\d\d$/);
});

test('the game stands by itself: no way into another MetaCity, and its own app is asked for what only a telephone can do', async () => {
  const page = fs.readFileSync(new URL('../web/island/index.html', import.meta.url), 'utf8'), dir = new URL('../web/island/js/', import.meta.url);
  assert.ok(!page.includes('story-quit') && !/(href|src)="\.\.\//.test(page), 'the page leads out of its folder');
  for (const f of fs.readdirSync(dir)) assert.ok(!/['"`]\.\.\/(#|index)/.test(fs.readFileSync(new URL(f, dir), 'utf8')), f + ' leads out of the game');
  const { feels, hands, inApp } = await import('../web/island/js/shell.js'), { Haptics } = await import('../web/island/js/haptics.js');
  assert.ok(!inApp() && !feels('pay') && !hands('data:image/jpeg;base64,AA'), 'in a browser there is no app to ask');
  const told = []; globalThis.webkit = { messageHandlers: { app: { postMessage: m => told.push(m) } } };
  try {
    assert.ok(inApp() && new Haptics(() => false, {}).feel({ on: 'knock', hard: 0.5 }, 1000), 'felt through the app');
    assert.ok(!new Haptics(() => true, {}).feel({ on: 'knock' }, 1000), 'and not by whoever asked for calm');
    assert.ok(hands('data:image/jpeg;base64,AA') && !hands('https://example.com/a.jpg'), 'only a picture of the game');
    assert.deepEqual(told, [{ feel: 'knock', hard: 0.5 }, { picture: 'data:image/jpeg;base64,AA' }]);
  } finally { delete globalThis.webkit; }
  const swift = fs.readFileSync(new URL('../IslandStory/App/IslandView.swift', import.meta.url), 'utf8'), made = fs.readFileSync(new URL('../IslandStory/project.yml', import.meta.url), 'utf8');
  assert.ok(swift.includes('name: "app"') && made.includes('path: ../web/island') && !/Firebase|GoogleSignIn|path: \.\.\/web$/m.test(made), 'the app carries the game and nothing else');
});

// ------------------------------------------------------------------------------------------------ daring errands

test('the rules of a race, a leap and a watch: the other one never goes back, gets there in time, tires with one’s tries; the eyes see ahead, and less from afar', () => {
  const line = new Course([[0, 0], [30, 0], [30, 40]]); assert.equal(line.long, 70); assert.deepEqual([line.spot(0).x, line.spot(50).z, line.spot(999).z], [0, 20, 40]);
  assert.equal(line.done(1, 10, 0), 10); assert.equal(line.done(2, 30, 10), 40); assert.equal(line.done(1, -50, 0), 0); assert.equal(line.done(3, 0, 0), 70);
  let last = 0; for (let t = 0; t <= 40; t += 0.25) { const at = rival(t, 40); assert.ok(at >= last - 1e-9 && at <= 1, `at ${t} s: ${at}`); last = at; } assert.equal(rival(40, 40), 1);
  assert.ok(eased(40, 1) === 40 && eased(40, 3) > eased(40, 2) && eased(40, 50) <= 48);
  assert.deepEqual([20, 24, 30].map(t => medal(t, { gold: 20, time: 30 })), ['gold', 'silver', 'bronze']); assert.ok(daringPurse(100000, 'gold') > daringPurse(100000, 'silver') && daringPurse(100000, 'bronze') === 0);
  for (const drop of [1, 6, 14]) { const t = flight(drop); assert.ok(Math.abs(height(drop, t)) < 1e-9 && height(drop, 0) === drop && height(drop, t / 2) > 0, 'down to the water, not through it'); }
  const w = { x: 0, z: 0, yaw: 0, reach: 10 }; assert.ok(seen(w, 0, 0, -4) > seen(w, 0, 0, -9) && seen(w, 0, 0, -9) > 0); assert.equal(seen(w, 0, 0, 4), 0, 'not behind them'); assert.equal(seen(w, 0, 0, -12), 0); assert.ok(seen(w, 0, 0, 3, { running: true }) > 0.5, 'but one is heard'); assert.ok(seen(w, 0, 0, -6, { still: true }) < seen(w, 0, 0, -6));
  const turns = { ...w, swing: 1.2, pace: 1 }; assert.equal(seen(turns, Math.PI / 2, 0, -5), 0); assert.ok(seen(turns, 0, 0, -5) > 0);
  assert.deepEqual(records({ a: { best: 31.2, medal: 'gold', tries: 2 }, b: { best: 'x', medal: 'gold' }, c: { best: 12, medal: 'platinum' }, d: { best: 20, medal: 'silver' } }, new Set(['a', 'b', 'c'])), { a: { best: 31.2, medal: 'gold', tries: 2 } });
});

/// A street with nothing in it, and a story of one daring step followed by nothing.
function dared(s, more = {}) {
  const told = [], fauna = { list: [], can: () => true, spawn: ({ kind, at }) => ({ kind, x: at[0], z: at[1], home: at, r: 5, heading: 0, phase: 0 }) };
  const st = { now: 0, dt: 1 / 30, s: { x: 0, z: 0, quest: 'q', step: 0, done: [] }, speed: 0, heading: 0, running: false, cam: { yaw: 0 }, town: { id: 'T' }, quests: [{ id: 'q', pay: 50000, steps: [s] }], fauna, w: { ground: () => 0, solid: () => false, redraw() {} }, obstacles: { inside: () => false }, roam: { up: 0, water: 0, swims: false, depth: () => 0, rest() {} }, quest() { return this.quests.find(q => q.id === this.s.quest); }, advance() { this.s.step++; this.s.done.push('q'); this.s.quest = null; }, toast(t) { told.push(t); }, bazaar: { wage: v => told.push('+' + v) }, ...more };
  const d = new Dares(st, () => 0.5); return { st, d, told, go(seconds, each = () => {}) { for (let t = 0; t < seconds - 1e-9; t += 1 / 30) { st.now += 1000 / 30; each(); d.step(1 / 30); } } };
}

test('a race: one stands still for the drums, goes flag to flag, wins or loses, begins again, and may run it once more when it is done', () => {
  const s = { type: 'race', by: 'foot', course: [[0, 0], [20, 0], [40, 0], [40, 20]], time: 20, gold: 14, rival: 'Rai', text: 'x', won: 'Again.', lost: 'Slow.' }; assert.deepEqual(checkDare(s), []);
  const g = dared(s), { st, d } = g, run = v => () => { const r = d.run; if (r?.phase !== 'on') { st.speed = 0; return; } const [x, z] = s.course[r.gate], k = Math.hypot(x - st.s.x, z - st.s.z) || 1; st.speed = v; st.s.x += (x - st.s.x) / k * v / 30; st.s.z += (z - st.s.z) / k * v / 30; };
  g.go(1); assert.equal(d.run.phase, 'count'); assert.equal(d.actors().length, 1); assert.ok(d.props([0, 0, 0]).length >= 4, 'the flags stand before the drums');
  st.s.x = 12; g.go(0.1); assert.equal(d.run, null, 'too soon: it begins again'); st.s.x = 0;
  g.go(3.2); assert.equal(d.run.phase, 'on'); g.go(22, run(1)); assert.equal(d.run.phase, 'lost'); assert.ok(g.told.at(-1).includes('Slow.') && st.s.quest === 'q', 'lost, and nothing is over'); assert.equal(d.offer().id, 'dare:again');
  Object.assign(st.s, { x: 0, z: 0 }); st.speed = 0; g.go(3.3); assert.ok(d.run.time > s.time, 'the other one is a little tired too'); g.go(14, run(6)); assert.equal(st.s.quest, null); assert.equal(st.s.dares.q.medal, 'gold'); assert.ok(g.told.includes('+50000'));
  Object.assign(st.s, { x: 1, z: 0 }); g.go(0.1); const again = d.offer(); assert.match(again.label, /Race Rai again/); d.begin(again); g.go(3.3); assert.equal(d.run.phase, 'on'); g.go(14, run(5)); assert.ok(d.run === null && d.rerun === null && g.told.filter(t => t === '+50000').length === 1, 'the same medal is not paid twice');
  const wheels = dared({ ...s, by: 'ride' }); wheels.go(1); assert.ok(!wheels.d.run && /two wheels/.test(wheels.told[0])); wheels.st.drive = { riding: { m: { type: 'scooter', v: 0 } } }; wheels.go(3.5); assert.equal(wheels.d.run.phase, 'on'); assert.equal(wheels.d.rides().length, 1); assert.equal(wheels.d.actors()[0].state, 'ride'); const on = wheels.st.drive; wheels.st.drive = {}; wheels.go(5); assert.ok(wheels.d.run.phase === 'on' && /Get back on/.test(wheels.told.at(-1)), 'a fall is not the end of it'); wheels.st.drive = on; wheels.go(0.1); assert.equal(wheels.d.run.off, 0); wheels.st.drive = {}; wheels.go(13); assert.equal(wheels.d.run.phase, 'lost', 'one got off');
});

test('a chase: the hen keeps its distance, stays about, tires, and is caught by whoever keeps at it', () => {
  const s = { type: 'chase', at: { x: 10, z: 0, r: 12 }, text: 'x', found: 'Got it.' }; assert.deepEqual(checkDare(s), []);
  const g = dared(s), { st, d } = g; g.go(0.1); const a = d.hen; assert.ok(a && st.fauna.list.includes(a) && a.led);
  let farthest = 0, tired = false; g.go(40, () => { if (d.run === null) return; const dx = a.x - st.s.x, dz = a.z - st.s.z, k = Math.hypot(dx, dz) || 1; if (k > 1.4) { st.s.x += dx / k * 4.8 / 30; st.s.z += dz / k * 4.8 / 30; } farthest = Math.max(farthest, Math.hypot(a.x - 10, a.z)); if (a.tired > 0) tired = true; if (d.offer()) { d.begin(d.offer()); } });
  assert.ok(tired || a.slips > 0, 'it never tired'); assert.ok(farthest < 30, `it went ${farthest.toFixed(0)} m off`); assert.equal(st.s.quest, null, 'caught within forty seconds'); assert.ok(!st.fauna.list.includes(a));
});

test('a leap ends in the water, swimming; past a watch one is seen in front of them, and not behind', () => {
  const leap = { type: 'leap', from: { x: 0, z: 0 }, to: { x: 5, z: 0 }, text: 'x', found: 'Cold.' }; assert.deepEqual(checkDare(leap), []);
  const g = dared(leap, { w: { ground: x => (x < 1 ? 8 : 0), solid: () => false, redraw() {} } }), { st, d } = g; g.go(0.1); d.begin(d.offer()); assert.ok(d.held && d.body().state === 'wave'); let top = 0; g.go(1.6, () => { top = Math.max(top, d.run?.y || 0); if (d.held) assert.ok([...d.camera().eye, ...d.camera().target].every(Number.isFinite) && d.body().y > -2); }); assert.ok(top > 8, 'up before down'); g.go(2); assert.ok(!d.held && st.roam.swims && st.s.x === 5 && st.s.quest === null);
  Object.assign(st.s, { x: 0, z: 0, done: ['q'] }); st.roam.swims = false; const more = d.offer(); assert.equal(more.label, 'Jump again'); d.begin(more); let held = 0; g.go(3.5, () => { held += d.held; }); assert.ok(held > 30 && !d.held && !d.rerun && st.roam.swims && st.s.x === 5, 'once more, for the fun of it');
  const s = { type: 'sneak', from: { x: 0, z: 0 }, target: { x: 0, z: -20, r: 2 }, watch: [{ x: 0, z: -12, yaw: Math.PI, reach: 9 }], text: 'x', found: 'Got it.', caught: 'You there!' }; assert.deepEqual(checkDare(s), []);
  const shy = dared(s); shy.go(4); assert.ok(shy.d.run.seen === 0); let was = setTimeout; shy.d.again = function () { this.run = null; }; shy.st.s.z = -7; shy.go(2); assert.ok(shy.told.some(t => /You there/.test(t)), 'seen in front of them'); void was;
  Object.assign(shy.st.s, { x: 6, z: -14 }); shy.go(3); assert.ok(!(shy.d.run?.seen > 0), 'not from behind'); Object.assign(shy.st.s, { x: 0, z: -19 }); shy.go(0.2); assert.equal(shy.st.s.quest, null);
});

test('whoever one has raced asks for another go by message, if one has their number and the errand is over', () => {
  const s = { type: 'race', by: 'foot', course: [[7, 3], [27, 3], [47, 3], [47, 23]], time: 20, gold: 14, rival: 'Rai', text: 'x' }, { st, d } = dared(s), book = new Set();
  Object.assign(st.quests[0], { giver: 'rai', title: 'To the gate' }); st.bonds = { key: who => 't.' + who }; st.city = { handset: { contacts: { has: k => book.has(k) } } };
  st.s.done = ['q']; assert.equal(d.rematch(() => 0), null, 'no number, no message'); book.add('t.rai'); const [who, words, pin] = d.rematch(() => 0.99); assert.equal(who, 't.rai'); assert.match(words, /Rai/); assert.deepEqual(pin, [7, 3, 'To the gate']);
  st.s.dares = { q: { best: 15.5, medal: 'silver', tries: 1 } }; assert.match(d.rematch(() => 0)[1], /15\.5|15,5|luck/); st.s.done = []; assert.equal(d.rematch(() => 0), null, 'not while the errand is still to be done');
});

test('every daring errand of every town can be done: the flags close enough to see, the times within one’s legs, and nobody of put.in in it but to ask', () => {
  const quick = { foot: 4.8, ride: 13, swim: 2.1 }, kinds = new Set(); let n = 0;
  for (const [id, town] of Object.entries(TOWNS)) for (const q of town.quests) for (const s of q.steps.filter(x => DARES.includes(x.type))) {
    n++; kinds.add(s.type); const at = `${id}/${q.id}`, inside = ([x, z]) => x > town.area.minX - 60 && x < town.area.maxX + 60 && z > town.area.minZ - 60 && z < town.area.maxZ + 60;
    if (s.type === 'race') { const { long } = new Course(s.course), legs = s.course.slice(1).map((p, i) => Math.hypot(p[0] - s.course[i][0], p[1] - s.course[i][1])); assert.ok(s.course.every(inside), at + ': off the map'); assert.ok(Math.max(...legs) < 85 && Math.min(...legs) > WAYS[s.by].r, `${at}: ${legs.map(Math.round)}`); assert.ok(s.gold > long / quick[s.by] * 1.05, `${at}: gold in ${s.gold} s for ${long.toFixed(0)} m is beyond anybody`); assert.ok(s.time > s.gold * 1.15 && s.time < 200, `${at}: ${s.time} s`); assert.ok(!/arik|olin|oka|redo|noé|elsa|tomas|marijeanne|pakde|mangku/i.test(s.rival)); }
    if (s.type === 'leap') { const d = Math.hypot(s.to.x - s.from.x, s.to.z - s.from.z); assert.ok(d > 2 && d < 10 && inside([s.from.x, s.from.z]), at); }
    if (s.type === 'sneak') { const d = Math.hypot(s.target.x - s.from.x, s.target.z - s.from.z); assert.ok(d > 14 && d < 60 && s.watch.length >= 2, at); for (const w of s.watch) assert.ok(Math.hypot(w.x - s.from.x, w.z - s.from.z) > w.reach + 1, at + ': seen from the start'); }
  }
  assert.ok(n >= 14 && kinds.size === 4, `${n} of ${[...kinds]}`);
});

test('the page one lands on is for a browser and a first look: never in the app, on a link to a place, nor twice in a visit', async () => {
  const { wanted } = await import('../web/island/js/landing.js'), ask = (q, more) => wanted(new URLSearchParams(q), { app: false, played: false, ...more });
  assert.equal(ask(''), true); for (const q of ['town=Kuta', 'at=-8.6,115.1', 'skip=1']) assert.equal(ask(q), false, q); assert.equal(ask('', { app: true }), false); assert.equal(ask('', { played: true }), false);
  const config = JSON.parse(fs.readFileSync(inWeb('config.json'), 'utf8')); assert.deepEqual(Object.keys(config).sort(), ['analyticsUrl', 'buyUrl', 'contactEmail']); for (const v of Object.values(config)) assert.equal(typeof v, 'string');
});

test('what is counted: six things, in the browser only, and nothing of whoever plays', async () => {
  const kept = {}, was = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'); Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } } });
  try {
    const { track, counts, configure } = await import('../web/island/js/analytics.js'); configure({}); for (const n of ['landing', 'landing', 'first-quest', 'first-quest', 'something else']) track(n, { who: 'somebody' });
    assert.deepEqual(Object.entries(counts()).map(([k, v]) => [k, v.n]), [['landing', 2], ['first-quest', 1]]); assert.ok(!/somebody/.test(JSON.stringify(kept)));
  } finally { if (was) Object.defineProperty(globalThis, 'localStorage', was); else delete globalThis.localStorage; }
});

test('the trailer: three shots in eighteen seconds, a camera that glides from the first point to the last and never leaves the numbers', async () => {
  const { along, Studio } = await import('../web/island/js/studio.js'), show = JSON.parse(fs.readFileSync(inWeb('data', 'showcase.json'), 'utf8')), SHOTS = show.trailer.shots; assert.ok([show.demo, show.trailer.town, ...show.more].every(t => IDS.includes(t))); for (const [src] of [show.hero, ...show.pictures]) assert.ok(fs.existsSync(inWeb(src)), src); assert.equal(SHOTS.length, 3); assert.ok(SHOTS.reduce((a, s) => a + s.secs, 0) <= 20);
  for (const s of SHOTS) for (const points of [s.path, s.look]) { assert.deepEqual(along(points, 0), points[0]); assert.deepEqual(along(points, 1), points.at(-1)); let was = points[0]; for (let i = 1; i <= 60; i++) { const p = along(points, i / 60); assert.ok(p.every(Number.isFinite) && Math.hypot(p[0] - was[0], p[1] - was[1]) < 3, s.name); was = p; } }
  const st = { s: { x: 0, z: 0 }, w: { ground: () => 2 }, intent: () => ({ dx: 1, dz: 0, mag: 1, run: true }) }, d = new Studio(st); d.on = true; for (let i = 0; i < 600; i++) d.step(1 / 30); assert.ok(Math.abs(d.eye[0] - 40) < 0.01 && d.eye[1] >= 2.3, 'it stays near whoever holds it'); d.zoom(0.01); assert.equal(Math.round(d.pose().fov * 180 / Math.PI), 20);
});

test('the map of skins: a place for every point of the body, nothing believed where it is cut, and the two maps alike in size', () => {
  const at = f => fs.readFileSync(new URL('../web/island/assets/human/' + f, import.meta.url)), body = at('human.bin'), n = body.readUInt32LE(4), b = at('skin.bin'), seats = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  assert.equal(seats.length, n * 3);
  let cut = 0, whole = 0; for (let i = 0; i < n; i++) { const w = seats[i * 3 + 2]; if (!w) cut++; else if (w === 65535) whole++; }
  assert.ok(whole > n * 0.7 && cut > 200 && cut < n * 0.12, `${whole} whole, ${cut} cut of ${n}`);
  for (const who of ['man', 'woman']) { const w = at(`skin-${who}.webp`); assert.equal(w.toString('latin1', 8, 12), 'WEBP'); assert.equal(w.readUInt16LE(26) & 0x3fff, 1408); assert.ok(w.length < 160000); }
});

test('the small map is round: both sides of its canvas follow the screen', async () => {
  const src = fs.readFileSync(new URL('../web/island/js/minimap.js', import.meta.url), 'utf8'), { MiniMap } = await import('../web/island/js/minimap.js'), fit = Object.getOwnPropertyNames(MiniMap.prototype).find(n => /c\.height = size/.test(MiniMap.prototype[n].toString())); assert.ok(fit);
  assert.match(src, /c\.width !== size \|\| c\.height !== size/, 'a canvas nobody has sized is 300 by 150, and a map of 150 on a fine screen is 300 wide');
});

test('what happens to the body is seen: blood after a blow, a narrow and blurred picture when thirsty or about to drop, heavy lids when tired', async () => {
  const { Vision, lidsAt, sight } = await import('../web/island/js/vision.js'), well = { health: 100, water: 90, food: 90, tired: 10, winded: false }, eyes = (o, m) => sight({ ...well, ...o }, m);
  assert.deepEqual(eyes({}), { blood: 0, tunnel: 0, blur: 0, lids: 0, pale: 0, wet: 0 }, 'well, one sees well');
  for (const [o, more, ...ids] of [[{}, { hit: 1, blood: 0.8 }, 'blood', 'blur', 'tunnel'], [{ health: 10 }, {}, 'blood', 'tunnel', 'blur', 'pale'], [{ water: 4 }, {}, 'tunnel', 'blur'], [{ tired: 98 }, {}, 'lids', 'tunnel', 'blur'], [{ food: 2 }, {}, 'pale'], [{}, { dizzy: 1 }, 'tunnel', 'blur', 'lids', 'pale'], [{}, { wet: 1 }, 'wet'], [{ winded: true }, {}, 'tunnel']]) { const e = eyes(o, more); for (const id of Object.keys(e)) assert.equal(e[id] > 0.1, ids.includes(id), `${JSON.stringify(o)} ${JSON.stringify(more)} ${id} ${e[id]}`); for (const v of Object.values(e)) assert.ok(v >= 0 && v <= 1); }
  for (let w = 24; w > 3; w -= 3) assert.ok(eyes({ water: w - 3 }).tunnel >= eyes({ water: w }).tunnel, 'worse and worse');
  // the lids: never shut, never quick
  let fast = 0; for (let t = 0; t < 30; t += 1 / 60) { const a = lidsAt(1, t), b = lidsAt(1, t + 1 / 60); assert.ok(a >= 0 && a < 0.9); fast = Math.max(fast, Math.abs(a - b) * 60); } assert.ok(fast < 1.6, 'no flashing: ' + fast); assert.equal(lidsAt(1, 3, true), lidsAt(1, 8.9, true), 'still, for whoever wants it still');
  // a blow is seen and passes; what hunger takes little by little is no blow
  const st = { s: { body: { ...well } }, drunk: { calm: false }, roam: {}, body: { dizzy: 0 } }, V = new Vision(st); V.step(0.016); for (let i = 0; i < 300; i++) { st.s.body.health -= 0.01; V.step(0.016); } assert.equal(V.blood, 0); st.s.body.health -= 18; assert.ok(V.step(0.016)); assert.ok(V.blood > 0.5 && V.blur > 0.2); st.drunk.calm = true; assert.equal(V.blur, 0, 'fewer effects: nothing swims'); st.drunk.calm = false;
  for (let i = 0; i < 20 * 30; i++) V.step(1 / 30); assert.ok(V.blood === 0 && V.blur === 0 && !V.step(1 / 30), 'got over'); st.roam.swims = true; V.step(0.03); st.roam.swims = false; V.step(0.03); assert.ok(V.now.wet > 0.9, 'out of the water'); V.reset(); assert.equal(V.wet, 0);
});

test('what one is told stays on the phone, not on the screen', async () => {
  const { Notices, lasts } = await import('../web/island/js/notices.js'), st = { now: 0, body: { wants: [] } }, N = new Notices(st); let drawn = 0; N.changed = () => drawn++;
  assert.equal(lasts('Saved', 1200), 1200); for (const text of ['Ok', 'The sun is beating down on you: find some shade, or a drink, and sit for a while', 'x'.repeat(400)]) assert.ok(lasts(text, 60000) >= 1400 && lasts(text, 60000) <= 3200, 'read, and gone');
  N.add('one'); N.add('one'); N.add('two'); N.add(''); assert.deepEqual(N.list.map(n => n.text), ['two', 'one']); assert.equal(N.fresh, 2); for (let i = 0; i < 90; i++) N.add('n' + i); assert.equal(N.list.length, 40); assert.equal(N.list[0].text, 'n89'); N.read(); assert.equal(N.fresh, 0); N.clear(); assert.equal(N.list.length, 0); assert.ok(drawn > 90);
  st.body.wants = [{ id: 'food', level: 1, text: 'You’re hungry' }, { id: 'water', level: 2, text: 'Dehydrated' }]; assert.deepEqual(N.live.map(n => [n.id, n.go]), [['water', 'drink'], ['food', 'eat']]); assert.equal(N.level, 2);
  const { GRID } = await import('../web/island/js/handset-art.js'); assert.ok(GRID.includes('alerts') && GRID.includes('actions'));
});
