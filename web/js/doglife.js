// The dogs of Bali, for the Island Story: what they do with their day. Most of it is sleep, by the side of the street or
// in the yard they belong to. Between two naps they scratch, stretch, follow a smell along the verge, go and see another
// dog. They notice things: a scooter coming their way, a stranger on foot, somebody eating. Each has its own temper, from
// shy to jealous of its street, and remembers who has been kind. Nothing here hurts anyone: a dog that barks keeps its
// distance. How a posture looks is dogmotion.js.

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/// Metres a second: strolling, trotting, running.
export const PACE = { stroll: 0.85, trot: 2.1, run: 4.6 };
/// What a dog left to itself does next: how likely, for how long (seconds), in which posture.
const IDLE = [['sleep', 26, 45, 110], ['lie', 20, 18, 50], ['sit', 10, 7, 18], ['stand', 6, 2, 6], ['itch', 6, 2.5, 4.5], ['stroll', 24], ['roam', 8]];
const REST = new Set(['sleep', 'lie', 'sit', 'itch']);

export class Dogs {
  /// `story` answers as for Fauna, and may lend `kerb(x, z)`: metres to the edge of the nearest carriageway, positive on it.
  constructor(story, dice = Math.random) { this.story = story; this.dice = dice; }

  between(a, b) { return a + this.dice() * (b - a); }

  /// A dog begins its day somewhere in the middle of it.
  born(a, seed = this.dice()) {
    Object.assign(a, { seed, temper: (seed * 7.31) % 1, posture: 'stand', act: 'stand', going: 0, wag: 0, mouth: 0, eyes: null, calm: 0, barks: 0, friend: 0, sense: this.dice() * 0.3 });
    if (this.dice() < 0.75) this.rest(a, this.dice() < 0.6 ? 'sleep' : 'lie', this.between(6, 60));
    return a;
  }

  rest(a, act, time) { a.act = act; a.goal = null; a.wait = time; a.nap = act === 'sleep' ? (this.dice() < 0.6 ? 'curl' : 'side') : act; }

  /// Can it stand there? As a person can, or, where a person could not, at least on land and out of the houses.
  free(a, x, z) { const s = this.story; return s.open(x, z) || (!s.open(a.x, a.z) && s.land(x, z) && !s.w.solid(x, z) && Math.abs(s.w.ground(x, z) - s.w.ground(a.x, a.z)) < 0.5); }

  /// As far towards (x, z) as one gets in a straight line.
  way(a, x, z) {
    const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz), n = Math.ceil(d / 0.5); let got = null;
    for (let k = 1; k <= n; k++) { const p = [a.x + dx * k / n, a.z + dz * k / n]; if (!this.free(a, ...p)) break; got = p; }
    return got && Math.hypot(got[0] - a.x, got[1] - a.z) > 0.6 ? got : null;
  }

  /// Somewhere about home, and off the carriageway if it is to lie there.
  spot(a, reach, verge = true) {
    for (let tries = 0; tries < 9; tries++) {
      const q = this.dice() * TAU, d = this.between(1.5, reach), x = a.x + Math.cos(q) * d, z = a.z + Math.sin(q) * d;
      if (Math.hypot(x - a.home[0], z - a.home[1]) > a.r * 1.2 && Math.hypot(x - a.home[0], z - a.home[1]) > Math.hypot(a.x - a.home[0], a.z - a.home[1])) continue;
      const to = this.way(a, x, z);
      if (to && !(verge && this.road(...to) > -0.35)) return to;
    }
    return null;
  }

  road(x, z) { return this.story.kerb?.(x, z) ?? -4; }

  go(a, to, pace, act, then = null) { a.goal = to; a.pace = pace; a.act = act; a.wait = 0; a.then = then; }

  next(a) {
    if (a.then) { const [act, time] = a.then; a.then = null; return this.rest(a, act, time); }
    if (a.act === 'sleep') { a.act = 'stretch'; a.wait = 2.2; return; }                        // on waking, always
    let roll = this.dice() * IDLE.reduce((sum, [, w]) => sum + w, 0), pick = IDLE[0];
    for (const it of IDLE) { pick = it; roll -= it[1]; if (roll <= 0) break; }
    const [act, , least, most] = pick;
    if (act === 'stroll' || act === 'roam') { const to = this.spot(a, act === 'stroll' ? 7 : a.r, act === 'stroll'); if (to) this.go(a, to, act === 'stroll' ? PACE.stroll : PACE.trot, act); else { a.act = 'sniff'; a.wait = this.between(2, 5); } return; }
    if (REST.has(act) && act !== 'itch' && this.road(a.x, a.z) > -0.35) { const to = this.spot(a, 6); if (to) return this.go(a, to, PACE.stroll, 'stroll', [act, this.between(least, most)]); a.act = 'stand'; a.wait = 1.5; return; }       // nobody naps on the road
    this.rest(a, act, this.between(least, most));
  }

  bark(a, times, at) { if (a.barks) return; a.barks = times; a.barkIn = 0.15; a.at = at; }

  /// What it notices, a few times a second.
  notice(a, near, now) {
    const s = this.story, you = s.s, ride = s.drive?.riding?.m, asleep = a.act === 'sleep', quick = REST.has(a.act);
    const wheels = []; if (ride) wheels.push({ x: ride.x, z: ride.z, dx: Math.sin(ride.h), dz: -Math.cos(ride.h), v: Math.abs(ride.v), yours: true });
    for (const it of s.w.traffic?.close || []) if (it.px !== undefined && !it.free && it.speed > 1 && Math.abs(it.px - a.x) < 22 && Math.abs(it.pz - a.z) < 22) wheels.push({ x: it.px, z: it.pz, dx: it.hx, dz: it.hz, v: it.speed });
    for (const w of wheels) {
      const rx = a.x - w.x, rz = a.z - w.z, ahead = rx * w.dx + rz * w.dz, across = -rx * w.dz + rz * w.dx, d = Math.hypot(rx, rz);
      if (ahead > -0.5 && ahead < 3 + w.v * 1.4 && Math.abs(across) < 1.5) {                    // in its way: out of it, to the nearer side
        const side = across < 0 ? -1 : 1;
        for (const k of [side, -side]) { const to = this.way(a, a.x - w.dz * k * 2.6 + w.dx * 0.8, a.z + w.dx * k * 2.6 + w.dz * 0.8); if (to) { this.go(a, to, PACE.run * 0.75, 'dodge', ['stand', 1.5]); a.alarm = 1; return; } }
      }
      if (a.temper > 0.62 && w.v > 5 && d < 9 && !asleep && (a.crossUntil || 0) < now && !(w.yours && a.friend > 0.5)) {        // jealous of its street: it runs along, barks, and turns back
        a.crossUntil = now + this.between(25000, 60000); this.bark(a, 3 + Math.floor(this.dice() * 3), [w.x, w.z]);
        const off = across < 0 ? -1 : 1, to = this.way(a, a.x + w.dx * 7 - w.dz * off * 0.4, a.z + w.dz * 7 + w.dx * off * 0.4);
        if (to && this.road(...to) < 0.4) this.go(a, to, PACE.run, 'chase', ['stand', 2.5]);
        return;
      }
    }
    if (ride) return;
    if (near < 2.4 && s.running && s.moving && a.friend < 0.5) { const q = Math.atan2(a.x - you.x, a.z - you.z), to = this.way(a, a.x + Math.sin(q) * 4.5, a.z + Math.cos(q) * 4.5); if (to) { this.go(a, to, PACE.run * 0.8, 'flee', ['stand', 2]); a.alarm = 1; } return; }      // someone running straight at it
    if (near < 11 && s.city?.table?.now && !asleep && a.act !== 'beg' && !a.goal) { const q = Math.atan2(a.x - you.x, a.z - you.z), to = this.way(a, you.x + Math.sin(q) * 1.7, you.z + Math.cos(q) * 1.7); if (to || near < 2.3) { if (to) this.go(a, to, PACE.stroll, 'beg', ['beg', 9]); else { a.act = 'beg'; a.wait = 9; } } return; }      // somebody is eating
    if (near < 6.5 && (a.metAt || -1e9) < now - 50000 && !asleep) {
      a.metAt = now;
      if (a.friend > 0.3 || (a.temper > 0.25 && a.temper < 0.62)) { const q = Math.atan2(a.x - you.x, a.z - you.z), to = this.way(a, you.x + Math.sin(q) * 1.15, you.z + Math.cos(q) * 1.15); a.glad = now + 9000; if (to) this.go(a, to, a.friend > 0.3 ? PACE.trot : PACE.stroll, 'greet', ['meet', 4]); else { a.act = 'meet'; a.wait = 4; } }
      else if (a.temper >= 0.62) { if (quick) { a.act = 'stand'; a.goal = null; } a.wait = Math.max(a.wait, 4); this.bark(a, 2 + Math.floor(this.dice() * 3), [you.x, you.z]); }
      else if (s.moving && near < 3.2) { const q = Math.atan2(a.x - you.x, a.z - you.z), to = this.way(a, a.x + Math.sin(q) * 3.5, a.z + Math.cos(q) * 3.5); if (to) this.go(a, to, PACE.stroll * 1.4, 'shy', ['sit', 8]); }
      return;
    }
    if (a.friend > 0.5 && near > 3 && near < 14 && s.moving && (a.follow || 0) > now && !a.goal) { const q = Math.atan2(a.x - you.x, a.z - you.z), to = this.way(a, you.x + Math.sin(q) * 1.8, you.z + Math.cos(q) * 1.8); if (to) this.go(a, to, near > 6 ? PACE.trot * 1.3 : PACE.trot * 0.8, 'follow', ['stand', 1.5]); return; }      // it walks a little way with whoever petted it
    // another dog, not far, that is up as well
    if ((a.chatAt || 0) < now && !REST.has(a.act) && !a.goal) for (const b of this.pack || []) if (b !== a && !REST.has(b.act) && Math.hypot(b.x - a.x, b.z - a.z) < 12) {
      a.chatAt = b.chatAt = now + this.between(40000, 90000); const q = Math.atan2(a.x - b.x, a.z - b.z), to = this.way(a, b.x + Math.sin(q) * 1.02, b.z + Math.cos(q) * 1.02);
      if (!to) break;
      this.go(a, to, PACE.trot * 0.7, 'visit', ['nose', 5]); a.pal = b; b.pal = a; b.goal = null; b.act = 'nose'; b.wait = 9; b.then = null;
      break;
    }
  }

  /// One dog, one step of time. True while it needs frames.
  step(a, dt, near, now) {
    const s = this.story, you = s.s, face = (x, z, by = 3.5) => { a.heading += clamp(wrap(Math.atan2(x - a.x, -(z - a.z)) - a.heading), -by * dt, by * dt); };
    const eye = (x, z, high) => { const d = Math.hypot(x - a.x, z - a.z) || 1, side = -wrap(Math.atan2(x - a.x, -(z - a.z)) - a.heading); a.eyes = Math.abs(side) < 2 ? [clamp(side, -1.25, 1.25), clamp(-Math.atan2(high - 0.55, d) * 0.9, -0.7, 0.5)] : null; };
    const slow = v => { a.going += clamp(v - a.going, -7 * dt, 4.5 * dt); };
    a.mouth = Math.max(0, a.mouth - dt * 7); a.alarm = Math.max(0, (a.alarm || 0) - dt * 0.5); a.brisk = 0;
    if (a.barks > 0 && (a.barkIn -= dt) <= 0) { a.barks--; a.mouth = 1; a.barkIn = this.between(0.26, 0.5) + (this.dice() < 0.25 ? 0.5 : 0); if (near < 45) s.sound?.play?.('bark', 330 - 110 * ((a.seed * 5.7) % 1), 1 - near / 48); }
    if (a.held > 0) {                                                   // someone is petting it
      a.held -= dt; a.goal = null; slow(0); a.act = 'meet'; a.wait = 2.5; a.posture = a.temper < 0.5 ? 'sit' : 'stand'; a.wag = 1; a.friend = 1; a.follow = now + 40000; face(you.x, you.z); eye(you.x, you.z, 1.1); a.barks = 0;
      return true;
    }
    if (a.wait > 90) { a.goal = null; slow(0); a.posture = 'stand'; a.wait -= dt; return false; }                 // told to stay
    if (!a.placed && (s.kerb?.(a.x, a.z) ?? null) !== null) {              // the streets are known now: whoever began the day asleep on one did so beside it
      a.placed = true; if (this.road(a.x, a.z) > -0.35) { const to = this.spot(a, 8); if (to) [a.x, a.z] = to; else if (REST.has(a.act)) a.wait = 0; }
    }
    if ((a.sense -= dt) <= 0) { a.sense = 0.22; if (near < 60) this.notice(a, near, now); }

    if (a.goal) {
      const dx = a.goal[0] - a.x, dz = a.goal[1] - a.z, d = Math.hypot(dx, dz), off = Math.abs(wrap(Math.atan2(dx, -dz) - a.heading));
      face(a.goal[0], a.goal[1], a.pace > 3 ? 7 : 4.5);
      slow(Math.min(a.pace, 0.25 + d * 2.4) * (off > 1.2 ? 0.25 : off > 0.5 ? 0.6 : 1));
      a.posture = a.act === 'shy' ? 'shy' : a.act === 'stroll' && Math.sin(now / 1000 * 0.7 + a.seed * 20) > -0.2 ? 'sniff' : 'walk';
      a.wag = a.act === 'greet' || a.act === 'follow' ? 0.8 : 0; a.eyes = null;
      if (a.act === 'chase' && a.at) eye(...a.at, 0.9);
      const x = a.x + Math.sin(a.heading) * a.going * dt, z = a.z - Math.cos(a.heading) * a.going * dt;
      if (d < 0.3) { a.goal = null; }
      else if (!this.free(a, x, z) || (Math.hypot(x - you.x, z - you.z) < 0.62 && Math.hypot(x - you.x, z - you.z) < Math.hypot(a.x - you.x, a.z - you.z))) { a.going = 0; a.stuck = (a.stuck || 0) + dt; if (a.stuck > 0.6) { a.goal = null; a.stuck = 0; } }
      else { a.x = x; a.z = z; a.stuck = 0; }
      if (!a.goal && !a.then) { a.act = 'sniff'; a.wait = this.between(1.5, 5); }
      if (!a.goal) this.settle(a);
      return near < 45;
    }
    slow(0); if (a.going > 0.05) { const x = a.x + Math.sin(a.heading) * a.going * dt, z = a.z - Math.cos(a.heading) * a.going * dt; if (this.free(a, x, z)) { a.x = x; a.z = z; } else a.going = 0; }
    a.wait -= dt; a.wag = 0; a.eyes = null;
    if (a.act === 'sleep') a.posture = a.nap; else if (a.act === 'lie') a.posture = a.wait > 12 && Math.sin(now / 9000 + a.seed * 9) > 0.1 ? 'rest' : 'lie'; else if (a.act === 'stretch') a.posture = 'bow'; else a.posture = { sit: 'sit', beg: 'sit', itch: 'itch', sniff: 'sniff' }[a.act] || 'stand';
    if (a.barks > 0) { if (a.posture === 'sit' || a.posture === 'stand') a.posture = 'bark'; a.brisk = 9; if (a.at) { face(...a.at, 5); eye(...a.at, 1.2); } }
    else if (a.act === 'meet' || a.act === 'beg') { face(you.x, you.z); eye(you.x, you.z, 1.45); a.wag = a.act === 'beg' ? 0.35 : 0.9; if (a.act === 'meet' && a.friend < 0.3 && a.wait > 2) a.posture = 'sniff'; }
    else if (a.act === 'nose' && a.pal) { face(a.pal.x, a.pal.z); eye(a.pal.x, a.pal.z, 0.5); a.wag = 0.7; if (a.wait < 1.6 && a.seed > a.pal.seed) a.posture = 'bow'; }
    else if (a.act !== 'sleep' && a.posture !== 'sniff' && a.posture !== 'itch') {
      if (near < 9) { eye(you.x, you.z, 1.5); if ((a.glad || 0) > now) a.wag = 0.6; } else { const q = Math.sin(now / 2600 + a.seed * 31) * 1.3; a.eyes = [Math.abs(q) > 0.5 ? clamp(q, -0.9, 0.9) : 0, 0.04]; }
    }
    if (a.act === 'nose' && a.wait <= 0 && a.pal) this.play(a);
    if (a.wait <= 0 && !a.goal) this.next(a);
    return near < 45 && (a.act !== 'sleep' || near < 14);
  }

  /// Arrived.
  settle(a) { if (!a.then) return; const [act, time] = a.then; a.then = null; if (REST.has(act) && act !== 'itch' && this.road(a.x, a.z) > -0.35) { a.act = 'stand'; a.wait = 1.5; } else if (REST.has(act)) this.rest(a, act, time); else { a.act = act; a.wait = time; } }

  /// Two dogs that have made each other's acquaintance: one runs, the other after it, or each goes its way.
  play(a) {
    const b = a.pal; a.pal = null; if (!b || b.pal !== a) return; b.pal = null;
    if ((a.seed + b.seed) % 0.4 < 0.2) return;
    const to = this.spot(a, 9, false); if (!to) return;
    this.go(a, to, PACE.run * 0.85, 'play'); const after = this.way(b, to[0] + 1.1, to[1] + 0.6); if (after) this.go(b, after, PACE.run * 0.8, 'play');
  }
}
