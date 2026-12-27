import { afterAll, expect } from 'vitest';
import { checkWatchesOf } from './helpers/watchedCastles';

// Forty-four castles in four files, which run side by side.
const found = new Map<number, number>();
checkWatchesOf(Array.from({ length: 11 }, (_, i) => 133 + i), found);
// Most castles have a place for one, or none of this would mean anything.
afterAll(() => expect([...found.values()].filter((count) => count > 0).length).toBeGreaterThanOrEqual(7));
