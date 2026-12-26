// Island Story: who one plays, and what they wear. Five people of today's Bali, two who live here and three who came,
// and the outfits most often seen on the island, worn by locals or by visitors. Anyone may wear anything. Each of the five
// has their own clothes from the start; the rest is bought in town (stores.js) and kept. The sarong and sash of a visit to
// the temple are lent to everyone, because a temple asks it of everyone. Names, faces and colours are made up.

export const CAST_KEY = 'mc-story-cast', CLOSET_KEY = 'mc-story-closet';

/// The five: their build, skin and hair, how they carry themselves (looks.js, manner), and what they first wear. Their faces are
/// in features.js. No two are of the same height, build, skin and hair.
export const HEROES = [
  { id: 'komang', name: 'Komang', from: 'Balinais, né à Canggu', body: 'man', skin: 'warm', hair: 'short', hairColor: '#1e1511', eyes: '#3b2314', beard: 'stubble', tall: 0.985, slim: 1.03, shape: { muscle: 0.5, fat: 0.12 }, style: 'adat',
    manner: { sway: 0.95, toes: 0.03, hold: 0.025, chin: 0, lean: 0, beat: 0.9, phase: 0, rest: 'hips', often: 0.4, step: 1 } },
  { id: 'kadek', name: 'Kadek', from: 'Balinaise, d’un village près d’Ubud', body: 'woman', skin: 'medium', hair: 'bun', hairColor: '#17100d', eyes: '#2e1d12', tall: 0.93, slim: 0.93, shape: { muscle: 0.05, fat: -0.12 }, style: 'adat',
    manner: { sway: 1.15, toes: 0, hold: 0, chin: -0.035, lean: 0, beat: 0.8, phase: 1.3, rest: 'clasp', often: 0.5, step: 0.96 } },
  { id: 'rafi', name: 'Rafi', from: 'Javanais, venu de Surabaya pour travailler', body: 'man', skin: 'brown', hair: 'short', hairColor: '#120d0a', eyes: '#2a1a10', tall: 1, slim: 0.92, shape: { muscle: -0.1, fat: -0.55 }, style: 'ojek',
    manner: { sway: 0.8, toes: 0.06, hold: 0, chin: 0.03, lean: 0.02, beat: 1.25, phase: 2.6, rest: 'fold', often: 0.45, step: 1.05 } },
  { id: 'lea', visitor: true, name: 'Léa', from: 'Française, nomade numérique', body: 'woman', skin: 'light', hair: 'long', hairColor: '#6b432b', eyes: '#5d6b3c', tall: 0.98, slim: 0.94, shape: { muscle: 0, fat: 0.12 }, style: 'nomade',
    manner: { sway: 1.05, toes: 0.02, hold: 0, chin: 0, lean: 0.01, beat: 1.1, phase: 3.9, rest: 'hip', often: 0.5, step: 1.04 } },
  { id: 'jake', visitor: true, name: 'Jake', from: 'Australien, venu pour les vagues', body: 'man', skin: 'tan', hair: 'wavy', hairColor: '#80663f', eyes: '#4f6f86', beard: 'full', tall: 1.05, slim: 1.04, shape: { muscle: 0.8, fat: -0.15 }, style: 'surf',
    manner: { sway: 1.2, toes: 0.08, hold: 0.045, chin: -0.02, lean: 0, beat: 0.8, phase: 5.1, rest: 'hips', often: 0.35, step: 1.06 } },
];

/// Skin tones of the five, warmer and more varied than the town's three.
export const HERO_SKINS = { warm: '#a26b4a', brown: '#8d5d41', medium: '#c08a66', light: '#e3b99e', tan: '#cd9f80' };

/// What one may wear. `local` outfits are the island's own; `visitor` ones are those of people passing through.
/// A woman's variant (`her`) replaces what differs.
export const STYLES = [
  { id: 'adat', group: 'local', name: 'Tenue du temple', note: 'Kamen, selendang noué à la taille, udeng ou fleur : ce qu’on porte au pura, habitant ou visiteur.',
    tone: { topKind: 'shirt', top: '#f4f1e8', bottomKind: 'sarong', bottom: '#2c3f74', pattern: 'batik', accent: '#e8b04a', gear: 'udeng', saput: true, sandals: '#4a3526' },
    her: { topKind: 'kebaya', top: '#f6efe2', bottom: '#5a2f4a', accent: '#e8b23c', gear: null, saput: false, flower: '#fff1b8' } },
  { id: 'harian', group: 'local', name: 'Tous les jours', note: 'Un t-shirt, un sarong ou un short, des tongs : le Bali du quotidien.',
    tone: { topKind: 'tee', top: '#3f7f6a', bottomKind: 'sarong', bottom: '#6b4a2e', pattern: 'batik', accent: '#d9b45c', gear: null, sandals: '#3a2a20' },
    her: { topKind: 'tee', top: '#c76a7a', bottom: '#3c4a6e' } },
  { id: 'ojek', group: 'local', name: 'Chauffeur d’ojek', note: 'Veste, pantalon et casque : on traverse l’île à scooter.',
    tone: { topKind: 'shirt', top: '#2f4a3c', bottomKind: 'trousers', bottom: '#2a2c33', accent: '#e8a21f', gear: 'helmet', sandals: '#1f1a17' } },
  { id: 'sawah', group: 'local', name: 'Dans la rizière', note: 'Manches longues contre le soleil, chapeau conique, pieds nus dans l’eau.',
    tone: { topKind: 'shirt', top: '#8f9a58', bottomKind: 'shorts', bottom: '#4a4034', accent: '#d9b45c', gear: 'hat', sandals: 'bare' } },
  { id: 'nelayan', group: 'local', name: 'Pêcheur', note: 'T-shirt délavé, short, bandana : le matin sur les jukung.',
    tone: { topKind: 'tee', top: '#5f7f96', bottomKind: 'shorts', bottom: '#33404a', accent: '#c7342f', gear: 'bandana', sandals: 'bare' } },
  { id: 'surf', group: 'visitor', name: 'Surf', note: 'Short de bain et pieds nus, de la plage au warung.',
    tone: { topKind: 'bare', top: '#1d6f8a', bottomKind: 'shorts', bottom: '#1d6f8a', accent: '#f2c14e', gear: null, sandals: 'bare' },
    her: { topKind: 'tee', top: '#1d6f8a', bottom: '#14313f' } },
  { id: 'nomade', group: 'visitor', name: 'Nomade numérique', note: 'Chemise de lin, short, casquette : entre le café et le coworking.',
    tone: { topKind: 'shirt', top: '#e9e1cf', bottomKind: 'shorts', bottom: '#7a6a52', accent: '#3a5a6a', gear: 'cap', sandals: '#6b4a2e' } },
  { id: 'yoga', group: 'visitor', name: 'Yoga à Ubud', note: 'Haut léger et pantalon souple, tapis sous le bras.',
    tone: { topKind: 'tee', top: '#cfd8c4', bottomKind: 'trousers', bottom: '#3b3f4f', accent: '#b98aa8', gear: null, sandals: 'bare' } },
  { id: 'routard', group: 'visitor', name: 'Routard', note: 'T-shirt coloré et pantalon de pêcheur imprimé, sac au dos.',
    tone: { topKind: 'tee', top: '#e3683f', bottomKind: 'trousers', bottom: '#3d5a8a', pattern: 'batik', accent: '#f2d48a', gear: null, sandals: '#3a2a20' } },
  { id: 'temple-visite', group: 'visitor', name: 'Visite au temple', note: 'Le sarong et la ceinture prêtés à l’entrée, par-dessus ses habits.',
    tone: { topKind: 'tee', top: '#f1eee4', bottomKind: 'sarong', bottom: '#7a2f3a', pattern: 'batik', accent: '#e8b04a', gear: null, sandals: '#3a2a20' } },
];

/// What each whole outfit costs in rupiah at the kiosk; what is not here is lent.
export const OUTFIT_PRICE = { adat: 260000, harian: 140000, ojek: 210000, sawah: 120000, nelayan: 110000, surf: 160000, nomade: 230000, yoga: 180000, routard: 150000 };
export const LENT = 'temple-visite';

/// Single pieces, worn over an outfit: a top, a bottom or something on the head. `wear` replaces that part of the outfit.
export const PIECES = [
  { id: 'kaos-senja', slot: 'top', name: 'T-shirt Senja', note: 'Coton épais, teinté couleur coucher de soleil.', price: 75000, wear: { topKind: 'tee', top: '#e07a4a' } },
  { id: 'kaos-laut', slot: 'top', name: 'T-shirt Laut', note: 'Bleu lagon, coupe droite. Il pâlit bien au soleil.', price: 75000, wear: { topKind: 'tee', top: '#2f8fa3' } },
  { id: 'kemeja-daun', slot: 'top', name: 'Chemise Daun', note: 'Lin vert feuille, manches roulées.', price: 145000, wear: { topKind: 'shirt', top: '#5f8a63' } },
  { id: 'kemeja-malam', slot: 'top', name: 'Chemise Malam', note: 'Bleu nuit, pour le soir et les photos.', price: 155000, wear: { topKind: 'shirt', top: '#22304f' } },
  { id: 'celana-ombak', slot: 'bottom', name: 'Short Ombak', note: 'Il sèche avant toi.', price: 95000, wear: { bottomKind: 'shorts', bottom: '#d9584a', pattern: null, saput: false } },
  { id: 'celana-pasir', slot: 'bottom', name: 'Pantalon Pasir', note: 'Toile légère couleur sable.', price: 135000, wear: { bottomKind: 'trousers', bottom: '#b79f76', pattern: null, saput: false } },
  { id: 'kamen-manggis', slot: 'bottom', name: 'Kamen Manggis', note: 'Un batik violet mangoustan, noué comme il faut.', price: 125000, wear: { bottomKind: 'sarong', bottom: '#5b2a4e', pattern: 'batik' } },
  { id: 'kamen-laut', slot: 'bottom', name: 'Kamen Laut', note: 'Batik bleu profond, bordure dorée.', price: 125000, wear: { bottomKind: 'sarong', bottom: '#1f4a66', pattern: 'batik' } },
  { id: 'topi-anyam', slot: 'head', name: 'Chapeau Anyam', note: 'Tressé à la main, une demi-journée d’ombre.', price: 60000, wear: { gear: 'hat', accent: '#d9b45c' } },
  { id: 'topi-karang', slot: 'head', name: 'Casquette Karang', note: 'Corail, visière courbée d’avance.', price: 55000, wear: { gear: 'cap', accent: '#e2694f' } },
  { id: 'ikat-kepala', slot: 'head', name: 'Bandana Ikat', note: 'Contre le sel, le vent et les mèches.', price: 35000, wear: { gear: 'bandana', accent: '#2f6a8a' } },
  { id: 'helm-kunyit', slot: 'head', name: 'Casque Kunyit', note: 'Jaune curcuma. À scooter, on le met avant tout le reste.', price: 185000, wear: { gear: 'helmet', accent: '#e8a21f' } },
];
export const SLOTS = ['top', 'bottom', 'head'];

const byId = (list, id) => list.find(x => x.id === id);

/// What is owned, read back from storage; what one is wearing on the very first visit is one's own.
export function closet(raw, worn = null) {
  let list = null;
  try { list = JSON.parse(raw || 'null'); } catch { list = null; }
  const known = id => typeof id === 'string' && (Object.hasOwn(OUTFIT_PRICE, id) || !!byId(PIECES, id));
  return new Set(Array.isArray(list) ? list.filter(known) : worn && known(worn.style) ? [worn.style] : []);
}

/// Whether hero `who` may wear outfit or piece `id`: lent, their own from the start, or bought.
export const mayWear = (owned, who, id) => id === LENT || byId(HEROES, who)?.style === id || owned.has(id);

/// A choice read back from storage: an unknown or damaged one is the first hero in their own clothes.
export function chosen(raw) {
  let c = null;
  try { c = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { c = null; }
  const hero = byId(HEROES, c?.who) || HEROES[0];
  const style = byId(STYLES, c?.style) ? c.style : hero.style, out = { who: hero.id, style };
  for (const slot of SLOTS) if (byId(PIECES, c?.[slot])?.slot === slot) out[slot] = c[slot];
  return out;
}

/// Komang in temple dress is the island story's first hero, drawn by his own sculpt; everyone else is a person
/// made from their build and their outfit.
export const classic = c => c.who === 'komang' && c.style === 'adat' && !SLOTS.some(slot => c[slot]);

/// The look of the one played, in the town's own terms (characters.js and models.js read it).
export function outfit(c) {
  const hero = byId(HEROES, c.who) || HEROES[0], style = byId(STYLES, c.style) || STYLES[0];
  const woman = hero.body === 'woman', tone = { ...style.tone, ...(woman ? style.her || {} : {}) };
  if (woman && tone.topKind === 'bare') tone.topKind = 'tee';
  for (const slot of SLOTS) if (c[slot]) Object.assign(tone, byId(PIECES, c[slot])?.wear);
  if (c.head) tone.flower = undefined;
  return {
    ...tone,
    pattern: tone.pattern || null,
    body: hero.body, skinHex: HERO_SKINS[hero.skin], skin: hero.skin === 'light' ? 'light' : hero.skin === 'warm' || hero.skin === 'brown' ? 'deep' : 'medium',
    hair: hero.hair, hairColor: hero.hairColor, eyes: hero.eyes, beard: hero.beard || null, visitor: !!hero.visitor, tall: hero.tall, slim: hero.slim || 1, shape: hero.shape, manner: hero.manner,
    gear: woman && tone.gear === 'udeng' ? null : tone.gear,
    role: 'player', who: hero.id, styleId: style.id,
  };
}
