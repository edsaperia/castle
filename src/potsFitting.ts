// How large the honey pots are that a house of bears has in for the winter, and how much wall a row of them takes (src/props/honeyPots.ts). In metres but for the row.
import { metres } from './scale';

export const POT = { wide: 0.24, high: 0.27, apart: 0.035, wall: 0.03 } as const;
/** How many are in a row against a wall, the best first. */
export const POTS_IN_ROW = [7, 5, 3] as const;
export const rowOfPots = (count: number): number => metres(count * (POT.wide + POT.apart));
