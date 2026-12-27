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
}

export interface HeistAsk extends CriticalRoute {
  /** Each one's way in first, then the beats in the order they are played, whoever's they are. */
  stops: readonly HeistStop[];
}
