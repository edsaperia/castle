import type { FurnitureKind } from '../../src/furnitureFitting';

/** The pieces of kitchens, store rooms, libraries and stables, which have limits of their own in workRooms.test.ts. */
export const WORK_KINDS: ReadonlySet<string> = new Set<FurnitureKind>([
  'Kitchen hearth', 'Bread oven', 'Work table', 'Pan rack', 'Water butt', 'Barrels', 'Sacks', 'Crates', 'Bottle rack', 'Ropes', 'Firewood',
  'Tall bookcase', 'Bookcase and ladder', 'Reading table', 'Stalls', 'Tack rail', 'Hay heap', 'Water trough', 'Cart', 'Straw',
  // A clock tower's, tested in clock.test.ts.
  'Clock frame',
]);

/** What only a dungeon has, which only a castle built round a heist has. */
export const DUNGEON_KINDS: ReadonlySet<string> = new Set<FurnitureKind>(['Cell bench', 'Wall chain', 'Gaoler table', 'Key board', 'Turned portrait']);
