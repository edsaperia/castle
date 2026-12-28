// Break open a way for another of the crew (links.ts, dogBreaks.ts): Dog goes up to a doorway that is walled up, or whose
// door has jammed, and through it by her ram, which is this beat's minigame. Done once she is in the room beyond:
// till then it is shut. Never asked of a castle: made only for a link.
import type { BeatKind } from './kind';

export const breaks: BeatKind = {
  kind: 'break',
  fits: () => undefined,
  act: () => 'we break through',
  isDone: ({ where }, { room }) => room === where.room,
};
