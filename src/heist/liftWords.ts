// What is said of a lift found stuck, and set going for whoever waits at its foot (liftLink.ts).
import type { CrewName } from './ask';
import { NAMES } from './crewNames';

/** Mouse sets it going, and Bat has wings. */
export const ridesLift = (who: CrewName): boolean => who === 'fox' || who === 'dachshund';
/** What Mouse does, for a goal: "sets the lift going, so that Dog can ride up". */
export const liftDoes = (forWho: CrewName): string => `sets the lift going, so that ${forWho === 'fox' ? 'I' : NAMES[forWho]} can ride up`;
/** The link in one short sentence. */
export const liftWords = (by: CrewName, forWho: CrewName): string => `${NAMES[by]} ${liftDoes(forWho)}.`;
/** Said to whoever is at its foot once it goes: while it is on its way, if it has stopped for them because they stand under it, once it is there, as it goes up, and as it goes by the guard on a landing (stairGuard.ts). */
export const LIFT_LINES = { comes: 'The lift is coming. We wait for it.', under: 'Out from under the lift, or it stays up.', here: 'On to the lift, and stand still.', rides: 'Up we go.', past: 'He never looks at the lift.' } as const;

/** Every line of it that can be said, for whoever records them. */
export const everyLiftLine = (): string[] => [...(Object.keys(NAMES) as CrewName[]).filter(ridesLift).map((who) => liftWords('mouse', who)), ...Object.values(LIFT_LINES)];
