// Island Story: everything the game tells one, kept on the phone. A line shows for the time it takes to read it, then it is
// there: what goes on now first, and what was said before under it.

const KEPT = 40;
/// How long a line stays on the screen, in milliseconds: read once, and gone. `ms`: what whoever says it asked for.
export const lasts = (text, ms = 4200) => Math.min(ms, Math.max(1500, Math.min(3200, 900 + text.length * 38)));

export class Notices {
  constructor(story) { this.story = story; this.list = []; this.fresh = 0; this.changed = null; }

  /// Something was said. The same thing twice running is one line.
  add(text) {
    const at = this.story.now || 0, top = this.list[0]; if (!text) return;
    if (top?.text === text) top.at = at; else { this.list.unshift({ text, at }); this.list.length = Math.min(this.list.length, KEPT); this.fresh++; }
    this.changed?.();
  }

  /// What is so at this moment: [{ id, level (0 to 2), text, go: an application, or an act of the wheel }].
  get live() {
    const st = this.story, out = [], line = id => { const e = typeof document === 'undefined' ? null : document.getElementById(id); return e && !e.hidden ? e.textContent.trim() : ''; };
    for (const n of st.body?.wants || []) out.push({ id: n.id, level: n.level, text: n.text, go: n.id === 'water' || n.id === 'sun' || n.id === 'low' ? 'drink' : n.id === 'food' ? 'eat' : null });
    const trip = line('story-trip'), drunk = line('story-tipsy'); if (trip) { const e = document.getElementById('story-trip'); out.push({ id: 'trip', level: 0, text: [...e.children].map(c => c.textContent).filter(Boolean).join(' · '), app: 'trip' }); } if (drunk) out.push({ id: 'drunk', level: 1, text: drunk, go: 'drink' });
    return out.sort((a, b) => b.level - a.level);
  }
  /// The worst of it: what colour the phone's button takes.
  get level() { return Math.max(0, ...this.live.map(n => n.level)); }
  read() { this.fresh = 0; }
  clear() { this.list = []; this.fresh = 0; this.changed?.(); }
}
