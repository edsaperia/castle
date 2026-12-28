// Which rooms the castle's work is done in: its kitchen, its stable, and the store rooms near the kitchen, as plain data
// (docs/FURNITURE.md). They are chosen once the walls and windows are, before the floors, lamps, doors and furniture, which are each something else in them.
import { walksOf } from './askedRooms';
import { distance } from '../architecture/plan';
import { isWayThrough, type Room } from '../floorplan/floorPlan';
import { sizesOf, type FurnitureKind } from '../furnitureFitting';
import type { Point } from '../grid/grid';
import { RoomFloor, type OpenWall } from './chambers';
import { isIndoors, isRoom, type Storeys } from './storeys';

export type WorkUse = 'kitchen' | 'stable' | 'store room';
export interface WorkRoom { use: WorkUse; /** Whether a court is on the other side of one of its walls. */ isByCourt: boolean }
/** By the room's id. */
export type WorkRooms = ReadonlyMap<string, WorkRoom>;

export interface WorkRoomOptions { storeys: Storeys; hasWindow(floor: number, cell: string, side: number): boolean }

/** Of floor inside the middles of the walls, in square units (4 m²): enough for a hearth and a table, and for a row of stalls. */
const SMALLEST = { kitchen: 4.5, stable: 5.5 };
/** Larger than this and a kitchen is a hall. */
const LARGEST = 22;
/** A store room is no larger, and there are so many of them. */
const STORES = { largest: 13, most: 2, reach: 16 };
/** How much further off a room may be, to have a door to the hall, a way out to a court, or only a court beside it; and to be off every route. */
const WORTH = { hall: 4, way: 5, court: 4, quiet: 8 };
/** What a room is chosen for has to fit, before its doors and lamps are there. So many rooms are tried. */
const FIRST: Partial<Record<WorkUse, FurnitureKind>> = { kitchen: 'Kitchen hearth', stable: 'Stalls' };
const TRIED = 6;
/** A wall that a hearth or a pair of stalls can stand against. */
const LONG = 1.5;

export function chooseWorkRooms({ storeys, hasWindow }: WorkRoomOptions): WorkRooms {
  const { plan } = storeys;
  const chosen = new Map<string, WorkRoom>();
  const onRoute = new Set(walksOf(plan).flatMap((route) => route.map(({ floor, cell }) => `${floor} ${cell}`)));
  const middleOf = ({ cells }: Room): Point => {
    const all = cells.map((id) => storeys.cells.get(id)!.centre);
    return [0, 1].map((k) => all.reduce((sum, at) => sum + at[k], 0) / all.length) as [number, number];
  };
  const isCourt = (floor: number, cell: string | undefined) => {
    const there = storeys.at(floor, cell);
    return isRoom(there) && !isIndoors(there);
  };

  /** What tells whether a room suits. */
  const measured = plan.rooms.filter((room) => storeys.dropOf(room) === 0 || room.purpose !== undefined).filter(({ kind, openToSky, purpose }) => (kind === 'chamber' && !openToSky && purpose !== 'strongroom') || purpose === 'kitchen' || purpose === 'stables' || purpose === 'store room').map((room) => {
    let [area, isByCourt] = [0, false];
    const walls: OpenWall[] = [];
    for (const id of room.cells) {
      storeys.cells.get(id)!.sides.forEach((side, i) => {
        area += (side.from[0] * side.to[1] - side.to[0] * side.from[1]) / 2;
        const stand = storeys.standing(room.floor, id, side);
        if (stand.kind !== 'wall') return;
        isByCourt ||= isCourt(room.floor, side.beyond);
        if (!stand.opening && side.length > LONG && !hasWindow(room.floor, id, i)) walls.push({ name: `${id} ${i}`, side });
      });
    }
    const beyond = plan.openings.filter(({ floor, kind, between }) => floor === room.floor && kind !== 'open' && between.filter((cell) => room.cells.includes(cell)).length === 1)
      .map(({ between }) => between.find((cell) => !room.cells.includes(cell))!);
    return {
      room, area, walls, isByCourt, at: middleOf(room), hasWayOut: beyond.some((cell) => isCourt(room.floor, cell)),
      isByHall: beyond.some((cell) => { const there = storeys.at(room.floor, cell); return isRoom(there) && there.kind === 'greatHall'; }),
      isQuiet: !room.cells.some((cell) => onRoute.has(`${room.floor} ${cell}`)),
    };
  });
  type Measured = (typeof measured)[number];

  function fits({ room, walls }: Measured, kind: FurnitureKind): boolean {
    const floor = new RoomFloor({ storeys, room, hasWindow, lamps: [], leaves: [] });
    return sizesOf(kind, '').some((size) => walls.some((wall) => floor.against(wall, size, false)));
  }

  function choose(use: WorkUse, suits: (one: Measured) => boolean, by: (one: Measured) => number): Measured | undefined {
    // One that a heist's plan asked for comes before any that would suit.
    const asked = measured.find(({ room: { id, purpose } }) => purpose !== undefined && !chosen.has(id) && use !== 'store room' && purpose === (use === 'stable' ? 'stables' : use));
    if (asked) {
      chosen.set(asked.room.id, { use, isByCourt: asked.isByCourt });
      return asked;
    }
    const first = FIRST[use];
    const found = measured.filter((one) => !chosen.has(one.room.id) && !one.room.purpose && suits(one)).map((one) => ({ one, far: by(one) - (one.isQuiet ? WORTH.quiet : 0) }))
      .sort((a, b) => a.far - b.far || (a.one.room.id < b.one.room.id ? -1 : 1)).slice(0, TRIED).find(({ one }) => !first || fits(one, first));
    if (found) chosen.set(found.one.room.id, { use, isByCourt: found.one.isByCourt });
    return found?.one;
  }

  // The kitchen is as near a great hall as can be, on its floor: one of the castle's own, or where it has none, as a heist's
  // castle of grand rooms has not (#213), the hall that the heist asked for.
  const own = plan.rooms.filter(({ kind }) => kind === 'greatHall');
  const halls = (own.length ? own : plan.rooms.filter(({ purpose }) => purpose === 'great hall')).map((hall) => ({ floor: hall.floor, at: middleOf(hall) }));
  const toHall = ({ room, at }: Measured) => Math.min(Infinity, ...halls.filter(({ floor }) => floor === room.floor).map((hall) => distance(hall.at, at)));
  const kitchen = choose('kitchen', (one) => one.area > SMALLEST.kitchen && one.area < LARGEST && one.walls.length >= 2 && toHall(one) < Infinity,
    (one) => toHall(one) - (one.isByHall ? WORTH.hall : 0) - (one.hasWayOut ? WORTH.way : one.isByCourt ? WORTH.court : 0));

  // The stable is open to a court, by the front gate.
  const { edge: [p, q] } = plan.gate;
  const gate: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  choose('stable', ({ room, area, walls, hasWayOut }) => room.floor === 1 && hasWayOut && area > SMALLEST.stable && walls.length >= 2, ({ at }) => distance(at, gate));

  // Store rooms that a heist's plan asked for, which somebody comes into in a chest.
  for (const { room, isByCourt } of measured) if (room.purpose === 'store room') chosen.set(room.id, { use: 'store room', isByCourt });

  // The rest are small, and near the kitchen.
  for (let k = 0; kitchen && k < STORES.most; k++) {
    choose('store room', ({ room, area, at }) => !isWayThrough(room) && room.floor === kitchen.room.floor && area < STORES.largest && distance(at, kitchen.at) < STORES.reach,
      ({ area, at }) => distance(at, kitchen.at) + area);
  }
  return chosen;
}
