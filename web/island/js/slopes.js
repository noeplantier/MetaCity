// Island Story: the land goes up and down, and one feels it. A hill is slower to walk up and wears one out, a scooter labours
// on it and runs away down the other side; whatever has wheels lies along the road, on its springs, and drops into its holes.
import { Springs, bump, inHole } from './bumps.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), G = 9.81;

/// Metres up for a metre ahead, from (x, z) towards `h`, measured over `reach` metres to either side.
export function grade(ground, x, z, h, reach = 0.7) {
  const dx = Math.sin(h) * reach, dz = -Math.cos(h) * reach; return (ground(x + dx, z + dz) - ground(x - dx, z - dz)) / (2 * reach);
}

/// How fast one walks on such a slope, 1 on the flat: fastest a little downhill, careful where it is steep.
export const afoot = g => clamp(Math.exp(-2.4 * Math.abs(g + 0.04)) * 1.1, 0.42, 1.08);
/// How far one leans into it, in radians: forward uphill, back on one's heels downhill.
export const leaning = g => clamp(g * 0.55, -0.12, 0.24);
/// What a slope costs whoever walks it at `speed`, as an effort from 0 to 1 (vitals.js).
export const labour = (g, speed) => clamp(Math.max(0, g - 0.03) * speed * 1.7, 0, 0.8);

/// What the slope adds to a vehicle's speed, metres a second squared. Standing with no throttle, the brake is on; and where a
/// machine is too weak for the hill, whoever rides it helps with their feet: it never stops for good.
export function tug(g, v, go, push) {
  if (!g) return 0; if (!go && Math.abs(v) < 0.35) return 0;
  const a = -G * g / Math.hypot(1, g), want = Math.sign(push); return want && a * want < 0 && Math.abs(v) < 1.6 && Math.abs(push + a) < Math.abs(push) && (push + a) * want < 1.1 ? -push + 1.1 * want : a;
}

/// How the vehicle one rides lies on its springs: `m.lie` { y, pitch, roll } over the ground at its middle. `hubs`: how far
/// ahead its front axle is, how far back the other; `side`: half its width, nothing on two wheels. Answers how hard a hole
/// was hit, from 0 to 1.
export class Saddle {
  constructor() { this.springs = new Springs(); this.in = null; }
  step(m, dt, ground, [front, back], side = 0, soft = 2.2) {
    const s = Math.sin(m.h), c = -Math.cos(m.h), base = front - back, at = k => [m.x + s * k, m.z + c * k], [fx, fz] = at(front), [rx, rz] = at(back);
    const mid = ground(m.x, m.z), f = ground(fx, fz), r = ground(rx, rz), bank = side ? Math.atan2(ground(m.x + c * side, m.z - s * side) - ground(m.x - c * side, m.z + s * side), 2 * side) : 0;
    const spring = this.springs; spring.over(bump(fx, fz), bump(rx, rz), base); spring.step(dt, { front: f, rear: r, base, bank, v: 0, soft });
    m.lie = { y: spring.y + (f + (r - f) * front / base - mid), pitch: spring.pitch, roll: spring.roll };
    const hole = inHole(fx, fz), hit = hole && hole.x !== this.in?.x ? clamp(Math.abs(m.v) / 9, 0, 1) * clamp(hole.deep / 0.05, 0.4, 1) : 0; this.in = hole; return hit;
  }
}
/// How something left standing lies on the slope there; worked out again only once it has been moved.
export function rest(o, ground, two, at = o.m || o) {
  const { x, z, h } = at, was = o.lain; if (was && was.x === x && was.z === z && was.h === h) return was;
  const pitch = Math.atan(grade(ground, x, z, h, 0.6)); return o.lain = { x, z, h, y: 0, pitch, roll: two ? 0 : -Math.atan(grade(ground, x, z, h + Math.PI / 2, 0.6)) };
}
