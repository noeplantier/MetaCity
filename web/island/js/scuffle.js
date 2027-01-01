// Island Story: a quarrel that comes to blows, and what follows. One may shove or strike nearly anyone; what they make of it
// depends on who they are and on what was done: most are taken aback, tell one off, back away or call for help, a few give
// as good as they get. A fight has blows one sees coming, a guard, a fall, and an end: nobody is hurt for good, there is no
// blood, and whoever has had enough is left alone. Only this calls the pecalang (kulkul.js), who then really come and part
// people. Elders, those at prayer, those met under their real first name and holy places are left out of it.
import { BLOWS } from './moves.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), bend = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (from, to, most) => from + clamp(bend(to - from), -most, most);
export const REACH = 1.45;                               // metres an arm goes, with a step
const CLOSE = 1.08, LEFT = 7;                            // how near two who fight stand; how far one is let go
const DOWN = 3.6, RISE = 1.1;                            // seconds on the ground, and to get up
const WINDS = 0.36;                                      // seconds before a blow of theirs, when one sees it coming
const pick = (list, dice) => list[Math.floor(dice() * list.length)];

const SAYS = {
  shoved: ['Hey! What’s wrong with you?', 'Easy! What’s got into you?', 'Did you just push me?', 'Aduh! Watch where you put your hands.'],
  again: ['Stop that right now.', 'Once more and this will end badly.', 'I’m warning you. Leave me alone.'],
  struck: ['Ow! Are you out of your mind?', 'Aduh! Help!', 'Tolong! Somebody!'],
  fight: ['You asked for it.', 'Fine. Come on, then.', 'All right. Let’s settle this.'],
  enough: ['Stop… That’s enough. We’re done.', 'That’s enough. You won, happy?', 'Please, enough.'],
  won: ['Stay down. It’s over.', 'There. Go home.', 'I didn’t want this. Calm down.'],
  helped: ['Thank you… It should never have come to this.', 'All right. No hard feelings, then.', 'You hit, then you help. You’ll have to choose.'],
  left: ['That’s right, get away!', 'And don’t come back!', 'There. Better like this.'],
  peace: ['Well… All right. Let’s forget it.', 'Tidak apa-apa. But don’t do it again.', 'Go on. I’ll be fine.'],
  round: ['Stop! Stop it!', 'Hey, that’s enough, you two!', 'Panggil pecalang! Call the pecalang!', 'Tenang, tenang!'],
  guards: ['Cukup! That’s enough. Each to your own side.', 'Calm down. Nobody fights here.'],
};

/// How ready someone is to give it back, 0 to 1: their temper, and something of their own.
export const nerve = (soul, own) => clamp(0.55 * own + 0.45 * (1 - (soul?.temper?.calm ?? 0.6)) + 0.12, 0, 1);
/// Whether one may lay a hand on them at all.
export const spared = (who, what = {}) => !!(who.soul?.real || who.soul?.young || /elder|former|priest|mangku|healer|midwife/i.test(who.soul?.job || '') || what.old || what.prays);

/// What somebody does after a shove or a blow. `anger`: what they have had so far (a shove 1, a blow 2).
export function answer({ nerve: n, anger, struck }) {
  if (anger >= 2 && n > (struck ? 0.52 : 0.62)) return 'fight';
  if (struck || anger >= 3) return 'flee';
  return anger >= 2 ? 'warn' : 'scold';
}

export class Scuffle {
  /// `story`: what is asked of the game; `dice`: 0 to 1.
  constructor(story, dice = Math.random) { this.story = story; this.dice = dice; this.now = null; this.mine = null; this.shield = false; this.guards = null; this.said = -9; this.sore = new Map(); }

  /// Whether one is at it: then the button strikes.
  get on() { return this.now?.mode === 'fight'; }
  /// The other is on the ground, and one is beside them.
  get fallen() { const n = this.now; return n?.mode === 'lies' && n.t > 0.9 && n.t < DOWN && Math.hypot(n.p.x - this.story.s.x, n.p.z - this.story.s.z) < 2.4; }
  get busy() { return !!this.now || !!this.guards; }

  /// With whom: a Partner (counterpart.js).
  meet(partner) {
    if (this.now?.p === partner) return this.now;
    this.now?.p.free();
    return this.now = { p: partner, mode: 'stand', since: 0, t: 0, anger: this.grudge(partner.id), wind: 6, nerve: nerve(partner.soul, partner.own), next: 0.3, blow: null, lies: null };
  }

  /// What they still hold against one: it fades in two minutes.
  grudge(id) { const g = this.sore.get(id); return g ? Math.max(0, g[0] - (this.story.now - g[1]) / 60000) : 0; }

  /// One's own shove or blow. False when there is no going at it now.
  act(kind) {
    const st = this.story;
    if (this.mine && this.mine.t < this.mine.long * 0.8 || st.drunk?.held) return false;
    const [long, hit] = BLOWS[kind];
    this.mine = { kind, t: 0, long, hit: long * hit, done: false }; this.shield = false;
    return true;
  }

  strike() { this.hand = this.hand === 'jab' ? 'cross' : 'jab'; return this.act(this.hand); }

  /// Enough: hands open. They take it or not, but nobody runs after one.
  calm() {
    const n = this.now; if (!n) return;
    this.mine = null; this.shield = false; this.pleads = 1.6;
    if (n.mode === 'lies' || n.mode === 'yield') return;
    this.to('leave'); n.p.say(pick(SAYS.peace, this.dice)); this.story.bonds?.touch(n.p.id, 'sorry', n.p.soul.name);
  }

  /// A hand, to get up by: it does not undo anything, but it counts.
  help() { const n = this.now; n.t = DOWN; n.helped = true; this.story.act?.('hand'); this.story.bonds?.touch(n.p.id, 'sorry', n.p.soul.name); this.sore.delete(n.p.id); }

  to(mode) { const n = this.now; n.mode = mode; n.t = 0; n.blow = null; }

  /// One's blow, at the moment it lands.
  land(kind) {
    const st = this.story, n = this.now, p = n?.p; if (!p) return;
    const dx = p.x - st.s.x, dz = p.z - st.s.z, d = Math.hypot(dx, dz) || 1, ahead = Math.cos(Math.atan2(dx, -dz) - st.heading);
    if (kind === 'sweep' && d < REACH * 1.5 && n.mode !== 'lies') { this.swept(n, p, [dx / d, dz / d]); return; }      // all round one, and low: there is no stepping out of it
    if (d > REACH || ahead < 0.5 || n.mode === 'lies') return;                                    // into the air; and never on someone who is down
    const shove = kind === 'shove', at = [dx / d, dz / d], fought = n.mode === 'fight';
    if (fought && !shove && n.blow === null && this.dice() < 0.14 + 0.24 * n.nerve) { n.guarded = 0.3; n.next = Math.min(n.next, 0.2); p.push(at, 0.12); st.sound?.play('thud', 0, 0.5); return; }
    p.push(at, shove ? 0.75 : kind === 'cross' ? 0.2 : 0.1); const set = n.blow && n.blow.t > 0.14 && !shove;                                               // already on its way: a blow does not stop it, a shove does
    if (!fought || shove || !set && this.dice() < (kind === 'cross' ? 0.6 : 0.25)) { n.reel = shove ? 0.6 : 0.42; n.blow = null; n.next = Math.min(n.next, 0.15 + 0.5 * this.dice()); }
    st.sound?.play('thud', 0, shove ? 0.5 : 1); st.hand?.({ on: 'knock' });
    n.anger += shove ? 1 : 2; this.sore.set(p.id, [n.anger, st.now]);
    st.bonds?.touch(p.id, shove ? 'shove' : 'strike', p.soul.name);
    st.uproar?.raise({ x: p.x, z: p.z, level: shove ? 1 : 3, why: 'strike', but: p.id });
    if (!shove) { st.watch?.raise(fought ? 0.45 : 1.25, fought ? 'fight' : 'attack'); st.lives?.stir('fight', p.x, p.z); }
    if (fought) { n.wind -= (shove ? 0.5 : kind === 'cross' ? 1.3 : 1) * (st.talents?.blow() ?? 1); if (n.wind <= 0) this.fell(); return; }
    if (n.mode === 'yield' || n.mode === 'flee') return;
    const next = answer({ nerve: n.nerve, anger: n.anger, struck: !shove });
    n.after = next; this.to('reel'); p.say(pick(shove ? (n.anger > 1 ? SAYS.again : SAYS.shoved) : next === 'fight' ? SAYS.fight : SAYS.struck, this.dice));
  }

  /// The legs go from under them: whoever it is, they are down.
  swept(n, p, at) {
    const st = this.story; p.push(at, 0.35); st.sound?.play('thud', 0, 1); st.hand?.({ on: 'knock' }); n.anger += 2; this.sore.set(p.id, [n.anger, st.now]);
    st.bonds?.touch(p.id, 'strike', p.soul.name); st.uproar?.raise({ x: p.x, z: p.z, level: 3, why: 'strike', but: p.id }); st.watch?.raise(0.45, 'fight'); st.lives?.stir('fight', p.x, p.z); this.fell();
  }

  fell() { const n = this.now; this.to('lies'); n.reel = 0; n.p.say(''); }

  /// Theirs.
  hits(kind) {
    const st = this.story, n = this.now, p = n.p, dx = st.s.x - p.x, dz = st.s.z - p.z, d = Math.hypot(dx, dz) || 1;
    if (d > REACH || this.mine?.kind === 'sweep') return;                                        // it goes over whoever is low
    if (this.shield) { this.jar = 0.3; st.shoved?.(dx / d * 0.1, dz / d * 0.1); st.sound?.play('thud', 0, 0.45); return; }
    const own = st.talents?.of('parry', 0) ?? 0, soft = st.talents?.of('bruise') ?? 1, took = Math.round((kind === 'cross' ? 9 : 6) * soft);
    if (own && !this.mine && this.dice() < own) { this.parried = 0.45; this.jar = 0.3; st.sound?.play('thud', 0, 0.45); st.sound?.play('cloth', 0, 1); n.next = Math.max(n.next, 1.1); return; }      // the arm is there before one has thought of it
    this.reel = 0.5; this.mine = null; st.shoved?.(dx / d * 0.3, dz / d * 0.3); st.sound?.play('thud', 0, 1); st.hand?.({ on: 'knock' });
    if (st.body?.hurt) st.body.hurt(took);
    this.taken = (this.taken || 0) + took;
    if (this.taken >= 45) { this.taken = 0; st.drunk?.fall('fall', 1); p.say(pick(SAYS.won, this.dice)); this.to('leave'); }      // one's turn to sit down: they stop there
  }

  /// Each frame; true while something moves.
  step(dt) {
    const st = this.story, n = this.now, m = this.mine;
    this.reel = Math.max(0, (this.reel || 0) - dt); this.jar = Math.max(0, (this.jar || 0) - dt); this.pleads = Math.max(0, (this.pleads || 0) - dt); this.parried = Math.max(0, (this.parried || 0) - dt);
    if (m && n && !m.done && n.mode !== 'lies') {                                                 // a step towards them, with the blow
      const x = n.p.x - st.s.x, z = n.p.z - st.s.z, far = Math.hypot(x, z) || 1, by = Math.min(far - CLOSE, dt * 4.5);
      if (far < 2.8 && by > 0) st.shoved?.(x / far * by, z / far * by);
    }
    if (m?.kind === 'sweep' && !m.done && n?.p) {      // the sweep goes to them
      const dx = n.p.x - st.s.x, dz = n.p.z - st.s.z, d = Math.hypot(dx, dz), far = Math.min(d - 0.95, dt * 6); st.heading = Math.atan2(dx, -dz);
      if (far > 0 && d < 4.5 && st.open(st.s.x + dx / d * far, st.s.z + dz / d * far)) { st.s.x += dx / d * far; st.s.z += dz / d * far; }
    }
    if (m) { m.t += dt; if (!m.done && m.t >= m.hit) { m.done = true; this.land(m.kind); } if (m.t >= m.long) this.mine = null; }
    if (this.guards) this.part(dt);
    if (!n) return !!m || !!this.guards || this.reel > 0;
    const p = n.p, dx = st.s.x - p.x, dz = st.s.z - p.z, d = Math.hypot(dx, dz) || 1, face = Math.atan2(dx, -dz);
    n.t += dt; n.reel = Math.max(0, (n.reel || 0) - dt); n.guarded = Math.max(0, (n.guarded || 0) - dt);
    p.settle(dt);
    if (n.mode === 'stand' && n.t > 6) return this.over();
    if (n.mode === 'reel') { p.show('reel', Math.min(1, n.t / 0.9)); p.turn(face, dt * 3); if (n.t > 0.9) { this.to(n.after); if (n.after === 'flee') st.lives?.stir('fight', p.x, p.z); } }
    else if (n.mode === 'scold' || n.mode === 'warn') { p.show(n.mode === 'warn' ? 'argue' : 'talk', n.t); p.turn(face, dt * 5); if (n.t > (n.mode === 'warn' ? 4.5 : 3.2)) this.to('leave'); }
    else if (n.mode === 'fight') this.fight(dt, n, p, d, face);
    else if (n.mode === 'lies') { p.lie(n.t < DOWN ? Math.min(1, n.t / 0.45) : Math.max(0, 1 - (n.t - DOWN) / RISE), n.t); if (n.t > DOWN + RISE) { const { helped } = n; this.to('yield'); n.helped = helped; p.say(pick(helped ? SAYS.helped : SAYS.enough, this.dice)); if (!helped) st.toast?.('It’s over. Give them some air.', 2600); } }
    else if (n.mode === 'yield') { p.show(n.t < 2.2 && !n.helped ? 'plead' : 'sore', n.t); p.turn(face, dt * 4); if (n.t > 4) this.to('leave'); }
    else if (n.mode === 'flee' || n.mode === 'leave') return this.over(n.mode);
    if (n.mode === 'fight' || n.mode === 'lies') this.crowd(p);
    return true;
  }

  /// Done with them: they run, or go back to what they did (together.js sees to it), and one is free for anybody else.
  over(how = 'leave') { const { p, anger } = this.now; if (anger && how === 'leave' && !(this.pleads > 0)) this.story.uproar?.grudge(p.id, 'shove', anger > 2 ? 3 : 2); this.now = null; this.taken = 0; if (this.release) this.release(p, how); else p.free(); return true; }

  /// They keep their distance, watch, and strike now and then: a shoulder goes back first.
  fight(dt, n, p, d, face) {
    p.turn(face, dt * 6);
    if (d > LEFT) { p.say(pick(SAYS.left, this.dice)); this.to('leave'); return; }
    if (!n.blow) n.next -= dt;
    if (n.reel > 0) { p.show('reel', 1 - n.reel / 0.6); return; }
    if (n.guarded > 0) { p.show('shield', n.t); return; }
    if (n.blow) {
      const b = n.blow; b.t += dt; const [long, hit] = BLOWS[b.kind], at = b.t - WINDS;
      if (at < 0 && d > CLOSE) p.go(face, 1.6, dt, false);                                       // a step in, with the shoulder
      p.show(b.kind, at < 0 ? hit * 0.55 * (b.t / WINDS) : Math.min(1, hit * 0.55 + at / long));
      if (!b.done && at >= long * hit * 0.45) { b.done = true; this.hits(b.kind); }
      if (at > long * (1 - hit * 0.55)) { n.blow = null; n.next = 0.6 + this.dice() * (1.9 - n.nerve); }
      return;
    }
    p.show('guard', n.t);
    if (d > CLOSE + 0.2) p.go(face, Math.min(1.7, (d - CLOSE) * 2.4), dt); else if (d < CLOSE - 0.25) p.go(face + Math.PI, 0.9, dt);
    if (n.next <= 0 && d < REACH + 0.25 && !this.story.drunk?.held) n.blow = { kind: this.dice() < 0.62 ? 'jab' : 'cross', t: 0 };
  }

  /// Whoever is about: heads turn, and somebody says that is enough.
  crowd(p) {
    const st = this.story, now = st.now / 1000; if (now - this.said < 3.4) return;
    this.said = now; st.lives?.stir('fight', p.x, p.z);
    const near = (st.lives?.people || []).filter(q => q.id !== p.id && !q.says && Math.hypot(q.b.x - p.x, q.b.z - p.z) < 16);
    if (near.length) pick(near, this.dice).say(pick(SAYS.round, this.dice), st.now, 2600);
  }

  // ------------------------------------------------------------------------------ the pecalang

  /// Five kulkul: two of the village's guards come running from `from` and part the two.
  call(from, done) {
    if (this.guards) return;
    this.guards = { t: 0, done, men: [0, 1].map(i => ({ x: from[0] + i * 0.9, z: from[1] + i * 0.4, heading: 0, phase: i * 2, state: 'run' })) };
  }

  /// Where one of them stands, on either side of the two: as near to square with them as the ground allows.
  beside([x, z], side) {
    const st = this.story, away = this.now ? 0.95 : 1.15, at = k => { const a = st.heading + side * (Math.PI / 2 + k); return [x + Math.sin(a) * away, z - Math.cos(a) * away]; };
    return [0, 0.5, -0.5, 1, -1].map(at).find(([a, b]) => st.open(a, b)) || at(0);
  }

  part(dt) {
    const g = this.guards, st = this.story, n = this.now, mid = n ? [(st.s.x + n.p.x) / 2, (st.s.z + n.p.z) / 2] : [st.s.x, st.s.z]; g.t += dt; let near = 0;
    const across = q => (q.x - mid[0]) * Math.cos(st.heading) + (q.z - mid[1]) * Math.sin(st.heading), clear = (x, z) => st.open(x, z) && Math.hypot(x - st.s.x, z - st.s.z) > 0.9 && !(n && Math.hypot(x - n.p.x, z - n.p.z) < 0.8);
    if (!g.right && Math.min(...g.men.map(q => Math.hypot(q.x - mid[0], q.z - mid[1]))) < 6) g.right = across(g.men[0]) > across(g.men[1]) ? 1 : 2;                 // who goes to which side: whoever is on it already
    g.men.forEach((q, i) => {
      if (g.told && g.t - g.told > 5) { const a = Math.atan2(g.from[0] - q.x, -(g.from[1] - q.z)); q.heading = turn(q.heading, a, dt * 4); q.x += Math.sin(q.heading) * 1.3 * dt; q.z -= Math.cos(q.heading) * 1.3 * dt; q.phase += dt * 5.6; q.state = 'walk'; q.pace = 1.18; return; }
      const to = g.told ? [q.x, q.z] : this.beside(mid, i === (g.right || 2) - 1 ? 1 : -1), dx = to[0] - q.x, dz = to[1] - q.z, d = Math.hypot(dx, dz), stop = 0.25;
      if (d > stop && !g.told) { const v = Math.min(4.4, 1.2 + d), a = Math.atan2(dx, -dz), way = [0, 0.5, -0.5, 1, -1, 1.5, -1.5].map(b => a + b).find(b => clear(q.x + Math.sin(b) * 0.3, q.z - Math.cos(b) * 0.3)) ?? a; q.heading = turn(q.heading, way, dt * 8); q.x += Math.sin(way) * v * dt; q.z -= Math.cos(way) * v * dt; q.phase += dt * 9.5 * v / 4.4; q.state = v > 2.4 ? 'run' : 'walk'; q.pace = v / (v > 2.4 ? 4.6 : 1.1); }
      else { near++; q.heading = turn(q.heading, Math.atan2(st.s.x - q.x, -(st.s.z - q.z)), dt * 6); q.state = g.told ? (i ? 'idle' : 'talk') : 'plead'; }
      const ox = q.x - st.s.x, oz = q.z - st.s.z, o = Math.hypot(ox, oz) || 1; if (o < 0.85) { q.x += ox / o * (0.85 - o); q.z += oz / o * (0.85 - o); }       // never inside one another
    });
    if (near) g.there = (g.there || 0) + dt;               // one of them is enough, if the other is held up
    if (!g.told && (near === 2 || g.there > 1.6 || g.t > 14)) {
      g.told = g.t; g.from = [g.men[0].x + 14 * Math.sin(st.heading), g.men[0].z - 14 * Math.cos(st.heading)]; this.mine = null; this.shield = false;
      if (n && !['lies', 'yield', 'leave'].includes(n.mode)) this.to('leave');
      g.words = pick(SAYS.guards, this.dice); g.done?.();
    }
    if (g.told && g.t - g.told > 14) this.guards = null;
  }

  /// One's own body, or null: over whatever else one does with one's hands.
  body(still) {
    if (this.reel > 0) return { state: 'reel', phase: 1 - this.reel / 0.5 };
    if (this.mine) return { state: this.mine.kind, phase: this.mine.t / this.mine.long };
    if (this.shield || this.parried > 0) return { state: 'shield', phase: 0 };
    if (this.pleads > 0 && still) return { state: 'plead', phase: 0 };
    return this.on && still ? { state: 'guard', phase: 0 } : null;
  }

  reset() { this.sore.clear(); this.now?.p.free(); this.now = this.mine = this.guards = null; this.shield = false; this.taken = 0; }
}
