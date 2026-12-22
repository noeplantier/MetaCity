// The scooters of the island, for the story: four types drawn from scratch after what fills the streets of Bali, a broad
// touring one, a small light one, a long one with a flat floor and a sharp-edged one. No maker's name, badge or design.
//
// Each is a few nets of points (bodywork, seat, leg shield) and the machinery they all share. Bones: 0 the machine,
// 1 the front wheel, 2 the rear wheel, 3 what turns with the handlebars, 4 the side stand, only seen when parked.

import { Form, M, outline, span, clamp, mix, smooth } from './ridekit.js';

const RAKE = Math.tan(26 * Math.PI / 180);
const R4 = (x, y, [a, b, c]) => [[x, y, 0], [x, ...a], [x, ...b], [x, ...c]];        // one section across: the middle, then three points down the right side

export const SCOOTERS = {
  /// broad and long, a tunnel between the feet, a screen, a stepped seat
  touring: {
    front: [0.67, 0.243], rear: [-0.67, 0.25], r: [0.243, 0.25], half: [0.056, 0.066], rim: 0.168, seat: [-0.26, 0.775], grip: [0.215, 1.03, 0.335], foot: [0.2, 0.345, 0.165], spokes: 'y',
    apron: [
      [[0.42, 1.0, 0], [0.41, 0.995, 0.08], [0.36, 0.97, 0.14], [0.29, 0.945, 0.16]], [[0.56, 0.93, 0], [0.545, 0.925, 0.09], [0.46, 0.9, 0.18], [0.34, 0.88, 0.205]],
      [[0.665, 0.83, 0], [0.64, 0.825, 0.11], [0.53, 0.8, 0.21], [0.37, 0.78, 0.245]], [[0.7, 0.73, 0], [0.67, 0.725, 0.12], [0.55, 0.7, 0.225], [0.37, 0.68, 0.265]],
      [[0.64, 0.625, 0], [0.61, 0.615, 0.12], [0.5, 0.585, 0.22], [0.35, 0.565, 0.26]], [[0.52, 0.565, 0], [0.5, 0.55, 0.12], [0.43, 0.5, 0.21], [0.325, 0.47, 0.25]],
      [[0.4, 0.46, 0], [0.405, 0.43, 0.12], [0.385, 0.385, 0.19], [0.3, 0.35, 0.235]], [[0.375, 0.3, 0], [0.385, 0.29, 0.12], [0.36, 0.265, 0.18], [0.27, 0.24, 0.225]]],
    cowl: [R4(0, 0.66, [[0.645, 0.09], [0.53, 0.13], [0.36, 0.12]]), R4(-0.15, 0.69, [[0.68, 0.125], [0.57, 0.185], [0.38, 0.155]]), R4(-0.35, 0.71, [[0.7, 0.145], [0.61, 0.21], [0.45, 0.17]]),
      R4(-0.55, 0.74, [[0.73, 0.14], [0.665, 0.2], [0.54, 0.15]]), R4(-0.75, 0.785, [[0.775, 0.115], [0.73, 0.155], [0.64, 0.11]]), R4(-0.92, 0.84, [[0.83, 0.07], [0.8, 0.09], [0.75, 0.06]]), R4(-0.98, 0.825, [[0.825, 0.03], [0.81, 0.035], [0.79, 0.025]])],
    saddle: [R4(0.08, 0.7, [[0.69, 0.05], [0.675, 0.08], [0.64, 0.07]]), R4(-0.04, 0.75, [[0.745, 0.08], [0.72, 0.125], [0.66, 0.12]]), R4(-0.22, 0.77, [[0.765, 0.115], [0.735, 0.17], [0.68, 0.155]]), R4(-0.38, 0.79, [[0.785, 0.115], [0.755, 0.165], [0.7, 0.15]]),
      R4(-0.47, 0.85, [[0.845, 0.105], [0.815, 0.15], [0.73, 0.14]]), R4(-0.65, 0.868, [[0.863, 0.095], [0.835, 0.135], [0.77, 0.12]]), R4(-0.82, 0.88, [[0.875, 0.07], [0.85, 0.095], [0.81, 0.08]]), R4(-0.87, 0.86, [[0.86, 0.035], [0.85, 0.05], [0.83, 0.04]])],
    tunnel: [R4(0.32, 0.7, [[0.69, 0.07], [0.57, 0.095], [0.29, 0.11]]), R4(0.17, 0.585, [[0.575, 0.06], [0.49, 0.08], [0.28, 0.095]]), R4(0.05, 0.6, [[0.59, 0.065], [0.49, 0.085], [0.28, 0.1]]), R4(-0.06, 0.68, [[0.665, 0.085], [0.54, 0.11], [0.3, 0.12]])],
    screen: [[[0.475, 0.97, 0], [0.455, 0.965, 0.1], [0.4, 0.945, 0.15]], [[0.41, 1.1, 0], [0.39, 1.1, 0.098], [0.345, 1.085, 0.145]], [[0.345, 1.215, 0], [0.33, 1.21, 0.08], [0.3, 1.18, 0.115]]],
    eyes: [[0.025, 0.705], [0.03, 0.775], [0.1, 0.8], [0.19, 0.825], [0.185, 0.775], [0.13, 0.715]], brow: [[0, 0.8], [0, 0.96], [0.07, 0.94], [0.09, 0.84]], chin: 0.53, fold: true, tail: 0.8, muffler: 0.062, box: false,
  },
  /// small, narrow and round, the one everybody rents
  city: {
    front: [0.628, 0.245], rear: [-0.628, 0.245], r: [0.245, 0.245], half: [0.041, 0.046], rim: 0.178, seat: [-0.26, 0.75], grip: [0.205, 0.985, 0.315], foot: [0.12, 0.31, 0.105], spokes: 'five',
    apron: [
      [[0.32, 0.95, 0], [0.315, 0.945, 0.05], [0.285, 0.93, 0.09], [0.255, 0.92, 0.1]], [[0.45, 0.88, 0], [0.43, 0.875, 0.08], [0.365, 0.86, 0.135], [0.3, 0.85, 0.15]],
      [[0.545, 0.78, 0], [0.515, 0.775, 0.095], [0.425, 0.765, 0.17], [0.32, 0.755, 0.19]], [[0.575, 0.685, 0], [0.545, 0.68, 0.1], [0.44, 0.665, 0.18], [0.315, 0.65, 0.205]],
      [[0.53, 0.6, 0], [0.5, 0.59, 0.1], [0.41, 0.565, 0.175], [0.3, 0.55, 0.2]], [[0.44, 0.545, 0], [0.425, 0.53, 0.095], [0.375, 0.485, 0.165], [0.285, 0.46, 0.19]],
      [[0.365, 0.44, 0], [0.365, 0.42, 0.09], [0.345, 0.37, 0.15], [0.27, 0.345, 0.17]], [[0.345, 0.29, 0], [0.35, 0.285, 0.09], [0.33, 0.265, 0.14], [0.255, 0.25, 0.16]]],
    cowl: [R4(0, 0.6, [[0.585, 0.08], [0.48, 0.11], [0.36, 0.09]]), R4(-0.15, 0.64, [[0.63, 0.105], [0.54, 0.155], [0.4, 0.13]]), R4(-0.35, 0.67, [[0.66, 0.12], [0.58, 0.175], [0.46, 0.14]]), R4(-0.55, 0.7, [[0.69, 0.11], [0.63, 0.16], [0.55, 0.115]]),
      R4(-0.74, 0.745, [[0.735, 0.09], [0.695, 0.12], [0.63, 0.08]]), R4(-0.9, 0.79, [[0.785, 0.045], [0.765, 0.06], [0.735, 0.04]]), R4(-0.94, 0.775, [[0.775, 0.02], [0.77, 0.022], [0.765, 0.015]])],
    saddle: [R4(0.05, 0.675, [[0.665, 0.045], [0.645, 0.065], [0.61, 0.06]]), R4(-0.05, 0.725, [[0.72, 0.065], [0.695, 0.1], [0.635, 0.095]]), R4(-0.22, 0.745, [[0.74, 0.095], [0.71, 0.14], [0.655, 0.125]]), R4(-0.38, 0.755, [[0.75, 0.095], [0.72, 0.135], [0.675, 0.12]]),
      R4(-0.48, 0.785, [[0.78, 0.09], [0.75, 0.125], [0.695, 0.11]]), R4(-0.63, 0.805, [[0.8, 0.08], [0.775, 0.11], [0.73, 0.095]]), R4(-0.77, 0.815, [[0.81, 0.055], [0.795, 0.075], [0.76, 0.06]]), R4(-0.81, 0.8, [[0.8, 0.025], [0.795, 0.035], [0.785, 0.03]])],
    floor: [0.3, -0.03, 0.155], eyes: [[0, 0.655], [0, 0.735], [0.07, 0.745], [0.135, 0.775], [0.15, 0.755], [0.12, 0.7], [0.06, 0.662]], brow: null, chin: 0.42, tail: 0.755, muffler: 0.05,
  },
  /// long and low, a wide flat floor for the shopping and a small smoked screen
  flat: {
    front: [0.675, 0.25], rear: [-0.675, 0.25], r: [0.25, 0.25], half: [0.044, 0.05], rim: 0.18, seat: [-0.26, 0.775], grip: [0.23, 1.015, 0.325], foot: [0.15, 0.315, 0.13], spokes: 'y',
    apron: [
      [[0.4, 0.99, 0], [0.39, 0.985, 0.06], [0.345, 0.965, 0.11], [0.29, 0.95, 0.125]], [[0.53, 0.915, 0], [0.515, 0.91, 0.08], [0.43, 0.89, 0.15], [0.335, 0.875, 0.17]],
      [[0.635, 0.8, 0], [0.61, 0.795, 0.1], [0.5, 0.775, 0.185], [0.355, 0.76, 0.21]], [[0.67, 0.69, 0], [0.64, 0.685, 0.11], [0.52, 0.665, 0.195], [0.35, 0.65, 0.23]],
      [[0.615, 0.6, 0], [0.58, 0.59, 0.11], [0.47, 0.565, 0.19], [0.335, 0.55, 0.225]], [[0.5, 0.55, 0], [0.48, 0.535, 0.11], [0.42, 0.49, 0.18], [0.31, 0.465, 0.215]],
      [[0.4, 0.45, 0], [0.405, 0.425, 0.11], [0.385, 0.38, 0.165], [0.295, 0.35, 0.195]], [[0.385, 0.29, 0], [0.39, 0.285, 0.11], [0.37, 0.265, 0.155], [0.28, 0.245, 0.18]]],
    cowl: [R4(-0.02, 0.63, [[0.615, 0.09], [0.5, 0.125], [0.33, 0.115]]), R4(-0.17, 0.67, [[0.66, 0.115], [0.55, 0.165], [0.36, 0.14]]), R4(-0.37, 0.7, [[0.69, 0.13], [0.59, 0.185], [0.43, 0.15]]), R4(-0.57, 0.73, [[0.72, 0.125], [0.64, 0.175], [0.53, 0.13]]),
      R4(-0.78, 0.765, [[0.755, 0.105], [0.705, 0.135], [0.625, 0.095]]), R4(-0.95, 0.8, [[0.795, 0.065], [0.77, 0.08], [0.725, 0.055]]), R4(-1.0, 0.785, [[0.785, 0.03], [0.775, 0.032], [0.76, 0.025]])],
    saddle: [R4(0.05, 0.7, [[0.69, 0.05], [0.67, 0.075], [0.635, 0.07]]), R4(-0.06, 0.75, [[0.745, 0.075], [0.72, 0.115], [0.66, 0.105]]), R4(-0.24, 0.77, [[0.765, 0.105], [0.735, 0.155], [0.68, 0.14]]), R4(-0.42, 0.785, [[0.78, 0.105], [0.75, 0.15], [0.7, 0.135]]),
      R4(-0.53, 0.815, [[0.81, 0.1], [0.78, 0.14], [0.715, 0.125]]), R4(-0.7, 0.83, [[0.825, 0.09], [0.8, 0.125], [0.745, 0.11]]), R4(-0.86, 0.84, [[0.835, 0.065], [0.815, 0.09], [0.78, 0.075]]), R4(-0.9, 0.825, [[0.825, 0.03], [0.815, 0.045], [0.8, 0.04]])],
    floor: [0.34, -0.06, 0.19], screen: [[[0.455, 0.965, 0], [0.435, 0.96, 0.07], [0.385, 0.945, 0.11]], [[0.405, 1.05, 0], [0.39, 1.045, 0.065], [0.35, 1.03, 0.1]], [[0.36, 1.115, 0], [0.35, 1.11, 0.05], [0.325, 1.09, 0.075]]],
    eyes: [[0.02, 0.655], [0.02, 0.735], [0.1, 0.752], [0.15, 0.742], [0.125, 0.675]], brow: [[0, 0.76], [0, 0.9], [0.05, 0.885], [0.07, 0.78]], chin: 0.47, fold: true, tail: 0.755, muffler: 0.052,
  },
  /// sharp edges, narrow eyes, a tail that climbs
  sharp: {
    front: [0.635, 0.25], rear: [-0.635, 0.25], r: [0.25, 0.25], half: [0.046, 0.055], rim: 0.18, seat: [-0.26, 0.77], grip: [0.215, 1.0, 0.32], foot: [0.12, 0.315, 0.11], spokes: 'five',
    apron: [
      [[0.34, 0.965, 0], [0.335, 0.96, 0.05], [0.3, 0.945, 0.095], [0.27, 0.93, 0.105]], [[0.47, 0.9, 0], [0.455, 0.895, 0.07], [0.385, 0.88, 0.14], [0.315, 0.86, 0.155]],
      [[0.59, 0.785, 0], [0.555, 0.785, 0.09], [0.45, 0.78, 0.182], [0.34, 0.76, 0.205]], [[0.625, 0.695, 0], [0.585, 0.695, 0.1], [0.465, 0.685, 0.2], [0.33, 0.665, 0.226]],
      [[0.56, 0.605, 0], [0.52, 0.59, 0.1], [0.425, 0.57, 0.196], [0.312, 0.55, 0.222]], [[0.455, 0.55, 0], [0.44, 0.53, 0.1], [0.388, 0.49, 0.182], [0.298, 0.46, 0.21]],
      [[0.37, 0.45, 0], [0.375, 0.42, 0.1], [0.36, 0.38, 0.165], [0.283, 0.35, 0.19]], [[0.35, 0.3, 0], [0.36, 0.29, 0.1], [0.345, 0.27, 0.155], [0.268, 0.255, 0.175]]],
    cowl: [R4(0, 0.62, [[0.605, 0.085], [0.5, 0.125], [0.36, 0.1]]), R4(-0.15, 0.66, [[0.65, 0.11], [0.555, 0.17], [0.38, 0.13]]), R4(-0.35, 0.69, [[0.68, 0.125], [0.605, 0.196], [0.46, 0.145]]), R4(-0.55, 0.72, [[0.71, 0.12], [0.66, 0.182], [0.55, 0.12]]),
      R4(-0.75, 0.77, [[0.76, 0.1], [0.722, 0.138], [0.645, 0.085]]), R4(-0.92, 0.835, [[0.828, 0.055], [0.805, 0.07], [0.76, 0.042]]), R4(-0.98, 0.83, [[0.83, 0.02], [0.82, 0.024], [0.8, 0.015]])],
    saddle: [R4(0.06, 0.695, [[0.685, 0.05], [0.665, 0.075], [0.63, 0.07]]), R4(-0.05, 0.745, [[0.74, 0.07], [0.715, 0.11], [0.655, 0.105]]), R4(-0.22, 0.765, [[0.76, 0.1], [0.73, 0.15], [0.68, 0.135]]), R4(-0.38, 0.778, [[0.773, 0.1], [0.745, 0.15], [0.7, 0.135]]),
      R4(-0.48, 0.82, [[0.815, 0.095], [0.785, 0.135], [0.72, 0.125]]), R4(-0.65, 0.84, [[0.835, 0.085], [0.81, 0.12], [0.755, 0.105]]), R4(-0.8, 0.855, [[0.85, 0.06], [0.83, 0.085], [0.79, 0.07]]), R4(-0.85, 0.84, [[0.84, 0.03], [0.83, 0.045], [0.81, 0.035]])],
    floor: [0.31, -0.02, 0.17], eyes: [[0.022, 0.69], [0.03, 0.735], [0.1, 0.765], [0.17, 0.822], [0.155, 0.765], [0.09, 0.7]], brow: [[0, 0.77], [0, 0.93], [0.045, 0.91], [0.075, 0.8]], chin: 0.5, fold: true, tail: 0.79, muffler: 0.055, edge: true,
  },
};

/// How the shader turns the wheels and the handlebars: hubs, and the axis of the steering at the ground.
export const rig = s => ({ hubs: [...s.front, ...s.rear], stem: [s.front[0] + 0.09, 0, -Math.sin(Math.atan(RAKE)), Math.cos(Math.atan(RAKE))] });

function wheel(o, [x, y], r, half, rim, style, bone, disc) {
  o.bone = bone;
  const side = o.q === 0 ? [[rim - 0.004, 0.7], [rim + 0.01, 0.84], [mix(rim, r, 0.45), 1], [r - half * 0.5, 0.88], [r - half * 0.16, 0.52]] : o.q === 1 ? [[rim, 0.8], [mix(rim, r, 0.5), 1], [r - half * 0.2, 0.55]] : [[rim * 0.7, 0.9], [r - half * 0.3, 0.9]];
  const tyre = [...side.map(([a, w]) => [a, -w * half]), [r, 0], ...[...side].reverse().map(([a, w]) => [a, w * half])];
  o.lathe(x, y, tyre, M.tyre, 32);
  if (o.q === 2) { for (const z of [-half * 0.6, half * 0.6]) o.lathe(x, y, [[rim * 0.75, z], [0.02, z * 1.2]], M.smoke, 10); return; }
  o.lathe(x, y, [[rim + 0.002, -half * 0.76], [rim + 0.002, -half * 0.76], [rim - 0.013, -half * 0.74], [rim - 0.02, -half * 0.5], [rim - 0.022, 0], [rim - 0.02, half * 0.5], [rim - 0.013, half * 0.74], [rim + 0.002, half * 0.76]], M.smoke, 30);
  const arm = (a, b, w0, w1) => { const c = Math.cos(a), s = Math.sin(a), d = Math.cos(b), e = Math.sin(b); o.rod([[x + c * 0.026, y + s * 0.026, 0, w0, half * 0.42], [x + d * (rim - 0.014), y + e * (rim - 0.014), 0, w1, half * 0.36]], M.smoke, { sides: 8, cap: false }); };
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + 0.3; if (style === 'y') { arm(a - 0.05, a - 0.2, 0.011, 0.008); arm(a + 0.05, a + 0.2, 0.011, 0.008); } else arm(a, a + 0.12, 0.018, 0.012); }
  o.lathe(x, y, [[0, -half * 0.95], [0.03, -half * 0.95], [0.03, -half * 0.95], [0.036, -half * 0.5], [0.036, half * 0.5], [0.03, half * 0.95], [0.03, half * 0.95], [0, half * 0.95]], M.steel, 16);
  if (disc) {
    const z = half + 0.012;
    o.lathe(x, y, [[0.062, z], [0.062, z], [0.108, z], [0.108, z], [0.108, z + 0.004], [0.108, z + 0.004], [0.062, z + 0.004]], M.alloy, 30);
    o.lathe(x, y, [[0.03, z - 0.01], [0.064, z + 0.001]], M.dark, 16);
  }
}

/// Everything ahead of the rider's hands that turns: wheel, fork, mudguard, bars, mirrors.
function steering(o, s) {
  const [hx, hy] = s.front, r = s.r[0], half = s.half[0], [gx, gy, gz] = s.grip;
  wheel(o, s.front, r, half, s.rim, s.spokes, 1, o.q < 2);
  o.bone = 3;
  const up = y => hx + 0.03 - (y - hy) * RAKE;
  for (const z of [-1, 1]) {
    if (o.q < 2) { o.rod([[hx - 0.012, hy - 0.02, z * (half + 0.03), 0.02], [up(0.46), 0.46, z * (half + 0.03), 0.021]], M.grey, { sides: 10 }); o.rod([[up(0.46), 0.46, z * (half + 0.03), 0.014], [up(0.66), 0.66, z * (half + 0.03), 0.014]], M.alloy, { sides: 8 }); }
  }
  if (o.q < 2) o.rod([[hx, hy, -half - 0.045, 0.012], [hx, hy, half + 0.045, 0.012]], M.steel, { sides: 8 });
  if (o.q === 0) o.lump([hx - 0.085, hy + 0.045, half + 0.02], [0.03, 0.045, 0.022], M.black, { square: 0.5, turn: 0.4 });
  // the mudguard: a curved strip that wraps the tyre
  const from = o.mark, R = r + 0.028, a0 = s.edge ? 0.5 : 0.3, a1 = 2.75;
  o.grid((u, v) => {
    const a = mix(a0, a1, u), t = Math.abs(v), w = (half + 0.016) * (1 - 0.35 * Math.pow(Math.abs(u * 2 - 1), 4)), peak = u < 0.12 ? (0.12 - u) * 0.12 : 0;
    const q = R - peak + 0.012 * (1 - t * t) - (t > 0.75 ? (t - 0.75) * 0.17 * (1 + smooth(0.3, 0.5, u) * smooth(0.75, 0.5, u) * 1.6) : 0);
    return [hx + Math.cos(a) * q, hy + Math.sin(a) * q, Math.sign(v) * Math.min(1, t * 1.15) * w];
  }, span(0, 1, o.n(22, 5)), o.q === 0 ? [-1, -0.9, -0.76, -0.5, -0.2, 0.2, 0.5, 0.76, 0.9, 1] : [-1, -0.75, 0, 0.75, 1], M.paint, { from: [hx, hy, 0] });
  if (o.q === 0) o.cut(from, (x, y) => (Math.atan2(y - hy, x - hx) - 2.2) * -1, M.black);
  // the bars: a cowl with the dials in it, grips, levers, switches, mirrors
  const c = [gx + 0.05, gy + 0.005];
  if (s.eyes) {
    const cowl = o.mark;
    o.lump([c[0], c[1], 0], [0.075, 0.052, 0.135], M.paint, { square: 0.75, nu: 10, nv: 20, turn: -0.35 });
    if (o.q < 2) o.cut(cowl, (x, y) => (x - c[0]) * 0.8 - (y - c[1]) * 0.6 + 0.012, M.black);
  }
  if (o.q < 2) o.lump([c[0] - 0.025, c[1] + 0.036, 0], [0.034, 0.012, 0.075], M.lens, { square: 0.4, turn: -0.5, nu: 6, nv: 14 });
  for (const z of [-1, 1]) {
    o.rod([[c[0] - 0.01, c[1], z * 0.1, 0.02], [mix(c[0], gx, 0.6), mix(c[1], gy, 0.7) + 0.004, z * (gz - 0.12), 0.015], [gx, gy, z * (gz - 0.075), 0.014]], M.black, { sides: 8, cap: false });
    o.rod([[gx + 0.003, gy, z * (gz - 0.075), 0.0175], [gx - 0.012, gy - 0.003, z * (gz + 0.055), 0.0175]], M.dark, { sides: 10 });
    if (o.q === 2) continue;
    o.lump([gx - 0.013, gy - 0.003, z * (gz + 0.063)], [0.017, 0.017, 0.011], M.steel, { square: 0.6 });
    o.lump([gx + 0.008, gy, z * (gz - 0.095)], [0.026, 0.024, 0.024], M.black, { square: 0.5 });
    o.rod([[gx + 0.03, gy + 0.002, z * (gz - 0.09), 0.008, 0.006], [gx + 0.052, gy - 0.004, z * (gz - 0.05), 0.007, 0.005], [gx + 0.035, gy - 0.008, z * (gz + 0.045), 0.006, 0.005]], M.steel, { sides: 6, bend: 6 });
    // a mirror on its stalk
    const mz = z * (gz - 0.055), top = [gx + 0.04, gy + 0.142, z * (gz - 0.005)];
    o.rod([[gx + 0.02, gy + 0.01, z * (gz - 0.1), 0.007], [gx + 0.048, gy + 0.075, z * (gz - 0.09), 0.006], [top[0] + 0.004, top[1] - 0.022, mz, 0.0055]], M.black, { sides: 6, bend: 6 });
    const head = o.mark;
    o.lump(top, [0.017, 0.034, 0.056], M.black, { square: s.edge ? 0.55 : 0.8, nu: 8, nv: 16, yaw: z * 0.18 });
    if (o.q === 0) o.cut(head, (x, y, zz) => Math.max(x - top[0] + 0.007, Math.hypot((y - top[1]) / 0.029, (zz - top[2]) / 0.05) - 1), M.chrome);
  }
  o.bone = 0;
}

function bodywork(o, s) {
  const full = o.q === 0;
  // the face and the leg shield behind it
  let from = o.mark;
  const slim = s.apron.map((r, i) => r.map(([x, y, z]) => [x, y, z * (i ? 0.87 : 0.92)]));
  o.net(slim, 26, 18, M.paint, { from: [0.2, 0.6, 0], sharp: s.fold ? [2] : [] });
  if (o.q < 2) {
    const eyes = outline(s.eyes, 0.006), front = (f, more = 0) => (x, y, z) => (x < 0.35 ? 1 : f(Math.abs(z), y) + more), wing = outline([[0.0, -0.1], [0.0, s.chin - 0.02], [0.1, s.chin - 0.01], [0.16, s.chin + 0.05], [0.4, s.chin + 0.02], [0.4, -0.1]]);
    o.cut(from, (x, y, z) => wing(Math.abs(z), y), M.black);
    if (s.brow) o.cut(from, front(outline(s.brow, 0.004)), M.gloss);
    o.cut(from, front(eyes, -0.007), M.gloss);
    const lens = o.cut(from, front(eyes), M.lens), n = s.eyes.length, mid = s.eyes.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]);
    if (full) {                                                      // the light inside: a line under the brow, two lamps below it
      o.refine(lens, front(eyes), 0.011);
      const lie = z => mid[1] + (z - mid[0]) * 0.32;
      o.cut(lens, (x, y, z) => { const a = Math.abs(z), e = eyes(a, y); return Math.max(e + 0.005, -e - 0.0115, lie(a) + 0.004 - y); }, M.lamp);
      for (const k of [-0.02, 0.022]) { const c = mid[0] + k, spot = (z, y) => Math.hypot(Math.abs(z) - c, y - lie(c) + 0.009); o.cut(lens, (x, y, z) => Math.max(eyes(Math.abs(z), y) + 0.007, spot(z, y) - 0.0175), M.chrome); o.cut(lens, (x, y, z) => Math.max(eyes(Math.abs(z), y) + 0.009, spot(z, y) - 0.0125), M.lamp); }
    } else o.cut(lens, (x, y, z) => eyes(Math.abs(z), y) + 0.02, M.lamp);
    const [ez, ey] = s.eyes.reduce((a, p) => (p[0] > a[0] ? p : a)), blink = outline([[ez + 0.008, ey + 0.012], [ez + 0.012, ey + 0.026], [ez + 0.036, ey + 0.05], [ez + 0.032, ey + 0.03]], 0.004);
    o.cut(from, front(blink), M.amber);
    if (full) for (let k = 0; k < 3; k++) o.cut(from, front(outline([[0.02, 0.5 - k * 0.055], [0.075, 0.505 - k * 0.055], [0.075, 0.49 - k * 0.055], [0.02, 0.485 - k * 0.055]], 0.004)), M.dark);
  }
  o.mirror(from);
  // the rider's side of it, in plain plastic, with a pocket on each side and a hook
  const back = slim.map(r => r[3]), deep = s.tunnel ? 0.05 : 0;
  from = o.mark;
  o.net(back.map(([x, y, z], i) => { const f = i / (back.length - 1), pit = 0.115 * Math.sin(Math.PI * Math.min(1, f * 1.15 + 0.08)) * (1 - f * 0.4) + 0.02 - deep * 0.4; return [[x - pit * 1.0, y, 0], [x - pit * 0.95, y, z * 0.45], [x - pit * 0.45, y, z * 0.82], [x + 0.002, y, z]]; }), 14, 10, M.black, { from: [0.8, 0.6, 0] });
  if (full) { const pocket = outline([[0.06, 0.66], [0.06, 0.79], [0.15, 0.81], [0.165, 0.68]], 0.012); o.seam(from, (x, y, z) => pocket(Math.abs(z), y), 0.0025, M.dark); }
  o.mirror(from);
  if (full) { o.lump([0.225, 0.82, 0.055], [0.02, 0.02, 0.02], M.steel, { nu: 6, nv: 10 }); o.rod([[0.2, 0.7, 0, 0.006], [0.165, 0.69, 0, 0.006], [0.155, 0.71, 0, 0.005]], M.steel, { sides: 6, bend: 5 }); }
  if (s.screen) {
    from = o.mark;
    o.net(s.screen, 10, 10, M.glass, { from: [0, 1, 0] });
    if (full) o.cut(from, (x, y) => y - s.screen[0][0][1] - 0.022, M.gloss);
    o.mirror(from);
  }

  // where the feet go
  if (s.tunnel) {
    from = o.mark;
    o.net(s.tunnel, 12, 10, M.paint);
    o.cut(from, (x, y) => y - 0.47 - x * 0.12, M.black);
    if (full) o.seam(from, (x, y, z) => Math.hypot(x - 0.13, z) - 0.036, 0.0025, M.dark);
    o.net([[[-0.12, 0.28, 0.09], [-0.12, 0.28, 0.2], [-0.12, 0.262, 0.226], [-0.12, 0.2, 0.2]], [[0.22, 0.278, 0.085], [0.22, 0.278, 0.205], [0.22, 0.26, 0.232], [0.22, 0.2, 0.205]], [[0.34, 0.34, 0.09], [0.34, 0.34, 0.21], [0.34, 0.325, 0.238], [0.31, 0.24, 0.215]], [[0.4, 0.44, 0.1], [0.4, 0.44, 0.2], [0.39, 0.43, 0.232], [0.35, 0.34, 0.22]]], 12, 8, M.black, { from: [0.1, 0.1, 0.12] });
    if (full) for (let k = 0; k < 6; k++) o.box(-0.06 + k * 0.05, -0.045 + k * 0.05, 0.278, 0.2835, 0.105, 0.195, M.grey);
    o.mirror(from);
  } else {
    const [x1, x0, w] = s.floor;
    from = o.mark;
    o.net([x1 + 0.03, x1, mix(x0, x1, 0.5), x0, x0 - 0.05].map((x, i) => { const y = 0.283 + (i === 0 ? 0.03 : 0), n = i === 4 ? 0.8 : 1; return [[x, y, 0], [x, y, w * 0.82 * n], [x, y - 0.012, w * n], [x, y - 0.085, w * 0.93 * n]]; }), 10, 9, M.black, { from: [0.1, 0.1, 0] });
    if (full) for (let k = 0; k < 5; k++) for (const z of [0.045, 0.1]) o.box(x0 + 0.06 + k * 0.045, x0 + 0.075 + k * 0.045, 0.28, 0.2865, z - 0.02, z + 0.02, M.grey);
    o.net([[[x0 + 0.045, 0.28, 0], [x0 + 0.03, 0.28, w * 0.5], [x0 - 0.02, 0.28, w * 0.66]], [[x0 + 0.03, 0.45, 0], [x0 + 0.015, 0.45, w * 0.5], [x0 - 0.03, 0.45, w * 0.7]], [[x0 + 0.07, 0.62, 0], [x0 + 0.05, 0.62, w * 0.38], [x0 - 0.0, 0.62, w * 0.52]]], 8, 8, M.black, { from: [-0.5, 0.4, 0] });
    o.mirror(from);
    o.box(x0 - 0.05, x1, 0.16, 0.2, -w * 0.6, w * 0.6, M.dark);
  }

  // the flanks and the tail, the lamp let into its end
  from = o.mark;
  o.net(s.cowl, 28, 14, M.paint, { from: [-0.45, 0.6, 0], sharp: s.edge ? [2] : [] });
  if (o.q < 2) {
    const end = s.cowl[s.cowl.length - 1][0][0], at = i => s.cowl[i][3], low = outline([[0.1, 0.3], [0.1, at(0)[1] + 0.1], [at(1)[0], at(1)[1] + 0.075], [at(2)[0], at(2)[1] + 0.04], [at(3)[0], at(3)[1] + 0.012], [at(3)[0] - 0.1, at(3)[1] - 0.05], [at(3)[0], 0.2]]);
    o.cut(from, (x, y) => low(x, y), M.black);
    if (full) o.seam(from, (x, y) => low(x, y), 0.002, M.dark);
    const lit = outline([[end - 0.05, s.tail - 0.028], [end - 0.05, s.tail + 0.03], [end + 0.07, s.tail + 0.022], [end + 0.15, s.tail - 0.004], [end + 0.06, s.tail - 0.026]], 0.003);
    const lens = o.cut(from, lit, M.red);
    if (full) { o.seam(from, lit, 0.0025, M.dark); o.cut(lens, (x, y) => (lit(x, y) < -0.004 ? Math.abs(y - s.tail) - 0.0035 : 1), M.white); }
    if (full) { const flank = outline([[-0.1, 0.56], [-0.16, 0.66], [-0.62, s.cowl[3][1][1] + 0.0], [end + 0.2, s.tail + 0.01], [-0.6, s.cowl[3][2][1] - 0.035]], 0.004); o.seam(from, flank, 0.0018, M.dark); }
  }
  o.mirror(from);
  // the seat, its cover sewn along the edge
  from = o.mark;
  o.net(s.saddle, 30, 14, M.vinyl, { from: [-0.4, 0.6, 0] });
  if (full) { const row = curveOf(s.saddle, 2); o.cut(from, (x, y) => Math.abs(y - row(x) + 0.004) - 0.0028, M.grey); }
  o.mirror(from);
  // the rail the passenger holds
  const end = s.saddle[s.saddle.length - 1][0], w = s.saddle[5][2][2] + 0.03, y = end[1] - 0.045;
  if (o.q < 2) o.rod([[end[0] + 0.3, y - 0.055, w - 0.012, 0.011], [end[0] + 0.24, y, w + 0.006, 0.012], [end[0] + 0.02, y + 0.03, w * 0.86, 0.013, 0.016], [end[0] - 0.055, y + 0.035, 0, 0.012, 0.02], [end[0] + 0.02, y + 0.03, -w * 0.86, 0.013, 0.016], [end[0] + 0.24, y, -w - 0.006, 0.012], [end[0] + 0.3, y - 0.055, -w + 0.012, 0.011]], s.tunnel ? M.grey : M.black, { sides: 8, bend: 28 });
}
const curveOf = (rows, col) => { const pts = rows.map(r => [r[col][0], r[col][1]]).sort((a, b) => a[0] - b[0]); return x => { let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++; const [a, b] = [pts[i], pts[i + 1]]; return mix(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0]))); }; };

/// Engine and belt case swinging with the rear wheel, exhaust, shock absorbers, mudguard, plate and stand.
function machinery(o, s) {
  const [hx, hy] = s.rear, half = s.half[1], z = half + 0.012, full = o.q === 0;
  wheel(o, s.rear, s.r[1], half, s.rim, s.spokes, 2, false);
  o.bone = 0;
  if (o.q === 2) { o.box(hx + 0.1, -0.05, 0.2, 0.48, -0.1, 0.1, M.dark); o.rod([[-0.34, 0.25, 0.14, 0.035], [hx - 0.27, 0.33, 0.16, 0.055]], M.smoke, { sides: 8 }); return; }
  // the belt case, on the left
  const case_ = [[-0.09, 0.4], [-0.02, 0.34], [-0.03, 0.25], [-0.12, 0.2], [-0.3, 0.19], [hx + 0.02, hy - 0.09], [hx - 0.075, hy - 0.03], [hx - 0.06, hy + 0.065], [hx + 0.06, hy + 0.105], [-0.3, 0.35]];
  o.plate(case_, -z, -z - 0.062, M.grey, 0.014, 40);
  if (full) {
    o.plate(case_.map(([x, y]) => [mix(-0.33, x, 0.82), mix(0.275, y, 0.74)]), -z - 0.06, -z - 0.071, M.smoke, 0.006, 40);
    for (const [x, y] of [[-0.06, 0.37], [-0.06, 0.24], [-0.28, 0.21], [hx - 0.02, hy - 0.05], [hx + 0.05, hy + 0.08], [-0.3, 0.335]]) o.lathe(x, y, [[0, -z - 0.071], [0.008, -z - 0.071], [0.008, -z - 0.071], [0.008, -z - 0.058]], M.alloy, 8);
    o.lathe(-0.14, 0.29, [[0, -z - 0.077], [0.045, -z - 0.077], [0.052, -z - 0.068]], M.smoke, 20);
  }
  o.plate([[-0.34, 0.37], [-0.2, 0.4], [-0.2, 0.49], [-0.36, 0.5], [hx + 0.1, 0.47], [hx + 0.08, 0.4]], -z - 0.002, -z - 0.07, M.black, 0.015, 24);      // the air filter
  o.lump([-0.13, 0.31, 0.03], [0.13, 0.085, 0.085], M.steel, { square: 0.5 });
  if (full) { for (let k = 0; k < 5; k++) o.box(-0.06 + k * 0.018, -0.052 + k * 0.018, 0.26, 0.37, -0.055, 0.11, M.steel); o.lathe(-0.17, 0.3, [[0, 0.135], [0.06, 0.135], [0.07, 0.125], [0.072, 0.09]], M.black, 20); }
  o.lump([-0.36, 0.52, 0], [0.33, 0.12, 0.085], M.dark, { square: 0.6 });
  o.box(hx + 0.24, 0.0, 0.42, 0.6, -0.075, 0.075, M.dark);
  // the exhaust, on the right: pipe, can, shield, tip
  const m = s.muffler, mz = z + 0.055;
  o.rod([[-0.06, 0.25, 0.09, 0.013], [-0.16, 0.185, 0.115, 0.014], [-0.32, 0.2, mz - 0.01, 0.016], [-0.42, 0.235, mz, 0.022]], M.steel, { sides: 8, bend: 12, cap: false });
  o.rod([[-0.39, 0.225, mz, m * 0.5], [-0.45, 0.24, mz, m * 0.92], [hx + 0.02, 0.272, mz + 0.012, m], [hx - 0.24, 0.345, mz + 0.022, m * 1.02], [hx - 0.275, 0.355, mz + 0.023, m * 0.8]], M.black, { sides: 18, bend: 14 });
  if (full) {
    const from = o.mark;
    o.rod([[-0.45, 0.24, mz, m * 0.92 + 0.008], [hx + 0.02, 0.272, mz + 0.012, m + 0.008], [hx - 0.2, 0.333, mz + 0.02, m * 1.02 + 0.007]], M.steel, { sides: 22, bend: 18, cap: false });
    const guard = outline([[-0.47, 0.262], [hx, 0.302], [hx - 0.18, 0.352], [hx - 0.17, 0.3], [hx, 0.252], [-0.46, 0.232]], 0.012);
    o.cut(from, (x, y, zz) => -Math.max(guard(x, y), mz - zz), null);
    o.rod([[hx - 0.27, 0.354, mz + 0.023, 0.017], [hx - 0.3, 0.362, mz + 0.024, 0.017]], M.steel, { sides: 10 });
  }
  // the shock absorber and its spring
  for (const side of s.tunnel ? [-1, 1] : [-1]) {
    const zz = side * (z + (side < 0 ? 0.035 : 0.004)), a = [hx + 0.03, 0.37], b = [hx + 0.11, 0.62];
    o.rod([[...a, zz, 0.011], [...b, zz, 0.011]], M.alloy, { sides: 8 });
    if (full) o.rod(span(0, 1, 90).map(t => { const q = t * Math.PI * 2 * 8; return [mix(a[0], b[0], 0.18 + t * 0.7) + Math.cos(q) * 0.023, mix(a[1], b[1], 0.18 + t * 0.7), zz + Math.sin(q) * 0.023, 0.0045]; }), M.spring, { sides: 5 });
    else o.rod([[mix(a[0], b[0], 0.15), mix(a[1], b[1], 0.15), zz, 0.024], [mix(a[0], b[0], 0.88), mix(a[1], b[1], 0.88), zz, 0.024]], M.spring, { sides: 8 });
  }
  // the mudguard hanging from the tail, the plate on it, a lamp each side
  const end = s.cowl[s.cowl.length - 2][0], ty = s.cowl[s.cowl.length - 2][3][1];
  plate(o, [end[0] - 0.118, ty - 0.185], 0.235, 0.1, 0.032);
  o.box(end[0] - 0.084, end[0] - 0.05, ty - 0.225, ty - 0.14, -0.04, 0.04, M.black);
  for (const side of [-1, 1]) {
    o.net([[[end[0] + 0.2, ty - 0.04, 0], [end[0] + 0.2, ty - 0.045, side * 0.065], [end[0] + 0.21, ty - 0.08, side * 0.075]], [[end[0] + 0.02, ty - 0.03, 0], [end[0] + 0.02, ty - 0.035, side * 0.055], [end[0] + 0.03, ty - 0.06, side * 0.065]], [[end[0] - 0.05, ty - 0.12, 0], [end[0] - 0.05, ty - 0.12, side * 0.06], [end[0] - 0.035, ty - 0.12, side * 0.072]], [[end[0] - 0.09, ty - 0.27, 0], [end[0] - 0.09, ty - 0.27, side * 0.055], [end[0] - 0.075, ty - 0.27, side * 0.066]]], 8, 4, M.black, { from: [end[0] + 0.3, ty - 0.4, 0] });
    o.rod([[end[0] - 0.01, ty - 0.055, side * 0.05, 0.008], [end[0] - 0.02, ty - 0.055, side * 0.1, 0.007]], M.black, { sides: 6 });
    o.lump([end[0] - 0.022, ty - 0.055, side * 0.115], [0.02, 0.017, 0.03], M.amber, { square: 0.7, nv: 10 });
  }
  o.bone = 4;
  o.rod([[-0.1, 0.225, -0.1, 0.011], [-0.13, 0.03, -0.215, 0.01], [-0.15, 0.012, -0.235, 0.016, 0.02]], M.dark, { sides: 7 });
  o.bone = 0;
}

// Letters and figures, three across and five down, one number a row.
const TYPE = { D: [6, 5, 5, 5, 6], K: [5, 5, 6, 5, 5], M: [5, 7, 7, 5, 5], C: [7, 4, 4, 4, 7], 0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [7, 1, 7, 4, 7], 3: [7, 1, 3, 1, 7], 4: [5, 5, 7, 1, 1], 5: [7, 4, 7, 1, 7], 6: [7, 4, 7, 5, 7], 7: [7, 1, 2, 2, 2], 8: [7, 5, 7, 5, 7], 9: [7, 5, 7, 1, 7] };

/// A registration plate leaning back at (x, y): `wide` across, `high`, `lean` from bottom to top. Its number starts with
/// a nought, as no real one does.
export function plate(o, [x, y], wide, high, lean = 0) {
  const n = [-0.95, 0.3, 0], at = (u, v, d = 0) => [x - d + lean * v, y + (v - 0.5) * high, (u - 0.5) * wide, ...n];
  const patch = (u0, u1, v0, v1, d, m) => { o.tri(at(u0, v0, d), at(u1, v0, d), at(u1, v1, d), m); o.tri(at(u0, v0, d), at(u1, v1, d), at(u0, v1, d), m); };
  patch(0, 1, 0, 1, 0.004, M.plate);
  if (o.q) return;
  const text = 'DK 0' + (100 + (Math.round(wide * 1e4 + y * 1e4 + o.t.length) % 899)) + ' MC', cell = 0.84 / (text.length * 4 - 1);
  [...text].forEach((c, i) => (TYPE[c] || []).forEach((row, r) => {
    for (let k = 0; k < 3; k++) {
      if (!(row & (4 >> k))) continue;
      let e = k; while (e < 2 && row & (4 >> (e + 1))) e++;
      const u = 0.08 + (i * 4 + k) * cell, v = 0.8 - r * 0.12;
      patch(u, u + (e - k + 1) * cell, v - 0.12, v, 0.0052, M.dark);
      k = e;
    }
  }));
}

/// One scooter, whole. `q`: 0 at arm's length, 1 across the street, 2 far away.
export function makeScooter(name, q = 0) {
  const s = SCOOTERS[name], o = new Form(q);
  bodywork(o, s); steering(o, s); machinery(o, s);
  return o;
}
