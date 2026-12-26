// Island Story: what people answer. Everything is worked out here, on the visitor's own device: no service is asked and
// nothing leaves the page. A sentence is read for what it wants (greeting, a question, a name, a place, a subject), and
// the answer is put together from who is asked (souls.js), what they are doing, where the others are, the hour, what was
// said before and what is told of the visitor. When it is not understood, it says so.
//
// Another engine can take its place: anything with `reply(turn)` returning the same thing, or a promise of it.
//   turn = { said, scene, history }      history: [{ you, they }], the oldest first; scene: folk.js, with `town`, what is
//     said in this one alone (`sayings` in its people.json); where a town says nothing of its own, the lines here serve
//   → { text, deeds, facts, pin, end, suggest }      only `text` is needed; deeds are those of bonds.js, facts what one
//     learnt of the visitor ({ name, from }), pin a place for the map, end closes, suggest what one might say next

import { court } from './hearts.js';
import { CALLED } from './souls.js';

/// Lower case, no accents, plain apostrophes and single spaces.
export const plain = text => String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`´]/g, "'").replace(/œ/g, 'oe').replace(/[^a-z0-9' -]/g, ' ').replace(/\s+/g, ' ').trim();

/// What a sentence may want, the most pressing first.
const WANTS = [
  ['rude', /\b(coucher avec|baiser?|seins|sexe|bite|cul)\b/],
  ['insult', /\b(connard|connasse|con(ne)?|idiote?|imbecile|abrutie?|debile|ta gueule|ferme[- ]la|va te faire|salaud|salope|pute|encule|degage|casse[- ]toi|stupid|idiot|fuck|bodoh|tu pues|tu es (nul|nulle|moche|bete)|t'es (nul|nulle|moche|bete))\b/],
  ['help', /\b(au secours|a l'aide|aide[- ]moi|aidez|besoin d'(aide|un medecin)|(suis|me suis) perdue?|blessee?|malade|j'ai mal|tolong|help me)\b/],
  ['offer', /\b((je|puis|peux|on) .*\baider?\b|un coup de main|besoin de (quelqu'un|bras)|je peux t'aider|du travail pour moi)\b/],
  ['sorry', /\b(pardon|desolee?|excuse[sz]?|excuse[- ]moi|maaf|sorry)\b/],
  ['bye', /\b(au revoir|a plus|a bientot|a demain|a la prochaine|ciao|bonne (journee|soiree|nuit|route|continuation)|sampai jumpa|bye|je (dois|vais) (y aller|te laisser|partir|filer)|je file|je te laisse)\b/],
  ['me', /\b((dit|dis|raconte|parle|pense)[a-z-]* .*\bde moi\b|ma reputation|tu me connais|te souviens de moi|tu te rappelles de moi|on se connait)\b/],
  ['teach', /\b(comment (on |tu |vous )?(dit|dis|dites|dire)|ca veut dire|que veut dire|que signifie|en (balinais|indonesien))\b/],
  ['flirt', /\b(celibataire|tu me plais|je t'aime|sortir (avec (moi|toi)|ensemble)|on sort ensemble|sors avec moi|rendez-vous|ton numero|embrasser?|bisous?|mon coeur|cherie?|amoureu[a-z]+|epouse[- ]moi|un verre avec moi)\b/],
  ['name', /\b(ton (nom|prenom)|t'? ?app?ell?es?|qui es[- ]tu|(tu es|t'es) qui|siapa nama|your name|a qui (j'ai|je))\b/],
  ['job', /\b(metier|dans la vie|ton (travail|boulot|job)|tu (travailles|bosses)|kerja apa)\b/],
  ['doing', /\b(tu fais quoi|que fais[- ]tu|qu'est[- ]ce que tu (fais|fabriques|manges|bois|attends|regardes)|en train de|lagi apa|what are you doing|tu (attends|regardes|manges|bois) quoi)\b/],
  ['from', /\b(tu viens d'ou|d'ou (viens|tu viens|es)|tu es d'ici|t'es d'ici|dari mana|where are you from|tu habites|tu vis ou|nee? ici)\b/],
  ['where', /\b(ou (est|se|sont|trouver|puis|peut|je|on|y a|aller|manger|boire|dormir|acheter)|c'est ou|comment (aller|on va|je vais|y aller)|le chemin|je cherche|direction|di mana|where is|(tu as|t'as|as[- ]tu) vu|tu sais ou)\b/],
  ['who', /\b(tu connais|c'est qui|qui est|parle[- ]moi de|penses?[- ](tu )?(quoi )?de|ton avis sur|et (?=[a-z]+ ?$))/],
  ['price', /\b(combien|prix|coute|berapa|c'est cher|tu vends|a vendre|acheter)\b/],
  ['hungry', /\b(j'ai (faim|soif)|on mange|quoi manger|bon (resto|restaurant|warung)|lapar|haus|un cafe|boire un)\b/],
  ['time', /\b(quelle heure|l'heure|jam berapa)\b/],
  ['advice', /\b(conseil[a-z]*|recommandes?|(que|quoi) (faire|voir|visiter)|(je|on) (peux|peut|pourrais|pourrait|dois) (faire|voir|visiter)|faire ce soir|a voir|a faire|une idee|que me|on fait quoi)\b/],
  ['news', /\b(quoi de neuf|des nouvelles|se passe|potins?|rumeurs?|racontes?[- ]?(moi)?|apa kabar baru|quelles nouvelles)\b/],
  ['how', /\b(ca va|comment (tu )?(vas|va)|apa kabar|how are you|la forme|tu vas bien|bien dormi|sudah makan)\b/],
  ['joke', /\b(blague|fais[- ]moi rire|drole|rigoler?|une histoire)\b/],
  ['praise', /\b(bravo|magnifique|superbe?|genial|j'(aime|adore) (bien |beaucoup )?(ton|ta|tes|ce|votre)|joli[es]?|tres (beau|belle|bon|bien)|tu (danses|cuisines|joues|travailles|chantes) (tres )?bien|sympa|gentil(le)?|c'est (beau|bon|delicieux|parfait)|enak|bagus|cantik)\b/],
  ['thanks', /\b(merci|suksma|terima kasih|makasih|thanks?|thank you)\b/],
  ['greet', /\b(bonjour|bonsoir|salut|hello|hey|coucou|om swastiastu|om swastyastu|swast[iy]astu|selamat (pagi|siang|sore|malam|datang)|halo|hi|yo)\b/],
  ['more', /\b(encore|autre chose|continue|et apres|et alors|ensuite|dis[- ]m'en plus|vas[- ]y|ah bon|vraiment|pourquoi)\b/],
  ['laugh', /\b((ha){2,}|ah ah|mdr|lol|ptdr|(hi){2,})\b/],
  ['no', /\b(non|pas (vraiment|trop|encore|du tout)|tidak|nope|jamais|belum)\b/],
  ['yes', /\b(oui|ouais|ok|okay|d'accord|bien sur|ya|iya|yes|volontiers|carrement|avec plaisir|sudah|evidemment)\b/],
];
const ABOUT = {
  riz: /\b(riz|rizieres?|subak|recoltes?|sawah|champs?|padi)\b/, cuisine: /\b(cuisin\w*|recettes?|plats?|nasi|mie|goreng|sambal|epic\w*|repas|nourriture|manger|restaurants?)\b/, surf: /\b(surf\w*|vagues?|planches?|swell|houle)\b/, mer: /\b(mer|ocean|peche\w*|poissons?|bateaux?|jukung|courants?|nager|baignade|plage)\b/,
  temple: /\b(temples?|pura|offrandes?|canang|prier\w*|prieres?|ceremonies?|dieux?|religion|sarong|procession)\b/, musique: /\b(musique|gamelan|gangsa|gong|danse\w*|concerts?|chant\w*|legong)\b/, marche: /\b((?:le|du|au|ce|un|de) marche|fruits?|mangues?|mangoustans?|legumes|ramboutans?|bananes?)\b/, scooter: /\b(scooters?|motos?|circulation|route|conduire|permis|casque|essence|moteur|trafic)\b/,
  famille: /\b(famille|enfants?|freres?|soeurs?|parents?|mere|pere|mari|femme|fils|fille)\b/, touristes: /\b(touristes?|visiteurs?|etrangers?|voyageurs?|expats?|bule)\b/, meteo: /\b(temps qu'il|meteo|pluie|pleut|pleuvoir|chaud|chaleur|soleil|orage|mousson|vent)\b/, animaux: /\b(animaux|chiens?|chats?|poules?|canards?|singes?|coqs?)\b/,
  travail: /\b(travail|boulot|salaire|argent|patron|bureau)\b/, village: /\b(village|quartier|bali|banjar|avant|changer?|villas?)\b/, sport: /\b(sport|yoga|courir|jogging|muscu\w*|salle|gym|forme physique|etirements?)\b/, soir: /\b(soirees?|sortir|bars?|fetes?|danser|ce soir|biere|nuit)\b/,
};
const PLACES = {
  warung: /\b(warung|manger|resto|restaurant|dejeuner|diner|boire|cafe)\b/, marche: /\b((?:le|du|au|ce|un|de) marche|fruits?)\b/, temple: /\b(temple|pura|porte)\b/, plage: /\b(plage|mer|ocean|sable|nager|pantai|coucher de soleil)\b/, riziere: /\b(rizieres?|riz|champs?|subak)\b/,
  surf: /\b(planches?|shaper|surf)\b/, argent: /\b(distributeur|argent|retirer|banque|atm|billets?)\b/,
  sport: /\b(salle|gym|muscu\w*)\b/, banjar: /\bbanjar\b/, falaise: /\b(falaises?|point de vue|panorama)\b/, port: /\b(ports?|quais?|pontons?|embarcad\w*|billetterie)\b/, rue: /\b(rue|avenue|boutiques?|shopping)\b/,
};
const WORDS = { merci: ['suksma', 'en balinais, et « terima kasih » en indonésien'], bonjour: ['Om Swastiastu', 'en balinais. Pour un simple bonjour du matin, « selamat pagi »'], 'au revoir': ['sampai jumpa', 'en indonésien'], pardon: ['maaf', 'en indonésien. Pour passer devant quelqu’un : « permisi »'], 's\'il te plait': ['tolong', 'en indonésien'],
  'c\'est bon': ['enak', 'si ça se mange, « bagus » pour le reste'], delicieux: ['enak', 'en indonésien'], ami: ['teman', 'en indonésien'], eau: ['air', 'et ça se prononce « a-yer »'], riz: ['nasi', 'quand il est cuit, « padi » quand il pousse'], plage: ['pantai', 'en indonésien'], attention: ['hati-hati', 'en indonésien'], doucement: ['pelan-pelan', 'en indonésien'],
  combien: ['berapa', 'en indonésien'], oui: ['ya', 'en indonésien'], non: ['tidak', 'en indonésien. Mais ici, on dit souvent « belum » : pas encore'], 'bonne nuit': ['selamat malam', 'en indonésien'], manger: ['makan', 'en indonésien'], boire: ['minum', 'en indonésien'], beau: ['indah', 'pour un paysage, « bagus » pour le reste'] };
const LANDS = [['franc', 'France'], ['belge', 'Belgique'], ['suisse', 'Suisse'], ['canad', 'Canada'], ['queb', 'Québec'], ['angl', 'Angleterre'], ['amer', 'Amérique'], ['allem', 'Allemagne'], ['ital', 'Italie'], ['espag', 'Espagne'], ['japon', 'Japon'], ['austr', 'Australie'], ['portu', 'Portugal']];
const NOT_NAMES = new Set(['perdu', 'perdue', 'fatigue', 'fatiguee', 'content', 'contente', 'desole', 'desolee', 'ici', 'la', 'en', 'un', 'une', 'de', 'du', 'pas', 'tres', 'bien', 'malade', 'le', 'plus', 'avec', 'seul', 'seule', 'venu', 'venue', 'pret', 'prete', 'nouveau', 'nouvelle', 'ravi', 'ravie', 'francais', 'francaise', 'belge', 'suisse']);
/// Words worth recognising with a letter wrong, missing or too many.
const VOCABULARY = 'bonjour bonsoir merci suksma swastiastu pardon desole excuse metier travail temple plage warung marche riziere distributeur scooter surfer planche vague offrande ceremonie musique gamelan danse cuisine recette famille enfants touriste touristes visiteurs animaux chien quartier village conseil recommande nouvelles raconte blague magnifique superbe delicieux comment appelles viens habites cherche trouver connais combien acheter manger boire faim malade perdu courir soiree poisson pecheur'.split(' ');

/// Whether two words are one slip apart.
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, slips = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++slips > 1) return false;
    if (a[i] === b[j + 1] && a[i + 1] === b[j]) { i += 2; j += 2; } else if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; }
  }
  return slips + (a.length - i) + (b.length - j) <= 1;
}
/// `own`: the words of the town's own places, which are right as they are (a “rivière” is no “rizière”).
const mended = (s, own) => s.split(' ').map(w => (w.length < 5 || own.has(w.replace(/^[a-z]'/, '')) || VOCABULARY.includes(w) || w.endsWith('s') && VOCABULARY.includes(w.slice(0, -1)) ? w : VOCABULARY.find(v => v.length > 4 && v[0] === w[0] && near(w, v)) || w)).join(' ');

const letters = "[\\p{L}\\p{M}'’-]", first = raw => raw && raw[0].toUpperCase() + raw.slice(1);

/// What `text` wants: { wants: [...], about: [...], person, place, name, from, word, text }. `names`: { id: first name };
/// `here`: the town, whose name stands for the neighbourhood; `places`: { id: name }, those one may ask for by name, or
/// { id: [name, …] } with what else they are called (“la digue”).
export function understand(text, names = {}, here = '', places = {}) {
  const raw = String(text).trim(), own = new Set(Object.values(places).flat().flatMap(n => plain(n).split(/[ ']/))), s = mended(plain(raw), own), u = { text: raw, wants: [], about: [], person: null, place: null, name: null, from: null, word: null };
  const called = raw.match(new RegExp(`(?:je m[’']appelle|moi,? c[’']est|mon (?:pr[ée]nom|nom)(?: est|,? c[’']est)|nama saya|my name is)\\s+(${letters}{2,20})`, 'iu')) || raw.match(new RegExp(`(?:^|[\\s,.!])je suis\\s+(\\p{Lu}${letters}{1,20})`, 'u'));
  if (called && !NOT_NAMES.has(plain(called[1]))) u.name = first(called[1].replace(/['’-]+$/, ''));
  const home = raw.match(new RegExp(`(?:je viens|j[’']arrive|je suis|j[’']habite)\\s+(?:tout juste\\s+)?(?:de |du |des |d[’']|à |au |en )(?:la |l[’'])?(\\p{Lu}${letters}{2,20}(?:[ -]\\p{Lu}${letters}+)?)`, 'u'));
  if (home) u.from = home[1];
  const folk = s.match(/je suis (francaise?|belge|suisse|canadien|canadienne|quebecoise?|anglaise?|americaine?|allemande?|italien|italienne|espagnole?|japonaise?|australien|australienne|portugaise?)\b/);
  if (folk) u.from ||= LANDS.find(([k]) => folk[1].startsWith(k))[1];
  for (const [id, name] of Object.entries(names)) { const n = plain(name).replace(/^(pak|kakek|ibu|bu) /, ''); if (new RegExp(`\\b${n}\\b`).test(s)) { u.person = id; break; } }
  if (u.name && u.person && plain(names[u.person]).endsWith(plain(u.name))) u.person = null;            // they share a first name
  for (const [want, sign] of WANTS) if (sign.test(s)) u.wants.push(want);
  const flat = ` ${s.replace(/'/g, ' ')} `;
  const bare = name => plain(name).replace(/'/g, ' ').replace(/^(le|la|les|l) /, '');
  for (const [id, called] of Object.entries(places)) {                        // “Jalan Kayu Aya”, or “Kayu Aya”; what goes by one plain word is found by its kind
    const n = bare([called].flat()[0]), short = n.replace(/^(jalan|gang) /, '');
    if (n.includes(' ') && [n, short].some(w => flat.includes(` ${w} `))) { u.place = id; if (u.person && new RegExp(`\\b${plain(names[u.person])}\\b`).test(n)) u.person = null; break; }      // Ayu's warung is not Ayu
  }
  if (!u.place) u.place = Object.keys(places).find(id => Array.isArray(places[id]) && places[id].slice(1).some(w => flat.includes(` ${bare(w)} `))) || null;
  if (!u.place) for (const [id, sign] of Object.entries(PLACES)) if (sign.test(s)) { u.place = id; break; }
  for (const [id, sign] of Object.entries(ABOUT)) if (sign.test(s) || id === 'village' && here && ` ${s} `.includes(` ${plain(here)} `)) u.about.push(id);
  const word = s.match(/(?:comment (?:on |tu |vous )?(?:dit|dis|dites|dire)|veut dire|signifie)(?: -?on)?\s+(.+?)(?: en (?:balinais|indonesien))?$/);
  if (word) u.word = word[1].replace(/^(le mot |l'|un |une |la |le )/, '').trim();
  if (u.name) u.wants.unshift('intro');
  if (u.from) u.wants.unshift('origin');
  const drop = (a, ...than) => { if (than.some(w => u.wants.includes(w))) u.wants = u.wants.filter(w => w !== a); };
  drop('name', 'intro'); drop('how', 'news'); if (/dans la vie|metier/.test(s)) drop('doing', 'job'); drop('job', 'doing'); drop('greet', 'bye'); drop('price', 'where'); drop('hungry', 'where'); drop('praise', 'thanks', 'who'); drop('news', 'who', 'joke', 'me'); drop('who', 'where', 'teach', 'me'); drop('thanks', 'teach'); drop('greet', 'teach'); drop('sorry', 'teach'); drop('more', 'news', 'bye', 'joke'); drop('no', 'insult'); drop('help', 'where', 'offer'); drop('yes', 'how', 'greet'); drop('time', 'bye');
  if (u.wants.includes('who') && !u.person) u.wants = u.wants.filter(w => w !== 'who');
  return u;
}

const lower = t => t[0].toLowerCase() + t.slice(1), stop = t => (/[.!?…]$/.test(t) ? t : t + '.');
const HELLO = { day: ['Selamat pagi', 'Halo', 'Pagi'], dawn: ['Selamat pagi', 'Halo', 'Pagi'], golden: ['Selamat sore', 'Halo', 'Sore'], evening: ['Selamat malam', 'Halo', 'Malam'] };

/// A line of `list` not yet said in this conversation, or null.
function fresh(scene, key, list) {
  const said = (scene.memory.said ||= new Set()), left = list.filter(l => l && !said.has(l));
  if (!left.length) return null;
  const line = left[Math.floor(scene.dice() * left.length)];
  said.add(line);
  return line;
}
const pickOf = (scene, key, list) => fresh(scene, key, list) || list[Math.floor(scene.dice() * list.length)];
/// Of the town's own `lines`, those this person can say: nobody sends one to themselves. Null when none is left.
const theirs = (c, lines) => { const left = (lines || []).filter(l => !c.soul.name || !l.includes(c.soul.name)); return left.length ? left : null; };
/// Where one eats: the warung, or in a town without one, whoever has something to eat (`feeds`).
const table = c => c.spot('warung') || (c.town.feeds ? c.where(c.town.feeds) : null);

/// What someone says of a subject: what they know, what they like, or who would know better.
function on(subject, c, more = false) {
  const { soul } = c, own = soul.about?.[subject], told = own && fresh(c, subject, [own]);
  if (told) return { text: told, deeds: ['interest'] };
  if (own && more) { const next = Object.keys(soul.about).find(s => !c.memory.said?.has(soul.about[s])); if (next) { c.memory.about = next; return on(next, c); } }
  if (own) return { text: pickOf(c, 'again', ['Je t’ai dit tout ce que j’en sais. Le reste, il faut aller voir.', 'Là-dessus, je me répète déjà. Viens un matin, tu comprendras mieux.', 'Ah, tu veux que je le redise ? C’était mieux la première fois.']) };
  const wise = c.experts?.[subject], who = wise !== c.id && c.where(wise);
  if (soul.bores?.includes(subject)) return { text: `${first(CALLED[subject])} ? Ce n’est pas mon truc.` + (who ? ` Demande plutôt à ${who.name}, ${who.at}.` : ''), pin: who?.pin };
  if (who) return { text: (soul.likes?.includes(subject) ? 'J’aime ça, oui. ' : '') + pickOf(c, 'sent', [`${first(CALLED[subject])} ? ${who.name} t’en parlera mieux que moi. ${first(who.at)}.`, `Pour ça, va voir ${who.name} : ${who.at}. Dis que tu viens de ma part.`]), pin: who.pin };
  return { text: soul.likes?.includes(subject) ? `${first(CALLED[subject])}, j’aime ça. Mais je n’ai rien de malin à en dire.` : `${first(CALLED[subject])} ? Je n’y connais pas grand-chose, honnêtement.` };
}

const JOKES = ['Un visiteur demande : « C’est loin, la plage ? » Je réponds cinq minutes. Il revient une heure après : « À pied ? »', 'Tu sais pourquoi les coqs chantent à trois heures ? Personne ne leur a donné l’heure de Bali.', 'Mon voisin s’appelle Wayan. Son voisin aussi. Quand on crie « Wayan ! », tout le quartier dit « quoi ? ».', 'J’ai demandé à mon scooter d’être raisonnable. Il a calé.'];

/// One answer for one want.
const SAY = {
  greet: c => ({ text: c.memory.greeted ? pickOf(c, 'greet', ['Oui, re-bonjour !', 'Encore bonjour. On est polis, c’est bien.']) : c.soul.local ? pickOf(c, 'greet', c.sky === 'evening' ? ['Om Swastiastu, selamat malam.', 'Malam ! Om Swastiastu.'] : ['Om Swastiastu. Rahajeng rauh, bienvenue.', 'Om Swastiastu !']) : pickOf(c, 'greet', [`${HELLO[c.sky][0]} ! Je m’entraîne.`, 'Salut !']) + (c.known && c.me.name ? ` Ça fait plaisir de te revoir, ${c.me.name}.` : ''), deeds: ['greet'], did: 'greeted' }),
  intro: (c, u) => ({ text: c.me.name && plain(c.me.name) !== plain(u.name) ? `${u.name} ? Je croyais que c’était ${c.me.name}. Bon, ${u.name}, alors.` : c.known && c.me.name ? `Mais on se connaît déjà, ${u.name} !` : c.known && c.named ? `${u.name}. D’accord, je retiens.` : c.soul.name ? `${u.name}, d’accord. Moi, c’est ${c.soul.name}.` : `${u.name}. Joli prénom.`, deeds: ['intro'], facts: { name: u.name }, met: true, ask: c.me.from ? null : 'from' }),
  origin: (c, u) => ({ text: pickOf(c, 'origin', [`${u.from} ! C’est loin d’ici.`, `${u.from}… Il fait plus froid là-bas, non ?`]) + (c.soul.local ? ' Ici, on te demandera ça dix fois par jour. C’est notre façon de dire bonjour.' : ''), deeds: ['origin'], facts: { from: u.from } }),
  name: c => (c.soul.name ? { text: c.named ? `${c.soul.name}, toujours. ${c.me.name ? 'Et toi ' + c.me.name + ', je n’ai pas oublié.' : 'Et toi, au fait ?'}` : `${c.soul.name}. ${c.soul.local ? 'Et toi, siapa namanya ?' : 'Et toi ?'}`, met: true, ask: c.me.name ? null : 'name' } : { text: 'On ne se connaît pas encore.' }),
  how: c => ({ text: c.mood < -0.35 ? pickOf(c, 'how', ['Bof. Une journée longue.', 'Ça ira mieux demain.']) : c.hunger > 0.75 ? 'J’ai faim. Sinon, tout va bien.' : pickOf(c, 'how', c.soul.local ? ['Baik, ça va bien. Et toi, sudah makan ? Tu as mangé ?', 'Ça va, pelan-pelan. Et toi, tu as mangé ?', 'Bien ! Un peu chaud. Tu as mangé, toi ?'] : ['Très bien, merci. Et toi, tu as mangé ?', 'Ça va ! Et toi, tu as mangé ?']), deeds: ['chat'], ask: 'eaten' }),
  doing: c => { const back = c.soul.temper.curious > 0.55 && !c.memory.why; if (back) c.memory.why = true; return { text: stop(c.doing) + (c.with ? ` Avec ${c.with}, ça passe plus vite.` : '') + (back ? ' Et toi, qu’est-ce qui t’amène ?' : ''), deeds: ['chat'], ask: back ? 'why' : null }; },
  job: c => { const line = fresh(c, 'job', [c.soul.does]); return { text: line ? `${first(c.soul.job)}. ${line}` : `${first(c.soul.job)}, je te l’ai dit. Et là : ${lower(stop(c.doing))}`, deeds: line ? ['interest'] : [] }; },
  from: c => ({ text: c.soul.from || 'D’ici, à deux rues.', deeds: ['chat'], ask: c.me.from ? null : 'from' }),
  who: (c, u) => {
    if (u.person === c.id) return { text: 'C’est moi. En personne.', met: true };
    const tie = c.soul.ties?.[u.person], w = c.where(u.person), line = tie && fresh(c, 'tie' + u.person, [tie[2]]);
    if (!w) return { text: 'Ce nom-là, je ne le connais pas.' };
    return { text: (line || (tie ? `${w.name} ? Je t’en ai parlé.` : `${w.name} ? ${first(w.job)}. On se salue, c’est tout.`)) + ` En ce moment, ${w.they} ${w.doing}, ${w.at}.`, deeds: line ? ['interest'] : [], pin: w.pin };
  },
  where: (c, u) => {
    if (u.person && u.person === c.id) return { text: 'Juste devant toi. C’est moi.', met: true };
    if (u.person && u.person !== c.id) { const w = c.where(u.person); if (w) return { text: `${w.name} ? ${first(w.at)}. ${first(w.they)} ${w.doing}.` + (w.pin ? ' Je te le marque.' : ''), pin: w.pin }; }
    const p = c.spot(u.place);
    if (p) return { text: `${p.name} ? ${first(p.at)}.` + (p.pin ? ' Je te le marque sur la carte.' : ''), pin: p.pin };
    return c.town.where || { text: 'Je t’indiquerais bien, mais c’est plus simple avec la carte. Demande-moi plutôt le chemin de ce que tu fais en ce moment.' };
  },
  price: c => (c.sells ? { text: 'Regarde ce que j’ai, on parlera du prix après.', shop: true } : { text: `Moi, je ne vends rien.${c.town.price ? ' ' + c.town.price : ''} Et demande toujours le prix avant.`, pin: c.spot('marche')?.pin }),
  hungry: c => { const p = table(c), host = !!c.host && c.id === c.host; if (c.id === c.town.feeds) return { text: 'Alors regarde ce que j’ai.', shop: true }; return { text: host ? c.town.host || 'Alors assieds-toi. Je te sers quoi ?' : pickOf(c, 'hungry', theirs(c, c.town.hungry) || ['Cherche un warung avec beaucoup de scooters devant. C’est le meilleur guide.', 'Nasi campur, n’importe où où ça sent bon.']) + (p ? ` ${first(p.at)}.` : ''), pin: host ? null : p?.pin, shop: host }; },
  time: c => ({ text: { day: 'Le matin, encore. Le soleil n’est pas méchant.', dawn: 'Le soleil sort à peine de l’eau. C’est l’heure des pêcheurs, des coureurs et du premier café.', golden: c.sunset ? 'Bientôt le coucher du soleil. Si tu veux une place sur le sable, c’est maintenant.' : 'Bientôt le coucher du soleil. Il part derrière les toits, et la rue respire enfin.', evening: 'La nuit est tombée. L’heure de manger, ou de se taire.' }[c.sky] }),
  advice: c => ({ text: pickOf(c, 'advice', { day: [...(theirs(c, c.town.advice?.day) || []), ...(c.spot('marche') ? ['Assieds-toi au marché dix minutes sans rien acheter. C’est mieux que la visite.'] : []), 'Passe au temple avec un sarong, et demande avant de photographier.'], dawn: theirs(c, c.town.advice?.dawn) || ['Marche maintenant : dans deux heures, il fera chaud.', 'Bois un café debout, face au soleil. C’est comme ça qu’on commence, ici.'], golden: theirs(c, c.town.advice?.golden) || (c.sunset ? ['La plage, tout de suite. Tu me remercieras dans vingt minutes.', 'Achète un maïs, et regarde les gens regarder le soleil.'] : ['Marche un peu : c’est l’heure où il fait bon et où tout le monde sort.', 'Achète un maïs, et regarde la rue changer de couleur.']), evening: [...(theirs(c, c.town.advice?.evening) || ['Suis le bruit du gamelan : quelque part, un banjar répète.']), 'Marche doucement et regarde où tu poses les pieds : les offrandes brûlent encore.'] }[c.sky]), deeds: ['chat'] }),
  news: c => {
    const heard = c.rumour, own = c.gossip && fresh(c, 'gossip', [c.gossip]);
    if (heard && !c.memory.told) return { text: `On raconte que ${heard[0]}.` + (c.rep >= 0 ? ' C’est bien.' : ' Les nouvelles vont vite, ici.'), did: 'told' };
    return { text: own || pickOf(c, 'news', ['Rien. Et crois-moi, c’est une bonne nouvelle.', 'Le banjar se réunit ce soir. On va parler du parking. Longtemps.', 'Une chèvre s’est promenée dans une villa. La chèvre va bien.']), deeds: ['chat'] };
  },
  me: c => ({ text: c.rumour ? `On raconte que ${c.rumour[0]}. ` + (c.rep > 12 ? 'Les gens t’aiment bien, par ici.' : c.rep < -12 ? 'Il va falloir te rattraper. Ça se fait.' : 'Pour le reste, on attend de voir.') : c.known ? `Oui, je te remets${c.me.name ? ', ' + c.me.name : ''}. ${c.me.from ? c.me.from + ', c’est ça ?' : 'On s’est déjà parlé.'}` : 'De toi ? Rien encore. Profites-en.' }),
  teach: (c, u) => { const key = u.word && Object.keys(WORDS).find(k => u.word === k || u.word.includes(k)), w = key && WORDS[key]; return w ? { text: `« ${first(w[0])} », ${w[1]}. ${c.soul.local ? 'Vas-y, répète !' : 'Enfin, je crois. On me l’a corrigé trois fois.'}`, deeds: ['chat'] } : { text: c.soul.local ? 'Ce mot-là, je ne saurais pas te le traduire. Demande-moi merci, bonjour, pardon, ou « c’est bon ».' : 'Aucune idée, j’apprends encore. Demande à quelqu’un d’ici.', suggest: ['Comment on dit merci ?', 'Comment on dit pardon ?'] }; },
  praise: c => ({ text: pickOf(c, 'praise', c.soul.temper.warm > 0.7 ? ['Oh, suksma ! Tu vas me faire rougir.', 'C’est gentil. Je le répéterai à tout le monde.'] : ['Merci. Je fais ce que je peux.', 'Suksma. Ça fait plaisir.']), deeds: ['compliment'] }),
  thanks: c => ({ text: c.soul.local ? pickOf(c, 'thanks', ['Suksma mewali.', 'Sama-sama, de rien.']) : 'De rien !', deeds: ['thanks'] }),
  sorry: c => ({ text: c.regard < -10 ? 'Bon. On oublie, mais je m’en souviens.' : pickOf(c, 'sorry', ['Tidak apa-apa, ce n’est rien.', 'Il n’y a pas de mal.']), deeds: ['sorry'] }),
  help: c => { const w = c.spot('warung'); return { text: c.hurt ? 'Tu boites ! Assieds-toi, bois de l’eau, et ne remonte pas tout de suite sur un scooter.' : `Respire. Dis-moi ce que tu cherches. Si les rues se ressemblent trop, ${w ? `commence par le warung : ${w.at}` : 'ouvre ta carte : tout y est'}.`, pin: c.hurt ? null : w?.pin }; },
  offer: c => (c.quest?.giver === c.id ? { text: 'Justement, oui. Attends, je t’explique.', menu: true } : c.quest ? { text: `Moi, ça va. Mais ${c.quest.name} attend toujours quelque chose de toi, non ?`, deeds: ['chat'], pin: c.where(c.quest.giver)?.pin } : { text: pickOf(c, 'offer', ['C’est gentil. Aujourd’hui, je m’en sors.', 'Reviens un jour de cérémonie : là, on a toujours besoin de bras.']), deeds: ['chat'] }),
  flirt: c => court(c),
  joke: c => ({ text: fresh(c, 'joke', JOKES) || 'Je n’en ai plus. À ton tour.', deeds: ['chat'], laugh: true }),
  laugh: () => ({ text: 'Ah, ça fait du bien.', deeds: ['chat'], laugh: true }),
  insult: c => ({ text: pickOf(c, 'insult', c.soul.temper.calm > 0.7 ? ['On ne parle pas comme ça ici. Je te laisse te calmer.', 'Doucement. La colère, ça se pose par terre et on marche autour.'] : ['Pardon ? Va parler comme ça ailleurs.', 'Bon. On s’arrête là.']), deeds: ['insult'], end: true }),
  rude: () => ({ text: 'Non. On ne me parle pas comme ça. Au revoir.', deeds: ['rude'], end: true }),
  bye: c => ({ text: (c.soul.local ? pickOf(c, 'bye', ['Sampai jumpa !', 'Hati-hati di jalan, doucement sur la route.', 'Mewali, reviens quand tu veux.']) : pickOf(c, 'bye', ['À plus !', 'Bonne route !'])) + (c.me.name && c.known ? ` À bientôt, ${c.me.name}.` : ''), end: true }),
  yes: c => ({ text: pickOf(c, 'yes', ['Oui quoi ? Je t’écoute.', 'On est d’accord, alors.']) }),
  no: c => ({ text: pickOf(c, 'no', ['Bon, tant pis.', 'Comme tu veux.', 'D’accord, on n’en parle plus.']) }),
};

/// What they had asked, and what is made of the answer.
const HEARD = {
  name: (c, u) => { const m = u.text.match(new RegExp(`^\\s*(?:c[’']est\\s+)?(${letters}{2,20})[\\s.!]*$`, 'iu')); return m && !u.wants.length && !NOT_NAMES.has(plain(m[1])) ? SAY.intro(c, { name: first(m[1]) }) : null; },
  from: (c, u) => { const m = u.text.match(new RegExp(`^\\s*(?:de |du |d[’']|des )?(?:la |l[’'])?(\\p{Lu}${letters}{2,20}(?:[ -]\\p{Lu}${letters}+)?)[\\s.!]*$`, 'u')); return m && !u.person ? SAY.origin(c, { from: m[1] }) : null; },
  eaten: (c, u) => (u.wants.includes('no') ? c.id === c.town.feeds ? { text: 'Pas encore ? Alors regarde ce que j’ai.', shop: true, deeds: ['chat'] } : { text: c.host && c.id === c.host ? c.town.hostEaten || 'Pas encore ? Assieds-toi. Je m’en occupe.' : c.town.eaten ? `${c.town.eaten} ${first(table(c)?.at || 'C’est tout près')}.` : 'Pas encore ? Alors va manger, on parlera après.', pin: table(c)?.pin, deeds: ['chat'] } : u.wants.includes('yes') ? { text: 'Bien. Un ventre vide dit des bêtises.', deeds: ['chat'] } : null),
  why: (c, u) => {
    const s = plain(u.text), then = /vacances|repos|voyage|decouvr|visit/.test(s) ? 'Des vacances. Alors ne remplis pas tes journées : ici, le meilleur arrive quand on attend.' : /travail|boulot|bosse|projet/.test(s) ? 'Pour travailler ? Alors apprends d’abord à t’arrêter à midi.' : /je sais pas|sais pas|aucune idee|rien|hasard/.test(s) ? 'Au moins, c’est honnête. Assieds-toi quelque part, ça viendra.' : null;
    return then ? { text: then, deeds: ['interest'] } : u.about[0] && !u.wants.length ? { text: `Pour ${CALLED[u.about[0]]} ! ` + on(u.about[0], c).text, deeds: ['interest'] } : null;
  },
  subject: (c, u) => (u.wants.includes('yes') ? on(c.memory.about, c) : u.wants.includes('no') ? { text: 'D’accord. On parle d’autre chose.' } : null),
};

/// Three things one might say next: what fits the person, the moment and what was just said.
export function ideas(c) {
  const m = c.memory, done = m.done ||= new Set(), out = [], add = l => { if (!out.includes(l)) out.push(l); };
  if (!m.greeted) add(c.soul.local ? 'Om Swastiastu' : 'Salut !');
  if (!c.named) add('Comment tu t’appelles ?');
  if (!done.has('doing')) add('Tu fais quoi, là ?');
  const friend = Object.keys(c.soul.ties || {}).find(id => c.where(id) && !done.has(id));
  const subject = [...(c.soul.likes || []), ...Object.keys(c.soul.about || {})].find(s => c.soul.about?.[s] && !m.said?.has(c.soul.about[s]));
  if (subject) add(`Et ${CALLED[subject]}, alors ?`);
  if (friend) add(`Tu connais ${c.where(friend).name} ?`);
  for (const [want, words] of [['job', 'C’est quoi, ton métier ?'], ['news', 'Quoi de neuf ?'], ['advice', 'Tu me conseilles quoi ?'], ['joke', 'Une blague ?']]) if (!done.has(want)) add(words);
  return out.slice(0, 3);
}

/// The town's own engine: rules, a memory, no service.
export const LOCAL = { id: 'local', reply({ said, scene: c }) {
  const u = understand(said, c.names, c.here, c.places), m = c.memory, parts = [], out = { text: '', deeds: [], facts: {}, pin: null, end: false, suggest: null, shop: false, menu: false, met: false, laugh: false };
  const done = m.done ||= new Set();
  u.wants.forEach(w => done.add(w)); if (u.person) done.add(u.person);
  m.turns = (m.turns || 0) + 1;
  const take = r => {
    if (!r) return;
    if (r.text) parts.push(r.text);
    out.deeds.push(...r.deeds || []); Object.assign(out.facts, r.facts); out.pin ||= r.pin || null; out.end ||= !!r.end; out.shop ||= !!r.shop; out.menu ||= !!r.menu; out.met ||= !!r.met; out.laugh ||= !!r.laugh; out.suggest ||= r.suggest || null;
    if (r.did) m[r.did] = true;
    if (r.ask !== undefined) m.wait = r.ask;
  };
  const waited = m.wait; m.wait = null;
  const heard = (waited && HEARD[waited]?.(c, u)) || (!c.me.from && /^(de|du|d['’]|des)\s*\p{Lu}/u.test(u.text) && HEARD.from(c, u)) || null;
  const grave = u.wants.find(w => w === 'rude' || w === 'insult');
  if (grave) take(SAY[grave](c, u));
  else if (heard) take(heard);
  else if (c.regard < -30 && !u.wants.some(w => ['sorry', 'bye', 'help'].includes(w))) { take({ text: pickOf(c, 'cold', ['Je n’ai pas très envie de parler.', 'Pas maintenant. Tu sais pourquoi.', 'Commence par t’excuser, on verra après.']) }); out.suggest = ['Pardon, vraiment', 'Au revoir']; }
  else {
    const wants = u.wants.filter(w => SAY[w]), strong = wants.filter(w => !['greet', 'more', 'yes', 'no', 'laugh', 'thanks', 'praise', 'how'].includes(w)), light = wants.filter(w => !strong.includes(w));
    if (light.includes('greet')) take(m.greeted && strong.length ? null : SAY.greet(c, u));
    for (const w of strong.slice(0, 2)) take(SAY[w](c, u));
    if (!strong.length) {
      const subject = u.about[0];
      if (subject) { m.about = subject; take(on(subject, c)); }
      else if (u.person && !light.length) take(SAY.who(c, u));
      else if (u.wants.includes('more')) take(on(m.about || c.soul.likes?.find(s => c.soul.about?.[s]) || 'village', c, true));
      else for (const w of light.filter(w => w !== 'greet' && w !== 'more').slice(0, 1)) take(SAY[w](c, u));
    }
  }
  if (!parts.length) {                                              // not understood: say so, and hold out something that would be
    m.puzzled = (m.puzzled || 0) + 1;
    const odd = plain(said).split(' ').filter(w => w.length > 5).sort((a, b) => b.length - a.length)[0], subject = c.soul.likes?.find(s => c.soul.about?.[s] && s !== m.about);
    take({ text: m.puzzled > 2 ? 'Décidément, on ne se comprend pas. Montre-moi du doigt, ou demande-moi autre chose.' : odd && m.puzzled === 1 ? `« ${odd} » ? Là, je ne te suis pas.` + (subject ? ` Moi, c’est plutôt ${CALLED[subject]}.` : '') : 'Pardon, je n’ai pas compris. Tu peux le dire autrement ?' });
    if (subject) { m.about = subject; m.wait = 'subject'; }
  } else m.puzzled = 0;
  if (!out.end && c.tipsy > 55 && !m.smelt) { m.smelt = true; parts.push('Dis, tu as bu ? Assieds-toi un peu.'); out.deeds.push('tipsy'); }
  if (!out.end && c.busy && m.turns >= 7 && m.turns % 4 === 3) parts.push('Il va falloir que j’y retourne, tu sais.');
  out.text = parts.join(' ');
  return out;
} };

/// The first words, when the visitor walks up: `null` when the person would rather be left alone.
export function opening(c) {
  const name = c.known && c.me.name ? `, ${c.me.name}` : '', hi = HELLO[c.sky][c.soul.temper.warm > 0.6 ? 1 : 0];
  if (c.regard < -30) return `Ah. C’est toi.${c.rumour ? ` On m’a dit que ${c.rumour[0]}.` : ''}`;
  if (c.recent === 'strike' || c.recent === 'shove') return 'Reste où tu es. On peut se parler d’ici.';
  if (c.feels === 'afraid') return 'Doucement… Qu’est-ce que tu me veux ?';
  if (c.feels === 'cross' || c.feels === 'upset') return 'Quoi, encore ? Tu as quelque chose à me dire ?';
  if (c.hurt) return 'Ça va ? Tu boites !';
  if (c.recent === 'bump') return `${hi}. Tu regardes devant toi, maintenant ?`;
  if (c.recent === 'aid' && c.known) return `${hi}${name} ! Je n’ai pas oublié ton coup de main.`;
  if (c.sang) return `${hi}${name} ! C’était toi, la chanson ? On t’a entendu jusqu’ici.`;
  if (c.recent === 'dance' && c.known) return `${hi}${name} ! J’ai encore mal aux pieds de notre danse.`;
  if (c.heard) return `${hi} ! Toi, tu dois être ${c.heard.name}. ${c.heard.from} m’a parlé de toi.`;
  if (c.tipsy > 55) return `${hi}… Doucement, doucement. Ça tangue ?`;
  if (c.known && c.level >= 3) return `${hi}${name} ! ${c.mood < -0.35 ? 'Tu tombes bien, j’ai besoin de parler.' : 'Je me demandais quand tu passerais.'}`;
  if (c.known) return `${hi}${name}. ${stop(c.doing)}`;
  if (c.rumour && Math.abs(c.rep) > 10) return `${hi}. C’est de toi qu’on parle ? On raconte que ${c.rumour[0]}.`;
  if (c.busy) return `${hi}. ${stop(c.doing)} Mais dis-moi.`;
  return c.soul.local ? `${c.sky === 'evening' ? 'Malam' : 'Om Swastiastu'} ! Mau ke mana ? Tu vas où comme ça ?` : `${hi} ! Tu connais le coin ?`;
}

/// What is called out across the street to someone one does not stop for.
export const hailing = (c, dice) => { const l = c.regard < -20 ? [] : c.known && c.me.name ? [`${c.me.name} !`, `Halo ${c.me.name} !`] : c.soul.local ? (c.sky === 'evening' ? ['Malam !', 'Halo !'] : c.sky === 'golden' ? ['Sore !', 'Halo !'] : ['Pagi !', 'Halo !', 'Mau ke mana ?']) : ['Hello !', 'Salut !']; return l[Math.floor(dice() * l.length)] || null; };

/// Two people who talk to each other: [[0 or 1, line], ...]. `tie`: how the first stands with the second.
export function chatter(a, b, { sky, rumour, dice, heat = false }) {
  const pick = list => list[Math.floor(dice() * list.length)], both = a.likes?.find(s => b.likes?.includes(s)), out = [];
  if (heat) return pick([[[0, 'Tu t’es encore garé devant mon étal !'], [1, 'Deux minutes ! Je livrais.'], [0, 'Deux minutes de Mengwi, ça fait une heure.'], [1, 'Bon, bon. Je bouge.']], [[0, 'Quinze mille ? Hier, c’était douze.'], [1, 'Hier, il n’avait pas plu.'], [0, 'Treize, et je reviens demain.'], [1, 'Quatorze. Et tu reviens demain quand même.']]]);
  if (rumour && dice() < 0.4) return [[0, `Tu as su ? ${first(rumour[1])}.`], [1, pick(['Non ! Qui ça ?', 'Déjà au courant.', 'Tout se sait, ici.'])], [0, pick(['Tu verras bien.', 'Attends la suite.'])]];
  if (both && a.about?.[both]) out.push([0, a.about[both]], [1, pick(['Ça, c’est vrai.', 'Tu dis ça tous les jours.', 'Ha ! Et tu as raison.', 'Moi, je dis le contraire, mais bon.'])]);
  else out.push(...pick([[[0, 'Sudah makan ?'], [1, 'Belum. Pas encore. On y va ?'], [0, 'Cinq minutes, je termine.']], [[0, 'Il fait chaud, non ?'], [1, 'Il fait toujours chaud.'], [0, 'Oui, mais aujourd’hui on le remarque.']], [[0, 'Tu viens au banjar, ce soir ?'], [1, 'S’il y a du café.'], [0, 'Il y a du café.']]]));
  if ((sky === 'golden' || sky === 'dawn') && dice() < 0.5) out.push([0, 'Regarde ce ciel.']);
  return out;
}
