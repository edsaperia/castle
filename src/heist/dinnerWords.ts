// What is said of a dinner that is sent up to the guard who waits for it (dinner.ts).
import type { CrewName } from './ask';
import { NAMES } from './crewNames';

/** What whoever is in the kitchen does, for a goal: "gets the dinner going, so that I can slip by behind it". */
export const dinnerDoes = (who: CrewName, forWho: CrewName): string =>
  `gets the dinner going, ${who === forWho ? 'to slip by behind it' : `so that ${forWho === 'fox' ? 'I' : NAMES[forWho]} can slip by behind it`}`;
/** The same of Mouse, who goes up with it. */
export const ridesDoes = (forWho: CrewName): string => `goes up with the guard’s dinner, so that ${forWho === 'fox' ? 'I' : NAMES[forWho]} can slip by behind him`;
/** Said in the kitchen, for as long as the machine stands still. */
export const LEVER_LINE = 'The dinner lift’s stuck. We pull the lever by the hearth.';
