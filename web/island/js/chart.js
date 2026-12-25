// Island Story: the town as a chart, for the mini-map and the large map alike: what grows there, the sand of the lanes and
// yards, the sea and the rivers, the streets by their width, the houses, the names. It is painted once, whole; the mini-map
// and the large map from afar show that picture, the large map from close by asks for its part of the ground again, sharp.
// Land, water, streets and names are OpenStreetMap's; between them, what the town's file says grows there (city.json, `land`).
import { WIDTH } from './traffic.js';
import { folder } from './cities.js';

const RAILWAY = 10, HALO = 11;                               // metres of sand round a house
export const PAD = 160;                                      // metres painted past the town, so that the mini-map has no edge
const GROUNDS = { rice: '#cfdfa6', grass: '#d6e2b4', scrub: '#dcdcb0' };
// park, wood, scrub, meadow, field, orchard, garden, water, beach, pier: the order of worker.js
const LAND = ['#b6d592', '#a3c888', '#cbd6a4', '#cfe0a5', '#bed98f', '#b3cf8c', '#bfd79a', '#8fd0d3', '#f7dfa6', '#ece4d4'], ORDER = [8, 4, 3, 0, 1, 2, 5, 6, 7, 9];
export const TONE = { sand: '#f6ecd6', sea: '#8fd0d3', shallow: 'rgba(214, 242, 236, 0.75)', edge: '#dcc9a2', street: '#fffdf7', road: '#ffe6ad', kerb: '#dfb660', house: '#dcc4a0', wall: '#bb9f76', ink: '#10323c' };
const MAIN = 10;                                             // metres: streets this wide carry the town's traffic

export class Chart {
  constructor(story) {
    this.story = story;
    this.names = [];
    if (typeof fetch === 'function' && story.town.id) fetch(folder(story.town.id) + 'names.json').then(r => (r.ok ? r.json() : [])).then(list => { this.names = list.map(([name, kind, flat]) => ({ name, kind, points: Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2], flat[i * 2 + 1]]) })); this.ready?.(); }).catch(() => {});      // a map without names is still a map
  }

  /// All one may walk on: painted once more, coarser, under the town's own sheet.
  get around() {
    const { reach, w } = this.story, a = this.story.town.area;
    if (this.wider !== undefined || !w.traffic?.paths || !reach) return this.wider || null;
    if (reach.minX > a.minX - PAD && reach.maxX < a.maxX + PAD && reach.minZ > a.minZ - PAD && reach.maxZ < a.maxZ + PAD) return (this.wider = null);
    const b = { minX: reach.minX - PAD, maxX: reach.maxX + PAD, minZ: reach.minZ - PAD, maxZ: reach.maxZ + PAD }, halo = this.halo;
    this.wider = this.sheet(b, 1400); this.halo = halo;                                       // the sand of the town's own sheet is the one kept
    return this.wider;
  }

  get box() { const a = this.story.town.area; return { minX: a.minX - PAD, maxX: a.maxX + PAD, minZ: a.minZ - PAD, maxZ: a.maxZ + PAD }; }

  /// The whole town as one picture: { canvas, k, x, z }, k pixels a metre; null until its streets are known.
  get base() {
    if (this.painted || !this.story.w.traffic?.paths) return this.painted || null;
    return (this.painted = this.sheet(this.box, window.innerWidth > 900 ? 2048 : 1500));
  }

  /// The world box `b` as one picture, `most` pixels long.
  sheet(b, most) {
    const wide = b.maxX - b.minX, high = b.maxZ - b.minZ, k = Math.min(1.6, most / Math.max(wide, high)), c = document.createElement('canvas');
    c.width = Math.ceil(wide * k); c.height = Math.ceil(high * k);
    const ctx = c.getContext('2d');
    this.sand(b);
    ctx.setTransform(k, 0, 0, k, -b.minX * k, -b.minZ * k);
    this.ground(ctx, b, 1 / k);
    return { canvas: c, k, x: b.minX, z: b.minZ };
  }

  /// The sand of yards and lanes, as a small soft picture laid under the streets.
  sand(b) {
    const k = 0.22, c = document.createElement('canvas');
    c.width = Math.ceil((b.maxX - b.minX) * k); c.height = Math.ceil((b.maxZ - b.minZ) * k);
    const ctx = c.getContext('2d');
    ctx.setTransform(k, 0, 0, k, -b.minX * k, -b.minZ * k);
    ctx.fillStyle = ctx.strokeStyle = TONE.sand; ctx.lineWidth = HALO * 2; ctx.lineJoin = ctx.lineCap = 'round';
    this.houses(ctx, b); ctx.fill(); ctx.stroke();
    this.halo = { canvas: c, k, x: b.minX, z: b.minZ };
  }

  houses(ctx, box) {
    ctx.beginPath();
    this.story.w.eachRing?.((box.minX + box.maxX) / 2, (box.minZ + box.maxZ) / 2, Math.max(box.maxX - box.minX, box.maxZ - box.minZ) / 2 + 20, (coords, a, b) => {
      ctx.moveTo(coords[a * 2], coords[a * 2 + 1]);
      for (let i = a + 1; i < b; i++) ctx.lineTo(coords[i * 2], coords[i * 2 + 1]);
      ctx.lineTo(coords[a * 2], coords[a * 2 + 1]);                  // not closePath: a browser measures the whole path again at each one, and there are thousands of houses
    });
  }

  /// The ground of the world box `box`, in metres, on a context already set to them; `px` is a pixel in metres.
  ground(ctx, box, px) {
    const { town, coast, w } = this.story, wide = box.maxX - box.minX, high = box.maxZ - box.minZ;
    ctx.fillStyle = GROUNDS[town.land] || GROUNDS.grass; ctx.fillRect(box.minX, box.minZ, wide, high);
    for (const kind of ORDER) { const p = this.land.get(kind); if (p) { ctx.fillStyle = LAND[kind]; ctx.fill(p); } }
    if (this.halo) { const h = this.halo; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(h.canvas, h.x, h.z, h.canvas.width / h.k, h.canvas.height / h.k); }
    ctx.fillStyle = TONE.sea; ctx.strokeStyle = TONE.shallow; ctx.lineJoin = ctx.lineCap = 'round';
    for (const body of this.waters) ctx.fill(body, 'evenodd');
    ctx.beginPath(); coast?.trace(ctx, box.minX - 2000, box.minZ - 40, box.maxZ + 80); ctx.fill('evenodd');
    ctx.save(); ctx.clip('evenodd'); ctx.lineWidth = 34; ctx.stroke(); ctx.lineWidth = 14; ctx.stroke(); ctx.restore();
    const lines = this.streets, edge = Math.max(1.1, px * 0.9);
    for (const [metres, path] of lines) { ctx.strokeStyle = metres >= MAIN ? TONE.kerb : TONE.edge; ctx.lineWidth = Math.max(metres, px * 1.3) + edge * 2; ctx.stroke(path); }
    for (const [metres, path] of lines) { ctx.strokeStyle = metres >= MAIN ? TONE.road : TONE.street; ctx.lineWidth = Math.max(metres, px * 1.3); ctx.stroke(path); }
    this.houses(ctx, box);
    ctx.fillStyle = TONE.house; ctx.fill();
    if (px < 0.8) { ctx.lineWidth = Math.min(0.6, px); ctx.strokeStyle = TONE.wall; ctx.stroke(); }
  }

  /// Fields, woods, parks and the beach: one path a kind.
  get land() {
    if (this.greens) return this.greens;
    const land = this.story.w.land, by = new Map();
    for (let i = 0; land && i < land.kinds.length; i++) {
      const p = by.get(land.kinds[i]) || by.set(land.kinds[i], new Path2D()).get(land.kinds[i]), a = land.starts[i], b = land.starts[i + 1];
      for (let n = a; n < b; n++) p[n === a ? 'moveTo' : 'lineTo'](land.points[n * 2], land.points[n * 2 + 1]);
      p.lineTo(land.points[a * 2], land.points[a * 2 + 1]);
    }
    return (this.greens = by);
  }

  get waters() {
    if (this.pools) return this.pools;
    const water = this.story.w.water, out = [];
    for (let i = 0; water && i + 1 < water.bodies.length; i++) {
      const p = new Path2D();
      for (let r = water.bodies[i]; r < water.bodies[i + 1]; r++) {
        for (let n = water.rings[r]; n < water.rings[r + 1]; n++) p[n === water.rings[r] ? 'moveTo' : 'lineTo'](water.points[n * 2], water.points[n * 2 + 1]);
        p.lineTo(water.points[water.rings[r] * 2], water.points[water.rings[r] * 2 + 1]);
      }
      out.push(p);
    }
    return (this.pools = out);
  }

  /// The streets by their width, the narrowest first: [[metres, Path2D], ...].
  get streets() {
    if (this.lines) return this.lines;
    const by = new Map();
    for (const path of this.story.w.traffic?.paths || []) {
      const metres = path.kind === RAILWAY ? 0 : WIDTH[path.kind];
      if (!metres) continue;
      const p = by.get(metres) || by.set(metres, new Path2D()).get(metres);
      path.points.forEach(([x, z], i) => (i ? p.lineTo(x, z) : p.moveTo(x, z)));
    }
    return (this.lines = [...by].sort((a, b) => a[0] - b[0]));
  }

  /// The names along the streets, the great ones first, where a stretch straight enough and free of other writing is in sight.
  /// `at` turns metres into the screen's pixels, `taken` are boxes already written on.
  write(ctx, at, scale, w, h, taken) {
    const said = [];                                         // where each name already is: the two sides of a wide road say it once
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (const { name, kind, points } of this.names) {
      if (scale < [9, 1.5, 0.75, 0.3][kind]) continue;
      ctx.font = `${kind === 3 ? 700 : 600} ${kind === 3 ? 11.5 : 10.5}px -apple-system, system-ui, sans-serif`;
      const long = ctx.measureText(name).width, on = points.map(([x, z]) => at(x, z)), run = [0];
      for (let i = 1; i < on.length; i++) run.push(run[i - 1] + Math.hypot(on[i][0] - on[i - 1][0], on[i][1] - on[i - 1][1]));
      const total = run[run.length - 1], put = s => { let i = 1; while (i < on.length - 1 && run[i] < s) i++; const t = (s - run[i - 1]) / (run[i] - run[i - 1] || 1); return [on[i - 1][0] + (on[i][0] - on[i - 1][0]) * t, on[i - 1][1] + (on[i][1] - on[i - 1][1]) * t]; };
      let last = -1e9;
      for (let s = long / 2 + 6; s < total - long / 2 - 6; s += 24) {
        if (s - last < 420) continue;                          // written again further on, on a long street
        const [mx, my] = put(s);
        if (mx < 20 || my < 20 || mx > w - 20 || my > h - 20 || said.some(q => q[0] === name && Math.hypot(q[1] - mx, q[2] - my) < 240)) continue;
        const a = put(s - long / 2), b = put(s + long / 2), reach = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (reach < long * 0.965) continue;                    // it bends too much there
        let turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
        if (turn > Math.PI / 2 || turn <= -Math.PI / 2) turn += Math.PI;
        const spots = Array.from({ length: Math.ceil(long / 16) + 1 }, (_, i, n = Math.ceil(long / 16)) => i / n - 0.5).map(t => [mx + Math.cos(turn) * long * t, my + Math.sin(turn) * long * t]).map(([x, y]) => [x - 9, y - 9, x + 9, y + 9]);
        if (spots.some(q => taken.some(t => q[0] < t[2] && q[2] > t[0] && q[1] < t[3] && q[3] > t[1]))) continue;
        taken.push(...spots); said.push([name, mx, my]); last = s;
        ctx.save(); ctx.translate(mx, my); ctx.rotate(turn);
        ctx.strokeStyle = 'rgba(255, 251, 240, 0.92)'; ctx.lineWidth = 3.4; ctx.strokeText(name, 0, 0.5);
        ctx.fillStyle = kind === 3 ? '#6b4a12' : '#5d5a48'; ctx.fillText(name, 0, 0.5);
        ctx.restore();
      }
    }
  }
}
