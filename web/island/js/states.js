// Island Story: what the sun, the heart, and whatever one was foolish enough to swallow do to somebody. Drink is drunk.js,
// hunger and thirst are vitals.js; here are the other three, the visitor's, and what shows of them on their face.
//
// The sun: it adds up on whoever stands in it, sooner when thirsty, slower under a hat, behind dark glasses or with cream
// on; shade, the sea and water take it away again. A healthy adult who drinks sweats it off: one gets hot and red, no more.
// Sunstroke is for whoever has stood in it for half an hour with nothing to drink, and then only shade and water help.
// The heart: near somebody one is fond of, and who is fond of one, the pupils open, the cheeks colour, one smiles.
// The other thing: nobody in this game says what it is, because nobody knows. It is a bad idea from beginning to end.
//
// Everything that moves or colours the picture goes away with « Reduce motion effects » (drunk.js, calm).

import { CROWNS } from './wild.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (a, b, v) => { const x = clamp((v - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
/// How fierce the sun is, by the hour; how long one stands in the whole of it before it is too much, seconds; and out of it.
const FIERCE = { dawn: 0.25, day: 1, golden: 0.35, evening: 0 }, BURNS = 1700, COOLS = 75, SWEATS = 90, DRY = 30;
export const WARM = 55, HOT = 78, STROKE = 100, OVER = 45, CREAM = 900, ILL = 0.06;
/// The three parts of the other thing: it comes, it is there, one pays for it. Seconds.
export const TRIP = [22, 95, 150];

/// What is kept in the save; anything odd in it is nothing at all.
export function states(raw) { const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, n = (v, most) => (Number.isFinite(v) ? clamp(v, 0, most) : 0); return { sun: n(r.sun, 100), stroke: r.stroke === true, cream: n(r.cream, CREAM), high: n(r.high, TRIP[0] + TRIP[1] + TRIP[2]), bad: r.bad === true, hearts: Object.fromEntries(Object.entries(r.hearts && typeof r.hearts === 'object' && !Array.isArray(r.hearts) ? r.hearts : {}).filter(([id, v]) => /^[a-z0-9.]{2,40}$/.test(id) && v > 0).slice(-12).map(([id, v]) => [id, Math.min(5, Math.round(v))])) }; }

/// `dt` seconds in the sun. `how`: { sky, shade, water (0 to 100), hat, glasses, swims, rides }. Returns what it is now, 0 to 100.
export function exposed(s, dt, how) {
  const sun = how.shade ? 0 : FIERCE[how.sky] ?? 1; s.cream = Math.max(0, s.cream - dt);
  if (how.swims) s.sun = Math.max(0, s.sun - dt * 100 / 40); else if (sun < 0.05 || how.shade) s.sun = Math.max(0, s.sun - dt * 100 / COOLS * (how.water < 20 ? 0.45 : 1));
  else s.sun = Math.max(Math.min(s.sun, 100), Math.min(how.water < DRY ? 100 : SWEATS, s.sun + dt * 100 / BURNS * sun * (how.water < 35 ? 1.6 : 1) * (how.hat ? 0.55 : 1) * (how.glasses ? 0.9 : 1) * (s.cream > 0 ? 0.35 : 1) * (how.rides ? 0.7 : 1)));
  if (s.sun >= STROKE) s.stroke = true; else if (s.sun < OVER) s.stroke = false; return s.sun;
}
/// How much of the other thing there is now, 0 to 1, and how much of its price, from the seconds since.
export function trip(at) { if (!(at > 0)) return { up: 0, down: 0 }; const [a, b, c] = TRIP; return { up: ease(0, a, at) * (1 - ease(a + b, a + b + 30, at)), down: ease(a + b - 5, a + b + 30, at) * (1 - ease(a + b + c - 40, a + b + c, at)) }; }

const FACTS = 'In Indonesia the law is merciless with drugs: years in prison for a little, worse for more. And nobody can tell you what is in this one.';

export class States {
  constructor(story) { this.story = story; this.rest(); }
  rest() { this.shaded = false; this.look = 0; this.sweet = null; this.beat = 0; this.t = 0; this.said = null; this.weary = 0; this.key = ''; }
  reset() { this.rest(); this.veil(true); }
  get s() { return (this.story.s.states ||= states()); }
  get calm() { return !!this.story.drunk?.calm; }
  get high() { return trip(this.s.high).up; }
  get low() { return trip(this.s.high).down; }

  // ------------------------------------------------------------------------------------------- the sun

  /// Whether something keeps the sun off (x, z): a wall between, a roof, the crown of a tree, a parasol.
  shade(x, z) {
    const st = this.story, w = st.w, sun = w.renderer?.()?.scene?.sun || st.light || [0.4, 0.8, 0.3]; if (sun[1] <= 0.05) return true; if (w.room?.(x, z) || w.shaded?.(x, z, sun)) return true;
    const flat = Math.hypot(sun[0], sun[2]) || 1e-6, away = 1 / (sun[1] / flat);
    for (const p of st.stage?.wild?.close?.(x, z) || []) { const [mid, wide, , under] = CROWNS[p.kind] || []; if (!under) continue; const k = p.size || 1, d = Math.max(0, mid * k - 1.5) * away; if (Math.hypot(x + sun[0] / flat * d - p.x, z + sun[2] / flat * d - p.z) < wide * k * 0.88) return true; }
    const list = w.things?.shade; for (let i = 0; list && i < list.length; i += 7) if (Math.abs(list[i] - x) < 1.7 && Math.abs(list[i + 2] - z) < 1.7) return true;
    return false;
  }

  /// True while it needs frames.
  step(dt) {
    const st = this.story, s = this.s, b = st.body, { x, z } = st.s; if (!b || b.night) return false; this.t += dt;
    if ((this.look -= dt) <= 0) { this.look = 0.5; this.shaded = !!b.roof || !!st.city?.haunts?.now || this.shade(x, z); this.near(); }
    const tone = st.playerTone || {}, was = s.sun; exposed(s, dt, { sky: st.hour || st.sky, shade: this.shaded, water: b.s.water, hat: !!tone.hat || !!tone.brim, glasses: !!st.wears?.('glasses'), swims: !!st.roam?.swims, rides: !!st.drive?.riding });
    if (s.stroke) {                                                    // it does not go by itself
      if (!this.shaded) b.s.health = Math.max(0, b.s.health - dt * ILL); b.s.water = Math.max(0, b.s.water - dt * 0.03); b.s.energy = Math.min(b.s.energy, 60);
    }
    if (was < WARM && s.sun >= WARM && this.said !== 'warm') { this.said = 'warm'; st.toast?.('The sun is beating down on you: find some shade, or a drink', 3600); }
    if (was < STROKE && s.stroke && this.said !== 'stroke') { this.said = 'stroke'; st.toast?.('Sunstroke: your head is pounding. Shade first, then water, in small sips', 5200); st.hand?.({ on: 'knock' }); }
    if (s.sun < 30) this.said = null;
    if (s.high > 0) this.trips(dt, s, b);
    this.veil(); return this.high > 0.05 || s.stroke;
  }
  drank() { const s = this.s; s.sun = Math.max(0, s.sun - 22); }
  cream() { this.s.cream = CREAM; this.story.toast?.('Nose, neck, the tops of your feet: that is where one forgets it', 3000); }

  // ------------------------------------------------------------------------------------------- the heart

  /// Who is near that one is in love with, or on the way to it: those one has charmed and who are fond of one.
  near() {
    const st = this.story, { x, z } = st.s, L = st.lives?.people || []; let best = null;
    for (const p of L) { const d = Math.hypot(p.b.x - x, p.b.z - z); if (d > 8 || best && d > best.d) continue; const k = this.fondness(p.id); if (k > 0) best = { id: p.id, d, k, name: p.soul?.name }; }
    if (best && best.k > 0.5 && this.sweet?.id !== best.id && this.told !== best.id) { this.told = best.id; if (best.name) st.toast?.(`Your heart goes a little faster near ${best.name}`, 2800); st.hand?.({ on: 'touch', hard: 0.4 }); }
    this.sweet = best;
  }
  /// How much there is between one and `id`, 0 to 1.
  fondness(id) { const n = this.s.hearts[id], b = this.story.bonds; if (!n || !b) return 0; return clamp(0.3 + 0.16 * n + (b.feels(id).affection - 20) / 90, 0, 1); }
  /// Something was said that both of them liked; or once too often.
  fall(id, yes = true) { const h = this.s.hearts; if (yes) { const n = (h[id] || 0) + 1; delete h[id]; h[id] = Math.min(5, n); for (const k of Object.keys(h).slice(0, -12)) delete h[k]; } else delete h[id]; }

  // ------------------------------------------------------------------------------------------- the other thing

  /// Somebody holds something out, in a closed hand. Three ways out of it, and only one that goes on.
  offered(npc, back) {
    const st = this.story, no = text => ({ text, choices: [], end: true });
    return { text: 'You look like somebody who doesn’t want to go to sleep tonight. I have something. Everybody’s having it.', clear: true, choices: [
      { label: 'No. And you should drink some water', go: () => { st.gain?.({ pawongan: 2 }); st.bazaar?.eco.hold('air') && (st.bazaar.eco.put('air', -1), st.bazaar.after?.()); back?.('no'); return no('…You’re the first person who’s said that tonight. Actually, yes. Water. Thanks.'); } },
      { label: 'What’s in it?', go: () => ({ text: 'Honestly? No idea. Somebody’s cousin makes them. He isn’t a chemist. He isn’t even a cook.', clear: true, choices: [
        { label: 'Then neither of us should', go: () => { back?.('no'); return no('When you say it out loud like that… Yeah. I’m going to go and sit with my friends.'); } },
        { label: 'Give me one anyway', go: () => ({ text: FACTS, clear: true, choices: [{ label: 'You’re right. No', go: () => { back?.('no'); return no('Fair enough. More sleep for you.'); } }, { label: 'I’m an adult, and I’m being stupid', go: () => { back?.('yes'); this.take(); return no('Well. See you on the other side. Drink. Don’t dance yourself to death. And don’t go anywhere alone.'); } }] }) }] }) },
      { label: 'Not interested', go: () => { back?.('no'); return no('Your loss. Or not. Probably not.'); } },
    ] };
  }
  take(dice = Math.random) { const s = this.s; s.high = Math.max(s.high, 0.01); s.bad = dice() < 0.3; this.story.bonds?.rep?.(-2); this.story.save?.(); }
  trips(dt, s, b) {
    const st = this.story, [up, on, down] = TRIP, was = s.high; s.high += dt; const { up: k, down: low } = trip(s.high), v = b.s;
    v.water = Math.max(0, v.water - dt * 0.34 * k); s.sun = Math.min(100, s.sun + dt * 0.35 * k); if (k > 0.2) v.energy = Math.max(v.energy, 60 * k); v.tired = clamp(v.tired + dt * (0.05 * k + 0.24 * low), 0, 100); if (low > 0.1) { v.energy = Math.min(v.energy, 70 - 40 * low); v.health = Math.max(6, v.health - dt * 0.09 * low); }
    const past = t => was < t && s.high >= t;
    if (past(8)) st.toast?.('Your mouth is dry, your jaw is tight, and every lamp has a halo', 4200);
    if (past(up + 20)) st.toast?.('Your heart is running and you are standing still. Drink something', 4200);
    if (s.bad && past(up + on * 0.6)) { s.high = up + on; s.bad = false; st.toast?.('Something is wrong. Your heart stumbles, your legs go', 3200); if (!st.rescue?.falls?.('zat')) st.drunk.faint('zat'); return; }
    if (past(up + on + 12)) st.toast?.('It leaves the way it came, and takes the furniture with it: you are cold, sad and very tired', 5200);
    if (s.high >= up + on + down) { s.high = 0; s.bad = false; st.toast?.('You are yourself again. More or less', 3000); st.save?.(); }
  }

  // ------------------------------------------------------------------------------------------- what shows of it

  /// On one's own face, for feelings.js.
  mine(into) {
    const s = this.s, put = (k, v) => { if (v > (into[k] || 0)) into[k] = Math.min(1, v); }; if (s.sun > 25) put('heat', (s.sun - 25) / 60); if (s.stroke) { put('faint', 1); put('pain', 0.35); }
    const { up, down } = trip(s.high); if (up > 0.02) put('high', up); if (down > 0.05) { put('sad', 0.55 * down); put('tired', 0.8 * down); }
    const l = this.sweet; if (l) put('love', l.k * clamp(1.35 - l.d / 6, 0, 1)); return into;
  }
  /// How one walks with it: { pace, run }.
  gait() { const s = this.s, { up, down } = trip(s.high); return { pace: (s.stroke ? 0.74 : 1) * (1 + 0.08 * up) * (1 - 0.18 * down), run: !s.stroke }; }
  /// And how one stands: a slow roll, never for whoever asked for fewer effects.
  tilt() { const s = this.s, k = s.stroke ? 0.8 : trip(s.high).up * 0.45; return k > 0.02 ? { pitch: 0.05 * k * Math.sin(this.t * 0.8 + 1), roll: 0.075 * k * Math.sin(this.t * 0.63), y: 0 } : null; }
  /// What swims before one's eyes, 0 to 1, as after a few drinks.
  get swim() { return this.calm ? 0 : Math.max(this.s.stroke ? 0.22 : 0, 0.42 * this.high); }
  needs() { const s = this.s, out = []; if (s.stroke) out.push({ id: 'sun', level: 2, text: this.shaded ? 'Sunstroke: stay in the shade, and drink' : 'Sunstroke: get into the shade' }); else if (s.sun > HOT && !this.shaded) out.push({ id: 'sun', level: 2, text: 'Too much sun: shade, now' }); else if (s.sun > WARM && !this.shaded) out.push({ id: 'sun', level: 1, text: 'The sun is strong: look for some shade' }); if (this.low > 0.3) out.push({ id: 'low', level: 1, text: 'Everything is heavy: sit down, drink, sleep' }); return out; }
  /// Colours that lean one way, and slowly another. A picture that glares; nothing that flashes, nothing quick.
  veil(off = false) {
    const el = typeof document === 'undefined' ? null : document.getElementById('story-veil'); if (!el) return; const k = off ? 0 : this.high * (this.calm ? 0.25 : 1), glare = off ? 0 : ease(WARM, 100, this.s.sun) * (this.calm ? 0.3 : 1) * (this.shaded ? 0.35 : 1), turn = this.calm ? 0 : Math.round(this.t * 7) % 360, key = `${k.toFixed(2)}/${glare.toFixed(2)}/${k > 0.02 ? turn : 0}`;
    if (key !== this.key) { this.key = key; el.style.setProperty('--high', k.toFixed(2)); el.style.setProperty('--glare', glare.toFixed(2)); if (k > 0.02) el.style.setProperty('--turn', turn + 'deg'); }
  }
}
