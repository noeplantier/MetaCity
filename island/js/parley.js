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
import { dayLine, faultLine, fondLine, lackLine, moodLine, projectLine, recallLine, waryLine } from './minds.js';

/// Lower case, no accents, plain apostrophes and single spaces.
export const plain = text => String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`´]/g, "'").replace(/œ/g, 'oe').replace(/[^a-z0-9' -]/g, ' ').replace(/\s+/g, ' ').trim();

/// What a sentence may want, the most pressing first.
const WANTS = [
  ['rude', /\b(sex|sleep with (me|you)|tits|boobs|naked|nudes?|coucher avec|baiser?|seins|sexe|cul)\b/],
  ['insult', /\b(stupid|idiot|moron|asshole|bastard|bitch|shut up|fuck\w*|piss off|get lost|screw you|dumbass|loser|jerk|you stink|(you are|you're) (so |really |an? )*(ugly|dumb|useless|disgusting|ridiculous)|connard|connasse|con(ne)?|idiote?|imbecile|abrutie?|debile|ta gueule|ferme[- ]la|va te faire|salaud|salope|pute|encule|degage|casse[- ]toi|bodoh|tu pues|tu es (nul|nulle|moche|bete)|t'es (nul|nulle|moche|bete))\b/],
  ['help', /\b(help me|i need (some )?(help|a doctor)|(i am|i'm) (lost|hurt|injured|sick|ill)|it hurts|call a doctor|au secours|a l'aide|aide[- ]moi|aidez|besoin d'(aide|un medecin)|(suis|me suis) perdue?|blessee?|malade|j'ai mal|tolong)\b/],
  ['offer', /\b((can|may|could|shall) (i|we) (help|give (you )?a hand|do anything)|do you need (a hand|help|anything|someone|somebody)|need a hand|let me help|any(thing| work) (i can do|for me)|can i be of|(je|puis|peux|on) .*\baider?\b|un coup de main|besoin de (quelqu'un|bras)|je peux t'aider|du travail pour moi)\b/],
  ['sorry', /\b(excuse me|pardon me|i apologi[sz]e|apolog\w+|my bad|pardon|desolee?|excuse[sz]?|excuse[- ]moi|maaf|sorry)\b/],
  ['bye', /\b(good ?bye|see you( soon| later| tomorrow| around)?|good night|have a (good|nice|great|lovely) (day|evening|night|trip|one|time)|take care|(i|we)('ve| have)? (got to|gotta|must|should|have to|need to) (go|run|leave)|(i'm|i am) off|i'll (leave you|let you go|be going)|later|au revoir|a plus|a bientot|a demain|a la prochaine|ciao|bonne (journee|soiree|nuit|route|continuation)|sampai jumpa|bye|je (dois|vais) (y aller|te laisser|partir|filer)|je file|je te laisse)\b/],
  ['me', /\b((tell|say|said|saying|think|know|hear|heard|talk\w*)\b.* (about|of) me\b|my reputation|do you (know|remember|recogni[sz]e) me|have we met|remember me|(dit|dis|raconte|parle|pense)[a-z-]* .*\bde moi\b|ma reputation|tu me connais|te souviens de moi|tu te rappelles de moi|on se connait)\b/],
  ['teach', /\b(how (do|would|can|should) (you|i|we|one) say|how to say|(what does|what do) .* mean|what( is|'s) .* in (balinese|indonesian)|in (balinese|indonesian)|teach me|comment (on |tu |vous )?(dit|dis|dites|dire)|ca veut dire|que veut dire|que signifie|en (balinais|indonesien))\b/],
  ['flirt', /\b((are you|you) (single|married|seeing (anyone|someone))|i (really )?(like|love|fancy|adore) you|go out with me|a date|on a date|your (phone )?number|kiss( me)?|sweetheart|darling|in love|marry me|(drink|dinner|coffee) with me|boyfriend|girlfriend|(you are|you're) (so |very |really )?(cute|gorgeous|hot|handsome|pretty|beautiful|attractive|sexy|charming)|celibataire|tu me plais|je t'aime|sortir (avec (moi|toi)|ensemble)|on sort ensemble|sors avec moi|rendez-vous|ton numero|embrasser?|bisous?|mon coeur|cherie?|amoureu[a-z]+|epouse[- ]moi|un verre avec moi)\b/],
  ['name', /\b(your (first )?name|who are you|what are you called|what do (they|people|i) call you|ton (nom|prenom)|t'? ?app?ell?es?|qui es[- ]tu|(tu es|t'es) qui|siapa nama|a qui (j'ai|je))\b/],
  ['project', /\b(working (on|towards?)|your (projects?|dreams?|goals?|plans)|saving (up )?for|(do|what) you (hope|dream|wish)( for| of)?|dream of|looking forward to|coming along|ton projet|tes projets|ton reve)\b/],
  ['day', /\b(your (day|days|routine|schedule)( like)?(?! yet)|a normal day|what (do|will|are) you (do|doing) (later|tonight|today|tomorrow|this (evening|afternoon|morning))|your plans for|ta journee|tes journees)\b/],
  ['job', /\b((your|the) (job|work|profession|trade)|for a living|what do you do(?! (today|now|here|tonight|for fun))|where do you work|do you work|metier|dans la vie|ton (travail|boulot|job)|tu (travailles|bosses)|kerja apa)\b/],
  ['doing', /\b(what('re| are) you (doing|up to|making|eating|drinking|reading|selling|cooking|waiting|looking|watching)|are you (waiting|working|resting)|are you busy|tu fais quoi|que fais[- ]tu|qu'est[- ]ce que tu (fais|fabriques|manges|bois|attends|regardes)|en train de|lagi apa|tu (attends|regardes|manges|bois) quoi)\b/],
  ['from', /\b(where (are|do) you (come )?from|where do you live|are you (from|local|balinese)|(from|born) (around )?here|tu viens d'ou|d'ou (viens|tu viens|es)|tu es d'ici|t'es d'ici|dari mana|tu habites|tu vis ou|nee? ici)\b/],
  ['where', /\b(where('s| is| can| could| should| to|(?! (are|do|did|were) you))|how (do|can) (i|we|you) (get|go|reach|find)|how to get|which way|the way to|directions?|looking for|have you seen|is there (a|an|any)|find|ou (est|se|sont|trouver|puis|peut|je|on|y a|aller|manger|boire|dormir|acheter)|c'est ou|comment (aller|on va|je vais|y aller)|le chemin|je cherche|direction|di mana|(tu as|t'as|as[- ]tu) vu|tu sais ou)\b/],
  ['who', /\b(do you know|who( is|'s)|how( is|'s)(?! (it|life|everything|the family|your))|tell me about|(what|anything) about|what do you think (of|about)|your opinion|and (?=[a-z]+ ?$)|tu connais|c'est qui|qui est|parle[- ]moi de|penses?[- ](tu )?(quoi )?de|ton avis sur|et (?=[a-z]+ ?$))/],
  ['price', /\b(how much|price|costs?|expensive|cheap|for sale|do you sell|selling|buy|combien|prix|coute|berapa|c'est cher|tu vends|a vendre|acheter)\b/],
  ['hungry', /\b((i'm|i am|we're|we are) (so |very )?(hungry|thirsty|starving)|(something|anything|what|where) .*\b(eat|drink)|let's eat|(good|nice|best) (restaurant|warung|food|place to eat)|a (coffee|beer|drink)|j'ai (faim|soif)|on mange|quoi manger|bon (resto|restaurant|warung)|lapar|haus|un cafe|boire un)\b/],
  ['time', /\b(what time|what( is|'s) the time|got the time|quelle heure|l'heure|jam berapa)\b/],
  ['advice', /\b(advice|recommend\w*|suggest\w*|what (should|can|could|shall) (i|we) (do|see|visit|try)|(what to|things to|something to|anything to|places to|worth) (do|see|seeing|visit)\b|do tonight|any (ideas?|tips?)|conseil[a-z]*|recommandes?|(que|quoi) (faire|voir|visiter)|(je|on) (peux|peut|pourrais|pourrait|dois) (faire|voir|visiter)|faire ce soir|a voir|a faire|une idee|que me|on fait quoi)\b/],
  ['news', /\b(what( is|'s) (new|up|happening|going on)|(any|the|what) news|gossip|rumou?rs?|(tell me|how was) (something|everything|(about )?your day)|quoi de neuf|des nouvelles|se passe|potins?|rumeurs?|racontes?[- ]?(moi)?|apa kabar baru|quelles nouvelles)\b/],
  ['how', /\b(how are you|how( is|'s) (it going|life|everything|the family)|how have you been|how do you feel|(are )?you (ok|okay|all right|alright|well|fine)|slept well|ca va|comment (tu )?(vas|va)|apa kabar|la forme|tu vas bien|bien dormi|sudah makan)\b/],
  ['joke', /\b(jokes?|make me laugh|something funny|funny|tell me a story|blague|fais[- ]moi rire|drole|rigoler?|une histoire)\b/],
  ['praise', /\b(beautiful|lovely|wonderful|amazing|awesome|magnificent|superb|brilliant|well done|(great|good|nice) (work|job|food|music|place|one)|i (really )?(like|love) (your|this|it)|(so|very|really) (good|pretty|nice|beautiful)|you (dance|cook|play|work|sing) (very |so |really )?(well|beautifully)|it's (so |very |really )?(good|great|perfect)|(you are|you're) (so |very |really )?(kind|nice|sweet|funny|great|lovely|good)|delicious|perfect|bravo|magnifique|superbe?|genial|j'(aime|adore) (bien |beaucoup )?(ton|ta|tes|ce|votre)|joli[es]?|tres (beau|belle|bon|bien)|tu (danses|cuisines|joues|travailles|chantes) (tres )?bien|sympa|gentil(le)?|c'est (beau|bon|delicieux|parfait)|enak|bagus|cantik)\b/],
  ['thanks', /\b(thanks?( you)?|cheers|merci|suksma|terima kasih|makasih)\b/],
  ['greet', /\b(good (morning|afternoon|evening|day)|nice to meet you|pleased to meet you|hiya|howdy|bonjour|bonsoir|salut|hello|hey|coucou|om swastiastu|om swastyastu|swast[iy]astu|selamat (pagi|siang|sore|malam|datang)|halo|hi|yo)\b/],
  ['more', /\b(more|something else|what else|go on|and then|really|why(?! not)|is that so|keep going|encore|autre chose|continue|et apres|et alors|ensuite|dis[- ]m'en plus|vas[- ]y|ah bon|vraiment|pourquoi)\b/],
  ['laugh', /\b((ha){2,}|ah ah|mdr|lol|ptdr|(hi){2,})\b/],
  ['no', /\b(no|nah|not (really|yet|at all|much|now)|never|i haven't|non|pas (vraiment|trop|encore|du tout)|tidak|nope|jamais|belum)\b/],
  ['yes', /\b(yeah|yep|sure|of course|all right|alright|gladly|absolutely|certainly|why not|i (have|did|do|am)$|i have eaten|already|i ate|oui|ouais|ok|okay|d'accord|bien sur|ya|iya|yes|volontiers|carrement|avec plaisir|sudah|evidemment)\b/],
];
const ABOUT = {
  riz: /\b(rice|paddy|paddies|harvest\w*|fields?|terraces?|riz|rizieres?|subak|recoltes?|sawah|champs?|padi)\b/, cuisine: /\b(cook\w*|recipes?|dish(es)?|spic(e|es|y)|meals?|food|eat(ing)?|cuisin\w*|recettes?|plats?|nasi|mie|goreng|sambal|epices?|repas|nourriture|manger|restaurants?)\b/, surf: /\b(surf\w*|waves?|boards?|surf\w*|vagues?|planches?|swell|houle)\b/, mer: /\b(sea|ocean|fish\w*|boats?|currents?|swim\w*|beach(es)?|mer|ocean|peche\w*|poissons?|bateaux?|jukung|courants?|nager|baignade|plage)\b/,
  temple: /\b(offerings?|pray\w*|ceremon(y|ies)|gods?|temples?|pura|offrandes?|canang|prier\w*|prieres?|ceremonies?|dieux?|religion|sarong|procession)\b/, musique: /\b(music|danc\w*|sing(ing|er|ers)?|songs?|drums?|musique|gamelan|gangsa|gong|danse\w*|concerts?|chant\w*|legong)\b/, marche: /\b(markets?|mango(es)?|mangosteens?|vegetables?|bananas?|(?:le|du|au|ce|un|de) marche|fruits?|mangues?|mangoustans?|legumes|ramboutans?|bananes?)\b/, scooter: /\b(motorbikes?|traffic|roads?|driv(e|er|ing)|rid(e|ing)|licen[cs]e|helmet|petrol|engine|scooters?|motos?|circulation|route|conduire|permis|casque|essence|moteur|trafic)\b/,
  famille: /\b(family|child(ren)?|kids?|brothers?|sisters?|mother|father|husband|wife|daughter|son|famille|enfants?|freres?|soeurs?|parents?|mere|pere|mari|femme|fils|fille)\b/, touristes: /\b(tourists?|visitors?|foreigners?|travell?ers?|touristes?|visiteurs?|etrangers?|voyageurs?|expats?|bule)\b/, meteo: /\b(weather|rain\w*|hot|heat|sun(ny|shine)?|storms?|monsoon|wind(y)?|temps qu'il|meteo|pluie|pleut|pleuvoir|chaud|chaleur|soleil|orage|mousson|vent)\b/, animaux: /\b(animals?|dogs?|cats?|hens?|chickens?|ducks?|monkeys?|roosters?|macaques?|animaux|chiens?|chats?|poules?|canards?|singes?|coqs?)\b/,
  travail: /\b(work\w*|salary|money|boss|office|travail|boulot|salaire|argent|patron|bureau)\b/, village: /\b(neighbou?rhood|before|change[ds]?|village|quartier|bali|banjar|avant|changer?|villas?)\b/, sport: /\b(sports?|run(ning)?|work ?out|fitness|stretch\w*|sport|yoga|courir|jogging|muscu\w*|salle|gym|forme physique|etirements?)\b/, soir: /\b(evenings?|nights?|night ?out|go(ing)? out|bars?|part(y|ies)|tonight|beers?|nightlife|soirees?|sortir|bars?|fetes?|danser|ce soir|biere|nuit)\b/,
};
const PLACES = {
  warung: /\b(eat|lunch|dinner|drink|coffee|food|warung|manger|resto|restaurant|dejeuner|diner|boire|cafe)\b/, marche: /\b(market|(?:le|du|au|ce|un|de) marche|fruits?)\b/, temple: /\b(gate|temple|pura|porte)\b/, plage: /\b(beach|sea|sand|swim|sunset|plage|mer|ocean|sable|nager|pantai|coucher de soleil)\b/, riziere: /\b(rice( fields?)?|paddy|paddies|fields?|rizieres?|riz|champs?|subak)\b/,
  surf: /\b(boards?|planches?|shaper|surf)\b/, argent: /\b(cash( machine)?|money|withdraw|bank|notes?|distributeur|argent|retirer|banque|atm|billets?)\b/,
  sport: /\b(fitness|weights|salle|gym|muscu\w*)\b/, banjar: /\bbanjar\b/, falaise: /\b(cliffs?|viewpoint|lookout|view|falaises?|point de vue|panorama)\b/, port: /\b(harbou?r|quays?|piers?|pontoons?|ferry|ticket (desk|office)|ports?|quais?|pontons?|embarcad\w*|billetterie)\b/, patung: /\b(statues?|monuments?|memorial|sculptures?|patung)\b/, parkir: /\b(car parks?|parking( lot)?|parkir|park my (scooter|car|bike))\b/, rue: /\b(street|shops?|rue|avenue|boutiques?|shopping)\b/,
};
const WORDS = { 'thank you': ['suksma', 'in Balinese, and “terima kasih” in Indonesian'], hello: ['Om Swastiastu', 'in Balinese. For a simple good morning, “selamat pagi”'], goodbye: ['sampai jumpa', 'in Indonesian'], sorry: ['maaf', 'in Indonesian. To get past someone: “permisi”'], please: ['tolong', 'in Indonesian'],
  'it\'s good': ['enak', 'if you eat it, “bagus” for the rest'], delicious: ['enak', 'in Indonesian'], friend: ['teman', 'in Indonesian'], water: ['air', 'and you say it “a-yer”'], rice: ['nasi', 'when it’s cooked, “padi” when it’s growing'], beach: ['pantai', 'in Indonesian'], careful: ['hati-hati', 'in Indonesian'], slowly: ['pelan-pelan', 'in Indonesian'],
  'how much': ['berapa', 'in Indonesian'], yes: ['ya', 'in Indonesian'], no: ['tidak', 'in Indonesian. But here we often say “belum”: not yet'], 'good night': ['selamat malam', 'in Indonesian'], eat: ['makan', 'in Indonesian'], drink: ['minum', 'in Indonesian'], beautiful: ['indah', 'for a landscape, “bagus” for the rest'] };
/// The same, asked in other words.
const ALSO = { thanks: 'thank you', merci: 'thank you', hi: 'hello', 'good morning': 'hello', bonjour: 'hello', bye: 'goodbye', 'au revoir': 'goodbye', 'excuse me': 'sorry', pardon: 'sorry', 'c\'est bon': 'it\'s good', good: 'it\'s good', ami: 'friend', eau: 'water', riz: 'rice', plage: 'beach', 'watch out': 'careful', attention: 'careful', slow: 'slowly', combien: 'how much', oui: 'yes', non: 'no', 'bonne nuit': 'good night', pretty: 'beautiful', beau: 'beautiful' };
const phrase = word => { if (!word) return null; const has = k => ` ${word} `.includes(` ${k} `), k = Object.keys(WORDS).find(has) || ALSO[Object.keys(ALSO).find(has)]; return k ? WORDS[k] : null; };
const LANDS = [['fr', 'France'], ['bel', 'Belgium'], ['swi', 'Switzerland'], ['sui', 'Switzerland'], ['can', 'Canada'], ['que', 'Quebec'], ['eng', 'England'], ['ang', 'England'], ['bri', 'Britain'], ['iri', 'Ireland'], ['scot', 'Scotland'], ['am', 'America'], ['ger', 'Germany'], ['all', 'Germany'], ['ita', 'Italy'], ['spa', 'Spain'], ['esp', 'Spain'], ['jap', 'Japan'], ['aus', 'Australia'], ['por', 'Portugal'], ['dut', 'the Netherlands'], ['ind', 'India'], ['kor', 'Korea'], ['chi', 'China'], ['bra', 'Brazil']];
const FOLK = 'french|belgian|swiss|canadian|english|british|irish|scottish|american|german|italian|spanish|japanese|australian|portuguese|dutch|indian|korean|chinese|brazilian|francaise?|belge|suisse|canadien(?:ne)?|quebecoise?|anglaise?|americaine?|allemande?|italien(?:ne)?|espagnole?|japonaise?|australien(?:ne)?|portugaise?';
const NOT_NAMES = new Set([...'lost tired happy sorry here just new alone fine good okay ok not very so from in on off a an the ready glad sick ill hungry thirsty back hurt single married busy late later looking going leaving waiting perdu perdue fatigue fatiguee content contente desole desolee ici la en un une de du pas tres bien malade le plus avec seul seule venu venue pret prete nouveau nouvelle ravi ravie'.split(' '), ...FOLK.replace(/\(\?:(\w+)\)\?/g, '').replace(/e\?/g, 'e').split('|'), 'francais', 'anglais']);
/// Words worth recognising with a letter wrong, missing or too many.
const VOCABULARY = 'hello thank thanks sorry excuse temple beach warung market scooter surfing offering ceremony music gamelan dancing cooking recipe family children tourist visitor animal neighbourhood village advice recommend beautiful delicious wonderful called where looking bonjour bonsoir merci suksma swastiastu hungry thirsty working harbour weather'.split(' ');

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
/// English as it is typed in a hurry.
const SHORT = { u: 'you', ur: 'your', r: 'are', im: "i'm", ive: "i've", dont: "don't", whats: "what's", wheres: "where's", whos: "who's", hows: "how's", youre: "you're", youve: "you've", lets: "let's", wanna: 'want to', gonna: 'going to', gotta: 'got to', thx: 'thanks', ty: 'thanks', pls: 'please', plz: 'please', doin: 'doing', goin: 'going', sup: "what's up", wya: 'where are you', cya: 'see you' };
const spelt = w => (Object.hasOwn(SHORT, w) ? SHORT[w] : w);
/// `own`: the words of the town's own places, which are right as they are (a “beech” is no “beach”).
const mended = (s, own) => s.split(' ').map(spelt).join(' ').split(' ').map(w => (w.length < 5 || own.has(w.replace(/^[a-z]'/, '')) || VOCABULARY.includes(w) || w.endsWith('s') && VOCABULARY.includes(w.slice(0, -1)) ? w : VOCABULARY.find(v => v.length > 4 && v[0] === w[0] && near(w, v)) || w)).join(' ');

const letters = "[\\p{L}\\p{M}'’-]", first = raw => raw && raw[0].toUpperCase() + raw.slice(1);

/// What `text` wants: { wants: [...], about: [...], person, place, name, from, word, text }. `names`: { id: first name };
/// `here`: the town, whose name stands for the neighbourhood; `places`: { id: name }, those one may ask for by name, or
/// { id: [name, …] } with what else they are called (“the dyke”).
export function understand(text, names = {}, here = '', places = {}) {
  const raw = String(text).trim(), own = new Set(Object.values(places).flat().flatMap(n => plain(n).split(/[ ']/))), s = mended(plain(raw), own), u = { text: raw, wants: [], about: [], person: null, place: null, name: null, from: null, word: null };
  const called = raw.match(new RegExp(`(?:i[’']?m called|my name(?: is|[’']s)|call me|nama saya|je m[’']appelle|moi,? c[’']est|mon (?:pr[ée]nom|nom)(?: est|,? c[’']est))\\s+(${letters}{2,20})`, 'iu')) || raw.match(new RegExp(`(?:^|[\\s,.!])(?:[Ii][’']?m|I am|i am|[Jj]e suis)\\s+(\\p{Lu}${letters}{1,20})`, 'u'));
  if (called && !NOT_NAMES.has(plain(called[1]))) u.name = first(called[1].replace(/['’-]+$/, ''));
  const home = raw.match(new RegExp(`(?:[Ii](?:[’']m| am| come| live|[’']ve just (?:come|arrived))|[Jj]e viens|[Jj][’']arrive|[Jj]e suis|[Jj][’']habite)\\s+(?:just\\s+|tout juste\\s+)?(?:from |in |de |du |des |d[’']|à |au |en )(?:the |la |l[’'])?(\\p{Lu}${letters}{2,20}(?:[ -]\\p{Lu}${letters}+)?)`, 'u'));
  if (home) u.from = home[1];
  const folk = s.match(new RegExp(`(?:i'm|i am|je suis) (?:an? )?(${FOLK})\\b`));
  if (folk) u.from ||= LANDS.find(([k]) => folk[1].startsWith(k))[1];
  for (const [id, name] of Object.entries(names)) { const n = plain(name).replace(/^(pak|kakek|ibu|bu) /, ''); if (new RegExp(`\\b${n}\\b`).test(s)) { u.person = id; break; } }
  if (u.name && u.person && plain(names[u.person]).endsWith(plain(u.name))) u.person = null;            // they share a first name
  for (const [want, sign] of WANTS) if (sign.test(s)) u.wants.push(want);
  const flat = ` ${s.replace(/'/g, ' ')} `;
  const bare = name => plain(name).replace(/'/g, ' ').replace(/^(the|le|la|les|l) /, '');
  for (const [id, called] of Object.entries(places)) {                        // “Jalan Kayu Aya”, or “Kayu Aya”; what goes by one plain word is found by its kind
    const n = bare([called].flat()[0]), short = n.replace(/^(jalan|gang) /, '');
    if (n.includes(' ') && [n, short].some(w => flat.includes(` ${w} `))) { u.place = id; if (u.person && new RegExp(`\\b${plain(names[u.person])}\\b`).test(n)) u.person = null; break; }      // Ayu's warung is not Ayu
  }
  if (!u.place) u.place = Object.keys(places).find(id => Array.isArray(places[id]) && places[id].slice(1).some(w => flat.includes(` ${bare(w)} `))) || null;
  if (!u.place) for (const [id, sign] of Object.entries(PLACES)) if (sign.test(s)) { u.place = id; break; }
  for (const [id, sign] of Object.entries(ABOUT)) if (sign.test(s) || id === 'village' && here && ` ${s} `.includes(` ${plain(here)} `)) u.about.push(id);
  const word = u.wants.includes('teach') && s.match(/(?:how (?:do|would|can|should) (?:you|i|we|one) say|how to say|what (?:does|do|is)|what's|comment (?:on |tu |vous )?(?:dit|dis|dites|dire)|veut dire|signifie)(?: -?on)?\s+(.+?)(?: mean)?(?: (?:in|en) (?:balinese|indonesian|balinais|indonesien))?$/);
  if (word) u.word = word[1].replace(/^(the word |the |an? |le mot |l'|un |une |la |le )/, '').trim();
  if (!u.person) u.wants = u.wants.filter(w => w !== 'who');
  if (u.name) u.wants.unshift('intro');
  if (u.from) u.wants.unshift('origin');
  const drop = (a, ...than) => { if (than.some(w => u.wants.includes(w))) u.wants = u.wants.filter(w => w !== a); };
  drop('name', 'intro'); drop('job', 'project', 'day'); drop('doing', 'project', 'day'); drop('news', 'day'); drop('advice', 'day'); drop('who', 'project'); drop('where', 'project'); drop('how', 'news', 'day', 'project'); if (/dans la vie|metier|for a living|what do you do/.test(s)) drop('doing', 'job'); drop('job', 'doing'); drop('greet', 'bye'); drop('price', 'where'); drop('hungry', 'where'); drop('praise', 'thanks', 'who'); drop('news', 'who', 'joke', 'me'); drop('who', 'where', 'teach', 'me'); drop('thanks', 'teach'); drop('greet', 'teach'); drop('sorry', 'teach'); drop('more', 'news', 'bye', 'joke'); drop('no', 'insult'); drop('help', 'where', 'offer'); drop('yes', 'how', 'greet'); drop('time', 'bye'); drop('where', 'from', 'job', 'teach'); drop('greet', 'thanks'); drop('praise', 'flirt', 'bye', 'greet'); drop('how', 'offer'); drop('price', 'teach'); drop('hungry', 'teach', 'doing', 'flirt'); drop('no', 'yes'); drop('bye', 'teach'); drop('sorry', 'where');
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
  if (own) return { text: pickOf(c, 'again', ['I’ve told you all I know. For the rest, you have to go and see.', 'I’m repeating myself on that one. Come some morning, you’ll understand better.', 'Oh, you want me to say it again? It was better the first time.']) };
  const wise = c.experts?.[subject], who = wise !== c.id && c.where(wise);
  if (soul.bores?.includes(subject)) return { text: `${first(CALLED[subject])}? Not my thing.` + (who ? ` Ask ${who.name} instead, ${who.at}.` : ''), pin: who?.pin };
  if (who) return { text: (soul.likes?.includes(subject) ? 'I like that, yes. ' : '') + pickOf(c, 'sent', [`${first(CALLED[subject])}? ${who.name} can tell you more than I can. ${first(who.at)}.`, `For that, go and see ${who.name}: ${who.at}. Say I sent you.`]), pin: who.pin };
  return { text: soul.likes?.includes(subject) ? `${first(CALLED[subject])}, I like that. But I have nothing clever to say about it.` : `${first(CALLED[subject])}? I don’t know much about it, honestly.` };
}

const JOKES = ['A visitor asks: “Is the beach far?” I say five minutes. An hour later he’s back: “On foot?”', 'Do you know why roosters crow at three in the morning? Nobody ever told them Bali time.', 'My neighbour is called Wayan. So is his neighbour. Shout “Wayan!” and the whole street says “what?”.', 'I asked my scooter to be reasonable. It stalled.'];

/// One answer for one want.
const SAY = {
  greet: c => ({ text: c.memory.greeted ? pickOf(c, 'greet', ['Yes, hello again!', 'Hello again. We’re polite, that’s good.']) : c.soul.local ? pickOf(c, 'greet', c.sky === 'evening' ? ['Om Swastiastu, selamat malam.', 'Malam! Om Swastiastu.'] : ['Om Swastiastu. Rahajeng rauh, welcome.', 'Om Swastiastu!']) : pickOf(c, 'greet', [`${HELLO[c.sky][0]}! I’m practising.`, 'Hi!']) + (c.known && c.me.name ? ` Good to see you again, ${c.me.name}.` : ''), deeds: ['greet'], did: 'greeted' }),
  intro: (c, u) => ({ text: c.me.name && plain(c.me.name) !== plain(u.name) ? `${u.name}? I thought it was ${c.me.name}. Well, ${u.name} it is.` : c.known && c.me.name ? `But we know each other already, ${u.name}!` : c.known && c.named ? `${u.name}. All right, I’ll remember that.` : c.soul.name ? `${u.name}, all right. I’m ${c.soul.name}.` : `${u.name}. That’s a nice name.`, deeds: ['intro'], facts: { name: u.name }, met: true, ask: c.me.from ? null : 'from' }),
  origin: (c, u) => ({ text: pickOf(c, 'origin', [`${u.from}! That’s a long way from here.`, `${u.from}… It’s colder over there, isn’t it?`]) + (c.soul.local ? ' People here will ask you that ten times a day. It’s our way of saying hello.' : ''), deeds: ['origin'], facts: { from: u.from } }),
  name: c => (c.soul.name ? { text: c.named ? `Still ${c.soul.name}. ${c.me.name ? 'And you’re ' + c.me.name + ', I haven’t forgotten.' : 'And you, by the way?'}` : `${c.soul.name}. ${c.soul.local ? 'And you, siapa namanya?' : 'And you?'}`, met: true, ask: c.me.name ? null : 'name' } : { text: 'We don’t know each other yet.' }),
  how: c => { if (c.mind) { const text = moodLine(c); return { text, deeds: ['chat'], ask: /eaten|makan/.test(text) ? 'eaten' : null }; } return SAY.well(c); },
  day: c => ({ text: c.mind ? dayLine(c) : stop(c.doing), deeds: ['interest'] }),
  project: c => { if (!c.mind) return SAY.job(c); c.memory.project ||= 'told'; return { text: projectLine(c), deeds: ['interest'] }; },
  well: c => ({ text: c.mood < -0.35 ? pickOf(c, 'how', ['Meh. A long day.', 'Tomorrow will be better.']) : c.hunger > 0.75 ? 'I’m hungry. Apart from that, all is well.' : pickOf(c, 'how', c.soul.local ? ['Baik, I’m fine. And you, sudah makan? Have you eaten?', 'Fine, pelan-pelan. And you, have you eaten?', 'Good! A little hot. Have you eaten?'] : ['Very well, thank you. And you, have you eaten?', 'I’m good! And you, have you eaten?']), deeds: ['chat'], ask: 'eaten' }),
  doing: c => { const back = c.soul.temper.curious > 0.55 && !c.memory.why; if (back) c.memory.why = true; return { text: stop(c.doing) + (c.with ? ` With ${c.with} around, time goes faster.` : '') + (back ? ' And you, what brings you here?' : ''), deeds: ['chat'], ask: back ? 'why' : null }; },
  job: c => { const line = fresh(c, 'job', [c.soul.does]); return { text: line ? `${first(c.soul.job)}. ${line}` : `${first(c.soul.job)}, as I told you. And right now: ${lower(stop(c.doing)).replace(/^i(?=[’' ])/, 'I')}`, deeds: line ? ['interest'] : [] }; },
  from: c => ({ text: c.soul.from || 'From here, two streets away.', deeds: ['chat'], ask: c.me.from ? null : 'from' }),
  who: (c, u) => {
    if (u.person === c.id) return { text: 'That’s me. In person.', met: true };
    const tie = c.soul.ties?.[u.person], w = c.where(u.person), line = tie && fresh(c, 'tie' + u.person, [tie[2]]);
    if (!w) return { text: 'I don’t know that name.' };
    return { text: (line || (tie ? `${w.name}? I told you about that one.` : `${w.name}? ${first(w.job)}. We say hello, that’s all.`)) + ` Right now ${w.they} ${w.doing}, ${w.at}.`, deeds: line ? ['interest'] : [], pin: w.pin };
  },
  where: (c, u) => {
    if (u.person && u.person === c.id) return { text: 'Right in front of you. That’s me.', met: true };
    if (u.person && u.person !== c.id) { const w = c.where(u.person); if (w) return { text: `${w.name}? ${first(w.at)}. ${first(w.they)} ${w.doing}.` + (w.pin ? ' I’ll mark it for you.' : ''), pin: w.pin }; }
    const p = c.spot(u.place);
    if (p) return { text: `${p.name}? ${first(p.at)}.` + (p.pin ? ' I’ll mark it on your map.' : ''), pin: p.pin };
    return c.town.where || { text: 'I’d gladly point the way, but the map does it better. Ask me about something nearer.' };
  },
  price: c => (c.sells ? { text: 'Look at what I have, we’ll talk about the price after.', shop: true } : { text: `I don’t sell anything.${c.town.price ? ' ' + c.town.price : ''} And always ask the price first.`, pin: c.spot('marche')?.pin }),
  hungry: c => { const p = table(c), host = !!c.host && c.id === c.host; if (c.id === c.town.feeds) return { text: 'Then look at what I have.', shop: true }; return { text: host ? c.town.host || 'Then sit down. What can I get you?' : pickOf(c, 'hungry', theirs(c, c.town.hungry) || ['Look for a warung with a lot of scooters in front. That’s the best guide.', 'Nasi campur, anywhere it smells good.']) + (p ? ` ${first(p.at)}.` : ''), pin: host ? null : p?.pin, shop: host }; },
  time: c => ({ text: { day: 'Still morning. The sun isn’t fierce yet.', dawn: 'The sun is only just out of the water. It’s the hour of fishermen, runners and the first coffee.', golden: c.sunset ? 'Nearly sunset. If you want a place on the sand, it’s now.' : 'Nearly sunset. It goes down behind the roofs, and the street can breathe at last.', evening: 'Night has fallen. Time to eat, or to be quiet.' }[c.sky] }),
  advice: c => ({ text: pickOf(c, 'advice', { day: [...(theirs(c, c.town.advice?.day) || []), ...(c.spot('marche') ? ['Sit at the market for ten minutes without buying anything. It’s better than a tour.'] : []), 'Go by the temple with a sarong, and ask before you take photos.'], dawn: theirs(c, c.town.advice?.dawn) || ['Walk now: in two hours it will be hot.', 'Have a coffee standing up, facing the sun. That’s how we start here.'], golden: theirs(c, c.town.advice?.golden) || (c.sunset ? ['The beach, right now. You’ll thank me in twenty minutes.', 'Buy a corn cob, and watch people watching the sun.'] : ['Walk a little: this is when it’s pleasant and everybody comes out.', 'Buy a corn cob, and watch the street change colour.']), evening: [...(theirs(c, c.town.advice?.evening) || ['Follow the sound of the gamelan: somewhere a banjar is rehearsing.']), 'Walk slowly and look where you put your feet: the offerings are still burning.'] }[c.sky]), deeds: ['chat'] }),
  news: c => {
    const heard = c.rumour, own = c.gossip && fresh(c, 'gossip', [c.gossip]);
    if (heard && !c.memory.told) return { text: `They say ${heard[0]}.` + (c.rep >= 0 ? ' That’s good.' : ' News travels fast here.'), did: 'told' };
    return { text: own || pickOf(c, 'news', ['Nothing. And believe me, that’s good news.', 'The banjar meets tonight. We’ll talk about parking. For a long time.', 'A goat went for a walk in a villa. The goat is fine.']), deeds: ['chat'] };
  },
  me: c => { const text = c.mind && recallLine(c); return text ? { text, deeds: ['chat'] } : SAY.told(c); },
  told: c => ({ text: c.rumour ? `They say ${c.rumour[0]}. ` + (c.rep > 12 ? 'People like you around here.' : c.rep < -12 ? 'You’ll have to make up for it. It can be done.' : 'For the rest, we’ll wait and see.') : c.known ? `Yes, I remember you${c.me.name ? ', ' + c.me.name : ''}. ${c.me.from ? c.me.from + ', isn’t it?' : 'We’ve talked before.'}` : 'About you? Nothing yet. Make the most of it.' }),
  teach: (c, u) => { const w = phrase(u.word); return w ? { text: `“${first(w[0])}”, ${w[1]}. ${c.soul.local ? 'Go on, say it!' : 'Well, I think so. I’ve been corrected three times.'}`, deeds: ['chat'] } : { text: c.soul.local ? 'I couldn’t translate that one for you. Ask me thank you, hello, sorry, or “it’s good”.' : 'No idea, I’m still learning. Ask someone from here.', suggest: ['How do you say thank you?', 'How do you say sorry?'] }; },
  praise: c => ({ text: pickOf(c, 'praise', c.soul.temper.warm > 0.7 ? ['Oh, suksma! You’ll make me blush.', 'That’s kind. I’ll repeat it to everyone.'] : ['Thank you. I do what I can.', 'Suksma. That’s nice to hear.']), deeds: ['compliment'] }),
  thanks: c => ({ text: c.soul.local ? pickOf(c, 'thanks', ['Suksma mewali.', 'Sama-sama, you’re welcome.']) : 'You’re welcome!', deeds: ['thanks'] }),
  sorry: c => ({ text: c.regard < -10 ? 'All right. We’ll forget it, but I remember.' : pickOf(c, 'sorry', ['Tidak apa-apa, it’s nothing.', 'No harm done.']), deeds: ['sorry'] }),
  help: c => { const w = c.spot('warung'); return { text: c.hurt ? 'You’re limping! Sit down, drink some water, and don’t get back on a scooter straight away.' : `Breathe. Tell me what you’re looking for. If the streets all look the same, ${w ? `start with the warung: ${w.at}` : 'open your map: it’s all there'}.`, pin: c.hurt ? null : w?.pin }; },
  offer: c => (c.quest?.giver === c.id ? { text: 'As it happens, yes. Wait, I’ll explain.', menu: true } : c.quest ? { text: `I’m fine. But ${c.quest.name} is still waiting for something from you, no?`, deeds: ['chat'], pin: c.where(c.quest.giver)?.pin } : { text: pickOf(c, 'offer', ['That’s kind. Today I can manage.', 'Come back on a ceremony day: then we always need more hands.']), deeds: ['chat'] }),
  flirt: c => court(c),
  joke: c => ({ text: fresh(c, 'joke', JOKES) || 'I’ve run out. Your turn.', deeds: ['chat'], laugh: true }),
  laugh: () => ({ text: 'Ah, that feels good.', deeds: ['chat'], laugh: true }),
  insult: c => ({ text: pickOf(c, 'insult', c.soul.temper.calm > 0.7 ? ['We don’t talk like that here. I’ll let you calm down.', 'Easy. You put anger down on the ground and walk round it.'] : ['Excuse me? Go and talk like that somewhere else.', 'Right. Let’s stop there.']), deeds: ['insult'], end: true }),
  rude: () => ({ text: 'No. Nobody talks to me like that. Goodbye.', deeds: ['rude'], end: true }),
  bye: c => ({ text: (c.soul.local ? pickOf(c, 'bye', ['Sampai jumpa!', 'Hati-hati di jalan, easy on the road.', 'Mewali, come back whenever you like.']) : pickOf(c, 'bye', ['See you!', 'Safe travels!'])) + (c.me.name && c.known ? ` See you soon, ${c.me.name}.` : ''), end: true }),
  yes: c => ({ text: pickOf(c, 'yes', ['Yes what? I’m listening.', 'We agree, then.']) }),
  no: c => ({ text: pickOf(c, 'no', ['Oh well, never mind.', 'As you like.', 'All right, not another word about it.']) }),
};

/// What they had asked, and what is made of the answer.
const HEARD = {
  name: (c, u) => { const m = u.text.match(new RegExp(`^\\s*(?:it[’']s\\s+|c[’']est\\s+)?(${letters}{2,20})[\\s.!]*$`, 'iu')); return m && !u.wants.length && !NOT_NAMES.has(plain(m[1])) ? SAY.intro(c, { name: first(m[1]) }) : null; },
  from: (c, u) => { const m = u.text.match(new RegExp(`^\\s*(?:[Ff]rom |de |du |d[’']|des )?(?:the |la |l[’'])?(\\p{Lu}${letters}{2,20}(?:[ -]\\p{Lu}${letters}+)?)[\\s.!]*$`, 'u')); return m && !u.person ? SAY.origin(c, { from: m[1] }) : null; },
  eaten: (c, u) => (u.wants.includes('no') ? c.id === c.town.feeds ? { text: 'Not yet? Then look at what I have.', shop: true, deeds: ['chat'] } : { text: c.host && c.id === c.host ? c.town.hostEaten || 'Not yet? Sit down. I’ll see to it.' : c.town.eaten ? `${c.town.eaten} ${first(table(c)?.at || 'it’s very close')}.` : 'Not yet? Then go and eat, we’ll talk after.', pin: table(c)?.pin, deeds: ['chat'] } : u.wants.includes('yes') ? { text: 'Good. An empty stomach says silly things.', deeds: ['chat'] } : null),
  why: (c, u) => {
    const s = plain(u.text), then = /holiday|vacation|rest\b|travel|discover|vacances|repos|voyage|decouvr|visit/.test(s) ? 'A holiday. Then don’t fill up your days: here the best things come when you wait.' : /work|job|project|travail|boulot|bosse|projet/.test(s) ? 'To work? Then learn to stop at noon first.' : /don't know|dunno|no idea|nothing|chance|luck|sais pas|aucune idee|rien|hasard/.test(s) ? 'At least that’s honest. Sit down somewhere, it will come.' : null;
    return then ? { text: then, deeds: ['interest'] } : u.about[0] && !u.wants.length ? { text: `For ${CALLED[u.about[0]]}! ` + on(u.about[0], c).text, deeds: ['interest'] } : null;
  },
  subject: (c, u) => (u.wants.includes('yes') ? on(c.memory.about, c) : u.wants.includes('no') ? { text: 'All right. Let’s talk about something else.' } : null),
};

/// Three things one might say next: what fits the person, the moment and what was just said.
export function ideas(c) {
  const m = c.memory, done = m.done ||= new Set(), out = [], add = l => { if (!out.includes(l)) out.push(l); };
  if (!m.greeted) add(c.soul.local ? 'Om Swastiastu' : 'Hello!');
  if (c.mind && c.known && !done.has('project')) add(c.mind.said.has(c.mind.project.why) ? `How is ${c.mind.project.name} coming along?` : 'What are you working towards?');
  if (!c.named) add('What’s your name?');
  if (!done.has('doing')) add('What are you doing?');
  const friend = Object.keys(c.soul.ties || {}).find(id => c.where(id) && !done.has(id));
  const subject = [...(c.soul.likes || []), ...Object.keys(c.soul.about || {})].find(s => c.soul.about?.[s] && !m.said?.has(c.soul.about[s]));
  if (subject) add(`What about ${CALLED[subject]}?`);
  if (friend) add(`Do you know ${c.where(friend).name}?`);
  for (const [want, words] of [['job', 'What do you do for a living?'], ...(c.mind ? [['how', 'How are you feeling?'], ['project', 'What are you working towards?'], ['day', 'What is your day like?'], ...(c.past?.length > 2 ? [['me', 'Do you remember me?']] : [])] : []), ['news', 'What’s new?'], ['advice', 'What do you recommend?'], ['joke', 'Know any jokes?']]) if (!done.has(want)) add(words);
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
  const heard = (waited && HEARD[waited]?.(c, u)) || (!c.me.from && /^([Ff]rom|de|du|d['’]|des)\s*\p{Lu}/u.test(u.text) && HEARD.from(c, u)) || null;
  const grave = u.wants.find(w => w === 'rude' || w === 'insult');
  if (grave) take(SAY[grave](c, u));
  else if (heard) take(heard);
  else if (c.regard < -30 && !u.wants.some(w => ['sorry', 'bye', 'help'].includes(w))) { take({ text: pickOf(c, 'cold', ['I don’t feel much like talking.', 'Not now. You know why.', 'Start by saying sorry, then we’ll see.']) }); out.suggest = ['I’m really sorry', 'Goodbye']; }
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
    take({ text: m.puzzled > 2 ? 'We really don’t understand each other. Point at it, or ask me something else.' : odd && m.puzzled === 1 ? `“${first(odd)}”? You’ve lost me there.` + (subject ? ` I’m more one for ${CALLED[subject]}.` : '') : 'Sorry, I didn’t understand. Could you say it another way?' });
    if (subject) { m.about = subject; m.wait = 'subject'; }
  } else m.puzzled = 0;
  if (c.mind && !out.end && !grave) { const was = parts.join(' '); parts.length = 0; parts.push(tinted(c, u, was, out)); }
  if (!out.end && c.tipsy > 55 && !m.smelt) { m.smelt = true; parts.push('Say, have you been drinking? Sit down for a bit.'); out.deeds.push('tipsy'); }
  if (!out.end && c.busy && m.turns >= 7 && m.turns % 4 === 3) parts.push('I’ll have to get back to it, you know.');
  out.text = parts.join(' ');
  return out;
} };

/// What they said, by somebody who is afraid, fond, parched, or tired of being asked the same thing. One thing at a time.
function tinted(c, u, text, out) {
  const m = c.memory, asked = m.asked ||= {}, main = u.wants.find(w => !['greet', 'yes', 'no', 'laugh', 'more', 'thanks', 'bye', 'sorry'].includes(w)) || (u.wants[0] === 'greet' ? 'greet' : null), key = main && main + (u.person || u.place || u.about[0] || '');
  if (key) { asked[key] = (asked[key] || 0) + 1; if (asked[key] > 2 || asked[key] > 1 && m.lastly === key) out.bother = 0.2 + 0.05 * asked[key]; m.lastly = key; }
  if (m.puzzled > 1) out.bother = Math.max(out.bother || 0, 0.12); if (c.busy && m.turns > 9) out.bother = Math.max(out.bother || 0, 0.1);
  if (c.tie.fear > 34) { out.deeds = out.deeds.filter(d => d === 'sorry'); if (!u.wants.includes('sorry') && !m.wary) { m.wary = true; return waryLine(c); } return (text.match(/^.*?[.!?…](?=\s|$)/) || [text])[0]; }      // few words, and only what was asked
  if (main === 'how') m.lacked = true;                      // they have just said how they are
  if (c.mind.rung || out.bother || text.length > 150 || out.shop || out.menu) return text;
  const lack = c.mind.lack; if (lack && !m.lacked && m.turns > 1) { m.lacked = true; const l = lackLine(c, lack[0]); return text.includes(l) ? text : `${text} ${l}`; }
  if (c.tie.affection > 34 && !m.fond && c.dice() < 0.5) { m.fond = true; const l = fondLine(c); if (l) return `${text} ${l}`; }
  if (m.turns > 1 && !m.fault && c.dice() < 0.32) { const l = faultLine(c); if (l) { m.fault = true; return `${text} ${l}`; } }
  return text;
}

/// The first words, when the visitor walks up: `null` when the person would rather be left alone.
export function opening(c) {
  const name = c.known && c.me.name ? `, ${c.me.name}` : '', hi = HELLO[c.sky][c.soul.temper.warm > 0.6 ? 1 : 0];
  if (c.regard < -30) return `Ah. It’s you.${c.rumour ? ` I was told ${c.rumour[0]}.` : ''}`;
  if (c.recent === 'strike' || c.recent === 'shove') return 'Stay where you are. We can talk from here.';
  if (c.tie?.fear > 34) return waryLine(c);
  if (c.feels === 'afraid') return 'Easy… What do you want from me?';
  if (c.feels === 'cross' || c.feels === 'upset') return 'What now? Do you have something to say to me?';
  if (c.hurt) return 'Are you all right? You’re limping!';
  if (c.recent === 'bump') return `${hi}. Are you looking where you’re going now?`;
  if (c.recent === 'aid' && c.known) return `${hi}${name}! I haven’t forgotten your help.`;
  if (c.sang) return `${hi}${name}! Was that you singing? We heard you from here.`;
  if (c.recent === 'dance' && c.known) return `${hi}${name}! My feet still hurt from our dance.`;
  if (c.heard) return `${hi}! You must be ${c.heard.name}. ${c.heard.from} told me about you.`;
  if (c.tipsy > 55) return `${hi}… Easy, easy. Is the ground moving?`;
  if (c.mind && c.known && c.dice() < 0.3) { const l = recallLine(c); if (l && !c.memory.recalled) { c.memory.recalled = true; return `${hi}${name}. ${l}`; } }
  if (c.known && c.level >= 3) return `${hi}${name}! ${c.mood < -0.35 ? 'Good timing, I need to talk.' : 'I was wondering when you’d come by.'}`;
  if (c.known) return `${hi}${name}. ${stop(c.doing)}`;
  if (c.rumour && Math.abs(c.rep) > 10) return `${hi}. Are you the one they talk about? They say ${c.rumour[0]}.`;
  if (c.busy) return `${hi}. ${stop(c.doing)} But go on.`;
  return c.soul.local ? `${c.sky === 'evening' ? 'Malam' : 'Om Swastiastu'}! Mau ke mana? Where are you off to?` : `${hi}! Do you know the area?`;
}

/// What is called out across the street to someone one does not stop for.
export const hailing = (c, dice) => { const l = c.regard < -20 ? [] : c.known && c.me.name ? [`${c.me.name}!`, `Halo ${c.me.name}!`] : c.soul.local ? (c.sky === 'evening' ? ['Malam!', 'Halo!'] : c.sky === 'golden' ? ['Sore!', 'Halo!'] : ['Pagi!', 'Halo!', 'Mau ke mana?']) : ['Hello!', 'Hi there!']; return l[Math.floor(dice() * l.length)] || null; };

/// Two people who talk to each other: [[0 or 1, line], ...]. `tie`: how the first stands with the second.
export function chatter(a, b, { sky, rumour, dice, heat = false }) {
  const pick = list => list[Math.floor(dice() * list.length)], both = a.likes?.find(s => b.likes?.includes(s)), out = [];
  if (heat) return pick([[[0, 'You parked in front of my stall again!'], [1, 'Two minutes! I was delivering.'], [0, 'Two Mengwi minutes, that makes an hour.'], [1, 'All right, all right. I’m moving it.']], [[0, 'Fifteen thousand? Yesterday it was twelve.'], [1, 'Yesterday it hadn’t rained.'], [0, 'Thirteen, and I’ll be back tomorrow.'], [1, 'Fourteen. And you’ll be back tomorrow anyway.']]]);
  if (rumour && dice() < 0.4) return [[0, `Have you heard? ${first(rumour[1])}.`], [1, pick(['No! Who?', 'I already knew.', 'Everything gets around here.'])], [0, pick(['You’ll see.', 'Wait for the rest.'])]];
  if (both && a.about?.[both]) out.push([0, a.about[both]], [1, pick(['That’s true.', 'You say that every day.', 'Ha! And you’re right.', 'I say the opposite, but never mind.'])]);
  else out.push(...pick([[[0, 'Sudah makan?'], [1, 'Belum. Not yet. Shall we go?'], [0, 'Five minutes, let me finish.']], [[0, 'Hot, isn’t it?'], [1, 'It’s always hot.'], [0, 'Yes, but today you notice.']], [[0, 'Are you coming to the banjar tonight?'], [1, 'If there’s coffee.'], [0, 'There’s coffee.']]]));
  if ((sky === 'golden' || sky === 'dawn') && dice() < 0.5) out.push([0, 'Look at that sky.']);
  return out;
}
