// Test harness for the Island Story: serves the game's folder (web/island), drives headless Chrome over CDP.
// The served story.js gets one injected line (window.__story = this) so tests can read and steer the game;
// the file on disk is untouched.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const sleep = ms => new Promise(r => setTimeout(r, ms));
export const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.bin': 'application/octet-stream', '.md': 'text/markdown', '.txt': 'text/plain' };

/// What the tests write into two of the game's files as they are served, to read and steer it.
export function injected(file, data) {
  if (file.endsWith('js/main.js')) return Buffer.from(data.toString().replace('const storyWorld = {', 'window.__cur = () => current; window.__renderer = () => renderer; window.__solidAt = (x, z) => buildingAt(x, z) >= 0; window.__sea = (x, z) => seaAt(x, z); const storyWorld = {'));
  if (file.endsWith('js/story.js')) return Buffer.from(data.toString().replace('this.w = world;', 'this.w = world; window.__story = this;'));
  return data;
}

export function serve(root, inject = true) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    let file = path.join(root, decodeURIComponent(url.pathname));
    if (file.endsWith('/')) file += 'index.html';
    fs.readFile(file, (error, data) => {
      if (error) { res.writeHead(404); res.end('missing'); return; }
      if (inject) data = injected(file, data);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(data);
    });
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, base: `http://127.0.0.1:${server.address().port}/` })));
}

/// How many browsers a suite may have open at once: STORY_BROWSERS=1 on a busy machine, where two wait for the same graphics
/// card until the page no longer answers. The others queue until one closes.
const room = { free: Number(process.env.STORY_BROWSERS) || Infinity, queue: [] };
const enter = () => room.free > 0 ? (room.free--, null) : new Promise(r => { room.queue.push(r); });
const leave = () => { const next = room.queue.shift(); if (next) next(); else room.free++; };

/// `site`: { server, base } of one's own, seen through the browser's cache as a visitor sees it (story-loading.mjs).
export async function session({ root, mobile = true, width = 390, height = 844, scale = 2, site = null, landing = false }) {
  await enter();
  const { server, base } = site || await serve(root);
  const profile = fs.mkdtempSync(path.join(path.dirname(new URL(import.meta.url).pathname), 'chrome-story-'));
  const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--use-angle=metal',
      '--ignore-gpu-blocklist', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  const end = async () => {
    chrome.kill();
    server.close();
    await sleep(600);
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } finally { leave(); }      // Chrome may still be writing its last files
  };
  let port, ws;
  try {
    for (let i = 0; i < 300 && !port; i++) { await sleep(100); try { port = fs.readFileSync(profile + '/DevToolsActivePort', 'utf8').split('\n')[0]; } catch { /* not yet */ } }
    const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(15000) })).json()).find(t => t.type === 'page');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((yes, no) => { ws.onopen = yes; ws.onerror = no; setTimeout(no, 15000, new Error('no answer')); });
  } catch (error) { await end(); throw new Error('the browser did not start: ' + (error?.message || error)); }      // rather than wait for it for ever
  let id = 0;
  const waiting = new Map(), errors = [], logs = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled') logs.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description).join(' '));
    waiting.get(m.id)?.(m.result ?? m.error);
  };
  const GONE = { exceptionDetails: { text: 'the browser is gone' } };         // closed or crashed: say so at once, or a suite would wait for ever
  ws.onclose = () => { for (const r of waiting.values()) r(GONE); };
  const DEAF = { exceptionDetails: { text: 'the page has not answered for a minute and a half' } };       // hung: the same
  const send = (method, params = {}) => new Promise(r => {
    if (ws.readyState !== WebSocket.OPEN) { r(GONE); return; }
    const n = ++id, late = setTimeout(() => { waiting.delete(n); r(DEAF); }, 90000);
    waiting.set(n, v => { clearTimeout(late); waiting.delete(n); r(v); });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const run = async expression => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  await send('Runtime.enable'); await send('Page.enable'); if (!landing) await send('Page.addScriptToEvaluateOnNewDocument', { source: 'try { sessionStorage.setItem("mc-island-played", "1"); } catch {}' });      // past the page one lands on
  await send('Network.enable');
  if (!site) await send('Network.setCacheDisabled', { cacheDisabled: true });
  if (mobile) {
    await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  }
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
  const goto = async url => { await send('Page.navigate', { url }); await sleep(600); };
  const OPEN = '!window.__story || document.getElementById("loader").hidden';       // nobody plays before the game has opened
  const until = async (expression, ms = 60000) => {
    const start = Date.now();
    while (Date.now() - start < ms) { try { if (await run(OPEN) && await run(expression)) return true; } catch { /* page not ready */ } await sleep(250); }
    return false;
  };
  const shot = async file => { const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(s.data, 'base64')); };
  const key = async (type, code, keyName = code) => send('Input.dispatchKeyEvent', { type, code, key: keyName, windowsVirtualKeyCode: 0 });
  const hold = async (code, ms) => { await key('keyDown', code); await sleep(ms); await key('keyUp', code); };
  const close = async () => {
    try { ws.close(); } catch { /* closed */ }
    await end();
  };
  return { base, run, send, goto, until, shot, key, hold, close, errors, logs, sleep };
}
