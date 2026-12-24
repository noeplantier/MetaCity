// The towns of the Island Story as the viewer reads them from web/data/cities/, for the tests that need no browser.
import fs from 'node:fs';
import { PARTS, assemble, folder } from '../web/js/cities.js';

const WEB = new URL('../web/', import.meta.url), text = file => fs.readFileSync(new URL(file, WEB), 'utf8');

/// The towns that have an Island Story, in the order of main.js.
export const IDS = /STORY_TOWNS = \[([^\]]+)\]/.exec(text('js/main.js'))[1].match(/\w+/g);
/// The five files of a town, as they are written.
export const partsOf = id => Object.fromEntries(PARTS.map(part => [part, JSON.parse(text(`${folder(id)}${part}.json`))]));
/// Each of them as the modules use it.
export const TOWNS = Object.fromEntries(IDS.map(id => [id, assemble(partsOf(id))]));
/// Everyone who lives in `town`: { id: soul }.
export const everyone = town => ({ ...town.souls, ...Object.fromEntries(town.regulars.map(r => [r.id, r])) });
