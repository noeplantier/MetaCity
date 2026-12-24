// Island Story: what every town shares: where the save is kept and the three gauges.
// The towns themselves, their people and their missions are in data/cities/ (cities.js).

export const SAVE_KEY = 'mc-story-v2';
/// The first save there was, and the only town it can come from.
export const LEGACY_SAVE_KEY = 'mc-story-v1', LEGACY_TOWN = 'Canggu';

// Tri Hita Karana: three ways of keeping a village in balance.
export const GAUGES = [
  { id: 'parahyangan', name: 'Parahyangan', hint: 'le respect du sacré' },
  { id: 'pawongan', name: 'Pawongan', hint: 'la relation à la communauté' },
  { id: 'palemahan', name: 'Palemahan', hint: 'l’équilibre avec la nature' },
];
