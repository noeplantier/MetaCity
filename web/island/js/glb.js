// A small GLB reader for the Island Story: meshes, one PBR material per file, a skin and its clips. It also
// poses a skeleton at a given time, and, loaded as a Web Worker, fetches and decodes models off the main thread.
// Used by the viewer (js/models.js) and by tools/prep_asset.mjs under Node.
import { surely } from './steady.js';

const TYPES = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export function parseGLB(buffer) {
  const view = new DataView(buffer);
  if (buffer.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67) throw new Error('not a GLB file');
  const length = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length)));
  const at = 20 + length;
  const bin = at + 8 <= buffer.byteLength ? new Uint8Array(buffer, at + 8, view.getUint32(at, true)) : new Uint8Array(0);
  return { json, bin };
}

/// An accessor as a tightly packed typed array of its own.
export function readAccessor({ json, bin }, index) {
  const acc = json.accessors[index], bv = json.bufferViews[acc.bufferView];
  const Type = TYPES[acc.componentType], size = SIZES[acc.type], item = Type.BYTES_PER_ELEMENT * size;
  const stride = bv.byteStride || item, start = bin.byteOffset + (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const bytes = new Uint8Array(acc.count * item);
  for (let i = 0; i < acc.count; i++) bytes.set(new Uint8Array(bin.buffer, start + i * stride, item), i * item);
  return { data: new Type(bytes.buffer), size, count: acc.count, normalized: !!acc.normalized };
}

const floats = (gltf, index) => {
  const a = readAccessor(gltf, index);
  if (a.data instanceof Float32Array) return a.data;
  const max = a.normalized ? (a.data instanceof Uint8Array ? 255 : 65535) : 1;
  return Float32Array.from(a.data, v => v / max);
};

/// All the primitives of the file as one mesh, and the picture of its material.
function geometry(gltf) {
  const prims = (gltf.json.meshes || []).flatMap(m => m.primitives);
  if (!prims.length) throw new Error('no mesh');
  const total = prims.reduce((n, p) => n + gltf.json.accessors[p.attributes.POSITION].count, 0);
  const out = { position: new Float32Array(total * 3), normal: new Float32Array(total * 3), uv: new Float32Array(total * 2), color: new Float32Array(total * 4).fill(1),
    joints: new Uint8Array(total * 4), weights: new Float32Array(total * 4), index: [] };
  let base = 0;
  for (const p of prims) {
    const n = gltf.json.accessors[p.attributes.POSITION].count, a = p.attributes;
    out.position.set(floats(gltf, a.POSITION), base * 3);
    if (a.NORMAL !== undefined) out.normal.set(floats(gltf, a.NORMAL), base * 3);
    if (a.TEXCOORD_0 !== undefined) out.uv.set(floats(gltf, a.TEXCOORD_0), base * 2);
    if (a.COLOR_0 !== undefined) out.color.set(floats(gltf, a.COLOR_0), base * 4);
    if (a.JOINTS_0 !== undefined) { out.joints.set(readAccessor(gltf, a.JOINTS_0).data, base * 4); out.weights.set(floats(gltf, a.WEIGHTS_0), base * 4); }
    const index = p.indices === undefined ? Array.from({ length: n }, (_, i) => i) : readAccessor(gltf, p.indices).data;
    for (const i of index) out.index.push(i + base);
    base += n;
  }
  out.index = total > 65535 ? Uint32Array.from(out.index) : Uint16Array.from(out.index);
  return out;
}

/// The skeleton and its clips: parents, rest translations, inverse bind matrices and keyframes per joint.
function rig(gltf) {
  const { json } = gltf, skin = json.skins?.[0];
  if (!skin) return null;
  const joints = skin.joints, parent = joints.map(node => joints.findIndex(j => (json.nodes[j].children || []).includes(node)));
  const depth = j => (parent[j] < 0 ? 0 : 1 + depth(parent[j]));
  const clips = {};
  for (const animation of json.animations || []) {
    const clip = { duration: 0, rotation: [], translation: [] };
    for (const channel of animation.channels) {
      const joint = joints.indexOf(channel.target.node), path = channel.target.path, sampler = animation.samplers[channel.sampler];
      if (joint < 0 || (path !== 'rotation' && path !== 'translation')) continue;
      const times = floats(gltf, sampler.input);
      clip[path][joint] = { times, values: floats(gltf, sampler.output) };
      clip.duration = Math.max(clip.duration, times[times.length - 1]);
    }
    clips[animation.name] = clip;
  }
  return { parent, order: joints.map((_, i) => i).sort((a, b) => depth(a) - depth(b)),
    rest: joints.map(j => json.nodes[j].translation || [0, 0, 0]), inverse: floats(gltf, skin.inverseBindMatrices), clips };
}

const fingerprint = bytes => { let h = 0x811c9dc5; for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 0x01000193); return bytes.length + ':' + (h >>> 0).toString(16); };

/// So that a crowd never moves as one: each person keeps their own way of standing, pace and place in the step.
/// `seed` is any number that stays with the person. A walk keeps the clock it is given (it follows the ground
/// covered) and only shifts it; the rest may run a little faster or slower.
export function variety(seed, clip, time) {
  const r = n => { const x = Math.sin((seed + n) * 127.1) * 43758.5453; return x - Math.floor(x); };
  if (clip === 'idle') return { clip: ['idle', 'idle2', 'idle3'][Math.floor(r(1) * 3)], time: time * (0.85 + 0.3 * r(2)) + r(3) * 7 };
  if (clip === 'walk') return { clip: r(1) < 0.5 ? 'walk' : 'walk2', time: time + r(3) * 1.15 };
  return { clip, time: time + r(3) * 3 };
}

/// A whole file as plain arrays, ready to be handed to another thread or to the GPU.
export function decodeModel(buffer) {
  const gltf = parseGLB(buffer), { json, bin } = gltf;
  const wears = json.materials?.[0]?.extras?.metacity;      // 'mask': the pattern atlas; 'body': a person's painted atlas
  const model = { ...geometry(gltf), rig: rig(gltf), paint: wears === 'body' ? 2 : wears === 'mask' ? 1 : 0, image: null, imageKey: '' };
  const image = json.images?.[0];
  if (image) {
    const bv = json.bufferViews[image.bufferView];
    model.image = { type: image.mimeType, bytes: bin.slice(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength) };
    model.imageKey = fingerprint(model.image.bytes);       // files that carry the same picture share one texture
  }
  return model;
}

// ------------------------------------------------------------------------------------------------ posing

/// The keyframe value of `track` at time t, blended between its two neighbours, into `out`.
function sample(track, t, size, out) {
  const { times, values } = track;
  let k = 0;
  while (k < times.length - 2 && times[k + 1] < t) k++;
  const next = Math.min(k + 1, times.length - 1), f = times[next] > times[k] ? Math.min(1, Math.max(0, (t - times[k]) / (times[next] - times[k]))) : 0;
  const flip = size === 4 && values[k * 4] * values[next * 4] + values[k * 4 + 1] * values[next * 4 + 1] + values[k * 4 + 2] * values[next * 4 + 2] + values[k * 4 + 3] * values[next * 4 + 3] < 0 ? -1 : 1;
  for (let i = 0; i < size; i++) out[i] = values[k * size + i] * (1 - f) + values[next * size + i] * f * flip;
  return out;
}

const Q = [0, 0, 0, 1], T = [0, 0, 0];

/// A joint's local matrix as three rows of four (rotation then translation).
function local(q, t, out, at) {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1, x = q[0] / l, y = q[1] / l, z = q[2] / l, w = q[3] / l;
  out[at] = 1 - 2 * (y * y + z * z); out[at + 1] = 2 * (x * y - z * w); out[at + 2] = 2 * (x * z + y * w); out[at + 3] = t[0];
  out[at + 4] = 2 * (x * y + z * w); out[at + 5] = 1 - 2 * (x * x + z * z); out[at + 6] = 2 * (y * z - x * w); out[at + 7] = t[1];
  out[at + 8] = 2 * (x * z - y * w); out[at + 9] = 2 * (y * z + x * w); out[at + 10] = 1 - 2 * (x * x + y * y); out[at + 11] = t[2];
}

/// a * b for two such 3x4 matrices (the fourth row is 0 0 0 1).
function mul(a, ai, b, bi, out, oi) {
  for (let r = 0; r < 3; r++) {
    const a0 = a[ai + r * 4], a1 = a[ai + r * 4 + 1], a2 = a[ai + r * 4 + 2], a3 = a[ai + r * 4 + 3];
    for (let c = 0; c < 4; c++) out[oi + r * 4 + c] = a0 * b[bi + c] + a1 * b[bi + 4 + c] + a2 * b[bi + 8 + c] + (c === 3 ? a3 : 0);
  }
}

const WORLD = new Float32Array(12 * 64), LOCAL = new Float32Array(12), BIND = new Float32Array(12);

/// Writes the skinning matrices of `rig` playing `name` at `time` seconds into out[at...], twelve numbers a joint,
/// and returns where joint `watch` ends up, in the model's own space.
export function pose(rig, name, time, out, at = 0, watch = 2) {
  const clip = rig.clips[name] || rig.clips.idle || { duration: 1, rotation: [], translation: [] };
  const t = clip.duration ? ((time % clip.duration) + clip.duration) % clip.duration : 0;
  for (const j of rig.order) {
    const rot = clip.rotation[j] ? sample(clip.rotation[j], t, 4, Q) : (Q[0] = Q[1] = Q[2] = 0, Q[3] = 1, Q);
    const move = clip.translation[j] ? sample(clip.translation[j], t, 3, T) : rig.rest[j];
    local(rot, move, LOCAL, 0);
    const up = rig.parent[j];
    if (up < 0) WORLD.set(LOCAL, j * 12); else mul(WORLD, up * 12, LOCAL, 0, WORLD, j * 12);
    const m = rig.inverse, k = j * 16;                        // column-major in the file
    BIND[0] = m[k]; BIND[1] = m[k + 4]; BIND[2] = m[k + 8]; BIND[3] = m[k + 12];
    BIND[4] = m[k + 1]; BIND[5] = m[k + 5]; BIND[6] = m[k + 9]; BIND[7] = m[k + 13];
    BIND[8] = m[k + 2]; BIND[9] = m[k + 6]; BIND[10] = m[k + 10]; BIND[11] = m[k + 14];
    mul(WORLD, j * 12, BIND, 0, out, at + j * 12);
  }
  return [WORLD[watch * 12 + 3], WORLD[watch * 12 + 7], WORLD[watch * 12 + 11]];
}

// ------------------------------------------------------------------------------------------------ loading

/// Fetches and decodes one model; the picture is turned into a bitmap where that can be done.
export async function fetchModel(url) {
  const response = await surely(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const model = decodeModel(await response.arrayBuffer());
  if (model.image) model.bitmap = await createImageBitmap(new Blob([model.image.bytes], { type: model.image.type }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  delete model.image;
  return model;
}

/// Loads every url in a worker (on this thread if a worker cannot start), telling `done(name, model or null)`.
export function loadModels(urls, done) {
  const names = Object.keys(urls);
  const here = list => Promise.all(list.map(name => fetchModel(urls[name]).then(m => done(name, m), () => done(name, null))));
  let worker;
  try { worker = new Worker(import.meta.url, { type: 'module' }); } catch { return here(names); }
  return new Promise(resolve => {
    const waiting = new Set(names);
    const finish = () => { if (waiting.size) return; worker.terminate(); resolve(); };
    worker.onmessage = ({ data }) => { waiting.delete(data.name); done(data.name, data.model); finish(); };
    worker.onerror = () => { worker.terminate(); here([...waiting]).then(resolve); };
    for (const name of names) worker.postMessage({ name, url: urls[name] });
    finish();
  });
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = async ({ data }) => {
    try {
      const model = await fetchModel(data.url);
      self.postMessage({ name: data.name, model }, [model.position.buffer, model.normal.buffer, model.uv.buffer, model.color.buffer, model.joints.buffer, model.weights.buffer, model.index.buffer, ...(model.bitmap ? [model.bitmap] : [])]);
    } catch { self.postMessage({ name: data.name, model: null }); }
  };
}
