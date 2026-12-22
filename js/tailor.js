// Island Story: people made to measure. The human body of someone (human.js) in their clothes, with their hair and what
// they wear on their head, ready to be sent to the GPU. It takes a tenth of a second or more, so a worker does it, one
// person at a time, and the game goes on meanwhile. This file is both the worker and the way to ask it.

import { FLAT, npcBody, painted, personShape } from './characters.js';
import { buildOf, dressHuman, loadHuman } from './human.js';

/// The same body in fewer triangles, over the same vertices: those that share a small cell of space, a bone and a cloth
/// are taken for one, if they face the same way: the two sides of a lip or of a finger stay apart. Enough from a dozen
/// steps away, and for a shadow.
export function coarse({ vertices, indices }) {
  const n = vertices.length / 13, to = new Uint32Array(n), first = new Map(), seen = new Set(), out = [];
  for (let i = 0; i < n; i++) {
    const v = i * 13, y = vertices[v + 1], mat = vertices[v + 9], cell = y > 1.46 ? 0.0095 : y < 0.83 && y > 0.58 && Math.abs(vertices[v]) > 0.13 ? 0.012 : 0.0165;
    const key = [Math.round(vertices[v] / cell), Math.round(y / cell), Math.round(vertices[v + 2] / cell), mat, vertices[v + 10], Math.round(vertices[v + 3] * 1.2), Math.round(vertices[v + 4] * 1.2), Math.round(vertices[v + 5] * 1.2), mat >= 14 && mat <= 16 ? Math.round(vertices[v + 12] * 2) : 0].join();
    if (!first.has(key)) first.set(key, i);
    to[i] = first.get(key);
  }
  for (let t = 0; t < indices.length; t += 3) {
    const a = to[indices[t]], b = to[indices[t + 1]], c = to[indices[t + 2]];
    if (a === b || b === c || a === c) continue;
    const low = Math.min(a, b, c), high = Math.max(a, b, c), key = (low * n + (a + b + c - low - high)) * n + high;      // each triangle once
    if (!seen.has(key)) { seen.add(key); out.push(a, b, c); }
  }
  return out;
}

/// Someone whole: the arrays of characters.js's Shape, and what the shader needs to paint them.
export async function measure(look, mobile) {
  const body = painted(look, dressHuman(await loadHuman(buildOf(look)), npcBody(look, mobile, true), { FLAT }));
  const shape = personShape(look, true, true, mobile, body), few = coarse(shape), indices = new Uint16Array(shape.indices.length + few.length);
  indices.set(shape.indices); indices.set(few, shape.indices.length);
  return { vertices: shape.vertices, uvs: shape.uvs, indices, few: few.length, paint: body.paint, crown: body.crown, meta: body.meta, whole: true };
}

let worker = null, busy = null, queue = [];
function next() {
  if (busy || !queue.length) return;
  busy = queue.shift();
  worker.postMessage({ look: busy.look, mobile: busy.mobile });
}

/// The same, later and elsewhere; the one played goes first.
export function tailored(look, mobile) {
  if (worker === null) {
    try {
      worker = new Worker(import.meta.url, { type: 'module' });
      worker.onmessage = ({ data }) => { const job = busy; busy = null; data.failed ? job.reject(new Error(data.failed)) : job.resolve(data); next(); };
      worker.onerror = () => { worker = false; const left = busy ? [busy, ...queue] : queue; busy = null; queue = []; for (const job of left) measure(job.look, job.mobile).then(job.resolve, job.reject); };
    } catch { worker = false; }
  }
  if (!worker) return measure(look, mobile);
  return new Promise((resolve, reject) => { queue[look.role === 'player' ? 'unshift' : 'push']({ look, mobile, resolve, reject }); next(); });
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = async ({ data }) => {                           // takes the place of body.js's own, loaded along with it
    try { const out = await measure(data.look, data.mobile); self.postMessage(out, [out.vertices.buffer, out.indices.buffer, out.uvs.buffer]); } catch (error) { self.postMessage({ failed: String(error) }); }
  };
}
