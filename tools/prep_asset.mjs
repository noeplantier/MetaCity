// Prepares a raw GLB for the Island Story: checks it has UVs and a PBR material, brings it under its triangle
// budget, shrinks its textures to WebP when cwebp is installed, writes web/island/assets/models/<name>.glb and records
// its licence in web/island/assets/LICENSES.txt. It fails rather than let an asset through over budget or unlicensed.
//   node tools/prep_asset.mjs raw.glb --name stall --kind prop|far|character|hero --source ... --tool ... --license ...
//
// KTX2/Basis is deliberately not produced: the viewer has no Basis transcoder (that would be a third-party
// WebAssembly dependency), so the textures stay PNG or WebP, which every browser decodes itself.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseGLB, readAccessor } from '../web/island/js/glb.js';

const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'island', 'assets');
export const BUDGETS = {
  character: { triangles: 7500, least: 3000, texture: 512, bytes: 1 << 20 },
  far: { triangles: 2500, texture: 512, bytes: 1 << 20 },
  prop: { triangles: 1500, texture: 512, bytes: 1 << 20 },
  close: { triangles: 6000, texture: 512, bytes: 1 << 20 },          // a prop one walks right up to
  hero: { triangles: 8000, texture: 1024, bytes: 6 << 20 },
};

const primitives = json => (json.meshes || []).flatMap(m => m.primitives);
const count = json => primitives(json).reduce((n, p) => n + json.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0);

function requireShape(json) {
  if (!primitives(json).length) throw new Error('no mesh');
  for (const p of primitives(json)) {
    if (p.attributes.TEXCOORD_0 === undefined) throw new Error('a primitive has no UVs');
    if (p.indices === undefined) throw new Error('a primitive has no indices');
    if (!json.materials?.[p.material]?.pbrMetallicRoughness) throw new Error('a primitive has no PBR material');
  }
}

/// Vertex clustering: every vertex of a grid cell becomes the first one met there; flat triangles are dropped.
/// The cell grows until the mesh fits the budget. Returns the new index list of each primitive.
function simplify(gltf, budget) {
  const meshes = primitives(gltf.json).map(p => ({ p, at: readAccessor(gltf, p.attributes.POSITION).data, index: readAccessor(gltf, p.indices).data }));
  for (let cell = 0.005; cell < 4; cell *= 1.25) {
    const out = meshes.map(({ at, index }) => {
      const first = new Map(), to = i => { const k = [0, 1, 2].map(a => Math.round(at[i * 3 + a] / cell)).join(); if (!first.has(k)) first.set(k, i); return first.get(k); };
      const kept = [];
      for (let t = 0; t < index.length; t += 3) { const a = to(index[t]), b = to(index[t + 1]), c = to(index[t + 2]); if (a !== b && b !== c && c !== a) kept.push(a, b, c); }
      return kept;
    });
    if (out.reduce((n, k) => n + k.length / 3, 0) <= budget) return out;
  }
  throw new Error('cannot bring the mesh under ' + budget + ' triangles');
}

export const imageSize = bytes => {
  const d = Buffer.from(bytes);
  if (d.toString('ascii', 12, 16) === 'IHDR') return [d.readUInt32BE(16), d.readUInt32BE(20)];
  if (d.toString('ascii', 0, 4) === 'RIFF') {
    if (d.toString('ascii', 12, 16) === 'VP8L') { const b = d.readUInt32LE(21); return [(b & 0x3fff) + 1, ((b >> 14) & 0x3fff) + 1]; }
    if (d.toString('ascii', 12, 16) === 'VP8X') return [d.readUIntLE(24, 3) + 1, d.readUIntLE(27, 3) + 1];
    return [d.readUInt16LE(26) & 0x3fff, d.readUInt16LE(28) & 0x3fff];
  }
  throw new Error('a texture is neither PNG nor WebP');
};

/// Lossless WebP through cwebp, kept only when it is smaller than the PNG.
function toWebp(bytes) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prep-'));
  try {
    fs.writeFileSync(path.join(dir, 'in.png'), bytes);
    execFileSync('cwebp', ['-quiet', '-lossless', '-exact', path.join(dir, 'in.png'), '-o', path.join(dir, 'out.webp')]);
    const out = fs.readFileSync(path.join(dir, 'out.webp'));
    return out.length < bytes.length ? out : null;
  } catch { return null; } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/// Rewrites the binary chunk view by view, with `replaced` (view index -> bytes) swapped in.
function pack(json, bin, replaced) {
  const parts = [];
  let size = 0;
  json.bufferViews.forEach((view, i) => {
    const bytes = replaced.get(i) || Buffer.from(bin.buffer, bin.byteOffset + (view.byteOffset || 0), view.byteLength);
    const pad = (4 - size % 4) % 4;
    if (pad) parts.push(Buffer.alloc(pad));
    view.byteOffset = size + pad; view.byteLength = bytes.length;
    parts.push(bytes); size += pad + bytes.length;
  });
  json.buffers[0].byteLength = size;
  const pad = (buf, fill) => Buffer.concat([buf, Buffer.alloc((4 - buf.length % 4) % 4, fill)]);
  const text = pad(Buffer.from(JSON.stringify(json)), 0x20), body = pad(Buffer.concat(parts), 0);
  const word = (...v) => Buffer.from(Uint32Array.from(v).buffer);
  return Buffer.concat([word(0x46546c67, 2, 28 + text.length + body.length), word(text.length, 0x4e4f534a), text, word(body.length, 0x004e4942), body]);
}

function license(name, { source, tool, license: terms }) {
  if (!source || !tool || !terms) throw new Error('an asset needs --source, --tool and --license');
  fs.mkdirSync(ASSETS, { recursive: true });
  const file = path.join(ASSETS, 'LICENSES.txt');
  const head = '# asset | source | tool | licence | date\n';
  const lines = (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : head).split('\n').filter(Boolean);
  const old = lines.find(l => l.startsWith(`models/${name}.glb |`));
  const date = old && old.includes(`| ${source} | ${tool} | ${terms} |`) ? old.split('| ').pop() : new Date().toISOString().slice(0, 10);
  const next = [...lines.filter(l => l !== old), `models/${name}.glb | ${source} | ${tool} | ${terms} | ${date}`];
  fs.writeFileSync(file, [next[0], ...next.slice(1).sort()].join('\n') + '\n');
}

export function prep(input, options) {
  const { name, kind } = options, budget = BUDGETS[kind];
  if (!budget || !/^[a-z0-9_]+$/.test(name || '')) throw new Error('--kind character|far|prop|close|hero and --name [a-z0-9_] are required');
  const raw = fs.readFileSync(input);
  const gltf = parseGLB(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  requireShape(gltf.json);
  const replaced = new Map(), { json } = gltf;
  if (count(json) > budget.triangles) {
    const fewer = simplify(gltf, budget.triangles);
    primitives(json).forEach((p, i) => {
      const acc = json.accessors[p.indices], big = json.accessors[p.attributes.POSITION].count > 65535;
      acc.componentType = big ? 5125 : 5123; acc.count = fewer[i].length; acc.byteOffset = 0;
      replaced.set(acc.bufferView, Buffer.from((big ? Uint32Array : Uint16Array).from(fewer[i]).buffer));
    });
  }
  for (const image of json.images || []) {
    const view = json.bufferViews[image.bufferView], bytes = Buffer.from(gltf.bin.buffer, gltf.bin.byteOffset + (view.byteOffset || 0), view.byteLength);
    const [w, h] = imageSize(bytes);
    if (Math.max(w, h) > budget.texture) throw new Error(`texture ${w}x${h} is over ${budget.texture} px`);
    const small = image.mimeType === 'image/png' && toWebp(bytes);
    if (small) { replaced.set(image.bufferView, small); image.mimeType = 'image/webp'; }
  }
  const out = pack(json, gltf.bin, replaced), triangles = count(json);
  if (triangles > budget.triangles) throw new Error(`${name}: ${triangles} triangles over the ${budget.triangles} budget`);
  if (out.length > budget.bytes) throw new Error(`${name}: ${out.length} bytes over the ${budget.bytes} budget`);
  license(name, options);
  fs.mkdirSync(path.join(ASSETS, 'models'), { recursive: true });
  fs.writeFileSync(path.join(ASSETS, 'models', name + '.glb'), out);
  return { triangles, bytes: out.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [input, ...rest] = process.argv.slice(2);
  const options = {};
  for (let i = 0; i < rest.length; i += 2) options[rest[i].replace(/^--/, '')] = rest[i + 1];
  try {
    const done = prep(input, options);
    console.log(`${options.name}: ${done.triangles} triangles, ${done.bytes} bytes`);
  } catch (error) { console.error('prep_asset: ' + error.message); process.exit(1); }
}
