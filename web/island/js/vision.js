// Island Story: the body as its eyes tell it. Whatever happens to one is seen, not read: a blow leaves blood at the edges and
// a picture that swims a moment, thirst and a head that turns narrow and blur it, tiredness lowers the lids, hunger takes the
// colours, water runs down after a swim. Nothing flashes, nothing beats faster than one breathes, and whoever asked for
// fewer effects gets a third of it and nothing that moves.

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ramp = (v, from, to) => clamp((v - from) / (to - from));
const HEALS = 7, WIPES = 16, DRIES = 6, LID = 9;              // seconds: a blow is got over, the blood goes, the water has run off; from one heavy blink to the next

/// What one sees of it, each 0 to 1. `b`: { health, water, food, tired, winded }, `more`: { dizzy (0 to 1), hit, blood, wet }.
export function sight(b, more = {}) {
  const { dizzy = 0, hit = 0, blood = 0, wet = 0 } = more, weak = ramp(b.health, 32, 6), dry = ramp(b.water, 24, 3), worn = ramp(b.tired, 78, 99), thin = ramp(b.food, 14, 0);
  return {
    blood: clamp(Math.max(blood, 0.62 * ramp(b.health, 40, 8))),
    tunnel: clamp(Math.max(dizzy, weak, 0.85 * dry, 0.7 * worn, 0.6 * hit, b.winded ? 0.35 : 0)),
    blur: clamp(Math.max(0.5 * dizzy, 0.42 * hit, 0.34 * dry, 0.3 * worn, 0.4 * weak)),
    lids: clamp(Math.max(worn, 0.7 * ramp(dizzy, 0.45, 1))),
    pale: clamp(Math.max(0.7 * thin, 0.75 * dizzy, 0.55 * weak)),
    wet: clamp(wet),
  };
}

/// How far the lids come down at `t` seconds: always a little, and slowly further now and then.
export function lidsAt(k, t, still = false) { if (k <= 0) return 0; const p = (t % LID) / LID, blink = still ? 0 : Math.sin(Math.PI * clamp(p / 0.16)) ** 2; return k * (0.2 + 0.62 * blink * ramp(k, 0.25, 0.9)); }

/// Blood or water round the edges of a pane as wide as the screen is, the middle left clear; the same every time.
function pane(kind) {
  const c = document.createElement('canvas'), wide = Math.max(0.4, Math.min(2.6, innerWidth / Math.max(1, innerHeight))), W = c.width = Math.round(900 * Math.min(1, wide)), H = c.height = Math.round(900 / Math.max(1, wide)), x = c.getContext('2d'), blood = kind === 'blood', unit = Math.min(W, H) / 600;
  let s = blood ? 7 : 19; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const rim = far => { const a = r() * 6.283, k = far / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)) * 1.0001) ** 0.7; return [W / 2 * (1 + Math.cos(a) * k), H / 2 * (1 + Math.sin(a) * k), Math.atan2(Math.sin(a) * H, Math.cos(a) * W)]; };
  /// A drop that is not round: its edge wanders, and it is drawn out along `way`.
  const drop = (px, py, size, way, long) => { x.save(); x.translate(px, py); x.rotate(way); x.scale(long, 1); x.beginPath(); const n = 14, e = Array.from({ length: n }, () => size * (0.72 + 0.5 * r())); for (let i = 0; i <= n; i++) { const a = i / n * 6.283, b = (i + 0.5) / n * 6.283, q = e[i % n], m = (q + e[(i + 1) % n]) / 2; if (!i) x.moveTo(Math.cos(a) * q, Math.sin(a) * q); else x.lineTo(Math.cos(a) * q, Math.sin(a) * q); x.quadraticCurveTo(Math.cos(b) * m * 1.05, Math.sin(b) * m * 1.05, Math.cos(a + 6.283 / n) * e[(i + 1) % n], Math.sin(a + 6.283 / n) * e[(i + 1) % n]); } x.fill(); x.restore(); };
  if (blood) {
    for (let i = 0; i < 26; i++) {                                       // where it struck: a smear at the rim, and a spray of fine drops thrown inwards from it
      const [px, py, out] = rim(0.96 + 0.16 * r()), big = (10 + 34 * r() ** 2) * unit; x.fillStyle = `rgba(${74 + 26 * r()}, 5, 8, ${0.34 + 0.3 * r()})`; for (let k = 0; k < 5; k++) drop(px + (r() - 0.5) * big * 2.2, py + (r() - 0.5) * big * 2.2, big * (0.35 + 0.6 * r()), out + (r() - 0.5), 1.2 + 1.4 * r());
      for (let k = 0; k < 12; k++) { const d = big * (1 + 5 * r() ** 2), a = out + Math.PI + (r() - 0.5) * 1.3; x.fillStyle = `rgba(${88 + 34 * r()}, 6, 9, ${0.45 + 0.35 * r()})`; drop(px + Math.cos(a) * d, py + Math.sin(a) * d, (0.8 + 3.4 * r() ** 3) * unit, a, 1 + 1.6 * r()); }
    }
  } else for (let i = 0; i < 110; i++) {
    const [px, py] = rim(0.35 + 0.7 * r()), size = (2.5 + 9 * r() ** 2) * unit, g = x.createRadialGradient(px, py - size * 0.2, 0, px, py, size); g.addColorStop(0, 'rgba(255, 255, 255, 0.06)'); g.addColorStop(0.7, 'rgba(210, 236, 244, 0.24)'); g.addColorStop(0.9, 'rgba(255, 255, 255, 0.55)'); g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    x.fillStyle = g; x.beginPath(); x.ellipse(px, py, size * (0.7 + 0.4 * r()), size * (0.8 + 0.5 * r()), 0, 0, 6.283); x.fill(); if (r() < 0.3) { const run = size * (2 + 4 * r()), l = x.createLinearGradient(0, py, 0, py - run); l.addColorStop(0, 'rgba(225, 242, 248, 0.26)'); l.addColorStop(1, 'rgba(225, 242, 248, 0)'); x.fillStyle = l; x.fillRect(px - size * 0.3, py - run, size * 0.6, run); }
  }
  return `url(${c.toDataURL('image/png')})`;
}

export class Vision {
  constructor(story) { this.story = story; this.hit = this.blood = this.wet = 0; this.was = null; this.t = 0; this.now = sight({ health: 100, water: 100, food: 100, tired: 0 }); }

  /// Blood and blows do not stay from one life, or one town, to the next.
  reset() { this.hit = this.blood = this.wet = 0; this.was = null; }

  /// How much the picture itself swims (drunk.js lays it with what drink does); nothing for whoever wants it still.
  get blur() { return this.calm ? 0 : this.now.blur; }
  get calm() { return !!this.story.drunk?.calm; }

  /// `dt` seconds more. True while something of it still moves.
  step(dt, off = false) {
    const st = this.story, body = st.body, s = st.s?.body; if (!s) return false; this.t += dt;
    const lost = this.was === null ? 0 : this.was - s.health; this.was = s.health;
    if (lost > 0.7 && dt < 1) { const k = clamp(lost / 20, 0.22, 1); this.hit = Math.max(this.hit, k); this.blood = clamp(this.blood + k * 0.8); }      // a blow, a fall: not what hunger takes, a little at a time
    const swims = !!st.roam?.swims; if (this.swam && !swims) this.wet = 1; this.swam = swims;
    this.hit = Math.max(0, this.hit - dt / HEALS); this.blood = Math.max(0, this.blood - dt / WIPES); this.wet = Math.max(0, this.wet - dt / DRIES);
    this.now = sight(s, { dizzy: clamp((body?.dizzy || 0) / 30), hit: this.hit, blood: this.blood, wet: this.wet });
    this.paint(off); return this.hit > 0 || this.wet > 0 || this.blood > 0.01 || !this.calm && this.now.lids > 0.25;
  }

  paint(off) {
    const el = typeof document === 'undefined' ? null : document.getElementById('story-veil'); if (!el) return;
    const n = this.now, k = off ? 0 : this.calm ? 0.34 : 1, lids = off ? 0 : lidsAt(n.lids, this.t, this.calm) * (this.calm ? 0.5 : 1), of = { blood: n.blood * k, tunnel: n.tunnel * k, pale: n.pale * k, wet: n.wet * k, lids }, key = Object.values(of).map(v => v.toFixed(2)).join();
    if (key === this.key) return; this.key = key;
    for (const id of ['blood', 'wet']) if (of[id] > 0.01 && !(this.panes ||= {})[id]) { this.panes[id] = true; const i = el.querySelector('.' + id); if (i) i.style.backgroundImage = pane(id === 'wet' ? 'water' : id); }
    for (const [id, v] of Object.entries(of)) { el.style.setProperty('--' + id, v.toFixed(2)); const i = el.querySelector('.' + id); if (i) i.hidden = v < 0.01; }
  }
}
