// The Island Story's cliffs, drawn: the wall of rock the worker sets before a high shore (cliffs.js). Limestone as it is on
// the Bukit: pale where it broke off lately, grey where the rain has run down it for long, rust in patches, bushes on its
// ledges, dark and wet where the swell reaches. All painted by the shader, nothing is downloaded.
import { COMMON } from './renderer.js';

const ROCK_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 aWay;                    // the way it faces, and how open it lies to the sky
uniform mat4 uViewProj;
out vec3 vWorld, vNormal;
out float vOpen;
void main() { vWorld = aPos; vNormal = aWay.xyz; vOpen = aWay.w; gl_Position = uViewProj * vec4(aPos, 1.0); }`;

const ROCK_FS = COMMON + `
in vec3 vWorld, vNormal;
in float vOpen;
out vec4 outColor;
/// The same noise on all sides of a rock: f across it, up with its height.
float round_(vec3 p, vec3 w, float f, float up, float at) { return noise(vec2(p.z * f + at, p.y * up)) * w.x + noise(vec2(p.x * f + at, p.y * up + 7.0)) * w.z + noise(p.xz * f + at) * w.y; }
/// How far the stone stands out: its beds, the thinner layers in them, and its grain.
float stands(vec3 p, vec3 w, float lean, float mid, float close) {
  float lies = p.y + lean, bed = noise(vec2(lies * 0.62, 4.0)), thin = noise(vec2(lies * 2.7 + round_(p, w, 0.35, 0.2, 9.0) * 2.2, 11.0));
  float grain = round_(p, w, 1.15, 1.7, 1.0), whole = max(smoothstep(0.35, 0.65, round_(p, w, 0.07, 0.10, 15.0)), smoothstep(0.5, 0.8, w.y));       // whole: where it stands in one piece, without beds
  float holes = smoothstep(0.66, 1.0, round_(p, w, 2.1, 1.6, 31.0) * 0.8 + round_(p, w, 5.3, 4.1, 35.0) * 0.2);      // rain eats holes in limestone
  return bed * mix(0.42, 0.12, whole) + thin * mix(0.20, 0.03, whole) * mid + (grain * 0.34 + round_(p, w, 2.7, 2.3, 21.0) * 0.17) * mid - holes * 0.30 * close + round_(p, w, 5.3, 6.2, 5.0) * 0.05 * close + round_(p, w, 13.0, 15.0, 25.0) * 0.022 * close * close;
}
void main() {
  vec3 p = vWorld, N = normalize(vNormal), w = N * N;
  float d = length(p - uEye), close = 1.0 - smoothstep(14.0, 60.0, d), mid = 1.0 - smoothstep(110.0, 380.0, d);
  float lean = (round_(p, w, 0.045, 0.0, 3.0) - 0.5) * 5.0, lies = p.y + lean;                      // its beds are level, or nearly
  float bed = noise(vec2(lies * 0.62, 4.0)), thin = noise(vec2(lies * 2.7 + round_(p, w, 0.35, 0.2, 9.0) * 2.2, 11.0));
  float grain = round_(p, w, 1.15, 1.7, 1.0), fine = round_(p, w, 4.3, 5.2, 5.0), broad = round_(p, w, 0.075, 0.06, 20.0);
  float pits = smoothstep(0.66, 1.0, round_(p, w, 2.1, 1.6, 31.0) * 0.8 + round_(p, w, 5.3, 4.1, 35.0) * 0.2) * close;
  vec3 M = N;
  if (mid > 0.0) {                                    // read again a little to the side and a little higher: how its grain slopes there
    vec3 T = normalize(vec3(-N.z, 0.0, N.x) + vec3(1e-4, 0.0, 0.0)), B = cross(T, N); float e = max(0.07, d * 0.0016), h = stands(p, w, lean, mid, close);
    M = normalize(N - (T * (stands(p + T * e, w, lean, mid, close) - h) + B * (stands(p + B * e, w, lean, mid, close) - h)) / e * 0.62 * mid);
  }

  float flat_ = smoothstep(0.52, 0.82, N.y), grit = mix(0.5, round_(p, w, 11.0, 13.0, 51.0) * 0.6 + round_(p, w, 27.0, 29.0, 61.0) * 0.4, close);       // the top of a block shows no beds
  bed = mix(bed, 0.4, flat_); thin = mix(thin, 0.5, flat_);
  vec3 albedo = mix(vec3(0.735, 0.690, 0.590), vec3(0.600, 0.560, 0.480), smoothstep(0.3, 0.7, bed));
  albedo = mix(albedo, vec3(0.835, 0.800, 0.715), smoothstep(0.55, 0.75, broad) * 0.75);                  // broken off not long ago
  albedo = mix(albedo, vec3(0.655, 0.475, 0.320), smoothstep(0.56, 0.74, round_(p, w, 0.13, 0.10, 47.0)) * 0.55);      // rust
  float runs = round_(p, w, 0.62, 0.035, 60.0) * 0.65 + round_(p, w, 1.9, 0.07, 71.0) * 0.35;                 // where water comes down
  albedo = mix(albedo, vec3(0.330, 0.315, 0.285), smoothstep(0.50, 0.68, runs) * 0.72 * (1.0 - smoothstep(0.3, 0.7, N.y)));
  albedo *= 0.82 + 0.22 * grain + 0.10 * thin * mid - 0.35 * pits + (grit - 0.5) * 0.34;
  // what grows on it: on every ledge that holds some earth, and down from the rim
  float tuft = round_(p, w, 0.85, 0.85, 83.0) * 0.6 + fine * 0.4;
  float grown = smoothstep(0.30, 0.62, N.y + (tuft - 0.5) * 0.9) * step(4.0, p.y) + smoothstep(0.60, 0.74, round_(p, w, 0.11, 0.075, 90.0)) * smoothstep(0.42, 0.60, tuft) * smoothstep(9.0, 22.0, p.y) * 0.9;
  grown = clamp(grown, 0.0, 1.0) * smoothstep(0.32, 0.5, tuft + 0.12);
  albedo = mix(albedo, mix(vec3(0.375, 0.385, 0.215), vec3(0.625, 0.555, 0.350), smoothstep(0.30, 0.70, grain + (N.y - 0.5) * 0.3)) * (0.74 + 0.5 * fine) * (0.62 + 0.76 * grit), grown);
  if (flat_ > 0.0) {                                  // up on the rim: the plateau's own straw and bare stone (renderer.js), and tufts between
    vec2 g = p.xz; float small_ = noise(g * 0.83 + 3.0), n1 = noise(g * 0.21 + 5.0), low_ = smoothstep(0.44, 0.74, noise(g * 0.045) * 0.45 + n1 * 0.33 + small_ * 0.22), bare = smoothstep(0.42, 0.60, noise(g * 0.34 + 5.0) * 0.55 + small_ * 0.45);
    vec3 top = mix(mix(vec3(0.700, 0.640, 0.485), vec3(0.625, 0.570, 0.415), smoothstep(0.3, 0.7, 0.8 - n1 * 0.6)), vec3(0.450, 0.440, 0.290), low_ * 0.6);
    top = mix(top, vec3(0.745, 0.710, 0.620), bare * 0.7) * (0.84 + 0.32 * grit) * (0.90 + 0.18 * small_);
    albedo = mix(albedo, top, flat_ * smoothstep(3.5, 6.0, p.y));
  }
  // the foot: weed as far as the tide comes, wet above it
  float tide = 1.5 + 0.7 * broad + 0.35 * sin(uTime * 0.55 + broad * 9.0);
  float wet = 1.0 - smoothstep(tide, tide + 1.4, p.y + (grain - 0.5) * 1.2);
  albedo = mix(albedo, mix(vec3(0.205, 0.205, 0.180), vec3(0.245, 0.260, 0.165), smoothstep(0.45, 0.65, grain)) * (0.66 + 0.68 * grit), wet * 0.88);

  float shade = sunShadow(p, N), face = max(dot(M, uSunDir), 0.0), open = mix(0.5, 1.0, vOpen) * (1.0 - 0.25 * pits);
  vec3 ambient = mix(uHorizon, uZenith, 0.5 + 0.3 * M.y);
#ifdef NIGHT
  ambient *= mix(vec3(1.0), NIGHT_AMBIENT, uNight);
#endif
  vec3 back = mix(uBounce, vec3(0.20, 0.34, 0.36), smoothstep(26.0, 0.0, p.y)) * (0.5 - 0.5 * M.y);       // what the ground and the bright water give back
  vec3 col = lin(albedo) * (uSunColor * face * shade * 1.32 * mix(1.0, open, 0.4) + ambient * (0.62 + 0.20 * M.y) * open + back * 0.42 * open);
  vec3 H = normalize(normalize(uEye - p) + uSunDir);
  col += uSunColor * pow(max(dot(M, H), 0.0), 40.0) * wet * shade * 0.22;
  float foam = noise(p.xz * 1.7 + vec2(uTime * 0.21, -uTime * 0.13)) * 0.5 + noise(p.xz * 4.9 - vec2(uTime * 0.3, uTime * 0.17)) * 0.32 + noise(p.xz * 13.0) * 0.18;
  float wash = smoothstep(0.75, -0.15, p.y - 0.30 * sin(uTime * 0.8 + broad * 14.0) + (grain - 0.5) * 0.9) * smoothstep(0.34, 0.62, foam);       // the swell against it, in lace
  col = mix(col, lin(vec3(0.90, 0.93, 0.93)) * (uSunColor * max(uSunDir.y, 0.0) * 0.9 * shade + ambient * 0.7), wash * 0.85);
  outColor = vec4(finish(col, p), 1.0);
}`;

export class Limestone {
  /// `pieces`: the rock as the worker made it.
  constructor(renderer, pieces) {
    const gl = renderer.gl;
    this.pieces = pieces.map(({ vertices, indices, min, max }) => ({ min, max, count: indices.length, vao: renderer.array(() => {
      renderer.buffer(gl.ARRAY_BUFFER, vertices);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 16, 12);
      renderer.buffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    }) }));
    renderer.programs.rock ||= renderer.program(ROCK_VS, ROCK_FS);
    renderer.night.rock = [ROCK_VS, ROCK_FS];
    renderer.rock = this;
  }

  seen(planes, { min, max }) { return !planes || planes.every(q => q[0] * (q[0] > 0 ? max[0] : min[0]) + q[1] * (q[1] > 0 ? max[1] : min[1]) + q[2] * (q[2] > 0 ? max[2] : min[2]) + q[3] >= 0); }

  draw(renderer, frame) {
    const { gl, stats } = renderer, list = this.pieces.filter(p => this.seen(frame.planes, p)); if (!list.length) return;
    renderer.use('rock', frame); gl.disable(gl.CULL_FACE);
    for (const p of list) { gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_SHORT, 0); stats.draws++; stats.tris += p.count / 3; }
    gl.bindVertexArray(null);
  }

  /// Into the map of shadows, with the program in use there (the places of its corners, nothing else).
  shadow(renderer, planes) { const { gl } = renderer; for (const p of this.pieces) if (this.seen(planes, p)) { gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_SHORT, 0); } }
}
