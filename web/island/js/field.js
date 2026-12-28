// The Island Story's ground cover near the visitor: rice in its rows, lawn, reeds along the water. No list of blades is
// kept: each tuft works out from its place on the ground whether something grows there, by the same rules that paint the
// fields (renderer.js, RICELIB), and bends away from whoever walks through it.
// It also draws the map those rules need: where the sand and the streets are (roads.js), and how far out the sea is.

import { COMMON, RICELIB, SKY_VS } from './renderer.js';
import { MAP, mapBox, roadMap, stations, decode } from './roads.js';
import { KINDS } from './traffic.js';
import { ahead } from './priority.js';
import { FAR_STEP } from './coast.js';

const SCOOTER = KINDS.indexOf('scooter'), DRIFT = 0.55;         // DRIFT: metres a second a vehicle moves over at most

const SIZE = MAP;
export const LAND = 20, FAR_OUT = 235;                 // the sea's distance is written from 20 m inland to 235 m out, a metre a step

const MAP_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 2) in float aKind;
uniform vec4 uBox;
flat out float vBare;
void main() {
  int kind = int(aKind + 0.5);
  vBare = kind <= 7 ? 0.2 : kind == 9 ? 1.0 : 0.96;     // parks grow grass, not rice; the rest is sand, or a little less: paving
  gl_Position = kind == 0 || kind >= 10 && kind <= 17 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4((aPos.xz - uBox.xy) * uBox.zw * 2.0 - 1.0, 0.0, 1.0);      // the streets have a map of their own
}`;
const MAP_FS = `#version 300 es
precision mediump float;
flat in float vBare;
out vec4 outColor;
void main() { outColor = vec4(vBare, 0.0, 0.0, 1.0); }`;
const OVER_FS = `#version 300 es
precision mediump float;
uniform mediump sampler2D uSource;
out vec4 outColor;
void main() { outColor = texelFetch(uSource, ivec2(gl_FragCoord.xy), 0); }`;
const GREEN_FS = `#version 300 es
precision mediump float;
uniform mediump sampler2D uSource;
out vec4 outColor;
void main() {
  float least = 1.0; ivec2 at = ivec2(gl_FragCoord.xy) * 8;
  for (int i = 0; i < 64; i++) least = min(least, texelFetch(uSource, at + ivec2(i % 8, i / 8), 0).r);
  outColor = vec4(least < 79.5 / 255.0 ? 1.0 : 0.0, least < 30.5 / 255.0 ? 1.0 : 0.0, 0.0, 1.0);
}`;

/// All that is known of the ground without drawing it, four bytes for each of its squares: how bare it is, the sea's
/// distance, the two of the streets (roads.js, `ways`). `cover`: what covers the land in the open country (country.js).
export function sown(ways, { coast, box, pavements, cover }) {
  const out = new Uint8Array(SIZE * SIZE * 4), strand = coast?.strand ? coast.code(-coast.strand, LAND) : 255;
  coast?.write(out, SIZE, box, 1 / box[2], 1 / box[3], LAND);
  for (let i = 0, o = 0; i < SIZE * SIZE; i++, o += 4) {
    const near = ways ? Math.max(ways[i * 2], ways[i * 2 + 1]) : 0;                    // grass, never rice, for three metres beside a street
    out[o] = Math.max(near > 128 ? 115 : near > 32 ? 51 : 0, out[o + 1] > strand ? 255 : 0);       // behind a reef, and where the swell breaks, sand goes down to the water, whatever the map leaves between
    if (ways) { out[o + 2] = ways[i * 2]; out[o + 3] = ways[i * 2 + 1]; }
  }
  if (cover) {                                             // rice where rice is; under the trees, mangroves too, and in the parks, grass
    const [x0, z0, iw, id] = cover.box, n = cover.size, { map } = cover, across = Int32Array.from({ length: SIZE }, (_, i) => Math.floor((box[0] + (i + 0.5) / SIZE / box[2] - x0) * iw * n));
    for (let j = 0; j < SIZE; j++) { const v = Math.floor((box[1] + (j + 0.5) / SIZE / box[3] - z0) * id * n); if (v < 0 || v >= n) continue;
      for (let i = 0, o = j * SIZE * 4; i < SIZE; i++, o += 4) { const u = across[i]; if (u < 0 || u >= n) continue; const k = map[v * n + u]; if (k === WOOD && out[o] === 255) out[o] = 51; if (k && k < OWN && k !== RICE && out[o] < 51) out[o] = 51; } }
  }
  pavements?.cover(box, SIZE, i => { out[i * 4] = Math.max(out[i * 4], 176); });       // nothing grows through a pavement
  return out;
}
const LEVEL = new Float32Array(4);
const RICE = 5, WOOD = 2, OWN = 251; // among the kinds of land cover; from there on a town says itself what lies there

const BLADE_VS = COMMON + RICELIB + `
layout(location = 0) in vec4 aBlade;                  // across (-1 to 1), up (0 to 1), which blade, how many there are
uniform mat4 uViewProj;
uniform sampler2D uInfo, uField;
uniform highp isampler2D uHill;                       // tenths of a metre, at the corners of the land's own grid (renderer.js, relief)
uniform vec4 uHillAt;                                 // its first column and row, metres between two, columns; 0 metres where all is level
uniform vec4 uBox, uFieldBox;
/// How high the land is drawn at p, and how steep it is there.
float hillAt(vec2 p, out float climb) {
  climb = 0.0; if (uHillAt.z <= 0.0) return 0.0;
  vec2 g = (p - uHillAt.xy) / uHillAt.z; ivec2 most = textureSize(uHill, 0) - 2, i = clamp(ivec2(floor(g)), ivec2(0), most); vec2 f = clamp(g - vec2(i), 0.0, 1.0);
  float a = float(texelFetch(uHill, i, 0).r), d = float(texelFetch(uHill, i + 1, 0).r), b = float(texelFetch(uHill, i + (f.y > f.x ? ivec2(0, 1) : ivec2(1, 0)), 0).r);      // the triangle it is on
  vec2 way = f.y > f.x ? vec2(d - b, b - a) : vec2(b - a, d - b); climb = length(way) * 0.1 / uHillAt.z;
  return (a + dot(way, f)) * 0.1;
}
uniform vec4 uGrid;                                   // first cell x, z, cells a side, metres a cell
uniform vec3 uReachOf;                                // from, to, and how much larger a tuft is drawn
uniform int uFields;                                  // what the open land grows (cities.js, LANDS): 1 rice, 2 dry scrub, else grass
uniform vec2 uWalker;
out vec3 vWorld;
out vec3 vColour;
out float vUp;
void main() {
  int n = int(uGrid.z);
  vec2 cell = uGrid.xy + vec2(gl_InstanceID % n, gl_InstanceID / n);
  float r1 = hash21(cell + 0.5), r2 = hash21(cell + 71.0), r3 = hash21(cell.yx + 133.0);
  vec2 at = (cell + 0.5 + (vec2(r1, r2) - 0.5) * 0.95) * uGrid.w;
  float away = distance(at, uEye.xz), size = 1.0 - smoothstep(uReachOf.y * 0.72, uReachOf.y, away + r3 * 3.0);
  size *= smoothstep(uReachOf.x - 1.5, uReachOf.x + 0.5, away + r3);
  vec4 info = textureLod(uInfo, (at - uBox.xy) * uBox.zw, 0.0);
  vec4 map_ = textureLod(uField, (at - uFieldBox.xy) * uFieldBox.zw, 0.0);
  float bare = map_.r;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (size <= 0.01 || bare > 0.60 + r1 * 0.08 || max(map_.b, map_.a) * 8.0 - 4.0 > 0.05 - r1 * 0.5 || info.r > 0.30 || info.b > 0.46) return;
  float pick, dike, open = openLand(info.r, info.b);
  paddyAt(at, pick, dike);
  float climb, foot = hillAt(at, climb), storey = fract(foot / 0.45 + 0.217), lip = min(climb * 1.05, 0.26); if (climb > 0.004 && (storey < lip || storey > 1.0 - lip * 0.8)) dike = 1.0;      // the banks of a terrace (GROUND_FS)
  if (foot < -0.3) return;
  if (bare > 0.12) open = 0.0;                         // a park, or the edge of a road: grass, never rice
  float tall, wide = 0.010, lean = 0.30;
  vec3 low, high;
  if (uFields == 1 && open > 0.6 && dike < 0.5) {      // rice, by the age of its field
    vec3 paint = riceColour(pick);
    if (pick >= 0.82) { tall = 0.26; if (r3 < 0.45) return; }                         // seedlings standing in water
    else tall = pick >= 0.62 ? 0.86 : pick < 0.34 ? 0.74 : 0.60;
    low = paint * 0.42; high = min(paint * 1.32, vec3(1.0));
    if (pick >= 0.62 && pick < 0.82) { lean = 0.55; high = vec3(0.80, 0.66, 0.30); }   // ripe: heads heavy with grain
  } else {                                            // grass: thick on the banks and in the open, thin between the houses
    float yard = 1.0 - open, patchy = noise(at * 0.33);
    float worn = max(smoothstep(0.52, 0.58, noise(at * 0.085 + 31.0)), smoothstep(0.60, 0.72, noise(at * 0.16 + 57.0))) * yard;
    if (worn > 0.4 || r3 > 0.35 + patchy * 0.9) return;
    tall = mix(0.24, 0.13, yard) * (0.6 + patchy * 0.9);
    vec3 paint = mix(vec3(0.52, 0.62, 0.22), vec3(0.66, 0.68, 0.30), r2);
    if (uFields == 2) {                                // on the limestone: straw, thicker and greener where some earth has gathered, none where the stone comes through (the ground's own paint, renderer.js)
      float small_ = noise(at * 0.83 + 3.0), low_ = smoothstep(0.44, 0.74, noise(at * 0.052 + 13.0) * 0.45 + noise(at * 0.21) * 0.33 + small_ * 0.22);
      float bare = smoothstep(0.57, 0.70, noise(at * 0.085 + 41.0) * 0.42 + noise(at * 0.34 + 5.0) * 0.36 + small_ * 0.22);
      if (r3 > (0.30 + low_ * 0.55) * (1.0 - bare)) return;
      paint = mix(mix(vec3(0.72, 0.62, 0.40), vec3(0.62, 0.55, 0.34), r2), vec3(0.47, 0.47, 0.25), low_ * (0.4 + 0.5 * r1)); tall *= 1.05 + low_ * 0.7;
    }
    low = paint * 0.92; high = paint * 1.15; wide = 0.008; lean = 0.55;
    if (info.b > 0.16) { tall = 0.5 + 0.9 * patchy; wide = 0.014; high = vec3(0.50, 0.54, 0.24); }                 // reeds and wild cane by the water
  }
  float k = aBlade.z, turn = (r1 + k / aBlade.w) * 6.2832 + r2 * 3.0, own = hash21(vec2(k, r2 * 91.0));
  tall *= (0.65 + 0.55 * own) * size; wide *= uReachOf.z * (0.8 + 0.5 * own);
  vec2 dir = vec2(cos(turn), sin(turn)), side = vec2(-dir.y, dir.x);
  float up = aBlade.y, bend = lean * (0.35 + own) * up * up;
  // The wind: a light air that swells and drops slowly from place to place and never crosses the field as a wave. Blades of
  // one tuft move nearly together, the next tuft out of step; the foot stays put and most of the bend is at the tip.
  float air = (0.35 + 0.65 * smoothstep(0.30, 0.72, noise(at * 0.021 + uTime * vec2(0.021, 0.013)))) * mix(0.35, 1.0, open);     // calm between the houses
  float own_ = noise(at * 0.45) * 9.0 + 2.5 * sin(uTime * 0.13 + noise(at * 0.17 + 40.0) * 7.0) + r1 * 1.1 + own * 0.5;
  float sway = 0.55 * sin(uTime * 1.15 + own_) + 0.30 * sin(uTime * 1.93 + own_ * 1.7) + 0.15 * sin(uTime * 3.7 + own_ * 2.9);
  vec2 push = dir * bend + (vec2(0.85, 0.53) * (0.045 + 0.055 * sway) + vec2(-0.53, 0.85) * 0.018 * sin(uTime * 0.9 + own_ * 2.3)) * air * up * up;
  float tread = 1.0 - smoothstep(0.15, 0.85, distance(at, uWalker));
  push += normalize(at - uWalker + 1e-3) * tread * 0.9 * up;
  vec3 p = vec3(at.x, foot, at.y);
  p.xz += dir * (0.02 + 0.055 * own) * (uGrid.w / 0.3) + push * tall;
  p.y += tall * up * (1.0 - 0.30 * dot(push, push)) * (1.0 - 0.6 * tread);
  vec3 toEye = uEye - p; vec2 across = normalize(vec2(-toEye.z, toEye.x));
  p.xz += mix(side, across, 0.65) * aBlade.x * wide * (1.0 - 0.85 * up * up);
  vWorld = p;
  vColour = mix(low, high, up * (0.7 + 0.45 * own)) * (0.86 + 0.28 * r2);
  vUp = up;
  gl_Position = uViewProj * vec4(p, 1.0);
}`;

const BLADE_FS = COMMON + `
in vec3 vWorld;
in vec3 vColour;
in float vUp;
out vec4 outColor;
void main() {
  float shade = leafShade(vWorld);
  vec3 V = normalize(uEye - vWorld), ambient = mix(uHorizon, uZenith, 0.5);
#ifdef NIGHT
  ambient *= mix(vec3(1.0), NIGHT_AMBIENT, uNight);
#endif
  float deep = 0.55 + 0.45 * vUp;
  vec3 col = lin(vColour) * (uSunColor * max(uSunDir.y, 0.0) * shade * 1.5 * deep + ambient * 0.85 * deep);
  col += lin(vColour * vec3(1.1, 1.1, 0.7)) * uSunColor * pow(max(dot(-V, uSunDir), 0.0), 3.0) * shade * vUp * 0.9;
  col += lin(vColour) * lamplight(vWorld, vec3(0.0, 1.0, 0.0)) * 1.8 * uNight;
  outColor = vec4(finish(col, vWorld), 1.0);
}`;

/// A tuft of `n` blades: five corners each, the tip a point.
function tuft(n) {
  const corners = [], index = [];
  for (let k = 0; k < n; k++) {
    const at = corners.length / 4;
    for (const [x, y] of [[-1, 0], [1, 0], [-1, 0.52], [1, 0.52], [0, 1]]) corners.push(x, y, k, n);
    index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3, at + 2, at + 3, at + 4);
  }
  return { corners: new Float32Array(corners), index: new Uint16Array(index) };
}

export class Field {
  /// `area`: the town's walkable box; `coast`: where its sea is (coast.js); `floors`: laid places, [x, z, wide, deep];
  /// `streets`: { lanes, pick }, the centre lines and the houses as the worker gives them; { ways, pavements } where they are known already.
  constructor(renderer, area, coast, floors = [], streets = null) {
    this.renderer = renderer;
    const small = renderer.tier?.name === 'mobile';
    this.rings = [{ cells: small ? 72 : 96, step: 0.3, from: 0, to: small ? 10.5 : 14, wide: 1, blades: small ? 4 : 5 },
      { cells: small ? 88 : 120, step: 0.72, from: small ? 10 : 13.5, to: small ? 31 : 44, wide: 2.3, blades: small ? 3 : 4 }];
    renderer.programs.blade = renderer.program(BLADE_VS, BLADE_FS);
    renderer.night.blade = [BLADE_VS, BLADE_FS];
    renderer.programs.fieldMap = renderer.program(MAP_VS, MAP_FS);
    renderer.programs.fieldOver = renderer.program(SKY_VS, OVER_FS);
    renderer.programs.fieldGreen = renderer.program(SKY_VS, GREEN_FS);
    const pad = 120, wide = area.maxX - area.minX + pad * 2, deep = area.maxZ - area.minZ + pad * 2;
    this.box = mapBox(area);
    this.pavements = streets?.pavements;
    this.open = coast?.open;
    this.reef = new Float32Array([coast?.reef || -(coast?.breaks || 0), FAR_STEP]);
    this.sand = coast?.tone;
    this.map(coast, floors, wide, deep, streets);
    const gl = renderer.gl;
    for (const ring of this.rings) {
      const { corners, index } = tuft(ring.blades);
      ring.vao = gl.createVertexArray(); ring.count = index.length; renderer.scene.arrays.push(ring.vao);
      gl.bindVertexArray(ring.vao);
      renderer.buffer(gl.ARRAY_BUFFER, corners);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      renderer.buffer(gl.ELEMENT_ARRAY_BUFFER, index);
      gl.bindVertexArray(null);
    }
    this.walker = [1e6, 1e6];
    renderer.field = this;
    if (renderer.trafficSource && streets) { renderer.trafficSource.keep = this.keep; this.solid = streets.solid; }
  }

  /// Red: how bare the ground is, 0.2 for grass, 0.45 beside and on a street, 0.69 where feet have worn it to the earth, 0.96 for paving, 1 for sand. Green: metres out to sea,
  /// from LAND inland. Blue and alpha: metres to the edge of the nearest carriageway and footpath, more than half on them.
  map(coast, floors, wide, deep, streets) {
    const r = this.renderer, gl = r.gl, scene = r.scene, picture = (unit, data) => {
      const texture = gl.createTexture();
      gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, SIZE, SIZE);
      if (data) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, data);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return texture;
    };
    this.sown = streets?.sown || sown(streets && roadMap(stations(streets.lanes, streets.pick, streets.floors), this.box, SIZE), { coast, box: this.box, pavements: this.pavements });
    const known = picture(gl.TEXTURE12, this.sown), texture = picture(gl.TEXTURE12), target = gl.createFramebuffer(), p = r.programs.fieldMap;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, SIZE, SIZE);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.disable(gl.DITHER);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.colorMask(true, false, false, false);               // only what the ground is drawn with; the rest is known
    gl.useProgram(p.program);
    gl.uniform4fv(p.at('uBox'), this.box);
    for (const part of scene.ground) { gl.bindVertexArray(part.vao); gl.drawElements(gl.TRIANGLES, part.count, part.type, 0); }
    gl.enable(gl.SCISSOR_TEST);
    for (const [x, z, w, d, bare = 0.96] of floors) {
      gl.clearColor(bare, 0, 0, 1);
      gl.scissor(Math.round((x - w / 2 - this.box[0]) / wide * SIZE), Math.round((z - d / 2 - this.box[1]) / deep * SIZE), Math.ceil(w / wide * SIZE), Math.ceil(d / deep * SIZE));
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true);
    // the two together: the barer of what was drawn and what is known; the sea and the streets as they are
    const over = (program, from) => { gl.useProgram(program.program); gl.uniform1i(program.at('uSource'), 12); gl.bindTexture(gl.TEXTURE_2D, from); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    this.none = gl.createVertexArray(); scene.arrays.push(this.none);
    gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
    over(r.programs.fieldOver, known);
    gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
    // where nothing can grow for eight texels round, no blade need be tried
    const small = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, small); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, 256, 256);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, small);
    gl.viewport(0, 0, 256, 256);
    over(r.programs.fieldGreen, texture);
    gl.enable(gl.DITHER);
    this.look = gl.createBuffer(); scene.owned.push(this.look);              // read back later, when it is there: nothing waits for it
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.look); gl.bufferData(gl.PIXEL_PACK_BUFFER, 256 * 256 * 4, gl.STREAM_READ);
    gl.readPixels(0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); this.green = null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(target); gl.deleteRenderbuffer(small); gl.deleteTexture(known);
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
    this.texture = texture; scene.textures.push(texture);
    this.edges = !!streets;
    scene.gpuBytes += SIZE * SIZE * 4;
  }

  /// Whether the small map of where anything grows has come back from the graphics card.
  seen() {
    if (this.green) return true;
    const gl = this.renderer.gl;
    if (!this.fence || gl.clientWaitSync(this.fence, 0, 0) === gl.TIMEOUT_EXPIRED) return false;
    const four = new Uint8Array(256 * 256 * 4); gl.deleteSync(this.fence); this.fence = null;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.look); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, four); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.green = new Uint8Array(256 * 256); for (let i = 0; i < this.green.length; i++) this.green[i] = (four[i * 4] > 127 ? 1 : 0) + (four[i * 4 + 1] > 127 ? 2 : 0);
    return true;
  }

  /// Metres from (x, z) to the edge of the nearest carriageway, positive on it, between -4 and 4.
  road(x, z) {
    const i = Math.floor((x - this.box[0]) * this.box[2] * SIZE), j = Math.floor((z - this.box[1]) * this.box[3] * SIZE);
    return this.edges && i >= 0 && j >= 0 && i < SIZE && j < SIZE ? decode(this.sown[(j * SIZE + i) * 4 + 2]) : null;
  }

  /// For the traffic: how far to the side of its street's line something should drive or walk, `off` metres where there is
  /// room, else as near to that as the road goes; it moves over little by little. (nx, nz) points to the side.
  keep = (item, x, z, nx, nz, off, afoot) => {
    // looked up again every dozen frames, not all on the same one; less often for those on foot, and for what drives far from the visitor (`minded`, priority.js)
    if (item.aside !== undefined && (item.looked = (item.looked || 0) + 1) % (afoot ? 18 : item.minded === false ? 30 : 12)) return this.aside(item, item.wanted ?? off, afoot);
    if (item.looked === undefined) item.looked = Math.floor(Math.abs(x * 7 + z)) % 12;
    let want = off;
    const room = o => this.road(x + nx * o, z + nz * o), at = room(off);
    if (at === null) {                                   // beyond the map of the ground, in the country round a town: only out of the houses
      const wide = item.kind === SCOOTER ? 0.4 : 1; item.wanted = off;
      if (this.solid && !afoot) for (let k = 0; k < 5 && this.solid(x + nx * (item.wanted + Math.sign(off) * wide), z + nz * (item.wanted + Math.sign(off) * wide)); k++) item.wanted -= off * 0.25;
      return this.aside(item, item.wanted, afoot);
    }
    const walk = afoot && this.pavements && this.walk(item, x, z, nx * Math.sign(off), nz * Math.sign(off));
    if (walk) want = walk * Math.sign(off);
    else if (afoot) {                                    // people keep to the side; where a house stands there, to the edge of the road
      const out = off + Math.sign(off) * 0.4;
      if (this.solid?.(x + nx * out, z + nz * out)) for (let k = 0; k < 16 && (room(want) < -0.3 || this.solid(x + nx * want, z + nz * want)); k++) want -= Math.sign(off) * 0.4;
    } else if (at < (item.kind === SCOOTER ? 0.6 : 0.9)) {        // a car is wider: all four wheels on the road, where there is room
      let best = at;
      for (let k = 1; k <= 8; k++) for (const o of [off - Math.sign(off) * k * 0.4, off + Math.sign(off) * k * 0.4]) { if (best >= (item.kind === SCOOTER ? 0.6 : 0.9)) break; const r = room(o); if (r > best + 0.05) { best = r; want = o; } }
    }
    if (!afoot && this.solid) {                          // where a house stands on the edge of the road
      const s = Math.sign(want) || 1, wide = item.kind === SCOOTER ? 0.5 : 1.1;
      for (let k = 0; k < 6 && this.solid(x + nx * (want + s * wide), z + nz * (want + s * wide)) && !this.solid(x + nx * (want - s * wide), z + nz * (want - s * wide)); k++) want -= s * 0.4;
    }
    item.pinch = false;
    if (!afoot && this.solid && item.minded && item.cruise) {       // and where one stands further on: it moves over in time, and slows down for it
      const wide = item.kind === SCOOTER ? 0.75 : 1.25;
      for (const far of [4, 8, 12, 16]) {
        const p = ahead(item, far, 0); if (!p) break; const free = o => !this.solid(p.x - p.hz * o, p.z + p.hx * o), s = Math.sign(want) || 1; if (free(want + s * wide) && free(want)) continue;
        for (let k = 1; k <= 8; k++) if (free(want - s * (k * 0.35 - wide)) && free(want - s * k * 0.35)) { want -= s * k * 0.35; item.pinch = true; break; }
      }
    }
    item.wanted = want;
    return this.aside(item, want, afoot);
  };

  /// How far out from (x, z) along (nx, nz) someone walks on the pavement there, each on a line of their own; 0 without one.
  walk(item, x, z, nx, nz) {
    for (let o = 1.2; o < 7.5; o += 0.5) {
      const on = this.pavements.on(x + nx * o, z + nz * o);
      if (on) { const own = Math.abs(Math.sin((item.side || 0) * 91.7 + (item.path?.kind || 0))); return o - on.out + 0.4 + own * Math.max(0, on.w - 0.85); }
    }
    return 0;
  }

  aside(item, want, afoot) {
    const dt = Math.max(0, Math.min(0.1, (item.clock ?? 0) - (item.kept_at ?? 0))) || (item.clock === undefined ? 1 / 60 : 0), most = (afoot ? 1 : item.pinch ? DRIFT * 2 : DRIFT) * dt; item.kept_at = item.clock;
    return item.aside = item.aside === undefined ? want : item.aside + Math.max(-most, Math.min(most, (want - item.aside) * (1 - Math.exp(-dt * (item.pinch ? 5 : 2.2)))));
  }

  /// Whether (x, z) is open land where a crop may stand: no street and its edge, no park, no sand, no paving.
  plain(x, z) {
    if (!this.seen()) return false; const u = (x - this.box[0]) * this.box[2], v = (z - this.box[1]) * this.box[3]; if (!(u >= 0 && v >= 0 && u < 1 && v < 1)) return false;
    return this.green[Math.floor(v * 256) * 256 + Math.floor(u * 256)] > 1 && this.sown[(Math.floor(v * SIZE) * SIZE + Math.floor(u * SIZE)) * 4] < 31;
  }

  /// Can something grow in the square from (x, z), `side` metres wide?
  grows(x, z, side) {
    if (!this.seen()) return true;
    const at = (v, k) => Math.max(0, Math.min(255, Math.floor((v - this.box[k]) * this.box[k + 2] * 256)));
    for (let j = at(z, 1); j <= at(z + side, 1); j++) for (let i = at(x, 0); i <= at(x + side, 0); i++) if (this.green[j * 256 + i]) return true;
    return false;
  }

  draw(renderer, frame) {
    const gl = renderer.gl, p = renderer.use('blade', frame), [ex, , ez] = frame.eye;
    const f = frame.viewProj, fx = f[3], fz = f[11], l = Math.hypot(fx, fz) || 1;        // the way one looks
    gl.uniform1i(p.at('uInfo'), 2);
    gl.uniform1i(p.at('uField'), 12);
    const land = renderer.scene.relief; gl.uniform1i(p.at('uHill'), 6); gl.uniform4fv(p.at('uHillAt'), land ? land.start : LEVEL);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, land ? land.texture : null); gl.activeTexture(gl.TEXTURE0);
    gl.uniform4fv(p.at('uBox'), renderer.scene.box);
    gl.uniform4fv(p.at('uFieldBox'), this.box);
    gl.uniform2f(p.at('uWalker'), ...this.walker);
    gl.uniform1i(p.at('uFields'), renderer.scene.fields);
    gl.disable(gl.CULL_FACE);
    const planes = frame.planes, PARTS = 4;
    for (const ring of this.rings) {
      const n = ring.cells / PARTS, side = n * ring.step, ahead = ring.cells * ring.step / 2 * 0.55;       // most of it in front
      const x0 = Math.floor((ex + fx / l * ahead) / ring.step - ring.cells / 2), z0 = Math.floor((ez + fz / l * ahead) / ring.step - ring.cells / 2);
      gl.uniform3f(p.at('uReachOf'), ring.from, ring.to, ring.wide);
      gl.bindVertexArray(ring.vao);
      for (let i = 0; i < PARTS; i++) for (let j = 0; j < PARTS; j++) {
        const cx = x0 + i * n, cz = z0 + j * n, x = cx * ring.step, z = cz * ring.step;
        const [low, high] = land ? renderer.rise(x, z, side) : LEVEL;
        if (planes && !planes.every(q => q[0] * (q[0] > 0 ? x + side + 0.5 : x - 0.5) + q[1] * (q[1] > 0 ? high + 1.6 : low) + q[2] * (q[2] > 0 ? z + side + 0.5 : z - 0.5) + q[3] >= 0)) continue;
        if (Math.hypot(Math.max(x - ex, 0, ex - x - side), Math.max(z - ez, 0, ez - z - side)) > ring.to || !this.grows(x, z, side)) continue;
        gl.uniform4f(p.at('uGrid'), cx, cz, n, ring.step);
        gl.drawElementsInstanced(gl.TRIANGLES, ring.count, gl.UNSIGNED_SHORT, 0, n * n);
        renderer.stats.draws++; renderer.stats.tris += ring.count / 3 * n * n;
      }
    }
    gl.bindVertexArray(null);
  }
}
