// Island Story: the town's map, opened large over the game (tap the mini-map, or C). North is up. Missions, things to do,
// vehicles and neighbours are marked on it; picking a mission makes it the one followed, picking anything else drops a
// green pin there, shown on the mini-map and over the 3D view until one gets there.
import { LABELS } from './activities.js';
import { WIDTH } from './traffic.js';
import { lasting, metres } from './streets.js';
import { rp } from './economy.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const $ = id => document.getElementById(id);
export const ARRIVED = 7;                                  // metres from a pin at which it is reached
const SEA = '#7fc4c9', LAND = '#f3e6c8', ROOF = '#2f7f84', CORAL = '#ff7f61', TEAL = '#2f9e8f', AMBER = '#e8a21f', BLUE = '#3a6ea5', INK = '#17383d', LEAF = '#4fb58a', PLUM = '#7a3f8f', RAILWAY = 10;
export const KINDS = {
  quest: { label: 'Missions', colour: CORAL },
  place: { label: 'Lieux', colour: BLUE },
  shop: { label: 'Commerces', colour: PLUM },
  act: { label: 'Activités', colour: TEAL },
  ride: { label: 'Véhicules', colour: AMBER },
  npc: { label: 'Habitants', colour: INK },
};
const ACT_TEXT = {
  pray: 'Un sanggah où déposer un canang, avec respect.',
  gamelan: 'Un gangsa : quelques notes de la gamme selisir.',
  rice: 'Une parcelle de rizière à repiquer, pieds dans l’eau.',
  kite: 'Un champ ouvert au vent pour un layang-layang.',
  fish: 'Un bord d’eau où lancer la ligne.',
  sit: 'Un endroit pour s’asseoir et regarder passer le village.',
  pet: 'Des animaux qui viennent si l’on tend la main.',
  feed: 'Des poules à nourrir.',
};
/// What a place one visits is, and what one finds there, when its file has no words of its own (data/cities/<town>/places.json).
const PLACE_TEXT = {
  marche: ['Marché', 'Des étals, des fruits, et les nouvelles du matin.'],
  temple: ['Lieu sacré', 'On s’y tient couvert et à voix basse. Pendant une prière, on reste sur le côté.'],
  plage: ['Plage', 'Du sable, l’eau, et le temps qu’on y passe.'],
  riziere: ['Rizières', 'On marche sur les digues, jamais dans les plants.'],
  banjar: ['Banjar', 'La maison du quartier : c’est là que les habitants décident ensemble.'],
  falaise: ['Falaise', 'La vue est grande, le bord aussi : reste sur le chemin.'],
  rue: ['Rue', 'Des façades, des scooters et du monde à toute heure.'],
};
const clock = h => `${Math.floor(h)} h${h % 1 ? ' ' + String(Math.round(h % 1 * 60)).padStart(2, '0') : ''}`;
/// When a place is open: '' when nobody knows.
export const openAt = hours => (!hours ? '' : hours[0] === 0 && hours[1] === 24 ? 'jour et nuit' : `de ${clock(hours[0])} à ${clock(hours[1])}`);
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
      sub: done ? 'Terminée' : on ? 'Mission suivie' : paused ? 'En pause' : 'Disponible',
      text: done ? q.after : (on || paused ? (q.steps[on ? s.step : s.paused[q.id]] || step).text : `${giver.name} (${giver.role}) a besoin d’aide. ${step.text}`),
      reward: done ? '' : q.reward,
    });
  }
  for (const [id, p] of Object.entries(story.play?.spots || {})) {
    if (!LABELS[id]) continue;
    out.push({ kind: 'act', id, x: p.x, z: p.z, title: LABELS[id], sub: 'Activité', text: ACT_TEXT[id] || '' });
  }
  for (const p of Object.values(story.town?.places || {})) {
    if (p.interaction !== 'visit' || !p.shown.includes('map')) continue;
    const [sub, text] = PLACE_TEXT[p.kind] || ['Lieu', ''];
    out.push({ kind: 'place', id: p.id, x: p.x, z: p.z, title: p.name, sub, hours: openAt(p.hours), text: p.text || text });
  }
  for (const a of story.city?.quarters.aims() || []) out.push({ kind: 'place', id: a.id, x: a.x, z: a.z, title: 'Vers ' + a.title, sub: 'Route', way: a.way, text: `${a.note[0].toUpperCase() + a.note.slice(1)}. Un pilote t’y emmène d’où tu veux ; sur ton véhicule, va jusqu’au panneau.` });
  for (const [id, p] of Object.entries(story.city?.stores.list || {})) out.push({ kind: 'shop', id, x: p.x, z: p.z, title: p.name, sub: p.what, hours: openAt(p.hours), text: p.text, glyph: sells(p) });
  const till = story.bazaar?.till, mine = story.drive?.fleet?.get('mine');
  if (till) out.push({ kind: 'shop', id: 'till', glyph: 'till', x: till.x, z: till.z, title: 'Le distributeur', sub: 'Argent du jeu', text: 'De quoi remplir ta poche avec ce qui reste sur le compte de voyage.' });
  if (mine && mine !== story.drive.riding) out.push({ kind: 'ride', id: 'mine', x: mine.m.x, z: mine.m.z, title: 'Ton scooter', sub: 'À toi', text: 'Il est resté où tu l’as laissé. Le téléphone (G) peut le faire ramener.', mine: true });
  const { minX, maxX, minZ, maxZ } = story.town?.area || { minX: -1e5, maxX: 1e5, minZ: -1e5, maxZ: 1e5 };                     // the streets go on past the town; one does not
  (story.drive?.marks(1e5) || []).filter(([x, z]) => (!mine || x !== mine.m.x || z !== mine.m.z) && x > minX && x < maxX && z > minZ && z < maxZ).forEach(([x, z], i) => out.push({ kind: 'ride', id: 'ride' + i, x, z, title: 'Véhicule libre', sub: 'Véhicule', text: 'Approche-toi et appuie sur E pour monter.' }));
  for (const n of story.crowd || []) out.push({ kind: 'npc', id: n.id, x: n.x, z: n.z, title: n.name, sub: n.role, text: 'Va le voir et appuie sur E pour parler.' });
  return out;
}

/// The pixel scale and centre that show the whole of `area` in a w by h box, with a margin.
export function fitArea(area, w, h) {
  const aw = area.maxX - area.minX, ah = area.maxZ - area.minZ;
  return { scale: Math.min(w / aw, h / ah) * 0.94, cx: (area.minX + area.maxX) / 2, cz: (area.minZ + area.maxZ) / 2 };
}

export class Atlas {
  constructor(story) {
    this.story = story;
    this.open = false;
    this.pin = null;                                          // {x, z, title}: where the green pin is
    this.view = null;                                         // {cx, cz, scale}: what the map shows
    this.hidden = new Set();                                  // kinds switched off in the legend
    this.picked = null;
    this.touches = new Map();
    this.base = null;                                         // the town, drawn once
  }

  bind() {
    const map = $('story-map'), close = $('atlas-close'), canvas = $('atlas-canvas');
    if (!canvas) return;
    map?.addEventListener('click', () => this.show(true));
    map?.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.show(true); } });
    close.addEventListener('click', () => this.show(false));
    $('story-atlas').addEventListener('click', e => { if (e.target.id === 'story-atlas') this.show(false); });
    $('atlas-plus').addEventListener('click', () => this.zoom(1.6));
    $('atlas-minus').addEventListener('click', () => this.zoom(1 / 1.6));
    $('atlas-me').addEventListener('click', () => { const v = this.view; if (v) { v.cx = this.story.s.x; v.cz = this.story.s.z; v.scale = Math.max(v.scale, this.fit().scale * 3); this.draw(); } });
    $('atlas-go').addEventListener('click', () => this.go());
    $('atlas-trip').addEventListener('click', e => { const b = e.target.closest('button'); if (b) this.call(b.dataset.how); });
    $('atlas-unpin').addEventListener('click', () => { this.pin = null; this.card(this.picked); this.story.w.redraw(); this.draw(); });
    for (const chip of document.querySelectorAll('#atlas-legend button')) {
      chip.addEventListener('click', () => {
        const k = chip.dataset.kind, off = !this.hidden.has(k);
        if (off) this.hidden.add(k); else this.hidden.delete(k);
        chip.setAttribute('aria-pressed', String(!off));
        if (this.picked && this.hidden.has(this.picked.kind)) this.select(null);
        this.draw();
      });
    }
    canvas.addEventListener('pointerdown', e => this.down(e));
    canvas.addEventListener('pointermove', e => this.move(e));
    for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, e => this.up(e));
    canvas.addEventListener('wheel', e => { e.preventDefault(); const r = canvas.getBoundingClientRect(); this.zoom(Math.exp(-e.deltaY * 0.0016), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    window.addEventListener('resize', () => { if (this.open) this.draw(); });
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
      this.marks = marksOf(this.story);
      for (const chip of document.querySelectorAll('#atlas-legend button')) chip.hidden = !this.marks.some(m => m.kind === chip.dataset.kind);   // no shops here, no chip for them
      const active = this.marks.find(m => m.kind === 'quest' && m.on);
      if (!this.view) { this.view = this.fit(); this.view.cx = this.story.s.x; this.view.cz = this.story.s.z; this.view.scale *= 2.2; }
      this.select(active || null);
      requestAnimationFrame(() => { this.draw(); $('atlas-close').focus({ preventScroll: true }); });
    } else {
      this.story.w.redraw();
      $('story-map')?.focus?.({ preventScroll: true });
    }
  }

  fit() {
    const c = $('atlas-canvas');
    return fitArea(this.story.town.area, c.clientWidth || 600, c.clientHeight || 400);
  }

  /// World to screen (css pixels) and back.
  toScreen(x, z) { const v = this.view, c = $('atlas-canvas'); return [c.clientWidth / 2 + (x - v.cx) * v.scale, c.clientHeight / 2 + (z - v.cz) * v.scale]; }
  toWorld(px, py) { const v = this.view, c = $('atlas-canvas'); return [v.cx + (px - c.clientWidth / 2) / v.scale, v.cz + (py - c.clientHeight / 2) / v.scale]; }

  zoom(f, px, py) {
    const v = this.view, c = $('atlas-canvas');
    if (!v) return;
    px ??= c.clientWidth / 2; py ??= c.clientHeight / 2;
    const [wx, wz] = this.toWorld(px, py), least = this.fit().scale * 0.8;
    v.scale = clamp(v.scale * f, least, 7);
    const [nx, nz] = this.toWorld(px, py);
    v.cx += wx - nx; v.cz += wz - nz;
    this.keepIn();
    this.draw();
  }

  keepIn() {
    const a = this.story.town.area, v = this.view;
    v.cx = clamp(v.cx, a.minX, a.maxX); v.cz = clamp(v.cz, a.minZ, a.maxZ);
  }

  // ------------------------------------------------------------------------------------- touch, mouse, pen

  down(e) {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() });
  }

  move(e) {
    const t = this.touches.get(e.pointerId);
    if (!t) return;
    const others = [...this.touches.entries()].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
    if (others.length === 1) {                                 // two fingers: pinch about their middle
      const o = others[0], before = Math.hypot(t.x - o.x, t.y - o.y), after = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      const r = e.currentTarget.getBoundingClientRect();
      if (before > 10) this.zoom(after / before, (e.clientX + o.x) / 2 - r.left, (e.clientY + o.y) / 2 - r.top);
    } else if (others.length === 0) {
      this.view.cx -= (e.clientX - t.x) / this.view.scale;
      this.view.cz -= (e.clientY - t.y) / this.view.scale;
      this.keepIn();
      this.draw();
    }
    t.x = e.clientX; t.y = e.clientY;
  }

  up(e) {
    const t = this.touches.get(e.pointerId);
    this.touches.delete(e.pointerId);
    if (!t || e.type === 'pointercancel' || this.touches.size) return;
    if (Math.hypot(e.clientX - t.x0, e.clientY - t.y0) > 8 || performance.now() - t.t > 600) return;
    const r = e.currentTarget.getBoundingClientRect();
    this.select(this.hit(e.clientX - r.left, e.clientY - r.top));
    this.draw();
  }

  /// The mark under a tap: the nearest within reach of a finger, missions first when they overlap.
  hit(px, py) {
    let best = null, bestD = 24;
    for (const m of this.marks || []) {
      if (this.hidden.has(m.kind)) continue;
      const [x, y] = this.toScreen(m.x, m.z), d = Math.hypot(x - px, y - py) - (m.kind === 'quest' ? 6 : 0);
      if (d < bestD) { best = m; bestD = d; }
    }
    return best;
  }

  // ------------------------------------------------------------------------------------- the card

  select(m) {
    this.picked = m;
    this.card(m);
  }

  card(m) {
    const box = $('atlas-card');
    box.hidden = !m;
    if (!m) return;
    const d = Math.round(Math.hypot(m.x - this.story.s.x, m.z - this.story.s.z));
    box.dataset.kind = m.kind;
    $('atlas-card-sub').textContent = [m.sub, m.hours].filter(Boolean).join(' · ') + ' · ' + (d < 1000 ? d + ' m' : (d / 1000).toFixed(1).replace('.', ',') + ' km');
    $('atlas-card-title').textContent = m.title;
    $('atlas-card-text').textContent = m.text;
    $('atlas-card-reward').textContent = m.reward ? 'Récompense : ' + m.reward : '';
    $('atlas-card-reward').hidden = !m.reward;
    const go = $('atlas-go'), pinned = this.pin && this.pin.x === m.x && this.pin.z === m.z;
    go.disabled = m.kind === 'quest' && m.done;
    go.textContent = m.kind === 'quest' ? (m.done ? 'Mission terminée' : m.on ? 'Suivre cette mission' : m.paused ? 'Reprendre la mission' : 'Commencer la mission') : pinned ? 'Repère posé' : 'Poser un repère';
    $('atlas-unpin').hidden = !this.pin;
    this.trip(m, d);
  }

  /// How long it takes to `m` on foot, and what a driver would ask.
  trip(m, d) {
    const box = $('atlas-trip'), r = (d > 25 || m.way) && !(m.kind === 'quest' && m.done) ? this.story.city?.reach(m) : null, eco = this.story.bazaar.eco, how = (q, id, name) => (q ? `<button data-how="${id}"${q.fare > eco.balance ? ' disabled' : ''}><b>${name}</b><span>${rp(q.fare)} · ${lasting(q.time)}</span></button>` : '');
    box.hidden = !r;
    box.innerHTML = r ? `<p>${m.way ? 'Jusqu’au panneau, à pied : ' + (r.foot ? `${metres(r.foot.length)} · ${lasting(r.foot.time)}` : 'aucun chemin par les rues') : r.foot ? `À pied : ${metres(r.foot.length)} · ${lasting(r.foot.time)}` : 'Aucun chemin à pied par les rues'}</p>${how(r.moto, 'moto', 'Moto')}${how(r.car, 'car', 'Voiture')}` : '';
  }

  /// Calls a driver to go to the place picked.
  call(how) {
    const m = this.picked, s = this.story, no = m && s.city.hail.order({ x: m.x, z: m.z, title: m.way ? m.way.name : m.title, way: m.way }, how);
    if (!m) return;
    if (no) { s.toast({ busy: 'Un pilote est déjà en route.', hands: 'Termine d’abord ce que tu fais.', poor: 'Il te manque de l’argent pour ça.' }[no] || 'Aucune rue assez près : rapproche-toi de la route.', 2600); return; }
    this.show(false);
    s.city.strip();
    s.toast('Demande envoyée à Kaki Angin', 2200);
  }

  /// Follows the mission picked, or pins the place picked, and gives the game back.
  go() {
    const m = this.picked, s = this.story;
    if (!m) return;
    if (m.kind === 'quest') {
      if (m.done) return;
      if (!m.on) s.choose(m.id);
      this.pin = null;
      s.toast('Mission : ' + m.title, 2600);
    } else {
      this.pin = { x: m.x, z: m.z, title: m.title, kind: m.kind };
      s.toast('Repère posé : ' + m.title, 2200);
    }
    this.show(false);
  }

  /// Drops the pin once one stands by it.
  step() {
    if (this.pin && Math.hypot(this.pin.x - this.story.s.x, this.pin.z - this.story.s.z) < ARRIVED) {
      this.story.toast('Tu y es : ' + this.pin.title, 2200);
      this.pin = null;
    }
  }

  // ------------------------------------------------------------------------------------- drawing

  /// The town once, as a picture: sand, sea, roofs. Zoomed further than it holds, the roofs are drawn again live.
  paintBase() {
    const a = this.story.town.area, w = this.story.w, most = Math.min(2048, (window.innerWidth > 900 ? 2048 : 1400));
    const aw = a.maxX - a.minX, ah = a.maxZ - a.minZ, k = most / Math.max(aw, ah);
    const c = document.createElement('canvas');
    c.width = Math.ceil(aw * k); c.height = Math.ceil(ah * k);
    const ctx = c.getContext('2d');
    ctx.setTransform(k, 0, 0, k, -a.minX * k, -a.minZ * k);
    this.ground(ctx, a, 1 / k);
    this.base = { canvas: c, k };
  }

  /// Sea and roofs of the world box `box`, in world units on a context already set to them; px is a pixel in metres.
  ground(ctx, box, px) {
    const st = this.story, w = st.w;
    ctx.fillStyle = LAND; ctx.fillRect(box.minX, box.minZ, box.maxX - box.minX, box.maxZ - box.minZ);
    ctx.fillStyle = SEA;
    ctx.beginPath();
    st.coast.trace(ctx, box.minX - 2000, box.minZ - 40, box.maxZ + 80);
    ctx.fill('evenodd');
    ctx.strokeStyle = 'rgba(255, 252, 244, 0.95)'; ctx.lineJoin = ctx.lineCap = 'round';
    for (const [wide, lines] of this.streets()) { ctx.lineWidth = Math.max(wide, px * 1.4); ctx.stroke(lines); }
    ctx.fillStyle = ROOF;
    ctx.beginPath();
    const cx = (box.minX + box.maxX) / 2, cz = (box.minZ + box.maxZ) / 2, reach = Math.max(box.maxX - box.minX, box.maxZ - box.minZ) / 2 + 20;
    w.eachRing?.(cx, cz, reach, (coords, a, b) => {
      ctx.moveTo(coords[a * 2], coords[a * 2 + 1]);
      for (let i = a + 1; i < b; i++) ctx.lineTo(coords[i * 2], coords[i * 2 + 1]);
      ctx.closePath();
    });
    ctx.fill();
    ctx.lineWidth = px; ctx.strokeStyle = 'rgba(23, 56, 61, 0.35)'; ctx.stroke();
  }

  /// The streets, by width: [[metres, Path2D], ...].
  streets() {
    if (this.lines) return this.lines;
    const by = new Map();
    for (const path of this.story.w.traffic?.paths || []) {
      if (path.kind === RAILWAY || !WIDTH[path.kind]) continue;
      const wide = WIDTH[path.kind], p = by.get(wide) || by.set(wide, new Path2D()).get(wide);
      path.points.forEach(([x, z], i) => (i ? p.lineTo(x, z) : p.moveTo(x, z)));
    }
    return (this.lines = [...by]);
  }

  draw() {
    if (!this.open) return;
    const c = $('atlas-canvas'), dpr = Math.min(2, window.devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    if (!this.base) this.paintBase();
    const ctx = c.getContext('2d'), v = this.view, a = this.story.town.area;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#d9cba8'; ctx.fillRect(0, 0, w, h);                        // beyond the town
    ctx.save();
    ctx.translate(w / 2, h / 2); ctx.scale(v.scale, v.scale); ctx.translate(-v.cx, -v.cz);
    if (v.scale <= this.base.k * 1.6) {
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.base.canvas, a.minX, a.minZ, this.base.canvas.width / this.base.k, this.base.canvas.height / this.base.k);
    } else {                                                   // close: the roofs again, sharp
      const hw = w / 2 / v.scale, hh = h / 2 / v.scale;
      const box = { minX: Math.max(a.minX, v.cx - hw), maxX: Math.min(a.maxX, v.cx + hw), minZ: Math.max(a.minZ, v.cz - hh), maxZ: Math.min(a.maxZ, v.cz + hh) };
      ctx.save(); ctx.beginPath(); ctx.rect(a.minX, a.minZ, a.maxX - a.minX, a.maxZ - a.minZ); ctx.clip();
      this.ground(ctx, box, 1 / v.scale);
      ctx.restore();
    }
    ctx.restore();
    this.drawMarks(ctx);
  }

  drawMarks(ctx) {
    this.taken = []; this.waiting = [];                      // labels: written after the marks, missions first, never two on top of each other
    const st = this.story, order = ['npc', 'ride', 'place', 'act', 'shop', 'quest'], way = st.city?.way();
    if (way) {                                               // the way to where one is going
      ctx.lineJoin = ctx.lineCap = 'round';
      for (const [colour, wide] of [['#fff6e6', 7], [LEAF, 4]]) { ctx.strokeStyle = colour; ctx.lineWidth = wide; ctx.beginPath(); way.points.forEach(([x, z], i) => { const p = this.toScreen(x, z); if (i) ctx.lineTo(...p); else ctx.moveTo(...p); }); ctx.stroke(); }
    }
    const marks = (this.marks || []).filter(m => !this.hidden.has(m.kind)).sort((p, q) => order.indexOf(p.kind) - order.indexOf(q.kind) || (p.on ? 1 : 0) - (q.on ? 1 : 0));
    ctx.lineJoin = 'round';
    for (const m of marks) {
      const [x, y] = this.toScreen(m.x, m.z), picked = this.picked === m, s = picked ? 1.35 : 1;
      ctx.strokeStyle = '#fff6e6'; ctx.lineWidth = 2;
      if (picked) { ctx.fillStyle = 'rgba(255, 246, 230, 0.35)'; ctx.beginPath(); ctx.arc(x, y, 21, 0, TAU); ctx.fill(); }
      if (m.kind === 'quest') {
        const r = (m.on ? 11 : 9) * s;
        ctx.globalAlpha = m.done ? 0.5 : 1;
        ctx.fillStyle = m.done ? '#9aa7a3' : CORAL;
        ctx.beginPath(); ctx.moveTo(x, y - r * 1.3); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r * 1.3); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#2b1108'; ctx.font = `800 ${Math.round(10 * s)}px -apple-system, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(m.done ? '✓' : m.on ? '!' : '?', x, y + 0.5);
        ctx.globalAlpha = 1;
        this.label(ctx, m.title, x, y + r * 1.3 + 4, m.on, 2);
      } else if (m.kind === 'act') {
        ctx.fillStyle = TEAL; ctx.beginPath(); ctx.arc(x, y, 7 * s, 0, TAU); ctx.fill(); ctx.stroke();
        if (picked || this.view.scale > 1.6) this.label(ctx, m.title, x, y + 10 * s, false, picked ? 3 : 1);
      } else if (m.kind === 'place') {                         // a drop, its point on the place
        ctx.fillStyle = BLUE; ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x - 8.5 * s, y - 9 * s, x - 7.5 * s, y - 18 * s, x, y - 18 * s); ctx.bezierCurveTo(x + 7.5 * s, y - 18 * s, x + 8.5 * s, y - 9 * s, x, y); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff6e6'; ctx.beginPath(); ctx.arc(x, y - 11.5 * s, 2.6 * s, 0, TAU); ctx.fill();
        if (picked || this.view.scale > 0.45) this.label(ctx, m.title, x, y + 4, false, picked ? 3 : 2);
      } else if (m.kind === 'shop') {
        const r = 9.5 * s; ctx.fillStyle = m.id === 'till' ? '#1f7a5c' : PLUM; ctx.beginPath(); ctx.roundRect?.(x - r, y - r, r * 2, r * 2, 5) ?? ctx.rect(x - r, y - r, r * 2, r * 2); ctx.fill(); ctx.stroke();
        this.glyph(ctx, m.glyph, x, y, s);
        if (picked || this.view.scale > 1.1) this.label(ctx, m.title, x, y + 12 * s, false, picked ? 3 : 1.5);
      } else if (m.kind === 'ride') {
        const r = (m.mine ? 8 : 5.5) * s; ctx.fillStyle = AMBER; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.strokeRect(x - r, y - r, r * 2, r * 2);
      } else {
        ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, 5 * s, 0, TAU); ctx.fill(); ctx.stroke();
        if (picked || this.view.scale > 2.2) this.label(ctx, m.title, x, y + 8 * s, false, picked ? 3 : 0);
      }
    }
    this.waiting.sort((p, q) => q[0] - p[0]).forEach(([, ...a]) => this.write(ctx, ...a));
    if (this.pin) {                                          // the green pin
      const [x, y] = this.toScreen(this.pin.x, this.pin.z);
      ctx.fillStyle = LEAF; ctx.strokeStyle = '#fff6e6'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x - 10, y - 12, x - 9, y - 25, x, y - 25); ctx.bezierCurveTo(x + 9, y - 25, x + 10, y - 12, x, y); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff6e6'; ctx.beginPath(); ctx.arc(x, y - 17, 3.2, 0, TAU); ctx.fill();
    }
    const [px, py] = this.toScreen(st.s.x, st.s.z);           // the player, turned as they face
    ctx.save(); ctx.translate(px, py); ctx.rotate(st.heading);
    ctx.fillStyle = 'rgba(12, 61, 68, 0.22)'; ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0c3d44'; ctx.strokeStyle = '#fff6e6'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 9); ctx.lineTo(0, 4); ctx.lineTo(-9, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  /// What a shop sells, in a few strokes.
  glyph(ctx, id, x, y, s) {
    if (id === 'till') { ctx.fillStyle = '#fff6e6'; ctx.font = `800 ${Math.round(9.5 * s)}px -apple-system, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Rp', x, y + 0.5); return; }
    const d = { shirt: 'M-3 -5L-6 -2.5L-4.500 0L-3 -1V5H3V-1L4.500 0L6 -2.500L3 -5L0 -3.500Z', basket: 'M-5 -1L-4 5H4L5 -1ZM-2.500 -1L0 -5L2.500 -1', scooter: 'M-4 3m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M5 3m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M-2 3H1L3.500 -4H5.500M-5 0H-1', board: 'M0 -6C3 -3 3 3 0 6C-3 3 -3 -3 0 -6ZM0 -5V5', bowl: 'M-6 0H6C6 4 3 6 0 6S-6 4 -6 0ZM-2 -2.500V-5M2 -2.500V-5', weights: 'M-6.5 -1.5V1.5M-4.5 -4V4M-4.5 0H4.5M4.5 -4V4M6.5 -1.5V1.5' }[id];
    if (!d) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = '#fff6e6'; ctx.lineWidth = 1.5; ctx.lineJoin = ctx.lineCap = 'round'; ctx.stroke(new Path2D(d)); ctx.restore();
  }

  label(ctx, text, x, y, strong, rank) {
    this.waiting.push([strong ? 4 : rank, text, x, y, strong]);
  }

  write(ctx, text, x, y, strong) {
    ctx.font = `${strong ? 800 : 650} 11.5px -apple-system, system-ui, sans-serif`;
    const w = ctx.measureText(text).width + 12, box = [x - w / 2, y, x + w / 2, y + 18];
    if (!strong && this.taken.some(t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) return;
    this.taken.push(box);
    ctx.fillStyle = strong ? CORAL : 'rgba(10, 34, 52, 0.82)';
    ctx.beginPath(); ctx.roundRect?.(x - w / 2, y, w, 18, 9) ?? ctx.rect(x - w / 2, y, w, 18); ctx.fill();
    ctx.fillStyle = strong ? '#2b1108' : '#f7efdc'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 9.5);
  }
}
