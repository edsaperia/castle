import { CHANNEL_REACH, isInChannel, type ChannelPlan } from './channel';
import type { PlaceKind, StopPurpose } from '../recipe/criticalRoute';
import { imagesOfPlace, overlooks, type Topology } from '../topology/topology';
import type { Rng } from '../rng';
import { AIR, Building, FREE, SOLID, TAKEN, type Side } from './building';
import { findCorridors, type Effort, type Net } from './corridors';
import { DIRECTIONS, type Lattice } from './lattice';
import { eightCorners, FREE_STAIRWELLS, isInEightSided, nextScale, placeGrandThings, storeysAbove, type GrandRecipe } from './grand';
import type { Walls } from './walls';

/** A shape for a room: its cells round an anchor, those that are octagons, and any that must stay whole squares. */
export interface Shape {
  cells: readonly (readonly [number, number])[];
  octagons?: readonly (readonly [number, number])[];
}

export interface Rect {
  a0: number;
  a1: number;
  b0: number;
  b1: number;
}

export const rect = (deep: number, wide: number, b0 = 0): Shape =>
  ({ cells: Array.from({ length: deep * wide }, (_, i) => [i % deep, b0 + Math.floor(i / deep)] as const) });

/** Four octagons round the diamond between them. */
const ROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
export const OCTAGON_HALL: Shape = { cells: [[0, 0], ...ROUND], octagons: ROUND };
const HALF_OCTAGON_HALL: Shape = { cells: [[0, 0], [1, 0], [-1, 0], [0, -1]], octagons: [[1, 0], [-1, 0], [0, -1]] };
/** Two such halls run together along a, sharing an octagon in the middle: more sides, for more ways in. */
const LONG_OCTAGONS = [[0, 0], [2, 0], [-2, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const LONG_HALL: Shape = { cells: [...LONG_OCTAGONS, [1, 0], [-1, 0]], octagons: LONG_OCTAGONS };
const HALF_LONG_HALL: Shape = {
  cells: [...LONG_OCTAGONS, [1, 0] as const, [-1, 0] as const].filter(([, b]) => b <= 0), octagons: LONG_OCTAGONS.filter(([, b]) => b <= 0),
};
const OCTAGON: Shape = { cells: [[0, 0]], octagons: [[0, 0]] };

export const ROOM_SHAPES = [rect(2, 2), rect(2, 2), rect(2, 3), rect(3, 2), rect(3, 3), rect(2, 4), OCTAGON_HALL, OCTAGON];
/**
 * Rooms for the stops of a critical route, by what they are for. A chapel is three cells wide and four or five long, with
 * an octagon for its apse in the middle of its far end, or else a plain long room.
 */
const APSED: readonly Shape[] = [4, 5].flatMap((long) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([da, db]): Shape => {
  const along = (i: number, j: number) => [i * da - j * db, i * db + j * da] as const;
  return { cells: [...Array.from({ length: long * 3 }, (_, k) => along(Math.floor(k / 3), (k % 3) - 1)), along(long, 0)], octagons: [along(long, 0)] };
}));
const LONG: readonly Shape[] = [rect(2, 4), rect(4, 2), rect(2, 3), rect(3, 2)];
const AMPLE: readonly Shape[] = [rect(2, 3), rect(3, 2)];
const STOP_SHAPES: Partial<Record<StopPurpose, readonly Shape[]>> = {
  chapel: [...APSED, ...LONG], 'great hall': [rect(3, 4), rect(4, 3), rect(3, 3), ...LONG], 'bath room': [rect(2, 2), rect(2, 3), rect(3, 2)],
};
/**
 * In a castle of grand rooms (`roomSizes: 'grand'`), the rooms of state that its stops are first tried in, larger than any
 * other castle's: a great hall, a long gallery for the portraits, a library, the best bedchamber. Where there is no space,
 * they are the same as anywhere else.
 */
const GRAND_STOP_SHAPES: Partial<Record<StopPurpose, readonly Shape[]>> = {
  'great hall': [rect(4, 5), rect(5, 4), rect(3, 6), rect(6, 3), rect(3, 5), rect(5, 3)],
  'portrait gallery': [rect(2, 6), rect(6, 2), rect(2, 5), rect(5, 2)],
  library: [rect(3, 4), rect(4, 3)],
  'best bedchamber': [rect(3, 3)],
  'guard room': [rect(3, 3)],
  'games room': [rect(3, 3), rect(2, 4), rect(4, 2)],
  study: [rect(3, 3), rect(2, 4), rect(4, 2)],
};
/** The rooms that are a castle's grand feature, the largest first, and the most storeys that each rises. */
const FEATURES: Partial<Record<PlaceKind, { shapes: readonly Shape[]; high: number }>> = {
  'great hall': { shapes: [rect(3, 7), rect(7, 3), rect(3, 6), rect(6, 3), rect(3, 5), rect(5, 3)], high: 3 },
  // The same, with so many of its cells over the river (`OVER_WATER`), which stands open to the sky under no more of it than the arches need.
  'hall over water': { shapes: [rect(3, 7), rect(7, 3), rect(3, 6), rect(6, 3), rect(3, 5), rect(5, 3), rect(3, 4), rect(4, 3), rect(3, 3)], high: 2 },
  // One storey, with the hall over it (`OVER`).
  // On the bank, with a wall on the water (`openRiverBefore`).
  mill: { shapes: [rect(3, 3), rect(2, 3), rect(3, 2), rect(2, 2)], high: 1 },
  'great kitchen': { shapes: [rect(3, 4), rect(4, 3), rect(3, 3), rect(2, 4), rect(4, 2), rect(2, 3), rect(3, 2)], high: 1 },
  // Its corners are octagons, which rise as turrets.
  'great tower': { shapes: [{ ...rect(3, 3), octagons: [[0, 0], [0, 2], [2, 0], [2, 2]] }], high: Infinity },
};
/** The least cells of a hall over water that are over it. */
const OVER_WATER = 6;
/** How many cells of a longer way each cell more over the water is worth. */
const WORTH_OF_WATER = 0.6;
/** A crossing's room with space to put things aside, the largest first. */
const ROOMY: readonly Shape[] = [rect(4, 4), rect(3, 5), rect(5, 3), rect(3, 4), rect(4, 3)];
/** A great hall is laid over the great kitchen on the floor below, so that what is cooked goes straight up: over so many of its cells where it can be, or else over two. */
const OVER = 4;
/** Three cells wide if one fits: in a narrower one, with a way along both its rows, there is no place for a table. */
const OVER_KITCHEN: readonly (readonly Shape[])[] = [[rect(3, 4), rect(4, 3), rect(3, 3)], [rect(2, 3), rect(3, 2), rect(2, 4), rect(4, 2)]];
const LEAST: readonly Shape[] = [rect(2, 2), rect(1, 3), rect(3, 1)];
/** Rooms two storeys high, where there is a floor over them. */
export const TALL_STOPS: ReadonlySet<StopPurpose> = new Set(['chapel', 'great hall']);
/** Rooms that work is done in from the open: by a court, if they can be. */
const BY_COURT: ReadonlySet<StopPurpose> = new Set(['kitchen', 'stables', 'store room']);
export const SMALL_SHAPES = [rect(1, 2), rect(2, 1), rect(1, 1)];
/** Shapes across the mirror line, as the half that is laid out: the whole room is 3 cells wide. */
const LINE_SHAPES = [rect(2, 2, -1), rect(3, 2, -1), HALF_OCTAGON_HALL];
const SMALL_LINE_SHAPES = [rect(1, 2, -1), rect(1, 1)];

/** The cells round the middle of an open stairwell, in order: its corners and the cells between. */
const STAIRWELL_RING = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]] as const;

/** A crossing stands so far over from the one's path towards the other's. */
const LEANS = 0.3;
/** How many cells of a longer way it is worth to have a room beside the one it is to look down into. */
const TO_LOOK_DOWN = 16;
/** How often a floor is tried with other stairs, its corridors with the same stairs, and what hangs on the same corridors. */
/** How much dearer than a corridor indoors a cell of a narrow bridge over a river or a gorge is: the great bridge is there to be used. */
const NARROW_CROSSING = 6;
const STEP_ATTEMPTS = 4;
const FLOOR_ATTEMPTS = 3;
const HANGING_ATTEMPTS = 8;

/** From this many paths, the gate hall is wider and the top room longer, to have a way in for each. */
export const MANY_PATHS = 7;
/** From this many, the keep is larger. */
export const CROWDED_PATHS = 5;

/** This castle can't be finished; another try, with other random choices, may be. */
export class DeadEnd extends Error {}

/** How wide the hall behind the gate is, in cells on either side of its middle. */
export const hallHalfWidth = (paths: number) => (paths >= MANY_PATHS ? 3 : 2);

/** A path's corridor between two rooms or stairs on one floor, with the junctions and waypoints along it. */
export interface Stretch {
  from: number;
  to: number;
  ids: string[];
  /** The path's next place after this corridor. */
  next: string;
  path: string[];
  cells: number[];
  /** Where along the cells each junction is, once chosen. */
  at: (number | null)[];
}

/** A stair and the corridor cells before its two doors, as rooms, and where it is. */
export interface StairSite {
  room: number;
  bottom: number;
  top: number;
  at: number;
}

export interface Layout {
  building: Building;
  gateHall: number;
  topRoom: number;
  /** The middle cell of the top room. */
  crown: number;
  /** The keep, the hall and the way between them: what is symmetric in a castle with free wings. */
  core: ReadonlySet<number>;
  /** With the castle's shape repeated in its keep, how many cells the keep reaches from the crown. Otherwise 0. */
  scaledKeep: number;
}

export interface LayoutRequest {
  topology: Topology;
  lattice: Lattice;
  walls: Walls;
  grand: GrandRecipe;
  /** What the castle has to cross, if anything. */
  channel: ChannelPlan | null;
  /** Whether what stands along the walls is left low, to be built up afterwards. */
  hasFreeWings: boolean;
  /** Keeps the rooms small. */
  cramped: boolean;
  effort: Effort;
  rng: Rng;
}

/** Lays the topology out: the halls and rooms, the stairs, and corridors for every connection. */
export function layOut(request: LayoutRequest): Layout {
  return new LayoutMaker(request).make();
}

export class LayoutMaker {
  protected readonly topology: Topology;
  protected readonly lattice: Lattice;
  protected readonly walls: Walls;
  protected readonly building: Building;
  protected readonly floors: number;
  protected readonly mirrored: boolean;
  /** What the rooms of a critical route's stops are for, and that of a chapel which is only a wish. */
  protected readonly stops: Map<string, StopPurpose>;
  /** The rooms where two of the crew cross, each with the least block of tilted squares it is to have. */
  private readonly crossings: ReadonlyMap<string, readonly [number, number]>;
  /** And how many squares more each would like, off the ways. */
  private readonly asides: ReadonlyMap<string, number>;
  /** Those of them that are to be two storeys high; and the places on the floor above that are to look down into one, and into which. */
  private readonly seenFromAbove: ReadonlySet<string>;
  private readonly looksDownOn: ReadonlyMap<string, string>;
  private readonly fromAbove: ReadonlySet<string>;
  /** The places that are come to by a corridor over open air, if there can be one. */
  private readonly overAir: ReadonlySet<string>;
  /** The stops whose rooms are a grand feature, and which. */
  private readonly featureOf: ReadonlyMap<string, PlaceKind>;
  /** How often more a place is looked for all over a floor for a chapel that is only a wish. */
  private wishesLeft = 2;
  /** Where a chapel is entered: at the end away from its apse. */
  private readonly enteredAt = new Map<string, number[]>();
  /** Which side each place is laid out on. Places missing here are mirror images, and are not laid out. */
  protected readonly side = new Map<string, Side>();
  protected readonly placeRooms = new Map<string, number>();
  protected readonly floorOf: Map<string, number>;
  /** Cells beside the gate hall and the top room, which only corridors may take. */
  protected readonly keepClear: Set<number>[];
  /** The corridor cells before the two doors of each path's stair up from a floor, as rooms, by `path/floor`. */
  protected readonly stairsFor = new Map<string, { bottom: number; top: number }>();
  /** The places on each path, floor by floor: `pathPlaces[path][floor]`. */
  protected readonly pathPlaces: string[][][];
  /** The cells rooms may stand on: everything inside the curtain wall, and the gatehouse's stretch of it. */
  protected readonly region: number[] = [];
  protected readonly hallHalfWidth: number;
  protected readonly core = new Set<number>();
  protected scaledKeep = 0;
  /** How far the top room reaches from its middle, along a. */
  protected readonly topReach: number;
  protected stepsLeft: number;
  protected gateHall = -1;
  protected topRoom = -1;
  protected crown = -1;

  constructor(protected readonly request: LayoutRequest, building?: Building) {
    const { topology, lattice, walls } = request;
    [this.topology, this.lattice, this.walls] = [topology, lattice, walls];
    this.floors = topology.floors;
    this.stepsLeft = 12 + 4 * this.floors;
    this.hallHalfWidth = hallHalfWidth(topology.paths.length);
    this.topReach = topology.paths.length >= MANY_PATHS ? 2 : 1;
    this.mirrored = topology.mirror !== null;
    this.building = building ?? new Building(lattice, this.floors + storeysAbove(request.grand), this.floors);
    // Whichever of a place's images is the one that is laid out, it is for the same.
    this.stops = new Map(topology.places.flatMap(({ id, stop }) => (stop ? imagesOfPlace(topology, id).map((own) => [own, stop.purpose] as const) : [])));
    this.featureOf = new Map(topology.places.flatMap(({ id, stop }) => (stop?.is ? [[id, stop.is] as const] : [])));
    this.crossings = new Map(topology.places.flatMap(({ id, stop }) => (stop?.squares ? [[id, stop.squares] as const] : [])));
    this.asides = new Map(topology.places.flatMap(({ id, stop }) => (stop?.aside ? [[id, stop.aside] as const] : [])));
    this.seenFromAbove = new Set(topology.places.flatMap(({ id, stop }) => (stop?.isSeenFromAbove ? [id] : [])));
    this.looksDownOn = new Map(overlooks(topology).map(({ from, over }) => [from, over]));
    this.fromAbove = new Set(topology.places.flatMap(({ id, stop }) => (stop?.isFromAbove ? [id] : [])));
    this.overAir = new Set((topology.overAir ?? []).flatMap(({ places }) => places));
    this.floorOf = new Map(topology.places.map(({ id, floor }) => [id, floor]));
    this.keepClear = Array.from({ length: this.floors + 1 }, () => new Set());
    const apart = new Set((topology.descents ?? []).flatMap(({ upper, lower }) => [...upper, ...lower]));
    this.pathPlaces = topology.paths.map((path) => {
      const byFloor: string[][] = Array.from({ length: this.floors + 1 }, () => []);
      // The places of a descent are laid out apart, with its stairs.
      for (const id of path.slice(1, -1)) if (!apart.has(id)) byFloor[this.floorOf.get(id)!].push(id);
      return byFloor;
    });
  }

  make(): Layout {
    this.chooseSides();
    this.findLinks();
    this.buildCurtainWall();
    this.buildGateHall();
    const line = this.linePath();
    if (line === null) this.placeTopRoom();
    else this.layOutLinePath(line);
    this.buildUp();
    this.openGorge();
    this.placeGrandThings();
    this.layOutFrom(1);
    return { building: this.building, gateHall: this.gateHall, topRoom: this.topRoom, crown: this.crown, core: this.core, scaledKeep: this.scaledKeep };
  }

  // Choosing at random.

  protected below(count: number): number {
    return Math.floor(this.request.rng() * count);
  }

  protected between(least: number, most: number): number {
    return least + this.below(most - least + 1);
  }

  protected pick<T>(choices: readonly T[]): T {
    return choices[this.below(choices.length)];
  }

  // The mirror. `layOutRound.ts` does these otherwise.

  protected onSide(cell: number, side: Side): boolean {
    return this.building.onSide(cell, side);
  }

  /** Which side the paths off the mirror line are laid out on. */
  protected get pathSide(): Side {
    return this.mirrored ? 'half' : 'all';
  }

  /** The place that is laid out for this one: itself, or the one it is an image of by a motion. */
  protected locate(id: string): { own: string; motion: number } {
    return { own: id, motion: 0 };
  }

  /** Whether a connection to this place is built, rather than being an image of one. */
  protected isBuiltTo(id: string): boolean {
    return this.side.has(id);
  }

  /** The mirror line where a link meets its own image, or null if it joins two different places. */
  protected meetsImage(from: string, to: string): ((cell: number) => boolean) | null {
    return this.topology.mirror?.[from] === to ? (cell) => this.lattice.b(cell) === 0 : null;
  }

  /** With an odd number of mirrored paths, the middle one, which lies on the mirror line. */
  protected linePath(): number | null {
    const count = this.topology.paths.length;
    return this.mirrored && count % 2 === 1 ? (count - 1) / 2 : null;
  }

  /** The paths laid out off the mirror line: all of them, or the first half. */
  protected freePaths(): number[] {
    const count = this.topology.paths.length;
    return Array.from({ length: this.mirrored ? Math.floor(count / 2) : count }, (_, i) => i);
  }

  protected chooseSides() {
    const { places, connections, paths, mirror } = this.topology;
    if (!mirror) {
      for (const { id } of places) this.side.set(id, 'all');
      return;
    }
    for (const { id } of places) if (mirror[id] === id) this.side.set(id, 'line');
    for (const path of this.freePaths()) for (const id of paths[path].slice(1, -1)) this.side.set(id, 'half');
    // What is left are rooms beside paths. One beside a path that is laid out comes with it; of two mirrored rooms
    // beside the middle path, either will do.
    const onPath = new Set(paths.flat());
    for (const { id } of places) {
      if (this.side.has(id) || onPath.has(id)) continue;
      const beside = connections.flatMap(({ from, to }) => (from === id ? [to] : to === id ? [from] : []));
      const withHalf = beside.some((other) => this.side.get(other) === 'half');
      const alone = beside.every((other) => this.side.get(other) === 'line') && !this.side.has(mirror[id]);
      if (withHalf || alone) this.side.set(id, 'half');
    }
  }

  // The castle's parts.

  protected buildCurtainWall() {
    const { building, lattice, walls } = this;
    const differs = (cell: number, image: number) =>
      walls.inside[cell] !== walls.inside[image] || walls.curtain[cell] !== walls.curtain[image] || walls.bailey[cell] !== walls.bailey[image];
    for (let cell = 0; cell < lattice.count; cell++) {
      if (this.mirrored && lattice.b(cell) > 0) continue;
      const images = this.mirrored ? [lattice.mirror(cell)] : building.withImages([cell]);
      if (images.some((image) => differs(cell, image))) building.blocked[cell] = 1;
      if (!walls.inside[cell]) continue;
      building.inside[cell] = 1;
      building.curtain[cell] = walls.curtain[cell];
      for (let floor = 1; floor <= walls.curtain[cell]; floor++) building.owner[floor][cell] = SOLID;
      if (!walls.curtain[cell] && !walls.bailey[cell] && !building.blocked[cell]) this.region.push(cell);
    }
    this.openRiver();
    for (const cell of walls.towers) if (!this.mirrored || lattice.b(cell) <= 0) building.octagons.add(cell);
    for (const pair of walls.leanTos) if (!this.mirrored || pair.every((cell) => lattice.b(cell) <= 0)) building.buildUnder(pair, walls.curtain[lattice.at(-walls.deep, this.hallHalfWidth + 1)] + 1);
  }

  /** Notes where the channel is. Over a river the whole ground floor is open, under the walls too. */
  private openRiver() {
    const { building, lattice, request: { channel } } = this;
    if (!channel) return;
    building.lowest = channel.lowest;
    for (let cell = 0; cell < lattice.count; cell++) {
      if (!isInChannel(lattice, cell)) continue;
      building.channel[cell] = 1;
      if (channel.lowest > 1 && building.inside[cell]) building.owner[1][cell] = AIR;
    }
  }

  /** Over a gorge the ground floor is open wherever nothing is built across it. */
  protected openGorge() {
    const { building, lattice, request: { channel } } = this;
    if (channel?.lowest !== 1) return;
    for (let cell = 0; cell < lattice.count; cell++) {
      if (building.channel[cell] && building.isFree(1, cell) && !building.isRoomy(1, cell)) building.owner[1][cell] = AIR;
    }
  }

  /** The rows, along a, where the middle of a top room that reaches so far can be: on the far bank, or over the channel. */
  protected mayBeCrown(a: number): boolean {
    const { channel } = this.request;
    return !channel || (channel.keepOnBridge ? Math.abs(a) <= 1 : a >= CHANNEL_REACH + 2);
  }

  /** How high the inner side of the walls stands: up to its wall-walk. */
  protected get walkFloor(): number {
    return Math.max(...this.walls.curtain) + 1;
  }

  protected buildGateHall() {
    const { building, lattice, walls: { deep, hall } } = this;
    const cells = hall.filter((cell) => !this.mirrored || lattice.b(cell) <= 0);
    // The middle path can't go forward over a river at ground level, and needs the space over the hall to climb in.
    const isLow = this.floors < 3 || (this.request.channel?.lowest === 2 && this.linePath() !== null);
    const floorsHigh = isLow ? 1 : 2;
    this.gateHall = building.addRoom('gateHall', 1, cells, { floorsHigh, place: 'entrance' });
    building.openInside(cells, 1);
    this.placeRooms.set('entrance', this.gateHall);
    this.keepClearRound(cells, 1);
    // The gatehouse stands one floor over the hall, and at least as high as the wall-walk.
    const height = Math.min(this.floors, Math.max(floorsHigh, this.walkFloor - 1) + 1);
    const gatehouse = { a0: -deep, a1: -deep + this.hallDeep, b0: -this.hallHalfWidth - 1, b1: this.hallHalfWidth + 1 };
    this.buildUpTo(gatehouse, height);
    this.addToCore(gatehouse);
  }

  protected get hallDeep(): number {
    const { walls: { deep, hall }, lattice } = this;
    return Math.max(...hall.map(lattice.a)) + deep + 1;
  }

  protected addToCore({ a0, a1, b0, b1 }: Rect) {
    const { lattice, building } = this;
    for (let a = a0; a <= a1; a++) {
      for (let b = b0; b <= b1; b++) for (const cell of building.withImages([lattice.at(a, b)])) this.core.add(cell);
    }
  }

  protected keepClearRound(cells: readonly number[], floor: number) {
    for (const cell of cells) for (const n of this.lattice.neighbours[cell]) this.keepClear[floor].add(n);
  }

  protected buildUpTo({ a0, a1, b0, b1 }: Rect, floors: number) {
    const { lattice, building } = this;
    for (const cell of this.region) {
      const [a, b] = [lattice.a(cell), lattice.b(cell)];
      if (a >= a0 && a <= a1 && b >= b0 && b <= b1) building.buildUnder([cell], floors);
    }
  }

  protected setTopRoom(centre: number) {
    const { building, lattice } = this;
    const [half, whole] = this.topReach > 1 ? [HALF_LONG_HALL, LONG_HALL] : [HALF_OCTAGON_HALL, OCTAGON_HALL];
    const shape = this.mirrored ? half : whole;
    const cells = this.fit(shape, lattice.a(centre), lattice.b(centre), this.floors, 1);
    if (!cells) throw new DeadEnd('no space for the top room');
    this.topRoom = this.put(shape, cells, centre, 'topRoom', this.floors, 1, 'top-room');
    this.crown = centre;
    this.keepClearRound(cells, this.floors);
    building.buildUnder(cells, this.floors);
  }

  protected placeTopRoom() {
    const { back, wide } = this.walls;
    if (this.request.grand.scales > 1) {
      this.setTopRoom(this.pick(this.keepPlaces()));
      return;
    }
    const across = this.mirrored ? 0 : this.between(-Math.floor(wide / 3), Math.floor(wide / 3));
    const [first, last] = [this.topReach - 1, back - 3 - this.topReach - this.ringInset];
    const rows = range(this.request.channel ? -1 : first, last).filter((a) => this.mayBeCrown(a));
    if (rows.length === 0) throw new DeadEnd('no space for the keep across the channel');
    this.setTopRoom(this.lattice.at(this.request.channel ? this.pick(rows) : this.between(first, last), across));
  }

  /** Where the middle of an eight-sided keep can be: all of it inside the walls, and clear of the hall and the ground before it. */
  private keepPlaces(): number[] {
    const { lattice, region, walls: { deep } } = this;
    const reach = nextScale(deep);
    const inside = new Set(region);
    const cells = Array.from({ length: (2 * reach + 1) ** 2 }, (_, i) => [Math.floor(i / (2 * reach + 1)) - reach, (i % (2 * reach + 1)) - reach] as const)
      .filter(([a, b]) => isInEightSided(reach, a, b) && (!this.mirrored || b <= 0));
    const places = region.filter((cell) => {
      const [a, b] = [lattice.a(cell), lattice.b(cell)];
      return (!this.mirrored || b === 0) && a - reach > -deep + this.hallDeep && (!this.request.channel || a <= reach - CHANNEL_REACH) && cells.every(([da, db]) => inside.has(lattice.at(a + da, b + db)));
    });
    if (places.length === 0) throw new DeadEnd('no space for the keep');
    return places;
  }

  /** The castle's own shape again, smaller, as its keep: eight sides, with a turret on each corner. */
  protected buildScaledKeep() {
    const { building, lattice, floors, walls: { deep } } = this;
    const reach = nextScale(deep);
    const [a, b] = [lattice.a(this.crown), lattice.b(this.crown)];
    for (const cell of this.region) {
      if (!isInEightSided(reach, lattice.a(cell) - a, lattice.b(cell) - b)) continue;
      building.buildUnder([cell], floors);
      this.core.add(cell);
    }
    for (const [da, db] of eightCorners(reach)) {
      const corner = lattice.at(a + da, b + db);
      if (this.mirrored && lattice.b(corner) > 0) continue;
      if (!building.canBeOctagon(corner)) throw new DeadEnd('no space for the keep’s turrets');
      building.addOctagon(corner);
      building.owner[floors + 1][corner] = SOLID;
    }
    this.scaledKeep = reach;
  }

  /** The keep round the top room, a step down round that, and lower ranges along the curtain wall, with courts between. */
  protected buildUp() {
    const { lattice, floors, walls: { deep, back, wide }, ringInset: inset } = this;
    const roomsAtTop = this.topology.places.filter(({ kind, floor }) => kind === 'destinationRoom' && floor === floors).length;
    // Many routes need more space on each floor, or they spill out of the keep over long bridges.
    const paths = this.topology.paths.length;
    const hasArches = this.request.grand.greatArches > 0;
    const isCrowded = paths >= CROWDED_PATHS && !hasArches;
    const area = 26 + (isCrowded ? 18 : 9) * paths + 9 * roomsAtTop;
    const [a, b] = [lattice.a(this.crown), lattice.b(this.crown)];
    const keep: Rect = { a0: a - 1 - this.topReach, a1: a + 1 + this.topReach, b0: b - 2, b1: b + 2 };
    // Arches need open ground to span, so then the ranges are shallow.
    const depth = () => (hasArches ? 1 : this.between(2, 3));
    const left = depth();
    const sideDepths = [left, this.mirrored ? left : depth()];
    // The keep leaves a court at least one cell wide between itself and the ranges, and two before the gate hall.
    const limits: Rect = { a0: -deep + this.hallDeep + 2, a1: back - 1 - inset, b0: -wide + inset + sideDepths[0] + 2, b1: wide - inset - sideDepths[1] - 2 };
    const { channel } = this.request;
    if (channel && !channel.keepOnBridge) limits.a0 = Math.max(limits.a0, CHANNEL_REACH + 1);
    // A keep on a bridge stands with a foot on each bank.
    if (channel?.keepOnBridge) [keep.a0, keep.a1] = [Math.min(keep.a0, -CHANNEL_REACH - 1), Math.max(keep.a1, CHANNEL_REACH + 1)];
    // A crowded keep may grow over the ranges on either side, and leaves only the courts before it.
    if (isCrowded) [limits.a0, limits.b0, limits.b1] = [limits.a0 + (channel ? 0 : 1), 1 + inset - wide, wide - inset - 1];
    const grow = [
      () => { keep.a0 = Math.max(keep.a0 - 1, limits.a0); },
      () => { keep.a1 = Math.min(keep.a1 + 1, limits.a1); },
      () => { keep.b0 = Math.max(keep.b0 - 1, limits.b0); if (this.mirrored) keep.b1 = -keep.b0; },
      () => { keep.b1 = Math.min(keep.b1 + 1, limits.b1); if (this.mirrored) keep.b0 = -keep.b1; },
    ];
    for (let i = 0; i < 40 && (keep.a1 - keep.a0 + 1) * (keep.b1 - keep.b0 + 1) < area; i++) this.pick(grow)();
    if (this.request.grand.scales > 1) this.buildScaledKeep();
    else this.buildUpTo(keep, floors);
    this.addToCore(keep);
    this.addToCore({ a0: -deep, a1: keep.a0, b0: -this.hallHalfWidth, b1: this.hallHalfWidth });
    const step = this.between(1, 2);
    if (floors >= 4 && this.request.grand.scales < 2) {
      this.buildUpTo({
        a0: Math.max(keep.a0 - step, limits.a0), a1: Math.min(keep.a1 + step, limits.a1),
        b0: Math.max(keep.b0 - step, limits.b0), b1: Math.min(keep.b1 + step, limits.b1),
      }, floors - 1);
    }

    this.buildRanges(sideDepths);
    if (channel && !channel.keepOnBridge) this.buildGreatBridge(keep);
  }

  /** The great bridge from the gatehouse to a keep on the far bank: several rooms wide, and as many floors high as will do. */
  private buildGreatBridge(keep: Rect) {
    const { floors, walls: { deep, wide }, request: { channel }, topology: { paths } } = this;
    const lowest = channel!.lowest;
    const halfWidth = Math.min(paths.length >= CROWDED_PATHS ? 3 : this.between(1, 2), Math.floor(wide / 2));
    const middle = this.mirrored ? 0 : Math.min(keep.b1 - halfWidth, Math.max(keep.b0 + halfWidth, this.between(-3, 3)));
    const height = this.between(Math.min(floors, Math.max(lowest + 1, Math.ceil(floors / 2))), Math.max(lowest + 1, floors - 1));
    this.buildUpTo({ a0: -deep + this.hallDeep, a1: keep.a0, b0: middle - halfWidth, b1: middle + halfWidth }, Math.min(floors, height));
  }

  /** Great towers, halls and arches. */
  protected placeGrandThings() {
    const { building, lattice, walls, region, request: { grand, rng } } = this;
    placeGrandThings({
      building, lattice, walls, region, recipe: grand, rng, copies: this.copies,
      mayHold: (cells) => cells.every((cell) => this.onSide(cell, this.pathSide)) && building.isApart(cells),
      isKeptClear: (floor, cell) => floor <= this.floors && this.keepClear[floor].has(cell),
    });
  }

  /** How many images there are of anything off the mirror lines, itself included. */
  protected get copies(): number {
    return this.mirrored ? 2 : 1;
  }

  /** How far inside the outer wall the inner one stands, if there are two. */
  protected get ringInset(): number {
    return this.walls.ringInset;
  }

  /** The lower ranges along the curtain wall: on the left, on the right and behind. */
  protected buildRanges(sideDepths: readonly number[]) {
    const { building, floors, walls: { deep, back, wide, isStraight } } = this;
    const walk = this.walkFloor;
    const rangeHeight = () => (this.request.hasFreeWings ? Math.min(floors, walk) : Math.min(floors, Math.max(walk, Math.round(floors * (0.35 + 0.3 * this.request.rng())))));
    const sideHeights = [rangeHeight(), rangeHeight()];
    if (isStraight) {
      this.buildUpTo({ a0: -deep, a1: back, b0: -wide, b1: -wide + sideDepths[0] }, sideHeights[0]);
      this.buildUpTo({ a0: -deep, a1: back, b0: wide - sideDepths[1], b1: wide }, sideHeights[1]);
      this.buildUpTo({ a0: back - 2, a1: back, b0: -wide, b1: wide }, rangeHeight());
      return;
    }
    // Along a wall that is not straight, by how far in from it a cell is.
    const heights = [sideHeights[0], sideHeights[this.mirrored ? 0 : 1], rangeHeight()];
    for (const cell of this.region) {
      const side = this.sideOf(cell);
      if (side !== null && this.walls.depth[cell] <= this.ringInset + 1 + [...sideDepths, 2][side]) building.buildUnder([cell], heights[side]);
    }
  }

  /** Which range of a wall that is not straight a cell would be in: 0 on the left, 1 on the right, 2 behind, or none before. */
  protected sideOf(cell: number): 0 | 1 | 2 | null {
    const [a, b] = [this.lattice.a(cell), this.lattice.b(cell)];
    if (a > Math.abs(b)) return 2;
    return a < -Math.abs(b) - 2 ? null : b < 0 ? 0 : 1;
  }

  // Putting rooms on cells.

  /** The cells a shape covers at an anchor, or null if it cannot stand there. */
  protected fit(shape: Shape, a: number, b: number, floor: number, floorsHigh: number, besideHalls = false): number[] | null {
    const { building, lattice } = this;
    const cells: number[] = [];
    for (const [da, db] of shape.cells) {
      const cell = lattice.at(a + da, b + db);
      for (let f = floor; f < floor + floorsHigh; f++) {
        if (f > this.floors || !building.isFree(f, cell) || building.curtain[cell] || (!besideHalls && this.keepClear[f].has(cell))) return null;
      }
      cells.push(cell);
    }
    for (const [da, db] of shape.octagons ?? []) if (!building.canBeOctagon(lattice.at(a + da, b + db))) return null;
    return cells;
  }

  protected put(shape: Shape, cells: number[], anchor: number, kind: 'topRoom' | 'destinationRoom' | 'corridor', floor: number, floorsHigh: number, place: string): number {
    const { building, lattice } = this;
    const [a, b] = [lattice.a(anchor), lattice.b(anchor)];
    for (const [da, db] of shape.octagons ?? []) building.addOctagon(lattice.at(a + da, b + db));
    const room = building.addRoom(kind, floor, cells, { floorsHigh, place });
    building.openInside(cells, floor);
    building.buildUnder(cells, floor + floorsHigh - 1);
    this.placeRooms.set(place, room);
    return room;
  }

  /** How many corridors a room needs beside it. */
  protected corridorsAt(room: number): number {
    const { place, kind } = this.building.rooms[room];
    if (kind === 'stairTower' || kind === 'straightStair' || place === 'entrance' || place === 'top-room') return 0;
    // The cell before a stair's door has one, unless it is a waypoint between two stairs, whose other end has it too.
    if (place === null || this.kindOf(place) === 'waypoint') return 1;
    const count = this.topology.connections.filter(({ from, to }) => from === place || to === place).length;
    // From a stairwell's landing the path goes on by its own flights.
    return this.isLanding(room) ? Math.max(0, count - 2) : count;
  }

  private isLanding(room: number): boolean {
    const { floor, cells } = this.building.rooms[room];
    return this.building.stairwells.some(({ from, to, landings }) => floor > from && floor < to && landings[floor - from] === cells[0]);
  }

  /** Whether these cells can be taken with space left for the corridors that they, and what stands beside them, need. */
  protected leavesSpace(cells: readonly number[], floor: number, corridors: number): boolean {
    const { building, lattice } = this;
    const taken = new Set(building.withImages(cells));
    const spaces = (group: readonly number[]) => new Set(group.flatMap((cell) => lattice.neighbours[cell].filter((n) =>
      n >= 0 && building.isFree(floor, n) && !taken.has(n) && !(building.curtain[n] && !building.isWallWalk(floor, n))))).size;
    if (spaces(cells) < corridors) return false;
    const beside = new Set(cells.flatMap((cell) => lattice.neighbours[cell].map((n) => (n >= 0 ? building.owner[floor][n] : -1))));
    return [...beside].every((room) => room < 0 || spaces(building.rooms[room].cells) >= this.corridorsAt(room));
  }

  /** How many other rooms' cells are right beside these. Corridors need the space between. */
  protected crowding(cells: readonly number[], floor: number): number {
    const owner = this.building.owner[floor];
    let count = 0;
    for (const cell of cells) for (const n of this.lattice.neighbours[cell]) if (n >= 0 && owner[n] >= 0 && !cells.includes(n)) count++;
    return count;
  }

  protected shapesFor(place: string): { wanted: readonly Shape[]; small: readonly Shape[] } {
    return this.side.get(place) === 'line' ? { wanted: LINE_SHAPES, small: SMALL_LINE_SHAPES } : { wanted: ROOM_SHAPES, small: SMALL_SHAPES };
  }

  protected isAnchor(cell: number, side: Side): boolean {
    return this.onSide(cell, side);
  }

  /** Whether a place's room may have these cells, as far as symmetry goes. */
  protected mayStand(place: string, cells: readonly number[]): boolean {
    return this.side.get(place) !== 'half' || cells.every((cell) => this.onSide(cell, 'half'));
  }

  /** Puts a place's room as near as it can to a target, and a short walk from what it is joined to. */
  protected placeNear(place: string, target: readonly [number, number], walks: readonly Float64Array[] = [], allowed: (cell: number) => boolean = () => true) {
    const { building, lattice } = this;
    const floor = this.floorOf.get(place)!;
    const side = this.side.get(place)!;
    // A try before this one may have had a chapel here, which is entered at one end only.
    this.enteredAt.delete(place);
    const purpose = this.stops.get(place);
    if (purpose && this.placeStop(place, purpose, this.fromAbove.has(place), target, walks, allowed)) return;
    const { wanted, small } = this.shapesFor(place);
    const corridors = this.topology.connections.filter(({ from, to }) => from === place || to === place).length;
    let best: { score: number; shape: Shape; cells: number[]; anchor: number; floorsHigh: number } | null = null;
    for (const shape of this.request.cramped ? small : [this.pick(wanted), this.pick(wanted), ...small]) {
      const floorsHigh = shape.cells.length >= 4 && floor < this.floors && this.request.rng() < 0.35 ? 2 : 1;
      for (const anchor of this.region) {
        if (!this.isAnchor(anchor, side)) continue;
        const [a, b] = [lattice.a(anchor), lattice.b(anchor)];
        const cells = this.fit(shape, a, b, floor, floorsHigh);
        if (!cells || !this.mayStand(place, cells)) continue;
        const raised = cells.filter((cell) => !building.isRoomy(floor, cell)).length;
        const walk = walks.reduce((sum, steps) => sum + Math.min(...cells.map((cell) => steps[cell])), 0);
        if (walk === Infinity) continue;
        const score = Math.hypot(a - target[0], b - target[1]) + 0.7 * walk + 3 * this.crowding(cells, floor) + 2.5 * raised + 1.5 * this.request.rng();
        if (best && score >= best.score) continue;
        if (cells.every(allowed) && this.leavesSpace(cells, floor, corridors)) best = { score, shape, cells, anchor, floorsHigh };
      }
      // A smaller shape is only for when the bigger ones fit badly.
      if (best && best.score < 9 + 6 * walks.length) break;
    }
    if (!best) throw new DeadEnd(`no space for ${place}`);
    this.put(best.shape, best.cells, best.anchor, 'destinationRoom', floor, best.floorsHigh, place);
  }

  /** How many walls to the open air a room here would have, wide enough to come in by. What is built later may take one or two of them. */
  private openSides(floor: number, cells: readonly number[]): number {
    const { building, lattice } = this;
    return cells.reduce((sum, cell) => sum + lattice.neighbours[cell].filter((n) => n >= 0 && !cells.includes(n) && !building.octagons.has(cell) && !building.octagons.has(n)
      && (!building.inside[n] || (building.isFree(floor, n) && !building.isRoomy(floor, n) && !building.isWallWalk(floor, n)))).length, 0);
  }

  /**
   * The river before a room on its bank, where a mill's wheel can turn: three cells along the bank and two out, with
   * nothing over them. The room has the floor behind the middle one, two cells deep for the stones and the hoist, and
   * beside it for the hand wheel; and no octagon beside cuts the wall between. The place that costs the least of what
   * was to be built there, and the two cells that are to stay whole squares.
   */
  private openRiverBefore(cells: readonly number[]): { river: number[]; whole: number[] } | null {
    const { building, lattice } = this;
    const own = new Set(cells);
    let best: { river: number[]; whole: number[]; cost: number } | null = null;
    for (const cell of cells) {
      const [a, b] = [lattice.a(cell), lattice.b(cell)];
      // On the gate's side: on the ground there is no way over the river.
      const out = 1;
      if (a !== -CHANNEL_REACH - 1 || !own.has(lattice.at(a - out, b)) || ![b - 1, b + 1].some((beside) => own.has(lattice.at(a, beside)))) continue;
      const river = [1, 2].flatMap((far) => [-1, 0, 1].map((aside) => lattice.at(a + out * far, b + aside)));
      const whole = [cell, lattice.at(a + out, b)];
      if (!building.canStayOpen(river) || !whole.every((one) => building.canStaySquare(one))) continue;
      const cost = river.filter((one) => building.isRoomy(2, one)).length;
      if (!best || cost < best.cost) best = { river, whole, cost };
    }
    return best;
  }

  /**
   * The same for a stop of a critical route: the largest of the shapes for its purpose that has a place near enough. A
   * chapel in a castle that was asked for no route is only a wish: with no place for a good one, this says so, and it is a room like any other.
   */
  private placeStop(place: string, purpose: StopPurpose, isFromAbove: boolean, target: readonly [number, number], walks: readonly Float64Array[], allowed: (cell: number) => boolean): boolean {
    const { building, lattice } = this;
    const isWish = !this.topology.crew;
    if (isWish && this.wishesLeft <= 0) return false;
    const floor = this.floorOf.get(place)!;
    const side = this.side.get(place)!;
    const corridors = this.topology.connections.filter(({ from, to }) => from === place || to === place).length;
    const shapes = STOP_SHAPES[purpose] ?? AMPLE;
    const high = TALL_STOPS.has(purpose) && floor < this.floors ? 2 : 1;
    const feature = FEATURES[this.featureOf.get(place)!];
    // As high as leaves a floor over it, for its arches to carry, and never lower than two storeys; or a tower, right up.
    const rises = feature?.high === Infinity ? [this.floors - floor + 1] : feature?.high === 1 ? [1] : feature ? range(2, feature.high).reverse().filter((storeys) => floor + storeys - 1 < this.floors) : [];
    // Whoever is to look down into a room below stands right by the upper part of it, along two walls' lengths or more.
    const below = building.rooms[this.placeRooms.get(this.looksDownOn.get(place) ?? '') ?? -1];
    const hall = below && below.floorsHigh > 1 ? new Set(below.cells) : null;
    const isBeside = (cells: readonly number[]) => hall !== null && cells.reduce((sum, cell) => sum + lattice.neighbours[cell].filter((n) => hall.has(n)).length, 0) >= 2;
    let best = null as { score: number; shape: Shape; cells: number[]; anchor: number; floorsHigh: number } | null;
    // A grand castle's rooms of state are larger than any other's at first, and once it is cramped as large as any other's are at first.
    const grand = this.request.grand.roomSizes === 'grand' ? GRAND_STOP_SHAPES[purpose] : undefined;
    const wanted = this.request.cramped ? (grand ? shapes : shapes.slice(Math.floor(shapes.length / 2))) : [...(grand ?? []), ...shapes];
    // Where two of the crew cross, whole squares, as many as were asked for: else a room like that of any other stop.
    const squares = this.crossings.get(place);
    const crossing: readonly Shape[] = squares ? [rect(...squares), ...(squares[0] === squares[1] ? [] : [rect(squares[1], squares[0])])] : [];
    // With squares off the ways, which are three across it: the larger the better, and the least of them if there is no more space.
    const roomy = squares && this.asides.has(place) ? ROOMY.filter(({ cells }) => cells.length >= squares[0] * squares[1] + 1) : [];
    const blocks = [...[...new Set(roomy.map(({ cells }) => cells.length >= 15))].map((isLarge) => roomy.filter(({ cells }) => cells.length >= 15 === isLarge)), crossing];
    const cookedIn = purpose === 'great hall' ? this.topology.places.find(({ id, floor: on }) => this.featureOf.get(id) === 'great kitchen' && on === floor - 1)?.id : undefined;
    const kitchen = new Set(cookedIn !== undefined && this.placeRooms.has(cookedIn) ? building.rooms[this.placeRooms.get(cookedIn)!].cells : []);
    const over = (cells: readonly number[]) => cells.filter((cell) => kitchen.has(cell)).length;
    const isMill = this.featureOf.get(place) === 'mill';
    const overWater = (cells: readonly number[]) => cells.filter((cell) => building.channel[cell]).length;
    const isOverWater = this.featureOf.get(place) === 'hall over water';
    const most = Math.max(...(feature?.shapes ?? wanted).map(({ cells }) => cells.length));
    // One storey only if there is nowhere for two, and a small room only if there is nowhere for a larger.
    for (const [group, floorsHigh, least = 0] of [...(kitchen.size ? OVER_KITCHEN.flatMap((some) => [OVER, 2].map((cells) => [some, high, cells] as const)) : []), ...rises.map((storeys) => [feature!.shapes, storeys] as const), ...(squares ? (high > 1 || (this.seenFromAbove.has(place) && floor < this.floors) ? [2, 1] : [1]).flatMap((storeys) => blocks.map((block) => [block, storeys] as const)) : []), ...(high > 1 ? [[wanted, high] as const] : []), ...(isWish ? [] : [[wanted, 1] as const, [LEAST, 1] as const])]) {
      for (const shape of group) {
        const bias = (purpose === 'chapel' ? 1.4 : 0.7) * (most - shape.cells.length);
        for (const anchor of this.region) {
          if (!this.isAnchor(anchor, side)) continue;
          const [a, b] = [lattice.a(anchor), lattice.b(anchor)];
          const near = Math.hypot(a - target[0], b - target[1]);
          if (best && near + bias - 2.5 - (hall ? TO_LOOK_DOWN : 0) - (isOverWater ? WORTH_OF_WATER * shape.cells.length : 0) >= best.score) continue;
          const cells = this.fit(shape, a, b, floor, floorsHigh);
          if (!cells || over(cells) < least || !this.mayStand(place, cells) || (blocks.includes(group) && !cells.every((cell) => building.canStaySquare(cell)))) continue;
          const raised = cells.filter((cell) => !building.isRoomy(floor, cell)).length;
          const walk = walks.reduce((sum, steps) => sum + Math.min(...cells.map((cell) => steps[cell])), 0);
          if (walk === Infinity) continue;
          // What was to stand over the river there is given up for it.
          const river = isMill ? this.openRiverBefore(cells) : null;
          if (isMill && !river || isOverWater && overWater(cells) < OVER_WATER) continue;
          const isByCourt = BY_COURT.has(purpose) && cells.some((cell) => lattice.neighbours[cell].some((n) => n >= 0 && building.isFree(floor, n) && !building.curtain[n] && !building.isRoomy(floor, n)));
          const score = near + bias + 0.7 * walk + 2 * this.crowding(cells, floor) + 1.2 * raised - (isByCourt ? 2.5 : 0) - (isBeside(cells) ? TO_LOOK_DOWN : 0) + (isFromAbove ? 12 * Math.max(0, 3 - this.openSides(floor, cells)) : 0) - (isOverWater ? WORTH_OF_WATER * overWater(cells) : 0) + (river ? river.river.filter((cell) => building.isRoomy(2, cell)).length : 0) + 1.5 * this.request.rng();
          if (best && score >= best.score) continue;
          if (cells.every(allowed) && this.leavesSpace(cells, floor, corridors)) best = { score, shape, cells, anchor, floorsHigh };
        }
      }
      if (best) break;
    }
    if (!best && isWish) {
      this.wishesLeft--;
      return false;
    }
    if (!best) throw new DeadEnd(`no space for the ${purpose}`);
    if (isMill) {
      const { river, whole } = this.openRiverBefore(best.cells)!;
      building.keepOpen(river);
      for (const cell of whole) building.addSquare(cell);
    }
    this.put(best.shape, best.cells, best.anchor, 'destinationRoom', floor, best.floorsHigh, place);
    if (blocks.some((block) => block.includes(best.shape))) for (const cell of best.cells) building.addSquare(cell);
    if (purpose !== 'chapel') return true;
    // West is the end away from the apse, or whichever end of a plain room is nearer to where one comes from.
    const { cells, shape } = best;
    const [as, bs] = [cells.map(lattice.a), cells.map(lattice.b)];
    const long = Math.max(...as) - Math.min(...as) > Math.max(...bs) - Math.min(...bs) ? lattice.a : lattice.b;
    const [first, last] = [Math.min(...cells.map(long)), Math.max(...cells.map(long))];
    const ends = [first, last].map((at) => cells.filter((cell) => long(cell) === at));
    const near = (end: readonly number[]) => Math.min(...end.flatMap((cell) => walks.map((steps) => steps[cell])), Infinity);
    this.enteredAt.set(place, shape.octagons ? ends[ends[0].length === 1 ? 1 : 0] : near(ends[0]) <= near(ends[1]) ? ends[0] : ends[1]);
    return true;
  }

  // The middle path of a mirrored castle. It can only run along the mirror line, so its places stand in a row there.

  protected layOutLinePath(path: number) {
    const { building, lattice, floors, topReach, walls: { deep, back } } = this;
    const hallEnd = -deep + this.hallDeep - 1;
    const last = back - 1 - this.ringInset;
    /** The places in line on each floor, with how deep each is, a corridor cell for each stair's door, and spare cells. */
    const rows = (roomDepth: () => number) => range(1, floors).map((floor) => {
      const items = this.pathPlaces[path][floor].map((id) => ({ id: id as string | null, depth: this.kindOf(id) === 'destinationRoom' ? roomDepth() : 1 }));
      const isDoor = (item?: { id: string | null }) => item !== undefined && item.id !== null && this.kindOf(item.id) === 'waypoint';
      const [needsHead, needsFoot] = [floor > 1, floor < floors];
      if (needsHead && !isDoor(items[0])) items.unshift({ id: null, depth: 1 });
      if (needsFoot && !(isDoor(items.at(-1)) && (items.length > 1 || !needsHead))) items.push({ id: null, depth: 1 });
      return items;
    });
    const hallFloors = building.rooms[this.gateHall].floorsHigh;
    const keepPlaces = this.request.grand.scales > 1 ? new Set(this.keepPlaces()) : null;
    const { channel } = this.request;
    /** With a channel most random rows run into it, so more are tried. */
    const tries = channel ? 1500 : 200;
    for (let attempt = 0; attempt < tries; attempt++) {
      const generous = 1 - attempt / tries;
      const items = rows(() => (this.request.rng() < generous ? this.between(1, 3) : 1));
      const stairs: number[] = [];
      const placed: { id: string | null; from: number; to: number; floor: number }[] = [];
      // Octagons stay octagons on every floor, so no two of them may be side by side, or in the top room's middle.
      const clash = (a: number) => stairs.some((stair) => Math.abs(stair - a) === 1);
      let at = hallEnd;
      let fits = true;
      for (const [i, row] of items.entries()) {
        const floor = i + 1;
        const isTop = floor === floors;
        const ahead = floor % 2 === 1 ? 1 : -1;
        const length = row.reduce((sum, { depth }) => sum + depth, 0);
        const front = Math.min(floor, isTop ? floor : floor + 1) <= hallFloors || this.ringInset > 0 ? hallEnd + 1 : 1 - deep;
        const spares = range(0, Math.round(9 * generous) + 1).filter((spare) => {
          const end = at + ahead * (length + spare + 1 + (isTop ? topReach : 0));
          const reach = isTop ? topReach : 0;
          if (end - reach < front || end + reach > last) return false;
          if (channel && floor < channel.lowest && end >= -CHANNEL_REACH) return false;
          if (!isTop) return !clash(end);
          // The top room's octagons on the line are every other cell of it, its last ones among them.
          return stairs.every((stair) => Math.abs(stair - end) > topReach + 1 || (stair - end - topReach) % 2 === 0);
        });
        if (spares.length === 0) {
          fits = false;
          break;
        }
        const spare = this.pick(spares);
        // The spare cells go in one place: never between a stair and its door.
        const gapAfter = this.between(floor === 1 ? -1 : 0, isTop ? row.length - 1 : row.length - 2);
        if (gapAfter < 0) at += ahead * spare;
        for (const [j, { id, depth }] of row.entries()) {
          const [near, far] = [at + ahead, at + ahead * depth];
          placed.push({ id, from: Math.min(near, far), to: Math.max(near, far), floor });
          at = far + (j === gapAfter ? ahead * spare : 0);
        }
        // The stair, or the middle of the top room.
        at += ahead * (1 + (isTop ? topReach : 0));
        stairs.push(at);
      }
      if (!fits) continue;
      const top = stairs.pop()!;
      if (keepPlaces ? !keepPlaces.has(lattice.at(top, 0)) : !this.mayBeCrown(top)) continue;
      this.setTopRoom(lattice.at(top, 0));
      stairs.forEach((a, i) => {
        const floor = i + 1;
        const cell = lattice.at(a, 0);
        building.addOctagon(cell);
        const door = lattice.at(a - (floor % 2 === 1 ? 1 : -1), 0);
        this.giveStair(path, floor, this.addStair(floor, 'spiral', [cell], cell, door, door));
      });
      for (const { id, from, to, floor } of placed) {
        if (id === null || this.placeRooms.has(id)) continue;
        const isRoom = this.kindOf(id) === 'destinationRoom';
        const shape = isRoom ? rect(to - from + 1, 2, -1) : rect(1, 1);
        const anchor = lattice.at(from, 0);
        const cells = this.fit(shape, from, 0, floor, 1, true);
        if (!cells) throw new DeadEnd(`no space for ${id} on the mirror line`);
        this.put(shape, cells, anchor, isRoom ? 'destinationRoom' : 'corridor', floor, 1, id);
      }
      return;
    }
    throw new DeadEnd('the middle path is too long for the mirror line');
  }

  protected kindOf(id: string) {
    return this.kinds.get(id)!;
  }

  protected get kinds() {
    return (this.kindMap ??= new Map(this.topology.places.map(({ id, kind }) => [id, kind])));
  }

  protected kindMap?: Map<string, string>;

  // Stairs.

  /** The places at a path's climb from this floor: the last on it, and the first on the next. */
  protected climbOf(path: number, floor: number): [string, string] {
    return [this.pathPlaces[path][floor].at(-1)!, this.descentAt(path, floor)?.upper[0] ?? this.pathPlaces[path][floor + 1][0]];
  }

  /** Where a path climbs from this floor, goes down to it again and climbs back, if it does. */
  private descentAt(path: number, floor: number) {
    return this.topology.descents?.find((one) => one.path === path && one.floor === floor);
  }

  /** The ways a path goes on each floor besides its main one, from door to door: those of its descents. */
  private readonly sideLegs = new Map<string, { start: number; end: number; ids: string[]; next: string }[]>();

  /** Puts down a descent's two other stairs, down and up again, and moves the head of the path's climb to the second. */
  private placeDescents(floor: number) {
    for (const path of this.freePaths()) {
      const descent = this.descentAt(path, floor);
      const first = this.stairsFor.get(`${path}/${floor}`);
      if (!descent || !first) continue;
      const { upper, lower } = descent;
      const down = this.pickStair(floor, floor + 1, first.top);
      const again = this.pickStair(floor, floor, down.bottom);
      this.nameStair([lower[0], upper.at(-1)!], down);
      this.nameStair([lower.at(-1)!, this.pathPlaces[path][floor + 1][0]], again);
      this.stairsFor.set(`${path}/${floor}`, { bottom: first.bottom, top: again.top });
      this.sideLegs.set(`${path}/${floor}/upper`, [{ start: first.top, end: down.top, ids: upper, next: lower[0] }]);
      this.sideLegs.set(`${path}/${floor}/lower`, [{ start: down.bottom, end: again.bottom, ids: lower, next: this.pathPlaces[path][floor + 1][0] }]);
    }
  }

  /** A spiral stair up from a floor, a short walk on one of its two floors from where the path is. */
  private pickStair(floor: number, walkOn: number, from: number): StairSite {
    const { building, lattice } = this;
    const walk = this.walkFrom(building.rooms[from].cells, walkOn);
    const canTake = (cell: number) => cell >= 0 && this.onSide(cell, this.pathSide) && !building.curtain[cell]
      && [floor, floor + 1].every((on) => building.isFree(on, cell) && !this.keepClear[on].has(cell));
    const wanted = 3 + 2 * this.request.rng();
    let best: { score: number; cell: number; door: number } | null = null;
    for (const cell of this.region) {
      if (!canTake(cell) || !building.canBeOctagon(cell)) continue;
      for (const door of lattice.neighbours[cell]) {
        if (!canTake(door) || walk[door] === Infinity || walk[door] < 2 || !building.isApart([cell, door])) continue;
        const raised = [cell, door].filter((one) => !building.isRoomy(floor + 1, one)).length;
        const score = Math.abs(walk[door] - wanted) + 3 * raised + 2 * (this.crowding([cell, door], floor) + this.crowding([cell, door], floor + 1))
          - (building.octagons.has(cell) ? 1 : 0) + 4 * this.request.rng();
        if (best && score >= best.score) continue;
        const hasWayOut = [floor, floor + 1].every((on) => this.leavesSpace([cell, door], on, 0)
          && lattice.neighbours[door].some((n) => n !== cell && n >= 0 && building.isFree(on, n) && !building.curtain[n]));
        if (hasWayOut) best = { score, cell, door };
      }
    }
    if (!best) throw new DeadEnd(`no space for a stair down to floor ${floor}`);
    building.addOctagon(best.cell);
    return this.addStair(floor, 'spiral', [best.cell], best.cell, best.door, best.door);
  }

  /** Builds a stair and the corridor cell before each of its doors. `giveStair` says whose it is. */
  protected addStair(floor: number, kind: 'spiral' | 'straight', cells: number[], arrives: number, foot: number, head: number): StairSite {
    const { building } = this;
    const room = building.addRoom(kind === 'spiral' ? 'stairTower' : 'straightStair', floor, cells, { floorsHigh: 2 });
    building.buildUnder(cells, floor + 1);
    building.addStair({ kind, room, floor, cell: arrives });
    if (kind === 'straight') building.open(floor, cells[0], cells[1]);
    const door = (cell: number, on: number) => {
      building.buildUnder([cell], on);
      return building.addRoom('corridor', on, [cell]);
    };
    const site = { room, bottom: door(foot, floor), top: door(head, floor + 1), at: foot };
    building.open(floor, foot, cells[0]);
    building.open(floor + 1, arrives, head);
    return site;
  }

  /**
   * Makes a stair a path's climb from this floor. A waypoint is the foot or head of a stair, so if there is one at
   * either end of the climb, the cell before that door is it.
   */
  protected giveStair(path: number, floor: number, site: StairSite) {
    this.nameStair(this.climbOf(path, floor), site);
    this.stairsFor.set(`${path}/${floor}`, { bottom: site.bottom, top: site.top });
  }

  private nameStair([from, to]: readonly [string, string], { room, bottom, top }: StairSite) {
    const { building } = this;
    const connection = { from, to };
    building.nameRoom(room, { place: null, connection });
    for (const [door, place] of [[bottom, from], [top, to]] as const) {
      if (this.kindOf(place) === 'waypoint' && !this.placeRooms.has(place)) {
        building.nameRoom(door, { place, connection: null });
        this.placeRooms.set(place, door);
      } else {
        building.nameRoom(door, { place: null, connection });
      }
    }
  }

  /** Chooses the stairs up from a floor, one for each path off the mirror line. */
  protected chooseStairs(floor: number) {
    const { building, lattice } = this;
    const side = this.pathSide;
    const free = (cell: number, floors: number[]) => this.onSide(cell, side) && !building.curtain[cell]
      && floors.every((floor) => building.isFree(floor, cell) && !this.keepClear[floor].has(cell));
    /** The most junctions and waypoints that any path has to fit in on a floor. */
    const most = (floor: number) => Math.max(...this.freePaths().map((path) => this.pathPlaces[path][floor].length));
    const [mostHere, mostAtTop] = [most(floor), most(this.floors)];
    this.placeStairwells(floor);
    {
      const sites = new Map<number, StairSite>();
      for (const path of this.shuffled(this.freePaths().filter((one) => !this.stairsFor.has(`${one}/${floor}`)))) {
        const start = building.rooms[floor === 1 ? this.gateHall : this.stairsFor.get(`${path}/${floor - 1}`)!.top].cells[0];
        const walkUp = this.walkFrom(floor === 1 ? building.rooms[this.gateHall].cells : [start], floor);
        const walkOn = floor + 1 === this.floors ? this.walkFrom(building.rooms[this.topRoom].cells, this.floors) : null;
        const others = building.withImages([...[...sites.values()].map((site) => site.at), ...building.stairwells.flatMap(({ cells, from, to }) => (from <= floor && to > floor ? [cells[4]] : []))]);
        const crew = this.crewOn(path, floor);
        // Where one of the crew only goes up, the next stair is near. A stop needs some space between the two.
        const wanted = crew && floor > crew.from && floor < crew.to ? 2 + this.pathPlaces[path][floor].filter((id) => this.stops.has(id)).reduce((sum, id) => sum + (this.crossings.has(id) ? 2 : 4), 0) + this.request.rng() * 2 : Math.max(5 + this.request.rng() * 8, 1.5 * mostHere);
        const straight = this.request.rng() < 0.25;
        let best: { score: number; add: () => StairSite } | null = null;
        const consider = (cells: number[], arrives: number, foot: number, head: number, kind: 'spiral' | 'straight') => {
          const [up, on] = [walkUp[foot], walkOn ? walkOn[head] : 0];
          if (up === Infinity || on === Infinity || up <= mostHere || on <= (walkOn ? mostAtTop : -1)) return;
          // A door behind other stairs would send its corridor all the way round them.
          const detour = Math.max(0, up - this.straightWalk(floor, start, foot)) + (walkOn ? Math.max(0, on - this.apart(this.crown, head)) : 0);
          const huddle = [...others, ...building.withImages([foot]).slice(1)].reduce((sum, other) => sum + Math.max(0, 5 - this.apart(other, foot)), 0);
          const all = [...cells, foot, head];
          if (!building.isApart([...new Set(all)])) return;
          const luck = 4 * this.request.rng();
          // The rest takes longer to work out, and can make it no better than this: a tower's place counts for 5 at most.
          if (best && 0.6 * Math.abs(up - wanted) + 1.2 * detour + 1.5 * huddle + luck - 5.01 > best.score) return;
          // Where all the paths come together, each has a sector of its own to go out through.
          const sector = [...(floor === 1 ? [this.gateMiddle()] : []), ...(walkOn ? [this.crown] : [])].reduce((sum, middle) =>
            sum + others.reduce((worst, other) => Math.max(worst, 0.4 - this.turnBetween(middle, other, foot)), 0), 0);
          const raised = all.filter((cell) => !building.isRoomy(floor + 1, cell)).length;
          // A stair tower likes an outside corner, and to stand on another stair's tower.
          const exposed = lattice.neighbours[cells[0]].filter((n) => n < 0 || building.height[n] < floor + 1).length;
          const score = 0.6 * Math.abs(up - wanted) + 1.2 * detour + 1.5 * huddle + 15 * sector + 6 * raised - (kind === 'spiral' ? 1.5 * Math.min(exposed, 2) + (building.octagons.has(cells[0]) ? 2 : 0) : 0)
            + 2 * (this.crowding(cells, floor) + this.crowding(cells, floor + 1) + this.crowding([foot], floor) + this.crowding([head], floor + 1)) + luck;
          if (best && score >= best.score) return;
          const takes = (on: number, door: number) => this.leavesSpace([...cells, door], on, 0) && lattice.neighbours[door].some((n) =>
            !cells.includes(n) && building.isFree(on, n) && !building.curtain[n]);
          if (!takes(floor, foot) || !takes(floor + 1, head)) return;
          best = { score, add: () => {
            if (kind === 'spiral') building.addOctagon(cells[0]);
            else for (const cell of cells) building.addSquare(cell);
            return this.addStair(floor, kind, cells, arrives, foot, head);
          } };
        };
        for (const kind of straight ? (['straight', 'spiral'] as const) : (['spiral'] as const)) {
          for (const cell of this.region) {
            if (!free(cell, [floor, floor + 1])) continue;
            if (kind === 'spiral' && !building.canBeOctagon(cell)) continue;
            for (const [da, db] of DIRECTIONS) {
              const step = (n: number) => lattice.at(lattice.a(cell) + n * da, lattice.b(cell) + n * db);
              if (kind === 'spiral') {
                if (free(step(1), [floor, floor + 1])) consider([cell], cell, step(1), step(1), kind);
              } else if (free(step(1), [floor, floor + 1]) && free(step(-1), [floor]) && free(step(2), [floor + 1])
                && building.canStaySquare(cell) && building.canStaySquare(step(1))) {
                consider([cell, step(1)], step(1), step(-1), step(2), kind);
              }
            }
          }
          if (best) break;
        }
        if (!best) throw new DeadEnd(`no space for a stair up from floor ${floor}`);
        sites.set(path, (best as { add: () => StairSite }).add());
      }
      this.dealStairs(floor, sites);
    }
    this.placeDescents(floor);
  }

  /** Puts down the open stairwells that start on this floor. Each is all of its path's stairs up to its highest landing. */
  protected placeStairwells(floor: number) {
    for (const climb of this.topology.stairwells ?? []) if (climb.from === floor) this.placeStairwell(climb);
  }

  private placeStairwell({ path, from, to }: { path: number; from: number; to: number }) {
    const { building, lattice } = this;
    const floors = range(from, to);
    const isMagic = this.request.grand.magic >= FREE_STAIRWELLS;
    const start = building.rooms[from === 1 ? this.gateHall : this.stairsFor.get(`${path}/${from - 1}`)!.top].cells;
    const walkUp = this.walkFrom(start, from);
    const walkOn = to === this.floors ? this.walkFrom(building.rooms[this.topRoom].cells, to) : null;
    const canTake = (cell: number) => cell >= 0 && this.onSide(cell, this.pathSide) && !building.curtain[cell] && this.walls.bailey[cell] === 0
      && building.spanFrom[cell] === 0 && building.canStaySquare(cell) && floors.every((on) => building.isFree(on, cell) && !this.keepClear[on].has(cell));
    /** The free cell outside the block that a landing is best left by, and how far it is to there. */
    const wayTo = (landing: number, block: readonly number[], steps: Float64Array | null, on: number) => {
      const out = lattice.neighbours[landing].filter((n) => n >= 0 && !block.includes(n) && this.usable(on, this.pathSide)(n));
      return out.length === 0 ? Infinity : steps ? Math.min(...out.map((n) => steps[n])) : 0;
    };
    let best: { score: number; ring: number[]; middle: number; first: number; turn: 1 | -1; isOpen: boolean } | null = null;
    for (const middle of this.region) {
      if (!canTake(middle)) continue;
      const ring = STAIRWELL_RING.map(([a, b]) => lattice.at(lattice.a(middle) + a, lattice.b(middle) + b));
      if (!ring.every(canTake) || !building.isApart([middle, ...ring])) continue;
      const block = [middle, ...ring];
      const built = block.reduce((sum, cell) => sum + Math.min(to, building.height[cell]), 0) / (9 * to);
      for (const first of [0, 2, 4, 6]) {
        const landingOn = (on: number) => ring[(first + 4 * (on - from)) % 8];
        const ways = floors.map((on) => wayTo(landingOn(on), block, on === from ? walkUp : on === to ? walkOn : null, on));
        if (ways.some((steps) => steps === Infinity) || ways[0] <= this.pathPlaces[path][from].length) continue;
        if (walkOn && ways.at(-1)! <= this.pathPlaces[path][to].length) continue;
        const apart = building.stairwells.reduce((sum, { cells }) => sum + Math.max(0, 7 - this.apart(cells[4], middle)), 0);
        const score = 0.5 * Math.abs(ways[0] - 6) + (walkOn ? 0.3 * ways.at(-1)! : 0) + apart + (isMagic ? 9 * built : 4 * (1 - built)) + 4 * this.request.rng();
        if (!best || score < best.score) best = { score, ring, middle, first, turn: 1, isOpen: isMagic && built < 0.25 };
      }
    }
    if (!best) throw new DeadEnd('no space for an open stairwell');
    const { ring, middle, first, isOpen } = best;
    const turn = this.request.rng() < 0.5 ? 1 : -1;
    const block = [ring[0], ring[1], ring[2], ring[7], middle, ring[3], ring[6], ring[5], ring[4]];
    for (const cell of block) building.addSquare(cell);
    if (!isOpen) building.buildUnder(block, to);
    const landings = floors.map((on) => ring[(first + 4 * (on - from)) % 8]);
    const doors = floors.map((on, i) => building.addRoom(isOpen && on > 1 ? 'bridge' : 'corridor', on, [landings[i]]));
    const rooms = floors.map((on, i) => building.addRoom('stairwell', on, block.filter((cell) => cell !== landings[i])));
    floors.forEach((on, i) => {
      const place = i === 0 ? this.pathPlaces[path][on].at(-1)! : this.pathPlaces[path][on][0];
      const climb = i === floors.length - 1 ? null : { from: this.climbOf(path, on)[0], to: this.climbOf(path, on)[1] };
      const before = i === 0 ? null : { from: this.climbOf(path, on - 1)[0], to: this.climbOf(path, on - 1)[1] };
      building.nameRoom(rooms[i], { place: null, connection: climb ?? before });
      const isBetween = i > 0 && climb !== null;
      if ((isBetween || this.kindOf(place) === 'waypoint') && !this.placeRooms.has(place)) {
        building.nameRoom(doors[i], { place, connection: null });
        this.placeRooms.set(place, doors[i]);
      } else {
        building.nameRoom(doors[i], { place: null, connection: climb ?? before });
      }
      if (climb === null) return;
      const at = ring.indexOf(landings[i]);
      building.addStair({ kind: 'flight', room: rooms[i], floor: on, cell: landings[i], arrives: landings[i + 1], over: [1, 2, 3].map((step) => ring[(at + turn * step + 8) % 8]) });
      this.stairsFor.set(`${path}/${on}`, { bottom: doors[i], top: doors[i + 1] });
    });
    building.addStairwell({ cells: block, from, to, landings, rooms, isMagic: isOpen });
  }

  /**
   * Gives the stairs up from a floor to the paths. All the paths leave the gate hall, and all reach the top room, so
   * on those floors they must stand round it in their own order, or a link between two would shut another in. On other
   * floors any order will do, and the least tangled of a few is taken.
   */
  protected dealStairs(floor: number, sites: Map<number, StairSite>) {
    const { lattice } = this;
    const paths = [...sites.keys()].sort((x, y) => x - y);
    if (paths.length === 0 && this.topology.stairwells) return;
    const stairs = paths.map((path) => sites.get(path)!);
    const ringRound = (a: number, b: number) => {
      const turn = ({ at }: StairSite) => Math.atan2(lattice.b(at) - b, lattice.a(at) - a);
      return stairs.slice().sort((x, y) => turn(x) - turn(y));
    };
    let orders: StairSite[][];
    if (floor === 1) {
      orders = [ringRound(-this.walls.deep, 0)];
    } else if (floor < this.floors - 1) {
      orders = Array.from({ length: 40 }, () => this.shuffled(stairs.slice()));
    } else if (this.mirrored) {
      // From behind the top room to before it. The innermost path goes beside the middle one, which comes from there.
      const ring = ringRound(lattice.a(this.crown), 0);
      const line = this.linePath();
      const middleInFront = line === null ? this.request.rng() < 0.5 : floor % 2 === 0;
      orders = [middleInFront ? ring : ring.reverse()];
    } else {
      // Any turn of the ring will do, either way round.
      const ring = ringRound(lattice.a(this.crown), lattice.b(this.crown));
      orders = ring.flatMap((_, i) => {
        const turned = [...ring.slice(i), ...ring.slice(0, i)];
        return [turned, turned.slice().reverse()];
      });
    }
    const scored = orders.map((order) => ({ order, score: floor === 1 ? 0 : this.tangle(floor, paths, order) + 4 * this.request.rng() }));
    const { order } = scored.reduce((least, one) => (one.score < least.score ? one : least));
    if (floor > 1 && floor < this.floors - 1) this.untangle(floor, paths, order);
    paths.forEach((path, i) => this.giveStair(path, floor, order[i]));
  }

  /** Swaps pairs of stairs for as long as that makes a floor's corridors less awkward. */
  protected untangle(floor: number, paths: number[], order: StairSite[]) {
    let score = this.tangle(floor, paths, order);
    for (let improved = true; improved;) {
      improved = false;
      for (let i = 0; i < order.length; i++) {
        for (let j = i + 1; j < order.length; j++) {
          [order[i], order[j]] = [order[j], order[i]];
          const swapped = this.tangle(floor, paths, order);
          if (swapped < score) [score, improved] = [swapped, true];
          else [order[i], order[j]] = [order[j], order[i]];
        }
      }
    }
  }

  /** How awkward a floor's corridors would be: how many cross as straight lines, and how far apart linked paths are. */
  protected tangle(floor: number, paths: number[], order: StairSite[]): number {
    const { lattice } = this;
    const lines = paths.map((path, i): [number, number] => [this.building.rooms[this.stairsFor.get(`${path}/${floor - 1}`)!.top].cells[0], order[i].at]);
    const turn = (p: number, q: number, r: number) =>
      Math.sign((lattice.a(q) - lattice.a(p)) * (lattice.b(r) - lattice.b(p)) - (lattice.b(q) - lattice.b(p)) * (lattice.a(r) - lattice.a(p)));
    let sum = 0;
    lines.forEach(([p, q], i) => {
      for (const [r, s] of lines.slice(i + 1)) if (turn(p, q, r) !== turn(p, q, s) && turn(r, s, p) !== turn(r, s, q)) sum += 6;
      const crew = this.crewOn(paths[i], floor);
      if (crew && floor > crew.from) sum += this.apart(p, q);
      if (i + 1 < lines.length && this.linked.has(`${paths[i]}/${floor}`)) {
        sum += Math.min(...lines[i].flatMap((one) => lines[i + 1].map((other) => this.apart(one, other))));
      }
    });
    return sum;
  }

  /** The gaps between neighbouring paths, as `path/floor`, that a link or a room joins across. */
  protected readonly linked = new Set<string>();

  protected findLinks() {
    const { connections, paths } = this.topology;
    const pathOf = new Map(paths.flatMap((path, i) => path.slice(1, -1).map((id) => [id, i] as const)));
    const beside = new Map<string, number[]>();
    for (const { from, to } of connections) {
      const ends = [pathOf.get(from), pathOf.get(to)];
      if (ends[0] !== undefined && ends[1] !== undefined && ends[0] !== ends[1]) this.linked.add(`${Math.min(ends[0], ends[1])}/${this.floorOf.get(from)}`);
      for (const [id, end] of [[from, ends[1]], [to, ends[0]]] as const) if (!pathOf.has(id) && end !== undefined) beside.set(id, [...(beside.get(id) ?? []), end]);
    }
    for (const [id, ends] of beside) if (ends.length > 1 && id !== 'entrance' && id !== 'top-room') this.linked.add(`${Math.min(...ends)}/${this.floorOf.get(id)}`);
  }

  /** How many steps apart two cells are. */
  protected apart(one: number, other: number): number {
    return Math.abs(this.lattice.a(one) - this.lattice.a(other)) + Math.abs(this.lattice.b(one) - this.lattice.b(other));
  }

  /** How far a stair's foot is from where its path comes onto the floor, as the crow flies. */
  protected straightWalk(_floor: number, start: number, foot: number): number {
    return this.apart(start, foot);
  }

  protected gateMiddle(): number {
    return this.lattice.at(-this.walls.deep, 0);
  }

  /** The angle between two cells as seen from a third, from 0 to π. */
  protected turnBetween(from: number, one: number, other: number): number {
    const { lattice } = this;
    const angle = (cell: number) => Math.atan2(lattice.b(cell) - lattice.b(from), lattice.a(cell) - lattice.a(from));
    const turn = Math.abs(angle(one) - angle(other));
    return Math.min(turn, 2 * Math.PI - turn);
  }

  /** How many steps it is to each cell of a floor over free cells. */
  protected walkFrom(cells: readonly number[], floor: number): Float64Array {
    const steps = new Float64Array(this.lattice.count).fill(Infinity);
    const queue = [...cells];
    for (const cell of cells) steps[cell] = 0;
    const usable = this.usable(floor, 'all');
    for (const cell of queue) {
      for (const n of this.lattice.neighbours[cell]) {
        if (n < 0 || steps[n] < Infinity || !usable(n)) continue;
        steps[n] = steps[cell] + 1;
        queue.push(n);
      }
    }
    return steps;
  }

  protected shuffled<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = this.below(i + 1);
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }

  // Rooms and junctions.

  protected middleOf(room: number): [number, number] {
    const { cells } = this.building.rooms[room];
    const mean = (of: (cell: number) => number) => cells.reduce((sum, cell) => sum + of(cell), 0) / cells.length;
    return [mean(this.lattice.a), mean(this.lattice.b)];
  }

  /**
   * Lays out this floor and those above it: the stairs up from it, then its rooms and corridors, then the next floor.
   * If the floors above cannot be finished, this one is laid out again.
   */
  protected layOutFrom(floor: number) {
    if (floor > this.floors) return;
    this.retry(STEP_ATTEMPTS, () => {
      if (this.stepsLeft-- <= 0) throw new DeadEnd('too many steps back');
      if (this.topology.stairwells || this.request.grand.scales > 1) this.request.effort.left -= 40;
      if (floor < this.floors) this.chooseStairs(floor);
      this.layOutFloor(floor);
      this.layOutFrom(floor + 1);
    });
  }

  /** Rooms and corridors for one floor. */
  protected layOutFloor(floor: number) {
    this.retry(FLOOR_ATTEMPTS, () => {
      const stretches = this.findStretches(floor);
      if (!this.canLink(floor, stretches)) throw new DeadEnd(`linked corridors of floor ${floor} are shut off from each other`);
      this.retry(HANGING_ATTEMPTS, () => this.hangOnPaths(floor, stretches.map((stretch) => ({ ...stretch, at: stretch.at.slice() }))));
    });
  }

  /** The level connections of a floor that are no step of a path: links between paths, and ways to rooms beside them. */
  protected hungOn(floor: number) {
    const { connections, paths } = this.topology;
    this.pathSteps ??= new Set(paths.flatMap((path) => path.slice(1).map((to, i) => `${path[i]} ${to}`)));
    return connections.filter(({ from, to, kind }) => kind === 'level' && this.floorOf.get(from) === floor && !this.pathSteps!.has(`${from} ${to}`));
  }

  protected pathSteps?: Set<string>;

  /** Whether the corridors that links are to join can still be reached from each other: a quick look before trying. */
  protected canLink(floor: number, stretches: readonly Stretch[]): boolean {
    const cellsOf = (id: string) => {
      const { own, motion } = this.locate(id);
      const cells = stretches.find(({ ids }) => ids.includes(own))?.cells ?? this.building.rooms[this.placeRooms.get(own) ?? -1]?.cells;
      return motion === 0 ? cells : cells?.map((cell) => this.building.image(motion, cell));
    };
    return this.hungOn(floor).every(({ from, to }) => {
      const [ones, others] = [cellsOf(from), cellsOf(to)];
      if (!ones || !others || ones === others) return true;
      const steps = this.walkFrom(ones, floor);
      return others.some((cell) => steps[cell] === 0 || this.lattice.neighbours[cell].some((n) => n >= 0 && steps[n] < Infinity));
    });
  }

  /** Does something, and if it reaches a dead end, undoes it and tries other choices, a few times. */
  protected retry(attempts: number, act: () => void) {
    const undo = this.building.remember();
    const [placed, stairs] = [new Map(this.placeRooms), new Map(this.stairsFor)];
    for (let attempt = 1; ; attempt++) {
      try {
        act();
        return;
      } catch (error) {
        if (!(error instanceof DeadEnd) || attempt === attempts) throw error;
        undo();
        this.placeRooms.clear();
        this.stairsFor.clear();
        for (const [id, room] of placed) this.placeRooms.set(id, room);
        for (const [key, ends] of stairs) this.stairsFor.set(key, ends);
      }
    }
  }

  /** Hangs links and rooms on a floor's corridors, then divides the corridors at the junctions this needed. */
  protected hangOnPaths(floor: number, stretches: Stretch[]) {
    const junctions = new Map<string, { stretch: Stretch; index: number }>();
    for (const stretch of stretches) stretch.ids.forEach((id, index) => junctions.set(id, { stretch, index }));

    /** The cells a place could still be: its room's, or those of its corridor between the junctions already chosen. */
    const ownCandidates = (id: string): number[] => {
      const room = this.placeRooms.get(id);
      if (room !== undefined) return this.enteredAt.get(id) ?? this.building.rooms[room].cells;
      const { stretch: { cells, at }, index } = junctions.get(id)!;
      const chosen = at[index];
      if (chosen !== null) return [cells[chosen]];
      let [first, last] = [index, cells.length - at.length + index];
      at.forEach((position, i) => {
        if (position === null) return;
        if (i < index) first = Math.max(first, position + index - i);
        else last = Math.min(last, position + index - i);
      });
      return cells.slice(first, last + 1);
    };
    /** The cells of the one that is laid out, or their images. */
    const moved = (id: string, cellsOf: (own: string) => number[]) => {
      const { own, motion } = this.locate(id);
      return motion === 0 ? cellsOf(own) : cellsOf(own).map((cell) => this.building.image(motion, cell));
    };
    const candidates = (id: string) => moved(id, ownCandidates);
    /** How many ways a junction is still to have, and the chosen junctions that keep cells beside them for theirs. */
    const owed = new Map<string, number>();
    const keeps = new Map<number, string>();
    const settle = (id: string, cell: number) => {
      const { own } = this.locate(id);
      const junction = junctions.get(own);
      const images = building.withImages([cell]);
      if (junction) junction.stretch.at[junction.index] = junction.stretch.cells.findIndex((one) => images.includes(one));
      owed.set(own, owed.get(own)! - 1);
      for (const image of images) {
        if (owed.get(own)! > 0) keeps.set(image, own);
        else keeps.delete(image);
      }
    };
    const { building, lattice: { neighbours } } = this;
    const freeBeside = (cell: number) => neighbours[cell].filter((n) => n >= 0 && this.usable(floor, 'all')(n)).length;
    /**
     * Whether the junctions of a corridor can all still have cells, in order, with a free cell beside each for every
     * way it is to have. One of them may be tried at a position.
     */
    const leavesPlaces = ({ ids, cells, at }: Stretch, tried = -1, position = -1): boolean => {
      let next = 0;
      return ids.every((id, i) => {
        const chosen = i === tried ? position : at[i];
        if (chosen !== null) {
          if (chosen < next) return false;
          next = chosen + 1;
          return true;
        }
        while (next < cells.length && freeBeside(cells[next]) < (owed.get(id) ?? 0)) next++;
        return next++ < cells.length;
      });
    };
    /** The candidates with a free cell beside them for every way still to come, that leave the others theirs. */
    const ownRoomy = (id: string) => {
      const cells = ownCandidates(id);
      if (building.owner[floor][cells[0]] !== TAKEN) return cells;
      const { stretch, index } = junctions.get(id)!;
      const fit = cells.filter((cell) => freeBeside(cell) >= owed.get(id)! && leavesPlaces(stretch, index, stretch.cells.indexOf(cell)));
      return fit.length > 0 ? fit : cells;
    };
    const roomy = (id: string) => moved(id, ownRoomy);
    const isKept = (cell: number, ...by: string[]) => neighbours[cell].some((n) => keeps.has(n) && !by.some((id) => this.locate(id).own === keeps.get(n)));

    // What hangs on the paths: links between them, and rooms.
    const { places } = this.topology;
    const hung = this.hungOn(floor);
    const roomsBeside = places.filter(({ id, floor: on }) => on === floor && this.side.has(id) && !this.placeRooms.has(id) && !junctions.has(id));
    const beside = new Set(roomsBeside.map(({ id }) => id));
    for (const id of hung.flatMap(({ from, to }) => (this.meetsImage(from, to) && this.locate(to).motion > 0 ? [from] : [from, this.locate(to).own]))) owed.set(id, (owed.get(id) ?? 0) + 1);
    if (!stretches.every((stretch) => leavesPlaces(stretch))) throw new DeadEnd('a corridor is too shut in for its junctions');
    const join = (from: string, to: string, isEnd: ((cell: number) => boolean) | null = null) => {
      const [ones, others] = [roomy(from), isEnd ? null : roomy(to)];
      const usable = this.usable(floor, this.pathSide);
      const onLine = this.usable(floor, 'all');
      const allowed = (cell: number) => (usable(cell) || (isEnd !== null && isEnd(cell) && onLine(cell))) && !isKept(cell, from, to);
      const [cells] = this.corridors(floor, [{ from: ones, to: others, allowed, isEnd: isEnd ?? undefined }]);
      const [first, last] = this.endsOf(ones, others, cells);
      settle(from, first);
      if (last !== null) settle(to, last);
      // A link to an image of its own path has both its junctions on one corridor, and they must keep their order.
      const stretch = junctions.get(from)?.stretch;
      if (stretch && last !== null && stretch === junctions.get(this.locate(to).own)?.stretch && !leavesPlaces(stretch)) throw new DeadEnd('a link’s two ends are out of order');
      this.buildCorridor(floor, first, cells, last, { from, to });
    };
    const link = (from: string, to: string) => {
      const isEnd = this.meetsImage(from, to);
      if (isEnd) join(this.side.get(from) === 'half' ? from : to, this.side.get(from) === 'half' ? to : from, isEnd);
      else if (this.isBuiltTo(from) && this.isBuiltTo(to)) join(from, to);
    };
    const hangRoom = (id: string) => {
      const ways = hung.filter(({ from, to }) => (from === id && this.isBuiltTo(to)) || (to === id && this.isBuiltTo(from)));
      const targets = ways.map(({ from, to }) => this.pick(candidates(from === id ? to : from)));
      const aim = (axis: (cell: number) => number) => targets.reduce((sum, cell) => sum + axis(cell), 0) / targets.length + (this.request.rng() - 0.5) * 5;
      this.placeNear(id, [aim(this.lattice.a), this.side.get(id) === 'line' ? 0 : aim(this.lattice.b)],
        ways.map(({ from, to }) => this.walkFrom(roomy(from === id ? to : from), floor)),
        (cell) => !isKept(cell, ...ways.flatMap(({ from, to }) => [from, to])));
      for (const { from, to } of ways) join(from, to);
    };
    // Mostly links first, then rooms that join two paths, then rooms with one way in; but no order suits every floor.
    const jobs = [
      ...hung.filter(({ from, to }) => !beside.has(from) && !beside.has(to)).map(({ from, to }) => ({ turn: this.request.rng(), act: () => link(from, to) })),
      ...roomsBeside.map(({ id }) => {
        const joins = hung.filter(({ from, to }) => from === id || to === id).length > 1;
        return { turn: this.request.rng() + (joins ? 0.3 : 0.8), act: () => hangRoom(id) };
      }),
    ];
    for (const { act } of jobs.sort((x, y) => x.turn - y.turn)) act();
    for (const stretch of stretches) this.divide(floor, stretch, candidates);
  }

  /** Places the rooms on each path, then finds its corridors from one to the next, across this floor. */
  protected findStretches(floor: number): Stretch[] {
    const { building, topology: { paths } } = this;
    const stretches: Stretch[] = [];
    const nets: Net[] = [];
    const line = this.linePath();
    const [besideLine, onLine] = [this.usable(floor, this.pathSide), this.usable(floor, 'line')];
    for (const path of [...this.freePaths(), ...(line === null ? [] : [line])]) {
      const start = floor === 1 ? this.gateHall : this.stairsFor.get(`${path}/${floor - 1}`)!.top;
      const end = floor === this.floors ? this.topRoom : this.stairsFor.get(`${path}/${floor}`)!.bottom;
      const [here, there] = [this.middleOf(start), this.middleOf(end)];
      const ids = this.pathPlaces[path][floor];
      ids.forEach((id, i) => {
        if (this.placeRooms.has(id) || this.kindOf(id) !== 'destinationRoom') return;
        const crew = this.stops.has(id) ? this.crewOn(path, floor) : undefined;
        const along = crew ? this.alongFor(crew, floor, i, ids.length) : (i + 1) / (ids.length + 1);
        const aim = (axis: 0 | 1) => here[axis] + (there[axis] - here[axis]) * along + (this.request.rng() - 0.5) * (crew ? 2 : 6);
        const own: [number, number] = [aim(0), aim(1)];
        const beside = this.crossings.has(id) ? this.besideOn(id, path, floor) : null;
        this.placeNear(id, beside ? [own[0] + (beside[0] - own[0]) * LEANS, own[1] + (beside[1] - own[1]) * LEANS] : own);
      });
      let from = start;
      let waiting: string[] = [];
      const reach = (to: number, next: string) => {
        if (from !== to) {
          stretches.push({ from, to, ids: waiting, next, path: paths[path], cells: [], at: waiting.map(() => null) });
          nets.push({
            from: building.rooms[from].cells, to: building.rooms[to].cells, ownCells: waiting.length > 0,
            allowed: path === line ? onLine : besideLine,
            ...(floor > 1 && [...waiting, next].some((id) => this.overAir.has(id)) ? { over: (cell: number) => !building.isBuilt(floor, cell) && !building.isBuilt(floor - 1, cell) && !building.curtain[cell] } : {}),
          });
        }
        [from, waiting] = [to, []];
      };
      for (const id of ids) {
        const room = this.placeRooms.get(id);
        if (room === undefined) waiting.push(id);
        else reach(room, id);
      }
      reach(end, floor === this.floors ? 'top-room' : this.climbOf(path, floor)[1]);
      // And the ways of a descent: over from the floor below, or down here from the floor above.
      const descents = [...(this.descentAt(path, floor - 1) ? this.sideLegs.get(`${path}/${floor - 1}/upper`)! : []),
        ...(floor < this.floors && this.descentAt(path, floor) ? this.sideLegs.get(`${path}/${floor}/lower`)! : [])];
      for (const leg of descents) {
        [from, waiting] = [leg.start, []];
        for (const id of leg.ids) {
          const room = this.placeRooms.get(id);
          if (room === undefined) waiting.push(id);
          else reach(room, id);
        }
        reach(leg.end, leg.next);
      }
    }
    this.corridors(floor, nets).forEach((cells, i) => {
      const stretch = stretches[i];
      if (cells.length < stretch.ids.length) throw new DeadEnd('a corridor is too short for its junctions');
      stretch.cells = cells;
      for (const cell of cells) building.mark(floor, cell, TAKEN);
    });
    return stretches;
  }

  /** For a crossing on a path: about where, on this floor, the path is that has a door to it from beside. */
  private besideOn(id: string, path: number, floor: number): readonly [number, number] | null {
    const { paths, connections } = this.topology;
    const door = connections.flatMap(({ from, to }) => (from === id ? [to] : to === id ? [from] : [])).find((one) => !paths[path].includes(one));
    const other = paths.findIndex((one, i) => i !== path && door !== undefined && one.includes(door));
    if (other < 0) return null;
    const start = this.middleOf(floor === 1 ? this.gateHall : this.stairsFor.get(`${other}/${floor - 1}`)!.top);
    const end = this.middleOf(floor === this.floors ? this.topRoom : this.stairsFor.get(`${other}/${floor}`)!.bottom);
    return [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
  }

  /** The floors that one of the crew walks on a path, if it has this one among them. */
  protected crewOn(path: number, floor: number) {
    return this.topology.crew?.find((own) => own.path === path && floor >= own.from && floor <= own.to);
  }

  /** How far along its floor a stop stands: by the stair that its neighbours on the way are up or down, so that the way is short. */
  private alongFor({ from, to }: { from: number; to: number }, floor: number, i: number, count: number): number {
    const share = (i + 1) / (count + 1);
    // Two on one floor stand well apart, with something to pass between them.
    const spread = count > 1 ? 0.8 : 0.4;
    return floor === from && floor < to ? 1 - spread * (1 - share) : floor === to && floor > from ? spread * share : share;
  }

  /** Cells a corridor may take. On the curtain wall only its wall-walk can be used. */
  protected usable(floor: number, side: Side) {
    const { building } = this;
    return (cell: number) => this.onSide(cell, side) && building.isFree(floor, cell) && this.walls.bailey[cell] === 0 && (!building.curtain[cell] || (building.isWallWalk(floor, cell) && (this.ringInset === 0 || this.walls.depth[cell] > 1)));
  }

  protected corridors(floor: number, nets: Net[]): number[][] {
    const { building, lattice } = this;
    // Outside what is built a corridor is dearer: across a court on the ground, on a roof, or a bridge.
    const cost = (cell: number) => (building.isBuilt(floor, cell) || building.curtain[cell] ? 1 : building.isBuilt(floor - 1, cell) ? 1.6 : building.channel[cell] ? NARROW_CROSSING : 2.2);
    const found = findCorridors(lattice, nets, cost, this.request.effort, this.request.rng, building.orbits);
    if (!found) throw new DeadEnd(`the corridors of floor ${floor} do not fit`);
    return found;
  }

  /** The cells a corridor joins: one of each group, beside its ends, or beside each other if it has no cells. */
  protected endsOf(ones: readonly number[], others: readonly number[] | null, cells: readonly number[]): [number, number | null] {
    const { neighbours } = this.lattice;
    const beside = (group: readonly number[], cell: number) => this.pick(group.filter((one) => neighbours[one].includes(cell)));
    if (cells.length > 0) return [beside(ones, cells[0]), others && beside(others, cells.at(-1)!)];
    const first = this.pick(ones.filter((one) => neighbours[one].some((n) => others!.includes(n))));
    return [first, beside(others!, first)];
  }

  /** Chooses the cells of the junctions still open on a corridor, and builds the corridor in pieces between them. */
  protected divide(floor: number, stretch: Stretch, candidates: (id: string) => number[]) {
    const { building } = this;
    const { cells, ids, at, path, next } = stretch;
    for (const cell of cells) building.mark(floor, cell, FREE);
    ids.forEach((id, i) => { at[i] ??= cells.indexOf(this.pick(candidates(id))); });
    const [first, last] = this.endsOf(building.rooms[stretch.from].cells, building.rooms[stretch.to].cells, cells);
    let before = first;
    let done = 0;
    const step = (to: string) => ({ from: path[path.indexOf(to) - 1], to });
    ids.forEach((id, i) => {
      const position = at[i]!;
      this.buildCorridor(floor, before, cells.slice(done, position), cells[position], step(id));
      this.placeRooms.set(id, building.addRoom('corridor', floor, [cells[position]], { place: id }));
      [before, done] = [cells[position], position + 1];
    });
    this.buildCorridor(floor, before, cells.slice(done), last, step(next));
  }

  /** Opens a corridor from one cell to another, through its own cells if it has any. */
  protected buildCorridor(floor: number, first: number, cells: readonly number[], last: number | null, connection: { from: string; to: string }) {
    const { building } = this;
    const chain = [first, ...cells, ...(last === null ? [] : [last])];
    chain.slice(1).forEach((cell, i) => building.open(floor, chain[i], cell));
    // A stretch over open air is a bridge, and one along the curtain wall is its wall-walk.
    const kindAt = (cell: number) => (building.curtain[cell] ? 'wallWalk' as const : floor > 1 && !building.isBuilt(floor - 1, cell) ? 'bridge' as const : 'corridor' as const);
    let run: number[] = [];
    cells.forEach((cell, i) => {
      run.push(cell);
      const kind = kindAt(cell);
      if (i + 1 < cells.length && kindAt(cells[i + 1]) === kind) return;
      building.addRoom(kind, floor, run, { connection });
      if (kind === 'corridor') building.buildUnder(run, floor);
      run = [];
    });
  }
}

export const range = (from: number, to: number) => Array.from({ length: Math.max(to - from + 1, 0) }, (_, i) => from + i);
