import type { CutMap, Point } from '../grid/grid';
import type { CriticalPlace, CriticalStop, CriticalWay, StopPurpose, WayIn, PassageKind } from '../recipe/criticalRoute';
import type { CastleRecipe } from '../recipe/recipe';
import type { Strongroom } from './strongroom';

/**
 * What a room is for.
 *
 * - `gateHall`: the hall behind the front gate, where every route starts.
 * - `topRoom`: the special destination room on the top floor, where every route ends.
 * - `destinationRoom`: any other room the topology asks for.
 * - `greatHall`, `chamber`: rooms of the castle's own, on no route, but for a hall that a heist asked for as the castle's grand feature. A great hall is two floors high, or up to four in a
 *   castle of large or grand rooms. There a chamber may also be one that a route goes through (`isWayThrough`).
 * - `towerRoom`: a chamber that is one octagon.
 * - `corridor`: a way between rooms, one cell wide. A junction or waypoint of the topology is one cell of it.
 * - `bridge`: a corridor with nothing built under it. `wallWalk`: the way along the top of the curtain wall.
 * - `stairTower`: a spiral stair in an octagon. `straightStair`: a flight over two tilted squares.
 * - `stairwell`: one storey of an open stairwell, all but its landing. Only the lowest has a floor.
 * - `courtyard`: open ground inside the curtain wall. `cloister`: a vaulted walk round part of one, open to it by arches.
 * - `crypt`, `cellar`, `storeRoom`: rooms below ground. The ways between them are corridors.
 */
export type RoomKind =
  | 'gateHall' | 'topRoom' | 'destinationRoom' | 'greatHall' | 'chamber' | 'towerRoom'
  | 'corridor' | 'bridge' | 'wallWalk' | 'stairTower' | 'straightStair' | 'stairwell' | 'courtyard' | 'cloister' | 'crypt' | 'cellar' | 'storeRoom';

/** What a room is asked to be: a stop's, or a cell of the dungeon, which is no stop of anybody's. */
export type RoomPurpose = StopPurpose | 'dungeon cell' | 'nursery' | 'own room';
/** The room before the door of whoever is locked up: a gaoler's; or, where they are shut in their own room, the nursery. */
export const isJail = ({ purpose }: Pick<Room, 'purpose'>): boolean => purpose === 'dungeon' || purpose === 'nursery';
/** Where they are themselves. */
export const isCell = ({ purpose }: Pick<Room, 'purpose'>): boolean => purpose === 'dungeon cell' || purpose === 'own room';

export interface Room {
  id: string;
  kind: RoomKind;
  /** The floor it is entered on. Floor 1 is the ground, 0 the first below it, and −1 the second. */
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
  /** Only for a stop of a critical route, or its dungeon: what it is to be furnished for. */
  purpose?: RoomPurpose;
  /** Only for a tower that is a castle's grand feature: how many storeys it goes on over the plan's floors, open all the way up. */
  rises?: number;
}

/** Whether a room is a chamber that a route goes through, or a link between two of them: it stands for a part of the topology. */
export const isWayThrough = ({ kind, place, connection }: Pick<Room, 'kind' | 'place' | 'connection'>): boolean => kind === 'chamber' && Boolean(place || connection);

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
 *   of a tower that stands on another by magic. `overChannel`: the ground floor over a river or a gorge.
 */
export interface Air extends Spot {
  kind: 'overRoom' | 'stairwell' | 'underArch' | 'underTower' | 'overChannel';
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

/** A part of the castle that stands over its channel, on arches: rooms, the curtain wall, or both. */
export interface Bridge {
  id: string;
  /** The lowest floor it carries, and the cells of it. */
  floor: number;
  cells: string[];
  /** The rooms and corridors on it, on that floor and all those above. */
  rooms: string[];
  /** Whether it goes all the way across. Otherwise it stands out from one bank. */
  isAcross: boolean;
  /** Where its piers stand, on the channel's bed. Its ends stand on the banks. No arch between is over 3 cells (10 m) long. */
  piers: Point[];
}

/**
 * The river or the gorge that runs through the castle, only on a site with one. It is a straight band of cells through
 * the castle's middle, level with the front gate's wall. Nobody can walk there on the ground.
 */
export interface Channel {
  kind: 'river' | 'gorge';
  /** The lowest floor with anything over the channel: 2 over a river, whose water has the ground floor, and 1 over a gorge. */
  lowest: 1 | 2;
  /** Whether the keep stands over the channel on a great bridge. Otherwise it is on the far bank, and the gate on the near one. */
  keepOnBridge: boolean;
  /** The way it runs in plan, in radians: a line through (0, 0). It is the same the other way. */
  angle: number;
  /** Half its width. The land's own channel is no wider. */
  halfWidth: number;
  /** Its cells inside the curtain wall. */
  cells: string[];
  bridges: Bridge[];
}

/** One side of a cell, with that cell, which is open space, on the left of the way from the first end to the other. */
export interface WallSide {
  cell: string;
  edge: [Point, Point];
}

/**
 * A narrow way along a wall, high over a floor or the ground, with a balustrade at its edge.
 *
 * - `gallery`: along the walls of a hall, over its floor. `balcony`: outside a room's wall, over open air.
 * - `outsideStair`: up a court's wall from the ground, to a door or a wall-walk on the floor it is on.
 */
export interface Walkway {
  id: string;
  kind: 'gallery' | 'balcony' | 'outsideStair';
  /** The room it is in or over: a hall or a court, or null over the land. */
  over: string | null;
  /** The floor its deck is level with. A stair climbs to it from the ground. */
  floor: number;
  /** The walls it runs along, one after the other. */
  sides: WallSide[];
  /** Whether it goes all round, its last side meeting its first. */
  isRing: boolean;
  /** For a stair, whether its foot is at the first of its sides. Otherwise it is at the last. */
  footFirst: boolean;
  /** Its ways through the walls. The first cell is the one behind the wall, and the other the open one. They are not in `openings`. */
  doors: Opening[];
}

/** A vaulted walk one cell wide round a garden, which is what is left of a court or part of one. */
export interface Cloister {
  id: string;
  /** Its two rooms. The garden is the `courtyard` the walk goes round. */
  walk: string;
  garth: string;
}

/** A hall whose floor lies below the ground, with steps down to it inside each of its doors. Its walls stand as high as before. */
export interface SunkenHall {
  room: string;
  /** How far down its floor is, in grid units: half a storey. */
  depth: number;
  /** The cell that each flight takes, and the door's edge that it goes down from. The rest of the hall is its floor. */
  steps: { cell: string; edge: [Point, Point] }[];
}

/** A square shaft from the middle of a court's cell down into the room right under it. */
export interface LightWell {
  room: string;
  court: string;
  cell: string;
  at: Point;
  /** Half its side. It is square to the cell. */
  half: number;
}

/**
 * A hidden way out of the castle: a low passage from a cellar straight out under the curtain wall. Where it comes up again
 * is for the land to say, outside the wall. It leads to nowhere of the castle's, so it is no opening and no route.
 */
export interface WayUnder {
  /** The cellar it leaves from, the cell there, and the earth beyond it, with the edge between them. */
  room: string;
  cell: string;
  beyond: string;
  edge: [Point, Point];
  /** The way it runs, square to that edge, and how far on it is clear of the curtain wall. */
  out: Point;
  clearAt: number;
}

/** What lies below ground. Its rooms, openings and stairs are listed with the others, on floors 0 and −1. */
/** A small cellar by a mill, down a straight stair, that the river's water stands in while the mill goes. */
export interface WetCellar {
  /** The stair's room and the cellar's, on floor 0. */
  readonly stair: string;
  readonly room: string;
  /** The cell that one comes to the stair by, over the ground. */
  readonly from: string;
  /** The edge half way down the stair, between its two cells, which is as high as the river. */
  readonly edge: [Point, Point];
}

export interface Underground {
  /** The lowest floor with a room on it: 1 if there was no space for any below ground. */
  lowest: number;
  sunkenHalls: SunkenHall[];
  lightWells: LightWell[];
  /** The routes that go down from the ground floor and up again, by their numbers in `routes`. */
  dips: number[];
  /** The secret passage, if there is a cellar that one can lead from. */
  wayUnder: WayUnder | null;
}

/**
 * Where whoever is caught is locked up: the gaoler's room, and one to three cells beside it, each a room of one grid cell
 * with bars for one of its sides. The bars are no opening of the plan's, so no way goes through them.
 */
export interface Dungeon {
  /** The gaoler's room, and the floor: below ground, or high up in a castle with nothing there. */
  room: string;
  floor: number;
  /** Each cell's room and grid cell, and the bars' edge, with the cell on the gaoler's side of it. */
  cells: { room: string; cell: string; from: string; edge: [Point, Point] }[];
  /** A wall between a cell and another room, which can be broken through from there: that room and its cell, the dungeon's, and the edge. */
  breach: { room: string; from: string; cell: string; edge: [Point, Point] } | null;
  /** It is no dungeon, but the captive's own bedchamber, the one cell, and the room before its door. */
  isOwnRoom?: true;
}

/**
 * The tower that a heist's climber goes up the outside of. It stands outside the curtain wall and against it, and nothing
 * else of the castle does so.
 */
export interface ClimbingTower {
  /** Its chambers, from the one with the door to the wall-walk to the highest, the one of them whose window is climbed to, and its stair. */
  rooms: string[];
  window: string;
  stair: string;
  /** Three along the wall, or two, and then as many more before them. On the floors below `entry` they are solid. */
  cells: string[];
  /** The floors of the first of its chambers and the last. */
  entry: number;
  to: number;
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

/** What the castle gave for one thing that was asked of it, or why it did not. */
export type Given<Asked, What> = { asked: Asked; given: true } & What | { asked: Asked; given: false; why: string };

/** A way through a room's door, by the cell on this side of it and the one beyond, and the room there. */
export interface WayOn { from: string; to: string; room: string }

/** A place that a castle has as it was asked for, and what it offers, measured from the plan: a minigame is matched to that. */
export interface PlaceGiven {
  rooms: string[];
  floor: number;
  /** Everybody who was asked to come, in that order, each with the door they come in by and the one they leave by. One whose route ends there leaves by none. */
  by: { who: string; in: WayOn | null; out: WayOn | null }[];
  offers: {
    cells: number;
    /** Its largest block of tilted squares, the shorter side first. */
    squares: readonly [number, number];
    high: number;
    isOpenToSky: boolean;
    isOverWater: boolean;
    /** Rooms on a floor above that look down into it, by a gallery or an opening. */
    overlookedFrom: string[];
  };
  /** For a great kitchen: the hall over it. */
  under?: {
    room: string;
    /** The walls that both have, one over the other, without a door in either: each by the cell on this side and the one beyond. The first that has open air behind it at the hall's height is for the hearth and its flue, and no window is put in it. */
    walls: { cell: string; beyond: string; isOutside: boolean }[];
  };
}

/** The wall of a great kitchen, and of the hall over it, that its hearth is to stand against, if there is one with open air behind it. */
export const hearthWall = ({ critical }: Pick<FloorPlan, 'critical'>) => (critical?.places ?? []).flatMap((one) => (one.given && one.under ? [{ rooms: [one.rooms[0], one.under.room], wall: one.under.walls.find(({ isOutside }) => isOutside) }] : []))[0];

/** A room on a way with more than one way on: which to take, and which not. What is by one of them can say which it is. */
export interface Fork { way: { from: string; to: string }; room: string; floor: number; take: WayOn; not: WayOn[] }

/**
 * What a castle that was built round a critical route has of it (docs/CRITICAL_ROUTE.md). Each stop and each way that was
 * asked for is there once, given or not. Whether a room could be furnished for its purpose is known only once it has been.
 */
/**
 * A way between two rooms, or within one, that is not simply walked (docs/WAYS.md): along a beam, through a pipe, over a
 * roof. Only a way that asked for its kind goes by it, and no guard does.
 */
export interface Passage {
  id: string;
  kind: PassageKind;
  /** What it is, for the words that tell the way: "the beam", "the crack in the skirting". */
  called: string;
  /** Its two ends: the cells that one steps off and on to. It can be gone along either way, unless `isOneWay`. */
  from: Spot & { room: string };
  to: Spot & { room: string };
  /** The line that is gone along between them: plan x and y, and the height over the plan's ground. */
  line: readonly (readonly [number, number, number])[];
  isOneWay?: boolean;
  /** For one inside the walls: the walls it runs in, one after the other, by their keys (`src/castle/insideWalls.ts`). It begins and ends in the first and the last. */
  walls?: readonly string[];
  /** It goes round a doorway between the rooms at its ends, at this edge, which is barred from the side it comes out on: it is taken wherever a way would go through that. */
  past?: Opening['edge'];
}

/** A stretch of a given way that goes by a passage: from room `after` of its `rooms` on. */
export interface PassageTaken { kind: PassageKind; passage: string; after: number; isBackwards?: true }

export interface CriticalAnswer {
  stops: Given<CriticalStop, { room: string; floor: number; /** For one who comes in over the wall or from above: the cell they come to, and the open one that they come from. */ entry?: { cell: string; beyond: string } }>[];
  /** `rooms` go from stop to stop, both among them. `passed` counts the things between: rooms, stairs, and stretches of corridor. */
  ways: Given<CriticalWay, { rooms: string[]; passed: number; /** Where it goes by a passage. All else is walked. */ stretches?: PassageTaken[]; /** The kinds asked for that it has not, and why. */ without?: { kind: PassageKind; why: string }[]; second?: { given: true; rooms: string[]; passed: number } | { given: false; why: string } }>[];
  forks: Fork[];
  /** The nearest way out from each one's last stop of each round, `rooms` from there to the way out: the gate, the wall, or for one who came from above, the window. */
  waysOut: { who: string; round: number; from: string; by: 'gate' | WayIn; rooms: string[]; passed: number }[];
  /** Each place that was asked for, once: given only if everybody who was to come there does. Left out where none was asked for. */
  places?: Given<CriticalPlace, PlaceGiven>[];
  /** Rooms between the paths of two of the crew, where they can meet. */
  meetings: { who: [string, string]; room: string; floor: number }[];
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
  walkways: Walkway[];
  /** The ways that are not simply walked, where any was asked for. */
  passages?: Passage[];
  /** The doorway, one of `openings`, that is walled up until Dog breaks through it, where a heist's way of hers goes by one. */
  walledUp?: Opening;
  cloisters: Cloister[];
  /** On a site with a river or a gorge, what runs through the castle. */
  channel?: Channel;
  /** In a castle that asks for floors below ground. `floors` are only those from the ground up. */
  underground?: Underground;
  /** In a heist's castle that asks for one, if there was a place for it. */
  wetCellar?: WetCellar;
  /** In a castle whose critical route asks for one, if there was a place for it. */
  dungeon?: Dungeon;
  /** In a heist's castle that asks for one, if a room of it would do (`strongroom.ts`). */
  strongroom?: Strongroom;
  /** In a heist's castle that asks for one, if there was a place for it. */
  climbingTower?: ClimbingTower;
  /** One for each of the topology's paths, in its order. */
  routes: Route[];
  /** Whether the whole plan is its own image across the diagonal x = y through the gate. */
  mirrored: boolean;
  /** Only for a castle that was asked for a critical route. */
  critical?: CriticalAnswer;
  /** With the symmetry degree `core`, the cells where everything is symmetric, on every floor. Otherwise empty. */
  core: string[];
}
