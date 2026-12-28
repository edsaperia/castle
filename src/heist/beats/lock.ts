// Pick the lock of the family's vault (allFour.ts), Mouse's, with the key that Bat has brought: done once that is over,
// picked or left. Never asked of a castle: made only for that door.
import type { BeatKind } from './kind';

export const lock: BeatKind = {
  kind: 'lock',
  fits: () => undefined,
  act: () => 'the lock of the great door',
  isDone: (_, { isGameOver }) => isGameOver === true,
};
