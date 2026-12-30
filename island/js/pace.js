// Island Story: how fine the picture is drawn, so that it keeps moving. A ladder from the finest to the lightest; one comes down it
// when a whole second of frames was too slow, never for one frame that was late (the computer looking for its memory, a page being
// opened elsewhere), and climbs back only after a good while of running smoothly. A step that proved too much is not tried again
// soon: a picture that goes up and down all the time stutters more than one that stays a little softer. main.js asks it every frame.

const mid = list => list.sort((a, b) => a - b)[list.length >> 1];

/// Seconds: how long one looks before deciding, how many such spells before climbing, how long a step that failed is left alone.
export const PACE = { spell: 1, sure: 6, failed: 12, rest: 60, most: 960 };

/// The steps of a screen: `top` and `least` points per point of the page, `soft` the resolution that goes before anything else does.
export function ladder({ maxQ, minQ }) {
  const soft = Math.max(minQ, Math.min(maxQ, maxQ > 2 ? 2 : 1.5)), out = [], add = (q, shadow, traffic) => out.push({ q: Math.round(q * 100) / 100, shadow, traffic });
  for (let q = maxQ; q > soft + 0.01; q -= 0.25) add(q, 2, 1);
  add(soft, 2, 1); add(soft, 1, 1); add(soft, 1, 0.6); const low = (soft + minQ) / 2;
  add(low, 1, 0.6); add(low, 0, 0.6); add(minQ, 0, 0.35); add(minQ, 0, 0.2);
  return out.filter((s, i) => !i || JSON.stringify(s) !== JSON.stringify(out[i - 1]));
}

export class Pace {
  /// `tier`: { maxQ, minQ, initQ }, how fine it may be, and how fine it begins.
  constructor(tier) { this.steps = ladder(tier); this.i = Math.max(0, this.steps.findIndex(s => s.q <= tier.initQ + 0.01)); this.frames = []; this.works = []; this.since = null; this.good = 0; this.shut = new Map(); this.came = -1e9; this.fell = null; this.held = 0; }
  get now() { return this.steps[this.i]; }

  /// One frame drawn at `t` (seconds): `ms` since the one before, `work` of the processor in it, `moving` when they follow one another without a pause; `cadence`: the pace of the screen. True when the step changed.
  frame(t, ms, work, moving, cadence = 1000 / 60) {
    if (!moving) { this.works.push(work); if (this.works.length > 40) this.works.shift(); if (this.since === null || t - this.since > PACE.spell * 3) { this.frames.length = 0; this.since = null; } return false; }
    if (this.since === null) { this.since = t; return false; }                                      // the first one after a pause counts the pause
    this.frames.push(ms); this.works.push(work); if (t - this.since < PACE.spell || this.frames.length < 8) return false;
    const slow = mid(this.frames), busy = mid(this.works); this.frames = []; this.works = []; this.since = t;
    if (slow < this.held * 0.8) this.held = 0; cadence = Math.max(cadence, this.held);
    if (slow > Math.max(22, cadence * 1.35)) {
      this.good = 0; this.fell ||= { from: this.i, ms: slow };
      if (this.i >= this.steps.length - 1) {                       // all the way down for nothing: it is the browser that holds the pace (on a low battery it shows thirty a second), not the picture
        if (this.fell.ms > 40 || Math.abs(slow - this.fell.ms) > 1.5 || this.fell.from === this.i) return false;
        this.held = slow; this.i = Math.max(this.least || 0, this.fell.from); this.fell = null; for (const [k, v] of this.shut) if (v.until < Infinity) this.shut.delete(k); return true;
      }
      if (t - this.came < PACE.failed) { const was = this.shut.get(this.i)?.long || PACE.rest / 2; this.shut.set(this.i, { until: t + Math.min(PACE.most, was * 2), long: Math.min(PACE.most, was * 2) }); this.came = -1e9; }
      this.i = Math.min(this.steps.length - 1, this.i + (slow > 45 ? 2 : 1)); return true;
    }
    if (slow > Math.max(18, cadence * 1.12) || busy > 11) { this.good = 0; return false; }
    this.fell = null; if (++this.good < PACE.sure || !this.i || (this.shut.get(this.i - 1)?.until || 0) > t) return false;
    this.good = 0; this.i--; this.came = t; return true;
  }
  /// The graphics card gave up: from here on the picture is the lighter one.
  lighter() { const at = this.steps.findIndex(s => s.shadow < 2); this.least = at; if (this.i < at) this.i = at; for (let k = 0; k < at; k++) this.shut.set(k, { until: Infinity, long: PACE.most }); }
}
