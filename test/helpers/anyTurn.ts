import { expect } from 'vitest';

/** A line in any of the ways that it speaks of the crew (`spokenOf`, src/heist/crewNames.ts): which, is by the seed and the beat. */
export const anyTurn = (words: (turn: number) => string) => expect.toBeOneOf([0, 1, 7].map(words));
