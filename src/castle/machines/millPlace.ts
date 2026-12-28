// Where a castle across a river has its mill (docs/MACHINES.md): a room on the bank with a wall on the water and open sky over
// the river before it. It is known from the plan alone, before the room is furnished, so that nothing stands where its works are.
import { direction, leftOf } from '../../architecture/plan';
import type { FloorPlan, Route } from '../../floorplan/floorPlan';
import type { Point } from '../../grid/grid';
import { walksOf } from '../askedRooms';
import { FRAME, MILL } from '../../props/millWorks';
import { HALF_WALL } from '../measures';
import { spansOver } from '../overChannel';
import type { Place } from '../meshData';
import { isRoom, type Storeys } from '../storeys';
import { before, type PlainWall } from './walls';

/** How far out from the wall the wheel's middle is, over the river. */
export const WHEEL_OUT = 1.2 + 2 * HALF_WALL;
/** A sluice's width, how far upstream of the wheel's middle it is, and how far before the wall. */
export const SLUICE = { wide: 0.95, along: 2.35, out: -WHEEL_OUT } as const;

/** The stones need so much floor straight in from the wall, and to each side; and the hoist before them so much. */
const WORKS = { deep: 1.3, hoist: 2, aside: 0.62 } as const;
/** Beside the stones, for the hand wheel and whoever hauls on its chain: floor so far along the wall, and so deep. */
const HAND = { from: 0.7, to: 2.2, deep: 0.75 } as const;
/** Walls whose middle is so near the stones. */
const BY_STONES = { deep: MILL.stones.deep, near: 1.2 } as const;
/** The wall that the wheel is on, and whether there is floor for the hoist. */
export interface MillWall extends PlainWall { readonly hasHoist: boolean; /** On which side of the stones there is floor for the hand wheel and for whoever hauls on it: 1 or -1, along the wall as `before` has it, or both, or neither. */ readonly handSides: readonly (1 | -1)[] }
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
  const hasHandFloor = (wall: PlainWall, side: number) => [0.12, 0.4, HAND.deep].every((deep) => Array.from({ length: 7 }, (_, i) => HAND.from + (i / 6) * (HAND.to - HAND.from)).every((along) => {
    const there = storeys.at(1, place(wall, side * along, deep));
    return isRoom(there) && there.id === wall.room.id;
  }));
  const [p, q] = plan.gate.edge;
  const gate: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const far = ({ middle }: PlainWall) => Math.hypot(middle[0] - gate[0], middle[1] - gate[1]);
  return plan.rooms.filter((room) => room.floor === 1 && (room.purpose === 'mill' || room.kind === 'chamber' && !room.openToSky && !room.purpose && !room.cells.some((cell) => walked.has(`1 ${cell}`))))
    .flatMap((room) => room.cells.flatMap((cell) => storeys.cells.get(cell)!.sides.flatMap((side): PlainWall[] => {
      const stand = storeys.standing(1, cell, side);
      if (stand.kind !== 'wall' || stand.opening || side.length < 1.5 || !storeys.isOverChannel(side.beyond)) return [];
      const inwards = leftOf(direction(side.from, side.to));
      return [{ room, cell, beyond: side.beyond, inwards, length: side.length, middle: [(side.from[0] + side.to[0]) / 2 + inwards[0] * HALF_WALL, (side.from[1] + side.to[1]) / 2 + inwards[1] * HALF_WALL] }];
    })))
    .filter((wall) => isOpen(wall, 1, 2.4) && isOpen(wall, 2, 1.5) && hasFloor(wall, WORKS.aside, 0.3, 1, WORKS.deep))
    .map((wall): MillWall => ({ ...wall, hasHoist: hasFloor(wall, 0.3, WORKS.hoist), handSides: ([1, -1] as const).filter((side) => hasHandFloor(wall, side)) })).sort((a, b) => Number(b.room.purpose === 'mill') - Number(a.room.purpose === 'mill') || Number(b.hasHoist) - Number(a.hasHoist) || far(a) - far(b))[0];
}

/** Which side of the wheel's middle the sluice is on, upstream or down, whichever has no pier in it: 1 or -1 along the wall. */
export function sluiceSide(storeys: Storeys, wall: PlainWall): 1 | -1 | undefined {
  const { channel } = storeys.plan;
  const piers = [...spansOver(storeys).flatMap((span) => span.piers), ...(channel?.bridges ?? []).flatMap((bridge) => bridge.piers)];
  return ([1, -1] as const).find((way) => { const { x, z } = before(wall, way * SLUICE.along, SLUICE.out, 0); return piers.every(([a, b]) => Math.hypot(a - x, b + z) > 1); });
}
/** On which side of the stones the hand wheel is: the sluice's own if there is floor there. None without a sluice to work. */
export function handSide(storeys: Storeys, wall: MillWall): 1 | -1 | undefined {
  const sluice = sluiceSide(storeys, wall);
  return sluice && (wall.handSides.includes(sluice) ? sluice : wall.handSides[0]);
}

export const isMillRoom = (storeys: Storeys, room: string): boolean => hasMill(storeys) && millWallOf(storeys)?.room.id === room;

/** The cells that the works stand on, for nothing else to. */
export function millStandsOn(storeys: Storeys): readonly Route[] {
  const wall = hasMill(storeys) ? millWallOf(storeys) : undefined;
  if (!wall) return [];
  const { middle: [x, y], inwards: [ix, iy] } = wall;
  const side = handSide(storeys, wall) ?? 0;
  const beside = side ? [HAND.from, (HAND.from + HAND.to) / 2, HAND.to].map((along) => [0.45, along * side] as const) : [];
  return [[...new Set([[0.5, 0], [WORKS.deep, 0], ...(wall.hasHoist ? [[WORKS.hoist, 0]] : []), ...beside].map(([deep, along]) => storeys.cellAt(x + ix * deep + iy * along, y + iy * deep - ix * along)!))].map((cell) => ({ floor: 1, cell }))];
}

/** The middle of the works on the floor, and how far they go to each side of the line in from the wall and along it. */
export function millWorksIn(storeys: Storeys, room: string): { at: Point; inwards: Point; aside: number; along: number } | undefined {
  const wall = hasMill(storeys) ? millWallOf(storeys) : undefined;
  if (wall?.room.id !== room) return undefined;
  const { middle: [x, y], inwards, hasHoist } = wall;
  const deep = hasHoist ? WORKS.hoist : WORKS.deep;
  return { at: [x + (inwards[0] * deep) / 2, y + (inwards[1] * deep) / 2], inwards, aside: WORKS.aside, along: deep / 2 };
}

/** The floor beside the stones that the hand wheel stands on, and whoever hauls on it, if it has one: as `millWorksIn` has the works. */
export function handWorksIn(storeys: Storeys, room: string): ReturnType<typeof millWorksIn> {
  const wall = hasMill(storeys) ? millWallOf(storeys) : undefined;
  const side = wall?.room.id === room ? handSide(storeys, wall) : undefined;
  if (!wall || !side) return undefined;
  const { middle: [x, y], inwards: [ix, iy] } = wall;
  const [deep, along] = [HAND.deep / 2, (side * (HAND.from + HAND.to)) / 2];
  return { at: [x + ix * deep + iy * along, y + iy * deep - ix * along], inwards: wall.inwards, aside: (HAND.to - HAND.from) / 2, along: deep };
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
