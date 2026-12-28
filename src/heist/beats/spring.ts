// Spring a friend who is locked up: find the keys in the jail, and open the cell with them, or as Mouse, pick its lock (Ed, 2026-12-27: "the way you
// unlock each character is spring them from the jail in their castle"). Done once the door stands open.
import type { BeatKind } from './kind';
import { NAMES } from '../crewNames';

export const spring: BeatKind = {
  kind: 'spring',
  // Only asked for by whoever makes a plan with somebody to be sprung, for the room alone does not say whom.
  fits: ({ short }) => (short === 'dungeon' ? {} : undefined),
  act(_, __, friend, door) {
    if (!friend) return 'look for the barred cells';
    // Fox tells it, and says "me" of Fox.
    const [them, their] = friend.who === 'fox' ? ['me', 'my'] : [NAMES[friend.who], `${NAMES[friend.who]}’s`];
    if (friend.by === 'lock') return `Mouse picks the lock on ${their} door${door ? `, ${door}` : ''}`;
    if (door) return `you have the keys. Now ${their} door, ${door}`;
    return friend.by === 'snatch' ? `Bat flies for the keys, and lets ${them} out` : `find the keys, and let ${them} out`;
  },
  isDone: (_, { isFree }) => isFree ?? false,
};
