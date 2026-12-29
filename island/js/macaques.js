// The macaques of Bali, for the Island Story: what one sees of them, and what they do with their day. Their body is
// macaqueform.js, their posture macaquemotion.js; the kennel (kennel.js) keeps and draws them as it does the dogs.
//
// A troop sits about the place it belongs to: one eats, two go through each other's hair, a young one chases another. They
// see everything: somebody who comes too close is stared at, brows up; a male opens his mouth, the others draw their lips
// back and move off; whoever runs or drives at them sees them bound away, and the young ones into their mother's arms. They
// feel more than any other animal here (instinct.js), and it is all in the face: brows, lips, a head held to one side. To
// somebody who keeps still long enough a nosy one comes by itself, sits down in front of them, and holds out its hand.

import { COMMON } from './renderer.js';
import { FLAT_FS, HAIR, LIGHT, flatOf, skinned } from './kennel.js';
import { BONES, REST, littered } from './macaqueform.js';
import { Body } from './macaquemotion.js';
import { HEARD, Mood } from './instinct.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

// ------------------------------------------------------------------------------------------------------ the coat
/// Olive grey over the back, each hair ringed with straw; pale below; the skin of the face. They differ by a shade or two.
const COATS = [['#544d45', '#766857', '#a39c94', '#a07a68'], ['#5f564c', '#80705d', '#aba49b', '#aa8472'], ['#4b463f', '#6b5f50', '#98928a', '#8f6c5c'], ['#594c41', '#79654f', '#a1968a', '#a07a66']].map(c => c.map(rgb));
const FRUIT = [['#c8322b', 1], ['#e3b52c', 1], ['#8fae3a', 1], ['#e8dcc0', 1]].map(([c]) => rgb(c));

const SKIN = skinned(BONES);
const VS = SKIN + `
uniform vec3 uFood;
out vec3 vWorld, vNormal, vRest, vRestN, vLay, vComb, vCard;
out float vUp;
flat out int vKind;
void main() {
  vKind = int(aKind + 0.5); vCard = vec3(0.0);
  float up = uShells > 0.5 ? (float(gl_InstanceID) + 1.0) / uShells : 0.0, fur = vKind == 0 ? max(aNormal.w, 0.0) * 0.06375 : 0.0;
  if (uShells > 0.5 && vKind > 0 || vKind == 7 && uFood.x < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  if (vKind == 6) { int code = int(aNormal.w * 127.0 + 0.5); vCard = vec3(float(code & 1), float((code >> 1) & 3) * 0.5, float(code >> 3)); }
  vec3 n = normalize(aNormal.xyz), p = aPos + (n * (0.55 - 0.15 * up) + aLay.xyz * 0.85 * up) * fur * up;
  vec4 a = row(0), b = row(1), c = row(2), q = vec4(p, 1.0);
  vWorld = uAt + vec3(dot(a, q), dot(b, q), dot(c, q));
  vNormal = vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n));
  vComb = vec3(dot(a.xyz, aLay.xyz), dot(b.xyz, aLay.xyz), dot(c.xyz, aLay.xyz));
  vRest = aPos; vRestN = n; vLay = aLay.xyz; vUp = up;
  gl_Position = uViewProj * vec4(vWorld, 1.0);
}`;
const FS = COMMON + `
in vec3 vWorld, vNormal, vRest, vRestN, vLay, vComb, vCard;
in float vUp;
flat in int vKind;
uniform vec3 uA, uB, uC, uFace, uFood;
uniform vec2 uGaze;
uniform float uSeed, uShells, uLid, uMuzzle, uFloor, uFlush;
out vec4 outColor;
${HAIR}/// The bare skin of the face, as furAt has it: 1 inside.
float bareFace(vec3 p) {
  float a = abs(p.x), wide = 0.0275 + 0.004 * smoothstep(0.450, 0.470, p.y), top = 0.4885 - 0.10 * max(0.0, a - 0.012);
  return smoothstep(0.243, 0.252, p.z) * (1.0 - smoothstep(wide - 0.003, wide + 0.003, a)) * (1.0 - smoothstep(top - 0.002, top + 0.003, p.y));
}
vec3 coat(vec3 p, vec3 n) {
  float big = blot(p * 11.0 + uSeed * 31.0), side = abs(p.x), small = blot(p * 60.0 + uSeed * 11.0);
  bool head = p.z > 0.17 && p.y > 0.41, tail = p.z < -0.255;
  vec3 c = mix(uA, uB, 0.25 + 0.35 * big);
  c = mix(c, uA * 0.78, 0.55 * smoothstep(0.375, 0.400, p.y) * smoothstep(0.035, 0.012, side) * (head ? 0.0 : 1.0));                 // darker down the spine
  float limb = smoothstep(0.255, 0.16, p.y), under = tail ? smoothstep(0.1, -0.6, n.y) : smoothstep(0.315, 0.275, p.y + (big - 0.5) * 0.03) * smoothstep(0.25, -0.35, n.y) * (1.0 - limb);
  under = max(under, limb * smoothstep(0.1, -0.7, n.x * sign(p.x)) * 0.6);                                                            // the inside of the limbs
  if (head) { c = mix(c, uB * 0.86, smoothstep(0.492, 0.512, p.y)); under = max(under, 0.75 * smoothstep(0.482, 0.462, p.y) * smoothstep(0.185, 0.215, p.z)); }        // a warm cap, grey whiskers
  c = mix(c, uC, clamp(under, 0.0, 1.0) * 0.85);
  c = mix(c, vec3(dot(c, vec3(0.33))) * vec3(0.98, 0.95, 0.90), 0.45 * limb + (tail ? 0.35 : 0.0));
  return c * (0.90 + 0.2 * small);
}
void main() {
  vec3 N = normalize(vNormal), V = normalize(uEye - vWorld), L = normalize(uSunDir), H = normalize(L + V), albedo;
  float rough = 0.8, gloss = 0.0, shine = 0.0, hollow = 1.0, side = vRest.x < 0.0 ? -1.0 : 1.0, through = 0.0, a_ = abs(vRest.x), reach = 0.262 + (vRest.z - 0.262) / uMuzzle;
  bool furry = false;
  if (vKind == 6) {                                                       // a lock: a few strands, each its own length, tapering
    float x = vCard.x * 6.0 + 0.45 * sin(vCard.y * 2.6 + vCard.z * 2.1), cell = floor(x), r = hash31(vec3(cell, vCard.z, 3.0)), w = fwidth(x), tip = 0.55 + 0.45 * r;
    float thin = 0.50 * (1.0 - pow(min(vCard.y / tip, 1.0), 1.7)), off = abs(fract(x) - 0.5 + (r - 0.5) * 0.4 * vCard.y);
    if (w < 1.0 ? off > max(thin, 0.36 * w * step(vCard.y, tip)) : abs(vCard.x - 0.5) > 0.5 * (1.0 - vCard.y)) discard;
    if (dot(N, V) < 0.0) N = -N;
    furry = true; hollow = mix(0.62, 1.10, vCard.y); shine = 1.0;
    albedo = coat(vRest, vRestN) * mix(0.74, 1.0, smoothstep(0.0, 0.35, vCard.y)) * mix(vec3(1.0), vec3(1.22, 1.14, 0.94), smoothstep(0.45, 0.7, vCard.y) * (1.0 - smoothstep(0.8, 1.0, vCard.y))) * (0.88 + 0.24 * r);
  } else if (vKind == 1) {                                                // the eye: amber, its white hardly seen, a pale lid
    vec3 rel = (vRest - vec3(side * ${REST.eye[0]}, ${REST.eye[1]}, ${REST.eye[2]})) / 0.0098;
    float along = abs(rel.x + side * 0.05), top = mix(0.47 - 0.42 * along * along, -0.62, uLid), low = -0.44 + 0.40 * along * along;
    if (rel.y > top || rel.y < low) { albedo = mix(uFace, vec3(0.86, 0.75, 0.68), rel.y > top ? 0.55 : 0.15) * (0.9 + 0.1 * blot(vRest * 500.0)); hollow = 0.92; float edge = min(abs(rel.y - top), abs(rel.y - low)); albedo *= mix(0.42, 1.0, smoothstep(0.0, 0.14, edge)); }
    else {
      float c = dot(normalize(rel), normalize(vec3(uGaze.x, uGaze.y, 0.92)));
      albedo = mix(vec3(0.30, 0.22, 0.17), vec3(0.45, 0.25, 0.08), smoothstep(0.76, 0.80, c)); albedo *= mix(0.45, 1.0, smoothstep(0.0, 0.035, abs(c - 0.78)));
      albedo *= 0.8 + 0.4 * smoothstep(0.80, 0.95, c); albedo = mix(albedo, vec3(0.012), smoothstep(0.945, 0.955, c)); albedo *= mix(0.55, 1.0, smoothstep(0.0, 0.35, top - rel.y));
      gloss = 1.0; rough = 0.06;
    }
  } else if (vKind == 2) { albedo = vec3(0.66, 0.30, 0.29); gloss = 0.2; rough = 0.35; hollow = 0.6; if (dot(N, V) < 0.0) N = -N; }
  else if (vKind == 4) { albedo = vec3(0.90, 0.86, 0.72); gloss = 0.35; rough = 0.25; hollow = 0.85; if (dot(N, V) < 0.0) N = -N; }
  else if (vKind == 7) { albedo = uFood * (0.8 + 0.4 * blot(vRest * 260.0)); gloss = 0.12; rough = 0.4; }
  else if (vKind == 3) { albedo = mix(uFace * vec3(0.80, 0.74, 0.70), uFace * 0.5, smoothstep(0.012, 0.0, length(vec2(vRest.y - 0.468, vRest.z - 0.212)))); through = 0.08; if (dot(N, V) < 0.0) N = -N; }
  else {
    float face = bareFace(vRest), paw = 1.0 - smoothstep(0.030, 0.062, vRest.y), pad = step(0.281, vRest.y) * step(vRest.y, 0.313) * step(vRest.z, -0.244), fine = blot(vRest * 420.0);
    bool jaw = vKind == 5; if (jaw) face = smoothstep(0.252, 0.262, vRest.z) * smoothstep(0.419, 0.424, vRest.y);
    vec3 c = coat(vRest, vRestN), skin = uFace * (0.90 + 0.2 * fine);
    skin = mix(skin, skin * vec3(1.10, 1.06, 1.03), smoothstep(0.012, 0.0, abs(length(vec2(a_ - 0.0146, (vRest.y - 0.4712) * 1.2)) - 0.013)));                    // paler about the eyes
    skin = mix(skin, skin * vec3(0.80, 0.78, 0.80), smoothstep(0.283, 0.300, reach) * 0.55);                                                                     // greyer on the muzzle
    skin = mix(skin, skin * vec3(1.12, 0.86, 0.82), uFlush * smoothstep(0.018, 0.0, length(vec2(a_ - 0.022, vRest.y - 0.460))));
    float hole = length(vec2(a_ - 0.0036 - (vRest.y - 0.4545) * 0.75, (vRest.y - 0.4562) * 0.62)); if (!jaw && reach > 0.3045) hollow *= mix(0.12, 1.0, smoothstep(0.0009, 0.0020, hole));        // two slits for a nose
    hollow *= mix(1.0, 0.80 + 0.20 * smoothstep(0.0, 0.004, abs(vRest.y - 0.4775 - 0.004 * sin(a_ * 420.0))), face * step(0.474, vRest.y));                                                 // the folds of the brow
    float lip = jaw ? smoothstep(0.4365, 0.4395, vRest.y) : smoothstep(0.4400, 0.4372, vRest.y) * step(0.285, reach); skin = mix(skin, skin * vec3(0.70, 0.52, 0.50), lip * 0.8);
    if (!jaw && vRest.z > 0.262 && vRest.y < 0.4400 && vRestN.y < -0.72 || jaw && vRestN.y > 0.55 && reach < 0.2965) { skin = vec3(0.34, 0.13, 0.13); hollow = 0.55; gloss = 0.15; face = 1.0; }                          // the mouth inside
    float grey = dot(uFace, vec3(0.33)); vec3 hand = mix(vec3(0.47, 0.42, 0.40), vec3(0.74, 0.62, 0.57), smoothstep(0.1, -0.7, vRestN.y)) * grey * (0.80 + 0.40 * fine);
    bool finger = vRest.z > 0.146 || vRest.z < -0.02 && vRest.z > -0.118; if (paw > 0.5 && finger) { hollow *= mix(0.42, 1.0, smoothstep(-0.25, 0.55, vRestN.y)) * mix(0.55, 1.0, smoothstep(0.95, 0.55, abs(vRestN.x))); hand *= 1.0 - 0.12 * smoothstep(0.6, 0.95, sin(vRest.z * 620.0)); }        // the gaps between the fingers, the creases over the joints
    skin = mix(skin, hand, paw); skin = mix(skin, vec3(0.50, 0.42, 0.39) * (0.8 + 0.4 * fine), pad);
    float naked = max(max(face, paw), pad); furry = naked < 0.5; albedo = mix(c, skin, smoothstep(0.25, 0.75, naked));
    if (jaw && !furry) furry = false; if (!furry) { if (uShells > 0.5) discard; if (gloss < 0.01) { gloss = 0.10; rough = 0.5; } N = normalize(N + (fine - 0.5) * 0.25); }
  }
  if (furry && vKind != 6) {
    float hair = hairs(vRest, normalize(vLay + 1e-4)); if (uShells < 0.5) hair = mix(hair, 0.55, smoothstep(0.0016, 0.0060, length(fwidth(vRest))));       // from afar a coat, not dots
    if (uShells > 0.5) { if (hair < vUp * 1.02) discard; hollow = mix(0.60, 1.10, vUp); albedo *= mix(vec3(1.0), vec3(1.18, 1.10, 0.92), smoothstep(0.4, 0.8, vUp) * (1.0 - smoothstep(0.85, 1.0, vUp))); }
    else hollow = 0.72 + 0.30 * hair;
    albedo *= 0.84 + 0.32 * hair; N = normalize(N + normalize(vComb + 1e-4) * (hair - 0.5) * 0.5); shine = 1.0;
  }
${LIGHT}  outColor = vec4(finish(col, vWorld), 1.0);
}`;

const MUZZLE = { jantan: 1.10, betina: 0.94, anak: 0.74 }, SIZE = { jantan: 1.16, betina: 0.98, anak: 0.70 };
/// How one looks, always the same for the same number.
export function lookOf(seed, build) {
  const own = k => { const v = Math.sin(seed * 713.1 + k * 51.7) * 43758.5; return v - Math.floor(v); }, [a, b, c, face] = COATS[Math.floor(own(1) * COATS.length)];
  return { build, a, b, c, face: face.map(v => v * (0.9 + 0.2 * own(2))), seed: own(3), size: SIZE[build] * (0.95 + 0.1 * own(4)), food: FRUIT[Math.floor(own(5) * FRUIT.length)] };
}

/// What the kennel has to know of them.
export const MACAQUES = {
  name: 'macaque', shaders: [VS, FS], flat: [flatOf(SKIN), FLAT_FS], make: littered, tall: 0.25, reach: 1.1, locks: mobile => (mobile ? 4 : 6.5), hair: (away, mobile) => (away < (mobile ? 4.5 : 8) ? (mobile ? 6 : away < 3.5 ? 14 : 9) : 0),
  pose(a, dt, ground) {
    a.look ||= lookOf(a.seed ?? 0.37, a.build || 'betina'); a.body ||= new Body(a.look.seed);
    a.body.pose({ x: a.x, z: a.z, heading: a.heading, size: a.look.size, posture: a.posture || 'sit', speed: a.going || 0, look: a.eyes || null, face: a.face, smack: a.smack, reach: a.touch || null, brisk: a.brisk || 0, moods: a.moods, tilt: a.tilt || 0, holds: a.held > 0 || !!a.treat, y: a.up || 0 }, dt, ground);
  },
  dress(gl, p, a, now) {
    const l = a.look, blink = (now / 1000 + l.seed * 9) % 3.7 < 0.12 ? 1 : 0, still = Math.sin(now / 900 + l.seed * 40);
    gl.uniform3fv(p.at('uA'), l.a); gl.uniform3fv(p.at('uB'), l.b); gl.uniform3fv(p.at('uC'), l.c); gl.uniform3fv(p.at('uFace'), l.face); gl.uniform3fv(p.at('uFood'), a.posture === 'eat' && !a.going && (!a.loot || a.loot === 'snack') ? l.food : [-1, 0, 0]);
    gl.uniform1f(p.at('uSeed'), l.seed); gl.uniform1f(p.at('uMuzzle'), MUZZLE[l.build]); gl.uniform1f(p.at('uLid'), Math.max(a.body.lid, blink)); gl.uniform1f(p.at('uFlush'), a.flush = (a.flush ?? 0.25) + ((a.face?.brow > 0.5 || a.moods?.anger > 0.4 ? 0.95 : a.moods?.fear > 0.4 ? 0.05 : 0.25) - (a.flush ?? 0.25)) * 0.06);
    gl.uniform2f(p.at('uGaze'), clamp((a.gaze || 0) * 0.5 + 0.10 * Math.round(still), -0.35, 0.35), a.posture === 'eat' || a.posture === 'pick' ? -0.22 : 0.02);
  },
};

// ------------------------------------------------------------------------------------------------------- the day
export const PACE = { walk: 0.72, trot: 1.5, bound: 3.6 };
/// What one left to itself does next: how likely, for how long (seconds).
const IDLE = [['sit', 20, 5, 14], ['eat', 24, 9, 26], ['forage', 12, 5, 12], ['itch', 8, 2.2, 4.5], ['hunch', 9, 12, 30], ['yawn', 3, 1.9, 2.3], ['groom', 26], ['stroll', 14], ['chase', 7]];
const BUSY = new Set(['flee', 'threat', 'slap', 'fear', 'retreat', 'hug', 'ask', 'come', 'stalk', 'snatch', 'keep', 'trade']);      // the last four: thieves.js
const PATIENCE = 4, NOSY = 0.45;                          // seconds somebody keeps still before one comes to look; which of them do

export class Troop {
  constructor(story, dice = Math.random) { this.story = story; this.dice = dice; this.pack = []; }

  between(a, b) { return a + this.dice() * (b - a); }

  /// The n-th of a troop: a male, then females, and one in three a young one.
  born(a, n, seed = this.dice()) {
    Object.assign(a, { seed, build: n % 7 === 0 ? 'jantan' : n % 3 === 2 ? 'anak' : 'betina', posture: 'sit', act: 'sit', going: 0, eyes: null, gaze: 0, face: null, sense: this.dice() * 0.3, nerve: 0, cross: 0, tilt: 0, nosy: (seed * 6.13) % 1, mood: new Mood('monkey'), wait: this.between(2, 9), goal: null, with: null });
    this.pack.push(a); return a;
  }

  free(a, x, z) { const s = this.story; return s.land(x, z) && !s.w.solid(x, z) && Math.abs(s.w.ground(x, z) - s.w.ground(a.x, a.z)) < 0.6; }
  /// As far towards (x, z) as it gets in a straight line, or nothing.
  way(a, x, z) {
    const dx = x - a.x, dz = z - a.z, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.4)); let got = null;
    for (let k = 1; k <= n; k++) { const p = [a.x + dx * k / n, a.z + dz * k / n]; if (!this.free(a, ...p)) break; got = p; }
    return got && Math.hypot(got[0] - a.x, got[1] - a.z) > 0.5 ? got : null;
  }
  spot(a, reach) {
    for (let k = 0; k < 8; k++) { const q = this.dice() * TAU, d = this.between(1.2, reach), x = a.x + Math.cos(q) * d, z = a.z + Math.sin(q) * d; if (Math.hypot(x - a.home[0], z - a.home[1]) > a.r && Math.hypot(x - a.home[0], z - a.home[1]) > Math.hypot(a.x - a.home[0], a.z - a.home[1])) continue; const to = this.way(a, x, z); if (to) return to; }
    return null;
  }

  part(a) { const o = a.with; a.with = null; a.touch = null; if (o && o.with === a) { o.with = null; o.touch = null; if (!BUSY.has(o.act)) this.rest(o, 'sit', this.between(2, 6)); } }
  rest(a, act, time) { a.act = act; a.goal = null; a.wait = time; }
  go(a, to, pace, act, then = null) { a.goal = to; a.pace = pace; a.act = act; a.wait = 0; a.then = then; }

  next(a) {
    if (a.plan) { const [act] = a.then || [a.plan]; a.then = null; return this.rest(a, act, 1e9); }            // it is up to something (thieves.js)
    if (a.act === 'ask' && !(a.held > 0)) a.mood.feel('sad', 0.6);                             // nobody took its hand
    if (a.then) { const [act, time, other] = a.then; a.then = null; if (act === 'hug') { if (this.hold(a, other, time)) return; return this.rest(a, 'fear', 1.5); } if (act !== 'groom') return this.rest(a, act, time); if (this.sitBy(a, other, time)) return; }
    this.part(a); if (a.mood.fear > 0.4) return this.rest(a, a.seed < 0.5 ? 'sit' : 'upright', this.between(2, 4));       // not yet
    const often = ([what, w]) => (what !== 'chase' ? w : a.build === 'anak' ? w * 4 : 0);                         // the young play
    let dice = this.dice() * IDLE.reduce((n, it) => n + often(it), 0), pick = IDLE[0]; for (const it of IDLE) { pick = it; dice -= often(it); if (dice <= 0) break; }
    const [act, , least, most] = pick, others = this.pack.filter(b => b !== a && !b.with && !b.goal && !BUSY.has(b.act) && Math.hypot(b.x - a.x, b.z - a.z) < 9);
    if (act === 'groom' && others.length) {
      const b = others.reduce((m, o) => (Math.hypot(o.x - a.x, o.z - a.z) < Math.hypot(m.x - a.x, m.z - a.z) ? o : m)), to = this.behind(a, b);
      if (to) { a.with = b; b.with = a; b.wait = Math.max(b.wait, 25); b.act = 'sit'; return this.go(a, to, PACE.walk, 'stroll', ['groom', this.between(14, 38), b]); }
    }
    if (act === 'chase' && a.build === 'anak') { const b = others.find(o => o.build === 'anak'), run = b && this.spot(b, 6); if (run) { this.go(b, run, PACE.bound * 0.8, 'chase', ['sit', 2]); return this.go(a, [run[0] + 0.5, run[1] + 0.3], PACE.bound * 0.78, 'chase', ['sit', 3]); } }
    if (act === 'stroll' || act === 'chase' || act === 'groom') { const to = this.spot(a, 5); if (to) return this.go(a, to, PACE.walk, 'stroll'); return this.rest(a, 'sit', this.between(3, 8)); }
    this.rest(a, act, this.between(least, most));
  }

  /// Where to sit to go through somebody's hair: at its back.
  behind(a, b) { for (const q of [0, 0.7, -0.7, 1.4, -1.4]) { const h = b.heading + q, x = b.x - Math.sin(h) * 0.47, z = b.z + Math.cos(h) * 0.47; if (this.free(a, x, z)) { const to = this.way(a, x, z); if (to && Math.hypot(to[0] - x, to[1] - z) < 0.1) return to; } } return null; }
  sitBy(a, b, time) {
    if (!b || b.with !== a || Math.hypot(a.x - b.x, a.z - b.z) > 0.8) return false;
    a.heading = Math.atan2(b.x - a.x, -(b.z - a.z)); b.turnTo = a.heading; a.act = 'pick'; b.act = 'groomed'; a.wait = b.wait = time; a.goal = b.goal = null; return true;
  }

  /// The nearest grown female, for a young one that has had a fright: into her arms.
  mother(a) { return this.pack.filter(b => b !== a && b.build === 'betina' && b.act !== 'hug' && b.act !== 'ask' && b.with?.then?.[0] !== 'hug' && Math.hypot(b.x - a.x, b.z - a.z) < 12).sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z))[0] || null; }
  cling(a, time) {
    const b = this.mother(a); if (!b) return false;
    for (const q of [0, 0.7, -0.7, 1.5, -1.5, 2.6]) { const h = b.heading + q, x = b.x + Math.sin(h) * 0.26, z = b.z - Math.cos(h) * 0.26, to = this.free(a, x, z) && this.way(a, x, z); if (to && Math.hypot(to[0] - x, to[1] - z) < 0.16) { this.part(b); b.goal = null; b.then = null; a.with = b; b.with = a; this.rest(b, 'upright', 6); this.go(a, to, PACE.bound, 'flee', ['hug', time, b]); return true; } }
    return false;
  }
  hold(a, b, time) {
    if (!b || b.with !== a || Math.hypot(a.x - b.x, a.z - b.z) > 0.6) return false;
    a.turnTo = Math.atan2(b.x - a.x, -(b.z - a.z)); b.turnTo = a.turnTo + Math.PI; a.act = b.act = 'hug'; a.wait = b.wait = time; a.goal = b.goal = null; b.mood.feel('tender', 0.9); return true;
  }

  /// One cries out: all that are near sit up and look, and the timid grin.
  cry(a, x, z) {
    const now = this.story.now || 0; if (now < (this.cried || 0)) return; this.cried = now + 2500; const near = Math.hypot(a.x - this.story.s.x, a.z - this.story.s.z); if (near < 30) this.story.sound?.play?.('screech', 0.85 + 0.4 * a.seed, 1 - near / 34);
    for (const b of this.pack) if (b !== a && Math.hypot(b.x - a.x, b.z - a.z) < 9) this.hear(b, 'scream', x, z, Math.hypot(b.x - a.x, b.z - a.z));
  }
  hear(a, kind, x, z, d) {
    const h = HEARD[kind]; if (!h || d > h.r || a.held > 0) return; const near = 1 - 0.6 * d / h.r, m = a.mood; m.feel('keen', h.keen * near); m.feel(a.build === 'jantan' ? 'anger' : 'fear', (a.build === 'jantan' ? h.anger : h.fear) * near);
    if (BUSY.has(a.act) || a.goal || a.with?.then?.[0] === 'hug') return; this.part(a);          // a mother with a young one on its way to her waits for it
    if (m.fear > 0.6 && a.build === 'anak' && this.cling(a, this.between(5, 9))) return;
    if (m.fear > 0.8) { const q = Math.atan2(a.x - x, a.z - z), to = this.way(a, a.x + Math.sin(q) * 4, a.z + Math.cos(q) * 4); if (to) return this.go(a, to, PACE.bound, 'flee', ['fear', 2.5]); }
    this.rest(a, 'upright', this.between(2, 4)); a.turnTo = Math.atan2(x - a.x, -(z - a.z));
  }
  beckon(a, near) { a.mood.feel('keen', 1); if (!BUSY.has(a.act) && !a.goal && near > 1.9) { this.part(a); this.rest(a, 'upright', 3); a.turnTo = Math.atan2(this.story.s.x - a.x, -(this.story.s.z - a.z)); } }

  /// What it makes of the visitor and of what drives past, a few times a second.
  notice(a, near) {
    if (a.plan) return;
    const s = this.story, you = s.s, ride = s.drive?.riding?.m, rush = ride ? Math.abs(ride.v) > 1.5 : !!s.running, dx = you.x - a.x, dz = you.z - a.z;
    const still = !s.moving && !rush && !ride; if (still && near < 5) a.used = (a.used || 0) + 0.22; else if (s.moving || rush) a.used = 0;
    if (a.act === 'ask' || a.act === 'come') { if (!still && near < 3 && !(a.held > 0)) { this.rest(a, 'fear', 1.2); a.mood.feel('fear', 0.5); } return; }
    if (near < (rush ? 3.6 : a.build === 'jantan' ? 0.75 : 1.0) && a.act !== 'flee') {
      this.part(a); const l = Math.hypot(dx, dz) || 1; let to = null;
      for (const q of [0, 0.6, -0.6, 1.3, -1.3, 2.2]) { const c = Math.cos(q), n = Math.sin(q), x = -dx / l, z = -dz / l; to = this.way(a, a.x + (x * c - z * n) * (rush ? 7 : 3), a.z + (x * n + z * c) * (rush ? 7 : 3)); if (to && Math.hypot(to[0] - you.x, to[1] - you.z) > near + 0.4) break; }
      if (rush) { a.mood.feel('fear', 1); this.cry(a, you.x, you.z); if (a.build === 'anak' && this.cling(a, this.between(5, 9))) return; } else a.mood.feel('fear', 0.45);
      if (to) return this.go(a, to, rush ? PACE.bound : PACE.trot, 'flee', rush ? ['fear', 2.2] : ['sit', 4]);
    }
    if (near < 1.9 && !BUSY.has(a.act) && !a.goal && a.nerve <= 0) { this.part(a); a.nerve = this.between(6, 14); a.turnTo = Math.atan2(dx, -dz); a.used = 0;
      if (a.build !== 'jantan') { this.rest(a, 'fear', this.between(1.6, 2.8)); a.mood.feel('fear', 0.6); s.sound?.play?.('chatter', 1.1 + 0.3 * a.seed, 0.7); return; }
      a.cross = Math.min(3, a.cross + 1); a.mood.feel('anger', 0.4 + 0.2 * a.cross); a.nerve = 4;              // each time a little plainer: he stares; strikes the ground; comes at you, and stops
      if (a.cross > 2) { const l = Math.hypot(dx, dz) || 1, to = this.way(a, you.x - dx / l * 0.85, you.z - dz / l * 0.85); s.sound?.play?.('screech', 0.7, 0.9); if (to) return this.go(a, to, PACE.trot * 1.3, 'threat', ['slap', 1.8]); }
      s.sound?.play?.('chatter', 0.7, 0.8); return this.rest(a, a.cross > 1 ? 'slap' : 'threat', this.between(1.6, 2.8));
    }
    if (a.used > PATIENCE && a.nosy > NOSY && a.build !== 'jantan' && near > 1.1 && near < 5 && !a.goal && !BUSY.has(a.act) && (this.asked || 0) < (s.now || 0) && !this.pack.some(b => b.act === 'ask' || b.act === 'come')) {
      const l = Math.hypot(dx, dz) || 1, to = this.way(a, you.x - dx / l * 0.86, you.z - dz / l * 0.86); if (to) { this.asked = (s.now || 0) + 25000; this.part(a); a.mood.feel('keen', 1); return this.go(a, to, PACE.walk, 'come', ['ask', 11]); }
    }
    if (near < 4 && a.act === 'sit' && a.build === 'anak' && this.dice() < 0.02) this.rest(a, 'upright', this.between(1.5, 3));
  }

  /// One moment of one of them; answers whether anything moves near the visitor.
  step(a, dt, near, now) {
    a.mood.step(dt); a.cross = Math.max(0, a.cross - dt * 0.04); const busy = this.live(a, dt, near, now), m = a.moods = a.mood.shown, side = Math.sin(now / 1300 + a.seed * 50);
    if (a.act === 'hunch' || a.act === 'groomed') a.moods = null; else if (a.act === 'chase') m.joy = Math.max(m.joy, 0.8);
    a.tilt = !a.goal && m.keen > 0.3 && m.anger < 0.3 && a.eyes && Math.abs(side) > 0.2 ? 0.34 * Math.sign(side) : 0; if (m.tender > 0.45) a.smack = Math.sin(now / 900 + a.seed * 30) > 0;
    return busy;
  }

  live(a, dt, near, now) {
    if (a.held > 0) {                                                  // it has somebody by the hand
      a.held -= dt; a.goal = null; a.going = 0; a.act = 'ask'; a.posture = 'ask'; a.wait = 1; a.touch = null; a.face = null; a.brisk = 0; const off = wrap(Math.atan2(this.story.s.x - a.x, -(this.story.s.z - a.z)) - a.heading); a.heading += clamp(off, -2 * dt, 2 * dt);
      a.kept = (a.kept || 0) + dt; a.mood.ease('sad').feel('tender', 0.5 + a.kept / 6).feel('joy', 0.4); a.eyes = Math.sin(now / 1100) > -0.2 ? [0.12, 0.42] : [clamp(-off, -0.6, 0.6), -0.42]; a.gaze = 0; return true;                 // now at the hand, now up into the face
    }
    if (a.kept) {                                                     // and lets go, very pleased with itself
      a.kept = 0; a.used = 0; a.mood.feel('joy', 1); const you = this.story.s, q = Math.atan2(a.x - you.x, a.z - you.z), to = [0, 0.7, -0.7, 1.4].map(k => this.way(a, a.x + Math.sin(q + k) * 3, a.z + Math.cos(q + k) * 3)).find(Boolean); this.story.sound?.play?.('coo', 1.2, 0.9);
      if (to) this.go(a, to, PACE.bound * 0.7, 'chase', ['sit', 6]); else this.rest(a, 'sit', 6);
    }
    a.nerve = Math.max(0, a.nerve - dt); a.sense -= dt;
    if (a.sense <= 0) { a.sense = 0.22; this.notice(a, near); }
    const s = this.story, dx = s.s.x - a.x, dz = s.s.z - a.z, sees = near < 7 && a.act !== 'hunch' && a.act !== 'groomed' && a.act !== 'pick';
    const off = wrap(Math.atan2(dx, -dz) - a.heading), look = sees && Math.abs(off) < 1.5 && (near < 3 || Math.sin(now / 1700 + a.seed * 20) > 0.1); a.eyes = look ? [clamp(-off, -1.1, 1.1), clamp(-0.55 / Math.max(near, 0.8), -0.5, 0)] : null; a.gaze = look ? clamp(-off, -1, 1) : 0;       // it looks up, into the face
    if (a.averted) { a.eyes = [0.75 * Math.sign(off || 1), 0.12]; a.gaze = 0; }                 // anywhere but there
    if (a.goal) {
      const gx = a.goal[0] - a.x, gz = a.goal[1] - a.z, d = Math.hypot(gx, gz), way = Math.atan2(gx, -gz), turn = wrap(way - a.heading);
      a.heading += clamp(turn, -dt * 7, dt * 7); a.going += (a.pace * (Math.abs(turn) > 1.1 ? 0.25 : d < 0.4 ? clamp(d * 2.6, 0.3, 1) : 1) - a.going) * Math.min(1, dt * 7);
      const v = Math.min(a.going * dt, d), x = a.x + Math.sin(a.heading) * v, z = a.z - Math.cos(a.heading) * v;
      if (d < 0.07 || (a.stuck = this.free(a, x, z) ? 0 : (a.stuck || 0) + 1) > 6) { a.goal = null; a.going = 0; a.stuck = 0; this.next(a); } else if (!a.stuck) { a.x = x; a.z = z; }
      a.long = (a.long || 0) + dt; if (a.long > 14) { a.goal = null; a.going = 0; a.long = 0; this.part(a); this.rest(a, 'sit', 4); }
    } else {
      a.going = Math.max(0, a.going - dt * 9); a.long = 0;
      if (a.turnTo !== undefined) { const turn = wrap(a.turnTo - a.heading); a.heading += clamp(turn, -dt * 3.4, dt * 3.4); if (Math.abs(turn) < 0.03) a.turnTo = undefined; }
      if ((a.wait -= dt) <= 0) this.next(a);
    }
    a.posture = a.goal ? 'walk' : { stroll: 'sit', chase: 'sit', flee: 'sit', groom: 'sit', retreat: 'sit', come: 'sit', stalk: 'sit', keep: 'eat', trade: 'ask' }[a.act] || a.act;
    if (a.act === 'pick' && a.with) { const b = a.with, c = Math.cos(a.heading), n = Math.sin(a.heading), k = a.look?.size || 1, bx = b.x - Math.sin(b.heading) * 0.13 * k - a.x, bz = b.z + Math.cos(b.heading) * 0.13 * k - a.z; a.touch = [(-c * bx - n * bz) / k, 0.225 * (b.look?.size || 1) / k + 0.03, clamp((n * bx - c * bz) / k - 0.075, 0.12, 0.30)]; } else if (a.act === 'hug' && a.with) { const b = a.with, c = Math.cos(a.heading), n = Math.sin(a.heading), k = a.look?.size || 1, bx = b.x - a.x, bz = b.z - a.z; a.touch = [(-c * bx - n * bz) / k, 0.27 * (b.look?.size || 1) / k, (n * bx - c * bz) / k]; a.eyes = null; } else if (!a.plan) a.touch = null;
    if (a.act === 'ask' && this.dice() < dt * 0.35) this.story.sound?.play?.('coo', 1.1 + 0.3 * a.seed, 0.8);
    a.smack = a.act === 'pick' && Math.sin(now / 1300 + a.seed * 30) > 0.72;
    a.face = a.act === 'sit' && look && near < 2.6 ? { brow: 0.75 } : null; a.brisk = a.act === 'fear' || a.act === 'threat' || a.act === 'slap' ? 9 : 0;
    return near < 30;
  }
}
