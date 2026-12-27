import { afterAll, expect } from 'vitest';
import { checkWatchesOf, seedsOf } from './helpers/watchedCastles';

// Six castles here and six in the other file, which run side by side; `npm run watches` looks at 48.
const found = new Map<number, number>();
const seeds = seedsOf(1);
checkWatchesOf(seeds, found);
// Most castles have a place for one, or none of this would mean anything.
afterAll(() => expect([...found.values()].filter((count) => count > 0).length).toBeGreaterThanOrEqual(seeds.length / 2));
