// Island Story: where the camera may stand behind the one played so that something is seen. With one's back to a wall there
// is no room behind: it comes close and looks over a shoulder, on the side that is open. Beside a roof, a gate or a corner
// that would fill the picture it stands a little aside, or nearer.
export const CLOSE = 0.3, SHOULDER = 0.46, SHY = 0.18;         // metres: nearest it comes, how far aside; share of the picture that may be hidden

const COLUMNS = [-0.86, -0.43, 0, 0.43, 0.86], ROWS = [-0.7, 0, 0.7];
const STEPS = [0.14, 0.26, 0.4, 0.6, 0.85, 1.15, 1.5, 2, 2.6, 3.4, 4.4];

/// What share of the picture from `eye` towards `target` is hidden by something nearer than `upTo` metres. `solid(x, y, z)`.
export function hidden(solid, eye, target, upTo, aspect, half) {
  let fx = target[0] - eye[0], fy = target[1] - eye[1], fz = target[2] - eye[2]; const n = Math.hypot(fx, fy, fz) || 1; fx /= n; fy /= n; fz /= n;
  const flat = Math.hypot(fx, fz) || 1e-6, rx = -fz / flat, rz = fx / flat, tall = Math.tan(half), wide = tall * aspect; let hid = 0;
  const sx = -fx / flat * fy, sz = -fz / flat * fy;                                 // up, square to the gaze
  for (const i of COLUMNS) for (const j of ROWS) {
    const a = i * wide, b = j * tall, vx = fx + rx * a + sx * b, vy = fy + flat * b, vz = fz + rz * a + sz * b;
    for (const q of STEPS) { if (q > upTo) break; if (solid(eye[0] + vx * q, eye[1] + vy * q, eye[2] + vz * q)) { hid++; break; } }
  }
  return hid / (COLUMNS.length * ROWS.length);
}

/// Whether something stands between `eye` and the one played, whose chest is at `chest`: 0 to 1, by how much of them it hides.
export function masked(solid, eye, chest) {
  const dx = chest[0] - eye[0], dy = chest[1] - eye[1], dz = chest[2] - eye[2], n = Math.hypot(dx, dz), steps = Math.floor((n - 0.45) / 0.22), rx = -dz / (n || 1) * 0.16, rz = dx / (n || 1) * 0.16; let hid = 0;
  for (const s of [-1, 1]) for (let i = 1; i <= steps; i++) { const k = i * 0.22 / n; if (solid(eye[0] + dx * k + rx * s, eye[1] + dy * k, eye[2] + dz * k + rz * s)) { hid += 0.5; break; } }
  return hid;
}

/// How much one sees of one's own back rather than of the place, from `d` metres behind and `side` metres aside.
const own = (d, aside) => Math.max(0, Math.min(1, (1.1 - d) / 0.7)) * (1 - Math.min(1, Math.abs(aside))) * 0.7;

/// The places worth trying when straight behind is no good: which shoulder, and which part of the room there is.
const TRIES = [[0, 0.6], [0, 0.35], ...[1, -1].flatMap(side => [1, 0.6, 0.35].map(part => [side, part]))];

export class Lens {
  constructor() { this.reset(); }

  reset() { this.side = this.want = 0; this.share = this.part = 1; this.asked = null; this.count = 0; this.left = null; this.best = null; }

  /// How far behind and how far aside the camera stands. `at(d, side)`: { eye, target } there; `room(side)`: how far back there is
  /// room on that side, 0 where one cannot stand aside at all; `solid`; `chest`: that of the one played; `far`: how far it would
  /// like to be; `key`: [x, z, yaw, pitch], looked at again when that has changed. One place is weighed at a time, so no picture waits for it.
  choose({ room, at, solid, chest, far, aspect, half, dt = 1 / 60, key }) {
    const was = this.asked, turned = !was || Math.hypot(key[0] - was[0], key[1] - was[1]) > 0.12 || Math.abs(key[2] - was[2]) > 0.05 || Math.abs(key[3] - was[3]) > 0.05, first = !was || Math.hypot(key[0] - was[0], key[1] - was[1]) > 3;
    const shoulder = SHOULDER * Math.max(0.55, Math.min(1, 0.35 + 0.5 * aspect));                                  // less on an upright phone, or one would be out of the picture
    const weigh = (d, side) => {
      const { eye, target } = at(d, side), share = hidden(solid, eye, target, Math.max(0.9, d * 0.8), aspect, half) + 0.45 * masked(solid, eye, chest);
      const cost = share + own(d, side / shoulder) + 0.07 * Math.abs(side) / shoulder + 0.3 * (1 - d / far) + (side === this.want ? 0 : 0.08); if (!this.best || cost < this.best.cost) this.best = { cost, side, share: d / far }; return share;
    };
    const settle = () => { this.want = this.best.side; this.part = this.best.share; this.left = null; };
    const next = () => { const [way, part] = this.left.shift(), side = way * shoulder, back = room(side); if (back >= CLOSE && (side || back * part > CLOSE * 0.8)) weigh(Math.max(CLOSE, back * part), side); if (!this.left.length) settle(); };
    this.count++;
    if (this.left) next();
    else if (turned && (first || this.count % 5 === 0)) { this.asked = key; this.best = null; const d = room(0); if (weigh(d, 0) > SHY || d < 1.1) this.left = [...TRIES]; else settle(); }
    if (first) { while (this.left) next(); this.side = this.want; this.share = this.part; }                       // somewhere else at once: nothing to glide from
    const ease = (from, to, most) => from + Math.max(-most, Math.min(most, to - from)); this.side = ease(this.side, this.want, dt * 2.4); this.share = ease(this.share, this.part, dt * 1.5);
    return { d: Math.max(CLOSE, Math.min(this.share * far, room(this.side) || CLOSE)), side: this.side };
  }
}
