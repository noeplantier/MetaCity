// Island Story: the people on the phone. Family and friends of the one played are on it from the start (phone-words.js);
// whoever gives their number in town joins them. One writes to them, rings them, sends them a picture, borrows from them, pays
// back or does not, and they do the same. Nothing here draws anything: `changed` and `arrived` tell the phone (handset.js),
// and everything is worked out on the visitor's own device.

import { CHIPS, KIN, NUMBER, TOWNSFOLK, TOWN_NEEDS, VOICES } from './phone-words.js';
import { LOCAL, plain } from './parley.js';
import { HEROES } from './cast.js';
import { rp } from './economy.js';
import { renamed } from './vitals.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), finite = (v, or = 0) => (Number.isFinite(v) ? v : or), object = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
/// How much of a conversation, and how many calls, are kept; the steps money is lent by; the most one may ask for at once.
export const THREAD = 26, CALLS = 24, STEP = 10000, TOP = 5000000, FOLK = 60;
/// Seconds of play: before a loan is mentioned, between two reminders, and how many there are; between two people writing first.
export const LATE = 900, NAG = 420, NAGS = 3, LULL = [230, 430], FIRST = 150;
const KEY = /^[a-z]{1,16}\.[a-z0-9]{1,16}$/, DEAD = /^rf\./, KINDS = ['', 'in', 'out', 'ask', 'sent', 'past', 'pic', 'pin', 'call'];
/// Everybody anybody has on their phone, by key.
const KINFOLK = Object.fromEntries(Object.values(KIN).flat().map(k => [k.id, k])), words = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const hash = (s, salt = 7) => { let h = salt; for (const c of String(s)) h = (h * 33 + c.charCodeAt(0)) % 1000003; return h; };

/// One line of a conversation read back: [whose (1: one's own), the words, when, what it is, a sum or a place].
const entry = e => {
  if (!Array.isArray(e) || !KINDS.includes(e[3] || '')) return null;
  const kind = e[3] || '', out = [e[0] ? 1 : 0, words(e[1], 320), finite(e[2])];
  if (!kind) return out[1] ? out : null;
  const more = kind === 'pin' ? (Array.isArray(e[4]) && e[4].slice(0, 2).every(Number.isFinite) ? [e[4][0], e[4][1], words(e[4][2], 48)] : null) : kind === 'pic' ? words(e[4], 24) : kind === 'call' ? finite(e[4]) : Number.isSafeInteger(e[4]) && e[4] > 0 && e[4] <= TOP ? e[4] : null;
  return more === null ? null : [...out, kind, more];
};
const pairs = (raw, read, most = 120) => Object.fromEntries(Object.entries(object(raw)).filter(([k]) => KEY.test(k) && !DEAD.test(k)).slice(0, most).map(([k, v]) => [k, read(v)]).filter(([, v]) => v !== null && v !== undefined));

/// What is kept of the phone, checked: whatever is odd in it is dropped, the rest stays.
export function lineOf(raw) {
  const r = object(raw);
  return {
    t: pairs(r.t, v => (Number.isFinite(v) ? clamp(v, -100, 100) : null)),
    folk: pairs(r.folk, v => (words(v?.name, 28) ? { name: words(v.name, 28), job: words(v.job, 48), local: v.local !== false, town: words(v.town, 20) } : null), FOLK),
    log: pairs(r.log, v => (Array.isArray(v) ? v.map(entry).filter(Boolean).slice(-THREAD) : null)),
    fresh: pairs(r.fresh, v => (Number.isSafeInteger(v) && v > 0 ? Math.min(v, 99) : null)),
    owe: pairs(r.owe, v => (Array.isArray(v) && Number.isSafeInteger(v[0]) && v[0] > 0 ? [Math.min(v[0], TOP), finite(v[1]), clamp(Math.trunc(finite(v[2])), 0, NAGS)] : null)),
    lent: pairs(r.lent, v => (Array.isArray(v) && Number.isSafeInteger(v[0]) && v[0] > 0 ? [Math.min(v[0], TOP), finite(v[1])] : null)),
    calls: Array.isArray(r.calls) ? r.calls.filter(c => Array.isArray(c) && KEY.test(c[0]) && !DEAD.test(c[0]) && ['out', 'in', 'miss'].includes(c[1])).slice(-CALLS).map(c => [c[0], c[1], finite(c[2])]) : [],
    said: Array.isArray(r.said) ? r.said.filter(x => typeof x === 'string' && x.length < 40 && !DEAD.test(x)).slice(-60) : [],
    next: finite(r.next), paper: words(r.paper, 12), quiet: r.quiet === true, begun: Array.isArray(r.begun) ? [...new Set(r.begun.filter(x => typeof x === 'string' && x.length < 12).map(renamed))].slice(0, 8) : [],
  };
}

/// The sum in a sentence, in rupiah, or 0: “100k”, “50 ribu”, “1 juta”, “200.000”, and a bare “50”, which everybody here means in thousands.
export function amount(text) {
  const m = String(text).toLowerCase().replace(/(\d)[.,\s](?=\d{3}\b)/g, '$1').match(/(\d+(?:[.,]\d+)?)\s*(k\b|rb\b|ribu|thousand|mille|jt\b|juta|m\b|million)?/);
  if (!m) return 0;
  const n = parseFloat(m[1].replace(',', '.')), by = /^(jt|juta|m)/.test(m[2] || '') && m[2] !== 'mille' ? 1e6 : m[2] || n < 1000 ? 1000 : 1;
  return clamp(Math.round(n * by / 1000) * 1000, 0, TOP);
}

/// What a text message is after, the most pressing first.
const WANTS = [
  ['insult', /\b(idiot|moron|stupid|shut up|fuck\w*|asshole|bitch|bastard|loser|hate you|connard|connasse|debile|ta gueule|bodoh|anjing)\b/],
  ['repay', /\b((pay|paying|give|giving|send|sending)( you)?( it)?( all)? back|settle up|rembourse\w*|what i owe|bayar utang)\b/],
  ['money', /\b(lend|loan|borrow|spot me|money|cash|broke|skint|rupiah|advance|(send|give) me|argent|prete\w*|pinjam|uang|short (this|of))\b/],
  ['come', /\b(come (and |here|over|down|with|to|join)|join me|meet( me| up)|pick me up|rejoins?|viens|on se voit|ke sini|hang ?out|let'?s go)\b/],
  ['where', /\b(where (are|r) (you|u)|where'?s? you|t'?es ou|ou es[- ]tu|tu es ou|di mana|your location|share.*location)\b/],
  ['doing', /\b(what('re| are| r)? (you|u) (doing|up to)|up to\b|wyd|busy|tu fais quoi|lagi apa)\b/],
  ['joke', /\b(joke|laugh|funny|cheer me up|news|gossip|blague|rire|lucu)\b/],
  ['advice', /\b(advice|advise|tip|wisdom|wise|what should i|any idea|help me|conseil|saran)\b/],
  ['love', /\b(love (you|u)|miss (you|u|ya)|je t'?aime|tu me manques|kangen|sayang|xoxo)\b/],
  ['sorry', /\b(sorry|apolog\w+|my bad|desole\w*|pardon|maaf)\b/],
  ['thanks', /\b(thank\w*|thx|cheers|merci|suksma|makasih|terima kasih)\b/],
  ['bye', /\b(bye|later|got ?to (go|run|ride)|have to (go|run)|good ?night|see (you|ya)|a plus|ciao|bisous|sampai jumpa)\b/],
  ['how', /\b(how('?s| are| r) ((you|u|ya|life|it|things|everything)\b)|how ya|hru|ca va|apa kabar|you ok|all good)\b/],
  ['hello', /^(it'?s me|hi|hey+|hello|yo|oi|halo|coucou|salut|bonjour|good (morning|evening|afternoon)|om swastiastu|pagi|malam|sup)\b/],
  ['yes', /^(yes|yeah|yep|yup|sure|ok(ay)?|oui|iya|siap|of course|let'?s)\b/], ['no', /^(no|nope|nah|non|tidak|can'?t|not now)\b/],
];
export const wanted = text => { const t = plain(text); return WANTS.filter(([, re]) => re.test(t)).map(([id]) => id); };

/// Whether somebody would lend `sum`, and how much of it: { sum, why }. `owes`: what has not come back yet; `just`: they were asked a moment ago.
export function judge({ trust = 0, purse = 0, owes = 0, just = false }, sum) {
  if (owes > 0) return { sum: 0, why: 'owed' };
  if (just) return { sum: 0, why: 'again' };
  if (trust < 20) return { sum: 0, why: 'early' };
  const most = Math.floor(purse * (0.3 + 0.7 * clamp((trust - 20) / 70, 0, 1)) / STEP) * STEP;
  if (sum <= most) return { sum, why: 'lend' };
  return most >= STEP * 2 && sum <= most * 5 ? { sum: most, why: 'part' } : { sum: 0, why: 'short' };
}

export class Contacts {
  constructor(story, dice = Math.random) { Object.assign(this, { story, dice, due: [], asked: new Map(), last: new Map(), talk: new Map(), call: null, changed: null, arrived: null, rings: null, ease: 0, tick: 0 }); }

  get s() { const c = this.story.city.s; return (c.phone ||= lineOf()); }
  get me() { return renamed(this.story.wardrobe?.choice?.who || 'komang'); }
  get eco() { return this.story.bazaar.eco; }
  get clock() { return this.eco.s.clock || 0; }
  get now() { return (this.story.now || 0) / 1000; }
  pick(list) { return list[Math.floor(this.dice() * list.length) % list.length]; }

  // ------------------------------------------------------------------------------ who is who

  /// Somebody as the phone shows them: { key, name, role, voice, tint, kin }.
  card(key) {
    const k = KINFOLK[key];
    if (k) return { key, name: k.name, role: k.role, voice: k.voice, tint: k.tint, kin: k };
    const f = this.s.folk[key]; if (!f) return null;
    const h = hash(key) % 360; return { key, name: f.name, role: `${f.job ? f.job[0].toUpperCase() + f.job.slice(1) : 'From the village'}${f.town ? `, ${f.town}` : ''}`, voice: f.local ? 'local' : 'visitor', tint: [`hsl(${h} 42% 52%)`, `hsl(${(h + 40) % 360} 46% 30%)`], kin: null };
  }
  /// Everybody in the phone of the one played: their own first, then those of the towns.
  all() { return [...(KIN[this.me] || []).map(k => k.id), ...Object.keys(this.s.folk)].map(k => this.card(k)); }
  has(key) { return !!this.card(key); }
  /// The conversations, the latest first.
  threads() { const { log } = this.s; return this.all().filter(c => log[c.key]?.length).sort((a, b) => log[b.key].at(-1)[2] - log[a.key].at(-1)[2]); }
  get unread() { const { fresh } = this.s; return this.all().reduce((n, c) => n + (fresh[c.key] || 0), 0); }

  trust(key) { const k = KINFOLK[key]; return k ? this.s.t[key] ?? k.trust : this.story.bonds?.s.bonds[key]?.t ?? 0; }
  move(key, by) {
    const k = KINFOLK[key], to = clamp(this.trust(key) + by, -100, 100); if (k) { this.s.t[key] = to; return; }
    const b = this.story.bonds?.s.bonds[key]; if (b) b.t = to;
  }
  purse(key) { const k = KINFOLK[key]; return k ? k.purse : 60000 + (hash(key) % 12) * 10000 + (this.s.folk[key]?.local ? 0 : 60000); }
  owes(key) { return this.s.owe[key]?.[0] || 0; }
  lent(key) { return this.s.lent[key]?.[0] || 0; }

  /// Takes the number of somebody one has met. `key`: their bond's (bonds.js). False when one has it already.
  take(key, { name, job = '', local = true, town = '' }) {
    if (!KEY.test(key) || this.has(key) || Object.keys(this.s.folk).length >= FOLK) return false;
    this.s.folk[key] = { name: words(name, 28), job: words(job, 48), local, town: words(town, 20) };
    this.changed?.(); return true;
  }
  /// What they say when asked for it; `yes` when they give it.
  number(key, who) { const yes = this.trust(key) >= 6; return { yes: yes && this.take(key, who), text: this.pick(yes ? NUMBER[who.local === false ? 'visitor' : 'local'] : NUMBER.not) }; }

  /// Where somebody is, when they are in the town one is in: their own name there, and the live person.
  near(key) { const { bonds, lives, folk } = this.story, at = key.split('.'); return !KINFOLK[key] && bonds?.place === at[0] && folk ? { id: at[1], live: lives?.find(at[1]) || null, where: folk.where(at[1]) } : null; }

  // ------------------------------------------------------------------------------ what is written

  /// A line in their voice: never the same twice in a row.
  line(key, what, sum = 0) {
    const c = this.card(key), list = (what === 'doing' && c.kin?.doing) || (what === 'joke' && c.kin?.joke) || (what === 'advice' && c.kin?.tip && [...c.kin.tip, ...VOICES[c.voice].advice]) || VOICES[c.voice][what === 'doing' ? 'where' : what === 'joke' ? 'love' : what] || VOICES[c.voice].unknown;
    const left = list.filter(t => t !== this.last.get(key + what)), text = this.pick(left.length ? left : list); this.last.set(key + what, text);
    return this.fill(text, c, sum);
  }
  fill(text, c, sum = 0) { const me = this.story.bonds?.s.me?.name || HEROES.find(h => h.id === this.me)?.name || 'you'; return text.replaceAll('{sum}', rp(sum)).replaceAll('{me}', me).replaceAll('{they}', c.name); }

  put(key, mine, text, kind = '', more = null) {
    const list = this.s.log[key] ||= [], e = entry([mine ? 1 : 0, text, Math.round(this.clock), kind, more]); if (!e) return null;
    list.push(e); if (list.length > THREAD) list.splice(0, list.length - THREAD);
    return e;
  }
  /// Something comes in: kept, counted as unread unless it is being looked at, and told.
  get(key, text, kind = '', more = null) {
    const e = this.put(key, 0, text, kind, more); if (!e) return;
    if (this.reading !== key) this.s.fresh[key] = Math.min(99, (this.s.fresh[key] || 0) + 1);
    this.arrived?.(key, e); this.changed?.();
  }
  /// They are going to answer: in a moment, with the dots that say so.
  soon(key, text, { kind = '', more = null, wait = 0, then = null } = {}) {
    const from = Math.max(this.now, ...this.due.filter(d => d.key === key).map(d => d.at)), long = wait || 1.1 + Math.min(3.4, String(text).length * 0.035) + this.dice() * 0.9;
    this.due.push({ key, text, kind, more, at: from + long, dots: from + Math.min(0.7, long * 0.3), then }); this.changed?.();
  }
  typing(key) { return this.due.some(d => d.key === key && d.at > this.now && d.dots <= this.now); }
  /// A conversation is being looked at (or none any more).
  read(key) { this.reading = key; if (key && this.s.fresh[key]) { delete this.s.fresh[key]; this.changed?.(); } }

  // ------------------------------------------------------------------------------ writing to them

  /// One writes: what they answer follows. Returns what they took it for.
  write(key, text) {
    const said = String(text).replace(/\s+/g, ' ').trim().slice(0, 300), c = this.card(key); if (!said || !c) return null;
    this.put(key, 1, said);
    const does = this.reply(key, said); this.changed?.(); this.story.save?.();
    return does;
  }

  reply(key, said) {
    const c = this.card(key), wants = wanted(said), open = this.open(key), what = wants[0];
    if (open && (what === 'yes' || /\b(sent|sending|here you go|send it)\b/i.test(said))) { this.settle(key, true); return 'settle'; }
    if (open && what === 'no') { this.settle(key, false); return 'settle'; }
    if (what === 'repay' && this.owes(key)) { this.repay(key); return 'repay'; }
    if (what === 'money') { this.ask(key, amount(said) || 100000, true); return 'money'; }
    if (what === 'insult') { this.move(key, -8); this.soon(key, this.line(key, 'insult')); return what; }
    if (this.trust(key) < -20) { if (what === 'sorry') { this.move(key, 8); this.soon(key, this.line(key, 'sorry')); } return what || 'cold'; }          // read, and not answered
    if (what === 'sorry') this.move(key, 2);
    const near = this.near(key);
    if (what === 'where' && near?.where) { const w = near.where; this.soon(key, `${w.doing[0].toUpperCase()}${w.doing.slice(1)}`.replace(/^Is /, 'I’m ').replace(/^(\w+)$/, 'I’m $1') + '. ' + w.at[0].toUpperCase() + w.at.slice(1) + '.'); if (w.pin) this.soon(key, 'Here', { kind: 'pin', more: [w.pin.x, w.pin.z, c.name], wait: 0.9 }); return what; }
    if (what === 'come') { const comes = this.summon(key, near); this.soon(key, comes === false && near ? this.line(key, 'no') : this.line(key, 'come')); return what; }
    if (what) { const grew = { thanks: 1, love: 1, how: 1, hello: 0.5 }[what]; if (grew && this.ease <= 0) { this.move(key, grew); this.ease = 20; } this.soon(key, this.line(key, what)); return what; }
    // whoever one knows from the street can be asked about the street
    const scene = this.scene(key, near), r = scene && LOCAL.reply({ said, scene, history: [] }), lost = !r?.text || scene.memory.puzzled > 0;
    if (lost) { this.soon(key, this.line(key, 'unknown')); return null; }
    this.soon(key, r.text); if (r.pin) this.soon(key, 'Here', { kind: 'pin', more: [r.pin.x, r.pin.z, r.pin.title || 'Here'], wait: 0.8 });
    return 'talk';
  }
  scene(key, near) {
    const { folk } = this.story; if (!near?.live || !folk) return null;
    const c = folk.scene({ key: near.id, kind: 'regular', x: near.live.b.x, z: near.live.b.z, seed: 0, local: near.live.soul.local, live: near.live });
    if (!this.talk.has(key)) this.talk.set(key, { greeted: true }); return { ...c, memory: this.talk.get(key), mind: null };
  }

  /// Asks somebody of this town to come over: they drop what they are doing and walk here, if they like one enough. Null when they are not in this town.
  summon(key, near = this.near(key)) {
    const p = near?.live, { lives, s } = this.story; if (!p) return null;
    if (this.trust(key) < 10 || p.talk || p.load || Math.hypot(p.b.x - s.x, p.b.z - s.z) > 260) return false;
    const a = this.story.heading || 0, spot = { x: s.x + Math.sin(a) * 1.6, z: s.z - Math.cos(a) * 1.6 }, name = this.card(key).name;
    lives.set(p, { act: 'idle', spot, errand: () => { lives.begin(p, 'idle', null); p.until = lives.now + 40; p.say?.('You called?', this.story.now, 3200); this.story.toast?.(`${name} is here`, 2600); } }); p.run = true;
    return true;
  }

  /// One sends a picture one has taken. They like it, and a little more when they have not had one for a while.
  show(key, id, self = false) {
    if (!this.put(key, 1, self ? 'A selfie' : 'A photo', 'pic', id)) return; const k = 'pic' + key;
    if (!(this.clock - (this.last.get(k) ?? -1e9) < 240)) { this.move(key, 2); this.last.set(k, this.clock); }
    this.soon(key, this.line(key, self ? 'selfie' : 'photo')); this.changed?.(); this.story.save?.();
  }

  // ------------------------------------------------------------------------------ money

  /// Asks for `sum`. They think about it; what they say comes with the money, or without. `put`: the words are already written.
  ask(key, sum, put = false) {
    const c = this.card(key); if (!c || !(sum >= 1000)) return null;
    if (!put) this.put(key, 1, CHIPS.money[this.me] || CHIPS.money.komang);
    const just = this.now - (this.asked.get(key) ?? -1e9) < 75, r = judge({ trust: this.trust(key), purse: this.purse(key), owes: this.owes(key), just }, sum);
    this.asked.set(key, this.now); if (r.why === 'again' || r.why === 'owed') this.move(key, -1);
    const wait = 2.4 + this.dice() * 2.6;
    if (!r.sum) this.soon(key, this.line(key, r.why), { wait });
    else this.soon(key, this.line(key, r.why, r.sum), { wait, then: () => {
      const got = this.eco.transfer(r.sum, c.name, 'Lent to you', 'loan'); if (!got) return;
      this.s.owe[key] = [got, this.clock, 0]; this.get(key, `${c.name} sent you money`, 'in', got); this.story.bazaar.after?.(); this.story.save?.();
    } });
    this.changed?.(); return r;
  }

  /// Gives back all one owes them, from the account.
  repay(key) {
    const debt = this.s.owe[key], c = this.card(key); if (!debt) return false;
    if (!this.eco.draw(debt[0], c.name, 'repay', 'Paid back')) { this.story.toast?.(`You need ${rp(debt[0])} on your account`, 2600); return false; }
    const soon = this.clock - debt[1] < LATE; delete this.s.owe[key];
    this.put(key, 1, 'Paid back', 'out', debt[0]); this.move(key, soon ? 6 : 3); this.soon(key, this.line(key, 'paid', debt[0]));
    this.story.bazaar.after?.(); this.changed?.(); this.story.save?.(); return true;
  }

  /// Sends money one is not asked for. They are touched, and it never comes back.
  send(key, sum) {
    const c = this.card(key); if (!c || !(sum >= 1000)) return false;
    if (this.open(key) === sum) return this.settle(key, true);
    if (!this.eco.draw(sum, c.name, 'send', 'Sent')) { this.story.toast?.(`You need ${rp(sum)} on your account`, 2600); return false; }
    this.put(key, 1, 'Sent', 'out', sum); this.move(key, clamp(sum / 25000, 1, 6)); this.soon(key, this.line(key, 'given', sum));
    this.story.bazaar.after?.(); this.changed?.(); this.story.save?.(); return true;
  }

  /// What they have asked one for and not been answered: the sum, or 0.
  open(key) { const e = this.s.log[key]?.findLast(x => x[3] === 'ask'); return e ? e[4] : 0; }
  /// Answers it. What is lent comes back after a while.
  settle(key, yes) {
    const e = this.s.log[key]?.findLast(x => x[3] === 'ask'), c = this.card(key); if (!e) return false;
    if (yes && !this.eco.draw(e[4], c.name, 'send', 'Lent')) { this.story.toast?.(`You need ${rp(e[4])} on your account`, 2600); return false; }
    e[3] = yes ? 'sent' : 'past';
    if (yes) { this.s.lent[key] = [e[4], Math.round(this.clock + 420 + this.dice() * 480)]; this.move(key, 7); this.soon(key, this.line(key, 'given', e[4])); this.story.bazaar.after?.(); } else { this.move(key, -2); this.soon(key, this.line(key, 'refused')); }
    this.changed?.(); this.story.save?.(); return true;
  }

  // ------------------------------------------------------------------------------ calls

  /// Rings them. `call`: { key, state: 'rings' | 'talks' | 'over', since, lines: [[mine, text]], ours }.
  ring(key) {
    const c = this.card(key); if (!c || this.call) return null;
    const cold = this.trust(key) < -10, miss = cold || this.dice() < (c.voice === 'sibling' ? 0.3 : c.voice === 'friend' ? 0.18 : 0.1);
    this.call = { key, state: 'rings', ours: true, since: this.now, at: this.now + 2.6 + this.dice() * 2.2, miss, lines: [] };
    this.changed?.(); return this.call;
  }
  /// They ring: one picks up, or not.
  incoming(key, text) { if (this.call || !this.card(key)) return; this.call = { key, state: 'rings', ours: false, since: this.now, at: this.now + 14, miss: true, lines: [], opens: text }; this.rings?.(this.call); this.changed?.(); }
  accept() { const c = this.call; if (!c || c.ours || c.state !== 'rings') return; c.state = 'talks'; c.since = this.now; this.note(c.key, 'in'); c.lines.push([0, c.opens]); this.move(c.key, 1); this.changed?.(); }
  note(key, how) { this.s.calls.push([key, how, Math.round(this.clock)]); if (this.s.calls.length > CALLS) this.s.calls.shift(); }

  /// Says something on the phone: the same words as in a message, answered out loud.
  tell(what, text, sum = 0) {
    const c = this.call; if (c?.state !== 'talks' || c.next) return; c.lines.push([1, text]);
    let says = this.line(c.key, what, sum), then = null;
    if (what === 'money') { const r = judge({ trust: this.trust(c.key) + 4, purse: this.purse(c.key), owes: this.owes(c.key), just: this.now - (this.asked.get(c.key) ?? -1e9) < 75 }, sum), name = this.card(c.key).name; this.asked.set(c.key, this.now); says = this.line(c.key, r.why, r.sum);
      if (r.sum) then = () => { const got = this.eco.transfer(r.sum, name, 'Lent to you', 'loan'); if (got) { this.s.owe[c.key] = [got, this.clock, 0]; this.get(c.key, `${name} sent you money`, 'in', got); this.story.bazaar.after?.(); } }; }
    if (what === 'come') { const near = this.near(c.key); if (this.summon(c.key, near) === false && near) says = this.line(c.key, 'no'); }
    c.next = { at: this.now + 0.9 + this.dice() * 0.8, text: says, then, ends: what === 'bye' }; this.changed?.();
  }
  hang() {
    const c = this.call; if (!c) return;
    if (c.state === 'rings') this.note(c.key, c.ours ? 'out' : 'miss');
    this.call = null; this.changed?.(); this.story.save?.();
  }
  /// A frame of the call under way.
  line1() {
    const c = this.call; if (!c) return;
    if (c.state === 'rings' && this.now > c.at) {
      if (!c.miss) { c.state = 'talks'; c.since = this.now; this.note(c.key, 'out'); c.lines.push([0, this.line(c.key, 'pick')]); this.move(c.key, 1); }
      else if (c.ours) { this.note(c.key, 'out'); c.state = 'over'; c.at = this.now + 4; c.lines.push([0, this.line(c.key, 'miss')]); }
      else { const { key, opens } = c; this.note(key, 'miss'); this.call = null; this.get(key, opens); }
      this.changed?.();
    } else if (c.state === 'over' && this.now > c.at) { this.call = null; this.changed?.(); } else if (c.next && this.now > c.next.at) {
      const { text, then, ends } = c.next; c.next = null; c.lines.push([0, text]); then?.(); if (ends) { c.state = 'over'; c.at = this.now + 2.6; } this.changed?.();
    }
  }

  // ------------------------------------------------------------------------------ what they do by themselves

  /// How things are with one, from the most pressing: what somebody would write about.
  get moment() {
    const st = this.story, b = st.s.body || {}, out = [];
    if ((b.health ?? 100) < 45) out.push('hurt');
    if (this.proud && this.clock - this.proud < 300) out.push('proud');
    if ((b.food ?? 100) < 28) out.push('hungry');
    if (this.eco.s.bank + this.eco.s.rp < 250000) out.push('broke');
    return [...out, st.hour || 'day', 'any'];
  }

  /// The next thing somebody would write first, or null: [key, text, sum].
  thought() {
    const moment = this.moment, { said } = this.s, left = [];
    for (const c of this.all()) {
      if (this.trust(c.key) < 20 || this.due.some(d => d.key === c.key)) continue;
      const list = c.kin ? c.kin.nudges : TOWNSFOLK[c.voice], here = c.kin || this.near(c.key);
      if (here) list.forEach(([when, text], i) => { const id = c.key + i, at = moment.indexOf(when); if (at >= 0 && !said.includes(id)) left.push({ id, at: Math.min(at, 4), text, key: c.key, r: this.dice() }); });
      const needs = c.kin ? c.kin.needs : TOWN_NEEDS[c.voice];
      if (this.s.begun.length && !this.owes(c.key) && !this.lent(c.key) && !this.open(c.key)) needs.forEach(([sum, text], i) => { const id = c.key + '$' + i; if (!said.includes(id) && this.eco.s.bank >= sum * 3) left.push({ id, at: 4, text, key: c.key, sum, r: this.dice() * 0.9 }); });
    }
    const best = left.sort((a, b) => a.at - b.at || a.r - b.r)[0]; if (!best) { this.s.said = this.s.said.slice(-12); return null; }         // it has all been said once: it may be said again
    this.s.said = [...said, best.id].slice(-60); return best;
  }

  /// Somebody writes first, or rings when they are close and have nothing to ask for.
  nudge() {
    const again = this.dice() < 0.3 && this.story.dares?.rematch?.(this.dice); if (again) { this.get(again[0], again[1]); this.get(again[0], 'Here', 'pin', again[2]); return { key: again[0], text: again[1] }; }
    const t = this.thought(); if (!t) return null; const c = this.card(t.key), text = this.fill(t.text, c, t.sum || 0);
    if (t.sum) { this.get(t.key, text); this.get(t.key, 'asks you for', 'ask', t.sum); } else if (c.kin && this.trust(t.key) > 70 && this.dice() < 0.22) this.incoming(t.key, text); else this.get(t.key, text);
    return t;
  }

  /// The phone of somebody new: what was waiting on it before one picked it up.
  begin() {
    const me = this.me; if (this.s.begun.includes(me) || !KIN[me]) return; this.s.begun.push(me);
    const [a, b] = KIN[me], at = k => this.card(k.id);
    this.put(b.id, 0, this.fill(VOICES[b.voice].hello[1] || VOICES[b.voice].hello[0], at(b))); this.put(a.id, 0, this.fill(VOICES[a.voice].hello[1], at(a)));
    this.s.fresh[a.id] = this.s.fresh[b.id] = 1; this.s.next = Math.max(this.s.next, this.clock + FIRST); this.changed?.();
  }
  /// A story has been finished: somebody will have heard.
  cheer() { this.proud = this.clock || 1; this.s.next = Math.min(this.s.next, this.clock + 40); }

  /// A frame. True while something is on its way to the phone.
  step(dt) {
    if (!this.story.s) return false; if (this.ease > 0) this.ease -= dt;
    this.line1();
    const dots = this.due.some(d => d.dots <= this.now && !d.shown); if (dots) { for (const d of this.due) if (d.dots <= this.now) d.shown = true; this.changed?.(); }
    for (const d of this.due.filter(x => x.at <= this.now)) { this.due.splice(this.due.indexOf(d), 1); if (this.card(d.key)) { this.get(d.key, d.text, d.kind, d.more); d.then?.(); } }
    if ((this.tick -= dt) > 0) return !!this.call || this.due.length > 0; this.tick = 1;
    this.begin(); this.debts();
    const busy = this.story.talking || this.call || this.s.quiet || this.story.scuffle?.now || this.story.drunk?.down || this.story.drive?.riding;       // nobody writes in the middle of a fight, and one does not read on a scooter
    if (!busy && this.clock >= this.s.next) { this.s.next = Math.round(this.clock + LULL[0] + this.dice() * (LULL[1] - LULL[0])); this.nudge(); }
    return !!this.call || this.due.length > 0;
  }

  /// What is owed, both ways: they mention it, three times at most; and they pay back.
  debts() {
    const { owe, lent, quiet } = this.s;
    for (const [key, d] of Object.entries(owe)) if (this.card(key) && !quiet && d[2] < NAGS && this.clock - d[1] > LATE + d[2] * NAG) { d[2]++; this.move(key, -3); this.get(key, this.line(key, 'late', d[0])); }
    for (const [key, d] of Object.entries(lent)) if (this.card(key) && this.clock > d[1]) { delete lent[key]; const c = this.card(key); this.get(key, this.line(key, 'back', d[0])); const got = this.eco.transfer(d[0], c.name, 'Paid back to you', 'loan'); if (got) this.get(key, `${c.name} paid you back`, 'in', got); this.story.save?.(); }
  }

  /// What one may say next, as buttons: [what, the words].
  chips(key) {
    const list = this.s.log[key] || [], last = list.at(-1), me = this.me, say = id => [id, CHIPS[id][me] || CHIPS[id].komang], out = [];
    if (!list.length || this.clock - (last?.[2] ?? 0) > 200) out.push('hello');
    out.push(...['how', 'doing', 'joke', 'advice', 'come', 'love'].sort((a, b) => hash(key + a + list.length) - hash(key + b + list.length)).slice(0, 3)); if (list.length > 6) out.push('bye');
    return out.slice(0, 4).map(say);
  }
}
