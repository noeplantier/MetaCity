// Island Story: how closely the village is watching. In a Balinese banjar the kulkul, a hollow slit drum hung in its
// tower, is beaten to call people together or to raise an alarm; the pecalang, the village's own guards, keep the
// order. They come for one thing only: violence. A blow struck in a fight sounds one more kulkul, up to five; at five the
// pecalang part people, stop the visitor and fine them. Speed, drink, a fall or a loud word are nobody's alarm: people say
// what they think of those themselves (bonds.js). A quiet minute lets the drums fall silent again.

export const KULKUL = 5;
export const PECALANG_FINE = 150000;                     // rupiah, game money
export const QUIET = 12;                                 // seconds of calm before the drums start to fall silent
export const FADE = 28;                                  // seconds of calm for each drum to fall silent
/// What the kulkul are beaten for, and how it is said. Anything else is refused.
export const VIOLENCE = {
  fight: 'Brawl',
  attack: 'You’re hitting someone',
};

/// The drums beaten for a level: whole drums only, 0 to 5.
export const drums = level => Math.max(0, Math.min(KULKUL, Math.floor(level + 1e-9)));

export class Watch {
  constructor(story) {
    this.story = story;
    this.level = 0;
    this.calm = 0;                                       // seconds since the last blow
    this.shown = -1;
  }

  /// Somebody was violent: `by` drums more (fractions add up).
  raise(by, why) {
    if (!VIOLENCE[why]) return;
    const before = drums(this.level);
    this.level = Math.min(KULKUL, this.level + by);
    this.calm = 0;
    const now = drums(this.level);
    if (now >= KULKUL) this.stop(why);
    else if (now > before) this.story.toast?.(`${VIOLENCE[why]}: ${now === 1 ? 'one kulkul sounds' : now + ' kulkul sound'}. The pecalang are watching.`, 3600);
    this.ui();
  }

  /// Five drums: the pecalang come running (together.js), if there is somewhere for them to come from.
  stop(why) {
    const st = this.story, come = st.together?.guards?.(() => this.part(why));
    if (!come) this.part(why);
  }

  /// They are there: apart, fined, and no more of it.
  part(why) {
    const st = this.story, paid = st.bazaar?.fine(PECALANG_FINE);
    if (st.drive?.riding) st.drive.leave();
    this.level = 1;
    st.bonds?.touch(null, 'drums');
    if (st.s) st.lives?.stir('drums', st.s.x, st.s.z);
    st.toast?.(`${VIOLENCE[why]}: five kulkul. The pecalang pull you apart${paid ? `, fine of ${paid}` : ', empty pockets'}. Calm down.`, 6500);
    st.ui?.();
    st.save?.();
  }

  step(dt) {
    this.calm += dt;
    if (this.calm > QUIET && this.level > 0) this.level = Math.max(0, this.level - dt / FADE);
    if (drums(this.level) !== this.shown) this.ui();
  }

  reset() { this.level = 0; this.calm = 0; this.ui(); }

  ui() {
    const n = drums(this.level), box = typeof document !== 'undefined' && document.getElementById('story-kulkul');
    if (!box) { this.shown = n; return; }
    box.hidden = n === 0;
    box.setAttribute('aria-label', `Kulkul: ${n} of ${KULKUL}. ${n ? 'The pecalang are keeping an eye on you.' : ''}`);
    box.querySelectorAll('i').forEach((el, i) => {
      const on = i < n;
      if (on && i >= this.shown && this.shown >= 0) { el.classList.remove('struck'); void el.offsetWidth; el.classList.add('struck'); }
      el.classList.toggle('on', on);
    });
    this.shown = n;
  }
}
