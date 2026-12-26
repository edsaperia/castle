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

/** Where a path goes down: up from `floor` to the next, down to `floor` again, and up once more. */
export interface Descent {
  path: number;
  floor: number;
}

/** The most paths that go down from the same floor, but for one path with its images: more leave no space for the rest. */
const MOST_FROM_ONE_FLOOR = 2;

/**
 * Chooses which paths go down a floor again, and where: one of them as often as asked, the others up to as often, where
 * a floor is not too full of stairs. Never from the top floor, to the ground floor, or where the path climbs by an open
 * stairwell. `images` is how many paths of the castle each of these stands for.
 */
export function chooseDescents(most: number, paths: readonly number[], images: number, floors: number, climbs: readonly StairwellClimb[], rng: Rng): Descent[] {
  if (most === 0) return [];
  const shuffled = <T>(items: T[]) => items.map((item) => ({ item, at: rng() })).sort((x, y) => x.at - y.at).map(({ item }) => item);
  const able = shuffled(paths.filter((path) => climbs.every((climb) => climb.path !== path)));
  const count = new Array<number>(floors + 1).fill(0);
  const descents = able.flatMap((path, i) => {
    const times = i === 0 ? most : Math.floor(rng() * (most + 1));
    const from = shuffled(Array.from({ length: floors - 3 }, (_, j) => j + 2))
      .filter((floor) => i === 0 || count[floor] + images <= MOST_FROM_ONE_FLOOR).slice(0, times);
    for (const floor of from) count[floor] += images;
    return from.map((floor) => ({ path, floor }));
  });
  return descents.sort((x, y) => x.path - y.path || x.floor - y.floor);
}
