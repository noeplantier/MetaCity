// Island Story: a gamepad, for whoever plays on a computer. The left stick walks and steers, the right one looks round, and
// the buttons are the game's own keys, so that whatever a key does the pad does: A the main button, B back, Y held for the
// wheel of actions and let go on a word, X stop, the shoulders the bag and the phone, the cross to the right one’s own move, the triggers run and go, Start the map.
const DEAD = 0.18, LOOK = 2.6, REPEAT = 0.28;                 // how far a stick rests from its middle; radians a second; seconds between two steps through a list
const KEYS = { 0: 'KeyE', 1: 'Escape', 2: 'KeyX', 4: 'KeyI', 5: 'KeyG', 8: 'KeyM', 9: 'KeyC', 10: 'KeyV', 11: 'KeyH', 15: 'KeyR' };     // the standard layout of a pad

/// A stick without its rest: 0 in the middle, 1 at the edge, along the way it is pushed.
export function pushed(x = 0, y = 0) { const l = Math.hypot(x, y); if (l < DEAD) return [0, 0]; const k = Math.min(1, (l - DEAD) / (0.96 - DEAD)) / l; return [x * k, y * k]; }

export class Pad {
  /// `world`: { getGamepads }; `press(code, down)`: a key of the game.
  constructor(story, world = globalThis.navigator || {}, press = (code, down) => globalThis.window?.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }))) {
    Object.assign(this, { story, world, press, down: new Set(), mine: false, on: false, wait: 0 });
  }

  get pad() { let pads = []; try { pads = this.world.getGamepads?.() || []; } catch { /* not allowed in this frame */ } for (const p of pads) if (p?.connected && p.mapping === 'standard') return p; return null; }

  /// Once a frame. True while one of its sticks or buttons is held.
  step(dt) {
    const p = this.pad, st = this.story; if (!p) { if (this.mine) this.let(); return false; }
    const held = i => !!p.buttons[i]?.pressed || (p.buttons[i]?.value || 0) > 0.5, [lx, ly] = pushed(p.axes[0], p.axes[1]), [rx, ry] = pushed(p.axes[2], p.axes[3]); let used = false;
    // a list on the screen: the cross goes through it, A takes it
    const list = this.choices(); this.wait -= dt;
    if (list.length) { const way = (held(13) || ly > 0.6 ? 1 : 0) - (held(12) || ly < -0.6 ? 1 : 0); if (!way) this.wait = 0; else if (this.wait <= 0) { this.wait = REPEAT; const i = list.indexOf(document.activeElement); list[i < 0 ? 0 : (i + way + list.length) % list.length].focus(); this.on = true; } }
    const fights = !!st.together.scuffle?.on; this.key('KeyF', fights && held(3));      // in a fight the same button is one’s guard
    const wheel = held(3) && !list.length && !fights; if (wheel !== !!this.wheel) { this.wheel = wheel; if (wheel) st.together.show(true); else st.together.let(); }
    if (wheel) { st.together.point(rx || lx, ry || ly); used = true; }
    if (!list.length && !wheel) {
      if (lx || ly) { st.w.stick.x = lx; st.w.stick.y = ly; this.mine = used = true; } else if (this.mine) { st.w.stick.x = st.w.stick.y = 0; this.mine = false; }
      if (rx || ry) { st.look(rx * LOOK * dt, ry * LOOK * 0.62 * dt); used = true; }
    } else if (this.mine) { st.w.stick.x = st.w.stick.y = 0; this.mine = false; }
    for (const [i, code] of Object.entries(KEYS)) {
      const now = held(+i); if (now === this.down.has(i)) continue; if (now) this.down.add(i); else this.down.delete(i);
      if (now && +i === 0 && list.length && list.includes(document.activeElement)) { document.activeElement.click(); continue; }
      this.press(code, now);
    }
    this.key('ShiftLeft', held(6) || held(7) && !st.drive?.riding); this.key('KeyW', held(7) && !!st.drive?.riding); this.key('KeyS', held(6) && !!st.drive?.riding);
    if (used || this.down.size) { this.on = true; globalThis.document?.body.classList.add('padded'); } return used || this.down.size > 0;
  }
  key(code, now) { const k = 'k' + code; if (now === this.down.has(k)) return; if (now) this.down.add(k); else this.down.delete(k); this.press(code, now); }

  /// What one may choose from on the screen: the answers of a talk, the lines of a drawer. The nearest of them is on top.
  choices() {
    if (typeof document === 'undefined') return [];
    for (const id of ['story-handset', 'story-cast', 'story-atlas', 'story-town', 'story-wheel', 'story-talk']) { const box = document.getElementById(id); if (box && !box.hidden) { const all = [...box.querySelectorAll('button')].filter(b => !b.disabled && b.offsetParent); if (all.length) return all; } }
    return [];
  }

  /// The pad was pulled out: nothing stays held.
  let() { this.story.w.stick.x = this.story.w.stick.y = 0; this.mine = false; for (const k of this.down) if (k[0] === 'k') this.press(k.slice(1), false); this.down.clear(); }
}
