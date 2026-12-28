// Island Story: who people are. A neighbour or a regular of a town (people.json in its folder) has a trade, a past, people
// they care about, things they like to talk of and a temper; whoever has none of it written, and every passer-by, gets a
// lighter one here, always the same for the same person. All of them are made up. Nothing here moves or speaks: lives.js
// makes them live, parley.js makes them talk.
//
// temper, 0 to 1: warm (goes towards people), calm (forgives), curious (asks back), busy (has things to do).
// ties: how one stands with someone else and what one says of them. `about`: what one has to say on a subject.

export const SUBJECTS = ['riz', 'cuisine', 'surf', 'mer', 'temple', 'musique', 'marche', 'scooter', 'famille', 'touristes', 'meteo', 'animaux', 'travail', 'village', 'sport', 'soir'];
export const CALLED = { riz: 'the rice field', cuisine: 'cooking', surf: 'surfing', mer: 'the sea', temple: 'the temple', musique: 'the gamelan', marche: 'the market', scooter: 'the road', famille: 'family', touristes: 'the visitors', meteo: 'the weather', animaux: 'the local animals', travail: 'work', village: 'the village', sport: 'sport', soir: 'evenings out' };

const temper = (warm, calm, curious, busy) => ({ warm, calm, curious, busy });

// ------------------------------------------------------------------------------------------------ those one only crosses

const TRADES = {
  local: [['mason', 'I’m putting up the walls of a villa over there. Cement in the morning, dust in the afternoon.', 'travail'], ['seamstress', 'I sew kebaya. Right now it’s three weddings and one machine.', 'famille'], ['gardener', 'I trim hedges. They grow back before I’ve put the shears away.', 'riz'],
    ['cook', 'I cook in the evenings. In the daytime I look for limes.', 'cuisine'], ['university student', 'I have an exam tomorrow, so naturally I’m out for a walk.', 'musique'], ['driver', 'I drive people to the airport. They arrive stressed and leave sad.', 'scooter'], ['receptionist', 'I run the desk of a small guesthouse. Mostly I know the wifi passwords.', 'touristes'], ['potter', 'I throw bowls. One in three stands up, that’s a good average.', 'marche']],
  visitor: [['photographer', 'I photograph doors. There are beautiful ones here, and they don’t move.', 'temple'], ['on holiday', 'Nothing, and I take it very seriously.', 'mer'], ['French teacher', 'I’m preparing my classes for September. Well, I’m looking at them.', 'touristes'], ['graphic designer', 'I’m drawing a coconut logo. This is the eleventh.', 'travail'], ['cook', 'I taste everything, I note everything, and I’ll get it all wrong at home.', 'cuisine'], ['diver', 'I’m waiting for a boat to Lembongan. It’s waiting too, apparently.', 'mer']],
};
const TOWNS_OF = { local: ['from Tabanan', 'from Kerobokan', 'from Mengwi', 'from Ubud', 'from Gianyar', 'from Singaraja', 'from Lombok', 'from Java'], visitor: ['from Lyon', 'from Lisbon', 'from Seoul', 'from Melbourne', 'from Berlin', 'from Montréal', 'from Mumbai', 'from Brussels'] };
const part = (seed, salt) => { let h = Math.imul(seed + 1 ^ salt * 0x9e3779b1, 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/// Somebody met in passing, always the same for the same seed.
export function passing(seed, local) {
  const side = local ? 'local' : 'visitor', of = (list, salt) => list[Math.floor(part(seed, salt) * list.length)];
  const [job, does, like] = of(TRADES[side], 1);
  return { job, does, from: (local ? 'I’m ' : 'I’ve just come ') + of(TOWNS_OF[side], 2) + '.', likes: [like], bores: [], ties: {}, about: {}, temper: temper(0.2 + 0.75 * part(seed, 3), 0.3 + 0.65 * part(seed, 4), 0.2 + 0.6 * part(seed, 5), 0.2 + 0.7 * part(seed, 6)), passing: true };
}

/// Everything about one person: what is written of them, with what is missing filled in. `does`: what the kind of people
/// they are lives from and is like (looks.js, KIN).
export function soulOf(base, seed = 7, local = true, woman = false, does = null) {
  const light = passing(seed, local); if (does) { const { temper: [w, c, q, b], ...rest } = does, near = (v, i) => Math.max(0.05, Math.min(0.98, v + 0.3 * (Object.values(light.temper)[i] - 0.5))); Object.assign(light, rest, { temper: temper(near(w, 0), near(c, 1), near(q, 2), near(b, 3)) }); }
  const own = Object.fromEntries(Object.entries(base || {}).filter(([, v]) => v !== undefined));
  return { ...light, ...own, passing: !base, local, woman, name: own.name || null };
}
