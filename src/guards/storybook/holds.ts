// Where a house's guard has hold of somebody, and how high his helmet is, in metres: what those who are held, and those who
// put an end to it, are placed by. Measured from the guards' own model files, and tested against them.
import { SCRUFF_AT } from '../../crew/storybook/together';
import type { HouseName } from '../../houses';

/** From the guard's place: to his right, ahead of him, and up. */
export interface Place { readonly right: number; readonly ahead: number; readonly up: number }

/** His right fist as he leads somebody (`lead`), and as he stands and holds them (`holding`). */
const FISTS: Readonly<Partial<Record<HouseName, readonly [lead: Place, holding: Place]>>> = {
  crumb: [{ right: 0.22, ahead: 0.18, up: 0.71 }, { right: 0.22, ahead: 0.14, up: 0.81 }],
  dangle: [{ right: 0.21, ahead: 0.18, up: 0.74 }, { right: 0.21, ahead: 0.14, up: 0.83 }],
  drool: [{ right: 0.24, ahead: 0.25, up: 1.14 }, { right: 0.24, ahead: 0.2, up: 1.28 }],
  honk: [{ right: 0.22, ahead: 0.18, up: 0.78 }, { right: 0.22, ahead: 0.14, up: 0.88 }],
  scratch: [{ right: 0.42, ahead: 0.3, up: 1.08 }, { right: 0.41, ahead: 0.27, up: 1.2 }],
  hoot: [{ right: 0.23, ahead: 0.18, up: 0.76 }, { right: 0.23, ahead: 0.14, up: 0.85 }],
  swank: [{ right: 0.22, ahead: 0.25, up: 1.18 }, { right: 0.22, ahead: 0.2, up: 1.33 }],
};
/** A plain guard's, in a castle that is nobody's. */
const PLAIN: readonly [lead: Place, holding: Place] = [{ right: 0.22, ahead: 0.25, up: 1.06 }, { right: 0.22, ahead: 0.21, up: 1.19 }];
/** From his wrist to the middle of what his fist has hold of. */
const FIST = 0.07;

/** Where the place is of one of the crew that he has `held by the scruff`, who faces as he does. */
export function heldAt(house: HouseName | undefined, animal: string, isLeading: boolean): Place {
  const { right, ahead, up } = ((house && FISTS[house]) ?? PLAIN)[isLeading ? 0 : 1];
  return { right, ahead: ahead + FIST, up: up - (SCRUFF_AT[animal] ?? 0.75) };
}

/** How high the middle of the top of his helmet is over his feet, under any plume: for `doing.strikesAt`. */
export const HELMETS: Readonly<Partial<Record<HouseName, number>>> = { crumb: 1.2, dangle: 1.25, drool: 1.75, honk: 1.42, scratch: 1.56, hoot: 1.25, swank: 1.75 };
