// The kinds of symmetry the sketch grid has, as plain data: what each does to a cell's place on the lattice.

/**
 * How a castle repeats itself, seen from above.
 *
 * - `mirror`: across one of the grid's diagonals, the line in through the front gate.
 * - `axisMirror`: across one of the grid's axes, which runs through two corners of a square castle.
 * - `halfTurn`: turned by 180° about its middle. `quarterTurn`: turned by 90°, 180° and 270°.
 * - `twoMirrors`: across both diagonals, and so turned by 180° too.
 * - `fourMirrors`: across both diagonals and both axes, and so turned by 90° too.
 * - `eightfold`: as near as the grid comes to a turn by 45°. The grid itself has none, so what holds exactly is the
 *   quarter turn; the wall, its towers and the keep are eight-sided, with straight and slanting sides nearly alike.
 */
export type Symmetry = 'none' | 'mirror' | 'axisMirror' | 'halfTurn' | 'quarterTurn' | 'twoMirrors' | 'fourMirrors' | 'eightfold';

export const SYMMETRIES: readonly Symmetry[] = ['none', 'mirror', 'axisMirror', 'halfTurn', 'quarterTurn', 'twoMirrors', 'fourMirrors', 'eightfold'];

/**
 * One way a symmetry moves the castle onto itself: lattice cell (a, b) goes to (aa·a + ab·b, ba·a + bb·b).
 * It is a mirror if it turns the plan over.
 */
export interface Motion {
  readonly aa: number;
  readonly ab: number;
  readonly ba: number;
  readonly bb: number;
}

const motion = (aa: number, ab: number, ba: number, bb: number): Motion => ({ aa, ab, ba, bb });

const STAY = motion(1, 0, 0, 1);
const QUARTER = motion(0, -1, 1, 0);
const HALF = motion(-1, 0, 0, -1);
const THREE_QUARTERS = motion(0, 1, -1, 0);
/** Across the line b = 0, in through the front gate, and across a = 0. */
const ACROSS_A = motion(1, 0, 0, -1);
const ACROSS_B = motion(-1, 0, 0, 1);
/** Across a = b and a = −b. */
const ACROSS_AXIS = motion(0, 1, 1, 0);
const ACROSS_OTHER_AXIS = motion(0, -1, -1, 0);

/** Every motion of each symmetry, staying put first. Doing any two in turn is another of them. */
export const MOTIONS: Record<Symmetry, readonly Motion[]> = {
  none: [STAY],
  mirror: [STAY, ACROSS_A],
  axisMirror: [STAY, ACROSS_AXIS],
  halfTurn: [STAY, HALF],
  quarterTurn: [STAY, QUARTER, HALF, THREE_QUARTERS],
  twoMirrors: [STAY, HALF, ACROSS_A, ACROSS_B],
  fourMirrors: [STAY, QUARTER, HALF, THREE_QUARTERS, ACROSS_A, ACROSS_B, ACROSS_AXIS, ACROSS_OTHER_AXIS],
  eightfold: [STAY, QUARTER, HALF, THREE_QUARTERS],
};

export const isMirror = ({ aa, ab, ba, bb }: Motion) => aa * bb - ab * ba < 0;

const isSame = (one: Motion, other: Motion) => one.aa === other.aa && one.ab === other.ab && one.ba === other.ba && one.bb === other.bb;

/** Which motion of a symmetry does the same as its motion `first` and then its motion `then`. */
export function inTurn(symmetry: Symmetry, first: number, then: number): number {
  const motions = MOTIONS[symmetry];
  const [p, q] = [motions[first], motions[then]];
  const both = motion(q.aa * p.aa + q.ab * p.ba, q.aa * p.ab + q.ab * p.bb, q.ba * p.aa + q.bb * p.ba, q.ba * p.ab + q.bb * p.bb);
  return motions.findIndex((one) => isSame(one, both));
}

/** Which motion undoes one. */
export const undoes = (symmetry: Symmetry, index: number): number => MOTIONS[symmetry].findIndex((_, other) => inTurn(symmetry, index, other) === 0);

/** Which of a symmetry's motions a named one is. */
const indexOf = (symmetry: Symmetry, wanted: Motion) => MOTIONS[symmetry].findIndex((one) => isSame(one, wanted));

/**
 * How a symmetry about the castle's middle shares out the paths. Its motions carry one **sector** of the castle onto
 * all the others, so only the sector's own paths are thought up: `free` paths beside each other, and with `onLine`
 * one more that runs along the mirror line in through the gate.
 */
export interface SectorPaths {
  free: number;
  onLine: boolean;
}

/** The sector's paths for a castle with this many, or null if they can't be shared out. */
export function sectorPaths(symmetry: Symmetry, paths: number): SectorPaths | null {
  const size = MOTIONS[symmetry].length;
  const free = Math.floor(paths / size);
  const rest = paths % size;
  if (rest === 0) return { free, onLine: false };
  // A path on a mirror line is its own image in that line, so it has half as many images.
  const hasLine = symmetry === 'twoMirrors' || symmetry === 'fourMirrors';
  return hasLine && rest === size / 2 ? { free, onLine: true } : null;
}

/** A boundary of the sector that a link or a room may join across: which of its paths, and the motion to the other side. */
export interface SectorEdge {
  from: 'first' | 'last';
  to: 'first' | 'last';
  by: number;
}

export function sectorEdges(symmetry: Symmetry): SectorEdge[] {
  const across = (path: 'first' | 'last', line: Motion): SectorEdge => ({ from: path, to: path, by: indexOf(symmetry, line) });
  switch (symmetry) {
    case 'axisMirror': return [across('last', ACROSS_AXIS)];
    case 'halfTurn': return [{ from: 'last', to: 'first', by: indexOf(symmetry, HALF) }];
    case 'quarterTurn':
    case 'eightfold': return [{ from: 'last', to: 'first', by: indexOf(symmetry, QUARTER) }];
    case 'twoMirrors': return [across('last', ACROSS_B), across('first', ACROSS_A)];
    case 'fourMirrors': return [across('last', ACROSS_AXIS), across('first', ACROSS_A)];
    default: return [];
  }
}
