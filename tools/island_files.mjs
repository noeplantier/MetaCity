// The list of the Island Story's files and of what each holds, web/island/files.json, that its service worker (sw.js) goes by:
//   node tools/island_files.mjs            writes it, and the modules that index.html has the browser fetch ahead
//   node tools/island_files.mjs --check    says what is out of date and changes nothing (test_island.mjs does the same)
// Run it after any change in web/island/: a file whose print is not the one listed would go on being played as it was.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const LIST = 'files.json';
const NOT = new Set([LIST, 'sw.js', 'data/cities/README.md']);
// the first people of the story and what they wore: every body now comes from MakeHuman's (tailor.js), so these are not loaded
export const RETIRED = ['man', 'man_far', 'man_shorts', 'man_shorts_far', 'woman', 'woman_far', 'udeng', 'hat', 'cap', 'flower'];
/// What is kept only once somebody went there: the towns' ground, the tiles of the island, its sculptures. All the rest is kept from the first visit on.
const asked = name => /^data\/(bali\/t\/|story\/|[^/]+\.bin$)/.test(name) || name.startsWith('assets/monuments/') || /^data\/[A-Z]\w+\.json$/.test(name) || RETIRED.some(m => name === `assets/models/${m}.glb`);

export const printOf = bytes => crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 12);
const all = (dir, at = '') => fs.readdirSync(path.join(dir, at), { withFileTypes: true }).flatMap(e => (e.name.startsWith('.') ? [] : e.isDirectory() ? all(dir, at + e.name + '/') : [at + e.name])).sort();

/// The list for the folder `web`: { version, kept, asked }, each a { name: print }. `change(name, bytes)`: the bytes that are served for a file, when they are not those on the disk.
export function filesOf(web, change = (name, bytes) => bytes) {
  const out = { version: /VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(web, 'sw.js'), 'utf8'))[1], kept: {}, asked: {} };
  for (const name of all(web)) if (!NOT.has(name)) out[asked(name) ? 'asked' : 'kept'][name] = printOf(change(name, fs.readFileSync(path.join(web, name))));
  return out;
}
export const written = list => JSON.stringify(list, null, 1).replace(/\n\s+/g, '\n') + '\n';

/// Every module that `from` leads to, itself first, the nearest before the others.
export function modulesOf(web, ...from) {
  const seen = new Set(from);
  for (const name of seen) for (const [, a, b] of fs.readFileSync(path.join(web, 'js', name), 'utf8').matchAll(/^(?:import|export)\b[^;'"]*?(?:from\s*)?['"]\.\/([\w-]+\.js)['"]|\bimport\(['"]\.\/([\w-]+\.js)['"]\)/gm)) seen.add(a || b);
  return [...seen];
}
const FROM = '<!-- modules: written by tools/island_files.mjs -->', TO = '<!-- /modules -->';
/// index.html with the modules of the game to fetch at once, rather than each when the one before asks for it.
export function ahead(web, html = fs.readFileSync(path.join(web, 'index.html'), 'utf8')) {
  const [a, b] = [html.indexOf(FROM), html.indexOf(TO)]; if (a < 0 || b < a) throw new Error('index.html has no place for its modules');
  return html.slice(0, a + FROM.length) + '\n' + modulesOf(web, 'main.js').map(name => `  <link rel="modulepreload" href="js/${name}">\n`).join('') + '  ' + html.slice(b);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const web = path.join(path.dirname(process.argv[1]), '..', 'web', 'island'), check = process.argv.includes('--check'), late = [];
  const put = (name, text) => { const file = path.join(web, name); if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text) return; late.push(name); if (!check) fs.writeFileSync(file, text); };
  put('index.html', ahead(web)); put(LIST, written(filesOf(web)));
  console.log(late.length ? `${check ? 'out of date' : 'written'}: ${late.join(', ')}` : 'up to date'); if (check && late.length) process.exit(1);
}
