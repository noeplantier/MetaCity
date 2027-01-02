// Island Story: what drinking does, and why one should not drive after it.
//
// `b` goes from 0 to 100 with each drink and falls with time, sooner after water or a meal. The first half has no page
// in it: a smooth noise, what it does to the hands on a handlebar, a skid and a fall. The second half, `Drunk`, is the
// visitor: the drinks, the walk, the eyes, what others see. Nothing here flashes; every movement stays under one a second.
// Everything done to the picture and to the words goes away with « Réduire les effets ».

import { lasts } from './impact.js';
import { fallen } from './falls.js';

export const RATE = 6, EASE = 3;                                      // points lost each minute; so many times faster after water or food
export const WARN = 50, SICK = 80, REFUSE = 75, LAG = 0.2, EXTRA = 0.4;
export const CARE = 180000, HURT = 60, DOUBT = 0.35;
const CALM_KEY = 'mc-story-calm';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const soft = t => t * t * (3 - 2 * t);
const part = b => clamp((b || 0) / 100, 0, 1);

/// A number from 0 to 1 that depends on `n` alone: the same ride skids at the same places.
export const chance = n => { let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/// Perlin's noise along a line, from -1 to 1: smooth, zero at whole numbers.
export function perlin(x) {
  const i = Math.floor(x), f = x - i, slope = n => chance(n) * 2 - 1, a = slope(i) * f, b = slope(i + 1) * (f - 1);
  return clamp((a + (b - a) * f * f * f * (f * (f * 6 - 15) + 10)) * 2.4, -1, 1);
}

/// How far the hands pull, -1 to 1, `t` seconds into the ride: about 0.7 swings a second, as wide as one is drunk.
export const weave = (t, b) => perlin(t * 0.93 + 3.7) * 0.42 * part(b);

/// The driver's wishes once the drink has had its say: hands that wander, brakes that come late.
export function tipsy(m, input, step) {
  const b = m.b, stopping = input.go < 0 && m.v > 0.05;
  m.late = stopping ? (m.late || 0) + step : 0;
  return { go: stopping && m.late <= LAG * part(b) ? 0 : input.go, turn: clamp(input.turn, -1, 1) + weave(m.t, b) * Math.min(1, Math.abs(m.v) / 2) };
}

/// Two wheels under a drunken rider: skids that come more often with speed, and past a point the fall (m.fell).
export function stagger(m, top, step) {
  const k = part(m.b), fast = clamp(Math.abs(m.v) / top, 0, 1);
  m.skid = Math.max(0, (m.skid || 0) - step);
  m.n = (m.n || 0) + 1;
  if (!m.skid && chance(m.n * 7 + 11) < 1.1 * k ** 1.5 * fast * fast * step) { m.skid = 0.7; m.skids = (m.skids || 0) + 1; }
  const wild = (m.skid ? 0.9 : 0) + Math.max(0, Math.abs(m.roll) - 0.5) * 3;
  m.peril = Math.max(0, (m.peril || 0) + (wild * k * fast * 2.2 - 0.35) * step);
  if (m.peril > 1) { m.fell = true; m.peril = 0; }
}

/// The same words as heard, or said, by someone who has drunk: longer vowels, letters changing places. Figures are left alone.
export function slur(text, b) {
  const k = clamp((b - 30) / 70, 0, 1) * 0.75;
  if (!k) return text;
  let n = text.length;
  return text.replace(/\p{L}{4,}/gu, word => {
    n = Math.imul(n, 31) + word.length + word.charCodeAt(1);
    if (chance(n) > k) return word;
    const at = 1 + Math.floor(chance(n + 1) * (word.length - 3)), v = [...word].findIndex((c, i) => i > 0 && /[aeiouyéèêàôû]/i.test(c));
    if (chance(n + 2) < 0.65 && v > 0) return word.slice(0, v) + word[v].repeat(b >= SICK ? 2 : 1) + word.slice(v);
    return word.slice(0, at) + word[at + 1] + word[at] + word.slice(at + 2);
  });
}

/// What is kept in the save: the level, what is left of the water and of the fall, and whether the notice was accepted.
export function sobriety(raw) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, n = (v, most) => (Number.isFinite(v) ? clamp(v, 0, most) : 0);
  return { b: n(r.b, 100), ease: n(r.ease, 240), hurt: n(r.hurt, HURT), ill: n(r.ill, 10), adult: r.adult === true };
}

export const drink = (s, points) => { s.b = clamp(s.b + points, 0, 100); };
export const ease = (s, seconds) => { s.ease = clamp(s.ease + seconds, 0, 240); };
/// Lets `dt` seconds of play go by.
export function sober(s, dt) {
  const quick = Math.min(dt, s.ease);
  s.b = Math.max(0, s.b - RATE / 60 * (quick * EASE + (dt - quick)));
  s.ease -= quick;
  s.hurt = Math.max(0, s.hurt - dt);
}

/// What is done to the picture at level `b`, 0 to 1; nothing at all when the effects are reduced.
export const eyes = (b, calm) => (calm ? 0 : soft(clamp((b - 12) / 88, 0, 1)));

// ------------------------------------------------------------------------------------------------ the visitor

const $ = id => document.getElementById(id);
const NOTE = { name: 'Before you drink', role: 'Information', till: true };
const LIE = { faint: 1e9, fall: lasts(2), trip: lasts(2) }, SLEEP = { lie: 1e9, sit: 500, rise: 1700 };

/// What the midwife says when one comes round.
const WHY = {
  arak: 'Easy now. You slept for hours. Unlabelled arak can contain methanol, and that can kill: never touch it again.',
  soif: 'Easy now. The sun is fierce and you had stopped drinking water. A sip every ten minutes, even when you’re not thirsty.',
  choc: 'Easy now. A knock like that needs care: rest, and look properly before you cross.',
  zat: 'Easy now. You were found on the ground with your heart going like a drum. Whatever that was, nobody can tell you, and next time nobody may be passing. Water, sleep, and somebody to sit with you.',
  soleil: 'Easy now. That is sunstroke: head pounding, skin on fire, no more sweat. Shade, water in small sips, a wet cloth on the neck. And a hat, please.',
  faible: 'Easy now. You were running on nerves, without food or sleep. A body has to be fed and put to bed.',
};

export class Drunk {
  constructor(story) {
    this.story = story;
    this.dice = Math.random;
    this.down = null;                                                 // on the ground: {since, long, side}
    this.sickAt = 0;
    this.bent = 0;
    this.time = 0;
    const kept = story.w.store.get(CALM_KEY);
    this.calm = kept === null || kept === undefined ? !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches : kept === '1';
    $('story-calm').onclick = () => this.setCalm(!this.calm);
  }

  get s() { return this.story.s.drink; }
  get b() { return this.s.b; }
  get view() { return Math.max(eyes(this.b, this.calm), this.story.states?.swim || 0); }
  get coarse() { const v = this.view; return v > 0.6 ? 0.72 : v > 0.15 ? 0.86 : 1; }     // in steps: each change makes new buffers
  get held() { return !!this.down || this.bent > this.story.now; }      // no walking for now

  setCalm(on) {
    this.calm = on;
    this.story.w.store.set(CALM_KEY, on ? '1' : '0');
    this.look();
    this.ui();
    this.story.w.redraw();
  }

  reset() { this.down = null; this.bent = this.sickAt = 0; this.faded(false); this.look(); this.ui(); }

  // ------------------------------------------------------------------------------ drinking

  /// The notice before the first drink; `then` is what follows a yes.
  notice(then) {
    return { clear: true, text: 'Alcohol is for adults: 21 in Indonesia. In this game it blurs your sight, costs a lot and makes you fall. Never drive after drinking.',
      choices: [{ label: 'I am of legal age', go: () => { this.s.adult = true; this.story.save(); return then(); } }, { label: 'No, thanks', go: () => null }] };
  }

  /// Drinks one from the bag. False when this is not the moment.
  sip(id, good, eco) {
    const st = this.story;
    if (this.down) return false;
    if (st.drive?.riding) { st.toast('Not at the handlebars: get off first.', 2600); return false; }
    if (st.drive && st.drive.temple(st.s.x, st.s.z) < 8) { st.toast('Not here: nobody drinks at a temple’s door.', 2600); return false; }
    if (!this.s.adult) { st.render(NOTE, this.notice(() => { this.sip(id, good, eco); return null; })); return false; }
    const before = this.b;
    eco.put(id, -1); st.act('drink', 'hold_bottle', { bag: true });
    this.taste(id, good, 1, before); return true;
  }

  /// What `share` of it does: all of a bottle, a third of a glass poured at a counter (bars.js).
  taste(id, good, share = 1, before = this.b) {
    const st = this.story; drink(this.s, good.alcohol * share); if (share >= 1 || this.dice() < share) st.body.feed(id, true);
    if (good.doubt && !this.s.ill && this.dice() < DOUBT) this.s.ill = 6;
    if (!(before < 60 && this.b >= 60 && st.bazaar.deed('drunk', '', 'You’re loud, people turn round'))) st.toast(this.b >= WARN ? 'You’ve had too much to drink to drive. Water and a meal help.' : `${good.name}. One sip is enough to understand.`, share < 1 ? 2200 : 3200);
    this.look();
    this.ui();
    st.bazaar.after();
    return true;
  }

  /// Water and food.
  eat(kind) { ease(this.s, kind === 'drink' ? 60 : 90); }

  // ------------------------------------------------------------------------------ each frame

  step(dt) {
    const s = this.s, st = this.story, now = st.now;
    this.time += dt;
    sober(s, dt);
    if (this.down && now - this.down.since > this.down.long) this.down = null;
    if (this.fainted) this.wake();
    else if (s.ill && !st.drive?.riding && !(s.ill = Math.max(0, s.ill - dt))) this.faint();
    if (s.b >= SICK && !st.drive?.riding && !this.down) this.sick(now); else this.sickAt = 0;
    if (now - (this.saidAt || 0) > 400) { this.saidAt = now; this.ui(); }
    this.look();
    return this.view > 0 || !!this.down || s.b > 20;
  }

  /// Past 80 the stomach has its say now and then, and the legs sometimes follow.
  sick(now) {
    this.sickAt ||= now + 4000;
    if (now < this.sickAt) return;
    this.sickAt = now + 9000 + this.dice() * 6000;
    if (this.story.moving && this.dice() < 0.5) { this.fall('trip'); this.story.toast('Your legs won’t follow. Stay sitting for a while.', 3200); return; }
    this.bent = now + 1700;
    this.story.toast('You feel sick. Water, slowly.', 3000);
  }

  /// `how`: { way: 'back', 'front' or 'side', level: 2, or 3 for a bad one (impact.js) }; a trip goes forward, a faint to the side.
  fall(kind, side = 1, how = null) {
    const { way = kind === 'trip' ? 'front' : 'side', level = 2 } = how || {};
    this.down = { since: this.story.now, long: how ? lasts(level) : LIE[kind], side, way, level, sleeps: kind === 'faint' }; this.story.keys.clear();
  }

  /// One limps for a while: `share` of the longest time, or what is left of an older fall.
  limp(share = 1) { this.s.hurt = Math.max(this.s.hurt, HURT * share); }

  /// The body on the ground, for the picture: its joints and how the whole of it lies (falls.js). Null when one stands.
  lying() {
    const d = this.down; if (!d) return null;
    const { p, pitch, roll } = fallen(d, this.story.now - d.since, d.sleeps ? SLEEP : undefined);
    return { state: 'fall', clip: 'idle', fall: p, tilt: { pitch, roll, y: 1e-4 }, hold: null, gaze: null };
  }

  /// How the walk goes: how much slower, whether one may run, and by how much one misses the way (radians).
  gait() {
    const k = clamp((this.b - 20) / 80, 0, 1), hurt = this.s.hurt > 0;
    return { pace: (1 - 0.3 * k) * (hurt ? 0.6 : 1), run: !hurt, off: perlin(this.time * 0.6 + 9.1) * 0.75 * k };
  }

  /// The body's own tilt, for the 3D figure: swaying, bent over, or lying down. Null when it stands straight.
  tilt() {
    const now = this.story.now, d = this.down, k = clamp((this.b - 20) / 80, 0, 1);
    if (d) return this.lying().tilt;
    if (this.bent > now) return { pitch: 0.5 * soft(clamp((this.bent - now) / 500, 0, 1)), roll: 0, y: 0 };
    if (!k) return this.s.hurt > 0 && this.story.moving ? { pitch: 0.05, roll: 0.06 * Math.sin(this.story.phase), y: 0 } : null;
    return { pitch: perlin(this.time * 0.5) * 0.16 * k, roll: perlin(this.time * 0.45 + 40) * 0.2 * k, y: 0 };
  }

  /// The camera drifts a little around what it looks at.
  sway(pose) {
    const v = this.view;
    if (!v) return;
    const { eye, target } = pose, dx = target[0] - eye[0], dz = target[2] - eye[2], l = Math.hypot(dx, dz) || 1, far = Math.hypot(l, target[1] - eye[1]);
    const side = perlin(this.time * 0.3 + 5) * 0.075 * v * far, up = perlin(this.time * 0.24 + 70) * 0.04 * v * far;
    pose.target = [target[0] - dz / l * side, target[1] + up, target[2] + dx / l * side];
  }

  /// Tells the renderer how blurred the picture is; null leaves its last pass out.
  look() {
    const r = this.story.w.renderer?.();
    const k = Math.max(this.view, this.story.vision?.blur || 0);      // a blow, thirst, a head that turns: the same blur, without the sway
    if (r) r.haze = k > 0.02 ? [k, this.time] : null;
  }

  hears(text, clear) { return clear || this.calm ? text : slur(text, this.b); }

  // ------------------------------------------------------------------------------ what it costs

  /// Off the scooter. Whoever saw it decides what follows: a neighbour thinks less of the visitor, a stranger helps them up. No guard comes for a fall.
  crashed(m, side) {
    const st = this.story, near = l => l.some(n => Math.hypot((n.at || n).x - m.x, (n.at || n).z - m.z) < 28);
    const friend = st.crowd.filter(n => near([n])).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0];
    const stranger = !friend && (near(st.drive.around) || near((st.stage?.walkers || []).filter(w => w.at)));
    this.fall('fall', side);
    this.s.hurt = HURT; st.body.hurt(14);
    const words = ['You fell. Nothing broken, but you’re limping'], gains = st.bazaar.blame(friend ? 'seen' : 'crash');
    if (friend) words.push(`${friend.name} saw it all`);
    if (stranger) words.push('Someone helps you up');
    st.toast([...words, ...gains].join(' · '), 6500);
    st.bonds?.touch(friend?.id || null, 'crash');
    st.lives?.stir('crash', m.x, m.z);
    this.ui();
    st.ui();
    st.save();
    return friend ? 'friend' : stranger ? 'stranger' : null;
  }

  /// Bottles without a label may hold methanol: one wakes up later, elsewhere and poorer.
  faint(why = 'arak') {
    this.why = why;
    this.fall('faint');
    this.fainted = this.story.now;
    this.story.close();
    this.story.toast('Everything spins. Someone calls for help.', 1700);
  }

  wake() {
    const st = this.story, t = st.now - this.fainted;
    if (t > 1300) this.faded(true); st.rescue?.soon?.();
    if (t < 1900) return;
    this.fainted = 0;
    if (st.rescue?.finds?.(this.why)) { this.faded(false); return; }        // found where one fell, and looked after there (rescue.js)
    this.taken(this.why);
  }

  /// Somewhere safe, some hours later, looked after.
  taken(why) {
    const st = this.story; this.down = null; this.why = why;
    const { x, z, yaw } = st.town.start, paid = st.bazaar.care(CARE);
    Object.assign(st.s, { x, z });
    st.heading = st.cam.yaw = yaw;
    this.s.b = Math.max(0, this.s.b - RATE * 10);
    this.s.hurt = HURT;
    st.later();
    this.faded(false);
    st.render({ name: 'Bidan Sari', role: 'Village midwife', till: true }, { clear: true, choices: [],
      text: `${WHY[this.why] || WHY.arak}${paid ? ` Care: ${paid}.` : ' Keep your money, you have none.'}` });
    st.ui();
    st.save();
  }

  faded(on) {
    const el = $('story-fade');
    if (!el || el.classList.contains('active') === on) return;
    if (on) { el.hidden = false; el.offsetHeight; el.classList.add('active'); return; }
    el.classList.remove('active');
    setTimeout(() => { if (!el.classList.contains('active')) el.hidden = true; }, 320);
  }

  // ------------------------------------------------------------------------------ what is written

  ui() {
    const { b, hurt } = this.s, el = $('story-tipsy'), calm = $('story-calm');
    const words = b >= SICK ? 'Too much to drink: sit down, have some water' : b >= WARN ? 'Too drunk to drive' : hurt > 0 ? 'You’re still limping a little' : '';
    if (el.textContent !== words) { el.textContent = words; el.hidden = !words; }
    calm.setAttribute('aria-pressed', String(this.calm));
    $('story-wheel-drunk').firstElementChild.textContent = b >= 1 ? `Drunk ${Math.round(b)} / 100` : 'Sober';
  }
}
