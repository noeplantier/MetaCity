# The towns of the Island Story

One engine plays every town. What makes a town itself is in its own folder here, five JSON files, and nowhere in the code:
`web/island/js/cities.js` reads them, checks them (`check`) and puts them together (`assemble`). A town that breaks a rule says so in
the console, and `node --test tools/test_island.mjs` fails.

The houses, streets, trees, water and relief are **not** here. They are the district's own (`web/island/data/<Town>.bin`, built from
OpenStreetMap by `tools/build_web_data.py`), the same as in the viewer. A quarter too far from its town to walk to has a ground
that only the story opens (`web/island/data/story/<Quarter>.bin`, built by `tools/build_story_grounds.py`): see “A quarter of a town”.

Coordinates are metres from the district's anchor: `x` to the east, `z` to the **south**. A heading is in radians, 0 to the
north, a quarter turn (1.57) to the east.

| File | What it says |
| --- | --- |
| `city.json` | bounds, arrival, coast, land, light, animals, how busy and untidy the streets are, who one meets, events |
| `places.json` | the places: what each is, where, when it is open, what one does there; small deliveries; vehicles one may take |
| `people.json` | neighbours, regulars, people of the scenery, what the town says of itself |
| `scene.json` | what stands at each place, and where people sit, work or watch |
| `quests.json` | the missions |
| `streets.json` | only with a `streets.plan`: the lines of its streets by rank, written by `tools/story_streets.py` |

## city.json

- `id`, `name`: the district (`web/island/data/<id>.bin`), and what people call it; `short`, for the header, when that is too long there.
- `area` `{minX, maxX, minZ, maxZ}`: the town's own part: where its people, its places and its best map are. The player goes past it, to the end of all the ground that is drawn (`web/island/js/roam.js`). `start` `{x, z, yaw}`: where one arrives.
- `coast`, left out in a town that has no sea in its area: `faces` (`west`, `southwest`, `south`, `southeast`, `east`,
  `northeast`, `north` or `northwest`: where the open sea is; the sun sets over a western one), `surf` (metres of foam nobody walks in), `sand` (metres of beach), and either `sea`
  `[x, z]`, one point of the open water (the shore is then found in the district's own water, rivers left out), or `line`, a
  measured shore `[z, x]` from north to south with the sea to its west.
  - `reef`, 60 to 900 metres: how far out a reef lies. The swell breaks there and the water before the beach is a calm, clear
    lagoon. Left out, the swell comes in to the beach. `tone`: the colour of the sand.
  - `piers`: groynes one walks out on, each a line of points. No boat goes through one.
  - `breaks`, 20 to 60 metres, for an open beach (never with a `reef`): that far out the waves stand up, then break and climb
    the sand (`web/island/js/breakers.js`). `river`: water that is nowhere further than this many metres from a bank is a river, not the
    sea, when the shore is looked for.
  - `strand`, metres of bare sand down to the water, whatever the map leaves between (7 behind a reef or where waves break). 0, with
    `breaks`, is a coast without a beach: where the land behind it is high, it ends in a cliff (`web/island/js/cliffs.js`), from the
    relief of the island. Nobody walks off its edge; one gets down and up again anywhere (`web/island/js/brink.js`). The waves then
    break on the reef before it.
- `of`, `ways`: a quarter and the roads between quarters, told below.
- `anchor` `[latitude, longitude]`, only for a quarter without a ground of its own (told below): what its metres are counted from.
- `laid` `{sand: [ring, …], paved: [ring, …]}`, only there: outlines `[[x, z], …]` of open sand and of paved squares the map
  leaves out. Nothing is planted or walled in on them.
- `port`, a harbour one leaves from: `id` (in `web/island/data/boats.json`), `desk` and `gate` `[x, z]` (where tickets are sold,
  and checked), `walk` (the way the passengers walk), `out` (the way out to sea, for every boat), `berths` `[{line, at, heading,
  root, step, paint}]`: which line leaves from it, where its boat lies and which way its bow points, where the finger begins,
  where one gets on. A unit test sails the whole day and wants no two hulls closer than 3 m.
- `beach`: what the district's own beach has too much of. `none`, the names left out (`boards`, `surfer`, `rider`, `jukung`…),
  `shade`, the share of its parasols that are kept.
- `horizon` `[[bearing, degrees high]]`, 24 points at most, bearings going up from 0 (north): the far land seen over the sea.
- `land`: what grows where nothing is built: `grass`, `rice` or `scrub` (dry limestone: thorn trees, low bushes, no stream, no paddy).
- `ambiance`: `light` (`day`, `golden`, `evening`: the sky one arrives under), `tint` of the page, `sound`. `golden`: whose low
  sun it is, the evening's (`golden`, when left out) or the morning's (`dawn`, over an eastern sea).
- `fauna` `[{kind, at: [x, z], n, r, coat}]`: dog, chicken, bird, dragonfly, fish. `coat`: its colour, one of its kind's own when left out.
- `streets`: every number must be there, and none that nobody reads.
  - `traffic` (1 is what the length of the streets calls for): `vehicles`, `parked`, `people`.
  - `disorder`: `scooterTurn`, `scooterStray`, `vehicleIrregularity`, `stallGoods`, `merchandise`, `petrol`, `gatePaving`,
    `construction`, `furniture`, `banners`, `litter`: told one by one at the top of `web/island/js/disorder.js`.
  - `living`: `dogs`, `sellers`, `stools`, `benches`, `talkers`, `riders`, `attendants`, `workers`, `walkers`, `crossings`,
    `calls`, `evening`: told at the top of `web/island/js/streetlife.js`.
  - `plan`, only where the streets are told apart (Canggu): for each rank (`main`, `shops`, `beach`, `lane`, `gang`), `names`
    of its streets, `pavement` (metres, 2.5 at most, none when left out) and `shops` (the share of its open frontage that has
    some). `python3 tools/story_streets.py` writes the lines of those streets into `streets.json`, from the district's own
    data: run it again after changing the names. The width of each rank is in `web/island/js/roads.js`.
- `population`: `visitors`, their share among the strangers of the streets, in tenths; `kin`, how many of each kind of people
  one meets there (ids of `KIN` in `web/island/js/looks.js`, a weight for each, the usual one when left out); `most`, how many
  different people the town has (20 to 80, 50 when left out).
- `moments`: what happens in the streets by itself (`js/moments.js`). `every` and `first`: [least, most] seconds between two scenes and
  before the first; `kinds`: how likely each is against the others, 0 for never: `dispute`, `reunion`, `party`, `dancers`, `nomads`,
  `creators`, `leavers`, `brawl`, `gila`. Left out, a town has the usual mix, without `gila`.
- `events` `[{id, name, when: [skies], procession?}]`. A `procession` has `path`, `porters`, `gap`, `speed`.

## places.json

`places` is a list, and its order is the one of the phone:

- `id`, `name`, `kind` (`PLACE_KINDS` in `cities.js`: the words that ask for it, and its mark on the map), `x`, `z`.
- `called`, when people have other words for it than its name: `["la digue", "jetée"]`.
- `source`: `osm:way/<number>` for a place OpenStreetMap has (the test finds it in the district's data, near these metres and
  under this name), the `https://` page that publishes where it is, with `geo` `[latitude, longitude]` as given there, or
  `game` for one that is made up. **Never a real business as a made-up one, and no brand names**: use a
  generic label.
- `interaction`: `visit`, `store`, `table`, `motors`, `gym`, `till`, `sleep`, or one of the activities `pray`, `gamelan`,
  `rice`, `kite`, `fish` (one of each a town, with `r`, how near one must be; `yaw`, which way one faces to pray).
- `hours`: `[from, to]` in hours of the day, or `null` when nobody knows. Do not guess those of a real place.
- `shown`: where one is told of it: `talk` (people one asks), `phone` (destinations), `map`.
- `haunt` `{name, r}` (and `x`, `z` when it is not the place's own point): regulars go there, and `name` says so: « au marché ».
- `store`: `keeper` (someone of `people.json`), `what`, `text`, `r` and `label` (0: no counter to walk up to), `dear` (1 is
  the usual price), `goods` (ids of `GOODS` in `web/island/js/economy.js`), `clothes` (`all`, or a list), `sign`, `staff`, `coach`,
  `menu` (ids of `SERVED` in `web/island/js/stores.js`: the card of a house that has its own).

`errands` `[[from, to, what, giver, taker]]`: parcels to carry between two places.
`vehicles` `{id: [type, x, z, yaw, paint, more]}`: `bike`, `scooter`, `jukung`, `kayak` or `speedboat`. The ids are kept in the
saves: never rename one. `more` is `{hire, from}` for one that is hired: its price, paid once, and who is paid. Leave two
metres between it and where people stand, or the button will speak to them instead.

## people.json

- `neighbours`: `id`, `name`, `role`, `x`, `z`, `face`; `routine` (`{work: true}`, or `{to: [dx, dz], rest}` to walk to and
  fro); `tone`, their body and clothes (`role` gives the gestures: elder, vendor, guide, youth, fisher, shaper or leader;
  `pattern` the cloth: batik or poleng); `ambient`, two lines said in passing; `talk`, what a tap on them opens; `soul`, who
  they are when one talks freely: `job`, `does`, `from`, `temper` `[warm, calm, curious, busy]`, `likes`, `bores`, `ties`
  `{id: [relation, how close, what they say of them]}`, `about` `{subject: line}` (subjects: `SUBJECTS` in `web/island/js/souls.js`).
  Some also have `introduces`, ids of people whose names one learns on meeting them (one calls the others by what they do until
  they say their name), `gauge` (0 parahyangan, 1 pawongan, 2 palemahan: what they judge by), `shop` `{goods, dear, zone, hello}`,
  `fuel` `{reach, boat, out}`, `thanks` (`temple`: one gives for the temple instead of a tip, `none`: neither) and
  `guards` (looks after the temple).
- `regulars`: people with a day of their own: `outfit` (an id of `WARDROBE`), `haunt`, the ids of three places for the day,
  the golden hour and the evening, `loves` (what they would rather do), `wear` (`top`, `bottom`, `accent` and `hairColor` as
  colours, `gear`, `old`: what is their own on that outfit), and the same fields as a `soul`. With `own: true`, `wear` may say
  much more, for someone known from afar: skin, eyes, hair (`crop`, clipped at the sides…), beard (`thick`, a dense one…),
  glasses, hat and its brim, chain, flower, print, `sweat` for a sweatshirt, `denim` for washed jeans, `watch` (the colour of its
  strap), `shape` `{fat, muscle}`, `tall`… (`OWN` in `web/island/js/cities.js`).
- `extras`: people of the scenery, who do not move. `experts` `{subject: id}`: who to send a question to.
- `sayings`: what anyone here answers: `where`, `price`, `hungry`, `eaten`, `advice` `{day, golden, evening, dawn}`, `clothes`;
  `host` and `hostEaten` for who keeps the warung. In a town with no warung, `feeds` is the neighbour who sells something to eat.
  Nobody is given a line with their own name in it.

Give `"real": true` to whoever carries the first name of somebody real: they talk, dance and laugh, and are never part of a fight.
Nobody here is anyone real, and nobody stands for a nation. The house and the regulars of put.in (Biaung) carry the first names of
people who agreed to it (`web/island/data/clearances.json`); their faces, words, habits and stories are made up. One of them has the
haircut, the beard and the clothes of a photo given for that: the face is the game's own, and the photo is not in the repository.

## scene.json

- `sets` `[{place, things: [[model, x, z, yaw, accent, more]]}]`: what stands there. `@stall` and `@gym` are kits
  (`web/island/js/kits.js`). A `scooter` or `parked_van` one may drive away needs `{"id": "p<number>"}`, kept in the saves. `more` may
  also have `y` (metres off the ground), `scale`, `text` (what a `road_sign` says, in capitals: `web/island/js/signs.js`; for `signpost_beach` its boards from the top down, `|` between two) and `sign`, an
  id of `web/island/data/clearances.json`: the house's real sign (`<model>_own`) only once it is cleared there, a plain one until then.
  `palm`, `frangipani`, `ketapang` and `palem` grow where they are put, even in a clearing.
  A harbour's things are in `web/island/js/boatware.js`; three of them are written on, with `text`: `boat_board` (`TO;HOURS/TO;HOURS`),
  `boat_gate` and `berth_sign` (`NUMBER;TO`).
- `spots` `[[place or places, what one may do, x, z, facing, more]]`: where regulars settle. `@@stools`, `@@gym` and `@@seats`
  (every seat of the furniture within that place's `haunt`: `SEATS` in `web/island/js/kits.js`) are ready made. `more`: `who`, the only
  ones it is for; `seat`, how high one sits; for a seat one may eat at, `top` (the height of the table or counter before it) and
  `reach`, or `board` `[x, z, height]`, the low table beside it; `back`, how far one leans back, in radians; `label`, what the
  button says; `me` and `they`, what one says of it. A town without spots has no regulars; it is played all the same.
- `lines` `{name: [[x, z], …]}`: ways that rows and people follow, such as a promenade.
- `rows`: what the town sets out along a line, as one plants trees or draws boats up: `what` (a model, a plant, or several to
  take turns), `along` (a line, or its name) and `span` (from and to, in metres of it), `every`, `aside` (metres to its right,
  from and to; negative to its left), `turn`, `loose`, `gaps`, `size`, `paint`, `room`, `afloat`, `over`: told at `setOut` in
  `web/island/js/seafront.js`. What would stand in a house, on a way or in another thing is left out.
- `promenade` `{line, wide, bikes, runners}`: who rides and runs along one of the `lines`: how many by day, in the low sun and
  in the evening.
- `levels` `[[x, z, r]]`: shelves levelled for what is built on a slope, `r` metres around a point; the ground runs into them over nine metres.
- `surf` `{at: [x, z], n: [day, low sun, evening], long}`: who surfs the waves off the shore nearest to `at`, over `long` metres of it, only
  where the coast has `breaks` (`web/island/js/surfers.js`). `cliff_deck` and `cliff_stairs` (`web/island/js/surfware.js`) go on the edge of a
  cliff, their back to the land: one walks out on the deck, and takes the stairs down.
- `lawns` `[ring, …]`: outlines `[[x, z], …]` of grass that the map leaves out, drawn over the sand; no tree is planted there.
- `clearings` `[[x, z, r]]`: kept free of trees and street things. `sacred` `[{x, z, hw, hd}]`: no vehicle, no fight.
  `solids` `[{x, z, r}]`: what one cannot walk through.

## quests.json

A list of three missions or more: `id`, `title`, `giver`, `hint`, `reward`, `thanks`, `after`, `harmony` (how the three gauges
move), `pay` for a paid errand, two or three `steps` (`talk`, `goto`, `photo` or `return`, each with a `target`) and one
`choice` at the end. `checkQuests` in `web/island/js/story-quests.js` says what each needs.

## names.json

`[[name, class, [x, z, x, z, …]], …]`: the street names written on the map, along the street; class 3 for a road that carries
through traffic, 2 for a street, 1 for a lane. Written by `python3 tools/story_names.py`, from the names OpenStreetMap has in the
district's data. Do not write one by hand.

## A quarter of a town

A quarter is one more folder, with the same files, for a part of a town that is too far to walk to. Its `city.json` says
which town it is `of`; one leads one life in all of them (purse, friends, health, own scooter: `LIFE` in `web/island/js/quarters.js`),
while each keeps where one stands in it, its missions and its vehicles. So nobody may have the id of somebody of another quarter.

`ways` `[{to, name, by, km, x, z, r, there}]`, in both `city.json`s: the road out begins `r` metres around `x`, `z`; it is `km`
long, `by` such a road, and one comes in at `there` `[x, z, heading]`, beside the other's own way out. By the sign of the road
one calls a driver, or drives on.

Its id goes in `QUARTERS` (`web/island/js/main.js`) with its town's, whose light it has, and its ground is one of two:

- its own (`own: true`; Biaung): `python3 tools/build_story_grounds.py` (what it reads is told at its top);
- the island's (Pelabuhan): no file at all. Its houses, streets and jetties are those of `web/island/data/bali/` round its
  `anchor`, on level ground, up to its `area`. Its street names: `python3 tools/story_names.py <quarter> --lines <file>`, with
  the `lines.jsonl` that `tools/extract_bali.mjs` writes.

## clubs.json (data/clubs.json, one for the whole island)

The great places one walks into: beach clubs, a cantina, a street of the night. `js/clubhouse.js` builds them with the ground they stand on, in a town or
out in the country; `js/clubs.js` puts them on the map. A plan counts in metres from its middle: `u` to the right of someone who
comes in from the front, `w` towards the front, `y` up from the lowest floor; angles in degrees, 0 looking to the front, 90 along `u`.

- `at` latitude and longitude of the middle, `turn` the heading of the front, `half` half its size, `door` `[u, w, deg]` where one
  arrives and looks in, `what` and `text` for the map, `front` metres kept free before the door, `after` the entry of `clearances.json` whose real name it would bear once cleared (`invented: true` instead for a place made up from end to end), `clear` circles without grass `[u, w, r]`.
- `floors` `{ at: [u, w, long, deep], y, made: "tile" | "slab" (planks if left out), colour, kind, keeper: [u, w, deg] }`: each is a
  room. The lowest `y` that keeps every floor clear of the land is found by itself. `stairs` `[u, w, wide, long, y0, y1, up, colour]`.
  Over the void a floor is `hung` (how thick it is), on `struts`, beams `[u, w, y, u, w, y, r, colour]` into the rock; `shelf` circles
  `[u, w, r]` where the edge of a cliff (`js/cliffs.js`) is as flat as the floor on it. The light of a room: `tint` its colour `[r, g, b]`
  after dark, `reach` how far it goes, `shut: true` when daylight does not come in; `word` which of the trades of `js/streetlife.js` its
  people talk of, `name` what the room is called.
- `pools` `{ ring, y, swim: [[u, w, half long, half wide, deg]] }`; `walls` `[u0, w0, u1, w1, foot, top, how, …]` with `how` one of
  `boats`, `cane`, `drift`, `rail`, or a colour for plaster, then its arches `[along, wide, high, sill]`.
- `posts`, `roofs` (`thatch`, `shingle`, `vault`, `flat`; `along: "w"` turns the ridge), `blocks`, `things` and `rows` (names of
  `js/stock.js` and `js/clubware.js`), `lines` hung from one point to another, `boards` (`js/signart.js`), `lamps`, `bars`, `plays`
  (`js/haunts.js`), `folk` (who is there, `hours`, `seat`, `y` below 0 in the water; a `waiter` brings what is asked for from a chair or a bed, `js/bars.js`), `spots` for the town's own people, `palms`.

- `lamps` `[u, w, y, tint]`, the colour left out for an ordinary warm one; a thing or a row that takes a `paint` (0 to 1) has it last: which
  colour a tube, a lantern or the screen of a cabinet glows in.
- `night`: a lane that comes alive in the evening (`js/nights.js`, words in `js/night-words.js`). `minder` `[u, w, deg]` where whoever minds
  its door stands, `doors` places in its rooms from where somebody comes out, `spots` places in the lane where a scene may be held.

`node --test tools/test_island.mjs` checks the plans, `node tools/story-clubs.mjs web/island` walks through them, `node
tools/story-night.mjs web/island` spends an evening in the lane.

## parkings.json (data/parkings.json, one for the whole island)

The car parks, one a town, each under a sign of its own. `js/parkyard.js` builds them with the tools of `clubhouse.js`, on the land
as it lies: nothing in them has a floor, and every height is counted from the ground under it. `js/lots.js` says which bays are
taken, works the barriers and the tickets; `js/parking.js` has the attendant ask what the sign says. A plan has the fields of a
club that make sense outdoors (`at`, `turn`, `half`, `door`, `front`, `walls`, `posts`, `roofs`, `things`, `rows`, `boards`,
`palms`; `lamps` count from the ground), and:

- `ground` `asphalt`, `paving`, `dirt` or `sand`; `paved` its outline; `drives` `[u, wide]`, the ways in over the verge, as long as the street is far.
- `bays` rows `[kind, u, w, u, w, how many, which way the noses point]`, `kind` being `m` a scooter, `c` a car, `b` a van; the lines
  round them are painted by themselves. `arrows` `[u, w, deg, size]` and `hatch` `[u, w, long, deep, bands]` are painted too.
- `gates` `["in" | "out", u, w, deg, long]`: where an arm is hinged and which way it lies. Where there are gates one takes a ticket
  and pays on the way out (the first minute is free, and without money somebody lifts the arm after seven seconds); where there are
  none, the attendant (`minders` `[u, w, deg]`) comes and asks.
- `rate` rupiah for a `scooter`, a `car`, a `minibus`: the same as on the board (`tarif` in `js/signart.js`; a test compares them).
- `busy` `[from, to]`, the full hours: the bays fill by the player's own clock, and one in five always stays free. The cars are
  parked ones of the town's traffic, moved there: their list keeps its length and its order, which saved games count on.

Four stand where OpenStreetMap draws a car park; in Seminyak the map has none of that size, and the valet's is on free ground.
`node tools/story-lots.mjs web/island` parks in each of them (`LOTS=Kuta` for one alone).

## boats.json

`web/island/data/boats.json` has the harbours, the lines, their hours and their fares. All of it is made up, to be changed there:
no company, no real timetable, no real price.

- `harbours` `{id: {name, short, at: [latitude, longitude], town?, land?}}`: with a `town` one plays in, `land` `[x, z, heading]` is
  where one steps ashore; without, one lands on the open beach nearest to `at`.
- `lines` `[{id, from, to, minutes, fare, first, last, every, back}]`: a boat each `every` minutes (an hour at least) from `first` to
  `last`, by day; `back` the hours of the other way. A ticket is there and back.
- `onward` `[{name, by, how}]`: an island no boat goes to straight from here, the harbour one changes at, and what one is told.

## Adding a town

1. Its district must be in `web/data/` (`tools/build_web_data.py`).
2. Make the folder and its five files, then `python3 tools/story_names.py <town>` for the names; put its id in `STORY_TOWNS` (`web/js/main.js`), and `node tools/island_files.mjs` to have its files kept.
3. `node tools/test_web.mjs` says what is wrong, then `node tools/story-towns.mjs` plays it once it has a line there.

## monuments.json (data/monuments.json, one for the whole island)

Each monument is written like a club, in metres from its middle, and is built by js/monuments.js:

- `at` [lat, lon], where OpenStreetMap has it; `turn`, the compass bearing it looks to; `round`, the metres of ground it takes: less than the
  road round it leaves, or the road would run into it; `lawn`, metres more without a tree.
- `finish`: what it is made of, `andesite`, `paras`, `white`, `bronze`, `copper`, `painted` or `candi`.
- `works`: the sculptures, `{ work, at: [u, y, w], turn, size, tall, made }`. `work` is a file of assets/monuments, `size` how many times the two metres
  of a figure, `tall` stretches it upwards, `made` gives it another finish.
- `drums`, round steps: [u, w, radius, height, radius, height, sides, colour, material, solid]; `blocks`, `floors`, `stairs`, `pools` as in clubs.json. A pool
  has a line round it nobody steps over, but for one that is `open`; `fence`, more such lines.
- `after`: the real name in clearances.json. It shows only once its makers agreed.
- `seen`: from how many metres it is drawn, when that is more than the ground near by.

A memorial (`what: "Memorial"`) gets no scene, no seller and nothing to do.

