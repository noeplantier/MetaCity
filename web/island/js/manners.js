// Island Story: how people one does not know take it. Walk into somebody and they say so; run into them and they jump; do it
// again and they have had enough. Stand in their way and they ask to pass. Come running at someone who has just seen one hit
// a person, and they back away with their hands before them. Sing, and heads turn; sing well, and they clap.
// Each has a temper of their own, a feeling that comes and goes, and remembers what one did to them for as long as they are
// about; those who live here remember longer (bonds.js), and have their own ways of taking things (lives.js).

import { own } from './counterpart.js';
import { SIGNS } from './minds.js';
import { claps } from './song.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), bend = a => Math.atan2(Math.sin(a), Math.cos(a));
const TOUCH = 0.72, RUNS = 2.4, WAITS = 1.3, FEAR = 45;      // metres; metres a second; seconds one waits to pass, and one stays afraid
const SAYS = {
  brush: ['Oh, sorry!', 'Permisi…', 'Maaf, I didn’t see you coming.', 'No harm done.'],
  ran: ['Aduh! Look where you’re going!', 'Hey! Easy!', 'Hey, pelan-pelan!', 'Oh! You scared me!'],
  again: ['Again? Are you doing it on purpose?', 'That’s twice now.', 'Will you watch what you’re doing!'],
  enough: ['Right, that’s enough now!', 'What’s the matter with you? Leave me alone!', 'Step back. I’m not laughing any more.'],
  shy: ['Please… let me through.', 'I don’t want any trouble.', 'All right, all right, I’m going.'],
  pass: ['Permisi, may I get past?', 'Sorry… I’d like to get past.', 'Excuse me, that’s the way I’m going.'],
  blocks: ['Are you planning to stand there long?', 'The street belongs to everyone, doesn’t it?', 'Fine. I’ll go round, then.'],
  fear: ['Don’t come near me!', 'Easy now… Let’s stay calm.', 'I didn’t do anything!'],
  saw: ['Aduh! They’re fighting!', 'Hey! Stop it, come on!', 'Help! Somebody come!', 'This world has gone mad…'],
};
/// What a feeling is called, beside their name.
export const FEELINGS = { shut: 'not talking to you', fears: 'afraid of you', hunger: 'hungry', thirst: 'thirsty', tired: 'tired', heat: 'too hot', tense: 'wound up', serene: 'at peace', cross: 'angry', upset: 'on edge', afraid: 'wary', moved: 'charmed', glad: 'in a good mood', bright: 'in a very good mood', low: 'not having the best day' };

/// How a push is taken: `heat`: how much they have had already, `run`: whether one was running, `hot`, `shy`: what they are
/// like. Returns { heat, mood, pose, says, long }.
export function taken({ heat = 0, run = false, hot = 0.5, shy = 0.5 }) {
  const now = heat + (run ? 0.5 : 0.22) * (0.7 + 0.6 * hot);
  if (now < 0.55 && !run) return { heat: now, mood: null, pose: null, says: 'brush', long: 0.9 };
  if (now < 0.75) return { heat: now, mood: run ? 'upset' : null, pose: run ? 'startle' : null, says: run ? 'ran' : 'again', long: 1 };
  if (now < 1.15) return { heat: now, mood: 'upset', pose: run ? 'startle' : 'argue', says: 'again', long: 1.8 };
  return shy > hot ? { heat: now, mood: 'afraid', pose: 'plead', says: 'shy', long: 2.6 } : { heat: now, mood: 'cross', pose: 'argue', says: 'enough', long: 3 };
}

export class Manners {
  constructor(story, dice = Math.random) { this.story = story; this.dice = dice; this.minds = new Map(); this.quiet = 0; }
  reset() { this.minds.clear(); this.quiet = 0; }

  mind(key) { let m = this.minds.get(key); if (!m) { if (this.minds.size > 120) this.minds.delete(this.minds.keys().next().value); this.minds.set(key, m = { heat: 0, mood: null, till: 0, cool: 0, wait: 0, blocks: 0, pose: null, since: 0, ends: 0, back: [0, 0], says: null, hot: own(key, 21), shy: own(key, 22) }); } return m; }
  get now() { return this.story.now / 1000; }

  /// `p` does something about it for `long` seconds, says a word, and feels that way for a while.
  react(p, m, { mood = null, pose = null, says = null, long = 1.2 }) {
    const t = this.now; m.cool = t + long + 0.6; if (mood) { m.mood = mood; m.till = t + (mood === 'afraid' ? FEAR : 25); }
    if (pose) { m.pose = pose; m.since = t; m.ends = t + long; p.stops = this.story.now + long * 1000; }
    if (says && (t > this.quiet || mood)) { const list = SAYS[says]; m.says = { text: list[Math.floor(this.dice() * list.length)], until: this.story.now + 1900 + long * 400 }; this.quiet = t + 1.2; }
  }
  /// A step back from (x, z).
  recoil(p, m, x, z, by) { const dx = p.at.x - x, dz = p.at.z - z, d = Math.hypot(dx, dz) || 1; m.back = [dx / d * by, dz / d * by]; }

  /// Somebody fights at (x, z): those near start; if it is the visitor, they will keep away for a while.
  heard(kind, x, z) {
    if (kind !== 'fight') return;
    const st = this.story, yours = !!st.together?.scuffle.now; let one = false;
    for (const p of st.stage?.company?.passers || []) {
      const d = Math.hypot(p.at.x - x, p.at.z - z); if (d > 13 || p.key === st.together?.key) continue;
      const m = this.mind(p.key), t = this.now; if (yours) { m.mood = 'afraid'; m.till = t + FEAR; }
      if (t < m.cool) continue;
      this.react(p, m, { pose: d < 7 && this.still(p) ? 'startle' : null, says: one ? null : 'saw', long: 0.9 }); one = true;
    }
  }
  /// Whether they may stop for it: those of the street who go on by themselves only turn their heads.
  still(p) { return !p.duty || p.state !== 'walk' && p.state !== 'run' && p.state !== 'ride' && !p.more?.seat && !p.more?.sits; }

  step(dt) {
    const st = this.story, s = st.s, t = this.now, run = st.drive?.riding ? 0 : st.speed || 0, dx = Math.sin(st.heading), dz = -Math.cos(st.heading), held = st.kept;
    for (const p of st.stage?.company?.passers || []) {
      const ax = p.at.x - s.x, az = p.at.z - s.z, d = Math.hypot(ax, az); if (d > 7 && !this.minds.has(p.key)) continue;
      const m = this.mind(p.key); m.heat = Math.max(0, m.heat - dt * 0.02); if (m.mood && t > m.till) m.mood = null; if (m.pose && t > m.ends) m.pose = null;
      const [bx, bz] = m.back; if (bx || bz) { const k = Math.min(1, dt * 7), x = p.at.x + bx * k, z = p.at.z + bz * k; if (st.open(x, z)) { p.at.x = x; p.at.z = z; } m.back = Math.hypot(bx, bz) < 0.02 ? [0, 0] : [bx * (1 - k), bz * (1 - k)]; }
      if (d > 7 || p.key === held || p.more?.seat || p.done === 'gone' || st.talking || st.together?.busy || st.drunk?.down) { m.wait = 0; continue; }
      const towards = d > 0.05 ? (ax * dx + az * dz) / d : 0;
      if (m.pose && !SIGNS.has(m.pose) && this.still(p)) p.at.heading += clamp(bend(Math.atan2(-ax, az) - p.at.heading), -7 * dt, 7 * dt);
      if (t < m.cool) continue;
      if (m.mood === 'afraid' && d < 2.6 && (run > 0.3 && towards > 0.6 || d < 1.5)) { this.react(p, m, { mood: 'afraid', pose: this.still(p) ? 'plead' : null, says: 'fear', long: 2.2 }); this.recoil(p, m, s.x, s.z, 0.7); continue; }
      if (d < (run > RUNS ? TOUCH + 0.25 : TOUCH) && run > 0.35 && towards > 0.62) {
        const how = taken({ heat: m.heat, run: run > RUNS, hot: m.hot, shy: m.shy }); m.heat = how.heat; if (!this.still(p)) how.pose = null; this.react(p, m, how); this.recoil(p, m, s.x, s.z, run > RUNS ? 0.5 : 0.22);
        st.bonds?.touch(p.key.replace(/[^a-z0-9.]/g, ''), 'bump'); if (how.pose === 'startle') st.sound?.play('thud', 0, 0.35); if (how.mood === 'cross' || how.pose === 'startle' && m.heat > 0.7) st.uproar?.raise({ x: p.at.x, z: p.at.z, level: m.heat > 1.5 ? 2 : 1, why: 'bump', who: p.key }); continue;
      }
      // one stands where they were going
      if (p.held && !(p.round > st.now)) { m.wait += dt; if (m.wait > WAITS) { m.wait = 0; m.blocks++; m.heat += 0.15; p.round = st.now + 6000; this.react(p, m, { mood: m.blocks > 2 ? 'upset' : null, pose: null, says: m.blocks > 1 ? 'blocks' : 'pass', long: 1.4 }); } } else m.wait = Math.max(0, m.wait - dt * 0.5);
    }
  }

  /// What it does to the way they are drawn: laid over what they were doing.
  over(p) {
    const m = this.minds.get(p.key); if (!m) return null; const t = this.now, you = this.story.s, near = Math.hypot(p.at.x - you.x, p.at.z - you.z) < 9;
    if (m.pose && t < m.ends) return p.state === 'walk' && SIGNS.has(m.pose) ? null : { state: m.pose, phase: t - m.since, pace: 1, gaze: SIGNS.has(m.pose) ? null : you, smile: 0, hold: null };
    return m.mood && near ? { gaze: you, smile: m.mood === 'moved' ? 0.7 : 0 } : null;
  }

  /// A song, and the hands that come together for it: whoever stands or sits there with nothing in them.
  listen(actors) {
    const st = this.story, song = st.together?.song, praise = song?.cheered; if (!song?.on && !praise) return;
    const you = st.s, t = this.now;
    for (const a of actors) {
      if (!a.npc || a.seat || a.on || a.tilt || a.load || a.dance) continue; const d = Math.hypot(a.x - you.x, a.z - you.z); if (d > 15 || d < 0.3) continue;
      const calm = a.state === 'idle' || a.state === 'listen' || a.state === 'sit' || a.state === 'talk'; if (!calm) continue;
      a.gaze ??= you; a.smile = Math.max(a.smile ?? 0, praise ? 0.85 : 0.5);
      const id = a.npc.id || ''; if (praise && !a.hold && claps(own(id, 5), d, praise.how)) { a.state = 'clap'; a.phase = t + own(id, 6); }
    }
  }

  voices() { const now = this.story.now; return (this.story.stage?.company?.passers || []).flatMap(p => { const m = this.minds.get(p.key); if (this.story.uproar?.of.has(p.key)) return []; return m?.says && m.says.until > now ? [{ text: m.says.text, x: p.at.x, z: p.at.z }] : []; }); }

  /// How somebody feels at this moment, in a few words; '' when there is nothing to say of it.
  feeling(who, key) {
    const m = this.minds.get(key); if (m?.mood && this.now < m.till) return FEELINGS[m.mood];
    const { inner } = this.story, mind = who.live?.mind || inner?.all.get(who.id); if (mind?.shut > inner?.clock) return FEELINGS.shut; if (inner?.tie(who.id).fear > 34) return FEELINGS.fears;
    const regard = this.story.bonds?.regard(who.id) ?? 0; if (regard < -25) return FEELINGS[own(who.id, 22) > 0.5 ? 'afraid' : 'cross'];
    if (!mind) return ''; const lack = mind.lack?.[0]; if (lack) return FEELINGS[lack];
    return { glow: mind.v > 0.6 ? FEELINGS.bright : FEELINGS.glad, serene: FEELINGS.serene, tense: FEELINGS.tense, low: FEELINGS.low, even: '' }[mind.mood];
  }
}
