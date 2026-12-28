// Where a castle across a river has its mill (docs/MACHINES.md): a room on the bank with a wall on the water and open sky over
// the river before it. It is known from the plan alone, before the room is furnished, so that nothing stands where its works are.
import { direction, leftOf } from '../../architecture/plan';
import type { FloorPlan, Route } from '../../floorplan/floorPlan';
import type { Point } from '../../grid/grid';
import { walksOf } from '../askedRooms';
import { FRAME, MILL } from '../../props/millWorks';
import { HALF_WALL } from '../measures';
import type { Place } from '../meshData';
import { isRoom, type Storeys } from '../storeys';
import type { PlainWall } from './walls';

/** The stones need so much floor straight in from the wall, and to each side; and the hoist before them so much. */
const WORKS = { deep: 1.3, hoist: 2, aside: 0.62 } as const;
/** Walls whose middle is so near the stones. */
const BY_STONES = { deep: MILL.stones.deep, near: 1.2 } as const;
/** The wall that the wheel is on, and whether there is floor for the hoist. */
export interface MillWall extends PlainWall { readonly hasHoist: boolean }
const known = new WeakMap<FloorPlan, MillWall | undefined>();

export const hasMill = ({ plan: { recipe: { machine } } }: Pick<Storeys, 'plan'>): boolean => machine === 'mill' || machine === 'all';

/** One with a hoist if there is any, and as near the front gate as can be. */
export function millWallOf(storeys: Storeys): MillWall | undefined {
  const { plan } = storeys;
  if (!known.has(plan)) known.set(plan, find(storeys));
  return known.get(plan);
}

function find(storeys: Storeys): MillWall | undefined {
  const { plan } = storeys;
  if (plan.channel?.kind !== 'river') return undefined;
  const walked = new Set(walksOf(plan).flatMap((walk) => walk.map(({ floor, cell }) => `${floor} ${cell}`)));
  const place = ({ middle: [x, y], inwards: [ix, iy] }: PlainWall, along: number, inwards: number) => storeys.cellAt(x + iy * along + ix * inwards, y - ix * along + iy * inwards);
  /** Whether there is nothing but river before a wall, so far to each side of its middle, on a floor. */
  const isOpen = (wall: PlainWall, floor: number, reach: number) => {
    for (let along = -reach; along <= reach + 1e-9; along += 0.25) {
      for (const out of [0.3, 1, 1.6, 2]) {
        const cell = place(wall, along, -out - 2 * HALF_WALL);
        if (!storeys.isOverChannel(cell) || storeys.at(floor, cell) !== undefined) return false;
      }
    }
    return true;
  };
  const hasFloor = (wall: PlainWall, aside: number, ...far: number[]) => [-aside, 0, aside].every((along) => far.every((deep) => {
    const there = storeys.at(1, place(wall, along, deep));
    return isRoom(there) && there.id === wall.room.id;
  }));
  const [p, q] = plan.gate.edge;
  const gate: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const far = ({ middle }: PlainWall) => Math.hypot(middle[0] - gate[0], middle[1] - gate[1]);
  return plan.rooms.filter((room) => room.floor === 1 && room.kind === 'chamber' && !room.openToSky && !room.purpose && !room.cells.some((cell) => walked.has(`1 ${cell}`)))
    .flatMap((room) => room.cells.flatMap((cell) => storeys.cells.get(cell)!.sides.flatMap((side): PlainWall[] => {
      const stand = storeys.standing(1, cell, side);
      if (stand.kind !== 'wall' || stand.opening || side.length < 1.5 || !storeys.isOverChannel(side.beyond)) return [];
      const inwards = leftOf(direction(side.from, side.to));
      return [{ room, cell, beyond: side.beyond, inwards, length: side.length, middle: [(side.from[0] + side.to[0]) / 2 + inwards[0] * HALF_WALL, (side.from[1] + side.to[1]) / 2 + inwards[1] * HALF_WALL] }];
    })))
    .filter((wall) => isOpen(wall, 1, 2.4) && isOpen(wall, 2, 1.5) && hasFloor(wall, WORKS.aside, 0.3, 1, WORKS.deep))
    .map((wall) => ({ ...wall, hasHoist: hasFloor(wall, 0.3, WORKS.hoist) })).sort((a, b) => Number(b.hasHoist) - Number(a.hasHoist) || far(a) - far(b))[0];
}

/** The cells that the works stand on, for nothing else to. */
export function millStandsOn(storeys: Storeys): readonly Route[] {
  const wall = hasMill(storeys) ? millWallOf(storeys) : undefined;
  if (!wall) return [];
  const { middle: [x, y], inwards: [ix, iy] } = wall;
  return [[...new Set([0.5, WORKS.deep, ...(wall.hasHoist ? [WORKS.hoist] : [])].map((deep) => storeys.cellAt(x + ix * deep, y + iy * deep)!))].map((cell) => ({ floor: 1, cell }))];
}

/** The middle of the works on the floor, and how far they go to each side of the line in from the wall and along it. */
export function millWorksIn(storeys: Storeys, room: string): { at: Point; inwards: Point; aside: number; along: number } | undefined {
  const wall = hasMill(storeys) ? millWallOf(storeys) : undefined;
  if (wall?.room.id !== room) return undefined;
  const { middle: [x, y], inwards, hasHoist } = wall;
  const deep = hasHoist ? WORKS.hoist : WORKS.deep;
  return { at: [x + (inwards[0] * deep) / 2, y + (inwards[1] * deep) / 2], inwards, aside: WORKS.aside, along: deep / 2 };
}

/** Whether a wall is behind or beside the stones: nothing hangs there, or stands against it. */
export function isByMill(storeys: Storeys, floor: number, cell: string, side: number): boolean {
  const wall = hasMill(storeys) && floor === 1 ? millWallOf(storeys) : undefined;
  if (!wall?.room.cells.includes(cell)) return false;
  const { from, to } = storeys.cells.get(cell)!.sides[side];
  const { middle: [x, y], inwards: [ix, iy] } = wall;
  return Math.hypot((from[0] + to[0]) / 2 - x - ix * BY_STONES.deep, (from[1] + to[1]) / 2 - y - iy * BY_STONES.deep) < BY_STONES.near;
}

/** Where a lantern hangs on a post of the stones' frame, over its bracket's foot, and the way it faces: into the room. */
export function millLantern(storeys: Storeys, room: string): { at: Place; facing: number } | undefined {
  const wall = hasMill(storeys) ? millWallOf(storeys) : undefined;
  if (wall?.room.id !== room) return undefined;
  const { middle: [x, y], inwards: [ix, iy] } = wall;
  const [deep, aside] = [MILL.stones.deep + FRAME.deep + 0.055, -FRAME.aside];
  return { at: [x + ix * deep + iy * aside, y + iy * deep - ix * aside, 0.62], facing: Math.atan2(iy, ix) };
}
