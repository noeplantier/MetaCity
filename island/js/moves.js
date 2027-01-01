// Island Story: how a body dances, and how it holds itself in a quarrel. Postures only, in the joints of characters.js
// (`posture`): who does what, and what comes of it, is in dance.js and scuffle.js. Nothing here is gory or crude.

const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (a, b, v) => { const f = clamp((v - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); };
const both = (p, a, o, e, b = 0, w = 0, h = 0) => { p.al = p.ar = a; p.ol = p.or = o; p.el = p.er = e; p.bl = p.br = b; p.wl = p.wr = w; p.hl = p.hr = h; };

/// The dances: what they are called, how fast (beats a minute), and whether two dance them close together.
/// Joged is the dance one is invited into at village parties; the temple dances are not for anybody to try.
export const DANCES = [
  { id: 'groove', name: 'Easy', bpm: 100 },
  { id: 'club', name: 'Club', bpm: 122 },
  { id: 'joged', name: 'Joged', bpm: 92 },
  { id: 'latin', name: 'Latino', bpm: 96, close: true },
  { id: 'slow', name: 'Slow', bpm: 66, close: true },
];
export const danceOf = id => DANCES.find(d => d.id === id) || DANCES[0];
/// How far into the dance one is at `t` seconds, in radians: a turn is two beats.
export const beat = (id, t) => t * danceOf(id).bpm / 60 * Math.PI;

/// `ph`: from `beat`; `own`: a number of one's own, 0 to 1, for nobody dances quite like the next one.
export function dance(p, id, ph, own = 0.5) {
  const s = sin(ph), c = cos(ph), two = cos(2 * ph), l = Math.max(0, s), r = Math.max(0, -s), big = 0.8 + 0.4 * own;
  p.out = 0.2; p.spread = 0.1;
  if (id === 'legong') {                                  // never a round movement: an accent, a hold, an accent. The eyes and the fingers lead
    const snap = v => Math.tanh(3.2 * sin(v)) / Math.tanh(3.2), slow = snap(ph / 4), q = snap(ph / 2 + 0.6), quick = sin(ph * 4), sink = 0.5 + 0.5 * snap(ph / 2);
    p.kl = 0.6 + 0.22 * sink + 0.14 * slow; p.kr = 0.6 + 0.22 * sink - 0.14 * slow; p.tl = 0.36 + 0.12 * sink + 0.1 * slow; p.tr = 0.36 + 0.12 * sink - 0.1 * slow; p.out = 0.62; p.spread = 0.14;
    p.shift = 0.07 * slow; p.tilt = 0.17 * slow; p.hip = 0.14 * slow; p.side = -0.2 * slow; p.twist = -0.16 * q; p.lean = 0.1;
    p.ol = 1.34 + 0.16 * slow; p.or = 1.34 - 0.16 * slow; p.al = 0.35 + 0.34 * Math.max(0, slow); p.ar = 0.35 + 0.34 * Math.max(0, -slow); p.el = 1.2 + 0.62 * Math.max(0, slow); p.er = 1.2 + 0.62 * Math.max(0, -slow);
    p.hl = -0.95 + 0.12 * quick; p.hr = -0.95 - 0.12 * quick; p.wl = 0.55 * q + 0.1 * quick; p.wr = -0.55 * q + 0.1 * quick; p.turn = 0.34 * snap(ph); p.nod = 0.05 * q; p.bl = p.br = 0;
  } else if (id === 'club') {
    const drive = 0.5 + 0.5 * two;                       // down on the beat
    p.shift = 0.05 * s; p.tilt = 0.06 * s * big; p.hip = 0.12 * s; p.twist = -0.2 * s * big; p.side = -0.06 * s; p.lean = 0.08 + 0.05 * drive; p.nod = 0.1 * drive - 0.05;
    p.kl = 0.24 + 0.3 * drive + 0.35 * r; p.kr = 0.24 + 0.3 * drive + 0.35 * l; p.tl = 0.13 + 0.15 * drive + 0.2 * r; p.tr = 0.13 + 0.15 * drive + 0.2 * l;
    const up = 0.5 + 0.5 * sin(ph / 8 + own * TAU);       // the arms go up for a while, and come down again
    p.ar = 0.95 + 1.55 * up + 0.22 * two; p.er = 1.7 - 0.9 * up + 0.2 * two; p.or = 0.3; p.al = 0.75 + 1.2 * up * own - 0.22 * two; p.el = 1.75 - 0.6 * up * own; p.ol = 0.3; p.wl = p.wr = -0.3;
  } else if (id === 'joged') {                            // low on the knees, elbows out, the wrists and the eyes say the rest
    p.kl = 0.62 + 0.09 * two; p.kr = 0.62 - 0.09 * two; p.tl = 0.36 + 0.05 * two; p.tr = 0.36 - 0.05 * two; p.out = 0.55; p.spread = 0.16;
    p.shift = 0.075 * s; p.tilt = 0.12 * s * big; p.hip = 0.12 * s; p.side = -0.15 * s * big; p.twist = -0.1 * s; p.lean = 0.06;
    p.ol = 1.2 + 0.12 * s; p.or = 1.2 - 0.12 * s; p.al = 0.35 + 0.4 * r; p.ar = 0.35 + 0.4 * l; p.el = 1.35 + 0.35 * r; p.er = 1.35 + 0.35 * l;
    p.wl = 0.7 * sin(ph * 2 + 0.6); p.wr = -0.7 * sin(ph * 2 + 0.6); p.hl = -0.85 + 0.3 * two; p.hr = -0.85 - 0.3 * two; p.turn = 0.3 * sin(ph * 2) * (0.6 + 0.4 * own); p.nod = 0.03 * c;
  } else if (id === 'latin') {                            // a step ahead, a step back, and the hips between
    p.tl = 0.1 + 0.32 * s; p.tr = 0.1 - 0.32 * s; p.kl = 0.2 + 0.32 * Math.max(0, c); p.kr = 0.2 + 0.32 * Math.max(0, -c); p.shift = 0.055 * c; p.tilt = 0.13 * c * big; p.hip = 0.2 * s; p.side = -0.11 * c; p.twist = -0.18 * s;
    both(p, 0.95, 0.26, 1.2, 0.1, -0.2); p.al += 0.1 * s; p.ar -= 0.1 * s; p.nod = -0.04;
  } else if (id === 'slow') {
    p.shift = 0.07 * s; p.tilt = 0.06 * s; p.side = -0.05 * s; p.hip = 0.05 * s; p.kl = 0.1 + 0.16 * r; p.kr = 0.1 + 0.16 * l; p.tl = 0.05 + 0.08 * r; p.tr = 0.05 + 0.08 * l; p.nod = 0.06;
    both(p, 1.02, 0.2, 0.95, 0.1, -0.3);
  } else {                                                // from one foot to the other, the free one tapping
    p.shift = 0.065 * s; p.tilt = 0.07 * s * big; p.hip = 0.09 * s; p.twist = -0.16 * s * big; p.side = -0.07 * s; p.lean = 0.04; p.nod = 0.07 * two;
    p.kl = 0.2 + 0.08 * two + 0.4 * r; p.kr = 0.2 + 0.08 * two + 0.4 * l; p.tl = 0.1 + 0.04 * two + 0.22 * r; p.tr = 0.1 + 0.04 * two + 0.22 * l; p.fl = 0.25 * r; p.fr = 0.25 * l;
    p.al = 0.42 + 0.36 * s * big; p.ar = 0.42 - 0.36 * s * big; p.el = 1.25 + 0.2 * two; p.er = 1.25 - 0.2 * two; p.ol = p.or = 0.24;
  }
  return p;
}

/// Silat: down on one leg, a hand near the ground, and the other leg goes round, flat and fast. `ph`: 0 to 1.
function sweep(p, ph) {
  const low = ease(0, 0.28, ph) * (1 - ease(0.72, 1, ph)), round = ease(0.3, 0.58, ph) * (1 - ease(0.78, 1, ph)), wind = ease(0.06, 0.3, ph) * (1 - ease(0.34, 0.5, ph));
  p.kl = 0.2 + 1.75 * low; p.tl = 0.15 + 1.15 * low; p.fl = 0.25 * low; p.tr = 0.1 + 0.95 * low * round - 0.25 * wind; p.kr = 0.25 + 0.5 * wind - 0.2 * low * round; p.fr = -0.35 * round;
  p.spread = 0.12 + 0.42 * low; p.out = 0.3; p.lean = 0.16 + 0.4 * low; p.hip = -0.5 * wind + 0.85 * round; p.twist = 0.45 * wind - 0.75 * round; p.turn = 0.25 * (wind - round); p.nod = -0.3 * low;
  p.al = 0.7 + 0.35 * low; p.el = 1.5 - 0.95 * low; p.ol = 0.35 + 0.4 * low; p.bl = 0.2; p.ar = 0.55 - 0.9 * round * low; p.er = 1.9 - 1.1 * low * round; p.or = 0.35 + 0.75 * round; p.br = 0.2; p.wl = 0.5 * low; p.wr = -0.3;
}

/// A silat form, slow and exact: [when, left arm, its elbow, out, right arm, its elbow, out, left knee, right knee, left thigh, right thigh, apart, twist, lean, palms].
const FORM = [
  [0.00, 0.72, 2.05, 0.18, 0.72, 2.05, 0.18, 0.05, 0.05, 0.02, 0.02, 0.06, 0, 0.02, 0.2],
  [0.14, 0.25, 0.55, 1.25, 0.25, 0.55, 1.25, 0.62, 0.62, 0.38, 0.38, 0.38, 0, 0.05, -0.9],
  [0.28, 1.45, 0.25, 0.10, 0.20, 2.05, 0.42, 0.85, 0.20, 0.62, -0.35, 0.16, -0.42, 0.10, -1.1],
  [0.42, 0.20, 2.05, 0.42, 1.50, 0.18, 0.08, 0.20, 0.90, -0.35, 0.66, 0.16, 0.48, 0.12, -1.1],
  [0.56, 2.05, 0.95, 0.35, 0.35, 0.60, 0.70, 0.35, 1.55, 0.08, 1.35, 0.06, 0.16, -0.04, -0.5],
  [0.70, 1.10, 1.25, 0.60, 1.10, 1.25, 0.60, 1.15, 1.15, 0.72, 0.72, 0.52, -0.12, 0.10, -1.0],
  [0.84, 0.30, 0.30, 0.95, 1.55, 0.12, 0.06, 0.75, 0.25, 0.52, -0.30, 0.18, 0.36, 0.10, 0.3],
  [1.00, 0.72, 2.05, 0.18, 0.72, 2.05, 0.18, 0.05, 0.05, 0.02, 0.02, 0.06, 0, 0.02, 0.2],
];
function form(p, ph) {
  let i = 0; while (i < FORM.length - 2 && FORM[i + 1][0] <= ph) i++;
  const a = FORM[i], b = FORM[i + 1], f = ease(a[0] + 0.015, b[0] - 0.045, ph), v = a.map((n, k) => n + (b[k] - n) * f);      // it arrives, and is held for an instant
  [, p.al, p.el, p.ol, p.ar, p.er, p.or, p.kl, p.kr, p.tl, p.tr, p.spread, p.twist, p.lean] = v; p.hl = p.hr = v[14]; p.hip = 0.35 * p.twist; p.bl = p.br = 0.1; p.turn = -0.5 * p.twist; p.nod = 0.04; p.out = 0.3;
}

/// What one's body does in a quarrel. `ph`: 0 to 1 through a blow, a shove, a recoil; seconds for what lasts.
export const QUARREL = new Set(['guard', 'jab', 'cross', 'shove', 'sweep', 'form', 'shield', 'reel', 'plead', 'sore']);
/// Seconds each takes, and the moment in it (0 to 1) when it lands.
export const BLOWS = { jab: [0.42, 0.42], cross: [0.55, 0.46], shove: [0.6, 0.4], sweep: [1.05, 0.5] };

function stance(p, t) {                                   // side on, light on the feet, both hands before the chin
  const b = 0.5 + 0.5 * sin(t * 6.4);
  p.tl = 0.34 + 0.05 * b; p.tr = -0.06 + 0.05 * b; p.kl = 0.36 + 0.1 * b; p.kr = 0.4 + 0.1 * b; p.out = 0.22; p.spread = 0.1; p.twist = -0.26; p.hip = -0.12; p.lean = 0.12; p.nod = 0.08; p.turn = 0.24;
  p.al = 0.98 + 0.03 * b; p.el = 1.85; p.ol = 0.14; p.bl = 0.25; p.ar = 0.72 + 0.03 * b; p.er = 2.15; p.or = 0.16; p.br = 0.25; p.wl = p.wr = 0.5;
}

export function quarrel(p, state, ph, t) {
  if (state === 'guard' || BLOWS[state] || state === 'shield') stance(p, t);
  if (state === 'jab' || state === 'cross') {
    const [, hit] = BLOWS[state], back = ease(0, hit * 0.55, ph) * (1 - ease(hit * 0.55, hit, ph)), out = ease(hit * 0.55, hit, ph) * (1 - ease(hit + 0.08, 1, ph)), left = state === 'jab';
    const A = left ? 'al' : 'ar', E = left ? 'el' : 'er', B = left ? 'bl' : 'br';
    p[A] += (1.52 - p[A]) * out - 0.25 * back; p[E] += (0.12 - p[E]) * out; p[B] *= 1 - out;
    p.twist += left ? 0.1 * back - 0.28 * out : 0.62 * out - 0.16 * back; p.hip += left ? 0 : 0.3 * out; p.lean += 0.14 * out; if (!left) { p.tr += 0.2 * out; p.fr = 0.45 * out; }
  } else if (state === 'shove') {
    const [, hit] = BLOWS.shove, back = ease(0, hit * 0.5, ph) * (1 - ease(hit * 0.5, hit, ph)), out = ease(hit * 0.5, hit, ph) * (1 - ease(hit + 0.15, 1, ph));
    p.twist = p.hip = p.turn = 0; both(p, 0.95 - 0.35 * back + 0.5 * out, 0.12, 1.75 + 0.2 * back - 1.55 * out, 0.1, 0, -1.1); p.lean = 0.08 - 0.08 * back + 0.32 * out; p.tl = 0.3 + 0.2 * out; p.kl = 0.35 + 0.2 * out;
  } else if (state === 'sweep') sweep(p, ph);
  else if (state === 'form') form(p, ph);
  else if (state === 'shield') {                          // the forearms up before the face, the chin down
    p.al = 1.35; p.ar = 1.28; p.el = 2.2; p.er = 2.25; p.bl = p.br = 0.45; p.ol = p.or = 0.02; p.nod = 0.32; p.lean = 0.2; p.kl += 0.14; p.kr += 0.14; p.tl += 0.08; p.tr += 0.08;
  } else if (state === 'reel') {                          // caught: the chest and the head go back, a foot behind
    const k = ease(0, 0.18, ph) * (1 - ease(0.45, 1, ph));
    p.lean = 0.05 - 0.36 * k; p.nod = -0.3 * k; p.turn = 0.4 * k; p.twist = 0.3 * k; p.al = 0.3 + 0.55 * k; p.ar = 0.2 + 0.3 * k; p.ol = p.or = 0.12 + 0.5 * k; p.el = p.er = 0.5 + 0.4 * k; p.tr = -0.32 * k; p.kr = 0.1 + 0.3 * k; p.tl = 0.18 * k; p.kl = 0.12 + 0.2 * k; p.out = 0.2;
  } else if (state === 'plead') {                         // both palms out: that is enough
    both(p, 1.12 + 0.05 * sin(t * 5), 0.3, 1.45, 0.05, 0, -1.0); p.lean = -0.08; p.nod = 0.04; p.kl = p.kr = 0.16; p.tl = 0.02; p.tr = 0.12; p.out = 0.18; p.turn = 0.12 * sin(t * 4.1);
  } else if (state === 'sore') {                          // a hand to the jaw, bent a little
    p.lean = 0.2 + 0.02 * sin(t * 2); p.nod = 0.22; p.ar = 0.55; p.or = 0.02; p.er = 2.25; p.br = 0.55; p.wr = 1.2; p.al = 0.3; p.el = 1.1; p.bl = 0.5; p.kl = 0.22; p.kr = 0.18; p.tl = 0.12; p.tr = 0.08; p.out = 0.16; p.turn = -0.12;
  }
  return p;
}
