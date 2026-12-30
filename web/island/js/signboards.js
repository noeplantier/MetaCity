// The boards of the shops, for the Island Story: their signs, what hangs out over the pavement, menus and price lists, what
// stands on the shelves, the screens. One flat box each, front to +z, all of them in one draw, with the pictures signart.js
// paints once for the whole game. Where they hang is for the geometry worker (shops.js: `hang`).
import { COMMON } from './renderer.js';
import { cleared } from './economy.js';
import { BANKS, CELLS, FRONTS, STRIPS, WIDE, dishes, paint } from './signart.js';

/// How each is lit: paint and print by what falls on them; a lit box and a tube from within once it is dark; letters are only
/// their own strokes; what is in a shop has the shop's lamps; a screen always shines.
const PAINTED = 0, BOX = 1, TUBE = 2, LETTERS = 3, INSIDE = 4, SCREEN = 5;
const SCREENS = new Set(['atm', 'atm_menu', 'lirik', 'panggung', 'kasir', 'game_ombak', 'game_kunang', 'game_ular', 'game_layang', 'mural']);
export const kindOf = name => { const made = name[0] === 'f' && FRONTS[name.slice(2)]?.made; return made ? { light: BOX, tube: TUBE, wall: LETTERS }[made] || PAINTED : name[0] === 'h' ? BOX : name[0] === 'p' ? INSIDE : name[0] === 'c' && SCREENS.has(name.slice(2)) ? SCREEN : PAINTED; };
/// From how far each kind of picture is put up, metres.
export const SEEN = { f: 130, h: 90, r: 80, s: 46, p: 46, c: 40 };
const CELL = 40, EACH = 12;

const VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 iAt;        // x, foot, z, heading
layout(location = 3) in vec4 iSize;      // wide, high, deep, how it is lit
layout(location = 4) in vec4 iCell;      // where its picture is
uniform mat4 uViewProj;
out vec3 vWorld, vNormal;
out vec2 vUV, vFace;
flat out vec4 vCell;
flat out vec2 vWide;
flat out int vKind;
flat out float vSide;
void main() {
  vec3 p = aPos * iSize.xyz, n = aNormal; float c = cos(iAt.w), s = sin(iAt.w);
  vWorld = vec3(iAt.x + p.x * c + p.z * s, iAt.y + p.y, iAt.z - p.x * s + p.z * c); vNormal = vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
  vSide = abs(n.z) > 0.5 ? 0.0 : 1.0; vFace = vec2((n.z < 0.0 ? -aPos.x : aPos.x) + 0.5, aPos.y); vWide = iSize.xy; vKind = int(iSize.w + 0.5);
  vCell = iCell; vUV = iCell.xy + vec2(vFace.x, 1.0 - vFace.y) * iCell.zw;
  gl_Position = uViewProj * vec4(vWorld, 1.0);
}`;
const FS = COMMON + `
in vec3 vWorld, vNormal;
in vec2 vUV, vFace;
flat in vec4 vCell;
flat in vec2 vWide;
flat in int vKind;
flat in float vSide;
uniform sampler2D uArt;
out vec4 outColor;
void main() {
  vec3 N = normalize(vNormal), V = normalize(uEye - vWorld);
  vec2 rim = vec2(0.6) / vec2(textureSize(uArt, 0));
  vec4 t = texture(uArt, clamp(vUV, vCell.xy + rim, vCell.xy + vCell.zw - rim)); float cover = 1.0; vec3 paint = lin(t.rgb);
  vec2 edge = min(vFace, 1.0 - vFace) * vWide; float brim = min(edge.x, edge.y);
  if (vSide > 0.5) { if (vKind == 3) discard; paint = vKind == 4 ? paint * 0.35 : lin(vec3(0.42, 0.43, 0.44)); }
  else if (vKind == 3) { cover = smoothstep(0.25, 0.7, t.r); if (cover < 0.03) discard; paint = lin(vec3(0.16, 0.13, 0.11)); }
  else if (vKind <= 2) paint = mix(lin(vKind == 1 ? vec3(0.66, 0.67, 0.68) : vKind == 2 ? vec3(0.10) : vec3(0.30, 0.25, 0.20)), paint, smoothstep(0.010, 0.016 + fwidth(brim), brim));     // its frame
  float ndl = max(dot(N, uSunDir), 0.0), shade = sunShadow(vWorld, N); vec3 hemi = mix(uHorizon, uZenith, 0.5) * 0.8;
  vec3 light = uSunColor * ndl * shade * 1.3 + hemi + uBounce * 0.25;
  if (vKind == 4) light = max(light, vec3(0.62, 0.58, 0.52));
  vec3 col = paint * light;
  if (vKind == 1 || vKind == 2) { vec3 H = normalize(V + uSunDir); col += uSunColor * pow(max(dot(N, H), 0.0), 70.0) * shade * 0.35 + skyColor(reflect(-V, N)) * 0.045; }
  float own = vKind == 5 ? 1.15 : vKind == 2 ? 0.55 : 0.0;
#ifdef NIGHT
  col = paint * (NIGHT_AMBIENT * 0.42 + lamplight(vWorld, N) * (vKind == 5 ? 0.08 : vKind == 2 ? 0.35 : 1.0)); own = vKind == 1 ? 1.25 : vKind == 2 ? 1.35 : vKind == 5 ? 0.5 : vKind == 4 ? 0.72 : vKind == 3 ? 0.10 : 0.55 * (1.0 - 0.45 * vFace.y);     // the plain ones have a lamp over them or at their foot
  if (vSide > 0.5) own = 0.0;
#endif
  col += paint * own * vec3(1.0, 0.96, 0.9);
  outColor = vec4(finish(col, vWorld), cover);
}`;

const BOXED = (() => {                                                // a unit box: x about its middle, y up from its foot, z out from the wall
  const out = [], face = (n, ...c) => { for (const k of [0, 1, 2, 0, 2, 3]) out.push(...c[k], ...n); };
  face([0, 0, 1], [-0.5, 0, 1], [0.5, 0, 1], [0.5, 1, 1], [-0.5, 1, 1]); face([0, 0, -1], [0.5, 0, 0], [-0.5, 0, 0], [-0.5, 1, 0], [0.5, 1, 0]);
  face([1, 0, 0], [0.5, 0, 1], [0.5, 0, 0], [0.5, 1, 0], [0.5, 1, 1]); face([-1, 0, 0], [-0.5, 0, 0], [-0.5, 0, 1], [-0.5, 1, 1], [-0.5, 1, 0]);
  face([0, 1, 0], [-0.5, 1, 1], [0.5, 1, 1], [0.5, 1, 0], [-0.5, 1, 0]); face([0, -1, 0], [-0.5, 0, 0], [0.5, 0, 0], [0.5, 0, 1], [-0.5, 0, 1]);
  return new Float32Array(out);
})();

/// The pictures on the card, painted a strip at a time while the game goes on; kept from one town to the next.
class Art {
  constructor(renderer, names) {
    const gl = renderer.gl, phone = renderer.tier?.name === 'mobile'; this.gl = gl; this.scale = phone ? 0.5 : 1; this.next = 0; this.ready = false; this.names = names; this.pics = null; dishes().then(pics => { this.pics = pics; }, () => { this.pics = new Map(); });
    this.texture = gl.createTexture(); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D, this.texture);
    const wide = WIDE * this.scale, tall = CELLS.tall * this.scale; gl.texStorage2D(gl.TEXTURE_2D, 6, gl.RGBA8, wide, tall);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic'); if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, phone ? 4 : 8);
    gl.activeTexture(gl.TEXTURE0); this.canvas = document.createElement('canvas'); this.canvas.width = wide; this.canvas.height = 256 * this.scale; this.pen = this.canvas.getContext('2d', { willReadFrequently: false });
  }

  /// Paints for `ms` at most. True once all of it is there.
  step(ms = 3) {
    if (this.ready || !this.pics) return this.ready;
    const { gl, pen, scale: k } = this, until = performance.now() + ms; gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D, this.texture);
    do {
      const strip = STRIPS[this.next++], h = strip[1] * k; if (this.canvas.height !== h) this.canvas.height = h; else { pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, this.canvas.width, h); }
      pen.setTransform(k, 0, 0, k, 0, 0); paint(pen, strip, this.pics, this.names); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, strip[0] * k, gl.RGBA, gl.UNSIGNED_BYTE, this.canvas);
    } while (this.next < STRIPS.length && performance.now() < until);
    if (this.next === STRIPS.length) { gl.generateMipmap(gl.TEXTURE_2D); this.ready = true; this.canvas.width = this.canvas.height = 0; this.canvas = this.pen = null; }
    gl.activeTexture(gl.TEXTURE0); return this.ready;
  }
}

export class Signboards {
  /// `boards`: { names, list }, nine numbers each: x, foot, z, heading, wide, high, deep, which name, a number of its own.
  constructor(renderer, { names, list }, clearances = {}) {
    const gl = renderer.gl; this.renderer = renderer; this.names = names; this.list = list; this.at = null; this.count = 0; this.reach = renderer.tier?.name === 'mobile' ? 0.7 : 1;
    this.of = names.map(name => { const [x, y, w, h] = CELLS[name] || CELLS['c:buka']; return { cell: [x / WIDE, y / CELLS.tall, w / WIDE, h / CELLS.tall], kind: kindOf(name), seen: SEEN[name[0]] * this.reach }; });
    this.far = Math.max(0, ...this.of.map(o => o.seen)); this.cells = new Map();
    for (let i = 0; i < list.length; i += 9) { const key = Math.floor(list[i] / CELL) + ':' + Math.floor(list[i + 2] / CELL); (this.cells.get(key) || this.cells.set(key, []).get(key)).push(i); }
    renderer.programs.board ||= renderer.program(VS, FS); renderer.night.board = [VS, FS];
    renderer.signArt ||= new Art(renderer, Object.fromEntries(Object.keys(BANKS).filter(id => cleared(clearances, 'bank_' + id)).map(id => [id, clearances['bank_' + id].mark]))); this.art = renderer.signArt;
    this.vao = gl.createVertexArray(); renderer.scene?.arrays.push(this.vao); gl.bindVertexArray(this.vao);
    renderer.buffer(gl.ARRAY_BUFFER, BOXED); for (const [k, at] of [[0, 0], [1, 12]]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 24, at); }
    this.data = renderer.buffer(gl.ARRAY_BUFFER, new Float32Array(EACH), gl.DYNAMIC_DRAW); for (const k of [2, 3, 4]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, gl.FLOAT, false, EACH * 4, (k - 2) * 16); gl.vertexAttribDivisor(k, 1); }
    gl.bindVertexArray(null); renderer.boards = this;
  }

  /// Those near (x, z), as the card wants them.
  near(x, z) {
    const out = [], { list, of, far } = this;
    for (let i = Math.floor((x - far) / CELL); i <= Math.floor((x + far) / CELL); i++) for (let j = Math.floor((z - far) / CELL); j <= Math.floor((z + far) / CELL); j++) for (const k of this.cells.get(i + ':' + j) || []) {
      const o = of[list[k + 7]]; if (Math.hypot(list[k] - x, list[k + 2] - z) > o.seen + 4) continue;
      const n = list[k + 8], cut = n ? (n % 1000) / 999 : 1, from = n ? Math.floor(n / 1000) / 1000 * (1 - cut) : 0, [cx, cy, cw, ch] = o.cell;      // a short shelf shows a piece of a long picture
      out.push(list[k], list[k + 1], list[k + 2], list[k + 3], list[k + 4], list[k + 5], list[k + 6], o.kind, cx + cw * from, cy, cw * cut, ch);
    }
    return out;
  }

  draw(renderer, frame) {
    if (!this.art.step()) return;
    const gl = renderer.gl, x = frame.eye[0], z = frame.eye[2];
    if (!this.at || Math.hypot(x - this.at[0], z - this.at[1]) > 4) { this.at = [x, z]; const data = this.near(x, z); this.count = data.length / EACH; gl.bindBuffer(gl.ARRAY_BUFFER, this.data); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW); }
    if (!this.count) return;
    const p = renderer.use('board', frame); gl.uniform1i(p.at('uArt'), 14); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D, this.art.texture); gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, this.count); gl.bindVertexArray(null); gl.disable(gl.BLEND);
    renderer.stats.draws++; renderer.stats.tris += 12 * this.count;
  }
}
