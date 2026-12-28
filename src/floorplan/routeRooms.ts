// Rooms in sequence: stretches of the corridors become rooms that the routes walk through, with the free cells beside
// them (docs/FLOORPLAN.md, "Rooms in sequence").
import type { RoomSizes } from '../recipe/recipe';
import type { Rng } from '../rng';
import type { Building } from './building';
import type { RoomKind } from './floorPlan';

/** A room of so few cells would be a closet: 4 to 23 m². */
export const CLOSET = 2;

/** How many cells such a room would have, just after a stair and just before a destination room, give or take. */
const SIZES: Record<Exclude<RoomSizes, 'usual'>, readonly [number, number]> = { large: [4, 8], grand: [5, 12] };
/** It has at least so many cells, and so many that were not corridor. */
const FEWEST = { cells: 4, new: 2 };
/** The longest stretch of corridor that one room takes, and the most cells of each way that a junction's room does. Grand rooms take as much of a stretch as they can, so that a way goes through few of them. */
const LONGEST = { large: 4, grand: 8 } as const;
const ARM = 1;
/** How often a cell or two of corridor is left between two rooms, where there could be another: never between grand ones. */
const REST = { large: 0.2, grand: 0 } as const;
/** So far from any stair a room is as large as one can be, if there is no destination room to grow towards. */
const FAR = 6;

/** What a route arrives in, and goes on to. */
const ENDS: ReadonlySet<RoomKind> = new Set(['destinationRoom', 'topRoom']);
const STARTS: ReadonlySet<RoomKind> = new Set(['gateHall', 'stairTower', 'straightStair', 'stairwell']);

export interface RouteRooms {
  building: Building;
  floor: number;
  sizes: Exclude<RoomSizes, 'usual'>;
  /** Whether the building holds only one half of a mirrored castle. */
  isHalf: boolean;
  /** Whether a cell is built and still has no room. */
  isFree(cell: number): boolean;
  /** Whether a cell of a corridor may become part of a room. */
  isOurs(cell: number): boolean;
}

/**
 * Makes rooms of some of a floor's corridors, and says which rooms are new: those, and what is left of the corridors.
 *
 * Every room takes cells of one route or one link only, with one junction at most, and opens no new way between two. So
 * the routes stay as many and as separate as they were.
 */
export function layRouteRooms({ building, floor, sizes, isHalf, isFree, isOurs }: RouteRooms, rng: Rng): number[] {
  const { lattice, rooms } = building;
  const owners = building.owner[floor];
  /** A junction in the middle of a bridge is corridor by name, with nothing built under it. */
  const isHeld = (cell: number) => floor === 1 || building.isBuilt(floor - 1, cell);
  // Nothing on a block on arches, which is to carry its rooms, nor on a stairwell's landing.
  const kept = new Set([...building.arches.flatMap(({ cells }) => cells), ...building.towers.flatMap(({ cells }) => cells), ...building.stairwells.flatMap(({ cells }) => cells)]);

  const ways = new Map<number, number[]>();
  for (const { floor: on, one, other } of building.openings) {
    if (on !== floor) continue;
    for (const [from, to] of [[one, other], [other, one]]) ways.set(from, [...(ways.get(from) ?? []), to]);
  }
  const isOpen = (one: number, other: number) => ways.get(one)?.includes(other) ?? false;
  /** The corridors' cells that can still be made rooms. */
  const left = new Set<number>();
  const corridors = rooms.flatMap(({ kind, floor: on, cells }, index) => (kind === 'corridor' && on === floor && cells.length > 0 ? [index] : []));
  for (const index of corridors) for (const cell of rooms[index].cells) if (isOurs(cell) && isHeld(cell) && !kept.has(cell) && building.curtain[cell] === 0 && ways.has(cell)) left.add(cell);
  const nextTo = (cell: number) => ways.get(cell)!.filter((n) => left.has(n));

  const fromStart = distancesFrom(STARTS);
  const fromEnd = distancesFrom(ENDS);
  /** How far each cell is by the corridors from rooms of these kinds. */
  function distancesFrom(kinds: ReadonlySet<RoomKind>): Map<number, number> {
    const far = new Map<number, number>();
    for (const cell of left) if (ways.get(cell)!.some((n) => owners[n] >= 0 && kinds.has(rooms[owners[n]].kind))) far.set(cell, 1);
    for (const cell of far.keys()) for (const n of nextTo(cell)) if (!far.has(n)) far.set(n, far.get(cell)! + 1);
    return far;
  }
  /** How many cells a room here would have: few after a stair, and more the nearer to a destination room. */
  function wantedAt(part: readonly number[]): number {
    const [least, most] = SIZES[sizes];
    const start = Math.min(...part.map((cell) => fromStart.get(cell) ?? FAR));
    const end = Math.min(...part.map((cell) => fromEnd.get(cell) ?? Infinity));
    const share = end === Infinity ? Math.min(1, (start - 1) / FAR) : start / (start + end);
    return Math.round(least + (most - least) * share + (rng() - 0.5) * 2);
  }

  const placeAt = (cell: number) => rooms[owners[cell]].place;
  const made: number[] = [];

  const isOnLine = (cell: number) => isHalf && lattice.b(cell) === 0;

  /** Some cells of a room with free cells round them, up to as many as are wanted. */
  function grown(part: readonly number[], wanted: number): number[] {
    const still = building.keptBy(part)!;
    // In a half castle, what stands on the mirror line is one with its image.
    const mayCross = part.some(isOnLine);
    const own = new Set(part);
    const group = [...part];
    const beside = new Map<number, number>();
    const look = (cell: number) => {
      for (const n of lattice.neighbours[cell]) {
        if (n >= 0 && !own.has(n) && !kept.has(n) && building.curtain[n] === 0 && isFree(n) && (mayCross || !isOnLine(n))) beside.set(n, 0.5 * rng());
      }
    };
    part.forEach(look);
    while (group.length < wanted && beside.size > 0) {
      // What touches the room most, for a compact one, and whatever of its images goes with it.
      let [best, most] = [-1, -1];
      for (const [cell, chance] of beside) {
        const touch = chance + lattice.neighbours[cell].reduce((sum, n) => sum + (own.has(n) ? 1 : 0), 0);
        if (touch > most) [best, most] = [cell, touch];
      }
      beside.delete(best);
      const more = [...new Set(still.map((motion) => building.image(motion, best)))];
      if (building.motionCount > 1 && building.keptBy([...group, ...more])?.length !== still.length) continue;
      for (const cell of more) {
        own.add(cell);
        group.push(cell);
        beside.delete(cell);
      }
      more.forEach(look);
    }
    return group;
  }

  /** Makes a room of a stretch of corridor and the free cells round it, if there are enough. */
  function make(part: readonly number[]): boolean {
    // On the mirror line only if all of it is.
    if (building.keptBy(part) === null || (part.some(isOnLine) && !part.every(isOnLine))) return false;
    const group = grown(part, Math.max(FEWEST.cells, part.length + FEWEST.new, wantedAt(part)));
    if (group.length < FEWEST.cells || group.length < part.length + FEWEST.new) return false;
    made.push(...building.partRoom(floor, group, 'chamber', isOpen));
    for (const cell of building.withImages(part)) left.delete(cell);
    return true;
  }

  const shuffled = (cells: Iterable<number>) => [...cells].map((cell) => [rng(), cell]).sort((x, y) => x[0] - y[0]).map(([, cell]) => cell);

  // A destination room as small as a closet has first choice of what is beside it.
  rooms.slice().forEach(({ kind, floor: on, floorsHigh, cells }, index) => {
    if (kind !== 'destinationRoom' || on !== floor || floorsHigh > 1 || cells.length === 0 || cells.length > CLOSET) return;
    if (rooms[index].cells.length === 0 || cells.some((cell) => kept.has(cell) || !isOurs(cell))) return;
    const group = grown(cells, FEWEST.cells);
    if (group.length > cells.length) made.push(...building.partRoom(floor, group, kind, isOpen));
  });

  // Then where ways meet, with a cell of each way.
  for (const cell of shuffled([...left].filter((one) => ways.get(one)!.length > 2))) {
    if (!left.has(cell)) continue;
    const part = [cell];
    for (const n of nextTo(cell)) if (part.length <= ARM * 2 && placeAt(n) === null && !part.includes(n)) part.push(n);
    if (!make(part)) make([cell]);
  }
  // Then along what is left between those, a room after another.
  const isEnd = (cell: number) => nextTo(cell).length < 2;
  const walked = new Set<number>();
  for (const start of shuffled([...left].filter(isEnd))) {
    if (!left.has(start) || walked.has(start)) continue;
    const line = [start];
    walked.add(start);
    for (const here of line) {
      const next = nextTo(here).find((n) => !walked.has(n));
      if (next !== undefined) {
        walked.add(next);
        line.push(next);
      }
    }
    for (let at = 0; at < line.length;) {
      if (rng() < REST[sizes]) {
        at++;
        continue;
      }
      let part = line.slice(at, at + (sizes === 'grand' ? LONGEST.grand : 2 + Math.floor(rng() * (LONGEST.large - 1))));
      const own = part.findIndex((cell, i) => !left.has(cell) || (i > 0 && !ways.get(part[i - 1])!.includes(cell)));
      if (own >= 0) part = part.slice(0, own);
      // One place at most.
      const second = part.map((cell, i) => ({ cell, i })).filter(({ cell }) => placeAt(cell) !== null)[1];
      if (second) part = part.slice(0, second.i);
      at += part.length > 0 && make(part) ? part.length : 1;
    }
  }

  // What is left of a corridor is one for each stretch of it.
  for (const index of corridors) {
    const { cells } = rooms[index];
    if (cells.length === 0) continue;
    const seen = new Set<number>();
    const stretches = cells.flatMap((first) => {
      if (seen.has(first)) return [];
      seen.add(first);
      const stretch = [first];
      for (const cell of stretch) {
        for (const n of ways.get(cell) ?? []) {
          if (owners[n] !== index || seen.has(n)) continue;
          seen.add(n);
          stretch.push(n);
        }
      }
      return [stretch];
    });
    for (const stretch of stretches.slice(1)) if (owners[stretch[0]] === index) made.push(...building.partRoom(floor, stretch, 'corridor', isOpen));
  }
  return made;
}

/** The same on every floor, for a castle whose wings are to differ: its routes stay symmetric, and so do their rooms. */
export function layRoomsOnRoutes(building: Building, sizes: RouteRooms['sizes'], rng: Rng): void {
  for (let floor = 1; floor <= building.mainFloors; floor++) {
    layRouteRooms({ building, floor, sizes, isHalf: false, isFree: (cell) => building.isFree(floor, cell) && building.isRoomy(floor, cell), isOurs: () => true }, rng);
  }
}
