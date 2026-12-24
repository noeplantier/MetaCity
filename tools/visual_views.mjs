#!/usr/bin/env node
// The eight views of the visual audit, by day, at golden hour and in the evening, on a phone and a desktop,
// with what each costs: frame time, draw calls, triangles and the memory asked of WebGL.
//
//   node tools/visual_views.mjs                          this checkout's web/, into /tmp
//   node tools/visual_views.mjs origin/main --out DIR    another build: a git ref or a folder
//   --sizes phone,desktop   --moods day,golden,evening   --views market,beach   --no-time
//
// Time only moves when the script says so, so two runs of one build draw the same picture. The heads-up
// display is hidden. Frame times are this computer's: compare builds with them, they say nothing of a phone.
// Needs Node 22 or later and Google Chrome.

import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME
  || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const SIZES = { phone: { width: 390, height: 844, scale: 3, mobile: true }, desktop: { width: 1440, height: 900, scale: 1, mobile: false } };

/// `story` views stand the player at (x, z) in Canggu; `district` views use the viewer's own camera.
export const VIEWS = [
  { id: 'market', label: 'Marché', story: { x: -697, z: 216, heading: 0, pitch: 0.24, dist: 8 } },
  { id: 'gate', label: 'Porte du temple', story: { x: -537, z: 30, heading: -0.3, pitch: 0.14, dist: 7 } },
  { id: 'beach', label: 'Plage', story: { x: -1076, z: 728, heading: -0.9, pitch: 0.2, dist: 9 } },
  { id: 'procession', label: 'Procession', story: { x: -532, z: 34, heading: -0.9, pitch: 0.1, dist: 6 } },
  { id: 'closeup', label: 'Personnage', story: { x: -697, z: 212, heading: 0, pitch: 0.08, dist: 3, camera: 3.0 } },
  { id: 'warung', label: 'Rue du warung', story: { x: -664, z: 170, heading: -1.5708, pitch: 0.14, dist: 6 } },
  // one view per quest step (Canggu), for the 3D audit
  { id: 'subak-s0-talk-wayan', label: 'Subak — parler Wayan', story: { x: -378.2, z: -107.4, heading: 3.742, pitch: 0.18, dist: 4.5 } },
  { id: 'subak-s1-goto', label: 'Subak — vanne', story: { x: -292.0, z: 97.5, heading: 0.000, pitch: 0.22, dist: 7.0 } },
  { id: 'subak-s2-return-wayan', label: 'Subak — retour Wayan', story: { x: -378.2, z: -107.4, heading: 3.742, pitch: 0.18, dist: 4.5 } },
  { id: 'warung-s0-talk-ayu', label: 'Warung — parler Ayu', story: { x: -667.5, z: 172.0, heading: 4.042, pitch: 0.18, dist: 4.5 } },
  { id: 'warung-s1-talk-putu', label: 'Warung — remettre Putu', story: { x: -498.9, z: 178.5, heading: 2.042, pitch: 0.18, dist: 4.5 } },
  { id: 'warung-s2-return-ayu', label: 'Warung — retour Ayu', story: { x: -667.5, z: 172.0, heading: 4.042, pitch: 0.18, dist: 4.5 } },
  { id: 'planche-s0-talk-made', label: 'Planche — parler Made', story: { x: -862.4, z: 787.9, heading: 0.842, pitch: 0.18, dist: 4.5 } },
  { id: 'planche-s1-goto', label: 'Planche — beach club', story: { x: -1066.0, z: 711.5, heading: 0.000, pitch: 0.22, dist: 7.0 } },
  { id: 'planche-s2-photo', label: 'Planche — photo sunset', story: { x: -1066.0, z: 711.5, heading: 0.000, pitch: 0.22, dist: 7.0 } },
  { id: 'canang-s0-talk-ketut', label: 'Canang — parler Ketut', story: { x: -544.4, z: 21.1, heading: 5.342, pitch: 0.18, dist: 4.5 } },
  { id: 'canang-s1-goto', label: 'Canang — porte fendue', story: { x: -540.0, z: 25.5, heading: 0.000, pitch: 0.22, dist: 7.0 } },
  { id: 'canang-s2-return-ketut', label: 'Canang — retour Ketut', story: { x: -544.4, z: 21.1, heading: 5.342, pitch: 0.18, dist: 4.5 } },
  { id: 'procession-s0-talk-luh', label: 'Procession — parler Luh', story: { x: -526.5, z: 36.0, heading: 2.242, pitch: 0.18, dist: 4.5 } },
  { id: 'procession-s1-goto', label: 'Procession — côté allée', story: { x: -546.0, z: 35.5, heading: 0.000, pitch: 0.22, dist: 7.0 } },
  { id: 'procession-s2-return-luh', label: 'Procession — retour Luh', story: { x: -526.5, z: 36.0, heading: 2.242, pitch: 0.18, dist: 4.5 } },
  { id: 'marche-s0-talk-nengah', label: 'Marché — parler Nengah', story: { x: -700.0, z: 202.2, heading: 3.142, pitch: 0.18, dist: 4.5 } },
  { id: 'marche-s1-talk-ayu', label: 'Marché — porter Ayu', story: { x: -667.5, z: 172.0, heading: 4.042, pitch: 0.18, dist: 4.5 } },
  { id: 'marche-s2-return-nengah', label: 'Marché — retour Nengah', story: { x: -700.0, z: 202.2, heading: 3.142, pitch: 0.18, dist: 4.5 } },
  { id: 'filet-s0-talk-gede', label: 'Filet — parler Gede', story: { x: -1065.2, z: 714.0, heading: 1.572, pitch: 0.18, dist: 4.5 } },
  { id: 'filet-s1-goto', label: 'Filet — jukung', story: { x: -1072.0, z: 715.5, heading: 0.000, pitch: 0.22, dist: 7.0 } },
  { id: 'filet-s2-return-gede', label: 'Filet — retour Gede', story: { x: -1065.2, z: 714.0, heading: 1.572, pitch: 0.18, dist: 4.5 } },
  { id: 'manhattan', label: 'Rue de Manhattan', district: 'newyork/MidtownManhattan', mode: 'street' },
  { id: 'aerial', label: 'Vue aérienne', district: 'denpasar/Canggu', mode: 'overview' },
];

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string' }, sizes: { type: 'string', default: 'phone,desktop' }, moods: { type: 'string', default: 'day,golden,evening' },
    views: { type: 'string' }, 'no-time': { type: 'boolean' },
  },
});

// ------------------------------------------------------------------------------- inside the page

/// Runs before the page's own scripts: a clock of our own, and a count of what is asked of WebGL.
function hook() {
  try { localStorage.clear(); localStorage.setItem('mc-hint', '1'); } catch { /* the blank page between two loads */ }
  const real = performance.now.bind(performance), queue = [];
  let time = 0;
  performance.now = () => time;
  window.requestAnimationFrame = callback => queue.push(callback);
  const sizes = new Map(), bound = {};
  let unit = 0;
  window.__measure = {
    now: real,
    frames(n) { for (let i = 0; i < n; i++) { time += 16; for (const callback of queue.splice(0)) callback(time); } },
    bytes() { let sum = 0; for (const parts of sizes.values()) for (const size of parts.values()) sum += size; return sum; },
  };
  const gl = WebGL2RenderingContext.prototype;
  const wrap = (name, after) => {
    const original = gl[name];
    gl[name] = function (...args) { const out = original.apply(this, args); after.call(this, ...args); return out; };
  };
  const keep = (object, part, size) => { if (!object) return; if (!sizes.has(object)) sizes.set(object, new Map()); sizes.get(object).set(part, size); };
  const PIXEL = { [gl.R8]: 1, [gl.RG8]: 2, [gl.RGB8]: 4, [gl.RGBA8]: 4, [gl.RGBA]: 4, [gl.RGB]: 4, [gl.RGBA16F]: 8, [gl.R16F]: 2, [gl.R32F]: 4,
                  [gl.DEPTH_COMPONENT16]: 2, [gl.DEPTH_COMPONENT24]: 4, [gl.DEPTH_COMPONENT32F]: 4, [gl.DEPTH24_STENCIL8]: 4, [gl.LUMINANCE]: 1, [gl.ALPHA]: 1 };
  const bpp = format => PIXEL[format] || 4;
  wrap('activeTexture', t => { unit = t; });
  wrap('bindBuffer', (target, b) => { bound['b' + target] = b; });
  wrap('bindTexture', (target, t) => { bound['t' + unit + ':' + target] = t; });
  wrap('bindRenderbuffer', (target, r) => { bound.r = r; });
  wrap('bufferData', (target, data) => keep(bound['b' + target], 0, typeof data === 'number' ? data : data?.byteLength || 0));
  const texture = target => bound['t' + unit + ':' + (target >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && target <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z ? gl.TEXTURE_CUBE_MAP : target)];
  wrap('texImage2D', (target, level, format, ...rest) => {
    const [w, h] = rest.length >= 6 ? [rest[0], rest[1]] : [rest[2]?.width || 0, rest[2]?.height || 0];
    keep(texture(target), target + ':' + level, w * h * bpp(format));
  });
  wrap('texImage3D', (target, level, format, w, h, d) => keep(texture(target), target + ':' + level, w * h * d * bpp(format)));
  wrap('texStorage2D', (target, levels, format, w, h) => {
    let size = 0;
    for (let l = 0; l < levels; l++) size += Math.max(1, w >> l) * Math.max(1, h >> l) * bpp(format);
    keep(texture(target), 'storage', size);
  });
  wrap('generateMipmap', target => {
    const parts = sizes.get(texture(target));
    if (parts) parts.set('mips', [...parts].reduce((n, [k, v]) => n + (k === 'mips' ? 0 : v), 0) / 3);
  });
  wrap('renderbufferStorage', (target, format, w, h) => keep(bound.r, 0, w * h * bpp(format)));
  wrap('renderbufferStorageMultisample', (target, samples, format, w, h) => keep(bound.r, 0, w * h * bpp(format) * Math.max(1, samples)));
  for (const name of ['deleteBuffer', 'deleteTexture', 'deleteRenderbuffer']) wrap(name, object => sizes.delete(object));
}

const HIDE = `header, #modes, nav, .hud, #story-hud, #story-side, #story-act, #story-talk, #story-toast, #story-restore, .stick, #card, #sheet,
  #compass, #install, #debug-hud, #story-go, #rise, .toast { visibility: hidden !important }`;

// ------------------------------------------------------------------------------------ the script

const TYPES = { '.js': 'text/javascript', '.json': 'application/json', '.html': 'text/html', '.css': 'text/css',
                '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

function serve(root) {
  const server = http.createServer((request, response) => {
    let file = path.join(root, path.normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)));
    if (file.endsWith(path.sep)) file += 'index.html';
    let body = null;
    try { body = readFileSync(file); } catch { /* 404 */ }
    // two lines of our own, in the served copy only: the views have to reach the story and the renderer
    if (body && file.endsWith(path.join('js', 'main.js'))) body = body.toString().replace('const storyWorld = {', 'window.__renderer = () => renderer; const storyWorld = {');
    if (body && file.endsWith(path.join('js', 'story.js'))) body = body.toString().replace('this.w = world;', 'this.w = world; window.__story = this;');
    response.writeHead(body ? 200 : 404, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    response.end(body || '');
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

/// A build is a folder holding the viewer, or a git ref whose web/ is taken out.
function folder(what, temporary) {
  if (existsSync(path.join(what, 'index.html'))) return path.resolve(what);
  const into = mkdtempSync(path.join(temporary, 'ref-'));
  execFileSync('git', ['-C', REPO, 'archive', '-o', path.join(into, 'web.tar'), what, 'web']);
  execFileSync('tar', ['-xf', path.join(into, 'web.tar'), '-C', into]);
  return path.join(into, 'web');
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function startChrome(profile) {
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run',
    '--no-default-browser-check', '--ignore-gpu-blocklist', '--hide-scrollbars', '--enable-precise-memory-info',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 200; i++) {
    await sleep(100);
    try {
      const port = readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0];
      const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page');
      if (page) return { chrome, socket: page.webSocketDebuggerUrl };
    } catch { /* not yet */ }
  }
  chrome.kill();
  throw new Error('Chrome did not answer. Set CHROME to its path.');
}

async function connect(address, onError) {
  const socket = new WebSocket(address);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const waiting = new Map();
  let id = 0;
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') onError(message.params.exceptionDetails.exception?.description?.split('\n')[0]);
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') onError(message.params.args.map(a => a.value ?? a.description).join(' '));
    waiting.get(message.id)?.(message);
    waiting.delete(message.id);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const n = ++id, timer = setTimeout(() => reject(new Error(method + ' took more than 3 minutes')), 180000);
    waiting.set(n, message => { clearTimeout(timer); if (message.error) reject(new Error(message.error.message)); else resolve(message.result); });
    socket.send(JSON.stringify({ id: n, method, params }));
  });
  const run = async expression => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
    return result.result.value;
  };
  return { send, run, close: () => socket.close() };
}

const temporary = mkdtempSync(path.join(os.tmpdir(), 'metacity-views-'));
const out = path.resolve(options.out || path.join(os.tmpdir(), 'metacity-views'));
const errors = [], rows = [];
const views = VIEWS.filter(v => !options.views || options.views.split(',').includes(v.id));
const moods = options.moods.split(',');
let browser = null, chrome = null, server = null;
try {
  server = await serve(folder(positionals[0] || path.join(REPO, 'web'), temporary));
  const address = `http://127.0.0.1:${server.address().port}/`;
  mkdirSync(out, { recursive: true });
  const started = await startChrome(path.join(temporary, 'chrome'));
  chrome = started.chrome;
  browser = await connect(started.socket, message => errors.push(message));
  await browser.send('Runtime.enable');
  await browser.send('Page.enable');
  await browser.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${hook})();` });

  const until = async (expression, what) => {
    for (let i = 0; i < 600; i++) {
      await sleep(100);
      if (await browser.run(`window.__measure?.frames(1), ${expression}`).catch(() => false)) return;
    }
    throw new Error(what + ' did not start');
  };
  const load = async url => { await browser.send('Page.navigate', { url: 'about:blank' }); await browser.send('Page.navigate', { url }); };

  for (const sizeName of options.sizes.split(',')) {
    const size = SIZES[sizeName];
    await browser.send('Emulation.setUserAgentOverride', { userAgent: size.mobile ? PHONE : 'Mozilla/5.0 (Macintosh) Chrome' });
    await browser.send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height, deviceScaleFactor: size.scale, mobile: size.mobile });
    await browser.send('Emulation.setTouchEmulationEnabled', { enabled: size.mobile, maxTouchPoints: size.mobile ? 5 : 1 });
    let loaded = '';
    for (const view of views) {
      const page = view.story ? '?story=1' : '#' + view.district;
      for (const mood of moods) {
        // a fresh page for each story view and mood: the people and the animals then stand where they stood
        if (view.story || loaded !== page) {
          await load(address + page);
          if (view.story) await until('!!window.__story?.stage?.ready', 'the story');
          else await until(`!!window.metacity?.state.district`, view.district);
          await browser.run(`(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(HIDE)}; document.head.append(s); })()`);
          await browser.run('window.__measure.frames(200)');
          loaded = view.story ? '' : page;
        }
        if (view.story) {
          const at = view.story;
          await browser.run(`(() => { const S = __story; S.mood = '${mood}'; S.paintSky(); S.s.x = ${at.x}; S.s.z = ${at.z}; S.heading = ${at.heading};
            S.cam.yaw = ${at.camera ?? at.heading}; S.cam.pitch = ${at.pitch}; S.cam.dist = ${at.dist}; S.follow();
            if (!S.watched) { const paint = S.paint.bind(S); S.paint = (m, eye) => { S.watched = m; S.watchedFrom = eye; paint(m, eye); }; }
            metacity.redraw(); })()`);
        } else {
          await browser.run(`metacity.setMode('${view.mode}'); metacity.setAmbiance('${mood}'); metacity.redraw()`);
        }
        await browser.run('window.__measure.frames(90)');
        await browser.send('HeapProfiler.collectGarbage');        // or the JavaScript heap is mostly luck
        const numbers = await browser.run(`(() => {
          const r = __renderer(), gl = r.gl, pixel = new Uint8Array(4), frames = [];
          if (${!options['no-time']}) for (let i = -10; i < 40; i++) {
            const start = __measure.now();
            metacity.redraw(); __measure.frames(1);
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
            if (i >= 0) frames.push(__measure.now() - start);
          }
          metacity.redraw(); __measure.frames(1);
          return { ms: frames.length ? frames.sort((a, b) => a - b)[20] : null, draws: r.stats.draws, ktris: Math.round(r.stats.tris / 1000),
                   // the story's own things and animals drawn in the picture within 60 m (not its people or floors)
                   props: (() => {
                     const S = window.__story, m = S?.watched;
                     if (!m || !S.stage?.ready) return null;
                     const seen = (x, y, z) => {
                       const q = m[3] * x + m[7] * y + m[11] * z + m[15];
                       return q > 0 && Math.hypot(x - S.s.x, z - S.s.z) < 60
                         && Math.abs((m[0] * x + m[4] * y + m[8] * z + m[12]) / q) <= 1 && Math.abs((m[1] * x + m[5] * y + m[9] * z + m[13]) / q) <= 1;
                     };
                     let count = S.fauna.items(true).filter(a => seen(a.x, a.y + 0.3, a.z)).length;
                     for (const [name, model] of S.stage.layer.models) {
                       if (/^(man|woman|paving|sprout|udeng|hat|cap|flower)/.test(name)) continue;
                       // as the build itself decides what to draw; older builds went by the middle of a model's copies
                       const layer = S.stage.layer, eye = S.watchedFrom;
                       if (layer.shown ? !layer.shown(model, eye) : model.fixed && Math.hypot(model.at[0] - eye[0], model.at[1] - eye[2]) > model.reach) continue;
                       for (let i = 0; i < model.used * 21; i += 21) if (seen(model.list[i], model.list[i + 1] + 0.5, model.list[i + 2])) count++;
                     }
                     return count;
                   })(),
                   glMB: +(__measure.bytes() / 1048576).toFixed(1), heapMB: +((performance.memory?.usedJSHeapSize || 0) / 1048576).toFixed(1),
                   canvas: gl.drawingBufferWidth + 'x' + gl.drawingBufferHeight, error: gl.getError() };
        })()`);
        const file = `${view.id}-${mood}-${sizeName}.png`;
        const shot = await browser.send('Page.captureScreenshot', { format: 'png' });
        writeFileSync(path.join(out, file), Buffer.from(shot.data, 'base64'));
        rows.push({ view: view.id, label: view.label, mood, size: sizeName, ...numbers, file });
        process.stderr.write(`${sizeName} ${view.id} ${mood}\n`);
      }
    }
  }
  const gpu = await browser.run(`(() => { const gl = document.createElement('canvas').getContext('webgl2');
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); })()`);
  writeFileSync(path.join(out, 'results.json'), JSON.stringify({ gpu, load: os.loadavg()[0], errors, rows }, null, 1));
  console.table(rows.map(({ label, file, error, ...r }) => ({ ...r, ms: r.ms === null ? '-' : +r.ms.toFixed(1), glError: error })));
  console.log(`${gpu}\nCaptures and results.json: ${out}`);
  if (errors.length) { console.log('Page errors:\n  ' + [...new Set(errors)].join('\n  ')); process.exitCode = 1; }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  browser?.close();
  chrome?.kill();
  server?.close();
  await sleep(600);
  rmSync(temporary, { recursive: true, force: true });
}
