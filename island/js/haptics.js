// Island Story: what the hands feel. A phone buzzes in the palm, a pad hums, and both keep still for whoever asked for fewer
// effects, or for a device that cannot (an iPhone's browser has no such thing: there, only the app of the game does).
import { feels } from './shell.js';

const FEEL = {                                                  // milliseconds on, off, on…, and how strong it is on a pad
  touch: [[9], 0.18], good: [[12, 45, 16], 0.35], pay: [[10, 30, 10], 0.25], knock: [[34], 0.8], bump: [[16], 0.45], fall: [[60, 40, 90], 1], refuse: [[8, 40, 8], 0.2],
};
const LEAST = 70;                                               // so long between two of them

export class Haptics {
  /// `calm`: () => whether the visitor asked for fewer effects.
  constructor(calm = () => false, world = globalThis.navigator || {}) { this.calm = calm; this.world = world; this.last = -1e9; }

  /// `on`: one of FEEL; `hard`, 0 to 1: how much of it. True when something was felt.
  feel({ on, hard = 1 }, now = globalThis.performance?.now() ?? 0) {
    const [beats, force] = FEEL[on] || FEEL.touch, k = Math.max(0.2, Math.min(1, hard)); if (this.calm() || now - this.last < LEAST) return false; this.last = now;
    let felt = feels(FEEL[on] ? on : 'touch', k); try { felt ||= !!this.world.vibrate?.(beats.map((ms, i) => (i % 2 ? ms : Math.max(5, Math.round(ms * k))))); } catch { /* not allowed before the first touch */ }
    for (const pad of this.world.getGamepads?.() || []) {
      const motor = pad?.vibrationActuator; if (!motor?.playEffect) continue; felt = true;
      motor.playEffect('dual-rumble', { duration: beats.reduce((a, b) => a + b, 0) + 40, strongMagnitude: force * k, weakMagnitude: force * k * 0.6 })?.catch?.(() => {});
    }
    return felt;
  }
}
