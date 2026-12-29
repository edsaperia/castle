// How large the rack is that a house of hounds has its boots on by the door, and how much wall it takes (src/props/bootRack.ts). In metres but for the row.
import { metres } from './scale';

/** Each pair's place along it, how high its back is and how far it stands out, and what is between it and the wall. */
export const RACK = { place: 0.26, end: 0.05, high: 0.86, deep: 0.34, wall: 0.02 } as const;
/** For how many pairs there are racks, the best first. */
export const PAIRS = [7, 5, 4, 2] as const;
export const rackFor = (pairs: number): number => metres(pairs * RACK.place + 2 * RACK.end);

/** What was left behind at a rack: a boot, a lead and a glove; a boar spear and a lead; or a glove and two leads. No two that are near each other have the same. */
export const LEFT = ['boot', 'spear', 'glove'] as const;
/** A rack's version, by its pairs and what was left there; and back. */
export const versionOf = (pairs: number, left: (typeof LEFT)[number]): number => pairs + 10 * LEFT.indexOf(left);
export const rackOf = (version: number): { readonly pairs: number; readonly left: (typeof LEFT)[number] } => ({ pairs: version % 10, left: LEFT[Math.floor(version / 10)] });
