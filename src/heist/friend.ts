// A friend in the jail, and how they are let out (Ed, 2026-12-27: "we start with fox, he springs mouse from the mouse
// castle to join the crew, etc?"). What opens a cell is kept apart from who is in it, so that one of the crew who has
// been caught can be sprung the same way. Plain rules over the castle's dungeon: play.ts goes by them.
import type { Dungeon } from '../castle/dungeon';
import type { Level } from '../player/level';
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

type Place = { readonly x: number; readonly y: number; readonly z: number };
type Facing = Place & { readonly yaw: number };
/** Who comes free, and where each of the two is in the moment of it, in the drawing's coordinates. */
export interface Freed {
  readonly who: CrewName;
  /** Behind their bars, and where they come to, before the door. */
  readonly from: Facing;
  readonly to: Facing;
  /** Where whoever let them out steps back to, facing them. */
  readonly stands: Facing;
  /** The side of them that the open door does not stand on, level. */
  readonly side: readonly [x: number, z: number];
  /** What they say. */
  readonly words: string;
}

/** How far within the bars they wait, how far before the door they come, and how far beyond that the other stands: the furthest that is free. */
const [WITHIN, BEFORE, APART] = [0.36, 0.36, [0.52, 0.42, 0.32]];
/** Half the width that they need. */
const WIDE = 0.13;

/** Where a prisoner stands: at the bars of their door, or where a captive sits if something is in the way. */
export function atTheBars({ cells }: Dungeon, cell: number, level: Pick<Level, 'nearest'>): Facing {
  const { door, captive } = cells[cell];
  // The door's own way of facing is out of the cell.
  const [dx, dz] = [-Math.sin(door.yaw), -Math.cos(door.yaw)];
  const [x, z] = [door.x - dx * WITHIN, door.z - dz * WITHIN];
  return level.nearest(x, z, door.y + 0.1, door.y + 0.5, WIDE) ? captive : { x, y: door.y, z, yaw: door.yaw };
}

/** The moment that one of them comes free, from a cell whose door stands open now. */
export function comingOut(dungeon: Dungeon, { who, cell }: Pick<Friend, 'who' | 'cell'>, level: Pick<Level, 'nearest'>): Freed {
  const { door } = dungeon.cells[cell];
  const [dx, dz] = [-Math.sin(door.yaw), -Math.cos(door.yaw)];
  const out = (by: number) => ({ x: door.x + dx * by, y: door.y, z: door.z + dz * by });
  const far = APART.find((one) => { const { x, z } = out(BEFORE + one); return !level.nearest(x, z, door.y + 0.2, door.y + 0.6, WIDE); }) ?? APART.at(-1)!;
  return { who, from: atTheBars(dungeon, cell, level), to: { ...out(BEFORE), yaw: door.yaw }, stands: { ...out(BEFORE + far), yaw: door.yaw + Math.PI }, side: [dz, -dx], words: THANKS[who] };
}

/** Who is glad in which way: the bat is above a hug. */
export const GREETS: Readonly<Record<CrewName, 'hug' | 'bow'>> = { fox: 'bow', mouse: 'hug', bat: 'bow', dachshund: 'hug' };

/** What they say when they first see who has come, and once they are out. */
export const WHISPERS: Readonly<Record<CrewName, string>> = {
  fox: '“Psst. Over here,” I whisper.', mouse: '“Psst! In here!” whispers Mouse.', bat: '“Finally. Down here,” whispers Bat.', dachshund: '“Is it supper?” whispers Dog.',
};
export const THANKS: Readonly<Record<CrewName, string>> = {
  fox: '“I was about to leave,” I say.', mouse: '“You came! I knew you would,” says Mouse.', bat: '“You took your time,” says Bat.', dachshund: '“I had a hole nearly done,” says Dog.',
};
