// Open a window from inside, so that another of the crew can come in at it later (links.ts, the window): walk up to it.
// Done once its shutters are open. Never asked of a castle: made only for a link.
import type { BeatKind } from './kind';

export const unlatch: BeatKind = {
  kind: 'unlatch',
  fits: () => undefined,
  act: () => 'we open the window',
  isDone: (_, { opened }) => opened === true,
};
