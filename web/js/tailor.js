// Island Story: people made to measure. The human body of someone (human.js) in their clothes, with their hair and what
// they wear on their head, ready to be sent to the GPU. It takes a tenth of a second or more, so a worker does it, one
// person at a time, and the game goes on meanwhile. This file is both the worker and the way to ask it.

import { FLAT, npcBody, painted, personShape } from './characters.js';
import { buildOf, dressHuman, loadHuman } from './human.js';

/// Someone whole: the arrays of characters.js's Shape, and what the shader needs to paint them.
export async function measure(look, mobile) {
  const body = painted(look, dressHuman(await loadHuman(buildOf(look)), npcBody(look, mobile, true), { FLAT }));
  return { ...personShape(look, true, true, mobile, body), paint: body.paint, crown: body.crown, meta: body.meta, whole: true };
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
