// Island Story: the hand strays. Walking close by something, one lets the nearer hand go along it: over a wall, on the
// coping of a low one, round a trunk, through the heads of the rice. Nobody asks for it, nothing comes of it, and it lets
// go by itself; hands.js brings the palm there, from here comes where.

const REACH = 0.58, TOPS = [0.72, 1.26], PALM = 1.1;            // how far to the side a hand goes; how high a thing is that one lays it on; how high it goes along a wall
const LONG = 7, REST = 4.5, STAYS = 2.6;                         // seconds it goes along, seconds it does not after that, seconds it stays once one stands still
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, f) => a + (b - a) * f, fract = v => v - Math.floor(v);

// ------------------------------------------------------------------------------------------------ where the rice stands

const hash21 = (x, y) => { let a = fract(x * 0.1031), b = fract(y * 0.1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fract((a + b) * c); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = v => v * v * (3 - 2 * v), f = s(x - i), g = s(y - j); return mix(mix(hash21(i, j), hash21(i + 1, j), f), mix(hash21(i, j + 1), hash21(i + 1, j + 1), f), g); };
/// The field (x, z) lies in, as the ground and the blades have it (renderer.js, RICELIB): how old its rice is, and whether
/// this is one of its banks.
export function paddy(x, z) {
  let u = 0.94 * x + 0.34 * z, v = -0.34 * x + 0.94 * z; u += (noise(x * 0.021, z * 0.021) - 0.5) * 30; v += (noise(x * 0.021 + 37, z * 0.021 + 37) - 0.5) * 30;
  u += hash21(Math.floor(v / 14), 5) * 24; const across = fract(u / 24), along = fract(v / 14);
  return { pick: hash21(Math.floor(u / 24) * 1.7, Math.floor(v / 14) * 1.7), bank: across < 0.035 || along < 0.05 };
}
/// How high it stands there: ripe, green, too low for a hand, or only just planted.
export const stands = pick => (pick >= 0.82 ? 0 : pick >= 0.62 ? 0.86 : pick < 0.34 ? 0.74 : 0);

// ------------------------------------------------------------------------------------------------ what is beside one

/// The point of a box or a round thing (obstacles.js) nearest to (x, z), and how far that is; null from inside it.
export function nearest(o, x, z) {
  const dx = x - o.x, dz = z - o.z;
  if (o.r) { const l = Math.hypot(dx, dz); return l <= o.r ? null : { x: o.x + dx / l * o.r, z: o.z + dz / l * o.r, d: l - o.r }; }
  const a = dx * o.ux + dz * o.uz, b = -dx * o.uz + dz * o.ux, u = clamp(a, -o.hw, o.hw), v = clamp(b, -o.hd, o.hd); if (u === a && v === b) return null;
  return { x: o.x + u * o.ux - v * o.uz, z: o.z + u * o.uz + v * o.ux, d: Math.hypot(a - u, b - v) };
}

export class Brush {
  constructor(story) { this.story = story; this.now = null; this.k = 0; this.t = 0; this.tired = 0; this.still = 0; this.turn = 0; }

  /// What the hand on that side (1 the left one, -1 the right one) would find, a little ahead of the shoulder: the point, which
  /// way it faces there, and what it is.
  beside(side, x, z, heading, ahead = 0.1) {
    const st = this.story, fx = Math.sin(heading), fz = -Math.cos(heading), lx = side * fz, lz = side * -fx, ground = st.w.ground(x, z), px = x + fx * ahead, pz = z + fz * ahead; let best = null;
    for (const o of st.obstacles.near(px, pz)) {
      if (o.leaves || o.rough || o.y > ground + 0.6) continue; const n = nearest(o, px, pz); if (!n || n.d > REACH || (best && n.d >= best.d)) continue;
      const tx = (n.x - px) / n.d, tz = (n.z - pz) / n.d, high = o.y + o.top - ground; if (tx * lx + tz * lz < (o.r ? 0.5 : 0.8) || high < TOPS[0]) continue;
      if (high <= TOPS[1]) { const deep = Math.min(0.07, o.r ? o.r * 0.8 : Math.min(o.hw, o.hd)); best = { d: n.d, x: n.x + tx * deep, y: o.y + o.top, z: n.z + tz * deep, n: [0, 1, 0], what: 'top' }; }
      else if (high > PALM + 0.12) best = { d: n.d, x: n.x, y: ground + PALM, z: n.z, n: [-tx, 0, -tz], what: o.r ? 'trunk' : 'wall' };
    }
    if (!best) {
      const cast = (a, b) => { let from = 0.12; if (st.w.solid(a + lx * from, b + lz * from)) return null; for (let d = 0.2; d < REACH + 0.08; d += 0.08) { if (st.w.solid(a + lx * d, b + lz * d)) { let to = d; for (let i = 0; i < 5; i++) { const m = (from + to) / 2; if (st.w.solid(a + lx * m, b + lz * m)) to = m; else from = m; } return to; } from = d; } return null; };
      const d = cast(px, pz), e = d && d < REACH ? cast(px + fx * 0.14, pz + fz * 0.14) : null;
      if (e && Math.abs(e - d) < 0.14) { const y = ground + PALM, X = px + lx * d, Z = pz + lz * d, ax = fx * 0.14 + lx * (e - d), az = fz * 0.14 + lz * (e - d), l = Math.hypot(ax, az), s = Math.sign(-az * lx + ax * lz) || 1; if (st.w.inside(X + lx * 0.06, y, Z + lz * 0.06)) best = { d, x: X, y, z: Z, n: [az / l * s, 0, -ax / l * s], what: 'wall' }; }
    }
    if (!best) { const X = px + lx * 0.46, Z = pz + lz * 0.46, tall = this.rice(X, Z); if (tall) best = { d: 0.46, x: X, y: st.w.ground(X, Z) + Math.max(0.72, tall * 0.9), z: Z, n: [0, 1, 0], what: 'rice' }; }
    if (best && best.d < 0.36 && best.n[1] === 0 && ahead < 0.2) return this.beside(side, x, z, heading, ahead + 0.36 - best.d + 0.05) || best;       // close to a wall the hand goes ahead, with its elbow bent
    return best;
  }

  /// How high the rice stands at (x, z), 0 where there is none.
  rice(x, z) {
    const st = this.story, r = st.w.renderer?.(), f = r?.field; if (r?.scene?.fields !== 1 || !f?.plain?.(x, z)) return 0;
    const { pick, bank } = paddy(x, z), tall = bank ? 0 : stands(pick); if (!tall) return 0;
    for (const far of [6, 13, 21]) for (let k = 0; k < 10; k++) if (st.w.solid(x + Math.cos(k * 0.628 + far) * far, z + Math.sin(k * 0.628 + far) * far)) return 0;       // between the houses it is grass
    return tall;
  }

  /// Whether one's hands have nothing else to do. `you`: the body one walks in, as it is drawn this frame.
  free(you) { const st = this.story; return !(st.talking || st.acting || st.drive?.riding || st.doors?.act || st.play?.now || st.together?.busy || st.city?.aboard || st.roam?.swims || st.roam?.act || st.pickup?.busy || st.accident?.held || st.running) && !you.hold && !you.cup && !you.at && !you.load && !you.posture; }

  /// Every frame, before the bodies are drawn: leaves `brush` on the visitor's own.
  step(dt, all) {
    const you = all[0], st = this.story; if (!you) return; const walks = you.state === 'walk', ok = (walks || you.state === 'idle' && this.k > 0) && this.free(you); this.still = walks ? 0 : this.still + dt; this.tired = Math.max(0, this.tired - dt);
    let to = null; const h = st.heading, fx = Math.sin(h), fz = -Math.cos(h);
    if (ok && this.now && this.t < LONG && this.still < STAYS) { to = this.beside(this.now.side, you.x, you.z, h); if (to && (to.what !== this.now.what || Math.hypot(to.x - this.now.x, to.y - this.now.y, to.z - this.now.z) > 0.3)) to = null; }
    else if (ok && walks && !this.now && !this.tired && (this.turn = (this.turn + 1) % 6) === 0) for (const side of [1, -1]) { const it = this.beside(side, you.x, you.z, h); if (it && (!to || it.d < to.d)) to = { ...it, side }; }
    if (to) {
      if (!this.now) { this.now = { ...to, on: false }; this.t = 0; this.heard = 0; } this.t += dt; const n = this.now, ease = 1 - Math.exp(-dt * 14);
      // in one's own frame it hardly moves: what goes by goes by under the palm
      const own = p => { const dx = p.x - you.x, dz = p.z - you.z; return [dx * fx + dz * fz, -dx * fz + dz * fx, p.y - st.w.ground(you.x, you.z)]; }, a = n.own ||= own(to), b = own(to); for (let i = 0; i < 3; i++) a[i] += (b[i] - a[i]) * ease; for (let i = 0; i < 3; i++) n.n[i] += (to.n[i] - n.n[i]) * ease;
      n.d = to.d; this.k = Math.min(1, this.k + dt * (n.what === 'trunk' ? 4.5 : 2.6)); this.sound(n, dt);
    } else if (this.now) { this.k -= dt * 3; if (this.k <= 0) { this.k = 0; this.tired = this.t >= LONG ? REST : 0.5; this.now = null; } }
    const n = this.now; if (!n) return; const [a, b, y] = n.own; n.x = you.x + fx * a - fz * b; n.z = you.z + fz * a + fx * b; n.y = y + st.w.ground(you.x, you.z);
    you.brush = { side: n.side, x: n.x, y: n.y, z: n.z, n: n.n, k: this.k * this.k * (3 - 2 * this.k), what: n.what };
  }

  /// The faint noise it makes, and what the palm feels as it lands.
  sound(n, dt) {
    const st = this.story; if (!n.on && this.k > 0.85) { n.on = true; st.hand?.({ on: 'touch', hard: 0.5 }); this.heard = 0; }
    if (!n.on || !st.moving) return; this.heard -= dt; if (this.heard > 0) return; this.heard = n.what === 'rice' ? 0.42 : 0.7; if (n.what === 'rice') st.sound?.rush?.(2700, 0.3, 0.011, 0.6); else st.sound?.rush?.(n.what === 'trunk' ? 620 : 1050, 0.34, 0.006, 0.7);
  }
}
