// What is said of a fountain whose water is turned off under the guard who looks after it (fountain.ts).
import type { CrewName } from './ask';
import { doer } from './crewNames';

/** What Mouse does at the pipes, for a goal: "stops the fountain, so that our bat can slip past the guard". */
export const waterDoes = (forWho: CrewName): string => `stops the fountain, ${forWho === 'mouse' ? 'to slip past the guard' : `so that ${doer(forWho)} can slip past the guard`}`;
