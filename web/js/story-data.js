// Island Story: the five towns, their people and the three gauges (the errands are in data/story/quests.json).
// Positions are metres in the town's own frame (x east, z south, like the district files). All the words are original,
// and no real business is named: the beach clubs and the shops here are made up.

import { DESK, GYM, GYM_CLEARING, GYM_PROPS, GYM_ROOF, GYM_SPOTS } from './gymyard.js';

export const SAVE_KEY = 'mc-story-v2';
export const LEGACY_SAVE_KEY = 'mc-story-v1';

// Tri Hita Karana: three ways of keeping a village in balance.
export const GAUGES = [
  { id: 'parahyangan', name: 'Parahyangan', hint: 'le respect du sacré' },
  { id: 'pawongan', name: 'Pawongan', hint: 'la relation à la communauté' },
  { id: 'palemahan', name: 'Palemahan', hint: 'l’équilibre avec la nature' },
];

// tone: what a person looks like and wears (see characters.js). skin: light | medium | deep. hair: short | long | bun | curly.
// topKind: tee | shirt | kebaya | bare. bottomKind: shorts | trousers | sarong. gear picks the headgear (hat, udeng, cap,
// helmet, bandana), extra the thing carried or stood next to, sandals a colour or 'bare'.
export const PLAYER_TONE = { skin: 'light', hair: 'short', hairColor: '#2a1b16', topKind: 'tee', top: '#ff7f61', bottomKind: 'shorts', bottom: '#14808a', sandals: '#3a2a20', accent: '#f7e3b5', gear: 'cap' };

// Where one may walk: `area` is a box, `shore` (Canggu) a measured line [z, x] with the sea to its west, and `sea` asks the viewer
// for the water of the district. `light` is the sky ('day' or 'golden'), `tint` a faint colour laid over the view.
// fauna: kind, a spot, how many and how far they roam (see animals.js).
// Canggu's places in 3D (js/models.js draws them from assets/models). `props` never move: {model, x, z, yaw, accent},
// `afloat` for the boats. `people` are extras with one movement each. Whatever stands there is in the
// way as it is drawn (obstacles.js); `solids` adds what is drawn elsewhere, as circles {x, z, r}. `icon` is the flat drawing shown if the model cannot be loaded.
const TEDUNG = (x, z, accent) => ({ model: 'tedung', x, z, accent, icon: 'banner' });
const STALL = (x, z, yaw, accent) => {                                        // a stall and its three baskets on the table
  const at = (u, v) => [x + u * Math.cos(yaw) - v * Math.sin(yaw), z + u * Math.sin(yaw) + v * Math.cos(yaw)];
  return [{ model: 'stall', x, z, yaw, accent, icon: 'basket' }, ...['basket_banana', 'basket_rambutan', 'basket_mangosteen'].map((model, i) => {
    const [bx, bz] = at((i - 1) * 0.68, -0.35);
    return { model, x: bx, z: bz, y: 0.76, yaw: i * 2 };
  })];
};
const POST = (x, z, yaw = 0) => ({ model: 'lantern_post', x, z, yaw, icon: 'banner' });
const EXTRA = (x, z, heading, clip, tone, y) => ({ x, z, heading, clip, tone, y });
const FISHER = (cloth, top) => ({ sandals: 'bare', skin: 'deep', hairColor: '#191210', topKind: top, top: '#e8e2d2', bottomKind: 'shorts', bottom: cloth, accent: '#f1ece2', gear: 'udeng' });

// The street's clutter: [model, x, z, yaw, colour]. None of it is surveyed: it is what such a street usually holds.
const CLUTTER = [
  // round the market
  ['crates', -703.2, 200.5, 0.3], ['crates', -689.6, 207.4, -0.5], ['crates', -702.9, 210.8, 1.2], ['crates', -689.4, 196.6, 0],
  ['pot_plant', -705.6, 196.4, 0], ['pot_plant', -688.2, 195.8, 1], ['pot_plant', -705.6, 212, 2], ['pot_plant', -687.8, 211.2, 0.5],
  ['pot_plant', -696.6, 194.4, 0], ['scooter', -703.9, 213.4, 0.5, '#c9402f'], ['scooter', -702.6, 213.8, 0.35, '#2e6db0'], ['scooter', -690.3, 213.2, -0.4, '#e8e4da'],
  ['scooter', -688.9, 212.9, -0.55, '#2b2b30'], ['warung_sign', -704.6, 206, 1.57, '#8f2f22'], ['trash', -688.4, 201.6, 0], ['umbul', -707, 194, 0, '#c9402f'],
  ['umbul', -686.4, 193.6, 3.14, '#f2b830'], ['umbul', -707.4, 215.5, 0, '#f4f0e6'], ['umbul', -686.6, 215, 3.14, '#2e6db0'], ['basket_rambutan', -698.4, 200.6, 0],
  ['basket_banana', -691.3, 200.5, 1], ['cable_span', -708.4, 202, 1.5708], ['cable_span', -685.6, 202, 1.5708],
  // on the way to the temple
  ['umbul', -549.4, 24.5, 0, '#c9402f'], ['umbul', -530.4, 24.5, 3.14, '#f2b830'], ['umbul', -549.4, 11.5, 0, '#f4f0e6'], ['umbul', -529.6, 6, 3.14, '#2e6db0'],
  ['pot_plant', -546.6, 19.2, 0], ['pot_plant', -533.6, 19.4, 1], ['pot_plant', -547.2, 13, 2], ['pot_plant', -533.4, 14.6, 0],
  ['canang', -542.2, 17.8, 0], ['canang', -537.8, 17.8, 0], ['scooter', -550.6, 29.4, 1.2, '#3f8f3a'], ['scooter', -550.9, 31, 1.35, '#c9402f'],
  ['scooter', -524.6, 26.4, -1.3, '#2e6db0'], ['trash', -551.4, 22, 0], ['cable_span', -552.6, 14, 1.5708], ['cable_span', -525.4, 29, 1.5708],
  // on the sand, out of reach of a walk
  ['umbul', -1077.4, 715.4, 0, '#c9402f'], ['umbul', -1071.6, 733.5, 3.14, '#f2b830'], ['umbul', -1084.5, 712, 0, '#f4f0e6'], ['crates', -1079.6, 722.8, 0.4],
  ['crates', -1081.2, 725.4, -0.6], ['scooter', -1068.4, 724.2, 2.4, '#e8e4da'], ['scooter', -1067.2, 722.4, 2.2, '#2b2b30'], ['trash', -1069.6, 716.4, 0],
  ['tedung', -1074.6, 719.6, 0, '#f0b62c'], ['tedung', -1071, 727.4, 0, '#c9402f'], ['pot_plant', -1066.8, 718, 0], ['basket_banana', -1080.6, 723.8, 0],
  ['canang', -1080.4, 719.2, 0],
  // in front of the warung
  ['warung_sign', -674.4, 166.2, -1.5708, '#1f5a3c'], ['warung_table', -672.4, 167.8, 0.2, '#2e6db0'], ['warung_table', -672.8, 173.6, -0.3, '#c9402f'], ['warung_table', -676.5, 170.5, 0.1, '#3f8f3a'], ['scooter', -668.6, 165.2, -1.1, '#3f8f3a'],
  ['scooter', -669.8, 164.6, -1.25, '#c9402f'], ['scooter', -676.8, 175, 0.9, '#2e6db0'], ['pot_plant', -668.2, 175, 0], ['pot_plant', -676.4, 164, 1],
  ['trash', -678.8, 163.4, 0], ['crates', -680.4, 170.4, 0.8], ['umbul', -668, 178, 0, '#2e6db0'], ['umbul', -682, 163.4, 3.14, '#c9402f'],
  ['cable_span', -684.6, 170, 1.5708], ['parked_van', -677, 160, -0.74, '#e8e4da'],
  // south of the market
  ['scooter', -699.8, 217.6, 1.9, '#e8e4da'], ['scooter', -701.2, 218, 2, '#2b2b30'], ['pot_plant', -694.2, 216.4, 0], ['crates', -694.4, 219.4, 0.3],
  ['umbul', -702.6, 222, 0, '#f2b830'], ['umbul', -692, 222.4, 3.14, '#f4f0e6'], ['warung_sign', -698.4, 224, 3.14, '#8f2f22'], ['trash', -691.8, 217.4, 0],
  ['parked_van', -706, 222, 0.3, '#3b78a8'],
  // feast-day bamboo, offerings and baskets in the middle of the two squares
  ['penjor', -701.6, 193.4, 0], ['penjor', -692.2, 193.4, 3.14], ['umbul', -698.6, 191.2, 0, '#c9402f'], ['umbul', -694.2, 189.6, 3.14, '#f2b830'],
  ['crates', -701.9, 196.2, 0.7], ['crates', -692.4, 196.6, -0.4], ['pot_plant', -699.8, 193, 1], ['pot_plant', -694.4, 193.2, 2],
  ['basket_mangosteen', -699.3, 200.9, 2], ['basket_banana', -694.6, 201, 0],
  ['penjor', -544.4, 19.6, 0], ['penjor', -536.2, 19.2, 3.14], ['canang', -541.6, 20.4, 0], ['canang', -538.4, 20.2, 0],
  ['gebogan', -543.2, 17.2, 0], ['gebogan', -536.6, 18.2, 0], ['pot_plant', -544.8, 23.4, 1], ['pot_plant', -534.9, 23.2, 2],
];
// Where life goes on (lives.js): the parts of town people keep to, and the spots there with what one may do at each. `face`
// is where one looks (radians, 0 = north), `seat` the height one sits at, `who` keeps a spot for some, `haunt` with an @ is a
// neighbour's own corner. Typical of such places, not surveyed.
const TABLES = [[-672.4, 167.8, 0.2], [-672.8, 173.6, -0.3], [-676.5, 170.5, 0.1]];
const STOOLS = TABLES.flatMap(([x, z, yaw]) => [1, -1].map(side => ({ haunt: 'pasar', acts: ['eat', 'drink', 'phone', 'sit'], seat: 0.465, face: side > 0 ? yaw : yaw + Math.PI,
  x: x + 0.1 * Math.cos(yaw) - side * 0.62 * Math.sin(yaw), z: z + 0.1 * Math.sin(yaw) + side * 0.62 * Math.cos(yaw) })));
const SPOT = (haunt, acts, x, z, face, more) => ({ haunt, acts, x, z, face, ...more }), SEAWARD = -2.1;
const SHORE_RUN = [[-1058, 714], [-1052, 724], [-1044, 736], [-1040, 742], [-1046, 736], [-1055, 720], [-1062, 707], [-1066, 694], [-1070, 684], [-1065, 696]];
const LIFE = {
  haunts: {
    pasar: { name: 'au marché', x: -696.5, z: 204, r: 15 }, warung: { name: 'au warung d’Ayu', x: -674, z: 170, r: 11 }, pura: { name: 'devant le temple', x: -541, z: 25, r: 21 }, pantai: { name: 'à la plage', x: -1058, z: 715, r: 34 },
    sawah: { name: 'dans les rizières', x: -374, z: -100, r: 30 }, papan: { name: 'à son atelier de planches', x: -860, z: 790, r: 12 },
    kios: { name: 'à son kiosque de vêtements', x: -683, z: 209, r: 6 }, toko: { name: 'à son épicerie', x: -661, z: 180, r: 6 }, sasana: { name: 'à la salle de sport', x: GYM.x, z: GYM.z, r: 9 },
  },
  // what one may ask the way to
  places: {
    warung: { name: 'Le warung d’Ayu', x: -670, z: 170 }, marche: { name: 'Le marché', x: -696.5, z: 203.5 }, temple: { name: 'Le temple', x: -540, z: 24 }, plage: { name: 'La plage', x: -1058, z: 716 },
    riziere: { name: 'Les rizières', x: -376, z: -98 }, surf: { name: 'L’atelier de Made', x: -860, z: 790 }, argent: { name: 'Le distributeur', x: -664.6, z: 171 }, sport: { name: 'La salle de sport', x: DESK.x, z: DESK.z },
  },
  spots: [
    ...STOOLS,
    ...GYM_SPOTS,
    // before the four stalls, the baskets within reach
    SPOT('pasar', ['shop'], -701.1, 197.4, Math.PI), SPOT('pasar', ['shop'], -699.9, 197.2, Math.PI), SPOT('pasar', ['shop'], -693.7, 197.2, Math.PI), SPOT('pasar', ['shop'], -692.3, 197.5, Math.PI),
    SPOT('pasar', ['shop'], -700.7, 209.9, 0), SPOT('pasar', ['shop'], -699.4, 209.9, 0), SPOT('pasar', ['shop'], -692.3, 209.9, 0),
    SPOT('pasar', ['watch', 'phone', 'drink'], -705.4, 206.6, 1.4), SPOT('pasar', ['watch', 'photo'], -688.4, 204.6, -1.5), SPOT('pasar', ['watch', 'phone'], -697.6, 213.4, 0.1), SPOT('pasar', ['watch', 'photo'], -696.4, 192.2, 3.0),
    SPOT('pasar', ['tinker'], -703.4, 215.1, -0.35, { who: ['agus'] }), SPOT('pasar', ['tinker'], -690.6, 214.6, 0.1, { who: ['agus'] }), SPOT('pasar', ['tinker'], -670.4, 166.3, 0.8, { who: ['agus'] }),
    // the basket goes round
    ...[[-704.6, 198.4, 1.6], [-696.6, 196.6, 2.6], [-696.4, 204.4, 1.2], [-688.6, 206.4, -1.4], [-689.4, 216.2, -0.7], [-698.4, 214.6, 0.3], [-705.6, 210.2, 1.3]].map(([x, z, f]) => SPOT('pasar', ['round'], x, z, f)),
    // the warung: a counter, the tables, a floor to sweep
    SPOT(['pasar', '@ayu'], ['serve'], -682.6, 172.2, -1.57, { counter: true, who: ['ayu', 'dewi'] }), SPOT(['pasar', '@ayu'], ['serve'], -682.6, 173.4, -1.57, { counter: true, who: ['ayu', 'dewi'] }),
    SPOT(['pasar', '@ayu'], ['serve'], -671.1, 168.3, -1.2, { who: ['ayu', 'dewi'] }), SPOT(['pasar', '@ayu'], ['serve'], -674.3, 173.4, 1.4, { who: ['ayu', 'dewi'] }), SPOT(['pasar', '@ayu'], ['serve'], -675.2, 170.2, -1.5, { who: ['ayu', 'dewi'] }),
    SPOT('pasar', ['sweep'], -679.2, 173.6, 1.2, { who: ['dewi'] }), SPOT('@ayu', ['watch', 'phone'], -670, 170, 0.9), SPOT('@ayu', ['watch'], -673.8, 176, 0.5),
    // the forecourt of the temple, out of the procession's way
    SPOT('pura', ['watch', 'phone'], -549.2, 31.2, 0.6), SPOT('pura', ['watch', 'photo'], -532.6, 39, -0.35), SPOT('pura', ['watch', 'phone'], -527.4, 41.6, -0.5), SPOT('pura', ['sit', 'watch'], -552.6, 20.4, 1.3, { pose: 'squat' }), SPOT('pura', ['sit', 'phone'], -546.5, 33.3, 0.3, { pose: 'squat' }),
    SPOT('pura', ['pray'], -542.6, 22, 0.35), SPOT('pura', ['pray'], -537.3, 22.4, -0.4), SPOT('pura', ['stretch'], -541.6, 33.6, 3.0), SPOT('pura', ['stretch'], -536.4, 36.6, 2.6),
    SPOT(['pura', '@ketut'], ['sweep'], -545.6, 28.6, 0.4, { who: ['nyoman', 'ketut'] }), SPOT('pura', ['sweep'], -549.4, 17, 1.9, { who: ['nyoman'] }), SPOT('pura', ['sweep'], -553.4, 26.8, 1.1, { who: ['nyoman'] }),
    SPOT('@ketut', ['watch'], -547, 23.6, 2.2), SPOT('@ketut', ['watch'], -550.2, 27.4, 1.2),
    SPOT('@luh', ['watch', 'phone'], -524, 34, -0.8), SPOT('@luh', ['watch'], -521.4, 37.6, -0.6), SPOT('@luh', ['watch'], -526.4, 38.6, -0.4),
    // the sand
    SPOT('pantai', ['sea', 'photo'], -1062.2, 722.6, SEAWARD), SPOT('pantai', ['sea', 'photo'], -1058.6, 727.2, SEAWARD), SPOT('pantai', ['sea'], -1069.4, 711.2, SEAWARD), SPOT('pantai', ['sea', 'phone'], -1064.6, 716.4, SEAWARD),
    SPOT('pantai', ['sit', 'sea'], -1059.8, 720.4, SEAWARD, { seat: 0.1, pose: 'rest' }), SPOT('pantai', ['sit', 'sea'], -1056.4, 724.6, SEAWARD, { seat: 0.1, pose: 'rest' }), SPOT('pantai', ['sit', 'sea'], -1066.4, 708.6, SEAWARD, { seat: 0.1, pose: 'rest' }),
    SPOT('pantai', ['stretch'], -1053.6, 719.4, -2.6), SPOT('pantai', ['stretch'], -1051.2, 723.4, -2.4), SPOT('pantai', ['stretch'], -1057.4, 709.6, -1.8), SPOT('pantai', ['drink', 'phone'], -1058.8, 704.8, -2.4), SPOT('pantai', ['drink', 'watch'], -1055.4, 713.4, -2),
    SPOT('pantai', ['jog'], -1058, 714, SEAWARD, { loop: SHORE_RUN }), SPOT('pantai', ['jog'], -1052, 724, SEAWARD, { loop: [...SHORE_RUN].reverse() }),
    SPOT('pantai', ['watch'], -1066.6, 713.6, SEAWARD, { who: ['wira'], me: 'Je surveille l’eau. Celui en short rouge va trop loin', they: 'surveille les baigneurs' }), SPOT('pantai', ['watch'], -1060.6, 724.8, SEAWARD, { who: ['wira'], me: 'Je surveille l’eau, toujours', they: 'surveille les baigneurs' }),
    // each neighbour's own corner
    SPOT('@wayan', ['work'], -380, -110, 0.6, { me: 'J’arrache les mauvaises herbes, elles aussi se lèvent tôt', they: 'désherbe sa parcelle' }), SPOT('@wayan', ['work'], -385.4, -103.9, 2, { me: 'Je dégage le canal', they: 'dégage un canal' }), SPOT('@wayan', ['drink'], -375.4, -113.6, -2.4), SPOT('@wayan', ['watch'], -372.4, -104.6, 1.8, { me: 'Je regarde le niveau de l’eau', they: 'surveille le niveau de l’eau' }),
    SPOT('@made', ['work'], -860, 790, -2.3, { me: 'Je ponce une planche. Ne souffle pas, ça vole', they: 'ponce une planche' }), SPOT('@made', ['work'], -862.8, 787.4, -1, { me: 'Je reprends un nez de planche', they: 'reprend une planche' }), SPOT('@made', ['drink'], -856.2, 786.4, -2.6), SPOT('@made', ['sea'], -866.4, 793.4, SEAWARD),
    SPOT('@putu', ['phone'], -496, 177, -1.1, { me: 'Je regarde la prochaine adresse. Elle n’existe pas', they: 'cherche une adresse sur son téléphone' }), SPOT('@putu', ['drink'], -498.6, 175.2, 0.8), SPOT('@putu', ['watch'], -493.2, 180.2, -0.8, { me: 'J’attends une commande', they: 'attend une commande' }), SPOT('@putu', ['sit'], -499.6, 180.2, 0.4, { pose: 'squat' }),
    SPOT('@nengah', ['sell', 'phone', 'drink'], -700, 199.45, 0, { fixed: true }),
    // behind their counters: the clothes kiosk and the corner shop
    SPOT('kios', ['sell', 'phone', 'drink'], -682.1, 207.8, -Math.PI / 2, { fixed: true, who: ['murni'] }), SPOT('toko', ['sell', 'phone', 'drink'], -659.95, 179.6, -Math.PI / 2, { fixed: true, who: ['tono'] }),
    SPOT('@gede', ['work'], -1062, 714, -1.2, { me: 'Je recouds le filet', they: 'répare son filet' }), SPOT('@gede', ['sea'], -1067, 716.2, SEAWARD, { me: 'Je lis le vent sur l’eau', they: 'regarde la mer' }), SPOT('@gede', ['sit'], -1060.2, 711.2, SEAWARD, { pose: 'squat' }),
  ],
};
const CANGGU_SCENE = {
  base: 'assets/',
  clearings: [[-540, 15, 15], [-533, 27, 13], [-697, 204, 14], [-376, -86, 13], [-357, -86, 13], [-1064, 718, 9], GYM_CLEARING],
  canopies: [GYM_ROOF],
  props: [
    // brick floors: the market square and the temple forecourt
    { model: 'paving', x: -696.5, z: 206.5, area: [20, 22], accent: '#c08a66' },
    { model: 'paving', x: -540, z: 23, area: [12, 14], accent: '#b7a58e' },
    { model: 'paving', x: -541, z: 9, area: [14, 14], accent: '#a8937c' },
    // the split gate, its guardians and parasols, the shrine behind
    { model: 'candi_bentar', x: -540, z: 16, icon: 'offering' }, { model: 'meru', x: -545.5, z: 5, icon: 'offering' },
    { model: 'statue', x: -544.2, z: 18.4 }, { model: 'statue', x: -535.8, z: 18.4 },
    TEDUNG(-546.4, 17, '#f0b62c'), TEDUNG(-533.6, 17, '#f4f0e6'), TEDUNG(-542.8, 6.5, '#c9402f'),
    { model: 'canang', x: -541.4, z: 17.4 }, { model: 'canang', x: -538.6, z: 17.4 }, { model: 'canang', x: -545.4, z: 7.2, y: 0.02 },
    // the market
    ...STALL(-700, 199, 0, '#c9402f'), ...STALL(-693, 199, 0, '#2e6db0'), ...STALL(-700, 208, Math.PI, '#7a3f8f'), ...STALL(-693, 208, Math.PI, '#3f8f3a'),
    TEDUNG(-704.5, 203.5, '#c9402f'),
    // the jukung at the water's edge, and two more out on the swell
    { model: 'jukung', x: -1083, z: 720, yaw: -0.785, afloat: true, accent: '#d6452f', icon: 'jukung' },
    { model: 'jukung', x: -1108, z: 700, yaw: 0.35, afloat: true, accent: '#f2b830', icon: 'jukung' },
    { model: 'jukung', x: -1122, z: 748, yaw: -1.1, afloat: true, accent: '#7a4fa0', icon: 'jukung' },
    // the flooded terraces
    { model: 'terrace', x: -377, z: -86 }, { model: 'terrace', x: -358.6, z: -86 },
    // feast-day penjor along the way to the gate, lanterns for the evening, bulbs over the market
    { model: 'penjor', x: -546.6, z: 26, yaw: 0, icon: 'banner' }, { model: 'penjor', x: -533.4, z: 35, yaw: Math.PI, icon: 'banner' },
    POST(-545.8, 21), POST(-535, 20.6, Math.PI), POST(-548.4, 9), POST(-668, 167), POST(-383, -97), POST(-857, 794, Math.PI), POST(-1079, 715), POST(-1061, 710, Math.PI),
    { model: 'string_lights', x: -696.5, z: 203.5, icon: 'banner' },
    // warung parasols and planted shade (procedural, story-only)
    { model: 'parasol', x: -672.2, z: 167.6, accent: '#c9402f' }, { model: 'parasol', x: -672.6, z: 173.4, accent: '#2e6db0' }, { model: 'parasol', x: -676.3, z: 170.3, accent: '#3f8f3a' },
    { model: 'kios_baju', x: -682.2, z: 209, yaw: Math.PI / 2 }, { model: 'kios_toko', x: -660, z: 180, yaw: Math.PI / 2 }, { model: 'papan_motor', x: -688.6, z: 217.2, yaw: 0.5 },       // clothes, groceries, and Agus's scooters
    { model: 'atm', x: -663.5, z: 171, yaw: Math.PI / 2, accent: '#2f8f86' },                  // the cash machine across from the warung
    { model: 'frangipani', x: -666.5, z: 176.5, yaw: 0.3, scale: 1.0 }, { model: 'frangipani', x: -682.5, z: 160.5, yaw: 1.1, scale: 0.9 },
    { model: 'frangipani', x: -548.5, z: 12.0, yaw: 0.8, scale: 0.95 }, { model: 'frangipani', x: -531.5, z: 12.5, yaw: 2.0, scale: 0.9 },
    { model: 'palm', x: -1060.0, z: 706.0, yaw: 0.2, scale: 1.0 }, { model: 'palm', x: -1055.0, z: 712.0, yaw: 1.4, scale: 0.92 }, { model: 'palm', x: -1072.0, z: 706.0, yaw: 2.1, scale: 1.05 },
    ...GYM_PROPS,                                                                              // Sasana Karang, the open-air gym west of the market
    ...CLUTTER.map(([model, x, z, yaw, accent]) => ({ model, x, z, yaw, accent })),
  ],
  people: [
    EXTRA(-1083.6, 719.4, 2.356, 'sit', FISHER('#8a4f7a', 'bare'), 0.15), EXTRA(-1082.6, 720.4, -0.785, 'sit', FISHER('#2f5b6e', 'bare'), 0.15),
    EXTRA(-698.6, 197.1, Math.PI, 'talk', { body: 'woman', skin: 'medium', hair: 'bun', hairColor: '#17100d', topKind: 'kebaya', top: '#e8c53a', bottomKind: 'sarong', bottom: '#5a3a2a', accent: '#c7342f' }),
    EXTRA(-694.6, 210.1, 0, 'idle', { skin: 'light', hairColor: '#1b1310', topKind: 'shirt', top: '#f1eee4', bottomKind: 'sarong', bottom: '#6b6f7a', accent: '#e8e2d2', gear: 'udeng' }),
    EXTRA(-367.6, -95.2, 2.6, 'work', { skin: 'deep', hairColor: '#241812', topKind: 'shirt', top: '#8f9a58', bottomKind: 'shorts', bottom: '#4a4034', accent: '#d9b45c', gear: 'hat' }),
  ],
  sacred: [{ x: -540, z: 10.5, hw: 9, hd: 9.5 }],               // the gate and the shrine's court: no vehicle goes in
  procession: { porters: 6, gap: 2.3, speed: 0.65, path: [[-526, 40], [-531, 33], [-534, 31], [-540, 24], [-540, 10], [-536, 6], [-529.5, 8], [-528.8, 15], [-530.3, 21], [-528.5, 26]] },
  life: LIFE,
  solids: [{ x: -557, z: 22, r: 0.45 }],                            // the gangsa one may play
};

export const TOWNS = {
  Canggu: {
    id: 'Canggu', city: 'data/cities/canggu.json', start: { x: -522, z: 40, yaw: -0.82 },
    area: { minX: -1280, maxX: 450, minZ: -560, maxZ: 1150 },
    shore: [[-700, -1900], [290, -1610], [410, -1450], [470, -1350], [530, -1300], [590, -1230], [650, -1110],
            [710, -1090], [770, -1030], [830, -930], [890, -890], [950, -830], [1010, -750], [1070, -630], [1150, -600]],
    ambiance: { light: 'day', tint: [255, 214, 120, 0], sound: ['surf', 'birds', 'scooters'], people: 'farmers, surfers and scooters', errands: 'water, food and the sunset' },
    fauna: [{ kind: 'dog', at: [-640, 150], n: 2, r: 30 }, { kind: 'chicken', at: [-690, 190], n: 4, r: 8 }, { kind: 'bird', at: [-400, -60], n: 5, r: 120 }, { kind: 'dragonfly', at: [-360, -90], n: 6, r: 30 }, { kind: 'chicken', at: [-696.5, 196], n: 3, r: 3 }, { kind: 'dog', at: [-543.5, 25], n: 1, r: 2 }],
    scene: CANGGU_SCENE,
    npcs: [
    {
      id: 'wayan', name: 'Wayan', role: 'Paysan', x: -380, z: -110, face: 0.6, routine: { work: true },
      tone: { skin: 'deep', hair: 'short', hairColor: '#3a3430', topKind: 'shirt', top: '#7d8f4c', bottomKind: 'trousers', bottom: '#5b4630', sandals: 'bare', accent: '#d9b45c', gear: 'hat' },
      ambient: ['Le subak partage l’eau comme on partage le riz : chacun son tour.',
                'Écoute : quand le canal chante, les rizières dorment tranquilles.'],
      talk: {
        text: 'Om Swastiastu. Tu marches vite pour quelqu’un qui regarde le ciel.',
        choices: [
          { label: 'Que cultivez-vous ici ?', reply: 'Du riz, et un peu de patience. Surtout de la patience.' },
          { label: 'Qu’est-ce qu’un subak ?', reply: 'Une famille d’eau. Chaque champ prend son tour, et chacun dépose une offrande au temple de l’eau.' },
        ],
      },
    },
    {
      id: 'ayu', name: 'Ayu', role: 'Gérante de warung', x: -670, z: 170, face: 0.9, routine: { to: [-5, 4], rest: 5 },
      tone: { body: 'woman', skin: 'medium', hair: 'bun', hairColor: '#17100d', topKind: 'kebaya', top: '#e0679a', bottomKind: 'sarong', bottom: '#2d5c8a', sandals: '#c9a56a', accent: '#ff9bb8', flower: '#fff4d6' },
      ambient: ['Ici, on ne ferme pas : on s’endort à moitié.',
                'Nasi campur, es jeruk, et les nouvelles du village : tout est compris.'],
      talk: {
        text: 'Nasi campur ou mie goreng ? Ce qui reste, c’est pour les amis.',
        choices: [
          { label: 'Qu’est-ce qui part le plus vite ?', reply: 'Le nasi campur, avec du tempeh et beaucoup de sambal. Le sambal, c’est une opinion.' },
          { label: 'Il y a beaucoup de monde ?', reply: 'Le matin, les surfeurs. Le soir, les scooters qui font la queue pour les commandes.' },
        ],
      },
    },
    {
      id: 'made', name: 'Made', role: 'Shaper de surf', x: -860, z: 790, face: -2.3, routine: { work: true },
      tone: { skin: 'medium', hair: 'curly', hairColor: '#241812', topKind: 'bare', top: '#b57a50', bottomKind: 'shorts', bottom: '#2b7bb8', sandals: 'bare', accent: '#ff7f61', gear: 'bandana', extra: 'board' },
      ambient: ['Une planche, c’est de l’air, de la mousse et de la patience.',
                'La mer prête les vagues. Il faut les rendre avec respect.'],
      talk: {
        text: 'Je ponce depuis l’aube. La mousse me pardonne tout, la mer rien.',
        choices: [
          { label: 'Tu façonnes quoi ?', reply: 'Des longboards, surtout. Plus faciles pour l’océan comme pour les débutants.' },
          { label: 'Comment choisir sa première planche ?', reply: 'Plus grande que tu ne le crois, plus légère que tu ne le crains. Et un leash neuf.' },
        ],
      },
    },
    {
      id: 'ketut', name: 'Ketut', role: 'Guide de temple', x: -547, z: 23, face: 2.2, routine: { to: [-4, 3], rest: 6 },
      tone: { skin: 'deep', hair: 'short', hairColor: '#191210', topKind: 'shirt', top: '#f2ecde', bottomKind: 'sarong', bottom: '#8a4f3a', sandals: '#4a3526', accent: '#e8b04a', gear: 'udeng' },
      ambient: ['Un sarong et un sourire ouvrent déjà la moitié des portes.',
                'Dans un temple, on parle bas et on ne marche pas sur les offrandes.'],
      talk: {
        text: 'Om Swastiastu. Je guide ceux qui veulent comprendre avant de photographier.',
        choices: [
          { label: 'Que porter dans un temple ?', reply: 'Un sarong et une ceinture, épaules et jambes couvertes. C’est une manière de dire bonjour aux lieux.' },
          { label: 'Pourquoi ces petites offrandes au sol ?', reply: 'Ce sont des canang sari : un merci, chaque matin. On les contourne, on ne les écrase jamais.' },
        ],
      },
    },
    {
      id: 'putu', name: 'Putu', role: 'Livreur de scooter', x: -496, z: 177, face: -1.1,
      tone: { skin: 'light', hair: 'short', hairColor: '#1b1310', topKind: 'tee', top: '#6fcf8b', bottomKind: 'trousers', bottom: '#33404f', sandals: '#222a30', accent: '#14808a', gear: 'helmet', extra: 'scooter' },
      ambient: ['Deux roues, trois sacs, zéro excuse.',
                'Le casque ne se discute pas. Le sambal, si.'],
      talk: {
        text: 'Avant l’aube, sur la route, on voit des choses que les touristes ne verront jamais.',
        choices: [
          { label: 'Tu livres quoi, le matin ?', reply: 'Du pain, du poisson, des colis, des nouvelles. Surtout des nouvelles.' },
          { label: 'Elle est calme, la route ?', reply: 'Jamais. Mais on se salue : un petit coup de klaxon, c’est dire bonjour.' },
        ],
      },
    },
    {
      id: 'nengah', name: 'Nengah', role: 'Marchande de fruits', x: -700, z: 199.45, face: 0,
      tone: { body: 'woman', skin: 'medium', hair: 'bun', hairColor: '#6a625c', topKind: 'kebaya', top: '#c58a3d', bottomKind: 'sarong', bottom: '#43352a', sandals: '#c9a56a', accent: '#f2c14e', flower: '#ffd84a' },
      ambient: ['Les bananes du matin, les ramboutans de midi : chaque fruit a son heure.',
                'On paie en pièces du jeu, et on repart avec un sourire en plus.'],
      talk: {
        text: 'Om Swastiastu ! Des mangoustans ? Cueillis hier, gardés dans les feuilles.',
        choices: [
          { label: 'Comment choisir un mangoustan ?', reply: 'La peau cède un peu sous le doigt. Dure comme un caillou, il a trop attendu.' },
          { label: 'Qui vient au marché ?', reply: 'Tout le village, tôt. Les offrandes d’abord, le déjeuner ensuite.' },
        ],
      },
    },
    {
      id: 'gede', name: 'Gede', role: 'Pêcheur de jukung', x: -1062, z: 714, face: -1.57, routine: { work: true },
      tone: { skin: 'deep', hair: 'short', hairColor: '#241812', topKind: 'bare', top: '#8d5a3b', bottomKind: 'shorts', bottom: '#7a3f5f', sandals: 'bare', accent: '#f1ece2', gear: 'hat' },
      ambient: ['Le jukung a des yeux peints : il voit la vague avant moi.',
                'On part quand la mer est plate, on rentre quand le filet est honnête.'],
      talk: {
        text: 'Om Swastiastu. Regarde-le : deux balanciers, une voile, et jamais pressé.',
        choices: [
          { label: 'Pourquoi ces couleurs ?', reply: 'Chaque famille a les siennes. On reconnaît son voisin avant de voir son visage.' },
          { label: 'La pêche est bonne ?', reply: 'Elle l’est quand on laisse les petits grandir. La mer tient ses comptes.' },
        ],
      },
    },
    {
      id: 'luh', name: 'Luh', role: 'Meneuse de procession', x: -524, z: 34, face: -0.9,
      tone: { body: 'woman', skin: 'light', hair: 'bun', hairColor: '#17100d', topKind: 'kebaya', top: '#f4ead2', bottomKind: 'sarong', bottom: '#7a2f4a', sandals: '#c9a56a', accent: '#e8b23c', flower: '#fff1b8' },
      ambient: ['Les gebogan montent au temple : des fruits, des fleurs, et beaucoup de soin.',
                'On marche au pas de la plus lente. Personne ne reste derrière.'],
      talk: {
        text: 'Om Swastiastu. La procession passe la porte : reste sur le côté, et regarde.',
        choices: [
          { label: 'Que portent-elles ?', reply: 'Des gebogan : des fruits et des fleurs en tour, pour remercier. On les rapporte ensuite à la maison.' },
          { label: 'Puis-je photographier ?', reply: 'De loin, sans passer devant, et jamais quand on prie.' },
        ],
      },
    },
    ],
  },
  Seminyak: {
    id: 'Seminyak', start: { x: -60, z: -10, yaw: 0.6 },
    area: { minX: -340, maxX: 340, minZ: -440, maxZ: 440 },
    ambiance: { light: 'golden', tint: [255, 150, 70, 0.09], sound: ['music', 'crickets', 'scooters'], people: 'shopkeepers, musicians and night people', errands: 'music, the market and the evening path' },
    fauna: [{ kind: 'dog', at: [-40, 0], n: 3, r: 40 }, { kind: 'cat', at: [-110, -50], n: 2, r: 15 }, { kind: 'chicken', at: [-145, -140], n: 3, r: 10 }, { kind: 'bird', at: [-200, -60], n: 4, r: 140 }],
    npcs: [
      {
        id: 'komang', name: 'Komang', role: 'Jeune musicien', x: -115, z: -45, face: 0.9, routine: { to: [6, 5], rest: 7 },
        tone: { skin: 'light', hair: 'long', hairColor: '#1d1511', topKind: 'tee', top: '#f2c14e', bottomKind: 'trousers', bottom: '#2b3a55', sandals: '#3a2a20', accent: '#e56b4e' },
        ambient: ['Le soir, la rue devient une scène. Il suffit d’un rythme.', 'Un suling, c’est du bambou et du souffle. Rien d’autre.'],
        talk: {
          text: 'Salut ! Le quartier ne dort jamais vraiment, alors je joue.',
          choices: [
            { label: 'Tu joues quoi ?', reply: 'Du gamelan en version de poche, du reggae, ce qu’on me demande. Mais jamais pendant une cérémonie.' },
            { label: 'Où écouter de la musique ici ?', reply: 'Là où les lampes sont chaudes : les terrasses, la nuit. Tu les entendras avant de les voir.' },
          ],
        },
      },
      {
        id: 'ayu', name: 'Ayu', role: 'Marchande du soir', x: -25, z: 18, face: -0.8, routine: { to: [-4, 5], rest: 5 },
        tone: { body: 'woman', skin: 'medium', hair: 'bun', hairColor: '#17100d', topKind: 'kebaya', top: '#1f8a8a', bottomKind: 'sarong', bottom: '#7a2f4f', sandals: '#c9a56a', accent: '#f1c27d', flower: '#fff4d6' },
        ambient: ['Le marché du soir ouvre quand le soleil fatigue.', 'Un canang, ça ne se vend pas : ça se fait, ça se donne.'],
        talk: {
          text: 'Mangue, piment, fleurs… dis-moi ce qui te fait envie.',
          choices: [
            { label: 'Les fleurs, c’est pour quoi ?', reply: 'Pour les offrandes du matin. Frangipanier, hibiscus, et du temps.' },
            { label: 'Il y a foule le soir ?', reply: 'Dès que les lampes s’allument. Reste près de moi, on ne se perd pas.' },
          ],
        },
      },
      {
        id: 'wayan', name: 'Wayan', role: 'Guide culturel', x: -150, z: -150, face: 2.2, routine: { to: [8, 6], rest: 6 },
        tone: { skin: 'medium', hair: 'short', hairColor: '#191210', topKind: 'shirt', top: '#f4efe6', bottomKind: 'sarong', bottom: '#3d2b6b', sandals: '#4a3526', accent: '#d9a441', gear: 'udeng' },
        ambient: ['Un temple se visite avec les oreilles autant qu’avec les yeux.', 'Ici, on laisse le téléphone dans la poche pendant la prière.'],
        talk: {
          text: 'Om Swastiastu. Je guide ceux qui veulent comprendre, pas seulement voir.',
          choices: [
            { label: 'Que faire à l’entrée d’un temple ?', reply: 'Un sarong, une ceinture, un sourire. Et on laisse passer les familles en prière.' },
            { label: 'Pourquoi les offrandes au sol ?', reply: 'Un merci quotidien. On les contourne, on ne les pousse pas du pied.' },
          ],
        },
      },
      {
        id: 'nyoman', name: 'Nyoman', role: 'Pêcheur de rizière', x: -290, z: -20, face: 1.4, routine: { work: true },
        tone: { skin: 'deep', hair: 'short', hairColor: '#241812', topKind: 'tee', top: '#4a7fa5', bottomKind: 'shorts', bottom: '#8a6f4a', sandals: 'bare', accent: '#d9b45c', gear: 'hat' },
        ambient: ['Des poissons dans le riz : le riz les nourrit, ils nourrissent le riz.', 'Les restaurants veulent du frais. Moi, je veux que la rizière reste en vie.'],
        talk: {
          text: 'Les rizières d’ici ont vu passer la ville. Elles tiennent bon.',
          choices: [
            { label: 'Comment élève-t-on des poissons dans un champ ?', reply: 'On creuse un petit bassin, on lâche des alevins. Le champ fait le reste.' },
            { label: 'Pourquoi les rizières reculent ?', reply: 'On vend, on construit, on regrette. Pas toujours dans cet ordre.' },
          ],
        },
      },
      {
        id: 'gede', name: 'Gede', role: 'Doyen du banjar', x: -233, z: -102, face: 0.5, routine: {},
        tone: { skin: 'deep', hair: 'short', hairColor: '#b9b2a6', topKind: 'shirt', top: '#e8e1d0', bottomKind: 'sarong', bottom: '#5a3a22', sandals: '#4a3526', accent: '#c9a227', gear: 'udeng' },
        ambient: ['J’ai vu cette route devenir sentier, puis rue, puis embouteillage.', 'Le banjar décide ensemble : c’est lent, mais c’est solide.'],
        talk: {
          text: 'Assieds-toi un instant. Le temps, ici, ne se presse pas.',
          choices: [
            { label: 'Qu’est-ce qu’un banjar ?', reply: 'La communauté du quartier : les voisins, le temple, les fêtes, et les décisions qu’on prend en commun.' },
            { label: 'Comment c’était avant ?', reply: 'Du riz, des cocotiers, et la mer qu’on entendait la nuit. On l’entend encore, si on se tait.' },
          ],
        },
      },
    ],
  },

  Kuta: {
    id: 'Kuta', start: { x: 45, z: -80, yaw: -1.2 },
    area: { minX: -40, maxX: 455, minZ: -500, maxZ: 500 }, sea: true,
    ambiance: { light: 'day', tint: [90, 200, 255, 0.05], sound: ['surf', 'birds'], people: 'surf teachers, families and vendors', errands: 'a first wave, a lost child and old photographs' },
    fauna: [{ kind: 'dog', at: [40, -100], n: 3, r: 40 }, { kind: 'chicken', at: [116, -55], n: 2, r: 8 }, { kind: 'bird', at: [0, -100], n: 6, r: 90 }, { kind: 'fish', at: [-23, -100], n: 5, r: 60 }],
    npcs: [
      {
        id: 'kadek', name: 'Kadek', role: 'Moniteur de surf', x: 15, z: -40, face: -1.8, routine: { work: true },
        tone: { skin: 'medium', hair: 'curly', hairColor: '#2a1b16', topKind: 'bare', top: '#b57a50', bottomKind: 'shorts', bottom: '#e0457b', sandals: 'bare', accent: '#ffd166', gear: 'cap', extra: 'board' },
        ambient: ['La mer ne se commande pas : on lui demande la permission.', 'Le premier « debout » est toujours une surprise, pour tout le monde.'],
        talk: {
          text: 'Salut ! Ici, la vague est douce : parfaite pour commencer.',
          choices: [
            { label: 'C’est difficile, le surf ?', reply: 'Moins que de rester humble. Les deux demandent de tomber souvent.' },
            { label: 'Quand y a-t-il le moins de monde ?', reply: 'À l’aube. La plage appartient alors aux pêcheurs et aux chiens.' },
          ],
        },
      },
      {
        id: 'putu', name: 'Putu', role: 'Marchande ambulante', x: 116, z: -60, face: 2.4, routine: { to: [-5, 4], rest: 6 },
        tone: { body: 'woman', skin: 'medium', hair: 'bun', hairColor: '#17100d', topKind: 'shirt', top: '#f08a5d', bottomKind: 'sarong', bottom: '#2a9d8f', sandals: '#c9a56a', accent: '#ffd166', flower: '#fff4d6' },
        ambient: ['Sarongs, eau fraîche, sourires : tout est au même prix.', 'Les enfants courent, les parents me cherchent. Ça m’arrive tous les jours.'],
        talk: {
          text: 'Une boisson fraîche ? La plage donne soif, même quand elle est belle.',
          choices: [
            { label: 'Tu es là depuis longtemps ?', reply: 'Depuis avant les grands hôtels. Ma grand-mère vendait déjà ici, avec un panier.' },
            { label: 'Que conseilles-tu aux familles ?', reply: 'De garder un œil sur les petits, et un autre sur les drapeaux de plage.' },
          ],
        },
      },
      {
        id: 'wayan', name: 'Wayan', role: 'Pêcheur', x: 30, z: -130, face: -2.2, routine: { work: true },
        tone: { skin: 'deep', hair: 'short', hairColor: '#241812', topKind: 'tee', top: '#b8c4c9', bottomKind: 'shorts', bottom: '#3d5a6c', sandals: 'bare', accent: '#d9b45c', gear: 'hat' },
        ambient: ['On répare les filets avant que la mer les réclame.', 'Le poisson ne connaît pas les frontières entre les plages.'],
        talk: {
          text: 'Om Swastiastu. Ici, on pêche à l’aube, quand les visiteurs dorment encore.',
          choices: [
            { label: 'Que pêchez-vous ?', reply: 'Du thon, de la bonite, parfois un poisson-lune qui nous regarde de travers.' },
            { label: 'La plage change-t-elle ?', reply: 'Chaque saison. Elle recule, avance, et nous apprend la patience.' },
          ],
        },
      },
      {
        id: 'ngurah', name: 'Ngurah', role: 'Ancien sauveteur', x: 23, z: -243, face: -1.3, routine: { to: [6, -4], rest: 8 },
        tone: { skin: 'deep', hair: 'short', hairColor: '#c9c5bd', topKind: 'shirt', top: '#d93a3a', bottomKind: 'shorts', bottom: '#2b3a55', sandals: '#3a2a20', accent: '#d93a3a', gear: 'cap' },
        ambient: ['J’ai sorti des centaines de nageurs de l’eau. La mer est un bon professeur.', 'Un drapeau rouge, c’est une politesse : écoute-le.'],
        talk: {
          text: 'Assieds-toi : les vagues, comme les histoires, reviennent toujours.',
          choices: [
            { label: 'Pourquoi les drapeaux ?', reply: 'Rouge : on ne se baigne pas. Jaune : on reste attentif. Le vert est rare, mais il existe.' },
            { label: 'Quel est ton plus beau souvenir ?', reply: 'Une fillette retrouvée avant que sa mère sache qu’elle était perdue.' },
          ],
        },
      },
      {
        id: 'made', name: 'Made', role: 'Guide de quartier', x: 156, z: 40, face: 1.0, routine: { to: [8, 6], rest: 6 },
        tone: { skin: 'light', hair: 'short', hairColor: '#1d1511', topKind: 'shirt', top: '#3b8ea5', bottomKind: 'trousers', bottom: '#444b52', sandals: '#3a2a20', accent: '#f2c14e' },
        ambient: ['Kuta a été un village de pêcheurs avant d’être ce que tu vois.', 'Chaque rue ici porte le nom d’une histoire.'],
        talk: {
          text: 'Om Swastiastu. Je montre le quartier à ceux qui veulent le comprendre.',
          choices: [
            { label: 'Qu’y avait-il avant les hôtels ?', reply: 'Des cocotiers, des filets, et un petit temple devant la mer. Le temple est toujours là.' },
            { label: 'Quelle est la meilleure heure pour marcher ?', reply: 'L’aube pour le calme, la fin d’après-midi pour la lumière. Midi, pour dormir.' },
          ],
        },
      },
    ],
  },

  Uluwatu: {
    id: 'Uluwatu', start: { x: 70, z: -70, yaw: -1.4 },
    area: { minX: -110, maxX: 520, minZ: -720, maxZ: 140 }, sea: true,
    ambiance: { light: 'day', tint: [255, 225, 170, 0.05], sound: ['wind', 'birds', 'bells'], people: 'a guide, an elder, surfers and farmers', errands: 'an injured surfer, a ceremony and an evening dance' },
    fauna: [{ kind: 'monkey', at: [-27, -63], n: 4, r: 16 }, { kind: 'dog', at: [110, -80], n: 2, r: 30 }, { kind: 'chicken', at: [250, -145], n: 3, r: 10 }, { kind: 'bird', at: [40, -100], n: 5, r: 100 }, { kind: 'fish', at: [-60, -60], n: 5, r: 40 }],
    npcs: [
      {
        id: 'arya', name: 'Arya', role: 'Jeune surfeur', x: 110, z: -90, face: -1.6, routine: { to: [-6, 4], rest: 5 },
        tone: { skin: 'medium', hair: 'long', hairColor: '#241812', topKind: 'tee', top: '#2f6f8f', bottomKind: 'shorts', bottom: '#f2c14e', sandals: 'bare', accent: '#e07a5f', gear: 'bandana', extra: 'board' },
        ambient: ['Les vagues d’ici ne pardonnent pas : on apprend vite, ou on regarde.', 'Le matin, la falaise sent la pierre chaude et l’embrun.'],
        talk: {
          text: 'Salut ! Si tu cherches du calme, descends plutôt vers le chemin du temple.',
          choices: [
            { label: 'Surfer ici, c’est dangereux ?', reply: 'Seulement pour ceux qui oublient l’humilité. Les rochers, eux, n’oublient rien.' },
            { label: 'Où regarder les vagues ?', reply: 'Depuis la falaise, à l’ombre. Le spectacle est gratuit, et on n’y mouille personne.' },
          ],
        },
      },
      {
        id: 'luh', name: 'Luh', role: 'Marchande de fruits', x: 130, z: -40, face: -2.3, routine: { to: [5, 5], rest: 7 },
        tone: { body: 'woman', skin: 'medium', hair: 'bun', hairColor: '#17100d', topKind: 'kebaya', top: '#c64b3a', bottomKind: 'sarong', bottom: '#4a2f6b', sandals: '#c9a56a', accent: '#f2c14e', flower: '#fff4d6' },
        ambient: ['Un coco frais, et la chaleur devient un souvenir.', 'On vend aux marcheurs ce que la terre veut bien donner.'],
        talk: {
          text: 'Om Swastiastu ! Un fruit ? Ils sont gorgés de soleil, comme tout ici.',
          choices: [
            { label: 'Les singes dérangent-ils ?', reply: 'Ils sont chez eux. On range les lunettes et on garde un sourire poli.' },
            { label: 'Que me conseilles-tu ?', reply: 'Un chapeau, de l’eau, et du temps. Ici personne ne court.' },
          ],
        },
      },
      {
        id: 'nyoman', name: 'Nyoman', role: 'Guide du temple', x: -20, z: -80, face: 1.2, routine: { to: [4, -4], rest: 7 },
        tone: { skin: 'deep', hair: 'short', hairColor: '#241812', topKind: 'shirt', top: '#f1eee4', bottomKind: 'sarong', bottom: '#8c2f39', sandals: '#3a2a20', accent: '#d9a441', gear: 'udeng' },
        ambient: ['Ici, on ôte son orgueil à l’entrée, comme ses chaussures à la porte.', 'Le temple n’est pas un décor : c’est une maison, et on y est invité.'],
        talk: {
          text: 'Om Swastiastu. Je veille sur le chemin du temple et sur ceux qui le suivent.',
          choices: [
            { label: 'Comment se comporter ?', reply: 'Un sarong à la taille, une voix basse, et la permission de rester en retrait.' },
            { label: 'Pourquoi tant de singes ?', reply: 'Ils sont les gardiens depuis toujours. On ne les nourrit pas : ils choisissent leurs invités.' },
          ],
        },
      },
      {
        id: 'dewa', name: 'Dewa', role: 'Ancienne du village', x: 60, z: -140, face: -1.5, routine: { work: true },
        tone: { body: 'woman', skin: 'light', hair: 'bun', hairColor: '#cfcac0', topKind: 'kebaya', top: '#eadfce', bottomKind: 'sarong', bottom: '#6b3f5a', sandals: '#3a2a20', accent: '#f2c14e', flower: '#e8514a' },
        ambient: ['J’ai vu danser le kecak avant qu’il y ait des estrades.', 'La falaise nous protège ; nous la protégeons en retour.'],
        talk: {
          text: 'Viens, petit. Le soir, le village se rassemble : veux-tu aider ?',
          choices: [
            { label: 'Que raconte la danse ?', reply: 'Une vieille histoire : un prince, une princesse, une armée de singes alliés. On la dit avec la voix.' },
            { label: 'Peut-on regarder sans déranger ?', reply: 'Oui : assis, silencieux, en laissant les premiers rangs aux anciens.' },
          ],
        },
      },
      {
        id: 'gusti', name: 'Gusti', role: 'Paysan', x: 250, z: -150, face: 0.9, routine: { work: true },
        tone: { skin: 'deep', hair: 'short', hairColor: '#241812', topKind: 'shirt', top: '#9a8a62', bottomKind: 'trousers', bottom: '#4a4034', sandals: 'bare', accent: '#d9b45c', gear: 'hat' },
        ambient: ['La terre est sèche : on plante ce qui aime le soleil.', 'Les nuages passent sans promettre. On s’y fait.'],
        talk: {
          text: 'Om Swastiastu. Avec peu d’eau, on apprend à tout économiser.',
          choices: [
            { label: 'Que cultivez-vous ?', reply: 'Du manioc, du maïs, quelques chèvres. Ce que la pierre veut bien nourrir.' },
            { label: 'La falaise change-t-elle ?', reply: 'Un peu chaque année. Alors on laisse de la place aux arbres et on ne bâtit pas au bord.' },
          ],
        },
      },
    ],
  },

  Sanur: {
    id: 'Sanur', start: { x: 30, z: -1290, yaw: 2.2 },
    area: { minX: -300, maxX: 360, minZ: -1520, maxZ: -1050 }, sea: true,
    ambiance: { light: 'day', tint: [255, 195, 185, 0.06], sound: ['surf', 'birds', 'music'], people: 'fishermen, boat guides, families and children', errands: 'a speedboat parcel, a sunrise and a reef to clean' },
    fauna: [{ kind: 'dog', at: [30, -1290], n: 2, r: 30 }, { kind: 'chicken', at: [-60, -1205], n: 3, r: 10 }, { kind: 'bird', at: [100, -1350], n: 6, r: 110 }, { kind: 'fish', at: [164, -1326], n: 6, r: 50 }],
    npcs: [
      {
        id: 'bagus', name: 'Bagus', role: 'Guide des bateaux rapides', x: 95, z: -1300, face: 2.4, routine: { to: [-4, 3], rest: 6 },
        tone: { skin: 'medium', hair: 'short', hairColor: '#1d1511', topKind: 'shirt', top: '#1f6f8b', bottomKind: 'trousers', bottom: '#d9d3c4', sandals: '#3a2a20', accent: '#ffd166', gear: 'cap' },
        ambient: ['Les bateaux partent quand la mer le permet, pas quand l’horloge le demande.', 'Nusa Penida est à une demi-heure d’ici, si le ciel reste calme.'],
        talk: {
          text: 'Om Swastiastu ! Le ponton est tout près : les bateaux partent d’ici pour l’île d’en face.',
          choices: [
            { label: 'La mer est-elle toujours calme ?', reply: 'Le matin, oui. L’après-midi, elle se réveille, et nous aussi.' },
            { label: 'Que fait-on des bateaux la nuit ?', reply: 'On les tire sur le sable, côte à côte, comme des enfants qui dorment.' },
          ],
        },
      },
      {
        id: 'agung', name: 'Agung', role: 'Pêcheur', x: 210, z: -1400, face: 2.0, routine: { work: true },
        tone: { skin: 'deep', hair: 'short', hairColor: '#241812', topKind: 'tee', top: '#c5cfd2', bottomKind: 'shorts', bottom: '#2f5b6e', sandals: 'bare', accent: '#d9b45c', gear: 'hat' },
        ambient: ['À l’aube, la mer est une page blanche. On y écrit avec des filets.', 'Mon père pêchait ici. Il disait : on emprunte la mer, on ne la possède pas.'],
        talk: {
          text: 'Om Swastiastu. Le jour se lève tôt pour ceux qui vivent de la mer.',
          choices: [
            { label: 'Que pêchez-vous ?', reply: 'Des sardines, des thons, parfois un barracuda qui nous rend modestes.' },
            { label: 'Les bateaux ont-ils un nom ?', reply: 'Oui : jukung, avec un balancier de bambou et des yeux peints pour voir les vagues.' },
          ],
        },
      },
      {
        id: 'sari', name: 'Sari', role: 'Marchande de petit-déjeuner', x: -5, z: -1260, face: 2.1, routine: { to: [5, -4], rest: 8 },
        tone: { body: 'woman', skin: 'medium', hair: 'bun', hairColor: '#17100d', topKind: 'kebaya', top: '#e08a6b', bottomKind: 'sarong', bottom: '#2a6f7a', sandals: '#c9a56a', accent: '#ffd166', flower: '#fff4d6' },
        ambient: ['Un thé chaud, un riz gluant : la journée commence mieux comme ça.', 'Les familles viennent tôt. Ici, on se baigne avant de parler.'],
        talk: {
          text: 'Om Swastiastu ! Le petit-déjeuner est servi, même aux lève-tard.',
          choices: [
            { label: 'Que recommandes-tu ?', reply: 'Du riz gluant au coco, et un thé sucré. Le reste est un luxe.' },
            { label: 'La plage est-elle toujours aussi calme ?', reply: 'À cette heure, oui. À midi, elle devient un grand salon.' },
          ],
        },
      },
      {
        id: 'dayu', name: 'Dayu', role: 'Jeune bénévole du récif', x: -60, z: -1210, face: 2.3, routine: { to: [-4, 5], rest: 5 },
        tone: { body: 'woman', skin: 'light', hair: 'long', hairColor: '#241812', topKind: 'tee', top: '#4aa57a', bottomKind: 'shorts', bottom: '#f2f0e4', sandals: 'bare', accent: '#e07a5f', gear: 'bandana' },
        ambient: ['Le récif est un jardin sous l’eau : on y marche pieds nus, avec respect.', 'Chaque sac de plastique ramassé, c’est un coin de corail qui respire.'],
        talk: {
          text: 'Salut ! On nettoie le récif ce matin avec les enfants du quartier.',
          choices: [
            { label: 'Pourquoi un récif ici ?', reply: 'Il protège la plage. Quand il va bien, la mer est plus douce pour tout le monde.' },
            { label: 'Les enfants aident vraiment ?', reply: 'Ils trouvent des choses que les adultes ne voient plus. Et ils racontent ensuite.' },
          ],
        },
      },
      {
        id: 'darma', name: 'Darma', role: 'Ancien du village', x: -150, z: -1170, face: 2.2, routine: { to: [4, 3], rest: 9 },
        tone: { skin: 'deep', hair: 'short', hairColor: '#cfcac0', topKind: 'shirt', top: '#f1eee4', bottomKind: 'sarong', bottom: '#2f4f6e', sandals: '#3a2a20', accent: '#d9a441', gear: 'udeng' },
        ambient: ['La mer reprend ce qu’on lui jette. Mieux vaut ne rien lui jeter.', 'On venait ici bénir les bateaux avant chaque saison.'],
        talk: {
          text: 'Om Swastiastu. Assieds-toi : l’histoire de la plage se raconte lentement.',
          choices: [
            { label: 'Comment était Sanur avant ?', reply: 'Quelques maisons, des cocotiers, et un récif où jouaient les enfants. Il joue encore.' },
            { label: 'Que souhaites-tu à la plage ?', reply: 'Qu’elle reste un lieu pour tous : ceux qui y habitent, et ceux qui y rêvent.' },
          ],
        },
      },
    ],
  },

};

export const TOWN_IDS = Object.keys(TOWNS);
