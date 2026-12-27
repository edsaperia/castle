// The candlelit halls: a hall or two of a castle with candles on stands about its floor, besides the lamps it has. Bat puts
// them out in one swoop (`src/minigames/swoop/`), and anyone may walk among them. In a castle built round a heist they are
// halls that Bat comes to. They are placed once the room is furnished, clear of its things, its doors and the ways through.
import type { Point } from '../grid/grid';
import type { FloorPlan, Room } from '../floorplan/floorPlan';
import { walksOf } from './askedRooms';
import { away, strip, type Footprint } from './footprint';
import type { Furnishing } from './furnish';
import { CANDELABRUM_RADIUS, MOST_LAMPS_OUTSIDE, standing, type Lamp } from './lamps';
import { FLOOR, HALF_WALL } from './measures';
import type { Storeys } from './storeys';

export const CANDLELIT = {
  /** So many halls of a castle, and what each has: lamps and stands together, and no fewer stands than so many. */
  halls: 2, together: MOST_LAMPS_OUTSIDE, fewest: 3,
  /** A hall has so many cells at least. */
  cells: 5,
  /** From one light to the next, from a wall, from what stands there, and from the line one walks. */
  apart: 1, fromWalls: 0.45, fromThings: 0.22, fromWays: 0.4,
} as const;

/** Rooms that are to be what they are. */
const NOT_THESE = /dungeon|kitchen|chapel|cellar|crypt|bell tower|stable|store room|cloister|wall-walk/;
const HALLS: ReadonlySet<Room['kind']> = new Set(['destinationRoom', 'greatHall', 'chamber']);

/** The rooms that Bat comes to or goes through, those he comes to first; or in a castle with no heist, any. */
function bats(plan: FloorPlan): readonly string[] {
  const { critical } = plan;
  if (!critical) return plan.rooms.filter(({ kind }) => kind !== 'chamber').map(({ id }) => id);
  const his = critical.stops.filter(({ asked }) => asked.who === 'bat' && !asked.wayIn);
  const ids = new Set(his.map(({ asked }) => asked.id));
  return [...new Set([...his.flatMap((stop) => (stop.given ? [stop.room] : [])), ...critical.ways.flatMap((way) => (way.given && ids.has(way.asked.to) ? way.rooms : []))])];
}

export interface CandlelitOptions {
  storeys: Storeys;
  chance(name: string): number;
  lamps: readonly Lamp[];
  /** All that stands in the rooms by now. */
  pieces: readonly Furnishing[];
  leavesIn(room: string): readonly Footprint[];
  /** Rooms where a fire burns, which no wing puts out, or that belong to something else. */
  apart: ReadonlySet<string>;
}

export function layCandlelit({ storeys, chance, lamps, pieces, leavesIn, apart }: CandlelitOptions): Lamp[] {
  const { plan } = storeys;
  const rooms = new Map(plan.rooms.map((room) => [room.id, room]));
  const walks = walksOf(plan);
  const stands: Lamp[] = [];
  let halls = 0;
  for (const id of bats(plan)) {
    const room = rooms.get(id);
    if (halls >= CANDLELIT.halls) break;
    if (!room || room.openToSky || room.cells.length < CANDLELIT.cells || !HALLS.has(room.kind) || NOT_THESE.test(room.purpose ?? '') || apart.has(id)) continue;
    const own = lamps.filter((one) => one.room === id);
    if (own.some(({ kind }) => kind === 'Fireplace')) continue;
    const placed = standsIn(room, own);
    if (placed.length < CANDLELIT.fewest) continue;
    stands.push(...placed);
    halls++;
  }
  return stands;

  function standsIn(room: Room, own: readonly Lamp[]): Lamp[] {
    const cells = storeys.levelCells(room).map((id) => storeys.cells.get(id)!);
    const inside = new Set(cells.map(({ id }) => id));
    const isPlain = (cell: (typeof cells)[number], i: number) => { const stand = storeys.standing(room.floor, cell.id, cell.sides[i]); return stand.kind === 'wall' && !stand.opening; };
    const middle = ({ from, to }: { from: Point; to: Point }): Point => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    const walls = cells.flatMap((cell) => cell.sides.filter((_, i) => isPlain(cell, i)).map(({ from, to }) => strip(from, to, HALF_WALL)));
    // From each doorway to the middle of its cell, and along every way that is walked for certain.
    const ways = [
      ...cells.flatMap((cell) => cell.sides.filter((side, i) => !isPlain(cell, i) && !inside.has(side.beyond ?? '')).map((side) => strip(cell.centre, middle(side), 0))),
      ...walks.flatMap((walk) => walk.slice(1).flatMap((spot, i) => (spot.floor === room.floor && walk[i].floor === room.floor && inside.has(spot.cell) && inside.has(walk[i].cell) ? [strip(storeys.cells.get(walk[i].cell)!.centre, storeys.cells.get(spot.cell)!.centre, 0)] : []))),
    ];
    const things = [...leavesIn(room.id), ...pieces.filter((piece) => piece.room === room.id && piece.block).flatMap(({ at: [x, y], facing, block }): Footprint[] => {
      const { width, from, to, aside = 0 } = block!;
      const [out, along]: [Point, Point] = [[Math.cos(facing), Math.sin(facing)], [-Math.sin(facing), Math.cos(facing)]];
      const far = (from + to) / 2;
      return [{ at: [x + out[0] * far + along[0] * aside, y + out[1] * far + along[1] * aside], run: along, long: width / 2, wide: Math.abs(to - from) / 2 }];
    })];
    const spots = cells.flatMap(({ id, centre: [x, y], sides }) => sides.flatMap(({ from }, i) => [0.45, 0.65, 0.85, 1].map((k) => ({
      at: [x + (from[0] - x) * k, y + (from[1] - y) * k] as Point, by: chance(`candle stand ${room.id} ${id} ${i} ${k}`),
    })))).filter(({ at }) => walls.every((wall) => away(wall, at) > CANDLELIT.fromWalls) && ways.every((way) => away(way, at) > CANDLELIT.fromWays) && things.every((one) => away(one, at) > CANDLELIT.fromThings + CANDELABRUM_RADIUS));
    const lit: Point[] = own.map(({ light: [x, y] }) => [x, y]);
    const chosen: Lamp[] = [];
    // The next is the furthest from all that burn already, so that they stand about the whole of the floor.
    while (own.length + chosen.length < CANDLELIT.together) {
      const [best] = spots.map(({ at, by }) => ({ at, by, far: Math.min(...lit.map((one) => Math.hypot(one[0] - at[0], one[1] - at[1])), 3) })).filter(({ far }) => far >= CANDLELIT.apart).sort((a, b) => b.far - a.far || a.by - b.by);
      if (!best) break;
      lit.push(best.at);
      chosen.push(standing(room.id, [...best.at, (room.floor - 1) * FLOOR - storeys.dropOf(room)], best.by * Math.PI * 2));
    }
    return chosen;
  }
}
