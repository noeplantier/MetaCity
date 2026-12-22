// Island Story: who one plays, and what they wear. Five people of today's Bali, two who live here and three who came,
// and the outfits most often seen on the island, worn by locals or by visitors. Anyone may wear anything; temple
// dress is offered to everyone, because a temple asks it of everyone. Names, faces and colours are made up.

export const CAST_KEY = 'mc-story-cast';

/// The five: their build, skin and hair, and what they first wear.
export const HEROES = [
  { id: 'komang', name: 'Komang', from: 'Balinais, né à Canggu', body: 'man', skin: 'warm', hair: 'short', hairColor: '#1e1511', eyes: '#3b2314', beard: 'stubble', tall: 1, style: 'adat' },
  { id: 'kadek', name: 'Kadek', from: 'Balinaise, d’un village près d’Ubud', body: 'woman', skin: 'medium', hair: 'bun', hairColor: '#17100d', eyes: '#2e1d12', tall: 0.95, slim: 0.95, style: 'adat' },
  { id: 'rafi', name: 'Rafi', from: 'Javanais, venu de Surabaya pour travailler', body: 'man', skin: 'medium', hair: 'short', hairColor: '#120d0a', eyes: '#2a1a10', beard: 'stubble', tall: 0.97, slim: 0.94, style: 'ojek' },
  { id: 'lea', visitor: true, name: 'Léa', from: 'Française, nomade numérique', body: 'woman', skin: 'light', hair: 'long', hairColor: '#4f3727', eyes: '#5d6b3c', tall: 0.97, slim: 0.92, style: 'nomade' },
  { id: 'jake', visitor: true, name: 'Jake', from: 'Australien, venu pour les vagues', body: 'man', skin: 'tan', hair: 'short', hairColor: '#8a7354', eyes: '#4f6f86', beard: 'full', tall: 1.03, style: 'surf' },
];

/// Skin tones of the five, warmer and more varied than the town's three.
export const HERO_SKINS = { warm: '#ab7554', medium: '#c08a66', light: '#e3b99e', tan: '#cd9f80' };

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

const byId = (list, id) => list.find(x => x.id === id);

/// A choice read back from storage: an unknown or damaged one is the first hero in their own clothes.
export function chosen(raw) {
  let c = null;
  try { c = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { c = null; }
  const hero = byId(HEROES, c?.who) || HEROES[0];
  const style = byId(STYLES, c?.style) ? c.style : hero.style;
  return { who: hero.id, style };
}

/// Komang in temple dress is the island story's first hero, drawn by his own sculpt; everyone else is a person
/// made from their build and their outfit.
export const classic = c => c.who === 'komang' && c.style === 'adat';

/// The look of the one played, in the town's own terms (characters.js and models.js read it).
export function outfit(c) {
  const hero = byId(HEROES, c.who) || HEROES[0], style = byId(STYLES, c.style) || STYLES[0];
  const woman = hero.body === 'woman', tone = { ...style.tone, ...(woman ? style.her || {} : {}) };
  if (woman && tone.topKind === 'bare') tone.topKind = 'tee';
  return {
    ...tone,
    pattern: tone.pattern || null,
    body: hero.body, skinHex: HERO_SKINS[hero.skin], skin: hero.skin === 'light' ? 'light' : hero.skin === 'warm' ? 'deep' : 'medium',
    hair: hero.hair, hairColor: hero.hairColor, eyes: hero.eyes, beard: hero.beard || null, visitor: !!hero.visitor, tall: hero.tall, slim: hero.slim || 1,
    gear: woman && tone.gear === 'udeng' ? null : tone.gear,
    role: 'player', who: hero.id, styleId: style.id,
  };
}
