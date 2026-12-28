// The Island Story's trees and garden plants, near the visitor: leaves painted by code on cut-out cards, trunks that
// bend and flare. The ones one knows Bali by: coconut palms with their leaflets, banyans standing on a hundred roots,
// mango trees, frangipani, bananas in fruit. A plant is always whole. Its light form, further off, is made of some of the
// leaves of the full one, larger: coming closer these shrink to their size while the others grow out between them, so
// nothing changes from one frame to the next; past the light form the viewer's own shapes stand on the same trunks. What
// stands between the camera and the visitor fades as a whole. Where each plant stands comes from the district's data.
// Nothing here is downloaded: LICENSES.txt has nothing to list for it.

import { COMMON, forNight } from './renderer.js';

const TAU = Math.PI * 2, STRIDE = 15;                // position 3, normal 3, picture 2, layer, sway, light, the point it grows from 3, how large it is there while small
const LAYERS = ['sprig', 'frond', 'banana', 'frangipani', 'bougainvillea', 'bark', 'palmbark', 'hedge', 'mango', 'banyan', 'grey', 'poleng'];
const [SPRIG, FROND, BANANA, FRANGIPANI, BOUGAINVILLEA, BARK, PALMBARK, HEDGE, MANGO, BANYAN, GREY, POLENG] = LAYERS.keys();
/// Which plant stands for each kind of the district's list (worker.js: `trees`, the sixth number of seven).
export const KIND_OF = { 0: 'broad', 1: 'palm', 3: 'banana', 4: 'frangipani', 5: 'shrub', 6: 'broad', 7: 'coconut', 8: 'thorn', 9: 'scrub', 10: 'mango', 11: 'banyan' };
export const PLANTS = ['broad', 'coconut', 'palm', 'banana', 'frangipani', 'shrub', 'bloom', 'thorn', 'scrub', 'mango', 'banyan'];
/// How each fills the air, in metres before its own size: where the leaves are (middle, half their width, half their height), and
/// from how high up there is room under them; 0: one does not walk under it. Last, how thick the trunk is, from its middle.
export const CROWNS = {
  broad: [5.3, 4.6, 2.2, 3.1, 0.3], mango: [4.7, 3.5, 2.9, 1.9, 0.3], banyan: [7.6, 7.4, 4.2, 3.5, 1.1], coconut: [10.4, 3.9, 2.4, 7.6, 0.2], palm: [8.5, 3.6, 2.3, 6, 0.2], thorn: [3.1, 2.6, 0.8, 2.2, 0.2],
  frangipani: [2.7, 1.8, 0.8, 0, 0.2], banana: [2.1, 1.9, 1.3, 0, 0.3], shrub: [0.6, 1.1, 0.7, 0, 0], scrub: [0.5, 1, 0.6, 0, 0], bloom: [1.4, 1, 0.9, 0, 0],
};

export function chance(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------------- pictures

const HUES = [[96, 34, 52], [134, 142, 62], [104, 130, 58], [168, 116, 52], [118, 148, 62], [176, 150, 70], [84, 66, 46], [128, 126, 78]];      // a banana's heart, mangoes, coconuts green and gold, bananas green and ripe, brown, the stem of a banana
const hue = i => [(i + 0.5) / 8, 0.91];

/// The smaller sizes of one picture whose fourth number says what is cut out, `levels` of them after the first. Averaged alone, leaves
/// thinner than a dot would fade away, or close up; here as much of each size is leaf as in the first.
export function shrunk(picture, size, levels, edge = 0.42) {
  const out = []; let from = picture, bins = new Uint32Array(256), cover = 0, side = size; const limit = Math.ceil(edge * 255);
  for (let i = 3; i < picture.length; i += 4) if (picture[i] >= limit) cover++;
  cover /= size * size;
  for (let l = 0; l < levels; l++) {
    const n = Math.max(1, side >> 1), to = new Uint8Array(n * n * 4); bins.fill(0);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const a = (y * 2 * side + x * 2) * 4, b = a + 4, c = a + side * 4, d = c + 4, o = (y * n + x) * 4, wa = from[a + 3] + 1, wb = from[b + 3] + 1, wc = from[c + 3] + 1, wd = from[d + 3] + 1, w = wa + wb + wc + wd;
      for (let k = 0; k < 3; k++) to[o + k] = (from[a + k] * wa + from[b + k] * wb + from[c + k] * wc + from[d + k] * wd) / w;
      const v = (w - 4) >> 2; to[o + 3] = v; bins[v]++;
    }
    let left = cover * n * n, at = 255; while (at > 1 && left > 0) left -= bins[at--];                    // the value above which there is as much as at first
    const lift = cover > 0.999 ? 1 : Math.min(8, limit / Math.max(1, at + 1));
    const level = lift === 1 ? to : to.slice(); if (lift !== 1) for (let i = 3; i < level.length; i += 4) level[i] = Math.min(255, level[i] * lift);
    out.push(level); from = to; side = n;
  }
  return out;
}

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
    g.strokeStyle = mask ? '#fff' : '#473a28'; g.lineWidth = wide * k; g.lineCap = 'round';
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

  /// A twig from (x, y) along `a`, bending by `bend`, small leaves either side of it.
  const twiggy = (rnd, x, y, a, long, bend, n, size, wide, green, light, thick = 4) => {
    const at = t => { const b = a + bend * t; return [x + Math.cos(b) * long * t, y + Math.sin(b) * long * t]; };
    twig([0, 0.25, 0.5, 0.75, 1].map(at), thick);
    for (let i = 0; i < n; i++) { const t = 0.16 + 0.84 * i / (n - 1), s = i % 2 ? 1 : -1, [px, py] = at(t); leaf(px, py, size * (1.12 - 0.4 * t) * (0.85 + rnd() * 0.3), wide, a + bend * t + (i === n - 1 ? 0 : s * (0.95 - 0.35 * t) + (rnd() - 0.5) * 0.4), green[Math.floor(rnd() * green.length)], light * (0.8 + rnd() * 0.36)); }
  };
  const GREENS = [[74, 98, 42], [86, 110, 48], [62, 88, 40], [98, 116, 54]];
  const painters = {
    sprig(rnd) {                                       // a spray of a rain tree: the sky shows between its twigs
      for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 9; i++) {
        const f = (i - 4 + (layer - 1) * 0.33) / 4.33;
        twiggy(rnd, 256 + f * 14, 446 - layer * 26 - Math.abs(f) * 40, -Math.PI / 2 + f * 1.3, (190 + 170 * Math.cos(f * 1.5)) * (0.84 - layer * 0.07 + rnd() * 0.16), f * 0.3, 17, 45, 22, GREENS, 0.52 + layer * 0.22);
      }
      twig([[256, 505], [256, 380]], 7);
    },
    mango(rnd) {                                       // long narrow leaves in rosettes, hanging; here and there a young one, still red
      const deep = [[56, 84, 42], [66, 94, 46], [50, 76, 40], [76, 102, 50]];
      for (let k = 0; k < 19; k++) {
        const a = k * 2.399, r = 172 * Math.sqrt((k + 0.4) / 19), x = 256 + Math.cos(a) * r * 0.9, y = 226 + Math.sin(a) * r * 0.86, back = 0.55 + 0.45 * ((k * 7) % 19) / 19, young = rnd() < 0.14;
        twig([[256, 470], [(256 + x) / 2, (430 + y) / 2], [x, y]], 4);
        for (let i = 0; i < 12; i++) leaf(x, y, 92 + rnd() * 30, 21, i / 12 * TAU + rnd() * 0.4, young ? [120, 82, 44] : deep[(i + k) % 4], back * (0.8 + 0.3 * Math.sin(i / 12 * TAU + 3.6)) + rnd() * 0.12);
      }
      twig([[256, 512], [256, 400]], 9);
    },
    banyan(rnd) {                                      // small stiff leaves, close together, on many twigs
      const dark = [[58, 82, 42], [68, 94, 46], [50, 72, 38], [82, 106, 52]];
      for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 11; i++) {
        const f = (i - 5 + (layer - 1) * 0.33) / 5;
        twiggy(rnd, 256 + f * 14, 446 - layer * 30 - Math.abs(f) * 46, -Math.PI / 2 + f * 1.36, (194 + 172 * Math.cos(f * 1.5)) * (0.84 - layer * 0.08 + rnd() * 0.16), f * 0.26, 20, 38, 23, dark, 0.5 + layer * 0.24, 3);
      }
      twig([[256, 505], [256, 380]], 7);
    },
    hedge(rnd) { spray(rnd, 300, 222, 46, 24, [[70, 100, 40], [84, 116, 46], [58, 86, 38]]); },
    frond(rnd) {                                       // its foot at the bottom of the picture: a bare stalk, then narrow leaflets either side with the sky between them, shorter and closing in on the tip
      const each = 36;
      for (let side = -1; side <= 1; side += 2) for (let i = 0; i < each; i++) {
        const t = (i + (side > 0 ? 0.5 : 0)) / each, y = 466 - t * 432;
        let long = 262 * Math.sin(Math.PI * Math.min(0.97, 0.2 + t * 0.77)) ** 0.62 * (0.84 + rnd() * 0.2);
        const off = 1.24 - 0.98 * t ** 1.5 + (rnd() - 0.5) * 0.13, a = -Math.PI / 2 + side * off;
        while (Math.sin(off) * long > 252 * (1 - Math.max(0, (330 - y + Math.cos(off) * long) / 326) ** 2.1)) long *= 0.95;      // the frond narrows to a point
        leaf(256, y, long, 7.4 - t * 2.4, a, [[62, 88, 42], [74, 102, 48], [54, 80, 40], [88, 112, 56]][(i * 7 + (side > 0 ? 2 : 0)) % 4], 0.74 + rnd() * 0.34);
      }
      twig([[256, 512], [256, 250]], 9); twig([[256, 260], [256, 30]], 5);
    },
    banana(rnd) {
      both((g, mask) => {
        g.save(); g.scale(k, k);
        g.beginPath(); g.moveTo(256, 508); g.bezierCurveTo(30, 420, 40, 110, 256, 6); g.bezierCurveTo(472, 110, 482, 420, 256, 508);
        if (mask) g.fillStyle = '#fff';
        else { const s = g.createLinearGradient(40, 0, 472, 0); s.addColorStop(0, 'rgb(82,112,46)'); s.addColorStop(0.49, 'rgb(106,136,58)'); s.addColorStop(0.51, 'rgb(74,104,42)'); s.addColorStop(1, 'rgb(90,120,50)'); g.fillStyle = s; }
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
      for (let i = 0; i < 19; i++) leaf(256, 262, 168 + rnd() * 66, 50, i * 2.399 + rnd() * 0.3, [[62, 96, 42], [78, 112, 48]][i % 2], 0.5 + i / 19 * 0.62);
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
    grey(rnd) {                                        // smooth and pale, with the scars of fallen leaves: frangipani, and the roots of a banyan
      cut.fillStyle = '#fff'; cut.fillRect(0, 0, size, size); colour.save(); colour.scale(k, k); colour.fillStyle = 'rgb(138,128,112)'; colour.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 700; i++) { colour.fillStyle = rnd() < 0.5 ? `rgba(70,60,48,${0.05 + rnd() * 0.12})` : `rgba(206,198,180,${0.05 + rnd() * 0.14})`; colour.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 6, 24 + rnd() * 90); }
      for (let i = 0; i < 90; i++) { colour.strokeStyle = 'rgba(70,58,46,.35)'; colour.lineWidth = 1.5 + rnd() * 2; colour.beginPath(); colour.ellipse(rnd() * 512, rnd() * 512, 9 + rnd() * 12, 5 + rnd() * 5, 0, 0, Math.PI); colour.stroke(); }
      colour.restore();
    },
    poleng(rnd) {                                      // the cloth of black, white and grey squares round a tree one respects; in the lowest fifth, plain colours for fruit (HUES)
      cut.fillStyle = '#fff'; cut.fillRect(0, 0, size, size); colour.save(); colour.scale(k, k);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { colour.fillStyle = i % 2 === j % 2 ? i % 2 ? 'rgb(34,33,32)' : 'rgb(214,210,200)' : 'rgb(118,115,110)'; colour.fillRect(i * 64, j * 52, 65, 53); }
      for (let i = 0; i < 416; i += 4) { colour.fillStyle = `rgba(0,0,0,${0.03 + rnd() * 0.06})`; colour.fillRect(0, i, 512, 2); }
      HUES.forEach((c, i) => { colour.fillStyle = `rgb(${c.join(',')})`; colour.fillRect(i * 64, 416, 64, 96); });
      colour.restore();
    },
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

/// Always the same number for the same two, from 0 to 1.
const speck = (i, k = 0) => { const v = Math.sin(i * 12.9898 + k * 78.233 + 1.7) * 43758.5453; return v - Math.floor(v); };

class Plant {
  constructor(near) { this.v = []; this.near = near; this.from = null; }
  put(p, n, u, v, layer, sway, light) { const f = this.from || [p[0], p[1], p[2], 1]; this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, layer, sway, light, f[0], f[1], f[2], f[3]); }
  quad(a, b, c, d) { for (const q of [a, b, c, a, c, d]) this.put(...q); }

  /// What `draw` makes grows out of `p` as one comes near: it is not in the light form.
  only(p, draw) { if (!this.near) return; this.from = [...p, 0]; draw(); this.from = null; }

  /// A trunk or a branch through `points` ([x, y, z, radius]), round, its bark wrapped about it.
  limb(points, sides, layer, sway = 0, around = 1, tall = 1.6, plain = null) {
    const rings = [];
    points.forEach((p, i) => {
      const next = points[Math.min(i + 1, points.length - 1)], last = points[Math.max(i - 1, 0)];
      const ahead = unit([next[0] - last[0], next[1] - last[1], next[2] - last[2]]), side = unit(cross(Math.abs(ahead[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], ahead)), up = cross(ahead, side);
      const far = i ? Math.hypot(p[0] - points[0][0], p[1] - points[0][1], p[2] - points[0][2]) : 0;
      rings.push(Array.from({ length: sides + 1 }, (_, k) => {
        const a = k / sides * TAU, n = add(side.map(c => c * Math.cos(a)), up, Math.sin(a));
        return [add(p, n, p[3]), n, plain ? plain[0] : k / sides * around, plain ? plain[1] : far / tall, layer, sway * i / points.length, 0.62 + 0.38 * Math.min(1, i / 2)];
      }));
    });
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) this.quad(rings[i][k], rings[i + 1][k], rings[i + 1][k + 1], rings[i][k + 1]);
  }

  /// Leaves on a bent card about `p`, `u` across it and `v` towards its tips; its light comes from `round`, the way the whole
  /// crown is rounded there. `far`: how much larger it is in the light form; 0: not there.
  leafy(p, n, u, v, round, size, layer, sway, light, bend, far) {
    if (!this.near) { if (!far) return; size *= far; }
    const h = size / 2, at = (a, b, dip) => add(add(add(p, u, a * h), v, b * h), n, -dip * size);
    const corner = (a, b) => [at(a, b, bend * (Math.abs(a) > 0.5 ? 1 : 0)), round, a * 0.5 + 0.5, 0.5 - b * 0.5, layer, sway, light];
    this.from = [...p, this.near ? far : 0];
    this.quad(corner(-1, -1), corner(0, -1), corner(0, 1), corner(-1, 1));
    this.quad(corner(0, -1), corner(1, -1), corner(1, 1), corner(0, 1));
    this.from = null;
  }

  /// One that faces `out`.
  card(p, out, round, size, turn, layer, sway, light, bend = 0.12, far = 1) {
    const n = unit(out), side = unit(cross(Math.abs(n[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0], n)), up = cross(n, side), u = add(side.map(c => c * Math.cos(turn)), up, Math.sin(turn));
    this.leafy(p, n, u, cross(n, u), round, size, layer, sway, light, bend, far);
  }

  /// One that stands out along `out`, tips first, as sprays do at the edge of a crown.
  spray(p, out, round, size, turn, layer, sway, light, bend = 0.1, far = 1) {
    const v = unit(out), side = unit(cross(Math.abs(v[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0], v)), up = cross(v, side), u = add(side.map(c => c * Math.cos(turn)), up, Math.sin(turn));
    this.leafy(p, cross(u, v), u, v, round, size, layer, sway, light, bend, far);
  }

  /// A long leaf arching from `root` along the angle `a`: rows of two halves folded about the rib.
  blade(root, a, long, wide, rise, fall, fold, layer, rows, light = 1, sway = 0.5, far = 1) {
    if (!this.near && !far) return;
    const dx = Math.cos(a), dz = Math.sin(a), rib = t => [root[0] + dx * long * t * (1 - 0.12 * fall * t), root[1] + rise * t - fall * long * t * t * 0.5, root[2] + dz * long * t * (1 - 0.12 * fall * t)];
    const rowsOf = side => Array.from({ length: rows + 1 }, (_, i) => {
      const t = i / rows, p = rib(t), q = rib(Math.min(1, t + 0.05)), l = rib(Math.max(0, t - 0.05)), ahead = unit([q[0] - l[0], q[1] - l[1], q[2] - l[2]]);
      const flat = [-dz * side, 0, dx * side], up = unit(cross(ahead, [-dz, 0, dx])).map(c => c * (cross(ahead, [-dz, 0, dx])[1] < 0 ? -1 : 1));
      const edge = add(add(p, flat, wide / 2), up, -fold * wide / 2), n = unit(add(up, flat, fold * 0.6));
      return [[p, n, 0.5, 1 - t, layer, sway * t, light], [edge, n, 0.5 + side * 0.5, 1 - t, layer, sway * (t + 0.15), light * 0.96]];
    });
    this.from = [...root, this.near ? far : 0];
    for (const side of [-1, 1]) { const r = rowsOf(side); for (let i = 0; i < rows; i++) this.quad(r[i][0], r[i][1], r[i + 1][1], r[i + 1][0]); }
    this.from = null;
  }

  /// A fruit or a bud, hung at `p`: `r` thick, `long` from top to bottom, in one of the plain colours (HUES).
  fruit(p, r, long, colour, light = 0.9) {
    const [u, v] = hue(colour), ring = h => Array.from({ length: 7 }, (_, k) => { const b = k / 6 * TAU, f = Math.sqrt(1 - h * h), m = [Math.cos(b) * f, h, Math.sin(b) * f]; return [[p[0] + m[0] * r, p[1] + m[1] * long / 2, p[2] + m[2] * r], m, u, v, POLENG, 0.1, light * (0.8 + 0.2 * h)]; });
    for (const [h0, h1] of [[-1, -0.45], [-0.45, 0.4], [0.4, 1]]) { const lo = ring(h0), hi = ring(h1); for (let k = 0; k < 6; k++) this.quad(lo[k], hi[k], hi[k + 1], lo[k + 1]); }
  }
}

/// The leaves of a crown, `each` cards about the middle of every clump ([x, y, z, radius]): some face outwards, some stand out in
/// sprays. One in `every` is in the light form too, `far` times as large. `hub`, `reach`: the middle and the size of the whole, dark inside.
function crown(p, layer, clumps, { each = 14, every = 4, size = 1.3, far = 1.75, hub = [0, 4.4, 0], reach = 3.4, squash = 0.8, sway = 0.6 } = {}) {
  clumps.forEach(([x, y, z, r], c) => {
    for (let i = 0; i < each; i++) {
      if (!p.near && i % every) continue;
      const h = 1 - 2 * (i + 0.5) / each, a = i * 2.399 + c * 1.9, flat = Math.sqrt(1 - h * h), out = [Math.cos(a) * flat, h * squash + 0.1, Math.sin(a) * flat], own = k => speck(c * 31 + i, k);
      const standing = i % every ? own(1) < 0.5 : c % 2, at = add([x, y, z], out, r * (standing ? 0.6 : 0.72 + 0.26 * own(2))), off = [at[0] - hub[0], at[1] - hub[1], at[2] - hub[2]], round = unit([off[0] * 0.5 + out[0], off[1] * 0.6 + out[1] + 0.25, off[2] * 0.5 + out[2]]);
      const deep = Math.min(1, Math.hypot(off[0], off[1] / squash, off[2]) / reach + (standing ? 0.18 : 0)), light = 0.36 + 0.64 * deep * (0.66 + 0.34 * Math.max(0, Math.min(1, out[1] + 0.45))), long = size * (0.82 + 0.4 * own(3)), aim = add(out, [own(4) - 0.5, own(5) - 0.4, own(6) - 0.5], 0.8);
      p[standing ? 'spray' : 'card'](at, aim, round, long, own(7) * TAU, layer, sway * (0.7 + 0.6 * own(8)), light, 0.12, i % every ? 0 : far);
    }
  });
}

/// How each plant is built, close up (`near`) and from further off. Sizes in metres, before the plant's own size.
const BUILD = {
  broad(p, near) {                                    // a rain tree: it forks low and spreads a wide flat crown one sees the sky through
    p.limb([[0, -0.15, 0, 0.46], [0.02, 0.35, 0, 0.31], [0.08, 1.3, 0.05, 0.25], [0.03, 2.2, 0.08, 0.24]], near ? 11 : 5, BARK, 0, 2, 2);
    const clumps = [[0.2, 6.3, 0.1, 1.5]];
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, r = 2.5 + (i % 2) * 0.75; clumps.push([Math.cos(a) * r, 5.0 + (i % 3) * 0.32, Math.sin(a) * r, 1.45 + (i % 2) * 0.12]); }
    clumps.slice(1).forEach(([x, y, z], i) => {
      p.limb([[0.02, 2.0, 0.06, 0.17], [x * 0.42, 3.2 + (i % 2) * 0.3, z * 0.42, 0.105], [x * 0.9, y - 0.35, z * 0.9, 0.04]], near ? 7 : 3, BARK, 0.08, 1, 2);
      p.only([x * 0.42, 3.2 + (i % 2) * 0.3, z * 0.42], () => { for (const s of [-1, 1]) p.limb([[x * 0.42, 3.2 + (i % 2) * 0.3, z * 0.42, 0.075], [x * 0.62 - z * 0.24 * s, y - 0.5, z * 0.62 + x * 0.24 * s, 0.03]], 5, BARK, 0.1, 1, 2); });
    });
    p.limb([[0.02, 2.0, 0.06, 0.16], [0.1, 3.8, 0, 0.11], [0.2, 6.0, 0.1, 0.04]], near ? 7 : 3, BARK, 0.08, 1, 2);
    if (near) clumps.push([1.4, 6.1, -1.3, 1.05], [-1.5, 6.0, 1.1, 1.1], [-0.9, 5.9, -1.7, 1.0], [1.5, 5.9, 1.6, 1.0]);
    crown(p, SPRIG, clumps.slice(0, 7), { each: 16, size: 1.5, far: 1.65, hub: [0, 4.6, 0], reach: 3.9, squash: 0.62 });
    if (near) crown(p, SPRIG, clumps.slice(7), { each: 10, every: 99, size: 1.35, far: 0, hub: [0, 4.6, 0], reach: 3.9, squash: 0.62 });
  },
  mango(p, near) {                                    // a dark dome, close and round, on a short thick trunk; the fruit hangs on long stalks
    p.limb([[0, -0.15, 0, 0.42], [0, 0.3, 0, 0.3], [0.05, 1.1, 0.03, 0.26], [0, 1.75, 0, 0.25]], near ? 11 : 5, BARK, 0, 2, 1.7);
    const clumps = [[0, 6.5, 0, 1.5]];
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.5; clumps.push([Math.cos(a) * 2.15, 3.6 + (i % 2) * 0.3, Math.sin(a) * 2.15, 1.55]); }
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + 1.1; clumps.push([Math.cos(a) * 1.5, 5.3 + (i % 2) * 0.25, Math.sin(a) * 1.5, 1.45]); }
    clumps.forEach(([x, y, z], i) => { if (near || i < 6) p.limb([[0, 1.6, 0, 0.16], [x * 0.45, 1.6 + (y - 1.6) * 0.5, z * 0.45, 0.1], [x * 0.85, y - 0.3, z * 0.85, 0.04]], near ? 6 : 3, BARK, 0.05, 1, 2); });
    crown(p, MANGO, clumps, { each: 16, size: 1.35, far: 1.7, hub: [0, 4.1, 0], reach: 3.3, squash: 0.95, sway: 0.42 });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.399, r = 2.9 + 0.35 * speck(i, 3), top = [Math.cos(a) * r, 2.9 + 1.5 * speck(i, 4), Math.sin(a) * r], long = 0.35 + 0.3 * speck(i, 5);
      p.only(top, () => { p.limb([[...top, 0.008], [top[0], top[1] - long, top[2], 0.007]], 3, GREY, 0.25, 1, 1); for (const s of i % 3 ? [0] : [-1, 1]) p.fruit([top[0] + s * 0.07, top[1] - long - 0.07 + s * 0.04, top[2]], 0.055, 0.17, i % 4 ? 1 : 5); });
    }
  },
  banyan(p, near) {                                   // many stems grown into one, roots let down from the branches that have become trunks of their own, and a crown as wide as the tree is high
    for (let i = 0; i < 7; i++) { const a = i * 0.898, c = Math.cos(a), s = Math.sin(a), wide = 1.45 + 0.5 * speck(i, 1); p.limb([[c * wide, -0.15, s * wide, 0.13], [c * 0.86, 0.5, s * 0.86, 0.27], [c * 0.52, 1.7, s * 0.52, 0.34], [c * 0.5, 3.2, s * 0.5, 0.3], [c * 0.85, 4.1, s * 0.85, 0.24]], near ? 7 : 4, GREY, 0, 1, 2.4); }
    p.limb([[0, 0.95, 0, 1.0], [0, 1.45, 0, 0.93], [0, 2.0, 0, 0.92]], near ? 16 : 7, POLENG, 0, 3, 1.36);
    const clumps = [[0, 10.4, 0, 2.0]];
    for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.2, r = 5.0 + (i % 2) * 0.7; clumps.push([Math.cos(a) * r, 6.1 + (i % 3) * 0.4, Math.sin(a) * r, 1.95]); }
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.6, r = 3.0; clumps.push([Math.cos(a) * r, 8.7 + (i % 2) * 0.4, Math.sin(a) * r, 2.0]); }
    clumps.slice(1).forEach(([x, y, z], i) => { if (near || i < 8) { const c = Math.hypot(x, z), ux = x / c, uz = z / c; p.limb([[ux * 0.6, 3.4, uz * 0.6, 0.25], [x * 0.45, i < 8 ? 4.9 : 6.2, z * 0.45, 0.19], [x * 0.92, y - 0.5, z * 0.92, 0.07]], near ? 6 : 3, GREY, 0.03, 1, 2.4); } });
    for (let i = 0; i < 6; i++) {                       // the roots that have reached the ground
      const a = i * 1.047 + 0.35, r = 2.3 + 1.3 * speck(i, 7), x = Math.cos(a) * r, z = Math.sin(a) * r, thick = 0.06 + 0.07 * speck(i, 8);
      p.limb([[x * 1.02, -0.1, z * 1.02, thick * 1.7], [x, 0.6, z, thick], [x * 0.98 + 0.05, 2.8, z, thick * 0.85], [x * 1.02, 5.1, z * 1.02, thick]], near ? 5 : 3, GREY, 0, 1, 2.4);
    }
    for (let i = 0; i < 34; i++) {                      // and those still on their way, in strands
      const a = i * 2.399, r = 1.6 + 3.6 * Math.sqrt(speck(i, 9)), x = Math.cos(a) * r, z = Math.sin(a) * r, y = 4.6 + r * 0.22, low = 2.3 + 1.7 * speck(i, 10);
      p.only([x, y, z], () => p.limb([[x, y + 0.3, z, 0.016], [x + 0.04, (y + low) / 2, z, 0.022], [x, low, z + 0.03, 0.006]], 3, i % 3 ? GREY : BARK, 0.35 + 0.3 * speck(i, 11), 1, 2.4));
    }
    crown(p, BANYAN, clumps, { each: 19, size: 2.0, far: 1.6, hub: [0, 6.2, 0], reach: 6.0, squash: 0.8, sway: 0.35 });
  },
  coconut(p, near) { coco(p, near, 10.2, 1.2, 0.24, 4.3); },
  palm(p, near) { coco(p, near, 8.3, 1.05, 0.26, 4.0); },
  banana(p, near) {                                   // a clump of soft stems, the oldest in fruit: hands of bananas up a bent stalk, the purple heart at its end
    for (const [x, z, h, far] of [[0, 0, 1.75, 1], [0.5, 0.28, 1.2, 1], [-0.34, 0.42, 0.75, 0]]) {
      const top = [x + 0.04, h - 0.05, z], stem = () => p.limb([[x, -0.05, z, 0.15], [x + 0.02, h * 0.5, z, 0.12], [x + 0.04, h, z, 0.07]], near ? 8 : 4, POLENG, 0, 1, 1, hue(7)); if (far) stem(); else p.only([x, 0, z], stem);
      for (let i = 0; i < 9; i++) p.blade(top, i * 2.399 + x * 5, h * (1.05 + speck(i, x * 9 + 1) * 0.3), 0.62 * (0.55 + h / 3.4), h * (i > 6 ? 1.25 : 0.72), 0.95 + speck(i, x * 9 + 2) * 0.45, 0.3, BANANA, near ? 6 : 3, 0.72 + 0.32 * (i / 9), 0.35, far && i % 2 === 0 ? 1.0 : 0);
    }
    const from = [0.04, 1.75, 0];
    p.only(from, () => {
      p.limb([[0.04, 1.7, 0, 0.04], [0.26, 1.86, 0.1, 0.034], [0.46, 1.62, 0.18, 0.03], [0.5, 1.1, 0.2, 0.022], [0.5, 0.86, 0.2, 0.012]], 5, POLENG, 0.05, 1, 1, hue(4));
      for (let j = 0; j < 4; j++) for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + j * 0.4, y = 1.56 - j * 0.13, r = 0.115 - j * 0.012, c = Math.cos(a), s = Math.sin(a), [u, v] = hue(j ? 4 : 5); const ring = (q, t) => [0, 1, 2, 3].map(m => { const b = m / 3 * TAU, n = [Math.cos(b) * -s, Math.sin(b) * 0.4, Math.cos(b) * c]; return [add(q, n, t), unit(add(n, [c, 0.2, s], 0.8)), u, v, POLENG, 0.05, 0.92]; }); const lo = ring([0.48 + c * r * 0.4, y - 0.02, 0.19 + s * r * 0.4], 0.012), hi = ring([0.48 + c * r * 1.25, y + 0.07, 0.19 + s * r * 1.25], 0.019), end = ring([0.48 + c * r * 1.3, y + 0.14, 0.19 + s * r * 1.3], 0.006); for (let m = 0; m < 3; m++) { p.quad(lo[m], hi[m], hi[m + 1], lo[m + 1]); p.quad(hi[m], end[m], end[m + 1], hi[m + 1]); } }
      p.fruit([0.5, 0.8, 0.2], 0.055, 0.21, 0);
    });
  },
  frangipani(p, near) {                               // thick bare limbs that fork and fork again, a rosette of leaves and flowers at every tip
    p.limb([[0, -0.1, 0, 0.22], [0.03, 0.35, 0, 0.165], [0, 0.95, 0, 0.15]], near ? 11 : 5, GREY, 0, 1, 1.4);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + 0.3, r = 0.95 + (i % 2) * 0.35, y = 2.2 + (i % 3) * 0.3, elbow = [Math.cos(a) * r * 0.66, 1.45 + (i % 2) * 0.15, Math.sin(a) * r * 0.66];
      p.limb([[0, 0.85, 0, 0.115], [...elbow, 0.092], [Math.cos(a) * r, y, Math.sin(a) * r, 0.06]], near ? 7 : 3, GREY, 0.03, 1, 1.4);
      for (let j = 0; j < 3; j++) {
        const b = a + (j - 1) * 1.05, long = 0.44 + 0.14 * speck(i, j), tip = [Math.cos(a) * r + Math.cos(b) * long, y + 0.26 + (j === 1 ? 0.24 : 0), Math.sin(a) * r + Math.sin(b) * long], round = unit([Math.cos(b) * 0.5, 1, Math.sin(b) * 0.5]);
        p.only([Math.cos(a) * r, y, Math.sin(a) * r], () => p.limb([[Math.cos(a) * r, y - 0.04, Math.sin(a) * r, 0.055], [tip[0], tip[1] - 0.02, tip[2], 0.04]], 5, GREY, 0.05, 1, 1.4));
        for (let c = 0; c < 4; c++) p.card(add(tip, [0, 0.06 - c * 0.05, 0]), [Math.cos(b + c * 1.6) * (c ? 0.8 : 0.2), 1, Math.sin(b + c * 1.6) * (c ? 0.8 : 0.2)], round, 0.8 * (0.9 + speck(i * 3 + j, c) * 0.25), speck(i * 3 + j, c + 5) * TAU, FRANGIPANI, 0.3, 1 - c * 0.16, 0.22, c ? 0 : 1.35);
      }
    }
  },
  thorn(p, near) {                                    // of dry limestone: a short crooked trunk that forks low, a flat crown one sees the sky through
    p.limb([[0, -0.12, 0, 0.2], [0.06, 0.4, 0.02, 0.145], [0.22, 1.0, -0.05, 0.125], [0.2, 1.5, 0.05, 0.11]], near ? 9 : 4, BARK, 0, 1, 1.4);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.12 + 0.4, r = 1.15 + (i % 3) * 0.55, y = 2.75 + (i % 2) * 0.35 + (i === 3 ? 0.4 : 0), x = 0.3 + Math.cos(a) * r, z = Math.sin(a) * r;
      p.limb([[0.2, 1.35, 0.03, 0.085], [0.25 + Math.cos(a) * r * 0.45, 2.05 + (i % 2) * 0.2, Math.sin(a) * r * 0.45, 0.06], [x, y - 0.12, z, 0.022]], near ? 6 : 3, BARK, 0.1, 1, 1.4);
      for (let k = 0; k < 12; k++) { const b = k * 2.399 + i, f = Math.sqrt((k + 0.5) / 12) * 0.95, own = m => speck(i * 13 + k, m), at = [x + Math.cos(b) * f, y + 0.16 * (own(1) - 0.3) - f * f * 0.12, z + Math.sin(b) * f]; p.card(at, [Math.cos(b) * 0.35, 1, Math.sin(b) * 0.35], unit([at[0] * 0.25, 1, at[2] * 0.25]), 0.82 * (0.8 + own(2) * 0.45), own(3) * TAU, SPRIG, 0.35, 0.72 + 0.28 * own(4), 0.1, k % 4 ? 0 : 1.75); }
    }
  },
  shrub(p) { bush(p, [[0, 0.62, 0, 0.72], [0.62, 0.45, 0.35, 0.52], [-0.5, 0.42, 0.42, 0.45]], 0.34); },
  scrub(p) { bush(p, [[0, 0.5, 0, 0.62], [0.58, 0.32, 0.3, 0.42], [-0.42, 0.36, 0.44, 0.46], [0.1, 0.3, -0.55, 0.4]], 0); },
  bloom(p) { bush(p, [[0, 1.5, 0, 0.62], [0.55, 1.42, 0.16, 0.45], [-0.55, 1.6, -0.05, 0.42], [0.25, 1.05, 0.3, 0.34], [-0.25, 1.2, 0.3, 0.3]], 0.85); },
};

/// A coconut palm: a ringed trunk that swells at the foot and leans, fronds arching all round, the lowest dying back.
function coco(p, near, tall, lean, thick, reach) {
  const trunk = Array.from({ length: near ? 9 : 5 }, (_, i, all = near ? 8 : 4) => { const t = i / all; return [lean * t * t, tall * t - (i ? 0 : 0.1), 0.1 * Math.sin(t * 4), thick * (i ? 0.86 - 0.36 * t : 1.35)]; });
  p.limb(trunk, near ? 10 : 5, PALMBARK, 0.12, 1, 2.2);
  const n = 29, top = [lean, tall, 0.1 * Math.sin(4)];
  for (let i = 0; i < n; i++) {
    const age = i / (n - 1), a = i * 2.399 + speck(i, 1) * 0.25;                        // the youngest stand up, the oldest hang; leaflets droop from the rib, more and more
    p.blade(top, a, reach * (0.9 + speck(i, 2) * 0.24) * (0.8 + 0.2 * Math.min(1, age * 4)), 1.7, 3.2 - age * 3.1, 0.62 + age * 0.56 + speck(i, 3) * 0.14, 0.66 + age * 0.55, FROND, near ? 8 : 4, 1.04 - age * 0.34, 0.55, i % 2 ? 0 : 1);
  }
  for (let i = 0; i < 8; i++) { const a = i * 0.785; p.only(top, () => p.fruit(add(top, [Math.cos(a) * (0.27 + (i % 2) * 0.08), -0.26 - (i % 2) * 0.17, Math.sin(a) * (0.27 + (i % 2) * 0.08)]), 0.145, 0.33, i % 5 === 3 ? 3 : 2, 0.85)); }
}

function bush(p, clumps, flowers) {
  clumps.forEach(([x, y, z, r], c) => {
    const low = y - r < 0.2 ? 1.72 : 1.5;                    // one that grows from the ground is leafy down to it, over a few stems
    if (low > 1.6) for (const s of [-1, 1]) p.only([x, 0.1, z], () => p.limb([[x * 0.5 + s * 0.05, -0.06, z * 0.5, 0.028], [x + s * r * 0.3, y, z - s * r * 0.2, 0.014]], 4, BARK, 0.05, 1, 1.2));
    const n = Math.round(26 * (0.5 + r));
    for (let i = 0; i < n; i++) {
      const own = k => speck(c * 41 + i, k), h = 1 - low * (i + 0.5) / n, a = i * 2.399 + x * 3, f = Math.sqrt(Math.max(0, 1 - h * h)), out = [Math.cos(a) * f, h, Math.sin(a) * f], at = add([x, y, z], out, r * (0.62 + own(1) * 0.3));
      p.card(at, add(out, [own(2) - 0.5, own(3) - 0.4, own(4) - 0.5], 0.8), unit(add(out, [0, 0.35, 0])), r * (0.8 + own(5) * 0.4), own(6) * TAU, own(7) < flowers ? BOUGAINVILLEA : HEDGE, 0.25, 0.5 + 0.5 * Math.min(1, Math.max(0, out[1] + 0.7)), 0.12, i % 4 ? 0 : 1.7);
    }
  });
}

/// One plant's triangles, `near` or not: STRIDE numbers a corner.
export function plant(kind, near) {
  const p = new Plant(near);
  BUILD[kind](p, near);
  return new Float32Array(p.v);
}

/// The ball a plant fits in: how high its middle is, and how far it reaches from there, wind and all.
export function ball(corners) {
  let low = Infinity, high = -Infinity, r = 0;
  for (let i = 0; i < corners.length; i += STRIDE) { low = Math.min(low, corners[i + 1]); high = Math.max(high, corners[i + 1]); }
  const mid = (low + high) / 2;
  for (let i = 0; i < corners.length; i += STRIDE) r = Math.max(r, Math.hypot(corners[i], corners[i + 1] - mid, corners[i + 2]));
  return [mid, r + 0.25];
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
layout(location = 6) in vec4 aFrom;                  // the point it grows from, and how large it is there while small
uniform mat4 uViewProj;
uniform vec3 uEye;
uniform float uTime;
uniform vec2 uFade;                                  // the distances between which what is small there grows or shrinks
out vec3 vWorld, vNormal;
out vec4 vLook;
flat out float vTint;
void main() {
  float c = cos(aKind.x), s = sin(aKind.x);
  mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  float grown = mix(aFrom.w, 1.0, 1.0 - smoothstep(uFade.x, uFade.y, distance(uEye.xz, aPlace.xz)));
  vec3 p = turn * (mix(aFrom.xyz, aPos, grown) * aPlace.w);
  float self = fract(sin(dot(aPlace.xz, vec2(41.31, 17.77))) * 9631.13) * 6.2832;      // each plant out of step with the next
  float gust = 0.55 + 0.25 * sin(uTime * 0.23 + self) + 0.20 * sin(uTime * 0.41 + self * 2.7);
  float w = aLook.w * aPlace.w * gust;
  p.xz += vec2(sin(uTime * 1.1 + self + p.y * 0.3), cos(uTime * 0.9 + self * 1.6 + p.x * 0.4)) * w * 0.07;
  p += vec3(sin(uTime * 3.7 + p.z * 5.0 + self), sin(uTime * 4.3 + p.x * 6.0 + self), sin(uTime * 3.1 + p.y * 5.0 + self)) * w * 0.016;     // leaves of their own
  vWorld = p + aPlace.xyz;
  vNormal = turn * aNormal;
  vLook = vec4(aLook.xyz, aLight);
  vTint = aKind.y;
  gl_Position = uViewProj * vec4(vWorld, 1.0);
}`;

const CUT = `
uniform mediump sampler2DArray uLeaves;
uniform float uSize;
in vec4 vLook;
// Whether this point is a leaf: the smaller sizes of a picture keep as much of it as the first (shrunk).
vec4 leaf(vec2 dx, vec2 dy) { return textureGrad(uLeaves, vec3(vLook.xy, floor(vLook.z + 0.5)), dx, dy); }
#define EDGE 0.42`;

const LEAF_FS = COMMON + CUT + `
in vec3 vWorld, vNormal;
flat in float vTint;
uniform vec2 uCut;                                    // x: 1 where the edge of a leaf may cover part of a dot; y: how much of the plant is there, 1: all of it
out vec4 outColor;
void main() {
  vec4 t = leaf(dFdx(vLook.xy), dFdy(vLook.xy));
  float part = uCut.x > 0.5 ? clamp((t.a - EDGE) / max(fwidth(t.a), 0.02) + 0.5, 0.0, 1.0) : step(EDGE, t.a);
  if (part < 0.02 || distance(vWorld, uEye) < 0.45) discard;
  int layer = int(vLook.z + 0.5);
  bool bark = layer == 5 || layer == 6 || layer > 9;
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
  outColor = vec4(finish(col, vWorld), part * uCut.y);
}`;

const LEAF_SHADOW_FS = `#version 300 es
precision mediump float;
precision mediump sampler2DArray;` + CUT + `
void main() { if (leaf(dFdx(vLook.xy), dFdy(vLook.xy)).a < EDGE) discard; }`;

// ---------------------------------------------------------------------------------- the greenery

const LEAVE = 16;                                        // metres over which the light form shrinks into the viewer's shape
const AHEAD = 26, THIN = 0.2;                             // how far the camera looks for what hides the visitor, and how much is left of it

export class Wild {
  /// `trees`: the district's plants, seven numbers each. `more`: plants of our own, { kind, x, z, y, size, turn }.
  constructor(renderer, trees, blooms, more = []) {
    this.renderer = renderer;
    const small = renderer.tier?.name === 'mobile';
    this.reach = small ? [34, 110] : [46, 160];
    this.lod = new Float32Array(3);                      // x, z, radius: inside it the viewer's own shapes step aside
    this.at = this.hand = null; this.eye = [0, 0, 0]; this.faded = new Map(); this.then = 0;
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
    this.lists = Object.fromEntries(PLANTS.map(kind => [kind, []]));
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
    this.at = this.hand = null;
  }

  pictures(data) {
    const gl = this.renderer.gl, texture = gl.createTexture(), levels = Math.floor(Math.log2(this.size)) + 1;
    gl.activeTexture(gl.TEXTURE11);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, this.size, this.size, LAYERS.length);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 0, this.size, this.size, LAYERS.length, gl.RGBA, gl.UNSIGNED_BYTE, data);
    const one = this.size * this.size * 4;
    LAYERS.forEach((_, layer) => shrunk(data.subarray(layer * one, (layer + 1) * one), this.size, levels - 1).forEach((level, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, i + 1, 0, 0, layer, this.size >> (i + 1), this.size >> (i + 1), 1, gl.RGBA, gl.UNSIGNED_BYTE, level)));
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
    for (const [at, n, from] of [[0, 3, 0], [1, 3, 3], [2, 4, 6], [3, 1, 10], [6, 4, 11]]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, STRIDE * 4, from * 4); }
    const places = r.buffer(gl.ARRAY_BUFFER, new Float32Array(6), gl.DYNAMIC_DRAW);
    for (const [at, n, from] of [[4, 4, 0], [5, 2, 4]]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 24, from * 4); gl.vertexAttribDivisor(at, 1); }
    gl.bindVertexArray(null);
    return { vao, places, corners: data.length / STRIDE, ball: ball(data), data: new Float32Array(6 * 64), count: 0 };
  }

  /// Gathers the plants round (x, z), once it is far enough from where that was last done. True if they changed.
  follow(x, z) {
    const far = this.reach[1];
    this.lod.set([x, z, far - LEAVE]);
    if (this.at && Math.hypot(x - this.at[0], z - this.at[1]) < 14) return false;
    this.at = [x, z];
    const clear = this.renderer.clearings, room = far + 15;
    for (const kind of PLANTS) this.lists[kind].length = 0;
    for (let i = Math.floor((x - room) / 50); i <= Math.floor((x + room) / 50); i++) for (let j = Math.floor((z - room) / 50); j <= Math.floor((z + room) / 50); j++) {
      for (const p of this.cells.get(i + ':' + j) || []) if (Math.hypot(p.x - x, p.z - z) < room && (p.ours || !this.cleared(clear, p.x, p.z))) this.lists[p.kind].push(p);
    }
    return true;
  }

  cleared(circles, x, z) {
    for (let i = 0; circles && i < 32; i += 4) if (circles[i + 2] > 0 && Math.hypot(x - circles[i], z - circles[i + 1]) < circles[i + 2]) return true;
    return false;
  }

  /// The copies of one kind that can be seen from the eye, each in the form its distance asks for.
  sort(kind, planes, apart) {
    const forms = this.forms[kind], [ex, , ez] = this.eye, [near, far] = this.reach;
    forms[0].count = forms[1].count = 0;
    for (const p of this.lists[kind]) {
      const d = Math.hypot(p.x - ex, p.z - ez); if (d >= far || apart && this.faded.has(p)) continue;
      const form = forms[d < near ? 0 : 1], [mid, reach] = form.ball, r = -reach * p.size, y = p.y + mid * p.size;
      if (planes && !planes.every(q => q[0] * p.x + q[1] * y + q[2] * p.z + q[3] > r * (q[4] ??= Math.hypot(q[0], q[1], q[2])))) continue;
      this.write(form, p);
    }
  }

  write(form, p) {
    const at = form.count++ * 6;
    if (at + 6 > form.data.length) { const more = new Float32Array(form.data.length * 2); more.set(form.data); form.data = more; }
    const d = form.data; d[at] = p.x; d[at + 1] = p.y; d[at + 2] = p.z; d[at + 3] = p.size; d[at + 4] = p.turn; d[at + 5] = p.tint;
  }

  begin(program) {
    const gl = this.renderer.gl;
    gl.uniform1i(program.at('uLeaves'), 11);
    gl.disable(gl.CULL_FACE);
  }

  /// Draws what `write` has put in one form (0 the full one, 1 the light one).
  copies(program, form, i, stats) {
    if (!form.count) return;
    const gl = this.renderer.gl, [near, far] = this.reach;
    gl.bindBuffer(gl.ARRAY_BUFFER, form.places);
    gl.bufferData(gl.ARRAY_BUFFER, form.data.subarray(0, form.count * 6), gl.DYNAMIC_DRAW);
    gl.uniform2f(program.at('uFade'), i ? far - LEAVE : near * 0.5, i ? far : near);
    gl.bindVertexArray(form.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, form.corners, form.count);
    if (stats) { stats.draws++; stats.tris += form.corners / 3 * form.count; }
  }

  each(program, planes, stats, apart) {
    this.begin(program);
    for (const kind of PLANTS) if (this.lists[kind].length) { this.sort(kind, planes, apart); this.forms[kind].forEach((form, i) => this.copies(program, form, i, stats)); }
    this.renderer.gl.bindVertexArray(null);
  }

  /// The few plants that stand near (x, z), kept until one has moved on.
  close(x, z) {
    const h = this.hand;
    if (h && Math.hypot(x - h.x, z - h.z) < 8) return h.list;
    const list = [], r = AHEAD + 8;
    for (let i = Math.floor((x - r) / 50); i <= Math.floor((x + r) / 50); i++) for (let j = Math.floor((z - r) / 50); j <= Math.floor((z + r) / 50); j++) for (const p of this.cells.get(i + ':' + j) || []) if (Math.hypot(p.x - x, p.z - z) < r) list.push(p);
    this.hand = { x, z, list }; return list;
  }

  /// Which plants stand between the eye and whoever the camera follows, and how much of each is still there: a whole plant
  /// goes thin and comes back, over a quarter of a second.
  fade(time) {
    const dt = Math.min(0.1, Math.max(0, time - this.then)), seen = this.renderer.seen, [ex, ey, ez] = this.eye, hides = new Set(); this.then = time;
    if (seen?.[3] > 0) {
      const to = [seen[0] - ex, seen[1] + 0.35 - ey, seen[2] - ez];
      const by = seen[4] || 0;                                    // close to somebody's hands: nothing hangs before the glass, nor over them
      for (const p of this.close(ex, ez)) {
        const [mid, wide, high, , thick] = CROWNS[p.kind], flat = to[0] * to[0] + to[2] * to[2] || 1, f = ((p.x - ex) * to[0] + (p.z - ez) * to[2]) / flat;
        if (thick && f > 0 && f < 0.93 && Math.hypot(p.x - ex - to[0] * f, p.z - ez - to[2] * f) < thick * p.size + 0.12) { hides.add(p); continue; }        // the trunk itself
        const w = 0.86 * wide * p.size + by, h = 0.86 * high * p.size + by, a = [(p.x - ex) / w, (p.y + mid * p.size - ey) / h, (p.z - ez) / w], b = [to[0] / w, to[1] / h, to[2] / w];
        const t = Math.max(0, Math.min(0.93, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (b[0] * b[0] + b[1] * b[1] + b[2] * b[2] || 1)));
        if (Math.hypot(a[0] - b[0] * t, a[1] - b[1] * t, a[2] - b[2] * t) < 1) hides.add(p);
      }
    }
    for (const p of hides) if (!this.faded.has(p)) this.faded.set(p, 1);
    for (const [p, v] of this.faded) { const to = hides.has(p) ? (seen?.[4] ? 0 : THIN) : 1, next = v + Math.max(-4 * dt, Math.min(4 * dt, to - v)); if (next >= 1 && !hides.has(p)) this.faded.delete(p); else this.faded.set(p, next); }
  }

  draw(renderer, frame) {
    const gl = renderer.gl, soft = renderer.pane?.samples > 1;
    this.eye = frame.eye; this.fade(frame.time || 0);
    const program = renderer.use('leaf', frame);
    gl.uniform2f(program.at('uCut'), soft ? 1 : 0, 1);
    if (soft) { gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.colorMask(true, true, true, false); }      // leaves with soft edges
    this.each(program, frame.planes, renderer.stats, true);
    if (soft) { gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.colorMask(true, true, true, true); }
  }

  /// The plants gone thin, once everything behind them is there: first how near each is, then one layer of leaves.
  thin(renderer, frame) {
    if (!this.faded.size) return;
    const gl = renderer.gl, program = renderer.use('leaf', frame), clear = renderer.clearings;
    this.begin(program);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (const [p, v] of this.faded) {
      const d = Math.hypot(p.x - this.eye[0], p.z - this.eye[2]), i = d < this.reach[0] ? 0 : 1, form = this.forms[p.kind][i];
      if (v < 0.02 || d >= this.reach[1] || !p.ours && this.cleared(clear, p.x, p.z)) continue;
      form.count = 0; this.write(form, p); gl.uniform2f(program.at('uCut'), 0, v);
      gl.colorMask(false, false, false, false); this.copies(program, form, i, renderer.stats);
      gl.colorMask(true, true, true, false); gl.enable(gl.BLEND); this.copies(program, form, i, renderer.stats); gl.disable(gl.BLEND); gl.colorMask(true, true, true, true);
    }
    gl.bindVertexArray(null);
  }

  /// Into the sharp shadow map.
  shadow(renderer, light, planes) {
    const gl = renderer.gl, program = renderer.programs.leafShadow;
    gl.useProgram(program.program);
    gl.uniformMatrix4fv(program.at('uViewProj'), false, light);
    gl.uniform1f(program.at('uTime'), 0);
    gl.uniform3fv(program.at('uEye'), this.eye);
    this.each(program, planes, null, false);
  }

  /// How high the leaves over (x, z) begin, where one can walk under them: the camera stays below.
  under(x, z) {
    let low = Infinity;
    for (const p of this.close(x, z)) {
      const c = CROWNS[p.kind], wide = c[1] * p.size, dx = p.x - x, dz = p.z - z; if (c[3] && dx * dx + dz * dz < wide * wide) low = Math.min(low, p.y + c[3] * p.size);
    }
    return low;
  }
}
