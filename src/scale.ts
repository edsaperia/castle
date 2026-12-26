/**
 * How long one unit of the sketch grid (an octagon's edge) is in real life. An assumption, not yet Ed's ruling.
 * At 2 m an octagon room is about 4.8 m across. Every default size of a material or prop goes through
 * `metres`, so changing this one number rescales them all.
 */
export const METRES_PER_UNIT = 2;

/** A real-world length, in grid units. */
export const metres = (length: number): number => length / METRES_PER_UNIT;
