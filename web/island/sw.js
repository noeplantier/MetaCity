// Offline: the game's page, modules, people and things are kept when it is first opened, each town the first time one goes there.
const VERSION = 'island-66';   // the same name as CACHE in js/main.js
const MODULES = `
  activities animals arms atlas bali barware bicycle boat-words boats boatware body bonds breakers cars cast characters chart cities city coast counterpart country countryside crowd disorder dogform
  doglife dogmotion drawer drive drone drunk economy engage features field fingers folk furniture gait gestures glb glyphs goods-art grade gwangan gym
  gymware gymyard hail hair hands headwear hearts hotels hud human island isle jobs journey kennel kits korea kulkul land lct lives look looks main making manners minimap models mold moment-words moments moves
  obstacles parley pavement physique pickup promenade props3d quarters refine renderer ridekit rides ridework riding roads roam scooters scuffle
  seafront seaware shapes shops signs song souls stock stores story story-data story-quests streetlife streets streetware surfaces table tailor talkbox tidy
  together town townware traffic training vehicles vitals voice wake wallet wardrobe water wellbeing wild worker impact falls priority accident
`.trim().split(/\s+/);
const MODELS = `
  basket_banana basket_mangosteen basket_rambutan cable_span canang candi_bentar crates gebogan jukung jukung_beached jukung_beached_far lantern_post
  meru paving penjor pot_plant sprout stall statue string_lights tedung tedung_hand terrace trash umbul warung_sign warung_table`.trim().split(/\s+/);
const TOWNS = ['canggu', 'seminyak', 'kuta', 'uluwatu', 'sanur', 'biaung', 'pelabuhan'];
const SHELL = ['./', 'index.html', 'app.css', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'data/index.json', 'data/clearances.json', 'data/boats.json', 'data/cities/canggu/streets.json', 'data/bali/island.bin', 'data/bali/island.json', 'assets/LICENSES.txt',
  'assets/human/human.bin', 'assets/human/human.json', 'assets/human/man-asian.bin', 'assets/human/man-caucasian.bin', 'assets/human/woman-asian.bin', 'assets/human/woman-caucasian.bin',
  ...MODULES.map(name => `js/${name}.js`), ...MODELS.map(name => `assets/models/${name}.glb`),
  ...TOWNS.flatMap(town => ['city', 'places', 'people', 'scene', 'quests', 'names'].map(part => `data/cities/${town}/${part}.json`))];

self.addEventListener('install', event => {
  // Force fresh HTTP fetches so the new cache never mixes old and new shell files.
  event.waitUntil(caches.open(VERSION)
    .then(cache => cache.addAll(SHELL.map(url => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith('island-') && key !== VERSION).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  if (event.request.cache === 'only-if-cached' && event.request.mode !== 'same-origin') return;
  // Network first with HTTP revalidation, so an update never mixes stale and fresh modules.
  event.respondWith(caches.open(VERSION).then(async cache => {
    try {
      const response = await fetch(event.request, { cache: 'no-cache' });
      if (response.ok) cache.put(event.request, response.clone());
      return response;
    } catch (error) {
      const cached = await cache.match(event.request, { ignoreSearch: true });
      if (cached) return cached;
      throw error;
    }
  }));
});
