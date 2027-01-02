// Island Story: what people feel, and how it shows. A feeling is a number from 0 to 1 (anger, fear, tenderness…); each one
// pulls on the same few muscles of the face, brings blood to the skin or water to the eyes, and tilts the body a little.
// It comes quickly and goes slowly, and nobody's face at rest is the same. Where one looks is here too: eyes that go to a
// face, from one eye to the other to the mouth, look away while thinking, and are never quite still.
//
// Heart: one person's, kept by the crew (characters.js) who draws it. Feelings: what the game knows of what they feel
// (manners, bonds, a quarrel, hunger, heat, a drink), told to the crew with each actor as `feel`.

import { own } from './counterpart.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/// The face: furrow (brows down and together), inner (their inner ends up), raise (the whole brow up), lids (-1 shut tight,
/// 1 wide), down (the corners of the mouth), smile, open (the mouth), press (the lips), sneer (nose and upper lip); the
/// skin: flush (-1 pale, 1 red), wet (tears), sweat; pupil (-1 a pinhead, 1 wide). The body: lean, nod (the head down),
/// cock (to one side), bend (the elbows), wide (the arms away from it), puff (the breath).
export const MUSCLES = ['furrow', 'inner', 'raise', 'lids', 'down', 'smile', 'open', 'press', 'sneer', 'flush', 'wet', 'sweat', 'pupil', 'lean', 'nod', 'cock', 'bend', 'wide', 'puff'];
const M = Object.fromEntries(MUSCLES.map((k, i) => [k, i])), SIGNED = new Set(['lids', 'flush', 'pupil', 'lean', 'nod', 'cock', 'bend', 'wide']);

/// What each feeling does at its strongest. `up`, `off`: how fast it comes and goes, a second.
export const FEELS = {
  joy: { smile: 1, raise: 0.18, lids: -0.06, flush: 0.08, nod: -0.05, lean: -0.02, wide: 0.02, up: 5, off: 0.8 },
  tender: { smile: 0.5, inner: 0.4, lids: -0.18, flush: 0.35, pupil: 0.5, cock: 0.12, nod: 0.03, up: 2.6, off: 0.5 },
  anger: { furrow: 1, lids: -0.12, down: 0.4, press: 0.85, sneer: 0.35, flush: 0.4, pupil: -0.3, lean: 0.05, nod: 0.04, bend: 0.3, wide: 0.07, puff: 0.7, up: 5, off: 0.45 },
  fear: { inner: 0.95, raise: 0.55, lids: 1, open: 0.35, down: 0.2, flush: -0.8, sweat: 0.45, pupil: 0.7, lean: -0.07, nod: 0.03, bend: 0.4, wide: -0.02, puff: 1, up: 9, off: 0.5 },
  sad: { inner: 1, lids: -0.42, down: 1, press: 0.25, wet: 0.55, flush: 0.15, nod: 0.2, lean: 0.05, wide: -0.02, up: 2.2, off: 0.3 },
  surprise: { raise: 1, lids: 0.85, open: 0.75, pupil: 0.3, nod: -0.05, lean: -0.03, up: 16, off: 2.2 },
  disgust: { furrow: 0.5, sneer: 1, lids: -0.4, down: 0.5, press: 0.3, nod: -0.05, lean: -0.05, cock: -0.06, up: 6, off: 0.9 },
  pain: { furrow: 0.9, inner: 0.45, lids: -0.75, open: 0.35, sneer: 0.6, down: 0.45, wet: 0.2, flush: 0.3, lean: 0.12, nod: 0.12, bend: 0.3, puff: 0.6, up: 16, off: 0.8 },
  tired: { lids: -0.55, inner: 0.2, down: 0.28, nod: 0.12, lean: 0.06, puff: 0.2, up: 0.8, off: 0.5 },
  shy: { smile: 0.42, inner: 0.3, lids: -0.2, flush: 0.7, press: 0.2, nod: 0.12, cock: 0.09, up: 4, off: 0.4 },
  awe: { raise: 0.5, inner: 0.25, lids: 0.45, open: 0.28, smile: 0.25, pupil: 0.3, nod: -0.06, up: 2, off: 0.5 },
  doubt: { furrow: 0.42, press: 0.35, lids: -0.28, down: 0.12, cock: 0.08, up: 4, off: 1 },
  effort: { furrow: 0.75, lids: -0.5, press: 0.9, flush: 0.5, sweat: 0.75, puff: 0.6, up: 3, off: 0.4 },
  heat: { lids: -0.3, furrow: 0.18, flush: 0.3, sweat: 0.8, nod: 0.03, up: 0.4, off: 0.12 },
  drunk: { lids: -0.5, inner: 0.25, smile: 0.25, flush: 0.6, wet: 0.2, nod: 0.05, up: 0.6, off: 0.3 },
  calm: { lids: -0.3, smile: 0.12, puff: 0, up: 1.5, off: 0.8 },
  steel: { furrow: 0.34, lids: -0.52, press: 0.06, smile: 0.06, nod: -0.05, up: 1.5, off: 0.8 },       // the four one plays, when nothing in particular is going on: they have seen worse
  yawn: { open: 1, lids: -1.1, raise: 0.35, wet: 0.2, nod: -0.05, puff: 0.9, up: 4, off: 3 },
  sigh: { open: 0.22, inner: 0.4, lids: -0.5, down: 0.3, puff: 1, up: 5, off: 2 },
  prayer: { lids: -1.6, nod: 0.04, up: 2, off: 2.5 },
  love: { smile: 0.62, inner: 0.3, raise: 0.12, lids: -0.1, flush: 0.85, pupil: 1, cock: 0.1, nod: 0.02, puff: 0.35, up: 1.2, off: 0.5 },
  high: { pupil: 1, lids: 0.5, smile: 0.4, press: 0.7, flush: 0.35, sweat: 0.75, puff: 0.6, bend: 0.12, up: 0.5, off: 0.3 },
  faint: { flush: -0.55, sweat: 0.7, lids: -0.6, inner: 0.5, down: 0.3, open: 0.12, nod: 0.16, lean: 0.07, puff: 0.7, up: 0.8, off: 0.4 },
};
export const NAMES = Object.keys(FEELS);
const PULL = NAMES.map(n => Float32Array.from(MUSCLES, k => FEELS[n][k] || 0)), UP = NAMES.map(n => FEELS[n].up), OFF = NAMES.map(n => FEELS[n].off);

/// What somebody does says something of what they feel, whoever they are.
export const DOING = {
  argue: { anger: 0.7 }, plead: { fear: 0.8, sad: 0.2 }, startle: { surprise: 1, fear: 0.3 }, laugh: { joy: 1 }, cheer: { joy: 1 }, clap: { joy: 0.75 }, wave: { joy: 0.6 }, dance: { joy: 0.6 }, sing: { joy: 0.45, tender: 0.35 },
  offer: { prayer: 0.8, calm: 0.6 }, guard: { anger: 0.6 }, jab: { anger: 1 }, cross: { anger: 1 }, shove: { anger: 0.95 }, shield: { fear: 0.45, effort: 0.4 }, reel: { pain: 1, surprise: 0.35 }, sore: { pain: 0.75 }, heave: { effort: 0.8 },
  yawn: { yawn: 1, tired: 0.5 }, sigh: { sigh: 1, tired: 0.3 }, mop: { heat: 0.8 }, fan: { heat: 0.7 }, rub: { doubt: 0.4 }, throat: { tired: 0.35, doubt: 0.2 }, halt: { anger: 0.3, doubt: 0.35 }, waveoff: { anger: 0.4, disgust: 0.3 },
  stretch: { effort: 0.25, calm: 0.5 }, sit: { calm: 0.35 }, browse: { doubt: 0.35 }, type: { doubt: 0.45 }, photo: { joy: 0.3 }, angle: { calm: 0.5 }, surf: { joy: 0.6, effort: 0.3 }, run: { effort: 0.35 }, climb: { effort: 0.6 },
};
/// What one did to somebody, as they feel it: strongest at once, half as strong after `half` seconds.
export const AFTER = {
  greet: { joy: 0.55 }, chat: { joy: 0.25 }, interest: { joy: 0.4 }, intro: { joy: 0.5 }, origin: { joy: 0.4 }, thanks: { joy: 0.5, tender: 0.2 }, compliment: { shy: 0.6, joy: 0.45 }, buy: { joy: 0.45 }, tip: { joy: 0.85 }, gift: { joy: 0.6, tender: 0.7 },
  aid: { tender: 0.7, joy: 0.5 }, quest: { joy: 0.85, tender: 0.4 }, sorry: { tender: 0.4 }, tipsy: { disgust: 0.4, doubt: 0.4 }, bump: { anger: 0.3, surprise: 0.5 }, flirt: { shy: 0.55, doubt: 0.25 }, charm: { shy: 0.75, tender: 0.8 }, insist: { anger: 0.55, disgust: 0.5 },
  dance: { joy: 0.8 }, shove: { anger: 0.85, surprise: 0.4 }, strike: { pain: 0.8, fear: 0.6 }, insult: { anger: 0.95 }, rude: { anger: 0.7, sad: 0.5 }, fast: { anger: 0.5, fear: 0.4 }, sing: { joy: 0.55 }, mediate: { tender: 0.5, joy: 0.3 }, cheer: { joy: 0.7 },
};
const HALF = 9, LAST = 60;                                // seconds
/// A passing mood of manners.js, on the face.
export const MOODS = { cross: { anger: 0.7 }, upset: { anger: 0.3, doubt: 0.5 }, afraid: { fear: 0.75 }, moved: { tender: 0.85 }, glad: { joy: 0.6 } };

/// `more` added to `into`: of two of the same feeling the stronger one counts, not both. `by`: how much of it.
export function blend(into, more, by = 1) { if (more && by > 0) for (const k in more) { const v = more[k] * by; if (v > (into[k] || 0)) into[k] = v; } return into; }

/// Somebody's face at rest: some look amused, some stern, some a little sad.
export const STEEL = { komang: { steel: 0.95 }, dian: { steel: 0.7, joy: 0.14 }, lea: { steel: 0.6, doubt: 0.12 }, jake: { steel: 0.6, joy: 0.16 } };      // the four one plays
export function rest(id) {
  if (STEEL[id]) return STEEL[id];
  const a = own(id, 41), b = own(id, 42);
  return a < 0.34 ? { joy: 0.1 + 0.16 * b } : a < 0.52 ? { calm: 0.4 + 0.3 * b } : a < 0.66 ? { doubt: 0.12 + 0.2 * b } : a < 0.78 ? { sad: 0.06 + 0.1 * b } : a < 0.88 ? { tired: 0.12 + 0.2 * b } : { joy: 0.05 };
}

const EYE = 0.42, HIGH = 0.26;                           // how far an eye turns in its lids, as it shows on the ball: across, up and down
/// Where a pair of eyes looks. `to`: [across, up] in the head's own measure and how far away, or null for nobody.
export class Sight {
  constructor(seed) { this.seed = seed; this.at = [0, 0]; this.want = [0, 0]; this.next = 0; this.spot = 0; this.aside = false; this.far = 9; this.n = 0; }
  dice() { const v = Math.sin(this.seed * 311.7 + ++this.n * 74.7) * 43758.5453; return v - Math.floor(v); }

  /// `talk`: it is their turn to speak (one looks away more); `shy`: 0 to 1; `down`: 1 when they look at their own hands.
  step(to, t, dt, { talk = false, shy = 0, loose = 0, lids = 0 } = {}) {
    if (t >= this.next || t < this.next - 9) {
      const away = to ? 0.10 + (talk ? 0.22 : 0) + 0.4 * shy : 1; this.aside = this.dice() < away;
      if (this.aside) { this.want = to ? [(this.dice() - 0.5) * 0.5, shy > 0.3 ? -0.2 : (this.dice() - 0.45) * 0.26] : [(this.dice() - 0.5) * 0.62, (this.dice() - 0.6) * 0.2]; this.next = t + (to ? 0.35 + 0.9 * this.dice() : 0.9 + 2.6 * this.dice()); }
      else { this.spot = (this.spot + 1 + Math.floor(this.dice() * 2)) % 3; this.next = t + 0.35 + 1.3 * this.dice(); }
    }
    let x = this.want[0], y = this.want[1];
    if (to && !this.aside) { const face = Math.min(0.06, 0.032 / Math.max(0.45, to[2])); x = to[0] + (this.spot === 2 ? 0 : (this.spot ? 1 : -1) * face); y = to[1] - (this.spot === 2 ? face * 1.9 : 0); }
    if (loose) { x += loose * 0.16 * Math.sin(t * 0.7 + this.seed * 9); y += loose * 0.08 * Math.sin(t * 0.53); }      // eyes that no longer hold on to anything
    x = clamp(x, -EYE, EYE); y = clamp(y, -HIGH, HIGH * clamp(1 + lids * 1.1, 0.1, 1));      // under a lowered lid one does not look up
    const k = 1 - Math.exp(-dt * (loose > 0.4 ? 9 : 34)); this.at[0] += (x - this.at[0]) * k; this.at[1] += (y - this.at[1]) * k;      // an eye jumps, it does not slide
    this.far += ((to && !this.aside ? to[2] : 6) - this.far) * Math.min(1, dt * 6);
    return this.at;
  }
}

export class Heart {
  constructor(id) { this.v = new Float32Array(NAMES.length); this.rest = rest(id); this.seed = own(id, 43); this.sight = new Sight(own(id, 44)); this.face = new Float32Array(MUSCLES.length); this.begun = false; }

  get(name) { return this.face[M[name]]; }
  of(feeling) { return this.v[NAMES.indexOf(feeling)]; }
  /// `felt`: { joy: 0.4… } as things stand; dt: seconds since the last time. Leaves `face`, one number for each muscle.
  step(felt, dt, t = 0) {
    const f = this.face; f.fill(0); let strong = 0;
    for (let i = 0; i < NAMES.length; i++) {
      const to = clamp(felt[NAMES[i]] || 0, 0, 1), was = this.v[i];
      this.v[i] = this.begun ? was + (to - was) * (1 - Math.exp(-dt * (to > was ? UP[i] : OFF[i]))) : to;
      strong = Math.max(strong, this.v[i]);
    }
    this.begun = true;
    for (let i = 0; i < NAMES.length; i++) { const v = this.v[i]; if (v > 0.004) for (let k = 0; k < MUSCLES.length; k++) f[k] += PULL[i][k] * v; }
    for (const k in this.rest) { const pull = PULL[NAMES.indexOf(k)], v = this.rest[k] * (1 - strong); if (v > 0.004) for (let j = 0; j < MUSCLES.length; j++) f[j] += pull[j] * v; }      // what the face goes back to
    f[M.raise] += 0.07 * Math.max(0, Math.sin(t * 0.61 + this.seed * 40) - 0.55); f[M.press] += 0.25 * Math.max(0, Math.sin(t * 0.37 + this.seed * 90) - 0.8);      // a face is never quite still
    // what pulls one way holds back what pulls the other
    f[M.smile] = Math.max(0, f[M.smile] - 0.8 * Math.max(f[M.down], f[M.furrow] * 0.7)); f[M.down] *= 1 - 0.7 * clamp(f[M.smile], 0, 1);
    for (let k = 0; k < MUSCLES.length; k++) f[k] = clamp(f[k], SIGNED.has(MUSCLES[k]) ? -1.4 : 0, 1);
    return f;
  }
}

/// What an actor of the crew feels at this moment, from what they do and what has been said of them (`feel`).
export function read(a, into = {}) {
  blend(into, DOING[a.state]); if (a.gear || a.gym) blend(into, { effort: 0.55 }); if (a.hail) blend(into, { joy: 0.6 }, a.hail);
  if (a.smile > 0.3) blend(into, { joy: a.smile * 0.85 });
  if (a.breath?.deep > 0.15) blend(into, { effort: 0.5 * a.breath.deep });
  return blend(into, a.feel);
}

export class Feelings {
  constructor(story) { this.story = story; this.scenes = []; }
  reset() { this.scenes = []; }

  /// Something happens at (x, z) that whoever sees it feels something about: `feel`, up to `r` metres away, for `long` seconds.
  scene(feel, x, z, r = 9, long = 5, but = null) { this.scenes.push({ feel, x, z, r, long, but, from: this.story.now / 1000 }); if (this.scenes.length > 12) this.scenes.shift(); }

  /// What one's own body and the moment make one feel.
  mine() {
    const st = this.story, s = st.body?.s, feel = {}, b = st.drunk?.b || 0, heat = st.body?.heat || 0;
    if (b > 8) blend(feel, { drunk: clamp((b - 8) / 60, 0, 1) });
    if (heat > 0.6) blend(feel, { heat: clamp((heat - 0.6) * 1.2 + (s ? clamp((55 - s.water) / 90, 0, 0.5) : 0), 0, 1) });
    if (s) {
      if (s.tired > 55) blend(feel, { tired: clamp((s.tired - 55) / 40, 0, 1) });
      if (s.food < 22 || s.water < 20) blend(feel, { sad: 0.25, tired: 0.4 });
      if (s.health < 45) blend(feel, { pain: clamp((45 - s.health) / 60, 0, 0.6) });
    }
    if (st.accident?.hurt) blend(feel, { pain: 0.8 }); st.states?.mine(feel);
    const met = st.talking; if (met && met.x !== undefined) blend(feel, { joy: 0.28 });
    return feel;
  }

  /// `actors`: all the crew is about to draw, the visitor first. Each gets `feel`, what is known of what they feel.
  tell(actors) {
    const st = this.story, t = st.now / 1000, you = st.s, bonds = st.bonds, clock = bonds?.clock() || 0; this.scenes = this.scenes.filter(e => t - e.from < e.long);
    for (const a of actors) {
      const dx = a.x - you.x, dz = a.z - you.z, d = Math.hypot(dx, dz); if (d > 32) continue;
      const feel = a.feel ? { ...a.feel } : {};
      if (!a.npc) { blend(feel, this.mine()); a.feel = feel; continue; }
      const live = a.npc.life || null, id = live?.id || String(a.npc.id).replace(/^extra/, 'e').replace(/[^a-z0-9.]/g, ''), did = bonds?.deeds.get(id);
      if (did && clock - did[1] < LAST) blend(feel, AFTER[did[0]], Math.pow(0.5, (clock - did[1]) / HALF));
      blend(feel, st.inner?.shown(id, d)); if (d < 7) { const k = st.states?.fondness(id); if (k) blend(feel, { love: k * (1.25 - d / 7) }); }
      if (d < 9) { const m = st.manners?.minds.get(a.npc.id); if (m?.mood && t < m.till) blend(feel, MOODS[m.mood]); }
      if (d < 8 && bonds) { const r = bonds.regard(id); if (r > 26) blend(feel, { joy: 0.35, tender: Math.min(0.5, (r - 26) / 120) }); else if (r < -25) blend(feel, { doubt: 0.5, anger: Math.min(0.45, -r / 160) }); }
      for (const e of this.scenes) { const q = Math.hypot(a.x - e.x, a.z - e.z); if (q < e.r && e.but !== a.npc.id) blend(feel, e.feel, (1 - q / e.r * 0.5) * (1 - (t - e.from) / e.long)); }
      a.feel = feel;
    }
  }
}
