// Island Story: a hand on a dog's head, or a cat's. One goes up to it, slowly, gets down to its height, and the palm lies on
// its fur and follows it: the point it strokes is on the animal's own skull (kennel.js), wherever it holds it. It ends when
// one gets up, or when the animal has had enough: a cat says so with its tail.
import { gait } from './characters.js';

const wrap = v => Math.atan2(Math.sin(v), Math.cos(v)), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), soft = v => v * v * (3 - 2 * v);
const HEAD = 3, NECK = 2;                                       // bones (dogform.js)
/// On the animal at rest: the top of its skull, and the nape. How far its face is before its middle, and how long it bears a hand.
const FORM = { dog: { crown: [0, 0.716, 0.330], nape: [0, 0.560, 0.150], face: 0.40, bears: 22 }, cat: { crown: [0, 0.600, 0.285], nape: [0, 0.470, 0.110], face: 0.33, bears: 16 } };
const ARM = 0.44, PACE = 1.05, GOOD = 2.4;                      // from one's middle to what one strokes, metres; metres a second; seconds of it that count

/// Where a point of the animal at rest is now, in the world.
export function skin(a, bone, [x, y, z]) {
  const o = a.body?.bones, i = bone * 12, size = a.look?.size || 1;
  if (!o || !o[i + 5]) { const s = Math.sin(a.heading), c = Math.cos(a.heading); return { x: a.x + s * z * size, y: (a.body?.base || 0) + y * size, z: a.z - c * z * size }; }
  return { x: a.x + o[i] * x + o[i + 1] * y + o[i + 2] * z + o[i + 3], y: a.body.base + o[i + 4] * x + o[i + 5] * y + o[i + 6] * z + o[i + 7], z: a.z + o[i + 8] * x + o[i + 9] * y + o[i + 10] * z + o[i + 11] };
}

export class Petting {
  constructor(story, a) {
    this.story = story; this.a = a; this.form = FORM[a.kind] || FORM.dog; this.on = null; this.out = null; this.t = 0; this.done = false; this.at = null; this.view = null;
    const s = story.s, from = Math.atan2(s.x - a.x, -(s.z - a.z)), far = this.form.face * (a.look?.size || 1) + ARM;
    // it turns to whoever comes: from where one is, or a little round it when something stands there
    this.goal = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI].map(k => [a.x + Math.sin(from + k) * far, a.z - Math.cos(from + k) * far]).find(([x, z]) => story.open(x, z)) || [s.x, s.z];
  }
  get near() { return this.on !== null; }
  /// Over: the hand is back.
  get over() { return this.out !== null && this.t - this.out > 0.5; }
  leave() { if (this.out === null) this.out = this.t; if (!this.near) this.out = this.t - 9; }

  /// Answers 'good' once, when it has been stroked long enough to count, and 'enough' when the animal goes.
  step(dt) {
    const st = this.story, s = st.s, a = this.a; this.t += dt;
    if (this.on === null) {
      const dx = this.goal[0] - s.x, dz = this.goal[1] - s.z, d = Math.hypot(dx, dz), way = Math.min(d, PACE * dt); if (d > 1e-4) { s.x += dx / d * way; s.z += dz / d * way; }
      const to = d > 0.25 ? Math.atan2(dx, -dz) : Math.atan2(a.x - s.x, -(a.z - s.z)); st.heading += clamp(wrap(to - st.heading), -7 * dt, 7 * dt); st.phase += way * gait('walk', st.playerTone, PACE / 1.1).rate; this.walks = d > 0.03;
      if (d < 0.03 && Math.abs(wrap(to - st.heading)) < 0.1 || this.t > 4) { this.on = this.t; st.sound?.play?.(a.kind === 'cat' ? 'purr' : 'sniff'); }
      return null;
    }
    const crown = skin(a, HEAD, this.form.crown), nape = skin(a, NECK, this.form.nape), k = this.at ? 1 - Math.exp(-dt * 12) : 1, to = { x: crown.x * 0.7 + nape.x * 0.3, y: crown.y * 0.85 + nape.y * 0.15, z: crown.z * 0.7 + nape.z * 0.3 };
    this.at ||= { ...to }; for (const q of ['x', 'y', 'z']) this.at[q] += (to[q] - this.at[q]) * k; this.along = [nape.x - crown.x, nape.z - crown.z];
    st.heading += clamp(wrap(Math.atan2(this.at.x - s.x, -(this.at.z - s.z)) - st.heading), -3 * dt, 3 * dt);
    const time = this.t - this.on, beat = Math.floor(time * 2.6 / Math.PI); if (time > 0.6 && beat !== this.beat && this.out === null) { this.beat = beat; st.hand?.({ on: 'touch', hard: 0.35 }); if (a.kind === 'cat' && beat % 5 === 4) st.sound?.play?.('purr'); }
    if (this.out !== null) return null;
    if ((a.cross || 0) >= 0.98 || (a.fright || 0) > 0.3 || time > this.form.bears) { this.leave(); return 'enough'; }
    if (!this.done && time > GOOD) { this.done = true; return 'good'; } return null;
  }

  /// How one holds oneself meanwhile: on foot, then down beside it with a hand on its head.
  body() {
    const st = this.story; if (!this.near || !this.at) return { state: this.walks === false ? 'idle' : 'walk', pace: 0.9, phase: st.phase };
    return { state: 'touch', how: 'stroke', phase: this.t - this.on, at: this.at, along: this.along, up: clamp(this.at.y - st.w.ground(st.s.x, st.s.z), 0.12, 1), last: this.out === null ? 1e9 : this.out - this.on + 0.5, gaze: { x: this.a.x, z: this.a.z, y: 0, eye: this.at.y } };
  }

  /// From the side, low, close to the hand.
  camera(now) {
    const st = this.story, a = this.a, s = st.s; if (!this.near || !this.at || this.over) return null; const g = st.w.ground(s.x, s.z), mx = (s.x + a.x) / 2, mz = (s.z + a.z) / 2, h = Math.atan2(a.x - s.x, -(a.z - s.z));
    this.side ||= [1, -1].find(k => [0.8, 1.3, 1.8].every(d => !st.w.inside?.(mx + Math.cos(h) * d * k, g + 0.9, mz + Math.sin(h) * d * k))) || 0; if (!this.side) return null;
    const eye = [mx + Math.cos(h) * 1.75 * this.side - Math.sin(h) * 0.35, g + 0.98, mz + Math.sin(h) * 1.75 * this.side + Math.cos(h) * 0.35], target = [mx, g + 0.55, mz], was = this.view || { eye: st.pose?.eye || eye, target: st.pose?.target || target }, k = 1 - Math.exp(-(st.dt || 1 / 60) * 5), mix = (p, q) => p.map((v, i) => v + (q[i] - v) * k);
    return this.view = { eye: mix(was.eye, eye), target: mix(was.target, target), near: 0.1 };
  }
}
