// Island Story: the animals and the sound of each town. The animals are small vector sprites that wander near
// where they were put: they never stand in the visitor's way (they are not obstacles and step aside), never cross
// a wall or the sea (fish excepted), and never touch an errand. The sound is made on the spot with the Web Audio
// API (noise, tones, bells): no file is downloaded.

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = list => list[Math.floor(Math.random() * list.length)];

export const KINDS = ['dog', 'cat', 'chicken', 'bird', 'monkey', 'fish', 'dragonfly'];
const SPEED = { dog: 1.0, cat: 0.7, chicken: 0.5, monkey: 0.9, fish: 0.5 };
const COATS = { dog: ['#c9a26b', '#2a2623', '#e6dccb', '#8a5a34'], cat: ['#d9a15b', '#3a3836', '#cfc8bd'], monkey: ['#8d8271', '#7d7466'], chicken: ['#f1ece0', '#b5652c', '#4a3a30'], fish: ['#c7e0e4', '#f2b36b', '#9fc0c8'] };
const GROUND = ['dog', 'cat', 'chicken', 'monkey'];

// ------------------------------------------------------------------------------------------------ the animals

export class Fauna {
  /// `story` answers open(x, z) (land with room around it), land(x, z), w.solid, w.sea and w.ground.
  constructor(story, spec) {
    this.story = story;
    this.list = [];
    for (const group of spec || []) for (let i = 0; i < group.n; i++) {
      const a = this.spawn(group);
      if (a) this.list.push(a);
    }
  }

  /// A place for one animal of `group`: on open ground within its range (or in the water, for fish), or nothing.
  spawn({ kind, at, r }) {
    const s = this.story;
    for (let tries = 0; tries < 60; tries++) {
      const x = at[0] + rand(-r, r), z = at[1] + rand(-r, r);
      const shore = () => [[25, 0], [-25, 0], [0, 25], [0, -25]].some(([dx, dz]) => !s.w.sea(x + dx, z + dz));       // fish keep to the rocks and the shore
      const ok = kind === 'fish' ? s.w.sea(x, z) && shore() : kind === 'bird' || kind === 'dragonfly' ? true : s.open(x, z);
      if (ok) return { kind, x, z, home: at, r, heading: rand(0, TAU), phase: rand(0, TAU), wait: rand(0, 3), goal: null, coat: pick(COATS[kind] || ['#555']), alt: kind === 'bird' ? rand(7, 18) : kind === 'dragonfly' ? rand(0.6, 1.8) : 0, fled: 0 };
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
      const near = Math.hypot(a.x - s.s.x, a.z - s.s.z);
      if (near > 160 && a.kind !== 'bird') continue;                       // far away: asleep
      a.phase += dt * (a.kind === 'bird' ? 9 : a.kind === 'dragonfly' ? 40 : 5);
      if (a.kind === 'bird') { a.heading += dt * 0.35; a.x = a.home[0] + Math.cos(a.heading + a.phase * 0.002) * a.r; a.z = a.home[1] + Math.sin(a.heading) * a.r * 0.7; continue; }
      if (a.kind === 'dragonfly') { a.x = a.home[0] + Math.sin(t * 0.7 + a.phase * 0.01) * a.r + Math.sin(t * 3.1 + a.heading) * 1.2; a.z = a.home[1] + Math.cos(t * 0.5 + a.heading) * a.r; busy = busy || near < 25; continue; }
      if (a.kind === 'fish') { this.swim(a, dt); continue; }
      busy = this.walk(a, dt, near) || busy;
    }
    return busy;
  }

  /// A ground animal: rests, picks a spot near home, walks there, steps aside from the visitor.
  walk(a, dt, near) {
    const s = this.story;
    if (near < 1.8 && !a.fled) { a.fled = 1.2; a.goal = null; a.heading = Math.atan2(a.x - s.s.x, -(a.z - s.s.z)); }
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

  /// Items to draw this frame: world position, height above the ground and the animal itself.
  items() {
    const s = this.story;
    return this.list.map(a => ({ a, x: a.x, z: a.z, y: s.w.ground(a.x, a.z) + a.alt }));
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
  monkey(ctx, a, f) {                                       // a macaque sitting up, its tail curled
    ctx.strokeStyle = a.coat; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(-0.14, -0.1); ctx.bezierCurveTo(-0.5, -0.05, -0.4, -0.5, -0.22, -0.42); ctx.stroke();
    ell(ctx, 0, -0.3, 0.16, 0.22, a.coat); ell(ctx, 0.02, -0.62, 0.11, 0.1, a.coat); ell(ctx, 0.06, -0.6, 0.07, 0.06, '#d9bfa0');
    ell(ctx, 0.08, -0.63, 0.014, 0.014, '#1c1311'); ell(ctx, -0.08, -0.62, 0.04, 0.04, a.coat);
    ctx.strokeStyle = a.coat; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(0.08, -0.42); ctx.lineTo(0.2, -0.22 + (f.moving ? Math.sin(a.phase) * 0.03 : 0)); ctx.stroke();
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
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u * dir, u);
  if (GROUND.includes(a.kind)) { ctx.fillStyle = 'rgba(0, 24, 28, 0.25)'; ctx.beginPath(); ctx.ellipse(0, 0, a.kind === 'dog' ? 0.4 : 0.2, 0.05, 0, 0, TAU); ctx.fill(); }
  SPRITES[a.kind](ctx, a, { moving });
  ctx.restore();
}

// ------------------------------------------------------------------------------------------------ the sound

const NOTES = [293.7, 329.6, 392, 440, 523.3, 587.3];                 // a slendro-like scale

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
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    const rate = this.ctx.sampleRate, buffer = this.ctx.createBuffer(1, rate * 3, rate), data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; data[i] = last * 3.5; }          // brown noise
    this.noise = buffer;
    if (this.layers.includes('surf')) this.hum(500, 0.09, 0.11, 0.2);
    if (this.layers.includes('wind')) this.hum(900, 0.07, 0.06, 0.35, 0.7);
    if (this.layers.includes('crickets')) this.crickets();
  }

  mute(on) {
    this.muted = on;
    if (this.master) this.master.gain.setTargetAtTime(on ? 0 : 0.55, this.ctx.currentTime, 0.1);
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
