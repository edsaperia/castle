import type { FurnitureKind } from '../../src/furnitureFitting';

/** The pieces of kitchens, store rooms, libraries and stables, which have limits of their own in workRooms.test.ts. */
export const WORK_KINDS: ReadonlySet<string> = new Set<FurnitureKind>([
  'Kitchen hearth', 'Bread oven', 'Work table', 'Pan rack', 'Water butt', 'Barrels', 'Sacks', 'Crates', 'Bottle rack', 'Ropes', 'Firewood',
  'Tall bookcase', 'Bookcase and ladder', 'Reading table', 'Stalls', 'Tack rail', 'Hay heap', 'Water trough', 'Cart', 'Straw',
]);

/** What only some castles have: a dungeon's, for a heist, and a clock's, tested in clock.test.ts. */
export const DUNGEON_KINDS: ReadonlySet<string> = new Set<FurnitureKind>(['Cell bench', 'Wall chain', 'Gaoler table', 'Key board', 'Turned portrait', 'Clock frame']);

/** What only a poor house has, tested in means.test.ts. */
export const HOMELY_KINDS: ReadonlySet<string> = new Set<FurnitureKind>(['Straw bed', 'Bench', 'Plain table', 'Spinning wheel', 'Chained book', 'Churns', 'Brooms', 'Herbs', 'Cloaks', 'Drawings']);
/** What only one who is shut in their own room has. */
export const OWN_ROOM_KINDS: ReadonlySet<string> = new Set<FurnitureKind>(['Lock shelf']);
