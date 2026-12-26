// The towns of the Island Story as the game reads them from web/island/data/cities/, for the tests that need no browser.
import fs from 'node:fs';
import { PARTS, assemble, folder } from '../web/island/js/cities.js';

const WEB = new URL('../web/island/', import.meta.url), text = file => fs.readFileSync(new URL(file, WEB), 'utf8');

const FAR = [.../const QUARTERS = (\{.+?\} \});/.exec(text('js/main.js'))[1].matchAll(/(\w+): \{ of: '(\w+)'(, own: true)? \}/g)];
/// The quarters that are not a district of the app: { id: the town it belongs to }.
export const QUARTERS = Object.fromEntries(FAR.map(([, id, of]) => [id, of]));
/// Those without a ground of their own, whose houses and streets are the island's (data/bali/).
export const BARE = FAR.filter(([, , , own]) => !own).map(([, id]) => id);
/// The towns that have an Island Story, in the order of data/index.json, then their quarters.
export const IDS = [...JSON.parse(text('data/index.json')).cities[0].districts.map(d => d.id), ...Object.keys(QUARTERS)];
/// Where the ground of a town is under web/island/ (.bin and .json), and the map it was made from.
export const groundOf = id => (id in QUARTERS ? 'data/story/' : 'data/') + id;
export const mapOf = id => new URL(id in QUARTERS ? `./story_grounds/${id}.json` : `../MetaCity/Resources/Districts/${id}.json`, import.meta.url);
/// The five files of a town, as they are written, and its streets where it has a plan of them.
export const partsOf = id => {
  const parts = Object.fromEntries(PARTS.map(part => [part, JSON.parse(text(`${folder(id)}${part}.json`))]));
  return parts.city.streets?.plan ? { ...parts, streets: JSON.parse(text(`${folder(id)}streets.json`)) } : parts;
};
/// Each of them as the modules use it.
export const TOWNS = Object.fromEntries(IDS.map(id => [id, assemble(partsOf(id))]));
/// Everyone who lives in `town`: { id: soul }.
export const everyone = town => ({ ...town.souls, ...Object.fromEntries(town.regulars.map(r => [r.id, r])) });
