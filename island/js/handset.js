// Island Story: the phone one takes out of one's pocket: a case, a glass, a lock screen, a home screen and its applications. It
// is a page of the drawer like the others (drawer.js) but brings its own shell, so whatever asks whether the phone is out
// still gets its answer. Who is on it and what they say is contacts.js; the rides, the meals, the errands and the scooter are
// those of city.js; the drawings are handset-art.js.

import { APPS, DOCK, GRID, PAPERS, ago, icon, paper, pawukon, sign, timeOf } from './handset-art.js';
import { CHIPS } from './phone-words.js';
import { Contacts, STEP } from './contacts.js';
import { BANDS, band } from './bonds.js';
import { rp } from './economy.js';
import { totals, LABELS } from './wallet.js';
import { lasting } from './streets.js';
import { esc } from './drawer.js';
import { giftsOf } from './talents.js';
import { hands } from './shell.js';
import { needs, picture } from './actions.js';

const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/// The pictures one has taken, and the faces of those one has met, kept beside the save: small ones, and not too many.
const ROLL_KEY = 'mc-story-photos', FACE_KEY = 'mc-story-faces', ROLL = 12, FACES = 40, AWAKE = 90000;
/// Of the same blood, whatever the word for it.
const KINSHIP = /^(your (mother|father|big brother|sister)|cousin)/i;
const SUMS = [20000, 50000, 100000, 200000, 500000], KINFACE = 'assets/portraits/kin/';
const act = (what, v, inner, cls = '', more = '') => `<button data-do="${what}" data-v="${esc(v)}" class="${cls}" ${more}>${inner}</button>`;
const SKY = { dawn: ['First light', 25, 'The sea is at its flattest'], day: ['Sunny spells', 31, 'Shade between eleven and three'], golden: ['Golden hour', 29, 'The best light of the day'], evening: ['Clear night', 26, 'Warm stones, and crickets'] };

export class Handset {
  constructor(city) {
    this.city = city; this.story = city.story; this.contacts = new Contacts(this.story);
    Object.assign(this, { app: 'home', arg: null, trail: [], locked: false, sheet: null, shot: null, glimpse: null, selfie: false, seenAt: -1e9, drawn: {}, page: null });
    this.contacts.changed = () => this.touch(); this.contacts.arrived = (key, e) => this.arrives(key, e); this.contacts.rings = call => this.rung(call);
  }

  get el() { return $('story-handset'); }
  get open() { return !!this.page && this.city.drawer.page === this.page; }
  get store() { return this.story.w.store; }
  get hour() { return this.story.hour || 'day'; }
  get hero() { return this.contacts.me; }
  get tint() { return giftsOf(this.hero).tint; }
  get eco() { return this.story.bazaar.eco; }

  // ------------------------------------------------------------------------------ the shell

  bind() {
    const el = this.el; if (!el) return;
    el.innerHTML = `<div class="ph-case"><button class="ph-away" data-do="away" aria-label="Put the phone away">${sign('x')}<span>Put away</span></button><i class="ph-key a"></i><i class="ph-key b"></i><i class="ph-key c"></i><i class="ph-key d"></i>
      <div class="ph-glass"><div class="ph-paper"></div><div class="ph-page"><div class="ph-nav"></div><div class="ph-body"></div><div class="ph-tray"></div><form class="ph-foot"></form></div><div class="ph-sheet" hidden></div><div class="ph-lock" hidden></div><div class="ph-call" hidden></div>
      <header class="ph-bar"><b></b><span><svg viewBox="0 0 20 14" class="bars"><path d="M1 10h3v4H1zM6 7h3v7H6zM11 4h3v10h-3zM16 0h3v14h-3z"/></svg><em>5G</em><svg viewBox="0 0 30 14" class="cell"><rect x="0.700" y="0.700" width="24.600" height="12.600" rx="4" fill="none" stroke="currentColor" stroke-opacity="0.450" stroke-width="1.400"/><rect class="full" x="2.800" y="2.800" width="20.400" height="8.400" rx="2.200"/><path d="M27 4.700v4.600c1.300-.3 1.900-1.200 1.900-2.300S28.300 5 27 4.700z" opacity="0.450"/></svg></span></header>
      <button class="ph-pill" data-do="pill" aria-label="What is going on"></button><button class="ph-banner" data-do="banner" hidden></button><button class="ph-home" data-do="home" aria-label="Home screen"><i></i></button></div></div>`;
    for (const k of ['paper', 'page', 'nav', 'body', 'tray', 'foot', 'sheet', 'lock', 'call', 'pill', 'banner', 'glass']) this['$' + k] = el.querySelector('.ph-' + k);
    this.$clock = el.querySelector('.ph-bar b'); this.$full = el.querySelector('.full');
    el.addEventListener('click', event => {
      if (event.target === el) { this.city.drawer.hide(); return; }
      const b = event.target.closest('[data-do]'); if (!b || b.disabled || !this.open) return;
      event.preventDefault(); if (this.swept) { this.swept = false; return; } this.on(b.dataset.do, b.dataset.v);
    });
    this.$body.addEventListener('scroll', () => this.$glass.toggleAttribute('data-low', this.$body.scrollTop > 30), { passive: true });      // the small title takes over from the large one
    this.$foot.addEventListener('submit', event => { event.preventDefault(); this.say(); });
    el.addEventListener('keydown', event => { if (event.target.matches('input') && event.code !== 'Escape') event.stopPropagation(); });
    this.sweeps();
    $('story-banner')?.addEventListener('click', event => { const b = event.target.closest('[data-do]')?.dataset.do; this.answer(b); });
  }

  /// A finger that slides up from the bar goes home, or opens the lock; over the picture it turns the camera.
  sweeps() {
    let from = null; const el = this.$glass;
    el.addEventListener('pointerdown', event => { const r = el.getBoundingClientRect(), low = event.clientY > r.bottom - r.height * 0.06; this.swept = false; if (this.locked || low || this.app === 'camera' && !event.target.closest('button')) { from = { x: event.clientX, y: event.clientY, low, r }; } });
    el.addEventListener('pointermove', event => {
      if (!from) return; const dx = event.clientX - from.x, dy = event.clientY - from.y;
      if (!from.held) { if (Math.hypot(dx, dy) < 6) return; from.held = true; el.setPointerCapture?.(event.pointerId); }      // only once it slides: held sooner, a plain press would never reach the button
      if (this.app === 'camera' && !from.low && !this.locked) { this.story.look?.(-dx * 0.005, dy * 0.004); from.x = event.clientX; from.y = event.clientY; this.story.w.redraw(); return; }
      if (this.locked) this.$lock.style.transform = `translateY(${Math.min(0, dy)}px)`;
    });
    const up = event => {
      if (!from) return; const dy = event.clientY - from.y, { low, r } = from; from = null; this.$lock.style.transform = '';
      if (dy < -r.height * 0.07 && (this.locked || low)) { this.swept = true; setTimeout(() => { this.swept = false; }, 0); if (this.locked) this.unlock(); else this.go('home'); }
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { from = null; this.$lock.style.transform = ''; });
  }

  /// Takes it out of the pocket, on `app` or where one left it: locked when it has not been looked at for a while.
  take(app = null, arg = null) {
    const now = this.story.now, old = now - this.seenAt > AWAKE;
    this.sheet = null; this.contacts.begin();
    if (app) { this.trail = []; this.app = app; this.arg = arg; this.locked = false; } else if (this.contacts.call) this.locked = false; else if (old) { this.app = 'home'; this.arg = null; this.trail = []; this.locked = !this.still; this.wakes = now + 1750; } else this.locked = false;
    this.lens(this.app === 'camera'); this.contacts.read(this.app === 'chat' ? this.arg : null);
    this.page = this.make(); this.city.drawer.show(this.page);
  }
  /// The line that is chosen, brought into view.
  reveal() { const on = this.$body.querySelector('.on'); on?.scrollIntoView?.({ block: 'center' }); }
  get still() { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; }

  /// The page of the drawer this is: what city.js knew of the phone before it had a glass.
  make() {
    const { city } = this, self = this, page = {
      id: 'phone', shell: this, to: null, title: () => (this.app === 'home' ? 'Phone' : APPS[this.app]?.[0] || 'Phone'),
      get tab() { return self.app; }, set tab(v) { self.app = v; },
      body: () => '', on: (what, v) => this.on(what, v), pose: () => this.pose(), closed: () => this.pocket(),
    };
    page.city = city; return page;
  }
  rise() { this.el.hidden = false; this.drawn = {}; this.draw(); requestAnimationFrame(() => this.el.classList.add('up')); this.sound('unlock'); this.$glass.focus?.({ preventScroll: true }); }
  fall() { this.el.classList.remove('up'); this.el.hidden = true; }
  /// Back in the pocket: a call ends, the camera gives the eyes back.
  pocket() { this.page = null; this.seenAt = this.story.now; this.lens(false); this.contacts.read(null); if (this.contacts.call?.state === 'talks' || this.contacts.call?.ours) this.contacts.hang(); this.badge(); }

  sound(name, freq = 0) { this.story.sound?.play?.(name, freq); }
  touch() { this.stale = true; this.badge(); if (this.open && !this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; if (this.open) this.draw(); }); }
  badge() { const b = $('story-phone'); if (!b) return; const n = this.contacts.unread; let i = b.querySelector('b'); if (!i) { i = document.createElement('b'); b.append(i); } i.textContent = n > 9 ? '9+' : n || ''; i.hidden = !n; b.setAttribute('aria-label', n ? `Phone, ${n} unread` : 'Phone'); }

  // ------------------------------------------------------------------------------ where one is on it

  go(app, arg = null, back = false) {
    if (app === 'map') { this.city.drawer.hide(); this.story.atlas.show(true); return; }
    if (this.app === app && this.arg === arg && !this.sheet) return;
    if (!back && app !== 'home' && this.app !== 'home') this.trail.push([this.app, this.arg]); if (app === 'home') this.trail = [];
    this.lens(app === 'camera'); this.sheet = null; this.app = app; this.arg = arg; this.contacts.read(app === 'chat' ? arg : null);
    this.$glass.dataset.move = app === 'home' ? 'shut' : back ? 'back' : 'in'; this.$body.scrollTop = 0; this.drawn = {}; this.draw(); if (app !== 'chat') this.$body.scrollTop = 0;
    setTimeout(() => { delete this.$glass.dataset.move; }, 320);
  }
  back() { const [app, arg] = this.trail.pop() || ['home', null]; this.go(app, arg, true); }
  unlock() { this.locked = false; this.$lock.classList.add('gone'); setTimeout(() => { this.$lock.hidden = true; this.$lock.classList.remove('gone'); }, this.still ? 0 : 340); this.draw(); }

  /// Everything one may press.
  on(what, v) {
    const c = this.contacts, st = this.story, { city } = this;
    if (what === 'away') { city.drawer.hide(); return; }
    if (this.locked) { if (what === 'note') { this.unlock(); this.go('chat', v); } else if (what === 'app') { this.unlock(); this.go(v); } else if (what === 'hush') { c.s.quiet = !c.s.quiet; this.draw(); } else this.unlock(); return; }
    const does = {
      home: () => (this.sheet ? this.lay(null) : this.app === 'home' ? city.drawer.hide() : this.go('home')), back: () => this.back(), app: () => this.go(v), chat: () => this.go('chat', v), person: () => this.go('person', v), pill: () => this.pilled(), banner: () => { const g = this.glimpse; this.glimpse = null; if (g?.key) this.go('chat', g.key); },
      chip: () => { const [id, text] = JSON.parse(v); if (id === 'money') this.lay({ kind: 'money', key: this.arg }); else { c.write(this.arg, text); this.sound('sent'); this.low = true; this.draw(); } }, more: () => { this.extras = !this.extras; this.draw(); },
      money: () => this.lay({ kind: 'money', key: v || this.arg, sum: 50000 }), sum: () => { this.sheet.sum = clamp((this.sheet.sum || 50000) + Number(v), STEP, 2000000); this.draw(); }, set: () => { this.sheet.sum = Number(v); this.draw(); }, shut: () => this.lay(null),
      askit: () => { const { key, sum } = this.sheet; this.lay(null); c.ask(key, sum); if (this.app !== 'chat') this.go('chat', key); this.sound('sent'); this.low = true; }, sendit: () => { const { key, sum } = this.sheet; if (c.send(key, sum)) { this.lay(null); this.sound('coin'); if (this.app !== 'chat') this.go('chat', key); this.low = true; } },
      repay: () => { if (c.repay(v)) this.sound('coin'); }, yes: () => { if (c.settle(v, true)) this.sound('coin'); this.low = true; }, no: () => { c.settle(v, false); this.low = true; }, who: () => this.lay({ kind: 'who', then: v }), pick: () => { const { then } = this.sheet; if (then === 'pic') { c.show(v, this.arg, !!this.roll.find(p => p.id === this.arg)?.self); this.lay(null); this.go('chat', v); this.low = true; } else if (then === 'write') { this.lay(null); this.go('chat', v); } else this.lay({ kind: 'money', key: v, sum: 50000 }); },
      ring: () => { if (c.ring(v)) this.sound('dial'); this.draw(); }, take: () => { c.accept(); this.sound('unlock'); }, hang: () => { c.hang(); this.sound('hang'); this.draw(); }, tell: () => { const [id, text] = JSON.parse(v); c.tell(id, text, 100000); }, rescue: () => this.rescue(),
      pin: () => { const [x, z, title] = JSON.parse(v); city.pin(x, z, title); st.toast(`${title}: on your map`, 2400); }, find: () => this.find(v), cash: () => { const t = st.bazaar.till; if (t) { city.pin(t.x, t.z, 'The cash machine'); city.drawer.hide(); st.toast('The cash machine is on your map', 2200); } else st.toast('No cash machine around here', 2200); }, payin: () => { const got = this.eco.deposit(this.eco.s.rp); if (got) { this.sound('coin'); st.bazaar.after?.(); this.draw(); } },
      shoot: () => this.shoot(), flip: () => { this.selfie = !this.selfie; this.lens(true); this.draw(); }, photo: () => this.go('photo', v), bin: () => { this.roll = this.roll.filter(p => p.id !== this.arg); this.keep(); this.back(); }, save: () => this.export(), album: () => this.go('photos'),
      paper: () => { c.s.paper = v; this.drawn.paper = null; this.draw(); st.save?.(); }, hush: () => { c.s.quiet = !c.s.quiet; this.draw(); st.save?.(); }, mute: () => { st.sound.mute(!st.sound.muted); st.w.store.set('mc-story-mute', st.sound.muted ? '1' : '0'); this.draw(); }, mood: () => { st.cycleMood(); this.drawn.paper = null; this.draw(); }, calm: () => { st.drunk.setCalm(!st.drunk.calm); this.draw(); },
      see: () => this.see(+v), deed: () => this.deed(+v), clear: () => st.notices.clear(), body: () => { city.drawer.hide(); st.body.toggle(); }, goal: () => { const t = st.target?.(); if (t) { city.pin(t.x, t.z, st.quest().title); city.drawer.hide(); } },
    }[what];
    if (does) { does(); if (this.open && !['app', 'home', 'back'].includes(what)) this.draw(); } else city.tap(this.page, what, v);
  }
  lay(sheet) { this.sheet = sheet; this.drawn.sheet = null; if (this.open) this.draw(); }
  say() { const i = this.$foot.querySelector('input'), text = i?.value.trim(); if (!text || this.app !== 'chat') return; i.value = ''; this.contacts.write(this.arg, text); this.sound('sent'); this.low = true; this.draw(); }

  // ------------------------------------------------------------------------------ drawing it

  /// Writes a part again when what it says has changed, and only then: what one is typing stays where it is.
  put(part, html) { if (this.drawn[part] === html) return false; this.drawn[part] = html; this['$' + part].innerHTML = html; return true; }

  draw() {
    if (!this.open || !this.$glass) return;
    const g = this.$glass, late = this.hour === 'evening', s = this.screen(), c = this.contacts, at = document.activeElement?.closest?.('#story-handset [data-do]'), kept = at && [at.dataset.do, at.dataset.v];
    Object.assign(g.dataset, { look: s.dark || late ? 'dark' : 'light', app: this.app }); g.style.setProperty('--tint', this.tint); this.el.dataset.app = this.app; g.classList.toggle('bare', this.app === 'camera');
    this.put('paper', paper(c.s.paper || 'volcano', this.hour, this.tint));
    const top = this.$body.scrollTop; this.put('nav', s.nav || ''); const fresh = this.put('body', s.body || ''); this.put('tray', s.tray || ''); if (this.put('foot', s.foot || '')) this.$foot.hidden = !s.foot; this.$nav.hidden = !s.nav; this.$tray.hidden = !s.tray;
    if (this.app === 'chat') { if (fresh) { this.$body.scrollTop = this.$body.scrollHeight; this.low = false; } } else if (fresh) this.$body.scrollTop = top;
    const sheet = this.sheetBody(); this.put('sheet', sheet); this.$sheet.hidden = !sheet;
    if (this.locked) { this.put('lock', this.lockBody()); this.$lock.hidden = false; } else if (!this.$lock.classList.contains('gone')) this.$lock.hidden = true;
    const call = this.callBody(); this.put('call', call); this.$call.hidden = !call; this.beat();
    if (kept && !document.activeElement?.closest?.('#story-handset')) [...this.el.querySelectorAll('[data-do]')].find(b => b.dataset.do === kept[0] && b.dataset.v === kept[1])?.focus({ preventScroll: true });
  }

  /// What goes by itself: the time, the pill, a message that has just come.
  beat() {
    const t = timeOf(this.hour, this.contacts.clock); if (this.$clock.textContent !== t) this.$clock.textContent = t;
    const full = 100 - Math.floor(this.contacts.clock / 90) % 72; this.$full.setAttribute('width', (20.4 * full / 100).toFixed(1));
    const p = this.pillBody(); this.put('pill', p?.html || ''); this.$pill.dataset.size = p?.size || '';
    const g = this.glimpse && this.story.now < this.glimpse.until && !(this.app === 'chat' && this.arg === this.glimpse.key) ? this.glimpse : null; this.put('banner', g ? g.html : ''); this.$banner.hidden = !g;
  }

  face(c, cls = '') {
    const shot = c.kin ? null : this.faces[c.key], src = c.kin ? KINFACE + c.key.replace('.', '-') + '.webp' : shot;
    return `<span class="ph-face ${cls}" style="--a:${c.tint[0]};--b:${c.tint[1]}"><i>${esc(c.name.replace(/^(Pak|Bu|Ibu|Bli|Mbak|Mas|Guru|Cak|Old) (?=.)/, '').charAt(0))}</i>${src ? `<img src="${src}" alt="" draggable="false" onerror="this.remove()">` : ''}</span>`;
  }
  head(title, { back = true, right = '', mid = '' } = {}) { return `${back ? act('back', '', sign('back'), 'round', 'aria-label="Back"') : '<span class="round none"></span>'}${mid || `<b>${esc(title)}</b>`}<span class="right">${right || '<span class="round none"></span>'}</span>`; }

  screen() { const f = this['on_' + this.app]; return f ? f.call(this) : this.on_home(); }

  on_home() {
    const c = this.contacts, st = this.story, q = st.quest?.(), day = new Date(), p = pawukon(day), [n, feast, what] = p.next, sky = SKY[this.hour], count = { alerts: st.notices.live.filter(n => n.level > 0).length, messages: c.unread, phone: c.s.calls.at(-1)?.[1] === 'miss' && c.s.calls.length !== this.callsSeen ? 1 : 0 };
    const app = id => act('app', id, `<span>${icon(id)}${count[id] ? `<em>${count[id]}</em>` : ''}</span><small>${APPS[id][0]}</small>`, 'ph-app');
    return { body: `<div class="ph-widgets"><button class="ph-widget cal" data-do="app" data-v="weather"><small>${day.toLocaleDateString('en-GB', { weekday: 'long' })}</small><strong>${day.getDate()}</strong><span>${p.day}<br>${p.wuku}</span><em>${n ? `${feast} in ${n} day${n > 1 ? 's' : ''}` : `${feast}: ${what}`}</em></button>
      <button class="ph-widget next" data-do="app" data-v="${q ? 'errands' : 'weather'}"><small>${q ? 'Your story' : esc(st.town.name)}</small><b>${esc(q ? q.title : sky[0])}</b><span>${esc(q ? q.steps[st.s.step]?.text || '' : sky[2])}</span></button></div>
      <div class="ph-grid">${GRID.filter(id => this.has(id)).map(app).join('')}</div>`, tray: '<i class="ph-dots"><u></u></i>', foot: `<div class="ph-dock">${DOCK.map(id => app(id).replace(/<small>.*?<\/small>/, '')).join('')}</div>` };
  }
  /// Whether an application has anything to do in this town.
  has(id) { const { town } = this.story; return id === 'eat' ? !!town.eats : id === 'work' ? !!town.errands?.length : id === 'moto' ? !!(town.garage || this.city.s.moto) : true; }

  // ---- messages

  preview(e) { return e[3] === 'in' ? `Sent you ${rp(e[4])}` : e[3] === 'out' || e[3] === 'sent' ? `You sent ${rp(e[4])}` : e[3] === 'ask' ? `Asks you for ${rp(e[4])}` : e[3] === 'pin' ? 'Shared a place' : e[3] === 'pic' ? 'You sent a photo' : (e[0] ? 'You: ' : '') + e[1]; }
  on_messages() {
    const c = this.contacts, list = c.threads(), { fresh, log } = c.s;
    return { nav: this.head('', { back: false, right: act('who', 'write', sign('pen'), 'round', 'aria-label="New message"') }), body: `<h2>Messages</h2><ul class="ph-list">${list.map(p => { const e = log[p.key].at(-1), n = fresh[p.key]; return `<li>${act('chat', p.key, `<u class="${n ? 'on' : ''}"></u>${this.face(p)}<p><b>${esc(p.name)}</b><span>${c.typing(p.key) ? '<i class="typing">writing…</i>' : esc(this.preview(e))}</span></p><time>${ago(c.clock - e[2])}</time>`)}</li>`; }).join('') || '<li class="none">Nobody has written yet. Be the first.</li>'}</ul>` };
  }
  on_chat() {
    const c = this.contacts, p = c.card(this.arg); if (!p) return this.on_messages();
    const log = c.s.log[p.key] || [], lines = log.map((e, i) => {
      const [mine, text, when, kind, more] = e, last = log[i + 1]?.[0] !== mine || log[i + 1]?.[3], first = !i || when - log[i - 1][2] > 300, side = mine || kind === 'out' || kind === 'sent' && false ? 'me' : 'them', stamp = first ? `<time>${ago(c.clock - when) === 'now' ? 'Now' : ago(c.clock - when)}</time>` : '';
      const card = kind === 'in' || kind === 'out' ? `<div class="ph-cash ${side}"><small>${kind === 'in' ? 'Received' : 'Sent'}</small><strong>${rp(more)}</strong><span>${esc(text === 'Sent' ? 'From your account' : text === 'Paid back' ? 'Paid back' : 'On your account')}</span></div>`
        : kind === 'ask' ? `<div class="ph-cash them ask"><small>${esc(p.name)} asks for</small><strong>${rp(more)}</strong><div>${act('no', p.key, 'Not now')}${act('yes', p.key, 'Send it', 'main')}</div></div>` : kind === 'sent' || kind === 'past' ? `<div class="ph-cash them done"><small>${kind === 'sent' ? 'You sent' : 'You said no'}</small><strong>${rp(more)}</strong></div>`
        : kind === 'pin' ? `<div class="ph-place them">${act('pin', JSON.stringify(more), `<i>${sign('find')}</i><b>${esc(more[2])}</b><span>Put it on my map</span>`)}</div>` : kind === 'pic' ? `<div class="ph-pic me">${this.picture(more)}</div>` : `<p class="bub ${side}${last ? ' tail' : ''}">${esc(text)}</p>`;
      return stamp + card;
    }).join(''), debt = c.owes(p.key);
    return {
      nav: `${act('back', '', sign('back'), 'round', 'aria-label="Back"')}${act('person', p.key, `${this.face(p)}<b>${esc(p.name)} ${sign('next')}</b>`, 'ph-who')}<span class="right">${act('ring', p.key, sign('call'), 'round', `aria-label="Call ${esc(p.name)}"`)}</span>`,
      body: `<div class="ph-chat">${lines || `<p class="ph-empty">${esc(p.role)}. Say hello.</p>`}${c.typing(p.key) ? '<p class="bub them tail dots"><i></i><i></i><i></i></p>' : ''}</div>`,
      tray: this.extras ? `<div class="ph-extras">${act('money', p.key, `<i>${sign('pay')}</i>Money`)}${act('album', '', `<i>${sign('image')}</i>Photo`)}${act('find', p.key, `<i>${sign('find')}</i>Where?`)}${debt ? act('repay', p.key, `<i>${sign('check')}</i>Pay back`) : ''}</div>` : `<div class="ph-chips">${debt ? act('repay', p.key, `Pay back ${rp(debt)}`, 'hot') : act('chip', JSON.stringify(['money', '']), 'Ask for money', 'hot')}${c.chips(p.key).map(([id, text]) => act('chip', JSON.stringify([id, text]), esc(text))).join('')}</div>`,
      foot: `<button type="button" class="round" data-do="more" data-v="" aria-label="More">${sign('plus')}</button><input type="text" maxlength="280" autocomplete="off" spellcheck="false" enterkeyhint="send" placeholder="Message" aria-label="Message to ${esc(p.name)}"><button type="submit" class="round go" aria-label="Send">${sign('send')}</button>`,
    };
  }

  // ---- people and calls

  rows(list, what = 'person') { return list.map(p => `<li>${act(what, p.key, `${this.face(p)}<p><b>${esc(p.name)}</b><span>${esc(p.role)}</span></p>`)}</li>`).join(''); }
  on_contacts() {
    const all = this.contacts.all(), kin = all.filter(p => p.kin), met = all.filter(p => !p.kin).sort((a, b) => a.name.localeCompare(b.name));
    return { nav: this.head('Contacts'), body: `<h2>Contacts</h2><h3>Family and friends</h3><ul class="ph-list">${this.rows(kin)}</ul><h3>On the island</h3><ul class="ph-list">${this.rows(met) || '<li class="none">Ask people for their number once you have talked a little.</li>'}</ul>` };
  }
  on_phone() {
    const c = this.contacts, calls = c.s.calls.slice().reverse().map(([key, how, when]) => [c.card(key), how, when]).filter(([p]) => p); this.callsSeen = c.s.calls.length;
    const hurt = (this.story.s.body?.health ?? 100) < 60;
    return { nav: this.head('Phone', { right: act('app', 'contacts', sign('plus'), 'round', 'aria-label="Contacts"') }), body: `<h2>Phone</h2><div class="ph-fav">${c.all().filter(p => p.kin).map(p => act('ring', p.key, `${this.face(p)}<small>${esc(p.name)}</small>`)).join('')}</div>
      <h3>Recents</h3><ul class="ph-list">${calls.map(([p, how, when]) => `<li>${act('ring', p.key, `${this.face(p)}<p class="${how}"><b>${esc(p.name)}</b><span>${sign(how === 'out' ? 'out' : 'in')}${how === 'out' ? 'Outgoing' : how === 'in' ? 'Incoming' : 'Missed'}</span></p><time>${ago(c.clock - when)}</time>`)}</li>`).join('') || '<li class="none">No calls yet. Somebody would love to hear from you.</li>'}</ul>
      <h3>In case of need</h3><ul class="ph-list"><li>${act('rescue', '', `<span class="ph-face sos">${sign('bell')}</span><p><b>Ambulance</b><span>${hurt ? 'It comes to where you are' : 'For when somebody is hurt'}</span></p>`)}</li></ul>` };
  }
  on_person() {
    const c = this.contacts, p = c.card(this.arg); if (!p) return this.on_contacts(); const t = c.trust(p.key), at = band(t), debt = c.owes(p.key), lent = c.lent(p.key), near = c.near(p.key);
    return { nav: this.head('', {}), dark: false, body: `<div class="ph-card" style="--a:${p.tint[0]};--b:${p.tint[1]}">${this.face(p, 'big')}<h2>${esc(p.name)}</h2><p>${esc(p.role)}</p><div class="ph-four">${act('chat', p.key, `${sign('chat')}<small>Message</small>`)}${act('ring', p.key, `${sign('call')}<small>Call</small>`)}${act('money', p.key, `${sign('pay')}<small>Money</small>`)}${act('find', p.key, `${sign('find')}<small>Find</small>`, '', near ? '' : 'disabled')}</div></div>
      <div class="ph-box"><p><span>Between you</span><b>${t >= 54 && KINSHIP.test(p.role) ? 'Family' : BANDS[at][1]}</b></p><u class="ph-bond"><i style="width:${clamp(t, 2, 100)}%"></i></u></div>
      ${debt ? `<div class="ph-box"><p><span>You owe ${esc(p.name)}</span><b>${rp(debt)}</b></p>${act('repay', p.key, `Pay back ${rp(debt)}`, 'main')}</div>` : ''}${lent ? `<div class="ph-box"><p><span>${esc(p.name)} owes you</span><b>${rp(lent)}</b></p></div>` : ''}` };
  }
  /// The call under way, over everything else.
  callBody() {
    const c = this.contacts.call; if (!c) return ''; const p = this.contacts.card(c.key), me = this.hero, say = id => act('tell', JSON.stringify([id, CHIPS[id][me]]), esc(CHIPS[id][me])), owes = this.contacts.owes(c.key);
    const state = c.state === 'rings' ? (c.ours ? 'calling…' : 'is calling') : c.state === 'over' ? 'call ended' : minutes(this.contacts.now - c.since), turn = c.lines.length;
    return `<div class="ph-poster" style="--a:${p.tint[0]};--b:${p.tint[1]}">${this.face(p, 'big')}<h2>${esc(p.name)}</h2><p data-time>${state}</p></div><div class="ph-said">${c.lines.slice(-3).map(([mine, t]) => `<p class="${mine ? 'me' : ''}">${esc(t)}</p>`).join('')}${c.next ? '<p class="wait">…</p>' : ''}</div>
      ${c.state === 'talks' && !c.next ? `<div class="ph-chips">${['how', 'joke', 'advice', 'love'].slice(turn % 3, turn % 3 + 2).map(say).join('')}${owes ? '' : act('tell', JSON.stringify(['money', CHIPS.money[me]]), 'Ask for Rp 100.000', 'hot')}${say('bye')}</div>` : ''}
      <div class="ph-keys">${c.state === 'rings' && !c.ours ? `${act('hang', '', sign('hang'), 'red', 'aria-label="Decline"')}${act('take', '', sign('call'), 'green', 'aria-label="Answer"')}` : c.state === 'over' ? '' : act('hang', '', sign('hang'), 'red', 'aria-label="Hang up"')}</div>`;
  }
  rescue() {
    const st = this.story, hurt = (st.s.body?.health ?? 100) < 60 || (st.drunk?.s?.hurt || 0) > 40;
    if (!hurt) { st.toast('“If nobody is hurt, please keep the line free.”', 3200); return; }
    const came = st.rescue?.call({ key: 'you', at: st.s, why: 'choc', by: 'you' }); this.city.drawer.hide(); if (!came) st.toast('No street close enough: get nearer to the road', 2800);
  }
  /// Where somebody is: on the map at once when they are about, in words otherwise.
  find(key) {
    const near = this.contacts.near(key), w = near?.where, p = this.contacts.card(key);
    if (!w) { this.contacts.write(key, 'Where are you?'); if (this.app !== 'chat') this.go('chat', key); return; }
    if (w.pin) this.city.pin(w.pin.x, w.pin.z, w.pin.title); this.story.toast(`${p.name} ${w.doing}, ${w.at}`, 3600);
  }

  // ---- money

  on_bank() {
    const { s } = this.eco, c = this.contacts, log = s.log.slice().reverse().slice(0, 14), { came, went } = totals(s.log), owe = Object.keys(c.s.owe).map(k => c.card(k)).filter(Boolean), lent = Object.keys(c.s.lent).map(k => c.card(k)).filter(Boolean);
    return { nav: this.head('Celengan'), body: `<h2>Celengan</h2><div class="ph-bank"><small>Travel account</small><strong>${rp(s.bank)}</strong><span>${rp(s.rp)} in your pocket</span><i>play money</i></div>
      <div class="ph-four">${act('who', 'money', `${sign('in')}<small>Ask a friend</small>`)}${act('who', 'money', `${sign('out')}<small>Send</small>`)}${act('payin', '', `${sign('plus')}<small>Pay in cash</small>`, '', s.rp ? '' : 'disabled')}${act('cash', '', `${sign('pay')}<small>Cash</small>`)}</div>
      ${owe.length ? `<h3>You owe</h3><ul class="ph-list">${owe.map(p => `<li>${act('repay', p.key, `${this.face(p)}<p><b>${esc(p.name)}</b><span>Tap to pay back</span></p><em>${rp(c.owes(p.key))}</em>`)}</li>`).join('')}</ul>` : ''}${lent.length ? `<h3>They owe you</h3><ul class="ph-list">${lent.map(p => `<li>${act('chat', p.key, `${this.face(p)}<p><b>${esc(p.name)}</b><span>It will come back</span></p><em>${rp(c.lent(p.key))}</em>`)}</li>`).join('')}</ul>` : ''}
      <h3>Movements</h3><p class="ph-sum"><span>In <b>${rp(came)}</b></span><span>Out <b>${rp(went)}</b></span></p><ul class="ph-list flat">${log.map(([kind, sum, who, what]) => `<li><p><b>${esc((what || LABELS[kind]?.[0] || kind).replace(/, on the account$/, ''))}</b><span>${esc(who || LABELS[kind]?.[0] || '')}</span></p><em class="${sum > 0 ? 'up' : ''}">${sum > 0 ? '+' : ''}${rp(sum)}</em></li>`).join('') || '<li class="none">Nothing yet.</li>'}</ul>` };
  }
  sheetBody() {
    const s = this.sheet; if (!s) return ''; const c = this.contacts;
    if (s.kind === 'who') return `<button class="ph-dim" data-do="shut" aria-label="Close"></button><div class="ph-up tall"><header><b>${s.then === 'pic' ? 'Send it to' : s.then === 'write' ? 'New message' : 'Who?'}</b>${act('shut', '', sign('x'), 'round', 'aria-label="Close"')}</header><ul class="ph-list">${this.rows(c.all(), 'pick')}</ul></div>`;
    const p = c.card(s.key), sum = (s.sum ||= 50000), owes = c.owes(s.key), can = sum <= this.eco.s.bank;
    return `<button class="ph-dim" data-do="shut" aria-label="Close"></button><div class="ph-up"><header>${this.face(p)}<b>${esc(p.name)}</b>${act('shut', '', sign('x'), 'round', 'aria-label="Close"')}</header><div class="ph-amount">${act('sum', -STEP, '−', 'round', 'aria-label="Less"')}<strong>${rp(sum)}</strong>${act('sum', STEP, '+', 'round', 'aria-label="More"')}</div><div class="ph-chips">${SUMS.map(v => act('set', v, rp(v).replace('.000', 'k').replace('Rp ', ''), v === sum ? 'on' : '')).join('')}</div>
      <div class="ph-two">${act('askit', '', owes ? 'You still owe them' : 'Ask for it', '', owes ? 'disabled' : '')}${act('sendit', '', 'Send it', 'main', can ? '' : 'disabled')}</div><p>${rp(this.eco.s.bank)} on your account</p></div>`;
  }

  // ---- rides, meals, errands, the scooter: as they were, on glass

  way(title, body, foot = '') { return { nav: this.head(title), body: `<h2>${title}</h2><div class="ph-old">${body}</div>`, tray: foot ? `<div class="ph-old ph-pay">${foot}</div>` : '' }; }
  on_go() { return this.way('Kaki Angin', this.city.goBody(this.page), this.city.goFoot(this.page)); }
  on_eat() { return this.has('eat') ? this.way('Warung', this.city.eatBody()) : this.way('Warung', '<p class="tell">No kitchen delivers around here.</p>'); }
  on_work() { return this.has('work') ? this.way('Work', this.city.workBody()) : this.way('Work', '<p class="tell">No errands around here today.</p>'); }
  on_moto() { return this.has('moto') ? this.way('Scooter', this.city.motoBody()) : this.way('Scooter', '<p class="tell">Nobody sells scooters around here.</p>'); }

  // ---- the camera and its pictures

  get roll() { return (this.album ||= this.read(ROLL_KEY, v => Array.isArray(v) ? v.filter(p => typeof p?.id === 'string' && /^data:image\/jpeg/.test(p.src)).slice(0, ROLL) : [], [])); }
  set roll(v) { this.album = v; }
  get faces() { return (this.looks ||= this.read(FACE_KEY, v => Object.fromEntries(Object.entries(v || {}).filter(([, src]) => /^data:image\/jpeg/.test(src)).slice(-FACES)), {})); }
  read(key, check, or) { try { return check(JSON.parse(this.store.get(key) || 'null')) || or; } catch { return or; } }
  keep() { try { this.store.set(ROLL_KEY, JSON.stringify(this.roll)); } catch { this.roll = this.roll.slice(0, 4); } }
  picture(id) { const p = this.roll.find(x => x.id === id); return p ? `<img src="${p.src}" alt="${esc(p.town)}, ${esc(p.hour)}" draggable="false">` : `<span class="lost">${sign('image')}</span>`; }

  /// One looks through the phone: the eyes of the one played, or their face from arm's length.
  lens(on) {
    const st = this.story; if (on && this.looked === undefined) { this.looked = !!st.eyes; }
    if (on) st.eyes = !this.selfie; else if (this.looked !== undefined) { st.eyes = this.looked; this.looked = undefined; this.selfie = false; }
    st.w?.redraw();
  }
  pose() {
    if (this.app !== 'camera' || !this.open) return null;
    const st = this.story; if (!this.selfie) { st.heading = st.cam.yaw; return st.eyeView(); }
    const { x, z } = st.s, h = st.heading, g = st.w.ground(x, z), tall = st.playerTone?.tall || 1, a = h + 0.16, d = 0.98, up = clamp(st.cam.pitch - 0.3, -0.2, 0.5);
    return { eye: [x + Math.sin(a) * d, g + (1.66 + up) * tall, z - Math.cos(a) * d], target: [x, g + 1.55 * tall, z], near: 0.1 };
  }
  /// How the one played holds themself while the phone is out (story.js, actors).
  stance() {
    const st = this.story; if (this.app === 'camera' && this.selfie) { const a = st.heading + 0.16; return { state: 'idle', clip: 'idle', hold: null, smile: 0.5, gaze: { x: st.s.x + Math.sin(a) * 0.98, z: st.s.z - Math.cos(a) * 0.98, eye: st.w.ground(st.s.x, st.s.z) + 1.66 } }; }
    if (this.app === 'camera') return { state: 'idle', clip: 'idle', hold: null };      // one looks through it: neither it nor the hand under it is in the picture
    return { state: this.contacts.call?.state === 'talks' || this.contacts.call?.ours ? 'call' : 'phone', clip: 'idle', hold: 'hold_phone' };
  }
  on_camera() {
    const last = this.roll[0];
    return { dark: true, body: '<div class="ph-view"><i></i><i></i><i></i><i></i></div>', foot: `<div class="ph-shutter">${last ? act('photo', last.id, this.picture(last.id), 'last', 'aria-label="Last photo"') : '<span class="last"></span>'}${act('shoot', '', '<i></i>', 'shoot', 'aria-label="Take the photo"')}${act('flip', '', sign('flip'), 'round', 'aria-label="Turn the camera round"')}</div>` };
  }
  shoot() {
    const st = this.story, box = this.$glass.getBoundingClientRect(); if (this.shooting) return; this.shooting = true; this.sound('shutter'); this.$glass.classList.add('flash'); setTimeout(() => this.$glass.classList.remove('flash'), 220);
    st.snap = layer => { this.shooting = false; const src = crop(layer, st.w.canvas, box, 300, 0.72); if (!src) return; this.roll = [{ id: 'p' + Math.floor(Math.random() * 1e9).toString(36), src, town: st.town.name, hour: this.hour, self: this.selfie }, ...this.roll].slice(0, ROLL); this.keep(); this.draw(); };
    st.taking = true; st.w.redraw();
  }
  on_photos() { return { nav: this.head('Photos', { right: act('app', 'camera', sign('plus'), 'round', 'aria-label="Take a photo"') }), body: `<h2>Photos</h2>${this.roll.length ? `<div class="ph-roll">${this.roll.map(p => act('photo', p.id, this.picture(p.id))).join('')}</div>` : '<p class="ph-empty">No photos yet. The light is free: go and take some.</p>'}` }; }
  on_photo() {
    const p = this.roll.find(x => x.id === this.arg); if (!p) return this.on_photos();
    return { dark: true, nav: this.head('', { mid: `<b>${esc(p.town)}<small>${esc(cap(p.hour))}</small></b>` }), body: `<div class="ph-full">${this.picture(p.id)}</div>`, tray: `<div class="ph-four">${act('who', 'pic', `${sign('send')}<small>Send</small>`)}${act('save', '', `${sign('share')}<small>Save</small>`)}${act('bin', '', `${sign('bin')}<small>Delete</small>`)}</div>` };
  }
  export() { const p = this.roll.find(x => x.id === this.arg); if (!p || hands(p.src)) return; const a = document.createElement('a'); a.href = p.src; a.download = `island-story-${p.town.toLowerCase().replace(/[^a-z]+/g, '-')}.jpg`; a.click(); this.story.toast('Photo saved', 1800); }
  /// The face of somebody who has just given their number, cut out of what is on the screen.
  remember(key, at) {
    const st = this.story; if (!at || this.faces[key]) return;
    st.snap = (layer, seen) => { const p = seen?.(at); if (!p) return; const r = p.r, src = crop(layer, st.w.canvas, { left: p.x - r, top: p.y - r, width: r * 2, height: r * 2 }, 104, 0.74); if (!src) return; this.faces[key] = src; const all = Object.entries(this.faces).slice(-FACES); this.looks = Object.fromEntries(all); this.store.set(FACE_KEY, JSON.stringify(this.looks)); this.touch(); };
    st.taking = true; st.w.redraw();
  }

  // ---- the rest

  on_health() {
    const b = this.story.s.body || {}, rows = [['Health', b.health, '#dd4a5b'], ['Food', b.food, '#e9a13b'], ['Water', b.water, '#3f9fd0'], ['Energy', b.energy, '#58b368'], ['Rest', 100 - (b.tired || 0), '#7c6fd0']];
    return { nav: this.head('Health'), body: `<h2>Health</h2><div class="ph-rings">${rows.map(([name, v = 0, colour]) => `<div><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="32" stroke="${colour}" stroke-opacity="0.200"/><circle cx="40" cy="40" r="32" stroke="${colour}" pathLength="100" stroke-dasharray="${clamp(Math.round(v), 0, 100)} 100" transform="rotate(-90 40 40)"/></svg><b>${Math.round(v)}</b><small>${name}</small></div>`).join('')}</div>${act('body', '', 'Open the full page', 'ph-wide')}` };
  }
  on_errands() {
    const st = this.story, q = st.quest?.(), all = st.quests || [], done = all.filter(x => st.s.done.includes(x.id)), left = all.filter(x => x !== q && !st.s.done.includes(x.id));
    return { nav: this.head('Stories'), body: `<h2>Stories</h2>${q ? `<div class="ph-box lead"><small>Now</small><h3>${esc(q.title)}</h3><ol>${q.steps.map((s, i) => `<li class="${i < st.s.step ? 'done' : i === st.s.step ? 'on' : ''}">${esc(i <= st.s.step ? s.text : '…')}</li>`).join('')}</ol>${st.target?.() ? act('goal', '', 'Show me where', 'main') : ''}</div>` : '<p class="ph-empty">Nothing under way. Talk to people: everybody here is in the middle of something.</p>'}
      ${left.length ? `<h3>Still to come</h3><ul class="ph-list flat">${left.map(x => `<li><p><b>${esc(x.title)}</b><span>${esc(st.npc(x.giver)?.name || '')}</span></p></li>`).join('')}</ul>` : ''}${done.length ? `<h3>Told</h3><ul class="ph-list flat">${done.map(x => `<li><p><b>${esc(x.title)}</b><span>${esc(x.reward || '')}</span></p>${sign('check')}</li>`).join('')}</ul>` : ''}` };
  }
  on_weather() {
    const [say, deg, tip] = SKY[this.hour], p = pawukon(), [n, feast, what] = p.next, hot = Math.round((this.story.body?.heat || 0) * 100);
    return { dark: true, nav: this.head('Sky'), body: `<div class="ph-sky ${this.hour}"><small>${esc(this.story.town.name)}</small><strong>${deg}°</strong><b>${say}</b><span>${tip}</span></div><div class="ph-two cards2"><div class="ph-box">${sign('drop')}<small>On your skin</small><b>${hot > 60 ? 'Very hot' : hot > 30 ? 'Warm' : 'Pleasant'}</b></div><div class="ph-box">${sign('wind')}<small>Breeze</small><b>${this.story.town.coast ? 'From the sea' : 'From the hills'}</b></div></div><div class="ph-box"><small>The island’s calendar</small><h3>${p.day}</h3><p>The week of ${p.wuku}.</p><p>${n ? `${feast} in ${n} day${n > 1 ? 's' : ''}: ${what}.` : `Today is ${feast}: ${what}.`}</p></div>` };
  }
  // ---- what one is told, and what one can do: all of it in one place

  on_alerts() {
    const { notices } = this.story, live = notices.live, said = notices.list; notices.read();
    const row = (n, i) => `<li data-level="${n.level}">${act('see', i, `<u class="on"></u><p><b>${esc(n.text)}</b>${n.go || n.app ? `<span>${n.app ? 'Open it' : n.go === 'eat' ? 'Eat something' : 'Drink something'}</span>` : ''}</p>${n.go || n.app ? sign('next') : ''}`)}</li>`;
    return { nav: this.head('Alerts', { right: said.length ? act('clear', '', 'Clear', 'word') : '' }), body: `<h2>Alerts</h2><h3>Now</h3><ul class="ph-list ph-alerts">${live.map(row).join('') || '<li class="none">You are fine. Nothing needs you.</li>'}</ul><h3>Earlier</h3><ul class="ph-list flat ph-told">${said.map(n => `<li><p><b>${esc(n.text)}</b></p><time>${agoOf(this.story.now - n.at)}</time></li>`).join('') || '<li class="none">Nothing yet.</li>'}</ul>` };
  }
  see(i) {
    const n = this.story.notices.live[i]; if (!n) return; if (n.app) { this.go(this.city.hail.trip ? (this.city.hail.trip.goods ? 'eat' : 'go') : 'work'); return; }
    const o = n.go && needs(this.story).find(x => x.id === n.go); if (!o) { if (['water', 'sun', 'low', 'health'].includes(n.id)) this.go('health'); return; } if (o.go) { this.city.drawer.hide(); o.go(); } else this.say_(o.note);
  }
  /// Everything one may do here, by what it is for: what the button offers first, then people, the body, dances.
  deeds() {
    const st = this.story, t = st.together, main = $('story-act'), all = [...t.menu(), ...needs(st)], who = t.whom(), groups = [];
    if (main && !main.hidden) groups.push(['Right here', [{ id: 'main', label: main.querySelector('span').textContent, go: () => st.interact() }]]);
    const body = ['eat', 'drink', 'pay', 'sing'], of = (name, list) => { if (list.length) groups.push([name, list]); };
    of(who ? 'With ' + t.named(who) : 'People', all.filter(o => !o.sway && !body.includes(o.id))); of('Your body', all.filter(o => body.includes(o.id))); of('Dance', all.filter(o => o.sway)); return groups;
  }
  on_actions() {
    const busy = this.story.drive?.riding || this.story.talking; let i = 0; const groups = busy ? [] : this.deeds();
    return { nav: this.head('Actions'), body: `<h2>Actions</h2>${groups.map(([name, list]) => `<h3>${esc(name)}</h3><div class="ph-deeds">${list.map(o => act('deed', i++, `${picture(o.id)}<p><b>${esc(o.label)}</b>${o.note ? `<span>${esc(o.note)}</span>` : ''}</p>`, o.go ? '' : 'dim')).join('')}</div>`).join('') || '<p class="ph-empty">Get off, or end your talk, and there will be plenty to do.</p>'}` };
  }
  deed(i) { const o = this.deeds().flatMap(g => g[1])[i]; if (!o) return; if (!o.go) { this.say_(o.note); return; } this.city.drawer.hide(); o.go(); }
  say_(text) { this.glimpse = { key: '', html: `<p><b>${esc(text)}</b></p>`, until: this.story.now + 2600 }; this.beat(); }

  on_settings() {
    const st = this.story, c = this.contacts, row = (what, label, on) => `<li>${act(what, '', `<p><b>${label}</b></p><i class="ph-switch ${on ? 'on' : ''}"></i>`, '', `aria-pressed="${on}"`)}</li>`;
    return { nav: this.head('Settings'), body: `<h2>Settings</h2><ul class="ph-list">${row('hush', 'Do not disturb', c.s.quiet)}${row('mute', 'Sound', !st.sound.muted)}${row('calm', 'Reduce motion effects', !!st.drunk?.calm)}<li>${act('mood', '', `<p><b>Time of day</b></p><em>${esc(cap(String(st.moods?.[st.sky] || this.hour)))}</em>`)}</li></ul><h3>Wallpaper</h3><div class="ph-papers">${Object.entries(PAPERS).map(([id, name]) => act('paper', id, `${paper(id, this.hour, this.tint).replaceAll('pp-', `pp-${id}-`)}<small>${name}</small>`, (c.s.paper || 'volcano') === id ? 'on' : '')).join('')}</div>` };
  }

  lockBody() {
    const c = this.contacts, day = new Date(), p = pawukon(day), fresh = c.threads().filter(x => c.s.fresh[x.key]).slice(0, 3);
    return `<div class="ph-time"><span>${this.story.now > this.wakes - 1100 ? sign('open') : sign('lock')}</span><small>${day.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} · ${p.day}</small><strong>${timeOf(this.hour, c.clock)}</strong></div><div class="ph-notes">${fresh.map(x => act('note', x.key, `${this.face(x)}<p><b>${esc(x.name)}</b><span>${esc(this.preview(c.s.log[x.key].at(-1)))}</span></p><time>${ago(c.clock - c.s.log[x.key].at(-1)[2])}</time>`)).join('')}</div><div class="ph-low">${act('hush', '', sign('moon'), `round ${c.s.quiet ? 'on' : ''}`, 'aria-label="Do not disturb"')}<span>Swipe up</span>${act('app', 'camera', sign('image'), 'round', 'aria-label="Camera"')}</div>`;
  }

  /// What the pill at the top is busy with.
  pillBody() {
    const now = this.story.now, c = this.contacts.call, t = this.city.hail.trip, j = this.city.jobs.now, bar = (left, right) => ({ size: 'live', html: `<span>${left}</span><b>${right}</b>` });
    if (this.locked) return { size: 'face', html: `<span>${now > this.wakes - 1100 ? sign('open') : sign('lock')}</span>` };
    if (c) return null;                                              // the call has the whole glass, and its own clock
    if (this.cash && now < this.cash.until) return bar(`<i class="ok">${sign('pay')}</i>`, `+${rp(this.cash.sum)}`);
    if (t && this.app !== 'go') return bar(`<i>${icon('go', 'p')}</i>`, t.state === 'search' ? 'Searching' : t.state === 'here' ? 'Here' : lasting(this.city.hail.left() || 5));
    if (j?.taken && this.city.jobs.left() > 0 && this.app !== 'work') return bar(`<i>${icon('work', 'p')}</i>`, lasting(this.city.jobs.left()));
    return null;
  }
  pilled() { if (this.contacts.call) return; if (this.city.hail.trip) this.go(this.city.hail.trip.goods ? 'eat' : 'go'); else if (this.city.jobs.now) this.go('work'); else if (this.cash) this.go('bank'); }

  // ------------------------------------------------------------------------------ what comes in

  note(key, e) { const p = this.contacts.card(key); return `${this.face(p)}<p><b>${esc(p.name)}</b><span>${esc(this.preview(e))}</span></p><time>now</time>`; }
  arrives(key, e) {
    const now = this.story.now, here = this.open && this.app === 'chat' && this.arg === key && !this.locked; if (e[3] === 'in') this.cash = { sum: e[4], until: now + 3600 };
    if (here) { this.sound('received'); this.low = true; return; }
    if (this.contacts.s.quiet) return; this.sound('note');
    if (this.open) { this.glimpse = { key, html: this.note(key, e), until: now + 4600 }; return; }
    this.banner(key, `<span data-do="read">${this.note(key, e)}</span>`, 5200);
  }
  rung(call) { const p = this.contacts.card(call.key); if (this.open) { this.ringAt = 0; return; } this.banner(call.key, `<span data-do="answer">${this.face(p)}<p><b>${esc(p.name)}</b><span>is calling</span></p></span><button data-do="decline" class="red" aria-label="Decline">${sign('hang')}</button><button data-do="answer" class="green" aria-label="Answer">${sign('call')}</button>`, 14000, true); this.ringAt = 0; }
  /// A message that comes while the phone is in the pocket, at the top of the screen.
  banner(key, html, ms, call = false) { const el = $('story-banner'); if (!el || this.story.immersive) return; el.innerHTML = html; el.hidden = false; el.classList.toggle('call', call); this.shown = { key, call, until: this.story.now + ms }; }
  answer(what) {
    const b = this.shown; if (!b) return; this.hush();
    if (b.call) { if (what === 'decline') { this.contacts.hang(); this.sound('hang'); return; } this.contacts.accept(); this.take('home'); return; }
    if (!this.city.live || this.story.talking) { this.story.close?.(); } this.take('chat', b.key); this.contacts.read(b.key);
  }
  hush() { const el = $('story-banner'); if (el) el.hidden = true; this.shown = null; }

  // ------------------------------------------------------------------------------ a frame

  /// True while the phone needs frames.
  step(dt) {
    const c = this.contacts, now = this.story.now, busy = c.step(dt), { call } = c;
    if (this.shown && (now > this.shown.until || this.shown.call && !call)) this.hush();
    if (call?.state === 'rings' && now > (this.ringAt || 0)) { this.ringAt = now + (call.ours ? 2600 : 1900); this.sound(call.ours ? 'dial' : 'buzz'); }
    if (this.page && !this.open) this.page = null;
    if (!this.open) return busy;
    if (this.locked && now > this.wakes) this.unlock();
    if (now - (this.beatAt || 0) > 400) { this.beatAt = now; if (this.locked || call || this.app === 'alerts' || this.app === 'actions') this.draw(); else this.beat(); }
    return busy || this.app === 'camera';
  }

  /// Somebody one is talking with may be asked for their number: what to say, or null. `then`: what may be said after it.
  offer(id, { name, job = '', local = true, at = null }, then) {
    const { bonds, town } = this.story, key = bonds?.place ? bonds.key(id) : '', now = this.story.now; if (!key || !name || bonds.fleeting(id) || !bonds.known(id) || this.contacts.has(key) || bonds.of(id).t < 3 || (this.refused?.get(key) || 0) > now) return null;
    return { label: 'Can I have your number?', go: () => {
      const r = this.contacts.number(key, { name, job, local, town: town.name });
      if (r.yes) { this.remember(key, at); this.sound('sent'); this.story.toast(`${name} is in your phone now`, 2800); this.story.save(); } else (this.refused ||= new Map()).set(key, now + 90000);
      return { text: r.text, choices: then() };
    } };
  }
  /// Whoever gave one a story, once it is told: they leave their number without being asked.
  thanks(id, name, job = '', local = true) { const { bonds, town } = this.story, key = bonds?.place ? bonds.key(id) : ''; this.contacts.cheer(); return !!key && this.contacts.take(key, { name, job, local, town: town.name }); }

  /// On another life: nothing of the last one is on the glass.
  reset() { this.contacts.due = []; this.contacts.call = null; this.contacts.talk.clear(); this.contacts.asked.clear(); this.app = 'home'; this.trail = []; this.seenAt = -1e9; this.glimpse = this.cash = null; this.hush(); this.badge(); }
}

/// How long ago something was said, in a word.
const agoOf = ms => (ms < 45000 ? 'now' : ms < 3600000 ? `${Math.max(1, Math.round(ms / 60000))} min` : `${Math.round(ms / 3600000)} h`);
/// How long a call has lasted.
const minutes = s => `${Math.floor(s / 60)}:${String(Math.floor(Math.max(0, s)) % 60).padStart(2, '0')}`;
/// A piece of the picture on screen, as a small JPEG: `box` in points of the page.
function crop(layer, seen, box, wide, quality) {
  const from = seen.getBoundingClientRect(), k = seen.width / (from.width || 1), w = box.width * k, h = box.height * k; if (!(w > 8 && h > 8)) return null;
  const c = document.createElement('canvas'), x = clamp((box.left - from.left) * k, 0, seen.width - 1), y = clamp((box.top - from.top) * k, 0, seen.height - 1);
  c.width = wide; c.height = Math.round(wide * h / w); c.getContext('2d').drawImage(seen, x, y, Math.min(w, seen.width - x), Math.min(h, seen.height - y), 0, 0, c.width, c.height);
  const src = c.toDataURL('image/jpeg', quality); return src.length > 900 ? src : null;
}
