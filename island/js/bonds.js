// Island Story: what people think of the visitor. Each one has their own trust, which comes slowly, over several
// meetings, and goes faster; what was done in public is told around, so that someone never met may already have an
// opinion. Trust is not all there is: one may be fond of somebody one would not lend a scooter to, and afraid of somebody one
// used to like. Affection and fear move with the same deeds, each at its own pace, and the last ten things that passed
// between two people are remembered, by the meeting at which they happened. Kept in the save, small and checked: numbers, a
// first name and where one comes from, nothing else.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/// From which trust on, and what it is called.
export const BANDS = [[-100, 'Mistrust'], [-8, 'First meeting'], [6, 'Acquaintance'], [26, 'On good terms'], [54, 'Friendship'], [80, 'Close friendship']];
export const band = t => BANDS.reduce((at, [from], i) => (t >= from ? i : at), 0);
/// What a deed does to the one it is done to, how long before it counts again (seconds), and what it does to one's name in town.
export const DEEDS = {
  greet: [3, 600, 0], chat: [1.5, 35, 0], interest: [2, 90, 0], intro: [6, 1e9, 0], origin: [3, 1e9, 0], thanks: [1, 120, 0], compliment: [3, 420, 0], buy: [2, 120, 0], tip: [4, 300, 1], gift: [4, 300, 2],
  aid: [15, 60, 4], quest: [18, 0, 7], sorry: [6, 240, 1], tipsy: [-2, 120, -1], bump: [-3, 12, 0], flirt: [-1, 60, 0], charm: [4, 90, 0], insist: [-9, 30, -1], dance: [5, 180, 1], shove: [-9, 3, -1], strike: [-22, 2, -4], insult: [-16, 0, -4], rude: [-24, 0, -6], fast: [-4, 15, -2], crash: [0, 0, -5], drums: [0, 0, -9], sing: [2, 240, 1], mediate: [8, 60, 2], cheer: [3, 90, 1],
  care: [6, 90, 1], hand: [7, 45, 1], project: [12, 0, 3], hosted: [2, 120, 0], pester: [-8, 45, -2],
  standup: [8, 60, 3], lookaway: [-4, 120, -2], jeer: [-10, 60, -4], vouch: [8, 60, 0], frown: [-10, 45, 0],          // in the street of the night (nights.js); the last two: what whoever minds the door makes of it
};
/// What it does to how fond they are of one, and to how much they fear one. What is not here only counts for trust.
export const STIRS = {
  greet: [2, -2], chat: [1, -1], interest: [3, -2], intro: [3, -2], origin: [2, -1], thanks: [2, -1], compliment: [4, -2], buy: [1, 0], tip: [3, -1], gift: [5, -3], aid: [10, -10], quest: [9, -6], sorry: [4, -9], tipsy: [-2, 4],
  bump: [-3, 3], flirt: [0, 1], charm: [8, -2], insist: [-10, 10], dance: [8, -4], shove: [-12, 20], strike: [-24, 45], insult: [-16, 8], rude: [-22, 12], fast: [-4, 14], sing: [4, -1], mediate: [6, -4], cheer: [3, -1],
  care: [9, -6], hand: [8, -3], project: [12, -4], hosted: [5, -2], pester: [-9, 9],
  standup: [9, -6], lookaway: [-5, 0], jeer: [-10, 4], vouch: [6, -4], frown: [-6, 2],
};
/// How many things that passed between two people are remembered.
export const RECALLS = 10;
/// How the town tells it: to your face, and to someone else.
const TOLD = {
  quest: w => [`you helped ${w}`, `someone lent ${w} a hand`], gift: () => ['you gave for the temple', 'someone gave for the temple'], tip: w => [`you left ${w} a tip`, `${w} got a nice tip`],
  dance: w => [`you danced with ${w}`, `someone was seen dancing with ${w}`], shove: w => [`you shoved ${w}`, `someone shoved ${w}`], strike: w => [`you hit ${w}`, `someone hit ${w}`],
  insult: w => [`you were rude to ${w}`, `someone was rude to ${w}`], rude: w => [`you showed ${w} no respect`, `someone showed ${w} no respect`], crash: () => ['people heard about your scooter crash', 'another scooter crash, over there'],
  sing: () => ['you sing in the street', 'someone was heard singing in the street'], mediate: () => ['you calmed a quarrel', 'someone calmed a quarrel, just like that, in passing'],
  standup: w => [`you stepped in for ${w}`, `someone stepped in when ${w} couldn’t get away`], lookaway: () => ['you looked at your shoes when somebody needed a hand', 'someone looked the other way, down in the lane'], jeer: () => ['you laughed at somebody who needed a hand', 'someone was laughing at people, down in the lane'],
  drums: () => ['you had dealings with the pecalang', 'the pecalang stopped someone'], fast: () => ['you ride too fast near people', 'there’s a scooter going much too fast'], project: w => [`you helped ${w} see something through`, `${w} finished something, and not alone`], pester: w => [`you would not leave ${w} alone`, `someone would not leave ${w} alone`], tipsy: () => ['you had been drinking', 'someone was staggering down the street'], aid: w => [`you did ${w} a favour`, `someone did ${w} a favour`],
};
const MOST = 400, NEWS = 5, FRESH = 1500;                // seconds a small thing is remembered
/// What is not forgotten from one day to the next.
const MARKS = new Set(['strike', 'insult', 'rude', 'aid', 'gift', 'quest', 'dance']);

const word = v => (typeof v === 'string' ? v.replace(/[^\p{L}\p{M}' ’-]/gu, '').trim().slice(0, 24) : '');

/// What a bond may hold besides trust: affection `a`, fear `f`, the last things that passed `p` ([deed, meeting, times]) and what
/// they are working towards `j` ([which, hundredths done]). A save from before has none of it, and is right as it is.
function more(b) {
  const out = {}, whole = (v, lo, hi) => clamp(Math.round(v), lo, hi);
  if (Number.isFinite(b.a) && whole(b.a, -100, 100)) out.a = whole(b.a, -100, 100);
  if (Number.isFinite(b.f) && whole(b.f, 0, 100)) out.f = whole(b.f, 0, 100);
  if (Array.isArray(b.p)) { const p = b.p.filter(e => Array.isArray(e) && Object.hasOwn(DEEDS, e[0]) && Number.isFinite(e[1]) && Number.isFinite(e[2])).slice(-RECALLS).map(e => [e[0], whole(e[1], 0, 9999), whole(e[2], 1, 99)]); if (p.length) out.p = p; }
  if (Array.isArray(b.j) && b.j.length === 2 && b.j.every(Number.isFinite)) out.j = [whole(b.j[0], 0, 999), whole(b.j[1], 0, 100)];
  return out;
}

/// Read back from a save; anything odd in it is dropped.
export function social(raw) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, out = { rep: Number.isFinite(r.rep) ? clamp(r.rep, -100, 100) : 0, me: {}, bonds: {}, news: [] };
  for (const k of ['name', 'from']) if (word(r.me?.[k])) out.me[k] = word(r.me[k]);
  if (r.bonds && typeof r.bonds === 'object' && !Array.isArray(r.bonds)) {
    for (const [id, b] of Object.entries(r.bonds).slice(0, MOST)) if (/^([a-z]{1,16}\.)?[a-z0-9]{1,16}$/.test(id) && b && Number.isFinite(b.t)) out.bonds[id] = { t: clamp(b.t, -100, 100), n: Number.isFinite(b.n) ? clamp(Math.floor(b.n), 0, 9999) : 0, met: !!b.met, told: !!b.told, ...(MARKS.has(b.d) ? { d: b.d } : {}), ...more(b) };
  }
  if (Array.isArray(r.news)) out.news = r.news.filter(n => Array.isArray(n) && Object.hasOwn(TOLD, n[0])).slice(-NEWS).map(n => [n[0], word(n[1])]);
  return out;
}

export class Bonds {
  /// `state`: the part of the save this keeps; `clock()`: seconds of play; `place`: the town one is in, for the Wayan of one is
  /// not the Wayan of another; null in the open country, where nobody is met twice.
  constructor(state, clock = () => 0, place = '') { this.s = state; this.clock = clock; this.place = place; this.passing = new Map(); this.last = new Map(); this.seen = new Map(); this.deeds = new Map(); }

  /// In another town, or out in the country: those only crossed are forgotten.
  moved(place) { this.place = place; this.passing.clear(); this.last.clear(); this.seen.clear(); this.deeds.clear(); }
  fleeting(id) { return this.place === null || /^p[\d.]/.test(id); }
  key(id) { return this.place ? this.place + '.' + id : id; }

  /// How things stand with `id`: trust `t`, how many meetings `n`, whether one knows their name (`met`) and they the
  /// visitor's (`told`). Those only crossed in the street (`p…`) are forgotten when the visit ends.
  of(id) {
    const list = this.fleeting(id) ? this.passing : null;
    if (list) { if (!list.has(id)) list.set(id, { t: 0, n: 0, met: false, told: false }); return list.get(id); }
    return (this.s.bonds[this.key(id)] ||= { t: 0, n: 0, met: false, told: false });
  }

  known(id) { return this.fleeting(id) ? this.passing.has(id) : Object.hasOwn(this.s.bonds, this.key(id)); }

  /// A conversation begins: a new meeting, unless one has just left.
  meet(id) {
    const b = this.of(id), now = this.clock(), was = this.seen.get(id);
    this.seen.set(id, now);
    if (was === undefined || now - was > 240) b.n++;
    return b;
  }

  /// Something done to `id` (or before everyone, `id` null); returns by how much their trust moved.
  touch(id, deed, who = '') {
    const [by, wait, name] = DEEDS[deed], key = id + ':' + deed, now = this.clock();
    if (this.last.has(key) && now - this.last.get(key) < wait) return 0;
    this.last.set(key, now);
    this.s.rep = clamp(this.s.rep + name, -100, 100);
    if (TOLD[deed]) this.tell(deed, who);
    if (!id) return 0;
    this.told?.(id, deed);
    const b = this.of(id), before = b.t, much = by > 0 ? by * (this.fond?.() ?? 1) : by; if (by) this.deeds.set(id, [deed, now]); if (MARKS.has(deed)) b.d = deed;
    this.stir(b, deed);
    b.t = clamp(b.t + much, -100, by > 0 ? Math.max(b.t, Math.min(100, 16 + 14 * Math.max(1, b.n))) : 100);           // friendship takes more than one meeting
    return b.t - before;
  }

  /// The rest of what a deed leaves: affection, fear, and the memory of it. The same thing again at the same meeting is one memory.
  stir(b, deed) {
    const [fond, fear] = STIRS[deed] || [0, 0], a = clamp((b.a || 0) + fond * (fond > 0 && b.a > 60 ? 0.5 : 1), -100, 100), f = clamp((b.f || 0) + fear, 0, 100);
    if (a) b.a = a; else delete b.a;
    if (f) b.f = f; else delete b.f;
    const p = b.p ||= [], last = p.findIndex(e => e[0] === deed && e[1] === b.n); let times = 1;
    if (last >= 0) times = Math.min(99, p.splice(last, 1)[0][2] + 1);
    p.push([deed, b.n, times]); if (p.length > RECALLS) p.splice(0, p.length - RECALLS);
  }

  /// What `id` feels towards the visitor: { trust, affection, fear }, the fear a little of what is said in town too.
  feels(id) { const b = this.known(id) ? this.of(id) : null; return { trust: b?.t || 0, affection: b?.a || 0, fear: clamp((b?.f || 0) + Math.max(0, -this.s.rep - 25) * 0.4, 0, 100) }; }
  /// The last ten things that passed between them, the oldest first: [{ deed, ago, times }], `ago` in meetings.
  past(id) { const b = this.known(id) ? this.of(id) : null; return (b?.p || []).map(([deed, n, times]) => ({ deed, ago: Math.max(0, b.n - n), times })); }

  /// The last thing one did to them that they still think of, or null.
  recent(id) { const d = this.deeds.get(id); return d && this.clock() - d[1] < FRESH ? d[0] : this.known(id) ? this.of(id).d || null : null; }

  tell(deed, who) {
    this.s.news = this.s.news.filter(n => n[0] !== deed || n[1] !== who).concat([[deed, word(who)]]).slice(-NEWS);
  }

  /// The last thing told of the visitor: `[to their face, to someone else]`, or null.
  rumour(back = 0) { const n = this.s.news.at(-1 - back); return n ? TOLD[n[0]](n[1]) : null; }

  /// What this person makes of the visitor, -100 to 100: their own experience, and a little of what is said.
  regard(id) { const b = this.known(id) ? this.of(id) : { t: 0, n: 0 }; return clamp(b.t + this.s.rep * (b.n > 1 ? 0.12 : 0.35), -100, 100); }

  /// Words fade: one's name in town goes back towards nothing, a point for each four minutes of play. Fear goes much faster, and
  /// affection comes to look like trust, both ways.
  pass(dt) {
    this.left = (this.left || 0) + dt; if (this.left < 240) return; this.left = 0; this.s.rep -= Math.sign(this.s.rep) * Math.min(1, Math.abs(this.s.rep));
    for (const b of [...Object.values(this.s.bonds), ...this.passing.values()]) {
      if (b.f) { b.f = Math.floor(b.f * 0.75); if (!b.f) delete b.f; }
      if (b.a) { b.a = Math.round(b.a + (b.t - b.a) * 0.03); if (!b.a) delete b.a; }
    }
  }
}
