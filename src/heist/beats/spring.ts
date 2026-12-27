// Spring a friend who is locked up: find the keys in the jail, and open the cell with them (Ed, 2026-12-27: "the way you
// unlock each character is spring them from the jail in their castle"). Done once the door stands open.
import type { BeatKind } from './kind';
import { FRIENDS } from '../friend';

export const spring: BeatKind = {
  kind: 'spring',
  // Only asked for by whoever makes a plan with somebody to be sprung, for the room alone does not say whom.
  fits: ({ short }) => (short === 'dungeon' ? {} : undefined),
  act: (_, __, friend, hasKeys) => (!friend ? 'look for the barred cells' : hasKeys ? `you have the keys. Now ${FRIENDS[friend.who]}’s door` : `find the keys, and let ${FRIENDS[friend.who]} out`),
  isDone: (_, { isFree }) => isFree ?? false,
};
