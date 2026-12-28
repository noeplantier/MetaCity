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
  apart: ['That’s kind, but no. Shall we talk about something else?', 'Ha! Keep that one for somebody else. Coffee instead?', 'No, thank you. And it’s not a matter of insisting.'],
  taken: ['That’s kind, but there’s already someone in my life.', 'Bad timing: I’m with someone. But thank you, that’s nice to hear.', 'My heart is taken. The rest of my day isn’t: we can talk.'],
  never: ['I’m touched, but no. No hard feelings?', 'No, I don’t think so. But that took courage.', 'I’d rather we stayed friends, all right?'],
  later: ['We hardly know each other! Start by telling me your name.', 'Slowly… Here we have a coffee first, then we’ll see.', 'Maybe. Come and talk to me tomorrow, and the day after.'],
  yes: ['Oh… You’re making me blush. Go on.', 'I was waiting for you to say it, you know.', 'You do know how to talk to people. What are you doing, right now?', 'I like you too.'],
  again: ['I told you no. Let’s stop there.', 'No means no. Have a good day.'],
  soft: ['I said slowly! Talk to me about something else.', 'Not so fast. Tell me about your day instead.'],
  drink: ['A coconut juice, then. You’re carrying the glasses.', 'A kopi, gladly. I’ll tell you everything.'],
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
