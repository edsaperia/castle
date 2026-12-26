// What the player can stand on and bump into. The movement asks only these two questions, so it knows nothing of
// triangles, and a level can be anything that answers them.

/** The nearest thing to an upright line, and which way it lies from there. */
export interface Contact {
  /** Level distance from the line. 0 when the thing crosses it. */
  readonly distance: number;
  /** From the line to the thing. */
  readonly dx: number;
  readonly dz: number;
}

/** Where a straight line first meets a surface: how far along it, and the surface's normal, turned to face back along the line. */
export interface Hit {
  readonly distance: number;
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
}

/** Places are in the drawing's coordinates, in grid units: x and z are level and y is up. */
export interface Level {
  /** The height of the highest surface at (x, z) that is no higher than `top` and no lower than `bottom`. */
  surfaceBelow(x: number, z: number, top: number, bottom: number): number | undefined;
  /** The nearest thing within `radius` of the upright line at (x, z), looking only between heights `bottom` and `top`. */
  nearest(x: number, z: number, bottom: number, top: number, radius: number): Contact | undefined;
  /** The first surface on the line from (x, y, z) along a direction of length 1, no further than `far`. Only the prototypes ask it. */
  cast?(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number): Hit | undefined;
}
