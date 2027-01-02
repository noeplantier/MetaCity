// Island Story: the panel where one picks who to play and what they wear. The game stays behind it; the camera turns
// to face the one played, so every choice is seen on them at once. Each of the four is the best at something (talents.js),
// and the panel says at what before one plays them. Each has their own clothes, the temple's
// sarong is lent, the rest is bought at the kiosk (stores.js) and kept. Kept between visits and towns.
import { HEROES, STYLES, CAST_KEY, CLOSET_KEY, OUTFIT_PRICE, PIECES, chosen, closet, mayWear, outfit } from './cast.js';
import { rp } from './economy.js';
import { TRAITS, giftsOf } from './talents.js';
import { renamed } from './vitals.js';

const $ = id => document.getElementById(id);

/// Their portrait, taken in the game (tools/island_portraits.mjs).
const face = h => `<img src="assets/portraits/${h.id}.webp" alt="" width="64" height="64" loading="lazy" draggable="false">`;

export class Wardrobe {
  constructor(story) {
    this.story = story;
    this.open = false;
    this.choice = chosen(story.w.store.get(CAST_KEY));
    const kept = story.w.store.get(CLOSET_KEY);
    this.owned = closet(kept, this.choice);                   // what one wore before there were shops stays one's own
    if (!kept) this.keep();
  }

  /// The name of the portrait that looks like the one played as they are now dressed: with what they came with on their head, or with nothing.
  get portrait() { const c = this.choice, h = HEROES.find(h => h.id === renamed(c.who)) || HEROES[0]; return h.id + (outfit(c).gear === outfit({ who: h.id, style: h.style }).gear ? '' : '-bare'); }
  keep() { this.story.w.store.set(CLOSET_KEY, JSON.stringify([...this.owned])); }
  own(id) { this.owned.add(id); this.keep(); if ($('cast-pieces')) this.pieces(); }
  /// The choice as it would be with `id` on: a whole outfit takes the place of the pieces, a piece goes over the outfit.
  with(id) { const p = PIECES.find(x => x.id === id); return p ? { ...this.choice, [p.slot]: id } : { who: this.choice.who, style: id }; }
  wear(id) { if (mayWear(this.owned, this.choice.who, id)) this.pick(this.with(id)); }
  takeOff(slot) { const c = { ...this.choice }; delete c[slot]; this.pick(c); }

  bind() {
    const button = $('story-who');
    if (!button) return;
    button.addEventListener('click', () => this.show(!this.open));
    $('cast-close').addEventListener('click', () => this.show(false));
    $('cast-done').addEventListener('click', () => this.show(false));
    $('cast-heroes').replaceChildren(...HEROES.map(h => {
      const b = document.createElement('button');
      b.className = 'cast-hero'; b.dataset.who = h.id; b.setAttribute('role', 'radio');
      b.style.setProperty('--tint', giftsOf(h.id).tint);
      b.innerHTML = `${face(h)}<b>${h.name}</b><small>${giftsOf(h.id).title}</small>`; b.title = h.from;
      b.addEventListener('click', () => h.id !== this.choice.who && this.pick({ who: h.id, style: h.style }));
      return b;
    }));
    for (const group of ['local', 'visitor']) {
      $('cast-' + group).replaceChildren(...STYLES.filter(s => s.group === group).map(s => {
        const b = document.createElement('button');
        b.className = 'cast-style'; b.dataset.style = s.id; b.setAttribute('role', 'radio');
        const top = s.tone.topKind === 'bare' ? '#c98e66' : s.tone.top;
        b.innerHTML = `<i style="background:linear-gradient(180deg, ${top} 0 52%, ${s.tone.bottom} 52% 100%)"></i><b>${s.name}<small></small></b>`;
        b.title = s.note;
        b.addEventListener('click', () => {
          if (mayWear(this.owned, this.choice.who, s.id)) { this.wear(s.id); return; }
          const where = this.story.town.sayings.clothes || 'at a clothes kiosk';
          $('cast-note').textContent = `${s.name}: ${rp(OUTFIT_PRICE[s.id])} ${where}. Try it on there before you buy.`;
          this.story.toast(`To buy ${where}`, 2600);
        });
        return b;
      }));
    }
    this.pieces();
    this.mark();
  }

  /// The single pieces one has bought: put on or taken off with a touch.
  pieces() {
    const box = $('cast-pieces'), list = PIECES.filter(p => this.owned.has(p.id));
    box.hidden = $('cast-pieces-title').hidden = !list.length;
    box.replaceChildren(...list.map(p => {
      const b = document.createElement('button');
      b.className = 'cast-style'; b.dataset.piece = p.id; b.title = p.note;
      b.innerHTML = `<i style="background:${p.wear.top || p.wear.bottom || p.wear.accent}"></i><b>${p.name}</b>`;
      b.addEventListener('click', () => (this.choice[p.slot] === p.id ? this.takeOff(p.slot) : this.wear(p.id)));
      return b;
    }));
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
    for (const b of document.querySelectorAll('.cast-style[data-style]')) {
      const id = b.dataset.style, mine = mayWear(this.owned, this.choice.who, id);
      b.setAttribute('aria-checked', String(id === this.choice.style));
      b.classList.toggle('shut', !mine);
      b.querySelector('small').textContent = mine ? '' : rp(OUTFIT_PRICE[id]);
    }
    for (const b of document.querySelectorAll('.cast-style[data-piece]')) b.setAttribute('aria-pressed', String(Object.values(this.choice).includes(b.dataset.piece)));
    const h = HEROES.find(x => x.id === renamed(this.choice.who)) || HEROES[0], s = STYLES.find(x => x.id === this.choice.style);
    const name = $('cast-now');
    if (name) name.textContent = `${h.name} · ${h.from}`;
    this.talent(h);
    const note = $('cast-note');
    if (note) note.textContent = `${s.name}. ${s.note}`;
  }

  /// What the one picked is best at: what they can do all day, out of five in each thing, and the move that is theirs alone.
  talent(h) {
    const el = $('cast-talent'), t = giftsOf(h.id), q = s => el.querySelector(s); if (!el) return;
    $('story-cast').style.setProperty('--tint', t.tint);
    q('path').setAttribute('d', t.icon); q('h4').textContent = t.title; q('header p').textContent = t.line;
    q('dl').innerHTML = TRAITS.map((name, i) => `<div><dt>${name}</dt><dd aria-label="${t.traits[i]} out of 5">${Array.from({ length: 5 }, (_, k) => `<i${k < t.traits[i] ? ' class="on"' : ''}></i>`).join('')}</dd></div>`).join('');
    q('ul').innerHTML = t.gifts.map(g => `<li>${g}</li>`).join('');
    q('.move b').textContent = t.ride ? `${t.move.name} · ${t.ride.name}` : t.move.name;
    q('.move span').textContent = t.ride ? `${t.move.hint} ${t.ride.hint}` : t.move.hint;
  }

  show(on) {
    const el = $('story-cast'), st = this.story;
    if (!el || on === this.open) return;
    if (on && (st.drive?.riding || st.play?.now || st.city?.held)) { st.toast('Get off or finish what you’re doing first.', 2200); return; }
    this.open = on;
    el.hidden = !on;
    $('story-who')?.setAttribute('aria-expanded', String(on));
    st.keys.clear();
    if (on) { if (st.talking) st.close(); st.atlas?.show(false); st.city?.drawer.hide(); this.pieces(); this.mark(); requestAnimationFrame(() => el.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true })); }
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
