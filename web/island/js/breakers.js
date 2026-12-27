// Island Story: the waves that stand up before an open beach, lean over and break (a coast that `breaks`, coast.js). One
// strip of water lies ready along the whole shore; each wave is that strip drawn once, carried to where the wave is, raised
// and leaned over by the rules the sand and the water follow too (WAVELIB, renderer.js). All that is worked out here is
// which stretch of the shore can be seen.

import { COMMON, SURFLIB, WATERLIB, WAVELIB, forSurf } from './renderer.js';

const STEP = 1, ACROSS = 22, REACH = 150, PIECE = 20;       // metres along the shore; points across a wave; metres from the eye; steps of shore looked at together
const RISEN = 3;                                            // the waves that may still stand: of WAVES, the others have run up the sand

const WAVE_VS = COMMON + WAVELIB + `
layout(location = 0) in vec4 aShore;                        // a point of the shore, and the way out to sea there
layout(location = 1) in float aCut;                         // -1 far behind the crest, 0 on it, 1 before it, on the beach side
uniform mat4 uViewProj;
uniform float uLevel;
out vec3 vWorld, vNormal;
out vec4 vAt;                                               // how high up the wave, metres seaward of its crest, how far broken, how strong
out vec3 vSea;                                              // metres off the shore, along the coast, and how much of it is seen
struct Shape { float high, steep, curl; };
/// The wave cut across the shore: metres before its crest, metres high.
vec2 cut(float v, Shape s) {
  float wide = v < 0.0 ? mix(2.7, 1.9, s.steep) : mix(2.4, 0.62, s.steep), d = v * abs(v) * 2.4 * wide, y = s.high * exp(-d * d / (wide * wide)), up = y / max(s.high, 1e-3);
  return vec2(d + s.curl * s.high * 0.95 * up * up * up, y - s.curl * s.high * 0.22 * up * up * up * up * up);      // the top runs ahead of the foot, and its lip drops
}
void main() {
  vec2 out_ = aShore.zw, coastwise = vec2(-uOpen.y, uOpen.x);
  float q = dot(aShore.xy, coastwise);
  Wave w = waveAt(gl_InstanceID, q);
  q = dot(aShore.xy + out_ * max(w.off, 0.0), coastwise);
  w = waveAt(gl_InstanceID, q);
  float seen = 1.0 - smoothstep(${(REACH * 0.72).toFixed(1)}, ${REACH.toFixed(1)}, distance(aShore.xy, uEye.xz));
  Shape s;
  s.high = waveHeight(w) * seen;
  s.steep = 1.0 - smoothstep(w.breaks - 0.5, w.breaks + 15.0, w.off);
  s.curl = (1.0 - smoothstep(w.breaks - 1.6, w.breaks + 1.4, w.off)) * smoothstep(w.breaks - 5.5, w.breaks - 2.4, w.off);
  vec2 at = cut(aCut, s), way = cut(aCut + 0.03, s) - cut(aCut - 0.03, s);
  float boil = w.broken * ((noise(vec2(q * 0.55, uTime * 1.3 + at.x * 0.6)) - 0.5) * 0.9 + (noise(vec2(q * 1.4 + 7.0, uTime * 2.6 + at.x * 1.7)) - 0.5) * 0.8);
  at.y *= 1.0 + 0.75 * boil; at.x += 0.8 * boil * at.y;
  vec2 up = normalize(vec2(-way.y, way.x) + vec2(0.0, 1e-4));
  vWorld = vec3(aShore.xy + out_ * (w.off - at.x), 0.0).xzy + vec3(0.0, uLevel + at.y, 0.0);
  vNormal = vec3(-out_.x * up.x, up.y, -out_.y * up.x);
  vAt = vec4(at.y / max(s.high, 1e-3), -at.x, w.broken, w.strong);
  vSea = vec3(w.off - at.x, q, seen * smoothstep(0.05, 0.16, s.high));
  gl_Position = uViewProj * vec4(vWorld, 1.0);
}`;

const WAVE_FS = forSurf(COMMON) + SURFLIB + WATERLIB + `
in vec3 vWorld, vNormal, vSea;
in vec4 vAt;
out vec4 outColor;
void main() {
  float up = clamp(vAt.x, 0.0, 1.0), broken = vAt.z, q = vSea.y, t = uTime, low = 1.0 - smoothstep(0.22, 0.55, uSunDir.y);
  float seen = vSea.z * smoothstep(0.02, 0.16, up) * smoothstep(0.4, 2.2, distance(uEye, vWorld));      // it does not cut the picture in two as it goes over the camera
  if (seen < 0.01) discard;
  vec3 V = normalize(uEye - vWorld), N = normalize(vNormal);
  vec2 chop = (vec2(noise(vWorld.xz * 1.6 + t * 0.5), noise(vWorld.xz * 1.6 - t * 0.4 + 23.0)) - 0.5) * 0.30 + (vec2(noise(vWorld.xz * 5.2 + t), noise(vWorld.xz * 5.2 - t + 9.0)) - 0.5) * 0.16;
  N = normalize(N + vec3(chop.x, 0.0, chop.y) * (0.5 + broken));
  if (dot(N, V) < 0.0) N = normalize(N - 2.0 * dot(N, V) * V);
  float shade = sunShadow(vWorld, N), before = step(vAt.y, 0.0);                   // before: its face, on the beach side
  vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.04;
  float fresnel = 0.025 + 0.975 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 light = uSunColor * max(uSunDir.y, 0.0) * (0.45 + 0.55 * shade) + mix(uHorizon, uZenith, 0.5) * 0.55 + 0.05;
  // the face: darker at its foot, green where the light comes through the thin top
  vec3 body = mix(openBody(vSea.x), vec3(0.085, 0.215, 0.215), before * (1.0 - up) * 0.75);
  vec3 col = lin(body) * light;
  float thin = smoothstep(0.45, 1.0, up) * (1.0 - broken);
  col += lin(vec3(0.17, 0.44, 0.38)) * (uSunColor * (0.35 + 0.65 * pow(max(dot(-V, uSunDir), 0.0), 2.0)) + mix(uHorizon, uZenith, 0.5) * 0.4) * thin * 0.75;
  col = mix(col, min(givenBack(R, low), vec3(mix(9.0, 0.30, uNight))), clamp(fresnel, 0.0, 0.62));      // the moon only silvers it
  col += uSunColor * pow(max(dot(reflect(-V, N), uSunDir), 0.0), mix(180.0, 90.0, low)) * shade * mix(1.2, 0.10, uNight);
  // the foam: a white edge as it leans over, streaks drawn up its face, then all of its front
  float d = vAt.y, lace = noise(vec2(q * 1.5, d * 2.1 + t * 1.6)) * 0.55 + noise(vec2(q * 4.6, d * 5.0 + t * 2.6)) * 0.45;
  float streak = noise(vec2(q * 2.4, up * 1.6 - t * 0.8)) * 0.6 + noise(vec2(q * 7.0, up * 3.0 - t * 1.4)) * 0.4;
  float falls = 7.0 + 11.0 * vAt.w + max(0.0, -uReef.x - 40.0) * 0.5, leaning = 1.0 - smoothstep(falls - 1.0, falls + 7.0, vSea.x);
  float foam = smoothstep(0.90 - 0.10 * leaning, 1.0, up + (lace - 0.5) * 0.12) * leaning;
  foam = max(foam, before * smoothstep(0.62, 0.78, streak) * smoothstep(0.1, 0.5, up) * leaning * 0.65);
  foam = max(foam, broken * (before > 0.5 ? smoothstep(0.16, 0.42, lace + up * 0.25) : smoothstep(0.62 - 0.45 * up, 0.80 - 0.40 * up, lace + 0.08)));
  if (foam > 0.0) {                                   // foam has a volume: its lumps catch the sun and shade each other
    vec2 f = vec2(q, d + t * 0.55); f += (vec2(noise(f * 2.3 + 11.0), noise(f * 2.3 + 37.0)) - 0.5) * 0.35;      // each size turned its own way, so that no weave shows
    float close_ = exp(-distance(uEye, vWorld) / 5.0), lump = noise(mat2(0.83, 0.56, -0.56, 0.83) * f * 2.1 + t * 0.5) * 0.5 + noise(mat2(0.36, 0.93, -0.93, 0.36) * f * 5.7 + t * 0.6) * 0.3 + noise(mat2(0.96, -0.28, 0.28, 0.96) * f * 14.0 + t * 0.7) * 0.2;
    if (close_ > 0.05) { lump += ((noise(mat2(0.70, 0.71, -0.71, 0.70) * f * 33.0) - 0.5) * 0.45 + (noise(mat2(0.17, 0.98, -0.98, 0.17) * f * 71.0) - 0.5) * 0.35) * close_; foam *= 1.0 - 0.75 * close_ * smoothstep(0.50, 0.78, noise(mat2(0.54, 0.84, -0.84, 0.54) * f * 9.0) * 0.6 + noise(mat2(0.91, 0.41, -0.41, 0.91) * f * 27.0) * 0.4); }       // bubbles
    vec3 ax = dFdx(vWorld), ay = dFdy(vWorld), r1 = cross(ay, N), r2 = cross(N, ax);
    float det = dot(ax, r1), h = lump * 0.34;
    vec3 M = normalize(abs(det) * N - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) + vec3(0.0, 1e-6, 0.0));
    vec3 white = lin(vec3(0.93, 0.95, 0.94)) * (uSunColor * 0.95 * (0.18 + 0.82 * max(dot(M, uSunDir), 0.0)) * (0.55 + 0.45 * shade) + mix(0.30, 0.07, uNight) * (0.6 + 0.4 * M.y)) * mix(0.68, 1.06, smoothstep(0.25, 0.65, lump));
    col = mix(col, white, clamp(foam, 0.0, 1.0));
  }
  outColor = vec4(finish(col, vWorld), clamp(seen * mix(1.0, 1.35, foam), 0.0, 1.0));
}`;

export class Breakers {
  /// `coast`: one whose waves break on the beach (coast.breaks).
  constructor(renderer, coast) {
    const gl = renderer.gl, shore = coast.shoreline(STEP), rows = shore.length, data = new Float32Array(rows * ACROSS * 5), index = new Uint32Array(Math.max(0, rows - 1) * (ACROSS - 1) * 6);
    this.pieces = [];
    shore.forEach((p, i) => { for (let k = 0; k < ACROSS; k++) data.set([...p, k / (ACROSS - 1) * 2 - 1], (i * ACROSS + k) * 5); });
    let o = 0;
    for (let i = 0; i + 1 < rows; i++) for (let k = 0; k + 1 < ACROSS; k++) { const a = i * ACROSS + k, b = a + ACROSS; index.set([a, a + 1, b, b, a + 1, b + 1], o); o += 6; }
    for (let i = 0; i + 1 < rows; i += PIECE) {              // what is looked at together, from the sand to where waves rise
      const part = shore.slice(i, i + PIECE + 1), all = part.flatMap(([x, z, nx, nz]) => [[x - nx * 3, z - nz * 3], [x + nx * (coast.breaks + 8), z + nz * (coast.breaks + 8)]]), xs = all.map(p => p[0]), zs = all.map(p => p[1]);
      this.pieces.push({ from: i, to: i + part.length - 1, min: [Math.min(...xs), -0.2, Math.min(...zs)], max: [Math.max(...xs), 1.8, Math.max(...zs)], at: part[part.length >> 1] });
    }
    this.reef = new Float32Array([-coast.breaks, 1]); this.open = new Float32Array(coast.open); this.sand = coast.tone || new Float32Array([1, 1, 1]);
    this.kind = coast.strand ? 'beach' : 'cliff';
    renderer.surf(this.kind);
    renderer.programs.breaker = renderer.program(WAVE_VS, WAVE_FS);
    renderer.night.breaker = [WAVE_VS, WAVE_FS];
    this.vao = gl.createVertexArray(); renderer.scene.arrays.push(this.vao);
    gl.bindVertexArray(this.vao);
    renderer.buffer(gl.ARRAY_BUFFER, data);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
    renderer.buffer(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bindVertexArray(null);
    renderer.breakers = this;
  }

  draw(renderer, frame) {
    const { gl, stats } = renderer, [ex, ey, ez] = frame.eye;
    let first = Infinity, last = -1;
    for (const p of this.pieces) {
      if (Math.hypot(p.at[0] - ex, p.at[1] - ez) > REACH + 60 || frame.planes && !frame.planes.every(q => q[0] * (q[0] > 0 ? p.max[0] : p.min[0]) + q[1] * (q[1] > 0 ? p.max[1] : p.min[1]) + q[2] * (q[2] > 0 ? p.max[2] : p.min[2]) + q[3] >= 0)) continue;
      first = Math.min(first, p.from); last = Math.max(last, p.to);
    }
    if (last < 0 || ey > 120) return;
    const p = renderer.use('breaker', frame), count = (last - first) * (ACROSS - 1) * 6;
    gl.uniform2fv(p.at('uReef'), this.reef);
    gl.uniform2fv(p.at('uOpen'), this.open);
    gl.uniform3fv(p.at('uSand'), this.sand);
    gl.uniform1f(p.at('uLevel'), 0.02);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); gl.depthMask(true);
    gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_INT, first * (ACROSS - 1) * 24, RISEN);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    stats.draws++; stats.tris += count / 3 * RISEN;
  }
}
