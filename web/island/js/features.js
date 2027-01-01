// What makes each person their own, the five one plays and the neighbours, over the MakeHuman builds they share (human.js): the shape of a face,
// what the light does in its hollows, and the paint of a skin (brows, lips, a beard, freckles), worked out a pixel at a
// time in the shader from the few numbers given here. The faces are made up; none is taken from a real person.

import { USUAL } from './mold.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/// Each face, and its paint. The five one plays are written in the measures of mold.js, in millimetres; the neighbours in
/// older words, how much of each trait they have (0: what is usual; WORDS says what each does): jaw, cheek, chin, nose (wings), bridge, tip, brow (its ridge), lips, eyes, round (a full face), long.
/// arch, thick, dark: the brows. blush, freckles: 0 to 1. lip: a colour laid on the skin and how strongly.
/// makeup: a line along the upper lids, a shade over them, colour high on the cheeks (0 to 1 each); lash: how long the lashes are (1: as on anyone).
/// age: 0 young, 1 old: lines, hollow cheeks, looser skin. Neighbours' names start with a tilde.
export const FACES = {
  komang: { ipd: 65, eye: 1.1, tilt: 3, lid: -0.03, noseAt: 39.5, mouthAt: 65.5, chinAt: 111, out: 13, bridge: 0.85, wings: 1.02, wide: 1.07, upper: 0.3, lower: 0.6, corner: 1.5, cheekWide: 145, jawWide: 131, bone: 0.85, full: -0.4, brow: 0.5, point: 0.55, square: 0.9, from: [0.45, 0.6, 0.35, 0.7, 0.6, 0.6], arch: 0.0036, thick: 0.0056, dark: 1, blush: 0.25, freckles: 0, lip: [0.5, 0.27, 0.24, 0.36], low: 0.006 },
  kadek: { ipd: 62.5, eye: 1.13, tilt: 6, lid: -0.05, noseAt: 36, mouthAt: 60.5, chinAt: 99.5, out: 11, bridge: 0.7, wings: 0.8, up: 0.5, wide: 1.02, upper: 0.55, lower: 0.7, corner: 2.1, cheekWide: 139, jawWide: 104, bone: 0.95, full: 0.1, brow: -0.5, point: 0.15, square: -0.6, from: [0.45, 0.6, 0.35, 0.5, 0.45, 0.5], arch: 0.0066, thick: 0.0036, dark: 0.95, blush: 0.5, freckles: 0, lip: [0.64, 0.19, 0.22, 0.66], makeup: [0.9, 0.45, 0.5], lash: 1.25, low: 0.008 },
  rafi: { ipd: 60.5, eye: 1.09, tilt: 2, lid: -0.03, noseAt: 44, mouthAt: 71, chinAt: 119, out: 15, bridge: 0.95, hump: 0.15, wings: 0.94, wide: 1.07, upper: 0.2, lower: 0.5, corner: 1.5, cheekWide: 134, jawWide: 114, bone: 0.95, full: -0.8, brow: 0.5, point: 0.6, square: 0.35, from: [0.75, 0.9, 0.5, 0.75, 0.7, 0.7], arch: 0.0042, thick: 0.0052, dark: 1, blush: 0.2, freckles: 0, lip: [0.52, 0.28, 0.25, 0.36], low: 0.005 },
  lea: { ipd: 62, eye: 1.14, tilt: 4.5, lid: -0.03, noseAt: 40.5, mouthAt: 64.5, chinAt: 107, out: 14.5, bridge: 0.2, wings: 0.84, up: 0.8, wide: 1.06, upper: 0.55, lower: 0.75, corner: 2.1, cheekWide: 136, jawWide: 106, bone: 0.8, full: 0.15, brow: -0.4, point: 0.15, square: -0.45, from: [0, 0, 0.2, 0, 0, 0], arch: 0.0062, thick: 0.0038, dark: 1, blush: 0.5, freckles: 0.55, lip: [0.72, 0.28, 0.29, 0.6], makeup: [0.8, 0.35, 0.45], lash: 1.25, low: 0.011 },
  '~wayan': { jaw: 0.1, cheek: 0.9, chin: 0.3, nose: 0.55, bridge: 0.5, tip: 0.1, brow: 0.9, lips: -0.35, eyes: -0.04, round: -0.95, long: 0.5, arch: 0.0036, thick: 0.0052, dark: 0.6, blush: 0.3, freckles: 0.15, lip: [0.42, 0.24, 0.21, 0.35], age: 1 },
  '~ayu': { jaw: -0.45, cheek: 0.6, chin: -0.1, nose: -0.2, bridge: 0.1, tip: -0.2, brow: -0.5, lips: 0.7, eyes: 0.06, round: 0.85, long: -0.3, arch: 0.0054, thick: 0.0036, dark: 0.85, blush: 0.6, freckles: 0, lip: [0.66, 0.24, 0.27, 0.6], age: 0.25 },
  '~made': { jaw: 0.55, cheek: 0.3, chin: 0.35, nose: 0.15, bridge: 0.6, tip: 0.15, brow: 0.5, lips: 0.25, eyes: 0.02, round: -0.3, long: 0.35, arch: 0.004, thick: 0.0047, dark: 0.9, blush: 0.45, freckles: 0.25, lip: [0.5, 0.27, 0.24, 0.4], age: 0.2 },
  '~ketut': { jaw: 0.15, cheek: 0.1, chin: 0.15, nose: 0.5, bridge: 0.15, tip: -0.1, brow: 0.35, lips: 0.45, eyes: -0.01, round: 0.75, long: -0.2, arch: 0.0034, thick: 0.0052, dark: 0.92, blush: 0.3, freckles: 0, lip: [0.45, 0.24, 0.21, 0.42], age: 0.45 },
  '~putu': { jaw: -0.6, cheek: 0.2, chin: -0.25, nose: 0.05, bridge: 0, tip: -0.2, brow: -0.25, lips: 0.3, eyes: 0.09, round: 0.3, long: 0.1, arch: 0.0042, thick: 0.0036, dark: 0.85, blush: 0.5, freckles: 0, lip: [0.56, 0.3, 0.27, 0.4], age: 0 },
  '~nengah': { jaw: 0, cheek: 0.75, chin: 0, nose: 0.25, bridge: 0, tip: 0, brow: -0.1, lips: -0.1, eyes: -0.02, round: 0.45, long: -0.1, arch: 0.0046, thick: 0.0034, dark: 0.6, blush: 0.5, freckles: 0.2, lip: [0.56, 0.24, 0.25, 0.5], age: 0.85 },
  '~gede': { jaw: 0.75, cheek: 0.55, chin: 0.55, nose: 0.4, bridge: 0.4, tip: 0.05, brow: 0.95, lips: 0.15, eyes: -0.05, round: -0.25, long: 0.1, arch: 0.003, thick: 0.0056, dark: 0.95, blush: 0.4, freckles: 0.1, lip: [0.43, 0.24, 0.21, 0.38], age: 0.55 },
  '~luh': { jaw: -0.6, cheek: 0.55, chin: -0.05, nose: -0.55, bridge: 0.5, tip: 0.1, brow: -0.55, lips: 0.4, eyes: 0.07, round: -0.15, long: 0.45, arch: 0.0062, thick: 0.0031, dark: 0.85, blush: 0.55, freckles: 0, lip: [0.72, 0.2, 0.26, 0.68], age: 0.15 },
  jake: { ipd: 64, eye: 1.1, tilt: 1.5, lid: -0.05, noseAt: 45, mouthAt: 70.5, chinAt: 121.5, out: 16, bridge: 0.55, hump: 0.1, wings: 0.95, wide: 1.1, upper: 0.1, lower: 0.45, corner: 1.6, cheekWide: 144, jawWide: 133, bone: 0.9, full: -0.5, brow: 0.6, point: 0.75, square: 0.95, arch: 0.0032, thick: 0.0056, dark: 1, blush: 0.35, freckles: 0.15, lip: [0.62, 0.35, 0.32, 0.36], low: 0.012 },
};
const PLAIN = { arch: 0.004, thick: 0.004, dark: 0.85, blush: 0.4, freckles: 0, lip: [0.55, 0.28, 0.26, 0.45] };
/// Someone's face; a neighbour nobody described has one drawn from their name, always the same.
/// `traits`: what their town says of it (people.json), over that.
export function faceOf(who, woman = false, traits = null) {
  if (traits) return { ...faceOf(who, woman), ...traits };
  if (FACES[who]) return FACES[who];
  if (!who?.startsWith('~')) return PLAIN;
  let seed = 7;
  for (const c of who) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
  const any = (a, b) => { seed = Math.imul(seed ^ (seed >>> 13), 1274126177) >>> 0; return a + (b - a) * (((seed ^ (seed >>> 16)) >>> 0) / 4294967296); };
  return { arch: any(0.0022, 0.0048) + (woman ? 0.0014 : 0), thick: any(0.0036, 0.0058) - (woman ? 0.0012 : 0), dark: any(0.62, 0.96), blush: any(0.3, 0.6), freckles: 0,
    lip: woman ? [0.66, 0.25, 0.27, 0.55] : [0.47, 0.26, 0.22, 0.4], age: who.endsWith('~old') ? 0.9 : any(0, 0.45) };
}

/// What an older word for a trait does to the measures (mold.js), at full strength.
const WORDS = {
  jaw: { jawWide: 9, square: 0.6 }, cheek: { bone: 0.9 }, chin: { point: 0.7, chinAt: 2 }, nose: { wings: 0.17 }, bridge: { bridge: 0.7 }, tip: { out: 2.2 }, brow: { brow: 0.7 }, lips: { upper: 0.6, lower: 0.65 },
  eyes: { lid: 1.2, eye: 0.3 }, round: { full: 0.65, cheekWide: 4, jawWide: 3 }, long: { noseAt: 2, mouthAt: 3, chinAt: 6 },
};
/// Where one's family is from, beyond the four heads there are: usual shapes, from which each one differs as much as anybody.
const ROOTS = {
  africa: { wings: 1.24, bridge: 0, out: 12, upper: 0.85, lower: 0.9, wide: 1.12, bone: 0.5, forehead: 0.3, from: [0.75, 0.15, 0.1, 0.5, 0.5, 0.6] },
  east: { from: [0.18, 0.3, 0.35, 0.35, 0.35, 0.3], bridge: 0.15 },
};
/// By how much people differ from what is usual, about twice in three: in the units of the measures.
const SPREAD = { ipd: 2, eye: 0.035, tilt: 2, lid: 0.12, noseAt: 2.2, mouthAt: 2, chinAt: 3.6, out: 1.8, bridge: 0.4, wings: 0.09, up: 0.45, wide: 0.055, upper: 0.32, lower: 0.32, corner: 0.35, cheekWide: 4.2, jawWide: 5.5, bone: 0.4, full: 0.45, brow: 0.35, point: 0.4, square: 0.45, skull: 0.012, neck: 0.03, temple: 0.4, forehead: 0.4, ears: 0.5 };

/// The measures of someone's face (mold.js): what is usual where they come from, how far they are from it (always the same for
/// the same name), what words their town's file has for it, and for the five what was chosen one by one.
export function measuresOf(look) {
  const woman = look.body === 'woman', usual = USUAL[(woman ? 'woman-' : 'man-') + (look.visitor ? 'caucasian' : 'asian')], face = faceOf(look.who, woman, look.traits), m = { ...usual, ...ROOTS[look.roots], sex: usual.sex.slice(), age: face.age || 0 };
  m.from = m.from.slice();
  if (look.who?.startsWith('~')) {
    let seed = 11; for (const c of look.who) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
    const any = () => { seed = Math.imul(seed ^ (seed >>> 13), 1274126177) >>> 0; return ((seed ^ (seed >>> 16)) >>> 0) / 4294967296; }, about = () => (any() + any() + any()) * 1.9 - 2.85;      // around 0, at most 2.85 of a spread
    const drawn = Object.keys(look.traits || {}).some(k => k !== 'age') ? 0.4 : 1;      // whoever their town describes stays close to it
    for (const k in SPREAD) m[k] += SPREAD[k] * about() * drawn;
    if (any() < 0.3 * drawn) m.hump = 0.3 + 0.8 * any();
    for (let r = 0; r < 6; r++) { m.from[r] = clamp(m.from[r] + (look.visitor ? 0.16 * Math.abs(about()) : 0.2 * about()), look.visitor ? 0 : -0.1, 0.95); m.sex[r] = clamp(0.1 + 0.13 * about(), -0.15, 0.4); }
  }
  for (const w in WORDS) if (face[w]) for (const k in WORDS[w]) m[k] += WORDS[w][k] * face[w];
  for (const k in face) if (k in usual && !(k in WORDS)) m[k] = face[k];
  m.mouthAt = clamp(m.mouthAt, m.noseAt + 22.5, m.noseAt + 31); m.chinAt = clamp(m.chinAt, m.mouthAt + 36, m.mouthAt + 51);      // features drawn apart still leave room for one another
  m.cheekWide = clamp(m.cheekWide, 122, 154); m.jawWide = clamp(m.jawWide, 94, Math.min(140, m.cheekWide - 6)); m.lid = clamp(m.lid, -0.2, 0.3); m.eye = clamp(m.eye, 1, 1.22);
  return m;
}

const FLATTENED = new WeakMap();
/// The neighbours of every point one list after the other: those of `i` are `list` from from[i] to from[i + 1]. Much quicker to go through again
/// and again. One that is named as often as each of the others there, as on both sides of every edge, is named once: their mean is the same.
export function flattened(near, count) {
  const known = FLATTENED.get(near); if (known?.count === count) return known;
  const from = new Uint32Array(count + 1), all = [];
  for (let i = 0; i < count; i++) {
    const its = near[i], one = [...new Set(its)], often = its.length / one.length;
    for (const j of one.every(j => its.reduce((n, q) => n + (q === j ? 1 : 0), 0) === often) ? one : its) all.push(j);
    from[i + 1] = all.length;
  }
  const out = { from, list: Uint32Array.from(all), count }; FLATTENED.set(near, out); return out;
}

/// How much light reaches each point of a surface, 0 to 1: less in what is hollow at the scale of a crease, of a
/// feature and of a limb. `near`: the neighbours of each point; `rings`: how far round it is looked at.
export function hollows(P, N, near, count, rings = 48) {
  let S = P.slice(0, count * 3), T = S.slice();
  const deep = new Float32Array(count), light = new Float32Array(count), { from, list } = flattened(near, count);
  let ring = 0;
  for (const [until, size, much] of [[3, 0.0016, 0.3], [14, 0.0052, 0.42], [48, 0.014, 0.4]]) {
    if (until > rings) break;
    for (; ring < until; ring++) {
      for (let i = 0; i < count; i++) {                 // whoever has no neighbour stays where they are, in both
        const a = from[i], b = from[i + 1], n = b - a; if (!n) continue;
        let x = 0, y = 0, z = 0;
        for (let k = a; k < b; k++) { const j = list[k] * 3; x += S[j]; y += S[j + 1]; z += S[j + 2]; }
        T[i * 3] = x / n; T[i * 3 + 1] = y / n; T[i * 3 + 2] = z / n;
      }
      [S, T] = [T, S];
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

/// The eleven vectors the shader paints a head with (characters.js, uPaint). `meta`: the landmarks as shapeFace leaves
/// them; `rim`: the height from which something worn covers the hair (99: nothing); `shirt`: 1 with a row of buttons.
export function paintOf(look, meta, hair, rim = 99, shirt = 0) {
  const woman = look.body === 'woman', f = faceOf(look.who, woman, look.traits), [ex, ey] = meta.eyes[0], brow = meta.brows[0], [C, R] = meta.skullFit, ear = meta.ear || [0.09, ey - 0.005, C[2]];
  const beard = look.beard === 'thick' ? 2 : look.beard === 'full' ? 1 : look.beard === 'moustache' ? -1 : look.beard === 'thin' ? -0.55 : look.beard === 'rough' ? 0.62 : look.beard ? 0.3 : 0;      // thin: a moustache kept short, drawn on the skin
  return new Float32Array([
    ...hair, f.dark,                                                                   // hair, how dark the brows are
    brow[0][0] - 0.002, woman ? 0.0186 + (brow[0][1] - ey - 0.0205) * 0.4 : 0.0165 + (brow[0][1] - ey - 0.018) * 0.55, f.arch, f.thick,      // where a brow starts, from the eye's height; its arch and thickness
    (woman ? 0.0385 : 0.04) + (ex - 0.03), beard, f.blush, f.freckles,               // how long it is; beard, blush, freckles
    ...f.lip,                                                                          // the lips' colour, and how much of it
    meta.mouth[1], meta.mouth[3], meta.mouth[4], meta.mouth[2],                       // the mouth: height, upper lip, lower lip, how far forward
    C[0], C[1], C[2], look.hair === 'afro' ? 2 : look.hair === 'long' ? 1 : 0,           // the skull's middle; 2: hair in tight curls
    R[0], R[1], R[2], f.age || 0,                                                      // and its radii; how old the skin is
    meta.tip[1], meta.tip[2], ex, ey,                                                  // the tip of the nose, the eyes
    ear[1], ear[2], rim, shirt,                                                        // the ears; what covers the hair
    meta.wide || 1, woman ? 1 : 0.45, meta.eyeR, meta.lift || 0,                      // how wide the mouth is, how dark the lashes are at their root, the eyeball, how much higher the corners of the mouth are
    ...(f.makeup || [0, 0, 0]), f.low || 0,                                                     // a line along the lids, a shade over them, colour high on the cheeks; how much lower than usual the hair starts
  ]);
}
