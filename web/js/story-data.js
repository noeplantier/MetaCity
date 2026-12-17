// Island Story: the people, the three errands and the three gauges. Positions are metres in Canggu's
// own frame (x east, z south, like the district files). All the words are original.

export const SAVE_KEY = 'mc-story-v1';

// Tri Hita Karana: three ways of keeping a village in balance.
export const GAUGES = [
  { id: 'parahyangan', name: 'Parahyangan', hint: 'le respect du sacré' },
  { id: 'pawongan', name: 'Pawongan', hint: 'la relation à la communauté' },
  { id: 'palemahan', name: 'Palemahan', hint: 'l’équilibre avec la nature' },
];

export const START = { x: -522, z: 40, yaw: -0.82 };

// Where one may walk: a box around the west of Canggu, and the sea. The sea lies west of this line,
// given as [z, x] and measured on the viewer's own top-down renders (about 20 m accurate).
export const AREA = { minX: -1280, maxX: 450, minZ: -560, maxZ: 1150 };
export const SHORE = [[-700, -1900], [290, -1610], [410, -1450], [470, -1350], [530, -1300], [590, -1230], [650, -1110],
                      [710, -1090], [770, -1030], [830, -930], [890, -890], [950, -830], [1010, -750], [1070, -630], [1150, -600]];

// tone: what a person looks like and wears (see characters.js). skin: light | medium | deep. hair: short | long | bun | curly.
// topKind: tee | shirt | kebaya | bare. bottomKind: shorts | trousers | sarong. gear picks the headgear (hat, udeng, cap,
// helmet, bandana), extra the thing carried or stood next to, sandals a colour or 'bare'.
export const PLAYER_TONE = { skin: 'light', hair: 'short', hairColor: '#2a1b16', topKind: 'tee', top: '#ff7f61', bottomKind: 'shorts', bottom: '#14808a', sandals: '#3a2a20', accent: '#f7e3b5', gear: 'cap' };

export const NPCS = [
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
    tone: { skin: 'medium', hair: 'bun', hairColor: '#17100d', topKind: 'kebaya', top: '#e0679a', bottomKind: 'sarong', bottom: '#2d5c8a', sandals: '#c9a56a', accent: '#ff9bb8', flower: '#fff4d6' },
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
    id: 'ketut', name: 'Ketut', role: 'Guide de temple', x: -550, z: 12, face: 2.2, routine: { to: [7, 6], rest: 6 },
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
];

// A quest is told in steps: talk (press E), reach (walk up to the spot), return (walk back to the giver).
// The first step is always the giver's request, answered in a two-button dialogue.
export const QUESTS = [
  {
    id: 'subak', title: 'L’eau du subak', giver: 'wayan',
    hint: 'Descends vers le sud-est, jusqu’à la rivière, près du marché : le canal y rejoint l’eau.',
    steps: [
      { kind: 'talk', npc: 'wayan', text: 'Parle à Wayan, au bord des rizières.',
        offer: { ask: 'L’eau n’arrive plus à mon dernier champ. Je crois qu’une feuille ou une pierre bouche le canal, en aval. Peux-tu aller voir ?',
                 yes: { label: 'Je m’en occupe.', reply: 'Merci. Descends vers le sud-est : le canal rejoint la rivière, près du marché.' },
                 no: { label: 'Pas maintenant.', reply: 'Quand tu veux. L’eau, elle, ne se presse pas.' } } },
      { kind: 'reach', text: 'Trouve le canal du subak.', at: { x: -292, z: 92, r: 9 }, prop: 'sluice',
        found: 'Une feuille de bananier coince la vanne. Tu la dégages : l’eau repart.' },
      { kind: 'return', npc: 'wayan', text: 'Retourne voir Wayan.' },
    ],
    thanks: 'Je l’entends d’ici : l’eau chante de nouveau. Les champs te remercient.',
    after: 'L’eau passe, le riz pousse. Merci encore.',
    reward: 'Un bracelet tridatu',
    harmony: { parahyangan: 4, pawongan: 4, palemahan: 14 },
  },
  {
    id: 'warung', title: 'Le warung', giver: 'ayu',
    hint: 'Putu traîne sur la route, à l’est, avec son scooter. Il porte un casque.',
    steps: [
      { kind: 'talk', npc: 'ayu', text: 'Parle à Ayu, au warung.',
        offer: { ask: 'Deux nasi campur sont prêts pour Putu, qui livre dans le quartier. Mon scooter est en panne et le riz refroidit. Tu peux les lui remettre ?',
                 yes: { label: 'Je les porte.', reply: 'Merci ! Putu n’est jamais loin de la route, vers l’est. Reviens me dire que c’était chaud.' },
                 no: { label: 'Plus tard.', reply: 'D’accord. Le riz attendra, mais pas longtemps.' } } },
      { kind: 'talk', npc: 'putu', text: 'Remets la commande à Putu.',
        offer: { ask: 'Tu as quelque chose pour moi ? Ça sent le sambal d’Ayu d’ici !',
                 yes: { label: 'Voici la commande.', reply: 'Parfait, je file. Dis à Ayu que c’est arrivé chaud.' },
                 no: { label: 'Je reviens.', reply: 'Je ne bouge pas. Enfin… pas trop.' } } },
      { kind: 'return', npc: 'ayu', text: 'Retourne voir Ayu.' },
    ],
    thanks: 'Chaud, le riz ? Parfait. Prends un nasi campur, c’est la maison qui offre.',
    after: 'Le quartier mange mieux grâce à toi.',
    reward: 'Un nasi campur offert',
    harmony: { parahyangan: 0, pawongan: 14, palemahan: -3 },
  },
  {
    id: 'planche', title: 'La planche', giver: 'made',
    hint: 'La marée l’a poussée vers Echo Beach, à l’ouest. Longe le sable, la planche est plantée dedans.',
    steps: [
      { kind: 'talk', npc: 'made', text: 'Parle à Made, l’atelier de shape.',
        offer: { ask: 'La marée a emporté ma planche d’essai ce matin. Elle doit s’être échouée sur la plage. Tu veux bien la chercher ?',
                 yes: { label: 'Je pars la chercher.', reply: 'Merci. Elle a dérivé vers Echo Beach, à l’ouest. Avant la mer, salue-la : un petit geste suffit.' },
                 no: { label: 'Plus tard.', reply: 'Pas de souci. La mer garde bien les choses, un moment.' } } },
      { kind: 'reach', text: 'Trouve la planche sur la plage.', at: { x: -1066, z: 706, r: 9 }, prop: 'board',
        found: 'La planche est là, plantée dans le sable. Tu la rapportes, sans ramasser autre chose que ses algues.' },
      { kind: 'return', npc: 'made', text: 'Rapporte la planche à Made.' },
    ],
    thanks: 'Elle est entière ! Les vagues te doivent un matin tranquille.',
    after: 'Passe à l’aube : je te prête une planche.',
    reward: 'Une leçon de surf à l’aube',
    harmony: { parahyangan: 14, pawongan: 4, palemahan: 3 },
  },
];
