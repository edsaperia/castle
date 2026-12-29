// Haul the great door of the family's vault open (allFour.ts), Dog's: done once that is over. Never asked of a castle: made
// only for that door.
import type { BeatKind } from './kind';

export const haul: BeatKind = {
  kind: 'haul',
  fits: () => undefined,
  act: () => 'the wheel of the great door',
  isDone: (_, { isGameOver }) => isGameOver === true,
};
