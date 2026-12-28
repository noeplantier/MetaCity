// Island Story: small deliveries, paid work anyone can take: fetch a parcel in one place, hand it over in another, more
// for whoever is quick. On foot one carries it before one, and walks; on a scooter it goes behind the saddle. Which ones a
// town has is in its places.json, `errands`: [from, to, what it is, who gives it, who gets it], places by their ids.
import { rp } from './economy.js';
import { drivable, lasting } from './streets.js';

const NEAR = 5;

/// What an errand of `length` metres pays, and the seconds under which there is a bonus. In whole thousands.
export const wage = (length, time) => ({ pay: Math.round((12000 + length * 25) / 1000) * 1000, bonus: Math.round((5000 + length * 10) / 1000) * 1000, limit: Math.round(time * 1.9 + 50) });

export class Jobs {
  constructor(city) { this.city = city; this.story = city.story; this.now = null; }

  /// The three errands on offer; others come once one is done.
  list() {
    const n = this.city.s.jobs, all = this.city.places, { errands } = this.story.town;
    if (!errands.length) return [];
    return [...new Set([0, 1, 2].map(k => errands[(n * 2 + k * 3) % errands.length]))].filter(e => all[e[0]] && all[e[1]]).map(e => this.terms(e)).filter(Boolean);
  }

  terms(e) {
    this.known ||= new Map();
    if (!this.known.has(e)) {
      const [from, to, what, giver, taker] = e, all = this.city.places, a = all[from], b = all[to], way = this.city.streets?.route(a, b, 'moto'), line = way && drivable(way, 'moto');
      this.known.set(e, line ? { from, to, what, giver, taker, a, b, length: line.length, ...wage(line.length, line.time) } : null);
    }
    return this.known.get(e);
  }

  take(k) {
    const job = this.list()[k], st = this.story;
    if (!job || this.now) return false;
    this.now = { ...job, taken: 0 };
    st.toast(`${job.what}: to pick up, ${job.a.title}.`, 3400);
    st.w.redraw();
    return true;
  }

  drop() { this.now = null; this.story.toast('Errand handed back. Another time.', 2200); this.story.w.redraw(); }

  /// Where to go next.
  goal() { const j = this.now; return j ? { ...(j.taken ? j.b : j.a), title: j.taken ? `Hand over: ${j.b.title}` : `Pick up: ${j.a.title}` } : null; }
  /// Seconds left for the bonus.
  left() { const j = this.now; return j?.taken ? Math.max(0, j.limit - (this.story.now - j.taken) / 1000) : null; }

  offer() {
    const g = this.goal(), { x, z } = this.story.s;
    return g && Math.hypot(g.x - x, g.z - z) < NEAR ? { id: 'job', d: 0.4, label: this.now.taken ? `Hand the parcel to ${this.now.taker}` : 'Take the parcel' } : null;
  }

  begin() {
    const j = this.now, st = this.story;
    st.act('hand', 'parcel', { gives: !!j.taken });
    if (!j.taken) { j.taken = st.now; st.toast(`${j.giver} trusts you with: ${j.what[0].toLowerCase() + j.what.slice(1)}. A bonus if you get there within ${lasting(j.limit)}.`, 4200); st.w.redraw(); return; }
    const quick = this.left() > 0, sum = j.pay + (quick ? j.bonus : 0);
    st.bazaar.eco.receive(sum, j.taker, 'work', `Delivery: ${j.what.toLowerCase()}`);
    this.city.s.jobs++;
    this.now = null;
    st.sound.play?.('coin');
    st.bazaar.after();
    st.bazaar.deed('help', 'job' + this.city.s.jobs, `+${rp(sum)}${quick ? ', bonus included' : ''}`) || st.toast(`+${rp(sum)}${quick ? ', bonus included' : ''}`, 3400);
    st.w.redraw();
  }

  get carrying() { return !!this.now?.taken; }
}
