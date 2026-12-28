// The dogs of Bali, for the Island Story: what one sees of them. Their skin comes from dogform.js, their posture from
// dogmotion.js. A coat is a few colours and where they lie on the body (tan, black and tan, brindle, white with patches),
// written in the shader, so that no two dogs need two meshes. Close by, the hair itself is drawn: the same skin again and
// again, a little further out each time, with fewer hairs left on each.

import { COMMON, frustum } from './renderer.js';
import { BONES, whelp } from './dogform.js';
import { Body } from './dogmotion.js';

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
/// a: the coat; b: the saddle; c: belly, legs' insides, muzzle. mark: how far down the saddle comes, brindle, patches, dark
/// mask. more: white socks up to that height, white breast, grizzle, tail tip.
const COATS = [
  { build: 'kampung', a: '#a57f57', b: '#80603f', c: '#d2bd9d', mark: [0.35, 0, 0, 0.55], more: [0, 0, 0.25, 0] },               // the tan dog one sees everywhere
  { build: 'kampung', a: '#96693f', b: '#1d1916', c: '#b78f63', mark: [0.95, 0, 0, 0.35], more: [0, 0.3, 0.1, 0] },               // black and tan
  { build: 'kampung', a: '#80603f', b: '#4a3422', c: '#c2a37c', mark: [0.4, 0.9, 0, 0.7], more: [0.05, 0.5, 0, 0] },              // brindle
  { build: 'kampung', a: '#e9e2d4', b: '#7d5231', c: '#f3eee4', mark: [0, 0, 0.62, 0], more: [0, 0, 0, 0] },                     // white, brown patches
  { build: 'kampung', a: '#28231f', b: '#1b1816', c: '#3a322c', mark: [0.3, 0, 0, 0], more: [0.09, 0.95, 0.05, 1] },             // black, white breast and socks
  { build: 'gunung', a: '#cdbb9b', b: '#a98f68', c: '#e2d5bf', mark: [0.4, 0, 0, 0.12], more: [0, 0, 0.35, 0] },                 // the hill dog of Kintamani, cream
  { build: 'kampung', a: '#ab6a3b', b: '#84502b', c: '#d8b78e', mark: [0.4, 0, 0, 0.1], more: [0.07, 0.7, 0.1, 1] },              // red
  { build: 'kampung', a: '#e6ded0', b: '#22201e', c: '#efe8dc', mark: [0, 0, 0.48, 0], more: [0, 0, 0, 0] },                     // white, black patches
].map(c => ({ ...c, a: rgb(c.a), b: rgb(c.b), c: rgb(c.c) }));
const COLLARS = ['#a33327', '#2d5e8a', '#3f6b3c', '#c08a2a'].map(rgb);
const MUZZLE = { kampung: 1, gunung: 0.94, anak: 0.72 };
export const COATS_OF_DOGS = COATS.length;

/// Hair by hair, for whatever has a coat.
export const HAIR = `float hash31(vec3 p) { p = fract(p * vec3(0.1031, 0.1130, 0.1337)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float blot(vec3 p) { return (noise(p.xy + 7.3) + noise(p.zy + 2.1) + noise(p.xz + 4.7)) / 3.0; }
/// How tall the hair growing at this point is, 0 to 1: each stands in a cell drawn out the way the coat lies. The cells
/// grow with distance, so that a hair is never thinner than a dot of the screen.
float hairs(vec3 p, vec3 lay) {
  float wide = max(length(dFdx(p)), length(dFdy(p))) * 0.8, level = log2(max(wide / 0.0011, 1.0)), at = floor(level);
  vec3 q = p - lay * dot(p, lay) * 0.82;
  float size = 0.0011 * exp2(at);
  return mix(hash31(floor(q / size) + 40.0), hash31(floor(q / size * 0.5) + 90.0), smoothstep(0.3, 1.0, level - at));
}
`;
/// How a coat, a wet eye or bare skin takes the light: from N, V, L, H, albedo, furry, hollow, rough, gloss, shine, through
/// to col. A kind of 1 is an eye.
export const LIGHT = `  float ndl = dot(N, L), ndv = max(dot(N, V), 0.0), shade = sunShadow(vWorld, L), low = smoothstep(0.0, 0.34, vWorld.y - uFloor);
  vec3 ambient = mix(uBounce, mix(uHorizon, uZenith, 0.55), N.y * 0.5 + 0.5);
#ifdef NIGHT
  ambient *= mix(vec3(1.0), NIGHT_AMBIENT * 0.65, uNight);
  ambient += vec3(0.058, 0.06, 0.085) * uNight;
#endif
  float wrap = furry ? 0.22 : 0.08, diffuse = clamp((ndl + wrap) / (1.0 + wrap), 0.0, 1.0), gain = mix(1.12, 0.75, uNight), ao = (0.70 + 0.30 * smoothstep(-0.9, 0.5, N.y)) * mix(0.72, 1.0, low) * hollow;
  vec3 col = lin(albedo) * (uSunColor * diffuse * shade * gain * mix(1.0, hollow, 0.6) + ambient * 0.9 * ao);
  if (shine > 0.0) {                                                      // light runs along the hair, not round the body
    vec3 T = normalize(vComb + N * 0.25); float th = dot(T, H), sh = sqrt(max(0.0, 1.0 - th * th));
    col += (lin(albedo) * 0.9 + 0.03) * uSunColor * pow(sh, 26.0) * 0.22 * shade * smoothstep(-0.1, 0.4, ndl) * hollow;
    col += lin(mix(albedo, vec3(1.0), 0.3)) * mix(uHorizon, uSunColor, 0.45) * pow(1.0 - ndv, 3.5) * 0.24 * hollow * smoothstep(-0.7, 0.4, N.y);      // the halo of a coat against the light
  }
  if (through > 0.0) col += lin(vec3(0.85, 0.42, 0.30)) * uSunColor * pow(clamp(dot(-L, V), 0.0, 1.0), 2.0) * 0.35 * through * shade;
  if (gloss > 0.0) {
    float a = rough * rough, d = max(dot(N, H), 0.0), k = d * d * (a * a - 1.0) + 1.0;
    col += uSunColor * a * a / max(3.14159 * k * k, 1e-4) * 0.05 * gloss * shade * max(ndl, 0.0) + skyColor(reflect(-V, N)) * (0.05 + 0.6 * pow(1.0 - ndv, 5.0)) * gloss * (0.8 - 0.4 * uNight);
    if (vKind == 1) col += vec3(0.95, 0.97, 1.0) * pow(max(dot(normalize(V + vec3(-0.35, 0.6, 0.4)), N), 0.0), 90.0) * 0.5;
  }
  col += lin(albedo) * lamplight(vWorld, N) * 1.15 * uNight * hollow;
`;
/// What a body with a skeleton starts with, in the shader: `bones` of them, three rows each.
export const skinned = bones => `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 aNormal;     // w: length of the hair
layout(location = 2) in vec4 aLay;
layout(location = 3) in float aKind;
layout(location = 4) in uvec4 aBones;
layout(location = 5) in vec4 aWeights;
uniform mat4 uViewProj;
uniform vec4 uBone[${bones * 3}];                   // three rows a bone, about uAt
uniform vec3 uAt;
uniform float uShells;
vec4 row(int k) { return uBone[int(aBones.x) * 3 + k] * aWeights.x + uBone[int(aBones.y) * 3 + k] * aWeights.y + uBone[int(aBones.z) * 3 + k] * aWeights.z + uBone[int(aBones.w) * 3 + k] * aWeights.w; }
`;
const SKIN = skinned(BONES);
const DOG_VS = SKIN + `
out vec3 vWorld, vNormal, vRest, vRestN, vLay, vComb;
out float vUp;
flat out int vKind;
void main() {
  float up = uShells > 0.5 ? (float(gl_InstanceID) + 1.0) / uShells : 0.0, fur = max(aNormal.w, 0.0) * 0.06375;
  vec3 n = aNormal.xyz, p = aPos + (n * (0.62 - 0.12 * up) + aLay.xyz * 0.8 * up) * fur * up;
  if (uShells > 0.5 && aKind > 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 a = row(0), b = row(1), c = row(2), q = vec4(p, 1.0);
  vWorld = uAt + vec3(dot(a, q), dot(b, q), dot(c, q));
  vNormal = vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n));
  vComb = vec3(dot(a.xyz, aLay.xyz), dot(b.xyz, aLay.xyz), dot(c.xyz, aLay.xyz));
  vRest = aPos; vRestN = n; vLay = aLay.xyz; vUp = up; vKind = int(aKind + 0.5);
  gl_Position = uViewProj * vec4(vWorld, 1.0);
}`;
const DOG_FS = COMMON + `
in vec3 vWorld, vNormal, vRest, vRestN, vLay, vComb;
in float vUp;
flat in int vKind;
uniform vec3 uA, uB, uC, uCollar;
uniform vec4 uMark, uMore;
uniform float uSeed, uShells, uLid, uMuzzle, uFloor;
out vec4 outColor;
${HAIR}vec3 coat(vec3 p) {
  float big = blot(p * 9.0 + uSeed * 31.0), small = blot(p * 34.0 + uSeed * 11.0), side = abs(p.x);
  bool head = p.z > 0.285 && p.y > 0.545, tail = p.z < -0.27 && p.y > 0.45;
  float under = head ? smoothstep(0.642, 0.618, p.y + (small - 0.5) * 0.02) * 0.9 * smoothstep(0.285, 0.335, p.z + (small - 0.5) * 0.03) : tail ? smoothstep(0.02, -0.02, dot(vRestN, vec3(0.0, 0.86, 0.5))) * 0.8 : smoothstep(0.385, 0.325, p.y + (big - 0.5) * 0.07) * smoothstep(0.25, 0.31, p.y) * smoothstep(0.30, -0.25, vRestN.x * sign(p.x) + vRestN.y * 0.4) + smoothstep(0.18, 0.225, p.z) * smoothstep(0.44, 0.38, p.y) * 0.6 + smoothstep(0.03, -0.05, vRestN.x * sign(p.x)) * smoothstep(0.32, 0.27, p.y) * 0.55 + smoothstep(0.10, 0.03, p.y) * 0.45;
  float down = mix(0.50, 0.335, uMark.x) + (big - 0.5) * 0.10 + (head ? 0.18 : 0.0);
  float saddle = uMark.x <= 0.0 ? 0.0 : tail ? 0.85 * smoothstep(-0.03, 0.02, dot(vRestN, vec3(0.0, 0.86, 0.5)) + 0.4 * uMark.x) : smoothstep(down - 0.035, down + 0.035, p.y);
  if (head && uMark.x > 0.8) saddle = max(smoothstep(0.640, 0.655, p.y) * smoothstep(0.455, 0.40, p.z), smoothstep(0.012, 0.004, side) * smoothstep(0.64, 0.65, p.y)) * (1.0 - smoothstep(0.0085, 0.006, length(vec2(side - 0.018, p.y - 0.6765))) * step(0.375, p.z));     // the two tan dots over the eyes
  vec3 c = mix(uA, uC, clamp(under, 0.0, 1.0));
  c = mix(c, uB, clamp(saddle, 0.0, 1.0) * (uMark.x > 0.8 ? 0.97 : 0.75));
  if (uMark.y > 0.0) { float stripe = sin(p.z * 118.0 + (p.y - 0.4) * 46.0 * sign(p.z - 0.1) + (big - 0.5) * 26.0 + small * 7.0); c = mix(c, uB * 0.55, uMark.y * smoothstep(0.1, 0.75, stripe) * (1.0 - under) * smoothstep(0.12, 0.25, p.y)); }
  if (uMark.z > 0.0) { float patch_ = blot(vec3(p.x * 4.2 + sign(p.x) * 1.7, p.y * 5.2, p.z * 5.2) + uSeed * 17.0) + (small - 0.5) * 0.05; if (head) patch_ += side > 0.012 ? 0.12 : -0.1; c = mix(c, uB, smoothstep(1.0 - uMark.z * 0.9 - 0.012, 1.0 - uMark.z * 0.9 + 0.012, patch_)); }
  float white = smoothstep(uMore.x, uMore.x - 0.018, p.y + (small - 0.5) * 0.03) * step(0.001, uMore.x);
  white = max(white, uMore.y * smoothstep(0.055, 0.035, side + (small - 0.5) * 0.03) * smoothstep(0.17, 0.21, p.z) * smoothstep(0.47, 0.43, p.y) * smoothstep(0.30, 0.34, p.y));
  white = max(white, uMore.w * (tail ? smoothstep(-0.47, -0.50, p.z) : 0.0));
  c = mix(c, vec3(0.93, 0.90, 0.85), white);
  if (head) {
    c = mix(c, vec3(0.10, 0.08, 0.07), uMark.w * smoothstep(0.415, 0.47, p.z + (small - 0.5) * 0.03));
    c = mix(c, vec3(0.05, 0.04, 0.04), 0.85 * smoothstep(0.0150, 0.0112, length(vec3(side - 0.0278, p.y - 0.6565, p.z - 0.4035))));        // the dark rim of the eyes
    c = mix(c, uA * 0.72, 0.35 * smoothstep(0.71, 0.745, p.y) * (1.0 - uMark.z));
  }
  return c * (1.0 - uMore.z * 0.5 * (hash31(floor(p * 420.0)) - 0.2)) * (0.93 + 0.14 * small);
}
void main() {
  vec3 N = normalize(vNormal), V = normalize(uEye - vWorld), L = normalize(uSunDir), H = normalize(L + V), albedo;
  float rough = 0.8, gloss = 0.0, shine = 0.0, hollow = 1.0, side = vRest.x < 0.0 ? -1.0 : 1.0, through = 0.0;
  bool furry = vKind == 0, nose = furry && vRest.z + (vRest.y - 0.638) * 0.5 - abs(vRest.x) * 0.25 > 0.392 + 0.0925 * uMuzzle && vRest.y > 0.6295;
  if (vKind == 4 && uCollar.x < 0.0) discard;
  if (vKind == 1) {                                                       // a dog's eye: nearly all iris, dark, wet
    vec3 rel = (vRest - vec3(side * 0.0276, 0.6565, 0.3998)) / 0.0094;
    if (rel.y > mix(0.50 - 0.45 * abs(dot(rel, vec3(side * 0.8, 0.0, -0.6))), -1.3, uLid) || rel.y < -0.62 + 0.3 * abs(dot(rel, vec3(side * 0.8, 0.0, -0.6)))) { albedo = uA * 0.32; }
    else {
      float c = dot(normalize(rel), normalize(vec3(side * 0.45, 0.02, 0.9)));
      albedo = mix(vec3(0.05, 0.04, 0.04), vec3(0.33, 0.18, 0.08), smoothstep(0.52, 0.66, c)); albedo = mix(albedo, vec3(0.015), smoothstep(0.86, 0.90, c));
      gloss = 1.0; rough = 0.08;
    }
  } else if (vKind == 2) { albedo = vec3(0.80, 0.36, 0.36) * (0.86 + 0.14 * smoothstep(0.0, 0.004, abs(vRest.x))); gloss = 0.25; rough = 0.35; }
  else if (vKind == 4) { albedo = uCollar; gloss = 0.05; rough = 0.5; }
  else if (nose) {
    albedo = vec3(0.045, 0.038, 0.038); gloss = 0.3; rough = 0.32;
    float hole = length(vec2(abs(vRest.x) - 0.0060, (vRest.y - 0.6385) * 1.3)); hollow = mix(0.25, 1.0, smoothstep(0.0022, 0.0045, hole)); gloss *= hollow;
    N = normalize(N + (blot(vRest * 900.0) - 0.5) * 0.5);
  } else if (vKind == 5) {
    float gum = smoothstep(0.35, 0.75, vRestN.y); albedo = mix(mix(uC, vec3(0.10, 0.08, 0.07), uMark.w * smoothstep(0.40, 0.45, vRest.z)), vec3(0.26, 0.11, 0.11), gum); gloss = 0.1 * gum; hollow = 1.0 - 0.45 * gum;
  } else {
    albedo = coat(vRest);
    if (vKind == 3) { albedo = mix(vec3(0.66, 0.44, 0.36), albedo, 0.35); through = 0.8; }
    if (furry && vRest.z > 0.385 && vRest.y < 0.634 && vRestN.y < -0.62) { albedo = mix(vec3(0.36, 0.17, 0.16), vec3(0.075, 0.058, 0.055), smoothstep(0.009, 0.016, abs(vRest.x))); hollow = 0.55; furry = false; }        // the roof of the mouth, and the lips, which are black
  }
  if (furry && !nose) {
    float hair = hairs(vRest, normalize(vLay + 1e-4));
    if (uShells > 0.5) { if (hair < vUp * 1.02) discard; hollow = mix(0.62, 1.12, vUp); }
    else hollow = 0.80 + 0.26 * hair;
    albedo *= 0.88 + 0.24 * hair;
    N = normalize(N + normalize(vComb + 1e-4) * (hair - 0.5) * 0.45);
    shine = 1.0;
  }
  if (vKind == 3 && dot(N, V) < 0.0 || vKind == 2 && dot(N, V) < 0.0) N = -N;
${LIGHT}  outColor = vec4(finish(col, vWorld), 1.0);
}`;
/// Its shadow, laid on the ground.
export const flatOf = skin => skin + `
uniform vec3 uSun;
void main() {
  if (aKind > 0.5 && aKind < 2.5 || aKind > 3.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 q = vec4(aPos + aNormal.xyz * max(aNormal.w, 0.0) * 0.03, 1.0); vec3 p = vec3(dot(row(0), q), dot(row(1), q), dot(row(2), q)), sun = normalize(vec3(uSun.x, max(uSun.y, 0.45), uSun.z));
  p -= sun * (p.y / sun.y); p.y = 0.04;
  gl_Position = uViewProj * vec4(uAt + p, 1.0);
}`;
export const FLAT_FS = `#version 300 es
precision highp float;
uniform float uDark;
out vec4 outColor;
void main() { gl_FragDepth = floor(gl_FragCoord.z * 8192.0) / 8192.0; outColor = vec4(0.02, 0.03, 0.08, uDark); }`;

/// Everything there is to know of how one dog looks, always the same for the same number.
export function lookOf(seed, coat = Math.floor(seed * 9973) % COATS.length) {
  const c = COATS[coat % COATS.length], own = k => { const v = Math.sin(seed * 917.3 + k * 78.2) * 43758.5; return v - Math.floor(v); };
  return { ...c, seed: own(1), size: (c.build === 'gunung' ? 1.02 : 0.93) + 0.14 * own(2), collar: own(3) < 0.45 ? COLLARS[Math.floor(own(4) * COLLARS.length)] : [-1, 0, 0] };
}

/// What the kennel keeps: how one is made, moved, dressed and drawn. Another animal brings its own (macaques.js).
const DOGS = {
  name: 'dog', shaders: [DOG_VS, DOG_FS], flat: [flatOf(SKIN), FLAT_FS], make: whelp, tall: 0.3, reach: 1.3, hair: (away, mobile) => (away < (mobile ? 5 : 9) ? (mobile ? 7 : away < 4 ? 16 : 10) : 0),
  pose(a, dt, ground) {
    a.look ||= lookOf(a.seed ?? 0.37, a.coatKind); a.body ||= new Body(a.look.seed);
    a.body.pose({ x: a.x, z: a.z, heading: a.heading, size: a.look.size, posture: a.posture || 'stand', speed: a.going || 0, wag: a.wag || 0, look: a.eyes || null, bark: a.mouth || 0, tilt: a.tilt || 0, brisk: a.brisk || 0, moods: a.moods, tired: a.tired || 0 }, dt, ground);
  },
  dress(gl, dog, a, now) {
    const l = a.look;
    gl.uniform3fv(dog.at('uA'), l.a); gl.uniform3fv(dog.at('uB'), l.b); gl.uniform3fv(dog.at('uC'), l.c); gl.uniform3fv(dog.at('uCollar'), l.collar);
    gl.uniform4fv(dog.at('uMark'), l.mark); gl.uniform4fv(dog.at('uMore'), l.more); gl.uniform1f(dog.at('uSeed'), l.seed); gl.uniform1f(dog.at('uMuzzle'), MUZZLE[l.build]);
    gl.uniform1f(dog.at('uLid'), Math.max(a.body.lid, (now / 1000 + l.seed * 9) % 4.3 < 0.13 ? 1 : 0));
  },
};

export class Kennel {
  constructor(world, of = DOGS) { this.world = world; this.of = of; this.list = []; this.meshes = new Map(); }

  /// `dogs`: the animals of animals.js that live here; each gets its body and its look the first time it is seen.
  frame(now, dogs, eye) {
    const dt = Math.max(0, Math.min(0.1, (now - (this.now ?? now)) / 1000)); this.now = now; this.list = [];
    const ground = (x, z) => this.world.ground(x, z);
    for (const a of dogs) {
      const away = Math.hypot(eye[0] - a.x, eye[2] - a.z);
      if (away > 75) { a.body = null; continue; }
      this.of.pose(a, dt, ground);
      this.list.push({ a, away });
    }
    this.list.sort((p, q) => p.away - q.away);
  }

  mesh(gl, build, fine) {
    const key = build + fine;
    if (!this.meshes.has(key)) {
      this.meshes.set(key, null);
      this.of.make(build, fine).then(m => {
        if (this.gl !== gl) return;
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.vertices, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.index, gl.STATIC_DRAW);
        [[3, gl.FLOAT, false, 0], [4, gl.BYTE, true, 12], [4, gl.BYTE, true, 16], [1, gl.UNSIGNED_BYTE, false, 19]].forEach(([n, type, norm, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, 28, at); });
        gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 4, gl.UNSIGNED_BYTE, 28, 20);
        gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.UNSIGNED_BYTE, true, 28, 24);
        gl.bindVertexArray(null);
        this.meshes.set(key, { vao, count: m.count, skin: m.skin || m.count }); this.world.redraw?.();
      });
    }
    return this.meshes.get(key);
  }

  draw(renderer, frame) {
    const gl = renderer.gl, { name, shaders, flat: shade } = this.of;
    if (this.gl !== gl || !renderer.programs[name]) {                 // the first time, and again after a lost context
      this.gl = gl; this.meshes = new Map();
      renderer.programs[name] = renderer.program(...shaders); renderer.programs[name + 'Shade'] = renderer.program(...shade); renderer.night[name] = shaders;
    }
    const planes = frame.planes || frustum(frame.viewProj), mobile = renderer.tier?.name === 'mobile';
    const shown = this.list.filter(({ a }) => a.body && planes.every(q => q[0] * a.x + q[1] * (a.body.base + this.of.tall) + q[2] * a.z + q[3] > -this.of.reach * Math.hypot(q[0], q[1], q[2]))).map(({ a, away }) => {
      const want = away < (mobile ? 0 : 8) ? 1 : away < (mobile ? 14 : 22) ? 2 : 3, got = [want, ...[2, 3, 1].filter(f => f !== want)].map(f => (f === want ? this.mesh(gl, a.look.build, f) : this.meshes.get(a.look.build + f))).find(Boolean);
      return got && { a, away, mesh: got };
    }).filter(Boolean);
    if (!shown.length) return;
    gl.disable(gl.CULL_FACE);
    const bones = (p, a) => { gl.uniform4fv(p.at('uBone[0]'), a.body.bones); gl.uniform3f(p.at('uAt'), a.x, a.body.base, a.z); };
    const dog = renderer.use(name, frame);
    for (const { a, away, mesh } of shown) {
      const hair = this.of.hair(away, mobile);
      bones(dog, a); this.of.dress(gl, dog, a, this.now);
      gl.uniform1f(dog.at('uFloor'), a.body.base); gl.uniform1f(dog.at('uShells'), 0);
      gl.bindVertexArray(mesh.vao);
      const count = this.of.locks && away > this.of.locks(mobile) ? mesh.skin : mesh.count;                  // the locks of a coat are for close by
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      renderer.stats.draws++; renderer.stats.tris += count / 3;
      if (!hair) continue;
      gl.uniform1f(dog.at('uShells'), hair);
      gl.drawElementsInstanced(gl.TRIANGLES, mesh.skin, gl.UNSIGNED_SHORT, 0, hair);
      renderer.stats.draws++; renderer.stats.tris += mesh.skin / 3 * hair;
    }
    const flat = renderer.programs[name + 'Shade'];
    gl.useProgram(flat.program);
    gl.uniformMatrix4fv(flat.at('uViewProj'), false, frame.viewProj); gl.uniform3fv(flat.at('uSun'), renderer.scene.sun); gl.uniform1f(flat.at('uDark'), renderer.evening ? 0.22 : 0.34);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.LESS);
    for (const { a, away, mesh } of shown) if (away < 40) {
      const m = this.meshes.get(a.look.build + 3) || this.meshes.get(a.look.build + 2) || mesh;
      bones(flat, a); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); renderer.stats.draws++; renderer.stats.tris += m.count / 3;
    }
    gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }
}
