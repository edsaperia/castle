// The ledges that Fox balances along (docs/WAYS.md, `balanced`), as the castle is dressed with them: a narrow course of
// stone on corbels, outside and high up, from a window that stands open in one room to another in the next. Only those that
// a heist's way goes by are built, and only where the wall is clear of all else that would be in the way.
import { direction, distance, leftOf } from '../architecture/plan';
import type { Point } from '../grid/grid';
import { metres } from '../scale';
import { isBeforeClimb, type ClimbWindow } from './climbWindow';
import type { OnWall } from './dressCastle';
import { FLOOR, HALF_WALL } from './measures';
import type { MeshMaker, Place } from './meshData';
import { isRoom, type Storeys } from './storeys';
import type { Room } from '../floorplan/floorPlan';

/** So deep and thick; Fox's middle is so far from the wall's face; and that much is clear to either side. */
export const LEDGE = { deep: metres(0.5), thick: metres(0.16), off: metres(0.36), clear: metres(0.14) } as const;
/** It goes on so far past the middle of each window; and its corbels are about so far from each other. */
const PAST = metres(0.6);
const CORBEL = { apart: metres(1.2), high: metres(0.24), half: metres(0.08), share: 0.7 } as const;
/** Kept clear of banners and string courses: so far over it, and under it. */
const CLEAR = { over: 1.3, under: 0.35 } as const;

export interface LedgeEnd { readonly room: string; readonly cell: string; readonly side: number; /** The middle of its side. */ readonly at: Point }
export interface CastleLedge {
  readonly passage: string;
  readonly floor: number;
  /** Its top, which is the foot of both its windows. */
  readonly foot: number;
  readonly ends: readonly [LedgeEnd, LedgeEnd];
  /** The level way out of its wall, of length 1. */
  readonly out: Point;
}

/** The ledges that the castle's own ways go by, but for those that something is in the way of. `isFree` says whether a wall can have a window. */
export function chooseLedges(storeys: Storeys, sill: number, climbTo: ClimbWindow | undefined, isFree: (room: Room, cell: string, side: number) => boolean): CastleLedge[] {
  const { plan } = storeys;
  const taken = new Set((plan.critical?.ways ?? []).flatMap((way) => (way.given ? way.stretches ?? [] : [])).map(({ passage }) => passage));
  return (plan.passages ?? []).flatMap((passage): CastleLedge[] => {
    if (!taken.has(passage.id) || !passage.id.startsWith('ledge ')) return [];
    const ends = [passage.from, passage.to].map(({ room, floor, cell }, i): (LedgeEnd & { out: Point }) | undefined => {
      const [x, y] = passage.line[i ? passage.line.length - 1 : 0];
      const { sides } = storeys.cells.get(cell)!;
      const side = sides.map(({ from, to }, k) => ({ k, at: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2] as Point })).sort((a, b) => distance(a.at, [x, y]) - distance(b.at, [x, y]))[0];
      const own = storeys.at(floor, cell);
      if (!isRoom(own) || !isFree(own, cell, side.k)) return undefined;
      const inwards = leftOf(direction(sides[side.k].from, sides[side.k].to));
      return { room, cell, side: side.k, at: side.at, out: [-inwards[0], -inwards[1]] };
    });
    const [one, other] = ends;
    if (!one || !other) return [];
    const { floor } = passage.from;
    const foot = (floor - 1) * FLOOR + sill;
    if (climbTo && isAcross(climbTo, wallAt({ foot, ends: [one, other], out: one.out }))) return [];
    return [{ passage: passage.id, floor, foot, ends: [one, other], out: one.out }];
  });
}

/** Whether a ledge's wall is part of the one that is climbed. */
function isAcross({ wall }: ClimbWindow, { from, to, low, high }: OnWall): boolean {
  if (high <= wall.low || low >= wall.high) return false;
  const along = direction(wall.from, wall.to);
  const spots = [from, to].map(([x, y]) => [(x - wall.from[0]) * along[0] + (y - wall.from[1]) * along[1], (y - wall.from[1]) * along[0] - (x - wall.from[0]) * along[1]]);
  return spots.every(([, off]) => Math.abs(off) < LEDGE.deep * 2) && Math.min(spots[0][0], spots[1][0]) < distance(wall.from, wall.to) && Math.max(spots[0][0], spots[1][0]) > 0;
}

/** The wall along it, which nothing hangs on: seen from the open, which is on its left. */
export function wallAt({ foot, ends: [{ at: one }, { at: other }], out }: Pick<CastleLedge, 'foot' | 'ends' | 'out'>): OnWall {
  const along = direction(one, other);
  const [a, b] = [[one[0] - along[0] * PAST, one[1] - along[1] * PAST], [other[0] + along[0] * PAST, other[1] + along[1] * PAST]] as const;
  const left = leftOf(along);
  const [from, to] = left[0] * out[0] + left[1] * out[1] > 0 ? [a, b] : [b, a];
  return { from: [...from], to: [...to], low: foot - CLEAR.under, high: foot + CLEAR.over };
}

/** Its stone: a course with a corbel under it here and there. */
export function carveLedge(maker: MeshMaker, { foot, ends: [{ at: one }, { at: other }], out }: CastleLedge): void {
  const along = direction(one, other);
  const long = distance(one, other);
  const at = (u: number, v: number, z: number): Place => [one[0] + along[0] * u + out[0] * v, one[1] + along[1] * u + out[1] * v, z];
  // Seen from outside, `along` goes to the right or to the left: the corners go round the other way for the second.
  const isMirrored = along[0] * out[1] - along[1] * out[0] < 0;
  const face = (corners: Place[]) => maker.face('Carved stone', isMirrored ? corners.reverse() : corners);
  const block = ([u0, u1]: readonly [number, number], reach: number, [z0, z1]: readonly [number, number]) => {
    const [v0, v1] = [HALF_WALL - 0.01, HALF_WALL + reach];
    face([at(u0, v0, z1), at(u1, v0, z1), at(u1, v1, z1), at(u0, v1, z1)]);
    face([at(u0, v1, z0), at(u1, v1, z0), at(u1, v0, z0), at(u0, v0, z0)]);
    face([at(u1, v1, z0), at(u0, v1, z0), at(u0, v1, z1), at(u1, v1, z1)]);
    face([at(u1, v0, z0), at(u1, v1, z0), at(u1, v1, z1), at(u1, v0, z1)]);
    face([at(u0, v1, z0), at(u0, v0, z0), at(u0, v0, z1), at(u0, v1, z1)]);
  };
  block([-PAST, long + PAST], LEDGE.deep, [foot - LEDGE.thick, foot]);
  const count = Math.max(1, Math.round(long / CORBEL.apart));
  for (let k = 0; k <= count; k++) block([(long * k) / count - CORBEL.half, (long * k) / count + CORBEL.half], LEDGE.deep * CORBEL.share, [foot - LEDGE.thick - CORBEL.high, foot - LEDGE.thick]);
}

/** Whether something that goes from one place in plan to another, between two heights, would stand on a ledge or before it. */
export const isBeforeLedge = (ledge: CastleLedge, from: Point, to: Point, low: number, high: number): boolean => {
  // The climbed wall has its inside on its left.
  const { from: a, to: b, ...own } = wallAt(ledge);
  return isBeforeClimb({ wall: { from: b, to: a, ...own } }, from, to, low, high);
};
