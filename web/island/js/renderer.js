// WebGL2 renderer. Facades, roofs, road markings and water are computed per pixel from a few bytes
// per vertex, so a whole district stays small. The sun never moves, so shadows are drawn once for
// the district, and once more, sharper, around whatever is being looked at from close by. A
// top-down map of the district, also drawn once, gives the ground its contact shadows and water.

import { KINDS, FLOATS, isPerson } from './traffic.js';
import { moverShapes, SHADE } from './vehicles.js';
import { sub, cross, dot, unit, triangle, kitShapes } from './shapes.js';
import { droneShapes, DRONE_VS, DRONE_FS, HUBS, ROTOR_HEIGHT } from './drone.js';
import { islandShapes } from './island.js';
import { paintSurfaces, painted, SIZE as SURFACE, LAYERS as SURFACES } from './surfaces.js';
import { LUT, paintLook } from './grade.js';
import { SHARE, SIZE as CELL } from './bumps.js';
import { getLookProfile, LOD, hexLinear, hexRgb } from './look.js';

export const MOODS = {
  shibuyaNeon:        { zenith: '#3f6fd0', horizon: '#b4d0ee', bounce: '#77706a', sun: '#ffe8c4', elevation: 36, azimuth: 232, land: '#8e8981' },
  sacredSite:         { zenith: '#6f86bd', horizon: '#f3cd9c', bounce: '#7a6650', sun: '#ffdca2', elevation: 31, azimuth: 248, land: '#998c76' },
  parisianCore:       { zenith: '#6f8cbc', horizon: '#d2d9e2', bounce: '#7d756a', sun: '#fff1da', elevation: 40, azimuth: 222, land: '#a39b8d' },
  skyscraperCorridor: { zenith: '#4368a8', horizon: '#bccfe8', bounce: '#706c68', sun: '#fff3dd', elevation: 38, azimuth: 240, land: '#98948c' },
  londonSilver:       { zenith: '#6f87b4', horizon: '#c9d2de', bounce: '#736c64', sun: '#f7f3ea', elevation: 38, azimuth: 215, land: '#938e85' },
  nycDusk:            { zenith: '#4a62a4', horizon: '#dcc0ae', bounce: '#6c6058', sun: '#ffd2a0', elevation: 27, azimuth: 252, land: '#6f6d6c' },
  beachResort:        { zenith: '#3f86de', horizon: '#d6e4d2', bounce: '#8d8a58', sun: '#ffeeca', elevation: 48, azimuth: 205, land: '#869255' },
};

const CITY_CODE = { tokyo: 0, paris: 1, newyork: 2, london: 3, denpasar: 4, seoul: 5, busan: 5 };   // 5: Korea
const WATER = {               // deep colour, colour by the bank
  tokyo: ['#27445a', '#3a5c6b'], paris: ['#35503f', '#4a6252'], newyork: ['#23394f', '#3a5466'],
  london: ['#4d4c3f', '#5d5946'], denpasar: ['#0b5480', '#57bdb4'], seoul: ['#2d4a5a', '#44666e'], busan: ['#12506e', '#3f9aa6'],
};
const PADDIES = { Canggu: 1, Seminyak: 1, Sanur: 1, Kuta: 1, Uluwatu: 2 };   // 1 rice fields, 2 dry scrub
const WATER_LEVEL = -3.5;

const srgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const linear = hex => srgb(hex).map(v => v * v);
/// The linear colour that tone() shows as `hex`: the painted skies are given as they should look.
export const unTone = hex => srgb(hex).map(shown => {
  const y = shown * shown, a = 2.51 - 2.43 * y, b = 0.03 - 0.59 * y;
  return (-b + Math.sqrt(b * b + 4 * a * 0.14 * y)) / (2 * a);
});
const skyOf = (top, mid, low, away, haze) => ({ top: unTone(top), mid: unTone(mid), low: unTone(low), away: srgb(away), haze });
/// The painted skies, and how much thicker the air is under each. `glow`: what a low sun adds round its bearing; `under`: the
/// clouds it lights from below, away from it and toward it; `disc`: how high it is drawn, against the light it stands for.
export const SKIES = {
  golden: { ...skyOf('#4a659c', '#c98385', '#eea262', '#dd9a72', 1.6), glow: [0.55, 0.20, 0.03], under: [0.70, 0.28, 0.24, 1.6, 0.58, 0.13], disc: 1 },
  dawn: { ...skyOf('#5f95cf', '#d6cbc8', '#fbd2a0', '#d9c6ba', 1.2), glow: [0.46, 0.22, 0.06], under: [0.84, 0.56, 0.50, 1.5, 0.84, 0.46], disc: 0.5 },
  evening: { ...skyOf('#140c42', '#2c246c', '#685694', '#3a3470', 1.5), glow: [0, 0, 0], under: [0, 0, 0, 0, 0, 0], disc: 1 },
};
/// The low light of the day: where the sun stands and its colours. Late in the day it goes down in the west; in a town that
/// looks east (`dawn`) it has just come up over the sea, and the air is clearer and cooler. `air`: how much light the sky itself gives.
const LOW = {
  golden: { elevation: 14, azimuth: 256, sun: '#ffb866', force: 1.28, zenith: '#46629c', horizon: '#f2a868', bounce: '#8f6544', tint: '#efaa6c', air: 1 },
  dawn: { elevation: 14, azimuth: 113, sun: '#ffcd98', force: 1.5, zenith: '#8fb0da', horizon: '#ffdfc6', bounce: '#a89280', tint: '#e9cdb8', air: 1.42 },
};
const AWAY = [0.60, 0.72, 0.88];

// ---------------------------------------------------------------------------------- shaders

/// The painted pictures (surfaces.js), for the shaders that lay them on what they draw.
export const forNight = source => source.replace('#version 300 es', '#version 300 es\n#define NIGHT 1');
/// The same with what an open beach asks for (WAVELIB): only a town that has one draws with it. Left in the others' shaders, where
/// nothing calls it, it still made every pixel of their ground dearer.
export const forSurf = source => source.replace('#version 300 es', '#version 300 es\n#define SURF 1');
const forCliff = source => forSurf(source).replace('#define SURF 1', '#define SURF 1\n#define NO_BEACH 1');      // the ground of a coast without sand: no wave runs up it, and its sea is drawn apart. The code alone cost 1 to 4 ms a frame

export const SURFLIB = `
uniform mediump sampler2DArray uSurf;   // tone and marks: grass 0, earth 1, sand 2, asphalt 3, plaster 4, paving 5
const float uPaint = 1.0;
`;

export const COMMON = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
uniform vec3 uEye, uSunDir, uSunColor, uZenith, uHorizon, uBounce, uLand;
uniform vec3 uSkyTop, uSkyLow;   // the sky as it is painted and as distance fades into it; by day, zenith and horizon
uniform vec3 uAway;             // the colour the story's far things drift to
uniform float uFill;            // light bouncing about at the foot of tall streets
uniform vec2 uFog;
uniform float uTime;
uniform mat4 uLight;
uniform sampler2DShadow uShadow;
uniform float uTexel;
const int uCity = 4;       // Bali, the only one of the cities in this game: as a constant it leaves the others' code out of the shaders. Left in, that code made the ground 1 ms dearer
uniform int uStreet;     // 1 where the ground floors have doors and recessed fronts
uniform mat4 uLightNear;
uniform sampler2DShadow uShadowNear;
uniform float uNear;       // 1 when the close-up shadow map is in use
uniform float uNearTexel;
uniform float uShadowMode; // 0: off, 1: close-only/fast, 2: full
const float uStyle = 1.0;  // the look of the Island Story, the only one here
uniform vec3 uLookWallA, uLookWallB, uLookStone, uLookTrim, uLookGlass, uLookFoliageA, uLookFoliageB, uLookAwning, uLookDepthTint;
uniform vec4 uLookFacade, uLookAtmo;
uniform vec3 uLookStreet;
uniform vec2 uLookDepth;
uniform float uDry;             // 1 on the Bukit, where little rain stays: leaves there are small, greyer and yellower
uniform float uNight;           // 1 in the evening ambiance, 0 by day
uniform vec4 uLamps[16];        // x, y, z, reach: the lanterns and street lamps nearest the point of view
uniform vec3 uLampTints[16];    // and the colour of each: the warm one of a street lamp, or what a place of the night has put up
uniform int uLampCount;

float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
vec3 lin(vec3 c) { return c * c; }

// The eye narrows: ten bulbs over a lane light it, and do not whiten it.
vec3 narrowed(vec3 light) { float top = max(light.r, max(light.g, light.b)), more = max(0.0, top - 0.24); return light * (top - more + more / (1.0 + more * 3.6)) / max(top, 0.001); }
// The warm pools lamps and lanterns throw on what is near them. No lamps are given by day.
// How far a light is from the warm one of a lamp nobody has coloured: 0 for that one, 1 for a blue, a violet, a green, a red.
float hued(vec3 light) { return clamp(length(light.gb - vec2(0.5, 0.2) * light.r) / (max(light.r, max(light.g, light.b)) + 0.04) * 3.2, 0.0, 1.0); }
vec3 lamplight(vec3 p, vec3 n) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < uLampCount; i++) {
    vec3 d = uLamps[i].xyz - p;
    float reach = uLamps[i].w, l = length(d);
    if (l >= reach) continue;
    float f = 1.0 - l / reach;
    sum += uLampTints[i] * f * f * clamp(dot(n, d / max(l, 0.01)) * 0.7 + 0.4, 0.0, 1.0);
  }
  return narrowed(sum);
}

#ifdef NIGHT
const vec3 NIGHT_AMBIENT = vec3(0.54, 0.48, 0.52);          // what is left of the sky's light once the sun is down
#endif

// Part of each unit cell of x lying in [lo, hi), smoothed over w, fading to its average far away.
float band(float x, float lo, float hi, float w) {
  w = max(w, 1e-4);
  float f = fract(x);
  float c = smoothstep(lo - w, lo + w, f) - smoothstep(hi - w, hi + w, f);
  return mix(c, hi - lo, clamp(w * 2.6 - 0.55, 0.0, 1.0));
}

float softShadow(sampler2DShadow map, vec3 c, float texel, float bias) {
  float s = 0.0;
  for (int i = -1; i <= 1; i++)
    for (int j = -1; j <= 1; j++)
      s += texture(map, vec3(c.xy + vec2(i, j) * texel, c.z - bias));
  return s / 9.0;
}

float castShadow(vec3 world, vec3 n) {
  if (uShadowMode < 0.5) return 0.85;
  float slope = clamp(1.0 - max(dot(n, uSunDir), 0.0), 0.0, 1.0);
  float close = 1.0, edge = 1.0;                    // edge: how much of the district map to use
  if (uNear > 0.5) {
    vec4 q = uLightNear * vec4(world + n * 0.22 + uSunDir * 0.12, 1.0);
    vec3 c = q.xyz * 0.5 + 0.5;
    float away = max(abs(c.x - 0.5), abs(c.y - 0.5));
    if (away < 0.49 && c.z < 1.0) {
      close = softShadow(uShadowNear, c, uNearTexel, 0.00010 + 0.00032 * slope);
      edge = smoothstep(0.40, 0.49, away);
      if (edge <= 0.0 || uShadowMode < 1.5) return close;
    }
  }
  if (uShadowMode < 1.5 && length(world - uEye) > 220.0) return 0.92;
  vec4 p = uLight * vec4(world + n * 0.7 + uSunDir * 0.5, 1.0);
  vec3 c = p.xyz * 0.5 + 0.5;
  if (c.x <= 0.0 || c.x >= 1.0 || c.y <= 0.0 || c.y >= 1.0 || c.z >= 1.0) return 1.0;
  float bBias = 0.00045 + 0.0012 * slope;
  float raw = uShadowMode < 1.5 ? texture(uShadow, vec3(c.xy, c.z - bBias)) : softShadow(uShadow, c, uTexel, bBias);
  float border = smoothstep(0.44, 0.50, max(abs(c.x - 0.5), abs(c.y - 0.5)));
  float broad = mix(raw, 1.0, border);
  return mix(close, broad, edge);
}

// Streets get light back from every wall around them, which one sun and a sky do not give: a cast
// shadow takes away part of the sun only.
float sunShadow(vec3 world, vec3 n) {
  float lit = castShadow(world, n);
  return uShadowMode < 0.5 ? lit : mix(1.0, lit, uStyle > 0.5 ? 0.58 : 0.45);
}

// The same for a leaf or a blade of grass, too small for soft edges: one reading of the sharp map, or of the broad one.
float leafShade(vec3 world) {
  if (uShadowMode < 0.5) return 0.85;
  vec3 c = (uLightNear * vec4(world + uSunDir * 0.35, 1.0)).xyz * 0.5 + 0.5;
  bool near = uNear > 0.5 && max(abs(c.x - 0.5), abs(c.y - 0.5)) < 0.48;
  if (!near) c = (uLight * vec4(world + uSunDir * 1.2, 1.0)).xyz * 0.5 + 0.5;
  float lit = near ? texture(uShadowNear, vec3(c.xy, c.z - 0.0003)) : texture(uShadow, vec3(c.xy, c.z - 0.0012));
  return mix(1.0, lit, 0.58);
}

vec3 skyColor(vec3 d) {
  vec3 col = mix(uSkyLow, uSkyTop, pow(clamp(d.y, 0.0, 1.0), 0.5));
  float s = max(dot(d, uSunDir), 0.0);
  col += uSunColor * (pow(s, 700.0) * 3.0 + pow(s, 14.0) * 0.10);
  if (uNight > 0.0) {                                  // the last of the sunset, low in the west
    float west = pow(max(-d.x / max(length(d.xz), 1e-4), 0.0), 2.0);
    col += vec3(0.42, 0.15, 0.09) * exp(-abs(d.y) * 9.0) * (0.25 + 0.75 * west) * uNight;
  }
  return col;
}

vec3 tone(vec3 c) {
  c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);
  return sqrt(clamp(c, 0.0, 1.0));
}

vec3 finish(vec3 col, vec3 world) {
  vec3 ray = world - uEye;
  float d = length(ray);
  float f = 1.0 - exp(-pow(max(d - uFog.x, 0.0) / uFog.y, 2.0));
  // city-specific atmospheric aerial depth (stronger near the ground, clears at altitude)
  float heightAtten = exp(-max(world.y, 0.0) * uLookDepth.y);
  float depthVeil = (1.0 - exp(-max(d - 45.0, 0.0) * uLookDepth.x)) * heightAtten;
  col = mix(col, uLookDepthTint, clamp(depthVeil * 0.55, 0.0, 0.48));
  // haze glows a little towards the sun
  vec3 haze = uSkyLow + uSunColor * pow(max(dot(ray / max(d, 1.0), uSunDir), 0.0), 8.0) * uLookAtmo.z;
  vec3 outC = tone(mix(col, haze, f));
  outC = clamp((outC - 0.5) * uLookAtmo.y + 0.5, 0.0, 1.0);
  if (uStyle > 0.5) {                               // the story: colours as the eye finds them, blue distance
    float luma = dot(outC, vec3(0.299, 0.587, 0.114));
    float green = clamp((outC.g - max(outC.r, outC.b)) * 4.0, 0.0, 1.0);     // the eye finds foliage less loud than a screen does
    outC = clamp(mix(vec3(luma), outC, 0.94 - 0.1 * green), 0.0, 1.0);
    outC = mix(outC, outC * outC * (3.0 - 2.0 * outC), 0.26);           // a gentle S-curve: the eye keeps detail in the shade
    outC += vec3(0.026, 0.026, 0.032) * (1.0 - smoothstep(0.04, 0.4, luma));
    outC = mix(outC, uAway, 0.38 * (1.0 - exp(-max(d - 70.0, 0.0) / 620.0)));
  }
  return outC;
}
`;

/// The swell of an open beach, told once: the sand, the water and the waves that stand up (breakers.js) all ask here where one is.
export const WAVELIB = `
uniform vec2 uOpen;              // which way the open sea lies
uniform vec2 uReef;              // a coast behind a reef: how far out it lies (0: none), and the metres of a step of the map past 135 m (coast.js); below 0, the metres out where the waves of an open beach rise
// Waves come one after the other, each with a number of its own; one end of it lands before the other.
const int WAVES = 4;                                     // as many as can be told apart at once, the last ones only by what they left on the sand
const float EVERY = 8.0, CLIMB = 2.9;                    // seconds from one to the next; seconds a sheet of water takes to climb the sand
struct Wave { float off, strong, breaks, broken, landed, reach; };      // metres off the shore, below 0 where its water has climbed the sand; 0 to 1; metres off the shore where it breaks; how far broken, 0 to 1; seconds since it landed, negative before; how far up it runs
Wave waveAt(int i, float q) {                            // q: metres along the coast
  float n = floor(uTime / EVERY) - float(i), rise = -uReef.x, takes = rise / 3.15;
  float s = uTime - n * EVERY - 3.5 - (noise(vec2(q * 0.012 + n * 5.1, n * 1.7)) - 0.5) * 5.5 - (noise(vec2(q * 0.06, n * 2.3)) - 0.5) * 1.4;
  Wave w;
  w.strong = (0.55 + 0.45 * hash21(vec2(n, 3.0))) * (0.30 + 0.70 * smoothstep(0.20, 0.60, noise(vec2(q * 0.014 + n * 9.7, n * 0.9))));
  w.landed = s - takes;
  w.reach = 2.0 + 4.6 * w.strong;
  if (w.landed < 0.0) w.off = rise - s * (4.3 - 1.15 / takes * s);
  else {                                                 // up the sand and back, slower and slower
    float t = w.landed / CLIMB - 1.0;
    w.reach *= 0.75 + 0.5 * noise(vec2(q * 0.09, n * 3.1));
    w.off = -w.reach * max(1.0 - t * t, 0.0);
  }
  w.breaks = 7.0 + 11.0 * w.strong + max(0.0, rise - 40.0) * 0.5;       // further out over a reef; surfers.js says the same
  w.broken = 1.0 - smoothstep(w.breaks - 4.5, w.breaks, w.off);
  return w;
}
/// Metres from the still water to its crest.
float waveHeight(Wave w) {
  float up = 1.0 - smoothstep(w.breaks + 2.0, -uReef.x, w.off);
  return (0.30 + 0.95 * w.strong) * mix(0.10, 1.0, up * up) * mix(0.42, 1.0, smoothstep(0.0, w.breaks, w.off)) * smoothstep(-0.2, 3.0, w.off);
}
`;

export const WATERLIB = WAVELIB + `
#ifdef SURF
#define OPEN_BEACH (uReef.x < 0.0)
#else
#define OPEN_BEACH false
#endif
uniform vec3 uDeep, uShallow;
uniform float uFoam;
uniform sampler2D uField;        // the story's own map (field.js): bare ground, and how far out the sea is
uniform vec4 uFieldBox;
uniform vec3 uSand;              // the story's sand, against Canggu's: 1 for the same
uniform sampler2D uCover;        // the kinds of the open ground (country.js), and where that picture lies; none in a town alone
uniform vec4 uCoverBox;
/// Past the edge of that map, where it ends on land: the sea all the same, if the picture of the country has it there.
float beyond(vec2 p, float off) {
  float past = length(max(max(uFieldBox.xy - p, p - uFieldBox.xy - 1.0 / uFieldBox.zw), 0.0));
  if (past <= 0.0 || uCoverBox.z <= 0.0) return off;
  float kind = textureLod(uCover, (p - uCoverBox.xy) * uCoverBox.zw, 0.0).r * 255.0;
  return kind > 253.5 && kind < 254.5 ? 2.0 + past * 0.5 : off;
}
/// Metres off the beach; -20 inland. Past the edge of the map the sea only gets wider.
float seaward(vec2 p) {
  float off = texture(uField, (p - uFieldBox.xy) * uFieldBox.zw).g * 255.0 - 20.0;
  if (OPEN_BEACH) { off += 20.0; off = off < 240.0 ? off * 0.25 - 20.0 : 40.0 + (off - 240.0) * 13.0; }          // an open beach is measured closely (coast.js)
  if (uReef.x != 0.0) {                                 // along the coast the reef keeps its distance: only the way out counts
    if (uReef.x > 0.0 && off > 135.0) off = 135.0 + (off - 135.0) * uReef.y;
    return off < -19.0 ? beyond(p, off) : off + max(dot(max(p - uFieldBox.xy - 1.0 / uFieldBox.zw, 0.0) - max(uFieldBox.xy - p, 0.0), uOpen), 0.0);
  }
  return off < -19.0 ? beyond(p, off) : off + length(max(max(uFieldBox.xy - p, p - uFieldBox.xy - 1.0 / uFieldBox.zw), 0.0));
}

// What stands about water in the story, trees, walls and roofs, dark against the sky in its reflection, up to an edge
// that rises and falls along the horizon. \`reach\`: how high that edge stands, 1 along a river.
vec2 riverAcross = vec2(0.0);          // set by the ground before it draws a river: which way its banks lie
vec3 skyline(vec3 R, vec3 sky, float reach) {
  vec2 d = normalize(R.xz + 1e-4);
  float n = noise(d * 5.0 + 7.0);                                           // one look-up: the edge, and what stands there
  float top = 0.02 + reach * (0.05 + 0.16 * n);
  float hide = 1.0 - smoothstep(top - 0.06, top + 0.06, R.y);
  if (hide <= 0.0) return sky;
  vec3 things = mix(vec3(0.08, 0.11, 0.06), vec3(0.20, 0.18, 0.13), fract(n * 5.0));
  things = lin(things) * (uSunColor * max(uSunDir.y, 0.0) * 0.5 + mix(uHorizon, uZenith, 0.5) * 0.5);
  return mix(sky, things, hide);
}

// The story's water: a brown-green river that the banks and the sky colour, and a sea with its swell, breakers and lace of foam.
vec3 liveWater(vec3 world, float inner, float shade) {
  vec2 p = world.xz;
  float t = uTime, off = seaward(p), sea = smoothstep(-19.5, -12.0, off), away = length(uEye - world);
  float calm = exp(-away / 90.0), fine = exp(-away / 24.0);
  vec2 flow = mix(vec2(0.10, -0.32), vec2(0.45, 0.12), sea) * t;
  // a river runs along its bed: across is where the distance to the banks changes, and it keeps one way down
  vec2 across = riverAcross;
  vec2 along = length(across) > 1e-5 ? normalize(vec2(-across.y, across.x)) : normalize(vec2(0.3, -0.95));
  if (dot(along, vec2(0.3, -0.95)) < 0.0) along = -along;
  vec2 side = vec2(-along.y, along.x);
  float speed = mix(0.25, 0.9, smoothstep(0.5, 0.9, inner)) * (1.0 - sea);
  vec2 run = vec2(dot(p, along), dot(p, side));                             // metres down and across the stream
  vec2 q = p * 0.42 + flow, r = p * 1.7 - flow * 1.6, w = p * 0.075 + vec2(t * 0.10, 0.02 * t);
  vec2 streak = vec2(run.x * 0.3 - t * speed * 0.8, run.y * 0.9);           // ripples drawn out down the stream
  vec2 slope = vec2(0.0);
  if (calm > 0.03) slope += (vec2(noise(q), noise(q + 41.0)) - 0.5) * 0.9 * calm * (sea + (1.0 - sea) * 0.45);
  if (away < 110.0 && sea < 1.0) { vec2 g = (vec2(noise(streak), noise(streak + 29.0)) - 0.5) * 1.3 * (1.0 - sea); slope += (side * g.x + along * g.y * 0.35) * exp(-away / 30.0); }
  if (fine > 0.03) slope += (vec2(noise(r), noise(r + 23.0)) - 0.5) * 0.55 * fine;
  if (sea > 0.0) {
    slope += (vec2(noise(w), noise(w + 17.0)) - 0.5) * 0.8 * sea;
    // long swell, rolling in: out at sea straight from the open, near the shore turned to meet it, spent where it breaks
    float near = 1.0 - smoothstep(60.0, 150.0, off), high = 1.1 * sea * exp(-away / 700.0) * smoothstep(6.0, 40.0, off);
    if (near > 0.0) {
      vec2 out2 = vec2(seaward(p + vec2(16.0, 0.0)), seaward(p + vec2(0.0, 16.0))) - off;          // measured over sixteen metres: the map only knows whole ones
      out2 = dot(out2, out2) > 1e-4 ? normalize(out2) : uOpen;
      slope += out2 * cos(off * 0.085 + noise(vec2(dot(p, vec2(-out2.y, out2.x)) * 0.006, 3.0)) * 3.0 - t * 0.55) * high * near;
    }
    if (near < 1.0) slope += uOpen * cos(dot(p, uOpen) * 0.085 + noise(vec2(dot(p, vec2(-uOpen.y, uOpen.x)) * 0.006, 3.0)) * 3.0 - t * 0.55) * high * (1.0 - near);
  }
  vec3 V = normalize(uEye - world), n = normalize(vec3(slope.x * mix(0.16, 0.24, sea), 1.0, slope.y * mix(0.16, 0.24, sea)));
  vec3 R = reflect(-V, n); R.y = abs(R.y) + 0.02;
  vec3 Rg = R;                                         // the sun's glitter comes off the facets themselves
  R = normalize(vec3(R.x, R.y + 0.17 * sea, R.z));     // a rough sea, seen low, shows the faces of its waves that lean toward you: higher, bluer sky
  float fresnel = 0.025 + 0.975 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  float deep = smoothstep(4.0, 130.0, off), bank = smoothstep(0.50, 0.95, inner);
  vec3 body = mix(mix(vec3(0.40, 0.36, 0.23), vec3(0.23, 0.26, 0.16), bank), mix(mix(vec3(0.50, 0.55, 0.45), vec3(0.20, 0.47, 0.47), smoothstep(0.0, 26.0, off)), vec3(0.06, 0.24, 0.33), deep), sea);
  vec3 light = uSunColor * max(uSunDir.y, 0.0) * (0.45 + 0.55 * shade) + mix(uHorizon, uZenith, 0.5) * 0.55 + 0.05;
  vec3 sky = skyColor(R);
  sky = mix(sky, vec3(dot(sky, vec3(0.3, 0.6, 0.1))), 0.35) * mix(0.62, 0.85, sea);       // trees and haze stand in the reflection
  vec3 Rs = normalize(mix(reflect(-V, vec3(0.0, 1.0, 0.0)), R, 0.1));       // the edge of the trees, not torn by each ripple
  sky = mix(skyline(Rs, sky, 0.8), sky, sea);
  vec3 col = mix(lin(body) * light, sky, clamp(fresnel, 0.0, mix(0.7, 0.62, sea)));
  if (sea < 1.0 && fine > 0.02) {                     // bubbles and scraps of foam carried down, more where it runs fast
    vec2 c = vec2(run.x - t * speed * 1.3, run.y) / vec2(0.5, 0.22), cell = floor(c);
    float bit = step(0.992 - 0.01 * speed, hash21(cell + 3.0)) * smoothstep(0.6, 0.85, inner) * (1.0 - smoothstep(0.15, 0.4, length((fract(c) - 0.5) * vec2(1.0, 1.6))));
    col = mix(col, lin(vec3(0.78, 0.76, 0.68)) * light, bit * fine * (1.0 - sea) * 0.55);
  }
  col += uSunColor * pow(clamp(dot(Rg, uSunDir), 0.0, 1.0), 320.0) * shade * 2.2 * mix(0.04, 1.0, smoothstep(6.0, 28.0, away));          // right under the eye the sun would be one white patch: there it is only a gleam
  if (sea > 0.0 && off < 110.0) {
    float along = noise(vec2(p.y * 0.018, floor(t * 0.02))) * 14.0 + noise(p * 0.05) * 6.0;
    float ph = (off + along) * 0.155 + t * 0.62, crest = pow(0.5 + 0.5 * sin(ph), 9.0), behind = pow(0.5 + 0.5 * sin(ph - 0.9), 3.0);
    float surf = smoothstep(-6.0, 8.0, off) * (1.0 - smoothstep(48.0, 105.0, off)), broken = smoothstep(0.34, 0.62, noise(vec2(p.y * 0.035, floor(ph / 6.2832) * 7.0)));
    float lace = smoothstep(0.42, 0.72, noise(p * 0.9 + vec2(t * 0.25, 0.0)) * 0.6 + noise(p * 3.1 - t * 0.2) * 0.4);
    float foam = surf * broken * (crest * (0.55 + 0.45 * lace) + behind * lace * 0.55);
    float sheet = 1.0 - smoothstep(0.50, 0.72, inner);                    // the last thin sheet running up the sand: the sand shows through
    col = mix(col, mix(lin(vec3(0.42, 0.36, 0.26)) * light * 0.78, sky, 0.28), sheet * 0.8 * sea);
    foam = max(foam, (1.0 - smoothstep(0.0, 0.03, inner - 0.5 + (lace - 0.5) * 0.04)) * 0.85 + sheet * lace * 0.3);   // a lace of foam at its front
    col += lin(vec3(0.10, 0.34, 0.30)) * uSunColor * surf * pow(0.5 + 0.5 * sin(ph + 0.7), 5.0) * 0.5 * broken;             // light through the face of a wave
    col = mix(col, lin(vec3(0.93, 0.95, 0.94)) * (uSunColor * 0.75 * (0.6 + 0.4 * shade) + mix(0.28, 0.07, uNight)), clamp(foam, 0.0, 1.0) * sea);
  } else if (sea <= 0.0) col = mix(col, lin(vec3(0.33, 0.29, 0.19)) * light, (1.0 - smoothstep(0.46, 0.60, inner)) * 0.55);                          // mud shows through at the edge
  return col;
}

// A coast behind a reef: a lagoon, clear and shallow, over sand, weed and coral, with bars where it is ankle deep; ripples in
// patches of light air, and a thin lace where it laps the beach. The swell breaks far out on the reef, and the deep sea begins there.
/// The sky as a hardly ruffled sea gives it back. Under a painted sky, when the sun is low, that is less than the sky itself, whose
/// brightness would wash the water out: peach far out, silver, then blue near by.
vec3 givenBack(vec3 R, float low) {
  vec3 sky = skyColor(R);
  sky = mix(sky, vec3(dot(sky, vec3(0.3, 0.6, 0.1))), 0.22) * 0.90;
  if (low <= 0.0) return sky;
  vec3 dim = uSkyLow / (1.0 + 0.85 * dot(uSkyLow, vec3(0.3, 0.6, 0.1))), high = uSkyTop * 1.2, silver = vec3(1.05, 1.0, 0.96) * dot(dim + high, vec3(0.15, 0.30, 0.05));
  return mix(sky, mix(mix(dim, silver, smoothstep(0.02, 0.17, R.y)), high, smoothstep(0.17, 0.46, R.y)) + uSunColor * pow(max(dot(R, uSunDir), 0.0), 14.0) * 0.14, low);
}
float reefAt(vec2 p) { return uReef.x + (noise(p * 0.0045 + 3.0) - 0.5) * 130.0 + (noise(p * 0.021) - 0.5) * 26.0; }
vec3 lagoon(vec3 world, float inner, float shade, float off) {
  vec2 p = world.xz, ray = p - uEye.xz, coastwise = vec2(-uOpen.y, uOpen.x);
  float t = uTime, away = length(uEye - world), calm = exp(-away / 80.0), fine = exp(-away / 22.0), low = 1.0 - smoothstep(0.22, 0.55, uSunDir.y);
  float past = off - reefAt(p), sea = smoothstep(-6.0, 50.0, past);
  float breeze = mix(0.30, 1.0, smoothstep(0.34, 0.68, noise(p * 0.017 + t * vec2(0.021, 0.013))));       // cat's paws: glassy here, ruffled there
  vec2 air = vec2(0.24, 0.10) * t, slope = (vec2(noise(p * 0.16 + air * 0.5), noise(p * 0.16 + air * 0.5 + 17.0)) - 0.5) * 0.34;
  if (calm > 0.03) slope += (vec2(noise(p * 0.75 + air), noise(p * 0.75 + air + 41.0)) - 0.5) * 0.62 * calm * breeze;
  if (fine > 0.03) slope += (vec2(noise(p * 2.7 - air * 1.8), noise(p * 2.7 - air * 1.8 + 23.0)) - 0.5) * 0.46 * fine * breeze;
  float ph = (off + noise(p * 0.10) * 6.0) * 0.78 + t * 0.85, edge = smoothstep(0.0, 3.0, off) * (1.0 - smoothstep(8.0, 20.0, off));       // wavelets a hand high, coming in
  slope -= uOpen * cos(ph) * 0.55 * edge * calm;
  if (sea > 0.0) slope += uOpen * cos(dot(p, uOpen) * 0.085 + noise(vec2(dot(p, coastwise) * 0.006, 3.0)) * 3.0 - t * 0.55) * 1.1 * sea * exp(-away / 900.0);
  vec3 V = normalize(uEye - world), n = normalize(vec3(slope.x * 0.17, 1.0, slope.y * 0.17)), R = reflect(-V, n);
  R.y = abs(R.y) + 0.02;
  vec3 Rg = R;
  R = normalize(vec3(R.x, R.y + mix(0.05, 0.13, low) + 0.12 * sea, R.z));
  float fresnel = 0.022 + 0.978 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  // what lies under it
  float bar = smoothstep(0.54, 0.74, noise(p * 0.0125 + 5.0)) * smoothstep(40.0, 100.0, off) * (1.0 - smoothstep(-110.0, -40.0, past));
  float depth = max(min(max(off, 0.0) * 0.045, 1.15) + 0.85 * smoothstep(40.0, 170.0, off) - 1.5 * bar, 0.03) + 14.0 * smoothstep(-8.0, 70.0, past);
  float weed = smoothstep(0.49, 0.60, noise(p * 0.027 + 11.0) * 0.64 + noise(p * 0.12) * 0.36) * smoothstep(16.0, 36.0, off) * (1.0 - bar);
  float coral = smoothstep(-200.0, -60.0, past) * smoothstep(0.42, 0.58, noise(p * 0.055 + 3.0) * 0.55 + noise(p * 0.19) * 0.45);
  vec3 sand = lin(vec3(0.60, 0.565, 0.47) * uSand) * (0.90 + 0.2 * noise(p * 0.5));
  sand *= mix(0.60, 1.0, smoothstep(0.50, 0.74, inner));                                                  // as dark as the wet sand it goes on from
  vec3 bottom = mix(mix(sand, lin(vec3(0.24, 0.31, 0.16)), weed * 0.82), lin(vec3(0.35, 0.30, 0.19)), coral * 0.75);
  if (fine > 0.05 && low < 0.99) {                      // the sun's net of light on the sand
    float net = 1.0 - 3.4 * abs(noise(p * 3.1 + vec2(t * 0.55, t * 0.22)) - noise(p * 3.9 - vec2(t * 0.43, t * 0.48) + 40.0));
    bottom *= 1.0 + 0.95 * net * net * step(0.0, net) * fine * shade * (1.0 - low) * smoothstep(0.03, 0.30, depth);
  }
  vec3 through = exp(-vec3(1.45, 0.29, 0.20) * depth), body = bottom * through + lin(mix(vec3(0.07, 0.46, 0.50), vec3(0.045, 0.215, 0.335), sea)) * (1.0 - through);
  vec3 light = uSunColor * max(uSunDir.y, 0.0) * (0.45 + 0.55 * shade) + mix(uHorizon, uZenith, 0.5) * 0.55 + 0.05;
  vec3 sky = givenBack(R, low);
  vec3 col = mix(body * light, sky, clamp(fresnel, 0.0, mix(mix(0.36, 0.28, sea), 0.80, low)) * smoothstep(0.0, 0.05, depth));
  col += uSunColor * pow(clamp(dot(Rg, uSunDir), 0.0, 1.0), mix(320.0, 150.0, low)) * shade * mix(1.9, 1.5, low);
  // the lace: where it laps the sand, on the wavelets, and out on the reef
  float lace = mix(0.35, smoothstep(0.42, 0.72, noise(p * 1.1 + vec2(t * 0.2, 0.0)) * 0.6 + noise(p * 3.6 - t * 0.16) * 0.4), calm);
  float foam = (1.0 - smoothstep(0.0, 0.020, inner - 0.5 + (lace - 0.5) * 0.030)) * 0.62;
  foam = max(foam, pow(0.5 + 0.5 * sin(ph + 0.4), 12.0) * edge * lace * 0.55 * smoothstep(0.40, 0.62, noise(vec2(dot(p, coastwise) * 0.07, floor((ph + 0.4) / 6.2832) * 7.0))));
  if (past > -70.0) {
    foam = max(foam, smoothstep(-65.0, -2.0, past) * (1.0 - smoothstep(2.0, 26.0, past)) * smoothstep(0.38, 0.70, noise(vec2(dot(p, coastwise) * 0.03, off * 0.09 + t * 0.10))) * 0.75);
    if (past > 0.0) {                                   // a breaker on the reef stands before what lies behind it: how high the line of sight passes there
      vec2 out2 = (vec2(seaward(p + vec2(24.0, 0.0)), seaward(p + vec2(0.0, 24.0))) - off) / 24.0;
      float d = length(ray), back = min(past / max(dot(ray / d, out2), 0.10), d), high = (uEye.y - world.y) * back / d, at = dot(p - ray / d * back, coastwise);
      float wave = 2.6 * smoothstep(0.36, 0.78, noise(vec2(at * 0.011, t * 0.10)) * 0.6 + noise(vec2(at * 0.045 + 9.0, t * 0.22)) * 0.4);
      foam = max(foam, (1.0 - smoothstep(wave * 0.72, wave, high)) * smoothstep(0.15, 0.7, wave) * 0.95);
    }
  }
  return mix(col, lin(vec3(0.93, 0.95, 0.94)) * (uSunColor * 0.75 * (0.6 + 0.4 * shade) + mix(0.28, 0.07, uNight)), clamp(foam, 0.0, 1.0));
}

// An open beach the swell breaks on: dark water with sand in it, foam left behind each wave that has broken, and the sheet that
// climbs the beach. The waves themselves stand up near by (breakers.js); further off they are painted here.
vec3 openBody(float off) {
  vec3 sand = vec3(0.63, 0.57, 0.475) * uSand * 0.62;                  // seen through a hand's depth of water
  return mix(mix(mix(sand, vec3(0.245, 0.305, 0.29), smoothstep(-0.5, 7.0, off)), vec3(0.115, 0.30, 0.325), smoothstep(4.0, 34.0, off)), vec3(0.045, 0.19, 0.285), smoothstep(26.0, 150.0, off));
}
// The net that foam makes on water: threads round cells of no one shape, 1 on a thread. And how white it is there where foam lies so thick, 0 to 1.
float foamNet(vec2 p) {
  vec2 q = p + (vec2(noise(p * 0.8), noise(p * 0.8 + 19.0)) - 0.5) * 1.5;
  return max(1.0 - abs(noise(q * 1.3) * 2.0 - 1.0), (1.0 - abs(noise(q * 3.7 + 7.0) * 2.0 - 1.0)) * 0.97) - 0.075 * noise(p * 5.5 + 3.0) - 0.05 * noise(p * 17.0);        // and the threads are bubbles: they thin and break
}
// No sheet of water ends in a line: how far ahead of itself it is here, metres.
float ragged(vec2 p) { return (noise(p * 0.55) - 0.5) * 1.5 + (noise(p * 2.3) - 0.5) * 0.45; }
float foamOn(float net, float thick) { return smoothstep(0.93 - thick, 0.96 - thick * 0.5, net) * smoothstep(0.0, 0.05, thick) * mix(0.72, 1.0, smoothstep(0.05, 0.4, thick)); }
vec3 foamLight(float shade) { return lin(vec3(0.93, 0.95, 0.94)) * (uSunColor * 0.75 * (0.6 + 0.4 * shade) + mix(0.28, 0.07, uNight)); }
/// The water alone; face: how much of a wave's dark front is painted on it.
vec3 openWater(vec3 world, float shade, float off, float face) {
  vec2 p = world.xz, flow = vec2(0.30, 0.10) * uTime;
  float t = uTime, q = dot(p, vec2(-uOpen.y, uOpen.x)), rise = -uReef.x, away = length(uEye - world), calm = exp(-away / 90.0), fine = exp(-away / 24.0), low = 1.0 - smoothstep(0.22, 0.55, uSunDir.y);
  vec2 slope = (vec2(noise(p * 0.10 + flow * 0.3), noise(p * 0.10 + flow * 0.3 + 17.0)) - 0.5) * 0.8;
  if (calm > 0.03) slope += (vec2(noise(p * 0.46 + flow), noise(p * 0.46 + flow + 41.0)) - 0.5) * 0.85 * calm;
  if (fine > 0.03) slope += (vec2(noise(p * 1.9 - flow * 1.5), noise(p * 1.9 - flow * 1.5 + 23.0)) - 0.5) * 0.55 * fine;
  slope += uOpen * cos(dot(p, uOpen) * 0.17 + noise(vec2(q * 0.007, 3.0)) * 4.0 + t * 0.785) * 0.85 * smoothstep(rise * 0.6, rise * 1.4, off) * exp(-away / 800.0);
  vec3 V = normalize(uEye - world), n = normalize(vec3(slope.x * 0.22, 1.0, slope.y * 0.22)), R = reflect(-V, n);
  R.y = abs(R.y) + 0.02;
  vec3 Rg = R;
  R = normalize(vec3(R.x, R.y + 0.14, R.z));
  float fresnel = 0.025 + 0.975 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  vec3 light = uSunColor * max(uSunDir.y, 0.0) * (0.45 + 0.55 * shade) + mix(uHorizon, uZenith, 0.5) * 0.55 + 0.05;
  vec3 col = mix(lin(openBody(off)) * light, givenBack(R, low), clamp(fresnel, 0.0, mix(0.60, 0.80, low)));
  col = mix(col, lin(vec3(0.11, 0.27, 0.27)) * light, clamp(face, 0.0, 0.8));
  return col + uSunColor * pow(clamp(dot(Rg, uSunDir), 0.0, 1.0), mix(320.0, 160.0, low)) * shade * 1.8;
}
vec3 openSea(vec3 world, float shade, float off) {
  vec2 p = world.xz;
  float foam = 0.0, face = 0.0, q = dot(p, vec2(-uOpen.y, uOpen.x)), rise = -uReef.x;
  if (off < rise + 10.0) {
    float away = length(uEye - world), flat_ = smoothstep(105.0, 145.0, away), thick = 0.04 * (1.0 - smoothstep(4.0, 20.0, off)), ahead = off < rise ? ragged(p) : 0.0;       // what is left between two waves
    for (int i = 0; i < WAVES; i++) {
      Wave w = waveAt(i, q);
      if (w.landed > 3.0 || w.off > rise) continue;
      float d = off - w.off, fresh = 1.0 - smoothstep(0.0, 6.0 + 15.0 * w.strong, d), spent = 1.0 - smoothstep(0.4, 3.0, w.landed);
      thick = max(thick, w.broken * smoothstep(-0.12, 0.12, d + ahead) * (0.10 * fresh + 0.75 * fresh * fresh * fresh * fresh) * spent);
      if (flat_ > 0.0) {                                 // too far for one that stands up: its dark face, its white top
        float high = waveHeight(w);
        face = max(face, flat_ * high * exp(-(d + 0.9) * (d + 0.9) * 0.9));
        foam = max(foam, flat_ * max(w.broken, 0.6 * smoothstep(0.6, 1.1, high)) * exp(-d * d * 0.7) * spent);
      }
    }
    foam = max(foam, foamOn(foamNet(p + uOpen * uTime * 0.12), thick) * 0.92);
    float close_ = exp(-away / 12.0);                    // close by it is bubbles, with the water between them
    if (foam > 0.02 && close_ > 0.05) { vec2 b = p + uOpen * uTime * 0.12; foam *= 1.0 - close_ * 0.85 * smoothstep(0.42, 0.72, noise(b * 19.0) * 0.55 + noise(b * 53.0 + 5.0) * 0.45); }
  }
  return mix(openWater(world, shade, off, face), foamLight(shade), clamp(foam, 0.0, 1.0));
}
/// What the waves that have landed do to the sand, up metres above the shore: x a sheet of water over it, y foam, z how wet it is.
vec3 swash(vec2 p, float up) {
  float q = dot(p, vec2(-uOpen.y, uOpen.x)), net = foamNet(p + uOpen * uTime * 0.12), thick = 0.0;
  up -= ragged(p);
  vec3 r = vec3(0.0);
  for (int i = 0; i < WAVES; i++) {
    Wave w = waveAt(i, q);
    if (w.off > 1.2) continue;                         // still out at sea
    float t = max(w.landed, 0.0) / CLIMB, front = -w.off, most = t < 1.0 ? front : w.reach;
    float under = 1.0 - smoothstep(most - 0.10, most + 0.06, up);
    float film = under * (1.0 - smoothstep(front - 0.8, front + 0.5, up)) * (1.0 - smoothstep(1.85, 2.2, t));
    float rim = under * smoothstep(most - mix(0.50, 0.12, min(t, 1.0)), most - 0.03, up) * (1.0 - smoothstep(1.1, 2.6, t));        // the edge it pushes before it, and leaves behind
    thick = max(thick, under * (0.42 * exp(-max(front - up, 0.0) * 1.1) * (1.0 - 0.8 * min(t, 1.0)) + 0.075) * (1.0 - smoothstep(0.9, 2.0, t)) * w.broken);
    r = max(r, vec3(film, rim * smoothstep(0.35, 0.75, net), under * (1.0 - smoothstep(1.3, 4.0, t))));
  }
  r.y = max(r.y, foamOn(net, thick));
  return r;
}

vec3 water(vec3 world, float inner, float shade) {
  if (uStyle > 0.5) {
#ifndef NO_BEACH
    if (OPEN_BEACH) { float off = seaward(world.xz); if (off > -19.0) return openSea(world, shade, off); }
#endif
    if (uReef.x > 0.0) { float off = seaward(world.xz); if (off > -19.0) return lagoon(world, inner, shade, off); }
    return liveWater(world, inner, shade);
  }
  vec2 p = world.xz;
  float fade = clamp(max(fwidth(p.x), fwidth(p.y)) * 0.25, 0.0, 1.0);
  float t = uTime;
  vec2 slope = vec2(noise(p * 0.11 + vec2(t * 0.16, t * 0.09)) - 0.5 + (noise(p * 0.37 - vec2(t * 0.21, t * 0.05)) - 0.5) * 0.6,
                    noise(p * 0.13 + vec2(-t * 0.11, t * 0.15) + 31.0) - 0.5 + (noise(p * 0.41 + vec2(t * 0.07, -t * 0.19)) - 0.5) * 0.6);
  vec3 n = normalize(vec3(slope.x * (1.0 - fade), 6.0, slope.y * (1.0 - fade)));
  vec3 V = normalize(uEye - world), R = reflect(-V, n);
  R.y = abs(R.y);
  float fresnel = 0.03 + 0.97 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  float offshore = smoothstep(0.55, 0.98, inner);
  vec3 body = lin(mix(uShallow, uDeep, offshore)) * (uSunColor * max(uSunDir.y, 0.0) * (0.35 + 0.65 * shade) + lin(uZenith) * 0.5 + mix(0.25, 0.05, uNight));
  float mirror = fresnel * 1.25 + 0.06;
  vec3 col = mix(body, skyColor(R), clamp(mirror, 0.0, 1.0));
  col += uSunColor * pow(max(dot(R, uSunDir), 0.0), 260.0) * shade * 1.6;
  if (uFoam > 0.5) {                                   // surf rolling in
    float line = noise(p * 0.08) * 0.14;
    float wave = sin((inner + line) * 46.0 + t * 1.3);
    float foam = smoothstep(0.62, 1.0, wave) * (1.0 - smoothstep(0.62, 0.86, inner)) * smoothstep(0.3, 0.6, noise(p * 0.35 + t * 0.1));
    col = mix(col, lin(vec3(0.95)) * (uSunColor * 0.9 + mix(0.3, 0.08, uNight)), foam);
  }
  return col;
}
`;

/// Where rice grows in the open and how old it is: the rules of GROUND_FS, for the blades of the story (field.js).
export const RICELIB = `
float openLand(float built, float water) { return (1.0 - smoothstep(0.0, 0.09, built)) * (1.0 - smoothstep(0.0, 0.3, water)); }
vec3 riceColour(float pick) { return pick < 0.34 ? vec3(0.30, 0.41, 0.15) : pick < 0.62 ? vec3(0.41, 0.48, 0.19) : pick < 0.82 ? vec3(0.62, 0.52, 0.26) : vec3(0.40, 0.49, 0.22); }
void paddyAt(vec2 p, out float pick, out float dike) {
  vec2 q = mat2(0.94, -0.34, 0.34, 0.94) * p;
  q += (vec2(noise(p * 0.021), noise(p * 0.021 + 37.0)) - 0.5) * 30.0;
  vec2 size = vec2(24.0, 14.0);
  q.x += hash21(vec2(floor(q.y / size.y), 5.0)) * size.x;
  pick = hash21(floor(q / size) * 1.7);
  dike = max(band(q.x / size.x, 0.0, 0.035, 0.002), band(q.y / size.y, 0.0, 0.05, 0.004));
}
`;

const NO_CLEARINGS = new Float32Array(32), NO_REEF = new Float32Array(2), LAMP = [1, 0.5, 0.2];          // the light of a lamp nobody has coloured

/// Building vertices are 16-bit steps inside their chunk: position = step * uScale + uOrigin.
const NONE4 = new Float32Array(4), ZERO3 = new Float32Array(3), ONE3 = new Float32Array([1, 1, 1]);
function decode(gl, program, chunk) {
  gl.uniform3fv(program.at('uOrigin'), chunk ? chunk.origin : ZERO3);
  gl.uniform3fv(program.at('uScale'), chunk ? chunk.scale : ONE3);
}

const BUILDING_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 aNormal;
layout(location = 2) in vec2 aUV;
layout(location = 3) in vec4 aInfo;
layout(location = 4) in vec4 aColour;
layout(location = 5) in float aGround;
uniform mat4 uViewProj;
uniform vec3 uOrigin;
uniform vec3 uScale;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vUV;
out float vHeight;
flat out int vMat;
flat out vec4 vInfo;
flat out vec4 vColour;
void main() {
  vec3 pos = aPos * uScale + uOrigin;
  vWorld = pos;
  vNormal = aNormal.xyz;
  vMat = int(aNormal.w * 127.0 + 0.5);
  vUV = aUV / 20.0;
  vHeight = pos.y - (aGround * uScale.y + uOrigin.y);
  vInfo = aInfo;
  vColour = aColour;
  gl_Position = uViewProj * vec4(pos, 1.0);
}`;

const BUILDING_FS = COMMON + SURFLIB + `
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
in float vHeight;
flat in int vMat;
flat in vec4 vInfo;
flat in vec4 vColour;
out vec4 outColor;

const float SPACING[15] = float[15](1.6, 2.8, 2.6, 3.0, 3.2, 3.6, 3.2, 2.4, 2.4, 2.5, 2.4, 2.5, 2.6, 2.2, 3.0);
const float FLOOR[15] = float[15](3.6, 3.2, 3.3, 4.0, 4.4, 3.1, 3.1, 3.2, 3.1, 3.4, 3.0, 3.4, 3.3, 3.2, 3.0);

vec3 wallColor(int style, float r, float r2) {
  if (style == 1) {
    if (uCity == 0) {
      if (r < 0.26) return vec3(0.87, 0.86, 0.83);
      if (r < 0.44) return vec3(0.68, 0.69, 0.70);
      if (r < 0.62) return vec3(0.80, 0.71, 0.59);
      if (r < 0.74) return vec3(0.58, 0.40, 0.31);
      if (r < 0.86) return vec3(0.70, 0.77, 0.80);
      return vec3(0.93, 0.90, 0.84);
    }
    if (uCity == 5) {                              // painted render, beige tile, red brick villas, granite, pink tile
      if (r < 0.20) return vec3(0.87, 0.86, 0.82);
      if (r < 0.36) return vec3(0.82, 0.73, 0.60);
      if (r < 0.52) return vec3(0.62, 0.35, 0.27);
      if (r < 0.64) return vec3(0.61, 0.62, 0.63);
      if (r < 0.76) return vec3(0.86, 0.74, 0.68);
      if (r < 0.88) return vec3(0.80, 0.70, 0.50);
      return vec3(0.72, 0.76, 0.79);
    }
    return mix(vec3(0.72, 0.71, 0.68), vec3(0.87, 0.84, 0.78), r);
  }
  if (style == 2) return mix(vec3(0.84, 0.74, 0.56), vec3(0.93, 0.88, 0.76), r);
  if (style == 3) return mix(vec3(0.84, 0.80, 0.72), vec3(0.93, 0.91, 0.85), r);
  if (style == 4) return mix(vec3(0.76, 0.70, 0.58), vec3(0.88, 0.84, 0.74), r);
  if (style == 5) return r2 < 0.22 ? vec3(0.90, 0.87, 0.80) : mix(vec3(0.74, 0.56, 0.40), vec3(0.88, 0.76, 0.58), r);
  if (style == 6) return mix(vec3(0.64, 0.54, 0.38), vec3(0.82, 0.72, 0.54), r);
  if (style == 7) return mix(vec3(0.82, 0.76, 0.64), vec3(0.93, 0.89, 0.79), r);
  if (style == 9) return mix(vec3(0.83, 0.71, 0.50), vec3(0.90, 0.82, 0.63), r);
  if (style == 10) {
    if (r2 < 0.30) return mix(vec3(0.58, 0.31, 0.23), vec3(0.70, 0.40, 0.28), r);
    if (r2 < 0.46) return vec3(0.89, 0.87, 0.82);
    return mix(vec3(0.66, 0.52, 0.34), vec3(0.78, 0.65, 0.44), r);
  }
  if (style == 13) {
    if (r2 < 0.40) return mix(vec3(0.55, 0.27, 0.19), vec3(0.68, 0.36, 0.25), r);
    if (r2 < 0.58) return vec3(0.44, 0.31, 0.24);
    if (r2 < 0.78) return mix(vec3(0.70, 0.57, 0.40), vec3(0.80, 0.69, 0.52), r);
    return mix(vec3(0.70, 0.67, 0.60), vec3(0.84, 0.80, 0.72), r);
  }
  return mix(vec3(0.76, 0.66, 0.52), vec3(0.88, 0.80, 0.66), r);
}

vec3 stoneColor() {
  return uLookStone;
}

// What a pane reflects: the sky, and below it the roofline across the street.
vec3 reflection(vec3 R) {
  float a = atan(R.z, R.x) * 11.0;
  // one city on both sides of eye level (R.y = 0): a jump there draws a band across every tower
  vec3 city = mix(uBounce * 0.55, uHorizon * 0.45, hash11(floor(a * 2.0) + floor(max(R.y, 0.0) * 40.0)));
  if (R.y <= 0.0) return mix(city, uBounce * 0.6, clamp(-R.y * 3.0, 0.0, 1.0));
  float roof = 0.03 + 0.20 * hash11(floor(a)) * (0.35 + 0.65 * hash11(floor(a * 3.7) + 5.0));
  return mix(city, skyColor(R), smoothstep(roof - 0.012, roof + 0.012, R.y));
}

// What the doors are painted in, by city.
vec3 doorPaint(float r) {
  if (uCity == 0) return r < 0.5 ? vec3(0.58, 0.60, 0.63) : vec3(0.16, 0.17, 0.19);
  if (uCity == 1) return r < 0.34 ? vec3(0.10, 0.23, 0.19) : r < 0.67 ? vec3(0.09, 0.13, 0.26) : vec3(0.20, 0.09, 0.09);
  if (uCity == 2) return r < 0.5 ? vec3(0.07, 0.07, 0.08) : vec3(0.22, 0.14, 0.10);
  return r < 0.4 ? vec3(0.06, 0.07, 0.10) : r < 0.7 ? vec3(0.28, 0.06, 0.07) : vec3(0.10, 0.20, 0.16);
}

// A pair of doors: dx metres from the seam, y metres up. Returns how much of the pixel is door.
float doorLeaves(float dx, float y, float halfW, float aax, float aay, vec3 paint, vec3 glassCol, float near,
                 out vec3 colour, out float shine) {
  float across = 1.0 - smoothstep(halfW - aax, halfW + aax, abs(dx));
  float high = 1.0 - smoothstep(2.3 - aay, 2.3 + aay, y);
  float panel = (1.0 - smoothstep(halfW - 0.08 - aax, halfW - 0.08 + aax, abs(dx)))
              * smoothstep(0.4 - aay, 0.4 + aay, y) * (1.0 - smoothstep(2.2 - aay, 2.2 + aay, y));
  float seam = 1.0 - smoothstep(0.012, 0.012 + aax, abs(dx));
  float pull = (1.0 - smoothstep(0.018, 0.018 + aax, abs(abs(dx) - 0.11)))
             * smoothstep(0.85 - aay, 0.85 + aay, y) * (1.0 - smoothstep(1.25 - aay, 1.25 + aay, y)) * near;
  colour = mix(paint, glassCol, panel);
  colour = mix(colour, paint * 0.45, seam);
  colour = mix(colour, vec3(0.80, 0.68, 0.40), pull);
  shine = panel;
  return across * high;
}

// A recessed doorway in a wall: a surround, the sides of the recess, and a pair of doors set back.
// dx: metres from its middle; sd: how far what lies at the back moves as the eye moves.
void entrance(float dx, float y, vec2 sd, float aax, float aay, vec3 surround, vec3 paint, float near,
              inout vec3 albedo, inout float gloss) {
  float hw = 1.15, top = 2.8;
  float doorway = (1.0 - smoothstep(hw - aax, hw + aax, abs(dx))) * (1.0 - smoothstep(top - aay, top + aay, y));
  float outer = (1.0 - smoothstep(hw + 0.3 - aax, hw + 0.3 + aax, abs(dx))) * (1.0 - smoothstep(top + 0.3 - aay, top + 0.3 + aay, y));
  albedo = mix(albedo, surround, clamp(outer - doorway, 0.0, 1.0));
  vec2 b = vec2(dx - sd.x, y - sd.y);
  float back = (1.0 - smoothstep(hw - 0.04 - aax, hw - 0.04 + aax, abs(b.x))) * (1.0 - smoothstep(top - 0.04 - aay, top - 0.04 + aay, b.y));
  vec3 side = surround * (sd.y > 0.0 ? 0.5 : 0.3);
  vec3 doors; float shine;
  float leaf = doorLeaves(b.x, b.y, 0.95, aax, aay, paint, uLookGlass * 0.5, near, doors, shine);
  vec3 transom = uLookGlass * 0.55 * (1.0 - 0.6 * (1.0 - smoothstep(0.02, 0.02 + aay, abs(b.y - 2.38))));
  albedo = mix(albedo, mix(side, mix(transom, doors, leaf), back), doorway);
  albedo = mix(albedo, surround * 1.12, doorway * (1.0 - smoothstep(0.12 - aay, 0.12 + aay, y)));      // the step
  gloss = mix(gloss, back * (leaf * shine * 0.9 + (1.0 - leaf) * 0.7), doorway);
}

void main() {
  int style = int(vInfo.y + 0.5);
  float seed = vInfo.x, cols = vInfo.z;
  int flags = int(vInfo.w + 0.5);
  float r1 = hash11(seed + 1.7), r2 = hash11(seed * 3.1 + 4.2);
  vec3 N = dot(vNormal, vNormal) > 1e-4 ? normalize(vNormal) : vec3(0.0, 1.0, 0.0);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uEye - vWorld);
  vec2 wuv = min(fwidth(vUV), vec2(0.45));
  float hy = vHeight;                               // height above the ground under the building
  float wy = min(fwidth(vWorld.y), 0.45);
  bool tinted = vColour.a > 0.5;

  vec3 albedo = vec3(0.7);
  float gloss = 0.0, mirror = 0.04, ao = 1.0, reference = 0.0;
  vec3 emissive = vec3(0.0);

  float camDist = length(vWorld - uEye);
  float lodNear = 1.0 - smoothstep(70.0, 95.0, camDist);
  float lodMid = 1.0 - smoothstep(230.0, 270.0, camDist);

  if (vMat == 0) {                                  // facade with windows
    ao = mix(0.62, 1.0, smoothstep(0.0, 11.0, hy));
    vec3 base = tinted ? vColour.rgb : mix(wallColor(style, r1, r2), mix(uLookWallA, uLookWallB, r1), 0.35);
    float s = SPACING[style], fh = FLOOR[style];
    float x = (vUV.x + cols * s * 0.5) / s, y = hy / fh;
    float wx = wuv.x / s, wf = wy / fh;
    float below = -vUV.y;
    float inside = step(0.0, x) * step(x, cols) * smoothstep(fh * 0.42, fh * 0.52, below);
    vec4 shape = vec4(0.25, 0.75, 0.28, 0.76);      // left, right, sill, lintel
    if (style == 1) shape = uCity == 0 ? vec4(0.10, 0.90, 0.34, 0.80) : vec4(0.18, 0.82, 0.30, 0.78);
    else if (style == 13) shape = vec4(0.25, 0.75, 0.24, 0.80);
    else if (style == 7) shape = vec4(0.28, 0.72, 0.10, 0.82);
    else if (style == 3 || style == 4) shape = vec4(0.30, 0.70, 0.16, 0.84);
    else if (style == 5 || style == 6) shape = uStyle > 0.5 && uCity == 4 ? vec4(0.34, 0.66, 0.29, 0.65) : vec4(0.30, 0.70, 0.02, 0.64);   // the story: a window at sill height
    float win = band(x, shape.x, shape.y, wx) * band(y, shape.z, shape.w, wf) * inside * mix(0.45, 1.0, lodMid);
    float frame = band(x, shape.x - 0.06, shape.y + 0.06, wx) * band(y, shape.z - 0.05, shape.w + 0.05, wf) * inside - win;
    vec3 frameColor = style == 13 || style == 10 ? uLookTrim : style == 5 || style == 6 ? vec3(0.36, 0.22, 0.12) : mix(base * 0.72, uLookTrim, 0.25);
    vec2 pane = vec2(floor(x), floor(y));
    float blind = hash21(pane + seed);
    vec3 glass = blind > 0.82 ? vec3(0.72, 0.68, 0.58) : mix(uLookGlass * 0.7, uLookGlass * 1.35, blind);
    if (style == 5 || style == 6) glass = vec3(0.30, 0.18, 0.10);
    float near = (1.0 - clamp(max(wx, wf) * 9.0 - 0.45, 0.0, 1.0)) * lodNear;    // close enough for relief
    // the glass sits back from the wall: seen at an angle, the sides of the opening show
    vec3 T = cross(N, vec3(0.0, 1.0, 0.0));
    vec2 slide = vec2(dot(V, T), V.y) / max(dot(V, N), 0.3) * 0.22;
    float reveal = 0.0, bar = 0.0;
    if (near > 0.02) {
      float deep = band(x - slide.x / s, shape.x, shape.y, wx) * band(y - slide.y / fh, shape.z, shape.w, wf);
      reveal = win * (1.0 - deep) * near;
      bar = near * win * max(band(x * 2.0 - 0.5, 0.47, 0.53, wx * 2.0), band(y, shape.w - 0.17, shape.w - 0.145, wf));
    }
    albedo = mix(base, frameColor, clamp(frame * lodMid, 0.0, 1.0));
    albedo = mix(albedo, glass, win);
    albedo = mix(albedo, frameColor, bar * (style == 1 ? 0.0 : 0.8));
    albedo = mix(albedo, base * (slide.y > 0.0 ? 0.42 : 0.62), reveal);
    float opening = band(x, shape.x, shape.y, wx) * inside;
    albedo *= 1.0 - 0.45 * opening * band(y, shape.w - 0.09, shape.w, wf) * lodMid;     // shade under the lintel
    albedo = mix(albedo, min(base * 1.2, vec3(0.96)), opening * band(y, shape.z - 0.04, shape.z, wf) * step(0.05, shape.z) * lodMid);
    float grime = uLookFacade.x;
    albedo *= 1.0 - (1.0 - win) * grime * 0.65 * (noise(vec2(vUV.x, hy) * 0.7 + seed) - 0.5) * 2.0 * lodMid;
    albedo *= 1.0 - (1.0 - win) * grime * 0.75 * noise(vec2(vUV.x * 2.2, hy * 0.16) + seed * 3.0) * lodNear;   // rain streaks
    albedo *= 1.0 - grime * 0.45 * (1.0 - smoothstep(0.0, 3.2, hy));                    // street splash grime
    if (lodNear > 0.02 && (uCity == 2 || (uCity == 3 && style == 13)))                  // brick courses
      albedo *= 1.0 - (1.0 - win) * band(hy / 0.3, 0.0, 0.16, wy / 0.3) * 0.16 * lodNear;
    float litPane = step(0.91 - uLookAtmo.x * 0.06, hash21(pane + seed * 1.9)) * win * (1.0 - reveal);
    emissive = vec3(1.0, 0.82, 0.55) * litPane * uLookAtmo.x * 0.25;
    if (uNight > 0.0) {                             // by evening half the rooms are lit, most of them warm
      float room = hash21(pane * 1.7 + seed * 3.3);
      vec3 lamp = room > 0.86 ? vec3(0.66, 0.78, 1.0) : mix(vec3(1.0, 0.66, 0.30), vec3(1.0, 0.82, 0.52), fract(room * 7.0));
      float on = step(0.52, hash21(pane + seed * 1.9)) * win * (1.0 - reveal);
      albedo = mix(albedo, albedo * 0.45, win * uNight);
      emissive = mix(emissive, lamp * on * (0.55 + 0.65 * fract(room * 13.0)), uNight);
    }
    gloss = win * (blind > 0.82 ? 0.2 : 1.0) * (1.0 - reveal);
    gloss = max(gloss, uLookFacade.y * 0.35 * (1.0 - smoothstep(0.5, 4.0, hy)));
    // string course between floors, cornice under the roof
    albedo = mix(albedo, base * (1.0 + 0.14 * uLookFacade.z), band(y, 0.0, 0.055, wf) * step(1.0, y) * 0.8 * lodMid);
    albedo = mix(albedo, min(base * (1.08 + 0.12 * uLookFacade.z), vec3(0.97)), (1.0 - smoothstep(0.45, 0.6 + wy, below)));
    albedo *= 1.0 - 0.3 * uLookFacade.z * (1.0 - smoothstep(0.0, 0.25 + wy, abs(below - 0.75))) * near;       // its shadow
    if (style == 7) {                               // Haussmann balconies on the 2nd and 5th floors
      float level = floor(y);
      if (level == 2.0 || level == 5.0) {
        float rail = 1.0 - smoothstep(0.30, 0.30 + wf * 2.0, fract(y));
        float bars = band(vUV.x / 0.16, 0.0, 0.42, wuv.x / 0.16);
        float slab = 1.0 - smoothstep(0.055, 0.055 + wf * 2.0, fract(y));
        albedo = mix(albedo, vec3(0.09, 0.09, 0.10), rail * max(bars, step(0.27, fract(y))) * 0.9);
        albedo = mix(albedo, base * 1.1, slab);
        gloss *= 1.0 - rail * 0.6;
      }
      albedo *= 1.0 - 0.28 * band(y, 0.86, 1.0, wf) * step(1.0, y) * step(y, 6.0) * float(level == 1.0 || level == 4.0);
    }
    if (uCity == 4) {                               // carved shutters, a gilded lintel, stone foot and frieze
      float leaf = win * (1.0 - band(x, shape.x + 0.11, shape.y - 0.11, wx));
      float slats = band(hy / 0.14, 0.0, 0.45, wy / 0.14);
      albedo = mix(albedo, vec3(0.46, 0.27, 0.13) * (1.0 - 0.34 * slats * near), leaf);
      gloss *= 1.0 - leaf;
      float lintel = band(x, shape.x - 0.09, shape.y + 0.09, wx) * band(y, shape.w + 0.03, shape.w + 0.09, wf) * inside;
      albedo = mix(albedo, vec3(0.84, 0.63, 0.24), lintel);
      float foot = 1.0 - smoothstep(0.95, 0.95 + wy, hy);
      vec3 paras = vec3(0.70, 0.66, 0.57) * (0.86 + 0.24 * noise(vec2(vUV.x, hy) * 5.0))
                 * (1.0 - 0.2 * band(vUV.x / 0.5 + floor(hy / 0.24) * 0.5, 0.0, 0.05, wuv.x / 0.5));
      albedo = mix(albedo, paras, foot * (1.0 - win));
      float frieze = 1.0 - smoothstep(0.34, 0.34 + wy, below);
      float carving = band(vUV.x / 0.36, 0.3, 0.7, wuv.x / 0.36) * band(below / 0.34, 0.25, 0.75, wy / 0.34);
      albedo = mix(albedo, mix(vec3(0.66, 0.34, 0.24), vec3(0.86, 0.66, 0.30), carving * near), frieze);
    }
    if (uCity == 4 && uStyle > 0.5 && near > 0.02) {
      // The story, close by: the window as built. A wall 0.3 m thick, its sides lit or shaded by the sun, which throws
      // the edge of the opening onto a teak frame; glass louvres before a dark room, a carved vent above them; two
      // louvred shutters folded back against the wall, and a stone sill.
      float hw = (shape.y - shape.x) * 0.5 * s, lo = shape.z * fh, hi = shape.w * fh;
      vec2 at = vec2((fract(x) - 0.5) * s, fract(y) * fh);                       // metres from the middle, above the floor
      float ax = wuv.x + 0.004, ay = wy + 0.004, D = 0.3;
      vec2 look = slide / 0.22;                                                // how far a point 1 m back seems to move
      float lN = dot(uSunDir, N);
      vec2 toSun = vec2(dot(uSunDir, T), uSunDir.y) / max(lN, 0.05);
      vec2 pin = at - look * D;                                                // where the eye meets the frame's plane
      float hole = (1.0 - smoothstep(hw - ax, hw + ax, abs(at.x))) * smoothstep(lo - ay, lo + ay, at.y) * (1.0 - smoothstep(hi - ay, hi + ay, at.y)) * inside;
      float back = (1.0 - smoothstep(hw - ax, hw + ax, abs(pin.x))) * smoothstep(lo - ay, lo + ay, pin.y) * (1.0 - smoothstep(hi - ay, hi + ay, pin.y));
      // which side of the opening the eye meets first where it does not reach the frame
      float tx = abs(pin.x) > hw ? (hw - abs(at.x)) / max(abs(look.x), 1e-3) : 9.0;
      float ty = pin.y < lo ? (at.y - lo) / max(look.y, 1e-3) : pin.y > hi ? (hi - at.y) / max(-look.y, 1e-3) : 9.0;
      vec3 sideN = tx < ty ? -sign(pin.x) * T : pin.y < lo ? vec3(0.0, 1.0, 0.0) : vec3(0.0, -1.0, 0.0);
      vec3 sideC = base * (0.36 + 0.6 * max(dot(sideN, uSunDir), 0.0) * step(0.0, lN)) * (0.9 + 0.1 * noise(at * 9.0 + seed));
      vec2 q = pin + toSun * D;                                                // the sun through the opening, onto the frame
      float sunIn = lN > 0.0 ? (1.0 - smoothstep(hw - 0.02, hw + 0.02, abs(q.x))) * smoothstep(lo - 0.02, lo + 0.02, q.y) * (1.0 - smoothstep(hi - 0.02, hi + 0.02, q.y)) : 0.0;
      // on the frame's plane: teak stiles and rails, a mullion between two casements, a transom under the vent
      float pick = hash21(pane + seed * 2.3);
      vec3 teak = pick < 0.7 ? vec3(0.40, 0.23, 0.11) : vec3(0.18, 0.30, 0.24);
      float v = (pin.y - lo) / (hi - lo), tr = 0.74;
      float wood = 1.0 - (1.0 - smoothstep(hw - 0.075 - ax, hw - 0.065 + ax, abs(pin.x))) * smoothstep(0.065 - ay, 0.075 + ay, pin.y - lo) * (1.0 - smoothstep(hi - 0.075 - ay, hi - 0.065 + ay, pin.y));
      wood = max(wood, (1.0 - smoothstep(0.025 - ax, 0.025 + ax, abs(pin.x))) * step(v, tr));
      wood = max(wood, 1.0 - smoothstep(0.022 - ay, 0.022 + ay, abs(pin.y - lo - tr * (hi - lo))));
      vec3 frameC = teak * (0.82 + 0.3 * noise(vec2(pin.x * 3.0, pin.y * 40.0) + seed)) * (0.9 + 0.1 * sign(pin.y - lo - tr * (hi - lo)));
      // the room behind, further back still: a dark floor and wall, and on some a curtain half drawn
      vec2 room = at - look * 2.4;
      vec3 inner = mix(vec3(0.035, 0.03, 0.028), vec3(0.13, 0.10, 0.075), smoothstep(-0.6, 0.8, room.y - lo + 0.9) * (1.0 - smoothstep(1.4, 2.4, room.y)));
      float drawn = pick > 0.45 ? smoothstep(0.0, 0.03, (pick > 0.72 ? room.x : -room.x) + hw * 0.2) : 0.0;
      inner = mix(inner, mix(vec3(0.62, 0.52, 0.36), vec3(0.42, 0.18, 0.14), fract(pick * 7.0)) * (0.55 + 0.25 * sin(room.x * 48.0)), drawn * 0.8);
      // glass louvres: blades 0.1 m apart, each tilted, a little lighter on top, held at the ends by clips
      float blade = fract((pin.y - lo) / 0.1), slat = smoothstep(0.0, 0.08, blade) * (1.0 - smoothstep(0.9, 1.0, blade));
      vec3 glassC = mix(inner, inner + vec3(0.05, 0.06, 0.07), blade) * (0.55 + 0.45 * slat);
      glassC += mix(uSkyLow, uSkyTop, 0.35) * (0.10 + 0.16 * blade) * slat + vec3(0.5) * (1.0 - smoothstep(0.0, 0.1, abs(blade - 0.12))) * 0.22;   // the sky in each blade, and its bright edge
      glassC = mix(glassC, vec3(0.55, 0.56, 0.58), (1.0 - smoothstep(0.012, 0.02, abs(abs(pin.x) - hw + 0.11))) * (1.0 - slat * 0.6) * 0.7);
      // the vent: a lattice of small square holes in carved wood
      vec2 cell = fract(vec2(pin.x, pin.y - lo - tr * (hi - lo)) / 0.09) - 0.5;
      float holeV = step(max(abs(cell.x), abs(cell.y)), 0.26) * step(abs(cell.x) + abs(cell.y), 0.36);
      vec3 ventC = mix(frameC * 1.05, vec3(0.03), holeV);
      vec3 frameP = mix(v < tr ? glassC : ventC, frameC, wood);
      frameP *= mix(0.55, 1.05, sunIn);
      float glassM = (1.0 - wood) * step(v, tr);
      albedo = mix(albedo, mix(sideC, frameP, back), hole * near);
      gloss = mix(gloss, back * glassM * 0.9, hole * near);
      emissive *= mix(1.0, back * glassM, hole * near);
      // two shutters folded back, standing 4 cm off the wall: louvres in a frame, and their shadow beside them
      float ws = min(hw, s * 0.5 - hw - 0.06);
      if (ws > 0.2) {
        float sx = abs(at.x) - hw - 0.04;                                       // across a shutter from its hinge
        float leafS = smoothstep(-ax, ax, sx) * (1.0 - smoothstep(ws - ax, ws + ax, sx)) * smoothstep(lo - ay, lo + ay, at.y) * (1.0 - smoothstep(hi - ay, hi + ay, at.y)) * inside;
        vec2 thrown = at + clamp(toSun * 0.04, -0.07, 0.07);
        float sxc = abs(thrown.x) - hw - 0.04;
        float shade = lN > 0.0 ? step(0.0, sxc) * step(sxc, ws) * step(lo, thrown.y) * step(thrown.y, hi) * inside : 0.0;
        float lou = fract((at.y - lo) / 0.055);
        float rails = max(1.0 - smoothstep(0.045 - ax, 0.045 + ax, min(sx, ws - sx)), 1.0 - smoothstep(0.05 - ay, 0.05 + ay, min(at.y - lo, hi - at.y)));
        vec3 shutter = teak * mix(0.62 + 0.5 * smoothstep(0.1, 0.7, lou) * (1.0 - smoothstep(0.75, 0.95, lou)), 1.0, rails);
        albedo = mix(albedo, albedo * 0.58, shade * (1.0 - leafS) * near);
        albedo = mix(albedo, shutter, leafS * near);
        gloss *= 1.0 - leafS * near;
      }
      // the sill: a stone slab 7 cm thick standing 8 cm out, and the shadow under it
      float sillX = 1.0 - smoothstep(hw + 0.08 - ax, hw + 0.08 + ax, abs(at.x));
      float sill = sillX * smoothstep(lo - 0.07 - ay, lo - 0.07 + ay, at.y) * (1.0 - smoothstep(lo - ay, lo + ay, at.y)) * inside;
      float under = sillX * (1.0 - smoothstep(0.0, clamp(0.08 * -toSun.y, 0.02, 0.1) + ay, lo - 0.07 - at.y)) * step(at.y, lo - 0.07) * inside;
      vec3 paras = vec3(0.72, 0.68, 0.59) * (0.88 + 0.2 * noise(at * 14.0 + seed));
      albedo = mix(albedo, albedo * 0.6, under * near);
      albedo = mix(albedo, paras * mix(1.0, 1.18, smoothstep(lo - 0.02, lo, at.y)), sill * near);
    }
    if (style == 13 && cols > 2.5 && mod(seed, 3.0) < 0.5 && y > 1.0 && x > 0.6 && x < 2.6) {   // fire escape
      float thin = 1.0 - clamp(wy * 2.4 - 0.25, 0.0, 1.0);
      float slab = band(y, 0.0, 0.05, wf);
      float rail = band(y, 0.27, 0.30, wf) + band(vUV.x / 0.45, 0.0, 0.08, wuv.x / 0.45) * step(fract(y), 0.3);
      float flight = 1.0 - smoothstep(0.03, 0.05 + wf, abs(fract(y) - abs(fract((x - 0.6) / 2.0 + floor(y) * 0.5) * 2.0 - 1.0)));
      albedo = mix(albedo, vec3(0.08, 0.07, 0.07), clamp(slab + rail * 0.8 + flight * 0.8, 0.0, 1.0) * mix(0.35, 0.92, thin));
      gloss *= 0.6;
    }
    if ((flags & 1) == 1 && hy < 3.7 && uCity != 4) {   // shop fronts
      float run = cols * s;                              // the stretch of wall that has bays
      bool recessed = uStreet == 1 && run > 2.0;
      float nb = max(1.0, floor(run / 3.6 + 0.5)), bw = run / nb;
      float bay = recessed ? floor((vUV.x + run * 0.5) / bw) : floor(vUV.x / 4.2);
      float pick = hash21(vec2(bay, seed));
      vec3 sign = pick < 0.2 ? vec3(0.64, 0.14, 0.12) : pick < 0.4 ? vec3(0.10, 0.28, 0.46) : pick < 0.6 ? vec3(0.12, 0.34, 0.24)
                : pick < 0.8 ? vec3(0.90, 0.88, 0.82) : vec3(0.16, 0.15, 0.15);
      if (uCity == 1) sign = mix(sign, vec3(dot(sign, vec3(0.333))), 0.4);    // muted Paris fronts
      if (uCity == 5 && pick < 0.7) sign = pick < 0.14 ? vec3(0.90, 0.14, 0.16) : pick < 0.28 ? vec3(0.98, 0.82, 0.12) : pick < 0.42 ? vec3(0.10, 0.40, 0.86)
                                         : pick < 0.56 ? vec3(0.10, 0.60, 0.32) : vec3(0.94, 0.94, 0.92);
      if (uCity == 0 && pick < 0.6) sign = pick < 0.2 ? vec3(0.93, 0.20, 0.18) : pick < 0.4 ? vec3(0.14, 0.52, 0.90) : vec3(0.97, 0.72, 0.10);
      if (recessed) {
        // bays between piers, the glass set back behind them, and one door among them
        float ux = (vUV.x + run * 0.5) / bw, u = ux - bay;
        float onRun = step(0.0, ux) * step(ux, nb);
        float aax = wuv.x, aay = wy;
        bool isDoor = bay == floor(hash11(seed * 1.37 + cols * 0.71 + 7.1) * nb) && bw > 2.9;
        vec2 sd = slide * 1.45;                          // what lies 0.32 m back moves this much
        float pw = 0.28, m = u * bw;
        float hole = band(u, pw / bw, 1.0 - pw / bw, aax / bw) * (1.0 - smoothstep(2.65 - aay, 2.65 + aay, hy)) * onRun;
        float u2 = u - sd.x / bw, y2 = hy - sd.y;
        float seen = band(u2, (pw + 0.04) / bw, 1.0 - (pw + 0.04) / bw, aax / bw) * (1.0 - smoothstep(2.62 - aay, 2.62 + aay, y2));
        vec3 paintC = sign * 0.42;                       // the shop's own paint: frames and the low wall under the glass
        float riser = 1.0 - smoothstep(0.5 - aay, 0.5 + aay, y2);
        float panes = band(u2, (pw + 0.09) / bw, 1.0 - (pw + 0.09) / bw, aax / bw)
                    * (1.0 - smoothstep(2.53 - aay, 2.53 + aay, y2)) * (1.0 - riser);
        vec3 glassC = mix(vec3(0.15, 0.12, 0.10), vec3(0.40, 0.33, 0.24), pick);      // the room behind the glass
        vec2 cell = vec2(floor((vUV.x - sd.x) / 0.36), floor(y2 / 0.42));            // stock on shelves
        float stock = step(0.42, hash21(cell + pick * 17.0)) * step(y2, 1.9) * band(y2 / 0.42, 0.04, 0.86, aay / 0.42) * near;
        glassC = mix(glassC, mix(vec3(0.55, 0.34, 0.22), vec3(0.28, 0.40, 0.55), hash21(cell + 3.7)) * 0.8, stock * 0.7);
        glassC *= mix(1.0, 0.45, smoothstep(1.7, 2.6, y2));       // the ceiling inside
        float bars = max((1.0 - smoothstep(0.022, 0.022 + aax, abs(m - sd.x - bw * 0.5))) * (isDoor ? 0.0 : 1.0),
                         1.0 - smoothstep(0.02, 0.02 + aay, abs(y2 - 2.15))) * near;
        glassC *= 1.0 - 0.65 * bars;
        vec3 back = mix(paintC, glassC, panes);
        float leaf = 0.0, shine = 0.0;
        if (isDoor) {
          vec2 sdd = slide * 2.05;                       // the doors sit further back, 0.45 m
          vec3 dc;
          leaf = doorLeaves(m - sdd.x - bw * 0.5, hy - sdd.y, min(0.95, bw * 0.3), aax, aay,
                            doorPaint(hash11(seed * 5.3 + 2.0)), uLookGlass * 0.5, near, dc, shine) * seen;
          back = mix(back, dc, leaf);
        }
        vec3 piers = mix(base, uLookTrim, 0.3) * 0.88;
        vec3 sides = base * (slide.y > 0.0 ? 0.5 : 0.3);        // the sides, floor or soffit of the recess
        albedo = mix(piers, mix(sides, back, seen), hole);
        albedo = mix(albedo, base * 1.2, hole * float(isDoor) * (1.0 - smoothstep(0.1 - aay, 0.1 + aay, hy)));   // the step
        albedo = mix(albedo, piers * 0.55, smoothstep(2.65 - aay, 2.65 + aay, hy) * (1.0 - smoothstep(2.8 - aay, 2.8 + aay, hy)));
        albedo = mix(albedo, sign, smoothstep(2.75, 2.8 + wy, hy) * (1.0 - smoothstep(3.45, 3.55 + wy, hy)));
        float letters = step(0.45, hash21(vec2(floor(vUV.x / 0.28), bay + seed))) * smoothstep(2.93, 2.98 + wy, hy) * (1.0 - smoothstep(3.27, 3.32 + wy, hy));
        letters *= band(u, 0.2, 0.8, aax / bw) * (1.0 - clamp(wuv.x * 5.0 - 0.3, 0.0, 1.0));
        albedo = mix(albedo, pick > 0.6 && pick < 0.8 ? vec3(0.12) : vec3(0.95), letters);
        gloss = hole * seen * (panes * 0.8 + leaf * shine * 0.9);
        mirror = mix(mirror, 0.16, hole * seen * max(panes, leaf * shine));
        emissive += sqrt(glassC) * vec3(1.15, 0.9, 0.6) * panes * hole * seen * (1.0 - leaf) * uNight;     // the shop is lit
      } else {
      float shop = band(vUV.x / 4.2, 0.07, 0.93, wuv.x / 4.2) * (1.0 - smoothstep(2.6, 2.7 + wy, hy));
      vec3 inner = mix(vec3(0.17, 0.21, 0.27), vec3(0.50, 0.40, 0.26), noise(vec2((vUV.x - slide.x) * 0.9, (hy - slide.y) * 1.6) + pick * 40.0) * 0.8);
      inner *= 1.0 - 0.6 * band(vUV.x / 1.4, 0.0, 0.05, wuv.x / 1.4);        // glazing bars
      albedo = mix(base * 0.62, inner, shop);
      float fascia = smoothstep(2.75, 2.8 + wy, hy) * (1.0 - smoothstep(3.45, 3.55 + wy, hy));
      albedo = mix(albedo, sign, fascia);
      // lettering on the sign, striped awnings in Paris and Bali's neighbours
      float letters = step(0.45, hash21(vec2(floor(vUV.x / 0.28), bay + seed))) * band(hy, 0.98, 1.0, 0.0);
      letters = step(0.45, hash21(vec2(floor(vUV.x / 0.28), bay + seed))) * smoothstep(2.93, 2.98 + wy, hy) * (1.0 - smoothstep(3.27, 3.32 + wy, hy));
      letters *= band(vUV.x / 4.2, 0.2, 0.8, wuv.x / 4.2) * (1.0 - clamp(wuv.x * 5.0 - 0.3, 0.0, 1.0));
      albedo = mix(albedo, pick > 0.6 && pick < 0.8 ? vec3(0.12) : vec3(0.95), letters);
      gloss = shop * 0.8;
      emissive += (vec3(0.85, 0.62, 0.34) * shop * (1.0 - fascia) + albedo * fascia * 0.45) * uNight;
      }
    }
    if ((flags & 1) == 0 && hy < 3.4 && cols > 1.5 && uStreet == 1 && uCity != 4) {    // the way into a tall block
      float run = cols * s, dc = (hash11(seed * 1.91 + cols) - 0.5) * max(run - 4.4, 0.0);
      entrance(vUV.x - dc, hy, slide * 2.05, wuv.x, wy, mix(base, uLookStone, 0.35) * 1.05,
               doorPaint(hash11(seed * 3.3)), near, albedo, gloss);
    }
  } else if (vMat == 6 || vMat == 19) {             // curtain wall
    ao = mix(0.72, 1.0, smoothstep(0.0, 20.0, hy));
    vec3 tint = tinted ? vColour.rgb * 0.7
      : r1 < 0.3 ? vec3(0.20, 0.32, 0.50) : r1 < 0.55 ? vec3(0.34, 0.44, 0.54) : r1 < 0.78 ? vec3(0.50, 0.55, 0.58) : vec3(0.20, 0.40, 0.42);
    float y = hy / 3.7;
    float spandrel = band(y, 0.0, 0.2, wy / 3.7);
    float mullion = band(vUV.x / 1.6, 0.0, 0.07, wuv.x / 1.6);
    float pane = hash21(vec2(floor(vUV.x / 1.6), floor(y)) + seed);
    albedo = mix(tint * (0.85 + 0.3 * pane), tint * 1.55, spandrel);
    albedo = mix(albedo, vec3(0.13, 0.15, 0.18), mullion * 0.75);
    albedo = mix(albedo, vec3(0.16, 0.18, 0.21), 1.0 - smoothstep(5.0, 6.0, hy));
    float lamp = step(0.93, hash21(vec2(floor(vUV.x / 6.4), floor(y)) + seed * 2.0)) * (1.0 - spandrel) * (1.0 - mullion);
    emissive = vec3(0.45, 0.36, 0.20) * lamp * 0.35;          // a few offices with the lights on
    if (uNight > 0.0) {                                       // by evening, whole floors of them
      float on = step(0.55, hash21(vec2(floor(vUV.x / 3.2), floor(y)) + seed * 2.0)) * (1.0 - spandrel) * (1.0 - mullion);
      albedo *= 1.0 - 0.4 * uNight;
      emissive = mix(emissive, vec3(0.92, 0.74, 0.46) * on * (0.5 + 0.6 * pane), uNight);
    }
    gloss = 1.0 - spandrel * 0.6;
    mirror = 0.26;
    if (uStreet == 1 && hy < 3.4 && cols > 3.5) {                            // the lobby doors
      float run = cols * SPACING[style], dc = (hash11(seed * 1.91 + cols) - 0.5) * max(run - 5.0, 0.0);
      vec3 Tc = cross(N, vec3(0.0, 1.0, 0.0));
      vec2 sc = vec2(dot(V, Tc), V.y) / max(dot(V, N), 0.3) * 0.22 * 2.05;
      float closeC = (1.0 - clamp(max(wuv.x, wy) * 9.0 - 0.45, 0.0, 1.0)) * lodNear;
      entrance(vUV.x - dc, hy, sc, wuv.x, wy, vec3(0.52, 0.55, 0.59), vec3(0.50, 0.53, 0.57), closeC, albedo, gloss);
    }
    if (vMat == 19) {                               // exposed steel bracing
      float a = band((vUV.x + hy * 0.75) / 22.0, 0.0, 0.045, (wuv.x + wy) / 22.0);
      float b = band((vUV.x - hy * 0.75) / 22.0, 0.0, 0.045, (wuv.x + wy) / 22.0);
      albedo = mix(albedo, vec3(0.82, 0.84, 0.86), max(a, b));
    }
  } else if (vMat == 7) {                           // the Gherkin's spiral
    float turn = atan(N.z, N.x) / 6.28318 * 18.0;
    float wt = min(fwidth(turn), 0.5);
    float twist = band(turn + hy / 17.0, 0.0, 0.30, wt + wy / 17.0);
    float cross = band(turn - hy / 17.0, 0.0, 0.07, wt + wy / 17.0);
    albedo = mix(vec3(0.34, 0.50, 0.60), vec3(0.08, 0.14, 0.22), twist);
    albedo = mix(albedo, vec3(0.75, 0.80, 0.84), max(cross, band(hy / 4.0, 0.0, 0.08, wy / 4.0)) * 0.6);
    gloss = 1.0; mirror = 0.22;
  } else if (vMat == 1) {                           // flat roof
    float n = noise(vWorld.xz * 0.35) * 0.5 + noise(vWorld.xz * 2.3) * 0.5;
    if (uCity == 0) albedo = r2 < 0.24 ? vec3(0.44, 0.55, 0.45) : mix(vec3(0.54, 0.54, 0.53), vec3(0.76, 0.75, 0.72), r1);
    else if (uCity == 2) albedo = r2 < 0.3 ? vec3(0.70, 0.70, 0.69) : mix(vec3(0.27, 0.25, 0.24), vec3(0.46, 0.42, 0.38), r1);
    else if (uCity == 4) albedo = mix(vec3(0.68, 0.55, 0.42), vec3(0.82, 0.74, 0.60), r1);
    else if (uCity == 5) albedo = r2 < 0.28 ? mix(vec3(0.29, 0.44, 0.37), vec3(0.37, 0.51, 0.42), r1)          // green waterproofing paint
                               : r2 < 0.31 ? vec3(0.36, 0.50, 0.64) : mix(vec3(0.52, 0.52, 0.51), vec3(0.74, 0.73, 0.70), r1);
    else albedo = mix(vec3(0.46, 0.47, 0.50), vec3(0.66, 0.65, 0.63), r1);
    albedo *= 0.9 + 0.2 * n;
    albedo *= 1.0 - 0.08 * max(band(vWorld.x / 3.0, 0.0, 0.05, fwidth(vWorld.x) / 3.0), band(vWorld.z / 3.0, 0.0, 0.05, fwidth(vWorld.z) / 3.0));
    reference = 0.6;
  } else if (vMat == 2) {                           // tiles
    vec3 tile = mix(vec3(0.66, 0.27, 0.13), vec3(0.80, 0.42, 0.22), r1);
    if (uCity == 4 && r2 < 0.22) tile = vec3(0.45, 0.24, 0.17);
    if (uCity == 3) tile = mix(vec3(0.48, 0.24, 0.17), vec3(0.60, 0.33, 0.22), r1);
    if (uCity == 5) tile = r2 < 0.6 ? mix(vec3(0.22, 0.23, 0.25), vec3(0.34, 0.35, 0.38), r1) : mix(vec3(0.46, 0.22, 0.15), vec3(0.58, 0.31, 0.21), r1);
    float rows = band(vUV.y / 0.55, 0.0, 0.2, wuv.y / 0.55);
    float joints = band(vUV.x / 0.42 + floor(vUV.y / 0.55) * 0.5, 0.0, 0.14, wuv.x / 0.42);
    albedo = tile * (1.0 - rows * 0.28 - joints * 0.12) * (0.92 + 0.16 * noise(vWorld.xz * 0.8));
    if (uCity == 4) {                               // round tiles, moss where the rain lingers
      float close_ = 1.0 - clamp(wuv.x * 5.0 - 0.3, 0.0, 1.0);
      albedo *= 1.0 + 0.34 * (abs(sin(vUV.x * 7.48)) - 0.6) * close_;
      albedo = mix(albedo, vec3(0.36, 0.36, 0.22), smoothstep(0.62, 0.86, noise(vWorld.xz * 0.45 + seed)) * 0.4);
    }
    reference = 0.42;
  } else if (vMat == 3) {                           // zinc or slate, with dormers on the steep face
    vec3 metal = uCity == 3 ? mix(vec3(0.33, 0.35, 0.40), vec3(0.45, 0.47, 0.52), r1) : mix(vec3(0.42, 0.48, 0.57), vec3(0.58, 0.63, 0.70), r1);
    albedo = metal + band(vUV.x / 0.7, 0.0, 0.08, wuv.x / 0.7) * 0.10;
    if (N.y < 0.72 && uCity == 1) {
      float x = vUV.x / 2.4, y = vUV.y / 2.6;
      float win = band(x, 0.32, 0.68, wuv.x / 2.4) * band(y, 0.18, 0.72, wuv.y / 2.6);
      float frame = band(x, 0.24, 0.76, wuv.x / 2.4) * band(y, 0.12, 0.84, wuv.y / 2.6) - win;
      albedo = mix(albedo, vec3(0.90, 0.87, 0.80), clamp(frame, 0.0, 1.0));
      albedo = mix(albedo, vec3(0.17, 0.22, 0.30), win);
      gloss = win;
    }
    mirror = 0.08; gloss = max(gloss, 0.35);
    reference = 0.55;
  } else if (vMat == 4) {
    albedo = vec3(0.68, 0.68, 0.66) * (0.82 + 0.3 * hash21(floor(vWorld.xz)));
  } else if (vMat == 5) {
    albedo = vec3(0.52, 0.35, 0.21) * (1.0 - 0.3 * band(vUV.x / 0.4, 0.0, 0.2, wuv.x / 0.4));
    reference = 0.4;
  } else if (vMat == 8) {                           // white stone with arches
    albedo = vec3(0.95, 0.93, 0.88) * (0.93 + 0.12 * noise(vec2(vUV.x, hy) * 0.7));
    if (abs(N.y) < 0.3) {
      vec2 cell = vec2((fract(vUV.x / 4.0) - 0.5) * 4.0, mod(hy, 9.0) - 5.4);
      float arch = min(max(abs(cell.x) - 0.8, -cell.y - 2.6), length(cell) - 0.8);
      if (cell.y > 0.0) arch = length(cell) - 0.8;
      albedo = mix(albedo, vec3(0.30, 0.31, 0.34), 1.0 - smoothstep(-0.05, 0.05 + wy, arch));
    }
    ao = mix(0.75, 1.0, smoothstep(0.0, 14.0, hy));
    reference = 0.93;
  } else if (vMat == 9) {                           // vermilion timber
    ao = mix(0.6, 1.0, smoothstep(0.0, 8.0, hy));
    float posts = band(vUV.x / 2.6, 0.0, 0.14, wuv.x / 2.6);
    float door = band(vUV.x / 2.6, 0.3, 0.84, wuv.x / 2.6) * (1.0 - smoothstep(2.6, 2.7 + wy, hy));
    albedo = mix(vec3(0.80, 0.24, 0.12), vec3(0.52, 0.10, 0.06), posts);
    albedo = mix(albedo, vec3(0.20, 0.10, 0.08), door);
    albedo = mix(albedo, vec3(0.90, 0.80, 0.52), 1.0 - smoothstep(0.35, 0.45 + wy, -vUV.y));
  } else if (vMat == 10) {                          // dark glazed roof tiles
    albedo = vec3(0.30, 0.33, 0.37) + band(vUV.x / 0.6, 0.0, 0.34, wuv.x / 0.6) * 0.12;
    albedo *= 1.0 - band(vUV.y / 0.8, 0.0, 0.14, wuv.y / 0.8) * 0.22;
    gloss = 0.3; mirror = 0.08;
    reference = 0.36;
  } else if (vMat == 11) {                          // the great lantern
    albedo = vec3(0.86, 0.14, 0.08) * (1.0 - 0.25 * band(vUV.y / 0.4, 0.0, 0.18, wy / 0.4));
    emissive = albedo * mix(0.12, 0.95, uNight);
  } else if (vMat == 12) {                          // clock face showing ten past ten
    float d = length(vUV), w = max(fwidth(d), 0.01);
    albedo = stoneColor();
    albedo = mix(albedo, vec3(0.84, 0.66, 0.26), 1.0 - smoothstep(0.98 - w, 0.98 + w, d));
    albedo = mix(albedo, vec3(0.96, 0.95, 0.90), 1.0 - smoothstep(0.86 - w, 0.86 + w, d));
    float a = atan(vUV.x, vUV.y);
    float tick = step(0.66, d) * step(d, 0.82) * step(0.90, cos(a * 12.0));
    vec2 hour = vec2(-0.866, 0.5), minute = vec2(0.866, 0.5);
    float h = length(vUV - hour * clamp(dot(vUV, hour), 0.0, 0.46));
    float m = length(vUV - minute * clamp(dot(vUV, minute), 0.0, 0.72));
    float hands = max(1.0 - smoothstep(0.055, 0.055 + w, h), 1.0 - smoothstep(0.035, 0.035 + w, m));
    albedo = mix(albedo, vec3(0.07, 0.07, 0.09), max(tick, hands));
  } else if (vMat == 13) {                          // lead and weathered copper
    albedo = vec3(0.50, 0.57, 0.60) + band(vUV.x / 1.4, 0.0, 0.08, wuv.x / 1.4) * 0.12;
    gloss = 0.4; mirror = 0.12;
    reference = 0.56;
  } else if (vMat == 14) {
    albedo = vec3(0.70, 0.73, 0.78) - band(hy / 2.4, 0.0, 0.08, wy / 2.4) * 0.14;
    gloss = 1.0; mirror = 0.34;
    reference = 0.72;
  } else if (vMat == 15) {
    albedo = stoneColor() * (0.92 + 0.14 * noise(vec2(vUV.x, hy) * 0.9));
    albedo *= 1.0 - 0.14 * max(band(hy / 0.55, 0.0, 0.07, wy / 0.55),
                               band(vUV.x / 1.3 + floor(hy / 0.55) * 0.5, 0.0, 0.04, wuv.x / 1.3));
    ao = mix(uCity == 4 ? 0.94 : 0.7, 1.0, smoothstep(0.0, 9.0, hy));    // Bali's walls stand in the open
    reference = uCity == 4 ? 0.60 : 0.74;
  } else if (vMat == 20) {                          // church stone with tall pointed windows
    albedo = stoneColor() * (0.92 + 0.14 * noise(vec2(vUV.x, hy) * 0.8));
    float below = -vUV.y;
    float across = abs(fract(vUV.x / 5.0) - 0.5) * 5.0;
    float tier = mod(hy, 18.0);
    float room = min(18.0 - tier, below);                  // up to the next floor or the cornice
    float half_ = 0.85 * clamp((room - 2.2) / 2.4, 0.0, 1.0);
    float win = (1.0 - smoothstep(half_ - wuv.x, half_ + wuv.x + 0.02, across)) * smoothstep(3.4, 3.6 + wy, tier) * step(2.2, room);
    albedo *= 1.0 - 0.12 * band(hy / 18.0, 0.0, 0.035, wy / 18.0) * step(9.0, hy);
    win *= 1.0 - clamp(wuv.x * 0.7 - 0.3, 0.0, 0.6);
    float tracery = max(band(across / 0.55, 0.0, 0.1, wuv.x / 0.55), band(hy / 2.2, 0.0, 0.05, wy / 2.2));
    albedo *= 1.0 - band(vUV.x / 5.0, 0.0, 0.11, wuv.x / 5.0) * 0.22;      // buttresses
    albedo *= 1.0 - 0.10 * band(hy / 0.6, 0.0, 0.08, wy / 0.6);
    vec3 glass = mix(vec3(0.20, 0.22, 0.36), vec3(0.45, 0.20, 0.24), step(0.7, hash21(vec2(floor(vUV.x * 2.0), floor(hy * 2.0)))) * 0.5);
    albedo = mix(albedo, mix(glass, albedo * 0.8, tracery * 0.7), win);
    albedo = mix(albedo, albedo * 1.14, 1.0 - smoothstep(0.5, 0.7 + wy, below));
    gloss = win * 0.6;
    ao = mix(0.66, 1.0, smoothstep(0.0, 16.0, hy));
    reference = 0.74;
  } else if (vMat == 26) {                          // classical stone: round-headed windows, pilasters
    albedo = stoneColor() * (0.92 + 0.14 * noise(vec2(vUV.x, hy) * 0.8));
    float below = -vUV.y;
    float across = abs(fract(vUV.x / 4.2) - 0.5) * 4.2;
    float tier = mod(hy, 12.0);
    float half_ = sqrt(max(0.72 - pow(max(tier - 5.8, 0.0), 2.0), 0.0));          // straight sides, then an arch
    float win = (1.0 - smoothstep(half_ - wuv.x, half_ + wuv.x + 0.02, across)) *
                smoothstep(2.6 - wy, 2.6 + wy, tier) * step(6.9, tier + below) * step(tier, 6.65);
    float frame = (1.0 - smoothstep(0.2, 0.2 + wuv.x, abs(across - half_ - 0.14))) * step(2.3, tier) * step(tier, 6.8) * step(6.9, tier + below);
    albedo *= 1.0 + 0.10 * frame;
    albedo *= 1.0 + 0.09 * band(vUV.x / 4.2 - 0.07, 0.0, 0.14, wuv.x / 4.2);       // pilasters
    albedo *= 1.0 - 0.13 * band(vUV.x / 4.2 + 0.07, 0.0, 0.035, wuv.x / 4.2);      // and their shadow
    albedo *= 1.0 - 0.17 * band(hy / 12.0, 0.90, 0.95, wy / 12.0);                 // cornices
    albedo *= 1.0 + 0.12 * band(hy / 12.0, 0.95, 1.0, wy / 12.0);
    albedo *= 1.0 - 0.07 * band(hy / 0.55, 0.0, 0.08, wy / 0.55);                  // courses
    float bars = max(band(across / 0.45, 0.0, 0.1, wuv.x / 0.45), band(tier / 0.9, 0.0, 0.08, wy / 0.9));
    win *= 1.0 - clamp(wuv.x * 0.7 - 0.3, 0.0, 0.6);
    albedo = mix(albedo, mix(vec3(0.17, 0.19, 0.25), albedo * 0.75, bars * 0.6), win);
    albedo = mix(albedo, albedo * 1.14, 1.0 - smoothstep(0.5, 0.7 + wy, below));
    gloss = win * 0.6;
    ao = mix(0.7, 1.0, smoothstep(0.0, 14.0, hy));
    reference = 0.74;
  } else if (vMat == 16) {                          // thatch
    albedo = vec3(0.34, 0.25, 0.16) * (0.75 + 0.5 * noise(vec2(vUV.x * 9.0, vUV.y * 1.2)));
    albedo *= 1.0 - 0.3 * band(vUV.y / 0.42, 0.0, 0.3, wuv.y / 0.42);          // laid in courses
    reference = 0.27;
  } else if (vMat == 27) {                          // the water of a pool
    float ripple = noise(vWorld.xz * 2.1 + uTime * 0.45) * 0.6 + noise(vWorld.xz * 4.7 - uTime * 0.6) * 0.4;
    albedo = mix(vec3(0.04, 0.50, 0.66), vec3(0.34, 0.82, 0.86), smoothstep(0.25, 0.8, ripple));
    emissive = albedo * mix(0.06, 0.55, uNight);       // pools are lit from inside
    gloss = 1.0; mirror = 0.16;
  } else if (vMat == 17) {
    albedo = vec3(0.9, 0.1, 0.06);
    emissive = vec3(0.9, 0.05, 0.02);
  } else if (vMat == 18) {                          // vertical shop sign
    float cell = floor(vUV.y / 1.0);
    float pick = hash11(seed + 9.0);
    vec3 back = pick < 0.25 ? vec3(0.92, 0.12, 0.18) : pick < 0.5 ? vec3(0.06, 0.44, 0.92) : pick < 0.75 ? vec3(0.98, 0.70, 0.04) : vec3(0.96, 0.95, 0.92);
    vec3 ink = pick > 0.5 ? vec3(0.10, 0.08, 0.08) : vec3(0.98);
    vec2 g = vec2((vUV.x + 0.36) / 0.72, fract(vUV.y));
    float inGlyph = step(0.0, g.x) * step(g.x, 1.0) * step(0.14, g.y) * step(g.y, 0.86);
    float stroke = step(0.5, hash21(floor(vec2(g.x * 4.0, g.y * 6.0)) + vec2(cell, seed)));
    albedo = mix(back, ink, inGlyph * stroke * (1.0 - clamp(wy * 3.0 - 0.3, 0.0, 1.0)));
    emissive = albedo * mix(0.16, 0.85, uNight);
  } else if (vMat == 28) {                          // kerb stones, and what lies beside them
    float kind = vInfo.x;
    if (kind < 0.5) {
      vec3 stone = uCity == 0 ? vec3(0.70, 0.69, 0.66) : uCity == 1 ? vec3(0.64, 0.63, 0.60) : uCity == 2 ? vec3(0.50, 0.50, 0.51) : vec3(0.67, 0.65, 0.61);
      albedo = stone * (0.93 + 0.12 * noise(vec2(vUV.x, hy) * 3.0));
      albedo *= 1.0 - 0.28 * band(vUV.x / 0.9, 0.0, 0.03, wuv.x / 0.9);             // joints
      albedo *= mix(0.60, 1.0, smoothstep(-0.03, 0.10, hy));                       // the dirt at the foot
    } else if (kind < 1.5) {                                                       // a gutter of granite setts
      vec2 q = vWorld.xz, fw = fwidth(q);
      float far = clamp(max(fw.x, fw.y) * 3.0, 0.0, 1.0);
      vec2 cell = vec2(floor((q.x + 0.07 * mod(floor(q.y / 0.11), 2.0)) / 0.14), floor(q.y / 0.11));
      float joint = max(band((q.x + 0.07 * mod(floor(q.y / 0.11), 2.0)) / 0.14, 0.0, 0.10, fw.x / 0.14), band(q.y / 0.11, 0.0, 0.14, fw.y / 0.11));
      albedo = mix(vec3(0.40, 0.40, 0.41), vec3(0.55, 0.54, 0.53), hash21(cell)) * mix(1.0 - 0.35 * joint, 0.9, far);
    } else if (kind > 3.5 && kind < 6.5) {                                         // the pavements of an island town (pavement.js): painted stones, slabs, guiding blocks
      float near_ = 1.0 - clamp(max(wuv.x, wuv.y) * 5.0, 0.0, 1.0), grain = noise(vWorld.xz * 9.0 + hy * 7.0), blot = noise(vWorld.xz * 0.8) * 0.6 + noise(vWorld.xz * 2.7) * 0.4;
      vec3 concrete = vec3(0.60, 0.585, 0.55) * (0.88 + 0.20 * grain * near_ + 0.10 * (1.0 - near_));
      if (kind < 4.5) {
        float block = vUV.x / 0.5, black = step(0.5, fract(block * 0.5)), worn_ = smoothstep(0.50, 0.66, noise(vWorld.xz * 3.1 + vUV.y * 9.0) * 0.6 + grain * 0.4);
        albedo = mix(mix(vec3(0.86, 0.85, 0.81), vec3(0.13, 0.13, 0.14), black), concrete * 0.85, worn_ * 0.75);
        if (vUV.y > 0.5) albedo = concrete * 0.8;                                  // its back, never painted
        albedo *= 1.0 - 0.45 * band(block, 0.0, 0.05, wuv.x / 0.5);
        albedo *= mix(0.62, 1.0, smoothstep(-0.03, 0.09, hy));
      } else if (kind < 5.5) {
        vec2 q = vec2(vUV.x / 0.4, vUV.y / 0.4); q.x += 0.5 * mod(floor(q.y), 2.0);
        float joint = max(band(q.x, 0.0, 0.05, wuv.x / 0.4), band(q.y, 0.0, 0.05, wuv.y / 0.4)), own = hash21(floor(q)), lost = step(0.965, own);
        albedo = concrete * (1.0 + (own - 0.5) * 0.22 * near_) * (1.0 - 0.42 * joint);
        albedo = mix(albedo, vec3(0.40, 0.34, 0.25) * (0.8 + 0.4 * grain), lost * (1.0 - joint) * near_ * 0.8);          // here and there a slab is gone
      } else {
        vec2 q = vec2(vUV.x, vUV.y) / 0.3, w = wuv / 0.3;
        float rib = band(q.y * 4.0, 0.25, 0.75, w.y * 4.0) * near_, joint = max(band(q.x, 0.0, 0.04, w.x), band(q.y, 0.0, 0.05, w.y));
        albedo = vec3(0.80, 0.62, 0.17) * (0.80 + 0.14 * rib + 0.12 * grain) * (1.0 - 0.35 * joint);
        albedo = mix(albedo, concrete * 0.8, smoothstep(0.50, 0.75, blot) * 0.55);
      }
      albedo = mix(albedo, albedo * vec3(0.66, 0.68, 0.58), smoothstep(0.52, 0.72, blot) * 0.55);
    } else {                                                                       // road paint
      albedo = (kind < 2.5 ? vec3(0.90, 0.89, 0.84) : vec3(0.95, 0.78, 0.14)) * (0.94 + 0.08 * noise(vWorld.xz * 2.5));
    }
  } else if (vMat == 21) {                          // painted metal
    albedo = vec3(0.17, 0.19, 0.21);
    gloss = 0.5; mirror = 0.1;
  } else if (vMat == 22) {                          // river wall, darker where the water laps
    albedo = stoneColor() * 0.82 * (0.9 + 0.18 * noise(vec2(vUV.x, vWorld.y) * 1.1));
    albedo *= 1.0 - 0.22 * max(band(vWorld.y / 0.6, 0.0, 0.08, wy / 0.6),
                               band(vUV.x / 1.5 + floor(vWorld.y / 0.6) * 0.5, 0.0, 0.05, wuv.x / 1.5));
    albedo = mix(albedo * vec3(0.45, 0.52, 0.42), albedo, smoothstep(-3.4, -2.4, vWorld.y));
  } else if (vMat == 24) {                          // the road on a viaduct
    float half_ = cols * 0.25, across = abs(vUV.x);
    albedo = vec3(0.27, 0.28, 0.31) * (0.95 + 0.08 * noise(vWorld.xz * 0.9));
    float centre = (1.0 - smoothstep(0.1, 0.1 + wuv.x, across)) * band(vUV.y / 7.0, 0.0, 0.45, wuv.y / 7.0);
    float edge = 1.0 - smoothstep(0.09, 0.09 + wuv.x, abs(across - half_ + 0.5));
    albedo = mix(albedo, vec3(0.88, 0.87, 0.80), max(centre, edge) * (1.0 - clamp(wuv.x * 2.0 - 0.3, 0.0, 1.0)));
  } else if (vMat == 25) {                          // ballast, sleepers and rails
    float wide = cols * 0.5;
    float u = wide > 6.5 ? abs(vUV.x) - 1.9 : vUV.x;
    float grain = mix(hash21(floor(vWorld.xz * 6.0)), 0.5, clamp(wuv.x * 4.0, 0.0, 1.0));
    albedo = vec3(0.40, 0.36, 0.33) * (0.82 + 0.36 * grain);
    float bed = 1.0 - smoothstep(1.25, 1.3 + wuv.x, abs(u));
    albedo = mix(albedo, vec3(0.58, 0.56, 0.52), band(vUV.y / 0.65, 0.0, 0.4, wuv.y / 0.65) * bed);
    float rail = 1.0 - smoothstep(0.05, 0.05 + wuv.x, abs(abs(u) - 0.72));
    albedo = mix(albedo, vec3(0.20, 0.17, 0.16), rail);
    gloss = rail * 0.8; mirror = 0.3;
  } else if (vMat == 23) {                          // giant screen, changing picture every few seconds
    float slot = floor(uTime / 6.0 + seed);
    float pick = hash11(seed * 1.3 + slot), other = hash11(seed * 2.9 + slot + 3.0);
    vec3 a = pick < 0.25 ? vec3(0.95, 0.16, 0.40) : pick < 0.5 ? vec3(0.04, 0.55, 0.95) : pick < 0.75 ? vec3(1.0, 0.72, 0.05) : vec3(0.40, 0.18, 0.80);
    vec3 b = other < 0.5 ? vec3(0.06, 0.07, 0.16) : vec3(0.96, 0.95, 0.98);
    albedo = mix(a, b, smoothstep(-1.5, 2.5, vUV.y + vUV.x * 0.35 * sin(seed)));
    float disc = 1.0 - smoothstep(1.3, 1.42 + wuv.x, length(vUV - vec2(sin(uTime * 0.5 + seed) * 2.4, 0.5)));
    albedo = mix(albedo, b * 0.6 + a.brg * 0.4, disc);
    float words = step(0.4, hash21(floor(vec2(vUV.x / 0.5, vUV.y / 0.9)) + slot + seed)) * band(vUV.y / 0.9, 0.2, 0.75, wuv.y / 0.9);
    albedo = mix(albedo, vec3(0.99), words * step(vUV.y, -0.5) * (1.0 - clamp(wuv.x * 3.0 - 0.4, 0.0, 1.0)));
    emissive = albedo * 0.42;
    gloss = 0.3;
  } else if (vMat == 29) {                          // a hotel's front, a room every four units, a floor every four (hotels.js)
    float bay = floor(vUV.x / 4.0), level = floor(vUV.y / 4.0), kind = mod(float(flags), 4.0), pick = hash21(vec2(bay, level) + seed);
    vec2 at = vec2(vUV.x - bay * 4.0 - 2.0, vUV.y - level * 4.0), px = vec2(wuv.x, wuv.y) + 0.004;
    bool low = level < 0.5, market = kind > 2.5;
    float hw = market ? 1.72 : low ? 1.4 : 1.3, lo = market ? 0.12 : low ? 0.46 : 0.03, hi = low ? 3.0 : market ? 2.2 : 2.45, D = low ? 0.2 : 0.12;
    if (market && !low) lo = 0.95;
    vec3 base = tinted ? vColour.rgb : vec3(0.92, 0.87, 0.78), T = cross(N, vec3(0.0, 1.0, 0.0));
    vec2 look = vec2(dot(V, T), V.y) / max(dot(V, N), 0.3), pin = at - look * D * lodNear;
    #define PANE(q) ((1.0 - smoothstep(hw - px.x, hw + px.x, abs(q.x))) * smoothstep(lo - px.y, lo + px.y, q.y) * (1.0 - smoothstep(hi - px.y, hi + px.y, q.y)))
    float hole = PANE(at), back = PANE(pin);
    // the wall: painted render, brick panels on some, a foot of stone at the ground and a band above it
    albedo = base * (0.94 + 0.1 * noise(vec2(vUV.x, vWorld.y) * 1.3 + seed));
    float brick = kind > 1.5 && !market ? step(1.58, abs(at.x)) : 0.0;
    vec3 clay = vec3(0.70, 0.38, 0.27) * (0.88 + 0.22 * noise(vec2(vUV.x, vWorld.y) * 6.0));
    clay *= 1.0 - 0.26 * lodNear * max(band(vWorld.y / 0.075, 0.0, 0.16, wy / 0.075), band(vUV.x / 0.24 + floor(vWorld.y / 0.075) * 0.5, 0.0, 0.05, wuv.x / 0.24));
    albedo = mix(albedo, clay, brick);
    vec3 cut = vec3(0.72, 0.68, 0.59) * (0.86 + 0.24 * noise(vec2(vUV.x, vWorld.y) * 5.0));
    cut *= 1.0 - 0.2 * lodNear * max(band(vUV.x / 0.5 + floor(vWorld.y / 0.23) * 0.5, 0.0, 0.05, wuv.x / 0.5), band(vWorld.y / 0.23, 0.0, 0.08, wy / 0.23));
    if (low) albedo = mix(albedo, cut, max(1.0 - smoothstep(0.46 - px.y, 0.46 + px.y, at.y), smoothstep(3.42 - px.y, 3.42 + px.y, at.y)));
    // the opening: its sides, then two sliding leaves in their frame, a transom at the ground
    vec3 wood = kind < 0.5 ? vec3(0.36, 0.21, 0.11) : market ? vec3(0.20, 0.21, 0.22) : kind < 1.5 ? vec3(0.86, 0.83, 0.76) : vec3(0.28, 0.17, 0.10);
    float bars = 1.0 - (1.0 - smoothstep(hw - 0.09 - px.x, hw - 0.08 + px.x, abs(pin.x))) * smoothstep(0.08 - px.y, 0.09 + px.y, pin.y - lo) * (1.0 - smoothstep(hi - 0.09 - px.y, hi - 0.08 + px.y, pin.y));
    bars = max(bars, 1.0 - smoothstep(0.035 - px.x, 0.035 + px.x, abs(pin.x)));
    if (low) bars = max(bars, 1.0 - smoothstep(0.03 - px.y, 0.03 + px.y, abs(pin.y - hi + 0.62)));
    vec2 deep = at - look * 2.2 * lodNear;
    vec3 inner = mix(vec3(0.05, 0.048, 0.045), vec3(0.20, 0.17, 0.13), smoothstep(-0.4, 1.4, deep.y) * (1.0 - smoothstep(1.6, 2.6, deep.y)));
    if (market && low) inner = mix(inner, mix(vec3(0.42, 0.30, 0.20), vec3(0.24, 0.36, 0.46), hash21(floor(vec2(deep.x / 0.5, deep.y / 0.45)) + pick * 9.0)), 0.5 * step(deep.y, 2.0));
    float side = pick > 0.55 ? 1.0 : -1.0, veil = market ? 0.0 : smoothstep(0.0, 0.05, (at.x - look.x * 0.4 * lodNear) * side + hw * (pick * 3.0 - 1.6));
    float fold = sin((at.x - look.x * 0.4 * lodNear) * 19.0 + 1.6 * sin(at.x * 5.0 + pick * 9.0));      // a sheer curtain, half drawn, in soft folds
    inner = mix(inner, mix(vec3(0.60, 0.55, 0.47), vec3(0.50, 0.53, 0.52), step(0.5, hash11(seed + 3.0))) * (0.80 + 0.07 * fold * lodNear * (1.0 - smoothstep(0.02, 0.08, px.x))), veil * 0.82);
    vec3 pane = mix(inner, wood * (0.86 + 0.2 * noise(vec2(at.x * 3.0, at.y * 24.0))), bars);
    float sunIn = step(0.0, dot(uSunDir, N));
    albedo = mix(albedo, mix(base * (look.y > 0.0 ? 0.42 : 0.7), pane, back), hole);
    // a lamp beside each door
    float sconce = market ? 0.0 : (1.0 - smoothstep(0.07, 0.07 + px.x, abs(abs(at.x) - hw - 0.24))) * (1.0 - smoothstep(0.16, 0.16 + px.y, abs(at.y - 1.95))) * step(0.0, at.x);
    albedo = mix(albedo, vec3(0.93, 0.86, 0.66), sconce);
    float on = step(market ? 0.1 : 0.42, hash21(vec2(bay, level) + seed * 1.9));
    emissive = (vec3(1.0, 0.74, 0.42) * hole * back * (1.0 - bars) * on * mix(0.5, 0.95, veil) + vec3(1.0, 0.76, 0.42) * sconce) * uNight;
    gloss = hole * back * (1.0 - bars) * (1.0 - 0.7 * veil);
    mirror = 0.06;
    ao = low ? mix(0.62, 1.0, smoothstep(0.0, 3.0, at.y)) : flags > 3 ? mix(1.0, 0.52, smoothstep(1.2, 3.3, at.y)) * mix(0.78, 1.0, 1.0 - smoothstep(1.5, 2.0, abs(at.x))) : 0.96;
    #undef PANE
  } else if (vMat == 30) {                          // the edge of a floor and the parapet of its balconies
    vec3 base = tinted ? vColour.rgb : vec3(0.84, 0.80, 0.70); float kind = mod(float(flags), 4.0), y = vUV.y;
    vec3 stone = base * (0.90 + 0.18 * noise(vec2(vUV.x, y) * 4.0 + seed));
    albedo = stone;
    if (kind < 0.5) {                               // panels of cut stone between two mouldings
      float cell = band(vUV.x / 0.62, 0.12, 0.88, wuv.x / 0.62) * band(y, 0.44, 1.0, wuv.y), rose = length(vec2(fract(vUV.x / 0.62) - 0.5, (y - 0.72) / 0.62));
      albedo *= 1.0 - 0.3 * cell * lodMid * mix(1.0, step(0.16, abs(rose - 0.2)), lodNear);
    } else if (kind < 1.5) {                        // slats of teak
      float slat = band(vUV.x / 0.14, 0.0, 0.72, wuv.x / 0.14), field = band(y, 0.34, 1.12, wuv.y);
      albedo = mix(albedo, mix(vec3(0.10, 0.08, 0.06), vec3(0.42, 0.26, 0.14) * (0.85 + 0.3 * hash11(floor(vUV.x / 0.14))), slat), field);
    } else {                                        // a trough of plants, hanging over it
      float leaf = noise(vec2(vUV.x * 1.4 + seed, 3.0)) * 0.7 + noise(vec2(vUV.x * 7.0, y * 6.0)) * 0.35, hang = smoothstep(0.0, 0.08 + wuv.y, y - 1.22 + leaf * 0.75);
      vec3 green = mix(vec3(0.13, 0.26, 0.09), vec3(0.34, 0.47, 0.17), noise(vec2(vUV.x, y) * 13.0));
      float bloom = step(0.66, noise(vec2(vUV.x, y) * 9.0 + 7.0)) * step(0.5, hash11(floor(vUV.x / 3.9) + seed));
      albedo = mix(albedo, mix(green, vec3(0.78, 0.20, 0.42), bloom), hang);
    }
    albedo *= 1.0 - 0.32 * (1.0 - smoothstep(0.0, 0.03 + wuv.y, abs(y - 0.27))) * lodMid;      // the joint above the floor's edge
    albedo = mix(albedo, stone * 1.1, smoothstep(1.13 - wuv.y, 1.13 + wuv.y, y) * (kind > 1.5 ? 0.0 : 1.0));
    ao = 0.95;
  } else if (vMat == 31) {                            // what was sculpted (monuments.js): u tells how much of the sky it sees, v how high on it one is, the flags what it is made of
    float sky_ = clamp(vUV.x / 50.0, 0.0, 1.0), hollow = 1.0 - smoothstep(0.3, 0.9, sky_), made = vInfo.w, top_ = smoothstep(0.35, 0.9, N.y);
    vec2 plan_ = abs(N.y) > 0.72 ? vWorld.xz : abs(N.x) > abs(N.z) ? vWorld.zy : vWorld.xy;                 // seen along the axis it faces most: nothing swirls on a round shape
    float patch_ = 0.5, fine_ = 0.5;
    if (uPaint > 0.5) { patch_ = clamp(0.5 + (texture(uSurf, vec3(plan_ / 2.3, 4.0)).r - 0.5) * 1.9, 0.0, 1.0); if (lodNear > 0.01) fine_ = mix(0.5, texture(uSurf, vec3(plan_ / 0.31, 4.0)).r, lodNear); }
    else { patch_ = noise(plan_ * 1.3); fine_ = mix(0.5, noise(plan_ * 9.0), lodNear); }
    float run_ = noise(vec2((vWorld.x + vWorld.z) * 3.1 + patch_ * 1.3, vWorld.y * 0.42)) * (0.62 + 0.55 * patch_);
    albedo = vColour.rgb; ao = mix(0.38, 1.0, sky_);
    if (made < 0.5) {                               // stone: coarse, paler where it is worn, lichen on what faces the sky, dark where the rain runs
      albedo *= 0.84 + 0.30 * fine_ * (0.5 + 0.5 * patch_) + 0.10 * sky_;
      albedo = mix(albedo, vec3(0.34, 0.36, 0.26), smoothstep(0.50, 0.78, patch_) * (0.18 + 0.38 * top_ + 0.22 * hollow));
      albedo *= 1.0 - 0.34 * hollow - 0.20 * smoothstep(0.55, 0.85, run_) * (1.0 - top_);
    } else if (made < 1.5) {                        // painted, and some years ago
      albedo *= 0.95 + 0.06 * fine_; albedo = mix(albedo, albedo * vec3(0.62, 0.62, 0.55), smoothstep(0.55, 0.9, run_) * 0.22 * (1.0 - top_) + hollow * 0.42 + top_ * smoothstep(0.5, 0.8, patch_) * 0.3); gloss = 0.10; mirror = 0.05;
    } else if (made < 2.5) {                        // bronze: bright where it is touched, green where the water stays
      albedo = mix(albedo * (0.80 + 0.55 * sky_ * sky_), vec3(0.25, 0.37, 0.31), clamp(hollow * 0.55 + smoothstep(0.55, 0.85, run_) * 0.35 * (1.0 - top_), 0.0, 0.8)); gloss = 0.55 * sky_; mirror = 0.16;
    } else if (made < 3.5) {                        // copper that has turned
      albedo = mix(albedo * (0.90 + 0.18 * patch_), albedo * vec3(0.62, 0.64, 0.62), hollow * 0.6 + smoothstep(0.52, 0.86, run_) * 0.3 * (1.0 - top_)); gloss = 0.18 * sky_; mirror = 0.07;
    } else { albedo *= 0.80 + 0.30 * sky_; gloss = 0.5 * sky_; mirror = 0.10; }            // gold leaf
  }

  if (tinted && reference > 0.0) {                  // keep the material's grain, take the surveyed colour
    float grain = clamp(dot(albedo, vec3(0.3, 0.6, 0.1)) / reference, 0.55, 1.3);
    albedo = vColour.rgb * grain;
  }

  if (uPaint > 0.5 && vMat != 27 && vMat != 28) {    // weathered walls and roofs: not glass, not what glows, not water
    float bare = (1.0 - clamp(gloss * (vMat == 29 ? 4.0 : 1.0), 0.0, 1.0)) * (1.0 - step(0.001, dot(emissive, vec3(1.0)))) * (tinted && vColour.a < 0.9 ? 0.12 : 1.0);       // indoors neither rain nor street
    float upright = 1.0 - smoothstep(0.4, 0.7, abs(N.y));
    vec2 along = normalize(vec2(-N.z, N.x) + vec2(1e-5, 0.0));
    vec2 at = mix(vWorld.xz, vec2(dot(vWorld.xz, along), vWorld.y), step(0.5, upright)) / 3.0;
    vec2 s = texture(uSurf, vec3(at, 4.0)).rg;
    albedo *= 1.0 + (s.r - 0.5) * 0.9 * bare;
    float damp = upright * (1.0 - smoothstep(0.3, 3.5, hy));
    albedo = mix(albedo, albedo * vec3(0.66, 0.68, 0.56), s.g * (0.2 + 0.45 * damp) * bare);
    albedo *= 1.0 - 0.22 * upright * (1.0 - smoothstep(0.0, 0.8, hy)) * bare;           // what the street throws up
    if (uStyle > 0.5) {                                // the story: tiles that sun and lichen have aged
      float roof = (1.0 - upright) * bare * step(2.0, hy) * smoothstep(0.02, 0.14, albedo.r - albedo.b);
      float patch_ = noise(vWorld.xz * 0.7) * 0.6 + noise(vWorld.xz * 2.9) * 0.4;
      albedo = mix(albedo, mix(vec3(dot(albedo, vec3(0.35, 0.5, 0.15))) * vec3(1.12, 0.94, 0.82), vec3(0.30, 0.28, 0.22), smoothstep(0.52, 0.74, patch_) * 0.6), roof * 0.5);
    }
  }

  float ndl = max(dot(N, uSunDir), 0.0);
  float shade = ndl > 0.0 ? sunShadow(vWorld, N) : 0.0;
  vec3 ambient = mix(uBounce, mix(uHorizon, uZenith, 0.55), N.y * 0.5 + 0.5);
  ambient *= 1.0 + uFill * exp(-max(vWorld.y, 0.0) / 45.0);
#ifdef NIGHT
  ambient *= mix(vec3(1.0), NIGHT_AMBIENT, uNight);
#endif
  vec3 col = lin(albedo) * (uSunColor * ndl * shade * 1.45 + ambient * 0.80 * ao) + lin(emissive);
  vec3 lamps = lamplight(vWorld, N) * 2.2;
  col += lin(albedo) * lamps * uNight;
#ifdef NIGHT
  float brightest = max(lamps.r, max(lamps.g, lamps.b));
  col += lin(albedo) * vec3(1.0, 0.50, 0.18) * (1.0 - smoothstep(0.4, 5.5, hy)) * (1.0 - abs(N.y)) * 0.55 / (1.0 + brightest * 3.0) * (1.0 - 0.92 * hued(lamps)) * uNight;   // doors and shop fronts, but for a room lit in a colour of its own
#endif
  if (gloss > 0.0) {
    vec3 R = reflect(-V, N);
    float fresnel = mirror + (1.0 - mirror) * pow(1.0 - max(dot(N, V), 0.0), 4.0);
    bool window = vMat == 0 || vMat == 6 || vMat == 7 || vMat == 19 || vMat == 20 || vMat == 23 || vMat == 26 || vMat == 29;
    col = mix(col, window ? reflection(R) : skyColor(vec3(R.x, abs(R.y), R.z)), fresnel * gloss * uLookFacade.w);
    col += uSunColor * pow(max(dot(R, uSunDir), 0.0), 90.0) * shade * gloss * 0.7 * uLookFacade.w;
  }
  outColor = vec4(finish(col, vWorld), 1.0);
}`;

// The relief is kept as its grid of heights: the vertex number gives the column and the row (see
// reliefGrid in worker.js). RELIEF_VS turns the ground shader into that version and RELIEF_SHADOW_VS
// is the shadow pass's; neither has any other attribute than the height.
const RELIEF_VS = source => source.replace('#version 300 es', '#version 300 es\n#define RELIEF 1');
const RELIEF_IN = `layout(location = 0) in float aHeight;     // tenths of a metre
uniform vec4 uGrid;                                // first column, first row, spacing, columns
uniform float uRow;                                // the row this tile starts at`;
const RELIEF_AT = `vec3(uGrid.x + float(gl_VertexID % int(uGrid.w)) * uGrid.z, aHeight * 0.1,
                      uGrid.y + (uRow + float(gl_VertexID / int(uGrid.w))) * uGrid.z)`;

const RELIEF_SHADOW_VS = `#version 300 es
${RELIEF_IN}
uniform mat4 uLight;
void main() { gl_Position = uLight * vec4(${RELIEF_AT}, 1.0); }`;

/// The shadow of what is given corner by corner, in metres.
const SHADOW_AT_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
uniform mat4 uLight;
void main() { gl_Position = uLight * vec4(aPos, 1.0); }`;

const GROUND_VS = `#version 300 es
#ifdef RELIEF
${RELIEF_IN}
#else
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUV;
layout(location = 2) in float aKind;
#endif
uniform mat4 uViewProj;
uniform float uLift;
out vec3 vWorld;
out vec2 vUV;
flat out int vKind;
void main() {
#ifdef RELIEF
  vec3 pos = ${RELIEF_AT};
  vUV = pos.xz;
  vKind = 19;                                      // G.LAND
#else
  vec3 pos = aPos;
  vUV = aUV;
  vKind = int(aKind + 0.5);
#endif
  vWorld = pos + vec3(0.0, uLift, 0.0);
  gl_Position = uViewProj * vec4(vWorld, 1.0);
}`;

// Water mask. Beyond the mapped square a river runs straight on for a while, the sea for good.
const WETLIB = `
// The story's beach, its few centimetres of relief: wind ripples on dry sand, and people's footprints in trails that
// wander, left and right in turn, a heel, the ball of the foot and the toes pressed in and a rim of sand pushed up.
// \`dry\` is 1 where the swell has not been; \`fine\` the metres one pixel spans. \`print\` says how deep a foot went.
// trod: how much of it lies up the beach, where feet and not the wind have the last word.
float beachRelief(vec2 p, float dry, float trod, float fine, out float print) {
  vec2 wind = vec2(0.8, 0.6);
  float ph = dot(p, wind) / 0.12 + noise(p * 0.9) * 3.4 + noise(p * 2.6) * 1.3;
  float rip = pow(0.5 + 0.5 * sin(ph * 6.2832), 1.7) * 0.0042 * dry * (1.0 - 0.85 * trod) * smoothstep(0.42, 0.72, noise(p * 0.21 + 3.0)) * (0.4 + 0.6 * noise(p * 1.7 + 11.0))
            * (1.0 - smoothstep(0.008, 0.022, fine));       // in patches, never row upon row across the whole beach
  float h = rip + (noise(p * 0.55) - 0.5) * 0.06 * (1.0 - smoothstep(0.08, 0.3, fine));
  if (trod > 0.0) h += trod * ((noise(p * 3.7) - 0.5) * 0.030 * (1.0 - smoothstep(0.03, 0.12, fine)) + (noise(p * 9.1 + 4.0) - 0.5) * 0.013 * (1.0 - smoothstep(0.012, 0.05, fine)));      // stirred, hollow by hollow
  print = 0.0;
  if (fine > 0.05) return h;
  vec2 base = floor(p / 7.0 - 0.5);
  for (int i = 0; i < 4; i++) {
    vec2 cell = base + vec2(float(i & 1), float(i >> 1));
    float hc = hash21(cell + 17.0);
    if (hc < 0.42) continue;
    float ang = hash21(cell + 5.0) * 6.2832;
    vec2 dir = vec2(cos(ang), sin(ang)), side_ = vec2(-dir.y, dir.x);
    vec2 q = p - (cell + 0.5 + (vec2(hash21(cell + 1.0), hash21(cell + 2.0)) - 0.5) * 0.5) * 7.0;
    float along = dot(q, dir), across = dot(q, side_) + 0.45 * sin(along * 0.23 + hc * 9.0);
    if (abs(along) > 5.5 || abs(across) > 0.3) continue;
    float k = floor(along / 0.37), lr = mod(k, 2.0) * 2.0 - 1.0;
    if (hash21(vec2(k, hc * 31.0)) > 1.0 - smoothstep(5.5, 3.0, abs(along)) * 0.92) continue;    // fewer towards the ends
    vec2 f = vec2(along - (k + 0.5) * 0.37, (across - lr * 0.095) * lr);
    float turn = (hash21(vec2(k, hc)) - 0.5) * 0.3;
    f = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * f;
    float heel = length((f - vec2(-0.085, 0.0)) / vec2(0.048, 0.037));
    float ball = length((f - vec2(0.055, 0.01)) / vec2(0.058, 0.045));
    float toes = length((f - vec2(0.122, 0.004)) / vec2(0.02, 0.045));
    float bowl = 1.0 - smoothstep(0.0, 1.05, min(heel, ball));
    float foot = max(bowl * bowl * (3.0 - 2.0 * bowl), (1.0 - smoothstep(0.0, 1.0, toes)) * 0.6);
    float edge = min(min(heel, ball), toes);
    float rim = smoothstep(0.8, 1.15, edge) * (1.0 - smoothstep(1.15, 1.9, edge));
    float depth = mix(0.004, 0.008, dry);
    h += -depth * foot + depth * 0.35 * rim;
    print = max(print, foot);
  }
  return h;
}
float wetAt(sampler2D info, vec4 box, vec2 p) {
  float near = texture(info, (p - box.xy) * box.zw).g;
  vec2 lo = box.xy + 220.0, hi = box.xy + 1.0 / box.zw - 220.0;     // just past the last buildings
  vec2 past = max(lo - p, p - hi);
  float beyond = max(past.x, past.y);
  if (beyond <= 0.0) return near;
  if (uCity != 4 && beyond > 1300.0 + 700.0 * noise(p * 0.0025)) return 0.0;
  vec2 wander = (vec2(noise(p * 0.004), noise(p * 0.004 + 19.0)) - 0.5) * min(beyond, 240.0);   // uneven banks
  return max(near, textureLod(info, (clamp(p + wander, lo, hi) - box.xy) * box.zw, 0.0).g);
}
// how far from shore, taken as far once outside the mapped square
float offShore(float blurred, vec4 box, vec2 p) {
  vec2 uv = (p - box.xy) * box.zw;
  return all(equal(uv, clamp(uv, 0.0, 1.0))) ? blurred : 0.9;
}
`;

// sixteen directions, to tell how far the mapped buildings reach
const WAYS = Array.from({ length: 16 }, (_, k) => [Math.cos(k * Math.PI / 8), Math.sin(k * Math.PI / 8)]);

/// Never a `discard` in here: with one, the graphics chips of phones and Macs have to paint every layer of the ground, the hidden ones
/// too, 2 to 3 ms a frame where a town has relief.
const GROUND_FS = COMMON + SURFLIB + WATERLIB + WETLIB + RICELIB + `
const vec2 WAYS[16] = vec2[16](${WAYS.map(([x, z]) => `vec2(${x.toFixed(6)}, ${z.toFixed(6)})`).join(', ')});
uniform float uReach[16];
float beyondCity(vec2 p) {
  float d = -1e5;
  for (int i = 0; i < 16; i++) d = max(d, dot(p, WAYS[i]) - uReach[i]);
  return d;
}
in vec3 vWorld;
in vec2 vUV;
flat in int vKind;
int laid;                    // what lies here: as drawn, or as the picture of the country has it
out vec4 outColor;
uniform sampler2D uInfo;     // r buildings around, g water, b water around, a trees around
uniform vec4 uBox;
uniform int uWetMode;        // 0 none, 2 water at ground level, 3 water drawn apart
uniform int uFields;         // 1 rice fields in the open, 2 dry scrub
uniform float uStreets;      // 1 once the story's map of its streets is there (field.js)
const float CELL = ${CELL.toFixed(1)}, SHARE = ${SHARE.toFixed(4)};

const float HALF[9] = float[9](1.9, 3.25, 4.25, 5.25, 6.5, 7.0, 7.5, 2.75, 1.0);
const float WIDE[8] = float[8](0.9, 1.9, 3.25, 4.25, 5.25, 6.5, 7.0, 7.5);        // half of each strip as drawn, footpath to motorway

// The rest of the city, only suggested: streets, blocks, roofs and a few parks, one tone far away.
// The holes and patches the wheels find (js/bumps.js), from the very same numbers.
float chanceOf(ivec2 c, int k) { uint h = uint(c.x) * 374761393u + uint(c.y) * 668265263u + uint(k) * 1274126177u; h = (h ^ (h >> 13)) * 1103515245u; return float(h ^ (h >> 16)) / 4294967296.0; }
vec3 sprawl(vec2 p, float w) {
  float turn = uCity == 2 ? 0.506 : uCity == 1 ? 0.62 : 0.2;        // Manhattan's grid is turned 29 degrees
  vec2 q = vec2(cos(turn) * p.x + sin(turn) * p.y, cos(turn) * p.y - sin(turn) * p.x);
  if (uCity != 2) q += (vec2(noise(p * 0.007), noise(p * 0.007 + 31.0)) - 0.5) * 80.0;   // streets that wander
  vec3 one = vec3(0.60, 0.59, 0.57), two = vec3(0.80, 0.78, 0.74), three = vec3(0.48, 0.54, 0.62);
  if (uCity == 1) { one = vec3(0.55, 0.59, 0.66); two = vec3(0.82, 0.77, 0.66); three = vec3(0.45, 0.47, 0.52); }
  if (uCity == 2) { one = vec3(0.54, 0.36, 0.29); two = vec3(0.72, 0.68, 0.60); three = vec3(0.36, 0.35, 0.34); }
  if (uCity == 3) { one = vec3(0.56, 0.41, 0.33); two = vec3(0.76, 0.72, 0.63); three = vec3(0.43, 0.44, 0.48); }
  if (uCity == 5) { one = vec3(0.60, 0.58, 0.55); two = vec3(0.79, 0.73, 0.65); three = vec3(0.32, 0.49, 0.40); }   // concrete, tile, green roofs
  float pick = hash21(floor(q / 15.0) + 7.0);
  vec3 roof = pick < 0.4 ? one : pick < 0.72 ? two : three;
  roof *= 1.0 - 0.3 * band(q.x / 15.0, 0.0, 0.22, w / 15.0);         // each roof's shaded side
  roof = mix(roof, (one + two + three) * 0.31, clamp(w / 10.0 - 0.3, 0.0, 1.0));
  vec2 block = uCity == 2 ? vec2(268.0, 80.0) : vec2(72.0, 54.0);
  float street = max(band(q.x / block.x, 0.0, 15.0 / block.x, w / block.x), band(q.y / block.y, 0.0, 14.0 / block.y, w / block.y));
  float park = smoothstep(0.76, 0.79, noise(p * 0.0031) * 0.75 + noise(p * 0.013) * 0.25);
  return mix(mix(roof, vec3(0.38, 0.38, 0.40), street), vec3(0.34, 0.45, 0.25), park);
}

#ifdef NIGHT
// lamplight() for level ground, and in the same loop what each lamp throws back toward the eye along R.
vec3 lampground(vec3 p, vec3 R, out vec3 shine) {
  vec3 sum = vec3(0.0);
  shine = vec3(0.0);
  for (int i = 0; i < uLampCount; i++) {
    vec3 d = uLamps[i].xyz - p;
    float reach = uLamps[i].w, l = length(d);
    vec3 to = d / max(l, 0.01), off = R - to;
    off.y *= 0.2;
    float s = max(1.0 - dot(off, off) * 50.0, 0.0);
    shine += (uLampTints[i] + vec3(0.0, 0.10, 0.06)) * s * s * s * clamp((60.0 - l) / 35.0, 0.0, 1.0);
    float f = max(1.0 - l / reach, 0.0);
    sum += uLampTints[i] * f * f * clamp(to.y * 0.7 + 0.4, 0.0, 1.0);
  }
  return narrowed(sum);
}
#endif

void main() {
  vec2 p = vWorld.xz;
  vec2 wp = fwidth(p), wuv = fwidth(vUV);
  vec2 dx = dFdx(p), dy = dFdy(p);                    // here and not further down: once the dots of a river have gone their own way those beside them have no neighbours to compare with
  vec3 lie_ = cross(dFdx(vWorld), dFdy(vWorld)); float climb = length(lie_.xz) / max(abs(lie_.y), 1e-6), storey = vWorld.y / 0.45 + 0.217, storeyWide = fwidth(storey);       // how steep the land is here, and its height in steps of a terrace
  float far = clamp(max(wp.x, wp.y) * 0.9, 0.0, 1.0), fine = far < 1.0 ? mix(noise(p * 0.9), 0.5, far) : 0.5, broad = noise(p * 0.045);
  vec4 info = texture(uInfo, (p - uBox.xy) * uBox.zw);
  laid = vKind;
  float wooded = 0.0; bool paddy = false, own = uCoverBox.z <= 0.0;       // a field of the country: rice; and where a town says itself what lies there
  if (uCoverBox.z > 0.0 && vKind == 19) {
    vec2 c_ = (p + (vec2(noise(p * 0.31), noise(p * 0.31 + 19.0)) - 0.5) * 5.0 + (vec2(noise(p * 1.7), noise(p * 1.7 + 7.0)) - 0.5) * 1.6 - uCoverBox.xy) * uCoverBox.zw;       // no outline of a wood is a ruled line
    if (all(equal(c_, clamp(c_, 0.001, 0.999)))) laid = int(textureLod(uCover, c_, 0.0).r * 255.0 + 0.5);
    if (laid == 255) own = true;
    if (laid == 0 || laid > 250) laid = 19;
    if (laid == 5 && uFields != 2) { laid = 19; paddy = true; }
  }
  if (uFields == 2 && uStyle > 0.5 && laid >= 2 && laid <= 4) { wooded = laid == 2 ? 1.0 : laid == 3 ? 0.55 : 0.3; laid = 19; }       // on limestone a wood stands on the same dry ground, under its own dead leaves
  info.g = wetAt(uInfo, uBox, p);
  float out_ = -20.0;                                  // the story: metres off the beach, and an edge that the swell moves
  if (uStyle > 0.5) {
    vec2 in_ = (p - uBox.xy) * uBox.zw;
    out_ = seaward(p);
    if (OPEN_BEACH && out_ > -19.0) info.g = 0.5 + clamp(out_, -0.5, 0.5);          // an open beach: the shore as the coast has it (coast.js), and what the waves do above it
    else if (all(equal(in_, clamp(in_, 0.02, 0.98)))) { if (info.b > 0.2)          // further from the water nothing here makes water of it
      info.g = info.b + (out_ > -19.0 ? (uReef.x > 0.0 ? 0.04 : 0.15) * sin(uTime * 0.55 + noise(p * 0.05) * 5.0) + 0.10 * (noise(p * 0.16) - 0.5) + 0.05 * (noise(p * 1.1 + vec2(uTime * 0.2, 0.0)) - 0.5) : (noise(p * 0.7) - 0.5) * 0.16 + (noise(p * 2.6) - 0.5) * 0.07); else info.g = info.b; }
  }
  bool surface = laid == 19 || (laid >= 1 && laid <= 9);
  float brink = clamp(fwidth(info.g) * 0.75, 0.0005, 0.2); vec4 river = vec4(0.0);       // the edge of the water is as soft as a dot is wide, not a staircase
  if (uWetMode != 0 && surface && info.g > 0.5 - brink) {
    bool stream = uWetMode == 3 && uStyle > 0.5 && out_ < -12.0;       // where the land has a relief the sea is drawn apart, and a river lies on the ground of its own bed
    if ((stream || uWetMode == 2) && uStyle > 0.5 && out_ < -12.0) {   // a river: across it, 2 m on, a direction that does not jump from pixel to pixel
      riverAcross = vec2(texture(uInfo, (p + vec2(2.0, 0.0) - uBox.xy) * uBox.zw).b, texture(uInfo, (p + vec2(0.0, 2.0) - uBox.xy) * uBox.zw).b) - info.b;
    }
    if (stream || uWetMode == 2) {
      river = vec4(finish(water(vWorld, uStyle > 0.5 ? clamp(info.g, 0.0, 1.0) : offShore(info.b, uBox, p), sunShadow(vWorld, vec3(0.0, 1.0, 0.0))), vWorld), smoothstep(0.5 - brink, 0.5 + brink, info.g));
      if (river.a > 0.995) { outColor = vec4(river.rgb, 1.0); return; }
    }
  }
  vec3 albedo;
  float mirror = 0.0, crop = 0.0;                    // crop: how much of this is a rice field
  float puddle = 0.0;                                 // the story: how much of this is a puddle in the street
  int kind = laid;
  float kerb_ = -4.0, trail = -4.0, sandy = 0.0, worn = 0.0;       // the story: metres to the edge of the nearest carriageway and footpath, positive on them (roads.js)
  float black = OPEN_BEACH ? 1.0 - smoothstep(0.4, 0.9, uSand.g) : 0.0;         // a beach of black sand: no pale grains, and a path over it is only trodden sand
  vec3 dust = vec3(0.0), swept = vec3(0.0);
  bool rim = false;                                   // where sand meets grass
  if (uStyle > 0.5) {
    vec2 f_ = (p - uFieldBox.xy) * uFieldBox.zw;
    bool strip = laid >= 10 && laid <= 17;
    if (uStreets > 0.5 && all(equal(f_, clamp(f_, 0.002, 0.998)))) {
      vec4 F = texture(uField, f_);
      kerb_ = F.b * 8.0 - 4.0; trail = F.a * 8.0 - 4.0; sandy = smoothstep(0.7, 0.95, F.r); worn = F.r > 0.43 && sandy < 1.0 ? smoothstep(0.50, 0.66, F.r + (noise(p * 1.7) - 0.5) * 0.12) * (1.0 - sandy) : 0.0;
      if (F.r > 0.24 && F.r < 0.99 && max(kerb_, trail) < -0.3 && (laid <= 9 || laid == 19)) {      // the map goes from one to the other within a step: tongues of sand and tufts, not a band of bare earth
        vec2 e = vec2(2.2, 0.0);
        rim = max(max(texture(uField, f_ + e.xy * uFieldBox.zw).r, texture(uField, f_ - e.xy * uFieldBox.zw).r), max(texture(uField, f_ + e.yx * uFieldBox.zw).r, texture(uField, f_ - e.yx * uFieldBox.zw).r)) > 0.985;
        if (rim) { sandy = step(0.58, F.r + (noise(p * 0.8) - 0.5) * 0.42 + (noise(p * 5.1) - 0.5) * 0.40 * (1.0 - far)); worn = 0.0; }
      }
    } else if (strip) { float in_ = WIDE[laid - 10] - abs(vUV.x); if (laid == 10) trail = in_; else kerb_ = in_; }
    if (abs(max(kerb_, trail)) < 1.2) {              // the edge itself: ragged, and earth or sand on both sides of it
      float grain = noise(p * 5.3), ragged = ((noise(p * 1.3) - 0.5) * 0.34 + (grain - 0.5) * 0.16) * (1.0 - far);
      if (uStreets > 0.5) {                          // what lies beyond the edge, three metres off: the beach comes up to a street that runs along it
        vec2 e = vec2(1.5, 0.0);
        vec2 up = vec2(texture(uField, f_ + e.xy * uFieldBox.zw).b - texture(uField, f_ - e.xy * uFieldBox.zw).b, texture(uField, f_ + e.yx * uFieldBox.zw).b - texture(uField, f_ - e.yx * uFieldBox.zw).b);
        sandy = max(sandy, smoothstep(0.7, 0.95, texture(uField, f_ - up / max(length(up), 0.001) * 3.0 * uFieldBox.zw).r));
      }
      kerb_ += ragged; trail += ragged * 1.3;
      dust = mix(vec3(0.47, 0.40, 0.30), vec3(0.57, 0.50, 0.41), sandy) * (0.86 + 0.28 * grain) * (1.0 + 0.30 * (noise(p * 24.0) - 0.5) * (1.0 - far));
      dust = mix(dust, vec3(0.63, 0.57, 0.475) * uSand * (0.88 + 0.24 * grain), black * sandy);
    }
    // what the ground is here goes by that map, not by which strip was drawn: streets meet as one surface
    if (laid < 18 && laid != 8 || laid == 19) kind = kerb_ > 0.0 ? (laid >= 11 && laid <= 17 ? laid : 12) : trail > 0.0 ? 10 : laid == 0 || strip || (uReef.x != 0.0 || !own) && laid == 19 ? (sandy > 0.5 ? 9 : laid == 19 ? 19 : 0) : laid;
    if (rim && kerb_ <= 0.0 && trail <= 0.0) kind = sandy > 0.5 ? 9 : laid == 9 ? 19 : laid;
    if (uReef.x == 0.0 && (kind == 0 || kind == 19) && out_ > -3.0 && vWorld.y < 2.5) kind = 9;          // between the beach as it was mapped and the water there is sand, not a strip of grass
  }

  if (kind == 19) {                                 // open ground
    albedo = uLand * (0.90 + 0.12 * fine + 0.14 * (noise(p * 0.02) - 0.5));
    if (uCity == 4) albedo = mix(albedo, vec3(0.42, 0.55, 0.24), smoothstep(0.28, 0.66, broad) * 0.85);
    else albedo *= 0.94 + 0.14 * noise(p * 0.09 + 17.0);
    if (uCity != 4) {                                // the city goes on past the mapped square
      albedo = mix(albedo, sprawl(p, wp.x + wp.y), smoothstep(15.0, 45.0, beyondCity(p)));
    }
    float open = (1.0 - smoothstep(0.0, 0.09, info.r)) * (1.0 - smoothstep(0.0, 0.3, info.b));
    float beside = uStyle > 0.5 && max(kerb_, trail) > -3.8 ? smoothstep(-3.4, -2.7, max(kerb_, trail) + (noise(p * 0.8) - 0.5) * 0.7) : 0.0;       // the story: grass, not a crop, along a street (field.js)
    if ((own ? uFields == 1 : paddy) && open > 0.0) {                // rice paddies where nothing is built
      crop = open;
      vec2 q = mat2(0.94, -0.34, 0.34, 0.94) * p;
      q += (vec2(noise(p * 0.021), noise(p * 0.021 + 37.0)) - 0.5) * 30.0;       // banks follow the land
      vec2 size = vec2(24.0, 14.0);
      q.x += hash21(vec2(floor(q.y / size.y), 5.0)) * size.x;                     // and never line up
      vec2 cell = floor(q / size);
      float pick = hash21(cell * 1.7);
      vec3 rice = pick < 0.34 ? vec3(0.29, 0.50, 0.15) : pick < 0.62 ? vec3(0.44, 0.60, 0.20) : pick < 0.82 ? vec3(0.66, 0.59, 0.27) : vec3(0.27, 0.43, 0.42);
      if (uStyle > 0.5) rice = pick >= 0.82 ? vec3(0.27, 0.24, 0.17) : riceColour(pick) * mix(0.62, 1.0, smoothstep(10.0, 60.0, length(vWorld - uEye)));     // mud and shade under the blades
      rice *= 0.88 + 0.24 * noise(p * 0.11 + pick * 40.0);
      float row = band(q.y / 1.1, 0.0, 0.45, fwidth(q.y) / 1.1);
      rice *= 0.9 + (0.16 - 0.10 * uPaint) * row + 0.12 * (noise(q * 0.3) - 0.5);
      float dike = max(band(q.x / size.x, 0.0, 0.035, fwidth(q.x) / size.x), band(q.y / size.y, 0.0, 0.05, fwidth(q.y) / size.y));
      float lip = 0.0, wall_ = 0.0;                   // the story: on a slope rice stands in steps along it, each held up by a bank of its own
      if (uStyle > 0.5 && climb > 0.004) { float wide_ = min(climb * 1.05, 0.26); lip = band(storey, 0.0, wide_, storeyWide); wall_ = band(storey, 1.0 - wide_ * 0.8, 1.0, storeyWide); dike = max(dike, lip); }
      float close_ = (1.0 - clamp(max(wp.x, wp.y) * 2.2 - 0.2, 0.0, 1.0)) * (1.0 - uPaint);    // painted: blades, not a grid of clumps
      vec2 spot_ = q / vec2(0.34, 0.8), tuft = fract(spot_) - 0.5;
      float clump = close_ <= 0.0 ? 0.0 : 1.0 - smoothstep(0.2, 0.55, length(tuft * vec2(1.0, 0.7) + 0.35 * vec2(hash21(floor(spot_)) - 0.5, hash21(floor(spot_) + 7.0) - 0.5)));
      vec3 between = pick >= 0.82 ? vec3(0.34, 0.47, 0.40) : rice * 0.80;          // flooded, or bare earth
      vec3 planted = pick >= 0.82 ? vec3(0.40, 0.58, 0.28) : min(rice * 1.18, vec3(1.0));
      rice = mix(rice, mix(between, planted, clump), close_);
      if (dike > 0.0) {
        float mossy = smoothstep(0.35, 0.65, noise(p * 0.8));
        rice = mix(rice, uStyle > 0.5 ? mix(vec3(0.40, 0.33, 0.22), vec3(0.34, 0.40, 0.17), mossy) : mix(vec3(0.54, 0.45, 0.29), vec3(0.36, 0.50, 0.20), mossy), dike);
      }
      if (uStyle > 0.5 && pick < 0.82) rice += (rice - vec3(0.25, 0.20, 0.13)) * 0.6 * smoothstep(20.0, 110.0, length(vWorld - uEye)) * (1.0 - dike);       // from afar one sees the leaves in the sun, not the mud between them
      if (wall_ > 0.0) { rice = mix(rice, vec3(0.25, 0.20, 0.13) * (0.8 + 0.4 * noise(p * 2.7)), wall_ * 0.85); dike = max(dike, wall_); }
      float trod = uStyle > 0.5 ? texture(uField, (p - uFieldBox.xy) * uFieldBox.zw).r : 0.0;      // worn bare by feet (field.js)
      trod = trod > 0.22 ? smoothstep(0.4, 0.85, trod + (noise(p * 1.9) - 0.5) * 0.35) : 0.0;
      if (trod > 0.0) rice = mix(rice, vec3(0.44, 0.36, 0.24) * (0.85 + 0.3 * noise(p * 3.1)), trod * 0.9);
      if (beside > 0.0) rice = mix(rice, mix(vec3(0.47, 0.45, 0.24), vec3(0.36, 0.47, 0.19), smoothstep(0.3, 0.6, noise(p * 0.5))) * (0.85 + 0.3 * noise(p * 2.3)), beside);
      albedo = mix(albedo, rice, open);
      crop *= 1.0 - beside;
      if (pick >= 0.82) mirror = (uStyle > 0.5 ? 0.62 : 0.5) * open * (1.0 - dike) * (1.0 - clump * close_) * (1.0 - trod) * (1.0 - beside);
    } else if (uFields == 2) {                       // limestone and scrub on the Bukit
      if (uStyle > 0.5) {                            // the story: straw most of the year, low green where some earth has gathered, the stone itself wherever it comes through
        float n1 = noise(p * 0.21 + 5.0), n2 = noise(p * 0.085 + 41.0), small_ = noise(p * 0.83 + 3.0);
        float low_ = smoothstep(0.44, 0.74, broad * 0.45 + n1 * 0.33 + small_ * 0.22), bare = smoothstep(0.57, 0.70, n2 * 0.42 + noise(p * 0.34 + 5.0) * 0.36 + small_ * 0.22);
        albedo = mix(mix(vec3(0.700, 0.640, 0.485), vec3(0.625, 0.570, 0.415), smoothstep(0.3, 0.7, 1.0 - n1 * 0.6 - n2 * 0.4)), vec3(0.450, 0.440, 0.290), mix(low_, 0.35, far) * 0.72);
        albedo = mix(albedo, vec3(0.735, 0.700, 0.605) * (0.86 + 0.22 * fine), mix(bare, 0.16, far) * 0.85);
        albedo *= 0.90 + 0.18 * small_;
        if (wooded > 0.0) albedo = mix(albedo, mix(vec3(0.475, 0.395, 0.265), vec3(0.375, 0.400, 0.225), smoothstep(0.36, 0.62, n1 * 0.6 + small_ * 0.4)) * (0.84 + 0.30 * fine), wooded * 0.8);
      } else {
        float bush = smoothstep(0.52, 0.66, noise(p * 0.11) * 0.6 + noise(p * 0.37) * 0.4);
        albedo = mix(vec3(0.74, 0.66, 0.46), vec3(0.34, 0.44, 0.20), mix(bush, 0.42, far));
      }
    }
    if (uCity == 4 && open < 0.5) {                  // yards between the houses: stone, earth, garden
      float built = 1.0 - open * 2.0;
      float paved = smoothstep(0.52, 0.58, noise(p * 0.085 + 31.0)) * built;
      float stones = paved > 0.0 ? smoothstep(0.42, 0.58, noise(p * 2.7)) * (1.0 - clamp(max(wp.x, wp.y) * 2.0 - 0.3, 0.0, 1.0)) : 0.0;
      albedo = mix(albedo, vec3(0.69, 0.63, 0.52) * (0.9 + 0.14 * fine + 0.14 * (stones - 0.5)), paved);
      float earth = smoothstep(0.60, 0.72, noise(p * 0.16 + 57.0)) * built * (1.0 - paved);
      albedo = mix(albedo, vec3(0.66, 0.51, 0.35) * (0.88 + 0.2 * fine), earth);
      vec2 petal = fract(p * 3.0) - 0.5;
      float bloom = step(0.975, hash21(floor(p * 3.0))) * (1.0 - smoothstep(0.12, 0.2, length(petal)))
                  * (1.0 - clamp(max(wp.x, wp.y) * 4.0, 0.0, 1.0)) * (1.0 - paved) * (1.0 - uStyle);
      albedo = mix(albedo, hash21(floor(p * 3.0) + 3.0) > 0.5 ? vec3(0.95, 0.90, 0.80) : vec3(0.88, 0.30, 0.50), bloom * built);
    }
  } else if (kind == 0 && uCity == 4) {             // no pavements here: grass, earth and stones
    float tuft = noise(p * 1.7) * 0.6 + noise(p * 5.0) * 0.4;
    albedo = mix(vec3(0.62, 0.50, 0.34), vec3(0.34, 0.50, 0.18), smoothstep(0.34, 0.6, noise(p * 0.33) * 0.7 + tuft * 0.3));
    albedo *= 0.86 + 0.28 * tuft;
    albedo = mix(albedo, vec3(0.70, 0.66, 0.57), step(0.93, hash21(floor(p * 2.4))) * (1.0 - clamp(wp.x * 3.0, 0.0, 1.0)) * (1.0 - uStyle));
  } else if (kind == 0) {                           // pavement with paving joints and optional cobbles
    float cobble = uLookAtmo.w * (1.0 - far);
    albedo = vec3(0.68, 0.66, 0.62) * (0.95 + 0.08 * fine);
    float grid = max(band(p.x / 1.6, 0.0, 0.08, wp.x / 1.6), band(p.y / 1.6, 0.0, 0.08, wp.y / 1.6));
    float stone = max(band(p.x / 0.24 + floor(p.y / 0.16) * 0.5, 0.0, 0.16, wp.x / 0.24), band(p.y / 0.16, 0.0, 0.18, wp.y / 0.16));
    albedo *= 1.0 - mix(0.07 * grid, 0.15 * stone, cobble);
    float kerb = band(vUV.y / 1.8, 0.0, 0.07, wuv.y / 1.8);
    albedo *= 1.0 - 0.10 * uLookStreet.x * kerb * (1.0 - far);
  } else if (kind == 1) {
    albedo = mix(vec3(0.38, 0.55, 0.26), vec3(0.50, 0.63, 0.32), broad) * (0.9 + 0.2 * fine);
    albedo *= mix(0.95 + 0.1 * band((p.x + p.y) / 6.0, 0.0, 0.5, (wp.x + wp.y) / 6.0), 1.0, uPaint);       // mown stripes
  }
  else if (kind == 2) albedo = vec3(0.23, 0.38, 0.20) * (0.85 + 0.3 * fine);
  else if (kind == 3) albedo = mix(vec3(0.46, 0.50, 0.30), vec3(0.58, 0.56, 0.38), broad) * (0.9 + 0.2 * fine);
  else if (kind == 4) albedo = vec3(0.58, 0.67, 0.34) * (0.92 + 0.16 * fine);
  else if (kind == 5) {
    float rows = band(p.x / 5.0, 0.0, 0.5, wp.x / 5.0);
    if (uStyle > 0.5) {                              // the story: fields left to grass between two harvests, the old banks still showing
      float pick, dike; paddyAt(p, pick, dike);
      albedo = mix(vec3(0.49, 0.56, 0.27), vec3(0.54, 0.57, 0.30), smoothstep(0.2, 0.8, broad)) * (0.94 + 0.08 * pick) * (0.93 + 0.14 * fine);
      albedo = mix(albedo, vec3(0.40, 0.42, 0.20), dike * 0.45);
    } else if (uCity == 4) {                         // rice terraces
      float dike = max(band(p.x / 23.0, 0.0, 0.04, wp.x / 23.0), band(p.y / 17.0, 0.0, 0.05, wp.y / 17.0));
      albedo = mix(mix(vec3(0.47, 0.66, 0.22), vec3(0.60, 0.74, 0.30), noise(floor(p / vec2(23.0, 17.0)) * 7.3)), vec3(0.50, 0.42, 0.28), dike);
    } else albedo = mix(vec3(0.66, 0.60, 0.40), vec3(0.73, 0.68, 0.46), rows);
  } else if (kind == 6 || kind == 7) albedo = vec3(0.45, 0.56, 0.30) * (0.85 + 0.3 * fine);
  else if (kind == 8) {
    outColor = vec4(finish(water(vWorld, 0.8, sunShadow(vWorld, vec3(0.0, 1.0, 0.0))), vWorld), 1.0);
    return;
  }
  else if (kind == 9) albedo = vec3(0.93, 0.85, 0.64) * (0.94 + 0.1 * fine) * (0.96 + 0.08 * noise(p * 0.2));
  else if (kind == 10) albedo = uCity == 4 ? vec3(0.80, 0.70, 0.52) : vec3(0.74, 0.71, 0.65);
  else if (kind == 18) {
    albedo = vec3(0.73, 0.69, 0.62) * (0.95 + 0.08 * fine);
    albedo *= 1.0 - 0.10 * max(band(p.x / 2.2, 0.0, 0.07, wp.x / 2.2), band(p.y / 2.2, 0.0, 0.07, wp.y / 2.2));
  } else if (kind == 20) {                          // the bars of a zebra crossing
    albedo = vec3(0.90, 0.89, 0.85) * (0.9 + 0.12 * noise(p * 2.0));
  } else if (kind == 22) {                          // the asphalt of a car park: paler where cars turn, a drop of oil in many a bay
    albedo = vec3(0.315, 0.31, 0.305) * (0.93 + 0.09 * fine + 0.16 * (noise(p * 0.09) - 0.5));
    albedo *= 1.0 - 0.34 * smoothstep(0.70, 0.80, noise(p * 0.62 + 17.0)) * (1.0 - far);
    albedo = mix(albedo, albedo * 1.16, smoothstep(0.55, 0.75, noise(p * 0.21 + 5.0)));
  } else if (kind == 23) {                          // packed earth and small stones, darker where wheels turn
    albedo = mix(vec3(0.60, 0.50, 0.37), vec3(0.50, 0.41, 0.30), smoothstep(0.35, 0.7, noise(p * 0.16) * 0.7 + noise(p * 0.7) * 0.3)) * (0.90 + 0.18 * fine);
    float stone_ = noise(p * 13.0) * 0.65 + noise(p * 29.0 + 3.0) * 0.35;
    albedo = mix(albedo, vec3(0.66, 0.62, 0.55) * (0.84 + 0.3 * noise(p * 4.0)), smoothstep(0.60, 0.72, stone_) * 0.38 * (1.0 - clamp(wp.x * 12.0, 0.0, 1.0)));
    albedo *= 1.0 - 0.10 * (1.0 - smoothstep(0.24, 0.34, stone_)) * (1.0 - clamp(wp.x * 12.0, 0.0, 1.0));
  } else if (kind == 21) {                          // timber piers
    albedo = vec3(0.55, 0.44, 0.31) * (1.0 - 0.3 * band(p.x / 0.4, 0.0, 0.12, wp.x / 0.4)) * (0.9 + 0.2 * fine);
  } else {                                           // carriageway: 11 service .. 17 motorway
    albedo = vec3(0.27, 0.28, 0.31) * (0.955 + 0.07 * fine);
    if (uStyle > 0.5) {                              // the story: grey asphalt, paler where wheels run, mended in squared cuts, crumbling into the earth beside it
      albedo = vec3(0.335, 0.325, 0.315) * (0.94 + 0.08 * fine + 0.14 * (noise(p * 0.07) - 0.5));
      albedo *= 1.0 + 0.07 * smoothstep(0.5, 1.1, kerb_) * (1.0 - smoothstep(1.5, 2.3, kerb_));
      if (laid >= 11 && laid <= 17) {
        vec2 c_ = vec2(vUV.x / 1.9 + 0.5, vUV.y / 7.0), cell = floor(c_), u_ = (fract(c_) - 0.5) * vec2(1.9, 7.0);
        if (hash21(cell + 3.0) > 0.955) {
          vec2 e_ = abs(u_) - vec2(0.35 + 0.4 * hash21(cell + 11.0), 0.5 + 2.2 * hash21(cell + 19.0));
          float cut = max(e_.x, e_.y) + (noise(p * 6.0) - 0.5) * 0.05, w_ = max(wp.x, wp.y);
          albedo *= 1.0 - (0.16 * (1.0 - smoothstep(-w_, 0.02 + w_, cut)) + 0.16 * (1.0 - smoothstep(0.02, 0.05 + w_, abs(cut)))) * (1.0 - far);
        }
      }
    } else if (uCity == 4 && kind <= 12) {                 // worn asphalt, patched, dust at the edges
      albedo = vec3(0.36, 0.34, 0.33) * (0.9 + 0.2 * fine);
      albedo = mix(albedo, vec3(0.27, 0.26, 0.26), smoothstep(0.62, 0.68, noise(p * 0.22 + 9.0)));
      albedo = mix(albedo, vec3(0.64, 0.52, 0.36), smoothstep(0.55, 1.0, abs(vUV.x) / HALF[kind - 10] + (noise(p * 1.3) - 0.5) * 0.5) * 0.85);
    }
    float half_ = HALF[kind - 10];
    float across = abs(vUV.x);
    albedo *= 1.0 - 0.07 * (1.0 - smoothstep(0.2, 0.8, abs(across - half_ * 0.5))) * step(13.0, float(kind));   // tyre tracks
    float dash = band(vUV.y / 7.0, 0.0, 0.45, wuv.y / 7.0);
    float centre = (1.0 - smoothstep(0.10, 0.10 + wuv.x, across)) * step(13.0, float(kind)) * dash * (uStyle > 0.5 ? step(1.8, kerb_) * (0.45 + 0.5 * smoothstep(0.32, 0.6, noise(p * 2.3))) : 1.0);
    float edge = (1.0 - smoothstep(0.08, 0.08 + wuv.x, abs(across - half_ + 0.45))) * step(14.0, float(kind));
    float markFade = 1.0 - clamp(wuv.x * 2.0 - 0.3, 0.0, 1.0);
    vec3 paint = uCity == 3 && kind >= 14 && across > half_ - 1.0 ? vec3(0.93, 0.76, 0.16) : vec3(0.88, 0.87, 0.80);
    albedo = mix(albedo, paint, max(centre, edge) * markFade);
    float wetPatch = uLookFacade.y * smoothstep(0.56, 0.76, noise(p * 0.12 + 4.0)) * (1.0 - far);
    mirror = max(mirror, wetPatch * 0.52);
    albedo *= 1.0 - wetPatch * 0.28;
    if (uLookStreet.z > 0.1 && wetPatch > 0.05) {
      float neonPick = hash21(floor(p * 0.35));
      vec3 neon = neonPick < 0.33 ? vec3(0.95, 0.18, 0.36) : neonPick < 0.66 ? vec3(0.10, 0.72, 0.98) : vec3(1.0, 0.72, 0.12);
      float streak = smoothstep(0.45, 0.85, sin(p.x * 0.7 + uTime * 0.8) * 0.5 + 0.5);
      albedo = mix(albedo, neon, wetPatch * uLookStreet.z * 0.38 * streak);
      mirror = max(mirror, wetPatch * 0.68);
    }
  }

  if (uPaint > 0.5 && kind != 20 && kind != 21) {  // the painted pictures, and what lies about on them
    mat2 askew = mat2(0.8, 0.6, -0.6, 0.8);           // turned, so no blade or leaf lines up with the streets
    vec2 a = askew * p, ax = askew * dx, ay = askew * dy;
    float closeUp = 1.0 - smoothstep(30.0, 90.0, length(vWorld - uEye));
    bool road = kind >= 11 && kind <= 17;
    bool soil = (uCity == 4 && (kind == 19 || kind == 0)) || (kind >= 1 && kind <= 7);
    float green = max(smoothstep(0.01, 0.09, albedo.g - max(albedo.r, albedo.b)), crop);
    if (road) {
      vec2 s = textureGrad(uSurf, vec3(p / 3.6, 3.0), dx / 3.6, dy / 3.6).rg;
      albedo *= (1.0 + (s.r - 0.5) * mix(0.8, 0.42, uStyle)) * (1.0 - mix(0.10, 0.05, uStyle) * s.g);          // grit, cracks and mended patches
    } else if (kind == 9) {
      vec2 s = textureGrad(uSurf, vec3(p / 3.0, 2.0), dx / 3.0, dy / 3.0).rg;
      if (uStyle > 0.5) {                                // Canggu's sand is grey-brown, from the volcano: ripples, prints, and wet where the swell has been
        vec2 u = textureGrad(uSurf, vec3(a / 11.0, 2.0), ax / 11.0, ay / 11.0).rg;
        float lagoon_ = step(0.001, uReef.x);            // behind a reef the water hardly moves: a narrow wet edge
        albedo = mix(vec3(0.62, 0.55, 0.45), vec3(0.51, 0.455, 0.38), smoothstep(0.3, 0.7, noise(p * 0.07) * 0.7 + noise(p * 0.4) * 0.3)) * uSand * (1.0 + (s.r - 0.5) * 0.75 + (u.r - 0.5) * 0.55);
        albedo = mix(albedo, mix(vec3(0.80, 0.76, 0.68), albedo * 1.55, black), s.g * 0.45);
        float wet = smoothstep(mix(0.10, 0.27, lagoon_), mix(0.36, 0.46, lagoon_), info.b) * step(-19.0, out_);
#ifndef NO_BEACH
        if (OPEN_BEACH) { if (out_ > -10.0) swept = swash(p, -out_); wet = max(smoothstep(-8.5, -3.0, out_ + (noise(p * 0.21) - 0.5) * 3.0) * 0.85, swept.z); }
#endif
        float dry = 1.0 - smoothstep(0.04, 0.16, info.b), trod = black * smoothstep(-17.0, -19.5, out_);
        if (black > 0.0) {                              // wind and sea sort volcanic sand: pale grains drift over the heavy dark ones, and lie in streaks along the ripples
          float drift = smoothstep(0.40, 0.74, noise(p * 0.13 + 7.0) * 0.58 + noise(p * 0.5 + 1.7) * 0.28 + noise(p * 2.3) * 0.14);
          albedo = mix(albedo, vec3(0.44, 0.40, 0.35) * (0.82 + 0.36 * s.r), drift * 0.44 * black * (1.0 - wet));
          float ph = dot(p, vec2(0.8, 0.6)) / 0.12 + noise(p * 0.9) * 3.4 + noise(p * 2.6) * 1.3;
          albedo *= 1.0 + 0.15 * black * dry * (1.0 - 0.85 * trod) * sin(ph * 6.2832 + 0.9) * smoothstep(0.36, 0.66, noise(p * 0.21 + 3.0)) * closeUp * (1.0 - far) * (1.0 - smoothstep(0.008, 0.022, max(wp.x, wp.y)));
        }
        if (closeUp > 0.0 && far < 0.9) {               // the relief, lit by the sun across its slopes
          float fine = max(wp.x, wp.y), pr;
          float h0 = beachRelief(p, dry, trod, fine, pr);
          // its slope from how it changes between neighbouring pixels: one evaluation, not three
          mat2 J = mat2(dx, dy);
          vec2 g = abs(determinant(J)) > 1e-12 ? inverse(transpose(J)) * vec2(dFdx(h0), dFdy(h0)) : vec2(0.0);
          vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
          float lit = clamp(dot(n, uSunDir) / max(uSunDir.y, 0.25), 0.6, 1.4);
          albedo *= mix(1.0, lit, closeUp * (1.0 - far));
          albedo *= 1.0 - pr * closeUp * mix(0.05, 0.16, wet);               // a print in wet sand is darker, it holds water
          mirror = max(mirror, pr * wet * 0.3 * closeUp);
        }
        // the high-water line: dried weed, bits of wood and husk; and shells, broken white, all over the dry sand
        float line_ = smoothstep(0.03, 0.06, info.b) * (1.0 - smoothstep(0.08, 0.12, info.b)) * step(-19.0, out_);
        float weed = smoothstep(0.6, 0.72, noise(p * 1.6)) * smoothstep(0.5, 0.78, noise(p * vec2(9.0, 26.0)) * 0.6 + noise(p * 31.0) * 0.4) * line_;   // tangled strands in clumps, not stains
        albedo = mix(albedo, mix(vec3(0.24, 0.19, 0.12), vec3(0.42, 0.33, 0.20), noise(p * 14.0)), weed * 0.7 * (1.0 - far));
        vec2 sc = floor(p / 0.09);
        float shell = (1.0 - 0.7 * black) * step(0.995 - line_ * 0.03, hash21(sc + 61.0)) * (1.0 - smoothstep(0.3, 0.9, length(fract(p / 0.09) - 0.5) * 2.0)) * closeUp * (1.0 - far);
        albedo = mix(albedo, vec3(0.86, 0.82, 0.74), shell * 0.6);
        albedo *= mix(vec3(1.0), mix(vec3(0.50, 0.51, 0.54), vec3(0.64, 0.65, 0.67), lagoon_), wet);
        mirror = max(mirror, mix(0.62, 0.34, lagoon_) * smoothstep(mix(0.26, 0.38, lagoon_), mix(0.44, 0.50, lagoon_), info.b) * step(-19.0, out_));
        if (OPEN_BEACH) mirror = max(mirror * step(5.0, -out_ + 5.0 * swept.z), 0.34 * smoothstep(0.55, 1.0, wet) * (1.0 - swept.x));
      } else albedo = mix(albedo * (1.0 + (s.r - 0.5) * 0.6), vec3(0.98, 0.95, 0.86), s.g * 0.6);
    } else if (kind == 10 || kind == 18) {
      vec2 s = textureGrad(uSurf, vec3(p / 2.4, 5.0), dx / 2.4, dy / 2.4).rg;
      albedo = mix(albedo * (1.0 + (s.r - 0.5) * 0.85), vec3(0.30, 0.38, 0.17), s.g * 0.6);
    } else if (soil) {
      vec2 g = textureGrad(uSurf, vec3(a / 2.6, 0.0), ax / 2.6, ay / 2.6).rg;
      vec2 e = green < 1.0 ? textureGrad(uSurf, vec3(p / 3.2, 1.0), dx / 3.2, dy / 3.2).rg : vec2(0.5, 0.0);
      vec3 leafy = mix(albedo * (1.0 + (g.r - 0.5) * 0.9), albedo * vec3(1.22, 1.03, 0.72), g.g * 0.4);
      vec3 bare = mix(albedo * (1.0 + (e.r - 0.5) * 0.75), mix(vec3(0.48, 0.35, 0.19), vec3(0.36, 0.29, 0.19), uStyle), e.g * mix(0.55, 0.35, uStyle));
      albedo = mix(bare, leafy, green);
    } else {
      vec2 s = textureGrad(uSurf, vec3(p / 3.0, 4.0), dx / 3.0, dy / 3.0).rg;
      albedo *= 1.0 + (s.r - 0.5) * 0.6 - 0.12 * s.g;
    }
    vec2 wide = textureGrad(uSurf, vec3(a / 19.0, 4.0), ax / 19.0, ay / 19.0).rg;    // large stains, which hide the repeat
    albedo *= 1.0 + (wide.r - 0.5) * (road && uStyle > 0.5 ? 0.18 : 0.5);
    if (road && uStyle > 0.5 && max(wp.x, wp.y) < 0.12) {
      ivec2 c = ivec2(floor(p / CELL)); float v = chanceOf(c, 1);
      if (v < SHARE) {
        bool mended = v < SHARE * 0.45; float own = chanceOf(c, 2), r = mended ? 0.45 + 0.5 * own : 0.16 + 0.24 * own; vec2 q = (p - (vec2(c) + 0.2 + 0.6 * vec2(chanceOf(c, 3), chanceOf(c, 4))) * CELL) / r;
        if (dot(q, q) < 4.0) {
          float px = max(wp.x, wp.y) / r, rag = (noise(p * 7.0) - 0.5) * 0.5 + (noise(p * 23.0) - 0.5) * 0.22;
          if (mended) {                                  // newer asphalt, laid square, its seam run with tar
            float ang = own * 3.1, d = max(abs(q.x * cos(ang) + q.y * sin(ang)), abs(q.y * cos(ang) - q.x * sin(ang)) * 1.35) + rag * 0.1, in_ = 1.0 - smoothstep(0.92 - px, 0.92 + px, d);
            albedo = mix(albedo, vec3(0.185, 0.18, 0.18) * (0.9 + 0.3 * noise(p * 60.0)), in_ * 0.75); albedo *= 1.0 - 0.55 * (1.0 - smoothstep(0.02, 0.05 + px, abs(d - 0.93)));
          } else {                                       // broken away down to the gravel: a sharp edge, its wall dark on the side of the sun, stones and dust within, cracks round it
            float d = length(q) + rag, in_ = 1.0 - smoothstep(0.86 - px, 0.86 + px, d), side = dot(q / max(length(q), 1e-3), normalize(uSunDir.xz + 1e-4)), wall_ = smoothstep(0.42, 0.86, d) * in_;
            vec3 gravel = mix(vec3(0.36, 0.31, 0.25), vec3(0.62, 0.57, 0.49), smoothstep(0.45, 0.75, noise(p * 46.0))) * (0.75 + 0.35 * noise(p * 17.0));
            albedo = mix(albedo, gravel * mix(1.0, side > 0.0 ? 0.36 : 1.18, wall_ * min(1.0, abs(side) * 1.6)), in_);
            float crack = (1.0 - smoothstep(0.02, 0.05 + px, abs(noise(p * 5.0 + 9.0) - 0.5))) * (1.0 - in_) * (1.0 - smoothstep(1.1, 1.9, d)); albedo *= 1.0 - 0.5 * crack - 0.16 * (1.0 - in_) * (1.0 - smoothstep(0.86, 1.25, d));
          }
        }
      }
    }
    if (road) {                                        // manhole covers
      vec2 cell = floor(p / 19.0);
      float r = length(p - (cell + 0.25 + 0.5 * vec2(hash21(cell), hash21(cell + 5.0))) * 19.0);
      if (hash21(cell + 11.0) > mix(0.45, 0.86, uStyle) && r < 0.6) {
        albedo = mix(albedo, vec3(0.25, 0.22, 0.20) * (0.85 + 0.3 * step(0.5, fract(r * 9.0))), 1.0 - smoothstep(0.37, 0.37 + wp.x, r));
        albedo *= 1.0 - 0.4 * (1.0 - smoothstep(0.015, 0.015 + wp.x, abs(r - 0.39)));
      }
    }
    if (road || kind == 10) {                         // puddles
      float wetted = noise(p * 0.27 + 41.0) * 0.8 + noise(p * 1.1) * 0.2;
      if (uStyle > 0.5) wetted -= 0.09 - 0.07 * smoothstep(0.1, 0.4, kerb_) * (1.0 - smoothstep(0.7, 1.7, kerb_));       // the dry season: water left only in the low edge of a street
      float pool = smoothstep(0.77, 0.80, wetted);
      albedo *= 1.0 - 0.14 * smoothstep(0.70, 0.80, wetted);          // a damp ring, then the water and its sky
      mirror = max(mirror, mix(0.9, 0.75, uStyle) * pool);
      puddle = pool;
    }
    if (!road && closeUp > 0.0 && info.a > 0.02) {     // fallen leaves and frangipani, thickest under the trees
      vec2 cell = floor(a / 0.22);
      if (hash21(cell + 3.0) < info.a * 0.24) {
        float turn = hash21(cell + 7.0) * 6.2832;
        vec2 q = a / 0.22 - cell - 0.5 - 0.3 * (vec2(hash21(cell), hash21(cell + 9.0)) - 0.5);
        q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q;
        vec3 colour = hash21(cell + 13.0) > 0.96 ? vec3(0.93, 0.89, 0.72) : mix(vec3(0.56, 0.45, 0.17), vec3(0.37, 0.25, 0.12), hash21(cell + 17.0));
        albedo = mix(albedo, colour, (1.0 - smoothstep(0.75, 1.05, length(q / vec2(0.36, 0.17)))) * closeUp * (1.0 - far) * 0.85);
      }
    }
    if ((road || kind == 0 || kind == 10) && closeUp > 0.0) {       // scraps of paper and wrappers
      vec2 cell = floor(p / 2.7);
      if (hash21(cell + 23.0) > mix(0.88, 0.975, uStyle)) {
        float turn = hash21(cell + 29.0) * 3.1416;
        vec2 q = p - (cell + 0.2 + 0.6 * vec2(hash21(cell + 31.0), hash21(cell + 37.0))) * 2.7;
        q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q;
        vec2 inside = 1.0 - smoothstep(vec2(0.1, 0.065) - wp, vec2(0.1, 0.065) + wp, abs(q));
        vec3 colour = hash21(cell + 41.0) > 0.8 ? vec3(0.68, 0.30, 0.26) : hash21(cell + 43.0) > 0.6 ? vec3(0.34, 0.47, 0.68) : mix(vec3(0.82, 0.80, 0.74), vec3(0.55, 0.50, 0.42), uStyle);
        albedo = mix(albedo, colour, inside.x * inside.y * closeUp);
      }
    }
    if (uStyle > 0.5) {                                // the story: greens as grass is, and wet earth along the river
      albedo *= mix(vec3(0.94, 0.95, 1.0), vec3(0.82, 0.72, 0.84), green);
      albedo = mix(albedo, vec3(dot(albedo, vec3(0.35, 0.55, 0.10))) * vec3(1.0, 1.02, 0.72), green * 0.3);        // a lawn by the sea is never that green
      if (out_ < -19.0 && info.b > 0.24) albedo = mix(albedo, vec3(0.27, 0.22, 0.15) * (0.8 + 0.4 * noise(p * 2.0)), smoothstep(0.24, 0.42, info.b) * 0.9 * (1.0 - smoothstep(-0.25, 0.1, max(kerb_, trail))));
      if (!road) albedo = mix(albedo, dust, smoothstep(-0.9, 0.0, kind >= 22 ? -4.0 : max(kerb_, kind == 10 || kind == 18 ? -4.0 : trail)));       // earth worn bare beside a street, the same on both sides of its edge
      if (!road && kind != 10 && kind != 18 && kind < 22 && worn > 0.0) albedo = mix(albedo, mix(vec3(0.47, 0.39, 0.285), vec3(0.39, 0.32, 0.23), noise(p * 0.9)) * (0.84 + 0.3 * noise(p * 5.3)), worn * 0.9);       // before a gate or a stall (disorder.js)
      if (kind == 10) albedo = mix(dust, mix(albedo * 0.86, vec3(0.63, 0.57, 0.475) * uSand * (0.84 + 0.32 * noise(p * 1.4)), black * sandy), smoothstep(0.0, 0.35, trail));
      if (road) albedo = mix(dust, albedo, smoothstep(0.0, 0.5, kerb_));
    }
  }

  vec3 N = dot(lie_, lie_) > 1e-8 ? normalize(lie_) : vec3(0.0, 1.0, 0.0);    // the slope of the hill; straight up on flat ground
  if (N.y < 0.0) N = -N;
  float steep = surface || laid == 0 ? smoothstep(0.45, 0.85, length(N.xz) / max(N.y, 0.05)) : 0.0;
  if (steep > 0.0) {                                  // too steep to hold soil: bare layered rock
    float strata = noise(vec2((p.x + p.y) * 0.05, vWorld.y * 0.45));
    vec3 rock = mix(vec3(0.66, 0.59, 0.47), vec3(0.36, 0.32, 0.25), strata);
    albedo = mix(albedo, rock * (0.82 + 0.3 * noise(vec2(p.x + p.y, vWorld.y) * 0.3)), steep);
  }
  float shade = sunShadow(vWorld, N);
  // contact shadows: less sky reaches the foot of walls and the shade of trees
  float ao = (1.0 - 0.46 * smoothstep(0.02, 0.55, info.r)) * (1.0 - 0.3 * smoothstep(0.03, 0.5, info.a));
  bool street = kind == 0 || (kind >= 10 && kind <= 17);                    // pavements and carriageways
  float near_ = 1.0 - smoothstep(25.0, 80.0, length(vWorld - uEye));
  float contact = uStyle > 0.5 ? (1.0 - 0.22 * near_ * (1.0 - smoothstep(0.0, 0.35, info.r)) * (1.0 - smoothstep(0.0, 0.25, info.a))) : 1.0;
  ao *= contact;
  vec3 ambient = mix(uHorizon, uZenith, 0.55) * (street ? 1.0 + uFill : 1.0);
  if (uStyle > 0.5) albedo *= 1.0 + (noise(vWorld.xz * 0.31) - 0.5) * 0.2;       // the story's ground, in broad patches
#ifdef NIGHT
  ambient *= mix(vec3(1.0), NIGHT_AMBIENT, uNight);
#endif
  float sunny = max(uSunDir.y, 0.0); if (uStyle > 0.5 && N.y < 0.9999) sunny = max(0.12 * sunny, sunny + (dot(N, uSunDir) - sunny) * 1.25);       // a slope that faces the sun is lighter, its other side darker: that is how one sees a hill
  vec3 col = lin(albedo) * (uSunColor * sunny * shade * 1.45 * mix(1.0, ao, 0.4) + ambient * 0.80 * ao);
#ifdef NIGHT
  vec3 shine;                                                               // the lamps drawn out on the road, mostly where it is wet
  vec3 V0 = normalize(uEye - vWorld);
  col += (lin(albedo) * 1.7 + 0.075) * lampground(vWorld, vec3(-V0.x, V0.y, -V0.z), shine) * uNight;      // even dark asphalt catches it
  col += (lin(albedo) + 0.012) * vec3(1.0, 0.50, 0.18) * smoothstep(0.08, 0.55, info.r) * 0.6 * uNight;    // what windows and doors spill
  if (mirror > 0.0 || (laid >= 10 && laid <= 17))
    col += shine * (0.08 + 0.9 * clamp(mirror * 1.4, 0.0, 1.0)) * uNight;
#else
  col += (lin(albedo) * 1.1 + 0.055) * lamplight(vWorld, vec3(0.0, 1.0, 0.0)) * uNight;      // even dark asphalt catches it
#endif
  if (mirror > 0.0) {
    vec3 V = normalize(uEye - vWorld), R = reflect(-V, N);
    if (uStyle > 0.5) {                                // still water: mud underfoot, the pale sky further off
      vec2 ripple = (vec2(noise(p * 2.3 + uTime * 0.4), noise(p * 2.3 - uTime * 0.35 + 9.0)) - 0.5) * 0.05;
      R = reflect(-V, normalize(vec3(ripple.x, 1.0, ripple.y)));
      vec3 sky = skyColor(vec3(R.x, abs(R.y), R.z));
      sky = mix(sky, vec3(dot(sky, vec3(0.3, 0.6, 0.1))), 0.3) * 0.85;
      if (uReef.x != 0.0 && kind == 9) sky = givenBack(normalize(vec3(R.x, abs(R.y) + 0.13, R.z)), 1.0 - smoothstep(0.22, 0.55, uSunDir.y));      // wet sand goes on from the lagoon
      sky = mix(sky, vec3(dot(sky, vec3(0.3, 0.6, 0.1))) * vec3(1.02, 1.0, 0.98), black * sandy * 0.6);          // over black sand it is silver, not blue
      if (puddle > 0.0) sky = skyline(vec3(R.x, abs(R.y), R.z), sky, 0.8) * mix(vec3(1.0), vec3(0.86, 0.80, 0.68), puddle);   // a puddle: what stands around it, and mud
      col = mix(col * mix(1.0, 0.62, mirror), sky, clamp(mirror * 1.6, 0.0, 1.0) * (0.10 + 0.90 * pow(1.0 - max(V.y, 0.0), 3.5)));
    } else
    col = mix(col, skyColor(R), mirror * (0.25 + 0.75 * pow(1.0 - max(V.y, 0.0), 3.0)));
  }
  if (OPEN_BEACH) {
    if (swept.x > 0.0) col = mix(col, openWater(vWorld, shade, 0.0, 0.0), swept.x);
    if (swept.y > 0.0) col = mix(col, foamLight(shade), min(swept.y, 0.92));
  }
  outColor = vec4(mix(finish(col, vWorld), river.rgb, river.a), 1.0);
}`;

const WATER_FS = COMMON + WATERLIB + WETLIB + `
in vec3 vWorld;
in vec2 vUV;
flat in int vKind;
out vec4 outColor;
uniform sampler2D uInfo;
uniform vec4 uBox;
void main() {
  vec4 info = texture(uInfo, (vWorld.xz - uBox.xy) * uBox.zw);
  if (wetAt(uInfo, uBox, vWorld.xz) < 0.35) discard;
  float shade = sunShadow(vWorld, vec3(0.0, 1.0, 0.0));
  outColor = vec4(finish(water(vWorld, offShore(info.b, uBox, vWorld.xz), shade), vWorld), 1.0);
}`;

const TREE_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aPart;
layout(location = 3) in vec4 aPlace;   // x, y, z, size
layout(location = 4) in vec3 aKind;    // rotation, type, tint
uniform mat4 uViewProj;
uniform vec3 uEye;
uniform float uTime;
uniform int uProps;
out vec3 vWorld;
out vec3 vNormal;
flat out int vPart;
flat out float vTint;
uniform vec4 uClear[8];   // x, z, radius: the story's places, kept free of trees and small decor; the fourth: only of grass, its palms are its own
uniform vec2 uGrown;      // metres: plants are whole up to the first and have shrunk to nothing at the second, where their square is left out
uniform vec3 uLodAt;      // x, z, radius: where the story's own trees (wild.js) stand in for these; 0 everywhere else
bool cleared(vec2 at) {
  for (int i = 0; i < 8; i++) if (uClear[i].z > 0.0 && uClear[i].w < 0.5 && distance(at, uClear[i].xy) < uClear[i].z) return true;
  return false;
}
void main() {
  if (((uProps == 0 || aPlace.y < 1.5) && cleared(aPlace.xz)) || ((uProps != 0 || aKind.y != 2.0) && distance(aPlace.xz, uLodAt.xy) < uLodAt.z)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float c = cos(aKind.x), s = sin(aKind.x);
  mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  vec3 p = turn * (aPos * (uProps == 0 ? vec3(aPlace.w * (1.0 - smoothstep(uGrown.x, uGrown.y, distance(aPlace.xz, uEye.xz)))) : vec3(aPlace.w, aKind.y, uProps == 2 && aKind.z >= 1.0 ? floor(aKind.z) * 0.05 : 1.0)));
  if (aPart > 0.5 && aPart < 10.0 && uProps == 0) p.xz += sin(uTime * 1.3 + aPlace.x * 0.2 + aPlace.z * 0.17) * 0.012 * p.y;   // a light breeze
  if (abs(aPart - 38.0) < 0.4) {
    float rise = fract(uTime * 0.22 + fract(aPlace.x * 0.13 + aPlace.z * 0.17));
    p.y += rise * 2.4;
    p.xz *= 0.8 + rise * 0.85;
    p.xz += vec2(sin(uTime * 1.6 + aPlace.x), cos(uTime * 1.4 + aPlace.z)) * 0.28 * rise;
  }
  vWorld = p + aPlace.xyz;
  vNormal = turn * aNormal;
  vPart = int(aPart + 0.5);
  if (uProps == 0 && vPart == 7 && aKind.y > 9.5) vPart = aKind.y > 10.5 ? -2 : -1;          // a banyan, a mango tree
  vTint = uProps == 2 ? fract(aKind.z) : aKind.z;           // small things of the island carry their depth ahead of the paint
  gl_Position = uViewProj * vec4(vWorld, 1.0);
}`;

const TREE_FS = COMMON + SURFLIB + `
const vec3 NEON[4] = vec3[4](vec3(0.16, 0.52, 1.0), vec3(0.62, 0.24, 1.0), vec3(0.18, 0.96, 0.50), vec3(1.0, 0.20, 0.38));          // part 43: the one its paint says; 44 to 47: blue, violet, green, red
in vec3 vWorld;
in vec3 vNormal;
flat in int vPart;
flat in float vTint;
out vec4 outColor;
void main() {
  vec3 N = dot(vNormal, vNormal) > 1e-4 ? normalize(vNormal) : vec3(0.0, 1.0, 0.0);
  if (!gl_FrontFacing) N = -N;
  float fine = 1.0 - clamp(fwidth(vWorld.x + vWorld.y + vWorld.z) * 2.5, 0.0, 1.0);   // leaves fade out with distance
  if (vPart == 1 && fine > 0.0) {
    vec3 p = vWorld * 2.3;
    float rim = abs(dot(N, normalize(uEye - vWorld)));
    vec2 q = vec2(p.x + p.y * 0.73, p.z - p.y * 0.51);
    if (noise(q) * 0.55 + noise(q * 3.3) * 0.45 < (0.66 - rim) * fine) discard;            // a ragged, leafy outline
    N = normalize(N + (vec3(noise(p.yz * 1.6), noise(p.zx * 1.6), noise(p.xy * 1.6)) - 0.5) * 1.5 * fine);
  }
  vec3 albedo = vec3(0.45, 0.33, 0.22);
  if (vPart == 0) albedo *= 1.0 - 0.45 * fine * noise(vec2((vWorld.x + vWorld.z) * 22.0, vWorld.y * 3.0));   // bark
  if (vPart == 2) albedo = vec3(0.50, 0.42, 0.12);                             // coconuts
  if (vPart == 9) albedo = mix(vec3(0.66, 0.62, 0.50), vec3(0.45, 0.43, 0.32),   // plane bark, in patches
                              step(0.55, noise(vec2((vWorld.x + vWorld.z) * 6.0, vWorld.y * 3.5))));
  if (vPart == 3) albedo = vTint > 0.45 ? vec3(0.98, 0.96, 0.86) : vec3(0.99, 0.74, 0.28);
  if (vPart == 4) albedo = vTint < 0.6 ? vec3(0.88, 0.14, 0.52) : vTint < 0.85 ? vec3(0.96, 0.44, 0.12) : vec3(0.97, 0.93, 0.92);
  if (vPart == 5) albedo = mix(mix(vec3(0.30, 0.54, 0.15), vec3(0.54, 0.72, 0.22), fract(vTint * 3.7)), vec3(0.45, 0.46, 0.25), uDry * 0.75)
                         * (0.9 + 0.2 * noise(vec2(vWorld.x + vWorld.z, vWorld.y) * 7.0));
  if (vPart == 6) {                                                             // palm fronds, finely combed
    float comb = 0.5 + 0.5 * sin((vWorld.x * 1.3 + vWorld.z * 1.7) * 11.0);
    albedo = mix(vec3(0.20, 0.44, 0.13), vec3(0.46, 0.64, 0.19), fract(vTint * 3.7)) * (1.0 - 0.22 * comb * fine);
  }
  if (vPart == 7 || vPart == 8 || vPart < 0) {                                 // Bali's canopy, deep and varied
    albedo = mix(vec3(0.15, 0.25, 0.10), vec3(0.32, 0.41, 0.10), fract(vTint * 3.7));                // the colours the story's own leaves have from afar (wild.js)
    if (vPart == -1) albedo = mix(vec3(0.13, 0.23, 0.10), vec3(0.29, 0.37, 0.10), fract(vTint * 3.7));
    if (vPart == -2) albedo = mix(vec3(0.14, 0.24, 0.10), vec3(0.30, 0.39, 0.10), fract(vTint * 3.7));
    if (vPart == 8) albedo = mix(vec3(0.21, 0.345, 0.10), vec3(0.43, 0.52, 0.13), fract(vTint * 3.7));
    if (vPart == 7) albedo = mix(albedo, mix(vec3(0.33, 0.35, 0.18), vec3(0.50, 0.47, 0.25), fract(vTint * 3.7)), uDry * 0.8);
    float leaf = noise(vec2(vWorld.x + vWorld.z * 0.7, vWorld.y * 1.3) * 1.9);
    albedo *= 1.0 + 0.7 * (leaf - 0.5) * (1.0 - clamp(fwidth(vWorld.y) * 1.5, 0.0, 1.0));
  }
  if (vPart >= 10) {                                                           // Bali's small things
    const vec3 SOLID[19] = vec3[19](vec3(0.83, 0.79, 0.69), vec3(0.74, 0.40, 0.27), vec3(0.50, 0.31, 0.17),
      vec3(0.88, 0.69, 0.28), vec3(0.24, 0.20, 0.17), vec3(0.60, 0.56, 0.49), vec3(0.93, 0.91, 0.87),
      vec3(0.17, 0.16, 0.15), vec3(0.0), vec3(0.0), vec3(0.74, 0.53, 0.38), vec3(0.79, 0.69, 0.43),
      vec3(0.612, 0.576, 0.502), vec3(0.831, 0.792, 0.698), vec3(0.259, 0.216, 0.180),
      vec3(0.714, 0.376, 0.267), vec3(0.478, 0.306, 0.173), vec3(0.659, 0.471, 0.376), vec3(0.588, 0.424, 0.345));
    const vec3 MASONRY[4] = vec3[4](vec3(0.85, 0.54, 0.38), vec3(0.89, 0.62, 0.43), vec3(0.83, 0.80, 0.71), vec3(0.95, 0.91, 0.81));
    const vec3 BRIGHT[6] = vec3[6](vec3(0.78, 0.20, 0.17), vec3(0.14, 0.42, 0.68), vec3(0.16, 0.52, 0.34),
      vec3(0.94, 0.70, 0.16), vec3(0.62, 0.24, 0.54), vec3(0.90, 0.89, 0.86));
    albedo = vPart == 18 ? MASONRY[int(vTint * 3.99)] : vPart == 19 ? BRIGHT[int(vTint * 5.99)] : SOLID[vPart - 10];
    if (vPart >= 22) {                                                          // a house's foot, slab and ridge: stone shaded like its walls
      vec3 grainy = uLookStone * (0.92 + 0.14 * noise(vec2(vWorld.x + vWorld.z, vWorld.y) * 0.9));
      albedo *= clamp(dot(grainy, vec3(0.3, 0.6, 0.1)) / 0.60, 0.55, 1.3);
    }
    if (vPart == 10 || vPart == 11 || vPart == 15 || vPart == 18 || vPart == 25)   // courses of blocks
      albedo *= 1.0 - 0.16 * step(fract(vWorld.y / 0.24), 0.12) * fine * (1.0 - abs(N.y));
  }
  if (uPaint > 0.5 && uStyle > 0.5 && vPart >= 10 && vPart < 30 && vPart != 20) {               // the story: brick and mortar, stone with moss, teak, thatch, cloth
    float flat_ = step(0.7, abs(N.y)), away_ = length(uEye - vWorld);
    vec2 along = normalize(vec2(-N.z, N.x) + vec2(1e-5, 0.0));
    vec2 at = flat_ > 0.5 ? vWorld.xz : vec2(dot(vWorld.xz, along), vWorld.y);
    vec2 s = texture(uSurf, vec3(at / 1.7, 4.0)).rg;
    bool stone = vPart == 10 || vPart == 15 || (vPart >= 22 && vPart <= 23) || vPart >= 27, laid = vPart == 18 || vPart == 25, straw = vPart == 14 || vPart == 24, wood = vPart == 12 || vPart == 26 || vPart == 21;
    if (vPart == 10 || vPart == 23) albedo = mix(albedo, vec3(0.60, 0.57, 0.50), 0.75);                      // paras, the grey stone of the island
    if (laid) {
      vec2 b = at / vec2(0.23, 0.068); b.x += 0.5 * mod(floor(b.y), 2.0);
      vec2 w = fwidth(at / vec2(0.23, 0.068));
      float seen = 1.0 - clamp(w.y * 1.6 - 0.3, 0.0, 1.0), joint = max(band(b.x, 0.0, 0.07, w.x), band(b.y, 0.0, 0.18, w.y)), own = hash21(floor(b));
      albedo = mix(albedo, vec3(0.63, 0.35, 0.24), vPart == 18 ? 0.55 : 0.35);
      albedo *= 1.0 + (own - 0.5) * 0.5 * seen;
      albedo = mix(albedo, vec3(0.60, 0.54, 0.46), joint * 0.75 * seen);
    }
    if (straw) albedo *= 0.75 + 0.7 * noise(vec2(at.x * 46.0, at.y * 5.0)) * (1.0 - clamp(away_ / 30.0, 0.0, 1.0)) + 0.35 * clamp(away_ / 30.0, 0.0, 1.0);
    if (wood) albedo *= 0.72 + 0.6 * noise(vec2(at.x * 34.0, at.y * 3.2)) * fine + 0.3 * (1.0 - fine);
    if (stone || laid) {
      albedo *= 1.0 + (s.r - 0.5) * 0.9;
      float damp = 1.0 - smoothstep(0.1, 1.5, vWorld.y);
      albedo = mix(albedo, vec3(0.20, 0.22, 0.13), clamp(s.g * (0.30 + 0.45 * damp) + 0.35 * max(N.y, 0.0) * smoothstep(0.45, 0.7, noise(vWorld.xz * 1.3)), 0.0, 0.75));       // moss and what the rain leaves
      albedo *= 1.0 - 0.25 * (1.0 - smoothstep(0.0, 0.35, vWorld.y));
    }
    if (vPart == 19) albedo = mix(albedo, vec3(dot(albedo, vec3(0.3, 0.6, 0.1))), 0.18) * (0.94 + 0.12 * noise(at * 3.0));                  // paint and cloth that have seen the sun
  }
  if (vPart >= 30) {                                                           // shared street & roof kit materials
    if (vPart == 38) {                                                       // rising street steam plume
      float wisp = noise(vec2(vWorld.x + vWorld.z, vWorld.y - uTime * 1.4) * 1.8) * 0.65 + noise(vWorld.xz * 4.0) * 0.35;
      if (wisp < 0.42 + smoothstep(1.5, 6.5, vWorld.y) * 0.28) discard;
      outColor = vec4(finish(lin(mix(vec3(0.84, 0.87, 0.90), uHorizon, 0.35)), vWorld), 1.0);
      return;
    }
    if (vPart >= 43) { vec3 own = NEON[clamp(vPart == 43 ? int(vTint * 4.0) : vPart - 44, 0, 3)]; float rim = abs(dot(N, normalize(uEye - vWorld))); outColor = vec4(finish(lin(mix(own, vec3(1.0), 0.03 + 0.16 * rim * rim * uNight)) * (0.7 + 0.35 * uNight), vWorld), 1.0); return; }      // a tube of light: whiter in its middle
    const vec3 KIT_PAL[13] = vec3[13](
      vec3(0.16, 0.17, 0.19), vec3(0.62, 0.65, 0.70), vec3(0.98, 0.90, 0.65), vec3(0.64, 0.34, 0.24),
      vec3(0.46, 0.30, 0.16), vec3(0.12, 0.20, 0.36), vec3(0.86, 0.28, 0.18), vec3(0.70, 0.68, 0.64),
      vec3(0.90, 0.92, 0.94), vec3(0.96, 0.24, 0.14), vec3(0.60, 0.22, 0.22),
      vec3(0.15, 0.28, 0.21), vec3(0.42, 0.62, 0.44)
    );
    int ki = clamp(vPart - 30, 0, 12);
    albedo = vPart == 40 ? uLookAwning : KIT_PAL[ki];
    albedo *= 0.9 + 0.2 * fract(vTint * 7.3);
  }
  if (vPart == 1) {
    albedo = mix(uLookFoliageA, uLookFoliageB, fract(vTint * 3.7));
    if ((uCity == 0 || uCity == 5) && vTint > 0.86) albedo = vec3(0.92, 0.72, 0.16);      // ginkgo in its autumn yellow
    float leaf = noise(vec2(vWorld.x + vWorld.z * 0.7, vWorld.y * 1.3) * 2.4) * 0.65 + noise(vec2(vWorld.z, vWorld.x + vWorld.y) * 6.0) * 0.35;
    albedo *= 1.0 + 0.75 * (leaf - 0.5) * (1.0 - clamp(fwidth(vWorld.y) * 2.0, 0.0, 1.0));
  }
  bool house = vPart >= 22 && vPart < 30;                                       // lit like the walls of the house it belongs to
  float ndl = max(dot(N, uSunDir), 0.0);
  float wrap = house ? ndl : vPart != 0 && vPart < 30 ? max(dot(N, uSunDir) * 0.6 + 0.4, 0.0) : ndl;
  float shade = sunShadow(vWorld, house ? N : uSunDir);
  vec3 ambient = mix(uBounce, mix(uHorizon, uZenith, 0.55), N.y * 0.5 + 0.5);
  if (house) ambient *= 1.0 + uFill * exp(-max(vWorld.y, 0.0) / 45.0);
#ifdef NIGHT
  ambient *= mix(vec3(1.0), NIGHT_AMBIENT, uNight);
#endif
  float ao = vPart == 1 ? 0.72 + 0.28 * clamp(N.y + 0.5, 0.0, 1.0) : house ? 0.94 : vPart >= 10 ? 0.95 : 0.8;
  vec3 col = lin(albedo) * (uSunColor * wrap * shade * (house ? 1.45 : 1.35) + ambient * (house ? 0.80 : 0.85) * ao);
  if (vPart == 7 || vPart == 8 || vPart < 0) col += lin(albedo) * uSunColor * 0.3 * clamp(-N.y, 0.0, 1.0);   // sun through the leaves, seen from below
  col += lin(albedo) * lamplight(vWorld, N) * 1.8 * uNight;
  if (vPart == 32) col += lin(vec3(1.0, 0.86, 0.58)) * (0.25 + 0.45 * uLookAtmo.x);
  if (vPart == 39) {                                                            // the red that shines; not in a room lit in another colour
    vec3 there = lamplight(vWorld, N);     col += lin(vec3(1.0, 0.34, 0.16)) * (0.45 + 0.65 * uLookAtmo.x) * (1.0 - 0.94 * uNight * hued(there));
  }
  if (vPart == 1) col += lin(albedo) * uSunColor * pow(max(dot(normalize(vWorld - uEye), uSunDir), 0.0), 4.0) * shade * 0.6;   // light through leaves
  outColor = vec4(finish(col, vWorld), 1.0);
}`;

const MOVER_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aPart;
layout(location = 3) in vec4 aPlace;   // x, y, z, scale
layout(location = 4) in vec2 aHead;
layout(location = 5) in vec3 aPaint;
uniform mat4 uViewProj;
uniform float uTime;
uniform int uWalker;
out vec3 vWorld;
out vec3 vNormal;
flat out int vPart;
flat out vec3 vPaint;
flat out float vSeed;                      // tells one person from the next: their size, which never changes
void main() {
  vSeed = fract(aPlace.w * 977.0);
  vec3 p = aPos;
  if (uWalker == 1) {                                  // legs swing from the hips, arms against them
    float stride = sin(uTime * 7.0 + aPlace.x * 3.1 + aPlace.z + step(0.0, p.z) * 3.14159);
    if ((aPart == 9.0 || aPart == 13.0) && p.y < 0.86) p.x += stride * (0.86 - p.y) * 0.45;
    else if (aPart == 11.0 || aPart == 12.0) p.x -= stride * max(1.43 - p.y, 0.0) * 0.34;
  }
  p *= aPlace.w;
  vWorld = vec3(p.x * aHead.x - p.z * aHead.y, p.y, p.x * aHead.y + p.z * aHead.x) + aPlace.xyz;
  vNormal = vec3(aNormal.x * aHead.x - aNormal.z * aHead.y, aNormal.y, aNormal.x * aHead.y + aNormal.z * aHead.x);
  vPart = int(aPart + 0.5);
  vPaint = aPaint;
  gl_Position = uViewProj * vec4(vWorld, 1.0);
}`;

const MOVER_FS = COMMON + `
in vec3 vWorld;
in vec3 vNormal;
flat in int vPart;
flat in vec3 vPaint;
flat in float vSeed;
out vec4 outColor;
const vec3 SKIN[4] = vec3[](vec3(0.88, 0.69, 0.56), vec3(0.79, 0.57, 0.43), vec3(0.62, 0.43, 0.30), vec3(0.43, 0.29, 0.20));
const vec3 HAIR[4] = vec3[](vec3(0.09, 0.07, 0.06), vec3(0.26, 0.16, 0.09), vec3(0.62, 0.46, 0.22), vec3(0.14, 0.13, 0.14));
const vec3 CLOTH[4] = vec3[](vec3(0.14, 0.18, 0.30), vec3(0.11, 0.11, 0.12), vec3(0.42, 0.38, 0.32), vec3(0.24, 0.34, 0.50));
const vec3 COAT[5] = vec3[](vec3(0.72, 0.20, 0.18), vec3(0.16, 0.20, 0.30), vec3(0.88, 0.84, 0.74), vec3(0.20, 0.38, 0.32), vec3(0.85, 0.62, 0.18));
int pick(float spread, int of) { return int(fract(vSeed * spread) * float(of)) % of; }
void main() {
  vec3 N = dot(vNormal, vNormal) > 1e-4 ? normalize(vNormal) : vec3(0.0, 1.0, 0.0);
  vec3 albedo = vPaint;
  float gloss = 0.35;
  vec3 emissive = vec3(0.0);
  if (vPart == 1) { albedo = vec3(0.16, 0.22, 0.30); gloss = 1.0; }
  else if (vPart == 2) { albedo = vec3(0.09, 0.09, 0.10); gloss = 0.0; }
  else if (vPart == 3) { albedo = vec3(0.96, 0.93, 0.80); emissive = albedo * 0.2; }
  else if (vPart == 4) { albedo = vec3(0.95, 0.94, 0.90); emissive = albedo * 0.15; }
  else if (vPart == 5 || vPart == 12) { albedo = SKIN[pick(1.0, 4)]; gloss = 0.0; }
  else if (vPart == 6) { albedo = vec3(0.80, 0.08, 0.06); emissive = albedo * 0.2; }
  else if (vPart == 7) { albedo = vec3(0.72, 0.75, 0.79); gloss = 0.7; }          // brushed aluminium
  else if (vPart == 8) { albedo = HAIR[pick(5.3, 4)]; gloss = 0.1; }
  else if (vPart == 9) { albedo = CLOTH[pick(2.7, 4)]; gloss = 0.0; }
  else if (vPart == 10) { albedo = vec3(1.0, 0.72, 0.22); emissive = albedo * 0.55; }  // lit sign
  else if (vPart == 11) gloss = 0.0;                                               // sleeve, the coat's colour
  else if (vPart == 13) { albedo = vec3(0.10, 0.08, 0.08); gloss = 0.15; }
  else if (vPart == 16) { albedo = COAT[pick(3.9, 5)]; gloss = 0.05; }
  else if (vPart == 17) { albedo = vec3(0.52, 0.34, 0.18); gloss = 0.1; }
  else if (vPart == 18) { albedo = vec3(0.90, 0.95, 0.98); emissive = albedo * 0.12; gloss = 0.0; }
  else if (vPart == 19) { emissive = albedo * 0.85; gloss = 0.0; }               // a lit signal lens
  if (uNight > 0.0 && (vPart == 3 || vPart == 6)) emissive = mix(emissive, albedo * 0.85, uNight);     // head and tail lights
  float ndl = max(dot(N, uSunDir), 0.0);
  float shade = sunShadow(vWorld, uSunDir);
  vec3 ambient = mix(uBounce, mix(uHorizon, uZenith, 0.55), N.y * 0.5 + 0.5);
#ifdef NIGHT
  ambient *= mix(vec3(1.0), NIGHT_AMBIENT, uNight);
#endif
  vec3 col = lin(albedo) * (uSunColor * ndl * shade * 1.4 + ambient * 0.82) + lin(emissive);
  col += lin(albedo) * lamplight(vWorld, N) * 1.8 * uNight;
  if (gloss > 0.0) {
    vec3 V = normalize(uEye - vWorld), R = reflect(-V, N);
    float fresnel = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
    col = mix(col, skyColor(vec3(R.x, abs(R.y), R.z)), fresnel * gloss);
    col += uSunColor * pow(max(dot(R, uSunDir), 0.0), 60.0) * shade * gloss * 0.6;
  }
  outColor = vec4(finish(col, vWorld), 1.0);
}`;

// the soft patch of shade under a car or a person
// The ring of light round a lamp: a small square facing the eye, added over the picture.
const GLOW_VS = `#version 300 es
uniform mat4 uViewProj;
uniform vec3 uEye;
uniform vec4 uLamps[16];
uniform vec3 uLampTints[16];
out vec2 vAt;
flat out vec3 vTone;
const vec2 CORNERS[6] = vec2[6](vec2(-1, -1), vec2(1, -1), vec2(-1, 1), vec2(-1, 1), vec2(1, -1), vec2(1, 1));
void main() {
  vec3 lamp = uLamps[gl_InstanceID].xyz, ahead = normalize(lamp - uEye);
  vec3 right = normalize(cross(ahead, vec3(0.0, 1.0, 0.0))), up = cross(right, ahead);
  vAt = CORNERS[gl_VertexID]; vTone = uLampTints[gl_InstanceID] + vec3(0.0, 0.10, 0.06);
  // a little towards the eye, so the lamp itself does not cut its own light
  gl_Position = uViewProj * vec4(lamp - ahead * 0.6 + (right * vAt.x + up * vAt.y) * 1.5, 1.0);
}`;
const GLOW_FS = `#version 300 es
precision mediump float;
in vec2 vAt;
flat in vec3 vTone;
out vec4 outColor;
void main() {
  float r = dot(vAt, vAt);
  if (r >= 1.0) discard;
  outColor = vec4(vTone * (0.45 * exp(-r * 20.0) + 0.14 * (1.0 - r) * (1.0 - r)), 1.0);
}`;

// What a vehicle's headlights lay on the road: a fan from its front, on the same instances as its shade.
const BEAM_VS = `#version 300 es
layout(location = 0) in vec2 aCorner;
layout(location = 3) in vec4 aPlace;
layout(location = 4) in vec2 aHead;
uniform mat4 uViewProj;
uniform vec2 uSize;
out vec2 vAt;
void main() {
  float along = aCorner.x * 0.5 + 0.5;                                        // 0 at the lamps, 1 where the light dies
  vAt = vec2(along, aCorner.y);
  vec2 p = vec2(uSize.x * aPlace.w * 0.8 + along * 6.5, aCorner.y * (uSize.y * aPlace.w * 0.7 + along * 1.2));
  vec3 world = vec3(p.x * aHead.x - p.y * aHead.y, 0.16, p.x * aHead.y + p.y * aHead.x) + aPlace.xyz;
  gl_Position = uViewProj * vec4(world, 1.0);
}`;
const BEAM_FS = `#version 300 es
precision mediump float;
in vec2 vAt;
out vec4 outColor;
void main() {
  float fade = pow(1.0 - vAt.x, 1.4) * smoothstep(0.0, 0.08, vAt.x) * (1.0 - smoothstep(0.35, 1.0, abs(vAt.y)));
  outColor = vec4(vec3(1.0, 0.86, 0.62) * fade * 0.8, 1.0);
}`;
// the movers that carry lamps in front of them
export const LIT = new Set(['car', 'suv', 'van', 'taxi', 'decker', 'bus', 'scooter']);

const BLOB_VS = `#version 300 es
layout(location = 0) in vec2 aCorner;
layout(location = 3) in vec4 aPlace;
layout(location = 4) in vec2 aHead;
uniform mat4 uViewProj;
uniform vec2 uSize;
out vec2 vCorner;
void main() {
  vCorner = aCorner;
  vec2 p = aCorner * uSize * aPlace.w;
  vec3 world = vec3(p.x * aHead.x - p.y * aHead.y, 0.14, p.x * aHead.y + p.y * aHead.x) + aPlace.xyz;
  gl_Position = uViewProj * vec4(world, 1.0);
}`;

const BLOB_FS = `#version 300 es
precision mediump float;
in vec2 vCorner;
out vec4 outColor;
void main() {
  float d = length(max(abs(vCorner) - 0.45, 0.0) / 0.55);
  outColor = vec4(0.02, 0.03, 0.05, 0.42 * (1.0 - smoothstep(0.3, 1.0, d)));
}`;

export const SKY_VS = `#version 300 es
out vec2 vNdc;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0;
  vNdc = p;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const SKY_FS = COMMON + `
in vec2 vNdc;
uniform mat4 uInverse;
uniform vec2 uRidge[24];         // the far land of the story's horizon: bearings and heights in degrees, one after the other
uniform int uRidges;
out vec4 outColor;
float clouds(vec2 q) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * noise(q); q = q * 2.07 + vec2(17.1, 9.2); a *= 0.52; }
  return s;
}
#ifdef DUSK
uniform vec3 uSkyMid, uGlow, uUnder[2];
uniform float uDisc;
// The sky of golden hour and evening, painted: three bands, the sun or the moon, stars, and long clouds
// that catch the low light from underneath.
vec3 duskSky(vec3 d) {
  float h = max(d.y, 0.0), s = max(dot(d, uDisc < 1.0 ? normalize(uSunDir * vec3(1.0, uDisc, 1.0)) : uSunDir), 0.0);
  vec3 col = mix(mix(uSkyLow, uSkyMid, smoothstep(0.0, 0.17, h)), uSkyTop, smoothstep(0.10, 0.55, h));
  vec2 bearing = d.xz / max(length(d.xz), 1e-4), sunward = normalize(uSunDir.xz);
  float west = pow(max(-bearing.x, 0.0), 3.0), towards = pow(max(dot(bearing, sunward), 0.0), 4.0);
  col += (uNight > 0.0 ? vec3(0.30, 0.070, 0.038) * west : uGlow * towards) * exp(-h * 11.0);
  if (uNight > 0.0) {
    vec3 a = floor(d * 330.0), b = floor(d * 610.0);            // two sizes of star; the larger ones twinkle
    float ha = hash21(a.xy + a.z * 17.31), hb = hash21(b.yz + b.x * 29.7);
    float stars = step(0.9984, ha) * (0.35 + 0.65 * fract(ha * 91.0)) * (0.72 + 0.28 * sin(uTime * (1.4 + fract(ha * 37.0) * 2.6) + ha * 400.0))
                + step(0.9981, hb) * 0.18 * fract(hb * 53.0);
    col += vec3(0.55, 0.64, 1.0) * stars * smoothstep(0.04, 0.28, d.y);
    // the story's camera never looks high: there the disc hangs lower than the light it stands for
    vec3 moon = uStyle > 0.5 ? normalize(uSunDir * vec3(1.0, 0.52, 1.0)) : uSunDir;
    float m = max(dot(d, moon), 0.0);
    col += vec3(0.10, 0.13, 0.25) * pow(m, 380.0) + vec3(0.008, 0.012, 0.035) * pow(m, 24.0);
    if (m > 0.9996) {                                           // the moon and its seas
      vec2 face = vec2(dot(d - moon, normalize(cross(moon, vec3(0.0, 1.0, 0.0)))), d.y - moon.y) * 150.0;
      float seas = noise(face * 0.9 + 3.0) * 0.65 + noise(face * 2.3) * 0.35;
      col = mix(col, vec3(0.86, 0.91, 1.06) * (0.48 + 0.52 * smoothstep(0.38, 0.66, seas)), smoothstep(0.99962, 0.99972, m));
    }
  } else {
    col += vec3(0.75, 0.28, 0.04) * pow(s, 420.0) + vec3(0.20, 0.07, 0.01) * pow(s, 22.0);
    col = mix(col, vec3(7.0, 2.6, 0.55), smoothstep(0.99938, 0.99950, s));
  }
  if (d.y > 0.0) {
    vec2 q = d.xz / (d.y + 0.11) * vec2(0.50, 1.75) + vec2(uTime * 0.004, uTime * 0.001);     // drawn out along the wind
    float body = clouds(q), cover = uLookStreet.y + (uNight > 0.0 ? 0.08 : -0.02);
    float cloud = smoothstep(cover, cover + 0.20, body) * smoothstep(0.015, 0.11, d.y);
    if (cloud > 0.0) {
      float under = clamp((body - clouds(q * 1.03 + 0.09)) * 4.5 + 0.45, 0.0, 1.0);           // the side the low light reaches
      vec3 lit = uNight > 0.0 ? uSkyLow * 1.45 + vec3(0.050, 0.012, 0.014) * west : mix(uUnder[0], uUnder[1], towards);
      vec3 dark = uNight > 0.0 ? mix(uSkyTop, uSkyMid, 0.5) * 1.35 : mix(uSkyTop, uSkyMid, 0.6) * 0.80;
      col = mix(col, mix(dark, lit, under), cloud * 0.82);
    }
  }
  return col;
}
#endif
void main() {
  vec4 far = uInverse * vec4(vNdc, 1.0, 1.0);
  vec3 d = normalize(far.xyz / far.w - uEye);
#ifdef DUSK
  vec3 col = duskSky(d);
#else
  vec3 col = skyColor(d);
  if (d.y > 0.0) {                                    // drifting clouds, lit from the sun's side
    vec2 q = d.xz / (d.y + 0.16) * 1.1 + vec2(uTime * 0.006, uTime * 0.002);
    float cover = uLookStreet.y;
    float body = clouds(q);
    float cloud = smoothstep(cover, cover + 0.22, body);
    float towards = clouds(q + normalize(uSunDir.xz) * 0.16);
    vec3 lit = mix(uHorizon, vec3(1.05), 0.8), dark = mix(uHorizon, uZenith, 0.4) * 0.92;
    lit = mix(lit, uSkyLow * 1.25 + 0.015, uNight); dark = mix(dark, uZenith * 1.2, uNight);
    if (uNight > 0.0) {                               // the first stars
      vec3 cell = floor(d * 520.0);
      float h = hash21(cell.xy + cell.z * 17.31);
      col += vec3(0.75, 0.82, 1.0) * step(0.9978, h) * fract(h * 91.0) * smoothstep(0.06, 0.35, d.y) * uNight;
    }
    vec3 tint = mix(lit, dark, clamp((towards - body) * 2.6 + (body - cover) * 1.4, 0.0, 1.0));
    col = mix(col, tint, cloud * smoothstep(0.0, 0.16, d.y) * 0.9);
  }
#endif
  if (uRidges > 0 && d.y > -0.01 && d.y < 0.05) {        // the story: the land one sees across the water, as the town gives it
    float bearing_ = degrees(atan(d.x, -d.z)), high = 0.0;
    if (bearing_ < 0.0) bearing_ += 360.0;
    for (int i = 1; i < uRidges; i++) if (bearing_ >= uRidge[i - 1].x && bearing_ < uRidge[i].x) high = mix(uRidge[i - 1].y, uRidge[i].y, (bearing_ - uRidge[i - 1].x) / (uRidge[i].x - uRidge[i - 1].x));
    high = radians(high) * (0.93 + 0.14 * noise(vec2(bearing_ * 0.9, 6.0)));
    if (high > 0.0004) col = mix(col, mix(uSkyLow, uSkyTop, 0.40) * 0.66, (1.0 - smoothstep(high - 0.0012, high + 0.0004, d.y)) * 0.62);
  }
  if (d.y > -0.01 && d.y < 0.14 && uLookAwning.x + uLookAwning.y + uLookAwning.z > -1.0) {
    float az = atan(d.z, d.x);
    if (uCity == 4) {                                 // distant Balinese volcano silhouette
      float peak = 0.068 * exp(-pow((az + 0.95) * 3.8, 2.0)) + 0.036 * exp(-pow((az + 1.45) * 2.5, 2.0));
      float ridge = peak + 0.008 * noise(vec2(az * 14.0, 2.0));
      if (d.y < ridge) col = mix(col, mix(uSkyLow, uSkyTop, 0.35) * 0.72, smoothstep(ridge, ridge - 0.008, d.y) * 0.78);
    } else if (uCity == 5) {                          // the granite ridges that ring Seoul and Busan, to the north
      float range = smoothstep(-2.35, -1.95, az) * (1.0 - smoothstep(-1.05, -0.65, az));
      float crest = range * (0.048 + 0.058 * noise(vec2(az * 9.0, 4.0)) + 0.018 * noise(vec2(az * 31.0, 8.0)));
      if (d.y < crest) col = mix(col, mix(uSkyLow, uSkyTop, 0.34) * 0.66, (1.0 - smoothstep(crest - 0.006, crest, d.y)) * 0.86);
    } else if (uCity == 1) {                          // distant Parisian dome / spire hint
      float dome = 0.022 * exp(-pow((az - 2.1) * 18.0, 2.0)) + 0.042 * exp(-pow((az + 2.4) * 55.0, 2.0));
      if (d.y < dome) col = mix(col, mix(uSkyLow, uSkyTop, 0.25) * 0.78, smoothstep(dome, dome - 0.004, d.y) * 0.65);
    } else if (uCity == 2) {                          // distant suspension bridge & skyline towers
      float span = 0.024 * exp(-pow((az - 0.4) * 9.0, 2.0)) + 0.034 * step(0.82, hash11(floor(az * 24.0)));
      if (d.y < span) col = mix(col, mix(uSkyLow, uSkyTop, 0.22) * 0.74, smoothstep(span, span - 0.004, d.y) * 0.6);
    }
  }
  outColor = vec4(tone(col), 1.0);
}`;

const SHADOW_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
uniform mat4 uLight;
uniform vec3 uOrigin;
uniform vec3 uScale;
void main() { gl_Position = uLight * vec4(aPos * uScale + uOrigin, 1.0); }`;

const TREE_SHADOW_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 3) in vec4 aPlace;
layout(location = 4) in vec3 aKind;
uniform mat4 uLight;
uniform int uProps;
uniform vec4 uClear[8];   // x, z, radius: the story's places, kept free of trees and small decor; the fourth: only of grass, its palms are its own
uniform vec3 uLodAt;      // x, z, radius: where the story's own trees (wild.js) stand in for these; 0 everywhere else
bool cleared(vec2 at) {
  for (int i = 0; i < 8; i++) if (uClear[i].z > 0.0 && uClear[i].w < 0.5 && distance(at, uClear[i].xy) < uClear[i].z) return true;
  return false;
}
void main() {
  if (((uProps == 0 || aPlace.y < 1.5) && cleared(aPlace.xz)) || ((uProps != 0 || aKind.y != 2.0) && distance(aPlace.xz, uLodAt.xy) < uLodAt.z)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float c = cos(aKind.x), s = sin(aKind.x);
  vec3 size = uProps == 0 ? vec3(aPlace.w) : vec3(aPlace.w, aKind.y, uProps == 2 && aKind.z >= 1.0 ? floor(aKind.z) * 0.05 : 1.0);
  vec3 p = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c) * (aPos * size) + aPlace.xyz;
  gl_Position = uLight * vec4(p, 1.0);
}`;

// the top-down map
const PLAN_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
uniform vec4 uBox;
uniform vec3 uOrigin;
uniform vec3 uScale;
void main() { gl_Position = vec4((aPos.xz * uScale.xz + uOrigin.xz - uBox.xy) * uBox.zw * 2.0 - 1.0, 0.0, 1.0); }`;

const PLAN_FAN_VS = `#version 300 es
layout(location = 0) in vec2 aPos;
uniform vec4 uBox;
void main() { gl_Position = vec4((aPos - uBox.xy) * uBox.zw * 2.0 - 1.0, 0.0, 1.0); }`;

const PLAN_TREE_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 3) in vec4 aPlace;
uniform vec4 uBox;
void main() { gl_Position = vec4((aPos.xz * aPlace.w * 1.25 + aPlace.xz - uBox.xy) * uBox.zw * 2.0 - 1.0, 0.0, 1.0); }`;

/// A turned shape of Bali's, seen from above (family temples: what stands in the yard shows on the ground around it).
const PLAN_PROP_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 3) in vec4 aPlace;
layout(location = 4) in vec3 aKind;
uniform vec4 uBox;
void main() {
  float c = cos(aKind.x), s = sin(aKind.x);
  vec2 q = vec2(aPos.x * aPlace.w, aPos.z);
  vec2 p = vec2(c * q.x + s * q.y, -s * q.x + c * q.y);
  gl_Position = vec4((p + aPlace.xz - uBox.xy) * uBox.zw * 2.0 - 1.0, 0.0, 1.0);
}`;

const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vNdc;
uniform sampler2D uSource;
uniform vec2 uStep;
out vec4 outColor;
void main() {
  vec2 uv = vNdc * 0.5 + 0.5;
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = -6; i <= 6; i++) {
    float w = exp(-float(i * i) / 18.0);
    sum += texture(uSource, uv + uStep * float(i)) * w;
    total += w;
  }
  sum /= total;
  outColor = vec4(sum.r, texture(uSource, uv).g, sum.b, sum.a);
}`;

const EMPTY_FS = `#version 300 es
precision mediump float;
void main() {}`;

const MARK_FS = `#version 300 es
precision mediump float;
uniform vec4 uColor;
out vec4 outColor;
void main() { outColor = uColor; }`;

const MARK_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
uniform mat4 uViewProj;
uniform vec3 uOrigin;
uniform vec3 uScale;
void main() { gl_Position = uViewProj * vec4(aPos * uScale + uOrigin, 1.0); }`;

// ---------------------------------------------------------------------------------- matrices

export function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), d = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * d, -1, 0, 0, 2 * far * near * d, 0]);
}

export function lookAt(eye, target, up = [0, 1, 0]) {
  const z = unit(sub(eye, target)), x = unit(cross(up, z)), y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
                           -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}

export function multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

export function invert(m) {
  const out = new Float32Array(16);
  const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m;
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  const det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  const k = 1 / det;
  out.set([
    (a11 * b11 - a12 * b10 + a13 * b09) * k, (a02 * b10 - a01 * b11 - a03 * b09) * k,
    (a31 * b05 - a32 * b04 + a33 * b03) * k, (a22 * b04 - a21 * b05 - a23 * b03) * k,
    (a12 * b08 - a10 * b11 - a13 * b07) * k, (a00 * b11 - a02 * b08 + a03 * b07) * k,
    (a32 * b02 - a30 * b05 - a33 * b01) * k, (a20 * b05 - a22 * b02 + a23 * b01) * k,
    (a10 * b10 - a11 * b08 + a13 * b06) * k, (a01 * b08 - a00 * b10 - a03 * b06) * k,
    (a30 * b04 - a31 * b02 + a33 * b00) * k, (a21 * b02 - a20 * b04 - a23 * b00) * k,
    (a11 * b07 - a10 * b09 - a12 * b06) * k, (a00 * b09 - a01 * b07 + a02 * b06) * k,
    (a31 * b01 - a30 * b03 - a32 * b00) * k, (a20 * b03 - a21 * b01 + a22 * b00) * k]);
  return out;
}

/// The six planes of the view volume, for skipping tiles that are off screen.
export function frustum(m) {
  const row = i => [m[i], m[4 + i], m[8 + i], m[12 + i]];
  const w = row(3), planes = [];
  for (let i = 0; i < 3; i++) {
    const r = row(i);
    planes.push(w.map((v, k) => v + r[k]), w.map((v, k) => v - r[k]));
  }
  return planes;
}

/// How far a point is from a tile's box.
/// A thing with two shapes is drawn as the one or the other: each has the distances it is meant for.
const within = (d, far) => far < d.reach && far >= d.from;
function away({ min, max }, p) {
  const x = Math.max(min[0] - p[0], 0, p[0] - max[0]), y = Math.max(min[1] - p[1], 0, p[1] - max[1]), z = Math.max(min[2] - p[2], 0, p[2] - max[2]);
  return Math.sqrt(x * x + y * y + z * z);
}

const EVER = [1e8, 2e8];       // metres: never too far
const DETAIL_RANGE = 320;      // metres beyond which post boxes and benches are under a pixel or two

function visible(planes, min, max) {
  for (let i = 0; i < planes.length; i++) {
    const p = planes[i]; if (!(p[0] * (p[0] > 0 ? max[0] : min[0]) + p[1] * (p[1] > 0 ? max[1] : min[1]) + p[2] * (p[2] > 0 ? max[2] : min[2]) + p[3] >= 0)) return false;
  }
  return true;
}

// ---------------------------------------------------------------------------------- shapes
// Each vertex: x y z, normal, part.

function treeShapes() {
  // broadleaf, palm, conifer; then Bali's garden plants: banana, frangipani, flowering shrub
  const shapes = Array.from({ length: 12 }, () => []);       // from 6 on: the canopy, light enough to draw far off
  const trunk = (out, r, y0, y1, lean0, lean1, part = 0) => {
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2, b = (i + 1) / 5 * Math.PI * 2;
      const p = (t, y, lean, k) => [Math.cos(t) * r * k + lean, y, Math.sin(t) * r * k];
      triangle(out, p(a, y0, lean0, 1), p(a, y1, lean1, 0.75), p(b, y1, lean1, 0.75), part);
      triangle(out, p(a, y0, lean0, 1), p(b, y1, lean1, 0.75), p(b, y0, lean0, 1), part);
    }
  };
  const t = (1 + Math.sqrt(5)) / 2;
  const ico = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
               [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(unit);
  const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2],
                 [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5],
                 [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const blob = (out, c, r, squash) => {
    for (const f of faces)
      for (const i of f) out.push(c[0] + ico[i][0] * r, c[1] + ico[i][1] * r * squash, c[2] + ico[i][2] * r, ...ico[i], 1);
  };
  trunk(shapes[0], 0.28, 0, 3.0, 0, 0);
  blob(shapes[0], [0, 4.6, 0], 2.2, 0.85);
  blob(shapes[0], [1.4, 4.9, 0.7], 1.45, 0.9);
  blob(shapes[0], [-1.3, 4.1, -0.8], 1.55, 0.8);
  blob(shapes[0], [-0.5, 5.7, 0.9], 1.25, 0.85);
  blob(shapes[0], [0.6, 3.8, -1.3], 1.2, 0.8);

  trunk(shapes[1], 0.3, 0, 2.4, 0, 0.16);
  trunk(shapes[1], 0.24, 2.4, 4.8, 0.16, 0.48);
  trunk(shapes[1], 0.2, 4.8, 6.8, 0.48, 0.82);
  trunk(shapes[1], 0.17, 6.8, 8.3, 0.82, 1.05);
  // fronds arching out of the crown: a blade either side of the rib, cut into leaflets
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2 + (i % 3) * 0.12, dx = Math.cos(a), dz = Math.sin(a), lift = [1.25, 0.55, -0.05][i % 3];
    const reach = 4.4 - (i % 3 === 0 ? 0.9 : 0);
    const rib = t => [1.05 + dx * reach * t, 8.35 + lift * 2.2 * t - (1.4 + lift * 1.1) * t * t * 1.5, dz * reach * t];
    const edge = (t, wide, side) => { const p = rib(t); return [p[0] - dz * wide * side, p[1] - wide * 0.38, p[2] + dx * wide * side]; };
    const cuts = [[0.04, 0.0], [0.3, 0.72], [0.55, 0.8], [0.78, 0.6], [1.0, 0.0]];
    for (let k = 0; k + 1 < cuts.length; k++) {
      const [t0, w0] = cuts[k], [t1, w1] = cuts[k + 1];
      for (const side of [-1, 1]) {
        triangle(shapes[1], rib(t0), edge(t0, w0, side), rib(t1), 6);
        triangle(shapes[1], edge(t0, w0, side), edge(t1 + 0.04, w1 * 0.8, side), rib(t1), 6);
      }
    }
  }
  const nut = (out, c, r) => {
    const top = [c[0], c[1] + r, c[2]], low = [c[0], c[1] - r, c[2]];
    const ring = [[r, 0], [0, r], [-r, 0], [0, -r]].map(([x, z]) => [c[0] + x, c[1], c[2] + z]);
    ring.forEach((q, k) => { triangle(out, q, top, ring[(k + 1) % 4], 2); triangle(out, ring[(k + 1) % 4], low, q, 2); });
  };
  for (const [x, z] of [[0.36, 0], [-0.2, 0.32], [-0.18, -0.3]]) nut(shapes[1], [1.05 + x, 7.95, z], 0.27);

  trunk(shapes[2], 0.25, 0, 1.6, 0, 0);
  for (const [y, r, h] of [[1.4, 2.2, 3.2], [3.0, 1.7, 2.9], [4.5, 1.15, 2.5]]) {
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2, b = (i + 1) / 7 * Math.PI * 2;
      triangle(shapes[2], [Math.cos(a) * r, y, Math.sin(a) * r], [0, y + h, 0], [Math.cos(b) * r, y, Math.sin(b) * r], 1);
    }
  }
  
  // banana: broad arching leaves from a soft stem
  trunk(shapes[3], 0.16, 0, 1.5, 0, 0.05);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2 + i * 0.3, dx = Math.cos(a), dz = Math.sin(a), up = i % 2 ? 1.1 : 0.35;
    const root = [0.05, 1.35, 0], mid = [dx * 0.95, 1.8 + up, dz * 0.95], tip = [dx * 2.0, 1.2 + up * 0.9, dz * 2.0];
    const left = [mid[0] - dz * 0.48, mid[1] - 0.12, mid[2] + dx * 0.48], right = [mid[0] + dz * 0.48, mid[1] - 0.12, mid[2] - dx * 0.48];
    triangle(shapes[3], root, left, mid, 5); triangle(shapes[3], root, mid, right, 5);
    triangle(shapes[3], mid, left, tip, 5); triangle(shapes[3], mid, tip, right, 5);
  }
  // frangipani: a forked, bare-looking tree with its flowers at the ends
  trunk(shapes[4], 0.17, 0, 1.2, 0, 0);
  for (const [x, y, z] of [[1.0, 2.7, 0.3], [-0.9, 2.9, 0.5], [0.1, 3.3, -0.9]]) {
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * Math.PI * 2, b = (k + 1) / 4 * Math.PI * 2;
      const at = (t, px, py, pz, r) => [px + Math.cos(t) * r, py, pz + Math.sin(t) * r];
      triangle(shapes[4], at(a, 0, 1.1, 0, 0.11), at(a, x, y, z, 0.05), at(b, x, y, z, 0.05), 0);
      triangle(shapes[4], at(a, 0, 1.1, 0, 0.11), at(b, x, y, z, 0.05), at(b, 0, 1.1, 0, 0.11), 0);
    }
    blob(shapes[4], [x, y + 0.15, z], 0.62, 0.62);
    for (let k = 0; k < 5; k++) {
      const a = k * 1.26 + x, p = [x + Math.cos(a) * 0.55, y + 0.5 + (k % 2) * 0.16, z + Math.sin(a) * 0.55];
      triangle(shapes[4], [p[0] - 0.17, p[1], p[2]], [p[0] + 0.08, p[1] + 0.05, p[2] - 0.16], [p[0] + 0.08, p[1] + 0.05, p[2] + 0.16], 3);
    }
  }
  // a shrub in flower
  blob(shapes[5], [0, 0.55, 0], 0.85, 0.75);
  blob(shapes[5], [0.6, 0.45, 0.35], 0.55, 0.8);
  for (let k = 0; k < 16; k++) {
    const a = k * 2.4, high = (k % 5) / 5, r = 0.85 * Math.sqrt(1 - high * high * 0.8);
    const p = [Math.cos(a) * r, 0.6 + high * 0.66, Math.sin(a) * r];
    triangle(shapes[5], [p[0] - 0.15, p[1], p[2] - 0.05], [p[0] + 0.12, p[1] + 0.1, p[2] - 0.1], [p[0] + 0.02, p[1] + 0.04, p[2] + 0.15], 4);
  }
  // The trees far off. Each stands exactly as the story's own does (wild.js: the same trunk, the same clumps of leaves), so that
  // coming nearer nothing is seen to change.
  const tuft = (out, [x, y, z], r, squash, part) => {
    const ring = Array.from({ length: 5 }, (_, k) => { const a = k / 5 * Math.PI * 2 + x * 3 + z; return [x + Math.cos(a) * r, y + (k % 2 ? 0.16 : -0.12) * r, z + Math.sin(a) * r]; });
    ring.forEach((p, k) => { const q = ring[(k + 1) % 5]; triangle(out, p, [x, y + r * squash, z], q, part); triangle(out, p, q, [x, y - r * squash * 0.8, z], part); });
  };
  const ringed = (n, turn, from, r, y, big) => Array.from({ length: n }, (_, i) => { const a = i * Math.PI * 2 / n + turn; return [Math.cos(a) * r(i), y(i), Math.sin(a) * r(i), big(i)]; });
  // a rain tree, wide and flat
  trunk(shapes[6], 0.3, 0, 3.6, 0, 0);
  for (const [x, y, z, r] of [[0.2, 6.3, 0.1, 1.5], ...ringed(6, 0.3, 0, i => 2.5 + (i % 2) * 0.75, i => 5 + (i % 3) * 0.32, i => 1.45 + (i % 2) * 0.12)]) tuft(shapes[6], [x, y, z], r * 1.12, 0.78, 7);
  shapes[0] = shapes[6];
  // a mango tree, a dark dome
  trunk(shapes[10], 0.3, 0, 2.6, 0, 0);
  for (const [x, y, z, r] of [[0, 6.5, 0, 1.5], ...ringed(5, 0.5, 0, () => 2.15, i => 3.6 + (i % 2) * 0.3, () => 1.55), ...ringed(4, 1.1, 0, () => 1.5, i => 5.3 + (i % 2) * 0.25, () => 1.45)]) tuft(shapes[10], [x, y, z], r * 1.12, 0.98, 7);
  // a banyan: a trunk as thick as a hut, roots let down round it, a crown like a hill
  trunk(shapes[11], 1.15, 0, 4.6, 0, 0);
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.35, x = Math.cos(a) * 3, z = Math.sin(a) * 3; for (const [dx, dz] of [[0.09, 0], [0, 0.09]]) { triangle(shapes[11], [x - dx, 0, z - dz], [x + dx, 0, z + dz], [x + dx, 5.4, z + dz], 0); triangle(shapes[11], [x - dx, 0, z - dz], [x + dx, 5.4, z + dz], [x - dx, 5.4, z - dz], 0); } }
  for (const [x, y, z, r] of [[0, 10.4, 0, 2], ...ringed(8, 0.2, 0, i => 5 + (i % 2) * 0.7, i => 6.1 + (i % 3) * 0.4, () => 1.95), ...ringed(6, 0.6, 0, () => 3, i => 8.7 + (i % 2) * 0.4, () => 2)]) tuft(shapes[11], [x, y, z], r * 1.16, 0.95, 7);
  // coconut palms, the tall one and the one of the avenues: a trunk that leans, fronds that rise, arch and hang
  const palm = (out, tall, lean, reach) => {
    trunk(out, 0.24, 0, tall * 0.5, 0, lean * 0.25); trunk(out, 0.18, tall * 0.5, tall, lean * 0.25, lean);
    for (let i = 0; i < 29; i += 2) {                   // every other one of the story's, as in its own light form
      const age = i / 28, a = i * 2.399 + 0.12, dx = Math.cos(a), dz = Math.sin(a), long = reach * (0.82 + 0.2 * Math.min(1, age * 4)), rise = 3.1 - age * 3.1, fall = 0.57 + age * 0.52;
      const at = t => [lean + dx * long * t * (1 - 0.12 * fall * t), tall + rise * t - fall * long * t * t * 0.5, dz * long * t * (1 - 0.12 * fall * t)], root = at(0), mid = at(0.5), tip = at(1);
      for (const side of [-1, 1]) { const edge = [mid[0] - dz * 0.5 * side, mid[1] - 0.42, mid[2] + dx * 0.5 * side]; triangle(out, root, edge, mid, 8); triangle(out, mid, edge, tip, 8); }
    }
  };
  palm(shapes[7], 10.2, 1.2, 4.3);
  shapes[1] = []; palm(shapes[1], 8.3, 1.05, 4.0);
  // the thorn trees of dry limestone: a short crooked trunk, a flat open crown
  trunk(shapes[8], 0.15, 0, 1.5, 0, 0.25); trunk(shapes[8], 0.1, 1.5, 2.8, 0.25, 0.7);
  for (const [x, y, z, r] of [[0.7, 3.2, 0, 1.45], [-0.7, 3.0, 0.7, 1.1], [1.7, 2.9, -0.9, 1.0]]) { const from = shapes[8].length; blob(shapes[8], [x, y, z], r, 0.36); for (let i = from + 6; i < shapes[8].length; i += 7) shapes[8][i] = 7; }
  for (const [x, y, z, r] of [[0, 0.42, 0, 0.7], [0.6, 0.3, 0.3, 0.45], [-0.45, 0.32, 0.4, 0.5]]) { const from = shapes[9].length; blob(shapes[9], [x, y, z], r, 0.7); for (let i = from + 6; i < shapes[9].length; i += 7) shapes[9][i] = 7; }      // and its scrub
  // Each city's own street trees, two forms each, where the district has street detail. Bali keeps
  // the trees above. A crown is [x, y, z, radius, squash].
  const tree = (stems, crowns) => {
    const out = [];
    for (const stem of stems) trunk(out, ...stem);
    for (const [x, y, z, r, squash] of crowns) blob(out, [x, y, z], r, squash);
    return new Float32Array(out);
  };
  const plane = [                                       // London plane: pale, mottled bark, high crown
    tree([[0.24, 0, 4.2, 0, 0, 9]], [[0, 5.6, 0, 1.6, 0.9], [1.05, 4.9, 0.5, 1.05, 0.9], [-0.95, 5.1, -0.6, 1.1, 0.85], [-0.2, 6.7, 0.4, 1.0, 0.85]]),
    tree([[0.22, 0, 3.9, 0, 0, 9]], [[0, 5.0, 0, 1.35, 1.1], [0.6, 6.2, -0.4, 1.05, 0.9], [-0.55, 6.4, 0.5, 0.95, 0.9], [0.1, 7.4, 0, 0.75, 0.9]]),
  ];
  const species = {
    paris: plane,
    london: plane,
    newyork: [
      tree([[0.18, 0, 3.2, 0, 0], [0.08, 3.2, 4.8, 0, 0.7], [0.08, 3.2, 4.9, 0, -0.7]],        // honey locust: flat, open tiers
           [[0, 5.5, 0, 1.45, 0.65], [1.35, 4.8, 0.3, 1.2, 0.6], [-1.25, 5.0, -0.4, 1.25, 0.6], [0.2, 4.4, -1.1, 0.95, 0.65], [-0.2, 4.6, 1.1, 0.95, 0.65]]),
      tree([[0.18, 0, 2.9, 0, 0]], [[0, 4.3, 0, 1.3, 1.35], [0.2, 5.6, 0.1, 0.8, 1.15]]),     // pear: a tight oval
    ],
    tokyo: [
      tree([[0.24, 0, 2.8, 0, 0], [0.1, 2.8, 4.8, 0, 0.75], [0.1, 2.8, 4.8, 0, -0.75]],        // zelkova: a vase
           [[0, 4.7, 0, 1.2, 0.75], [1.3, 5.2, 0.2, 1.1, 0.7], [-1.25, 5.3, -0.3, 1.15, 0.7], [0.1, 6.0, 0, 1.2, 0.65]]),
      tree([[0.2, 0, 2.4, 0, 0]], [[0, 3.3, 0, 1.25, 0.95], [0, 4.7, 0, 1.05, 0.95], [0, 5.9, 0, 0.82, 1.0], [0, 6.9, 0, 0.55, 1.2]]),   // ginkgo
    ],
  };
  return Object.assign(shapes.map(s => new Float32Array(s)), { species });
}

/// Districts with street-level detail so far (Batch 2, step 4): one per city, to be approved before
/// the others get it.
const STREET_PILOT = new Set(['Shibuya', 'LeMarais', 'MidtownManhattan', 'CityOfLondon', 'Canggu']);

// ---------------------------------------------------------------------------------- renderer

// The cinema pass, for the evening and the golden hour: what glows spills over its neighbours, the
// shadows cool, the highlights warm and the corners darken. By day the picture is left as it is.
const BRIGHT_FS = `#version 300 es
precision mediump float;
uniform sampler2D uSource;
uniform vec2 uStep;
uniform float uThreshold;
in vec2 vNdc;
out vec4 outColor;
void main() {
  vec2 uv = vNdc * 0.5 + 0.5;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec3 c = texture(uSource, uv + uStep * vec2(i < 2 ? -1.0 : 1.0, i == 0 || i == 2 ? -1.0 : 1.0)).rgb;
    sum += c * smoothstep(uThreshold, uThreshold + 0.28, max(c.r, max(c.g, c.b)));
  }
  outColor = vec4(sum * 0.25, 1.0);
}`;

const SPREAD_FS = `#version 300 es
precision mediump float;
uniform sampler2D uSource;
uniform vec2 uStep;
in vec2 vNdc;
out vec4 outColor;
void main() {
  vec2 uv = vNdc * 0.5 + 0.5;
  vec3 sum = texture(uSource, uv).rgb * 0.227;
  sum += (texture(uSource, uv + uStep * 1.385).rgb + texture(uSource, uv - uStep * 1.385).rgb) * 0.316;
  sum += (texture(uSource, uv + uStep * 3.231).rgb + texture(uSource, uv - uStep * 3.231).rgb) * 0.070;
  outColor = vec4(sum, 1.0);
}`;

// The picture as it is, laid on the page.
const PLAIN_FS = `#version 300 es
precision highp float;
uniform sampler2D uSource;
out vec4 fragColor;
void main() { fragColor = vec4(texelFetch(uSource, ivec2(gl_FragCoord.xy), 0).rgb, 1.0); }`;

// The finishing of the golden hour and the evening: bloom, a filmic roll-off, the colours of grade.js, then what a
// camera adds (colour fringes toward the edges, darker corners, grain).
const GRADE_FS = `#version 300 es
precision mediump float;
precision mediump sampler3D;
uniform sampler2D uSource, uGlow, uWide;
uniform sampler3D uLook;
uniform float uBloom, uVignette, uCurve, uFringe, uGrain, uSeed;
in vec2 vNdc;
out vec4 outColor;
void main() {
  vec2 uv = vNdc * 0.5 + 0.5, away = uv - 0.5;
  vec2 split = away * dot(away, away) * uFringe;                              // none in the middle
  vec3 c = vec3(texture(uSource, uv - split).r, texture(uSource, uv).g, texture(uSource, uv + split).b);
  c += (texture(uGlow, uv).rgb * 0.6 + texture(uWide, uv).rgb * 0.9) * uBloom * (1.0 - 0.85 * min(c, 1.0));      // it spills over what is dark: a lit wall does not whiten itself
  c = min(c, 0.72) + 0.28 * (1.0 - exp(-max(c - 0.72, 0.0) / 0.28));          // a soft shoulder instead of clipping
  c = mix(c, c * c * (3.0 - 2.0 * c), uCurve);                                // and a toe
  c = texture(uLook, c * (float(LUT_SIZE - 1) / float(LUT_SIZE)) + 0.5 / float(LUT_SIZE)).rgb;
  float edge = length(vNdc * vec2(0.82, 0.72));
  c *= 1.0 - uVignette * smoothstep(0.45, 1.25, edge);
  highp vec2 cell = floor(gl_FragCoord.xy * 0.5) + uSeed * vec2(17.0, 59.0);
  highp float grain = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
  outColor = vec4(c + (grain - 0.5) * uGrain * (1.0 - 0.5 * dot(c, vec3(0.299, 0.587, 0.114))), 1.0);
}`.replaceAll('LUT_SIZE', LUT);

// The Island Story after a few drinks: a soft blur, stronger toward the edges, a faint second picture that drifts slowly
// around the first, darker corners. Nothing flashes.
const HAZE_FS = `#version 300 es
precision highp float;
uniform sampler2D uSource;                                                    // worked out at half the size: a blur has no fine detail
uniform vec4 uHaze;                                                           // how much; the second picture's way; how far the blur reaches
uniform float uShape;
in vec2 vNdc;
out vec4 outColor;
vec3 blurred(vec2 uv, vec2 r) {
  return 0.25 * (texture(uSource, uv + r).rgb + texture(uSource, uv - r).rgb + texture(uSource, uv + vec2(r.x, -r.y)).rgb + texture(uSource, uv + vec2(-r.x, r.y)).rgb);
}
void main() {
  vec2 uv = vNdc * 0.5 + 0.5;
  float edge = length(vNdc * vec2(0.82, 0.72));
  vec2 r = vec2(uShape, 1.0) * uHaze.w * uHaze.x * (0.45 + 1.5 * edge);
  outColor = vec4(mix(blurred(uv, r), blurred(uv + uHaze.yz, r), 0.34 * uHaze.x), 1.0);
}`;
const DAZE_FS = `#version 300 es
precision mediump float;
uniform sampler2D uSource;
uniform float uAmount;
in vec2 vNdc;
out vec4 outColor;                                                            // laid over the sharp picture
void main() {
  float edge = length(vNdc * vec2(0.82, 0.72));
  outColor = vec4(texture(uSource, vNdc * 0.5 + 0.5).rgb * (1.0 - 0.6 * uAmount * smoothstep(0.35, 1.2, edge)), min(1.0, uAmount * 1.7));
}`;

// The Island Story after a bad shock: the colour goes, the picture darkens towards its corners, and both come back. It is
// never black, and it comes and goes once.
const PALL_FS = `#version 300 es
precision mediump float;
uniform sampler2D uSource;
uniform float uAmount;
in vec2 vNdc;
out vec4 outColor;
void main() {
  vec3 c = texture(uSource, vNdc * 0.5 + 0.5).rgb;
  float grey = dot(c, vec3(0.30, 0.59, 0.11)), edge = smoothstep(0.35, 1.2, length(vNdc * vec2(0.82, 0.72)));
  outColor = vec4(mix(c, vec3(grey), uAmount) * (1.0 - uAmount * (0.16 + 0.44 * edge)), 1.0);
}`;

/// Hot air near the ground, far away: pale ripples that climb over a band around the horizon, only where what is drawn lies
/// beyond uFar. Laid over the picture, never read back from it: copying the screen cost ten times as much.
const SWELTER_VS = `#version 300 es
uniform float uFar;
out vec2 vNdc;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0;
  vNdc = p;
  gl_Position = vec4(p, uFar, 1.0);
}`;
const SWELTER_FS = `#version 300 es
precision highp float;
uniform vec4 uBand;                      // from and to, in the picture (0 to 1); how much; the time
uniform vec3 uTint;
uniform float uShape;
in vec2 vNdc;
out vec4 outColor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  float f = (vNdc.y * 0.5 + 0.5 - uBand.x) / (uBand.y - uBand.x), k = smoothstep(0.0, 0.42, f) * (1.0 - smoothstep(0.5, 1.0, f));
  float x = (vNdc.x * 0.5 + 0.5) * uShape, t = uBand.w;
  float bend = soft(vec2(x * 9.0, f * 3.0 - t * 0.9)) - 0.5;
  float a = soft(vec2(x * 26.0 + bend * 3.0, f * 15.0 - t * 3.1 + bend * 5.0)), b = soft(vec2(x * 61.0 - bend * 4.0, f * 31.0 - t * 5.2));
  outColor = vec4(uTint, k * uBand.z * (0.05 + 0.34 * smoothstep(0.42, 0.92, a * 0.7 + b * 0.3)));
}`;

export const GRADES = {                 // bloom threshold, bloom, vignette, contrast, colour fringes, grain
  evening: [0.64, 0.80, 0.36, 0.18, 0.008, 0.040],
  golden: [0.82, 0.45, 0.26, 0.14, 0.006, 0.028],
  dawn: [0.86, 0.40, 0.18, 0.10, 0.004, 0.018],
};

/// Copies of a shape, seven numbers each and the first three their place, sorted by squares of `size` metres: { data, parts }, a part
/// being { start, count, min, max }: `pad` metres of room round its copies, `top` above them.
export function squared(list, size, pad, top) {
  const n = list.length / 7, cells = new Map(), of = new Uint32Array(n), counts = [];
  for (let i = 0, k = 0; i < n; i++, k += 7) {
    const key = Math.floor(list[k] / size) * 1048576 + Math.floor(list[k + 2] / size); let c = cells.get(key);
    if (c === undefined) { cells.set(key, c = counts.length); counts.push(0); }
    of[i] = c; counts[c]++;
  }
  const data = new Float32Array(list.length), next = new Uint32Array(counts.length), box = new Float64Array(counts.length * 6); let from = 0;
  const parts = counts.map((count, c) => { const start = from; next[c] = start * 7; from += count; box.fill(Infinity, c * 6, c * 6 + 3); box.fill(-Infinity, c * 6 + 3, c * 6 + 6); return { start, count, min: null, max: null }; });
  for (let i = 0, k = 0; i < n; i++, k += 7) {
    const c = of[i], b = c * 6, at = next[c], x = list[k], y = list[k + 1], z = list[k + 2]; next[c] += 7;
    data[at] = x; data[at + 1] = y; data[at + 2] = z; data[at + 3] = list[k + 3]; data[at + 4] = list[k + 4]; data[at + 5] = list[k + 5]; data[at + 6] = list[k + 6];
    if (x < box[b]) box[b] = x; if (y < box[b + 1]) box[b + 1] = y; if (z < box[b + 2]) box[b + 2] = z;
    if (x > box[b + 3]) box[b + 3] = x; if (y > box[b + 4]) box[b + 4] = y; if (z > box[b + 5]) box[b + 5] = z;
  }
  parts.forEach((p, c) => { const b = c * 6; p.min = [box[b] - pad, box[b + 1] - pad, box[b + 2] - pad]; p.max = [box[b + 3] + pad, box[b + 4] + top, box[b + 5] + pad]; });
  return { data, parts };
}

/// How high the land goes on past the relief: as low as it is at its edge. In the mountains the far distance lay a kilometre below, a dark band under the sky.
export function edgeOf({ grid: [nx, nz], heights }) {
  let low = Infinity; const look = k => { if (heights[k] < low) low = heights[k]; };
  for (let i = 0; i < nx; i++) { look(i); look((nz - 1) * nx + i); } for (let j = 0; j < nz; j++) { look(j * nx); look(j * nx + nx - 1); }
  return Math.max(0, low * 0.1);
}

const GROUND_OWN = ['scene', 'field', 'refined', 'boards', 'wild', 'rock', 'breakers', 'trafficSource'];      // what goes with the ground one is on; the rest is the game's
export class Renderer {
  constructor(canvas, tier = {}) {
    this.tier = tier;
    // on a computer everything is drawn off the screen first, by day too: the page's own picture then needs neither samples nor depth, a hundred megabytes or two
    this.aloof = tier.name === 'desktop'; const antialias = !this.aloof && (tier.antialias ?? true);
    const gl = canvas.getContext('webgl2', { antialias, depth: !this.aloof, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    this.canvas = canvas;
    this.stats = { draws: 0, tris: 0, memBytes: 0 };
    this.init();
  }

  init() {
    const gl = this.gl;
    this.compiled = new Map(); this.surfs = false; this.lasting = false; this.greenery = null;
    this.layer = null; this.crew = null; this.ownPeople = false; this.lanterns = null; this.wild = null; this.field = null; this.refined = null; this.boards = null; this.rides = null; this.rock = null; this.breakers = null;      // whatever was added to the old context is gone with it
    this.programs = {
      building: this.program(BUILDING_VS, BUILDING_FS),
      ground: this.program(GROUND_VS, GROUND_FS),
      groundRelief: this.program(RELIEF_VS(GROUND_VS), GROUND_FS),
      water: this.program(GROUND_VS, WATER_FS),
      tree: this.program(TREE_VS, TREE_FS),
      mover: this.program(MOVER_VS, MOVER_FS),
      drone: this.program(DRONE_VS, COMMON + DRONE_FS),
      blob: this.program(BLOB_VS, BLOB_FS),
      glow: this.program(GLOW_VS, GLOW_FS),
      beam: this.program(BEAM_VS, BEAM_FS),
      sky: this.program(SKY_VS, SKY_FS),
      shadow: this.program(SHADOW_VS, EMPTY_FS),
      shadowRelief: this.program(RELIEF_SHADOW_VS, EMPTY_FS),
      treeShadow: this.program(TREE_SHADOW_VS, EMPTY_FS),
      mark: this.program(MARK_VS, MARK_FS),
      plan: this.program(PLAN_VS, MARK_FS),
      planFan: this.program(PLAN_FAN_VS, MARK_FS),
      planTree: this.program(PLAN_TREE_VS, MARK_FS),
      planProp: this.program(PLAN_PROP_VS, MARK_FS),
      planFill: this.program(SKY_VS, MARK_FS),
      blur: this.program(SKY_VS, BLUR_FS),
      bright: this.program(SKY_VS, BRIGHT_FS),
      spread: this.program(SKY_VS, SPREAD_FS),
      grade: this.program(SKY_VS, GRADE_FS),
    };
    this.film = null; this.pall = 0; this.palled = null; this.haze = null; this.hazed = null; this.shimmer = null;
    this.surfaces = null;
    this.looks = {};
    // The evening's own shaders, compiled the first time it falls: by day the shaders do not carry its code.
    this.night = {
      building: [BUILDING_VS, BUILDING_FS], ground: [GROUND_VS, GROUND_FS], groundRelief: [RELIEF_VS(GROUND_VS), GROUND_FS],
      tree: [TREE_VS, TREE_FS], mover: [MOVER_VS, MOVER_FS],
    };
    const largest = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.broadLargest = Math.min(this.tier.shadowBroad || 4096, largest);
    this.broad = this.shadowBuffer(this.tier.shadowTexel ? 1024 : this.broadLargest);    // the whole district
    this.close = this.shadowBuffer(Math.min(this.tier.shadowClose || 2048, largest));    // around the point of view
    this.planLargest = Math.min(2048, largest);

    const upload = data => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return { buffer, count: data.length / 7 };
    };
    const trees = treeShapes();
    this.shapes = trees.map(upload);
    this.species = Object.fromEntries(Object.entries(trees.species).map(([city, list]) => [city, list.map(upload)]));
    this.islandShapes = Object.fromEntries(Object.entries(islandShapes()).map(([name, data]) => [name, upload(data)]));
    this.kitShapes = Object.fromEntries(Object.entries(kitShapes()).map(([name, tiers]) => [
      name,
      Object.fromEntries(Object.entries(tiers).map(([lod, data]) => [lod, upload(data)])),
    ]));
    this.upload = upload;
    this.movers = new Map();               // city -> its vehicles, people and boats
    const corner = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corner);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    this.corner = corner;

    // the drone and the one patch of shade it casts, kept from one district to the next
    const still = setup => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      setup();
      gl.bindVertexArray(null);
      return vao;
    };
    this.drone = Object.fromEntries(Object.entries(droneShapes()).map(([name, data]) => {
      const shape = upload(data);
      return [name, { vao: still(() => this.shape(shape)), count: shape.count }];
    }));
    const shade = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, shade);
    gl.bufferData(gl.ARRAY_BUFFER, FLOATS * 4, gl.DYNAMIC_DRAW);
    this.droneShade = { buffer: shade, vao: still(() => {
      gl.bindBuffer(gl.ARRAY_BUFFER, corner);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, shade);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, FLOATS * 4, 0); gl.vertexAttribDivisor(3, 1);
      gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 2, gl.FLOAT, false, FLOATS * 4, 16); gl.vertexAttribDivisor(4, 1);
    }) };
    this.scene = null;
    this.plan = null;
  }

  /// A phone sizes the map of the whole district to it: the same metres a texel everywhere, not the same
  /// count of texels, so that a small district does not spend 8 MB on shadows finer than a big one's.
  fitBroad(span) {
    if (!this.tier.shadowTexel) return;
    let size = this.broadLargest;
    while (size > 1024 && span / (size / 2) <= this.tier.shadowTexel) size /= 2;
    if (size === this.broad.size) return;
    const gl = this.gl;
    gl.deleteTexture(this.broad.map);
    gl.deleteFramebuffer(this.broad.target);
    this.broad = this.shadowBuffer(size);
  }

  shadowBuffer(size) {
    const gl = this.gl, map = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT16, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    const target = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { map, target, size };
  }

  /// Compiled once for the same text: the next ground asks for the same ones.
  program(vs, fs) {
    const known = this.compiled.get(vs + '\0' + fs); if (known) return known;
    const gl = this.gl, program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        throw new Error('shader: ' + gl.getShaderInfoLog(shader));
      }
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error('link: ' + gl.getProgramInfoLog(program));
    }
    const cache = new Map(), made = { program, at: name => cache.has(name) ? cache.get(name)
                                                             : cache.set(name, gl.getUniformLocation(program, name)).get(name) };
    this.compiled.set(vs + '\0' + fs, made);                  // once for all the grounds one crosses
    return made;
  }

  /// The ground and the water of a town on an open beach: the same shaders, with the code for it. `on`: `'cliff'` where there is no beach.
  surf(on = true) {
    if (this.surfs === on) return;
    this.surfs = on;
    const kinds = { ground: on === 'cliff' ? forCliff : on ? forSurf : fs => fs, water: on ? forSurf : fs => fs };
    for (const [name, vs, fs] of [['ground', GROUND_VS, GROUND_FS], ['groundRelief', RELIEF_VS(GROUND_VS), GROUND_FS], ['water', GROUND_VS, WATER_FS]]) {
      const its = name === 'water' ? kinds.water : kinds.ground; this.programs[name] = this.program(vs, its(fs));
      if (this.night[name]) this.night[name] = [vs, its(fs)];
      delete this.programs[name + 'Night'];
    }
  }

  buffer(target, data, usage) {
    const gl = this.gl, buffer = gl.createBuffer();
    gl.bindBuffer(target, buffer);
    gl.bufferData(target, data, usage || gl.STATIC_DRAW);
    if (this.lasting) return buffer;                          // of the game itself, not of this ground
    this.scene.owned.push(buffer);
    this.scene.gpuBytes = (this.scene.gpuBytes || 0) + (data?.byteLength || 0);
    return buffer;
  }

  /// The relief as strips over a grid of heights, in tiles that share one index buffer; a tile is a
  /// run of rows, and the last may be shorter (it uses the start of the same indices, up to the
  /// end of its last strip).
  relief({ grid, heights, rows, indices }) {
    const gl = this.gl, [nx, nz] = grid;
    gl.bindVertexArray(null);
    const heightBuffer = this.buffer(gl.ARRAY_BUFFER, heights), indexBuffer = this.buffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    const tiles = [];
    for (let first = 0; first < nz - 1;) {
      const count = Math.min(rows, nz - first);
      const bands = [];                                 // of sixteen rows, with how low and how high the land goes there: only those in view are drawn
      for (let r = 0; r < count - 1; r += 16) {
        const to = Math.min(count - 1, r + 16); let low = Infinity, high = -Infinity;
        for (let k = (first + r) * nx; k < (first + to + 1) * nx; k++) { const h = heights[k]; if (h < low) low = h; if (h > high) high = h; }
        bands.push({ from: r, to, min: [grid[2], low * 0.1 - 0.5, grid[3] + (first + r) * grid[4]], max: [grid[2] + (nx - 1) * grid[4], high * 0.1 + 0.5, grid[3] + (first + to) * grid[4]] });
      }
      tiles.push({
        row: first, bands,
        count: (count - 1) * (nx * 2 + 2) - 2,
        vao: this.array(() => {
          gl.bindBuffer(gl.ARRAY_BUFFER, heightBuffer);
          gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 1, gl.SHORT, false, 0, first * nx * 2);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
        }),
      });
      first += count - 1;
    }
    const texture = gl.createTexture();                 // the same heights for what grows on them (field.js)
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, texture); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16I, nx, nz, 0, gl.RED_INTEGER, gl.SHORT, heights); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, gl.NEAREST);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE0);
    return { start: Float32Array.of(grid[2], grid[3], grid[4], nx), tiles, texture, heights, rows: nz };
  }

  /// How low and how high the land goes in the square from (x, z), `side` metres wide.
  rise(x, z, side) {
    const land = this.scene?.relief; if (!land) return [0, 0];
    const [x0, z0, step, nx] = land.start, i0 = Math.floor((x - x0) / step), j0 = Math.floor((z - z0) / step), i1 = Math.ceil((x + side - x0) / step), j1 = Math.ceil((z + side - z0) / step); let low = Infinity, high = -Infinity;
    for (let j = Math.max(0, j0); j <= Math.min(land.rows - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(nx - 1, i1); i++) { const h = land.heights[j * nx + i] * 0.1; if (h < low) low = h; if (h > high) high = h; }
    return low > high ? [0, 0] : [low, high];
  }

  /// The closer ground at the edge of a cliff (cliffs.js), laid out like the flat layers.
  closer({ vertices, indices }) {
    const gl = this.gl;
    this.programs.shadowCloser ||= this.program(SHADOW_AT_VS, EMPTY_FS);
    return { count: indices.length, vao: this.array(() => {
      this.buffer(gl.ARRAY_BUFFER, vertices);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, false, 24, 20);
      this.buffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    }) };
  }

  /// The picture of what the open country is (country.js): one byte a dot, read as it is.
  cover({ size, box, map }) {
    const gl = this.gl, texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, size, size);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, size, size, gl.RED, gl.UNSIGNED_BYTE, map); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.activeTexture(gl.TEXTURE0);
    return { texture, box: new Float32Array(box) };
  }

  array(setup) {
    const gl = this.gl, vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    setup();
    gl.bindVertexArray(null);
    this.scene.arrays.push(vao);
    return vao;
  }

  unload() {
    const gl = this.gl;
    if (!this.scene) return;
    this.scene.owned.forEach(b => gl.deleteBuffer(b));
    this.scene.arrays.forEach(a => gl.deleteVertexArray(a));
    this.scene.textures.forEach(t => gl.deleteTexture(t));
    this.field = this.refined = this.boards = this.wild = this.rock = this.breakers = null; this.surf(false);
    if (this.scene.info) gl.deleteTexture(this.scene.info);
    if (this.scene.cover) gl.deleteTexture(this.scene.cover.texture);
    if (this.scene.relief) gl.deleteTexture(this.scene.relief.texture);
    this.scene = null;
  }

  /// Works on another ground for the time of `fn`, the one in view untouched: the next one is made ready piece by piece
  /// between two pictures. `next`: what belongs to it, { scene, field, … }, filled in as it goes.
  aside(next, fn) {
    const own = Object.fromEntries(GROUND_OWN.map(k => [k, this[k]])), surfs = this.surfs;
    for (const k of GROUND_OWN) this[k] = next[k] || null;
    this.elsewhere = true;
    try { return fn(); } finally { for (const k of GROUND_OWN) next[k] = this[k]; Object.assign(this, own); this.elsewhere = false; this.surf(surfs); }
  }

  /// What was made aside is not wanted after all.
  discard(next) { this.aside(next, () => this.unload()); }

  /// What was made aside takes the place of what is in view.
  take(next) {
    this.unload();
    for (const k of GROUND_OWN) this[k] = next[k] || null;
    this.surf(this.breakers?.kind || false);
    this.applyLighting(this.goldenHour);
    this.castShadows(this.scene.bounds);
    this.scene.nearAt = null;
  }

  load(district, moodName, city, id) {
    const gl = this.gl;
    if (!this.elsewhere) this.unload();
    const profile = getLookProfile(city, id);
    const mood = profile.atmosphere.moodOverride || MOODS[moodName] || MOODS[profile.atmosphere.mood] || MOODS.shibuyaNeon;
    const scene = this.scene = {
      owned: [], arrays: [], textures: [], city: CITY_CODE[city] ?? 0, street: STREET_PILOT.has(id), sun: [0, 1, 0], profile, bounds: district.sunlit || district.bounds, mood,
      sunColor: [1, 1, 1], zenith: [0, 0, 0], horizon: [0, 0, 0], bounce: [0, 0, 0], landColor: srgb(mood.land),
      deep: srgb(profile.palette.water[0]), shallow: srgb(profile.palette.water[1]),
      foam: city === 'denpasar' ? 1 : 0, fields: PADDIES[id] || 0,
      look: {
        wallA: hexRgb(profile.palette.wallA), wallB: hexRgb(profile.palette.wallB),
        stone: hexRgb(profile.palette.stone), trim: hexRgb(profile.palette.trim),
        glass: hexRgb(profile.palette.glass), awning: hexRgb(profile.facade.awning),
        foliageA: hexRgb(profile.vegetation.foliageA), foliageB: hexRgb(profile.vegetation.foliageB),
        depthTint: hexLinear(profile.atmosphere.depthTint || mood.horizon),
        depth: [profile.atmosphere.depthDensity ?? 0.00024, 0.008],
        facade: [profile.facade.weathering, profile.facade.wetness, profile.facade.cornice, profile.facade.reflectivity],
        atmo: [profile.facade.emissive, profile.atmosphere.contrast, profile.atmosphere.hazeWarmth, profile.street.cobble],
        street: [profile.street.curb, profile.atmosphere.cloudCover, profile.signature?.neonRain ?? 0],
      },
    };
    this.applyLighting(this.goldenHour);
    const bounds = district.bounds;
    const wet = district.water.rings.length > 1;
    // rivers lie below the quays; beaches meet the sea at ground level
    scene.wetMode = !wet ? 0 : district.relief ? 3 : district.water.quays && city !== 'denpasar' ? 1 : 2;

    const corners = district.pick.coords;
    scene.reach = new Float32Array(WAYS.map(([x, z]) => {
      let far = -1e9;
      for (let i = 0; i < corners.length; i += 2) far = Math.max(far, corners[i] * x + corners[i + 1] * z);
      return far;
    }));

    const upload = chunk => {
      let indices;
      const vao = this.array(() => {
        this.buffer(gl.ARRAY_BUFFER, chunk.vertices);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, false, 24, 0);
        gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 1, gl.UNSIGNED_SHORT, false, 24, 6);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 24, 8);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.SHORT, false, 24, 12);
        gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, false, 24, 16);
        gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 24, 20);
        indices = this.buffer(gl.ELEMENT_ARRAY_BUFFER, chunk.indices);
      });
      const wide = chunk.indices instanceof Uint32Array;
      return { vao, indices, count: chunk.indices.length, min: chunk.min, max: chunk.max,
               type: wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, bytes: wide ? 4 : 2, reach: chunk.reach || DETAIL_RANGE, from: chunk.from || 0, flat: !!chunk.flat, solid: !!chunk.solid,
               origin: new Float32Array(chunk.origin), scale: new Float32Array(chunk.scale) };
    };
    scene.chunks = district.chunks.map(upload);
    // street furniture, drawn only nearby; with street detail, the kerbs and the paint beside them
    scene.details = [...district.details, ...(scene.street ? district.kerbs || [] : [])].map(upload);

    const groundVao = (vertices, indices) => this.array(() => {
      this.buffer(gl.ARRAY_BUFFER, vertices);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, false, 24, 20);
      this.buffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    });
    // the flat layers come in parts of 16-bit indices, to be drawn in order
    scene.ground = district.ground.parts.map(part => ({
      vao: this.array(() => {
        this.buffer(gl.ARRAY_BUFFER, part.vertices);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 12);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, false, 24, 20);
        this.buffer(gl.ELEMENT_ARRAY_BUFFER, part.indices);
      }),
      count: part.indices.length,
      type: part.indices instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT,
    }));
    scene.relief = district.relief && this.relief(district.relief);
    scene.closer = district.closer && this.closer(district.closer);
    scene.cover = district.cover && this.cover(district.cover);

    const pad = 6000, x0 = bounds.minX - pad, x1 = bounds.maxX + pad, z0 = bounds.minZ - pad, z1 = bounds.maxZ + pad;
    const sheet = y => {
      const land = new ArrayBuffer(4 * 24), f32 = new Float32Array(land), u8 = new Uint8Array(land);
      [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach((p, i) => {
        f32.set([p[0], y, p[1], p[0], p[1]], i * 6);
        u8[i * 24 + 20] = 19;
      });
      return groundVao(land, new Uint32Array([0, 2, 1, 0, 3, 2]));
    };
    scene.land = sheet(district.relief ? edgeOf(district.relief) - 2 : 0);
    scene.sea = wet && sheet(district.relief ? 0 : WATER_LEVEL);

    // trees, grouped by shape so each shape is one instanced draw
    const byType = this.shapes.map(() => []);
    const t = district.trees;
    for (let i = 0; i < t.length; i += 7) byType[t[i + 5]].push(t[i], t[i + 1], t[i + 2], t[i + 3], t[i + 4], t[i + 5], t[i + 6]);
    scene.plants = byType.slice(3, 6).map((list, i) => this.squares(this.shapes[i + 3], list, 240)).filter(Boolean);
    scene.canopy = byType.slice(6).map((list, i) => this.squares(this.shapes[i + 6], list, 280, 12, 22)).filter(Boolean);        // as wide and as high as the largest banyan and the tallest palm
    scene.props = Object.entries(district.props || {}).map(([name, list]) => {
      const group = this.squares(this.islandShapes[name], list, 260);
      if (group) group.name = name;
      if (group) group.onPlan = name.startsWith('temple');       // yards where a temple stands are built ground, like those of houses
      return group;
    }).filter(Boolean);
    const street = STREET_PILOT.has(id);
    scene.kit = Object.entries(district.kit || {}).map(([name, list]) => {
      const shapes = (street && this.kitShapes[`${name}_${city}`]) || this.kitShapes[name];
      const group = shapes && this.squares(shapes.near, list, 260);
      return group && Object.assign(group, { name, shapes, stretch: name === 'cable' ? 1 : 0 });
    }).filter(Boolean).sort((a, b) => a.stretch - b.stretch);
    // broadleaf, palm, conifer; with street detail the broadleaf are the city's two kinds, each tree
    // taking one by its own draw
    const species = (street && this.species[city]) || [this.shapes[0]];
    const broadleaf = species.map(() => []);
    for (let i = 0; i < byType[0].length; i += 7) broadleaf[Math.floor(byType[0][i + 6] * species.length) % species.length].push(...byType[0].slice(i, i + 7));
    const standing = [...species.map((shape, k) => [shape, broadleaf[k]]), [this.shapes[1], byType[1]], [this.shapes[2], byType[2]]];
    scene.trees = standing.map(([shape, list]) => this.squares(shape, list, 320, 8, 16)).filter(Boolean);

    // street lamps light the ground around them by evening
    const posts = district.kit?.lamp || [];
    scene.lamps = [];
    for (let i = 0; i < posts.length; i += 7) scene.lamps.push([posts[i], posts[i + 1] + 4.6 * posts[i + 3], posts[i + 2], 16]);
    for (const { at, base, lamps, tint, reach } of district.rooms || []) scene.lamps.push([at[0], base + at[6] - 0.6, at[1], reach || 7, tint], ...(lamps || []).map(([x, z, y, own]) => [x, base + y, z, 4.5, own || tint]));       // an open shop of the story lights the street before it
    for (const { lamps } of district.lots || []) scene.lamps.push(...lamps);          // the masts of a car park
    scene.traffic = null;
    this.drawPlan(district);
    this.castShadows(scene.bounds);
  }

  /// The sixteen lamps nearest the point of view: story lanterns first, then street lamps.
  nearLamps(frame) {
    const scene = this.scene;
    if (!this.evening) return 0;
    const at = frame.focus || { x: frame.eye[0], z: frame.eye[2] }, last = scene.lampsAt;
    if (!last || last.lanterns !== this.lanterns || Math.hypot(at.x - last.x, at.z - last.z) > 3) {
      const own = this.lanterns || [];
      const near = [...own, ...scene.lamps].map(l => [Math.hypot(l[0] - at.x, l[2] - at.z) - (own.includes(l) ? 25 : 0), l])
        .sort((a, b) => a[0] - b[0]).slice(0, 16);
      const data = new Float32Array(64), tints = new Float32Array(48);
      near.forEach(([, l], i) => { for (let k = 0; k < 4; k++) data[i * 4 + k] = l[k]; tints.set(l[4] || LAMP, i * 3); });
      scene.lampsAt = { x: at.x, z: at.z, lanterns: this.lanterns, data, tints, count: near.length };
    }
    return scene.lampsAt.count;
  }

  applyLighting(golden) {
    const scene = this.scene;
    if (!scene) return;
    const mood = scene.mood, prof = scene.profile, evening = this.evening, name = evening ? 'evening' : golden ? scene.low || 'golden' : null, low = LOW[scene.low || 'golden'];
    const elev = evening ? 38 : golden ? low.elevation : mood.elevation;
    const azim = evening ? 128 : golden ? low.azimuth : mood.azimuth;
    const e = elev * Math.PI / 180, a = azim * Math.PI / 180;
    scene.sun = [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
    scene.sunColor = linear(evening ? '#93a9e8' : golden ? low.sun : mood.sun).map(v => v * (evening ? 0.3 : golden ? low.force : 1.15));   // by evening: the moon
    const air = golden && !evening ? low.air : 1;
    scene.zenith = linear(evening ? '#1d3372' : golden ? low.zenith : mood.zenith).map(v => v * air);
    scene.horizon = linear(evening ? '#8272ae' : golden ? low.horizon : mood.horizon).map(v => v * air);
    scene.bounce = linear(evening ? '#6c4b50' : golden ? low.bounce : mood.bounce).map(v => v * air);
    const sky = scene.painting = name ? SKIES[name] : null;
    scene.skyTop = sky ? sky.top : scene.zenith;
    scene.skyMid = sky ? sky.mid : scene.zenith;
    scene.skyLow = sky ? sky.low : scene.horizon;
    scene.away = sky ? sky.away : AWAY;
    scene.look.depth = [(prof.atmosphere.depthDensity ?? 0.00024) * (sky ? sky.haze : 1), 0.008];     // thicker air at dusk
    scene.fill = scene.profile.atmosphere.fill || 0;
    scene.look.atmo[0] = golden ? Math.max(prof.facade.emissive, 0.72) : prof.facade.emissive;
    scene.look.atmo[2] = golden ? Math.max(prof.atmosphere.hazeWarmth, 0.42) : prof.atmosphere.hazeWarmth;
    scene.look.depthTint = evening ? hexLinear('#413b78') : golden ? hexLinear(low.tint) : hexLinear(prof.atmosphere.depthTint || mood.horizon);
  }

  setGoldenHour(enabled) { this.setAmbiance(enabled ? 'golden' : 'day'); }

  /// 'day', 'golden' or 'evening'.
  setAmbiance(name) {
    this.goldenHour = name === 'golden';
    this.evening = name === 'evening';
    if (!this.scene) return;
    this.applyLighting(this.goldenHour);
    this.castShadows(this.scene.bounds);
    this.scene.nearAt = null;
  }

  /// The off-screen picture the cinema pass works from, sized to the canvas.
  filmBuffers() {
    const gl = this.gl, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    if (this.film && this.film.w === w && this.film.h === h) return this.film;
    this.dropFilm();
    const picture = (width, height) => {
      const map = gl.createTexture(), target = gl.createFramebuffer();
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, map);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0);
      return { map, target, width, height };
    };
    // dense screens hide the stair steps by themselves, and samples cost memory a phone does not have
    const dense = w / (this.canvas.clientWidth || w);
    const samples = this.tier.antialias === false || dense >= 2.4 ? 0 : Math.min(dense >= 1.4 ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES));
    const stored = format => {
      const buffer = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h);
      return buffer;
    };
    const colour = stored(gl.RGBA8), depth = stored(gl.DEPTH_COMPONENT24), target = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, colour);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    const quarter = [Math.max(1, w >> 2), Math.max(1, h >> 2)], eighth = [Math.max(1, w >> 3), Math.max(1, h >> 3)];
    this.film = { w, h, target, colour, depth, flat: picture(w, h), a: picture(...quarter), b: picture(...quarter), c: picture(...eighth), d: picture(...eighth) };
    gl.activeTexture(gl.TEXTURE0);
    return this.film;
  }

  dropFilm() {
    const gl = this.gl, film = this.film;
    if (!film) return;
    gl.deleteFramebuffer(film.target); gl.deleteRenderbuffer(film.colour); gl.deleteRenderbuffer(film.depth);
    for (const p of [film.flat, film.a, film.b, film.c, film.d]) { gl.deleteTexture(p.map); gl.deleteFramebuffer(p.target); }
    this.film = null;
  }

  lookTexture(mood) {
    const gl = this.gl, texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE10);
    gl.bindTexture(gl.TEXTURE_3D, texture);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, LUT, LUT, LUT, 0, gl.RGBA, gl.UNSIGNED_BYTE, paintLook(mood));
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_3D, name, value);
    return texture;
  }

  develop(film) {
    const gl = this.gl, day = !this.evening && !this.goldenHour, mood = this.evening ? 'evening' : this.scene.low || 'golden', [threshold, bloom, vignette, curve, fringe, grain] = GRADES[mood];
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, film.target);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, film.flat.target);
    gl.blitFramebuffer(0, 0, film.w, film.h, 0, 0, film.w, film.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(false);
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE5);
    const pass = (program, from, to, set) => {
      gl.useProgram(program.program);
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.target);
      gl.viewport(0, 0, to.width, to.height);
      gl.bindTexture(gl.TEXTURE_2D, from.map);
      gl.uniform1i(program.at('uSource'), 5);
      set(program);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.stats.draws++; this.stats.tris++;
    };
    if (day) {                                                       // nothing is done to it by day
      pass(this.programs.plain ||= this.program(SKY_VS, PLAIN_FS), film.flat, { target: null, width: film.w, height: film.h }, () => {});
      gl.activeTexture(gl.TEXTURE0); gl.depthMask(true); return;
    }
    const { bright, spread, grade } = this.programs;
    const along = (x, y) => p => gl.uniform2f(p.at('uStep'), x, y);
    pass(bright, film.flat, film.a, p => { gl.uniform2f(p.at('uStep'), 1 / film.w, 1 / film.h); gl.uniform1f(p.at('uThreshold'), threshold); });
    pass(spread, film.a, film.b, along(1 / film.a.width, 0));
    pass(spread, film.b, film.a, along(0, 1 / film.a.height));
    pass(spread, film.a, film.c, along(1.5 / film.c.width, 0));
    pass(spread, film.c, film.d, along(0, 1.5 / film.d.height));
    gl.useProgram(grade.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, film.w, film.h);
    [[5, film.flat, 'uSource'], [6, film.a, 'uGlow'], [7, film.d, 'uWide']].forEach(([unit, from, name]) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, from.map);
      gl.uniform1i(grade.at(name), unit);
    });
    gl.activeTexture(gl.TEXTURE10);
    gl.bindTexture(gl.TEXTURE_3D, this.looks[mood] ||= this.lookTexture(mood));
    gl.uniform1i(grade.at('uLook'), 10);
    gl.uniform1f(grade.at('uBloom'), bloom);
    gl.uniform1f(grade.at('uVignette'), vignette);
    gl.uniform1f(grade.at('uCurve'), curve);
    gl.uniform1f(grade.at('uFringe'), fringe);
    gl.uniform1f(grade.at('uGrain'), grain);
    gl.uniform1f(grade.at('uSeed'), this.grainSeed = ((this.grainSeed || 0) + 1) % 64);     // the grain moves with the picture
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.stats.draws++; this.stats.tris++;
    gl.activeTexture(gl.TEXTURE0);
    gl.depthMask(true);
  }

  /// The air that shimmers over hot ground, `amount` 0 to 1, beyond forty metres only. Not a program before the first hot day.
  swelter({ amount }, frame) {
    const gl = this.gl, h = gl.drawingBufferHeight, w = gl.drawingBufferWidth, m = frame.viewProj, [x, y, z] = frame.eye;
    const l = Math.hypot(m[3], m[11]); if (l < 0.3) return;                      // looking straight down
    const put = d => { const X = x + m[3] / l * d, Z = z + m[11] / l * d, q = m[3] * X + m[7] * y + m[11] * Z + m[15]; return [(m[1] * X + m[5] * y + m[9] * Z + m[13]) / q, (m[2] * X + m[6] * y + m[10] * Z + m[14]) / q]; };
    const middle = put(4000)[0] * 0.5 + 0.5, from = middle - 0.055, to = middle + 0.03;
    if (to < 0 || from > 1) return;
    const p = this.programs.swelter ||= this.program(SWELTER_VS, SWELTER_FS);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.max(0, Math.floor(from * h)), w, Math.ceil((to - from) * h));
    gl.bindVertexArray(null);
    gl.useProgram(p.program);
    gl.uniform1f(p.at('uFar'), put(40)[1]);
    gl.uniform1f(p.at('uShape'), w / h);
    gl.uniform3f(p.at('uTint'), 1.0, 0.965, 0.88);
    gl.uniform4f(p.at('uBand'), from, to, amount, (performance.now() / 1000) % 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
    this.stats.draws++; this.stats.tris++;
  }

  /// The last passes of a visitor who drank: `amount` 0 to 1, `time` in seconds. Not a pass, a texture or a program before that.
  /// The picture is copied, blurred at half its size, and laid back over the sharp one.
  blear(amount, time) {
    const gl = this.gl, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1);
    const haze = this.programs.haze ||= this.program(SKY_VS, HAZE_FS), daze = this.programs.daze ||= this.program(SKY_VS, DAZE_FS);
    if (this.hazed && (this.hazed.w !== w || this.hazed.h !== h)) this.dropHaze();
    gl.activeTexture(gl.TEXTURE5);
    if (!this.hazed) {
      const picture = (format, width, height) => {
        const map = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, map);
        gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
        for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
        return map;
      };
      this.hazed = { w, h, map: picture(gl.RGB8, w, h), half: picture(gl.RGBA8, hw, hh), target: gl.createFramebuffer() };
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.hazed.target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.hazed.half, 0);
    }
    const { map, half, target } = this.hazed, turn = time * 0.7;            // the second picture goes round in nine seconds
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(false);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, hw, hh);
    gl.useProgram(haze.program);
    gl.uniform1i(haze.at('uSource'), 5);
    gl.uniform4f(haze.at('uHaze'), amount, Math.cos(turn) * 0.011 * amount * Math.min(1, h / w), Math.sin(turn) * 0.005 * amount, 0.0024);
    gl.uniform1f(haze.at('uShape'), h / w);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.bindTexture(gl.TEXTURE_2D, half);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(daze.program);
    gl.uniform1i(daze.at('uSource'), 5);
    gl.uniform1f(daze.at('uAmount'), amount);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
    this.stats.draws += 2; this.stats.tris += 2;
    gl.activeTexture(gl.TEXTURE0);
    gl.depthMask(true);
  }

  /// The last pass after a bad shock, `amount` 0 to 1: the picture is copied and laid back without its colour. Nothing of it exists before.
  drain(amount) {
    const gl = this.gl, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, p = this.programs.pall ||= this.program(SKY_VS, PALL_FS);
    if (this.palled && (this.palled.w !== w || this.palled.h !== h)) { gl.deleteTexture(this.palled.map); this.palled = null; }
    gl.activeTexture(gl.TEXTURE5);
    if (!this.palled) {
      const map = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, map); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGB8, w, h);
      for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
      this.palled = { w, h, map };
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, this.palled.map);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(false);
    gl.bindVertexArray(null);
    gl.useProgram(p.program);
    gl.uniform1i(p.at('uSource'), 5);
    gl.uniform1f(p.at('uAmount'), amount);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.stats.draws++; this.stats.tris++;
    gl.activeTexture(gl.TEXTURE0);
    gl.depthMask(true);
  }

  dropHaze() { const { map, half, target } = this.hazed; this.gl.deleteTexture(map); this.gl.deleteTexture(half); this.gl.deleteFramebuffer(target); this.hazed = null; }

  /// Instances of one shape, sorted by `cellSize` m squares.
  squares(shape, list, cellSize = 160, pad = 3, top = 6) {
    if (!list.length) return null;
    const gl = this.gl, { data, parts } = squared(list, cellSize, pad, top);
    let buffer;
    const vao = this.array(() => {
      this.shape(shape);
      buffer = this.buffer(gl.ARRAY_BUFFER, data);
      gl.enableVertexAttribArray(3); gl.vertexAttribDivisor(3, 1);
      gl.enableVertexAttribArray(4); gl.vertexAttribDivisor(4, 1);
    });
    return { vao, buffer, vertices: shape.count, parts };
  }

  /// The city's trees, tile by tile: only what is in view when `planes` are given.
  drawTrees(planes, countStat) {
    const gl = this.gl;
    for (const trees of this.scene.trees) {
      gl.bindVertexArray(trees.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, trees.buffer);
      for (const part of trees.parts) {
        if (planes && !visible(planes, part.min, part.max)) continue;
        gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 28, part.start * 28);
        gl.vertexAttribPointer(4, 3, gl.FLOAT, false, 28, part.start * 28 + 16);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, trees.vertices, part.count);
        if (countStat) { this.stats.draws++; this.stats.tris += (trees.vertices / 3) * part.count; }
      }
    }
  }

  /// The canopy up to `reach` of `point` (all of it without a point), and the gardens and Bali's
  /// small things close to it; only what is in view when `planes` are given.
  drawPlants(program, point, planes, reach, countStat) {
    const gl = this.gl, scene = this.scene;
    const sets = [[scene.canopy, reach, 0], [point ? scene.plants : [], DETAIL_RANGE, 0], [point ? scene.props : [], DETAIL_RANGE, 2]];
    for (const [list, range, stretched] of sets) {
      if (!list.length) continue;
      if (countStat) gl.uniform2f(program.at('uGrown'), ...(range < 1e6 ? [range * 0.82, range - 4] : EVER));
      if (stretched && this.wild) gl.uniform3fv(program.at('uLodAt'), ZERO3);
      gl.uniform1i(program.at('uProps'), stretched);        // small things are stretched along x and y (2: and z, for a unit box)
      for (const plant of list) {
        if (this.ownPeople && plant.name === 'farmer' || this.wild && plant.name === 'bloom') continue;      // the story draws its own people and flowers
        if (countStat && this.refined && list === scene.props) gl.uniform3fv(program.at('uLodAt'), this.refined.has(plant.name) ? this.refined.at : ZERO3);
        gl.bindVertexArray(plant.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, plant.buffer);
        for (const part of plant.parts) {
          if (point && away(part, point) >= range || planes && !visible(planes, part.min, part.max)) continue;
          gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 28, part.start * 28);
          gl.vertexAttribPointer(4, 3, gl.FLOAT, false, 28, part.start * 28 + 16);
          gl.drawArraysInstanced(gl.TRIANGLES, 0, plant.vertices, part.count);
          if (countStat) { this.stats.draws++; this.stats.tris += (plant.vertices / 3) * part.count; }
        }
      }
    }
    gl.uniform1i(program.at('uProps'), 0);
    if (countStat) gl.uniform2f(program.at('uGrown'), ...EVER);
  }

  /// Instanced street & roof kit grouped by stretch/material with 3-tier distance LOD.
  drawKit(program, point, planes, countStat) {
    const gl = this.gl, list = this.scene.kit;
    if (!list || !list.length) return;
    let lastStretch = -1;
    for (const item of list) {
      if (item.stretch !== lastStretch) {
        lastStretch = item.stretch;
        gl.uniform1i(program.at('uProps'), lastStretch);
      }
      gl.bindVertexArray(item.vao);
      let lastLod = null;
      for (const part of item.parts) {
        if (planes && !visible(planes, part.min, part.max)) continue;
        const d = point ? away(part, point) : 0;
        const lod = d < LOD.NEAR ? item.shapes.near : d < LOD.MID ? item.shapes.mid : item.shapes.far;
        if (!lod) continue;
        if (lod !== lastLod) { this.shape(lod); lastLod = lod; }
        gl.bindBuffer(gl.ARRAY_BUFFER, item.buffer);
        gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 28, part.start * 28);
        gl.vertexAttribPointer(4, 3, gl.FLOAT, false, 28, part.start * 28 + 16);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, lod.count, part.count);
        if (countStat) { this.stats.draws++; this.stats.tris += (lod.count / 3) * part.count; }
      }
    }
    if (lastStretch !== 0) gl.uniform1i(program.at('uProps'), 0);
  }

  shape({ buffer }) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 24);
  }

  /// Draws the district seen from straight above, once: where buildings, trees and water are.
  drawPlan(district) {
    const gl = this.gl, scene = this.scene, bounds = district.bounds, margin = 260;
    const box = [bounds.minX - margin, bounds.minZ - margin,
                 1 / (bounds.maxX - bounds.minX + margin * 2), 1 / (bounds.maxZ - bounds.minZ + margin * 2)];
    scene.box = box;
    // Everything on this map is blurred over 4 m, so a texel of 2 m says as much as one of 1 m. A
    // phone gets the smallest square that keeps to that, and 4 bits a channel (16 levels: the
    // marks are 0, 0.8 and 1, and the blur is smooth over 8 m or more, so steps do not show).
    const wide = Math.max(1 / box[2], 1 / box[3]);
    let size = this.planLargest;
    if (this.tier.planTexel) while (size > 512 && wide / (size / 2) <= this.tier.planTexel) size /= 2;
    const format = this.tier.planCompact ? gl.RGBA4 : gl.RGBA8;
    scene.planBytes = size * size * (this.tier.planCompact ? 2 : 4) * 4 / 3;      // with its mip levels
    const texture = mipmapped => {
      const map = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, map);
      gl.texStorage2D(gl.TEXTURE_2D, mipmapped ? Math.floor(Math.log2(size)) + 1 : 1, format, size, size);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmapped ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return map;
    };
    const info = texture(true), spare = texture(false);
    const target = gl.createFramebuffer(), stencil = gl.createRenderbuffer();
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.bindRenderbuffer(gl.RENDERBUFFER, stencil);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.STENCIL_INDEX8, size, size);       // only the stencil is used here: 1 byte a pixel
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.STENCIL_ATTACHMENT, gl.RENDERBUFFER, stencil);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, info, 0);
    gl.viewport(0, 0, size, size);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.disable(gl.DITHER);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

    const paint = (name, colour) => {
      const p = this.programs[name];
      gl.useProgram(p.program);
      gl.uniform4fv(p.at('uBox'), box);
      gl.uniform4fv(p.at('uColor'), colour);
    };
    gl.colorMask(true, false, false, false);
    if (district.urban?.length) {                     // the ground along the busy streets of a town: not a field, whatever stands on it
      const strips = this.array(() => { this.buffer(gl.ARRAY_BUFFER, district.urban); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); });
      paint('planFan', [0.27, 0, 0, 0]);
      gl.bindVertexArray(strips);
      gl.drawArrays(gl.TRIANGLES, 0, district.urban.length / 2);
    }
    paint('plan', [1, 0, 0, 0]);
    for (const chunk of scene.chunks) {
      decode(gl, this.programs.plan, chunk);
      gl.bindVertexArray(chunk.vao);
      gl.drawElements(gl.TRIANGLES, chunk.count, chunk.type, 0);
    }
    paint('planProp', [1, 0, 0, 0]);
    for (const prop of scene.props) {
      if (!prop.onPlan) continue;
      gl.bindVertexArray(prop.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, prop.buffer);
      for (const part of prop.parts) {
        gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 28, part.start * 28);
        gl.vertexAttribPointer(4, 3, gl.FLOAT, false, 28, part.start * 28 + 16);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, prop.vertices, part.count);
      }
    }
    gl.colorMask(false, false, false, true);
    paint('planTree', [0, 0, 0, 0.8]);
    this.drawTrees(null);
    for (const trees of scene.canopy) {
      gl.bindVertexArray(trees.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, trees.buffer);
      gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 28, 0);
      gl.vertexAttribPointer(4, 3, gl.FLOAT, false, 28, 16);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, trees.vertices, trees.parts.reduce((sum, part) => sum + part.count, 0));
    }

    const { points, rings, bodies } = district.water;
    if (rings.length > 1) {                           // fill each body of water by parity
      const fan = this.array(() => {
        this.buffer(gl.ARRAY_BUFFER, points);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
      });
      gl.enable(gl.STENCIL_TEST);
      for (let b = 0; b + 1 < bodies.length; b++) {
        gl.clear(gl.STENCIL_BUFFER_BIT);
        gl.colorMask(false, false, false, false);
        gl.stencilFunc(gl.ALWAYS, 0, 0xff);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
        paint('planFan', [0, 0, 0, 0]);
        gl.bindVertexArray(fan);
        for (let r = bodies[b]; r < bodies[b + 1]; r++) gl.drawArrays(gl.TRIANGLE_FAN, rings[r], rings[r + 1] - rings[r]);
        gl.colorMask(false, true, true, false);
        gl.stencilFunc(gl.NOTEQUAL, 0, 0xff);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
        paint('planFill', [0, 1, 1, 0]);
        gl.bindVertexArray(null);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.STENCIL_TEST);
    }
    gl.colorMask(true, true, true, true);

    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.STENCIL_ATTACHMENT, gl.RENDERBUFFER, null);
    const blur = this.programs.blur;
    gl.useProgram(blur.program);
    gl.uniform1i(blur.at('uSource'), 2);
    gl.bindVertexArray(null);
    const metres = [1 / box[2] / size, 1 / box[3] / size];       // one texel, in metres
    for (const [from, to, step] of [[info, spare, [1.3 / metres[0] / size, 0]], [spare, info, [0, 1.3 / metres[1] / size]]]) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, to, 0);
      gl.bindTexture(gl.TEXTURE_2D, from);
      gl.uniform2fv(blur.at('uStep'), step);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindTexture(gl.TEXTURE_2D, info);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.DITHER);
    gl.deleteFramebuffer(target);
    gl.deleteRenderbuffer(stencil);
    gl.deleteTexture(spare);
    scene.info = info;
  }

  /// The sun is fixed and buildings stand still, so one shadow map serves every frame.
  castShadows(bounds) {
    if (this.elsewhere) return;                              // the one shadow map is that of the ground in view
    const scene = this.scene;
    const centre = [(bounds.minX + bounds.maxX) / 2, 0, (bounds.minZ + bounds.maxZ) / 2];
    scene.lightView = lookAt([centre[0] + scene.sun[0] * 3000, scene.sun[1] * 3000, centre[2] + scene.sun[2] * 3000], centre);
    const [low, high] = this.lightBox([bounds.minX - 30, bounds.maxX + 30], bounds.maxH + 30, [bounds.minZ - 30, bounds.maxZ + 30]);
    scene.depth = [low[2], high[2]];
    this.fitBroad(Math.max(high[0] - low[0], high[1] - low[1]));
    scene.light = this.lightMatrix(low, high);
    scene.nearAt = null;
    this.renderShadows(this.broad, scene.light);
  }

  /// A sharper map of the surroundings of (x, z); casters anywhere towards the sun still count.
  focusShadows({ x, z, radius, y = 0 }) {
    const scene = this.scene;
    const [low, high] = this.lightBox([x - radius, x + radius], y + 130, [z - radius, z + radius]);
    for (let i = 0; i < 2; i++) {                       // whole texels, so edges do not crawl between renders
      const texel = (high[i] - low[i]) / this.close.size;
      low[i] = Math.floor(low[i] / texel) * texel;
      high[i] = low[i] + texel * this.close.size;
    }
    low[2] = scene.depth[0];
    high[2] = scene.depth[1];
    scene.nearLight = this.lightMatrix(low, high);
    scene.nearAt = { x, z, radius };
    this.renderShadows(this.close, scene.nearLight, [x, y, z]);
  }

  lightBox(xs, top, zs) {
    const view = this.scene.lightView;
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
    for (const x of xs) {
      for (const y of [-6, top]) {
        for (const z of zs) {
          for (let i = 0; i < 3; i++) {
            const v = view[i] * x + view[4 + i] * y + view[8 + i] * z + view[12 + i];
            low[i] = Math.min(low[i], v); high[i] = Math.max(high[i], v);
          }
        }
      }
    }
    return [low, high];
  }

  lightMatrix(low, high) {
    const sx = 2 / (high[0] - low[0]), sy = 2 / (high[1] - low[1]), sz = -2 / (high[2] - low[2]);
    const ortho = new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0,
                                    -(high[0] + low[0]) / (high[0] - low[0]), -(high[1] + low[1]) / (high[1] - low[1]),
                                    (high[2] + low[2]) / (high[2] - low[2]), 1]);
    return multiply(ortho, this.scene.lightView);
  }

  renderShadows({ target, size }, light, around) {
    const gl = this.gl, scene = this.scene;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, size, size);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    gl.useProgram(this.programs.shadow.program);
    gl.uniformMatrix4fv(this.programs.shadow.at('uLight'), false, light);
    const planes = frustum(light);                             // what falls outside the map is not drawn
    const nearby = around ? scene.details.filter(d => !d.flat && (d.solid ? d.from && away(d, around) < d.reach : within(d, away(d, around)))) : [];
    for (const chunk of [...scene.chunks, ...nearby]) {
      if (planes && !visible(planes, chunk.min, chunk.max)) continue;
      decode(gl, this.programs.shadow, chunk);
      gl.bindVertexArray(chunk.vao);
      gl.drawElements(gl.TRIANGLES, chunk.count, chunk.type, 0);
    }
    if (scene.relief) {
      const relief = this.programs.shadowRelief;
      gl.useProgram(relief.program);
      gl.uniformMatrix4fv(relief.at('uLight'), false, light);
      gl.uniform4fv(relief.at('uGrid'), scene.relief.start);
      for (const tile of scene.relief.tiles) {
        gl.bindVertexArray(tile.vao);
        gl.uniform1f(relief.at('uRow'), tile.row);
        gl.drawElements(gl.TRIANGLE_STRIP, tile.count, gl.UNSIGNED_SHORT, 0);
      }
      if (scene.closer) {
        const at = this.programs.shadowCloser;
        gl.useProgram(at.program); gl.uniformMatrix4fv(at.at('uLight'), false, light);
        gl.bindVertexArray(scene.closer.vao); gl.drawElements(gl.TRIANGLES, scene.closer.count, gl.UNSIGNED_INT, 0);
        if (this.rock) this.rock.shadow(this, planes);
      }
    }
    gl.useProgram(this.programs.treeShadow.program);
    gl.uniformMatrix4fv(this.programs.treeShadow.at('uLight'), false, light);
    gl.uniform4fv(this.programs.treeShadow.at('uClear'), this.clearings || NO_CLEARINGS);
    if (this.wild && around) this.wild.follow(around[0], around[2]);
    gl.uniform3fv(this.programs.treeShadow.at('uLodAt'), this.wild && around ? this.wild.lod : ZERO3);
    this.drawTrees(planes);
    this.drawPlants(this.programs.treeShadow, around, planes, around ? DETAIL_RANGE : Infinity);
    if (this.refined && around) { this.refined.follow(around[0], around[2]); this.refined.draw(this.programs.treeShadow, planes, null); }       // while that program is still in use
    if (this.wild && around) this.wild.shadow(this, light, planes);
    if (this.layer && this.programs.modelDepth) this.layer.shadow(this, light);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /// Uploads where every vehicle and walker is now.
  /// The height of the water's surface: below the quays in the flat cities, at ground level elsewhere.
  get waterLevel() { return this.scene?.wetMode === 1 ? WATER_LEVEL : 0.05; }

  setTraffic(traffic) {
    this.trafficSource = traffic;                       // the story's models stand in for its passers-by
    const gl = this.gl, scene = this.scene;
    if (!scene) return;
    if (!scene.traffic) {
      if (!this.movers.has(traffic.city)) {
        this.movers.set(traffic.city, Object.fromEntries(Object.entries(moverShapes(traffic.city))
          .map(([kind, { near, far }]) => [kind, { near: this.upload(near), far: this.upload(far) }])));
      }
      const shapes = this.movers.get(traffic.city);
      scene.traffic = traffic.lists.flatMap((pair, kind) => !pair.total ? [] : ['near', 'far'].map(detail => {
        const buffer = this.buffer(gl.ARRAY_BUFFER, pair[detail].data, gl.DYNAMIC_DRAW);
        const instanced = () => {
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, FLOATS * 4, 0); gl.vertexAttribDivisor(3, 1);
          gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 2, gl.FLOAT, false, FLOATS * 4, 16); gl.vertexAttribDivisor(4, 1);
          gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 3, gl.FLOAT, false, FLOATS * 4, 24); gl.vertexAttribDivisor(5, 1);
        };
        const shape = shapes[KINDS[kind]][detail];
        const body = this.array(() => { this.shape(shape); instanced(); });
        const shade = this.array(() => {
          gl.bindBuffer(gl.ARRAY_BUFFER, this.corner);
          gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
          instanced();
        });
        return { kind, detail, buffer, body, shade, vertices: shape.count, instances: 0 };
      }));
    }
    for (const group of scene.traffic) {
      const list = traffic.lists[group.kind][group.detail];
      group.instances = list.count;
      if (!list.count) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, group.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, list.data, 0, list.count * FLOATS);
    }
  }

  use(name, frame) {
    const gl = this.gl, scene = this.scene, dusk = this.evening && this.night[name];
    const p = dusk ? (this.programs[name + 'Night'] ||= this.program(dusk[0], forNight(dusk[1]))) : this.programs[name];
    gl.useProgram(p.program);
    gl.uniformMatrix4fv(p.at('uViewProj'), false, frame.viewProj);
    gl.uniformMatrix4fv(p.at('uLight'), false, scene.light);
    gl.uniform3fv(p.at('uEye'), frame.eye);
    gl.uniform3fv(p.at('uSunDir'), scene.sun);
    gl.uniform3fv(p.at('uSunColor'), scene.sunColor);
    gl.uniform3fv(p.at('uZenith'), scene.zenith);
    gl.uniform3fv(p.at('uHorizon'), scene.horizon);
    gl.uniform3fv(p.at('uSkyTop'), scene.skyTop);
    gl.uniform3fv(p.at('uSkyLow'), scene.skyLow);
    gl.uniform3fv(p.at('uAway'), scene.away);
    gl.uniform3fv(p.at('uBounce'), scene.bounce);
    gl.uniform1f(p.at('uFill'), scene.fill);
    gl.uniform3fv(p.at('uLand'), scene.landColor);
    gl.uniform2f(p.at('uFog'), frame.fogStart, frame.fogRange);
    gl.uniform1f(p.at('uTime'), frame.time);
    gl.uniform1i(p.at('uCity'), scene.city);
    gl.uniform1f(p.at('uDry'), scene.fields === 2 ? 1 : 0);
    gl.uniform1i(p.at('uStreet'), scene.street ? 1 : 0);
    gl.uniform1i(p.at('uShadow'), 0);
    gl.uniform1f(p.at('uTexel'), 1 / this.broad.size);
    gl.uniformMatrix4fv(p.at('uLightNear'), false, scene.nearLight || scene.light);
    gl.uniform1i(p.at('uShadowNear'), 1);
    gl.uniform1f(p.at('uNear'), scene.nearAt ? 1 : 0);
    gl.uniform1f(p.at('uNearTexel'), 1 / this.close.size);
    gl.uniform1f(p.at('uShadowMode'), frame.shadowMode ?? 2);
    gl.uniform1f(p.at('uStyle'), this.stylized ? 1 : 0);
    gl.uniform1f(p.at('uNight'), this.evening ? 1 : 0);
    gl.uniform1i(p.at('uSurf'), 9);
    const lamps = this.nearLamps(frame);
    gl.uniform1i(p.at('uLampCount'), lamps);
    if (lamps) { gl.uniform4fv(p.at('uLamps'), scene.lampsAt.data); gl.uniform3fv(p.at('uLampTints'), scene.lampsAt.tints); }
    gl.uniform4fv(p.at('uClear'), this.clearings || NO_CLEARINGS);
    gl.uniform3fv(p.at('uLodAt'), this.wild ? this.wild.lod : ZERO3);
    const lk = scene.look;
    if (lk) {
      gl.uniform3fv(p.at('uLookWallA'), lk.wallA);
      gl.uniform3fv(p.at('uLookWallB'), lk.wallB);
      gl.uniform3fv(p.at('uLookStone'), lk.stone);
      gl.uniform3fv(p.at('uLookTrim'), lk.trim);
      gl.uniform3fv(p.at('uLookGlass'), lk.glass);
      gl.uniform3fv(p.at('uLookAwning'), lk.awning);
      gl.uniform3fv(p.at('uLookDepthTint'), lk.depthTint);
      gl.uniform3fv(p.at('uLookFoliageA'), lk.foliageA);
      gl.uniform3fv(p.at('uLookFoliageB'), lk.foliageB);
      gl.uniform4fv(p.at('uLookFacade'), lk.facade);
      gl.uniform4fv(p.at('uLookAtmo'), lk.atmo);
      gl.uniform3fv(p.at('uLookStreet'), lk.street);
      gl.uniform2fv(p.at('uLookDepth'), lk.depth);
    }
    if (name === 'groundRelief') gl.uniform4fv(p.at('uGrid'), scene.relief.start);
    if (name === 'ground' || name === 'groundRelief' || name === 'water') {
      gl.uniform1i(p.at('uInfo'), 2);
      gl.uniform1i(p.at('uField'), this.field ? 12 : 2);        // without a story, any picture of the same sort: it is not read
      gl.uniform4fv(p.at('uFieldBox'), this.field ? this.field.box : scene.box);
      gl.uniform2fv(p.at('uOpen'), this.field?.open || [-1, 0]);
      gl.uniform2fv(p.at('uReef'), this.field?.reef || NO_REEF);
      gl.uniform3fv(p.at('uSand'), this.field?.sand || ONE3);
      gl.uniform1f(p.at('uStreets'), this.field?.edges ? 1 : 0);
      gl.uniform4fv(p.at('uBox'), scene.box);
      gl.uniform1fv(p.at('uReach'), scene.reach);
      gl.uniform3fv(p.at('uDeep'), scene.deep);
      gl.uniform3fv(p.at('uShallow'), scene.shallow);
      gl.uniform1f(p.at('uFoam'), scene.foam);
      gl.uniform1i(p.at('uWetMode'), scene.wetMode);
      gl.uniform1i(p.at('uFields'), scene.fields);
      gl.uniform1i(p.at('uCover'), scene.cover ? 13 : 2);
      gl.uniform4fv(p.at('uCoverBox'), scene.cover ? scene.cover.box : NONE4);
      if (scene.cover) { gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, scene.cover.texture); gl.activeTexture(gl.TEXTURE0); }
      gl.uniform1f(p.at('uLift'), 0);
    }
    return p;
  }

  /// `frame`: viewProj, eye, time, fogStart, fogRange, people (draw walkers), highlight (chunk, start,
  /// count) or null, and focus: where to sharpen shadows ({x, y, z, radius}), null for nowhere,
  /// undefined to leave them be.
  /// The painted pictures, made the first time a painted view is drawn and kept from then on.
  surfaceTexture() {
    const gl = this.gl, texture = gl.createTexture(), finer = gl.getExtension('EXT_texture_filter_anisotropic');
    gl.activeTexture(gl.TEXTURE9);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RG8, SURFACE, SURFACE, SURFACES.length, 0, gl.RG, gl.UNSIGNED_BYTE, paintSurfaces());
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (finer) gl.texParameterf(gl.TEXTURE_2D_ARRAY, finer.TEXTURE_MAX_ANISOTROPY_EXT, 4);      // the ground is seen aslant
    gl.activeTexture(gl.TEXTURE0);
    return texture;
  }

  /// Light round the nearest lamps, by evening. A wall in front hides it; nothing is worked out elsewhere.
  drawGlows(frame) {
    const gl = this.gl, lamps = this.scene?.lampsAt, glow = this.programs.glow;
    if (!lamps?.count) return;
    gl.useProgram(glow.program);
    gl.uniformMatrix4fv(glow.at('uViewProj'), false, frame.viewProj);
    gl.uniform3fv(glow.at('uEye'), frame.eye);
    gl.uniform4fv(glow.at('uLamps'), lamps.data); gl.uniform3fv(glow.at('uLampTints'), lamps.tints);
    gl.bindVertexArray(null);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, lamps.count);
    gl.disable(gl.BLEND); gl.depthMask(true);
    this.stats.draws++; this.stats.tris += 2 * lamps.count;
  }

  /// Headlights on the road, by evening.
  drawBeams(frame) {
    const gl = this.gl, beam = this.programs.beam;
    const lit = (this.scene?.traffic || []).filter(g => g.instances && LIT.has(KINDS[g.kind]));
    if (!lit.length) return;
    gl.useProgram(beam.program);
    gl.uniformMatrix4fv(beam.at('uViewProj'), false, frame.viewProj);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    for (const group of lit) {
      gl.uniform2fv(beam.at('uSize'), SHADE[KINDS[group.kind]]);
      gl.bindVertexArray(group.shade);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, group.instances);
      this.stats.draws++; this.stats.tris += 2 * group.instances;
    }
    gl.disable(gl.BLEND); gl.depthMask(true);
  }

  draw(frame) {
    const gl = this.gl, scene = this.scene;
    const sMode = frame.shadowMode ?? 2;
    if (scene && (frame.focus === null || sMode < 1)) scene.nearAt = null;
    else if (scene && frame.focus) {
      const to = frame.focus, at = scene.nearAt;
      if (!at || Math.hypot(to.x - at.x, to.z - at.z) > at.radius * 0.28 || to.radius > at.radius * 1.35 || to.radius < at.radius / 1.35) {
        this.focusShadows(to);
      }
    }
    this.stats.draws = 0;
    this.stats.tris = 0;
    if (painted(this) && !this.surfaces) this.surfaces = this.surfaceTexture();
    const shadowBytes = (this.broad.size ** 2 + this.close.size ** 2) * 2;
    this.stats.memBytes = (scene?.gpuBytes || 0) + (scene?.planBytes || 0) + shadowBytes + (this.surfaces ? SURFACE * SURFACE * SURFACES.length * 8 / 3 : 0);
    const film = scene && (this.aloof || this.evening || this.goldenHour) ? this.filmBuffers() : null;
    if (!film && this.film) this.dropFilm();
    gl.bindFramebuffer(gl.FRAMEBUFFER, film ? film.target : null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    // what is drawn on, for whoever needs it: to ask the graphics card is to wait until it has done everything else
    if (film && film.samples === undefined) film.samples = gl.getParameter(gl.SAMPLES); else if (!film) this.samples ??= gl.getParameter(gl.SAMPLES);
    this.pane = { wide: gl.drawingBufferWidth, tall: gl.drawingBufferHeight, samples: film ? film.samples : this.samples };
    gl.clearColor(0.03, 0.08, 0.15, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!scene) return;
    if (this.field?.texture) { gl.activeTexture(gl.TEXTURE12); gl.bindTexture(gl.TEXTURE_2D, this.field.texture); }       // the next ground, made aside, has laid its own there
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, scene.info);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.close.map);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.broad.map);

    const drawEls = (count, offset = 0, type = gl.UNSIGNED_INT) => {
      gl.drawElements(gl.TRIANGLES, count, type, offset);
      this.stats.draws++;
      this.stats.tris += count / 3;
    };
    const quad = vao => { gl.bindVertexArray(vao); drawEls(6); };
    const layers = () => {
      for (const part of scene.ground) {
        gl.bindVertexArray(part.vao);
        drawEls(part.count, 0, part.type);
      }
    };

    const planes = frame.planes || frustum(frame.viewProj);
    // the sky first; then the ground, its layers painted in order
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    const painting = this.evening || this.goldenHour;
    if (painting) this.programs.skyDusk ||= this.program(SKY_VS, SKY_FS.replace('#version 300 es', '#version 300 es\n#define DUSK 1'));
    const sky = this.use(painting ? 'skyDusk' : 'sky', frame);
    if (painting) {
      gl.uniform3fv(sky.at('uSkyMid'), scene.skyMid);
      gl.uniform3fv(sky.at('uGlow'), scene.painting.glow);
      gl.uniform3fv(sky.at('uUnder[0]'), scene.painting.under);
      gl.uniform1f(sky.at('uDisc'), scene.painting.disc);
    }
    gl.uniform1i(sky.at('uRidges'), scene.ridge ? scene.ridge.length / 2 : 0);
    if (scene.ridge) gl.uniform2fv(sky.at('uRidge[0]'), scene.ridge);
    gl.bindVertexArray(null);
    gl.uniformMatrix4fv(sky.at('uInverse'), false, invert(frame.viewProj));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.stats.draws++; this.stats.tris++;

    if (scene.relief) {
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
      const relief = this.use('groundRelief', frame);
      for (const tile of scene.relief.tiles) {
        gl.bindVertexArray(tile.vao);
        gl.uniform1f(relief.at('uRow'), tile.row);
        const seen = tile.bands.filter(b => visible(planes, b.min, b.max)), per = scene.relief.start[3] * 2 + 2;
        for (let i = 0, j; i < seen.length; i = j) {
          for (j = i + 1; j < seen.length && seen[j].from === seen[j - 1].to;) j++;
          const rows = seen[j - 1].to - seen[i].from;
          gl.drawElements(gl.TRIANGLE_STRIP, rows * per - 2, gl.UNSIGNED_SHORT, seen[i].from * per * 2);
          this.stats.draws++;
          this.stats.tris += rows * (per - 4);
        }
      }
      if (scene.closer) { this.use('ground', frame); gl.bindVertexArray(scene.closer.vao); drawEls(scene.closer.count); }
      this.use('ground', frame);                          // the far distance, only where no hill has been drawn: under them it cost as much as they do
      gl.depthMask(false); gl.depthRange(1, 1); quad(scene.land); gl.depthRange(0, 1); gl.depthMask(true);
      if (scene.sea) { this.use('water', frame); quad(scene.sea); }
      const ground = this.use('ground', frame);
      gl.uniform1f(ground.at('uLift'), 0.12);
      gl.depthMask(false); gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -6);
      layers();
      gl.disable(gl.POLYGON_OFFSET_FILL);
    } else {
      if (scene.wetMode === 1) { this.use('water', frame); quad(scene.sea); }
      this.use('ground', frame);
      if (scene.wetMode === 1) {                          // the land hides the river walls under it
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
        quad(scene.land);
        gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
      } else quad(scene.land);
      layers();
    }

    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    if (this.wild) {                                      // the story's trees near by, first: they hide a good part of the houses
      this.wild.follow(frame.eye[0], frame.eye[2]);
      this.wild.draw(this, { ...frame, planes });
    }
    if (this.rock) this.rock.draw(this, { ...frame, planes });
    if (this.field) this.field.draw(this, { ...frame, planes });
    if (!this.stylized) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); }        // on foot in the story one looks up under the eaves
    const buildingProgram = this.use('building', frame);
    const nearby = scene.details.filter(d => within(d, away(d, frame.eye)));
    let culling = false; const closed = on => { if (!this.stylized || on === culling) return; culling = on; if (on) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); } else gl.disable(gl.CULL_FACE); };      // a sculpture is closed: its back is never seen
    for (const chunk of [...scene.chunks, ...nearby]) {
      if (!visible(planes, chunk.min, chunk.max)) continue; closed(chunk.solid);
      decode(gl, buildingProgram, chunk);
      gl.bindVertexArray(chunk.vao);
      drawEls(chunk.count, 0, chunk.type);
    }

    gl.disable(gl.CULL_FACE);
    if (this.refined) this.refined.follow(frame.eye[0], frame.eye[2]);
    const treeProg = this.use('tree', frame);
    gl.uniform2f(treeProg.at('uGrown'), ...EVER);
    this.drawTrees(planes, true);
    this.drawPlants(treeProg, frame.eye, planes, this.tier.canopyReach ?? Infinity, true);
    if (this.refined) this.refined.draw(treeProg, planes, this.stats, frame.eye);
    this.drawKit(treeProg, frame.eye, planes, true);
    if (this.boards) this.boards.draw(this, frame);                             // the signs of the shops and what is painted on their shelves
    if (this.layer && this.programs.model) this.layer.draw(this, frame);        // the story's own models
    if (this.crew) this.crew.draw(this, { ...frame, planes });                                 // and its hero and neighbours
    if (this.rides) this.rides.draw(this, { ...frame, planes });                // and its scooters and cars

    const movers = (scene.traffic || []).filter(g => g.instances && (frame.people && !this.ownPeople || !isPerson(g.kind)) && !(g.detail === 'near' && this.rides?.draws(KINDS[g.kind])));
    if (movers.length) {
      const blob = this.programs.blob;
      gl.useProgram(blob.program);
      gl.uniformMatrix4fv(blob.at('uViewProj'), false, frame.viewProj);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      for (const group of movers) {
        if (!SHADE[KINDS[group.kind]]) continue;
        gl.uniform2fv(blob.at('uSize'), SHADE[KINDS[group.kind]]);
        gl.bindVertexArray(group.shade);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, group.instances);
        this.stats.draws++; this.stats.tris += 2 * group.instances;
      }
      gl.disable(gl.BLEND); gl.depthMask(true);
      const mover = this.use('mover', frame);
      for (const group of movers) {
        gl.uniform1i(mover.at('uWalker'), isPerson(group.kind) ? 1 : 0);
        gl.bindVertexArray(group.body);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, group.vertices, group.instances);
        this.stats.draws++; this.stats.tris += (group.vertices / 3) * group.instances;
      }
    }

    if (frame.highlight) {
      const [c, start, count] = frame.highlight, chunk = scene.chunks[c];
      const mark = this.programs.mark;
      gl.useProgram(mark.program);
      gl.uniformMatrix4fv(mark.at('uViewProj'), false, frame.viewProj);
      gl.uniform4f(mark.at('uColor'), 0.22, 0.53, 1.0, 0.34);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4);
      decode(gl, mark, chunk);
      gl.bindVertexArray(chunk.vao);
      drawEls(count, start * chunk.bytes, chunk.type);
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.depthMask(true); gl.depthFunc(gl.LESS);
    }
    if (this.breakers) this.breakers.draw(this, { ...frame, planes });           // the waves of an open beach, over whoever stands in them
    if (this.wild) this.wild.thin(this, { ...frame, planes });                  // the trees that stand before whom the camera follows, over all that is behind them
    if (frame.drone) this.drawDrone(frame);
    if (this.evening) { this.drawBeams(frame); this.drawGlows(frame); }
    if (this.shimmer && !this.evening && !this.goldenHour) this.swelter(this.shimmer, frame);
    if (film) this.develop(film);
    if (this.haze) this.blear(...this.haze); else if (this.hazed) this.dropHaze();
    if (this.pall) this.drain(this.pall); else if (this.palled) { gl.deleteTexture(this.palled.map); this.palled = null; }
    gl.bindVertexArray(null);
  }

  /// `frame.drone`: the view, the body's matrix, where it is, what is under it and what its
  /// dashboard shows. From inside, it is drawn over the city with its own, much nearer, lens.
  drawDrone(frame) {
    const gl = this.gl, scene = this.scene, drone = frame.drone, inside = drone.view !== 'chase';
    const [x, y, z] = drone.at, height = Math.max(0, y - drone.floor);
    if (!inside && height < 160) {                      // its shade, where the sun would throw it
      const blob = this.programs.blob, size = 1 + height / 120;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.droneShade.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([x - scene.sun[0] / scene.sun[1] * height, drone.floor,
        z - scene.sun[2] / scene.sun[1] * height, size, drone.heading[0], drone.heading[1], 0, 0, 0]));
      gl.useProgram(blob.program);
      gl.uniformMatrix4fv(blob.at('uViewProj'), false, frame.viewProj);
      gl.uniform2f(blob.at('uSize'), 3.4, 3.4);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.bindVertexArray(this.droneShade.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 1);
      gl.disable(gl.BLEND); gl.depthMask(true);
    }
    if (inside) gl.clear(gl.DEPTH_BUFFER_BIT);
    const p = this.use('drone', inside ? { ...frame, viewProj: drone.inside } : frame);
    gl.uniform3fv(p.at('uPaint'), drone.paint);
    gl.uniform1f(p.at('uRoll'), drone.roll);
    gl.uniform1f(p.at('uPitch'), drone.pitch);
    gl.uniform1f(p.at('uSpeed'), drone.speed);
    gl.uniform1f(p.at('uAltitude'), drone.altitude);
    gl.uniform2fv(p.at('uHeading'), drone.heading);
    gl.uniform2f(p.at('uDroneAt'), x, z);
    gl.uniform1i(p.at('uInfo'), 2);
    gl.uniform4fv(p.at('uBox'), scene.box);
    gl.uniform1f(p.at('uInside'), inside ? 1 : 0);
    gl.uniform1f(p.at('uAlpha'), 1);
    const part = (name, model) => {
      gl.uniformMatrix4fv(p.at('uModel'), false, model);
      gl.bindVertexArray(this.drone[name].vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.drone[name].count);
    };
    part('frame', drone.model);
    if (!inside) part('shell', drone.model);
    else {
      part('cabin', drone.model);
    }
    const rotors = HUBS.map(([hx, hz], i) => {
      const a = drone.spin * (i === 0 || i === 3 ? 1 : -1), c = Math.cos(a), s = Math.sin(a);
      return multiply(drone.model, new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, hx, ROTOR_HEIGHT, hz, 1]));
    });
    for (const model of rotors) part('rotor', model);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.uniform1f(p.at('uAlpha'), 0.16);
    for (const model of rotors) part('disc', model);
    gl.disable(gl.BLEND); gl.depthMask(true);
  }
}
