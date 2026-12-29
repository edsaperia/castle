// Spring a friend who is locked up: find the keys in the jail, and open the cell with them, or as Mouse, pick its lock (Ed, 2026-12-27: "the way you
// unlock each character is spring them from the jail in their castle"). Done once the door stands open.
import type { BeatKind } from './kind';
import { the } from '../crewNames';

/** The rooms that somebody is locked up beside (places.ts). */
const JAILS: ReadonlySet<string> = new Set(['dungeon', 'nursery']);

export const spring: BeatKind = {
  kind: 'spring',
  // Only asked for by whoever makes a plan with somebody to be sprung, for the room alone does not say whom.
  fits: ({ short }) => (JAILS.has(short) ? {} : undefined),
  act(_, __, friend, door) {
    if (!friend) return 'the one with the barred cells';
    // Fox tells it, and says "my" of Fox.
    const their = friend.who === 'fox' ? 'my' : `${the(friend.who)}’s`;
    if (friend.by === 'lock') return `our mouse picks the lock on ${their} door${door ? `, ${door}` : ''}`;
    // Behind the gaoler, a side "as we come in" sent two strangers of two to the wrong cell or back: who is in it can be seen.
    if (door && friend.by === 'paw') return `we have the keys. Now ${their} door, the one with paws at the ${friend.roomOf ? 'hatch' : 'bars'}`;
    if (door) return `we have the keys. Now ${their} door, ${door}`;
    return friend.by === 'snatch' ? `the bat flies for the keys, and then ${their} door` : `the keys first, and then ${their} door`;
  },
  isDone: (_, { isFree }) => isFree ?? false,
};
