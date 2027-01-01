// Island Story: who one plays, and what they wear. Five people of today's Bali, two who live here and three who came,
// and the outfits most often seen on the island, worn by locals or by visitors. Anyone may wear anything. Each of the five
// has their own clothes from the start; the rest is bought in town (stores.js) and kept. The sarong and sash of a visit to
// the temple are lent to everyone, because a temple asks it of everyone. Names, faces and colours are made up.

export const CAST_KEY = 'mc-story-cast', CLOSET_KEY = 'mc-story-closet';

/// The five: their build, skin and hair, how they carry themselves (looks.js, manner), and what they first wear. Their faces are
/// in features.js. No two are of the same height, build, skin and hair.
export const HEROES = [
  { id: 'komang', name: 'Komang', from: 'Balinese, born in Canggu', body: 'man', skin: 'warm', hair: 'short', hairColor: '#1a120e', eyes: '#3b2314', beard: 'stubble', tall: 1.01, slim: 1.02, shape: { muscle: 0.7, fat: -0.1, vee: 0.85 }, style: 'adat',
    manner: { sway: 0.9, toes: 0.04, hold: 0.03, chin: 0.015, lean: -0.01, beat: 0.85, phase: 0, rest: 'hips', often: 0.4, step: 1.02 } },
  { id: 'kadek', name: 'Kadek', from: 'Balinese, from a village near Ubud', body: 'woman', skin: 'medium', hair: 'long', hairColor: '#150e0c', eyes: '#2e1d12', tall: 0.95, slim: 0.93, shape: { muscle: 0.05, fat: -0.05, curve: 0.85 }, style: 'adat',
    manner: { sway: 1.3, toes: 0, hold: 0, chin: 0.02, lean: -0.015, beat: 0.8, phase: 1.3, rest: 'clasp', often: 0.5, step: 0.96 } },
  { id: 'rafi', name: 'Rafi', from: 'Javanese, came from Surabaya to work', body: 'man', skin: 'brown', hair: 'short', hairColor: '#120d0a', eyes: '#2a1a10', beard: 'stubble', tall: 1, slim: 0.97, shape: { muscle: 0.38, fat: -0.5, vee: 0.6 }, style: 'rider',
    manner: { sway: 0.95, toes: 0.06, hold: 0.01, chin: 0.03, lean: 0.01, beat: 1.2, phase: 2.6, rest: 'fold', often: 0.45, step: 1.05 } },
  { id: 'lea', visitor: true, name: 'Léa', from: 'French, digital nomad', body: 'woman', skin: 'light', hair: 'long', hairColor: '#4f3322', eyes: '#53683f', tall: 0.99, slim: 0.95, shape: { muscle: 0.12, fat: 0, curve: 0.9 }, style: 'pantai',
    manner: { sway: 1.25, toes: 0.02, hold: 0, chin: 0.01, lean: -0.005, beat: 1.05, phase: 3.9, rest: 'hip', often: 0.5, step: 1.04 } },
  { id: 'jake', visitor: true, name: 'Jake', from: 'Australian, here for the waves', body: 'man', skin: 'tan', hair: 'long', hairColor: '#7a5c39', eyes: '#4b7391', beard: 'rough', tall: 1.05, slim: 1.03, shape: { muscle: 0.95, fat: -0.3, vee: 1 }, style: 'surf',
    manner: { sway: 1.05, toes: 0.08, hold: 0.05, chin: 0.01, lean: -0.01, beat: 0.8, phase: 5.1, rest: 'hips', often: 0.35, step: 1.06 } },
];

/// The figure of the one played: what they came with, and what training and food have made of it since (`since`: vitals.js, shapeOf).
export const figureOf = (who, since = {}) => { const b = (HEROES.find(h => h.id === who) || HEROES[0]).shape, to = (v, a, z) => Math.min(z, Math.max(a, Math.round(v * 1000) / 1000)); return { ...b, muscle: to(b.muscle + (since?.muscle || 0), -1, 1.35), fat: to(b.fat + (since?.fat || 0), -1, 1) }; };

/// Skin tones of the five, warmer and more varied than the town's three.
export const HERO_SKINS = { warm: '#9a6e55', brown: '#875f49', medium: '#b88d72', light: '#d3a98f', tan: '#b98c70' };

/// What one may wear. `local` outfits are the island's own; `visitor` ones are those of people passing through.
/// A woman's variant (`her`) replaces what differs.
export const STYLES = [
  { id: 'adat', group: 'local', name: 'Temple dress', note: 'Kamen, a selendang tied at the waist, an udeng or a flower: what one wears to the pura, from here or from afar.',
    tone: { topKind: 'shirt', top: '#f4f1e8', bottomKind: 'sarong', bottom: '#2c3f74', pattern: 'batik', accent: '#e8b04a', gear: 'udeng', udeng: '#efe2c4', saput: true, sandals: '#4a3526' },
    her: { topKind: 'kebaya', top: '#a8324a', bottom: '#3a2140', accent: '#e8b23c', gear: null, saput: false, flower: '#fff1b8', hair: 'bun', earrings: '#d9b45c' } },
  { id: 'harian', group: 'local', name: 'Every day', note: 'A T-shirt, a sarong or shorts, flip-flops: everyday Bali.',
    tone: { topKind: 'tee', top: '#3f7f6a', fitted: true, bottomKind: 'sarong', bottom: '#6b4a2e', pattern: 'batik', accent: '#d9b45c', gear: null, sandals: '#3a2a20' },
    her: { topKind: 'singlet', top: '#d98a6a', bottom: '#3c4a6e', flower: '#fff1b8' } },
  { id: 'ojek', group: 'local', name: 'Ojek driver', note: 'Jacket, trousers and helmet: crossing the island by scooter.',
    tone: { topKind: 'shirt', top: '#2f4a3c', bottomKind: 'trousers', bottom: '#2a2c33', accent: '#e8a21f', gear: 'helmet', sandals: '#1f1a17' } },
  { id: 'rider', group: 'local', name: 'City rider', note: 'A close black T-shirt, worn jeans, real shoes: built for two wheels and late returns.',
    tone: { topKind: 'tee', top: '#20232a', fitted: true, bottomKind: 'trousers', bottom: '#3a4d6b', denim: true, accent: '#e8a21f', gear: null, shoes: '#2a2420', chain: '#6c7077', watch: '#2b2b2e' },
    her: { topKind: 'singlet', top: '#20232a', crop: 1.075, hair: 'tail' } },
  { id: 'sawah', group: 'local', name: 'In the rice field', note: 'Long sleeves against the sun, a conical hat, bare feet in the water.',
    tone: { topKind: 'shirt', top: '#8f9a58', bottomKind: 'shorts', bottom: '#4a4034', accent: '#d9b45c', gear: 'hat', sandals: 'bare' } },
  { id: 'nelayan', group: 'local', name: 'Fisher', note: 'A faded T-shirt, shorts, a bandana: mornings on the jukung.',
    tone: { topKind: 'tee', top: '#5f7f96', bottomKind: 'shorts', bottom: '#33404a', accent: '#c7342f', gear: 'bandana', sandals: 'bare' } },
  { id: 'surf', group: 'visitor', name: 'Surf', note: 'Swim shorts and bare feet, from the beach to the warung.',
    tone: { topKind: 'bare', top: '#1d6f8a', bottomKind: 'shorts', bottom: '#1d6f8a', accent: '#f2c14e', gear: null, sandals: 'bare' },
    her: { topKind: 'singlet', top: '#e0684f', crop: 1.13, bottom: '#14313f', brief: true, hair: 'tail' } },
  { id: 'pantai', group: 'visitor', name: 'Beach day', note: 'Linen open at the neck or a short top, denim shorts, sand in the pockets.',
    tone: { topKind: 'shirt', top: '#f2ece0', neck: 'open', sleeve: 'short', bottomKind: 'shorts', bottom: '#4f6f8c', denim: true, accent: '#3a5a6a', gear: null, sandals: '#6b4a2e' },
    her: { topKind: 'singlet', top: '#f4ecdf', crop: 1.085, bottom: '#4a6a88', brief: true, earrings: '#d9b45c' } },
  { id: 'pesta', group: 'visitor', name: 'Evening out', note: 'A dark shirt and good shoes, or a dress that catches the light: dinner first, dancing after.',
    tone: { topKind: 'shirt', top: '#23283a', neck: 'open', fitted: true, bottomKind: 'trousers', bottom: '#1f2126', accent: '#c9a24c', gear: null, shoes: '#1b1715', watch: '#c9a24c' },
    her: { topKind: 'singlet', top: '#8f1f3a', bottomKind: 'skirt', bottom: '#8f1f3a', accent: '#8f1f3a', shoes: null, sandals: '#2a1b18', earrings: '#d9b45c', watch: null } },
  { id: 'nomade', group: 'visitor', name: 'Digital nomad', note: 'Linen shirt, shorts, cap: between the café and the coworking space.',
    tone: { topKind: 'shirt', top: '#e9e1cf', bottomKind: 'shorts', bottom: '#7a6a52', accent: '#3a5a6a', gear: 'cap', sandals: '#6b4a2e' },
    her: { fitted: true, brief: true, gear: null } },
  { id: 'yoga', group: 'visitor', name: 'Yoga in Ubud', note: 'A light top and soft trousers, a mat under the arm.',
    tone: { topKind: 'tee', top: '#cfd8c4', bottomKind: 'trousers', bottom: '#3b3f4f', accent: '#b98aa8', gear: null, sandals: 'bare' },
    her: { topKind: 'singlet', top: '#8fa89a', crop: 1.1, hair: 'tail' } },
  { id: 'routard', group: 'visitor', name: 'Backpacker', note: 'A bright T-shirt and printed fisherman’s trousers, a pack on the back.',
    tone: { topKind: 'tee', top: '#e3683f', bottomKind: 'trousers', bottom: '#3d5a8a', pattern: 'batik', accent: '#f2d48a', gear: null, sandals: '#3a2a20' } },
  { id: 'temple-visite', group: 'visitor', name: 'Visiting a temple', note: 'The sarong and sash lent at the gate, over one’s own clothes.',
    tone: { topKind: 'tee', top: '#f1eee4', bottomKind: 'sarong', bottom: '#7a2f3a', pattern: 'batik', accent: '#e8b04a', gear: null, sandals: '#3a2a20' } },
];

/// What each whole outfit costs in rupiah at the kiosk; what is not here is lent.
export const OUTFIT_PRICE = { adat: 260000, harian: 140000, ojek: 210000, rider: 240000, sawah: 120000, nelayan: 110000, surf: 160000, pantai: 170000, pesta: 320000, nomade: 230000, yoga: 180000, routard: 150000 };
export const LENT = 'temple-visite';

/// Single pieces, worn over an outfit: a top, a bottom or something on the head. `wear` replaces that part of the outfit.
export const PIECES = [
  { id: 'kaos-senja', slot: 'top', name: 'Senja T-shirt', note: 'Heavy cotton, dyed the colour of a sunset.', price: 75000, wear: { topKind: 'tee', top: '#e07a4a' } },
  { id: 'kaos-laut', slot: 'top', name: 'Laut T-shirt', note: 'Lagoon blue, straight cut. It fades nicely in the sun.', price: 75000, wear: { topKind: 'tee', top: '#2f8fa3' } },
  { id: 'kemeja-daun', slot: 'top', name: 'Daun shirt', note: 'Leaf-green linen, sleeves rolled up.', price: 145000, wear: { topKind: 'shirt', top: '#5f8a63' } },
  { id: 'kemeja-malam', slot: 'top', name: 'Malam shirt', note: 'Midnight blue, for evenings and photos.', price: 155000, wear: { topKind: 'shirt', top: '#22304f' } },
  { id: 'celana-ombak', slot: 'bottom', name: 'Ombak shorts', note: 'It dries before you do.', price: 95000, wear: { bottomKind: 'shorts', bottom: '#d9584a', pattern: null, saput: false } },
  { id: 'celana-pasir', slot: 'bottom', name: 'Pasir trousers', note: 'Light canvas the colour of sand.', price: 135000, wear: { bottomKind: 'trousers', bottom: '#b79f76', pattern: null, saput: false } },
  { id: 'kamen-manggis', slot: 'bottom', name: 'Manggis kamen', note: 'A mangosteen-purple batik, tied the proper way.', price: 125000, wear: { bottomKind: 'sarong', bottom: '#5b2a4e', pattern: 'batik' } },
  { id: 'kamen-laut', slot: 'bottom', name: 'Laut kamen', note: 'Deep blue batik with a golden border.', price: 125000, wear: { bottomKind: 'sarong', bottom: '#1f4a66', pattern: 'batik' } },
  { id: 'topi-anyam', slot: 'head', name: 'Anyam hat', note: 'Woven by hand, half a day of shade.', price: 60000, wear: { gear: 'hat', accent: '#d9b45c' } },
  { id: 'topi-karang', slot: 'head', name: 'Karang cap', note: 'Coral, with the peak already bent.', price: 55000, wear: { gear: 'cap', accent: '#e2694f' } },
  { id: 'ikat-kepala', slot: 'head', name: 'Ikat bandana', note: 'Against salt, wind and stray hair.', price: 35000, wear: { gear: 'bandana', accent: '#2f6a8a' } },
  { id: 'helm-kunyit', slot: 'head', name: 'Kunyit helmet', note: 'Turmeric yellow. On a scooter, it goes on before anything else.', price: 185000, wear: { gear: 'helmet', accent: '#e8a21f' } },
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
    hair: tone.hair || hero.hair, hairColor: hero.hairColor, eyes: hero.eyes, beard: hero.beard || null, visitor: !!hero.visitor, tall: hero.tall, slim: hero.slim || 1, manner: hero.manner,
    gear: woman && tone.gear === 'udeng' ? null : tone.gear,
    role: 'player', who: hero.id, styleId: style.id, shape: hero.shape,
  };
}
