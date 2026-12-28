// Works out the meshes of the vehicles and of their riders, and the pictures of those in the cars, in a worker of its own
// when there is one: the finest car takes a sixth of a second on a fast computer, too long for a frame.

import { SCOOTERS, makeScooter } from './scooters.js';
import { makeCar } from './cars.js';
import { RIDER_KINDS } from './riding.js';
import { aboard, makeRider } from './riders.js';

/// Under a mudguard and between the wheels less light comes in.
const sky = p => Math.min(1, 0.5 + 0.5 * Math.min(1, Math.max(0, p[1] - 0.05) / 0.5)) * (p[4] < -0.2 ? 0.72 : 1);

/// {vertices, index} of one type at one level of detail (0 finest, 2 for far away); a rider's come later, their body is fetched.
/// 'aboard': the pictures of one of those who sit in the cars, `q` then being { cell, nth } or { cell, look }.
export function build(name, q) {
  if (name === 'aboard') return aboard(q);
  if (RIDER_KINDS.includes(name)) return makeRider(name, q).then(form => form.pack(sky));
  return (SCOOTERS[name] ? makeScooter(name, q) : name === 'taxi' ? makeCar('mpv', q, true) : makeCar(name, q)).pack(sky);
}

let worker = null, waiting = new Map(), asked = 0;

/// The same, later: from the worker, or from here where there is none.
export function buildLater(name, q) {
  const here = () => new Promise(resolve => setTimeout(() => resolve(build(name, q)), 0));
  if (worker === null) {
    try {
      worker = new Worker(import.meta.url, { type: 'module' });
      worker.onmessage = ({ data: { key, made } }) => { const one = waiting.get(key); waiting.delete(key); made ? one?.resolve(made) : one?.again().then(one.resolve); };
      worker.onerror = () => { worker = false; for (const { again, resolve } of waiting.values()) again().then(resolve); waiting.clear(); };
    } catch { worker = false; }
  }
  if (!worker) return here();
  return new Promise(resolve => { const key = ++asked; waiting.set(key, { resolve, again: here }); worker.postMessage({ key, name, q }); });
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = async ({ data: { key, name, q } }) => {              // in place of the ones body.js and tailor.js set for their own workers
    let made = null; try { made = await build(name, q); } catch { /* here, then */ }
    self.postMessage({ key, made }, made ? Object.values(made).filter(ArrayBuffer.isView).map(a => a.buffer) : []);
  };
}
