// Island Story: the small round map in the corner. It turns with the camera, what is ahead is up, and it shows further the
// faster one goes. At its edge stand the north and the sacred mountain, by which the Balinese find their way (kaja). Its rim is the balance of the three harmonies (Tri Hita Karana): with the sacred, with people, with nature.

const $ = id => document.getElementById(id);
const TAU = Math.PI * 2, CREAM = '#fff8ea', INK = '#10323c', CORAL = '#f4694a', LEAF = '#2e9d64', SAFFRON = '#e8a21f';
const FOOT = 105, FAR = 230;                                 // metres from the middle to the rim, on foot and at full speed
/// The three and their colours: the sacred over the top of the rim, people and nature on either side.
export const HARMONIES = [['parahyangan', '#c79bf0'], ['pawongan', '#ff8a6b'], ['palemahan', '#6fcf8b']];
export const GAP = 0.16, ALERT = '#ffd23f';
export const ARC = TAU / 3 - GAP, arcOf = i => -Math.PI / 2 + (i - 0.5) * TAU / 3 + GAP / 2;

/// The top of Mount Agung, a point of the island (land.js).
const AGUNG = [1103266, 578508];
/// The street one is in, out of `names` (chart.js): the nearest within `reach` metres, or null.
export function streetAt(names, x, z, reach = 15) {
  let best = null, least = reach * reach;
  for (const { name, points } of names) for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2;
    if (d < least) { least = d; best = name; }
  }
  return best;
}

export class MiniMap {
  constructor(story) { this.story = story; this.reach = FOOT; this.seen = null; this.lit = [0, 0, 0]; }

  fit() {
    const c = $('story-map'), size = Math.round(c.clientWidth * Math.min(2, window.devicePixelRatio || 1)) || 200;
    if (c.width !== size || c.height !== size) c.width = c.height = size;      // both: a canvas nobody has sized is 300 by 150, and 300 is just what a large map on a fine screen asks for
  }

  /// Where a point of the world falls, from the middle, in pixels.
  at(x, z) {
    const { s, cam } = this.story, dx = x - s.x, dz = z - s.z, c = Math.cos(cam.yaw), n = Math.sin(cam.yaw);
    return [(dx * c + dz * n) * this.k, (-dx * n + dz * c) * this.k];
  }

  /// Whether the little map shows ground past the town's own sheet.
  past(st) { const b = st.atlas.chart.box, r = this.reach + 20; return st.s.x - r < b.minX || st.s.x + r > b.maxX || st.s.z - r < b.minZ || st.s.z + r > b.maxZ; }

  draw(target) {
    const st = this.story, c = $('story-map'), base = st.atlas.chart.base;
    this.fit();
    if (!base || c.width < 40) return;
    const ctx = c.getContext('2d'), half = c.width / 2, rim = half * 0.085, r = half - rim * 1.75, go = Math.abs(st.drive?.riding?.m.v || 0);
    this.reach += (Math.min(FAR, FOOT + go * 9) - this.reach) * 0.06;
    this.k = r / this.reach; this.r = r;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.width);
    ctx.translate(half, half);
    ctx.fillStyle = 'rgba(7, 26, 36, 0.78)'; ctx.beginPath(); ctx.arc(0, 0, half, 0, TAU); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.clip();
    ctx.save(); ctx.rotate(-st.cam.yaw); ctx.scale(this.k, this.k); ctx.translate(-st.s.x, -st.s.z);
    for (const sheet of [this.past(st) && st.atlas.chart.around, base]) if (sheet) ctx.drawImage(sheet.canvas, sheet.x, sheet.z, sheet.canvas.width / sheet.k, sheet.canvas.height / sheet.k);
    ctx.restore();
    this.marks(ctx);
    ctx.restore();
    this.where();
    this.rim(ctx, half, rim);
    this.goals(ctx, target);
    ctx.save(); ctx.rotate(st.heading - st.cam.yaw);         // the player
    const a = r * 0.125;
    ctx.fillStyle = CORAL; ctx.strokeStyle = CREAM; ctx.lineWidth = Math.max(2, r * 0.035); ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0, -a * 1.5); ctx.lineTo(a, a); ctx.lineTo(0, a * 0.42); ctx.lineTo(-a, a); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.restore();
  }

  /// Under the map, in words: the street and the town. Asked for once a second, written when it changes.
  where() {
    const st = this.story; if (st.now - (this.askedAt ?? -1e9) < 1000) return; this.askedAt = st.now;
    const street = streetAt(st.atlas.chart.names || [], st.s.x, st.s.z), town = st.town.name || '', key = street + '|' + town, el = $('story-where'); if (key === this.told || !el) return;
    this.told = key; el.classList.remove('quiet'); clearTimeout(this.hush); this.hush = setTimeout(() => el.classList.add('quiet'), 5000); el.hidden = !town && !street; el.firstElementChild.textContent = street || town; el.lastElementChild.textContent = street ? town : 'Bali'; el.title = street ? `${street}, ${town}` : town;
  }

  marks(ctx) {
    const st = this.story, r = this.r, way = st.city.way(), dot = (x, z, colour, size) => { const [px, py] = this.at(x, z); if (px * px + py * py > r * r) return; ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(px, py, r * size, 0, TAU); ctx.fill(); ctx.stroke(); };
    if (way) {
      ctx.lineJoin = ctx.lineCap = 'round'; ctx.beginPath();
      way.points.forEach(([x, z], i) => ctx[i ? 'lineTo' : 'moveTo'](...this.at(x, z)));
      ctx.strokeStyle = CREAM; ctx.lineWidth = r * 0.12; ctx.stroke();
      ctx.strokeStyle = st.city.jobs.goal() || way.how === 'ride' ? '#c9791a' : LEAF; ctx.lineWidth = r * 0.07; ctx.stroke();
    }
    ctx.strokeStyle = CREAM; ctx.lineWidth = r * 0.02;
    for (const [x, z] of st.drive?.marks(this.reach) || []) dot(x, z, '#c9811a', 0.04);        // what one could drive, do, and whom one could see
    for (const [x, z] of st.play.marks()) dot(x, z, '#1f8f84', 0.055);
    for (const n of st.crowd) dot(n.x, n.z, INK, 0.045);
  }

  /// Three arcs, each as full as its harmony. One that has just changed shines a moment; one that runs low turns yellow and beats.
  rim(ctx, half, wide) {
    const st = this.story, v = st.s.gauges, at = half - wide * 0.9;
    if (this.seen) v.forEach((x, i) => { if (Math.abs(x - this.seen[i]) > 1.5) this.lit[i] = st.now + 1800; });
    this.seen = [...v];
    ctx.lineCap = 'round';
    HARMONIES.forEach(([, colour], i) => {
      const from = arcOf(i), low = v[i] < 25, on = this.lit[i] > st.now, beat = low ? 0.72 + 0.28 * Math.sin(st.now / 260) : 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)'; ctx.lineWidth = wide * 0.72;
      ctx.beginPath(); ctx.arc(0, 0, at, from, from + ARC); ctx.stroke();
      ctx.globalAlpha = beat; ctx.strokeStyle = low ? ALERT : colour; ctx.lineWidth = wide * (on ? 1.15 : 0.72);
      ctx.beginPath(); ctx.arc(0, 0, at, from, from + ARC * Math.max(0.02, v[i] / 100)); ctx.stroke(); ctx.globalAlpha = 1;
      if (on) { ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'; ctx.lineWidth = wide * 0.3; ctx.stroke(); }
    });
    const [nx, ny] = this.at(st.s.x, st.s.z - 1000), len = Math.hypot(nx, ny) || 1, r = this.r * 0.84;
    ctx.fillStyle = INK; ctx.strokeStyle = 'rgba(255, 250, 238, 0.9)'; ctx.lineWidth = this.r * 0.06; ctx.lineJoin = 'round';
    ctx.font = `800 ${Math.round(this.r * 0.2)}px -apple-system, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeText('N', nx / len * r, ny / len * r); ctx.fillText('N', nx / len * r, ny / len * r);
    const u = st.w.frame?.to(AGUNG); if (!u) return;            // Agung: a small mountain at the edge, where it stands
    const [mx, my] = this.at(...u), far = Math.hypot(mx, my) || 1, m = this.r * 0.12, x = mx / far * this.r * 0.86, y = my / far * this.r * 0.86; if (far < this.r || Math.hypot(x - nx / len * r, y - ny / len * r) < this.r * 0.2) return;
    ctx.beginPath(); ctx.moveTo(x - m * 1.35, y + m * 0.8); ctx.lineTo(x - m * 0.24, y - m * 0.85); ctx.lineTo(x + m * 0.24, y - m * 0.85); ctx.lineTo(x + m * 1.35, y + m * 0.8); ctx.closePath();
    ctx.strokeStyle = CREAM; ctx.lineWidth = this.r * 0.05; ctx.stroke(); ctx.fillStyle = '#7a4f86'; ctx.fill();
  }

  /// Where one is going, held at the rim while it is further than the map shows.
  goals(ctx, target) {
    const st = this.story, errand = st.city.jobs.goal(), cab = st.city.hail.trip?.m;
    for (const [aim, colour] of [[st.atlas.pin, LEAF], [errand, SAFFRON], [cab && !st.city.hail.aboard ? cab : null, SAFFRON], [st.rescue?.sounding(), CORAL], [target, CORAL]]) {
      if (!aim) continue;
      let [x, y] = this.at(aim.x, aim.z);
      const far = Math.hypot(x, y), edge = this.r * 0.9, d = this.r * 0.13;
      if (far > edge) { x *= edge / far; y *= edge / far; }
      ctx.fillStyle = colour; ctx.strokeStyle = CREAM; ctx.lineWidth = this.r * 0.045; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(x, y - d * 1.25); ctx.lineTo(x + d, y); ctx.lineTo(x, y + d * 1.25); ctx.lineTo(x - d, y); ctx.closePath(); ctx.stroke(); ctx.fill();
    }
  }
}
