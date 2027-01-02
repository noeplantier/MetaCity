// Island Story: the people. Each one is a small articulated body (head with face and hair, torso, arms, hands,
// legs, feet) kept as 3D joints, turned to the camera and drawn as rounded limbs on the story's 2D layer,
// the far side first. No model is downloaded and nothing is added to the 3D scene.

import { Shape } from './form.js';
import { EASY, RUN, Steps, stride, strideLength } from './gait.js';
import { QUARREL, dance, quarrel } from './moves.js';
import { grounded } from './falls.js';
import { ARMS, GESTURES, PALM, atRest, gesture, single, speaking, wrist } from './gestures.js';
import { COMMON, frustum, multiply } from './renderer.js';
import { EYE, buildBodyLater, lids } from './body.js';
import { HANDS, tailored } from './tailor.js';
import { TRAINING, train } from './training.js';
import { PILLION, bars, halting, seated } from './riding.js';
import { faceOf, paintOf } from './features.js';
import { humanSkin } from './skin.js';
import { Heart, read } from './feelings.js';
import { FINGERS_GLSL, packed } from './fingers.js';
import { Hands } from './hands.js';
import { cutOf, growHair } from './hair.js';
import { headwear } from './headwear.js';
import { Wake } from './wake.js';
import { surely } from './steady.js';
import { grade, leaning } from './slopes.js';

const TAU = Math.PI * 2;

export const SKINS = { light: '#cca489', medium: '#ad7e61', deep: '#835b44' };
export const HAIRS = ['short', 'long', 'bun', 'curly'];
export const STATES = ['idle', 'walk', 'run', 'talk', 'wave', 'work'];
export const NEAR = 30;          // metres: closer than this a person is drawn in full detail

/// A rounded rectangle path.
export function pill(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/// `hex` made darker (k < 0) or lighter (k > 0).
function mix(hex, k) {
  const n = parseInt(hex.slice(1), 16), f = c => Math.round(Math.max(0, Math.min(255, k < 0 ? c * (1 + k) : c + (255 - c) * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/// The colours of one outfit, worked out once and kept on the tone.
function palette(t) {
  if (t.pal) return t.pal;
  const skin = SKINS[t.skin] || t.skin, sandal = t.sandals === 'bare' ? skin : (t.sandals || '#4a3526');
  return (t.pal = {
    skin, skinD: mix(skin, -0.17), top: t.top, topD: mix(t.top, -0.2), bottom: t.bottom, bottomD: mix(t.bottom, -0.22),
    hair: t.hairColor, hairD: mix(t.hairColor, -0.3), sandal, sandalD: sandal === skin ? mix(skin, -0.17) : mix(sandal, -0.25),
    accent: t.accent, accentD: mix(t.accent, -0.28),
  });
}

// ------------------------------------------------------------------------------------------------ the body
// Lengths are in hundredths of the person's height. x is to its right, y up, z ahead.

const THIGH = 24, SHIN = 24, ANKLE = 4, UPPER = 17, FORE = 16, TRUNK = 29, NECK = 41.5, HEAD_R = 6.9, HIP = 5, SHOULDER = 12.5;
const SLEEVE = { tee: 11, shirt: 26, sweat: 33, kebaya: 33, bare: 0 };

// the camera around the body: cosine and sine of its angle from the front (0: seen from the front)
let C = 1, S = 0;
const px = p => -p[0] * C + p[2] * S;
const py = p => -p[1] + (p[0] * S + p[2] * C) * 0.15;      // the camera looks down a little: nearer is lower
/// The end of a limb of length `len` hanging from `p`: `phi` out to its side, `theta` forward.
const reach = (p, len, phi, theta, side = 1) =>
  [p[0] + side * len * Math.sin(phi), p[1] - len * Math.cos(phi) * Math.cos(theta), p[2] + len * Math.cos(phi) * Math.sin(theta)];

/// The joints for a state at stride phase `ph` and time `t`.
export function pose(state, ph, t, sarong) {
  const run = state === 'run', moving = run || state === 'walk', cloth = sarong ? 0.7 : 1;
  const amp = (run ? 0.9 : moving ? 0.5 : 0) * cloth, bend = (run ? 1.3 : 0.75) * cloth;
  const stride = [-1, 1].map(side => {
    const p = ph + (side > 0 ? 0 : Math.PI), th = amp * Math.sin(p), flex = moving ? bend * Math.max(0, Math.cos(p)) : 0;
    const pitch = -(th - flex) * 0.5, lift = Math.max(0, 7 * Math.sin(pitch));     // pushing off, the heel rises and the toe stays down
    return { side, p, th, flex, pitch, lift, rise: THIGH * Math.cos(th) + SHIN * Math.cos(th - flex) + ANKLE + lift };
  });
  const y = Math.max(stride[0].rise, stride[1].rise);               // the body rides on the straighter leg
  const lean = run ? 0.22 : state === 'work' ? 0.22 + 0.08 * Math.sin(t * 3) : moving ? 0.04 : 0;
  const breath = moving ? 0 : Math.sin(t * 1.7) * 0.3, nod = state === 'talk' ? Math.sin(t * 5) * 0.5 : 0;
  const pelvis = [0, y, 0];
  const chest = [0, y + TRUNK * Math.cos(lean) + breath, TRUNK * Math.sin(lean)];
  const head = [0, y + NECK * Math.cos(lean) + breath + nod, NECK * Math.sin(lean) + 0.8];
  const legs = stride.map(l => {
    const hip = [l.side * HIP, y, 0], knee = reach(hip, THIGH, 0, l.th), ankle = reach(knee, SHIN, 0, l.th - l.flex);
    const heel = [ankle[0], ankle[1] - 1.9, ankle[2] - 1.2];
    return { side: l.side, hip, knee, ankle, heel, toe: [ankle[0], heel[1] - 7 * Math.sin(l.pitch), heel[2] + 8.2 * Math.cos(l.pitch)] };
  });
  const arms = stride.map(l => {
    const side = l.side, shoulder = [side * SHOULDER, chest[1] - 1.5, chest[2]];
    let phi = 0.08, th = 0.04 + Math.sin(t * 1.3 + side) * 0.03, bendArm = 0.14, phi2 = null;
    if (moving) { th = -(run ? 0.8 : 0.45) * Math.sin(l.p); bendArm = run ? 1.3 : 0.3 + 0.4 * Math.max(0, th); }
    else if (state === 'work') { th = 0.75 + 0.4 * Math.sin(t * 3 + (side > 0 ? 0 : 0.9)); bendArm = 0.9; }
    else if (state === 'talk' && side > 0) { th = 0.45 + 0.25 * Math.sin(t * 3.1); bendArm = 1.25 + 0.35 * Math.sin(t * 4.3); }
    else if (state === 'wave' && side > 0) { phi = 1.45; th = 0.15; bendArm = 0; phi2 = 2.7 + 0.5 * Math.sin(t * 10); }
    const elbow = reach(shoulder, UPPER, phi, th, side), wrist = reach(elbow, FORE, phi2 ?? phi, th + bendArm, side);
    return { side, shoulder, elbow, wrist, hand: reach(elbow, FORE + 2.2, phi2 ?? phi, th + bendArm, side) };
  });
  return { pelvis, chest, head, legs, arms, sway: moving ? Math.sin(ph * 2) * 0.8 : 0 };
}

// ------------------------------------------------------------------------------------------------ drawing

function limb(ctx, a, b, r, col, from = 0, to = 1) {
  const ax = px(a), ay = py(a), bx = px(b), by = py(b);
  ctx.strokeStyle = col; ctx.lineWidth = r * 2;
  ctx.beginPath(); ctx.moveTo(ax + (bx - ax) * from, ay + (by - ay) * from); ctx.lineTo(ax + (bx - ax) * to, ay + (by - ay) * to); ctx.stroke();
}

function dot(ctx, p, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px(p), py(p), r, 0, TAU); ctx.fill(); }

function leg(ctx, l, pal, t, far) {
  const skin = far ? pal.skinD : pal.skin, cloth = far ? pal.bottomD : pal.bottom;
  limb(ctx, l.hip, l.knee, 3.7, skin); limb(ctx, l.knee, l.ankle, 2.9, skin);
  if (t.bottomKind === 'trousers') { limb(ctx, l.hip, l.knee, 3.9, cloth); limb(ctx, l.knee, l.ankle, 3.1, cloth, 0, 0.92); }
  else if (t.bottomKind === 'shorts') limb(ctx, l.hip, l.knee, 3.9, cloth, 0, 0.8);
  limb(ctx, l.heel, l.toe, 2.1, far ? pal.sandalD : pal.sandal);
}

function arm(ctx, a, pal, t, far, detail) {
  const skin = far ? pal.skinD : pal.skin, cloth = far ? pal.topD : pal.top, sleeve = SLEEVE[t.topKind] || 0;
  limb(ctx, a.shoulder, a.elbow, 2.7, skin); limb(ctx, a.elbow, a.wrist, 2.3, skin);
  if (sleeve) {
    limb(ctx, a.shoulder, a.elbow, 3, cloth, 0, Math.min(1, sleeve / UPPER));
    if (sleeve > UPPER) limb(ctx, a.elbow, a.wrist, 2.6, cloth, 0, Math.min(1, (sleeve - UPPER) / FORE));
  }
  if (detail) dot(ctx, a.hand, 2.2, skin);
}

/// Half the width of an elliptical section, as the camera sees it.
const span = (rx, rz) => Math.hypot(rx * C, rz * S);

function torso(ctx, P, pal, t, detail) {
  const s = P.chest, h = P.pelvis, w = [0, h[1] + (s[1] - h[1]) * 0.45, h[2] + (s[2] - h[2]) * 0.45];
  const xs = px(s), ys = py(s), xw = px(w), xh = px(h), yh = py(h), ws = span(13.2, 6.6), ww = span(9.8, 6), wh = span(10.6, 6.4);
  const bare = t.topKind === 'bare';
  ctx.fillStyle = bare ? pal.skin : pal.top; ctx.strokeStyle = bare ? pal.skinD : pal.topD; ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(xs - ws, ys + 2);
  ctx.quadraticCurveTo(xs - ws, ys - 2.5, xs, ys - 2.5);
  ctx.quadraticCurveTo(xs + ws, ys - 2.5, xs + ws, ys + 2);
  ctx.quadraticCurveTo(xw + ww * 1.05, py(w), xh + wh, yh);
  ctx.lineTo(xh - wh, yh);
  ctx.quadraticCurveTo(xw - ww * 1.05, py(w), xs - ws, ys + 2);
  ctx.fill(); ctx.stroke();
  if (detail && C > 0.2 && !bare) {                         // the neckline
    ctx.fillStyle = pal.skin;
    ctx.beginPath(); ctx.ellipse(xs, ys - 0.8, 3.4 * C, t.topKind === 'tee' ? 1.7 : 3.4, 0, 0, TAU); ctx.fill();
    if (t.topKind === 'shirt') { ctx.strokeStyle = pal.topD; ctx.beginPath(); ctx.moveTo(xs, ys + 2.4); ctx.lineTo(xs, py(w) - 4); ctx.stroke(); }
  }
}

/// Hips: shorts and trousers close the gap between the legs; a sarong is a wrapped cloth held by a sash.
function lower(ctx, P, pal, t, detail) {
  const h = P.pelvis, xh = px(h), yh = py(h);
  if (t.bottomKind === 'sarong') {
    const hem = [h[0], h[1] - 38, h[2]], xe = px(hem), ye = py(hem), top = span(10.8, 6.6), bottom = span(11.8, 7.8), sway = P.sway;
    ctx.fillStyle = pal.bottom; ctx.strokeStyle = pal.bottomD; ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(xh - top, yh); ctx.lineTo(xh + top, yh); ctx.lineTo(xe + bottom + sway, ye);
    ctx.quadraticCurveTo(xe + sway, ye + 2.4, xe - bottom + sway, ye); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = pal.accent; ctx.lineWidth = 1.5;            // a woven border at the hem
    ctx.beginPath(); ctx.moveTo(xe + bottom + sway, ye - 0.6); ctx.quadraticCurveTo(xe + sway, ye + 1.8, xe - bottom + sway, ye - 0.6); ctx.stroke();
    if (detail) { ctx.strokeStyle = pal.bottomD; ctx.lineWidth = 0.7; for (const k of [-0.35, 0.3]) { ctx.beginPath(); ctx.moveTo(xh + top * k, yh + 2); ctx.lineTo(xe + bottom * k * 1.1 + sway, ye - 2); ctx.stroke(); } }
    ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.ellipse(xh, yh - 0.6, top + 0.4, 2.4, 0, 0, TAU); ctx.fill();
  } else {
    ctx.fillStyle = pal.bottom; ctx.beginPath(); ctx.ellipse(xh, yh + 1.2, span(10.4, 6.2), 4.4, 0, 0, TAU); ctx.fill();
  }
}

function hairMass(ctx, h, pal, style) {
  const back = [h[0], h[1] + 0.6, h[2] - 1.6];
  ctx.fillStyle = pal.hair;
  ctx.beginPath(); ctx.arc(px(back), py(back), style === 'curly' ? 8.6 : 7.3, 0, TAU); ctx.fill();
  if (style === 'curly') for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.4; ctx.beginPath(); ctx.arc(px(back) + Math.cos(a) * 7.6, py(back) + Math.sin(a) * 7.2, 2.6, 0, TAU); ctx.fill(); }
  if (style === 'bun') { const b = [h[0], h[1] + 5.6, h[2] - 4.8]; ctx.beginPath(); ctx.arc(px(b), py(b), 3.3, 0, TAU); ctx.fill(); }
}

function head(ctx, h, pal, t, state, time, detail) {
  const x = px(h), y = py(h), r = HEAD_R, style = t.hair;
  if (C >= 0) hairMass(ctx, h, pal, style);
  if (detail && Math.abs(C) > 0.45) for (const s of [-1, 1]) dot(ctx, [h[0] + s * 6.7, h[1] - 0.6, h[2]], 1.7, pal.skinD);
  ctx.fillStyle = pal.skin; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  if (C < 0) hairMass(ctx, h, pal, style);
  if (C > 0.15) {                                           // the face: points on the front of the sphere
    const at = (dx, dy) => { const dz = Math.sqrt(Math.max(0, r * r - dx * dx - dy * dy)); return [h[0] + dx, h[1] + dy, h[2] + dz]; };
    ctx.fillStyle = '#1c1311';
    for (const s of [-1, 1]) { const e = at(s * 2.7, 1.2); ctx.beginPath(); ctx.ellipse(px(e), py(e), 0.95 * C, 1.15, 0, 0, TAU); ctx.fill(); }
    if (detail) {
      ctx.strokeStyle = pal.hairD; ctx.lineWidth = 0.7;
      for (const s of [-1, 1]) { const a = at(s * 2.7 - 1.3, 3.5), b = at(s * 2.7 + 1.3, 3.7); ctx.beginPath(); ctx.moveTo(px(a), py(a)); ctx.lineTo(px(b), py(b)); ctx.stroke(); }
      const n = at(0, -0.8); ctx.fillStyle = pal.skinD; ctx.beginPath(); ctx.ellipse(px(n), py(n), 0.9 * C + 0.3, 1.3, 0, 0, TAU); ctx.fill();
      const m = at(0, -3.4), speak = state === 'talk' ? 0.7 + 0.9 * Math.abs(Math.sin(time * 11)) : 0;
      ctx.fillStyle = '#5a2420'; ctx.strokeStyle = '#7a3b32'; ctx.lineWidth = 0.8;
      if (speak) { ctx.beginPath(); ctx.ellipse(px(m), py(m), 1.5 * C, speak, 0, 0, TAU); ctx.fill(); }
      else { const l = at(-1.7, -3.2), q = at(1.7, -3.2); ctx.beginPath(); ctx.moveTo(px(l), py(l)); ctx.quadraticCurveTo(px(m), py(m) + 0.9, px(q), py(q)); ctx.stroke(); }
    }
  }
  if (detail && Math.abs(S) > 0.45) dot(ctx, [h[0] + (S > 0 ? 1 : -1) * 6.7, h[1] - 0.6, h[2]], 1.7, pal.skinD);
  if (C > -0.35) {                                          // the front hair, down to a hairline
    const cut = { short: 2.8, long: 3, bun: 2.4, curly: 4.6 }[style] ?? 2.8, a = Math.asin(cut / (r + 0.2));
    ctx.fillStyle = pal.hair;
    ctx.beginPath(); ctx.arc(x, y, r + 0.2, Math.PI + a, TAU - a); ctx.quadraticCurveTo(x, y - cut + 1.8, x - Math.cos(a) * (r + 0.2), y - cut); ctx.fill();
  }
}

function longHair(ctx, P, pal) {
  const a = [P.head[0], P.head[1] - 1, P.head[2] - 4.4], b = [P.chest[0], P.chest[1] - 9, P.chest[2] - 4.4];
  limb(ctx, a, b, 5, pal.hair); limb(ctx, a, b, 3, pal.hairD, 0.3, 1);
}

function gear(ctx, h, pal, t) {
  const x = px(h), y = py(h), r = HEAD_R, g = t.gear;
  if (!g) return;
  if (g === 'hat') {                                        // a wide straw hat, as in the paddies
    ctx.fillStyle = pal.accentD; ctx.beginPath(); ctx.ellipse(x, y - 3.4, 15.5, 3.7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.moveTo(x - 8.5, y - 3.6); ctx.quadraticCurveTo(x - 6, y - 12.5, x, y - 12.8); ctx.quadraticCurveTo(x + 6, y - 12.5, x + 8.5, y - 3.6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = pal.accentD; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(x, y - 4.6, 8.4, 1.6, 0, 0, Math.PI); ctx.stroke();
  } else if (g === 'udeng' || g === 'bandana') {            // the folded headcloth, knotted at the front
    ctx.strokeStyle = pal.accent; ctx.lineWidth = g === 'udeng' ? 3.6 : 3; ctx.beginPath(); ctx.ellipse(x, y - 3.2, r + 0.5, 2, 0, 0, Math.PI); ctx.stroke();
    if (g === 'udeng') { const k = [h[0], h[1] + 6.4, h[2] + 3.4]; ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.moveTo(px(k) - 2.6, py(k) + 1.8); ctx.lineTo(px(k), py(k) - 4.2); ctx.lineTo(px(k) + 2.6, py(k) + 1.8); ctx.closePath(); ctx.fill(); }
  } else if (g === 'cap') {
    ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.arc(x, y - 1.3, r + 0.9, Math.PI, TAU); ctx.closePath(); ctx.fill();
    if (C > -0.3) { const b = [h[0], h[1] + 3.2, h[2] + 6.5]; ctx.fillStyle = pal.accentD; ctx.beginPath(); ctx.ellipse(px(b), py(b) + 0.8, 4 + 4 * Math.abs(C), 1.8 + 0.5 * Math.abs(S), 0, 0, TAU); ctx.fill(); }
  } else if (g === 'helmet') {
    ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.arc(x, y - 0.6, r + 1.6, Math.PI, TAU); ctx.lineTo(x + r + 1.6, y + 1.4); ctx.lineTo(x - r - 1.6, y + 1.4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = pal.accentD; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(x - r - 1.6, y + 1.4); ctx.lineTo(x + r + 1.6, y + 1.4); ctx.stroke();
  }
  if (t.hair === 'bun' && t.flower) { const f = [h[0] + 3, h[1] + 6.2, h[2] - 4.6]; dot(ctx, f, 1.9, t.flower); }
}

/// What a person carries or stands next to: a shaper's board, a parked scooter.
function carried(ctx, t, pal) {
  if (t.extra === 'board') {
    ctx.fillStyle = '#f6efe0'; ctx.beginPath(); ctx.ellipse(31, -50, 6.5, 42, 0.05, 0, TAU); ctx.fill();
    ctx.fillStyle = pal.accent; ctx.fillRect(25, -52, 12.5, 3.2);
  } else if (t.extra === 'scooter') {
    ctx.fillStyle = '#2d3a46';
    for (const x of [34, 86]) { ctx.beginPath(); ctx.arc(x, -8, 8, 0, TAU); ctx.fill(); }
    ctx.fillStyle = pal.accent; pill(ctx, 40, -34, 38, 18, 8); ctx.fill(); ctx.fillRect(83, -58, 4, 46);
    ctx.fillStyle = '#1b2530'; pill(ctx, 48, -39, 24, 6, 3); ctx.fill();
  }
}

// ------------------------------------------------------------------------------------------------ things to find
// The props of the errands, each drawn standing on the ground at (0, 0), about 100 units tall.

const WOOD = '#7a5a3a', WOOD_L = '#9c7a52', CORAL = '#ff7f61', LAGOON = '#0c3d44';
const PROPS = {
  board(ctx) {
    ctx.fillStyle = '#f6efe0'; ctx.beginPath(); ctx.ellipse(0, -48, 11, 48, 0.18, 0, TAU); ctx.fill();
    ctx.fillStyle = CORAL; ctx.fillRect(-8, -50, 16, 5); ctx.fillStyle = LAGOON; ctx.fillRect(-1.5, -90, 3, 70);
  },
  sluice(ctx) {                                              // a small wooden sluice gate
    ctx.fillStyle = WOOD; ctx.fillRect(-30, -60, 8, 60); ctx.fillRect(22, -60, 8, 60); ctx.fillRect(-26, -64, 56, 7);
    ctx.fillStyle = WOOD_L; ctx.fillRect(-22, -48, 44, 26);
  },
  flute(ctx) {                                               // a bamboo flute left on a bench
    ctx.fillStyle = WOOD; ctx.fillRect(-34, -26, 68, 7); ctx.fillRect(-28, -19, 6, 19); ctx.fillRect(22, -19, 6, 19);
    ctx.save(); ctx.translate(0, -31); ctx.rotate(-0.08); ctx.fillStyle = '#d8b96a'; pill(ctx, -22, -3, 44, 6, 3); ctx.fill();
    ctx.fillStyle = '#6b4a22'; for (const x of [-10, -2, 6, 14]) ctx.fillRect(x, -1, 2, 2); ctx.restore();
  },
  basket(ctx) {                                              // a woven basket of flowers
    ctx.fillStyle = '#b98a4e'; ctx.beginPath(); ctx.moveTo(-22, -34); ctx.lineTo(22, -34); ctx.lineTo(16, 0); ctx.lineTo(-16, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a6334'; ctx.lineWidth = 2; for (const y of [-24, -14, -5]) { ctx.beginPath(); ctx.moveTo(-20 + (y + 34) * 0.18, y); ctx.lineTo(20 - (y + 34) * 0.18, y); ctx.stroke(); }
    for (const [x, c] of [[-12, '#fff4d6'], [0, '#ff9bb8'], [12, '#f6d365'], [-5, '#ff7f61'], [6, '#fff4d6']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, -40 - Math.abs(x) * 0.2, 6, 0, TAU); ctx.fill(); }
  },
  banner(ctx) {                                              // orange survey stakes joined by a ribbon
    ctx.fillStyle = '#ff7a1a'; for (const x of [-34, 34]) ctx.fillRect(x - 3, -70, 6, 70);
    ctx.fillStyle = '#ffe1c2'; ctx.fillRect(-34, -64, 68, 9); ctx.fillStyle = '#ff7a1a'; for (const x of [-26, -6, 14]) ctx.fillRect(x, -64, 8, 9);
  },
  bucket(ctx) {                                              // a child's bucket and spade on the sand
    ctx.fillStyle = '#4aa3df'; ctx.beginPath(); ctx.moveTo(-14, -26); ctx.lineTo(14, -26); ctx.lineTo(10, 0); ctx.lineTo(-10, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f6d365'; ctx.fillRect(18, -22, 4, 22); pill(ctx, 14, -34, 12, 14, 4); ctx.fill();
  },
  frame(ctx) {                                               // an old photograph, framed
    ctx.fillStyle = WOOD; ctx.fillRect(-24, -66, 48, 40); ctx.fillStyle = '#e9dcc0'; ctx.fillRect(-19, -61, 38, 30);
    ctx.fillStyle = '#7fa3a8'; ctx.fillRect(-19, -49, 38, 18); ctx.fillStyle = '#f0c98a'; ctx.fillRect(-19, -40, 38, 9);
    ctx.fillStyle = WOOD; ctx.fillRect(-4, -26, 8, 26);
  },
  offering(ctx) {                                            // a tray of canang, on a low stand
    ctx.fillStyle = WOOD_L; ctx.fillRect(-26, -16, 52, 6); ctx.fillRect(-20, -10, 6, 10); ctx.fillRect(14, -10, 6, 10);
    for (const [x, c] of [[-14, '#f6d365'], [0, '#ff9bb8'], [14, '#fff4d6']]) { ctx.fillStyle = '#6fa05a'; ctx.fillRect(x - 7, -24, 14, 8); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, -27, 5, 0, TAU); ctx.fill(); }
  },
  torch(ctx) {                                               // a bamboo torch for the evening dance
    ctx.fillStyle = '#6b4a22'; ctx.fillRect(-2.5, -78, 5, 78);
    ctx.fillStyle = '#ff9a3a'; ctx.beginPath(); ctx.ellipse(0, -88, 8, 13, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.ellipse(0, -85, 4, 8, 0, 0, TAU); ctx.fill();
  },
  parcel(ctx) {                                              // a parcel tied with string
    ctx.fillStyle = '#c8a26a'; ctx.fillRect(-24, -34, 48, 34); ctx.fillStyle = '#a98350'; ctx.fillRect(-24, -34, 48, 7);
    ctx.fillStyle = '#e8e1d0'; ctx.fillRect(-2, -34, 4, 34); ctx.fillRect(-24, -20, 48, 3);
  },
  jukung(ctx) {                                              // a small outrigger boat drawn up on the sand
    ctx.fillStyle = '#d9d2c0'; ctx.beginPath(); ctx.moveTo(-46, -22); ctx.quadraticCurveTo(0, 0, 46, -22); ctx.lineTo(40, -30); ctx.quadraticCurveTo(0, -12, -40, -30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b7bb8'; ctx.fillRect(-30, -27, 60, 4);
    ctx.strokeStyle = WOOD; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-20, -26); ctx.lineTo(-30, -6); ctx.moveTo(20, -26); ctx.lineTo(30, -6); ctx.moveTo(-34, -6); ctx.lineTo(34, -6); ctx.stroke();
  },
  bag(ctx) {                                                 // a bag of rubbish picked off the reef
    ctx.fillStyle = '#3b4a52'; ctx.beginPath(); ctx.moveTo(-14, -8); ctx.quadraticCurveTo(-20, -34, -6, -38); ctx.lineTo(6, -38); ctx.quadraticCurveTo(20, -34, 14, -8); ctx.quadraticCurveTo(0, 2, -14, -8); ctx.fill();
    ctx.fillStyle = '#6d8590'; ctx.fillRect(-6, -44, 12, 7);
  },
};

/// A thing to find, standing on the ground at (x, y) on the screen, `h` pixels tall (the board is the default size).
export function drawProp(ctx, kind, x, y, h) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(h / 100, h / 100);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  (PROPS[kind] || PROPS.sluice)(ctx);
  ctx.restore();
}

export const PROP_KINDS = Object.keys(PROPS);

/// One person, the foot of the figure at (f.x, f.y) on the screen and f.h pixels tall.
/// `front` and `side` are the camera's direction in the person's own frame (ahead and to its right).
export function drawPerson(ctx, f) {
  const t = f.tone, pal = palette(t), u = f.h / 100, a = Math.atan2(f.side, f.front), detail = f.detail;
  C = Math.cos(a); S = Math.sin(a);
  const P = pose(f.state, f.phase, f.t, t.bottomKind === 'sarong'), near = S >= 0 ? 1 : -1;
  const farLeg = P.legs.find(l => l.side === -near), nearLeg = P.legs.find(l => l.side === near);
  const farArm = P.arms.find(l => l.side === -near), nearArm = P.arms.find(l => l.side === near);
  ctx.save(); ctx.translate(f.x, f.y); ctx.scale(u, u); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(0, 24, 28, 0.3)'; ctx.beginPath(); ctx.ellipse(0, 0, 22 * (0.62 + 0.38 * Math.abs(C)), 5, 0, 0, TAU); ctx.fill();
  carried(ctx, t, pal);
  if (t.hair === 'long' && C >= 0) longHair(ctx, P, pal);
  arm(ctx, farArm, pal, t, true, detail);
  leg(ctx, farLeg, pal, t, true); leg(ctx, nearLeg, pal, t, false);
  lower(ctx, P, pal, t, detail);
  limb(ctx, P.chest, P.head, 2.6, pal.skin);                // the neck
  torso(ctx, P, pal, t, detail);
  if (t.hair === 'long' && C < 0) longHair(ctx, P, pal);
  head(ctx, P.head, pal, t, f.state, f.t, detail);
  gear(ctx, P.head, pal, t);
  arm(ctx, nearArm, pal, t, false, detail);
  ctx.restore();
}

// ------------------------------------------------------------------------------ 3D people
// Rounded figures built by code: 13 bones posed by matrices (left is +x, they face +z), painted by vertex colours and a
// few patterns worked out in the shader. One draw call a person, one more for the shadow they throw on the ground.
export const CLOTH = 0, SKIN = 1, HAIR = 2, POLENG = 3, BATIK = 4, LACE = 5, FLAT = 6;
const HAIR_CARD = 7, BEARD_CARD = 8, BROW_CARD = 9, EYE_CORNEA = 10, LIP = 11, EYELID = 12, LID_SHUT = 13, GLOSS = 17;
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
export { Shape };

/// The one played, as they first come; cast.js has the others.
const HERO = { role: 'hero', hair: 'short', gear: 'udeng', topKind: 'shirt', bottomKind: 'sarong', bottom: '#2c3f74', sandals: '#4a3526', accent: '#e8b04a', pattern: BATIK };
const TRADES = [['elder', /farmer/i], ['fisher', /fisherman/i], ['vendor', /seller|^runs /i], ['guide', /guide/i]], CLOTHS = { batik: BATIK, poleng: POLENG, plain: CLOTH };
/// What someone wears, as their town has it (`tone`, in its people.json). They have the gestures of their trade unless a
/// `role` says which (elder, vendor, guide, youth, fisher, shaper, leader), and a sarong is batik unless its `pattern` is another.
export const dressed = (id, tone) => (id === 'you' ? { ...tone, ...HERO } : { sandals: '#5b4a3c', ...tone, pattern: CLOTHS[tone?.pattern] ?? tone?.pattern ?? (tone?.bottomKind === 'sarong' ? BATIK : undefined), role: tone?.role || TRADES.find(([, words]) => words.test(tone?.trade))?.[0] });
/// The neighbours' skins seen close, on the same bodies as the five one plays.
const CLOSE_SKINS = { light: '#bb9076', medium: '#ac8166', deep: '#8a624b' };

const HERO_SKIN = '#9c6240';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/// Hair for the one played: a cap over the skull with a real hairline, and strands over it (short, a bun, or long down
/// the back and either side of the face). Under a cap, a helmet or a headcloth only what shows below it.
function hairOn(s, look, hi, fit = [[0, 1.618, -0.008], [0.09, 0.114, 0.106]]) {
  const hair = rgb(look.hairColor || '#1e1511'), C = fit[0], [RX, RY, RZ] = fit[1];
  const covered = COVERS.has(look.gear), long = look.hair === 'long', bun = look.hair === 'bun';
  const at = (th, ph, lift = 0) => [C[0] + (RX + lift) * Math.cos(ph) * Math.sin(th), C[1] + (RY + lift) * Math.sin(ph), C[2] + (RZ + lift) * Math.cos(ph) * Math.cos(th)];
  const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hairline = th => { const c = Math.cos(th); return -0.5 + 0.7 * ease(-0.5, -0.12, c) + 0.32 * ease(0.3, 0.78, c) - 0.04 * ease(0.9, 1, c); };   // latitude where the hair starts: nape, round the ear, temple, brow
  const around = hi ? 40 : 26, rowsN = hi ? 9 : 6, first = s.v.length / 13, capColour = hair.map(c => c * 0.8);
  for (let r = 0; r <= rowsN; r++) for (let q = 0; q < around; q++) {       // rows from the crown down to the hairline itself, the last one in against the skin
    const th = q / around * TAU, f = r / rowsN, line = hairline(th), p = at(th, 1.55 + (line - 1.55) * f, r === rowsN ? -0.012 : 0);
    s.v.push(...p, 0, 0, 0, ...capColour, HAIR, 2, 2, 0); s.uv.push(q / around, 1 - f);
  }
  for (let r = 0; r < rowsN; r++) for (let q = 0; q < around; q++) { const a = first + r * around + q, b = first + r * around + (q + 1) % around; s.i.push(a, a + around, b, b, a + around, b + around); }
  // strands from the crown down to the hairline, two layers, each a little turned
  const n = hi ? 34 : 22;
  for (let layer = 0; layer < 2; layer++) for (let i = 0; i < n; i++) {
    const th = (i + layer * 0.5) / n * TAU, low = hairline(th), top = covered ? Math.min(1.0, low + 0.5) : 1.42;
    if (low > top - 0.15) continue;
    const lift = 0.002 + layer * 0.0025, rows = [];
    for (let k = 0; k <= 4; k++) {
      const ph = top + (low - 0.03 - top) * k / 4, p = at(th + Math.sin(i * 1.7) * 0.06 * k / 4, ph, lift + (look.hair === 'short' && k === 0 ? 0.003 : 0));
      rows.push([p, [Math.cos(th), 0, -Math.sin(th)], 1 - 0.35 * k / 4]);
    }
    s.card(rows, hi ? 0.011 : 0.014, hair, HAIR_CARD, 2);
  }
  if (bun) {
    const by = C[1] - 0.018, bz = C[2] - RZ - 0.008;
    s.ball([0, by, bz], 0.046, 0.044, 0.04, 2, hair.map(c => c * 0.85), HAIR, 12, 8);
    for (let i = 0; i < 10; i++) { const q = i / 10 * TAU; s.card([[[Math.cos(q) * 0.03, by + Math.sin(q) * 0.03, bz - 0.036], [-Math.sin(q), Math.cos(q), 0], 1], [[Math.cos(q) * 0.044, by + Math.sin(q) * 0.042, bz - 0.006], [-Math.sin(q), Math.cos(q), 0], 0.8]], 0.012, hair, HAIR_CARD, 2); }
  }
  if (long) {                                       // falling to the shoulder blades behind, past the ears either side
    const zb = C[2] - RZ;
    s.tube([[0, 1.38, zb + 0.016, 0.07, 0.022, 1], [0, 1.5, zb + 0.016, 0.082, 0.036, 1, 2, 0.5], [0, C[1] - 0.018, zb + 0.036, 0.085, 0.05, 2]], 12, hair.map(c => c * 0.7), HAIR);
    const m = hi ? 26 : 16;
    for (let layer = 0; layer < 2; layer++) for (let i = 0; i < m; i++) {
      const th = Math.PI * (0.32 + 1.36 * (i + layer * 0.5) / m), side = Math.sin(th), back = -Math.cos(th);
      const start = at(th, 0.35, 0.004 + layer * 0.003), drop = 1.36 + 0.06 * Math.abs(side) + 0.02 * Math.sin(i * 2.3);
      const out = [Math.sin(th), 0, Math.cos(th)], flare = 0.012 + 0.01 * layer;
      const rows = [[start, [Math.cos(th), 0, -Math.sin(th)], 1]];
      for (const f of [0.33, 0.66, 1]) {
        const y = start[1] + (drop - start[1]) * f, spread = 0.095 + flare * f;
        rows.push([[side * (RX + 0.005 + flare * f) + out[0] * 0.004, y, C[2] - back * (RZ - 0.004 + 0.01 * f) + Math.cos(th) * 0.02 * f], [Math.cos(th), 0, -Math.sin(th)], 1 - 0.3 * f]);
      }
      s.card(rows, hi ? 0.016 : 0.02, hair, HAIR_CARD, 2, 1, Math.min(1, 0.5));
    }
  }
}

/// The eyeballs of a MakeHuman face (human.js), behind its own lids; its brows, lips and beard are painted (HEAD_GLSL).
function faceHuman(s, look, meta, hi) {
  for (const e of meta.eyes) s.ball(e, meta.eyeR, meta.eyeR, meta.eyeR, 2, rgb(look.eyes || '#3b2314'), EYE_CORNEA, hi ? 18 : 12, hi ? 12 : 8);
}

/// The height from which what is worn on the head hides the hair (99: bare).
const COVERS = new Set(['cap', 'helmet', 'udeng', 'hat', 'bandana', 'panama']), rimOf = (look, meta) => COVERS.has(look.gear) ? meta.skullFit[0][1] + 0.028 * meta.skullFit[1][1] / 0.097 : 99;

/// The features set into a finely sculpted face (body.js fineFace): eyeballs behind the cut lids, a lid that comes down
/// to blink, lashes, brows, the dark line where the lips meet, and a short beard for those who wear one.
function faceOn(s, look, hi) {
  const woman = look.body === 'woman', hair = rgb(look.hairColor || '#1e1511'), skin = humanSkin(rgb(look.skinHex || HERO_SKIN));
  const R = EYE.r, on = (x, y, cx, cy, cz, r) => cz + Math.sqrt(Math.max(0, r * r - (x - cx) ** 2 - (y - cy) ** 2));
  for (const side of [1, -1]) {
    const cx = side * EYE.x, cy = EYE.y, cz = EYE.z;
    s.ball([cx, cy, cz], R, R, R, 2, rgb(look.eyes || '#3b2314'), EYE_CORNEA, hi ? 18 : 12, hi ? 12 : 8);
    // the closing lid: rows from the upper edge of the opening to the lower one, just over the eyeball; folded up into
    // the upper edge (its height kept in the first uv) until a blink unfolds it
    const cols = hi ? 8 : 6, rows = 4, base = s.v.length / 13;
    for (let r = 0; r <= rows; r++) for (let k = 0; k <= cols; k++) {
      const x = cx + (k / cols - 0.5) * 2 * (EYE.w + 0.0006), [up, lo] = lids((x - cx) * side, woman), y = up + (lo - up) * r / rows;
      s.v.push(x, y, on(x, y, cx, cy, cz, R + 0.0009), 0, 0, 0, ...skin, LID_SHUT, 2, 2, 0);
      s.uv.push(up, r / rows);
    }
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const a = base + r * (cols + 1) + k, b = a + 1, c = a + cols + 1, d = c + 1;
      s.i.push(a, c, b, b, c, d);
    }
    // lashes along the upper lid, longer and lifted for a woman
    const lash = [];
    for (let k = 0; k <= 8; k++) {
      const x = cx + (k / 8 - 0.5) * 2 * EYE.w * 0.98, u = (x - cx) * side, [up] = lids(u, woman), y = up + (woman ? 0.0009 : 0.0004);
      lash.push([[x, y, on(x, y, cx, cy, cz, R + 0.0024) + 0.0004], [0, 1, 0.35], 0.6 + 0.4 * Math.sin(k / 8 * Math.PI) + (woman ? 0.25 * k / 8 * (side > 0 ? 1 : 1) : 0)]);
    }
    s.card(lash, woman ? 0.0016 : 0.0011, rgb('#120c0a'), FLAT, 2);
    // brows, in two layers of strands that follow the brow's arch
    for (let layer = 0; layer < 2; layer++) {
      const pts = [];
      for (let k = 0; k <= 5; k++) {
        const t = k / 5, x = side * (0.011 + t * 0.035);
        const y = 1.6262 + Math.sin(t * Math.PI * (woman ? 0.85 : 0.75)) * (woman ? 0.0052 : 0.0034) - t * t * 0.002 + (layer - 0.5) * 0.0014;
        pts.push([[x, y, 0.0992 + 0.0016 * Math.sin(t * Math.PI) - 0.0062 * t * t + layer * 0.0005], [0, 1, 0.2], woman ? 1.05 - 0.6 * t : 1.15 - 0.55 * t]);
      }
      s.card(pts, woman ? 0.0024 : 0.0034, hair, BROW_CARD, 2);
    }
  }
  // the dark where the lips meet
  const mouth = [];
  for (let k = 0; k <= 10; k++) {
    const x = (k / 10 - 0.5) * 2 * 0.021, c = Math.max(0, 1 - (x / 0.0222) ** 2);
    mouth.push([[x, 1.5463 - 0.0007 * (1 - c), 0.0896 + 0.0072 * Math.sqrt(c) + 0.0006], [0, 1, 0], 0.5 + 0.5 * Math.sqrt(c)]);
  }
  s.card(mouth, 0.00075, rgb('#2e1614'), FLAT, 2);
  if (look.beard === 'full') {                     // strands over the jaw and chin, and over the upper lip
    const n = hi ? 22 : 14;
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1) - 0.5) * 2, q = Math.PI * 0.5 + t * 1.18;
      const bx = Math.cos(q) * 0.066, bz = Math.sin(q) * 0.074 + 0.016, by = 1.552 - (1 - t * t) * 0.03, tx = -Math.sin(q), tz = Math.cos(q);
      s.card([[[bx, by + 0.014, bz - 0.002], [tx, 0, tz], 0.8], [[bx * 0.96, by - 0.004, bz + 0.002], [tx, 0, tz], 1], [[bx * 0.84, by - 0.02, bz - 0.004], [tx, 0, tz], 0.6]], hi ? 0.013 : 0.017, hair, BEARD_CARD, 2);
    }
    for (const side of [-1, 1]) s.card([[[side * 0.003, 1.5598, 0.1012], [side * 0.92, -0.3, -0.24], 0.8], [[side * 0.014, 1.5572, 0.0985], [side * 0.92, -0.3, -0.24], 1], [[side * 0.024, 1.5505, 0.0915], [side * 0.92, -0.3, -0.24], 0.6]], 0.0062, hair, BEARD_CARD, 2);
  }
}
/// Dedicated sculpted hero builder (Lot B). Respects ≤ 12 000 tris desktop, ≤ 8 000 mobile, far LOD ≥ 12 m.
function heroShape(look, near = true, detail = near, mobile = false, body = null) {
  const s = new Shape();
  const hi = near && detail && !mobile;
  const skin = rgb(HERO_SKIN);                    // a Balinese man's warm brown, whatever the old tone said
  const skinDeep = skin.map(c => c * 0.86);
  const hair = rgb(look.hairColor || '#1e1511');
  const topCol = rgb('#c4583c');                  // natural terracotta linen (keeps coral hero identity without neon plastic)
  const topTrim = rgb('#a5452e');
  const bottom = rgb(look.bottom || '#233862');
  const sash = rgb('#c9963e');                    // woven golden-ochre sash
  const udengCol = rgb('#6c3f2e');                // rich warm brown-ochre batik headcloth base
  const sandalSole = rgb('#3a291f');
  const sandalStrap = rgb('#5c3e2b');
  const lipCol = rgb('#9c564c');
  const mouthDark = rgb('#3a1b18');
  const nostrilCol = skin.map(c => c * 0.5);
  const sw = 0.19;

  // Far LOD (≥ 12 m): lean readable silhouette, zero micro face detail.
  if (!near || !detail) {
    const fn = 8;
    s.tube([[0, 0.99, 0, 0.132, 0.092, 0, 1, 0.5], [0, 1.18, 0.004, 0.152, 0.106, 1], [0, 1.35, 0.005, 0.192, 0.104, 1], [0, 1.44, -0.004, 0.112, 0.068, 1], [0, 1.465, -0.002, 0.056, 0.052, 1]], fn, topCol, CLOTH);
    s.tube([[0, 1.44, 0, 0.05, 0.048, 1], [0, 1.515, 0.004, 0.044, 0.044, 1, 2, 0.5], [0, 1.555, 0.008, 0.042, 0.042, 2]], 6, skin, SKIN);
    s.ball([0, 1.615, 0.006], 0.078, 0.106, 0.094, 2, skin, SKIN, fn, 6);
    s.ball([0, 1.622, -0.005], 0.082, 0.106, 0.096, 2, hair, HAIR, fn, 6, (x, y, z) => y > 1.66 || z < 0.015);
    s.tube([[0, 1.652, 0.002, 0.086, 0.10, 2], [0, 1.69, 0.002, 0.082, 0.095, 2], [0, 1.714, -0.002, 0.06, 0.07, 2]], fn, udengCol, BATIK);
    for (const [side, up, fore, foot, shin] of [[1, 3, 4, 11, 8], [-1, 5, 6, 12, 10]]) {
      const x = d => side * (sw + d);
      s.tube([[x(0.018), 1.11, 0, 0.036, 0.036, up, fore, 0.5], [x(0.01), 1.25, 0, 0.044, 0.044, up], [x(-0.006), 1.38, 0, 0.052, 0.052, up, 1, 0.35]], 6, topCol, CLOTH);
      s.tube([[x(0.024), 0.85, 0, 0.025, 0.022, fore], [x(0.022), 0.98, 0, 0.032, 0.03, fore], [x(0.018), 1.115, 0, 0.036, 0.036, fore, up, 0.5]], 6, skin, SKIN);
      s.ball([x(0.025), 0.8, 0.004], 0.016, 0.048, 0.03, fore, skin, SKIN, 5, 3);
      s.tube([[side * 0.095, 0.065, 0, 0.03, 0.03, shin], [side * 0.095, 0.28, -0.006, 0.048, 0.05, shin]], 5, skin, SKIN);
      s.ball([side * 0.095, 0.032, 0.038], 0.043, 0.032, 0.105, foot, sandalSole, FLAT, 5, 3);
    }
    const side = px => (px >= 0 ? 7 : 9), give = y => px => Math.max(0, (0.93 - y) / 0.8) * Math.min(1, Math.abs(px) / 0.14) * 0.78;
    const wrap = (rows, more, col, mat) => s.tube(rows.map(([y, rx, rz]) => [0, y, 0, rx + more, rz + more, 0, side, give(y)]), 10, col, mat);
    wrap([[0.12, 0.148, 0.106], [0.42, 0.15, 0.11], [0.75, 0.158, 0.112], [0.99, 0.146, 0.102]], 0, bottom, BATIK);
    wrap([[0.6, 0.152, 0.115], [0.8, 0.162, 0.118], [0.99, 0.152, 0.108]], 0.006, [0.95, 0.93, 0.88], POLENG);
    wrap([[0.975, 0.152, 0.108], [1.028, 0.142, 0.102]], 0.011, sash, CLOTH);
    return s.done();
  }

  // ---- Near detail (< 12 m): hi = desktop (≤ 12k tris), !hi = mobile (≤ 8k tris) ----
  const seg = hi ? 24 : 16;
  const armSeg = hi ? 14 : 10;
  const legSeg = hi ? 14 : 10;
  const hSides = hi ? 32 : 22;
  const hLats = hi ? 22 : 16;

  // 1) Sculpted realistic torso with V-taper, pectoral slope, clavicle & open rolled collar
  if (!body) {   // the trunk, now part of the one body
  const torsoRows = [
    [0.985, 0.132, 0.092, 0, 1, 0.55, 0.0],
    [1.06, 0.136, 0.096, 1, 1, 0, 0.002],
    [1.14, 0.148, 0.104, 1, 1, 0, 0.005],
    [1.23, 0.168, 0.114, 1, 1, 0, 0.008],
    [1.31, 0.186, 0.114, 1, 1, 0, 0.006],
    [1.375, 0.194, 0.102, 1, 1, 0, 0.001],
    [1.418, 0.172, 0.086, 1, 1, 0, -0.004],
    [1.448, 0.108, 0.068, 1, 1, 0, -0.005],
    [1.466, 0.062, 0.056, 1, 1, 0, -0.004],
  ];
  const torsoRings = torsoRows.map(([y, rx, rz, a, b, w, zOff]) => {
    const ring = [];
    for (let i = 0; i < seg; i++) {
      const q = i / seg * TAU, cs = Math.cos(q), sn = Math.sin(q);
      // Slight sculpted chest fullness at front, scapular contour at back
      const pec = y > 1.18 && y < 1.36 && sn > 0.2 ? 0.012 * Math.sin((y - 1.18) / 0.18 * Math.PI) * Math.pow(sn, 1.4) : 0;
      const spine = sn < -0.5 ? -0.008 * Math.abs(Math.pow(sn, 3)) : 0;
      const hipFlare = y < 1.05 ? 0.004 * Math.cos(q * 2) : 0;
      ring.push([cs * (rx + hipFlare), y, zOff + sn * (rz + pec + spine), b, w]);
    }
    return ring;
  });
  s.loft(torsoRings, topCol, CLOTH, 1, 1, 0, true, 1);
  }

  // Shirt folded collar & front button placket + subtle buttons
  const colRings = [];
  for (let rk = 0; rk < 3; rk++) {
    const y = 1.438 + rk * 0.018, expand = 1 + rk * 0.08, ring = [];
    for (let i = 0; i < (hi ? 20 : 14); i++) {
      const q = -Math.PI * 0.34 + i / ((hi ? 20 : 14) - 1) * (Math.PI * 1.68); // open front V
      ring.push([Math.cos(q) * 0.072 * expand, y - (Math.sin(q) > 0.5 ? 0.022 : 0), Math.sin(q) * 0.064 * expand - 0.002]);
    }
    colRings.push(ring);
  }
  s.loft(colRings, topTrim, CLOTH, 1, 1, 0, false, 1);
  // Central shirt placket strip
  s.loft([
    [[-0.016, 1.03, 0.099], [0.016, 1.03, 0.099]],
    [[-0.016, 1.24, 0.123], [0.016, 1.24, 0.123]],
    [[-0.016, 1.40, 0.099], [0.016, 1.40, 0.099]],
  ], topTrim, CLOTH, 1, 1, 0, false, 1);
  for (const [by, bz] of [[1.35, 0.114], [1.27, 0.125], [1.18, 0.118], [1.09, 0.106]]) {
    s.ball([0, by, bz], 0.0055, 0.0055, 0.003, 1, rgb('#e8e0cf'), FLAT, 6, 3);
  }

  if (!body) {   // the neck
  // Open skin V-neck & upper chest / clavicle transition
  s.tube([
    [0, 1.38, 0.022, 0.062, 0.06, 1],
    [0, 1.445, 0.006, 0.056, 0.054, 1],
    [0, 1.505, 0.005, 0.047, 0.046, 1, 2, 0.55],
    [0, 1.545, 0.007, 0.044, 0.045, 2],
    [0, 1.575, 0.009, 0.045, 0.047, 2],
  ], hi ? 16 : 12, skin, SKIN);
  }

  // 2) Anatomical sculpted head (recessed eye sockets, brow ridge, cheekbones, jaw, chin)
  if (!body) {   // the head
  const hc = [0, 1.608, 0.004];
  const headRings = [];
  for (let i = 0; i <= hLats; i++) {
    const f = -Math.PI / 2 + Math.PI * i / hLats;          // -pi/2 chin bottom to +pi/2 crown
    const sf = Math.sin(f), cf = Math.max(0.03, Math.cos(f));
    const ring = [];
    for (let j = 0; j < hSides; j++) {
      const th = j / hSides * TAU;                         // th = 0 right (+x), pi/2 front (+z)
      const cx = Math.cos(th), cz = Math.sin(th);
      let rx = 0.079, ry = 0.111, rz = 0.095;
      let px = cx * cf * rx, py = sf * ry, pz = cz * cf * rz;

      // Narrow & sculpt jaw below cheekbones (front-facing lower half)
      if (sf < -0.05) {
        const jawT = Math.min(1, (-sf - 0.05) / 0.85);
        px *= 1.0 - jawT * 0.24;
        if (cz < 0) pz *= 1.0 - jawT * 0.34;               // tighter under-chin toward neck
        else pz += jawT * 0.009 * Math.pow(cz, 2.0);       // gentle defined chin
      }
      // Slight temple flattening at sides above eyes
      if (sf > 0.05 && sf < 0.6 && Math.abs(cx) > 0.65 && cz > 0.0) {
        px *= 0.945;
      }
      // Fuller cranium at rear parietal
      if (sf > 0.1 && cz < 0) {
        pz -= 0.011 * Math.sin(Math.min(1, sf) * Math.PI) * (-cz);
      }
      // Cheekbone prominence (zygomatic arch)
      if (cz > 0.3) {
        const cheek = Math.exp(-Math.pow((py + 0.018) / 0.022, 2)) * Math.exp(-Math.pow((Math.abs(px) - 0.044) / 0.022, 2));
        pz += cheek * 0.009;
        px += Math.sign(px) * cheek * 0.004;
        // Soft brow ridge
        const brow = Math.exp(-Math.pow((py - 0.026) / 0.012, 2)) * Math.exp(-Math.pow(px / 0.048, 2));
        pz += brow * 0.0075;
        // Subtle recessed eye sockets so eyes sit naturally inside the skull
        const sock = Math.exp(-Math.pow((py - 0.002) / 0.018, 2)) * Math.exp(-Math.pow((Math.abs(px) - 0.030) / 0.019, 2));
        pz -= sock * 0.014;
        // Subtle nasolabial / mouth plane roundness
        const muzzle = Math.exp(-Math.pow((py + 0.054) / 0.025, 2)) * Math.exp(-Math.pow(px / 0.032, 2));
        pz += muzzle * 0.005;
      }
      ring.push([hc[0] + px, hc[1] + py, hc[2] + pz]);
    }
    headRings.push(ring);
  }
  s.loft(headRings, skin, SKIN, 2, 2, 0, true, 1);
  }

  // 3) Nose: sculpted bridge, rounded tip, alar wings, dark recessed nostrils
  if (!body) {   // the nose
  const noseRings = [
    [[0, 1.615, 0.088], [0.008, 1.615, 0.086], [0, 1.612, 0.079], [-0.008, 1.615, 0.086]],
    [[0, 1.594, 0.104], [0.009, 1.594, 0.095], [0, 1.594, 0.084], [-0.009, 1.594, 0.095]],
    [[0, 1.576, 0.114], [0.013, 1.575, 0.102], [0, 1.574, 0.088], [-0.013, 1.575, 0.102]],
    [[0, 1.568, 0.104], [0.014, 1.568, 0.098], [0, 1.568, 0.090], [-0.014, 1.568, 0.098]],
  ];
  s.loft(noseRings, skin, SKIN, 2, 2, 0, true, 1);
  s.ball([0, 1.576, 0.109], 0.0095, 0.0085, 0.009, 2, skin, SKIN, hi ? 10 : 7, hi ? 6 : 4);
  }
  if (body) faceOn(s, { body: 'man', skinHex: HERO_SKIN, hairColor: look.hairColor || '#1e1511', eyes: '#3b2314' }, hi);
  else {
  for (const side of [1, -1]) {
    if (!body) s.ball([side * 0.0115, 1.571, 0.101], 0.007, 0.0065, 0.008, 2, skin, SKIN, hi ? 8 : 6, 4);
    // Dark recessed nostril opening beneath wing
    s.ball([side * 0.0075, 1.5675, 0.1015], 0.0036, 0.0022, 0.0042, 2, nostrilCol, FLAT, 6, 3);
  }

  // 4) Eyes with curved glossy cornea/iris + animated upper/lower eyelids + lash rim
  for (const side of [1, -1]) {
    const ex = side * 0.0295, ey = 1.608, ez = 0.0845;
    // Recessed cornea eyeball (EYE_CORNEA shader draws sclera, limbal ring, iris striations, pupil, reflection)
    s.ball([ex, ey, ez - (body ? 0.0016 : 0)], body ? 0.0136 : 0.0148, body ? 0.0108 : 0.0118, 0.013, 2, rgb('#3b2314'), EYE_CORNEA, hi ? 14 : 10, hi ? 10 : 7);

    // Upper eyelid shell (animated downward by blink in vertex shader)
    const uRows = [];
    for (let r = 0; r < 3; r++) {
      const phi = 0.15 + r * 0.42, ring = [];
      for (let k = 0; k <= (hi ? 8 : 6); k++) {
        const u = k / (hi ? 8 : 6) - 0.5;
        const dx = u * 0.032, curve = Math.cos(u * Math.PI);
        const py = ey + 0.004 + Math.sin(phi) * 0.0095 * curve + r * 0.0012;
        const pz = ez + Math.cos(phi) * 0.0142 * curve + 0.0008;
        ring.push([ex + dx, py, pz]);
      }
      uRows.push(ring);
    }
    s.loft(uRows, skin, EYELID, 2, 2, 0, false, 1);

    // Lower eyelid rim
    const lRows = [];
    for (let r = 0; r < 2; r++) {
      const ring = [];
      for (let k = 0; k <= (hi ? 6 : 4); k++) {
        const u = k / (hi ? 6 : 4) - 0.5;
        const dx = u * 0.030, curve = Math.cos(u * Math.PI);
        ring.push([ex + dx, ey - 0.0055 - r * 0.0038 - curve * 0.0028, ez + 0.0128 * curve - r * 0.0015]);
      }
      lRows.push(ring);
    }
    s.loft(lRows, skin, SKIN, 2, 2, 0, false, 1);

    // Dark upper eyelash line framing the eye
    const lash = [];
    for (let k = 0; k <= 6; k++) {
      const u = k / 6 - 0.5, curve = Math.cos(u * Math.PI);
      lash.push([[ex + u * 0.030, ey + 0.005 + curve * 0.0042, ez + 0.0142 * curve], [0, 1, 0], 1]);
    }
    s.card(lash, 0.0014, rgb('#18110e'), FLAT, 2);

    // Groomed eyebrow alpha-test strand cards (2 subtle layers following brow arch)
    for (let layer = 0; layer < 2; layer++) {
      const browPts = [];
      for (let k = 0; k <= 4; k++) {
        const t = k / 4; // 0 inner -> 1 outer
        const bx = ex - side * 0.015 + side * t * 0.032;
        const arch = Math.sin(t * Math.PI) * 0.0048;
        const by = 1.629 + arch + (layer - 0.5) * 0.0018 - (1 - t) * 0.002;
        const bz = 0.0955 - t * t * 0.012 + layer * 0.0014;
        browPts.push([[bx, by, bz], [0, 1, 0.15], 0.8 + 0.4 * Math.sin(t * Math.PI)]);
      }
      s.card(browPts, hi ? 0.0058 : 0.0062, hair, BROW_CARD, 2);
    }
  }

  // 5) Sculpted lips (Cupid's bow upper lip, dark parting line, fuller lower lip)
  const mouthSegs = hi ? 10 : 7;
  const lipRow = (dy, dz, bow = 0, w = 0.021) => {
    const r = [];
    for (let k = 0; k <= mouthSegs; k++) {
      const u = (k / mouthSegs - 0.5) * 2; // -1..1
      const c = Math.max(0, 1 - u * u);
      const cupid = bow * (Math.cos(u * Math.PI * 1.8) * 0.5 + 0.5) * c;
      r.push([u * w, 1.546 + dy + cupid, 0.088 + dz * Math.sqrt(c)]);
    }
    return r;
  };
  // Upper lip
  s.loft([lipRow(0.001, 0.007, 0, 0.021), lipRow(0.0055, 0.011, 0.0018, 0.020), lipRow(0.008, 0.007, 0.0012, 0.019)], lipCol.map(c => c * 0.9), LIP, 2, 2, 0, false, 1);
  // Subtle mouth crease / inner parting cavity (opens during talk visemes!)
  s.loft([lipRow(-0.0012, 0.0062, 0, 0.019), lipRow(0.0012, 0.0062, 0, 0.019)], mouthDark, FLAT, 2, 2, 0, false, 1);
  // Lower lip
  s.loft([lipRow(-0.0085, 0.0075, 0, 0.018), lipRow(-0.005, 0.012, 0, 0.0195), lipRow(-0.0005, 0.0085, 0, 0.020)], lipCol, LIP, 2, 2, 0, false, 1);

  }

  // 6) Sculpted ears (helix outer rim + recessed warm inner concha + lobe)
  if (!body) for (const side of [1, -1]) {
    s.ball([side * 0.079, 1.602, -0.005], 0.011, 0.028, 0.018, 2, skin, SKIN, hi ? 10 : 7, hi ? 7 : 5);
    s.ball([side * 0.083, 1.602, -0.001], 0.0065, 0.019, 0.012, 2, skinDeep.map((c, i) => i === 0 ? Math.min(1, c * 1.12) : c), SKIN, 6, 4);
    s.ball([side * 0.077, 1.577, -0.002], 0.0085, 0.009, 0.01, 2, skin, SKIN, 6, 4);
  }

  // 7) Hair base cap + layered alpha-test strand cards (temples, nape, fringe peeking under udeng)
  s.ball([0, 1.616, -0.004], 0.085, 0.111, 0.098, 2, hair, HAIR, hi ? 20 : 14, hi ? 12 : 8,
    (x, y, z) => y > 1.656 || (z < 0.012 && y > 1.555) || (z < -0.045 && y > 1.522));

  // Layered hair strand cards around fringe, temples, and nape
  const hairCards = hi ? 30 : 18;
  for (let i = 0; i < hairCards; i++) {
    const a = -Math.PI * 0.12 + (i / hairCards) * TAU; // skip directly over eyes? No, wrap all around hairline!
    const front = Math.sin(a) > 0.35;
    const baseY = front ? 1.652 : 1.635;
    const len = front ? 0.036 + 0.01 * Math.sin(i * 3.7) : 0.075 + 0.016 * Math.cos(i * 2.1);
    const rx = Math.cos(a) * 0.083, rz = Math.sin(a) * 0.096 - 0.003;
    const tx = -Math.sin(a), tz = Math.cos(a);
    const outX = Math.cos(a), outZ = Math.sin(a);
    const sway = (i % 2 ? 1 : -1) * 0.008;
    const pts = [
      [[rx * 0.96, baseY, rz * 0.96], [tx, 0, tz], 1.0],
      [[rx * 1.04 + tx * sway * 0.5, baseY - len * 0.5, rz * 1.04 + tz * sway * 0.5], [tx, 0, tz], 0.92],
      [[rx * (front ? 1.05 : 1.02) + tx * sway + outX * 0.004, baseY - len, rz * (front ? 1.05 : 1.02) + tz * sway + outZ * 0.004], [tx, 0, tz], 0.55],
    ];
    s.card(pts, hi ? 0.019 : 0.024, hair, HAIR_CARD, 2);
  }

  if (!body) {
  // 8) Subtle trimmed beard / jaw stubble alpha-test strand cards
  const beardCards = hi ? 14 : 9;
  for (let i = 0; i < beardCards; i++) {
    const t = (i / (beardCards - 1) - 0.5) * 2; // -1..1 across jawline
    const q = Math.PI * 0.5 + t * 1.12;
    const bx = Math.cos(q) * 0.068, bz = Math.sin(q) * 0.082 + 0.008;
    const by = 1.548 - (1 - t * t) * 0.026;
    const tx = -Math.sin(q), tz = Math.cos(q);
    s.card([
      [[bx, by + 0.012, bz], [tx, 0, tz], 0.9],
      [[bx * 0.94, by - 0.006, bz * 0.99], [tx, 0, tz], 1.0],
      [[bx * 0.80, by - 0.024, bz * 0.91], [tx, 0, tz], 0.65],
    ], hi ? 0.016 : 0.021, hair, BEARD_CARD, 2);
  }
  // Subtle mustache stubble above upper lip
  for (const side of [-1, 1]) {
    s.card([
      [[side * 0.004, 1.557, 0.098], [side * 0.92, -0.32, -0.22], 0.85],
      [[side * 0.015, 1.553, 0.094], [side * 0.92, -0.32, -0.22], 1.0],
      [[side * 0.026, 1.546, 0.086], [side * 0.92, -0.32, -0.22], 0.65],
    ], 0.0065, hair, BEARD_CARD, 2);
  }

  }

  // 9) Folded Balinese Batik Udeng (snug pleated headband + traditional front knot)
  const uRings = [];
  for (let rk = 0; rk < 5; rk++) {
    const f = rk / 4, y = 1.648 + f * 0.066;
    const bulge = Math.sin(f * Math.PI) * 0.007, taper = f > 0.72 ? (f - 0.72) / 0.28 * 0.016 : 0;
    const ring = [];
    for (let j = 0; j < seg; j++) {
      const q = j / seg * TAU, cs = Math.cos(q), sn = Math.sin(q);
      // Slight downward V fold over forehead center
      const vDip = sn > 0.4 ? -0.012 * Math.pow(sn - 0.4, 1.3) * (1 - f * 0.5) : 0;
      const rx = 0.087 + bulge - taper, rz = 0.100 + bulge - taper;
      ring.push([cs * rx, y + vDip, sn * rz - 0.002]);
    }
    uRings.push(ring);
  }
  s.loft(uRings, udengCol, BATIK, 2, 2, 0, true, 1);
  // Crisp folded front knot & pleated wings of udeng
  s.ball([0, 1.674, 0.102], 0.024, 0.021, 0.013, 2, udengCol, BATIK, hi ? 10 : 7, 5);
  for (const side of [-1, 1]) {
    s.card([
      [[side * 0.008, 1.682, 0.107], [side * 0.85, 0.52, 0], 1.0],
      [[side * 0.022, 1.716, 0.103], [side * 0.85, 0.52, 0], 0.75],
      [[side * 0.032, 1.744, 0.094], [side * 0.85, 0.52, 0], 0.25],
    ], 0.016, udengCol, BATIK, 2);
  }

  // 10) Smoothly blended arms (rolled mid-sleeves + muscular tapered forearms + articulated hands & fingers)
  for (const [side, up, fore] of [[1, 3, 4], [-1, 5, 6]]) {
    const x = d => side * (sw + d);
    // Deltoid sleeve smoothly blended into chest bone (1) at shoulder top
    if (!body) s.tube([
      [x(0.016), 1.19, 0.004, 0.049, 0.049, up],
      [x(0.010), 1.29, 0.002, 0.055, 0.054, up, 1, 0.2],
      [x(-0.004), 1.375, -0.002, 0.060, 0.057, up, 1, 0.55],
      [x(-0.026), 1.408, -0.004, 0.044, 0.046, 1],
    ], armSeg, topCol, CLOTH);
    // Rolled sleeve cuff ring
    s.tube([[x(0.017), 1.182, 0.004, 0.052, 0.052, up], [x(0.015), 1.21, 0.004, 0.054, 0.053, up]], armSeg, topTrim, CLOTH);
    // Upper arm bare skin emerging beneath cuff to elbow
    if (!body) s.tube([[x(0.022), 1.11, 0.0, 0.038, 0.038, up, fore, 0.5], [x(0.016), 1.195, 0.003, 0.044, 0.044, up]], armSeg, skin, SKIN);
    // Tapered forearm with subtle extensor curve to wrist
    if (!body) s.tube([
      [x(0.027), 0.858, 0.006, 0.025, 0.021, fore],
      [x(0.026), 0.96, 0.004, 0.034, 0.032, fore],
      [x(0.024), 1.055, 0.002, 0.041, 0.039, fore],
      [x(0.022), 1.115, 0.0, 0.039, 0.039, fore, up, 0.5],
    ], armSeg, skin, SKIN);
    // Sculpted palm
    if (!body) s.ball([x(0.028), 0.818, 0.008], 0.016, 0.044, 0.033, fore, skin, SKIN, hi ? 10 : 7, hi ? 6 : 4);
    // Opposable thumb (2 phalanges)
    s.tube([
      [x(0.016), 0.774, 0.044, 0.0072, 0.0072, fore],
      [x(0.021), 0.803, 0.038, 0.0088, 0.0088, fore],
      [x(0.027), 0.834, 0.026, 0.0115, 0.0115, fore],
    ], hi ? 7 : 5, skin, SKIN);
    // 4 articulated curled fingers (index, middle, ring, pinky)
    const fingerSpecs = [[0.024, 0.072, 0.0068], [0.008, 0.080, 0.0070], [-0.008, 0.075, 0.0066], [-0.023, 0.060, 0.0058]];
    for (const [fz, flen, fr] of fingerSpecs) {
      const fBaseY = 0.785, midY = fBaseY - flen * 0.52, tipY = fBaseY - flen;
      s.tube([
        [x(0.022), tipY, fz + 0.007, fr * 0.72, fr * 0.72, fore],
        [x(0.026), midY, fz + 0.009, fr * 0.90, fr * 0.90, fore],
        [x(0.028), fBaseY, fz + 0.008, fr, fr, fore],
      ], hi ? 6 : 4, skin, SKIN);
    }
  }

  // 11) Lower legs, ankles, bare feet & realistic leather sandals
  for (const [side, shin, foot] of [[1, 8, 11], [-1, 10, 12]]) {
    const x = side * 0.095;
    if (!body) s.tube([
      [x, 0.068, 0.002, 0.031, 0.032, shin],
      [x, 0.145, 0.0, 0.034, 0.036, shin],
      [x, 0.30, -0.008, 0.052, 0.056, shin],
    ], legSeg, skin, SKIN);
    // Rounded bare foot (heel, arch, instep, rounded toes)
    if (!body) s.ball([x, 0.045, 0.036], 0.044, 0.034, 0.096, foot, skin, SKIN, hi ? 10 : 7, hi ? 6 : 4);
    if (!body) s.ball([x, 0.034, 0.105], 0.040, 0.020, 0.032, foot, skin, SKIN, hi ? 8 : 6, 4);
    // Sandal flat leather sole flush on ground y = 0 + instep cross strap
    s.tube([[x, 0.0, 0.044, 0.049, 0.118, foot], [x, 0.017, 0.044, 0.049, 0.118, foot]], hi ? 12 : 8, sandalSole, FLAT);
    s.tube([[x, 0.046, 0.068, 0.048, 0.024, foot], [x, 0.072, 0.060, 0.044, 0.020, foot]], hi ? 10 : 6, sandalStrap, CLOTH);
  }

  // 12) Flowing Batik Sarong + Poleng Saput overwrap + woven golden waist sash
  const sideFn = px => (px >= 0 ? 7 : 9), giveFn = y => px => Math.max(0, (0.93 - y) / 0.8) * Math.min(1, Math.abs(px) / 0.14) * 0.78;
  const wrapLoft = (rows, more, col, mat) => {
    const rings = rows.map(([y, rx, rz, pleat = 0]) => {
      const ring = [];
      for (let j = 0; j < seg; j++) {
        const q = j / seg * TAU, wave = pleat * (Math.sin(q * 7.0 + y * 5.0) * 0.6 + Math.cos(q * 11.0 - y * 3.0) * 0.4);
        const px = Math.cos(q) * (rx + more + wave), pz = Math.sin(q) * (rz + more + wave * 0.8);
        ring.push([px, y, pz, sideFn(px), giveFn(y)(px)]);
      }
      return ring;
    });
    s.loft(rings, col, mat, 0, 0, 0, true, 1);
  };
  if (!body) {   // sarong, saput and sash
  wrapLoft([
    [0.115, 0.152, 0.108, 0.006], [0.24, 0.148, 0.107, 0.005], [0.42, 0.146, 0.108, 0.004],
    [0.62, 0.152, 0.112, 0.003], [0.80, 0.160, 0.114, 0.002], [0.93, 0.154, 0.108, 0.001], [1.005, 0.142, 0.100, 0],
  ], 0, bottom, BATIK);
  // Ceremonial Poleng Saput overwrap
  wrapLoft([
    [0.60, 0.155, 0.116, 0.005], [0.72, 0.162, 0.119, 0.004], [0.85, 0.164, 0.118, 0.002],
    [0.95, 0.156, 0.110, 0.001], [1.01, 0.146, 0.104, 0],
  ], 0.007, [0.95, 0.93, 0.89], POLENG);
  // Woven golden-ochre waist sash + subtle front knot drape
  wrapLoft([[0.968, 0.152, 0.108, 0.001], [1.002, 0.148, 0.105, 0.001], [1.032, 0.140, 0.101, 0]], 0.012, sash, CLOTH);
  }
  s.card([
    [[0.025, 0.995, 0.116], [1, 0, 0], 0.9],
    [[0.032, 0.90, 0.123], [1, 0, 0], 1.0],
    [[0.038, 0.78, 0.120], [1, 0, 0], 0.75],
  ], 0.026, sash, CLOTH, 0);

  if (body) addBody(s, body);
  return s.done();
}

function addBody(s, body) {                       // the one body (body.js): skin and clothes in a single surface
  {
    const base = s.v.length / 13;
    for (let i = 0; i < body.vertices.length; i++) s.v.push(body.vertices[i]);
    for (let i = 0; i < body.indices.length; i++) s.i.push(body.indices[i] + base);
    for (let i = 0; i < body.vertices.length / 13; i++) s.uv.push(body.uvs ? body.uvs[i * 2] : 0, body.uvs ? body.uvs[i * 2 + 1] : 0);
    if (body.skin) { s.skin = new Uint16Array((base + body.skin.length / 4) * 4); s.skin.set(body.skin, base * 4); }
  }
}

/// A dressed human body with what the shader needs to paint its head and its hair.
export function painted(look, body) {
  body.paint = paintOf(look, body.meta, rgb(look.hairColor || '#1e1511'), rimOf(look, body.meta), look.topKind === 'shirt' ? 1 : look.print === 'beer' ? 2 : 0);
  const cut = cutOf(look), l = Math.hypot(...cut.pole);
  body.crown = [...cut.pole.map(v => v / l), cut.gathered ? -1 : 1];
  return body;
}

/// What is worn wrapped round the hips, and how far down it comes (metres from the ground).
const HEMS = { sarong: 0.125, skirt: 0.545 };

/// What body.js is asked to sculpt for a neighbour: their build, skin and clothes.
export function npcBody(look, mobile, fine = false) {
  const woman = look.body === 'woman', top = rgb(look.top), bottom = rgb(look.bottom), accent = rgb(look.accent);
  const wear = {}, knit = look.topKind === 'sweat';
  if (look.topKind !== 'bare') wear.top = {
    from: look.crop || (look.bottomKind === 'skirt' ? 0.92 : look.bottomKind === 'sarong' ? 0.95 : knit ? 0.92 : 0.9), sleeve: look.topKind === 'tee' ? 1.25 : look.sleeve === 'short' ? 1.17 : knit ? 0.888 : 0.9, rib: knit, armless: look.topKind === 'singlet', open: look.topKind === 'tee' || knit ? (look.neck === 'open' ? 1.38 : 0) : look.topKind === 'kebaya' ? 1.35 : look.neck === 'open' ? 1.305 : 1.37, collar: look.topKind === 'shirt', fitted: look.topKind === 'kebaya' || look.topKind === 'singlet' && woman || !!look.fitted, mat: look.topKind === 'kebaya' ? LACE : look.print === true ? BATIK : CLOTH, colour: top,
    width: woman ? [0.15, 0.13, 0.13, 0.145, 0.15, 0.15, 0.135, 0.095, 0.058] : undefined,
  };
  if (look.bottomKind === 'shorts') wear.pants = { y0: look.brief ? 0.715 : 0.62, y1: 1.03, mat: CLOTH, colour: bottom, close: !!look.brief };
  else if (look.bottomKind === 'trousers') wear.pants = { y0: 0.09, y1: 1.03, mat: CLOTH, colour: bottom, denim: !!look.denim };
  const hem = HEMS[look.bottomKind];
  if (hem) {
    const dress = look.bottomKind === 'skirt';         // cut close, and no sash: top and skirt are one
    wear.wraps = [{ y0: hem, y1: dress ? 1.045 : 1.005, falls: dress ? 0.9 : undefined, rx: dress ? 0.118 : woman ? 0.14 : 0.146, rz: dress ? 0.088 : 0.106, more: 0, mat: look.pattern ?? CLOTH, colour: bottom }];
    if (look.saput) wear.wraps.push({ y0: 0.7, y1: 1.0, rx: 0.15, rz: 0.11, more: 0.006, mat: POLENG, colour: [1, 1, 1] });
    if (!dress) wear.wraps.push({ y0: look.belt ? 0.99 : 0.975, y1: look.belt ? 1.018 : 1.035, rx: woman ? 0.14 : 0.146, rz: 0.104, more: 0.01, mat: CLOTH, colour: accent });
  }
  wear.shoes = !!look.shoes;
  const skin = humanSkin(rgb(look.skinHex || SKINS[look.skin] || SKINS.medium));
  return { look: { body: look.body, slim: look.slim, who: look.who, shape: look.shape, traits: look.traits, visitor: look.visitor, roots: look.roots }, cell: fine ? (mobile ? 0.007 : 0.005) : mobile ? 0.011 : 0.008, coarse: fine ? 3 : 2, skinMat: SKIN, skin, wear, lash: faceOf(look.who, woman, look.traits).lash,
    ...(fine ? sculptedFace(skin, woman, look.beard, rgb(look.hairColor || '#1e1511')) : {}) };       // the one played is sculpted finer, face and all
}

/// What body.js needs for a fine face: the colour of the lips, and of a beard's shadow on the skin.
function sculptedFace(skin, woman, beard, hair) {
  const toward = (a, b, f) => a.map((c, i) => c + (b[i] - c) * f);
  return { face: true, lip: { colour: toward(skin, woman ? [0.62, 0.3, 0.31] : [0.5, 0.28, 0.25], woman ? 0.42 : 0.26), mat: LIP },
    beard: beard ? { colour: hair.map(c => c * 0.62), amount: beard === 'thick' ? 0.75 : beard === 'full' ? 0.34 : 0.12 } : null };
}

/// What body.js is asked to sculpt for the hero: the same colours and cloth as above.
export function heroBody(look, mobile) {
  return {
    look: {}, cell: mobile ? 0.007 : 0.005, coarse: 3, skinMat: SKIN, skin: rgb(HERO_SKIN), ...sculptedFace(rgb(HERO_SKIN), false, 'stubble', rgb('#1e1511')),
    wear: {
      top: { from: 0.95, sleeve: 1.19, mat: CLOTH, colour: rgb('#c4583c') },
      wraps: [
        { y0: 0.115, y1: 1.005, rx: 0.146, rz: 0.106, more: 0, mat: BATIK, colour: rgb(look.bottom || '#233862') },
        { y0: 0.6, y1: 1.01, rx: 0.15, rz: 0.11, more: 0.007, mat: POLENG, colour: [0.95, 0.93, 0.89] },
        { y0: 0.968, y1: 1.032, rx: 0.146, rz: 0.104, more: 0.012, mat: CLOTH, colour: rgb('#c9963e') },
      ],
    },
  };
}

/// A closed shoe, laced, round the foot that wears it: `rings`, its outline at each height (human.js), on a sole of its own.
function shoe(s, { side, rings, line, top }, bone, colour) {
  const light = colour[0] + colour[1] + colour[2] > 1.2, sole = light ? [0.7, 0.69, 0.66] : colour.map(c => 0.1 + c * 0.5), foot = rings[0].at, middle = [foot.reduce((t, p) => t + p[0], 0) / foot.length, foot.reduce((t, p) => t + p[1], 0) / foot.length];
  const ring = ({ at }, y, more = 0) => at.map(([x, z]) => { const dx = x - middle[0], dz = z - middle[1], l = Math.hypot(dx, dz) || 1; return [x + dx / l * more, y, z + dz / l * more]; }), shut = (y, k) => foot.map(([x, z]) => [middle[0] + (x - middle[0]) * k, y, middle[1] + (z - middle[1]) * k]);
  s.loft([shut(-SOLE, 0.02), ring(rings[0], -SOLE, -0.001), ring(rings[0], -SOLE + 0.002, 0.0025), ring(rings[0], 0.007, 0.0035), ring(rings[0], 0.011, 0.002), ring(rings[0], 0.0115, -0.003)], sole, FLAT, bone);
  s.loft([...rings.map(r => ring(r, r.y)), ring(rings.at(-1), rings.at(-1).y + 0.003, -0.002), ring(rings.at(-1), rings.at(-1).y - 0.006, -0.006)], colour, CLOTH, bone);
  // how high the leather is at (x, z): between the last of its outlines that goes round that point and the next
  const inside = (at, x, z) => { let least = 9; for (let k = 0; k < at.length; k++) { const [x0, z0] = at[k], [x1, z1] = at[(k + 1) % at.length], l = Math.hypot(x1 - x0, z1 - z0); if (l > 1e-5) least = Math.min(least, ((x1 - x0) * (z - z0) - (z1 - z0) * (x - x0)) / l * turn); } return least; };
  const turn = Math.sign(foot.reduce((t, p, k) => { const q = foot[(k + 1) % foot.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0)) || 1;
  const over = (x, z) => { let y = 0; for (let j = 0; j < rings.length; j++) { const d = inside(rings[j].at, x, z); if (d < 0) { if (!j) return 0; const e = inside(rings[j - 1].at, x, z); return y + (rings[j].y - y) * e / (e - d); } y = rings[j].y; } return y; };
  const [z0, z1] = [line[0][0], line.at(-1)[0]], mid = z => { const i = Math.min(line.length - 1, Math.max(0, line.findIndex(l => l[0] >= z))); return side * (line[i][1] * 0.54 + line[i][2] * 0.46); }, dark = colour.map(c => c * 0.55), lace = light ? [0.32, 0.31, 0.3] : colour[0] + colour[1] + colour[2] < 0.42 ? colour.map(c => 0.06 + c * 1.6) : [0.66, 0.64, 0.6];
  // the tongue in its opening, a row of laces over it, and a seam round the toe
  const along = Array.from({ length: 6 }, (_, k) => z0 + (z1 - z0) * (0.47 + 0.055 * k));
  s.loft(along.map((z, k) => [-1, -0.5, 0, 0.5, 1].map(u => { const x = mid(z) + u * (0.0125 - 0.001 * k); return [x, over(x, z) + 0.0016 - 0.0012 * u * u, z]; })), dark, CLOTH, bone, 2, 0, false);
  for (let k = 0; k < 5; k++) { const z = z0 + (z1 - z0) * (0.48 + 0.055 * k), w = 0.0165 - 0.0012 * k, m = mid(z), pts = [-1, -0.5, 0, 0.5, 1].map(u => { const x = m + u * w, za = z + 0.004 * u * (k % 2 ? 1 : -1); return [x, over(x, za) + 0.0024, za, 0.0021, 0.0017, bone]; }); if (pts.every(p => p[1] > 0.02)) s.tube(pts, 5, lace, CLOTH); }
  const cap = Array.from({ length: 9 }, (_, k) => { const u = k / 4 - 1, z = z0 + (z1 - z0) * (0.86 - 0.07 * u * u), i = Math.min(line.length - 1, Math.max(0, line.findIndex(l => l[0] >= z))), half = (line[i][2] - line[i][1]) / 2; return [mid(z) + u * half * 0.92, 0, z]; }).map(([x, , z]) => [x, Math.max(0.013, over(x, z)) + 0.0004, z, 0.0011, 0.0011, bone]);
  s.tube(cap, 5, dark, CLOTH);
}
/// A flip-flop, cut to the foot that wears it: the sole under it, and the strap from between the toes to either side.
const SOLE = 0.013;
function sandal(s, { side, line, top }, bone, colour) {
  const n = line.length, z0 = line[0][0], z1 = line[n - 1][0], at = k => { const [z, a, b] = line[k], m = (a + b) / 2, h = Math.max(0.012, (b - a) / 2 + 0.005); return [z + (k === 0 ? -0.006 : k === n - 1 ? 0.007 : 0), m, k === 0 || k === n - 1 ? h * 0.62 : h]; };
  const round = [...Array.from({ length: n }, (_, k) => { const [z, m, h] = at(k); return [side * (m + h), z]; }), ...Array.from({ length: n }, (_, k) => { const [z, m, h] = at(n - 1 - k); return [side * (m - h), z]; })];
  const middle = [round.reduce((t, p) => t + p[0], 0) / round.length, (z0 + z1) / 2], ring = (y, k) => round.map(([x, z]) => [middle[0] + (x - middle[0]) * k, y, middle[1] + (z - middle[1]) * k]);
  const dark = colour.map(c => c * 0.6);
  s.loft([ring(-SOLE, 0.02), ring(-SOLE, 0.95), ring(-SOLE + 0.002, 0.99), ring(-0.005, 1)], dark, CLOTH, bone);
  s.loft([ring(-0.005, 1), ring(-0.001, 0.99), ring(0.0005, 0.95), ring(0.0005, 0.02)], colour, CLOTH, bone);
  const [, a1, b1] = line[n - 4], toe = [side * (a1 + (b1 - a1) * 0.3), z0 + (z1 - z0) * 0.86];
  for (const out of [1, 0]) {                        // over the instep, down to each edge of the sole
    const end = line[6], ex = side * (out ? end[2] + 0.002 : end[1] - 0.002), ez = end[0] - 0.012, pts = Array.from({ length: 8 }, (_, k) => { const t = k / 7, x = toe[0] + (ex - toe[0]) * t ** 1.15, z = toe[1] + (ez - toe[1]) * t; return [x, k === 7 ? 0 : Math.max(top(x, z) + 0.0035, 0.004), z]; });
    for (let pass = 0; pass < 2; pass++) for (let k = 1; k < 6; k++) pts[k][1] = Math.max(pts[k][1], (pts[k - 1][1] + pts[k + 1][1]) / 2);
    s.loft(pts.map(([x, y, z], k) => { const w = 0.0055 + 0.003 * k / 7; return [[-w, 0], [0, 0.0022], [w, 0], [0, -0.0016]].map(([d, u]) => [x, y + u, z + d]); }), colour, CLOTH, bone);
  }
  s.tube([[toe[0], 0, toe[1], 0.003, 0.003, bone], [toe[0], Math.max(0.012, top(toe[0], toe[1]) * 0.8), toe[1], 0.003, 0.003, bone]], 6, colour, CLOTH);
}

export function personShape(look, near = true, detail = near, mobile = false, sculpted = null) {
  if (look.role === 'hero') return heroShape(look, near, detail, mobile, sculpted);
  const hero = false;
  const npc = !hero;
  // hero keeps full quality; NPCs: detail (<12m) readable but capped, near/far tiny.
  const s = new Shape(), n = hero ? (near ? 16 : 7) : sculpted ? 12 : (detail ? 4 : 4), woman = look.body === 'woman', k = look.slim || 1;
  const skin = humanSkin(rgb(look.skinHex || SKINS[look.skin] || SKINS.medium)), hair = rgb(look.hairColor), top = rgb(look.top), bottom = rgb(look.bottom), accent = rgb(look.accent);
  const bare = look.topKind === 'bare', long = look.topKind === 'shirt' || look.topKind === 'sweat' || look.topKind === 'kebaya';
  const body = bare ? skin : top, bodyMat = bare ? SKIN : look.topKind === 'kebaya' ? LACE : CLOTH;
  const hem_ = HEMS[look.bottomKind], sarong = !!hem_, cloth = look.pattern ?? CLOTH, sw = (woman ? 0.158 : 0.186) * k;
  const ring = (y, rx, rz, bone, other, w, z = 0) => [0, y, z, rx * k, rz * k, bone, other, w];
  const lat = (a) => Math.max(3, Math.round((hero ? a : (detail ? a * 0.18 : a * 0.14)) * (detail ? 1 : 0.45)));

  const one = !!sculpted;                           // the one body (body.js) stands for trunk, head, limbs and clothes
  const stoop = one ? 0 : look.stoop || 0; // elder: slight forward hunch
  const hY = -stoop * 0.1, hZ = stoop * 0.18; // head offset from stoop
  // trunk, neck, head
  if (one) { /* in the one body */ } else if (!hero && !detail) {
    s.tube([ring(1.0, woman ? 0.116 : 0.136, 0.096, 0, 1, 0.5), ring(1.3, woman ? 0.15 : 0.176, 0.11, 1, 1, 0, stoop * 0.05), ring(1.44 - stoop * 0.08, 0.06, 0.054, 1, 1, 0, stoop * 0.12)], 3, body, bodyMat);
    s.tube([ring(0.84, 0.1, 0.074, 0), ring(1.02, woman ? 0.14 : 0.146, 0.1, 0, 1, 0.5)], 3, bottom, sarong ? cloth : CLOTH);
    s.ball([0, 1.605 - stoop * 0.1, 0.006 + stoop * 0.18], 0.082, 0.11, 0.095, 2, skin, SKIN, 3, 2);
  } else {
    const rings = hero
      ? [ring(1.0, woman ? 0.112 : 0.134, 0.094, 0, 1, 0.5), ring(1.1, woman ? 0.115 : 0.138, 0.098, 1), ring(1.24, woman ? 0.142 : 0.168, woman ? 0.122 : 0.114, 1, 1, 0, 0.006),
        ring(1.35, woman ? 0.158 : 0.19, 0.106, 1), ring(1.405, woman ? 0.15 : 0.178, 0.088, 1, 1, 0, -0.004), ring(1.437, woman ? 0.098 : 0.114, 0.066, 1, 1, 0, -0.006), ring(1.455, 0.055, 0.05, 1, 1, 0, -0.006)]
      : [ring(1.0, woman ? 0.112 : 0.134, 0.094, 0, 1, 0.5), ring(1.24, woman ? 0.142 : 0.168, woman ? 0.122 : 0.114, 1, 1, 0, 0.006 + stoop * 0.04),
        ring(1.35, woman ? 0.158 : 0.19, 0.106, 1, 1, 0, stoop * 0.08), ring(1.44 - stoop * 0.06, woman ? 0.098 : 0.114, 0.066, 1, 1, 0, stoop * 0.12), ring(1.455 - stoop * 0.08, 0.055, 0.05, 1, 1, 0, stoop * 0.14)];
    s.tube(rings, n, body, bodyMat);
    const hipRings = hero
      ? [ring(0.84, 0.1, 0.074, 0), ring(0.9, woman ? 0.166 : 0.148, 0.104, 0), ring(0.97, woman ? 0.154 : 0.144, 0.1, 0), ring(1.02, woman ? 0.116 : 0.136, 0.096, 0, 1, 0.5)]
      : [ring(0.84, 0.1, 0.074, 0), ring(0.92, woman ? 0.166 : 0.148, 0.104, 0), ring(1.02, woman ? 0.116 : 0.136, 0.096, 0, 1, 0.5)];
    s.tube(hipRings, n, bottom, sarong ? cloth : CLOTH);
    s.tube([ring(1.42, 0.047, 0.047, 1), ring(1.5 - stoop * 0.05, 0.042, 0.042, 1, 2, 0.5, 0.004 + stoop * 0.1), ring(1.54 - stoop * 0.08, 0.04, 0.04, 2, 2, 0, 0.006 + stoop * 0.14)], near ? Math.max(5, Math.round(n * 0.7)) : 4, skin, SKIN);
    s.ball([0, 1.605 - stoop * 0.1, 0.006 + stoop * 0.18], 0.081, 0.112, 0.095, 2, skin, SKIN, n, lat(14));
    s.ball([0, 1.527 + hY * 0.5, 0.042 + hZ * 0.67], 0.044, 0.03, 0.046, 2, skin, SKIN, Math.max(4, n >> 1), lat(5));
  }
  const human = one && sculpted.meta, neighbour = look.role !== 'player', played = one && (human || !neighbour);
  if (human) faceHuman(s, look, sculpted.meta, !mobile);
  else if (played) faceOn(s, look, !mobile);
  if (near && !played) {
    const face = hero || detail;
    const dark = rgb('#1c1412'), white = rgb('#f2ece4'), iris = rgb(hero ? '#5a3a22' : '#3a2a1a');
    for (const side of [1, -1]) {
      s.ball([side * 0.03, 1.613 + hY, 0.092 + hZ], 0.015, 0.009, 0.006, 2, white, FLAT, face ? 7 : 4, face ? 3 : 2);
      s.ball([side * 0.0295, 1.613 + hY, 0.0972 + hZ], 0.0074, 0.008, 0.0038, 2, iris, FLAT, face ? 6 : 4, face ? 3 : 2);
      s.ball([side * 0.029, 1.613 + hY, 0.0992 + hZ], 0.0038, 0.0044, 0.0022, 2, dark, FLAT, face ? 5 : 3, 2);
      if (hero) s.ball([side * 0.0268, 1.616 + hY, 0.1004 + hZ], 0.0018, 0.0022, 0.0012, 2, rgb('#fff8ef'), FLAT, 4, 2); // eye catchlight
      s.ball([side * 0.031, 1.635 + hY, 0.093 + hZ], 0.022, 0.0048, 0.0065, 2, hair, HAIR, face ? 6 : 4, 3);
      if (hero) s.ball([side * 0.031, 1.628 + hY, 0.092 + hZ], 0.018, 0.0026, 0.005, 2, rgb('#6a4a2a'), SKIN, 5, 2); // eyelid fold
      if (!one) s.ball([side * 0.082, 1.6 + hY, -0.002 + hZ], 0.012, 0.028, 0.017, 2, skin, SKIN, face ? 5 : 4, face ? 4 : 3);
      if (hero) s.ball([side * 0.083, 1.6 + hY, -0.002 + hZ], 0.008, 0.02, 0.011, 2, rgb('#c88f6a'), SKIN, 4, 3); // ear inner (hero only)
    }
    if (!one) s.ball([0, 1.587 + hY, 0.099 + hZ], 0.0095, 0.029, 0.011, 2, skin, SKIN, hero ? 8 : 4, hero ? 6 : 3);
    if (face && !one) s.ball([0, 1.576 + hY, 0.107 + hZ], 0.0085, 0.008, 0.008, 2, skin, SKIN, 5, 4); // nose tip
    if (!one) s.ball([0, 1.569 + hY, 0.102 + hZ], 0.0165, 0.01, 0.0125, 2, skin, SKIN, face ? 7 : 4, face ? 4 : 3);
    if (hero) s.ball([0, 1.551 + hY, 0.096 + hZ], 0.013, 0.0032, 0.006, 2, rgb('#8b4e43'), SKIN, 5, 2); // upper lip
    s.ball([0, 1.545 + hY, 0.094 + hZ], 0.015, 0.0042, 0.007, 2, rgb(woman ? '#a8474c' : '#8a4a42'), FLAT, face ? 7 : 4, face ? 3 : 2);
    if (hero) s.ball([0, 1.541 + hY, 0.087 + hZ], 0.02, 0.005, 0.0065, 2, rgb(woman ? '#9a4250' : '#7a3e3a'), SKIN, 5, 2); // lower lip
  }

  // hair, in four cuts, then what is worn on the head
  if (human) sculpted.meta.low = faceOf(look.who, look.body === 'woman', look.traits).low || 0;
  if (human) growHair(s, look, sculpted.head, sculpted.meta, !mobile, rimOf(look, sculpted.meta), neighbour ? (mobile ? 5 : 8) : undefined);
  else if (played) hairOn(s, look, !mobile);
  else if (one) s.ball([0, 1.616, -0.008], 0.087, 0.112, 0.104, 2, hair, HAIR, 14, 9, (x, y, z) => y > 1.652 || (z < 0.012 && y > 1.57) || (z < -0.05 && y > 1.53));    // over the one body's skull
  else if (hero || detail) s.ball([0, 1.614 + hY, -0.004 + hZ], 0.089, 0.112, 0.102, 2, hair, HAIR, n, lat(14), (x, y, z) => y > (1.662 + hY) || (z < (0.015 + hZ) && y > (1.565 + hY)) || (z < (-0.05 + hZ) && y > (1.53 + hY)));
  else s.ball([0, 1.614 + hY, -0.004 + hZ], 0.089, 0.108, 0.1, 2, hair, HAIR, 3, 2, (x, y, z) => y > (1.666 + hY) || z < (0.01 + hZ));
  if (look.hair === 'long' && one && !played) for (const side of [1, -1]) {      // locks that fall on either side of the face
    s.tube([[side * 0.08, 1.665, -0.012, 0.03, 0.04, 2], [side * 0.094, 1.56, -0.02, 0.026, 0.044, 2], [side * 0.09, 1.44, -0.04, 0.03, 0.05, 1]], 8, hair, HAIR);
  }
  if (look.hair === 'long' && !played) s.tube([[0, 1.33, -0.098, 0.07, 0.026, 1], [0, 1.47, -0.092, 0.084, 0.042, 1, 2, 0.5], [0, 1.6, -0.05, 0.09, 0.062, 2]], n, hair, HAIR);
  if (look.hair === 'bun' && !played) { s.ball([0, 1.592, -0.112], 0.05, 0.047, 0.043, 2, hair, HAIR, near ? 8 : 5, near ? 5 : 3); if (detail) s.tube([[0, 1.57, -0.116, 0.018, 0.01, 2], [0, 1.6, -0.124, 0.01, 0.008, 2]], 5, accent, CLOTH); }
  if (look.hair === 'curly' && !human) {
    const curls = (detail && hero) ? 20 : detail ? 6 : 0;
    for (let i = 0; i < curls; i++) {
      const y = 0.95 - (i + 0.5) / curls * 1.15, r = Math.sqrt(Math.max(0, 1 - y * y)), q = i * 2.4;
      const p = [Math.cos(q) * r * 0.088, 1.62 + y * 0.108, Math.sin(q) * r * 0.098 - 0.006];
      if (p[2] < 0.035 || p[1] > 1.675) s.ball(p, 0.028, 0.028, 0.028, 2, hair, HAIR, 4, 2);
    }
  }
  if (look.hair === 'short' && near && (hero || detail) && !played) { // readable short hair strands
    const count = hero ? 9 : 3;
    for (let i = 0; i < count; i++) {
      const q = -1.0 + i * (2.0 / Math.max(1, count - 1));
      const px = Math.sin(q) * 0.078, pz = Math.cos(q) * 0.09;
      if (pz < -0.01) continue;
      s.tube([[px * 0.9, 1.69, pz * 0.85, 0.011, 0.007, 2], [px, 1.64, pz, 0.012, 0.009, 2], [px * 1.02, 1.605, pz * 0.98, 0.007, 0.005, 2]], 4, hair, HAIR);
    }
  }
  if (human) headwear(s, look, sculpted.meta, !mobile, accent, { CLOTH, BATIK, GLOSS }, sculpted.vertices);      // made to that head
  if (human) { /* above */ } else if (look.gear === 'udeng') {
    const tie = look.role === 'guide' ? rgb('#f4f0e6') : accent, mat = look.role === 'hero' ? BATIK : CLOTH;
    s.tube([[0, 1.648, -0.002, 0.094, 0.107, 2], [0, 1.69, -0.002, 0.089, 0.1, 2], [0, 1.718, -0.006, 0.062, 0.072, 2]], n, tie, mat);
    s.tube([[0, 1.662, 0.102, 0.027, 0.011, 2], [0, 1.712, 0.114, 0.013, 0.008, 2], [0, 1.742, 0.11, 0.003, 0.003, 2]], 8, tie, mat);
  } else if (look.gear === 'hat') {
    s.tube([[0, 1.665, 0, 0.235, 0.235, 2], [0, 1.7, 0, 0.14, 0.14, 2], [0, 1.768, 0, 0.006, 0.006, 2]], n, rgb('#c9a86a'), CLOTH);
  } else if (look.gear === 'panama') {
    s.tube([[0, 1.668, 0, 0.165, 0.172, 2], [0, 1.675, 0, 0.097, 0.108, 2], [0, 1.755, 0, 0.082, 0.094, 2]], n, rgb(look.hat || '#ece2cb'), CLOTH);
  } else if (look.gear === 'helmet') {
    s.ball([0, 1.63, -0.006], 0.104, 0.106, 0.116, 2, accent, FLAT, n, 10, (x, y, z) => y > 1.648 || (z < -0.02 && y > 1.57));
  } else if (look.gear === 'cap') {                // a cap: the crown over the hair, a peak ahead
    s.ball([0, 1.645, -0.008], 0.097, 0.085, 0.108, 2, accent, CLOTH, n, 7, (x, y, z) => y > 1.648);
    s.ball([0, 1.652, 0.104], 0.074, 0.008, 0.07, 2, accent.map(c => c * 0.85), CLOTH, n, 3, (x, y, z) => z > 0.07);
  } else if (look.gear === 'bandana') {
    s.tube([[0, 1.648, -0.002, 0.093, 0.106, 2], [0, 1.678, -0.002, 0.089, 0.102, 2]], n, accent, CLOTH);
  }
  if (look.flower && near && !human) {
    for (let i = 0; i < (detail ? 5 : 4); i++) s.ball([-0.092, 1.642 + 0.019 * Math.sin(i * 1.2566), 0.028 + 0.019 * Math.cos(i * 1.2566)], 0.007, 0.014, 0.014, 2, rgb(look.flower), FLAT, detail ? 5 : 4, 2);
    s.ball([-0.098, 1.642, 0.028], 0.006, 0.008, 0.008, 2, rgb('#f2b01e'), FLAT, 4, 2);
  }

  // arms and hands
  const limb = hero ? (detail ? 10 : near ? 7 : 5) : (detail ? 4 : 3);
  for (const [side, up, fore] of [[1, 3, 4], [-1, 5, 6]]) {
    const x = d => side * (sw + d), sleeve = long ? body : skin, sleeveMat = long ? bodyMat : SKIN, r = woman ? 1.0 : 1.18;
    if (human) continue;                           // MakeHuman's hands have their fingers
    if (one) {                                     // only the fingers stand out of the one body's palm
      const xs = d => side * (0.19 * k + d);
      for (const z of [-0.021, -0.007, 0.007, 0.021]) s.tube([[xs(0.026), 0.736 + Math.abs(z) * 0.35, z + 0.01, 0.0058, 0.0058, fore], [xs(0.028), 0.79, z + 0.011, 0.0072, 0.0072, fore]], 5, skin, SKIN);
      s.tube([[xs(0.017), 0.775, 0.044, 0.0068, 0.0068, fore], [xs(0.026), 0.826, 0.03, 0.0105, 0.0105, fore]], 5, skin, SKIN);
      continue;
    }
    if (hero || detail) s.ball([x(-0.008), 1.366, 0], 0.052 * r, 0.062, 0.052 * r, up, body, bodyMat, Math.max(4, n >> 1), 4);
    s.tube([[x(0.022), 1.11, 0, 0.033 * r, 0.033 * r, up, fore, 0.5], [x(0.013), 1.24, 0, 0.042 * r, 0.042 * r, up], [x(0), 1.38, 0, 0.049 * r, 0.049 * r, up]], limb, sleeve, sleeveMat);
    if (look.topKind === 'tee' && (hero || detail)) s.tube([[x(0.012), 1.25, 0, 0.047, 0.047, up], [x(0), 1.385, 0, 0.055, 0.055, up]], limb, top, CLOTH);
    s.tube([[x(0.032), 0.858, 0, 0.023 * r, 0.02, fore], [x(0.029), 0.96, 0, 0.033 * r, 0.03, fore], [x(0.022), 1.115, 0, 0.035 * r, 0.035 * r, fore, up, 0.5]], limb, sleeve, sleeveMat);
    s.ball([x(0.033), 0.815, 0], 0.016, 0.047, 0.031, fore, skin, SKIN, detail ? 8 : 5, detail ? 5 : 4);
    if (detail && hero) {
    const fingers = [-0.021, -0.007, 0.007, 0.021];
    for (const z of fingers) s.tube([[x(0.033), 0.732 + Math.abs(z) * 0.35, z, 0.0058, 0.0058, fore], [x(0.033), 0.79, z, 0.0074, 0.0074, fore]], 5, skin, SKIN);
    s.tube([[x(0.022), 0.772, 0.04, 0.0072, 0.0072, fore], [x(0.031), 0.826, 0.025, 0.012, 0.012, fore]], 5, skin, SKIN);
  }
  }

  // legs, feet, sandals
  const trousers = look.bottomKind === 'trousers', shorts = look.bottomKind === 'shorts';
  for (const [side, thigh, shin, foot] of [[1, 7, 8, 11], [-1, 9, 10, 12]]) {
    const x = side * 0.095 * k;
    if (one) {
      if (human && look.shoes) shoe(s, sculpted.feet[side > 0 ? 0 : 1], foot, rgb(look.shoes));
      else if (human) { if (look.sandals !== 'bare') sandal(s, sculpted.feet[side > 0 ? 0 : 1], foot, rgb(look.sandals)); }
      else if (look.sandals !== 'bare') s.ball([x, 0.008, 0.042], 0.052, 0.009, 0.124, foot, rgb(look.sandals), FLAT, 8, 3);    // the sole under the one body's foot
      continue;
    }
    if (!sarong) s.tube([[x, 0.49, 0, 0.049, 0.05, thigh, shin, 0.5], [x, 0.7, 0, 0.064, 0.066, thigh], [x, 0.88, 0, 0.078, 0.08, thigh], [x, 0.93, 0, 0.068, 0.072, thigh, 0, 0.5]], limb, trousers || shorts ? bottom : skin, trousers || shorts ? CLOTH : SKIN);
    const calf = [[x, 0.065, 0, 0.029, 0.03, shin], [x, 0.16, 0, 0.031, 0.033, shin], [x, 0.34, -0.009, 0.051, 0.054, shin]];
    s.tube(sarong ? calf : [...calf, [x, 0.5, 0, 0.049, 0.05, shin, thigh, 0.5]], limb, trousers ? bottom : skin, trousers ? CLOTH : SKIN);
    if (hero || detail) {
      s.ball([x, 0.046, 0.04], 0.043, 0.036, 0.105, foot, skin, SKIN, detail ? 5 : 3, 2);
      if (look.sandals !== 'bare') {
        s.ball([x, 0.013, 0.042], 0.054, 0.013, 0.126, foot, rgb(look.sandals), FLAT, detail ? 5 : 3, 2);
        if (hero) s.ball([x, 0.076, 0.07], 0.043, 0.009, 0.013, foot, rgb(look.sandals), FLAT, 6, 3);
      }
    } else {
      s.ball([x, 0.03, 0.04], 0.04, 0.03, 0.1, foot, look.sandals !== 'bare' ? rgb(look.sandals) : skin, look.sandals !== 'bare' ? FLAT : SKIN, 3, 2);
    }
  }

  // the sarong follows the thigh of each side, more and more towards the hem, so that a step stretches it
  if (sarong && human) {                           // round the hips and legs of this body, swinging with the thighs
    const side = px => (px >= 0 ? 7 : 9), give = look.bottomKind === 'skirt' ? y => px => Math.min(0.96, Math.max(0, (0.92 - y) / 0.2)) * Math.min(1, Math.abs(px) / 0.075) : y => px => Math.max(0, (0.93 - y) / 0.8) * Math.min(1, Math.abs(px) / 0.14) * 0.8;      // a short one is cut close: it goes with the thighs
    const g = sculpted.girth, ys = [0.125, 0.22, 0.32, 0.4, 0.47, 0.54, 0.62, 0.7, 0.78, 0.86, 0.93, 0.98, 1.015].filter(y => y >= hem_), dress = look.bottomKind === 'skirt'; if (ys[0] - hem_ > 0.02) ys.unshift(hem_);
    const row = (y, more) => {                      // straight down from the hips, held in at the waist, over the shirt
      const [rx, rz, z] = g(y), hang = Math.max(0, 0.86 - y), [hx, hz, z0] = g(0.86), f = Math.min(1, hang / 0.12);
      return [0, y, z + (z0 * 0.7 - z) * f, (rx + (Math.max(hx * (0.94 - hang * 0.12), rx) - rx) * f) + 0.009 + more, (rz + (Math.max(hz * (0.98 - hang * 0.1), rz) - rz) * f) + 0.009 + more, 0, side, give(y)];
    };
    const n1 = mobile ? 26 : 40;
    s.tube(ys.map(y => row(y, dress ? -0.0035 - 0.005 * Math.max(0, y - 0.93) / 0.085 : 0)), n1, bottom, cloth);      // a dress has no waist of its own: it goes up under the top
    if (look.saput) s.tube([0.66, 0.75, 0.85, 0.93, 1.0].map(y => row(y, 0.006)), n1, [1, 1, 1], POLENG);
    if (!woman && hem_ < 0.3) {                     // what is left of the cloth falls in front in pleats, to a point between the feet: the kancut
      const top_ = look.saput ? 0.7 : 0.965, hem = look.saput ? 0.655 : 0.965, n = mobile ? 9 : 13, wide = y => (0.036 + 0.012 * Math.sin((0.97 - y) * 2.6)) * Math.min(1, (y - 0.062) / 0.2) + 0.0006;
      const rows_ = [top_, 0.64, 0.56, 0.46, 0.36, 0.26, 0.18, 0.12, 0.085, 0.064].filter((y, i) => !i || y < top_).map(y => {
        const [, , z, , rz] = row(Math.max(y, 0.125), 0), w = wide(y), free = Math.max(0, Math.min(1, (hem - y) / 0.1)), off_ = 0.001 + 0.0125 * free, cx = 0.016 + 0.01 * (0.97 - y), k_ = give(Math.max(y, 0.125));
        const p = (u, d) => { const x = cx + u * w; return [x, y, z + rz * Math.sqrt(Math.max(0, 1 - (x / row(Math.max(y, 0.125), 0)[3]) ** 2)) + d, side(x), k_(x)]; };
        return [...Array.from({ length: n }, (_, q) => { const u = -1 + 2 * q / (n - 1), saw = ((u + 1) * 1.5) % 1; return p(u, off_ + 0.0135 * free * (1 - saw) * Math.min(1, w / 0.02)); }), p(1, 0), p(-1, 0)];
      });
      s.loft(rows_, bottom, cloth, 0);
    }
    if (!dress) s.tube((look.belt ? [[0.986, 0.003], [0.988, 0.009], [1.0, 0.0105], [1.012, 0.009], [1.014, 0.001]] : [[0.966, 0.004], [0.97, 0.0095], [0.985, 0.0125], [0.997, 0.0105], [1.012, 0.0125], [1.026, 0.0095], [1.03, 0.001]]).map(([y, more]) => row(y, more)), n1, accent, CLOTH);
    if (!look.belt && hem_ < 0.3) {
    // the sash is knotted on one side, its two ends hanging
    const [kx, kz, kc] = g(1.0), q = 0.42, at = (y, o) => { const [rx, rz, z] = row(y, 0).slice(3, 5).concat(row(y, 0)[2]); return [Math.sin(q) * (rx + o), z + Math.cos(q) * (rz + o)]; }, knot = at(1.0, 0.012);
    s.ball([knot[0], 0.999, knot[1]], 0.021, 0.017, 0.012, 0, accent, CLOTH, 12, 7);
    for (const [d, end] of [[-0.012, 0.79], [0.014, 0.83]]) s.tube([end, end + 0.004, 0.86, 0.92, 0.98, 0.995].map((y, k) => { const p = at(Math.max(y, 0.7), 0.013 + (look.saput ? 0.006 : 0)), w = 0.017 - 0.004 * k / 5; return [p[0] + d * (1.6 - k * 0.2), y, p[1], w, 0.0028, 0, 7, give(y)(p[0]) * 0.9]; }), 8, accent.map(c => c * 0.93), CLOTH);
    }
  }
  if (sarong && !one) {
    const side = px => (px >= 0 ? 7 : 9), give = y => px => Math.max(0, (0.93 - y) / 0.8) * Math.min(1, Math.abs(px) / 0.14) * 0.8;
    const wrapSeg = hero ? (detail ? 18 : near ? 10 : 7) : (detail ? 6 : 5);
    const wrap = (rows, more, colour, mat) => s.tube(rows.map(([y, rx, rz]) => [0, y, 0, (rx + more) * k, (rz + more) * k, 0, side, give(y)]), wrapSeg, colour, mat);
    const rows = hero ? [[0.125, woman ? 0.135 : 0.155, 0.11], [0.3, woman ? 0.128 : 0.145, 0.108], [0.55, woman ? 0.14 : 0.148, 0.11], [0.75, woman ? 0.158 : 0.158, 0.113], [0.9, woman ? 0.172 : 0.155, 0.11], [0.98, woman ? 0.158 : 0.15, 0.104], [1.035, woman ? 0.122 : 0.14, 0.1]]
      : detail ? [[0.125, woman ? 0.135 : 0.155, 0.11], [0.4, woman ? 0.135 : 0.148, 0.11], [0.75, woman ? 0.158 : 0.158, 0.113], [0.98, woman ? 0.158 : 0.15, 0.104], [1.035, woman ? 0.122 : 0.14, 0.1]]
      : [[0.125, woman ? 0.135 : 0.155, 0.11], [0.55, woman ? 0.14 : 0.148, 0.11], [0.9, woman ? 0.172 : 0.155, 0.11], [1.035, woman ? 0.122 : 0.14, 0.1]];
    wrap(rows, 0, bottom, cloth);
    if (hero && detail) s.tube([[0.02, 0.135, 0.116, 0.03, 0.006, 0, 7, give(0.135)(0.02)], [0.016, 0.55, 0.113, 0.024, 0.006, 0, 7, give(0.55)(0.02)], [0.012, 0.98, 0.104, 0.018, 0.006, 0]], 6, bottom.map(c => Math.min(1, c * 1.25)), cloth);
    if (look.saput || look.role === 'hero') {
      if (hero) wrap([[0.62, 0.152, 0.116], [0.8, 0.164, 0.12], [0.98, 0.154, 0.11], [1.03, 0.142, 0.104]], 0.006, look.saput ? [1, 1, 1] : [0.96, 0.93, 0.86], POLENG); // hero: poleng saput
      else if (detail) wrap([[0.7, 0.16, 0.118], [1.0, 0.15, 0.106]], 0.006, [1, 1, 1], POLENG); // guide saput only when readable
    }
    wrap([[0.985, woman ? 0.155 : 0.15, 0.106], [1.035, woman ? 0.124 : 0.142, 0.102]], 0.009, accent, CLOTH);
  }
  if (one) addBody(s, sculpted);
  if (look.extra === 'board') { s.ball([-0.5, 0.96, -0.06], 0.035, 0.96, 0.23, 0, rgb('#f1ece2'), FLAT, 12, 14); s.ball([-0.463, 0.96, -0.06], 0.006, 0.9, 0.03, 0, accent, FLAT, 6, 10); }
  if (look.stick) s.tube([[-sw - 0.085, 0.0, 0.09, 0.011, 0.011, 0], [-sw - 0.06, 0.5, 0.05, 0.012, 0.012, 0], [-sw - 0.035, 0.9, 0.022, 0.0145, 0.0145, 0], [-sw - 0.033, 0.915, 0.02, 0.004, 0.004, 0]], 9, rgb('#6b4a2c'), CLOTH);
  return s.done();
}

/// Someone drawn on the human body, near or far.
const human = look => look.role === 'player' || !!look.who;

/// How fast they go for a state and a `pace`: 1 is an easy walk, or running at ease.
const speedOf = (state, pace) => (state === 'run' ? RUN : EASY) * pace;
const shortOf = look => (look.bottomKind === 'sarong' ? 0.86 : 1) * (look.manner?.step || 1);        // steps held in by the cloth, long or short as theirs are
/// How much of the walk's cycle (in radians) goes by in a metre, so that feet hold the ground (gait.js).
export const gait = (state, look = {}, pace = 1) => ({ rate: TAU / strideLength(speedOf(state === 'run' ? 'run' : 'walk', pace), shortOf(look)) });

/// Standing at ease: the weight on one leg (`on`: 1 the left, -1 the right, between them on both), the hip out over it,
/// the shoulders the other way, the other knee loose and that foot a little ahead; arms that hang and are never quite still.
function stand(p, on, t) {
  const sin = Math.sin, free = Math.abs(on), l = Math.max(0, -on), r = Math.max(0, on);
  p.shift = 0.03 * on; p.tilt = 0.055 * on; p.ol += 0.05 * r; p.or += 0.05 * l; p.side = -0.085 * on; p.hip = 0.05 * on; p.twist = -0.03 * on;
  p.tl += 0.17 * l; p.kl += 0.3 * l; p.tr += 0.17 * r; p.kr += 0.3 * r; p.out = 0.1 + 0.08 * free; p.lean -= 0.02;
  if (!p.al) { p.al = 0.02 + 0.05 * l + 0.02 * sin(t * 0.9); p.el = 0.24 + 0.08 * l + 0.03 * sin(t * 0.7); p.wl = -0.35; p.hl = 0.06; }
  if (!p.ar) { p.ar = 0.02 + 0.05 * r - 0.02 * sin(t * 0.8); p.er = 0.24 + 0.08 * r + 0.03 * sin(t * 0.6 + 1); p.wr = -0.35; p.hr = 0.06; }
}

/// Those who stand on their own two feet: their steps are worked out one foot at a time.
const UPRIGHT = new Set(['walk', 'idle', 'talk', 'wave', 'scatter', 'angle', 'kite', ...GESTURES]);
const STRANGE = [10, 16];            // metres, phone and computer: how close a stranger must be for a body as fine as the neighbours'
const CARRYING = { carry: 'walk', held: 'idle', shade: 'walk', shaded: 'idle', tray: 'walk', haul: 'walk', haulstill: 'idle' };
/// Arms worked out so that the palm comes to the rim of a basket on the head, or round a pole held in front: forward,
/// out, elbow, elbow sideways.
const TO_HEAD = [-0.04, 2.04, -0.04, 1.86], ON_POLE = [[0.21, 0.08, 0.76, -1.05], [0.68, 0.26, 0.84, -1.6]];

/// The front crawl, one arm: [where in the cycle, arm forward, arm out from the body, elbow, forearm in the plane of the arm].
/// Overhead is 'out' by almost half a turn, not 'forward': so the shoulder goes there and back between two bounds and never
/// right round. In at the width of the shoulder, down, under the body with a bent elbow, out by the hip, back over the water
/// with the elbow high and the hand hanging.
const STROKE = [
  [0.00, 0.12, 2.86, 0.34, -0.22], [0.10, 0.06, 3.00, 0.08, -0.02], [0.22, 0.42, 2.45, 0.70, 0.02], [0.34, 0.72, 1.70, 1.15, 0.02], [0.46, 0.66, 0.85, 0.85, 0.02],
  [0.56, 0.10, 0.24, 0.24, 0.02], [0.66, -0.36, 0.78, 1.10, 0.20], [0.78, -0.42, 1.62, 1.55, 0.55], [0.90, -0.14, 2.45, 1.00, 0.20]];
export const ROLL = 0.61, BREATH = 3;                    // radians the body rolls to each side; one breath in so many cycles
function stroke(u) {
  u -= Math.floor(u); const n = STROKE.length; let i = 0; while (i < n - 1 && STROKE[i + 1][0] <= u) i++;
  const key = k => STROKE[(k + n) % n], when = k => key(k)[0] + Math.floor(k / n), h = when(i + 1) - when(i), t = (u - when(i)) / h, t2 = t * t, t3 = t2 * t;
  return [1, 2, 3, 4].map(c => { const a = key(i)[c], b = key(i + 1)[c], ma = (b - key(i - 1)[c]) / (when(i + 1) - when(i - 1)) * h, mb = (key(i + 2)[c] - a) / (when(i + 2) - when(i)) * h; return a * (2 * t3 - 3 * t2 + 1) + ma * (t3 - 2 * t2 + t) + b * (3 * t2 - 2 * t3) + mb * (t3 - t2); });
}
/// How far the body is rolled about its length at `ph` of the stroke: the shoulder whose arm comes back over the water is up.
export const rolled = ph => ROLL * Math.cos(ph - 0.8 * TAU);
/// The whole pose at `ph` (one cycle is a turn): arms in opposition, six beats of the legs, the face down in the water but for a
/// breath to the side. `board`: paddling on a surfboard, which the arms go round and the body does not roll on.
function crawl(ph, board = false) {
  const u = ph / TAU, [al, ol, el, bl] = stroke(u), [ar, or, er, br] = stroke(u + 0.5), turn = board ? 0 : rolled(ph), beat = Math.sin(ph * 3);
  const round = u - BREATH * Math.floor(u / BREATH), air = board ? 0 : Math.exp(-(((round - 0.34) / 0.13) ** 2));       // the right arm is on its way back
  const wide = (v, e) => board ? v + 0.7 * Math.min(1, e) : v + 1e-3;
  return { al, ar, ol, or, el: board ? el * 0.6 : el, er: board ? er * 0.6 : er, bl: wide(bl, el), br: wide(br, er), wl: -0.1, wr: -0.1, lean: board ? -0.24 : 0, twist: 0.12 * turn / ROLL, turn: -turn * (1 - air) - 0.95 * air, nod: board ? -0.62 : -0.34 + 0.12 * air,
    tl: 0.02 + 0.17 * beat, tr: 0.02 - 0.17 * beat, kl: 0.1 + 0.2 * Math.max(0, -Math.sin(ph * 3 + 0.7)), kr: 0.1 + 0.2 * Math.max(0, Math.sin(ph * 3 + 0.7)), fl: 0.95, fr: 0.95, out: 0.04, spread: 0.03 };
}

/// Where the joints are asked to be. Angles in radians: a = arm forward, o = arm out, e = elbow, t = thigh forward,
/// k = knee; l and r are the two sides. shift, tilt, hip: the pelvis sideways (metres), rolled, turned; twist, side: the
/// chest turned, rolled; f: a foot pitched, toes down; out: toes turned out; tuck: forearms towards the body.
export function posture(state, look, t, ph, pace = 1, a = null) {
  if (CARRYING[state]) {                                                          // walking or waiting, with the arms taken
    const p = posture(CARRYING[state], look, t, ph, pace);
    if (state === 'haul' || state === 'haulstill') {                              // a parcel held before one, in both hands
      [p.al, p.ol, p.el, p.bl, p.wl, p.hl] = [p.ar, p.or, p.er, p.br, p.wr, p.hr] = ARMS.box; p.lean = 0.02; p.twist *= 0.4;
    } else if (state === 'tray') { if (!single(a)) [p.al, p.ol, p.el, p.bl, p.wl, p.hl] = ARMS.box; [p.ar, p.or, p.er, p.br, p.wr, p.hr] = ARMS.box; p.nod = 0.06; } else
    if (state === 'carry' || state === 'held') {                                  // a hand to the basket on the head, which does not sway
      const [a, o, e, b] = TO_HEAD;
      if (look.left) Object.assign(p, { al: a, ol: o, el: e, bl: b }); else Object.assign(p, { ar: a, or: o, er: e, br: b });
      p.lean = 0.01; p.nod = 0; p.turn = 0; p.side *= 0.25; p.twist *= 0.4;
      p[look.left ? 'ar' : 'al'] *= 0.55;
    } else {                                                                      // both hands round an upright pole
      const [low, high] = ON_POLE;
      Object.assign(p, { ar: low[0], or: low[1], er: low[2], br: low[3], al: high[0], ol: high[1], el: high[2], bl: high[3], lean: 0, tuck: 0 });
      p.side *= 0.3; p.twist *= 0.3; p.turn *= 0.5;
    }
    return p;
  }
  const sin = Math.sin, role = look.role, p = { lean: look.stoop || 0, nod: 0, turn: 0, al: 0, ar: 0, ol: 0.075, or: 0.075, el: 0.18, er: 0.18, tl: 0, tr: 0, kl: 0.03, kr: 0.03, wave: 0, bl: 0, br: 0,
    shift: 0, tilt: 0, twist: 0, side: 0, fl: 0, fr: 0, out: 0.1, tuck: 0.02, tip: 0, wl: 0, wr: 0, hl: 0, hr: 0 };
  if (state === 'walk' || state === 'run') {
    stride(p, speedOf(state, pace), ph / TAU - 0.25, { short: shortOf(look), own: look.own || 1 });
    if (look.manner) { const { sway, toes, hold, chin, lean } = look.manner; for (const k of ['twist', 'tilt', 'hip', 'side', 'shift']) p[k] *= sway; p.out += toes; p.ol += hold; p.or += hold; p.nod += chin; p.lean += lean; }      // everyone walks in their own way (looks.js)
    if (look.stick) { p.ar *= 0.5; p.er = 0.3; }
  } else if (state === 'talk') {
    speaking(p, t); stand(p, sin(t * 0.23) > 0 ? 1 : 0.4, t);
  } else if (GESTURES.has(state) || state === 'wave') {      // in Bali one greets with joined palms; visitors raise a hand
    gesture(p, state !== 'wave' ? state : look.bottomKind === 'sarong' && !look.stick ? 'greet' : 'hail', ph, t, a); if (state === 'stretch') { p.out = 0.16; p.tl = p.tr = 0.02; } else if (state !== 'take') stand(p, state === 'phone' ? 0.8 * Math.sign(sin(t * 0.19)) : 0.35, t);
  } else if (state === 'ride') {                                                  // astride a scooter, feet on its board
    p.lean = 0.2; p.nod = -0.02; p.tl = p.tr = 1.36; p.kl = p.kr = 1.42; p.al = p.ar = 1.36; p.el = p.er = 0.16; p.ol = p.or = 0.12;
  } else if (state === 'pedal') {
    const turn = s => (1 + sin(ph + s)) / 2;
    p.lean = 0.42; p.al = p.ar = 1.36; p.el = p.er = 0.2; p.ol = p.or = 0.06;
    p.tl = 0.5 + 0.75 * turn(0); p.kl = 0.45 + 1.0 * turn(0.6); p.tr = 0.5 + 0.75 * turn(Math.PI); p.kr = 0.45 + 1.0 * turn(Math.PI + 0.6);       // the knee ahead of the thigh, so that the foot goes round
  } else if (state === 'sail') {                                                  // on a bench, both hands ahead
    p.lean = 0.1; p.tl = p.tr = 1.4; p.kl = p.kr = 1.2; p.al = p.ar = 0.95; p.el = p.er = 0.55; p.ol = p.or = 0.02;
  } else if (state === 'paddle') {                                                // sitting low in a kayak, legs ahead: one blade goes in on one side, then the other
    const s = sin(ph), c = Math.cos(ph);
    p.lean = 0.1 + 0.03 * c * c; p.twist = 0.3 * c; p.tl = p.tr = 1.86; p.kl = p.kr = 0.88; p.out = 0.08; p.fl = p.fr = 0.1; p.nod = 0.02;
    p.ar = 1.02 - 0.34 * s + 0.12 * c; p.er = 0.72 + 0.3 * s; p.al = 1.02 + 0.34 * s - 0.12 * c; p.el = 0.72 - 0.3 * s; p.or = p.ol = 0.34;
  } else if (state === 'astride') {                                               // on a surfboard, legs in the water, waiting for a wave
    p.lean = 0.12 + 0.02 * sin(t * 0.9); p.tl = p.tr = 0.98; p.spread = 0.46; p.kl = 0.95 + 0.16 * sin(t * 0.8); p.kr = 0.95 - 0.16 * sin(t * 0.8); p.al = 0.62; p.ar = 0.58; p.el = p.er = 0.5; p.ol = p.or = 0.10; p.fl = p.fr = 0.5; p.turn = 0.2 * sin(t * 0.27);
  } else if (state === 'surf') {                                                  // up on it, side on, low over bent knees, the arms for balance
    const s = sin(t * 2.1), c = sin(t * 1.3 + 1);
    p.lean = 0.42 + 0.06 * s; p.tl = 0.98 + 0.08 * c; p.tr = 0.92 - 0.08 * c; p.kl = 1.42 + 0.1 * s; p.kr = 1.34 - 0.1 * s; p.spread = 0.34; p.out = 0.18; p.al = 0.42 + 0.12 * c; p.ar = 0.36 - 0.12 * c; p.ol = 1.02 + 0.14 * s; p.or = 1.10 - 0.14 * s; p.el = 0.42; p.er = 0.5; p.nod = -0.2;
  } else if (state === 'swim') {                                                  // roam.js lays the body down: `ph` is the stroke; pace: -1 on the back, 0 upright, 1 breaststroke, 2 crawl
    const c = Math.cos(ph), s = sin(ph), up = 1 - Math.min(1, Math.abs(pace));
    if (pace < 0) { p.al = p.ar = 0.25 + 0.12 * sin(t * 1.1); p.ol = p.or = 1.15 + 0.12 * sin(t * 1.1); p.el = p.er = 0.2; p.tl = 0.1 + 0.1 * sin(t * 2.4); p.tr = 0.1 - 0.1 * sin(t * 2.4); p.kl = p.kr = 0.14; p.fl = p.fr = 0.7; p.out = 0.2; p.nod = 0.22; }
    else {                                                                        // breaststroke: out to the sides, in under the chest, and shot ahead; the legs draw up and close
      const pull = Math.max(0, s), kick = Math.max(0, -Math.cos(ph + 0.5)), k = 1 - up;
      p.al = p.ar = (0.08 + 0.72 * pull) * k + (0.62 + 0.12 * sin(t * 2.6)) * up; p.ol = p.or = (2.98 - 1.42 * pull) * k + (0.62 + 0.3 * sin(t * 2.6)) * up; p.el = p.er = (0.1 + 1.85 * pull * pull) * k + 0.5 * up; p.bl = p.br = 1e-3;       // overhead is far out, as in the crawl below
      p.tl = 0.85 * kick * k + (0.55 + 0.32 * sin(t * 3.2)) * up; p.tr = 0.85 * kick * k + (0.55 - 0.32 * sin(t * 3.2)) * up; p.kl = (0.1 + 1.6 * kick) * k + (0.75 + 0.4 * sin(t * 3.2 + 1)) * up; p.kr = (0.1 + 1.6 * kick) * k + (0.75 - 0.4 * sin(t * 3.2 + 1)) * up;
      p.spread = 0.4 * kick * k + 0.12 * up; p.fl = p.fr = 0.8 * (1 - kick) * k; p.nod = -0.95 * k + 0.02; p.wl = p.wr = -0.6;
      if (pace > 1) { const to = crawl(ph, pace > 2.5), f = Math.min(1, pace - 1), soft = f * f * (3 - 2 * f); for (const key in to) p[key] = (p[key] || 0) + (to[key] - (p[key] || 0)) * soft; }
    }
  } else if (state === 'dance') {                                                 // moves.js: which one, and where in it
    dance(p, a?.dance, ph, look.sway ?? 0.5);
  } else if (QUARREL.has(state)) {
    quarrel(p, state, ph, t);
  } else if (state === 'climb' && a?.leap) {                                        // a cat's leap (roam.js): gathered, laid out over the wall with the legs together, down on bent knees
    const { over, side, tall } = a.leap, s = v => { const f = Math.min(1, Math.max(0, v)); return f * f * (3 - 2 * f); }, gather = sin(Math.PI * Math.min(1, ph / (tall ? 0.16 : 0.2))), land = sin(Math.PI * Math.min(1, Math.max(0, (ph - 0.8) / 0.2))) ** 0.8, spring = s((ph - 0.1) / 0.1) * (1 - s((ph - 0.3) / 0.14)), falls = s((ph - 0.62) / 0.12) * (1 - s((ph - 0.84) / 0.1)), hang = tall ? s((ph - 0.12) / 0.08) * (1 - s((ph - 0.3) / 0.14)) : 0;
    const near = side > 0 ? ['tl', 'kl', 'fl'] : ['tr', 'kr', 'fr'], far = side > 0 ? ['tr', 'kr', 'fr'] : ['tl', 'kl', 'fl'];
    p.lean = 0.42 * gather + 0.16 * spring + 0.30 * over + 0.46 * land; p.nod = -0.18 * over - 0.12 * gather - 0.1 * land; p.turn = 0.35 * over * side; p.cock = -0.45 * over * side; p.side = -0.16 * over * side; p.twist = 0.12 * over * side;
    for (const [[t_, k_, f_], upper] of [[near, 1], [far, 0]]) { p[t_] = 0.78 * gather - 0.12 * spring + (upper ? 0.98 : 0.78) * over + 0.42 * falls + 1.02 * land + hang * (upper ? 1.15 : 0.1); p[k_] = 1.25 * gather + 0.12 * spring + (upper ? 1.02 : 0.52) * over + 0.38 * falls + 1.72 * land + hang * (upper ? 1.5 : 0.25); p[f_] = 0.5 * over + 0.55 * spring + 0.25 * falls; }
    p.out = 0.05 + 0.12 * land; p.spread = 0.03 + 0.07 * land;
    const held = side > 0 ? ['ar', 'or', 'er'] : ['al', 'ol', 'el'], free = side > 0 ? ['al', 'ol', 'el'] : ['ar', 'or', 'er'];
    p[held[0]] = -0.7 * gather + 1.2 * spring + 0.6 * over + 0.75 * land; p[held[1]] = 0.15 + 0.4 * over; p[held[2]] = 0.5;
    p[free[0]] = -0.75 * gather + 1.1 * spring + 0.25 * over + 0.55 * land; p[free[1]] = 0.15 + 1.25 * over + 0.45 * falls + 0.3 * land; p[free[2]] = 0.5 - 0.2 * over + 0.25 * land;
  } else if (state === 'climb') {                                                 // `ph` from 0 to 1: hands up on the wall, a knee over it, down with bent knees
    const up = Math.sin(Math.PI * Math.min(1, ph / 0.62)), land = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (ph - 0.72) / 0.28)))), press = Math.min(1, Math.max(0, (ph - 0.18) / 0.3));
    p.lean = 0.1 + 0.5 * up + 0.28 * land; p.al = p.ar = (2.35 - 1.75 * press) * up + 0.5 * land; p.el = p.er = 0.35 + 0.5 * up * (1 - press) + 0.35 * land; p.ol = p.or = 0.16 + 0.1 * up;
    p.tl = 1.55 * up * press + 0.75 * land; p.kl = 1.75 * up * press + 1.25 * land; p.tr = 0.55 * up * press + 0.6 * land; p.kr = 0.95 * up * press + 1.15 * land; p.nod = -0.1 * up; p.out = 0.12;
  } else if (state === 'rest') {                                                  // on a lounger, leaning back on the hands
    p.lean = -0.42 + 0.01 * sin(t * 1.4); p.tl = 1.5; p.tr = 1.42; p.kl = 0.12; p.kr = 0.38; p.al = p.ar = -0.35; p.el = p.er = 0.1; p.ol = p.or = 0.3; p.nod = -0.16; p.turn = 0.12 * sin(t * 0.3);
  } else if (state === 'crouch') {                                                // one hand held out, low
    p.lean = 0.5; p.tl = p.tr = 1.2; p.kl = p.kr = 1.62; p.ar = 0.8 + 0.1 * sin(t * 4); p.er = 0.25; p.al = 0.5; p.el = 0.9; p.nod = 0.22;
  } else if (state === 'squat') {                                                 // down on one's heels, arms over the knees, as one waits here
    p.lean = 0.42; p.tl = 1.98; p.tr = 1.92; p.kl = 2.42; p.kr = 2.36; p.out = 0.3; p.al = p.ar = 0.98 + 0.02 * sin(t * 0.8); p.el = 0.3; p.er = 0.42; p.ol = p.or = 0.12; p.nod = -0.16 + 0.04 * sin(t * 0.5); p.turn = 0.25 * sin(t * 0.33);
  } else if (state === 'offer') {                                                 // down on the heels, both hands before the chest
    p.lean = 0.46; p.tl = p.tr = 1.2; p.kl = p.kr = 1.62; p.al = 0.62; p.ar = 0.72 + 0.12 * sin(t * 1.6); p.el = p.er = 1.35; p.ol = p.or = -0.12; p.nod = 0.3;
  } else if (state === 'mallet') {                                                // seated at the keys; `ph` is the stroke
    p.lean = 0.2; p.tl = p.tr = 1.3; p.kl = p.kr = 0.95; p.ol = p.or = 0.1; p.ar = 0.75 + 0.35 * ph; p.er = 0.95 - 0.5 * ph; p.al = 0.7; p.el = 0.75; p.nod = 0.28;
  } else if (state === 'plant') {                                                 // bent double over the mud
    p.lean = 1.05; p.tl = 0.34; p.tr = 0.12; p.kl = 0.42; p.kr = 0.3; p.al = 1.25; p.el = 0.3; p.ar = 1.35 + 0.16 * sin(t * 3); p.er = 0.2 + 0.18 * sin(t * 3); p.nod = 0.1;
  } else if (state === 'scatter') {
    p.lean = 0.16; p.ar = 1.0 + 0.45 * sin(t * 6); p.er = 0.45; p.or = 0.3; p.al = 0.5; p.el = 1.2; p.nod = 0.2;
  } else if (state === 'angle') {                                                 // both hands on the rod
    p.lean = -0.04; p.ar = 0.62 + 0.03 * sin(t * 1.3); p.er = 0.85; p.al = 0.8; p.el = 0.7; p.ol = -0.22; p.or = 0.02; p.tl = 0.12; p.tr = -0.08; p.nod = 0.06;
  } else if (state === 'kite') {                                                  // looking up, one hand paying out the thread
    p.lean = -0.1; p.ar = 1.7 + 0.18 * sin(t * 2.2); p.er = 0.5; p.al = 1.15 - 0.18 * sin(t * 2.2); p.el = 0.95; p.nod = -0.42; p.tl = 0.1; p.tr = -0.12;
  } else if (TRAINING.has(state)) {                                               // at the gym: `ph` is how far along the movement they are
    train(p, state, ph, t);
  } else if (state === 'sit') {                                                   // on a thwart or a low bench, hands busy between the knees
    p.lean = 0.12 + 0.02 * sin(t * 0.6); p.tl = 1.42; p.tr = 1.36; p.kl = 1.5; p.kr = 1.42; p.fl = 0.08; p.fr = 0.06; p.out = 0.16;
    p.al = 0.62 + 0.05 * sin(t * 2.1); p.ar = 0.6 - 0.05 * sin(t * 2.1); p.el = 0.95 + 0.12 * sin(t * 2.1); p.er = 1 + 0.12 * sin(t * 2.1 + 1.2); p.tuck = 0.35; p.nod = 0.22; p.turn = 0.12 * sin(t * 0.37);
  } else if (state === 'work' && role === 'elder') {
    p.lean = 0.6; p.al = 0.95; p.ar = 0.9; p.el = 0.3 + 0.28 * sin(t * 2.2); p.er = 0.45 + 0.28 * sin(t * 2.2 + 1); p.tl = 0.16; p.kl = p.kr = 0.26; p.nod = 0.1;
  } else if (state === 'work' && role === 'fisher') {                             // mending the net
    p.lean = 0.2; p.al = 0.72 + 0.14 * sin(t * 3); p.ar = 0.72 - 0.14 * sin(t * 3); p.el = 1.1; p.er = 1.1 + 0.22 * sin(t * 6); p.nod = 0.3;
  } else if (state === 'work') {                                                  // sanding, stroke after stroke
    p.lean = 0.22; p.ar = 0.8 + 0.3 * sin(t * 5.5); p.er = 0.9; p.al = 0.5; p.el = 1.15; p.nod = 0.24;
  } else {
    const own = look.manner, beat = own?.beat || 1, off = own?.phase || 0;
    p.turn = 0.2 * sin(t * 0.53 * beat + off) + 0.1 * sin(t * 1.31 + off); p.nod = 0.03 * sin(t * 0.71 + 1) + (own?.chin || 0);
    stand(p, Math.max(-1, Math.min(1, 3.2 * sin(t * 0.31 * beat + 0.9 + off))), t);                  // the weight goes from one leg to the other, and stays there a while
    if (own) { p.out += own.toes; p.ol += own.hold; p.or += own.hold; if (state === 'idle' && a && !a.hold && !a.load && !a.sits && !a.seat && !look.stick && !['vendor', 'guide'].includes(role)) atRest(p, own, look.shape?.fat || 0, t); }
    if (role === 'vendor') { p.al = 0.42; p.el = 1.05; p.ar = 0.5 + 0.24 * sin(t * 0.9); p.er = 0.92; }
    if (role === 'guide' && sin(t * 0.55) > 0.35) { p.ar = 1.15; p.er = 0.22; p.or = 0.25; }
    if (look.stick) { p.ar = 0.22; p.er = 0.28; }
  }
  return p;
}

/// A turn about the joint at [x, y, z]: Rz * Ry * Rx, column by column.
export function joint([x, y, z], ax = 0, ay = 0, az = 0) {
  const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
  const a = cz * cy, b = sz * cy, c = -sy, d = cz * sy * sx - sz * cx, e = sz * sy * sx + cz * cx, f = cy * sx;
  const g = cz * sy * cx + sz * sx, h = sz * sy * cx - cz * sx, i = cy * cx;
  return [a, b, c, 0, d, e, f, 0, g, h, i, 0, x - a * x - d * y - g * z, y - b * x - e * y - h * z, z - c * x - f * y - i * z, 1];
}
const SEAT = 0.86, RUNG = 0.29;                       // metres from the sole to what one sits on; how high the rung of a bar stool is
/// Sitting down on something `h` metres high, `f` of the way (0 standing, 1 seated): the thighs come up as far as brings the
/// feet to the ground, or on a high stool to its rung, the hips go square; what the arms and the head do is left as it is.
export function seatedLegs(p, h, f, flat = false) {
  if (flat === 'bed') {                                                           // legs along the mattress, one knee up a little, heels on it; what the hands lean on is beside the hips
    const lay = { tl: 1.82, kl: 0.66, tr: 1.56, kr: 0.1, fl: 0, fr: 0, out: 0.1, shift: 0, tilt: 0, hip: 0, side: 0, ...(p.al < 0 && { al: -0.62, ar: -0.62, el: 0.5, er: 0.5, ol: 0.1, or: 0.1 }) };
    for (const key in lay) p[key] = (p[key] || 0) + (lay[key] - (p[key] || 0)) * f; return p;
  }
  if (!flat && h > 0.62) h -= RUNG;
  const thigh = flat ? 1.5 : Math.acos(Math.max(-0.35, Math.min(0.8, (h + 0.04 - 0.5) / 0.4))), knee = flat ? 0.14 : thigh, to = (key, v) => { p[key] = (p[key] || 0) + (v - (p[key] || 0)) * f; };
  to('tl', thigh); to('tr', thigh - 0.04); to('kl', knee + (flat ? 0.3 : 0.06)); to('kr', knee - (flat ? 0 : 0.14)); to('fl', 0); to('fr', 0); to('out', 0.16);
  for (const key of ['shift', 'tilt', 'hip', 'side']) to(key, 0);
  return p;
}
const UNIT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/// The 13 bone matrices of a posture, and how high the lower sole stands (the figure is set down by that much).
export function skeleton(p, breath = 0, k = 1) {
  const sw = 0.19 * k, shift = p.shift || 0, tilt = p.tilt || 0, hip = p.hip || 0, tuck = p.tuck || 0;
  const hips = shift || tilt || hip ? joint([0, 0.95, 0], 0, hip, tilt) : [...UNIT];
  hips[12] += shift;
  const chest = multiply(hips, joint([0, 1.02, 0], p.lean, (p.twist || 0) - hip, (p.side || 0) - tilt)), bones = [hips, chest];
  chest[13] += breath;
  bones.push(multiply(chest, joint([0, 1.46, 0], p.nod - p.lean * 0.55, p.turn, (p.cock || 0) - (p.side || 0) * 0.8)));
  for (const [side, a, o, e, b] of [[1, p.al, p.ol, p.el, p.bl], [-1, p.ar, p.or, p.er, p.br]]) {
    const upper = multiply(chest, joint([side * sw, 1.38, 0], -a, 0, side * o));
    bones.push(upper, multiply(upper, joint([side * (sw + 0.022), 1.11, 0], -e, 0, side < 0 && o > 1.5 && !b ? -(0.6 + p.wave) : side * ((b || 0) - tuck))));
  }
  const feet = [], plant = shift / 0.82;               // the legs lean back under a pelvis that has moved, so that feet stay where they are
  let sole = Infinity;
  for (const [side, t, knee, pitch] of [[1, p.tl, p.kl, p.fl || 0], [-1, p.tr, p.kr, p.fr || 0]]) {
    const thigh = multiply(hips, joint([side * 0.095 * k, 0.9, 0], -t, -hip + side * (p.out || 0), side * (p.spread || 0) - plant - tilt)), shin = multiply(thigh, joint([side * 0.095 * k, 0.5, 0], knee));
    const foot = multiply(shin, joint([side * 0.095 * k, 0.08, 0], t - knee + pitch, 0, plant));
    bones.push(thigh, shin);
    feet.push(foot);
    for (const z of [-0.045, 0.13]) sole = Math.min(sole, foot[1] * side * 0.095 * k + foot[9] * z + foot[13]);      // its heel, its toes
  }
  return { bones: [...bones, ...feet], sole: sole - (p.air || 0) };                    // in the air between two running steps
}

const SKINNED = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in vec4 aData;
layout(location = 4) in vec2 aUv;
layout(location = 5) in vec4 aSkin;      // where this point of a skin lies on the map of skins, how far to believe it, and which of the two maps
uniform mat4 uViewProj, uBones[13];
uniform vec4 uExpr;     // talk, smile, surprise, blink
uniform vec4 uFeel;     // what the brows and the lids do (feelings.js): furrow, inner ends up, raised, lids (-1 shut, 1 wide)
uniform vec4 uMood;     // corners of the mouth down, lips pressed, nose wrinkled, cheeks raised
uniform vec4 uSight;    // where the eyes look (across, up), how wide the pupils are, how much the eyes turn towards each other
uniform vec4 uMove;     // moveSpeed, stridePhase, time, isHero
uniform vec4 uFace;     // how far this face is from the one the numbers below were written for: x, y and z at the eyes, w the mouth's height
uniform float uFloor;   // the ground under the figure
uniform vec3 uToes;     // how far the toes of the left and the right foot bend up from the ball; how wide the skeleton is, 0 for a beast's
/// A foot rolls over its ball: the toes stay on the ground while the heel lifts.
vec3 toed(vec3 p) {
  int b = int(aData.y + 0.5);
  float up = (b == 11 ? uToes.x : b == 12 ? uToes.y : 0.0) * smoothstep(0.1, 0.145, p.z);
  if (up <= 0.0) return p;
  float y = p.y - 0.012, z = p.z - 0.118, c = cos(up), s = sin(up);
  return vec3(p.x, 0.012 + y * c + z * s, 0.118 + z * c - y * s);
}
/// Where the bone of a child joins its parent's (the joints of skeleton()).
vec3 jointOf(int b) {
  float s = (b < 7 ? b < 5 : b == 7 || b == 8 || b == 11) ? uToes.z : -uToes.z;
  if (b < 3) return vec3(0.0, b == 1 ? 1.02 : 1.46, 0.0);
  if (b < 7) return b == 3 || b == 5 ? vec3(s * 0.19, 1.38, 0.0) : vec3(s * (0.19 + 0.022 / uToes.z), 1.11, 0.0);
  return vec3(s * 0.095, b > 10 ? 0.08 : b == 8 || b == 10 ? 0.5 : 0.9, 0.0);
}
/// The skin between two bones turns part of the way about the joint they share. The plain average of the two cuts the
/// corner: a knee bent to 130 degrees kept two fifths of its thickness and opened like a cup. It is right in the crease
/// though, behind a knee and inside an elbow, where the skin has to go in.
mat4 bone() {
  int i = int(aData.y), j = int(aData.z);
  mat4 a = uBones[i], b = uBones[j], m = a * (1.0 - aData.w) + b * aData.w;
  if (uToes.z <= 0.0 || aData.w <= 0.0 || aData.w >= 1.0) return m;
  float size = length(a[0].xyz);
  vec3 o = jointOf(max(i, j)), x = normalize(m[0].xyz), y = normalize(m[1].xyz - x * dot(x, m[1].xyz)), at = (m * vec4(o, 1.0)).xyz;
  mat3 r = mat3(x, y, cross(x, y)) * size;
  int k = max(i, j);
  float crease = k == 8 || k == 10 ? smoothstep(-0.01, -0.06, aPos.z) : k == 4 || k == 6 ? smoothstep(0.02, 0.055, aPos.z) : 0.0;
  return mat4(vec4(r[0], 0.0), vec4(r[1], 0.0), vec4(r[2], 0.0), vec4(at - r * o, 1.0)) * (1.0 - crease) + m * crease;
}
// A sarong hangs from the hips and swings towards one thigh. Standing and walking it keeps that; once both thighs come
// up (sitting, squatting, kneeling, astride) it lies along both thighs and wraps both shins instead, and what would go
// under the ground rests on it. Its middle goes with the two legs at once.
float draped = 0.0;
mat4 cloth() {
  mat4 b = bone();
  draped = 0.0;
  int z = int(aData.z + 0.5);
  if (int(aData.y + 0.5) != 0 || (z != 7 && z != 9)) return b;
  vec3 up = normalize(uBones[0][1].xyz);
  float raised = smoothstep(0.8, 0.42, max(dot(normalize(uBones[7][1].xyz), up), dot(normalize(uBones[9][1].xyz), up)));
  if (abs(uFace.y) > 0.0) {                         // on the one played, the hem goes with the shins: a step carries it, and no calf comes through
    float f = smoothstep(-0.05, 0.05, aPos.x), hem = smoothstep(0.56, 0.34, aPos.y) * (1.0 - raised) * 0.92;
    b = b * (1.0 - hem) + (uBones[10] * (1.0 - f) + uBones[8] * f) * hem;
  }
  draped = raised * smoothstep(0.97, 0.84, aPos.y);
  if (draped <= 0.0) return b;
  float f = clamp(0.5 + aPos.x / 0.19, 0.0, 1.0), low = smoothstep(0.6, 0.4, aPos.y);
  mat4 lap = uBones[9] * (1.0 - f) + uBones[7] * f, shins = uBones[10] * (1.0 - f) + uBones[8] * f;
  return b * (1.0 - draped) + (lap * (1.0 - low) + shins * low) * draped;
}
${FINGERS_GLSL}
/// The forearm turns along its length and the hand bends at the wrist, and leans towards the thumb (the same as wrist() in
/// gestures.js).
uniform vec4 uWrist;    // turn of the left and the right, bend of the left and the right
vec3 handed(vec3 v, bool point) {
  int b = int(aData.y + 0.5);
  if (b != 4 && b != 6) return v;
  float s = b == 4 ? 1.0 : -1.0, h = s * (b == 4 ? uWrist.z : uWrist.w) * smoothstep(0.87, 0.8, aPos.y), w = s * (b == 4 ? uWrist.x : uWrist.y) * smoothstep(1.06, 0.85, aPos.y);
  vec3 o = point ? vec3(s * 0.212, 0.845, 0.026) : vec3(0.0);
  v -= o;
  float c = cos(h), n = sin(h); v = vec3(c * v.x + n * v.y, c * v.y - n * v.x, v.z);
  float d = (b == 4 ? uGrip[3].w : uGrip[7].w) * smoothstep(0.87, 0.8, aPos.y);
  c = cos(d); n = sin(d); v = vec3(v.x, c * v.y + n * v.z, c * v.z - n * v.y);
  c = cos(w); n = sin(w); v = vec3(c * v.x + n * v.z, v.y, c * v.z - n * v.x);
  return v + o;
}
vec4 dressed(mat4 m, vec3 pos) {
  vec4 w = m * vec4(handed(fingered(toed(pos), true), true), 1.0);
  if (draped > 0.0) w.y = mix(w.y, max(w.y, uFloor + 0.012), draped);
  return w;
}
`;
const CREW_VS = SKINNED + `
uniform vec4 uPaint[11]; // the head of the one played (features.js, paintOf)
uniform vec4 uCrown;    // where their hair springs from; w: -1 when it is gathered there
out vec3 vWorld, vNormal, vColor, vLocal, vLocalN, vAlong;
out vec2 vUv;
out vec4 vSkin;
out float vMat, vLift;
void main() {
  vec3 pos = aPos;
  int m = int(aData.x + 0.5);
  // Subtle facial blendshapes & visemes for the hero only (no CPU vertex re-upload!)
  if (uMove.w > 0.5 && int(aData.y) == 2) {
    float talk = uExpr.x, smile = uExpr.y, surprise = uExpr.z, blink = uExpr.w;
    if (m == 13) {                                                      // the sculpted face's lid, unfolded by a blink
      pos.y = mix(aUv.x, pos.y, blink);
      pos.z -= (1.0 - blink) * 0.003;
    } else if (m == 12) {                                               // upper eyelid blink
      pos.y -= blink * 0.0115 * smoothstep(1.608, 1.622, aPos.y + 0.008);
      pos.z += blink * 0.0022;
    } else if (m == 9) {                                                // eyebrow lift on surprise/talk
      pos.y += uFeel.z * 0.006 + (uFeel.y * 0.006 - uFeel.x * 0.005) * smoothstep(0.034, 0.008, abs(aPos.x));
      pos.y += (surprise * 0.0065 + talk * 0.0025 * sin(uMove.z * 3.7)) * smoothstep(0.06, 0.09, aPos.z - uFace.z);
    } else if (aPos.z - uFace.z > 0.065) {
      float human = step(0.001, abs(uFace.y)), side = aPos.x / (0.0255 * max(uPaint[9].x, 0.5)), my = aPos.y - uFace.w - human * uPaint[9].w * min(side * side, 1.2);
      float lipZone = human > 0.5 ? smoothstep(0.03, 0.009, abs(aPos.x) - 0.7 * max(0.0, 1.541 - my)) * smoothstep(1.482, 1.512, my)      // the lower lip keeps its bow: the jaw goes down as a whole, wider towards the chin
        : smoothstep(0.025, 0.0, abs(aPos.x)) * smoothstep(1.560, 1.542, my) * smoothstep(1.515, 1.530, my);
      float visemeOpen = talk * (0.45 + 0.55 * abs(sin(uMove.z * 9.5 + sin(uMove.z * 4.1) * 1.4)));
      float lowerJaw = mix(smoothstep(1.547, 1.534, my), smoothstep(1.5466, 1.5450, my - aNormal.y * 0.0022), human);   // a mesh with real lips parts where they meet: the edge that faces up is the lower one's
      pos.y -= lowerJaw * lipZone * (visemeOpen * mix(0.0095, 0.0072, human) + surprise * 0.006);
      pos.z += lowerJaw * lipZone * visemeOpen * 0.0022;
      float corner = smoothstep(0.008, 0.024, abs(aPos.x)) * smoothstep(0.022, 0.0, abs(my - 1.546));
      pos.y += corner * smile * 0.0038 * (1.0 - human);                 // gentle warm smile lift
      pos.x += sign(aPos.x) * corner * (smile * 0.0018 * (1.0 - human) - visemeOpen * 0.0015);
      if (human > 0.5) {
        float R = uPaint[9].z / 0.0118, ax = abs(aPos.x), way = sign(aPos.x), narrow = max(0.0, -uFeel.w) + max(0.0, -uSight.y) * 1.3, wide = max(0.0, uFeel.w) + max(0.0, uSight.y) * 1.6; vec2 q = vec2(ax - 0.0305 - uFace.x, aPos.y - 1.607 - uFace.y), e = q / R;
        // the brows: the skin over them goes where the muscle under it pulls
        float brow = smoothstep(0.007, 0.017, q.y) * smoothstep(0.052, 0.030, q.y) * smoothstep(0.066, 0.046, ax), inner = smoothstep(0.034, 0.007, ax);
        pos.y += brow * uFeel.x * max(0.0, way) * 0.0016;                // one brow a little higher
        pos.y += brow * (uFeel.z * 0.0062 + uFeel.y * mix(-0.0016, 0.0068, inner) - uFeel.x * mix(0.0022, 0.0060, inner));
        pos.x -= way * brow * inner * uFeel.x * min(0.0030, ax * 0.5);
        pos.z += brow * inner * uFeel.x * 0.0012;
        // a smile goes out and up, and lifts the cheeks; sorrow and anger pull the corners down; lips are pressed together
        float lips = exp(-pow((my - 1.546) / 0.0070, 2.0)) * smoothstep(0.034, 0.018, ax), cheek = exp(-dot(vec2((ax - 0.040) / 0.017, (q.y + 0.036) / 0.016), vec2((ax - 0.040) / 0.017, (q.y + 0.036) / 0.016)));
        float bow = ax / 0.026, arc = min(1.0, bow * bow) * smoothstep(0.056, 0.030, ax), about = smoothstep(0.026, 0.004, abs(my - 1.546));      // a mouth bends as a whole: its ends most, its middle a little the other way
        pos.y += about * ((smile * (1.0 + 0.45 * way) + 0.16 * uFeel.x * max(0.0, way)) * (0.0066 * arc - 0.0010 * smoothstep(0.016, 0.0, ax)) - uMood.x * (0.0056 * arc - 0.0009 * smoothstep(0.016, 0.0, ax))) + cheek * uMood.w * 0.0030;
        pos.x += way * about * arc * smile * 0.0036; pos.z += cheek * uMood.w * 0.0014 - about * arc * smile * 0.0016;
        pos.y += (1.546 - my) * lips * uMood.y * 0.30; pos.z -= lips * uMood.y * 0.0016;
        float upper = smoothstep(1.5466, 1.5480, my - aNormal.y * 0.0022) * smoothstep(1.580, 1.560, my) * smoothstep(0.034, 0.016, ax);
        pos.y += upper * (uMood.z * 0.0026 + max(0.0, smile - 0.6) * 0.0016);                                  // the upper lip bares the teeth
        pos.y += uMood.z * 0.0030 * exp(-pow((ax - 0.0125) / 0.009, 2.0)) * smoothstep(-0.050, -0.040, q.y) * smoothstep(-0.012, -0.024, q.y);        // and the nose wrinkles
        // the lids: the upper one half down or drawn up, the lower one pushed up by a cheek or a glare
        float across = smoothstep(0.021, 0.013, abs(e.x)), up = across * smoothstep(0.0135, 0.0065, e.y) * smoothstep(-0.0015, 0.0015, e.y), low = across * smoothstep(-0.0185, -0.0085, e.y) * smoothstep(0.0005, -0.0025, e.y);
        pos.y += (up * wide * 0.0021 + low * (0.0026 * min(narrow, 1.0) + 0.0016 * uMood.w - 0.0009 * wide)) * R;
        float lid = max(blink, min(1.0, narrow * 0.62)) * up;
        if (lid > 0.0) {                                                // its own upper lid (and lashes) slides down over the eyeball
          float y = mix(e.y, -0.0045 + e.y * 0.3, lid), r2 = 0.0128 * 0.0128 - e.x * e.x - y * y;
          pos.y += (y - e.y) * R;
          pos.z = mix(pos.z, max(pos.z, 0.079 + uFace.z + R * sqrt(max(r2, 0.0))), lid);
        }
      }
    }
  }
  // Subtle cloth ripple while walking/running on hero sarong/poleng
  if (uMove.w > 0.5 && (m == 0 || m == 3 || m == 4) && aPos.y < 0.96 && uMove.x > 0.05) {
    float hang = clamp((0.96 - aPos.y) / 0.85, 0.0, 1.0);
    pos.z += sin(aPos.y * 14.0 - uMove.y * 2.0 + aPos.x * 16.0) * 0.008 * hang * uMove.x;
  }
  mat4 m4 = cloth();
  if (m == 16 && aPos.y < 1.5) { float rest = smoothstep(1.5, 1.4, aPos.y); m4 = m4 * (1.0 - rest) + uBones[1] * rest; }      // long hair turns with the head above, and lies on the back below
  vec4 world = dressed(m4, pos);
  vAlong = vec3(0.0); vLift = aData.w;
  if (m == 0 || (m >= 3 && m <= 5)) {                                   // how far the elbow or the knee under this cloth is bent, and the hip
    int b = int(aData.y + 0.5), o = int(aData.z + 0.5), k = b == 0 || b == 1 ? (aData.w > 0.0 ? o : 0) : b;
    if (k >= 3 && k <= 10) {
      int up = k == 4 || k == 6 || k == 8 || k == 10 ? k - 1 : k;
      vec3 a = normalize(uBones[up][1].xyz);
      vAlong = vec3(1.0 - dot(a, normalize(uBones[up + 1][1].xyz)), 1.0 - dot(a, normalize(uBones[up < 7 ? 1 : 0][1].xyz)), up < 7 ? 1.0 : 2.0);
    }
  }
  if (m == 14) {                                                        // which way the hair lies, at its root
    vec3 d = normalize((aColor - uPaint[5].xyz) / uPaint[6].xyz);
    vAlong = mat3(m4) * (d * dot(d, uCrown.xyz) - uCrown.xyz) * uCrown.w;
  } else if (m == 15) vAlong = mat3(m4) * vec3(0.0, -1.0, 0.15);
  else if (m == 16) vAlong = mat3(m4) * aColor;
  vWorld = world.xyz; vNormal = mat3(m4) * handed(fingered(aNormal, false), false); vColor = aColor; vLocal = aPos; vLocalN = aNormal; vUv = aUv; vSkin = aSkin; vMat = aData.x;
  gl_Position = uViewProj * world;
}`;
// The head of the one played, painted a pixel at a time from the numbers of paintOf(): hairline, brows, lips, beard,
// freckles, and the strands of the hair grown in hair.js.
const HEAD_GLSL = `
float hairline(vec3 p) {                                              // metres inside the hair; hair.js has the same line
  float az = atan(abs(p.x), p.z - uPaint[5].z), t = (az - 0.52) / 0.2;
  float line = 0.064 + 0.006 * exp(-t * t) - 0.074 * smoothstep(0.72, 1.22, az) - 0.066 * smoothstep(1.86, 2.5, az) - uPaint[10].w * (1.0 - smoothstep(0.7, 1.15, az));
  float h = p.y - uPaint[7].w - line;
  vec2 ear = (p.yz - uPaint[8].xy) / vec2(0.031, 0.019);
  return min(h, abs(p.x) > 0.055 ? (length(ear) - 1.0) * 0.02 : 1.0);
}
float beardAt(vec3 p) {                                               // 0 to 1: along the jaw, over the lip, round the chin
  float ax = abs(p.x), dy = p.y - uPaint[4].x;
  if (uPaint[2].y < 0.0) {                                            // a moustache: over the lip, down past the corners of the mouth
    float full = step(uPaint[2].y, -0.8), reach = mix(0.029, 0.041, full);      // a thin one ends with the lip
    dy -= uPaint[9].w * min(ax * ax / 0.00065, 1.2);
    float low = uPaint[4].y * (1.0 - ax / 0.034) + 0.0005 - 0.021 * full * smoothstep(0.02, 0.034, ax), top = uPaint[4].y + mix(0.0072, 0.0105, full) - 0.006 * smoothstep(0.008, 0.036, ax) - 0.0035 * smoothstep(0.005, 0.0, ax);
    return smoothstep(low - 0.0012, low + 0.0018, dy) * smoothstep(top + 0.0015, top - 0.0015, dy) * smoothstep(reach, reach - 0.004, ax) * smoothstep(uPaint[4].w - 0.045, uPaint[4].w - 0.03, p.z);
  }
  float dense = clamp(uPaint[2].y - 1.0, 0.0, 1.0), edge = mix(0.0215, mix(0.001, 0.002, dense) + max(0.0, ax - 0.026) * mix(0.62, 0.88, dense), smoothstep(0.022, 0.033, ax)), side = uPaint[8].y + 0.012;
  if (dense > 0.0 && ax > 0.026) edge = min(edge, 0.037 - 0.4 * max(0.0, p.z - side));
  float jaw = mix(-0.02, -0.05, clamp((p.z - side) / (uPaint[4].w - 0.018 - side), 0.0, 1.0));      // a short one stops under the jaw, which goes up from the chin to the ear
  float in_ = smoothstep(-0.006, mix(mix(0.006, 0.022, smoothstep(0.022, 0.036, ax)), 0.008, dense), edge - dy + 0.005 * (noise(p.xy * 260.0) - 0.5)) * mix(smoothstep(jaw - 0.016, jaw + 0.01, dy), smoothstep(-0.066, -0.04, dy + (0.074 - ax) * 0.1), dense) * smoothstep(side - 0.004, side + mix(0.024, 0.014, dense), p.z);
  float mouth = smoothstep(0.75, 1.15, length(vec2(p.x / 0.027, dy / (dy > 0.0 ? uPaint[4].y + 0.0035 : uPaint[4].z + 0.004))));      // bare round the lips
  return in_ * mix(1.0, mouth, step(uPaint[4].w - 0.05, p.z));
}
vec3 photo = vec3(1.0);
float corner_ = 0.0, swell = 0.0, crease = 0.0, damp = 0.0, grainy = 0.0, pit = 0.0, sunk = 1.0;       // folds; wet; the fine relief, in metres; how deep in a pore; the light that reaches the hollows of a face
float solid(vec3 p) { float k = floor(p.z), f = fract(p.z); f = f * f * (3.0 - 2.0 * f); return mix(noise(p.xy + k * 37.7), noise(p.xy + (k + 1.0) * 37.7), f); }      // the same whichever way a surface runs: no streaks on a shoulder
/// Pores: one to a cell of a grid, never in its middle, wider on the nose and the cheeks; and the net of fine lines between them.
float pores(vec2 g, float wide) {
  vec2 id = floor(g), at = fract(g) - 0.28 - 0.44 * vec2(hash21(id + 1.7), hash21(id + 6.1)); float r = (0.17 + 0.13 * hash21(id + 9.3)) * wide;
  return smoothstep(r, r * 0.25, length(at * vec2(1.0, 0.8))) * (0.35 + 0.65 * hash21(id + 4.9));
}
/// Veins: a few long branches that wander, p in the measure of one of them; 1 in the middle of one, 0 a little way off.
float vein(vec2 p, float thin) {
  p += (vec2(noise(p * 1.7), noise(p * 1.7 + 23.0)) - 0.5) * 0.9; float a = abs(noise(p) - 0.5), b = abs(noise(p * 1.9 + 11.0) - 0.5);
  return max(smoothstep(thin, 0.0, a), 0.6 * smoothstep(thin * 1.1, 0.0, b)) * smoothstep(0.25, 0.6, noise(p * 0.6 + 41.0));
}
vec3 face(vec3 skin, vec3 p, out float lip) {
  vec3 c = skin, hair = uPaint[0].rgb;
  float ey = uPaint[7].w, ex = uPaint[7].z, px = length(fwidth(p));
  vec2 q = vec2(abs(p.x), p.y - ey);
  lip = 0.0;
  // no skin is one colour: a slow drift between redder and yellower, and a finer grain
  float slow = solid(p * 34.0), grain = solid(p * 760.0), blot = solid(p * 118.0), patch_ = solid(p * 58.0 + 5.0), sharp_ = smoothstep(0.0013, 0.0004, px);
  float body_ = p.y < uPaint[4].x - 0.075 ? 0.3 : 1.0; slow = mix(0.5, slow, body_); c *= mix(vec3(1.0), vec3(1.03, 0.90, 0.87), smoothstep(0.52, 0.86, blot) * 0.6 * body_) * mix(vec3(1.0), vec3(0.93, 0.91, 0.90), smoothstep(0.55, 0.9, patch_) * 0.7);
  c *= mix(vec3(1.05, 0.955, 0.925), vec3(0.965, 1.0, 0.975), slow) * (1.0 + (grain - 0.5) * 0.09 * sharp_);
  bool laid_ = vSkin.z > 0.02; vec2 flat_ = laid_ ? vSkin.yx * 0.72 : vec2(p.x + sign(p.x) * p.z * -0.85, p.y); float cheek_ = exp(-dot((q - vec2(0.030, -0.030)) / vec2(0.026, 0.024), (q - vec2(0.030, -0.030)) / vec2(0.026, 0.024)));
  flat_ += (vec2(solid(p * 260.0), solid(p * 260.0 + 31.0)) - 0.5) * 0.0032 + (vec2(solid(p * 610.0 + 9.0), solid(p * 610.0 + 57.0)) - 0.5) * 0.0011;
  pit = max(pores(flat_ / 0.00115, 0.9 + 0.5 * cheek_), 0.7 * pores(flat_ / 0.00083 + 17.0, 0.9)) * sharp_ * smoothstep(0.00055, 0.00028, px);
  float net = abs(noise(vec2(flat_.x * 1500.0 + flat_.y * 700.0, flat_.y * 1900.0)) * 2.0 - 1.0);
  grainy = (solid(p * 190.0) - 0.5) * 0.00016 + (solid(p * 430.0) - 0.5) * 0.00007 * smoothstep(0.0011, 0.0005, px) - pit * 0.000075 - (1.0 - net) * 0.000022 * smoothstep(0.0005, 0.00022, px);
  c *= 1.0 - vec3(0.13, 0.19, 0.21) * pit;
  vec2 open_ = (q - vec2(ex + 0.0012, -0.0012)) / vec2(0.0178, 0.0048); corner_ = smoothstep(1.0, 0.82, length(open_)) * smoothstep(uPaint[4].w - 0.088, uPaint[4].w - 0.058, p.z); c = mix(c, vec3(0.47, 0.335, 0.315), corner_);      // within the lids, where the ball leaves room: wet and pink, in the dark
  if (p.y < uPaint[4].x - 0.075) return c;
  float ahead = smoothstep(uPaint[4].w - 0.088, uPaint[4].w - 0.058, p.z);
  // blood nearer the surface on cheeks, nose and ears; thinner, cooler skin under the eyes
  vec2 ck = (q - vec2(0.041, -0.036)) / vec2(0.02, 0.017), ns = vec2(p.x / 0.0165, (p.y - uPaint[7].x) / 0.013), er = (p.yz - uPaint[8].xy) / vec2(0.034, 0.024);
  float red = exp(-dot(ck, ck)) * uPaint[2].z + exp(-dot(ns, ns)) * smoothstep(uPaint[7].y - 0.026, uPaint[7].y - 0.008, p.z) * 0.5 + (abs(p.x) > 0.07 ? exp(-dot(er, er)) * 0.55 : 0.0);
  // a blush, a flush of anger or of heat; or the blood gone from a face
  vec2 wide = (q - vec2(0.043, -0.030)) / vec2(0.030, 0.026);
  red += max(0.0, uSkin.x) * (exp(-dot(wide, wide)) * 0.85 + exp(-dot(ns, ns)) * 0.35 + (abs(p.x) > 0.07 ? exp(-dot(er, er)) * 0.8 : 0.0) + 0.06);
  c *= mix(vec3(1.0), vec3(1.05, 0.83, 0.8), clamp(red, 0.0, 1.45) * 0.75);
  c = mix(c, vec3(dot(c, vec3(0.36, 0.38, 0.26))) * vec3(1.10, 1.03, 0.95), 0.34 * max(0.0, -uSkin.x));
  vec2 ue = (q - vec2(ex - 0.002, -0.0135)) / vec2(0.013, 0.0045), so = (q - vec2(ex, 0.0105)) / vec2(0.017, 0.005);
  c *= mix(vec3(1.0), vec3(0.88, 0.83, 0.86), exp(-dot(ue, ue)) * 0.4 * ahead);
  c *= mix(vec3(1.0), vec3(0.9, 0.82, 0.79), exp(-dot(so, so)) * 0.5 * ahead);
  // where little light comes: between the brow and the lid, beside the root of the nose, under its tip, under the lower lip
  if (ahead > 0.0) {
    vec2 so2 = (q - vec2(ex - 0.003, 0.0125)) / vec2(0.019, 0.0068), root = (q - vec2(0.0125, 0.004)) / vec2(0.0062, 0.013), nn = vec2(p.x / 0.017, (p.y - uPaint[7].x + 0.0125) / 0.0052), ll = vec2(p.x / 0.019, (p.y - uPaint[4].x + uPaint[4].z + 0.0062) / 0.0046), low_ = (q - vec2(ex, -0.0165)) / vec2(0.016, 0.0042);
    sunk = 1.0 - ahead * (0.34 * exp(-dot(so2, so2)) + 0.24 * exp(-dot(root, root)) + 0.34 * exp(-dot(nn, nn)) + 0.26 * exp(-dot(ll, ll)) + 0.10 * exp(-dot(low_, low_)));
  }
  if (ahead > 0.0) {
    float tipY = uPaint[7].x, under_ = smoothstep(-0.05, -0.55, normalize(vLocalN).y), wing = 0.0168;
    vec2 hole = (vec2(q.x, p.y - tipY) - vec2(0.0072, -0.0088)) / vec2(0.0043, 0.0030); hole = vec2(hole.x + hole.y * 0.35, hole.y); float dark = smoothstep(1.3, 0.25, length(hole)) * under_ * smoothstep(uPaint[7].y - 0.030, uPaint[7].y - 0.020, p.z);
    c *= mix(vec3(1.0), vec3(0.42, 0.20, 0.17), dark); sunk *= 1.0 - 0.62 * dark;
    vec2 al = vec2(q.x - 0.0082, (p.y - tipY + 0.0035) * 1.12); float rim_ = exp(-pow((length(al) - 0.0098) / 0.0011, 2.0)) * smoothstep(0.1, 0.7, al.x / max(length(al), 1e-4)) * smoothstep(-0.95, -0.4, al.y / max(length(al), 1e-4)) * (1.0 - smoothstep(0.55, 0.95, al.y / max(length(al), 1e-4)));
    sunk *= 1.0 - 0.34 * rim_; c *= mix(vec3(1.0), vec3(0.90, 0.74, 0.70), rim_ * 0.8);
    float between = smoothstep(tipY - 0.0105, tipY - 0.0135, p.y) * smoothstep(uPaint[4].x + uPaint[4].y - 0.0005, uPaint[4].x + uPaint[4].y + 0.003, p.y), groove = exp(-pow(p.x / 0.0032, 2.0)), ridge_ = exp(-pow((q.x - 0.0056) / 0.0017, 2.0));
    sunk *= 1.0 - between * (0.16 * groove - 0.05 * ridge_); c *= 1.0 + between * 0.035 * ridge_;
    // small vessels: at the wings of the nose, and a bluer, wider one at the temple and under the eye
    float fine_ = vein(p.xy * 260.0, 0.035) * exp(-dot(ns, ns) * 0.8) * smoothstep(0.0007, 0.0003, px); c *= 1.0 - vec3(0.02, 0.15, 0.14) * fine_;
    vec2 tm = (q - vec2(0.062, 0.022)) / vec2(0.014, 0.024); float blue = vein(vec2(p.y * 42.0, p.z * 46.0 + p.x * 20.0), 0.06) * exp(-dot(tm, tm)) + 0.7 * vein(q * vec2(95.0, 150.0), 0.07) * exp(-dot(ue, ue) * 0.45);
    c *= 1.0 - vec3(0.15, 0.065, 0.035) * blue * 0.85;
  }
  // freckles over the nose and the cheeks
  if (uPaint[2].w > 0.0 && ahead > 0.0) {
    vec2 g = p.xy / 0.0031 + vec2(noise(p.xy * 160.0), noise(p.yx * 170.0)) * 1.4, id = floor(g), at = vec2(hash21(id + 3.1), hash21(id + 8.7)) * 0.6 + 0.2;
    float size = 0.05 + 0.2 * hash21(id + 5.3), spot = smoothstep(size + 0.2, size, length(fract(g) - at)) * step(0.5, hash21(id + 1.9)) * (0.4 + 0.6 * hash21(id + 7.7));
    vec2 where = (q - vec2(0.022, -0.03)) / vec2(0.034, 0.02);
    c *= mix(vec3(1.0), vec3(0.84, 0.72, 0.63), spot * exp(-dot(where, where)) * uPaint[2].w * ahead * 0.8);
  }
  // where skin folds: from the nose round the mouth on anyone, then across the forehead, out from the eyes and down
  // the neck as the years go. crease is their depth, for the relief.
  float old = uPaint[6].w, fine = smoothstep(0.0022, 0.0007, px);
  if (ahead > 0.0) {
    vec2 a = vec2(0.0165, uPaint[7].x + 0.004 - ey), b = vec2(0.0315 + 0.002 * old, uPaint[4].x - ey - 0.001 - 0.014 * old);
    float k = clamp(dot(q - a, b - a) / dot(b - a, b - a), 0.0, 1.0), bow = 0.0032 * sin(k * 3.14159);
    float fold = exp(-pow((length(q - mix(a, b, k) - vec2(bow, 0.0))) / 0.0021, 2.0)) * (0.2 + 0.8 * old + 0.62 * uExpr.y + 0.5 * uMood.z) * smoothstep(0.0, 0.12, k) * smoothstep(1.0, 0.7, k);
    float wander = (noise(vec2(p.x * 55.0, 3.0)) - 0.5) * 0.0042, up = q.y - 0.031 - wander + q.x * q.x * 1.6;
    float brow_ = up > 0.0 && up < 0.034 ? pow(0.5 + 0.5 * cos(up / 0.0098 * 6.28318), 7.0) * smoothstep(0.052, 0.03, q.x) * smoothstep(0.3, 0.6, noise(vec2(p.x * 38.0, floor(up / 0.0098) * 7.0 + 1.0)) + old * 0.35) : 0.0;
    vec2 o = q - vec2(ex + 0.0185, 0.001); float ray = atan(o.y, max(o.x, 0.0001)), out_ = length(o);
    float crow = pow(0.5 + 0.5 * cos(ray * 8.5 + noise(o * 210.0)), 6.0) * smoothstep(0.0, 0.004, o.x) * smoothstep(0.019, 0.006, out_) * smoothstep(1.15, 0.7, abs(ray));
    vec2 bag = vec2((q.x - ex + 0.001) / 0.0165, (q.y + 0.0185 + 1.0 * (q.x - ex) * 0.12) / 0.0018); float under = exp(-bag.y * bag.y) * smoothstep(1.0, 0.5, abs(bag.x));
    float lines = fold + max(0.0, old - 0.15) * fine * (brow_ * 0.8 + crow * 0.75) + under * (0.1 + 0.55 * old);
    // what the muscles fold for a moment: the forehead over raised brows, two lines between knitted ones, the corners of smiling eyes
    float knit = exp(-pow((q.x - 0.0060 - 0.10 * (q.y - 0.020)) / 0.0012, 2.0)) * smoothstep(0.008, 0.015, q.y) * smoothstep(0.036, 0.026, q.y);
    lines += fine * (brow_ * (0.7 * uFeel.z + 0.6 * uFeel.y * smoothstep(0.036, 0.012, q.x)) + crow * 0.7 * smoothstep(0.45, 1.0, uExpr.y) + knit * uFeel.x * 0.95);
    // tears: red about the eyes, then a wet line down the cheek; sweat: beads on the forehead, the temples and the lip
    vec2 lid = q - vec2(ex, -0.001); float ring = length(lid * vec2(1.0, 1.7)), sore = exp(-pow((ring - 0.0185) / 0.0055, 2.0)) * uSkin.y;
    c *= mix(vec3(1.0), vec3(1.04, 0.74, 0.74), clamp(sore, 0.0, 1.0) * 0.65);
    float run = (q.x - ex + 0.003 - 0.10 * max(0.0, -q.y - 0.010) - 0.0008 * sin(q.y * 190.0)) / 0.0017;
    damp = exp(-run * run) * smoothstep(-0.009, -0.013, q.y) * smoothstep(-0.064, -0.050, q.y) * smoothstep(0.42, 0.75, uSkin.y);
    if (uSkin.z > 0.05) {
      vec2 g = p.xy / 0.0042 + vec2(p.z * 90.0, 0.0), id = floor(g); float size = 0.10 + 0.20 * hash21(id + 2.7), bead = smoothstep(size + 0.10, size - 0.04, length(fract(g) - 0.3 - 0.4 * vec2(hash21(id), hash21(id + 5.0)))) * step(1.0 - 0.6 * uSkin.z, hash21(id + 9.1));
      damp = max(damp, bead * smoothstep(0.0016, 0.0006, px) * max(smoothstep(0.020, 0.034, q.y), smoothstep(0.050, 0.062, q.x)) * smoothstep(0.05, 0.4, uSkin.z));
    }
    crease = lines * ahead;
    c *= 1.0 - vec3(0.2, 0.27, 0.29) * clamp(lines * ahead, 0.0, 1.0);
    float spots = smoothstep(0.62, 0.9, noise(p.xy * 210.0 + 9.0)) * old * 0.4;
    c *= 1.0 - vec3(0.14, 0.2, 0.22) * spots * ahead;
  }
  // the shadow of the roots under the hair, so that a hairline has no edge
  float roots = smoothstep(-0.009, 0.008, hairline(p) + (noise(p.xy * 300.0 + p.z * 200.0) - 0.5) * 0.008);
  c = mix(c, hair * mix(0.55, 0.8, smoothstep(0.15, 0.45, hair.g)), roots * 0.85);
  // brows: short hairs, upright by the nose and lying down towards the temple
  float t = (q.x - uPaint[1].x) / uPaint[2].x;
  if (t > -0.12 && t < 1.12 && ahead > 0.0) {
    float s = clamp(t, 0.0, 1.0), rise = s < 0.64 ? 1.0 - mix(0.8, 0.62, step(0.9, uPaint[9].y)) * pow((s - 0.64) / 0.64, 2.0) : 1.0 - mix(0.55, 0.36, step(0.9, uPaint[9].y)) * pow((s - 0.64) / 0.36, 2.0);      // a woman's ends higher than it starts
    float d = (q.y - uPaint[1].y - uPaint[1].z * (rise - 0.6)) / (uPaint[1].w * (0.62 + 0.38 * smoothstep(0.0, 0.3, s)) * (1.0 - 0.72 * smoothstep(0.5, 1.0, s)));
    float body = smoothstep(1.3, 0.35, abs(d)) * smoothstep(-0.12, 0.2, t) * smoothstep(1.12, 0.8, t), strand = 0.0, slant = mix(0.35, 2.6, smoothstep(0.0, 0.7, s)), tall_ = uPaint[1].w * 0.9;
    for (int k_ = 0; k_ < 3; k_++) {                                     // three layers of single hairs: each its own root, lean, length and thickness
      float o_ = float(k_), run_ = (q.x - d * tall_ * (slant + 0.5 * (o_ - 1.0)) - d * d * tall_ * 0.35) / (0.00062 + 0.00011 * o_) + o_ * 3.37, id_ = floor(run_), h1 = hash21(vec2(id_, 31.0 + o_)), h2 = hash21(vec2(id_, 47.0 + o_)), h3 = hash21(vec2(id_, 61.0 + o_));
      float from_ = -1.25 + 1.3 * h1, long_ = 0.7 + 0.9 * h2, w_ = clamp((d - from_) / long_, 0.0, 1.0), thin_ = (0.26 + 0.1 * h3) * (1.0 - 0.75 * w_) * step(from_, d) * step(d, from_ + long_);
      float soft_ = max(0.10, px / 0.00062); strand = max(strand, smoothstep(thin_ + soft_ * 0.5, max(0.0, thin_ - soft_ * 0.5), abs(fract(run_) - 0.3 - 0.4 * h3)) * step(0.02, thin_) * (0.6 + 0.4 * h1));
    }
    strand = mix(strand, 0.3, smoothstep(0.0005, 0.0013, px));
    if (uSkin.w > 0.5 && uSkin.w < 1.5 && p.x > 0.0) { float cut_ = 1.0 - smoothstep(0.0007, 0.0013, abs(q.x - uPaint[1].x - uPaint[2].x * 0.66 + (q.y - uPaint[1].y) * 0.45)); body *= 1.0 - cut_; c = mix(c, skin * vec3(1.12, 1.02, 0.98), cut_ * 0.5 * smoothstep(1.9, 1.3, abs(d))); }
    c = mix(c, c * mix(vec3(1.0), hair * 1.4 + 0.25, 0.8), body * 0.5 * uPaint[0].w * ahead);      // what the hairs leave of light to the skin under them
    c = mix(c, hair * 0.42, clamp(smoothstep(0.0, 0.35, body) * strand * 1.05, 0.0, 1.0) * min(1.0, uPaint[0].w) * ahead);
  }
  // what a face is made up with: a line along the upper lid, drawn out past its corner, and a shade over it; a little colour high on the cheek
  if (uPaint[10].x > 0.0 && ahead > 0.0) {
    float R = uPaint[9].z / 0.0118; vec2 e = (q - vec2(ex, 0.0)) / R;
    float edge = 0.0079 - 62.0 * (e.x - 0.001) * (e.x - 0.001) + 0.10 * e.x, off = e.y - edge, past = smoothstep(0.0115, 0.0185, e.x);
    float wing = 0.6 * exp(-pow((e.y - 0.0016 - 0.42 * (e.x - 0.0125)) / 0.0006, 2.0)) * smoothstep(0.0118, 0.0135, e.x) * smoothstep(0.0198, 0.0165, e.x);
    float line = exp(-pow((off - 0.0006) / (0.00045 + 0.0003 * smoothstep(-0.006, 0.011, e.x)), 2.0)) * smoothstep(-0.0125, -0.007, e.x) * smoothstep(0.0150, 0.0125, e.x);
    c = mix(c, vec3(0.045, 0.03, 0.028), clamp(max(line, wing), 0.0, 1.0) * uPaint[10].x * ahead * smoothstep(0.0024, 0.0008, px));
    float shade = smoothstep(-0.0004, 0.0012, off) * smoothstep(0.0098, 0.0015, off) * smoothstep(-0.015, -0.002, e.x) * smoothstep(0.022, 0.012, e.x);
    c = mix(c, c * vec3(0.72, 0.55, 0.50), shade * uPaint[10].y * ahead * (1.0 - past * 0.4));
    vec2 high = (q - vec2(0.050, -0.024 )) / vec2(0.019, 0.010); high = vec2(high.x + high.y * 0.5, high.y - high.x * 0.35);
    c = mix(c, c * vec3(1.06, 0.82, 0.79), exp(-dot(high, high)) * uPaint[10].z * ahead);
  }
  // lips: a bow above, fuller below, creased across, soft at the edge
  float u = q.x / (0.0255 * uPaint[9].x), my = p.y - uPaint[4].x - uPaint[9].w * min(u * u, 1.2);
  if (u < 1.1 && abs(my) < 0.026 && p.z > uPaint[4].w - 0.034) {
    float open = sqrt(max(0.0, 1.0 - u * u)), bow = open * (0.8 + 0.2 * smoothstep(0.02, 0.3, u)) * (1.0 - 0.1 * smoothstep(0.5, 1.0, u));
    float d = my > 0.0 ? uPaint[4].y * bow - my : uPaint[4].z * pow(open, 0.8) + my;
    lip = smoothstep(-0.0012, 0.0016, d + (noise(p.xy * 700.0) - 0.5) * 0.0008) * smoothstep(1.02, 0.86, u) * smoothstep(uPaint[4].w - 0.034, uPaint[4].w - 0.022, p.z);
    vec3 tint = mix(uPaint[3].rgb, c * vec3(1.0, 0.72, 0.7), 0.35) * (0.9 + 0.2 * noise(vec2(p.x * 1500.0, p.y * 90.0)));
    float split = noise(vec2(p.x * 1150.0 + sin(p.y * 900.0) * 0.4, p.y * 130.0)), furrow = smoothstep(0.55, 0.95, split) * smoothstep(0.0009, 0.0004, px);
    tint *= 1.0 - 0.22 * furrow; grainy = mix(grainy, -furrow * 0.00016, lip); pit *= 1.0 - lip;
    c = mix(c, tint, lip * clamp(uPaint[3].w * 0.86 + (my > 0.0 ? 0.12 : 0.0), 0.0, 1.0));
    float edge_ = exp(-pow((d + 0.0009) / 0.0009, 2.0)) * smoothstep(1.0, 0.75, u); c *= 1.0 + 0.10 * edge_ * (my > 0.0 ? 1.0 : 0.55);      // the skin that borders a lip catches the light
    c *= mix(vec3(1.0), vec3(0.90, 0.66, 0.66), lip * smoothstep(0.0048, 0.0008, abs(my)));                     // wetter and redder towards the inside
    float seam_ = smoothstep(0.0019, 0.0003, abs(my + 0.0006 * u)) * smoothstep(1.08, 0.9, u); c *= 1.0 - vec3(0.72, 0.80, 0.80) * seam_; sunk *= 1.0 - 0.82 * seam_;
    sunk *= 1.0 - 0.22 * exp(-pow((u - 1.02) / 0.10, 2.0)) * smoothstep(0.004, 0.0, abs(my));                    // the corners
  }
  // a beard: its shadow in the skin, and the cut ends of the hairs
  if (uPaint[2].y != 0.0) {
    float grown = beardAt(p) * (1.0 - lip);
    vec2 g = flat_ / (laid_ ? 0.00066 : 0.00088) + 0.9 * vec2(noise(flat_ * 420.0), noise(flat_ * 420.0 + 50.0)), id = floor(g), to_ = fract(g) - 0.3 - 0.4 * vec2(hash21(id), hash21(id + 4.0));
    float lean_ = 0.9 * (hash21(id + 8.0) - 0.5), dots = smoothstep(0.25, 0.08, length(vec2(to_.x + to_.y * lean_, to_.y * 0.7))) * step(0.3, hash21(id + 2.0)) * (0.55 + 0.45 * hash21(id + 6.0));
    dots = mix(dots, 0.30, smoothstep(0.00026, 0.0006, px));
    float dense = clamp(uPaint[2].y - 1.0, 0.0, 1.0), rough = smoothstep(0.4, 0.6, uPaint[2].y);
    c = mix(c, mix(c * vec3(0.82, 0.84, 0.88), hair * mix(0.6, 0.3, max(dense, rough)), mix(dots, 1.25, dense) * 0.75), grown * min(1.0, abs(uPaint[2].y) * 1.35));
  }
  return c;
}

/// Drawings under the skin, made up for the four: 1 bands and teeth down one arm, 2 swell after swell, 3 a stem and its leaves round a forearm, 4 a few plain lines.
float ink(vec3 p, int kind) {
  float side = kind == 3 || kind == 4 ? -1.0 : 1.0, x = p.x * side; if (x < mix(0.194, 0.16, smoothstep(1.3, 1.38, p.y))) return 0.0;      // the arm, not the flank beside it
  float round_ = atan(p.z, x - 0.212) * 0.045, y = p.y, top = kind < 3 ? 1.43 : kind == 3 ? 1.40 : 1.13, low = kind < 3 ? 1.03 : kind == 3 ? 1.06 : 0.955, w = max(0.0004, length(fwidth(p)) * 0.8), d = 1.0;
  if (y > top || y < low) return 0.0;
  if (kind == 1) {
    float r = (top - y) / 0.036, n = floor(r), f = fract(r) * 0.036, t = abs(fract(round_ / 0.0157 + 0.5 * mod(n, 2.0)) - 0.5) * 2.0, k = mod(n, 4.0);
    d = min(abs(f - 0.0015) - 0.0013, abs(f - 0.0345) - 0.0013);
    if (k < 0.5) d = min(d, max(abs(f - 0.018) - 0.0115, (t - (f - 0.0065) / 0.023) * 0.0078));
    else if (k < 1.5) d = min(d, abs(f - 0.018) - 0.0085);
    else if (k < 2.5) d = min(d, abs(abs(f - 0.018) + t * 0.008 - 0.0095) - 0.0017);
    else d = min(d, min(length(vec2((t - 0.5) * 0.0078, f - 0.018)) - 0.0028, abs(f - 0.018 + 0.0095 * (t - 0.5)) - 0.0010));
  } else if (kind == 2) {
    float row = (top - y) / 0.021, n = floor(row); for (int i = 0; i < 2; i++) { float m_ = n + float(i); vec2 c_ = vec2((fract(round_ / 0.0471 + 0.5 * mod(m_, 2.0)) - 0.5) * 0.0471, top - (m_ + 1.0) * 0.021 - y); float l = length(c_); if (c_.y < 0.0 && l < 0.0235 && i == 0 || i == 1 && d > 0.9) d = min(abs(mod(l, 0.0078) - 0.0039) - 0.0011 - 0.0006 * hash21(vec2(m_, 2.0)), 0.9); }
  } else if (kind == 3) {
    float s_ = sin(y * 62.0) * 0.011, u = round_ - s_, leaf = (top - y) / 0.019, n = floor(leaf), way = mod(n, 2.0) * 2.0 - 1.0; vec2 c_ = vec2(u * way - 0.0085, (fract(leaf) - 0.5) * 0.019); c_ = mat2(0.82, -0.57, 0.57, 0.82) * c_;
    d = min(abs(u) - 0.0014, (length(vec2(c_.x / 0.0082, c_.y / 0.0040)) - 0.85) * 0.0036); d = max(d, -max(abs(c_.y) - 0.00035, abs(c_.x) - 0.0055));
  } else { float f = y - 1.02; d = min(min(abs(f) - 0.0022, abs(f - 0.009) - 0.0007), min(abs(f + 0.009) - 0.0007, max(length(vec2(round_, f - 0.032)) - 0.0075, -(length(vec2(round_ - 0.003, f - 0.034)) - 0.0062)))); }
  return smoothstep(w, -w, d) * smoothstep(top, top - 0.004, y) * smoothstep(low, low + 0.004, y) * (0.86 + 0.14 * noise(p.xy * 300.0));
}
vec3 bump(vec3 N, vec3 p, float h) {                                  // a relief given as a height in metres
  vec3 dx = dFdx(p), dy = dFdy(p), r1 = cross(dy, N), r2 = cross(N, dx);
  float det = dot(dx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * N - g);
}
float ridge(vec2 p) { float n = noise(p) * 2.0 - 1.0; return 1.0 - sqrt(n * n + 0.02); }
float folds(vec3 p, vec3 bent) {                                      // how worn cloth creases: down the trunk, from the armpits, across a sleeve; bent: how far the joint under it is, and the one above
  float side = abs(p.x), arm = smoothstep(0.155, 0.185, side) * step(0.9, p.y), leg = smoothstep(0.98, 0.86, p.y);
  float a = p.x * 0.8 + p.z * 0.55, swing = noise(vec2(a * 9.0, p.y * 3.0)) * 0.9;
  float trunk = ridge(vec2(a * 26.0 + swing * 2.2, p.y * 6.0 + swing * 1.6)) * 0.0042 * smoothstep(1.46, 1.2, p.y);
  float sleeve = ridge(vec2(p.y * 38.0 + noise(p.zy * 26.0) * 1.6, atan(p.z, side - 0.19) * 0.9)) * 0.0034;
  float cloth = ridge(vec2(atan(side - 0.1, p.z) * 3.2 + noise(p.xy * 9.0) * 1.4, p.y * 6.0)) * 0.0036;
  float h = mix(mix(trunk, sleeve, arm), cloth, leg) + (noise(p.xy * 60.0 + p.z * 40.0) - 0.5) * 0.0006;
  if (bent.z > 1.5) {                                                 // a knee: gathered behind it, drawn tight in front; and across the lap
    float k = p.y - 0.5, l = p.y - 0.88, gather = exp(-k * k / 0.0042) * smoothstep(0.03, -0.03, p.z), lap = exp(-l * l / 0.0035) * smoothstep(-0.02, 0.05, p.z);
    h += min(bent.x, 1.2) * gather * ridge(vec2(k * 44.0 + noise(p.xy * 22.0) * 1.8, p.x * 9.0)) * 0.0060 + min(bent.y, 1.0) * lap * ridge(vec2(l * 40.0 + side * 9.0 + noise(p.xy * 18.0) * 1.4, p.x * 7.0)) * 0.0058;
  } else if (bent.z > 0.5) {                                          // an elbow: gathered in the crook
    float k = p.y - 1.11, round_ = atan(side - 0.21, p.z), gather = exp(-k * k / 0.0036) * smoothstep(-0.035, 0.03, p.z);
    h += min(bent.x, 1.2) * gather * ridge(vec2(k * 52.0 + sin(round_ + 0.6) * 0.9 + noise(p.zy * 24.0) * 1.6, round_ * 0.7)) * 0.0058;
  }
  return h;
}
float drape(vec3 p) {                                                 // a sarong: long falls from the waist, gathered in front
  float a = p.x * 0.85 + p.z * 0.5, swing = noise(vec2(a * 7.0, p.y * 2.2));
  float front = exp(-pow((p.x + 0.035) / 0.05, 2.0)) * step(0.0, p.z);
  return ridge(vec2(a * 22.0 + swing * 2.6, p.y * 1.5)) * 0.0042 + ridge(vec2(p.x * 75.0 + swing * 1.4, p.y * 0.8)) * 0.0045 * front + ridge(vec2(a * 6.0, p.y * 30.0 + swing * 3.0)) * 0.002 * smoothstep(0.84, 0.95, p.y);
}
float stroke(vec2 p, float ax, float ay, float bx, float by) { vec2 a = vec2(ax, ay), d = vec2(bx, by) - a, q = p - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }
vec3 lager(vec3 c, vec2 p) {                                          // a made-up beer across the chest: a star, its name on a bow, a line under it
  float w = fwidth(p.y) * 0.8 + 0.0001, d = 1.0, k = 0.0262; vec2 q = vec2(p.x / k + 3.5, (p.y - 1.258 + p.x * p.x * 1.7) / 0.034); int n = int(floor(q.x)); q.x = fract(q.x) - 0.15;
  if (n >= 0 && n < 7 && q.y > -0.3 && q.y < 1.3) {
    if (n == 0) d = min(stroke(q, 0.0, 1.0, 0.0, 0.0), stroke(q, 0.0, 0.0, 0.7, 0.0));
    else if (n == 1) d = stroke(q, 0.35, 1.0, 0.35, 0.0);
    else if (n == 2 || n == 5) d = min(min(stroke(q, 0.0, 0.0, 0.0, 1.0), stroke(q, 0.0, 1.0, 0.7, 0.0)), stroke(q, 0.7, 0.0, 0.7, 1.0));
    else if (n == 3) d = min(stroke(q, 0.0, 1.0, 0.7, 1.0), stroke(q, 0.35, 1.0, 0.35, 0.0));
    else if (n == 4) d = min(min(stroke(q, 0.0, 0.0, 0.35, 1.0), stroke(q, 0.35, 1.0, 0.7, 0.0)), stroke(q, 0.16, 0.36, 0.54, 0.36));
    else d = min(min(min(stroke(q, 0.7, 0.85, 0.35, 1.0), stroke(q, 0.35, 1.0, 0.0, 0.66)), min(stroke(q, 0.0, 0.66, 0.0, 0.34), stroke(q, 0.0, 0.34, 0.35, 0.0))), min(min(stroke(q, 0.35, 0.0, 0.7, 0.16), stroke(q, 0.7, 0.16, 0.7, 0.48)), stroke(q, 0.7, 0.48, 0.42, 0.48)));
  }
  float ink = smoothstep(w, -w, d * 0.029 - 0.0034);
  vec2 s = p - vec2(0.0, 1.327); float a = mod(atan(s.x, s.y) + 0.6283, 1.2566) - 0.6283, r = length(s); ink = max(ink, smoothstep(w, -w, r * cos(a - sign(a) * 0.942) - 0.0098));      // five points
  ink = max(ink, smoothstep(w, -w, abs(p.y - 1.238 + p.x * p.x * 1.7) - 0.0016) * step(abs(p.x), 0.085));
  return mix(c, vec3(0.62, 0.06, 0.05), ink * 0.92);
}
vec3 buttons(vec3 c, vec3 p) {                                        // the band a shirt closes on, its seams and its buttons
  float in_ = smoothstep(0.0138, 0.013, abs(p.x)), seam = smoothstep(0.0009, 0.0003, abs(abs(p.x) - 0.0128)) + smoothstep(0.0006, 0.0002, abs(abs(p.x) - 0.0105)) * 0.5;
  vec2 b = vec2(p.x, mod(p.y + 0.01, 0.085) - 0.0425);
  float disc = smoothstep(0.0056, 0.005, length(b)), eyes = smoothstep(0.0011, 0.0007, length(abs(b) - 0.0013));
  c *= 1.0 - 0.28 * seam * in_ - 0.2 * smoothstep(0.0085, 0.0045, length(b - vec2(0.0006, -0.0012)));
  return mix(c, mix(c * 0.4 + 0.42, vec3(0.2), eyes * 0.8), disc);
}

void growth(int m, vec3 N, vec3 V) {
  vec3 root = vColor, hair = uPaint[0].rgb;
  float across, along, there = 1.0, lift = vLift, far;
  if (m == 14) {                                                      // round the crown: strands run away from it
    float slick = step(uCrown.w, 0.0);                                // drawn back, hair starts on a cleaner line
    there = smoothstep(-0.005 + 0.004 * slick, 0.0095 - 0.006 * slick, hairline(root) + (noise(root.xy * 420.0 + root.z * 260.0) - 0.5) * (0.009 - 0.005 * slick));
    vec3 d = normalize((root - uPaint[5].xyz) / uPaint[6].xyz), e = normalize(cross(vec3(0.0, 0.31, 0.95), uCrown.xyz)), g = cross(uCrown.xyz, e);
    float a = acos(clamp(dot(d, uCrown.xyz), -1.0, 1.0)), th = atan(dot(d, g), dot(d, e));
    along = a * 0.1;
    float wide = max(0.012, sin(a) * 0.1), turn = exp2(floor(log2(wide / 0.0125)));      // as many strands as fit, by halves
    across = th * 0.0125 * turn;
    far = length(fwidth(root));
  } else if (m == 15) {
    there = beardAt(root) * 0.9;
    across = root.x * 0.8 + root.z * 0.7; along = root.y; far = length(fwidth(root));
  } else { across = vUv.x; along = vUv.y * 0.3; far = fwidth(across); lift = vLift; }
  float w = m == 15 ? 0.00052 : 0.00046, bend = (noise(vec2(across * 130.0, along * 42.0)) - 0.5) * 0.0025 + (noise(vec2(across * 420.0, along * 130.0)) - 0.5) * 0.0011;
  if (m == 15) bend = (solid(root * 300.0) - 0.5) * 0.0042;
  float x = (across + bend) / w, id = floor(x), f = fract(x) - 0.5, r1 = hash21(vec2(id, 3.0)), r2 = hash21(vec2(id, 11.0));
  if (m == 15) {                                                      // short hairs, each with its own root
    float row = along / 0.0026 + r1 * 7.0; r1 = hash21(vec2(id, floor(row))); r2 = hash21(vec2(floor(row), id + 5.0));
  }
  if (m == 14 && uPaint[5].w > 1.5) {                                 // tight curls: each its own small spring, not strands lying side by side
    w = 0.0036; vec2 c = vec2(across, along) / w + 0.35 * vec2(noise(root.yz * 300.0), noise(root.xy * 300.0)), cell = floor(c);
    r1 = hash21(cell + 3.0); r2 = hash21(cell + 11.0); float a = lift * 15.0 + r1 * 6.283;
    f = min(0.5, length(fract(c) - 0.5 - 0.16 * vec2(cos(a), sin(a)) - 0.2 * (vec2(r1, r2) - 0.5)));
  }
  float each = smoothstep(w * 2.6, w * 0.9, far);                      // strands thinner than a pixel melt into one another
  r1 = mix(0.5, r1, each); r2 = mix(0.5, r2, each);
  float lock = noise(vec2(across * 210.0 + 3.0, along * 34.0)), near = smoothstep(w * 1.5, w * 0.35, far), keep, soft = 1.0;
  if (m == 16) {                                                      // sheets: full above, each strand and lock ending at its own height
    float t = vUv.y, end = 0.8 + 0.12 * lock + 0.14 * r1 - 0.05 * lift, start = (0.02 + 0.1 * r2) * smoothstep(0.0, 0.3, lift), gap = mix(0.0, 0.42, smoothstep(0.1, 1.0, lift) * (0.35 + 0.65 * smoothstep(0.3, 1.0, t)));
    float edge = smoothstep(1.0, 0.95, abs(vUv.x) / 0.32 + (r2 - 0.5) * 0.09);
    keep = step(t, end) * step(start, t) * edge * step(gap, mix(0.6, r2 * 0.65 + (0.5 - abs(f)) * 0.9, near) + lock * 0.25);
  } else {
    float grown = r1 * 0.55 + 0.25 + lock * 0.42, thin = 1.0 - lift / max(grown, 0.05);
    float some = mix(uSoft > 0.5 ? 0.04 : hash21(gl_FragCoord.xy), r2, each), few = mix(some, hash21(vec2(id, floor(along / 0.0035 + r1 * 5.0))), each);      // hairs too fine to be told apart thin out all the same
    keep = lift < 0.02 ? step(few * 0.9 + 0.02, there) : step(0.0, thin) * step(some * 0.92 + 0.03, there);
    float in_ = 0.35 + thin * 1.2 - abs(f) * 2.0 * near, blur = clamp(far / w, 0.05, 1.0);
    if (lift >= 0.02) soft = mix(step(0.0, in_), smoothstep(-blur, blur, in_), uSoft);
    soft *= mix(1.0, mix(smoothstep(0.08, 0.92, there), 1.0, each), uSoft);
    if (uSoft > 0.5) soft = max(soft, smoothstep(0.42, 0.72, there) * (lift < 0.02 ? 1.0 : smoothstep(0.1, 0.5, in_)) * (1.0 - each));      // well inside it, hair too far off to be told apart covers what is under it: no pattern of dots
  }
  if (keep < 0.5 || soft < 0.12) discard;
  vec3 T = normalize(vAlong - N * dot(vAlong, N) + 1e-5), B = cross(N, T);
  if (m == 15) lock = 0.5;
  N = normalize(N + B * f * 1.1 * near + B * (lock - 0.5) * 0.9 + T * 0.18);
  float deep = m == 16 ? mix(0.5, 1.0, lift) * (0.82 + 0.3 * smoothstep(0.0, 0.5, vUv.y)) : mix(0.38, 1.08, smoothstep(0.0, 0.85, lift));
  float real_ = 1.0; if (m != 15 && uPaint[5].w < 1.5) { vec2 h_ = abs(fract(vec2(across / 0.052, along / 0.16) * 0.5 + 0.13 * lift) * 2.0 - 1.0); real_ = texture(uSkinMap, vec3((vec2(808.0, 872.0) + h_ * 512.0) / 1408.0, 0.0)).g * 2.0; N = normalize(N + B * (real_ - 1.0) * 0.5); }      // a lock of hair that was photographed
  vec3 tone = (hair + 0.035) * (0.86 + 0.20 * r1 + 0.20 * (lock - 0.5)) * mix(0.55, 1.4, clamp(real_ * 0.5, 0.0, 1.0)) * (1.0 + 0.16 * lift);
  if (m == 15) tone = (hair + 0.03) * (0.72 + 0.32 * r1) * (1.0 + 0.16 * lift);
  if (m == 15) tone = mix(mix(tone, tone * vec3(1.0, 0.92, 0.86), 0.7), vec3(dot(tone, vec3(0.17))) + tone * vec3(0.24, 0.17, 0.13), clamp(uPaint[2].y - 1.0, 0.0, 1.0));      // a dense one is darker than the hair
  vec3 L = normalize(uSunDir), H = normalize(L + V);
  float ndl = dot(N, L), shade = sunShadow(vWorld, L), wrap = clamp((ndl + 0.35) / 1.35, 0.0, 1.0);
  vec3 amb = mix(uBounce, mix(uHorizon, uZenith, 0.55), N.y * 0.5 + 0.5);
#ifdef NIGHT
  amb = amb * mix(vec3(1.0), NIGHT_AMBIENT * 0.72, uNight) + vec3(0.05, 0.052, 0.075) * uNight;
#endif
  float gain = mix(1.18, 0.75, uNight);
  vec3 col = lin(tone) * deep * (uSunColor * wrap * shade * gain + amb * 0.95);
  float t1 = dot(normalize(T + N * (0.08 + 0.16 * (r2 - 0.5))), H), t2 = dot(normalize(T - N * (0.12 + 0.2 * (r1 - 0.5))), H);      // two glints: one white, one of the hair's own colour
  float s1 = pow(sqrt(max(0.0, 1.0 - t1 * t1)), 90.0), s2 = pow(sqrt(max(0.0, 1.0 - t2 * t2)), 26.0), lit = smoothstep(-0.1, 0.5, ndl) * shade * deep;
  col += uSunColor * lit * (s1 * 0.055 * (0.4 + r2) + s2 * lin(tone * 1.3 + 0.05) * 0.32) * (1.0 - 0.5 * uNight);
  col += mix(uHorizon, uZenith, 0.6) * s2 * 0.02 * deep;
  col += lin(tone) * lamplight(vWorld, N) * 1.1 * uNight;
  outColor = vec4(finish(col, vWorld), soft);
}
`;
const CREW_FS = COMMON + `
in vec3 vWorld, vNormal, vColor, vLocal, vLocalN, vAlong;
in vec2 vUv;
in vec4 vSkin;
in float vMat, vLift;
uniform highp sampler2DArray uHeroTex;
uniform mediump sampler2DArray uSkinMap;      // how the skin differs from one place to the next, 0.5 where it does not (tools/make_skin.py)
uniform vec4 uPaint[11], uCrown;
uniform float uSoft;      // 1 when the edges of hair may fade by samples, 0 when they are cut
uniform float uBorn;      // 0 to 1: how far somebody whose body has just been made has come into view, point by point
uniform vec4 uFace;
uniform vec4 uMove;     // moveSpeed, stridePhase, time, isHero
uniform vec4 uExpr, uFeel, uMood, uSight;      // as above
uniform vec4 uSkin;     // the blood in it (-1 pale, 1 red), tears, sweat; which drawings are under it (INK, in cast.js: 1 to 4)
out vec4 outColor;

// Screen-space cotangent normal perturbation (zero extra vertex tangent attribute needed).
vec3 perturb(vec3 N, vec3 p, vec2 uv, vec2 nxy, float strength) {
  vec3 dp1 = dFdx(p), dp2 = dFdy(p);
  vec2 duv1 = dFdx(uv), duv2 = dFdy(uv);
  vec3 dp2perp = cross(dp2, N), dp1perp = cross(N, dp1);
  vec3 T = dp2perp * duv1.x + dp1perp * duv2.x;
  vec3 B = dp2perp * duv1.y + dp1perp * duv2.y;
  float inv = inversesqrt(max(dot(T, T), dot(B, B)) + 1e-8);
  vec3 mapN = vec3(nxy * strength, 1.0);
  return normalize(T * (mapN.x * inv) + B * (mapN.y * inv) + N * mapN.z);
}

float ggx(float ndh, float rough) {
  float a = max(0.03, rough * rough), a2 = a * a;
  float d = ndh * ndh * (a2 - 1.0) + 1.0;
  return a2 / max(3.14159 * d * d, 1e-4);
}

` + HEAD_GLSL + `
void main() {
  if (uBorn < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= uBorn) discard;
  vec3 N = normalize(vNormal), V = normalize(uEye - vWorld), albedo = vColor;
  int m = int(vMat + 0.5);
  bool hero = uMove.w > 0.5, human = hero && abs(uFace.y) > 0.0;
  float hollow = human && vUv.y < -0.5 ? clamp(vUv.x, 0.0, 1.1) : 1.0;   // the light that reaches a crease (human.js)
  if (!gl_FrontFacing && (m == 7 || m == 8 || m == 9)) N = -N;
  else if (hero && abs(uFace.y) > 0.0) {                              // the inside of a sleeve or a hem, seen from within, is lit as the inside
    vec3 flat_ = cross(dFdx(vWorld), dFdy(vWorld));
    if (dot(N, flat_) * dot(V, flat_) < 0.0) N = -N;
    if (m == 0 || (m >= 3 && m <= 5)) {                               // cloth stretched by a stride is lit as it now lies
      vec3 g = normalize(flat_) * sign(dot(V, flat_));
      N = normalize(mix(g, N, smoothstep(0.15, 0.65, dot(N, g))));
    }
  }
  float around = atan(vLocal.x, vLocal.z) * 0.14;                     // metres round the waist
  float rough = 0.72, specStr = 0.04, sheenStr = 0.0, oil = 0.0;

  if (m >= 14 && m <= 16) {                                           // hair grown from the scalp, a short beard, falling hair
    if (hero) growth(m, N, V); else outColor = vec4(finish(vColor, vWorld), 1.0);
    return;
  }

  if (m == 7 || m == 8 || m == 9) {                                   // alpha-test hair, beard & eyebrow strand cards
    vec4 strand = texture(uHeroTex, vec3(vUv.x, vUv.y, 2.0));
    float alpha = strand.r * (m == 8 ? 0.88 : m == 9 ? 0.94 : 1.0);
    if (alpha < (m == 8 ? 0.36 : 0.40)) discard;
    float tipShade = mix(0.66, 1.08, strand.b);
    albedo = vColor * tipShade * (0.85 + 0.3 * strand.g);
    if (m == 8) albedo = mix(albedo, vec3(0.45, 0.32, 0.24), (1.0 - strand.b) * 0.18);
    rough = 0.42;
    vec3 L = normalize(uSunDir), H = normalize(L + V);
    vec3 T = normalize(cross(N, vec3(0.0, 1.0, 0.0)) + vec3(0.001, 0.0, 0.0));
    vec3 bitan = normalize(cross(N, T));
    vec3 Ts = normalize(bitan + N * (strand.a - 0.5) * 0.28);         // Kajiya-Kay dual-lobe anisotropic glint
    float tdH = dot(Ts, H), sinTH = sqrt(max(0.0, 1.0 - tdH * tdH));
    float ndl = max(dot(N, L), 0.0), shade = sunShadow(vWorld, L);
    float spec1 = pow(sinTH, 48.0) * 0.28, spec2 = pow(sinTH, 14.0) * 0.16;
    vec3 amb = mix(uBounce, mix(uHorizon, uZenith, 0.55), N.y * 0.5 + 0.5);
#ifdef NIGHT
    amb *= mix(vec3(1.0), NIGHT_AMBIENT * 0.72, uNight);
#endif
    vec3 col = lin(albedo) * (uSunColor * (ndl * 0.75 + 0.25) * shade * 1.15 + amb * 0.88);
    col += (uSunColor * spec1 + lin(albedo) * uSunColor * spec2) * shade * (0.3 + 0.7 * ndl);
    col += lin(albedo) * lamplight(vWorld, N) * 1.1 * uNight;
    outColor = vec4(finish(col, vWorld), 1.0);
    return;
  }

  if (m == 11 && human && vLocal.y < uPaint[4].x - 0.0085 - uExpr.x * 0.012 - max(0.0, uExpr.z) * 0.012) discard;      // nothing of a mouth's inside through a chin
  if (m == 6 && human && vUv.y < -1.5) {                              // lashes: single hairs, fanning out from a dark rim, none as long as the next
    float out_ = -2.0 - vUv.y, s_ = (abs(vLocal.x) - uPaint[7].z) / (1.0 + 0.3 * out_) / 0.00062, id_ = floor(s_), blur_ = fwidth(s_), h_ = hash21(vec2(id_, 5.0));
    float hair_ = smoothstep(0.5 * (1.0 - 0.8 * out_) + blur_ * 0.5, 0.5 * (1.0 - 0.8 * out_) - blur_ * 0.5, abs(fract(s_) - 0.35 - 0.3 * hash21(vec2(id_, 9.0))) * 1.25) * step(out_, 0.55 + 0.45 * h_);
    if (mix(hair_, step(out_, 0.42), smoothstep(0.55, 1.1, blur_)) < 0.5 && out_ > 0.10) discard;
  }
  if (m == 10 && hero) {                                              // glossy cornea, striated iris, pupil & sky reflection
    vec3 rel = normalize(normalize(vLocalN) + vec3(0.0, human ? 0.1 : 0.0, 0.0));                                    // a ball: its normal points from its centre
    vec2 seen = rel.xy - uSight.xy + vec2(sign(vLocal.x) * uSight.w, 0.0);             // the iris goes where one looks
    float irisR = length(seen), pupil = (human ? 0.19 : 0.165) * (1.0 + 0.32 * uSight.z + 0.28 * uNight);
    vec3 scl = vec3(0.70, 0.655, 0.62) * (1.0 - 0.62 * smoothstep(-0.05, 0.42, rel.y)) * (1.0 - 0.42 * smoothstep(0.45, 0.88, abs(rel.x)));
    if (human) { float vein = smoothstep(0.80, 0.97, 1.0 - abs(noise(rel.xy * vec2(9.0, 15.0) + 4.0) * 2.0 - 1.0)) * smoothstep(0.42, 0.85, length(rel.xy)); scl *= 1.0 - vec3(0.04, 0.22, 0.20) * vein; }  // not white, and shaded by the upper lid and in the corners
    scl = mix(scl, vec3(0.86, 0.66, 0.64), smoothstep(0.62, 0.98, length(rel.xy)) * 0.45);     // warm corner tint
    scl *= mix(vec3(1.0), vec3(1.02, 0.80, 0.78), clamp(uSkin.y, 0.0, 1.0) * 0.8);     // eyes that have wept, or drunk
    float ang = atan(seen.y, seen.x);
    float fiber = 0.82 + 0.34 * sin(ang * 28.0 + sin(ang * 11.0) * 1.4);
    if (human) fiber = 0.35 + 0.55 * noise(vec2(ang * 13.0, irisR * 6.0)) + 0.35 * noise(vec2(ang * 31.0 + 7.0, irisR * 11.0)) + 0.3 * smoothstep(0.06, 0.0, abs(irisR - pupil - 0.075 - 0.03 * noise(vec2(ang * 9.0, 2.0))));      // fibres, and the ragged collar round the pupil
    vec3 tinted = human ? mix(vec3(dot(vColor, vec3(0.3, 0.5, 0.2))), vColor, 0.72) : vColor, irisCol = mix(tinted * 0.38, min(tinted * (human ? 1.05 : 1.25) + 0.02, vec3(1.0)), fiber * smoothstep(0.50, 0.18, irisR));
    if (human) irisCol *= 1.0 - 0.45 * smoothstep(-0.1, 0.35, rel.y);      // the lid's shadow falls on it too   // each one's own colour
    irisCol *= 1.0 - 0.55 * smoothstep(0.40, 0.52, irisR);                            // limbal ring
    float inIris = (1.0 - smoothstep(0.47, 0.52, irisR)) * step(0.0, rel.z);
    float inPupil = (1.0 - smoothstep(pupil - 0.017, pupil + 0.017, irisR)) * step(0.0, rel.z);
    albedo = mix(scl, irisCol, inIris);
    albedo = mix(albedo, vec3(0.025, 0.02, 0.025), inPupil);
    vec3 L = normalize(uSunDir), H = normalize(L + V), R = reflect(-V, N);
    float ndl = max(dot(N, L), 0.0), shade = sunShadow(vWorld, L);
    float fres = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    vec3 amb = mix(uBounce, mix(uHorizon, uZenith, 0.55), N.y * 0.5 + 0.5);
#ifdef NIGHT
    amb *= mix(vec3(1.0), NIGHT_AMBIENT * 0.72, uNight);
#endif
    vec3 col = lin(albedo) * (uSunColor * (ndl * 0.85 + 0.15) * shade + amb * 0.9);
    col = mix(col, skyColor(R) * (0.65 - 0.3 * uNight), fres * 0.55);                // cornea sky reflection
    col += uSunColor * ggx(max(dot(N, H), 0.0), 0.06) * 0.22 * shade;                 // crisp wet catchlight
    col += skyColor(R) * smoothstep(-0.30, -0.48, rel.y) * uSkin.y * 0.35;              // water standing on the lower lid
    col += vec3(0.95, 0.97, 1.0) * pow(max(dot(normalize(V + vec3(-0.35, 0.55, 0.4)), N), 0.0), 120.0) * (0.42 - 0.18 * uNight);
    outColor = vec4(finish(col, vWorld), 1.0);
    return;
  }

  if (m == 3) {                                                       // poleng: woven black, white & middle-grey check
    float a = mod(floor(around / 0.048), 2.0), b = mod(floor(vLocal.y / 0.048), 2.0);
    albedo = a != b ? vec3(0.46, 0.45, 0.43) : a > 0.5 ? vec3(0.08, 0.08, 0.09) : vec3(0.90, 0.89, 0.85);
    if (hero) {
      vec4 wv = texture(uHeroTex, vec3(around * 18.0, vLocal.y * 18.0, 1.0));
      N = perturb(N, vWorld, vec2(around * 18.0, vLocal.y * 18.0), wv.rg * 2.0 - 1.0, 0.26);
      albedo *= 0.90 + 0.18 * wv.b;
      rough = 0.82; sheenStr = 0.20;
    }
  } else if (m == 4) {                                                // original Balinese kawung batik
    if (hero) {
      vec2 buv = vec2(around, vLocal.y) / (human && vLocal.y > 1.52 ? 0.058 : 0.092);      // a finer print on what is worn on the head
      vec4 bt = texture(uHeroTex, vec3(buv, 3.0));
      vec4 wv = texture(uHeroTex, vec3(buv * 3.5, 1.0));
      N = perturb(N, vWorld, buv * 3.5, wv.rg * 2.0 - 1.0, 0.24);
      albedo = mix(albedo, vec3(0.89, 0.75, 0.46), bt.r * 0.86);
      albedo = mix(albedo, vec3(0.68, 0.46, 0.24), bt.g * 0.45);
      albedo *= 0.91 + 0.16 * bt.b;
      rough = 0.76; sheenStr = 0.22;
    } else {
      float out_ = abs(vLocal.x);                                      // on a sleeve the print goes round the arm
      vec2 c = vec2(out_ > 0.172 && vLocal.y > 1.0 ? atan(vLocal.z - 0.012, out_ - 0.217) * 0.074 : around, vLocal.y) / 0.082, q = fract(vec2(c.x + c.y, c.x - c.y) * 0.707) - 0.5;
      float d = min(length(vec2(abs(q.x) - 0.25, q.y * 2.1)), length(vec2(q.x * 2.1, abs(q.y) - 0.25))), w = fwidth(c.x) + 0.01;
      float ink = max(1.0 - smoothstep(0.17 - w, 0.19 + w, d), 1.0 - smoothstep(0.06 - w, 0.06 + w, length(q)));
      albedo = mix(albedo, vec3(0.93, 0.80, 0.55), ink * clamp(1.4 - w * 3.0, 0.0, 1.0) * 0.85);
    }
  } else if (m == 5) {
    albedo = mix(albedo, vec3(1.0), 0.24 * smoothstep(0.3, 0.18, length(fract(vec2(around, vLocal.y) * 36.0) - 0.5)));
  } else if (m == 2) {
    albedo *= 0.82 + 0.3 * hash21(floor(vec2(atan(vLocal.x, vLocal.z) * 46.0, vLocal.y * 24.0)));
    rough = 0.46;
  } else if (m == 0 && hero) {                                        // woven cotton/linen with micro-weave & sheen
    vec2 wuv = vec2(vLocal.x + vLocal.z, vLocal.y) * 14.0;
    vec4 wv = texture(uHeroTex, vec3(wuv, 1.0));
    float seen = human ? smoothstep(0.0005, 0.0002, length(fwidth(vLocal))) : 1.0;      // threads finer than a pixel would draw rings
    N = perturb(N, vWorld, wuv, wv.rg * 2.0 - 1.0, human ? 0.1 * seen : 0.28);
    albedo *= 0.90 + 0.18 * mix(0.63, wv.b, seen);
    rough = 0.84; sheenStr = 0.24;
  } else if ((m == 1 || m == 12 || m == 13) && hero) {                           // skin: pore normal map + T-zone slight gloss + SSS
    vec2 suv = human ? vec2(vLocal.y > 1.5 ? atan(vLocal.x, vLocal.z) * 0.085 : vLocal.x + vLocal.z, vLocal.y) / 0.03 : vec2(atan(vLocal.x, vLocal.z) * 0.55 + 0.5, vLocal.y * 2.2) * 6.0;
    vec4 sk = texture(uHeroTex, vec3(suv, 0.0));
    N = perturb(N, vWorld, suv, sk.rg * 2.0 - 1.0, human ? 0.07 * smoothstep(0.0011, 0.0003, length(fwidth(vLocal))) : 0.13);
    albedo *= human ? 1.0 : 0.95 + 0.08 * sk.a;
    photo = mix(vec3(1.0), texture(uSkinMap, vec3(vSkin.xy, floor(vSkin.w + 0.5))).rgb * 2.0, smoothstep(0.5, 1.0, vSkin.z)); albedo *= photo;
    vec3 fp = vLocal - vec3(0.0, uFace.yz);
    float nose = smoothstep(0.025, 0.0, abs(fp.x)) * smoothstep(0.078, 0.106, fp.z) * smoothstep(1.56, 1.59, fp.y) * smoothstep(1.64, 1.61, fp.y);
    float brow = smoothstep(0.055, 0.0, abs(fp.x)) * smoothstep(0.06, 0.09, fp.z) * smoothstep(1.62, 1.645, fp.y) * smoothstep(1.67, 1.65, fp.y);
    oil = clamp(nose + brow * 0.75, 0.0, 1.0);
    rough = mix(0.55 + 0.1 * sk.b, human ? 0.46 : 0.38, oil);
    specStr = mix(0.05, human ? 0.065 : 0.1, oil);
    if (human && m == 1) {
      float lip = 0.0;
      albedo = face(albedo, vLocal, lip);
      hollow *= sunk * (1.0 - 0.45 * corner_);
      N = bump(N, vWorld, grainy + (dot(photo, vec3(0.3, 0.5, 0.2)) - 1.0) * 0.0006 - crease * 0.0011);                            // for every point: a slope asks its neighbours for their height
      rough = mix(rough, 0.42, lip) - 0.13 * uSkin.z; specStr = mix(specStr + 0.04 * uSkin.z, 0.07, lip) * smoothstep(0.3, 0.7, hollow) * (1.0 - 0.75 * pit);
      if (damp > 0.02) { rough = mix(rough, 0.14, damp); specStr = mix(specStr, 0.30, damp); albedo *= 1.0 - 0.10 * damp; }
      if (vLocal.y < 1.51) {                                          // below the neck: blood nearer the surface at the joints, the sun on the shoulders and forearms, small marks
        vec2 at = vec2(atan(vLocal.x, vLocal.z) * 0.3, vLocal.y); vec3 plain = albedo;
        float mottled = noise(at * 34.0) * 0.6 + noise(at * 90.0) * 0.4, sun = max(smoothstep(1.3, 1.44, vLocal.y) * clamp(vLocalN.y + 0.35, 0.0, 1.0), smoothstep(0.17, 0.23, abs(vLocal.x)) * 0.7);
        albedo *= mix(vec3(1.03, 1.025, 1.02), vec3(0.98, 0.96, 0.95), mottled);
        albedo *= mix(vec3(1.0), vec3(0.93, 0.88, 0.85), sun);
        float arm_ = smoothstep(0.165, 0.185, abs(vLocal.x)) * smoothstep(1.27, 1.12, vLocal.y), neck_ = smoothstep(1.43, 1.47, vLocal.y) * smoothstep(0.02, 0.045, abs(vLocal.x)) * smoothstep(0.085, 0.06, abs(vLocal.x)), run_ = atan(vLocal.z, abs(vLocal.x) - 0.212);
        float v_ = vein(vec2(run_ * 1.35 + sign(vLocal.x) * 3.0, vLocal.y * 15.0), 0.045) * arm_ + 0.6 * vein(vec2(vLocal.x * 42.0, vLocal.y * 17.0), 0.05) * neck_; v_ *= smoothstep(0.004, 0.0012, length(fwidth(vLocal)));
        albedo *= 1.0 - vec3(0.17, 0.075, 0.04) * v_ * 0.8; swell = v_ * (uPaint[9].y > 0.9 ? 0.00016 : 0.00045);
        vec2 mark = at / 0.021, id = floor(mark);
        albedo *= 1.0 - 0.3 * step(0.94, hash21(id + 7.0)) * smoothstep(0.075, 0.03, length(fract(mark) - 0.25 - 0.5 * vec2(hash21(id), hash21(id + 4.0))));
        if (uSkin.w > 0.5) { float k_ = ink(vLocal, int(uSkin.w + 0.5)); albedo = mix(albedo, albedo * vec3(0.20, 0.245, 0.29) + vec3(0.012, 0.018, 0.024), k_ * 0.86); }
        albedo = mix(plain, albedo, smoothstep(1.51, 1.4, vLocal.y)); rough += 0.06 * (mottled - 0.5);
        hollow *= 1.0 - 0.10 * smoothstep(0.0, 0.0002, swell);
      }
      N = bump(N, vWorld, swell);
    }
  } else if (m == 17) {                                               // lacquer: a helmet
    rough = 0.2; specStr = 0.16;
  } else if (m == 11 && human) {                                      // behind the lips: the dark of the mouth, and the edge of the upper teeth
    float u = vLocal.x / (0.0255 * uPaint[9].x), tooth = smoothstep(-0.0006, 0.0, vLocal.y - uPaint[4].x - uPaint[9].w * min(u * u, 1.2)) * smoothstep(0.0195, 0.0155, abs(vLocal.x));
    float parted = clamp(uExpr.x * 1.6 + uExpr.z * 1.6 + max(0.0, uExpr.y - 0.45) * 2.2 + uMood.z * 1.5, 0.0, 1.0); tooth *= parted;      // lips at rest meet: a dark line, no teeth
    albedo = mix(mix(uPaint[3].rgb * 0.42, vec3(0.3, 0.1, 0.09), parted), vec3(0.8, 0.76, 0.68) * (1.0 - 0.3 * smoothstep(0.4, 0.5, abs(fract(vLocal.x / 0.0078) - 0.5))), tooth);
    float end_ = smoothstep(0.55, 0.85, abs(u)) * (1.0 - parted); albedo = mix(albedo, uPaint[3].rgb * 0.62, end_);      // at the corners the lips touch: no dark there
    hollow = mix(mix(0.12, 0.42, end_), 0.6, tooth); rough = 0.5;
  } else if (m == 11 && hero) {                                       // hydrated lips
    rough = 0.28; specStr = 0.14;
  }

  // Cloth animated folds (motion-reactive normal crease + gentle AO darkening)
  if (human && (m == 0 || m == 3 || m == 4 || m == 5)) {
    float h = (vUv.y < -0.5 ? folds(vLocal, vAlong) : drape(vLocal)) * smoothstep(1.505, 1.485, vLocal.y);      // fading out, not cut: a slope needs its neighbours' height
    N = bump(N, vWorld, h);
    albedo *= 0.84 + 0.16 * smoothstep(-0.0004, 0.0034, h);              // less light at the foot of a fold
    if (uPaint[8].w > 1.5 && m == 0 && vLocal.z > 0.0 && abs(vLocal.y - 1.29) < 0.07) albedo = lager(albedo, vLocal.xy);
    else if (uPaint[8].w > 0.5 && uPaint[8].w < 1.5 && m == 0 && vLocal.z > 0.0 && vLocal.y > 0.9 && vLocal.y < 1.47) albedo = buttons(albedo, vLocal);
  } else if ((m == 0 || m == 3 || m == 4) && hero) {
    float foldFreq = m == 0 ? 48.0 : 62.0;
    float foldWave = sin(around * foldFreq + sin(vLocal.y * 12.0 - uMove.y * (1.0 + uMove.x * 0.8)) * 2.2);
    float foldMask = vLocal.y < 1.0 ? 1.0 : 0.42;
    albedo *= 1.0 - 0.11 * smoothstep(0.25, 1.0, foldWave) * foldMask;
    N = normalize(N + vec3(cos(around * foldFreq) * 0.06 * foldMask, 0.0, 0.0));
  } else if (m == 0 || m == 4 || m == 5) {
    albedo *= 1.0 - 0.13 * smoothstep(0.35, 1.0, sin(around * 64.0 + sin(vLocal.y * 13.0) * 2.2)) * (vLocal.y < 1.0 ? 1.0 : 0.45);
  }

  vec3 L = normalize(uSunDir), H = normalize(L + V);
  float ndl = dot(N, L), ndv = max(dot(N, V), 0.0), shade = sunShadow(vWorld, L), ao = 0.74 + 0.26 * smoothstep(-0.9, 0.5, N.y);
  vec3 ambient = mix(uBounce, mix(uHorizon, uZenith, 0.55), N.y * 0.5 + 0.5);
#ifdef NIGHT
  ambient *= mix(vec3(1.0), hero ? NIGHT_AMBIENT * 0.65 : NIGHT_AMBIENT, uNight);
  ambient += (human ? vec3(0.058, 0.06, 0.085) : hero ? vec3(0.015, 0.019, 0.036) : vec3(0.035, 0.04, 0.07)) * uNight;
#endif
  bool isSkin = m == 1 || m == 12 || m == 13 || m == 11;
  float diffuse = isSkin ? clamp((ndl + 0.32) / 1.32, 0.0, 1.0) : max(ndl, 0.0);
  float sunGain = hero ? mix(1.18, 0.75, uNight) : 1.35;
  vec3 col = lin(albedo) * (uSunColor * diffuse * shade * sunGain + ambient * (hero ? 0.88 : 0.95) * ao);
  if (human && isSkin) {                                              // light goes further into skin the redder it is, and hollows keep some of it warm
    vec3 round_ = normalize(vNormal); round_ *= sign(dot(round_, N) + 1e-4);      // red light comes out further on than it went in: it does not see the pores, and hardly a wrinkle
    vec3 deep = vec3(0.27, 0.13, 0.085), lit = clamp((mix(vec3(ndl), vec3(dot(round_, L)), vec3(0.85, 0.5, 0.3)) + deep) / (1.0 + deep), 0.0, 1.0), kept = pow(vec3(hollow), vec3(0.95, 1.04, 1.08));
    float reach = mix(shade, 1.0, 0.08);
    vec3 soft = mix(lit, lit * lit * (3.0 - 2.0 * lit), 0.45), warm = lin(albedo * vec3(1.0, 0.985, 0.98));             // a high sun leaves no face in the dark: chest, ground and sky light it from below
    col = warm * (uSunColor * soft * mix(vec3(1.0), kept, 0.6) * reach * sunGain * 0.9 + (mix(vec3(dot(ambient, vec3(0.33))), ambient, 0.35) * 0.95 * ao + uSunColor * 0.075 * shade * smoothstep(0.5, -0.6, N.y)) * mix(vec3(hollow), kept, 0.5));
    col /= 1.0 + 0.6 * max(max(col.r, col.g) - 0.36, 0.0);              // full sun does not bleach it
    col = mix(vec3(dot(col, vec3(0.30, 0.52, 0.18))), col, 0.86);         // skin is less orange than one remembers it
    if (m == 11) { outColor = vec4(finish(col * 0.8, vWorld), 1.0); return; }      // no sky lies behind the lips
    col += lin(albedo) * vec3(0.4, 0.09, 0.04) * pow(clamp(dot(-L, V), 0.0, 1.0), 3.0) * (1.0 - ndv) * 0.35 * (1.0 - uNight * 0.7);
    vec3 back_ = reflect(-V, N);                                      // skin is never quite dry: the sky lies on it, more and more towards the edge
    col += mix(uBounce, mix(uHorizon, uZenith, clamp(back_.y, 0.0, 1.0)), smoothstep(-0.35, 0.3, back_.y)) * (0.03 + 0.30 * pow(1.0 - ndv, 4.0) * (1.0 - rough) * smoothstep(-0.5, 0.3, N.y)) * hollow * ao;
  } else if (human) {
    float through = 0.16 * (1.0 - 0.7 * uNight);                       // thin cloth lets a little of the sun round its folds
    diffuse = max(diffuse, clamp((ndl + through) / (1.0 + through), 0.0, 1.0));
    col = lin(min(albedo, vec3(0.9))) * (uSunColor * diffuse * mix(1.0, hollow, 0.6) * shade * sunGain + ambient * 0.88 * ao * hollow);
    col /= 1.0 + 0.62 * max(max(col.r, col.g) - 0.36, 0.0);
  } else if (isSkin) {
    // Subsurface scattering warm terminator + subtle ear/nose backlight glow
    float sss = smoothstep(0.45, 0.0, abs(ndl)) * (0.35 + 0.65 * shade);
    float back = pow(clamp(dot(-L, V), 0.0, 1.0), 3.0) * (1.0 - ndv) * 0.35;
    col += lin(albedo) * vec3(0.46, 0.11, 0.04) * (sss * (hero ? 0.85 : 1.0) + back) * (1.0 - uNight * 0.7);
  }
  if (hero) {
    // Soft GGX specular (skin T-zone, lips, hair) + velvety cloth edge sheen; on skin two layers, the oil over it and the skin itself, both stronger at the edge
    float fres_ = human && isSkin ? 0.75 + 5.0 * pow(1.0 - max(dot(V, H), 0.0), 5.0) : 1.0, glint = ggx(max(dot(N, H), 0.0), rough);
    if (human && isSkin) glint = 0.62 * glint + 0.5 * ggx(max(dot(N, H), 0.0), rough * 0.6) * (0.5 + solid(vLocal * 820.0));
    col += uSunColor * glint * fres_ * specStr * shade * max(ndl, 0.0);
    if (sheenStr > 0.0) col += mix(uHorizon, uSunColor, 0.3) * pow(1.0 - ndv, 3.0) * sheenStr * (0.35 + 0.65 * max(ndl, 0.0)) * (1.0 - 0.55 * uNight);
    if (m == 2) {
      vec3 Ts = normalize(cross(N, vec3(1.0, 0.0, 0.0)) + vec3(0.0, 0.001, 0.0));
      float sinTH = sqrt(max(0.0, 1.0 - dot(Ts, H) * dot(Ts, H)));
      col += uSunColor * pow(sinTH, 36.0) * 0.18 * shade * max(ndl, 0.0);
    }
  }
  if (m == 17) col = mix(col, skyColor(reflect(-V, N)) * (0.8 - 0.4 * uNight), 0.05 + 0.6 * pow(1.0 - ndv, 5.0));
  vec3 lamp = lamplight(vWorld, N);                                   // the eye gets used to a lamp's orange, and sees a face under it as a face
  if (human || isSkin) lamp = mix(vec3(dot(lamp, vec3(0.42, 0.40, 0.18))), lamp, isSkin ? 0.42 : 0.75);
  col += lin(albedo) * lamp * (hero ? 1.15 : 1.8) * uNight;
  if (human) col += pow(1.0 - ndv, 4.0) * mix(uHorizon, uSunColor, 0.4) * lin(mix(albedo, vec3(1.0), 0.35)) * 0.1 * hollow * smoothstep(-0.4, 0.5, N.y);   // the sky at a grazing angle, not under a jaw
  else col += pow(1.0 - ndv, 3.0) * mix(uZenith, uSunColor, 0.3) * (hero ? (0.08 + 0.04 * uNight) : (0.11 + 0.12 * uNight));
  outColor = vec4(finish(col, vWorld), 1.0);
}`;
const SHADE_VS = SKINNED + `
uniform vec3 uSun;
uniform float uGround;  // the ground where they stand, and how it slopes from there
uniform vec4 uSlope;
void main() {
  int m = int(aData.x + 0.5);
  if (m == 7 || m == 8 || m == 9 || m == 10 || m == 12 || m == 13) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 world = dressed(cloth(), aPos);
  vec3 sun = normalize(vec3(uSun.x, max(uSun.y, 0.45), uSun.z));
  world.xyz -= sun * ((world.y - uGround - dot(world.xz - uSlope.zw, uSlope.xy)) / (sun.y - dot(sun.xz, uSlope.xy)));      // thrown on the ground, away from the sun
  gl_Position = uViewProj * world;
}`;
const SHADE_FS = `#version 300 es
precision highp float;
uniform float uDark;
uniform vec4 uPane;     // the picture: one over its half width and height
uniform mat3 uLies;     // from a place in the picture to the one on the ground behind it, seen from their feet
uniform vec3 uLow, uHigh; // and to its depth, just above the ground and a little more
out vec4 outColor;
void main() {
  // worked out from the pixel alone, so that it is the same for every triangle of the shadow, to the last bit; low near the
  // feet, which stand out of it, and higher further off, where the ground is not quite as flat as that
  vec3 at = vec3(gl_FragCoord.xy * uPane.xy - 1.0, 1.0), on = uLies * at;
  gl_FragDepth = mix(dot(uLow, at), dot(uHigh, at), smoothstep(0.3, 0.9, length(on.xy / on.z))) * 0.5 + 0.5;
  outColor = vec4(0.02, 0.03, 0.08, uDark);
}`;

/// Procedural 2D texture array for the hero (skin pores, cloth weave, alpha-test hair strands, original batik).
/// Size ≤ 512 px desktop / 256 px mobile (well under 1024 px hero budget), zero external downloads.
function buildHeroTextures(gl, mobile) {
  const S = mobile ? 256 : 512;
  const data = new Uint8Array(S * S * 4 * 4);
  const hash = (x, y, s) => {
    let h = Math.imul(x * 374761393 + y * 668265263 + s * 1442695041, 1274126177);
    h = (h ^ (h >>> 13)) >>> 0;
    return (h & 65535) / 65535;
  };
  const vnoise = (x, y, cells, seed) => {
    const fx = x * cells / S, fy = y * cells / S, ix = Math.floor(fx), iy = Math.floor(fy);
    const u = fx - ix, v = fy - iy, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
    const x0 = ((ix % cells) + cells) % cells, x1 = (x0 + 1) % cells;
    const y0 = ((iy % cells) + cells) % cells, y1 = (y0 + 1) % cells;
    const a = hash(x0, y0, seed), b = hash(x1, y0, seed), c = hash(x0, y1, seed), d = hash(x1, y1, seed);
    return (a + (b - a) * su) + ((c + (d - c) * su) - (a + (b - a) * su)) * sv;
  };
  const clamp255 = v => Math.max(0, Math.min(255, Math.round(v * 255)));

  // Layer 0: Skin pores + micro-relief normal map (RG normal, B roughness, A cavity AO)
  const skinH = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const p1 = vnoise(x, y, 48, 11), p2 = vnoise(x, y, 96, 23), fine = vnoise(x, y, 16, 37);
    const pore = Math.max(0, 1 - Math.abs(p1 * 2 - 1) * 5.0) * 0.45 + (p2 - 0.5) * 0.35 + (fine - 0.5) * 0.25;
    skinH[y * S + x] = 0.5 + pore * 0.45;
  }
  let off = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const hL = skinH[y * S + ((x - 1 + S) % S)], hR = skinH[y * S + ((x + 1) % S)];
    const hD = skinH[((y - 1 + S) % S) * S + x], hU = skinH[((y + 1) % S) * S + x];
    data[off++] = clamp255((hL - hR) * 2.2 + 0.5);
    data[off++] = clamp255((hD - hU) * 2.2 + 0.5);
    data[off++] = clamp255(0.45 + vnoise(x, y, 24, 41) * 0.4);
    data[off++] = clamp255(0.62 + skinH[y * S + x] * 0.38);
  }

  // Layer 1: Cloth plain/twill weave normal map (RG normal, B thread brightness, A slub)
  const weaveH = new Float32Array(S * S);
  const f = S / 32;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const gx = Math.sin(x / S * TAU * 32), gy = Math.sin(y / S * TAU * 32);
    const over = (Math.floor(x / f * 2) + Math.floor(y / f * 2)) & 1;
    const thread = over ? 0.5 + 0.32 * gx : 0.5 + 0.32 * gy;
    weaveH[y * S + x] = thread + (vnoise(x, y, 32, 53) - 0.5) * 0.14;
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const hL = weaveH[y * S + ((x - 1 + S) % S)], hR = weaveH[y * S + ((x + 1) % S)];
    const hD = weaveH[((y - 1 + S) % S) * S + x], hU = weaveH[((y + 1) % S) * S + x];
    data[off++] = clamp255((hL - hR) * 2.8 + 0.5);
    data[off++] = clamp255((hD - hU) * 2.8 + 0.5);
    data[off++] = clamp255(0.32 + weaveH[y * S + x] * 0.62);
    data[off++] = clamp255(0.5 + (vnoise(x, y, 12, 61) - 0.5) * 0.6);
  }

  // Layer 2: Hair / beard / eyebrow alpha-test strands (R alpha, G ID shade, B root->tip, A tangent shift)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S; // v=0 root, v=1 tip
    const strandFreq = 30;
    const su = u * strandFreq + Math.sin(v * 7.5 + u * 5.0) * 0.35;
    const id = Math.floor(su), local = su - id;
    const sRand = hash(id, 7, 71), sLen = 0.68 + 0.32 * hash(id, 13, 73);
    const width = Math.max(0.08, (0.44 - v * 0.24) * (1 - Math.max(0, (v - sLen) / 0.25)));
    const dist = Math.abs(local - 0.5);
    const edgeFade = Math.min(1, Math.min(u, 1 - u) * 7.5);
    const tipFade = Math.max(0, Math.min(1, (sLen - v) * 6.5));
    const alpha = (dist < width ? (1 - Math.pow(dist / width, 2)) : 0) * edgeFade * tipFade;
    data[off++] = clamp255(alpha > 0.04 ? Math.min(1, alpha * 1.35) : 0);
    data[off++] = clamp255(0.4 + sRand * 0.6);
    data[off++] = clamp255(v);
    data[off++] = clamp255(0.25 + hash(id, 19, 79) * 0.5);
  }

  // Layer 3: Original Balinese kawung-inspired batik (R gold wax ink, G warm accent, B cotton grain, A edge wear)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    const rx = (u + v) % 1, ry = ((u - v) % 1 + 1) % 1;
    const qx = rx - 0.5, qy = ry - 0.5;
    const p1 = Math.hypot((Math.abs(qx) - 0.26) * 1.0, qy * 2.05);
    const p2 = Math.hypot(qx * 2.05, (Math.abs(qy) - 0.26) * 1.0);
    const petal = Math.min(p1, p2);
    const ring = Math.abs(petal - 0.165);
    const ink = (petal < 0.175 ? 1 - Math.max(0, (petal - 0.145) / 0.03) : 0);
    const seedDot = Math.hypot(qx, qy) < 0.068 ? 1 : 0;
    const cornerDot = Math.hypot(Math.abs(qx) - 0.5, Math.abs(qy) - 0.5) < 0.055 ? 1 : 0;
    const outline = ring < 0.02 ? 1 - ring / 0.02 : 0;
    const grain = 0.5 + 0.5 * Math.sin(u * TAU * 48) * Math.sin(v * TAU * 48);
    data[off++] = clamp255(Math.max(outline * 0.92, seedDot * 0.95, cornerDot * 0.85));
    data[off++] = clamp255(ink * 0.72);
    data[off++] = clamp255(0.42 + grain * 0.48);
    data[off++] = clamp255(vnoise(x, y, 20, 91));
  }

  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE5);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, S, S, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.activeTexture(gl.TEXTURE0);
  return tex;
}

/// The two maps of skins (a man's, a woman's): plain until they have come.
function skinMap(gl, mobile) {
  const tex = gl.createTexture(), S = mobile ? 1024 : 1408, set = f => { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); f(); gl.activeTexture(gl.TEXTURE0); };
  set(() => { gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 1, 1, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(8).fill(128)); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR); });
  Promise.all(['man', 'woman'].map(w => surely(new URL(`../assets/human/skin-${w}.webp`, import.meta.url)).then(r => r.blob()).then(b => createImageBitmap(b, { resizeWidth: S, resizeHeight: S, resizeQuality: 'high', colorSpaceConversion: 'none' })))).then(maps => {
    if (gl.isContextLost() || !gl.isTexture(tex)) return;
    set(() => {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, S, S, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      maps.forEach((m, i) => { gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, m); m.close(); });
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    });
  }).catch(() => {});      // without them the skin is the one the shader paints
  return tex;
}
/// `few`: how many of the last indices are the same shape again, in fewer triangles.
function upload(gl, { vertices, indices, uvs, skin, few = 0 }) {
  const vao = gl.createVertexArray(), made = [], buffer = () => { const b = gl.createBuffer(); made.push(b); return b; };
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  [[3, 0], [3, 12], [3, 24], [4, 36]].forEach(([size, offset], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 52, offset); });
  if (uvs && uvs.length === (vertices.length / 13) * 2) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer());
    gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 2, gl.FLOAT, false, 8, 0);
  } else {
    gl.disableVertexAttribArray(4); gl.vertexAttrib2f(4, 0, 0);
  }
  if (skin) {
    const all = new Uint16Array(vertices.length / 13 * 4); all.set(skin.subarray(0, all.length));      // hair and what is worn come after the skin, and lie nowhere on the map
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer()); gl.bufferData(gl.ARRAY_BUFFER, all, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.UNSIGNED_SHORT, true, 8, 0);
  } else { gl.disableVertexAttribArray(5); gl.vertexAttrib4f(5, 0, 0, 0, 0); }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { vao, count: indices.length - few, few, buffers: made };
}

/// The hero and the neighbours: posed here each frame, drawn by the renderer among the other solid things.
const NONE = [0, 0, 0, 0], PLAIN_FACE = { feel: NONE, mood: NONE, skin: NONE, sight: NONE };
const NO_HAND = new Float32Array(40), NO_GRIP = new Float32Array(32);
/// The ground under someone at (x, h, z), sloping by (sx, sz), as the picture sees it: `lies` takes a place in the picture
/// (-1 to 1, and 1) to the metres from their feet, `low` and `high` give the depth there of what lies that much above it.
export function lain(m, x, h, z, sx, sz, low = 0.006, high = 0.045) {
  const col = ([a, b, c], w) => [0, 1, 2, 3].map(r => m[r] * a + m[4 + r] * b + m[8 + r] * c + m[12 + r] * w), U = col([1, sx, 0], 0), V = col([0, sz, 1], 0), of = up => {
    const O = col([x, h + up, z], 1), [a, b, c, d, e, f, g, i, j] = [U[0], V[0], O[0], U[1], V[1], O[1], U[3], V[3], O[3]], det = a * (e * j - f * i) - b * (d * j - f * g) + c * (d * i - e * g) || 1e-9;
    const inv = [(e * j - f * i) / det, (c * i - b * j) / det, (b * f - c * e) / det, (f * g - d * j) / det, (a * j - c * g) / det, (c * d - a * f) / det, (d * i - e * g) / det, (b * g - a * i) / det, (a * e - b * d) / det];
    return { inv, depth: [0, 1, 2].map(k => U[2] * inv[k] + V[2] * inv[3 + k] + O[2] * inv[6 + k]) };
  };
  const near = of(low); return { lies: [0, 3, 6, 1, 4, 7, 2, 5, 8].map(i => near.inv[i]), low: near.depth, high: of(high).depth };
}

/// A number from 0 to 1 that is always the same for one person.
const ownOf = id => { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/// How someone is to look, `id` being theirs ('you': the one played) and `tone` what the town's files say of them.
export function lookOf(id, tone) {
  if (id !== 'you') { const look = dressed(id, tone); return { ...look, who: '~' + (tone?.face || id + (tone?.town ? '-' + tone.town : '')) + (tone?.old || /elder|former/i.test(tone?.trade) ? '~old' : ''), skinHex: look.skinHex || CLOSE_SKINS[look.skin] || CLOSE_SKINS.medium }; }
  if (!tone?.role || tone.role === 'hero') return dressed(id, tone);
  return { ...tone, pattern: tone.pattern === 'batik' ? BATIK : tone.pattern === 'poleng' ? POLENG : tone.pattern ?? null };
}
/// The same with what is only theirs in how they hold themselves, for `id` in the clothes of `dress`.
const held = (id, dress, tone) => ({ ...lookOf(dress, tone), own: id === 'you' ? 1 : 0.78 + 0.44 * ownOf(id) });
/// A body cut and sewn elsewhere (tailor.js); without the human meshes, the older sculpt of body.js takes its place.
const sewn = (look, mobile, you, away) => (look.role === 'hero' ? Promise.reject(new Error('sculpted')) : tailored(look, mobile, away)).catch(() => buildBodyLater(npcBody(look, mobile, you)));
/// The name of a body: whose it is, and all that would make it another one.
const keyOf = (id, look, mobile) => id + (mobile ? 'm' : 'd') + [look.role, look.skinHex, look.slim, look.skin, look.body, look.top, look.topKind, look.bottom, look.bottomKind, look.crop, look.brief, look.pattern, look.accent, look.saput, look.beard, look.hair, look.hairColor, look.visitor, look.gear, look.flower, look.sandals, look.shoes, look.who, look.shape?.muscle || 0, look.shape?.fat || 0, JSON.stringify([look.glasses, look.frame, look.chain, look.hat, look.print, look.fitted, look.eyes, look.traits, look.sleeve, look.belt, look.earrings, look.brim, look.neck, look.denim, look.watch, look.roots, look.ink])].join();
const early = new Map();
/// Orders the body of someone who is about to be met (welcome.js); the crew takes it when it wants one just like it.
export function beforehand(id, dress, tone, mobile, away = 0) { const look = held(id, dress, tone), key = keyOf(dress, look, mobile); if (early.has(key)) return; early.set(key, sewn(look, mobile, id === 'you', away)); setTimeout(() => early.delete(key), 90000); }       // two or three megabytes each: not kept for somebody who never comes

export class Crew {
  constructor(world, playerTone) { this.world = world; this.playerTone = playerTone; this.moods = new Map(); this.list = []; this.bodies = new Map(); this.last = new Map(); this.far = new Map(); this.serial = 0; this.wants = new Map(); this.sewing = 0; }

  /// Someone else is played from now on (cast.js): the classic hero keeps his own sculpt, anyone else is dressed as chosen.
  setPlayer(tone) { this.playerTone = tone; this.moods.delete('you'); this.world.redraw?.(); }

  lookOf(id, tone) { return lookOf(id, tone); }

  /// A person's one body, made in a worker (tailor.js) the first time it is wanted up close. Until it comes the last one
  /// they had is kept, or their own distant self; nobody is seen before one of the two is there.
  bodyFor(id, look, mobile, away = 0, gap = away) {
    const key = keyOf(id, look, mobile);
    if (away && this.far.has(key)) return this.far.get(key);   // another outfit, another body
    if (!this.bodies.has(key)) { const w = this.wants.get(key); if (!w || gap < w.gap) this.wants.set(key, { away, gap, id, look, mobile }); }
    return away ? null : this.bodies.get(key) || this.last.get(id) || this.far.get(key) || null;       // one's own lighter self until it is made again
  }

  /// Has the body made of somebody who is not in view yet but may be in a moment.
  expect(npc) {
    const mobile = this.world.renderer?.()?.tier?.name === 'mobile', dress = npc.dress || npc.id;
    this.bodyFor(dress, npc.look ||= this.moods.get(npc.id)?.look || held(npc.id, dress, npc.tone), mobile, 40);
  }

  /// Whether somebody `gap` metres off has a body of their own to be seen in; it is asked for if not.
  has(npc, gap) {
    const mobile = this.world.renderer?.()?.tier?.name === 'mobile', dress = npc.dress || npc.id;
    return !!this.bodyFor(dress, npc.look ||= held(npc.id, dress, npc.tone), mobile, 0, gap);
  }

  /// Bodies are cut and sewn one after the other: the nearest of those wanted goes first, one more at a time than there are hands.
  sew() {
    for (const [key, { away, id, look, mobile }] of [...this.wants].sort((a, b) => a[1].gap - b[1].gap)) {
      const ready = early.get(key);
      if (this.sewing > HANDS && !ready) continue;
      this.bodies.set(key, null); this.sewing++; early.delete(key);
      (ready || sewn(look, mobile, id === 'you', away)).then(made => {
        if (made.vertices.length / 13 >= 65536) return;
        made.serial = ++this.serial;
        if (made.far) this.far.set(key, made.away = { ...made.far, serial: made.serial, paint: made.paint, crown: made.crown, meta: made.meta, whole: true });
        made.used = away ? this.now - 5000 : this.now;               // from afar only its distant self is wanted; from close by it must live long enough to be drawn
        this.bodies.set(key, made); this.last.set(id, made);
        this.forget(mobile ? 6 : 10);
        this.world.redraw?.();
      }).finally(() => { this.sewing--; });
    }
    this.wants.clear();
  }

  /// Keeps the `most` bodies seen last: two or three megabytes each, and a fraction of a second to make again.
  forget(most) {
    const made = [...this.bodies].filter(([, b]) => b).sort((a, b) => b[1].used - a[1].used);
    for (const [key, b] of made.slice(most)) {
      if (b.used > this.now - 4000) continue;                      // still about
      this.bodies.delete(key);
      for (const [id, l] of this.last) if (l === b) this.last.delete(id);
    }
  }

  /// On another ground, among other people (two towns may each have a Gede): how each one stood is forgotten, and so are the
  /// distant selves of those met longest ago, a hundred kept.
  moved() {
    for (const of of [this.moods, this.last]) for (const id of [...of.keys()]) if (id !== 'you') of.delete(id);
    for (const key of [...this.far.keys()].slice(0, Math.max(0, this.far.size - 100))) this.far.delete(key);
  }

  /// `others` are bodies already posed by someone else (the animals).
  /// Turns the head, and the shoulders a little, to whom one speaks with or who comes close; never further than a neck goes.
  gaze(m, a, want, you, dt) {
    const kind = CARRYING[a.state] || a.state, to = a.gaze || (a.npc && you && kind !== 'work' && Math.hypot(you.x - a.x, you.z - a.z) < (a.npc.stranger ? 2.4 : 4) ? you : null);
    let turn = 0;
    if (to && (UPRIGHT.has(kind) || a.sits || a.on) && kind !== 'phone') { const d = Math.atan2(to.x - a.x, -(to.z - a.z)) - a.heading, rel = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(rel) < 2) turn = -Math.max(-0.95, Math.min(0.95, rel)); }
    m.gaze = (m.gaze || 0) + (turn - (m.gaze || 0)) * Math.min(1, dt * 4.5);
    const on = Math.min(1, Math.abs(m.gaze) * 3);
    const free = 1 - 0.8 * (want.fed || 0);                          // one does not look round with a glass at the lips
    want.turn = want.turn * (1 - 0.7 * on * free) + m.gaze * 0.74 * free; want.twist += m.gaze * 0.15 * free;
  }

  frame(now, actors, eye, others = []) {
    const dt = Math.max(0, Math.min(1, (now - (this.now ?? now)) / 1000));
    this.list = []; this.now = now; this.missing = 0;            // how many of those close by still have no body to be seen in
    const mobile = this.world.renderer?.()?.tier?.name === 'mobile';
    const you = actors.find(a => !a.npc);
    for (const a of actors) {
      const id = a.npc?.id || 'you', away = Math.hypot(eye[0] - a.x, eye[2] - a.z);
      a.drawn = true;
      if (away > 150 || a.hidden || a.npc && away < 0.42 && Math.abs(eye[1] - this.world.ground(a.x, a.z) - (a.y || 0) - 0.9) < 1.1) continue;      // nor anybody whose head the eye is in
      const shade = away < (mobile ? 20 : 28), near = shade && (!a.npc?.stranger || away < (mobile ? STRANGE[0] : STRANGE[1])), detail = near, dress = a.npc?.dress || id;        // the human body, further off a lighter one of the same (sooner for a stranger: a street has many), then the simple figure; `dress`: who shares it
      const hero = id === 'you';
      let m = this.moods.get(id);
      if (!m) this.moods.set(id, m = { look: held(id, dress, a.npc ? a.npc.tone : this.playerTone), state: a.state === 'run' ? 'walk' : a.state, since: -1e9, from: null, shown: null, steps: new Steps(), smile: hero ? 0.35 : 0.25 + 0.4 * ownOf(id + 's') });
      const kind = a.state === 'run' ? 'walk' : a.state;          // one motion: gait.js goes from walking to running by itself
      if (m.state !== kind) { m.state = kind; m.since = now; m.from = m.shown; }
      const want = posture(a.state, m.look, a.t, a.phase, a.pace, a);
      want.spread ||= 0;
      if (a.fall) Object.assign(want, a.fall);                          // pushed over, down, or getting up (falls.js)
      if (a.on && a.state === 'ride') { Object.assign(want, a.on.behind ? PILLION : seated(a.on.type, a.on.steer, m.look)); a.bars = a.on.behind ? null : bars(a.on.type, a.on.steer, m.look.tall); if (a.on.foot > 0) halting(a.on.type, m.look, a.on.foot, want); }            // hands on the grips, feet on the board of that very scooter
      const mix = Math.min(1, (now - m.since) / (QUARREL.has(kind) ? 110 : 260));               // a blow does not wait
      if (m.from && mix < 1) for (const key in want) if (m.from[key] !== undefined && key !== 'dl' && key !== 'dr') want[key] = m.from[key] + (want[key] - m.from[key]) * mix * mix * (3 - 2 * mix);
      m.shown = { ...want };
      if (a.sits) seatedLegs(want, a.sits.h / (m.look.tall || 1), a.sits.f, a.sits.flat || a.state === 'rest');
      if (a.sits?.back) { const back = a.sits.back * a.sits.f * (1 - (want.up || 0)); want.lean = (want.lean || 0) - back; want.nod = (want.nod || 0) + back * 0.32; }      // into the canvas of a beach chair
      if (a.hail) { const [f, o, e, b, w, h] = ARMS.wave, to = (key, v) => { want[key] += (v - want[key]) * a.hail; }; to('ar', f); to('or', o + 0.05 * Math.sin(a.t * 8.5)); to('er', e); to('br', b + 0.2 * Math.sin(a.t * 8.5)); to('wr', w); to('hr', h); }       // a hand up without stopping
      if (a.dip) want.nod += 0.24 * a.dip;
      if (kind === 'walk' && near && !a.seat && !a.sits && !a.y) { const g = leaning(grade(this.world.ground, a.x, a.z, a.heading)); m.hill = (m.hill || 0) + (g - (m.hill || 0)) * Math.min(1, dt * 5); want.lean += m.hill; want.nod -= m.hill * 0.45; }        // into the slope, looking where it goes
      this.gaze(m, a, want, you, dt);
      const heart = near ? (m.heart ||= new Heart(a.npc ? id : m.look.who || id)) : null;
      if (heart) {                                                   // what they feel holds the body too: a lowered head, bent arms, a short breath
        heart.step(read(a, {}), dt, a.t || 0); const k = (a.fall || a.tilt?.y ? 0 : a.seat || a.sits ? 0.6 : 1) * (hero ? 0.7 : 1), arms = UPRIGHT.has(kind) && (kind === 'idle' || kind === 'talk' || kind === 'walk') && !a.hold && !a.load ? k : 0;
        want.lean += heart.get('lean') * k; want.nod += heart.get('nod') * k; want.cock = heart.get('cock') * k * (heart.seed < 0.5 ? -1 : 1);
        const bend = heart.get('bend') * arms, wide = heart.get('wide') * arms; want.el += bend; want.er += bend; want.ol += wide; want.or += wide;
      }
      const look = m.look, size = look.tall || 1;
      let breath = heart && heart.get('puff') > 0.05 && !a.breath?.deep ? (0.003 + 0.006 * heart.get('puff')) * Math.sin(a.t * (1.85 + 2.6 * heart.get('puff'))) : a.state === 'idle' || a.state === 'talk' ? (hero ? 0.0052 : 0.004) * Math.sin(a.t * 1.85) : 0.003 * Math.sin(a.t * 3.2);
      if (a.breath?.deep > 0.02) {                                  // out of breath: the chest works, the shoulders and the head go with it
        const { deep, at } = a.breath, puff = Math.sin(at), still = UPRIGHT.has(kind) && kind !== 'walk' ? 1 : 0.35;
        breath = breath * (1 - deep) + 0.013 * deep * puff; want.lean += deep * (0.07 * still - 0.028 * puff); want.nod += deep * (0.05 * still + 0.03 * puff); want.ol += 0.035 * deep * (1 + puff) * still; want.or += 0.035 * deep * (1 + puff) * still;
      }
      const { bones, sole } = skeleton(want, breath, look.slim || 1);
      const ground = this.world.ground(a.x, a.z);
      // up close, each foot stands on its own ground and stays where it was put (gait.js)
      const afoot = away < (mobile ? 80 : 130) && UPRIGHT.has(CARRYING[kind] || kind) && !a.seat && !a.sits && !a.y && !a.tilt?.y;
      const drop = afoot ? m.steps.settle(bones, want, { x: a.x, z: a.z, heading: a.heading, size, ground }, dt, (x, z) => this.world.ground(x, z), look.slim || 1) : (m.steps.x = undefined, 0);
      if (a.fall) a.tilt.y = grounded(bones, sole, a.tilt.pitch, a.tilt.roll) * size;                  // whatever touches lies on the ground
      const c = Math.cos(a.heading) * size, s = Math.sin(a.heading) * size;
      let root = [-c, 0, -s, 0, 0, size, 0, 0, s, 0, -c, 0, a.x, ground + (a.y || 0) - (sole + drop) * size + (near && look.sandals !== 'bare' ? SOLE * size : 0), a.z, 1];
      if (a.leap) { root[13] = a.leap.hips - 0.9 * size; root = multiply(root, joint([0, 0.9, 0], a.leap.pitch, a.leap.yaw, a.leap.roll)); }                    // in the air: the hips go their way, the body lies about them
      if (a.sits) root[13] += (ground + a.sits.h - SEAT * size - root[13]) * a.sits.f;
      if (a.seat) { root[13] = a.seat.y - SEAT * size; root = multiply(root, joint([0, SEAT, 0], -a.seat.pitch, 0, a.seat.roll)); }       // sitting: held by the seat, not the feet
      if (a.tilt) { root[13] += a.tilt.y; root = multiply(root, joint([0, 0, 0], a.tilt.pitch, 0, a.tilt.roll)); }                      // unsteady, or on the ground
      // Natural facial expression + periodic blink (0.14 s), each at their own rate
      const blinkCycle = (a.t + (m.blink ??= hero ? 0 : 9 * ownOf(id + 'n'))) % (hero ? 3.9 : 3 + 0.28 * m.blink);
      const blink = blinkCycle < 0.14 ? Math.sin(blinkCycle / 0.14 * Math.PI) : 0;
      const talk = a.state === 'talk' || a.state === 'argue' || a.state === 'cheer' ? 1 : a.state === 'sing' ? a.open ?? 1 : 0.3 * (want.chew || 0) * (0.5 + 0.5 * Math.sin(a.t * 7));
      const smile = a.state === 'wave' ? 0.8 : a.state === 'laugh' || a.state === 'cheer' ? 1 : a.smile ?? (a.state === 'talk' ? 0.5 : m.smile);
      const surprise = a.state === 'startle' ? 0.9 : a.state === 'wave' ? 0.3 : 0;
      const speed = a.state === 'run' ? 1.0 : (CARRYING[a.state] || a.state) === 'walk' ? 0.55 : 0;
      let body = near ? this.bodyFor(dress, look, mobile, 0, away) : away < 80 ? this.bodyFor(dress, look, mobile, away) : null;
      if (body) { body.used = now; (this.models ||= {})[look.body === 'woman' ? 'woman' : 'man'] = body.away || body; }
      else if (human(look) && now - (m.asked ??= now) < 30000) {         // still being cut and sewn: from very far someone alike; else nobody, rather than a figure that would change under one's eyes
        const alike = away > 45 && this.models?.[look.body === 'woman' ? 'woman' : 'man'];
        if (!alike) { if (away < 32) this.missing++; m.hidden = true; continue; }
        body = alike;
      }
      if (body) m.asked = undefined;
      if (m.hidden) { m.hidden = false; m.born = now; }                  // and then they come into view in half a second
      const m0 = body?.meta, fingers = near && m0?.hand;
      if (fingers) {                                                 // close by, the hands are where what they hold is (hands.js)
        const now_ = now / 1000, inside = ([x, y, z]) => { const v = [x - root[12], y - root[13], z - root[14]]; return [0, 4, 8].map(i => (v[0] * root[i] + v[1] * root[i + 1] + v[2] * root[i + 2]) / (root[i] ** 2 + root[i + 1] ** 2 + root[i + 2] ** 2)); };
        const c = { a, state: a.state === 'wave' ? (look.bottomKind === 'sarong' && !look.stick ? 'greet' : 'hail') : a.state, s: a.phase || 0, t: a.t || 0, want, bones, j: fingers, mouth: m0.mouth, eyes: [0, m0.eyes[0][1], m0.eyes[0][2]], k: look.slim || 1, size, floor: sole + drop, now: now_, inside, level: h => (ground + h - root[13]) / size, then: s => { const { bones: [, chest], sole: floor } = skeleton(posture(a.state, look, a.t, s, a.pace, a), 0, look.slim || 1); return { chest, floor }; } };
        const own = (m.hands ||= new Hands()); own.pose(c); a.things = own.where(c, root); a.placed = own.things !== null; m0.packed ||= packed(fingers);
      } else { m.hands = undefined; a.things = null; a.placed = false; }
      const data = new Float32Array(13 * 16);
      bones.forEach((b, i) => data.set(multiply(root, b), i * 16));
      if (a.load) {                                                 // where what they carry goes: over the head, or between the two palms
        const fit = m0?.skullFit || [[0, 1.63, 0], [0.09, 0.1, 0.1]], of = (b, [x, y, z]) => { const o = b * 16; return [0, 1, 2].map(k => data[o + k] * x + data[o + 4 + k] * y + data[o + 8 + k] * z + data[o + 12 + k]); };
        a.top = of(2, [0, fit[0][1] + fit[1][1] + 0.012, fit[0][2]]);
        const l = of(4, PALM), r = of(6, [-PALM[0], PALM[1], PALM[2]]);
        a.grip = [(l[0] + r[0]) / 2, ground, (l[2] + r[2]) / 2];
      }
      if (a.hold) { const of = (b, [x, y, z]) => { const o = b * 16; return [0, 1, 2].map(k => data[o + k] * x + data[o + 4 + k] * y + data[o + 8 + k] * z + data[o + 12 + k]); }; const lean = fingers ? m.hands.grip : NO_GRIP; a.palm = [of(6, wrist([-PALM[0], PALM[1], PALM[2]], -1, want.wr, want.hr, lean[31])), of(4, wrist(PALM, 1, want.wl, want.hl, lean[15]))]; a.palm.tip = want.tip; a.palm.ground = ground; }
      const face = m0 ? [m0.eyes[0][0] - 0.0305, m0.eyes[0][1] - EYE.y, m0.eyes[0][2] - EYE.z, m0.mouth[1] - 1.546] : null;      // where this face's eyes and mouth are, for blinks and speech
      let feel = null;
      if (heart && m0) {                                              // the muscles of the face, the blood in it, and the eyes
        const H = bones[2], eyes = [0, m0.eyes[0][1], m0.eyes[0][2]], at = to => {      // a point of the world, as the head has it: across, up, how far
          const v = [to[0] - root[12], to[1] - root[13], to[2] - root[14]], b = [0, 4, 8].map(i => (v[0] * root[i] + v[1] * root[i + 1] + v[2] * root[i + 2]) / (size * size)), w = [0, 1, 2].map(i => b[i] - H[12 + i]), l = [0, 4, 8].map(i => w[0] * H[i] + w[1] * H[i + 1] + w[2] * H[i + 2] - eyes[i / 4]), far = Math.hypot(...l) || 1;
          return l[2] < 0.12 * far ? null : [l[0] / far, l[1] / far, far * size];
        };
        const to = a.gaze || (a.npc && you && Math.hypot(you.x - a.x, you.z - a.z) < 5 ? you : null), aim = a.eyes ? at(a.eyes) : to ? at([to.x, to.eye ?? this.world.ground(to.x, to.z) + (to.y || 0) + (to.tall || 1) * (to.sits || to.seat ? 1.2 : 1.6), to.z]) : null, g = n => heart.get(n);
        if (a.npc) { const e = [0, 1, 2].map(i => H[12 + i] + H[4 + i] * eyes[1] + H[8 + i] * eyes[2]); a.npc.face = [0, 1, 2].map(i => root[12 + i] + root[i] * e[0] + root[4 + i] * e[1] + root[8 + i] * e[2]); }      // for the camera of a talk
        const [gx, gy] = heart.sight.step(aim, a.t || 0, dt, { talk: a.state === 'talk', shy: heart.of('shy'), loose: heart.of('drunk'), lids: g('lids') });
        const happy = Math.min(1, a.state === 'laugh' || a.state === 'cheer' ? 1 : g('smile')), asleep = a.state === 'rest' && !a.eyes ? 1 : 0;
        feel = { feel: [g('furrow'), g('inner'), g('raise'), asleep ? -1.7 : g('lids')], mood: [g('down'), g('press') * (1 - talk), g('sneer'), Math.max(0, happy - 0.25) * 1.3], skin: [g('flush'), g('wet'), g('sweat'), a.npc ? 0 : m.look.ink || 0], sight: [gx, gy, g('pupil'), aim && !heart.sight.aside ? Math.min(0.10, 0.032 / Math.max(0.3, heart.sight.far)) : 0], smile: happy, open: g('open') };
      }
      this.list.push({
        id: dress, person: true, hero, feel, mobile, data, ground, near, shade, light: away > (a.npc?.stranger ? (mobile ? 3 : 6.5) : mobile ? 7 : 10),
        expr: [talk, feel ? feel.smile : smile, feel ? feel.open : surprise, blink],
        toes: [want.ml || 0, want.mr || 0, look.slim || 1], wrists: [want.wl, want.wr, want.hl, want.hr], hand: fingers ? m0.packed : null, grip: fingers ? m.hands.grip : null,
        move: [speed, a.phase || 0, a.t || 0, hero || m0 ? 1 : 0],     // the human bodies: skin, eyes and lips seen close, the face that moves
        body, face, born: m.born ? Math.min(1, (now - m.born) / 450) : 1,
        build: body => body?.whole ? body : personShape(look, near, detail, mobile, body),
      });
    }
    this.sew();
    this.list.push(...others);
  }

  draw(renderer, frame) {
    const gl = renderer.gl;
    if (!renderer.programs.crew) {                                  // first time, and again after a lost context
      renderer.programs.crew = renderer.program(CREW_VS, CREW_FS);
      renderer.programs.crewShade = renderer.program(SHADE_VS, SHADE_FS);
      renderer.night.crew = [CREW_VS, CREW_FS];
      this.meshes = new Map();
      this.heroTex = buildHeroTextures(gl, renderer.tier?.name === 'mobile'); this.skinTex = skinMap(gl, renderer.tier?.name === 'mobile');
    }
    const planes = frame.planes || frustum(frame.viewProj);                                     // people behind one's back are not drawn, nor the shade at their feet
    const shown = this.list.filter(p => !p.person || planes.every(q => q[0] * p.data[12] + q[1] * (p.data[13] + 0.9) + q[2] * p.data[14] + q[3] > -2.6 * Math.hypot(q[0], q[1], q[2])));
    const meshOf = (p, body, kind) => {
      const key = p.id + kind + (p.hero && p.mobile ? 'm' : '') + (body ? '#' + body.serial : '');
      if (!this.meshes.has(key)) this.meshes.set(key, upload(gl, p.build(body)));
      const mesh = this.meshes.get(key);
      mesh.seen = this.turn = (this.turn || 0) + 1;
      return mesh;
    };
    const meshes = shown.map(p => meshOf(p, p.body, p.near ? '+' : p.body ? '~' : '-'));
    const casts = shown.map((p, i) => (p.near && p.light && p.body?.away ? meshOf(p, p.body.away, '~') : meshes[i]));      // a few steps off, the distant body's shade is the same shade
    for (const [key, mesh] of this.meshes) {                         // bodies not drawn for a while give their memory back
      if (!key.includes('#') || this.turn - mesh.seen < 2400) continue;
      gl.deleteVertexArray(mesh.vao); mesh.buffers?.forEach(b => gl.deleteBuffer(b)); this.meshes.delete(key);
    }
    const culled = gl.isEnabled(gl.CULL_FACE);
    gl.disable(gl.CULL_FACE);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.heroTex);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.skinTex);
    gl.activeTexture(gl.TEXTURE0);
    const dark = renderer.evening ? 0.22 : 0.34;
    const each = (program, closeOnly, meshes) => {
      const uTex = program.at('uHeroTex'), uExpr = program.at('uExpr'), uFeel = program.at('uFeel'), uMove = program.at('uMove'), uToes = program.at('uToes'), uWrist = program.at('uWrist'), uGrip = program.at('uGrip[0]'), uHand = program.at('uHand[0]'), uFloor = program.at('uFloor'), uFace = program.at('uFace'), uBorn = program.at('uBorn'), uPaint = program.at('uPaint[0]') || program.at('uPaint');
      if (uTex) gl.uniform1i(uTex, 5);
      if (program.at('uSkinMap')) gl.uniform1i(program.at('uSkinMap'), 7);
      shown.forEach((p, i) => {
        if (closeOnly && !p.near && !p.shade) return;                        // far shadows are not worth a draw call
        gl.uniformMatrix4fv(program.at('uBones'), false, p.data);
        if (uFloor) gl.uniform1f(uFloor, p.ground ?? -1e4);
        if (uBorn) gl.uniform1f(uBorn, p.born ?? 1);
        if (uExpr) gl.uniform4fv(uExpr, p.expr || NONE);
        if (uFeel) { const f = p.feel || PLAIN_FACE; gl.uniform4fv(uFeel, f.feel); gl.uniform4fv(program.at('uMood'), f.mood); gl.uniform4fv(program.at('uSkin'), f.skin); gl.uniform4fv(program.at('uSight'), f.sight); }
        if (uMove) gl.uniform4fv(uMove, p.move || [0, 0, 0, 0]);
        if (uToes) gl.uniform3fv(uToes, p.toes || [0, 0, 0]);
        if (uWrist) gl.uniform4fv(uWrist, p.wrists || [0, 0, 0, 0]);
        if (uHand) { gl.uniform4fv(uHand, p.hand || NO_HAND); gl.uniform4fv(uGrip, p.grip || NO_GRIP); }
        if (uFace) gl.uniform4fv(uFace, p.face || [0, 0, 0, 0]);
        if (uPaint && p.body?.paint) { gl.uniform4fv(uPaint, p.body.paint); gl.uniform4fv(program.at('uCrown'), p.body.crown); }
        if (program.ground) {
          gl.uniform1f(program.at('uDark'), dark * (p.born ?? 1) * (this.water && p.hero ? 1 - 0.85 * Math.min(1, this.water.deep / 0.5) : 1));       // water hardly takes a shade
          const x = p.data[12], z = p.data[14], g = this.world.ground, clip = v => Math.max(-0.3, Math.min(0.3, v)), sx = p.person ? clip((g(x + 0.35, z) - g(x - 0.35, z)) / 0.7) : 0, sz = p.person ? clip((g(x, z + 0.35) - g(x, z - 0.35)) / 0.7) : 0, q = lain(frame.viewProj, x, p.ground, z, sx, sz);
          gl.uniform1f(program.at('uGround'), p.ground); gl.uniform4f(program.at('uSlope'), sx, sz, x, z); gl.uniformMatrix3fv(program.at('uLies'), false, q.lies); gl.uniform3fv(program.at('uLow'), q.low); gl.uniform3fv(program.at('uHigh'), q.high);
        }
        gl.bindVertexArray(meshes[i].vao);
        const light = meshes[i].few && (closeOnly || p.light), count = light ? meshes[i].few : meshes[i].count;
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, light ? meshes[i].count * 2 : 0);
        renderer.stats.draws++; renderer.stats.tris += count / 3;
      });
    };
    if (this.water) { (this.wake?.gl === gl ? this.wake : (this.wake = new Wake(gl))).draw(frame, this.water, renderer.stats); }      // whoever is in the sea is cut by its surface (wake.js)
    if (this.hulls?.length) { if (this.wake?.gl !== gl) this.wake = new Wake(gl); for (const hull of this.hulls) this.wake.wash(frame, hull, renderer.stats); }
    const crew = renderer.use('crew', frame), soft = renderer.pane.samples > 1;      // the edges of hair fade by samples where there are some
    gl.uniform1f(crew.at('uSoft'), soft ? 1 : 0);
    if (soft) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    each(crew, false, meshes);
    if (soft) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    const shade = renderer.programs.crewShade;
    shade.ground = true;
    gl.useProgram(shade.program);
    gl.uniformMatrix4fv(shade.at('uViewProj'), false, frame.viewProj);
    gl.uniform3fv(shade.at('uSun'), renderer.scene.sun);
    gl.uniform1f(shade.at('uDark'), dark);
    const { wide, tall } = renderer.pane; gl.uniform4f(shade.at('uPane'), 2 / wide, 2 / tall, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.LESS);                                         // depth is written: a shadow never darkens itself twice
    each(shade, true, casts);
    gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    for (const k of this.kennels || []) k.draw(renderer, frame);     // the dogs, the macaques (kennel.js)
    if (culled) gl.enable(gl.CULL_FACE);
    gl.bindVertexArray(null);
  }
}
