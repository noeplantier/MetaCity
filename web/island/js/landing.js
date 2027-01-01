// Full-page landing view shown before the game starts. Safe to import in Node
// (touches DOM globals only inside landing()).

const SVG_NS = 'http://www.w3.org/2000/svg';
const SKIP_KEYS = ['town', 'at', 'skip'];
const MAIL_SUBJECT = 'Island%20Story%3A%20tell%20me%20when%20it%20is%20ready';
const EMAIL_RE = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;

const REASONS = [
  ['A town that lives', 'People with a trade, a temper and a memory of you.'],
  ['Go anywhere', 'Walk, swim, ride a scooter, climb over the wall.'],
  ['Errands with a pulse', 'Races, leaps from the rocks, a rooster to catch.'],
];

const SHOTS = [
  ['assets/landing/race.jpg', 'Two runners between red flags at the start of a race on the beach', 1200, 800],
  ['assets/landing/street.jpg', 'A street of Canggu by night, a food cart at the kerb and a scooter coming', 1200, 800],
  ['assets/landing/leap.jpg', 'A dive from a rock into the sea, under the cliffs', 1200, 800],
  ['assets/landing/rice.jpg', 'Flooded rice fields at sunset, palms and tiled roofs behind', 1200, 800],
];

const TOWNS = ['Kuta', 'Sanur', 'Seminyak', 'Uluwatu'];

function hasParam(params, key) {
  if (!params) return false;
  if (typeof params.has === 'function') return params.has(key);
  if (typeof params === 'object' && key in params) {
    const val = params[key];
    return val !== undefined && val !== null && val !== false;
  }
  return false;
}

function safeHttps(raw) {
  if (typeof raw !== 'string') return '';
  try {
    const url = new URL(raw.trim());
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

function safeEmail(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return EMAIL_RE.test(trimmed) ? trimmed : '';
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makeMark() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'ld-mark');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', '#mc-mark');
  svg.append(use);
  return svg;
}

function makeLink(href, className, text, external) {
  const a = el('a', className, text);
  a.href = href;
  if (external) {
    a.target = '_blank';
    a.rel = 'noopener';
  }
  return a;
}

function makeImage(src, alt, width, height, lazy) {
  const img = document.createElement('img');
  img.src = src;
  img.alt = alt;
  img.width = width;
  img.height = height;
  img.decoding = 'async';
  if (lazy) img.loading = 'lazy';
  return img;
}

export function wanted(params, { app = false, played = false } = {}) {
  if (app || played) return false;
  for (const key of SKIP_KEYS) {
    if (hasParam(params, key)) return false;
  }
  return true;
}

export async function landing({ config = {}, saved = false, track = () => {} } = {}) {
  const fire = typeof track === 'function' ? track : () => {};
  const playLabel = saved ? 'Continue your story' : 'Play the Canggu demo';
  const buyUrl = safeHttps(config?.buyUrl);
  const contactEmail = safeEmail(config?.contactEmail);

  const root = el('section');
  root.id = 'landing';
  root.setAttribute('aria-label', 'MetaCity : Island Story');

  return new Promise(resolve => {
    let closed = false;
    let done = false;
    let observer = null;
    let timer = 0;

    function finish() {
      if (done) return;
      done = true;
      root.remove();
      resolve();
    }

    function play() {
      if (closed) return;
      closed = true;
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      fire('play');

      const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reduced) {
        finish();
        return;
      }
      root.classList.add('is-leaving');
      timer = globalThis.setTimeout(finish, 240);
      root.addEventListener('transitionend', event => {
        if (event.target !== root || event.propertyName !== 'opacity') return;
        globalThis.clearTimeout(timer);
        finish();
      }, { once: true });
    }

    // 1. Hero
    const hero = el('header', 'ld-hero');
    const heroImg = makeImage('assets/landing/beach.jpg', 'Sunset over the beach of Canggu, Bali', 1600, 1000, false);
    heroImg.className = 'ld-hero-bg';
    heroImg.fetchPriority = 'high';
    const shade = el('div', 'ld-hero-shade');
    shade.setAttribute('aria-hidden', 'true');

    const heroBody = el('div', 'ld-hero-body ld-wrap');
    const brand = el('div', 'ld-brand');
    brand.append(makeMark());

    const title = el('h1', 'ld-title', 'MetaCity : '); title.append(el('span', '', 'Island Story'));
    const lead = el('p', 'ld-lead', 'Live a day in Bali. Your way.');

    const heroCta = el('button', 'ld-btn ld-btn-primary ld-play', playLabel);
    heroCta.type = 'button';
    heroCta.addEventListener('click', play);

    const note = el('p', 'ld-note', 'Free, in your browser. Nothing to install.');
    heroBody.append(brand, title, lead, heroCta, note);
    hero.append(heroImg, shade, heroBody);

    // 2. Three reasons
    const reasonsSec = el('section', 'ld-section ld-wrap');
    reasonsSec.setAttribute('aria-label', 'What you can do');
    const reasonsList = el('ul', 'ld-reasons');
    for (const [heading, copy] of REASONS) {
      const li = el('li', 'ld-reason');
      li.append(el('h2', '', heading), el('p', '', copy));
      reasonsList.append(li);
    }
    reasonsSec.append(reasonsList);

    // 3. Pictures
    const gallerySec = el('section', 'ld-section ld-gallery-sec');
    gallerySec.setAttribute('aria-label', 'Scenes from Canggu');
    const gallery = el('div', 'ld-gallery ld-wrap');
    for (const [src, alt, w, h] of SHOTS) {
      const fig = el('figure', 'ld-shot');
      fig.append(makeImage(src, alt, w, h, true));
      gallery.append(fig);
    }
    gallerySec.append(gallery);

    // 4. Offer
    const offerSec = el('section', 'ld-section ld-wrap');
    offerSec.setAttribute('aria-label', 'Editions');
    const cards = el('div', 'ld-offer');

    const freeCard = el('article', 'ld-card');
    freeCard.append(
      el('h2', '', 'Canggu, free'),
      el('p', 'ld-card-copy', 'Play the Canggu demo in your browser, with nothing to install.'),
    );
    const freeBtn = el('button', 'ld-btn ld-btn-cream', playLabel);
    freeBtn.type = 'button';
    freeBtn.addEventListener('click', play);
    freeCard.append(freeBtn);

    const fullCard = el('article', 'ld-card ld-card-full');
    fullCard.append(
      el('h2', '', 'The rest of Bali, one purchase'),
    );
    const townList = el('ul', 'ld-towns');
    townList.setAttribute('aria-label', 'Included towns');
    for (const name of TOWNS) {
      townList.append(el('li', '', name));
    }
    fullCard.append(townList);

    const actions = el('div', 'ld-card-actions');
    if (buyUrl) {
      const buyLink = makeLink(buyUrl, 'ld-btn ld-btn-primary', 'Get the full island', true);
      buyLink.addEventListener('click', () => fire('buy-click'));
      actions.append(buyLink);
    } else {
      const soon = el('span', 'ld-soon', 'Coming soon');
      soon.setAttribute('aria-disabled', 'true');
      actions.append(soon);
      if (contactEmail) {
        const mailHref = `mailto:${contactEmail}?subject=${MAIL_SUBJECT}`;
        const mailLink = makeLink(mailHref, 'ld-btn ld-btn-quiet', 'Tell me when it is ready', false);
        mailLink.addEventListener('click', () => fire('buy-click'));
        actions.append(mailLink);
      }
    }
    fullCard.append(actions);
    cards.append(freeCard, fullCard);
    offerSec.append(cards);

    // 5. Footer
    const footer = el('footer', 'ld-foot ld-wrap');
    const fiction = el('p', '', 'A work of fiction set in Bali.');
    const credit = el('p', '');
    credit.append(makeLink('https://www.openstreetmap.org/copyright', 'ld-foot-link', 'Map data © OpenStreetMap contributors', true));
    footer.append(fiction, credit);

    // Sticky phone CTA shown only after the hero button scrolls out of sight.
    const dock = el('div', 'ld-dock');
    dock.hidden = true;
    const dockBtn = el('button', 'ld-btn ld-btn-primary', playLabel);
    dockBtn.type = 'button';
    dockBtn.addEventListener('click', play);
    dock.append(dockBtn);

    root.append(hero, reasonsSec, gallerySec, offerSec, footer, dock);
    document.body.append(root);
    fire('landing');

    if (typeof globalThis.IntersectionObserver === 'function') {
      observer = new globalThis.IntersectionObserver(entries => {
        const entry = entries[0];
        if (!entry) return;
        dock.hidden = entry.isIntersecting;
      }, { root, threshold: 0.05 });
      observer.observe(heroCta);
    }
  });
}
