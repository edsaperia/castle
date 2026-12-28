// How large the slippers are that a household leaves by its door, and how much wall a row of them takes (src/props/slippers.ts). Plain sums, in metres but for the row.
import { metres } from './scale';

/** How long the largest is and the smallest, how wide one is for its length, what is between two pairs, and between them and the wall. */
export const SLIPPERS = { longest: 0.27, shortest: 0.14, wide: 0.56, apart: 0.025, wall: 0.04 } as const;

export const slipperLength = (k: number, count: number): number => SLIPPERS.longest + ((SLIPPERS.shortest - SLIPPERS.longest) * k) / Math.max(1, count - 1);
export const pairWidth = (long: number): number => long * SLIPPERS.wide * 2.06;
/** How much wall a row of so many pairs is along, in grid units. */
export const rowOfSlippers = (count: number): number => metres(Array.from({ length: count }, (_, k) => pairWidth(slipperLength(k, count)) + SLIPPERS.apart).reduce((sum, one) => sum + one, 0));
