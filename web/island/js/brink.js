// Island Story: the edge of a cliff (cliffs.js). Nobody walks off it, nor drives, nor swims into the rock: one stops where one
// sees it drop, is told what lies there, and gets down to the water by the holds the fishers use, or up again from below.
import { DECK } from './surfware.js'; import { within } from './coast.js'; import { PUTIN_FLOORS } from './putinware.js'; import { STACK } from './seaware.js';

const NEAR = 2.6, WIDE = 60, FALL = 3;                   // metres: how close one stands to it, how far across it is at most, and the least it drops
const TURNS = [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3];      // which way it is looked for, from straight ahead

/// The decks out over the edge are ground too: `made` ({ ground, sheer }) gets them, `props` being what the town set out, `ledges`
/// the outlines of the floors a great place has there (clubhouse.js), whose height `ground` knows. So is the floor of a house
/// that is set out as a thing (putinware.js): one stands on it, not in it.
export function decked(made, props, ledges = []) {
  const floored = props.filter(p => PUTIN_FLOORS[p.model]).map(p => { const [x0, x1, z0, z1, up] = PUTIN_FLOORS[p.model], c = Math.cos(p.yaw || 0), s = Math.sin(p.yaw || 0), y = made.ground(p.x, p.z) + up; return (x, z) => { const a = x - p.x, b = z - p.z, u = a * c + b * s, v = b * c - a * s; return u > x0 && u < x1 && v > z0 && v < z1 ? y : null; }; });
  if (floored.length) { const { ground } = made; made.ground = (x, z) => { for (const f of floored) { const y = f(x, z); if (y !== null) return y; } return ground(x, z); }; }
  const stacks = made.sheer ? props.filter(p => p.model === 'karang') : [];
  if (stacks.length) { const { ground, sheer } = made, [flat, out, high] = STACK, near = (x, z, r) => stacks.some(p => Math.hypot(x - p.x, z - p.z) < r); made.ground = (x, z) => near(x, z, flat) ? high : ground(x, z); made.sheer = (x, z) => near(x, z, out) ? !near(x, z, flat - 0.25) : sheer(x, z); }
  const { ground, sheer } = made, [wide, deep] = DECK, decks = props.filter(p => p.model === 'cliff_deck').map(p => ({ x: p.x, z: p.z, cos: Math.cos(p.yaw || 0), sin: Math.sin(p.yaw || 0), y: ground(p.x, p.z) + 0.12 }));
  if (!(decks.length || ledges?.length) || !sheer) return made;
  const floors = (ledges || []).map(ring => ({ ring, box: [0, 1].flatMap(k => [Math.min(...ring.map(p => p[k])), Math.max(...ring.map(p => p[k]))]) })), floor = (x, z) => floors.some(({ ring, box: [x0, x1, z0, z1] }) => x > x0 && x < x1 && z > z0 && z < z1 && within(x, z, ring));
  const on = (x, z, m) => { for (const d of decks) { const a = x - d.x, b = z - d.z; if (Math.abs(a) + Math.abs(b) < wide && Math.abs(a * d.cos + b * d.sin) < wide / 2 - m && Math.abs(b * d.cos - a * d.sin) < deep / 2 - m) return d; } return null; };
  made.ground = (x, z) => on(x, z, 0)?.y ?? ground(x, z); made.sheer = (x, z) => sheer(x, z) && !on(x, z, 0.35) && !floor(x, z); made.deck = (x, z) => !!on(x, z, 0) || floor(x, z);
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
    const top = down ? s : this.way; this.way.rock = (this.story.town.scene.props || []).some(p => p.model === 'karang' && Math.hypot(p.x - top.x, p.z - top.z) < STACK[0]);
    return { d: 1.4, id: 'brink', label: this.way.rock ? down ? 'Climb down the rope' : 'Climb the rock' : `${down ? 'Go down' : 'Go up'} ${this.way.stairs ? 'the stairs' : 'the cliff'}` };
  }

  begin() {
    const st = this.story, way = this.way; if (!way) return;
    st.keys.clear(); st.drunk.faded(true);
    setTimeout(() => {
      st.roam.rest(); st.roam.shore = null; Object.assign(st.s, { x: way.x, z: way.z }); st.heading = st.s.yaw = st.cam.yaw = way.heading; st.speed = 0;
      st.w.redraw(); st.save(); st.drunk.faded(false);
      st.toast(way.rock ? way.drop <= 0 ? 'Up the rope! The sea looks a long way down' : 'Down the rope, and back in the water' : way.drop <= 0 ? 'Back at the top' : way.stairs ? 'Six flights of steps, and water round your ankles' : 'One hold after another, and you’re down', 2600);
    }, 420);
  }

  /// Said once in a while to whoever pushes on against it.
  edge() {
    const st = this.story, y = st.w.ground(st.s.x, st.s.z); if (st.now - this.told < 12000) return; this.told = st.now;
    st.toast?.(y > FALL ? `A sheer drop: the sea is ${Math.round(y)} m below` : 'The rock is sheer', 2800);
  }
}
