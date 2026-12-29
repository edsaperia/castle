// What is said of a sleeping draught that ends in a guard's cup (draught.ts).
import type { CrewName } from './ask';
import { doer } from './crewNames';

/** What Mouse does at the pot, for a goal: "brews a sleeping draught, so that our bat can slip past the guard". */
export const draughtDoes = (forWho: CrewName): string => `brews a sleeping draught, ${forWho === 'mouse' ? 'to slip past the guard' : `so that ${doer(forWho)} can slip past the guard`}`;
