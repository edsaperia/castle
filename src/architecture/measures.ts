// The sizes the architectural sketches share, in grid units (an octagon's edge is 1).

/** One storey, floor to floor. Proposed, not yet agreed with Ed: see docs/ARCHITECTURE.md, "Floor height". */
export const FLOOR_HEIGHT = 2;

/** A wall stands wholly inside the cell that owns it, this far in from the edge. */
export const WALL_THICKNESS = 0.12;

/** The floor between two storeys: its top is level with the storey above. */
export const FLOOR_SLAB = 0.1;

/** The two edges of the pure cells: octagons and diamonds, and tilted squares. */
export const SHORT_EDGE = 1;
export const LONG_EDGE = 1 + Math.SQRT1_2;

/** A person for scale, 1.7 m tall when a grid unit is 2 m. */
export const FIGURE_HEIGHT = 0.85;
