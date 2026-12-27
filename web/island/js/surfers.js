// Island Story: those who surf where a town's waves stand up (`surf` in its scene.json, on a coast that `breaks`). They sit on
// their boards out where the swell rises, let most waves go by, paddle for one that is theirs, get up, run along its face, and
// either step off behind it or lose their feet; then they lie down and paddle back out, under the white water that comes in.
// The waves are the ones that are drawn: `waveAt` tells here what the shaders are told by WAVELIB (renderer.js), to the hand.
// Only near the visitor are they there at all. Nobody in it is anyone real.

const EVERY = 8, CLIMB = 2.9, WAVES = 4;                 // as in WAVELIB
const REACH = 210, LEVEL = 0.05, SHARE = 9;              // metres from the visitor; how high the still water is; the least metres between two who wait
const PADDLE = 1.25, SPRINT = 1.9, TAU = Math.PI * 2;    // metres a second, back out and for a wave
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, fract = v => v - Math.floor(v), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), mix = (a, b, t) => a + (b - a) * t;

function hash(x, y) { let a = fract(x * 0.1031), b = fract(y * 0.1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fract((a + b) * c); }
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = fract(x), v = fract(y), s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
  return mix(mix(hash(i, j), hash(i + 1, j), s), mix(hash(i, j + 1), hash(i + 1, j + 1), s), t);
}

/// Wave `i` (0: the last that rose) at `q` metres along the coast and `time` seconds, on a shore whose waves rise `rise` metres
/// out: { n, off, strong, breaks, broken }.
export function waveAt(i, q, time, rise) {
  const n = Math.floor(time / EVERY) - i, takes = rise / 3.15;
  const s = time - n * EVERY - 3.5 - (noise(q * 0.012 + n * 5.1, n * 1.7) - 0.5) * 5.5 - (noise(q * 0.06, n * 2.3) - 0.5) * 1.4;
  const strong = (0.55 + 0.45 * hash(n, 3)) * (0.30 + 0.70 * soft(0.20, 0.60, noise(q * 0.014 + n * 9.7, n * 0.9))), landed = s - takes;
  let off;
  if (landed < 0) off = rise - s * (4.3 - 1.15 / takes * s);
  else { const t = landed / CLIMB - 1; off = -(2 + 4.6 * strong) * (0.75 + 0.5 * noise(q * 0.09, n * 3.1)) * Math.max(1 - t * t, 0); }
  const breaks = 7 + 11 * strong + Math.max(0, rise - 40) * 0.5;
  return { n, off, strong, breaks, broken: 1 - soft(breaks - 4.5, breaks, off) };
}

/// How high the crest of a wave stands.
export function waveHeight(w, rise) { const up = 1 - soft(w.breaks + 2, rise, w.off); return (0.30 + 0.95 * w.strong) * mix(0.10, 1, up * up) * mix(0.42, 1, soft(0, w.breaks, w.off)) * soft(-0.2, 3, w.off); }

/// The water `off` metres out: { y, wave, ahead }: how high, on which wave if any, and how many metres before its crest.
export function waterAt(off, q, time, rise) {
  let best = { y: 0, wave: null, ahead: 0 };
  for (let i = 0; i < WAVES; i++) {
    const wave = waveAt(i, q, time, rise); if (wave.off > rise || wave.off < 0) continue;
    const ahead = wave.off - off, steep = 1 - soft(wave.breaks - 0.5, wave.breaks + 15, wave.off), wide = ahead < 0 ? mix(2.7, 1.9, steep) : mix(2.4, 0.62, steep), y = waveHeight(wave, rise) * Math.exp(-ahead * ahead / (wide * wide));
    if (y > best.y) best = { y, wave, ahead };
  }
  return best;
}

const WORDS = [
  { what: 'la personne sur la planche', job: 'professeure de surf', does: 'J’attends la troisième de la série. Les deux premières, c’est pour ceux qui s’énervent.', likes: ['surf', 'mer'] },
  { what: 'la personne sur la planche', job: 'cuisinier', does: 'Je surfe avant le service. Les assiettes sentent un peu le sel, personne ne s’est plaint.', likes: ['surf', 'cuisine'] },
  { what: 'la personne sur la planche', job: 'réparatrice de planches', does: 'Je teste mes réparations moi-même. C’est la meilleure garantie, et la moins sèche.', likes: ['surf', 'travail'] },
  { what: 'la personne sur la planche', job: 'photographe', does: 'Aujourd’hui, sans appareil. On regarde mieux quand on n’a rien à montrer.', likes: ['mer', 'surf'] },
];
const PAINTS = ['#2f8f86', '#c9402f', '#e8a21f', '#2e6db0', '#d9632f', '#3f8f5a', '#7a4f86'], KIN = ['surfeur', 'surfeur', 'plage'];

export class Surfers {
  /// `story`: coast, w; `rules`: the town's `surf`, { at: [x, z], n: [by day, in the low sun, in the evening], long }; `folk`: who its strangers are.
  constructor(story, rules, folk, dice = Math.random) {
    Object.assign(this, { story, rules: { long: 120, ...rules }, folk, dice, people: [], last: 0, count: 0, rise: story.coast.breaks });
    const shore = story.coast.shoreline(2), [x, z] = this.rules.at; let near = 0;
    shore.forEach((p, i) => { if (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(shore[near][0] - x, shore[near][1] - z)) near = i; });
    const half = Math.round(this.rules.long / 4); this.shore = shore.slice(Math.max(0, near - half), near + half + 1); this.middle = this.shore.length;       // half of it, in metres
  }

  /// The point `a` metres along the stretch and `off` metres out: { x, z, q, out: the heading out to sea }.
  at(a, off) {
    const u = clamp(a / 2, 0, this.shore.length - 1.001), i = Math.floor(u), t = u - i, p = this.shore[i], r = this.shore[i + 1], nx = mix(p[2], r[2], t), nz = mix(p[3], r[3], t), l = Math.hypot(nx, nz) || 1, x = mix(p[0], r[0], t) + nx / l * off, z = mix(p[1], r[1], t) + nz / l * off, [ox, oz] = this.story.coast.open;
    return { x, z, q: -x * oz + z * ox, out: Math.atan2(nx, -nz) };
  }

  gather(sky, share) {
    const hour = Math.max(0, ['day', 'golden', 'evening'].indexOf(sky)), goal = Math.round(this.rules.n[hour] * share), long = (this.shore.length - 1) * 2;
    if (this.people.length > goal) this.people = this.people.slice(0, goal);
    for (let tries = 0; this.people.length < goal && tries < 40; tries++) {
      const a = 8 + this.dice() * (long - 16); if (this.people.some(p => Math.abs(p.home - a) < SHARE)) continue;
      const seed = Math.floor(this.dice() * 1000), who = this.folk.of(KIN, seed), key = `surf${this.count++}`;
      this.people = this.people.concat({ key, seed, who, a, home: a, off: this.rise * (0.6 + 0.14 * this.dice()), does: 'wait', since: 0, keen: 0.3 + 0.4 * this.dice(), phase: this.dice() * 6, v: 0, up: 0, passed: -1, at: { x: 0, z: 0, heading: 0 }, state: 'astride', duty: true, wet: true, base: WORDS[seed % WORDS.length], paint: PAINTS[seed % PAINTS.length], npc: this.folk.npc(key, who) });
    }
  }

  /// Which way along wave `w` its face stays whole the longest: where it breaks last.
  open_(p, w, clock) {
    const i = Math.floor(clock / EVERY) - w.n, left = side => [6, 14, 24].reduce((sum, d) => { const o = waveAt(i, this.at(p.a + side * d, w.off).q, clock, this.rise); return sum + o.off - o.breaks; }, 0);
    return left(1) > left(-1) ? 1 : -1;
  }

  turn(p, does) { p.does = does; p.since = 0; }

  /// Everyone's place at this moment, as crowd.js wants its passers. `clock`: the seconds the waves go by (renderer, uTime).
  step(dt, now, visitor, clock, sky = 'day', spoken = null, share = 1) {
    const [x, z] = this.rules.at;
    if (!this.rise || this.shore.length < 8 || Math.hypot(visitor[0] - x, visitor[1] - z) > REACH) { if (this.people.length) this.people = []; return this.people; }
    if (now > this.last) { this.last = now + 1500; this.gather(sky, share); }
    const you = { x: visitor[0], z: visitor[1] };
    for (const p of this.people) this.ride(p, dt, clock, p.key === spoken, you, now);
    return this.people;
  }

  ride(p, dt, clock, talked, you, now) {
    p.since += dt; p.phase += dt * (p.does === 'chase' ? 7.5 : p.does === 'back' ? 4.2 : 1);
    let here = this.at(p.a, p.off), water = waterAt(p.off, here.q, clock, this.rise), { wave, ahead } = water, face = here.out, lie = 0, up = 0, lean = 0, dip = 0;
    if (p.does === 'wait') {                             // astride, looking out; one drifts back to one's place
      p.off += clamp(this.rise * 0.66 - p.off, -0.3 * dt, 0.3 * dt); p.a += clamp(p.home - p.a, -0.3 * dt, 0.3 * dt);
      face = talked ? Math.atan2(you.x - here.x, -(you.z - here.z)) : here.out + 0.5 * Math.sin(now / 5200 + p.seed);
      if (!talked && p.since > 3 && this.people.every(o => o === p || o.does === 'wait' || o.does === 'back' || Math.abs(o.a - p.a) > 14)) {
        for (let i = 0; i < 3; i++) { const w = waveAt(i, here.q, clock, this.rise); if (w.n === p.passed || w.off < p.off || w.off > p.off + 7) continue; p.passed = w.n; if (w.strong > 0.42 && hash(w.n, p.seed) < p.keen) { p.wave = w.n; this.turn(p, 'chase'); break; } }
      }
    } else if (p.does === 'chase' || p.does === 'up') {
      const i = Math.floor(clock / EVERY) - p.wave, w = i >= 0 && i < WAVES ? waveAt(i, here.q, clock, this.rise) : null;
      if (!w || w.off < Math.max(4, w.breaks - 6)) { this.turn(p, 'fall'); p.fell = true; }
      else if (p.does === 'chase') {                     // lying down, towards the shore, until the wave lifts one and it goes by itself
        lie = 1; face = here.out + Math.PI; p.off -= Math.min(SPRINT, 1 + p.since * 0.6) * dt; if (w.off < p.off + 0.9) { p.off = w.off - 0.9; if (w.off < w.breaks + 14 || p.since > 6) { this.turn(p, 'up'); p.way = this.open_(p, w, clock); if (p.a < 24) p.way = 1; if (p.a > this.shore.length * 2 - 26) p.way = -1; p.v = 2; } }
      } else {                                           // up: along the face, up it and down again, a little before where it breaks
        const swing = Math.sin(p.since * 1.55 + p.seed), top = 1.15 - 0.62 * swing; p.v += (4.6 + 1.5 * swing - p.v) * Math.min(1, dt * 2); p.a += p.way * p.v * dt; p.off += (w.off - top - p.off) * Math.min(1, dt * 5);
        up = soft(0, 0.7, p.since); lie = 1 - up; lean = -0.34 * Math.cos(p.since * 1.55 + p.seed) * p.way; face = here.out + Math.PI - p.way * (1.18 - 0.35 * swing);
        const end = p.a < 6 || p.a > (this.shore.length - 1) * 2 - 6;
        const steps = hash(w.n, p.seed + 2) < 0.6;       // off behind it in time, or too late
        if (end || p.since > 6 + 4 * p.keen || w.broken > (steps ? 0.3 : 0.75)) { p.fell = !end && !steps; this.turn(p, 'fall'); }
      }
    } else if (p.does === 'fall') {                      // in the water beside the board, and back onto it
      face = here.out + 0.4; if (p.since > (p.fell ? 4.2 : 1.6)) this.turn(p, 'back');
    } else {                                             // lying down, out to sea again: under what comes in, not over it
      lie = 1; const under = wave && wave.broken > 0.3 && Math.abs(ahead) < 2.6; dip = under ? 0.45 : 0; p.off += PADDLE * dt * (under ? 0.4 : 1); p.a += clamp(p.home - p.a, -0.5 * dt, 0.5 * dt);
      if (p.off > this.rise * 0.64) this.turn(p, 'wait');
    }
    if (p.does !== 'up' && p.does !== 'chase') for (const o of this.people) if (o !== p && Math.abs(o.a - p.a) < 4 && Math.abs(o.off - p.off) < 4) p.a += (p.a - o.a || p.seed - o.seed || 1) > 0 ? 0.9 * dt : -0.9 * dt;      // nobody lies on somebody else's board
    here = this.at(p.a, p.off); water = waterAt(p.off, here.q, clock, this.rise);
    const slope = (waterAt(p.off + 0.5, here.q, clock, this.rise).y - waterAt(p.off - 0.5, here.q, clock, this.rise).y), nose = Math.cos(wrap((p.h ?? face) - here.out));          // how the water tips the board along itself
    p.dip = (p.dip || 0) + (dip - (p.dip || 0)) * Math.min(1, dt * 4); p.tip = (p.tip || 0) + (clamp(-Math.atan(slope) * nose, -0.7, 0.7) - (p.tip || 0)) * Math.min(1, dt * 7);
    const y = LEVEL + water.y * 0.94 - p.dip, swimming = p.does === 'fall' && p.fell, h = p.h = p.h === undefined ? face : p.h + clamp(wrap(face - p.h), -3.2 * dt, 3.2 * dt);
    p.at.x = here.x; p.at.z = here.z; p.at.heading = h;
    p.lean = (p.lean || 0) + (lean - (p.lean || 0)) * Math.min(1, dt * 5);
    const near = Math.hypot(here.x - you.x, here.z - you.z), off_ = swimming ? 1.1 : 0;
    p.board = { x: here.x + Math.cos(h) * off_, y: y + 0.03, z: here.z + Math.sin(h) * off_, yaw: h + Math.PI, roll: swimming ? 0.2 * Math.sin(now / 700 + p.seed) : p.lean * 0.8, pitch: p.tip, accent: p.paint };
    const more = p.more = { gaze: talked || near < 6 && p.does === 'wait' ? you : null, smile: p.does === 'up' ? 0.7 : 0.3, hold: null, sits: null, seat: null };
    if (swimming) { p.state = 'swim'; p.pace = 0; more.tilt = { pitch: 0, roll: 0, y: y - 1.36 }; }
    else if (p.does === 'up' && up > 0.35) { p.state = 'surf'; p.pace = p.v; p.at.heading = h + p.way * 1.25; more.tilt = { pitch: p.way * p.lean * 0.9, roll: 0, y: y + 0.07 }; more.gaze = { x: here.x + Math.sin(h) * 9, z: here.z - Math.cos(h) * 9 }; }       // side on, looking where the board goes
    else if (lie > 0) { const pitch = 1.42, back = 0.82 * Math.sin(pitch); p.state = 'swim'; p.pace = 2; p.at.x -= Math.sin(h) * back; p.at.z += Math.cos(h) * back; more.tilt = { pitch: pitch - p.tip, roll: 0, y: y + 0.10 - back * Math.sin(p.tip) }; }
    else { p.state = 'astride'; p.pace = 1; more.tilt = { pitch: p.tip * 0.5, roll: 0, y: y - 0.74 }; }
    p.seen = now;
  }

  /// The boards, for the stage.
  props(eye) { return this.people.filter(p => p.board).map(p => ({ name: Math.hypot(p.board.x - eye[0], p.board.z - eye[2]) < 40 ? 'surfboard' : 'surfboard_far', ...p.board })); }
}

/// What is wrong with a town's `surf`, as sentences.
export function checkSurf(spec, coast) {
  if (!spec) return [];
  const n = v => typeof v === 'number' && Number.isFinite(v), ok = coast?.breaks && spec.at?.length === 2 && spec.at.every(n) && spec.n?.length === 3 && spec.n.every(v => Number.isInteger(v) && v >= 0 && v <= 12) && (spec.long === undefined || spec.long >= 40 && spec.long <= 300);
  return ok ? [] : ['scene: those who surf are somewhere on a coast whose waves break: a point, how many by day, in the low sun and in the evening, how many metres of shore'];
}
