// Island Story: a walk through Canggu in the third person. Three errands, five neighbours, three gauges
// (Tri Hita Karana). Everything is drawn on two small 2D canvases laid over the viewer: nothing is added
// to the 3D scene, nothing is downloaded, nothing needs a server.
import { SAVE_KEY, GAUGES, START, AREA, SHORE, PLAYER_TONE, NPCS, QUESTS } from './story-data.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
const WALK = 3.4, RUN = 7.2;      // metres per second
const RADIUS = 0.5;               // the character's body
const REACH = 3.8;                // how close one stands to talk
const HEIGHT = 1.72;              // metres
const MAP_RADIUS = 120;           // metres from the centre to the edge of the mini-map
const CORAL = '#ff7f61', LAGOON = '#0c3d44', SAND = '#f3e6c8', LEAF = '#6fcf8b';
const RING = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
/// The x of the shoreline at depth z: the sea is to its west.
function shoreX(z) {
  for (let i = 1; i < SHORE.length; i++) {
    if (z <= SHORE[i][0]) { const t = clamp((z - SHORE[i - 1][0]) / (SHORE[i][0] - SHORE[i - 1][0]), 0, 1); return SHORE[i - 1][1] + (SHORE[i][1] - SHORE[i - 1][1]) * t; }
  }
  return SHORE[SHORE.length - 1][1];
}
const onLand = (x, z) => x > AREA.minX && x < AREA.maxX && z > AREA.minZ && z < AREA.maxZ && x > shoreX(z) + 14;
const turnTo = (from, to, k) => from + (((to - from + Math.PI) % TAU + TAU) % TAU - Math.PI) * clamp(k, 0, 1);

// ---------------------------------------------------------------------------------- drawing the people

function pill(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function legs(ctx, t, swing, wid) {
  if (t.sarong) {                                       // a wrapped cloth down to the shins
    ctx.fillStyle = t.bottom;
    ctx.beginPath();
    ctx.moveTo(-17 * wid, -52); ctx.lineTo(17 * wid, -52); ctx.lineTo(19 * wid, -12); ctx.lineTo(-19 * wid, -12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = t.skin;
    for (const s of [-1, 1]) { pill(ctx, s * 7 * wid - 3, -13, 6, 12 + s * swing * 0.12, 2.5); ctx.fill(); }
    return;
  }
  for (const s of [-1, 1]) {
    ctx.fillStyle = t.bottom;
    pill(ctx, s * 7 * wid - 4.5, -52, 9, 26, 4); ctx.fill();
    ctx.fillStyle = t.skin;
    pill(ctx, s * 7 * wid - 3.5 + s * swing * 0.3, -29, 7, 28, 3.5); ctx.fill();
  }
}

function torso(ctx, t, swing, wid) {
  const shirt = t.bare ? t.skin : t.top;
  ctx.fillStyle = t.skin;                               // arms
  for (const s of [-1, 1]) { pill(ctx, s * (19 * wid) - 3.5, -80 + s * swing * 0.1, 7, 30, 3.5); ctx.fill(); }
  ctx.fillStyle = shirt;
  pill(ctx, -17 * wid, -84, 34 * wid, 36, 9); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -79, 20 * wid, 7, 0, 0, TAU); ctx.fill();   // the shoulders
  if (t.bare) { ctx.fillStyle = t.bottom; pill(ctx, -17 * wid, -56, 34 * wid, 10, 4); ctx.fill(); }
}

function head(ctx, t, front) {
  ctx.fillStyle = t.skin;
  ctx.beginPath(); ctx.arc(0, -92, 9.5, 0, TAU); ctx.fill();
  ctx.fillStyle = t.hair;
  ctx.beginPath();
  if (front < -0.1) ctx.arc(0, -92, 9.9, 0, TAU);       // seen from behind: hair all round
  else ctx.arc(0, -92, 9.9, Math.PI, 0);                // from the front: hair on top only
  ctx.fill();
  if (front > 0.35) {
    ctx.fillStyle = '#1b1210';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 3.4, -91, 1.1, 0, TAU); ctx.fill(); }
  }
}

function headgear(ctx, t) {
  ctx.fillStyle = t.accent;
  if (t.gear === 'hat') {                               // a wide straw hat, as in the paddies
    ctx.fillStyle = t.accent;
    ctx.beginPath(); ctx.moveTo(-19, -97); ctx.lineTo(0, -113); ctx.lineTo(19, -97); ctx.closePath(); ctx.fill();
  } else if (t.gear === 'udeng') {                      // the folded headcloth
    pill(ctx, -10.5, -100, 21, 6, 3); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-3, -100); ctx.lineTo(0, -108); ctx.lineTo(3, -100); ctx.closePath(); ctx.fill();
  } else if (t.gear === 'cap') {
    ctx.fillStyle = t.accent;
    ctx.beginPath(); ctx.arc(0, -94, 10.5, Math.PI, 0); ctx.fill();
    pill(ctx, -12, -95, 24, 3, 1.5); ctx.fill();
  } else if (t.gear === 'helmet') {
    ctx.beginPath(); ctx.arc(0, -93, 11, Math.PI, 0); ctx.closePath(); ctx.fill();
  } else if (t.gear === 'bandana') {
    pill(ctx, -10, -99, 20, 4.5, 2); ctx.fill();
  } else if (t.gear === 'bun') {                        // a hair bun and a flower
    ctx.fillStyle = t.hair; ctx.beginPath(); ctx.arc(0, -103, 5.5, 0, TAU); ctx.fill();
    ctx.fillStyle = t.accent; ctx.beginPath(); ctx.arc(5, -102, 2.8, 0, TAU); ctx.fill();
  }
}

function carried(ctx, t) {
  if (t.extra === 'board') {                            // a shaper's board, upright by his side
    ctx.fillStyle = '#f6efe0';
    ctx.beginPath(); ctx.ellipse(31, -50, 6.5, 42, 0.05, 0, TAU); ctx.fill();
    ctx.fillStyle = t.accent; ctx.fillRect(25, -52, 12.5, 3.2);
  } else if (t.extra === 'scooter') {                   // a delivery scooter parked next to him
    ctx.fillStyle = '#2d3a46';
    for (const x of [34, 86]) { ctx.beginPath(); ctx.arc(x, -8, 8, 0, TAU); ctx.fill(); }
    ctx.fillStyle = t.accent;
    pill(ctx, 40, -34, 38, 18, 8); ctx.fill();
    ctx.fillRect(83, -58, 4, 46);
    ctx.fillStyle = '#1b2530'; pill(ctx, 48, -39, 24, 6, 3); ctx.fill();
  }
}

/// One person: foot of the figure at (f.x, f.y) on screen, f.h pixels tall.
function figure(ctx, f) {
  const u = f.h / 100, t = f.tone, wid = 0.62 + 0.38 * Math.abs(f.front);
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(u, u);
  ctx.fillStyle = 'rgba(0, 24, 28, 0.3)';
  ctx.beginPath(); ctx.ellipse(0, 0, 22 * wid, 5, 0, 0, TAU); ctx.fill();
  carried(ctx, t);
  ctx.translate(0, -f.bob);
  legs(ctx, t, f.swing, wid);
  torso(ctx, t, f.swing, wid);
  head(ctx, t, f.front);
  headgear(ctx, t);
  ctx.restore();
}

function wrap(ctx, text, width) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && ctx.measureText(line + ' ' + word).width > width) { lines.push(line); line = word; } else line = line ? line + ' ' + word : word;
  }
  lines.push(line);
  return lines;
}

function tag(ctx, text, x, y, lift, style) {
  ctx.font = '600 12px -apple-system, system-ui, sans-serif';
  const w = ctx.measureText(text).width + 16;
  ctx.fillStyle = style === 'quest' ? CORAL : 'rgba(7, 44, 50, 0.84)';
  pill(ctx, x - w / 2, y - lift - 20, w, 20, 10); ctx.fill();
  ctx.fillStyle = style === 'quest' ? '#2b1108' : SAND;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - lift - 10);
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
}

/// A thing to find: the quest props, drawn standing on the ground at (x, y), `h` pixels tall.
function prop(ctx, kind, x, y, h) {
  const u = h / 100;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u, u);
  if (kind === 'board') {
    ctx.fillStyle = '#f6efe0';
    ctx.beginPath(); ctx.ellipse(0, -48, 11, 48, 0.18, 0, TAU); ctx.fill();
    ctx.fillStyle = CORAL; ctx.fillRect(-8, -50, 16, 5);
    ctx.fillStyle = LAGOON; ctx.fillRect(-1.5, -90, 3, 70);
  } else {                                              // a small wooden sluice gate
    ctx.fillStyle = '#7a5a3a';
    ctx.fillRect(-30, -60, 8, 60); ctx.fillRect(22, -60, 8, 60); ctx.fillRect(-26, -64, 56, 7);
    ctx.fillStyle = '#9c7a52'; ctx.fillRect(-22, -48, 44, 26);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------------- the game

export class Story {
  constructor(world) {
    this.w = world;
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
    this.crowd = NPCS.map(n => ({ ...n, heading: n.face }));
    $('story').hidden = false;
    this.bind();
    this.fitMap();
    this.ui();
    this.follow();
  }

  get x() { return this.s.x; }
  get z() { return this.s.z; }
  npc(id) { return this.crowd.find(n => n.id === id); }
  quest() { return QUESTS.find(q => q.id === this.s.quest) || null; }

  // ------------------------------------------------------------------------------ save and load

  fresh() {
    return { x: START.x, z: START.z, yaw: START.yaw, quest: QUESTS[0].id, step: 0, done: [], gauges: GAUGES.map(() => 50) };
  }

  load() {
    let saved = null;
    try { saved = JSON.parse(this.w.store.get(SAVE_KEY) || 'null'); } catch { /* a damaged save starts the story again */ }
    if (!saved || !this.sound(saved)) return this.fresh();
    return { ...this.fresh(), ...saved };
  }

  sound(s) {
    const q = QUESTS.find(x => x.id === s.quest);
    return [s.x, s.z, s.yaw].every(Number.isFinite) && !this.w.solid(s.x, s.z) && onLand(s.x, s.z) &&
      Array.isArray(s.gauges) && s.gauges.length === GAUGES.length && s.gauges.every(Number.isFinite) &&
      Array.isArray(s.done) && (s.quest === null ? s.done.length === QUESTS.length : !!q && s.step >= 0 && s.step < q.steps.length);
  }

  save() {
    const s = this.s, r = v => Math.round(v * 10) / 10;
    this.savedAt = this.now || 0;
    this.w.store.set(SAVE_KEY, JSON.stringify({ ...s, x: r(s.x), z: r(s.z), yaw: Math.round(this.heading * 100) / 100 }));
  }

  reset() {
    this.s = this.fresh();
    this.heading = this.cam.yaw = this.s.yaw;
    this.close();
    this.save();
    this.ui();
    this.w.redraw();
  }

  // ------------------------------------------------------------------------------ input

  bind() {
    const typing = () => !$('sheet').hidden;
    window.addEventListener('keydown', event => {
      if (typing() || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.code === 'KeyE') { event.preventDefault(); this.interact(); }
      else if (event.code === 'Escape') this.close();
      else if (/^(Digit|Numpad)[12]$/.test(event.code)) this.pick(Number(event.code.slice(-1)) - 1);
      else if (/^(Key[WASD]|Arrow|Shift)/.test(event.code)) { event.preventDefault(); this.keys.add(event.code); }
    });
    window.addEventListener('keyup', event => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    $('story-act').onclick = () => this.interact();
    $('story-talk-close').onclick = () => this.close();
    $('story-quit').onclick = () => { this.save(); location.href = location.pathname + location.hash; };
    $('story-reset').onclick = () => this.confirmReset();
    $('sticks').hidden = false;                           // the left thumbstick walks; the right one is drone-only
    $('stick-left').setAttribute('aria-label', 'Marcher');
    $('stick-left').querySelector('span').textContent = 'Marcher';
  }

  confirmReset() {
    const button = $('story-reset');
    if (button.dataset.sure) { delete button.dataset.sure; button.textContent = 'Réinitialiser'; this.reset(); return; }
    button.dataset.sure = '1';
    button.textContent = 'Sûr ?';
    setTimeout(() => { delete button.dataset.sure; button.textContent = 'Réinitialiser'; }, 3000);
  }

  drag(dx, dy) {
    this.cam.yaw -= dx * 0.005;
    this.cam.pitch = clamp(this.cam.pitch + dy * 0.004, 0.06, 1.15);
  }

  zoom(factor) { this.cam.dist = clamp(this.cam.dist * factor, 3.5, 16); }

  intent() {
    const k = this.keys, held = (...codes) => codes.some(code => k.has(code)) ? 1 : 0;
    const dead = v => Math.abs(v) < 0.14 ? 0 : v;
    const { x: sx, y: sy } = this.w.stick;
    const ahead = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown') - dead(sy);
    const side = held('KeyD') - held('KeyA') + dead(sx);
    const yaw = this.cam.yaw, dx = Math.sin(yaw) * ahead + Math.cos(yaw) * side, dz = -Math.cos(yaw) * ahead + Math.sin(yaw) * side;
    const length = Math.hypot(dx, dz);
    return { dx: dx / (length || 1), dz: dz / (length || 1), mag: Math.min(1, length),
             run: k.has('ShiftLeft') || k.has('ShiftRight') || Math.hypot(sx, sy) > 0.92 };
  }

  // ------------------------------------------------------------------------------ moving about

  step(dt, now) {
    this.now = now;
    const turned = this.turnCamera(dt);
    const moved = this.walk(dt);
    this.follow();
    this.progress();
    this.prompt();
    if (this.talking && Math.hypot(this.talking.x - this.s.x, this.talking.z - this.s.z) > REACH * 2.6) this.close();
    if (now - this.savedAt > 3000 && moved) this.save();
    return moved || turned;
  }

  turnCamera(dt) {
    const turn = (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0);
    this.cam.yaw += turn * 1.9 * dt;
    return turn !== 0;
  }

  walk(dt) {
    const go = this.intent();
    this.moving = go.mag > 0.05;
    if (!this.moving) { this.phase *= 0.8; return false; }
    const speed = (go.run ? RUN : WALK) * go.mag;
    this.heading = turnTo(this.heading, Math.atan2(go.dx, -go.dz), dt * 14);
    this.phase += dt * speed * 2.1;
    this.slide(go.dx * speed * dt, go.dz * speed * dt);
    return true;
  }

  /// Moves in small steps, sliding along a wall instead of stopping dead against it.
  slide(dx, dz) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25)), sx = dx / n, sz = dz / n, s = this.s;
    for (let i = 0; i < n; i++) {
      if (this.free(s.x + sx, s.z + sz)) { s.x += sx; s.z += sz; }
      else if (this.free(s.x + sx, s.z)) s.x += sx;
      else if (this.free(s.x, s.z + sz)) s.z += sz;
    }
  }

  free(x, z) {
    if (!onLand(x, z)) return false;
    for (const [ox, oz] of RING) if (this.w.solid(x + ox * RADIUS, z + oz * RADIUS)) return false;
    return !this.crowd.some(n => Math.hypot(n.x - x, n.z - z) < 0.9);
  }

  /// The camera sits behind the character and is pulled in when a building would stand in the way.
  follow() {
    const { x, z } = this.s, c = this.cam, w = this.w;
    const eyeLine = w.ground(x, z) + 1.45;
    const hx = Math.sin(c.yaw), hz = -Math.cos(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    let d = c.dist;
    for (let t = 0.8; t <= c.dist; t += 0.5) {
      if (w.inside(x - hx * cp * t, eyeLine + sp * t, z - hz * cp * t)) { d = Math.max(2.2, t - 0.5); break; }
    }
    const eye = [x - hx * cp * d, eyeLine + sp * d, z - hz * cp * d];
    eye[1] = Math.max(eye[1], w.ground(eye[0], eye[2]) + 0.7);
    this.pose = { eye, target: [x + hx * 1.5, eyeLine - 0.55, z + hz * 1.5] };
  }

  // ------------------------------------------------------------------------------ quests

  /// Where the current step wants you to go.
  target() {
    const q = this.quest(), st = q && q.steps[this.s.step];
    if (!st) return null;
    if (st.kind === 'reach') return { x: st.at.x, z: st.at.z, prop: st.prop };
    const n = this.npc(st.npc);
    return { x: n.x, z: n.z, npc: n.id };
  }

  progress() {
    const q = this.quest(), st = q && q.steps[this.s.step];
    if (!st || st.kind === 'talk') return;
    const at = st.kind === 'return' ? this.npc(st.npc) : st.at;
    if (Math.hypot(at.x - this.s.x, at.z - this.s.z) < (st.at ? st.at.r : 6)) this.advance();
  }

  advance() {
    const q = this.quest(), st = q.steps[this.s.step];
    if (st.found) this.toast(st.found, 5200);
    this.s.step++;
    if (this.s.step >= q.steps.length) this.complete(q); else this.ui();
    this.save();
    this.w.redraw();
  }

  complete(q) {
    const gains = [];
    GAUGES.forEach((g, i) => {
      const delta = q.harmony[g.id] || 0, before = this.s.gauges[i];
      this.s.gauges[i] = clamp(before + delta, 0, 100);
      if (this.s.gauges[i] !== before) gains.push(`${this.s.gauges[i] > before ? '+' : '−'}${Math.abs(this.s.gauges[i] - before)} ${g.name}`);
    });
    this.s.done.push(q.id);
    const next = QUESTS.find(x => !this.s.done.includes(x.id));
    this.s.quest = next ? next.id : null;
    this.s.step = 0;
    this.ui();
    this.toast(`${q.title} · terminée — ${gains.join(' · ')} — ${q.reward}`, 6500);
    this.render(this.npc(q.giver), { text: q.thanks, choices: [] });
  }

  // ------------------------------------------------------------------------------ talking

  prompt() {
    let best = null, nearest = REACH;
    for (const n of this.crowd) {
      const d = Math.hypot(n.x - this.s.x, n.z - this.s.z);
      if (d < nearest) { nearest = d; best = n; }
    }
    if (best === this.near) return;
    this.near = best;
    const button = $('story-act');
    button.hidden = !best;
    if (best) button.querySelector('span').textContent = 'Parler à ' + best.name;
  }

  interact() {
    if (this.near) this.render(this.near, this.dialogue(this.near));
  }

  /// What this neighbour has to say, given where the story stands: the request, a hint or small talk.
  dialogue(npc) {
    const q = this.quest(), st = q && q.steps[this.s.step], done = QUESTS.find(x => x.giver === npc.id && this.s.done.includes(x.id));
    if (st && st.kind === 'talk' && st.npc === npc.id) {
      const o = st.offer;
      return { text: o.ask, choices: [{ ...o.yes, advance: true }, { ...o.no }] };
    }
    const text = done ? done.after : q && q.giver === npc.id && this.s.step > 0 ? q.hint : npc.talk.text;
    return { text, choices: npc.talk.choices };
  }

  render(npc, d) {
    this.talking = npc;
    this.choices = d.choices;
    $('story-talk-name').textContent = npc.name + ' · ' + npc.role;
    $('story-talk-text').textContent = d.text;
    $('story-talk-choices').replaceChildren(...d.choices.map((c, i) => {
      const button = document.createElement('button');
      button.textContent = c.label;
      button.onclick = () => this.pick(i);
      return button;
    }));
    $('story-talk').hidden = false;
    $('story-act').hidden = true;
  }

  pick(i) {
    const c = this.talking && this.choices && this.choices[i];
    if (!c) return;
    this.render(this.talking, { text: c.reply, choices: [] });
    if (c.advance) this.advance();
  }

  close() {
    this.talking = null;
    $('story-talk').hidden = true;
    this.near = null;
    this.prompt();
  }

  toast(text, ms = 4200) {
    const el = $('story-toast');
    el.textContent = text;
    el.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { el.hidden = true; }, ms);
  }

  ui() {
    const q = this.quest(), st = q && q.steps[this.s.step];
    $('story-quest').textContent = q ? q.title : 'Balade libre';
    $('story-step').textContent = st ? st.text : 'Les trois histoires sont racontées. Flâne, salue, respire.';
    GAUGES.forEach((g, i) => {
      const el = document.querySelector(`#story-gauges [data-gauge="${g.id}"]`);
      el.querySelector('i').style.width = this.s.gauges[i] + '%';
      el.querySelector('em').textContent = Math.round(this.s.gauges[i]);
    });
  }

  // ------------------------------------------------------------------------------ painting

  /// Draws the people, the quest marker and the mini-map over the 3D view for this frame.
  paint(m, eye) {
    const canvas = this.w.canvas, layer = $('story-world');
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (layer.width !== Math.round(w * dpr) || layer.height !== Math.round(h * dpr)) {
      layer.width = Math.round(w * dpr);
      layer.height = Math.round(h * dpr);
    }
    const ctx = layer.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    this.turnCrowd();
    const view = { m, eye, w, h };
    const target = this.target();
    if (target && target.prop) this.drawProp(ctx, view, target);
    const seen = this.figures(view, target).sort((a, b) => b.q - a.q);
    for (const f of seen) figure(ctx, f);
    for (const f of seen) if (f.npc) this.drawLabels(ctx, f, view, target);
    if (target) this.drawMarker(ctx, view, target);
    if (this.now - this.mapAt > 50) { this.mapAt = this.now; this.drawMap(target); }
  }

  turnCrowd() {
    for (const n of this.crowd) {
      const dx = this.s.x - n.x, dz = this.s.z - n.z;
      const goal = Math.hypot(dx, dz) < 9 ? Math.atan2(dx, -dz) : n.face;
      n.heading = turnTo(n.heading, goal, 0.12);
    }
  }

  project(view, x, y, z) {
    const m = view.m;
    const q = m[3] * x + m[7] * y + m[11] * z + m[15];
    const sx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / q, sy = (m[1] * x + m[5] * y + m[9] * z + m[13]) / q;
    return { x: (sx + 1) / 2 * view.w, y: (1 - sy) / 2 * view.h, q };
  }

  figures(view, target) {
    const out = [], { eye } = view, t = this.now / 1000;
    const place = (x, z, heading, tone, extra) => {
      const gy = this.w.ground(x, z), foot = this.project(view, x, gy, z), top = this.project(view, x, gy + HEIGHT, z);
      const h = foot.y - top.y;
      if (foot.q < 0.5 || foot.q > 260 || h < 4 || foot.x < -90 || foot.x > view.w + 90 || foot.y < -20 || foot.y > view.h + 180) return;
      const cx = eye[0] - x, cz = eye[2] - z, l = Math.hypot(cx, cz) || 1;
      const front = (Math.sin(heading) * cx - Math.cos(heading) * cz) / l;
      out.push({ x: foot.x, y: foot.y, h, q: foot.q, tone, front, bob: 0, swing: 0, gy, wx: x, wz: z, ...extra });
    };
    const walking = this.moving;
    place(this.s.x, this.s.z, this.heading, PLAYER_TONE, { bob: walking ? Math.abs(Math.sin(this.phase)) * 1.8 : 0, swing: walking ? Math.sin(this.phase) * 14 : 0 });
    this.crowd.forEach((n, i) => {
      const f = { npc: n, bob: Math.sin(t * 1.8 + i * 1.7) * 0.5 + 0.5 };
      if (!this.w.occluded(eye, n.x, this.w.ground(n.x, n.z) + 1.4, n.z)) place(n.x, n.z, n.heading, n.tone, f);
    });
    return out;
  }

  /// The screen areas the HUD covers (hidden parts have no box), with a little room around them.
  hudRects() {
    if (this.now - this.hudAt < 250) return this.hud;
    this.hudAt = this.now;
    const origin = $('story-world').getBoundingClientRect();
    this.hud = ['story-hud', 'story-side', 'story-act', 'story-talk', 'story-toast'].map(id => $(id).getBoundingClientRect())
      .filter(r => r.width > 0 && r.height > 0)
      .map(r => ({ l: r.left - origin.left - 6, t: r.top - origin.top - 6, r: r.right - origin.left + 6, b: r.bottom - origin.top + 6 }));
    return this.hud;
  }

  drawLabels(ctx, f, view, target) {
    const n = f.npc, d = Math.hypot(n.x - this.s.x, n.z - this.s.z), lift = f.h * 1.18;
    if (d < 45) tag(ctx, n.name, f.x, f.y, lift, target && target.npc === n.id ? 'quest' : 'plain');
    if (d < 16 && !this.talking) {
      const line = n.ambient[Math.floor(this.now / 6500 + this.crowd.indexOf(n)) % 2];
      bubble(ctx, line, f.x, f.y - lift - 26, view.w, this.hudRects());
    }
  }

  drawProp(ctx, view, target) {
    const gy = this.w.ground(target.x, target.z), foot = this.project(view, target.x, gy, target.z), top = this.project(view, target.x, gy + 1.3, target.z);
    if (foot.q > 0.5 && foot.q < 300) prop(ctx, target.prop, foot.x, foot.y, foot.y - top.y);
  }

  /// A coral diamond over the place the story asks for, with its distance.
  drawMarker(ctx, view, target) {
    const gy = this.w.ground(target.x, target.z), lift = target.npc ? 2.9 : 2.6;
    const p = this.project(view, target.x, gy + lift + Math.sin(this.now / 380) * 0.12, target.z);
    if (p.q < 0.5 || p.x < 12 || p.x > view.w - 12 || p.y < 12 || p.y > view.h - 12) return;
    ctx.fillStyle = CORAL; ctx.strokeStyle = '#fff6e6'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 10); ctx.lineTo(p.x + 8, p.y); ctx.lineTo(p.x, p.y + 10); ctx.lineTo(p.x - 8, p.y); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.font = '600 11px -apple-system, system-ui, sans-serif';
    ctx.fillStyle = '#fff6e6'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0, 30, 36, 0.8)'; ctx.shadowBlur = 4;
    ctx.fillText(Math.round(Math.hypot(target.x - this.s.x, target.z - this.s.z)) + ' m', p.x, p.y + 13);
    ctx.shadowBlur = 0;
  }

  // ------------------------------------------------------------------------------ the mini-map

  fitMap() {
    const c = $('story-map'), size = Math.round(c.clientWidth * Math.min(2, window.devicePixelRatio || 1)) || 264;
    c.width = c.height = size;
  }

  /// Screen position on the map of a world point: the map turns with the camera, ahead is up.
  onMap(wx, wz, k, r) {
    const rx = wx - this.s.x, rz = wz - this.s.z, c = Math.cos(this.cam.yaw), s = Math.sin(this.cam.yaw);
    return [r + (rx * c + rz * s) * k, r + (-rx * s + rz * c) * k];
  }

  drawMap(target) {
    const c = $('story-map');
    if (c.width < 40) this.fitMap();
    const ctx = c.getContext('2d'), size = c.width, r = size / 2, k = r / MAP_RADIUS;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath(); ctx.arc(r, r, r - 2, 0, TAU); ctx.clip();
    ctx.fillStyle = SAND; ctx.fillRect(0, 0, size, size);
    ctx.translate(r, r); ctx.rotate(-this.cam.yaw); ctx.scale(k, k); ctx.translate(-this.s.x, -this.s.z);
    this.mapGround(ctx);
    ctx.restore();
    this.mapMarks(ctx, k, r, target);
    ctx.strokeStyle = 'rgba(255, 246, 230, 0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(r, r, r - 2, 0, TAU); ctx.stroke();
  }

  /// The sea and the buildings within reach of the map, in world coordinates (the context is already turned).
  mapGround(ctx) {
    const { x, z } = this.s, reach = MAP_RADIUS * 1.5;
    ctx.fillStyle = '#7fc4c9';                            // the sea, west of the shoreline
    ctx.beginPath();
    ctx.moveTo(x - reach - 3000, z - reach);
    for (let zz = z - reach; zz <= z + reach + 40; zz += 40) ctx.lineTo(shoreX(zz), zz);
    ctx.lineTo(x - reach - 3000, z + reach + 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2f7f84';
    ctx.beginPath();
    this.w.eachRing(x, z, MAP_RADIUS * 1.5, (coords, a, b) => {
      ctx.moveTo(coords[a * 2], coords[a * 2 + 1]);
      for (let i = a + 1; i < b; i++) ctx.lineTo(coords[i * 2], coords[i * 2 + 1]);
      ctx.closePath();
    });
    ctx.fill();
  }

  mapMarks(ctx, k, r, target) {
    for (const n of this.crowd) {
      const [mx, my] = this.onMap(n.x, n.z, k, r);
      if (Math.hypot(mx - r, my - r) > r - 6) continue;
      ctx.fillStyle = '#17383d'; ctx.beginPath(); ctx.arc(mx, my, r * 0.035, 0, TAU); ctx.fill();
    }
    if (target) this.mapTarget(ctx, k, r, target);
    ctx.save();                                           // the player: an arrow turned by how the body faces the camera
    ctx.translate(r, r); ctx.rotate(this.heading - this.cam.yaw);
    ctx.fillStyle = LAGOON; ctx.strokeStyle = '#fff6e6'; ctx.lineWidth = 2;
    const a = r * 0.08;
    ctx.beginPath(); ctx.moveTo(0, -a * 1.5); ctx.lineTo(a, a); ctx.lineTo(0, a * 0.4); ctx.lineTo(-a, a); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#17383d'; ctx.font = `700 ${Math.round(r * 0.14)}px -apple-system, system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const [nx, ny] = this.onMap(this.s.x, this.s.z - 1000, 1, 0);
    const len = Math.hypot(nx, ny) || 1;
    ctx.fillText('N', r + nx / len * (r - r * 0.14), r + ny / len * (r - r * 0.14));
  }

  mapTarget(ctx, k, r, target) {
    let [mx, my] = this.onMap(target.x, target.z, k, r);
    const dx = mx - r, dy = my - r, far = Math.hypot(dx, dy), edge = r - r * 0.1, s = r * 0.09;
    if (far > edge) { mx = r + dx / far * edge; my = r + dy / far * edge; }
    ctx.fillStyle = CORAL; ctx.strokeStyle = '#fff6e6'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(mx, my - s * 1.3); ctx.lineTo(mx + s, my); ctx.lineTo(mx, my + s * 1.3); ctx.lineTo(mx - s, my); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
}
