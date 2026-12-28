// Island Story: what people one does not know look like, so that no two of them are the same person in other clothes.
// A town's strangers are a few dozen individuals, drawn once from the kinds of people one meets in Bali (`KIN`: who keeps a
// stall, who teaches surfing, who works from a café, who is on holiday…), each with an age, a height, a build, a skin, a
// head of hair that greys with the years, clothes of their trade, and a way of standing and walking. Neighbours and
// regulars, whose clothes their town's file gives, get the rest from here too (`figure`), unless the file says it.
// The same number always gives the same person. All of them are adults, all are made up, and nobody is drawn after anyone.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, f) => a + (b - a) * f, ease = (a, b, v) => { const f = clamp((v - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); };

/// Chance that is always the same for the same name: `any('height')` goes from 0 to 1.
export function dice(name) {
  let h = 2166136261; for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return salt => { let k = h; for (let i = 0; i < salt.length; i++) k = Math.imul(k ^ salt.charCodeAt(i), 16777619); k = Math.imul(k ^ (k >>> 15), 2246822507); k = Math.imul(k ^ (k >>> 13), 3266489909); return ((k ^ (k >>> 16)) >>> 0) / 4294967296; };
}
const from = (list, f) => list[Math.min(list.length - 1, Math.floor(f * list.length))];
/// Around 0, seldom far from it: -1 to 1.
const around = (any, salt) => (any(salt + 1) + any(salt + 2) + any(salt + 3)) / 1.5 - 1;
const parts = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), hexOf = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
export const blend = (a, b, f) => { const p = parts(a), q = parts(b); return hexOf(p.map((v, i) => mix(v, q[i], f))); };

// ------------------------------------------------------------------------------------------------ bodies

/// Skins and the hair that goes with them, for those who came from elsewhere: [fairest, deepest], hair, cuts for a man, for a woman, eyes; `roots`: the shape of their faces (features.js).
const FROM_AFAR = [
  { skin: ['#dcb196', '#c79273'], hair: ['#8a7049', '#75563a', '#5f432d', '#463021'], him: ['short', 'crop', 'wavy', 'curly'], her: ['long', 'bun', 'wavy', 'low'], eyes: ['#5b7f8c', '#4f6b4a', '#5a4028', '#6f7a80'], caucasian: true },
  { skin: ['#c99a78', '#ab7a59'], hair: ['#2a1b14', '#1d1310', '#3b271b'], him: ['short', 'wavy', 'curly', 'crop'], her: ['long', 'wavy', 'bun', 'curly'], eyes: ['#3f2a18', '#4b3420', '#33200f'], caucasian: true },
  { skin: ['#d9ab87', '#c08e69'], hair: ['#14100e', '#1c1512', '#2b1f1a'], him: ['short', 'crop', 'short'], her: ['long', 'bun', 'low', 'long'], eyes: ['#2a1a10', '#33200f'], caucasian: false, roots: 'east' },
  { skin: ['#8d6044', '#684531'], hair: ['#15100e', '#1b1411'], him: ['short', 'crop', 'curly'], her: ['afro', 'curly', 'bun', 'low'], eyes: ['#2a180e', '#33200f'], caucasian: false, roots: 'africa' },
];
const AT_HOME = { skin: ['#c4936c', '#80543c'], hair: ['#120d0a', '#17110e', '#1f1612'], him: ['short', 'crop', 'short', 'wavy', 'curly'], her: ['bun', 'low', 'long', 'low'], eyes: ['#2a1a10', '#33200f', '#3a2616'], caucasian: false };
const SILVER = '#8f8b85';

/// Someone's body and bearing, from nothing but their name: height (against the figure all are cut from), width of the
/// shoulders, muscle and fat, the age their face shows, how they stand and walk. `age` in years; `muscle`, `fat`: what
/// their days add to it.
export function figure(name, { woman = false, local = true, age = 34, muscle = 0, fat = 0, tall = 0 } = {}) {
  const any = dice(name), old = ease(52, 74, age), mid = ease(28, 55, age) * (1 - 0.5 * old);
  const high = (local ? (woman ? 0.922 : 0.972) : woman ? 0.962 : 1.018) + (woman ? 0.062 : 0.072) * around(any, 'tall') + tall - 0.018 * old;
  const m = clamp(muscle + 0.4 * around(any, 'muscle') - 0.35 * old - (woman ? 0.12 : 0), -0.8, 1), f = clamp(fat + 0.62 * around(any, 'fat') + 0.42 * mid - 0.12 * old, -0.75, woman ? 1.15 : 1.45);
  return {
    tall: +clamp(high, 0.86, 1.09).toFixed(3), slim: +clamp((woman ? 0.945 : 0.975) + 0.05 * around(any, 'wide') + 0.02 * m, 0.88, 1.05).toFixed(3),
    shape: { muscle: +m.toFixed(2), fat: +f.toFixed(2) }, stoop: +(0.15 * old * (0.35 + 0.65 * any('stoop'))).toFixed(3), years: +clamp((age - 21) / 58, 0, 0.88).toFixed(2),
    manner: manner(any, { fat: f, muscle: m, old }),
  };
}

/// How one carries oneself. sway: how much the hips and shoulders go with a step; toes: how far they point out; hold: the
/// arms kept off a wide body; chin: up (below 0) or down; beat: how often the weight changes leg; rest: what the arms do
/// while one waits (gestures.js, AT_REST), and for how much of the time.
export const RESTS = ['hip', 'fold', 'back', 'hips', 'clasp'];
export function manner(any, { fat = 0, muscle = 0, old = 0 } = {}) {
  return {
    sway: +(0.72 + 0.62 * any('sway') - 0.15 * old).toFixed(2), toes: +(-0.05 + 0.15 * any('toes') + 0.05 * old).toFixed(3), hold: +(0.055 * Math.max(0, fat) + 0.035 * Math.max(0, muscle)).toFixed(3),
    chin: +(-0.055 + 0.11 * any('chin')).toFixed(3), lean: +(-0.02 + 0.05 * any('lean')).toFixed(3), beat: +(0.7 + 0.7 * any('beat')).toFixed(2), phase: +(6.283 * any('phase')).toFixed(2),
    rest: from(old > 0.5 ? ['back', 'clasp', 'back', 'hip'] : RESTS, any('rest')), often: +(0.25 + 0.5 * any('often')).toFixed(2), step: +(0.9 + 0.2 * any('step') - 0.14 * old).toFixed(2),
  };
}

/// Fills in what a town's file leaves out about one of its own: `tone` as people.json has it. A height or a build written
/// there stays; `known`: somebody whose face was drawn by hand keeps the age it has.
export function bodied(name, tone, { local = true, age, known = false } = {}) {
  const woman = tone.body === 'woman', any = dice(name), years = age ?? (tone.old ? 66 + 8 * any('age') : /^#[9a-f]/i.test(tone.hairColor || '') && parts(tone.hairColor).every((v, i, c) => Math.abs(v - c[1]) < 24) ? 60 + 10 * any('age') : 24 + 24 * any('age'));
  const { years: shown, stoop, ...own } = figure(name, { woman, local, age: years });
  return { ...own, stoop: tone.stoop ?? stoop, ...tone, traits: known ? tone.traits : { age: shown, ...tone.traits } };
}

/// The clothes of an outfit (crowd.js, WARDROBE) on somebody of their own: only what makes the outfit is kept of it.
export function wearing(outfit, name) {
  const { tall, slim, skin, skinHex, shape, beard, ...clothes } = outfit.tone, any = dice(name), woman = clothes.body === 'woman', race = outfit.local ? AT_HOME : FROM_AFAR.find(r => r.caucasian === !!clothes.visitor && (skin !== 'deep')) || FROM_AFAR[3];
  const body = bodied(name, { ...clothes, hair: clothes.gear || clothes.old || any('same') < 0.5 ? clothes.hair : from(woman ? race.her : race.him, any('style')) }, { local: !!outfit.local });
  return { ...body, ...(race.roots ? { roots: race.roots } : {}), ...(shape ? { shape: { muscle: +clamp((shape.muscle || 0) + body.shape.muscle * 0.3, -0.8, 1.1).toFixed(2), fat: +clamp((shape.fat || 0) + body.shape.fat * 0.3, -0.75, 1.3).toFixed(2) } } : {}),
    skin: 'medium', skinHex: outfit.local || !skinHex ? blend(...race.skin, any('skin')) : blend(skinHex, from(race.skin, any('skin')), 0.4 * any('shade')), eyes: from(race.eyes, any('eyes')), ...(woman ? {} : { beard: beard || (any('beard') < 0.35 ? 'stubble' : null) }) };
}

// ------------------------------------------------------------------------------------------------ clothes

const EARTH = ['#8f9a72', '#b07a4e', '#6d5a44', '#a8906a', '#7d4a38', '#5f6f5a', '#c2a878'], SEA = ['#2f6f8f', '#4d8a94', '#27485e', '#7fa8a0', '#3c5f7a', '#a9c4c9'], PALE = ['#d9d4c8', '#c4b490', '#aab2a8', '#a9b7c2', '#c9ad98'], WARM = ['#c9583f', '#d98a5a', '#e0a93a', '#b5443c', '#c97a86', '#d9b23c'], DARK = ['#24282e', '#2f3440', '#33413c', '#3b2f38', '#1f2224', '#40382f'];
/// The light of the story brings colours out: cloth that is washed, worn and dried in the sun starts from quieter ones.
const washed = (hex, f) => { const c = parts(hex), g = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; return hexOf(c.map(v => mix(v, g * 0.94, f))); };
const TEES = [...EARTH, ...SEA, ...PALE, ...WARM, ...DARK], KEBAYA = ['#e0866b', '#5fa08c', '#f1ead9', '#c9568f', '#e8b23c', '#8fb3c9', '#b9643f', '#9a78ab', '#d9d0b4', '#3f7f7a'], KAMEN = ['#5b4028', '#6b2f3c', '#2d4a6b', '#3a2f58', '#7a5a22', '#2f4a3c', '#7a3a26', '#44343a'];
const JEANS = ['#3f5d84', '#5b6a7b', '#2f3e55', '#6f86a0'], CHINOS = ['#8d7a5c', '#b7a583', '#57503f', '#3f4a45', '#2b2f38', '#6b5a45', '#a39a86'], SWIM = ['#2f6f86', '#c9503f', '#d9a63a', '#2b3a55', '#5b8a6a', '#8a4f7a', '#e0866b'];
const LEATHER = ['#5b4a3c', '#3a2a20', '#7a5638', '#2a211b', '#b98a5a'], TRAINERS = ['#a8a49b', '#2b2f38', '#7d8a83', '#4d5a68', '#6e4a45', '#b3aa97'];
const tee = (tops, bottom, bottoms, more) => ({ topKind: 'tee', tops, bottomKind: bottom, bottoms, ...more }), shirt = (tops, bottom, bottoms, more) => ({ topKind: 'shirt', tops, bottomKind: bottom, bottoms, ...more });

/// The kinds of people of a Balinese town. `n`: how many of a hundred locals, or of a hundred visitors, unless the town
/// says otherwise (city.json, `population.kin`); `woman`: how many of ten are women; `age`: from, to; `him`, `her`: clothes;
/// `gear`: [chance, what]; `who`: what one calls them from afar, him then her; `does`: [trade, what they say of it, what
/// they like to speak of]; `temper`: warm, calm, curious, busy.
export const KIN = [
  { id: 'warga', local: true, n: 16, woman: 5, age: [24, 66], temper: [0.6, 0.65, 0.5, 0.4], who: ['someone from the neighbourhood, in sandals', 'a neighbour with a basket on her arm'],
    him: [shirt([...EARTH, ...SEA], 'sarong', KAMEN), tee(TEES, 'shorts', CHINOS), shirt([...PALE, ...EARTH], 'trousers', CHINOS)], her: [tee([...EARTH, ...WARM], 'sarong', KAMEN), shirt([...PALE, ...WARM], 'trousers', DARK), tee(TEES, 'sarong', KAMEN)], gear: [0.18, ['cap', 'hat']],
    does: [['from the neighbourhood', 'I live in the third alley. The one with the dog asleep in the middle.', 'village'], ['menuisier', 'I’m rebuilding a door. The wood has worked harder than I have.', 'travail'], ['from the banjar', 'Banjar meeting tonight. We’ll decide on the date of the next one.', 'village']] },
  { id: 'warung', local: true, n: 11, woman: 7, age: [32, 64], fat: 0.35, temper: [0.85, 0.6, 0.6, 0.75], who: ['the warung owner', 'the lady who owns the warung'],
    him: [shirt([...WARM, ...EARTH], 'shorts', CHINOS), tee([...PALE, ...DARK], 'sarong', KAMEN)], her: [{ topKind: 'kebaya', tops: KEBAYA, bottomKind: 'sarong', bottoms: KAMEN }, tee(WARM, 'sarong', KAMEN)], flower: 0.5,
    does: [['at the warung', 'I taste my sambal at six in the morning. It wakes you better than a rooster.', 'cuisine'], ['at the warung', 'A nasi campur is ten small dishes and one price. I do the sums.', 'cuisine']] },
  { id: 'resto', local: true, n: 10, woman: 5, age: [21, 42], temper: [0.75, 0.7, 0.55, 0.7], who: ['the waiter in a shirt', 'the waitress in a shirt'], shoes: 1,
    him: [shirt(['#d9d4c8', '#24282e', '#3f5d5a', '#e6dcc6'], 'trousers', DARK)], her: [shirt(['#d9d4c8', '#24282e', '#3f5d5a', '#c9a98a'], 'trousers', DARK, { fitted: true })],
    does: [['waiting tables', 'Forty covers last night. I remembered the orders, not the names.', 'soir'], ['in the kitchen', 'I’ve been chopping shallots since ten. No, I’m not crying.', 'cuisine']] },
  { id: 'monitor', local: true, n: 7, woman: 3, age: [22, 45], muscle: 0.45, fat: -0.35, temper: [0.8, 0.75, 0.6, 0.4], who: ['the surf teacher', 'the lady who teaches surfing'], tan: 0.35,
    him: [tee([...SEA, ...WARM, ...PALE], 'shorts', SWIM)], her: [tee([...SEA, ...WARM], 'shorts', SWIM, { fitted: true })], gear: [0.45, ['cap', 'bandana']], barefoot: 0.6,
    does: [['from the surf school', 'The first lesson is falling. Everyone gets a good mark.', 'surf'], ['from the surf school', 'The sea sets the timetable. I just tell the students.', 'mer']] },
  { id: 'supir', local: true, n: 12, woman: 1, age: [23, 58], fat: 0.15, temper: [0.65, 0.6, 0.55, 0.6], who: ['the driver in a light jacket', 'the lady driver in a light jacket'], shoes: 0.6,
    him: [{ topKind: 'sweat', tops: ['#4b6b58', '#2b2f38', '#5b6a7b', '#7a4a3c', '#6d6452', '#39485a'], bottomKind: 'trousers', bottoms: [...JEANS, ...DARK], denim: 0.6 }, shirt([...PALE, ...SEA], 'trousers', CHINOS)], her: [{ topKind: 'sweat', tops: ['#4b6b58', '#6d5270', '#5b6a7b', '#8a6a52'], bottomKind: 'trousers', bottoms: JEANS, denim: 1 }], gear: [0.35, ['cap']],
    does: [['chauffeur', 'Twenty minutes, I always say twenty minutes. In Bali that’s politeness.', 'scooter'], ['on the road', 'I know every short cut. And every chicken that crosses them.', 'scooter']] },
  { id: 'toko', local: true, n: 10, woman: 6, age: [26, 62], fat: 0.2, temper: [0.8, 0.6, 0.6, 0.55], who: ['the local shopkeeper', 'the lady from the local shop'],
    him: [{ ...shirt(['#7a3a26', '#2d4a6b', '#3a2f58', '#6b5a22'], 'trousers', CHINOS), print: 0.8, sleeve: 'short' }], her: [shirt([...WARM, ...SEA], 'sarong', KAMEN), tee([...WARM, ...PALE], 'trousers', DARK)], glasses: 0.3,
    does: [['at the shop', 'I sell sarongs. The same blue twenty times over, and each one finds its customer.', 'marche'], ['at the grocery', 'I have batteries, rice and advice. The advice is free.', 'marche']] },
  { id: 'hotel', local: true, n: 9, woman: 5, age: [22, 48], temper: [0.8, 0.8, 0.5, 0.6], who: ['the hotel worker', 'the lady from the hotel'], shoes: 1,
    him: [{ ...shirt(['#3a4f6b', '#6b4a2f', '#5a3a4a', '#d9d4c8'], 'trousers', DARK), sleeve: 'short' }, shirt(['#d9d4c8'], 'sarong', KAMEN, { gear: 'udeng' })], her: [{ topKind: 'kebaya', tops: KEBAYA, bottomKind: 'sarong', bottoms: KAMEN }], flower: 0.7,
    does: [['at the hotel', 'I fold towels into elephants. The children ask me for a shark.', 'touristes'], ['at the front desk', 'People ask me the way to the beach. It’s behind the person asking.', 'mer']] },
  { id: 'tetua', local: true, n: 7, woman: 5, age: [66, 78], temper: [0.7, 0.9, 0.45, 0.15], who: ['an elder of the village', 'an old lady of the village'],
    him: [shirt(PALE, 'sarong', KAMEN, { gear: 'udeng' }), shirt([...PALE, ...EARTH], 'shorts', CHINOS)], her: [{ topKind: 'kebaya', tops: KEBAYA, bottomKind: 'sarong', bottoms: KAMEN }, shirt(PALE, 'sarong', KAMEN)], gear: [0.3, ['hat']], glasses: 0.35,
    does: [['from the village', 'I knew this road when it was earth. You met more ducks than people.', 'village'], ['from the village', 'I walk to the banyan and back. The doctor chose the tree.', 'famille']] },
  { id: 'keluarga', local: true, n: 10, woman: 5, age: [29, 48], fat: 0.15, temper: [0.75, 0.55, 0.5, 0.6], who: ['a father', 'a mother'],
    him: [tee([...PALE, ...SEA, ...EARTH], 'shorts', CHINOS), { ...shirt(['#7a3a26', '#2d4a6b', '#3f5d5a'], 'trousers', CHINOS), print: 0.6, sleeve: 'short' }], her: [tee(TEES, 'trousers', JEANS, { denim: 1 }), shirt([...PALE, ...WARM], 'trousers', CHINOS)],
    does: [['with the family', 'There are three of them at home, and each wants a bigger kite than the others.', 'famille'], ['with the family', 'I’m bringing mangoes home. I’d been asked for eggs.', 'marche']] },
  { id: 'bugar', local: true, n: 8, woman: 5, age: [21, 46], muscle: 0.6, fat: -0.4, temper: [0.6, 0.7, 0.45, 0.65], who: ['someone in gym clothes, towel round the neck', 'someone in gym clothes, bottle in hand'], shoes: 1, trainers: true, sport: true,
    him: [tee([...DARK, ...WARM, ...SEA], 'shorts', DARK)], her: [tee([...WARM, ...SEA, ...DARK], 'trousers', DARK, { fitted: true })], watch: 0.6,
    does: [['from the gym', 'It was legs today. The stairs keep reminding me.', 'sport'], ['in training', 'Ten kilometres before the heat. After that, I negotiate with a sofa.', 'sport']] },

  { id: 'surfeur', n: 18, woman: 4, age: [21, 44], muscle: 0.35, fat: -0.35, temper: [0.65, 0.7, 0.6, 0.3], who: ['the barefoot surfer', 'the barefoot surfer girl'], tan: 0.45, faded: 0.35,
    him: [tee([...PALE, ...SEA, ...EARTH], 'shorts', SWIM)], her: [tee([...PALE, ...SEA, ...WARM], 'shorts', SWIM, { fitted: true })], barefoot: 0.7, long: 0.35, bearded: 0.6,
    does: [['here for the waves', 'I’ve been watching the sea for an hour. It’s work, you have to choose.', 'surf'], ['here for the waves', 'Three waves this morning. Two got me, the third hesitated.', 'mer']] },
  { id: 'nomade', n: 22, woman: 5, age: [24, 45], temper: [0.55, 0.65, 0.7, 0.6], who: ['the nomad with the laptop', 'the lady with the laptop'], shoes: 0.45, trainers: true,
    him: [tee([...PALE, ...DARK, ...EARTH], 'trousers', [...JEANS, ...CHINOS], { denim: 0.4 }), shirt([...PALE, ...SEA], 'shorts', CHINOS)], her: [tee([...PALE, ...EARTH], 'trousers', JEANS, { denim: 1, fitted: true }), shirt(PALE, 'shorts', CHINOS)], glasses: 0.45, watch: 0.4, bearded: 0.55,
    does: [['working remotely', 'I have a meeting at three. I no longer know in which country.', 'travail'], ['working remotely', 'I’m looking for a café with wifi and no music. They tell me that’s a temple.', 'travail']] },
  { id: 'creator', n: 12, woman: 6, age: [22, 38], temper: [0.75, 0.5, 0.65, 0.55], who: ['the filmmaker in dark glasses', 'the lady filmmaker in dark glasses'], shoes: 0.4, trainers: true,
    him: [{ ...shirt(['#7a3a26', '#2f6f86', '#d9a63a', '#5b8a6a'], 'shorts', [...PALE, ...CHINOS]), print: 0.9, sleeve: 'short' }, tee(DARK, 'trousers', CHINOS)], her: [tee(['#d9d4c8', '#c97a86', '#0f6b52', '#d98a5a'], 'sarong', ['#c97a86', '#0f6b52', '#e6dcc6', '#c9805a'], { plain: true, belt: true, fitted: true, neck: 'open' }), shirt(PALE, 'trousers', JEANS, { fitted: true, denim: 1 })], dark: 0.7, jewels: 0.7, chain: 0.4,
    does: [['behind a camera', 'I’m waiting for the right light. It was here while I was looking for the battery.', 'touristes'], ['behind a camera', 'I film hands at work. For faces, I ask first.', 'temple']] },
  { id: 'vacances', n: 28, woman: 5, age: [26, 70], fat: 0.25, temper: [0.7, 0.6, 0.6, 0.25], who: ['the traveller in the hat', 'the lady traveller in the hat'], tan: 0.15,
    him: [{ ...shirt([...SEA, ...PALE, ...WARM], 'shorts', CHINOS), print: 0.35, sleeve: 'short' }, tee(TEES, 'shorts', CHINOS)], her: [shirt([...PALE, ...WARM], 'shorts', [...JEANS, ...CHINOS]), tee(TEES, 'sarong', KAMEN), shirt([...PALE, ...SEA], 'trousers', CHINOS)], gear: [0.6, ['panama', 'panama', 'cap']], dark: 0.35, glasses: 0.2,
    does: [['on holiday', 'I have a three-hundred-page guidebook. I’m at the juice menu.', 'cuisine'], ['on holiday', 'I was told to do nothing. I’m practising, it takes longer than planned.', 'mer']] },
  { id: 'plage', n: 12, woman: 5, age: [22, 48], temper: [0.75, 0.55, 0.5, 0.35], who: ['the beach club regular', 'the lady from the beach club'], tan: 0.3,
    him: [shirt([...PALE, ...SEA, '#c9a98a'], 'shorts', [...SWIM, ...CHINOS])], her: [tee(['#d9d4c8', '#b5443c', '#24282e', '#e0a93a'], 'sarong', ['#d9d4c8', '#b5443c', '#24282e', '#e0a93a'], { plain: true, belt: true, fitted: true, neck: 'open' })], dark: 0.6, jewels: 0.8, chain: 0.3, watch: 0.4, matched: true,
    does: [['out for the evening', 'The sun sets after six. I booked for five, you never know.', 'soir'], ['out for the evening', 'I dance very badly, but for a very long time.', 'musique']] },
  { id: 'fit', n: 8, woman: 6, age: [23, 50], muscle: 0.55, fat: -0.45, temper: [0.6, 0.8, 0.5, 0.5], who: ['the traveller in sports clothes', 'the traveller with the yoga mat'], shoes: 0.7, trainers: true, sport: true,
    him: [tee([...DARK, ...SEA, ...PALE], 'shorts', DARK)], her: [tee([...EARTH, ...PALE, ...DARK], 'trousers', DARK, { fitted: true })], watch: 0.6,
    does: [['between two sessions', 'Yoga at seven. My body came, my mind is following by scooter.', 'sport'], ['between two sessions', 'A coconut, and I’m off again. Maybe.', 'sport']] },
];
const KINDRED = Object.fromEntries(KIN.map(k => [k.id, k]));

/// Which kind someone is, by chance `f`, among those who live here or came: `kin`, the town's own weights over the usual ones.
export function kind(f, local, kin = {}) {
  const list = KIN.filter(k => !!k.local === local), of = k => kin[k.id] ?? k.n; let left = f * list.reduce((s, k) => s + of(k), 0);
  for (const k of list) if ((left -= of(k)) < 0) return k;
  return list.find(k => of(k) > 0) || list[0];
}

/// One person: { id, kin, local, age, what, does, tone }. `name`: any word that is theirs alone; `of`: their kind, or its id.
export function someone(name, of) {
  const k = typeof of === 'string' ? KINDRED[of] : of, any = dice(name), local = !!k.local, woman = any('woman') * 10 < k.woman, some = (chance, salt) => any(salt) < (chance || 0);
  const age = Math.round(mix(k.age[0], k.age[1], (any('age') + any('age2')) / 2)), race = local ? AT_HOME : from(FROM_AFAR, any('from')), cut = from(woman ? k.her : k.him, any('cut'));
  const body = figure(name, { woman, local, age, muscle: k.muscle, fat: k.fat }), grey = ease(44, 68, age + 9 * around(any, 'grey'));
  const natural = blend(from(race.hair, any('hair')), '#93784f', (k.faded || 0) * any('faded') * (race.caucasian ? 1 : 0.35)), skin = blend(blend(...race.skin, any('skin')), '#8a5a3c', (k.tan || 0) * any('tan') * (local ? 0.6 : 0.7));
  const top = washed(from(cut.tops, any('top')), 0.16 + 0.26 * any('sun')), bottom = k.matched && cut.plain && woman ? top : washed(from(cut.bottoms.filter(c => gap(c, top) > 60).concat(cut.bottoms.every(c => gap(c, top) <= 60) ? DARK : []), any('bottom')), 0.12 + 0.2 * any('sun2')), wears = k.gear && some(k.gear[0], 'gear') ? from(k.gear[1], any('which')) : cut.gear || null, sarong = cut.bottomKind === 'sarong', temple = cut.topKind === 'kebaya';
  const hair = k.sport && woman ? 'low' : temple ? from(['bun', 'low'], any('knot')) : !woman && some(k.long, 'long') && age < 50 ? from(['long', 'wavy'], any('longer')) : wears && woman ? 'low' : wears === 'udeng' ? 'short' : from(woman ? race.her : race.him, any('style'));
  const barefoot = some(k.barefoot, 'bare'), shod = !barefoot && !sarong && some(k.shoes, 'shoes'), dark = some(k.dark, 'dark'), read = !dark && some((k.glasses || 0.06) + 0.25 * ease(45, 62, age), 'read');
  const tone = {
    ...(woman ? { body: 'woman' } : {}), visitor: race.caucasian, ...(race.roots ? { roots: race.roots } : {}), skin: 'medium', skinHex: skin, eyes: from(race.eyes, any('eyes')), hair, hairColor: blend(natural, SILVER, grey),
    topKind: cut.topKind, top, bottomKind: cut.bottomKind, bottom, accent: from(sarong ? ['#d9b45c', '#e8b23c', '#c7342f', '#f1ece2', '#c9568f'] : ['#3d5a6a', '#2b2f38', '#c7342f', '#e8dcc0', '#7a4a2a', '#4f6b4a'], any('accent')), gear: wears,
    ...(wears === 'panama' ? { hat: from(['#e9dcbd', '#d8c39a', '#f1ece2'], any('straw')) } : {}), ...(sarong ? { pattern: cut.plain ? 'plain' : 'batik' } : {}), ...(cut.belt ? { belt: true } : {}), ...(cut.neck ? { neck: cut.neck } : {}), ...(cut.sleeve ? { sleeve: cut.sleeve } : {}), ...(cut.fitted && body.shape.fat < 0.55 ? { fitted: true } : {}),
    ...(cut.print && some(cut.print, 'print') ? { print: true } : {}), ...(cut.denim && some(+cut.denim, 'denim') ? { denim: true } : {}), ...(temple && some(k.flower, 'flower') ? { flower: from(['#fff1b8', '#f2c9d8', '#fff4d6', '#ffd84a'], any('bloom')) } : {}),
    ...(dark ? { glasses: 'dark' } : read ? { glasses: 'fine', frame: from(['#1b1816', '#5a3d28', '#8a7a5c'], any('frame')) } : {}), ...(some(k.watch, 'watch') ? { watch: from(['#2b2f38', '#7a4c2e', '#8a8f94'], any('strap')) } : {}), ...(some(k.chain, 'chain') ? { chain: '#d9b45c' } : {}), ...(woman && some(k.jewels || 0.35, 'jewels') ? { earrings: '#d9b45c' } : {}),
    ...(shod ? { shoes: from(k.trainers ? TRAINERS : ['#2a211b', '#1f2224', '#5b3f2a'], any('pair')) } : { sandals: barefoot ? 'bare' : from(LEATHER, any('pair')) }),
    ...(!woman && some(k.bearded ?? (local ? 0.4 : 0.5), 'beard') ? { beard: local ? from(['stubble', 'thin', 'stubble', 'stubble', 'thin', 'stubble'], any('growth')) : from(['stubble', 'full', 'stubble'], any('growth')) } : {}),
    tall: body.tall, slim: body.slim, shape: body.shape, stoop: body.stoop, manner: body.manner, traits: { age: body.years },
  };
  const [job, does, like] = from(k.does, any('does'));
  return { id: name, kin: k.id, local, age, what: k.who[woman ? 1 : 0], does: { job, does, likes: [like], temper: k.temper }, tone };
}

/// How far apart two colours are, out of 441.
const gap = (p, q) => { const y = parts(q); return Math.hypot(...parts(p).map((v, i) => v - y[i])); };
/// How many of the things one tells people apart by differ between two of them.
export function apart(a, b) {
  const far = (p, q, least) => gap(p, q) > least;
  return [Math.abs(a.tall - b.tall) > 0.015, Math.abs(a.shape.fat - b.shape.fat) > 0.18, Math.abs(a.shape.muscle - b.shape.muscle) > 0.18, a.body !== b.body, a.visitor !== b.visitor, a.hair !== b.hair, far(a.hairColor, b.hairColor, 26), far(a.skinHex, b.skinHex, 20), Math.abs(a.traits.age - b.traits.age) > 0.12,
    a.topKind !== b.topKind, far(a.top, b.top, 30), a.bottomKind !== b.bottomKind, far(a.bottom, b.bottom, 30), a.gear !== b.gear, a.glasses !== b.glasses, a.beard !== b.beard, !a.shoes !== !b.shoes].filter(Boolean).length;
}

/// The strangers of a town: `most` people, `visitors` tenths of them from elsewhere, each their own.
export function cast(town, { visitors = 3, kin, most = 50 } = {}) {
  const all = [];
  for (let i = 0; i < most; i++) {                                      // whoever could be taken for one already there is drawn again
    const of = kind((i * 0.618034 + 0.31) % 1, i % 10 < 10 - visitors, kin), tries = [];
    for (let n = 0; n < 12; n++) { const p = someone(`${town || 'bali'}~${i}${n ? `.${n}` : ''}`, of), far = Math.min(99, ...all.map(q => apart(p.tone, q.tone))); tries.push([far, p]); if (far >= 6) break; }
    all.push(tries.reduce((a, b) => (b[0] > a[0] ? b : a))[1]);
  }
  return all;
}
