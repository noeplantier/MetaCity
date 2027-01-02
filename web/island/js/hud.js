// Island Story: the interface over the 3D view, as one thing. Top left, the crown of MetaCity opens the menu, and beside it
// is what one is doing, on one line, told in full when it changes. Under it, the health, and only what asks for care. Top
// right, the map with the bag and the phone. Everything else is in the menu. What each part says comes from its own module
// (wellbeing.js, economy.js, kulkul.js, city.js); this one says when it shows. The styles are together in app.css.
const $ = id => document.getElementById(id);
const FULL = 6500, MONEY = 3600;                             // milliseconds: the step in full; what is in the pocket, once it has changed
export const metresAway = d => (d < 995 ? `${Math.round(d / (d < 100 ? 1 : 10)) * (d < 100 ? 1 : 10)} m` : `${(d / 1000).toFixed(1)} km`);

export class Hud {
  constructor(story) {
    this.story = story;
    this.open = false;                                       // the menu
    this.told = null;
    this.held = null;                                        // what was in the pocket
    this.at = -1e9;
  }

  bind() {
    const st = this.story, panel = $('story-panel'), go = { map: () => st.atlas.show(true), bag: () => st.bazaar.show(true), phone: () => st.city.phone(), body: () => st.body.toggle(), studio: () => st.studio.open() };
    $('story-menu').onclick = () => this.show(!this.open);
    $('story-panel-close').onclick = () => this.show(false);
    $('story-told').onclick = () => { this.unfold(!$('story-told').classList.contains('full')); };
    // in the menu, what opens something else gives way to it; the light and the view are seen changing behind it
    panel.addEventListener('click', event => {
      const b = event.target.closest('button');
      if (b?.dataset.open) { this.show(false); go[b.dataset.open](); } else if (['story-who', 'story-full', 'story-eye'].includes(b?.id)) this.show(false);
    });
    window.addEventListener('pointerdown', event => { if (this.open && !panel.contains(event.target) && !event.target.closest?.('#story-menu')) this.show(false); });
  }

  show(on) {
    if (on === this.open) return;
    const st = this.story;
    this.open = on;
    if (on) { if (st.talking) st.close(); if (st.bazaar.open) st.bazaar.show(false); st.keys.clear(); }
    $('story-panel').hidden = !on;
    $('story-menu').setAttribute('aria-expanded', String(on));
    if (on) $('story-panel-close').focus({ preventScroll: true }); else if ($('story-panel').contains(document.activeElement)) $('story-menu').focus({ preventScroll: true });
    st.hudAt = -1e9;
    st.w.redraw();
  }

  /// The errand and its step. A new one is shown in full a moment, then on one line.
  tell(title, step) {
    $('story-quest').textContent = title;
    $('story-step').textContent = step;
    if (step !== this.told) { this.told = step; this.unfold(true, FULL); }
  }

  unfold(on, ms = 0) {
    const el = $('story-told');
    clearTimeout(this.fold);
    el.classList.toggle('full', on);
    el.setAttribute('aria-expanded', String(on));
    this.story.hudAt = -1e9;
    if (on && ms) this.fold = setTimeout(() => this.unfold(false), ms);
  }

  /// The pocket: its sum shows beside the bag when it has just changed.
  purse(sum) {
    const was = this.held, bag = $('story-bag');
    this.held = sum;
    if (was === null || was === sum) return;
    bag.classList.remove('more', 'less'); void bag.offsetWidth;
    bag.classList.add('told', sum > was ? 'more' : 'less');
    clearTimeout(this.pocket);
    this.pocket = setTimeout(() => bag.classList.remove('told', 'more', 'less'), MONEY);
  }

  /// How far the next step is, a few times a second.
  step(now) {
    if (now - this.at < 400) return;
    this.at = now;
    const { s } = this.story, aim = this.story.target(), d = aim ? Math.hypot(aim.x - s.x, aim.z - s.z) : 0, text = d > 6 ? metresAway(d) : '', el = $('story-far');
    if (el.textContent !== text) el.textContent = text;
  }
}
