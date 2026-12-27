// A friend in the jail, and how they are let out (Ed, 2026-12-27: "we start with fox, he springs mouse from the mouse
// castle to join the crew, etc?"). What opens a cell is kept apart from who is in it, so that one of the crew who has
// been caught can be sprung the same way. Plain rules over the castle's dungeon: play.ts goes by them.
import type { Dungeon } from '../castle/dungeon';
import type { CrewName } from './ask';

/** What the crew call each other. */
export const FRIENDS: Readonly<Record<CrewName, string>> = { fox: 'Fox', mouse: 'Mouse', bat: 'Bat', dachshund: 'Dog' };

/** Who is locked up, in which of the dungeon's cells, and how they are let out: with the keys from their board. */
export interface Friend { readonly who: CrewName; readonly cell: number; readonly by: 'keys'; /** The place of the guards' graph before the door, where they are once they are out. */ readonly node: number }

/** The keys are taken, and the door opened, by walking up to each: within this of them, level, in grid units (1.1 m, 1.3 m). */
export const REACH = { keys: 0.55, door: 0.65 } as const;
/** How long the door takes to swing open, in seconds. */
export const SWINGS = 1.1;

/**
 * Lets time pass in the jail, with whoever has come for them at a place: the keys are taken from their board, and with
 * them in hand the door is opened. Whether it stands open.
 */
export function letOut(dungeon: Dungeon, { cell }: Pick<Friend, 'cell'>, at: { x: number; y: number; z: number }, seconds: number): boolean {
  const { keys, cells } = dungeon;
  const { door } = cells[cell];
  const isBy = (spot: { x: number; z: number }, reach: number) => Math.hypot(spot.x - at.x, spot.z - at.z) <= reach && Math.abs(door.y - at.y) < 0.5;
  if (!keys.isTaken && isBy(keys, REACH.keys)) keys.take();
  // Begun, it swings open by itself.
  if (door.share > 0 || (keys.isTaken && isBy(door, REACH.door))) door.open(door.share + seconds / SWINGS);
  return door.share >= 1;
}
