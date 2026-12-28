// Island Story: what animals feel, and how their bodies say it. A feeling is a number from 0 to 1 that comes at once and
// goes slowly; how much of one an animal can have goes with its wits: a macaque's most, then a dog's, a cat's, a hen's.
// Nobody tells the visitor what a dog feels: its ears, its tail, its back and the way it holds its head do.
//
// Mood: one animal's, kept with it. SHOWS: what each feeling adds to the numbers of a posture (dogmotion.js,
// macaquemotion.js). HEARD: what goes on nearby, and what they make of it.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const WITS = { monkey: 1, dog: 0.85, cat: 0.6, chicken: 0.25 };
export const FEELS = ['joy', 'fear', 'anger', 'sad', 'keen', 'tender'];
/// How much of each goes in a second.
const FADES = { joy: 0.075, fear: 0.085, anger: 0.13, sad: 0.035, keen: 0.22, tender: 0.07 };

export class Mood {
  constructor(kind = 'dog') { this.wits = WITS[kind] ?? 0.5; for (const k of FEELS) this[k] = 0; }

  /// Something makes it feel that much of it; what it feels already does not grow by being told twice.
  feel(name, much) { this[name] = clamp(Math.max(this[name], much * this.wits), 0, 1); return this; }
  ease(name, by = 1) { this[name] *= 1 - by; return this; }
  step(dt) { for (const k of FEELS) this[k] = Math.max(0, this[k] - FADES[k] * dt); }

  /// What shows of it: fear hides the rest, and nobody is glad and sad at once.
  get shown() {
    const f = this.fear, calm = 1 - 0.85 * f;
    return { joy: this.joy * calm, fear: f, anger: this.anger * (1 - 0.6 * f), sad: this.sad * (1 - this.joy) * calm, keen: this.keen * (1 - 0.7 * f) * (1 - 0.5 * this.anger), tender: this.tender * calm * (1 - this.anger) };
  }
  /// The one that counts, or nothing worth naming.
  get top() { const now = this.shown; let best = null; for (const k of FEELS) if (now[k] > 0.22 && (!best || now[k] > now[best])) best = k; return best; }
}

/// Added to a posture, at its strongest. A dog: ears back or up, the tail from between its legs to right over its back, the
/// body low or tall, the mouth. A macaque: brows, lips and jaw, the head and the tail. A cat says most of it by itself (cats.js).
export const SHOWS = {
  dog: {
    joy: { ear: 0.4, jaw: 0.2, tongue: 0.5, t0: 0.2, t1: -0.15, t2: -0.1, nk: -0.06 },
    fear: { ear: 1, y: -0.05, pitch: -0.09, nk: 0.5, hd: -0.3, hz: 0.045, t0: -2.05, t1: -1.4, t2: -1.4 },
    anger: { ear: -0.3, y: 0.006, nk: 0.26, hd: -0.2, fz: 0.022, t0: 0.42, t1: -0.72, t2: -0.85, jaw: 0.07 },
    sad: { ear: 0.7, nk: 0.55, hd: -0.12, lid: 0.3, t0: -1.35, t1: -0.75, t2: -0.7 },
    keen: { ear: -0.32, nk: -0.12, hd: 0.03, t0: 0.12, fz: 0.01 },
    tender: { ear: 0.6, lid: 0.45, nk: 0.05, t0: -0.3 },
    yawn: { jaw: 0.6, tongue: 0.9, lid: 0.95, hd: -0.34, ear: 0.6 },
  },
  monkey: {
    joy: { jaw: 0.4, brow: 0.25, pout: 0.1, hr: 0.14 },
    fear: { lip: 1, brow: 0.6, jaw: 0.08, flex: 0.12, nk: 0.12, t0: -0.35 },
    anger: { brow: 1, jaw: 0.3, pout: 0.4, nk: 0.12, hd: -0.1, t0: 0.25 },
    sad: { nk: 0.3, hd: 0.38, flex: 0.16, lid: 0.4, pout: 0.3 },
    keen: { brow: 0.55, nk: -0.14, pout: 0.15 },
    tender: { pout: 0.45, lid: 0.25, brow: 0.2 },
  },
};
/// Which of those numbers belong to standing up: a dog that sits or lies has its tail on the ground.
const UPRIGHT = new Set(['y', 'pitch', 'hz', 'fz', 't0', 't1', 't2']);
const MOST = { ear: [-0.35, 1], lid: [0, 1], jaw: [0, 0.95], tongue: [0, 1], brow: [0, 1.1], lip: [0, 1], pout: [0, 1] };

/// The part of SHOWS that counts now: [[numbers, how much], …], or null when there is nothing to show.
export function showing(table, moods) {
  if (!moods || !table) return null; let out = null;
  for (const k in moods) if (moods[k] > 0.03 && table[k]) (out ||= []).push([table[k], moods[k]]);
  return out;
}
/// The number `key` of a posture, `to`, with what is felt. `low`: it sits or lies.
export function felt(list, key, to, low = false) {
  let add = 0; for (const [table, much] of list) if (key in table) add += table[key] * much;
  if (!add) return to; if (low && UPRIGHT.has(key)) add *= 0.12;
  const m = MOST[key]; return m ? clamp(to + add, m[0], m[1]) : to + add;
}

/// What goes on nearby: how far it is heard, what it makes one feel, and how loud it is for ears like theirs. `fear` goes to
/// the shy, `anger` to those jealous of their street; `keen` to all of them.
export const HEARD = {
  crash: { r: 26, fear: 1, anger: 0.7, keen: 1 },
  fight: { r: 20, fear: 0.8, anger: 0.9, keen: 1 },
  row: { r: 14, fear: 0.45, anger: 0.4, keen: 0.8 },
  horn: { r: 13, fear: 0.6, anger: 0.55, keen: 0.8 },
  drums: { r: 40, fear: 0.25, anger: 0.2, keen: 1 },
  knock: { r: 11, fear: 0.15, anger: 0.75, keen: 1 },
  cheer: { r: 18, fear: 0.3, anger: 0.1, keen: 0.8 },
  siren: { r: 40, fear: 0.3, anger: 0.2, keen: 1 },
  scream: { r: 12, fear: 0.7, anger: 0.4, keen: 1 },
};
