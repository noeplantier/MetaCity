// Island Story: the people. Each one is a small articulated body (head with face and hair, torso, arms, hands,
// legs, feet) kept as 3D joints, turned to the camera and drawn as rounded limbs on the story's 2D layer,
// the far side first. No model is downloaded and nothing is added to the 3D scene.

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
