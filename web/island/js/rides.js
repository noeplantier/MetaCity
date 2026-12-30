// The vehicles of the Island Story: the scooters and cars left in the streets, the ones the visitor drives and the
// traffic near by, all drawn by one layer as instances of a few finely modelled types (scooters.js, cars.js). Lacquer that
// mirrors the sky and the trees, glass, rubber, lamps; wheels that roll and handlebars that turn; three meshes a type.
// Whoever rides or drives them is a person like the others (riders.js): the nearest are handed to the crew, face and all.
// Beyond the traffic's near distance the viewer's own small shapes go on, and outside the story nothing here is ever loaded.

import { COMMON } from './renderer.js';
import { SCOOTERS, rig } from './scooters.js';
import { CARS, carRig, carHalf, cabin } from './cars.js';
import { LEFT, RIDER_KINDS, TURN, dressTraffic, typeOf } from './riding.js';
import { ABOARD, FOLK, HELMETS, SEATED, SKINS, TROUSERS } from './riders.js';
import { buildLater } from './ridework.js';
import { Springs, bump } from './bumps.js';
import { rest } from './slopes.js';
import { GLASS, Shards, hurtOf, pack } from './damage.js';

const RIDE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in vec3 aData;      // kind, bone, shade
layout(location = 4) in vec4 iPlace;     // x, y, z, heading
layout(location = 5) in vec4 iPose;      // pitch, roll, steering, how far the wheels have turned
layout(location = 6) in vec4 iPaint;     // its colour; a number of its own, below 0 while it is on the road
#ifdef HURT
layout(location = 7) in vec4 iHurt;      // how stoved in: front, rear, left, right (damage.js)
layout(location = 8) in vec4 iLost;      // the windscreen; the mirrors, 1 hanging, 2 gone; the lamps
uniform vec4 uEnds, uMirror;             // front, rear, half width, 1 on two wheels; a mirror's root x, y, z, how high it is
#endif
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
#ifdef HURT
flat out vec4 vHurt, vLost, vEnds;
#endif
#endif
vec3 about(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
void main() {
  vec3 p = aPos, n = aNormal;
  int bone = int(aData.y + 0.5);
#ifdef HURT
  if (iHurt.x + iHurt.y + iHurt.z + iHurt.w + iLost.x + iLost.y + iLost.z > 0.0) {
    bool two = uEnds.w > 0.5; float own = fract(abs(iPaint.w)) * 17.0, w = uEnds.z;
    float lost = p.z < 0.0 ? iLost.y : iLost.z;
    if (lost > 0.5 && abs(p.z) > uMirror.z && p.y > uMirror.y - 0.02 && p.y < uMirror.y + uMirror.w && abs(p.x - uMirror.x) < 0.17 && bone == (two ? 3 : 0)) {
      vec3 root = vec3(uMirror.x, uMirror.y, sign(p.z) * uMirror.z);
      if (lost > 1.5) p = mix(root, p, 0.06);                                        // snapped off: the stump of its stalk
      else { float s = sign(p.z) * (two ? 2.05 : 1.25); p = about(p - root, vec3(1.0, 0.0, 0.0), s) + root; n = about(n, vec3(1.0, 0.0, 0.0), s); p.y -= 0.02; }      // by its cable
    } else if (bone == 0 || bone == 3) {
      float nose = smoothstep(two ? 0.42 : 1.05, 0.0, uEnds.x - p.x), tail = smoothstep(two ? 0.42 : 0.95, 0.0, p.x - uEnds.y);
      float fold = 0.55 + 0.45 * sin(p.z * 6.3 + own) * cos(p.y * 8.1 + own * 1.7), crease = sin(p.z * 11.0 + p.y * 15.0 + own);
      float in_ = (iHurt.x * nose - iHurt.y * tail) * (two ? 0.09 : 0.36) * fold; p.x -= in_;
      if (!two) p.y += (iHurt.x * nose * step(0.72, p.y) * 0.11 + iHurt.y * tail * step(0.8, p.y) * 0.06) * (0.5 + 0.5 * sin(p.x * 9.0 + own));          // the bonnet buckles up
      n += vec3(0.0, crease * 0.45, cos(p.y * 13.0 + own) * 0.5) * (iHurt.x * nose + iHurt.y * tail) * (two ? 0.4 : 0.85);
      float hangs = smoothstep(0.62, 0.56, p.y) * (smoothstep(0.34, 0.2, uEnds.x - p.x) * max(0.0, iHurt.x - 0.45) + smoothstep(0.34, 0.2, p.x - uEnds.y) * max(0.0, iHurt.y - 0.45)) * (two ? 0.0 : 1.0), low = clamp(0.5 + 0.5 * p.z / w * (sin(own * 3.0) > 0.0 ? 1.0 : -1.0), 0.0, 1.0);
      p.y -= hangs * low * low * 0.42; p.x += hangs * low * 0.10 * sign(p.x);             // the bumper hangs by one corner
      float side = p.z < 0.0 ? iHurt.z : iHurt.w, dent = smoothstep(w * 0.45, w, abs(p.z)) * side * exp(-pow((p.x - 0.35 * sin(own * 5.0)) / (two ? 0.32 : 0.75), 2.0)) * smoothstep(two ? 0.95 : 1.15, 0.6, p.y);
      p.z -= sign(p.z) * dent * (two ? 0.028 : 0.13); n += vec3(sin(p.x * 13.0 + own), sin(p.y * 17.0 + own), 0.0) * dent * 0.55;
      n = normalize(n);
    }
  }
#endif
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
#ifdef HURT
  vHurt = iHurt; vLost = iLost; vEnds = uEnds;
#endif
#endif
  gl_Position = uViewProj * vec4(world, 1.0);
}`;

const list = colours => `vec3[${colours.length}](${colours.map(c => `vec3(${[1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255).toFixed(3)).join()})`).join()})`;
const RIDE_FS = COMMON + `
in vec3 vWorld, vNormal, vLocal, vInto, vColor, vPaint;
in float vShade;
flat in int vKind;
flat in float vSeed;
#ifdef HURT
flat in vec4 vHurt, vLost, vEnds;
#endif
uniform vec4 uHubs, uCabin, uSeats;       // the cabin: half width, foot of the windows, roof, front seats; back wall, windscreen, rows, their distance
uniform mediump sampler2D uFolk;          // those who sit in the cars, from all sides (riders.js)
uniform vec3 uKnown;                      // how many of them are there, and whether the one played is; dots a metre
const vec3 LEGS[4] = ${list(TROUSERS)}, HATS[4] = ${list(HELMETS)}, SKIN[4] = ${list(SKINS)}, SHIRTS[${FOLK.length}] = ${list(FOLK.map(f => f.top))};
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
// The k-th of them, their hips over that point, on the way from p along d; w: how far that is, below 0 when one sees past them.
vec4 sitting(float k, vec3 at, vec3 p, vec3 d, float lod, out float cover) {
  cover = 0.0;
  float flat_ = max(length(d.xz), 1e-3); vec2 D = d.xz / flat_; at.xz += vec2(${ABOARD.middle.toFixed(2)}, 0.0);
  float t = dot(at.xz - p.xz, D) / flat_; vec3 q = p + d * t;
  vec2 uv = vec2(dot(q.xz - at.xz, vec2(-D.y, D.x)) / ${ABOARD.wide.toFixed(2)} + 0.5, 1.0 - (q.y - at.y) / ${ABOARD.high.toFixed(2)});
  if (t <= 0.0 || min(uv.x, uv.y) < 0.02 || max(uv.x, uv.y) > 0.98) return vec4(0.0, 0.0, 0.0, -1.0);
  float a = atan(abs(D.y), D.x) / 3.14159265 * ${(ABOARD.views - 1).toFixed(1)}, j = min(floor(a), ${(ABOARD.views - 2).toFixed(1)}), f = smoothstep(0.4, 0.6, a - j); if (D.y < 0.0) uv.x = 1.0 - uv.x;
  vec4 c = vec4(0.0);
  for (int i = 0; i < 2; i++) { float share = i == 0 ? 1.0 - f : f; if (share > 0.0) c += share * textureLod(uFolk, vec2((j + float(i) + uv.x) / ${ABOARD.views.toFixed(1)}, (k + uv.y) / ${SEATED.toFixed(1)}), lod); }
  cover = smoothstep(0.3, 0.7, c.a); return vec4(c.rgb / max(c.a, 0.01), t);
}
vec3 inside(vec3 p, vec3 d, float lod) {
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
      if (max(abs(x) - 0.07, abs(c.y - uCabin.y + 0.1) - 0.3) < 0.0 || length(max(abs(vec2(x, c.y - head)) - vec2(0.012, 0.035), 0.0)) < 0.045) { t = k; col = vec3(0.022, 0.021, 0.02); }
    }
  }
  if (vSeed < 0.0 && uKnown.x > 0.5) {                                // whoever drives, on the right here, and who goes along
    float own = fract(-vSeed), foot = mix(uCabin.y, uCabin.z, 0.52) - ${(ABOARD.eyes - ABOARD.foot).toFixed(2)}; vec2 D = d.xz / max(length(d.xz), 1e-3);
    float one = step(0.5, fract(own * 41.0)); vec3 light = uSunColor * vec3(0.42, 0.39, 0.34) + mix(uHorizon, uZenith, 0.25) * vec3(0.42, 0.38, 0.33);        // under a roof, what the road and the seats send back is warm
    for (int i = 0; i < 4; i++) {
      float side = i == 0 || i == 2 ? 0.37 : -0.37, back = i < 2 ? 0.0 : uSeats.w, die = fract(own * (i == 1 ? 11.7 : i == 2 ? 17.3 : 23.9));
      if (i > 0 && (uKnown.x < 3.5 || die > (i == 1 ? 0.5 : 0.28) || i > 1 && uSeats.z < 1.5)) continue;
      float k = i == 0 ? (vSeed < -1.5 && uKnown.y > 0.5 ? 4.0 : fract(own * 5.3) < 0.7 || uKnown.x < 1.5 ? 0.0 : 1.0) : 2.0 + (i == 2 ? 1.0 - one : one);        // the two alike never sit in the same car
      if (i == 3 && fract(own * 11.7) <= 0.5) continue;
      float cover; vec4 who = sitting(k, vec3(uCabin.w - back + 0.10, foot, side), p, d, lod, cover);
      float most = max(who.r, max(who.g, who.b)), white = smoothstep(0.22, 0.12, most - min(who.r, min(who.g, who.b))) * smoothstep(0.35, 0.5, most);
      if (k < 3.5) who.rgb *= mix(vec3(1.0), SHIRTS[int(fract(own * 7.0 + float(i) * 0.37) * float(SHIRTS.length()))], white);
      if (cover > 0.0 && who.w - 0.3 * (1.0 - max(D.x, 0.0)) < t) { if (cover > 0.5) t = who.w; col = mix(col, lin(who.rgb) * light * mix(1.0, 0.72, smoothstep(uCabin.y + 0.1, uCabin.z - 0.1, p.y + d.y * who.w)), cover); }
    }
  }
  return col;
}
#ifdef HURT
// Broken glass at p (metres across the pane), from at: x how white, y a gap it fell out of. k: how badly.
vec2 crazed(vec2 p, vec2 at, float k) {
  vec2 d = p - at; float r = length(d) + 1e-4, a = atan(d.y, d.x), px = max(fwidth(p.x) + fwidth(p.y), 0.0006), reach = 0.10 + 1.7 * k * k + 0.25 * k, own = floor(fract(abs(vSeed)) * 90.0);
  float n = 13.0 + floor(k * 9.0), ray = a * n / 6.2832 + 0.55 * (noise(vec2(a * 2.0 + own, r * 5.0)) - 0.5), id = floor(ray), off = abs(fract(ray) - 0.5) * 6.2832 / n * r;
  float long_ = reach * (0.35 + 0.65 * noise(vec2(id * 7.3 + own, 1.5))), rays = (1.0 - smoothstep(0.0011, 0.0011 + px, off)) * (1.0 - smoothstep(long_ * 0.85, long_, r));
  float gap_ = 0.05 + 0.05 * r, ring = r / gap_ + 0.8 * noise(vec2(id * 3.7 + own, 2.0)), rings = (1.0 - smoothstep(0.0009, 0.0009 + px, abs(fract(ring) - 0.5) * gap_)) * step(0.42 + 0.35 * smoothstep(0.0, reach, r), noise(vec2(id * 5.1 + own, floor(ring) * 2.3))) * step(r, long_);
  float star = max(rays, rings * 0.8) * clamp(0.0042 / px, 0.35, 1.0) + (1.0 - smoothstep(0.012, 0.03 + 0.05 * k, r + 0.02 * noise(p * 60.0))) * 0.85;
  float all_ = smoothstep(0.66, 0.8, k); vec2 q = p * 58.0, c = floor(q), f = fract(q); float d1 = 9.0, d2 = 9.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 g = vec2(float(i), float(j)), o = vec2(noise((c + g) * 3.1), noise((c + g) * 3.1 + 17.0)); float e = length(g + o - f); if (e < d1) { d2 = d1; d1 = e; } else d2 = min(d2, e); }
  float crumbs = 0.62 + 0.38 * smoothstep(0.02, 0.2, d2 - d1), gap = all_ * step(noise(p * 5.0 + fract(abs(vSeed)) * 40.0) * 0.55 + r * 0.95, (k - 0.66) * 1.9);
  return vec2(max(star * 0.85, all_ * crumbs), gap);
}
#endif
void main() {
  vec3 V = normalize(uEye - vWorld), N = normalize(vNormal);
  bool behind = dot(N, V) < -0.12;                                     // the inside of a panel
  if (dot(N, V) < 0.0) N = behind ? -N : normalize(N - V * dot(N, V) * 1.02);
  vec3 albedo = vKind == 0 ? vPaint : vColor;
  float gloss = 0.0, rough = 0.0, tint = 0.0, wide = 40.0, sheen = 0.0;
  bool bare = false;                                                  // a window one sees through
  float lod = max(0.0, log2(length(fwidth(vLocal)) * uKnown.z));          // how small what is behind it is seen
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
  else if (vKind == 14) { gloss = 0.9; sheen = 0.5; glow = albedo * (vLocal.z < 0.0 ? vPaint.r : vPaint.g) * mix(1.6, 3.4, uNight); }      // the lamps on the roof of an ambulance, one side then the other (rescue.js)
  else if (vKind == 12) { albedo = SKIN[int(abs(vSeed) * 4.0) & 3] * vColor; gloss = 0.25; rough = 0.6; sheen = 0.06; wide = 9.0; }
  else if (vKind == 11 && uCabin.x < 0.0) {                                            // whoever rides: shirt, trousers, helmet
    int n = int(abs(vSeed) * 64.0); float most = max(vColor.r, max(vColor.g, vColor.b));
    if (most - min(vColor.r, min(vColor.g, vColor.b)) < 0.4 * most) albedo = vColor;                          // hair, soles, what is the same on all
    else if (vColor.r == most) albedo = vPaint * most * (0.94 + 0.06 * noise(vLocal.xy * 60.0));
    else if (vColor.g == most) albedo = LEGS[n & 3] * most;
    else { albedo = HATS[(n >> 2) & 3] * most; gloss = 0.85; sheen = 0.5; }
  }
  else if (vKind == 9) {                                                               // sewn covers, finely grained
    float grain = noise(vLocal.xz * 420.0) + noise(vLocal.xy * 420.0);
    albedo *= 0.92 + 0.08 * grain; gloss = 0.3; rough = 0.4; sheen = 0.12; wide = 12.0;
  }
#ifdef HURT
  vec2 star = vec2(0.0);
  if (vHurt.x + vHurt.y + vHurt.z + vHurt.w + vLost.x + vLost.w > 0.0) {
    bool two = vEnds.w > 0.5; vec3 face = cross(dFdx(vLocal), dFdy(vLocal)); face /= max(length(face), 1e-9);
    float nose = smoothstep(two ? 0.45 : 0.9, 0.0, vEnds.x - vLocal.x), tail = smoothstep(two ? 0.45 : 0.8, 0.0, vLocal.x - vEnds.y);
    float beside = smoothstep(0.35, 0.8, abs(vLocal.z) / vEnds.z) * smoothstep(two ? 1.0 : 1.05, 0.75, vLocal.y) * (vLocal.z < 0.0 ? vHurt.z : vHurt.w), ends = max(vHurt.x * nose, vHurt.y * tail), worn = max(beside, ends * 0.85);
    if (vKind == 5 && (two || vLocal.x > uCabin.w && vLocal.y > uCabin.y - 0.05 && abs(face.z) < 0.6) && vLost.x > 0.02) star = crazed(vec2(vLocal.z, two ? vLocal.y : length(vLocal.xy - vec2(uSeats.y, uCabin.y)) * (vLocal.y > uCabin.y ? 1.0 : -1.0)) * (two ? 2.2 : 1.0), two ? vec2(0.05, 2.35) : vec2((fract(abs(vSeed) * 5.3) - 0.5) * 0.8, 0.38), vLost.x);
    else if (worn > 0.03 && (vKind == 0 || vKind == 1 || vKind == 13 || vKind == 3)) {
      vec2 along = abs(face.x) > 0.75 ? vLocal.zy : vLocal.xy; float own = fract(abs(vSeed)) * 31.0;                    // it slid along the road: strokes, not spots
      float fine = noise(vec2(along.x * 3.1 + own, along.y * 95.0)) * 0.6 + noise(vec2(along.x * 7.0, along.y * 210.0 + own)) * 0.4, patch_ = noise(along * vec2(2.2, 5.5) + own), s = smoothstep(0.0, 0.10, fine * 0.62 + patch_ * 0.62 - mix(1.0, two ? 0.56 : 0.63, worn));
      float deep = smoothstep(0.75, 1.05, worn * (0.45 + patch_)) * s;
      albedo = mix(albedo, two ? mix(albedo * 0.45 + 0.28, vec3(0.13), deep) : mix(vec3(0.58, 0.58, 0.56), vec3(0.40, 0.39, 0.38), deep), s * 0.92); gloss *= 1.0 - 0.8 * s; sheen *= 1.0 - 0.7 * s;
      float line = abs(noise(along * 9.0 + own * 2.0) - 0.5), split = two ? (1.0 - smoothstep(0.004, 0.006 + fwidth(line), line)) * smoothstep(0.45, 0.7, worn) * step(0.55, noise(along * 4.0 + own)) : 0.0; albedo *= 1.0 - 0.9 * split; gloss *= 1.0 - split;       // and it split
    }
    if ((vKind == 6 || vKind == 3 && vLocal.x > 0.2 && !two || vKind == 5 && !two && vLocal.y < uCabin.y - 0.1) && nose > 0.2 && vLost.w > 0.5) { star = crazed(vec2(vLocal.z, vLocal.y) * 2.0, vec2(sign(vLocal.z) * vEnds.z * 1.3, vLocal.y > 0.8 ? 1.9 : 1.4), 0.62); glow = vec3(0.0); albedo *= 0.35; }
    if (vKind == 4 && (vLocal.z < 0.0 ? vLost.y : vLost.z) > 0.5) star = crazed(vLocal.zy * 3.0, vLocal.zy * 3.0 * 0.96, 0.4);
  }
#endif
  float ndv = max(dot(N, V), 0.0), ndl = max(dot(N, uSunDir), 0.0), shade = sunShadow(vWorld, N), open = vShade * (behind ? 0.45 : 1.0);
  vec3 hemi = mix(uBounce * 0.75, mix(uHorizon, uZenith, 0.5), N.y * 0.5 + 0.5);
#ifdef NIGHT
  hemi *= mix(vec3(1.0), NIGHT_AMBIENT, uNight);
#endif
  vec3 base = lin(albedo) * (1.0 - 0.8 * tint), col = base * (uSunColor * ndl * shade * 1.35 * mix(1.0, open, 0.5) + hemi * 0.85 * open);
  col += base * lamplight(vWorld, N) * 1.8 * uNight;
  if (bare) col = inside(vLocal, normalize(vInto), lod);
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
#ifdef HURT
  if (star.x > 0.0 || star.y > 0.0) {                                                // glass that is white with cracks, and a hole into the dark
    vec3 white = vec3(0.74, 0.80, 0.79) * (uSunColor * (0.25 + 0.75 * ndl * shade) + hemi) * 0.62;
    col = mix(col, white, clamp(star.x, 0.0, 1.0) * 0.86); if (star.y > 0.5) col = bare ? inside(vLocal, normalize(vInto), lod) * 0.8 : vec3(0.012);
  }
#endif
  col += lin(glow);
  outColor = vec4(finish(col, vWorld), 1.0);
}`;

// What broke off, lying in the road.
const BIT_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 iAt;       // x, y, z, heading
layout(location = 2) in vec4 iShape;    // length, width, how it is tilted, a number of its own; below 0: glass
layout(location = 3) in vec3 iColor;
uniform mat4 uViewProj;
out vec3 vWorld, vNormal, vTint;
flat out float vGlass;
void main() {
  float own = abs(iShape.w); vec2 q = aCorner * iShape.xy * (1.0 + 0.55 * vec2(sin(own * 40.0 + aCorner.y * 3.0), cos(own * 27.0 + aCorner.x * 3.0)));
  float c = cos(iShape.z), s = sin(iShape.z), lift = 0.25 * iShape.y * (abs(aCorner.x) - 0.5);
  vec3 p = vec3(q.x, q.y * s + lift * c, q.y * c - lift * s); vNormal = vec3(0.0, c, -s);
  float ch = cos(iAt.w), sh = sin(iAt.w); mat2 turn = mat2(ch, sh, -sh, ch); p.xz = turn * p.xz; vNormal.xz = turn * vNormal.xz;
  vWorld = iAt.xyz + p; vWorld.y = max(vWorld.y, iAt.y - 0.004 + 0.3 * abs(p.y)); vTint = iColor; vGlass = iShape.w < 0.0 ? 1.0 : 0.0;
  gl_Position = uViewProj * vec4(vWorld, 1.0);
}`;
const BIT_FS = COMMON + `
in vec3 vWorld, vNormal, vTint;
flat in float vGlass;
out vec4 outColor;
void main() {
  vec3 V = normalize(uEye - vWorld), N = normalize(vNormal); if (dot(N, V) < 0.0) N = -N;
  float ndl = max(dot(N, uSunDir), 0.0), shade = sunShadow(vWorld, N); vec3 hemi = mix(uHorizon, uZenith, 0.5) * 0.8;
  vec3 col = lin(vTint) * (uSunColor * ndl * shade * 1.3 + hemi), H = normalize(V + uSunDir); float spark = pow(max(dot(N, H), 0.0), mix(24.0, 160.0, vGlass));
  col += uSunColor * spark * shade * mix(0.18, 2.4, vGlass) + vGlass * skyColor(reflect(-V, N)) * 0.35;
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

const scooter = s => ({ ...rig(s), half: [0.8, 0.16], cabin: [0, 0, 0, 0, 0, 0, 0, 0], ends: [s.front[0] + s.r[0], s.rear[0] - s.r[0], 0.2, 1], mirror: [s.grip[0] + 0.03, s.grip[1] + 0.02, s.grip[2] - 0.15, 0.22] });
const car = s => ({ ...carRig(s), half: carHalf(s), cabin: cabin(s), ends: [s.side[2][0], s.bed ? s.bed[1] : Math.min(...s.side.map(p => p[0])), s.half, 0], mirror: [s.panes[0][0][0], s.panes[0][0][1] + 0.01, s.half - 0.03, 0.20] });
export const MODELS = {
  ...Object.fromEntries(Object.entries(SCOOTERS).map(([name, s]) => [name, scooter(s)])),
  ...Object.fromEntries(Object.entries(CARS).map(([name, s]) => [name, car(s)])), taxi: car(CARS.mpv),
  ...Object.fromEntries(RIDER_KINDS.map(name => [name, { ...scooter(SCOOTERS.sharp), half: null, cabin: [-1, 0, 0, 0, 0, 0, 0, 0] }])),       // below 0: a person, the paint their shirt's
};
export const NAMES_3D = Object.keys(MODELS);
const FLOATS = 20, TAU = Math.PI * 2;
const SEEN = { scooter: 130, van: 190, car: 190 };                    // metres, as far as the traffic draws its own in detail
const DRAWN = new Set(['scooter', 'car', 'suv', 'van', 'taxi']);      // the kinds of traffic taken over
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
const PAINTS = ['#1a1c20', '#b3201f', '#e6e4de', '#23303f', '#1f4f9a', '#1a1c20', '#8f9499', '#c9402f', '#2f6f63', '#5a2430'].map(hex);
const BEHIND = [-0.6, 0.845];                                         // where the hips of whoever sits behind are
const TOPS = FOLK.map(f => hex(f.top)), WOMEN = FOLK.filter(f => f.body === 'woman'), FACES = { reach: [10, 16], most: [2, 4] };       // so near, and so many, that they are drawn by the crew: phone, computer
let pictured = [];                                                    // those in the cars, worked out once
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
    this.shards = new Shards();
    this.ready = false;                                                 // until every type is there from afar, the older shapes stay
    renderer.lasting = true; this.adopt(); renderer.lasting = false;
    renderer.rides = this;
    this.people = []; this.faces = new Set(); this.cell = ABOARD.cell[this.phone ? 'phone' : 'computer']; this.known = [0, 0, this.cell * 0.7];
    const usual = NAMES_3D.filter(name => name !== 'ambulance');         // that one is asked for when it is called
    Promise.all(usual.map(name => this.ask(name, 2))).then(() => { this.ready = true; usual.forEach(name => this.ask(name, 1)); for (let nth = 0; nth < SEATED - 1; nth++) (pictured[nth] ||= buildLater('aboard', { cell: this.cell, nth })).then(made => this.picture(made, nth), () => { pictured[nth] = null; }); });
  }

  /// Whether this layer draws the traffic's near vehicles of a kind.
  draws(kind) { return this.ready && DRAWN.has(kind); }

  adopt() {
    const r = this.renderer, gl = r.gl;
    r.programs.ride = r.program(RIDE_VS, RIDE_FS);
    r.night.ride = [RIDE_VS, RIDE_FS];
    const sore = [RIDE_VS, RIDE_FS].map(s => s.replace('precision highp float;', 'precision highp float;\n#define HURT'));      // those with a dent: what it takes to draw one is not paid for the others
    r.programs.rideHurt = r.program(...sore); r.night.rideHurt = sore;
    r.programs.rideCast = r.program(RIDE_VS.replace('precision highp float;', 'precision highp float;\n#define HURT\n#define FLATTENED'), CAST_FS);
    r.programs.rideUnder = r.program(UNDER_VS, UNDER_FS);
    r.programs.rideBit = r.program(BIT_VS, BIT_FS); r.night.rideBit = [BIT_VS, BIT_FS];
    this.bits = { vao: gl.createVertexArray(), data: gl.createBuffer() }; gl.bindVertexArray(this.bits.vao);
    r.buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -0.7, 0.9, -1, 1, 0.5, -1, -0.7, 1, 0.5, -0.6, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bits.data); for (const [k, n, at] of [[1, 4, 0], [2, 4, 16], [3, 3, 32]]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, 44, at); gl.vertexAttribDivisor(k, 1); }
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
    return buildLater(name, q).then(made => { if (this.renderer.rides === this) this.meshes.set(key, this.upload(made)); }, () => { setTimeout(() => this.asked.delete(key), 4000); });       // a body that could not be fetched: later
  }

  /// Takes the pictures of those in the cars, or of the one played, who goes under them.
  picture({ wide, tall, data }, row) {
    if (this.renderer.rides !== this) return; const gl = this.renderer.gl;
    gl.activeTexture(gl.TEXTURE15);
    if (!this.folk) {
      this.folk = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.folk); gl.texStorage2D(gl.TEXTURE_2D, 4, gl.RGBA8, ABOARD.views * this.cell, SEATED * this.cell);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    } else gl.bindTexture(gl.TEXTURE_2D, this.folk);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row * this.cell, wide, tall, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.generateMipmap(gl.TEXTURE_2D); if (row < SEATED - 1) this.known[0]++; else this.known[1] = 1;       // they come in their order
  }

  /// The one played, at the wheel: pictured in what they wear.
  portrait(look) {
    const key = look && JSON.stringify(look); if (!key || key === this.worn || !this.known[0]) return; this.worn = key;
    buildLater('aboard', { look, cell: this.cell }).then(made => { if (key === this.worn) this.picture(made, SEATED - 1); }, () => {});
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
    for (let k = 0; k < 5; k++) { gl.enableVertexAttribArray(4 + k); gl.vertexAttribPointer(4 + k, 4, gl.FLOAT, false, FLOATS * 4, k * 16); gl.vertexAttribDivisor(4 + k, 1); }
    gl.bindVertexArray(null);
    return { vao, data, count: index.length, type: small ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT };
  }

  // ------------------------------------------------------------------------------ what there is to draw

  /// Everything on wheels round the visitor: left in the streets, driven or driven away, in the traffic, in the rows
  /// before the houses. The older shapes give way to these once `ready`.
  gather(story) {
    const { w, pose: { eye }, drive, gone, town } = story, dt = Math.min(0.1, Math.max(0, (story.now - (this.then || 0)) / 1000)), near = (x, z, r) => (x - eye[0]) ** 2 + (z - eye[2]) ** 2 < r * r;
    this.then = story.now; if (this.shards.step(dt, story.now / 1000, w.ground)) w.redraw();
    this.list.length = 0; this.people.length = 0; this.ground = w.ground; this.eye = eye; this.lain ||= new Map();
    if (!this.ready) return;
    this.crew = story.crew;
    this.left ||= town.scene.props.flatMap((p, i) => (LEFT[p.model] ? [{ p, name: typeOf(LEFT[p.model], i), far: SEEN[LEFT[p.model]], x: p.x, z: p.z, y: w.ground(p.x, p.z), h: (p.yaw || 0) + Math.PI, paint: hex(p.accent), seed: chance(i, 3) }] : []));
    for (const v of this.left) if (!gone.has(v.p) && near(v.x, v.z, v.far)) this.park(v);
    if (drive) for (const v of drive.fleet.values()) {                  // whatever someone has moved
      const { m } = v;
      if (!v.loose || !m.look || !near(m.x, m.z, m.half ? SEEN.car : SEEN.scooter)) continue;
      const used = v === drive.riding, tip = used || m.down || m.half ? 0 : 1;
      if (used && m.half) this.portrait(this.crew?.moods.get('you')?.look);
      v.tip = v.tip === undefined ? tip : v.tip + (tip - v.tip) * Math.min(1, dt * 7);       // onto its side stand and off it
      v.spin = ((v.spin || 0) + m.v * dt / MODELS[m.look].hubs[1]) % (TAU * 60);
      const on = used && m.lie || rest(v, w.ground, !!SCOOTERS[m.look]);
      this.list.push({ name: m.look, x: m.x, y: w.ground(m.x, m.z) + m.y + on.y, z: m.z, h: m.h, pitch: m.pitch + on.pitch, roll: m.roll + on.roll - 0.11 * v.tip, steer: Math.max(-TURN, Math.min(TURN, m.steer)) - 0.34 * v.tip, spin: v.spin,
                       paint: v.item ? v.item.rgb : hex(v.accent), seed: used ? 2.4 : 0.4, parked: !used && !m.down, hurt: v.hurt || v.item?.hurt });
    }
    const traffic = w.traffic;
    dressTraffic(traffic);
    this.face(traffic?.close || []);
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
    const two = !!SCOOTERS[v.name], key = v.x * 8191 + v.z, on = this.lain.get(key) || rest({}, this.ground, two, v); this.lain.set(key, on); if (this.lain.size > 6000) this.lain.clear();
    this.list.push({ ...v, pitch: on.pitch, roll: on.roll - (two ? 0.11 : 0), steer: two ? -0.2 - 0.25 * v.seed : 0.12 * (v.seed - 0.5), spin: v.seed * 5, parked: true });
  }

  /// Which riders are near enough to be somebody: the crew draws those, each with their own face, once their body is there.
  face(close) {
    const k = this.phone ? 0 : 1, reach = FACES.reach[k], near = []; if (!this.crew) return;
    for (const item of close) {
      if (!item.look || item.free || !SCOOTERS[item.look] || !(item.cruise || item.speed)) continue;
      const away = Math.hypot(item.px - this.eye[0], item.pz - this.eye[2]); if (away < reach * 2.6) near.push([away * (this.faces.has(item) ? 0.8 : 1), item]);
    }
    near.sort((a, b) => a[0] - b[0]); this.faces.clear();
    for (const [away, item] of near.slice(0, FACES.most[k] + 2)) {
      const all = this.riders(item).filter(Boolean).every(npc => this.crew.has(npc, away)); if (all && away < reach && this.faces.size < FACES.most[k]) this.faces.add(item);
    }
  }

  /// Who is on a scooter of the traffic: always the same people, the one behind only on some.
  riders(item) {
    if (!item.riders) {
      const one = FOLK[Math.floor(chance(item.n, 6) * FOLK.length)], two = chance(item.n, 7) < 0.24 ? WOMEN.filter(f => f !== one)[Math.floor(chance(item.n, 10) * (WOMEN.length - 1))] : null;
      item.riders = [one, two].map((f, i) => f && { id: `rider${item.n}${i ? 'b' : ''}`, dress: 'folk' + f.k, folk: f, stranger: true, tone: f.tone });
    }
    return item.riders;
  }

  /// One of the traffic, whoever is on it included. It comes round a corner in its own time and leans into it.
  pass(item, dt) {
    const h = Math.atan2(item.hx, -item.hz), two = !!SCOOTERS[item.look], moving = !!(item.cruise || item.speed), seed = chance(item.n, 5);
    if (!moving) { this.park({ name: item.look, x: item.px, y: item.py, z: item.pz, h, paint: item.rgb, seed, hurt: item.hurt }); return; }
    const off = item.seenH === undefined ? 0 : wrap(h - item.seenH), step = Math.abs(off) > 2.4 || item.towed ? off : off * Math.min(1, dt * 5);       // near by the traffic turns them itself, wheel after wheel
    item.seenH = item.seenH === undefined ? h : item.seenH + step;
    const rate = dt > 0 && Math.abs(step) < 1 ? step / dt : 0, lean = two ? Math.max(-0.45, Math.min(0.45, Math.atan(rate * item.speed / 9.81))) : 0, turn = Math.max(-0.35, Math.min(0.35, item.towed ? Math.atan(2.4 * rate / Math.max(1.5, item.speed)) : off * 0.5));
    item.lean = (item.lean || 0) + (lean - (item.lean || 0)) * Math.min(1, dt * 6);
    item.turned = ((item.turned || 0) + item.speed * dt / MODELS[item.look].hubs[1]) % (TAU * 60);
    const M = MODELS[item.look], sh = Math.sin(item.seenH), ch = -Math.cos(item.seenH), base = M.hubs[0] - M.hubs[2], spring = item.springs ||= new Springs(), away = Math.hypot(item.px - this.eye[0], item.pz - this.eye[2]);
    if (away < 95) {                                                    // it stands on the road as it is: along the slope, on its springs, nose down when it brakes
      const under = k => [item.px + sh * k, item.pz + ch * k], [fx, fz] = under(M.hubs[0]), [rx, rz] = under(M.hubs[2]), g = this.ground;
      spring.over(bump(fx, fz), bump(rx, rz), base);
      spring.step(dt, { front: g(fx, fz), rear: g(rx, rz), base, bank: two ? 0 : Math.atan2(g(item.px + ch * 0.6, item.pz - sh * 0.6) - g(item.px - ch * 0.6, item.pz + sh * 0.6), 1.2), v: item.speed, turn: two ? 0 : rate * item.speed, soft: two ? 2.3 : 1.5, dive: two ? 0.010 : 0.0065 });
    } else { spring.was = null; spring.pitch = spring.pitch || 0; spring.roll = spring.roll || 0; spring.y = 0; }
    const at = { x: item.px, y: item.py + spring.y, z: item.pz, h: item.seenH, roll: item.lean + spring.roll - 0.045 * (item.foot || 0), pitch: spring.pitch, seed };
    this.list.push({ ...at, name: item.look, steer: two ? turn * 0.3 : turn, spin: item.turned, paint: item.rgb, hurt: item.hurt });
    if (!two) return;
    // whoever rides is not part of the machine: they stay more upright in a bend, give with the bumps a moment late, lean on
    // their hands when it brakes, and put a foot down when it stops
    const s = SCOOTERS[item.look], from = SCOOTERS.sharp, dx = s.seat[0] - from.seat[0], dy = s.seat[1] - from.seat[1], t = this.then / 1000 + seed * 40;
    const give = item.give ||= { y: 0, v: 0 }; for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) { const q = Math.min(left, 1 / 60); give.v += ((spring.y - give.y) * 190 - give.v * 13) * q; give.y += give.v * q; }
    item.foot = Math.max(0, Math.min(1, (item.foot || 0) + (item.speed < 0.35 ? dt * 3 : -dt * 4)));
    const sway = item.speed > 0.5 ? 0.012 * Math.sin(t * 1.7) : 0.02 * Math.sin(t * 0.6), rises = Math.max(-0.02, Math.min(0.03, (spring.y - give.y) * -0.9));
    const sit = { ...at, x: at.x + Math.sin(at.h) * dx, y: at.y + dy + rises, z: at.z - Math.cos(at.h) * dx, roll: at.roll * 0.82 + sway, pitch: spring.slope * 0.7 + spring.p * 0.5 + Math.max(-0.09, Math.min(0.04, spring.acc * 0.016)), person: true };
    const [one, other] = this.riders(item), near = this.faces.has(item);
    for (const [npc, name, seat, roll] of [[one, one.folk.body + (item.foot > 0.5 ? '_stop' : ''), from.seat, sit.roll], [other, 'pillion', BEHIND, at.roll * 0.88 - sway]]) {
      if (!npc) continue;
      if (!near) { this.list.push({ ...sit, roll, name, paint: TOPS[npc.folk.k], seed: npc.folk.code - 0.001 }); continue; }
      const [a, up] = seat, y = Math.cos(roll) * up, out = Math.sin(roll) * up, c = Math.cos(sit.pitch), s_ = Math.sin(sit.pitch), ahead = c * a - s_ * y, sn = Math.sin(at.h), cs = Math.cos(at.h);       // where that leaves the hips
      this.people.push({ npc, x: sit.x + sn * ahead + cs * out, z: sit.z - cs * ahead + sn * out, heading: at.h, state: 'ride', phase: 0, t: t + (npc === other ? 7 : 0), on: { type: item.look, steer: npc === one ? turn * 0.3 : 0, foot: npc === one ? item.foot : 0, behind: npc === other }, seat: { y: sit.y + s_ * a + c * y, roll, pitch: sit.pitch } });
    }
  }

  /// One vehicle for this frame: {name, x, y, z, h, pitch, roll, steer, spin, paint: [r, g, b], seed, parked}.
  add(v) { this.list.push(v); }

  /// The pieces in the road, all in one go.
  litter(renderer, frame) {
    const near = this.shards.list.filter(b => (b.x - frame.eye[0]) ** 2 + (b.z - frame.eye[2]) ** 2 < 45 * 45); if (!near.length) return; const gl = renderer.gl;
    renderer.use('rideBit', frame); gl.disable(gl.CULL_FACE); gl.bindVertexArray(this.bits.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.bits.data);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(near.flatMap((b, i) => [b.x, b.y, b.z, b.h, b.l, b.w, b.tilt, (b.kind === GLASS ? -1 : 1) * (0.05 + (b.born * 0.37 + i * 0.173) % 1), ...b.paint])), gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, near.length); gl.bindVertexArray(null); renderer.stats.draws++; renderer.stats.tris += near.length * 2;
  }

  draw(renderer, frame) {
    const gl = renderer.gl, { eye, planes } = frame, groups = new Map(), under = [];
    const seen = this.list.filter(v => !planes || planes.every(p => p[0] * v.x + p[1] * (v.y + 0.7) + p[2] * v.z + p[3] > -(Math.hypot(...MODELS[v.name].half || [0.9]) + 0.8) * Math.hypot(p[0], p[1], p[2])));       // no farther out of the picture than it is long: what is not seen takes no one's place
    for (const v of seen) v.d = Math.hypot(v.x - eye[0], v.y + 0.6 - eye[1], v.z - eye[2]);
    seen.sort((a, b) => a.d - b.d);
    const [fine, plain, most, many] = this.phone ? [8, 26, 3, 14] : [13, 42, 6, 28];       // `many`: a row of forty scooters is not drawn whole to its end
    seen.forEach((v, i) => {
      const q = v.d < fine && i < most ? 0 : v.d < plain && i < many ? 1 : 2, hurt = !!v.hurt && hurtOf(v.hurt) > 0, key = v.name + q + (hurt ? '!' : '');
      if (!groups.has(key)) groups.set(key, { name: v.name, q, hurt, data: [], n: 0 });
      const g = groups.get(key);
      g.n++;
      g.data.push(v.x, v.y, v.z, v.h, v.pitch || 0, v.roll || 0, v.steer || 0, v.spin || 0, ...v.paint, (v.parked ? 1 : -1) * (0.001 + (v.seed || 0)), ...pack(v.hurt));
      if (v.d < 90 && !v.person) under.push(v.x, v.y, v.z, v.h, ...MODELS[v.name].half);
    });
    this.litter(renderer, frame);
    if (!seen.length) return;
    gl.disable(gl.CULL_FACE);
    let program = null, was = null;
    for (const g of [...groups.values()].sort((a, b) => a.hurt - b.hurt)) {
      if (g.hurt !== was) { was = g.hurt; program = renderer.use(g.hurt ? 'rideHurt' : 'ride', frame); }
      const m = this.mesh(g.name, g.q);
      if (!m) continue;
      gl.uniform4fv(program.at('uCabin'), MODELS[g.name].cabin.slice(0, 4)); gl.uniform4fv(program.at('uSeats'), MODELS[g.name].cabin.slice(4));
      if (this.folk && MODELS[g.name].cabin[0] > 0) { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, this.folk); }
      gl.uniform1i(program.at('uFolk'), 15); gl.uniform3fv(program.at('uKnown'), this.known);
      gl.uniform4fv(program.at('uHubs'), MODELS[g.name].hubs); gl.uniform4fv(program.at('uStem'), MODELS[g.name].stem);
      if (g.hurt) { gl.uniform4fv(program.at('uEnds'), MODELS[g.name].ends); gl.uniform4fv(program.at('uMirror'), MODELS[g.name].mirror); }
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
      gl.uniform4fv(cast.at('uHubs'), MODELS[name].hubs); gl.uniform4fv(cast.at('uStem'), MODELS[name].stem); gl.uniform4fv(cast.at('uEnds'), MODELS[name].ends); gl.uniform4fv(cast.at('uMirror'), MODELS[name].mirror);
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
