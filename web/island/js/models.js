// The Island Story's 3D models: draws the GLB files of assets/models inside the viewer's own frame (same depth
// buffer, sun, sky, shadows and haze), skins the people on the GPU and draws every repeated thing as instances.
// Stage lays out a town's places from its scene.json. A missing file is simply not drawn: the story keeps its
// flat figures and icons for it.

import { COMMON, SURFLIB } from './renderer.js';
import { loadModels, pose } from './glb.js';
import { Crowd } from './crowd.js';
import { Wild } from './wild.js';
import { Field } from './field.js';
import { Breakers } from './breakers.js';
import { Limestone } from './limestone.js';
import { Refined } from './refine.js';
import { Signboards } from './signboards.js';
import { footprint } from './obstacles.js';
import { Rides } from './rides.js';
import { LEFT } from './riding.js';
import { PLAY_PROPS } from './activities.js';
import { HELD_PROPS } from './gestures.js';
import { QUEST_PROPS, ENV_PROPS, PLACE_PROPS, RIDE_PROPS } from './props3d.js';
import { TOWN_PROPS } from './townware.js';
import { SEA_PROPS } from './seaware.js';
import { BAR_BIG, BAR_LIGHTS, BAR_PROPS, BAR_RESTS } from './barware.js';
import { PUTIN_BIG, PUTIN_COVERS, PUTIN_FEET, PUTIN_LIGHTS, PUTIN_PROPS, PUTIN_RESTS, PUTIN_WORDS } from './putinware.js';
import { SURF_BIG, SURF_LIGHTS, SURF_PROPS, SURF_RESTS } from './surfware.js';
import { WRITTEN } from './signs.js';
import { BOAT_PROPS, BOAT_WORDS } from './boatware.js';
import { cleared } from './economy.js';
import { BICYCLE } from './bicycle.js';
import { GYM_WARE } from './gymware.js';
import { POOL_PROPS } from './billiards.js';
import { ARCADE_PROPS } from './arcade.js';
import { DOOR_PROPS } from './doors.js'; import { LOT_PROPS } from './lots.js';

const STRIDE = 23;                       // place 4, skin+scale 4, top+bone row 4, bottom, hair, accent 3 each, tilt 2
const BONES = 16, ROWS = 96;             // joints a skeleton may have, skinned copies a frame
const FAR = 120;                          // how far the smaller things are drawn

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
uniform vec4 uEaves, uEavesBox;                         // a wide roof with open sides: where it is and how it lies (x, z, cos, sin); half its width, back, front, how high its cloth hangs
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
    vec2 at = up > 0.5 ? vWorld.xz : vSlot == 8 ? vec2(abs(N.x) > abs(N.z) ? vWorld.z : vWorld.x, vWorld.y) : vec2(dot(vWorld.xz, along), vWorld.y);       // cloth hangs in curves: laid along each of them the picture would run into rings, as in wood
    vec2 s = texture(uSurf, vec3(at / 3.0, N.y > 0.7 ? 1.0 : 4.0)).rg * vec2(1.0, N.y < -0.7 ? 0.25 : 1.0);    // earth and leaves lie flat, damp climbs
    float wide = texture(uSurf, vec3(at / 13.0 + 0.37, 4.0)).r;
    base *= (1.0 + (s.r - 0.5) * 0.5) * (1.0 + (wide - 0.5) * 0.45);
    base = mix(base, base * vec3(0.62, 0.56, 0.42), s.g * 0.45);
  }
  float shade = sunShadow(vWorld, N), ndl = max(dot(N, uSunDir), 0.0);
  vec3 hemi = mix(uBounce * 0.9 + mix(0.08, 0.03, uNight), uZenith * 0.6 + mix(0.3, 0.09, uNight), N.y * 0.5 + 0.5);
#ifdef NIGHT
  hemi *= mix(vec3(1.0), NIGHT_AMBIENT, uNight);
#endif
  float dim = 0.0;                                      // how far in under that roof: the sky lights it from the open sides only, through hessian
  if (uEavesBox.x > 0.0 && vWorld.y < uEavesBox.w + 1.2) {
    vec2 d = vWorld.xz - uEaves.xy; float u = abs(dot(d, uEaves.zw)), v = d.y * uEaves.z - d.x * uEaves.w;
    dim = smoothstep(-0.25, 2.6, uEavesBox.z - v) * smoothstep(-0.2, 2.2, uEavesBox.x - u) * smoothstep(-0.3, 0.2, v - uEavesBox.y) * (1.0 - smoothstep(uEavesBox.w + 0.5, uEavesBox.w + 1.0, vWorld.y));
    hemi *= mix(vec3(1.0), vec3(0.60, 0.49, 0.38), dim);
  }
  vec3 col = lin(base) * (uSunColor * ndl * shade * 0.85 + hemi * 0.8 + lamplight(vWorld, N) * 1.8 * uNight);
  if (vSlot == 6) {                                     // a flooded paddy mirrors the sky
    vec2 p = vWorld.xz;
    float ripple = noise(p * 1.7 + uTime * 0.25);
    col = mix(vec3(0.02, 0.2, 0.17), skyColor(reflect(-V, vec3(0.0, 1.0, 0.0))), 0.42 + 0.18 * ripple);
  }
  if (uRigged == 1) col += pow(1.0 - max(dot(N, V), 0.0), 3.0) * mix(uHorizon * 0.2, vec3(0.09, 0.15, 0.32), uNight);       // a soft rim on people, cool and clear by evening
  if (vSlot == 7) col = lin(base) * mix(0.8 + 1.5 * dim, 3.4, uNight);        // lantern paper and bulbs: lit by evening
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
    renderer.lasting = true; this.blobShape = this.makeBlob(); renderer.lasting = false;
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

  /// Clears the last ground's things away; the models themselves stay for the next one.
  clear() { for (const model of this.models.values()) Object.assign(model, { list: [], used: 0, placed: 0, fixed: false, reach: 0, floor: false }); this.blobs.length = 0; }

  /// Loads the models of `names` that LICENSES.txt lists, those that are not here yet; the others are refused and left out. Those
  /// somebody else asked for are waited for as well.
  async load(base, names) {
    this.asked ||= new Map();
    const more = names.filter(name => !this.asked.has(name) && !this.models.has(name));
    if (more.length) { const coming = this.bring(base, more); for (const name of more) this.asked.set(name, coming); }
    await Promise.all(new Set(names.map(name => this.asked.get(name))));
  }
  async bring(base, names) {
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
    this.renderer.lasting = true;
    gl.bindVertexArray(vao);
    const attribute = (at, data, size, type, normalized = false) => {
      this.renderer.buffer(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, type, normalized, 0, 0);
    };
    attribute(0, model.position, 3, gl.FLOAT); attribute(1, model.normal, 3, gl.FLOAT); attribute(2, model.uv, 2, gl.FLOAT); attribute(3, model.color, 4, gl.FLOAT);
    if (model.rig) { attribute(4, model.joints, 4, gl.UNSIGNED_BYTE); attribute(5, model.weights, 4, gl.FLOAT); }
    this.renderer.buffer(gl.ELEMENT_ARRAY_BUFFER, model.index, gl.STATIC_DRAW);
    this.renderer.lasting = false;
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
    if (!model || !copies.length && !model.fixed) return;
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
    const c = this.cover; gl.uniform4f(program.at('uEavesBox'), c?.half || 0, c?.back || 0, c?.front || 0, c?.y || 0); if (c) gl.uniform4f(program.at('uEaves'), c.x, c.z, c.cos, c.sin);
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
const CLOSE_UP = 42;                      // how far a thing that also has a light form (its name and _far) is drawn in full
const BIG = new Set(['fastboat', 'gangway', 'ticket_windows', 'boat_board', 'boat_gate', 'wait_shade', 'quay_lamp', 'kite_fish', 'kite_dragon', 'jukung', 'jukung_beached', 'groyne', 'karang', 'jukung_painted', 'candi_bentar', 'meru', 'stall', 'tedung', 'terrace', 'statue', 'penjor', 'lantern_post', 'string_lights', 'paving', 'umbul', 'cable_span', 'warung_sign', 'palm', 'kios_baju', 'kios_toko', 'warung_pantai', 'sarong_line', 'pelinggih', 'gym_hall', 'gym_tile', 'road_sign', ...BAR_BIG, ...PUTIN_BIG, ...SURF_BIG]);      // seen from anywhere in town

// What stands low on the ground, too low for the shadow maps: soft shade where it touches, [along its own z, radius].
const RESTS = { jukung: [[-2.1, 0.62], [-1, 0.85], [0, 0.95], [1, 0.85], [2.1, 0.62]], jukung_beached: [[-2.1, 0.62], [-1, 0.85], [0, 0.95], [1, 0.85], [2.1, 0.62]], kayak: [[-0.8, 0.42], [0, 0.5], [0.8, 0.42]], bench_sea: [[0, 0.62]], traps: [[0, 0.6]], net: [[0, 0.7]], lamp_path: [[0, 0.2]], warung_pantai: [[-0.5, 1.7], [0.5, 1.5]], sarong_line: [[0.7, 1.1]], paint_tins: [[0, 0.6]], turtle_nest: [[0, 0.85]], pelinggih: [[0, 0.95]], basket_banana: [[0, 0.36]], basket_rambutan: [[0, 0.36]], basket_mangosteen: [[0, 0.36]], crates: [[0, 0.75]], pot_plant: [[0, 0.32]], trash: [[0, 0.36]],
  warung_table: [[0, 0.8]], statue: [[0, 0.62]], canang: [[0, 0.16]], lantern_post: [[0, 0.16]], umbul: [[0, 0.16]], penjor: [[0, 0.2]], tedung: [[0, 0.18]], stall: [[-0.4, 1.15], [0.3, 0.9]],
  kios_baju: [[-0.5, 1.7], [0.7, 1.3]], kios_toko: [[-0.4, 1.4], [0.6, 1.1]], papan_motor: [[0, 0.4]], ...BAR_RESTS, ...PUTIN_RESTS, ...SURF_RESTS };

// The light each thing gives by evening: [along its own x, up, reach, and along its own z where that is not nought].
const LIGHTS = { lantern_post: [[0.42, 1.95, 10]], lamp_path: [[0, 2.9, 11]], warung_pantai: [[0.1, 2.1, 6.5]], stall: [[1.2, 1.9, 6.5]], string_lights: [[-5, 2.7, 7], [0, 2.6, 7], [5, 2.7, 7]], candi_bentar: [[0, 1.4, 8]], warung_sign: [[0.62, 1.45, 6]], kios_baju: [[0, 2.1, 6.5]], kios_toko: [[0, 2.1, 6]], gym_hall: [[-5, 2.6, 7.5], [0, 2.6, 7.5], [5, 2.6, 7.5]], ...BAR_LIGHTS, ...PUTIN_LIGHTS, ...SURF_LIGHTS };
export const PLANTED = { palm: 'coconut', frangipani: 'frangipani', ketapang: 'broad', palem: 'palm' };        // props that wild.js grows

/// The props as they are set out: a real sign only once its owners have agreed, and what says something is a model for each text.
export const withSigns = (props, clearances) => props.map(p => (p.sign && cleared(clearances, p.sign) ? { ...p, model: p.model + '_own' } : p.text ? { ...p, model: `${p.model}:${p.text}` } : p));

const ALWAYS = ['gebogan', 'tedung_hand', 'sprout', 'canang'];

export class Stage {
  constructor(renderer, spec, world) {
    this.spec = spec = { ...spec, props: withSigns(spec.props || [], world.clearances) }; this.world = world;
    this.layer = renderer.layer || new ModelLayer(renderer);
    this.extras = (spec.people || []).map(p => ({ ...p }));
    this.twins = [];                                           // what has a light form as well: { name, copies }
    this.company = new Crowd(spec, world.open, world.population);        // the procession, those who stroll and the traffic's passers-by
    this.walkers = this.company.walkers;
    this.shown = 0;
    this.ready = false;
  }

  static PARTS = ['wild', 'field', 'rock', 'breakers', 'refined', 'boards'];
  /// The models a town's places will want, fetched while the town itself is still being made.
  static ahead(renderer, { base, props = [] }) { return (renderer.layer || new ModelLayer(renderer)).load(base, [...new Set([...props.map(p => p.model).filter(name => !LEFT[name]), ...ALWAYS])]); }
  /// One of the parts that go with the ground: the trees near by, the grass and the streets, the waves, the small things close up.
  make(part) {
    const r = this.layer.renderer;
    this[part] = ({
      wild: () => new Wild(r, this.world.trees, this.world.blooms, this.spec.props.filter(p => PLANTED[p.model]).map(p => ({ kind: PLANTED[p.model], x: p.x, z: p.z, y: this.world.ground(p.x, p.z), size: p.scale, turn: p.yaw, ours: true }))),
      field: () => this.world.area && new Field(r, this.world.area, this.world.coast, (this.world.worn || []).map(p => [...p, 0.69]).concat(this.spec.props.flatMap(p => (p.area ? [[p.x, p.z, ...p.area]] : p.model === 'terrace' ? [[p.x, p.z, 18, 15]] : [])).concat(this.company.trodden())), this.world.streets),
      rock: () => (this.world.rock?.length ? new Limestone(r, this.world.rock) : null),
      breakers: () => this.world.coast?.breaks ? new Breakers(r, this.world.coast) : null,
      refined: () => new Refined(r, this.world.things, this.world.wares),
      boards: () => (this.world.boards?.names.length ? new Signboards(r, this.world.boards, this.world.clearances) : null),
    })[part]() || undefined;
  }

  /// All of it, on the ground in view.
  async load() {
    const r = this.layer.renderer;
    await this.fetch();
    if (r.scene) for (const part of Stage.PARTS) this.make(part);
    this.settle();
    this.enter();
    if (r.scene) { r.castShadows(r.scene.bounds); r.scene.nearAt = null; }
  }

  /// The ground is in view: its places are put on it, and what stood on the last one goes.
  enter() {
    const r = this.layer.renderer;
    r.stylized = true;
    r.clearings = new Float32Array(32);
    r.clearings.set((this.spec.clearings || []).slice(0, 8).flatMap(([x, z, d, own = 0]) => [x, z, d, own]));
    if (r.scene) this.rides = r.rides || new Rides(r);
    this.layer.clear();
    this.arrange();
    this.ready = true;
    r.ownPeople = true;                                        // the crew draws everyone (characters.js)
  }

  /// Its models, those that are not here yet. `rest()`: lets a picture go by, when somebody is looking.
  async fetch(rest = null) {
    const needs = this.world.needs || [], names = [...new Set([...(this.spec.props || []).map(p => p.model), ...needs].filter(name => !LEFT[name])), ...ALWAYS].flatMap(name => (name === 'jukung_beached' ? [name, name + '_far'] : [name]));
    await this.layer.load(this.spec.base, [...new Set(names)]);
    const list = []; let since = performance.now();
    const register = (name, make) => list.push([name, make]);
    for (const [name, make] of Object.entries(QUEST_PROPS)) register(name, make);
    for (const [name, make] of Object.entries({ ...ENV_PROPS, ...PLACE_PROPS, ...RIDE_PROPS, ...BICYCLE, ...PLAY_PROPS, ...HELD_PROPS, ...TOWN_PROPS, ...GYM_WARE, ...POOL_PROPS, ...ARCADE_PROPS, ...DOOR_PROPS, ...LOT_PROPS })) register(name, make);
    const used = new Set([...this.spec.props.map(p => p.model), ...needs, ...(this.spec.surf ? ['surfboard', 'surfboard_far'] : [])]);
    for (const [name, make] of Object.entries({ ...SEA_PROPS, ...BAR_PROPS, ...PUTIN_PROPS, ...BOAT_PROPS, ...SURF_PROPS })) if (used.has(name) || used.has(name.replace(/_[a-z]+$/, ''))) register(name, make);      // only in the towns that have them
    for (const name of used) { const [what, words] = name.split(':'); const make = WRITTEN[what] || BOAT_WORDS[what] || PUTIN_WORDS[what]; if (words && make) register(name, () => make(words)); }
    for (const [name, make] of list) {
      if (this.layer.has(name)) continue;
      if (rest && performance.now() - since > 6) { await rest(); since = performance.now(); }
      this.layer.register(name, make());
    }
  }

  /// The things that stay put, one batch a model; rice shoots are strewn over each terrace.
  arrange() {
    const batches = new Map(), put = (name, copy) => (batches.get(name) || batches.set(name, []).get(name)).push(copy), lanterns = [];
    this.rests = []; this.covers = [];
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
      if (this.layer.has(p.model)) for (const [along, up, reach, deep = 0] of LIGHTS[p.model] || []) lanterns.push([p.x + along * Math.cos(p.yaw || 0) - deep * Math.sin(p.yaw || 0), y + up, p.z + along * Math.sin(p.yaw || 0) + deep * Math.cos(p.yaw || 0), reach]);
      const foot = this.world.ground(p.x, p.z), cover = PUTIN_COVERS[p.model]; if (cover) this.covers.push({ x: p.x, z: p.z, cos: Math.cos(p.yaw || 0), sin: Math.sin(p.yaw || 0), half: cover[0], back: cover[1], front: cover[2], y: y + cover[3] });
      if (Math.abs(y - foot) < 0.3) for (const [along, r] of RESTS[p.model.split(':')[0]] || []) this.rests.push([p.x - Math.sin(p.yaw || 0) * along, foot + 0.035, p.z + Math.cos(p.yaw || 0) * along, r * (p.scale || 1)]);
      if (p.model !== 'terrace') continue;
      for (let step = 0; step < 3; step++) for (let i = -8; i <= 8; i += 0.8) for (let j = 0.8; j < 4.5; j += 0.8) {
        const u = i + Math.sin(i * 7 + j * 3) * 0.1, v = -7.5 + step * 5 + j, cos = Math.cos(p.yaw || 0), sin = Math.sin(p.yaw || 0);
        put('sprout', { x: p.x + u * cos - v * sin, y: y + 0.17 + step * 0.42, z: p.z + u * sin + v * cos, yaw: i * 3 + j, scale: 0.85 + 0.3 * Math.abs(Math.sin(i * 5 + j)) });
      }
    }
    for (const [name, copies] of batches) {
      if (this.layer.has(name + '_far')) this.twins.push({ name, copies });
      else this.layer.place(name, copies, BIG.has(name.split(':')[0]) ? 1500 : name === 'sprout' ? 90 : FAR);
    }
    for (const name of ['paving', 'gym_tile', 'gym_platform', 'bar_floor']) { const floor = this.layer.models.get(name); if (floor) floor.floor = true; }
    this.layer.renderer.lanterns = lanterns;
  }

  /// Shares the things that have a light form out between the two, by how far they are; again once the eye has moved a little.
  share(eye) {
    if (!this.twins.length || this.shared && Math.hypot(eye[0] - this.shared[0], eye[2] - this.shared[1]) < 4) return;
    this.shared = [eye[0], eye[2]];
    for (const { name, copies } of this.twins) {
      const near = [], far = [];
      for (const c of copies) (Math.hypot(c.x - eye[0], c.z - eye[2]) < CLOSE_UP ? near : far).push(c);
      this.layer.place(name, near, BIG.has(name) ? 1500 : FAR); this.layer.place(name + '_far', far, BIG.has(name) ? 1500 : FAR);
    }
  }

  /// Tells what stands in the way (obstacles.js): the places as their own triangles have it. What lies on a table, hangs
  /// overhead or is stepped over has no part between the knee and the head, or none of its own.
  settle() {
    const ways = this.world.obstacles;
    for (const p of this.spec.props || []) {
      if (!ways || p.area || p.y > 0.3 || LEFT[p.model]) continue;
      if (PLANTED[p.model]) { ways.grow(PLANTED[p.model], p.x, p.z, p.scale); continue; }
      const model = this.layer.models.get(p.model);
      if (!model || !model.mesh && !model.foot) continue;
      if (!model.foot) { model.foot = PUTIN_FEET[p.model] || footprint(model.mesh.position, { index: model.mesh.index }); model.mesh = null; }
      ways.add(model.foot, { x: p.x, z: p.z, yaw: p.yaw, scale: p.scale });
    }
    for (const o of ways ? this.spec.canopies || [] : []) ways.put({ ux: Math.cos(o.yaw), uz: Math.sin(o.yaw), ...o, y: this.world.ground(o.x, o.z) + o.y, leaves: true });      // a roof one walks under: only the camera minds it
  }

  /// How low the roof hangs under which (x, z) lies, one of those with open sides; the camera stays below it.
  under(x, z) {
    let low = Infinity;
    for (const c of this.covers || []) { const dx = x - c.x, dz = z - c.z, u = dx * c.cos + dz * c.sin, v = dz * c.cos - dx * c.sin; if (Math.abs(u) < c.half && v > c.back && v < c.front) low = Math.min(low, c.y); }
    return low;
  }

  /// From (x, z) under such a roof, how far one gets along (dx, dz) before coming out from under it; null in the open, or right at its edge.
  hall(x, z, dx, dz) {
    for (const c of this.covers || []) {
      const a = x - c.x, b = z - c.z, u = a * c.cos + b * c.sin, v = b * c.cos - a * c.sin, du = dx * c.cos + dz * c.sin, dv = dz * c.cos - dx * c.sin, m = 0.4;
      if (Math.abs(u) > c.half - m || v < c.back + m || v > c.front - m) continue;
      const far = Math.min(Math.abs(du) > 1e-4 ? ((du > 0 ? c.half - m : m - c.half) - u) / du : Infinity, Math.abs(dv) > 1e-4 ? ((dv > 0 ? c.front - m : c.back + m) - v) / dv : Infinity);
      if (far > 1.25) return far;
    }
    return null;
  }

  /// True where a walker of the procession stands closer to (x, z) than to (fromX, fromZ): you may leave, not push in.
  crowds(x, z, fromX, fromZ) {
    return this.walkers.some(w => w.at && Math.hypot(w.at.x - x, w.at.z - z) < 0.75 && Math.hypot(w.at.x - x, w.at.z - z) < Math.hypot(w.at.x - fromX, w.at.z - fromZ));
  }

  /// Everything that moves, for this frame. `actors` are the story's people; those drawn here are marked.
  frame(now, eye, visitor, props = []) {
    if (!this.ready) return;
    if (this.field) this.field.walker = visitor;
    this.share(eye);
    this.layer.cover = (this.covers || []).reduce((best, c) => (Math.hypot(c.x - eye[0], c.z - eye[2]) < Math.min(90, best ? Math.hypot(best.x - eye[0], best.z - eye[2]) : 90) ? c : best), null);
    this.layer.begin();
    for (const [x, y, z, r] of this.rests || []) if ((x - eye[0]) ** 2 + (z - eye[2]) ** 2 < 2500) this.layer.blob(x, y, z, r);
    for (const p of props) {
      if (!this.layer.has(p.name)) continue;
      this.layer.add(p.name, { x: p.x, y: p.y ?? this.world.ground(p.x, p.z), z: p.z, yaw: p.yaw || 0, scale: p.scale || 1, accent: p.accent && hex(p.accent), pitch: p.pitch, roll: p.roll });
      if (p.shade) for (const k of [-0.55, 0, 0.55]) this.layer.blob(p.x - Math.sin(p.yaw) * p.shade[0] * k, this.world.ground(p.x, p.z), p.z + Math.cos(p.yaw) * p.shade[0] * k, Math.max(0.42, p.shade[1] * 1.1));
    }
    this.layer.commit();
  }

  /// Is anyone being drawn? Then they are moving and need new frames.
  get lively() { return this.ready && this.shown > 0; }
}
