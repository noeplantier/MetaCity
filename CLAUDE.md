# MetaCity — Day-only mode + Tokyo sky fix + POI Mode

## Two 3D renderers — read this first (2026-12-13)

- The **web viewer in `web/` is the reference** for 3D. It draws the 25 districts of Tokyo, Paris,
  New York, London, Seoul and Busan **inside the app too**, in a `WKWebView` (`WebDistrictView.swift`,
  `WebCity.swift`). The folder is bundled as it is (folder reference, works offline).
- The crown of Busan's Landmark Tower (Haeundae LCT The Sharp, 411.6 m) is drawn by `web/js/lct.js`:
  a dark band under a screen with a sagging edge and a white blade with its aircraft light. The shaft
  is a surveyed part that `PART_SHAPES` in `tools/build_web_data.py` tags with landmark code 69. Typical
  shape from photographs, not surveyed (no source gives the figures).
- Which districts it covers comes from `web/data/index.json`; no list in Swift.
- **Bali is not in MetaCity any more: it is MetaCity: Island Story, an app of its own** (2027-01-01). `IslandStory/` is its Xcode project
  (`cd IslandStory && xcodegen`, bundle `com.metacity.islandstory`, no package, no account, no network): one `WKWebView` on the files of
  `web/island/`, bundled as they are. The page asks the app for two things only, through `web/island/js/shell.js`: a tap in the palm and the
  share sheet for a picture. MetaCity's own build takes `web/island` out of its bundle (`postBuildScripts` in `project.yml`), and its manifest,
  places, activities and contacts have nothing of Bali. On the site, `#denpasar/…` and `?story=1` lead to `island/`. The towns' maps the
  game's tools read are in `tools/story_grounds/`. Drawing code for Bali left in the viewer (`bali.js`, `island.js`, `uCity == 4`…) is no
  longer reached by any district.
- Gwangan Bridge (Busan) is drawn in full by `web/js/gwangan.js`, from crossings that
  `great_bridges()` in `tools/build_web_data.py` cuts into pieces and codes by level: 20 to 119 is a deck
  (level - 19) * 0.6 m up, 125 and 126 the two decks of the suspended span (truss, pylons, cables). Heights
  are typical, not surveyed. The function acts only where the longest crossing is a straight span over 800 m
  with a twin running back.
- `DistrictRealityKit` / `DistrictRealityView` now draw **only the other 20 districts**.
  Changing them has no effect on the five reference cities.
- The app talks to the page through `window.metacity` (`open`, `visit`, `look`, `setMode`).
- The ground layers (roads, greens) are cut into parts of 16-bit indices (`Flat.pack`) and over relief
  are cut only where the ground bends (`FOLLOW`, 2 cm). The relief is kept as its grid of heights
  (2 bytes a vertex, `reliefGrid`): the `RELIEF` variants of the ground and shadow shaders work out x
  and z from `gl_VertexID`, in tiles of under 65535 vertices. Join strips with degenerate triangles,
  never primitive restart (65535): the iOS simulator's WebKit ignores it and the sea vanished.
- The drone mode is flown by hand, seen from above and behind (`web/js/drone.js`: physics, camera,
  model). The cockpit view is written but no button offers it: the user will want it later.
  `web/js/shapes.js` holds the solids it shares with the traffic (`vehicles.js`: a near and a far
  shape for each mover; `water.js`: where boats may sail). In the app the page gets the
  `in-app` class, so lay out new controls under the native header and above the tab bar.
- On a phone (`TIER.mobile` in `web/js/main.js`) the plan map and the whole-district shadow map are sized by
  metres a texel, not by a fixed square: `planTexel` and `shadowTexel` (2 m) pick the smallest power of two
  that keeps to it, 1024 for a district under about 2 km and 2048 above. The plan map is also 4 bits a channel
  (`planCompact`: its marks are 0, 0.8 and 1 and it is blurred over 4 m). A smaller square for a larger
  district shows at once on narrow streams (Canggu's river at 3.7 m a texel). `Renderer.fitBroad` replaces the
  broad shadow map when the district needs another size; desktop and tablet keep their fixed sizes.
- `web/js/furniture.js` (loaded by the geometry worker) puts each city's street furniture and
  crossing signals into small tiles of their own, drawn only near the camera.
- The geometry worker packs each block of building mesh at 24 bytes a vertex: positions and the
  ground height are 16-bit steps inside the block (`origin` and `scale` come with it), and the
  indices are 16-bit when the block has under 65,536 vertices. Every shader that reads those
  vertices (building, shadow, plan, mark) decodes them with `uOrigin` / `uScale` through `decode()`
  in `renderer.js`. A new pass over `scene.chunks` has to do the same, and draw with `chunk.type`.
- Bali's detail is in `web/js/bali.js` (geometry worker: houses, pools, where the small things go)
  and `web/js/island.js` (their shapes, drawn as instances and only near the camera). Keep repeated
  close detail as instances: written into the meshes it cost 160 MB on Canggu. The foot, ridge
  and posts of a house are instances too: `put(..., across)` stretches a copy along z, the depth
  riding in the paint number (whole 1/20 m ahead of the fraction, `uProps == 2`). So are the
  family temples (`temple23` to `temple35`, also drawn into the plan map so their yards stay built
  ground), and the penjors, altars and vendor carts along the lanes (`furniture.js` hands them to
  `props`). It is typical layout, not surveyed.
- **The Island Story is a game of its own, in `web/island/`** (2026-12-26): its page, styles, modules, data, models, manifest and offline
  copy. It shares no file with the viewer, and a test (`tools/test_web.mjs`) fails if either asks for the other's. Its `js/main.js` opens
  a town, draws it and hands it to `story.js`; `?town=Kuta` picks the town. There is no way out of it: nothing in it leads to the viewer. `renderer.js`, `worker.js`
  and the few modules they need were copied when the two were parted and go their own ways: a repair wanted in both is made twice.
  Unit tests: `node --test tools/test_island.mjs`; in a
  browser: `node tools/story-play.mjs` and the other suites. Old links (`?story=1`) are sent there. Saves (`mc-story-*`) are untouched.
  In the notes below a file named without a folder is the game's when the note is about the story.
- **The game is the whole island, without a wall and without a loading page** (2026-12-26). One always stands on one ground a kilometre or two
  wide; `journey.js` has the next one made aside while one goes on, and swaps it in between two pictures. `land.js` says where one is on the
  island and what of it to fetch, `country.js` (worker) makes ground out of it, `making.js` (worker) finishes it, `countryside.js` turns it
  into a "town" for the one engine (its id is `Bali`), `isle.js` draws the island under the big map (`atlas.js`).
  Places on the island are told in units (a millionth of a degree from its south-west corner), on a ground in metres from its origin.
- **All that shows or is said in the game is in English** (2026-12-28): dialogue, buttons, quests, places, the voice (`en-US`). Indonesian and
  Balinese words, and the game's prices (`Rp 33.000`), stay as they are. Keys in the data are not text and stay French (`riz`, `plage`,
  `marche`, the outfits' ids…): they are never shown. `parley.js` still understands a question put in French, and answers in English.
- The five towns' own files (`web/island/data/<Town>.bin/.json`) follow OpenStreetMap of 2026-12-24 (2027-01-01): `node tools/build_island_towns.mjs
  <distilled> [web/island] [Town…]` writes their houses, fields, woods and beaches again from the distilled map (`tools/extract_bali.mjs`) and may be run twice.
- The monuments (2027-01-01) are `web/island/data/monuments.json` (where, on what, how large) and `web/island/assets/monuments/*.bin`, sculpted offline by
  `node tools/make_monuments.mjs [names]` (`sculpt.mjs`: clay as distances, `monument-figures.mjs`: bodies, crowns, cloth). They go down the path of the
  clubs: `clubs.js` settles them, `monuments.js` builds them in the worker. Our own sculptures, real names pending in `clearances.json`; the memorials
  (`what: "Memorial"`) have nothing to do and nobody posted at them.
- **After any change in `web/island/`, run `node tools/island_files.mjs`** (2026-12-27). It writes `files.json`, the list of the game's files
  with the print of what each holds, and the `modulepreload` lines of `index.html`; a unit test fails when they are out of date. `sw.js` goes
  by that list: a file is fetched once and again only when its print changes, whatever its name was served as in between, and nothing older
  than the list is ever played. A new file needs no other list. `VERSION` in `sw.js` and `CACHE` in `main.js` still go up together at each
  publication. On `localhost` and `127.0.0.1` the service worker keeps nothing; `tools/story-loading.mjs` tries it for real on `island.localhost`.
- The mark (a candi bentar, the split gate of a Balinese temple, whose two halves are the M of MetaCity), the title, the opening scene and the
  home screen icons are drawn by `tools/island_art.mjs [web/island] [icons]` between the `art:` comments of `index.html` (2026-12-31): change
  the numbers there, never the page. The portraits of the five (health ring, character panel) are photographs taken in the game:
  run `node tools/island_portraits.mjs` after changing a face, hair or an outfit.
- The game opens on a finished place: `main.js` keeps its loader until `Story.entire()` says the stage is there and everybody near by has a
  body, and has files, workers and bodies (`welcome.js`) started side by side meanwhile. Nobody is drawn in a makeshift body: who has none yet is not
  shown, then comes into view in half a second; `Crowd.around` has those behind one's back made ready. A page is only loaded anew
  for a newer version while it opens or as one comes back to it (`renew`), never in the middle of the game.
- A town keeps its own ground (`data/<Town>.bin`) and gets the country round it (`Land.around`, `takenBy` in `country.js`, `joined` in
  `making.js`). What is scattered by dice in the country must fall the same on the next ground: seed it by where it stands (`rnd.at`,
  `rnd.on`, `onGrid`), never by its turn in a loop. A unit test compares two overlapping grounds.
- The island's data (`data/bali/`, 30 MB, a tile of 0.02 degree at a time) is written by `tools/extract_bali.mjs` and then `tools/build_bali.mjs`,
  from an OpenStreetMap extract and the SRTM relief, neither of which is in the repository. Names of businesses are left out on purpose:
  only what is in `SEEN` keeps its name.
- What the sea is like all round Bali is the table `ALONG` in `countryside.js` (lagoon, swell, grey, cliff, black, calm): typical, not surveyed.
- One life for all of Bali: `quarters.js` keeps `LIFE` under the id `Bali`; the separate lives of before are gathered once (`gathered`), and
  kept as they were in `mc-story-towns`.
- Vehicles and people are put in the streets within 500 m of a ground's `area` (`near`, `traffic.js`), and a town's own streets (`sheet`) get as
  many as the town has alone. Out in the country vehicles are saved as one's own (`uproot`): a ground made again has others at the same numbers.
- Work on a ground that is not in view goes through `renderer.aside(made.own, fn)`: whatever binds a texture unit there must be bound again
  when the ground in view is drawn (a second field map left on unit 12 once turned Sanur's sea brown). No `gl.getParameter` or
  `getError` in a frame: each waits for the graphics card.
- Suite: `node tools/story-bali.mjs` (out of a town, ground after ground, a car, a reload, the map, the sea, another town).
- The five people one may play: `cast.js` (who, colours, outfits, height and build), `features.js` (each one's face, and the
  numbers the shader paints skin, brows, lips, beard and freckles with: `uPaint`, ten vec4), `hair.js` (hair as
  layers grown from their own scalp), `human.js` (clothes) and `headwear.js`. The hairline is written twice, in
  `hair.js` and in the shader (`HEAD_GLSL`, `characters.js`): a unit test keeps the two alike.
- Faces are given in millimetres (`measuresOf`, `features.js`: between the eyes, nose, mouth, chin, cheeks, jaw), not as pushes:
  `mold.js` borrows eyes, nose, mouth, jaw and cheeks from the heads of the other builds, then brings the head to those
  measures. A stranger's come from their name, within what real faces have; words of a town's file (`traits`) come on top.
  `ROOTS` is where somebody from afar comes from. A unit test refuses two alike and measures out of the ordinary.
  Behind the lips is a wall of its own (material 11, `human.js`) with the dark of the mouth and the teeth.
- The neighbours have the same bodies as the five: `tailor.js` makes each in a worker, with a second, lighter list of
  triangles over the same points (`few`) for distance and shadows. Check it in a close picture: a face shows holes first.
- Who the people without a name are is in `web/island/js/looks.js`: `KIN` lists the kinds of people one meets in Bali (what they
  do there, never where they are from), `someone()` draws one from a kind (age, height, build, face, hair, clothes, shoes,
  how they stand and walk), `cast()` the 50 of a town, always the same and no two alike. Each has a body of their own, and
  is an adult. Named people get what their town's file leaves out from `bodied()`.
- `web/island/js/crowd.js`: `Population` picks who one meets from the town's cast (weights in `population.kin` of its
  `city.json`), never somebody already in sight; `WARDROBE` holds the outfits of a trade, worn by four different people
  each; a procession is an event of the town's `city.json`. They too are drawn by the crew of `characters.js`: full
  body near, `few` further, `distant()` from 28 m (20 on a phone) to 80 m. The old rigged `man*`/`woman*` files are no
  longer loaded.
- The story's props come from `node tools/make_models.mjs [names]` (budgets in `prep_asset.mjs`; `close` is for what one
  stands next to: past its budget the simplifier runs and blurs the colours, so stay under it).
- Island Story: nothing can be walked or ridden through. `web/island/js/obstacles.js` works out each shape's footprint from its
  own triangles (0.25 to 1.7 m above the ground), so a new prop or plant blocks by itself: never write its box by hand.
  What must stay walkable (ducks, ridges, flowers) is in its `FREE` list. The camera is kept out of the same things.
- On foot in the Island Story one goes anywhere (`web/island/js/roam.js`): not only in the town's `area`; what is knee high is stepped on, walls up to 2 m are climbed, one falls off a cliff, wades and swims
  (`wake.js` lays the water's surface over whoever is in it: the flat ground leaves no depth). Houses, trees, stalls and shrines
  still stop one. `story.open` stays the strict rule for people, dogs and placing things; `story.free` is the player's.
- The pecalang and the kulkul (`kulkul.js`) come for violence only (`VIOLENCE`): never for speed, drink, a fall or a rude word.
- What one does with others besides talking is in `web/island/js/together.js` (the round button or F: dance, court, wave, shove, strike;
  the same menu for whoever is at hand, `whom()`), with `scuffle.js` (a quarrel: words, blows one sees coming, a guard, somebody
  down, a hand up, the two pecalang), `moves.js` (the postures), `hearts.js` (what they answer when courted) and
  `counterpart.js` (whose body is taken meanwhile). Rules to keep: a shove is no violence and sounds no kulkul; a blow does; nobody
  is hit on the ground, near a temple or before a procession; everybody met is grown up (`"young": true` keeps anyone who is not out of all this); elders, people at prayer and people with a real first name
  (`"real": true` in `people.json`) are never quarrelled with; a no to courting stays a no; no blood, nobody dies.
- What happens in the streets by itself is in `web/island/js/moments.js` (words in `moment-words.js`): one scene at a time, a
  minute or two apart, played by passers-by who walk up from where one is not looking: a dispute, a reunion, a party, dancers,
  nomads, creators, people leaving a club, seldom a fight, and Buzz, who has had too many. A town weighs them with `moments` in its
  `city.json` (0: never; no fight and no Buzz in Sanur, Biaung and Pelabuhan). None by a temple or a procession, nor by people
  met under their real first name; no kulkul for what one did not do; Buzz's nationality is never said.
- How strangers take being brushed, run into or barred is in `manners.js` (a temper, a feeling that passes, a memory of what one did);
  `crowd.js` makes them stop before one and step round. Bonds that last are in `bonds.js` (`d`: the last thing that mattered).
- Shocks on the road, four modules under `web/island/js/`. `impact.js` (pure numbers): whether two outlines touch, how fast they close in,
  what that does (`weigh`: 0 nothing, 1 jostled, 2 down, 3 badly) and how long one is down. `falls.js`: the postures of a fall, by the way one was pushed;
  `grounded()` lays the body on the ground from its lowest part. `accident.js`: the visitor struck on foot, thrown off a scooter, shaken at
  a wheel; the shove, the card `#story-shock`, the lost colour (`renderer.pall`, level 3 only, never with fewer effects on), up again on ground one can
  stand on. Only the visitor is ever hurt, nobody dies, no blood, and no kulkul for an accident.
- Who gives way is `priority.js`, for the traffic within 105 m of the visitor (`traffic.sense`): one waits at a crossing, what stands in the road is passed on
  the free side, people are never driven into. It must not lock a town: whoever has waited `PATIENCE` seconds (less in thick traffic) is let in,
  and the first of a blocked line picks another street. After changing it, run a busy corner for two minutes of its own time and look at the longest stop, not only at the contacts.
  What is remembered about a vehicle or a passer-by is a named field of `Mover` (`traffic.js`), never added on the way: objects of many shapes slow every loop over them.
  In `traffic.js`, `halves()` finds the wide streets mapped as two lines (one way each) and `pull()` puts parked vehicles at the edge of the road.
  Suite: `node tools/story-accident.mjs web/island`.
- Singing is in `song.js`: from the menu of moves or at a spot whose `acts` has `sing`. Words and tunes were written for the
  game, the browser makes the voice, and the visitor's microphone is never opened for it.
- The Island Story's interface is one root, `#story-hud`: `web/island/js/hud.js` says what shows and when, `minimap.js`
  draws the small round map (its rim is the three gauges), `atlas.js` the large one, `chart.js` the painted town
  both share, `glyphs.js` their signs, `goods-art.js` the things one buys. While one plays there are only the
  crown, the health, the map, the bag and the phone: anything else goes in the menu (`#story-panel`), behind the
  crown. Its colours and sizes are the variables at the head of that part of `app.css`. Check a change at
  390×844, 844×390 and 1440×900.
- Balinese temples stand on their OpenStreetMap grounds (`tools/web_temples.json`): the walls follow
  the real outline, the towers inside are a typical layout, not surveyed. A ground listed there
  replaces the app's building of the same OSM id.
- Traffic (`web/js/traffic.js`): vehicles keep a gap behind the one ahead (they look into the next
  street too: each picks its way when it enters one) and stop at red. The signals stand where
  `furniture.js` puts them and tell the worker's caller where their lenses are (`geo.signals`); the lit
  lens is a `lamp` mover drawn over the dark one. Crowds gather around the places named in `traffic.crowds`
  of a city's look profile (Tokyo, New York, London): `hot` people with a cap of their own in `fill`.
  Pedestrians do not wait for the signals yet.
- The Island Story's vehicles are drawn by `web/island/js/rides.js` : `scooters.js` and `cars.js` build the types from
  numbers with `ridekit.js`, in a worker (`ridework.js`), at three levels of detail. No maker's name or design may appear;
  a test checks the names. `riding.js` says which type the n-th vehicle is (saves rely on it: never reorder `TYPES`) and
  puts the rider's hands on the grips.
- The Island Story's streets and gestures: `gait.js` (walk and run from measured
  joint curves, feet planted in the world), `gestures.js` (what hands do and hold), `tidy.js` (moves, cuts or leaves out what
  the worker put in a wall, on a road or in something else) and `roads.js` (the streets as one map of distances to the edge,
  drawn by the ground shader through `field.js`).
- The people of the Island Story: `souls.js` says who each one is (trade, temper, ties, what they tell), `lives.js` what
  they do of their own accord among the spots of the town's `scene.json` (Canggu, Sanur and Biaung so far; `story.settled` says that
  people are in their places, or that the town has no spots), `bonds.js` what they think of the visitor (saved), `parley.js`
  finds the words by rules, with no service. `folk.engine` takes any object with `reply({ said, scene, history })`, so
  another engine can be put in later; no key or paid service in this repository. `voice.js` opens the microphone for one
  sentence, only after the visitor agreed, and is off inside the iPhone app. Check with `node tools/story-people.mjs`.
- Island Story's town life hangs from `web/island/js/city.js`: wallet (`wallet.js`), shops (`stores.js`), warung tables
  (`table.js`), rides (`hail.js`), errands (`jobs.js`), streets (`streets.js`), all shown in one panel (`drawer.js`).
  Notes and coins are the game's own values, never a real rupiah's; the ride company « Kaki Angin » is made up.
- **One engine, five towns and two quarters.** What makes a story town itself is in `web/island/data/cities/<town>/` and nowhere else: `city.json`,
  `places.json`, `people.json`, `scene.json`, `quests.json` (every field: `web/island/data/cities/README.md`). `cities.js` loads,
  checks and assembles them; `town.js` is what any module may ask of the result. No shared module may name a town or someone
  who lives there: a unit test looks. A place is `osm:way/<n>` (the test finds it in the district's data) or `game` (made up).
  `tools/cities-lib.mjs` gives the towns to the Node tests; `node tools/story-towns.mjs` plays all but Canggu.
- A quarter of a town (Biaung and Pelabuhan, `of` Sanur) is one more folder there, not another town: `quarters.js` keeps one life in both (`LIFE`:
  purse, friends, body…; under `Bali`, for the whole island) and each one's own place, missions and vehicles; no two people of a town and its quarters may share an
  id. `QUARTERS` in the game's `main.js` names it. Biaung's ground is made by `/usr/bin/python3 tools/build_story_grounds.py` into
  `web/island/data/story/`, out of `index.json`: neither the viewer nor the app lists it. The road between them is each `city.json`'s
  `ways`; `signs.js` writes its sign. Suite: `node tools/story-biaung.mjs`.
- Sanur's harbour and its northern beaches (Pelabuhan, `of` Sanur) are a quarter **without a ground of its own**: `country.js` makes it
  out of `data/bali/` round its `anchor`, level. `laid` in its `city.json` draws the squares and the sand the map leaves out;
  `keeping` in `worker.js` holds hedges, walls and plants off its places. Unit tests build it (`theQuay`).
- `"sparse": true` (Sanur): its own file had a third of its houses; the island's map gives the others (`missing` in `country.js`).
- `hotels.js` (worker) builds the large houses: rooms with balconies, a hall, a front door towards the street or the beach.
  Which houses are large comes from their outline and height on the map. No hotel, company or restaurant is named: generic words only.
- The boats: `boats.js` is the rules (hours, passages, ticket, crossing), `data/boats.json` the made-up timetable, `boatware.js` the
  shapes, `boat-words.js` what the crew says. A boat is where the harbour's clock says, looked at or not; `Passage` tells its way
  by time. A ticket is there and back, so nobody is stranded. Gili and Lombok are told as onward journeys, never as direct
  lines. Suite: `node tools/story-port.mjs`.
- The evening's lamps: `narrowed` in `renderer.js` keeps many lamps together from whitening a lane, and the halo of `GRADE_FS` spills
  only over what is darker. Look at Sanur's night market (`?town=Pelabuhan`, about 0, -3881) after touching either.
- An open beach (`coast.breaks`): `breakers.js` draws the waves that stand up, break and climb the sand, in the calm rhythm of its
  own swell; `Coast.shoreline()` is the line they follow. `coast.tone` darkens the sand (Biaung's is volcanic).
  Its code in the ground's and the water's shaders stands behind `SURF` (`forSurf`, `OPEN_BEACH`) and is compiled only for such a
  town: written into everybody's, unused, it cost Canggu 1.5 to 2 ms a frame. Time any addition to those two shaders on Canggu.
- Cliffs (2026-12-27): a coast with `breaks` and `strand: 0` has no beach, and where the land behind it is high it ends in a
  cliff. `cliffs.js` (geometry worker) raises the plateau to its edge, lays closer ground there and builds the wall of rock;
  `limestone.js` draws it, `surfware.js` holds the terrace and the stairs of its edge. Nobody walks off: `brink.js` (`sheer` says
  where one cannot stand) offers the way down and up. `scene.levels` flattens a shelf to build on. Everything of the map that
  would hang over the drop (houses, paths) is left out by the worker.
- Surfers (`surfers.js`, `scene.surf`): `waveAt`, `waveHeight` and `waterAt` say in JavaScript what `WAVELIB` (`renderer.js`) says to
  the shaders. Change both together: the surfers ride the waves that are drawn.
- **Never a `discard` in `GROUND_FS`** (`web/island/js/renderer.js`): with one, Apple's graphics chips paint every hidden layer of the ground,
  2 to 3 ms a frame. And a coast without sand compiles its ground without the waves' code (`NO_BEACH`): that code alone cost 1 to 4 ms.
- put.in, the bar of Biaung: `barware.js` has its shapes, modelled by hand. Photos of the place were only looked at: none is in
  the repository. Its round sign is drawn stroke by stroke (`plate`) and shown, as is its name on a surfboard, because
  `web/island/data/clearances.json` says `cleared` with a `proof` (the user's word, 2026-12-25); `withSigns` in `models.js` puts plain
  ones back without it. The first names of its people are agreed to as well; faces, words and stories are made up and stay kind: no
  crime story about anyone there. Noé has the haircut, the dense beard (it must not meet the hair), the sweatshirt, the washed
  jeans and the watch of a photo the user gave for it; the face is not a portrait, and the photo stays out of the repository.
- The sea and the rivers of a story town: `coast.js`. `Coast.off(x, z)` is metres out at sea (negative on land), whichever way
  the coast faces; `Inland` is where a river or a pond stops one on foot, streets that cross left open.
- A town's seafront is data too: `beach`, `coast.reef` (a calm lagoon, no swell on the beach), `coast.piers` (groynes one walks
  out on), `horizon` and `ambiance.golden: "dawn"` in its `city.json`; `lines`, `rows` and `promenade` in its `scene.json`.
  `seafront.js` sets the rows out and `tidy.js` keeps what finds room; `promenade.js` runs the joggers and the cyclists, who
  judge what is ahead by the way's direction, never by the turned heading of a bicycle (they got stuck); `bicycle.js` is every
  bicycle of the story, `seaware.js` the shapes, made only in the towns that use them (`needs` in `story.js`: a vehicle whose
  model the scene does not hold must be asked for there, or it is not drawn). Suite: `node tools/story-sanur.mjs`.
- How untidy a story town's streets are comes from its `city.json` (`streets.disorder`), read by `web/island/js/disorder.js`; how
  many vehicles and passers-by there are, from `streets.traffic`. `streetware.js` has the shapes;
  `roads.js` `mend()` makes the OpenStreetMap lines drivable (low bridges on the ground, near ends joined, streets cut at houses).
- On foot, a bridge over water is a street between two low walls: the game asks its worker for the town with `walk` and
  answers these bridges as lines (`geo.spans`) instead of drawing them; `tidy.js` builds the walls, in every story town.
  `storyWorld.eaves(x, z)` tells how high the edge of a roof hangs, so that the camera passes under it. Leaves between it and
  whom it follows thin out (`pose.seen` in `story.js`, `uSeen` in `wild.js`). `namePlace` keeps the names over heads off the HUD
  and off each other. Look at any change of the interface at 390 × 844 too: the card and the buttons cover the top third there.
- The story suites (`tools/story-*.mjs`) open several browsers at once. On a busy Mac the page then waits for the graphics
  card and checks fail for no reason: run them with `STORY_BROWSERS=1`, which opens one at a time.
- A story town may have a plan of its streets (`streets.plan` in its `city.json`, Canggu only so far): `web/js/shops.js` (worker) lines
  the busy ones with shops, `pavement.js` lays pavements along the edge of the road as it is drawn, `stock.js` holds what shops
  are filled with, drawn as instances. An open shop is a `room`: one walks in, somebody keeps it, some sit at its tables. The
  shops are typical, with generic names, none is a real business; the streets and their names are OpenStreetMap's. Without a plan
  nothing of this runs.
- Who is about in a story town's streets comes from the same file (`streets.living`), read by `web/island/js/streetlife.js`: `places` finds
  once, among the stalls, benches and works, where a seller, a customer, a delivery rider, a parking attendant or a mason may
  be and where a scooter may pull in; `Streetlife` then plays only those near the visitor. A town without `living` has none.
- Hands (2026-12-25): close by, both hands are where what they hold is, for the player and for everybody else. `gestures.js` says what
  the body does (posture, timing: `sips`, `bites`, `fetched`, `LASTS`), `hands.js` where each hand goes and what it holds, one
  plan a gesture (`PLANS`; `DRINKS`, `FINDS`: how each thing is taken), `arms.js` brings the arm there (`reach`: elbow and wrist within
  what a body does), `fingers.js` closes the fingers in the shader. A plan's `things` are then drawn from there, once; `held()` in
  `gestures.js` only draws them for people too far for fingers. `folded` in `human.js` moves MakeHuman's folds onto the joints the game
  bends, `bone()` in `characters.js` turns the skin about the joint. A thing to pick up needs a line in `FINDS`, else it only counts.
- What the player is in the middle of (`engage.js`): one `Engagement` at a time, start, active, completion or cancel, recovery, each
  with its longest time; walking off, the other's leaving and a fall end it. `pickup.js` is what an errand's step asks for (`do`, `to`,
  `yaw` in `quests.json`). Being held (a table, a nap) is no engagement: `Watchdog` lets go when no button can. `Story.free` always
  lets one step away from somebody; `squeeze` gets one out of a nook. `traffic.walker` is the player on foot: vehicles stop short.
  Suite: `node tools/story-hands.mjs`; the rest is in the unit tests, on the real bodies.
- The story's dogs: `dogform.js` models the body, `dogmotion.js` moves it, `kennel.js` draws it with its fur, `doglife.js`
  decides. `Fauna.items()` leaves them out; `items(true)` is for the flat pictures of a town without a 3D stage.
- The visitor's body in the Island Story: `vitals.js` is the rules alone (hunger, thirst, breath, tiredness, health, fitness,
  muscle, fat; no page, tested in Node), `wellbeing.js` the body in the town (rings on the card, breathing, pause, night, page
  « Ton corps » on J), `physique.js` what training does to the figure (at 0 not a vertex moves). `body.js` is something else: the
  sculpt. The gym is `gymyard.js` (where each machine stands), `gymware.js` (their models), `training.js` (poses; the bar
  follows the palms), `gym.js` (pass, sets, book). A place at a machine is a `gear` spot of `gymAt()`, a movement an act with
  `train` in `lives.js`. Any new food needs a line in `FOOD`. Suite: `node tools/story-life.mjs`; never run two at once
  beside each other, four 3D browsers make the machine too slow to judge.
- After changing district files, rebuild the web data: `python3 tools/build_web_data.py`.
- Seoul and Busan share the shader city code 5 (`CITY_CODE` in `web/js/renderer.js`) and have their own look
  profiles in `web/js/look.js`: loud vertical signboards (`shopSign` in the worker, 40 % of mid-rises), green
  waterproofed flat roofs, red brick and beige tile walls, ginkgo, granite ridges on the northern horizon, overhead
  wires on the small streets, signals on mast arms, right-hand traffic. Buses are coloured by route (Seoul: blue trunk,
  green feeder, red express, yellow circular), trains by metro line. Their furniture is in `furniture.js`
  (`kpost`, `ddareungi`; the bike docks are capped at 16 a district, which keeps the GPU buffers about 5 MB above the
  bare data). Taxi and Busan bus colours are typical, not surveyed.
- After adding or moving places (`pois_*.json`), run `python3 tools/check_places.py`: it flags
  those away from the OpenStreetMap footprint of the same name. Most places have none to check against.
- Run `tools/build_web_data.py` with `/usr/bin/python3` (3.9): from Python 3.12 on, `sum()` of floats rounds
  differently and some facade seeds change, so the other districts' files would all differ.
- The London Eye (landmark 28 in `worker.js`) is drawn by hand on the footprint OpenStreetMap gives it: smooth
  rim, spokes, 32 capsules and the A-frame, at the axle height and radii surveyed from OpenStreetMap's own
  3D parts. Those parts (wheel, capsules, legs) give way to it in `wheel_parts()` of the data builder.
- The public site changes only when `gh-pages` is pushed.
- Seoul's and Busan's monuments are hand-drawn in `web/js/korea.js` (landmark codes 60 to 68, a typical
  layout and not surveyed): each stands on the OpenStreetMap building of that name, listed in a block
  of its own in `tools/build_web_data.py`. Most of those names are in Hangul, so a building renamed in
  the data silently loses its shape.
- To compare the web viewer before and after a change: `node tools/measure_web.mjs origin/main web`
  (headless Chrome as a 3x iPhone: captures, draw and triangle counts, brightness, frame times).
  Check a rendering feature in its captures, not from the code alone.
- Street-level detail (each city's trees, lamps, bollards, bins) is drawn only in the districts of
  `STREET_PILOT` (`web/js/renderer.js`): one per city, until the user has approved it.

## Seoul and Busan (2026-12-17)

- Seven Korean districts, drawn by the web viewer: `seoul` (Myeongdong, Gangnam, Hongdae, Gyeongbokgung) and
  `busan` (Haeundae, Gwangalli, Nampo). They go through the same pipeline as the other cities:
  `tools/fetch_district_data.py` (Overpass) -> `MetaCity/Resources/Districts/<Id>.json`, then
  `tools/fetch_web_extras.py` and `tools/build_web_extras.py` (water, bridges, 3D parts, relief), then
  `python3 tools/build_web_data.py`. The cities are listed in `tools/build_web_data.py` (`CITIES`) and in both extras tools.
- `tools/fetch_district_data.py` now reads a tagged `height` before the floor count, takes `--floor-height`
  (metres per storey; Korea was built with 3.3, the default 4.0 is unchanged) and refuses an answer over 40 MB.
- OpenStreetMap names in Korea are Hangul: `tools/check_places.py` needs the OSM name as an alias for every place.
- OpenStreetMap is patchy there (Busan's old town, Haeundae's towers): most buildings keep an estimated height. A
  surveyed source would need its own licence check, as PLATEAU had for Tokyo.
- A new district file or places file needs its four entries in `MetaCity.xcodeproj/project.pbxproj`, and
  `python3 tools/build_building_name_index.py` must be run again (a test checks both).

## Date: 2026-07-21

### Night mode removed — build-verified 2026-07-21

- `@Published var isNightMode: Bool` removed from `DiscoverViewModel` (line 126)
- `isNightMode = false` reset in `back()` removed
- Night toggle button (sun/moon icon) removed from `districtExploreOverlay` in `DiscoverView`
- `isNight: viewModel.isNightMode` → `isNight: false` hardcoded in `DistrictRealityView` init call
- Night mode rebuild block (`if isNight != currentIsNight { ... }`) removed from `DistrictRealityView.update`
- `DistrictRealityKit.loadDistrictEntity` and `DistrictRealityScene.installLighting` retain `isNight:` parameter (callers always pass `false`) — no deep refactor needed
- Cache key `"\(name)_false"` is now the only key ever written

### shibuyaNeon sky fixed (Tokyo day sky) — build-verified 2026-07-21

- `DistrictRealityScene.Mood.shibuyaNeon` sky colors changed from magenta-pink evening to clear Tokyo day sky:
  - Zenith: `UIColor(0.26, 0.44, 0.82)` — crisp cerulean blue
  - Horizon: `UIColor(0.62, 0.76, 0.92)` — pale blue-white Kanto haze
  - Ground: `UIColor(0.22, 0.22, 0.26)` — warm grey concrete
- Affects all 10 Tokyo districts (all use `shibuyaNeon` except Asakusa which uses `sacredSite`)

### POI Mode (replaces ZOOM) — screenshot-verified 2026-07-21

- `ViewPreset.focus` label changed from **ZOOM** → **POI**, icon from `scope` → `mappin.and.ellipse`
- `setViewPreset(.focus)` guard removed — POI mode now activates without a selected building
- `DistrictMiniMapView` shows `MiniPOIListView` (dark scrollable list) when `activePreset == .focus`
- `MiniPOIListView` loads via `CangguPOICollection.load(for: districtId)`, renders all 5 POIs per district
- Callsite in `DiscoverView.districtExploreOverlay` passes `onPOISelected` closure
- Firebase skip-auth fix: `MetaCityApp.init` now guards `FirebaseApp.configure()` behind `!skipAuth` so `SIMCTL_CHILD_UITEST_SKIP_AUTH=1` bypass works correctly

### All 10 Tokyo POI files (5 POIs each, verified against brief) — 2026-07-21

| District   | POIs (in order)                                                                       |
|------------|---------------------------------------------------------------------------------------|
| Shibuya    | Scramble Crossing ★, Hachiko Statue ★, Shibuya 109 ★, Center-gai, Scramble Square    |
| Shinjuku   | Tokyo Metropolitan Govt ★, Kabukicho ★, Shinjuku Gyoen ★, Omoide Yokocho, JR Shinjuku |
| Ginza      | Wako Building ★, GINZA SIX ★, Kabuki-za Theatre ★, Ginza Shopping St, Mitsukoshi     |
| Asakusa    | Senso-ji ★, Kaminarimon ★, Nakamise ★, Asakusa Shrine, Sumida Park                   |
| Akihabara  | Akihabara Station ★, Animate ★, Yodobashi Camera ★, Super Potato, Kanda Myojin       |
| Roppongi   | Roppongi Hills ★, Mori Art Museum ★, Tokyo City View ★, Roppongi Station, Nightlife   |
| Odaiba     | Gundam Statue ★, teamLab Planets ★, Tokyo Big Sight ★, Palette Town, Seaside Park    |
| Harajuku   | Takeshita Street ★, Meiji Jingu ★, Yoyogi Park ★, Omotesando, Harajuku Station       |
| Ikebukuro  | Sunshine 60 ★, Ikebukuro Station ★, Sunshine City ★, Otome Road, Animate Ikebukuro  |
| Ueno       | Ueno Park ★, Tokyo National Museum ★, Ueno Zoo, Ueno Station, Ameyoko                |

★ = featured tier (filled mappin.circle.fill icon)

---

## Date: 2026-07-20

## Recent Changes (2026-07-20)

### 1. View Preset System Overhaul

**Removed:**
- `.ciel` (SURVOL) — full-district overhead view
- `.focus` (ZOOM) — building-tap zoom view

**Added:**
- `.closeDistrict` (QUARTIER) — tighter district framing at 50% horizontal distance, 90% height
- `.poi` (POI) — frames selected POI with context

**Updated Files:**
- `DiscoverViewModel.swift` — ViewPreset enum, setViewPreset(), poiFocusToken
- `DistrictRealityView.swift` — Coordinator update logic, resetToDefaultPosition()
- `DiscoverView.swift` — DistrictRealityView initialization with poiFocusToken

### 2. POI System Restoration

**Tokyo Districts (5 POI each):**
- Shibuya: Scramble Crossing, Scramble Square, Hachiko Statue, NHK Broadcasting, Shibuya Stream
- Shinjuku: Shinjuku Gyoen, Cocoon Tower, Kabukicho Tower, Nomura Building, Hanazono Shrine
- Ginza: GINZA SIX, Kabuki-za Theatre, Ginza Chuo-dori, Itoya Stationery, Ginza Art District
- Asakusa: Senso-ji Temple, Kaminarimon Gate, Nakamise Shopping, Asakusa Shrine, Sumida Park
- Akihabara: Akihabara Station, Animate, Yodobashi Camera, Super Potato, Akiba Cultural Zone
- Roppongi: Roppongi Hills, Mori Art Museum, Tokyo Tower, Roppongi Nightlife, 21_21 Design Sight
- Odaiba: Unicorn Gundam Statue, teamLab Planets, Tokyo Big Sight, Palette Town, Odaiba Seaside Park

**Status:** All Tokyo POI files already present and complete in `MetaCity/Resources/pois_*.json`

### 3. Code Cleaning

- Uniformized naming: `viewFocusToken` → `poiFocusToken`, `lastFocusedBuilding` → `lastFocusedPOIId`
- Removed dead code references to `.ciel` and `.focus` presets
- Updated comments to reflect new OVERVIEW/CLOSE DISTRICT/POI system
- Fixed token tracking in DistrictRealityView.Coordinator.update()

### Tokyo Districts Implemented

All 7 Tokyo districts are now fully integrated with 3D geometry, POI systems, and night mode:

1. **Shibuya** (existing, optimized)
   - Mood: `shibuyaNeon`
   - 3D: modernConcrete + modernGlass dark towers, JR Yamanote rail loop
   - POIs: Scramble Crossing, Scramble Square, Hachiko Statue, NHK Broadcasting, Shibuya Stream
   - Night mode: neon-dense commercial saturation (1.40× window density)

2. **Shinjuku** (new)
   - Mood: `shibuyaNeon`
   - 3D: modernGlass twin towers (Shinjuku Nomura Building 220m, KDDI Building 128m, Shinjuku Monolith 120m), modernConcrete mid-rises
   - POIs: Shinjuku Gyoen, Mode Gakuen Cocoon Tower, Tokyu Kabukicho Tower, Nomura Building, Hanazono Shrine
   - Night mode: 1.40× window density, very low weathering (0.08)

3. **Ginza** (new)
   - Mood: `shibuyaNeon`
   - 3D: modernGlass luxury towers (GINZA SIX), modernConcrete traditional buildings
   - POIs: GINZA SIX, Kabuki-za Theatre, Ginza Chuo-dori, Itoya Stationery, Ginza Art District
   - Night mode: 1.30× window density, pristine facades (0.05 weathering)

4. **Asakusa** (new)
   - Mood: `sacredSite`
   - 3D: traditional wood/plaster buildings, red lanterns, weathered historic fabric
   - POIs: Senso-ji Temple, Kaminarimon Gate, Nakamise Shopping Street, Asakusa Shrine, Sumida Park
   - Night mode: 1.10× window density, moderate Edo-period weathering (0.35)

5. **Akihabara** (new)
   - Mood: `shibuyaNeon`
   - 3D: modernConcrete + modernGlass electronics towers, anime neon facades
   - POIs: Akihabara Station, Animate, Yodobashi Camera, Super Potato, Akiba Cultural Zone
   - Night mode: 1.40× window density, intensified neon/LED (0.08 weathering)

6. **Roppongi** (new)
   - Mood: `shibuyaNeon`
   - 3D: modernGlass Roppongi Hills (220m), Mori Tower Annex (85m), Tokyo Tower base
   - POIs: Roppongi Hills, Mori Art Museum, Tokyo Tower Observatory, Roppongi Nightlife, 21_21 Design Sight
   - Night mode: 1.40× window density, nightlife intensification (0.08 weathering)

7. **Odaiba** (new)
   - Mood: `shibuyaNeon`
   - 3D: modernConcrete waterfront complex, Tokyo Big Sight (58m glass), Palette Town, Gundam statue base
   - POIs: Unicorn Gundam Statue, teamLab Planets, Tokyo Big Sight, Palette Town, Odaiba Seaside Park
   - Night mode: 1.40× window density, futuristic neon (0.08 weathering)

### District Data Files Created

- `MetaCity/Resources/Districts/Akihabara.json` — 5 buildings, 2 roads
- `MetaCity/Resources/Districts/Roppongi.json` — 5 buildings, 2 roads, 1 green zone
- `MetaCity/Resources/Districts/Odaiba.json` — 6 buildings, 2 roads, 1 green zone

### POI Data Files Created

- `MetaCity/Resources/pois_akihabara.json` — 5 POIs (2 featured, 3 standard)
- `MetaCity/Resources/pois_roppongi.json` — 5 POIs (3 featured, 2 standard)
- `MetaCity/Resources/pois_odaiba.json` — 5 POIs (3 featured, 2 standard)

### CityManifest.json Updates

Added 3 new Tokyo districts to the `eastAsia` island:
- Akihabara (anchor: 35.6986, 139.7731)
- Roppongi (anchor: 35.6604, 139.7293)
- Odaiba (anchor: 35.6185, 139.7751)

All use `shibuyaNeon` mood except Asakusa (`sacredSite`).

### 3D Rendering Optimizations (Already in Place)

The existing optimization infrastructure supports all new districts automatically:

- **LOD Batching**: Quadrant-based near/far tier system (4 quadrants per district)
- **Material Pooling**: 50 material instances max (10 variations × 5 styles × 2 modes)
- **Texture Caching**: LRU cache for window textures, roughness maps, normal maps
- **Entity Cache**: LRU eviction, max 12 districts in memory (~60-120 MB GPU each)
- **Facade Detail**: Sub-pixel entities (bands, pilasters, balconies) hidden during orbit
- **Palm LOD**: Palms hidden in orbit mode, revealed in venue mode
- **Vertex Array Reserve**: Pre-allocated geometry arrays per building bucket
- **Normal Maps**: Procedural 1024×1024 tangent-space normal maps per style
- **PBR Materials**: roughness, specular, metallic channels fully configured

### Night Mode System (Already in Place)

- `@Published var isNightMode: Bool = false` in DiscoverViewModel
- Cache key: `"\(districtName)_\(isNight)"` in DistrictRealityKit
- `installLighting` uses `currentIsNight` for sun/fill/sky dome
- Night toggle button (sun/moon icon) in districtExploreOverlay
- Reset `isNightMode = false` on navigation back (DiscoverViewModel.back())

### DistrictRenderProfile Presets (Tokyo)

```swift
case "Shibuya":      .init(nightWindowDensityBoost: 1.40, weatheringIntensity: 0.10)
case "Shinjuku":     .init(nightWindowDensityBoost: 1.40, weatheringIntensity: 0.08)
case "Ginza":        .init(nightWindowDensityBoost: 1.30, weatheringIntensity: 0.05)
case "Asakusa":      .init(nightWindowDensityBoost: 1.10, weatheringIntensity: 0.35)
```

### Build Status

- **BUILD SUCCEEDED** (2026-07-20 13:17)
- Only warnings: nil coalescing on non-optional strings, unused variables (pre-existing)
- No errors
- GoogleService-Info.plist added (placeholder values for build)

### What's NOT Changed (Per Instructions)

- No modifications to DistrictRealityKit.swift
- No modifications to DistrictRealityScene.swift
- No new BuildingStyle enum cases
- No new Mood enum cases
- No mini-map changes (already ultra-sophisticated)
- No POI beacon reactivation (removed per previous logs)

### Architecture Changes

**ViewPreset Enum (DiscoverViewModel.swift):**
```swift
enum ViewPreset: String, CaseIterable {
    case overview      // OVERVIEW — bird's-eye ~61°, districtDistance×0.60
    case closeDistrict // CLOSE DISTRICT — tighter district framing, districtExtent×0.50 horiz, ×0.90 height
    case poi           // POI — frames selected POI with context
}
```

**Camera Presets (DistrictRealityView.swift):**
- OVERVIEW: distance = districtDistance × 0.60, height = distance × 1.10
- CLOSE DISTRICT: distance = districtExtent × 0.50, height = districtExtent × 0.90
- POI: flyToVenue() with nearest building framing or 20% district extent fallback

**Token System:**
- `cameraResetToken` — triggers resetToDefaultPosition()
- `poiFocusToken` — triggers flyToVenue() for POI preset
- `buildingOrbitToken` — triggers 360° building orbit
- `searchFlyToken` — triggers search result fly-to

### Next Steps (If Needed)

1. Replace placeholder district JSON with real OSM building footprints (current files are simplified placeholders)
2. Add district-specific authored JSON files (e.g., `Shinjuku_authored.json`) for custom landmark geometry
3. Tune `DistrictRenderProfile` values per district based on visual verification
4. Add district-specific `facadeProfile` overrides if needed
5. Implement POI beacon entities (currently removed, can be re-added)
6. Add district-specific normal maps (1024×1024 or 2048×2048)
7. Photogrammetry textures for key landmarks (Gundam, Tokyo Tower, etc.)

### Key Architecture Notes

- All Tokyo districts use `shibuyaNeon` mood except Asakusa (`sacredSite`)
- The `shibuyaNeon` mood has the lowest sun elevation (0.22) for long dramatic shadows
- Night emissive boost for `shibuyaNeon` is 1.30× (densest in app)
- Sky colors for `shibuyaNeon`: deep indigo zenith, electric magenta-pink horizon, near-black asphalt ground
- District data is immutable post-decode — caches are valid for app lifetime
- All geometry builds on main actor (`@MainActor` constraint from RealityFoundation)
- MeshResource.generate is NOT @MainActor but called from main actor context

---

## Tokyo building heights — Project PLATEAU (2026-12-16)

- Tokyo heights: for seven districts the heights that OpenStreetMap lacks come from Project PLATEAU (MLIT Japan,
  `bldg:measuredHeight`, licence PDL 1.0, credit on the info card in `web/index.html`). `tools/fetch_plateau_heights.py`
  reads only the building files of the districts' survey cells out of the 4.5 GB zip by byte ranges (143 MB);
  `tools/build_plateau_heights.py` matches each PLATEAU footprint to the app's building (half of its area, a similar
  size) and writes `tools/plateau_heights.json`, which `build_web_data.py` applies to buildings whose height is only
  estimated. A district is kept only if its OSM-tagged heights agree with PLATEAU: Ikebukuro, Ueno and Odaiba are not
  (their district files lack many buildings), they stay estimated. The app's own JSON files are not touched.
