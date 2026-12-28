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

/** Something one may hop up onto from the floor it stands on: a level rectangle, `half` its two half lengths along `along` and across it. */
export interface HopBox { readonly at: readonly [x: number, z: number]; readonly along: readonly [x: number, z: number]; readonly half: readonly [number, number]; readonly base: number; readonly top: number }

/** A door's leaf standing open: its hinge, the way it runs from there, how long it is, the side the wall is on, the way it runs when it is shut, which is over its doorway, and its foot. */
export interface OpenLeaf { readonly hinge: readonly [x: number, z: number]; readonly run: readonly [x: number, z: number]; readonly length: number; readonly wall: readonly [x: number, z: number]; readonly shuts: readonly [x: number, z: number]; readonly base: number }

/** A spiral stair: its middle, the height of its foot and of its head, and how far apart its landings are. Its steps wind up to the left of one who goes up them. */
export interface Spiral { readonly at: readonly [x: number, z: number]; readonly foot: number; readonly head: number; readonly floor: number }

/** What the movement knows of the things that stand in rooms, besides their being solid: near a place, by a grid. */
export interface Pieces {
  hopsNear(x: number, z: number): readonly HopBox[];
  leavesNear(x: number, z: number): readonly OpenLeaf[];
  /** The spiral stairs of the castle. */
  readonly spirals?: readonly Spiral[];
}

/** Places are in the drawing's coordinates, in grid units: x and z are level and y is up. */
export interface Level {
  /** The pieces that stand in it, where it knows them: what one may hop onto, and the doors that stand open. */
  readonly pieces?: Pieces;
  /** The same with no door leaves that stand open, where it can tell them apart: for the camera, which goes through them. */
  readonly pastLeaves?: Level;
  /**
   * What in it may change from one moment to the next, such as the ways that are shut now: what is measured in it holds
   * only while these are the same, thing for thing. `undefined` from it: it changes all the time, and nothing measured in
   * it holds. Without it, it always answers the same.
   */
  readonly changing?: () => readonly object[] | undefined;
  /** The height of the highest surface at (x, z) that is no higher than `top` and no lower than `bottom`. */
  surfaceBelow(x: number, z: number, top: number, bottom: number): number | undefined;
  /** The nearest thing within `radius` of the upright line at (x, z), looking only between heights `bottom` and `top`. */
  nearest(x: number, z: number, bottom: number, top: number, radius: number): Contact | undefined;
  /** The first surface on the line from (x, y, z) along a direction of length 1, no further than `far`. Only the prototypes ask it. */
  cast?(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number): Hit | undefined;
}
