// Island Story: what one is in the middle of, one thing at a time: a word with somebody, something picked up or put down, a
// parcel that changes hands, a mouthful. Each begins, goes on, then ends or is given up, and after that one is oneself again.
// Nobody may be left standing there for good: every stage has its longest time, whoever one deals with may go away, and
// pushing the stick always lets one out. What it is about is said by whoever starts it (story.js). Nothing here knows of a
// screen, of a town or of a clock of its own, so that tools/test_web.mjs can play every ending of it.

/// What may follow what: start (one steps up to it, turns to it), active (it is being done), completion (done: its effect
/// counts, once), cancel (given up: no effect), recovery (one straightens up, and may already walk), over.
export const NEXT = { start: ['active', 'cancel'], active: ['completion', 'cancel'], completion: ['recovery'], cancel: ['recovery'], recovery: ['over'], over: [] };
/// Seconds: pushing the stick that long is meant; the longest one steps up to something; the longest silence in a talk; one
/// straightens up; before the same thing is tried again by itself.
export const TIMES = { push: 0.2, start: 4, silence: 90, recovery: 0.35, again: 3 };

export class Engagement {
  /// `what`: { kind, key       which it is, so as not to begin again at once what was just given up
  ///           ready()         true once one is in place; without it, at once
  ///           start, active, silence, recovery   seconds at most; no `active`: until somebody ends it, or the silence does
  ///           late            'stop' (or 'go': on with it from where one is) when one does not get there in time
  ///           counts          the second at which it counts, before it is over: letting go after that no longer undoes it
  ///           still           one stands still for it: the stick means giving it up
  ///           other(), reach  where whoever or whatever it is about stands, null once gone; how far one may go from it
  ///           barred()        something else has hold of one: a fall, a seat, a vehicle
  ///           begun(), done(), undone(why), after() }   each called once at most, done() or undone(), never both
  constructor(what, now) {
    this.what = what; this.kind = what.kind; this.phase = 'start'; this.trail = ['start'];
    this.since = this.last = this.heard = now; this.pushed = 0; this.why = null; this.counted = false;
  }

  /// It may still be given up.
  get live() { return this.phase === 'start' || this.phase === 'active'; }
  /// Seconds in the present stage.
  age(now) { return now - this.since; }

  go(phase, now) {
    if (!NEXT[this.phase].includes(phase)) return false;
    this.phase = phase; this.since = now; this.trail.push(phase);
    return true;
  }
  /// What one was told of it must never keep one from getting out of it.
  tell(what, ...with_) { try { this.what[what]?.(...with_); } catch (error) { this.error = error; console.error(error); } }

  count() { if (!this.counted) { this.counted = true; this.tell('done'); } }
  finish(now) {
    if (this.phase === 'start') { this.go('active', now); this.tell('begun'); }
    if (this.go('completion', now)) this.count();
    return this;
  }
  /// Given up; what already counted is only cut short.
  cancel(why, now) { if (this.counted) return this.finish(now); if (this.go('cancel', now)) { this.why = why; this.tell('undone', why); } return this; }
  /// Somebody spoke, or wrote: the silence starts again.
  touch(now) { this.heard = now; }

  /// One moment of it. `me`: { x, z, push: whether the stick is pushed, away: whether it leads elsewhere }. Seconds, all of it.
  step(now, me) {
    const w = this.what, dt = Math.min(0.1, Math.max(0, now - this.last)), other = w.other?.();
    this.last = now;
    if (this.live) {
      this.loose ||= !me.push;                                    // the stick one was already pushing says nothing, unless it leads elsewhere
      this.pushed = me.push && (this.loose || me.away) ? this.pushed + dt : 0;
      if (w.other && !other) return this.cancel('gone', now);
      if (w.barred?.()) return this.cancel('barred', now);
      if (other && Math.hypot(other.x - me.x, other.z - me.z) > (w.reach ?? 3)) return this.cancel('far', now);
      if (w.still && this.pushed >= TIMES.push) return this.cancel('moved', now);
    }
    if (this.phase === 'start') {
      if (!w.ready || w.ready()) { this.go('active', now); this.heard = now; this.tell('begun'); } else if (this.age(now) > (w.start ?? TIMES.start)) { if (w.late === 'go') { this.go('active', now); this.heard = now; this.tell('begun'); } else this.cancel('late', now); }
    } else if (this.phase === 'active') {
      if (w.counts !== undefined && this.age(now) >= w.counts) this.count();
      if (w.active !== undefined) { if (this.age(now) >= w.active) this.finish(now); } else if (now - this.heard > (w.silence ?? TIMES.silence)) this.cancel('silence', now);
    } else if (this.phase === 'recovery') { if (this.age(now) >= (w.recovery ?? TIMES.recovery) && this.go('over', now)) this.tell('after'); } else if (this.phase !== 'over') this.go('recovery', now);
    return this;
  }
}

/// The one thing the player is in the middle of.
export class Engaged {
  constructor() { this.now = null; this.left = new Map(); }

  is(kind) { return !!this.now?.live && this.now.kind === kind; }
  /// Whether one stands still for it: the stick is read, not followed.
  get still() { return !!this.now?.live && !!this.now.what.still; }
  /// Whether this was given up a moment ago.
  shuns(key, now) { return (this.left.get(key) ?? -Infinity) > now; }

  /// Begins `what`; whatever was going on is given up first. Null when this very thing was given up a moment ago.
  begin(what, now) {
    if (what.key !== undefined && this.shuns(what.key, now)) return null;
    this.drop('other', now);
    return (this.now = new Engagement(what, now));
  }
  finish(kind, now) { if (this.is(kind)) this.now.finish(now); }
  drop(why, now, kind = this.now?.kind) { if (this.is(kind)) { this.now.cancel(why, now); this.shun(now); } }
  shun(now) { const { what } = this.now; if (what.key !== undefined) this.left.set(what.key, now + (what.again ?? TIMES.again)); }

  step(now, me) {
    const e = this.now;
    if (!e) return null;
    const lived = e.live;
    e.step(now, me);
    if (lived && e.phase === 'cancel' && this.now === e) this.shun(now);
    if (e.phase === 'over' && this.now === e) this.now = null;
    return e;
  }
  reset() { this.now = null; this.left.clear(); }
}

/// Being held by something (a fall, a table, a nap, a game) is no engagement: it has its own way out, a button. Should that
/// way out be missing for `long` seconds, `free` is called, and called again as long as nothing comes of it.
export class Watchdog {
  constructor(free, long = 25) { Object.assign(this, { free, long, t: 0, times: 0 }); }
  step(dt, held, way) { this.t = held && !way ? this.t + Math.min(dt, 0.1) : 0; if (this.t > this.long) { this.t = 0; this.times++; this.free(); return true; } return false; }
}
