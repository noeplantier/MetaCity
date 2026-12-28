// The cats of Bali, for the Island Story: what one sees of them, and what they do with their day. Their body and postures are
// catform.js; the kennel (kennel.js) keeps and draws them as it does the dogs.
//
// Most of it is sleep, washing, and watching with half-shut eyes. A cat makes up its own mind: it comes, tail straight up,
// to somebody it trusts, and rubs against their legs; it stares at a stranger, pupils wide, and is gone if they come on;
// before a dog it doubles in size and spits. It likes to be stroked, for a while: the tail that starts to beat says when that
// is over. What it feels is in its eyes, its ears, its tail and its coat, and only there.

import { COMMON } from './renderer.js';
import { FLAT_FS, HAIR, LIGHT, flatOf, skinned } from './kennel.js';
import { BONES } from './dogform.js';
import { Body, kit } from './dogmotion.js';
import { Dogs } from './doglife.js';
import { HEARD, Mood } from './instinct.js';
import { EYES, POSTURES, REST, litter } from './catform.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

// ------------------------------------------------------------------------------------------------------ the coat
/// a: the ground colour; b: the stripes; c: belly and chin; d: a second colour in patches. mark: stripes, white, patches of
/// `d`, dark points (face, ears, feet, tail). eye, nose: their colours.
const COATS = [
  { a: '#c98a4b', b: '#9c5a26', c: '#ecd3b0', d: '#c98a4b', mark: [0.85, 0.15, 0, 0], eye: '#c9a33a', nose: '#c98a7c' },       // ginger
  { a: '#8b7a63', b: '#372e25', c: '#c3b49b', d: '#8b7a63', mark: [1, 0.1, 0, 0], eye: '#a9b04a', nose: '#a0665a' },            // striped brown, the usual one
  { a: '#8d8a84', b: '#413f3e', c: '#d5d1c8', d: '#8d8a84', mark: [0.9, 0.45, 0, 0], eye: '#b3b455', nose: '#b87c72' },         // striped grey and white
  { a: '#262322', b: '#171514', c: '#2f2b29', d: '#262322', mark: [0.1, 0, 0, 0], eye: '#c8b23c', nose: '#2b2422' },             // black
  { a: '#ece6da', b: '#c98a4b', c: '#f6f2ea', d: '#cc8744', mark: [0, 0.3, 0.5, 0], eye: '#b9ad4a', nose: '#d99a90' },           // white, ginger patches
  { a: '#ece6da', b: '#2a2624', c: '#f6f2ea', d: '#2a2624', mark: [0, 0.3, 0.55, 0], eye: '#a8b050', nose: '#d99a90' },          // white and black
  { a: '#d9cbb3', b: '#6b5443', c: '#e9dfcd', d: '#d9cbb3', mark: [0.12, 0, 0, 1], eye: '#6fa0c4', nose: '#5a4238' },            // pale with dark points
].map(c => ({ ...c, ...Object.fromEntries(['a', 'b', 'c', 'd', 'eye', 'nose'].map(k => [k, rgb(c[k])])) }));

const SKIN = skinned(BONES);
const VS = SKIN + `
uniform float uPuff;
out vec3 vWorld, vNormal, vRest, vRestN, vLay, vComb;
out float vUp;
flat out int vKind;
void main() {
  float up = uShells > 0.5 ? (float(gl_InstanceID) + 1.0) / uShells : 0.0, ridge = smoothstep(0.30, 0.46, aPos.y) * (1.0 - smoothstep(0.24, 0.33, aPos.z)) + smoothstep(-0.18, -0.26, aPos.z), puff = uPuff * clamp(ridge, 0.12, 1.0), fur = max(aNormal.w, 0.0) * 0.06375 * (1.0 + 0.95 * puff);      // on end along the back and the tail, not on the face and the paws
  vec3 n = aNormal.xyz, p = aPos + (n * (0.60 + 0.35 * puff - 0.12 * up) + aLay.xyz * (0.8 - 0.5 * puff) * up) * fur * up + n * puff * fur * 0.3;
  if (uShells > 0.5 && aKind > 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 a = row(0), b = row(1), c = row(2), q = vec4(p, 1.0);
  vWorld = uAt + vec3(dot(a, q), dot(b, q), dot(c, q));
  vNormal = vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n));
  vComb = vec3(dot(a.xyz, aLay.xyz), dot(b.xyz, aLay.xyz), dot(c.xyz, aLay.xyz));
  vRest = aPos; vRestN = n; vLay = aLay.xyz; vUp = up; vKind = int(aKind + 0.5);
  gl_Position = uViewProj * vec4(vWorld, 1.0);
}`;
const FS = COMMON + `
in vec3 vWorld, vNormal, vRest, vRestN, vLay, vComb;
in float vUp;
flat in int vKind;
uniform vec3 uA, uB, uC, uD, uEyes, uNose;
uniform vec4 uMark;
uniform vec2 uGaze;
uniform float uSeed, uShells, uLid, uFloor, uPupil;
out vec4 outColor;
${HAIR}vec3 coat(vec3 p) {
  float big = blot(p * 8.0 + uSeed * 31.0), small = blot(p * 38.0 + uSeed * 11.0), side = abs(p.x);
  bool head = p.z > 0.245 && p.y > 0.468, tail = p.z < -0.305;
  float under = head ? smoothstep(0.536, 0.514, p.y + (small - 0.5) * 0.02) : tail ? 0.0 : smoothstep(0.345, 0.300, p.y + (big - 0.5) * 0.05) * smoothstep(0.35, -0.3, vRestN.y);
  vec3 c = mix(uA, uC, under * 0.9);
  // stripes: across the flanks, round the legs and the tail, up the forehead and back from the eyes
  float legs = smoothstep(0.27, 0.22, p.y), wave = (big - 0.5) * 9.0 + small * 3.0;
  float bars = tail ? sin(p.z * 88.0 + wave * 0.4) : head ? (p.y > 0.585 ? sin(side * 205.0 + 0.8) : sin((p.y + (p.z - 0.33) * 0.55) * 250.0) * smoothstep(0.036, 0.050, side)) : mix(sin(p.z * 92.0 + (p.y - 0.38) * 24.0 * sign(p.z + 0.02) + wave), sin(p.y * 128.0 + small * 4.0), legs);
  float spine = head || tail ? 0.0 : smoothstep(0.016, 0.006, side) * smoothstep(0.43, 0.45, p.y);
  c = mix(c, uB, uMark.x * (1.0 - under * 0.75) * max(smoothstep(0.15, 0.75, bars) * (head ? 0.7 : 0.85), spine * 0.9));
  if (tail) c = mix(c, uB, uMark.x * smoothstep(-0.70, -0.73, p.z));
  // patches: over the head, the back, the tail
  float spot = blot(vec3(p.x * 4.4 + sign(p.x) * 1.9, p.y * 4.6, p.z * 4.6) + uSeed * 17.0) + (small - 0.5) * 0.05 + (head ? (p.y > 0.560 && side > 0.007 ? 0.16 : -0.2) : 0.0) + (tail ? 0.10 : 0.0) + smoothstep(0.30, 0.46, p.y) * 0.06;
  c = mix(c, uD, smoothstep(1.0 - uMark.z * 0.98, 1.03 - uMark.z * 0.98, spot + 0.02) * step(0.01, uMark.z));
  // white from below: the feet, the breast, the chin, a flame between the eyes
  float high = p.y + (big - 0.5) * 0.10 + (small - 0.5) * 0.02, white = head ? max(smoothstep(0.545, 0.530, high), smoothstep(0.012, 0.006, side + (p.y - 0.55) * 0.10)) : smoothstep(0.10 + 0.24 * uMark.y, 0.08 + 0.24 * uMark.y, high);
  white = max(white, head || tail ? 0.0 : smoothstep(0.045, 0.030, side) * smoothstep(0.16, 0.20, p.z) * smoothstep(0.43, 0.40, p.y));
  c = mix(c, vec3(0.93, 0.91, 0.87), white * smoothstep(0.08, 0.2, uMark.y));
  float dark = max(max(tail ? smoothstep(-0.32, -0.50, p.z) : 0.0, smoothstep(0.16, 0.05, p.y)), head ? smoothstep(0.050, 0.022, length(vec2(p.x, (p.y - 0.542) * 0.9)) + (small - 0.5) * 0.01) * step(0.33, p.z) + smoothstep(0.625, 0.650, p.y) : 0.0);
  c = mix(c, uB, clamp(dark, 0.0, 1.0) * uMark.w * 0.85);
  if (head) c = mix(c, vec3(0.05, 0.04, 0.04), 0.75 * smoothstep(0.0205, 0.0165, length(vec3(side - ${EYES[0]}, p.y - ${EYES[1]}, p.z - 0.3660))));
  return c * (0.92 + 0.16 * small);
}
void main() {
  vec3 N = normalize(vNormal), V = normalize(uEye - vWorld), L = normalize(uSunDir), H = normalize(L + V), albedo;
  float rough = 0.8, gloss = 0.0, shine = 0.0, hollow = 1.0, side = vRest.x < 0.0 ? -1.0 : 1.0, through = 0.0;
  bool furry = vKind == 0, nose = furry && vRest.z > 0.3985 && vRest.y > 0.5385 && abs(vRest.x) < 0.0098;
  if (vKind == 1) {                                                       // an eye that is all iris, and a slit that opens
    vec3 rel = (vRest - vec3(side * ${EYES[0]}, ${EYES[1]}, ${EYES[2]})) / ${EYES[3]};
    float along = rel.x * side, top = 0.60 - 0.34 * (along - 0.15) * (along - 0.15) * 2.2 + 0.10 * along, low = -0.58 + 0.42 * along * along; top = mix(top, low + 0.02, uLid);
    if (rel.y > top || rel.y < low) { albedo = uA * 0.45; hollow = 0.8; }
    else {
      vec2 d = rel.xy - vec2(side * 0.20 + uGaze.x, 0.02 + uGaze.y); float w = mix(0.085, 0.60, uPupil), r = length(d), hole = length(vec2(d.x / w, d.y / mix(0.66, 0.64, uPupil)));
      albedo = mix(uEyes * vec3(1.10, 1.08, 0.9), uEyes * vec3(0.52, 0.62, 0.42), smoothstep(0.35, 0.92, r)) * (0.86 + 0.28 * hash21(vec2(floor(atan(d.y, d.x) * 22.0), 3.0)));
      albedo = mix(albedo, vec3(0.012), smoothstep(1.10, 0.92, hole)); albedo *= mix(0.45, 1.0, smoothstep(0.0, 0.28, top - rel.y));
      gloss = 1.0; rough = 0.05;
    }
  } else if (vKind == 2) { albedo = vec3(0.84, 0.44, 0.44); gloss = 0.25; rough = 0.4; }
  else if (vKind == 6) { albedo = vec3(0.92, 0.90, 0.86); }
  else if (nose) { albedo = uNose * (0.85 + 0.3 * blot(vRest * 800.0)); gloss = 0.2; rough = 0.35; float hole = length(vec2(abs(vRest.x) - 0.0044, (vRest.y - 0.5400) * 1.4)); hollow = mix(0.3, 1.0, smoothstep(0.0012, 0.0028, hole)); }
  else if (vKind == 5) { float gum = smoothstep(0.35, 0.75, vRestN.y); albedo = mix(mix(uC, vec3(0.93, 0.91, 0.87), 0.4), vec3(0.62, 0.28, 0.28), gum); hollow = 1.0 - 0.35 * gum; }
  else {
    albedo = coat(vRest);
    if (vKind == 3) { albedo = mix(vec3(0.82, 0.56, 0.50), albedo, 0.30); through = 0.9; }
    if (furry && vRest.z > 0.370 && vRest.y < 0.5215 && vRestN.y < -0.62) { albedo = vec3(0.55, 0.26, 0.26); hollow = 0.6; furry = false; }        // the roof of the mouth
    if (furry && vRest.y < 0.014 && vRestN.y < -0.4) { albedo = uNose; furry = false; }                                                                // the pads
  }
  if (furry && !nose) {
    float hair = hairs(vRest, normalize(vLay + 1e-4));
    if (uShells > 0.5) { if (hair < vUp * 1.02) discard; hollow = mix(0.66, 1.12, vUp); }
    else hollow = 0.82 + 0.24 * hair;
    albedo *= 0.90 + 0.20 * hair;
    N = normalize(N + normalize(vComb + 1e-4) * (hair - 0.5) * 0.4);
    shine = 1.0;
  }
  if ((vKind == 3 || vKind == 2 || vKind == 6) && dot(N, V) < 0.0) N = -N;
${LIGHT}  outColor = vec4(finish(col, vWorld), 1.0);
}`;

/// How one looks, always the same for the same number.
export function lookOf(seed) {
  const own = k => { const v = Math.sin(seed * 631.7 + k * 57.3) * 43758.5; return v - Math.floor(v); }, coat = COATS[Math.floor(own(1) * COATS.length)], small = own(5) < 0.14;
  return { ...coat, build: small ? 'anak' : own(2) < 0.45 ? 'buntut' : 'panjang', seed: own(3), size: small ? 0.36 : 0.50 + 0.07 * own(4) };
}
const CAT = kit(REST, POSTURES, { head: 1, neck: 1, wag: [2.2, 2.6, 0.9], pants: 0 });

/// What the kennel has to know of them.
export const CATS = {
  name: 'cat', shaders: [VS, FS], flat: [flatOf(SKIN), FLAT_FS], make: litter, tall: 0.18, reach: 0.8, hair: (away, mobile) => (away < (mobile ? 3.5 : 7) ? (mobile ? 6 : away < 3 ? 14 : 8) : 0),
  pose(a, dt, ground) {
    a.look ||= lookOf(a.seed ?? 0.37); a.body ||= new Body(a.look.seed, CAT);
    a.body.pose({ x: a.x, z: a.z, heading: a.heading, size: a.look.size, posture: a.posture || 'sit', speed: a.going || 0, wag: a.wag || 0, look: a.eyes || null, bark: a.mouth || 0, tilt: a.tilt || 0, brisk: a.brisk || 0 }, dt, ground);
    a.puff = (a.puff || 0) + ((a.fright || 0) - (a.puff || 0)) * Math.min(1, dt * (a.fright > (a.puff || 0) ? 12 : 1.2)); a.wide = (a.wide ?? 0.2) + ((a.keen || 0) - (a.wide ?? 0.2)) * Math.min(1, dt * 6);
  },
  dress(gl, p, a, now) {
    const l = a.look, t = now / 1000 + l.seed * 9, blink = t % 6.1 < 0.12 ? 1 : 0, slow = a.trusts ? Math.max(0, Math.sin(t * 0.9)) ** 3 : 0, still = Math.sin(now / 1100 + l.seed * 40);
    for (const [k, v] of [['uA', l.a], ['uB', l.b], ['uC', l.c], ['uD', l.d], ['uEyes', l.eye], ['uNose', l.nose]]) gl.uniform3fv(p.at(k), v);
    gl.uniform4fv(p.at('uMark'), l.mark); gl.uniform1f(p.at('uSeed'), l.seed); gl.uniform1f(p.at('uPuff'), a.puff || 0); gl.uniform1f(p.at('uPupil'), a.wide ?? 0.2);
    gl.uniform1f(p.at('uLid'), clamp(Math.max(a.body.lid, blink, slow * 0.95, a.squint || 0), 0, 1)); gl.uniform2f(p.at('uGaze'), clamp((a.side || 0) * 0.3 + 0.05 * Math.round(still), -0.24, 0.24), 0.02);
  },
};

// ------------------------------------------------------------------------------------------------------- the day
export const PACE = { stroll: 0.5, trot: 1.35, run: 4.4 };
/// What one left to itself does next: how likely, for how long (seconds), in which posture.
const IDLE = [['sleep', 24, 50, 140], ['loaf', 20, 18, 50], ['sit', 12, 8, 20], ['wash', 14, 7, 16], ['itch', 4, 2, 3.5], ['stroll', 16], ['stalk', 6]];
const RESTS = new Set(['sleep', 'loaf', 'sit', 'wash', 'itch']), BUSY = new Set(['flee', 'arch', 'hide']);
const ENOUGH = 9;                                        // seconds of stroking before the tail says that will do

export class Cats extends Dogs {
  born(a, seed = this.dice()) {
    Object.assign(a, { seed, temper: (seed * 5.37) % 1, trust: 0, posture: 'sit', act: 'sit', going: 0, wag: 0, mouth: 0, eyes: null, keen: 0.2, fright: 0, cross: 0, mood: new Mood('cat'), sense: this.dice() * 0.3, look: lookOf(seed) });
    this.rest(a, this.dice() < 0.55 ? 'sleep' : 'loaf', this.between(4, 50)); return a;
  }

  rest(a, act, time) { a.act = act; a.goal = null; a.wait = time; a.nap = act !== 'sleep' ? act : ['curl', 'curl', 'side', 'doze'][Math.floor(this.dice() * 4)]; }

  next(a) {
    if (a.then) { const [act, time] = a.then; a.then = null; return this.rest(a, act, time); }
    if (a.act === 'sleep') { a.act = 'stretch'; a.wait = 2.4; return; }                       // on waking, always
    let roll = this.dice() * IDLE.reduce((sum, [, w]) => sum + w, 0), pick = IDLE[0]; for (const it of IDLE) { pick = it; roll -= it[1]; if (roll <= 0) break; }
    const [act, , least, most] = pick;
    if (act === 'stalk') { const prey = (this.prey?.() || []).find(b => Math.hypot(b.x - a.x, b.z - a.z) < 9 && Math.hypot(b.x - a.x, b.z - a.z) > 2.4), q = prey ? Math.atan2(prey.x - a.x, prey.z - a.z) : 0, to = prey && this.way(a, prey.x - Math.sin(q) * 1.7, prey.z - Math.cos(q) * 1.7); if (to) { a.prey = prey; return this.go(a, to, PACE.stroll * 0.7, 'stalk', ['watch', 5]); } return this.rest(a, 'sit', this.between(5, 12)); }
    if (act === 'stroll') { const to = this.spot(a, 6); if (to) return this.go(a, to, PACE.stroll, 'stroll'); return this.rest(a, 'sit', 4); }
    if (this.road(a.x, a.z) > -0.35) { const to = this.spot(a, 6); if (to) return this.go(a, to, PACE.trot, 'stroll', [act, this.between(least, most)]); }
    this.rest(a, act, this.between(least, most));
  }

  /// Away from (x, z), as fast as it goes.
  bolt(a, x, z, far, after = ['hide', 5]) {
    const q = Math.atan2(a.x - x, a.z - z);
    for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 2]) { const to = this.way(a, a.x + Math.sin(q + turn) * far, a.z + Math.cos(q + turn) * far); if (to && Math.hypot(to[0] - x, to[1] - z) > Math.hypot(a.x - x, a.z - z)) { this.go(a, to, PACE.run, 'flee', after); a.fright = 0.6; a.keen = 1; return true; } }
    return false;
  }

  say(a, what, near) { const now = this.story.now; if (now < (a.quiet || 0)) return; a.quiet = now + this.between(3500, 9000); a.mouth = 1; if (near < 24) this.story.sound?.play?.(what, 560 + 260 * a.seed + (a.look.build === 'anak' ? 320 : 0), 1 - near / 26); }

  notice(a, near, now) {
    const s = this.story, you = s.s, ride = s.drive?.riding?.m, asleep = a.act === 'sleep';
    for (const w of [ride && { x: ride.x, z: ride.z, v: Math.abs(ride.v) }, ...(s.w.traffic?.close || []).filter(it => it.px !== undefined && !it.free).map(it => ({ x: it.px, z: it.pz, v: it.speed }))]) if (w && w.v > 1.5 && Math.hypot(w.x - a.x, w.z - a.z) < 1.6 + w.v * 0.22 && a.act !== 'flee') { this.bolt(a, w.x, w.z, 5); return; }
    // a dog that is up, too near: back up, every hair on end; then away
    for (const b of this.foes?.() || []) { const d = Math.hypot(b.x - a.x, b.z - a.z); if (d < 3.6 && b.act !== 'sleep' && !BUSY.has(a.act) && (a.dared || 0) < now) { a.dared = now + 22000; a.goal = null; a.act = 'arch'; a.wait = 2.6; a.at = [b.x, b.z]; a.fright = 1; a.keen = 1; this.say(a, 'hiss', near); return; } }
    if (ride || BUSY.has(a.act)) return;
    if (s.running && s.moving && near < 3.2 && a.trust < 0.7) { this.bolt(a, you.x, you.z, 6); return; }
    if (near < 10 && s.city?.table?.now && !asleep && a.act !== 'beg' && !a.goal && a.temper > 0.3) { const q = Math.atan2(a.x - you.x, a.z - you.z), to = this.way(a, you.x + Math.sin(q) * 1.1, you.z + Math.cos(q) * 1.1); if (to) this.go(a, to, PACE.trot, 'greet', ['beg', 12]); else if (near < 1.7) { a.act = 'beg'; a.wait = 12; } return; }
    if (near < 5.5 && !asleep && (a.metAt || -1e9) < now - 40000) {
      a.metAt = now;
      if (a.trust > 0.3 || a.temper > 0.55) { this.come(a); return; }
      if (!a.goal) { a.act = 'watch'; a.wait = 6; a.prey = null; }
    }
    if (near < 1.5 && !asleep && a.trust < 0.25 && a.temper < 0.42 && s.moving && !a.goal) { const q = Math.atan2(a.x - you.x, a.z - you.z), to = this.way(a, a.x + Math.sin(q) * 3, a.z + Math.cos(q) * 3); if (to) { this.go(a, to, PACE.trot, 'shy', ['sit', 9]); a.keen = 0.9; } }
    if (asleep && near < 1.6 && s.moving) { a.act = 'loaf'; a.wait = 6; a.keen = 0.6; }
  }

  /// To the visitor's legs, and round them.
  come(a) { const you = this.story.s, q = Math.atan2(a.x - you.x, a.z - you.z), to = this.way(a, you.x + Math.sin(q) * 0.62, you.z + Math.cos(q) * 0.62); if (to) this.go(a, to, PACE.trot, 'greet', ['rub', 7]); else { a.act = 'rub'; a.wait = 5; } }

  /// A cat says it by itself: what it is told only makes its eyes wide and its coat stand up.
  express(a, dt, now) { const m = a.mood; if (m.fear > 0.3) a.fright = Math.max(a.fright, m.fear * 0.9); a.keen = Math.max(a.keen, m.keen); }
  hear(a, kind, x, z, d) {
    const h = HEARD[kind]; if (!h || d > h.r || a.held > 0 || a.wait > 90) return; const near = 1 - 0.6 * d / h.r; a.mood.feel('keen', h.keen * near).feel('fear', h.fear * near);
    if (a.act === 'sleep' && d > h.r * 0.4) return; if (a.mood.fear > 0.3 && !BUSY.has(a.act)) this.bolt(a, x, z, 6); else if (!a.goal && a.act !== 'arch') { a.act = 'watch'; a.prey = null; a.wait = 3; }
  }
  beckon(a, near) { if (a.act === 'sleep' || a.held > 0 || a.wait > 90) return; a.mood.feel('keen', 1); if (a.trust > 0.3 && near < 7) this.come(a); else if (!a.goal) { a.act = 'watch'; a.prey = null; a.wait = 4; } }

  live(a, dt, near, now) {
    const s = this.story, you = s.s, t = now / 1000, face = (x, z, by = 3.2) => { a.heading += clamp(wrap(Math.atan2(x - a.x, -(z - a.z)) - a.heading), -by * dt, by * dt); };
    const eye = (x, z, high) => { const d = Math.hypot(x - a.x, z - a.z) || 1, side = -wrap(Math.atan2(x - a.x, -(z - a.z)) - a.heading); a.eyes = Math.abs(side) < 2 ? [clamp(side, -1.2, 1.2), clamp(-Math.atan2(high - 0.24, d) * 0.9, -0.85, 0.5)] : null; a.side = clamp(side, -1, 1); }, slow = v => { a.going += clamp(v - a.going, -9 * dt, 7 * dt); };
    a.mouth = Math.max(0, a.mouth - dt * 2.4); a.fright = Math.max(0, a.fright - dt * 0.35); a.keen = Math.max(0.12, a.keen - dt * 0.12); a.cross = Math.max(0, a.cross - dt * 0.05); a.brisk = 0; a.squint = 0; a.trusts = a.trust > 0.4 && near < 4; a.wag = a.cross > 0.35 ? a.cross : 0;
    if (a.held > 0) {                                                   // someone is stroking it: it leans into the hand, until it has had enough
      a.held -= dt; a.goal = null; slow(0); a.cross = Math.min(1, a.cross + dt * (0.05 + 1 / ENOUGH * (1.35 - a.trust))); a.trust = Math.min(1, a.trust + dt * 0.05); a.act = 'rub'; a.wait = 2; face(you.x, you.z, 1.2);
      a.posture = a.cross > 0.6 ? 'stand' : a.trust > 0.75 ? 'belly' : a.temper < 0.5 ? 'sit' : 'proud'; a.squint = a.cross > 0.5 ? 0.1 : 0.85; a.tilt = a.cross > 0.5 ? 0 : 0.22 * Math.sin(t * 1.7); a.wag = a.cross > 0.45 ? 1 : 0.12; a.keen = a.cross > 0.6 ? 0.7 : 0.1; a.eyes = [0, -0.35];
      if (a.cross >= 1) { a.held = 0; a.fright = 0.35; this.say(a, 'hiss', near); this.bolt(a, you.x, you.z, 2.6, ['wash', 9]); a.pace = PACE.trot; a.trust = Math.max(0, a.trust - 0.12); }
      return true;
    }
    a.tilt = 0;
    if (a.wait > 90) { a.goal = null; slow(0); a.posture = 'sit'; a.wait -= dt; return false; }              // told to stay
    if (!a.placed && (s.kerb?.(a.x, a.z) ?? null) !== null) { a.placed = true; if (this.road(a.x, a.z) > -0.35) { const to = this.spot(a, 8); if (to) [a.x, a.z] = to; } }
    if ((a.sense -= dt) <= 0) { a.sense = 0.22; if (near < 60) this.notice(a, near, now); }
    if (a.goal) {
      const dx = a.goal[0] - a.x, dz = a.goal[1] - a.z, d = Math.hypot(dx, dz), off = Math.abs(wrap(Math.atan2(dx, -dz) - a.heading));
      face(a.goal[0], a.goal[1], a.pace > 3 ? 9 : 5); slow(Math.min(a.pace, 0.2 + d * 2.6) * (off > 1.2 ? 0.25 : off > 0.5 ? 0.6 : 1));
      a.posture = a.act === 'greet' ? 'proud' : a.act === 'stalk' ? 'stalk' : a.act === 'shy' ? 'shy' : 'walk'; a.eyes = null;
      if (a.act === 'stalk' && a.prey) { eye(a.prey.x, a.prey.z, 0.2); a.keen = 1; a.wag = 0.25; }
      if (a.act === 'greet') { eye(you.x, you.z, 1.4); if (this.dice() < dt * 0.35) this.say(a, 'meow', near); }
      const x = a.x + Math.sin(a.heading) * a.going * dt, z = a.z - Math.cos(a.heading) * a.going * dt, by = Math.hypot(x - you.x, z - you.z);
      if (d < 0.16) a.goal = null;
      else if (!this.free(a, x, z) || by < 0.42 && by < Math.hypot(a.x - you.x, a.z - you.z)) { a.going = 0; a.stuck = (a.stuck || 0) + dt; if (a.stuck > 0.5) { a.goal = null; a.stuck = 0; } }
      else { a.x = x; a.z = z; a.stuck = 0; }
      if (!a.goal) { if (a.then) { const [act, time] = a.then; a.then = null; a.act = act; a.wait = time; a.nap = act; } else { a.act = 'sit'; a.wait = this.between(2, 6); } }
      return near < 40;
    }
    a.wait -= dt; a.eyes = null;
    if (a.act === 'rub' && near < 1.6 && !(a.wait < 0)) {                   // round and round the legs
      const q = Math.atan2(a.x - you.x, a.z - you.z) + dt * 1.15 * (a.seed < 0.5 ? 1 : -1), x = you.x + Math.sin(q) * 0.5, z = you.z + Math.cos(q) * 0.5;
      if (!s.moving && this.free(a, x, z)) { a.heading += clamp(wrap(Math.atan2(x - a.x, -(z - a.z)) - a.heading), -6 * dt, 6 * dt); a.x += clamp(x - a.x, -0.55 * dt, 0.55 * dt); a.z += clamp(z - a.z, -0.55 * dt, 0.55 * dt); slow(0.42); } else slow(0);
      a.posture = 'proud'; a.squint = 0.6; a.trust = Math.min(1, a.trust + dt * 0.012); a.tilt = 0.15 * Math.sin(t * 1.4); if (this.dice() < dt * 0.25) this.say(a, 'meow', near);
      return true;
    }
    slow(0); a.posture = a.act === 'sleep' ? a.nap : { loaf: 'loaf', wash: 'wash', itch: 'itch', stretch: 'bow', arch: 'arch', hide: 'flat', beg: 'sit', watch: a.prey ? 'stalk' : 'sit', sit: 'sit', rub: 'sit' }[a.act] || 'stand';
    if (a.act === 'arch') { a.brisk = 10; a.fright = 1; a.keen = 1; face(...a.at, 6); eye(...a.at, 0.5); if (a.mouth < 0.2) a.mouth = 0.5; if (a.wait <= 0) { if (!this.bolt(a, ...a.at, 7)) this.rest(a, 'sit', 5); return true; } }
    else if (a.act === 'hide') { eye(you.x, you.z, 1.2); a.keen = 1; }
    else if (a.act === 'beg') { face(you.x, you.z); eye(you.x, you.z, 1.1); a.keen = 0.75; if (this.dice() < dt * 0.4) this.say(a, 'meow', near); }
    else if (a.act === 'watch') { const o = a.prey || you; face(o.x, o.z); eye(o.x, o.z, a.prey ? 0.2 : 1.4); a.keen = 0.95; a.wag = a.prey ? 0.35 : 0; if (a.prey && a.wait < 0.6) { a.prey.fright = 1; a.prey = null; } }
    else if (a.act !== 'sleep' && a.posture !== 'wash' && a.posture !== 'itch' && a.posture !== 'bow') { if (near < 7) eye(you.x, you.z, 1.4); else { const q = Math.sin(now / 3100 + a.seed * 31) * 1.2; a.eyes = [Math.abs(q) > 0.5 ? clamp(q, -0.9, 0.9) : 0, 0.02]; } }
    if (a.wait <= 0 && !a.goal) this.next(a);
    return near < 30 && (a.act !== 'sleep' || near < 10);
  }

  /// How it is, in a few words, for whoever bends down to it.
  feels(a) { return a.act === 'arch' || a.fright > 0.5 ? 'terrified' : a.cross > 0.45 ? 'has had enough' : a.act === 'sleep' ? 'asleep' : a.trust > 0.6 ? 'purring' : a.act === 'hide' || a.keen > 0.8 ? 'on its guard' : a.trust > 0.2 ? 'curious' : 'keeping an eye on you'; }
}
