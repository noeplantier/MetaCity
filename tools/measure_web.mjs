#!/usr/bin/env node
// Captures and counts the web viewer from the same cameras, to compare before and after a change.
//
//   node tools/measure_web.mjs                        this checkout's web/
//   node tools/measure_web.mjs origin/main web        before and after: a git ref, a folder or a URL,
//                                                     each optionally named as in before=origin/main
//   --district paris/Montmartre   only that district (repeatable)
//   --all                         every district in data/index.json
//   --q 2                         backing pixels per CSS pixel (default 3, what an iPhone draws)
//   --no-time                     captures and counts only
//   --out DIR                     where the captures and results.json go
//
// It runs the page in headless Chrome set up as a 3x iPhone. Time only moves when the script says
// so, so two runs of one build draw the same pixels. "changed %" is against the first build, from
// the same camera. Frame times come from this computer's GPU and move with whatever else it is
// doing: use them to compare builds on a quiet machine, not to say what a phone does.
// Needs Node 22 or later and Google Chrome (set CHROME to its path if it is not found).

import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DISTRICTS = ['tokyo/Shibuya', 'paris/LaDefense', 'newyork/MidtownManhattan', 'london/CityOfLondon', 'denpasar/Canggu'];
const CHROME = process.env.CHROME
  || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    district: { type: 'string', multiple: true }, all: { type: 'boolean' }, q: { type: 'string', default: '3' },
    'no-time': { type: 'boolean' }, out: { type: 'string' }, help: { type: 'boolean', short: 'h' },
  },
});
if (options.help) {
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n\n')[0].replace(/^#!.*\n|^\/\/ ?/gm, ''));
  process.exit(0);
}

// ------------------------------------------------------------------------------- inside the page

/// Runs before the page's own scripts.
function hook() {
  // Frames are drawn only when asked for, on a clock of our own: the animation is the same on every
  // run, and the frame budget never lowers the quality.
  const real = performance.now.bind(performance), queue = [];
  let time = 0;
  performance.now = () => time;
  window.requestAnimationFrame = callback => queue.push(callback);
  const measure = window.__measure = {
    now: real,
    count: null,
    frames(n) {
      for (let i = 0; i < n; i++) {
        time += 16;
        for (const callback of queue.splice(0)) callback(time);
      }
    },
  };
  // what each pass draws: to the screen, or off it (the shadow maps)
  let offscreen = false;
  const gl = WebGL2RenderingContext.prototype;
  const wrap = (name, before) => {
    const original = gl[name];
    gl[name] = function (...args) { before(...args); return original.apply(this, args); };
  };
  const add = (mode, vertices, instances = 1) => {
    const pass = measure.count?.[offscreen ? 'shadow' : 'main'];
    if (!pass) return;
    pass.draws++;
    pass.tris += (mode === 4 ? vertices / 3 : mode > 4 ? vertices - 2 : 0) * instances;
  };
  wrap('bindFramebuffer', (target, framebuffer) => { offscreen = framebuffer !== null; });
  wrap('drawArrays', (mode, first, count) => add(mode, count));
  wrap('drawElements', (mode, count) => add(mode, count));
  wrap('drawArraysInstanced', (mode, first, count, instances) => add(mode, count, instances));
  wrap('drawElementsInstanced', (mode, count, type, offset, instances) => add(mode, count, instances));
}

/// One view of one district. `camera` and `reference` come from the first build, when there is one.
async function view({ district, kind, camera, reference, timed }) {
  const measure = window.__measure, canvas = document.querySelector('canvas'), gl = canvas.getContext('webgl2');
  await metacity.open(district);
  measure.frames(180);                                   // the fly-in lasts 2.6 s
  if (kind === 'street') { metacity.setMode('street'); measure.frames(60); }
  const seen = camera || metacity.state[kind === 'street' ? 'street' : 'orbit'];
  const away = { ...seen, x: seen.x + (kind === 'street' ? 60 : 150) };   // far enough to redraw the sharp shadows
  const aim = to => (kind === 'street' ? metacity.walk(to) : metacity.look(to));

  aim(away); metacity.advance(0);
  aim(seen);
  const count = measure.count = { main: { draws: 0, tris: 0 }, shadow: { draws: 0, tris: 0 } };
  metacity.advance(0);
  measure.count = null;
  const png = canvas.toDataURL('image/png');             // in the same task as the drawing

  let still = null, moving = null;
  if (timed) {
    const pixel = new Uint8Array(4);
    const time = positions => {
      const frames = [];                                 // their median: one hiccup does not count
      for (let i = -10; i < 60; i++) {
        if (positions) aim(positions[(i + 10) % 2]);     // left out of the time: only drawing counts
        const start = measure.now();
        metacity.advance(0);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);   // waits for the GPU
        if (i >= 0) frames.push(measure.now() - start);
      }
      return frames.sort((a, b) => a - b)[30];
    };
    still = time(null);
    moving = time([away, seen]);
  }

  const pixels = async url => {
    const bytes = Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, image.width, image.height).data;
  };
  const now = await pixels(png), before = reference ? await pixels(reference) : null;
  let light = 0, dark = 0, changed = 0;
  for (let i = 0; i < now.length; i += 4) {
    const luma = 0.2126 * now[i] + 0.7152 * now[i + 1] + 0.0722 * now[i + 2];
    light += luma;
    if (luma < 60) dark++;
    if (before && [0, 1, 2].some(c => Math.abs(now[i + c] - before[i + c]) > 2)) changed++;
  }
  // Nothing drawn (the picture is opaque otherwise): the browser dropped the 3D context.
  if (gl.isContextLost() || now[3] === 0) return { lost: true };
  const total = now.length / 4;
  return {
    camera: seen, png, count, still, moving, size: `${canvas.width}×${canvas.height}`,
    brightness: light / total, dark: (100 * dark) / total,
    changed: !before ? null : before.length !== now.length ? 100 : (100 * changed) / total,
  };
}

// ------------------------------------------------------------------------------------ the script

const TYPES = { '.js': 'text/javascript', '.json': 'application/json', '.html': 'text/html', '.css': 'text/css',
                '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

function serve(root) {
  const server = http.createServer((request, response) => {
    let file = path.join(root, path.normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)));
    if (file.endsWith(path.sep)) file += 'index.html';
    let body = null;
    try { body = readFileSync(file); } catch {}
    response.writeHead(body ? 200 : 404, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    response.end(body || '');
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

/// A build is a URL, a folder holding the viewer, or a git ref whose web/ is taken out.
function source(spec, temporary) {
  const named = /^([\w.-]+)=(.+)$/.exec(spec);
  const [label, what] = named ? [named[1], named[2]] : [spec, spec];
  if (/^https?:/.test(what)) return { label, url: what };
  if (existsSync(path.join(what, 'index.html'))) return { label, folder: path.resolve(what) };
  const into = mkdtempSync(path.join(temporary, 'ref-'));
  execFileSync('git', ['-C', REPO, 'archive', '-o', path.join(into, 'web.tar'), what, 'web']);
  execFileSync('tar', ['-xf', path.join(into, 'web.tar'), '-C', into]);
  return { label, folder: path.join(into, 'web') };
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function startChrome(profile) {
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run',
    '--no-default-browser-check', '--ignore-gpu-blocklist', '--hide-scrollbars',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), 'about:blank'], { stdio: 'ignore' });
  let failed = null;
  chrome.on('error', error => { failed = error; });
  for (let i = 0; i < 200; i++) {
    await sleep(100);
    if (failed) throw new Error(`Chrome did not start (${failed.message}). Set CHROME to its path.`);
    try {
      const port = readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0];
      const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page');
      if (page) return { chrome, socket: page.webSocketDebuggerUrl };
    } catch {}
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
    waiting.get(message.id)?.(message);
    waiting.delete(message.id);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const n = ++id, timer = setTimeout(() => reject(new Error(method + ' took more than 3 minutes')), 180000);
    waiting.set(n, message => {
      clearTimeout(timer);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    });
    socket.send(JSON.stringify({ id: n, method, params }));
  });
  const run = async expression => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
    return result.result.value;
  };
  return { send, run, close: () => socket.close() };
}

const temporary = mkdtempSync(path.join(os.tmpdir(), 'metacity-measure-'));
const out = path.resolve(options.out || path.join(os.tmpdir(), 'metacity-captures'));
const servers = [], errors = [], rows = [], first = new Map();
let browser = null, chrome = null;
try {
  const builds = (positionals.length ? positionals : [`web=${path.join(REPO, 'web')}`]).map(spec => source(spec, temporary));
  mkdirSync(out, { recursive: true });
  const started = await startChrome(path.join(temporary, 'chrome'));
  chrome = started.chrome;
  let current = '';
  browser = await connect(started.socket, message => errors.push(`${current}: ${message}`));
  await browser.send('Runtime.enable');
  await browser.send('Page.enable');
  await browser.send('Emulation.setUserAgentOverride', { userAgent: PHONE });
  await browser.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
  await browser.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await browser.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${hook})();` });

  /// The viewer of one build, freshly loaded on one district.
  const load = async (build, district) => {
    const url = new URL(build.address);
    url.searchParams.set('q', options.q);
    url.hash = district || '';
    await browser.send('Page.navigate', { url: 'about:blank' });     // so that only the hash changing still reloads
    await browser.send('Page.navigate', { url: url.href });
    for (let i = 0; i < 400; i++) {
      await sleep(150);
      if (await browser.run('!!window.metacity?.state.district').catch(() => false)) return;
    }
    throw new Error(`${build.label}: the viewer did not start`);
  };

  for (const build of builds) {
    build.address = build.url;
    if (!build.address) {
      const server = await serve(build.folder);
      servers.push(server);
      build.address = `http://127.0.0.1:${server.address().port}/`;
    }
  }
  const listing = `fetch('data/index.json').then(r => r.json()).then(d => d.cities.flatMap(c => c.districts.map(x => c.id + '/' + x.id)))`;
  let districts = options.district;
  for (const build of builds) {
    current = build.label;
    await load(build);
    const known = await browser.run(listing);
    districts ||= options.all ? known : DISTRICTS;
    const missing = districts.find(district => !known.includes(district));
    if (missing) throw new Error(`${build.label} has no district ${missing}. It has: ${known.join(', ')}`);
  }

  // District by district, so that the builds compared are timed close to each other.
  for (const district of districts) {
    for (const build of builds) {
      // Each district gets its own page, so that what ran before does not count. A lost 3D context
      // spoils what follows it: load again.
      for (let attempt = 1, done = false; !done; attempt++) {
        current = `${build.label}, ${district}`;
        process.stderr.write(current + '\n');
        await load(build, district);
        const results = [];
        for (const kind of ['overview', 'street']) {
          const before = first.get(`${district} ${kind}`);
          current = `${build.label}, ${district} ${kind}`;
          const result = await browser.run(`(${view})(${JSON.stringify({ district, kind, camera: before?.camera, reference: before?.png, timed: !options['no-time'] })})`);
          if (result.lost) break;
          results.push([kind, result]);
        }
        done = results.length === 2;
        if (!done) {
          if (attempt === 3) throw new Error(`${current}: nothing was drawn, three times`);
          process.stderr.write('  the 3D context was lost, loading again\n');
          continue;
        }
        for (const [kind, result] of results) {
          const name = `${district} ${kind}`;
          const file = `${district.replace('/', '-')}-${kind}-${build.label.replace(/[^\w.-]+/g, '_')}.png`;
          writeFileSync(path.join(out, file), Buffer.from(result.png.split(',')[1], 'base64'));
          if (!first.has(name)) first.set(name, result);
          const { png, ...numbers } = result;
          rows.push({ view: name, build: build.label, capture: file, ...numbers });
        }
      }
    }
  }

  const gpu = await browser.run(`(() => { const gl = document.createElement('canvas').getContext('webgl2');
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); })()`);
  writeFileSync(path.join(out, 'results.json'), JSON.stringify({ gpu, q: options.q, errors, rows }, null, 1));
  const one = x => (x === null ? '-' : Math.round(x * 10) / 10);
  rows.sort((a, b) => [...first.keys()].indexOf(a.view) - [...first.keys()].indexOf(b.view));   // one view's builds together
  console.table(rows.map(r => ({
    view: r.view, build: r.build, 'k tris': Math.round(r.count.main.tris / 1000), draws: r.count.main.draws,
    'shadow k tris': Math.round(r.count.shadow.tris / 1000), 'ms still': one(r.still), 'ms moving': one(r.moving),
    brightness: Math.round(r.brightness), 'dark %': one(r.dark), 'changed %': one(r.changed),
  })));
  console.log(`${gpu}\n${rows[0]?.size} pixels. Captures and results.json: ${out}`);
  const busy = os.loadavg()[0] / os.cpus().length;
  if (!options['no-time'] && busy > 0.5) console.log(`This computer is busy (load ${os.loadavg()[0].toFixed(1)} on ${os.cpus().length} cores): treat the times with caution.`);
  if (errors.length) {
    console.log('Page errors:\n  ' + [...new Set(errors)].join('\n  '));
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  browser?.close();
  chrome?.kill();
  servers.forEach(server => server.close());
  await sleep(600);                                      // Chrome lets go of its profile
  rmSync(temporary, { recursive: true, force: true });
}
