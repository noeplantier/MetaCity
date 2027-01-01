// Checks of the web viewer that need no browser: node --test tools/test_web.mjs
// (CI runs them on every pull request). What can only be seen in a picture is measured with measure_web.mjs.
// The Island Story, in web/island/, has its own: test_island.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { paintSurfaces, painted, SIZE, LAYERS } from '../web/js/surfaces.js';
import { Renderer, forNight, GRADES, LIT, SKIES, unTone } from '../web/js/renderer.js';
import { KINDS } from '../web/js/traffic.js';
import { LOOKS, LUT, graded, luma, paintLook } from '../web/js/grade.js';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB = path.join(ROOT, 'web');
const read = file => fs.readFileSync(path.join(WEB, file), 'utf8');

/// The offline list, as the service worker builds it.
function shell() {
  const context = { self: { addEventListener() {} } };
  vm.runInNewContext(read('sw.js') + '\n;this.list = SHELL; this.version = VERSION;', context);
  return { list: [...context.list], version: context.version };
}

const lit = (evening, golden, low) => {
  const scene = { mood: { elevation: 40, azimuth: 200, sun: '#fff2d0', zenith: '#4a8ad8', horizon: '#c8dcea', bounce: '#8a8a70' },
    profile: { atmosphere: { depthDensity: 0.0003, hazeWarmth: 0.2 }, facade: { emissive: 0.1 } }, look: { atmo: [0, 1, 0, 0], depth: [0.0003, 0.008] }, low };
  Renderer.prototype.applyLighting.call({ scene, evening }, golden);
  return scene;
};

test('every script parses', () => {
  for (const dir of ['web/js', 'web', 'tools'])
    for (const file of fs.readdirSync(path.join(ROOT, dir)))
      if (/\.m?js$/.test(file)) execFileSync(process.execPath, ['--check', path.join(ROOT, dir, file)], { stdio: 'pipe' });
});

test('everything on the offline list exists', () => {
  const missing = shell().list.filter(entry => entry !== './' && !fs.existsSync(path.join(WEB, entry)));
  assert.deepEqual(missing, []);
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

test('by day the viewer is never painted', () => {
  assert.equal(painted({}), false);
  assert.equal(painted({ stylized: false, goldenHour: false, evening: false }), false);
  for (const on of ['stylized', 'goldenHour', 'evening']) assert.equal(painted({ [on]: true }), true, on);
});

test('the night changes nothing by day or by golden hour', () => {
  const renderer = read('js/renderer.js'), shaders = renderer;
  let apart = false, darkened = 0;
  for (const line of shaders.split('\n')) {                        // what only the night uses is left out by day
    if (/^#ifdef NIGHT/.test(line)) apart = true;
    else if (/^#(else|endif)/.test(line)) apart = false;
    else if (/NIGHT_AMBIENT|shine \+=|doors and shop|doors spill/.test(line)) {
      assert.ok(apart, `compiled by day too: ${line.trim()}`);
      if (/\*= mix\(vec3\(1\.0\), NIGHT_AMBIENT/.test(line)) darkened++;
    }
  }
  assert.equal(darkened, 4, 'walls, ground, trees and movers each dim the sky\'s light');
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
  assert.match(renderer, /const film = scene && \(this\.evening \|\| this\.goldenHour\) \? this\.filmBuffers\(\) : null;/);
  assert.match(renderer, /if \(film\) this\.develop\(film\);/);
  assert.deepEqual(Object.keys(GRADES).sort(), ['dawn', 'evening', 'golden']);
  assert.deepEqual([Object.keys(LOOKS).sort(), Object.keys(SKIES).sort()], [Object.keys(GRADES).sort(), Object.keys(GRADES).sort()], 'each sky with its colours and its finishing');
  assert.match(renderer, /this\.looks\[mood\] \|\|= this\.lookTexture\(mood\)/);
  assert.match(renderer, /c = texture\(uLook, /);                                   // the table is read, not only made
});

test('headlights are for what drives', () => {
  assert.deepEqual([...LIT].filter(kind => !KINDS.includes(kind)), []);
  for (const kind of ['person', 'walker', 'train', 'boat', 'lamp']) assert.ok(!LIT.has(kind), kind);
});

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

test('no shader reads the painted surfaces outside its switch', () => {
  let reads = 0;
  for (const file of ['js/renderer.js']) {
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
  assert.match(read('js/renderer.js'), /uniform1f\(p\.at\('uPaint'\), painted\(this\) \? 1 : 0\)/);
});

test('service worker enforces fresh cache cleanup and page reloads cleanly on update', () => {
  const sw = read('sw.js'), main = read('js/main.js');
  assert.match(sw, /skipWaiting\(\)/);
  assert.match(sw, /clients\.claim\(\)/);
  assert.match(sw, /keys\.filter\(key => key\.startsWith\('metacity-web-'\) && key !== VERSION\)\.map\(key => caches\.delete\(key\)\)/);
  assert.match(sw, /cache:\s*'reload'/);
  assert.match(main, /addEventListener\('controllerchange'/);
  assert.match(main, /location\.reload\(\)/);
});

/// Every address a script, a page or a style asks for by name, as written.
const asked = text => [...text.matchAll(/(?:\bfrom\s+|\bimport(?:Scripts)?\s*\(\s*|\bimport\s+|new (?:URL|Worker)\(\s*|(?:src|href)=|fetch\w*\(\s*|url\(\s*)['"`]([^'"`]+)['"`]/g)].map(m => m[1]);

test('the viewer and the Island Story share no file: each folder stands by itself', () => {
  const files = dir => fs.readdirSync(path.join(WEB, dir)).filter(f => /\.(js|html|css)$/.test(f)).map(f => path.posix.join(dir, f));
  const out = (from, target) => path.posix.normalize(path.posix.join(from.endsWith('.js') && !from.endsWith('sw.js') && !/\.\//.test(target) ? path.posix.dirname(path.posix.dirname(from)) : path.posix.dirname(from), target));
  for (const file of [...files('island'), ...files('island/js')]) for (const target of asked(read(file)).filter(t => !/^(https?:|data:|blob:|#|\$)/.test(t)))
    assert.ok(out(file, target).startsWith('island'), `${file} asks for ${target}, outside its folder`);
  for (const file of [...files('.'), ...files('js')]) for (const target of asked(read(file)).filter(t => /island\/./.test(t)))
    assert.fail(`${file} asks for ${target}, which is the game's`);
  assert.deepEqual(shell().list.filter(entry => entry.startsWith('island') || /cities|story|assets/.test(entry)), []);
});

test('Bali is a game of its own: the viewer has none of it, and an address that asked for it here leads to the game', () => {
  const index = JSON.parse(read('data/index.json')), towns = JSON.parse(read('island/data/index.json')).cities[0].districts.map(d => d.id);
  assert.ok(!index.cities.some(c => c.id === 'denpasar')); assert.equal(index.cities.flatMap(c => c.districts).length, 25);
  for (const town of towns) for (const end of ['.bin', '.json']) assert.ok(!fs.existsSync(path.join(WEB, 'data', town + end)), town + end);
  assert.ok(!/Bali|Island Story|story-go/.test(read('index.html') + read('app.css')), 'the page of the viewer speaks of it');
  const line = /const BALI = [^\n]+\nconst LEAVING = [^\n]+\nif \(LEAVING\) [^\n]+/.exec(read('js/main.js'))[0], goes = (search, hash, embed = false) => { let to = null; new Function('PARAMS', 'location', 'EMBED', line)(new URLSearchParams(search), { hash, replace: u => { to = u; } }, embed); return to; };
  assert.equal(goes('', '#denpasar/Canggu'), 'island/?town=Canggu'); assert.equal(goes('', '#denpasar'), 'island/'); assert.equal(goes('story=1', ''), 'island/'); assert.equal(goes('story=1&town=Sanur', ''), 'island/?town=Sanur');
  for (const hash of ['', '#tokyo/Shibuya', '#paris']) assert.equal(goes('', hash), null, hash); assert.equal(goes('', '#denpasar/Canggu', true), null, 'an embedded viewer stays where it is');
});

test('the two offline copies leave each other alone', () => {
  const [ours, its] = [read('sw.js'), read('island/sw.js')];
  assert.match(ours, /key\.startsWith\('metacity-web-'\)/); assert.match(its, /key\.startsWith\('island-'\)/);
  assert.match(ours, /new URL\('island\/', self\.registration\.scope\)/);
});

test('the grounds of the Island Story are made from maps of its own, not from the app\'s', () => {
  for (const { id } of JSON.parse(read('island/data/index.json')).cities[0].districts) { const map = path.join(WEB, '../tools/story_grounds', id + '.json'); assert.ok(JSON.parse(fs.readFileSync(map, 'utf8')).roads.length > 50, id); assert.ok(!fs.existsSync(path.join(WEB, '../MetaCity/Resources/Districts', id + '.json')), id); }
  assert.doesNotMatch(fs.readFileSync(path.join(WEB, '../tools/build_web_data.py'), 'utf8'), /denpasar/);
});
