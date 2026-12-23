// Island Story: the panel one talks through. What was said, what one may answer, a line to write one's own words, and
// the microphone where the browser has one. It knows nothing of who speaks: story.js and folk.js do.
import { TERMS, Voice } from './voice.js';

const $ = id => document.getElementById(id);

export class TalkBox {
  /// `say(text)`: what the visitor wrote or said; `leave()`: they close the panel.
  constructor(story, { say, leave }) {
    this.story = story; this.say = say; this.leave = leave; this.lines = []; this.who = null;
    this.voice = new Voice({ scope: window, store: story.w.store, inApp: document.body.classList.contains('in-app') });
    const form = $('story-talk-say'), field = $('story-talk-input'), mic = $('story-talk-mic');
    mic.hidden = !this.voice.possible;
    form.onsubmit = event => { event.preventDefault(); this.send(field.value); };
    field.onfocus = () => { story.keys.clear(); this.lift(); };
    field.onblur = () => this.lift();
    form.onkeydown = event => {                            // what is typed is not a shortcut
      event.stopPropagation();
      if (event.code === 'Escape') { event.preventDefault(); field.blur(); if (this.voice.listening) this.hush(); else this.leave(); }
    };
    form.onkeyup = event => event.stopPropagation();
    mic.onclick = () => this.press();
    window.visualViewport?.addEventListener('resize', () => this.lift());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.hush(); });
  }

  /// Shows a line and its answers. `who`: whom one talks with, null for a machine or a message; `end`: they have said goodbye.
  show({ title, bond, text, choices, who = null, end = false }) {
    if (who !== this.who) { this.lines = []; $('story-talk-input').value = ''; this.hush(); }
    this.who = who;
    if (who) this.lines.push({ text }); else this.lines = [];
    $('story-talk-name').textContent = title;
    $('story-talk-bond').textContent = who && bond || '';
    $('story-talk-text').textContent = text;
    const log = $('story-talk-log'), before = this.lines.slice(0, -1).slice(-6);
    log.replaceChildren(...before.map(l => { const p = document.createElement('p'); p.textContent = l.text; if (l.you) p.className = 'you'; return p; }));
    log.hidden = !before.length;
    $('story-talk-choices').replaceChildren(...choices.map(({ label, go }) => { const b = document.createElement('button'); b.textContent = label; b.onclick = go; return b; }));
    $('story-talk-say').hidden = !who || end;
    $('story-talk').classList.toggle('person', !!who);
    if (end && document.activeElement === $('story-talk-input')) $('story-talk-input').blur();
    $('story-talk').hidden = false;
    log.scrollTop = log.scrollHeight;
  }

  hide() { this.hush(); this.who = null; this.lines = []; $('story-talk').hidden = true; if ($('story-talk').contains(document.activeElement)) document.activeElement.blur(); this.lift(); }

  /// Remembers what the visitor answered, for the lines above.
  heard(text) { if (this.who) this.lines.push({ you: true, text }); }

  write() { if (!$('story-talk-say').hidden) $('story-talk-input').focus(); }

  send(text) {
    const said = text.trim();
    this.hush();
    $('story-talk-input').value = '';
    if (said && this.who) this.say(said);
  }

  // ------------------------------------------------------------------------------ the microphone

  async press() {
    if (this.voice.listening) { this.hush(); return; }
    const way = await this.voice.way(), who = this.who;
    if (!who || !way) return;
    if (this.voice.agreed(way)) this.listen(way); else this.ask(way);
  }

  ask(way) {
    const t = TERMS[way], yes = way === 'pack'
      ? async () => { this.tell('Je prépare le français sur cet appareil…'); const ok = await this.voice.prepare(); if (!this.who) return; if (ok) { this.voice.agree('local'); this.tell('C’est prêt. Appuie sur le micro et parle.'); } else this.ask('service'); }
      : () => { this.voice.agree(way); this.listen(way); };
    this.tell(t.text, [[t.yes, yes], ['Plutôt écrire', () => { this.tell(''); this.write(); }]]);
  }

  listen(way) {
    const field = $('story-talk-input'), was = this.story.sound?.muted;
    const on = {
      part: text => { field.value = text; },
      done: text => this.send(text),
      fail: words => { field.value = ''; this.tell(words); },
      end: () => { $('story-talk-mic').setAttribute('aria-pressed', 'false'); if (!was) this.story.sound?.mute(false); if (this.hearing) { this.hearing = false; this.tell(''); } },
    };
    this.story.sound?.mute(true);                          // the surf would talk too
    this.tell('Je t’écoute…', [['Ne plus utiliser le micro', () => { this.voice.withdraw(); this.tell('C’est noté : le micro ne s’ouvrira plus sans ton accord.'); }]]);
    this.hearing = true;
    $('story-talk-mic').setAttribute('aria-pressed', 'true');
    if (!this.voice.listen(way, on)) { this.hearing = false; on.end(); }
  }

  hush() { this.voice.stop(); this.tell(''); }

  /// A line under the field: what the microphone is about, with buttons if there is something to decide.
  tell(text, buttons = []) {
    const ear = $('story-talk-ear');
    if (text) this.hearing = false;
    ear.hidden = !text;
    ear.replaceChildren(text, ...buttons.map(([label, go]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = go; return b; }));
  }

  /// Keeps the panel above a phone's keyboard, which covers the page instead of shortening it.
  lift() {
    const v = window.visualViewport, up = v && document.activeElement === $('story-talk-input') ? Math.max(0, window.innerHeight - v.height - v.offsetTop) : 0;
    $('story-talk').classList.toggle('typing', document.activeElement === $('story-talk-input') && matchMedia('(pointer: coarse)').matches);
    $('story-talk').style.setProperty('--keys', up + 'px');
  }
}
