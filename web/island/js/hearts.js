// Island Story: courting someone. What they feel is theirs: some are with somebody, some are not interested and never will
// be, some would like to be known first, and some say yes. It is always the same for the same person; trust (bonds.js) and
// warmth only decide when. A no is a no: insisting costs trust and ends the talk. Between adults, in words only, and never
// with anybody young (everyone met so far is grown up), the elders, at prayer, or with those met under their real first name. Words only: what follows is a dance or a drink.
import { own } from './counterpart.js';

const pickOf = (c, key, list) => { const m = c.memory, k = 'heart_' + key, n = m[k] = ((m[k] ?? Math.floor(c.dice() * list.length)) + 1) % list.length; return list[n]; };

/// What somebody feels: 'apart' (not to be courted), 'taken', 'never', 'later' or 'yes'.
export function feels({ id, soul, regard = 0, old = false, prays = false }) {
  if (soul?.real || soul?.young || old || prays) return 'apart';
  const n = own(id, 11);
  if (n < 0.3) return 'taken';
  if (n < 0.48) return 'never';
  return regard >= 18 - 14 * (soul?.temper?.warm ?? 0.5) ? 'yes' : 'later';
}

const SAYS = {
  apart: ['C’est gentil, mais non. On parle d’autre chose ?', 'Ha ! Garde ça pour quelqu’un d’autre. Un café, plutôt ?', 'Non, merci. Et ce n’est pas une question d’insister.'],
  taken: ['C’est gentil, mais il y a déjà quelqu’un dans ma vie.', 'Tu tombes mal : je suis en couple. Mais merci, ça fait plaisir.', 'Mon cœur est pris. Le reste de ma journée, non : on peut discuter.'],
  never: ['Ça me touche, mais non. Sans rancune ?', 'Non, je ne crois pas. Mais tu as du courage.', 'Je préfère qu’on reste amis, d’accord ?'],
  later: ['On se connaît à peine ! Commence par me dire comment tu t’appelles.', 'Doucement… Ici, on prend d’abord un café, puis on verra.', 'Peut-être. Reviens me parler demain, et après-demain.'],
  yes: ['Ah… Tu me fais rougir. Continue.', 'J’attendais que tu le dises, figure-toi.', 'Toi, tu sais parler aux gens. Tu fais quoi, là, tout de suite ?', 'Tu me plais bien aussi.'],
  again: ['Je t’ai dit non. On s’arrête là.', 'Non, c’est non. Bonne journée.'],
  soft: ['J’ai dit doucement ! Parle-moi d’autre chose.', 'Pas si vite. Raconte-moi plutôt ta journée.'],
  drink: ['Un jus de coco, alors. C’est toi qui portes les verres.', 'Un kopi, volontiers. Je te raconte tout.'],
};
/// Their answer (parley.js, SAY). `court`: what one may then propose (together.js).
export function court(c) {
  const m = c.memory.heart ||= { no: 0, soft: 0, yes: 0 }, how = feels({ id: c.id, soul: c.soul, regard: c.regard, old: c.old, prays: c.prays });
  if (m.no) { m.no++; return { text: pickOf(c, 'again', SAYS.again), deeds: ['insist'], end: true }; }
  if (how === 'yes') { m.yes++; return { text: pickOf(c, 'yes', SAYS.yes), deeds: ['charm'], laugh: m.yes > 1, court: ['dance', 'drink', 'talk'] }; }
  if (how === 'later') { m.soft++; return m.soft > 2 ? (m.no = 1, { text: pickOf(c, 'again', SAYS.again), deeds: ['insist'], end: true }) : { text: pickOf(c, m.soft > 1 ? 'soft' : 'later', m.soft > 1 ? SAYS.soft : SAYS.later), deeds: ['flirt'] }; }
  m.no = 1;
  return { text: pickOf(c, how, SAYS[how]), deeds: ['flirt'] };
}

/// « On va boire quelque chose ? », once they like one.
export function drink(c) { return { text: pickOf(c, 'drink', SAYS.drink), deeds: ['charm'], pin: c.spot('warung')?.pin || null }; }
