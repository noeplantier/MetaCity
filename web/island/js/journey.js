// Island Story: going about the whole of Bali without a stop. One always stands on one ground, a kilometre or two round a
// middle point; as one nears its end the next is made aside, further on the way one goes, and takes its place between two
// pictures: the visitor, the machine they ride and the interface stay as they are.
//
// The page (main.js) makes the grounds and puts them in place, the story (story.js) moves onto them; what is decided here is
// when, and round which point.

const LOOK = 300;                                        // milliseconds between two looks at where one is
const FROM = 420;                                        // metres from the middle: past that, the next ground takes over as soon as nothing is going on
const LEAD = 350;                                        // and its middle lies so far ahead
const MAKING = 5;                                        // seconds it takes to make one, until one has been made here
const BETWEEN = [3, 14], SPARE = 1.6;                    // after that as long as the last one took, and half as much again, within these
const STALE = 620;                                       // from its middle: one has gone another way since
const OUT = 170, IN = 60, NEARBY = 380;                  // metres from the edge of a town: past the first one is out in the country, within the second in town; and from the third on it is made ready
const AGAIN = 8000;                                      // after a failure (no network), before trying once more

export const off = (g, x, z) => Math.max(Math.abs(x - g.cx) - (g.hw || 0), Math.abs(z - g.cz) - (g.hd || 0));

/// Where the middle of the next ground goes for someone at (x, z) moving at (vx, vz) metres a second on the ground `g`; null while this one will do.
/// `making`: how long it will be in coming, in seconds.
export function onward(g, x, z, vx, vz, making = MAKING) {
  const from = g.town ? OUT : FROM, v = Math.hypot(vx, vz), here = off(g, x, z), then = off(g, x + vx * making, z + vz * making);
  if (here < from && (then < from || then <= here)) return null;
  if (g.town && v < 0.3) return [Math.round(x), Math.round(z)];
  if (v < 0.3) return here < FROM * 1.4 ? null : [Math.round(x), Math.round(z)];
  return [Math.round(x + vx / v * LEAD), Math.round(z + vz / v * LEAD)];
}

export class Journey {
  /// `page`: make(what) answers the next ground, made aside, round a middle [x, z] or that of a { town }; swap(made) puts it in
  /// view and moves the story onto it; drop(made) throws it away; near(x, z): the town nearest by, { town, d: metres to its edge }.
  constructor(page, story) { Object.assign(this, { page, story, next: null, making: null, lookAt: 0, from: null, count: 0, takes: MAKING }); }

  /// Called every frame.
  step(now, ground) {
    if (now - this.lookAt < LOOK) return;
    const { s, idle } = this.story, { x, z } = s, dt = (now - this.lookAt) / 1000, was = this.from;
    if (!Number.isFinite(x + z)) { this.from = null; return; }        // nowhere: no ground can be made round that
    this.lookAt = now; this.from = { x, z, ground };
    if (!was || was.ground !== ground || dt > 2) return;
    const vx = (x - was.x) / dt, vz = (z - was.z) / dt;
    const { next } = this, near = ground.town ? null : this.page.near(x, z);
    if (next && (next.ground.town ? near?.town !== next.ground.town || near.d > NEARBY * 1.6 : off(next.ground, x, z) > STALE || ground.town && off(ground, x, z) < -IN)) { this.page.drop(next); this.next = null; }
    if (this.next) { if (idle && (next.ground.town ? near.d < IN : off(ground, x, z) > (ground.town ? OUT : FROM - 40))) { this.next = null; this.count++; this.page.swap(next); } return; }
    if (this.making || now < (this.wait || 0)) return;
    // a town is entered on its own ground; anywhere else the country goes on ahead
    const middle = near && near.d < Math.max(NEARBY, IN + Math.hypot(vx, vz) * this.takes * 2) ? { town: near.town } : onward(ground, x, z, vx, vz, this.takes); if (!middle) return;
    const begun = performance.now();
    this.making = this.page.make(middle).then(made => { this.takes = Math.max(BETWEEN[0], Math.min(BETWEEN[1], (performance.now() - begun) / 1000 * SPARE)); if (this.from?.ground === ground) this.next = made; else this.page.drop(made); }, error => { console.warn('the next ground', error); this.wait = performance.now() + AGAIN; }).finally(() => { this.making = null; });
  }
}
