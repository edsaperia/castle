// What Bat drops: on a head, or into a friend's paws. Plain data; `view.ts` has their shapes by the same names.
import { metres } from '../../scale';

export type ThingName = 'key' | 'rope' | 'ham' | 'flowerpot' | 'flour';
export interface Thing {
  readonly name: ThingName;
  /** As the words have it: "a ring of keys", "the ham". */
  readonly called: string;
  readonly for: 'friend' | 'guard';
  /** How much of its speed the air takes from it, a share a second: a coil of rope falls shorter than a ham. */
  readonly drag: number;
  /** Half its height, as it lies. */
  readonly lies: number;
  /** How far its fall is heard where it hits nothing but the floor. */
  readonly carries: number;
}
export const THINGS: readonly Thing[] = [
  { name: 'key', called: 'the keys', for: 'friend', drag: 0, lies: metres(0.02), carries: metres(9) },
  { name: 'rope', called: 'the rope', for: 'friend', drag: 0.9, lies: metres(0.06), carries: metres(6) },
  { name: 'ham', called: 'the ham', for: 'guard', drag: 0, lies: metres(0.1), carries: metres(9) },
  { name: 'flowerpot', called: 'the flowerpot', for: 'guard', drag: 0.1, lies: metres(0.09), carries: metres(14) },
  { name: 'flour', called: 'the bag of flour', for: 'guard', drag: 0.6, lies: metres(0.1), carries: metres(7) },
];
