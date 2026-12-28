// Set a machine going for another of the crew (liftLink.ts): walk up to it, and it is Mouse's clockwork. Done once that is
// over, mended or left. Never asked of a castle: made only for a link.
import type { BeatKind } from './kind';

export const mend: BeatKind = {
  kind: 'mend',
  fits: () => undefined,
  act: () => 'the star clock at the head of the stairs',
  isDone: (_, { isGameOver }) => isGameOver === true,
};
