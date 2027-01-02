// Island Story: people made to measure. The human body of someone (human.js) in their clothes, with their hair and what
// they wear on their head, ready to be sent to the GPU. It takes a tenth of a second or more, so a worker does it, one
// person at a time, and the game goes on meanwhile. This file is both the worker and the way to ask it.

import { FLAT, npcBody, painted, personShape } from './characters.js';
import { buildOf, dressHuman, loadHuman } from './human.js';

/// Which finger a point of a hand is on, 0 elsewhere: fingers bend, and those that touch must not be sewn together.
const fingerOf = (vertices, v) => ((vertices[v + 10] === 4 || vertices[v + 10] === 6) && !vertices[v + 12] ? Math.min(5, Math.round(vertices[v + 11])) : 0);

/// The same body in fewer triangles, over the same vertices: those that share a small cell of space, a bone and a cloth
/// are taken for one, if they face the same way: the two sides of a lip or of a finger stay apart. Enough from a dozen
/// steps away, and for a shadow.
export function coarse({ vertices, indices }) {
  const n = vertices.length / 13, to = new Uint32Array(n), first = new Map(), seen = new Set(), out = [];
  for (let i = 0; i < n; i++) {
    const v = i * 13, y = vertices[v + 1], mat = vertices[v + 9], cell = y > 1.46 ? 0.0095 : y < 0.83 && y > 0.58 && Math.abs(vertices[v]) > 0.13 ? 0.012 : 0.0165;
    const key = [Math.round(vertices[v] / cell), Math.round(y / cell), Math.round(vertices[v + 2] / cell), mat, vertices[v + 10], fingerOf(vertices, v), Math.round(vertices[v + 3] * 1.2), Math.round(vertices[v + 4] * 1.2), Math.round(vertices[v + 5] * 1.2), mat >= 14 && mat <= 16 ? Math.round(vertices[v + 12] * 2) : 0].join();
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

/// The body of someone seen from afar: one point for each cell of space, a few thousand triangles, on arrays of its own.
export function distant({ vertices, indices, uvs }) {
  const layers = [...new Set(Array.from({ length: vertices.length / 13 }, (_, i) => (vertices[i * 13 + 9] === 14 ? vertices[i * 13 + 12] : -1)))].filter(f => f >= 0).sort((a, b) => a - b);
  const kept = new Set([layers[0], layers[layers.length >> 1]]), n = vertices.length / 13, to = new Int32Array(n), first = new Map(), seen = new Set(), tris = [];
  for (let i = 0; i < n; i++) {
    const v = i * 13, y = vertices[v + 1], mat = vertices[v + 9];
    if (mat === 14 && !kept.has(vertices[v + 12])) { to[i] = -1; continue; }              // two layers of hair are enough
    const cell = y > 1.46 ? 0.03 : y < 0.83 && y > 0.58 && Math.abs(vertices[v]) > 0.13 ? 0.03 : 0.055, turned = k => Math.round(vertices[v + k] * 0.7);
    const key = [Math.round(vertices[v] / cell), Math.round(y / cell), Math.round(vertices[v + 2] / cell), mat, vertices[v + 10], turned(3), turned(4), turned(5), mat >= 14 ? vertices[v + 12] : 0].join();
    if (!first.has(key)) first.set(key, i);
    to[i] = first.get(key);
  }
  const place = new Map(), at = i => { if (!place.has(i)) place.set(i, place.size); return place.get(i); };
  for (let t = 0; t < indices.length; t += 3) {
    const a = to[indices[t]], b = to[indices[t + 1]], c = to[indices[t + 2]];
    if (a < 0 || b < 0 || c < 0 || a === b || b === c || a === c) continue;
    const low = Math.min(a, b, c), high = Math.max(a, b, c), key = (low * n + (a + b + c - low - high)) * n + high;
    if (!seen.has(key)) { seen.add(key); tris.push(at(a), at(b), at(c)); }
  }
  const out = { vertices: new Float32Array(place.size * 13), uvs: new Float32Array(place.size * 2), indices: new Uint16Array(tris) };
  for (const [i, j] of place) { out.vertices.set(vertices.subarray(i * 13, i * 13 + 13), j * 13); out.uvs.set(uvs.subarray(i * 2, i * 2 + 2), j * 2); }
  return out;
}

/// Someone whole: the arrays of characters.js's Shape, and what the shader needs to paint them.
export async function measure(look, mobile) {
  const body = painted(look, dressHuman(await loadHuman(buildOf(look)), npcBody(look, mobile, true), { FLAT }));
  const shape = personShape(look, true, true, mobile, body), few = coarse(shape), indices = new Uint16Array(shape.indices.length + few.length);
  indices.set(shape.indices); indices.set(few, shape.indices.length);
  return { vertices: shape.vertices, uvs: shape.uvs, skin: shape.skin, indices, few: few.length, far: distant(shape), paint: body.paint, crown: body.crown, meta: body.meta, whole: true };
}

/// How many sew at once: two where the machine has the cores for it.
export const HANDS = typeof navigator !== 'undefined' && navigator.hardwareConcurrency >= 4 ? 2 : 1;
let hands = null, queue = [];                                      // the workers, { worker, job }: null before the first is asked for, none where they cannot start
function next() {
  for (const hand of hands) {
    if (hand.job || !queue.length) continue;
    let first = 0;                                                 // the one played, then whoever is nearest
    queue.forEach((q, i) => { if (q.away < queue[first].away) first = i; });
    [hand.job] = queue.splice(first, 1);
    hand.worker.postMessage({ look: hand.job.look, mobile: hand.job.mobile });
  }
}
/// Starts them, which takes a moment: before anybody has to be dressed.
export function hire() {
  if (hands) return;
  hands = [];
  const lost = hand => { hands = hands.filter(h => h !== hand); const left = [hand.job, ...(hands.length ? [] : queue.splice(0))].filter(Boolean); for (const job of left) measure(job.look, job.mobile).then(job.resolve, job.reject); };
  try {
    for (let i = 0; i < HANDS; i++) {
      const hand = { worker: new Worker(import.meta.url, { type: 'module' }), job: null }; hands.push(hand);
      hand.worker.onmessage = ({ data }) => { const { job } = hand; hand.job = null; data.failed ? job.reject(new Error(data.failed)) : job.resolve(data); next(); };
      hand.worker.onerror = () => lost(hand);
    }
  } catch { /* on this thread, then */ }
}

/// The same, later and elsewhere. `away`: how far off they stand; the nearest are made first.
export function tailored(look, mobile, away = 0) {
  hire();
  if (!hands.length) return measure(look, mobile);
  return new Promise((resolve, reject) => { queue.push({ look, mobile, away: look.role === 'player' ? -1 : away, resolve, reject }); next(); });
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  for (const build of ['man-asian', 'woman-asian']) loadHuman(build).catch(() => {});       // its cloth, before the first order
  self.onmessage = async ({ data }) => {                           // takes the place of body.js's own, loaded along with it
    try { const out = await measure(data.look, data.mobile); self.postMessage(out, [out, out.far].flatMap(o => [o.vertices.buffer, o.indices.buffer, o.uvs.buffer, ...(o.skin ? [o.skin.buffer] : [])])); } catch (error) { self.postMessage({ failed: String(error) }); }
  };
}
