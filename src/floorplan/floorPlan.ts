import type { CutMap, Point } from '../grid/grid';
import type { CastleRecipe } from '../recipe/recipe';

/**
 * What a room is for.
 *
 * - `gateHall`: the hall behind the front gate, where every route starts.
 * - `topRoom`: the special destination room on the top floor, where every route ends.
 * - `destinationRoom`: any other room the topology asks for.
 * - `greatHall`, `chamber`: rooms of the castle's own, on no route. A great hall is two floors high, or up to four in a
 *   castle of large or grand rooms.
 * - `towerRoom`: a chamber that is one octagon.
 * - `corridor`: a way between rooms, one cell wide. A junction or waypoint of the topology is one cell of it.
 * - `bridge`: a corridor with nothing built under it. `wallWalk`: the way along the top of the curtain wall.
 * - `stairTower`: a spiral stair in an octagon. `straightStair`: a flight over two tilted squares.
 * - `stairwell`: one storey of an open stairwell, all but its landing. Only the lowest has a floor.
 * - `courtyard`: open ground inside the curtain wall.
 */
export type RoomKind =
  | 'gateHall' | 'topRoom' | 'destinationRoom' | 'greatHall' | 'chamber' | 'towerRoom'
  | 'corridor' | 'bridge' | 'wallWalk' | 'stairTower' | 'straightStair' | 'stairwell' | 'courtyard';

export interface Room {
  id: string;
  kind: RoomKind;
  /** The floor it is entered on. Floor 1 is the ground. */
  floor: number;
  /** How many floors it rises through. Its cells are taken on each of them. */
  floorsHigh: number;
  openToSky: boolean;
  /** Its cells, as `src/grid/` names them. */
  cells: string[];
  /** The topology place it stands for. */
  place: string | null;
  /** The topology connection it is part of, for a corridor or a stair between two places. */
  connection: { from: string; to: string } | null;
}

/** One cell on one floor. */
export interface Spot {
  floor: number;
  cell: string;
}

/**
 * A way through the shared edge of two cells. Every edge without one is a wall.
 *
 * - `open`: two cells of one room, with nothing between them.
 * - `arcade`: an arch as wide as the edge, where one stretch of corridor meets another.
 * - `doorway`: a door in a wall.
 */
export interface Opening {
  floor: number;
  kind: 'open' | 'arcade' | 'doorway';
  between: [string, string];
  /** The shared edge, in plan. Never shorter than 1. */
  edge: [Point, Point];
}

export interface Stair {
  /** A `flight` is one storey's climb in an open stairwell, from one landing to the next. */
  kind: 'spiral' | 'straight' | 'flight';
  /** The stair's room, which holds its cells on both floors. */
  room: string;
  /** The last cell on the lower floor, and the cell the stair comes out in, one floor up. */
  bottom: Spot;
  top: Spot;
  /** For a flight, the cells it climbs over between its two landings, in order. */
  over?: string[];
}

/**
 * Open space inside the castle on one floor of a cell, where nothing is underfoot.
 *
 * - `overRoom`: the upper storeys of a room several floors high. `stairwell`: those of an open stairwell.
 * - `underArch`: under a block of rooms that is carried on arches, over whatever is below. `underTower`: beside the stem
 *   of a tower that stands on another by magic.
 */
export interface Air extends Spot {
  kind: 'overRoom' | 'stairwell' | 'underArch' | 'underTower';
}

/** A pier that carries an arch: where it is in plan, the floor it stands on, and the floor it carries. */
export interface Pier {
  at: Point;
  from: number;
  to: number;
}

/** Arches that carry several rooms over open space: a court, a lower roof, or a hall several floors high. */
export interface GreatArch {
  id: string;
  over: 'court' | 'roof' | 'hall';
  /** The lowest floor that is carried, and the cells of it that are. */
  floor: number;
  cells: string[];
  /** The rooms and corridors that stand on them, on the lowest floor and those above. */
  rooms: string[];
  /** How far it runs from support to support, in cells, and how many arches that is. */
  length: number;
  bays: number;
  /** Between the arches. The ends stand on walls. */
  piers: Pier[];
  /** Whether it spans further than an arch can, held by magic. */
  isMagic: boolean;
}

/** A tower of several cells that rises over the rest of the castle. Its rooms are its own: no route goes through. */
export interface GreatTower {
  id: string;
  cells: string[];
  /** Its floors, from the lowest with rooms to the highest. */
  from: number;
  to: number;
  /** Corner cells that go on a storey higher, as solid turrets. */
  turrets: string[];
  /** For a tower held up by magic: the tower it stands on, and the few cells of stem between them. */
  standsOn: string | null;
  stem: string[];
}

export interface Stairwell {
  id: string;
  /** Three by three cells. The middle one is open all the way up. */
  cells: string[];
  from: number;
  to: number;
  /** One on each floor, from the lowest. Between them go the flights, in `stairs`. */
  landings: string[];
  /** Whether it stands in the open with no walls to hold its flights, by magic. */
  isMagic: boolean;
}

/** The castle's eight-sided shape at one of its sizes, the largest first: the wall, the keep, then each great tower. */
export interface ScaledShape {
  what: 'wall' | 'keep' | 'tower';
  /** Cells from its middle to a straight side. */
  size: number;
  centre: Point;
  cells: string[];
  /** The cell of each of its eight corners, all of them octagons that rise over the rest of it. */
  corners: string[];
}

export interface FloorLayout {
  floor: number;
  /** The cut of every grid square in the footprint. */
  cuts: CutMap;
  /** Cells that are masonry through and through: the curtain wall, and corners no room could use. */
  solid: string[];
}

/** A way in from outside: the cell behind it, its edge in the outside wall, and the unit direction in. */
export interface Gate extends Spot {
  edge: [Point, Point];
  inward: Point;
}

/** One walk from the front gate to the crown, cell by cell. */
export type Route = Spot[];

/** A castle laid out on the sketch grid, floor by floor. Plain data, centred on (0, 0). */
export interface FloorPlan {
  recipe: CastleRecipe;
  seed: number;
  /** The disc everything stands in, in grid units. */
  footprint: { radius: number };
  floors: FloorLayout[];
  rooms: Room[];
  openings: Opening[];
  stairs: Stair[];
  /** The front gate. */
  gate: Gate;
  /** Every gate, the front gate first. A castle that is symmetric about its middle has one on each image of its front. */
  gates: Gate[];
  /** Where the crown will stand, in the top room. */
  crown: Spot & { at: Point };
  /** All the open space inside the castle, floor by floor. */
  air: Air[];
  arches: GreatArch[];
  /** The great towers. With them, `floors` goes on over the recipe's floors, and the top room is no longer on the last. */
  towers: GreatTower[];
  stairwells: Stairwell[];
  /** With more than one of the recipe's `scales`, each size of the shape that repeats. Otherwise empty. */
  scales: ScaledShape[];
  /** One for each of the topology's paths, in its order. */
  routes: Route[];
  /** Whether the whole plan is its own image across the diagonal x = y through the gate. */
  mirrored: boolean;
  /** With the symmetry degree `core`, the cells where everything is symmetric, on every floor. Otherwise empty. */
  core: string[];
}
