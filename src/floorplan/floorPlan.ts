import type { CutMap, Point } from '../grid/grid';
import type { CastleRecipe } from '../recipe/recipe';

/**
 * What a room is for.
 *
 * - `gateHall`: the hall behind the front gate, where every route starts.
 * - `topRoom`: the special destination room on the top floor, where every route ends.
 * - `destinationRoom`: any other room the topology asks for.
 * - `greatHall`, `chamber`: rooms of the castle's own, on no route. A great hall is two floors high.
 * - `towerRoom`: a chamber that is one octagon.
 * - `corridor`: a way between rooms, one cell wide. A junction or waypoint of the topology is one cell of it.
 * - `bridge`: a corridor with nothing built under it. `wallWalk`: the way along the top of the curtain wall.
 * - `stairTower`: a spiral stair in an octagon. `straightStair`: a flight over two tilted squares.
 * - `courtyard`: open ground inside the curtain wall.
 */
export type RoomKind =
  | 'gateHall' | 'topRoom' | 'destinationRoom' | 'greatHall' | 'chamber' | 'towerRoom'
  | 'corridor' | 'bridge' | 'wallWalk' | 'stairTower' | 'straightStair' | 'courtyard';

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
  kind: 'spiral' | 'straight';
  /** The stair's room, which holds its cells on both floors. */
  room: string;
  /** The last cell on the lower floor, and the cell the stair comes out in, one floor up. */
  bottom: Spot;
  top: Spot;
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
  /** One for each of the topology's paths, in its order. */
  routes: Route[];
  /** Whether the whole plan is its own image across the diagonal x = y through the gate. */
  mirrored: boolean;
  /** With the symmetry degree `core`, the cells where everything is symmetric, on every floor. Otherwise empty. */
  core: string[];
}
