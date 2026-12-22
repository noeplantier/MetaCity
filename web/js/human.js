// The body of the one played: MakeHuman's CC0 base mesh, in four builds written by tools/make_human.py (a man and a
// woman of the island, a man and a woman from elsewhere), already tied to the game's 13 bones and standing as the
// skeleton stands. Here skin, lips, a beard's shadow and clothes are laid on, in the arrays characters.js's Shape takes
// (13 floats a vertex: position, normal, colour, material, bone, other bone, its weight).

const BASE = new URL('../assets/human/', import.meta.url);
let shared = null;
const builds = new Map();

async function bytes(name) {
  const r = await fetch(new URL(name, BASE));
  if (!r.ok) throw new Error('human: ' + name + ' ' + r.status);
  return r.arrayBuffer();
}

/// Which build someone is: their body, and whether they grew up here.
export const buildOf = look => (look.body === 'woman' ? 'woman-' : 'man-') + (look.visitor ? 'caucasian' : 'asian');

/// The mesh of one build: shared topology and bones, its own positions, and where its eyes, mouth and brows are.
export async function loadHuman(build) {
  if (!shared) shared = (async () => {
    const [buf, info] = await Promise.all([bytes('human.bin'), bytes('human.json').then(b => JSON.parse(new TextDecoder().decode(b)))]);
    const [n, skin, tris, lashes] = new Uint32Array(buf, 0, 4);
    let at = 16;
    const bone = new Uint8Array(buf, at, n); at += n;
    const other = new Uint8Array(buf, at, n); at += n;
    const weight = new Uint8Array(buf, at, n); at += n + (n % 2);
    const index = new Uint16Array(buf, at, tris * 3); at += tris * 6;
    const lash = new Uint16Array(buf, at, lashes * 3);
    return { n, skin, bone, other, weight, index, lash, info };
  })();
  const s = await shared;
  if (!builds.has(build)) builds.set(build, bytes(build + '.bin').then(b => new Int16Array(b)));
  return { ...s, pos: await builds.get(build), meta: s.info.builds[build] };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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

/// The body dressed: `d` as characters.js npcBody() describes someone (skin, lip, beard, wear: top, pants, wraps), plus
/// the materials. Returns { vertices, indices, girth(y) → [rx, rz] round hips and legs (for a sarong), meta }.
export function dressHuman(h, d, { FLAT }) {
  const { n, skin: ns, bone, other, weight, index, lash, pos, meta } = h, k = d.look?.slim || 1;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {                   // slimmer or broader below the neck; a face keeps its own shape
    const f = bone[i] === 2 ? 1 : k;
    P[i * 3] = pos[i * 3] / 1e4 * f; P[i * 3 + 1] = pos[i * 3 + 1] / 1e4; P[i * 3 + 2] = pos[i * 3 + 2] / 1e4 * (0.5 + 0.5 * f);
  }
  N.set(normals(P, index, lash));

  // the colour of the skin, with the lips, the dark line between them and a beard's shadow
  const m = meta.mouth, colour = [], mix = (a, b, f) => a.map((v, j) => v + (b[j] - v) * f), ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  for (let i = 0; i < ns; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], ax = Math.abs(x), dy = y - m[1];
    let c = d.skin;
    if (bone[i] === 2 && z > m[2] - 0.1) {
      const across = 1 - (ax / 0.0245) ** 2, tall = across > 0 ? Math.sqrt(across) * (dy > 0 ? m[3] * (0.86 + 0.14 * ease(0, 0.006, ax)) : m[4]) : 0;
      const lip = d.lip && tall ? ease(-0.0006, 0.0022, tall - Math.abs(dy)) * ease(m[2] - 0.026, m[2] - 0.016, z) : 0;
      if (d.beard) {
        const limit = ax < 0.024 ? 0.021 : 0.002 + Math.max(0, ax - 0.03) * 0.7;   // up to the nose over the lip, then along the jaw to the ear
        const grown = ease(0, 0.014, limit - dy) * ease(-0.062, -0.04, dy) * ease(0, 0.012, 0.074 - ax) * (1 - lip) * d.beard.amount;
        if (grown > 0) c = mix(c, d.beard.colour, grown);
      }
      if (lip > 0) c = mix(c, d.lip.colour, lip);
      const meet = tall ? ease(0.45, 0.85, Math.abs(N[i * 3 + 1])) * ease(0.0045, 0.002, Math.abs(dy)) * ease(m[2] - 0.026, m[2] - 0.016, z) : 0;   // the faces of the lips that touch
      const inside = ax < 0.016 && Math.abs(dy) < 0.0045 && z < m[2] - 0.011 ? 1 : 0;                                                         // and the mouth behind them
      if (d.lip && (meet > 0 || inside)) c = mix(c, d.lip.colour.map(v => v * 0.3), Math.max(meet * ease(0.0245, 0.019, ax), inside));
    }
    colour.push(c);
  }

  // What each garment covers, as a field: metres inside its nearest edge, negative outside. An edge falls where the
  // field is zero, wherever that is between two points of the mesh, so hems and necklines are smooth lines.
  const wear = d.wear || {}, garments = [];
  let neckZ = 0, necks = 0;
  for (let i = 0; i < ns; i++) if (Math.abs(P[i * 3 + 1] - 1.47) < 0.012 && Math.abs(P[i * 3]) < 0.07) { neckZ += P[i * 3 + 2]; necks++; }
  neckZ /= necks || 1;
  if (wear.top) garments.push({ ...wear.top, push: 0.0095, hang: 0.045,
    field: (i, x, y, z) => bone[i] === 2 || y > 1.52 ? -0.02 : Math.min(y - wear.top.from, Math.hypot(x, (y - 1.485) * 0.9, z - neckZ - 0.012) - 0.092, ARMS.has(bone[i]) ? y - (wear.top.sleeve || 1.19) : 1) });
  if (wear.pants) garments.push({ ...wear.pants, push: 0.006, hang: 0.04,
    field: (i, x, y) => ARMS.has(bone[i]) || bone[i] === 2 ? -0.02 : Math.min(y - wear.pants.y0, wear.pants.y1 - y) });
  const wraps = wear.wraps || [], under = wraps.length ? [Math.min(...wraps.map(w => w.y0)) + 0.03, Math.max(...wraps.map(w => w.y1)) - 0.025] : null;
  const hidden = (i, y) => under && y > under[0] && y < under[1] && (LEGS.has(bone[i]) || bone[i] === 1) && !ARMS.has(bone[i]);   // inside the sarong, whose hem goes with the shins

  const out = [], tris = [];
  const put = (i, c, mat, push) => {
    out.push(P[i * 3] + N[i * 3] * push, P[i * 3 + 1] + N[i * 3 + 1] * push, P[i * 3 + 2] + N[i * 3 + 2] * push, N[i * 3], N[i * 3 + 1], N[i * 3 + 2], c[0], c[1], c[2], mat, bone[i], other[i], weight[i] / 255);
    return out.length / 13 - 1;
  };
  // Cloth hangs from the body rather than printing it: over what a garment covers, the surface is relaxed by about
  // `hang` metres, and the skin well inside is not drawn at all, so nothing shows through or shapes the cloth.
  const near = Array.from({ length: ns }, () => []);
  for (let t = 0; t < index.length; t += 3) for (let j = 0; j < 3; j++) near[index[t + j]].push(index[t + (j + 1) % 3], index[t + (j + 2) % 3]);
  const worn = garments.map(g => {
    const on = new Uint8Array(ns), F = new Float32Array(ns);
    for (let i = 0; i < ns; i++) on[i] = (F[i] = g.field(i, P[i * 3], P[i * 3 + 1], P[i * 3 + 2])) >= 0 ? 1 : 0;
    let deep = on.slice();
    for (let ring = 0; ring < 2; ring++) { const was = deep.slice(); for (let i = 0; i < ns; i++) if (was[i] && near[i].some(j => !was[j])) deep[i] = 0; }
    let S = P.slice(0, ns * 3);
    const rate = new Float32Array(ns), steps = 60;
    for (let i = 0; i < ns; i++) if (on[i] && near[i].length) {
      let e = 0;
      for (const j of near[i]) e += (P[i * 3] - P[j * 3]) ** 2 + (P[i * 3 + 1] - P[j * 3 + 1]) ** 2 + (P[i * 3 + 2] - P[j * 3 + 2]) ** 2;
      rate[i] = Math.min(0.6, g.hang ** 2 / steps / (e / near[i].length + 1e-9)) * (ARMS.has(bone[i]) ? 0.25 : 1);
    }
    for (let k = 0; k < steps; k++) {
      const T = S.slice();
      for (let i = 0; i < ns; i++) if (rate[i]) for (let j = 0; j < 3; j++) { let m = 0; for (const q of near[i]) m += S[q * 3 + j]; T[i * 3 + j] += (m / near[i].length - S[i * 3 + j]) * rate[i]; }
      S = T;
    }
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
        for (let i = 0; i < ns; i++) if (deep[i] && Math.hypot(P[i * 3] - P[tip * 3], P[i * 3 + 1] - P[tip * 3 + 1], P[i * 3 + 2] - P[tip * 3 + 2]) < 0.062) part.push(i);
        for (let k = 0; k < 220; k++) for (const i of part) for (let j = 0; j < 3; j++) { let m = 0; for (const q of near[i]) m += S[q * 3 + j]; S[i * 3 + j] += (m / near[i].length - S[i * 3 + j]) * 0.9; }
      }
    }
    const M = normals(S, index);                    // off the skin by its thickness: along its own surface inside, so as not to print the body again
    for (let i = 0; i < ns; i++) if (on[i] || near[i].some(q => on[q])) {
      const o = (S[i * 3] - P[i * 3]) * N[i * 3] + (S[i * 3 + 1] - P[i * 3 + 1]) * N[i * 3 + 1] + (S[i * 3 + 2] - P[i * 3 + 2]) * N[i * 3 + 2];
      const more = deep[i] ? g.push : Math.max(0, g.push - o), D = deep[i] ? M : N;
      for (let j = 0; j < 3; j++) S[i * 3 + j] += D[i * 3 + j] * more;
    }
    const H = S.slice();                            // the corners just past an edge, brought back onto it
    for (let i = 0; i < ns; i++) if (!on[i]) {
      let c = 0, x = 0, y = 0, z = 0;
      for (const q of near[i]) if (on[q]) { const t = clamp(F[q] / (F[q] - F[i]), 0, 1); c++; x += S[q * 3] + (S[i * 3] - S[q * 3]) * t; y += S[q * 3 + 1] + (S[i * 3 + 1] - S[q * 3 + 1]) * t; z += S[q * 3 + 2] + (S[i * 3 + 2] - S[q * 3 + 2]) * t; }
      if (c) { H[i * 3] = x / c; H[i * 3 + 1] = y / c; H[i * 3 + 2] = z / c; }
    }
    return { g, on, deep, S: H, at: new Int32Array(ns).fill(-1) };
  });
  const skinAt = new Int32Array(n).fill(-1), lashColour = d.skin.map(c => c * (d.look?.body === 'woman' ? 0.14 : 0.3));
  const skinV = i => skinAt[i] >= 0 ? skinAt[i] : (skinAt[i] = put(i, colour[i] || lashColour, i < ns ? d.skinMat : FLAT, i < ns && worn.some(w => w.on[i]) ? -0.007 : 0));   // drawn in a little under cloth
  const cloth = (w, i) => {
    if (w.at[i] >= 0) return w.at[i];
    const { S, g } = w, tuck = w !== worn[0] && worn[0].on[i] ? -0.008 : 0;       // and the waist of trousers under the shirt
    out.push(S[i * 3] + N[i * 3] * tuck, S[i * 3 + 1], S[i * 3 + 2] + N[i * 3 + 2] * tuck, 0, 0, 0, g.colour[0], g.colour[1], g.colour[2], g.mat, bone[i], other[i], weight[i] / 255);   // its normals come from its own triangles, in Shape.done()
    return w.at[i] = out.length / 13 - 1;
  };
  for (let t = 0; t < index.length; t += 3) {
    const v = [index[t], index[t + 1], index[t + 2]];
    if (v.every(i => hidden(i, P[i * 3 + 1]))) continue;
    if (!worn.some(w => v.every(i => w.deep[i]))) tris.push(skinV(v[0]), skinV(v[1]), skinV(v[2]));
    for (let k = 0; k < worn.length; k++) {
      const w = worn[k];
      if (!v.some(i => w.on[i]) || worn.slice(0, k).some(o => v.every(i => o.deep[i]))) continue;
      tris.push(cloth(w, v[0]), cloth(w, v[1]), cloth(w, v[2]));
    }
  }
  const eyeY = meta.eyes[0][1];                     // the upper lashes only: the lower ones read as kohl at this size
  for (let t = 0; t < lash.length; t += 3) if ((P[lash[t] * 3 + 1] + P[lash[t + 1] * 3 + 1] + P[lash[t + 2] * 3 + 1]) / 3 > eyeY - 0.001) tris.push(skinV(lash[t]), skinV(lash[t + 1]), skinV(lash[t + 2]));

  // how wide hips and legs are at each height, for a sarong to go round them
  const girth = [];
  for (let s = 0; s <= 22; s++) {
    const y = s * 0.05;
    let rx = 0.06, rz = 0.05;
    for (let i = 0; i < ns; i++) if (LEGS.has(bone[i]) && Math.abs(P[i * 3 + 1] - y) < 0.03) { rx = Math.max(rx, Math.abs(P[i * 3])); rz = Math.max(rz, Math.abs(P[i * 3 + 2])); }
    girth.push([rx, rz]);
  }
  return { vertices: new Float32Array(out), indices: new Uint32Array(tris), meta, girth: y => girth[clamp(Math.round(y / 0.05), 0, 22)] };
}
