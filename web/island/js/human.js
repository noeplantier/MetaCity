// The body of the one played: MakeHuman's CC0 base mesh, in four builds written by tools/make_human.py (a man and a
// woman of the island, a man and a woman from elsewhere), already tied to the game's 13 bones and standing as the
// skeleton stands. Here it gets someone's own face (features.js), the light its hollows receive, and clothes that hang
// from it with their collars, cuffs and hems, in the arrays characters.js's Shape takes (13 floats a vertex: position,
// normal, colour, material, bone, other bone, its weight). Hair is hair.js, what is worn on the head is headwear.js.

import { earOf, flattened, hollows, measuresOf } from './features.js';
import { mold } from './mold.js';
import { jointed } from './fingers.js';
import { physique } from './physique.js';
import { surely } from './steady.js';
import { crease, ownSeed } from './drapery.js';

const BASE = new URL('../assets/human/', import.meta.url);
let shared = null;
const builds = new Map(), heads = new Map();

async function bytes(name) {
  const r = await surely(new URL(name, BASE));
  if (!r.ok) throw new Error('human: ' + name + ' ' + r.status);
  return r.arrayBuffer();
}

const MOUTH = 11;                                 // what is behind the lips (characters.js)
/// Which build someone is: their body, and whether they grew up here.
export const buildOf = look => (look.body === 'woman' ? 'woman-' : 'man-') + (look.visitor ? 'caucasian' : 'asian');

/// The mesh of one build: shared topology and bones, its own positions, and where its eyes, mouth and brows are.
export async function loadHuman(build) {
  if (!shared) shared = (async () => {
    const [buf, seats, info] = await Promise.all([bytes('human.bin'), bytes('skin.bin'), bytes('human.json').then(b => JSON.parse(new TextDecoder().decode(b)))]);
    const [n, skin, tris, lashes] = new Uint32Array(buf, 0, 4);
    let at = 16;
    const bone = new Uint8Array(buf, at, n); at += n;
    const other = new Uint8Array(buf, at, n); at += n;
    const weight = new Uint8Array(buf, at, n); at += n + (n % 2);
    const index = new Uint16Array(buf, at, tris * 3); at += tris * 6;
    const lash = new Uint16Array(buf, at, lashes * 3);
    return { n, skin, bone, other, weight, index, lash, info, seats: new Uint16Array(seats) };
  })();
  const s = await shared;
  const points = b => { if (!heads.has(b)) heads.set(b, bytes(b + '.bin').then(v => new Int16Array(v))); return heads.get(b); };
  if (!builds.has(build)) builds.set(build, points(build).then(pos => ({ pos, ...folded(s, pos) })));
  // a face borrows from the heads of the other ancestry and of the other sex (mold.js); without them it is only its own build's
  const [sex, race] = build.split('-'), other = async b => ({ pos: await points(b), meta: s.info.builds[b] });
  const kin = await Promise.all([other(sex + '-' + (race === 'asian' ? 'caucasian' : 'asian')), other((sex === 'man' ? 'woman' : 'man') + '-' + race)]).then(([a, b]) => ({ race: a, sex: b }), () => null);
  return { ...s, ...await builds.get(build), kin, meta: s.info.builds[build] };
}

/// Where the skin of a limb folds: the two bones, the height of their joint, how far above and below it the skin turns.
/// MakeHuman's own weights fold the knee five centimetres below the joint the game bends, and the elbow three: the skin
/// between the two was pulled into a cup as soon as someone sat on their heels.
const FOLDS = [[7, 8, 0.5, 0.075], [9, 10, 0.5, 0.075], [3, 4, 1.11, 0.055], [5, 6, 1.11, 0.055]];
const SHOULDER = [1.2, 1.5, 12];                       // from and up to which height, how many times over
export function folded({ n, skin, index, bone, other, weight }, pos) {
  bone = bone.slice(); other = other.slice(); weight = weight.slice();
  for (const [up, low, joint, half] of FOLDS) for (let i = 0; i < n; i++) {
    const y = pos[i * 3 + 1] / 1e4 - joint, mine = b => b === up || b === low;
    if (!mine(bone[i]) || Math.abs(y) > 0.2 || (weight[i] && !mine(other[i]))) continue;
    const f = Math.min(1, Math.max(0, 0.5 - y / half / 2)), share = f * f * (3 - 2 * f);       // how much it goes with the lower bone
    if (share > 0.5) { bone[i] = low; other[i] = up; weight[i] = Math.round((1 - share) * 255); } else { bone[i] = up; other[i] = low; weight[i] = Math.round(share * 255); }
  }
  // On top of a shoulder it goes from the chest to the arm within a finger's width, and folds over as soon as the arm comes
  // forward. Spread over a hand's width, it slides.
  const near = Array.from({ length: skin }, () => []);
  for (let t = 0; t < index.length; t += 3) if (index[t] < skin) for (let j = 0; j < 3; j++) near[index[t + j]].push(index[t + (j + 1) % 3], index[t + (j + 2) % 3]);
  for (const arm of [3, 5]) {
    const free = [], share = new Float32Array(skin);
    for (let i = 0; i < skin; i++) {
      share[i] = bone[i] === arm ? 1 - (weight[i] && other[i] === 1 ? weight[i] / 255 : 0) : bone[i] === arm + 1 ? 1 : bone[i] === 1 && weight[i] && other[i] === arm ? weight[i] / 255 : 0;
      const y = pos[i * 3 + 1] / 1e4, ours = bone[i] === arm ? !weight[i] || other[i] === 1 : bone[i] === 1 && (!weight[i] || other[i] === arm);
      if (ours && y > SHOULDER[0] && y < SHOULDER[1] && Math.abs(pos[i * 3] / 1e4) > 0.07 && near[i].length) free.push(i);
    }
    for (let k = 0; k < SHOULDER[2]; k++) { const was = share.slice(); for (const i of free) { let m = 0; for (const q of near[i]) m += was[q]; share[i] = (was[i] + m / near[i].length) / 2; } }
    for (const i of free) if (share[i] > 0.5) { bone[i] = arm; other[i] = 1; weight[i] = Math.round((1 - share[i]) * 255); } else { bone[i] = 1; other[i] = arm; weight[i] = Math.round(share[i] * 255); }
  }
  return { bone, other, weight };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/// Smooth normals of the points `P` under these triangles.
function normals(P, ...lists) {
  const N = new Float32Array(P.length);
  for (const list of lists) for (let t = 0; t < list.length; t += 3) {
    const a = list[t] * 3, b = list[t + 1] * 3, c = list[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    for (const v of [a, b, c]) { N[v] += nx; N[v + 1] += ny; N[v + 2] += nz; }
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return N;
}

const LEGS = new Set([0, 7, 8, 9, 10]), ARMS = new Set([3, 4, 5, 6]);

/// The point of the lid each point of the lashes grows from, found once for a build.
const lids = new WeakMap();
function lidOf({ n, skin, bone, pos, meta }) {
  if (lids.has(pos)) return lids.get(pos);
  const [ex, ey, ez] = meta.eyes[0].map(v => v * 1e4), near = [], out = new Uint16Array(n - skin);
  for (let i = 0; i < skin; i++) if (bone[i] === 2 && Math.abs(pos[i * 3 + 1] - ey) < 140 && pos[i * 3 + 2] > ez - 40 && Math.abs(Math.abs(pos[i * 3]) - Math.abs(ex)) < 220) near.push(i);
  for (let i = skin; i < n; i++) {
    let least = Infinity;
    for (const j of near) { const g = (pos[i * 3] - pos[j * 3]) ** 2 + (pos[i * 3 + 1] - pos[j * 3 + 1]) ** 2 + (pos[i * 3 + 2] - pos[j * 3 + 2]) ** 2; if (g < least) { least = g; out[i - skin] = j; } }
  }
  lids.set(pos, out); return out;
}

const BESIDE = new WeakMap();
/// The neighbours of each point, those of an edge once for each triangle that has it: the same for everybody, every body has the same points and triangles.
function beside(index, ns) {
  if (!BESIDE.has(index)) {
    const near = Array.from({ length: ns }, () => []); BESIDE.set(index, near);
    for (let t = 0; t < index.length; t += 3) for (let j = 0; j < 3; j++) near[index[t + j]].push(index[t + (j + 1) % 3], index[t + (j + 2) % 3]);
  }
  return BESIDE.get(index);
}

/// The body dressed: `d` as characters.js npcBody() describes someone (skin, lip, beard, wear: top, pants, wraps), plus
/// the materials. Returns { vertices, indices, girth(y) → [rx, rz, the middle's z] round hips and legs (for a sarong), meta }.
export function dressHuman(h, d, { FLAT }) {
  const { n, skin: ns, bone, other, weight, index, lash, pos, seats } = h, k = d.look?.slim || 1, isHead = i => bone[i] === 2;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {                   // slimmer or broader below the neck
    const f = isHead(i) ? 1 : k;
    P[i * 3] = pos[i * 3] / 1e4 * f; P[i * 3 + 1] = pos[i * 3 + 1] / 1e4; P[i * 3 + 2] = pos[i * 3 + 2] / 1e4 * (0.5 + 0.5 * f);
  }
  if (d.look?.shape) physique(P, ns, bone, other, weight, d.look.shape);
  const fingers = jointed(P, ns, bone, index), own = i => (weight[i] ? other[i] : i < ns && fingers ? fingers.slot[i] : 0);      // hands that close (fingers.js): a point tied to one bone says there which finger it is of
  const meta = { ...h.meta, hand: fingers?.joints || null, ...mold(P, n, isHead, h.meta, measuresOf(d.look || {}), h.kin), ear: earOf(P, ns, isHead) };      // someone's own face
  // lashes grow from the lid: short on a man, longer on a woman (as they come they are long enough to look painted on)
  const roots = lidOf(h); for (let i = ns, long = (d.look?.body === 'woman' ? 0.62 : 0.34) * (d.lash || 1); i < n; i++) for (let k = 0, r = roots[i - ns]; k < 3; k++) P[i * 3 + k] = P[r * 3 + k] + (P[i * 3 + k] - P[r * 3 + k]) * long;
  let lashLong = 1e-4; for (let i = ns; i < n; i++) { const r = roots[i - ns]; lashLong = Math.max(lashLong, Math.hypot(P[i * 3] - P[r * 3], P[i * 3 + 1] - P[r * 3 + 1], P[i * 3 + 2] - P[r * 3 + 2])); }
  N.set(normals(P, index, lash));

  // the skin's colour, and in the uv how much light its hollows get; brows, lips and beard are painted by the shader.
  const m = meta.mouth, colour = [], near = beside(index, ns);
  const light = hollows(P, N, near, ns);
  for (let i = 0; i < ns; i++) colour.push(d.skin);

  // What each garment covers, as a field: metres inside its nearest edge, negative outside. An edge falls where the
  // field is zero, wherever that is between two points of the mesh, so hems and necklines are smooth lines.
  const wear = d.wear || {}, garments = [];
  let neckZ = 0, necks = 0;
  for (let i = 0; i < ns; i++) if (Math.abs(P[i * 3 + 1] - 1.47) < 0.012 && Math.abs(P[i * 3]) < 0.07) { neckZ += P[i * 3 + 2]; necks++; }
  neckZ /= necks || 1;
  // a singlet: wide round the neck, and cut away round the arms, less and less towards the armpit
  const bare = (i, x, y, z) => (ARMS.has(bone[i]) ? -0.02 : Math.min(y - wear.top.from, Math.hypot(x, (y - 1.485) * 0.86, z - neckZ - 0.012) - 0.11 + 0.02 * clamp((neckZ - z) / 0.05, 0, 1), y < 1.19 ? 1 : 0.148 + (Math.max(0, 1.4 - y) / 0.17) ** 2 * 0.075 - Math.abs(x)));
  if (wear.top) garments.push({ ...wear.top, push: 0.0095, hang: 0.045,
    field: (i, x, y, z) => bone[i] === 2 || y > 1.52 ? -0.02 : wear.top.armless ? bare(i, x, y, z) : Math.min(wear.top.rib && ARMS.has(bone[i]) ? 1 : y - wear.top.from, Math.hypot(x, (y - (wear.top.rib ? 1.497 : 1.485)) * 0.9, z - neckZ - (wear.top.rib ? 0.006 : 0.012)) - (wear.top.open ? 0.08 : wear.top.rib ? 0.07 : 0.084) + 0.022 * clamp((neckZ - z) / 0.05, 0, 1),
      wear.top.open && z > neckZ ? Math.abs(x) - (y - wear.top.open) * 0.36 : 1, ARMS.has(bone[i]) ? y - (wear.top.sleeve || 1.19) : 1) });
  if (wear.pants) garments.push({ ...wear.pants, push: 0.006, hang: 0.04,
    field: (i, x, y) => ARMS.has(bone[i]) || bone[i] === 2 ? -0.02 : Math.min(y - wear.pants.y0, wear.pants.y1 - y) });
  const wraps = wear.wraps || [], under = wraps.length ? [Math.min(...wraps.map(w => w.y0)) + 0.03, Math.max(...wraps.map(w => w.y1)) - 0.025] : null;
  const hidden = (i, y) => under && y > under[0] && y < under[1] && (LEGS.has(bone[i]) || bone[i] === 1) && !ARMS.has(bone[i]) || wear.shoes && y < 0.074 && (bone[i] > 10 || LEGS.has(bone[i]));   // inside the sarong, whose hem goes with the shins; or inside a shoe

  const out = [], tris = [], uvs = [], from = [];
  const put = (i, c, mat, push) => {
    out.push(P[i * 3] + N[i * 3] * push, P[i * 3 + 1] + N[i * 3 + 1] * push, P[i * 3 + 2] + N[i * 3 + 2] * push, N[i * 3], N[i * 3 + 1], N[i * 3 + 2], c[0], c[1], c[2], mat, bone[i], own(i), weight[i] / 255);
    if (i < ns) from.push(out.length / 13 - 1, i);
    if (i < ns) uvs.push(light[i], -1);               // -1: the first number is light, not a place on a cloth
    else { const r = roots[i - ns]; uvs.push(1, -2 - Math.min(1, Math.hypot(P[i * 3] - P[r * 3], P[i * 3 + 1] - P[r * 3 + 1], P[i * 3 + 2] - P[r * 3 + 2]) / lashLong)); }      // a lash: how far out from the lid
    return out.length / 13 - 1;
  };
  // A sleeve is a tube round the arm, as wide below as it was at the shoulder, or nearly; a long one closes at the wrist.
  const sleeves = (S, has) => {
    const B = 40, A = 16, y0 = 0.8, dy = 0.0155, low = wear.top.sleeve || 1.19, short = low > 1.1;
    for (const side of [1, -1]) {
      const list = [], mid = new Float32Array(B * 3), r = new Float32Array(B * A), at = y => clamp((y - y0) / dy, 0, B - 1.01);
      for (let i = 0; i < ns; i++) if (ARMS.has(bone[i]) && P[i * 3] * side > 0 && P[i * 3 + 1] > low - 0.05 && P[i * 3 + 1] < 1.33) { const k = Math.round(at(P[i * 3 + 1])); mid[k * 3] += P[i * 3]; mid[k * 3 + 1] += P[i * 3 + 2]; mid[k * 3 + 2]++; if (has(i)) list.push(i); }
      const some = []; for (let k = 0; k < B; k++) if (mid[k * 3 + 2]) { mid[k * 3] /= mid[k * 3 + 2]; mid[k * 3 + 1] /= mid[k * 3 + 2]; some.push(k); }
      if (!some.length) continue;
      for (let k = 0; k < B; k++) if (!mid[k * 3 + 2]) { const q = some.reduce((a, b) => (Math.abs(b - k) < Math.abs(a - k) ? b : a)); mid[k * 3] = mid[q * 3]; mid[k * 3 + 1] = mid[q * 3 + 1]; }
      for (let pass = 0; pass < 20; pass++) for (let j = 0; j < 2; j++) { let last = mid[j]; for (let k = 1; k < B - 1; k++) { const was = mid[k * 3 + j]; mid[k * 3 + j] = (last + was * 2 + mid[k * 3 + 3 + j]) / 4; last = was; } }
      const spot = i => { const y = at(P[i * 3 + 1]), k = Math.floor(y), f = y - k, cx = mid[k * 3] * (1 - f) + mid[k * 3 + 3] * f, cz = mid[k * 3 + 1] * (1 - f) + mid[k * 3 + 4] * f, x = S[i * 3] - cx, z = S[i * 3 + 2] - cz; return { y, k, f, cx, cz, x, z, d: Math.hypot(x, z), a: (Math.atan2(x, z) / (Math.PI * 2) + 1) % 1 * A }; };
      for (const i of list) { const o = spot(i), q = Math.round(o.y) * A + Math.round(o.a) % A; r[q] = Math.max(r[q], o.d); }
      for (let k = B - 2; k >= 0; k--) for (let a = 0; a < A; a++) r[k * A + a] = Math.max(r[k * A + a], r[(k + 1) * A + a] * (short ? 0.997 : wear.top.fitted ? 0.955 : 0.985));
      for (let pass = 0; pass < 10; pass++) { const was = r.slice(); for (let k = 1; k < B - 1; k++) for (let a = 0; a < A; a++) r[k * A + a] = (was[k * A + a] * 2 + was[k * A + (a + 1) % A] + was[k * A + (a + A - 1) % A] + (was[(k + 1) * A + a] || was[k * A + a]) + was[(k - 1) * A + a]) / 6; }
      for (const i of list) {
        const o = spot(i), a0 = Math.floor(o.a) % A, fa = o.a - Math.floor(o.a), W = k => r[k * A + a0] * (1 - fa) + r[k * A + (a0 + 1) % A] * fa, to = W(o.k) * (1 - o.f) + W(o.k + 1) * o.f, y = P[i * 3 + 1];
        const cuff = short ? 1 : ease(low + 0.012, low + 0.075, y), f = 1 + (Math.max(to, o.d) + 0.004 * (short ? 1.6 : 1) - o.d) / Math.max(o.d, 1e-4) * ease(1.33, 1.27, y) * cuff;
        S[i * 3] = o.cx + o.x * f; S[i * 3 + 2] = o.cz + o.z * f;
      }
    }
  };
  // Cloth hangs from the body rather than printing it: over what a garment covers, the surface is relaxed by about
  // `hang` metres, and the skin well inside is not drawn at all, so nothing shows through or shapes the cloth.
  const loosen = (S, g, has) => {
    if (g === garments[0] && wear.top) {            // below the chest a shirt spans what is hollow, and hangs from what stands out
      const A = 40, H = 34, y0 = 0.86, r = new Float32Array(A * H), mid = new Float32Array(H * 2), all = new Float32Array(H);
      const row = y => clamp((y - y0) / 0.0125, 0, H - 1), list = [];
      for (let i = 0; i < ns; i++) if (has(i) && !ARMS.has(bone[i]) && S[i * 3 + 1] < y0 + H * 0.0125) { list.push(i); const k = Math.round(row(S[i * 3 + 1])); mid[k * 2] += S[i * 3]; mid[k * 2 + 1] += S[i * 3 + 2]; all[k]++; }
      let cx = 0, cz = 0, c = 0; for (let k = 0; k < H; k++) { cx += mid[k * 2]; cz += mid[k * 2 + 1]; c += all[k]; } cx /= c || 1; cz /= c || 1;
      const spot = i => { const x = S[i * 3] - cx, z = S[i * 3 + 2] - cz; return [Math.hypot(x, z), (Math.atan2(x, z) / (Math.PI * 2) + 1) % 1 * A, row(S[i * 3 + 1])]; };
      for (const i of list) { const [d, a, k] = spot(i), at = Math.round(k) * A + Math.round(a) % A; r[at] = Math.max(r[at], d); }
      let wide = r.slice();
      for (let k = 0; k < H; k++) for (let a = 0; a < A; a++) { let m = 0; for (let dk = -3; dk <= 3; dk++) for (let da = -4; da <= 4; da++) { const q = k + dk; if (q >= 0 && q < H) m = Math.max(m, r[q * A + (a + da + A) % A] * Math.cos(da / A * Math.PI * 2 * 0.8)); } wide[k * A + a] = m; }
      for (let pass = 0; pass < 4; pass++) { const was = wide.slice(); for (let k = 0; k < H; k++) for (let a = 0; a < A; a++) wide[k * A + a] = (was[k * A + a] * 2 + was[k * A + (a + 1) % A] + was[k * A + (a + A - 1) % A] + was[Math.max(0, k - 1) * A + a] + was[Math.min(H - 1, k + 1) * A + a]) / 6; }
      const tucked = (d.wear?.wraps || []).length, start = Math.round(row(1.2));
      if (!wear.top.fitted) for (let k = start; k >= 0; k--) for (let a = 0; a < A; a++) wide[k * A + a] = Math.max(wide[k * A + a], wide[(k + 1) * A + a] * 0.9965);      // straight down from there: cloth does not follow a waist
      for (const i of list) {
        const [d, a, k] = spot(i), k0 = Math.min(H - 2, Math.floor(k)), a0 = Math.floor(a) % A, fk = k - k0, fa = a - Math.floor(a), W = (q, b) => wide[q * A + b % A];
        const to = (W(k0, a0) * (1 - fa) + W(k0, a0 + 1) * fa) * (1 - fk) + (W(k0 + 1, a0) * (1 - fa) + W(k0 + 1, a0 + 1) * fa) * fk, f = Math.max(1, 1 + (to / Math.max(d, 1e-4) - 1) * (wear.top.fitted ? (wear.top.armless ? 0.2 : 0.5) + 0.45 * ease(0.03, -0.05, S[i * 3 + 2] - cz) : 0.85) * ease(y0 + H * 0.0125, 1.12, S[i * 3 + 1]));
        const kept = tucked ? 1 - ease(1.085, 1.02, S[i * 3 + 1]) * 0.94 : 1, g = 1 + (f - 1) * kept;       // tucked into a sash, it comes in and spills a little over it
        S[i * 3] = cx + (S[i * 3] - cx) * g; S[i * 3 + 2] = cz + (S[i * 3 + 2] - cz) * g;
      }
      if (wear.top.rib) for (const i of list) { const f = 1 - 0.055 * ease(wear.top.from + 0.085, wear.top.from + 0.045, S[i * 3 + 1]); S[i * 3] = cx + (S[i * 3] - cx) * f; S[i * 3 + 2] = cz + (S[i * 3 + 2] - cz) * f; }      // gathered into its ribbed hem
      if (!wear.top.armless) sleeves(S, has);
    } else if (g.y1 === wear.pants?.y1) {            // trouser legs are wider than legs, more and more towards a short hem
      const short = wear.pants.y0 > 0.4, B = 60, A = 24, mid = new Float32Array(B * 3), r = [new Float32Array(B * A), new Float32Array(B * A)];
      for (let i = 0; i < ns; i++) if (LEGS.has(bone[i]) && bone[i] !== 0 && P[i * 3] > 0) { const k = clamp(Math.round(P[i * 3 + 1] / 0.02), 0, B - 1); mid[k * 3] += P[i * 3]; mid[k * 3 + 1] += P[i * 3 + 2]; mid[k * 3 + 2]++; }
      for (let k = 0; k < B; k++) if (mid[k * 3 + 2]) { mid[k * 3] /= mid[k * 3 + 2]; mid[k * 3 + 1] /= mid[k * 3 + 2]; } else if (k) { mid[k * 3] = mid[k * 3 - 3]; mid[k * 3 + 1] = mid[k * 3 - 2]; }
      for (let pass = 0; pass < 24; pass++) for (let j = 0; j < 2; j++) { let last = mid[j]; for (let k = 1; k < B - 1; k++) { const was = mid[k * 3 + j]; mid[k * 3 + j] = (last + was * 2 + mid[k * 3 + 3 + j]) / 4; last = was; } }      // the line down the middle of a leg, without the grain of the mesh
      const spot = i => {
        const y = clamp(P[i * 3 + 1] / 0.02, 0, B - 1.01), k = Math.floor(y), f = y - k, side = P[i * 3] < 0 ? -1 : 1, cx = mid[k * 3] * (1 - f) + mid[k * 3 + 3] * f, cz = mid[k * 3 + 1] * (1 - f) + mid[k * 3 + 4] * f;
        const x = S[i * 3] * side - cx, z = S[i * 3 + 2] - cz;
        return { y, k, f, side, cx, cz, x, z, d: Math.hypot(x, z), a: (Math.atan2(x, z) / (Math.PI * 2) + 1) % 1 * A };
      }, list = [];
      for (let i = 0; i < ns; i++) if (has(i) && LEGS.has(bone[i]) && P[i * 3 + 1] < 0.93) { list.push(i); const o = spot(i), R = r[o.side < 0 ? 1 : 0], at = Math.round(o.y) * A + Math.round(o.a) % A; if (P[i * 3 + 1] < 0.86) R[at] = Math.max(R[at], o.d); }
      for (const R of r) {                          // straight down from the thigh: each height as wide as the one above, or nearly
        for (let k = B - 2; k >= 0; k--) for (let a = 0; a < A; a++) R[k * A + a] = Math.max(R[k * A + a], R[(k + 1) * A + a] * (wear.pants.close ? 0.975 : short ? 0.998 : wear.pants.denim ? 0.97 : 0.986));
        for (let pass = 0; pass < 18; pass++) { const was = R.slice(); for (let k = 1; k < B - 1; k++) for (let a = 0; a < A; a++) { const q = [was[k * A + (a + 1) % A], was[k * A + (a + A - 1) % A], was[(k + 1) * A + a] || was[k * A + a], was[(k - 1) * A + a]]; R[k * A + a] = (was[k * A + a] * 2 + q[0] + q[1] + q[2] + q[3]) / 6; } }
      }
      for (const i of list) {
        const o = spot(i), R = r[o.side < 0 ? 1 : 0], a0 = Math.floor(o.a) % A, fa = o.a - Math.floor(o.a), W = k => R[k * A + a0] * (1 - fa) + R[k * A + (a0 + 1) % A] * fa;
        const to = W(o.k) * (1 - o.f) + W(o.k + 1) * o.f, f = Math.max(0.96, 1 + ((to + (wear.pants.close ? 0.003 : 0.007)) / Math.max(o.d, 1e-4) - 1) * ease(0.9, 0.8, P[i * 3 + 1]));
        const inner = Math.max(0, -o.x / Math.max(o.d, 1e-4)), meet = 1 - ease(0.58, 0.74, P[i * 3 + 1]) * ease(0.9, 0.84, P[i * 3 + 1]) * inner * inner;      // the two legs touch under the seat: no daylight there
        S[i * 3] = o.side * Math.max(0.003, (o.cx + o.x * f) * meet); S[i * 3 + 2] = o.cz + o.z * f;
      }
    }
  };
  const worn = garments.map(g => {
    const on = new Uint8Array(ns), F = new Float32Array(ns);
    for (let i = 0; i < ns; i++) on[i] = (F[i] = g.field(i, P[i * 3], P[i * 3 + 1], P[i * 3 + 2])) >= 0 ? 1 : 0;
    let deep = on.slice();
    for (let ring = 0; ring < 2; ring++) { const was = deep.slice(); for (let i = 0; i < ns; i++) if (was[i] && near[i].some(j => !was[j])) deep[i] = 0; }
    let S = P.slice(0, ns * 3);
    const rate = new Float32Array(ns), steps = 60, { from, list } = flattened(near, ns), slack = [];      // slack: the points of the cloth that give
    for (let i = 0; i < ns; i++) if (on[i] && near[i].length) {
      let e = 0;
      for (const j of near[i]) e += (P[i * 3] - P[j * 3]) ** 2 + (P[i * 3 + 1] - P[j * 3 + 1]) ** 2 + (P[i * 3 + 2] - P[j * 3 + 2]) ** 2;
      rate[i] = Math.min(0.6, g.hang ** 2 / steps / (e / near[i].length + 1e-9)) * (ARMS.has(bone[i]) ? 0.25 : 1);
      if (rate[i]) slack.push(i);
    }
    for (let k = 0, T = S.slice(); k < steps; k++) {
      for (const i of slack) {
        const a = from[i], b = from[i + 1], n = b - a, o = i * 3, much = rate[i]; let x = 0, y = 0, z = 0;
        for (let l = a; l < b; l++) { const q = list[l] * 3; x += S[q]; y += S[q + 1]; z += S[q + 2]; }
        T[o] = S[o] + (x / n - S[o]) * much; T[o + 1] = S[o + 1] + (y / n - S[o + 1]) * much; T[o + 2] = S[o + 2] + (z / n - S[o + 2]) * much;
      }
      [S, T] = [T, S];
    }
    const flat = new Uint8Array(ns);
    if (g === garments[0] && wear.top) {            // a shirt is cut full: drawn across the chest, not round its detail
      for (const side of [1, -1]) {
        let tip = -1, finest = 1;                     // where MakeHuman's chest is modelled finest
        for (let i = 0; i < ns; i++) if (deep[i] && bone[i] === 1 && P[i * 3] * side > 0.04 && P[i * 3 + 1] > 1.1 && P[i * 3 + 1] < 1.36 && P[i * 3 + 2] > 0.03) {
          let e = 0;
          for (const q of near[i]) e += Math.hypot(P[i * 3] - P[q * 3], P[i * 3 + 1] - P[q * 3 + 1], P[i * 3 + 2] - P[q * 3 + 2]) / near[i].length;
          if (e < finest) { finest = e; tip = i; }
        }
        if (tip < 0) continue;
        const part = [];
        for (let i = 0; i < ns; i++) if (deep[i] && Math.hypot(P[i * 3] - P[tip * 3], P[i * 3 + 1] - P[tip * 3 + 1], P[i * 3 + 2] - P[tip * 3 + 2]) < 0.062) { part.push(i); flat[i] = 1; }
        for (let k = 0; k < 220; k++) for (const i of part) for (let j = 0; j < 3; j++) { let m = 0; for (const q of near[i]) m += S[q * 3 + j]; S[i * 3 + j] += (m / near[i].length - S[i * 3 + j]) * 0.9; }
      }
    }
    const M = normals(S, index);                    // off the skin by its thickness: along its own surface inside, so as not to print the body again
    for (let i = 0; i < ns; i++) if (on[i] || near[i].some(q => on[q])) {
      const o = (S[i * 3] - P[i * 3]) * N[i * 3] + (S[i * 3 + 1] - P[i * 3 + 1]) * N[i * 3 + 1] + (S[i * 3 + 2] - P[i * 3 + 2]) * N[i * 3 + 2];
      const more = deep[i] ? g.push : Math.max(0, g.push - o), D = deep[i] ? M : N;
      for (let j = 0; j < 3; j++) S[i * 3 + j] += D[i * 3 + j] * more;
    }
    loosen(S, g, i => on[i] || near[i].some(q => on[q]));
    const top = g === garments[0] && !!wear.top, worn_ = []; for (let i = 0; i < ns; i++) if (on[i]) worn_.push(i);
    crease(S, normals(S, index), worn_, { seed: ownSeed(d.look?.who), part: i => (top ? ARMS.has(bone[i]) ? 'sleeve' : 'trunk' : 'leg'), inside: i => F[i], tucked: top && !!(wear.wraps || []).length, low: top ? wear.top.sleeve || 1.19 : wear.pants?.y0 || 0, loose: top ? (wear.top.fitted ? 0.45 : wear.top.armless ? 0.6 : wear.top.rib ? 0.8 : 1) : wear.pants?.denim ? 0.7 : 1 });
    const H = S.slice();                            // the corners just past an edge, brought back onto it
    for (let i = 0; i < ns; i++) if (!on[i]) {
      let c = 0, x = 0, y = 0, z = 0;
      for (const q of near[i]) if (on[q]) { const t = clamp(F[q] / (F[q] - F[i]), 0, 1); c++; x += S[q * 3] + (S[i * 3] - S[q * 3]) * t; y += S[q * 3 + 1] + (S[i * 3 + 1] - S[q * 3 + 1]) * t; z += S[q * 3 + 2] + (S[i * 3 + 2] - S[q * 3 + 2]) * t; }
      if (c) { H[i * 3] = x / c; H[i * 3 + 1] = y / c; H[i * 3 + 2] = z / c; }
    }
    return { g, on, deep, flat, M, S: H, light: hollows(H, normals(H, index), near, ns, 22), at: new Int32Array(ns).fill(-1) };
  });
  const skinAt = new Int32Array(n).fill(-1), lashColour = d.skin.map(c => c * (d.look?.body === 'woman' ? 0.14 : 0.3));
  const skinV = i => skinAt[i] >= 0 ? skinAt[i] : (skinAt[i] = put(i, colour[i] || lashColour, i < ns ? d.skinMat : FLAT, i < ns && worn.some(w => w.on[i]) ? -0.007 : 0));   // drawn in a little under cloth
  const bell = (v, at, wide) => Math.exp(-(((v - at) / wide) ** 2));
  const washed = (c, i) => {                        // jeans go pale where they are worn: the front of the thighs, the knees, the seat; and stay dark along the seams
    const y = P[i * 3 + 1], front = Math.max(0, N[i * 3 + 2]), back = Math.max(0, -N[i * 3 + 2]), pale = 0.42 * front * bell(y, 0.7, 0.14) + 0.26 * front * bell(y, 0.49, 0.05) + 0.26 * back * bell(y, 0.86, 0.07) + 0.14 * back * bell(y, 0.52, 0.05), seam = 0.2 * (1 - Math.max(front, back)) ** 2;
    return c.map((v, j) => (v + ([0.8, 0.83, 0.86][j] - v) * pale) * (1 - seam));
  };
  const cloth = (w, i) => {
    if (w.at[i] >= 0) return w.at[i];
    const { S, g } = w, tuck = w !== worn[0] && worn[0].on[i] ? -0.008 : 0, c = g.denim ? washed(g.colour, i) : g.colour;       // and the waist of trousers under the shirt
    out.push(S[i * 3] + N[i * 3] * tuck, S[i * 3 + 1], S[i * 3 + 2] + N[i * 3 + 2] * tuck, 0, 0, 0, c[0], c[1], c[2], g.mat, bone[i], weight[i] ? other[i] : 0, weight[i] / 255);   // its normals come from its own triangles, in Shape.done()
    uvs.push(1 - (1 - w.light[i]) * (N[i * 3 + 2] < 0 && !ARMS.has(bone[i]) ? 0.32 : ARMS.has(bone[i]) ? 0.5 : 0.3), -1);        // cloth bridges what the skin under it folds into
    return w.at[i] = out.length / 13 - 1;
  };
  for (let t = 0; t < index.length; t += 3) {
    const v = [index[t], index[t + 1], index[t + 2]];
    if (v.every(i => hidden(i, P[i * 3 + 1]))) continue;
    if (!worn.some(w => v.every(i => w.deep[i] || w.on[i] && w.flat[i]) || v.some(i => w.flat[i]) && v.every(i => w.on[i]))) tris.push(skinV(v[0]), skinV(v[1]), skinV(v[2]));
    for (let k = 0; k < worn.length; k++) {
      const w = worn[k];
      if (!v.some(i => w.on[i]) || worn.slice(0, k).some(o => v.every(i => o.deep[i]))) continue;
      tris.push(cloth(w, v[0]), cloth(w, v[1]), cloth(w, v[2]));
    }
  }
  const eyeY = meta.eyes[0][1];                     // the upper lashes only: the lower ones read as kohl at this size
  for (let t = 0; t < lash.length; t += 3) if ((P[lash[t] * 3 + 1] + P[lash[t + 1] * 3 + 1] + P[lash[t + 2] * 3 + 1]) / 3 > eyeY - 0.001) tris.push(skinV(lash[t]), skinV(lash[t + 1]), skinV(lash[t + 2]));

  // Behind the lips the head is hollow: a curved wall there, on which the shader paints the dark of the mouth and the upper
  // teeth.
  for (let r = 0, at = out.length / 13; r < 5; r++) for (let q = 0; q < 9; q++) {
    const x = (q / 4 - 1) * 0.0245 * Math.min(1.08, meta.wide || 1), y = m[1] + 0.0085 - r * 0.0055;
    out.push(x, y, m[2] - 0.0142 - 17 * x * x, x * 20, 0, Math.sqrt(Math.max(0, 1 - 400 * x * x)), ...d.skin, MOUTH, 2, 2, 0); uvs.push(1, -1);
    if (r && q) { const p = at + r * 9 + q; tris.push(p, p - 9, p - 1, p - 1, p - 9, p - 10); }
  }

  // The edges: a neckline, a cuff or a hem is a band of its own, a little thicker than the cloth, along a smoothed line.
  const band = (w, test, profile, { width = 0.16, gap = 0, steps = 56, upright = false } = {}) => {
    const pts = [], U = upright ? 1 : 0, H = 1 - U;             // upright: a loop that stands on edge, round an arm
    let cx = 0, cz = 0;
    for (let i = 0; i < ns; i++) if (!w.on[i] && near[i].some(q => w.on[q]) && test(i, w.S[i * 3], w.S[i * 3 + 1], w.S[i * 3 + 2])) { pts.push(i); cx += w.S[i * 3 + U]; cz += w.S[i * 3 + 2]; }
    if (pts.length < 6) return;
    cx /= pts.length; cz /= pts.length;
    const angle = pts.map(i => Math.atan2(w.S[i * 3 + U] - cx, w.S[i * 3 + 2] - cz)), line = [];
    for (let q = 0; q < steps; q++) {
      const a = gap + (Math.PI * 2 - gap * 2) * q / (gap ? steps - 1 : steps), sum = [0, 0, 0, 0, 0, 0];
      let all = 1e-9, best = pts[0], least = 9;
      pts.forEach((i, j) => {
        const off = Math.abs(((angle[j] - a) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI), g = Math.exp(-((off / width) ** 2)) + 1e-6;
        all += g; if (off < least) { least = off; best = i; }
        const x = w.S[i * 3 + U] - cx, z = w.S[i * 3 + 2] - cz;
        [Math.hypot(x, z), w.S[i * 3 + H], 0, w.M[i * 3], w.M[i * 3 + 1], w.M[i * 3 + 2]].forEach((v, c) => { sum[c] += v * g; });
      });
      const r = sum[0] / all, l = Math.hypot(sum[3], sum[4], sum[5]) || 1;
      line.push({ a, p: upright ? [sum[1] / all, cx + Math.sin(a) * r, cz + Math.cos(a) * r] : [cx + Math.sin(a) * r, sum[1] / all, cz + Math.cos(a) * r], n: [sum[3] / l, sum[4] / l, sum[5] / l], i: best });
    }
    const first = out.length / 13, closed = !gap;
    line.forEach((o, q) => {
      const b = line[closed ? (q + 1) % steps : Math.min(steps - 1, q + 1)].p, a = line[closed ? (q + steps - 1) % steps : Math.max(0, q - 1)].p;
      let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...t) || 1; t = t.map(v => v / l);
      const off = [t[1] * o.n[2] - t[2] * o.n[1], t[2] * o.n[0] - t[0] * o.n[2], t[0] * o.n[1] - t[1] * o.n[0]];      // from the cloth out past its edge
      for (const [past, up, tall = 0, out_ = 0, shade = 1] of profile(o.a)) {
        const c = w.g.edge || w.g.colour, rx = Math.sin(o.a), rz = Math.cos(o.a);
        out.push(o.p[0] - off[0] * past * w.sense + o.n[0] * up + rx * out_, o.p[1] - off[1] * past * w.sense + o.n[1] * up + tall, o.p[2] - off[2] * past * w.sense + o.n[2] * up + rz * out_, 0, 0, 0, c[0], c[1], c[2], w.g.mat, bone[o.i], weight[o.i] ? other[o.i] : 0, weight[o.i] / 255);
        uvs.push(shade, -1);
      }
    });
    const across = profile(1).length;
    for (let q = 0; q < (closed ? steps : steps - 1); q++) for (let j = 0; j < across - 1; j++) {
      const a = first + q * across + j, b = first + ((q + 1) % steps) * across + j;
      tris.push(a, a + 1, b, b, a + 1, b + 1);
    }
  };
  const knit = (tall, steps) => a => { const k = Math.round(a / (Math.PI * 2) * steps) % 2, s = k ? 0.8 : 1, d = k ? 0 : 0.0009; return [[0, 0, -0.001, -0.001, 0.6], [0, 0, -0.002, 0.0026 + d, 0.8 * s], [0, 0, tall * 0.2, 0.0042 + d, s], [0, 0, tall * 0.8, 0.0042 + d, s], [0, 0, tall * 0.97, 0.0032 + d, 0.8 * s], [0, 0, tall, -0.001, 0.6]]; };      // a ribbed band, straight up from the edge
  const crew = wide => a => { const k = Math.round(a / (Math.PI * 2) * 96) % 2, s = k ? 0.8 : 1, d = k ? 0 : 0.0007; return [[0.004, -0.003, 0, 0, 0.55], [0.0062, 0.0008 + d, 0, 0, 0.85 * s], [0.003, 0.0034 + d, 0, 0, s], [-wide * 0.75, 0.0036 + d, 0, 0, s], [-wide, 0.0022, 0, 0, 0.6], [-wide - 0.0022, 0.0004, 0, 0, 0.5]]; };      // a crew neck
  const ribbing = wide => () => [[0.003, -0.002, 0, 0, 0.7], [0.0042, 0.0006, 0, 0, 0.95], [0.0026, 0.0026], [-wide * 0.6, 0.0028], [-wide, 0.0012, 0, 0, 0.85], [-wide - 0.0012, -0.0012, 0, 0, 0.7]];
  if (wear.top) {
    const w = worn[0], atNeck = (i, x, y, z) => !ARMS.has(bone[i]) && y > (wear.top.open ? wear.top.open - 0.02 : wear.top.armless ? 1.32 : 1.36) && Math.abs(x) < (wear.top.armless ? 0.128 : 0.14);
    w.sense = 1;
    if (wear.top.collar) band(w, (i, x, y, z) => atNeck(i, x, y, z) && y > 1.4, a => {      // a shirt's: up round the neck, folded over, two points in front
      const point = Math.exp(-(((Math.PI - Math.abs(a - Math.PI)) - 0.42) ** 2) / 0.05);
      return [[0, -0.002, 0, 0, 0.6], [0, 0.001, 0.009, -0.003, 0.7], [0, 0.002, 0.021, -0.005, 0.9], [0, 0.003, 0.0245, -0.001], [0, 0.004, 0.021, 0.004], [0, 0.005, 0.003, 0.009], [0, 0.006, -0.012 - 0.018 * point, 0.013 + 0.006 * point, 0.95], [0, 0.0045, -0.012 - 0.018 * point, 0.011 + 0.006 * point, 0.6]];
    }, { gap: 0.4, width: 0.2 });
    band(w, atNeck, wear.top.rib ? crew(0.0195) : ribbing(wear.top.collar ? 0.005 : 0.0105), { width: wear.top.open ? 0.1 : 0.17, steps: wear.top.rib ? 96 : 72 });
    if (wear.top.armless) for (const side of [1, -1]) { w.sense = -side; band(w, (i, x, y) => x * side > 0.128 && y > 1.17, ribbing(0.0085), { width: 0.24, steps: 44, upright: true }); w.sense = 1; }
    else for (const side of [1, -1]) band(w, (i, x, y) => ARMS.has(bone[i]) && x * side > 0 && y < (wear.top.sleeve || 1.19) + 0.05, wear.top.rib ? knit(0.052, 40) : ribbing(0.008), { width: 0.45, steps: wear.top.rib ? 40 : 28 });
    if (!wraps.length) band(w, (i, x, y) => !ARMS.has(bone[i]) && y < wear.top.from + 0.05, wear.top.rib ? knit(0.055, 120) : ribbing(0.009), { width: 0.2, steps: wear.top.rib ? 120 : 56 });      // tucked in under a sarong
  }
  if (wear.pants) for (const side of [1, -1]) { const w = worn.find(o => o.g.y1 === wear.pants.y1); w.sense = 1; band(w, (i, x, y) => x * side > 0 && y < wear.pants.y0 + 0.05, ribbing(0.012), { width: 0.4, steps: 32 }); }

  // how wide hips and legs are at each height, for a sarong to go round them
  const girth = [];
  for (let s = 0; s <= 24; s++) {
    const y = s * 0.05;
    let rx = 0.06, back = 0, front = 0, any = false;
    for (let i = 0; i < ns; i++) if ((LEGS.has(bone[i]) || bone[i] === 1) && Math.abs(P[i * 3 + 1] - y) < 0.03) { const A = y > 0.94 && worn[0]?.on[i] ? worn[0].S : P, z = A[i * 3 + 2]; rx = Math.max(rx, Math.abs(A[i * 3])); back = any ? Math.min(back, z) : z; front = any ? Math.max(front, z) : z; any = true; }
    girth.push([rx, Math.max(0.05, (front - back) / 2), (front + back) / 2]);
  }
  // the outline of each foot on the ground and the height of its top, for sandals: [z, inner x, outer x] and a function
  const feet = [1, -1].map(side => {
    const mine = []; for (let i = 0; i < ns; i++) if (P[i * 3] * side > 0 && P[i * 3 + 1] < 0.13) mine.push(i);
    let z0 = 9, z1 = -9; for (const i of mine) if (P[i * 3 + 1] < 0.03) { z0 = Math.min(z0, P[i * 3 + 2]); z1 = Math.max(z1, P[i * 3 + 2]); }
    const line = Array.from({ length: 13 }, (_, k) => { const z = z0 + (z1 - z0) * (0.5 - 0.5 * Math.cos(k / 12 * Math.PI)); let a = 9, b = -9; for (const i of mine) if (P[i * 3 + 1] < 0.04 && Math.abs(P[i * 3 + 2] - z) < 0.013) { a = Math.min(a, P[i * 3] * side); b = Math.max(b, P[i * 3] * side); } return [z, a, b]; });
    // and, for a closed shoe, the outline of the foot at each height with all that stands above it, and the leather round it
    const A = 30, low = P.length ? mine.filter(i => P[i * 3 + 1] < 0.1) : [], rings = !wear.shoes ? null : [[0.012, 0], [0.022, 0], [0.032, 0.007], [0.04, 0.02], [0.05, 0.035], [0.062, 0.05], [0.075, 0.063], [0.088, 0.076]].map(([y, from], j) => {
      const up = low.filter(i => P[i * 3 + 1] >= from), far = Array.from({ length: A }, (_, k) => { const a = k / A * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a); let m = -9; for (const i of up) m = Math.max(m, P[i * 3] * dx + P[i * 3 + 2] * dz); return m; });
      for (let pass = 0; pass < 2; pass++) { const was = far.slice(); for (let k = 0; k < A; k++) far[k] = (was[k] * 2 + was[(k + 1) % A] + was[(k + A - 1) % A]) / 4; }      // no toe stands out of it
      const more = [0.0065, 0.0075, 0.0045, 0.0055, 0.006, 0.0055, 0.005, 0.0045][j], d = 2 * Math.PI / A;
      return { y, at: far.map((_, k) => { const p = far[k] + more, q = far[(k + 1) % A] + more, a = k * d, b = a + d, s = Math.sin(d); return [(p * Math.sin(b) - q * Math.sin(a)) / s, (q * Math.cos(a) - p * Math.cos(b)) / s]; }) };
    });
    return { side, line, rings, top: (x, z) => { let y = 0; for (const i of mine) if (Math.hypot(P[i * 3] - x, P[i * 3 + 2] - z) < 0.009) y = Math.max(y, P[i * 3 + 1]); return y; } };
  });
  const headTris = [];
  for (let t = 0; t < index.length; t += 3) if (isHead(index[t]) && isHead(index[t + 1]) && isHead(index[t + 2])) headTris.push(index[t], index[t + 1], index[t + 2]);
  const skin = new Uint16Array(out.length / 13 * 4), woman = d.look?.body === 'woman' ? 65535 : 0;      // where each point of the skin lies on the map of skins (tools/make_skin.py), and on which of the two
  for (let k = 0; k < from.length; k += 2) { const o = from[k] * 4, i = from[k + 1] * 3; skin[o] = seats[i]; skin[o + 1] = seats[i + 1]; skin[o + 2] = seats[i + 2]; skin[o + 3] = woman; }
  return { vertices: new Float32Array(out), indices: new Uint32Array(tris), uvs: new Float32Array(uvs), skin, head: { P, N, index: headTris, ear: meta.ear }, feet, meta, girth: y => { const at = clamp(y / 0.05, 0, 23.99), k = Math.floor(at), f = at - k; return [0, 1, 2].map(j => girth[k][j] * (1 - f) + girth[k + 1][j] * f); } };
}
