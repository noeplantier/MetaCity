// The vehicles of the Island Story: the scooters and cars left in the streets, the ones the visitor drives and the
// traffic near by, all drawn by one layer as instances of a few finely modelled types (scooters.js, cars.js). Lacquer that
// mirrors the sky and the trees, glass, rubber, lamps; wheels that roll and handlebars that turn; three meshes a type.
// Whoever rides past is sculpted too (riding.js). Beyond the traffic's near distance the viewer's own small shapes go on, and
// outside the story nothing here is ever loaded.

import { COMMON } from './renderer.js';
import { SCOOTERS, rig } from './scooters.js';
import { CARS, carRig, carHalf, cabin } from './cars.js';
import { LEFT, RIDER_KINDS, TURN, dressTraffic, typeOf } from './riding.js';
import { buildLater } from './ridework.js';

const RIDE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in vec3 aData;      // kind, bone, shade
layout(location = 4) in vec4 iPlace;     // x, y, z, heading
layout(location = 5) in vec4 iPose;      // pitch, roll, steering, how far the wheels have turned
layout(location = 6) in vec4 iPaint;     // its colour; a number of its own, below 0 while it is on the road
uniform mat4 uViewProj;
uniform vec4 uHubs;                      // front x, y, rear x, y
uniform vec4 uStem;                      // a point of the steering axis, its direction
#ifdef FLATTENED
uniform vec3 uSun;
flat out float vPlane;
#else
out vec3 vWorld, vNormal, vLocal, vInto, vColor, vPaint;
uniform vec3 uEye;
out float vShade;
flat out int vKind;
flat out float vSeed;
#endif
vec3 about(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
void main() {
  vec3 p = aPos, n = aNormal;
  int bone = int(aData.y + 0.5);
  if (bone == 1 || bone == 2) {
    vec3 hub = vec3(bone == 1 ? uHubs.xy : uHubs.zw, 0.0);
    p = about(p - hub, vec3(0.0, 0.0, 1.0), -iPose.w) + hub;
    n = about(n, vec3(0.0, 0.0, 1.0), -iPose.w);
  }
  if (bone == 1 || bone == 3) {
    vec3 at = uStem.z < 0.0 ? vec3(uStem.xy, 0.0) : vec3(uStem.x, 0.0, sign(p.z) * uStem.y), axis = vec3(uStem.zw, 0.0);       // one axis in the frame, or one through each wheel
    p = about(p - at, axis, -iPose.z) + at;
    n = about(n, axis, -iPose.z);
  }
  if (bone == 4 && iPaint.w < 0.0) p = vec3(-0.1, 0.24, 0.0);
  float c = cos(iPose.y), s = sin(iPose.y);                          // leaning, then nose up or down
  mat2 roll = mat2(c, s, -s, c);
  p.yz = roll * p.yz; n.yz = roll * n.yz;
  c = cos(iPose.x); s = sin(iPose.x);
  mat2 pitch = mat2(c, s, -s, c);
  p.xy = pitch * p.xy; n.xy = pitch * n.xy;
  c = cos(iPlace.w); s = sin(iPlace.w);
  vec3 ahead = vec3(s, 0.0, -c), right = vec3(c, 0.0, s), world = iPlace.xyz + ahead * p.x + right * p.z + vec3(0.0, p.y, 0.0);
#ifdef FLATTENED
  world -= uSun * max(world.y - iPlace.y, 0.0) / max(uSun.y, 0.2);
  world.y = vPlane = iPlace.y + 0.035;
#else
  vWorld = world;
  vNormal = ahead * n.x + right * n.z + vec3(0.0, n.y, 0.0);
  vec3 d = world - uEye;
  vInto = vec3(dot(d, ahead), d.y, dot(d, right));
  vLocal = aPos; vColor = aColor; vPaint = iPaint.rgb; vSeed = iPaint.w;
  vKind = int(aData.x + 0.5); vShade = aData.z / 255.0;
#endif
  gl_Position = uViewProj * vec4(world, 1.0);
}`;

const RIDE_FS = COMMON + `
in vec3 vWorld, vNormal, vLocal, vInto, vColor, vPaint;
in float vShade;
flat in int vKind;
flat in float vSeed;
uniform vec4 uHubs, uCabin, uSeats;       // the cabin: half width, foot of the windows, roof, front seats; back wall, windscreen, rows, their distance
out vec4 outColor;
// What a polished thing sees around it: the sky, the uneven line of trees and roofs, the road.
vec3 around(vec3 r, float blur) {
  vec2 way = normalize(r.xz + vec2(1e-4, 0.0));
  float line = 0.09 + 0.16 * noise(way * 2.3 + 7.0) + 0.05 * noise(way * 9.0);
  vec3 sky = skyColor(normalize(vec3(r.x, max(r.y, 0.03), r.z)));
  vec3 light = uSunColor * 0.5 + uZenith * 0.5;
  vec3 trees = mix(vec3(0.045, 0.075, 0.03), vec3(0.16, 0.13, 0.1), noise(way * 5.0 + 3.0)) * light, road = lin(uLand) * light * 0.62;
  vec3 col = mix(trees, sky, smoothstep(line - 0.03 - blur, line + 0.03 + blur, r.y));
  return mix(road, col, smoothstep(-0.05 - blur, 0.02 + blur, r.y));
}
// What is behind a car's window: seats, whoever drives, and the light of the windows across.
vec3 inside(vec3 p, vec3 d) {
  float tz = ((d.z > 0.0 ? uCabin.x : -uCabin.x) - p.z) / (abs(d.z) < 1e-3 ? 1e-3 : d.z), tx = ((d.x > 0.0 ? uSeats.y : uSeats.x) - p.x) / (abs(d.x) < 1e-3 ? 1e-3 : d.x), t = min(abs(tz), abs(tx));
  vec3 q = p + d * t;
  float out_ = smoothstep(uCabin.y + 0.02, uCabin.y + 0.05, q.y) * smoothstep(uCabin.z - 0.12, uCabin.z - 0.16, q.y);
  vec3 col = mix(vec3(0.012, 0.012, 0.014), around(vec3(d.x, d.y, d.z), 0.3) * 0.42, out_);
  float head = uCabin.y + 0.3;
  for (int i = 0; i < int(uSeats.z); i++) {
    float sx = uCabin.w - float(i) * uSeats.w, k = (sx - p.x) / (abs(d.x) < 1e-3 ? 1e-3 : d.x);
    if (k > 0.0 && k < t) {                                           // from ahead or behind: two backs and their headrests
      vec3 c = p + d * k; float z = abs(c.z) - 0.37;
      if (max(abs(z) - 0.21, abs(c.y - uCabin.y + 0.14) - 0.32) < 0.0 || length(max(abs(vec2(z, c.y - head)) - vec2(0.07, 0.035), 0.0)) < 0.045) { t = k; col = vec3(0.022, 0.021, 0.02); }
    }
    for (int j = 0; j < 2; j++) {                                      // from the side
      float w = j == 0 ? 0.37 : -0.37; k = (w - p.z) / (abs(d.z) < 1e-3 ? 1e-3 : d.z);
      if (k <= 0.0 || k >= t) continue;
      vec3 c = p + d * k; float x = c.x - sx + (c.y - uCabin.y) * 0.25;
      if (i == 0 && w > 0.0 && vSeed < 0.0) {                          // the driver sits on the right here
        float body = min(length(vec2(c.x - sx - 0.12, c.y - head + 0.02)) - 0.1, max(abs(c.x - sx - 0.1) - 0.13, abs(c.y - uCabin.y + 0.13) - 0.24));
        if (body < 0.0) { t = k; col = c.y > head - 0.1 ? vec3(0.07, 0.04, 0.026) : vec3(0.05, 0.055, 0.065); continue; }
      }
      if (max(abs(x) - 0.07, abs(c.y - uCabin.y + 0.1) - 0.3) < 0.0 || length(max(abs(vec2(x, c.y - head)) - vec2(0.012, 0.035), 0.0)) < 0.045) { t = k; col = vec3(0.022, 0.021, 0.02); }
    }
  }
  return col;
}
void main() {
  vec3 V = normalize(uEye - vWorld), N = normalize(vNormal);
  bool behind = dot(N, V) < -0.12;                                     // the inside of a panel
  if (dot(N, V) < 0.0) N = behind ? -N : normalize(N - V * dot(N, V) * 1.02);
  vec3 albedo = vKind == 0 ? vPaint : vColor;
  float gloss = 0.0, rough = 0.0, tint = 0.0, wide = 40.0, sheen = 0.0;
  bool bare = false;                                                  // a window one sees through
  vec3 glow = vec3(0.0);
  if (vKind == 0 || vKind == 13) { gloss = 1.0; sheen = 0.5; }                        // paint under lacquer
  else if (vKind == 1) { gloss = 0.35; rough = 0.35; sheen = 0.18; wide = 18.0; }     // moulded plastic
  else if (vKind == 2) {                                                               // rubber, its tread cut
    vec2 hub = distance(vLocal.xy, uHubs.xy) < distance(vLocal.xy, uHubs.zw) ? uHubs.xy : uHubs.zw, d = vLocal.xy - hub;
    bool car = uCabin.x > 0.0;
    float turn = atan(d.y, d.x) * (car ? 11.14 : 5.093) + abs(vLocal.z) * (car ? 14.0 : 9.0), away = fwidth(turn), cut = smoothstep(0.18, 0.1, abs(fract(turn) - 0.5)) * smoothstep(0.35, 0.1, away) * (car ? 0.6 : 1.0) * step(car ? 0.27 : 0.205, length(d));
    albedo *= 1.0 - 0.55 * cut;
    gloss = 0.12; rough = 0.5;
  }
  else if (vKind == 3) { gloss = 0.7; tint = 0.75; rough = 0.22; sheen = 0.8; wide = 26.0; }
  else if (vKind == 4) { gloss = 1.0; tint = 1.0; sheen = 1.0; wide = 90.0; }
  else if (vKind == 5) { gloss = 1.0; sheen = 0.8; wide = 200.0; bare = uCabin.x > 0.0 && vLocal.y > uCabin.y - 0.1; }
  else if (vKind == 6) { gloss = 0.8; glow = albedo * mix(0.35, 2.6, uNight); }
  else if (vKind == 7) { gloss = 0.9; sheen = 0.5; glow = albedo * mix(0.12, 1.5, uNight); }
  else if (vKind == 8) { gloss = 0.9; sheen = 0.5; glow = albedo * 0.1; }
  else if (vKind == 12) albedo = mix(vec3(0.80, 0.56, 0.40), vec3(0.47, 0.29, 0.19), fract(abs(vSeed) * 7.3));
  else if (vKind == 11 && uCabin.x < 0.0) {                                            // whoever rides: shirt, trousers, helmet
    float n = fract(abs(vSeed) * 13.7);
    if (vColor.r > 0.5) albedo = vPaint * (0.94 + 0.06 * noise(vLocal.xy * 60.0));
    else if (vColor.g > 0.5) albedo = n < 0.4 ? vec3(0.13, 0.16, 0.23) : n < 0.7 ? vec3(0.10, 0.10, 0.11) : vec3(0.42, 0.36, 0.27);
    else if (vColor.b > 0.5) { albedo = n < 0.35 ? vec3(0.07) : n < 0.6 ? vec3(0.86, 0.85, 0.82) : n < 0.8 ? vec3(0.55, 0.07, 0.07) : vec3(0.10, 0.20, 0.42); gloss = 0.85; sheen = 0.5; }
  }
  else if (vKind == 9) {                                                               // sewn covers, finely grained
    float grain = noise(vLocal.xz * 420.0) + noise(vLocal.xy * 420.0);
    albedo *= 0.92 + 0.08 * grain; gloss = 0.3; rough = 0.4; sheen = 0.12; wide = 12.0;
  }
  float ndv = max(dot(N, V), 0.0), ndl = max(dot(N, uSunDir), 0.0), shade = sunShadow(vWorld, N), open = vShade * (behind ? 0.45 : 1.0);
  vec3 hemi = mix(uBounce * 0.75, mix(uHorizon, uZenith, 0.5), N.y * 0.5 + 0.5);
#ifdef NIGHT
  hemi *= mix(vec3(1.0), NIGHT_AMBIENT, uNight);
#endif
  vec3 base = lin(albedo) * (1.0 - 0.8 * tint), col = base * (uSunColor * ndl * shade * 1.35 * mix(1.0, open, 0.5) + hemi * 0.85 * open);
  col += base * lamplight(vWorld, N) * 1.8 * uNight;
  if (bare) col = inside(vLocal, normalize(vInto));
  if (gloss > 0.0 && !behind) {
    vec3 R = reflect(-V, N), H = normalize(V + uSunDir);
    float fresnel = bare ? 0.1 + 0.9 * pow(1.0 - ndv, 4.0) : mix(0.045, 0.8, tint) + (1.0 - mix(0.045, 0.8, tint)) * pow(1.0 - ndv, 5.0);
    vec3 seen = around(R, rough) * mix(vec3(1.0), lin(albedo) * 1.15, tint);
#ifdef NIGHT
    seen *= mix(1.0, 0.45, uNight);
#endif
    float low = mix(open, 1.0, 0.25);
    col = mix(col, seen * low, fresnel * gloss);
    col += uSunColor * pow(max(dot(N, H), 0.0), wide * 4.0) * shade * sheen * ndl * 1.2;
  }
  col += lin(glow);
  outColor = vec4(finish(col, vWorld), 1.0);
}`;

const CAST_FS = `#version 300 es
precision highp float;
uniform float uDark;
uniform mat4 uViewProj;
uniform vec2 uPixels;
flat in float vPlane;
out vec4 outColor;
void main() {
  // the depth of the ground at this very pixel, worked out anew: the same to the last bit for every triangle of the flat shadow
  vec2 at = gl_FragCoord.xy / uPixels * 2.0 - 1.0;
  mat4 m = transpose(uViewProj);
  vec4 a = m[0] - at.x * m[3], b = m[1] - at.y * m[3];
  vec2 k = -vec2(a.y * vPlane + a.w, b.y * vPlane + b.w);
  float d = a.x * b.z - a.z * b.x;
  vec4 p = vec4((k.x * b.z - a.z * k.y) / d, vPlane, (a.x * k.y - k.x * b.x) / d, 1.0);
  gl_FragDepth = clamp(dot(m[2], p) / dot(m[3], p) * 0.5 + 0.5, 0.0, 1.0);
  outColor = vec4(0.02, 0.03, 0.08, uDark);
}`;

// The soft dark under a vehicle, where no sky reaches.
const UNDER_VS = `#version 300 es
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 iAt;       // x, y, z, heading
layout(location = 2) in vec2 iSize;     // half length, half width
uniform mat4 uViewProj;
out vec2 vAt;
flat out vec2 vHalf;
void main() {
  vHalf = iSize;
  vAt = aCorner * (iSize + 0.28);
  float c = cos(iAt.w), s = sin(iAt.w);
  gl_Position = uViewProj * vec4(iAt.x + s * vAt.x + c * vAt.y, iAt.y + 0.03, iAt.z - c * vAt.x + s * vAt.y, 1.0);
}`;
const UNDER_FS = `#version 300 es
precision mediump float;
in vec2 vAt;
flat in vec2 vHalf;
out vec4 outColor;
void main() {
  vec2 d = max(abs(vAt) - vHalf + 0.16, 0.0);
  outColor = vec4(0.02, 0.035, 0.05, 0.55 * (1.0 - smoothstep(0.0, 0.4, length(d))));
}`;

const scooter = s => ({ ...rig(s), half: [0.8, 0.16], cabin: [0, 0, 0, 0, 0, 0, 0, 0] }), car = s => ({ ...carRig(s), half: carHalf(s), cabin: cabin(s) });
export const MODELS = {
  ...Object.fromEntries(Object.entries(SCOOTERS).map(([name, s]) => [name, scooter(s)])),
  ...Object.fromEntries(Object.entries(CARS).map(([name, s]) => [name, car(s)])), taxi: car(CARS.mpv),
  ...Object.fromEntries(RIDER_KINDS.map(name => [name, { ...scooter(SCOOTERS.sharp), half: null, cabin: [-1, 0, 0, 0, 0, 0, 0, 0] }])),       // below 0: a person, the paint their shirt's
};
export const NAMES_3D = Object.keys(MODELS);
const FLOATS = 12, TAU = Math.PI * 2;
const SEEN = { scooter: 130, van: 190, car: 190 };                    // metres, as far as the traffic draws its own in detail
const DRAWN = new Set(['scooter', 'car', 'suv', 'van', 'taxi']);      // the kinds of traffic taken over
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
const PAINTS = ['#1a1c20', '#b3201f', '#e6e4de', '#23303f', '#1f4f9a', '#1a1c20', '#8f9499', '#c9402f', '#2f6f63', '#5a2430'].map(hex);
const SHIRTS = ['#2f8f4e', '#e9e6dc', '#2b2f38', '#c8452f', '#2e5f9a', '#e2b03a', '#7a8188', '#b85a7a', '#efe9da', '#3b4a3a'].map(hex);
/// A number between 0 and 1 for the n-th thing, always the same.
const chance = (n, salt = 0) => { let t = Math.imul(n + 1, 0x9E3779B1) ^ Math.imul(salt + 7, 0x85EBCA6B); t = Math.imul(t ^ (t >>> 15), 0x2C1B3C6D); return ((t ^ (t >>> 13)) >>> 0) / 4294967296; };
const wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;

export class Rides {
  constructor(renderer) {
    this.renderer = renderer;
    this.phone = renderer.tier?.name === 'mobile';
    this.meshes = new Map();
    this.asked = new Set();
    this.list = [];
    this.ready = false;                                                 // until every type is there from afar, the older shapes stay
    renderer.lasting = true; this.adopt(); renderer.lasting = false;
    renderer.rides = this;
    Promise.all(NAMES_3D.map(name => this.ask(name, 2))).then(() => { this.ready = true; NAMES_3D.forEach(name => this.ask(name, 1)); });
  }

  /// Whether this layer draws the traffic's near vehicles of a kind.
  draws(kind) { return this.ready && DRAWN.has(kind); }

  adopt() {
    const r = this.renderer, gl = r.gl;
    r.programs.ride = r.program(RIDE_VS, RIDE_FS);
    r.night.ride = [RIDE_VS, RIDE_FS];
    r.programs.rideCast = r.program(RIDE_VS.replace('precision highp float;', 'precision highp float;\n#define FLATTENED'), CAST_FS);
    r.programs.rideUnder = r.program(UNDER_VS, UNDER_FS);
    this.under = { vao: gl.createVertexArray(), data: gl.createBuffer() };
    gl.bindVertexArray(this.under.vao);
    r.buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.under.data);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 0); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 24, 16); gl.vertexAttribDivisor(2, 1);
    gl.bindVertexArray(null);
  }

  /// Has a mesh worked out in the worker, once; it is there a moment later.
  ask(name, q) {
    const key = name + q;
    if (this.asked.has(key)) return null;
    this.asked.add(key);
    return buildLater(name, q).then(made => { if (this.renderer.rides === this) this.meshes.set(key, this.upload(made)); });
  }

  /// The mesh wanted, or the nearest coarser or finer one while it is being made.
  mesh(name, q) {
    if (!this.meshes.has(name + q)) this.ask(name, q);
    for (const k of [q, q + 1, q + 2, q - 1, q - 2]) if (this.meshes.has(name + k)) return this.meshes.get(name + k);
    return null;
  }

  upload({ vertices, index }) {
    const gl = this.renderer.gl, vao = gl.createVertexArray(), data = gl.createBuffer(), small = vertices.length / 24 < 65536;
    gl.bindVertexArray(vao);
    this.renderer.lasting = true; this.renderer.buffer(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW); this.renderer.lasting = false;
    for (const [at, size, type, normalized, offset] of [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.BYTE, true, 12], [2, 3, gl.UNSIGNED_BYTE, true, 16], [3, 3, gl.UNSIGNED_BYTE, false, 19]]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, type, normalized, 24, offset); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, small ? new Uint16Array(index) : index, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, data);
    for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(4 + k); gl.vertexAttribPointer(4 + k, 4, gl.FLOAT, false, FLOATS * 4, k * 16); gl.vertexAttribDivisor(4 + k, 1); }
    gl.bindVertexArray(null);
    return { vao, data, count: index.length, type: small ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT };
  }

  // ------------------------------------------------------------------------------ what there is to draw

  /// Everything on wheels round the visitor: left in the streets, driven or driven away, in the traffic, in the rows
  /// before the houses. The older shapes give way to these once `ready`.
  gather(story) {
    const { w, pose: { eye }, drive, gone, town } = story, dt = Math.min(0.1, Math.max(0, (story.now - (this.then || 0)) / 1000)), near = (x, z, r) => (x - eye[0]) ** 2 + (z - eye[2]) ** 2 < r * r;
    this.then = story.now;
    this.list.length = 0;
    if (!this.ready) return;
    this.left ||= town.scene.props.flatMap((p, i) => (LEFT[p.model] ? [{ p, name: typeOf(LEFT[p.model], i), far: SEEN[LEFT[p.model]], x: p.x, z: p.z, y: w.ground(p.x, p.z), h: (p.yaw || 0) + Math.PI, paint: hex(p.accent), seed: chance(i, 3) }] : []));
    for (const v of this.left) if (!gone.has(v.p) && near(v.x, v.z, v.far)) this.park(v);
    if (drive) for (const v of drive.fleet.values()) {                  // whatever someone has moved
      const { m } = v;
      if (!v.loose || !m.look || !near(m.x, m.z, m.half ? SEEN.car : SEEN.scooter)) continue;
      const used = v === drive.riding, tip = used || m.down || m.half ? 0 : 1;
      v.tip = v.tip === undefined ? tip : v.tip + (tip - v.tip) * Math.min(1, dt * 7);       // onto its side stand and off it
      v.spin = ((v.spin || 0) + m.v * dt / MODELS[m.look].hubs[1]) % (TAU * 60);
      this.list.push({ name: m.look, x: m.x, y: w.ground(m.x, m.z) + m.y, z: m.z, h: m.h, pitch: m.pitch, roll: m.roll - 0.11 * v.tip, steer: Math.max(-TURN, Math.min(TURN, m.steer)) - 0.34 * v.tip, spin: v.spin,
                       paint: v.item ? v.item.rgb : hex(v.accent), seed: 0.4, parked: !used && !m.down });
    }
    const traffic = w.traffic;
    dressTraffic(traffic);
    for (const item of traffic?.close || []) if (item.look && !item.free) this.pass(item, dt);
    const rows = this.renderer.refined?.things.get('scooter'), clear = this.renderer.clearings;
    for (const k of rows?.near || []) {
      const l = rows.list, x = l[k], z = l[k + 2], n = k / 7;
      if (clear && [0, 4, 8, 12, 16, 20, 24, 28].some(c => clear[c + 2] > 0 && Math.hypot(x - clear[c], z - clear[c + 1]) < clear[c + 2])) continue;
      this.park({ name: typeOf('scooter', n), x, y: l[k + 1], z, h: Math.PI - l[k + 4], paint: PAINTS[Math.floor(chance(n, 1) * PAINTS.length)], seed: chance(n, 2) });
    }
  }

  /// Something left standing: a scooter leans on its stand, its bars turned.
  park(v) {
    const two = !!SCOOTERS[v.name];
    this.list.push({ ...v, roll: two ? -0.11 : 0, steer: two ? -0.2 - 0.25 * v.seed : 0.12 * (v.seed - 0.5), spin: v.seed * 5, parked: true });
  }

  /// One of the traffic, whoever is on it included. It comes round a corner in its own time and leans into it.
  pass(item, dt) {
    const h = Math.atan2(item.hx, -item.hz), two = !!SCOOTERS[item.look], moving = !!(item.cruise || item.speed), seed = chance(item.n, 5);
    if (!moving) { this.park({ name: item.look, x: item.px, y: item.py, z: item.pz, h, paint: item.rgb, seed }); return; }
    const off = item.seenH === undefined ? 0 : wrap(h - item.seenH), step = Math.abs(off) > 2.4 || item.towed ? off : off * Math.min(1, dt * 5);       // near by the traffic turns them itself, wheel after wheel
    item.seenH = item.seenH === undefined ? h : item.seenH + step;
    const rate = dt > 0 && Math.abs(step) < 1 ? step / dt : 0, lean = two ? Math.max(-0.45, Math.min(0.45, Math.atan(rate * item.speed / 9.81))) : 0, turn = Math.max(-0.35, Math.min(0.35, item.towed ? Math.atan(2.4 * rate / Math.max(1.5, item.speed)) : off * 0.5));
    item.lean = (item.lean || 0) + (lean - (item.lean || 0)) * Math.min(1, dt * 6);
    item.turned = ((item.turned || 0) + item.speed * dt / MODELS[item.look].hubs[1]) % (TAU * 60);
    const at = { x: item.px, y: item.py, z: item.pz, h: item.seenH, roll: item.lean, seed };
    this.list.push({ ...at, name: item.look, steer: two ? turn * 0.3 : turn, spin: item.turned, paint: item.rgb });
    if (!two) return;
    const s = SCOOTERS[item.look], from = SCOOTERS.sharp, dx = s.seat[0] - from.seat[0], dy = s.seat[1] - from.seat[1], sit = { ...at, x: at.x + Math.sin(at.h) * dx, y: at.y + dy, z: at.z - Math.cos(at.h) * dx, person: true };
    const shirt = k => SHIRTS[Math.floor(chance(item.n, k) * SHIRTS.length)];
    this.list.push({ ...sit, name: chance(item.n, 6) < 0.6 ? 'man' : 'woman', paint: shirt(8), seed: chance(item.n, 9) });
    if (chance(item.n, 7) < 0.24) this.list.push({ ...sit, name: 'pillion', paint: shirt(10), seed: chance(item.n, 11) });
  }

  /// One vehicle for this frame: {name, x, y, z, h, pitch, roll, steer, spin, paint: [r, g, b], seed, parked}.
  add(v) { this.list.push(v); }

  draw(renderer, frame) {
    const gl = renderer.gl, { eye, planes } = frame, groups = new Map(), under = [];
    const seen = this.list.filter(v => !planes || planes.every(p => p[0] * v.x + p[1] * (v.y + 0.7) + p[2] * v.z + p[3] > -3 * Math.hypot(p[0], p[1], p[2])));
    for (const v of seen) v.d = Math.hypot(v.x - eye[0], v.y + 0.6 - eye[1], v.z - eye[2]);
    seen.sort((a, b) => a.d - b.d);
    const [fine, plain, most] = this.phone ? [8, 26, 3] : [13, 42, 6];
    seen.forEach((v, i) => {
      const q = v.d < fine && i < most ? 0 : v.d < plain ? 1 : 2, key = v.name + q;
      if (!groups.has(key)) groups.set(key, { name: v.name, q, data: [], n: 0 });
      const g = groups.get(key);
      g.n++;
      g.data.push(v.x, v.y, v.z, v.h, v.pitch || 0, v.roll || 0, v.steer || 0, v.spin || 0, ...v.paint, (v.parked ? 1 : -1) * (0.001 + (v.seed || 0)));
      if (v.d < 90 && !v.person) under.push(v.x, v.y, v.z, v.h, ...MODELS[v.name].half);
    });
    if (!seen.length) return;
    gl.disable(gl.CULL_FACE);
    const program = renderer.use('ride', frame);
    for (const g of groups.values()) {
      const m = this.mesh(g.name, g.q);
      if (!m) continue;
      gl.uniform4fv(program.at('uCabin'), MODELS[g.name].cabin.slice(0, 4)); gl.uniform4fv(program.at('uSeats'), MODELS[g.name].cabin.slice(4));
      gl.uniform4fv(program.at('uHubs'), MODELS[g.name].hubs); gl.uniform4fv(program.at('uStem'), MODELS[g.name].stem);
      gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.data);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.data), gl.DYNAMIC_DRAW);
      gl.drawElementsInstanced(gl.TRIANGLES, m.count, m.type, 0, g.n);
      renderer.stats.draws++; renderer.stats.tris += m.count / 3 * g.n;
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (under.length) {
      const p = renderer.programs.rideUnder;
      gl.useProgram(p.program);
      gl.uniformMatrix4fv(p.at('uViewProj'), false, frame.viewProj);
      gl.depthMask(false);
      gl.bindVertexArray(this.under.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.under.data);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(under), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, under.length / 6);
      gl.depthMask(true);
      renderer.stats.draws++; renderer.stats.tris += under.length / 3;
    }
    const cast = renderer.programs.rideCast;
    gl.useProgram(cast.program);
    gl.uniform2f(cast.at('uPixels'), renderer.pane.wide, renderer.pane.tall);
    gl.uniformMatrix4fv(cast.at('uViewProj'), false, frame.viewProj);
    gl.uniform3fv(cast.at('uSun'), renderer.scene.sun);
    gl.uniform1f(cast.at('uDark'), renderer.evening ? 0.16 : 0.32);
    gl.depthFunc(gl.LESS);                                              // depth is written: a shadow never darkens itself twice
    const shadows = new Map();
    for (const g of groups.values()) if (g.q < 2) { const s = shadows.get(g.name) || shadows.set(g.name, { data: [], n: 0 }).get(g.name); s.data.push(...g.data); s.n += g.n; }
    for (const [name, s] of shadows) {
      const m = this.meshes.get(name + 2);
      if (!m) continue;
      gl.uniform4fv(cast.at('uHubs'), MODELS[name].hubs); gl.uniform4fv(cast.at('uStem'), MODELS[name].stem);
      gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.data);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.data), gl.DYNAMIC_DRAW);
      gl.drawElementsInstanced(gl.TRIANGLES, m.count, m.type, 0, s.n);
      renderer.stats.draws++; renderer.stats.tris += m.count / 3 * s.n;
    }
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }
}
