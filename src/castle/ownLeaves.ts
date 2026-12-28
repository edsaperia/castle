// The castle's own open leaf at a doorway, found again among its doors, for whoever shuts that doorway with it (a heist's
// barred door): where its hinge is and how it stands. Plain data, in plan coordinates.
import type { Point } from '../grid/grid';
import type { ArchedWay } from '../doorFitting';
import type { Doors } from './doors';

export interface OwnLeaf {
  /** Which of the castle's doors it is: its place in `doors.pieces`. */
  readonly piece: number;
  /** The room that it stands open in. */
  readonly room: string;
  readonly hand: 'left' | 'right';
  readonly way: ArchedWay;
  /** Its hinge, and how it is turned as it stands: as the drawing turns `doorLeaf`, about the upright. */
  readonly hinge: Point;
  readonly turn: number;
}

/** A hinge is no further from its doorway's side than this: the depth of the wall's face, its moulding and a pier's foot. */
const BY_THE_SIDE = 0.34;

/** The leaves that stand open at a doorway: `at` is the middle of its foot, `out` the way through it and `half` its half width. */
export function ownLeavesAt({ models, pieces }: Pick<Doors, 'models' | 'pieces'>, { at: [x, y, z], out: [ox, oy], half, room, other }: { readonly at: readonly [number, number, number]; readonly out: readonly [number, number]; readonly half: number; readonly room: string; readonly other: string }): OwnLeaf[] {
  const sides = [-1, 1].map((side): Point => [x + oy * half * side, y - ox * half * side]);
  return pieces.flatMap(({ model, room: own, at: [px, py, pz], facing }, piece) => {
    const { door, width } = models[model];
    if (!door || door.kind !== 'door' || door.isRaised || Math.abs(pz - z) > 0.01 || (own !== room && own !== other)) return [];
    // It runs from its hinge along its own back, its front to one side.
    const way = door.hand === 'left' ? 1 : -1;
    const run: Point = [-Math.sin(facing) * way, Math.cos(facing) * way];
    const hinge: Point = [px - (run[0] * width) / 2, py - (run[1] * width) / 2];
    return sides.some(([sx, sy]) => Math.hypot(sx - hinge[0], sy - hinge[1]) < BY_THE_SIDE) ? [{ piece, room: own, hand: door.hand, way: door.way, hinge, turn: facing + Math.PI / 2 }] : [];
  });
}

/** Those of a castle's doors that are not drawn just now, for somebody else draws them as they move. */
let away: { castle: object; pieces: ReadonlySet<number> } | undefined;
export const takeDown = (castle: object | undefined, pieces: Iterable<number> = []): void => { away = castle && { castle, pieces: new Set(pieces) }; };
const NONE: ReadonlySet<number> = new Set();
export const takenDown = (castle: object): ReadonlySet<number> => (away?.castle === castle ? away.pieces : NONE);
