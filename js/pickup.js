// Island Story: what an errand asks one to pick up, put down, hand over, fill or push. Once near, one steps up to it, turns
// to it, and it counts at the moment the hand really is on it (hands.js); what is heavy, or was put down, stays there. The
// stick gives it up at any time before that (engage.js). Where nobody could step up to it, it counts from where one stands,
// as it does on a vehicle: an errand is never stuck for want of a gesture.
import { FINDS } from './hands.js';
import { LASTS } from './gestures.js';
import { HANDWORK } from './story-quests.js';

const TAU = Math.PI * 2, wrap = v => Math.atan2(Math.sin(v), Math.cos(v)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NEAR = 1.4, PAUSE = 0.5, STAYS = 60;                        // metres at which one sees to it by oneself; seconds one stands within reach of it before going there; metres at which what was left there is forgotten

export class Pickup {
  constructor(story) { this.story = story; this.reset(); }
  reset() { this.stays = []; this.within = 0; this.missed = 0; }

  /// What the step wants held: { name, deed, x, y, z, yaw, w }, or null when it is a place, a view, or drawn flat.
  of(st) {
    const s = this.story, w = FINDS[st?.prop], deed = st?.do || 'take';
    if (st?.type !== 'goto' || !w || !HANDWORK[deed] || !s.stage?.ready || !s.stage.layer.has(st.prop)) return null;
    const { x, z } = st.target, q = { name: st.prop, deed, to: st.to, x, z, y: s.w.ground(x, z), yaw: st.yaw ?? (w.sea ? s.coast.seaward(x, z) : 0.6), w };
    if (deed === 'give' && !this.whom(q)) q.deed = 'put';          // nobody there to take it: it waits for them
    return q;
  }

  /// Within reach of the step's thing: true while this sees to it, false when it simply counts.
  reach(st, d, dt) {
    const s = this.story, q = this.of(st), key = 'step:' + s.quest().id + ':' + s.s.step;
    if (!q || s.drive?.riding || this.missed > 1) { this.missed = 0; return false; }
    if (s.engaged.is('reach')) return true;
    this.within = s.moving ? 0 : this.within + dt;
    if (this.listens() || s.caught || s.engaged.shuns(key, s.now / 1000) || d > NEAR && this.within < PAUSE) return true;
    const whom = q.deed === 'give' && this.whom(q), goal = whom ? this.before(whom) : this.beside(q);
    if (!goal) return false;                                      // no way up to it
    if (q.w.span) q.lane = this.lane(q, goal);
    this.begin(key, q, goal, whom);
    return true;
  }

  /// Whether one stands before somebody who speaks. Having walked on with their last words still on screen, one gets to work:
  /// an errand given a few steps from where it is done would otherwise wait for the box to be closed.
  listens() { const s = this.story, at = s.saidAt; return !!s.talking && !s.remote && !(at && Math.hypot(s.s.x - at[0], s.s.z - at[1]) > 1.2); }

  /// Whoever it is for, when they are there.
  whom(q) { const n = q.to && this.story.crowd.find(p => p.id === q.to); return n && Math.hypot(n.x - q.x, n.z - q.z) < 6 && !(n.life?.seated > 0) ? n : null; }

  begin(key, q, goal, whom) {
    const s = this.story, [state, counts] = HANDWORK[q.deed], { w } = q, slides = q.deed === 'push', from = [s.s.x, s.s.z];
    const at = { name: q.name, x: q.x, y: q.y, z: q.z, yaw: q.yaw }, keeps = q.deed === 'put' || q.deed === 'fill' || slides || q.deed === 'take' && !w.light;
    if (whom && s.lives) whom.life && s.lives.hold?.(whom.life);
    s.engaged.begin({
      kind: 'reach', key, goal, still: true, start: 2.5 + (Math.hypot(goal.x - from[0], goal.z - from[1]) + (w.span ? 2 * (w.span[0] + w.span[1]) : 0)) * 1.2, q, active: LASTS[state], counts,
      ready: () => Math.hypot(goal.x - s.s.x, goal.z - s.s.z) < 0.12 && Math.abs(wrap(goal.face - s.heading)) < 0.12 && s.speed < 0.2,
      other: () => (whom && !s.crowd.includes(whom) ? null : goal), reach: 12, barred: () => s.caught || !!s.drive?.riding,
      begun: () => {
        s.act(state, q.deed === 'give' ? q.name : null, { at: q.deed === 'give' ? null : at, low: w.up, gives: q.deed === 'give', slides });
        if (whom?.life) s.lives.gets(whom.life, q.name);
        if (slides) Object.assign(this, { slid: { at, x: at.x, z: at.z, me: [s.s.x, s.s.z] } });
      },
      done: () => { if (keeps && !this.stays.includes(at)) this.stays.push(at); this.missed = 0; s.advance(); },
      undone: why => { if (why === 'late') this.missed++; if (s.acting?.state === state) s.acting = null; if (this.slid) { Object.assign(at, { x: this.slid.x, z: this.slid.z }); } this.slid = null; },
      after: () => { this.slid = null; },
    }, s.now / 1000);
  }

  /// Where one stands before somebody to hand them something, and the way one faces.
  before(n) {
    const me = this.story.s, d = Math.hypot(me.x - n.x, me.z - n.z) || 1, a0 = Math.atan2((me.x - n.x) / d, -(me.z - n.z) / d);
    for (const k of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9]) { const x = n.x + Math.sin(a0 + k) * 0.96, z = n.z - Math.cos(a0 + k) * 0.96; if (this.clear(x, z)) return { x, z, face: Math.atan2(n.x - x, -(n.z - z)) }; }
    return null;
  }

  /// Where one stands for the thing: free ground beside it (on the sides it is taken from), the nearest to one, with nothing in between.
  beside(q) {
    const { w } = q, s = this.story, me = s.s, c = Math.cos(q.yaw), n = Math.sin(q.yaw), ways = w.from ? w.from.map(([u, v]) => [u * c - v * n, u * n + v * c]).flatMap(([u, v]) => (w.light ? [0, 0.2, -0.2] : [0]).map(a => [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)])) : Array.from({ length: 16 }, (_, k) => [Math.sin(k / 16 * TAU), -Math.cos(k / 16 * TAU)]);
    const all = ways.map(([u, v]) => ({ x: q.x + u * w.gap, z: q.z + v * w.gap })).map(p => ({ ...p, d: Math.hypot(p.x - me.x, p.z - me.z) })).sort((a, b) => a.d - b.d).find(p => (w.span ? s.open(p.x, p.z) : this.clear(p.x, p.z)));
    return all ? { x: all.x, z: all.z, face: Math.atan2(q.x - all.x, -(q.z - all.z)) + (w.aside || 0) } : null;
  }

  /// Whether one gets to (x, z) straight from where one is.
  clear(x, z) {
    const s = this.story, me = s.s, d = Math.hypot(x - me.x, z - me.z), n = Math.max(1, Math.ceil(d / 0.25)), free = (px, pz) => s.open(px, pz, me) && !s.crowd.some(p => Math.hypot(p.x - px, p.z - pz) < 0.6);
    for (let i = 1; i <= n; i++) if (!free(me.x + (x - me.x) * i / n, me.z + (z - me.z) * i / n)) return false;
    return s.open(x, z);
  }

  /// Whether the stick leads elsewhere than to what one is stepping up to, or stands before.
  away({ dx, dz, mag }) {
    const goal = this.story.engaged.now?.what.goal, me = this.story.s; if (!goal || mag < 0.05) return false;
    const x = goal.x - me.x, z = goal.z - me.z, d = Math.hypot(x, z);
    return (d > 0.3 ? (dx * x + dz * z) / d : dx * Math.sin(goal.face) - dz * Math.cos(goal.face)) < -0.25;
  }

  /// Where one goes by oneself for it: { dx, dz, mag, course }, or null when one walks as one likes.
  lead() {
    const e = this.story.engaged.now, goal = e?.phase === 'start' && e.what.goal, me = this.story.s;
    if (!goal) return null;
    const to = this.round(e.what.q, me, goal); if (to !== goal) { const dx = to.x - me.x, dz = to.z - me.z, d = Math.hypot(dx, dz) || 1; return { dx: dx / d, dz: dz / d, mag: 0.95, run: false }; }
    const dx = goal.x - me.x, dz = goal.z - me.z, d = Math.hypot(dx, dz);
    return d > 0.06 ? { dx: dx / d, dz: dz / d, mag: clamp(d / 0.7, 0.25, 0.95), run: false } : { dx: 0, dz: 0, mag: 0, run: false, course: goal.face };
  }

  /// The next point of the way to `goal`: straight to it, or round what lies in between (`span`: half the room it takes across
  /// and along, a boat with its outriggers), on the side and as far out as `lane` says.
  round(q, me, goal) {
    if (!q?.w.span) return goal;
    const c = Math.cos(q.yaw), n = Math.sin(q.yaw), [U, V] = q.w.span, here = p => [(p.x - q.x) * c + (p.z - q.z) * n, (p.z - q.z) * c - (p.x - q.x) * n], there = (u, v) => ({ x: q.x + u * c - v * n, z: q.z + u * n + v * c });
    const through = ([u0, v0], [u1, v1]) => { let a = 0, b = 1; for (const [p, d, half] of [[u0, u1 - u0, U], [v0, v1 - v0, V]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(p) >= half) return false; continue; } const [l, m] = [(-half - p) / d, (half - p) / d]; a = Math.max(a, Math.min(l, m)); b = Math.min(b, Math.max(l, m)); } return a < b; };
    const [u, v] = here(me), lane = q.lane ?? (u < 0 ? -1 : 1) * (U + 0.35), way = Math.sign(lane), end = V + 0.3, beside = Math.abs(v) < V;
    if (!through([u, v], here(goal)) && !(Math.abs(u) > U && Math.abs(v) < V + 0.2)) return goal;
    if (beside && u * way < -U) return there(Math.min(u * way, -U - 0.35) * way, -end);      // on the other side of it: by the front
    if (beside && u * way < Math.abs(lane) - 0.1) return there(lane, v);                    // out from between the outriggers first
    return there(lane, v <= -V && u * way < U ? -end : end);
  }

  /// How far to the side one goes round it: past a palm that grows along the outrigger, or by the other side. Each way is
  /// walked beforehand and the shortest free one kept; undefined when none is.
  lane(q, goal) {
    const me = this.story.s, own = (me.x - q.x) * Math.cos(q.yaw) + (me.z - q.z) * Math.sin(q.yaw) < 0 ? -1 : 1;
    const walked = lane => {
      const p = { x: me.x, z: me.z };
      for (let i = 0; i < 120; i++) {
        const to = this.round({ ...q, lane }, p, goal), dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz), k = Math.min(1, 0.2 / (d || 1)), x = p.x + dx * k, z = p.z + dz * k;
        if (!this.story.open(x, z, p) || this.bump(x, z, p.x, p.z)) return Infinity;
        Object.assign(p, { x, z }); if (Math.hypot(goal.x - x, goal.z - z) < 0.05) return i;
      }
      return Infinity;
    };
    const [best] = [0.35, 0.6, 0.9, 1.6].flatMap(far => [own, -own].map(k => k * (q.w.span[0] + far))).map(lane => ({ lane, far: walked(lane) })).filter(way => way.far < Infinity).sort((a, b) => a.far - b.far);
    return best?.lane;
  }

  /// A boat one helps to push goes, and one goes with it.
  step() {
    const s = this.story, p = this.slid, a = s.acting;
    if (!p) return;
    if (a?.state !== 'heave') { this.slid = null; return; }
    const t = (s.now - a.since) / 1000, f = clamp((t - 0.55) / 1.45, 0, 1), far = 0.75 * f * f * (3 - 2 * f), dx = Math.sin(s.heading), dz = -Math.cos(s.heading);
    Object.assign(p.at, { x: p.x + dx * far, z: p.z + dz * far });
    const x = p.me[0] + dx * far, z = p.me[1] + dz * far; if (s.open(x, z, s.s)) Object.assign(s.s, { x, z });
  }

  /// What is drawn of it when no hand holds it.
  props() {
    const s = this.story, q = this.of(s.quest()?.steps[s.s.step]), held = s.acting?.state === 'heave' ? null : s.acting?.at;
    this.stays = this.stays.filter(p => Math.hypot(p.x - s.s.x, p.z - s.s.z) < STAYS);
    const out = this.stays.filter(p => p !== held);
    if (this.slid && !out.includes(this.slid.at)) out.push(this.slid.at);
    else if (q && (q.deed === 'take' || q.deed === 'fill' || q.deed === 'push') && !(held && held.name === q.name)) out.push({ name: q.name, x: q.x, y: q.y, z: q.z, yaw: q.yaw });      // what is brought there is in the bag until then
    return out;
  }

  /// Whether (x, z) is in the boat one is to push: it stands there like the others.
  bump(x, z, fromX, fromZ) {
    return [...this.stays, this.of(this.story.quest()?.steps[this.story.s.step])].some(p => {
      const hull = p && FINDS[p.name]?.hull; if (!hull) return false;
      const off = (px, pz) => { const dx = px - p.x, dz = pz - p.z, u = dx * Math.cos(p.yaw) + dz * Math.sin(p.yaw), v = -dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw); return Math.hypot(Math.max(0, Math.abs(u) - hull[0]), Math.max(0, Math.abs(v) - hull[1])); };
      return off(x, z) < 0.28 && off(x, z) < off(fromX, fromZ);
    });
  }
}
