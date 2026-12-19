// Checks of the web viewer that need no browser: node --test tools/test_web.mjs
// (CI runs them on every pull request). What can only be seen in a picture is measured with measure_web.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseGLB } from '../web/js/glb.js';
import { BUDGETS, imageSize } from './prep_asset.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB = path.join(ROOT, 'web');
const read = file => fs.readFileSync(path.join(WEB, file), 'utf8');

/// The offline list, as the service worker builds it.
function shell() {
  const context = { self: { addEventListener() {} } };
  vm.runInNewContext(read('sw.js') + '\n;this.list = SHELL; this.version = VERSION;', context);
  return { list: [...context.list], version: context.version };
}

const models = () => fs.readdirSync(path.join(WEB, 'assets', 'models')).filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4)).sort();

test('every script parses', () => {
  for (const dir of ['web/js', 'web', 'tools'])
    for (const file of fs.readdirSync(path.join(ROOT, dir)))
      if (/\.m?js$/.test(file)) execFileSync(process.execPath, ['--check', path.join(ROOT, dir, file)], { stdio: 'pipe' });
});

test('everything on the offline list exists', () => {
  const missing = shell().list.filter(entry => entry !== './' && !fs.existsSync(path.join(WEB, entry)));
  assert.deepEqual(missing, []);
});

test('every model is on the offline list', () => {
  const listed = shell().list.filter(e => e.startsWith('assets/models/')).map(e => e.slice(14, -4)).sort();
  assert.deepEqual(listed, models());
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
    const kind = name.endsWith('_far') ? 'far' : /^(man|woman)(_|$)/.test(name) ? 'character' : 'prop';
    const triangles = json.meshes.flatMap(m => m.primitives).reduce((n, p) => n + json.accessors[p.indices].count / 3, 0);
    assert.ok(triangles <= BUDGETS[kind].triangles, `${name}: ${triangles} triangles`);
    assert.ok(file.length <= BUDGETS[kind].bytes, `${name}: ${file.length} bytes`);
    for (const image of json.images || []) {
      const view = json.bufferViews[image.bufferView];
      const [w, h] = imageSize(bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength));
      assert.ok(Math.max(w, h) <= BUDGETS[kind].texture, `${name}: texture ${w}x${h}`);
    }
  }
});
