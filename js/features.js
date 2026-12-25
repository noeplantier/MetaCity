// What makes each person their own, the five one plays and the neighbours, over the MakeHuman builds they share (human.js): the shape of a face,
// what the light does in its hollows, and the paint of a skin (brows, lips, a beard, freckles), worked out a pixel at a
// time in the shader from the few numbers given here. The faces are made up; none is taken from a real person.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/// Each face: how much of each trait it has (0 is the build as it comes), and its paint.
/// jaw, cheek, chin, nose (wings), bridge, tip, brow (its ridge), lips, eyes, round (a full face), long.
/// arch, thick, dark: the brows. blush, freckles: 0 to 1. lip: a colour laid on the skin and how strongly.
/// age: 0 young, 1 old: lines, hollow cheeks, looser skin. Neighbours' names start with a tilde.
export const FACES = {
  komang: { jaw: 0.35, cheek: 0.35, chin: 0.4, nose: 0.3, bridge: 0.35, tip: 0, brow: 0.6, lips: 0.35, eyes: 0.02, round: 0, long: 0, arch: 0.0036, thick: 0.0046, dark: 0.92, blush: 0.35, freckles: 0, lip: [0.47, 0.25, 0.22, 0.42] },
  kadek: { jaw: -0.7, cheek: 0.45, chin: -0.3, nose: -0.45, bridge: 0.25, tip: -0.3, brow: -0.6, lips: 0.55, eyes: 0.1, round: 0.4, long: 0, arch: 0.0058, thick: 0.0033, dark: 0.82, blush: 0.55, freckles: 0, lip: [0.62, 0.28, 0.27, 0.5] },
  rafi: { jaw: -0.35, cheek: 0.75, chin: 0.15, nose: -0.2, bridge: 0.7, tip: 0.3, brow: 0.3, lips: 0.1, eyes: 0.03, round: -0.65, long: 0.7, arch: 0.0044, thick: 0.004, dark: 0.88, blush: 0.25, freckles: 0, lip: [0.5, 0.27, 0.24, 0.4] },
  lea: { jaw: -0.55, cheek: 0.3, chin: -0.25, nose: -0.5, bridge: 0.1, tip: 0.15, brow: -0.6, lips: 0.45, eyes: 0.09, round: 0.1, long: 0.15, arch: 0.0055, thick: 0.0036, dark: 0.75, blush: 0.6, freckles: 0.5, lip: [0.72, 0.32, 0.33, 0.6] },
  '~wayan': { jaw: 0.1, cheek: 0.9, chin: 0.3, nose: 0.55, bridge: 0.5, tip: 0.1, brow: 0.9, lips: -0.35, eyes: -0.04, round: -0.95, long: 0.5, arch: 0.0036, thick: 0.0052, dark: 0.6, blush: 0.3, freckles: 0.15, lip: [0.42, 0.24, 0.21, 0.35], age: 1 },
  '~ayu': { jaw: -0.45, cheek: 0.6, chin: -0.1, nose: -0.2, bridge: 0.1, tip: -0.2, brow: -0.5, lips: 0.7, eyes: 0.06, round: 0.85, long: -0.3, arch: 0.0054, thick: 0.0036, dark: 0.85, blush: 0.6, freckles: 0, lip: [0.66, 0.24, 0.27, 0.6], age: 0.25 },
  '~made': { jaw: 0.55, cheek: 0.3, chin: 0.35, nose: 0.15, bridge: 0.6, tip: 0.15, brow: 0.5, lips: 0.25, eyes: 0.02, round: -0.3, long: 0.35, arch: 0.004, thick: 0.0047, dark: 0.9, blush: 0.45, freckles: 0.25, lip: [0.5, 0.27, 0.24, 0.4], age: 0.2 },
  '~ketut': { jaw: 0.15, cheek: 0.1, chin: 0.15, nose: 0.5, bridge: 0.15, tip: -0.1, brow: 0.35, lips: 0.45, eyes: -0.01, round: 0.75, long: -0.2, arch: 0.0034, thick: 0.0052, dark: 0.92, blush: 0.3, freckles: 0, lip: [0.45, 0.24, 0.21, 0.42], age: 0.45 },
  '~putu': { jaw: -0.6, cheek: 0.2, chin: -0.25, nose: 0.05, bridge: 0, tip: -0.2, brow: -0.25, lips: 0.3, eyes: 0.09, round: 0.3, long: 0.1, arch: 0.0042, thick: 0.0036, dark: 0.85, blush: 0.5, freckles: 0, lip: [0.56, 0.3, 0.27, 0.4], age: 0 },
  '~nengah': { jaw: 0, cheek: 0.75, chin: 0, nose: 0.25, bridge: 0, tip: 0, brow: -0.1, lips: -0.1, eyes: -0.02, round: 0.45, long: -0.1, arch: 0.0046, thick: 0.0034, dark: 0.6, blush: 0.5, freckles: 0.2, lip: [0.56, 0.24, 0.25, 0.5], age: 0.85 },
  '~gede': { jaw: 0.75, cheek: 0.55, chin: 0.55, nose: 0.4, bridge: 0.4, tip: 0.05, brow: 0.95, lips: 0.15, eyes: -0.05, round: -0.25, long: 0.1, arch: 0.003, thick: 0.0056, dark: 0.95, blush: 0.4, freckles: 0.1, lip: [0.43, 0.24, 0.21, 0.38], age: 0.55 },
  '~luh': { jaw: -0.6, cheek: 0.55, chin: -0.05, nose: -0.55, bridge: 0.5, tip: 0.1, brow: -0.55, lips: 0.4, eyes: 0.07, round: -0.15, long: 0.45, arch: 0.0062, thick: 0.0031, dark: 0.85, blush: 0.55, freckles: 0, lip: [0.72, 0.2, 0.26, 0.68], age: 0.15 },
  jake: { jaw: 0.6, cheek: 0.2, chin: 0.6, nose: 0.1, bridge: 0.3, tip: 0.1, brow: 0.85, lips: 0, eyes: -0.02, round: -0.15, long: 0.2, arch: 0.0028, thick: 0.0048, dark: 0.62, blush: 0.6, freckles: 0.4, lip: [0.62, 0.34, 0.31, 0.38] },
};
const PLAIN = { jaw: 0, cheek: 0, chin: 0, nose: 0, bridge: 0, tip: 0, brow: 0, lips: 0, eyes: 0, round: 0, long: 0, arch: 0.004, thick: 0.004, dark: 0.85, blush: 0.4, freckles: 0, lip: [0.55, 0.28, 0.26, 0.45] };
/// Someone's face; a neighbour nobody described has one drawn from their name, always the same.
/// `traits`: what their town says of it (people.json), over that.
export function faceOf(who, woman = false, traits = null) {
  if (traits) return { ...faceOf(who, woman), ...traits };
  if (FACES[who]) return FACES[who];
  if (!who?.startsWith('~')) return PLAIN;
  let seed = 7;
  for (const c of who) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
  const any = (a, b) => { seed = Math.imul(seed ^ (seed >>> 13), 1274126177) >>> 0; return a + (b - a) * (((seed ^ (seed >>> 16)) >>> 0) / 4294967296); };
  return { jaw: any(-0.4, 0.7) - (woman ? 0.5 : 0), cheek: any(0, 0.8), chin: any(-0.2, 0.5) - (woman ? 0.2 : 0), nose: any(-0.3, 0.5) - (woman ? 0.25 : 0), bridge: any(0, 0.6), tip: any(-0.2, 0.25), brow: any(0, 0.9) - (woman ? 0.7 : 0), lips: any(-0.1, 0.6),
    eyes: any(-0.03, 0.06) + (woman ? 0.03 : 0), round: any(-0.6, 0.8), long: any(-0.3, 0.6), arch: any(0.003, 0.0045) + (woman ? 0.0014 : 0), thick: any(0.0042, 0.0054) - (woman ? 0.0014 : 0), dark: any(0.75, 0.95), blush: any(0.3, 0.6), freckles: 0,
    lip: woman ? [0.66, 0.25, 0.27, 0.55] : [0.47, 0.26, 0.22, 0.4], age: who.endsWith('~old') ? 0.9 : any(0, 0.45) };
}

/// Moves the points of a head `P` (metres, three numbers each) into someone's own face, both sides alike.
/// `head(i)`: whether point i belongs to the head. The eyes stay where the build has them.
export function shapeFace(P, count, head, meta, f) {
  const old = f.age || 0;
  const [ex, ey, ez] = meta.eyes[0], [, my, mz] = meta.mouth;
  let tip = [0, 0, -1], chin = 9;
  for (let i = 0; i < count; i++) if (head(i) && Math.abs(P[i * 3]) < 0.004) {
    const y = P[i * 3 + 1], z = P[i * 3 + 2];
    if (y > my && y < ey && z > tip[2]) tip = [0, y, z];
    if (z > mz - 0.03) chin = Math.min(chin, y);
  }
  // where, how far it reaches, and what it does at full strength: [x, y, z] in metres, x away from the middle
  const pulls = [
    [f.jaw, [0.058, my - 0.012, mz - 0.075], 0.036, [0.0062, -0.0012, 0.0012]],
    [f.cheek, [0.05, ey - 0.026, ez - 0.012], 0.026, [0.0032, 0.0014, 0.0036]],
    [f.chin, [0.012, chin + 0.012, mz - 0.014], 0.024, [0.0016, -0.0022, 0.0046]],
    [f.nose, [0.016, tip[1] - 0.004, tip[2] - 0.016], 0.0125, [0.0034, 0, 0.0006]],
    [f.bridge, [0, ey - 0.006, ez + 0.026], 0.017, [0, 0, 0.0036]],
    [f.tip, [0, tip[1], tip[2]], 0.0135, [0, 0.0012, 0.0036]],
    [f.brow, [0.02, ey + 0.021, ez + 0.02], 0.018, [0.0004, -0.001, 0.0032]],
    [f.lips, [0.006, my, mz], 0.0155, [0.0008, 0, 0.0032]],
    [f.round, [0.047, my + 0.018, mz - 0.032], 0.032, [0.0056, 0, 0.0034]],
    [old, [0.05, my - 0.004, mz - 0.034], 0.017, [-0.0026, 0, -0.0022]],                 // cheeks that have thinned
    [old, [0.036, my - 0.024, mz - 0.02], 0.014, [0.0024, -0.0024, 0.0012]],             // and what hangs beside the chin
    [old, [0, tip[1] - 0.003, tip[2]], 0.012, [0, -0.0022, 0.0008]],
  ];
  const wide = 0.0305, high = 0.017;
  for (let i = 0; i < count; i++) {
    if (!head(i)) continue;
    const o = i * 3, side = P[o] < 0 ? -1 : 1, x = Math.abs(P[o]), y = P[o + 1], z = P[o + 2];
    if (z < ez - 0.12) continue;
    const eye = Math.hypot((x - ex) / wide, (y - ey) / high, (z - ez) / 0.024), quiet = ease(0.75, 1.35, eye);      // lids and eyeball are left alone
    let dx = 0, dy = 0, dz = 0;
    for (const [much, at, reach, move] of pulls) {
      if (!much) continue;
      const d2 = ((x - at[0]) ** 2 + (y - at[1]) ** 2 + (z - at[2]) ** 2) / (reach * reach);
      if (d2 > 6) continue;
      const w = Math.exp(-d2) * much;
      dx += move[0] * w * Math.min(1, x / 0.004); dy += move[1] * w; dz += move[2] * w;
    }
    if (f.lips) dy += f.lips * 0.0019 * clamp((y - my) / 0.006, -1, 1) * Math.exp(-((x / 0.02) ** 2) - (((y - my) / 0.013) ** 2)) * ease(mz - 0.02, mz - 0.008, z);      // fuller, above and below where they meet
    if (f.long) dy -= f.long * 0.0055 * ease(ey - 0.012, chin, y);
    P[o] = side * (x + dx * quiet); P[o + 1] = y + dy * quiet; P[o + 2] = z + dz * quiet;
    if (f.eyes && eye < 2) {                      // wider eyes: the lids open round the eyeball, which stays in place
      const w = Math.exp(-(((x - ex) / 0.017) ** 2) - (((y - ey) / 0.0095) ** 2)) * f.eyes;
      P[o] = side * (Math.abs(P[o]) + (x - ex) * w * 0.6); P[o + 1] += (y - ey) * w * 1.6;
    }
  }
  const lower = y => -f.long * 0.0055 * ease(ey - 0.012, chin, y);
  return { mouth: [0, my + lower(my), mz + f.lips * 0.0032, meta.mouth[3] + 0.0012 * Math.max(0, f.lips), meta.mouth[4] + 0.0016 * Math.max(0, f.lips)], tip: [0, tip[1] + lower(tip[1]), tip[2] + f.tip * 0.0036], chin: chin + lower(chin) };
}

/// How much light reaches each point of a surface, 0 to 1: less in what is hollow at the scale of a crease, of a
/// feature and of a limb. `near`: the neighbours of each point; `rings`: how far round it is looked at.
export function hollows(P, N, near, count, rings = 48) {
  let S = P.slice(0, count * 3);
  const deep = new Float32Array(count), light = new Float32Array(count);
  let ring = 0;
  for (const [until, size, much] of [[3, 0.0016, 0.3], [14, 0.0052, 0.42], [48, 0.014, 0.4]]) {
    if (until > rings) break;
    for (; ring < until; ring++) {
      const T = S.slice();
      for (let i = 0; i < count; i++) {
        const list = near[i];
        if (!list.length) continue;
        let x = 0, y = 0, z = 0;
        for (const j of list) { x += S[j * 3]; y += S[j * 3 + 1]; z += S[j * 3 + 2]; }
        T[i * 3] = x / list.length; T[i * 3 + 1] = y / list.length; T[i * 3 + 2] = z / list.length;
      }
      S = T;
    }
    for (let i = 0; i < count; i++) {
      const o = i * 3, under = (S[o] - P[o]) * N[o] + (S[o + 1] - P[o + 1]) * N[o + 1] + (S[o + 2] - P[o + 2]) * N[o + 2];
      deep[i] += clamp(under / size, -0.25, 1) * much;
    }
  }
  for (let i = 0; i < count; i++) light[i] = clamp(1 - deep[i] * 0.72, 0.5, 1.05);
  return light;
}

/// The middle of the right ear: [how far out it stands, its height, its depth]; the left one is its mirror.
export function earOf(P, count, head) {
  let far = 0, y = 0, z = 0, c = 0;
  for (let i = 0; i < count; i++) if (head(i)) far = Math.max(far, P[i * 3]);
  for (let i = 0; i < count; i++) if (head(i) && P[i * 3] > far - 0.007) { y += P[i * 3 + 1]; z += P[i * 3 + 2]; c++; }
  return [far, y / c, z / c];
}

/// The nine vectors the shader paints a head with (characters.js, uPaint). `meta`: the landmarks as shapeFace leaves
/// them; `rim`: the height from which something worn covers the hair (99: nothing); `shirt`: 1 with a row of buttons.
export function paintOf(look, meta, hair, rim = 99, shirt = 0) {
  const woman = look.body === 'woman', f = faceOf(look.who, woman, look.traits), [ex, ey] = meta.eyes[0], brow = meta.brows[0], [C, R] = meta.skullFit, ear = meta.ear || [0.09, ey - 0.005, C[2]];
  const beard = look.beard === 'thick' ? 2 : look.beard === 'full' ? 1 : look.beard === 'moustache' ? -1 : look.beard ? 0.3 : 0;
  return new Float32Array([
    ...hair, f.dark,                                                                   // hair, how dark the brows are
    brow[0][0] - 0.002, brow[0][1] - ey + (woman ? 0.0025 : 0), f.arch, f.thick,      // where a brow starts, from the eye's height; its arch and thickness
    (woman ? 0.0385 : 0.04) + (ex - 0.03), beard, f.blush, f.freckles,               // how long it is; beard, blush, freckles
    ...f.lip,                                                                          // the lips' colour, and how much of it
    meta.mouth[1], meta.mouth[3], meta.mouth[4], meta.mouth[2],                       // the mouth: height, upper lip, lower lip, how far forward
    C[0], C[1], C[2], look.hair === 'afro' ? 2 : look.hair === 'long' ? 1 : 0,           // the skull's middle; 2: hair in tight curls
    R[0], R[1], R[2], f.age || 0,                                                      // and its radii; how old the skin is
    meta.tip[1], meta.tip[2], ex, ey,                                                  // the tip of the nose, the eyes
    ear[1], ear[2], rim, shirt,                                                        // the ears; what covers the hair
  ]);
}
