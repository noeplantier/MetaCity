// Island Story: what a knock does to a machine, as in life. A slow one leaves a scrape; a faster one stoves the bumper in and
// lets it hang by a corner, puts a lamp out, snaps a mirror off its stalk, stars the windscreen, and then has all of it go
// white and fall in. A scooter that goes down is scraped along the flank it slides on, and leaves the mirror of that side in
// the road. It stays that way until somebody repairs it (drive.js). rides.js draws it; the pieces lie about for a while.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), more = (a, b) => clamp(a + b * (1 - a * 0.55), 0, 1);
export const PARTS = ['front', 'rear', 'left', 'right', 'glass', 'lefty', 'righty', 'lamp'];          // lefty, righty: the mirrors, 0 whole, 1 hanging, 2 gone
export const whole = () => Object.fromEntries(PARTS.map(k => [k, 0]));
export const hurtOf = h => (h ? PARTS.reduce((s, k) => s + (k.endsWith('y') ? h[k] / 2 : h[k]), 0) : 0);
/// The eight numbers the shader takes.
export const pack = h => (h ? PARTS.map(k => h[k]) : [0, 0, 0, 0, 0, 0, 0, 0]);
/// As a saved game keeps it: a string of digits, nothing when it is as new; and back, whatever is in it.
export const written = h => (hurtOf(h) > 0.02 ? PARTS.map(k => (k.endsWith('y') ? h[k] : Math.min(9, Math.round(h[k] * 9)))).join('') : '');
export const read = s => { if (typeof s !== 'string' || !/^\d{8}$/.test(s)) return null; const h = whole(); PARTS.forEach((k, i) => { h[k] = k.endsWith('y') ? Math.min(2, +s[i]) : +s[i] / 9; }); return h; };

/// A knock on `h`. `two`: on two wheels; `ahead`, `right`: from where it came, as a direction seen from the seat; `speed`: how
/// fast the two closed in, metres a second; `soft`: a body rather than metal or stone; `fell`: it went down on that side.
/// Returns what broke just now, in words for the piece that falls: ['bumper', 'mirror left', …].
export function knock(h, { two = false, ahead = 1, right = 0, speed = 0, soft = false, fell = 0 }, dice = Math.random) {
  const out = [], l = Math.hypot(ahead, right) || 1, a = fell ? 0 : ahead / l, r = fell ? 0 : right / l, f = clamp((speed - 1.1) / (two ? 10 : 13), 0, 1) * (soft ? 0.45 : 1), was = { ...h };
  if (f <= 0 && !fell) return out;
  const nose = Math.max(0, a), tail = Math.max(0, -a), flank = Math.abs(r), side = r > 0 ? 'right' : 'left';
  if (nose > 0.35) h.front = more(h.front, (0.16 + 1.15 * f) * nose); if (tail > 0.35) h.rear = more(h.rear, (0.16 + 1.05 * f) * tail);
  if (flank > 0.3) h[side] = more(h[side], (0.22 + 0.95 * f) * flank);
  if (fell) { const s = fell > 0 ? 'right' : 'left'; h[s] = more(h[s], 0.42 + 0.5 * clamp(speed / 12, 0, 1)); }
  const snaps = (s, chance, twice) => { const k = s + 'y'; if (h[k] < 2 && dice() < chance) { h[k] = Math.min(2, h[k] + (dice() < twice ? 2 : 1)); if (h[k] === 2) out.push('mirror ' + s); else out.push('loose ' + s); } };
  if (fell) snaps(fell > 0 ? 'right' : 'left', 0.55 + speed * 0.05, 0.35 + speed * 0.05);
  if (flank > 0.4) snaps(side, 0.25 + 1.6 * f, 0.2 + f); if (nose > 0.6 && f > 0.35) { snaps('left', f * (two ? 0.8 : 0.45), f); snaps('right', f * (two ? 0.8 : 0.45), f); }
  if (nose > 0.5 && h.front > 0.38 && h.lamp < 1) { h.lamp = clamp(h.lamp + 0.4 + f, 0, 1); if (h.lamp > 0.7 && was.lamp <= 0.7) out.push('lamp'); }
  if (nose > 0.45 && (f > 0.34 || soft && speed > 8)) { h.glass = more(h.glass, soft ? 0.45 : 0.25 + f * 1.05); if (h.glass > 0.72 && was.glass <= 0.72) out.push('windscreen'); else if (was.glass < 0.1) out.push('crack'); }
  if (h.front > 0.55 && was.front <= 0.55) out.push(two ? 'fairing' : 'bumper'); if (h.rear > 0.55 && was.rear <= 0.55) out.push(two ? 'tail' : 'rear bumper');
  for (const s of ['left', 'right']) if (h[s] > 0.6 && was[s] <= 0.6) out.push(s + ' flank');
  return out;
}

const SAID = { bumper: 'the front bumper is hanging off', fairing: 'the front fairing is split', 'rear bumper': 'the rear bumper is stoved in', tail: 'the tail is cracked', lamp: 'the headlight is out', windscreen: 'the windscreen has shattered', crack: 'the windscreen is cracked', 'left flank': 'the left side is torn open', 'right flank': 'the right side is torn open' };
/// One line of it, for the one who did it.
export function told(broken) {
  const m = broken.filter(k => /^mirror/.test(k)).map(k => k.slice(7)), list = [...(m.length === 2 ? ['both mirrors are gone'] : m.map(s => `the ${s} mirror has snapped off`)), ...broken.filter(k => /^loose/.test(k)).slice(0, 1).map(k => `the ${k.slice(6)} mirror is dangling`), ...broken.flatMap(k => SAID[k] || [])].slice(0, 3);
  if (!list.length) return ''; const s = list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list.at(-1) : list[0]; return s[0].toUpperCase() + s.slice(1);
}
/// What a workshop by the road asks for all of it, in thousands of rupiah.
export const cost = (h, two) => { if (hurtOf(h) < 0.05) return 0; const k = two ? { front: 95, rear: 60, left: 70, right: 70, glass: 40, lefty: 18, righty: 18, lamp: 45 } : { front: 420, rear: 340, left: 260, right: 260, glass: 480, lefty: 60, righty: 60, lamp: 140 }; return Math.max(15, Math.round(PARTS.reduce((s, p) => s + k[p] * h[p], 0) / 5) * 5); };
/// How it drives then: which way it pulls, how fast it still goes.
export const limps = h => (h ? { pull: h.front > 0.5 ? (h.left >= h.right ? -1 : 1) * 0.10 * (h.front - 0.4) : 0, fast: 1 - 0.28 * clamp((h.front - 0.6) / 0.4, 0, 1) } : { pull: 0, fast: 1 });

// ------------------------------------------------------------------------------------------------ the pieces
export const GLASS = 0, PLASTIC = 1, STEEL = 2, MOST = 220, LIES = 260;            // kinds; how many at once; seconds on the ground
const BITS = { windscreen: [[GLASS, 46, 0.026, 0.02]], crack: [[GLASS, 5, 0.016, 0.012]], lamp: [[GLASS, 12, 0.03, 0.02], [PLASTIC, 2, 0.07, 0.04]], bumper: [[PLASTIC, 7, 0.09, 0.035], [STEEL, 2, 0.16, 0.03]], fairing: [[PLASTIC, 9, 0.07, 0.03]], 'rear bumper': [[PLASTIC, 6, 0.09, 0.035]], tail: [[PLASTIC, 5, 0.08, 0.05], [GLASS, 6, 0.024, 0.02]], 'left flank': [[PLASTIC, 5, 0.10, 0.05]], 'right flank': [[PLASTIC, 5, 0.10, 0.05]], 'mirror left': [[STEEL, 1, 0.11, 0.07], [GLASS, 7, 0.024, 0.02]], 'mirror right': [[STEEL, 1, 0.11, 0.07], [GLASS, 7, 0.024, 0.02]] };
/// How a pane is laid out: it flies, bounces once or twice, slides, lies there.
export class Shards {
  constructor(dice = Math.random) { this.list = []; this.dice = dice; this.moving = 0; }
  /// `broken` as knock() gave it, from (x, y, z), carried along at (vx, vz); `paint`: [r, g, b].
  burst(broken, { x, y, z, vx = 0, vz = 0, paint = [0.5, 0.5, 0.5], now = 0 }) {
    const d = this.dice, r = s => (d() * 2 - 1) * s;
    for (const what of broken) for (const [kind, n, long, wide] of BITS[what] || []) for (let i = 0; i < n; i++) {
      const s = 0.5 + d(), q = d() * 6.283, out = 0.6 + 2.2 * d();
      this.list.push({ kind, x: x + r(0.25), y: y + r(0.2), z: z + r(0.25), vx: vx * (0.45 + 0.4 * d()) + Math.cos(q) * out, vy: 0.8 + 2.6 * d(), vz: vz * (0.45 + 0.4 * d()) + Math.sin(q) * out, h: d() * 6.283, tilt: r(1.5), spin: r(14), turn: r(9), l: long * s, w: wide * (0.6 + 0.8 * d()), paint: kind === PLASTIC ? (d() < 0.55 ? paint : [0.06, 0.06, 0.065]) : kind === STEEL ? [0.1, 0.1, 0.11] : [0.72, 0.8, 0.8], born: now, still: false });
    }
    if (this.list.length > MOST) this.list.splice(0, this.list.length - MOST); this.moving = this.list.filter(b => !b.still).length;
  }
  /// True while something still moves.
  step(dt, now, ground) {
    if (this.list.length && now - this.list[0].born > LIES) this.list = this.list.filter(b => now - b.born < LIES);
    if (!this.moving) return false; this.moving = 0;
    for (const b of this.list) {
      if (b.still) continue; this.moving++; b.vy -= 9.81 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.tilt += b.spin * dt; b.h += b.turn * dt;
      const g = ground(b.x, b.z) + 0.012;
      if (b.y < g) { b.y = g; if (b.vy < -1.1) { b.vy *= -0.28; b.vx *= 0.6; b.vz *= 0.6; b.spin *= 0.5; b.turn *= 0.6; } else { b.vy = 0; const k = Math.max(0, 1 - dt * 7); b.vx *= k; b.vz *= k; b.turn *= k; b.spin = 0; b.tilt = Math.round(b.tilt / Math.PI) * Math.PI + (b.tilt - Math.round(b.tilt / Math.PI) * Math.PI) * Math.max(0, 1 - dt * 14); if (Math.hypot(b.vx, b.vz) < 0.06) b.still = true; } }
    }
    return true;
  }
}
