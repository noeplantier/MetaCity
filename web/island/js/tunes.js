// Island Story: which music goes with what is happening. The pieces themselves are in music.js: dangdut in the lanes and at
// the market, house on the beach, breakbeat on two wheels, rock when fists fly. Inside a temple, nothing: the place has the word.

import { Jukebox } from './music.js';

const PARTY = new Set(['party', 'pool', 'arcade', 'claw', 'pot']), HUSH = 4;            // metres from a temple's wall where the music stops
const CROWDED = new Set(['marche', 'market']), SANDY = new Set(['plage', 'surf', 'beach']);

/// The moment it is, as music.js names them, from what the story says of itself. What matters most comes first.
export function momentOf(st) {
  const { s } = st, ride = st.drive?.riding, run = st.dares?.run, kind = run && run.phase !== 'lost' ? st.dares.step_?.type : null;
  if (st.together?.scuffle?.on) return 'fight';
  if (kind === 'race' && run.phase !== 'count') return 'race';
  if (kind === 'chase' || kind === 'leap') return 'chase';
  if (kind === 'sneak') return 'sneak';
  const haunt = st.city?.haunts?.now || null;
  if (haunt) { if (PARTY.has(haunt.what)) return 'club'; if (haunt.what === 'spa') return 'rest'; }
  if (st.together?.dancing || st.talents?.on?.id === 'legong') return 'dance';
  const wall = st.drive?.temple ? st.drive.temple(s.x, s.z) : Infinity;
  if (wall < (ride ? 0 : HUSH)) return 'temple';
  if (ride && Math.abs(ride.m?.v || 0) > 4) return 'ride';
  if (st.roam?.swims) return 'swim';
  if (st.talents?.ready > 0) return 'swagger';                                  // a silat form done: a minute in which one walks taller
  if (st.city?.nights?.open) return 'club';
  const evening = st.sky === 'evening'; let near = null, least = Infinity;
  for (const p of st.town?.places?.places || []) { if (!CROWDED.has(p.kind) && !SANDY.has(p.kind)) continue; const d = Math.hypot(p.x - s.x, p.z - s.z) - (p.r || 0); if (d < least) { least = d; near = p; } }
  if (near && CROWDED.has(near.kind) && least < 45 && !evening) return 'market';
  const off = st.coast?.off ? st.coast.off(s.x, s.z) : Infinity;                 // how far inland, or out at sea
  if (Number.isFinite(off) && off > -((st.coast.sand || 0) + 22) || near && SANDY.has(near.kind) && least < 20) return evening ? 'night' : 'beach';
  if (evening) return 'night';
  if (st.city?.table?.now || st.body?.sits) return 'rest';
  return st.town?.country || (st.w?.near?.(s.x, s.z, 60) ?? 9) < 2 ? 'field' : 'town';
}

export class Tunes {
  constructor(story) { this.story = story; this.box = new Jukebox(story.sound); this.next = 0; this.moment = null; }
  get now() { return this.box.now; }

  /// Twice a second is enough to follow a story; a fight is not kept waiting more than that.
  step(now) {
    if (now < this.next) return; this.next = now + 450;
    const st = this.story, sound = st.sound; if (!sound?.ctx || !st.settled) return;
    if (st.away) { if (this.moment) { this.box.stop(); this.moment = null; } return; }
    this.moment = momentOf(st); this.box.want(this.moment, now);
    // one hears whoever speaks; a song of one's own, or a gamelan under one's hands, has the floor
    const own = st.together?.song?.on || st.play?.now || st.city?.haunts?.now?.what === 'sing', talk = st.talking || st.board?.open || st.city?.handset?.contacts?.call;
    this.box.level(own ? 0 : talk ? 0.34 : this.moment === 'temple' ? 0.5 : 0.85, 0.7);
    const faint = st.body?.dizzy > 0 || st.drunk?.held, under = st.roam?.under > 0.2; this.box.muffle(faint ? 0.8 : under ? 0.7 : (st.indoors || 0) * 0.25);
  }
}
