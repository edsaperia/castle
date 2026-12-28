// What is said of a fountain whose water is turned off under the guard who looks after it (fountain.ts).
import type { CrewName } from './ask';
import { NAMES } from './crewNames';

/** What Mouse does at the pipes, for a goal: "turns the water off, so that Bat can slip past the guard". */
export const waterDoes = (forWho: CrewName): string => `turns the water off, ${forWho === 'mouse' ? 'to slip past the guard' : `so that ${forWho === 'fox' ? 'I' : NAMES[forWho]} can slip past the guard`}`;
