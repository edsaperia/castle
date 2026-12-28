// What a heist asks of a castle, as plain data (docs/HEIST.md, "The heist first, then its castle"): Ed, 2026-12-27, "The
// heist decides the critical route(s), the generator fills in the rest." It is the critical route that a castle's recipe
// has (src/recipe/criticalRoute.ts), with what only the heist needs to know, which the castle leaves alone and hands back.
import type { ThingKind } from '../play/carry';
import type { CriticalRoute, CriticalStop } from '../recipe/criticalRoute';

/** The four of the crew, by the names of their animals (src/crew/). They differ only in looks (Ed, 2026-12-27). */
export const CREW_NAMES = ['fox', 'mouse', 'bat', 'dachshund'] as const;
export type CrewName = (typeof CREW_NAMES)[number];

/** A stop of the critical route, by one of the crew. All but the ways in are beats, in the order they are listed. */
export interface HeistStop extends CriticalStop {
  who: CrewName;
  /** What to pick up there, if the room turns out to have one. */
  thing?: ThingKind;
  /** The sort of thing that its room has, which was what was asked for before the castle's own loot was dealt (loot.ts). */
  sort?: ThingKind;
  /** Who plays it, if that is somebody who has only just been sprung: the castle is asked for it on the way of `who`, whose stop before it is the jail. */
  playedBy?: CrewName;
}

export interface HeistAsk extends CriticalRoute {
  /** Who is locked up in its dungeon, whom the stop there is for. */
  frees?: CrewName;
  /** Each one's way in first, then the beats in the order they are played, whoever's they are. */
  stops: readonly HeistStop[];
}
