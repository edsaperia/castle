// What the crew are called wherever the heist speaks of them, on the screen and by the narrator (Ed, 2026-12-27: "First, Fox
// scales the wall"): names, with no "the".
import type { CrewName } from './ask';

export const NAMES: Readonly<Record<CrewName, string>> = { fox: 'Fox', mouse: 'Mouse', bat: 'Bat', dachshund: 'Dog' };

/** What is said, on the plan and at home, once a castle's great prize is theirs, by its name: "We have the crown." */
export const wonWords = (prize: string): string => `We have the ${prize}.`;
