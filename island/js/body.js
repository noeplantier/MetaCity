// A person as one continuous body. Solids (ellipsoids, rods) are blended smoothly into each other as signed distances,
// clothes are shells around them, and the whole is turned into one surface by surface nets: no seams at the shoulder,
// the elbow, the wrist, the hip or the neck. Finer on the face, the hands and the feet than on the rest.
// Same coordinates (metres, standing on y = 0, facing +z) and bones as characters.js: 0 hips, 1 chest, 2 head,
// 3/4 upper arm and forearm on +x, 5/6 on -x, 7/8 thigh and shin on +x, 9/10 on -x, 11/12 feet.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function smin(a, b, k) {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
const smax = (a, b, k) => -smin(-a, -b, k);

/// Distance to an ellipsoid (a close bound, good enough near its surface).
export function ellipsoid(x, y, z, c, r) {
  const px = (x - c[0]) / r[0], py = (y - c[1]) / r[1], pz = (z - c[2]) / r[2];
  const k0 = Math.sqrt(px * px + py * py + pz * pz);
  const qx = px / r[0], qy = py / r[1], qz = pz / r[2], k1 = Math.sqrt(qx * qx + qy * qy + qz * qz);
  return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(r[0], r[1], r[2]);
}

/// Distance to a rod from a to b whose radius goes from ra to rb.
export function rod(x, y, z, a, b, ra, rb) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const t = clamp(((x - a[0]) * bx + (y - a[1]) * by + (z - a[2]) * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  const dx = x - a[0] - bx * t, dy = y - a[1] - by * t, dz = z - a[2] - bz * t;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t);
}

/// Distance to an upright tube of elliptic section, rx and rz as functions of the height, between y0 and y1.
function skirt(x, y, z, y0, y1, rx, rz) {
  const ax = rx(clamp(y, y0, y1)), az = rz(clamp(y, y0, y1));
  const side = (Math.sqrt((x / ax) ** 2 + (z / az) ** 2) - 1) * Math.min(ax, az);
  return Math.max(side, y0 - y, y - y1);
}

// each solid also carries a sphere that holds it, so that far solids can be skipped
const E = (c, r, bone, k = 0.03, group) => ({ f: (x, y, z) => ellipsoid(x, y, z, c, r), bone, k, group, c, rad: Math.max(...r) });
const R = (a, b, ra, rb, bone, k = 0.03, group) => ({
  f: (x, y, z) => rod(x, y, z, a, b, ra, rb), bone, k, group,
  c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], rad: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 + Math.max(ra, rb),
});
const GROUPS = ['trunk', 'arm', 'neck', 'head', 'fore', 'hand', 'leg', 'foot'];
const SPREAD = 0.3;                                  // radians the arms are held out while the body is sculpted

/// Where each eyeball sits (its centre, on +x; the other side mirrors it) and how big it is: the face below is cut
/// round it, and characters.js puts the eyeball there.
export const EYE = { x: 0.031, y: 1.607, z: 0.079, r: 0.012, w: 0.0148 };

/// The heights of the upper and lower lid's edges at `u` from the eye's middle (+ towards its outer corner): an almond
/// whose outer corner sits a little higher.
export function lids(u, woman) {
  const t = clamp(u / EYE.w, -1, 1), b = 1 - t * t;
  return [EYE.y + 0.0004 + 0.0012 * t + (woman ? 0.0052 : 0.0046) * Math.pow(b, 0.7), EYE.y - 0.0006 + 0.0008 * t - 0.0039 * Math.pow(b, 0.9)];
}

/// A face sculpted finely enough for lids, lips, nostrils and ears to show: the one played is seen this close.
/// Proportions of an adult head; nothing taken from anyone's likeness.
function fineFace(parts, cuts, woman) {
  const head = (c, r, k = 0.016, more) => parts.push({ ...E(c, r, 2, k, 'head'), ...more });
  const along = (a, b, ra, rb, k, more) => parts.push({ ...R(a, b, ra, rb, 2, k, 'head'), ...more });
  const cut = (c, r, k) => cuts.push({ f: (x, y, z) => ellipsoid(x, y, z, c, r), k });
  const f = woman ? 0.92 : 1, lip = { paint: 'lip' };
  head([0, 1.622, -0.01], [0.077, 0.097, 0.095]);                                          // the skull
  head([0, 1.64, 0.025], [0.064, 0.052, 0.066], 0.02);                                     // the forehead
  head([0, 1.588, 0.026], [0.055 * f, 0.07, 0.066], 0.018);                                 // the face
  for (const s of [1, -1]) {
    along([s * 0.06, 1.577, -0.014], [s * 0.019 * f, 1.509, 0.064], 0.0135 * f, 0.011, 0.02);   // the jaw, ear to chin
    head([s * 0.047, 1.596, 0.056], [0.018, 0.009, 0.017], 0.016);                          // cheekbones
    head([s * 0.034, 1.57, 0.058], [0.02, 0.018, 0.016], 0.025);                          // cheeks
    head([s * 0.03, 1.627, 0.083], [0.022, woman ? 0.0055 : 0.0068, 0.011], 0.02);          // the brow over each eye
    head([s * EYE.x, EYE.y, EYE.z - 0.0008], [EYE.r + 0.0008, EYE.r + 0.0006, EYE.r + 0.0008], 0.006);   // the lids round the eyeball
    head([s * 0.077, 1.6, -0.008], [0.011, 0.031, 0.02], 0.006);                           // ears, and their lobes
    head([s * 0.0755, 1.574, -0.004], [0.007, 0.008, 0.007], 0.004);
  }
  head([0, 1.51, 0.067], [0.016 * f, 0.015, 0.016], 0.014);                               // the chin
  head([0, 1.553, 0.069], [0.027, 0.023, 0.025], 0.016);                                    // round the mouth
  const n = woman ? 0.9 : 1;                                                               // the nose: a bridge to a round tip, wings either side
  along([0, 1.622, 0.091], [0, 1.585, 0.092 + 0.021 * n], 0.0052, 0.0074 * n, 0.008);
  head([0, 1.5795, 0.089 + 0.022 * n], [0.0076 * n, 0.0072, 0.0078], 0.011);
  for (const s of [1, -1]) head([s * 0.0112 * n, 1.5738, 0.0995], [0.006 * n, 0.0058, 0.0068], 0.009);
  head([0, 1.551, 0.0888], [0.0225, 0.0042, 0.0066], 0.013, lip);                         // lips: a bow on top, fuller below
  head([0, 1.5418, 0.0878], [0.0195, woman ? 0.0058 : 0.005, 0.0074], 0.013, lip);
  for (const s of [1, -1]) {
    // the opening of the eye, an almond whose outer corner sits a little higher; it goes through the lids to the eyeball
    cuts.push({ k: 0.0012, f: (x, y, z) => {
      const u = (x - s * EYE.x) * s, [up, lo] = lids(u, woman);
      return Math.max(y - up, lo - y, Math.abs(u) - EYE.w, EYE.z - 0.002 - z);
    } });
    cut([s * 0.031, 1.6196, 0.0928], [0.0135, 0.0014, 0.006], 0.003);                       // the fold above the upper lid
    cut([s * 0.0072, 1.5682, 0.1085], [0.0032, 0.0022, 0.0045], 0.0015);                    // nostrils
    cut([s * 0.086, 1.598, -0.004], [0.0055, 0.016, 0.0105], 0.003);                        // the hollow of the ear
  }
  cut([0, 1.5463, 0.096], [0.0215, 0.0011, 0.009], 0.001);                                 // where the lips meet
  cut([0, 1.5605, 0.1], [0.0028, 0.0065, 0.0025], 0.002);                                  // the groove under the nose
  cut([0, 1.5305, 0.0935], [0.014, 0.0035, 0.005], 0.004);                                 // the hollow under the lower lip
}

/// The solids of a body, standing at rest, arms down. `look`: build ('man' | 'woman'), slim (1 = average).
/// `face`: sculpt the face finely (the one played).
export function anatomy(look = {}, face = false) {
  const woman = look.body === 'woman', k = look.slim || 1, w = v => v * k;
  const parts = [];
  // trunk: pelvis on the hips, the rest on the chest
  parts.push(E([0, 0.95, -0.006], [w(woman ? 0.15 : 0.138), 0.11, w(0.098)], 0, 0.04, 'trunk'));
  parts.push(E([0, 1.12, 0.008], [w(woman ? 0.112 : 0.12), 0.15, w(0.088)], 1, 0.05, 'trunk'));
  parts.push(E([0, 1.29, 0.0], [w(woman ? 0.128 : 0.138), 0.152, w(0.097)], 1, 0.05, 'trunk'));
  parts.push(E([0, 1.33, -0.03], [w(woman ? 0.118 : 0.126), 0.12, w(0.068)], 1, 0.04, 'trunk'));
  for (const s of [1, -1]) {
    if (woman) parts.push(E([s * 0.054, 1.29, 0.066], [0.056, 0.052, 0.05], 1, 0.035, 'trunk'));
    else parts.push(E([s * 0.056, 1.326, 0.052], [w(0.062), 0.045, 0.032], 1, 0.045, 'trunk'));
    parts.push(R([s * 0.04, 1.44, -0.016], [s * w(0.16), 1.402, -0.006], 0.046, 0.042, 1, 0.04, 'trunk'));     // the slope of the shoulder
    parts.push(E([s * 0.06, 0.915, -0.042], [w(0.068), 0.085, w(0.058)], 0, 0.04, 'trunk'));                    // buttocks
  }
  // neck, then the head and its face
  parts.push(R([0, 1.42, -0.006], [0, 1.5, 0], 0.058, 0.05, 1, 0.03, 'neck'));
  parts.push(R([0, 1.5, 0], [0, 1.575, 0.012], 0.05, woman ? 0.042 : 0.047, 2, 0.03, 'neck'));
  const cuts = [];
  if (face) {
    fineFace(parts, cuts, woman);
    for (const s of [1, -1]) {                                                                                      // the cords of the neck
      parts.push(R([s * 0.058, 1.572, -0.012], [s * 0.036, 1.51, 0.019], 0.011, 0.0115, 2, 0.016, 'neck'));
      parts.push(R([s * 0.036, 1.51, 0.019], [s * 0.014, 1.448, 0.05], 0.0115, 0.012, 1, 0.016, 'neck'));
    }
    if (!woman) parts.push(E([0, 1.505, 0.047], [0.008, 0.012, 0.008], 1, 0.012, 'neck'));
  } else {
  const head = (c, r, k = 0.016) => parts.push(E(c, r, 2, k, 'head'));
  head([0, 1.618, -0.004], [0.077, 0.098, 0.094]);                                     // the skull
  head([0, 1.585, 0.03], [woman ? 0.062 : 0.066, 0.085, 0.072]);                    // the face
  head([0, 1.548, 0.022], [woman ? 0.054 : 0.06, 0.04, 0.07], 0.022);                // the jaw
  head([0, 1.516, 0.068], [woman ? 0.021 : 0.025, 0.02, 0.022], 0.016);              // the chin
  for (const s of [1, -1]) head([s * 0.045, 1.588, 0.07], [0.027, 0.019, 0.025], 0.016);        // cheekbones
  head([0, 1.634, 0.078], [0.058, woman ? 0.01 : 0.013, 0.021], 0.014);              // the brow
  head([0, 1.548, 0.074], [0.032, 0.024, 0.026], 0.014);                             // round the mouth
  parts.push({ ...R([0, 1.63, 0.093], [0, 1.581, woman ? 0.112 : 0.118], 0.0078, woman ? 0.0105 : 0.0122, 2, 0.008, 'head') });     // the nose: a ridge out to a round tip
  for (const s of [1, -1]) {
    parts.push(E([s * 0.0135, 1.5735, 0.103], [0.0095, 0.008, 0.0095], 2, 0.006, 'head'));                           // its wings
    parts.push(E([s * 0.078, 1.6, -0.006], [0.011, 0.03, 0.019], 2, 0.006, 'head'));                               // ears
  }
  for (const s of [1, -1]) {
    cuts.push({ f: (x, y, z) => ellipsoid(x, y, z, [s * 0.0295, 1.608, 0.088], [0.0165, 0.0118, 0.0135]), k: 0.005 });   // eye sockets
    cuts.push({ f: (x, y, z) => ellipsoid(x, y, z, [s * 0.088, 1.602, -0.002], [0.006, 0.018, 0.011]), k: 0.004 });     // the hollow of the ear
  }
  }
  // arms hang down; only near the shoulder do they melt into the trunk. They are sculpted held a little out (SPREAD),
  // so that an arm never grows into the side it hangs by, and swung back afterwards.
  const armFrom = parts.length;
  for (const [s, up, fore] of [[1, 3, 4], [-1, 5, 6]]) {
    const x = d => s * (0.19 * k + d);
    parts.push(E([x(0.004), 1.372, 0], [w(0.046), 0.058, w(0.05)], up, 0.035, 'arm'));                                // the shoulder's round
    parts.push(R([x(0.015), 1.36, 0], [x(0.022), 1.13, 0], w(woman ? 0.04 : 0.044), w(0.035), up, 0.02, 'arm'));
    if (!woman) parts.push(E([x(0.018), 1.25, 0.018], [w(0.035), 0.06, w(0.03)], up, 0.02, 'arm'));                    // biceps
    parts.push(R([x(0.022), 1.11, 0], [x(0.026), 0.862, 0.007], w(0.036), 0.022, fore, 0.025, 'fore'));
    parts.push(E([x(0.024), 1.05, 0.008], [w(0.036), 0.06, w(0.034)], fore, 0.02, 'fore'));
    parts.push(E([x(0.028), 0.818, 0.012], [0.0145, 0.042, 0.034], fore, 0.016, 'hand'));                              // the palm
  }
  for (let i = armFrom; i < parts.length; i++) {
    const p = parts[i], s = Math.sign(p.c[0]), px = s * 0.19 * k, py = 1.38, f = p.f, cs = Math.cos(s * SPREAD), sn = Math.sin(s * SPREAD);
    p.f = (x, y, z) => { const dx = x - px, dy = y - py; return f(px + dx * cs + dy * sn, py - dx * sn + dy * cs, z); };
    const dx = p.c[0] - px, dy = p.c[1] - py;
    p.c = [px + dx * cs - dy * sn, py + dx * sn + dy * cs, p.c[2]];
  }
  // legs and feet; soles flat on the sandal
  for (const [s, thigh, shin, foot] of [[1, 7, 8, 11], [-1, 9, 10, 12]]) {
    const x = s * 0.095 * k;
    parts.push(R([x, 0.92, 0], [x, 0.53, 0.008], w(woman ? 0.084 : 0.078), w(0.055), thigh, 0.03, 'leg'));
    parts.push(E([x, 0.5, 0.02], [0.05, 0.05, 0.05], shin, 0.03, 'leg'));
    parts.push(R([x, 0.49, 0.008], [x, 0.1, -0.006], w(0.05), 0.031, shin, 0.03, 'leg'));
    parts.push(E([x, 0.36, -0.022], [w(0.046), 0.085, w(0.042)], shin, 0.03, 'leg'));                                  // calf
    parts.push(E([x, 0.075, -0.004], [0.03, 0.032, 0.032], foot, 0.02, 'foot'));
    parts.push(R([x, 0.045, -0.03], [s * (0.095 * k + 0.003), 0.03, 0.11], 0.034, 0.027, foot, 0.025, 'foot'));
    parts.push(E([s * (0.095 * k + 0.003), 0.028, 0.124], [0.04, 0.018, 0.03], foot, 0.015, 'foot'));
  }
  if (face) muscles(parts, cuts, woman, k);
  return { parts, cuts, woman, k };
}

/// What shows under the skin of someone seen close: collarbones, the chest and belly of a man, kneecaps, ankles.
function muscles(parts, cuts, woman, k) {
  const w = v => v * k;
  for (const s of [1, -1]) {
    parts.push(R([s * 0.014, 1.436, 0.052], [s * w(0.15), 1.434, 0.012], 0.0065, 0.0065, 1, 0.012, 'trunk'));          // collarbones
    const x = s * 0.095 * k, [shin, foot] = s > 0 ? [8, 11] : [10, 12];
    parts.push(E([x, 0.505, 0.052], [0.024, 0.026, 0.014], shin, 0.014, 'leg'));                                       // the kneecap
    parts.push(E([x - s * 0.012, 0.375, -0.03], [w(woman ? 0.028 : 0.032), 0.07, w(woman ? 0.028 : 0.032)], shin, 0.025, 'leg'));   // the calf's inner head
    for (const d of [0.024, -0.022]) parts.push(E([x + d * s, 0.085, -0.008], [0.009, 0.011, 0.011], foot, 0.008, 'foot'));   // ankle bones
    if (woman) continue;
    parts.push(E([s * w(0.06), 1.318, 0.062], [w(0.058), 0.036, 0.024], 1, 0.022, 'trunk'));                             // the lower edge of the chest
    for (const [y, z] of [[1.212, 0.08], [1.158, 0.087], [1.104, 0.09]]) parts.push(E([s * w(0.021), y, z], [w(0.019), 0.022, 0.011], 1, 0.014, 'trunk'));   // the belly
    cuts.push({ f: (px, py, pz) => rod(px, py, pz, [s * w(0.1), 1.03, 0.07], [s * w(0.035), 0.92, 0.09], 0.004, 0.004), k: 0.008 });   // the line from hip to groin
  }
  if (!woman) cuts.push({ f: (x, y, z) => ellipsoid(x, y, z, [0, 1.17, 0.1], [0.0032, 0.085, 0.014]), k: 0.006 });       // down the middle of the belly
}

/// What someone wears over that body, as shells: { f(x, y, z, groups), mat, colour, wrap }. `wrap` cloth hangs from the
/// hips and swings with the legs (the sarong), the rest follows the body.
export function clothes(body, look) {
  const { k } = body, out = [];
  const neck = (x, z) => 1.465 - (z > 0.02 ? 0.085 * Math.max(0, 1 - Math.abs(x) / 0.07) : 0);
  if (look.top) {
    const long = look.top.sleeve || 1.19;                    // where the sleeve ends, as a height on the arm
    // a loose shirt hangs from the shoulders: its own smooth shape, not every muscle under it
    const ys = [0.9, 1.06, 1.14, 1.23, 1.31, 1.37, 1.415, 1.448, 1.47];
    const rxs = look.top.width || [0.146, 0.146, 0.15, 0.158, 0.165, 0.166, 0.15, 0.1, 0.06], rzs = [0.108, 0.104, 0.106, 0.112, 0.112, 0.104, 0.09, 0.07, 0.058];
    const lerp = (list, y) => { const t = clamp(y, ys[0], ys[ys.length - 1]); let i = 0; while (i < ys.length - 2 && t > ys[i + 1]) i++; const f = (t - ys[i]) / (ys[i + 1] - ys[i]); return list[i] + (list[i + 1] - list[i]) * f * f * (3 - 2 * f); };
    out.push({
      f: (x, y, z, g) => {
        const tube = (Math.sqrt((x / (lerp(rxs, y) * k)) ** 2 + ((z + 0.004) / (lerp(rzs, y) * k)) ** 2) - 1) * 0.1 * k;
        const sleeves = g.arm - 0.012, under = g.trunk - 0.011;              // never inside the body it covers
        const sd = Math.sign(x) || 1, dx = x - sd * 0.19 * k, dy = y - 1.38, along = 1.38 - dx * Math.sin(sd * SPREAD) + dy * Math.cos(sd * SPREAD);   // height on the arm held down
        return Math.max(smin(smin(tube, under, 0.03), sleeves, 0.04), Math.max(look.top.from - y, y - neck(x, z), Math.abs(x) > 0.15 * k ? long - along : -1));
      },
      mat: look.top.mat, colour: look.top.colour,
    });
  }
  if (look.pants) {                                  // shorts or trousers: round each leg, up to the waist
    const { y0, y1 } = look.pants;
    out.push({ f: (x, y, z, g) => Math.max(Math.min(g.leg, g.trunk) - 0.012, y0 - y, y - y1), mat: look.pants.mat, colour: look.pants.colour });
  }
  for (const layer of look.wraps || []) {
    out.push({
      // the cloth's own fall (from the height `falls`, where it is cut close above), and never less than what it covers
      f: (x, y, z, g) => Math.min(skirt(x, y, z, layer.y0, layer.falls ?? layer.y1, h => (layer.rx + 0.012 * Math.sin(clamp((h - 0.5) / 0.5, 0, 1) * Math.PI)) * k + layer.more, () => layer.rz * k + layer.more),
        Math.max(Math.min(g.trunk, g.leg) - 0.009 - layer.more, layer.y0 - y, y - layer.y1)),
      mat: layer.mat, colour: layer.colour, wrap: true,
    });
  }
  return out;
}

/// May a point of solid a also follow the bone of solid b? Limbs only along themselves, and into the trunk only at their
/// own joint (the shoulder, the hip); never one side into the other.
const CHAIN = { trunk: ['trunk', 'neck', 'arm', 'leg'], neck: ['neck', 'trunk', 'head'], head: ['head', 'neck'], arm: ['arm', 'trunk', 'fore'], fore: ['fore', 'arm', 'hand'], hand: ['hand', 'fore'], leg: ['leg', 'trunk', 'foot'], foot: ['foot', 'leg'] };
function joined(a, b, y) {
  if (!CHAIN[a.group]?.includes(b.group)) return false;
  const limb = g => g === 'arm' || g === 'fore' || g === 'hand' || g === 'leg' || g === 'foot';
  if (limb(a.group) && limb(b.group) && Math.sign(a.c[0]) !== Math.sign(b.c[0])) return false;
  const arms = a.group === 'arm' || b.group === 'arm', legs = a.group === 'leg' || b.group === 'leg';
  if ((a.group === 'trunk' || b.group === 'trunk') && arms) return y > 1.3;
  if ((a.group === 'trunk' || b.group === 'trunk') && legs) return y > 0.84;
  return true;
}

/// The surface, as the arrays of characters.js's Shape: 13 floats a vertex (position, normal, colour, material, bone,
/// other bone, its weight). `fine(x, y, z)` says where to keep every cell; elsewhere cells are merged `coarse` at a time.
export function sculpt(body, wear, { cell = 0.005, coarse = 3, fine, skinColour, skinMat, box, lip, beard, shade = false }) {
  const { parts, cuts } = body;
  const gi = parts.map(p => GROUPS.indexOf(p.group)), gv = new Float64Array(GROUPS.length);
  const groups = {};
  const army = parts.map(p => p.group === 'arm' || p.group === 'fore' || p.group === 'hand');
  const all = parts.map((_, i) => i);
  const field = (x, y, z, out, list = all) => {
    gv.fill(1e9);
    let d = 1e9;
    for (let n = 0; n < list.length; n++) {
      const i = list[n], p = parts[i], ex = x - p.c[0], ey = y - p.c[1], ez = z - p.c[2];
      const kk = army[i] ? (y > 1.3 ? p.k : Math.min(p.k, 0.004 + Math.max(0, Math.abs(x) - 0.16) * 0.5)) : p.k;   // an arm melts into the trunk only near the shoulder
      if (!out && Math.sqrt(ex * ex + ey * ey + ez * ez) - p.rad > d + kk + 0.02) continue;                  // too far to change anything here
      const v = p.f(x, y, z);
      if (out) out[i] = v;
      if (gi[i] >= 0 && v < gv[gi[i]]) gv[gi[i]] = v;
      d = smin(d, v, kk);
    }
    for (const c of cuts) d = smax(d, -c.f(x, y, z), c.k);
    groups.trunk = gv[0]; groups.arm = gv[1]; groups.leg = gv[6];
    let best = d, which = -1;
    for (let i = 0; i < wear.length; i++) {
      const v = wear[i].f(x, y, z, groups);
      if (out) out[parts.length + i] = v;
      if (v < best) { best = v; which = i; }
    }
    if (out) out.which = which;
    return best;
  };

  const [x0, y0, z0, x1, y1, z1] = box, h = cell;
  const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1;
  const at = (i, j, k) => i + nx * (j + ny * k);
  const d = new Float32Array(nx * ny * nz), done = new Uint8Array(nx * ny * nz);
  // a coarse pass first; only near the surface is every corner worked out, and only with the solids close by
  const B = 4, H = h * B, cx = Math.ceil((nx - 1) / B) + 1, cy = Math.ceil((ny - 1) / B) + 1, cz = Math.ceil((nz - 1) / B) + 1;
  const c = new Float32Array(cx * cy * cz), cat = (i, j, k) => i + cx * (j + cy * k);
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) c[cat(i, j, k)] = field(x0 + i * H, y0 + j * H, z0 + k * H);
  const cellAt = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
  const index = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const pos = [], cells = [];
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v8 = new Float32Array(8), half = H * 0.87;
  for (let k = 0; k < cz - 1; k++) for (let j = 0; j < cy - 1; j++) for (let i = 0; i < cx - 1; i++) {
    let near = false;
    for (let n = 0; n < 8; n++) { const v = c[cat(i + (n & 1), j + (n >> 1 & 1), k + (n >> 2))]; if (Math.abs(v) < H * 1.3) near = true; }
    const ii0 = i * B, jj0 = j * B, kk0 = k * B, ii1 = Math.min(ii0 + B, nx - 1), jj1 = Math.min(jj0 + B, ny - 1), kk1 = Math.min(kk0 + B, nz - 1);
    if (!near) continue;                              // no cell here is crossed, and none of these corners is read
    const mx = x0 + (i + 0.5) * H, my = y0 + (j + 0.5) * H, mz = z0 + (k + 0.5) * H, dm = Math.max(0, field(mx, my, mz)) + 2 * half;
    const list = [];
    for (let n = 0; n < parts.length; n++) {
      const p = parts[n];
      if (Math.hypot(mx - p.c[0], my - p.c[1], mz - p.c[2]) - p.rad - half <= dm + p.k + 0.02) list.push(n);
    }
    for (let kk = kk0; kk <= kk1; kk++) for (let jj = jj0; jj <= jj1; jj++) for (let ii = ii0; ii <= ii1; ii++) {
      const n = at(ii, jj, kk);
      if (done[n]) continue;
      d[n] = field(x0 + ii * h, y0 + jj * h, z0 + kk * h, null, list);
      done[n] = 1;
    }
    cells.push(ii0, jj0, kk0, ii1, jj1, kk1);
  }
  // a vertex in each cell the surface crosses, where its edges are cut
  const crossed = [];
  for (let q = 0; q < cells.length; q += 6) for (let k = cells[q + 2]; k < cells[q + 5]; k++) for (let j = cells[q + 1]; j < cells[q + 4]; j++) for (let i = cells[q]; i < cells[q + 3]; i++) {
    let mask = 0;
    for (let n = 0; n < 8; n++) { v8[n] = d[at(i + (n & 1), j + (n >> 1 & 1), k + (n >> 2))]; if (v8[n] < 0) mask |= 1 << n; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, cnt = 0;
    for (const [a, b] of EDGES) {
      if ((v8[a] < 0) === (v8[b] < 0)) continue;
      const t = v8[a] / (v8[a] - v8[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
      cnt++;
    }
    index[cellAt(i, j, k)] = pos.length / 3;
    pos.push(x0 + (i + sx / cnt) * h, y0 + (j + sy / cnt) * h, z0 + (k + sz / cnt) * h);
    crossed.push(i, j, k);
  }
  // a quad across every cut edge: each cell looks at the three edges from its lowest corner
  let tris = [];
  const quad = (a, b, cc, dd, flip) => {
    if (a < 0 || b < 0 || cc < 0 || dd < 0) return;
    if (flip) tris.push(a, cc, b, a, dd, cc); else tris.push(a, b, cc, a, cc, dd);
  };
  for (let q = 0; q < crossed.length; q += 3) {
    const i = crossed[q], j = crossed[q + 1], k = crossed[q + 2], inside = d[at(i, j, k)] < 0;
    if (j > 0 && k > 0 && inside !== (d[at(i + 1, j, k)] < 0)) quad(index[cellAt(i, j - 1, k - 1)], index[cellAt(i, j, k - 1)], index[cellAt(i, j, k)], index[cellAt(i, j - 1, k)], inside);
    if (i > 0 && k > 0 && inside !== (d[at(i, j + 1, k)] < 0)) quad(index[cellAt(i - 1, j, k - 1)], index[cellAt(i - 1, j, k)], index[cellAt(i, j, k)], index[cellAt(i, j, k - 1)], inside);
    if (i > 0 && j > 0 && inside !== (d[at(i, j, k + 1)] < 0)) quad(index[cellAt(i - 1, j - 1, k)], index[cellAt(i, j - 1, k)], index[cellAt(i, j, k)], index[cellAt(i - 1, j, k)], inside);
  }
  // merge cells where nothing fine needs showing
  const C = h * coarse, remap = new Int32Array(pos.length / 3), merged = new Map(), out = [];
  for (let v = 0; v < remap.length; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    if (fine && fine(x, y, z)) { remap[v] = out.length; out.push([x, y, z, 1]); continue; }
    const key = `${Math.floor((x - x0) / C)},${Math.floor((y - y0) / C)},${Math.floor((z - z0) / C)}`;
    let n = merged.get(key);
    if (n === undefined) { n = out.length; merged.set(key, n); out.push([0, 0, 0, 0]); }
    const o = out[n]; o[0] += x; o[1] += y; o[2] += z; o[3]++;
    remap[v] = n;
  }
  const kept = [];
  for (let t = 0; t < tris.length; t += 3) {
    const a = remap[tris[t]], b = remap[tris[t + 1]], cc = remap[tris[t + 2]];
    if (a !== b && b !== cc && a !== cc) kept.push(a, b, cc);
  }
  tris = kept;
  // onto the surface, and the surface's own direction for a normal
  let near = all;
  const grad = (x, y, z) => {                       // four samples on a tetrahedron
    const e = h * 0.4, a = field(x + e, y - e, z - e, null, near), b = field(x - e, y - e, z + e, null, near), c = field(x - e, y + e, z - e, null, near), dd = field(x + e, y + e, z + e, null, near);
    return [a - b - c + dd, -a - b + c + dd, -a + b - c + dd];
  };
  const verts = [], parts_ = new Float32Array(parts.length + wear.length);
  for (const o of out) {
    let x = o[0] / o[3], y = o[1] / o[3], z = o[2] / o[3];
    near = all.filter(n => Math.hypot(x - parts[n].c[0], y - parts[n].c[1], z - parts[n].c[2]) - parts[n].rad < 0.07);
    let g = grad(x, y, z);
    if (o[3] > 1) {                                  // a merged vertex sits inside or outside: back onto the surface
      const v = field(x, y, z, null, near), gg = g[0] * g[0] + g[1] * g[1] + g[2] * g[2], e = h * 0.8;
      if (gg > 1e-14) { const s = v * 4 * e / gg; x -= g[0] * s; y -= g[1] * s; z -= g[2] * s; g = grad(x, y, z); }
    }
    const gl = Math.hypot(...g) || 1;
    field(x, y, z, parts_);
    const which = parts_.which;
    let colour = skinColour, mat = skinMat, bone = 0, other = 0, weight = 0, lipped = false;
    if (which >= 0 && wear[which].wrap) {
      // hangs from the hips and swings with the near thigh, more so lower down, as the old sarong did
      colour = wear[which].colour; mat = wear[which].mat; bone = 0; other = x >= 0 ? 7 : 9;
      weight = Math.max(0, (0.93 - y) / 0.8) * Math.min(1, Math.abs(x) / 0.14) * 0.78;
    } else {
      if (which >= 0) { colour = wear[which].colour; mat = wear[which].mat; }
      // the two bones whose solids are nearest, weighted smoothly; but only along one limb and its own joint, so that
      // an arm hanging by the hip never drags the hip along when it is raised
      const pull = new Map();
      let lo = Infinity, own = 0;
      for (let i = 0; i < parts.length; i++) if (parts_[i] < lo) { lo = parts_[i]; own = i; }
      const mine = parts[own];
      if (which < 0 && lip) {                        // lips fade into the skin over a couple of millimetres
        let near = Infinity;
        for (let i = 0; i < parts.length; i++) if (parts[i].paint === 'lip' && parts_[i] < near) near = parts_[i];
        const f = clamp(1 - (near - lo) / 0.0035, 0, 1) * clamp(1.4 - near / 0.004, 0, 1);
        if (f > 0) { colour = colour.map((c, i) => c + (lip.colour[i] - c) * f); lipped = f > 0.5; }      // the same skin, only its colour (a material changing between two corners would show its seam)
      }
      for (let i = 0; i < parts.length; i++) {
        if (!joined(mine, parts[i], y)) continue;
        const wgt = Math.exp(-(parts_[i] - lo) / 0.018);
        if (wgt > 1e-4) pull.set(parts[i].bone, (pull.get(parts[i].bone) || 0) + wgt);
      }
      const top = [...pull.entries()].sort((p, q) => q[1] - p[1]);
      bone = top[0][0];
      if (top.length > 1) { other = top[1][0]; weight = top[1][1] / (top[0][1] + top[1][1]); } else other = bone;
    }
    let nx = g[0] / gl, ny = g[1] / gl, nz = g[2] / gl;
    // swing the arms back down, as much as the vertex follows them
    const side = b => (b === 3 || b === 4 ? 1 : b === 5 || b === 6 ? -1 : 0);
    const sb = side(bone), so = side(other), along = (sb ? 1 - weight : 0) + (so ? weight : 0), sd = sb || so;
    if (sd && along > 0) {
      const a = -sd * SPREAD * along, cs = Math.cos(a), sn = Math.sin(a), px = sd * 0.19 * (body.k || 1), py = 1.38;
      const dx = x - px, dy = y - py;
      x = px + dx * cs - dy * sn; y = py + dx * sn + dy * cs;
      [nx, ny] = [nx * cs - ny * sn, nx * sn + ny * cs];
    }
    if (shade) {
      // how much of the sky this point sees: a few steps out along its normal, and how close the body comes to each
      let shut = 0;
      for (let i = 1; i <= 4; i++) { const step = 0.006 * i; shut += Math.max(0, step - field(x + g[0] / gl * step, y + g[1] / gl * step, z + g[2] / gl * step, null, near)) / (1 << i); }
      const dim = clamp(1 - shut * 30, 0.6, 1);
      const grown = beard && which < 0 && !lipped && y > 1.49 && y < 1.575 && z > -0.01 ? beardAt(x, y, z) * beard.amount : 0;
      if (grown > 0) colour = colour.map((c, i) => c + (beard.colour[i] - c) * grown);
      colour = colour.map(c => c * dim);
    }
    verts.push(x, y, z, nx, ny, nz, ...colour, mat, bone, other, weight);
  }
  // face the triangles outwards
  for (let t = 0; t < tris.length; t += 3) {
    const [a, b, cc] = [tris[t], tris[t + 1], tris[t + 2]], p = i => [verts[i * 13], verts[i * 13 + 1], verts[i * 13 + 2]];
    const A = p(a), Bv = p(b), Cv = p(cc);
    const ux = Bv[0] - A[0], uy = Bv[1] - A[1], uz = Bv[2] - A[2], wx = Cv[0] - A[0], wy = Cv[1] - A[1], wz = Cv[2] - A[2];
    const n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
    let s = 0;
    for (const i of [a, b, cc]) s += n[0] * verts[i * 13 + 3] + n[1] * verts[i * 13 + 4] + n[2] * verts[i * 13 + 5];
    if (s < 0) { tris[t + 1] = cc; tris[t + 2] = b; }
  }
  return { verts, tris };
}

/// Where a beard grows: the jaw and the chin, the upper lip; not the cheeks above the line from ear to mouth corner.
function beardAt(x, y, z) {
  const ax = Math.abs(x), edge = v => clamp(v / 0.006, 0, 1);
  if (y > 1.555 && ax < 0.022) return edge(1.5632 - y) * edge(z - 0.086) * edge(0.026 - ax);     // over the upper lip
  return edge(1.574 - ax * 0.5 - y) * edge(0.075 - ax) * Math.max(edge(z - 0.01), edge(1.53 - y));
}

/// A person's body from a plain description (it can cross to a worker): { look, wear: { top, wraps }, cell, coarse,
/// skin, skinMat }. Face, hands and feet keep every cell. Returns { vertices: Float32Array (13 a vertex), indices }.
export function buildBody(desc) {
  const face = !!desc.face, body = anatomy(desc.look || {}, face), wear = clothes(body, desc.wear || {}), cell = desc.cell || 0.005;
  const hems = [desc.wear?.top?.from, desc.wear?.top?.sleeve, ...(desc.wear?.wraps || []).flatMap(w => [w.y0, w.y1])].filter(v => v !== undefined);
  const fine = (x, y, z) => y > 1.47 || (y < 0.95 && Math.abs(x) > 0.26) || y < 0.13 || hems.some(v => Math.abs(y - v) < 0.016);     // a hem stays straight
  const common = { skinColour: desc.skin, skinMat: desc.skinMat ?? 1, lip: desc.lip, beard: desc.beard, shade: face };
  if (!face) {
    const { verts, tris } = sculpt(body, wear, { ...common, cell, coarse: desc.coarse || 3, fine, box: [-0.42, -0.01, -0.17, 0.42, 1.74, 0.18] });
    return { vertices: new Float32Array(verts), indices: new Uint32Array(tris) };
  }
  // a face seen close: the head on its own, at half the body's cell, every cell kept on the front of the face; the two
  // overlap a little down the neck, where both are the same surface
  const low = sculpt(body, wear, { ...common, shade: false, cell, coarse: desc.coarse || 3, fine, box: [-0.42, -0.01, -0.17, 0.42, 1.49, 0.18] });
  const high = sculpt(body, wear, { ...common, cell: cell * 0.5, coarse: 3, fine: (x, y, z) => (z > 0.035 && y > 1.49) || Math.abs(x) > 0.066, box: [-0.11, 1.465, -0.125, 0.11, 1.74, 0.145] });
  const base = low.verts.length / 13, indices = new Uint32Array(low.tris.length + high.tris.length);
  indices.set(low.tris);
  for (let i = 0; i < high.tris.length; i++) indices[low.tris.length + i] = high.tris[i] + base;
  const vertices = new Float32Array(low.verts.length + high.verts.length);
  vertices.set(low.verts); vertices.set(high.verts, low.verts.length);
  return { vertices, indices };
}

/// The same, worked out in a worker so the page does not stall; on this thread if no worker can start.
/// One worker for every body, one body at a time, in the order asked.
let worker = null, queue = [], busy = null;
function next() {
  if (busy || !queue.length) return;
  busy = queue.shift();
  worker.postMessage(busy.desc);
}
export function buildBodyLater(desc) {
  if (worker === null) {
    try {
      worker = new Worker(import.meta.url, { type: 'module' });
      worker.onmessage = ({ data }) => { const job = busy; busy = null; job.resolve(data); next(); };
      worker.onerror = () => { worker = false; const left = busy ? [busy, ...queue] : queue; busy = null; queue = []; for (const job of left) job.resolve(buildBody(job.desc)); };
    } catch { worker = false; }
  }
  if (!worker) return Promise.resolve().then(() => buildBody(desc));
  return new Promise(resolve => { queue.push({ desc, resolve }); next(); });
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = ({ data }) => {
    const out = buildBody(data);
    self.postMessage(out, [out.vertices.buffer, out.indices.buffer]);
  };
}
