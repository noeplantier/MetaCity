// Island Story: the one panel the shops, the wallet and the phone share: a head, tabs, a list, a foot. It lies to the
// right on a wide screen and rises from below on a phone; the game goes on behind it. What it shows is a page:
//   { id, title(), sub(), tabs?: [[id, label], ...], tab, body(), foot?(), on(act, value), closed?(), eyes?: true }
// body and foot give markup whose buttons carry data-do (and data-v); `eyes`: the camera faces the one played. A page may bring
// a `shell` instead, which draws itself: rise(), draw(), fall(), reveal() (the phone, handset.js).

const $ = id => document.getElementById(id);
export const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/// A button: what it says, what it does, on what.
export const button = (label, act, value = '', { kind = '', off = false } = {}) => `<button data-do="${act}" data-v="${esc(value)}" class="${kind}"${off ? ' disabled' : ''}>${label}</button>`;

export class Drawer {
  constructor(story) { this.story = story; this.page = null; }

  get open() { return !!this.page; }
  get el() { return $('story-town'); }

  bind() {
    const el = this.el;
    if (!el) return;
    $('town-close').addEventListener('click', () => this.hide());
    el.addEventListener('click', event => {
      const b = event.target.closest('button[data-do]');
      if (!b || !this.page || b.disabled) return;
      if (b.dataset.do === 'tab') { this.page.tab = b.dataset.v; this.draw(); $('town-scroll').scrollTop = 0; } else this.page.on(b.dataset.do, b.dataset.v);
    });
  }

  show(page) {
    const st = this.story, el = this.el;
    if (!el) return;
    if (this.page && this.page !== page) this.page.closed?.();
    if (st.bazaar.open) st.bazaar.show(false);
    if (st.atlas.open) st.atlas.show(false);
    if (st.wardrobe.open) st.wardrobe.show(false);
    const was = this.page?.shell; if (was && was !== page.shell) was.fall();
    this.page = page;                                        // before the talk closes: what follows belongs to the page
    if (st.talking) st.close();
    st.keys.clear();
    if (page.shell) { el.hidden = true; page.shell.rise(); st.w.redraw(); return; }                 // it has a shape of its own: the phone
    el.hidden = false; el.dataset.page = page.id;
    this.draw();
    $('town-scroll').scrollTop = 0;
    requestAnimationFrame(() => $('town-close').focus({ preventScroll: true }));
    st.w.redraw();
  }

  hide() {
    const page = this.page;
    if (!page) return;
    this.page = null;
    if (page.shell) page.shell.fall(); else this.el.hidden = true;
    page.closed?.();
    this.story.near = null;
    this.story.prompt();
    this.story.w.redraw();
  }

  /// Brings the line that is chosen into view: whatever is offered at the foot is about it.
  reveal() {
    if (this.page?.shell) { this.page.shell.reveal(); return; }
    const box = $('town-scroll'), on = box.querySelector('.on')?.getBoundingClientRect(), { top } = box.getBoundingClientRect();
    if (on) box.scrollTop += on.top - top - (box.clientHeight - on.height) / 2;
  }

  /// Written again after anything has changed; whoever uses a keyboard keeps their place.
  draw() {
    const p = this.page;
    if (!p) return;
    if (p.shell) { p.shell.draw(); return; }
    const at = document.activeElement?.closest?.('#story-town button[data-do]'), kept = at && [at.dataset.do, at.dataset.v];
    $('town-title').textContent = p.title(); $('town-sub').textContent = p.sub?.() || '';
    const tabs = $('town-tabs'), list = p.tabs || [];
    tabs.hidden = !list.length;
    tabs.innerHTML = list.map(([id, label]) => `<button role="tab" data-do="tab" data-v="${id}" aria-selected="${id === p.tab}">${esc(label)}</button>`).join('');
    $('town-scroll').innerHTML = p.body();
    const foot = p.foot?.() || '';
    $('town-foot').innerHTML = foot; $('town-foot').hidden = !foot;
    if (kept) [...this.el.querySelectorAll('button[data-do]')].find(b => b.dataset.do === kept[0] && b.dataset.v === kept[1])?.focus({ preventScroll: true });
  }
}
