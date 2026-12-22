// Works out the meshes of the vehicles and of their riders, in a worker of its own when there is one: the finest car
// takes a sixth of a second on a fast computer, too long for a frame.

import { SCOOTERS, makeScooter } from './scooters.js';
import { makeCar } from './cars.js';
import { RIDER_KINDS, makeRider } from './riding.js';

/// Under a mudguard and between the wheels less light comes in.
const sky = p => Math.min(1, 0.5 + 0.5 * Math.min(1, Math.max(0, p[1] - 0.05) / 0.5)) * (p[4] < -0.2 ? 0.72 : 1);

/// {vertices, index} of one type at one level of detail (0 finest, 2 for far away).
export function build(name, q) {
  const form = SCOOTERS[name] ? makeScooter(name, q) : RIDER_KINDS.includes(name) ? makeRider(name, q) : name === 'taxi' ? makeCar('mpv', q, true) : makeCar(name, q);
  return form.pack(sky);
}

let worker = null, waiting = new Map();

/// The same, later: from the worker, or from here where there is none.
export function buildLater(name, q) {
  const here = () => new Promise(resolve => setTimeout(() => resolve(build(name, q)), 0));
  if (worker === null) {
    try {
      worker = new Worker(import.meta.url, { type: 'module' });
      worker.onmessage = ({ data: { key, made } }) => { waiting.get(key)?.resolve(made); waiting.delete(key); };
      worker.onerror = () => { worker = false; for (const { again, resolve } of waiting.values()) again().then(resolve); waiting.clear(); };
    } catch { worker = false; }
  }
  if (!worker) return here();
  return new Promise(resolve => { waiting.set(name + q, { resolve, again: here }); worker.postMessage({ name, q }); });
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = ({ data: { name, q } }) => {                         // in place of the one body.js sets for its own worker
    const made = build(name, q);
    self.postMessage({ key: name + q, made }, [made.vertices.buffer, made.index.buffer]);
  };
}
