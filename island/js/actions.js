// Island Story: what one can do here, in one small window that opens over its button and folds back into it: each thing with
// its whole name, what it is for told at the head. A tap picks; so does sliding from the button to a word and letting go, a
// digit, or the stick of a pad. What cannot be done now stays in its place and says why when it is asked for.
import { GOODS, rp } from './economy.js';

const $ = id => (typeof document === 'undefined' ? null : document.getElementById(id));

/// Lines of 24 by 24.
const ICONS = {
  wave: 'M8 12V6.500a1.500 1.500 0 0 1 3 0V11M11 10V4.500a1.500 1.500 0 0 1 3 0V11M14 10.500V6a1.500 1.500 0 0 1 3 0v8c0 4-2.500 6.500-6 6.500-3 0-4.500-1.500-6-4l-1.500-3a1.400 1.400 0 0 1 2.400-1.400L8 14.500',
  shake: 'M3 9l4-3 5 2 5-2 4 3M3 9v7l3 1M21 9v7l-3 1M12 8l-3 3.500a1.500 1.500 0 0 0 2.300 1.800L13 11.500l5 5.500M6 17l3 2.500M9 15.500l4 4M12.500 14.500l3.500 4',
  eat: 'M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2.500 1.500-3 5-3 9h3m0-9v18', drink: 'M6 5h12l-1.700 14.500a1.500 1.500 0 0 1-1.500 1.500H9.200a1.500 1.500 0 0 1-1.500-1.500zM6.700 11h10.600M14 5l2-3',
  pay: 'M3 7h18v10H3zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5M6 10v4M18 10v4', dance: 'M14 6a1.800 1.800 0 1 0 0-3.600A1.800 1.800 0 0 0 14 6M13 8.500 10.500 14l3.500 3v5M10.500 14 8 18l-3.500.500M12.500 9.500 8 8.500 5.500 5M13.500 9.500l3.500 2 3-2.500',
  flirt: 'M12 20s-7.500-4.600-7.500-10A4.200 4.200 0 0 1 12 7.500 4.200 4.200 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z', sing: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6',
  fight: 'M6 11V8.500A1.500 1.500 0 0 1 9 8.500V8a1.500 1.500 0 0 1 3 0 1.500 1.500 0 0 1 3 0v.500a1.500 1.500 0 0 1 3 0V14c0 3.500-2 5.500-5 5.500h-2c-3 0-5-2-5-5zM6 12h6.500a1.500 1.500 0 0 1 0 3H10', shove: 'M3 12h11M10 8l4 4-4 4M18 5v14', sorry: 'M12 21V11M8.500 21V10L12 3l3.500 7v11M8.500 14 5 16v5M15.500 14l3.500 2v5',
};
/// What each belongs to, as its colour tells: what one takes in, what one pays, the body in movement, the heart.
const TONES = { eat: 'food', drink: 'water', pay: 'money', dance: 'move', sing: 'move', club: 'move', joged: 'move', groove: 'move', flirt: 'heart', court: 'heart', invite: 'heart' };
const PICTURE = { invite: 'dance', court: 'flirt', strike: 'fight', groove: 'dance', club: 'dance', joged: 'dance' };

/// The drawing of one of them.
export const picture = id => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[PICTURE[id] || id] || ICONS.wave}"/></svg>`;

/// The first thing in the bag that is eaten, or drunk; what holds no alcohol first.
export const held = (eco, kind) => Object.keys(GOODS).filter(id => (GOODS[id].kind === kind || kind === 'drink' && GOODS[id].alcohol) && eco.hold(id)).sort((a, b) => !!GOODS[a].alcohol - !!GOODS[b].alcohol)[0] || null;

/// Eat, drink and pay, for whoever stands or sits here: [{ id, label, note, go }]; without `go`, `note` says why not.
export function needs(st) {
  const eco = st.bazaar.eco, table = st.city?.table, sat = table?.now, verb = sat && !sat.act ? table.verb() : null, out = [];
  for (const [id, label, kind] of [['eat', 'Eat', 'food'], ['drink', 'Drink', 'drink']]) {
    const served = sat?.plates.some(p => p.state === 'table' && p.left > 0 && (GOODS[p.id].kind === 'drink') === (kind === 'drink')), bag = held(eco, kind);
    if (sat?.spot?.rest) out.push({ id, label, note: 'Not lying down: get up first.' });
    else if (sat) out.push(served ? { id, label, go: () => table.press(label) } : { id, label, note: sat.act ? 'One mouthful at a time.' : 'Nothing in front of you yet: order from the menu.', ...(!sat.act && { go: () => st.city.drawer.show(table.menu()) }) });
    else out.push(bag ? { id, label, note: GOODS[bag].name, go: () => st.bazaar.taste(bag) } : { id, label, note: kind === 'food' ? 'Nothing to eat in your bag. A warung is never far.' : 'Nothing to drink in your bag. Any stall has water.' });
  }
  const n = st.near?.role ? st.near : null, shop = n && st.bazaar.shops?.[n.id], thanks = n && st.town.thanks[n.id], ask = d => () => { st.render(n, d); };
  out.push(sat && table.total() ? { id: 'pay', label: 'Pay', note: rp(table.total()), go: () => table.settle() }
    : shop ? { id: 'pay', label: 'Pay', note: `Buy from ${n.name}`, go: ask(st.bazaar.shop(n)) }
    : thanks === 'temple' ? { id: 'pay', label: 'Pay', note: 'Give for the temple', go: ask(st.bazaar.give(n)) }
    : n && thanks !== 'none' ? { id: 'pay', label: 'Pay', note: `A tip for ${n.name}`, go: ask(st.bazaar.tips(n)) }
    : { id: 'pay', label: 'Pay', note: sat ? 'You have not ordered anything.' : 'Nobody here to pay.' });
  return out.map(o => (verb === null && sat?.act && o.id !== 'pay' ? { id: o.id, label: o.label, note: o.note } : o));
}

/// The wheel out of everything one may do (`list`: together.js, menu; `wants`: needs): what is close by first, then what one
/// does with people; the dances behind one word, or there would be more words than a thumb can tell apart.
export function ring(list, wants) {
  const by = id => list.find(o => o.id === id), sway = list.filter(o => o.sway), out = [by('sorry') || by('wave'), ...wants].filter(Boolean);
  for (const o of list) if (!o.sway && o.id !== 'sorry' && o !== out[0] && !(o.id === 'wave' && list.some(k => k.id === 'shake'))) out.push(o); else if (o === sway[0]) out.push(sway.length > 1 ? { id: 'dance', label: 'Dance', sub: sway } : o);
  return out;
}

/// Which of the boxes ({ x, y, w, h }, from the middle of the button) a finger at (x, y) is on: none while it is still on the button.
export function meant(spots, x, y) { return Math.hypot(x, y) < 30 ? -1 : spots.findIndex(p => Math.abs(p.x - x) <= p.w / 2 + 4 && Math.abs(p.y - y) <= p.h / 2 + 4); }

/// Which one a push of the stick goes to, from `at`, in rows of `cols`: it stops at the edges. Nothing chosen yet: the last, next to the thumb.
export function stepped(count, cols, at, x, y) {
  if (!count) return -1; if (at < 0) return count - 1; if (Math.abs(x) >= Math.abs(y)) { const to = at + Math.sign(x); return to < 0 || to >= count || Math.floor(to / cols) !== Math.floor(at / cols) ? at : to; }
  const to = at + Math.sign(y) * cols; return to < 0 ? at : to >= count ? (Math.floor(at / cols) < Math.floor((count - 1) / cols) ? count - 1 : at) : to;
}

export class Wheel {
  /// `pick(i)`: that one was chosen; `open(on)`: shown or put away; `off()`: the button is somebody else's just now.
  constructor(story, { pick, open, off }) { Object.assign(this, { story, pick, open, off, spots: [], at: -1 }); this.bind(); }

  /// Down on the button, along to a word, and up: chosen in one move. A tap leaves the wheel open.
  bind() {
    const more = $('story-more'), box = $('story-moves'); if (!more) return; let from = null, still = 0;
    more.addEventListener('pointerdown', e => { if (this.off()) return; from = [e.clientX, e.clientY, false]; try { more.setPointerCapture(e.pointerId); } catch { /* a press made by a script */ } if (box.hidden) { this.open(true); still = performance.now() + 1e6; } });
    more.addEventListener('pointermove', e => { if (!from || box.hidden) return; from[2] ||= Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 14; if (!from[2]) return; const r = more.getBoundingClientRect(); this.aim(meant(this.spots, e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2)); });
    for (const type of ['pointerup', 'pointercancel']) more.addEventListener(type, () => { const slid = from?.[2], at = this.at; if (!from) return; from = null; if (slid || still) still = performance.now() + 350; if (slid) { if (type === 'pointerup' && at >= 0) this.pick(at); else this.open(false); } });
    more.addEventListener('click', () => { if (this.off() || performance.now() < still) { still = 0; return; } still = 0; this.open(box.hidden); });
  }

  /// The one under the finger, or the stick: lit, felt, and told in words.
  aim(i) {
    if (i === this.at) return; this.at = i; const box = $('story-moves'); if (!box) return;
    [...box.querySelectorAll('button')].forEach((b, k) => b.classList.toggle('aimed', k === i)); if (i >= 0) this.story.hand?.({ on: 'touch', hard: 0.5 });
    this.say(i);
  }
  words(o) { return o.note ? (o.go ? `${o.label} · ${o.note}` : o.note) : o.label; }

  /// What stands at the head of the window: its name, or the whole of what is pointed at.
  say(i = -1) { const p = $('story-say'), o = this.list?.[i]; if (p) p.textContent = o ? this.words(o) : this.title || 'Actions'; }

  draw(list, title = 'Actions') {
    this.at = -1; this.list = list; this.title = title; const box = $('story-moves'), more = $('story-more').getBoundingClientRect();
    box.replaceChildren(...list.map((o, i) => {
      const b = document.createElement('button'), dead = !o.go && !o.sub; b.dataset.move = o.id; b.setAttribute('role', 'menuitem'); b.setAttribute('aria-label', this.words(o));
      if (o.hard) b.dataset.hard = ''; if (TONES[o.id]) b.dataset.tone = TONES[o.id]; if (dead) b.setAttribute('aria-disabled', 'true');
      b.innerHTML = `${picture(o.id)}<span></span>${i < 10 ? `<kbd>${(i + 1) % 10}</kbd>` : ''}`; b.querySelector('span').textContent = o.label + (o.sub ? '…' : '');
      b.onclick = () => this.pick(i); b.onpointerenter = b.onfocus = () => this.say(i); return b;
    }));
    const boxes = [...box.children].map(b => b.getBoundingClientRect()); this.cols = boxes.filter(r => Math.abs(r.top - boxes[0].top) < 4).length || 1;
    this.spots = boxes.map(r => ({ x: r.left + r.width / 2 - more.left - more.width / 2, y: r.top + r.height / 2 - more.top - more.height / 2, w: r.width, h: r.height })); this.say();
  }
}
