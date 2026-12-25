// The towns of the Island Story as the viewer reads them from web/data/cities/, for the tests that need no browser.
import fs from 'node:fs';
import { PARTS, assemble, folder } from '../web/js/cities.js';

const WEB = new URL('../web/', import.meta.url), text = file => fs.readFileSync(new URL(file, WEB), 'utf8');

/// The quarters that have a ground of their own, not a district of the viewer: { id: the town it belongs to }.
export const QUARTERS = Object.fromEntries([.../STORY_QUARTERS = \{([^}]+)\}/.exec(text('js/main.js'))[1].matchAll(/(\w+): '(\w+)'/g)].map(([, id, of]) => [id, of]));
/// The towns that have an Island Story, in the order of main.js, then their quarters.
export const IDS = [.../STORY_TOWNS = \[([^\]]+)\]/.exec(text('js/main.js'))[1].match(/\w+/g), ...Object.keys(QUARTERS)];
/// Where the ground of a town is under web/ (.bin and .json), and the map it was made from.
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
