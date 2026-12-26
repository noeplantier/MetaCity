// Island Story: the whole island as a chart, under the town's own on the large map (atlas.js): its shores and the relief of
// its mountains, lakes, rivers, the great roads, the boats' ways, the names of towns, villages and summits; from close by,
// the streets and the houses of wherever one looks. Everything is OpenStreetMap's (© its contributors, ODbL) but the relief
// (land.js says where the files come from). It is painted on a plate a little larger than the view, which slides with the
// finger and is painted afresh once the view has left it.
import { SIDE, plan } from './land.js';
import { TONE } from './chart.js';
import { WIDTH } from './traffic.js';

const FERRY = 10, RIVER = 9;
const HEIGHTS = [[0, 222, 229, 182], [60, 207, 223, 166], [300, 186, 209, 147], [700, 160, 190, 128], [1200, 146, 172, 122], [1800, 168, 168, 134], [2400, 178, 164, 142], [3100, 196, 186, 172]];
const GREENS = { 0: '#b6d592', 1: '#a3c888', 2: '#cbd6a4', 3: '#cfe0a5', 4: '#bed98f', 5: '#b3cf8c', 6: '#bfd79a', 7: '#8fd0d3', 8: '#f7dfa6', 9: '#ece4d4' };
const CLOSE = 0.2;                                          // pixels a metre: from there on, every street
const NAMES = [0, 0.0056, 0.026, 0.085];                    // the scale from which a city, a town, a village, a hamlet is named
const KEPT = 40, ROOM = 1.5;                                // tiles held ready; how much larger than the view the plate is

export class Isle {
  /// `land`: the island (land.js); `ready()`: something more can be drawn.
  constructor(land, ready = () => {}) { this.land = land; this.ready = ready; this.tiles = new Map(); this.plate = null; this.stale = true; }

  // ------------------------------------------------------------------------------------- what it is made of

  get paths() {
    if (this.lines) return this.lines;
    const { land } = this, chain = (path, p, shut) => { path.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) path.lineTo(p[i], p[i + 1]); if (shut) path.lineTo(p[0], p[1]); };
    const coast = new Path2D(), lakes = new Path2D(), roads = new Map(); for (const c of land.coast) chain(coast, c, true);
    for (const w of land.waters) for (const r of w.rings) chain(lakes, r, true);
    for (const { kind, p } of land.lines) { if (!roads.has(kind)) roads.set(kind, new Path2D()); chain(roads.get(kind), p); }
    return (this.lines = { coast, lakes, roads });
  }

  /// The colours of the relief, lit from the north-west as on every map, a square for each 440 metres.
  get shape() {
    if (this.shaded) return this.shaded;
    const { wide, high, h } = this.land.relief, c = document.createElement('canvas'); c.width = wide; c.height = high;
    const ctx = c.getContext('2d'), img = ctx.createImageData(wide, high), d = img.data;
    for (let j = 0; j < high; j++) for (let i = 0; i < wide; i++) {
      const v = h[j * wide + i], k = Math.max(1, HEIGHTS.findIndex(q => q[0] > v)), lo = HEIGHTS[k - 1], up = HEIGHTS[k], t = Math.min(1, (v - lo[0]) / (up[0] - lo[0]));
      const at = (a, b) => h[Math.max(0, Math.min(high - 1, b)) * wide + Math.max(0, Math.min(wide - 1, a))], east = (at(i + 1, j) - at(i - 1, j)) / 880, north = (at(i, j + 1) - at(i, j - 1)) / 880;
      const light = Math.max(0.62, Math.min(1.2, 1 + (east - north) * 1.15)), o = ((high - 1 - j) * wide + i) * 4;
      for (let q = 0; q < 3; q++) d[o + q] = (lo[q + 1] + (up[q + 1] - lo[q + 1]) * t) * light;
      d[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return (this.shaded = c);
  }

  /// The streets and the houses of the tile (i, j): asked for the first time it is in view, one made ready at a time.
  tile(i, j) {
    if (!this.land.has(i, j)) return null;
    const key = i + '_' + j, t = this.tiles.get(key); if (t) { this.tiles.delete(key); this.tiles.set(key, t); return t.paths || null; }
    const made = {}; this.tiles.set(key, made); while (this.tiles.size > KEPT) this.tiles.delete(this.tiles.keys().next().value);
    this.land.bytes(i, j).then(buffer => { (this.queue ||= []).push(() => { made.paths = drawn(plan(buffer)); }); this.work(); }, () => this.tiles.delete(key));
    return null;
  }

  work() {
    if (this.working) return;
    this.working = setTimeout(() => { this.working = 0; this.queue.shift()?.(); this.stale = true; if (this.queue.length) this.work(); this.ready(); }, 0);
  }

  // ------------------------------------------------------------------------------------- drawing

  /// Draws it under a view of `w` by `h` pixels, `scale` of them to a metre, with the place `u` of the island in the middle.
  draw(ctx, u, scale, w, h, dpr) {
    const { kx, kz } = this.land.scale, p = this.plate, far = p ? Math.max(Math.abs(u[0] - p.u[0]) * kx * scale - (p.w * scale / p.scale - w) / 2, Math.abs(u[1] - p.u[1]) * kz * scale - (p.h * scale / p.scale - h) / 2) : 1, k = p ? scale / p.scale : 0;
    if (!p || p.dpr !== dpr || far > 0 || k > 1.7 || k < 0.7) this.paint(u, scale, w, h, dpr);
    else if ((this.stale || Math.abs(k - 1) > 0.01) && !this.later) this.later = setTimeout(() => { this.later = 0; this.redo = true; this.ready(); }, 140);
    if (this.redo) { this.redo = false; this.paint(u, scale, w, h, dpr); }
    const q = this.plate, m = scale / q.scale, x = w / 2 + (q.u[0] - u[0]) * kx * scale, y = h / 2 - (q.u[1] - u[1]) * kz * scale;
    ctx.drawImage(q.canvas, x - q.w * m / 2, y - q.h * m / 2, q.w * m, q.h * m);
  }

  paint(u, scale, w, h, dpr) {
    clearTimeout(this.later); this.later = 0; this.stale = false;
    const c = this.plate?.canvas || document.createElement('canvas'), wide = Math.ceil(w * ROOM), high = Math.ceil(h * ROOM), { kx, kz } = this.land.scale;
    if (c.width !== wide * dpr || c.height !== high * dpr) { c.width = wide * dpr; c.height = high * dpr; }
    this.plate = { canvas: c, u: [...u], scale, w: wide, h: high, dpr };
    const ctx = c.getContext('2d'), a = kx * scale, b = kz * scale, px = 1 / a;       // px: a pixel, in units
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = TONE.sea; ctx.fillRect(0, 0, wide, high);
    ctx.setTransform(a * dpr, 0, 0, -b * dpr, (wide / 2 - u[0] * a) * dpr, (high / 2 + u[1] * b) * dpr);
    const { coast, lakes, roads } = this.paths, { relief } = this.land, box = [u[0] - wide / 2 / a, u[1] - high / 2 / b, u[0] + wide / 2 / a, u[1] + high / 2 / b];
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.strokeStyle = TONE.shallow; for (const l of [16, 7]) { ctx.lineWidth = l * px; ctx.stroke(coast); }
    ctx.save(); ctx.clip(coast, 'evenodd');
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.save(); ctx.scale(1, -1); ctx.drawImage(this.shape, -relief.step / 2, -(relief.high - 0.5) * relief.step, relief.wide * relief.step, relief.high * relief.step); ctx.restore();
    const shown = [];
    if (scale >= CLOSE) for (let i = Math.floor(box[0] / SIDE); i <= Math.floor(box[2] / SIDE); i++) for (let j = Math.floor(box[1] / SIDE); j <= Math.floor(box[3] / SIDE); j++) { const t = this.tile(i, j); if (t) shown.push([t, i * SIDE, j * SIDE]); }
    const each = fn => { for (const [t, x, y] of shown) { ctx.translate(x, y); fn(t); ctx.translate(-x, -y); } };
    each(t => { for (const [kind, path] of t.greens) { ctx.fillStyle = GREENS[kind] || GREENS[0]; ctx.fill(path); } });
    ctx.restore();
    ctx.fillStyle = TONE.sea; ctx.fill(lakes, 'evenodd');
    if (roads.has(RIVER) && scale > 0.012) { ctx.strokeStyle = TONE.sea; ctx.lineWidth = Math.min(1.6, 0.6 + scale * 12) * px; ctx.stroke(roads.get(RIVER)); }
    if (roads.has(FERRY)) { ctx.strokeStyle = 'rgba(38, 110, 128, 0.5)'; ctx.lineWidth = 1.2 * px; ctx.setLineDash([5 * px, 6 * px]); ctx.stroke(roads.get(FERRY)); ctx.setLineDash([]); }
    const main = [3, 4, 5, 6, 7].filter(kind => roads.has(kind) && (kind > 5 || scale > (kind > 3 ? 0.006 : 0.017))), metres = (kind, least) => Math.max(WIDTH[kind] / kx, least * px), least = kind => (kind > 5 ? 2.1 : kind > 3 ? 1.5 : 1.1);
    const small = new Set(); each(t => { for (const kind of t.streets.keys()) if (kind < 3 || kind === 8) small.add(kind); });
    const street = (colour, more) => { ctx.strokeStyle = colour; for (const kind of small) { ctx.lineWidth = metres(kind, 0.9) + more * px; each(t => { const s = t.streets.get(kind); if (s) ctx.stroke(s); }); } };
    if (small.size) { street(TONE.edge, 1.6); street(TONE.street, 0); }
    for (const [colour, more] of [[TONE.kerb, 1.5], [TONE.road, 0]]) for (const kind of main) { ctx.strokeStyle = kind < 5 && !more ? TONE.street : colour; ctx.lineWidth = metres(kind, least(kind)) + more * px; ctx.stroke(roads.get(kind)); }
    if (scale >= CLOSE * 1.35) { ctx.fillStyle = TONE.house; each(t => ctx.fill(t.houses)); }
  }

  /// The names in view, the greatest first, never one over another. `at(u)`: pixels; `taken`: boxes already written on.
  write(ctx, at, scale, w, h, taken) {
    const font = (px, weight = 700) => `${weight} ${px}px -apple-system, system-ui, sans-serif`;
    const say = (text, u, look, colour, up = 0) => {
      const [x, y] = at(u); if (x < -60 || y < -20 || x > w + 60 || y > h + 20) return;
      ctx.font = look; const long = this.long(ctx, look, text), box = [x - long / 2 - 3, y + up - 8, x + long / 2 + 3, y + up + 8];
      if (taken.some(t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) return;
      taken.push(box); ctx.strokeStyle = 'rgba(255, 250, 238, 0.92)'; ctx.lineWidth = 3.4; ctx.strokeText(text, x, y + up); ctx.fillStyle = colour; ctx.fillText(text, x, y + up); return [x, y];
    };
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (const [x, y, rank, name] of this.land.places) if (rank < 2 && scale >= NAMES[rank]) say(name, [x, y], font(rank ? 13 : 15, 800), TONE.ink);
    let peaks = 0;
    for (const [x, y, high, name] of this.land.peaks) {
      if (scale < (peaks < 9 ? 0.0055 : 0.03)) break;
      const p = say(scale > 0.012 ? `${name} · ${high} m` : name, [x, y], font(11.5), '#5d4a36', 11); if (!p) continue; peaks++;
      ctx.fillStyle = '#7a5d40'; ctx.beginPath(); ctx.moveTo(p[0], p[1] - 6); ctx.lineTo(p[0] + 5, p[1] + 2.5); ctx.lineTo(p[0] - 5, p[1] + 2.5); ctx.closePath(); ctx.fill();
    }
    if (scale >= 0.035) for (const [x, y, name] of this.land.sights) say(name, [x, y], font(11.5), '#2f6ba8');
    for (const [x, y, rank, name] of this.land.places) if (rank > 1 && scale >= NAMES[rank]) say(name, [x, y], font(rank === 2 ? 12 : 11, rank === 2 ? 700 : 600), rank === 2 ? TONE.ink : '#41606a');
  }

  long(ctx, look, text) { const m = (this.widths ||= new Map()), key = look + text; let l = m.get(key); if (l === undefined) m.set(key, (l = ctx.measureText(text).width)); return l; }
}

/// What a tile shows, as paths in units from its own corner.
function drawn({ houses, streets, greens }) {
  const out = { houses: new Path2D(), streets: new Map(), greens: new Map() }, chain = (path, p) => { path.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) path.lineTo(p[i], p[i + 1]); };
  const of = (map, kind) => map.get(kind) || map.set(kind, new Path2D()).get(kind);
  for (const p of houses) chain(out.houses, p);
  for (const { kind, p } of streets) chain(of(out.streets, kind), p);
  for (const { kind, p } of greens) chain(of(out.greens, kind), p);
  return out;
}
