import type { Rng } from '../rng';

/** A path's climb by one open stairwell, from its landing on one floor to its landing on another at least two up. */
export interface StairwellClimb {
  path: number;
  from: number;
  to: number;
}

/** Chooses which paths climb by an open stairwell and between which floors: mostly over all of them, or nearly. */
export function chooseStairwells(count: number, paths: readonly number[], floors: number, rng: Rng): StairwellClimb[] {
  const left = paths.slice();
  return Array.from({ length: count }, () => {
    const [path] = left.splice(Math.floor(rng() * left.length), 1);
    const spare = floors - 3;
    const lower = Math.floor(rng() * (Math.min(spare, 2) + 1));
    const upper = Math.floor(rng() * (Math.min(spare - lower, 1) + 1));
    return { path, from: 1 + lower, to: floors - upper };
  });
}

/** Whether a floor lies between the ends of a path's stairwell, where the path has space for one place only: a landing. */
export const isLanding = (climbs: readonly StairwellClimb[], path: number, floor: number) =>
  climbs.some((climb) => climb.path === path && floor > climb.from && floor < climb.to);
