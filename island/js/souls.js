// Island Story: who people are. A neighbour or a regular of a town (people.json in its folder) has a trade, a past, people
// they care about, things they like to talk of and a temper; whoever has none of it written, and every passer-by, gets a
// lighter one here, always the same for the same person. All of them are made up. Nothing here moves or speaks: lives.js
// makes them live, parley.js makes them talk.
//
// temper, 0 to 1: warm (goes towards people), calm (forgives), curious (asks back), busy (has things to do).
// ties: how one stands with someone else and what one says of them. `about`: what one has to say on a subject.

export const SUBJECTS = ['riz', 'cuisine', 'surf', 'mer', 'temple', 'musique', 'marche', 'scooter', 'famille', 'touristes', 'meteo', 'animaux', 'travail', 'village', 'sport', 'soir'];
export const CALLED = { riz: 'la rizière', cuisine: 'la cuisine', surf: 'le surf', mer: 'la mer', temple: 'le temple', musique: 'le gamelan', marche: 'le marché', scooter: 'la route', famille: 'la famille', touristes: 'les visiteurs', meteo: 'le temps', animaux: 'les bêtes du quartier', travail: 'le travail', village: 'le village', sport: 'le sport', soir: 'les soirées' };

const temper = (warm, calm, curious, busy) => ({ warm, calm, curious, busy });

// ------------------------------------------------------------------------------------------------ those one only crosses

const TRADES = {
  local: [['maçon', 'Je monte les murs d’une villa, là-bas. Du ciment le matin, de la poussière l’après-midi.', 'travail'], ['couturière', 'Je couds des kebaya. En ce moment, trois mariages et une seule machine.', 'famille'], ['jardinier', 'Je taille des haies. Elles repoussent avant que j’aie rangé la cisaille.', 'riz'],
    ['cuisinier', 'Je suis en cuisine le soir. Le jour, je cherche des citrons verts.', 'cuisine'], ['étudiante à la fac', 'J’ai un partiel demain, alors évidemment je me promène.', 'musique'], ['chauffeur', 'Je conduis des gens à l’aéroport. Ils arrivent stressés et repartent tristes.', 'scooter'], ['réceptionniste', 'Je tiens l’accueil d’une petite pension. Je connais surtout les mots de passe du wifi.', 'touristes'], ['potière', 'Je tourne des bols. Un sur trois tient debout, c’est une bonne moyenne.', 'marche']],
  visitor: [['photographe', 'Je photographie des portes. Il y en a de très belles ici, et elles ne bougent pas.', 'temple'], ['en vacances', 'Rien, et je le fais très sérieusement.', 'mer'], ['prof de français', 'Je prépare mes cours de septembre. Enfin, je les regarde.', 'touristes'], ['graphiste', 'Je dessine un logo de noix de coco. C’est le onzième.', 'travail'], ['cuisinière', 'Je goûte tout, je note tout, et je reproduirai très mal.', 'cuisine'], ['plongeur', 'J’attends un bateau pour Lembongan. Il attend aussi, apparemment.', 'mer']],
};
const TOWNS_OF = { local: ['de Tabanan', 'de Kerobokan', 'de Mengwi', 'd’Ubud', 'de Gianyar', 'de Singaraja', 'de Lombok', 'de Java'], visitor: ['de Lyon', 'de Lisbonne', 'de Séoul', 'de Melbourne', 'de Berlin', 'de Montréal', 'de Bombay', 'de Bruxelles'] };
const part = (seed, salt) => { let h = Math.imul(seed + 1 ^ salt * 0x9e3779b1, 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/// Somebody met in passing, always the same for the same seed.
export function passing(seed, local, woman) {
  const side = local ? 'local' : 'visitor', of = (list, salt) => list[Math.floor(part(seed, salt) * list.length)];
  // a trade that is named for a woman goes to one, and the other way round; the rest suits anyone
  const HERS = /ière$|euse$|ante$/, HIS = /eur$|ier$|çon$/, list = TRADES[side].filter(([job]) => (woman ? !HIS.test(job) : !HERS.test(job))), [job, does, like] = of(list, 1);
  return { job, does, from: (local ? 'Je viens ' : 'J’arrive ') + of(TOWNS_OF[side], 2) + '.', likes: [like], bores: [], ties: {}, about: {}, temper: temper(0.2 + 0.75 * part(seed, 3), 0.3 + 0.65 * part(seed, 4), 0.2 + 0.6 * part(seed, 5), 0.2 + 0.7 * part(seed, 6)), passing: true };
}

/// Everything about one person: what is written of them, with what is missing filled in. `does`: what the kind of people
/// they are lives from and is like (looks.js, KIN).
export function soulOf(base, seed = 7, local = true, woman = false, does = null) {
  const light = passing(seed, local, woman); if (does) { const { temper: [w, c, q, b], ...rest } = does, near = (v, i) => Math.max(0.05, Math.min(0.98, v + 0.3 * (Object.values(light.temper)[i] - 0.5))); Object.assign(light, rest, { temper: temper(near(w, 0), near(c, 1), near(q, 2), near(b, 3)) }); }
  const own = Object.fromEntries(Object.entries(base || {}).filter(([, v]) => v !== undefined));
  return { ...light, ...own, passing: !base, local, woman, name: own.name || null };
}
