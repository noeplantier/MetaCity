// Island Story: a billiard table one really plays on. Ten balls roll, slow down on the cloth, come off the cushions, knock one
// another on and drop; one aims, lets the strength rise and fall, and strikes. All of it is reckoned on the table itself: p
// along its length, q across, in metres from its middle; haunts.js puts it in the room and draws it.

import { lump, rod } from './refine.js';
import { model } from './activities.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const BALL = 0.029, LONG = 1.1, WIDE = 0.539, HIGH = 0.829;        // a ball; how far its cushions are from the middle; how high a ball's own middle is
export const POCKETS = [-1, 0, 1].flatMap(i => [-1, 1].map(j => [i * 1.112, j * (i ? 0.551 : 0.574)]));
const DROP = 0.074, SLOW = 0.2, DRAG = 0.42, BOUNCE = 0.78, KNOCK = 0.95, STEP = 1 / 240;
export const HARDEST = 4.4, SHOTS = 12;

/// The balls as a game begins: the white one, then nine in a diamond.
export function rack() {
  const balls = [{ n: 0, p: 0.55, q: 0, vp: 0, vq: 0, in: false }], d = BALL * 2.02; let n = 1;
  for (const [row, many] of [1, 2, 3, 2, 1].entries()) for (let k = 0; k < many; k++) balls.push({ n: n++, p: -0.42 - row * d * 0.87, q: (k - (many - 1) / 2) * d, vp: 0, vq: 0, in: false });
  return balls;
}
export const rolling = balls => balls.some(b => !b.in && (b.vp || b.vq));
/// The white one is struck towards `a` (0 along p, a quarter turn along q), `force` from 0 to 1.
export function strike(balls, a, force) { const v = 0.35 + (HARDEST - 0.35) * clamp(force, 0, 1) ** 1.4; balls[0].vp = Math.cos(a) * v; balls[0].vq = Math.sin(a) * v; }

/// Lets them roll for `dt` seconds. Answers what was heard: [{ what: 'click'|'cushion'|'pot', n, hard }].
export function roll(balls, dt) {
  const heard = [];
  for (let left = Math.min(dt, 0.1); left > 1e-6; left -= STEP) {
    const h = Math.min(left, STEP);
    for (const b of balls) if (!b.in && (b.vp || b.vq)) {
      const v = Math.hypot(b.vp, b.vq), to = Math.max(0, v - (SLOW + DRAG * v) * h); if (to < 0.012) { b.vp = b.vq = 0; continue; }
      b.vp *= to / v; b.vq *= to / v; b.p += b.vp * h; b.q += b.vq * h;
      const hole = POCKETS.find(([p, q]) => Math.hypot(b.p - p, b.q - q) < DROP); if (hole) { b.in = true; b.vp = b.vq = 0; heard.push({ what: 'pot', n: b.n, hard: v }); continue; }
      const mouth = POCKETS.some(([p, q]) => Math.hypot(b.p - p, b.q - q) < DROP * 1.35), lp = LONG - BALL, lq = WIDE - BALL;
      if (!mouth) { if (Math.abs(b.p) > lp) { b.p = Math.sign(b.p) * lp; b.vp *= -BOUNCE; heard.push({ what: 'cushion', n: b.n, hard: v }); } if (Math.abs(b.q) > lq) { b.q = Math.sign(b.q) * lq; b.vq *= -BOUNCE; heard.push({ what: 'cushion', n: b.n, hard: v }); } }
      else { b.p = clamp(b.p, -1.13, 1.13); b.q = clamp(b.q, -0.59, 0.59); }
    }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j]; if (a.in || b.in) continue; const dp = b.p - a.p, dq = b.q - a.q, d = Math.hypot(dp, dq); if (d >= BALL * 2 || !d) continue;
      const np = dp / d, nq = dq / d, over = (BALL * 2 - d) / 2; a.p -= np * over; a.q -= nq * over; b.p += np * over; b.q += nq * over;
      const by = (a.vp - b.vp) * np + (a.vq - b.vq) * nq; if (by <= 0) continue; const k = by * (1 + KNOCK) / 2; a.vp -= k * np; a.vq -= k * nq; b.vp += k * np; b.vq += k * nq; heard.push({ what: 'click', n: b.n, hard: by });
    }
  }
  return heard;
}

/// Where the white ball would meet the first thing in its way: { p, q, ball (or null: a cushion), far, on: where that ball would go }.
export function sight(balls, a) {
  const w = balls[0], c = Math.cos(a), s = Math.sin(a); let best = { far: Infinity, ball: null };
  for (const b of balls) { if (b === w || b.in) continue; const dp = b.p - w.p, dq = b.q - w.q, along = dp * c + dq * s, off = Math.abs(dq * c - dp * s); if (along <= 0 || off >= BALL * 2) continue; const far = along - Math.sqrt(4 * BALL * BALL - off * off); if (far < best.far) best = { far: Math.max(0, far), ball: b }; }
  for (const [v, at, lim] of [[c, w.p, LONG - BALL], [s, w.q, WIDE - BALL]]) if (Math.abs(v) > 1e-6) { const far = (Math.sign(v) * lim - at) / v; if (far < best.far) best = { far: Math.max(0, far), ball: null }; }
  const p = w.p + c * best.far, q = w.q + s * best.far; return { ...best, p, q, on: best.ball ? Math.atan2(best.ball.q - q, best.ball.p - p) : null };
}
/// The easiest ball to go for: where one looks when one steps up. The straightest cut into a pocket, near, with nothing between.
export function easiest(balls) {
  const w = balls[0]; let best = null;
  for (const b of balls) if (b !== w && !b.in) for (const [hp, hq] of POCKETS) {
    const to = Math.atan2(hq - b.q, hp - b.p), gp = b.p - Math.cos(to) * BALL * 2, gq = b.q - Math.sin(to) * BALL * 2, a = Math.atan2(gq - w.q, gp - w.p), cut = Math.abs(Math.atan2(Math.sin(to - a), Math.cos(to - a))); if (cut > 1.2 || sight(balls, a).ball !== b) continue;
    const cost = cut * 1.1 + Math.hypot(gp - w.p, gq - w.q) * 0.4 + Math.hypot(hp - b.p, hq - b.q) * 0.6; if (!best || cost < best.cost) best = { a, cost, ball: b };
  }
  if (best) return best.a; const near = balls.filter(b => b !== w && !b.in).sort((a, b) => Math.hypot(a.p - w.p, a.q - w.q) - Math.hypot(b.p - w.p, b.q - w.q))[0]; return near ? Math.atan2(near.q - w.q, near.p - w.p) : Math.PI;
}
/// The white one fell: it comes back to its line, clear of the others.
export function respot(balls) { const w = balls[0]; if (!w.in) return false; w.in = false; w.vp = w.vq = 0; for (const q of [0, 0.12, -0.12, 0.24, -0.24, 0.36, -0.36]) { w.p = 0.55; w.q = q; if (!balls.some(b => b !== w && !b.in && Math.hypot(b.p - w.p, b.q - w.q) < BALL * 2.1)) break; } return true; }

/// Where one stands to strike towards `a`: behind the white ball, off the wood; and where one's chest comes down to.
export function stand(ball, a) {
  const c = -Math.cos(a), s = -Math.sin(a), out = Math.min(c ? (Math.sign(c) * 1.27 - ball.p) / c : Infinity, s ? (Math.sign(s) * 0.7 - ball.q) / s : Infinity), back = Math.max(out + 0.3, 0.78);
  return { p: ball.p + c * back, q: ball.q + s * back, back };
}

const COLOURS = [[0.95, 0.94, 0.9], [0.93, 0.74, 0.16], [0.12, 0.25, 0.62], [0.78, 0.14, 0.12], [0.36, 0.17, 0.46], [0.92, 0.45, 0.12], [0.1, 0.42, 0.24], [0.46, 0.12, 0.13], [0.06, 0.06, 0.07], [0.96, 0.82, 0.3]];
const ball = (colour, n) => () => model([colour, [0.95, 0.94, 0.9]], o => { lump(o, 0, 0, 0, BALL, BALL, BALL, 0, 9, 14); if (n) for (const s of [-1, 1]) lump(o, 0, 0, s * BALL * 0.93, 0.0125, 0.0125, 0.0035, 1, 5, 12); });
const cue = () => model([[0.82, 0.62, 0.36], [0.2, 0.1, 0.06], [0.93, 0.92, 0.88], [0.16, 0.36, 0.66]], o => { rod(o, [[0, 0, -0.014, 0.0055], [0, 0, -0.7, 0.0085]], 0, 8); rod(o, [[0, 0, -0.7, 0.0088], [0, 0, -1.38, 0.0142]], 1, 8); rod(o, [[0, 0, -0.004, 0.0056], [0, 0, -0.014, 0.0056]], 2, 8); rod(o, [[0, 0, 0, 0.005], [0, 0, -0.004, 0.0055]], 3, 8); });      // its tip at the middle, the rest behind
const dot = () => model([[0.98, 0.97, 0.9]], o => lump(o, 0, 0, 0, 0.0055, 0.002, 0.0055, 0, 3, 8));
export const POOL_PROPS = { pool_cue: cue, pool_dot: dot, ...Object.fromEntries(COLOURS.map((c, n) => ['pool_' + n, ball(c, n)])) };
