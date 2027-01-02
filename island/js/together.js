// Island Story: what one does with others besides talking: dance, court someone, wave, shove, fight; and dancing on one's
// own. One small menu holds it (the round button beside « Parler à… », or F), the same for everybody one meets. What a
// quarrel leads to is in scuffle.js, the postures are in moves.js, whose body it is in counterpart.js.
import { DANCES, beat, danceOf } from './moves.js';
import { Partner, own } from './counterpart.js';
import { Scuffle, spared } from './scuffle.js';
import { Singing } from './song.js';
import { drink } from './hearts.js';
import { KEEP_OPEN as KEEP } from './activities.js';
import { Wheel, needs, ring, stepped } from './actions.js';

const $ = id => (typeof document === 'undefined' ? null : document.getElementById(id)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (list, dice) => list[Math.floor(dice() * list.length)];
const YES = ['Come on!', 'With pleasure!', 'Oh yes, I love this beat.', 'Ayo, let’s dance!'], NO = ['Not now, thanks.', 'I dance like a lamp post. Another time!', 'No thanks, I’ve got things to do.'], DONE = ['Thanks for the dance!', 'Phew! That was good.', 'Suksma! Let’s do it again.'];
const LASTS = 32;                                        // seconds one dances with somebody

/// Whether somebody says yes to a dance: warm people, those who like one, evenings and drinks; not at work, not at prayer.
/// `charm`: what the one who asks adds to it.
export function willing({ soul, id, regard = 0, mood = 0, evening = false, busy = false, charm = 0 }) {
  if (busy) return false;
  return 0.5 * (soul?.temper?.warm ?? 0.5) + clamp(regard, -60, 60) / 80 + 0.2 * mood + (evening ? 0.15 : 0) + 0.35 * (own(id, 5) - 0.5) + charm > 0.24;
}

export class Together {
  constructor(story, dice = Math.random) {
    this.story = story; this.dice = dice; this.scuffle = new Scuffle(story, dice); this.song = new Singing(story, dice); this.leaving = []; this.scuffle.release = (p, how) => this.leaving.push({ p, how, t: 0 }); this.dancing = null; this.aim = [0, 0]; this.close = this.side = 0; this.style = 0; this.open = false; this.drawn = '';
    const more = $('story-more'), stop = $('story-stop'); if (!more) return;
    const hold = on => e => { if (!this.scuffle.on) return; e.preventDefault(); this.scuffle.shield = on; };
    more.addEventListener('pointerdown', hold(true)); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) more.addEventListener(t, hold(false));
    this.wheel = new Wheel(story, { pick: i => this.choose(i), open: on => this.show(on), off: () => this.scuffle.on });
    stop.addEventListener('click', () => this.enough());
  }

  /// The one whose body is taken, if any; and the key by which the rest of the game holds them still.
  get partner() { return this.scuffle.now?.p || this.dancing?.with || null; }
  get key() { return this.partner?.key || null; }
  get busy() { return !!this.partner || !!this.dancing || this.scuffle.busy || this.song.on; }

  /// Their body: the one they already have, if they were just being let go.
  mate(p) { const id = this.story.folk.person(p).id, i = this.leaving.findIndex(o => o.p.id === id); return i < 0 ? new Partner(this.story, p) : this.leaving.splice(i, 1)[0].p; }

  /// Who is at hand: the one the button would speak to.
  whom() { const st = this.story, o = this.scuffle.now?.p.folk || st.near || st.other; return o && !o.till && o.kind !== 'procession' && o.x !== undefined && !o.m ? o : null; }

  /// What one may do now: [{ id, label, note, go }].
  menu() {
    const st = this.story, p = this.whom(), list = [];
    if (st.uproar?.loud) list.push({ id: 'sorry', label: 'Say sorry', word: 'Sorry', go: () => this.sorry() });
    if (p) {
      const who = st.folk.person(p), off = spared(who, { old: st.folk.aged(p), prays: who.live?.act === 'pray' });
      list.push({ id: 'invite', label: 'Dance together', word: 'Together', sway: true, go: () => this.invite(p) }, { id: 'court', label: 'Flirt', go: () => this.court(p) }, { id: 'wave', label: 'Say hello', word: 'Hello', go: () => this.wave(p) }, { id: 'shake', label: 'Shake hands', word: 'Shake', go: () => this.shake(p) });
      if (!off) list.push({ id: 'shove', label: 'Shove', hard: true, go: () => this.go(p, 'shove') }, { id: 'strike', label: 'Punch', word: 'Fight', hard: true, go: () => this.go(p, 'strike') });
    } else list.push({ id: 'wave', label: 'Wave', go: () => this.wave(null) });
    for (const [i, d] of DANCES.entries()) if (!d.close) list.push({ id: d.id, label: 'Dance: ' + d.name.toLowerCase(), word: d.name, sway: true, go: () => this.dance(i) });
    list.push({ id: 'sing', label: 'Sing', go: () => this.sing() });
    return list;
  }

  /// What the wheel holds now: at a table one eats, drinks and pays; anywhere else there is also everything one does with people.
  round() { return this.story.city?.table?.now ? needs(this.story) : ring(this.menu(), needs(this.story)); }

  show(on, sub = null) {
    this.open = !!on && !this.story.talking; this.sub = this.open ? sub : null; const box = $('story-moves'); if (!box) return;
    box.hidden = !this.open; $('story-dock').classList.toggle('open', this.open); $('story-say').hidden = !this.open; $('story-more').setAttribute('aria-expanded', String(this.open)); this.drawn = '';
    if (this.open) this.fill();
  }

  fill() {
    const list = this.sub || this.round(), key = list.map(o => `${o.id}${o.go ? '' : '-'}${o.note || ''}`).join(); this.list = list; if (key === this.drawn) return; this.drawn = key; this.wheel?.draw(list, this.sub ? 'Dance' : this.whom() ? 'With ' + this.named(this.whom()) : 'Actions');       // the words may be the same while it is somebody else one stands before
  }

  named(o) { return o.name || this.story.folk.person(o)?.name || 'them'; }

  /// One of the wheel's words: done, opened, or why not.
  choose(i) {
    const o = this.list?.[i]; if (!o) return; if (o.sub) { this.show(true, o.sub); return; } this.show(false);
    if (o.go) o.go(); else { this.story.toast(o.note, 2600); this.story.hand?.({ on: 'refuse' }); }
  }

  /// With a pad: the stick shows one, letting go of the button takes it.
  point(x, y) {
    if (!this.open || !this.wheel) return; const now = this.story.now, w = this.wheel; if (Math.hypot(x, y) < 0.5) { this.pushed = 0; return; } if (now < (this.pushed || 0)) return;
    this.pushed = now + 230; w.aim(stepped(w.spots.length, w.cols, w.at, x, y));
  }
  let() { if (!this.open) return; const at = this.wheel?.at ?? -1; if (at >= 0) this.choose(at); else this.show(false); }

  /// The keys that are this menu's; true when one of them was pressed.
  press(code, down = true) {
    const s = this.scuffle;
    if (s.on && code === 'KeyF') { s.shield = down; return true; }
    if (!down) return false;
    if (code === 'KeyF') { this.show(!this.open); return true; }
    if (code === 'KeyX' && this.busy) { this.enough(); return true; }
    const k = this.open && /^(?:Digit|Numpad)(\d)$/.exec(code), i = k ? (+k[1] + 9) % 10 : -1;
    if (this.list?.[i] && k) { this.choose(i); return true; }
    if (this.open && code === 'Escape') { this.show(!!this.sub); return true; }
    return false;
  }

  /// What the main button does and says while one is at something here; null when it is for the others.
  verb() { return this.song.on ? 'Sing!' : this.scuffle.on ? 'Punch' : this.scuffle.fallen ? 'Help them up' : this.dancing ? 'Stop dancing' : null; }
  main() { if (this.song.on) this.song.press(); else if (this.scuffle.on) this.scuffle.strike(); else if (this.scuffle.fallen) this.scuffle.help(); else if (this.dancing) this.enough(); }
  enough() { if (this.song.on) this.song.stop(); if (this.scuffle.now) this.scuffle.calm(); if (this.dancing) this.rest(); }

  /// Palms together, to everybody who is angry with one.
  sorry() {
    const st = this.story, near = [...st.uproar.of.values()].filter(r => !r.goes).sort((a, b) => Math.hypot(a.x - st.s.x, a.z - st.s.z) - Math.hypot(b.x - st.s.x, b.z - st.s.z))[0]; if (!near) return;
    st.heading = Math.atan2(near.x - st.s.x, -(near.z - st.s.z)); st.act?.('greet', null); if (!st.uproar.soothe()) st.toast?.('They need a moment.', 2200); if (st.lives?.people.some(p => p.id === near.id)) st.bonds?.touch(near.id, 'sorry');
  }

  wave(p) { const st = this.story; if (!p) st.fauna?.beckon?.(); if (p) st.heading = Math.atan2(p.x - st.s.x, -(p.z - st.s.z)); st.waveUntil = st.now + 1400; const live = p && st.folk.person(p).live; if (live) { live.wave = st.now / 1000; st.bonds?.touch(live.id, 'greet', live.soul.name); } }

  /// One's hand held out: they take it, unless they are cross with one.
  shake(p) {
    const st = this.story, who = st.folk.person(p), mind = st.manners?.minds?.get(who.id); if (mind?.mood || (mind?.heat || 0) > 1.2 || st.uproar?.of?.has?.(who.id)) { st.toast?.(`${who.soul.name} keeps both hands to themselves.`, 2200); return; }
    if (st.handover?.begin(p) && who.live) st.bonds?.touch(who.live.id, 'greet', who.soul.name);
  }

  // ------------------------------------------------------------------------------ dancing

  /// A song, just like that, where one stands.
  sing() { const st = this.story; if (st.drunk?.held) return; if (st.drive?.temple(st.s.x, st.s.z) < 4) { st.toast?.('Not here: people whisper in this place.', 2600); return; } this.rest(false); this.song.begin(); }

  dance(i) { this.song.stop(); this.rest(false); this.style = i; this.dancing = { id: DANCES[i].id, since: this.story.now, with: null }; }

  invite(p, fond = false) {
    const st = this.story, who = st.folk.person(p), regard = st.bonds?.regard(who.id) ?? 0, busy = who.live && (who.live.act === 'pray' || !!who.live.carries || who.live.plan?.act === 'serve') || p.kind === 'procession';
    if (st.drunk?.held) return;
    st.heading = Math.atan2(who.x - st.s.x, -(who.z - st.s.z));
    const yes = fond || willing({ soul: who.soul, id: who.id, regard, mood: who.live?.mood ?? 0.2, evening: st.sky === 'evening', busy, charm: st.talents?.of('charm', 0) ?? 0 });
    if (!yes) { this.word(p, who, pick(NO, this.dice)); st.bonds?.touch(who.id, 'greet', who.soul.name); return; }
    this.rest(false);
    const w = this.mate(p), near = fond || regard > 14 && own(who.id, 9) > 0.35, id = near ? (own(who.id, 3) > 0.5 ? 'latin' : 'slow') : ['groove', 'joged', 'club'][Math.floor(own(who.id, 3) * 3)];
    w.say(pick(YES, this.dice)); this.dancing = { id, since: st.now, with: w, gap: near ? 0.66 : 1.3 };
    st.bonds?.touch(who.id, 'dance', who.soul.name);
  }

  word(p, who, text) { const st = this.story; if (who.live) who.live.say(text, st.now, 2600); else if (who.npc) st.toast?.(`${who.npc.name}: “${text}”`, 2600); else st.toast?.(`“${text}”`, 2600); }

  /// The dance ends; the other thanks one and goes back to what they did.
  rest(thanks = true) { const d = this.dancing; this.dancing = null; if (d?.with) { if (thanks) { d.with.say(pick(DONE, this.dice)); this.leaving.push({ p: d.with, how: 'glad', t: 0 }); } else d.with.free(); } }

  // ------------------------------------------------------------------------------ courting

  /// A word that says more than hello: what they answer is theirs to say (hearts.js, by way of parley.js).
  court(p) {
    const st = this.story;
    st.heading = Math.atan2(p.x - st.s.x, -(p.z - st.s.z));
    st.folk.meet(st.folk.scene(p));
    st.render(p.kind ? st.folk.as(p) : p, st.folk.say(p, 'I like you.'));
  }

  /// They like one: what one may propose then.
  after(p) {
    const st = this.story, close = go => () => { st.close(); go(); return KEEP; };
    return [{ label: 'Shall we dance?', go: close(() => this.invite(p, true)) }, { label: 'Shall we go for a drink?', go: () => st.folk.heard(p, st.folk.scene(p), drink(st.folk.scene(p))) }, { label: 'Tell me about your day', go: () => st.folk.say(p, 'How was your day?') }, { label: 'See you soon', go: () => st.folk.say(p, 'See you soon') }];
  }

  // ------------------------------------------------------------------------------ a quarrel

  go(p, kind) {
    const st = this.story;
    if (st.drive?.temple(st.s.x, st.s.z) < 8) { st.toast?.('Not here: this is a sacred place.', 2600); return; }
    if (st.stage?.company?.procession.some(w => w.at && Math.hypot(w.at.x - p.x, w.at.z - p.z) < 26)) { st.toast?.('Not in front of a procession. It can wait.', 2600); return; }
    if (this.dancing) this.rest(false); this.song.stop();
    if (this.scuffle.now?.p.id !== st.folk.person(p).id) this.scuffle.meet(this.mate(p));
    st.heading = Math.atan2(this.scuffle.now.p.x - st.s.x, -(this.scuffle.now.p.z - st.s.z));
    if (kind === 'shove') this.scuffle.act('shove'); else this.scuffle.strike();
  }

  // ------------------------------------------------------------------------------ each frame

  step(dt) {
    const st = this.story, d = this.dancing; let busy = this.scuffle.step(dt);
    if (this.song.on && (st.drive?.riding || st.drunk?.held || st.talking || st.swim || this.scuffle.now || st.city?.held || this.song.now.mic && st.moving && this.song.now.t > 0.5)) this.song.stop();
    if (this.song.step(dt)) busy = true;
    if (d) {
      const pushed = st.moving && !d.with || st.drive?.riding || st.drunk?.held || st.talking, t = (st.now - d.since) / 1000;
      if (pushed) this.rest(!!d.with); else {
        busy = true;
        if (d.with) {
          const w = d.with, dx = st.s.x - w.x, dz = st.s.z - w.z, l = Math.hypot(dx, dz) || 1, face = Math.atan2(dx, -dz);
          if (l > 5 || t > LASTS) this.rest(); else { if (!(l > d.gap + 0.18 && w.go(face, Math.min(1.2, (l - d.gap) * 2.2), dt)) && l < d.gap + 1.2) { w.turn(face, dt * 4); w.show('dance', beat(d.id, st.now / 1000) + Math.PI, { dance: d.id, smile: 0.75 }); } if (l < 0.5) w.go(face + Math.PI, 0.6, dt, false); }
        }
        const n = Math.floor(beat(d.id, st.now / 1000) / Math.PI * 2); if (n !== d.n) { d.n = n; st.sound?.play(n % 4 === 0 ? 'drum' : n % 4 === 2 ? 'clap' : 'shaker', 0, 1); }
      }
    }
    if (this.leaving.length) { this.leaving = this.leaving.filter(o => !this.goes(o, dt)); busy = true; }
    this.partner?.sync();
    const p = this.scuffle.on ? this.scuffle.now?.p : this.dancing?.with; if (p && !st.moving) { const a = Math.atan2(p.x - st.s.x, -(p.z - st.s.z)) - st.heading; st.heading += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 9); }
    this.frame(dt);
    if (this.open) { if (st.talking || this.scuffle.on) this.show(false); else this.fill(); }
    this.ui();
    return busy;
  }

  /// Both of them in the picture, on a narrow screen too: the camera looks between them from a little nearer, and comes round
  /// by itself to where neither hides the other, on the side that is free, unless one has just turned it oneself.
  frame(dt) {
    const st = this.story, p = this.partner, aim = this.aim, dx = p ? p.x - st.s.x : 0, dz = p ? p.z - st.s.z : 0, far = Math.hypot(dx, dz), two = far > 0.2 && far < 3, by = Math.min(1, dt * 4);
    aim[0] += (two ? dx / 2 - aim[0] : -aim[0]) * by; aim[1] += (two ? dz / 2 - aim[1] : -aim[1]) * by; this.close += ((two ? 1 : 0) - this.close) * Math.min(1, dt * 2.5);
    if (!two) { this.side = 0; return; }
    if (!st.cam || st.now - (st.draggedAt ?? -1e9) < 4000) return;
    const to = Math.atan2(dx, -dz), turned = v => Math.atan2(Math.sin(v), Math.cos(v)), off = turned(st.cam.yaw - to);
    this.side ||= this.clear([[st.s.x, st.s.z], [p.x, p.z]], to, off);
    const short = turned(this.side - off); if (Math.abs(short) > 0.12) st.cam.yaw += clamp(short * 2.2, -1.7, 1.7) * dt;
  }

  /// The angle to look at the two from: neither a wall, a trunk nor a post before either of them, and not far to turn (`off`).
  clear(two, to, off) {
    const { w, obstacles } = this.story, x = (two[0][0] + two[1][0]) / 2, z = (two[0][1] + two[1][1]) / 2, y = (w?.ground?.(x, z) ?? 0) + 1.3; let best = null;
    for (const side of [0.7, -0.7, 0.5, -0.5, 0.95, -0.95, 1.2, -1.2]) {
      const yaw = to + side, ex = x - Math.sin(yaw) * 4.6, ez = z + Math.cos(yaw) * 4.6; let hidden = 0;
      for (const [bx, bz] of two) for (let f = 0.1; f <= 1; f += 0.05) { const at = [bx + (ex - bx) * f, y + 1.2 * f, bz + (ez - bz) * f]; if (w?.inside?.(...at)) { hidden += 1.5 - f; break; } if (obstacles?.inside?.(...at)) { hidden += 1; break; } }
      const cost = hidden * 3 + Math.abs(Math.abs(side) - 0.7) + 0.2 * Math.abs(Math.atan2(Math.sin(side - off), Math.cos(side - off)));
      if (!best || cost < best.cost) best = { side, cost };
    }
    return best.side;
  }

  /// Somebody one is done with, on their way; true when they are let go.
  goes(o, dt) {
    const { p } = o; o.t += dt;
    if (o.how === 'glad') { if (o.t < 1.4) { p.show('laugh', o.t); p.sync(); return false; } o.how = 'leave'; o.t = 0; }
    if (o.how === 'flee') { const on = o.t < 5 && p.away(dt, this.story.s, 4.2); p.sync(); if (on) return false; o.how = 'leave'; o.t = 0; }
    const home = p.home(dt, o.t); p.sync(); if (home) p.free();
    return home;
  }

  ui() {
    const more = $('story-more'); if (!more) return;
    const st = this.story, off = st.talking || st.drive?.riding || (st.city?.held && !st.city.table?.now) || st.play?.now || st.drunk?.held || st.body?.pause, mode = this.scuffle.on ? 'shield' : 'more';
    more.hidden = !!off; if (more.dataset.mode !== mode) { more.dataset.mode = mode; more.setAttribute('aria-label', mode === 'shield' ? 'Guard (F, hold)' : 'What to do: wave, eat, drink, pay, dance, fight… (F)'); more.title = more.getAttribute('aria-label'); }
    $('story-stop').hidden = !this.scuffle.on && !this.song.on;
    if (off && this.open) this.show(false);
  }

  /// One's own body, over standing or walking.
  body(moves) {
    const b = this.scuffle.body(!moves); if (b) return { ...b, clip: 'idle', hold: null, smile: 0 };
    if (this.dancing && !moves) return { state: 'dance', clip: 'idle', dance: this.dancing.id, phase: beat(this.dancing.id, this.story.now / 1000), hold: null, smile: 0.75, gaze: this.dancing.with };
    if (this.song.on && !moves) return this.song.body();
    return null;
  }

  /// Five kulkul: the pecalang come, if there is a way for them to; `done` once they have parted the two.
  guards(done) {
    const st = this.story, s = st.s, back = st.cam?.yaw ?? st.heading; if (this.scuffle.guards) return true;
    for (const r of [17, 13, 9]) for (const a of [2.6, -2.6, 3.14, 2, -2, 1.3, -1.3, 0.7, -0.7, 0]) { const x = s.x + Math.sin(back + a) * r, z = s.z - Math.cos(back + a) * r; if (st.open(x, z) && st.open(x + 0.9, z + 0.4)) { this.scuffle.call([x, z], done); return true; } }
    return false;
  }

  /// Puts whoever is taken where they are now, among the lists of all the crew is to draw; returns the pecalang.
  cast(lists) {
    const st = this.story, taken = [this.partner, ...this.leaving.map(o => o.p)].filter(Boolean), you = { x: st.s.x, z: st.s.z }, t = st.now / 1000;
    for (const p of taken) p.sync();                       // whoever moves them has just put them back
    if (taken.length) for (const list of lists) for (const a of list) { const p = a.npc && taken.find(q => q.npc === a.npc); if (p) Object.assign(a, p.cast(a, you)); }
    const come = []; for (const [i, g] of (this.scuffle.guards?.men || []).entries()) come.push({ npc: this.guard(i), x: g.x, z: g.z, heading: g.heading, state: g.state, phase: g.phase, pace: g.pace || 1, t: t + i, gaze: g.state === 'walk' || g.state === 'run' ? null : you });
    return come;
  }

  /// The village's guards: checked cloth round the hips, a black shirt and a head cloth.
  guard(i) { return (this.men ||= [])[i] ||= { id: 'pecalang' + i, stranger: false, tone: { role: 'passer', local: true, body: 'man', skin: i ? 'medium' : 'deep', hair: 'short', hairColor: '#17100d', topKind: 'shirt', top: '#1d1d20', bottomKind: 'sarong', bottom: '#2a2a2e', pattern: 'poleng', accent: '#c8553d', saput: true, gear: 'udeng', town: this.story.town.id, trade: 'pecalang', tall: i ? 1.0 : 1.03, slim: i ? 1.1 : 1.0 } }; }

  voices() {
    const st = this.story, out = [], p = this.partner, g = this.scuffle.guards, praise = this.song.voice(); if (praise) out.push(praise);
    if (p && !p.live && p.words && st.now < p.words.until) out.push({ x: p.x, z: p.z, text: p.words.text });
    if (g?.told && g.t - g.told < 4) out.push({ x: g.men[0].x, z: g.men[0].z, text: g.words });
    return out;
  }

  reset() { this.scuffle.reset(); this.song.reset(); this.rest(false); this.leaving = []; this.show(false); }
}
