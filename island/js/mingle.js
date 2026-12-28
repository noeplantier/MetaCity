// Island Story: the people of the street are not alone in it. Two who pass each other nod, or put their palms together; some know each
// other, stop, and stand talking for a while, one hand going, the other laughing; somebody asks the way and is shown it;
// two friends stop for a picture. It is laid over what they were doing, and they go on from where they were.

import { own } from './counterpart.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), bend = a => Math.atan2(Math.sin(a), Math.cos(a));
const NEAR = 2.3, REACH = 60, MOST = 5;                  // metres between two who meet; from the visitor; how many pairs at once
/// How it goes: for how long, what each does in turn, and how likely it is (locals among themselves, others).
export const MEETS = {
  chat: { long: [9, 24], a: ['talk', 'listen', 'laugh', 'argue'], b: ['listen', 'talk', 'laugh', 'listen'], likely: [0.34, 0.2] },
  greet: { long: [2.4, 3.2], a: ['greet'], b: ['greet'], likely: [0.3, 0.04] },
  way: { long: [8, 13], a: ['listen', 'signal', 'listen'], b: ['signal', 'talk', 'signal'], likely: [0.06, 0.16] },
  picture: { long: [5, 8], a: ['photo', 'photo', 'laugh'], b: ['hail', 'cheer', 'laugh'], likely: [0.02, 0.1] },
};

export class Mingle {
  constructor(story, dice = Math.random) { this.story = story; this.dice = dice; this.pairs = []; this.met = new Map(); this.next = 0; }
  reset() { this.pairs = []; this.met.clear(); }

  /// Every frame: `actors` as they are about to be drawn; those of the street are in `company.met`.
  step(dt, actors) {
    const st = this.story, t = st.now / 1000, met = st.stage?.company?.met; if (!met) return;
    if (t > this.next) { this.next = t + 0.35; this.look(actors, t, met); }
    if (!this.pairs.length) return;
    const by = new Map(actors.filter(a => a.npc).map(a => [a.npc.id, a]));
    this.pairs = this.pairs.filter(p => {
      const a = by.get(p.a), b = by.get(p.b), over = t > p.till || !a || !b || st.uproar?.of.has(p.a) || st.uproar?.of.has(p.b) || a.fall || b.fall || st.kept === p.a || st.kept === p.b; if (over) return false;
      const M = MEETS[p.kind], turn = Math.floor((t - p.since) / p.beat), going = t - p.since;
      for (const [me, other, list, key] of [[a, b, M.a, p.a], [b, a, M.b, p.b]]) {
        const w = met.get(key); if (!w?.at) continue; w.stops = st.now + 300; st.stage.company.holds?.(w, 0.5);
        const face = Math.atan2(other.x - me.x, -(other.z - me.z)), gap = Math.hypot(other.x - me.x, other.z - me.z); w.at.heading += clamp(bend(face - w.at.heading), -4.5 * dt, 4.5 * dt);
        if (gap > p.gap + 0.12 && going < 4) { const step = Math.min(0.55 * dt, (gap - p.gap) / 2), x = w.at.x + Math.sin(face) * step, z = w.at.z - Math.cos(face) * step; if (st.open(x, z)) { w.at.x = x; w.at.z = z; } }
        const state = list[turn % list.length]; Object.assign(me, { state, clip: 'idle', heading: w.at.heading, phase: (t - p.since) - turn * p.beat, gaze: { x: other.x, z: other.z, tall: other.npc.tone?.tall }, smile: state === 'laugh' ? 0.9 : 0.45, hold: state === 'photo' ? 'hold_phone' : null, hail: 0 });
        me.feel = { joy: state === 'laugh' ? 0.9 : 0.35, tender: 0.2 };
      }
      return true;
    });
  }

  look(actors, t, met) {
    const st = this.story; if (this.pairs.length >= MOST || st.uproar?.loud > 0.5) return;
    const list = actors.filter(a => a.npc?.stranger && a.state === 'walk' && !a.load && !a.sits && !a.hold && met.get(a.npc.id)?.at && !this.pairs.some(p => p.a === a.npc.id || p.b === a.npc.id) && Math.hypot(a.x - st.s.x, a.z - st.s.z) < REACH);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j]; if (Math.hypot(a.x - b.x, a.z - b.z) > NEAR) continue;
      const key = a.npc.id < b.npc.id ? a.npc.id + b.npc.id : b.npc.id + a.npc.id; if (this.met.get(key) > t) continue; this.met.set(key, t + 70 + 60 * this.dice()); if (this.met.size > 300) this.met.delete(this.met.keys().next().value);
      const guests = (a.npc.tone?.visitor ? 1 : 0) + (b.npc.tone?.visitor ? 1 : 0); let roll = this.dice();
      for (const [kind, m] of Object.entries(MEETS)) {
        const p = kind === 'way' && guests !== 1 ? 0 : m.likely[guests ? 1 : 0]; roll -= p; if (roll > 0) continue;
        if (st.w.streets?.road?.(a.x, a.z) > 0.4) break;                 // nobody stops to chat in the middle of the road
        const first = guests === 1 && a.npc.tone?.visitor || own(key, 3) < 0.5; this.pairs.push({ a: (first ? a : b).npc.id, b: (first ? b : a).npc.id, kind, since: t, till: t + m.long[0] + (m.long[1] - m.long[0]) * this.dice(), beat: 2.6 + this.dice(), gap: kind === 'greet' ? 1.3 : kind === 'picture' ? 1.9 : 0.95 }); return;
      }
    }
  }
}
