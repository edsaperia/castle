// A friend in the jail, and how they are let out (Ed, 2026-12-27: "we start with fox, he springs mouse from the mouse
// castle to join the crew, etc?"). What opens a cell is kept apart from who is in it, so that one of the crew who has
// been caught can be sprung the same way. Plain rules over the castle's dungeon: play.ts goes by them.
import type { Dungeon } from '../castle/dungeon';
import { SLACK } from '../deeds/deed';
import { BARS_AHEAD, HUG_APART } from '../crew/storybook/together';
import type { Level } from '../player/level';
import { metres } from '../scale';
import type { Round } from '../minigames/frame';
import type { Snatch } from '../minigames/snatch/lay';
import type { CrewName } from './ask';

/** Who is locked up, in which of the dungeon's cells, and how they are let out: with the keys from their board; by Mouse, who needs none, at the door's own lock; by Bat, who takes the keys on the wing (the snatch); or by Fox, who has them off the sleeping gaoler's hook (the steady paw), and opens the door with them. */
export interface Friend {
  readonly who: CrewName;
  readonly cell: number;
  readonly by: 'keys' | 'lock' | 'snatch' | 'paw';
  /** Whose own room it is that they are shut in, where it is no dungeon (docs/UNDERGROUND.md, *A room of one's own*): the words go by that. */
  readonly roomOf?: CrewName;
  /** The place of the guards' graph before the door, where they are once they are out. */
  readonly node: number;
  /** How hard that is, for a minigame, and the seed it is laid out from. */
  readonly game?: { readonly round: Round; readonly seed: number };
  /** For Bat, his way through the air of the jail. */
  readonly ring?: Snatch;
}

/** What is played to let somebody out counts as the heist's own of that name, and is played nowhere else in it. */
export const gamesIn = ({ game, friend }: { readonly game?: { readonly name: string }; readonly friend?: Pick<Friend, 'by'> }): string[] => [...(game ? [game.name] : []), ...(friend?.by === 'paw' ? ['paw'] : [])];

/** The keys and the door are in reach within this of them, level, in grid units (1.1 m, 1.3 m). */
export const REACH = { keys: 0.55, door: 0.65 } as const;
/** How long the door takes to swing open, in seconds. */
export const SWINGS = 1.1;

/** Whether somebody is near enough to a cell's door to open it, or to begin on its lock. */
export function isAtDoor({ cells }: Pick<Dungeon, 'cells'>, { cell }: Pick<Friend, 'cell'>, at: { x: number; y: number; z: number }): boolean {
  const { door } = cells[cell];
  return Math.hypot(door.x - at.x, door.z - at.z) <= REACH.door && Math.abs(door.y - at.y) < 0.5;
}

/**
 * Lets time pass in the jail, with whoever has come for them at a place: the keys are taken from their board, and with
 * them in hand the door is opened, each as `does` says that its button was pressed: it is asked only where that is in reach,
 * or a little over (`SLACK`), with how far off it is as a share of the reach. Whether the door stands open. With `isHooked`
 * the keys are not to be had by walking up to them.
 */
export function letOut(dungeon: Dungeon, { cell }: Pick<Friend, 'cell'>, at: { x: number; y: number; z: number }, seconds: number, does: (what: 'keys' | 'door', far: number) => boolean, isHooked = false): boolean {
  const { keys, cells } = dungeon;
  const { door } = cells[cell];
  const isDone = (what: 'keys' | 'door', spot: { x: number; z: number }) => {
    const far = Math.abs(door.y - at.y) < 0.5 ? Math.hypot(spot.x - at.x, spot.z - at.z) / REACH[what] : Infinity;
    return far <= SLACK && does(what, far);
  };
  if (!keys.isTaken && !isHooked && isDone('keys', keys)) keys.take();
  // Begun, it swings open by itself.
  if (door.share > 0 || (keys.isTaken && isDone('door', door))) door.open(door.share + seconds / SWINGS);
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

/** How far within the bars they wait, for their paws to be on them; and how far before the door the other steps back to, the furthest that is free. They come out to where a hug needs them. */
const [WITHIN, BACK] = [metres(BARS_AHEAD), [0.86, 0.78, 0.68]];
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
  const far = BACK.find((one) => { const { x, z } = out(one); return !level.nearest(x, z, door.y + 0.2, door.y + 0.6, WIDE); }) ?? BACK.at(-1)!;
  return { who, from: atTheBars(dungeon, cell, level), to: { ...out(far - metres(HUG_APART)), yaw: door.yaw }, stands: { ...out(far), yaw: door.yaw + Math.PI }, side: [dz, -dx], words: THANKS[who] };
}

/** Whoever is out goes on from so far along their way, or as near to that as there is room: the camera is behind them, and by the door that would be in the cell, as if they were locked up still. */
const ONWARD = [3, 2.4, 1.8, 1.2].map(metres);

/** Where they go on from: from where they stood, along these places of their way, and turned to the rest of it. From one place to the next is known to be clear, but not from where they stood to the first. The places are of the drawing, x and z. Undefined where there is no room for it. */
export function goesOnFrom(from: { x: number; y: number; z: number }, way: readonly { x: number; z: number }[], level: Pick<Level, 'nearest' | 'surfaceBelow' | 'cast'>): Facing | undefined {
  const along = (by: number) => {
    let last: { x: number; z: number } = from;
    for (const next of way) {
      const far = Math.hypot(next.x - last.x, next.z - last.z);
      if (far >= by) return { x: last.x + ((next.x - last.x) * by) / far, z: last.z + ((next.z - last.z) * by) / far, isFirst: next === way[0] };
      [by, last] = [by - far, next];
    }
    return undefined;
  };
  for (const by of ONWARD) {
    const at = along(by);
    if (!at) continue;
    const far = Math.hypot(at.x - from.x, at.z - from.z);
    const y = level.surfaceBelow(at.x, at.z, from.y + 0.2, from.y - 0.2);
    if (y === undefined || far < 1e-6 || level.nearest(at.x, at.z, y + 0.2, y + 0.6, WIDE)) continue;
    if (at.isFirst && level.cast?.(from.x, from.y + 0.3, from.z, (at.x - from.x) / far, 0, (at.z - from.z) / far, far) !== undefined) continue;
    const next = along(by + metres(1.2)) ?? way.at(-1)!;
    return { x: at.x, y, z: at.z, yaw: Math.atan2(at.x - next.x, at.z - next.z) };
  }
  return undefined;
}

/** Who is glad in which way: the bat is above a hug. */
export const GREETS: Readonly<Record<CrewName, 'hug' | 'bow'>> = { fox: 'bow', mouse: 'hug', bat: 'bow', dachshund: 'hug' };

/** Told once, as Bat first comes to an edge that he is to go over (play/gliding.ts): told on any walk, it misled (#414). */
export const WINGS = { says: 'Hold the leap, and our bat opens his wings.' } as const;
/** What they say when they first see who has come, and once they are out. */
/** And by one who says where they are, to whoever is not over them but on their own floor (#553). */
export const ON_A_LEVEL: Readonly<Partial<Record<CrewName, string>>> = { bat: '“Finally. In here,” whispers the bat.' };
export const WHISPERS: Readonly<Record<CrewName, string>> = {
  fox: '“Psst. Over here,” I whisper.', mouse: '“Psst! In here!” whispers the mouse.', bat: '“Finally. Down here,” whispers the bat.', dachshund: '“Is it supper?” whispers the dog.',
};
export const THANKS: Readonly<Record<CrewName, string>> = {
  fox: '“I was about to leave,” I say.', mouse: '“You came! I knew you would,” says the mouse.', bat: '“You took your time,” says the bat.', dachshund: '“I had a hole nearly done,” says the dog.',
};
