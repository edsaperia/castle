// Mouse's lock on the great door of the family's vault (#407): beside its brass wheel, on the side away from its hinges. The
// door is the castle's own, and stays shut: there is Dog's haul to come.
import type { OpenCastle } from '../../castle/createCastle';
import type { Point } from '../../grid/grid';
import { fits } from '../../play/body';
import { metres } from '../../scale';
import { familysDoor } from '../greatDoor';
import { layPuzzle, type Puzzle } from './cut';
import type { Round } from '../frame';
import { STANDS, type LockedDoor } from './place';

/** How far along from the middle of the door, as a share of its width, and how far off its face: clear of the wheel, which its leather lies over. */
const LOCK = { aside: 0.22, off: metres(0.1) } as const;

export interface LaidLock { readonly locked: LockedDoor; readonly puzzle: Puzzle; /** With Bat's lantern on the floor beside. */ readonly isByLantern?: true }

/** The lock there, if somebody can stand before it. `hasKey`, that Bat has brought its key. */
export function greatLock({ dressed, level }: Pick<OpenCastle, 'dressed' | 'level'>, round: Round, seed: number, hasKey = false): LaidLock | undefined {
  const door = familysDoor(dressed, level);
  if (!door) return undefined;
  const { at, out, right, width, face, hinges } = door;
  const by = (aside: number, far: number) => ({ x: at.x + right.x * aside + out.x * far, y: at.y, z: at.z + right.z * aside + out.z * far });
  const aside = -hinges * LOCK.aside * width;
  const stand = by(aside, STANDS);
  if (!fits(level, stand)) return undefined;
  // As if it were hung on its left: only where the lock is comes of it.
  const left = by(-width / 2, 0);
  const still = { hinge: [left.x, -left.z] as Point, facing: Math.atan2(-out.z, out.x) };
  return {
    locked: {
      cell: { open() {} }, opens: 'There. Now for the wheel.', ...(hasKey && { intro: 'Our bat’s key turns the first bolt. The rest want small paws.' }), isLit: 0.4, isLeft: true, off: face + LOCK.off, width, base: at.y, into: door.into, before: door.room,
      shut: still, open: still, swing: 0, lockAt: width / 2 + aside, bolt: hinges === 1 ? -1 : 1, stand: { ...stand, yaw: Math.atan2(out.x, out.z) },
    },
    puzzle: layPuzzle(round, seed),
    isByLantern: true,
  };
}
