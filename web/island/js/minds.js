// Island Story: what goes on in somebody's head. Each person has a temper they were born with; a mood, which is two numbers
// (how good things are, how wound up one is) and always comes back to who one is; what the body asks for (food, water, rest,
// shade); how they feel about the visitor and what they remember of them (bonds.js keeps that); a day that has its hours; and
// one thing they are working towards. All of it shows: on the face, in the step, in a yawn or a hand across the brow, in what
// they go and do next (lives.js) and in what they say (parley.js).
//
// They can be bothered. It adds up: first a sigh, then a warning, then they will not talk any more, and at last they call for
// somebody. How soon depends on their temper, on their day, and on how fond of one they are; and it goes away with time.
//
// Those within `FINE` metres are thought through four times a second; one of the others at each turn, all the time that has
// passed at once: what lies between is worked out, not played.

import { own } from './counterpart.js';
import { CHEERED, DAYBOOKS, FLAWS, FOIBLES, FOND, HANDED, KINDNESS, LACKS, MOODS, PROJECTS, REMEMBERED, RUNGS, TRADED, VERDICTS, WARY, WHEN } from './mind-words.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), plenty = (v, from) => clamp((v - from) / (1 - from), 0, 1), pick = (list, dice) => list[Math.floor(dice() * list.length) % list.length];
export const FINE = 40;                                   // metres
export const NEEDS = ['hunger', 'thirst', 'tired', 'heat'];
/// How bothered one has to be for each rung of the ladder: a sigh, a warning, a refusal, a call for help.
export const LADDER = [0.3, 0.62, 1, 1.5];
const COOL = 0.011, SHUT = [70, 150], LONG = 90;          // how fast it passes, a second; seconds somebody will not talk; seconds away after which people have seen to themselves
const TICK = 0.25;
/// The small gestures one makes for oneself, without looking at anybody.
export const SIGNS = new Set(['yawn', 'mop', 'fan', 'rub', 'throat', 'sigh']);

/// Which day somebody leads, by their trade.
export function dayOf(soul) {
  const job = String(soul?.job || '').toLowerCase(); for (const [id, sign] of TRADED) if (sign.test(job)) return id;
  return soul?.local === false ? 'rest' : 'home';
}

/// The fault that goes with being them: milder and more common here, half of those passing through have one worth noticing.
export function flawOf(id, soul) {
  if (soul?.real || soul?.young) return null;
  const list = Object.keys(soul?.local === false ? FLAWS : FOIBLES), has = own(id, 31), which = list[Math.floor(own(id, 32) * list.length)];
  return has < (soul?.local === false ? 0.5 : 0.35) ? which : null;
}
export const faultOf = id => FLAWS[id] || FOIBLES[id] || null;

/// What they are working towards, the `n`th of their projects.
export function projectOf(id, soul, n = 0) {
  const side = soul?.local === false ? 'visitor' : 'local', day = dayOf(soul), like = soul?.likes || [], list = PROJECTS.filter(p => p.side === side), at = p => p.fits.reduce((s, f) => s + (f === day ? 2 : like.includes(f) ? 1 : 0), 0);
  const ranked = list.map((p, i) => ({ p, w: at(p) + own(id, 60 + i) })).sort((a, b) => b.w - a.w);
  return ranked[n % ranked.length].p;
}

export class Mind {
  /// `kept`: what a bond remembers of what they are working towards ([which, hundredths done]).
  constructor(id, soul = null, kept = null) {
    const t = soul?.temper || { warm: 0.6, calm: 0.6, curious: 0.5, busy: 0.4 }, local = soul?.local !== false;
    this.id = id; this.soul = soul; this.local = local;
    this.nature = { warm: t.warm, calm: t.calm, curious: t.curious, busy: t.busy, hot: own(id, 21), shy: own(id, 22) };
    this.home = { v: 0.1 + 0.3 * t.warm, a: clamp(0.22 + 0.2 * t.curious + 0.15 * t.busy - 0.18 * t.calm + 0.14 * own(id, 21), 0.08, 0.6) };
    this.v = clamp(this.home.v + 0.7 * (own(id, 51) - 0.55), -0.7, 0.9); this.a = clamp(this.home.a + 0.4 * (own(id, 52) - 0.4), 0, 1);     // some have had a good morning
    this.needs = { hunger: 0.55 * own(id, 53), thirst: 0.6 * own(id, 54), tired: 0.6 * own(id, 55), heat: 0.2 };
    this.day = dayOf(soul); this.flaw = flawOf(id, soul); this.said = new Set();
    this.n = kept?.[0] ?? 0; this.done = kept ? kept[1] / 100 : 0.05 + 0.75 * own(id, 56); this.project = projectOf(id, soul, this.n);
    this.strain = 0; this.rung = 0; this.shut = 0; this.sign = null; this.signed = 6 + 20 * own(id, 57); this.seen = null; this.stare = 0; this.trail = 0;
  }

  /// How much it takes to get on their nerves. `fond`: their affection, -100 to 100.
  patience(fond = 0) { const { calm, hot } = this.nature; return clamp(0.5 + 0.55 * calm + (this.local ? 0.3 : 0) - 0.3 * hot + fond / 130 + 0.25 * this.v - 0.3 * plenty(this.needs.tired, 0.7) - 0.2 * plenty(this.needs.hunger, 0.7), 0.35, 1.9); }

  /// Something good or bad (-1 to 1) happens to them; `stir`: how much it wakes them up.
  feel(by, stir = Math.abs(by) * 0.7) { this.v = clamp(this.v + by, -1, 1); this.a = clamp(this.a + stir, 0, 1); }

  /// The worst of what they lack, once it is worth a word: [need, how much], or null.
  get lack() { let worst = null; for (const n of NEEDS) if (this.needs[n] > 0.68 && this.needs[n] > (worst?.[1] || 0)) worst = [n, this.needs[n]]; return worst; }

  /// `dt` seconds go by, few or many. `how`: { sun: 0 to 1, eats, drinks, rests, works }.
  pass(dt, { sun = 0.3, eats = false, drinks = false, rests = false, works = 0 } = {}) {
    if (!(dt > 0)) return this;
    const n = this.needs;
    if (dt > LONG) { for (const k of NEEDS) n[k] = 0.15 + 0.45 * own(this.id + Math.round(this.done * 1e4) + k, 58); n.heat = 0.5 * sun; }
    else {
      n.hunger = clamp(n.hunger + dt * (eats ? -1 / 34 : 1 / 260), 0, 1);
      n.thirst = clamp(n.thirst + dt * (drinks || eats ? -1 / 18 : (1 + 1.4 * n.heat + works) / 420), 0, 1);
      n.tired = clamp(n.tired + dt * (rests ? -1 / 110 : (1 + 2 * works) / 1300), 0, 1);
      n.heat += (clamp(sun * (rests ? 0.75 : 1) + 0.35 * works, 0, 1) - n.heat) * (1 - Math.exp(-dt / 75));
    }
    const want = Math.max(plenty(n.hunger, 0.7), plenty(n.thirst, 0.7), plenty(n.tired, 0.75), plenty(n.heat, 0.75)), back = 1 - Math.exp(-dt / 70);
    this.v += (this.home.v - 0.45 * want - this.v) * back; this.a += (clamp(this.home.a + 0.15 * works - 0.25 * plenty(n.tired, 0.6), 0, 1) - this.a) * (1 - Math.exp(-dt / 26));
    this.strain = Math.max(0, this.strain - dt * COOL * (0.6 + 0.8 * this.nature.calm)); while (this.rung && this.strain < LADDER[this.rung - 1] * 0.72) this.rung--;
    this.done = Math.min(0.99, this.done + dt * (0.5 + 0.7 * this.nature.busy) / 9000);     // slowly; it is finished in company
    return this;
  }

  /// Their mood in a word: glow, serene, tense, low, or even.
  get mood() { const { v, a } = this; return v > 0.42 ? (a > 0.34 ? 'glow' : 'serene') : v < -0.12 ? (a > 0.4 ? 'tense' : 'low') : 'even'; }

  /// Bothered by `by`; returns the rung this takes them to when it is a new one, else 0. `most`: how far they go.
  bother(by, fond = 0, most = 4) {
    this.strain = Math.min(2, this.strain + by / this.patience(fond)); this.feel(-0.05 - by * 0.2, 0.06 + by * 0.4);
    let r = this.rung; while (r < most && this.strain >= LADDER[r]) r++;
    if (r === this.rung) return 0;
    this.rung = Math.min(r, this.rung + 1); this.strain = Math.min(this.strain, this.rung < 4 ? LADDER[this.rung] - 0.02 : 2); return this.rung;      // one step at a time, whatever was done
  }
  soothe(by = 0.5) { this.strain *= 1 - by; if (by >= 0.5) this.rung = Math.max(0, this.rung - 2); this.shut = by >= 0.5 ? 0 : this.shut; }

  /// What they do this part of the day tempts them more. `part`: dawn, day, golden or evening.
  tempts(act, part) { return DAYBOOKS[this.day].acts[part]?.[act] ?? 1; }
  /// Their step: brisk when wound up, slow when tired, hot or low.
  get pace() { return clamp(0.9 + 0.3 * this.a + 0.08 * this.v - 0.16 * plenty(this.needs.tired, 0.5) - 0.12 * plenty(this.needs.heat, 0.6), 0.72, 1.2); }

  /// On the face (feelings.js). `tie`: { trust, affection, fear }; `near`: 0 to 1, how close the visitor is.
  face(tie = null, near = 0) {
    const { v, a, needs: n } = this, f = {}, put = (k, x) => { if (x > 0.03) f[k] = Math.max(f[k] || 0, Math.min(1, x)); };
    if (v > 0.2) put(a > 0.4 ? 'joy' : 'calm', (v - 0.1) * 0.75); if (v > 0.45) put('joy', (v - 0.35) * 0.8);
    if (v < -0.1) { put('sad', -v * (a > 0.45 ? 0.35 : 0.85)); if (a > 0.4) put('doubt', -v * 0.7); }
    put('tired', plenty(n.tired, 0.55) * 0.9); put('heat', plenty(n.heat, 0.5) * 0.8); put('doubt', plenty(n.hunger, 0.8) * 0.4);
    if (this.strain > 0.15) { put('doubt', 0.3 + 0.3 * this.strain); put('anger', plenty(Math.min(1, this.strain), 0.35) * (0.35 + 0.4 * this.nature.hot) * (this.local ? 0.7 : 1)); }
    if (tie && near > 0) { put('fear', near * plenty(tie.fear / 100, 0.15) * 1.1); if (tie.fear < 25) { put('joy', near * plenty(tie.affection / 100, 0.1) * 0.7); put('tender', near * plenty(tie.affection / 100, 0.3) * 0.6); } }
    return f;
  }

  /// A small sign of what the body asks for, made with free hands: a yawn, a hand across the brow, on the belly, at the throat.
  tells(dice) {
    const { hunger, thirst, tired, heat } = this.needs, list = [];
    if (tired > 0.6) list.push('yawn', 'yawn'); if (heat > 0.55) list.push('mop', 'fan'); if (hunger > 0.72) list.push('rub'); if (thirst > 0.72) list.push('throat'); if (this.v < -0.25 && this.a < 0.45) list.push('sigh'); if (this.strain > 0.25) list.push('sigh');
    return list.length ? pick(list, dice) : null;
  }
  /// The project is one step further; true when that finishes it.
  further(by) { this.done = Math.min(1, this.done + by); return this.done >= 1; }
  next() { this.n++; this.done = 0.04; this.project = projectOf(this.id, this.soul, this.n); }
}

// ------------------------------------------------------------------------------------------------ what they say of it

const side = c => (c.soul.local === false ? 'visitor' : 'local');
/// One line of `list` this person has not said yet, or one of them again.
function line(c, key, list) { const m = c.mind, left = list.filter(l => !m.said.has(l)), l = pick(left.length ? left : list, c.dice); m.said.add(l); return l; }

/// How are you: the mood, and what is lacking when it is worth saying.
export function moodLine(c) { const m = c.mind, lack = m.lack; return lack && c.dice() < 0.75 ? line(c, 'lack', LACKS[side(c)][lack[0]]) : line(c, 'mood', MOODS[side(c)][m.mood]); }
export const lackLine = (c, need) => line(c, 'lack', LACKS[side(c)][need]);
/// Their day: what this part of it is made of, and the next.
export function dayLine(c) { const b = DAYBOOKS[c.mind.day], parts = ['dawn', 'day', 'golden', 'evening'], i = Math.max(0, parts.indexOf(c.sky)); return `${b[parts[i]]} ${b[parts[(i + 1) % 4]]}`; }
/// What they are working towards: why, the first time; how it goes, after that.
export function projectLine(c) { const { project: p, done } = c.mind, how = p.now[Math.min(2, Math.floor(done * 3))]; if (c.mind.said.has(p.why)) return how; c.mind.said.add(p.why); return `${p.why} ${how}`; }
/// The fault, or what redeems it once they trust one; null most of the time.
export function faultLine(c) { const f = faultOf(c.mind.flaw); if (!f) return null; if (c.tie.trust > 24 && !c.mind.said.has(f.grace)) { c.mind.said.add(f.grace); return f.grace; } const left = f.lines.filter(l => !c.mind.said.has(l)); if (!left.length) return null; const l = pick(left, c.dice); c.mind.said.add(l); return l; }
export const waryLine = c => line(c, 'wary', WARY[side(c)]);
export const fondLine = c => { const left = FOND[side(c)].filter(l => !c.mind.said.has(l)); return left.length ? line(c, 'fond', left) : null; };
export const rungLine = (mind, rung, dice) => pick(RUNGS[mind.local ? 'local' : 'visitor'][['stare', 'sigh', 'warn', 'refuse', 'help', 'shut'][rung]], dice);

/// What passed between them, as they would tell it: the two things that weigh most, and what they make of it. Null when there
/// is nothing worth telling.
const WEIGHT = { strike: 9, rude: 8, insult: 8, project: 8, aid: 7, standup: 7, jeer: 7, vouch: 5, frown: 5, lookaway: 5, quest: 7, shove: 6, pester: 6, gift: 6, insist: 6, hand: 6, dance: 5, care: 5, charm: 5, hosted: 4, mediate: 4, fast: 4, tip: 4, sorry: 4, sing: 3, compliment: 3, bump: 3, interest: 2.5, cheer: 2.5, tipsy: 2, flirt: 2, buy: 1.5, intro: 1.4, origin: 1, thanks: 1, greet: 0.6, chat: 0.5 };
export function recallLine(c) {
  const list = (c.past || []).filter(e => REMEMBERED[e.deed]).map((e, i) => ({ ...e, i, w: (WEIGHT[e.deed] || 0) * (e.ago ? 1 : 0.8) + Math.min(2, e.times * 0.3) })).sort((a, b) => b.w - a.w);
  if (!list.length || list[0].w < 1.2) return null;
  const two = list.slice(0, 2).sort((a, b) => a.i - b.i), when = e => pick(WHEN[Math.min(2, e.ago)], c.dice), often = e => (e.times > 2 ? ', several times over' : e.times === 2 ? ', twice' : '');
  const said = two.length === 1 ? `${when(two[0])}${REMEMBERED[two[0].deed]}${often(two[0])}.` : two[0].ago === two[1].ago ? `${when(two[0])}${REMEMBERED[two[0].deed]}${often(two[0])}, and then ${REMEMBERED[two[1].deed]}${often(two[1])}.` : `${when(two[0])}${REMEMBERED[two[0].deed]}${often(two[0])}. ${when(two[1])}${REMEMBERED[two[1].deed]}${often(two[1])}.`;
  const { trust, affection, fear } = c.tie, how = fear > 28 ? 'wary' : affection > 28 ? 'fond' : trust < -14 || affection < -14 ? 'cold' : trust > 30 ? 'trust' : 'even';
  return `${said} ${line(c, 'verdict', VERDICTS[how])}`;
}

// ------------------------------------------------------------------------------------------------ everybody's

export class Minds {
  constructor(story, dice = Math.random) { this.story = story; this.dice = dice; this.all = new Map(); this.tick = 0; this.turn = 0; this.clock = 0; this.fine = 0; }
  /// Another town, or another life: everybody starts from who they are.
  reset() { this.all.clear(); for (const p of this.story.lives?.people || []) p.mind = this.of(p.id, p.soul); }

  /// The mind of `id`. It is made the first time it is asked for, and always comes out the same.
  of(id, soul = null) {
    let m = this.all.get(id);
    if (!m) {
      if (this.all.size > 420) for (const [k, o] of this.all) if (!o.kept) { this.all.delete(k); break; }
      const b = this.story.bonds, bond = b?.known(id) ? b.of(id) : null; m = new Mind(id, soul, bond?.j); m.at = this.clock; this.all.set(id, m);
    } else if (soul && !m.soul) { const fresh = new Mind(id, soul); Object.assign(m, { soul, local: fresh.local, nature: fresh.nature, home: fresh.home, day: fresh.day, flaw: fresh.flaw, project: projectOf(id, soul, m.n) }); }
    return m;
  }
  tie(id) { return this.story.bonds?.feels(id) || { trust: 0, affection: 0, fear: 0 }; }

  /// How hot it is out there: at noon more than at dawn.
  get sun() { return { dawn: 0.2, day: 0.72, golden: 0.45, evening: 0.12 }[this.story.hour || this.story.sky || 'day'] ?? 0.4; }

  /// Everybody one could meet: [id, where they are, their mind, whoever lives there or null, the passer-by or null].
  * people() {
    const st = this.story;
    for (const p of st.lives?.people || []) yield [p.id, p.b, p.mind ||= this.of(p.id, p.soul), p, null];
    for (const p of st.stage?.company?.passers || []) if (p.at) yield [p.mindOf ||= p.key.replace(/[^a-z0-9.]/g, ''), p.at, this.passing(p), null, p];
  }
  passing(p) { const id = p.mindOf ||= p.key.replace(/[^a-z0-9.]/g, ''); let m = this.all.get(id); if (!m?.soul) m = this.of(id, this.story.folk?.person?.({ key: p.key, kind: 'passer', seed: p.seed, who: p.who, local: p.who?.local !== false, base: p.base, x: p.at.x, z: p.at.z })?.soul || null); return m; }

  step(dt) {
    this.clock += dt; if ((this.tick += dt) < TICK) return; const by = this.tick; this.tick = 0; const st = this.story, you = st.s, sun = this.sun, far = []; this.fine = 0;
    for (const [id, at, m, live, p] of this.people()) {
      const d = Math.hypot(at.x - you.x, at.z - you.z);
      if (d > FINE) { if (live) far.push([m, live]); continue; }
      this.fine++; m.pass(Math.min(LONG * 2, this.clock - m.at), this.how(m, live, p, sun)); m.at = this.clock;
      this.close(id, at, m, live, p, d, by);
    }
    if (far.length) { const [m, live] = far[this.turn++ % far.length]; m.pass(this.clock - m.at, this.how(m, live, null, sun)); m.at = this.clock; }
  }

  /// What they are about, as far as the body is concerned.
  how(m, live, p, sun) {
    if (!live) return { sun, works: p?.state === 'run' ? 0.8 : p?.state === 'walk' ? 0.15 : 0, rests: !!(p?.more?.seat || p?.more?.sits) };
    const act = live.act, sits = live.seated > 0; return { sun: sits ? sun * 0.6 : sun, eats: act === 'eat' && live.mode === 'do', drinks: act === 'drink' && live.mode === 'do', rests: sits || act === 'rest' || act === 'sit', works: live.run ? 0.9 : live.load ? 0.5 : live.mode === 'go' ? 0.15 : act === 'sweep' || act === 'work' ? 0.3 : 0 };
  }

  /// Those close by: whether one stands there staring or walks at their heels, and the small signs of what they lack.
  close(id, at, m, live, p, d, by) {
    const st = this.story, you = st.s, t = this.clock, calm = !st.talking && !st.together?.busy && !st.drive?.riding && !(live?.act === 'pray');
    const mine = Math.abs(Math.atan2(Math.sin(Math.atan2(at.x - you.x, -(at.z - you.z)) - st.heading), Math.cos(Math.atan2(at.x - you.x, -(at.z - you.z)) - st.heading))) < 0.6, goes = live ? live.mode === 'go' : p.state === 'walk';
    m.stare = calm && d < 1.7 && mine && (st.speed || 0) < 0.3 && !goes ? m.stare + by : Math.max(0, m.stare - by * 2);
    m.trail = calm && d < 4.5 && mine && (st.speed || 0) > 0.4 && goes && this.behind(at, you) ? m.trail + by : Math.max(0, m.trail - by);
    if (m.stare > 9) { m.stare = 3; if (!m.asked) { m.asked = true; this.voice(live, p, rungLine(m, 0, this.dice)); } else this.bother(id, 0.24, { live, p, m }); }
    else if (m.trail > 14) { m.trail = 8; this.bother(id, 0.26, { live, p, m }); }
    if (d > 14 && m.asked && t - (m.last || 0) > 60) m.asked = false;
    if (d < 26 && t > m.signed && !m.sign && this.free(live, p)) { const s = m.tells(this.dice); m.signed = t + (s ? 11 + 16 * this.dice() : 5); if (s) this.shows(m, s, live, p); }
    if (m.sign && t - m.sign.since > m.sign.long) m.sign = null;
  }
  behind(at, you) { return Math.cos(Math.atan2(you.x - at.x, -(you.z - at.z)) - at.heading) < -0.2; }
  /// Whether their hands are free and they stand still.
  free(live, p) { return live ? live.mode === 'do' && !(live.seated > 0) && !live.load && !live.talk && !live.jolt && !live.says && ['idle', 'watch', 'sea', 'sell', 'coach', 'round'].includes(live.act) && !live.load : !!p && p.state === 'idle' && !p.load && !p.more?.sits && !p.more?.seat && !p.more?.state && !p.duty; }

  /// One of the small gestures (gestures.js), for whoever draws them: lives.js for those who live here, manners.js for the rest.
  shows(m, state, live, p) {
    const long = { yawn: 3.1, mop: 2.6, fan: 3.6, rub: 2.4, throat: 2.2, sigh: 2.4, halt: 2.4, waveoff: 1.4 }[state] || 2; m.sign = { state, since: this.clock, long };
    if (p) { const st = this.story, o = st.manners?.mind(p.key); if (o) { o.pose = state; o.since = st.now / 1000; o.ends = o.since + long; } if (st.manners?.still(p)) p.stops = st.now + long * 1000; }
  }
  voice(live, p, text, ms) {
    const st = this.story; if (live) { live.says = null; live.say(text, st.now, ms); return; }
    if (p) { const m = st.manners?.mind(p.key); if (m) m.says = { text, until: st.now + (ms || 1700 + text.length * 55) }; }
  }
  /// Where somebody is among the living: { live, p } by id.
  find(id) { const st = this.story; return { live: st.lives?.people.find(q => q.id === id) || null, p: (st.stage?.company?.passers || []).find(q => (q.mindOf ||= q.key.replace(/[^a-z0-9.]/g, '')) === id) || null }; }

  /// Whoever an errand needs, or who keeps a stall, never sends one away.
  needed(id) { const st = this.story, q = st.quest?.(); return !!q && (q.giver === id || q.steps?.[st.s.step]?.target === id) || !!st.bazaar?.shops?.[id]; }

  /// Bothers `id`; what comes of it: { rung, text, end }, or null when they keep it to themselves. `quiet`: the words go into the
  /// conversation, not over their head.
  bother(id, by, { live, p, m = this.of(id), quiet = false } = {}) {
    if (live === undefined && p === undefined) ({ live, p } = this.find(id));
    const st = this.story, rung = m.bother(by, this.tie(id).affection, this.needed(id) ? 2 : m.soul?.real || m.soul?.young ? 3 : 4); m.last = this.clock; if (!rung) return null;
    const text = rungLine(m, rung, this.dice), you = st.s; if (live) live.look = { until: st.lives.now + 3, live: true, x: you.x, z: you.z };
    this.shows(m, ['', 'sigh', 'halt', 'waveoff', 'halt'][rung], live, live ? null : p); if (!quiet) this.voice(live, live ? null : p, text); if (rung === 1) st.sound?.play?.('breath', 0.7, 1);
    if (rung >= 3) { m.shut = this.clock + SHUT[0] + (SHUT[1] - SHUT[0]) * this.dice(); this.leaves(live, p); }
    if (rung === 4) { st.bonds?.touch(id, 'pester', m.soul?.name || ''); const at = live?.b || p?.at, who = live ? id : p?.key; if (st.talking) st.uproar?.grudge(who, 'pest', 2); else if (at) st.uproar?.raise({ x: at.x, z: at.z, level: 2, why: 'pest', who }); }
    return { rung, text, end: rung >= 3 };
  }
  /// Off they go, to somewhere else.
  leaves(live, p) {
    const st = this.story, L = st.lives; if (p) p.round = st.now + 9000;
    if (!live || !L || L.keeps(live) || live.spot?.fixed || live.load) return; if (live.talk) live.talk.until = 0;
    const next = L.choose(live); live.hurry = 1.25; if (next.spot && next.spot !== live.spot) { L.set(live, next); live.hurry = 1.25; }
  }

  /// Whether they will not have one now; and what they say to it.
  shuts(id) { const m = this.all.get(id); if (!m || m.shut <= this.clock || this.needed(id)) return null; m.strain = Math.min(2, m.strain + 0.12); return rungLine(m, 5, this.dice); }

  /// Something was done to `id` (bonds.js, DEEDS): the mood goes with it, and a kind word or deed takes the edge off.
  told(id, deed) {
    const by = { greet: 0.08, chat: 0.03, interest: 0.1, intro: 0.08, thanks: 0.06, compliment: 0.16, buy: 0.12, tip: 0.2, gift: 0.2, aid: 0.35, standup: 0.4, jeer: -0.4, lookaway: -0.2, vouch: 0.25, frown: -0.25, quest: 0.45, sorry: 0.1, dance: 0.35, charm: 0.3, care: 0.32, hand: 0.35, project: 0.7, hosted: 0.12, sing: 0.12, cheer: 0.1, mediate: 0.15, bump: -0.12, flirt: -0.02, insist: -0.3, shove: -0.45, strike: -0.8, insult: -0.45, rude: -0.6, fast: -0.2, tipsy: -0.08, pester: -0.25 }[deed] || 0;
    const m = this.all.get(id); if (!m) return; if (by) m.feel(by); if (['sorry', 'gift', 'aid', 'tip', 'care', 'hand'].includes(deed)) m.soothe(deed === 'sorry' ? 0.55 : 0.8);
  }

  /// What shows on somebody's face, for feelings.js; null for somebody nobody has thought of yet.
  shown(id, d) { const m = this.all.get(id); return m ? m.face(d < 9 ? this.tie(id) : null, clamp(1.3 - d / 7, 0, 1)) : null; }

  // ---------------------------------------------------------------------------- what one can do for them

  /// What one may offer to somebody one talks with: water when they are parched, a hand with what they are working on.
  offers(c) {
    const m = c.mind, st = this.story, eco = st.bazaar?.eco, out = []; if (!m || m.shut > this.clock || c.tie.fear > 40) return out;
    const lack = m.lack?.[0], held = lack === 'hunger' ? ['pisang', 'manggis', 'rambutan', 'gorengan', 'keripik', 'jagung'] : lack === 'thirst' || lack === 'heat' ? ['air', 'kelapa', 'jeruk'] : [], have = held.find(id => eco?.hold(id));
    if (have) out.push({ id: 'care', label: lack === 'hunger' ? 'You look hungry. Share this with me' : 'You look parched. Take my water', what: have });
    if (c.memory.project && c.memory.project !== 'helped') { const p = m.project; if (!p.cost || eco?.balance >= p.cost) out.push({ id: 'hand', label: p.cost ? `${p.hand} (Rp ${String(p.cost).replace(/\B(?=(\d{3})+$)/g, '.')})` : p.hand }); if (c.memory.project !== 'cheered') out.push({ id: 'cheer', label: 'Tell them they’ll get there' }); }
    return out;
  }
  /// It is done; returns what they say.
  take(c, offer) {
    const m = c.mind, st = this.story, side_ = m.local ? 'local' : 'visitor', name = c.soul.name || '';
    if (offer.id === 'care') { const eco = st.bazaar.eco; if (!eco.hold(offer.what)) return null; eco.put(offer.what, -1); const food = m.lack?.[0] === 'hunger'; if (food) m.needs.hunger *= 0.25; else { m.needs.thirst *= 0.1; m.needs.heat *= 0.6; } st.bonds?.touch(c.id, 'care', name); st.bazaar.after?.(); return { text: food ? (m.local ? 'For me? Half each, then, or it doesn’t taste of anything. Suksma.' : 'You’re an angel. I was about to eat the menu.') : m.local ? 'Suksma… Ah. That went all the way down to my feet. You see people, you do.' : 'Oh, thank you. Thank you. I was too proud to ask.', gives: 'hold_bottle' }; }
    const cheer = offer.id === 'cheer'; if (!cheer && m.project.cost && !st.bazaar.eco.pay(m.project.cost, name || 'A neighbour', 'gift', m.project.name)) return { text: 'Keep it, keep it. You need it more than I do today.' };
    if (!cheer && m.project.long) st.bazaar.wait?.(m.project.long);
    c.memory.project = cheer ? 'cheered' : 'helped'; m.kept = true; const over = m.further(cheer ? 0.05 : 0.3), { done, name: what } = m.project;
    st.bonds?.touch(c.id, over ? 'project' : cheer ? 'interest' : 'hand', name); if (!cheer) st.bazaar.after?.();
    if (over) { m.next(); this.keep(c.id, m); return { text: done, laugh: true, over: what }; }
    this.keep(c.id, m); return { text: line({ mind: m, dice: this.dice }, 'thanks', (cheer ? CHEERED : HANDED)[side_]), gives: !cheer && m.project.cost ? 'hold_note' : null };
  }
  keep(id, m) { const b = this.story.bonds; if (b && !b.fleeting(id)) b.of(id).j = [m.n, Math.round(m.done * 100)]; }

  /// What somebody from here does when they see that one is in a bad way: { need, text, gives }, or null. Not twice in a while.
  kindness(c) {
    const m = c.mind, st = this.story, s = st.body?.s; if (!m?.local || !s || m.nature.warm < 0.45 || c.tie.trust < -8 || c.tie.fear > 20 || m.rung || this.clock < (this.hosted || 0)) return null;
    const need = (st.drunk?.s?.hurt || 0) > 20 ? 'hurt' : s.water < 24 ? 'water' : s.food < 20 ? 'food' : s.tired > 88 ? 'rest' : null; if (!need) return null;
    this.hosted = this.clock + 240; if (need === 'water') { s.water = Math.min(100, s.water + 38); m.feel(0.1); } if (need === 'food') { s.food = Math.min(100, s.food + 30); m.feel(0.1); } if (need === 'hurt') st.drunk.s.hurt *= 0.5;
    st.bonds?.touch(c.id, 'hosted', c.soul.name || ''); st.body.ui?.(true); return { need, text: pick(KINDNESS[need], this.dice), gives: need === 'water' ? 'hold_bottle' : need === 'food' ? 'hold_plate' : null };
  }
}
