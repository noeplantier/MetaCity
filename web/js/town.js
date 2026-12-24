// Island Story: what any module may ask of the town it is played in (put together by cities.js). It imports nothing, so that
// everyone may import it.

/// The name of someone of the town, by their id.
export const named = (town, id) => [...town.npcs, ...town.regulars].find(p => p.id === id)?.name || '';
/// « d’Agus », « de Gita ».
export const of = name => (/^[aeiouàâéèêëîïôöùûü]/i.test(name) ? 'd’' : 'de ') + name;
/// The places of `town` one is told of in this way (`talk`, `phone` or `map`), in the order of its file.
export const shown = (town, how) => Object.values(town.places).filter(p => p.shown.includes(how));
