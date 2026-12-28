// What is said of a fountain whose water is turned off under the guard who looks after it (fountain.ts).
import type { CrewName } from './ask';
import { NAMES } from './crewNames';

/** What Mouse does at the pipes, for a goal: "stops the fountain, so that Bat can slip past the guard". */
export const waterDoes = (forWho: CrewName): string => `stops the fountain, ${forWho === 'mouse' ? 'to slip past the guard' : `so that ${forWho === 'fox' ? 'I' : NAMES[forWho]} can slip past the guard`}`;
