// Island Story: the map, opened large over the game (tap the mini-map, or C): the town, and all of Bali round it (isle.js). North is up. Missions, things to do,
// vehicles and neighbours are marked on it; picking a mission makes it the one followed, picking anything else drops a
// green pin there, shown on the mini-map and over the 3D view until one gets there.
import { LABELS } from './activities.js';
import { glyph, glyphSvg } from './glyphs.js';
import { Chart } from './chart.js';
import { Isle } from './isle.js'; import { doorstep } from './clubs.js';
import { HOME } from './quarters.js';
import { lasting, metres } from './streets.js';
import { rp } from './economy.js';
import { metresAway as away } from './hud.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const $ = id => document.getElementById(id);
export const ARRIVED = 7;                                  // metres from a pin at which it is reached
const CREAM = '#fff8ea', CORAL = '#f4694a', TEAL = '#1f8f84', AMBER = '#c9811a', BLUE = '#2f6ba8', INK = '#10323c', LEAF = '#2e9d64', PLUM = '#7a3f8f', BRICK = '#a8432c', DONE = '#93a19c';
export const KINDS = {
  quest: { label: 'Missions', colour: CORAL },
  town: { label: 'Towns', colour: BRICK },
  spot: { label: 'Elsewhere', colour: LEAF },
  place: { label: 'Places', colour: BLUE },
  shop: { label: 'Shops', colour: PLUM },
  act: { label: 'Things to do', colour: TEAL },
  ride: { label: 'Vehicles', colour: AMBER },
  npc: { label: 'People', colour: INK },
};
const ACT_TEXT = {
  pray: 'A sanggah where you may lay a canang, with respect.',
  gamelan: 'A gangsa: a few notes of the selisir scale.',
  rice: 'A plot of rice to plant, feet in the water.',
  kite: 'A field open to the wind, for a layang-layang.',
  fish: 'A water’s edge to cast a line.',
  sit: 'A place to sit and watch the village go by.',
  pet: 'Animals that come if you hold out a hand.',
  feed: 'Hens to feed.',
};
/// What a place one visits is, and what one finds there, when its file has no words of its own (data/cities/<town>/places.json).
const PLACE_TEXT = {
  marche: ['Market', 'Stalls, fruit, and the news of the morning.'],
  temple: ['Sacred place', 'Cover up and keep your voice low. During a prayer, stay to the side.'],
  plage: ['Beach', 'Sand, water, and the time you spend there.'],
  riziere: ['Rice fields', 'Walk on the dykes, never among the plants.'],
  banjar: ['Banjar', 'The neighbourhood’s house: this is where people decide things together.'],
  falaise: ['Cliff', 'The view is wide and so is the drop: stay on the path.'],
  port: ['Harbour', 'Quays, tickets, suitcases, and the boats that leave for the islands.'],
  rue: ['Street', 'Shopfronts, scooters and people at any hour.'],
  patung: ['Monument', 'Walk round it, and look at the faces: each of them is somebody in a story.'],
  parkir: ['Car park', 'Painted bays, a price on a sign, and somebody with a whistle.'],
};
const clock = h => `${Math.floor(h)}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`;
/// When a place is open: '' when nobody knows.
export const openAt = hours => (!hours ? '' : typeof hours === 'string' ? hours : hours[0] === 0 && hours[1] === 24 ? 'day and night' : `from ${clock(hours[0])} to ${clock(hours[1])}`);
/// Which small drawing tells what a shop is.
const sells = p => (p.table ? 'bowl' : p.motors ? 'scooter' : p.gym ? 'weights' : p.clothes === 'all' ? 'shirt' : p.kind === 'surf' ? 'board' : 'basket');

/// Everything the map shows, as {kind, id, x, z, title, sub, text, ...}: built from the story as it stands.
export function marksOf(story) {
  const out = [], s = story.s, active = story.quest(), here = story.target?.();
  for (const q of story.quests) {
    const giver = story.npc(q.giver), done = s.done.includes(q.id), on = active?.id === q.id;
    const at = on && here ? here : giver;
    if (!at) continue;
    const step = on ? q.steps[s.step] : q.steps[0], paused = !on && !done && (s.paused?.[q.id] || 0) > 0;
    out.push({
      kind: 'quest', id: q.id, x: at.x, z: at.z, title: q.title, done, on, paused,
      sub: done ? 'Finished' : on ? 'Mission followed' : paused ? 'Paused' : 'Available',
      text: done ? q.after : (on || paused ? (q.steps[on ? s.step : s.paused[q.id]] || step).text : `${giver.name} (${giver.role}) needs help. ${step.text}`),
      reward: done ? '' : q.reward,
    });
  }
  for (const [id, p] of Object.entries(story.play?.spots || {})) {
    if (!LABELS[id]) continue;
    out.push({ kind: 'act', id, x: p.x, z: p.z, title: LABELS[id], sub: 'Activity', text: ACT_TEXT[id] || '', glyph: id });
  }
  for (const p of Object.values(story.town?.places || {})) {
    if (p.interaction !== 'visit' || !p.shown.includes('map')) continue;
    const [sub, text] = PLACE_TEXT[p.kind] || ['Place', ''];
    out.push({ kind: 'place', id: p.id, x: p.x, z: p.z, title: p.name, sub: p.what || sub, hours: openAt(p.hours), text: p.text || text, glyph: p.kind });
  }
  for (const c of story.w?.clubs || []) if (!story.town?.places?.['club_' + c.id]) out.push({ kind: 'place', id: 'club_' + c.id, x: c.x, z: c.z, title: c.name, sub: c.what, hours: openAt(c.hours), far: true, great: true, text: c.text, glyph: c.kind });       // the great places, wherever they are on the island
  const land = story.w?.island, { frame } = story.w || {}, aims = story.city?.quarters.aims() || [];
  for (const t of land?.towns || []) {
    if (t.id === story.town.id) continue;
    const [x0, z0, x1, z1] = t.area, u = land.frame(t.at, t.lat).from((x0 + x1) / 2, (z0 + z1) / 2), [x, z] = frame.to(u), way = aims.find(a => a.way.to === t.id)?.way;
    out.push({ kind: 'town', id: t.id, x, z, title: t.name, sub: 'Town', far: true, way, glyph: 'town', text: 'Its stories, its people, its shops. Set a marker and go by road, or take the bemo.' });
  }
  for (const a of land ? [] : aims) out.push({ kind: 'place', id: a.id, x: a.x, z: a.z, title: 'To ' + a.title, sub: 'Road', way: a.way, glyph: 'route', text: `${a.note[0].toUpperCase() + a.note.slice(1)}. A driver takes you there from anywhere; on your own vehicle, ride up to the sign.` });
  for (const [id, p] of Object.entries(story.city?.stores.list || {})) out.push({ kind: 'shop', id, x: p.x, z: p.z, title: p.name, sub: p.what, hours: openAt(p.hours), text: p.text, glyph: sells(p) });
  const till = story.bazaar?.till, mine = story.drive?.fleet?.get('mine');
  if (till) out.push({ kind: 'shop', id: 'till', glyph: 'till', x: till.x, z: till.z, title: 'The cash machine', sub: 'Game money', text: 'Enough to fill your pocket with what is left on your travel account.' });
  if (mine && mine !== story.drive.riding) out.push({ kind: 'ride', id: 'mine', x: mine.m.x, z: mine.m.z, title: 'Your scooter', sub: 'Yours', text: 'It is still where you left it. The phone (G) can have it brought back.', mine: true });
  const { minX, maxX, minZ, maxZ } = story.reach || story.town?.area || { minX: -1e5, maxX: 1e5, minZ: -1e5, maxZ: 1e5 };                     // the streets go on past the town; one does not
  (story.drive?.marks(1e5) || []).filter(([x, z]) => (!mine || x !== mine.m.x || z !== mine.m.z) && x > minX && x < maxX && z > minZ && z < maxZ).forEach(([x, z], i) => out.push({ kind: 'ride', id: 'ride' + i, x, z, title: 'Free vehicle', sub: 'Vehicle', text: 'Walk up to it and press E to get on.' }));
  for (const n of story.crowd || []) out.push({ kind: 'npc', id: n.id, x: n.x, z: n.z, title: n.name, sub: n.role, text: 'Go and see them, and press E to talk.' });
  return out;
}

/// The pixel scale and centre that show the whole of `area` in a w by h box, with a margin.
export function fitArea(area, w, h) {
  const aw = area.maxX - area.minX, ah = area.maxZ - area.minZ;
  return { scale: Math.min(w / aw, h / ah) * 0.94, cx: (area.minX + area.maxX) / 2, cz: (area.minZ + area.maxZ) / 2 };
}

const RANK = { npc: 0, ride: 1, act: 2, place: 3, shop: 4, quest: 5, town: 6, spot: 7 }, COLOUR = Object.fromEntries(Object.entries(KINDS).map(([kind, k]) => [kind, k.colour]));
const NEAR = 32, CLOSEST = 7;                                // pixels at which two marks become one; the most pixels a metre
const AFAR = [0.11, 0.24];                                   // pixels a metre: under the first only the island is shown, over the second the town's own sheet lies on it
const FAR = 400;                                             // metres from which one may be taken to a place picked anywhere
const GROUPS = [['quest', 'Missions'], ['town', 'Towns of Bali'], ['place', 'Places'], ['shop', 'Shops'], ['act', 'To do'], ['ride', 'Vehicles'], ['npc', 'People']];
const esc = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const signOf = m => (m.kind === 'town' ? 'town' : m.kind === 'spot' ? 'dot' : m.kind === 'ride' ? 'scooter' : m.kind === 'npc' ? 'person' : m.glyph);

export class Atlas {
  constructor(story) {
    this.story = story;
    this.open = false;
    this.pin = null;                                          // {x, z, title}: where the green pin is
    this.view = null;                                         // {cx, cz, scale}: what the map shows
    this.hidden = new Set();                                  // kinds switched off in the legend
    this.picked = null;
    this.touches = new Map();
    this.spots = [];                                          // what is drawn where: {m, x, y, more}
    this.chart = new Chart(story);                            // the ground, for this map and for the small one
    this.chart.ready = () => this.draw();
  }

  /// On another ground: its sheet, painted beforehand.
  moved(chart) { this.chart = chart; chart.story = this.story; chart.ready = () => this.draw(); this.view = this.picked = null; this.spots = []; }

  /// The island under the town's sheet, once its files are there.
  get isle() { const land = this.story.w.island; return land ? (this.island ||= new Isle(land, () => this.ask())) : null; }

  bind() {
    const map = $('story-map'), canvas = $('atlas-canvas');
    if (!canvas) return;
    map?.addEventListener('click', () => this.show(true));
    map?.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.show(true); } });
    $('atlas-close').addEventListener('click', () => this.show(false));
    $('story-atlas').addEventListener('click', e => { if (e.target.id === 'story-atlas') this.show(false); });
    $('atlas-plus').addEventListener('click', () => this.zoom(1.7, undefined, undefined, true));
    $('atlas-minus').addEventListener('click', () => this.zoom(1 / 1.7, undefined, undefined, true));
    $('atlas-me').addEventListener('click', () => { const { x, z } = this.story.s; this.fly(x, z, Math.max(this.view.scale, 1.5)); });
    $('atlas-go').addEventListener('click', () => this.go());
    $('atlas-ride').addEventListener('click', () => this.take());
    $('atlas-all').addEventListener('click', () => this.whole());
    $('atlas-back').addEventListener('click', () => { this.select(null); this.ask(); });
    $('atlas-trip').addEventListener('click', e => { const b = e.target.closest('button'); if (b) this.call(b.dataset.how); });
    $('atlas-unpin').addEventListener('click', () => { this.pin = null; this.card(this.picked); this.story.w.redraw(); this.ask(); });
    $('atlas-list').addEventListener('click', e => { const b = e.target.closest('button[data-i]'), m = b && this.marks[+b.dataset.i]; if (m) { this.select(m); this.fly(m.x, m.z, Math.max(this.view.scale, 1.7)); } });
    const side = $('atlas-side'), grip = $('atlas-grip'), tall = on => { side.classList.toggle('tall', on); grip.setAttribute('aria-expanded', String(on)); };
    let from = null;                                          // the sheet of a phone: pulled up or down, or tapped
    grip.addEventListener('pointerdown', e => { from = e.clientY; grip.setPointerCapture?.(e.pointerId); });
    grip.addEventListener('pointerup', e => { const d = from === null ? 0 : e.clientY - from; from = null; if (Math.abs(d) > 14) { this.pulled = true; tall(d < 0); } });
    grip.addEventListener('click', () => { if (this.pulled) this.pulled = false; else tall(!side.classList.contains('tall')); });
    for (const chip of document.querySelectorAll('#atlas-legend button')) {
      chip.addEventListener('click', () => {
        const k = chip.dataset.kind, off = !this.hidden.has(k);
        if (off) this.hidden.add(k); else this.hidden.delete(k);
        chip.setAttribute('aria-pressed', String(!off));
        if (this.picked && this.hidden.has(this.picked.kind)) this.select(null);
        this.list();
        this.ask();
      });
    }
    canvas.addEventListener('pointerdown', e => this.down(e));
    canvas.addEventListener('pointermove', e => this.move(e));
    for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, e => this.up(e));
    canvas.addEventListener('wheel', e => { e.preventDefault(); const r = canvas.getBoundingClientRect(); this.zoom(Math.exp(-e.deltaY * 0.0016), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    window.addEventListener('resize', () => this.ask());
  }

  /// Opens or closes the map; the game keeps going behind it, but the character stands still.
  show(on) {
    const el = $('story-atlas');
    if (!el || on === this.open) return;
    this.open = on;
    el.hidden = !on;
    this.story.keys.clear();
    if (on) {
      if (this.story.talking) this.story.close();
      this.story.board?.show(false);
      this.marks = marksOf(this.story);
      $('atlas-town').textContent = this.story.town.id === HOME ? `${this.story.town.name}, Bali` : this.story.town.name;
      $('atlas-all').hidden = !this.isle;
      for (const chip of document.querySelectorAll('#atlas-legend button')) chip.hidden = !this.marks.some(m => m.kind === chip.dataset.kind);   // no shops here, no chip for them
      this.select(null);
      this.list();
      $('atlas-list').scrollTop = 0;
      this.frame();
      requestAnimationFrame(() => { this.draw(); $('atlas-close').focus({ preventScroll: true }); });
    } else {
      cancelAnimationFrame(this.flight);
      this.story.w.redraw();
      $('story-map')?.focus?.({ preventScroll: true });
    }
  }

  /// What one sees on opening it: oneself, and where one is going when that is not at the other end of town.
  frame() {
    const { x, z } = this.story.s, aim = this.story.target?.() || this.pin, far = aim ? Math.hypot(aim.x - x, aim.z - z) : 0, near = aim && far < 900, { room } = this.sight(), scale = near ? clamp(Math.min(room[0], room[1]) * 0.62 / Math.max(60, far), 0.55, 1.8) : 1.1;
    this.fly(near ? (x + aim.x) / 2 : x, near ? (z + aim.z) / 2 : z, scale, true);
  }

  fit() {
    const c = $('atlas-canvas');
    return fitArea(this.story.town.area, c.clientWidth || 600, c.clientHeight || 400);
  }

  /// How far out one may look: until all of Bali is in sight.
  get least() {
    if (!this.isle) return this.fit().scale * 0.8;
    const { minX, maxX, minZ, maxZ } = this.bounds, { room } = this.sight();
    return Math.min(this.fit().scale * 0.8, Math.min(room[0] / (maxX - minX), room[1] / (maxZ - minZ)) * 0.98);
  }

  /// Where the map ends, in metres of this ground.
  get bounds() {
    if (!this.isle) { const a = this.story.reach || this.story.town.area; return { minX: a.minX - 200, maxX: a.maxX + 200, minZ: a.minZ - 200, maxZ: a.maxZ + 200 }; }
    const { frame } = this.story.w, [x0, z1] = frame.to([20000, 60000]), [x1, z0] = frame.to([1320000, 860000]);
    return { minX: x0, maxX: x1, minZ: z0, maxZ: z1 };
  }

  /// All of Bali, and from there back to where one is.
  whole() {
    if (this.view.scale < this.least * 1.15) { const { x, z } = this.story.s; this.fly(x, z, 1.1); return; }
    const { minX, maxX, minZ, maxZ } = this.bounds; this.fly((minX + maxX) / 2, (minZ + maxZ) / 2, this.least);
  }

  /// The part of the map nothing lies over: its middle, from the middle of the canvas, and its size.
  sight() {
    const c = $('atlas-canvas').getBoundingClientRect(), s = $('atlas-side').getBoundingClientRect(), top = $('atlas-head').getBoundingClientRect().bottom - c.top;
    if (!c.width) return { off: [0, 0], room: [600, 400] };
    const below = s.width > c.width * 0.8, left = below ? 0 : s.right - c.left, foot = below ? c.bottom - s.top : 0;
    return { off: [left / 2, (top - foot) / 2], room: [c.width - left, Math.max(120, c.height - top - foot)] };
  }

  /// World to screen (css pixels) and back.
  toScreen(x, z) { const v = this.view, c = $('atlas-canvas'); return [c.clientWidth / 2 + (x - v.cx) * v.scale, c.clientHeight / 2 + (z - v.cz) * v.scale]; }
  toWorld(px, py) { const v = this.view, c = $('atlas-canvas'); return [v.cx + (px - c.clientWidth / 2) / v.scale, v.cz + (py - c.clientHeight / 2) / v.scale]; }

  zoom(f, px, py, eased) {
    const v = this.view, c = $('atlas-canvas');
    if (!v) return;
    const [ox, oy] = this.sight().off;
    px ??= c.clientWidth / 2 + ox; py ??= c.clientHeight / 2 + oy;
    const [wx, wz] = this.toWorld(px, py), scale = clamp(v.scale * f, this.least, CLOSEST), cx = wx - (px - c.clientWidth / 2) / scale, cz = wz - (py - c.clientHeight / 2) / scale;
    if (eased) { this.glide({ cx, cz, scale }); return; }
    cancelAnimationFrame(this.flight);
    Object.assign(v, { cx, cz, scale });
    this.keepIn();
    this.ask();
  }

  /// Brings (x, z) to the middle of what one sees.
  fly(x, z, scale, atOnce) {
    const s = clamp(scale, this.least, CLOSEST), [ox, oy] = this.sight().off, to = { cx: x - ox / s, cz: z - oy / s, scale: s };
    if (atOnce || !this.view) { cancelAnimationFrame(this.flight); this.view = to; this.ask(); } else this.glide(to);
  }

  glide(to) {
    cancelAnimationFrame(this.flight);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { Object.assign(this.view, to); this.keepIn(); this.ask(); return; }
    const from = { ...this.view }, start = performance.now(), ratio = to.scale / from.scale;
    const step = now => {
      const t = clamp((now - start) / 340, 0, 1), e = 1 - (1 - t) ** 3, scale = from.scale * ratio ** e, k = Math.abs(ratio - 1) < 1e-3 ? e : (1 / from.scale - 1 / scale) / (1 / from.scale - 1 / to.scale);     // the point one flies to keeps its place while the scale changes
      Object.assign(this.view, { cx: from.cx + (to.cx - from.cx) * k, cz: from.cz + (to.cz - from.cz) * k, scale });
      this.draw();
      if (t < 1 && this.open) this.flight = requestAnimationFrame(step);
    };
    this.flight = requestAnimationFrame(step);
  }

  keepIn() {
    const a = this.bounds, v = this.view;
    v.cx = clamp(v.cx, a.minX, a.maxX); v.cz = clamp(v.cz, a.minZ, a.maxZ);
  }

  // ------------------------------------------------------------------------------------- touch, mouse, pen

  down(e) {
    cancelAnimationFrame(this.flight);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), vx: 0, vy: 0, at: performance.now() });
  }

  move(e) {
    const t = this.touches.get(e.pointerId);
    if (!t) { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.cursor = this.hit(e.clientX - r.left, e.clientY - r.top) ? 'pointer' : ''; return; }
    const others = [...this.touches.entries()].filter(([id]) => id !== e.pointerId).map(([, p]) => p), now = performance.now(), dt = Math.max(1, now - t.at);
    if (others.length === 1) {                                 // two fingers: pinch about their middle
      const o = others[0], before = Math.hypot(t.x - o.x, t.y - o.y), after = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      const r = e.currentTarget.getBoundingClientRect();
      if (before > 10) this.zoom(after / before, (e.clientX + o.x) / 2 - r.left, (e.clientY + o.y) / 2 - r.top);
      t.vx = t.vy = 0;
    } else if (others.length === 0) {
      const dx = e.clientX - t.x, dy = e.clientY - t.y;
      this.view.cx -= dx / this.view.scale;
      this.view.cz -= dy / this.view.scale;
      t.vx += (dx / dt - t.vx) * 0.4; t.vy += (dy / dt - t.vy) * 0.4;
      this.keepIn();
      this.ask();
    }
    t.x = e.clientX; t.y = e.clientY; t.at = now;
  }

  up(e) {
    const t = this.touches.get(e.pointerId), now = performance.now();
    this.touches.delete(e.pointerId);
    if (!t || e.type === 'pointercancel' || this.touches.size) return;
    if (Math.hypot(e.clientX - t.x0, e.clientY - t.y0) > 8) {   // let go in full swing, it glides on
      const v = this.view, k = 170 / v.scale;
      if (now - t.at < 60 && Math.hypot(t.vx, t.vy) > 0.25) { const a = this.bounds; this.glide({ cx: clamp(v.cx - t.vx * k, a.minX, a.maxX), cz: clamp(v.cz - t.vy * k, a.minZ, a.maxZ), scale: v.scale }); }
      return;
    }
    if (now - t.t > 600) return;
    const r = e.currentTarget.getBoundingClientRect(), spot = this.hit(e.clientX - r.left, e.clientY - r.top);
    if (spot) this.touch(spot); else this.point(...this.toWorld(e.clientX - r.left, e.clientY - r.top));
    this.ask();
  }

  /// A tap on a mark. Where several are one, the map comes closer until they part; if they stand on the same spot, each tap gives the next.
  touch({ m, more }) {
    const all = [m, ...more], wide = Math.max(...all.map(o => Math.hypot(o.x - m.x, o.z - m.z)));
    if (more.length && wide * CLOSEST > NEAR && this.view.scale < 4) {
      const cx = all.reduce((s, o) => s + o.x, 0) / all.length, cz = all.reduce((s, o) => s + o.z, 0) / all.length;
      this.fly(cx, cz, Math.min(CLOSEST, Math.max(this.view.scale * 2.2, NEAR * 1.6 / wide)));
      return;
    }
    this.select(all[(all.indexOf(this.picked) + 1) % all.length]);
  }

  /// Anywhere on the map: a place like another, told by the village it belongs to. At sea, the shore nearest by.
  point(x, z) {
    const land = this.story.w.island, { frame } = this.story.w; if (!land) { this.select(null); return; }
    let u = frame.from(x, z); const wet = !land.dry(u); if (wet) { u = land.shore(u); [x, z] = frame.to(u); }
    const near = land.near(u), d = near ? land.far(near.at, u) : 0, high = Math.round(land.height(u));
    this.select({ kind: 'spot', id: 'spot', x, z, far: true, title: near ? near.name : 'Bali', sub: [wet ? 'The coast' : land.regency(u), high > 40 ? `${high} m above the sea` : ''].filter(Boolean).join(' · '), glyph: 'dot',
      text: near && d > 300 ? `${metres(d)} from ${near.name}.` : 'All of Bali is open: choose where to go.' });
  }

  /// What is drawn under a finger.
  hit(px, py) {
    let best = null, bestD = 22;
    for (const s of this.spots) { const d = Math.hypot(s.x - px, s.y - py) - (s.small ? -6 : 0); if (d < bestD) { best = s; bestD = d; } }
    return best;
  }

  // ------------------------------------------------------------------------------------- the list, the card

  /// Everything one could go to, by kind, the nearest first.
  list() {
    const { x, z } = this.story.s, far = m => Math.hypot(m.x - x, m.z - z);
    $('atlas-list').innerHTML = GROUPS.filter(([kind]) => !this.hidden.has(kind)).map(([kind, title]) => {
      const all = (this.marks || []).filter(m => m.kind === kind).sort((a, b) => (b.on ? 1 : 0) - (a.on ? 1 : 0) || (a.done ? 1 : 0) - (b.done ? 1 : 0) || (b.mine ? 1 : 0) - (a.mine ? 1 : 0) || far(a) - far(b)), few = kind === 'ride' ? all.slice(0, 3) : kind === 'npc' ? all.slice(0, 8) : all;
      return few.length ? `<h3>${title}</h3>` + few.map(m => `<button data-i="${this.marks.indexOf(m)}" data-kind="${kind}"${m.on ? ' class="on"' : m.done ? ' class="done"' : ''}><i>${kind === 'quest' ? (m.done ? '✓' : m.on ? '!' : '?') : glyphSvg(signOf(m))}</i><span><b>${esc(m.title)}</b><small>${esc(m.hours || m.sub || '')}</small></span><em>${away(far(m))}</em></button>`).join('') : '';
    }).join('') || '<p>Nothing to show: switch a filter back on.</p>';
  }

  select(m) {
    this.picked = m;
    this.card(m);
  }

  card(m) {
    const box = $('atlas-card');
    box.hidden = !m;
    $('atlas-list').hidden = !!m;
    $('atlas-side').classList.toggle('one', !!m);
    if (!m) return;
    const d = Math.round(Math.hypot(m.x - this.story.s.x, m.z - this.story.s.z));
    box.dataset.kind = m.kind;
    $('atlas-card-sub').textContent = [m.sub, m.hours].filter(Boolean).join(' · ') + ' · ' + away(d);
    $('atlas-card-title').textContent = m.title;
    $('atlas-card-text').textContent = m.text;
    $('atlas-card-reward').textContent = m.reward ? 'Reward: ' + m.reward : '';
    $('atlas-card-reward').hidden = !m.reward;
    const go = $('atlas-go'), pinned = this.pin && this.pin.x === m.x && this.pin.z === m.z;
    go.disabled = m.kind === 'quest' && m.done;
    $('atlas-ride').hidden = !m.far || d < FAR || !this.isle;
    go.textContent = m.kind === 'quest' ? (m.done ? 'Mission finished' : m.on ? 'Continue the mission' : m.paused ? 'Resume the mission' : 'Start the mission') : pinned ? 'Marker set' : 'Set a marker';
    $('atlas-unpin').hidden = !this.pin;
    this.trip(m, d);
  }

  /// How long it takes to `m` on foot, and what a driver would ask.
  trip(m, d) {
    if (m.way) m = { ...m, x: m.way.x, z: m.way.z };
    const box = $('atlas-trip'), r = (d > 25 || m.way) && (m.way || !m.far || this.here(m)) && !(m.kind === 'quest' && m.done) ? this.story.city?.reach(m) : null, eco = this.story.bazaar.eco, how = (q, id, name) => (q ? `<button data-how="${id}"${q.fare > eco.balance ? ' disabled' : ''}><b>${name}</b><span>${rp(q.fare)} · ${lasting(q.time)}</span></button>` : '');
    box.hidden = !r;
    box.innerHTML = r ? `<p>${m.way ? 'To the sign, on foot: ' + (r.foot ? `${metres(r.foot.length)} · ${lasting(r.foot.time)}` : 'no way by the streets') : r.foot ? `On foot: ${metres(r.foot.length)} · ${lasting(r.foot.time)}` : 'No way on foot by the streets'}</p>${how(r.moto, 'moto', 'Scooter')}${how(r.car, 'car', 'Car')}` : '';
  }

  /// Whether a place lies on the ground one is on, where the streets are known.
  here({ x, z }) { const a = this.story.reach || this.story.town.area; return x > a.minX && x < a.maxX && z > a.minZ && z < a.maxZ; }

  /// The bemo: to the place picked, wherever it is in Bali.
  take() {
    const m = this.picked, st = this.story; if (!m) return;
    this.show(false);
    if (!st.idle) { st.toast('Finish what you’re doing first.', 2600); return; }
    let u = st.w.frame.from(m.x, m.z); const town = st.w.island.townBy(u), club = m.great && town.d < 0 && st.w.clubs.find(c => 'club_' + c.id === m.id); if (club) { const door = doorstep(club); u = st.w.frame.from(door.x, door.z); }      // in a town, to its door; out in the country the ground is made round it (countryside.js)
    this.pin = null;
    st.travel(m.kind === 'town' ? { town: m.id } : town.d < 0 ? { town: town.id, at: u } : { at: u }, `By bemo to ${m.title} · ${metres(Math.hypot(m.x - st.s.x, m.z - st.s.z))}`);
  }

  /// Calls a driver to go to the place picked.
  call(how) {
    const m = this.picked, s = this.story, no = m && s.city.hail.order({ x: (m.way || m).x, z: (m.way || m).z, title: m.way ? m.way.name : m.title, way: m.way }, how);
    if (!m) return;
    if (no) { s.toast({ busy: 'A driver is already on the way.', hands: 'Finish what you’re doing first.', poor: 'You don’t have enough money for that.' }[no] || 'No street close enough: get nearer to the road.', 2600); return; }
    this.show(false);
    s.city.strip();
    s.toast('Request sent to Kaki Angin', 2200);
  }

  /// Follows the mission picked, or pins the place picked, and gives the game back.
  go() {
    const m = this.picked, s = this.story;
    if (!m) return;
    if (m.kind === 'quest') {
      if (m.done) return;
      if (!m.on) { s.choose(m.id); s.toast('Mission: ' + m.title, 2600); }
      this.pin = null;
    } else {
      this.pin = { x: m.x, z: m.z, title: m.title, kind: m.kind };
      s.toast('Marker set: ' + m.title, 2200);
    }
    this.show(false);
  }

  /// Drops the pin once one stands by it.
  step() {
    if (this.pin && Math.hypot(this.pin.x - this.story.s.x, this.pin.z - this.story.s.z) < ARRIVED) {
      this.story.toast('You’re there: ' + this.pin.title, 2200);
      this.pin = null;
    }
  }

  // ------------------------------------------------------------------------------------- drawing

  /// Draws with the next frame, once, however often it is asked.
  ask() {
    if (!this.open || this.asked) return;
    this.asked = requestAnimationFrame(() => { this.asked = 0; this.draw(); });
  }

  draw() {
    const c = $('atlas-canvas'), base = this.open && this.view && this.chart.base;
    if (!base) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, v = this.view, b = this.chart.box;
    if (!w || !h) return;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#c9d3b0'; ctx.fillRect(0, 0, w, h);                        // beyond what is known
    const { isle } = this, own = isle ? clamp((v.scale - AFAR[0]) / (AFAR[1] - AFAR[0]), 0, 1) : 1;
    isle?.draw(ctx, this.story.w.frame.from(v.cx, v.cz), v.scale, w, h, dpr);
    ctx.save(); ctx.globalAlpha = own;
    ctx.translate(w / 2, h / 2); ctx.scale(v.scale, v.scale); ctx.translate(-v.cx, -v.cz);
    ctx.imageSmoothingQuality = 'high';
    const wide = own && this.chart.around; if (wide) ctx.drawImage(wide.canvas, wide.x, wide.z, wide.canvas.width / wide.k, wide.canvas.height / wide.k);
    if (!own) { /* the island alone */ } else if (v.scale <= base.k * 1.25) {
      ctx.drawImage(base.canvas, base.x, base.z, base.canvas.width / base.k, base.canvas.height / base.k);
    } else {                                                   // close: the ground again, sharp
      const hw = w / 2 / v.scale, hh = h / 2 / v.scale;
      ctx.beginPath(); ctx.rect(b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ); ctx.clip();
      this.chart.ground(ctx, { minX: Math.max(b.minX, v.cx - hw), maxX: Math.min(b.maxX, v.cx + hw), minZ: Math.max(b.minZ, v.cz - hh), maxZ: Math.min(b.maxZ, v.cz + hh) }, 1 / v.scale);
    }
    if (!isle) {                                               // where one may walk
      const a = this.story.reach || this.story.town.area;
      ctx.beginPath(); ctx.rect(b.minX - 4000, b.minZ - 4000, 12000, 12000); ctx.rect(a.minX, a.minZ, a.maxX - a.minX, a.maxZ - a.minZ);
      ctx.fillStyle = 'rgba(16, 50, 60, 0.16)'; ctx.fill('evenodd');
    }
    ctx.restore();
    this.drawMarks(ctx, w, h);
    this.measure();
  }

  /// The marks as they fall on the screen: those too close to a greater one are counted with it.
  layout() {
    const v = this.view, big = [], small = [];
    const rank = m => (m === this.picked ? 20 : m.on ? 15 : m.kind === 'quest' && m.done ? 1.5 : RANK[m.kind]), at = m => { const [x, y] = this.toScreen(m.x, m.z); return { m, x, y, more: [] }; };
    const picked = this.picked?.kind === 'spot' ? [this.picked] : [], near = v.scale > AFAR[0] || !this.isle;             // from very far, only what is worth a journey
    for (const m of [...(this.marks || []), ...picked].filter(m => !this.hidden.has(m.kind) && (near || m.kind === 'town' || m.great || m.on || m.mine || m === this.picked)).sort((p, q) => rank(q) - rank(p))) {
      const spot = at(m), light = (m.kind === 'ride' && !m.mine || m.kind === 'npc') && v.scale < 1.7 && m !== this.picked;
      if (light) { small.push({ ...spot, small: true }); continue; }
      const over = m === this.picked || m.on ? null : big.find(s => Math.hypot(s.x - spot.x, s.y - spot.y) < NEAR);
      if (over) over.more.push(m); else big.push(spot);
    }
    return [...small.filter(s => !big.some(b => Math.hypot(s.x - b.x, s.y - b.y) < 18)), ...big.reverse()];
  }

  /// Where the buttons lie over the map, in its own pixels: measured again when it changes size.
  controls() {
    const c = $('atlas-canvas'), key = c.clientWidth + '/' + c.clientHeight; if (this.over?.key === key) return this.over.list;
    const o = c.getBoundingClientRect(), list = ['atlas-zoom'].map(id => $(id)?.getBoundingClientRect()).filter(r => r?.width).map(r => [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top]);
    this.over = { key, list }; return list;
  }

  drawMarks(ctx, w, h) {
    const st = this.story, way = st.city?.way(), v = this.view, taken = [], words = [], seen = s => s.x > -30 && s.y > -30 && s.x < w + 30 && s.y < h + 30;
    this.spots = this.layout();
    if (way) {                                               // the way to where one is going
      ctx.lineJoin = ctx.lineCap = 'round';
      for (const [colour, wide] of [[CREAM, 8], [LEAF, 4.5]]) { ctx.strokeStyle = colour; ctx.lineWidth = wide; ctx.beginPath(); way.points.forEach(([x, z], i) => { const p = this.toScreen(x, z); if (i) ctx.lineTo(...p); else ctx.moveTo(...p); }); ctx.stroke(); }
    }
    for (const s of this.spots) if (seen(s)) taken.push(s.small ? [s.x - 4, s.y - 4, s.x + 4, s.y + 4] : [s.x - 13, s.y - 13, s.x + 13, s.y + 13]);
    const [px, py] = this.toScreen(st.s.x, st.s.z);
    taken.push([px - 13, py - 13, px + 13, py + 13]);
    for (const s of [...this.spots].reverse()) {              // the titles, the great ones first, never one over another
      const { m } = s, strong = m === this.picked || m.on;
      if (!seen(s) || s.small || !strong && v.scale < (m.great ? 0.035 : { quest: m.done ? 1.6 : 0.4, town: 0, spot: 0, place: 0.5, shop: 1.1, act: 1.5, ride: 2.4, npc: 2 }[m.kind])) continue;
      ctx.font = `${strong ? 800 : 700} 12px -apple-system, system-ui, sans-serif`;
      const wide = ctx.measureText(m.title).width / 2 + (strong ? 9 : 3), box = [s.x - wide, s.y + 15, s.x + wide, s.y + (strong ? 35 : 30)];
      const over = t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1];
      if (strong && over([px - 13, py - 13, px + 13, py + 13])) { box[1] = s.y - 38; box[3] = s.y - 18; }      // never under the player
      for (const c of strong ? this.controls() : []) if (over(c)) { const by = c[0] > w / 2 ? c[0] - 8 - box[2] : 0; box[0] += by; box[2] += by; }      // nor under a button
      if (strong && box[0] < 8) { box[2] += 8 - box[0]; box[0] = 8; }
      if (!strong && taken.some(over)) continue;
      taken.push(box); words.push([m, (box[0] + box[2]) / 2, box, strong]);
    }
    if (v.scale > AFAR[0] || !this.isle) this.chart.write(ctx, (x, z) => this.toScreen(x, z), v.scale, w, h, taken);
    if (v.scale < 1.4) this.isle?.write(ctx, u => this.toScreen(...st.w.frame.to(u)), v.scale, w, h, taken);
    for (const s of this.spots) if (seen(s)) this.mark(ctx, s);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (const [m, x, box, strong] of words) {
      const colour = m.done ? '#6b7a75' : COLOUR[m.kind], y = (box[1] + box[3]) / 2;
      ctx.font = `${strong ? 800 : 700} 12px -apple-system, system-ui, sans-serif`;
      if (strong) { ctx.fillStyle = colour; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(box[0], box[1], box[2] - box[0], 20, 10); else ctx.rect(box[0], box[1], box[2] - box[0], 20); ctx.fill(); ctx.fillStyle = CREAM; } else { ctx.strokeStyle = 'rgba(255, 250, 238, 0.95)'; ctx.lineWidth = 3.6; ctx.strokeText(m.title, x, y); ctx.fillStyle = colour === CORAL ? '#b8391d' : colour; }
      ctx.fillText(m.title, x, y + 0.5);
    }
    if (this.pin) {                                          // the green pin
      const [x, y] = this.toScreen(this.pin.x, this.pin.z);
      ctx.fillStyle = LEAF; ctx.strokeStyle = CREAM; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x - 11, y - 13, x - 10, y - 28, x, y - 28); ctx.bezierCurveTo(x + 10, y - 28, x + 11, y - 13, x, y); ctx.fill(); ctx.stroke();
      ctx.fillStyle = CREAM; ctx.beginPath(); ctx.arc(x, y - 18, 3.6, 0, TAU); ctx.fill();
    }
    ctx.save(); ctx.translate(px, py);                        // the player, and what they have before their eyes
    ctx.save(); ctx.rotate(st.cam.yaw);
    const ray = ctx.createRadialGradient(0, 0, 6, 0, 0, 64);
    ray.addColorStop(0, 'rgba(16, 50, 60, 0.42)'); ray.addColorStop(1, 'rgba(16, 50, 60, 0)');
    ctx.fillStyle = ray; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 64, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.rotate(st.heading);
    ctx.shadowColor = 'rgba(8, 30, 40, 0.4)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
    ctx.fillStyle = CREAM; ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(0, -9.5); ctx.lineTo(7, 7); ctx.lineTo(0, 3.4); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  /// One mark: a mission is a diamond, everything else a disc with its sign; people and vehicles from afar, a dot.
  mark(ctx, { m, x, y, more, small }) {
    const colour = m.done ? DONE : m.id === 'till' ? '#1f7a5c' : COLOUR[m.kind], r = m === this.picked ? 15 : m.on ? 13.5 : 11;
    ctx.fillStyle = colour; ctx.strokeStyle = CREAM; ctx.lineWidth = small ? 1.5 : 2.2; ctx.lineJoin = 'round';
    if (small) { ctx.beginPath(); ctx.arc(x, y, 3.6, 0, TAU); ctx.fill(); ctx.stroke(); return; }
    ctx.save(); ctx.shadowColor = 'rgba(8, 30, 40, 0.35)'; ctx.shadowBlur = 7; ctx.shadowOffsetY = 2;
    ctx.beginPath();
    if (m.kind === 'quest') { const d = r * 1.22; ctx.moveTo(x, y - d); ctx.lineTo(x + d, y); ctx.lineTo(x, y + d); ctx.lineTo(x - d, y); ctx.closePath(); } else ctx.arc(x, y, r, 0, TAU);
    ctx.fill(); ctx.restore(); ctx.stroke();
    if (m.kind === 'quest') { ctx.fillStyle = CREAM; ctx.font = `800 ${Math.round(r * 1.12)}px -apple-system, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(m.done ? '✓' : m.on ? '!' : '?', x, y + 0.5); } else glyph(ctx, signOf(m), x, y, r / 11 * 0.98, CREAM);
    if (more.length) {
      ctx.fillStyle = INK; ctx.strokeStyle = CREAM; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x + r * 0.82, y - r * 0.82, 7.5, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = CREAM; ctx.font = '800 9.5px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(more.length + 1), x + r * 0.82, y - r * 0.82 + 0.5);
    }
  }

  /// The bar that says how long a stretch of the map is.
  measure() {
    const long = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000].find(m => m * this.view.scale > 54) || 50000, text = away(long).replace(',0', '');
    if (this.said === text + this.view.scale) return;
    this.said = text + this.view.scale;
    $('atlas-scale').firstElementChild.style.width = Math.round(long * this.view.scale) + 'px'; $('atlas-scale').children[1].textContent = text;
  }
}
