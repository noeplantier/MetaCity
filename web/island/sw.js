// The game's files, kept by what they hold. files.json (tools/island_files.mjs) says the print of each: a file is fetched once,
// whichever version of the game it came with, and never again until its print changes; nothing older than the list is ever
// played, and nothing that is not what the list says is kept. The list itself is asked for each time the game is opened.
// With no network the last version that was kept whole is played.
const VERSION = 'island-75';   // the same name as CACHE in js/main.js
const KEPT = 'story-files', LIST = 'files.json', NOW = LIST + '?now', WHOLE = LIST + '?whole';
const PATIENCE = 2500;         // milliseconds to wait for the list when an older one is at hand
const SCOPE = new URL('./', self.location).href;
const WORKSHOP = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/.test(self.location.hostname);       // where files change without their list: everything is asked for again there

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', event => {
  // what the versions before this way of keeping things had put by goes
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith('island-') && key !== VERSION).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

let list = null;               // files.json, as it was when the game was last opened
const print = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)).subarray(0, 6), b => b.toString(16).padStart(2, '0')).join('');
const printed = (its, name) => its.kept[name] || its.asked[name];
const read = async (cache, key) => { const kept = await cache.match(key); return kept ? kept.json() : null; };

/// The list the page that is being opened will go by.
async function newest() {
  const cache = await caches.open(KEPT), known = await read(cache, NOW); let away = false;
  try {
    const late = new Promise((_, reject) => setTimeout(reject, known ? PATIENCE : 30000, new Error('late')));
    const response = await Promise.race([fetch(LIST, { cache: 'no-cache' }).catch(error => { away = true; throw error; }), late]);
    if (response.ok) {
      const next = await response.json();
      if (JSON.stringify(next) !== JSON.stringify(known)) await cache.put(NOW, new Response(JSON.stringify(next)));
      return list = next;
    }
  } catch { /* no network, or hardly any */ }
  return list = away && await read(cache, WHOLE) || known;
}
const inForce = async () => list ||= await read(await caches.open(KEPT), NOW) || await newest();

const coming = new Map();      // files on their way: the page and its workers often want the same one
/// The file `name` as the list has it: what was kept, else from the network, and kept if it is the right one.
async function file(name, hash) {
  const cache = await caches.open(KEPT), key = `${name}?v=${hash}`, kept = await cache.match(key); if (kept) return kept;
  if (!coming.has(key)) coming.set(key, fetched(cache, name, key, hash).finally(() => coming.delete(key)));
  return (await coming.get(key)).clone();
}
/// The bytes of `url`, or an error when nothing has come for `long` milliseconds: a request that is never answered would hold the whole game up.
async function taken(url, mode, long) {
  const stop = new AbortController(); let late = 0; const alive = () => { clearTimeout(late); late = setTimeout(() => stop.abort(), long); };
  try {
    alive(); const response = await fetch(url, { cache: mode, signal: stop.signal }), parts = []; if (!response.ok) return { response };
    for (const reader = response.body.getReader(); ;) { alive(); const { done, value } = await reader.read(); if (done) break; parts.push(value); }
    return { response, bytes: await new Blob(parts).arrayBuffer() };
  } catch (error) { if (stop.signal.aborted) return {}; throw error; } finally { clearTimeout(late); }
}
async function fetched(cache, name, key, hash) {
  let last;
  // as the browser may have it already; then by a name that no cache on the way can have an older file under
  for (const [url, mode, long] of [[name, 'default', 10000], [key, 'default', 15000], [key, 'reload', 40000]]) {
    const { response, bytes } = await taken(url, mode, long); if (!bytes) { last ||= response; continue; }
    const good = await print(bytes) === hash, whole = new Response(bytes, { headers: { 'content-type': response.headers.get('content-type') || 'application/octet-stream' } });
    if (good) { await cache.put(key, whole.clone()).catch(() => {}); return whole; }            // no room left: played all the same
    last = whole;
  }
  if (!last) throw new Error('nothing came of ' + name);
  return last;
}

let filling = null;
/// Fetches what is still missing to play without a network, `also` what this page needed besides, a few files at a time; then what belongs to no list any more goes.
async function fill(also) {
  const its = await inForce(); if (!its) return;
  const cache = await caches.open(KEPT), have = new Set((await cache.keys()).map(r => r.url.slice(SCOPE.length))), key = name => `${name}?v=${printed(its, name)}`;
  const want = [...Object.keys(its.kept), ...also.filter(name => its.asked[name])].filter(name => !have.has(encodeURI(key(name))));
  const one = async () => { for (let name; (name = want.shift());) await file(name, printed(its, name)); };
  await Promise.all([one(), one(), one(), one()]);
  const now = new Set((await cache.keys()).map(r => r.url.slice(SCOPE.length))); if (Object.keys(its.kept).some(name => !now.has(encodeURI(key(name))))) return;
  await cache.put(WHOLE, new Response(JSON.stringify(its)));
  for (const request of await cache.keys()) { const [name, hash] = decodeURI(request.url.slice(SCOPE.length)).split('?v='); if (hash && printed(its, name) !== hash) await cache.delete(request); }
}
self.addEventListener('message', event => {
  // the page has all it wanted: from now on there is time for the rest
  if (event.data?.settled && !WORKSHOP) event.waitUntil(filling = (filling || Promise.resolve()).then(() => fill(event.data.settled)).catch(error => console.warn('offline copy', error)));
});

async function answer(request, name) {
  const its = request.mode === 'navigate' ? await newest() : await inForce(), hash = its && printed(its, name);
  return hash ? file(name, hash) : fetch(request);
}
self.addEventListener('fetch', event => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(SCOPE)) return;
  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return;
  const name = decodeURIComponent(url.pathname.slice(new URL(SCOPE).pathname.length)) || 'index.html';
  if (name === LIST || name === 'sw.js') return;
  event.respondWith(WORKSHOP ? fetch(request, { cache: 'no-cache' }) : answer(request, name));
});
