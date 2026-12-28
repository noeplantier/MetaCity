// Island Story: what a shock is, free of the page. Whether two things on the ground touch, how fast they close in on one
// another along the line of the shock, what that does to someone on foot, on two wheels or at a wheel, and which way they
// go down. Same numbers in, same numbers out: nothing here is left to luck. Who gets hurt by it is accident.js; who gives
// way on the road, priority.js; how a body falls and gets up, falls.js.
//
// A box: { x, z, hx, hz: the way it looks, l, w: half its length and half its width, v: metres a second, m: kilos }.
// A heading h looks along (sin h, -cos h), as everywhere in the story; its right is (-hz, hx).

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const box = (x, z, h, [l, w], v = 0, m = 0) => ({ x, z, hx: Math.sin(h), hz: -Math.cos(h), l, w, v, m });

/// Half of what a box covers along a direction.
const span = (b, ux, uz) => Math.abs(b.hx * ux + b.hz * uz) * b.l + Math.abs(-b.hz * ux + b.hx * uz) * b.w;

/// How deep two boxes stand in one another, and which way `a` leaves `b` soonest: { deep, nx, nz }. Null when apart.
export function meet(a, b) {
  const dx = a.x - b.x, dz = a.z - b.z; let deep = Infinity, nx = 0, nz = 0;
  for (const o of [a, b]) for (let side = 0; side < 2; side++) {
    const ux = side ? -o.hz : o.hx, uz = side ? o.hx : o.hz, d = dx * ux + dz * uz, left = span(a, ux, uz) + span(b, ux, uz) - Math.abs(d);
    if (left <= 0) return null;
    if (left < deep) { deep = left; const s = d < 0 ? -1 : 1; nx = ux * s; nz = uz * s; }
  }
  return { deep, nx, nz };
}

/// The same for someone on their feet, a circle of radius `r`: which way they leave the box, and by how much.
export function touch(b, x, z, r) {
  const dx = x - b.x, dz = z - b.z, a = dx * b.hx + dz * b.hz, c = -dx * b.hz + dz * b.hx;
  let ea = a - clamp(a, -b.l, b.l), ec = c - clamp(c, -b.w, b.w), d = Math.hypot(ea, ec);
  if (d >= r) return null;
  if (d < 1e-6) {                                         // the middle of them is inside: out by the nearest side
    const oa = b.l - Math.abs(a), oc = b.w - Math.abs(c);
    if (oa < oc) { ea = a < 0 ? -1 : 1; ec = 0; d = -oa; } else { ea = 0; ec = c < 0 ? -1 : 1; d = -oc; }
    return { deep: r - d, nx: b.hx * ea - b.hz * ec, nz: b.hz * ea + b.hx * ec };
  }
  return { deep: r - d, nx: (b.hx * ea - b.hz * ec) / d, nz: (b.hz * ea + b.hx * ec) / d };
}

/// The first moment of `dt` seconds at which a moving box touches someone who walks by (ux, uz) metres a second: { t, deep,
/// nx, nz }, or null. In steps of 15 centimetres at most, so that nothing goes through anyone on a slow machine.
export function sweep(b, x, z, r, ux, uz, dt) {
  const far = (Math.abs(b.v) + Math.hypot(ux, uz)) * dt, n = clamp(Math.ceil(far / 0.15), 1, 60);
  for (let i = 0; i <= n; i++) {
    const t = dt * i / n, hit = touch({ ...b, x: b.x + b.hx * b.v * t, z: b.z + b.hz * b.v * t }, x + ux * t, z + uz * t, r);
    if (hit) return { t, ...hit };
  }
  return null;
}

/// Whoever is thrown eases off to nothing in SLIDE seconds: what the speed at the start is to be multiplied by for the metres of
/// this frame, with `left` seconds of it to go. The whole of it is SLIDE / 2, in one frame or in a hundred.
export const SLIDE = 0.77;
export const eases = (left, dt) => { const a = clamp(left, 0, SLIDE), b = Math.max(0, a - dt); return (a * a - b * b) / (2 * SLIDE); };

/// How fast the two close in, metres a second: what the velocity of the other, seen from the one who is struck, has along
/// the way out (nx, nz). Nothing when they already move apart, little when they only brush past.
export const closing = (vx, vz, ux, uz, nx, nz) => Math.max(0, (vx - ux) * nx + (vz - uz) * nz);

/// Kilos, with whoever sits on it. A wall does not give.
export const MASS = { foot: 72, scooter: 185, bike: 86, car: 1250, minibus: 1700, wall: Infinity };

/// From which change of speed (metres a second) one is jostled, goes down (at a wheel: is shaken), is badly hurt; how much
/// it hurts: points = k * speed ^ 1.6, never more than `most`.
export const FRAIL = {
  foot: { from: [0.9, 2.3, 5.4], k: 1.5, most: 38 },
  two: { from: [1.4, 3.9, 8.5], k: 0.75, most: 40 },
  car: { from: [2.6, 6, 11], k: 0.3, most: 28 },
};

/// What a shock does: `who` is struck, `mine` kilos against `theirs`, closing in at `speed`. { level: 0 nothing, 1 jostled,
/// 2 down, 3 badly hurt; shock: the change of speed; hurt: points of health }.
export function weigh(who, speed, mine, theirs) {
  const { from, k, most } = FRAIL[who], shock = speed * (theirs === Infinity ? 1 : theirs / (theirs + mine));
  const level = from.filter(v => shock >= v).length;
  return { level, shock, hurt: level ? clamp(Math.round(k * shock ** 1.6), 1, most) : 0 };
}

/// Which way someone who looks along `heading` goes down when pushed along (px, pz): on their back, on their front, or on
/// a side (1 right, -1 left).
export function fallsTo(heading, px, pz) {
  const ahead = px * Math.sin(heading) - pz * Math.cos(heading), right = px * Math.cos(heading) + pz * Math.sin(heading);
  if (Math.abs(ahead) >= Math.abs(right)) return { way: ahead < 0 ? 'back' : 'front', side: right < 0 ? -1 : 1 };
  return { way: 'side', side: right < 0 ? -1 : 1 };
}

/// The same where there may not be room to lie: of the four ways, the one nearest to the push whose ground is clear; the
/// freest of them when none is. `clear(x, z)`: whether a body can lie at (x, z) metres from the feet.
export function fallsClear(heading, px, pz, clear) {
  const sin = Math.sin(heading), cos = Math.cos(heading), want = fallsTo(heading, px, pz);
  const ways = [['front', 1, sin, -cos], ['back', 1, -sin, cos], ['side', 1, cos, sin], ['side', -1, -cos, -sin]].map(([way, side, x, z]) => {
    let far = 0; while (far < 4 && clear(x * (0.45 + far * 0.42), z * (0.45 + far * 0.42))) far++;
    return { way, side: way === 'side' ? side : want.side, far, with: x * px + z * pz };
  });
  const best = ways.sort((a, b) => b.far - a.far || b.with - a.with)[0]; return { way: best.way, side: best.side };
}

/// How far one is thrown, metres: what is left of the shock slides to a stop.
export const thrown = ({ level, shock }) => (level < 2 ? Math.min(0.35, shock * 0.1) : Math.min(2.6, 0.35 + shock * shock * 0.045));

/// Milliseconds on the ground, by level: lying still, sitting up dazed, getting to one's feet.
export const REST = { 2: { lie: 700, sit: 500, rise: 1700 }, 3: { lie: 1900, sit: 1500, rise: 2100 } };
export const FALL = 560;
export const lasts = level => { const r = REST[level]; return r ? FALL + r.lie + r.sit + r.rise : 0; };

/// How much of the colour is gone `t` milliseconds after a bad shock, 0 to 1: it goes quickly, stays while one lies there,
/// comes back as one sits up. Always less than all of it, never twice: nothing flashes.
export function pall(t, { lie, sit } = REST[3]) {
  if (t < 0) return 0;
  const soft = v => { const u = clamp(v, 0, 1); return u * u * (3 - 2 * u); }, on = FALL + lie;
  return 0.88 * soft(t / 260) * (1 - soft((t - on) / (sit + 700)));
}
