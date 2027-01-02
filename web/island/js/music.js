// Island Story: original background music, synthesised on the spot with the Web Audio API.
// Four styles built for today's Bali: dangdut & koplo, breakbeat, electro, and rock.
// Pure ES module: touches no window, document, or AudioContext at import time.

const TAU = Math.PI * 2;
const NOTE_BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const SCALES = {
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  phrygianDom: [0, 1, 4, 5, 7, 8, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  minor: [0, 2, 3, 5, 7, 8, 10],
  pentatonic: [0, 3, 5, 7, 10],
};

/// Convert a MIDI note number to Hz.
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

/// Parse a key string like 'Dm' or 'F#m' to a root pitch class (0 = C).
function parseKey(key) {
  let pc = NOTE_BASE[key[0]] ?? 2;
  if (key[1] === '#') pc += 1;
  else if (key[1] === 'b') pc -= 1;
  return (pc + 12) % 12;
}

/// Degree lookup inside a scale, allowing negative or multi-octave indices.
function deg(rootMidi, scale, d) {
  const n = scale.length;
  const oct = Math.floor(d / n);
  const idx = ((d % n) + n) % n;
  return rootMidi + oct * 12 + scale[idx];
}

/// Build a triad or seventh chord from a scale degree.
function chordOf(rootMidi, scale, d, seventh = false) {
  const out = [deg(rootMidi, scale, d), deg(rootMidi, scale, d + 2), deg(rootMidi, scale, d + 4)];
  if (seventh) out.push(deg(rootMidi, scale, d + 6));
  return out;
}

/// Small deterministic PRNG (Mulberry32) so score() and noise buffers never vary.
function makeRng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let s = h >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// ------------------------------------------------------------------------------------ tracks & moments

/// Twelve original tracks covering dangdut/koplo, breakbeat, electro, and rock. Each loops for 16 bars (~23-35 s).
export const TRACKS = Object.freeze([
  Object.freeze({ id: 'senja', style: 'dangdut', title: 'Red Horizon', bpm: 112, bars: 16, energy: 0.38, key: 'Dm' }),
  Object.freeze({ id: 'pasar', style: 'dangdut', title: 'Morning Market', bpm: 124, bars: 16, energy: 0.62, key: 'Em' }),
  Object.freeze({ id: 'koplo', style: 'dangdut', title: 'Night Stage', bpm: 140, bars: 16, energy: 0.88, key: 'Am' }),
  Object.freeze({ id: 'malam', style: 'dangdut', title: 'Lantern Breeze', bpm: 116, bars: 16, energy: 0.46, key: 'Cm' }),
  Object.freeze({ id: 'aspal', style: 'breakbeat', title: 'Coastline Lane', bpm: 142, bars: 16, energy: 0.72, key: 'Fm' }),
  Object.freeze({ id: 'balap', style: 'breakbeat', title: 'Redline Dash', bpm: 164, bars: 16, energy: 0.96, key: 'Gm' }),
  Object.freeze({ id: 'ombak', style: 'electro', title: 'Amber Tide', bpm: 120, bars: 16, energy: 0.52, key: 'Am' }),
  Object.freeze({ id: 'gelap', style: 'electro', title: 'Late Pulse', bpm: 128, bars: 16, energy: 0.80, key: 'Fm' }),
  Object.freeze({ id: 'pasir', style: 'electro', title: 'Warm Sand', bpm: 118, bars: 16, energy: 0.48, key: 'Dm' }),
  Object.freeze({ id: 'gelut', style: 'rock', title: 'Dust and Iron', bpm: 146, bars: 16, energy: 0.95, key: 'Em' }),
  Object.freeze({ id: 'gaya', style: 'rock', title: 'Slow Parade', bpm: 110, bars: 16, energy: 0.68, key: 'Am' }),
  Object.freeze({ id: 'badai', style: 'rock', title: 'Iron Monsoon', bpm: 152, bars: 16, energy: 0.98, key: 'Dm' }),
]);

const TRACK_BY_ID = Object.freeze(Object.fromEntries(TRACKS.map(t => [t.id, t])));

/// Map game moments to ordered track ID lists. Empty list means silence (out of respect).
export const MOMENTS = Object.freeze({
  town: Object.freeze(['pasar', 'senja', 'malam']),
  market: Object.freeze(['pasar', 'koplo']),
  beach: Object.freeze(['ombak', 'pasir']),
  field: Object.freeze(['senja', 'malam']),
  ride: Object.freeze(['aspal', 'balap']),
  night: Object.freeze(['gelap', 'ombak']),
  club: Object.freeze(['gelap', 'ombak', 'koplo']),
  dance: Object.freeze(['koplo', 'pasar']),
  fight: Object.freeze(['gelut', 'badai']),
  race: Object.freeze(['balap']),
  chase: Object.freeze(['balap', 'aspal']),
  sneak: Object.freeze(['gelap', 'malam']),
  swim: Object.freeze(['ombak', 'pasir']),
  swagger: Object.freeze(['gaya']),
  rest: Object.freeze(['senja', 'malam']),
  temple: Object.freeze([]),
});

const URGENT = new Set(['fight', 'chase', 'race']);

/// Exact duration in seconds for a full loop of `track`.
export function lengthOf(track) {
  return (track.bars * 4 * 60) / track.bpm;
}

// ------------------------------------------------------------------------------------ scoring

/// Push a safe, clamped event into `out` if its start time lies inside [0, len).
function emit(out, len, at, what, long, level, pan, extra) {
  if (!(at >= 0 && at < len) || !(long > 0) || !(level > 0)) return;
  const ev = { at, what, long, level: clamp(level, 0.01, 1), pan: clamp(pan, -1, 1) };
  if (extra) {
    if (extra.freq > 0 && Number.isFinite(extra.freq)) ev.freq = extra.freq;
    if (extra.freqs) ev.freqs = extra.freqs;
    if (extra.cut > 0) ev.cut = extra.cut;
    if (extra.q > 0) ev.q = extra.q;
    if (extra.slide > 0) ev.slide = extra.slide;
    if (extra.open) ev.open = true;
    if (extra.accent) ev.accent = true;
  }
  out.push(ev);
}

/// Deterministic timing jitter (up to +/- ms), keeping bar 0 downbeat exact so it is never dropped.
function humT(baseAt, rng, ms = 6) {
  if (baseAt <= 0.0001) return 0;
  return Math.max(0, baseAt + (rng() * 2 - 1) * (ms / 1000));
}

/// Deterministic velocity jitter around `baseLvl`.
const humV = (baseLvl, rng, amt = 0.12) => baseLvl * (1 + (rng() * 2 - 1) * amt);

/// Add a dangdut/koplo score: kendang/tabla lead drum, walking bass, suling & reed-organ trading per-section phrases, doubled chk, tamb/shaker stereo groove, string pad.
function scoreDangdut(track, out, rng, len, beat, step) {
  const koplo = track.id === 'koplo';
  const tender = track.id === 'senja';
  const pasar = track.id === 'pasar';
  const evening = track.id === 'malam';
  const scale = koplo || evening ? SCALES.phrygianDom : SCALES.harmonicMinor;
  const root = 48 + parseKey(track.key); // C3..B3 base
  const bassRoot = root - 12;
  const leadRoot = root + 12;
  const e = track.energy;
  const lowScale = koplo ? 0.80 : tender ? 1.02 : 0.90;

  // 16 bars in A A' B A'' with i-iv-V-VI turns.
  const prog = [
    0, 3, 4, 0, // A
    0, 3, 5, 4, // A'
    3, 0, 5, 4, // B
    0, 3, 4, 5, // A'' (turns cleanly back into i at bar 0)
  ];

  // Distinct opening phrase, hook, and per-section (A, A', B, A'') call-and-response for every dangdut track.
  const sulingBank = tender ? [
    [[4, 0, 4], [5, 4, 2], [4, 6, 2], [2, 8, 4], [1, 12, 2], [0, 14, 2]],
    [[2, 0, 3], [3, 3, 1], [4, 4, 4], [5, 8, 2], [4, 10, 2], [2, 12, 4]],
    [[7, 0, 4], [6, 4, 2], [4, 6, 2], [5, 8, 4], [3, 12, 4]],
    [[4, 0, 2], [2, 2, 2], [1, 4, 4], [2, 8, 2], [1, 10, 2], [0, 12, 4]],
  ] : pasar ? [
    [[0, 2, 2], [2, 4, 2], [4, 6, 2], [5, 8, 2], [4, 10, 2], [2, 12, 2], [4, 14, 2]],
    [[4, 0, 2], [4, 2, 1], [5, 3, 1], [6, 4, 2], [4, 6, 2], [2, 8, 2], [3, 10, 2], [4, 12, 4]],
    [[7, 2, 2], [5, 4, 2], [4, 6, 2], [6, 8, 2], [7, 10, 2], [5, 12, 2], [4, 14, 2]],
    [[2, 0, 2], [4, 2, 2], [5, 4, 2], [4, 6, 2], [2, 8, 2], [0, 10, 2], [1, 12, 2], [0, 14, 2]],
  ] : koplo ? [
    [[4, 0, 1], [4, 1, 1], [5, 2, 2], [4, 4, 2], [7, 6, 2], [6, 8, 2], [5, 10, 2], [4, 12, 2], [2, 14, 2]],
    [[0, 0, 2], [4, 2, 2], [3, 4, 1], [4, 5, 1], [5, 6, 2], [4, 8, 2], [1, 10, 2], [2, 12, 2], [4, 14, 2]],
    [[7, 0, 2], [7, 2, 1], [6, 3, 1], [5, 4, 2], [4, 6, 2], [7, 8, 2], [8, 10, 2], [7, 12, 2], [5, 14, 2]],
    [[5, 0, 2], [4, 2, 2], [2, 4, 1], [3, 5, 1], [4, 6, 2], [1, 8, 2], [0, 10, 2], [4, 12, 2], [2, 14, 2]],
  ] : [ // malam: sultry delayed upbeat entry
    [[5, 1, 3], [4, 4, 4], [2, 8, 3], [1, 11, 1], [2, 12, 4]],
    [[6, 0, 4], [5, 4, 2], [4, 6, 2], [2, 8, 2], [1, 10, 2], [4, 12, 4]],
    [[4, 2, 2], [5, 4, 4], [7, 8, 3], [6, 11, 1], [5, 12, 4]],
    [[5, 0, 2], [4, 2, 2], [2, 4, 4], [1, 8, 3], [0, 11, 1], [1, 12, 4]],
  ];

  const organBank = tender ? [
    [[2, 2, 2], [4, 4, 2], [3, 6, 4], [2, 10, 2], [1, 12, 4]],
    [[0, 0, 2], [2, 2, 2], [4, 4, 4], [3, 8, 2], [2, 10, 6]],
    [[5, 0, 3], [4, 3, 1], [7, 4, 4], [6, 8, 2], [4, 10, 2], [3, 12, 4]],
    [[3, 0, 2], [2, 2, 2], [0, 4, 2], [1, 6, 2], [2, 8, 2], [1, 10, 2], [0, 12, 4]],
  ] : pasar ? [
    [[4, 0, 2], [2, 2, 2], [3, 4, 2], [4, 6, 2], [5, 8, 2], [3, 10, 2], [2, 12, 4]],
    [[2, 2, 2], [3, 4, 1], [4, 5, 1], [5, 6, 2], [4, 8, 2], [2, 10, 2], [1, 12, 2], [2, 14, 2]],
    [[4, 0, 2], [6, 2, 2], [7, 4, 2], [5, 6, 2], [4, 8, 2], [5, 10, 2], [6, 12, 4]],
    [[5, 0, 2], [4, 2, 2], [2, 4, 2], [3, 6, 2], [1, 8, 2], [2, 10, 2], [0, 12, 4]],
  ] : koplo ? [
    [[2, 1, 1], [4, 2, 2], [1, 4, 2], [4, 6, 2], [5, 8, 1], [4, 9, 1], [2, 10, 2], [0, 12, 2], [1, 14, 2]],
    [[4, 0, 2], [5, 2, 1], [4, 3, 1], [2, 4, 2], [1, 6, 2], [2, 8, 2], [4, 10, 2], [5, 12, 2], [4, 14, 2]],
    [[6, 0, 2], [5, 2, 2], [7, 4, 2], [6, 6, 2], [4, 8, 2], [5, 10, 2], [7, 12, 2], [6, 14, 2]],
    [[4, 0, 2], [2, 2, 2], [1, 4, 2], [0, 6, 2], [4, 8, 2], [2, 10, 2], [1, 12, 2], [0, 14, 2]],
  ] : [ // malam
    [[0, 0, 3], [1, 3, 1], [2, 4, 4], [4, 8, 2], [2, 10, 2], [1, 12, 4]],
    [[2, 2, 2], [1, 4, 4], [0, 8, 2], [2, 10, 2], [4, 12, 4]],
    [[7, 0, 2], [6, 2, 2], [5, 4, 2], [4, 6, 2], [2, 8, 4], [4, 12, 4]],
    [[1, 0, 2], [2, 2, 2], [4, 4, 2], [2, 6, 2], [1, 8, 2], [0, 10, 2], [1, 12, 4]],
  ];

  for (let bar = 0; bar < track.bars; bar++) {
    const t0 = bar * 4 * beat;
    const sec = bar >> 2; // 0:A, 1:A', 2:B, 3:A''
    const isFill = bar % 4 === 3;
    const fillIdx = sec;
    const d = prog[bar];
    const triad = chordOf(root, scale, d, false);
    const padFreqs = triad.map(m => mtof(m + 12));

    // Wide detuned string-machine pad (hard L/R with air in render()).
    emit(out, len, t0, 'pad', beat * 3.85, (tender ? 0.34 : 0.25) + e * 0.08, 0, { freqs: padFreqs, cut: tender ? 2400 : 3400 });

    // Kendang/tabla lead drum pattern with fills that vary every 4 bars.
    let dutSteps = koplo ? [0, 6, 10, 13] : tender ? [0, 10] : [0, 8, 10];
    let dangSteps = koplo ? [4, 12] : [12];
    let takSteps = koplo ? [2, 3, 7, 9, 11, 14] : [2, 6, 11, 14];
    let tungSteps = koplo ? [3, 8, 11, 15] : [3, 7, 15];

    if (isFill) {
      if (fillIdx === 0) {
        takSteps = koplo ? [2, 5, 7, 9, 11, 13, 14, 15] : [2, 6, 10, 12, 13, 14, 15];
        tungSteps = koplo ? [3, 7, 14, 15] : [3, 7, 14, 15];
      } else if (fillIdx === 1) {
        dutSteps = koplo ? [0, 6, 10, 14] : [0, 8, 14];
        takSteps = [2, 5, 7, 9, 11, 13, 15];
        tungSteps = [3, 8, 12, 15];
      } else if (fillIdx === 2) {
        dangSteps = koplo ? [4, 12, 14] : [12, 14];
        takSteps = koplo ? [2, 4, 6, 8, 10, 11, 12, 13, 14, 15] : [2, 6, 8, 10, 11, 13, 14, 15];
        tungSteps = [3, 9, 13, 15];
      } else {
        dutSteps = koplo ? [0, 6, 10, 14] : [0, 10, 14];
        takSteps = [2, 6, 8, 9, 11, 13, 14];
        tungSteps = [3, 7, 11, 15];
      }
    }

    for (const s of dutSteps) {
      const accent = s === 0 ? 1 : 0.78;
      emit(out, len, humT(t0 + s * step, rng, 3), 'dut', 0.25, humV((0.72 + e * 0.14) * accent * lowScale, rng, 0.07), 0, { freq: s === 0 ? 150 : 142 });
    }
    for (const s of dangSteps) {
      emit(out, len, humT(t0 + s * step, rng, 3.5), 'dang', 0.31, humV((0.68 + e * 0.14) * lowScale, rng, 0.08), 0, { freq: 112 });
    }
    for (const s of takSteps) {
      const fillBoost = isFill && s >= 12 ? 0.14 : 0;
      const pan = 0.28 + (s % 2 ? 0.08 : -0.04); // slightly right
      emit(out, len, humT(t0 + s * step, rng, 6), 'tak', 0.065, humV(0.46 + e * 0.18 + fillBoost, rng, 0.14), pan);
    }
    for (const s of tungSteps) {
      const baseHz = isFill && fillIdx === 3 ? 395 - (s >> 2) * 32 : s % 2 ? 372 : 330;
      const pan = -0.32 + (s % 2 ? -0.06 : 0.04); // slightly left
      emit(out, len, humT(t0 + s * step, rng, 6), 'tung', 0.11, humV(0.40 + e * 0.16, rng, 0.14), pan, { freq: baseHz });
    }

    // Alternating stereo 16ths: bright tambourine right, answering silky shaker left.
    for (let s = 0; s < 16; s += 2) {
      const acc = s % 4 === 2 ? 0.96 : 0.72;
      const soft = tender && sec < 2 ? 0.84 : 1.0;
      emit(out, len, humT(t0 + s * step, rng, 5.5), 'tamb', 0.072, humV((0.28 + e * 0.14) * acc * soft, rng, 0.15), 0.65);
    }
    for (let s = 1; s < 16; s += 2) {
      const acc = s % 4 === 3 ? 0.92 : 0.66;
      const soft = tender && sec < 2 ? 0.82 : 1.0;
      emit(out, len, humT(t0 + s * step, rng, 6), 'shaker', 0.062, humV((0.26 + e * 0.14) * acc * soft, rng, 0.16), -0.65);
    }

    // Walking bass locked to the dut.
    const bassNotes = koplo
      ? [[0, 0, 2], [7, 2, 1.5], [0, 6, 2], [4, 10, 1.5], [7, 13, 2]]
      : [[0, 0, 3.2], [2, 4, 2.8], [4, 8, 2.2], [5, 10, 1.8], [4, 12, 3.2]];
    for (const [offset, s, dur] of bassNotes) {
      const m = deg(bassRoot, scale, d + offset);
      emit(out, len, t0 + s * step, 'bass', dur * step, 0.62 + e * 0.10, 0, { freq: mtof(m), cut: 680 });
    }

    // Offbeat "chk" guitar / mandolin (doubled 12 ms hard L/R with crisp pick attack in render()).
    const chkSteps = sec === 2 && !koplo ? [2, 3, 6, 10, 11, 14] : [2, 6, 10, 14];
    for (let i = 0; i < chkSteps.length; i++) {
      const s = chkSteps[i];
      const note = triad[i % triad.length] + 12;
      emit(out, len, humT(t0 + s * step, rng, 4), 'chk', step * 0.56, humV(0.32 + e * 0.14, rng, 0.10), 0, { freq: mtof(note) });
    }

    // Trading phrases: suling (center lead) and nasal reed-organ (stereo chorus) trade per-section calls and replies.
    const phraseSlot = koplo ? bar % 2 : (bar >> 1) % 2;
    const isSuling = phraseSlot === 0;
    const shift = d === 3 ? 2 : d === 4 ? 1 : d === 5 ? 2 : 0;

    if (isSuling) {
      const motif = sulingBank[sec];
      for (const [md, s, dur] of motif) {
        if (tender && s === 14 && bar % 2 === 1) continue;
        const target = deg(leadRoot, scale, md + shift);
        // Cengkok grace note just before longer landing notes.
        if (dur >= 3 && s >= 0) {
          const graceAt = t0 + s * step - step * 0.34;
          const graceMidi = deg(leadRoot, scale, md + shift + (rng() > 0.4 ? 1 : -1));
          if (graceAt >= 0 && graceAt < len) {
            emit(out, len, graceAt, 'suling', step * 0.34, 0.34 + e * 0.08, 0, { freq: mtof(graceMidi) });
          }
        }
        emit(out, len, t0 + s * step, 'suling', dur * step * 0.94, 0.54 + e * 0.12, 0, { freq: mtof(target), slide: 1 });
      }
    } else {
      const motif = organBank[sec];
      for (const [md, s, dur] of motif) {
        const target = deg(leadRoot, scale, md + shift);
        emit(out, len, t0 + s * step, 'organ', dur * step * 0.84, 0.46 + e * 0.14, 0, { freq: mtof(target) });
      }
    }
  }
}

/// Add a breakbeat score: chopped syncopated break, ghost snares, swung 16ths, stereo reese + mono sub, alternating stabs, riser every 8 bars.
function scoreBreakbeat(track, out, rng, len, beat, step) {
  const race = track.id === 'balap';
  const scale = SCALES.phrygian;
  const bassRoot = 36 + parseKey(track.key); // C2..B2 deep reese zone
  const stabRoot = bassRoot + 24;
  const swing = race ? step * 0.22 : step * 0.28;
  const e = track.energy;
  const prog = [0, 0, 1, 6, 0, 0, 1, 4, 3, 5, 1, 0, 0, 6, 1, 0];

  const sw = s => s * step + (s % 2 === 1 ? swing : 0);

  for (let bar = 0; bar < track.bars; bar++) {
    const t0 = bar * 4 * beat;
    const sec = bar >> 2;
    const isFill = bar % 4 === 3;
    const fillIdx = sec;
    const d = prog[bar];
    const rootMidi = deg(bassRoot, scale, d);

    if (bar % 4 === 0) emit(out, len, humT(t0, rng, 2), 'crash', 1.25, humV(0.42 + e * 0.10, rng, 0.08), bar % 8 === 0 ? -0.75 : 0.75);

    // Chopped syncopated breakbeat kick & snare with 4 distinct fills.
    let kicks = sec === 2 ? [0, 6, 10] : [0, 10];
    let snares = [4, 12];
    let ghosts = race ? [7, 9, 11, 13, 15] : [7, 9, 15];

    if (isFill) {
      if (fillIdx === 0) {
        kicks = [0, 10, 14];
        snares = [4, 12, 15];
        ghosts = race ? [7, 9, 11, 13] : [7, 9];
      } else if (fillIdx === 1) {
        kicks = [0, 6];
        snares = [4, 10, 12, 14, 15];
        ghosts = [7, 9, 11, 13];
      } else if (fillIdx === 2) {
        kicks = [0, 6, 10, 12, 14];
        snares = [4, 11, 15];
        ghosts = [7, 9, 13];
      } else {
        kicks = [0, 9];
        snares = [4, 11, 12, 13, 14, 15];
        ghosts = [7, 8];
      }
    }

    for (const s of kicks) {
      emit(out, len, humT(t0 + sw(s), rng, 2.5), 'kick', 0.21, humV(s === 0 ? 0.88 : 0.76, rng, 0.06), 0, { freq: race ? 54 : 50 });
    }
    for (const s of snares) {
      const cresc = isFill && fillIdx === 3 && s >= 11 ? 0.62 + (s - 11) * 0.08 : s === 4 || s === 12 ? 0.84 : 0.62;
      emit(out, len, humT(t0 + sw(s), rng, 3), 'snare', 0.19, humV(cresc, rng, 0.08), 0);
    }
    for (const s of ghosts) {
      if (isFill && s === 15) continue;
      emit(out, len, humT(t0 + sw(s), rng, 6), 'ghost', 0.085, humV(0.24 + rng() * 0.14, rng, 0.16), s % 4 === 3 ? -0.32 : 0.32);
    }

    // Swung hats right + answering shaker left.
    for (let s = 0; s < 16; s += 2) {
      const open = s === 2 || (sec === 2 && s === 14);
      const acc = s % 4 === 0 ? 0.82 : 0.98;
      emit(out, len, humT(t0 + sw(s), rng, 5.5), 'hat', open ? 0.18 : 0.052, humV((0.28 + e * 0.10) * acc, rng, 0.14), 0.60, { open });
    }
    for (let s = 1; s < 16; s += 2) {
      if (!race && (s === 5 || s === 13) && rng() > 0.65) continue;
      const acc = s % 4 === 3 ? 0.88 : 0.60;
      emit(out, len, humT(t0 + sw(s), rng, 6), 'shaker', 0.052, humV((0.24 + e * 0.12) * acc, rng, 0.16), -0.60);
    }

    // Reese bass (stereo chorus above 165 Hz in render()) and clean mono sub.
    const bassPat = race ? [[0, 0, 6], [7, 6, 4], [1, 10, 6]] : [[0, 0, 9], [1, 10, 5.5]];
    for (const [off, s, dur] of bassPat) {
      const m = deg(bassRoot, scale, d + off);
      const cut = sec === 2 ? 1250 : 760 + (bar % 4) * 140;
      emit(out, len, t0 + sw(s), 'reese', dur * step * 0.92, 0.58 + e * 0.12, 0, { freq: mtof(m), cut });
      emit(out, len, t0 + sw(s), 'sub', dur * step * 0.94, 0.48, 0, { freq: mtof(m) });
    }

    // Syncopated rave/garage chord stabs alternating sides (with ping-pong echo in render()).
    if (sec !== 0 || bar >= 2) {
      const stabSteps = sec === 2 ? [0, 3, 6, 10] : [0, 6];
      const triad = chordOf(stabRoot, scale, d, true).slice(0, 3).map(mtof);
      for (let i = 0; i < stabSteps.length; i++) {
        const s = stabSteps[i];
        const pan = (i + bar) % 2 === 0 ? -0.75 : 0.75;
        emit(out, len, t0 + sw(s), 'stab', step * 1.4, 0.36 + e * 0.12, pan, { freqs: triad, cut: 2800 + e * 900 });
      }
    }

    // Riser sweeping across the last 2 bars of every 8-bar span.
    if (bar === 6 || bar === 14) {
      emit(out, len, t0, 'riser', beat * 7.9, 0.42 + e * 0.14, 0, { freq: mtof(rootMidi + 12) });
    }
  }
}

/// Add an electro score: four-on-the-floor or broken kicks, sidechained hard-L/R pad & bass, ping-pong acid, hats/shaker stereo pair, optional suling hook (`pasir`).
function scoreElectro(track, out, rng, len, beat, step) {
  const dark = track.id === 'gelap';
  const pasir = track.id === 'pasir';
  const scale = dark ? SCALES.phrygian : SCALES.minor;
  const bassRoot = 36 + parseKey(track.key);
  const leadRoot = bassRoot + 24;
  const e = track.energy;

  const prog = dark
    ? [0, 0, 1, 0, 0, 5, 1, 4, 3, 0, 1, 4, 0, 0, 5, 1]
    : pasir
      ? [0, 5, 2, 6, 0, 5, 3, 6, 2, 5, 0, 6, 3, 5, 4, 6]
      : [0, 5, 2, 6, 0, 5, 2, 4, 3, 5, 2, 6, 0, 5, 3, 6];

  // Warm beach-house suling hook for `pasir` (distinct phrase per section, center lead).
  const pasirSuling = [
    [[4, 0, 4], [5, 4, 2], [4, 6, 2], [2, 8, 6], [0, 14, 2]],
    [[2, 2, 2], [4, 4, 4], [5, 8, 2], [4, 10, 2], [7, 12, 4]],
    [[7, 0, 3], [5, 3, 1], [4, 4, 4], [5, 8, 2], [4, 10, 2], [2, 12, 4]],
    [[4, 0, 4], [2, 4, 2], [4, 6, 2], [5, 8, 2], [4, 10, 2], [0, 12, 4]],
  ];

  for (let bar = 0; bar < track.bars; bar++) {
    const t0 = bar * 4 * beat;
    const sec = bar >> 2;
    const isFill = bar % 4 === 3;
    const fillIdx = sec;
    const d = prog[bar];

    let kicks = [0, 4, 8, 12];
    let claps = bar > 0 || !dark ? [4, 12] : [];
    if (isFill) {
      if (fillIdx === 0) {
        claps = [4, 12, 15];
      } else if (fillIdx === 1) {
        kicks = [0, 4, 8];
        claps = [4, 13, 14, 15];
      } else if (fillIdx === 2) {
        kicks = dark ? [0, 6, 10, 14] : [0, 4, 8, 11, 14];
        claps = [4, 12, 14];
      } else {
        kicks = [0, 4, 8, 12];
        claps = [4, 11, 13, 15];
      }
    } else if (dark && bar % 4 === 2) {
      kicks = [0, 6, 10, 14];
    }

    for (const s of kicks) {
      emit(out, len, humT(t0 + s * step, rng, 1.5), 'kick', 0.22, humV(0.88, rng, 0.05), 0, { freq: dark ? 52 : pasir ? 47 : 48 });
    }

    // Clap on 2 and 4 with room tail.
    for (const s of claps) {
      emit(out, len, humT(t0 + s * step, rng, 3), 'clap', 0.16, humV(0.66 + e * 0.14, rng, 0.08), 0);
    }

    // Crisp hats right + answering shaker left.
    for (let s = 0; s < 16; s += 2) {
      const offbeat = s % 4 === 2;
      const open = offbeat && (pasir || sec >= 1 || (isFill && s === 14));
      const lvl = offbeat ? 0.34 + e * 0.08 : 0.20 + e * 0.06;
      emit(out, len, humT(t0 + s * step, rng, 4.5), 'hat', open ? 0.095 : 0.044, humV(lvl, rng, 0.14), 0.60, { open });
    }
    for (let s = 1; s < 16; s += 2) {
      const soft = !dark && sec === 0 ? 0.72 : 1.0;
      const acc = s % 4 === 3 ? 0.92 : 0.66;
      emit(out, len, humT(t0 + s * step, rng, 5.5), 'shaker', 0.052, humV((0.26 + e * 0.10) * acc * soft, rng, 0.16), -0.60);
    }

    // Sidechained wide detuned pad (hard L/R with silky air in render()).
    const padFreqs = chordOf(bassRoot + 12, scale, d, true).slice(0, 3).map(mtof);
    emit(out, len, t0, 'pad', beat * 3.92, dark ? 0.32 : pasir ? 0.38 : 0.36, 0, { freqs: padFreqs, cut: dark ? 2200 : pasir ? 3600 : 3400 });

    // Sidechained bass locked beneath the kick duck.
    const bassSteps = dark ? [0, 3, 6, 8, 11, 14] : [2, 6, 10, 14];
    for (const s of bassSteps) {
      const m = deg(bassRoot, scale, d + (s === 14 ? 4 : 0));
      emit(out, len, t0 + s * step, 'bass', step * (dark ? 1.4 : 1.7), 0.60 + e * 0.08, 0, { freq: mtof(m), cut: dark ? 640 : 800 });
    }

    // Resonant acid line with ping-pong delay in render() (tamed Q to avoid 2.5-4 kHz whistle).
    const acidPat = dark
      ? [0, 0, 7, 1, 0, 4, 0, 7, 3, 0, 1, 0, 7, 4, 1, 0]
      : [0, 2, 4, 7, 4, 2, 0, 4, 2, 5, 4, 2, 0, 2, 4, 6];
    const density = (sec === 0 && !dark) || (pasir && sec !== 2) ? 2 : 1;
    for (let s = 0; s < 16; s += density) {
      if (dark && (s === 5 || s === 13) && rng() > 0.6) continue;
      const off = acidPat[(s + bar * 3) % acidPat.length];
      const accent = s % 4 === 0 || s === 3 || s === 11;
      const m = deg(bassRoot + 12, scale, d + off);
      const dryPan = (s >> 1) % 2 === 0 ? -0.25 : 0.25;
      emit(out, len, t0 + s * step, 'acid', step * (accent ? 0.85 : 0.55), accent ? (pasir ? 0.34 : 0.42 + e * 0.10) : (pasir ? 0.22 : 0.28 + e * 0.08), dryPan, {
        freq: mtof(m),
        cut: dark ? (accent ? 1650 : 920) : pasir ? (accent ? 1280 : 720) : (accent ? 1400 : 820),
        q: dark ? 6.2 : pasir ? 4.2 : 5.0,
        accent,
      });
    }

    // Golden-hour warm pluck arp alternating stereo sides (+ ping-pong tail).
    const pluckSteps = dark ? [0, 6, 12] : pasir ? [0, 3, 6, 10, 12, 14] : [0, 3, 6, 8, 10, 14];
    for (let i = 0; i < pluckSteps.length; i++) {
      const s = pluckSteps[i];
      const m = deg(leadRoot, scale, d + [0, 2, 4, 6][i % 4]);
      emit(out, len, t0 + s * step, 'pluck', beat * (dark ? 0.7 : 0.9), dark ? 0.28 : 0.34, i % 2 ? 0.75 : -0.75, { freq: mtof(m), cut: dark ? 2400 : 3200 });
    }

    // Warm beach-house suling hook for `pasir` (spaced for breathing room, dead center).
    if (pasir && [2, 3, 4, 6, 8, 9, 10, 11, 12, 14].includes(bar)) {
      const motif = pasirSuling[sec];
      const shift = d === 2 ? 2 : d === 3 ? 3 : d === 5 ? 2 : d === 6 ? 1 : 0;
      for (const [md, s, dur] of motif) {
        const target = deg(leadRoot, scale, md + shift);
        if (dur >= 3 && s >= 0) {
          const graceAt = t0 + s * step - step * 0.32;
          const graceMidi = deg(leadRoot, scale, md + shift + (rng() > 0.4 ? 1 : -1));
          if (graceAt >= 0 && graceAt < len) {
            emit(out, len, graceAt, 'suling', step * 0.32, 0.32, 0, { freq: mtof(graceMidi) });
          }
        }
        emit(out, len, t0 + s * step, 'suling', dur * step * 0.94, 0.54, 0, { freq: mtof(target), slide: 1 });
      }
    }

    if (bar === 6 || bar === 14) {
      emit(out, len, t0, 'riser', beat * 7.8, 0.30 + e * 0.10, 0, { freq: mtof(bassRoot + 24) });
    }
  }
}

/// Add a rock score: heavy kit with stereo hats/shaker/crash/toms, wide distorted power chords, palm-muted chugs, bass doubling, screaming 4-bar lead.
function scoreRock(track, out, rng, len, beat, step) {
  const badai = track.id === 'badai';
  const fight = track.id === 'gelut' || badai;
  const scale = fight ? SCALES.phrygian : SCALES.pentatonic;
  const bassRoot = 36 + parseKey(track.key); // low guitar/bass tuning (Dm = Drop D 73.4 Hz)
  const gtrRoot = bassRoot + 12;
  const leadRoot = gtrRoot + 12;
  const e = track.energy;

  const prog = badai
    ? [0, 0, 1, 0, 3, 1, 0, 4, 0, 1, 3, 2, 0, 0, 1, 4]
    : fight
      ? [0, 0, 1, 0, 0, 0, 2, 1, 3, 2, 1, 0, 0, 1, 2, 1]
      : [0, 0, 1, 4, 0, 0, 1, 3, 2, 1, 0, 4, 0, 1, 3, 0];

  const leadLick = badai
    ? [[7, 0, 2], [6, 2, 2], [5, 4, 2], [4, 6, 2], [7, 8, 2], [8, 10, 2], [7, 12, 2], [5, 14, 2]]
    : fight
      ? [[7, 0, 3], [6, 3, 1], [5, 4, 4], [4, 8, 2], [5, 10, 2], [3, 12, 4]]
      : [[5, 0, 4], [4, 4, 2], [3, 6, 2], [2, 8, 6], [4, 14, 2]];

  for (let bar = 0; bar < track.bars; bar++) {
    const t0 = bar * 4 * beat;
    const sec = bar >> 2;
    const isFill = bar % 4 === 3;
    const fillIdx = sec;
    const d = prog[bar];
    const rootM = deg(gtrRoot, scale, d);
    const bassM = rootM - 12;

    if (bar % 4 === 0) emit(out, len, humT(t0, rng, 2), 'crash', 1.4, humV(0.48 + e * 0.10, rng, 0.08), bar % 8 === 0 ? -0.75 : 0.75);

    // Kit: kick, snare, open/closed hats, answering shaker/tamb, 4 distinct tom fills.
    let kicks = badai ? [0, 2, 3, 6, 8, 10, 11] : fight ? [0, 3, 6, 8, 10] : [0, 6, 10];
    let snares = fight ? [4, 12] : [8];
    if (isFill && fillIdx === 1) {
      snares = fight ? [4, 10, 11] : [8, 10, 11];
    } else if (isFill && fillIdx === 2) {
      kicks = badai ? [0, 2, 3, 6, 8, 12, 14] : fight ? [0, 3, 6, 8, 12, 14] : [0, 6, 12, 14];
      snares = [4, 11, 15];
    } else if (isFill && fillIdx === 3) {
      snares = [8, 10, 12];
    }

    for (const s of kicks) {
      emit(out, len, humT(t0 + s * step, rng, 2.5), 'kick', 0.21, humV(s === 0 ? 0.90 : 0.76, rng, 0.07), 0, { freq: badai ? 52 : fight ? 56 : 52 });
    }
    for (const s of snares) {
      emit(out, len, humT(t0 + s * step, rng, 3.5), 'snare', 0.24, humV(0.86, rng, 0.08), 0);
    }
    if (isFill) {
      if (fillIdx === 0) {
        const hz = [195, 165, 138, 115];
        for (let i = 0; i < 4; i++) {
          emit(out, len, humT(t0 + (12 + i) * step, rng, 5), 'tom', 0.20, humV(0.64 + i * 0.06, rng, 0.10), -0.60 + i * 0.40, { freq: hz[i] });
        }
      } else if (fillIdx === 1) {
        const hz = [200, 125, 170, 105];
        for (let i = 0; i < 4; i++) {
          emit(out, len, humT(t0 + (12 + i) * step, rng, 5), 'tom', 0.20, humV(0.66 + i * 0.05, rng, 0.10), -0.55 + (i % 2) * 1.1, { freq: hz[i] });
        }
      } else if (fillIdx === 2) {
        emit(out, len, humT(t0 + 13 * step, rng, 5), 'tom', 0.20, humV(0.72, rng, 0.10), -0.45, { freq: 180 });
        emit(out, len, humT(t0 + 15 * step, rng, 5), 'tom', 0.22, humV(0.80, rng, 0.10), 0.45, { freq: 120 });
      } else {
        const hz = [210, 150, 108];
        for (let i = 0; i < 3; i++) {
          emit(out, len, humT(t0 + (13 + i) * step, rng, 5), 'tom', 0.22, humV(0.70 + i * 0.06, rng, 0.10), -0.50 + i * 0.50, { freq: hz[i] });
        }
      }
    }

    // Crisp hats right, answering rock shaker left.
    for (let s = 0; s < 16; s += 2) {
      const open = sec >= 2 || !fight || s % 4 === 2;
      emit(out, len, humT(t0 + s * step, rng, 4.5), 'hat', open ? 0.22 : 0.065, humV(open ? 0.30 + e * 0.08 : 0.24, rng, 0.14), 0.55, { open });
    }
    for (let s = 1; s < 16; s += 2) {
      const acc = s % 4 === 3 ? 0.90 : 0.65;
      emit(out, len, humT(t0 + s * step, rng, 5.5), 'shaker', 0.056, humV((0.22 + e * 0.10) * acc, rng, 0.16), -0.55);
    }

    // Power chords (heavy ring on accents) + galloping palm-muted chugs in between.
    const hitSteps = badai ? [0, 4, 8, 12] : fight ? [0, 6, 12] : [0, 8, 10];
    for (const s of hitSteps) {
      emit(out, len, t0 + s * step, 'chord', step * (badai ? 2.2 : fight ? 2.6 : 4.2), 0.54 + e * 0.10, -0.75, { freq: mtof(rootM) });
    }
    const chugSteps = badai
      ? [2, 3, 6, 7, 10, 11, 14, 15]
      : fight ? [2, 3, 4, 8, 9, 10, 14, 15] : [4, 6, 12, 14];
    for (const s of chugSteps) {
      if (isFill && s >= 12) continue;
      emit(out, len, t0 + s * step, 'chug', step * (badai ? 0.62 : 0.72), 0.46 + e * 0.10, 0.75, { freq: mtof(rootM) });
    }

    // Bass doubling the riff an octave below the guitar (center mono).
    const bassSteps = badai ? [0, 2, 3, 6, 8, 10, 11, 14] : fight ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 6, 8, 10, 12];
    for (const s of bassSteps) {
      emit(out, len, t0 + s * step, 'bass', step * 1.35, 0.62 + e * 0.08, 0, { freq: mtof(bassM), cut: 720 });
    }

    // Screaming guitar lead (center) for the 4 bars of section B (bars 8-11).
    if (sec === 2) {
      for (const [md, s, dur] of leadLick) {
        const m = deg(leadRoot, scale, md + (bar % 2));
        emit(out, len, t0 + s * step, 'lead', dur * step * 0.96, 0.58 + e * 0.12, 0, { freq: mtof(m), slide: s === 0 ? 1 : 0 });
      }
    }
  }
}

/// Generate a pure, deterministic, time-sorted event list for `track`.
export function score(track) {
  const len = lengthOf(track);
  const beat = 60 / track.bpm;
  const step = beat / 4;
  const rng = makeRng(`${track.id}:${track.style}:${track.bpm}:${track.key}`);
  const out = [];

  if (track.style === 'dangdut') scoreDangdut(track, out, rng, len, beat, step);
  else if (track.style === 'breakbeat') scoreBreakbeat(track, out, rng, len, beat, step);
  else if (track.style === 'electro') scoreElectro(track, out, rng, len, beat, step);
  else scoreRock(track, out, rng, len, beat, step);

  out.sort((a, b) => a.at - b.at);
  return out;
}

// ------------------------------------------------------------------------------------ offline renderer

/// Make a tanh waveshaper curve for the guitar cabinet bus.
function makeDriveCurve(amount) {
  const n = 257;
  const curve = new Float32Array(n);
  const norm = Math.tanh(amount);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * amount) / norm;
  }
  return curve;
}

/// Build small deterministic pre-filtered noise buffers once per render to save hundreds of nodes.
function buildNoises(ctx, seedStr) {
  const sr = ctx.sampleRate;
  const rng = makeRng(seedStr + ':noise');
  const make = (secs, fn) => {
    const buf = ctx.createBuffer(1, Math.max(1, Math.floor(sr * secs)), sr);
    const d = buf.getChannelData(0);
    fn(d, sr);
    return buf;
  };
  const white = () => rng() * 2 - 1;
  const fillWhite = d => { for (let i = 0; i < d.length; i++) d[i] = white(); };

  // Pure-JS biquad bandpass/highpass filters run offline during buffer creation (0 Web Audio nodes).
  const applyBiquadBP = (d, fc, q) => {
    const w0 = (TAU * Math.min(fc, sr * 0.45)) / sr;
    const alpha = Math.sin(w0) / (2 * q);
    const cosw = Math.cos(w0);
    const a0 = 1 + alpha;
    const b0 = alpha / a0, b2 = -alpha / a0;
    const a1 = (-2 * cosw) / a0, a2 = (1 - alpha) / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < d.length; i++) {
      const x0 = d[i];
      const y0 = b0 * x0 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x0; y2 = y1; y1 = y0;
      d[i] = y0;
    }
  };

  const applyBiquadHP = (d, fc, q = 0.707) => {
    const w0 = (TAU * Math.min(fc, sr * 0.45)) / sr;
    const alpha = Math.sin(w0) / (2 * q);
    const cosw = Math.cos(w0);
    const a0 = 1 + alpha;
    const b0 = ((1 + cosw) * 0.5) / a0, b1 = (-(1 + cosw)) / a0, b2 = b0;
    const a1 = (-2 * cosw) / a0, a2 = (1 - alpha) / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < d.length; i++) {
      const x0 = d[i];
      const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x0; y2 = y1; y1 = y0;
      d[i] = y0;
    }
  };

  const normPeak = (d, target = 0.90) => {
    let pk = 0;
    for (let i = 0; i < d.length; i++) {
      const a = Math.abs(d[i]);
      if (a > pk) pk = a;
    }
    if (pk > 1e-6) {
      const g = target / pk;
      for (let i = 0; i < d.length; i++) d[i] *= g;
    }
  };

  const whiteBuf = make(1.0, d => fillWhite(d));

  // Kendang sharp slap: wooden body ~1.9 kHz + crisp high tap ~6.4 kHz (avoids 2.5-4 kHz whistle).
  const takBuf = make(0.10, (d, r) => {
    const hi = new Float32Array(d.length);
    fillWhite(d);
    fillWhite(hi);
    applyBiquadBP(d, 1900, 1.6);
    applyBiquadBP(hi, 6400, 1.8);
    for (let i = 0; i < d.length; i++) {
      const t = i / r;
      const tone = Math.sin(TAU * (860 - t * 2400) * t) * Math.exp(-t * 95);
      d[i] = (d[i] * 0.95 + hi[i] * 0.72 + tone * 0.35) * Math.exp(-t * 54);
    }
    normPeak(d, 0.92);
  });

  // Tambourine jingle shimmer: crisp 7-10 kHz bandpass + sparkling high partials.
  const jingleBuf = make(0.10, (d, r) => {
    fillWhite(d);
    applyBiquadBP(d, 8600, 1.8);
    for (let i = 0; i < d.length; i++) {
      const t = i / r;
      const ring = Math.sin(TAU * 7800 * t) * 0.14 + Math.sin(TAU * 9600 * t) * 0.14 + Math.sin(TAU * 11400 * t) * 0.10 + Math.sin(TAU * 13400 * t) * 0.08;
      d[i] = (d[i] * 1.15 + ring) * Math.exp(-t * 36);
    }
    normPeak(d, 0.92);
  });

  // Answering shaker: silky 7.6 kHz bandpass with quick shaken attack.
  const shakerBuf = make(0.085, (d, r) => {
    fillWhite(d);
    applyBiquadBP(d, 7600, 2.0);
    for (let i = 0; i < d.length; i++) {
      const t = i / r;
      const env = Math.min(1, t / 0.0045) * Math.exp(-t * 42);
      d[i] *= env;
    }
    normPeak(d, 0.92);
  });

  // Snare wire snap: warm body crack ~2.1 kHz + bright wire sizzle ~7.4 kHz.
  const snareBuf = make(0.28, (d, r) => {
    const hi = new Float32Array(d.length);
    fillWhite(d);
    fillWhite(hi);
    applyBiquadBP(d, 2100, 1.1);
    applyBiquadBP(hi, 7400, 1.4);
    for (let i = 0; i < d.length; i++) {
      const t = i / r;
      d[i] = (d[i] * 0.72 + hi[i] * 0.95) * Math.exp(-t * 17);
    }
    normPeak(d, 0.92);
  });

  // Metallic hi-hat burst: bright 9.0 kHz bandpass + sparkling bell partials (no 2.5-4 kHz harshness).
  const hatBuf = make(0.28, (d, r) => {
    fillWhite(d);
    applyBiquadBP(d, 9000, 1.5);
    for (let i = 0; i < d.length; i++) {
      const t = i / r;
      const met = Math.sin(TAU * 6900 * t) * 0.11 + Math.sin(TAU * 9400 * t) * 0.12 + Math.sin(TAU * 11900 * t) * 0.09 + Math.sin(TAU * 13800 * t) * 0.06;
      d[i] = (d[i] * 1.1 + met) * Math.exp(-t * 8.5);
    }
    normPeak(d, 0.92);
  });

  // Electro clap: three micro-slaps spaced ~11 ms apart with bright 7.2 kHz air snap.
  const clapBuf = make(0.20, (d, r) => {
    const hi = new Float32Array(d.length);
    fillWhite(d);
    fillWhite(hi);
    applyBiquadBP(d, 1700, 1.3);
    applyBiquadBP(hi, 7200, 1.5);
    for (let i = 0; i < d.length; i++) {
      const t = i / r;
      let env = Math.exp(-t * 20) * 0.70;
      if (t >= 0.011 && t < 0.022) env += Math.exp(-(t - 0.011) * 180) * 0.95;
      if (t >= 0.022 && t < 0.036) env += Math.exp(-(t - 0.022) * 160) * 1.05;
      if (t < 0.011) env += Math.exp(-t * 210) * 0.95;
      d[i] = (d[i] * 0.78 + hi[i] * 0.75) * env;
    }
    normPeak(d, 0.92);
  });

  // Crash cymbal wash: crisp highpassed >5.2 kHz air + shimmering partials.
  const crashBuf = make(1.4, (d, r) => {
    fillWhite(d);
    applyBiquadHP(d, 5200, 0.75);
    for (let i = 0; i < d.length; i++) {
      const t = i / r;
      const met = Math.sin(TAU * 5800 * t) * 0.05 + Math.sin(TAU * 7900 * t) * 0.05 + Math.sin(TAU * 10200 * t) * 0.04 + Math.sin(TAU * 12600 * t) * 0.03;
      d[i] = (d[i] * 0.95 + met) * Math.exp(-t * 2.5);
    }
    normPeak(d, 0.92);
  });

  // Bamboo flute breath puff: warm whisper ~2.2 kHz + airy top ~6.2 kHz.
  const breathBuf = make(0.24, (d, r) => {
    const hi = new Float32Array(d.length);
    fillWhite(d);
    fillWhite(hi);
    applyBiquadBP(d, 2200, 1.6);
    applyBiquadBP(hi, 6200, 1.8);
    for (let i = 0; i < d.length; i++) {
      const t = i / r;
      const env = Math.sin(Math.min(1, t / 0.025) * Math.PI * 0.5) * Math.exp(-t * 10);
      d[i] = (d[i] * 0.60 + hi[i] * 0.90) * env;
    }
    normPeak(d, 0.92);
  });

  // Crisp kick transient click (~5.8 kHz, punchy without 3 kHz harshness).
  const kickClickBuf = make(0.032, (d, r) => {
    fillWhite(d);
    applyBiquadBP(d, 5800, 1.5);
    for (let i = 0; i < d.length; i++) {
      const t = i / r;
      d[i] *= Math.exp(-t * 145);
    }
    normPeak(d, 0.92);
  });

  // Bright mandolin / chk pick attack (~6.8 kHz transient pluck).
  const pickBuf = make(0.045, (d, r) => {
    fillWhite(d);
    applyBiquadBP(d, 6800, 1.7);
    for (let i = 0; i < d.length; i++) {
      const t = i / r;
      d[i] *= Math.exp(-t * 98);
    }
    normPeak(d, 0.92);
  });

  return { whiteBuf, takBuf, jingleBuf, shakerBuf, snareBuf, hatBuf, clapBuf, crashBuf, breathBuf, kickClickBuf, pickBuf };
}

/// Build the short convolution-free stereo room reverb from 3 damped feedback delay lines fanned L/C/R.
function buildRoom(ctx, panM) {
  const input = ctx.createGain();
  input.gain.value = 0.28;
  const taps = [
    [0.029, 0.34, 3800, 0.48, panM[1]], // -0.75 left
    [0.043, 0.30, 3200, 0.44, panM[4]], //  0.00 center
    [0.067, 0.26, 2600, 0.48, panM[7]], // +0.75 right
  ];
  for (const [delayTime, fbGain, lpHz, outGain, dest] of taps) {
    const dl = ctx.createDelay(0.15);
    dl.delayTime.value = delayTime;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = lpHz;
    const fb = ctx.createGain();
    fb.gain.value = fbGain;
    const og = ctx.createGain();
    og.gain.value = outGain;
    input.connect(dl);
    dl.connect(lp);
    lp.connect(fb);
    fb.connect(dl);
    lp.connect(og);
    og.connect(dest);
  }
  return input;
}

/// Fold a rendered stereo buffer with a 2 s tail seamlessly back into `lenSamples` and normalise to ~0.14 RMS, peak <= 0.92.
function foldAndNormalise(ctx, raw, lenSamples) {
  const ch0 = new Float32Array(lenSamples);
  const ch1 = new Float32Array(lenSamples);
  const src0 = raw.getChannelData(0);
  const src1 = raw.numberOfChannels > 1 ? raw.getChannelData(1) : src0;
  for (let i = 0; i < raw.length; i++) {
    const idx = i % lenSamples;
    ch0[idx] += src0[i];
    ch1[idx] += src1[i];
  }

  let sumSq = 0;
  for (let i = 0; i < lenSamples; i++) sumSq += ch0[i] * ch0[i] + ch1[i] * ch1[i];
  const rms = Math.sqrt(sumSq / (2 * lenSamples));
  const preGain = rms > 1e-6 ? Math.min(8, 0.14 / rms) : 1;
  const ceil = 0.92;

  let postSq = 0, peak = 0;
  for (let i = 0; i < lenSamples; i++) {
    const a = ceil * Math.tanh((ch0[i] * preGain) / ceil);
    const b = ceil * Math.tanh((ch1[i] * preGain) / ceil);
    ch0[i] = a;
    ch1[i] = b;
    postSq += a * a + b * b;
    const pa = Math.abs(a), pb = Math.abs(b);
    if (pa > peak) peak = pa;
    if (pb > peak) peak = pb;
  }

  // Gentle trim if soft clipping pulled RMS slightly below 0.14 while headroom remains.
  const postRms = Math.sqrt(postSq / (2 * lenSamples));
  if (postRms > 1e-6 && Math.abs(postRms - 0.14) > 0.006) {
    const trim = Math.min(0.14 / postRms, (ceil - 0.002) / Math.max(peak, 1e-6));
    if (trim > 0.5 && trim < 1.8) {
      for (let i = 0; i < lenSamples; i++) { ch0[i] *= trim; ch1[i] *= trim; }
    }
  }

  const buf = ctx.createBuffer(2, lenSamples, raw.sampleRate);
  buf.copyToChannel(ch0, 0);
  buf.copyToChannel(ch1, 1);
  return buf;
}

/// Schedule one scored event onto the shared group buses.
function scheduleEvent(ctx, ev, buses, nz) {
  const t = ev.at, d = ev.long, lvl = ev.level, f = ev.freq || 220;
  const {
    drums, bass, music, bassDuck, padDuckL, padDuckR, padLPL, padLPR,
    reeseBus, chkBus, chkPickBus, organBus, sulingLFO, leadLFO, ppDelay,
    gtr, chug, leadBus, room, panM, panD,
  } = buses;
  const pickPanM = p => panM[clamp(Math.round((p + 1) * 4), 0, 8)];
  const pickPanD = p => panD[clamp(Math.round(p * 4) + 3, 0, 6)];

  // ---- dangdut percussion
  if (ev.what === 'dut') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(62, t + Math.min(0.16, d * 0.6));
    o.frequency.exponentialRampToValueAtTime(84, t + d); // subtle finger-slide up at the end
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.56 * lvl, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(drums);
    o.start(t); o.stop(t + d + 0.03);
    return;
  }
  if (ev.what === 'dang') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(86, t + 0.14);
    o.frequency.exponentialRampToValueAtTime(98, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.46 * lvl, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(drums);
    o.start(t); o.stop(t + d + 0.03);
    return;
  }
  if (ev.what === 'tak') {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = nz.takBuf;
    g.gain.setValueAtTime(0.58 * lvl, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(g); g.connect(pickPanD(ev.pan)); g.connect(room);
    s.start(t); s.stop(t + Math.min(0.10, d + 0.02));
    return;
  }
  if (ev.what === 'tung') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.72, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.44 * lvl, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(pickPanD(ev.pan));
    o.start(t); o.stop(t + d + 0.02);
    return;
  }
  if (ev.what === 'tamb') {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = nz.jingleBuf;
    g.gain.setValueAtTime(0.76 * lvl, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(g); g.connect(pickPanD(ev.pan));
    s.start(t); s.stop(t + Math.min(0.10, d + 0.01));
    return;
  }
  if (ev.what === 'shaker') {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = nz.shakerBuf;
    g.gain.setValueAtTime(0.68 * lvl, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(g); g.connect(pickPanD(ev.pan));
    s.start(t); s.stop(t + Math.min(0.085, d + 0.01));
    return;
  }

  // ---- dangdut melodic voices (and suling hook in pasir)
  if (ev.what === 'suling') {
    const o = ctx.createOscillator(), g = ctx.createGain(), depth = ctx.createGain();
    o.frequency.setValueAtTime(ev.slide ? f * 0.96 : f, t);
    if (ev.slide) o.frequency.exponentialRampToValueAtTime(f, t + 0.045);
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(f * 0.016, t + Math.min(0.22, d * 0.75)); // delayed 5.5 Hz vibrato
    if (sulingLFO) {
      sulingLFO.connect(depth);
    } else {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.5;
      lfo.connect(depth);
      lfo.start(t); lfo.stop(t + d + 0.06);
    }
    depth.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.32 * lvl, t + 0.028);
    g.gain.setTargetAtTime(0.24 * lvl, t + 0.04, 0.14);
    g.gain.setTargetAtTime(0.0001, t + Math.max(0.04, d - 0.04), 0.025);
    o.connect(g); g.connect(pickPanM(ev.pan));
    if (ev.slide) g.connect(room);
    o.start(t); o.stop(t + d + 0.06);
    if (ev.slide) {
      const b = ctx.createBufferSource(), bg = ctx.createGain();
      b.buffer = nz.breathBuf;
      bg.gain.setValueAtTime(0.30 * lvl, t);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.20, d));
      b.connect(bg); bg.connect(pickPanM(ev.pan));
      b.start(t); b.stop(t + 0.22);
    }
    return;
  }
  if (ev.what === 'organ') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.46 * lvl, t + 0.014);
    g.gain.setTargetAtTime(0.0001, t + Math.max(0.03, d - 0.035), 0.02);
    o.connect(g);
    g.connect(organBus || pickPanM(ev.pan));
    o.start(t); o.stop(t + d + 0.05);
    return;
  }
  if (ev.what === 'chk') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.38 * lvl, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g);
    g.connect(chkBus || pickPanM(ev.pan));
    o.start(t); o.stop(t + d + 0.02);
    // Crisp mandolin pick attack doubled hard L/R.
    const pk = ctx.createBufferSource(), pg = ctx.createGain();
    pk.buffer = nz.pickBuf;
    pg.gain.setValueAtTime(0.54 * lvl, t);
    pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    pk.connect(pg);
    pg.connect(chkPickBus || pickPanM(ev.pan));
    pk.start(t); pk.stop(t + 0.045);
    return;
  }

  // ---- shared kit (breakbeat / electro / rock)
  if (ev.what === 'kick') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f * 3.1, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.055);
    o.frequency.exponentialRampToValueAtTime(Math.max(36, f * 0.78), t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.72 * lvl, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(drums);
    o.start(t); o.stop(t + d + 0.03);
    // Crisp transient click for speaker translation and top-end punch.
    const c = ctx.createBufferSource(), cg = ctx.createGain();
    c.buffer = nz.kickClickBuf;
    cg.gain.setValueAtTime(0.46 * lvl, t);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
    c.connect(cg); cg.connect(drums);
    c.start(t); c.stop(t + 0.032);
    // Electro sidechain duck on every kick: pumps bass and both hard-panned pad channels.
    if (bassDuck) {
      bassDuck.gain.setValueAtTime(1.0, t);
      bassDuck.gain.linearRampToValueAtTime(0.18, t + 0.012);
      bassDuck.gain.exponentialRampToValueAtTime(1.0, t + 0.20);
    }
    if (padDuckL) {
      padDuckL.gain.setValueAtTime(1.0, t);
      padDuckL.gain.linearRampToValueAtTime(0.18, t + 0.012);
      padDuckL.gain.exponentialRampToValueAtTime(1.0, t + 0.20);
    }
    if (padDuckR) {
      padDuckR.gain.setValueAtTime(1.0, t);
      padDuckR.gain.linearRampToValueAtTime(0.18, t + 0.012);
      padDuckR.gain.exponentialRampToValueAtTime(1.0, t + 0.20);
    }
    return;
  }
  if (ev.what === 'snare') {
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.frequency.setValueAtTime(215, t);
    o.frequency.exponentialRampToValueAtTime(122, t + 0.08);
    og.gain.setValueAtTime(0.36 * lvl, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(og); og.connect(drums);
    o.start(t); o.stop(t + 0.14);
    const s = ctx.createBufferSource(), sg = ctx.createGain();
    s.buffer = nz.snareBuf;
    sg.gain.setValueAtTime(0.68 * lvl, t);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(sg); sg.connect(drums); sg.connect(room);
    s.start(t); s.stop(t + Math.min(0.28, d + 0.03));
    return;
  }
  if (ev.what === 'ghost') {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = nz.snareBuf;
    g.gain.setValueAtTime(0.48 * lvl, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(g); g.connect(pickPanD(ev.pan));
    s.start(t); s.stop(t + Math.min(0.12, d + 0.02));
    return;
  }
  if (ev.what === 'clap') {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = nz.clapBuf;
    g.gain.setValueAtTime(0.64 * lvl, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(g); g.connect(pickPanD(ev.pan)); g.connect(room);
    s.start(t); s.stop(t + 0.20);
    return;
  }
  if (ev.what === 'hat') {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = nz.hatBuf;
    g.gain.setValueAtTime((ev.open ? 0.58 : 0.52) * lvl, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(g); g.connect(pickPanD(ev.pan));
    s.start(t); s.stop(t + Math.min(0.28, d + 0.02));
    return;
  }
  if (ev.what === 'crash') {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = nz.crashBuf;
    g.gain.setValueAtTime(0.44 * lvl, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(g); g.connect(pickPanD(ev.pan));
    s.start(t); s.stop(t + Math.min(1.4, d + 0.05));
    return;
  }
  if (ev.what === 'tom') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f * 1.35, t);
    o.frequency.exponentialRampToValueAtTime(f, t + d);
    g.gain.setValueAtTime(0.58 * lvl, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(pickPanD(ev.pan));
    o.start(t); o.stop(t + d + 0.03);
    return;
  }
  if (ev.what === 'riser') {
    const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = nz.whiteBuf; s.loop = true;
    bp.type = 'bandpass'; bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(320, t);
    bp.frequency.exponentialRampToValueAtTime(6400, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28 * lvl, t + d * 0.94);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(bp); bp.connect(g); g.connect(music);
    s.start(t); s.stop(t + d + 0.04);
    return;
  }

  // ---- basses (strictly center mono)
  if (ev.what === 'bass' || ev.what === 'sub') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = ev.what === 'sub' ? 'sine' : 'sawtooth';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime((ev.what === 'sub' ? 0.46 : 0.42) * lvl, t + 0.01);
    g.gain.setTargetAtTime(0.0001, t + Math.max(0.03, d - 0.04), 0.025);
    if (ev.what === 'sub') {
      o.connect(g); g.connect(bass);
    } else {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(ev.cut || 680, t);
      lp.frequency.exponentialRampToValueAtTime(Math.max(200, (ev.cut || 680) * 0.42), t + d);
      lp.Q.value = 1.3;
      o.connect(lp); lp.connect(g);
      g.connect(bassDuck || bass);
    }
    o.start(t); o.stop(t + d + 0.05);
    return;
  }
  if (ev.what === 'reese') {
    const lp = ctx.createBiquadFilter(), g = ctx.createGain();
    lp.type = 'lowpass'; lp.Q.value = 2.0;
    lp.frequency.setValueAtTime(ev.cut * 0.45, t);
    lp.frequency.exponentialRampToValueAtTime(ev.cut, t + d * 0.42);
    lp.frequency.exponentialRampToValueAtTime(ev.cut * 0.35, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.36 * lvl, t + 0.02);
    g.gain.setTargetAtTime(0.0001, t + Math.max(0.04, d - 0.05), 0.03);
    lp.connect(g); g.connect(reeseBus || bass);
    for (const det of [-16, 0, 16]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(lp);
      o.start(t); o.stop(t + d + 0.05);
    }
    return;
  }

  // ---- harmonic / synth / guitar voices
  if (ev.what === 'pad') {
    // Two detuned voices panned hard left/right with silky air shelf on the shared bus.
    const freqs = ev.freqs || [f, f * 1.189, f * 1.498];
    const gL = ctx.createGain(), gR = ctx.createGain();
    const atk = Math.min(0.24, d * 0.25);
    const relAt = Math.max(0.15, d - 0.22);
    for (const gg of [gL, gR]) {
      gg.gain.setValueAtTime(0.0001, t);
      gg.gain.linearRampToValueAtTime(0.15 * lvl, t + atk);
      gg.gain.setTargetAtTime(0.0001, t + relAt, 0.10);
    }
    gL.connect(padLPL || panM[0]);
    gR.connect(padLPR || panM[8]);
    for (const hz of freqs) {
      const oL = ctx.createOscillator();
      oL.type = 'sawtooth';
      oL.frequency.value = hz;
      oL.detune.value = -9;
      oL.connect(gL);
      oL.start(t); oL.stop(t + d + 0.08);
      const oR = ctx.createOscillator();
      oR.type = 'sawtooth';
      oR.frequency.value = hz;
      oR.detune.value = 9;
      oR.connect(gR);
      oR.start(t); oR.stop(t + d + 0.08);
    }
    return;
  }
  if (ev.what === 'stab') {
    const freqs = ev.freqs || [f, f * 1.189, f * 1.498];
    const lp = ctx.createBiquadFilter(), g = ctx.createGain();
    lp.type = 'lowpass';
    lp.Q.value = 1.4;
    lp.frequency.setValueAtTime((ev.cut || 2800) * 1.25, t);
    lp.frequency.exponentialRampToValueAtTime(620, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.26 * lvl, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    lp.connect(g);
    g.connect(pickPanM(ev.pan));
    if (ppDelay) g.connect(ppDelay);
    for (const hz of freqs) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = hz;
      o.connect(lp);
      o.start(t); o.stop(t + d + 0.08);
    }
    return;
  }
  if (ev.what === 'acid') {
    const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = f;
    lp.type = 'lowpass'; lp.Q.value = ev.q || 5.5;
    lp.frequency.setValueAtTime((ev.cut || 1300) * 1.45, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(180, (ev.cut || 1300) * 0.28), t + d * 0.85);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.28 * lvl, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(lp); lp.connect(g);
    g.connect(pickPanM(ev.pan));
    if (ppDelay) g.connect(ppDelay);
    o.start(t); o.stop(t + d + 0.03);
    return;
  }
  if (ev.what === 'pluck') {
    const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = f;
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(ev.cut || 3000, t);
    lp.frequency.exponentialRampToValueAtTime(580, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.26 * lvl, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(lp); lp.connect(g);
    g.connect(pickPanM(ev.pan));
    if (ppDelay) g.connect(ppDelay);
    o.start(t); o.stop(t + d + 0.03);
    return;
  }
  if (ev.what === 'chord' && gtr) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.32 * lvl, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    g.connect(gtr);
    for (const [hz, det] of [[f, -6], [f, 6], [f * 1.498, 0]]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = hz; o.detune.value = det;
      o.connect(g);
      o.start(t); o.stop(t + d + 0.04);
    }
    return;
  }
  if (ev.what === 'chug' && chug) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.42 * lvl, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    g.connect(chug);
    for (const [hz, det] of [[f, -5], [f * 1.498, 5]]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = hz; o.detune.value = det;
      o.connect(g);
      o.start(t); o.stop(t + d + 0.03);
    }
    return;
  }
  if (ev.what === 'lead' && leadBus) {
    const g = ctx.createGain(), depth = ctx.createGain();
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(f * 0.015, t + Math.min(0.24, d * 0.65));
    if (leadLFO) {
      leadLFO.connect(depth);
    } else {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.8;
      lfo.connect(depth);
      lfo.start(t); lfo.stop(t + d + 0.06);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.30 * lvl, t + 0.018);
    g.gain.setTargetAtTime(0.0001, t + Math.max(0.04, d - 0.05), 0.03);
    g.connect(leadBus);
    for (const det of [-7, 7]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(ev.slide ? f * 0.94 : f, t);
      if (ev.slide) o.frequency.exponentialRampToValueAtTime(f, t + 0.07);
      o.detune.value = det;
      depth.connect(o.frequency);
      o.connect(g);
      o.start(t); o.stop(t + d + 0.06);
    }
  }
}

/// Render `track` offline to a seamless stereo AudioBuffer with group buses, stereo effects, room reverb, compression, and RMS normalisation.
export async function render(track, rate = 32000) {
  const OAC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  if (!OAC) throw new Error('OfflineAudioContext unavailable');

  const len = lengthOf(track);
  const lenSamples = Math.max(1, Math.round(len * rate));
  const tailSamples = Math.round(2.0 * rate);
  const ctx = new OAC(2, lenSamples + tailSamples, rate);

  // Master compressor and group buses.
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 18;
  comp.ratio.value = 4;
  comp.attack.value = 0.008;
  comp.release.value = 0.14;
  comp.connect(ctx.destination);

  const drums = ctx.createGain(); drums.gain.value = 0.95;
  const drumAir = ctx.createBiquadFilter(); drumAir.type = 'highshelf'; drumAir.frequency.value = 6500; drumAir.gain.value = 2.5;
  drums.connect(drumAir); drumAir.connect(comp);

  const bass = ctx.createGain();
  bass.gain.value = track.style === 'dangdut' ? 0.70 : track.style === 'electro' ? 0.72 : track.style === 'breakbeat' ? 0.78 : 0.76;
  const bassHP = ctx.createBiquadFilter(); bassHP.type = 'highpass'; bassHP.frequency.value = 42;
  bass.connect(bassHP); bassHP.connect(comp);

  const music = ctx.createGain(); music.gain.value = 0.90;
  const musicHP = ctx.createBiquadFilter(); musicHP.type = 'highpass'; musicHP.frequency.value = 185;
  const musicDeHarsh = ctx.createBiquadFilter(); musicDeHarsh.type = 'peaking'; musicDeHarsh.frequency.value = 3200; musicDeHarsh.Q.value = 1.4; musicDeHarsh.gain.value = -2.0;
  const musicAir = ctx.createBiquadFilter(); musicAir.type = 'highshelf'; musicAir.frequency.value = 6200; musicAir.gain.value = 4.5;
  music.connect(musicHP); musicHP.connect(musicDeHarsh); musicDeHarsh.connect(musicAir); musicAir.connect(comp);

  // Shared fixed evenly-spaced stereo pan buses so wide imaging costs only 16 nodes total.
  const makePans = (target, vals) => vals.map(p => {
    const pan = ctx.createStereoPanner();
    pan.pan.value = p;
    pan.connect(target);
    return pan;
  });
  const panM = makePans(music, [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]);
  const panD = makePans(drums, [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75]);

  const room = buildRoom(ctx, panM);

  // Shared vibrato LFOs save 1 node per suling/lead note.
  let sulingLFO = null, leadLFO = null;
  if (track.style === 'dangdut' || track.id === 'pasir') {
    sulingLFO = ctx.createOscillator();
    sulingLFO.frequency.value = 5.5;
    sulingLFO.start(0);
    sulingLFO.stop(len + 1.0);
  }
  if (track.style === 'rock') {
    leadLFO = ctx.createOscillator();
    leadLFO.frequency.value = 5.8;
    leadLFO.start(0);
    leadLFO.stop(len + 1.0);
  }

  // Shared wide pad buses (lowpass + silky air shelf above 5.8 kHz) for dangdut & electro.
  let padLPL = null, padLPR = null, bassDuck = null, padDuckL = null, padDuckR = null;
  if (track.style === 'dangdut' || track.style === 'electro') {
    const padCut = track.id === 'senja' ? 2400 : track.id === 'gelap' ? 2200 : track.id === 'pasir' ? 3600 : 3400;
    padLPL = ctx.createBiquadFilter(); padLPL.type = 'lowpass'; padLPL.Q.value = 0.55; padLPL.frequency.value = padCut;
    padLPR = ctx.createBiquadFilter(); padLPR.type = 'lowpass'; padLPR.Q.value = 0.55; padLPR.frequency.value = padCut;
    const padAirL = ctx.createBiquadFilter(); padAirL.type = 'highshelf'; padAirL.frequency.value = 5800; padAirL.gain.value = 6.0;
    const padAirR = ctx.createBiquadFilter(); padAirR.type = 'highshelf'; padAirR.frequency.value = 5800; padAirR.gain.value = 6.0;
    padLPL.connect(padAirL);
    padLPR.connect(padAirR);
    if (track.style === 'electro') {
      bassDuck = ctx.createGain(); bassDuck.gain.value = 1; bassDuck.connect(bass);
      padDuckL = ctx.createGain(); padDuckL.gain.value = 1; padDuckL.connect(panM[0]);
      padDuckR = ctx.createGain(); padDuckR.gain.value = 1; padDuckR.connect(panM[8]);
      padAirL.connect(padDuckL);
      padAirR.connect(padDuckR);
    } else {
      padAirL.connect(panM[0]);
      padAirR.connect(panM[8]);
    }
  }

  // Shared dangdut stereo buses: chk doubled 12 ms hard L/R + reed-organ dual-LFO stereo chorus.
  let chkBus = null, chkPickBus = null, organBus = null;
  if (track.style === 'dangdut') {
    chkBus = ctx.createBiquadFilter(); chkBus.type = 'bandpass'; chkBus.frequency.value = 1950; chkBus.Q.value = 1.3;
    const chkDelay = ctx.createDelay(0.05); chkDelay.delayTime.value = 0.012;
    const chkAP = ctx.createBiquadFilter(); chkAP.type = 'allpass'; chkAP.frequency.value = 1200; chkAP.Q.value = 0.9;
    const chkRTrim = ctx.createGain(); chkRTrim.gain.value = 0.92;
    chkBus.connect(panM[0]);
    chkBus.connect(chkDelay);
    chkDelay.connect(chkAP);
    chkAP.connect(chkRTrim);
    chkRTrim.connect(panM[8]);

    chkPickBus = ctx.createGain(); chkPickBus.gain.value = 1.0;
    chkPickBus.connect(panM[0]);
    chkPickBus.connect(chkDelay);

    organBus = ctx.createBiquadFilter(); organBus.type = 'bandpass'; organBus.frequency.value = 1550; organBus.Q.value = 1.6;
    const oDry = ctx.createGain(); oDry.gain.value = 0.45;
    organBus.connect(oDry); oDry.connect(panM[4]);
    organBus.connect(room);
    for (const [base, rateHz, depthS, outG, dest] of [[0.014, 0.42, 0.0055, 0.65, panM[0]], [0.020, 0.57, 0.006, 0.65, panM[8]]]) {
      const dl = ctx.createDelay(0.05); dl.delayTime.value = base;
      const lfo = ctx.createOscillator(); lfo.frequency.value = rateHz;
      const dp = ctx.createGain(); dp.gain.value = depthS;
      const og = ctx.createGain(); og.gain.value = outG;
      lfo.connect(dp); dp.connect(dl.delayTime);
      organBus.connect(dl); dl.connect(og); og.connect(dest);
      lfo.start(0); lfo.stop(len + 1.0);
    }
  }

  // Shared dotted-8th ping-pong delay for electro (acid + pluck) and breakbeat (stab).
  let ppDelay = null;
  if (track.style === 'electro' || track.style === 'breakbeat') {
    const dt = Math.min(0.48, (60 / track.bpm) * 0.75);
    ppDelay = ctx.createGain(); ppDelay.gain.value = 0.58;
    const dlL = ctx.createDelay(0.6); dlL.delayTime.value = dt;
    const dlR = ctx.createDelay(0.6); dlR.delayTime.value = dt;
    const lpL = ctx.createBiquadFilter(); lpL.type = 'lowpass'; lpL.frequency.value = 2600;
    const lpR = ctx.createBiquadFilter(); lpR.type = 'lowpass'; lpR.frequency.value = 2300;
    const fbL = ctx.createGain(); fbL.gain.value = 0.42;
    const fbR = ctx.createGain(); fbR.gain.value = 0.42;
    const outL = ctx.createGain(); outL.gain.value = 0.78;
    const outR = ctx.createGain(); outR.gain.value = 0.78;
    ppDelay.connect(dlL);
    dlL.connect(lpL); lpL.connect(outL); outL.connect(panM[1]); // -0.75
    lpL.connect(fbL); fbL.connect(dlR);
    dlR.connect(lpR); lpR.connect(outR); outR.connect(panM[7]); // +0.75
    lpR.connect(fbR); fbR.connect(dlL);
  }

  // Breakbeat reese stereo chorus (>165 Hz) while sub stays strictly mono below.
  let reeseBus = null;
  if (track.style === 'breakbeat') {
    reeseBus = ctx.createBiquadFilter(); reeseBus.type = 'highpass'; reeseBus.frequency.value = 165;
    const rDry = ctx.createGain(); rDry.gain.value = 0.72;
    reeseBus.connect(rDry); rDry.connect(panM[4]);
    for (const [base, rateHz, depthS, outG, dest] of [[0.011, 0.45, 0.004, 0.48, panM[1]], [0.017, 0.61, 0.004, 0.48, panM[7]]]) {
      const dl = ctx.createDelay(0.05); dl.delayTime.value = base;
      const lfo = ctx.createOscillator(); lfo.frequency.value = rateHz;
      const dp = ctx.createGain(); dp.gain.value = depthS;
      const og = ctx.createGain(); og.gain.value = outG;
      lfo.connect(dp); dp.connect(dl.delayTime);
      reeseBus.connect(dl); dl.connect(og); og.connect(dest);
      lfo.start(0); lfo.stop(len + 1.0);
    }
  }

  // Shared rock amp/cabinet buses: tanh WaveShaper -> cabinet lowpass, wide L/R rhythm, centered lead.
  let gtr = null, chug = null, leadBus = null;
  if (track.style === 'rock') {
    const makeCab = (drive, lpHz, outGain, panPos, midBoost, sendRoom, doubleRight) => {
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 115;
      const ws = ctx.createWaveShaper(); ws.curve = makeDriveCurve(drive);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = lpHz;
      const og = ctx.createGain(); og.gain.value = outGain;
      const pn = ctx.createStereoPanner(); pn.pan.value = panPos;
      hp.connect(ws);
      if (midBoost) {
        const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1750; pk.Q.value = 1.1; pk.gain.value = midBoost;
        ws.connect(pk); pk.connect(lp);
      } else ws.connect(lp);
      lp.connect(og); og.connect(pn); pn.connect(music);
      if (sendRoom) og.connect(room);
      if (doubleRight) {
        const dl = ctx.createDelay(0.05); dl.delayTime.value = 0.014;
        const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2600;
        const dg = ctx.createGain(); dg.gain.value = 0.30;
        og.connect(dl); dl.connect(dlp); dlp.connect(dg); dg.connect(panM[7]);
      }
      return hp;
    };
    const badai = track.id === 'badai';
    const heavy = track.id === 'gelut' || badai;
    gtr = makeCab(badai ? 8.0 : heavy ? 7.5 : 4.5, 4800, 0.50, -0.75, 0, false, true);
    chug = makeCab(badai ? 7.0 : heavy ? 6.5 : 4.0, 2400, 0.54, 0.75, 0, false, false);
    leadBus = makeCab(badai ? 8.8 : heavy ? 8.5 : 5.5, 4800, 0.56, 0.0, 3.0, true, false);
  }

  const nz = buildNoises(ctx, track.id);
  const buses = {
    drums, bass, music, bassDuck, padDuckL, padDuckR, padLPL, padLPR,
    reeseBus, chkBus, chkPickBus, organBus, sulingLFO, leadLFO, ppDelay,
    gtr, chug, leadBus, room, panM, panD,
  };
  const events = score(track);
  for (let i = 0; i < events.length; i++) scheduleEvent(ctx, events[i], buses, nz);

  const raw = await ctx.startRendering();
  return foldAndNormalise(ctx, raw, lenSamples);
}

// ------------------------------------------------------------------------------------ jukebox

const nowMs = () => (globalThis.performance ? globalThis.performance.now() : Date.now());

/// Plays background music alongside Soundscape: owns its own gain on ctx.destination, LRU caches 3 rendered loops, and handles hysteresis & fades.
export class Jukebox {
  constructor(sound) {
    this.sound = sound;
    this._baseGain = 0.5;
    this._level = 1;
    this._muffle = 0;
    this._lastMuted = null;
    this._cache = new Map(); // id -> AudioBuffer (LRU order)
    this._out = null;
    this._duck = null;
    this._filter = null;
    this._active = null; // { src, gain, track }
    this._ctx = null;
    this._moment = null;
    this._pendingMoment = null;
    this._pendingSince = 0;
    this._urgentUntil = 0;
    this._startedAt = 0;
    this._lastNow = 0;
    this._lastId = null;
    this._loadingId = null;
    this._pickIdx = 0;
    this._gen = 0;
    this._ready = new Map(); // the pieces that cannot be waited for: a fight, a race
  }

  /// Makes the urgent pieces ahead, one at a time, once something is playing: rendering one takes seconds in the middle of a game.
  async prepare() {
    if (this._preparing) return;
    this._preparing = true;
    for (const moment of ['fight', 'race']) {
      const id = MOMENTS[moment][0];
      try { const buf = await render(TRACK_BY_ID[id], 32000); if (buf) this._ready.set(id, buf); } catch { /* made when it is asked for */ }
    }
  }

  get now() {
    return this._active ? this._active.track : null;
  }

  get muted() {
    return !!this.sound?.muted;
  }

  _readyCtx() {
    const ctx = this.sound?.ctx;
    const OAC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    if (!ctx || !OAC || ctx.state === 'suspended' || ctx.state === 'closed') return null;
    if (this._ctx !== ctx) {
      this._ctx = ctx;
      this._out = ctx.createGain();
      this._lastMuted = this.muted;
      this._out.gain.value = this._lastMuted ? 0 : this._baseGain;
      this._out.connect(ctx.destination);
      this._duck = ctx.createGain();
      this._duck.gain.value = this._level;
      this._duck.connect(this._out);
      this._filter = ctx.createBiquadFilter();
      this._filter.type = 'lowpass';
      this._filter.frequency.value = 18000 * Math.pow(500 / 18000, this._muffle);
      this._filter.connect(this._duck);
      this._active = null;
    }
    return ctx;
  }

  _syncMute(ctx) {
    if (!this._out || !ctx) return;
    const m = this.muted;
    if (m === this._lastMuted) return;
    this._lastMuted = m;
    this._out.gain.setTargetAtTime(m ? 0 : this._baseGain, ctx.currentTime, 0.08);
  }

  _pickTrack(ids) {
    if (!ids.length) return null;
    if (ids.length === 1) return TRACK_BY_ID[ids[0]] || null;
    const made = ids.find(id => this._ready.has(id) && id !== this.now?.id);
    if (made) return TRACK_BY_ID[made];
    const avoid = this.now?.id || this._lastId;
    const pool = ids.filter(id => id !== avoid);
    const chosen = pool[this._pickIdx % pool.length];
    this._pickIdx += 1;
    return TRACK_BY_ID[chosen] || TRACK_BY_ID[ids[0]] || null;
  }

  _touchCache(id, buf) {
    if (buf) {
      this._cache.delete(id);
      this._cache.set(id, buf);
      while (this._cache.size > 3) {
        const oldest = this._cache.keys().next().value;
        if (oldest === this.now?.id && this._cache.size > 1) {
          const keep = this._cache.get(oldest);
          this._cache.delete(oldest);
          this._cache.set(oldest, keep);
        } else {
          this._cache.delete(oldest);
        }
      }
    } else if (this._cache.has(id)) {
      const hit = this._cache.get(id);
      this._cache.delete(id);
      this._cache.set(id, hit);
      return hit;
    }
    return buf || null;
  }

  _fadeOutActive(ctx, fade) {
    const old = this._active;
    this._active = null;
    if (!old) return;
    const t = ctx.currentTime;
    try {
      old.gain.gain.cancelScheduledValues(t);
      old.gain.gain.setValueAtTime(old.gain.gain.value, t);
      old.gain.gain.linearRampToValueAtTime(0, t + fade);
      old.src.stop(t + fade + 0.1);
    } catch { /* already stopped */ }
  }

  _startBuffer(ctx, track, buf, fade, tMs) {
    this._fadeOutActive(ctx, fade);
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + fade);
    gain.connect(this._filter);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(gain);
    src.start(t);
    this._active = { src, gain, track };
    this._lastId = track.id;
    this._startedAt = tMs;
    setTimeout(() => this.prepare(), 4000);
  }

  _switchTo(ctx, moment, fade, tMs, forceRotate = false) {
    const ids = MOMENTS[moment];
    this._moment = moment;
    if (!ids || !ids.length) {
      this._gen += 1;
      this._fadeOutActive(ctx, fade);
      return;
    }
    // Same track style already playing: keep it rolling without restart (unless rotating after 3 loops).
    if (!forceRotate && this.now && ids.some(id => TRACK_BY_ID[id]?.style === this.now.style)) {
      return;
    }
    const track = this._pickTrack(ids);
    if (!track) return;
    const gen = ++this._gen;
    const cached = this._ready.get(track.id) || this._touchCache(track.id);
    if (cached) {
      this._startBuffer(ctx, track, cached, fade, tMs);
      return;
    }
    if (this._loadingId === track.id) return;
    this._loadingId = track.id;
    try {
      Promise.resolve(render(track, 32000)).then(buf => {
        if (this._loadingId === track.id) this._loadingId = null;
        if (!buf) return;
        this._touchCache(track.id, buf);
        const live = this._readyCtx();
        if (!live || gen !== this._gen) return;
        this._syncMute(live);
        this._startBuffer(live, track, buf, fade, this._lastNow || nowMs());
      }).catch(() => {
        if (this._loadingId === track.id) this._loadingId = null;
      });
    } catch {
      this._loadingId = null;
    }
  }

  /// Ask for the music matching `moment` at timestamp `now` (ms).
  want(moment, now) {
    const ctx = this._readyCtx();
    if (!ctx || !(moment in MOMENTS)) return;
    this._syncMute(ctx);
    const t = typeof now === 'number' && Number.isFinite(now) ? now : nowMs();
    this._lastNow = t;
    const urgent = URGENT.has(moment);

    if (urgent) {
      this._urgentUntil = t + 8000;
      this._pendingMoment = null;
      if (moment !== this._moment) this._switchTo(ctx, moment, 0.5, t);
    } else if (this._moment === null) {
      this._pendingMoment = null;
      this._switchTo(ctx, moment, 2.5, t);
    } else if (URGENT.has(this._moment) && t < this._urgentUntil) {
      // Hold the urgent cue for at least 8 s after it ends.
      if (this._pendingMoment !== moment) {
        this._pendingMoment = moment;
        this._pendingSince = t;
      }
    } else if (moment !== this._moment) {
      if (this._pendingMoment !== moment) {
        this._pendingMoment = moment;
        this._pendingSince = t;
      }
      if (t - this._pendingSince >= 6000) {
        this._pendingMoment = null;
        this._switchTo(ctx, moment, 2.5, t);
      }
    } else {
      this._pendingMoment = null;
    }

    // Rotate to another track of the same moment after 3 full loops.
    const ids = MOMENTS[this._moment];
    if (this.now && ids && ids.length > 1 && t - this._startedAt >= lengthOf(this.now) * 3000) {
      this._switchTo(ctx, this._moment, 2.5, t, true);
    }
  }

  /// Duck or restore music volume (0 to 1) over `secs` seconds.
  level(v, secs = 0.6) {
    const next = clamp(Number.isFinite(v) ? v : 1, 0, 1);
    if (Math.abs(next - this._level) <= 0.01) return;
    this._level = next;
    const ctx = this._readyCtx();
    if (!ctx || !this._duck) return;
    this._syncMute(ctx);
    const tc = Math.max(0.02, secs / 3);
    this._duck.gain.setTargetAtTime(this._level, ctx.currentTime, tc);
  }

  /// Lowpass muffle (0 = 18 kHz open, 1 = 500 Hz underwater/fainting).
  muffle(k) {
    const next = clamp(Number.isFinite(k) ? k : 0, 0, 1);
    if (Math.abs(next - this._muffle) <= 0.01) return;
    this._muffle = next;
    const ctx = this._readyCtx();
    if (!ctx || !this._filter) return;
    const hz = 18000 * Math.pow(500 / 18000, this._muffle);
    this._filter.frequency.setTargetAtTime(hz, ctx.currentTime, 0.08);
  }

  /// Fade out and clear playback state.
  stop() {
    this._gen += 1;
    this._moment = null;
    this._pendingMoment = null;
    this._urgentUntil = 0;
    const ctx = this._ctx;
    if (ctx && ctx.state !== 'closed') this._fadeOutActive(ctx, 0.25);
    else this._active = null;
  }
}
