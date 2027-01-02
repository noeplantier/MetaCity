// Island Story: a walk through a Bali town in the third person. Three errands, its neighbours, three gauges (Tri Hita
// Karana), one save per town. The town itself, its places and its people come from its own folder (cities.js): nothing here
// knows which one it is. The interface and the map are drawn on two small 2D canvases laid over the viewer; the 3D places
// and people load after the start (models.js), and flat drawings stand in for whatever does not. Nothing needs a server.
import { SAVE_KEY, LEGACY_SAVE_KEY, BEFORE_KEY, LEGACY_TOWN, GAUGES } from './story-data.js';
import { Coast, Inland } from './coast.js';
import { WIDTH } from './traffic.js';
import { drawPerson, drawProp, pill, NEAR, Crew, gait } from './characters.js';
import { Drive, pave } from './drive.js';
import { Bazaar, LOW, purse, rp } from './economy.js';
import { Drunk, sobriety } from './drunk.js';
import { Wellbeing } from './wellbeing.js';
import { shapeOf, vitals } from './vitals.js';
import { Play, habits, KEEP_OPEN } from './activities.js';
import { Fauna, Soundscape, drawAnimal, beasts, garden, plants, SOLID_ANIMALS } from './animals.js';
import { Kennel } from './kennel.js';
import { MACAQUES } from './macaques.js';
import { CATS } from './cats.js';
import { Atlas } from './atlas.js';
import { Chart } from './chart.js';
import { MiniMap } from './minimap.js';
import { Notices, lasts } from './notices.js';
import { Vision } from './vision.js';
import { Hud } from './hud.js';
import { Watch } from './kulkul.js';
import { Wardrobe } from './wardrobe.js';
import { figureOf, outfit } from './cast.js';
import { Folk } from './folk.js';
import { Together } from './together.js';
import { Accident } from './accident.js';
import { Manners } from './manners.js';
import { Rescue } from './rescue.js';
import { Thieves } from './thieves.js';
import { Dares } from './dares.js';
import { DARES, records } from './daring.js';
import { Studio } from './studio.js';
import { States, states } from './states.js';
import { Minds } from './minds.js';
import { Mingle } from './mingle.js';
import { Uproar } from './uproar.js';
import { Feelings } from './feelings.js';
import { Haunts } from './haunts.js';
import { Tunes } from './tunes.js';
import { Handover, aside, faced } from './handover.js';
import { Doors } from './doors.js';
import { Brush } from './brush.js';
import { City, cityLife } from './city.js';
import { HOME, LIFE, gathered, joined, moved, parted, place } from './quarters.js';
import { Bonds, social } from './bonds.js';
import { Lives } from './lives.js';
import { plain, understand } from './parley.js';
import { TalkBox } from './talkbox.js';
import { EASY, RUN, WALK } from './gait.js';
import { held, LASTS } from './gestures.js';
import { Talents } from './talents.js';
import { Crowd, Population } from './crowd.js';
import { Streetlife } from './streetlife.js';
import { Promenade } from './promenade.js';
import { Obstacles } from './obstacles.js';
import { Engaged, Watchdog } from './engage.js';
import { Pickup } from './pickup.js';
import { Roam, STEP, reachOf } from './roam.js';
import { Bodies, CORE } from './bodies.js';
import { Brink } from './brink.js';
import { Surfers } from './surfers.js';
import { afoot, grade } from './slopes.js';
import { Haptics } from './haptics.js';
import { hands, inApp } from './shell.js';
import { Lens, CLOSE } from './lens.js';
import { Pad } from './pad.js';

const STEADY = { pace: 1, run: true };                   // how one walks when nothing is the matter

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
const LIGHT = { day: 1, golden: 0.8, evening: 0.3 };      // how bright foam is under each sky
const RADIUS = 0.5;               // the character's body, along a house
const BODY = 0.3;                 // and past anything else
const REACH = 3.8;                // how close one stands to talk
const HEIGHT = 1.72;              // metres
// a wide screen's lens is 60 degrees where it was 50: the camera steps in by as much, so the character keeps their size
const STEP_IN = Math.tan(25 * Math.PI / 180) / Math.tan(30 * Math.PI / 180);
const CORAL = '#ff7f61', SAND = '#f3e6c8', LEAF = '#6fcf8b', SAFFRON = '#e8a21f';
const RING = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
const MUTE_KEY = 'mc-story-mute';                           // M mutes the town's sounds; the choice is kept
const MOOD_KEY = 'mc-story-mood';
const MOODS = { day: 'day', golden: 'golden hour', evening: 'evening' }, FROM_DAWN = { golden: 'dawn', day: 'day', evening: 'evening' };      // a town that looks east begins with the dawn
/// The flat drawing that stands in for a model of the scenery that could not be loaded.
const ICONS = { candi_bentar: 'offering', meru: 'offering', tedung: 'banner', penjor: 'banner', lantern_post: 'banner', string_lights: 'banner', stall: 'basket', jukung: 'jukung' };
const TILL = { name: 'Cash machine', role: 'Game money', x: 0, z: 0, till: true };
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turnTo = (from, to, k) => from + (((to - from + Math.PI) % TAU + TAU) % TAU - Math.PI) * clamp(k, 0, 1);

// ---------------------------------------------------------------------------------- drawing

function wrap(ctx, text, width) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && ctx.measureText(line + ' ' + word).width > width) { lines.push(line); line = word; } else line = line ? line + ' ' + word : word;
  }
  lines.push(line);
  return lines;
}

/// Where a name `w` wide goes over the head at (x, top) of a screen `limit` wide: above the names it would lie on, or just below the
/// HUD's edge, never far from its head. `taken`: those boxes as {l, t, r, b}, a name's with `name`. `sought`: one the story sends
/// to, who steps out from behind the HUD even further.
export function namePlace(x, top, w, limit, taken, sought = false) {
  const left = x > 0 && x < limit ? clamp(x - w / 2, 4, Math.max(4, limit - w - 4)) : x - w / 2;
  let at = top, down = false;
  for (let k = 0, on; k < 6 && (on = taken.find(r => left < r.r && left + w > r.l && at < r.b && at + 20 > r.t)); k++) { down ||= !on.name; at = down ? on.b : on.t - 20; }
  if (Math.abs(at - top) <= 48) return { left, top: at };
  if (!sought || x < 0 || x > limit) return { left, top };
  const spot = bubbleSpot(x, top, w, 20, limit, taken);
  return Math.abs(spot.left - left) + Math.abs(spot.top - top) < 150 ? spot : { left, top };
}

/// A name over a head, `lift` pixels above the feet at (x, y); `taken` as above, and its own box joins them.
function tag(ctx, text, x, y, lift, style, taken = [], limit = 1e5) {
  ctx.font = '600 12px -apple-system, system-ui, sans-serif';
  const w = ctx.measureText(text).width + 16, { left, top } = namePlace(x, y - lift - 20, w, limit, taken, style === 'quest');
  taken.push({ l: left - 2, t: top - (style === 'quest' ? 28 : 2), r: left + w + 2, b: top + 22, name: true, sought: style === 'quest' });      // the diamond stands on the one to find
  ctx.fillStyle = style === 'quest' ? CORAL : 'rgba(7, 44, 50, 0.84)';
  pill(ctx, left, top, w, 20, 10); ctx.fill();
  ctx.fillStyle = style === 'quest' ? '#2b1108' : SAND;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, left + w / 2, top + 10);
  return { x: left + w / 2, top };
}

/// Where a bubble of size w by h goes: centred over its speaker, or, when that lands under the HUD
/// (`avoid` holds screen rectangles as {l, t, r, b}), beside the element in the way, or below it.
function bubbleSpot(x, top, w, h, limit, avoid) {
  const hits = (left, t, r) => left < r.r && left + w > r.l && t < r.b && t + h > r.t;
  const home = clamp(x - w / 2, 8, limit - w - 8);
  const lefts = t => [home, ...avoid.flatMap(r => [r.l - w, r.r]).map(l => clamp(l, 8, limit - w - 8))]
    .filter(left => !avoid.some(r => hits(left, t, r)))
    .sort((p, q) => Math.abs(p + w / 2 - x) - Math.abs(q + w / 2 - x));
  for (const t of [top, ...avoid.map(r => r.b).filter(bottom => bottom > top).sort((p, q) => p - q)]) {
    const [left] = lefts(t);
    if (left !== undefined) return { left, top: t };
  }
  return { left: home, top };
}

const NOBODY = [];
function bubble(ctx, text, x, y, limit, avoid) {
  ctx.font = '500 12.5px -apple-system, system-ui, sans-serif';
  const lines = wrap(ctx, text, 168), w = Math.min(190, Math.max(...lines.map(l => ctx.measureText(l).width)) + 20);
  const h = lines.length * 16 + 12, { left, top } = bubbleSpot(x, y - h - 8, w, h, limit, avoid);
  ctx.fillStyle = 'rgba(247, 238, 214, 0.96)';
  pill(ctx, left, top, w, h, 12); ctx.fill();
  const base = clamp(x, left + 16, left + w - 16);          // the tail leans toward the speaker when the bubble stepped aside
  ctx.beginPath(); ctx.moveTo(base - 6, top + h - 1); ctx.lineTo(clamp(x, base - 22, base + 22), top + h + 7); ctx.lineTo(base + 6, top + h - 1); ctx.fill();
  ctx.fillStyle = '#17383d'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, left + 10, top + 7 + i * 16));
  return { l: left - 4, t: top - 4, r: left + w + 4, b: top + h + 10 };
}

// ---------------------------------------------------------------------------------- the game

export class Story {
  /// `town`: as cities.js puts it together.
  constructor(world, town) {
    this.w = world;
    this.lens = new Lens();                               // where the camera has room
    this.roam = new Roam(this);                           // steps, walls and water
    this.brink = new Brink(this);                         // cliffs
    for (const part of this.stand(town)) part();
    this.keys = new Set();
    this.cam = { yaw: 0, pitch: 0.3, dist: 7.5 };
    this.pose = { eye: [0, 5, 0], target: [0, 1, 0] };
    this.phase = 0;
    this.mapAt = 0;
    this.hud = [];
    this.hudAt = -1e9;
    this.savedAt = 0;
    this.talking = null;
    this.near = null;
    this.s = this.load();
    this.heading = this.s.yaw;
    this.cam.yaw = this.s.yaw;
    this.now = performance.now();
    this.drive = new Drive(this);
    this.bazaar = new Bazaar(this);
    this.drunk = new Drunk(this);
    this.atlas = new Atlas(this);                         // the big map, and the green pin
    this.small = new MiniMap(this);
    this.board = new Hud(this);                           // what the interface shows, and when
    this.watch = new Watch(this);                         // the five kulkul
    this.wardrobe = new Wardrobe(this);                   // who is played, and in what
    this.social();                                        // what people think of the visitor
    this.inner = new Minds(this);                         // what goes on in their heads
    this.folk = new Folk(this);                           // everyone one talks with
    this.together = new Together(this);                   // what one does with them besides talking: a dance, a quarrel
    this.accident = new Accident(this);                   // what happens when something on wheels and they meet
    this.bodies = new Bodies(this);                       // nobody walks through anybody
    if (new URLSearchParams(globalThis.location?.search || '').has('debug')) import('./overlay.js').then(({ Overlay }) => { this.overlay = new Overlay(this); });       // what one runs into, drawn
    this.manners = new Manners(this);                     // how those one does not know take what one does
    this.brush = new Brush(this);                         // the hand that goes along what one walks by
    this.obstacles.doors = this.doors = new Doors(this);  // gates, the doors of shops, whoever answers a knock
    this.handover = new Handover(this);                   // money, a bag, a hand
    this.states = new States(this);                       // the sun, the heart, and what one should not have swallowed
    this.thieves = new Thieves(this);                     // small hands that want what one has
    this.dares = new Dares(this);                         // the races, the chases, the leaps
    this.studio = new Studio(this);                       // a camera of one's own, for pictures and the trailer
    this.rescue = new Rescue(this);                       // the ambulance, for whoever is hurt
    this.uproar = new Uproar(this);                       // and how long the street stays angry
    this.mingle = new Mingle(this);                       // what they have to say to each other
    this.feelings = new Feelings(this);                   // and what shows of it on a face
    this.minds();
    this.city = new City(this);                           // the wallet, the shops, the warung's tables, the rides, the errands
    this.engaged = new Engaged();                         // the one thing one is in the middle of
    this.pickup = new Pickup(this);                       // what the errands put in one's hands
    this.guard = new Watchdog(() => this.unhold());       // should something never let go
    this.thanked = new Set();                             // errands already thanked for
    this.saidUntil = this.speakUntil = this.leaving = 0;  // whose turn it is to speak, and when the panel closes by itself
    this.notices = new Notices(this); this.vision = new Vision(this);      // what one is told, on the phone; what the body feels, in one's eyes
    this.body = new Wellbeing(this);                      // hunger, thirst, breath, sleep, and what training does
    this.talents = new Talents(this);                     // what the one played does better than anybody
    this.playerTone = this.attire(this.wardrobe.choice);
    this.makeStage();                                     // the town's 3D places
    this.sound = new Soundscape(this.town.ambiance.sound);
    this.sound.muted = this.w.store.get(MUTE_KEY) === '1'; this.tunes = new Tunes(this);
    this.haptics = new Haptics(() => this.drunk.calm); this.hand = what => this.haptics.feel(what);       // what the palm feels
    this.pad = new Pad(this);
    this.box = new TalkBox(this, { say: text => this.tell(text), leave: () => this.close() });
    if (matchMedia('(pointer: coarse)').matches) this.folk.room = 2;
    this.waveUntil = 0;
    this.flashUntil = 0;
    this.shot = false;
    this.golden = null;
    this.mood = this.w.store.get(MOOD_KEY) || null;        // the sky the player chose; null follows the errand
    if (!MOODS[this.mood]) this.mood = null;
    this.sky = null;
    this.immersive = false;
    this.told = null;
    this.running = false;
    this.speed = 0;                                       // metres per second, on foot
    $('story').hidden = false;
    this.title();
    this.bind();
    this.atlas.bind();
    this.board.bind();
    this.wardrobe.bind();
    this.city.bind();
    this.watch.ui();
    this.ui();
    this.follow();
    this.city.quarters.hello(this.came);
  }

  /// The ground one stands on and what goes with it — its shores and walls, its people, its animals — in parts, as each takes
  /// a moment: a new story does them at once, the next ground one after the other (journey.js).
  stand(town) {
    const { w } = this;
    return [() => {
      this.town = town;
      this.quests = town.quests;
      this.coast = w.shore?.coast || new Coast(town.coast, town.area, w.water);
      this.reach = reachOf(town.area, w.bounds);          // how far one may go: all the ground that is drawn, not only the town's own part
      this.inland = w.shore?.inland || new Inland(this.reach, w.water, w.traffic?.paths, WIDTH);
    }, () => {
      this.obstacles = new Obstacles(w, (x, z) => town.scene.clearings.some(([cx, cz, r, solid]) => !solid && Math.hypot(x - cx, z - cz) < r));
      this.obstacles.doors = this.doors;
      town.scene.solids.forEach(o => this.obstacles.put({ ux: 1, uz: 0, y: w.ground(o.x, o.z), top: 1.2, ...o }));
    }, () => {
      this.crowd = this.town.npcs.map(n => ({ ...n, tone: { ...n.tone, town: town.id, trade: n.role }, heading: n.face, home: [n.x, n.z], leg: 0, rest: 2 + Math.random() * 4, phase: 0, walking: false, waveUntil: 0, wasNear: false }));
      this.gone = new Set();                              // props someone drove away: no longer scenery
      this.fauna = new Fauna(this, town.fauna);
      this.play = new Play(this);
      this.lives = this.stage = null;                     // what people do of their own accord, once the places are there
      this.yard = this.streetlife = this.promenade = this.surfers = null;
      this.inModel = new Set();                           // who is drawn in 3D: no flat figure for them
    }];
  }

  // ------------------------------------------------------------------------------ from one ground to the next

  /// Whether nothing would notice the ground being changed under one's feet: no talk, no game, no fall, no errand, no ride with a driver.
  get idle() {
    return !!this.stage?.ready && this.settled && !this.talking && !this.together.busy && !this.caught && !this.acting && !this.wardrobe.open && !this.atlas.open && !this.city.drawer.open
      && !this.city.hail.trip && !this.city.boats.trip && !this.city.jobs.now && !this.city.gym.now && !this.city.table.now && !this.play.now && !this.body.pause && !this.body.night && !this.drunk.down && !this.roam.over && !this.drive.moment && !this.away && !document.hidden;
  }

  /// Whether the place is all there: what stands in it, and everybody near enough to be seen.
  get whole() { return !!this.stage?.ready && this.settled && !!this.crew && this.crew.missing === 0 && this.stage.rides?.ready !== false; }
  /// Waits until it is, before anybody is let see it: a world is not to be watched being put together. The places are waited for as
  /// long as they are coming; the people `most` milliseconds more, those who are later than that come into view by themselves.
  async entire(most = 3500) {
    const until = { places: performance.now() + 30000, people: null }; let sure = 0;
    while (sure < 3) {                                   // some frames in a row: whoever comes with the places is only counted once drawn
      await new Promise(resolve => requestAnimationFrame(resolve));
      const now = performance.now(); if (this.stageError || now > until.places) return;
      if (this.stage?.ready && this.settled) until.people ??= now + most;
      if (until.people !== null && now > until.people + (this.stage.rides?.ready === false ? 6000 : 0)) return;       // the traffic a little longer: its older shapes are not for close by
      sure = this.whole ? sure + 1 : 0; this.w.redraw();
    }
  }

  /// The next ground, made ready in parts while one is still on this one. `on(fn)` runs fn as though the page stood there
  /// already; `rest()` lets a picture go by. What it answers is for `move`.
  async ahead(town, on, rest) {
    const next = Object.create(this);
    const part = async fn => { on(fn); await rest(); };
    for (const fn of next.stand(town)) await part(fn);
    await part(() => { next.roads = pave(next.w.traffic); });
    let stage; await part(() => { stage = next.places(this.Stage); });
    await stage.fetch(rest);
    for (const name of this.Stage.PARTS) await part(() => stage.make(name));
    await part(() => stage.settle());
    await part(() => { next.chart = new Chart(next); void next.chart.base; });
    next.stage = stage;
    return next;
  }

  /// Leaves this ground for that of `to` (a town, or the open country), before the page changes it. `way(x, z)`: where a place
  /// of this ground is told on the next; null when both count from the same point. What it answers is for `move`.
  part(to, way = null) {
    const { town, s, drive, roam, cam } = this, on = drive.riding, ride = on && { m: { ...on.m }, first: drive.first }, other = to.id !== town.id;
    const fleet = other ? drive.along(to.id) : drive.uproot();
    if (other) { this.save(); this.air = this.golden ? 'golden' : 'day'; }           // the sky does not turn as one walks into a town
    const there = p => (way && p ? Object.assign(p, Object.fromEntries(['x', 'z'].map((k, i) => [k, way(p.x, p.z)[i]]))) : p);
    there(s); there(ride?.m); there(this.atlas.pin); if (roam.shore && way) roam.shore = way(...roam.shore);
    return { ride, fleet: way && fleet ? moved({ fleet }, way).fleet : fleet, other, yaw: cam.yaw, at: [s.x, s.z] };
  }

  /// Onto the ground `ahead` made: the same visitor, on the same machine, in the middle of the same step. `from`: what `part`
  /// took along; without it one arrives from far, where that town's own save says.
  move(next, from = null) {
    const { cam } = this, was = this.town.id; this.stood = null;
    for (const k of ['town', 'quests', 'coast', 'reach', 'inland', 'obstacles', 'crowd', 'gone', 'fauna', 'play', 'stage', 'lives', 'yard', 'streetlife', 'promenade', 'surfers', 'inModel']) this[k] = next[k];
    this.fauna.story = this.fauna.dogs.story = this.fauna.apes.story = this.play.story = this;
    if (!from || from.other) this.take(this.load());
    if (from) {
      const { fleet } = this.s, mine = from.fleet;
      [this.s.x, this.s.z] = from.at;
      this.s.fleet = from.other && fleet && mine ? { ...fleet, on: mine.on, at: { ...fleet.at, ...mine.at }, guests: { ...fleet.guests, ...mine.guests }, hurt: { ...fleet.hurt, ...mine.hurt } } : from.other && fleet ? { ...fleet, on: null } : mine;
      if (!this.s.fleet) delete this.s.fleet;
    } else { this.air = null; this.atlas.pin = null; this.roam.rest(); this.roam.shore = null; this.heading = cam.yaw = this.s.yaw; }
    this.near = this.exit = null; this.stuck = 0; this.held = this.ducked = null;
    this.drive = new Drive(this, next.roads);
    if (from?.ride && this.drive.riding) { Object.assign(this.drive.riding.m, from.ride.m); this.drive.first = from.ride.first; }
    if (from) cam.yaw = from.yaw;
    if (!this.drive.riding) { this.drive.dash(); this.loosen(); }
    this.bonds.moved(place(this.town)); this.inner.reset(); this.thieves.reset(); this.dares.reset(); this.rescue.reset(); this.states.reset(); this.folk.minds.clear(); this.folk.greeted.clear();
    this.bazaar.moved(); this.city.moved(); this.crew?.moved();
    this.atlas.moved(next.chart);
    this.sound.change(this.town.ambiance.sound);
    this.stage.enter();
    if (this.town.id !== this.shown) this.title();
    this.follow();
    this.ui();
    if (!from) this.city.quarters.hello(this.came); else if (this.town.id !== was && this.town.id !== HOME) this.toast(this.town.name, 3200);
    if (this.town.id !== was || !from) this.save();
  }

  /// What a save says of where one stands, one's missions and one's vehicles, in place of what they were: the life one leads
  /// goes on, the same purse, the same thirst.
  take(own) {
    const { s } = this;
    for (const k of Object.keys(s)) if (!LIFE.includes(k)) delete s[k];
    for (const [k, v] of Object.entries(own)) if (!LIFE.includes(k)) s[k] = v;
  }

  /// Out of the wall one would stand in: two grounds may not draw a house quite alike.
  loosen() {
    const { x, z } = this.s; if (this.roam.swims || this.roam.passes(x, z)) return;
    for (let r = 0.5; r < 14; r += 0.5) for (let k = 0; k < 12; k++) { const px = x + Math.sin(k * Math.PI / 6) * r, pz = z - Math.cos(k * Math.PI / 6) * r; if (this.roam.passes(px, pz)) { this.s.x = px; this.s.z = pz; return; } }
  }

  /// Off to a place too far to walk to, behind a black screen that says `told`: `to` is { town }, { at: a point of the island }, or
  /// both for a place in a town. `pack()` writes in the saves what goes along, once the place is ready; `done(ok)`. What one
  /// drove stays where it stands unless `pack` says otherwise.
  async travel(to, told, { pack = () => { this.drive.park(); this.save(); }, done = () => {} } = {}) {
    if (this.away) return false;
    this.away = to; this.keys.clear(); this.close(); this.city.drawer.hide(); this.atlas.show(false);
    $('story-fade').textContent = told;
    this.drunk.faded(true);
    const veil = new Promise(resolve => setTimeout(resolve, 700)); let ok = false;
    try {
      const made = to.town === this.town.id ? null : await this.w.prepare(to); await veil;
      pack();
      if (made) this.w.arrive(made);
      if (to.at) this.alight(to);
      await this.entire(2500);                                // the first pictures settle behind the veil
      ok = true;
    } catch (error) { console.warn('travel', error); }
    this.away = null; done(ok);
    this.drunk.faded(false);
    if (!ok) this.toast('No signal to get there. Try again in a moment.', 3600);
    return ok;
  }

  /// Where one gets off: by the road when it runs near the place asked for, else at the place itself.
  alight({ at, town }) {
    const { s } = this, [x, z] = this.w.frame.to(at);
    if (!town && Math.hypot(s.x - x, s.z - z) < 60) return;
    [s.x, s.z] = [x, z]; this.atlas.pin = null; this.held = this.ducked = null;
    this.loosen(); this.follow(); this.save();
  }

  title() {
    const { town } = this; this.shown = town.id;
    document.querySelector('#story-panel-head small').textContent = 'Island Story · ' + (town.short || town.name);
    document.title = 'MetaCity · Island Story — ' + town.name;
  }

  get x() { return this.s.x; }
  get z() { return this.s.z; }
  npc(id) { return this.crowd.find(n => n.id === id); }
  quest() { return this.quests.find(q => q.id === this.s.quest) || null; }

  /// Whether one stands dry at (x, z): on the district's ground, off the sea, and not in the surf.
  land(x, z) {
    const a = this.reach;
    return x > a.minX && x < a.maxX && z > a.minZ && z < a.maxZ && (this.coast.pier(x, z) || this.coast.dry(x, z) && !this.inland.at(x, z));
  }

  /// Metres from (x, z) to the edge of the nearest carriageway, positive on it; null until the streets are drawn.
  kerb(x, z) { return this.stage?.field?.road(x, z) ?? null; }

  /// Is there a wall, a roof or anything else at (x, y, z)?
  solidAt(x, y, z) { return (this.w.solid(x, z) && this.w.inside(x, y, z)) || !!this.obstacles.hit(x, z, 0.05); }

  // ------------------------------------------------------------------------------ save and load

  fresh() {
    const { x, z, yaw } = this.town.start;
    return { x, z, yaw, quest: this.quests[0]?.id || null, step: 0, paused: {}, done: [], gauges: GAUGES.map(() => 50), purse: purse(), drink: sobriety(), play: habits(), social: social(), body: vitals() };
  }

  /// Every town's save: { v: 2, towns: { Canggu: {...}, Seminyak: {...} } }. Migrates mc-story-v1 without losing data.
  parseEnvelope(raw) {
    try {
      const all = JSON.parse(raw || 'null');
      if (all && all.towns && typeof all.towns === 'object' && !Array.isArray(all.towns)) return { v: 2, towns: { ...all.towns }, ...(typeof all.here === 'string' ? { here: all.here } : {}) };
      if (all && typeof all === 'object' && (Number.isFinite(all.x) || all.quest !== undefined || Array.isArray(all.done) || Array.isArray(all.gauges))) {
        return { v: 2, towns: { [LEGACY_TOWN]: all } };
      }
    } catch { /* a damaged save is handled safely without throwing */ }
    return null;
  }

  saves() {
    const v2 = this.parseEnvelope(this.w.store.get(SAVE_KEY)), v1 = this.parseEnvelope(this.w.store.get(LEGACY_SAVE_KEY));
    // Keep any town that only exists in the legacy save, so that nothing is ever lost; mc-story-v1 itself stays as it was.
    const all = v2 ? { ...v2, towns: { ...v1?.towns, ...v2.towns } } : v1 || { v: 2, towns: {} }, towns = gathered(all.towns);
    if (towns !== all.towns) { if (v2) this.w.store.set(BEFORE_KEY, JSON.stringify(all)); all.towns = towns; this.keep(all); }          // one life for the whole island: the lives led town by town are kept as they were beside it
    else if (Object.keys(all.towns).length > Object.keys(v2?.towns || {}).length) this.keep(all);
    return all;
  }

  normalizeSave(raw) {
    const base = this.fresh();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
    const known = new Set(this.quests.map(q => q.id));
    const done = Array.isArray(raw.done) ? [...new Set(raw.done.filter(id => known.has(id)))] : base.done;
    const gauges = GAUGES.map((_, i) => {
      const v = Array.isArray(raw.gauges) ? raw.gauges[i] : undefined;
      return Number.isFinite(v) ? clamp(v, 0, 100) : base.gauges[i];
    });
    let quest = raw.quest === null && done.length === this.quests.length ? null
      : (typeof raw.quest === 'string' && known.has(raw.quest) && !done.includes(raw.quest) ? raw.quest : undefined);
    if (quest === undefined) {
      const next = this.quests.find(q => !done.includes(q.id));
      quest = next ? next.id : null;
    }
    const q = this.quests.find(x => x.id === quest);
    const step = q ? (Number.isFinite(raw.step) ? clamp(Math.floor(raw.step), 0, q.steps.length - 1) : 0) : 0;
    const paused = {};                                               // missions left for another, and the step each stood at
    if (raw.paused && typeof raw.paused === 'object' && !Array.isArray(raw.paused)) {
      for (const [id, at] of Object.entries(raw.paused)) {
        const p = this.quests.find(x => x.id === id);
        if (p && id !== quest && !done.includes(id) && Number.isFinite(at) && at >= 1) paused[id] = clamp(Math.floor(at), 1, p.steps.length - 1);
      }
    }
    const posOk = [raw.x, raw.z, raw.yaw].every(Number.isFinite) && !this.w.solid(raw.x, raw.z) && this.land(raw.x, raw.z);
    return {
      x: posOk ? raw.x : base.x,
      z: posOk ? raw.z : base.z,
      yaw: Number.isFinite(raw.yaw) ? raw.yaw : base.yaw,
      quest,
      step,
      paused,
      done,
      gauges,
      purse: purse(raw.purse),                                       // a save from before the money starts with some
      drink: sobriety(raw.drink),
      play: habits(raw.play),
      social: social(raw.social),
      ...(raw.states ? { states: states(raw.states) } : {}),            // the sun, the heart (states.js)
      body: vitals(raw.body),                                          // health, hunger, thirst, training (vitals.js)
      ...(raw.worn && typeof raw.worn === 'object' ? { worn: { glasses: raw.worn.glasses === true } } : {}),
      ...(raw.city ? { city: cityLife(raw.city) } : {}),               // a scooter of one's own, meals, rides, errands
      ...(raw.dares ? { dares: records(raw.dares, known) } : {}),      // the races one has run (dares.js)
      ...(raw.fleet && typeof raw.fleet === 'object' && !Array.isArray(raw.fleet) ? { fleet: raw.fleet } : {}),       // where the vehicles were left
    };
  }

  load() {
    let saved = joined(this.saves().towns, this.town);
    if (!saved) return this.fresh();
    if (this.town.id === HOME) saved = moved(saved, (x, z) => this.w.frame.to([x, z]));           // the country's places are points of the island
    if (this.town.id === HOME && this.w.asked) saved = { ...saved, x: null, z: null };              // one asked for another place than the one one left
    this.came = saved.came;                                          // from another quarter, just now (quarters.js)
    return this.normalizeSave(saved);
  }

  save() {
    if (this.studio?.rolling) return;                                 // the one played stands where a shot wants them: not a place to come back to
    const s = this.s, r = v => Math.round(v * 10) / 10, all = this.saves();
    this.savedAt = this.now || 0;
    all.v = 2;
    if (this.drive) { const fleet = this.drive.dump(); if (fleet) s.fleet = fleet; else delete s.fleet; }
    const [px, pz] = this.roam.swims && this.roam.shore || [s.x, s.z];       // out at sea: one comes back to where one went in
    let own = { ...s, x: r(px), z: r(pz), yaw: Math.round(this.heading * 100) / 100 };
    if (this.town.id === HOME) { const fleet = this.drive?.uproot(); own = moved(fleet ? { ...own, fleet } : own, (x, z) => this.w.frame.from(x, z).map(Math.round)); }      // a ground made again out there has other vehicles standing about
    all.towns = parted(all.towns, this.town, own); all.here = this.town.id;
    this.keep(all);
  }
  keep(all) { this.w.store.set(SAVE_KEY, JSON.stringify(all)); }

  reset() {
    this.keep({ v: 2, towns: { [HOME]: {}, [LEGACY_TOWN]: {} } });      // everywhere: it is one life
    this.s = this.fresh();
    this.city.reset();
    this.engaged.reset(); this.pickup.reset(); this.acting = this.exit = null;
    this.drive?.reset();
    this.bazaar.reset();
    this.drunk.reset();
    this.body.reset(); this.vision.reset(); this.notices.clear();
    this.play.reset();
    this.watch.reset(); this.together.reset(); this.manners.reset(); this.feelings.reset(); this.uproar.reset(); this.thieves.reset(); this.dares.reset(); this.rescue.reset(); this.states.reset(); this.mingle.reset(); this.accident.reset(); this.bodies.reset();
    this.social(); this.minds(); this.inner.reset(); this.talents.reset();
    this.folk = Object.assign(new Folk(this), { engine: this.folk.engine, room: this.folk.room });
    this.thanked.clear();
    this.atlas.pin = null;
    this.heading = this.cam.yaw = this.s.yaw;
    this.close();
    this.save();
    this.ui();
    this.w.redraw();
  }

  // ------------------------------------------------------------------------------ input

  bind() {
    window.addEventListener('keydown', event => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (this.studio.on && !/^(Arrow|Key[WASD]$|Shift)/.test(event.code)) { if (event.code === 'Escape') { event.preventDefault(); this.studio.close(); } else if (event.code === 'KeyP') this.studio.shoot(); return; }
      if (this.board.open && /^(Escape|Key[A-Z])$/.test(event.code)) { this.board.show(false); if (event.code === 'Escape') { event.preventDefault(); return; } }
      if (this.atlas.open) { if (event.code === 'Escape' || event.code === 'KeyC') { event.preventDefault(); this.atlas.show(false); } return; }
      if (this.wardrobe.open) { if (event.code === 'Escape' || event.code === 'KeyO') { event.preventDefault(); this.wardrobe.show(false); } return; }
      if (event.code === 'KeyO') { event.preventDefault(); this.wardrobe.show(true); return; }
      if (this.city.drawer.open) { if (event.code === 'Escape' || event.code === 'KeyG' || event.code === 'KeyB' || event.code === 'KeyJ') { event.preventDefault(); this.city.drawer.hide(); } return; }
      if (!this.talking && this.together.press(event.code)) { event.preventDefault(); return; }
      if (event.code === 'KeyR' && !this.talking && !event.repeat && !event.metaKey && !event.ctrlKey) { event.preventDefault(); this.talents.use(); return; }
      if (event.code === 'KeyG' && !this.talking) { event.preventDefault(); this.city.phone(); return; }
      if (event.code === 'KeyB') { event.preventDefault(); this.city.wallet(); return; }
      if (event.code === 'KeyJ' && !this.talking) { event.preventDefault(); this.body.toggle(); return; }
      if (this.talking && event.code === 'KeyT') { event.preventDefault(); this.box.write(); return; }
      if (this.talking && event.code === 'KeyY') { event.preventDefault(); this.box.press(); return; }
      if (event.code === 'KeyC') { event.preventDefault(); this.atlas.show(true); }
      else if (event.code === 'KeyE') { event.preventDefault(); this.interact(); }
      else if (event.code === 'Escape') { if (this.bazaar.open) this.bazaar.show(false); else if (this.city.haunts.now) this.city.haunts.leave(); else if (this.city.gym.now) this.city.gym.leave(); else if (this.body.pause) this.body.rise(); else if (this.play.now && $('story-talk').hidden) this.play.stop(); else if (this.immersive && $('story-talk').hidden) this.immerse(false); else if (this.talking || !$('story-talk').hidden) this.close(); else this.board.show(true); }
      else if (event.code === 'KeyH') this.immerse(!this.immersive);
      else if (event.code === 'KeyP') this.picture();
      else if (event.code === 'KeyI') this.bazaar.show(!this.bazaar.open);
      else if (event.code === 'KeyV') this.toggleEyes();
      else if (event.code === 'KeyM') { this.sound.mute(!this.sound.muted); this.w.store.set(MUTE_KEY, this.sound.muted ? '1' : '0'); this.toast(this.sound.muted ? 'Sound off' : 'Sound on', 1600); }
      else if (/^(Digit|Numpad)[1-9]$/.test(event.code)) this.pick(Number(event.code.slice(-1)) - 1);
      else if (/^(Key[WASD]|Arrow|Shift)/.test(event.code)) { event.preventDefault(); this.keys.add(event.code); }
    });
    const wakes = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'], wake = () => { this.sound.start(); if (this.sound.ctx?.state === 'running') for (const type of wakes) window.removeEventListener(type, wake); };       // sound may only begin after a touch or a key, and not every browser takes the same one
    for (const type of wakes) window.addEventListener(type, wake, { passive: true });
    window.addEventListener('keyup', event => { this.keys.delete(event.code); this.together.press(event.code, false); });
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    $('story-act').onclick = () => this.interact();
    $('story-view').onclick = () => this.drive?.toggleView();
    $('story-talk-close').onclick = () => this.close();
    $('story-reset').onclick = () => this.confirmReset();
    $('story-mood').onclick = () => this.cycleMood();
    $('story-full').onclick = () => this.immerse(true);
    $('story-eye').onclick = () => this.toggleEyes();
    $('story-vitals').onclick = () => this.body.toggle();
    $('story-restore').onclick = () => this.immerse(false);
    $('story-shutter').onclick = () => this.picture();
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && this.tookScreen) { this.tookScreen = false; this.immerse(false); } });
    $('sticks').hidden = false;                           // the left thumbstick walks; the right one is drone-only
    $('stick-left').setAttribute('aria-label', 'Walk');
  }

  confirmReset() {
    const button = $('story-reset'), label = button.querySelector('span');
    const calm = () => { delete button.dataset.sure; button.classList.remove('sure'); label.textContent = 'Start over'; };
    if (button.dataset.sure) { calm(); this.reset(); return; }
    button.dataset.sure = '1';
    button.classList.add('sure');
    label.textContent = 'Sure?';
    setTimeout(calm, 3000);
  }

  /// Full screen: the card, the map and the buttons leave; a small MetaCity pill brings them back.
  immerse(on) {
    this.immersive = on;
    $('story').classList.toggle('immersive', on);
    document.body.classList.toggle('immersive', on);
    $('story-restore').hidden = !on;
    $('story-shutter').hidden = !on;
    this.hudAt = -1e9;                                       // speech bubbles may use the space
    const root = document.documentElement;
    if (on) {
      root.requestFullscreen?.()?.then(() => { this.tookScreen = true; }).catch(() => {});       // where the browser can
      if (!this.studio?.on) this.toast('Full screen: the MetaCity button brings the interface back', 2600);
    } else if (this.tookScreen) {
      this.tookScreen = false;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
    this.w.redraw();
  }

  /// The skies of the day in the order they come, each with its name.
  get moods() { return this.town.dawn ? FROM_DAWN : MOODS; }
  /// The hour as people speak of it: where the sun comes up over the sea, the low light is the dawn.
  get hour() { return this.sky === 'golden' && this.town.dawn ? 'dawn' : this.sky || 'day'; }
  get nextMood() { const order = Object.keys(this.moods); return order[(order.indexOf(this.sky) + 1) % order.length]; }

  cycleMood() {
    this.mood = this.nextMood;
    this.w.store.set(MOOD_KEY, this.mood);
    this.paintSky();
    this.toast('Mood: ' + this.moods[this.mood], 1600);
  }

  /// A picture of what is on screen, without the interface. It never leaves the device unless the visitor shares it.
  picture() { this.taking = true; this.flashUntil = this.now + 420; this.w.redraw(); }

  /// Called right after the 3D view was drawn, while its picture can still be read.
  develop(layer) {
    const from = this.w.canvas, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = from.width; c.height = from.height;
    g.drawImage(from, 0, 0);
    g.font = `700 ${Math.round(c.width / 48)}px -apple-system, system-ui, sans-serif`; g.textAlign = 'right'; g.fillStyle = 'rgba(255, 255, 255, 0.85)';
    g.shadowColor = 'rgba(0, 20, 30, 0.6)'; g.shadowBlur = 6;
    g.fillText('MetaCity · ' + this.town.name, c.width * 0.975, c.height * 0.965);
    if (inApp()) { this.photo = { width: c.width, height: c.height }; hands(c.toDataURL('image/jpeg', 0.92)); return; }
    c.toBlob(async blob => {
      if (!blob) return;
      this.photo = { size: blob.size, width: c.width, height: c.height };
      const file = new File([blob], `metacity-${this.town.id.toLowerCase()}.png`, { type: 'image/png' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (error) { if (error.name === 'AbortError') return; } }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      this.toast('Photo saved', 2200);
    }, 'image/png');
  }

  /// Hours have gone by: the sky moves on, until the visitor or the errand says otherwise.
  later() { this.mood = this.nextMood; this.paintSky(); }

  paintSky() {
    const want = this.mood || (this.golden ? 'golden' : 'day'), button = $('story-mood');
    button.dataset.mood = want;
    button.setAttribute('aria-label', 'Mood: ' + this.moods[want]);
    button.querySelector('small').textContent = this.moods[want];
    $('story').classList.toggle('evening', want === 'evening');
    if (want !== this.sky) { this.sky = want; this.w.ambiance(want); }
  }

  drag(dx, dy) { this.look(-dx * 0.005, dy * 0.004); }

  /// Turns the gaze by so many radians: a finger, the mouse, the right stick of a pad.
  look(aside, down) {
    this.draggedAt = this.now;
    if (this.studio?.on) { this.studio.drag(aside, -down); this.w.redraw(); return; }
    this.cam.yaw += aside;
    this.cam.pitch = clamp(this.cam.pitch + down, this.eyes ? -0.45 : 0.06, 1.15);         // one's own eyes may look up at the trees
  }

  zoom(factor) { if (this.studio?.on) { this.studio.zoom(factor); this.w.redraw(); return; } this.cam.dist = clamp(this.cam.dist * factor, 3.5, 16); }

  intent() {
    const k = this.keys, held = (...codes) => codes.some(code => k.has(code)) ? 1 : 0;
    const dead = v => Math.abs(v) < 0.14 ? 0 : v;
    const { x: sx, y: sy } = this.w.stick;
    const ahead = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown') - dead(sy);
    const side = held('KeyD') - held('KeyA') + dead(sx);
    const yaw = this.studio?.on ? this.studio.yaw : this.cam.yaw, dx = Math.sin(yaw) * ahead + Math.cos(yaw) * side, dz = -Math.cos(yaw) * ahead + Math.sin(yaw) * side;
    const length = Math.hypot(dx, dz);
    return { dx: dx / (length || 1), dz: dz / (length || 1), mag: Math.min(1, length),
             run: k.has('ShiftLeft') || k.has('ShiftRight') || Math.hypot(sx, sy) > 0.92 };
  }

  // ------------------------------------------------------------------------------ moving about

  step(dt, now) {
    this.dt = dt;
    this.now = now;
    this.inner.step(dt); const padded = this.pad.step(dt), go = this.intent(); this.engaged.step(now / 1000, { x: this.s.x, z: this.s.z, push: go.mag > 0.05, away: this.pickup.away(go) });
    this.pickup.step();
    const turned = this.turnCamera(dt), giddy = this.drunk.step(dt);
    const played = this.play.step(dt), driven = this.drive?.step(dt) ?? null, town = this.city.step(dt), taken = town === 'ride';
    const moved = driven !== null ? driven : taken || this.walk(dt);
    if (driven !== null || taken) { this.moving = false; this.speed = 0; this.roam.rest(); }
    const { x, z } = this.s; if (Number.isFinite(x + z)) this.stood = [x, z]; else [this.s.x, this.s.z] = this.stood || [this.town.start.x, this.town.start.z];      // whatever led nowhere, one is back where one stood
    const shaken = this.accident.step(dt);
    const busy = (this.lives ? this.lives.step(dt, now, this.kept) : this.moveCrowd(dt)) | this.fauna.step(dt, now) | this.thieves.step(dt) | this.rescue.step(dt) | this.together.step(dt) | this.talents.step(dt); this.manners.step(dt);
    const spent = this.body.step(dt) | this.states.step(dt);
    this.bonds.pass(dt);
    this.sound.step(now); this.tunes.step(now); if (this.vision.step(dt, !!this.body?.night)) this.w.redraw();
    this.bazaar.step(dt);
    this.watch.step(dt);
    this.atlas.step();
    this.follow();
    this.drunk.sway(this.pose);
    const jolt = this.accident.jolt(); if (jolt) { this.pose.eye = [this.pose.eye[0], this.pose.eye[1] + jolt, this.pose.eye[2]]; this.pose.target = [this.pose.target[0], this.pose.target[1] + jolt * 0.6, this.pose.target[2]]; }
    if (this.stage) this.dress();
    this.progress(dt);
    this.prompt();
    this.board.step(now);
    const brief = this.drunk.held || this.accident.held || this.dares.held || !!this.body.night || !!this.city.quarters.off;      // a fall, a night, a change of quarter let go by themselves: no button is their way out
    this.guard.step(dt, this.caught, !brief && (!!this.talking || !$('story-act').hidden || this.city.drawer.open));
    if (this.leaving && now > this.leaving) this.close();
    if (this.talking && !this.remote && !this.engaged.is('talk') && !this.drive?.riding && Math.hypot(this.talking.x - this.s.x, this.talking.z - this.s.z) > REACH * 2.6) this.close();      // a machine, the procession: no talk, and one leaves it by walking off
    if (now - this.savedAt > 3000 && moved) this.save();
    // 'alive' asks for frames without saying the view is moving, so that the close shadows stay sharp
    return moved || turned || padded || shaken || !!busy || (this.stage?.lively || giddy || played || town || spent ? 'alive' : false);
  }

  turnCamera(dt) {
    if (this.drive?.riding) return false;                 // the arrows steer
    const turn = (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0);
    this.cam.yaw += turn * 1.9 * dt;
    return turn !== 0;
  }

  /// What one does to people does not stop with them: the street hears of it (uproar.js), and words of regret count.
  minds() {
    this.bonds.told = (id, deed) => { this.inner.told(id, deed); this.city?.nights.heard(id, deed); if (deed === 'charm' || deed === 'insist') this.states.fall(id, deed === 'charm'); if (deed === 'sorry' || deed === 'aid' || deed === 'tip' || deed === 'gift') this.uproar.soothe(id); else if (deed === 'insult' || deed === 'rude') this.uproar.grudge(id, 'rude', 1); };
  }

  /// Whoever one speaks, dances or fights with: they stay where they are.
  get kept() { return this.talking && !this.remote ? this.talking.folk?.key || this.talking.id : this.together.key; }

  /// Pushed: as far as there is room.
  shoved(dx, dz) {
    const s = this.s;
    for (const a of [0, 0.6, -0.6, 1.2, -1.2]) { const c = Math.cos(a), n = Math.sin(a), x = s.x + dx * c - dz * n, z = s.z + dx * n + dz * c; if (this.free(x, z, s, 0.45)) { s.x = x; s.z = z; break; } }      // past whoever stands by, or round them
    this.w.redraw();
  }

  /// Something has hold of one: a fall, a table, a nap, a ride, a game. The kite alone lets one walk.
  get caught() { return this.drunk.held || !!this.accident?.held || !!this.city?.held || !!this.dares?.held || !!this.play.now && this.play.now.id !== 'kite'; }

  /// Lets go of whatever holds one without a way out. Nobody should ever see it happen.
  unhold() {
    const { drunk, body, play } = this, { table, gym, hail, boats, quarters } = this.city;
    console.warn('held without a way out', { fall: drunk.held, shock: this.accident.held, table: !!table.now, gym: !!gym.now, haunt: this.city.haunts.now?.what, body: body.held, ride: hail.aboard, boat: boats.held, play: play.now?.id });
    if (drunk.held) { drunk.down = null; drunk.bent = 0; }
    if (this.accident.held) this.accident.end();
    if (this.dares.held) this.dares.reset();
    if (table.now) table.rise();
    if (gym.now) gym.leave();
    if (this.city.haunts.now) this.city.haunts.reset();
    if (play.now) play.stop();
    if (body.held) { body.pause = body.night = null; drunk.faded(false); }
    if (hail.aboard) hail.skip();
    this.doors.stop();
    if (boats.held) boats.drop();
    if (quarters.off) { quarters.off = null; drunk.faded(false); }
    this.w.redraw();
  }

  walk(dt) {
    if (this.studio?.on) { this.studio.step(dt); this.moving = false; this.speed = 0; return true; }
    if (this.dares?.held) { this.moving = false; this.speed = 0; return true; }              // in the air (dares.js)
    if (this.roam.climbing(dt)) { this.moving = false; this.speed = 0; return true; }
    const moved = this.stroll(dt); this.roam.step(dt, this.speed);
    return moved || this.roam.swims || this.roam.fall > 0;
  }

  stroll(dt) {
    const go = this.intent(), push = go.mag > 0.05, lead = this.pickup.lead();             // stepping up to something, one goes by oneself
    if (lead) Object.assign(go, lead);
    const { pace: steady, run: able, off } = this.drunk.gait(), fit = this.body.gait(), odd = this.states?.gait() || STEADY, pace = steady * fit.pace * odd.pace, run = able && fit.run && odd.run;
    const held = this.caught || this.engaged.still && !lead, wants = go.mag > 0.05 && !held;
    if (held) { this.speed = 0; this.exit = null; }
    if (wants) this.running = go.run && run && !this.city?.jobs.carrying && !this.city?.bars?.carrying;
    if (off && !lead) [go.dx, go.dz] = [go.dx * Math.cos(off) - go.dz * Math.sin(off), go.dx * Math.sin(off) + go.dz * Math.cos(off)];       // not quite where one meant to go
    // a body has weight: it gathers speed, slows before a sharp turn, and goes where it faces
    const course = wants ? Math.atan2(go.dx, -go.dz) : lead?.course ?? this.heading, aside = Math.abs(Math.atan2(Math.sin(course - this.heading), Math.cos(course - this.heading)));
    const aim = wants ? this.roam.pace((this.running ? RUN * fit.top : WALK) * Math.max(0.35, go.mag) * pace * afoot(this.hill = this.roam.swims ? 0 : grade(this.w.ground, this.s.x, this.s.z, this.heading)) * Math.max(0.12, Math.cos(Math.min(aside, Math.PI / 2))), this.running) * (this.talents?.stride ?? 1) : 0;
    this.speed += Math.max(-dt * (this.speed > 2.4 ? 10 : 5.5), Math.min(dt * (this.running ? 6.5 : 4.2), aim - this.speed));
    this.heading = turnTo(this.heading, course, dt * (8.5 - 0.9 * Math.min(5, this.speed)));
    this.moving = wants || this.speed > 0.08;
    if (!this.moving && !this.exit) { this.speed = 0; this.running = false; return wants || aside > 0.01; }
    if (this.exit) return this.squeeze(dt);
    const x = this.s.x, z = this.s.z, h = this.heading;
    this.slide(Math.sin(h) * this.speed * dt, -Math.cos(h) * this.speed * dt);
    const gone = Math.hypot(this.s.x - x, this.s.z - z);
    this.phase += gone * gait('walk', this.playerTone, this.speed / EASY).rate;                       // legs turn with the ground covered: none against a wall
    this.stuck = gone < this.speed * dt * 0.3 ? (this.stuck || 0) + dt : 0;
    if (dt > 0 && gone < this.speed * dt * 0.5) this.speed = Math.max(gone / dt, this.speed - dt * 14);
    if (this.stuck > 0.15) this.moving = false;                         // stopped by something: one stands before it, not in the middle of a step
    if (push && !lead && gone < this.speed * dt * 0.6 + 1e-4) { if (this.doors?.against(go.dx, go.dz) || this.roam.against(go.dx, go.dz, dt)) this.stuck = 0; } else this.roam.pushed = 0;
    if (push && !lead && this.stuck > 1.2) this.squeeze(dt);
    return true;
  }

  /// Walled in by something that was not there before, or by whoever stands there: one steps out of it, to the nearest free
  /// ground, and does not stop before one is there.
  squeeze(dt) {
    const { x, z } = this.s, kept = this.exit && Math.hypot(this.exit[0] - x, this.exit[1] - z) < 9;
    if (!kept) {
      if (this.leads(x, z)) { this.stuck = 0.2; this.exit = null; return true; }           // there is a way: it is only not this one
      const near = [];
      for (let r = 0.4; r < 8; r += 0.4) for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; near.push([x + Math.sin(a) * r, z - Math.cos(a) * r]); }
      this.exit = near.find(([px, pz]) => this.open(px, pz) && !this.crowd.some(n => Math.hypot(n.x - px, n.z - pz) < 0.9) && this.roams(px, pz)) || null;
      if (!this.exit) { [this.s.x, this.s.z] = this.wayOut(x, z); this.stuck = 0; return true; }
    }
    const dx = this.exit[0] - x, dz = this.exit[1] - z, d = Math.hypot(dx, dz), step = Math.min(d, 1.4 * dt);
    if (d > 1e-6) { this.s.x += dx / d * step; this.s.z += dz / d * step; this.heading = turnTo(this.heading, Math.atan2(dx, -dz), dt * 6); this.phase += step * gait('walk', this.playerTone, 1.4 / EASY).rate; }
    this.moving = true; if (d - step < 0.02) { this.exit = null; this.stuck = 0; }
    return true;
  }

  /// Whether one can walk two metres from (x, z), whichever way it goes.
  leads(x, z, far = 2, step = 0.3) {
    const seen = new Set(['0:0']), queue = [[0, 0]];
    while (queue.length) {
      const [i, j] = queue.pop(), at = { x: x + i * step, z: z + j * step };
      if (Math.hypot(i, j) * step >= far) return true;
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1], [i + 1, j + 1], [i - 1, j - 1], [i + 1, j - 1], [i - 1, j + 1]]) {
        const key = a + ':' + b;
        if (!seen.has(key) && this.free(x + a * step, z + b * step, at)) { seen.add(key); queue.push([a, b]); }
      }
    }
    return false;
  }

  /// Moves in small steps, sliding along a wall instead of stopping dead against it.
  slide(dx, dz) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25)), sx = dx / n, sz = dz / n, s = this.s;
    if (this.doors?.bump(s.x + dx, s.z + dz, RADIUS * 0.5, s.x, s.z) && this.doors.against(dx, dz)) return;        // one does not slide along a door: one pushes it
    const climb = (x, z) => this.w.ground(x, z) - this.w.ground(s.x, s.z) < STEP;     // steeper than about 65 degrees is climbed with the hands (roam.js); down it one falls
    for (let i = 0; i < n; i++) {
      const high = this.w.ground(s.x, s.z);
      if (this.free(s.x + sx, s.z + sz) && climb(s.x + sx, s.z + sz)) { s.x += sx; s.z += sz; }
      else if ((this.roam.passes(s.x + sx, s.z + sz, s) || this.roam.narrow(s.x + sx, s.z + sz)) && this.stepRound(sx, sz, climb)) { this.roam.dropped(high - this.w.ground(s.x, s.z)); continue; }
      else if (this.free(s.x + sx, s.z) && climb(s.x + sx, s.z)) s.x += sx;
      else if (this.free(s.x, s.z + sz) && climb(s.x, s.z + sz)) s.z += sz;
      this.roam.dropped(high - this.w.ground(s.x, s.z));
    }
  }

  /// Only people in the way, or a trunk, a post, a pillar: round them, by the side one began on.
  stepRound(sx, sz, climb) {
    const s = this.s, side = this.side || 1;
    for (const a of [side * 0.7, side * 1.2, side * 1.6, -side * 0.7, -side * 1.2, -side * 1.6]) {
      const x = s.x + sx * Math.cos(a) - sz * Math.sin(a), z = s.z + sx * Math.sin(a) + sz * Math.cos(a);
      if (this.free(x, z) && climb(x, z)) { s.x = x; s.z = z; this.side = Math.sign(a); return true; }
    }
    return false;
  }

  /// Land with a body's room around it: no sea, no pool, no wall, nothing standing there. `from`: where the one who asks stands.
  open(x, z, from = null) {
    if (!this.land(x, z) || this.roam?.pool?.(x, z) || this.obstacles.hit(x, z, BODY, from)) return false;
    return this.roomy(x, z);
  }

  /// No house within a body's width of (x, z), and no cliff.
  roomy(x, z) { if (this.brink?.at(x, z)) return false; for (const [ox, oz] of RING) if (this.w.solid(x + ox * RADIUS, z + oz * RADIUS)) return false; return true; }
  get girth() { return BODY; }

  /// Whether one can get anywhere from (x, z), and is not shut in between walls.
  roams(x, z, step = 0.5, enough = 3200) {
    this.obstacles.pass = true; try { return this.reaches(x, z, step, enough); } finally { this.obstacles.pass = false; }          // a gate can be opened
  }
  /// Whether one may be left at (x, z), where one stood the last time: a body fits there, and one gets away on foot, over the garden walls if need be.
  stays(x, z) { this.obstacles.pass = true; try { return this.roam.passes(x, z) && this.reaches(x, z, 0.5, 3200, (a, b) => this.roam.crosses(a, b)); } finally { this.obstacles.pass = false; } }
  reaches(x, z, step, enough, may = (a, b) => this.open(a, b)) {
    const seen = new Set(['0:0']), queue = [[0, 0]];
    while (queue.length && seen.size < enough) {
      const [i, j] = queue.pop();
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        const key = a + ':' + b;
        if (!seen.has(key) && may(x + a * step, z + b * step)) { seen.add(key); queue.push([a, b]); }
      }
    }
    return seen.size >= enough;
  }

  /// The nearest spot to (x, z) one can walk away from.
  wayOut(x, z) {
    if (this.open(x, z) && this.roams(x, z)) return [x, z];
    for (let r = 1; r < 60; r += 1.5) for (let k = 0; k < 12; k++) {
      const a = k / 12 * TAU + r, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (this.open(px, pz) && this.roams(px, pz)) return [px, pz];
    }
    return [this.town.start.x, this.town.start.z];
  }

  /// Whether one gets to (x, z) from a step away (`from`: where one is): nothing, nobody in the way.
  free(x, z, from = this.s, room = CORE) {
    const { x: ox, z: oz } = from, near = n => { const d = Math.hypot(n.x - x, n.z - z); return d < room && d < Math.hypot(n.x - ox, n.z - oz); };      // one may always step away from somebody
    return this.roam.passes(x, z, from) && !(this.bodies?.list.length ? this.bodies.blocks(x, z, ox, oz) : this.crowd.some(near)) && !this.pickup?.bump(x, z, ox, oz) && !this.doors?.bump(x, z, RADIUS * 0.5, ox, oz) && !this.drive?.bump(x, z, RADIUS * 0.8, ox, oz) && !this.city?.bump(x, z, RADIUS * 0.8, ox, oz);
  }

  /// The camera sits behind the character and is pulled in when a building would stand in the way.
  follow() {
    if (this.studio?.on) { this.pose = this.studio.pose(); return; }
    if (this.wardrobe?.open) { this.pose = this.wardrobe.pose(); return; }
    const shown = this.city?.pose();
    if (shown) { this.pose = shown; return; }
    const [ox, oz] = this.together?.aim || [0, 0], x = this.s.x + ox, z = this.s.z + oz, c = this.cam, w = this.w, ride = this.drive?.camera() || this.city?.camera();       // two at something: the camera looks between them
    if (ride?.eye) { this.pose = this.closeUp = ride; this.closeAt = this.now; return; }                       // over the handlebars, or beside two who are close to each other
    if (this.eyes && !ride && !this.city.gym.now) { this.pose = this.eyeView(); return; }
    const mouthful = !ride && this.acting?.bag && !this.moving && aside(this, this.acting, [x, z], [x + Math.sin(this.heading) * 0.3, z - Math.cos(this.heading) * 0.3], { away: 1.15, up: 1.52, on: 1.32, over: -0.95 });       // what one eats and drinks is seen from close by
    if (mouthful) { this.pose = this.closeUp = mouthful; this.closeAt = this.now; return; }
    const face = ride || !this.talking ? this.vis = null : this.faceToFace(x, z);
    if (face) { this.pose = this.closeUp = face; this.closeAt = this.now; return; }
    const eyeLine = w.ground(x, z) + (ride ? ride.up : 1.45 + (this.lower = (this.lower || 0) + (this.roam.low - (this.lower || 0)) * 0.12));
    const hx = Math.sin(c.yaw), hz = -Math.cos(c.yaw), tilt = ride ? clamp(ride.pitch + c.pitch - 0.3, 0.04, 1.15) : c.pitch, cp = Math.cos(tilt); let sp = Math.sin(tilt);
    const reach = (ride ? ride.far * c.dist / 7.5 : c.dist) * (w.wide() ? STEP_IN : 1) * (1 - 0.34 * (this.together?.close || 0));
    // a roof hangs over the edge of many a street: the camera goes down under it, gently, and comes up again after it
    const wild = this.stage?.wild, eaves = (ax, az) => Math.min(w.eaves?.(ax, az) ?? Infinity, this.stage?.under?.(ax, az) ?? Infinity), roofs = (ax, az) => Math.min(eaves(ax, az), wild ? wild.under(ax, az) : Infinity);        // and under the leaves of a tree, which stay whole
    let low = 1; if (sp > 0.02) for (let t = 1; t <= reach; t += 0.75) { const e = roofs(x - hx * cp * t, z - hz * cp * t); if (eyeLine + sp * t > e) low = Math.min(low, Math.max(0.12, (e - eyeLine) / (sp * t))); }
    const far = !this.ducked || Math.hypot(x - this.ducked.x, z - this.ducked.z) > 3, k = far ? low : this.ducked.k + clamp(low - this.ducked.k, -0.05, 0.025);
    this.ducked = { k, x, z }; sp *= k;
    // never behind a house or a gate, nor inside anything; what hides only part of them, a trunk or a post, may stand between
    const rx = -hz, rz = hx, least = ride ? 1 : CLOSE, shore = w.ground(x, z) < 3, solid = (ax, ay, az) => w.inside(ax, ay, az) || this.obstacles.inside(ax, ay, az, 0.02, false);
    const behind = side => {                                     // how far back there is room, `side` metres to the right
      const sx = x + rx * side, sz = z + rz * side, sides = [0, 0.32, -0.32], hidden = [0, 0, 0]; let d = least;
      if (side) for (const k of [0.5, 1, 1.4]) if (solid(x + rx * side * k, eyeLine, z + rz * side * k)) return 0;
      for (let t = least; t; t = t < reach && Math.min(t + (t < 1 ? 0.12 : 0.25), reach)) {
        const ax = sx - hx * cp * t, az = sz - hz * cp * t, at = [ax, Math.max(eyeLine + sp * t, w.ground(ax, az) + 0.7), az];       // up a slope, the camera stays above the ground
        for (let i = 0; i < 3; i++) if (!hidden[i] && this.obstacles.inside(ax + hz * sides[i], at[1], az - hx * sides[i], 0.02, false)) hidden[i] = t;
        if (w.inside(ax, at[1], az) || shore && this.brink?.at(ax, az)) return Math.max(least, Math.min(d, t - (t < 1 ? 0.22 : 0.5)));
        if (hidden[0] && hidden[1] && hidden[2]) return Math.max(least, Math.min(d, Math.max(...hidden) - (t < 1 ? 0.22 : 0.4)));
        if (!this.obstacles.inside(ax, at[1], az, t < 1 ? 0.12 : 0.3)) d = t;
      }
      return d;
    };
    const eyeAt = (d, side) => {
      const e = [x - hx * cp * d + rx * side, eyeLine + sp * d, z - hz * cp * d + rz * side]; e[1] = Math.min(e[1], Math.max(eyeLine, eaves(e[0], e[2]) - 0.1));
      e[1] = Math.max(e[1], w.ground(e[0], e[2]) + 0.7); return e;
    }, aimAt = side => [x + hx * 1.5 + rx * side, eyeLine - 0.55, z + hz * 1.5 + rz * side];
    let d, side = 0;
    if (ride) d = behind(0);
    else ({ d, side } = this.lens.choose({ room: behind, at: (d, side) => ({ eye: eyeAt(d, side), target: aimAt(side) }), solid, chest: [x, eyeLine - 0.25, z], far: reach, aspect: w.canvas ? w.canvas.width / w.canvas.height : 1.6, half: Math.PI / 6, dt: this.dt, key: [x, z, c.yaw, c.pitch] }));
    // in a room with a wall towards the street it comes in with one, and stays on this side of the thatch under a roof with open sides
    const room = ride ? null : this.city?.haunts.inside(x, z), hall = ride || room ? null : this.stage?.hall?.(x, z, -hx * cp, -hz * cp) ?? null; this.indoors = clamp((this.indoors || 0) + (room || hall !== null ? 1 : -1) * (this.dt || 1 / 60) * 2, 0, 1);
    if (room || hall !== null) { const f = this.indoors * this.indoors * (3 - 2 * this.indoors); d = Math.min(d, reach + (Math.max(0.6, room ? Haunts.room(room, x, z, -hx * cp, -hz * cp) : hall) - reach) * f); }
    // it comes in at once, and goes back out gently after having been held in
    const was = this.held, moved = was && Math.hypot(x - was.x, z - was.z) > 3;
    if (was && !moved && d > was.d + 0.09) d = was.d + 0.09;
    this.held = d < reach - 0.01 ? { d, x, z } : null;
    const eye = eyeAt(d, side);
    this.pose = { eye, target: aimAt(side), near: clamp(d * 0.12, 0.12, 0.4), seen: [x, w.ground(x, z) + 0.95, z, ride ? 2 : 1.2] };       // held in by a wall, the lens must not cut through them; `seen`: the leaves before it part (wild.js)
    const back = this.closeUp ? (this.now - this.closeAt) / 550 : 1;       // from a close view it goes back out in half a second
    if (back < 1 && Math.hypot(this.closeUp.eye[0] - eye[0], this.closeUp.eye[2] - eye[2]) < 9) { const k = back * back * (3 - 2 * back), mix = (a, b) => a.map((v, i) => v + (b[i] - v) * k); this.pose.eye = mix(this.closeUp.eye, eye); this.pose.target = mix(this.closeUp.target, this.pose.target); this.pose.near = 0.12; } else this.closeUp = null;
    if (this.play?.now?.id === 'kite') this.play.lookUp(this.pose);
  }

  /// The view of a talk: the other's face, for as long as one stands there and leaves the camera alone; turned by hand, it goes back behind.
  faceToFace(x, z) {
    const npc = this.person(this.talking, this.remote), c = this.cam; if (!npc || this.moving || this.body.pause || this.city?.table.now) { this.vis = null; return null; }
    if (this.vis?.npc !== npc) this.vis = { npc, yaw: c.yaw, pitch: c.pitch, free: false };
    const v = this.vis; v.free ||= Math.abs(turnTo(0, c.yaw - v.yaw, Math.PI)) > 0.12 || Math.abs(c.pitch - v.pitch) > 0.12; if (v.free) return null;
    const at = (npc.folk && this.folk.stands(npc.folk)) || npc, eyes = [at.face, npc.face, npc.life?.npc?.face, at.npc?.face].find(f => f && Math.hypot(f[0] - at.x, f[2] - at.z) < 0.9) || [at.x, this.w.ground(at.x, at.z) + (at.y || 0) + 1.55, at.z];
    v.others ||= this.folk.around(x, z, 4).map(p => [p.x, p.z]).filter(([px, pz]) => Math.hypot(px - at.x, pz - at.z) > 0.3);
    return faced(this, v, [x, z], [at.x, at.z], eyes, v.others);
  }

  /// On foot, as one's own eyes see: 1.6 m up and a hand's width before the face, so one's own head stays behind the
  /// lens. The gaze goes where the camera is turned; a step lifts it a little.
  eyeView() {
    const { x, z } = this.s, c = this.cam, w = this.w, yaw = c.yaw;
    const fx = Math.sin(yaw), fz = -Math.cos(yaw), look = clamp(0.3 - c.pitch, -0.85, 0.75);
    const bob = this.moving ? -(0.012 + 0.004 * this.speed) * Math.cos(2 * this.phase) * Math.min(1, this.speed) : 0;
    const eye = [x + fx * 0.16, w.ground(x, z) + (this.city.table.now || this.body.pause ? (this.body.pause?.spot.ground ? 0.78 : 1.16) : 1.6 + this.roam.low) + bob, z + fz * 0.16];
    const pose = { eye, target: [eye[0] + fx * Math.cos(look) * 10, eye[1] + Math.sin(look) * 10, eye[2] + fz * Math.cos(look) * 10], near: 0.16 };
    if (this.play?.now?.id === 'kite') this.play.lookUp(pose);
    return pose;
  }

  /// Between one's own eyes and the camera behind; on a scooter or a bicycle, between the handlebars and behind.
  toggleEyes() {
    if (this.drive?.riding) { this.drive.toggleView(); return; }
    this.eyes = !this.eyes;
    if (this.eyes) this.heading = this.cam.yaw; else this.cam.pitch = Math.max(this.cam.pitch, 0.06);
    const button = $('story-eye');
    if (button) { button.setAttribute('aria-pressed', String(this.eyes)); button.title = this.eyes ? 'View from behind (V)' : 'Eye-level view (V)'; }
    this.toast(this.eyes ? 'Eye level' : 'View from behind', 1400);
    this.w.redraw();
  }

  // ------------------------------------------------------------------------------ quests

  /// Where the current step wants you to go.
  target() {
    if (this.dares?.rerun) return this.dares.target(this.dares.step_);
    const q = this.quest(), st = q && q.steps[this.s.step];
    if (!st) return null;
    if (DARES.includes(st.type)) return this.dares.target(st);
    if (st.type === 'goto' || st.type === 'photo') return { x: st.target.x, z: st.target.z, prop: st.prop };
    const n = this.npc(st.target);
    return n ? { x: n.x, z: n.z, npc: n.id } : null;            // no one there: nowhere to go
  }

  /// The photo step is waiting for the button when the visitor stands on its spot.
  shotReady() {
    const q = this.quest(), st = q && q.steps[this.s.step];
    return !!st && st.type === 'photo' && Math.hypot(st.target.x - this.s.x, st.target.z - this.s.z) < st.target.r;
  }

  progress(dt = 0) {
    const q = this.quest(), st = q && q.steps[this.s.step];
    if (this.studio?.on) return; this.dares.step(dt); if (!st || st.type === 'talk' || st.type === 'photo' || DARES.includes(st.type)) return;
    const at = st.type === 'return' ? this.npc(st.target) : st.target, d = Math.hypot(at.x - this.s.x, at.z - this.s.z);
    if (d < (st.target.r || 6)) { if (!this.pickup.reach(st, d, dt)) this.advance(); } else this.pickup.within = 0;
  }

  /// Something done with the hands, seen on the character: 'eat', 'drink', 'take', 'photo'. `hold`: what is in the palm; `more`:
  /// what gestures.js and hands.js want to know of it (`at`: the thing, where it is; `low`: how high; `bag`; `gives`).
  act(state, hold = null, more = null) { this.acting = { state, hold, ...more, since: this.now, until: this.now + LASTS[state] * 1000 }; this.w.redraw(); }

  /// Takes the photo: a flash, then the step is done.
  shoot() {
    this.act('photo', 'hold_phone');
    this.flashUntil = this.now + 420;
    this.advance();
  }

  advance() {
    const q = this.quest(), st = q.steps[this.s.step];
    if (st.found) this.toast(st.found, 5200);
    this.s.step++;
    if (this.s.step >= q.steps.length) this.complete(q); else this.ui();
    this.save();
    this.w.redraw();
  }

  /// Plays someone else, or the same in other clothes (cast.js): seen at once, kept for next time.
  setCast(choice) {
    this.playerTone = this.attire(choice);
    this.crew?.setPlayer(this.playerTone);
    this.w.redraw();
  }
  /// `choice` as it is worn today: this body, and what one has put on out of the bag.
  attire(choice) { return { ...outfit(choice), shape: figureOf(choice.who, shapeOf(this.body.f, this.body.who)), ...(this.wears('glasses') ? { glasses: 'dark' } : {}) }; }
  /// Whether one has `what` on: put on, still in one's possession, and not in the hands of a monkey.
  wears(what) { return !!this.s.worn?.[what] && this.thieves?.gone !== what && !!this.bazaar?.eco.hold({ glasses: 'kacamata' }[what]); }
  wear(what) {
    if (this.thieves.gone === what) { this.toast('A macaque is wearing them. Trade it something to eat', 2800); return; }
    const on = !this.s.worn?.[what]; this.s.worn = { ...this.s.worn, [what]: on }; this.redress(); this.toast(on ? 'You put your sunglasses on: easier on the eyes' : 'You take your sunglasses off', 2200); this.bazaar.after();
  }
  redress() { this.setCast(this.wardrobe.choice); }

  /// The same person, a little stronger or rounder than yesterday.
  setShape(since) {
    const was = this.playerTone.shape, shape = figureOf(this.playerTone.who, since);
    if (was && was.muscle === shape.muscle && was.fat === shape.fat) return;
    this.playerTone = { ...this.playerTone, shape };
    this.crew?.setPlayer(this.playerTone);
  }

  /// Follows mission `id` from now on. The one left keeps its step, to be taken up again later.
  choose(id) {
    const q = this.quests.find(x => x.id === id), s = this.s;
    if (!q || s.done.includes(id) || s.quest === id) return false;
    s.paused ||= {};
    if (s.quest && s.step > 0) s.paused[s.quest] = s.step;
    s.quest = id;
    s.step = s.paused[id] || 0;
    delete s.paused[id];
    this.ui();
    this.save();
    this.w.redraw();
    return true;
  }

  /// What people here think of the visitor, whose own gifts count in it.
  social() { this.bonds = new Bonds(this.s.social, () => this.now / 1000, place(this.town)); this.bonds.fond = () => this.talents?.of('fond') ?? 1; }

  /// Moves the gauges by `harmony` and says how, e.g. ['+14 Palemahan'].
  gain(harmony) {
    const gains = [];
    GAUGES.forEach((g, i) => {
      const delta = harmony[g.id] || 0, before = this.s.gauges[i];
      this.s.gauges[i] = clamp(before + delta, 0, 100);
      if (this.s.gauges[i] !== before) gains.push(`${this.s.gauges[i] > before ? '+' : '−'}${Math.abs(this.s.gauges[i] - before)} ${g.name}`);
    });
    return gains;
  }

  /// The errand is done: the gauges move, then the giver (a message, if they are far) asks one last question.
  complete(q) {
    globalThis.dispatchEvent?.(new CustomEvent('island:quest'));
    this.bonds.touch(q.giver, 'quest', this.npc(q.giver).name);
    { const who = this.folk.person(this.npc(q.giver)), given = this.city.handset.thanks(q.giver, this.npc(q.giver).name, who.soul.job, who.soul.local !== false); if (given) setTimeout(() => this.toast(`${this.npc(q.giver)?.name || 'They'} left you a phone number`, 3200), 6800); }
    const gains = this.gain(q.harmony), giver = this.npc(q.giver), wage = this.bazaar.wage(q.pay, giver.name);
    if (wage) gains.push('+' + rp(wage));
    this.s.done.push(q.id);
    const next = this.quests.find(x => !this.s.done.includes(x.id));
    this.s.quest = next ? next.id : null;
    this.s.step = this.s.paused?.[this.s.quest] || 0;
    if (this.s.paused) delete this.s.paused[this.s.quest];
    this.ui();
    this.toast(`${q.title} · finished — ${gains.join(' · ')} — ${q.reward}`, 6500);
    const choices = q.choice.options.map(o => ({ label: o.label, reply: o.reply, harmony: o.harmony }));
    this.render(giver, { text: q.thanks + ' ' + q.choice.ask, choices }, d2(giver, this.s) > REACH * 2.6);
  }

  // ------------------------------------------------------------------------------ talking

  prompt() {
    let best = null, nearest = REACH;
    for (const n of this.crowd) {
      const d = Math.hypot(n.x - this.s.x, n.z - this.s.z);
      if (d < nearest) { nearest = d; best = n; }
    }
    const button = $('story-act'), riding = this.drive?.riding;
    if (riding) {                                          // on a vehicle the button only gets one off
      const word = this.dares.verb() || this.city.quarters.verb() || 'Get off';          // or, by the sign of the big road, takes one further
      if (this.near !== riding || this.verb !== word) { this.near = riding; this.verb = word; this.shot = false; this.ride = null; button.querySelector('span').textContent = word; }
      button.hidden = !!this.drive.moment || !!this.talking && !this.remote || this.city.held;
      return;
    }
    if (this.accident.held || this.drunk.down) {           // on the ground: nothing to do but get up
      Object.assign(this, { near: null, shot: false, ride: null, deed: null, till: null, other: null, spot: null, verb: null }); button.hidden = true; return;
    }
    if (this.city.held) {                                  // at a table, or on the way with a driver
      const word = this.talking ? null : this.city.verb();
      Object.assign(this, { near: null, shot: false, ride: null, deed: null, till: null, other: null, spot: null, verb: word });
      button.hidden = !word;
      if (word && button.querySelector('span').textContent !== word) button.querySelector('span').textContent = word;
      return;
    }
    const doing = this.talking ? null : this.together.verb();      // a dance, a fight
    if (doing) { Object.assign(this, { near: null, shot: false, ride: null, deed: null, till: null, spot: null, verb: doing }); button.hidden = false; if (button.querySelector('span').textContent !== doing) button.querySelector('span').textContent = doing; return; }
    // anyone else at hand: the one looked in the face comes before things, and before a neighbour one has one's back to
    const facing = p => Math.cos(Math.atan2(p.x - this.s.x, -(p.z - this.s.z)) - this.heading), off = p => Math.hypot(p.x - this.s.x, p.z - this.s.z) + 1.2 * (1 - facing(p));
    let someone = this.talking || (best && facing(best) > 0.6) || (best && this.target()?.npc === best.id) ? null : this.folk.around(this.s.x, this.s.z, REACH * 0.8).sort((a, b) => off(a) - off(b))[0] || null;
    if (someone && best) { if (off(someone) + 0.5 < off(best)) { best = null; nearest = REACH; } else someone = null; }
    if (someone && facing(someone) > 0.6) nearest = Math.min(nearest, Math.hypot(someone.x - this.s.x, someone.z - this.s.z) + 0.3);
    const shot = !this.talking && this.shotReady(), found = shot ? null : this.drive?.offer(), due = best && nearest < 2.2 && this.target()?.npc === best.id;
    // a driver, a parcel, a stool, a counter: closer than whoever stands around, unless they are the one the errand asks for
    let spot = this.talking || shot ? null : this.city.offer();
    if (spot && best && nearest < 2 && facing(best) > 0.7 && /:(stool|moment):/.test(spot.id)) spot = null;       // Ayu, faced beside a stool: she also seats one; or a neighbour, with a party going on behind them
    if (spot && (spot.d > 0.8 && spot.d > nearest || found && found.d < spot.d - 0.35 || due && /:(stool|store|moment|mic):/.test(spot.id))) spot = null;
    if (spot) { best = someone = null; nearest = REACH; }
    const ride = !spot && found && found.d < nearest - 0.6 ? found : null;
    const till = !best && !shot && !ride && !spot && this.bazaar.atTill(this.s.x, this.s.z);
    const could = this.talking || shot || ride || till || spot?.d < 0.8 ? null : this.play.offer(), deed = could && could.d < (spot ? spot.d : nearest) - 0.5 ? could : null, verb = this.talking ? null : this.play.verb();
    const other = shot || ride || till || deed ? null : someone;
    if (deed) spot = null;
    if (best === this.near && shot === this.shot && ride?.v === this.ride?.v && till === this.till && deed?.id === this.deed?.id && verb === this.verb && this.play.now === this.doing && other?.key === this.other?.key && spot?.id === this.spot?.id) { this.deed = deed; this.other = other; this.spot = spot; return; }
    this.spot = spot;
    this.other = other;
    this.deed = deed;
    this.verb = verb;
    this.doing = this.play.now;
    this.till = till;
    this.near = best;
    this.shot = shot;
    this.ride = ride;
    if (this.play.now) { button.hidden = !verb; button.querySelector('span').textContent = verb || ''; return; }
    if (spot) { button.hidden = false; button.querySelector('span').textContent = spot.label; return; }
    if (deed) { button.hidden = false; button.querySelector('span').textContent = this.play.label(deed); return; }
    if (ride && !this.talking) { button.hidden = false; button.querySelector('span').textContent = ride.fee ? `Rent ${ride.the} · ${rp(ride.fee)}` : 'Take ' + ride.the; return; }
    button.hidden = !best && !shot && !till && !other;
    if (other) button.querySelector('span').textContent = this.folk.label(other);
    if (till) button.querySelector('span').textContent = 'Take out money';
    if (shot) button.querySelector('span').textContent = 'Take the photo';
    else if (best) button.querySelector('span').textContent = 'Talk to ' + best.name;
  }

  interact() {
    if (this.drunk.held) return;
    if (this.drive?.riding) { if (this.talking && !this.remote || this.city.held) return; if (this.dares.verb()) this.dares.again(); else if (this.city.quarters.verb()) this.city.quarters.ask(); else this.drive.leave(); return; }
    if (this.play.now) { if (!this.talking) this.play.press(); return; }
    if (this.city.held) { if (!this.talking) this.city.press(); return; }
    if (!this.talking && this.together.verb()) { this.together.main(); return; }
    if (this.shot) { this.shoot(); return; }
    if (this.spot && !this.talking) { const o = this.spot; this.spot = null; $('story-act').hidden = true; this.city.begin(o); return; }              // pressed, it goes: prompt() brings it back if there is something else to do
    if (this.deed && !this.talking) { const deed = this.deed; this.deed = null; this.play.begin(deed); return; }
    if (this.ride && !this.talking) { this.drive.board(this.ride.v); return; }
    if (this.till && !this.near) { this.render(TILL, this.bazaar.machine()); return; }
    if (!this.near && this.other && !this.talking) { this.greetOther(this.other); return; }          // a passer-by, someone at work, the procession
    if (this.near) this.interactWith(this.near);
  }

  /// A word with someone met on the way (folk.js, around).
  greetOther(p) {
    const who = this.folk.as(p);
    this.heading = Math.atan2(who.x - this.s.x, -(who.z - this.s.z));
    this.waveUntil = this.now + 1400;
    this.render(who, this.folk.talk(p));
  }

  /// A word with a neighbour.
  interactWith(n) {
    if (n.life?.carries && n.life.brings) { n.life.say('One second, my hands are full.', this.now); return; }       // they are bringing somebody their plate
    this.waveUntil = this.now + 1400;
    const c = this.folk.scene(n), shut = this.folk.shuts(n, c); if (shut) { this.render(n, shut); return; }
    const d = this.dialogue(n, c);
    this.folk.meet(c);
    this.render(n, d);
  }

  /// What this neighbour has to say, given where the story stands: the request, thanks, a hint, or a word that depends on
  /// what they are doing and on how one stands with them (`c`: folk.js, scene).
  dialogue(npc, c = this.folk.scene(npc)) {
    const q = this.quest(), st = q && q.steps[this.s.step], done = this.quests.find(x => x.giver === npc.id && this.s.done.includes(x.id) && !this.thanked.has(x.id));
    if (st && st.type === 'talk' && st.target === npc.id) {
      const o = st.offer;
      return { text: o.ask, choices: [{ ...o.yes, advance: true }, { ...o.no }] };
    }
    if (done) this.thanked.add(done.id);
    const text = done ? done.after : q && q.giver === npc.id && this.s.step > 0 ? q.hint : this.folk.kindness(npc, c)?.text || (c.known || c.heard ? this.folk.hello(c) : npc.talk.text);
    return { text: this.bazaar.greeting(npc) + text, choices: [...npc.talk.choices, ...this.bazaar.choices(npc), ...this.folk.number(npc, c, () => this.dialogue(npc).choices), this.folk.way(npc)] };
  }

  /// Someone one can talk with at length: not a machine, a message or a whole procession.
  person(npc, remote) { return npc && !npc.till && !remote && npc.folk?.kind !== 'procession' ? npc : null; }

  render(npc, d, remote = false) {
    if (npc.till) Object.assign(npc, { x: this.s.x, z: this.s.z });
    if (this.bazaar.open) this.bazaar.show(false);
    const who = this.person(npc, remote), clear = npc.till || d.clear, t = this.now / 1000;
    if (who && this.engaged.is('talk') && this.engaged.now.what.key === npc) this.engaged.now.touch(t); else if (who) this.engage(npc, t); else this.engaged.drop('other', t);
    if (who?.folk) { const { name, role } = this.folk.as(npc.folk); Object.assign(npc, { name, role }); }           // they may have said their name
    this.talking = npc;
    this.saidAt = [this.s.x, this.s.z];
    this.remote = remote;
    this.choices = d.choices;
    this.speakUntil = Math.max(this.now, this.saidUntil) + clamp(d.text.length * 55, 1200, 8000);
    this.leaving = d.end ? this.now + 2600 : 0;
    this.box.show({ title: npc.name + ' · ' + npc.role, bond: who && this.folk.bond(npc), who, end: d.end, text: this.drunk.hears(d.text, clear), choices: d.choices.map((c, i) => ({ label: this.drunk.hears(c.label, clear), go: () => this.pick(i) })) });
    $('story-act').hidden = true;
  }

  /// A talk goes on as long as the other is there and near; left without a word for long, they take their leave. Asked from
  /// the saddle, an errand's last question waits for its answer.
  engage(npc, t) {
    const rode = !!this.drive?.riding;
    this.engaged.begin({ kind: 'talk', key: npc, again: 0, reach: REACH * 2.6, barred: () => !rode && !!this.drive?.riding, other: () => (rode && this.drive?.riding ? this.s : npc.folk ? this.folk.stands(npc.folk) : this.crowd.includes(npc) ? npc : null),
      undone: why => { if (this.talking !== npc) return; if (why === 'silence') { const by = npc.life || npc.folk?.live; this.close(); by?.say?.('Well, I’ll leave you to it. Sampai nanti!', this.now); } else if (why !== 'other') this.close(); } }, t);
  }

  /// The visitor's turn: their hands move, then the other answers.
  spoke(text) { this.box.heard(text); this.saidUntil = this.now + clamp(text.length * 50, 600, 3000); }

  pick(i) {
    const c = this.talking && this.choices && this.choices[i], npc = this.talking;
    if (!c) return;
    this.spoke(c.label);
    if (c.go) {                                            // business, or a question: the next line, or the end of it
      const next = c.go();
      if (next === KEEP_OPEN) return;
      if (next) this.render(npc, next, this.remote); else this.close();
      return;
    }
    const goes = this.person(npc, this.remote) && !c.advance && !c.harmony;
    this.render(npc, { text: c.reply, choices: goes ? this.folk.choices(npc.folk || npc) : [] }, this.remote);
    if (c.harmony) this.toast(this.gain(c.harmony).join(' · '), 4200), this.save(), this.ui();
    if (c.advance) this.advance();
  }

  /// Words written or spoken: one of the answers on screen, a yes or a no to an errand, or anything else.
  tell(text) {
    const npc = this.talking;
    if (!this.person(npc, this.remote) || this.leaving) return;
    const said = plain(text), errand = this.choices.findIndex(c => c.advance), { wants } = understand(text);
    let i = this.choices.findIndex(c => plain(c.label) === said);
    if (i < 0 && errand >= 0) i = wants.includes('yes') ? errand : wants.includes('no') ? this.choices.findIndex(c => !c.advance) : -1;
    if (i >= 0) { this.pick(i); return; }
    this.spoke(text);
    const next = this.folk.say(npc.folk || npc, text), offer = errand >= 0 && this.choices;
    if (next) this.render(npc, offer && !next.end ? { ...next, choices: offer } : next);
  }

  close() {
    this.talking = null;
    this.engaged.finish('talk', this.now / 1000);
    this.leaving = 0;
    this.folk.asked++;                                     // an answer still on its way comes too late
    this.box.hide();
    this.other = null;
    if (this.play?.now && ['pray', 'gamelan'].includes(this.play.now.id)) this.play.stop();
    this.near = null;
    this.prompt();
  }

  toast(text, ms = 4200) {
    const el = $('story-toast');
    el.textContent = text;
    el.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { el.hidden = true; }, lasts(text, ms));
    this.notices.add(text); const phone = this.city?.handset; if (phone?.open) { el.hidden = true; phone.say_(text); }      // with the phone in hand, it is the phone that says it
  }

  ui() {
    const q = this.quest(), st = q && q.steps[this.s.step];
    this.board.tell(q ? q.title : 'Free roam', st ? st.text : !this.town.quests.length ? this.beyond() : `${this.town.quests.length === 3 ? 'All three' : 'All the'} stories have been told. Wander, say hello, breathe.`);
    const golden = !!st?.golden || (this.air || this.town.ambiance.light) === 'golden';
    this.golden = golden;
    this.paintSky();
    const told = st ? st.text : '';
    if (this.immersive && this.told !== null && told && told !== this.told) this.toast(q.title + ' — ' + told, 4200);        // the card is away
    this.told = told;
    GAUGES.forEach((g, i) => {
      const el = document.querySelector(`#story-gauges [data-gauge="${g.id}"]`);
      el.querySelector('i').style.width = this.s.gauges[i] + '%';
      el.querySelector('em').textContent = Math.round(this.s.gauges[i]);
      el.classList.toggle('low', this.s.gauges[i] < LOW);
    });
    this.bazaar?.ui();
    this.body?.ui();
  }

  /// Out in the country: the town nearest by, where stories wait.
  beyond() {
    const { island, frame } = this.w, near = island?.townBy(frame.from(this.s.x, this.s.z)), town = near && island.towns.find(t => t.id === near.id);
    return town ? `All of Bali is open. Stories are waiting for you in ${town.name}.` : 'All of Bali is open. Wander, say hello, breathe.';
  }

  // ------------------------------------------------------------------------------ painting

  /// Draws the people, the quest marker and the mini-map over the 3D view for this frame.
  paint(m, eye) {
    const canvas = this.w.canvas, layer = $('story-world');
    const { w, h } = this.w.box || { w: canvas.clientWidth, h: canvas.clientHeight }, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (layer.width !== Math.round(w * dpr) || layer.height !== Math.round(h * dpr)) {
      layer.width = Math.round(w * dpr);
      layer.height = Math.round(h * dpr);
    }
    const ctx = layer.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const tint = this.town.ambiance.tint;                                         // the town's light, as a faint wash
    ctx.fillStyle = `rgba(${tint[0]}, ${tint[1]}, ${tint[2]}, ${tint[3]})`; ctx.fillRect(0, 0, w, h);
    const view = { m, eye, w, h };
    const target = this.target();
    this.drawStandIns(ctx, view);
    if (target && target.prop) this.drawProp(ctx, view, target);
    const seen = this.figures(view, target).sort((a, b) => b.q - a.q);
    for (const f of seen) { if (f.animal) drawAnimal(ctx, f.animal, f.x, f.y, f.u, f.dir, f.moving); else if (!f.solid) drawPerson(ctx, f); }
    const taken = [...this.hudRects()], sought = f => !!target && target.npc === f.npc.id;                  // the one to find has the first place, then the nearest
    this.flag = null;
    for (const f of seen.filter(f => f.npc).reverse().sort((a, b) => sought(b) - sought(a))) this.drawLabels(ctx, f, view, sought(f), taken);
    this.drawVoices(ctx, view, taken);
    this.play.paint(ctx, (x, y, z) => this.project(view, x, y, z), (...what) => tag(...what, taken, w));
    this.dares.paint(ctx, view);
    if (target) this.drawMarker(ctx, view, target);
    if (this.atlas.pin) this.drawMarker(ctx, view, this.atlas.pin, LEAF);
    const errand = this.city.jobs.goal(), cab = this.city.hail.trip?.state === 'here' && this.city.hail.trip.m;
    if (errand) this.drawMarker(ctx, view, errand, SAFFRON);
    if (cab) this.drawMarker(ctx, view, cab, SAFFRON);
    this.overlay?.paint(ctx, view);
    if (this.taking) { this.taking = false; const snap = this.snap; this.snap = null; if (snap) snap(layer, a => this.headOf(view, a)); else this.develop(layer); }
    if (this.studio.on) this.studio.drawn(this.w.canvas);
    if (this.flashUntil > this.now) { ctx.fillStyle = `rgba(255, 250, 235, ${((this.flashUntil - this.now) / 420 * 0.85).toFixed(2)})`; ctx.fillRect(0, 0, w, h); }
    if (this.now - this.mapAt > 50) { this.mapAt = this.now; this.small.draw(target); }
  }

  /// True once those who live here are in their places; at once in a town whose folder has no places for them.
  get settled() { return !!this.lives || !this.town.scene.life.spots.length; }

  /// In the towns without 3D places, and until those have come (then lives.js takes over): each neighbour turns to the
  /// visitor when close, greets them on arriving, and otherwise follows a small routine:
  /// walk to a spot and back (`routine.to`) or keep at a task (`routine.work`). True while one of them moves near.
  moveCrowd(dt) {
    let busy = false;
    for (const n of this.crowd) {
      const dx = this.s.x - n.x, dz = this.s.z - n.z, d = Math.hypot(dx, dz), near = d < 9, r = n.routine;
      if (near && !n.wasNear && d > REACH * 0.8) n.waveUntil = this.now + 2200;
      n.wasNear = d < 13;
      n.walking = false;
      const was = n.speed || 0; n.speed = Math.max(0, was - dt * 3);
      if (near || this.talking === n) { n.heading = turnTo(n.heading, Math.atan2(dx, -dz), 0.12); continue; }
      if (!r || !r.to) { n.heading = turnTo(n.heading, n.face, 0.12); continue; }
      if (n.rest > 0) { n.rest -= dt; continue; }
      const goal = n.leg ? n.home : [n.home[0] + r.to[0], n.home[1] + r.to[1]], gx = goal[0] - n.x, gz = goal[1] - n.z, gd = Math.hypot(gx, gz);
      if (gd < 0.4) { n.leg ^= 1; n.rest = r.rest; continue; }
      const step = Math.min(gd, (n.speed = Math.min(EASY, Math.max(0.15, 1.3 * Math.sqrt(gd)), was + dt * 1.8)) * dt), nx = n.x + gx / gd * step, nz = n.z + gz / gd * step;
      if (!this.open(nx, nz) || Math.hypot(nx - this.s.x, nz - this.s.z) < 1.1) { n.leg ^= 1; n.rest = r.rest; continue; }
      n.x = nx; n.z = nz;
      n.heading = turnTo(n.heading, Math.atan2(gx, -gz), dt * 6);
      n.phase += step * gait('walk', n.tone, n.speed / EASY).rate;
      n.walking = true;
      busy = busy || d < 45;
    }
    return busy;
  }

  project(view, x, y, z) {
    const m = view.m;
    const q = m[3] * x + m[7] * y + m[11] * z + m[15];
    const sx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / q, sy = (m[1] * x + m[5] * y + m[9] * z + m[13]) / q;
    return { x: (sx + 1) / 2 * view.w, y: (1 - sy) / 2 * view.h, q };
  }

  /// The town's 3D places, about to be loaded. `walls`: where to write what stands in the way; null when it is written already.
  places(Stage, walls = this.obstacles) { return new Stage(this.w.renderer(), this.town.scene, Object.assign(Object.create(this.w), { obstacles: walls, area: this.town.area, coast: this.coast, population: new Population(this.town), open: (x, z) => this.open(x, z), needs: [...Object.values(this.town.vehicles).map(v => v[0]), ...this.quests.flatMap(q => q.steps.map(k => k.prop))].filter(Boolean) })); }

  /// The places with 3D models: fetched after the story has started; if that fails the flat drawings stay. `was`: the stage whose
  /// 3D context went away, as a telephone does; those who were about in it go on from where they were, and nothing is put twice.
  async makeStage(was = null) {
    try {
      this.Stage ||= (await import('./models.js')).Stage;
      this.stage = this.places(this.Stage, was?.ready ? null : this.obstacles);
      if (was) for (const kept of ['company', 'walkers', 'extras']) this.stage[kept] = was[kept];
      await this.stage.load();
      if (!was?.ready && !this.drive?.riding && !this.stays(this.s.x, this.s.z)) [this.s.x, this.s.z] = this.wayOut(this.s.x, this.s.z);      // a save from before the gates were shut
      this.w.redraw();
    } catch (error) { this.stageError = String(error); }
  }

  /// Whether it is the other's turn to speak.
  get speaking() { return this.now > this.saidUntil && this.now < this.speakUntil; }

  /// Who stands where and does what, for both the 3D bodies and the flat figures.
  actors() {
    const t = this.now / 1000, stride = phase => phase / (Math.PI * 2) * 1.15;             // seconds into the walk clip
    const moving = state => state === 'walk' || state === 'run';
    const mine = this.moving ? (this.speed > 2.3 ? 'run' : 'walk') : this.waveUntil > this.now ? 'wave' : this.talking ? (this.saidUntil > this.now || !this.person(this.talking, this.remote) ? 'talk' : 'listen') : 'idle';
    const you = { npc: null, x: this.s.x, z: this.s.z, heading: this.heading, state: mine, clip: mine, breath: this.body.breath, phase: this.phase, pace: this.speed / (mine === 'run' ? RUN : EASY), t, time: moving(mine) ? stride(this.phase) : t };
    if (this.studio?.rolling) you.hidden = true;                      // the trailer is of the place
    if (this.acting && (this.now > this.acting.until || this.speed > 0.5 || this.drive?.riding)) this.acting = null;
    if (mine !== 'walk' && mine !== 'run') {
      if (this.acting) { const { state, hold, at, low, bag, gives } = this.acting; Object.assign(you, { state, clip: 'idle', phase: (this.now - this.acting.since) / 1000, hold, at, low, bag, gives }); }
      else if (this.city?.handset.open) Object.assign(you, this.city.handset.stance());
      else if (this.atlas?.open) Object.assign(you, { state: 'phone', clip: 'idle', hold: 'hold_phone' });
      else if (mine === 'wave') you.phase = 1.4 - (this.waveUntil - this.now) / 1000;
      const to = this.talking?.x !== undefined ? this.talking : this.near; if (to && to.x !== undefined && !to.till) you.gaze = to;
    }
    const ride = this.drive?.rider(), town = !ride && this.city?.body(moving(mine));
    if (ride) Object.assign(you, ride, { clip: ride.state }); else if (town) { Object.assign(you, town, { clip: town.state }); if (town.on || (town.sits || town.gear || town.seat) && !this.talking) you.gaze = null; } else { you.tilt = this.drunk.tilt() || this.states.tilt(); const held = this.play.body() || this.thieves.body(); if (held && !you.tilt?.y) Object.assign(you, moving(mine) ? {} : held); const roams = this.dares.body() || this.roam.body(); if (roams) Object.assign(you, roams, roams.state ? { hold: null, gaze: null } : {}); }
    const lies = ride ? null : this.drunk.lying() || this.accident.body(); if (lies) Object.assign(you, lies, { at: null, sits: null, seat: null, gear: null, more: null, on: null, gives: null });
    const does = ride || town || you.tilt?.y ? null : this.together.body(moving(mine)) || this.talents.body(moving(mine)); if (does) Object.assign(you, does);
    const speaking = this.speaking;
    return [you, ...this.crowd.map((n, i) => {
      if (n.life) { const a = this.lives.pose(n.life, t + i * 1.9, speaking); return { npc: n, ...a, clip: a.state === 'listen' ? 'idle' : a.state, time: moving(a.state) ? stride(a.phase) : a.t }; }
      const state = this.talking === n ? (speaking ? 'talk' : 'listen') : n.waveUntil > this.now ? 'wave' : n.walking ? 'walk' : n.routine && n.routine.work && d2(n, this.s) > 9 ? 'work' : 'idle';
      return { npc: n, x: n.x, z: n.z, heading: n.heading, state, clip: state, phase: state === 'wave' ? 1.4 - (n.waveUntil - this.now) / 1000 : n.phase, pace: Math.max(0.1, (n.speed || EASY) / EASY), t: t + i * 1.9, time: moving(state) ? stride(n.phase) : t + i * 1.9 };
    })];
  }

  /// Poses the 3D people for this frame and remembers who was drawn.
  dress() {
    if (this.stage.layer.renderer.layer !== this.stage.layer) {          // the WebGL context was lost and restored
      const was = this.stage; this.stage = null; this.inModel = new Set(); this.makeStage(was); return;
    }
    if (!this.settled && this.stage.ready) {               // the places stand: people may start living among them
      this.lives = new Lives(this);
      this.stage.company.walkers.push(...this.lives.regulars);
      this.stage.company.standing = this.lives.people.map(p => p.b);
    }
    const actors = this.actors(), speaking = this.speaking, extras = (this.stage.extras || []).map((p, i) => {          // the crew draws them too, with a body as fine as the neighbours'
      p.own = true;
      p.npc ||= { id: 'extra' + i, tone: { ...p.tone, town: this.town.id, trade: '' } };
      const t = this.now / 1000 + i * 2.7, spoken = this.talking?.folk?.key === 'e' + i, free = p.clip === 'talk' || p.clip === 'idle';
      p.turned = turnTo(p.turned ?? p.heading, spoken && free ? Math.atan2(this.s.x - p.x, -(this.s.z - p.z)) : p.heading, 0.1);
      return { npc: p.npc, x: p.x, z: p.z, y: p.y, heading: p.turned, state: free && spoken ? (speaking ? 'talk' : 'listen') : p.clip === 'talk' && Math.sin(t * 0.7) < 0 ? 'listen' : p.clip, phase: 0, t, gaze: spoken ? this.s : null };
    });
    this.crew ||= new Crew(this.w, this.playerTone);        // the hero and the neighbours; the stage keeps the places and the passers-by
    this.w.renderer().crew = this.crew;
    const ground = (x, z) => this.w.ground(x, z);
    if (!this.yard && this.stage.ready) {                    // once the places are there to be kept clear of
      const bare = this.town.laid ? () => true : this.coast?.breaks ? (x, z) => this.coast.off(x, z) > -this.coast.sand : () => false;      // nobody gardens on the sand of an open beach, nor on a quay
      const room = (x, z) => !bare(x, z) && [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].every(([dx, dz]) => this.open(x + dx, z + dz));
      this.yard = garden(this.crowd.map(n => n.home || [n.x, n.z]), room).map(p => ({ ...p, size: p.kind === 'banana' ? 1.15 : 1, y: ground(p.x, p.z) }));
      if (this.stage.wild) this.yard.forEach(p => this.obstacles.grow(p.kind, p.x, p.z, p.size));
    }
    if (this.yard && this.stage.wild && !this.stage.sown) { this.stage.sown = true; this.yard.forEach(p => this.stage.wild.grow(p)); }      // and again in a stage made anew
    const you = [this.s.x, this.s.z], spoken = this.talking ? this.talking.folk?.key : this.together.key;
    if (!this.streetlife && this.w.street) { this.streetlife = new Streetlife(this, this.w.street, this.stage.company.folk, this.w.street.rules); this.fauna.settle(this.w.street.dogs); }
    const since = Math.min(0.1, Math.max(0, (this.now - (this.dressed ?? this.now)) / 1000)); this.dressed = this.now;
    const small = this.w.renderer().tier?.name === 'mobile', { lines, promenade } = this.town.scene, company = this.stage.company;
    if (!this.promenade && promenade) this.promenade = new Promenade(this, lines[promenade.line], promenade, company.folk);
    if (!this.surfers && this.town.scene.surf && this.coast?.breaks) this.surfers = new Surfers(this, this.town.scene.surf, company.folk);
    const along = this.promenade?.step(since, this.now, you, this.sky, spoken, speaking, [...company.passers.filter(p => !p.cruise).map(p => p.at), ...(this.lives?.people || []).map(p => p.b), ...this.crowd, ...this.fauna.pack], small ? 0.7 : 1) || NOBODY;
    const sailing = this.city.boats.people(since, this.now, you, this.sky, spoken, speaking, this.crowd, small ? 0.6 : 1), scene = this.city.scenes(), riding = this.surfers?.step(since, this.now, you, this.w.clock, this.sky, spoken, small ? 0.6 : 1) || NOBODY, same = this.about?.a === along && this.about.b === sailing && this.about.c === scene && this.about.d === riding, going = sailing.length || scene.length || riding.length ? (same ? this.about : (this.about = { a: along, b: sailing, c: scene, d: riding, all: along.concat(sailing, scene, riding) })).all : along;
    const duty = this.streetlife?.about; if (duty && (this.stage.duty !== duty || this.stage.going !== going)) { Object.assign(this.stage, { duty, going, walkers: company.walkers.concat(duty, going) }); }       // nobody walks or rides through them
    const others = company.step(this.now, you, this.w.renderer().trafficSource, spoken, speaking, (this.streetlife?.step(since, this.now, you, spoken, speaking, small ? 9 : 14) || []).concat(going), this.sky, p => this.manners.over(p));
    for (const npc of company.around(this.now, you, this.w.renderer().trafficSource)) this.crew.expect(npc);
    if (this.lives) others.push(...this.lives.actors(speaking));
    others.push(...this.city.actors());
    this.kennel ||= new Kennel(this.w);
    this.kennel.frame(this.now, this.fauna.pack, this.pose.eye);
    this.troop ||= new Kennel(this.w, MACAQUES);
    this.troop.frame(this.now, this.fauna.apes.pack, this.pose.eye);
    this.pride ||= new Kennel(this.w, CATS);
    this.pride.frame(this.now, this.fauna.cats.pack, this.pose.eye);
    this.crew.kennels = [this.kennel, this.troop, this.pride];
    this.crew.water = this.drive?.riding || this.city.aboard ? null : this.roam.wake(LIGHT[this.sky] ?? 1);
    this.crew.hulls = this.city.live ? this.city.boats.hulls(LIGHT[this.sky] ?? 1) : null;
    others.push(...this.together.cast([actors, extras, others])); this.manners.listen(others); this.manners.listen(extras); this.manners.listen(actors.slice(1));
    const all = [...actors, ...extras, ...others];
    this.mingle.step(since, all); this.uproar.step(since, all); this.bodies.step(since, all, this.fauna.list); this.feelings.tell(all); this.handover.step(since, all); this.doors.step(since, all); this.brush.step(since, all);
    const wheels = this.stage.rides; wheels?.gather(this); if (wheels?.ready) wheels.list.push(...this.city.rides());
    this.crew.frame(this.now, wheels?.people.length ? all.concat(wheels.people) : all, this.pose.eye, [...beasts(this.fauna.items(), this.pose.eye, this.now, ground), ...plants(!this.yard || this.stage.wild ? [] : this.yard, this.pose.eye, ground)]);
    const props = this.pickup.props(); props.push(...this.thieves.props());
    if (this.drive) props.push(...this.drive.props(this.pose.eye));
    if (this.promenade) props.push(...this.promenade.props(this.pose.eye));
    if (this.surfers) props.push(...this.surfers.props(this.pose.eye));
    props.push(...this.play.props(this.pose.eye), ...this.city.props());
    props.push(...Crowd.loads(others), ...held([...actors, ...others]), ...this.city.gym.things([...actors, ...others]));
    this.stage.shown = [...extras, ...others].filter(a => a.drawn).length;
    this.w.renderer().seen = this.pose.seen;
    this.stage.frame(this.now, this.pose.eye, [this.s.x, this.s.z], props);
    this.inModel = new Set(actors.filter(a => a.drawn).map(a => a.npc || 'player'));
  }

  /// The flat drawings of the places whose model could not be loaded.
  drawStandIns(ctx, view) {
    for (const p of this.town.scene.props) {
      const icon = ICONS[p.model];
      if (!icon || (this.stage && this.stage.layer.has(p.model))) continue;
      const gy = this.w.ground(p.x, p.z), foot = this.project(view, p.x, gy, p.z), top = this.project(view, p.x, gy + 1.6, p.z);
      if (foot.q > 0.5 && foot.q < 140 && !this.w.occluded(view.eye, p.x, gy + 1, p.z)) drawProp(ctx, icon, foot.x, foot.y, foot.y - top.y);
    }
  }


  figures(view, target) {
    const out = [], { eye } = view, t = this.now / 1000;
    const place = (x, z, heading, tone, extra) => {
      const gy = this.w.ground(x, z), foot = this.project(view, x, gy, z), top = this.project(view, x, gy + HEIGHT, z);
      const h = foot.y - top.y;
      if (foot.q < 0.5 || foot.q > 260 || h < 4 || foot.x < -90 || foot.x > view.w + 90 || foot.y < -20 || foot.y > view.h + 180) return;
      const cx = eye[0] - x, cz = eye[2] - z, l = Math.hypot(cx, cz) || 1;
      const front = (Math.sin(heading) * cx - Math.cos(heading) * cz) / l, side = (Math.cos(heading) * cx + Math.sin(heading) * cz) / l;
      out.push({ x: foot.x, y: foot.y, h, q: foot.q, tone, front, side, t, detail: l < NEAR && h > 50, ...extra });
    };
    for (const p of this.actors()) {
      if (p.npc) { const [ox, oz] = this.bodies.shift(p.npc.id); p.x += ox; p.z += oz; }
      if (p.npc && this.w.occluded(eye, p.x, this.w.ground(p.x, p.z) + 1.4, p.z)) continue;
      place(p.x, p.z, p.heading, p.npc ? p.npc.tone : this.playerTone, { npc: p.npc, state: p.state, phase: p.phase, t: p.t, solid: this.inModel.has(p.npc || 'player') });
    }
    for (const it of this.fauna.items(!this.crew)) if (!(this.crew && SOLID_ANIMALS.has(it.a.kind))) this.placeAnimal(out, view, it);
    return out;
  }

  /// Adds one animal to the figures if it is near and on the screen: its feet, its size in pixels and which way it faces.
  placeAnimal(out, view, { a, x, y, z }) {
    const foot = this.project(view, x, y, z), up = this.project(view, x, y + 1, z);
    const u = foot.y - up.y;
    if (foot.q < 0.5 || foot.q > (a.kind === 'bird' ? 320 : 90) || u < 3 || foot.x < -60 || foot.x > view.w + 60 || foot.y < -40 || foot.y > view.h + 80) return;
    const ahead = this.project(view, x + Math.sin(a.heading), y, z - Math.cos(a.heading));
    out.push({ animal: a, x: foot.x, y: foot.y, u, q: foot.q, dir: ahead.x >= foot.x ? 1 : -1, moving: a.kind === 'bird' || a.kind === 'dragonfly' || a.kind === 'fish' || a.fled > 0 || (!!a.goal && a.wait <= 0) });
  }

  /// The head of somebody at { x, z, tall }, as a circle on the page, or null when it is not on the screen.
  headOf(view, a) {
    const g = this.w.ground(a.x, a.z), t = a.tall || 1, p = this.project(view, a.x, g + 1.6 * t, a.z), q = this.project(view, a.x, g + 1.4 * t, a.z), box = this.w.canvas.getBoundingClientRect(), r = Math.abs(q.y - p.y) * 0.95;
    return p.q > 0.3 && r > 12 && p.x > r * 0.6 && p.x < view.w - r * 0.6 && p.y > r * 0.5 && p.y < view.h - r ? { x: box.left + p.x, y: box.top + p.y, r } : null;
  }

  /// The screen areas the HUD covers (hidden parts have no box), with a little room around them.
  hudRects() {
    if (this.now - this.hudAt < 250) return this.hud;
    this.hudAt = this.now;
    const origin = $('story-world').getBoundingClientRect();
    this.hud = ['story-card', 'story-state', 'story-map', 'story-buttons', 'story-panel', 'story-restore', 'story-dock', 'story-song', 'story-dash', 'story-talk', 'story-toast', 'story-wheel', 'story-town', 'story-gym', 'story-handset', 'story-banner'].map(id => $(id).getBoundingClientRect())
      .filter(r => r.width > 0 && r.height > 0)
      .map(r => ({ l: r.left - origin.left - 6, t: r.top - origin.top - 6, r: r.right - origin.left + 6, b: r.bottom - origin.top + 6 }));
    return this.hud;
  }

  /// `sought`: the one the story sends to; how far that is stands beside the name.
  drawLabels(ctx, f, view, sought, taken) {
    const n = f.npc, d = Math.hypot(n.x - this.s.x, n.z - this.s.z), lift = f.h * 1.18;
    if (d < 45) { const at = tag(ctx, sought && d > 3 ? `${n.name} · ${Math.round(d)} m` : n.name, f.x, f.y, lift, sought ? 'quest' : 'plain', taken, view.w); if (sought) this.flag = at; }
    if (d < 16 && !this.talking && !this.lives) {
      const line = n.ambient[Math.floor(this.now / 6500 + this.crowd.indexOf(n)) % 2];
      bubble(ctx, line, f.x, f.y - lift - 26, view.w, this.hudRects());
    }
  }

  /// What is being said aloud nearby, over the two closest; and the names of the regulars one has met.
  drawVoices(ctx, view, taken) {
    const place = (x, z) => { const gy = this.w.ground(x, z), p = this.project(view, x, gy + 2, z); return p.q > 0.5 && p.x > -40 && p.x < view.w + 40 && !this.w.occluded(view.eye, x, gy + 1.6, z) ? p : null; };
    for (const p of this.lives?.regulars || []) {
      if (!this.bonds.known(p.id) || !this.bonds.of(p.id).met || Math.hypot(p.x - this.s.x, p.z - this.s.z) > 22) continue;
      const at = place(p.x, p.z);
      if (at) tag(ctx, p.soul.name, at.x, at.y, 0, 'plain', taken, view.w);
    }
    if (this.talking) return;
    const full = taken.filter(r => !r.name || r.sought);   // the HUD and the one to find; and the second bubble steps aside for the first
    for (const v of [...[this.accident.voice(), this.bodies.voice()].filter(Boolean), ...this.uproar.voices(), ...this.together.voices(), ...this.city.voices(), ...this.manners.voices(), ...(this.lives?.voices() || [])].slice(0, this.uproar.of.size > 1 ? 3 : 2)) { const at = place(v.x, v.z); if (at) full.push(bubble(ctx, v.text, at.x, at.y - 24, view.w, full)); }
  }

  drawProp(ctx, view, target) {
    const { prop } = target;
    if (this.stage?.layer.has(prop)) return;                 // it stands there in 3D (pickup.js)
    const gy = this.w.ground(target.x, target.z), foot = this.project(view, target.x, gy, target.z), top = this.project(view, target.x, gy + 1.3, target.z);
    if (foot.q > 0.5 && foot.q < 300) drawProp(ctx, prop, foot.x, foot.y, foot.y - top.y);
  }

  /// A coral diamond over the place the story asks for, with its distance; over the name of somebody whose name is written, which has it.
  drawMarker(ctx, view, target, colour = CORAL) {
    const gy = this.w.ground(target.x, target.z), lift = target.npc ? 2.9 : 2.6, flag = target.npc && colour === CORAL ? this.flag : null;
    const p = flag ? { q: 1, x: flag.x, y: flag.top - 14 + Math.sin(this.now / 380) * 2 } : this.project(view, target.x, gy + lift + Math.sin(this.now / 380) * 0.12, target.z);
    if (p.q < 0.5 || p.x < 12 || p.x > view.w - 12 || p.y < 12 || p.y > view.h - 12) return;
    if (flag && this.hudRects().some(r => p.x > r.l && p.x < r.r && p.y - 12 < r.b && p.y + 10 > r.t)) return;      // half behind the card, it says nothing
    ctx.fillStyle = colour; ctx.strokeStyle = '#fff6e6'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 10); ctx.lineTo(p.x + 8, p.y); ctx.lineTo(p.x, p.y + 10); ctx.lineTo(p.x - 8, p.y); ctx.closePath();
    ctx.fill(); ctx.stroke();
    if (flag) return;
    ctx.font = '600 11px -apple-system, system-ui, sans-serif';
    ctx.fillStyle = '#fff6e6'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0, 30, 36, 0.8)'; ctx.shadowBlur = 4;
    ctx.fillText(Math.round(Math.hypot(target.x - this.s.x, target.z - this.s.z)) + ' m', p.x, p.y + 13);
    ctx.shadowBlur = 0;
  }
}
