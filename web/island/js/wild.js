// The Island Story's trees and garden plants, near the visitor: leaves painted by code on cut-out cards, trunks that
// bend and flare, coconut fronds with their leaflets, torn banana leaves, frangipani and bougainvillea in flower.
// Two forms of each kind, by distance; past them the viewer's own light shapes go on. Where each plant stands comes
// from the district's data, so nothing moves. Nothing here is downloaded: LICENSES.txt has nothing to list for it.

import { COMMON, forNight } from './renderer.js';

const TAU = Math.PI * 2, STRIDE = 11;                // position 3, normal 3, picture 2, layer, sway, light
const LAYERS = ['sprig', 'frond', 'banana', 'frangipani', 'bougainvillea', 'bark', 'palmbark', 'hedge'];
const [SPRIG, FROND, BANANA, FRANGIPANI, BOUGAINVILLEA, BARK, PALMBARK, HEDGE] = LAYERS.keys();
/// Which plant stands for each kind of the district's list (worker.js: `trees`, the sixth number of seven).
export const KIND_OF = { 0: 'broad', 1: 'palm', 3: 'banana', 4: 'frangipani', 5: 'shrub', 6: 'broad', 7: 'coconut', 8: 'thorn', 9: 'scrub' };
export const PLANTS = ['broad', 'coconut', 'palm', 'banana', 'frangipani', 'shrub', 'bloom', 'thorn', 'scrub'];

export function chance(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------------- pictures

/// The leaves, painted twice with the same strokes: their colour, over a ground of the same green so that no edge
/// goes dark, and their outline in white. Answers `layers` squares of RGBA, one after the other.
export function paintLeaves(size) {
  const make = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c.getContext('2d', { willReadFrequently: true }); };
  const colour = make(), cut = make(), k = size / 512, out = new Uint8Array(size * size * 4 * LAYERS.length);
  const both = draw => { draw(colour, false); draw(cut, true); };
  const rgb = (c, light = 1) => `rgb(${c.map(v => Math.round(Math.min(255, v * light))).join(',')})`;

  /// A pointed leaf from (x, y), `long` by `wide`, its rib and veins drawn over it.
  const leaf = (x, y, long, wide, turn, green, light) => both((g, mask) => {
    g.save(); g.translate(x * k, y * k); g.rotate(turn); g.scale(k, k);
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(long * 0.25, -wide * 0.72, long * 0.72, -wide * 0.5, long, 0); g.bezierCurveTo(long * 0.72, wide * 0.5, long * 0.25, wide * 0.72, 0, 0);
    if (mask) { g.fillStyle = '#fff'; g.fill(); g.restore(); return; }
    const shade = g.createLinearGradient(0, -wide / 2, 0, wide / 2);                  // one half of a leaf catches more light
    shade.addColorStop(0, rgb(green, light * 1.16)); shade.addColorStop(0.49, rgb(green, light * 1.02)); shade.addColorStop(0.51, rgb(green, light * 0.82)); shade.addColorStop(1, rgb(green, light * 0.94));
    g.fillStyle = shade; g.fill();
    g.strokeStyle = rgb(green.map((v, i) => v + [46, 40, 26][i]), light); g.lineWidth = Math.max(1, wide * 0.05);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(long * 0.96, 0); g.stroke();
    g.globalAlpha = 0.35; g.lineWidth *= 0.6;
    for (let i = 1; i < 7; i++) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(long * i / 8, 0); g.lineTo(long * (i / 8 + 0.12), s * wide * 0.3); g.stroke(); }
    g.restore();
  });
  const twig = (points, wide) => both((g, mask) => {
    g.strokeStyle = mask ? '#fff' : '#5a4630'; g.lineWidth = wide * k; g.lineCap = 'round';
    g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k))); g.stroke();
  });
  const petals = (x, y, r, n, paint, heart, turn) => both((g, mask) => {
    for (let i = 0; i < n; i++) {
      const a = turn + i / n * TAU;
      g.save(); g.translate(x * k, y * k); g.rotate(a); g.scale(k, k);
      g.beginPath(); g.ellipse(r * 0.55, 0, r * 0.55, r * 0.34, 0, 0, TAU);
      if (mask) g.fillStyle = '#fff'; else { const w = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.1); w.addColorStop(0, heart); w.addColorStop(0.35, heart); w.addColorStop(0.62, paint); w.addColorStop(1, paint); g.fillStyle = w; }
      g.fill(); g.restore();
    }
  });
  /// Leaves crowding a round spray, the back ones first and darker.
  const spray = (rnd, n, reach, long, wide, green) => {
    for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.36; twig([[256, 500], [256 + Math.cos(a) * reach * 0.45, 300 + Math.sin(a) * reach * 0.4], [256 + Math.cos(a) * reach * 0.85, 262 + Math.sin(a) * reach * 0.85]], 5); }
    for (let i = 0; i < n; i++) {
      const back = i / n, a = rnd() * TAU, r = Math.sqrt(rnd()) * reach, x = 256 + Math.cos(a) * r, y = 256 + Math.sin(a) * r;
      const g = green[Math.floor(rnd() * green.length)];
      leaf(x, y, long * (0.7 + rnd() * 0.5), wide * (0.75 + rnd() * 0.4), Math.atan2(y - 330, x - 256) + (rnd() - 0.5) * 1.7, g, 0.42 + back * 0.62 + rnd() * 0.16);
    }
  };

  const GREENS = [[78, 112, 40], [92, 126, 46], [66, 100, 38], [104, 130, 52]];
  const painters = {
    sprig(rnd) { spray(rnd, 150, 205, 84, 34, GREENS); },
    hedge(rnd) { spray(rnd, 300, 222, 46, 24, [[70, 108, 38], [88, 126, 44], [58, 92, 36]]); },
    frond(rnd) {                                       // its foot at the bottom of the picture: a bare stalk, then narrow leaflets either side with the sky between them, shorter and closing in on the tip
      const each = 37;
      for (let side = -1; side <= 1; side += 2) for (let i = 0; i < each; i++) {
        const t = (i + (side > 0 ? 0.5 : 0)) / each, y = 462 - t * 420;
        let long = 262 * Math.sin(Math.PI * Math.min(0.97, 0.2 + t * 0.77)) ** 0.62 * (0.88 + rnd() * 0.16);
        const off = 1.32 - 1.02 * t ** 1.5 + (rnd() - 0.5) * 0.09, a = -Math.PI / 2 + side * off;
        while (Math.sin(off) * long > 252 * (1 - Math.max(0, (330 - y + Math.cos(off) * long) / 326) ** 2.1)) long *= 0.95;      // the frond narrows to a point
        leaf(256, y, long, 12.5 - t * 4.5, a, [[70, 102, 44], [82, 116, 52], [60, 92, 40], [92, 122, 58]][(i * 7 + (side > 0 ? 2 : 0)) % 4], 0.74 + rnd() * 0.34);
      }
      twig([[256, 512], [256, 250]], 9); twig([[256, 260], [256, 30]], 5);
    },
    banana(rnd) {
      both((g, mask) => {
        g.save(); g.scale(k, k);
        g.beginPath(); g.moveTo(256, 508); g.bezierCurveTo(30, 420, 40, 110, 256, 6); g.bezierCurveTo(472, 110, 482, 420, 256, 508);
        if (mask) g.fillStyle = '#fff';
        else { const s = g.createLinearGradient(40, 0, 472, 0); s.addColorStop(0, 'rgb(96,132,48)'); s.addColorStop(0.49, 'rgb(122,156,62)'); s.addColorStop(0.51, 'rgb(86,122,44)'); s.addColorStop(1, 'rgb(104,140,54)'); g.fillStyle = s; }
        g.fill(); g.restore();
      });
      const veins = Array.from({ length: 78 }, (_, i) => [500 - i * 6.3, rnd()]);
      colour.save(); colour.scale(k, k);
      for (const [y, r] of veins) for (const s of [-1, 1]) { colour.strokeStyle = r > 0.5 ? 'rgba(168,190,104,.42)' : 'rgba(52,84,28,.4)'; colour.lineWidth = 1.6; colour.beginPath(); colour.moveTo(256, y); colour.quadraticCurveTo(256 + s * 120, y - 22, 256 + s * 236, y - 74); colour.stroke(); }
      colour.strokeStyle = 'rgb(190,200,128)'; colour.lineWidth = 9; colour.beginPath(); colour.moveTo(256, 512); colour.lineTo(256, 20); colour.stroke();
      colour.restore();
      cut.save(); cut.scale(k, k); cut.fillStyle = '#000';                           // the wind has torn it
      for (let i = 0; i < 13; i++) { const s = i % 2 ? 1 : -1, y = 90 + i * 29 + rnd() * 12, w = 5 + rnd() * 13, from = 26 + rnd() * 90; cut.beginPath(); cut.moveTo(256 + s * from, y); cut.lineTo(256 + s * 262, y - 74 - w); cut.lineTo(256 + s * 262, y - 74 + w); cut.fill(); }
      cut.restore();
    },
    frangipani(rnd) {
      for (let i = 0; i < 26; i++) leaf(256, 262, 160 + rnd() * 70, 46, i * 2.399 + rnd() * 0.3, [[74, 112, 44], [92, 132, 52]][i % 2], 0.5 + i / 26 * 0.62);
      for (let i = 0; i < 9; i++) { const a = i * 2.1, r = 26 + (i * 37) % 74; petals(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 40, 5, 'rgb(250,244,228)', 'rgb(246,196,64)', a); }
    },
    bougainvillea(rnd) {
      spray(rnd, 110, 214, 46, 26, [[72, 104, 40], [90, 122, 46]]);
      for (let i = 0; i < 120; i++) {
        const a = rnd() * TAU, r = Math.sqrt(rnd()) * 220, light = 0.62 + i / 120 * 0.5;
        petals(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 21 + rnd() * 8, 3, rgb([196, 44, 118], light), rgb([222, 92, 150], light), rnd() * TAU);
      }
    },
    bark(rnd) { trunkPicture(rnd, false); },
    palmbark(rnd) { trunkPicture(rnd, true); },
  };
  function trunkPicture(rnd, rings) {
    cut.fillStyle = '#fff'; cut.fillRect(0, 0, size, size);
    colour.save(); colour.scale(k, k);
    colour.fillStyle = rings ? 'rgb(132,120,102)' : 'rgb(116,98,78)'; colour.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1500; i++) {
      const x = rnd() * 512, y = rnd() * 512, dark = rnd() < 0.55;
      colour.fillStyle = dark ? `rgba(48,38,28,${0.1 + rnd() * 0.2})` : `rgba(186,172,146,${0.08 + rnd() * 0.16})`;
      if (rings) colour.fillRect(x, y, 14 + rnd() * 40, 1.5 + rnd() * 3); else colour.fillRect(x, y, 1.5 + rnd() * 4, 18 + rnd() * 70);
    }
    if (rings) for (let y = 0; y < 512; y += 32) { colour.fillStyle = 'rgba(38,30,22,.55)'; colour.fillRect(0, y + rnd() * 5, 512, 5); colour.fillStyle = 'rgba(206,194,168,.4)'; colour.fillRect(0, y + 8, 512, 4); }
    else for (let i = 0; i < 26; i++) {                                               // furrows, that wander
      let x = rnd() * 512; colour.strokeStyle = 'rgba(34,26,18,.5)'; colour.lineWidth = 2 + rnd() * 4; colour.beginPath(); colour.moveTo(x, 0);
      for (let y = 32; y <= 512; y += 32) { x += (rnd() - 0.5) * 22; colour.lineTo(x, y); }
      colour.stroke();
    }
    for (let i = 0; i < 26; i++) { colour.fillStyle = `rgba(${rnd() < 0.5 ? '116,128,84' : '172,170,150'},.2)`; colour.beginPath(); colour.ellipse(rnd() * 512, rnd() * 512, 14 + rnd() * 40, 10 + rnd() * 30, 0, 0, TAU); colour.fill(); }       // lichen
    colour.restore();
  }

  LAYERS.forEach((name, layer) => {
    cut.globalCompositeOperation = colour.globalCompositeOperation = 'source-over';
    colour.fillStyle = name === 'bougainvillea' ? 'rgb(120,64,78)' : 'rgb(74,104,42)'; colour.fillRect(0, 0, size, size);
    cut.fillStyle = '#000'; cut.fillRect(0, 0, size, size);
    painters[name](chance(77 + layer * 131));
    const c = colour.getImageData(0, 0, size, size).data, a = cut.getImageData(0, 0, size, size).data, at = layer * size * size * 4;
    for (let i = 0; i < c.length; i += 4) { out[at + i] = c[i]; out[at + i + 1] = c[i + 1]; out[at + i + 2] = c[i + 2]; out[at + i + 3] = a[i]; }
  });
  return out;
}

// ---------------------------------------------------------------------------------- shapes

const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

class Plant {
  constructor() { this.v = []; }
  put(p, n, u, v, layer, sway, light) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, layer, sway, light); }
  quad(a, b, c, d) { for (const q of [a, b, c, a, c, d]) this.put(...q); }

  /// A trunk or a branch through `points` ([x, y, z, radius]), round, its bark wrapped about it.
  limb(points, sides, layer, sway = 0, around = 1, tall = 1.6) {
    const rings = []; let along = 0;
    points.forEach((p, i) => {
      const next = points[Math.min(i + 1, points.length - 1)], last = points[Math.max(i - 1, 0)];
      const ahead = unit([next[0] - last[0], next[1] - last[1], next[2] - last[2]]), side = unit(cross(Math.abs(ahead[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], ahead)), up = cross(ahead, side);
      if (i) along += Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) * (i === points.length - 1 ? 1 : 0.5) + 0;
      const far = i ? Math.hypot(p[0] - points[0][0], p[1] - points[0][1], p[2] - points[0][2]) : 0;
      rings.push(Array.from({ length: sides + 1 }, (_, k) => {
        const a = k / sides * TAU, n = add(side.map(c => c * Math.cos(a)), up, Math.sin(a));
        return [add(p, n, p[3]), n, k / sides * around, far / tall, layer, sway * i / points.length, 0.62 + 0.38 * Math.min(1, i / 2)];
      }));
    });
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) this.quad(rings[i][k], rings[i + 1][k], rings[i + 1][k + 1], rings[i][k + 1]);
  }

  /// A card of leaves at `p`, facing `out`; its light comes from `round`, the way the whole crown is rounded there.
  card(p, out, round, size, turn, layer, sway, light, bend = 0.12) {
    const n = unit(out), side = unit(cross(Math.abs(n[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0], n)), up = cross(n, side);
    const u = add(side.map(c => c * Math.cos(turn)), up, Math.sin(turn)), v = cross(n, u), h = size / 2;
    const at = (a, b, dip) => add(add(add(p, u, a * h), v, b * h), n, -dip * size);
    const corner = (a, b) => [at(a, b, bend * (Math.abs(a) > 0.5 ? 1 : 0)), round, a * 0.5 + 0.5, 0.5 - b * 0.5, layer, sway, light];
    this.quad(corner(-1, -1), corner(0, -1), corner(0, 1), corner(-1, 1));
    this.quad(corner(0, -1), corner(1, -1), corner(1, 1), corner(0, 1));
  }

  /// A long leaf arching from `root` along the angle `a`: rows of two halves folded about the rib.
  blade(root, a, long, wide, rise, fall, fold, layer, rows, light = 1, sway = 0.5) {
    const dx = Math.cos(a), dz = Math.sin(a), rib = t => [root[0] + dx * long * t * (1 - 0.12 * fall * t), root[1] + rise * t - fall * long * t * t * 0.5, root[2] + dz * long * t * (1 - 0.12 * fall * t)];
    const rowsOf = side => Array.from({ length: rows + 1 }, (_, i) => {
      const t = i / rows, p = rib(t), q = rib(Math.min(1, t + 0.05)), l = rib(Math.max(0, t - 0.05)), ahead = unit([q[0] - l[0], q[1] - l[1], q[2] - l[2]]);
      const flat = [-dz * side, 0, dx * side], up = unit(cross(ahead, [-dz, 0, dx])).map(c => c * (cross(ahead, [-dz, 0, dx])[1] < 0 ? -1 : 1));
      const edge = add(add(p, flat, wide / 2), up, -fold * wide / 2), n = unit(add(up, flat, fold * 0.6));
      return [[p, n, 0.5, 1 - t, layer, sway * t, light], [edge, n, 0.5 + side * 0.5, 1 - t, layer, sway * (t + 0.15), light * 0.96]];
    });
    for (const side of [-1, 1]) { const r = rowsOf(side); for (let i = 0; i < rows; i++) this.quad(r[i][0], r[i][1], r[i + 1][1], r[i + 1][0]); }
  }
}

/// How each plant is built, close up (`near`) and from further off. Sizes in metres, before the plant's own size.
const BUILD = {
  broad(p, near, rnd) {                               // a mango or a rain tree: a heavy crown on a few limbs
    p.limb([[0, -0.15, 0, 0.44], [0.02, 0.35, 0, 0.3], [0.1, 1.4, 0.06, 0.24], [0.04, 2.5, 0.12, 0.22], [0, 3.3, 0.05, 0.2]], near ? 12 : 5, BARK, 0, 2, 2);
    const clumps = [[0, 5.5, 0, 1.75], [2.1, 4.5, 0.7, 1.45], [-1.9, 4.6, -1.0, 1.5], [0.5, 4.5, 2.1, 1.35], [-0.6, 4.7, -2.2, 1.35], [-1.5, 4.9, 1.5, 1.25], [1.5, 5.0, -1.5, 1.3], [0.7, 6.2, 0.8, 1.15], [-0.8, 6.1, -0.5, 1.1]];
    for (const [x, y, z] of clumps.slice(0, 7)) p.limb([[0, 3.05, 0.05, 0.16], [x * 0.4, 3.75, z * 0.4, 0.11], [x * 0.85, y - 0.4, z * 0.85, 0.045]], near ? 7 : 3, BARK, 0.1, 1, 2);
    for (const [x, y, z, r] of clumps) {
      const n = near ? 17 : 4;
      for (let i = 0; i < n; i++) {
        const h = 1 - 2 * (i + 0.5) / n, a = i * 2.399 + x, flat = Math.sqrt(1 - h * h), out = [Math.cos(a) * flat, h * 0.8 + 0.12, Math.sin(a) * flat];
        const at = add([x, y, z], out, r * (near ? 0.62 + rnd() * 0.34 : 0.6)), round = unit([at[0] * 0.5 + out[0], at[1] - 4.1 + out[1], at[2] * 0.5 + out[2]]);
        const deep = Math.min(1, Math.hypot(at[0], (at[1] - 4.4) * 1.3, at[2]) / 3.3);                // inside the crown it is dark
        p.card(at, add(out, [rnd() - 0.5, rnd() - 0.3, rnd() - 0.5], 0.9), round, (near ? 1.35 : 2.5) * (0.85 + rnd() * 0.4), rnd() * TAU, SPRIG, 0.5 + rnd() * 0.4, 0.42 + 0.58 * deep * (0.72 + 0.28 * Math.max(0, out[1] + 0.4)));
      }
    }
  },
  coconut(p, near, rnd) { coco(p, near, rnd, 10.2, 1.2, 0.24, 4.3); },
  palm(p, near, rnd) { coco(p, near, rnd, 8.3, 1.05, 0.26, 4.0); },
  banana(p, near, rnd) {
    for (const [x, z, h] of near ? [[0, 0, 1.75], [0.5, 0.28, 1.2], [-0.34, 0.42, 0.75]] : [[0, 0, 1.7], [0.45, 0.25, 1.1]]) {
      p.limb([[x, -0.05, z, 0.15], [x + 0.02, h * 0.5, z, 0.12], [x + 0.04, h, z, 0.07]], near ? 8 : 4, FROND, 0, 0.12, 3);
      const n = near ? 8 : 5;
      for (let i = 0; i < n; i++) p.blade([x + 0.04, h - 0.05, z], i * 2.399 + x * 5, h * (1.05 + rnd() * 0.3), 0.62 * (0.55 + h / 3.4), h * (i > n - 3 ? 1.25 : 0.72), 0.95 + rnd() * 0.45, 0.3, BANANA, near ? 6 : 3, 0.78 + 0.3 * (i / n), 0.35);
    }
  },
  frangipani(p, near, rnd) {                         // bare forked limbs, a rosette of leaves and flowers at every tip
    p.limb([[0, -0.1, 0, 0.24], [0.03, 0.4, 0, 0.17], [0, 1.15, 0, 0.14]], near ? 12 : 5, BARK, 0, 1, 1.4);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + 0.3, r = 0.95 + (i % 2) * 0.3, y = 2.35 + (i % 3) * 0.28, elbow = [Math.cos(a) * r * 0.62, 1.8, Math.sin(a) * r * 0.62];
      p.limb([[0, 1.05, 0, 0.1], [...elbow, 0.075], [Math.cos(a) * r, y, Math.sin(a) * r, 0.05]], near ? 8 : 3, BARK, 0.05, 1, 1.4);
      for (let j = 0; j < 3; j++) {
        const b = a + (j - 1) * 0.95, tip = [Math.cos(a) * r + Math.cos(b) * 0.42, y + 0.28 + (j === 1 ? 0.2 : 0), Math.sin(a) * r + Math.sin(b) * 0.42];
        if (near) p.limb([[...elbow, 0.055], [Math.cos(a) * r * 0.9, y - 0.1, Math.sin(a) * r * 0.9, 0.05], [...tip, 0.035]], 5, BARK, 0.1, 1, 1.4);
        for (let c = 0; c < (near ? 4 : 1); c++) p.card(add(tip, [0, 0.06 - c * 0.05, 0]), [Math.cos(b + c * 1.6) * (c ? 0.75 : 0.2), 1, Math.sin(b + c * 1.6) * (c ? 0.75 : 0.2)], unit([Math.cos(b) * 0.5, 1, Math.sin(b) * 0.5]), (near ? 0.82 : 1.15) * (0.9 + rnd() * 0.25), rnd() * TAU, FRANGIPANI, 0.4, 1 - c * 0.14, 0.2);
      }
    }
  },
  thorn(p, near, rnd) {                               // of dry limestone: a short crooked trunk that forks low, a flat crown one sees the sky through
    p.limb([[0, -0.12, 0, 0.2], [0.06, 0.4, 0.02, 0.145], [0.22, 1.0, -0.05, 0.125], [0.2, 1.5, 0.05, 0.11]], near ? 9 : 4, BARK, 0, 1, 1.4);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.12 + 0.4, r = 1.15 + (i % 3) * 0.55, y = 2.75 + (i % 2) * 0.35 + (i === 3 ? 0.4 : 0), x = 0.3 + Math.cos(a) * r, z = Math.sin(a) * r;
      p.limb([[0.2, 1.35, 0.03, 0.085], [0.25 + Math.cos(a) * r * 0.45, 2.05 + (i % 2) * 0.2, Math.sin(a) * r * 0.45, 0.06], [x, y - 0.12, z, 0.022]], near ? 6 : 3, BARK, 0.1, 1, 1.4);
      const n = near ? 12 : 3;
      for (let k = 0; k < n; k++) { const b = k * 2.399 + i, f = Math.sqrt((k + 0.5) / n) * (near ? 0.95 : 0.6), at = [x + Math.cos(b) * f, y + 0.16 * (rnd() - 0.3) - f * f * 0.12, z + Math.sin(b) * f]; p.card(at, [Math.cos(b) * 0.35, 1, Math.sin(b) * 0.35], unit([at[0] * 0.25, 1, at[2] * 0.25]), (near ? 0.82 : 1.7) * (0.8 + rnd() * 0.45), rnd() * TAU, SPRIG, 0.4, 0.78 + 0.22 * f); }
    }
  },
  shrub(p, near, rnd) { bush(p, near, rnd, [[0, 0.62, 0, 0.72], [0.62, 0.45, 0.35, 0.52], [-0.5, 0.42, 0.42, 0.45]], 0.34); },
  scrub(p, near, rnd) { bush(p, near, rnd, [[0, 0.5, 0, 0.62], [0.58, 0.32, 0.3, 0.42], [-0.42, 0.36, 0.44, 0.46], [0.1, 0.3, -0.55, 0.4]], 0); },
  bloom(p, near, rnd) { bush(p, near, rnd, [[0, 1.5, 0, 0.62], [0.55, 1.42, 0.16, 0.45], [-0.55, 1.6, -0.05, 0.42], [0.25, 1.05, 0.3, 0.34], [-0.25, 1.2, 0.3, 0.3]], 0.85); },
};

/// A coconut palm: a ringed trunk that swells at the foot and leans, fronds arching all round, the lowest dying back.
function coco(p, near, rnd, tall, lean, thick, reach) {
  const trunk = Array.from({ length: near ? 9 : 4 }, (_, i, all = near ? 8 : 3) => { const t = i / all; return [lean * t * t, tall * t - (i ? 0 : 0.1), 0.1 * Math.sin(t * 4), thick * (i ? 0.86 - 0.36 * t : 1.35)]; });
  p.limb(trunk, near ? 10 : 5, PALMBARK, 0.12, 1, 2.2);
  const n = near ? 27 : 14, top = [lean, tall, 0.1 * Math.sin(4)];
  for (let i = 0; i < n; i++) {
    const age = i / (n - 1), a = i * 2.399 + rnd() * 0.25;                              // the youngest stand up, the oldest hang; leaflets droop from the rib, more and more
    p.blade(top, a, reach * (0.9 + rnd() * 0.24) * (0.8 + 0.2 * Math.min(1, age * 4)), 1.5, 3.1 - age * 3.1, 0.46 + age * 0.5 + rnd() * 0.14, 0.5 + age * 0.55, FROND, near ? 8 : 3, 1.04 - age * 0.34, 0.55);
  }
  if (near) for (let i = 0; i < 7; i++) {
    const a = i * 0.9, c = add(top, [Math.cos(a) * 0.3, -0.28 - (i % 2) * 0.16, Math.sin(a) * 0.3]), r = 0.15, ring = h => Array.from({ length: 7 }, (_, k) => { const b = k / 6 * TAU, f = Math.sqrt(1 - h * h), m = [Math.cos(b) * f, h, Math.sin(b) * f]; return [add(c, m, r), m, 0.5, 0.6 + k * 0.01, BANANA, 0.1, 0.8]; });
    for (const [h0, h1] of [[-1, -0.4], [-0.4, 0.4], [0.4, 1]]) { const lo = ring(h0), hi = ring(h1); for (let k = 0; k < 6; k++) p.quad(lo[k], hi[k], hi[k + 1], lo[k + 1]); }
  }
}

function bush(p, near, rnd, clumps, flowers) {
  for (const [x, y, z, r] of clumps) {
    const low = y - r < 0.2 ? 1.72 : 1.5;                    // one that grows from the ground is leafy down to it, over a few stems
    if (near && low > 1.6) for (const s of [-1, 1]) p.limb([[x * 0.5 + s * 0.05, -0.06, z * 0.5, 0.028], [x + s * r * 0.3, y, z - s * r * 0.2, 0.014]], 4, BARK, 0.05, 1, 1.2);
    const n = Math.round((near ? 26 : 6) * (0.5 + r));
    for (let i = 0; i < n; i++) {
      const h = 1 - low * (i + 0.5) / n, a = i * 2.399 + x * 3, f = Math.sqrt(Math.max(0, 1 - h * h)), out = [Math.cos(a) * f, h, Math.sin(a) * f], at = add([x, y, z], out, r * (0.62 + rnd() * 0.3));
      p.card(at, add(out, [rnd() - 0.5, rnd() - 0.4, rnd() - 0.5], 0.8), unit(add(out, [0, 0.35, 0])), r * (near ? 1.0 : 1.7) * (0.8 + rnd() * 0.4), rnd() * TAU, rnd() < flowers ? BOUGAINVILLEA : HEDGE, 0.25, 0.5 + 0.5 * Math.min(1, Math.max(0, out[1] + 0.7)));
    }
  }
}

/// One plant's triangles, `near` or not: STRIDE numbers a corner.
export function plant(kind, near) {
  const p = new Plant();
  BUILD[kind](p, near, chance(kind.length * 97 + (near ? 1 : 2)));
  return new Float32Array(p.v);
}

// ---------------------------------------------------------------------------------- shaders

const LEAF_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aLook;                  // picture u, v, layer, sway
layout(location = 3) in float aLight;
layout(location = 4) in vec4 aPlace;                 // x, y, z, size
layout(location = 5) in vec2 aKind;                  // rotation, tint
uniform mat4 uViewProj;
uniform vec3 uEye;
uniform float uTime;
uniform vec3 uFade;                                  // where one form gives way to the other: from, to, and which of them this is
out vec3 vWorld, vNormal;
out vec4 vLook;
flat out float vTint, vGone;
void main() {
  float c = cos(aKind.x), s = sin(aKind.x);
  mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  vec3 p = turn * (aPos * aPlace.w);
  float self = fract(sin(dot(aPlace.xz, vec2(41.31, 17.77))) * 9631.13) * 6.2832;      // each plant out of step with the next
  float gust = 0.55 + 0.25 * sin(uTime * 0.23 + self) + 0.20 * sin(uTime * 0.41 + self * 2.7);
  float w = aLook.w * aPlace.w * gust;
  p.xz += vec2(sin(uTime * 1.1 + self + p.y * 0.3), cos(uTime * 0.9 + self * 1.6 + p.x * 0.4)) * w * 0.07;
  p += vec3(sin(uTime * 3.7 + p.z * 5.0 + self), sin(uTime * 4.3 + p.x * 6.0 + self), sin(uTime * 3.1 + p.y * 5.0 + self)) * w * 0.016;     // leaves of their own
  vWorld = p + aPlace.xyz;
  vNormal = turn * aNormal;
  vLook = vec4(aLook.xyz, aLight);
  vTint = aKind.y;
  // each plant changes form whole, at a distance of its own within the band: no plant is left half of each, speckled
  float own = 0.04 + 0.92 * fract(sin(dot(aPlace.xz, vec2(12.9898, 78.233))) * 43758.5453);
  float far = uFade.y > 0.0 ? step(own, (distance(uEye.xz, aPlace.xz) - uFade.x) / (uFade.y - uFade.x)) : 0.0;
  vGone = uFade.z > 0.5 ? 1.0 - far : far;
  gl_Position = vGone > 0.999 ? vec4(2.0, 2.0, 2.0, 1.0) : uViewProj * vec4(vWorld, 1.0);
}`;

const CUT = `
uniform mediump sampler2DArray uLeaves;
uniform float uSize;
in vec4 vLook;
// Whether this point is a leaf: small pictures thin out as they shrink, so the cut follows the size they are drawn at.
vec4 leaf(vec2 dx, vec2 dy) {
  vec4 t = textureGrad(uLeaves, vec3(vLook.xy, floor(vLook.z + 0.5)), dx, dy);
  float shrunk = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)) * uSize * uSize));
  t.a *= 1.0 + shrunk * 0.28;
  return t;
}`;

const LEAF_FS = COMMON + CUT + `
in vec3 vWorld, vNormal;
flat in float vTint, vGone;
uniform vec4 uSeen;                                   // whom the camera follows, at the waist, and how much room to leave round them; 0: nobody
out vec4 outColor;
void main() {
  vec4 t = leaf(dFdx(vLook.xy), dFdy(vLook.xy));
  if (t.a < 0.42) discard;
  if (vGone > 0.5) discard;
  if (distance(vWorld, uEye) < 1.1) discard;          // what would brush the eye is cut cleanly, not left as a spray of dots
  int layer = int(vLook.z + 0.5);
  bool bark = layer == 5 || layer == 6;
  if (uSeen.w > 0.0 && !bark) {                       // leaves thin out where they would hide them; the branches stay
    vec3 line = uSeen.xyz - uEye;
    float along = dot(vWorld - uEye, line) / dot(line, line);
    if (along < 0.96) {
      float off = distance(vWorld, uEye + line * along) / max(along, 0.05);           // as far beside them as it looks from here
      if (t.a * (0.8 + 0.4 * fract(vLook.w * 37.0 + vTint * 11.0)) < mix(0.3, 1.25, smoothstep(uSeen.w * 1.35, uSeen.w * 0.85, off))) discard;
    }
  }
  vec3 N = normalize(vNormal), V = normalize(uEye - vWorld);
  if (bark && dot(N, V) < 0.0) N = -N;
  vec3 albedo = t.rgb;
  float flower = clamp((max(albedo.r, albedo.b) - albedo.g) * 5.0, 0.0, 1.0);
  if (layer == 1) albedo *= vec3(0.93, 1.0, 1.06);                                                            // coconut leaves are a colder, waxier green
  if (!bark) albedo *= mix(mix(vec3(0.84, 0.92, 0.80), vec3(1.14, 1.06, 0.86), fract(vTint * 3.7)), vec3(1.0), flower);
  if (layer == 1) albedo = mix(albedo, albedo * vec3(1.5, 1.12, 0.86), smoothstep(0.75, 0.69, vLook.w) * step(0.45, fract(vTint * 5.3)));       // on some palms the oldest fronds dry out
  if (layer == 0 || layer == 7) albedo = mix(albedo, dot(albedo, vec3(0.35, 0.55, 0.10)) * mix(vec3(1.16, 1.10, 0.66), vec3(1.36, 1.16, 0.70), fract(vTint * 7.3)), uDry * 0.72);       // small dry leaves, some of them straw
  float shade = leafShade(vWorld), sun = dot(N, uSunDir), light = vLook.w;
  float wrap = bark ? max(sun, 0.0) : max(sun * 0.62 + 0.38, 0.0);
  vec3 ambient = mix(uBounce * 0.8, mix(uHorizon, uZenith, 0.5), N.y * 0.5 + 0.5);
#ifdef NIGHT
  ambient *= mix(vec3(1.0), NIGHT_AMBIENT, uNight);
#endif
  vec3 col = lin(albedo) * (uSunColor * wrap * shade * (bark ? 1.25 : 1.4) * mix(0.55, 1.0, light) + ambient * 0.95 * light);
  if (!bark) {
    float through = pow(max(dot(-V, uSunDir), 0.0), 3.0) * 1.1 + 0.16 * max(-sun, 0.0);                          // the sun through the leaf
    col += lin(albedo * (layer == 1 ? vec3(1.02, 1.08, 0.7) : vec3(1.18, 1.12, 0.62))) * uSunColor * through * shade * light * (layer == 1 ? 0.7 : 1.0);
    float sheen = pow(max(dot(normalize(V + uSunDir), N), 0.0), 24.0);
    col += uSunColor * sheen * 0.05 * shade * light;
  }
  col += lin(albedo) * lamplight(vWorld, N) * 1.8 * uNight;
  outColor = vec4(finish(col, vWorld), 1.0);
}`;

const LEAF_SHADOW_FS = `#version 300 es
precision mediump float;
precision mediump sampler2DArray;` + CUT + `
void main() { if (leaf(dFdx(vLook.xy), dFdy(vLook.xy)).a < 0.42) discard; }`;

// ---------------------------------------------------------------------------------- the greenery

export class Wild {
  /// `trees`: the district's plants, seven numbers each. `more`: plants of our own, { kind, x, z, y, size, turn }.
  constructor(renderer, trees, blooms, more = []) {
    this.renderer = renderer;
    const gl = renderer.gl, small = renderer.tier?.name === 'mobile';
    this.reach = small ? [34, 100] : [46, 150];
    this.lod = new Float32Array(3);                      // x, z, radius: inside it the viewer's own shapes step aside
    renderer.programs.leaf = renderer.program(LEAF_VS, LEAF_FS);
    renderer.night.leaf = [LEAF_VS, LEAF_FS];
    renderer.programs.leafShadow = renderer.program(LEAF_VS, LEAF_SHADOW_FS);
    this.size = small ? 256 : 512;
    const kept = renderer.greenery;                      // the leaves and the shapes are the same on every ground
    renderer.lasting = true;
    this.texture = kept?.texture || this.pictures(paintLeaves(this.size));
    this.cells = new Map();
    const stand = (kind, x, y, z, size, turn, tint) => this.stand({ kind, x, y, z, size, turn, tint });
    for (let i = 0; i + 6 < (trees?.length || 0); i += 7) { const kind = KIND_OF[trees[i + 5]]; if (kind) stand(kind, trees[i], trees[i + 1], trees[i + 2], trees[i + 3], trees[i + 4], trees[i + 6]); }
    for (let i = 0; i + 6 < (blooms?.length || 0); i += 7) stand('bloom', blooms[i], blooms[i + 1], blooms[i + 2], blooms[i + 3], blooms[i + 4], blooms[i + 6]);
    more.forEach(p => this.grow(p));
    this.forms = kept?.forms || Object.fromEntries(PLANTS.map(kind => [kind, [true, false].map(near => this.form(plant(kind, near)))]));
    renderer.lasting = false; renderer.greenery = { texture: this.texture, forms: this.forms };
    renderer.wild = this;
  }

  stand(p) {
    const key = Math.floor(p.x / 50) + ':' + Math.floor(p.z / 50);
    (this.cells.get(key) || this.cells.set(key, []).get(key)).push(p);
  }

  /// A plant of the story's own: it grows even where the town's are cleared away.
  grow(p) {
    this.stand({ kind: p.kind, x: p.x, y: p.y || 0, z: p.z, size: p.size || 1, turn: p.turn || 0, tint: Math.abs(p.x * 0.13 + p.z * 0.17) % 1, ours: true });
    this.lod[2] = 0;
  }

  pictures(data) {
    const gl = this.renderer.gl, texture = gl.createTexture(), levels = Math.floor(Math.log2(this.size)) + 1;
    gl.activeTexture(gl.TEXTURE11);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, this.size, this.size, LAYERS.length);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 0, this.size, this.size, LAYERS.length, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.activeTexture(gl.TEXTURE0);
    this.renderer.scene.gpuBytes += data.length * 4 / 3;
    return texture;
  }

  form(data) {
    const r = this.renderer, gl = r.gl, vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    r.buffer(gl.ARRAY_BUFFER, data);
    for (const [at, n, from] of [[0, 3, 0], [1, 3, 3], [2, 4, 6], [3, 1, 10]]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, STRIDE * 4, from * 4); }
    const places = r.buffer(gl.ARRAY_BUFFER, new Float32Array(6), gl.DYNAMIC_DRAW);
    for (const [at, n, from] of [[4, 4, 0], [5, 2, 4]]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 24, from * 4); gl.vertexAttribDivisor(at, 1); }
    gl.bindVertexArray(null);
    return { vao, places, corners: data.length / STRIDE, list: [], count: 0 };
  }

  /// Gathers the plants round (x, z), once it is far enough from where that was last done. True if they changed.
  follow(x, z) {
    const [near, far] = this.reach;
    if (this.lod[2] && Math.hypot(x - this.lod[0], z - this.lod[1]) < 5) return false;
    this.lod.set([x, z, far]);
    const kept = Object.fromEntries(PLANTS.map(k => [k, [[], []]])), clear = this.renderer.clearings;
    for (let i = Math.floor((x - far) / 50); i <= Math.floor((x + far) / 50); i++) for (let j = Math.floor((z - far) / 50); j <= Math.floor((z + far) / 50); j++) {
      for (const p of this.cells.get(i + ':' + j) || []) {
        const d = Math.hypot(p.x - x, p.z - z);
        if (d >= far || !p.ours && this.cleared(clear, p.x, p.z)) continue;
        if (d < near + 6) kept[p.kind][0].push(p);
        if (d > near - 13) kept[p.kind][1].push(p);
      }
    }
    for (const kind of PLANTS) this.forms[kind].forEach((form, i) => { form.list = kept[kind][i]; form.stale = true; });
    return true;
  }

  cleared(circles, x, z) {
    for (let i = 0; circles && i < 32; i += 4) if (circles[i + 2] > 0 && Math.hypot(x - circles[i], z - circles[i + 1]) < circles[i + 2]) return true;
    return false;
  }

  /// Sends the copies that can be seen: a crown reaches five metres out and thirteen up.
  send(form, planes) {
    const gl = this.renderer.gl, data = [];
    for (const p of form.list) {
      const r = 6 * p.size, y = p.y + 5 * p.size;
      if (planes && !planes.every(q => q[0] * p.x + q[1] * y + q[2] * p.z + q[3] > -r * 1.5 * Math.hypot(q[0], q[1], q[2]))) continue;
      data.push(p.x, p.y, p.z, p.size, p.turn, p.tint);
    }
    form.count = data.length / 6;
    if (!form.count) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, form.places);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
  }

  each(program, planes, stats, fade) {
    const gl = this.renderer.gl;
    gl.uniform1i(program.at('uLeaves'), 11);
    gl.uniform1f(program.at('uSize'), this.size);
    gl.disable(gl.CULL_FACE);
    for (const kind of PLANTS) this.forms[kind].forEach((form, i) => {
      if (!form.list.length) return;
      this.send(form, planes);
      if (!form.count) return;
      gl.uniform3f(program.at('uFade'), ...(fade ? [this.reach[0] - 6, this.reach[0], i] : [0, 0, 0]));
      gl.bindVertexArray(form.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, form.corners, form.count);
      if (stats) { stats.draws++; stats.tris += form.corners / 3 * form.count; }
    });
    gl.bindVertexArray(null);
  }

  draw(renderer, frame) {
    const program = renderer.use('leaf', frame);
    renderer.gl.uniform4f(program.at('uSeen'), ...(renderer.seen || [0, 0, 0, 0]));
    this.each(program, frame.planes, renderer.stats, true);
  }

  /// Into the sharp shadow map: the light forms alone, whose holes let the sun through.
  shadow(renderer, light, planes) {
    const gl = renderer.gl, program = renderer.programs.leafShadow;
    gl.useProgram(program.program);
    gl.uniformMatrix4fv(program.at('uViewProj'), false, light);
    gl.uniform1f(program.at('uTime'), 0);
    this.each(program, planes, null, false);
  }
}
