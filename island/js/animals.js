// Island Story: the animals and the sound of each town. The animals are small vector sprites that wander near
// where they were put: they never stand in the visitor's way (they are not obstacles and step aside), never cross
// a wall or the sea (fish excepted), and never touch an errand. The sound is made on the spot with the Web Audio
// API (noise, tones, bells): no file is downloaded.

import { Shape, joint } from './characters.js';
import { multiply } from './renderer.js';
import { Dogs } from './doglife.js';
import { Troop } from './macaques.js';
import { Cats } from './cats.js';
import { hatch } from './fowlform.js';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = list => list[Math.floor(Math.random() * list.length)];

export const KINDS = ['dog', 'cat', 'chicken', 'bird', 'monkey', 'fish', 'dragonfly'];
const SPEED = { dog: 1.0, cat: 0.7, chicken: 0.5, fish: 0.5 };
const COATS = { dog: ['#c9a26b', '#2a2623', '#e6dccb', '#8a5a34'], cat: ['#d9a15b', '#3a3836', '#cfc8bd'], chicken: ['#f1ece0', '#b5652c', '#4a3a30', '#c2581c'], fish: ['#c7e0e4', '#f2b36b', '#9fc0c8'] };
const GROUND = ['dog', 'cat', 'chicken'];

// ------------------------------------------------------------------------------------------------ the animals

export class Fauna {
  /// `story` answers open(x, z) (land with room around it), land(x, z), w.solid, w.sea and w.ground.
  constructor(story, spec) {
    this.story = story;
    this.dogs = new Dogs(story);
    this.apes = new Troop(story);
    this.cats = new Cats(story); this.cats.foes = () => this.pack; this.cats.prey = () => this.list.filter(a => a.kind === 'chicken');
    this.list = [];
    for (const group of spec || []) for (let i = 0; i < group.n; i++) {
      const a = this.spawn(group);
      if (a?.kind === 'dog') this.dogs.born(a, (Math.abs(group.at[0] * 0.137 + group.at[1] * 0.071 + i * 0.381) % 1));
      if (a?.kind === 'cat') this.cats.born(a, Math.abs(group.at[0] * 0.113 + group.at[1] * 0.191 + i * 0.337) % 1);
      if (a?.kind === 'monkey') this.apes.born(a, i, Math.abs(group.at[0] * 0.173 + group.at[1] * 0.093 + i * 0.281) % 1);
      if (a) this.list.push(a);
    }
    this.pack = this.dogs.pack = this.list.filter(a => a.kind === 'dog'); this.cats.pack = this.list.filter(a => a.kind === 'cat');
  }

  /// More dogs, each about its own place: [x, z, 0 to 1], what one is like coming with the place (disorder.js).
  settle(places) {
    for (const [x, z, seed] of places || []) { const a = this.spawn({ kind: 'dog', at: [x, z], r: 3 }); if (a) this.list.push(this.dogs.born(Object.assign(a, { r: 13 }), seed)); }
    for (const [x, z, seed] of (places || []).filter((_, i) => i % 3 === 0)) { const a = this.spawn({ kind: 'cat', at: [x + 11, z - 9], r: 5 }); if (a) this.list.push(this.cats.born(Object.assign(a, { r: 9 }), (seed * 3.7) % 1)); }      // and a cat for every three dogs, a few doors away
    this.pack = this.dogs.pack = this.list.filter(a => a.kind === 'dog'); this.cats.pack = this.list.filter(a => a.kind === 'cat');
  }

  /// A place for one animal of `group`: on open ground within its range (or in the water, for fish), or nothing.
  spawn({ kind, at, r, coat }) {
    const s = this.story;
    for (let tries = 0; tries < 60; tries++) {
      const x = at[0] + rand(-r, r), z = at[1] + rand(-r, r);
      const shore = () => [[25, 0], [-25, 0], [0, 25], [0, -25]].some(([dx, dz]) => !s.w.sea(x + dx, z + dz));       // fish keep to the rocks and the shore
      const ok = kind === 'fish' ? s.w.sea(x, z) && shore() : kind === 'bird' || kind === 'dragonfly' ? true : s.open(x, z);
      if (ok) return { kind, x, z, home: at, r, heading: rand(0, TAU), phase: rand(0, TAU), wait: rand(0, 3), goal: null, coat: coat || pick(COATS[kind] || ['#555']), alt: kind === 'bird' ? rand(7, 18) : kind === 'dragonfly' ? rand(0.6, 1.8) : 0, fled: 0 };
    }
    return null;
  }

  /// Can a ground animal stand here? Land, nothing solid under it, not in the way of the visitor.
  can(a, x, z) {
    const s = this.story;
    return s.land(x, z) && !s.w.solid(x, z) && Math.abs(s.w.ground(x, z) - s.w.ground(a.x, a.z)) < 0.5;
  }

  step(dt, now) {
    const s = this.story, t = now / 1000;
    let busy = false;
    for (const a of this.list) {
      if (a.led) { a.phase += dt * 11; busy = true; continue; }          // an errand has it run (dares.js)
      const near = Math.hypot(a.x - s.s.x, a.z - s.s.z);
      if (near > 160 && a.kind !== 'bird') continue;                       // far away: asleep
      a.phase += dt * (a.kind === 'bird' ? 9 : a.kind === 'dragonfly' ? 40 : 5);
      if (a.kind === 'bird') { a.heading += dt * 0.35; a.x = a.home[0] + Math.cos(a.heading + a.phase * 0.002) * a.r; a.z = a.home[1] + Math.sin(a.heading) * a.r * 0.7; continue; }
      if (a.kind === 'dragonfly') { a.x = a.home[0] + Math.sin(t * 0.7 + a.phase * 0.01) * a.r + Math.sin(t * 3.1 + a.heading) * 1.2; a.z = a.home[1] + Math.cos(t * 0.5 + a.heading) * a.r; busy = busy || near < 25; continue; }
      if (a.kind === 'fish') { this.swim(a, dt); continue; }
      if (a.kind === 'dog') { busy = this.dogs.step(a, dt, near, now) || busy; continue; }
      if (a.kind === 'cat') { busy = this.cats.step(a, dt, near, now) || busy; continue; }
      if (a.kind === 'monkey') { busy = this.apes.step(a, dt, near, now) || busy; continue; }
      busy = this.walk(a, dt, near, now) || busy;
    }
    return busy;
  }

  /// Something happens at (x, z) that whoever has ears notices: a crash, a fight, a horn, the drums (instinct.js).
  hear(kind, x, z) { for (const a of this.list) { const who = this.minds(a); if (who) who.hear(a, kind, x, z, Math.hypot(a.x - x, a.z - z)); else if (a.kind === 'chicken' && kind !== 'drums' && Math.hypot(a.x - x, a.z - z) < 9) { a.fled = 1.6; a.goal = null; a.heading = Math.atan2(a.x - x, -(a.z - z)); } } }
  /// The visitor waves: the two nearest take it as meant for them.
  beckon() { const { x, z } = this.story.s, d = a => Math.hypot(a.x - x, a.z - z); this.list.filter(a => this.minds(a) && d(a) < 10).sort((a, b) => d(a) - d(b)).slice(0, 2).forEach(a => this.minds(a).beckon(a, d(a))); }
  minds(a) { return { dog: this.dogs, cat: this.cats, monkey: this.apes }[a.kind] || null; }

  /// A ground animal: rests, picks a spot near home, walks there, steps aside from the visitor.
  walk(a, dt, near, now = 0) {
    const s = this.story, tame = a.kind === 'dog' || a.kind === 'cat';
    if (a.held > 0) { a.held -= dt; return true; }                          // someone is petting it
    if (a.eats > now && a.goal && Math.hypot(a.goal[0] - a.x, a.goal[1] - a.z) < 0.4) { a.phase += dt * 6; a.pecks = true; return true; }
    a.pecks = false;
    if (near < 1.8 && !a.fled && !(tame && !s.running) && !(a.eats > now)) { a.fled = 1.2; a.goal = null; a.heading = Math.atan2(a.x - s.s.x, -(a.z - s.s.z)); }
    if (a.fled > 0) { a.fled -= dt; this.move(a, SPEED[a.kind] * 2.2, dt); return near < 30; }
    if (a.wait > 0) { a.wait -= dt; return false; }
    if (!a.goal) {
      const x = a.home[0] + rand(-a.r, a.r), z = a.home[1] + rand(-a.r, a.r);
      if (this.can(a, x, z)) a.goal = [x, z]; else { a.wait = 0.6; return false; }
    }
    const dx = a.goal[0] - a.x, dz = a.goal[1] - a.z, d = Math.hypot(dx, dz);
    if (d < 0.4) { a.goal = null; a.wait = rand(2, a.kind === 'cat' ? 12 : 6); return false; }
    a.heading = Math.atan2(dx, -dz);
    if (!this.move(a, SPEED[a.kind], dt)) { a.goal = null; a.wait = 0.8; }
    return near < 30;
  }

  move(a, speed, dt) {
    const x = a.x + Math.sin(a.heading) * speed * dt, z = a.z - Math.cos(a.heading) * speed * dt;
    if (!this.can(a, x, z)) { a.fled = 0; return false; }
    a.x = x; a.z = z;
    return true;
  }

  swim(a, dt) {
    const s = this.story;
    a.heading += Math.sin(a.phase * 0.3) * dt * 1.2;
    const x = a.x + Math.sin(a.heading) * 0.5 * dt, z = a.z - Math.cos(a.heading) * 0.5 * dt;
    if (s.w.sea(x, z) && Math.hypot(x - a.home[0], z - a.home[1]) < a.r) { a.x = x; a.z = z; } else a.heading += Math.PI * 0.6;
  }

  /// Items to draw this frame: world position, the height it is at (the land's and its own above it) and the animal itself. `all`: the dogs and the
  /// monkeys too, where kennel.js does not draw them.
  items(all = false) {
    const s = this.story;
    return this.list.filter(a => all || a.kind !== 'dog' && a.kind !== 'monkey' && a.kind !== 'cat').map(a => ({ a, x: a.x, z: a.z, y: s.w.ground(a.x, a.z) + a.alt }));
  }
}

// ------------------------------------------------------------------------------------------------ drawing
// Sprites are drawn in metres, facing right, standing on (0, 0).

function ell(ctx, x, y, rx, ry, col, rot = 0) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.fill(); }

const SPRITES = {
  dog(ctx, a, f) {
    const step = f.moving ? Math.sin(a.phase * 1.6) * 0.07 : 0;
    ctx.strokeStyle = a.coat; ctx.lineWidth = 0.06;
    for (const [x, s] of [[-0.26, 1], [-0.18, -1], [0.22, -1], [0.3, 1]]) { ctx.beginPath(); ctx.moveTo(x, -0.26); ctx.lineTo(x + step * s, 0); ctx.stroke(); }
    ell(ctx, 0, -0.38, 0.42, 0.17, a.coat); ell(ctx, 0.44, -0.55, 0.12, 0.11, a.coat); ell(ctx, 0.55, -0.52, 0.07, 0.05, '#1c1311');
    ctx.fillStyle = a.coat; ctx.beginPath(); ctx.moveTo(0.4, -0.64); ctx.lineTo(0.36, -0.76); ctx.lineTo(0.47, -0.66); ctx.fill();
    ctx.strokeStyle = a.coat; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(-0.4, -0.42); ctx.quadraticCurveTo(-0.55, -0.55, -0.5, -0.68 + (f.moving ? Math.sin(a.phase) * 0.05 : 0)); ctx.stroke();
  },
  cat(ctx, a, f) {
    ell(ctx, 0, -0.2, 0.22, 0.1, a.coat); ell(ctx, 0.24, -0.3, 0.09, 0.085, a.coat);
    ctx.fillStyle = a.coat; for (const x of [0.2, 0.29]) { ctx.beginPath(); ctx.moveTo(x - 0.03, -0.36); ctx.lineTo(x, -0.46); ctx.lineTo(x + 0.04, -0.36); ctx.fill(); }
    ctx.strokeStyle = a.coat; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(-0.2, -0.2); ctx.quadraticCurveTo(-0.45, -0.1, -0.35, -0.4 + (f.moving ? 0 : Math.sin(a.phase * 0.3) * 0.04)); ctx.stroke();
    ell(ctx, 0.28, -0.3, 0.012, 0.018, '#1c1311');
  },
  chicken(ctx, a, f) {
    const peck = f.moving ? 0 : Math.max(0, Math.sin(a.phase * 0.7)) * 0.07;
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 0.02; for (const x of [-0.03, 0.04]) { ctx.beginPath(); ctx.moveTo(x, -0.1); ctx.lineTo(x, 0); ctx.stroke(); }
    ell(ctx, 0, -0.2, 0.14, 0.1, a.coat); ctx.fillStyle = a.coat; ctx.beginPath(); ctx.moveTo(-0.12, -0.22); ctx.lineTo(-0.26, -0.34); ctx.lineTo(-0.1, -0.14); ctx.fill();
    ell(ctx, 0.12, -0.34 + peck, 0.05, 0.05, a.coat); ell(ctx, 0.12, -0.4 + peck, 0.02, 0.025, '#d63a2f');
    ctx.fillStyle = '#e8a62f'; ctx.beginPath(); ctx.moveTo(0.16, -0.34 + peck); ctx.lineTo(0.22, -0.32 + peck); ctx.lineTo(0.16, -0.31 + peck); ctx.fill();
  },
  fish(ctx, a) {
    ctx.globalAlpha = 0.7; ell(ctx, 0, 0, 0.18, 0.05, a.coat);
    ctx.fillStyle = a.coat; ctx.beginPath(); ctx.moveTo(-0.14, 0); ctx.lineTo(-0.27, -0.06 + Math.sin(a.phase * 2) * 0.03); ctx.lineTo(-0.27, 0.06 + Math.sin(a.phase * 2) * 0.03); ctx.fill(); ctx.globalAlpha = 1;
  },
  bird(ctx, a) {
    const flap = Math.sin(a.phase) * 0.18;
    ctx.strokeStyle = '#2e3436'; ctx.lineWidth = 0.05; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-0.34, -0.1 - flap); ctx.quadraticCurveTo(-0.14, 0.02, 0, 0); ctx.quadraticCurveTo(0.14, 0.02, 0.34, -0.1 - flap); ctx.stroke();
    ell(ctx, 0, 0.01, 0.07, 0.035, '#2e3436');
  },
  dragonfly(ctx, a) {
    ctx.fillStyle = 'rgba(210, 235, 245, 0.55)'; const w = 0.08 + Math.abs(Math.sin(a.phase)) * 0.03;
    for (const [x, y] of [[0.02, -0.02], [-0.02, -0.02]]) { ctx.beginPath(); ctx.ellipse(x, y, w, 0.02, 0.4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(x, y, w, 0.02, -0.4, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = '#2b6f77'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(-0.14, 0); ctx.lineTo(0.08, 0); ctx.stroke();
  },
};

/// One animal at screen position (x, y), `u` pixels to the metre, facing `dir` (1 to the right, -1 to the left).
export function drawAnimal(ctx, a, x, y, u, dir, moving) {
  if (!SPRITES[a.kind]) return;                              // a macaque is never a picture
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u * dir, u);
  if (GROUND.includes(a.kind)) { ctx.fillStyle = 'rgba(0, 24, 28, 0.25)'; ctx.beginPath(); ctx.ellipse(0, 0, a.kind === 'dog' ? 0.4 : 0.2, 0.05, 0, 0, TAU); ctx.fill(); }
  SPRITES[a.kind](ctx, a, { moving });
  ctx.restore();
}

// ------------------------------------------------------------------------------------------------ the sound

const NOTES = [293.7, 329.6, 392, 440, 523.3, 587.3];                 // a slendro-like scale

/// The browser's sound, opened ahead of the first touch: it stays silent until then, and to open it may hold everything up for a second or three.
let opened = null;
export function tuneIn() { const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (opened || !AC) return opened; try { opened = new AC(); } catch { opened = null; } return opened; }

export class Soundscape {
  constructor(layers) {
    this.layers = layers || [];
    this.ctx = null;
    this.muted = false;
    this.next = {};
  }

  /// Browsers only let sound begin after a touch or a key: this is called from the first one.
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    if (!tuneIn()) return;
    this.ctx = opened; if (this.ctx.state === 'suspended') this.ctx.resume();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    const rate = this.ctx.sampleRate, buffer = this.ctx.createBuffer(1, rate * 3, rate), data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; data[i] = last * 3.5; }          // brown noise
    this.noise = buffer;
    this.begin();
  }

  /// The sounds that go on by themselves.
  begin() {
    if (this.layers.includes('surf')) this.hum(500, 0.09, 0.11, 0.2);
    if (this.layers.includes('wind')) this.hum(900, 0.07, 0.06, 0.35, 0.7);
    if (this.layers.includes('crickets')) this.crickets();
  }

  /// The sounds of another place.
  change(layers = []) {
    if (String(layers) === String(this.layers)) return;
    this.layers = layers;
    if (!this.ctx) return;
    const now = this.ctx.currentTime, old = this.master;                 // the old ones fade with their volume
    old.gain.setTargetAtTime(0, now, 0.4); setTimeout(() => old.disconnect(), 3000);
    this.master = this.ctx.createGain(); this.master.gain.value = 0; this.master.connect(this.ctx.destination); this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55, now, 0.6);
    this.begin();
  }

  mute(on) {
    this.muted = on;
    if (this.master) this.master.gain.setTargetAtTime(on ? 0 : 0.55, this.ctx.currentTime, 0.1);
  }

  /// One sound made by hand: a key of bronze, a bell, grain and hens, a shoot in the mud, an animal close by.
  play(name, freq = 0, level = 1) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    if (name === 'gangsa') for (const [k, level, length] of [[1, 0.16, 1.9], [2.76, 0.05, 0.7], [5.4, 0.02, 0.3]]) { this.tone(freq * k, length, level); this.tone(freq * k + 7, length, level * 0.8); }       // two keys a few beats apart
    if (name === 'bell') for (const [f, l] of [[1244, 0.05], [1251, 0.04], [3320, 0.015]]) this.tone(f, 2.4, l);
    if (name === 'coin') for (const [f, at] of [[1760, 0], [2637, 70]]) setTimeout(() => this.ctx && this.tone(f, 0.32, 0.03, 'triangle'), at);
    if (name === 'dish') for (const [f, l] of [[2093, 0.02], [3140, 0.012]]) this.tone(f, 0.35, l);
    if (name === 'iron') for (const [f, l] of [[523, 0.03], [1187, 0.018], [2210, 0.008]]) this.tone(f, 0.22, l, 'triangle', 0.8);
    if (name === 'breath') this.tone(190, 0.34, 0.006 + 0.012 * freq, 'triangle', 0.55);
    if (name === 'ring') for (const at of [0, 110]) setTimeout(() => this.ctx && this.tone(2794, 0.4, 0.018, 'sine'), at);         // a bicycle's bell
    if (name === 'siren') { this.tone(freq ? 610 : 455, 0.62, 0.05 * level, 'triangle', freq ? 0.98 : 1.02); this.tone(freq ? 1220 : 910, 0.6, 0.012 * level, 'sine'); }          // two notes, one after the other
    if (name === 'horn') for (const at of [0, 190]) setTimeout(() => this.ctx && this.tone(430, 0.12, 0.05, 'square'), at);
    if (name === 'bark') { this.tone(freq * 1.5, 0.15, 0.10 * level, 'sawtooth', 0.42); this.tone(freq * 0.8, 0.13, 0.09 * level, 'square', 0.5); }
    if (name === 'whine') { const f = 760 * (freq || 1); this.tone(f, 0.34, 0.020 * level, 'sine', 1.35); setTimeout(() => this.ctx && this.tone(f * 1.32, 0.42, 0.017 * level, 'sine', 0.62), 260); }
    if (name === 'growl') { for (let i = 0; i < 13; i++) setTimeout(() => this.ctx && this.tone(78 * (freq || 1) + 9 * (i % 3), 0.07, 0.045 * level, 'sawtooth', 0.86), i * 62); this.rush(300, 0.8, 0.03 * level, 0.7); }
    if (name === 'yip') for (const at of [0, 210]) setTimeout(() => this.ctx && this.tone(680 * (freq || 1), 0.09, 0.05 * level, 'sawtooth', 0.7), at);
    if (name === 'howl') { const f = 340 * (freq || 1); this.tone(f, 0.7, 0.032 * level, 'triangle', 1.45); setTimeout(() => this.ctx && this.tone(f * 1.45, 1.5, 0.036 * level, 'triangle', 0.86), 480); }
    if (name === 'pant') for (let i = 0; i < 6; i++) setTimeout(() => this.ctx && this.rush(1500 - 500 * (i % 2), 0.12, 0.020 * level, 0.8), i * 190);
    if (name === 'coo') { const f = 520 * (freq || 1); this.tone(f, 0.26, 0.03 * level, 'triangle', 1.42); }
    if (name === 'chatter') for (let i = 0; i < 7; i++) setTimeout(() => this.ctx && this.tone((880 + 190 * (i % 2)) * (freq || 1), 0.05, 0.030 * level, 'square', 0.72), i * 78);
    if (name === 'screech') { const f = 1450 * (freq || 1); this.tone(f, 0.3, 0.034 * level, 'sawtooth', 1.3); setTimeout(() => this.ctx && this.tone(f * 1.2, 0.34, 0.03 * level, 'sawtooth', 0.6), 230); }
    if (name === 'whistle') for (const at of [0, 260]) setTimeout(() => this.ctx && this.tone(2350, 0.16, 0.022, 'triangle', 1.12), at);
    if (name === 'glass') { this.rush(6200, 0.35, 0.10 * level, 0.6); for (let i = 0; i < 5 + 9 * level; i++) setTimeout(() => this.ctx && this.tone(rand(2600, 6400), 0.16, 0.014 * level, 'triangle', 0.9), rand(0, 520)); }
    if (name === 'crunch') { this.rush(620, 0.28, 0.22 * level, 0.5); this.rush(2400, 0.16, 0.08 * level, 0.7); this.tone(82, 0.22, 0.16 * level, 'sine', 0.5); }
    if (name === 'thud') { this.tone(120, 0.12, 0.10 * level, 'sine', 0.5); this.tone(340, 0.05, 0.03 * level, 'triangle', 0.4); }
    if (name === 'creak') { for (const [at, f, l] of [[0, 210, 0.16], [90, 262, 0.13], [210, 236, 0.2], [400, 300, 0.12]]) setTimeout(() => this.ctx && this.tone(f, l, 0.012 * level, 'sawtooth', 1.22), at); this.rush(420, 0.7, 0.03 * level, 0.6); }          // wood on its hinges
    if (name === 'swing') { this.rush(700, 0.5, 0.035 * level, 0.6); this.tone(980, 0.03, 0.014 * level, 'square', 0.8); }
    if (name === 'latch') { this.tone(150, 0.1, 0.075 * level, 'sine', 0.55); this.tone(1650, 0.028, 0.02 * level, 'square', 0.7); }
    if (name === 'knock') { this.tone(196, 0.075, 0.12 * level, 'sine', 0.62); this.tone(610, 0.03, 0.035 * level, 'triangle', 0.6); }
    if (name === 'drum') this.tone(96, 0.2, 0.085 * level, 'sine', 0.55);
    if (name === 'clap') { this.tone(1150, 0.05, 0.016 * level, 'square', 0.7); this.tone(740, 0.06, 0.014 * level, 'sawtooth', 0.6); }
    if (name === 'applause') for (let i = 0; i < 22; i++) setTimeout(() => this.ctx && this.tone(rand(850, 1700), 0.04, 0.009 * level, i % 2 ? 'square' : 'sawtooth', 0.7), rand(0, 1700));
    if (name === 'shaker') this.tone(5200, 0.03, 0.006 * level, 'square', 0.9);
    if (name === 'click') { this.tone(2350, 0.045, 0.05 * level, 'triangle', 0.8); this.tone(4100, 0.02, 0.02 * level, 'sine', 0.9); }                  // two billiard balls
    if (name === 'pot') { this.tone(190, 0.1, 0.09, 'sine', 0.6); setTimeout(() => this.ctx && this.rush(480, 0.3, 0.05, 0.9), 60); }
    if (name === 'keys') for (const at of [0, 170, 330, 520]) setTimeout(() => this.ctx && this.tone(1480, 0.07, 0.012, 'square'), at);
    if (name === 'note') for (const [f, at] of [[1174.700, 0], [1568, 90], [1174.700, 190]]) setTimeout(() => this.ctx && this.tone(f, 0.5, 0.030, 'sine'), at);                        // the phone: three keys of a gangsa, very small
    if (name === 'sent') { this.tone(620, 0.12, 0.030, 'sine', 1.9); setTimeout(() => this.ctx && this.tone(1240, 0.07, 0.014, 'sine', 1.3), 70); }
    if (name === 'received') { this.tone(880, 0.10, 0.030, 'sine', 0.72); this.tone(1320, 0.06, 0.012, 'triangle'); }
    if (name === 'dial') this.tone(425, 1, 0.022, 'sine');
    if (name === 'buzz') { for (const at of [0, 420]) setTimeout(() => { if (!this.ctx) return; this.tone(92, 0.32, 0.055, 'sawtooth'); for (const [f, t] of [[784, 0], [988, 110], [1175, 220]]) setTimeout(() => this.ctx && this.tone(f, 0.45, 0.030, 'sine'), t); }, at); }
    if (name === 'hang') for (const at of [0, 190]) setTimeout(() => this.ctx && this.tone(425, 0.13, 0.024, 'sine'), at);
    if (name === 'unlock') { this.tone(1568, 0.05, 0.016, 'triangle', 0.9); setTimeout(() => this.ctx && this.tone(2093, 0.07, 0.013, 'triangle'), 55); }
    if (name === 'shutter') { this.rush(3200, 0.05, 0.09, 0.7); setTimeout(() => this.ctx && this.rush(2100, 0.07, 0.07, 0.6), 75); }
    if (name === 'plop') this.tone(210, 0.14, 0.12, 'sine', 2.1);
    if (name === 'cluck') for (let i = 0; i < 6; i++) setTimeout(() => this.ctx && this.tone(520 + (i % 3) * 60, 0.07, 0.035, 'triangle', 0.7), i * 170);
    if (name === 'purr') for (let i = 0; i < 24; i++) setTimeout(() => this.ctx && this.tone(52, 0.06, 0.09, 'triangle'), i * 80);
    if (name === 'meow') { const f = freq || 620, v = level * 0.05; this.tone(f, 0.16, v, 'sawtooth', 1.55); setTimeout(() => this.ctx && this.tone(f * 1.5, 0.42, v * 0.9, 'triangle', 0.62), 120); }
    if (name === 'hiss') this.rush(3800, 0.55, 0.12 * level);
    if (name === 'cloth') this.rush(1300, 0.22, 0.05 * level);
    if (name === 'sniff') for (let i = 0; i < 4; i++) setTimeout(() => this.ctx && this.tone(900, 0.06, 0.012, 'sawtooth', 1.4), i * 210);
  }

  /// A breath of noise: a hiss, a sleeve, sand, leaves, a wave of the hand through water. `freq`: how bright.
  rush(freq, length, level, q = 0.8) {
    const c = this.ctx; if (!c || !this.noise || this.muted) return; const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    src.buffer = this.noise; src.playbackRate.value = 1 + freq / 2500; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(level * 4, t + Math.min(0.05, length * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t, Math.random() * 2); src.stop(t + length + 0.05);
  }

  /// A looping noise, filtered, whose loudness swells and falls slowly (waves, wind).
  hum(freq, level, swell, speed, q = 0.4) {
    const c = this.ctx, src = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain(), lfo = c.createOscillator(), depth = c.createGain();
    src.buffer = this.noise; src.loop = true;
    filter.type = 'lowpass'; filter.frequency.value = freq; filter.Q.value = q;
    gain.gain.value = level; lfo.frequency.value = speed * 0.5; depth.gain.value = swell;
    lfo.connect(depth); depth.connect(gain.gain);
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(); lfo.start();
  }

  crickets() {
    const c = this.ctx, osc = c.createOscillator(), gain = c.createGain(), pulse = c.createOscillator(), depth = c.createGain();
    osc.frequency.value = 4300; gain.gain.value = 0.004; pulse.frequency.value = 26; depth.gain.value = 0.004;
    pulse.connect(depth); depth.connect(gain.gain); osc.connect(gain); gain.connect(this.master);
    osc.start(); pulse.start();
  }

  tone(freq, length, level, type = 'sine', glide = 0) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t); if (glide) o.frequency.exponentialRampToValueAtTime(freq * glide, t + length);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(level, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + length + 0.05);
  }

  /// A sung note: a reed for the throat, two filters for the mouth, and a little of the breath that shakes it. `duet`: a
  /// second one, a third above, for whoever sings along.
  voice(freq, length, level = 1, duet = false) {
    const c = this.ctx; if (!c || this.muted || c.state !== 'running') return; const t = c.currentTime, end = t + Math.max(0.12, length), out = c.createGain(), sum = c.createGain();
    out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.085 * level, t + 0.05); out.gain.setTargetAtTime(0.062 * level, t + 0.08, 0.2); out.gain.setTargetAtTime(0.0001, end - 0.05, 0.035); out.connect(this.master);
    for (const [f, q, g] of [[690, 5, 1], [1180, 7, 0.55], [2600, 9, 0.16]]) { const b = c.createBiquadFilter(), k = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; k.gain.value = g; sum.connect(b); b.connect(k); k.connect(out); }
    const shake = c.createOscillator(), deep = c.createGain(); shake.frequency.value = 5.3; deep.gain.setValueAtTime(0, t); deep.gain.linearRampToValueAtTime(freq * 0.011, t + Math.min(0.5, length)); shake.connect(deep); shake.start(t); shake.stop(end + 0.2);
    for (const [k, g] of duet ? [[1, 1], [1.26, 0.5]] : [[1, 1]]) { const o = c.createOscillator(), v = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(freq * k * 0.965, t); o.frequency.exponentialRampToValueAtTime(freq * k, t + 0.07); deep.connect(o.frequency); v.gain.value = g; o.connect(v); v.connect(sum); o.start(t); o.stop(end + 0.2); }
  }
  /// A chord on a small guitar, string after string.
  strum(freqs, level = 1) { if (!this.ctx || this.muted || this.ctx.state !== 'running') return; freqs.forEach((f, i) => setTimeout(() => this.ctx && (this.tone(f, 0.9, 0.022 * level, 'triangle'), this.tone(f * 2, 0.35, 0.006 * level, 'triangle')), i * 16)); }

  /// Called every frame: starts the occasional sounds (a bird, a scooter, a note, a bell) when they are due.
  step(now) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const fire = (name, from, to, fn) => { if (this.layers.includes(name) && !(this.next[name] > now)) { this.next[name] = now + rand(from, to) * 1000; fn(); } };
    fire('birds', 3, 9, () => { const f = rand(2200, 3600); this.tone(f, 0.12, 0.03, 'sine', 1.3); setTimeout(() => this.ctx && this.tone(f * 1.15, 0.1, 0.025, 'sine', 1.2), 150); });
    fire('scooters', 9, 24, () => { const f = rand(70, 110); this.tone(f, 2.4, 0.03, 'sawtooth', 0.75); });
    fire('music', 1.3, 3.2, () => this.tone(pick(NOTES), 2.2, 0.035, 'triangle'));
    fire('bells', 18, 40, () => { for (const k of [1, 2.76, 5.4]) this.tone(392 * k, 5, 0.03 / k, 'sine'); });
    fire('frogs', 4, 11, () => this.tone(rand(500, 700), 0.09, 0.025, 'square'));
  }
}

// ------------------------------------------------------------------------------ 3D bodies
// Birds as rounded figures for the same renderer as the people, and dogs and cats until their own body is there; hens and
// cocks have theirs from fowlform.js. Bones: 0 body, 1 head,
// 2 to 5 legs, 6 tail, 7 and 8 wings.
export const SOLID_ANIMALS = new Set(['dog', 'cat', 'chicken', 'bird']);
const PLAIN = 6, STILL = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const rgbOf = hex => [0, 1, 2].map(i => (hex.length > 4 ? parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) : parseInt(hex[1 + i], 16) * 17) / 255);
const BLACK = [0.07, 0.05, 0.04], BILL = [0.91, 0.63, 0.17], COMB = [0.75, 0.13, 0.1];

/// The plumage behind each coat, and the meshes that are ready (fowlform.js makes them): none is drawn before it is.
const PLUME = { '#f1ece0': 'white', '#b5652c': 'red', '#4a3a30': 'dark', '#c2581c': 'jago' }, hatched = new Map();
function fowl(coat, fine) {
  const kind = PLUME[coat] || 'red', key = kind + fine; if (!hatched.has(key)) { hatched.set(key, null); hatch(kind, fine).then(mesh => hatched.set(key, mesh)); }
  return hatched.get(key) || null;
}

export function animalShape(kind, coat) {
  const shape = new Shape(), c = rgbOf(coat), shade = c.map(v => v * 0.72), k = kind === 'cat' ? 0.62 : 1;
  const ball = ([x, y, z], rx, ry, rz, bone, colour = c, sides = 10, lats = 6) => shape.ball([x * k, y * k, z * k], rx * k, ry * k, rz * k, bone, colour, PLAIN, sides, lats);
  const tube = (rings, colour = c, sides = 8) => shape.tube(rings.map(([x, y, z, rx, rz, b]) => [x * k, y * k, z * k, rx * k, rz * k, b]), sides, colour, PLAIN);
  if (kind === 'dog' || kind === 'cat') {
    ball([0, 0.42, -0.02], 0.125, 0.132, 0.27, 0, c, 14, 10);
    ball([0, 0.44, 0.16], 0.118, 0.148, 0.13, 0, c, 12, 8);
    tube([[0, 0.46, 0.2, 0.075, 0.085, 1], [0, 0.56, 0.29, 0.06, 0.065, 1], [0, 0.65, 0.335, 0.056, 0.06, 1]]);
    ball([0, 0.665, 0.36], 0.08, 0.078, 0.09, 1, c, 12, 8);
    ball([0, 0.638, 0.45], 0.038, 0.035, 0.072, 1, kind === 'cat' ? c : shade);
    ball([0, 0.648, 0.52], 0.019, 0.015, 0.012, 1, BLACK, 8, 5);
    for (const side of [1, -1]) {
      ball([side * 0.036, 0.69, 0.433], 0.012, 0.012, 0.009, 1, BLACK, 6, 4);
      tube([[side * 0.048, 0.718, 0.336, 0.034, 0.016, 1], [side * 0.074, 0.825, 0.325, 0.004, 0.004, 1]], shade);
    }
    for (const [x, z, bone] of [[0.08, 0.17, 2], [-0.08, 0.17, 3], [0.08, -0.2, 4], [-0.08, -0.2, 5]]) tube([[x, 0.016, z + 0.018, 0.03, 0.04, bone], [x, 0.065, z, 0.023, 0.025, bone], [x, 0.21, z, 0.03, 0.033, bone], [x, 0.41, z, 0.052, 0.07, bone]]);
    tube([[0, 0.46, -0.27, 0.032, 0.032, 6], [0, 0.57, -0.38, 0.025, 0.025, 6], [0, 0.7, -0.39, 0.017, 0.017, 6], [0, 0.775, -0.32, 0.005, 0.005, 6]]);
  } else {
    ball([0, 0, 0], 0.055, 0.05, 0.15, 0, c, 10, 8);
    ball([0, 0.025, 0.16], 0.042, 0.04, 0.045, 1);
    ball([0, 0.02, 0.212], 0.01, 0.01, 0.028, 1, BILL, 6, 4);
    ball([0, 0, -0.17], 0.052, 0.006, 0.078, 6, shade);
    for (const [side, wing] of [[1, 7], [-1, 8]]) {
      ball([side * 0.2, 0.005, -0.01], 0.18, 0.006, 0.066, wing, shade, 12, 4);
      ball([side * 0.385, 0.005, -0.046], 0.09, 0.004, 0.03, wing, BLACK, 10, 3);
    }
  }
  return shape.done();
}

export function animalBones(a, t, seed) {
  const bones = Array(13).fill(STILL), sin = Math.sin, moving = !!a.goal;
  if (a.kind === 'bird') {
    const flap = 0.12 + 0.62 * sin(t * 10 + seed);
    bones[7] = joint([0, 0, 0], 0, 0, flap);
    bones[8] = joint([0, 0, 0], 0, 0, -flap);
  } else if (a.kind === 'chicken') {
    const step = moving && !a.pecks ? 0.62 * sin(a.phase * 2.4) : 0;
    bones[2] = joint([0.038, 0.135, 0], step);
    bones[3] = joint([-0.038, 0.135, 0], -step);
    const peck = (!moving || a.pecks) && (a.pecks || sin(t * 1.3 + seed) > 0.1) ? 1.2 * Math.max(0, sin(t * 8 + seed)) : moving ? 0.14 * sin(a.phase * 4.8) : 0;
    bones[1] = joint([0, 0.24, 0.07], peck);
  } else {
    const k = a.kind === 'cat' ? 0.62 : 1, step = moving ? 0.48 * sin(a.phase * 1.8) : 0;
    [[0.08, 0.17, 1], [-0.08, 0.17, -1], [0.08, -0.2, -1], [-0.08, -0.2, 1]].forEach(([x, z, way], i) => { bones[2 + i] = joint([x * k, 0.4 * k, z * k], step * way); });
    const sniff = !moving && sin(t * 0.45 + seed) > 0.6;
    bones[1] = joint([0, 0.48 * k, 0.22 * k], sniff ? 0.85 : moving ? 0.06 * sin(a.phase * 3.6) : 0.04 * sin(t * 1.2 + seed), sniff ? 0 : 0.3 * sin(t * 0.6 + seed));
    bones[6] = joint([0, 0.46 * k, -0.27 * k], 0, 0.55 * sin(t * (a.kind === 'cat' ? 1.5 : 7) + seed));
  }
  return bones;
}

/// The animals near enough to be seen, posed for this frame as the crew draws bodies.
export function beasts(items, eye, now, ground) {
  const out = [];
  items.forEach(({ a, x, z, y }, i) => {
    const bird = a.kind === 'bird', away = Math.hypot(eye[0] - x, eye[2] - z);
    if (!SOLID_ANIMALS.has(a.kind) || away > (bird ? 220 : 70)) return;
    const floor = ground(x, z), size = bird ? 1.7 : 1, heading = bird ? a.heading + a.phase * 0.002 + Math.PI : a.heading;
    const c = Math.cos(heading) * size, s = Math.sin(heading) * size;
    const root = [-c, 0, -s, 0, 0, size, 0, 0, s, 0, -c, 0, x, y ?? floor, z, 1];
    const data = new Float32Array(13 * 16);
    animalBones(a, now / 1000, i * 1.7).forEach((b, j) => data.set(multiply(root, b), j * 16));
    if (a.kind === 'chicken') { const near = away < 9 && fowl(a.coat, 1), mesh = near || fowl(a.coat, 2); if (mesh) out.push({ id: a.kind + a.coat, data, ground: floor, near: !!near, build: () => mesh }); return; }
    out.push({ id: a.kind + a.coat, data, ground: floor, near: away < 25, build: () => animalShape(a.kind, a.coat) });
  });
  return out;
}

// ------------------------------------------------------------------------------ banana plants and frangipani
const GREEN = [0.29, 0.56, 0.16], DEEP = [0.17, 0.38, 0.13];

/// A long leaf from [x, y, z] going out towards the angle q, rising and then drooping, folded along its rib.
function leaf(shape, [x, y, z], q, length, width, rise, droop, colour) {
  const base = shape.v.length / 13, rows = 9, dx = Math.cos(q), dz = Math.sin(q);
  for (let i = 0; i < rows; i++) {
    const u = i / (rows - 1), out = u * length, h = y + Math.sin(u * 2.2) * rise - u * u * droop, w = width * Math.sin(Math.PI * Math.min(0.96, u * 0.92 + 0.06)) / 2;
    for (const side of [1, 0, -1]) shape.v.push(x + dx * out - dz * w * side, h + (side ? 0.03 : -0.01), z + dz * out + dx * w * side, 0, 0, 0, ...colour.map(c => c * (side ? 1 : 0.72)), PLAIN, 0, 0, 0);
  }
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < 2; j++) { const a = base + i * 3 + j, b = a + 1, c = a + 3, d = c + 1; shape.i.push(a, c, b, b, c, d); }
}

export function plantShape(kind) {
  const shape = new Shape();
  if (kind === 'banana') {
    for (const [ox, oz, h] of [[0, 0, 1.9], [0.42, 0.24, 1.25], [-0.3, 0.34, 0.8]]) {
      shape.tube([[ox, 0, oz, 0.1, 0.1, 0], [ox, h * 0.5, oz, 0.075, 0.075, 0], [ox, h, oz, 0.045, 0.045, 0]], 8, [0.43, 0.54, 0.2], PLAIN);
      for (let i = 0; i < 7; i++) leaf(shape, [ox, h - 0.06, oz], i * 0.9 + ox * 7, h * 0.76, 0.46 * (h / 2.4 + 0.25), 0.55 + 0.28 * (i % 2), 0.72, i % 3 ? GREEN : [0.42, 0.64, 0.18]);
    }
    for (let i = 0; i < 9; i++) shape.ball([0.15 + 0.045 * (i % 3), 1.56 - 0.07 * Math.floor(i / 3), 0.025 * (i % 2)], 0.024, 0.052, 0.024, 0, [0.86, 0.72, 0.14], PLAIN, 6, 4);
  } else {
    const bark = [0.52, 0.48, 0.42];
    shape.tube([[0, 0, 0, 0.13, 0.13, 0], [0, 0.7, 0, 0.1, 0.1, 0]], 9, bark, PLAIN);
    for (const [x, y, z] of [[0.75, 1.75, 0.15], [-0.6, 1.9, 0.45], [-0.15, 2.05, -0.7], [0.2, 2.4, 0.2]]) {
      shape.tube([[0, 0.66, 0, 0.085, 0.085, 0], [x * 0.6, (0.66 + y) / 2 + 0.12, z * 0.6, 0.058, 0.058, 0], [x, y, z, 0.034, 0.034, 0]], 7, bark, PLAIN);
      for (let i = 0; i < 9; i++) leaf(shape, [x, y, z], i * 0.7 + x * 3, 0.52, 0.18, 0.2, 0.22, i % 2 ? DEEP : GREEN);
      for (let f = 0; f < 5; f++) {
        const fx = x + 0.17 * Math.cos(f * 1.26 + y), fy = y + 0.17 + 0.035 * (f % 2), fz = z + 0.17 * Math.sin(f * 1.26 + y);
        for (let p = 0; p < 5; p++) shape.ball([fx + 0.036 * Math.cos(p * 1.2566), fy, fz + 0.036 * Math.sin(p * 1.2566)], 0.033, 0.009, 0.033, 0, [0.98, 0.96, 0.9], PLAIN, 6, 3);
        shape.ball([fx, fy + 0.01, fz], 0.017, 0.01, 0.017, 0, [0.97, 0.75, 0.1], PLAIN, 6, 3);
      }
    }
  }
  return shape.done();
}

/// Where the village's garden plants stand: round the neighbours' homes, on open ground, the same every time.
export function garden(homes, open) {
  const out = [];
  homes.forEach(([hx, hz], h) => {
    for (let i = 0, mine = 0; i < 16 && mine < 4; i++) {
      const q = i * 2.4 + h, r = 6 + (i * 1.7) % 9, x = hx + Math.cos(q) * r, z = hz + Math.sin(q) * r;
      if (open(x, z) && !out.some(p => Math.hypot(p.x - x, p.z - z) < 4)) { out.push({ kind: (i + h) % 2 ? 'banana' : 'frangipani', x, z, turn: q * 3 }); mine++; }
    }
  });
  return out;
}

/// The eight nearest plants, as bodies for the crew to draw.
export function plants(list, eye, ground) {
  return list.map(p => [Math.hypot(eye[0] - p.x, eye[2] - p.z), p]).filter(([d]) => d < 70).sort((a, b) => a[0] - b[0]).slice(0, 8).map(([d, p]) => {
    const floor = ground(p.x, p.z), c = Math.cos(p.turn), s = Math.sin(p.turn);
    return { id: p.kind, data: new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, p.x, floor, p.z, 1]), ground: floor, near: d < 25, build: () => plantShape(p.kind) };
  });
}
