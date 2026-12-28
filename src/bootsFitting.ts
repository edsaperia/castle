// How large the rack is that a house of hounds has its boots on by the door, and how much wall it takes (src/props/bootRack.ts). In metres but for the row.
import { metres } from './scale';

/** Each pair's place along it, how high its back is and how far it stands out, and what is between it and the wall. */
export const RACK = { place: 0.26, end: 0.05, high: 0.86, deep: 0.34, wall: 0.02 } as const;
/** For how many pairs there are racks, the best first. */
export const PAIRS = [7, 5, 4] as const;
export const rackFor = (pairs: number): number => metres(pairs * RACK.place + 2 * RACK.end);
