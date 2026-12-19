// The people's own 512 px atlas, painted by code: the head unwrapped on top (face and hair), the torso under it
// (folds, collar, printed kebaya), then four 128 px cloth tiles. Painted by projecting every texel onto the
// sculpted surface, so a brow lands where the forehead really is. Used by make_models.mjs.
//
// Head texels: red = hair colour, green = warm darkening (lines, lips, strands), blue = towards white.
// Cloth texels: red = accent colour, green = fold shade, blue = highlight.

const TAU = Math.PI * 2;
const clamp01 = v => Math.max(0, Math.min(1, v));

export const HEAD_SCALE = 1.13;                          // about the neck: some 7.3 heads to the body
const NECK = 1.5;
export const headAt = ([x, y, z]) => [x * HEAD_SCALE, NECK + (y - NECK) * HEAD_SCALE, z * HEAD_SCALE];
export const headOf = ([x, y, z]) => [x / HEAD_SCALE, NECK + (y - NECK) / HEAD_SCALE, z / HEAD_SCALE];

export const HEAD_TOP = 1.775, HEAD_BOTTOM = 1.5, HEAD_Z = 0.006 * HEAD_SCALE, TORSO_TOP = 1.5, TORSO_BOTTOM = 0.86;
/// Turns round the body: 0.5 in front (-z), growing towards the character's right.
export const turnOf = (x, z) => Math.atan2(x, -z) / TAU + 0.5;
export const headUV = p => [turnOf(p[0], p[2] - HEAD_Z), clamp01((HEAD_TOP - p[1]) / (HEAD_TOP - HEAD_BOTTOM)) * 0.375];
export const torsoUV = p => [turnOf(p[0], p[2]), 0.375 + clamp01((TORSO_TOP - p[1]) / (TORSO_TOP - TORSO_BOTTOM)) * 0.375];

/// Where the hair begins, in the head's own measure: low at the nape, high on the forehead; a woman's
/// comes down over the temples.
export function hairline(q, woman) {
  const t = clamp01((q[2] + 0.055) / 0.1), line = 1.672 - 0.124 * t * t * (3 - 2 * t);
  return woman ? line - 0.034 * clamp01((Math.abs(q[0]) - 0.052) / 0.026) : line;
}
export const BUN = { at: [0, 1.6, 0.112], size: [0.056, 0.05, 0.047] };

// Coverage of a shape whose signed distance (metres) is d, feathered over `soft`.
const cov = (d, soft = 0.0012) => clamp01(0.5 - d / soft);
const oval = (dx, dy, a, b) => (Math.hypot(dx / a, dy / b) - 1) * Math.min(a, b);

/// One point of a head, in its own measure (see headOf): [hair, dark, white].
export function headTexel(q, woman) {
  const [x, y, z] = q, ax = Math.abs(x);
  let hair = cov(hairline(q, woman) - y, 0.004), dark = 0, white = 0;
  if (woman && Math.hypot(x, y - BUN.at[1], z - BUN.at[2]) < 0.064) hair = 1;
  if (!woman && ax > 0.07) hair = Math.max(hair, cov(oval(z + 0.028, y - 1.634, 0.012, 0.038), 0.006));     // sideburns
  const covered = hair;
  if (z < -0.045) {
    const ex = ax - 0.031, ey = y - 1.617;
    const eye = cov(oval(ex, ey, 0.0148, 0.0074));
    white = 0.92 * eye;
    const iris = cov(Math.hypot(ex, ey) - 0.0062) * eye;
    dark = Math.max(dark, iris); white *= 1 - iris;
    const glint = cov(Math.hypot(ex - 0.0024, ey - 0.0026) - 0.0016);
    white = Math.max(white, glint); dark *= 1 - glint;
    if (ey > -0.001) dark = Math.max(dark, 0.95 * cov(Math.abs(oval(ex, ey, 0.0156, 0.008)) - (woman ? 0.0017 : 0.0012)));   // upper lid
    if (woman) dark = Math.max(dark, 0.9 * cov(Math.hypot((ex - 0.016) * 0.6, ey - 0.004 - (ex - 0.016) * 0.4) - 0.0018));    // lash corner
    const bx = ax - 0.033, by = y - 1.638 - 0.0036 * (1 - (bx / 0.019) ** 2);
    if (Math.abs(bx) < 0.02) hair = Math.max(hair, cov(Math.abs(by) - (woman ? 0.0019 : 0.003) * (1 - 0.45 * clamp01(bx / 0.02))));
    dark = Math.max(dark, 0.2 * cov(oval(ax - 0.0125, y - 1.594, 0.0045, 0.02), 0.007));                       // sides of the nose
    dark = Math.max(dark, 0.6 * cov(Math.hypot(ax - 0.0075, (y - 1.5775) * 1.5) - 0.0028));                     // nostrils
    dark = Math.max(dark, 0.22 * cov(oval(x, y - 1.5725, 0.012, 0.003), 0.005));
    const smile = y - 1.5545 - 0.0042 * (x / 0.022) ** 2;                                                    // corners up
    dark = Math.max(dark, (woman ? 0.56 : 0.34) * cov(oval(x, smile, 0.0245, woman ? 0.0085 : 0.007)));
    if (ax < 0.0225) dark = Math.max(dark, 0.88 * cov(Math.abs(smile) - 0.0011));
    dark = Math.max(dark, 0.1 * cov(oval(ax - 0.048, y - 1.586, 0.014, 0.01), 0.014));                        // cheek
  }
  dark = Math.max(dark, 0.3 * clamp01((1.536 - y) / 0.012));                                                  // under the chin
  if (ax > 0.082) dark = Math.max(dark, 0.32 * cov(oval(z - 0.004, y - 1.6, 0.007, 0.015), 0.004));         // ear
  if (covered > 0.5) {                                        // strands and a band of shine
    const u = turnOf(x, z), strand = Math.sin(u * TAU * 34 + 2.6 * Math.sin(u * TAU * 7 + y * 55) + y * 30);
    const fade = clamp01((1.74 - y) / 0.03);
    dark = Math.max(dark, strand > 0.45 ? 0.3 * fade : 0);
    white = Math.max(white, 0.15 * cov(Math.abs(y - 1.692 - 0.006 * Math.sin(u * TAU * 5)) - 0.009, 0.014) * (strand < -0.1 ? 1 : 0.3));
  }
  return [hair, dark, white];
}

/// One point of a torso: [accent, fold shade, highlight].
export function torsoTexel(p, woman) {
  const [x, y, z] = p, turn = Math.atan2(x, -z), side = Math.abs(Math.sin(turn)), front = z < 0;
  let accent = 0, dark = 0, light = 0;
  if (y > 1.0 && y < 1.135) {                                  // wrinkles gathered above the waist
    const w = Math.sin((y - 1.0) / 0.031 * TAU + 2.2 * Math.sin(turn * 3) + Math.sin(turn * 7)), fade = 1 - (y - 1.0) / 0.135;
    dark = Math.max(dark, 0.5 * fade * Math.max(0, w) ** 2); light = Math.max(light, 0.16 * fade * Math.max(0, -w) ** 4);
  }
  dark = Math.max(dark, 0.24 * cov(Math.abs(Math.abs(turn) - Math.PI / 2) - 0.3, 0.6));                 // the sides turn away
  if (woman) {
    const s = turn * 0.12, row = Math.floor(y / 0.056), gx = ((s + (row & 1) * 0.033) % 0.066 + 0.066) % 0.066 - 0.033, gy = y - (row + 0.5) * 0.056;
    const d = Math.hypot(gx, gy), petal = 0.0135 + 0.0048 * Math.cos(5 * Math.atan2(gy, gx) + row);
    accent = 0.9 * cov(d - petal, 0.003);
    if (d < 0.0046) { accent = 0; light = 0.7; }
    else light = Math.max(light, 0.35 * cov(Math.hypot(gx - 0.024, gy - 0.014) - 0.0045, 0.003));        // buds between
    if (front && y > 1.03) {                                   // the open front, edged, over a darker under-bodice
      const edge = Math.abs(x) - (0.012 + Math.max(0, y - 1.12) * 0.22);
      if (edge < 0) { accent = 0; light = 0; dark = Math.max(dark, 0.34); }
      const trim = cov(Math.abs(edge) - 0.0062);
      accent = Math.max(accent, trim); light = Math.max(light, 0.2 * cov(Math.abs(edge - 0.011) - 0.003));
    }
  } else {
    const pull = y - 1.2 - 0.17 * side * side;                 // cloth drawn from the armpits to the middle
    dark = Math.max(dark, 0.34 * cov(Math.abs(pull) - 0.004, 0.014) * (side > 0.3 ? 1 : 0.25));
    light = Math.max(light, 0.12 * cov(Math.abs(pull - 0.018) - 0.004, 0.012) * (side > 0.3 ? 1 : 0.25));
    light = Math.max(light, 0.09 * cov(oval(Math.abs(x) - 0.072, y - 1.33, 0.05, 0.055), 0.06));
    if (front && y < 1.42) {                                   // placket and buttons
      dark = Math.max(dark, 0.34 * cov(Math.abs(Math.abs(x) - 0.013) - 0.0018));
      light = Math.max(light, 0.6 * cov(Math.hypot(x, ((y - 1.05) % 0.085) - 0.042) - 0.0055, 0.002));
    }
    if (front && y > 1.36) {                                   // collar points
      const lapel = Math.abs(x) - (y - 1.36) * 0.62;
      dark = Math.max(dark, 0.55 * cov(Math.abs(lapel) - 0.004));
      light = Math.max(light, 0.24 * cov(Math.abs(lapel - 0.013) - 0.007, 0.004));
    }
    if (front && x > 0.032 && x < 0.104 && y > 1.19 && y < 1.285) dark = Math.max(dark, 0.3 * cov(-Math.min(x - 0.032, 0.104 - x, y - 1.19, 1.285 - y) + 0.0035));   // pocket
  }
  return [accent, dark, light];
}

/// The cloth tiles, 128 px, tiling both ways: plain, batik, floral, the folds of a sleeve or a trouser leg.
export function clothTile(index, x, y, patterns) {
  const u = x / 128 * TAU, v = y / 128 * TAU;
  if (index === 1) {                                           // batik, pleated
    const [a, g] = patterns[1](x, y), pleat = Math.sin(2 * u + Math.sin(v));
    return [a, Math.max(g, 0.42 * Math.max(0, pleat) ** 4), 0.14 * Math.max(0, -pleat) ** 6];
  }
  if (index === 2) {                                           // floral sleeve
    const [a, g] = patterns[2](x, y), crease = Math.sin(3 * v + 1.3 * Math.sin(u));
    return [a, Math.max(g, 0.34 * Math.max(0, crease) ** 4), 0.1 * Math.max(0, -crease) ** 6];
  }
  if (index === 3) {                                           // creases
    const crease = Math.sin(2 * v + 1.1 * Math.sin(u) + 0.7 * Math.sin(2 * u + v)), patch = Math.max(0, Math.sin(u + 2 * v));   // short creases, here and there
    return [0, 0.3 * Math.max(0, crease) ** 6 * patch, 0.08 * Math.max(0, -crease) ** 8 * patch];
  }
  return [0, 0, 0];
}

/// Walks out from the axis at height y, at `turn`, to the surface of `field`.
function surface(field, y, turn, cz) {
  const a = (turn - 0.5) * TAU, at = r => [Math.sin(a) * r, y, cz - Math.cos(a) * r];
  if (field(at(0)) >= 0) return null;
  let lo = 0, hi = 0.3;
  for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2; if (field(at(mid)) < 0) lo = mid; else hi = mid; }
  return at(lo);
}

/// The 512 px picture of one kind of person, as a function of the pixel.
export function peopleAtlas(woman, headField, torsoField, patterns) {
  const crown = [0, HEAD_TOP, HEAD_Z];
  const sample = (px, py) => {
    if (py < 192) return headTexel(headOf(surface(headField, HEAD_TOP - py / 192 * (HEAD_TOP - HEAD_BOTTOM), px / 512, HEAD_Z) || crown), woman);
    const p = surface(torsoField, TORSO_TOP - (py - 192) / 192 * (TORSO_TOP - TORSO_BOTTOM), px / 512, 0);
    return p ? torsoTexel(p, woman) : [0, 0, 0];
  };
  return (x, y) => {
    let c;
    if (y >= 384) c = clothTile(Math.floor(x / 128), x % 128, y - 384, patterns);
    else {                                                     // four samples a texel, for clean lines
      c = [0, 0, 0];
      for (const [dx, dy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) sample(x + dx, y + dy).forEach((v, i) => { c[i] += v / 4; });
    }
    return c.map(v => Math.round(clamp01(v) * 255));
  };
}
