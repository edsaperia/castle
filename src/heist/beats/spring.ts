// Spring a friend who is locked up: find the keys in the jail, and open the cell with them (Ed, 2026-12-27: "the way you
// unlock each character is spring them from the jail in their castle"). Done once the door stands open.
import type { BeatKind } from './kind';
import { NAMES } from '../crewNames';

export const spring: BeatKind = {
  kind: 'spring',
  // Only asked for by whoever makes a plan with somebody to be sprung, for the room alone does not say whom.
  fits: ({ short }) => (short === 'dungeon' ? {} : undefined),
  act: (_, __, friend, door) => (!friend ? 'look for the barred cells' : door ? `you have the keys. Now ${NAMES[friend.who]}’s door, ${door}` : `find the keys, and let ${NAMES[friend.who]} out`),
  isDone: (_, { isFree }) => isFree ?? false,
};
