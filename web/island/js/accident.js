// Island Story: what happens to the visitor when something on wheels and they meet. A driver who sees somebody step out
// brakes (traffic.js, priority.js); when it is too late the two touch, and how hard they do is worked out from their speeds
// and from where they touch (impact.js). A light touch makes one stumble; a harder one puts one down, on the side one was
// pushed; the worst take the colour out of the picture until one sits up. Then one gets to one's feet (falls.js), limps for
// a while, and goes on. On a scooter one comes off it; at a wheel the belt holds.
// It costs health and nothing else: nobody dies, there is no blood, no guard comes, and nobody but the visitor is ever hurt.

import { MASS, REST, closing, fallsClear, fallsTo, lasts, meet, pall, sweep, thrown, touch, weigh } from './impact.js';
import { stumble } from './falls.js';
import { KINDS } from './traffic.js';
import { TYPES } from './drive.js';

const $ = id => document.getElementById(id), TAU = Math.PI * 2;
const BODY = 0.32, STUMBLE = 620, GRACE = 1600;            // the room one takes, metres; milliseconds; how long one is left alone once back on one's feet
const SPENT = 4;                                           // the health with which nobody gets up again on their own
const FEET = 9;                                            // metres a second: faster than anyone runs
const NAMES = { scooter: 'Un scooter', car: 'Une voiture', suv: 'Une voiture', taxi: 'Un taxi', van: 'Un van', bus: 'Un bus', decker: 'Un bus' };
const SORRY = {
  1: ['Hati-hati ! Doucement !', 'Eh ! Attention à toi !', 'Pelan-pelan ! Regarde la route.'],
  2: ['Aduh ! Maaf ! Rien de cassé ?', 'Maaf, maaf ! Ça va ?', 'Astaga ! Assieds-toi un moment.'],
  3: ['Astaga ! Ne bouge pas, respire.', 'Ya Tuhan… Maaf ! Tu m’entends ?', 'Aduh ! Reste au sol, prends ton temps.'],
};
const TITLE = { 1: 'Bousculade', 2: 'Choc', 3: 'Choc violent' };

export class Accident {
  constructor(story) {
    this.story = story;
    this.now = null;                                      // { since, level, hurt, long, px, pz: which way one was pushed }
    this.card = null;                                     // what the interface says of it: { title, why, hurt, level, since, long }
    this.safe = 0;                                        // until when nothing new happens
    this.slide = null;                                    // thrown: { x, z: metres a second, left }
    this.said = null;
    this.count = 0;
    this.was = null;
  }

  /// Whether one is held where one is: a stumble, a fall, a knock at the wheel.
  get held() { return !!this.now; }

  reset() { this.now = this.slide = this.said = this.was = this.card = null; this.safe = 0; this.colour(0); this.ui(); }

  /// Whether one was hurt a moment ago: what is said of it if one's strength gives out.
  get fresh() { return !!this.hurtAt && this.story.now - this.hurtAt < 20000; }

  // ------------------------------------------------------------------------------ who is about, for the traffic

  /// The vehicles of the story near the visitor, as boxes: the one they ride, those left about, the drivers one calls, Buzz's.
  fleet() {
    const st = this.story, { x, z } = st.s, out = [], drive = st.drive, near = m => Math.abs(m.x - x) < 90 && Math.abs(m.z - z) < 90;
    const add = (o, m, half, v, kilos, more) => { const b = o.box ||= {}; Object.assign(b, { x: m.x, z: m.z, hx: Math.sin(m.h), hz: -Math.cos(m.h), l: half[0], w: half[1], v, m: kilos }, more); out.push(b); };
    for (const v of drive?.fleet.values() || []) { const { m } = v, k = TYPES[m.type]; if (!k.boat && near(m)) add(v, m, m.half || k.half, v === drive.riding ? m.v : 0, MASS[m.type], { you: v === drive.riding || undefined }); }
    for (const { m } of st.city?.hail?.all() || []) if (near(m)) add(m, m, m.half || TYPES.scooter.half, m.v || 0, MASS.scooter);
    const r = st.city?.moments?.ride; if (r && near(r)) add(r, r, TYPES.scooter.half, r.state === 'rides' ? r.m.v : 0, MASS.scooter);
    return out;
  }

  /// Those who are on foot near (x, z), the visitor among them.
  folk(x, z, r) {
    const st = this.story, out = [], put = p => { if (p && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) out.push(p); };
    if (!st.drive?.riding && !st.city?.aboard) out.push({ x: st.s.x, z: st.s.z, you: true });
    st.crowd.forEach(put); for (const w of st.stage?.walkers || []) put(w.at); for (const p of st.city?.moments?.parts || []) if (!p.flies) put(p.at);
    return out;
  }

  /// Whether wheels may go there to pass something: no house, nothing that stands, not the ground of a temple.
  open(x, z) { const st = this.story; return !st.w.solid(x, z) && !st.obstacles.hit(x, z, 0.1) && !(st.drive?.temple(x, z) < 0.5) && !(st.coast?.off(x, z) > -1); }

  // ------------------------------------------------------------------------------ each frame

  /// After the visitor has moved, before the traffic does. True while it needs the picture drawn anew.
  step(dt) {
    const st = this.story, { s, now } = st, was = this.was, riding = st.drive?.riding;
    this.was = [s.x, s.z];
    if (this.card && now - this.card.since > this.card.long) { this.card = null; this.ui(); }
    if (this.now) return this.pass(dt);
    if (now < this.safe || dt <= 0 || !st.w.traffic?.sense) return false;
    const far = was ? Math.hypot(s.x - was[0], s.z - was[1]) : 9, own = riding ? Math.hypot(riding.m.v, riding.m.u || 0) : FEET;
    if (far > own * dt + 0.25) return false;                 // one is taken there, by a story, a bemo or the next ground: not by one's feet or wheels
    const ux = (s.x - was[0]) / dt, uz = (s.z - was[1]) / dt;
    if (riding) return !st.drive.moment && this.rammed(riding, dt);
    if (st.city?.held || st.city?.aboard || st.drunk.held || st.roam.swims || st.roam.over || st.wardrobe?.open) return false;
    for (const b of this.wheels()) {
      if (!(b.v > 0.6) || Math.abs(b.x - s.x) > 7 || Math.abs(b.z - s.z) > 7) continue;
      const hit = sweep(b, s.x, s.z, BODY, ux, uz, dt); if (!hit) continue;
      if (this.struck(b, hit, ux, uz)) return true;
    }
    return false;
  }

  /// All that rolls near the visitor: the traffic's own, and the story's that somebody rides.
  wheels() { const { sense } = this.story.w.traffic; return [...sense.wheels.filter(i => i.cruise && i.box && !i.free).map(i => i.box), ...this.fleet().filter(b => !b.you && b.v)]; }

  // ------------------------------------------------------------------------------ on foot

  struck(b, hit, ux, uz) {
    const st = this.story, item = b.item, kind = item ? KINDS[item.kind] : 'scooter', vx = b.hx * b.v, vz = b.hz * b.v, speed = closing(vx, vz, ux, uz, hit.nx, hit.nz);
    const blow = weigh('foot', speed, MASS.foot, b.m || MASS[kind === 'scooter' ? kind : kind === 'van' || kind === 'bus' ? 'minibus' : 'car']);
    st.shoved(hit.nx * (hit.deep + 0.04), hit.nz * (hit.deep + 0.04));
    if (item && blow.level) { item.speed *= blow.level > 1 ? 0.3 : 0.5; item.wait = st.w.traffic.time + (blow.level > 1 ? 4 + blow.level : 1.2); item.kept = 0; }
    if (!blow.level) return false;
    const px = vx - ux * 0.35 + hit.nx * speed * 0.5, pz = vz - uz * 0.35 + hit.nz * speed * 0.5, l = Math.hypot(px, pz) || 1;
    this.begin(blow, px / l, pz / l, `${NAMES[kind] || NAMES.scooter} t’a ${blow.level > 1 ? 'fait tomber' : 'touché'}`);
    this.say(blow.level, b); if (blow.level > 1) st.sound?.play('horn', 0.15);
    return true;
  }

  /// Down, or nearly: one is pushed along (px, pz).
  begin(blow, px, pz, why) {
    const st = this.story, { level, hurt, shock } = blow, side = level > 1 ? fallsClear(st.heading, px, pz, (x, z) => this.lies(st.s.x + x, st.s.z + z)) : fallsTo(st.heading, px, pz), far = thrown(blow), long = level > 1 ? lasts(level) : STUMBLE;
    this.count++; this.hurtAt = st.now; this.now = { since: st.now, level, hurt, long, px, pz, shock, fall: side };
    this.card = { title: TITLE[level], why, hurt, level, since: st.now, long: Math.max(1900, long) };
    this.slide = { x: px * far * 2.6, z: pz * far * 2.6, left: 0.77 };        // it eases off to nothing: metres = speed * time / 2
    st.keys.clear(); st.speed = 0; st.moving = false; st.running = false; st.acting = null;
    if (st.talking) st.close(); st.together?.enough();
    st.sound?.play('thud', 0, level > 1 ? 1 : 0.5);
    st.body.hurt(hurt);
    if (level > 1) {
      st.drunk.fall('fall', side.side, { way: side.way, level }); st.drunk.limp(level > 2 ? 1 : 0.5);
      st.lives?.stir('crash', st.s.x, st.s.z);
      const helped = this.watched(); if (helped) this.now.helped = helped;
    }
    this.ui(); st.w.redraw();
  }

  /// Whether a body can lie there: no house, nothing that stands, no vehicle.
  lies(x, z) { const st = this.story; return !st.w.solid(x, z) && !st.obstacles.hit(x, z, 0.12) && !this.near(x, z); }
  near(x, z) { return [...(this.story.w.traffic?.sense?.wheels || []).filter(i => i.box && !i.free && !i.gone).map(i => i.box), ...this.fleet()].some(b => Math.abs(b.x - x) < 6 && Math.abs(b.z - z) < 6 && touch(b, x, z, 0.1)); }

  /// Someone near enough to have seen it.
  watched() { const { s, crowd, stage } = this.story, near = (x, z) => Math.hypot(x - s.x, z - s.z) < 14; return crowd.find(n => near(n.x, n.z))?.name || ((stage?.walkers || []).some(w => w.at && near(w.at.x, w.at.z)) ? 'Quelqu’un' : null); }

  /// The seconds that follow, until one stands on one's own feet again.
  pass(dt) {
    const st = this.story, n = this.now, t = st.now - n.since;
    if (this.slide) {
      const q = this.slide, k = Math.max(0, q.left / 0.77); q.left -= dt;
      if (q.left <= 0) this.slide = null; else if (!st.drive?.riding) st.slide(q.x * k * dt, q.z * k * dt);
    }
    if (n.level > 2) this.colour(pall(t, n.belt ? { lie: 500, sit: 600 } : REST[3]));
    if (t >= n.long || n.level > 1 && !n.belt && !st.drunk.down) { this.end(); return true; }
    if (st.now - (this.uiAt || 0) > 90) this.ui();
    return true;
  }

  /// Back in a state one can play from: on free ground, nothing held down, nothing running.
  end() {
    const st = this.story, { s } = st, n = this.now; this.now = this.slide = null; this.safe = st.now + GRACE; this.colour(0);
    if (st.drunk.down && !st.drunk.fainted) st.drunk.down = null;
    if (!st.drive?.riding) { if (!st.roam.swims && !st.free(s.x, s.z, s, 0.4)) { const [x, z] = st.wayOut(s.x, s.z); s.x = x; s.z = z; } st.keys.clear(); st.speed = 0; st.moving = false; }
    if (n.level > 1 && st.body.s.health <= SPENT) { st.body.collapse(); this.card = null; }                // nothing left to get up with: one comes round somewhere safe, looked after
    else if (n.level > 1 && !n.belt) st.toast(n.helped ? `${n.helped} t’aide à te relever. Tu boites un peu.` : 'Debout. Tu boites un peu.', 3200);
    this.ui(); st.ui(); st.save();
  }

  /// What the one at the handlebars has to say.
  say(level, at) { const l = SORRY[level], b = at; this.said = { text: l[this.count % l.length], x: b.x, z: b.z, b, from: this.story.now + (level > 1 ? 500 : 0), until: this.story.now + (level > 1 ? 4600 : 2200) }; }
  voice() { const v = this.said; if (!v || this.story.now > v.until) return null; return this.story.now < v.from ? null : { text: v.text, x: v.b.x, z: v.b.z }; }

  // ------------------------------------------------------------------------------ on a vehicle

  /// Somebody runs into the vehicle one is on.
  rammed(v, dt) {
    const { m } = v; if (TYPES[m.type].boat) return false;
    const mine = v.box || this.fleet().find(b => b.you); if (!mine) return false;
    Object.assign(mine, { x: m.x, z: m.z, hx: Math.sin(m.h), hz: -Math.cos(m.h), v: m.v });
    for (const b of this.wheels()) {
      if (!(b.v > 0.6) || Math.abs(b.x - m.x) > 9 || Math.abs(b.z - m.z) > 9) continue;
      const hit = meet(mine, b); if (!hit) continue;
      if (b.item) { b.item.speed *= 0.3; b.item.wait = this.story.w.traffic.time + 3; }
      return this.ridden(v, { vx: mine.hx * m.v, vz: mine.hz * m.v }, { nx: hit.nx, nz: hit.nz, vx: b.hx * b.v, vz: b.hz * b.v, kilos: b.m || MASS[b.item && KINDS[b.item.kind] !== 'scooter' ? 'car' : 'scooter'], item: b.item });
    }
    return false;
  }

  /// What stands, or comes, at the point where the vehicle touched: which way it throws one back, its speed, its weight.
  against(m, at) {
    const st = this.story; let best = null, near = 0.6;
    for (const b of [...(st.w.traffic?.sense?.wheels || []).filter(i => i.box && !i.free).map(i => i.box), ...this.fleet().filter(b => !b.you)]) { const hit = Math.abs(b.x - at[0]) < 5 && Math.abs(b.z - at[1]) < 5 && touch(b, at[0], at[1], 0.35); if (hit && hit.deep > near - 0.6) { near = hit.deep + 0.6; best = [b, hit]; } }
    if (best) { const [b, hit] = best; return { nx: hit.nx, nz: hit.nz, vx: b.hx * b.v, vz: b.hz * b.v, kilos: b.m || MASS[b.item && KINDS[b.item.kind] !== 'scooter' ? 'car' : 'scooter'], item: b.item, b }; }
    let nx = 0, nz = 0; for (let k = 0; k < 16; k++) { const x = Math.sin(k / 16 * TAU), z = Math.cos(k / 16 * TAU); if (!st.drive.solid(at[0] + x * 0.4, at[1] + z * 0.4)) { nx += x; nz += z; } }
    const l = Math.hypot(nx, nz); if (l < 0.5) { nx = -Math.sin(m.h) * Math.sign(m.v || 1); nz = Math.cos(m.h) * Math.sign(m.v || 1); } else { nx /= l; nz /= l; }
    return { nx, nz, vx: 0, vz: 0, kilos: MASS.wall };
  }

  /// The vehicle one rides hit something: `own` its speed before, `it` what it hit. True when that changed anything.
  ridden(v, own, it) {
    const st = this.story, { m } = v, k = TYPES[m.type]; if (st.now < this.safe || this.now) return false;
    const speed = closing(it.vx, it.vz, own.vx, own.vz, it.nx, it.nz), blow = weigh(k.lean ? 'two' : 'car', speed, MASS[m.type] || MASS.car, it.kilos);
    if (!blow.level) { if (speed > 1.2) st.sound?.play('thud', 0, 0.35); return false; }
    if (it.item) { it.item.speed *= 0.4; it.item.wait = st.w.traffic.time + 3 + blow.level; this.say(Math.min(2, blow.level), it.b || it.item.box); }
    st.sound?.play('thud', 0, blow.level > 1 ? 1 : 0.6); if (blow.level > 1) st.sound?.play('iron');
    const mine = Math.hypot(own.vx, own.vz), fault = mine > 5 && mine > Math.hypot(it.vx, it.vz);
    if (k.lean && blow.level > 1) {                       // off the saddle, and on the way one was going
      const px = own.vx * 0.6 + it.nx * speed * 0.5, pz = own.vz * 0.6 + it.nz * speed * 0.5, l = Math.hypot(px, pz) || 1;
      st.drive.tumble({ ...blow, px: px / l, pz: pz / l, fault });
      if (fault) st.bazaar.deed('reckless', '', 'Choc : va moins vite');
      this.begin(blow, px / l, pz / l, `Chute ${m.type === 'bike' ? 'de vélo' : 'de scooter'}`); return true;
    }
    st.body.hurt(blow.hurt); this.count++; this.safe = st.now + 900;
    this.hurtAt = st.now; if (fault) st.bazaar.deed('reckless', '', 'Choc : va moins vite');
    this.card = { title: k.lean || blow.level < 2 ? 'Choc léger' : TITLE[blow.level], why: k.lean ? 'Tu tiens bon sur la selle' : 'La ceinture a tenu', hurt: blow.hurt, level: blow.level, since: st.now, long: 2400 };
    if (!k.lean && blow.level > 1) { this.now = { since: st.now, level: blow.level, hurt: blow.hurt, long: blow.level > 2 ? 1900 : 900, belt: true, shock: blow.shock }; m.v *= 0.3; m.stun = this.now.long / 1000; st.keys.clear(); if (blow.level > 2) st.lives?.stir('crash', m.x, m.z); }
    this.ui(); return true;
  }

  // ------------------------------------------------------------------------------ what is seen

  /// The colour that is gone, 0 to 1; none of it when one asked for fewer effects.
  colour(k) { const r = this.story.w.renderer?.(); if (r) r.pall = this.story.drunk.calm ? 0 : k > 0.004 ? k : 0; }

  /// A small jolt of the camera, once, that dies away: metres.
  jolt() {
    const n = this.now, t = n ? (this.story.now - n.since) / 1000 : 9; if (t > 0.5 || this.story.drunk.calm) return 0;
    return Math.min(0.11, 0.018 * n.shock) * Math.sin(t * 21) * (1 - t / 0.5) ** 2;
  }

  /// How the body stands while one is caught off balance; the falls are drunk.js's, which knows of the other ones too.
  body() {
    const n = this.now; if (!n || n.level > 1 || n.belt) return null;
    const { p, pitch, roll } = stumble(n.fall, (this.story.now - n.since) / n.long); return { state: 'fall', clip: 'idle', fall: p, tilt: { pitch, roll, y: 1e-4 }, hold: null, gaze: null };
  }

  /// What happened, what it cost, and how far one is on the way back to one's feet.
  ui() {
    const el = $('story-shock'), c = this.card; if (!el) return; this.uiAt = this.story.now;
    if (el.hidden === !!c) el.hidden = !c;
    if (!c) return;
    if (this.told !== c) {
      this.told = c; el.dataset.level = c.level;
      el.querySelector('b').textContent = c.title; el.querySelector('span').textContent = c.why; el.querySelector('em').textContent = `Santé −${c.hurt}`;
    }
    const n = this.now, bar = el.querySelector('i'); bar.hidden = !(n && n.level > 1);
    if (!bar.hidden) bar.style.transform = `scaleX(${Math.min(1, (this.story.now - n.since) / n.long).toFixed(3)})`;
  }
}
