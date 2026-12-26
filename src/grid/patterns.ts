import { createRng } from '../rng';
import { makeCutMap, type Cut, type CutMap, type Region } from './grid';

/** The ways the page fills a patch of the sketch grid with cuts. */
export type Pattern = 'classic' | 'tiltedSquares' | 'island' | 'random';

/** The patch the page shows: 12 × 12 grid squares, centred on the main cell at (0, 0). */
export const PATCH: Region = { u0: -6, v0: -6, columns: 12, rows: 12 };

/**
 * The island is the 8 × 8 grid squares from -4 to 4. Its border runs through main-cell centres (even numbers), so the
 * cells along its sides are Ed's half octagon.
 */
const ISLAND_REACH = 4;

const CUTS: readonly Cut[] = ['even', 'octagon', 'offset'];

/** The seed matters only to `random`. */
export function patternCuts(pattern: Pattern, seed: number, region: Region = PATCH): CutMap {
  switch (pattern) {
    case 'classic':
      return makeCutMap(region, () => 'octagon');
    case 'tiltedSquares':
      return makeCutMap(region, () => 'even');
    case 'island': {
      const inside = (n: number) => n >= -ISLAND_REACH && n < ISLAND_REACH;
      return makeCutMap(region, (u, v) => (inside(u) && inside(v) ? 'octagon' : 'even'));
    }
    case 'random': {
      const rng = createRng(seed);
      return makeCutMap(region, () => CUTS[Math.floor(rng() * CUTS.length)]);
    }
  }
}
