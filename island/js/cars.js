// The cars of the island, for the story: six types drawn from scratch after what one meets on the roads of Bali, a compact
// seven-seater, a big family wagon, a small town car, a snub-nosed van, its pick-up and a boxy little four-wheel drive.
// No maker's name, badge or design.
//
// A body is its outline seen from the side, how wide it is at each point and how its edges are rounded; the lamps, the
// windows, the doors and the wheel arches are then cut into it along lines of their own.

import { Form, KIND, M, outline, curve, span, clamp, mix, smooth } from './ridekit.js';
import { plate } from './scooters.js';

const TAU = Math.PI * 2, C = -0.2;                      // C: past the middle, for outlines drawn on one half and seen on both

/// side: [x, y, fold?] from the front bumper's foot over the roof to the back's. edge: how round the corner is there, [from x, radius, depth, bulge].
export const CARS = {
  mpv: {
    half: 0.835, belt: x => 1.0 - 0.02 * x, sill: 0.25, lean: 0.24, front: [1.3, 0.31], rear: [-1.36, 0.31], r: 0.31, arch: 0.365, taper: [0.06, 0.05], rails: true,
    side: [[2.02, 0.25], [2.085, 0.36], [2.105, 0.52], [2.075, 0.69], [2.01, 0.79], [1.88, 0.865], [1.55, 0.955], [1.2, 1.035, 1], [0.9, 1.25], [0.62, 1.445], [0.4, 1.58], [0.1, 1.655], [-0.5, 1.695], [-1.2, 1.685], [-1.78, 1.63, 1], [-1.93, 1.36], [-2.0, 1.1], [-2.055, 0.92], [-2.085, 0.72], [-2.08, 0.5], [-2.02, 0.27]],
    screen: [[C, 1.075], [C, 1.545], [0.6, 1.535], [0.71, 1.085]], back: [[C, 1.13], [C, 1.55], [0.58, 1.54], [0.66, 1.14]],
    band: [[1.06, 1.02], [0.4, 1.5], [0.0, 1.565], [-0.6, 1.59], [-1.3, 1.575], [-1.7, 1.52], [-1.86, 1.12], [-1.8, 1.06]],
    panes: [[[0.88, 1.055], [0.35, 1.475], [0.02, 1.525], [0.0, 1.05]], [[-0.09, 1.052], [-0.075, 1.53], [-0.6, 1.55], [-0.93, 1.545], [-0.98, 1.07]], [[-1.07, 1.072], [-1.03, 1.54], [-1.32, 1.53], [-1.6, 1.49], [-1.74, 1.13], [-1.7, 1.09]]],
    doors: [[[1.03, 1.0], [1.03, 0.62], [0.9, 0.33], [-0.05, 0.33], [-0.05, 1.56], [0.3, 1.52]], [[-0.05, 0.33], [-0.83, 0.33], [-0.98, 0.56], [-1.03, 0.75], [-1.03, 1.55], [-0.05, 1.56]]], handles: [[0.1, 0.9], [-0.9, 0.92]],
    lamps: [[0.47, 0.705], [0.46, 0.785], [0.62, 0.82], [0.8, 0.865], [0.9, 0.84], [0.76, 0.735]], lampx: 1.62, grille: [[C, 0.69], [C, 0.785], [0.42, 0.79], [0.42, 0.7]], intake: [[C, 0.31], [C, 0.6], [0.5, 0.6], [0.66, 0.42], [0.58, 0.31]], fog: [0.72, 0.5],
    tails: [[0.52, 0.93], [0.52, 1.0], [0.66, 1.03], [0.7, 1.22], [0.9, 1.2], [0.9, 0.92]], tailx: -1.86, gate: [[C, 0.6], [C, 1.62], [0.62, 1.6], [0.69, 1.06], [0.66, 0.62]], plates: [0.46, 0.8],
  },
  wagon: {
    half: 0.9, belt: x => 1.06 - 0.015 * x, sill: 0.27, lean: 0.24, front: [1.4, 0.345], rear: [-1.35, 0.345], r: 0.345, arch: 0.41, taper: [0.07, 0.05], rails: true, clad: 0.02,
    side: [[2.26, 0.27], [2.33, 0.4], [2.35, 0.62], [2.33, 0.82], [2.26, 0.93], [2.1, 1.0], [1.7, 1.07], [1.28, 1.13, 1], [0.98, 1.34], [0.68, 1.55], [0.46, 1.68], [0.12, 1.755], [-0.6, 1.79], [-1.4, 1.775], [-2.03, 1.71, 1], [-2.18, 1.42], [-2.24, 1.16], [-2.29, 0.98], [-2.33, 0.76], [-2.33, 0.55], [-2.26, 0.3]],
    screen: [[C, 1.17], [C, 1.64], [0.65, 1.63], [0.77, 1.18]], back: [[C, 1.2], [C, 1.63], [0.62, 1.62], [0.71, 1.21]],
    band: [[1.13, 1.1], [0.46, 1.59], [0.0, 1.665], [-0.7, 1.685], [-1.5, 1.665], [-1.94, 1.6], [-2.1, 1.2], [-2.03, 1.13]],
    panes: [[[0.96, 1.135], [0.42, 1.57], [0.06, 1.625], [0.03, 1.13]], [[-0.07, 1.13], [-0.05, 1.63], [-0.7, 1.645], [-0.98, 1.64], [-1.03, 1.14]], [[-1.13, 1.142], [-1.09, 1.635], [-1.5, 1.62], [-1.85, 1.57], [-1.99, 1.21], [-1.95, 1.155]]],
    doors: [[[1.1, 1.08], [1.1, 0.7], [0.95, 0.36], [-0.02, 0.36], [-0.02, 1.65], [0.36, 1.6]], [[-0.02, 0.36], [-0.82, 0.36], [-0.98, 0.6], [-1.08, 0.82], [-1.08, 1.65], [-0.02, 1.65]]], handles: [[0.14, 0.97], [-0.94, 0.985]],
    lamps: [[0.54, 0.83], [0.54, 0.9], [0.72, 0.95], [0.97, 0.985], [0.97, 0.93], [0.8, 0.86]], lampx: 1.8, grille: [[C, 0.6], [C, 0.91], [0.49, 0.9], [0.46, 0.7], [0.36, 0.6]], intake: [[C, 0.33], [C, 0.52], [0.42, 0.52], [0.5, 0.42], [0.46, 0.33]], fog: [0.74, 0.55],
    tails: [[0.36, 1.03], [0.36, 1.08], [0.68, 1.1], [0.75, 1.36], [0.97, 1.34], [0.97, 1.02]], tailx: -2.06, gate: [[C, 0.66], [C, 1.7], [0.68, 1.68], [0.75, 1.12], [0.72, 0.68]], plates: [0.52, 0.88],
  },
  hatch: {
    half: 0.81, belt: x => 0.96 - 0.045 * x, sill: 0.23, lean: 0.28, front: [1.2, 0.29], rear: [-1.2, 0.29], r: 0.29, arch: 0.345, taper: [0.07, 0.06],
    side: [[1.72, 0.23], [1.78, 0.34], [1.795, 0.5], [1.77, 0.66], [1.7, 0.75], [1.55, 0.83], [1.28, 0.91], [0.98, 0.985, 1], [0.7, 1.18], [0.42, 1.345], [0.2, 1.43], [-0.15, 1.48], [-0.75, 1.475], [-1.3, 1.42, 1], [-1.55, 1.18], [-1.7, 0.98], [-1.76, 0.8], [-1.785, 0.62], [-1.78, 0.44], [-1.72, 0.25]],
    screen: [[C, 1.02], [C, 1.385], [0.56, 1.375], [0.67, 1.03]], back: [[C, 1.02], [C, 1.35], [0.52, 1.345], [0.62, 1.03]],
    band: [[0.84, 0.965], [0.22, 1.345], [-0.15, 1.385], [-0.7, 1.38], [-1.12, 1.33], [-1.36, 1.13], [-1.3, 1.06]],
    panes: [[[0.67, 0.99], [0.18, 1.31], [-0.06, 1.345], [-0.08, 1.02]], [[-0.17, 1.025], [-0.15, 1.35], [-0.65, 1.345], [-1.02, 1.3], [-1.18, 1.12], [-1.12, 1.075]]],
    doors: [[[0.83, 0.94], [0.83, 0.6], [0.72, 0.31], [-0.13, 0.31], [-0.13, 1.37], [0.12, 1.35]], [[-0.13, 0.31], [-0.7, 0.31], [-0.86, 0.5], [-0.95, 0.72], [-1.08, 1.1], [-0.95, 1.33], [-0.13, 1.37]]], handles: [[0.0, 0.86], [-0.9, 0.91]],
    lamps: [[0.42, 0.665], [0.44, 0.74], [0.62, 0.8], [0.84, 0.845], [0.86, 0.78], [0.7, 0.69]], lampx: 1.3, grille: [[C, 0.665], [C, 0.735], [0.37, 0.74], [0.37, 0.675]], intake: [[C, 0.29], [C, 0.56], [0.46, 0.56], [0.6, 0.38], [0.54, 0.29]], fog: [0.66, 0.44],
    tails: [[0.5, 0.82], [0.5, 0.9], [0.62, 0.99], [0.86, 1.02], [0.86, 0.8]], tailx: -1.45, gate: [[C, 0.52], [C, 1.41], [0.56, 1.4], [0.66, 0.98], [0.62, 0.54]], plates: [0.43, 0.7],
  },
  van: {
    half: 0.835, belt: x => 1.12 + 0.005 * x, sill: 0.27, lean: 0.15, front: [1.32, 0.3], rear: [-1.28, 0.3], r: 0.3, arch: 0.36, taper: [0.05, 0.02], tall: true,
    side: [[2.0, 0.27], [2.05, 0.4], [2.06, 0.62], [2.035, 0.82], [1.97, 0.96], [1.86, 1.06], [1.7, 1.15, 1], [1.46, 1.45], [1.24, 1.7], [1.04, 1.83], [0.7, 1.885], [-0.4, 1.91], [-1.6, 1.895], [-1.98, 1.85, 1], [-2.05, 1.5], [-2.08, 1.15], [-2.095, 0.8], [-2.09, 0.5], [-2.05, 0.3]],
    screen: [[C, 1.2], [C, 1.76], [0.63, 1.745], [0.71, 1.21]], back: [[C, 1.18], [C, 1.72], [0.6, 1.715], [0.63, 1.19]],
    band: null,
    panes: [[[1.46, 1.16], [1.08, 1.64], [0.94, 1.695], [0.66, 1.7], [0.64, 1.16]], [[0.5, 1.16], [0.52, 1.7], [-0.34, 1.7], [-0.34, 1.16]], [[-0.5, 1.16], [-0.5, 1.7], [-1.72, 1.69], [-1.76, 1.17]]],
    doors: [[[1.62, 1.12], [1.62, 0.86], [0.98, 0.76], [0.88, 0.36], [0.58, 0.36], [0.58, 1.75], [0.94, 1.76]], [[0.58, 0.36], [-0.42, 0.36], [-0.42, 1.76], [0.58, 1.75]]], handles: [[0.72, 1.02], [-0.3, 1.02]], slide: 0.98,
    lamps: [[0.42, 0.74], [0.42, 0.88], [0.6, 0.93], [0.86, 0.94], [0.86, 0.78], [0.72, 0.74]], lampx: 1.72, grille: [[C, 0.79], [C, 0.86], [0.37, 0.865], [0.37, 0.795]], intake: [[C, 0.34], [C, 0.55], [0.46, 0.55], [0.54, 0.44], [0.5, 0.34]], fog: [0.68, 0.45],
    tails: [[0.67, 0.72], [0.67, 1.12], [0.9, 1.12], [0.9, 0.72]], tailx: -1.99, gate: [[C, 0.52], [C, 1.8], [0.66, 1.79], [0.68, 1.1], [0.66, 0.54]], plates: [0.45, 0.86],
  },
  pickup: {
    half: 0.825, belt: x => 1.12, sill: 0.33, lean: 0.15, front: [1.32, 0.3], rear: [-1.28, 0.3], r: 0.3, arch: 0.36, taper: [0.05, 0], tall: true, bed: [0.56, -2.02],
    side: [[2.0, 0.27], [2.05, 0.4], [2.06, 0.62], [2.035, 0.82], [1.97, 0.96], [1.86, 1.06], [1.7, 1.15, 1], [1.46, 1.44], [1.26, 1.66], [1.08, 1.77], [0.92, 1.8], [0.74, 1.79], [0.66, 1.72, 1], [0.63, 1.4], [0.62, 1.0], [0.62, 0.6], [0.64, 0.33]],
    screen: [[C, 1.2], [C, 1.7], [0.63, 1.685], [0.71, 1.21]], back: [[C, 1.25], [C, 1.6], [0.5, 1.6], [0.5, 1.25]],
    band: null, panes: [[[1.46, 1.16], [1.1, 1.6], [0.98, 1.645], [0.8, 1.645], [0.78, 1.16]]],
    doors: [[[1.62, 1.12], [1.62, 0.86], [0.98, 0.76], [0.9, 0.38], [0.72, 0.38], [0.72, 1.69], [0.96, 1.7]]], handles: [[0.84, 1.02]],
    lamps: [[0.42, 0.74], [0.42, 0.88], [0.6, 0.93], [0.86, 0.94], [0.86, 0.78], [0.72, 0.74]], lampx: 1.72, grille: [[C, 0.76], [C, 0.87], [0.37, 0.875], [0.37, 0.765]], intake: [[C, 0.34], [C, 0.52], [0.46, 0.52], [0.52, 0.43], [0.48, 0.34]], fog: null,
    tails: null, tailx: 0, gate: null, plates: [0.44, 0.56],
  },
  jeep: {
    half: 0.735, belt: x => 1.12, sill: 0.42, lean: 0.07, front: [1.12, 0.345], rear: [-1.12, 0.345], r: 0.345, arch: 0.43, taper: [0.03, 0.01], boxy: true, spare: true,
    side: [[1.62, 0.5], [1.65, 0.6], [1.655, 0.75], [1.65, 0.93], [1.61, 1.01], [1.5, 1.045], [1.1, 1.075], [0.72, 1.1, 1], [0.6, 1.4], [0.5, 1.63], [0.4, 1.7], [0.1, 1.725], [-0.6, 1.735], [-1.35, 1.72], [-1.52, 1.68, 1], [-1.57, 1.4], [-1.59, 1.1], [-1.6, 0.8], [-1.6, 0.6], [-1.58, 0.48]],
    screen: [[C, 1.16], [C, 1.6], [0.59, 1.59], [0.63, 1.17]], back: [[C, 1.18], [C, 1.56], [0.54, 1.56], [0.56, 1.19]],
    band: null, panes: [[[0.52, 1.15], [0.41, 1.58], [-0.26, 1.59], [-0.26, 1.15]], [[-0.42, 1.15], [-0.42, 1.59], [-1.35, 1.58], [-1.38, 1.16]]],
    doors: [[[0.62, 1.1], [0.62, 0.5], [-0.34, 0.5], [-0.34, 1.65], [0.42, 1.64]]], handles: [[-0.2, 1.03]],
    lamps: null, round: [0.5, 0.86, 0.095], lampx: 1.4, grille: [[C, 0.75], [C, 0.97], [0.62, 0.97], [0.62, 0.75]], intake: null, fog: null,
    tails: [[0.56, 0.62], [0.56, 0.78], [0.67, 0.78], [0.67, 0.62]], tailx: -1.5, gate: [[C, 0.56], [C, 1.66], [0.6, 1.66], [0.62, 1.12], [0.62, 0.58]], plates: [0.56, 0.7],
  },
};

/// The van with a raised roof and no windows at the back, white, with its red line, a green cross and its name (livery()).
const LIFT = (x, y) => (y > 1.42 ? y + 0.2 * smooth(1.3, 0.35, x) : y);
CARS.ambulance = { ...CARS.van, side: CARS.van.side.map(([x, y, ...f]) => [x, LIFT(x, y), ...f]), panes: CARS.van.panes.slice(0, 2), back: [[C, 1.24], [C, 1.76], [0.56, 1.755], [0.6, 1.25]], white: true };

export const carRig = s => ({ hubs: [...s.front, ...s.rear], stem: [s.front[0], s.half - 0.12, 0, 1] });
/// The cabin as the glass shows it: half width, sill of the windows, roof, and the front seats; back wall, windscreen, rows of seats, how far apart.
export const cabin = s => { const roof = Math.max(...s.side.map(p => p[1])), cowl = s.side.find(p => p[2])[0], seat = s.panes[0][s.panes[0].length - 1][0] + 0.12; return [s.half - 0.04, s.belt(0), roof, seat, s.bed ? 0.66 : s.tailx + 0.05, cowl, s.bed ? 1 : s.panes.length, 0.92]; };
export const carHalf = s => [(s.side[2][0] - (s.bed ? s.bed[1] : Math.min(...s.side.map(p => p[0])))) / 2, s.half];

/// The body as something one can ask questions of: its outline by arc length, and how wide it is at (x, y).
function shell(s) {
  const folds = [0, ...s.side.flatMap((p, i) => (p[2] && i ? [i] : [])), s.side.length - 1], line = [];
  const parts = folds.slice(0, -1).map((a, i) => curve(s.side.slice(a, folds[i + 1] + 1).map(p => [p[0], p[1]])));
  const at = t => { const u = clamp(t, 0, 0.99999) * parts.length, k = Math.floor(u); return parts[k](t >= 1 ? 1 : u - k); };
  for (let i = 0; i <= 160; i++) line.push(at(i / 160));
  // how the corner between the side and the outline is rounded: [radius, depth, bulge of the panel across the car]
  const cowl = s.side.findIndex(p => p[2]), roof = s.side.findIndex((p, i) => p[2] && i > cowl), [cx, cy] = s.side[cowl], ry = s.side[roof][1], box = s.boxy ? 0.45 : 1;
  const style = ([x, y]) => {
    if (x > cx - 0.02 && y < cy - 0.0) { const nose = smooth(cx + 0.35, s.side[2][0] - 0.02, x) * smooth(cy + 0.02, cy - 0.16, y); return [mix(0.11, 0.34, nose) * box, mix(0.085, s.tall ? 0.17 : 0.25, nose) * box, mix(0.035, s.tall ? 0.06 : 0.09, nose) * box]; }
    if (x > 0 || y > ry - 0.02) { const glass = smooth(cy, cy + 0.1, y) * smooth(ry + 0.02, ry - 0.12, y); return [mix(0.13, 0.05, glass) * (s.boxy ? 0.6 : 1), mix(0.085, 0.035, glass) * (s.boxy ? 0.6 : 1), mix(0.035, 0.075, glass) * box]; }
    const low = smooth(cy + 0.05, cy - 0.25, y); return [mix(0.06, 0.15, low) * box, mix(0.045, 0.1, low) * box, 0.045 * box];
  };
  const mid = line.length, foot = [line[0], line[mid - 1]];
  const sorted = line.map(p => [...p, ...style(p)]);
  /// Distance inwards from the outline, and the rounding there.
  const near = (x, y) => {
    let d = Infinity, k = 0, f = 0;
    for (let i = 0; i + 1 < mid; i++) {
      const [ax, ay] = line[i], ex = line[i + 1][0] - ax, ey = line[i + 1][1] - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)), q = (x - ax - ex * t) ** 2 + (y - ay - ey * t) ** 2;
      if (q < d) { d = q; k = i; f = t; }
    }
    const a = sorted[k], b = sorted[k + 1];
    return [Math.sqrt(d), mix(a[2], b[2], f), mix(a[3], b[3], f), mix(a[4], b[4], f)];
  };
  const [fx] = s.front, [bx] = s.rear, nose = s.side[2][0], tail = Math.min(...s.side.map(p => p[0]));
  const flat = (x, y) => {                                            // the side before its edges are rounded
    const b = s.belt(x), up = Math.max(0, y - b), low = clamp((b - 0.12 - y) / (b - 0.12 - s.sill));
    let w = s.half - s.lean * (Math.sqrt(up * up + 0.0016) - 0.04) - 0.05 * low * low * (s.boxy ? 0.3 : 1);
    if (!s.boxy) w += 0.01 * (1 - smooth(0, 0.08, Math.abs(y - b + 0.14))) * smooth(nose - 0.35, fx - 0.25, x) - 0.016 * Math.exp(-(((y - b + 0.33) / 0.09) ** 2)) * smooth(fx - 0.2, fx - 0.5, x) * smooth(bx + 0.2, bx + 0.5, x);
    w -= s.taper[0] * smooth(fx - 0.4, nose, x) ** 1.5 + s.taper[1] * smooth(bx + 0.4, tail, x) ** 1.5;
    for (const [hx, hy] of [s.front, s.rear]) w += (s.boxy ? 0 : 0.014) * Math.exp(-(((Math.hypot(x - hx, y - hy) - s.arch) / 0.06) ** 2)) * (y > hy - 0.1 ? 1 : 0.3);
    return w;
  };
  const wide = (x, y) => { const [d, R, depth] = near(x, y), f = clamp(1 - d / R); return flat(x, y) - depth * (1 - Math.sqrt(Math.max(0, 1 - f * f))); };
  // the lowest and highest point of the outline above x
  const reach = x => {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i + 1 < mid; i++) { const [ax, ay] = line[i], [ex, ey] = line[i + 1]; if ((ax - x) * (ex - x) <= 0) { const y = Math.abs(ex - ax) < 1e-9 ? ay : ay + (ey - ay) * (x - ax) / (ex - ax); lo = Math.min(lo, y, Math.abs(ex - ax) < 1e-9 ? ey : y); hi = Math.max(hi, y); } }
    const floor = x < foot[0][0] && x > foot[1][0] ? mix(foot[1][1], foot[0][1], (x - foot[1][0]) / (foot[0][0] - foot[1][0])) : lo;
    return [Math.min(lo, floor), hi];
  };
  return { at, near, flat, wide, reach, line, nose, tail: Math.min(...line.map(p => p[0])), front: Math.max(...line.map(p => p[0])), style };
}

function body(o, s) {
  const b = shell(s), full = o.q === 0, all = o.mark;
  // the side, as columns of points between the lowest and the highest of the outline
  const mid = (b.front + b.tail) / 2, long = (b.front - b.tail) / 2 - 0.0005, nu = [72, 34, 14][o.q];
  // rows close together where the edge turns over, one along the fold under the windows; [share of the height, how much of it]
  const rows = [[0, 0.025, 0.07, 0.15, 0.28, 0.42, 0.56, 0.7, 0.8, 0.88, 0.94, 1], [0, 0.07, 0.25, 0.6, 0.88, 1], [0, 0.3, 1]][o.q], tops = [[0.05, 0.12, 0.2, 0.32, 0.5, 0.68, 0.82, 0.91, 0.96, 0.985, 1], [0.15, 0.5, 0.82, 0.95, 1], [0.8, 1]][o.q], levels = [...rows, ...tops.map(v => 1 + v)];
  const side = (u, v) => {
    const x = mid + long * (0.72 * u + 0.28 * Math.sin(u * Math.PI / 2)), [lo, hi] = b.reach(x), fold = Math.min(s.belt(x) - 0.14, mix(lo, hi, 0.6)), y = v <= 1 ? mix(lo, fold, v) : mix(fold, hi, v - 1);
    const e = 0.004, [d] = b.near(x, y), z = b.wide(x, y);
    if (d < 0.0015) { const [nx, ny] = outward(b, x, y); return [x, y, z, nx * 0.96, ny * 0.96, 0.28]; }
    const zx = (b.wide(x + e, y) - b.wide(x - e, y)) / (2 * e), zy = (b.wide(x, y + e) - b.wide(x, y - e)) / (2 * e), l = Math.hypot(zx, zy, 1);
    return [x, y, z, -zx / l, -zy / l, 1 / l];
  };
  o.grid(side, span(-1, 1, nu), levels, M.paint);
  // the strip over nose, bonnet, windscreen, roof and tail, bulging a little across the car
  const across = (t, f) => { const [x, y] = b.at(t), [, , depth, bulge] = b.near(x, y), [nx, ny] = outward(b, x, y), w = b.flat(x, y) - depth, k = bulge * (1 - f * f); return [x + nx * k, y + ny * k, f * w]; };
  o.grid(across, span(0, 1, [84, 40, 18][o.q]), span(0, 1, [10, 4, 2][o.q]), M.paint, { from: [mid, 0.8, 0] });
  if (o.q < 2) {                                                       // a hem behind the edge, so that no light shows between the two
    const hem = (t, v) => { const [x, y] = b.at(t), [nx, ny] = outward(b, x, y), px = x - nx * 0.05 * v, py = y - ny * 0.05 * v; return [px, py, b.wide(px, py) - 0.004 - 0.01 * v]; };
    o.grid(hem, span(0, 1, [84, 40][o.q]), [0, 0.3, 1], M.paint, { from: [mid, 0.8, 0] });
  }

  const on = (x0, dir, f, more = 0) => (x, y, z) => ((x - x0) * dir < 0 ? 1 : f(z, y) + more);
  if (o.q < 2) {
    for (const [hx, hy] of [s.front, s.rear]) o.cut(all, (x, y) => Math.hypot(x - hx, y - hy) - s.arch, null);
    if (s.clad || s.boxy) for (const [hx, hy] of [s.front, s.rear]) o.cut(all, (x, y, z) => (z < 0.5 ? 1 : Math.hypot(x - hx, y - hy) - s.arch - 0.045), M.black);
  }
  o.cut(all, (x, y) => y - s.sill - (s.boxy ? 0.06 : 0.05), M.black);
  // glass: a dark frame first, the panes in it
  const frame = (list, r, where) => { const f = outline(list, r); return where(f); }, flank = f => (x, y, z) => (z < 0.4 ? 1 : f(x, y));
  if (s.band) o.cut(all, frame(s.band, 0.02, flank), M.gloss);
  for (const p of s.panes) { if (!s.band && o.q < 2) o.cut(all, frame(p, 0.034, flank), M.dark); o.cut(all, frame(p, 0.016, flank), M.glass); }
  const ahead = f => on(0.35, 1, f), behind = f => on(s.bed ? 0.7 : -0.4, -1, f);
  for (const [list, where] of [[s.screen, ahead], [s.back, behind]]) { if (o.q < 2) o.cut(all, frame(list, 0.045, where), M.dark); o.cut(all, frame(list, 0.012, where), M.glass); }
  // the face
  const face = f => on(s.lampx, 1, f);
  const slats = (from, where, g, list, gap, half, m) => {               // bars across an opening, each cut along both its edges
    const mark = o.split(from, where((z, y) => g(z, y) + 0.008)), ys = list.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), n = Math.max(1, Math.round((y1 - y0) / gap));
    for (let k = 0; k < n; k++) { const at = mix(y0, y1, (k + 0.5) / n); o.seam(mark, (x, y) => y - at, half, m); }
  };
  if (s.intake) { const g = outline(s.intake, 0.02), mark = o.cut(all, face(g), M.dark); if (full) slats(mark, face, g, s.intake, 0.05, 0.007, M.grey); }
  if (s.grille) {
    const g = outline(s.grille, 0.012), mark = o.cut(all, face(g), M.gloss);
    if (full) slats(mark, face, g, s.grille, 0.055, 0.0065, M.chrome);
  }
  const eye = (f, r) => {
    o.cut(all, face((z, y) => f(z, y) - 0.008), M.gloss);
    const lens = o.cut(all, face(f), o.q < 2 ? M.lens : M.lamp);
    if (o.q === 2) return;
    o.refine(lens, face(f), full ? 0.014 : 0.04);
    if (r) { o.cut(lens, face((z, y) => f(z, y) + r * 0.22), M.chrome); o.cut(lens, face((z, y) => f(z, y) + r * 0.45), M.lamp); return; }
    const c = s.lamps.reduce((a, p) => [a[0] + p[0] / s.lamps.length, a[1] + p[1] / s.lamps.length], [0, 0]);
    o.cut(lens, face((z, y) => Math.max(f(z, y) + 0.008, -f(z, y) - 0.019, c[1] - 0.004 + (z - c[0]) * 0.25 - y)), M.lamp);       // the line lit by day
    for (const k of [-0.1, 0.01]) { const spot = (z, y) => Math.hypot(z - c[0] - k, (y - c[1] + 0.006 - k * 0.22) * 1.15); o.cut(lens, face((z, y) => Math.max(f(z, y) + 0.01, spot(z, y) - 0.032)), M.chrome); o.cut(lens, face((z, y) => Math.max(f(z, y) + 0.012, spot(z, y) - 0.023)), M.lamp); }
    o.cut(lens, face((z, y) => Math.max(f(z, y) + 0.01, c[0] + 0.115 - z)), M.amber);
  };
  if (s.lamps) eye(outline(s.lamps, 0.006)); else { const [z0, y0, r] = s.round; eye((z, y) => Math.hypot(z - z0, y - y0) - r, r); }
  if (s.fog && o.q < 2) { const [z0, y0] = s.fog; o.cut(all, face((z, y) => Math.hypot((z - z0) * 0.7, y - y0) - 0.062), M.black); if (full) { const near = o.split(all, face((z, y) => Math.hypot(z - z0, y - y0) - 0.05)); o.refine(near, face((z, y) => Math.hypot(z - z0, y - y0) - 0.04), 0.02); o.cut(near, face((z, y) => Math.hypot(z - z0, y - y0) - 0.034), M.chrome); o.cut(near, face((z, y) => Math.hypot(z - z0, y - y0) - 0.026), M.lamp); } }
  // the back
  if (s.tails) {
    const f = outline(s.tails, 0.01), rear = g => on(s.tailx, -1, g), lens = o.cut(all, rear(f), M.red);
    if (full) {
      o.refine(lens, rear(f), 0.03);
      const ys = s.tails.map(p => p[1]), low = Math.min(...ys), high = Math.max(...ys);
      o.cut(lens, rear((z, y) => Math.max(f(z, y) + 0.012, y - mix(low, high, 0.36))), M.amber); o.cut(lens, rear((z, y) => Math.max(f(z, y) + 0.012, y - mix(low, high, 0.2))), M.white); o.seam(all, rear(f), 0.003, M.dark);
    }
  }
  if (full) {
    if (s.gate) o.seam(all, on(s.bed ? 9 : -0.9, -1, outline(s.gate, 0.02)), 0.0035, M.dark);
    for (const d of s.doors) o.seam(all, flank(outline(d, 0.012)), 0.0032, M.dark);
    const hood = outline([[C, 0], [C, 2], [s.half * 0.8, 2], [s.half * 0.8, 0]]), cowl = s.side.find(p => p[2]);
    if (!s.tall) o.seam(all, (x, y, z) => (x < cowl[0] - 0.02 ? 1 : Math.max(hood(z, 1), s.side[4][1] - 0.012 - y)), 0.003, M.dark);
    if (s.slide) o.box(-1.75, -0.42, s.slide - 0.008, s.slide + 0.008, b.flat(-1, s.slide) - 0.004, b.flat(-1, s.slide) + 0.004, M.dark);
    o.seam(all, flank(outline([[s.rear[0] + 0.02 - (s.bed ? 9 : 0), s.belt(0) - 0.22], [s.rear[0] + 0.02 - (s.bed ? 9 : 0), s.belt(0) - 0.08], [s.rear[0] - 0.12 - (s.bed ? 9 : 0), s.belt(0) - 0.08], [s.rear[0] - 0.12 - (s.bed ? 9 : 0), s.belt(0) - 0.22]], 0.015)), 0.002, M.dark);
  }
  if (o.q < 2) for (const [hx, hy] of [s.front, s.rear]) {              // the wells
    if (s.bed && hx < 0) continue;
    o.grid((u, v) => { const low = Math.asin(clamp((s.sill + 0.02 - hy) / s.arch, -1, 1)), a = mix(low, Math.PI - low, u), x = hx + Math.cos(a) * s.arch, y = hy + Math.sin(a) * s.arch; return [x, y, mix(0.45, Math.min(b.flat(x, y), b.wide(clamp(x, b.tail + 0.01, b.front - 0.01), y)) + 0.001, v), -Math.cos(a), -Math.sin(a), 0]; }, span(0, 1, o.n(26)), [0, 1], M.dark);
  }

  // what is fixed on it
  if (o.q < 2) for (const [x, y] of s.handles) {
    const z = b.flat(x, y);
    o.rod([[x + 0.085, y, z - 0.004, 0.012, 0.008], [x + 0.06, y, z + 0.02, 0.013, 0.008], [x - 0.06, y + 0.002, z + 0.02, 0.013, 0.008], [x - 0.085, y + 0.002, z - 0.004, 0.012, 0.008]], s.tall || s.boxy ? M.black : M.paint, { sides: 8, bend: 10 });
  }
  const px = s.panes[0][0][0] - 0.0, py = s.panes[0][0][1] + 0.06, pz = b.flat(px, py);
  if (o.q < 2) {
    o.rod([[px - 0.02, py - 0.035, pz - 0.01, 0.016, 0.03], [px, py, pz + 0.09, 0.016, 0.03]], M.black, { sides: 7 });
    const head = o.mark;
    o.lump([px + 0.01, py + 0.035, pz + 0.135], [0.062, 0.068, 0.095], M.paint, { square: 0.62, nu: 10, nv: 18, yaw: -0.12 });
    o.cut(head, (x, y) => y - py + 0.012, M.black);
    if (full) o.cut(head, (x, y, z) => Math.max(x - px + 0.026, Math.hypot((y - py - 0.035) / 0.054, (z - pz - 0.135) / 0.08) - 1), M.chrome);
  } else o.lump([px, py + 0.03, pz + 0.12], [0.05, 0.06, 0.09], M.black, { square: 0.6, nu: 9, nv: 12 });
  if (s.rails && o.q < 2) { const x0 = 0.05, x1 = b.tail + 0.42, z = s.half - 0.24, top = x => b.reach(x)[1]; o.rod([[x0 + 0.1, top(x0) + 0.0, z, 0.012], [x0, top(x0) + 0.035, z, 0.012], [-0.7, top(-0.7) + 0.045, z + 0.012, 0.013], [x1 + 0.1, top(x1) + 0.04, z, 0.012], [x1, top(x1) - 0.002, z - 0.005, 0.012]], M.steel, { sides: 8, bend: 22 }); }
  o.mirror(all);
  if (full) {                                                          // wipers and an aerial
    const cowl = s.side.find(p => p[2]), i = s.side.indexOf(cowl), up = s.side[i + 1], k = [up[0] - cowl[0], up[1] - cowl[1]], l = Math.hypot(...k), n = [k[1] / l, -k[0] / l].map(v => Math.abs(v));
    for (const [z0, z1] of [[-0.05, 0.5], [-0.58, -0.02]]) o.rod([[cowl[0] - 0.01 + n[0] * 0.075, cowl[1] + 0.03 + n[1] * 0.05, z0, 0.007], [cowl[0] + k[0] / l * 0.05 + n[0] * 0.1, cowl[1] + k[1] / l * 0.05 + n[1] * 0.1, z1, 0.005]], M.dark, { sides: 5 });
    const ax = b.tail + 0.5, ay = b.reach(ax)[1];
    if (!s.bed) o.rod([[ax, ay, 0, 0.012, 0.016], [ax - 0.05, ay + 0.06, 0, 0.004], [ax - 0.2, ay + 0.2, 0, 0.002]], M.dark, { sides: 6 });
  }
  const z = s.half - 0.24;
  o.box(b.tail + 0.12, b.front - 0.18, s.sill - 0.03, s.sill + 0.24, -z, z, M.dark);
  const tag = (x, y, dir) => { const from = o.mark; plate(o, [0, y], 0.44, 0.13, 0.012); for (const t of o.t.slice(from)) { const k = t.v.map(p => (dir > 0 ? [x - p[0], p[1], -p[2], -p[3], p[4], -p[5]] : [x + p[0], p[1], p[2], p[3], p[4], p[5]])); t.v = k; } };
  const bulge = y => { let m = 0; for (const p of b.line) if (Math.abs(p[1] - y) < 0.05 && p[0] > 0) m = Math.max(m, p[0]); return m; }, hollow = y => { let m = 0; for (const p of b.line) if (Math.abs(p[1] - y) < 0.05 && p[0] < 0) m = Math.min(m, p[0]); return m; };
  if (o.q < 2) { const nose = b.style([bulge(s.plates[0]), s.plates[0]])[2]; tag(bulge(s.plates[0]) + nose + 0.012, s.plates[0], 1); if (s.bed) tag(s.bed[1] - 0.05, s.plates[1], -1); else tag(hollow(s.plates[1]) - b.style([hollow(s.plates[1]), s.plates[1]])[2] - 0.008, s.plates[1], -1); }
  return b;
}

/// The way out of the outline at the point of it nearest (x, y).
function outward(b, x, y) {
  let d = Infinity, k = 0;
  for (let i = 0; i + 1 < b.line.length; i++) { const mx = (b.line[i][0] + b.line[i + 1][0]) / 2, my = (b.line[i][1] + b.line[i + 1][1]) / 2, q = (x - mx) ** 2 + (y - my) ** 2; if (q < d) { d = q; k = i; } }
  const a = b.line[Math.max(0, k - 1)], c = b.line[Math.min(b.line.length - 1, k + 2)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
  return [(c[1] - a[1]) / l, -(c[0] - a[0]) / l].map(v => v);
}

/// A road wheel on the right, `z` its middle: tyre, rim, spokes, disc; the other side is its mirror.
function road(o, [x, y], r, z, bone, style) {
  o.bone = bone;
  const from = o.mark, w = 0.095, rim = r * 0.67, out = z + w;
  const face = o.q === 0 ? [[rim, z - w * 0.8], [rim + 0.012, z - w * 0.96], [mix(rim, r, 0.5), z - w], [r - 0.022, z - w * 0.95], [r - 0.004, z - w * 0.78], [r, z - w * 0.6], [r, z + w * 0.6], [r - 0.004, z + w * 0.78], [r - 0.022, z + w * 0.95], [mix(rim, r, 0.5), z + w], [rim + 0.012, z + w * 0.96], [rim, z + w * 0.8]]
    : [[rim, z - w * 0.8], [r - 0.02, z - w], [r, z - w * 0.6], [r, z + w * 0.6], [r - 0.02, z + w], [rim, z + w * 0.8]];
  o.lathe(x, y, face, M.tyre, o.q === 2 ? 40 : 36);
  if (o.q === 2) { o.lathe(x, y, [[rim, out - 0.012], [0.05, out - 0.03], [0, out - 0.03]], M.alloy, 40); }
  else {
    o.lathe(x, y, [[rim + 0.002, out - 0.008], [rim + 0.002, out - 0.008], [rim - 0.012, out - 0.01], [rim - 0.022, out - 0.035], [rim - 0.03, z - w * 0.7]], M.alloy, 34);
    o.lathe(x, y, [[rim - 0.03, z - 0.01], [0.02, z + 0.005]], M.dark, 20);
    if (o.q === 0) o.lathe(x, y, [[0.075, z + 0.02], [0.075, z + 0.02], [r * 0.46, z + 0.02], [r * 0.46, z + 0.02], [r * 0.46, z]], M.steel, 30);
    const n = style === 'steel' ? 8 : 5;
    for (let k = 0; k < n; k++) for (const s of style === 'steel' ? [0] : [-1, 1]) {
      const a = k / n * TAU + 0.2, p = a + s * 0.1, q = a + s * 0.21, zz = out - 0.028;
      o.rod([[x + Math.cos(p) * 0.03, y + Math.sin(p) * 0.03, zz, 0.018, 0.012], [x + Math.cos(q) * rim * 0.55, y + Math.sin(q) * rim * 0.55, zz + 0.006, 0.015, 0.012], [x + Math.cos(q) * (rim - 0.012), y + Math.sin(q) * (rim - 0.012), out - 0.018, 0.013, 0.012]], M.alloy, { sides: 7, cap: false });
    }
    o.lathe(x, y, [[0.05, out - 0.045], [0.045, out - 0.012], [0.03, out - 0.006], [0, out - 0.005]], M.alloy, 18);
    if (o.q === 0) for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; o.lathe(x + Math.cos(a) * 0.052, y + Math.sin(a) * 0.052, [[0, out - 0.012], [0.009, out - 0.012], [0.009, out - 0.03]], M.smoke, 6); }
  }
  o.mirror(from);
  o.bone = 0;
}

/// The open bed of the pick-up, its dropping sides ribbed, on two rails.
function flatbed(o, s) {
  const [x1, x0] = s.bed, w = s.half, y0 = 0.72, y1 = 1.09, from = o.mark, t = 0.028;
  o.box(x0, x1, y0 - 0.05, y0, 0, w - 0.01, M.smoke);
  o.box(x0, x1, y0, y1, w - t, w, M.paint); o.box(x0, x0 + t, y0, y1, 0, w - t, M.paint); o.box(x1 - t, x1, y0, y1 + 0.0, 0, w - t, M.paint);
  o.box(x0 - 0.005, x1 + 0.005, y1, y1 + 0.018, w - t - 0.006, w + 0.006, M.paint);
  o.box(x0 - 0.005, x0 + t + 0.005, y1, y1 + 0.018, 0, w, M.paint);
  if (o.q < 2) {
    for (let k = 0; k < 4; k++) { const y = y0 + 0.07 + k * 0.075; o.rod([[x0 + 0.03, y, w, 0.012, 0.008], [x1 - 0.03, y, w, 0.012, 0.008]], M.paint, { sides: 6 }); }
    for (let k = 0; k < 3; k++) { const x = mix(x0 + 0.05, x1 - 0.05, k / 2); o.box(x - 0.022, x + 0.022, y0 - 0.04, y1 + 0.02, w - 0.002, w + 0.014, M.paint); }
    o.rod([[x1 + 0.02, y1 - 0.1, w - 0.06, 0.02], [x1 + 0.02, 1.68, w - 0.08, 0.02], [x1 + 0.02, 1.72, w - 0.14, 0.02], [x1 + 0.02, 1.72, 0, 0.02]], M.black, { sides: 7 });
    o.rod([[x1 + 0.02, y1, 0.3, 0.014], [x1 + 0.02, 1.72, 0.3, 0.014]], M.black, { sides: 6 });
    o.box(x0 - 0.02, x0 + 0.02, 0.5, 0.6, 0, w - 0.05, M.black);
    o.lump([x0 - 0.025, 0.55, w - 0.16], [0.02, 0.045, 0.1], M.red, { square: 0.3 }); o.lump([x0 - 0.03, 0.55, w - 0.09], [0.02, 0.04, 0.03], M.amber, { square: 0.3 });
    o.box(x0 + 0.2, x1, 0.45, 0.58, 0.28, 0.36, M.dark);
    o.grid((u, v) => { const a = mix(0.25, Math.PI - 0.25, u); return [s.rear[0] + Math.cos(a) * (s.r + 0.05), s.rear[1] + Math.sin(a) * (s.r + 0.05), mix(w - 0.24, w - 0.02, v)]; }, span(0, 1, o.n(14)), [0, 1], M.black);
  }
  o.mirror(from);
}

const lacquer = (r, g, b) => ({ kind: KIND.lacquer, rgb: [r, g, b] }), WHITE = lacquer(0.92, 0.93, 0.92), RED = lacquer(0.7, 0.05, 0.06), GREEN = lacquer(0.03, 0.42, 0.24), BEACON = { kind: KIND.beacon, rgb: [0.95, 0.07, 0.05] };
/// Letters five rows high and three wide, a number for each row.
const LETTERS = { A: [2, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], C: [7, 4, 4, 4, 7], E: [7, 4, 6, 4, 7], L: [4, 4, 4, 4, 7], M: [5, 7, 7, 5, 5], N: [6, 5, 5, 5, 5], U: [5, 5, 5, 5, 7] };
/// An ambulance over a plain van: all white, a line down each side, a cross, what it is in letters, and two lamps on the roof.
function livery(o, s, b) {
  for (const t of o.t) if (t.m.kind === KIND.paint) t.m = WHITE;
  for (const side of [1, -1]) {
    const out = 0.007, spot = (x, y) => [x, y, side * (b.wide(x, y) + out), 0, 0.05, side * 0.998];
    const patch = (x0, x1, y0, y1, m, nx = 1) => { for (let i = 0; i < nx; i++) { const a = mix(x0, x1, i / nx), c = mix(x0, x1, (i + 1) / nx); o.tri(spot(a, y0), spot(c, y0), spot(c, y1), m); o.tri(spot(a, y0), spot(c, y1), spot(a, y1), m); } };
    patch(-1.98, 1.5, 0.93, 1.03, RED, o.n(22, 6)); patch(-1.98, 1.5, 0.875, 0.9, GREEN, o.n(22, 6));
    patch(-1.36, -1.04, 1.5, 1.61, GREEN, 2); patch(-1.255, -1.145, 1.395, 1.715, GREEN);
    if (o.q === 2) continue;
    const word = 'AMBULANCE', wide = 1.34, cell = wide / (word.length * 4 - 1), from = -1.2 - side * wide / 2;
    [...word].forEach((c, i) => LETTERS[c].forEach((row, r) => { for (let k = 0; k < 3; k++) { if (!(row & (4 >> k))) continue; let e = k; while (e < 2 && row & (4 >> (e + 1))) e++; const x0 = from + side * (i * 4 + k) * cell, x1 = from + side * (i * 4 + e + 1) * cell; patch(Math.min(x0, x1), Math.max(x0, x1), 1.3 - (r + 1) * 0.032, 1.3 - r * 0.032, RED); k = e; } }));
  }
  const [, y] = b.reach(0.72);
  o.box(0.6, 0.84, y - 0.01, y + 0.035, -0.52, 0.52, M.dark);
  for (const side of [1, -1]) o.lump([0.72, y + 0.085, side * 0.32], [0.1, 0.075, 0.17], BEACON, { square: 0.5, nu: 6, nv: 10 });
}

/// One car, whole. `q`: 0 at arm's length, 1 across the street, 2 far away. `sign`: the lit box of a taxi.
export function makeCar(name, q = 0, sign = false) {
  const s = CARS[name], o = new Form(q), b = body(o, s), z = s.half - (q === 2 ? 0.088 : 0.118);
  road(o, s.front, s.r, z, 1, s.tall ? 'steel' : 'five'); road(o, s.rear, s.r, z, 2, s.tall ? 'steel' : 'five');
  if (s.bed) flatbed(o, s);
  if (s.spare) { const from = o.mark; road(o, [0, 0.98], s.r * 0.98, 0.1, 0, 'five'); const half = (o.t.length - from) / 2; o.t.length = from + half; for (const t of o.t.slice(from)) t.v = t.v.map(p => [b.tail - 0.02 - p[2], p[1], p[0], -p[5], p[4], p[3]]); }
  if (s.boxy && q < 2) {
    for (const d of [1, -1]) { const x = d > 0 ? b.front + 0.03 : b.tail - 0.02; o.rod([[x - d * 0.1, 0.52, -s.half - 0.02, 0.05, 0.03], [x + d * 0.02, 0.52, -s.half + 0.12, 0.065, 0.045], [x + d * 0.035, 0.52, 0, 0.07, 0.05], [x + d * 0.02, 0.52, s.half - 0.12, 0.065, 0.045], [x - d * 0.1, 0.52, s.half + 0.02, 0.05, 0.03]], M.black, { sides: 10, bend: 20 }); }
  }
  if (s.white) livery(o, s, b);
  if (sign) { const [, y] = b.reach(0.15); o.lump([0.15, y + 0.075, 0], [0.07, 0.065, 0.2], M.lamp, { square: 0.45 }); o.box(0.09, 0.21, y, y + 0.02, -0.16, 0.16, M.dark); }
  return o;
}
