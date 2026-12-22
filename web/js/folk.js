// Island Story: everyone else. The named neighbours have their own words (story-data.js); anyone else met on the way
// (those at work in the town, the passers-by, the procession) can be greeted too, asked the way or talked with.
// Balinese names follow the birth order (Wayan, Made, Nyoman, Ketut…); visitors have names from anywhere.
import { KINDS, FLOATS } from './traffic.js';
import { LABELS } from './activities.js';

const LOCALS = ['Wayan', 'Made', 'Nyoman', 'Ketut', 'Putu', 'Kadek', 'Komang', 'Gede', 'Luh', 'Nengah'];
const VISITORS = ['Sam', 'Mia', 'Tom', 'Hana', 'Luca', 'Noor', 'Ana', 'Jonas', 'Yuki', 'Priya'];
export const LOCAL_TALK = [
  'Sudah makan ? — Tu as mangé ? C’est comme ça qu’on se dit bonjour ici.',
  'Le kulkul a sonné ce matin : réunion du banjar ce soir.',
  'Les canang du matin, c’est ma mère qui les tresse : feuilles de coco, fleurs, quelques grains de riz.',
  'Pelan-pelan saja. Doucement. Ici, rien ne presse.',
  'Après la pluie, les grenouilles chantent toute la nuit dans la rizière.',
  'Si tu vas au pura, prends un sarong. On t’en prête un à l’entrée.',
  'Le subak partage l’eau entre les rizières depuis des siècles. Chacun son tour.',
  'Les offrandes posées par terre, on les contourne. On ne marche pas dessus.',
];
export const VISITOR_TALK = [
  'Je devais rester trois semaines. Ça fait trois mois.',
  'Les vagues étaient belles ce matin, à marée descendante.',
  'On m’a appris à dire « suksma ». Ça veut dire merci en balinais.',
  'Le scooter ? J’ai mis une semaine avant d’oser.',
  'Le meilleur nasi campur, c’est au warung sans enseigne, deux rues plus loin.',
];
const SIDES = ['tout droit devant toi', 'devant, sur ta droite', 'sur ta droite', 'derrière toi, à droite', 'derrière toi', 'derrière toi, à gauche', 'sur ta gauche', 'devant, sur ta gauche'];

const pick = (list, seed) => list[Math.abs(Math.floor(seed)) % list.length];

/// Which way `to` lies for someone at `from` facing `heading` (radians, 0 = north), in words.
export function towards(from, heading, to) {
  const bearing = Math.atan2(to.x - from.x, -(to.z - from.z)), turn = ((bearing - heading) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  return SIDES[Math.round(turn / (Math.PI / 4)) % 8];
}

/// A distance as one says it: “à deux pas”, “à 140 m”, “à 1,2 km”.
export function far(d) {
  if (d < 25) return 'à deux pas';
  if (d < 1000) return `à ${Math.round(d / 10) * 10} m`;
  return `à ${(d / 1000).toFixed(1).replace('.', ',')} km`;
}

export class Folk {
  constructor(story) {
    this.story = story;
    this.greeted = new Set();                              // who was greeted this visit: kindness counts once a person
  }

  /// Everyone within `reach` who is not a named neighbour, nearest first: {key, kind, x, z, seed}.
  around(x, z, reach) {
    const st = this.story, out = [], near = (px, pz) => Math.hypot(px - x, pz - z) < reach;
    (st.stage?.extras || []).forEach((p, i) => { if (near(p.x, p.z)) out.push({ key: 'e' + i, kind: 'extra', x: p.x, z: p.z, seed: i * 7 + 3, local: true }); });
    const walkers = (st.stage?.walkers || []).filter(w => w.at && near(w.at.x, w.at.z));
    if (walkers.length) out.push({ key: 'procession', kind: 'procession', x: walkers[0].at.x, z: walkers[0].at.z, seed: 0 });
    const source = st.stage?.layer?.renderer?.trafficSource;
    if (source?.lists) for (const name of ['person', 'walker']) for (const list of Object.values(source.lists[KINDS.indexOf(name)] || {})) {
      for (let i = 0; i < list.count; i++) {
        const o = i * FLOATS, px = list.data[o], pz = list.data[o + 2];
        if (!near(px, pz)) continue;
        const seed = Math.floor((list.data[o + 3] * 977 % 1) * 1000);
        out.push({ key: 'p' + seed, kind: 'passer', x: px, z: pz, seed, local: seed % 10 < 7 });
      }
    }
    return out.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  }

  nearest(x, z, reach) { return this.around(x, z, reach)[0] || null; }

  /// The person as the dialogue box needs them (a snapshot: a passer-by waits while spoken to).
  as(p) {
    if (p.kind === 'procession') return { name: 'La procession', role: 'En route vers le pura', x: p.x, z: p.z, folk: p };
    return { name: p.local ? pick(LOCALS, p.seed) : pick(VISITORS, p.seed), role: p.local ? 'Du village' : 'De passage', x: p.x, z: p.z, folk: p };
  }

  /// What the button says before speaking.
  label(p) { return p.kind === 'procession' ? 'Saluer la procession' : 'Parler à ' + this.as(p).name; }

  /// The first words, and what one may answer.
  talk(p) {
    const st = this.story;
    if (p.kind === 'procession') {
      return { text: 'Des femmes portent les gebogan sur la tête, les ombrelles suivent. La procession avance vers le temple, sans hâte.', clear: true, choices: [
        { label: 'S’écarter et joindre les mains', go: () => this.kind(p, 'parahyangan', 'Un hochement de tête, un sourire. Ils passent, et la musique s’éloigne.') },
        { label: 'Regarder passer en silence', go: () => ({ text: 'Le parfum des fleurs et de l’encens reste un moment dans la rue.', choices: [] }) },
      ] };
    }
    const who = this.as(p), hello = p.local ? 'Om Swastiastu !' : 'Hello !';
    return { text: `${hello} ${p.local ? 'Mau ke mana ? Tu vas où comme ça ?' : 'Tu connais le coin ?'}`, choices: this.choices(p, who) };
  }

  choices(p, who) {
    const list = [
      { label: 'Om Swastiastu', go: () => this.kind(p, 'pawongan', p.local ? 'Om Swastiastu. Rahajeng rauh, bienvenue.' : 'Om… Swastiastu ? Merci, je l’apprends aussi !') },
      this.way(),
      { label: 'Discuter un peu', go: () => ({ text: pick(p.local ? LOCAL_TALK : VISITOR_TALK, p.seed + this.story.now / 7000), choices: this.choices(p, who).slice(1) }) },
      { label: p.local ? 'Suksma, sampai jumpa' : 'Merci, à plus !', go: () => ({ text: p.local ? 'Sampai jumpa ! À bientôt.' : 'Bonne route !', choices: [] }) },
    ];
    return list;
  }

  /// Kindness: the first time with this person it moves a gauge a little.
  kind(p, gauge, text) {
    const st = this.story, gains = this.greeted.has(p.key) ? [] : st.gain({ [gauge]: 1 });
    this.greeted.add(p.key);
    if (gains.length) { st.toast(gains.join(' · '), 2400); st.ui(); st.save(); }
    return { text, choices: p.kind === 'procession' ? [] : this.choices(p).filter(c => c.label !== 'Om Swastiastu') };
  }

  /// “Where is…?”: the place the mission asks for, or else the nearest thing to do, with a green pin on it.
  way() {
    return { label: 'Demander le chemin', go: () => {
      const st = this.story, me = { x: st.s.x, z: st.s.z }, target = st.target?.(), q = st.quest?.();
      let to = target && { x: target.x, z: target.z, title: q ? q.title : 'là-bas' };
      if (!to) {
        const spots = Object.entries(st.play?.spots || {}).filter(([id]) => LABELS[id]).map(([id, s]) => ({ x: s.x, z: s.z, title: LABELS[id] }));
        to = spots.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
      }
      if (!to) return { text: 'Ici ? Tout est à deux pas. Promène-toi.', choices: [] };
      const d = Math.hypot(to.x - me.x, to.z - me.z);
      if (st.atlas && d > 8) { st.atlas.pin = { x: to.x, z: to.z, title: to.title }; st.w.redraw(); }
      return { text: `${to.title} ? C’est ${far(d)}, ${towards(me, st.heading, to)}.${d > 8 ? ' Regarde, je te le marque.' : ''}`, choices: [] };
    } };
  }
}
