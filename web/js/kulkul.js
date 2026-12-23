// Island Story: how closely the village is watching. In a Balinese banjar the kulkul, a hollow slit drum hung in its
// tower, is beaten to call people together or to raise an alarm; the pecalang, the village's own guards, keep the
// order. Reckless riding near people, riding after drinking and falls in public strike one more kulkul, up to five;
// at five the pecalang stop the visitor and fine them. A quiet minute lets the drums fall silent again.
import { WARN } from './drunk.js';

export const KULKUL = 5;
export const PECALANG_FINE = 150000;                     // rupiah, game money
export const QUIET = 12;                                 // seconds of calm before the drums start to fall silent
export const FADE = 28;                                  // seconds of calm for each drum to fall silent
export const FAST = 8;                                   // metres per second (29 km/h) near people counts as reckless
const NEARBY = 9;                                        // metres
const SAY = {
  fast: 'Trop vite près des gens',
  tipsy: 'Tu conduis après avoir bu',
  crash: 'Chute en public',
};

/// The drums beaten for a level: whole drums only, 0 to 5.
export const drums = level => Math.max(0, Math.min(KULKUL, Math.floor(level + 1e-9)));

export class Watch {
  constructor(story) {
    this.story = story;
    this.level = 0;
    this.calm = 0;                                       // seconds since the last reckless thing
    this.cool = 0;                                       // seconds before speed may count again
    this.shown = -1;
  }

  /// Something reckless happened: `by` drums more (fractions add up).
  raise(by, why) {
    const before = drums(this.level);
    this.level = Math.min(KULKUL, this.level + by);
    this.calm = 0;
    const now = drums(this.level);
    if (now >= KULKUL) this.stop(why);
    else if (now > before && why !== 'crash') this.story.toast?.(`${SAY[why] || 'On te remarque'} : ${now === 1 ? 'un kulkul résonne' : now + ' kulkul résonnent'}. Les pecalang regardent.`, 3600);
    this.ui();
  }

  /// Five drums: the pecalang stop the visitor, fine them, and let them go on foot.
  stop(why) {
    const st = this.story, paid = st.bazaar?.fine(PECALANG_FINE);
    if (st.drive?.riding) st.drive.leave();
    this.level = 1;
    st.bonds?.touch(null, 'drums');
    if (st.s) st.lives?.stir('drums', st.s.x, st.s.z);
    st.toast?.(`${SAY[why] || 'Trop c’est trop'} : cinq kulkul. Les pecalang t’arrêtent${paid ? `, amende de ${paid}` : ', poches vides'}. Continue à pied, calmement.`, 6500);
    st.ui?.();
    st.save?.();
  }

  step(dt) {
    const st = this.story, v = st.drive?.riding;
    this.cool -= dt;
    if (v && !st.drive.moment) {
      if ((st.drunk?.b || 0) >= WARN) this.raise(dt / 18, 'tipsy');
      if (Math.abs(v.m.v) > FAST && this.cool <= 0 && this.peopleNear(v.m.x, v.m.z)) { this.cool = 5; this.raise(1, 'fast'); }
    }
    this.calm += dt;
    if (this.calm > QUIET && this.level > 0) this.level = Math.max(0, this.level - dt / FADE);
    if (drums(this.level) !== this.shown) this.ui();
  }

  peopleNear(x, z) {
    const st = this.story, close = p => Math.hypot(p.x - x, p.z - z) < NEARBY;
    return (st.crowd || []).some(close) || (st.stage?.walkers || []).some(w => w.at && close(w.at));
  }

  reset() { this.level = 0; this.calm = 0; this.cool = 0; this.ui(); }

  ui() {
    const n = drums(this.level), box = typeof document !== 'undefined' && document.getElementById('story-kulkul');
    if (!box) { this.shown = n; return; }
    box.hidden = n === 0;
    box.setAttribute('aria-label', `Kulkul : ${n} sur ${KULKUL}. ${n ? 'Les pecalang te surveillent.' : ''}`);
    box.querySelectorAll('i').forEach((el, i) => {
      const on = i < n;
      if (on && i >= this.shown && this.shown >= 0) { el.classList.remove('struck'); void el.offsetWidth; el.classList.add('struck'); }
      el.classList.toggle('on', on);
    });
    this.shown = n;
  }
}
