// Island Story: what passes from hand to hand. To pay somebody one steps up to them, holds the note out, they take it, and
// what was bought comes back the same way; to shake a hand the two palms close on each other. Both people reach for the
// same point between them, so that the hands do meet: nothing is paid across the room.
import { gait } from './characters.js';
import { PASSES } from './gestures.js';

const wrap = v => Math.atan2(Math.sin(v), Math.cos(v)), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const GAP = 1.12, FAR = 1.7, CALL = 4.4;                 // how close one steps up; the most two arms make up for, over a counter; further than that nobody is asked, metres
const PACE = 1.35, LONG = { pay: 1.5, get: 1.5, shake: 2.1 };   // metres a second; how long each lasts, seconds

/// The eye beside two who are close to each other, low, on the side where nothing stands. `was`: where it was; null when both sides are taken.
export function aside(st, o, [ax, az], [bx, bz], { away = 1.75, up = 0.98, on = 0.55, over = 0, first = 1 } = {}) {
  const mx = (ax + bx) / 2, mz = (az + bz) / 2, g = st.w.ground(mx, mz), h = Math.atan2(bx - ax, -(bz - az)), c = Math.cos(h), s = Math.sin(h);
  const shut = (x, z) => st.w.inside?.(x, g + up, z) || st.obstacles?.inside?.(x, g + up, z, 0.14, false);                  // a house, or a wall of a yard
  o.side ||= [first, -first].find(k => [0.45, 0.75, 1, 1.12].every(d => !shut(mx + (c * away * k - s * over) * d, mz + (s * away * k + c * over) * d))) || 0; if (!o.side) return null;
  const eye = [mx + c * away * o.side - s * over, g + up, mz + s * away * o.side + c * over], target = [mx, g + on, mz], was = o.view || { eye: st.pose?.eye || eye, target: st.pose?.target || target }, k = 1 - Math.exp(-(st.dt || 1 / 60) * 5), mix = (p, q) => p.map((v, i) => v + (q[i] - v) * k);
  eye[1] = Math.max(eye[1], st.w.ground(eye[0], eye[2]) + 0.45);
  return o.view = { eye: mix(was.eye, eye), target: mix(was.target, target), near: 0.1, seen: [mx, g + on, mz, 1, 0.4] };       // no leaf before the lens, nor over the hands (wild.js)
}

/// Over the shoulder of whoever stands in `a`, for want of room beside the two of them: a counter between two walls.
export function shoulder(st, o, [ax, az], [bx, bz], { up = 1.72, aim = null, places = [[0.62, 0.62], [0.62, -0.62], [0.3, 0.72], [0.3, -0.72], [0.95, 0.4], [0.95, -0.4]], clear = null } = {}) {
  const g = st.w.ground(ax, az), h = Math.atan2(bx - ax, -(bz - az)), c = Math.cos(h), s = Math.sin(h), at = ([back, side]) => [ax - s * back + c * side, az + c * back + s * side];
  const free = q => [0.35, 0.7, 1].every(d => { const [x, z] = at([q[0] * d, q[1] * d]); return !st.w.inside?.(x, g + up, z) && !st.obstacles?.inside?.(x, g + up, z, 0.12, false); });
  o.over ||= (clear && places.find(q => free(q) && clear(at(q)))) || places.find(free) || 'none'; if (o.over === 'none') return null;
  const [x, z] = at(o.over), eye = [x, g + up, z], target = aim ? aim(eye) : [ax + (bx - ax) * 0.62, g + 1.08, az + (bz - az) * 0.62], was = o.view || { eye: st.pose?.eye || eye, target: st.pose?.target || target }, k = 1 - Math.exp(-(st.dt || 1 / 60) * 5), mix = (p, q) => p.map((v, i) => v + (q[i] - v) * k);
  return o.view = { eye: mix(was.eye, eye), target: mix(was.target, target), near: 0.1, seen: [target[0], target[1], target[2], 1, 0.4] };
}

/// Whoever one talks to, seen as one sees them: their face, from beside one's own shoulder and above what is written.
/// `face`: where their eyes are; `others`: [x, z] of those who had better not stand between. Null from too far, or where nothing leaves room for it.
export function faced(st, o, a, b, face, others = []) {
  const gap = Math.hypot(b[0] - a[0], b[1] - a[1]), tall = typeof innerHeight === 'number' && innerHeight > innerWidth; if (gap < 0.55 || gap > 3.4) return null;
  const g = st.w.ground(a[0], a[1]), side = tall ? 0.36 : 0.44, clear = ([ex, ez]) => others.every(([x, z]) => { const dx = b[0] - ex, dz = b[1] - ez, k = Math.max(0, Math.min(1, ((x - ex) * dx + (z - ez) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ex + dx * k - x, ez + dz * k - z) > 0.42; }), places = [0.66, 0.4, 0.2].flatMap(back => [[back, side], [back, -side]]);
  return shoulder(st, o, a, b, { up: Math.max(1.42, Math.min(1.78, face[1] - g + 0.05)), places, clear, aim: e => [face[0], face[1] - (tall ? 0.15 : 0.12) * Math.hypot(face[0] - e[0], face[1] - e[1], face[2] - e[2]), face[2]] });
}

/// Two people talking business, seen from beside them and above what is written: from further off on a phone held upright.
export function across(st, o, a, b) { const tall = typeof innerHeight === 'number' && innerHeight > innerWidth; return aside(st, o, a, b, tall ? { away: 3.7, up: 1.5, on: 0.3, over: 0.5 } : { away: 2.3, up: 1.45, on: 0.72, over: 0.4 }); }

export class Handover {
  constructor(story) { this.story = story; this.now = null; }

  get on() { return !!this.now; }

  /// `to`: anybody with a place in the world. What one `gives` and `gets` are things to hold (models.js); without either, two hands.
  begin(to, { gives = null, gets = null } = {}) {
    const st = this.story, at = to?.at?.x !== undefined ? to.at : to?.b?.x !== undefined ? to.b : to; if (!at || at.x === undefined || st.drive?.riding || st.play?.now || st.city?.table?.now || st.together?.busy || st.city?.haunts?.now) return false;
    if (Math.hypot(at.x - st.s.x, at.z - st.s.z) > CALL) return false;
    this.now = { at, t: 0, left: gives || gets ? [gives && { kind: 'pay', hold: gives, mine: true }, gets && { kind: 'get', hold: gets, mine: false }].filter(Boolean) : [{ kind: 'shake' }], since: null, still: 0 };
    st.waveUntil = 0; st.w.redraw(); return true;
  }
  stop() { this.now = null; }

  /// One step up to them, then hand to hand. `all`: everybody as they are about to be drawn, the one played first.
  step(dt, all) {
    const n = this.now, st = this.story, s = st.s; if (!n) return; n.t += dt;
    const you = all[0], who = all.slice(1).filter(a => a.npc).reduce((best, a) => { const d = Math.hypot(a.x - n.at.x, a.z - n.at.z); return d < (best ? best.d : 0.9) ? { a, d } : best; }, null)?.a;
    if (!who || st.moving && n.t > 0.3 || st.drive?.riding || n.t > 12 || /^(lie|down|reel|fall|swim)/.test(who.state)) { this.now = null; return; }
    const dx = who.x - s.x, dz = who.z - s.z, d = Math.hypot(dx, dz) || 1e-6, to = Math.atan2(dx, -dz);
    st.heading += clamp(wrap(to - st.heading), -7 * dt, 7 * dt); you.heading = st.heading; who.gaze = { x: s.x, z: s.z }; you.gaze = { x: who.x, z: who.z };
    if (!who.seat && !who.sits && !who.on) { n.face = (n.face ?? who.heading) + clamp(wrap(to + Math.PI - (n.face ?? who.heading)), -5 * dt, 5 * dt); who.heading = n.face; }
    if (n.since === null) {                                     // up to them, as far as the counter lets one
      const way = Math.min(Math.abs(d - GAP), PACE * dt) * Math.sign(d - GAP), x = s.x + dx / d * way, z = s.z + dz / d * way, free = Math.abs(d - GAP) > 0.03 && st.open(x, z);
      if (free) { s.x = you.x = x; s.z = you.z = z; st.phase += Math.abs(way) * gait('walk', st.playerTone, PACE / 1.1).rate; Object.assign(you, { state: 'walk', clip: 'walk', phase: st.phase, pace: PACE / 1.1 }); }
      n.still = free ? 0 : n.still + dt; if (n.still < 0.12 && n.t < 3) return;
      if (d > FAR) { this.now = null; return; }                 // out of reach: nobody holds a hand out into the air
      n.since = n.t; n.i = 0;
    }
    const deed = n.left[n.i], last = LONG[deed.kind], q = n.t - n.since; if (q > last) { n.since += last; if (++n.i >= n.left.length) { this.now = null; return; } n.felt = false; return this.meet(n.left[n.i], n.t - n.since, you, who, n); }
    this.meet(deed, q, you, who, n);
  }

  /// Both of them reach for the point between them.
  meet(deed, q, you, who, n) {
    const st = this.story, g = Math.max(st.w.ground(you.x, you.z), st.w.ground(who.x, who.z)), seated = who.seat || who.sits, shake = deed.kind === 'shake', pump = shake ? 0.026 * Math.sin((q - 0.5) * 11) * clamp((q - 0.5) * 4, 0, 1) * clamp((1.55 - q) * 4, 0, 1) : 0;
    const at = n.point = { x: (you.x + who.x) / 2, y: g + (seated ? 0.92 : 1.07) + pump, z: (you.z + who.z) / 2 }, last = LONG[deed.kind], way = [who.x - you.x, who.z - you.z], much = { state: 'touch', clip: 'idle', at, how: shake ? 'shake' : 'pass', up: at.y - g, last, phase: q, low: undefined, more: null, bag: false };
    const has = mine => (deed.hold && (q < PASSES) === (mine === deed.mine) ? deed.hold : null);
    Object.assign(you, much, { hold: has(true), along: way }); if (!who.on) Object.assign(who, much, { hold: has(false), along: [-way[0], -way[1]] });
    if (q > PASSES && !n.felt) { n.felt = true; st.hand?.({ on: shake ? 'touch' : 'pay', hard: shake ? 0.9 : 1 }); if (deed.kind === 'pay') st.sound?.play?.('coin'); }
  }

  camera() { const n = this.now, s = this.story.s; if (!n || n.since === null) return null; const a = [s.x, s.z], b = [n.at.x, n.at.z]; return n.over ? shoulder(this.story, n, a, b) : aside(this.story, n, a, b, { away: 1.55, up: 1.35, on: 1.12, over: 0.3 }) || shoulder(this.story, n, a, b); }
}
