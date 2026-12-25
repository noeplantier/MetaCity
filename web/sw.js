// Offline support: the app shell is cached on install, each district the first time it is opened.
const VERSION = 'metacity-web-60';   // the same name as CACHE in js/main.js
const SHELL = ['./', 'index.html', 'app.css', 'business.html', 'business.css', 'stats.html', 'studio.html', 'studio.css', 'PREVIEW.md',
               'js/main.js', 'js/analytics.js', 'js/partners.js', 'js/look.js', 'js/renderer.js', 'js/worker.js', 'js/traffic.js', 'js/drone.js', 'js/shapes.js', 'js/vehicles.js', 'js/water.js', 'js/furniture.js', 'js/bali.js', 'js/island.js', 'js/surfaces.js', 'js/grade.js',
               'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'data/index.json', 'data/partners.json'];
SHELL.push('js/gwangan.js');                // imported by js/worker.js, which cannot be fetched offline if it was never cached

self.addEventListener('install', event => {
  // Force fresh HTTP fetches so the new cache never mixes old and new shell files.
  event.waitUntil(caches.open(VERSION)
    .then(cache => cache.addAll(SHELL.map(url => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key !== VERSION).map(key => caches.delete(key))))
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
SHELL.push('js/vitals.js', 'js/wellbeing.js', 'js/physique.js', 'js/training.js', 'js/gym.js', 'js/gymyard.js', 'js/gymware.js');   // the body and the gym
SHELL.push('js/lct.js');                    // imported by js/worker.js
SHELL.push('js/fingers.js', 'js/arms.js', 'js/hands.js', 'js/engage.js', 'js/pickup.js');      // hands that hold, and what one is in the middle of
SHELL.push('js/barware.js', 'js/breakers.js', 'js/quarters.js', 'js/signs.js');      // a bar on a black beach, its waves, and the road to another quarter
SHELL.push('js/seafront.js', 'js/promenade.js', 'js/bicycle.js', 'js/seaware.js', 'assets/models/jukung_beached.glb', 'assets/models/jukung_beached_far.glb');   // a seafront: what stands along it, who goes by
SHELL.push('js/hud.js', 'js/minimap.js', 'js/chart.js', 'js/glyphs.js', 'js/goods-art.js', 'js/town.js', 'js/cities.js', 'js/kits.js', 'js/coast.js', ...['canggu', 'seminyak', 'kuta', 'uluwatu', 'sanur', 'biaung'].flatMap(town => ['city', 'places', 'people', 'scene', 'quests', 'names'].map(part => `data/cities/${town}/${part}.json`)));   // the towns of the story, each in its folder
SHELL.push('js/moves.js', 'js/together.js', 'js/scuffle.js', 'js/counterpart.js', 'js/hearts.js', 'js/roam.js', 'js/wake.js', 'js/disorder.js', 'js/streetlife.js', 'js/dogform.js', 'js/dogmotion.js', 'js/kennel.js', 'js/doglife.js', 'js/streetware.js', 'js/stock.js', 'js/pavement.js', 'js/shops.js', 'data/cities/canggu/streets.json', 'js/tidy.js', 'js/roads.js', 'js/gait.js', 'js/gestures.js', 'js/story.js', 'js/drive.js', 'js/economy.js', 'js/drunk.js', 'js/wild.js', 'js/field.js', 'js/refine.js', 'js/activities.js', 'js/story-data.js', 'js/story-quests.js', 'js/characters.js', 'js/body.js', 'js/atlas.js', 'js/kulkul.js', 'js/cast.js', 'js/wardrobe.js', 'js/folk.js', 'js/souls.js', 'js/bonds.js', 'js/lives.js', 'js/parley.js', 'js/voice.js', 'js/talkbox.js', 'js/crowd.js', 'js/looks.js', 'js/human.js', 'js/tailor.js', 'js/ridekit.js', 'js/scooters.js', 'js/cars.js', 'js/riding.js', 'js/ridework.js', 'js/rides.js', 'js/obstacles.js', 'js/city.js', 'js/drawer.js', 'js/wallet.js', 'js/stores.js', 'js/table.js', 'js/hail.js', 'js/jobs.js', 'js/streets.js', 'js/townware.js', 'js/features.js', 'js/hair.js', 'js/headwear.js', 'assets/human/human.bin', 'assets/human/human.json', 'assets/human/man-asian.bin', 'assets/human/woman-asian.bin', 'assets/human/man-caucasian.bin', 'assets/human/woman-caucasian.bin', 'js/animals.js', 'js/glb.js', 'js/models.js', 'js/props3d.js', 'data/clearances.json');   // the Island Story (?story=1); main.js loads it only then
SHELL.push('assets/LICENSES.txt', ...'jukung candi_bentar meru statue stall tedung lantern_post penjor string_lights paving gebogan canang terrace sprout basket_banana basket_rambutan basket_mangosteen crates pot_plant warung_sign warung_table trash umbul cable_span tedung_hand'.split(' ').map(name => `assets/models/${name}.glb`));   // its 3D models
