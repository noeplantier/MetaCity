// Island Story: the wallet, opened: what is in it note by note, what is left on the account, and where the money went.
// The notes and coins are the game's own. They have the values no real rupiah has, no portrait, no emblem, no security
// mark, and say in plain letters that they are play money.
import { FEE, notes, rp } from './economy.js';
import { button, esc } from './drawer.js';

/// What each kind of movement is called, and which filter it answers to.
export const LABELS = {
  pay: ['Purchase', 'shop'], receive: ['Received', 'in'], work: ['Work', 'in'], reward: ['Reward', 'in'], meal: ['Meals', 'food'], delivery: ['Meal delivered', 'food'], clothes: ['Clothes', 'shop'], vehicle: ['Vehicle', 'road'],
  gym: ['Gym', 'other'], ride: ['Ride', 'road'], fuel: ['Fuel', 'road'], tip: ['Tip', 'other'], gift: ['Gift', 'other'], atm: ['Withdrawal', 'other'], fee: ['Fee', 'other'], fine: ['Fine', 'other'], care: ['Care', 'other'],
  loan: ['Loan', 'in'], repay: ['Paid back', 'other'], send: ['Sent', 'other'], bank: ['Paid in', 'other'],
};
export const FILTERS = [['all', 'All'], ['in', 'Earned'], ['food', 'Meals'], ['shop', 'Shops'], ['road', 'Transport'], ['other', 'Other']];

// Each note: a paper, an ink, and what is drawn on it.
const FACES = {
  200000: ['#f2c1a8', '#8a2f1f', 'layang, the kite', '<path d="M30 8l15 20-15 26-15-26z"/><path d="M30 8v46M15 28h30M22 42c5-3 11-3 16 0"/><path d="M30 54c3 4-2 6 1 10"/>'],
  80000: ['#bcd8ea', '#1f4a6b', 'jukung, the outrigger', '<path d="M8 42c12 9 32 9 44 0l4-6c-14 6-38 6-52 0z"/><path d="M14 52h34M20 45v7M41 45v7"/><path d="M30 38V8l16 24H30M30 14L18 32h12"/>'],
  40000: ['#c9e3bb', '#2f5a2c', 'jepun, the frangipani', '<g transform="translate(30 32)">' + [0, 72, 144, 216, 288].map(a => `<path transform="rotate(${a})" d="M0-3c-8-6-9-17 0-22 7 6 7 16 0 22z"/>`).join('') + '<circle r="3.500"/></g>'],
  8000: ['#dccbee', '#4f3478', 'sawah, the rice field', '<path d="M6 20c14-8 34-8 48 0M6 30c14-8 34-8 48 0M6 40c14-8 34-8 48 0M6 50c14-8 34-8 48 0"/><path d="M18 20v-6M22 19v-7M38 19v-7M42 20v-6M28 29v-7M32 29v-7M16 40v-6M44 40v-6"/>'],
  4000: ['#eedaa4', '#6b4a12', 'kulkul, the drum', '<path d="M24 14h12l2 34c0 6-16 6-16 0z"/><path d="M30 20v24M22 14c0-6 16-6 16 0M10 8h40M30 8v3"/><path d="M44 30l8 8M50 40l4-4"/>'],
  800: ['#d8b46a', '#5a3d10', 'a leaf', '<path d="M20 6c9 6 9 20 0 28-9-8-9-22 0-28zM20 8v24M20 16l5-4M20 22l-5-4M20 28l5-4"/>'],
  400: ['#cfd4d6', '#3b4a50', 'a wave', '<path d="M6 24c5-12 16-14 20-6-6-1-7 5-2 7 5 1 8-3 10-3M6 31c6-3 9 3 14 0s8 3 14 0"/>'],
  100: ['#c98a5c', '#4a2410', 'a grain of rice', '<path d="M20 9c6 5 6 17 0 22-6-5-6-17 0-22zM14 32c4 2 8 2 12 0"/>'],
};
const short = v => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/// A note or a coin of the game, as a picture.
export function money(v) {
  const [paper, ink, what, art] = FACES[v];
  if (v < 1000) {
    return `<svg class="coin" viewBox="0 0 60 60" role="img" aria-label="Game coin, ${short(v)} rupiah, ${what}"><circle cx="30" cy="30" r="28" fill="${paper}"/><circle cx="30" cy="30" r="24.500" fill="none" stroke="${ink}" stroke-width="1" stroke-dasharray="2 2.200" opacity="0.7"/>
      <g transform="translate(14 6) scale(0.8)" fill="none" stroke="${ink}" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">${art}</g><text x="30" y="47" text-anchor="middle" font-size="12" font-weight="800" fill="${ink}">${v}</text></svg>`;
  }
  // a woven border, a sun of fine lines behind the drawing, the value twice, and the plain words
  const rays = Array.from({ length: 28 }, (_, k) => { const a = k / 28 * Math.PI * 2; return `M${(34 + Math.cos(a) * 12).toFixed(1)} ${(35 + Math.sin(a) * 12).toFixed(1)}L${(34 + Math.cos(a) * 29).toFixed(1)} ${(35 + Math.sin(a) * 29).toFixed(1)}`; }).join('');
  const weave = Array.from({ length: 22 }, (_, k) => `M${5 + k * 7} 2.500l3.500 3 3.500-3M${5 + k * 7} 67.500l3.500-3 3.500 3`).join('');
  return `<svg class="note" viewBox="0 0 164 70" role="img" aria-label="Game note, ${short(v)} rupiah, ${what}"><rect x="0.500" y="0.500" width="163" height="69" rx="6" fill="${paper}" stroke="${ink}" stroke-opacity="0.450"/>
    <path d="${weave}" fill="none" stroke="${ink}" stroke-width="0.900" opacity="0.550"/><path d="${rays}" stroke="${ink}" stroke-width="0.500" opacity="0.350"/><path d="M76 36c14-10 26 10 40 0s26 10 42 0M76 41c14-10 26 10 40 0s26 10 42 0" fill="none" stroke="${ink}" stroke-width="0.600" opacity="0.400"/>
    <g transform="translate(4 3)" fill="none" stroke="${ink}" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round">${art}</g>
    <text x="156" y="27" text-anchor="end" font-size="17" font-weight="800" fill="${ink}">${short(v)}</text><text x="156" y="34" text-anchor="end" font-size="5.500" font-weight="700" letter-spacing="0.800" fill="${ink}">GAME RUPIAH</text>
    <text x="156" y="58" text-anchor="end" font-size="6.200" font-weight="800" letter-spacing="1" fill="${ink}">PLAY MONEY</text></svg>`;
}

/// How long ago, in minutes of play.
const since = (clock, now) => { if (clock === undefined) return ''; const m = Math.floor(Math.max(0, now - clock) / 60); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ago`; };

/// What came in and went out; money moved from the account to the pocket is neither.
export function totals(log) {
  let came = 0, went = 0;
  for (const [kind, sum] of log) if (kind !== 'atm' && kind !== 'fee' && kind !== 'bank') { if (sum > 0) came += sum; else went -= sum; }
  return { came, went };
}

export function walletPage(city) {
  const eco = () => city.story.bazaar.eco;
  return {
    id: 'wallet', tab: 'all', tabs: FILTERS,
    title: () => 'Wallet',
    sub: () => 'Game money, of no real value',
    body() {
      const { rp: held, bank, log, clock } = eco().s, { came, went } = totals(log);
      const rows = log.filter(([kind]) => this.tab === 'all' || LABELS[kind]?.[1] === this.tab).slice().reverse();
      const cash = notes(held);
      return `<div class="purse-sum"><p><small>In your pocket</small><b>${rp(held)}</b></p><p><small>In your travel account</small><b>${rp(bank)}</b></p></div>
        <ul class="purse-notes" aria-label="Notes and coins">${cash.map(([v, k]) => `<li>${money(v)}<em>× ${k}</em></li>`).join('') || '<li class="none">Not a note left. The cash machine is next to the warung.</li>'}</ul>
        <div class="purse-flow"><p><small>Earned</small><b class="up">+${rp(came)}</b></p><p><small>Spent</small><b>${rp(-went)}</b></p></div>
        <h3>History</h3>
        <ul class="purse-log">${rows.map(([kind, sum, who, what, at]) => `<li><span><b>${esc(what || LABELS[kind]?.[0] || kind)}</b><small>${esc([who, LABELS[kind]?.[0], since(at, clock)].filter((t, i, all) => t && all.indexOf(t) === i && t !== what).join(' · '))}</small></span><i class="${sum > 0 ? 'up' : ''}">${sum > 0 ? '+' : ''}${rp(sum)}</i></li>`).join('') || '<li class="none">Nothing here yet.</li>'}</ul>`;
    },
    foot: () => `<p>Taking out cash: ${rp(FEE)} fee, taken from the account.</p>${button('Show me the cash machine', 'atm', '', { kind: 'main' })}`,
    on(act) { if (act === 'atm') { const t = city.story.bazaar.till; if (t) city.pin(t.x, t.z, 'The cash machine'); city.drawer.hide(); } },
  };
}
