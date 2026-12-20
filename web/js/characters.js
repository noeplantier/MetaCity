// Island Story: the people. Each one is a small articulated body (head with face and hair, torso, arms, hands,
// legs, feet) kept as 3D joints, turned to the camera and drawn as rounded limbs on the story's 2D layer,
// the far side first. No model is downloaded and nothing is added to the 3D scene.

import { COMMON, multiply } from './renderer.js';

const TAU = Math.PI * 2;

export const SKINS = { light: '#d8a077', medium: '#b9794f', deep: '#8c5836' };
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
const SLEEVE = { tee: 11, shirt: 26, kebaya: 33, bare: 0 };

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
const CLOTH = 0, SKIN = 1, HAIR = 2, POLENG = 3, BATIK = 4, LACE = 5, FLAT = 6;
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

export class Shape {
  constructor() { this.v = []; this.i = []; }

  /// Rings [x, y, z, rx, rz, bone, other bone, its weight] joined into a closed surface.
  tube(rings, sides, colour, mat, keep) {
    const list = rings[rings.length - 1][1] < rings[0][1] ? [...rings].reverse() : [...rings];
    const lid = r => [r[0], r[1], r[2], 0.0004, 0.0004, r[5], r[6], r[7]];
    list.unshift(lid(list[0])); list.push(lid(list[list.length - 1]));
    const base = this.v.length / 13;
    for (const [x, y, z, rx, rz, a, b, w] of list) {
      for (let s = 0; s < sides; s++) {
        const q = s / sides * TAU, px = x + rx * Math.cos(q), pz = z + rz * Math.sin(q);
        const other = typeof b === 'function' ? b(px) : b ?? a, weight = typeof w === 'function' ? w(px) : w || 0;
        this.v.push(px, y, pz, 0, 0, 0, ...colour, mat, a, other, weight);
      }
    }
    for (let k = 0; k < list.length - 1; k++) {
      for (let s = 0; s < sides; s++) {
        const a = base + k * sides + s, b = base + k * sides + (s + 1) % sides, c = a + sides, d = b + sides;
        if (keep && !keep((this.v[a * 13] + this.v[d * 13]) / 2, (this.v[a * 13 + 1] + this.v[d * 13 + 1]) / 2, (this.v[a * 13 + 2] + this.v[d * 13 + 2]) / 2)) continue;
        this.i.push(a, c, b, b, c, d);
      }
    }
  }

  ball([x, y, z], rx, ry, rz, bone, colour, mat, sides = 8, lats = 5, keep) {
    const rings = [];
    for (let i = 0; i <= lats; i++) {
      const f = -Math.PI / 2 + Math.PI * i / lats, c = Math.max(0.04, Math.cos(f));
      rings.push([x, y + ry * Math.sin(f), z, rx * c, rz * c, bone]);
    }
    this.tube(rings, sides, colour, mat, keep);
  }

  /// Smooth normals, then the arrays the GPU takes.
  done() {
    const v = this.v, at = i => [v[i * 13], v[i * 13 + 1], v[i * 13 + 2]];
    for (let t = 0; t < this.i.length; t += 3) {
      const [a, b, c] = [this.i[t], this.i[t + 1], this.i[t + 2]], p = at(a), q = at(b), r = at(c);
      const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], wx = r[0] - p[0], wy = r[1] - p[1], wz = r[2] - p[2];
      const n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
      for (const k of [a, b, c]) for (let j = 0; j < 3; j++) v[k * 13 + 3 + j] += n[j];
    }
    return { vertices: new Float32Array(v), indices: new Uint16Array(this.i) };
  }
}

/// Who wears what: the villager's own colours, with the outfit and the build of their trade.
const ROLES = {
  you: { role: 'hero', hair: 'short', gear: 'udeng', topKind: 'shirt', bottomKind: 'sarong', bottom: '#2c3f74', sandals: '#4a3526', accent: '#e8b04a', pattern: BATIK },
  wayan: { role: 'elder', hair: 'short', hairColor: '#bdb8b0', stoop: 0.22, stick: true, tall: 0.94, topKind: 'shirt', bottomKind: 'sarong', accent: '#d8c9a8', pattern: POLENG },
  nengah: { role: 'vendor', hair: 'bun', pattern: BATIK, tall: 0.93, topKind: 'kebaya', bottomKind: 'sarong' },
  ayu: { role: 'vendor', hair: 'bun', pattern: BATIK, tall: 0.95, topKind: 'kebaya', bottomKind: 'sarong', flower: '#f2c9d8', accent: '#e8b23c' },
  ketut: { role: 'guide', hair: 'short', pattern: BATIK, saput: true, tall: 0.99, topKind: 'shirt', bottomKind: 'sarong', gear: 'udeng' },
  putu: { role: 'youth', hair: 'curly', tall: 0.93, slim: 0.88, topKind: 'tee', bottomKind: 'shorts', gear: 'cap', sandals: '#8a7a6a' },
  gede: { role: 'fisher', hair: 'short', tall: 1.02, topKind: 'tee', bottomKind: 'shorts', gear: 'bandana', sandals: 'bare', accent: '#2f6a8a' },
  made: { role: 'shaper', hair: 'short', tall: 1.0, topKind: 'tee', bottomKind: 'shorts' },
  luh: { role: 'leader', hair: 'bun', pattern: BATIK, tall: 0.94, topKind: 'kebaya', bottomKind: 'sarong' },
};
export const dressed = (id, tone) => ({ ...tone, ...ROLES[id] });

export function personShape(look, near = true, detail = near) {
  const hero = look.role === 'hero';
  const npc = !hero;
  // hero keeps full quality; NPCs: detail (<12m) readable but capped, near/far tiny.
  const s = new Shape(), n = hero ? (near ? 16 : 7) : (detail ? 4 : 4), woman = look.body === 'woman', k = look.slim || 1;
  const skin = rgb(SKINS[look.skin] || SKINS.medium), hair = rgb(look.hairColor), top = rgb(look.top), bottom = rgb(look.bottom), accent = rgb(look.accent);
  const bare = look.topKind === 'bare', long = look.topKind === 'shirt' || look.topKind === 'kebaya';
  const body = bare ? skin : top, bodyMat = bare ? SKIN : look.topKind === 'kebaya' ? LACE : CLOTH;
  const sarong = look.bottomKind === 'sarong', cloth = look.pattern ?? CLOTH, sw = (woman ? 0.158 : 0.186) * k;
  const ring = (y, rx, rz, bone, other, w, z = 0) => [0, y, z, rx * k, rz * k, bone, other, w];
  const lat = (a) => Math.max(3, Math.round((hero ? a : (detail ? a * 0.18 : a * 0.14)) * (detail ? 1 : 0.45)));

  const stoop = look.stoop || 0; // elder: slight forward hunch
  const hY = -stoop * 0.1, hZ = stoop * 0.18; // head offset from stoop
  // trunk, neck, head
  if (!hero && !detail) {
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
  if (near) {
    const face = hero || detail;
    const dark = rgb('#1c1412'), white = rgb('#f2ece4'), iris = rgb(hero ? '#5a3a22' : '#3a2a1a');
    for (const side of [1, -1]) {
      s.ball([side * 0.03, 1.613 + hY, 0.092 + hZ], 0.015, 0.009, 0.006, 2, white, FLAT, face ? 7 : 4, face ? 3 : 2);
      s.ball([side * 0.0295, 1.613 + hY, 0.0972 + hZ], 0.0074, 0.008, 0.0038, 2, iris, FLAT, face ? 6 : 4, face ? 3 : 2);
      s.ball([side * 0.029, 1.613 + hY, 0.0992 + hZ], 0.0038, 0.0044, 0.0022, 2, dark, FLAT, face ? 5 : 3, 2);
      if (hero) s.ball([side * 0.0268, 1.616 + hY, 0.1004 + hZ], 0.0018, 0.0022, 0.0012, 2, rgb('#fff8ef'), FLAT, 4, 2); // eye catchlight
      s.ball([side * 0.031, 1.635 + hY, 0.093 + hZ], 0.022, 0.0048, 0.0065, 2, hair, HAIR, face ? 6 : 4, 3);
      if (hero) s.ball([side * 0.031, 1.628 + hY, 0.092 + hZ], 0.018, 0.0026, 0.005, 2, rgb('#6a4a2a'), SKIN, 5, 2); // eyelid fold
      s.ball([side * 0.082, 1.6 + hY, -0.002 + hZ], 0.012, 0.028, 0.017, 2, skin, SKIN, face ? 5 : 4, face ? 4 : 3);
      if (hero) s.ball([side * 0.083, 1.6 + hY, -0.002 + hZ], 0.008, 0.02, 0.011, 2, rgb('#c88f6a'), SKIN, 4, 3); // ear inner (hero only)
    }
    s.ball([0, 1.587 + hY, 0.099 + hZ], 0.0095, 0.029, 0.011, 2, skin, SKIN, hero ? 8 : 4, hero ? 6 : 3);
    if (face) s.ball([0, 1.576 + hY, 0.107 + hZ], 0.0085, 0.008, 0.008, 2, skin, SKIN, 5, 4); // nose tip
    s.ball([0, 1.569 + hY, 0.102 + hZ], 0.0165, 0.01, 0.0125, 2, skin, SKIN, face ? 7 : 4, face ? 4 : 3);
    if (hero) s.ball([0, 1.551 + hY, 0.096 + hZ], 0.013, 0.0032, 0.006, 2, rgb('#8b4e43'), SKIN, 5, 2); // upper lip
    s.ball([0, 1.545 + hY, 0.094 + hZ], 0.015, 0.0042, 0.007, 2, rgb(woman ? '#a8474c' : '#8a4a42'), FLAT, face ? 7 : 4, face ? 3 : 2);
    if (hero) s.ball([0, 1.541 + hY, 0.087 + hZ], 0.02, 0.005, 0.0065, 2, rgb(woman ? '#9a4250' : '#7a3e3a'), SKIN, 5, 2); // lower lip
  }

  // hair, in four cuts, then what is worn on the head
  if (hero || detail) s.ball([0, 1.614 + hY, -0.004 + hZ], 0.089, 0.112, 0.102, 2, hair, HAIR, n, lat(14), (x, y, z) => y > (1.662 + hY) || (z < (0.015 + hZ) && y > (1.565 + hY)) || (z < (-0.05 + hZ) && y > (1.53 + hY)));
  else s.ball([0, 1.614 + hY, -0.004 + hZ], 0.089, 0.108, 0.1, 2, hair, HAIR, 3, 2, (x, y, z) => y > (1.666 + hY) || z < (0.01 + hZ));
  if (look.hair === 'long') s.tube([[0, 1.33, -0.098, 0.07, 0.026, 1], [0, 1.47, -0.092, 0.084, 0.042, 1, 2, 0.5], [0, 1.6, -0.05, 0.09, 0.062, 2]], n, hair, HAIR);
  if (look.hair === 'bun') { s.ball([0, 1.592, -0.112], 0.05, 0.047, 0.043, 2, hair, HAIR, near ? 8 : 5, near ? 5 : 3); if (detail) s.tube([[0, 1.57, -0.116, 0.018, 0.01, 2], [0, 1.6, -0.124, 0.01, 0.008, 2]], 5, accent, CLOTH); }
  if (look.hair === 'curly') {
    const curls = (detail && hero) ? 20 : detail ? 6 : 0;
    for (let i = 0; i < curls; i++) {
      const y = 0.95 - (i + 0.5) / curls * 1.15, r = Math.sqrt(Math.max(0, 1 - y * y)), q = i * 2.4;
      const p = [Math.cos(q) * r * 0.088, 1.62 + y * 0.108, Math.sin(q) * r * 0.098 - 0.006];
      if (p[2] < 0.035 || p[1] > 1.675) s.ball(p, 0.028, 0.028, 0.028, 2, hair, HAIR, 4, 2);
    }
  }
  if (look.hair === 'short' && near && (hero || detail)) { // readable short hair strands
    const count = hero ? 9 : 3;
    for (let i = 0; i < count; i++) {
      const q = -1.0 + i * (2.0 / Math.max(1, count - 1));
      const px = Math.sin(q) * 0.078, pz = Math.cos(q) * 0.09;
      if (pz < -0.01) continue;
      s.tube([[px * 0.9, 1.69, pz * 0.85, 0.011, 0.007, 2], [px, 1.64, pz, 0.012, 0.009, 2], [px * 1.02, 1.605, pz * 0.98, 0.007, 0.005, 2]], 4, hair, HAIR);
    }
  }
  if (look.gear === 'udeng') {
    const tie = look.role === 'guide' ? rgb('#f4f0e6') : accent, mat = look.role === 'hero' ? BATIK : CLOTH;
    s.tube([[0, 1.648, -0.002, 0.094, 0.107, 2], [0, 1.69, -0.002, 0.089, 0.1, 2], [0, 1.718, -0.006, 0.062, 0.072, 2]], n, tie, mat);
    s.tube([[0, 1.662, 0.102, 0.027, 0.011, 2], [0, 1.712, 0.114, 0.013, 0.008, 2], [0, 1.742, 0.11, 0.003, 0.003, 2]], 8, tie, mat);
  } else if (look.gear === 'hat') {
    s.tube([[0, 1.665, 0, 0.235, 0.235, 2], [0, 1.7, 0, 0.14, 0.14, 2], [0, 1.768, 0, 0.006, 0.006, 2]], n, rgb('#c9a86a'), CLOTH);
  } else if (look.gear === 'helmet') {
    s.ball([0, 1.63, -0.006], 0.104, 0.106, 0.116, 2, accent, FLAT, n, 10, (x, y, z) => y > 1.648 || (z < -0.02 && y > 1.57));
  } else if (look.gear === 'bandana') {
    s.tube([[0, 1.648, -0.002, 0.093, 0.106, 2], [0, 1.678, -0.002, 0.089, 0.102, 2]], n, accent, CLOTH);
  }
  if (look.flower && near) {
    for (let i = 0; i < (detail ? 5 : 4); i++) s.ball([-0.092, 1.642 + 0.019 * Math.sin(i * 1.2566), 0.028 + 0.019 * Math.cos(i * 1.2566)], 0.007, 0.014, 0.014, 2, rgb(look.flower), FLAT, detail ? 5 : 4, 2);
    s.ball([-0.098, 1.642, 0.028], 0.006, 0.008, 0.008, 2, rgb('#f2b01e'), FLAT, 4, 2);
  }

  // arms and hands
  const limb = hero ? (detail ? 10 : near ? 7 : 5) : (detail ? 4 : 3);
  for (const [side, up, fore] of [[1, 3, 4], [-1, 5, 6]]) {
    const x = d => side * (sw + d), sleeve = long ? body : skin, sleeveMat = long ? bodyMat : SKIN, r = woman ? 1.0 : 1.18;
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
  if (sarong) {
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
  if (look.extra === 'board') { s.ball([-0.5, 0.96, -0.06], 0.035, 0.96, 0.23, 0, rgb('#f1ece2'), FLAT, 12, 14); s.ball([-0.463, 0.96, -0.06], 0.006, 0.9, 0.03, 0, accent, FLAT, 6, 10); }
  if (look.stick) s.tube([[-sw - 0.085, 0.0, 0.09, 0.011, 0.011, 0], [-sw - 0.042, 0.84, 0.012, 0.015, 0.015, 0]], 7, rgb('#6b4a2c'), CLOTH);
  return s.done();
}

/// Where the joints are asked to be. Angles in radians: a = arm forward, o = arm out, e = elbow, t = thigh forward,
/// k = knee; l and r are the two sides.
export function posture(state, look, t, ph) {
  const sin = Math.sin, role = look.role, p = { lean: look.stoop || 0, nod: 0, turn: 0, al: 0, ar: 0, ol: 0.08, or: 0.08, el: 0.18, er: 0.18, tl: 0, tr: 0, kl: 0.03, kr: 0.03, wave: 0 };
  if (state === 'walk' || state === 'run') {
    const run = state === 'run', swing = (run ? 0.78 : 0.44) * (look.bottomKind === 'sarong' ? 0.62 : 1), bend = run ? 1.35 : 0.8;
    p.tl = swing * sin(ph); p.tr = -p.tl;
    p.kl = 0.05 + bend * Math.max(0, Math.cos(ph)); p.kr = 0.05 + bend * Math.max(0, -Math.cos(ph));
    p.al = -(run ? 0.9 : 0.46) * sin(ph); p.ar = -p.al;                       // each arm against its leg
    p.el = p.er = run ? 1.45 : 0.34; p.lean += run ? 0.2 : 0.045;
  } else if (state === 'talk') {
    p.ar = 0.42 + 0.16 * sin(t * 2.7); p.er = 1.08 + 0.34 * sin(t * 3.9); p.al = 0.14; p.el = 0.5; p.nod = 0.07 * sin(t * 4.6); p.or = 0.18;
  } else if (state === 'wave') {
    p.or = 2.3; p.er = 0.2; p.wave = 0.5 * sin(t * 9); p.turn = -0.08;
  } else if (state === 'work' && role === 'elder') {
    p.lean = 0.6; p.al = 0.95; p.ar = 0.9; p.el = 0.3 + 0.28 * sin(t * 2.2); p.er = 0.45 + 0.28 * sin(t * 2.2 + 1); p.tl = 0.16; p.kl = p.kr = 0.26; p.nod = 0.1;
  } else if (state === 'work' && role === 'fisher') {                             // mending the net
    p.lean = 0.2; p.al = 0.72 + 0.14 * sin(t * 3); p.ar = 0.72 - 0.14 * sin(t * 3); p.el = 1.1; p.er = 1.1 + 0.22 * sin(t * 6); p.nod = 0.3;
  } else if (state === 'work') {                                                  // sanding, stroke after stroke
    p.lean = 0.22; p.ar = 0.8 + 0.3 * sin(t * 5.5); p.er = 0.9; p.al = 0.5; p.el = 1.15; p.nod = 0.24;
  } else {
    p.turn = 0.2 * sin(t * 0.53) + 0.1 * sin(t * 1.31); p.al = 0.035 * sin(t * 1.7); p.ar = -p.al;
    if (role === 'vendor') { p.al = 0.42; p.el = 1.05; p.ar = 0.5 + 0.24 * sin(t * 0.9); p.er = 0.92; }
    if (role === 'guide' && sin(t * 0.55) > 0.35) { p.ar = 1.15; p.er = 0.22; p.or = 0.25; }
    if (role === 'youth' && sin(t * 0.33) > -0.25) { p.al = p.ar = 0.48; p.el = p.er = 1.55; p.nod = 0.4; p.turn = 0; p.ol = p.or = 0.02; }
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
const UNIT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/// The 13 bone matrices of a posture, and how high the lower sole stands (the figure is set down by that much).
export function skeleton(p, breath = 0, k = 1) {
  const sw = 0.19 * k, hips = UNIT, chest = multiply(hips, joint([0, 1.02, 0], p.lean)), bones = [hips, chest];
  chest[13] += breath;
  bones.push(multiply(chest, joint([0, 1.46, 0], p.nod - p.lean * 0.55, p.turn)));
  for (const [side, a, o, e] of [[1, p.al, p.ol, p.el], [-1, p.ar, p.or, p.er]]) {
    const upper = multiply(chest, joint([side * sw, 1.38, 0], -a, 0, side * o));
    bones.push(upper, multiply(upper, joint([side * (sw + 0.022), 1.11, 0], -e, 0, side < 0 && o > 1.5 ? -(0.6 + p.wave) : 0)));
  }
  const feet = [];
  let sole = Infinity;
  for (const [side, t, knee] of [[1, p.tl, p.kl], [-1, p.tr, p.kr]]) {
    const thigh = multiply(hips, joint([side * 0.095 * k, 0.9, 0], -t)), shin = multiply(thigh, joint([side * 0.095 * k, 0.5, 0], knee));
    const foot = multiply(shin, joint([side * 0.095 * k, 0.08, 0], t - knee));
    bones.push(thigh, shin);
    feet.push(foot);
    sole = Math.min(sole, foot[1] * side * 0.095 * k + foot[9] * 0.04 + foot[13]);
  }
  return { bones: [...bones, ...feet], sole };
}

const SKINNED = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in vec4 aData;
uniform mat4 uViewProj, uBones[13];
mat4 bone() { return uBones[int(aData.y)] * (1.0 - aData.w) + uBones[int(aData.z)] * aData.w; }
`;
const CREW_VS = SKINNED + `
out vec3 vWorld, vNormal, vColor, vLocal;
out float vMat;
void main() {
  mat4 m = bone();
  vec4 world = m * vec4(aPos, 1.0);
  vWorld = world.xyz; vNormal = mat3(m) * aNormal; vColor = aColor; vLocal = aPos; vMat = aData.x;
  gl_Position = uViewProj * world;
}`;
const CREW_FS = COMMON + `
in vec3 vWorld, vNormal, vColor, vLocal;
in float vMat;
out vec4 outColor;
void main() {
  vec3 N = normalize(vNormal), V = normalize(uEye - vWorld), albedo = vColor;
  int m = int(vMat + 0.5);
  float around = atan(vLocal.x, vLocal.z) * 0.14;                     // metres round the waist
  if (m == 3) {                                                        // poleng: black, white, and grey where they cross
    float a = mod(floor(around / 0.048), 2.0), b = mod(floor(vLocal.y / 0.048), 2.0);
    albedo = a != b ? vec3(0.45) : a > 0.5 ? vec3(0.07) : vec3(0.93);
  } else if (m == 4) {                                                 // a batik of four petals and a seed
    vec2 c = vec2(around, vLocal.y) / 0.082, q = fract(vec2(c.x + c.y, c.x - c.y) * 0.707) - 0.5;
    float d = min(length(vec2(abs(q.x) - 0.25, q.y * 2.1)), length(vec2(q.x * 2.1, abs(q.y) - 0.25))), w = fwidth(c.x) + 0.01;
    float ink = max(1.0 - smoothstep(0.17 - w, 0.19 + w, d), 1.0 - smoothstep(0.06 - w, 0.06 + w, length(q)));
    albedo = mix(albedo, vec3(0.93, 0.80, 0.55), ink * clamp(1.4 - w * 3.0, 0.0, 1.0) * 0.85);
  } else if (m == 5) {
    albedo = mix(albedo, vec3(1.0), 0.24 * smoothstep(0.3, 0.18, length(fract(vec2(around, vLocal.y) * 36.0) - 0.5)));
  } else if (m == 2) {
    albedo *= 0.82 + 0.3 * hash21(floor(vec2(atan(vLocal.x, vLocal.z) * 46.0, vLocal.y * 24.0)));
  }
  if (m == 0 || m == 4 || m == 5) albedo *= 1.0 - 0.13 * smoothstep(0.35, 1.0, sin(around * 64.0 + sin(vLocal.y * 13.0) * 2.2)) * (vLocal.y < 1.0 ? 1.0 : 0.45);
  float ndl = dot(N, uSunDir), shade = sunShadow(vWorld, uSunDir), ao = 0.74 + 0.26 * smoothstep(-0.9, 0.5, N.y);
  vec3 ambient = mix(uBounce, mix(uHorizon, uZenith, 0.55), N.y * 0.5 + 0.5);
#ifdef NIGHT
  ambient *= mix(vec3(1.0), NIGHT_AMBIENT, uNight);
  ambient += vec3(0.035, 0.04, 0.07) * uNight;                        // so that nobody is lost in the dark
#endif
  float diffuse = m == 1 ? clamp((ndl + 0.3) / 1.3, 0.0, 1.0) : max(ndl, 0.0);
  vec3 col = lin(albedo) * (uSunColor * diffuse * shade * 1.35 + ambient * 0.95 * ao);
  if (m == 1) col += lin(albedo) * vec3(0.42, 0.07, 0.03) * smoothstep(0.5, 0.0, abs(ndl)) * (0.35 + 0.65 * shade);   // blood under the skin
  col += lin(albedo) * lamplight(vWorld, N) * 1.8 * uNight;
  col += pow(1.0 - max(dot(N, V), 0.0), 3.0) * mix(uZenith, uSunColor, 0.3) * (0.11 + 0.12 * uNight);                 // rim
  outColor = vec4(finish(col, vWorld), 1.0);
}`;
const SHADE_VS = SKINNED + `
uniform vec3 uSun;
uniform float uGround;
void main() {
  vec4 world = bone() * vec4(aPos, 1.0);
  vec3 sun = normalize(vec3(uSun.x, max(uSun.y, 0.45), uSun.z));
  world.xyz -= sun * ((world.y - uGround) / sun.y);                   // thrown flat on the ground, away from the sun
  world.y = uGround + 0.045;
  gl_Position = uViewProj * world;
}`;
const SHADE_FS = `#version 300 es
precision highp float;
uniform float uDark;
out vec4 outColor;
void main() {
  gl_FragDepth = floor(gl_FragCoord.z * 8192.0) / 8192.0;            // the same for every triangle of the flat shadow
  outColor = vec4(0.02, 0.03, 0.08, uDark);
}`;

function upload(gl, { vertices, indices }) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  [[3, 0], [3, 12], [3, 24], [4, 36]].forEach(([size, offset], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 52, offset); });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { vao, count: indices.length };
}

/// The hero and the neighbours: posed here each frame, drawn by the renderer among the other solid things.
export class Crew {
  constructor(world, playerTone) { this.world = world; this.playerTone = playerTone; this.moods = new Map(); this.list = []; }

  /// `others` are bodies already posed by someone else (the animals).
  frame(now, actors, eye, others = []) {
    this.list = [];
    for (const a of actors) {
      const id = a.npc?.id || 'you', away = Math.hypot(eye[0] - a.x, eye[2] - a.z);
      a.drawn = true;
      if (away > 150) continue;
      let m = this.moods.get(id);
      if (!m) this.moods.set(id, m = { look: dressed(id, a.npc ? a.npc.tone : this.playerTone), state: a.state, since: -1e9, from: null, shown: null });
      if (m.state !== a.state) { m.state = a.state; m.since = now; m.from = m.shown; }
      const want = posture(a.state, m.look, a.t, a.phase), mix = Math.min(1, (now - m.since) / 260);
      if (m.from && mix < 1) for (const key in want) want[key] = m.from[key] + (want[key] - m.from[key]) * mix * mix * (3 - 2 * mix);
      m.shown = want;
      const look = m.look, size = look.tall || 1, breath = a.state === 'idle' || a.state === 'talk' ? 0.004 * Math.sin(a.t * 1.9) : 0;
      const { bones, sole } = skeleton(want, breath, look.slim || 1), ground = this.world.ground(a.x, a.z);
      const c = Math.cos(a.heading) * size, s = Math.sin(a.heading) * size;
      const root = [-c, 0, -s, 0, 0, size, 0, 0, s, 0, -c, 0, a.x, ground - sole * size, a.z, 1];
      const data = new Float32Array(13 * 16);
      bones.forEach((b, i) => data.set(multiply(root, b), i * 16));
      const hero = id === 'you';
      const detail = hero ? away < 30 : away < 12;        // detailed face only close up for NPCs
      const near = hero ? away < 30 : detail;               // NPCs: <12m detailed, >=12m cheap
      this.list.push({ id, data, ground, near, build: () => personShape(look, near, detail) });
    }
    this.list.push(...others);
  }

  draw(renderer, frame) {
    const gl = renderer.gl;
    if (!renderer.programs.crew) {                                  // first time, and again after a lost context
      renderer.programs.crew = renderer.program(CREW_VS, CREW_FS);
      renderer.programs.crewShade = renderer.program(SHADE_VS, SHADE_FS);
      renderer.night.crew = [CREW_VS, CREW_FS];
      this.meshes = new Map();
    }
    const meshes = this.list.map(p => {
      const key = p.id + (p.near ? '+' : '-');
      if (!this.meshes.has(key)) this.meshes.set(key, upload(gl, p.build()));
      return this.meshes.get(key);
    });
    const culled = gl.isEnabled(gl.CULL_FACE);
    gl.disable(gl.CULL_FACE);
    const each = (program, closeOnly) => this.list.forEach((p, i) => {
      if (closeOnly && !p.near) return;                        // far shadows are not worth a draw call
      gl.uniformMatrix4fv(program.at('uBones'), false, p.data);
      if (program.ground) gl.uniform1f(program.at('uGround'), p.ground);
      gl.bindVertexArray(meshes[i].vao);
      gl.drawElements(gl.TRIANGLES, meshes[i].count, gl.UNSIGNED_SHORT, 0);
      renderer.stats.draws++; renderer.stats.tris += meshes[i].count / 3;
    });
    each(renderer.use('crew', frame));
    const shade = renderer.programs.crewShade;
    shade.ground = true;
    gl.useProgram(shade.program);
    gl.uniformMatrix4fv(shade.at('uViewProj'), false, frame.viewProj);
    gl.uniform3fv(shade.at('uSun'), renderer.scene.sun);
    gl.uniform1f(shade.at('uDark'), renderer.evening ? 0.22 : 0.34);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const depthTest = gl.getParameter(gl.DEPTH_FUNC);
    gl.depthFunc(gl.LESS);                                         // depth is written: a shadow never darkens itself twice
    each(shade, true);
    gl.depthFunc(depthTest); gl.disable(gl.BLEND);
    if (culled) gl.enable(gl.CULL_FACE);
    gl.bindVertexArray(null);
  }
}
