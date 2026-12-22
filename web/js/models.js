// The Island Story's 3D models: draws the GLB files of assets/models inside the viewer's own frame (same depth
// buffer, sun, sky, shadows and haze), skins the people on the GPU and draws every repeated thing as instances.
// Stage lays out a town's places from story-data.js. A missing file is simply not drawn: the story keeps its
// flat figures and icons for it.

import { COMMON, SURFLIB } from './renderer.js';
import { loadModels, pose, variety } from './glb.js';
import { KINDS, FLOATS } from './traffic.js';
import { Wild } from './wild.js';
import { Field } from './field.js';
import { Refined } from './refine.js';
import { footprint } from './obstacles.js';
import { Rides } from './rides.js';
import { LEFT } from './riding.js';
import { PLAY_PROPS } from './activities.js';
import { QUEST_PROPS, ENV_PROPS, PLACE_PROPS, RIDE_PROPS } from './props3d.js';

const STRIDE = 23;                       // place 4, skin+scale 4, top+bone row 4, bottom, hair, accent 3 each, tilt 2
const BONES = 16, ROWS = 96;             // joints a skeleton may have, skinned copies a frame
const NEAR = 30, FAR = 120;              // full people to 30 m, simpler to 120 m, then the story's flat figures

const MODEL_VS = `#version 300 es
precision highp float;
precision highp int;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUV;
layout(location = 3) in vec4 aColor;
layout(location = 4) in vec4 aJoints;
layout(location = 5) in vec4 aWeights;
layout(location = 6) in vec4 iPlace;
layout(location = 7) in vec4 iSkin;
layout(location = 8) in vec4 iTop;
layout(location = 9) in vec3 iBottom;
layout(location = 10) in vec3 iHair;
layout(location = 11) in vec3 iAccent;
layout(location = 12) in vec2 iTilt;                              // a vehicle leaning: about its x, then its z
uniform mat4 uViewProj;
uniform highp sampler2D uBones;
uniform int uRigged;
uniform float uTime;
out vec3 vWorld, vNormal, vColor, vAccent, vAlt;
out vec2 vUv;
flat out int vSlot, vBare;
vec4 bone(int joint, int row) { return texelFetch(uBones, ivec2(joint * 3 + row, int(iTop.w)), 0); }
void main() {
  vec3 p = aPos, n = aNormal;
  if (uRigged == 1) {
    int a = int(aJoints.x), b = int(aJoints.y);
    vec4 r0 = bone(a, 0) * aWeights.x + bone(b, 0) * aWeights.y;
    vec4 r1 = bone(a, 1) * aWeights.x + bone(b, 1) * aWeights.y;
    vec4 r2 = bone(a, 2) * aWeights.x + bone(b, 2) * aWeights.y;
    p = vec3(dot(r0, vec4(aPos, 1.0)), dot(r1, vec4(aPos, 1.0)), dot(r2, vec4(aPos, 1.0)));
    n = vec3(dot(r0.xyz, aNormal), dot(r1.xyz, aNormal), dot(r2.xyz, aNormal));
  }
  vSlot = int(aColor.a * 8.0 + 0.5);
  if (vSlot == 8) p.z += sin(uTime * 2.3 - p.y * 2.4 + iPlace.x * 1.7 + iPlace.z) * 0.2 * aUV.y;      // a flag, freer at its free edge
  if (iTilt.x != 0.0 || iTilt.y != 0.0) {
    float cx = cos(iTilt.x), sx = sin(iTilt.x), cz = cos(iTilt.y), sz = sin(iTilt.y);
    mat3 tilt = mat3(cz, sz, 0.0, -sz, cz, 0.0, 0.0, 0.0, 1.0) * mat3(1.0, 0.0, 0.0, 0.0, cx, sx, 0.0, -sx, cx);
    p = tilt * p; n = tilt * n;
  }
  float c = cos(-iPlace.w), s = sin(-iPlace.w);
  mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  vWorld = turn * (p * iSkin.w) + iPlace.xyz;
  vNormal = turn * n;
  vec3 tint = vSlot == 1 ? iSkin.rgb : vSlot == 2 ? iTop.rgb : vSlot == 3 ? iBottom : vSlot == 4 ? iHair : vSlot == 5 || vSlot == 8 ? iAccent : vec3(1.0);
  vColor = aColor.rgb * tint;
  vAccent = iAccent;
  vAlt = aColor.rgb * (aUV.x > 89.0 ? iHair : iAccent);             // what a person's atlas paints over: hair on the head, else the accent
  vBare = distance(iTop.rgb, iSkin.rgb) < 0.02 ? 1 : 0;           // a bare chest takes no folds or collar
  vUv = aUV;
  gl_Position = uViewProj * vec4(vWorld, 1.0);
}`;

const MODEL_FS = COMMON + SURFLIB + `
in vec3 vWorld, vNormal, vColor, vAccent, vAlt;
in vec2 vUv;
flat in int vSlot, vBare;
uniform sampler2D uAtlas;
uniform int uRigged, uMask;
out vec4 outColor;
void main() {
  vec3 base = vColor;
  if (uMask == 1) {                                     // the atlas: red shows the accent, green darkens
    float region = floor(vUv.x / 10.0 + 0.001);
    vec2 tile = vec2(mod(region, 3.0), floor(region / 3.0));
    vec2 st = (tile + clamp(fract(vUv), 0.01, 0.99)) / vec2(3.0, 2.0);
    vec2 m = textureGrad(uAtlas, st, dFdx(vUv) / vec2(3.0, 2.0), dFdy(vUv) / vec2(3.0, 2.0)).rg;
    base = mix(base, vAccent, m.r) * (1.0 - m.g * 0.55);
  } else if (uMask == 2) {                              // a person: red hair or accent, green shade, blue towards white
    float region = floor(vUv.x / 10.0 + 0.001);
    vec3 m;
    if (region > 7.5) m = texture(uAtlas, vec2(vUv.x - region * 10.0, vUv.y)).rgb;      // the head and torso unwrapped
    else {                                                                                // four cloth tiles
      vec2 st = vec2((region + clamp(fract(vUv.x), 0.01, 0.99)) * 0.25, 0.75 + clamp(fract(vUv.y), 0.01, 0.99) * 0.25);
      m = textureGrad(uAtlas, st, dFdx(vUv) * 0.25, dFdy(vUv) * 0.25).rgb;
    }
    if (vBare == 1 && vSlot == 2) m = vec3(0.0);
    bool head = region > 8.5;
    base = mix(base, vAlt, m.r) * mix(vec3(1.0), head ? vec3(0.42, 0.24, 0.2) : vec3(0.45), m.g);    // features are drawn in warm lines
    base = mix(base, vec3(0.96, 0.95, 0.9), m.b);
  } else base *= texture(uAtlas, vUv).rgb;
  if (uRigged == 0 && vSlot != 7) base = mix(base, vec3(dot(base, vec3(0.3, 0.6, 0.1))), 0.22) * 0.94;       // paint, cloth and tile that the sun has worn
  vec3 V = normalize(uEye - vWorld), N = normalize(vNormal);
  if (dot(N, V) < 0.0) N = -N;
  if (uPaint > 0.5 && uRigged == 0 && vSlot != 6 && vSlot != 7) {       // the floors and walls of the painted places
    float up = step(0.7, abs(N.y));
    vec2 along = normalize(vec2(-N.z, N.x) + vec2(1e-5, 0.0));
    vec2 at = up > 0.5 ? vWorld.xz : vec2(dot(vWorld.xz, along), vWorld.y);
    vec2 s = texture(uSurf, vec3(at / 3.0, up > 0.5 ? 1.0 : 4.0)).rg;    // earth and leaves lie flat, damp climbs
    float wide = texture(uSurf, vec3(at / 13.0 + 0.37, 4.0)).r;
    base *= (1.0 + (s.r - 0.5) * 0.5) * (1.0 + (wide - 0.5) * 0.45);
    base = mix(base, base * vec3(0.62, 0.56, 0.42), s.g * 0.45);
  }
  float shade = sunShadow(vWorld, N), ndl = max(dot(N, uSunDir), 0.0);
  vec3 hemi = mix(uBounce * 0.9 + mix(0.08, 0.03, uNight), uZenith * 0.6 + mix(0.3, 0.09, uNight), N.y * 0.5 + 0.5);
#ifdef NIGHT
  hemi *= mix(vec3(1.0), NIGHT_AMBIENT, uNight);
#endif
  vec3 col = lin(base) * (uSunColor * ndl * shade * 0.85 + hemi * 0.8 + lamplight(vWorld, N) * 1.8 * uNight);
  if (vSlot == 6) {                                     // a flooded paddy mirrors the sky
    vec2 p = vWorld.xz;
    float ripple = noise(p * 1.7 + uTime * 0.25);
    col = mix(vec3(0.02, 0.2, 0.17), skyColor(reflect(-V, vec3(0.0, 1.0, 0.0))), 0.42 + 0.18 * ripple);
  }
  if (uRigged == 1) col += pow(1.0 - max(dot(N, V), 0.0), 3.0) * mix(uHorizon * 0.2, vec3(0.09, 0.15, 0.32), uNight);       // a soft rim on people, cool and clear by evening
  if (vSlot == 7) col = lin(base) * mix(0.8, 3.4, uNight);        // lantern paper and bulbs: lit by evening
  outColor = vec4(finish(col, vWorld), 1.0);
}`;

const DEPTH_FS = `#version 300 es
precision mediump float;
void main() {}`;

const BLOB_VS = `#version 300 es
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 iBlob;
uniform mat4 uViewProj;
out vec2 vAt;
void main() {
  vAt = aCorner;
  gl_Position = uViewProj * vec4(iBlob.x + aCorner.x * iBlob.w, iBlob.y + 0.03, iBlob.z + aCorner.y * iBlob.w, 1.0);
}`;

const BLOB_FS = `#version 300 es
precision mediump float;
in vec2 vAt;
out vec4 outColor;
void main() {
  float r = length(vAt);                                // a soft shade, darker right under the feet
  outColor = vec4(0.02, 0.04, 0.07, 0.34 * (1.0 - smoothstep(0.25, 1.0, r)) + 0.26 * (1.0 - smoothstep(0.0, 0.55, r)));
}`;

// ------------------------------------------------------------------------------------------------ the layer

export class ModelLayer {
  constructor(renderer) {
    this.renderer = renderer;
    const gl = renderer.gl;
    renderer.programs.model = renderer.program(MODEL_VS, MODEL_FS);
    renderer.night.model = [MODEL_VS, MODEL_FS];
    renderer.programs.modelDepth = renderer.program(MODEL_VS, DEPTH_FS);
    renderer.programs.modelBlob = renderer.program(BLOB_VS, BLOB_FS);
    this.models = new Map();
    this.textures = new Map();
    this.bones = new Float32Array(BONES * 12 * ROWS);
    this.boneTexture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.boneTexture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, BONES * 3, ROWS);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.row = 0;
    this.blobs = [];
    this.blobShape = this.makeBlob();
    gl.activeTexture(gl.TEXTURE0);
    renderer.layer = this;
  }

  makeBlob() {
    const gl = this.renderer.gl, vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    this.renderer.buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const instances = this.renderer.buffer(gl.ARRAY_BUFFER, new Float32Array(4), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
    return { vao, instances };
  }

  /// Loads the models of `names` that LICENSES.txt lists; the others are refused and left out.
  async load(base, names) {
    let listed = '';
    try { const r = await fetch(base + 'LICENSES.txt'); if (r.ok) listed = await r.text(); } catch { /* no assets: the flat figures stay */ }
    const urls = {};
    for (const name of names) if (listed.includes(`models/${name}.glb |`)) urls[name] = new URL(base + 'models/' + name + '.glb', document.baseURI).href;
    await loadModels(urls, (name, model) => { if (model) this.upload(name, model); });
  }

  /// Register a procedural mesh (same shape as decodeModel output, no texture/rig).
  register(name, model) {
    if (this.models.has(name) || !model) return;
    this.upload(name, { ...model, uv: model.uv || new Float32Array(model.position.length / 3 * 2), color: model.color || new Float32Array(model.position.length / 3 * 4).fill(1), image: null, imageKey: '', paint: 0, rig: null });
  }

  upload(name, model) {
    const gl = this.renderer.gl, vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const attribute = (at, data, size, type, normalized = false) => {
      this.renderer.buffer(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, type, normalized, 0, 0);
    };
    attribute(0, model.position, 3, gl.FLOAT); attribute(1, model.normal, 3, gl.FLOAT); attribute(2, model.uv, 2, gl.FLOAT); attribute(3, model.color, 4, gl.FLOAT);
    if (model.rig) { attribute(4, model.joints, 4, gl.UNSIGNED_BYTE); attribute(5, model.weights, 4, gl.FLOAT); }
    this.renderer.buffer(gl.ELEMENT_ARRAY_BUFFER, model.index, gl.STATIC_DRAW);
    const instances = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    for (const [at, size, offset] of [[6, 4, 0], [7, 4, 4], [8, 4, 8], [9, 3, 12], [10, 3, 15], [11, 3, 18], [12, 2, 21]]) {
      gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, STRIDE * 4, offset * 4); gl.vertexAttribDivisor(at, 1);
    }
    gl.bindVertexArray(null);
    this.models.set(name, { mesh: model.rig ? null : { position: model.position, index: model.index }, vao, instances, count: model.index.length, type: model.index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
      texture: this.shared(model.imageKey, model.bitmap), paint: model.paint, rig: model.rig, list: [], used: 0, fixed: false, at: null, reach: 0, size: Math.sqrt(model.position.reduce((most, _, i, p) => (i % 3 ? most : Math.max(most, p[i] ** 2 + p[i + 1] ** 2 + p[i + 2] ** 2)), 0)) });
    gl.activeTexture(gl.TEXTURE0);
  }

  /// One texture for every file that carries the same picture.
  shared(key, bitmap) {
    const known = key && this.textures.get(key);
    if (known) return known;
    const texture = this.texture(bitmap);
    if (key) this.textures.set(key, texture);
    return texture;
  }

  texture(bitmap) {
    const gl = this.renderer.gl, texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    if (bitmap) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return texture;
  }

  has(name) { return this.models.has(name); }

  /// Copies that never move: {x, y, z, yaw, scale, accent...}. Drawn while the camera is within `reach` metres of one.
  place(name, copies, reach = 1500) {
    const model = this.models.get(name);
    if (!model || !copies.length) return;
    model.list = []; for (const c of copies) this.pack(model.list, c, 0);
    model.fixed = true; model.reach = reach;
    model.placed = model.list.length;                            // copies added later in a frame go after these
    this.send(model);
  }

  pack(list, c, row) {
    const one = [1, 1, 1];
    list.push(c.x, c.y, c.z, c.yaw || 0, ...(c.skin || one), c.scale || 1, ...(c.top || one), row, ...(c.bottom || one), ...(c.hair || one), ...(c.accent || one), c.pitch || 0, c.roll || 0);
  }

  begin() {
    this.row = 0; this.blobs.length = 0;
    for (const model of this.models.values()) model.list.length = model.fixed ? model.placed : 0;
  }

  /// One moving copy for this frame. A skinned one is posed; where its head is comes back, in world space.
  add(name, c) {
    const model = this.models.get(name);
    if (!model) return null;
    if (!model.rig) { this.pack(model.list, c, 0); return null; }
    if (this.row >= ROWS) return null;
    const head = pose(model.rig, c.clip || 'idle', c.time || 0, this.bones, this.row * BONES * 12);
    this.pack(model.list, c, this.row++);
    const yaw = c.yaw || 0, scale = c.scale || 1, cos = Math.cos(yaw), sin = Math.sin(yaw);
    return { x: c.x + (head[0] * cos - head[2] * sin) * scale, y: c.y + head[1] * scale, z: c.z + (head[0] * sin + head[2] * cos) * scale };
  }

  blob(x, y, z, r) { this.blobs.push(x, y, z, r); }

  send(model) {
    const gl = this.renderer.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, model.instances);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(model.list), model.fixed ? gl.STATIC_DRAW : gl.DYNAMIC_DRAW);
    model.used = model.list.length / STRIDE;
  }

  commit() {
    const gl = this.renderer.gl;
    for (const model of this.models.values())                      // placed ones only when something was added, or must go
      if (!model.fixed || model.list.length > model.placed || model.used * STRIDE > model.placed) this.send(model);
    if (this.row) {
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, this.boneTexture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BONES * 3, this.row, gl.RGBA, gl.FLOAT, this.bones.subarray(0, this.row * BONES * 12));
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.blobShape.instances);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.blobs.length ? this.blobs : 4), gl.DYNAMIC_DRAW);
    gl.activeTexture(gl.TEXTURE0);
  }

  /// Whether a model has something to draw from `eye`. The copies of one model stand all over a town:
  /// it is the nearest that counts, not their middle.
  /// Copies added for this frame are near by nature. With `planes`, one copy at least must be on the screen.
  shown(model, eye, planes) {
    if (!model.used) return false;
    if (!eye) return true;
    const reach = model.fixed ? model.reach * model.reach : Infinity, { list, placed } = model, size = model.rig ? 3 : model.size;
    for (let i = 0; i < list.length; i += STRIDE) {
      if (model.fixed && i < placed && (list[i] - eye[0]) ** 2 + (list[i + 2] - eye[2]) ** 2 > reach) continue;
      if (!planes || planes.every(p => p[0] * list[i] + p[1] * list[i + 1] + p[2] * list[i + 2] + p[3] > -size * list[i + 7] - 0.3)) return true;
    }
    return false;
  }

  instances(program, eye, stats, planes) {
    const gl = this.renderer.gl;
    gl.uniform1i(program.at('uBones'), 4);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.boneTexture);
    for (const model of this.models.values()) {
      if (!this.shown(model, eye, planes)) continue;
      gl.uniform1i(program.at('uRigged'), model.rig ? 1 : 0);
      if (stats) { gl.uniform1i(program.at('uMask'), model.paint); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, model.texture); gl.uniform1i(program.at('uAtlas'), 3); }
      gl.bindVertexArray(model.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, model.count, model.type, 0, model.used);
      if (stats) { stats.draws++; stats.tris += model.count / 3 * model.used; }
    }
    gl.activeTexture(gl.TEXTURE0);
  }

  /// Called by the renderer after the buildings and the plants.
  draw(renderer, frame) {
    const gl = renderer.gl, program = renderer.use('model', frame);
    gl.disable(gl.CULL_FACE);
    this.instances(program, frame.eye, renderer.stats, frame.planes);
    if (!this.blobs.length) return;
    const blob = renderer.programs.modelBlob;
    gl.useProgram(blob.program);
    gl.uniformMatrix4fv(blob.at('uViewProj'), false, frame.viewProj);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.bindVertexArray(this.blobShape.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.blobs.length / 4);
    renderer.stats.draws++;
    gl.disable(gl.BLEND); gl.depthMask(true);
  }

  /// Called by the renderer while it draws its shadow maps: only the things that never move cast one.
  shadow(renderer, light) {
    const gl = renderer.gl, program = renderer.programs.modelDepth;
    gl.useProgram(program.program);
    gl.uniformMatrix4fv(program.at('uViewProj'), false, light);
    gl.uniform1i(program.at('uBones'), 4);
    for (const model of this.models.values()) {
      if (!model.fixed || !model.placed || model.floor) continue;          // a floor shades nothing
      gl.uniform1i(program.at('uRigged'), 0);
      gl.bindVertexArray(model.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, model.count, model.type, 0, model.placed / STRIDE);
    }
  }
}

// ------------------------------------------------------------------------------------------------ the stage

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
const BIG = new Set(['jukung', 'jukung_painted', 'candi_bentar', 'meru', 'stall', 'tedung', 'terrace', 'statue', 'penjor', 'lantern_post', 'string_lights', 'paving', 'umbul', 'cable_span', 'warung_sign', 'palm']);      // seen from anywhere in town

// What stands low on the ground, too low for the shadow maps: soft shade where it touches, [along its own z, radius].
const RESTS = { jukung: [[-2.1, 0.62], [-1, 0.85], [0, 0.95], [1, 0.85], [2.1, 0.62]], basket_banana: [[0, 0.36]], basket_rambutan: [[0, 0.36]], basket_mangosteen: [[0, 0.36]], crates: [[0, 0.75]], pot_plant: [[0, 0.32]], trash: [[0, 0.36]],
  warung_table: [[0, 0.8]], statue: [[0, 0.62]], canang: [[0, 0.16]], lantern_post: [[0, 0.16]], umbul: [[0, 0.16]], penjor: [[0, 0.2]], tedung: [[0, 0.18]], stall: [[-0.4, 1.15], [0.3, 0.9]] };

// The light each thing gives by evening: [along its own x, up, reach].
const LIGHTS = { lantern_post: [[0.42, 1.95, 10]], stall: [[1.2, 1.9, 6.5]], string_lights: [[-5, 2.7, 7], [0, 2.6, 7], [5, 2.7, 7]], candi_bentar: [[0, 1.4, 8]], warung_sign: [[0.62, 1.45, 6]] };
const CLIP = { idle: 'idle', walk: 'walk', run: 'walk', talk: 'talk', wave: 'wave', work: 'work', sit: 'sit', carry: 'carry' };
const PEOPLE = ['man', 'man_shorts', 'woman'];
const WORN = ['udeng', 'hat', 'cap', 'flower'];
const SKIN_TONES = ['#e0ae86', '#c68a62', '#a96f4a', '#8d5a3b'].map(hex), CLOTHS = ['#3a4560', '#6b2f2a', '#5b4a35', '#2d5c8a', '#4a2a5a', '#1f6b5a'].map(hex);

/// Which body and colours a person of the story wears.
export function look(tone, skins) {
  const woman = tone.body === 'woman' || tone.topKind === 'kebaya';
  const body = woman ? 'woman' : tone.bottomKind === 'sarong' ? 'man' : 'man_shorts';
  const skin = hex(skins[tone.skin] || tone.skin);
  return { body, skin, top: tone.topKind === 'bare' ? skin : hex(tone.top), bottom: hex(tone.bottom), hair: hex(tone.hairColor), accent: hex(tone.accent),
    worn: [tone.gear === 'udeng' && 'udeng', tone.gear === 'hat' && 'hat', tone.gear === 'cap' && 'cap', tone.flower && 'flower'].filter(Boolean), flower: tone.flower ? hex(tone.flower) : null };
}

const PLANTED = { palm: 'coconut', frangipani: 'frangipani' };        // props that wild.js grows

export class Stage {
  constructor(renderer, spec, world, skins) {
    this.spec = spec; this.world = world; this.skins = skins;
    this.layer = new ModelLayer(renderer);
    renderer.stylized = true;
    renderer.clearings = new Float32Array(32);
    renderer.clearings.set((spec.clearings || []).slice(0, 8).flatMap(([x, z, r]) => [x, z, r, 0]));
    this.extras = (spec.people || []).map(p => ({ ...p, look: look(p.tone, skins) }));
    this.walkers = this.procession();
    this.path = this.measure(spec.procession?.path || []);
    this.walked = 0; this.last = 0; this.shown = 0;
    this.ready = false;
  }

  async load() {
    const names = [...PEOPLE, ...PEOPLE.map(n => n + '_far'), ...WORN, ...new Set((this.spec.props || []).map(p => p.model).filter(name => !LEFT[name])), 'gebogan', 'tedung_hand', 'sprout', 'canang'];
    await this.layer.load(this.spec.base, [...new Set(names)]);
    for (const [name, make] of Object.entries(QUEST_PROPS)) this.layer.register(name, make());
    for (const [name, make] of Object.entries({ ...ENV_PROPS, ...PLACE_PROPS, ...RIDE_PROPS, ...PLAY_PROPS })) this.layer.register(name, make());
    const r = this.layer.renderer;
    if (r.scene) this.wild = new Wild(r, this.world.trees, this.world.blooms, this.spec.props.filter(p => PLANTED[p.model]).map(p => ({ kind: PLANTED[p.model], x: p.x, z: p.z, y: this.world.ground(p.x, p.z), size: p.scale, turn: p.yaw, ours: true })));
    if (r.scene && this.world.area) this.field = new Field(r, this.world.area, this.world.shoreline, this.spec.props.flatMap(p => (p.area ? [[p.x, p.z, ...p.area]] : p.model === 'terrace' ? [[p.x, p.z, 18, 15]] : [])));
    if (r.scene) this.refined = new Refined(r, this.world.things);
    if (r.scene) this.rides = new Rides(r);
    this.arrange();
    this.settle();
    this.ready = true;
    r.ownPeople = PEOPLE.every(n => this.layer.has(n));
    if (r.scene) { r.castShadows(r.scene.bounds); r.scene.nearAt = null; }
  }

  /// The things that stay put, one batch a model; rice shoots are strewn over each terrace.
  arrange() {
    const batches = new Map(), put = (name, copy) => (batches.get(name) || batches.set(name, []).get(name)).push(copy), lanterns = [];
    this.rests = [];
    for (const p of this.spec.props || []) {
      if (this.wild && PLANTED[p.model] || LEFT[p.model]) continue;
      if (p.area) {                                              // a floor, laid tile by tile on the ground's own height
        const accent = hex(p.accent);
        for (let x = 1 - p.area[0] / 2; x < p.area[0] / 2; x += 2) for (let z = 1 - p.area[1] / 2; z < p.area[1] / 2; z += 2) {
          const shade = 0.93 + 0.07 * Math.abs(Math.sin(x * 12.9 + z * 4.1));
          put(p.model, { x: p.x + x, y: this.world.ground(p.x + x, p.z + z), z: p.z + z, accent: accent.map(v => v * shade) });
        }
        continue;
      }
      const y = p.afloat ? 0.02 : this.world.ground(p.x, p.z) + (p.y || 0);
      put(p.model, { x: p.x, y, z: p.z, yaw: p.yaw || 0, scale: p.scale || 1, accent: p.accent && hex(p.accent) });
      if (this.layer.has(p.model)) for (const [along, up, reach] of LIGHTS[p.model] || []) lanterns.push([p.x + along * Math.cos(p.yaw || 0), y + up, p.z + along * Math.sin(p.yaw || 0), reach]);
      const foot = this.world.ground(p.x, p.z);
      if (Math.abs(y - foot) < 0.3) for (const [along, r] of RESTS[p.model] || []) this.rests.push([p.x - Math.sin(p.yaw || 0) * along, foot + 0.035, p.z + Math.cos(p.yaw || 0) * along, r * (p.scale || 1)]);
      if (p.model !== 'terrace') continue;
      for (let step = 0; step < 3; step++) for (let i = -8; i <= 8; i += 0.8) for (let j = 0.8; j < 4.5; j += 0.8) {
        const u = i + Math.sin(i * 7 + j * 3) * 0.1, v = -7.5 + step * 5 + j, cos = Math.cos(p.yaw || 0), sin = Math.sin(p.yaw || 0);
        put('sprout', { x: p.x + u * cos - v * sin, y: y + 0.17 + step * 0.42, z: p.z + u * sin + v * cos, yaw: i * 3 + j, scale: 0.85 + 0.3 * Math.abs(Math.sin(i * 5 + j)) });
      }
    }
    for (const [name, copies] of batches) this.layer.place(name, copies, BIG.has(name) ? 1500 : name === 'sprout' ? 90 : FAR);
    const floor = this.layer.models.get('paving');
    if (floor) floor.floor = true;
    this.layer.renderer.lanterns = lanterns;
  }

  /// Tells what stands in the way (obstacles.js): the places as their own triangles have it. What lies on a table, hangs
  /// overhead or is stepped over has no part between the knee and the head, or none of its own.
  settle() {
    const ways = this.world.obstacles, feet = new Map();
    for (const p of this.spec.props || []) {
      if (!ways || p.area || p.y > 0.3 || LEFT[p.model]) continue;
      if (PLANTED[p.model]) { ways.grow(PLANTED[p.model], p.x, p.z, p.scale); continue; }
      const mesh = this.layer.models.get(p.model)?.mesh;
      if (!mesh) continue;
      if (!feet.has(p.model)) feet.set(p.model, footprint(mesh.position, { index: mesh.index }));
      ways.add(feet.get(p.model), { x: p.x, z: p.z, yaw: p.yaw, scale: p.scale });
    }
    for (const model of this.layer.models.values()) model.mesh = null;
  }

  procession() {
    const spec = this.spec.procession;
    if (!spec) return [];
    const cloth = ['#f4c430', '#c93f8a', '#f1ece2', '#e8a21f', '#b8418f', '#f4c430'];
    const porters = Array.from({ length: spec.porters }, (_, i) => ({ gap: (i + 2) * spec.gap, clip: 'carry', load: 'gebogan',
      look: look({ skin: ['light', 'medium', 'deep'][i % 3], hairColor: '#1a100c', topKind: 'kebaya', top: cloth[i % cloth.length], bottomKind: 'sarong', bottom: i % 2 ? '#6b2f2a' : '#4a2a5a', accent: i % 2 ? '#e8b23c' : '#c7342f', flower: '#fff1b8', body: 'woman' }, this.skins) }));
    const bearers = [['#e8a91c', 0], ['#f4f0e6', 1]].map(([cloth, i]) => ({ gap: i * spec.gap, clip: 'walk', load: 'tedung', shade: hex(cloth),
      look: look({ skin: i ? 'deep' : 'medium', hairColor: '#1a100c', topKind: 'shirt', top: '#f4f1e8', bottomKind: 'sarong', bottom: '#efe4c4', accent: '#f0ead8', gear: 'udeng' }, this.skins) }));
    return [...bearers, ...porters];
  }

  measure(path) {
    const legs = path.map((a, i) => { const b = path[(i + 1) % path.length]; return { a, b, length: Math.hypot(b[0] - a[0], b[1] - a[1]) }; });
    return { legs, total: legs.reduce((s, l) => s + l.length, 0) };
  }

  /// Where the walker `s` metres along the loop stands, and which way it goes.
  along(s) {
    let d = ((s % this.path.total) + this.path.total) % this.path.total;
    for (const l of this.path.legs) {
      if (d <= l.length) { const f = d / (l.length || 1); return { x: l.a[0] + (l.b[0] - l.a[0]) * f, z: l.a[1] + (l.b[1] - l.a[1]) * f, heading: Math.atan2(l.b[0] - l.a[0], -(l.b[1] - l.a[1])) }; }
      d -= l.length;
    }
    return { x: this.path.legs[0].a[0], z: this.path.legs[0].a[1], heading: 0 };
  }

  /// True where a walker of the procession stands closer to (x, z) than to (fromX, fromZ): you may leave, not push in.
  crowds(x, z, fromX, fromZ) {
    return this.walkers.some(w => w.at && Math.hypot(w.at.x - x, w.at.z - z) < 0.75 && Math.hypot(w.at.x - x, w.at.z - z) < Math.hypot(w.at.x - fromX, w.at.z - fromZ));
  }

  /// One person: the near or far body by distance, its blob of shade and what it wears or carries.
  person(p, eye) {
    const d = Math.hypot(p.x - eye[0], p.z - eye[2]);
    if (d > FAR || !this.layer.has(p.look.body)) return false;
    const name = d > NEAR && this.layer.has(p.look.body + '_far') ? p.look.body + '_far' : p.look.body;
    const { skin, top, bottom, hair, accent } = p.look;
    const clip = CLIP[p.clip] || 'idle', own = p.seed === undefined ? { clip, time: p.time } : variety(p.seed, clip, p.time);
    const head = this.layer.add(name, { x: p.x, y: p.y, z: p.z, yaw: p.heading, skin, top, bottom, hair, accent, clip: own.clip, time: own.time });
    if (!head) return false;
    this.shown++;
    if (p.clip !== 'sit') this.layer.blob(p.x, p.y, p.z, 0.34);
    if (d < 60) for (const worn of p.look.worn) this.layer.add(worn, { x: head.x, y: head.y, z: head.z, yaw: p.heading, accent: worn === 'flower' ? p.look.flower : worn === 'cap' ? p.look.bottom : p.look.accent });
    if (p.load === 'gebogan') this.layer.add('gebogan', { x: head.x, y: head.y + 0.26, z: head.z, yaw: p.heading });
    if (p.load === 'tedung') this.layer.add('tedung_hand', { x: p.x + Math.cos(p.heading) * 0.26, y: p.y, z: p.z + Math.sin(p.heading) * 0.26, accent: p.shade });
    return true;
  }

  /// The viewer's own passers-by, with the simpler bodies, so that no block figure stands beside the new ones.
  passers(eye, t) {
    const source = this.layer.renderer.trafficSource;
    if (!source || !this.layer.renderer.ownPeople) return;
    let left = 40;
    for (const name of ['person', 'walker']) for (const list of Object.values(source.lists[KINDS.indexOf(name)])) {
      for (let i = 0; i < list.count && left; i++) {
        const [x, y, z, size, hx, hz, r, g, b] = list.data.subarray(i * FLOATS, (i + 1) * FLOATS);
        if (Math.hypot(x - eye[0], z - eye[2]) > FAR) continue;
        const seed = (size * 977) % 1, body = PEOPLE[Math.floor(seed * 2.999)];
        const head = this.layer.add(body + '_far', { x, y, z, yaw: Math.atan2(hx, -hz), skin: SKIN_TONES[Math.floor(seed * 17) % 4], top: [r, g, b], bottom: CLOTHS[Math.floor(seed * 31) % 6],
          hair: [0.1, 0.07, 0.05], accent: CLOTHS[Math.floor(seed * 7) % 6], ...variety(size * 977, name === 'walker' ? 'walk' : 'idle', t) });
        if (!head) return;
        this.layer.blob(x, y, z, 0.3);
        left--;
      }
    }
  }

  /// Everything that moves, for this frame. `actors` are the story's people; those drawn here are marked.
  frame(now, actors, eye, visitor, props = []) {
    if (!this.ready) return;
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000)), t = now / 1000;
    this.last = now;
    if (this.field) this.field.walker = visitor;
    this.layer.begin();
    this.shown = 0;
    actors.forEach((a, i) => { a.drawn = this.person({ ...a, y: this.world.ground(a.x, a.z), seed: a.npc ? i : undefined }, eye); });       // you keep your own step
    for (const [x, y, z, r] of this.rests || []) if ((x - eye[0]) ** 2 + (z - eye[2]) ** 2 < 2500) this.layer.blob(x, y, z, r);
    for (const p of this.extras) if (!p.own) this.person({ ...p, y: p.y ?? this.world.ground(p.x, p.z), clip: p.clip, time: t, seed: p.x * 13 + p.z }, eye);
    if (this.path.total) {
      const waiting = this.walkers.some(w => w.at && Math.hypot(w.at.x - visitor[0], w.at.z - visitor[1]) < 1.4);        // they let you by
      if (!waiting) this.walked += dt * this.spec.procession.speed;
      this.walkers.forEach((w, i) => {
        w.at = this.along(this.walked - w.gap);
        const held = w.load === 'gebogan';                       // a porter keeps the offering on their head while waiting
        this.person({ ...w, x: w.at.x, z: w.at.z, y: this.world.ground(w.at.x, w.at.z), heading: w.at.heading, clip: waiting && !held ? 'idle' : w.clip, time: waiting && held ? 0 : t + i * 0.37 }, eye);      // a procession keeps one bearing
      });
    }
    for (const p of props) {
      if (!this.layer.has(p.name)) continue;
      this.layer.add(p.name, { x: p.x, y: p.y ?? this.world.ground(p.x, p.z), z: p.z, yaw: p.yaw || 0, scale: p.scale || 1, accent: p.accent && hex(p.accent), pitch: p.pitch, roll: p.roll });
      if (p.shade) for (const k of [-0.55, 0, 0.55]) this.layer.blob(p.x - Math.sin(p.yaw) * p.shade[0] * k, this.world.ground(p.x, p.z), p.z + Math.cos(p.yaw) * p.shade[0] * k, Math.max(0.42, p.shade[1] * 1.1));
    }
    this.passers(eye, t);
    this.layer.commit();
  }

  /// Is anyone being drawn? Then they are moving and need new frames.
  get lively() { return this.ready && this.shown > 0; }
}
