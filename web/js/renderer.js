// WebGL2 renderer. Facades, roofs and road markings are computed per pixel from a few bytes per
// vertex, so a whole district stays small; the sun never moves, so shadows are drawn once for the
// district, and once more, sharper, around whatever is being looked at from close by.

export const MOODS = {
  shibuyaNeon:        { zenith: '#4274d4', horizon: '#a8c8ee', bounce: '#77706a', sun: '#ffe8c4', elevation: 36, azimuth: 232, land: '#8e8981' },
  sacredSite:         { zenith: '#6f86bd', horizon: '#f3cd9c', bounce: '#7a6650', sun: '#ffdca2', elevation: 31, azimuth: 248, land: '#998c76' },
  parisianCore:       { zenith: '#7f96bd', horizon: '#cdd4de', bounce: '#7d756a', sun: '#fff1da', elevation: 40, azimuth: 222, land: '#a39b8d' },
  skyscraperCorridor: { zenith: '#4368a8', horizon: '#b4c8e4', bounce: '#706c68', sun: '#fff3dd', elevation: 38, azimuth: 240, land: '#98948c' },
  londonSilver:       { zenith: '#768cb4', horizon: '#c3ccd9', bounce: '#736c64', sun: '#f7f3ea', elevation: 38, azimuth: 215, land: '#938e85' },
  nycDusk:            { zenith: '#4a62a4', horizon: '#dcc0ae', bounce: '#6c6058', sun: '#ffd2a0', elevation: 27, azimuth: 252, land: '#6f6d6c' },
  beachResort:        { zenith: '#5a98e2', horizon: '#f0d29b', bounce: '#b09066', sun: '#fff0c6', elevation: 52, azimuth: 205, land: '#aa9c6c' },
};

const CITY_CODE = { tokyo: 0, paris: 1, newyork: 2, london: 3, denpasar: 4 };

const srgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const linear = hex => srgb(hex).map(v => v * v);

// ---------------------------------------------------------------------------------- shaders

const COMMON = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
uniform vec3 uEye, uSunDir, uSunColor, uZenith, uHorizon, uBounce, uLand;
uniform vec2 uFog;
uniform mat4 uLight;
uniform sampler2DShadow uShadow;
uniform float uTexel;
uniform int uCity;
uniform mat4 uLightNear;
uniform sampler2DShadow uShadowNear;
uniform float uNear;       // 1 when the close-up shadow map is in use
uniform float uNearTexel;

float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
vec3 lin(vec3 c) { return c * c; }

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

float sunShadow(vec3 world, vec3 n) {
  float close = 1.0, edge = 1.0;                    // edge: how much of the district map to use
  if (uNear > 0.5) {
    vec4 q = uLightNear * vec4(world + n * 0.22 + uSunDir * 0.12, 1.0);
    vec3 c = q.xyz * 0.5 + 0.5;
    float away = max(abs(c.x - 0.5), abs(c.y - 0.5));
    if (away < 0.49 && c.z < 1.0) {
      close = softShadow(uShadowNear, c, uNearTexel, 0.00012);
      edge = smoothstep(0.40, 0.49, away);
      if (edge <= 0.0) return close;
    }
  }
  vec4 p = uLight * vec4(world + n * 0.7 + uSunDir * 0.5, 1.0);
  vec3 c = p.xyz * 0.5 + 0.5;
  float broad = c.x <= 0.0 || c.x >= 1.0 || c.y <= 0.0 || c.y >= 1.0 || c.z >= 1.0 ? 1.0 : softShadow(uShadow, c, uTexel, 0.0006);
  return mix(close, broad, edge);
}

vec3 skyColor(vec3 d) {
  vec3 col = mix(uHorizon, uZenith, pow(clamp(d.y, 0.0, 1.0), 0.5));
  float s = max(dot(d, uSunDir), 0.0);
  return col + uSunColor * (pow(s, 700.0) * 3.0 + pow(s, 14.0) * 0.10);
}

vec3 tone(vec3 c) {
  c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);
  return sqrt(clamp(c, 0.0, 1.0));
}

vec3 finish(vec3 col, vec3 world) {
  float d = length(world - uEye);
  float f = 1.0 - exp(-pow(max(d - uFog.x, 0.0) / uFog.y, 2.0));
  return tone(mix(col, uHorizon, f));
}
`;

const BUILDING_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 aNormal;
layout(location = 2) in vec2 aUV;
layout(location = 3) in vec4 aInfo;
uniform mat4 uViewProj;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vUV;
flat out int vMat;
flat out vec4 vInfo;
void main() {
  vWorld = aPos;
  vNormal = aNormal.xyz;
  vMat = int(aNormal.w * 127.0 + 0.5);
  vUV = aUV / 20.0;
  vInfo = aInfo;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

const BUILDING_FS = COMMON + `
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
flat in int vMat;
flat in vec4 vInfo;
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
  if (uCity == 1) return vec3(0.84, 0.79, 0.68);
  if (uCity == 2) return vec3(0.70, 0.64, 0.56);
  if (uCity == 3) return vec3(0.77, 0.73, 0.65);
  if (uCity == 4) return vec3(0.52, 0.47, 0.41);
  return vec3(0.76, 0.75, 0.72);
}

void main() {
  int style = int(vInfo.y + 0.5);
  float seed = vInfo.x, cols = vInfo.z;
  int flags = int(vInfo.w + 0.5);
  float r1 = hash11(seed + 1.7), r2 = hash11(seed * 3.1 + 4.2);
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uEye - vWorld);
  vec2 wuv = fwidth(vUV);
  float wy = fwidth(vWorld.y);

  vec3 albedo = vec3(0.7);
  float gloss = 0.0, mirror = 0.04, ao = 1.0;
  vec3 emissive = vec3(0.0);

  if (vMat == 0) {                                  // facade with windows
    ao = mix(0.62, 1.0, smoothstep(0.0, 11.0, vWorld.y));
    vec3 base = wallColor(style, r1, r2);
    float s = SPACING[style], fh = FLOOR[style];
    float x = (vUV.x + cols * s * 0.5) / s, y = vWorld.y / fh;
    float wx = wuv.x / s, wf = wy / fh;
    float below = -vUV.y;
    float inside = step(0.0, x) * step(x, cols) * smoothstep(fh * 0.42, fh * 0.52, below);
    vec4 shape = vec4(0.25, 0.75, 0.28, 0.76);      // left, right, sill, lintel
    if (style == 1) shape = uCity == 0 ? vec4(0.10, 0.90, 0.34, 0.80) : vec4(0.18, 0.82, 0.30, 0.78);
    else if (style == 13) shape = vec4(0.25, 0.75, 0.24, 0.80);
    else if (style == 7) shape = vec4(0.28, 0.72, 0.10, 0.82);
    else if (style == 3 || style == 4) shape = vec4(0.30, 0.70, 0.16, 0.84);
    else if (style == 5 || style == 6) shape = vec4(0.30, 0.70, 0.02, 0.64);
    float win = band(x, shape.x, shape.y, wx) * band(y, shape.z, shape.w, wf) * inside;
    float frame = band(x, shape.x - 0.06, shape.y + 0.06, wx) * band(y, shape.z - 0.05, shape.w + 0.05, wf) * inside - win;
    vec3 frameColor = style == 13 || style == 10 ? vec3(0.92, 0.89, 0.82) : style == 5 || style == 6 ? vec3(0.36, 0.22, 0.12) : base * 0.72;
    vec2 pane = vec2(floor(x), floor(y));
    float blind = hash21(pane + seed);
    vec3 glass = blind > 0.82 ? vec3(0.72, 0.68, 0.58) : mix(vec3(0.16, 0.21, 0.29), vec3(0.34, 0.43, 0.54), blind);
    if (style == 5 || style == 6) glass = vec3(0.30, 0.18, 0.10);
    albedo = mix(base, frameColor, clamp(frame, 0.0, 1.0));
    albedo = mix(albedo, glass, win);
    float opening = band(x, shape.x, shape.y, wx) * inside;
    albedo *= 1.0 - 0.45 * opening * band(y, shape.w - 0.09, shape.w, wf);     // shade under the lintel
    albedo = mix(albedo, min(base * 1.2, vec3(0.96)), opening * band(y, shape.z - 0.04, shape.z, wf) * step(0.05, shape.z));
    albedo *= 1.0 - (1.0 - win) * 0.09 * (noise(vec2(vUV.x, vWorld.y) * 0.7 + seed) - 0.5) * 2.0;
    if (uCity == 2 || (uCity == 3 && style == 13))                             // brick courses
      albedo *= 1.0 - (1.0 - win) * band(vWorld.y / 0.3, 0.0, 0.16, wy / 0.3) * 0.16;
    gloss = win * (blind > 0.82 ? 0.2 : 1.0);
    // string course between floors, cornice under the roof
    albedo = mix(albedo, base * 1.14, band(y, 0.0, 0.055, wf) * step(1.0, y) * 0.8);
    albedo = mix(albedo, min(base * 1.2, vec3(0.97)), (1.0 - smoothstep(0.45, 0.6 + wy, below)));
    if (style == 7) {                               // Haussmann balconies on the 2nd and 5th floors
      float level = floor(y);
      if (level == 2.0 || level == 5.0) {
        float rail = 1.0 - smoothstep(0.30, 0.30 + wf * 2.0, fract(y));
        float bars = band(vUV.x / 0.16, 0.0, 0.42, wuv.x / 0.16);
        float slab = 1.0 - smoothstep(0.055, 0.055 + wf * 2.0, fract(y));
        albedo = mix(albedo, vec3(0.09, 0.09, 0.10), rail * max(bars, step(0.27, fract(y))) * 0.9);
        albedo = mix(albedo, base * 1.1, slab);
      }
    }
    if ((flags & 1) == 1 && vWorld.y < 3.7 && uCity != 4) {   // shop fronts
      float bay = floor(vUV.x / 4.2), pick = hash21(vec2(bay, seed));
      vec3 sign = pick < 0.2 ? vec3(0.64, 0.14, 0.12) : pick < 0.4 ? vec3(0.10, 0.28, 0.46) : pick < 0.6 ? vec3(0.12, 0.34, 0.24)
                : pick < 0.8 ? vec3(0.90, 0.88, 0.82) : vec3(0.16, 0.15, 0.15);
      if (uCity == 1) sign = mix(sign, vec3(dot(sign, vec3(0.333))), 0.4);    // muted Paris fronts
      if (uCity == 0 && pick < 0.6) sign = pick < 0.2 ? vec3(0.93, 0.20, 0.18) : pick < 0.4 ? vec3(0.14, 0.52, 0.90) : vec3(0.97, 0.72, 0.10);
      float shop = band(vUV.x / 4.2, 0.07, 0.93, wuv.x / 4.2) * (1.0 - smoothstep(2.6, 2.7 + wy, vWorld.y));
      vec3 inner = mix(vec3(0.17, 0.21, 0.27), vec3(0.50, 0.40, 0.26), noise(vec2(vUV.x * 0.9, vWorld.y * 1.6) + pick * 40.0) * 0.8);
      inner *= 1.0 - 0.6 * band(vUV.x / 1.4, 0.0, 0.05, wuv.x / 1.4);        // glazing bars
      albedo = mix(base * 0.62, inner, shop);
      albedo = mix(albedo, sign, smoothstep(2.75, 2.8 + wy, vWorld.y) * (1.0 - smoothstep(3.45, 3.55 + wy, vWorld.y)));
      gloss = shop * 0.8;
    }
  } else if (vMat == 6 || vMat == 19) {             // curtain wall
    ao = mix(0.72, 1.0, smoothstep(0.0, 20.0, vWorld.y));
    vec3 tint = r1 < 0.3 ? vec3(0.20, 0.32, 0.50) : r1 < 0.55 ? vec3(0.34, 0.44, 0.54) : r1 < 0.78 ? vec3(0.50, 0.55, 0.58) : vec3(0.20, 0.40, 0.42);
    float y = vWorld.y / 3.7;
    float spandrel = band(y, 0.0, 0.2, wy / 3.7);
    float mullion = band(vUV.x / 1.6, 0.0, 0.07, wuv.x / 1.6);
    albedo = mix(tint * (0.85 + 0.3 * hash21(vec2(floor(vUV.x / 1.6), floor(y)) + seed)), tint * 1.55, spandrel);
    albedo = mix(albedo, vec3(0.13, 0.15, 0.18), mullion * 0.75);
    albedo = mix(albedo, vec3(0.16, 0.18, 0.21), 1.0 - smoothstep(5.0, 6.0, vWorld.y));
    gloss = 1.0 - spandrel * 0.6;
    mirror = 0.22;
    if (vMat == 19) {                               // exposed steel bracing
      float a = band((vUV.x + vWorld.y * 0.75) / 22.0, 0.0, 0.045, (wuv.x + wy) / 22.0);
      float b = band((vUV.x - vWorld.y * 0.75) / 22.0, 0.0, 0.045, (wuv.x + wy) / 22.0);
      albedo = mix(albedo, vec3(0.82, 0.84, 0.86), max(a, b));
    }
  } else if (vMat == 7) {                           // the Gherkin's spiral
    float turn = atan(N.z, N.x) / 6.28318 * 18.0;
    float wt = min(fwidth(turn), 0.5);
    float twist = band(turn + vWorld.y / 17.0, 0.0, 0.30, wt + wy / 17.0);
    float cross = band(turn - vWorld.y / 17.0, 0.0, 0.07, wt + wy / 17.0);
    albedo = mix(vec3(0.34, 0.50, 0.60), vec3(0.08, 0.14, 0.22), twist);
    albedo = mix(albedo, vec3(0.75, 0.80, 0.84), max(cross, band(vWorld.y / 4.0, 0.0, 0.08, wy / 4.0)) * 0.6);
    gloss = 1.0; mirror = 0.2;
  } else if (vMat == 1) {                           // flat roof
    float n = noise(vWorld.xz * 0.35) * 0.5 + noise(vWorld.xz * 2.3) * 0.5;
    if (uCity == 0) albedo = r2 < 0.24 ? vec3(0.44, 0.55, 0.45) : mix(vec3(0.54, 0.54, 0.53), vec3(0.76, 0.75, 0.72), r1);
    else if (uCity == 2) albedo = r2 < 0.3 ? vec3(0.70, 0.70, 0.69) : mix(vec3(0.27, 0.25, 0.24), vec3(0.46, 0.42, 0.38), r1);
    else if (uCity == 4) albedo = mix(vec3(0.68, 0.55, 0.42), vec3(0.82, 0.74, 0.60), r1);
    else albedo = mix(vec3(0.46, 0.47, 0.50), vec3(0.66, 0.65, 0.63), r1);
    albedo *= 0.9 + 0.2 * n;
  } else if (vMat == 2) {                           // tiles
    vec3 tile = mix(vec3(0.66, 0.27, 0.13), vec3(0.80, 0.42, 0.22), r1);
    if (uCity == 4 && r2 < 0.22) tile = vec3(0.45, 0.24, 0.17);
    if (uCity == 3) tile = mix(vec3(0.48, 0.24, 0.17), vec3(0.60, 0.33, 0.22), r1);
    float rows = band(vUV.y / 0.55, 0.0, 0.2, wuv.y / 0.55);
    float joints = band(vUV.x / 0.42, 0.0, 0.14, wuv.x / 0.42);
    albedo = tile * (1.0 - rows * 0.28 - joints * 0.12) * (0.92 + 0.16 * noise(vWorld.xz * 0.8));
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
  } else if (vMat == 4) {
    albedo = vec3(0.68, 0.68, 0.66) * (0.82 + 0.3 * hash21(floor(vWorld.xz)));
  } else if (vMat == 5) {
    albedo = vec3(0.52, 0.35, 0.21) * (1.0 - 0.3 * band(vUV.x / 0.4, 0.0, 0.2, wuv.x / 0.4));
  } else if (vMat == 8) {                           // white stone with arches
    albedo = vec3(0.95, 0.93, 0.88) * (0.93 + 0.12 * noise(vec2(vUV.x, vWorld.y) * 0.7));
    if (abs(N.y) < 0.3) {
      vec2 cell = vec2((fract(vUV.x / 4.0) - 0.5) * 4.0, mod(vWorld.y, 9.0) - 5.4);
      float arch = min(max(abs(cell.x) - 0.8, -cell.y - 2.6), length(cell) - 0.8);
      if (cell.y > 0.0) arch = length(cell) - 0.8;
      albedo = mix(albedo, vec3(0.30, 0.31, 0.34), 1.0 - smoothstep(-0.05, 0.05 + wy, arch));
    }
    ao = mix(0.75, 1.0, smoothstep(0.0, 14.0, vWorld.y));
  } else if (vMat == 9) {                           // vermilion timber
    ao = mix(0.6, 1.0, smoothstep(0.0, 8.0, vWorld.y));
    float posts = band(vUV.x / 2.6, 0.0, 0.14, wuv.x / 2.6);
    float door = band(vUV.x / 2.6, 0.3, 0.84, wuv.x / 2.6) * (1.0 - smoothstep(2.6, 2.7 + wy, vWorld.y));
    albedo = mix(vec3(0.80, 0.24, 0.12), vec3(0.52, 0.10, 0.06), posts);
    albedo = mix(albedo, vec3(0.20, 0.10, 0.08), door);
    albedo = mix(albedo, vec3(0.90, 0.80, 0.52), 1.0 - smoothstep(0.35, 0.45 + wy, -vUV.y));
  } else if (vMat == 10) {                          // dark glazed roof tiles
    albedo = vec3(0.30, 0.33, 0.37) + band(vUV.x / 0.6, 0.0, 0.34, wuv.x / 0.6) * 0.12;
    albedo *= 1.0 - band(vUV.y / 0.8, 0.0, 0.14, wuv.y / 0.8) * 0.22;
    gloss = 0.3; mirror = 0.08;
  } else if (vMat == 11) {                          // the great lantern
    albedo = vec3(0.86, 0.14, 0.08) * (1.0 - 0.25 * band(vUV.y / 0.4, 0.0, 0.18, wy / 0.4));
    emissive = albedo * 0.12;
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
  } else if (vMat == 14) {
    albedo = vec3(0.70, 0.73, 0.78) - band(vWorld.y / 2.4, 0.0, 0.08, wy / 2.4) * 0.14;
    gloss = 1.0; mirror = 0.34;
  } else if (vMat == 15) {
    albedo = stoneColor() * (0.92 + 0.14 * noise(vec2(vUV.x, vWorld.y) * 0.9));
    ao = mix(0.7, 1.0, smoothstep(0.0, 9.0, vWorld.y));
  } else if (vMat == 20) {                          // church stone with tall pointed windows
    albedo = stoneColor() * (0.92 + 0.14 * noise(vec2(vUV.x, vWorld.y) * 0.8));
    float below = -vUV.y;
    float across = abs(fract(vUV.x / 5.0) - 0.5) * 5.0;
    float half_ = 0.85 * clamp((below - 2.2) / 2.4, 0.0, 1.0);
    float win = (1.0 - smoothstep(half_ - wuv.x, half_ + wuv.x + 0.02, across)) * smoothstep(3.4, 3.6 + wy, vWorld.y) * step(2.2, below);
    win *= 1.0 - clamp(wuv.x * 0.7 - 0.3, 0.0, 0.6);
    albedo *= 1.0 - band(vUV.x / 5.0, 0.0, 0.11, wuv.x / 5.0) * 0.22;      // buttresses
    albedo = mix(albedo, vec3(0.22, 0.24, 0.36), win);
    albedo = mix(albedo, albedo * 1.14, 1.0 - smoothstep(0.5, 0.7 + wy, below));
    gloss = win * 0.6;
    ao = mix(0.66, 1.0, smoothstep(0.0, 16.0, vWorld.y));
  } else if (vMat == 16) {                          // thatch
    albedo = vec3(0.34, 0.25, 0.16) * (0.75 + 0.5 * noise(vec2(vUV.x * 9.0, vUV.y * 1.2)));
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
    emissive = albedo * 0.16;
  }

  float ndl = max(dot(N, uSunDir), 0.0);
  float shade = ndl > 0.0 ? sunShadow(vWorld, N) : 0.0;
  vec3 ambient = mix(uBounce, mix(uHorizon, uZenith, 0.55), N.y * 0.5 + 0.5);
  vec3 col = lin(albedo) * (uSunColor * ndl * shade * 1.45 + ambient * 0.80 * ao) + lin(emissive);
  if (gloss > 0.0) {
    vec3 R = reflect(-V, N);
    vec3 env = R.y > 0.0 ? skyColor(R) : mix(uHorizon, uBounce * 0.6, clamp(-R.y * 3.0, 0.0, 1.0));
    float fresnel = mirror + (1.0 - mirror) * pow(1.0 - max(dot(N, V), 0.0), 4.0);
    col = mix(col, env, fresnel * gloss);
    col += uSunColor * pow(max(dot(R, uSunDir), 0.0), 90.0) * shade * gloss * 0.7;
  }
  outColor = vec4(finish(col, vWorld), 1.0);
}`;

const GROUND_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUV;
layout(location = 2) in float aKind;
uniform mat4 uViewProj;
out vec3 vWorld;
out vec2 vUV;
flat out int vKind;
void main() {
  vWorld = aPos;
  vUV = aUV;
  vKind = int(aKind + 0.5);
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

const GROUND_FS = COMMON + `
in vec3 vWorld;
in vec2 vUV;
flat in int vKind;
out vec4 outColor;

const float HALF[9] = float[9](1.9, 3.25, 4.25, 5.25, 6.5, 7.0, 7.5, 2.75, 1.0);

void main() {
  vec2 p = vWorld.xz;
  vec2 wp = fwidth(p), wuv = fwidth(vUV);
  float fine = noise(p * 0.9), broad = noise(p * 0.045);
  float fade = clamp(max(wp.x, wp.y) * 0.9, 0.0, 1.0);
  fine = mix(fine, 0.5, fade);
  vec3 albedo;
  float water = 0.0;

  if (vKind == 19) {                                 // open ground
    albedo = uLand * (0.90 + 0.12 * fine + 0.14 * (noise(p * 0.02) - 0.5));
    if (uCity == 4) albedo = mix(albedo, vec3(0.42, 0.55, 0.24), smoothstep(0.28, 0.66, broad) * 0.85);
    else albedo *= 0.94 + 0.14 * noise(p * 0.09 + 17.0);
  } else if (vKind == 0) {                           // pavement
    albedo = vec3(0.68, 0.66, 0.62) * (0.95 + 0.08 * fine);
    albedo *= 1.0 - 0.07 * max(band(p.x / 1.6, 0.0, 0.08, wp.x / 1.6), band(p.y / 1.6, 0.0, 0.08, wp.y / 1.6));
  } else if (vKind == 1) albedo = mix(vec3(0.38, 0.55, 0.26), vec3(0.50, 0.63, 0.32), broad) * (0.9 + 0.2 * fine);
  else if (vKind == 2) albedo = vec3(0.23, 0.38, 0.20) * (0.85 + 0.3 * fine);
  else if (vKind == 3) albedo = mix(vec3(0.46, 0.50, 0.30), vec3(0.58, 0.56, 0.38), broad) * (0.9 + 0.2 * fine);
  else if (vKind == 4) albedo = vec3(0.58, 0.67, 0.34) * (0.92 + 0.16 * fine);
  else if (vKind == 5) {
    float rows = band(p.x / 5.0, 0.0, 0.5, wp.x / 5.0);
    if (uCity == 4) {                                // rice terraces
      float dike = max(band(p.x / 23.0, 0.0, 0.04, wp.x / 23.0), band(p.y / 17.0, 0.0, 0.05, wp.y / 17.0));
      albedo = mix(mix(vec3(0.47, 0.66, 0.22), vec3(0.60, 0.74, 0.30), noise(floor(p / vec2(23.0, 17.0)) * 7.3)), vec3(0.50, 0.42, 0.28), dike);
    } else albedo = mix(vec3(0.66, 0.60, 0.40), vec3(0.73, 0.68, 0.46), rows);
  } else if (vKind == 6 || vKind == 7) albedo = vec3(0.45, 0.56, 0.30) * (0.85 + 0.3 * fine);
  else if (vKind == 8) { albedo = mix(vec3(0.14, 0.33, 0.42), vec3(0.20, 0.42, 0.50), broad); water = 1.0; }
  else if (vKind == 9) albedo = vec3(0.93, 0.85, 0.64) * (0.94 + 0.1 * fine);
  else if (vKind == 10) albedo = uCity == 4 ? vec3(0.80, 0.70, 0.52) : vec3(0.74, 0.71, 0.65);
  else if (vKind == 18) {
    albedo = vec3(0.73, 0.69, 0.62) * (0.95 + 0.08 * fine);
    albedo *= 1.0 - 0.10 * max(band(p.x / 2.2, 0.0, 0.07, wp.x / 2.2), band(p.y / 2.2, 0.0, 0.07, wp.y / 2.2));
  } else {                                           // carriageway: 11 service .. 17 motorway
    albedo = vec3(0.27, 0.28, 0.31) * (0.955 + 0.07 * fine);
    if (uCity == 4 && vKind <= 12) albedo = vec3(0.47, 0.43, 0.38) * (0.94 + 0.10 * fine);
    float half_ = HALF[vKind - 10];
    float across = abs(vUV.x);
    float dash = band(vUV.y / 7.0, 0.0, 0.45, wuv.y / 7.0);
    float centre = (1.0 - smoothstep(0.10, 0.10 + wuv.x, across)) * step(13.0, float(vKind)) * dash;
    float edge = (1.0 - smoothstep(0.08, 0.08 + wuv.x, abs(across - half_ + 0.45))) * step(14.0, float(vKind));
    float markFade = 1.0 - clamp(wuv.x * 2.0 - 0.3, 0.0, 1.0);
    albedo = mix(albedo, vec3(0.88, 0.87, 0.80), max(centre, edge) * markFade);
  }

  vec3 N = vec3(0.0, 1.0, 0.0);
  float shade = sunShadow(vWorld, N);
  vec3 ambient = mix(uHorizon, uZenith, 0.55);
  vec3 col = lin(albedo) * (uSunColor * max(uSunDir.y, 0.0) * shade * 1.45 + ambient * 0.80);
  if (water > 0.0) {
    vec3 n = normalize(vec3(noise(p * 0.14) - 0.5, 9.0, noise(p * 0.14 + 31.0) - 0.5));
    vec3 V = normalize(uEye - vWorld), R = reflect(-V, n);
    float fresnel = 0.10 + 0.9 * pow(1.0 - max(dot(n, V), 0.0), 4.0);
    col = mix(col, skyColor(R), fresnel) + uSunColor * pow(max(dot(R, uSunDir), 0.0), 220.0) * shade;
  }
  outColor = vec4(finish(col, vWorld), 1.0);
}`;

const TREE_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aPart;
layout(location = 3) in vec4 aPlace;   // x, z, size, rotation
layout(location = 4) in vec2 aKind;    // type, tint
uniform mat4 uViewProj;
out vec3 vWorld;
out vec3 vNormal;
flat out int vPart;
flat out float vTint;
void main() {
  float c = cos(aPlace.w), s = sin(aPlace.w);
  mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  vWorld = turn * (aPos * aPlace.z) + vec3(aPlace.x, 0.0, aPlace.y);
  vNormal = turn * aNormal;
  vPart = int(aPart + 0.5);
  vTint = aKind.y;
  gl_Position = uViewProj * vec4(vWorld, 1.0);
}`;

const TREE_FS = COMMON + `
in vec3 vWorld;
in vec3 vNormal;
flat in int vPart;
flat in float vTint;
out vec4 outColor;
void main() {
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 albedo = vec3(0.45, 0.33, 0.22);
  if (vPart == 1) {
    albedo = mix(vec3(0.24, 0.42, 0.18), vec3(0.46, 0.60, 0.24), fract(vTint * 3.7));
    if (uCity == 0 && vTint > 0.86) albedo = vec3(0.92, 0.72, 0.16);      // ginkgo in its autumn yellow
    if (uCity == 4) albedo = mix(vec3(0.22, 0.48, 0.18), vec3(0.48, 0.66, 0.22), fract(vTint * 3.7));
    float leaf = noise(vec2(vWorld.x + vWorld.z * 0.7, vWorld.y * 1.3) * 2.4);
    albedo *= 1.0 + 0.5 * (leaf - 0.5) * (1.0 - clamp(fwidth(vWorld.y) * 2.0, 0.0, 1.0));
  }
  float ndl = max(dot(N, uSunDir), 0.0);
  float wrap = vPart == 1 ? max(dot(N, uSunDir) * 0.6 + 0.4, 0.0) : ndl;
  float shade = sunShadow(vWorld, uSunDir);
  vec3 ambient = mix(uBounce, mix(uHorizon, uZenith, 0.55), N.y * 0.5 + 0.5);
  float ao = vPart == 1 ? mix(0.7, 1.0, smoothstep(2.5, 6.5, vWorld.y)) : 0.8;
  vec3 col = lin(albedo) * (uSunColor * wrap * shade * 1.35 + ambient * 0.85 * ao);
  outColor = vec4(finish(col, vWorld), 1.0);
}`;

const SKY_VS = `#version 300 es
out vec2 vNdc;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0;
  vNdc = p;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const SKY_FS = COMMON + `
in vec2 vNdc;
uniform mat4 uInverse;
out vec4 outColor;
void main() {
  vec4 far = uInverse * vec4(vNdc, 1.0, 1.0);
  vec3 d = normalize(far.xyz / far.w - uEye);
  vec3 col = skyColor(d);
  if (d.y > 0.02) {                                   // thin high cloud
    vec2 q = d.xz / (d.y + 0.12);
    float cloud = smoothstep(0.52, 0.86, noise(q * 1.3) * 0.55 + noise(q * 3.1) * 0.3 + noise(q * 7.7) * 0.15);
    col = mix(col, mix(uHorizon, vec3(1.0), 0.55), cloud * smoothstep(0.02, 0.2, d.y) * 0.55);
  }
  outColor = vec4(tone(col), 1.0);
}`;

const SHADOW_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
uniform mat4 uLight;
void main() { gl_Position = uLight * vec4(aPos, 1.0); }`;

const TREE_SHADOW_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 3) in vec4 aPlace;
uniform mat4 uLight;
void main() {
  float c = cos(aPlace.w), s = sin(aPlace.w);
  vec3 p = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c) * (aPos * aPlace.z) + vec3(aPlace.x, 0.0, aPlace.y);
  gl_Position = uLight * vec4(p, 1.0);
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
void main() { gl_Position = uViewProj * vec4(aPos, 1.0); }`;

// ---------------------------------------------------------------------------------- matrices

export function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), d = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * d, -1, 0, 0, 2 * far * near * d, 0]);
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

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
function frustum(m) {
  const row = i => [m[i], m[4 + i], m[8 + i], m[12 + i]];
  const w = row(3), planes = [];
  for (let i = 0; i < 3; i++) {
    const r = row(i);
    planes.push(w.map((v, k) => v + r[k]), w.map((v, k) => v - r[k]));
  }
  return planes;
}

function visible(planes, min, max) {
  return planes.every(p => p[0] * (p[0] > 0 ? max[0] : min[0]) + p[1] * (p[1] > 0 ? max[1] : min[1]) +
                           p[2] * (p[2] > 0 ? max[2] : min[2]) + p[3] >= 0);
}

// ---------------------------------------------------------------------------------- tree shapes

function treeShapes() {
  const shapes = [[], [], []];   // broadleaf, palm, conifer: x y z nx ny nz part
  const tri = (out, a, b, c, part) => {
    const n = unit(cross(sub(b, a), sub(c, a)));
    for (const p of [a, b, c]) out.push(p[0], p[1], p[2], n[0], n[1], n[2], part);
  };
  const trunk = (out, r, y0, y1, lean0, lean1) => {
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2, b = (i + 1) / 5 * Math.PI * 2;
      const p = (t, y, lean, k) => [Math.cos(t) * r * k + lean, y, Math.sin(t) * r * k];
      tri(out, p(a, y0, lean0, 1), p(a, y1, lean1, 0.75), p(b, y1, lean1, 0.75), 0);
      tri(out, p(a, y0, lean0, 1), p(b, y1, lean1, 0.75), p(b, y0, lean0, 1), 0);
    }
  };
  const t = (1 + Math.sqrt(5)) / 2;
  const ico = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
               [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(unit);
  const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2],
                 [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5],
                 [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const blob = (out, c, r, squash) => {
    for (const f of faces) {
      const [a, b, d] = f.map(i => [c[0] + ico[i][0] * r, c[1] + ico[i][1] * r * squash, c[2] + ico[i][2] * r]);
      tri(out, a, b, d, 1);
    }
  };
  trunk(shapes[0], 0.28, 0, 3.0, 0, 0);
  blob(shapes[0], [0, 4.4, 0], 2.5, 0.85);
  blob(shapes[0], [1.2, 5.3, 0.6], 1.5, 0.9);
  blob(shapes[0], [-1.1, 3.7, -0.7], 1.6, 0.8);

  trunk(shapes[1], 0.3, 0, 3.0, 0, 0.25);
  trunk(shapes[1], 0.23, 3.0, 5.8, 0.25, 0.65);
  trunk(shapes[1], 0.18, 5.8, 8.2, 0.65, 1.0);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), lift = i % 2 ? 0.7 : 0.1;
    const root = [1.0, 8.2, 0], mid = [1.0 + dx * 2.0, 8.6 + lift, dz * 2.0];
    const tip = [1.0 + dx * 4.0, 7.0 + lift, dz * 4.0];
    const left = [mid[0] - dz * 0.75, mid[1] - 0.25, mid[2] + dx * 0.75];
    const right = [mid[0] + dz * 0.75, mid[1] - 0.25, mid[2] - dx * 0.75];
    tri(shapes[1], root, left, mid, 1); tri(shapes[1], root, mid, right, 1);
    tri(shapes[1], mid, left, tip, 1); tri(shapes[1], mid, tip, right, 1);
  }

  trunk(shapes[2], 0.25, 0, 1.6, 0, 0);
  for (const [y, r, h] of [[1.4, 2.2, 3.2], [3.0, 1.7, 2.9], [4.5, 1.15, 2.5]]) {
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2, b = (i + 1) / 7 * Math.PI * 2;
      tri(shapes[2], [Math.cos(a) * r, y, Math.sin(a) * r], [0, y + h, 0], [Math.cos(b) * r, y, Math.sin(b) * r], 1);
    }
  }
  return shapes.map(s => new Float32Array(s));
}

// ---------------------------------------------------------------------------------- renderer

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    this.canvas = canvas;
    this.init();
  }

  init() {
    const gl = this.gl;
    this.programs = {
      building: this.program(BUILDING_VS, BUILDING_FS),
      ground: this.program(GROUND_VS, GROUND_FS),
      tree: this.program(TREE_VS, TREE_FS),
      sky: this.program(SKY_VS, SKY_FS),
      shadow: this.program(SHADOW_VS, EMPTY_FS),
      treeShadow: this.program(TREE_SHADOW_VS, EMPTY_FS),
      mark: this.program(MARK_VS, MARK_FS),
    };
    const largest = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.broad = this.shadowBuffer(Math.min(4096, largest));    // the whole district
    this.close = this.shadowBuffer(Math.min(2048, largest));    // around the point of view

    this.shapes = treeShapes().map(data => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return { buffer, count: data.length / 7 };
    });
    this.scene = null;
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

  program(vs, fs) {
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
    const cache = new Map();
    return { program, at: name => cache.has(name) ? cache.get(name)
                                  : cache.set(name, gl.getUniformLocation(program, name)).get(name) };
  }

  buffer(target, data) {
    const gl = this.gl, buffer = gl.createBuffer();
    gl.bindBuffer(target, buffer);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    this.scene.owned.push(buffer);
    return buffer;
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
    this.scene = null;
  }

  load(district, moodName, city) {
    const gl = this.gl;
    this.unload();
    const mood = MOODS[moodName] || MOODS.shibuyaNeon;
    const e = mood.elevation * Math.PI / 180, a = mood.azimuth * Math.PI / 180;
    const sun = [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
    const scene = this.scene = {
      owned: [], arrays: [], city: CITY_CODE[city] ?? 0, sun,
      sunColor: linear(mood.sun).map(v => v * 1.15), zenith: linear(mood.zenith),
      horizon: linear(mood.horizon), bounce: linear(mood.bounce), landColor: srgb(mood.land),
    };
    const bounds = district.bounds;

    scene.chunks = district.chunks.map(chunk => {
      let indices;
      const vao = this.array(() => {
        this.buffer(gl.ARRAY_BUFFER, chunk.vertices);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 24, 12);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.SHORT, false, 24, 16);
        gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, false, 24, 20);
        indices = this.buffer(gl.ELEMENT_ARRAY_BUFFER, chunk.indices);
      });
      return { vao, indices, count: chunk.indices.length, min: chunk.min, max: chunk.max };
    });

    const groundVao = (vertices, indices) => this.array(() => {
      this.buffer(gl.ARRAY_BUFFER, vertices);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, false, 24, 20);
      this.buffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    });
    scene.ground = { vao: groundVao(district.ground.vertices, district.ground.indices),
                     count: district.ground.indices.length };

    const pad = 6000, x0 = bounds.minX - pad, x1 = bounds.maxX + pad, z0 = bounds.minZ - pad, z1 = bounds.maxZ + pad;
    const land = new ArrayBuffer(4 * 24), f32 = new Float32Array(land), u8 = new Uint8Array(land);
    [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach((p, i) => {
      f32.set([p[0], 0, p[1], p[0], p[1]], i * 6);
      u8[i * 24 + 20] = 19;
    });
    scene.land = groundVao(land, new Uint32Array([0, 1, 2, 0, 2, 3]));

    // trees, grouped by shape so each shape is one instanced draw
    const byType = [[], [], []];
    const t = district.trees;
    for (let i = 0; i < t.length; i += 6) byType[t[i + 4]].push(t[i], t[i + 1], t[i + 2], t[i + 3], t[i + 4], t[i + 5]);
    scene.trees = byType.map((list, type) => {
      if (!list.length) return null;
      const vao = this.array(() => {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.shapes[type].buffer);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 12);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 24);
        this.buffer(gl.ARRAY_BUFFER, new Float32Array(list));
        gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 24, 0); gl.vertexAttribDivisor(3, 1);
        gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 2, gl.FLOAT, false, 24, 16); gl.vertexAttribDivisor(4, 1);
      });
      return { vao, vertices: this.shapes[type].count, instances: list.length / 6 };
    }).filter(Boolean);

    this.castShadows(bounds);
  }

  /// The sun is fixed and nothing moves, so one shadow map serves every frame of the district.
  castShadows(bounds) {
    const scene = this.scene;
    const centre = [(bounds.minX + bounds.maxX) / 2, 0, (bounds.minZ + bounds.maxZ) / 2];
    scene.lightView = lookAt([centre[0] + scene.sun[0] * 3000, scene.sun[1] * 3000, centre[2] + scene.sun[2] * 3000], centre);
    const [low, high] = this.lightBox([bounds.minX - 30, bounds.maxX + 30], bounds.maxH + 20, [bounds.minZ - 30, bounds.maxZ + 30]);
    scene.depth = [low[2], high[2]];
    scene.light = this.lightMatrix(low, high);
    scene.nearAt = null;
    this.renderShadows(this.broad, scene.light);
  }

  /// A sharper map of the surroundings of (x, z); casters anywhere towards the sun still count.
  focusShadows({ x, z, radius }) {
    const scene = this.scene;
    const [low, high] = this.lightBox([x - radius, x + radius], 130, [z - radius, z + radius]);
    for (let i = 0; i < 2; i++) {                       // whole texels, so edges do not crawl between renders
      const texel = (high[i] - low[i]) / this.close.size;
      low[i] = Math.floor(low[i] / texel) * texel;
      high[i] = low[i] + texel * this.close.size;
    }
    low[2] = scene.depth[0];
    high[2] = scene.depth[1];
    scene.nearLight = this.lightMatrix(low, high);
    scene.nearAt = { x, z, radius };
    this.renderShadows(this.close, scene.nearLight);
  }

  lightBox(xs, top, zs) {
    const view = this.scene.lightView;
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
    for (const x of xs) {
      for (const y of [0, top]) {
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
                                    -(high[2] + low[2]) / (high[2] - low[2]), 1]);
    return multiply(ortho, this.scene.lightView);
  }

  renderShadows({ target, size }, light) {
    const gl = this.gl, scene = this.scene;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, size, size);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    gl.useProgram(this.programs.shadow.program);
    gl.uniformMatrix4fv(this.programs.shadow.at('uLight'), false, light);
    for (const chunk of scene.chunks) {
      gl.bindVertexArray(chunk.vao);
      gl.drawElements(gl.TRIANGLES, chunk.count, gl.UNSIGNED_INT, 0);
    }
    gl.useProgram(this.programs.treeShadow.program);
    gl.uniformMatrix4fv(this.programs.treeShadow.at('uLight'), false, light);
    for (const trees of scene.trees) {
      gl.bindVertexArray(trees.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, trees.vertices, trees.instances);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  use(name, frame) {
    const gl = this.gl, p = this.programs[name], scene = this.scene;
    gl.useProgram(p.program);
    gl.uniformMatrix4fv(p.at('uViewProj'), false, frame.viewProj);
    gl.uniformMatrix4fv(p.at('uLight'), false, scene.light);
    gl.uniform3fv(p.at('uEye'), frame.eye);
    gl.uniform3fv(p.at('uSunDir'), scene.sun);
    gl.uniform3fv(p.at('uSunColor'), scene.sunColor);
    gl.uniform3fv(p.at('uZenith'), scene.zenith);
    gl.uniform3fv(p.at('uHorizon'), scene.horizon);
    gl.uniform3fv(p.at('uBounce'), scene.bounce);
    gl.uniform3fv(p.at('uLand'), scene.landColor);
    gl.uniform2f(p.at('uFog'), frame.fogStart, frame.fogRange);
    gl.uniform1i(p.at('uCity'), scene.city);
    gl.uniform1i(p.at('uShadow'), 0);
    gl.uniform1f(p.at('uTexel'), 1 / this.broad.size);
    gl.uniformMatrix4fv(p.at('uLightNear'), false, scene.nearLight || scene.light);
    gl.uniform1i(p.at('uShadowNear'), 1);
    gl.uniform1f(p.at('uNear'), scene.nearAt ? 1 : 0);
    gl.uniform1f(p.at('uNearTexel'), 1 / this.close.size);
    return p;
  }

  /// `frame`: viewProj, eye, fogStart, fogRange, highlight (chunk, start, count) or null, and
  /// focus: where to sharpen shadows ({x, z, radius}), null for nowhere, undefined to leave them be.
  draw(frame) {
    const gl = this.gl, scene = this.scene;
    if (scene && frame.focus === null) scene.nearAt = null;
    else if (scene && frame.focus) {
      const to = frame.focus, at = scene.nearAt;
      if (!at || Math.hypot(to.x - at.x, to.z - at.z) > at.radius * 0.28 || to.radius > at.radius * 1.35 || to.radius < at.radius / 1.35) {
        this.focusShadows(to);
      }
    }
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0.03, 0.08, 0.15, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!scene) return;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.close.map);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.broad.map);

    // sky, then the flat ground layers painted in order without depth
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    const sky = this.use('sky', frame);
    gl.uniformMatrix4fv(sky.at('uInverse'), false, invert(frame.viewProj));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.use('ground', frame);
    gl.bindVertexArray(scene.land);
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(scene.ground.vao);
    gl.drawElements(gl.TRIANGLES, scene.ground.count, gl.UNSIGNED_INT, 0);

    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS);
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    this.use('building', frame);
    const planes = frustum(frame.viewProj);
    for (const chunk of scene.chunks) {
      if (!visible(planes, chunk.min, chunk.max)) continue;
      gl.bindVertexArray(chunk.vao);
      gl.drawElements(gl.TRIANGLES, chunk.count, gl.UNSIGNED_INT, 0);
    }

    gl.disable(gl.CULL_FACE);
    this.use('tree', frame);
    for (const trees of scene.trees) {
      gl.bindVertexArray(trees.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, trees.vertices, trees.instances);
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
      gl.bindVertexArray(chunk.vao);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, start * 4);
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.depthMask(true); gl.depthFunc(gl.LESS);
    }
    gl.bindVertexArray(null);
  }
}
