// Island Story: the edge of a cliff (cliffs.js). Nobody walks off it, nor drives, nor swims into the rock: one stops where one
// sees it drop, is told what lies there, and gets down to the water by the holds the fishers use, or up again from below.
import { DECK } from './surfware.js';

const NEAR = 2.6, WIDE = 60, FALL = 3;                   // metres: how close one stands to it, how far across it is at most, and the least it drops
const TURNS = [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3];      // which way it is looked for, from straight ahead

/// The decks out over the edge are ground too: `made` ({ ground, sheer }) gets them, `props` being what the town set out.
export function decked(made, props) {
  const { ground, sheer } = made, [wide, deep] = DECK, decks = props.filter(p => p.model === 'cliff_deck').map(p => ({ x: p.x, z: p.z, cos: Math.cos(p.yaw || 0), sin: Math.sin(p.yaw || 0), y: ground(p.x, p.z) + 0.12 }));
  if (!decks.length || !sheer) return made;
  const on = (x, z, m) => { for (const d of decks) { const a = x - d.x, b = z - d.z; if (Math.abs(a) + Math.abs(b) < wide && Math.abs(a * d.cos + b * d.sin) < wide / 2 - m && Math.abs(b * d.cos - a * d.sin) < deep / 2 - m) return d; } return null; };
  made.ground = (x, z) => on(x, z, 0)?.y ?? ground(x, z); made.sheer = (x, z) => sheer(x, z) && !on(x, z, 0.35); made.deck = (x, z) => !!on(x, z, 0);
  return made;
}

export class Brink {
  constructor(story) { this.story = story; this.told = -1e9; this.way = null; }

  /// Whether nobody can stand at (x, z).
  at(x, z) { return !!this.story.w.sheer?.(x, z); }

  /// Straight over the edge along (dx, dz): where one comes out on the other side, { x, z, drop }, `drop` in metres; null where none is.
  across(dx, dz) {
    const { s, w, roam } = this.story, here = w.ground(s.x, s.z); let t = 0.5;
    while (t < NEAR && !this.at(s.x + dx * t, s.z + dz * t)) t += 0.4;
    if (t >= NEAR) return null;
    for (; t < WIDE; t += 0.5) {
      if (this.at(s.x + dx * t, s.z + dz * t)) continue;
      const x = s.x + dx * (t + 1.2), z = s.z + dz * (t + 1.2), there = w.ground(x, z);
      if (roam.passes(x, z, null, there)) return Math.abs(here - there) < FALL ? null : { x, z, drop: here - there };
    }
    return null;
  }

  /// The way down or up from here, for city.js: { d, id, label }, or null.
  offer() {
    this.way = null; if (!this.story.w.sheer || this.story.w.deck?.(this.story.s.x, this.story.s.z)) return null;       // nobody climbs over the rail
    const h = this.story.heading;
    for (const a of TURNS) { const way = this.across(Math.sin(h + a), -Math.cos(h + a)); if (way) { this.way = { ...way, heading: h + a }; break; } }
    if (!this.way) return null;
    const { s } = this.story, down = this.way.drop > 0; this.way.stairs = (this.story.town.scene.props || []).some(p => p.model === 'cliff_stairs' && Math.hypot(p.x - s.x, p.z - s.z) < 11);
    return { d: 1.4, id: 'brink', label: `${down ? 'Descendre' : 'Remonter'} ${this.way.stairs ? 'l’escalier' : 'la falaise'}` };
  }

  begin() {
    const st = this.story, way = this.way; if (!way) return;
    st.keys.clear(); st.drunk.faded(true);
    setTimeout(() => {
      st.roam.rest(); st.roam.shore = null; Object.assign(st.s, { x: way.x, z: way.z }); st.heading = st.s.yaw = st.cam.yaw = way.heading; st.speed = 0;
      st.w.redraw(); st.save(); st.drunk.faded(false);
      st.toast(way.drop <= 0 ? 'Te revoilà en haut' : way.stairs ? 'Six volées de marches, et l’eau aux chevilles' : 'Une prise après l’autre, te voilà en bas', 2600);
    }, 420);
  }

  /// Said once in a while to whoever pushes on against it.
  edge() {
    const st = this.story, y = st.w.ground(st.s.x, st.s.z); if (st.now - this.told < 12000) return; this.told = st.now;
    st.toast?.(y > FALL ? `Le vide : la mer est ${Math.round(y)} m plus bas` : 'La roche est à pic', 2800);
  }
}
