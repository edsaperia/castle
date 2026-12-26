import type { RoomSizes } from '../recipe/recipe';
import type { Rng } from '../rng';
import { FREE, SOLID, type Building } from './building';
import type { RoomKind } from './floorPlan';
import { joined } from './channel';
import { DeadEnd } from './layOut';

/** Rooms of the castle's own hang from these, best first. Never from the top room, whose ways in are counted. */
const HANGS_FROM: Partial<Record<RoomKind, number>> = {
  courtyard: 0, corridor: 0, gateHall: 1, greatHall: 1, wallWalk: 1.5, destinationRoom: 2, chamber: 2.5, towerRoom: 3,
};

/** The sizes of chambers to try, as [along a, along b]. */
const CHAMBERS = [[2, 2], [2, 2], [2, 3], [3, 2], [3, 3], [1, 2], [2, 1], [2, 4], [4, 2]] as const;
const GREAT_HALLS = [[3, 5], [5, 3], [3, 4], [4, 3], [2, 4], [4, 2]] as const;
const SMALLEST_COURT = 3;
/** A room of so few cells would be a closet: 4 to 23 m². */
export const CLOSET = 2;
/** Rooms of this many cells are large enough, and take in a closet only if no other can. */
const ROOMY: Record<RoomSizes, number> = { usual: 0, large: 9, grand: 14 };
/** What a closet can be a bay of, if there is no room beside it that is still to get its way in. */
const BAYS_OF: ReadonlySet<RoomKind> = new Set(['corridor', 'destinationRoom', 'chamber']);

const rectangleOf = (deep: number, wide: number) => Array.from({ length: deep * wide }, (_, i) => [Math.floor(i / wide), i % wide] as const);
const CROSS = [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]] as const;
const RING = rectangleOf(3, 3).filter(([a, b]) => a !== 1 || b !== 1);
const L_SHAPE = rectangleOf(3, 3).filter(([a, b]) => a < 1 || b < 1);
const WIDE_L = rectangleOf(4, 4).filter(([a, b]) => a < 2 || b < 2);
const T_SHAPE = [...rectangleOf(1, 5), [1, 2], [2, 2]] as const;
/** Larger rooms, each drawn as often as it stands here. */
const LARGE_ROOMS: Record<RoomSizes, readonly (readonly (readonly [number, number])[])[]> = {
  usual: [],
  large: [rectangleOf(3, 3), rectangleOf(3, 4), rectangleOf(4, 3), rectangleOf(2, 4), rectangleOf(4, 2), rectangleOf(2, 5), rectangleOf(3, 3), CROSS, L_SHAPE, RING],
  grand: [rectangleOf(4, 4), rectangleOf(3, 5), rectangleOf(5, 3), rectangleOf(3, 4), rectangleOf(4, 3), rectangleOf(2, 6), rectangleOf(6, 2), rectangleOf(3, 3), CROSS, RING, WIDE_L, L_SHAPE, T_SHAPE],
};

export interface Filling {
  /** The cells the top room stands on. */
  topRoom: readonly number[];
  /** Whether the building holds only one half of a mirrored castle. */
  isHalf?: boolean;
  /** How large the castle's own rooms are. */
  sizes?: RoomSizes;
  /** Fills only these cells, and leaves the rest, and whatever can't be reached yet, for another time. */
  within?: ReadonlySet<number>;
}

/**
 * Fills everything that is built but not yet used with rooms, and gives each one way in, so that every room can be
 * reached and no new way round is made. Ground that is not built on becomes courtyards. In a building with a symmetry
 * each is done together with its images.
 */
export function fillIn(building: Building, { topRoom, isHalf = false, within, sizes = 'usual' }: Filling, rng: Rng): void {
  building.endReserve();
  const { lattice, floors } = building;
  const cells = Array.from({ length: lattice.count }, (_, cell) => cell).filter((cell) => building.inside[cell] && (!within || within.has(cell)));
  const isOurs = new Uint8Array(lattice.count);
  for (const cell of cells) isOurs[cell] = 1;
  const spanned = new Set(building.arches.flatMap(({ cells: own }) => own));
  /** Rooms from here on are the castle's own. */
  const first = building.rooms.length;

  const arrivals = new Set<number>();
  if (!within) buildTowerStairs();

  /** Gives each great tower its own stairs, from its foot to its top. */
  function buildTowerStairs() {
    for (const { from, to, stem, climb: { landing, stairs } } of building.towers) {
      if (building.owner[to][landing] >= 0) continue;
      // One that stands on another goes on from that one's highest landing.
      const lowest = stem ? from - 2 : from;
      for (let floor = stem ? from - 1 : from; floor <= to; floor++) {
        building.addRoom('corridor', floor, [landing]);
        if (floor > 1) for (const cell of building.withImages([landing])) arrivals.add(building.owner[floor][cell]);
      }
      for (let floor = lowest; floor < to; floor++) {
        const cell = stairs[floor % 2];
        const room = building.addRoom('stairTower', floor, [cell], { floorsHigh: 2 });
        building.addStair({ kind: 'spiral', room, floor, cell });
        building.open(floor, landing, cell);
        building.open(floor + 1, cell, landing);
      }
    }
  }

  /** Whether a cell on a floor still waits for a room: built, or a place on the wall-walk. */
  const waits = (floor: number, cell: number) => isOurs[cell] === 1 && building.isFree(floor, cell)
    && (building.curtain[cell] ? building.isWallWalk(floor, cell) : building.isRoomy(floor, cell));
  const canHang = (floor: number, cell: number) => {
    const owner = building.owner[floor][cell];
    return owner >= 0 && !building.unhung.has(owner) && building.rooms[owner].floor === floor && HANGS_FROM[building.rooms[owner].kind] !== undefined;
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
  function leadsOut(floor: number, door: number, tower: number, counts = canHang): boolean {
    const seen = new Set([tower, door]);
    const queue = [door];
    for (const cell of queue) {
      for (const n of lattice.neighbours[cell]) {
        if (n < 0 || seen.has(n)) continue;
        if (counts(floor, n)) return true;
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

  reachFarBank();

  // Parts of a floor that no corridor reaches get a stair of their own from the floor below, or are not built.
  for (let floor = 2; floor <= floors; floor++) {
    for (const part of groups((cell) => waits(floor, cell) || canHang(floor, cell))) {
      if (part.some((cell) => canHang(floor, cell))) continue;
      if (!ownStair(part, floor - 1, floor - 1) && !within) {
        for (const cell of part) {
          if (building.curtain[cell]) building.inside[cell] = 0;
          else if (floor <= building.support[cell] || building.owner.slice(floor + 1).some((above) => above[cell] >= 0 || above[cell] === SOLID)) building.owner[floor][cell] = SOLID;
          else if (building.spanFrom[cell] > 0 && floor >= building.spanFrom[cell]) building.spanTo[cell] = Math.min(building.spanTo[cell], floor - 1);
          else building.height[cell] = Math.min(building.height[cell], floor - 1);
        }
      }
    }
  }

  /**
   * Gives a part of a floor a stair of its own to the floor above or below it, one of which can be reached. `foot` is
   * the stair's lower floor, and `from` the one it is reached from. Whether there was space.
   */
  function ownStair(part: readonly number[], foot: number, from: number, counts = canHang): boolean {
    const choices = part.flatMap((tower) => lattice.neighbours[tower].flatMap((door) => {
      const usable = [tower, door].every((cell) => cell >= 0 && waits(foot + 1, cell) && waits(foot, cell) && !building.curtain[cell]);
      // A stair has one door, so one on the mirror line has it on the line too.
      const oneDoor = () => (!isHalf || lattice.b(tower) !== 0 || lattice.b(door) === 0) && keepsWith(tower, door);
      return usable && oneDoor() && building.canBeOctagon(tower) && leadsOut(from, door, tower, counts) ? [{ tower, door, score: (building.octagons.has(tower) ? -1 : 0) + rng() }] : [];
    }));
    const best = choices.sort((x, y) => x.score - y.score)[0];
    if (!best) return false;
    building.addOctagon(best.tower);
    const room = building.addRoom('stairTower', foot, [best.tower], { floorsHigh: 2 });
    building.addStair({ kind: 'spiral', room, floor: foot, cell: best.tower });
    building.addRoom('corridor', foot, [best.door]);
    building.addRoom('corridor', foot + 1, [best.door]);
    const arrives = from === foot ? foot + 1 : foot;
    for (const cell of building.withImages([best.door])) arrivals.add(building.owner[arrives][cell]);
    building.open(foot, best.door, best.tower);
    building.open(foot + 1, best.tower, best.door);
    return true;
  }

  /**
   * Over a river nobody crosses at ground level, so what stands on the far bank is reached from above: from the lowest
   * floor that a route comes to, down to the ground a floor at a time.
   */
  function reachFarBank() {
    if (building.lowest < 2) return;
    // A great tower's own stairs start from the ground, and a court has no way in yet: neither says that a part is reached.
    const ofTowers = new Set(building.towers.flatMap(({ cells: own }) => own));
    const isReachable = (floor: number, cell: number) => canHang(floor, cell) && !ofTowers.has(cell) && building.rooms[building.owner[floor][cell]].kind !== 'courtyard';
    const isReached = (floor: number, part: readonly number[]) => part.some((cell) => isReachable(floor, cell));
    const onGround = () => groups((cell) => waits(1, cell) || canHang(1, cell));
    const cutOff = new Set(onGround().filter((part) => !isReached(1, part)).flat());
    for (let floor = building.mainFloors - 1; floor >= 1; floor--) {
      const parts = floor === 1 ? onGround() : groups((cell) => waits(floor, cell) || canHang(floor, cell));
      for (const part of parts) if (!isReached(floor, part) && part.some((cell) => cutOff.has(cell))) ownStair(part, floor, floor + 1, isReachable);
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

  /** Large rooms, and some of odd shapes, from a corner on. */
  const LARGE = LARGE_ROOMS[sizes];

  /**
   * The cells for a large room: the first of a few shapes that fits from here, and then any cell beside it that would be
   * left alone. And how many floors high it is.
   */
  function largeRoom(floor: number, corner: number): { group: number[]; floorsHigh: number } | null {
    const onAll = (group: readonly number[], high: number) => group.every((cell) => cell >= 0 && !building.curtain[cell]
      && Array.from({ length: high }, (_, i) => floor + i).every((on) => on <= floors && waits(on, cell)));
    for (let attempt = 0; attempt < (sizes === 'grand' ? 10 : 6); attempt++) {
      const shape = pick(LARGE);
      const [first] = shape;
      const group = shape.map(([a, b]) => lattice.at(lattice.a(corner) + a - first[0], lattice.b(corner) + b - first[1]));
      if (!onAll(group, 1) || group.some((cell) => spanned.has(cell)) || !building.keptBy(group)) continue;
      const wanted = rng() < (sizes === 'grand' ? 0.45 : 0.2) ? 2 + Math.floor(rng() * (sizes === 'grand' ? 2 : 1)) : 1;
      let floorsHigh = 1;
      // Not the top floor of a great tower or a block on arches: those keep all their storeys.
      while (floorsHigh < wanted && onAll(group, floorsHigh + 1) && !group.some((cell) => building.spanFrom[cell] > 0 || building.height[cell] > building.mainFloors)) floorsHigh++;
      if (floorsHigh > 1) return { group, floorsHigh };
      const own = new Set(group);
      for (const cell of group) {
        for (const n of lattice.neighbours[cell]) {
          if (n < 0 || own.has(n) || spanned.has(n) || building.curtain[n] || !waits(floor, n) || !lattice.neighbours[n].every((beyond) => beyond < 0 || own.has(beyond) || !waits(floor, beyond))) continue;
          if (!building.keptBy([...own, n])) continue;
          own.add(n);
          group.push(n);
        }
      }
      return { group, floorsHigh };
    }
    return null;
  }

  /** Up to this many waiting cells that hang together, the nearest to a corner first. */
  function leftOver(floor: number, corner: number, most: number): number[] {
    const group = [corner];
    for (const cell of group) {
      for (const n of lattice.neighbours[cell]) {
        if (group.length < most && n >= 0 && !group.includes(n) && !building.curtain[n] && !spanned.has(n) && waits(floor, n)) group.push(n);
      }
    }
    return group;
  }

  // One great hall, two floors high, as low as it fits.
  for (const [deep, wide] of floors > 2 && !building.rooms.some(({ kind, cells: own }) => kind === 'greatHall' && own.length > 0) ? GREAT_HALLS : []) {
    const places = cells.map((corner) => rectangle(corner, deep, wide, [1, 2])).filter((group) => group !== null);
    if (places.length === 0) continue;
    add('greatHall', 1, pick(places), 2);
    break;
  }

  /** Turns stretches of the routes' corridors into rooms that the routes go through, with the free cells beside them. */
  function layEnfilades(floor: number) {
    const isFreeCell = (cell: number) => cell >= 0 && waits(floor, cell) && !building.curtain[cell] && !spanned.has(cell);
    const long = building.rooms.flatMap((room, index) => (index < first && room.floor === floor && room.kind === 'corridor' && room.floorsHigh === 1 && room.cells.length > 0 && !building.curtain[room.cells[0]] ? [index] : []));
    for (const index of long.map((one) => [rng(), one]).sort((x, y) => x[0] - y[0]).map(([, one]) => one)) {
      // In the order they are walked.
      const line = building.rooms[index].cells.slice();
      for (let at = 0; at < line.length;) {
        const part = line.slice(at, at + 2 + Math.floor(rng() * 2));
        at += part.length;
        if (part.some((cell) => building.owner[floor][cell] !== index) || part.some((cell) => spanned.has(cell))) continue;
        const own = new Set(part);
        const wanted = (sizes === 'grand' ? 6 : 4) + Math.floor(rng() * 5);
        const group = part.slice();
        // Nearest first, and what touches the group most, for a compact room.
        while (group.length < wanted) {
          const beside = [...new Set(group.flatMap((cell) => lattice.neighbours[cell].filter((n) => !own.has(n) && isFreeCell(n))))];
          if (beside.length === 0) break;
          const touch = (cell: number) => lattice.neighbours[cell].filter((n) => own.has(n)).length + 0.5 * rng();
          const [next] = beside.map((cell) => ({ cell, t: touch(cell) })).sort((x, y) => y.t - x.t);
          own.add(next.cell);
          group.push(next.cell);
        }
        const more = group.slice(part.length);
        if (more.length < 2 || group.length < 4 || !keptWhole(group)) continue;
        const images = building.withImages(more);
        building.partRoom(index, part, more, 'chamber');
        for (const cell of building.withImages([part[0]])) arrivals.add(building.owner[floor][cell]);
        openBay(floor, images);
      }
      // What is left of the corridor is a stretch between each two of them.
      for (const stretch of joined(lattice, building.rooms[index].cells).slice(1)) {
        building.partRoom(index, stretch, [], 'corridor');
        for (const cell of building.withImages([stretch[0]])) arrivals.add(building.owner[floor][cell]);
      }
    }
    /** Whether a group lies clear of its own images, or on them wholly. */
    function keptWhole(group: readonly number[]) { return building.isApart(group) && (!isHalf || group.every((cell) => lattice.b(cell) < 0)); }
  }

  for (let floor = 1; floor <= floors; floor++) {
    if (sizes !== 'usual' && !within) layEnfilades(floor);
    // Under the top room its octagons go all the way down, and make a hall on each floor.
    if (topRoom.every((cell) => waits(floor, cell))) add('chamber', floor, topRoom.slice());
    for (const stretch of groups((cell) => building.isWallWalk(floor, cell) && waits(floor, cell) && !building.octagons.has(cell))) {
      if (waits(floor, stretch[0])) add('wallWalk', floor, stretch);
    }
    for (const cell of cells) if (building.octagons.has(cell) && waits(floor, cell)) add('towerRoom', floor, [cell]);
    const order = cells.map((cell) => [rng(), cell]).sort((x, y) => x[0] - y[0]).map(([, cell]) => cell);
    if (sizes !== 'usual') {
      // The large rooms first, wherever one fits, and then what is left over between them in as few pieces as will do.
      for (const corner of order) {
        const large = waits(floor, corner) && !spanned.has(corner) ? largeRoom(floor, corner) : null;
        if (large) add(large.floorsHigh > 1 && large.group.length >= 6 ? 'greatHall' : 'chamber', floor, large.group, large.floorsHigh);
      }
      for (const corner of order) {
        if (!waits(floor, corner) || spanned.has(corner)) continue;
        const group = leftOver(floor, corner, sizes === 'grand' ? 7 : 5);
        if (building.keptBy(group)) add('chamber', floor, group);
      }
    }
    for (const corner of order) {
      if (!waits(floor, corner)) continue;
      const [deep, wide] = pick(CHAMBERS);
      add('chamber', floor, rectangle(corner, deep, wide, [floor]) ?? rectangle(corner, 1, 2, [floor]) ?? rectangle(corner, 2, 1, [floor]) ?? [corner]);
    }
    if (sizes !== 'usual') joinClosets(floor);
    hangRooms(floor);
  }
  if (building.lowest > 1 && !within) checkReached();

  /** Makes sure that nobody has to be on the far bank already to get there. */
  function checkReached() {
    const next = new Map<string, string[]>();
    const join = (one: string, other: string) => {
      for (const [from, to] of [[one, other], [other, one]]) next.set(from, [...(next.get(from) ?? []), to]);
    };
    for (const { floor, one, other } of building.openings) join(`${floor}/${one}`, `${floor}/${other}`);
    for (const { floor, cell, arrives = cell } of building.stairs) join(`${floor}/${cell}`, `${floor + 1}/${arrives}`);
    const hall = building.rooms.find(({ kind }) => kind === 'gateHall')!;
    const seen = new Set([`1/${hall.cells[0]}`]);
    for (const here of seen) for (const there of next.get(here) ?? []) seen.add(there);
    if (building.rooms.some(({ kind, floor, cells: own }) => own.length > 0 && kind !== 'stairwell' && !own.some((cell) => seen.has(`${floor}/${cell}`)))) {
      throw new DeadEnd('part of the far bank cannot be reached');
    }
  }

  /**
   * Leaves no closets: a room of one or two cells joins the smallest room of the castle's own beside it, or else is a bay
   * of a corridor or of another room beside it. A tower room joins only a room of the castle's own, and stays a room by
   * itself where there is none. And a destination room so small takes in a room of the castle's own beside it.
   */
  function joinClosets(floor: number) {
    const isOwn = (index: number) => index >= first && building.rooms[index].connection === null && building.rooms[index].place === null && (building.rooms[index].kind === 'chamber' || building.rooms[index].kind === 'towerRoom');
    const isLow = (index: number) => building.rooms[index].floorsHigh === 1 && !building.unhung.has(index);
    /** The rooms beside one. None that is off a block on arches for one that is on it, which would leave the block with a room fewer. */
    const beside = (index: number) => {
      const { cells: own } = building.rooms[index];
      return [...new Set(own.flatMap((cell) => lattice.neighbours[cell].flatMap((n) => {
        const other = n < 0 || building.curtain[n] ? -1 : building.owner[floor][n];
        return other >= 0 && other !== index && building.rooms[other].floor === floor && (spanned.has(n) || !spanned.has(own[0])) ? [other] : [];
      })))];
    };
    const small = building.rooms.flatMap((room, index) => (index >= first && room.floor === floor && isOwn(index) && isLow(index)
      && room.cells.length > 0 && room.cells.length <= CLOSET && !building.curtain[room.cells[0]] ? [index] : []));
    const size = (index: number) => building.rooms[index].cells.length;
    /** How well a room would do to join: a small one best, and one that is large enough already only if there is no other. */
    const byFit = (rooms: number[]) => rooms.map((index) => ({ index, score: size(index) + (size(index) >= ROOMY[sizes] ? 50 : 0) + rng() })).sort((x, y) => x.score - y.score).map(({ index }) => index);
    /** On the mirror line of a half, a bay would tie a corridor to its own image, and so one route to another. */
    const keepsApart = (cells: readonly number[], host: number) => !isHalf || !cells.some((cell) => lattice.b(cell) === 0) || building.rooms[host].cells.some((cell) => lattice.b(cell) === 0);
    building.rooms.forEach((room, index) => {
      if (room.floor !== floor || room.kind !== 'destinationRoom' || !isLow(index) || size(index) === 0) return;
      // Another closet may not be enough.
      while (size(index) <= CLOSET) {
        const own = byFit(beside(index).filter((other) => isOwn(other) && isLow(other) && keepsApart(building.rooms[other].cells, index)));
        const cellsOf = new Map(own.map((other) => [other, building.withImages(building.rooms[other].cells)]));
        const taken = own.find((other) => building.joinRoom(other, index));
        if (taken === undefined) return;
        openBay(floor, cellsOf.get(taken)!);
      }
    });
    for (const index of small) {
      if (size(index) === 0 || size(index) > CLOSET) continue;
      const isTower = building.rooms[index].kind === 'towerRoom';
      const [corner] = building.rooms[index].cells;
      const to = byFit(beside(index).filter((other) => isOwn(other) && isLow(other))).find((other) => building.joinRoom(index, other, true));
      if (to === undefined) continue;
      if (isTower || building.rooms[to].kind === 'towerRoom') for (const cell of building.withImages([corner])) building.rooms[building.owner[floor][cell]].kind = 'chamber';
    }
    for (const index of small) {
      const { kind, cells: own } = building.rooms[index];
      if (own.length === 0 || own.length > CLOSET || kind === 'towerRoom') continue;
      const bay = building.withImages(own);
      const hosts = beside(index).filter((other) => keepsApart(own, other) && !isOwn(other) && isLow(other) && BAYS_OF.has(building.rooms[other].kind));
      // Better a stretch of corridor than the one cell of a junction.
      hosts.sort((x, y) => Number(building.rooms[x].kind === 'corridor' && building.rooms[x].place !== null) - Number(building.rooms[y].kind === 'corridor' && building.rooms[y].place !== null));
      const host = hosts.find((other) => building.joinRoom(index, other));
      // One that still waits for its way in is opened inside when it gets that.
      if (host !== undefined && (host < first || arrivals.has(host))) openBay(floor, bay);
    }
  }

  /** Opens cells that have joined a room with ways of its own to the rest of it. */
  function openBay(floor: number, bay: readonly number[]) {
    const isNew = new Set(bay);
    const owners = building.owner[floor];
    for (const one of bay) {
      const [a, b] = [lattice.a(one), lattice.b(one)];
      const across = building.octagons.has(one) ? [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([da, db]) => lattice.at(a + da, b + db)).filter((n) => building.octagons.has(n)) : [];
      for (const other of [...lattice.neighbours[one], ...across]) {
        if (other >= 0 && owners[other] === owners[one] && (!isNew.has(other) || other > one)) building.openings.push({ floor, one, other });
      }
    }
  }

  /** Gives each room of the castle's own on this floor one way in, working outwards from the rooms already reached. */
  function hangRooms(floor: number) {
    const here = building.rooms.flatMap((room, index) => (room.floor === floor ? [index] : []));
    const waiting = new Set(here.filter((index) => (index >= first || building.unhung.has(index)) && !arrivals.has(index) && building.rooms[index].kind !== 'stairTower'));
    const ways: { score: number; from: number; to: number }[] = [];
    const lookFrom = (index: number) => {
      const rank = HANGS_FROM[building.rooms[index].kind];
      if (rank === undefined) return;
      // Over a river a great tower may itself be reached by way of this, so it is the last to hang things from.
      const isLast = building.lowest > 1 && building.towers.some(({ climb }) => climb.landing === building.rooms[index].cells[0]);
      for (const from of building.rooms[index].cells) {
        for (const to of lattice.neighbours[from]) {
          if (to >= 0 && waiting.has(building.owner[floor][to])) ways.push({ score: rank + (isLast ? 9 : 0) + rng(), from, to });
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
        building.unhung.delete(image);
        lookFrom(image);
      }
    }
    // A corner that touches only stairs or the top room stays masonry.
    for (const index of waiting) {
      const room = building.rooms[index];
      if (building.unhung.has(index)) {
        if (within) continue;
        throw new DeadEnd('a great hall cannot be reached');
      }
      if (room.kind === 'corridor' || (room.kind === 'courtyard' && !within)) throw new DeadEnd(`a ${room.kind} cannot be reached`);
      for (let f = floor; f < floor + room.floorsHigh; f++) for (const cell of room.cells) building.owner[f][cell] = within ? FREE : SOLID;
      room.cells = [];
    }
  }
}
