// Island Story: a body that lives. Hunger, thirst, breath, tiredness and health answer to what one does, to the hour and to
// the heat; training, food and rest change the body itself, slowly, over days of play. This file is the rules alone: no
// page, no picture. body.js is taken by the sculpt; the visitor's own body in the town is wellbeing.js, the gym is gym.js.
//
// Everything is out of a hundred. `food` and `water` are what is left (hunger and thirst are what is missing), `energy` the
// breath one has for running or lifting, `tired` what only rest takes away. Figures are the game's, not medical advice.
//
// The orders of size are those of a healthy adult, on the island's clock (a day is forty minutes): about three days without
// water before one is in danger, weeks without food, two nights without sleep; 2.5 to 3 litres of water a day at rest in
// the heat, and up to a litre or so more for each hour of hard running. Nobody in good health drops for having missed a
// meal or stood in the sun for a quarter of an hour: it takes neglect, and one is warned long before (wellbeing.js).

export const DAY = 2400;                                      // seconds of play in a day of the island
export const LOW = 25, EMPTY = 8;
export const SPENT = 0, FRESH = 24;                           // out of breath at nothing left; running again past this much
const clamp = (v, a = 0, b = 100) => Math.min(b, Math.max(a, v));
const HOT = { day: 1, golden: 0.62, dawn: 0.34, evening: 0.3 };

/// The four as they arrive, adults in good health: fitness, muscle and fat, each from 0 to 100.
export const FRAMES = {
  komang: { fit: 62, muscle: 60, fat: 24 }, dian: { fit: 64, muscle: 46, fat: 27 }, lea: { fit: 58, muscle: 42, fat: 28 }, jake: { fit: 66, muscle: 64, fat: 22 },
};
/// What a healthy adult spends, in points a second of play. Water: a hundred points are a tenth of the body's weight, gone in some
/// two days and a half at rest. Food: what is stored for use at once. `run`, `walk`, `work`: how many times more than at rest.
export const SPENDS = { water: { rest: 1 / 60, walk: 0.45, run: 1.5, work: 1.5 }, food: { rest: 1 / 74, walk: 0.2, run: 0.9, work: 1 }, tired: { rest: 1 / 56, walk: 0.1, run: 0.9, work: 0.8 } };
/// What neglect costs in health, in points a second: nothing to drink (a day of the island and a bit from the last drop), nothing to
/// eat (days), no sleep, far too much alcohol; and what comes back to whoever eats, drinks and sleeps.
export const HARMS = { water: 1 / 27, food: 1 / 160, tired: 1 / 200, drunk: 1 / 60 }, HEALS = 1 / 9;
const WOMEN = new Set(['dian', 'lea']), TALL = { komang: 1.77, dian: 1.66, lea: 1.71, jake: 1.84 };

/// What a mouthful brings: food, water, energy at once, and protein, which muscle is made of.
export const FOOD = {
  nasi: { food: 58, water: 6, energy: 14, protein: 30 }, sate: { food: 38, water: 3, energy: 10, protein: 46 }, betutu: { food: 52, water: 4, energy: 12, protein: 52 },
  ikan: { food: 36, water: 5, energy: 8, protein: 48 }, tipat: { food: 42, water: 6, energy: 12, protein: 24 }, beras: { food: 40, water: 4, energy: 12, protein: 10 },
  injin: { food: 28, water: 6, energy: 16, protein: 8 }, laklak: { food: 18, water: 2, energy: 14, protein: 4 }, keripik: { food: 14, water: -3, energy: 8, protein: 2 },
  manggis: { food: 14, water: 12, energy: 8, protein: 2 }, pisang: { food: 18, water: 5, energy: 14, protein: 3 }, rambutan: { food: 12, water: 12, energy: 7, protein: 2 },
  serundeng: { food: 56, water: 4, energy: 14, protein: 38 }, mie: { food: 50, water: 6, energy: 13, protein: 16 }, kentang: { food: 34, water: -2, energy: 10, protein: 5 }, gorengan: { food: 26, water: 1, energy: 14, protein: 4 }, roti: { food: 30, water: 0, energy: 15, protein: 7 }, jagung: { food: 22, water: 6, energy: 10, protein: 5 },
  americano: { food: 1, water: 18, energy: 20, protein: 0 }, cappuccino: { food: 6, water: 16, energy: 18, protein: 4 }, kopisusu: { food: 7, water: 24, energy: 20, protein: 3 },
  jeruk: { food: 5, water: 40, energy: 9, protein: 1 }, air: { food: 0, water: 55, energy: 4, protein: 0 }, kelapa: { food: 6, water: 52, energy: 10, protein: 1 }, kopi: { food: 1, water: 14, energy: 20, protein: 0 },
  haribaik: { food: 4, water: 14, energy: 16, protein: 1 }, rosella: { food: 3, water: 44, energy: 8, protein: 0 },
};
/// Alcohol fills nobody: it dries, it tires, and it is fat in the end.
const DRUNK = { food: 2, water: -7, energy: -6, protein: 0 };

const number = (v, or, a = 0, b = 100) => (Number.isFinite(v) ? clamp(v, a, b) : or);
const object = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

/// Who somebody is called now, from an older save: one of them took another name, and one is no longer played.
export const renamed = id => ({ kadek: 'dian', rafi: 'komang' }[id] || id);

/// One of the four as they are now: `lift` and `run` are the training the body has not answered yet.
export function frame(raw, who) {
  const r = object(raw), base = FRAMES[who] || FRAMES.komang;
  return { fit: number(r.fit, base.fit), muscle: number(r.muscle, base.muscle), fat: number(r.fat, base.fat), lift: number(r.lift, 0, 0, 3), run: number(r.run, 0, 0, 3) };
}

/// One line of the training book: { d, ex, kg, n, m, s }: the day, the exercise, the load, how many, metres and seconds.
const line = l => {
  const r = object(l);
  return typeof r.ex === 'string' && /^[a-z]{2,12}$/.test(r.ex) && Number.isFinite(r.d) ? { d: Math.max(1, Math.floor(r.d)), ex: r.ex, kg: number(r.kg, 0, 0, 400), n: Math.floor(number(r.n, 0, 0, 200)), m: Math.round(number(r.m, 0, 0, 1e5)), s: Math.round(number(r.s, 0, 0, 1e5)) } : null;
};
export const BOOK = 60;

/// The body read back from a save. A save from before it had one starts rested and fed; anything odd falls back.
export function vitals(raw) {
  const r = object(raw);
  return {
    health: number(r.health, 100), food: number(r.food, 82), water: number(r.water, 84), energy: number(r.energy, 100), tired: number(r.tired, 12), protein: number(r.protein, 40),
    slept: number(r.slept, 0, 0, 1e9),                                                       // seconds that went by asleep: they count as time, not as play
    adult: 1,                                                                                // a save from before they were all in good health: nobody is left weaker than they now arrive
    who: Object.fromEntries(Object.entries(object(r.who)).map(([id, f]) => [renamed(id), f]).filter(([id]) => FRAMES[id]).map(([id, f]) => { const now = frame(f, id), base = FRAMES[id]; if (!r.adult) { now.fit = Math.max(now.fit, base.fit); now.muscle = Math.max(now.muscle, base.muscle); now.fat = Math.min(now.fat, Math.max(base.fat, now.fat - 8)); } return [id, now]; })),
    pass: number(r.pass, 0, 0, 1e9),                                                         // the moment the gym's membership ends
    book: Array.isArray(r.book) ? r.book.map(line).filter(Boolean).slice(-BOOK) : [],
    best: Object.fromEntries(Object.entries(object(r.best)).filter(([ex, v]) => /^[a-z]{2,12}$/.test(ex) && Number.isFinite(v) && v > 0).map(([ex, v]) => [ex, Math.min(v, 1e5)])),
    load: Object.fromEntries(Object.entries(object(r.load)).filter(([ex, v]) => /^[a-z]{2,12}$/.test(ex) && Number.isFinite(v) && v > 0).map(([ex, v]) => [ex, Math.min(v, 400)])),
  };
}
export const frameOf = (s, who) => (s.who[who] ||= frame(null, who));

/// How hot it feels, 0 to 1: the hour, and whether there is a roof overhead.
export const heatOf = (sky, shade = false) => (HOT[sky] ?? 1) * (shade ? 0.6 : 1);

/// The most breath one can get back as things stand: tiredness, hunger and thirst take their part.
export const ceiling = s => clamp(100 - s.tired * 0.42 - Math.max(0, LOW - s.food) * 1.1 - Math.max(0, LOW - s.water) * 1.4, 18, 100);

/// Lets `dt` seconds go by. `how`: { speed, running, effort (0 to 1, at the gym), rest (0 standing, 1 sitting, 2 lying), sky, shade,
/// drunk (0 to 100) }. `f` is the frame of the one played.
export function live(s, f, dt, how = {}) {
  const run = how.running ? 1 : 0, walk = !run && how.speed > 0.4 ? 1 : 0, effort = clamp(how.effort || 0, 0, 1), rest = how.rest || 0, heat = heatOf(how.sky, how.shade), k = dt;
  const burn = (rest ? 0.75 : 1) + 0.35 * walk + 1.7 * run + 1.9 * effort;
  const spend = (what, still) => { const q = SPENDS[what]; return q.rest * ((rest ? still : 1) + q.walk * walk + q.run * run + q.work * effort) * k; };
  s.food = clamp(s.food - spend('food', 0.8));
  s.water = clamp(s.water - spend('water', 0.85) * (0.75 + 0.4 * heat));
  s.protein = clamp(s.protein - k / 60);
  const top = ceiling(s), fuel = s.food > EMPTY && s.water > EMPTY ? 1 : 0.5;
  if (run) s.energy = clamp(s.energy - k / (1.1 + f.fit * 0.026) * (1 + 0.12 * heat + 0.7 * effort) * (how.breath ?? 1));            // uphill one is out of breath sooner; `breath`: how much of it the one played spends
  else if (!effort && s.energy < top) s.energy = Math.min(top, s.energy + k / 0.62 * (0.6 + f.fit / 125) * fuel * [walk ? 0.45 : 1, 1.7, 2.2][rest]);
  else if (s.energy > top) s.energy = Math.max(top, s.energy - k / 0.9);
  s.tired = clamp(s.tired + (rest ? [0, -13, -22][rest] * k / 54 : spend('tired', 1)));
  s.winded = s.energy <= SPENT + 0.5 ? true : s.energy > FRESH ? false : !!s.winded;
  // health goes when nothing is left, and comes back with food, water and rest
  const hurts = (s.water <= 0 ? HARMS.water : 0) + (s.food <= 0 ? HARMS.food : 0) + (s.tired >= 100 ? HARMS.tired : 0) + ((how.drunk || 0) > 90 ? HARMS.drunk : 0);
  s.health = clamp(s.health + (hurts ? -hurts : s.food > EMPTY && s.water > EMPTY && s.tired < 92 ? (1 + rest) * HEALS : 0) * k);
  // the body answers to what it was given: a little at a time, better fed and rested than not
  settle(s, f, dt * (rest ? 1 + 0.5 * rest : 1));
  const day = dt / DAY;
  f.fit = clamp(f.fit + (run ? 0 : -0.35 * day), 5);
  f.muscle = clamp(f.muscle - (s.food <= 0 ? 1.4 : f.lift > 0 ? 0 : 0.12) * day, 5);
  f.fat = clamp(f.fat + ((s.food > 72 && burn <= 1 ? 0.7 : 0) - (s.food < 35 ? 0.9 : 0.15) - 26 * run - 14 * effort) * day, 3);
  return s;
}

/// Training turns into fitness and muscle while the hours go by, `dt` seconds of them.
export function settle(s, f, dt) {
  const care = (s.food > LOW ? 1 : 0.35) * (0.5 + 0.5 * s.protein / 100) * (s.tired < 82 ? 1 : 0.6), rate = dt / (DAY * 0.7);
  const lift = Math.min(f.lift, rate), run = Math.min(f.run, rate);
  f.lift -= lift; f.run -= run;
  f.muscle = clamp(f.muscle + lift * care * 1.9 * (1 - f.muscle / 108));
  f.fit = clamp(f.fit + (run + lift * 0.3) * (0.6 + 0.4 * care) * 2.4 * (1 - f.fit / 108));
}

/// Eats or drinks `id`. What does not fit in is stored: that is where fat comes from. Returns what it did.
export function eat(s, f, id, alcohol = false) {
  const g = alcohol ? DRUNK : FOOD[id];
  if (!g) return null;
  const over = Math.max(0, s.food + g.food - 100), was = { food: s.food, water: s.water, energy: s.energy };
  s.food = clamp(s.food + g.food); s.water = clamp(s.water + g.water); s.protein = clamp(s.protein + g.protein);
  s.energy = clamp(s.energy + Math.min(g.energy, Math.max(0, ceiling(s) - s.energy) + (g.energy < 0 ? g.energy : 0)));
  if (id === 'kopi' || id === 'haribaik') s.tired = clamp(s.tired - 8);
  f.fat = clamp(f.fat + over * 0.008 + (alcohol ? 0.08 : 0), 3);
  return { food: s.food - was.food, water: s.water - was.water, energy: s.energy - was.energy, over };
}

/// Sleeps `hours` of the island's: tiredness goes, hunger and thirst come, and the body builds.
export function sleep(s, f, hours) {
  const secs = hours / 24 * DAY;
  s.slept += secs;
  s.tired = clamp(s.tired - hours * 13); s.food = clamp(s.food - hours * 3.4, 4); s.water = clamp(s.water - hours * 4.2, 4);
  s.health = clamp(s.health + hours * 3);
  settle(s, f, secs * 2.2);
  s.energy = ceiling(s); s.winded = false;
  return s;
}

export const wound = (s, points) => { s.health = clamp(s.health - points, 1); };

/// How one gets about in this state: whether one may run, how slow the walk is, how fast one is at best.
export function gaitOf(s, f) {
  const weak = s.food <= 0 || s.water < EMPTY || s.health < 22 || s.tired > 96;
  return { run: !s.winded && s.health > 10, pace: weak ? 0.84 : 1, top: 0.948 + f.fit * 0.0013 };
}

/// The body in figures: height in metres, weight, muscle in kilos, fat as a share of the weight.
export function figures(f, who) {
  const h = TALL[who] || 1.7, woman = WOMEN.has(who), size = (h / (woman ? 1.63 : 1.72)) ** 2.4, share = (woman ? 15.5 : 7.5) + f.fat * 0.27, muscle = (woman ? 18.6 + f.muscle * 0.105 : 25.4 + f.muscle * 0.17) * size;
  return { height: h, muscle, share, weight: ((woman ? 20.6 : 26.6) * size + muscle) / (1 - share / 100) };
}

/// How the body shows it, for the mesh: muscle and fat from -1 to 1 around the one MakeHuman gave them, in steps too small to see.
export const STEPS = 16;
export function shapeOf(f, who) {
  const base = FRAMES[who] || FRAMES.komang, step = v => Math.round(clamp(v, -1, 1) * STEPS) / STEPS;
  return { muscle: step((f.muscle - base.muscle) / 45), fat: step((f.fat - base.fat) / 45) };
}

/// The state one is in, in a word and out of a hundred.
export function condition(s, f) {
  const score = Math.round(clamp(f.fit * 0.42 + f.muscle * 0.3 + (100 - Math.abs(f.fat - 28) * 1.7) * 0.28));
  const word = s.health < 30 ? 'In a bad way' : s.tired > 85 ? 'Worn out' : score > 74 ? 'Built like an athlete' : score > 58 ? 'In great shape' : score > 44 ? 'In good shape' : 'A little rusty';
  return { score, word };
}

/// What the body asks for, the most pressing first: { id, level (1 to say, 2 to warn), text }.
export function needs(s, drunk = 0, heat = 0) {
  const out = [], say = (id, level, text) => out.push({ id, level, text });
  if (s.health < 30) say('health', 2, 'You can barely stand: eat, drink, rest');
  if (s.water < EMPTY) say('water', 2, 'Dehydrated: drink right away'); else if (s.water < LOW) say('water', 1, heat > 0.6 ? 'Dry mouth: it’s hot, drink' : 'You’re thirsty');
  if (s.food < EMPTY) say('food', 2, 'Empty stomach: find something to eat'); else if (s.food < LOW) say('food', 1, 'You’re hungry');
  if (s.tired > 90) say('tired', 2, 'Exhausted: you need to sleep'); else if (s.tired > 72) say('tired', 1, 'You’re getting tired: sit down for a while');
  if (s.winded) say('energy', 1, 'Out of breath');
  if (drunk >= 50) say('drunk', 2, 'Too drunk to drive');
  return out.sort((a, b) => b.level - a.level);
}

// ------------------------------------------------------------------------------------------------ training

/// What one can do at the gym. `max`: the heaviest single lift as a share of the body's weight, for a man and a woman of full
/// muscle; without it the body is the load and `reps` says how many. `group`: what it works. `step`: kilos between two loads.
export const LIFTS = {
  bench: { name: 'Bench press', group: 'Chest, triceps', max: [1.45, 0.86], step: 5, least: 20, gear: 'Barbell' },
  dead: { name: 'Deadlift', group: 'Back, glutes, thighs', max: [2.3, 1.75], step: 5, least: 30, gear: 'Barbell' },
  curl: { name: 'Dumbbell curl', group: 'Biceps', max: [0.3, 0.19], step: 1, least: 3, gear: 'For the pair, each' },
  press: { name: 'Overhead press', group: 'Shoulders', max: [0.42, 0.26], step: 1, least: 4, gear: 'For the pair, each' },
  pull: { name: 'Lat pull-down', group: 'Back, biceps', max: [1.35, 0.95], step: 5, least: 15, gear: 'Pulley' },
  legs: { name: 'Leg extension', group: 'Thighs', max: [1.25, 1.0], step: 5, least: 15, gear: 'Machine' },
  pushup: { name: 'Push-ups', group: 'Chest, arms', reps: [6, 0.42], gear: 'Body weight' },
  crunch: { name: 'Sit-ups', group: 'Abs', reps: [12, 0.4], gear: 'Body weight' },
};
/// And what is done by the clock.
export const TIMED = { run: { name: 'Treadmill', group: 'Breath' }, stretch: { name: 'Stretching', group: 'Recovery' } };

/// The heaviest one could lift once, in kilos.
export function maxOf(ex, f, who) {
  const l = LIFTS[ex];
  return l?.max ? figures(f, who).weight * l.max[WOMEN.has(who) ? 1 : 0] * (0.34 + 0.66 * f.muscle / 100) : 0;
}

/// How many times, fresh: with `kg` in hand, or the body alone.
export function repsAt(ex, f, who, kg = 0) {
  const l = LIFTS[ex];
  if (l.reps) return Math.max(3, Math.round(l.reps[0] + f.muscle * l.reps[1] * (WOMEN.has(who) && ex === 'pushup' ? 0.6 : 1) - Math.max(0, f.fat - 40) * 0.12));
  return Math.max(0, Math.min(30, Math.round(30 * (maxOf(ex, f, who) / kg - 1))));
}

const near = (kg, l) => Math.max(l.least, Math.round(kg / l.step) * l.step);
/// A load for eight to ten clean ones.
export const advised = (ex, f, who) => (LIFTS[ex].max ? near(maxOf(ex, f, who) * 0.76, LIFTS[ex]) : 0);
/// One more or one less step of weight, never past what the body could lift once.
export function heavier(ex, f, who, kg, by) {
  const l = LIFTS[ex];
  return l.max ? clamp(kg + by * l.step, l.least, Math.max(l.least, Math.floor(maxOf(ex, f, who) / l.step) * l.step)) : 0;
}

/// What one repetition costs in breath, and what it asks of the muscle. `rhythm`, 0 to 1: how well it was timed.
export function rep(s, f, ex, who, kg, rhythm = 0.5) {
  const n = repsAt(ex, f, who, kg), l = LIFTS[ex], hard = l.max ? clamp(kg / (maxOf(ex, f, who) || 1), 0, 1) : clamp(1 - n / 60, 0.3, 0.7);
  if (s.energy < 4 || !n) return { done: false, hard };
  s.energy = clamp(s.energy - 92 / (n + 0.6) * (1.12 - 0.24 * rhythm)); s.tired = clamp(s.tired + 0.16); s.water = clamp(s.water - 0.1); s.food = clamp(s.food - 0.05); f.fat = clamp(f.fat - 0.004, 3);
  f.lift = Math.min(3, f.lift + 0.02 * (0.35 + hard) * (0.7 + 0.6 * rhythm) * (f.lift > 1.3 ? 0.25 : 1));            // past a point, more is only tiredness
  return { done: true, hard };
}

/// `dt` seconds on the belt at `v` metres a second.
export function treadmill(s, f, dt, v) {
  const hard = clamp((v - 1.2) / 3.2, 0, 1.2);
  s.energy = clamp(s.energy - dt * (hard * 100 / (70 + f.fit * 1.5)));
  f.run = Math.min(3, f.run + dt * hard * 0.0042 * (f.run > 1.4 ? 0.25 : 1));
  return s.energy > 1;
}

/// Writes a set down. Returns true when it is a best.
export function note(s, l) {
  s.book.push(l);
  if (s.book.length > BOOK) s.book.splice(0, s.book.length - BOOK);
  const mark = l.ex === 'run' ? l.m : l.ex === 'stretch' ? 0 : l.kg ? Math.round(l.kg * (1 + l.n / 30) * 10) / 10 : l.n, was = s.best[l.ex] || 0;
  if (mark <= was) return false;
  s.best[l.ex] = mark;
  return was > 0;
}

/// The gym's prices: how many of the island's days, for how much.
export const PASSES = { jour: { name: 'One day', days: 1, price: 45000 }, semaine: { name: 'One week', days: 7, price: 190000 }, mois: { name: 'One month', days: 30, price: 520000 } };
export const dayOf = time => Math.floor(time / DAY) + 1;
/// The membership after paying for `id` at `time`: what was left is kept.
export const extended = (until, time, id) => Math.max(until, time) + PASSES[id].days * DAY;
