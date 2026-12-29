// What stands and hangs in the castle's rooms, as plain data: which piece, how large, and where. Nothing solid stands on
// a route, or in a cell with a way through one of its sides, so that every room can still be walked through.
import { airyDoors, isSprungByBat } from './dungeon';
import type { Point } from '../grid/grid';
import { isLight, NICHE_BACK, NICHE_SIZES, NICHE_THING, nicheKind, type NicheKind, type NicheThing } from '../nicheFitting';
import { landingOf } from './stairs';
import { direction, leftOf } from '../architecture/plan';
import { ARMOUR, fitDisplay, fitWeaponRack, SHIELD_BEFORE, SHIELD_FORMS, WEAPON_RACK, type Display, type Weapon } from '../armsFitting';
import { FURNITURE_KINDS, hasCandles, hasFire, isFlat, isFreeStanding, MANGER, PARTITION, sizesOf, SMALL_BED, stallsIn, type FurnitureKind } from '../furnitureFitting';
import { fitBanquetTable, fitBookshelf, fitCarpet, fitTapestry, TAPESTRY_DESIGNS, type TapestryDesign } from '../fitting';
import { isCell, isJail, isWayThrough, type Room, type RoomPurpose } from '../floorplan/floorPlan';
import { hasClock } from '../recipe/recipe';
import { isAtLiftHead } from './machines/liftPlace';
import type { StopPurpose } from '../recipe/criticalRoute';
import { HOUSES } from '../materials/flags';
import { GEESE } from './geese';
import { houseOf, type HouseName } from '../houses';
import { ancestorsOf, choiceKey, fewOf, collectionOf, COLLECTION, sizeOf, UPRIGHT, type PaintingChoice } from '../paintingFitting';
import type { Timber } from '../props/furnitureWork';
import { keptClear, onlyPurposes, squaresToClear, walksOf } from './askedRooms';
import { furnishRoom, LOWEST_BEDCHAMBER, purposeOf, RoomFloor, tasteOf, THROUGH_INSTEAD, type OpenWall, type RoomOrder, type PlacedFurniture, type Purpose } from './chambers';
import type { RoomLamp } from './daylight';
import type { DoorPart } from './doors';
import type { RailingPart } from './railings';
import { cornerOf, type Corner } from './halfWall';
import { overlaps, type Footprint, standsOn } from './footprint';
import { crownHookIn, keptFor, wayToHook } from './crownHook';
import { standIn, STAND_ROOM } from './strongroom';
import { lanesOf, type Lanes } from './lanes';
import type { Lamp } from './lamps';
import { spitWallsOf, waiterFloorIn } from './machines/spitPlace';
import { floorOf } from './floorOf';
import { livingOf, type HomelyKind, type Ware, type Yarn } from './means';
import { FLOOR, HALF_WALL, wayThrough } from './measures';
import type { Place } from './meshData';
import { comesInBy, huntTracesOf, isSeen, tracesOf, waysOf, waysWithout } from './winterSeen';
import { isIndoors, isRoom, type Side, type Storeys } from './storeys';
import { waysLooksOf, type Look } from './waysLooks';
import type { Niche } from './dressCastle';
import { metres } from '../scale';
import { POT, POTS_IN_ROW, rowOfPots } from '../potsFitting';
import { LEFT, PAIRS, RACK, rackFor, versionOf } from '../bootsFitting';
import { rowOfSlippers, SLIPPERS } from '../slippersFitting';
import type { WorkRooms } from './workRooms';
import { isBeforeSpit } from './machines/spitPlace';

export type FurnishingKind =
  | 'Large rug' | 'Runner' | 'Trestle table' | 'Tapestry' | 'Bookshelf' | 'Landscape painting' | 'Portrait painting' | 'Banner' | 'Lectern' | 'Oak chair' | 'High-backed chair'
  | 'Altarpiece' | 'Slippers' | 'Boot rack' | 'Night light' | 'Honey pots'
  | FurnitureKind
  | 'Shield' | 'Weapon' | 'Crossed weapons' | 'Trophy' | 'Weapon rack' | 'Suit of armour'
  | 'Door leaf' | 'Iron gate leaf' | 'Portcullis' | 'Railings' | 'Railing post' | 'Stone bay' | 'Baluster'
  | 'Altar' | 'Pew' | 'Pulpit' | 'Font' | 'Tomb' | 'Cell bars' | 'Room boards' | 'Drawn curtains' | 'Cushion' | 'Stair runner' | NicheThing;

/** What stands against a wall or hangs on it, facing out from it. */
export const AGAINST_WALLS: ReadonlySet<FurnishingKind> = new Set<FurnishingKind>([
  'Tapestry', 'Bookshelf', 'Landscape painting', 'Portrait painting', 'Altarpiece', 'Banner', 'Shield', 'Weapon', 'Crossed weapons', 'Trophy', 'Weapon rack', 'Suit of armour',
  'Niche candle', 'Oil lamp', 'Carved head', 'Jug',
  ...FURNITURE_KINDS.filter((kind) => !isFreeStanding(kind) && !isFlat(kind)),
]);

/** Whose arms are on a shield or a tabard: the seed of the castle, for its houses, and which of them. */
export interface ArmsPart { seed: number; house: number; /** What hangs on the wall. A rack or a suit of armour has none. */ display?: Display }

/** One piece that can stand in many places: pieces that are the same are made once and drawn together. */
export interface Model {
  kind: FurnishingKind;
  /** Its size as it was fitted: across it, and along it or up it. */
  width: number;
  length: number;
  /** Which of the castle's few versions of it. */
  version: number;
  design?: TapestryDesign;
  door?: DoorPart;
  railing?: RailingPart;
  arms?: ArmsPart;
  /** For a runner up a spiral stair (#213): its octagon round its middle, and the side its landing is on. */
  stair?: { octagon: readonly Point[]; landing: number };
  /** The house's arms over a doorway (#213): over every one of a grand castle's ways, so it tells no room from another. */
  isOverDoorway?: true;
  /** For a chamber's furniture: its `length` is its height. */
  furniture?: { design: string; timber: Timber; depth: number; /** What it is made of, in a house that can't afford better. */ ware?: Ware };
  /** For a tapestry of arms: whose. */
  house?: { seed: number; house: number };
  /** In a castle that is somebody's, the house whose livery a carpet, a banner or a tapestry is dyed in (#213). */
  livery?: HouseName;
  /** And what its wool is like, by what the house can afford. */
  yarn?: Yarn;
  /** Of a long table or a curtain, what it is of and laid with, in a house that can't afford better. */
  ware?: Ware;
  /** For a painting: which of the castle's collection. Its kind says only whether it is wider than tall. */
  painting?: PaintingChoice;
  /** For a table: how many it is laid for who are to come in to breakfast. */
  breakfasts?: number;
  /** Or who have got up from it in haste, with half of it eaten. */
  isLeft?: true;
  /** A table under a dust sheet; or a honey pot that is empty. */
  isPutUp?: true;
  /** A bed made for somebody a good deal smaller. Its sizes are its own. */
  isSmall?: true;
  isEmpty?: true;
}

const SMALL_KINDS: ReadonlySet<FurnishingKind> = new Set<FurnishingKind>(['Four-poster bed', 'Canopy bed', 'Single bed', 'Truckle bed', 'Straw bed']);

/** What is dyed in the livery of the house whose castle it is (#213). */
const LIVERY_KINDS: ReadonlySet<FurnishingKind> = new Set<FurnishingKind>(['Large rug', 'Runner', 'Tapestry', 'Banner', 'Stair runner']);

/** What tells one model from another. */
export const modelKey = ({ kind, width, length, version, design, door, railing, arms, isOverDoorway, furniture, painting, house, livery, yarn, ware, breakfasts, isLeft, isPutUp, isSmall, isEmpty, stair }: Model): string =>
  `${stair ? `up ${JSON.stringify(stair)} ` : ''}${kind} ${width.toFixed(3)} ${length.toFixed(3)} ${version} ${design ?? ''}${door ? JSON.stringify(door) : ''}${railing ? JSON.stringify(railing) : ''}${arms ? JSON.stringify(arms) : ''}${furniture ? JSON.stringify(furniture) : ''}${painting ? choiceKey(painting) : ''}${house ? ` ${house.seed}/${house.house}` : ''}${livery ? ` in ${livery}` : ''}${yarn ? ` ${yarn}` : ''}${ware ? ` ${ware}` : ''}${breakfasts ? ` for ${breakfasts}` : ''}${isLeft ? ' left' : ''}${isPutUp ? ' put up' : ''}${isSmall ? ' small' : ''}${isEmpty ? ' empty' : ''}${isOverDoorway ? ' over a doorway' : ''}`;

/** Something solid: across, out along `facing` from its place, and up. `aside` is how far to the left its middle is, as one faces the way it does. */
export interface Block { width: number; from: number; to: number; height: number; aside?: number }

export interface Furnishing {
  /** Its model, as a number in the castle's `models`. */
  model: number;
  room: string;
  /** Its middle on the floor, or on the wall at its foot, in plan coordinates. */
  at: Place;
  /** The way its front faces, or its length runs, in radians anticlockwise from the plan's x. */
  facing: number;
  /** What the player meets of it, if anything. */
  block: Block | null;
  /** What else, of a piece that one can walk into, such as a stall. */
  more?: readonly Block[];
  /** It can be knocked over (src/clatter/), which draws it and is in the player's way instead. */
  isLoose?: true;
  /** A door's leaf standing open: whether its hinge is on its left as one faces its front, and the wall beside its way on its front. */
  leaf?: { hingeOnLeft: boolean; wallOnFront: boolean; /** The way it runs from its hinge when it is shut, in plan: over its part of the doorway. */ shuts: Point };
}

export interface Furnishings { models: Model[]; pieces: Furnishing[] }
/** The furnishings of the rooms, the light of the candles on them, and that of the fires in them. */
export interface RoomFurnishings extends Furnishings { candles: RoomLamp[]; fires: RoomLamp[] }

/** What a room is for, which decides what is in it. */
type Use = Purpose | 'feast' | 'library' | 'solar' | 'gallery' | 'hall' | 'guard' | 'plain' | 'crown';

export interface FurnishOptions {
  storeys: Storeys;
  chance(name: string): number;
  hasVault(room: Room): boolean;
  hasWindow(floor: number, cell: string, side: number): boolean;
  lamps: readonly Lamp[];
  workRooms: WorkRooms;
  /** What the door leaves of a room take up, standing open. */
  leavesIn(room: string): readonly Footprint[];
  /** Where somebody is to stand at a lever, by the room. */
  atLevers?: readonly { room: string; own: Footprint }[];
  /** Rooms furnished by something else, such as the chapel: left alone here. */
  apart?: ReadonlySet<string>;
  /** The niches in the spiral stairs' walls (#213): the house's shield hangs in each. */
  niches?: readonly Niche[];
}

/** Clear floor left round a carpet, and between a run's walls and a table's space. */
const ROUND_CARPET = 0.18;
/** The foot of a tapestry, over the floor. */
const TAPESTRY_FOOT = 0.22;
const EYE = 0.8;
/** What is left by a door is no further from it than this. */
const BY_DOOR = 3;
const BEFORE_ROW = 0.7;
/** The honey put up for the winter: so many rows besides the larder's, each seen from within so far, this near to straight ahead and on a wall this square to them, by whoever goes by. */
const HONEY = { rows: 4, seen: 5, ahead: 0.75, square: 0.35 } as const;
/** What can go under a sheet where it stands: nothing that there is ever something to take on, or that a room is named by. */
const TO_COVER: ReadonlySet<FurnishingKind> = new Set<FurnishingKind>(['Globe', 'Dresser', 'Wardrobe', 'Washstand', 'Folding screen', 'Day bed', 'Card table', 'Cart', 'Tack rail', 'Portrait painting', 'Landscape painting']);
/** A chair under a dust sheet, and how far from its wall it stands. */
const SHEETED_CHAIR = { chair: { kind: 'High-backed chair', width: 0.36, length: 0.32, version: 0, isPutUp: true }, out: 0.24 } as const satisfies { chair: Model; out: number };
interface Step { readonly x: number; readonly y: number; readonly way: number }
/** How many of those steps have a place of a wall before them, the nearer the more. */
const aheadOf = (steps: readonly Step[], [u, v]: readonly [number, number], facing: number): number => steps.reduce((sum, { x, y, way }) => {
  const [dx, dy] = [u - x, v - y];
  const far = Math.hypot(dx, dy);
  if (far >= HONEY.seen || dx * Math.cos(way) + dy * Math.sin(way) <= HONEY.ahead * far) return sum;
  // How squarely the wall faces them: along it a row is hardly seen.
  const square = -(dx * Math.cos(facing) + dy * Math.sin(facing)) / far;
  return square < HONEY.square ? sum : sum + square * (1 - far / (2 * HONEY.seen));
}, 0);
/** What is lower than this may stand under a window: 80 cm. */
const LOW_SILL = 0.4;
/** No place to put anything down. */
const ON_THE_WAY: ReadonlySet<string> = new Set(['straightStair', 'stairwell', 'stairTower', 'bridge']);
/** What is stored below the ground is of so many sorts. */
const SORTS_BELOW = 4;
/** A few candles on a table: less than a candelabrum. */
const MOST_CANDLELIT = 3;
const CANDLELIGHT = { strength: 0.6, reach: 4.5 };
/** A kitchen's hearth: as a fireplace, and a little more. */
const HEARTHLIGHT = { strength: 1.5, reach: 6.5 };
/** More portraits than this in a room and it would be a gallery of them. */
const FEW_PORTRAITS = 3;
const WORK: ReadonlySet<Purpose> = new Set<Purpose>(['kitchen', 'stable', 'store room', 'dungeon', 'dungeon cell', 'nursery', 'own room', 'mill', 'strongroom']);
/** The foot of the taller sort of painting: what is lower than this may stand under one. */
const PICTURE_FOOT = 0.56;
/** A table and its benches are met as one block this wide: a little less than they are, to leave a way between them and a pier. */
const TABLE_BLOCK = 0.68;
/** A bookshelf is this deep, and nothing on a wall is deeper but a suit of armour. */
const DEEPEST = 0.15;

const LEVELS = { banner: { width: 0.5, height: 1.05 } };
/** Rooms large enough for a great canvas, on a wall this much wider than it. */
const GREAT_ROOMS: ReadonlySet<Use> = new Set(['feast', 'gallery', 'solar', 'crown']);
const GREAT_ROOM = 0.2;

export function furnish({ storeys, chance, hasVault, hasWindow, lamps, workRooms, leavesIn: leavesOnly, atLevers = [], apart = new Set(), niches = [] }: FurnishOptions): RoomFurnishings {
  const leavesIn = (room: string) => [...leavesOnly(room), ...atLevers.flatMap((one) => (one.room === room ? [one.own] : []))];
  const { plan } = storeys;
  const only = onlyPurposes(plan);
  const models: Model[] = [];
  const numbers = new Map<string, number>();
  const pieces: Furnishing[] = [];
  const candles: RoomLamp[] = [];
  const fires: RoomLamp[] = [];
  const onRoute = keptClear(plan);
  /** Cells with a way through a wall in any of their sides, or a stair: these are walked through. So are those by a grille, to look through it. */
  const waysAt = new Set(plan.openings.filter(({ kind }) => kind !== 'open').flatMap(({ floor, between }) => between.map((cell) => `${floor} ${cell}`)));
  for (const { floor, cell } of plan.gates) waysAt.add(`${floor} ${cell}`);
  for (const { floor, between } of storeys.grilles) for (const cell of between) waysAt.add(`${floor} ${cell}`);
  /** A castle keeps to two of the tapestry designs, and to a few versions of anything. */
  const designs = [...TAPESTRY_DESIGNS].sort((a, b) => chance(`tapestries ${a}`) - chance(`tapestries ${b}`)).slice(0, 2);

  /** Whose castle this is, if anybody's: its carpets, banners and tapestries are dyed in their livery. */
  const ownHouse = houseOf(plan.seed);
  /** What it can afford (#213). */
  const living = livingOf(plan.recipe.means);
  const { yarn, ware } = living;
  function add(given: Model, room: Room, at: Place, facing: number, block: Furnishing['block'] = null, more?: readonly Block[]) {
    // A house's banners come in two forms of its arms (`liveryArms`), so two versions, each made once.
    const model: Model = {
      ...given,
      ...(LIVERY_KINDS.has(given.kind) && { ...(ownHouse && { livery: ownHouse, ...(given.kind === 'Banner' && { version: given.version % 2 }) }), ...(yarn && given.kind !== 'Banner' && { yarn }) }),
      ...(ware && given.furniture && { furniture: { ...given.furniture, ware } }),
      ...(ware && given.kind === 'Trestle table' && { ware }),
    };
    const key = modelKey(model);
    if (!numbers.has(key)) {
      numbers.set(key, models.length);
      models.push(model);
    }
    pieces.push({ model: numbers.get(key)!, room: room.id, at, facing, block, ...(more && { more }) });
  }

  const lanes = new Map<string, Lanes>();
  /** What something solid takes up of a floor. */
  function blockAt([x, y]: readonly [number, number], facing: number, { width, from, to }: Pick<Block, 'width' | 'from' | 'to'>): Footprint {
    const [fx, fy] = [Math.cos(facing), Math.sin(facing)];
    return { at: [x + (fx * (from + to)) / 2, y + (fy * (from + to)) / 2], run: [-fy, fx], long: width / 2, wide: (to - from) / 2 };
  }
  /** Whether something solid can stand somewhere on a room's floor and leave its doorways and its necks clear, and the lanes between its doorways too, unless it is walked round. */
  function isOffLanes(room: Room, [x, y]: readonly [number, number], facing: number, { width, from, to }: Block, isWalkedRound = false): boolean {
    if (!lanes.has(room.id)) lanes.set(room.id, lanesOf(storeys, room));
    const own = blockAt([x, y], facing, { width, from, to });
    const { doorways, necks, between } = lanes.get(room.id)!;
    return !atLevers.some((lever) => lever.room === room.id && overlaps(lever.own, own)) && ![...doorways, ...necks, ...(isWalkedRound ? [] : between)].some((lane) => overlaps(lane, own));
  }

  const baseOf = (floor: number) => (floor - 1) * FLOOR;
  const version = (name: string, count: number) => Math.floor(chance(`version ${name}`) * count);

  /** Cells in straight rows, each open to the next: what a long table or carpet can lie along. */
  function rowsOf(room: Room, isFree: (cell: string) => boolean): { cells: string[]; way: number }[] {
    const free = new Set(storeys.levelCells(room).filter((id) => storeys.cells.get(id)!.cell.shape === 'tiltedSquare' && isFree(id)));
    const next = (id: string, way: number) => {
      const { centre: [x, y] } = storeys.cells.get(id)!;
      return storeys.cells.get(id)!.sides.find(({ beyond, length }) => {
        if (!beyond || !free.has(beyond) || length < 1.5) return false;
        const [bx, by] = storeys.cells.get(beyond)!.centre;
        return Math.cos(Math.atan2(by - y, bx - x) - way) > 0.999;
      })?.beyond;
    };
    return [Math.PI / 4, -Math.PI / 4].flatMap((way) => [...free].filter((id) => !next(id, way + Math.PI)).map((first) => {
      const cells = [first];
      for (let id = next(first, way); id; id = next(id, way)) cells.push(id);
      return { cells, way };
    })).sort((a, b) => b.cells.length - a.cells.length);
  }

  const middleOf = (cells: readonly string[]) => {
    const [[ax, ay], [bx, by]] = [storeys.cells.get(cells[0])!.centre, storeys.cells.get(cells.at(-1)!)!.centre];
    return [(ax + bx) / 2, (ay + by) / 2] as const;
  };
  /** A tilted square's side. */
  const CELL = Math.SQRT2 * 1.2071;

  function layRug(room: Room, cells: readonly string[], way: number, kind: 'Large rug' | 'Runner') {
    // Nobody hides a hall's chequered floor; and the great square stones are shown, and trodden on with care.
    if (['Chequered tile floor', 'Slab floor'].includes(floorOf(room, workRooms, chance, plan)) || chance(`spared rug ${room.id}`) >= (living.rugs ?? 1)) return;
    const fit = fitCarpet(kind === 'Runner'
      ? { width: 0.7, length: cells.length * CELL - 0.5 }
      : { width: CELL - (HALF_WALL + ROUND_CARPET) * 2, length: Math.min(2, cells.length) * CELL - (HALF_WALL + ROUND_CARPET) * 2 }, kind);
    if (!fit) return;
    const own = kind === 'Runner' ? cells : cells.slice(0, 2);
    add({ kind, width: fit.width, length: fit.length, version: version(`rug ${room.id}`, 2) }, room, [...middleOf(own), baseOf(room.floor)], way);
  }

  /** Tables along rows of cells that nobody has to walk through, nor to come to a dumb waiter by, never two rows side by side with no way between. */
  function layTables(room: Room, most: number, longest: number): Set<string> {
    const taken = new Set<string>();
    // The floor by the crown is wanted for whoever sleeps there, and for a fox behind him.
    if (crownHookIn(storeys)?.room === room.id) return taken;
    for (const { cells, way } of rowsOf(room, (id) => !onRoute.has(`${room.floor} ${id}`) && !waysAt.has(`${room.floor} ${id}`) && !isBeforeSpit(storeys, room.id, id))) {
      if (most <= 0) break;
      if (cells.some((id) => taken.has(id) || nearFire(room, id))) continue;
      const own = cells.slice(0, longest);
      const fit = fitBanquetTable({ width: CELL - HALF_WALL * 2, length: own.length * CELL - HALF_WALL * 2 });
      if (!fit) continue;
      const length = fit.length;
      const block: Block = { width: TABLE_BLOCK, from: -length / 2, to: length / 2, height: 0.42 };
      if (!isOffLanes(room, middleOf(own), way, block, true)) continue;
      own.forEach((id) => taken.add(id));
      add({ kind: 'Trestle table', width: fit.width, length, version: version(`table ${room.id} ${own[0]}`, 2) }, room, [...middleOf(own), baseOf(room.floor)], way, block);
      most--;
    }
    return taken;
  }

  const nearFire = (room: Room, id: string) => {
    const { centre: [x, y] } = storeys.cells.get(id)!;
    return lamps.some((lamp) => lamp.kind === 'Fireplace' && lamp.room === room.id && Math.hypot(lamp.at[0] - x, lamp.at[1] - y) < 1);
  };

  interface PlainWall { /** What is free of it. */ length: number; middle: readonly [number, number]; facing: number; floor: number; hasStand: boolean; name: string; cell: string; side: Side; /** Whether neither end is a sharp corner, where a pier may stand close before it: so that something deep or wide can go there. */ isBroad: boolean }
  /** How much of a wall is lost at a corner, for things that stand up to `DEEPEST` out from it. */
  const clearOf = ({ from, to }: Corner) => {
    const angle = to - from;
    return Math.max(0.25, HALF_WALL / Math.tan(angle / 2) + (angle < Math.PI / 2 - 0.01 ? DEEPEST / Math.tan(angle) : 0));
  };

  /** The walls of a room with nothing in them or on them yet; for what is low, under a window or a torch as well. */
  function plainWalls(room: Room, isLow = false): PlainWall[] {
    const own = lamps.filter((lamp) => lamp.room === room.id);
    return storeys.levelCells(room).flatMap((id) => {
      const { sides } = storeys.cells.get(id)!;
      return Array.from({ length: storeys.topFloorOf(room, id) - room.floor + 1 }, (_, i) => room.floor + i).flatMap((floor) => sides.flatMap((side, i): PlainWall[] => {
        const stand = storeys.standing(floor, id, side);
        if (stand.kind !== 'wall' || stand.opening || side.length < 0.99 || (!isLow && hasWindow(floor, id, i)) || isAtLiftHead(plan, floor, id)) return [];
        const [nx, ny] = leftOf(direction(side.from, side.to));
        const facing = Math.atan2(ny, nx);
        // Clear of the piers at its ends, and of the next wall where that leans in over a sharp corner.
        const [before, after] = [sides[(i + sides.length - 1) % sides.length], sides[(i + 1) % sides.length]];
        const corners = [cornerOf(before.from, side.from, side.to), cornerOf(side.from, side.to, after.to)];
        const [start, end] = corners.map(clearOf);
        const [length, along] = [side.length - start - end, (side.length + start - end) / 2 / side.length];
        const middle = [side.from[0] + (side.to[0] - side.from[0]) * along + nx * HALF_WALL, side.from[1] + (side.to[1] - side.from[1]) * along + ny * HALF_WALL] as const;
        const near = own.filter(({ at }) => Math.abs(at[2] + storeys.dropOf(room) - baseOf(floor)) < 1.5 && Math.hypot(at[0] - middle[0], at[1] - middle[1]) < side.length * 0.55);
        if (near.some(({ kind }) => (!isLow && kind === 'Wall torch') || (isLow && kind === 'Floor candelabrum') || kind === 'Fireplace')) return [];
        return [{ length, middle, facing, floor, hasStand: near.length > 0, name: `${room.id} ${id} ${i} ${floor}`, cell: id, side, isBroad: corners.every(({ from, to }) => to - from > Math.PI / 2 - 0.01) }];
      }));
    });
  }

  function hangTapestry(room: Room, { length, middle, facing, floor, name }: PlainWall): boolean {
    const wall = { width: length, height: hasVault(room) ? 1.12 : 1.3 };
    // In plain yarn it has no picture, nor anybody's arms, and is as large as there is wall for.
    const design = yarn === 'undyed' || yarn === 'close' ? 'Millefleur' : designs[version(`tapestry ${name}`, 2)];
    const fit = fitTapestry(wall, design);
    if (!fit) return false;
    add({ kind: 'Tapestry', width: fit.width, length: fit.height, version: version(`folds ${name}`, 3), design, ...(design === 'Arms and supporters' && { house: { seed: plan.seed, house: 0 } }) }, room, [...middle, baseOf(floor) + TAPESTRY_FOOT], facing);
    return true;
  }
  // Paintings (docs/PAINTINGS.md): the castle owns a few, each hung in several places, never twice in one room.
  const owned = collectionOf(plan.seed);
  const collection = [...owned, ...(plan.rooms.some(({ purpose }) => purpose === 'portrait gallery') ? ancestorsOf(plan.seed) : []), ...(living.paintings ? fewOf(living.paintings) : [])];
  /** What a house that has few pictures has of them. */
  const few = [...collection.keys()].slice(collection.length - fewOf(living.paintings ?? []).length);
  const hungIn = new Map<string, Set<number>>();
  const timesHung = collection.map(() => 0);
  /** The painting least hung so far that this room has not got, from among `from`. */
  function choosePainting(room: Room, name: string, from: readonly number[]): number | undefined {
    const here = hungIn.get(room.id) ?? new Set<number>();
    const open = from.filter((k) => !here.has(k));
    if (!open.length) return undefined;
    const least = Math.min(...open.map((k) => timesHung[k]));
    const fewest = open.filter((k) => timesHung[k] === least);
    return fewest[Math.floor(chance(`painting ${name}`) * fewest.length)];
  }
  function hangChosen(room: Room, { length, middle, facing, floor, hasStand, name }: PlainWall, from: readonly number[]): boolean {
    // A great canvas only in a large room, on a wide wall with nothing before it.
    const isGreatRoom = GREAT_ROOMS.has(uses.get(room.id) ?? 'plain') && !hasStand && !lowBefore.has(name);
    const fits = from.filter((k) => {
      const { width } = sizeOf(collection[k]);
      return collection[k].size === 'Great canvas' ? isGreatRoom && length >= width + GREAT_ROOM : width <= length;
    });
    const k = choosePainting(room, name, fits);
    if (k === undefined) return false;
    const choice = collection[k];
    const { width, height } = sizeOf(choice);
    hungIn.set(room.id, (hungIn.get(room.id) ?? new Set()).add(k));
    timesHung[k]++;
    add({ kind: UPRIGHT.has(choice.subject) ? 'Portrait painting' : 'Landscape painting', width, length: height, version: 0, painting: choice }, room, [...middle, baseOf(floor) + EYE + 0.04 - height / 2], facing);
    return true;
  }
  const strangers = owned.flatMap((_, k) => (k < COLLECTION.portraits ? [] : [k]));
  const family = owned.flatMap((_, k) => (k < COLLECTION.portraits ? [k] : []));
  /** Anything of the collection but the family's portraits, which hang in the great hall and the galleries. */
  function hangPainting(room: Room, wall: PlainWall): boolean {
    // A plan that asked for pictures has them, whatever they cost.
    if (living.paintings && room.purpose !== 'portrait gallery') {
      return (few.length > 0 && chance(`painted ${wall.name}`) < 0.25 && hangChosen(room, wall, few)) || hangHomely(room, wall);
    }
    const portraits = [...collection.keys()].filter((k) => UPRIGHT.has(collection[k].subject));
    if (room.purpose === 'portrait gallery') return hangChosen(room, wall, portraits);
    if (only.has('portrait gallery')) return hangChosen(room, wall, (hungIn.get(room.id)?.size ?? 0) < FEW_PORTRAITS ? strangers : strangers.filter((k) => !portraits.includes(k)));
    return hangChosen(room, wall, uses.get(room.id) === 'gallery' ? [...family, ...strangers] : strangers);
  }
  /** What a house without pictures has on its walls. All of a corridor's is of one sort, for it is known by that. */
  function hangHomely(room: Room, { length, middle, facing, floor, name }: PlainWall): boolean {
    const kinds = living.homely ?? [];
    // Where it is only cloaks on pegs, most walls are bare.
    if (!kinds.length || lowBefore.has(name) || (kinds.length === 1 && chance(`bare ${name}`) >= 0.3)) return false;
    const kind: HomelyKind = room.purpose === 'nursery' && kinds.includes('Drawings') ? 'Drawings' : kinds[Math.floor(chance(room.kind === 'corridor' ? `homely ${room.id}` : `homely ${name}`) * kinds.length)];
    const design = taste.designOf(kind, room.id, floor);
    // High up on the wall of a hall there is nobody to reach a peg.
    if (floor > room.floor) return false;
    const size = sizesOf(kind, design).find(({ width }) => width <= length);
    if (size) add({ kind, width: size.width, length: size.height, version: 0, furniture: { design, timber: taste.timber, depth: size.depth } }, room, [...middle, baseOf(floor)], facing);
    return size !== undefined;
  }
  /** Portraits of the castle's house, in its colours and under its arms, on the widest free walls of a hall's floor. */
  function hangHouse(room: Room) {
    if (living.paintings) return;
    const walls = plainWalls(room).filter(({ floor, name }) => floor === room.floor && !armed.has(name) && !lowBefore.has(name));
    let hung = 0;
    for (const wall of walls.sort((a, b) => b.length - a.length || (a.name < b.name ? -1 : 1))) {
      if (hung === 2) break;
      if (hangChosen(room, wall, family)) {
        armed.add(wall.name);
        hung++;
      }
    }
  }
  function hangBanner(room: Room, wall: PlainWall): boolean {
    const { length, middle, facing, floor, name } = wall;
    const { width, height } = LEVELS.banner;
    if (chance(`spared banner ${name}`) >= (living.banners ?? 1)) return chance(`cloth ${name}`) < 0.6 && hangTapestry(room, wall);
    if (width > length) return false;
    add({ kind: 'Banner', width, length: height, version: version(`banner ${room.id} ${name}`, 3) }, room, [...middle, baseOf(floor) + (floor > room.floor ? 0.35 : 0.42)], facing);
    return true;
  }
  function standShelf(room: Room, { length, middle, facing, floor, hasStand, name }: PlainWall): boolean {
    if (hasStand || length < 1) return false;
    const fit = fitBookshelf({ width: length, height: hasVault(room) ? 1.21 : 1.5 });
    if (!fit) return false;
    const block: Block = { width: fit.width, from: 0, to: DEEPEST, height: fit.height };
    if (floor === room.floor && !isOffLanes(room, middle, facing, block)) return false;
    add({ kind: 'Bookshelf', width: fit.width, length: fit.height, version: version(`books ${name}`, 4) }, room, [...middle, baseOf(floor)], facing, block);
    return true;
  }

  // Arms on the walls (docs/ARMS.md). A castle keeps to a few sorts, so that each is made once and drawn at once.
  const { seed } = plan;
  /** The same list in the castle's own order. */
  const shuffled = <T extends string>(all: readonly T[]) => [...all].sort((a, b) => chance(`arms ${a}`) - chance(`arms ${b}`));
  /** Each house has its own form of shield. */
  const forms = shuffled(SHIELD_FORMS);
  const shortArms = shuffled(['Sword', 'Axe', 'Mace']).slice(0, 2);
  const [longArms] = shuffled(['Spear', 'Halberd']);
  /** Displays are hung about this high, if there is room over them. */
  const ARMS_MIDDLE = 0.94;

  function hangDisplay(room: Room, { length, middle, facing, floor }: PlainWall, display: Display, house = 0): boolean {
    // As high as a tapestry's top, and no lower than its foot.
    const most = hasVault(room) ? 1.12 : 1.3;
    const fit = fitDisplay({ width: length, height: most }, display);
    if (!fit) return false;
    const up = Math.min(ARMS_MIDDLE - fit.height / 2, TAPESTRY_FOOT + most - fit.height);
    add({ kind: display.kind, width: fit.width, length: fit.height, version: 0, arms: { seed, house, display } }, room, [...middle, baseOf(floor) + up], facing);
    return true;
  }
  /** Those hung so far of the guests' houses, which take turns. */
  let guestShields = 0;
  /** One shield, of a guest's house now and then. */
  function hangShield(room: Room, wall: PlainWall): boolean {
    if (living.hasNoShow) return hangHomely(room, wall);
    const house = chance(`guest shield ${wall.name}`) < 0.35 ? 1 + (guestShields % (HOUSES - 1)) : 0;
    const isHung = hangDisplay(room, wall, { kind: 'Shield', shield: forms[house] }, house);
    if (isHung && house) guestShields++;
    return isHung;
  }
  function hangWeapon(room: Room, wall: PlainWall): boolean {
    if (living.hasNoShow) return hangHomely(room, wall);
    return hangDisplay(room, wall, { kind: 'Weapon', weapon: chance(`weapon ${wall.name}`) < 0.5 ? longArms : shortArms[0] });
  }
  /** Whether arms on a room's walls are only for show, in a house that has none for that. */
  const isShow = (room: Room) => living.hasNoShow === true && (ware === 'humble' || useOf(room) !== 'guard');
  function hangCrossed(room: Room, wall: PlainWall): boolean {
    if (isShow(room)) return hangHomely(room, wall);
    const cross = (weapon: Weapon) => hangDisplay(room, wall, { kind: 'Crossed weapons', weapon, shield: SHIELD_BEFORE[weapon] });
    return (chance(`crossed ${wall.name}`) < 0.4 && cross(longArms)) || cross(shortArms[version(`arms ${wall.name}`, 2)]);
  }
  /** The largest fan of weapons that fits, or a crossed pair on a narrow wall. */
  function hangTrophy(room: Room, wall: PlainWall): boolean {
    if (isShow(room)) return (chance(`cloth for arms ${wall.name}`) < 0.5 && hangTapestry(room, wall)) || hangHomely(room, wall);
    // A small one now and then in a guard room, for there may be several.
    const isLarge = wall.isBroad && (useOf(room) !== 'guard' || chance(`trophy ${wall.name}`) < 0.65);
    return (isLarge && hangDisplay(room, wall, { kind: 'Trophy', weapon: 'Spear', shield: 'Heater shield' })) || hangDisplay(room, wall, { kind: 'Trophy', weapon: 'Sword', shield: 'Round shield' }) || hangCrossed(room, wall);
  }
  function standRack(room: Room, wall: PlainWall): boolean {
    const { length, middle, facing, floor, hasStand, isBroad } = wall;
    if (ware === 'humble') return hangHomely(room, wall);
    const fit = hasStand || !isBroad ? undefined : fitWeaponRack({ width: length, height: hasVault(room) ? 1.21 : 1.5 });
    if (!fit) return false;
    const block: Block = { width: fit.width, from: 0, to: WEAPON_RACK.depth, height: fit.height };
    if (floor === room.floor && !isOffLanes(room, middle, facing, block)) return false;
    add({ kind: 'Weapon rack', width: fit.width, length: fit.height, version: 0, arms: { seed, house: 0 } }, room, [...middle, baseOf(floor)], facing, block);
    return true;
  }
  /** Walls that already have arms on them, or furniture before them that leaves no room over it. */
  const armed = new Set<string>();
  /** Walls with something low before them, over which a picture may hang. */
  const lowBefore = new Set<string>();
  /** Where the suits of armour stand so far. */
  const suits: { room: string; floor: number; own: Footprint }[] = [];
  /** Suits of armour against the walls of cells that nobody walks through. */
  function standArmour(room: Room, most: number, taken: ReadonlySet<string> = new Set()) {
    if (living.armour && !(living.armour === 'by the gate' && room.kind === 'gateHall')) return;
    const stand: Block = { width: ARMOUR.width, from: 0, to: ARMOUR.depth, height: ARMOUR.height };
    const walls = plainWalls(room).filter(({ cell, floor, length, hasStand, isBroad, name, middle, facing }) => floor === room.floor && !hasStand && isBroad && length >= ARMOUR.width + 0.1 && !armed.has(name)
      && !taken.has(cell) && !onRoute.has(`${floor} ${cell}`) && !waysAt.has(`${floor} ${cell}`) && !nearFire(room, cell) && isOffLanes(room, middle, facing, stand));
    let stood = 0;
    for (const { middle, facing, floor, name } of walls.sort((a, b) => chance(`armour ${a.name}`) - chance(`armour ${b.name}`))) {
      if (stood >= most) break;
      const own = blockAt(middle, facing, stand);
      // Not in another by the same corner.
      if (suits.some((other) => other.room === room.id && other.floor === floor && overlaps(other.own, own))) continue;
      suits.push({ room: room.id, floor, own });
      stood++;
      add({ kind: 'Suit of armour', width: ARMOUR.width, length: ARMOUR.height, version: 0, arms: { seed, house: 0 } }, room, [...middle, baseOf(floor)], facing, stand);
      armed.add(name);
    }
  }
  /** What stands by the walls of a poor house's halls, which would be empty without: people sit there, and work there, and it is where things are kept. */
  function crowd(room: Room, kinds: readonly FurnitureKind[], taken: ReadonlySet<string>) {
    const own: Footprint[] = waiterFloorIn(storeys, room.id);
    kinds.forEach((kind, nth) => {
      const design = taste.designOf(kind, room.id, nth);
      const walls = plainWalls(room, true).filter(({ cell, floor, name, hasStand }) => floor === room.floor && !hasStand && !armed.has(name) && !taken.has(cell) && !onRoute.has(`${floor} ${cell}`) && !waysAt.has(`${floor} ${cell}`) && !nearFire(room, cell));
      for (const { length, middle, facing, name, cell, side, floor } of walls.sort((a, b) => chance(`crowd ${nth} ${a.name}`) - chance(`crowd ${nth} ${b.name}`))) {
        const isUnderWindow = hasWindow(floor, cell, storeys.cells.get(cell)!.sides.indexOf(side));
        const size = sizesOf(kind, design).find(({ width, height }) => width <= length && !(isUnderWindow && height > LOW_SILL));
        if (!size) continue;
        const block: Block = { width: size.width, from: 0, to: size.depth, height: size.height };
        const stands = blockAt(middle, facing, block);
        if (!isOffLanes(room, middle, facing, block) || [...own, ...leavesIn(room.id)].some((other) => overlaps(other, stands))) continue;
        own.push(stands);
        add({ kind, width: size.width, length: size.height, version: 0, furniture: { design, timber: taste.timber, depth: size.depth } }, room, [...middle, baseOf(floor)], facing, block);
        armed.add(name);
        return;
      }
    });
  }
  /** Over the high end of a hall, which is where its longest table ends furthest from the way in, and over and beside its fire. */
  function armHall(room: Room, tables: ReadonlySet<string>) {
    const walls = plainWalls(room);
    const hang = (hangOne: (room: Room, wall: PlainWall) => boolean, found: readonly PlainWall[], most: number) => {
      for (const wall of found.filter(({ name }) => !armed.has(name)).slice(0, most)) if (hangOne(room, wall)) armed.add(wall.name);
    };
    const byDistance = ([x, y]: readonly number[], floors: (floor: number) => boolean, reach: number) => walls
      .filter(({ floor }) => floors(floor)).map((wall) => ({ wall, far: Math.hypot(wall.middle[0] - x, wall.middle[1] - y) }))
      .filter(({ far }) => far < reach).sort((a, b) => a.far - b.far || (a.wall.name < b.wall.name ? -1 : 1)).map(({ wall }) => wall);
    const isLow = (floor: number) => floor === room.floor;
    for (const { kind, at } of lamps.filter((lamp) => lamp.room === room.id)) {
      if (kind !== 'Fireplace') continue;
      hang(hangTrophy, byDistance(at, (floor) => floor === room.floor + 1, 0.4), 1);
      hang(hangCrossed, byDistance(at, isLow, 2.2), 2);
    }
    const [row] = rowsOf(room, (id) => tables.has(id));
    if (row) {
      const way = plan.openings.find(({ floor, between, kind }) => kind !== 'open' && floor === room.floor && between.some((id) => room.cells.includes(id)));
      const door = way && storeys.cells.get(way.between[0])?.centre;
      const ends = [row.cells[0], row.cells.at(-1)!].map((id) => storeys.cells.get(id)!.centre);
      const far = ([x, y]: readonly number[]) => (door ? Math.hypot(x - door[0], y - door[1]) : 0);
      hang(hangTrophy, byDistance(far(ends[0]) >= far(ends[1]) ? ends[0] : ends[1], isLow, 2.2), 2);
    }
    // With neither a fire nor a table by a wall, a great hall has them on its widest, one over the other: the lower may be
    // where a door swings.
    if (room.kind === 'greatHall' && !walls.some(({ name }) => armed.has(name))) {
      const widest = [...walls].sort((a, b) => b.length - a.length || (a.name < b.name ? -1 : 1));
      for (const up of [0, 1]) hang(hangTrophy, widest.filter(({ floor }) => floor === room.floor + up), 1);
    }
  }

  /** What goes on each wall of a room, by the share of its walls that get it. */
  type OnWalls = readonly (readonly [(room: Room, wall: PlainWall) => boolean, number])[];
  function dressWalls(room: Room, low: OnWalls, high: OnWalls = low) {
    for (const wall of plainWalls(room)) {
      // Up a bell tower one looks at its bells.
      if (armed.has(wall.name) || (room.rises && wall.floor > room.floor)) continue;
      if (lowBefore.has(wall.name)) {
        if (chance(`over ${wall.name}`) < 0.55) hangPainting(room, wall);
        continue;
      }
      let roll = chance(`wall ${wall.name}`);
      for (const [hang, share] of wall.floor === room.floor ? low : high) {
        roll -= share;
        if (roll < 0) {
          // A narrow wall, too small for what was rolled, may still have a picture.
          if (!hang(room, wall) && wall.length < 1 && chance(`instead ${wall.name}`) < 0.4) hangPainting(room, wall);
          break;
        }
      }
    }
  }

  /** A room of one octagon: a tower's, or a round chamber. */
  const isOctagon = (room: Room) => room.cells.length === 1 && storeys.cells.get(room.cells[0])!.cell.shape === 'octagon';

  /** What a room is dressed as that a heist's plan asked for. Its work rooms are chosen before, and its chapel is a feature of its own. */
  const ASKED_USES: Partial<Record<RoomPurpose, Use>> = { strongroom: 'strongroom', dungeon: 'dungeon', 'dungeon cell': 'dungeon cell', nursery: 'nursery', 'own room': 'own room', library: 'library', 'great hall': 'feast', 'guard room': 'guard', 'portrait gallery': 'gallery', 'best bedchamber': 'solar', study: 'plain', 'games room': 'plain', 'bath room': 'plain', 'bell tower': 'plain', mill: 'mill' };
  function useOf(room: Room): Use {
    const asked = room.purpose && ASKED_USES[room.purpose];
    if (asked) return asked;
    const use = affordedUse(room, ownUseOf(room));
    // Nothing that would be taken for the only one of its kind.
    if ((use === 'library' && only.has('library')) || (use === 'feast' && room.kind !== 'greatHall' && only.has('great hall'))) return 'gallery';
    return use === 'guard' && room.kind !== 'gateHall' && only.has('guard room') ? 'plain' : use;
  }
  /** A room of books only where the house has them; and in the poorest every spare room is lived in. */
  function affordedUse(room: Room, use: Use): Use {
    if (workRooms.has(room.id)) return use;
    const isSpare = room.kind === 'chamber' || room.kind === 'towerRoom' || room.kind === 'destinationRoom';
    if (use === 'library' && living.hasNoLibrary) return room.kind !== 'destinationRoom' ? 'plain' : ware === 'humble' ? 'parlour' : 'gallery';
    return ware === 'humble' && isSpare && (use === 'gallery' || use === 'guard') ? room.kind === 'destinationRoom' ? 'parlour' : 'plain' : use;
  }
  function ownUseOf(room: Room): Use {
    const work = workRooms.get(room.id);
    if (work) return work.use;
    if (storeys.dropOf(room) > 0) return 'feast';
    const roll = chance(`use ${room.id}`);
    // What would be a solar over it is another room on the ground floor.
    const isLow = room.floor < LOWEST_BEDCHAMBER;
    switch (room.kind) {
      case 'topRoom': return 'crown';
      case 'greatHall': return 'feast';
      case 'gateHall': return 'guard';
      case 'cellar': case 'storeRoom': return room.id === plan.wetCellar?.room ? 'hall' : 'store room';
      case 'destinationRoom': return roll < 0.28 ? 'library' : roll < (isLow ? 0.65 : 0.52) ? 'feast' : roll < 0.78 && !isLow ? 'solar' : 'gallery';
      case 'chamber': case 'towerRoom':
        if (isWayThrough(room)) return roll < 0.14 ? 'library' : roll < 0.4 ? 'gallery' : roll < 0.5 ? 'guard' : 'plain';
        return isOctagon(room) ? 'plain' : roll < 0.16 ? 'library' : roll < 0.5 ? (!isLow ? 'solar' : roll < 0.24 ? 'guard' : 'plain') : roll < 0.62 ? 'gallery' : roll < 0.74 ? 'guard' : 'plain';
      default: return 'hall';
    }
  }

  /** A desk with a book on it, or a chair, in the middle of a cell that is not walked through, facing the room's middle. */
  function standInCorner(room: Room, kind: 'Lectern' | 'High-backed chair', taken: ReadonlySet<string>) {
    const [mx, my] = room.cells.reduce(([x, y], id) => {
      const { centre } = storeys.cells.get(id)!;
      return [x + centre[0] / room.cells.length, y + centre[1] / room.cells.length];
    }, [0, 0]);
    const free = room.cells.filter((id) => storeys.cells.get(id)!.cell.shape === 'tiltedSquare' && !taken.has(id) && !onRoute.has(`${room.floor} ${id}`) && !waysAt.has(`${room.floor} ${id}`) && !nearFire(room, id));
    if (!free.length || room.cells.length < 3) return;
    const id = free[Math.floor(chance(`desk ${room.id}`) * free.length)];
    const [x, y] = storeys.cells.get(id)!.centre;
    const facing = Math.hypot(mx - x, my - y) > 0.1 ? Math.atan2(my - y, mx - x) : 0;
    const size = kind === 'Lectern' ? { width: 0.31, length: 0.25, height: 0.65 } : { width: 0.28, length: 0.23, height: 0.75 };
    const block: Block = { width: size.width, from: -size.length / 2, to: size.length / 2, height: size.height };
    if (isOffLanes(room, [x, y], facing, block)) add({ kind, width: size.width, length: size.length, version: 0 }, room, [x, y, baseOf(room.floor)], facing, block);
  }

  // The chambers' furniture (docs/FURNITURE.md).
  const taste = tasteOf(chance, ownHouse);
  /** What each room chosen so far is for. */
  const purposes = new Map<string, Purpose>();
  const besides = new Map<string, Set<string>>();
  for (const { floor, kind, between } of plan.openings) {
    const [one, other] = between.map((cell) => storeys.at(floor, cell));
    if (kind === 'open' || typeof one !== 'object' || typeof other !== 'object' || one === other) continue;
    for (const [a, b] of [[one.id, other.id], [other.id, one.id]]) besides.set(a, (besides.get(a) ?? new Set()).add(b));
  }

  /** Where one of the heist's crew comes into the room of their stop, if they come from another. */
  function doorOf({ id, cells, floor }: Room): [number, number] | undefined {
    const isIn = (spot: { floor: number; cell: string } | undefined) => spot !== undefined && spot.floor === floor && cells.includes(spot.cell);
    const stop = plan.critical?.stops.find((one) => one.given && one.room === id && !one.asked.wayIn);
    const way = plan.critical?.ways.find((one) => one.asked.to === stop?.asked.id);
    const before = way?.given ? way.rooms.at(-2) : undefined;
    const steps = walksOf(plan).flatMap((route) => route.flatMap((to, i) => (isIn(to) && i > 0 && !isIn(route[i - 1]) ? [[route[i - 1].cell, to.cell]] : [])));
    const isFrom = (cell: string) => { const beside = storeys.at(floor, cell); return typeof beside === 'object' && beside.id === before; };
    const doors = plan.openings.filter((one) => one.floor === floor && one.between.some((cell) => cells.includes(cell)));
    // The way from the window that is climbed to is not among the heist's ways, but furniture is kept off it too.
    const door = doors.find(({ between }) => before && between.some(isFrom)) ?? doors.find(({ between }) => steps.some((step) => step.every((cell) => between.includes(cell))));
    return door ? [(door.edge[0][0] + door.edge[1][0]) / 2, (door.edge[0][1] + door.edge[1][1]) / 2] : undefined;
  }

  /** Where the hearth of a great spit stands in its kitchen. */
  function greatHearthIn({ id }: Room): RoomOrder['greatHearth'] {
    const walls = spitWallsOf(storeys);
    if (walls?.kitchen.id !== id) return undefined;
    const { cell, side, middle, inwards } = walls.hearth;
    return { at: middle, facing: Math.atan2(inwards[1], inwards[0]), wall: `${cell} ${side}` };
  }

  /** What takes up floor in a room before its furniture: its open doors, and a strongroom's stand, or whoever sleeps by its crown. */
  function standsIn({ id, purpose }: Room): readonly Footprint[] {
    const hook = purpose === 'strongroom' ? crownHookIn(storeys) : undefined;
    if (hook) return [...leavesIn(id), keptFor(hook)];
    const stand = purpose === 'strongroom' ? standIn(storeys) : undefined;
    return stand ? [...leavesIn(id), { at: [stand[0], stand[1]], run: [1, 0], long: STAND_ROOM, wide: STAND_ROOM }] : leavesIn(id);
  }

  /** The middles of the doors in a jail that its furniture goes by. */
  function cellDoorsIn(room: Room): Point[] | undefined {
    const { dungeon } = plan;
    if (!dungeon || !isJail(room)) return undefined;
    const doors = dungeon.isOwnRoom ? dungeon.cells.map((_, i) => i) : isSprungByBat(plan.recipe) ? airyDoors(dungeon, storeys, leavesIn(room.id)) : undefined;
    return doors?.map((i): Point => { const [a, b] = dungeon.cells[i].edge; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; });
  }

  /** Whether the poorest house has the one there is of it yet. */
  const hasGood = (kind: FurnishingKind) => models.some((one) => one.kind === kind);
  /** Furnishes a room for a purpose, or for one that its size and place suggest. Says what for, if anything fits. */
  function furnishChamber(room: Room, asked?: Purpose): Purpose | undefined {
    // All that is stored below the ground is of a few sorts, the same in every cellar, so that it is drawn quickly.
    const store = room.floor < 1 ? 'below' : room.id;
    const own = (name: string) => chance(`${store} ${name}`);
    const isToBeClear = squaresToClear(plan).has(room.id);
    let floor = new RoomFloor({ storeys, room, hasWindow, lamps, leaves: standsIn(room) });
    const neighbours = new Set([...besides.get(room.id) ?? []].flatMap((id) => purposes.get(id) ?? []));
    const walls = plainWalls(room).filter((wall) => wall.floor === room.floor);
    const open: OpenWall[] = walls.map(({ name, side }) => ({ name, side }));
    const hasLamp = lamps.some((lamp) => lamp.room === room.id);
    const tallest = hasVault(room) ? 1.21 : 1.5;
    // A room too awkward for its first purpose has another.
    let [purpose, placed]: [Purpose, PlacedFurniture[]] = ['store room', []];
    const lived = (one: Purpose): Purpose => living.purposes?.[one] ?? one;
    const suited = () => asked ?? lived(purposeOf(room, floor.area, neighbours, own('purpose')));
    const isFree = (one: Purpose) => asked === one || !only.has(one as StopPurpose);
    const choices: readonly Purpose[] = isWayThrough(room) ? [suited(), ...THROUGH_INSTEAD] : asked && WORK.has(asked) ? isCell(room) || asked === 'nursery' ? [asked] : [asked, 'store room'] as const : asked && room.kind === 'destinationRoom' ? [asked] : [suited(), ...(room.floor < LOWEST_BEDCHAMBER ? [] : ['bedchamber'] as const), 'study', 'store room'] as const;
    const isAsked = room.purpose !== undefined;
    // What only one room is to be gives way to a parlour.
    for (purpose of isAsked ? choices : [...new Set(choices.map((one) => (isFree(one) ? one : 'parlour')))]) {
      const furnished = () => furnishRoom({ floor, walls: open, purpose, isByCourt: !!workRooms.get(room.id)?.isByCourt, taste, tallest, room: store, sorts: room.floor < 1 ? SORTS_BELOW : undefined, isLit: hasLamp, as: { isAsked, hasClock: hasClock(plan.recipe), hasNoFourPoster: !isAsked && only.has('best bedchamber') }, door: isToBeClear || purpose === 'bell tower' || purpose === 'cloister' ? doorOf(room) : undefined, cellDoors: cellDoorsIn(room), greatHearth: greatHearthIn(room), ...(plan.recipe.means !== 'any' && { living, ...(ware === 'humble' && { good: { bed: !hasGood('Single bed'), book: !hasGood('Chained book') } }) }), chance: own });
      placed = furnished();
      // With no space for its desk and a bookshelf in the end that is left for them, nobody would know the study for one: it is furnished as any other.
      if (isToBeClear && purpose === 'study' && !['Desk', 'Bookshelf'].every((kind) => placed.some((one) => one.kind === kind))) {
        floor = new RoomFloor({ storeys, room, hasWindow, lamps, leaves: standsIn(room), isClear: false });
        placed = furnished();
      }
      if (placed.length) break;
    }
    // In the family's vault, all but what would stand in the way to the crown.
    const hook = purpose === 'strongroom' ? crownHookIn(storeys) : undefined;
    const lanes = hook ? wayToHook(storeys, hook) : [];
    placed = placed.filter(({ width, depth, at: [x, y], facing }) => !lanes.some((lane) => overlaps({ at: [x + (Math.cos(facing) * depth) / 2, y + (Math.sin(facing) * depth) / 2], run: [-Math.sin(facing), Math.cos(facing)], long: width / 2, wide: depth / 2 }, lane)));
    // One chain is enough for anybody.
    if (purpose === 'dungeon cell') placed = placed.filter(({ kind }, i) => placed.findIndex((one) => one.kind === kind) === i);
    for (const { kind, design, width, depth, height, at, facing, wall } of placed) {
      const block = { width, from: 0, to: depth, height };
      if (kind === 'Lectern') {
        // It is made round its middle.
        const middle = [at[0] + (Math.cos(facing) * depth) / 2, at[1] + (Math.sin(facing) * depth) / 2] as const;
        add({ kind, width, length: depth, version: 0 }, room, [...middle, baseOf(room.floor)], facing, { width, from: -depth / 2, to: depth / 2, height });
        continue;
      }
      if (kind === 'Stalls') {
        // One can go in between the partitions, as far as the manger.
        const thick = metres(PARTITION);
        const each = (width - thick) / stallsIn(width / metres(1));
        const partitions = Array.from({ length: stallsIn(width / metres(1)) + 1 }, (_, k): Block => ({ width: thick, from: 0, to: depth, height: metres(1.35), aside: -(width - thick) / 2 + k * each }));
        add({ kind, width, length: height, version: 0, furniture: { design, timber: taste.timber, depth } }, room, [...at, baseOf(room.floor)], facing, { ...block, to: metres(MANGER.depth) }, partitions);
        if (wall) armed.add(wall);
        continue;
      }
      if (kind === 'Bookshelf') add({ kind, width, length: height, version: version(`books ${wall}`, 4) }, room, [...at, baseOf(room.floor)], facing, block);
      else add({ kind, width, length: height, version: 0, furniture: { design, timber: taste.timber, depth } }, room, [...at, baseOf(room.floor)], facing, block);
      if (wall) (height < PICTURE_FOOT && !WORK.has(purpose) ? lowBefore : armed).add(wall);
    }
    // One light for the candles on each of a few tables.
    const isPiece = (kind: PlacedFurniture['kind']): kind is FurnitureKind => kind !== 'Bookshelf' && kind !== 'Lectern';
    for (const { kind, at: [x, y], facing, depth } of placed) {
      if (isPiece(kind) && hasFire(kind)) fires.push({ room: room.id, light: [x + Math.cos(facing) * depth, y + Math.sin(facing) * depth, baseOf(room.floor) + 0.35], ...HEARTHLIGHT });
    }
    if (purpose === 'stable' && placed.length || purpose === 'dungeon cell') strewStraw(room);
    const lit = placed.filter(({ kind, design }) => isPiece(kind) && hasCandles(kind, design));
    for (const { at: [x, y], facing, depth, height } of lit.slice(0, MOST_CANDLELIT)) {
      candles.push({ room: room.id, light: [x + Math.cos(facing) * (depth / 2 + 0.05), y + Math.sin(facing) * (depth / 2 + 0.05), baseOf(room.floor) + height + 0.1], ...CANDLELIGHT });
    }
    if (placed.length) purposes.set(room.id, purpose);
    return placed.length ? purpose : undefined;
  }

  /** Straw over the floor of each cell, under whatever stands there. */
  function strewStraw(room: Room, design: 'Strewn' | 'Rushes' = 'Strewn') {
    for (const id of room.cells) {
      const { centre: [x, y], cell: { shape } } = storeys.cells.get(id)!;
      const [large, small] = sizesOf('Straw', design);
      const { width, depth, height } = shape === 'tiltedSquare' || shape === 'octagon' ? large : small;
      const facing = Math.PI / 4 + Math.floor(chance(`straw ${id}`) * 4) * (Math.PI / 2);
      add({ kind: 'Straw', width, length: height, version: 0, furniture: { design, timber: taste.timber, depth } }, room, [x - (Math.cos(facing) * depth) / 2, y - (Math.sin(facing) * depth) / 2, baseOf(room.floor)], facing);
    }
  }

  /** A room or a corridor of a grand castle's way, as its look has it (`waysLooks`): what is on its walls, and a runner or a rug. */
  function dressAsLooks(room: Room, look: Look) {
    const every = () => true;
    const runner = () => { for (const { cells, way } of rowsOf(room, every)) if (cells.length >= 2) layRug(room, cells, way, 'Runner'); };
    const houseShield = (one: Room, wall: PlainWall) => hangDisplay(one, wall, { kind: 'Shield', shield: forms[0] });
    if (look === 'portraits') {
      // Fewer than make a portrait gallery of it, which is a heist's stop.
      let hung = 0;
      runner();
      dressWalls(room, [[(one, wall) => hung < FEWER_THAN_GALLERY - 1 && hangChosen(one, wall, family) && ++hung > 0, 1]]);
    } else if (look === 'arms') {
      if (room.kind !== 'corridor') standArmour(room, 4);
      dressWalls(room, [[hangTrophy, 0.6], [houseShield, 1]]);
    } else if (look === 'banners') {
      // No runner in a corridor, which would name it by that.
      if (room.kind !== 'corridor') runner();
      dressWalls(room, [[hangBanner, 1]]);
    } else {
      if (room.kind !== 'corridor') { const [row] = rowsOf(room, (id) => !nearFire(room, id)); if (row) layRug(room, row.cells, row.way, 'Large rug'); }
      dressWalls(room, [[hangTapestry, 1]]);
    }
  }

  // Bedchambers come first, for the rooms beside them to go with them.
  const uses = new Map(plan.rooms.filter((room) => !room.openToSky).map((room) => [room.id, useOf(room)]));
  const looks = waysLooksOf(plan, chance, new Set(workRooms.keys()));
  for (const room of plan.rooms) {
    const use = uses.get(room.id)!;
    if (apart.has(room.id) || looks.has(room.id)) continue;
    if (use === 'kitchen' || use === 'stable' || use === 'store room' || use === 'library' || use === 'dungeon' || use === 'dungeon cell' || use === 'nursery' || use === 'own room') furnishChamber(room, use);
  }
  const OF_PURPOSE: Partial<Record<RoomPurpose, Purpose>> = { study: 'study', 'games room': 'games room', 'bath room': 'bath room', 'bell tower': 'bell tower', mill: 'mill', strongroom: 'strongroom' };
  for (const room of plan.rooms) {
    const purpose = room.purpose && OF_PURPOSE[room.purpose];
    if (purpose && !apart.has(room.id)) furnishChamber(room, purpose);
  }
  // The walk that somebody comes to has desks along its wall; others are bare.
  const walked = plan.critical?.stops.find(({ asked }) => asked.purpose === 'cloister');
  for (const room of plan.rooms) if (walked?.given && room.id === walked.room && room.kind === 'cloister') furnishChamber(room, 'cloister');
  for (const room of plan.rooms) if (uses.get(room.id) === 'solar' && !apart.has(room.id) && !looks.has(room.id)) furnishChamber(room, 'bedchamber');
  for (const room of plan.rooms) if (uses.get(room.id) === 'parlour' && !apart.has(room.id) && !looks.has(room.id)) furnishChamber(room, 'parlour');
  for (const room of plan.rooms) if (uses.get(room.id) === 'plain' && (room.kind === 'chamber' || room.kind === 'towerRoom') && !looks.has(room.id)) furnishChamber(room);

  /** And more of them in the poorest, whose cloths are few: a bare wall there is an empty room. */
  const homely = (share: number): OnWalls => (ware === 'humble' ? [[hangHomely, share]] : []);
  for (const room of plan.rooms) {
    if (room.openToSky || room.id === plan.wetCellar?.room || room.kind === 'stairTower' || room.kind === 'straightStair' || room.kind === 'stairwell' || room.kind === 'cloister' || room.kind === 'crypt' || apart.has(room.id)) continue;
    const every = () => true;
    const look = looks.get(room.id);
    if (look) {
      dressAsLooks(room, look);
      continue;
    }
    if (room.kind === 'corridor') {
      // A runner along each long straight, in some corridors.
      if (chance(`runner ${room.id}`) < 0.45) {
        const taken = new Set<string>();
        for (const { cells, way } of rowsOf(room, every)) {
          if (cells.length < 2 || cells.some((id) => taken.has(id))) continue;
          cells.forEach((id) => taken.add(id));
          layRug(room, cells, way, 'Runner');
        }
      }
      dressWalls(room, [[hangPainting, living.homely ? 0.3 : 0.14], [hangTapestry, 0.09], [hangShield, 0.03], [hangWeapon, 0.02]]);
      continue;
    }
    if (isCell(room)) continue;
    if (isOctagon(room)) {
      // One octagon: a square carpet in the middle of it, and pictures.
      const fit = fitCarpet({ width: 1.55, length: 1.55 });
      if (fit && floorOf(room, workRooms, chance, plan) !== 'Slab floor' && chance(`rug ${room.id}`) < 0.55) add({ kind: 'Large rug', width: fit.width, length: fit.length, version: version(`rug ${room.id}`, 2) }, room, [...storeys.cells.get(room.cells[0])!.centre, baseOf(room.floor)], 0);
      dressWalls(room, [[hangPainting, 0.25], [hangBanner, 0.08]]);
      continue;
    }
    const use = uses.get(room.id)!;
    const purpose = purposes.get(room.id);
    // Rushes on the stone of its larger rooms, but not on the square slabs, which are to be seen.
    if (ware === 'humble' && !(purpose && WORK.has(purpose)) && room.floor > 0 && room.cells.length > 3 && floorOf(room, workRooms, chance, plan) === 'Flagstone floor') strewStraw(room, 'Rushes');
    const rows = () => rowsOf(room, every);
    const rug = (share: number, taken: ReadonlySet<string> = new Set()) => {
      const row = rowsOf(room, (id) => !taken.has(id) && !nearFire(room, id))[0];
      if (row && chance(`rug ${room.id}`) < share) layRug(room, row.cells, row.way, 'Large rug');
    };
    if (use === 'feast') {
      const taken = layTables(room, room.kind === 'greatHall' ? 3 : 2, 4);
      armHall(room, taken);
      if (ware === 'humble') crowd(room, ['Bench', 'Churns', 'Spinning wheel', 'Bench', 'Sacks'], taken);
      if (room.kind === 'greatHall') standArmour(room, 2, taken);
      hangHouse(room);
      dressWalls(room, [[hangTapestry, 0.55], [hangBanner, 0.15], ...homely(0.3)], [[hangBanner, 0.6]]);
    } else if (use === 'library') {
      rug(0.7);
      dressWalls(room, [[hangPainting, 0.5], [hangTapestry, 0.15]], [[hangBanner, 0.3]]);
    } else if (purpose && WORK.has(purpose)) {
      // All that is on their walls is of use, and stands before them; but a child's drawings are in a nursery, if anywhere.
      dressWalls(room, purpose === 'nursery' ? [[hangHomely, 0.7]] : []);
    } else if (use === 'solar') {
      rug(0.95);
      if (!purpose && ware !== 'humble') standInCorner(room, 'High-backed chair', new Set(rows()[0]?.cells.slice(0, 2)));
      dressWalls(room, [[hangTapestry, 0.5], [hangPainting, 0.25], ...(purpose ? [] : [[standShelf, 0.06] as const])], [[hangBanner, 0.4]]);
    } else if (use === 'gallery') {
      const [row] = rows();
      if (row && row.cells.length > 1) layRug(room, row.cells, row.way, 'Runner');
      dressWalls(room, room.purpose ? [[hangPainting, 1]] : [[hangPainting, 0.75], [hangTapestry, living.paintings ? 0.25 : 0.1]]);
    } else if (use === 'guard') {
      if (room.kind === 'gateHall' || chance(`armour ${room.id}`) < 0.4) standArmour(room, room.kind === 'gateHall' ? 2 : 1);
      if (ware === 'humble') crowd(room, ['Bench', 'Churns', 'Bench', 'Firewood'], new Set());
      // One that was asked for has two racks at least, and a gate hall is not to be taken for it.
      const isOnly = room.kind === 'gateHall' && only.has('guard room');
      let racks = 0;
      if (room.purpose) for (const wall of plainWalls(room).sort((a, b) => b.length - a.length || (a.name < b.name ? -1 : 1))) {
        if (racks < 3 && wall.floor === room.floor && !armed.has(wall.name) && standRack(room, wall)) {
          armed.add(wall.name);
          racks++;
        }
      }
      dressWalls(room, [[isOnly ? hangTrophy : standRack, 0.3], [hangTrophy, 0.25], [hangCrossed, 0.2], [hangShield, 0.12], [hangBanner, 0.08], ...homely(0.05)], [[hangTrophy, 0.3], [hangShield, 0.25], [hangBanner, 0.25]]);
    } else if (use === 'crown') {
      standArmour(room, 2);
      if (ware === 'humble') crowd(room, ['Churns', 'Bench', 'Sacks', 'Churns'], new Set());
      dressWalls(room, [[hangTapestry, 0.45], [hangBanner, 0.45], ...homely(0.1)], [[hangBanner, 0.7]]);
    } else if (purpose) {
      rug(purpose === 'bath room' ? 0 : 0.7);
      dressWalls(room, [[hangTapestry, 0.2], [hangPainting, 0.25], [hangShield, 0.08], ...homely(0.3)]);
    } else {
      if (chance(`table ${room.id}`) < 0.45) layTables(room, 1, 2);
      dressWalls(room, [[hangTapestry, 0.1], [hangPainting, 0.12], [hangShield, 0.05], [hangCrossed, 0.04], ...homely(0.35)]);
    }
  }
  if (plan.recipe.household === 'on the lake') {
    layBreakfast(GEESE.tall.length);
    standByDoor([{ kind: 'Slippers', width: rowOfSlippers(GEESE.tall.length), length: metres(SLIPPERS.longest), version: GEESE.tall.length }]);
  }
  if (plan.recipe.household === 'out hunting') goHunting();
  if (plan.recipe.household === 'asleep until spring') putUpForWinter();
  if (plan.recipe.household === 'asleep by night') makeBedsSmall();

  /**
   * What those have left who are out (docs/heist/at-home.md), where a heist's crew comes by it: breakfast, laid for them
   * to come in to or left half eaten, in a hall that most of the crew's ways go through; and what they took off or put on
   * in a row on a wall just inside a door to a court or out of the castle, the first of such rows that there is a wall for.
   */
  function layBreakfast(count: number, how: Pick<Model, 'isLeft'> = {}): void {
    const [table] = pieces.filter(({ model }) => models[model].kind === 'Trestle table')
      .sort((a, b) => passed(b.room) - passed(a.room) || models[b.model].length - models[a.model].length);
    if (table) table.model = models.push({ ...models[table.model], breakfasts: count, ...how }) - 1;
  }
  function standByDoor(rows: readonly Model[], solid?: Omit<Block, 'width'>): boolean {
    const isOut = (cell: string) => plan.rooms.some((room) => room.floor === 1 && room.openToSky && room.cells.includes(cell));
    const doors = [...plan.gates.filter(({ floor }) => floor === 1), ...plan.openings.filter(({ floor, kind, between }) => floor === 1 && kind !== 'open' && between.some(isOut))].map(({ edge: [[ax, ay], [bx, by]] }) => [(ax + bx) / 2, (ay + by) / 2]);
    return rows.some((row) => standRow(row, (room, [x, y], facing) => {
      // What stands where a door's leaf swings is taken away as the doors are hung (doors.ts).
      if (solid && leavesIn(room.id).some((leaf) => overlaps(leaf, blockAt([x, y], facing, { ...solid, width: row.width })))) return undefined;
      const far = Math.min(...doors.map(([u, v]) => Math.hypot(x - u, y - v)));
      // Where most of the crew's ways go by, and of those the nearest.
      return room.floor === 1 && far < BY_DOOR && !(solid && ON_THE_WAY.has(room.kind)) ? far - passed(room.id) * 100 : undefined;
    }, solid && { ...solid, width: row.width }));
  }

  /** By how many of a heist's ways a room is gone through. */
  function passed(room: string): number {
    return (plan.critical?.ways ?? []).filter((way) => way.given && way.rooms.includes(room)).length;
  }

  /** Every step from cell to cell that the crew's ways take in each room: from where, and which way. */
  function stepsIn(): Map<string, Step[]> {
    const steps = new Map<string, Step[]>();
    const middle = (cell: string) => storeys.cells.get(cell)!.centre;
    for (const route of walksOf(plan)) route.forEach(({ floor, cell }, i) => {
      const next = route[i + 1];
      const room = storeys.at(floor, cell);
      if (!next || next.floor !== floor || !isRoom(room)) return;
      const [[x, y], [u, v]] = [middle(cell), middle(next.cell)];
      // On the way in it is the next room that is before one.
      const into = storeys.at(floor, next.cell);
      const seen = isRoom(into) ? into : room;
      steps.set(seen.id, [...(steps.get(seen.id) ?? []), { x, y, way: Math.atan2(v - y, u - x) }]);
    });
    return steps;
  }

  /** Stands a row of small things on the floor along a plain wall, with nothing on them nor before them: where `costs` is least, and where that is undefined, never. `out` is how far from the wall its own middle is, for something low that goes under a window too. */
  function standRow(row: Model, costs: (room: Room, at: readonly [number, number], facing: number) => number | undefined, block: Furnishing['block'] = null, out = 0): boolean {
    const [best] = plan.rooms.filter((room) => !room.openToSky && !apart.has(room.id)).flatMap((room) => plainWalls(room, out > 0).flatMap((wall) => {
      if (wall.floor !== room.floor || wall.length < row.width) return [];
      const before = blockAt(wall.middle, wall.facing, { width: row.width, from: 0, to: out > 0 ? out * 2 : BEFORE_ROW });
      const by = costs(room, wall.middle, wall.facing);
      if (by === undefined || pieces.some(({ room: own, block, at: [u, v], facing }) => own === room.id && block && overlaps(before, blockAt([u, v], facing, block)))) return [];
      return [{ room, wall, by }];
    })).sort((a, b) => a.by - b.by);
    if (best) add(row, best.room, [best.wall.middle[0] + Math.cos(best.wall.facing) * out, best.wall.middle[1] + Math.sin(best.wall.facing) * out, baseOf(best.room.floor)], best.wall.facing, block);
    return best !== undefined;
  }

  /**
   * A house that is out hunting (docs/heist/at-home.md): breakfast left half eaten, the weapon racks bare but for
   * one, and a rack that its boots are gone from by a door out; and one more on each way of the heist's that goes by none of all that.
   */
  function goHunting(): void {
    layBreakfast(PAIRS[0], { isLeft: true });
    for (const piece of pieces) if (models[piece.model].kind === 'Weapon rack') piece.model = models.push({ ...models[piece.model], isEmpty: true }) - 1;
    const solid: Omit<Block, 'width'> = { from: 0, to: metres(RACK.wall + RACK.deep), height: metres(RACK.high) };
    const racks = (nth: number): Model[] => PAIRS.map((pairs) => ({ kind: 'Boot rack', width: rackFor(pairs), length: metres(RACK.high), version: versionOf(pairs, LEFT[nth % LEFT.length]) }));
    let nth = standByDoor(racks(0), solid) ? 1 : 0;
    const used = () => new Set(pieces.filter(({ model }) => models[model].kind === 'Boot rack').map(({ room }) => room));
    for (const rooms of waysOf(plan)) {
      if (!waysWithout(storeys, huntTracesOf({ models, pieces })).includes(rooms)) continue;
      const comesIn = comesInBy(storeys, rooms);
      const isPut = racks(nth).some((row) => standRow(row, (room, at, facing) => {
        const block = { ...solid, width: row.width };
        if (used().has(room.id) || room.purpose === 'strongroom' || ON_THE_WAY.has(room.kind) || leavesIn(room.id).some((leaf) => overlaps(leaf, blockAt(at, facing, block)))) return undefined;
        const seen = comesIn.filter((one) => one.room === room.id && isSeen(one, at));
        return seen.length ? Math.min(...seen.map(({ at: [u, v] }) => Math.hypot(at[0] - u, at[1] - v))) : undefined;
      }, { ...solid, width: row.width }));
      if (isPut) nth++;
    }
  }

  /** Every bed in the castle, as it stands with its head to the wall, only very small. */
  function makeBedsSmall(): void {
    const small = new Map<number, number>();
    for (const piece of pieces) {
      const { width, length, furniture, kind, ...rest } = models[piece.model];
      if (!SMALL_KINDS.has(kind) || !furniture) continue;
      const by = SMALL_BED;
      if (!small.has(piece.model)) small.set(piece.model, models.push({ ...rest, kind, width: width * by, length: length * by, furniture: { ...furniture, depth: furniture.depth * by }, isSmall: true }) - 1);
      piece.model = small.get(piece.model)!;
      if (piece.block) piece.block = { ...piece.block, width: piece.block.width * by, from: piece.block.from * by, to: piece.block.to * by, height: piece.block.height * by };
    }
  }

  /**
   * A house that is asleep until spring (docs/ASLEEP.md, *Until spring*): dust sheets over every table, and its honey in rows
   * along the walls that the crew goes by, first of all in a larder or a store room.
   */
  function putUpForWinter(): void {
    const covered = new Map<number, number>();
    for (const piece of pieces) {
      const model = models[piece.model];
      if (model.kind !== 'Trestle table' && model.kind !== 'High-backed chair') continue;
      if (!covered.has(piece.model)) covered.set(piece.model, models.push({ ...model, isPutUp: true }) - 1);
      piece.model = covered.get(piece.model)!;
    }
    const isLarder = (room: Room) => ['store room', 'kitchen'].includes(purposes.get(room.id) ?? room.purpose ?? '');
    const used = new Set<string>();
    // By a bridge its lever wants the wall (drawnBridges.ts).
    // Whatever stands where a door's leaf swings is taken away as the doors are hung (doors.ts), and nothing is to stand where somebody throws a lever.
    const isKept = (model: Model, room: string, piece: { readonly at: readonly number[] } & Pick<Furnishing, 'facing' | 'block'>) => !leavesIn(room).some((leaf) => overlaps(leaf, standsOn(model, piece)));
    const traces = () => tracesOf({ models, pieces: pieces.filter((piece) => isKept(models[piece.model], piece.room, piece)) });
    const potsBlock = (count: number): Block => ({ width: rowOfPots(count), from: 0, to: metres(POT.wide + POT.wall), height: metres(POT.high * 1.9) });
    const stand = (cost: (room: Room, at: readonly [number, number], facing: number) => number | undefined) => {
      const costs = (count: number): typeof cost => (room, at, facing) => (used.has(room.id) || room.purpose === 'strongroom' || ON_THE_WAY.has(room.kind) || !isKept({ kind: 'Honey pots', width: rowOfPots(count), length: 0, version: 0 }, room.id, { at, facing, block: potsBlock(count) }) ? undefined : cost(room, at, facing));
      if (POTS_IN_ROW.some((count) => standRow({ kind: 'Honey pots', width: rowOfPots(count), length: metres(POT.high), version: count }, costs(count), potsBlock(count)))) used.add(pieces.at(-1)!.room!);
    };
    // One in the larder, and the others where they are before the eyes of whoever comes by.
    stand((room) => (isLarder(room) ? -passed(room.id) : undefined));
    const steps = stepsIn();
    const ways = (plan.critical?.ways ?? []).flatMap((way) => (way.given ? [way.rooms] : []));
    for (let k = 0; k < HONEY.rows; k++) stand((room, at, facing) => {
      const seen = aheadOf(steps.get(room.id) ?? [], at, facing);
      // First where a way goes by that has none yet.
      const isNew = ways.some((rooms) => rooms.includes(room.id) && !rooms.some((one) => used.has(one)));
      return seen ? -seen - (isNew ? 1000 : 0) : undefined;
    });
    // And on each way that goes by nothing of all this, a sheet over what stands there already; or else a chair under one, by a wall.
    const { chair, out } = SHEETED_CHAIR;
    const purposeOf = new Map(plan.rooms.map(({ id, purpose }) => [id, purpose]));
    for (const rooms of waysOf(plan)) {
      if (!waysWithout(storeys, traces()).includes(rooms)) continue;
      const comesIn = comesInBy(storeys, rooms);
      const stands = pieces.find((piece) => { const { model, room, at } = piece; return TO_COVER.has(models[model].kind) && purposeOf.get(room) !== 'portrait gallery' && comesIn.some((one) => one.room === room && isSeen(one, at)) && isKept(models[model], room, piece); });
      if (stands) {
        stands.model = models.push({ ...models[stands.model], isPutUp: true }) - 1;
        continue;
      }
      standRow(chair, (room, [x, y], facing) => {
        const at = [x + Math.cos(facing) * out, y + Math.sin(facing) * out];
        if (!isKept(chair, room.id, { at, facing, block: null })) return undefined;
        // Nobody has a chair among the stalls.
        const seen = room.purpose === 'strongroom' || purposeOf.get(room.id) === 'stables' || purposes.get(room.id) === 'stable' || ON_THE_WAY.has(room.kind) ? [] : comesIn.filter((one) => one.room === room.id && isSeen(one, at));
        return seen.length ? Math.min(...seen.map(({ at: [u, v] }) => Math.hypot(at[0] - u, at[1] - v))) : undefined;
      }, { width: chair.width, from: -chair.length / 2, to: chair.length / 2, height: 0.75 }, out);
    }
  }

  armsOverDoorways();

  /**
   * In a heist's castle of grand rooms (#213), the house's arms over each doorway of its ways, on both faces, just over the
   * arch: so that whoever goes through knows whose house it is.
   */
  function armsOverDoorways() {
    if (plan.recipe.roomSizes !== 'grand' || !plan.critical) return;
    const onWays = new Set(plan.critical.ways.flatMap((way) => (way.given ? way.rooms : [])));
    // A heater shield, the plainest for arms, and low enough to go over any doorway.
    const display: Display = { kind: 'Shield', shield: 'Heater shield' };
    for (const { floor, kind, between, edge: [p, q] } of plan.openings) {
      if (kind !== 'doorway') continue;
      for (const [here, there] of [between, [between[1], between[0]]] as const) {
        const [room, beyond] = [storeys.at(floor, here), storeys.at(floor, there)];
        if (!isIndoors(room) || !isIndoors(beyond) || !onWays.has(room.id) || !onWays.has(beyond.id)) continue;
        // Over the arch the wall goes the whole width of the side, but for its piers.
        const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const way = wayThrough('doorway', length);
        const fit = fitDisplay({ width: length - OVER_DOORWAY.piers, height: OVER_DOORWAY.most }, display);
        if (!fit) continue;
        // Facing into this side's room: towards the middle of its cell.
        const [mx, my] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        const [cx, cy] = storeys.cells.get(here)!.centre;
        let [nx, ny] = leftOf(direction(p, q));
        if (nx * (cx - mx) + ny * (cy - my) < 0) [nx, ny] = [-nx, -ny];
        const middle: Point = [mx + nx * HALF_WALL, my + ny * HALF_WALL];
        // Under the beams of a room one storey high, or else not at all.
        if (room.floorsHigh === 1 && way.top + OVER_DOORWAY.above + fit.height > OVER_DOORWAY.highest) continue;
        add({ kind: 'Shield', width: fit.width, length: fit.height, version: 0, arms: { seed, house: 0, display }, isOverDoorway: true }, room, [...middle, baseOf(floor) + way.top + OVER_DOORWAY.above], Math.atan2(ny, nx));
      }
    }
  }

  // A runner up every spiral stair, in the house's livery (#213).
  for (const { kind, room: id, bottom } of plan.stairs) {
    const room = plan.rooms.find((one) => one.id === id);
    if (kind !== 'spiral' || !room) continue;
    const cell = storeys.cells.get(bottom.cell)!;
    // Turned so that its landing's side is first and lies across +x, so that stairs of one shape have one runner.
    const outline = cell.cell.outline.map(([x, y]): Point => [x - cell.centre[0], y - cell.centre[1]]);
    const landing = landingOf(plan, bottom.floor, cell);
    const [p, q] = [outline[landing], outline[(landing + 1) % outline.length]];
    const turn = Math.atan2((p[1] + q[1]) / 2, (p[0] + q[0]) / 2);
    const octagon = outline.map((_, k) => outline[(landing + k) % outline.length]).map(([x, y]): Point => [round(x * Math.cos(turn) + y * Math.sin(turn)), round(y * Math.cos(turn) - x * Math.sin(turn))]);
    add({ kind: 'Stair runner', width: 1, length: 1, version: 0, stair: { octagon, landing: 0 } }, room, [...cell.centre, baseOf(bottom.floor)], turn);
  }
  // In each niche of a spiral stair, one thing (#213): mostly a candle or an oil lamp, which light the steps before them,
  // else a small carved head, a jug or the house's shield. No two in a row up a stair are alike,
  // and the shield is in at most one of any four.
  const inNiches = new Map<string, NicheKind[]>();
  const inTurns = new Map<string, NicheKind[]>();
  const ofTurn = (turn: string) => niches.filter((one) => one.turn === turn).length;
  for (const { room: id, turn, cell: own, side: i, floor, foot, width } of niches) {
    const room = plan.rooms.find((one) => one.id === id);
    if (!room) continue;
    const side = storeys.cells.get(own)!.sides[i];
    const [nx, ny] = leftOf(direction(side.from, side.to));
    const facing = Math.atan2(ny, nx);
    // Against the niche's back, at the middle of the wall.
    const back = NICHE_BACK + 0.006;
    const middle: Point = [(side.from[0] + side.to[0]) / 2 + nx * back, (side.from[1] + side.to[1]) / 2 + ny * back];
    const before = inNiches.get(id) ?? [];
    const base = foot + NICHE_FOOT;
    // The house's shield, in its own form, where it hangs no higher than arms do (docs/ARMS.md).
    const display: Display = { kind: 'Shield', shield: forms[0] };
    const fit = fitDisplay({ width: width - 0.08, height: 1 }, display);
    const over = base - Math.floor(base / FLOOR + 1e-6) * FLOOR;
    const turnBefore = inTurns.get(turn) ?? [];
    const mustLight = turnBefore.length === ofTurn(turn) - 1 && !turnBefore.some(isLight);
    const kind = nicheKind(chance(`niche ${id} ${floor} ${i}`), before, !living.hasNoShow && fit !== undefined && over + fit.height <= SHIELD_TOP, mustLight);
    inNiches.set(id, [...before, kind]);
    inTurns.set(turn, [...turnBefore, kind]);
    if (kind === 'Shield') {
      add({ kind, width: fit!.width, length: fit!.height, version: 0, arms: { seed, house: 0, display } }, room, [...middle, base], facing);
    } else {
      add({ kind, width: NICHE_SIZES[kind].width, length: NICHE_SIZES[kind].height, version: 0 }, room, [...middle, base], facing);
      if (kind === 'Niche candle' || kind === 'Oil lamp') {
        const out = NICHE_THING.out + 0.05;
        candles.push({ room: id, light: [middle[0] + nx * out, middle[1] + ny * out, base + (kind === 'Oil lamp' ? NICHE_THING.lampFlame : NICHE_THING.candleFlame) + 0.05], ...NICHE_LIGHT });
      }
    }
  }

  // In a sunken hall all that is in its ground storey goes down with its floor.
  const drops = new Map(plan.rooms.flatMap((room) => (storeys.dropOf(room) > 0 ? [[room.id, storeys.dropOf(room)] as const] : [])));
  const down = (room: string | null, [x, y, z]: Place): Place => [x, y, z < FLOOR ? z - (drops.get(room ?? '') ?? 0) : z];
  const sunk = (lights: readonly RoomLamp[]) => lights.map((one) => ({ ...one, light: down(one.room, one.light) }));
  return { models, pieces: pieces.map((piece) => ({ ...piece, at: down(piece.room, piece.at) })), candles: sunk(candles), fires: sunk(fires) };
}

/** What is in a spiral stair's niche stands so high over its sill; and how strong and far its light, if it burns. */
const NICHE_FOOT = 0.12;
const round = (n: number) => Math.round(n * 1e6) / 1e6 + 0;
/** The highest that arms hang over their floor (test/castleArms.test.ts). */
const SHIELD_TOP = 1.52;
const NICHE_LIGHT = { strength: 0.6, reach: 4 };

/** The house's arms over a doorway: so far over its arch's top, at most so high, as far from the side's ends, and no higher, in a room one storey high, than under its beams. */
const OVER_DOORWAY = { above: 0.1, most: 0.36, piers: 0.3, highest: 1.86 } as const;

/** So many portraits make a room a portrait gallery (`src/heist/places.ts`). */
const FEWER_THAN_GALLERY = 5;
