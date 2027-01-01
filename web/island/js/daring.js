// Island Story: the rules of a daring step (dares.js puts them in the street), as functions of numbers, free of the page.

const wrap = v => Math.atan2(Math.sin(v), Math.cos(v)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const DARES = ['race', 'chase', 'leap', 'sneak'];
export const WAYS = { foot: { r: 3.4, calm: 0.7, word: 'on foot' }, ride: { r: 8, calm: 2, word: 'on two wheels' }, swim: { r: 5, calm: 0.9, word: 'swimming' } };       // how near a flag counts, how still one starts
export const WIDE = 0.56, NOISE = 4.5;                   // radians to either side of a gaze; metres at which a run is heard
const G = 9.8, hop = drop => (drop > 1.5 ? 2.4 : 3.9);      // off a low edge one springs higher

/// A way through points: how long it is, and where one is after `d` metres of it.
export class Course {
  constructor(points) { this.p = points; this.at = [0]; for (let i = 1; i < points.length; i++) this.at.push(this.at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])); }
  get long() { return this.at[this.at.length - 1]; }
  spot(d) {
    const { p, at } = this, far = clamp(d, 0, this.long); let i = 1; while (i < p.length - 1 && at[i] < far) i++;
    const a = p[i - 1], b = p[i], f = (far - at[i - 1]) / (at[i] - at[i - 1] || 1); return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, h: Math.atan2(b[0] - a[0], -(b[1] - a[1])) };
  }
  /// How far along it somebody at (x, z) is, who has the flags up to `gate` behind them.
  done(gate, x, z) { const { p, at } = this; if (gate >= p.length) return this.long; const left = Math.hypot(p[gate][0] - x, p[gate][1] - z); return clamp(at[gate] - left, at[gate - 1] ?? 0, at[gate]); }
}
/// The other one's way through it: off a little faster than they can keep up, a little slower in the middle, and there at `time`.
export const rival = (t, time) => { const u = clamp(t / time, 0, 1); return u + 0.055 * Math.sin(u * Math.PI) * Math.cos(u * 2.2); };
/// The time the other one needs the `tries`th time round: less and less in a hurry, and never by more than a fifth.
export const eased = (time, tries) => time * (1 + 0.05 * clamp(tries - 1, 0, 4));
/// Gold, silver, or there in time.
export const medal = (t, { time, gold }) => (t <= gold ? 'gold' : t <= (gold + time) / 2 ? 'silver' : 'bronze');
/// What is paid on top for it.
export const purse = (pay, m) => Math.round((pay || 40000) * { gold: 1, silver: 0.4, bronze: 0 }[m] / 1000) * 1000;
/// How much of somebody at (x, z) one on watch sees, 0 to 1: `w` { x, z, yaw, swing, reach }, looking from side to side; `t`: the clock.
export const gaze = (w, t) => w.yaw + (w.swing || 0) * Math.sin(t * (w.pace || 0.6) + (w.since || 0));
export function seen(w, t, x, z, { running = false, still = false } = {}) {
  const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz); if (d < 0.9) return 1; if (running && d < NOISE) return 0.9;
  if (d > w.reach || Math.abs(wrap(Math.atan2(dx, -dz) - gaze(w, t))) > WIDE) return 0;
  return (1 - 0.72 * d / w.reach) * (still ? 0.6 : 1);
}
/// Off the rock: how long until one is `drop` metres down, and how high one is `t` seconds after having pushed off.
export const flight = drop => (hop(drop) + Math.sqrt(hop(drop) ** 2 + 2 * G * Math.max(0, drop))) / G;
export const height = (drop, t) => drop + hop(drop) * t - G * t * t / 2;

/// The best times of a place, checked: { errand: { best, medal, tries } }; whatever is odd in them is dropped.
export function records(raw, known) {
  const out = {}; if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, r] of Object.entries(raw)) if (known.has(id) && Number.isFinite(r?.best) && r.best > 1 && r.best < 3600 && ['gold', 'silver', 'bronze'].includes(r.medal)) out[id] = { best: r.best, medal: r.medal, tries: Number.isSafeInteger(r.tries) && r.tries > 0 ? Math.min(r.tries, 9999) : 1 };
  return out;
}

/// Everything wrong with a daring step, as words.
export function checkDare(st) {
  const bad = [], at = p => p && Number.isFinite(p.x) && Number.isFinite(p.z), words = v => typeof v === 'string' && v.trim();
  if (st.type === 'race') {
    if (!WAYS[st.by]) bad.push('a race is on foot, on two wheels or swimming');
    if (!Array.isArray(st.course) || st.course.length < 4 || !st.course.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) return [...bad, 'a race has four flags or more'];
    if (!(st.gold > 0 && st.time > st.gold)) bad.push('a race has a time, and a better one for gold');
    if (!words(st.rival) || !words(st.won) || !words(st.lost)) bad.push('somebody to race, and what they say either way');
  } else if (st.type === 'chase') { if (!at(st.at) || !(st.at.r >= 8)) bad.push('a chase has a place and room around it'); if (!words(st.found)) bad.push('and words for the end'); }
  else if (st.type === 'leap') { if (!at(st.from) || !at(st.to)) bad.push('a leap goes from a place to another'); if (!words(st.found)) bad.push('and words for the end'); }
  else if (st.type === 'sneak') {
    if (!at(st.target) || !(st.target.r > 0) || !at(st.from)) bad.push('one sneaks from a place to another');
    if (!Array.isArray(st.watch) || !st.watch.length || !st.watch.every(w => at(w) && Number.isFinite(w.yaw) && w.reach > 2)) bad.push('somebody keeps watch');
    if (!words(st.found) || !words(st.caught)) bad.push('words for either end');
  }
  return bad;
}
