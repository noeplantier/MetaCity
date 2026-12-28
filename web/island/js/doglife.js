// The dogs of Bali, for the Island Story: what they do with their day. Most of it is sleep, by the side of the street or
// in the yard they belong to. Between two naps they scratch, stretch, follow a smell along the verge, go and see another
// dog. They notice things: a scooter coming their way, a stranger on foot, somebody eating. Each has its own temper, from
// shy to jealous of its street, and remembers who has been kind. Nothing here hurts anyone: a dog that barks keeps its
// distance. What each feels (instinct.js) comes from what happens to it and around it, and shows in all it does: it is afraid
// of a crash and shakes the fright off, sees a friend off and sits there watching, comes to somebody who has fallen. How a
// posture looks is dogmotion.js.

import { HEARD, Mood } from './instinct.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/// Metres a second: strolling, trotting, running.
export const PACE = { stroll: 0.85, trot: 2.1, run: 4.6 };
/// What a dog left to itself does next: how likely, for how long (seconds), in which posture.
const IDLE = [['sleep', 26, 45, 110], ['lie', 20, 18, 50], ['sit', 10, 7, 18], ['stand', 6, 2, 6], ['itch', 6, 2.5, 4.5], ['stroll', 24], ['roam', 8]];
const REST = new Set(['sleep', 'lie', 'sit', 'itch']);
/// The posture of what it does standing where it is; for the rest it stands.
const POSE = { sit: 'sit', beg: 'sit', itch: 'itch', sniff: 'sniff', cower: 'cower', shake: 'shake', belly: 'belly', miss: 'sit', howl: 'howl', romp: 'bow' };
const SHAKE = 1.05, SHY = 0.3, BOLD = 0.62, AWAY = 45000;        // seconds of shaking itself; tempers; how long somebody is gone before they are missed (ms)

export class Dogs {
  /// `story` answers as for Fauna, and may lend `kerb(x, z)`: metres to the edge of the nearest carriageway, positive on it.
  constructor(story, dice = Math.random) { this.story = story; this.dice = dice; }

  between(a, b) { return a + this.dice() * (b - a); }

  /// A dog begins its day somewhere in the middle of it.
  born(a, seed = this.dice()) {
    Object.assign(a, { seed, temper: (seed * 7.31) % 1, posture: 'stand', act: 'stand', going: 0, wag: 0, mouth: 0, eyes: null, calm: 0, barks: 0, friend: 0, tilt: 0, yawn: 0, mood: new Mood('dog'), sense: this.dice() * 0.3 });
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
    if (a.act === 'sleep') { a.act = 'stretch'; a.wait = 2.2; return; }                        // on waking, always; and then it yawns
    if (a.act === 'stretch') a.yawn = 1.5;
    if (a.scared) { a.scared = false; a.act = 'shake'; a.wait = SHAKE; return; }                  // the fright is over: off with it
    const you = this.story.s, d = Math.hypot(a.x - you.x, a.z - you.z); if (a.friend > 0.5 && (a.follow || 0) > (this.story.now || 0) && d < 9) { a.act = 'meet'; a.wait = this.between(3, 5); return; }      // with you, for as long as it lasts
    if (a.mood.sad > 0.35 && this.road(a.x, a.z) < -0.35) return this.rest(a, 'lie', this.between(12, 26));
    let roll = this.dice() * IDLE.reduce((sum, [, w]) => sum + w, 0), pick = IDLE[0];
    for (const it of IDLE) { pick = it; roll -= it[1]; if (roll <= 0) break; }
    const [act, , least, most] = pick;
    if (act === 'stroll' || act === 'roam') { const to = this.spot(a, act === 'stroll' ? 7 : a.r, act === 'stroll'); if (to) this.go(a, to, act === 'stroll' ? PACE.stroll : PACE.trot, act); else { a.act = 'sniff'; a.wait = this.between(2, 5); } return; }
    if (REST.has(act) && act !== 'itch' && this.road(a.x, a.z) > -0.35) { const to = this.spot(a, 6); if (to) return this.go(a, to, PACE.stroll, 'stroll', [act, this.between(least, most)]); a.act = 'stand'; a.wait = 1.5; return; }       // nobody naps on the road
    this.rest(a, act, this.between(least, most));
  }

  /// It barks; those who hear it look up, and one jealous of its own street answers.
  bark(a, times, at) {
    if (a.barks) return; a.barks = times; a.barkIn = 0.15; a.at = at; a.mood.feel('anger', 0.55); const now = this.story.now || 0;
    for (const b of this.pack || []) if (b !== a && b.act !== 'sleep' && !b.barks && (b.choir || 0) <= now && Math.hypot(b.x - a.x, b.z - a.z) < 16) { b.choir = now + 25000; b.mood.feel('keen', 0.7); if (b.temper > BOLD && this.dice() < 0.5) { b.barks = 2; b.barkIn = this.between(0.5, 1.1); b.at = [a.x, a.z]; } }
  }
  /// Something it says without barking: whine, growl, yip, howl.
  voice(a, what, near, every = 2600) { const now = this.story.now || 0; if (now < (a.spoke || 0)) return; a.spoke = now + this.between(every, every * 2); if (what !== 'growl') a.mouth = Math.max(a.mouth, 0.35); if (near < 26) this.story.sound?.play?.(what, 1.25 - 0.5 * ((a.seed * 5.7) % 1), 1 - near / 28); }

  /// Away from (x, z), as far as it gets.
  away(a, x, z, far, pace, act, after) {
    const q = Math.atan2(a.x - x, a.z - z), from = Math.hypot(a.x - x, a.z - z);
    for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 1.9]) { const to = this.way(a, a.x + Math.sin(q + turn) * far, a.z + Math.cos(q + turn) * far); if (to && Math.hypot(to[0] - x, to[1] - z) > from + 0.4) { this.go(a, to, pace, act, after); return true; } }
    return false;
  }
  /// Up to somebody at (x, z), to `gap` metres of them.
  to(a, x, z, gap, pace, act, after) {
    const q = Math.atan2(a.x - x, a.z - z), d = Math.hypot(a.x - x, a.z - z), at = d > gap + 0.25 && this.way(a, x + Math.sin(q) * gap, z + Math.cos(q) * gap);
    if (at) this.go(a, at, pace, act, after); else { a.goal = null; [a.act, a.wait] = after; } return !!at;
  }

  /// Something happens at (x, z), `d` metres away (instinct.js): the shy run and make themselves small, those jealous of
  /// their street stand up to it and bark, the others prick up their ears.
  hear(a, kind, x, z, d) {
    const h = HEARD[kind]; if (!h || d > h.r || a.held > 0 || a.wait > 90) return; const near = 1 - 0.6 * d / h.r, m = a.mood;
    if (a.act === 'sleep' && d > h.r * 0.55) return;
    m.feel('keen', h.keen * near); a.at = [x, z]; if (a.act === 'cower' || a.act === 'flee') { a.wait = Math.max(a.wait, 3); return; }
    if (kind === 'siren' && a.act === 'howl') { a.wait = Math.max(a.wait, 3); return; }
    if (kind === 'drums' || kind === 'siren' && a.temper >= SHY && d < 45 && a.seed < 0.5) { a.goal = null; a.act = a.seed < 0.6 ? 'howl' : 'heed'; a.wait = this.between(5, 9); return; }              // the kulkul: some of them sing along
    if (a.temper < SHY || h.fear * near > 0.85) { m.feel('fear', h.fear * near); if (m.fear > 0.3) { const you = this.story.s, d = Math.hypot(a.x - you.x, a.z - you.z); a.scared = true; if (a.friend > 0.5 && d < 14 && !this.story.running) { this.to(a, you.x, you.z, 0.75, PACE.run * 0.8, 'flee', ['cower', this.between(5, 8)]); return; }      // to somebody it trusts
      if (!this.away(a, x, z, 5.5, PACE.run * 0.8, 'flee', ['cower', this.between(4, 7)])) { a.goal = null; a.act = 'cower'; a.wait = 5; } return; } }
    a.goal = null; a.act = 'heed'; a.wait = Math.max(a.wait > 9 ? 0 : a.wait, 3);
    if (a.temper > BOLD && h.anger * near > 0.3) { m.feel('anger', h.anger * near); this.bark(a, 2 + Math.floor(this.dice() * 3), [x, z]); }
  }

  /// Somebody waves: a friend comes at once, a curious one tilts its head and thinks about it.
  beckon(a, near) {
    const you = this.story.s; if (a.act === 'sleep' || a.held > 0 || a.wait > 90 || a.mood.fear > 0.3) return; a.mood.feel('keen', 1); a.at = [you.x, you.z];
    if (a.friend > 0.3 || a.temper >= SHY && a.temper < BOLD && near < 7) { a.mood.feel('joy', a.friend > 0.3 ? 0.9 : 0.4); a.call = 1; } else if (a.temper >= BOLD && near < 6) this.bark(a, 1, a.at);
    if (!a.goal) { a.act = 'heed'; a.wait = a.call ? 0.9 : 4; }
  }

  /// What it notices, a few times a second.
  notice(a, near, now) {
    const s = this.story, you = s.s, ride = s.drive?.riding?.m, asleep = a.act === 'sleep', quick = REST.has(a.act);
    const wheels = []; if (ride) wheels.push({ x: ride.x, z: ride.z, dx: Math.sin(ride.h), dz: -Math.cos(ride.h), v: Math.abs(ride.v), yours: true });
    for (const it of s.w.traffic?.close || []) if (it.px !== undefined && !it.free && it.speed > 1 && Math.abs(it.px - a.x) < 22 && Math.abs(it.pz - a.z) < 22) wheels.push({ x: it.px, z: it.pz, dx: it.hx, dz: it.hz, v: it.speed });
    for (const w of wheels) {
      const rx = a.x - w.x, rz = a.z - w.z, ahead = rx * w.dx + rz * w.dz, across = -rx * w.dz + rz * w.dx, d = Math.hypot(rx, rz);
      if (ahead > -0.5 && ahead < 3 + w.v * 1.4 && Math.abs(across) < 1.5) {                    // in its way: out of it, to the nearer side
        const side = across < 0 ? -1 : 1;
        for (const k of [side, -side]) { const to = this.way(a, a.x - w.dz * k * 2.6 + w.dx * 0.8, a.z + w.dx * k * 2.6 + w.dz * 0.8); if (to) { this.go(a, to, PACE.run * 0.75, 'dodge', ['stand', 1.5]); a.alarm = 1; a.scared = true; a.mood.feel('fear', 0.75); return; } }
      }
      if (a.temper > 0.62 && w.v > 5 && d < 9 && !asleep && (a.crossUntil || 0) < now && !(w.yours && a.friend > 0.5)) {        // jealous of its street: it runs along, barks, and turns back
        a.crossUntil = now + this.between(25000, 60000); this.bark(a, 3 + Math.floor(this.dice() * 3), [w.x, w.z]);
        const off = across < 0 ? -1 : 1, to = this.way(a, a.x + w.dx * 7 - w.dz * off * 0.4, a.z + w.dz * 7 + w.dx * off * 0.4);
        if (to && this.road(...to) < 0.4) { a.mood.feel('anger', 1); this.go(a, to, PACE.run, 'chase', ['heed', 2.5]); }
        return;
      }
    }
    if (ride) { if (a.followed) this.left(a, near); return; }
    // somebody on the ground: it comes, and does not know what to do
    const down = !!(s.accident?.held || s.drunk?.held);
    if (down && near < (a.friend > 0.3 ? 16 : 8) && (a.friend > 0.3 || a.temper >= SHY && a.temper < BOLD) && !asleep && a.act !== 'worry') { a.mood.feel('sad', 0.6).feel('keen', 0.8); a.goal = null; this.to(a, you.x, you.z, 0.85, PACE.trot * 1.3, 'worry', ['worry', 9]); return; }
    if (a.act === 'worry') { if (!down) { a.mood.ease('sad').feel('joy', 0.85); this.voice(a, 'yip', near); a.goal = null; a.act = 'meet'; a.wait = 5; } return; }
    if (a.call && near < 11 && !a.goal) { a.call = 0; this.to(a, you.x, you.z, 1.1, a.friend > 0.3 ? PACE.trot * 1.3 : PACE.stroll, 'greet', ['meet', 6]); return; }
    // a friend who was gone, and here they are
    const missed = a.friend > 0.5 && now - (a.seenAt ?? now) > AWAY; if (near < 22) { if (missed && near < 13) { a.seenAt = now; a.metAt = now; a.follow = now + 40000; a.mood.ease('sad').feel('joy', 1); this.voice(a, 'yip', near, 900); this.to(a, you.x, you.z, 1.0, PACE.run, 'greet', ['romp', 1.4]); return; } if (!missed) a.seenAt = now; }
    if (a.followed && (a.follow || 0) < now) { this.left(a, near); return; }
    // too near one that does not know you and holds this to be its street: it says so, lower and lower, and means only that
    if (near < 2.3 && a.temper > BOLD && a.friend < 0.3 && !asleep && (a.warned || 0) < now) { a.warned = now + 16000; a.mood.feel('anger', 1); a.goal = null; a.act = 'warn'; a.wait = 3.2; a.at = [you.x, you.z]; this.voice(a, 'growl', near, 1200); return; }
    if (near < 2.4 && s.running && s.moving && a.friend < 0.5) { const q = Math.atan2(a.x - you.x, a.z - you.z), to = this.way(a, a.x + Math.sin(q) * 4.5, a.z + Math.cos(q) * 4.5); if (to) { this.go(a, to, PACE.run * 0.8, 'flee', ['stand', 2]); a.alarm = 1; a.scared = true; a.mood.feel('fear', a.temper < BOLD ? 0.7 : 0.4); } return; }      // someone running straight at it
    if (near < 11 && s.city?.table?.now && !asleep && a.act !== 'beg' && !a.goal) { const q = Math.atan2(a.x - you.x, a.z - you.z), to = this.way(a, you.x + Math.sin(q) * 1.7, you.z + Math.cos(q) * 1.7); if (to || near < 2.3) { if (to) this.go(a, to, PACE.stroll, 'beg', ['beg', 9]); else { a.act = 'beg'; a.wait = 9; } } return; }      // somebody is eating
    if (near < 6.5 && (a.metAt || -1e9) < now - 50000 && !asleep) {
      a.metAt = now;
      if (a.friend > 0.3 || (a.temper > 0.25 && a.temper < 0.62)) { const q = Math.atan2(a.x - you.x, a.z - you.z), to = this.way(a, you.x + Math.sin(q) * 1.15, you.z + Math.cos(q) * 1.15); a.glad = now + 9000; if (to) this.go(a, to, a.friend > 0.3 ? PACE.trot : PACE.stroll, 'greet', ['meet', 4]); else { a.act = 'meet'; a.wait = 4; } }
      else if (a.temper >= 0.62) { if (quick) { a.act = 'stand'; a.goal = null; } a.wait = Math.max(a.wait, 4); this.bark(a, 2 + Math.floor(this.dice() * 3), [you.x, you.z]); }
      else if (s.moving && near < 3.2) { const q = Math.atan2(a.x - you.x, a.z - you.z), to = this.way(a, a.x + Math.sin(q) * 3.5, a.z + Math.cos(q) * 3.5); if (to) this.go(a, to, PACE.stroll * 1.4, 'shy', ['sit', 8]); }
      return;
    }
    if (a.friend > 0.5 && near > 3 && near < 14 && s.moving && (a.follow || 0) > now && !a.goal) { const q = Math.atan2(a.x - you.x, a.z - you.z), to = this.way(a, you.x + Math.sin(q) * 1.8, you.z + Math.cos(q) * 1.8); if (to) this.go(a, to, s.running && near > 4 ? PACE.run : near > 6 ? PACE.trot * 1.3 : PACE.trot * 0.8, 'follow', this.dice() < 0.3 ? ['romp', 1.3] : ['stand', 1.5]); a.followed = true; a.mood.feel('joy', s.running ? 0.95 : 0.6); return; }      // it walks a little way with whoever petted it
    // another dog, not far, that is up as well
    if ((a.chatAt || 0) < now && !REST.has(a.act) && !a.goal) for (const b of this.pack || []) if (b !== a && !REST.has(b.act) && Math.hypot(b.x - a.x, b.z - a.z) < 12) {
      a.chatAt = b.chatAt = now + this.between(40000, 90000); const q = Math.atan2(a.x - b.x, a.z - b.z), to = this.way(a, b.x + Math.sin(q) * 1.02, b.z + Math.cos(q) * 1.02);
      if (!to) break;
      this.go(a, to, PACE.trot * 0.7, 'visit', ['nose', 5]); a.pal = b; b.pal = a; b.goal = null; b.act = 'nose'; b.wait = 9; b.then = null;
      break;
    }
  }

  /// Whoever it walked with goes on without it: it sits down and watches them go.
  left(a, near) { a.followed = false; a.follow = 0; if (near > 60) return; a.goal = null; a.mood.ease('joy', 0.8).feel('sad', 0.95); a.act = 'miss'; a.wait = this.between(8, 13); }

  /// One dog, one step of time. True while it needs frames.
  step(a, dt, near, now) { a.mood.step(dt); const busy = this.live(a, dt, near, now); this.express(a, dt, now); return busy; }

  /// What it feels, in how it holds itself.
  express(a, dt, now) {
    const m = a.moods = a.mood.shown; a.yawn = Math.max(0, a.yawn - dt); m.yawn = Math.sin(Math.min(1, a.yawn / 1.5) * Math.PI) ** 0.6;
    if (a.act === 'sleep' || a.act === 'shake') { a.moods = a.act === 'sleep' ? null : { joy: m.joy * 0.3 }; a.tilt = 0; a.wag *= a.act === 'sleep' ? 0 : 0.3; return; }
    a.wag = clamp(Math.max(a.wag, m.joy * 1.05) * (1 - m.fear) * (1 - 0.8 * m.sad) * (1 - 0.7 * m.anger), 0, 1);
    // it does not understand, and would like to: the head goes to one side, then to the other
    const puzzled = m.keen > 0.3 && !a.goal && !(a.held > 0) && a.barks <= 0 && m.anger < 0.3 && a.eyes && !['nose', 'howl', 'romp', 'sniff', 'cower'].includes(a.act), side = Math.sin(now / 1500 + a.seed * 40);
    a.tilt = puzzled && Math.abs(side) > 0.25 ? 0.36 * Math.sign(side) : 0;
  }

  live(a, dt, near, now) {
    const s = this.story, you = s.s, face = (x, z, by = 3.5) => { a.heading += clamp(wrap(Math.atan2(x - a.x, -(z - a.z)) - a.heading), -by * dt, by * dt); };
    const eye = (x, z, high) => { const d = Math.hypot(x - a.x, z - a.z) || 1, side = -wrap(Math.atan2(x - a.x, -(z - a.z)) - a.heading); a.eyes = Math.abs(side) < 2 ? [clamp(side, -1.25, 1.25), clamp(-Math.atan2(high - 0.55, d) * 0.9, -0.7, 0.5)] : null; };
    const slow = v => { a.going += clamp(v - a.going, -7 * dt, 4.5 * dt); };
    a.mouth = Math.max(0, a.mouth - dt * 7); a.alarm = Math.max(0, (a.alarm || 0) - dt * 0.5); a.brisk = 0;
    if (a.barks > 0 && (a.barkIn -= dt) <= 0) { a.barks--; a.mouth = 1; a.barkIn = this.between(0.26, 0.5) + (this.dice() < 0.25 ? 0.5 : 0); if (near < 45) s.sound?.play?.('bark', 330 - 110 * ((a.seed * 5.7) % 1), 1 - near / 48); }
    if (a.held > 0) {                                                   // someone is petting it
      a.held -= dt; a.goal = null; slow(0); a.act = 'meet'; a.wait = 2.5; a.stroked = (a.stroked || 0) + dt; a.friend = 1; a.seenAt = now; a.follow = now + 40000; a.followed = true; a.barks = 0; a.at = null; a.mood.ease('anger').ease('fear', Math.min(1, dt)).feel('joy', 0.9).feel('tender', Math.min(1, a.stroked / 4));
      // the shy one sits and lowers its ears; one that trusts you rolls over; a proud one stands, and leans on the hand
      const over = a.stroked > 5.5 && a.temper > 0.2 && a.temper < 0.72; a.posture = over ? 'belly' : a.temper < 0.5 ? 'sit' : 'stand'; a.wag = over ? 0.6 : 1; if (!over) face(you.x, you.z); eye(you.x, you.z, 1.1); if (a.stroked > 2 && this.dice() < dt * 0.25) this.voice(a, 'pant', near);
      return true;
    }
    if (a.stroked) { a.stroked = 0; a.act = 'shake'; a.wait = SHAKE; a.goal = null; }                  // and shakes itself, once the hand is gone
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
      a.wag = a.act === 'greet' || a.act === 'follow' || a.act === 'play' ? 0.8 : 0; a.eyes = null;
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
    if (a.act === 'sleep') a.posture = a.nap; else if (a.act === 'lie') a.posture = a.wait > 12 && Math.sin(now / 9000 + a.seed * 9) > 0.1 ? 'rest' : 'lie'; else if (a.act === 'stretch') a.posture = 'bow'; else a.posture = POSE[a.act] || 'stand';
    if (a.act === 'lie' && a.mood.sad > 0.3) a.posture = 'rest'; if (a.act === 'worry') a.posture = Math.sin(now / 900 + a.seed * 9) > 0.2 ? 'sit' : 'sniff'; if (a.act === 'shake') a.brisk = 12; if (a.act === 'cower') a.brisk = 8;
    if (a.barks > 0) { if (a.posture === 'sit' || a.posture === 'stand') a.posture = 'bark'; a.brisk = 9; if (a.at) { face(...a.at, 5); eye(...a.at, 1.2); } }
    else if (a.act === 'meet' || a.act === 'beg') { face(you.x, you.z); eye(you.x, you.z, 1.45); a.mood.feel(a.act === 'beg' ? 'keen' : 'joy', a.act === 'beg' ? 0.9 : a.friend > 0.3 ? 0.8 : 0.35); if (a.act === 'beg') this.voice(a, 'whine', near, 4200); a.wag = a.act === 'beg' ? 0.35 : a.friend > 0.3 ? 1 : 0.6; if (a.act === 'meet' && a.friend < 0.3 && a.wait > 2) a.posture = 'sniff'; }
    else if (a.act === 'nose' && a.pal) {                                 // which of the two is at home here, one sees at once
      const b = a.pal, gap = a.temper - b.temper; face(b.x, b.z); eye(b.x, b.z, 0.5);
      if (gap < -0.28) { a.mood.feel('fear', 0.35); a.posture = 'shy'; a.wag = 0.5; } else if (gap > 0.28 || a.temper > BOLD && b.temper > BOLD) { a.mood.feel('anger', 0.45); a.wag = 0.15; } else { a.mood.feel('joy', 0.6); a.wag = 0.8; if (a.wait < 1.6 && a.seed > b.seed) a.posture = 'bow'; }
    }
    else if (a.act === 'heed' || a.act === 'warn' || a.act === 'cower' || a.act === 'howl') {
      if (a.act === 'warn') a.at = [you.x, you.z]; if (a.at && a.act !== 'howl') { if (a.act !== 'cower') face(...a.at, 4); eye(...a.at, a.act === 'cower' ? 1.5 : 1.1); }
      if (a.act === 'howl') { a.eyes = null; this.voice(a, 'howl', near, 2100); if (a.spoke > now + 900) a.mouth = Math.max(a.mouth, 0.5); }
      if (a.act === 'warn') { this.voice(a, 'growl', near, 1100); a.wag = 0; if (near < 1.15 && a.wait < 2.6) { this.bark(a, 2, a.at); this.away(a, you.x, you.z, 2.2, PACE.trot, 'dodge', ['heed', 3]); } }
    }
    else if (a.act === 'worry') { face(you.x, you.z); eye(you.x, you.z, 0.35); a.wag = 0.12; this.voice(a, 'whine', near, 1500); }
    else if (a.act === 'miss') { face(you.x, you.z, 2.5); eye(you.x, you.z, 1.4); a.wag = 0; this.voice(a, 'whine', near, 3200); }
    else if (a.act !== 'sleep' && a.posture !== 'sniff' && a.posture !== 'itch') {
      if (near < 9) { eye(you.x, you.z, 1.5); if ((a.glad || 0) > now) a.wag = 0.6; } else { const q = Math.sin(now / 2600 + a.seed * 31) * 1.3; a.eyes = [Math.abs(q) > 0.5 ? clamp(q, -0.9, 0.9) : 0, 0.04]; }
    }
    if (a.act === 'nose' && a.wait <= 0 && a.pal) this.play(a);
    if (a.act === 'romp') { a.mood.feel('joy', 1); a.wag = 1; a.eyes = null; if (a.wait <= 0) { this.voice(a, 'yip', near, 900); const to = this.spot(a, 6, false); if (to) this.go(a, to, PACE.run * 0.9, 'play', ['stand', 1.2]); } }
    if (a.wait <= 0 && !a.goal) this.next(a);
    return near < 45 && (a.act !== 'sleep' || near < 14);
  }

  /// Arrived.
  settle(a) { if (!a.then) return; const [act, time] = a.then; a.then = null; if (REST.has(act) && act !== 'itch' && this.road(a.x, a.z) > -0.35) { a.act = 'stand'; a.wait = 1.5; } else if (REST.has(act)) this.rest(a, act, time); else { a.act = act; a.wait = time; } }

  /// Two dogs that have made each other's acquaintance: one runs, the other after it, or each goes its way.
  play(a) {
    const b = a.pal; a.pal = null; if (!b || b.pal !== a) return; b.pal = null;
    const [top, low] = a.temper > b.temper ? [a, b] : [b, a];
    if (a.temper > BOLD && b.temper > BOLD) { this.bark(top, 3, [low.x, low.z]); low.mood.feel('fear', 0.5); low.scared = true; this.away(low, top.x, top.z, 5, PACE.trot * 1.3, 'flee', ['heed', 3]); return; }              // two that both own the street
    if ((a.seed + b.seed) % 0.4 < 0.2) return;
    const to = this.spot(a, 9, false); if (!to) return;
    this.go(a, to, PACE.run * 0.85, 'play'); const after = this.way(b, to[0] + 1.1, to[1] + 0.6); if (after) this.go(b, after, PACE.run * 0.8, 'play');
  }
}
