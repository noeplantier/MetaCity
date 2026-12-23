// Island Story: the visitor's own body in the town: it gets hungry, thirsty, out of breath and tired as one walks, runs,
// eats, drinks, trains and rests (the rules are vitals.js), and it shows: rings on the card, a slower step, a chest that
// heaves, air that shimmers in the heat, and, over days of training or feasting, another figure. Also the pause one takes
// on a bench or on the ground, the night's sleep, and the page « Ton corps ».

import { FRAMES, LOW, ceiling, condition, dayOf, eat, figures, frameOf, gaitOf, heatOf, live, needs, shapeOf, sleep, vitals, wound } from './vitals.js';
import { placed, stance } from './training.js';
import { GYM } from './gymyard.js';
import { button, esc } from './drawer.js';

const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = v => v * v * (3 - 2 * v);
const HASTE = 5;                                              // how much faster the hours go while one sits and does nothing else
const NIGHT = 8;                                              // hours of sleep
/// The rings: what is left of each, and the drawing in the middle.
const RINGS = [
  ['health', 'Santé', '<path d="M12 20s-7.500-4.600-7.500-10A4.200 4.200 0 0 1 12 7.300 4.200 4.200 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z"/>'],
  ['food', 'Satiété', '<path d="M7 3v7a2.500 2.500 0 0 0 5 0V3M9.500 12.500V21M17 3c-2 1.500-2.800 4-2.800 7.500H17V21"/>'],
  ['water', 'Hydratation', '<path d="M12 3s6 6.800 6 11.200A6 6 0 0 1 6 14.200C6 9.800 12 3 12 3z"/>'],
  ['energy', 'Énergie', '<path d="M13 2.500L5.500 13.500H11l-1 8 7.500-11H12z"/>'],
  ['rest', 'Repos', '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>'],
];
const value = (s, id) => (id === 'rest' ? 100 - s.tired : s[id]);
const tone = v => (v < 12 ? 'bad' : v < LOW ? 'low' : '');

export class Wellbeing {
  constructor(story) {
    this.story = story;
    this.breath = { deep: 0, at: 0 };
    this.pause = null;                                        // seated somewhere to get one's strength back: { spot, from, f, out }
    this.said = {};
    this.heat = 0;
    this.shown = '';
  }

  get s() { return (this.story.s.body ||= vitals()); }
  get who() { return this.story.wardrobe.choice.who; }
  get f() { return frameOf(this.s, FRAMES[this.who] ? this.who : 'komang'); }
  /// The moment it is on the island, in seconds of play, nights included.
  get time() { return this.story.bazaar.eco.s.clock + this.s.slept; }
  get calm() { return this.story.drunk.calm; }
  get held() { return !!this.pause || !!this.night; }

  reset() { this.pause = this.night = null; this.breath = { deep: 0, at: 0 }; this.said = {}; this.ui(true); this.veil(true); }

  // ------------------------------------------------------------------------------ each frame

  /// Under the gym's roof, or seated at the warung: out of the sun.
  get shade() { const { x, z } = this.story.s; return (x < GYM.x - 0.6 && Math.abs(x - GYM.x + 3) < 3 && Math.abs(z - GYM.z) < 7.6) || !!this.story.city?.table.now; }

  step(dt) {
    const st = this.story, s = this.s, f = this.f, gym = st.city.gym, ride = !!st.drive?.riding || st.city.hail.aboard;
    if (this.night) return this.sleeping();
    const seated = this.pause ? 1 : st.city.table.now || ride || st.play.now?.id === 'sit' ? 1 : gym.resting, lying = seated === 2;
    const fast = this.pause && this.pause.f >= 1 ? HASTE : 1, how = { speed: st.moving && !ride ? st.speed : 0, running: !ride && st.moving && st.speed > 3, effort: gym.effort || 0, rest: lying ? 2 : seated ? 1 : 0, sky: st.sky, shade: this.shade, drunk: st.drunk.b };
    live(s, f, dt * fast, how);
    if (fast > 1) s.slept += dt * (fast - 1);
    if (this.pause) this.sitting(dt);
    // the breath follows what one does, and what one has done
    const want = clamp(Math.max(how.running ? 0.55 : 0, how.effort * 0.8, 1 - s.energy / Math.max(30, ceiling(s) * 0.8)), 0, 1);
    this.breath.deep += (want - this.breath.deep) * Math.min(1, dt * (want > this.breath.deep ? 0.5 : 0.9));
    this.breath.at += dt * (1.9 + 5.2 * this.breath.deep);
    if (this.breath.deep > 0.5 && Math.floor(this.breath.at / (Math.PI * 2)) !== this.puff) { this.puff = Math.floor(this.breath.at / (Math.PI * 2)); st.sound.play?.('breath', this.breath.deep); }
    this.heat += (heatOf(st.sky, this.shade) - this.heat) * Math.min(1, dt * 0.6);
    if (st.now - (this.uiAt || 0) > 350) { this.uiAt = st.now; this.ui(); this.tell(); this.veil(); this.figure(); }
    if (s.health <= 1 && !st.drunk.down && !ride && !st.talking) this.collapse();
    return this.held || this.breath.deep > 0.12;
  }

  /// How one walks in this state, for story.js: with what the drink does to it.
  gait() { const g = gaitOf(this.s, this.f); return { pace: g.pace, run: g.run, top: g.top }; }

  /// Food, drink and alcohol, by the name of what it was. Says so when it matters.
  feed(id, alcohol = false) {
    const was = this.s.food < LOW || this.s.water < LOW, did = eat(this.s, this.f, id, alcohol);
    if (did && was && this.s.food >= LOW && this.s.water >= LOW) this.said = {};
    this.ui(true);
    return did;
  }
  hurt(points) { wound(this.s, points); this.ui(true); }

  /// Nothing left: one comes round at the start, looked after, fed and poorer.
  collapse() {
    const s = this.s;
    Object.assign(s, { health: 34, food: Math.max(s.food, 38), water: Math.max(s.water, 46), tired: Math.min(s.tired, 55) });
    this.pause = null;
    if (this.story.city.gym.now) this.story.city.gym.reset();
    this.story.drunk.faint(this.said.water === 2 ? 'soif' : 'faible');
  }

  /// The picture answers to the body: once its build has moved by a visible step, it is made anew.
  figure() {
    const now = shapeOf(this.f, this.who), key = now.muscle + '/' + now.fat + this.who;
    if (key !== this.built) { this.built = key; this.story.setShape(now); }
  }

  // ------------------------------------------------------------------------------ what one is told

  tell() {
    const st = this.story, list = needs(this.s, 0, this.heat).filter(n => n.id !== 'energy' || !st.city.gym.now);
    const el = $('story-need'), top = list[0];
    const text = top ? top.text : '';
    if (el.textContent !== text) { el.textContent = text; el.hidden = !text; el.dataset.level = top?.level || 0; }
    // the card says it all the time; aloud, once, and only when it matters
    if (top?.level > 1 && !this.said[top.id] && !st.talking) { this.said[top.id] = 1; st.toast(top.text, 3200); }
    for (const id of Object.keys(this.said)) if (!list.some(n => n.id === id)) delete this.said[id];
  }

  ui(force = false) {
    const s = this.s, now = RINGS.map(([id]) => Math.round(value(s, id) / 2)).join();
    if (!force && now === this.shown) return;
    this.shown = now;
    const el = $('story-vitals');
    if (!el.firstElementChild) el.innerHTML = RINGS.map(([id, name, art]) => `<span data-v="${id}" title="${name}"><svg viewBox="0 0 24 24" aria-hidden="true">${art}</svg></span>`).join('');
    for (const [id] of RINGS) { const v = value(s, id), ring = el.querySelector(`[data-v="${id}"]`); ring.style.setProperty('--p', v.toFixed(0)); ring.className = tone(v); }
    el.setAttribute('aria-label', `Ton corps : ${RINGS.map(([id, name]) => `${name.toLowerCase()} ${Math.round(value(s, id))} sur 100`).join(', ')}`);
    if (this.story.city?.drawer.page?.id === 'body' && !this.night) this.refresh();
  }

  /// Warm light and shimmer in the heat, dark edges when thirsty or weak. Quiet when the visitor asked for fewer effects.
  veil(off = false) {
    const el = $('story-veil'), s = this.s, k = off ? 0 : this.calm ? 0.35 : 1, hot = clamp((this.heat - 0.5) / 0.5, 0, 1) * (0.35 + 0.65 * clamp((60 - s.water) / 60 + this.breath.deep * 0.5, 0, 1)), weak = clamp(Math.max((LOW - s.water) / LOW, (30 - s.health) / 30, (s.tired - 85) / 15), 0, 1);
    const key = `${(hot * k).toFixed(2)}/${(weak * k).toFixed(2)}`;
    if (key !== this.veiled) { this.veiled = key; el.style.setProperty('--hot', (hot * k).toFixed(2)); el.style.setProperty('--weak', (weak * k).toFixed(2)); }
    const r = this.story.w.renderer?.();
    if (r) r.shimmer = !off && !this.calm && this.heat > 0.6 && !this.story.town.flat ? { amount: clamp((this.heat - 0.6) / 0.4, 0, 1) * (0.55 + 0.45 * clamp((70 - s.water) / 70, 0, 1)) } : null;
  }

  // ------------------------------------------------------------------------------ a pause, a night

  /// Sits down: on `spot` (a bench), or right there on the ground.
  sit(spot = null) {
    const st = this.story;
    if (this.held || st.drive?.riding || st.city.held) return false;
    st.keys.clear(); st.close(); st.speed = 0; st.moving = false;
    this.pause = { spot: spot || { x: st.s.x, z: st.s.z, face: st.heading, ground: true }, from: [st.s.x, st.s.z], f: 0, since: st.now };
    st.w.redraw();
    return true;
  }

  sitting(dt) {
    const p = this.pause, st = this.story;
    p.f = clamp(p.f + (p.out ? -dt : dt) / 0.7, 0, 1);
    const f = soft(p.f);
    st.s.x = p.from[0] + (p.spot.x - p.from[0]) * f; st.s.z = p.from[1] + (p.spot.z - p.from[1]) * f;
    st.heading += Math.atan2(Math.sin(p.spot.face - st.heading), Math.cos(p.spot.face - st.heading)) * Math.min(1, dt * 7);
    if (p.out && p.f <= 0) { this.pause = null; return; }
    if (!p.out && st.now - p.since > 900 && st.intent().mag > 0.3) this.rise();
  }
  rise() { if (this.pause && !this.pause.out) { this.pause.out = true; this.story.keys.clear(); } }
  verb() { return this.pause && this.pause.f >= 1 && !this.pause.out ? 'Se lever' : null; }

  body() {
    const p = this.pause, st = this.story;
    if (!p) return null;
    const f = soft(p.f);
    if (!p.spot.ground) return { state: f < 0.05 ? 'idle' : 'sit', sits: { h: p.spot.seat, f }, heading: st.heading };
    const rest = stance('mat_off'), g = st.w.ground(p.spot.x, p.spot.z), at = placed({ back: rest.back * f, y: 0.86 + (rest.y + 0.045 - 0.86) * f, pitch: 0 }, p.spot, g);
    return { state: f < 0.35 ? 'crouch' : 'mat_off', heading: st.heading, ...(f > 0.02 ? at : {}) };
  }

  /// Sleeps until the morning, in the room behind the warung.
  bed() {
    const st = this.story;
    if (this.night || st.drive?.riding || st.city.hail.aboard) return false;
    this.pause = null;
    if (st.city.gym.now) st.city.gym.reset();
    st.keys.clear(); st.close(); st.city.drawer.hide();
    this.night = { since: st.now, done: false };
    st.drunk.faded(true);
    st.w.redraw();
    return true;
  }
  sleeping() {
    const n = this.night, st = this.story, t = st.now - n.since;
    if (!n.done && t > 700) {
      n.done = true;
      const was = this.s.tired, bed = st.town.scene ? { x: -655, z: 176, yaw: -1.2 } : st.town.start, [x, z] = st.wayOut(bed.x, bed.z);
      sleep(this.s, this.f, was > 60 ? NIGHT + 1 : NIGHT);
      Object.assign(st.drunk.s, { b: Math.max(0, st.drunk.s.b - 90), hurt: 0 });
      Object.assign(st.s, { x, z }); st.heading = st.cam.yaw = bed.yaw ?? st.heading;
      st.mood = 'day'; st.paintSky(); this.said = {}; this.ui(true); this.veil(); this.figure(); st.save();
    }
    if (t > 1500) { this.night = null; st.drunk.faded(false); st.toast('Selamat pagi. Huit heures de sommeil, les coqs ont fait le reste.', 3600); }
    return true;
  }

  // ------------------------------------------------------------------------------ the page

  toggle() { const d = this.story.city.drawer; if (d.page?.id === 'body') { d.hide(); return; } d.show(this.page()); }
  refresh() { const d = this.story.city.drawer; if (this.story.now - (this.drawnAt || 0) > 900 && d.page?.tab !== 'book') { this.drawnAt = this.story.now; d.draw(); } }

  page() {
    const st = this.story, page = {
      id: 'body', tab: 'now', tabs: [['now', 'Maintenant'], ['shape', 'Silhouette'], ['book', 'Carnet']],
      title: () => 'Ton corps', sub: () => { const c = condition(this.s, this.f); return `${c.word} · jour ${dayOf(this.time)}`; },
      body: () => ({ now: () => this.state(), shape: () => this.build(), book: () => st.city.gym.book() }[page.tab]()),
      foot: () => (page.tab === 'now' ? `${button(this.pause ? 'Se lever' : 'S’asseoir et souffler', 'sit', '', { off: !this.pause && (st.city.held || !!st.drive?.riding) })}${button('Dormir jusqu’au matin', 'bed', '', { kind: this.s.tired > 60 ? 'main' : '', off: this.s.tired < 22 || !!st.drive?.riding || st.city.hail.aboard })}` : page.tab === 'shape' && st.town.scene ? button(this.s.pass > this.time ? 'Où est la salle ?' : 'Trouver une salle de sport', 'gym') : ''),
      on: act => { if (act === 'sit') { st.city.drawer.hide(); if (this.pause) this.rise(); else this.sit(); } if (act === 'bed') this.bed(); if (act === 'gym') { st.city.drawer.hide(); const p = st.city.places.sasana; if (p) { st.city.pin(p.x, p.z, p.title); st.toast('Sasana Karang : suis le repère vert.', 2600); } } },
      pose: () => (page.tab === 'shape' && !this.held ? st.wardrobe.pose() : null),
    };
    return page;
  }

  state() {
    const s = this.s, drunk = this.story.drunk.b, list = needs(s, drunk, this.heat);
    const say = { health: [70, 'Solide', 'Fragile'], food: [55, 'Rassasié', s.food < LOW ? 'Faim' : 'Un petit creux'], water: [55, 'Bien hydraté', s.water < LOW ? 'Soif' : 'À surveiller'], energy: [60, 'Du souffle', 'À reprendre'], rest: [60, 'Reposé', s.tired > 72 ? 'Fatigué' : 'Un peu las'] };
    const row = (id, name, v, word) => `<li class="${tone(v)}" data-v="${id}"><span>${name}</span><b><i style="width:${v.toFixed(0)}%"></i></b><em>${Math.round(v)}</em><small>${word}</small></li>`;
    return `<ul class="body-rows">${RINGS.map(([id, name]) => { const v = value(s, id), [over, good, less] = say[id]; return row(id, name, v, v >= over ? good : less); }).join('')}
      <li data-v="drunk" class="${drunk >= 50 ? 'low' : ''}"><span>Ivresse</span><b><i style="width:${drunk.toFixed(0)}%"></i></b><em>${Math.round(drunk)}</em><small>${drunk < 1 ? 'Sobre' : drunk < 50 ? 'Ça se sent' : 'Ne conduis pas'}</small></li></ul>
      <p class="tell">${esc(list.length ? list.map(n => n.text).join('. ') + '.' : this.heat > 0.8 ? 'Tout va bien. Au soleil, bois plus souvent : la chaleur vide la gourde deux fois plus vite.' : 'Tout va bien. Mange, bois, marche : le reste suit.')}</p>`;
  }

  build() {
    const f = this.f, g = figures(f, this.who), c = condition(this.s, f), base = FRAMES[this.who] || FRAMES.komang, one = v => v.toFixed(1).replace('.', ','), was = figures(base, this.who), by = (v, w, unit) => { const d = v - w; return Math.abs(d) < 0.05 ? 'comme à l’arrivée' : `${d > 0 ? '+' : '−'}${one(Math.abs(d))} ${unit} depuis l’arrivée`; };
    const bar = (id, name, v, em, small) => `<li data-v="${id}"><span>${name}</span><b><i style="width:${clamp(v, 0, 100).toFixed(0)}%"></i></b><em>${em}</em><small>${small}</small></li>`;
    const growing = f.lift > 0.02 || f.run > 0.02;
    return `<ul class="body-rows">${bar('state', 'Condition', c.score, c.score, c.word)}${bar('fit', 'Forme', f.fit, Math.round(f.fit), f.fit > base.fit + 1 ? 'En progrès' : f.fit < base.fit - 1 ? 'En baisse' : 'Stable')}${bar('muscle', 'Muscle', f.muscle, `${one(g.muscle)} kg`, by(g.muscle, was.muscle, 'kg'))}${bar('fat', 'Graisse', f.fat, `${one(g.share)} %`, by(g.share, was.share, 'pt'))}</ul>
      <dl class="sheet"><div><dt>Taille</dt><dd>${g.height.toFixed(2).replace('.', ',')} m</dd></div><div><dt>Poids</dt><dd>${one(g.weight)} kg</dd></div></dl>
      <p class="tell">${growing ? 'Le corps assimile ton entraînement : mange des protéines et dors, c’est là que le muscle se construit.' : 'Rien ne change en un jour. Entraîne-toi, mange bien, dors : la silhouette suit au fil des semaines de l’île.'}</p>`;
  }
}
