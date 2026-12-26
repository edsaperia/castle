import type { Rng } from '../rng';
import { FREE, SOLID, type Building } from './building';
import type { RoomKind } from './floorPlan';
import { DeadEnd } from './layOut';

/** Rooms of the castle's own hang from these, best first. Never from the top room, whose ways in are counted. */
const HANGS_FROM: Partial<Record<RoomKind, number>> = {
  courtyard: 0, corridor: 0, gateHall: 1, greatHall: 1, wallWalk: 1.5, destinationRoom: 2, chamber: 2.5, towerRoom: 3,
};

/** The sizes of chambers to try, as [along a, along b]. */
const CHAMBERS = [[2, 2], [2, 2], [2, 3], [3, 2], [3, 3], [1, 2], [2, 1], [2, 4], [4, 2]] as const;
const GREAT_HALLS = [[3, 5], [5, 3], [3, 4], [4, 3], [2, 4], [4, 2]] as const;
const SMALLEST_COURT = 3;

export interface Filling {
  /** The cells the top room stands on. */
  topRoom: readonly number[];
  /** Whether the building holds only one half of a mirrored castle. */
  isHalf?: boolean;
  /** Fills only these cells, and leaves the rest, and whatever can't be reached yet, for another time. */
  within?: ReadonlySet<number>;
}

/**
 * Fills everything that is built but not yet used with rooms, and gives each one way in, so that every room can be
 * reached and no new way round is made. Ground that is not built on becomes courtyards. In a building with a symmetry
 * each is done together with its images.
 */
export function fillIn(building: Building, { topRoom, isHalf = false, within }: Filling, rng: Rng): void {
  const { lattice, floors } = building;
  const cells = Array.from({ length: lattice.count }, (_, cell) => cell).filter((cell) => building.inside[cell] && (!within || within.has(cell)));
  const isOurs = new Uint8Array(lattice.count);
  for (const cell of cells) isOurs[cell] = 1;
  /** Rooms from here on are the castle's own. */
  const first = building.rooms.length;

  /** Whether a cell on a floor still waits for a room: built, or a place on the wall-walk. */
  const waits = (floor: number, cell: number) => isOurs[cell] === 1 && building.isFree(floor, cell)
    && (building.curtain[cell] ? building.isWallWalk(floor, cell) : building.height[cell] >= floor);
  const canHang = (floor: number, cell: number) => {
    const owner = building.owner[floor][cell];
    return owner >= 0 && building.rooms[owner].floor === floor && HANGS_FROM[building.rooms[owner].kind] !== undefined;
  };

  /** Cells joined to each other, over those for which `belongs` holds. */
  function groups(belongs: (cell: number) => boolean): number[][] {
    const seen = new Set<number>();
    return cells.filter(belongs).flatMap((first) => {
      if (seen.has(first)) return [];
      seen.add(first);
      const group = [first];
      for (const cell of group) {
        for (const n of lattice.neighbours[cell]) {
          if (n >= 0 && isOurs[n] && building.inside[n] && !seen.has(n) && belongs(n)) {
            seen.add(n);
            group.push(n);
          }
        }
      }
      return [group];
    });
  }

  /** Whether a corridor or a room can be reached from a door without going through the stair behind it. */
  function leadsOut(floor: number, door: number, tower: number): boolean {
    const seen = new Set([tower, door]);
    const queue = [door];
    for (const cell of queue) {
      for (const n of lattice.neighbours[cell]) {
        if (n < 0 || seen.has(n)) continue;
        if (canHang(floor, n)) return true;
        seen.add(n);
        if (waits(floor, n)) queue.push(n);
      }
    }
    return false;
  }

  // Slivers of ground too small for a court are built on, unless they can be part of one that is there already.
  for (const court of groups((cell) => building.isFree(1, cell) && !waits(1, cell))) {
    if (!building.isFree(1, court[0])) continue;
    const beside = court.flatMap((cell) => lattice.neighbours[cell].map((n) => (n < 0 ? -1 : building.owner[1][n]))).find((index) => index >= 0 && building.rooms[index].kind === 'courtyard');
    if (beside !== undefined) extendCourt(beside, court);
    else if (court.length < SMALLEST_COURT && !within) building.buildUnder(court, 1);
    else building.addRoom('courtyard', 1, court);
  }

  /** Adds more ground to a court that has its way in. */
  function extendCourt(index: number, court: readonly number[]) {
    const room = building.rooms[index];
    const added = new Set(court);
    for (const cell of court) building.owner[1][cell] = index;
    room.cells = [...room.cells, ...court];
    for (const one of court) {
      for (const n of lattice.neighbours[one]) if (n >= 0 && building.owner[1][n] === index && (n > one || !added.has(n))) building.open(1, one, n);
    }
  }

  if (!within && !building.rooms.some(({ kind }) => kind === 'courtyard')) throw new DeadEnd('no ground is left for a courtyard');

  // Parts of a floor that no corridor reaches get a stair of their own from the floor below, or are not built.
  const arrivals = new Set<number>();
  for (let floor = 2; floor <= floors; floor++) {
    for (const part of groups((cell) => waits(floor, cell) || canHang(floor, cell))) {
      if (part.some((cell) => canHang(floor, cell))) continue;
      const choices = part.flatMap((tower) => lattice.neighbours[tower].flatMap((door) => {
        const usable = [tower, door].every((cell) => cell >= 0 && waits(floor, cell) && waits(floor - 1, cell) && !building.curtain[cell]);
        // A stair has one door, so one on the mirror line has it on the line too.
        const oneDoor = () => (!isHalf || lattice.b(tower) !== 0 || lattice.b(door) === 0) && keepsWith(tower, door);
        return usable && oneDoor() && building.canBeOctagon(tower) && leadsOut(floor - 1, door, tower) ? [{ tower, door, score: (building.octagons.has(tower) ? -1 : 0) + rng() }] : [];
      }));
      const best = choices.sort((x, y) => x.score - y.score)[0];
      if (best) {
        building.addOctagon(best.tower);
        const room = building.addRoom('stairTower', floor - 1, [best.tower], { floorsHigh: 2 });
        building.addStair({ kind: 'spiral', room, floor: floor - 1, cell: best.tower });
        building.addRoom('corridor', floor - 1, [best.door]);
        building.addRoom('corridor', floor, [best.door]);
        for (const cell of building.withImages([best.door])) arrivals.add(building.owner[floor][cell]);
        building.open(floor - 1, best.door, best.tower);
        building.open(floor, best.tower, best.door);
      } else if (!within) {
        for (const cell of part) {
          if (building.curtain[cell]) building.inside[cell] = 0;
          else if (building.owner.slice(floor + 1).some((above) => above[cell] >= 0)) building.owner[floor][cell] = SOLID;
          else building.height[cell] = Math.min(building.height[cell], floor - 1);
        }
      }
    }
  }

  /** Whether every motion that leaves a stair where it is leaves its door too. */
  function keepsWith(tower: number, door: number): boolean {
    return building.keptBy([tower])!.every((motion) => building.image(motion, door) === door);
  }

  const add = (kind: RoomKind, floor: number, group: number[], floorsHigh = 1) => {
    building.addRoom(kind, floor, group, { floorsHigh });
  };

  /** A rectangle of waiting cells with this corner, or null. */
  function rectangle(corner: number, deep: number, wide: number, onFloors: number[]): number[] | null {
    const group: number[] = [];
    for (let i = 0; i < deep; i++) {
      for (let j = 0; j < wide; j++) {
        const cell = lattice.at(lattice.a(corner) + i, lattice.b(corner) + j);
        if (cell < 0 || building.curtain[cell] || !onFloors.every((floor) => waits(floor, cell))) return null;
        group.push(cell);
      }
    }
    return building.keptBy(group) && group;
  }

  const pick = <T>(choices: readonly T[]): T => choices[Math.floor(rng() * choices.length)];

  // One great hall, two floors high, as low as it fits.
  for (const [deep, wide] of floors > 2 && !building.rooms.some(({ kind, cells: own }) => kind === 'greatHall' && own.length > 0) ? GREAT_HALLS : []) {
    const places = cells.map((corner) => rectangle(corner, deep, wide, [1, 2])).filter((group) => group !== null);
    if (places.length === 0) continue;
    add('greatHall', 1, pick(places), 2);
    break;
  }

  for (let floor = 1; floor <= floors; floor++) {
    // Under the top room its octagons go all the way down, and make a hall on each floor.
    if (topRoom.every((cell) => waits(floor, cell))) add('chamber', floor, topRoom.slice());
    for (const stretch of groups((cell) => building.isWallWalk(floor, cell) && waits(floor, cell) && !building.octagons.has(cell))) {
      if (waits(floor, stretch[0])) add('wallWalk', floor, stretch);
    }
    for (const cell of cells) if (building.octagons.has(cell) && waits(floor, cell)) add('towerRoom', floor, [cell]);
    const order = cells.map((cell) => [rng(), cell]).sort((x, y) => x[0] - y[0]).map(([, cell]) => cell);
    for (const corner of order) {
      if (!waits(floor, corner)) continue;
      const [deep, wide] = pick(CHAMBERS);
      add('chamber', floor, rectangle(corner, deep, wide, [floor]) ?? rectangle(corner, 1, 2, [floor]) ?? rectangle(corner, 2, 1, [floor]) ?? [corner]);
    }
    hangRooms(floor);
  }

  /** Gives each room of the castle's own on this floor one way in, working outwards from the rooms already reached. */
  function hangRooms(floor: number) {
    const here = building.rooms.flatMap((room, index) => (room.floor === floor ? [index] : []));
    const waiting = new Set(here.filter((index) => index >= first && !arrivals.has(index) && building.rooms[index].kind !== 'stairTower'));
    const ways: { score: number; from: number; to: number }[] = [];
    const lookFrom = (index: number) => {
      const rank = HANGS_FROM[building.rooms[index].kind];
      if (rank === undefined) return;
      for (const from of building.rooms[index].cells) {
        for (const to of lattice.neighbours[from]) {
          if (to >= 0 && waiting.has(building.owner[floor][to])) ways.push({ score: rank + rng(), from, to });
        }
      }
    };
    for (const index of here) if (!waiting.has(index)) lookFrom(index);
    while (ways.length > 0) {
      const best = ways.reduce((least, way, i) => (way.score < ways[least].score ? i : least), 0);
      const [{ from, to }] = ways.splice(best, 1);
      const index = building.owner[floor][to];
      if (!waiting.has(index)) continue;
      building.open(floor, from, to);
      building.openInside(building.rooms[index].cells, floor);
      for (const image of new Set(building.withImages([to]).map((cell) => building.owner[floor][cell]))) {
        waiting.delete(image);
        lookFrom(image);
      }
    }
    // A corner that touches only stairs or the top room stays masonry.
    for (const index of waiting) {
      const room = building.rooms[index];
      if (room.kind === 'corridor' || (room.kind === 'courtyard' && !within)) throw new DeadEnd(`a ${room.kind} cannot be reached`);
      for (let f = floor; f < floor + room.floorsHigh; f++) for (const cell of room.cells) building.owner[f][cell] = within ? FREE : SOLID;
      room.cells = [];
    }
  }
}
