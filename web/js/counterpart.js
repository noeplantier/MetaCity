// Island Story: whoever the visitor does something with that takes both bodies: a dance, a quarrel. While it lasts their place
// and what their body does are kept here, whoever they are (a neighbour, a regular, a passer-by, someone at work); the rest
// of the game goes on thinking they stand where they were spoken to. Afterwards they walk back there and are let go.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), bend = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (from, to, most) => from + clamp(bend(to - from), -most, most);
/// A number of one's own, 0 to 1, always the same for the same person.
export const own = (id, salt = 0) => { let h = 2166136261 ^ salt; for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

export class Partner {
  /// `p`: one of the neighbours, or somebody from folk.js (`around`).
  constructor(story, p) {
    this.story = story; this.folk = p;
    const who = story.folk.person(p);
    this.id = who.id; this.soul = who.soul; this.live = who.live; this.key = p.key || p.id; this.own = own(who.id);
    const other = p.kind === 'passer' && story.stage?.company?.passers.find(q => q.key === p.key) || null;
    // where the rest of the game keeps them; `roams`: they find their own way on from anywhere, the others are walked back
    this.base = this.live ? this.live.b : other ? other.at : p.kind === 'extra' ? story.stage?.extras?.[+p.key.slice(1)] || null : null;
    this.roams = this.live ? !(this.live.seated > 0) : !!other && !other.home;
    const b = this.live?.b || p; this.x = b.x; this.z = b.z; this.heading = b.heading ?? Math.atan2(story.s.x - b.x, -(story.s.z - b.z)); this.from = [b.x, b.z]; this.faced = this.heading;
    this.phase = b.phase || 0; this.pose = null; this.tilt = null; this.slid = [0, 0]; this.words = null; this.speed = 0;
    this.npc = this.actor();
    if (!this.open(this.x, this.z)) this.stand();
  }

  /// The one the crew draws for them (characters.js knows people by it).
  actor() {
    const st = this.story, p = this.folk;
    if (this.live) return this.live.b === this.live ? this.live.npc : this.live.b;
    if (p.kind === 'extra') return st.stage?.extras?.[+p.key.slice(1)]?.npc || null;
    if (p.kind === 'passer') return p.npc || st.stage?.company?.passers.find(q => q.key === p.key)?.npc || null;
    return p;
  }

  /// Got up from a stool, a bench, behind a counter: beside the visitor, where there is room.
  stand() {
    const s = this.story.s, face = Math.atan2(this.x - s.x, -(this.z - s.z));
    for (const r of [1.1, 0.95, 1.4]) for (const a of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.4, -2.4, 3.1]) { const x = s.x + Math.sin(face + a) * r, z = s.z - Math.cos(face + a) * r; if (this.open(x, z)) { this.x = x; this.z = z; this.heading = face + a + Math.PI; return; } }
  }

  say(text, ms = 2600) { const now = this.story.now; if (this.live) this.live.say?.(text, now, ms); this.words = text ? { text, until: now + ms } : null; }

  open(x, z) { const st = this.story; return st.open(x, z) && !st.crowd.some(n => n !== this.npc && Math.hypot(n.x - x, n.z - z) < 0.5) && Math.hypot(st.s.x - x, st.s.z - z) > 0.55; }

  /// Pushed `by` metres along `at`: they slide back over a moment.
  push([x, z], by) { this.slid = [x * by, z * by]; }
  settle(dt) {
    const [x, z] = this.slid, k = Math.min(1, dt * 7); if (!x && !z) return;
    if (this.open(this.x + x * k, this.z + z * k)) { this.x += x * k; this.z += z * k; }
    this.slid = Math.hypot(x, z) < 0.01 ? [0, 0] : [x * (1 - k), z * (1 - k)];
  }

  show(state, phase = 0, more = null) { this.pose = { state, phase, ...more }; this.tilt = null; this.speed = 0; }
  turn(to, most) { this.heading = turn(this.heading, to, most); }

  /// On the ground: `f` of the way down.
  lie(f, t) { const k = f * f * (3 - 2 * f); this.pose = { state: 'reel', phase: 0.3 + 0.7 * Math.min(1, t) }; this.tilt = { pitch: -1.45 * k, roll: 0.12 * k, y: 0.12 * k }; this.speed = 0; }

  /// A step along `course` at `v` metres a second; false when there is no room.
  go(course, v, dt, faces = true) {
    const x = this.x + Math.sin(course) * v * dt, z = this.z - Math.cos(course) * v * dt;
    if (!this.open(x, z)) return false;
    this.x = x; this.z = z; this.speed = v; this.phase += v * dt * (v > 2.4 ? 2.1 : 4.6);
    if (v > 0.25) { this.pose = { state: v > 2.4 ? 'run' : 'walk', phase: this.phase, pace: v / (v > 2.4 ? 4.6 : 1.1) }; this.tilt = null; }
    if (faces) this.heading = turn(this.heading, course, dt * 8);
    return true;
  }

  /// Off, away from `from`: false once far enough, or with no way out.
  away(dt, from, v) {
    const course = Math.atan2(this.x - from.x, -(this.z - from.z)); if (Math.hypot(this.x - from.x, this.z - from.z) > 15) return false;
    return [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8].some(a => this.go(course + a, v, dt));
  }

  /// The rest of the game follows: a name, a voice, the button are where they are.
  sync() { if (this.base && !this.done) Object.assign(this.base, { x: this.x, z: this.z, heading: this.heading }); }

  /// Back to where they were, on foot; true when they are there, or when it is no use any more. Those who find their own way
  /// (lives.js, the passers-by of crowd.js) go on from wherever they are.
  home(dt, t) {
    const dx = this.from[0] - this.x, dz = this.from[1] - this.z, d = Math.hypot(dx, dz);
    if (this.roams) { if (t > 0.6) return true; this.show('idle', 0); return false; }
    if (d < 0.12 || t > 25) { [this.x, this.z] = this.from; this.heading = this.faced; return true; }
    if (this.go(Math.atan2(dx, -dz), Math.min(1.25, 0.3 + d), dt) || t < 3) return false;
    return true;
  }

  free() { this.done = true; if (this.words) this.words = null; }

  /// Over what the crew would draw.
  cast(a, you) { return { ...a, x: this.x, z: this.z, heading: this.heading, hold: null, load: null, sits: null, seat: null, gear: null, more: null, on: null, y: 0, hail: 0, jolt: null, smile: 0, gaze: this.pose?.state === 'reel' ? null : you, ...(this.pose || { state: 'idle' }), tilt: this.tilt }; }
}
