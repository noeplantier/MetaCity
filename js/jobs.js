// Island Story: small deliveries, paid work anyone can take: fetch a parcel in one place, hand it over in another, more
// for whoever is quick. On foot one carries it before one, and walks; on a scooter it goes behind the saddle.
import { rp } from './economy.js';
import { drivable, lasting } from './streets.js';

/// [from, to, what it is, who gives it, who gets it]: places of the town (city.js, places).
export const ERRANDS = [
  ['warung', 'plage', 'Trois nasi campur encore chauds', 'Ayu', 'Gede'],
  ['marche', 'temple', 'Des fruits pour les gebogan', 'Nengah', 'Ketut'],
  ['toko', 'marche', 'Du café et des bougies', 'Pak Tono', 'Nengah'],
  ['baju', 'temple', 'Un sarong recousu', 'Bu Murni', 'Ketut'],
  ['riziere', 'warung', 'Un sac de riz rouge', 'Wayan', 'Ayu'],
  ['surf', 'plage', 'Une leash réparée', 'Made', 'Wira'],
  ['marche', 'riziere', 'Des plants et du fil', 'Nengah', 'Wayan'],
  ['warung', 'surf', 'Le déjeuner de l’atelier', 'Ayu', 'Made'],
];
const NEAR = 5;

/// What an errand of `length` metres pays, and the seconds under which there is a bonus. In whole thousands.
export const wage = (length, time) => ({ pay: Math.round((12000 + length * 25) / 1000) * 1000, bonus: Math.round((5000 + length * 10) / 1000) * 1000, limit: Math.round(time * 1.9 + 50) });

export class Jobs {
  constructor(city) { this.city = city; this.story = city.story; this.now = null; }

  /// The three errands on offer; others come once one is done.
  list() {
    const n = this.city.s.jobs, all = this.city.places;
    return [0, 1, 2].map(k => ERRANDS[(n * 2 + k * 3) % ERRANDS.length]).filter(e => all[e[0]] && all[e[1]]).map(e => this.terms(e)).filter(Boolean);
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
    st.toast(`${job.what} : à prendre, ${job.a.title}.`, 3400);
    st.w.redraw();
    return true;
  }

  drop() { this.now = null; this.story.toast('Course rendue. Une autre fois.', 2200); this.story.w.redraw(); }

  /// Where to go next.
  goal() { const j = this.now; return j ? { ...(j.taken ? j.b : j.a), title: j.taken ? `Remettre : ${j.b.title}` : `Prendre : ${j.a.title}` } : null; }
  /// Seconds left for the bonus.
  left() { const j = this.now; return j?.taken ? Math.max(0, j.limit - (this.story.now - j.taken) / 1000) : null; }

  offer() {
    const g = this.goal(), { x, z } = this.story.s;
    return g && Math.hypot(g.x - x, g.z - z) < NEAR ? { id: 'job', d: 0.4, label: this.now.taken ? `Remettre le colis à ${this.now.taker}` : 'Prendre le colis' } : null;
  }

  begin() {
    const j = this.now, st = this.story;
    st.act('take');
    if (!j.taken) { j.taken = st.now; st.toast(`${j.giver} te confie : ${j.what[0].toLowerCase() + j.what.slice(1)}. Prime si tu arrives en ${lasting(j.limit)}.`, 4200); st.w.redraw(); return; }
    const quick = this.left() > 0, sum = j.pay + (quick ? j.bonus : 0);
    st.bazaar.eco.receive(sum, j.taker, 'work', `Livraison : ${j.what.toLowerCase()}`);
    this.city.s.jobs++;
    this.now = null;
    st.sound.play?.('coin');
    st.bazaar.after();
    st.bazaar.deed('help', 'job' + this.city.s.jobs, `+${rp(sum)}${quick ? ', prime comprise' : ''}`) || st.toast(`+${rp(sum)}${quick ? ', prime comprise' : ''}`, 3400);
    st.w.redraw();
  }

  get carrying() { return !!this.now?.taken; }
}
