// What is said of a dinner that is sent up to the guard who waits for it (dinner.ts).
import type { CrewName } from './ask';
import { doer } from './crewNames';

/** What whoever is in the kitchen does, for a goal: "gets the dinner going, so that I can slip by behind it". */
export const dinnerDoes = (who: CrewName, forWho: CrewName): string =>
  `gets the dinner going, ${who === forWho ? 'to slip by behind it' : `so that ${doer(forWho)} can slip by behind it`}`;
/** The same of Mouse, who goes up with it. */
export const ridesDoes = (forWho: CrewName): string => `goes up with the guard’s dinner, so that ${doer(forWho)} can slip by behind him`;
/** Said in the kitchen until it is thrown: by its knob, and by what no other hearth has. "The lever by the hearth" had a player ask which hearth (#574). */
export const LEVER_LINE = 'The dinner lift’s stuck. We pull the lever with the red knob, by the roasting spit.';
