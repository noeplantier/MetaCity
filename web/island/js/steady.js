// Island Story: files and helpers that surely come. Over a telephone's network a file may be asked for and never answered:
// the browser says nothing, and whoever waits would wait for ever behind the loader. So a file of which nothing has come for
// a while is asked for again (`surely`); and a worker, a file like any other with its own parts after it, says
// `{ ready: true }` once it runs, and one that does not in time, or fails, is let go and another takes its place (`steady`).

/// How long the first, the second and the third may take to be ready, milliseconds: each has longer, for a slow network.
export const PATIENCE = [12000, 25000, 60000], PAUSE = 500;
/// A request that is refused or dropped at once, as a busy network does with one in a hundred, is made again after these pauses.
export const REFUSED = [400, 1600];

/// `fetch`, asked again when nothing more comes. `patience`: how long each try may go without a single byte, milliseconds,
/// so that a slow file that keeps coming is left alone. `pauses`: before asking again for one that was refused; with no network at all that is said at once.
export async function surely(url, { patience = PATIENCE, pauses = REFUSED, get = fetch, ...init } = {}) {
  let why = null, refused = 0; const again = () => refused < pauses.length && globalThis.navigator?.onLine !== false && new Promise(go => setTimeout(go, pauses[refused++], true));
  for (let i = 0; i < patience.length; i++) {
    const long = patience[i];
    const stop = new AbortController(); let late = 0;
    const alive = () => { clearTimeout(late); late = setTimeout(() => stop.abort(new Error('nothing came of ' + url)), long); };
    try {
      alive(); const response = await get(url, { ...init, signal: stop.signal }); if ((response.status === 429 || response.status >= 500) && await again()) { i--; continue; } if (!response.ok || !response.body) return response;
      const parts = []; for (const reader = response.body.getReader(); ;) { alive(); const { done, value } = await reader.read(); if (done) break; parts.push(value); }
      return new Response(new Blob(parts), { status: response.status, headers: { 'content-type': response.headers.get('content-type') || 'application/octet-stream' } });
    } catch (error) { why = error; if (!stop.signal.aborted) { clearTimeout(late); if (!await again()) throw error; i--; } } finally { clearTimeout(late); }
  }
  throw why;
}

/// A worker made by `make()` that has said it is ready; rejects when none of them did.
export async function steady(make, { patience = PATIENCE, pause = PAUSE } = {}) {
  let why = null;
  for (const [i, long] of patience.entries()) {
    const worker = make();
    try {
      await new Promise((resolve, reject) => {
        const late = setTimeout(() => reject(new Error('a worker did not come')), long);
        worker.onmessage = ({ data }) => { if (data?.ready) { clearTimeout(late); resolve(); } };
        worker.onerror = event => { event.preventDefault?.(); clearTimeout(late); reject(new Error(event.message || 'a worker failed')); };
      });
      worker.onmessage = worker.onerror = null; return worker;
    } catch (error) { why = error; worker.terminate(); if (i < patience.length - 1) await new Promise(resolve => setTimeout(resolve, pause * (i + 1))); }
  }
  throw why;
}

/// After this long with nothing to do a worker is let go, and what it kept in memory with it (hundreds of megabytes, once it has made a town); the next job has another one come.
export const IDLE = 20000;
/// Calls `go` once `IDLE` has gone by without `again()` being called.
export function leisure(go, long = IDLE) { let late = null; return () => { clearTimeout(late); late = setTimeout(go, long); late?.unref?.(); }; }

/// One that makes the shapes of a place (worker.js), one after the other, in the order they are asked for.
export class Shaper {
  constructor(make, rules) { this.make = make; this.rules = rules; this.jobs = []; this.rests = leisure(() => this.rest(), rules?.idle); this.begin(); }

  /// Nothing to do: it goes, and comes back when it is asked for something.
  async rest() { const here = this.here, worker = await here?.catch(() => null); if (!worker || this.jobs.length || this.here !== here || this.asked) return; worker.terminate(); this.here = null; }

  begin() {
    this.here = steady(this.make, this.rules).then(worker => {
      worker.onmessage = ({ data }) => { const job = this.jobs.shift(); if (data.error) job?.reject(new Error(data.error)); else job?.resolve(data.district); this.rests(); };
      worker.onerror = event => { event.preventDefault?.(); worker.terminate(); const lost = this.jobs.splice(0); this.begin(); for (const job of lost) job.reject(new Error(event.message || 'the worker went away')); };
      return worker;
    });
    this.here.catch(() => { this.here = null; });                 // the next one who asks has it tried again
  }

  async ask(message, give = []) {
    if (!this.here) this.begin();
    this.asked = (this.asked || 0) + 1; let worker; try { worker = await this.here; } finally { this.asked--; } return new Promise((resolve, reject) => { this.jobs.push({ resolve, reject }); worker.postMessage(message, give); });
  }
}
