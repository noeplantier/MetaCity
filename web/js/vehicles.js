// The shapes of everything that moves. Each comes twice: detailed for what stands close to the
// visitor, and simple for the hundreds further off. Metres, +x forward, +y up, +z to the right.
//
// Part numbers (materials, see MOVER_FS): 0 paint, 1 glass, 2 black trim and tyres, 3 headlight,
// 4 white, 5 skin, 6 tail light, 7 aluminium, 8 hair, 9 trousers, 10 lit sign, 11 sleeve,
// 12 hand, 13 shoe, 16 jacket, 17 wood, 18 foam, 19 signal lens (lit in the colour it is given).

import { triangle, quad, block, brick, beam, drum, loft, wheel, wheels, lights } from './shapes.js';

const both = draw => { draw(-1); draw(1); };
/// A thin panel lying on one flank, at z = `z`.
const panel = (out, x0, x1, y0, y1, z, part) => brick(out, x0, x1, y0, y1, z - 0.006, z + 0.006, part);

// --------------------------------------------------------------------------- road vehicles

/// Saloons, hatchbacks and tall cabs differ only in their profile.
const PROFILES = {
  car: {
    body: [[-2.25, 0.42, 0.88, 0.8, 0.76], [-2.12, 0.34, 0.99, 0.88, 0.82], [-1.35, 0.32, 1.01, 0.9, 0.84],
           [0.95, 0.32, 0.98, 0.9, 0.84], [1.9, 0.32, 0.86, 0.89, 0.8], [2.18, 0.36, 0.77, 0.84, 0.74], [2.25, 0.44, 0.67, 0.78, 0.7]],
    glass: [[-1.58, 0.98, 1.0, 0.8, 0.78], [-0.95, 0.98, 1.46, 0.81, 0.66], [0.2, 0.98, 1.47, 0.81, 0.66], [1.05, 0.96, 0.99, 0.8, 0.78]],
    roof: [-0.95, 0.22, 1.455, 1.51, 0.665],
    pillars: [[[1.04, 0.98, 0.81], [0.2, 1.48, 0.665], 0.07, 0], [[-0.35, 0.98, 0.815], [-0.37, 1.47, 0.675], 0.09, 2],
              [[-1.55, 0.99, 0.8], [-0.96, 1.47, 0.665], 0.15, 0]],
    axles: [-1.42, 1.42], tyre: 0.66, nose: 2.25, tail: -2.25,
  },
  suv: {
    body: [[-2.12, 0.5, 1.06, 0.84, 0.8], [-2.0, 0.38, 1.12, 0.92, 0.86], [0.95, 0.38, 1.1, 0.92, 0.86],
           [1.85, 0.38, 0.99, 0.9, 0.82], [2.16, 0.48, 0.84, 0.83, 0.74]],
    glass: [[-2.04, 1.1, 1.14, 0.84, 0.82], [-1.86, 1.1, 1.68, 0.84, 0.72], [0.26, 1.1, 1.7, 0.84, 0.72], [1.04, 1.08, 1.12, 0.84, 0.82]],
    roof: [-1.86, 0.28, 1.685, 1.75, 0.725],
    pillars: [[[1.03, 1.1, 0.845], [0.27, 1.71, 0.725], 0.08, 0], [[-0.2, 1.1, 0.85], [-0.22, 1.7, 0.73], 0.09, 2],
              [[-1.15, 1.1, 0.85], [-1.15, 1.7, 0.73], 0.09, 2], [[-2.0, 1.12, 0.84], [-1.86, 1.69, 0.725], 0.14, 0]],
    axles: [-1.38, 1.38], tyre: 0.74, nose: 2.16, tail: -2.12, rails: true,
  },
  cab: {
    body: [[-2.2, 0.5, 1.0, 0.82, 0.8], [-2.05, 0.38, 1.09, 0.9, 0.86], [1.0, 0.38, 1.07, 0.9, 0.86],
           [1.8, 0.38, 0.97, 0.88, 0.8], [2.2, 0.46, 0.8, 0.78, 0.68]],
    glass: [[-2.02, 1.06, 1.1, 0.84, 0.82], [-1.76, 1.06, 1.76, 0.84, 0.72], [0.36, 1.06, 1.8, 0.84, 0.72], [1.12, 1.04, 1.1, 0.84, 0.82]],
    roof: [-1.76, 0.38, 1.77, 1.9, 0.72],
    pillars: [[[1.1, 1.06, 0.845], [0.36, 1.8, 0.725], 0.09, 0], [[-0.4, 1.06, 0.85], [-0.42, 1.79, 0.73], 0.11, 2],
              [[-1.99, 1.08, 0.84], [-1.76, 1.77, 0.725], 0.2, 0]],
    axles: [-1.45, 1.45], tyre: 0.68, nose: 2.2, tail: -2.2,
  },
};

function saloon(kind, sign) {
  const p = PROFILES[kind], out = [];
  loft(out, p.body, 0);
  loft(out, p.glass, 1);
  const [rear, front, low, high, half] = p.roof;
  loft(out, [[rear, low, high - 0.02, half, half * 0.86], [(rear + front) / 2, low, high, half, half * 0.9],
             [front, low, high - 0.025, half, half * 0.86]], 0);
  both(s => {
    for (const [from, to, width, part] of p.pillars) {
      beam(out, [from[0], from[1], from[2] * s], [to[0], to[1], to[2] * s], width, part);
    }
    for (const x of p.axles) panel(out, x - 0.45, x + 0.45, 0.32, p.tyre + 0.08, 0.905 * s, 2);      // wheel arch
    panel(out, p.axles[0] + 0.45, p.axles[1] - 0.45, 0.31, 0.43, 0.902 * s, 2);                        // sill
    panel(out, -0.36, -0.345, 0.45, 0.98, 0.905 * s, 2);                                             // door gap
    panel(out, -0.18, 0.02, 0.82, 0.87, 0.91 * s, 7);                                                 // handle
    brick(out, 0.86, 1.02, 0.98, 1.12, 0.99 * s - 0.09, 0.99 * s + 0.09, 0);                          // mirror
    brick(out, p.nose - 0.05, p.nose + 0.02, 0.66, 0.76, 0.52 * s - 0.15, 0.52 * s + 0.15, 3);
    brick(out, p.tail - 0.02, p.tail + 0.05, 0.75, 0.89, 0.54 * s - 0.17, 0.54 * s + 0.17, 6);
    if (p.rails) beam(out, [-1.6, 1.8, 0.62 * s], [0.0, 1.8, 0.62 * s], 0.05, 7);
  });
  brick(out, p.nose - 0.03, p.nose + 0.02, 0.46, 0.6, -0.36, 0.36, 2);                               // grille
  brick(out, p.nose - 0.01, p.nose + 0.03, 0.45, 0.55, -0.22, 0.22, 4);                              // plates
  brick(out, p.tail - 0.03, p.tail + 0.01, 0.62, 0.73, -0.24, 0.24, 4);
  brick(out, p.nose - 0.14, p.nose, 0.32, 0.46, -0.8, 0.8, 2);                                       // bumpers
  brick(out, p.tail, p.tail + 0.16, 0.34, 0.5, -0.82, 0.82, 2);
  wheels(out, p.axles, 0.82, p.tyre);
  if (sign) brick(out, -0.55, -0.15, high - 0.01, high + 0.17, -0.28, 0.28, 10);
  return out;
}

function van() {
  const out = [];
  loft(out, [[-2.4, 0.45, 2.15, 0.95, 0.9], [-2.3, 0.38, 2.22, 0.96, 0.92], [1.15, 0.38, 2.22, 0.96, 0.92], [1.75, 0.38, 2.05, 0.96, 0.9]], 0);
  loft(out, [[1.75, 0.38, 1.32, 0.96, 0.94], [2.34, 0.42, 1.16, 0.93, 0.85], [2.46, 0.52, 0.96, 0.86, 0.78]], 0);
  quad(out, [1.77, 2.0, -0.87], [1.77, 2.0, 0.87], [2.3, 1.19, 0.84], [2.3, 1.19, -0.84], 1);          // windscreen
  both(s => {
    quad(out, [1.0, 1.28, 0.968 * s], [1.76, 1.28, 0.968 * s], [1.76, 1.95, 0.93 * s], [1.0, 1.98, 0.935 * s], 1);
    beam(out, [1.76, 2.04, 0.9 * s], [2.34, 1.17, 0.85 * s], 0.08, 0);
    panel(out, 0.18, 0.2, 0.55, 2.05, 0.965 * s, 2);                                                  // sliding door
    panel(out, -2.3, 2.3, 0.38, 0.62, 0.968 * s, 2);
    brick(out, 1.78, 1.96, 1.2, 1.56, 1.07 * s - 0.08, 1.07 * s + 0.08, 2);
    brick(out, 2.42, 2.48, 0.72, 0.86, 0.62 * s - 0.14, 0.62 * s + 0.14, 3);
    brick(out, -2.42, -2.36, 0.7, 1.15, 0.82 * s - 0.08, 0.82 * s + 0.08, 6);
  });
  brick(out, -2.42, -2.4, 0.55, 2.05, -0.01, 0.01, 2);
  brick(out, 2.4, 2.47, 0.52, 0.66, -0.4, 0.4, 2);
  wheels(out, [-1.55, 1.6], 0.87, 0.72);
  return out;
}

/// `kerb`: which side the doors are on (-1 the left, for left-hand traffic).
function bus(kerb) {
  const out = [];
  brick(out, -5.5, 5.35, 0.45, 1.25, -1.27, 1.27, 0);
  brick(out, -5.47, 5.37, 1.25, 2.62, -1.245, 1.245, 1);
  loft(out, [[-5.5, 2.62, 2.98, 1.27, 1.18], [-5.3, 2.62, 3.08, 1.27, 1.2], [5.15, 2.62, 3.08, 1.27, 1.2], [5.37, 2.62, 2.96, 1.27, 1.16]], 0);
  both(s => {
    for (let x = -5.45; x <= 5.4; x += 1.35) panel(out, x - 0.05, x + 0.05, 1.25, 2.62, 1.268 * s, 0);
    panel(out, -5.5, 5.35, 0.98, 1.12, 1.276 * s, 4);
    brick(out, 4.9, 5.05, 1.9, 2.4, 1.5 * s - 0.06, 1.5 * s + 0.06, 2);                                // mirrors
    beam(out, [5.2, 2.55, 1.25 * s], [4.98, 2.4, 1.5 * s], 0.04, 2);
    brick(out, 5.34, 5.4, 0.68, 0.86, 0.9 * s - 0.18, 0.9 * s + 0.18, 3);
    brick(out, -5.54, -5.48, 0.8, 1.2, 1.0 * s - 0.1, 1.0 * s + 0.1, 6);
  });
  for (const [x0, x1] of [[3.55, 4.75], [-1.35, -0.15]]) {                                            // doors
    panel(out, x0, x1, 0.48, 2.6, 1.282 * kerb, 2);
    panel(out, x0 + 0.08, (x0 + x1) / 2 - 0.03, 0.75, 2.5, 1.292 * kerb, 1);
    panel(out, (x0 + x1) / 2 + 0.03, x1 - 0.08, 0.75, 2.5, 1.292 * kerb, 1);
  }
  brick(out, 5.34, 5.41, 2.68, 2.95, -0.75, 0.75, 10);                                                // destination
  brick(out, -3.1, -0.8, 3.08, 3.34, -0.9, 0.9, 4);                                                   // roof units
  brick(out, 0.9, 2.3, 3.08, 3.24, -0.8, 0.8, 4);
  brick(out, -5.52, -5.46, 1.4, 2.4, -0.8, 0.8, 2);
  wheels(out, [-3.6, 3.6], 1.13, 1.02);
  return out;
}

function decker(kerb) {
  const out = [];
  brick(out, -5.2, 5.18, 0.45, 4.3, -1.24, 1.24, 0);
  loft(out, [[-5.2, 4.3, 4.42, 1.24, 1.05], [-4.4, 4.3, 4.55, 1.24, 1.08], [4.4, 4.3, 4.55, 1.24, 1.08], [5.18, 4.3, 4.42, 1.24, 1.05]], 0);
  both(s => {
    for (const [y0, y1] of [[1.45, 2.35], [3.05, 3.95]]) {
      panel(out, -4.95, 5.0, y0, y1, 1.248 * s, 1);
      for (let x = -4.95; x <= 5.05; x += 1.24) panel(out, x - 0.055, x + 0.055, y0, y1, 1.256 * s, 0);
    }
    panel(out, -5.2, 5.18, 2.55, 2.72, 1.25 * s, 4);
    for (const x of [-3.4, 3.45]) panel(out, x - 0.66, x + 0.66, 0.45, 1.18, 1.252 * s, 2);
    brick(out, 5.17, 5.24, 0.72, 0.9, 0.85 * s - 0.16, 0.85 * s + 0.16, 3);
    brick(out, -5.26, -5.19, 0.8, 1.15, 0.95 * s - 0.1, 0.95 * s + 0.1, 6);
  });
  brick(out, 5.16, 5.22, 1.45, 2.3, -1.12, 1.12, 1);                                                  // windscreens
  brick(out, 5.16, 5.22, 3.05, 3.92, -1.12, 1.12, 1);
  brick(out, 5.17, 5.24, 2.38, 2.95, -0.8, 0.8, 2);                                                   // blind
  brick(out, 5.23, 5.25, 2.55, 2.82, -0.55, 0.55, 10);
  brick(out, -5.22, -5.18, 3.05, 3.9, -1.0, 1.0, 1);
  panel(out, -5.15, -4.05, 0.48, 2.35, 1.262 * kerb, 2);                                              // platform
  panel(out, 3.9, 4.95, 0.5, 2.3, 1.262 * kerb, 1);
  wheels(out, [-3.4, 3.45], 1.12, 1.05);
  return out;
}

function scooter() {
  const out = [];
  wheel(out, -0.64, 0, 0.26, 0.13, [-1, 1]);
  wheel(out, 0.66, 0, 0.26, 0.11, [-1, 1]);
  loft(out, [[-0.8, 0.52, 0.76, 0.1, 0.12], [-0.55, 0.42, 0.84, 0.19, 0.19], [-0.08, 0.38, 0.78, 0.19, 0.17], [0.04, 0.34, 0.46, 0.18, 0.18]], 0);
  brick(out, 0.0, 0.46, 0.32, 0.4, -0.18, 0.18, 2);                                                   // footboard
  loft(out, [[0.44, 0.34, 0.98, 0.2, 0.13], [0.56, 0.46, 1.04, 0.17, 0.1]], 0);                       // front shield
  brick(out, -0.62, 0.02, 0.78, 0.86, -0.14, 0.14, 2);                                                // seat
  beam(out, [0.68, 0.27, 0], [0.52, 1.02, 0], 0.07, 7);
  beam(out, [0.5, 1.07, -0.34], [0.5, 1.07, 0.34], 0.045, 2);
  brick(out, 0.55, 0.62, 0.9, 1.01, -0.08, 0.08, 3);
  brick(out, -0.83, -0.79, 0.66, 0.75, -0.08, 0.08, 6);
  // the rider
  brick(out, -0.42, -0.16, 0.84, 0.99, -0.16, 0.16, 9);
  block(out, 0.95, [-0.42, -0.18, -0.17, 0.17], 1.46, [-0.28, -0.02, -0.21, 0.21], 16);
  both(s => {
    beam(out, [-0.28, 0.9, 0.1 * s], [0.15, 0.86, 0.14 * s], 0.14, 9);
    beam(out, [0.15, 0.86, 0.14 * s], [0.25, 0.42, 0.14 * s], 0.11, 9);
    brick(out, 0.19, 0.38, 0.39, 0.47, 0.14 * s - 0.05, 0.14 * s + 0.05, 13);
    beam(out, [-0.14, 1.39, 0.22 * s], [0.2, 1.18, 0.27 * s], 0.095, 16);
    beam(out, [0.2, 1.18, 0.27 * s], [0.49, 1.08, 0.3 * s], 0.075, 12);
  });
  drum(out, -0.11, 1.44, 1.53, 0, 0.05, 0.05, 5, 6);
  drum(out, -0.1, 1.5, 1.62, 0, 0.085, 0.1, 5, 8);
  drum(out, -0.11, 1.6, 1.71, 0, 0.142, 0.13, 0, 8);                                                  // helmet
  drum(out, -0.11, 1.71, 1.77, 0, 0.13, 0.07, 0, 8);
  brick(out, -0.02, 0.04, 1.6, 1.67, -0.09, 0.09, 2);
  return out;
}

// --------------------------------------------------------------------------- people

/// A walker; `long` gives the other silhouette: a long coat, a backpack, longer hair.
function walker(long) {
  const out = [];
  both(s => {
    beam(out, [0, 0.88, 0.1 * s], [0, 0.07, 0.11 * s], 0.14, 9);
    brick(out, -0.08, 0.17, 0, 0.08, 0.11 * s - 0.065, 0.11 * s + 0.065, 13);
    beam(out, [0, 1.43, 0.265 * s], [-0.01, 1.11, 0.3 * s], 0.095, 11);
    beam(out, [-0.01, 1.11, 0.3 * s], [0.03, 0.85, 0.305 * s], 0.075, 11);
    brick(out, 0.0, 0.07, 0.77, 0.85, 0.305 * s - 0.03, 0.305 * s + 0.03, 12);
  });
  brick(out, -0.11, 0.11, 0.84, 0.97, -0.18, 0.18, 9);
  block(out, 0.95, [-0.11, 0.11, -0.18, 0.18], 1.44, [-0.12, 0.13, -0.23, 0.23], 0);
  block(out, 1.44, [-0.12, 0.13, -0.23, 0.23], 1.5, [-0.08, 0.08, -0.13, 0.13], 0);
  drum(out, 0, 1.48, 1.57, 0, 0.048, 0.048, 5, 6);
  drum(out, 0.005, 1.55, 1.66, 0, 0.08, 0.108, 5, 8);
  drum(out, 0.005, 1.66, 1.73, 0, 0.108, 0.09, 5, 8);
  drum(out, -0.015, 1.69, 1.79, 0, 0.116, 0.06, 8, 8);                                                // hair
  brick(out, -0.125, -0.05, long ? 1.46 : 1.57, 1.71, -0.095, 0.095, 8);
  if (long) {
    block(out, 0.55, [-0.14, 0.14, -0.22, 0.22], 0.97, [-0.115, 0.115, -0.185, 0.185], 0);             // coat
    block(out, 1.02, [-0.25, -0.11, -0.15, 0.15], 1.42, [-0.23, -0.11, -0.13, 0.13], 16);              // backpack
  }
  return out;
}

// --------------------------------------------------------------------------- rail and water

function coach() {
  const out = [];
  brick(out, -10.0, 10.0, 1.0, 3.5, -1.45, 1.45, 7);
  loft(out, [[-10.0, 3.5, 3.72, 1.45, 1.05], [-9.6, 3.5, 3.88, 1.45, 1.1], [9.6, 3.5, 3.88, 1.45, 1.1], [10.0, 3.5, 3.72, 1.45, 1.05]], 4);
  both(s => {
    panel(out, -10.01, 10.01, 1.55, 1.92, 1.458 * s, 0);
    panel(out, -10.01, 10.01, 3.28, 3.42, 1.458 * s, 0);
    for (const x of [-4.4, 0, 4.4]) {
      panel(out, x - 1.15, x + 1.15, 2.1, 3.05, 1.462 * s, 1);
      panel(out, x - 0.03, x + 0.03, 2.1, 3.05, 1.47 * s, 7);
    }
    panel(out, -9.6, -8.6, 2.1, 3.05, 1.462 * s, 1);
    panel(out, 8.6, 9.6, 2.1, 3.05, 1.462 * s, 1);
    for (const x of [-7.3, -2.2, 2.2, 7.3]) {                                                          // doors
      panel(out, x - 0.66, x + 0.66, 1.08, 3.12, 1.466 * s, 2);
      panel(out, x - 0.56, x - 0.05, 1.15, 3.02, 1.474 * s, 7);
      panel(out, x + 0.05, x + 0.56, 1.15, 3.02, 1.474 * s, 7);
      panel(out, x - 0.48, x - 0.13, 2.1, 2.9, 1.482 * s, 1);
      panel(out, x + 0.13, x + 0.48, 2.1, 2.9, 1.482 * s, 1);
    }
  });
  for (const end of [-1, 1]) {
    brick(out, 10.0 * end - 0.02, 10.0 * end + 0.02, 2.15, 3.15, -1.2, 1.2, 1);
    brick(out, 10.12 * end - 0.13, 10.12 * end + 0.13, 1.15, 3.0, -0.6, 0.6, 2);
  }
  for (const x of [-7.2, 7.2]) {
    brick(out, x - 1.4, x + 1.4, 0.5, 0.98, -0.95, 0.95, 2);
    for (const axle of [-0.9, 0.9]) both(s => wheel(out, x + axle, 0.76 * s, 0.43, 0.14, [s]));
  }
  brick(out, -3.5, 3.5, 0.55, 1.0, -1.2, 1.2, 2);                                                     // underfloor
  brick(out, -2.0, 2.0, 3.86, 4.02, -0.8, 0.8, 7);
  return out;
}

/// Two white streaks spreading behind a boat.
function wake(out, stern, spread, length) {
  both(s => quad(out, [stern, 0.04, 0.3 * s], [stern - length, 0.04, spread * s], [stern - length, 0.04, (spread + 0.7) * s],
                 [stern, 0.04, 0.9 * s], 18));
}

/// Each city's own boat: the Paris and London sightseeing launch, New York's ferry, Tokyo's glazed
/// water bus and Bali's outrigger.
function boat(city) {
  const out = [];
  if (city === 'denpasar') {
    loft(out, [[-3.6, 0.45, 0.85, 0.05, 0.12], [-2.6, 0.05, 0.62, 0.28, 0.42], [2.0, 0.05, 0.62, 0.28, 0.42],
               [3.3, 0.2, 0.75, 0.1, 0.2], [4.1, 0.75, 1.05, 0.02, 0.05]], 0);
    both(s => {
      beam(out, [-2.6, 0.18, 1.9 * s], [2.4, 0.18, 1.9 * s], 0.16, 4);                                 // floats
      for (const x of [-1.6, 1.4]) {
        beam(out, [x, 0.62, 0.3 * s], [x, 0.78, 1.2 * s], 0.09, 17);
        beam(out, [x, 0.78, 1.2 * s], [x, 0.22, 1.9 * s], 0.09, 17);
      }
    });
    beam(out, [0.7, 0.6, 0], [0.7, 3.6, 0], 0.08, 17);
    triangle(out, [0.72, 1.0, 0], [2.9, 1.15, 0], [0.72, 3.5, 0], 4);                                  // sail
    triangle(out, [0.72, 1.0, 0], [0.72, 3.5, 0], [2.9, 1.15, 0], 4);
    block(out, 0.62, [-1.6, -1.25, -0.18, 0.18], 1.15, [-1.55, -1.28, -0.2, 0.2], 16);                 // fisher
    drum(out, -1.42, 1.15, 1.4, 0, 0.1, 0.1, 5, 8);
    drum(out, -1.42, 1.36, 1.5, 0, 0.3, 0.05, 17, 10);
    wake(out, -3.2, 2.4, 7);
    return out;
  }
  const ferry = city === 'newyork', glazed = city === 'tokyo';
  const hull = ferry ? 0 : glazed ? 7 : 4;
  loft(out, [[-11, 0.25, 1.45, 1.9, 2.5], [-9, 0.02, 1.45, 2.3, 2.9], [6.5, 0.02, 1.45, 2.3, 2.9],
             [10, 0.2, 1.6, 1.0, 1.9], [11.6, 0.9, 1.7, 0.05, 0.3]], hull, 4);
  both(s => {
    quad(out, [-10.8, 0.75, 2.62 * s], [8.8, 0.75, 2.62 * s], [9.0, 1.05, 2.66 * s], [-10.8, 1.05, 2.72 * s], ferry ? 2 : 0);
    for (let x = -10.5; x <= 8.5; x += 1.9) beam(out, [x, 1.45, 2.75 * s], [x, 2.25, 2.75 * s], 0.06, 7);
    beam(out, [-10.5, 2.25, 2.75 * s], [8.9, 2.25, 2.75 * s], 0.06, 7);
  });
  if (glazed) {
    loft(out, [[-8, 1.45, 2.2, 2.4, 2.3], [-6, 1.45, 3.4, 2.4, 1.5], [4.5, 1.45, 3.4, 2.4, 1.5], [8, 1.45, 2.0, 2.2, 1.9]], 1);
    for (const x of [-5.2, -2.6, 0, 2.6]) loft(out, [[x - 0.07, 3.36, 3.46, 1.56, 1.5], [x + 0.07, 3.36, 3.46, 1.56, 1.5]], 7);
  } else {
    loft(out, [[-8.5, 1.45, 3.0, 2.35, 2.15], [6, 1.45, 3.0, 2.35, 2.15], [7, 1.45, 2.4, 2.1, 1.9]], 1);
    for (let x = -7.6; x < 6; x += 1.7) both(s => beam(out, [x, 1.45, 2.36 * s], [x, 3.0, 2.17 * s], 0.11, hull));
    loft(out, [[-9, 3.0, 3.18, 2.3, 2.2], [6.2, 3.0, 3.18, 2.3, 2.2]], hull, 4);
    if (ferry) {
      loft(out, [[-6, 3.18, 4.5, 1.8, 1.7], [2.5, 3.18, 4.5, 1.8, 1.7]], 1);
      loft(out, [[-6.4, 4.5, 4.68, 1.9, 1.85], [2.9, 4.5, 4.68, 1.9, 1.85]], 0, 4);
    }
    brick(out, 2.0, 4.2, ferry ? 4.68 : 3.18, ferry ? 5.6 : 4.1, -0.9, 0.9, ferry ? 4 : 1);          // wheelhouse
    brick(out, 1.9, 4.3, ferry ? 5.6 : 4.1, ferry ? 5.72 : 4.22, -1.0, 1.0, 0);
  }
  beam(out, [-9.6, 1.45, 0], [-9.6, 3.6, 0], 0.07, 7);                                                // ensign
  quad(out, [-9.62, 2.9, 0], [-10.7, 2.9, 0], [-10.7, 3.55, 0], [-9.62, 3.55, 0], 0);
  wake(out, -10.6, 5.5, 18);
  return out;
}

// --------------------------------------------------------------------------- seen from afar

/// The lit lens of a signal, drawn over its dark one: a small slab facing +x.
function lens() {
  const out = [];
  brick(out, 0, 0.05, -0.11, 0.11, -0.11, 0.11, 19);
  return out;
}

function simple(city) {
  const car = (roof, sign) => {
    const out = [];
    brick(out, -2.05, 2.05, 0.32, 0.9, -0.88, 0.88, 0);
    block(out, 0.9, [-1.5, 0.95, -0.84, 0.84], roof, [-1.1, 0.35, -0.7, 0.7], 1, 0);
    wheels(out, [-1.3, 1.32], 0.8, 0.64);
    lights(out, 2.05, -2.05, 0.62, 0.6);
    if (sign) brick(out, -0.55, -0.15, roof, roof + 0.18, -0.3, 0.3, 10);
    return out;
  };
  const van = [];
  brick(van, -2.35, 2.35, 0.36, 1.25, -0.93, 0.93, 0);
  block(van, 1.25, [-2.35, 2.3, -0.93, 0.93], 2.15, [-2.3, 1.75, -0.86, 0.86], 0, 0, 0);
  block(van, 1.3, [0.9, 2.33, -0.95, 0.95], 1.95, [0.9, 1.93, -0.9, 0.9], 1);
  wheels(van, [-1.55, 1.55], 0.85, 0.68);
  const decker = [];
  brick(decker, -5.2, 5.2, 0.42, 4.4, -1.22, 1.22, 0);
  brick(decker, -5.0, 5.22, 1.45, 2.35, -1.25, 1.25, 1);
  brick(decker, -5.0, 5.22, 3.05, 3.95, -1.25, 1.25, 1);
  brick(decker, -5.24, 5.25, 2.55, 2.75, -1.26, 1.26, 4);
  wheels(decker, [-3.4, 3.5], 1.12, 0.95);
  const bus = [];
  brick(bus, -5.4, 5.4, 0.42, 3.05, -1.22, 1.22, 0);
  brick(bus, -5.2, 5.43, 1.3, 2.6, -1.25, 1.25, 1);
  brick(bus, -2.6, 1.2, 3.05, 3.3, -0.85, 0.85, 4);
  wheels(bus, [-3.6, 3.6], 1.12, 0.95);
  const scooter = [];
  brick(scooter, -0.62, 0.55, 0.34, 0.74, -0.2, 0.2, 0);
  wheels(scooter, [-0.6, 0.62], 0.001, 0.44);
  brick(scooter, -0.3, 0.14, 0.74, 1.4, -0.23, 0.23, 16);
  brick(scooter, -0.24, 0.08, 1.45, 1.74, -0.15, 0.15, 0);
  const person = [];
  brick(person, -0.11, 0.11, 0, 0.86, -0.22, -0.04, 9);
  brick(person, -0.11, 0.11, 0, 0.86, 0.04, 0.22, 9);
  block(person, 0.86, [-0.15, 0.15, -0.23, 0.23], 1.5, [-0.13, 0.13, -0.27, 0.27], 0);
  brick(person, -0.11, 0.11, 1.53, 1.7, -0.11, 0.11, 5);
  brick(person, -0.12, 0.12, 1.68, 1.8, -0.12, 0.12, 8);
  const train = [];
  brick(train, -10.0, 10.0, 0.95, 3.8, -1.45, 1.45, 7);
  brick(train, -9.4, 9.4, 2.15, 3.05, -1.47, 1.47, 1);
  brick(train, -10.02, 10.02, 1.55, 1.95, -1.48, 1.48, 0);
  for (const x of [-7.2, 7.2]) brick(train, x - 1.5, x + 1.5, 0.2, 0.95, -1.15, 1.15, 2);
  const hull = [];
  if (city === 'denpasar') {
    brick(hull, -3.4, 3.6, 0.05, 0.65, -0.4, 0.4, 0);
    for (const s of [-1, 1]) brick(hull, -2.6, 2.4, 0.1, 0.26, 1.82 * s - 0.08, 1.82 * s + 0.08, 4);
    triangle(hull, [0.72, 1.0, 0], [2.9, 1.15, 0], [0.72, 3.5, 0], 4);
    wake(hull, -3.2, 2.4, 7);
  } else {
    brick(hull, -11, 10, 0.05, 1.5, -2.6, 2.6, city === 'newyork' ? 0 : 4);
    brick(hull, -8.5, 6.5, 1.5, 3.1, -2.2, 2.2, 1);
    brick(hull, -9, 6.2, 3.1, 3.3, -2.25, 2.25, city === 'newyork' ? 0 : 4);
    wake(hull, -10.6, 5.5, 18);
  }
  const taxi = city === 'london' || city === 'tokyo' ? car(1.85, true) : car(1.48, true);
  return { car: car(1.48), suv: car(1.72), van, taxi, decker, bus, scooter, person, walker: person, train, boat: hull, lamp: lens() };
}

// half length and half width of each one's shade on the ground
export const SHADE = { car: [2.5, 1.25], suv: [2.5, 1.3], van: [2.8, 1.3], taxi: [2.5, 1.25], decker: [5.7, 1.6], bus: [5.9, 1.6],
                       scooter: [0.95, 0.45], person: [0.42, 0.42], walker: [0.42, 0.42], train: [11.0, 1.9], boat: null, lamp: null };

/// Every kind's {near, far} vertices for a city: its own taxi, boat and side of the road.
export function moverShapes(city) {
  const kerb = ['tokyo', 'london', 'denpasar'].includes(city) ? -1 : 1;
  const tall = city === 'london' || city === 'tokyo';
  const near = { car: saloon('car'), suv: saloon('suv'), van: van(), taxi: saloon(tall ? 'cab' : 'car', true),
                 decker: decker(kerb), bus: bus(kerb), scooter: scooter(), person: walker(false), walker: walker(true),
                 train: coach(), boat: boat(city), lamp: lens() };
  const far = simple(city);
  return Object.fromEntries(Object.keys(near).map(kind => [kind, { near: new Float32Array(near[kind]), far: new Float32Array(far[kind]) }]));
}
