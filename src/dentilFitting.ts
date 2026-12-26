/**
 * How dentils, the small square blocks in a row under a ledge, fill a length of it. Plain numbers in grid units (2 m).
 * The sizes are explained in docs/DENTILS.md.
 */
import { metres } from './scale';

export const DENTIL = {
  /** From the middle of one block to the next, as near as a whole number of them comes to it. */
  pitch: metres(0.2),
  /** How much of that is block. The rest is the gap. */
  share: 0.6,
  high: metres(0.14),
  /** How far a block stands out from its wall: less than the ledge over it. */
  proud: metres(0.07),
  /** The narrow band under them, and how far it stands out. */
  band: metres(0.03),
  bandProud: metres(0.03),
} as const;

/** The course on a mantel is smaller, to go with its carving. */
export const SMALL_DENTIL = { pitch: metres(0.11), share: 0.6, high: metres(0.07), proud: metres(0.045) } as const;

/** Fewer than this many blocks do not look like a course. */
const FEWEST = 2;

export interface DentilFit { count: number; pitch: number; /** How wide a block is. */ wide: number }

/** A whole number of blocks, with half a gap at each end. Nothing if there is no room for a course. */
export function fitDentils(length: number, { pitch, share }: { pitch: number; share: number } = DENTIL): DentilFit | undefined {
  const count = Math.round(length / pitch);
  if (count < FEWEST) return undefined;
  const own = length / count;
  return { count, pitch: own, wide: own * share };
}

/** Where the middle of each block is along the length. */
export const dentilMiddles = ({ count, pitch }: DentilFit): number[] => Array.from({ length: count }, (_, k) => (k + 0.5) * pitch);
