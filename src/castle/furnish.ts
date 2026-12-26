// What stands and hangs in the castle's rooms, as plain data: which piece, how large, and where. Nothing solid stands on
// a route, or in a cell with a way through one of its sides, so that every room can still be walked through.
import { direction, leftOf } from '../architecture/plan';
import { fitBanquetTable, fitBookshelf, fitCarpet, fitTapestry, TAPESTRY_DESIGNS, type TapestryDesign } from '../fitting';
import type { Room } from '../floorplan/floorPlan';
import type { DoorPart } from './doors';
import type { RailingPart } from './railings';
import { cornerOf, type Corner } from './halfWall';
import type { Lamp } from './lamps';
import { FLOOR, HALF_WALL } from './measures';
import type { Place } from './meshData';
import type { Storeys } from './storeys';

export type FurnishingKind =
  | 'Large rug' | 'Runner' | 'Trestle table' | 'Tapestry' | 'Bookshelf' | 'Landscape painting' | 'Portrait painting' | 'Banner' | 'Lectern' | 'Oak chair' | 'High-backed chair'
  | 'Door leaf' | 'Iron gate leaf' | 'Portcullis' | 'Railings' | 'Railing post' | 'Stone bay';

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
}

/** What tells one model from another. */
export const modelKey = ({ kind, width, length, version, design, door, railing }: Model): string =>
  `${kind} ${width.toFixed(3)} ${length.toFixed(3)} ${version} ${design ?? ''}${door ? JSON.stringify(door) : ''}${railing ? JSON.stringify(railing) : ''}`;

export interface Furnishing {
  /** Its model, as a number in the castle's `models`. */
  model: number;
  room: string;
  /** Its middle on the floor, or on the wall at its foot, in plan coordinates. */
  at: Place;
  /** The way its front faces, or its length runs, in radians anticlockwise from the plan's x. */
  facing: number;
  /** What the player meets of it, if anything: across, out along `facing` from its place, and up. */
  block: { width: number; from: number; to: number; height: number } | null;
}

export interface Furnishings { models: Model[]; pieces: Furnishing[] }

/** What a room is for, which decides what is in it. */
type Use = 'feast' | 'library' | 'solar' | 'gallery' | 'hall' | 'guard' | 'plain' | 'crown';

export interface FurnishOptions {
  storeys: Storeys;
  chance(name: string): number;
  hasVault(room: Room): boolean;
  hasWindow(floor: number, cell: string, side: number): boolean;
  lamps: readonly Lamp[];
}

/** Clear floor left round a carpet, and between a run's walls and a table's space. */
const ROUND_CARPET = 0.18;
/** The foot of a tapestry, over the floor. */
const TAPESTRY_FOOT = 0.22;
const EYE = 0.8;
/** A table and its benches are met as one block this wide: a little less than they are, to leave a way between them and a pier. */
const TABLE_BLOCK = 0.68;
/** A bookshelf is this deep, and nothing on a wall is deeper. */
const DEEPEST = 0.15;

const LEVELS = { landscape: { width: 0.65, height: 0.5 }, portrait: { width: 0.42, height: 0.54 }, banner: { width: 0.5, height: 1.05 } };

export function furnish({ storeys, chance, hasVault, hasWindow, lamps }: FurnishOptions): Furnishings {
  const { plan } = storeys;
  const models: Model[] = [];
  const numbers = new Map<string, number>();
  const pieces: Furnishing[] = [];
  const onRoute = new Set(plan.routes.flatMap((route) => route.map(({ floor, cell }) => `${floor} ${cell}`)));
  /** Cells with a way through a wall in any of their sides, or a stair: these are walked through. So are those by a grille, to look through it. */
  const waysAt = new Set(plan.openings.filter(({ kind }) => kind !== 'open').flatMap(({ floor, between }) => between.map((cell) => `${floor} ${cell}`)));
  for (const { floor, cell } of plan.gates) waysAt.add(`${floor} ${cell}`);
  for (const { floor, between } of storeys.grilles) for (const cell of between) waysAt.add(`${floor} ${cell}`);
  /** A castle keeps to two of the tapestry designs, and to a few versions of anything. */
  const designs = [...TAPESTRY_DESIGNS].sort((a, b) => chance(`tapestries ${a}`) - chance(`tapestries ${b}`)).slice(0, 2);

  function add(model: Model, room: Room, at: Place, facing: number, block: Furnishing['block'] = null) {
    const key = modelKey(model);
    if (!numbers.has(key)) {
      numbers.set(key, models.length);
      models.push(model);
    }
    pieces.push({ model: numbers.get(key)!, room: room.id, at, facing, block });
  }

  const baseOf = (floor: number) => (floor - 1) * FLOOR;
  const version = (name: string, count: number) => Math.floor(chance(`version ${name}`) * count);

  /** Cells in straight rows, each open to the next: what a long table or carpet can lie along. */
  function rowsOf(room: Room, isFree: (cell: string) => boolean): { cells: string[]; way: number }[] {
    const free = new Set(room.cells.filter((id) => storeys.cells.get(id)!.cell.shape === 'tiltedSquare' && isFree(id)));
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
    const fit = fitCarpet(kind === 'Runner'
      ? { width: 0.7, length: cells.length * CELL - 0.5 }
      : { width: CELL - (HALF_WALL + ROUND_CARPET) * 2, length: Math.min(2, cells.length) * CELL - (HALF_WALL + ROUND_CARPET) * 2 }, kind);
    if (!fit) return;
    const own = kind === 'Runner' ? cells : cells.slice(0, 2);
    add({ kind, width: fit.width, length: fit.length, version: version(`rug ${room.id}`, 2) }, room, [...middleOf(own), baseOf(room.floor)], way);
  }

  /** Tables along rows of cells that nobody has to walk through, never two rows side by side with no way between. */
  function layTables(room: Room, most: number, longest: number): Set<string> {
    const taken = new Set<string>();
    for (const { cells, way } of rowsOf(room, (id) => !onRoute.has(`${room.floor} ${id}`) && !waysAt.has(`${room.floor} ${id}`))) {
      if (most <= 0) break;
      if (cells.some((id) => taken.has(id) || nearFire(room, id))) continue;
      const own = cells.slice(0, longest);
      const fit = fitBanquetTable({ width: CELL - HALF_WALL * 2, length: own.length * CELL - HALF_WALL * 2 });
      if (!fit) continue;
      own.forEach((id) => taken.add(id));
      const length = fit.length;
      add({ kind: 'Trestle table', width: fit.width, length, version: version(`table ${room.id} ${own[0]}`, 2) }, room, [...middleOf(own), baseOf(room.floor)], way,
        { width: TABLE_BLOCK, from: -length / 2, to: length / 2, height: 0.42 });
      most--;
    }
    return taken;
  }

  const nearFire = (room: Room, id: string) => {
    const { centre: [x, y] } = storeys.cells.get(id)!;
    return lamps.some((lamp) => lamp.kind === 'Fireplace' && lamp.room === room.id && Math.hypot(lamp.at[0] - x, lamp.at[1] - y) < 1);
  };

  interface PlainWall { /** What is free of it. */ length: number; middle: readonly [number, number]; facing: number; floor: number; hasStand: boolean; name: string }
  /** How much of a wall is lost at a corner, for things that stand up to `DEEPEST` out from it. */
  const clearOf = ({ from, to }: Corner) => {
    const angle = to - from;
    return Math.max(0.25, HALF_WALL / Math.tan(angle / 2) + (angle < Math.PI / 2 - 0.01 ? DEEPEST / Math.tan(angle) : 0));
  };

  /** The walls of a room with nothing in them or on them yet. */
  function plainWalls(room: Room): PlainWall[] {
    const own = lamps.filter((lamp) => lamp.room === room.id);
    return room.cells.flatMap((id) => {
      const { sides } = storeys.cells.get(id)!;
      return Array.from({ length: storeys.topFloorOf(room, id) - room.floor + 1 }, (_, i) => room.floor + i).flatMap((floor) => sides.flatMap((side, i): PlainWall[] => {
        const stand = storeys.standing(floor, id, side);
        if (stand.kind !== 'wall' || stand.opening || side.length < 0.99 || hasWindow(floor, id, i)) return [];
        const [nx, ny] = leftOf(direction(side.from, side.to));
        const facing = Math.atan2(ny, nx);
        // Clear of the piers at its ends, and of the next wall where that leans in over a sharp corner.
        const [before, after] = [sides[(i + sides.length - 1) % sides.length], sides[(i + 1) % sides.length]];
        const [start, end] = [clearOf(cornerOf(before.from, side.from, side.to)), clearOf(cornerOf(side.from, side.to, after.to))];
        const [length, along] = [side.length - start - end, (side.length + start - end) / 2 / side.length];
        const middle = [side.from[0] + (side.to[0] - side.from[0]) * along + nx * HALF_WALL, side.from[1] + (side.to[1] - side.from[1]) * along + ny * HALF_WALL] as const;
        const near = own.filter(({ at }) => Math.abs(at[2] - baseOf(floor)) < 1.5 && Math.hypot(at[0] - middle[0], at[1] - middle[1]) < side.length * 0.55);
        if (near.some(({ kind }) => kind === 'Wall torch' || kind === 'Fireplace')) return [];
        return [{ length, middle, facing, floor, hasStand: near.length > 0, name: `${room.id} ${id} ${i} ${floor}` }];
      }));
    });
  }

  function hangTapestry(room: Room, { length, middle, facing, floor, name }: PlainWall): boolean {
    const wall = { width: length, height: hasVault(room) ? 1.12 : 1.3 };
    const design = designs[version(`tapestry ${name}`, 2)];
    const fit = fitTapestry(wall, design);
    if (!fit) return false;
    add({ kind: 'Tapestry', width: fit.width, length: fit.height, version: version(`folds ${name}`, 3), design }, room, [...middle, baseOf(floor) + TAPESTRY_FOOT], facing);
    return true;
  }
  function hangPainting(room: Room, { length, middle, facing, floor, name }: PlainWall): boolean {
    const isPortrait = chance(`portrait ${name}`) < 0.4;
    const { width, height } = isPortrait ? LEVELS.portrait : LEVELS.landscape;
    if (width > length) return false;
    add({ kind: isPortrait ? 'Portrait painting' : 'Landscape painting', width, length: height, version: version(`painting ${name}`, 4) }, room, [...middle, baseOf(floor) + EYE + 0.04 - height / 2], facing);
    return true;
  }
  function hangBanner(room: Room, { length, middle, facing, floor, name }: PlainWall): boolean {
    const { width, height } = LEVELS.banner;
    if (width > length) return false;
    add({ kind: 'Banner', width, length: height, version: version(`banner ${room.id} ${name}`, 3) }, room, [...middle, baseOf(floor) + (floor > room.floor ? 0.35 : 0.42)], facing);
    return true;
  }
  function standShelf(room: Room, { length, middle, facing, floor, hasStand, name }: PlainWall): boolean {
    if (hasStand || length < 1) return false;
    const fit = fitBookshelf({ width: length, height: hasVault(room) ? 1.21 : 1.5 });
    if (!fit) return false;
    add({ kind: 'Bookshelf', width: fit.width, length: fit.height, version: version(`books ${name}`, 4) }, room, [...middle, baseOf(floor)], facing, { width: fit.width, from: 0, to: DEEPEST, height: fit.height });
    return true;
  }

  /** What goes on each wall of a room, by the share of its walls that get it. */
  type OnWalls = readonly (readonly [(room: Room, wall: PlainWall) => boolean, number])[];
  function dressWalls(room: Room, low: OnWalls, high: OnWalls = low) {
    for (const wall of plainWalls(room)) {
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

  function useOf(room: Room): Use {
    const roll = chance(`use ${room.id}`);
    switch (room.kind) {
      case 'topRoom': return 'crown';
      case 'greatHall': return 'feast';
      case 'gateHall': return 'guard';
      case 'destinationRoom': return roll < 0.28 ? 'library' : roll < 0.52 ? 'feast' : roll < 0.78 ? 'solar' : 'gallery';
      case 'chamber': case 'towerRoom': return roll < 0.16 ? 'library' : roll < 0.5 ? 'solar' : roll < 0.62 ? 'gallery' : 'plain';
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
    add({ kind, width: size.width, length: size.length, version: 0 }, room, [x, y, baseOf(room.floor)], facing, { width: size.width, from: -size.length / 2, to: size.length / 2, height: size.height });
  }

  for (const room of plan.rooms) {
    if (room.openToSky || room.kind === 'stairTower' || room.kind === 'straightStair' || room.kind === 'stairwell') continue;
    const every = () => true;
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
      dressWalls(room, [[hangPainting, 0.14], [hangTapestry, 0.09]]);
      continue;
    }
    if (room.cells.length === 1 && storeys.cells.get(room.cells[0])!.cell.shape === 'octagon') {
      // One octagon: a square carpet in the middle of it, and pictures.
      const fit = fitCarpet({ width: 1.55, length: 1.55 });
      if (fit && chance(`rug ${room.id}`) < 0.55) add({ kind: 'Large rug', width: fit.width, length: fit.length, version: version(`rug ${room.id}`, 2) }, room, [...storeys.cells.get(room.cells[0])!.centre, baseOf(room.floor)], 0);
      dressWalls(room, [[hangPainting, 0.25], [hangBanner, 0.08]]);
      continue;
    }
    const use = useOf(room);
    const rows = () => rowsOf(room, every);
    const rug = (share: number, taken: ReadonlySet<string> = new Set()) => {
      const row = rowsOf(room, (id) => !taken.has(id) && !nearFire(room, id))[0];
      if (row && chance(`rug ${room.id}`) < share) layRug(room, row.cells, row.way, 'Large rug');
    };
    if (use === 'feast') {
      layTables(room, room.kind === 'greatHall' ? 3 : 2, 4);
      dressWalls(room, [[hangTapestry, 0.55], [hangBanner, 0.15]], [[hangBanner, 0.6]]);
    } else if (use === 'library') {
      const taken = layTables(room, 1, 1);
      standInCorner(room, 'Lectern', taken);
      rug(0.7, taken);
      dressWalls(room, [[standShelf, 0.75], [hangPainting, 0.1]], [[hangBanner, 0.3]]);
    } else if (use === 'solar') {
      rug(0.95);
      standInCorner(room, 'High-backed chair', new Set(rows()[0]?.cells.slice(0, 2)));
      dressWalls(room, [[hangTapestry, 0.5], [hangPainting, 0.25], [standShelf, 0.06]], [[hangBanner, 0.4]]);
    } else if (use === 'gallery') {
      const [row] = rows();
      if (row && row.cells.length > 1) layRug(room, row.cells, row.way, 'Runner');
      dressWalls(room, [[hangPainting, 0.75], [hangTapestry, 0.1]]);
    } else if (use === 'guard') {
      dressWalls(room, [[hangBanner, 0.55], [hangTapestry, 0.15]]);
    } else if (use === 'crown') {
      dressWalls(room, [[hangTapestry, 0.45], [hangBanner, 0.45]], [[hangBanner, 0.7]]);
    } else {
      if (chance(`table ${room.id}`) < 0.45) layTables(room, 1, 2);
      dressWalls(room, [[hangTapestry, 0.1], [hangPainting, 0.12]]);
    }
  }
  return { models, pieces };
}
