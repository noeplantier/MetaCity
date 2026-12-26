// Island Story: the water round whoever stands or swims in it. The ground of a flat district leaves no depth behind, so a
// body in the sea would be drawn whole on top of it: a sheet at the water's height is laid round them first, which hides
// what is under, and carries the rings they make standing still, the foam at their chest and the trail they leave swimming.
// The same sheet, longer, carries the foam of a boat under way (boats.js).

const VS = `#version 300 es
layout(location = 0) in vec2 aCorner;
uniform mat4 uViewProj;
uniform vec4 uAt;       // the middle, metres; how wide the sheet is
uniform vec2 uWay;      // which way they go
out vec2 vAt;           // metres: across, and ahead of them
void main() {
  vec2 p = aCorner * uAt.w;
  vAt = p;
  vec2 world = vec2(-uWay.y, uWay.x) * p.x + uWay * p.y;
  gl_Position = uViewProj * vec4(uAt.x + world.x, uAt.y, uAt.z + world.y, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
in vec2 vAt;
uniform vec4 uHow;      // seconds, how fast they go, how far they lie down, the light of the hour
uniform vec4 uAt;
uniform vec2 uHull;     // half as wide and as long as a boat is; 0: someone swimming
out vec4 outColor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  if (uHull.x > 0.0) {                                                            // a boat: the wave its bow opens, and the water its engines churn
    float t = uHow.x, v = abs(uHow.y), go = min(1.0, v / 6.0), x = abs(vAt.x), d = uHull.y * 0.46 - vAt.y, back = -vAt.y - uHull.y * 0.5;
    float n = noise(vAt * 1.3 + vec2(0.0, t * v * 0.35)) * 0.6 + noise(vAt * 3.7 + vec2(t * 0.6, t * v * 0.5)) * 0.4;
    float bow = d > 0.0 ? smoothstep(0.42 + 0.055 * d, 0.0, abs(x - uHull.x * min(1.0, d / 3.4) - d * 0.13 * go - (n - 0.5) * 0.5)) * exp(-d * 0.045) * smoothstep(0.0, 1.6, d) : 0.0;
    float wide = uHull.x * 0.85 + max(0.0, back) * 0.09, wash = back > -0.6 ? smoothstep(wide, wide * 0.25, x + (n - 0.5) * 0.9) * exp(-max(0.0, back) * 0.042) * (0.35 + 0.95 * n) : 0.0;
    float end = 1.0 - smoothstep(uAt.w * 0.7, uAt.w * 0.98, max(abs(vAt.y), x));
    outColor = vec4(vec3(0.9, 0.96, 0.97) * uHow.w, clamp(bow * 0.8 * (0.5 + 0.8 * n) * go + wash * (0.25 + 0.75 * go), 0.0, 0.88) * end);
    return;
  }
  float t = uHow.x, v = uHow.y, lie = uHow.z, r = length(vAt), edge = 1.0 - smoothstep(uAt.w * 0.55, uAt.w * 0.96, r);
  vec2 q = vec2(vAt.x, max(0.0, abs(vAt.y) - 0.72 * lie));                      // how far from the body, which is long when it lies
  float d = length(q), n = noise(vAt * 7.0 + vec2(0.0, t * 1.3)) * 0.6 + noise(vAt * 17.0 - t) * 0.4;
  float rings = pow(0.5 + 0.5 * sin(d * 8.5 - t * 4.2 + n * 1.1), 5.0) * exp(-d * 1.25) * (0.34 + 0.25 * min(v, 1.5));
  float skin = smoothstep(0.5, 0.2, d + (n - 0.5) * 0.28) * (0.3 + 0.35 * min(v, 1.6)) * (1.0 - 0.72 * lie);
  float back = -vAt.y - 0.3 * lie, open = 0.24 + back * 0.33;                   // two lines that open behind them, and churned water between
  float trail = back > 0.0 ? smoothstep(0.0, 0.5, back) * min(v, 1.8) * exp(-back * 0.95) * (smoothstep(0.1 + 0.12 * back, 0.0, abs(abs(vAt.x) - open + (n - 0.5) * 0.22)) * 0.42 + smoothstep(open, 0.0, abs(vAt.x)) * 0.32 * n) : 0.0;
  outColor = vec4(vec3(0.88, 0.95, 0.96) * uHow.w, clamp((rings + skin + trail) * (0.55 + 0.75 * n), 0.0, 0.85) * edge);
}`;

export class Wake {
  constructor(gl) {
    const part = (kind, text) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); return s; }, program = gl.createProgram();
    gl.attachShader(program, part(gl.VERTEX_SHADER, VS)); gl.attachShader(program, part(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('wake: ' + gl.getProgramInfoLog(program));
    this.gl = gl; this.program = program;
    this.at = Object.fromEntries(['uViewProj', 'uAt', 'uWay', 'uHow', 'uHull'].map(n => [n, gl.getUniformLocation(program, n)]));
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  }

  /// `water`: { x, y, z, heading, speed, lie, t, light } of the one in it. Before the people are drawn.
  draw(frame, { x, y, z, heading, speed, lie, t, light }, stats) { this.lay(frame, x, y, z, 4.6, heading, speed, lie, t, light, 0, 0, stats); }

  /// And of a boat under way: { x, z, h, v, half, long, t, light }.
  wash(frame, { x, z, h, v, half, long, t, light }, stats) { const far = Math.hypot(x - frame.eye[0], z - frame.eye[2]); if (far < 500) this.lay(frame, x, 0.03, z, long * 0.5 + 6 + Math.abs(v) * 3.2, h, v, 0, t, light, half, long, stats); }

  lay(frame, x, y, z, wide, heading, speed, lie, t, light, half, long, stats) {
    const { gl, at } = this;
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(at.uViewProj, false, frame.viewProj);
    gl.uniform4f(at.uAt, x, y + 0.02, z, wide); gl.uniform2f(at.uHull, half, long);
    gl.uniform2f(at.uWay, Math.sin(heading), -Math.cos(heading));
    gl.uniform4f(at.uHow, t % 600, speed, lie, light);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    stats.draws++; stats.tris += 2;
  }
}
