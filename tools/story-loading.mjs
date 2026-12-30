// How the game opens, and what it asks the network for (sw.js, files.json, main.js), in headless Chrome on a site that behaves
// like the public one: files stay ten minutes in the browser's cache, and a service worker is allowed. Alone, for it measures
// what is fetched: node tools/story-loading.mjs web/island
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TYPES, injected, session } from './story-lib.mjs';
import { filesOf, written } from './island_files.mjs';

/// The list is made when something is published, as on the public site: made while the game waits for it, it once took four seconds, and the game rightly played what it had.
/// `state.over`: { name: change(text) } files that are not what the disk says; `state.down`: no network; `state.mute`: { name: how many times it is asked for in vain, nothing ever being answered }; `state.refuse`: { name: how many times it is refused at once }; `state.version`: the one files.json tells of.
async function published(root) {
  const seen = [], state = { over: {}, down: false, mute: {}, muted: [], refuse: {}, refused: [], version: null }, put = (name, bytes) => { const data = injected('/' + name, bytes); return state.over[name] ? Buffer.from(state.over[name](data.toString())) : data; };
  let list = null; const listed = () => (list ||= Buffer.from(written({ ...filesOf(root, put), ...(state.version && { version: state.version }) })));
  const server = http.createServer((req, res) => {
    if (state.down) { req.socket.destroy(); return; }
    const url = new URL(req.url, 'http://x'), name = decodeURIComponent(url.pathname.slice(1)) || 'index.html'; let data;
    if (state.mute[name] > 0) { state.mute[name]--; state.muted.push(name); return; }
    if (state.refuse[name] > 0) { state.refuse[name]--; state.refused.push(name); res.writeHead(503, { 'cache-control': 'no-store' }); res.end(); return; }
    try { data = name === 'files.json' ? listed() : put(name, fs.readFileSync(path.join(root, name))); } catch { res.writeHead(404); res.end(); return; }
    seen.push(name + url.search); res.writeHead(200, { 'content-type': TYPES[path.extname(name)] || 'application/octet-stream', 'cache-control': 'max-age=600' }); res.end(data);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { server, base: `http://island.localhost:${server.address().port}/`, seen, state, publish(over, version = null) { Object.assign(state, { over, version }); list = null; listed(); }, taken: () => seen.splice(0).filter(n => !['files.json', 'sw.js', 'favicon.ico'].includes(n)) };
}

/// Written before the page's own scripts: what stood there at the first picture after the loader, and the bare moments since.
const WATCH = `window.__first = null; window.__bare = 0; (() => { const look = () => { const s = window.__story, l = document.getElementById('loader');
  if (l && l.hidden && s) { const now = { whole: s.whole, missing: s.crew?.missing, stage: !!s.stage?.ready, you: s.crew?.list.some(p => p.hero) }; window.__first ||= now; if (!now.stage || !now.you) window.__bare++; } requestAnimationFrame(look); }; requestAnimationFrame(look); })();`;

export async function loading(root, check) {
  const site = await published(root), t = await session({ root, site, scale: 1 });
  const open = async () => { await t.send('Page.navigate', { url: site.base + '?skip=1' }); const ok = await t.until('!!window.__first && document.getElementById("story-fade").hidden', 40000); await t.sleep(500); return ok; };
  // all of the version in force, not of the one before it
  const kept = () => t.until('caches.open("story-files").then(c => Promise.all(["whole", "now"].map(k => c.match("files.json?" + k).then(r => r && r.text())))).then(([a, b]) => !!a && a === b)', 40000);
  try {
    await t.send('Page.addScriptToEvaluateOnNewDocument', { source: WATCH });
    check('the game opens', await open()); const first = await t.run('window.__first');
    check('the first picture has the places, the one played and everybody near by', first.whole && first.you && first.missing === 0, JSON.stringify(first));
    check('and nothing bare is seen after it', await t.run('window.__bare') === 0);
    check('then the rest is kept to play without a network', await kept());
    const all = site.taken(), twice = all.length - new Set(all).size; check('nothing is asked for twice', twice === 0, `${all.length} files, ${twice} twice`);

    await open(); const again = site.taken(); check('a second visit asks for the list and nothing else', again.length === 0, again.slice(0, 6).join(' '));

    // a new version: one file has changed
    site.publish({ 'js/journey.js': text => text + '\nglobalThis.__newer = 1;\n' }); await open(); const newer = site.taken();
    check('what has changed since is played at once', await t.run('window.__newer') === 1); check('and is all that is asked for', newer.length > 0 && newer.length <= 2 && newer.every(n => n.startsWith('js/journey.js')), newer.join(' ')); await kept(); await t.sleep(1500);

    // another comes out while one plays
    await t.run('window.__same = 1, __story.s.x += 1, 1'); site.publish({ 'sw.js': text => text.replace(/VERSION = '[^']+'/, "VERSION = 'island-next'"), 'js/journey.js': text => text + '\nglobalThis.__newer = 2;\n' }, 'island-next');
    await t.run('navigator.serviceWorker.getRegistration().then(r => r.update()).then(() => 1)'); await t.until('caches.keys().then(k => k.length > 0)', 3000); await t.sleep(2500);
    check('a version that comes out in the middle of the game does not throw one out of it', await t.run('window.__same') === 1);
    await open(); check('it is there at the next opening', await t.run('window.__newer') === 2);
    await kept(); await t.sleep(1500);

    site.state.down = true; site.taken(); check('without a network the game opens all the same', await open() && (await t.run('window.__first')).whole); check('and it is the last version', await t.run('window.__newer') === 2);
    check('no error in the page', !t.errors.length, t.errors.slice(0, 3).join(' | '));
  } finally { await t.close(); }
}

/// A telephone's network: some of what is asked for is never answered. Each time in a browser that has nothing yet.
export async function mute(root, check, sets = [['a part of the workshop', { 'js/bali.js': 1, 'js/hotels.js': 1 }], ['the workshop itself', { 'js/worker.js': 2 }], ['the lie of the land', { 'data/bali/island.bin': 1, 'data/Canggu.bin': 1 }], ['the one played', { 'assets/human/human.bin': 1, 'assets/human/man-asian.bin': 1 }]]) {
  for (const [what, names] of sets) {
    const site = await published(root); site.state.mute = { ...names }; const t = await session({ root, site, scale: 1 }), since = Date.now();
    try {
      await t.send('Page.addScriptToEvaluateOnNewDocument', { source: WATCH }); await t.send('Page.navigate', { url: site.base + '?skip=1' });
      const ok = await t.until('!!window.__first && document.getElementById("story-fade").hidden', 60000);
      check(`the game opens though ${what} was asked for in vain`, ok && site.state.muted.length > 0, `${((Date.now() - since) / 1000).toFixed(1)} s; unanswered: ${site.state.muted.join(' ')}; “${await t.run('document.getElementById("loader-text").textContent')}”`);
    } finally { await t.close(); }
  }
}

/// A network that drops a part of what is asked for at once, as the public site does now and then.
export async function refused(root, check, sets = [['scripts of the page, twice', { 'js/renderer.js': 2, 'js/drive.js': 2, 'js/clubs.js': 2, 'js/bonds.js': 2 }], ['the first script, twice', { 'js/main.js': 2 }], ['scripts of the story, twice', { 'js/story.js': 2, 'js/parley.js': 2 }], ['a script, more often than one asks', { 'js/story.js': 1, 'js/main.js': 5 }], ['its lists, twice', { 'data/index.json': 2, 'data/parkings.json': 2, 'data/bali/island.bin': 2 }]]) {
  for (const [what, names] of sets) {
    const site = await published(root); site.state.refuse = { ...names }; const t = await session({ root, site, scale: 1 }), since = Date.now();
    try {
      await t.send('Page.addScriptToEvaluateOnNewDocument', { source: WATCH }); await t.send('Page.navigate', { url: site.base + '?skip=1' });
      const ok = await t.until('!!window.__first && document.getElementById("story-fade").hidden', 45000);
      check(`the game opens though it was refused ${what}`, ok && site.state.refused.length >= Object.keys(names).length, `${((Date.now() - since) / 1000).toFixed(1)} s; refused: ${site.state.refused.join(' ')}; “${await t.run('document.getElementById("loader-text").textContent')}”`);
    } finally { await t.close(); }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  const only = process.argv[3], run = async (...a) => { if (!only || only === 'open') await loading(...a); if (!only || only === 'mute') await mute(...a); if (!only || only === 'refused') await refused(...a); };
  await run(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + 'loading: ' + name + (detail ? ' — ' + detail : '')); });
  process.exit(bad ? 1 : 0);
}
