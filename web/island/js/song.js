// Island Story: singing. One sings in the street from the menu of moves, or at a microphone where there is one; the words go
// by, and pressing on the syllables that carry the tune makes it fuller. Nothing listens: no microphone of the visitor's is
// ever opened for this, the voice is made by the browser. Whoever is near looks up, claps along, and says what they think.
// The songs were written for the game, words and tunes.

import { KEEP_OPEN as KEEP } from './activities.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (list, dice) => list[Math.floor(dice() * list.length)];
const $ = id => (typeof document === 'undefined' ? null : document.getElementById(id));

/// A line of a song: its syllables (`-` ties one to the next), how many beats each lasts, how high it is (semitones over the
/// song's own note).
const line = (words, beats, steps) => { const w = words.split(' '), b = beats.split(' ').map(Number), s = steps.split(' ').map(Number); return w.map((text, i) => ({ text, beats: b[i], step: s[i] })); };

/// `root`: the note the tune comes home to, in hertz; `chords`: one for each bar of four beats, in semitones over it.
export const SONGS = [
  { id: 'pelan', name: 'Pelan-pelan', about: 'quiet, for humming', bpm: 104, root: 196, chords: [[0, 4, 7], [5, 9, 12], [0, 4, 7], [-5, -1, 2], [-3, 0, 4], [5, 9, 12], [-5, -1, 2], [0, 4, 7]], lines: [
    line('Pe- lan, pe- lan, take it slow,', '1 1 1 1 1 1 2', '7 4 7 4 9 7 5'),
    line('When the roo- ster sings, tide goes out.', '0.5 0.5 1 1 1 1 1 2', '4 4 7 5 4 2 0 2'),
    line('One cof- fee, two words, three smiles,', '1 1 1 1 1 1 2', '4 7 9 12 9 7 9'),
    line('pe- lan, pe- lan, we will get there, friend.', '1 1 1 1 0.5 0.5 0.5 0.5 2', '7 4 7 4 5 4 2 -1 0')] },
  { id: 'hujan', name: 'Hujan di jalan', about: 'slow, under a tin roof', bpm: 86, root: 220, chords: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5], [0, 3, 7], [-4, 0, 3], [-5, -1, 2], [0, 3, 7]], lines: [
    line('Hu- jan di ja- lan ma- lam i- ni,', '0.5 0.5 1 1 1 1 1 1 1', '0 3 7 7 5 3 5 7 3'),
    line('we wait be- low a roof of tin,', '1 1 1 1 1 1 1 1', '3 5 7 8 7 5 3 2'),
    line('there is light in eve- ry pool,', '1 1 1 1 1 1 2', '0 3 7 10 8 7 8'),
    line('and the night takes us by the hand.', '0.5 0.5 1 1 1 1 1 2', '7 7 8 7 5 3 -1 0')] },
  { id: 'matahari', name: 'Matahari', about: 'lively, for clapping along', bpm: 116, root: 174.6, chords: [[0, 4, 7], [0, 4, 7], [5, 9, 12], [-5, -1, 2], [0, 4, 7], [-3, 0, 4], [5, 9, 12], [0, 4, 7]], lines: [
    line('Ma- ta- ha- ri, ma- ta- ha- ri,', '1 0.5 0.5 2 1 0.5 0.5 2', '0 4 7 9 7 4 7 9'),
    line('o- pen one eye, we wait for you!', '1 0.5 0.5 1 1 1 1 2', '12 12 9 7 9 7 4 2'),
    line('Ma- ta- ha- ri, ma- ta- ha- ri,', '1 0.5 0.5 2 1 0.5 0.5 2', '0 4 7 9 7 9 12 9'),
    line('all your good friends have gone a- head!', '1 0.5 0.5 1 1 1 1 2', '12 9 9 7 5 4 2 0')] },
];
export const songOf = id => SONGS.find(s => s.id === id) || SONGS[0];
const LEAD = 4;                                          // beats counted before the first word
export const NEAR = 0.24, TRUE = 0.115;                  // seconds a press may be off and still count; and be right on it

/// The song told by time: every syllable with when it begins and ends, in seconds, and whether it is one to press on: those that
/// last a beat or more and fall on the first or the third of the bar.
export function score(song) {
  const beat = 60 / song.bpm, notes = []; let at = LEAD;
  song.lines.forEach((words, row) => words.forEach(({ text, beats, step }, i) => { notes.push({ text, row, i, step, t: at * beat, end: (at + beats) * beat, mark: beats >= 1 && (at - LEAD) % 2 === 0 }); at += beats; }));
  return { notes, marks: notes.filter(n => n.mark), beat, long: at * beat };
}
/// How a press at `t` seconds falls: [the note it is for, 1 right on it, 0.55 nearly], or null when there is none about.
export function judge(marks, t, done) {
  let best = null; for (const m of marks) { const off = Math.abs(m.t - t); if (off <= NEAR && !done.has(m) && (!best || off < best[2])) best = [m, off <= TRUE ? 1 : 0.55, off]; }
  return best && best.slice(0, 2);
}
/// What is made of it in the end: `hum` when one only let the tune go by.
export function verdict(hits, marks) { if (!hits.size) return 'hum'; const sum = [...hits.values()].reduce((a, b) => a + b, 0) / marks.length; return sum > 0.78 ? 'fine' : sum > 0.45 ? 'good' : 'brave'; }

const SAYS = {
  fine: ['Bagus sekali! One more!', 'But… that was beautiful!', 'I have goosebumps, and it’s thirty degrees.', 'Lagi! Lagi! Another one!'],
  good: ['Bravo! Lovely.', 'Bagus! We almost recognised the tune.', 'Suksma for the song!', 'Not bad at all!'],
  brave: ['The heart was there!', 'Brave. Really.', 'Next time I’ll sing with you. That makes two of us to blame.', 'The dog liked it, anyway.'],
  hum: ['That’s pretty, what you’re humming.', 'I know that tune… don’t I?'],
};
const ALONE = 'Nobody heard, except the sea';
const TOLD = { fine: 'A real ovation', good: 'They clap for you', brave: 'They salute your courage', hum: 'You hummed it to the end' };
const HEARD = 15;                                        // metres a song carries

/// Whether somebody at `d` metres claps along: not everybody does. `own`: a number of their own, 0 to 1.
export const claps = (own, d, how) => d < HEARD && own < (how === 'fine' ? 0.95 : how === 'good' ? 0.75 : how === 'brave' ? 0.4 : 0.2);

export class Singing {
  constructor(story, dice = Math.random) { this.story = story; this.dice = dice; this.now = null; this.turn = Math.floor(dice() * SONGS.length); this.praise = null; this.sung = null; }

  /// The next song of those one knows, or that one; `mic`: { x, z, face } of the one sung into; `along`: who sings with one.
  begin(id = null, { mic = null, along = null } = {}) {
    const st = this.story, song = id ? songOf(id) : SONGS[this.turn++ % SONGS.length], all = score(song);
    this.now = { song, ...all, mic, along, t: -0.4, hits: new Map(), i: 0, k: 0, flash: null, row: -1 }; this.praise = null;
    if (mic) { st.s.x = mic.x; st.s.z = mic.z; st.heading = mic.face; }
    st.keys?.clear?.();
    st.toast?.(`“${song.name}”`, 1800);
  }

  get on() { return !!this.now; }
  /// Sung to the end, not long ago and not far from here: people speak of it.
  get lately() { const s = this.sung, st = this.story; return !!s && st.now - s.at < 3e5 && Math.hypot(s.x - st.s.x, s.z - st.s.z) < 45 && s.how !== 'hum'; }

  // ------------------------------------------------------------------------------ a microphone on its stand

  /// Whoever is at that one, and has a voice for it.
  singer(spot) { return (this.story.lives?.people || []).find(p => p.act === 'sing' && Math.hypot(p.b.x - spot.x, p.b.z - spot.z) < 1.3) || null; }
  offer() {
    const st = this.story; if (this.on || st.drive?.riding) return null;
    for (const spot of st.lives?.spots || []) if (spot.acts.includes('sing')) { const d = Math.hypot(spot.x - st.s.x, spot.z - st.s.z); if (d < 1.7) { const by = this.singer(spot); return { id: 'mic', d: 0.4 + d * 0.3, label: by ? `Sing with ${by.soul.name}` : 'Sing at the microphone', mic: spot }; } }
    return null;
  }
  /// Which song: and then one is at it, alone or with whoever is there already.
  choose(spot) {
    const st = this.story, by = this.singer(spot), along = by ? by.soul.name : null, side = along ? 0.72 : 0, mic = { x: spot.x + Math.cos(spot.face) * side, z: spot.z + Math.sin(spot.face) * side, face: spot.face + (along ? -0.25 : 0) };
    const go = id => () => { st.close(); if (by) by.until = Math.max(by.until || 0, st.now / 1000 + score(songOf(id)).long + 6); else spot.shut = st.now / 1000 + score(songOf(id)).long + 8; this.begin(id, { mic, along }); return KEEP; };
    st.render({ till: true, name: 'The microphone', role: along ? `With ${along}` : 'Your turn' }, { text: along ? `${along} makes room for you and hands you the second microphone. What shall we sing?` : 'The microphone is on, the guitar is waiting. What will you sing?', clear: true, choices: [...SONGS.map(s => ({ label: `“${s.name}”, ${s.about}`, go: go(s.id) })), { label: 'Another time', go: () => { st.close(); return KEEP; } }] });
  }

  /// Being applauded: they go on for a moment after the last note.
  get cheered() { return this.praise && this.praise.until > this.story.now ? this.praise : null; }

  /// A press: on a syllable or beside it.
  press() {
    const n = this.now; if (!n || n.t < 0) return null;
    const hit = judge(n.marks, n.t, n.hits); n.flash = { at: n.t, how: hit ? hit[1] : 0 };
    if (hit) n.hits.set(hit[0], hit[1]);
    return hit;
  }

  /// `over`: sung to the end; otherwise one just stops, and nobody minds.
  stop(over = false) {
    const n = this.now, st = this.story; if (!n) return; this.now = null; this.strip(null);
    if (!over) return;
    const how = verdict(n.hits, n.marks), { x, z } = st.s; this.praise = { how, x, z, until: st.now + (how === 'hum' ? 1200 : 4200) }; this.sung = { at: st.now, x, z, how };
    const heard = (st.lives?.people || []).some(p => Math.hypot(p.b.x - x, p.b.z - z) < HEARD) || (st.stage?.company?.passers || []).some(p => Math.hypot(p.at.x - x, p.at.z - z) < HEARD);
    if (how !== 'hum' && heard) st.sound?.play('applause', 0, how === 'fine' ? 1.3 : how === 'good' ? 1 : 0.6);
    st.toast?.(how === 'hum' || heard ? TOLD[how] : ALONE, 2600); if (how !== 'hum') st.bonds?.touch(null, 'sing');
    const near = (st.lives?.people || []).filter(p => Math.hypot(p.b.x - x, p.b.z - z) < HEARD && p.act !== 'pray').sort((a, b) => Math.hypot(a.b.x - x, a.b.z - z) - Math.hypot(b.b.x - x, b.b.z - z));
    for (const p of near) p.feel?.(how === 'fine' ? 0.25 : how === 'hum' ? 0.05 : 0.15);
    if (near[0]) near[0].say(pick(SAYS[how], this.dice), st.now, 3200); else if (heard) this.word = { text: pick(SAYS[how], this.dice), until: st.now + 3200 };
  }

  step(dt) {
    const n = this.now, st = this.story; if (!n) return !!this.cheered;
    const was = n.t; n.t += dt;
    while (n.i < n.notes.length && n.notes[n.i].t <= n.t) { const q = n.notes[n.i++]; if (n.t - q.t < 0.3) st.sound?.voice?.(n.song.root * 2 ** (q.step / 12), Math.min(1.6, (q.end - q.t) * 0.94), n.hits.has(q) ? 1 : 0.62, !!n.along); }
    const k = Math.floor(n.t / n.beat); if (n.t >= 0 && k !== n.k && k * n.beat > was - dt) {       // four beats counted, then a bass, a hand on the wood and a chord
      n.k = k; const bar = Math.floor((k - LEAD) / 4), at = ((k - LEAD) % 4 + 4) % 4, chord = n.song.chords[((bar % 8) + 8) % 8];
      if (k < LEAD) st.sound?.play('clap', 0, 0.8);
      else if (k < n.long / n.beat) { st.sound?.play(at % 2 ? 'clap' : 'drum', 0, 0.55); if (at % 2 === 0) st.sound?.strum?.(chord.map(s => n.song.root * 2 ** (s / 12)), at ? 0.6 : 1); }
      if (k === LEAD) st.lives?.stir('song', st.s.x, st.s.z);
    }
    if (n.t > n.long + 0.25) { this.stop(true); return true; }
    this.strip(n);
    return true;
  }

  /// One's own body: with a microphone in the hand, or without; what the free arm does changes from one line to the next.
  body() {
    const n = this.now; if (!n) return null; const q = n.notes[Math.max(0, n.i - 1)], own = n.t < LEAD * n.beat, from = (LEAD + q.row * 8) * n.beat, to = from + 8 * n.beat, ease = v => { const f = clamp(v, 0, 1); return f * f * (3 - 2 * f); };
    return { state: 'sing', clip: 'idle', hold: n.mic ? 'hold_mic' : null, phase: Math.max(0, n.t), flair: 1 + (q.row + (n.song.id.length % 3)) % 4, full: own ? 0 : ease((n.t - from) / 0.7) * ease((to - n.t) / 0.6), beat: n.t / n.beat, smile: 0.6, open: !own && n.t < q.end - 0.08 ? 1 : 0 };
  }

  voice() { const w = this.word; if (!w || w.until < this.story.now) return null; const { x, z } = this.story.s, a = this.story.heading + 0.9; return { text: w.text, x: x + Math.sin(a) * 2.4, z: z - Math.cos(a) * 2.4 }; }

  /// The words going by, and the ring they are sung in.
  strip(n) {
    const box = $('story-song'); if (!box) return;
    if (box.hidden !== !n) box.hidden = !n; if (!n) { this.drawn = null; return; }
    if (this.drawn !== n) {
      this.drawn = n; n.row = -1;
      box.querySelector('b').textContent = n.song.name;
      const track = box.querySelector('.track'); track.querySelectorAll('i').forEach(e => e.remove());
      n.beads = n.marks.map(m => { const e = document.createElement('i'); e.textContent = m.text.replace(/[-,.!’ ]+$/g, ''); track.append(e); return { m, e }; });
    }
    const at = n.notes[Math.max(0, n.i - 1)], row = n.t < 0 ? 0 : at.row, words = box.querySelector('p');
    if (row !== n.row) { n.row = row; words.replaceChildren(...n.song.lines[row].map(({ text }) => { const e = document.createElement('span'); e.textContent = text.endsWith('-') ? text.slice(0, -1) : text + ' '; return e; })); }
    const sung = n.i ? at.i : -1; if (n.sung !== row * 100 + sung) { n.sung = row * 100 + sung; [...words.children].forEach((e, i) => e.classList.toggle('sung', i <= sung && n.i > 0)); }
    for (const { m, e } of n.beads) { const f = (m.t - n.t) / 2.6, out = f > 1.05 || f < -0.12; if (e.hidden !== out) e.hidden = out; if (!out) { e.style.transform = `translateX(${(f * 100).toFixed(2)}cqw)`; e.dataset.how = n.hits.has(m) ? (n.hits.get(m) === 1 ? 'true' : 'near') : f < -0.09 ? 'gone' : ''; } }
    const ring = box.querySelector('.ring'), lit = n.flash && n.t - n.flash.at < 0.22 ? (n.flash.how === 1 ? 'true' : n.flash.how ? 'near' : 'off') : ''; if (ring.dataset.how !== lit) ring.dataset.how = lit;
  }

  reset() { this.now = this.praise = this.word = this.sung = null; this.strip(null); }
}
