// Island Story: the panel where one picks who to play and what they wear. The game stays behind it; the camera turns
// to face the one played, so every choice is seen on them at once. Kept between visits and towns.
import { HEROES, STYLES, HERO_SKINS, CAST_KEY, chosen } from './cast.js';

const $ = id => document.getElementById(id);

/// A small portrait for a hero card: a face in their skin, their hair, nothing else.
function face(h) {
  const skin = HERO_SKINS[h.skin], hair = h.hairColor, woman = h.body === 'woman';
  const back = h.hair === 'long' ? `<path d="M9 17c0-9 5-12 11-12s11 3 11 12v13h-4V18H13v12H9z" fill="${hair}"/>` : '';
  const bun = h.hair === 'bun' ? `<circle cx="20" cy="6.5" r="4.2" fill="${hair}"/>` : '';
  return `<svg viewBox="0 0 40 40" aria-hidden="true">${back}${bun}
    <path d="M8 40c1-7 6-10 12-10s11 3 12 10z" fill="${skin}" opacity="0.9"/>
    <rect x="16.5" y="24" width="7" height="7" rx="2" fill="${skin}"/>
    <ellipse cx="20" cy="18" rx="${woman ? 7.3 : 7.8}" ry="${woman ? 9 : 9.4}" fill="${skin}"/>
    <path d="M12.3 16.5c0-6 3.6-8.6 7.7-8.6s7.7 2.6 7.7 8.6c-1.6-2.6-4-4-7.7-4s-6.1 1.4-7.7 4z" fill="${hair}"/>
    <circle cx="17" cy="18.6" r="0.95" fill="#2a1a12"/><circle cx="23" cy="18.6" r="0.95" fill="#2a1a12"/>
    <path d="M17.6 23.2c1.5 1 3.3 1 4.8 0" stroke="#6b3a2c" stroke-width="0.9" fill="none" stroke-linecap="round"/></svg>`;
}

export class Wardrobe {
  constructor(story) {
    this.story = story;
    this.open = false;
    this.choice = chosen(story.w.store.get(CAST_KEY));
  }

  bind() {
    const button = $('story-who');
    if (!button) return;
    button.addEventListener('click', () => this.show(!this.open));
    $('cast-close').addEventListener('click', () => this.show(false));
    $('cast-done').addEventListener('click', () => this.show(false));
    $('cast-heroes').replaceChildren(...HEROES.map(h => {
      const b = document.createElement('button');
      b.className = 'cast-hero'; b.dataset.who = h.id; b.setAttribute('role', 'radio');
      b.innerHTML = `${face(h)}<b>${h.name}</b><small>${h.from}</small>`;
      b.addEventListener('click', () => this.pick({ who: h.id, style: h.id === this.choice.who ? this.choice.style : h.style }));
      return b;
    }));
    for (const group of ['local', 'visitor']) {
      $('cast-' + group).replaceChildren(...STYLES.filter(s => s.group === group).map(s => {
        const b = document.createElement('button');
        b.className = 'cast-style'; b.dataset.style = s.id; b.setAttribute('role', 'radio');
        const top = s.tone.topKind === 'bare' ? '#c98e66' : s.tone.top;
        b.innerHTML = `<i style="background:linear-gradient(180deg, ${top} 0 52%, ${s.tone.bottom} 52% 100%)"></i><b>${s.name}</b>`;
        b.title = s.note;
        b.addEventListener('click', () => this.pick({ who: this.choice.who, style: s.id }));
        return b;
      }));
    }
    this.mark();
  }

  /// Wears it at once, and remembers it.
  pick(c) {
    this.choice = chosen(c);
    this.story.w.store.set(CAST_KEY, JSON.stringify(this.choice));
    this.story.setCast(this.choice);
    this.mark();
  }

  mark() {
    for (const b of document.querySelectorAll('.cast-hero')) b.setAttribute('aria-checked', String(b.dataset.who === this.choice.who));
    for (const b of document.querySelectorAll('.cast-style')) b.setAttribute('aria-checked', String(b.dataset.style === this.choice.style));
    const h = HEROES.find(x => x.id === this.choice.who), s = STYLES.find(x => x.id === this.choice.style);
    const name = $('cast-now');
    if (name) name.textContent = `${h.name} · ${s.name}`;
    const note = $('cast-note');
    if (note) note.textContent = s.note;
  }

  show(on) {
    const el = $('story-cast'), st = this.story;
    if (!el || on === this.open) return;
    if (on && (st.drive?.riding || st.play?.now)) { st.toast('Descends ou termine d’abord ce que tu fais.', 2200); return; }
    this.open = on;
    el.hidden = !on;
    $('story-who')?.setAttribute('aria-expanded', String(on));
    st.keys.clear();
    if (on) { if (st.talking) st.close(); st.atlas?.show(false); this.mark(); requestAnimationFrame(() => el.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true })); }
    else $('story-who')?.focus({ preventScroll: true });
    st.w.redraw();
  }

  /// The camera while the panel is open: before the one played, a little low, with room left for the panel.
  pose() {
    const st = this.story, { x, z } = st.s, h = st.heading, g = st.w.ground(x, z), narrow = (st.w.canvas?.clientWidth || 1000) < 700;
    const fx = Math.sin(h), fz = -Math.cos(h), sx = Math.cos(h), sz = Math.sin(h), d = narrow ? 3.9 : 3.3, aside = narrow ? 0 : -0.55;    // to the camera's right: the one played stands left of the panel
    const at = [x + sx * aside, g + (narrow ? 0.35 : 0.95), z + sz * aside];
    return { eye: [x + fx * d + sx * aside, g + 1.35, z + fz * d + sz * aside], target: at };
  }
}
