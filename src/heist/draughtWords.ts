// What is said of a sleeping draught that ends in a guard's cup (draught.ts).
import type { CrewName } from './ask';
import { doer } from './crewNames';

/** What Mouse does at the pot, for a goal: "brews a sleeping draught, so that our bat can slip past the guard". */
export const draughtDoes = (forWho: CrewName): string => `brews a sleeping draught, ${forWho === 'mouse' ? 'to slip past the guard' : `so that ${doer(forWho)} can slip past the guard`}`;
/** As she leaves the pot with it, for she may go on by herself, with no look at the plan: a stranger never knew what became of it (#590). */
export const TO_HIS_CUP = 'Into a flask with it. It’s for the next guard’s cup.';
