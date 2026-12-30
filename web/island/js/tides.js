// How full the streets are at the hour it really is where the player sits: the school run and the offers of the morning, the
// heat of noon, the long jam before sunset, the dinners, and the few who are still out at three. Nobody is made or taken
// away: those the furthest off, whom nobody sees, come in by a street that leads here, and drive on through.

/// Wheels and feet at each hour of the day, beside what a street has on average.
export const WHEELS = [0.45, 0.35, 0.3, 0.3, 0.38, 0.6, 1.0, 1.45, 1.65, 1.4, 1.25, 1.3, 1.4, 1.3, 1.25, 1.4, 1.65, 1.95, 1.95, 1.75, 1.5, 1.25, 0.95, 0.65];
export const FEET = [0.75, 0.55, 0.4, 0.4, 0.55, 0.85, 1.15, 1.3, 1.4, 1.5, 1.5, 1.55, 1.65, 1.45, 1.45, 1.6, 1.8, 2.05, 2.15, 2.15, 2.0, 1.75, 1.4, 1.05];
/// How much of its length each kind of street fills (traffic.js, WIDTH), one vehicle every so many metres of it (`CLOSE`: of the
/// one the visitor is in), and the most at once.
const SHARE = [0, 0.3, 0.75, 1, 1, 1, 1, 1, 0, 0, 0], EVERY = 21, CLOSE = 12, REACH = 135, MOST = { full: 46, small: 26 };
const AHEAD = 118, BEHIND = 52, STEP = 12;                             // metres from the visitor one may come in, in front of them and behind; between two such places

/// { wheels, feet, late } at a time of the player's own clock; it goes over from one hour to the next. `late`: a quiet town has gone in.
export function tide(when = new Date()) {
  const h = when.getHours() + when.getMinutes() / 60, i = Math.floor(h) % 24, k = h - Math.floor(h), day = when.getDay(), off = day === 0 || day === 6;
  const at = list => list[i] + (list[(i + 1) % 24] - list[i]) * k, late = h >= 17 || h < 2;
  return { wheels: at(WHEELS) * (off && h > 5 && h < 10 ? 0.75 : 1) * (off && late ? 1.1 : 1), feet: at(FEET) * (off && late ? 1.15 : 1), late: h >= 20 || h < 5 };
}

const square = (x, z) => Math.floor(x / REACH) * 100000 + Math.floor(z / REACH);

export class Tides {
  /// `story`: cam; `clock()`: what time it is for the player.
  constructor(story, dice = Math.random, clock = () => new Date()) { Object.assign(this, { story, dice, clock, next: 0, read: 0, now: tide(clock()), goal: 0, about: 0 }); }

  /// Every place of the streets where one may come in, once for a town: by squares as wide as one looks, so that only those near the visitor are ever gone through.
  lay(T) {
    if (this.of === T) return this.squares; this.of = T; this.squares = new Map();
    for (const path of T.paths) if (SHARE[path.kind] && !path.lift && !path.away) for (let s = STEP / 2; s < path.length; s += STEP) {
      let i = 1; while (i < path.points.length - 1 && path.at[i] < s) i++;
      const a = path.points[i - 1], b = path.points[i], l = path.at[i] - path.at[i - 1] || 1, t = Math.min(1, (s - path.at[i - 1]) / l);
      const p = { path, s, x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, hx: (b[0] - a[0]) / l, hz: (b[1] - a[1]) / l }, key = square(p.x, p.z);
      const list = this.squares.get(key); if (list) list.push(p); else this.squares.set(key, [p]);
    }
    return this.squares;
  }
  /// The places of the nine squares round the visitor: all those within `REACH`, and few others.
  *round(T, x, z) { const all = this.lay(T); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) yield* all.get(square(x + a * REACH, z + b * REACH)) || []; }

  /// How much more a street brings when it leads past the visitor: `passing` holds how near each comes.
  lure(path) { const d = this.passing.get(path) ?? 1e9; return SHARE[path.kind] * (d < 16 ? 7 : d < 45 ? 2 : 1); }

  /// `T`: the traffic; (x, z): the visitor; `rate`: how busy the town is for one; `small`: a phone.
  step(dt, T, x, z, rate = 1, small = false) {
    if ((this.read -= dt) <= 0) { this.read = 20; this.now = tide(this.clock()); }
    if (!T?.paths || !T.move || (this.next -= dt) > 0) return; this.next = 0.45;
    // just come, by whatever way: nobody has seen the street yet, and it is as full as it should be at once
    const fresh = this.fresh = !this.from || this.of !== T || Math.hypot(x - this.from[0], z - this.from[1]) > 60; this.from = [x, z];
    const yaw = this.story.cam?.yaw || 0, sx = Math.sin(yaw), sz = -Math.cos(yaw), here = [], ways = []; let long = 0, main = 0; this.passing = new Map();
    for (const p of this.round(T, x, z)) {
      const rx = p.x - x, rz = p.z - z; if (Math.abs(rx) > REACH || Math.abs(rz) > REACH) continue;
      const d = Math.hypot(rx, rz); if (d > REACH) continue;
      here.push(p); p.d = d; if (d < (this.passing.get(p.path) ?? 1e9)) this.passing.set(p.path, d);
      if (d > (fresh ? 9 : (rx * sx + rz * sz) / d > 0.3 ? AHEAD : BEHIND)) ways.push(p);
    }
    for (const p of here) { const m = STEP * SHARE[p.path.kind]; long += m; if (this.passing.get(p.path) < 16) main += m; }
    const most = small ? MOST.small : MOST.full, much = this.now.wheels * rate, by = Math.min(most * 0.7, main / CLOSE * much); let along = 0;
    this.goal = Math.min(most, long / EVERY * much); this.about = 0; const spare = [];
    for (const i of T.items) {
      if (!i.cruise || i.px === undefined) continue; const d = Math.hypot(i.px - x, i.pz - z);
      if (d < REACH) { this.about++; if (this.passing.get(i.path) < 16) along++; } else if (d > 230 && !i.free && !i.spot && !i.gone && !i.call && !i.hurt && !(i.still > T.time)) spare.push(i);
    }
    let need = Math.min(fresh ? most : 4, Math.round(Math.max(this.goal - this.about, Math.min(by - along, most + 8 - this.about))));
    let sum = 0; const upTo = need > 0 && spare.length ? ways.map(w => (sum += this.lure(w.path))) : [];       // each place's share of the draw, on top of those before it
    for (let tries = fresh ? 160 : 10; need > 0 && tries > 0 && ways.length && spare.length; tries--) {
      const drawn = this.dice() * sum; let lo = 0, hi = ways.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (upTo[m] > drawn) hi = m; else lo = m + 1; } const p = ways[lo];
      const to = fresh ? (this.dice() < 0.5 ? 1 : -1) : (x - p.x) * p.hx + (z - p.z) * p.hz >= 0 ? 1 : -1, together = this.dice() < 0.35 ? 2 + Math.floor(this.dice() * 2) : 1;     // two or three who ride out together
      for (let n = 0; n < together && need > 0 && spare.length; n++) {
        const k = Math.floor(this.dice() * spare.length), item = spare[k]; if (!T.move(item, p.path, p.s - to * n * 7, to)) break;
        spare[k] = spare[spare.length - 1]; spare.pop(); need--; this.about++;
      }
    }
  }
}
