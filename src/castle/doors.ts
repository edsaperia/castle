// The castle's doors, gates and portcullises, as plain data (docs/DOORS.md). In the ways that people walk they stand
// open, wholly beside the way. Closed ones of wood stand in blind arches: shallow recesses in walls that lead nowhere. Closed
// ones of iron, which are seen through, stand between two spaces (`grilles.ts`).
import { crawlsOf } from './crawled';
import { wallKey } from './insideWalls';
import { isGateWound } from './machines/wheelPlace';
import { walksOf } from './askedRooms';
import { distance, direction } from '../architecture/plan';
import { DOOR, fitLeaves, fitMouseDoor, fitWicket, heightIn, LEAF, openLeaf, type ArchedWay } from '../doorFitting';
import { BACK_FACE, entrancesOf, outOfFrame } from './entrances';
import type { Opening, Room } from '../floorplan/floorPlan';
import { isWalledUp } from '../floorplan/walledUp';
import type { Point } from '../grid/grid';
import { openEdges, vaultOver } from './ceilings';
import { modelKey, type Furnishing, type Furnishings, type Model } from './furnish';
import { frameOf, SURROUND } from './halfWall';
import { away, cornersOf, overlaps, strip, type Footprint } from './footprint';
import type { Lamp } from './lamps';
import type { CastleLedge } from './ledges';
import { postsOf, type DrawnBridge } from './drawnBridges';
import { COURT_WAY, type Narrows } from './railings';
import type { WorkRooms } from './workRooms';
import { FLOOR, HALF_WALL, PIER, wayThrough, type Hole } from './measures';
import { isIndoors, isRoom, type Filling, type PlanCell, type Side, type Storeys } from './storeys';

/** What fills a way: planked or iron leaves, with a wicket in one if there is room, or a portcullis. */
export interface DoorStyle { kind: 'door' | 'iron gate' | 'portcullis'; leaves: 1 | 2; isGrand: boolean; hasWicket: boolean }
/** One leaf, or a portcullis, as `src/props/doors.ts` makes it. */
export interface DoorPart extends DoorStyle { /** Mouse's own door is at its foot. */ mouseDoor?: 'shut'; way: ArchedWay; hand: 'left' | 'right'; isRaised: boolean }

/** A shallow arch in one cell's half of a wall, with closed doors in it. */
export interface BlindWay { floor: number; cell: string; side: number; hole: Hole; style: DoorStyle }
/** Where a blind arch is, as a key of its floor, its cell and which of the cell's sides it is in. */
export const blindKey = (floor: number, cell: string, side: number) => `${floor} ${cell} ${side}`;

/** Pieces in the open belong to no room. */
export const OUTDOORS = '';

const GREAT_DOORS: DoorStyle = { kind: 'door', leaves: 2, isGrand: true, hasWicket: true };
const GRAND_DOUBLE: DoorStyle = { kind: 'door', leaves: 2, isGrand: true, hasWicket: false };
const GRAND_SINGLE: DoorStyle = { ...GRAND_DOUBLE, leaves: 1 };
const DOUBLE: DoorStyle = { ...GRAND_DOUBLE, isGrand: false };
const SINGLE: DoorStyle = { ...DOUBLE, leaves: 1 };
const IRON_DOUBLE: DoorStyle = { ...DOUBLE, kind: 'iron gate' };
const IRON_SINGLE: DoorStyle = { ...IRON_DOUBLE, leaves: 1 };
const PORTCULLIS: DoorStyle = { ...IRON_DOUBLE, kind: 'portcullis' };

const GRAND_ROOMS: readonly Room['kind'][] = ['gateHall', 'greatHall', 'topRoom', 'destinationRoom'];
const isGrand = ({ kind }: Room) => GRAND_ROOMS.includes(kind);
const isStair = ({ kind }: Room) => kind === 'stairTower' || kind === 'straightStair' || kind === 'stairwell';
const middleOf = ([p, q]: readonly [Point, Point]): Point => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
const baseOf = (floor: number) => (floor - 1) * FLOOR;

/** Gates across courts keep this far from each other. */
const APART = 6;
/** The shares of plain walls that have a blind door, and of the ends of corridors. */
/** The share of plain single doors with a mouse door, where it is no house of mice: there every door has one. Only those that hang on the left, for each other kind of leaf is one more to draw. */
const MOUSE_DOORS = 0.25;
const BLIND = { corridorEnd: 0.5, destinationRoom: 0.1, gateHall: 0.12, chamber: 0.025 };

export interface BlindOptions { storeys: Storeys; chance(name: string): number }

/** Chooses the blind arches. This comes before the windows, which leave their walls alone. */
export function chooseBlindWays({ storeys, chance }: BlindOptions): Map<string, BlindWay> {
  const { plan } = storeys;
  const chosen = new Map<string, BlindWay>();
  // Nor where somebody crawls inside the wall.
  const crawls = crawlsOf(storeys);
  const add = (floor: number, cell: string, side: number, style: DoorStyle) => {
    const { length } = storeys.cells.get(cell)!.sides[side];
    chosen.set(blindKey(floor, cell, side), { floor, cell, side, style, hole: wayThrough(style.hasWicket ? 'gate' : 'doorway', length) });
  };
  /** The long plain walls of a cell on a floor, with square corners at both ends. */
  const plainWalls = (floor: number, id: string) => storeys.cells.get(id)!.sides.flatMap((side, i) => {
    const stand = storeys.standing(floor, id, side);
    return stand.kind === 'wall' && !stand.opening && side.length > 1.5 && !crawls.walls.has(`${floor} ${wallKey(side.from, side.to)}`) && !storeys.opening(floor, id, side.beyond) && !storeys.hasSharpEnd(id, side) ? [{ side, i }] : [];
  });
  const waysOf = (room: Room) => [...plan.openings, ...plan.gates.map(({ floor, cell, edge }) => ({ floor, kind: 'doorway' as const, between: [cell, cell], edge }))]
    .filter(({ floor, kind, between }) => kind !== 'open' && floor === room.floor && between.some((cell) => room.cells.includes(cell)));

  for (const room of plan.rooms) {
    // Over the floor of a sunken hall they would hang in the air.
    if (!isIndoors(room) || isStair(room) || storeys.dropOf(room) > 0) continue;
    // Nor beside a strongroom's door that the mill's water hides, nor in there: one that leads nowhere would be taken for it.
    if (plan.wetCellar?.room === room.id || room.purpose === 'strongroom') continue;
    const walls = room.cells.flatMap((cell) => plainWalls(room.floor, cell).map((wall) => ({ cell, ...wall })));
    if (room.kind === 'greatHall') {
      // Great doors at its far end, as far as can be from the ways that people come in by.
      const ways = waysOf(room).map(({ edge }) => middleOf(edge));
      const far = walls.map((wall) => ({ wall, by: Math.min(Infinity, ...ways.map((way) => distance(way, middleOf([wall.side.from, wall.side.to])))) })).sort((a, b) => b.by - a.by)[0];
      if (far) add(room.floor, far.wall.cell, far.wall.i, GREAT_DOORS);
      continue;
    }
    if (room.kind === 'corridor') {
      for (const { cell, side, i } of walls) {
        const { sides } = storeys.cells.get(cell)!;
        // The end of a straight stretch: it goes on, or came from, straight opposite, and no room is behind.
        const [dx, dy] = direction(side.from, side.to);
        const isEnd = sides.some((other) => {
          const stand = storeys.standing(room.floor, cell, other);
          const [ox, oy] = direction(other.from, other.to);
          return Math.hypot(ox + dx, oy + dy) < 0.01 && (stand.kind === 'clear' || stand.kind === 'wall' && (stand.opening === 'arcade' || stand.opening === 'narrowArcade'));
        });
        if (isEnd && !isRoom(storeys.at(room.floor, side.beyond)) && chance(`blind ${room.id} ${cell} ${i}`) < BLIND.corridorEnd) add(room.floor, cell, i, DOUBLE);
      }
      continue;
    }
    const share = BLIND[room.kind as keyof typeof BLIND] ?? 0;
    for (const { cell, side, i } of walls) {
      if (isRoom(storeys.at(room.floor, side.beyond)) || chance(`blind ${room.id} ${cell} ${i}`) >= share) continue;
      add(room.floor, cell, i, isGrand(room) ? GRAND_DOUBLE : DOUBLE);
      // One is enough for a room.
      break;
    }
  }
  return chosen;
}

/** Half the width kept clear for walking, from the middle of a cell to each of its ways: the player's side, and some to spare. */
const WALK = 0.2;
/** So far straight in from a way, a body's width is clear too. */
const STRAIGHT_IN = 0.82;
/** No part of a vault hangs lower than this. */
const LOWEST_VAULT = 0.85;
/** What a shaft or pier takes up, its base and capital with it. */
const SHAFT = PIER + 0.05;
/** A lamp's middle keeps this far from a door. */
const LAMP: Record<Lamp['kind'], number> = { 'Wall torch': 0.08, Lantern: 0.08, 'Floor candelabrum': 0.18, Chandelier: 0.36, Fireplace: 0.7 };
/**
 * How far out from the wall its hinges may be, beyond the moulding: more where a shaft's base is in the way, or for a leaf to lie
 * back in front of a whole shaft. */
const STAND_OFFS = [0, 0.04, 0.1];
/** A way is looked for from another no further off than this. */
const IN_SIGHT = 9;
/** How far a leaf may be swung past straight in: as far as there is room for. */
const LEANS = [90, 65, 50, 40, 30, 20, 12, 6, 0].map((degrees) => (degrees * Math.PI) / 180);

/** The doors placed, and what each takes up of its room's floor. */
export interface Doors extends Furnishings {
  blind: ReadonlyMap<string, BlindWay>;
  /** Where gates stand open across a court. Their posts are with the railings. */
  crossed: readonly Narrows[];
  /** What stands open in each way that has a door at all, by the middle of the way. Many have none. */
  hung: readonly { readonly floor: number; readonly at: Point; readonly kind: 'door' | 'iron gate' }[];
}

/** What a piece takes up in plan, as `hangDoors` counts it. */
export function doorFootprint({ at, facing, block }: Furnishing): Footprint | null {
  if (!block) return null;
  const middle = (block.from + block.to) / 2;
  const [fx, fy] = [Math.cos(facing), Math.sin(facing)];
  return { at: [at[0] + fx * middle, at[1] + fy * middle], run: [-fy, fx], long: block.width / 2, wide: (block.to - block.from) / 2 };
}

/** Kept clear round a lever's post, for the lever and whoever hangs on it. */
const LEVER_ROOM = 0.24;

export interface HangOptions extends BlindOptions { hasVault(room: Room): boolean; hasWindow(floor: number, cell: string, side: number): boolean; lamps: readonly Lamp[]; blind: ReadonlyMap<string, BlindWay>;
  /** Where gates could stand across a court. */
  narrows: readonly Narrows[];
  workRooms: WorkRooms;
  /** The ledges outside, and Bat's rope: no leaf stands before the windows that one goes out to them by. */
  ledges?: readonly Pick<CastleLedge, 'floor' | 'ends'>[];
  /** The high bridges that are let down: no leaf stands where their levers do. */
  drawnBridges?: readonly DrawnBridge[];
}

export function hangDoors({ storeys, chance, hasVault, hasWindow, lamps, blind, narrows, workRooms, ledges = [], drawnBridges = [] }: HangOptions): Doors {
  const { plan } = storeys;
  const isOfMice = plan.recipe.house === 'crumb';
  const models: Model[] = [];
  const numbers = new Map<string, number>();
  const pieces: Furnishing[] = [];
  const hung: Doors['hung'][number][] = [];
  /** What the leaves hung so far take up, by floor. */
  const taken = new Map<number, Footprint[]>();
  for (const bridge of drawnBridges) for (const [x, y] of postsOf(bridge)) taken.set(bridge.floor, [...(taken.get(bridge.floor) ?? []), strip([x - LEVER_ROOM, y], [x + LEVER_ROOM, y], LEVER_ROOM)]);

  function add(part: DoorPart, room: string, at: Point, floor: number, facing: number, isSolid: boolean, leaf?: Furnishing['leaf']) {
    const { way } = part;
    const width = part.kind === 'portcullis' ? way.width : fitLeaves(way, part.leaves)!.width;
    const model: Model = { kind: part.kind === 'door' ? 'Door leaf' : part.kind === 'iron gate' ? 'Iron gate leaf' : 'Portcullis', width, length: way.top, version: 0, door: part };
    const key = modelKey(model);
    if (!numbers.has(key)) {
      numbers.set(key, models.length);
      models.push(model);
    }
    const piece: Furnishing = {
      model: numbers.get(key)!, room, at: [...at, baseOf(floor)], facing,
      block: isSolid ? { width, from: -LEAF.back, to: LEAF.front, height: way.top } : null,
      ...(isSolid && leaf && { leaf }),
    };
    pieces.push(piece);
  }
  const partOf = (style: DoorStyle, way: ArchedWay, hand: 'left' | 'right', isRaised = false): DoorPart => {
    const fit = fitLeaves(way, style.leaves);
    // The wicket is in the right leaf of two.
    const hasWicket = style.hasWicket && (style.leaves === 1 || hand === 'right') && fit !== undefined && fitWicket(way, fit) !== undefined;
    return { ...style, hasWicket, way: { width: way.width, springing: way.springing, top: way.top }, hand, isRaised };
  };

  /** Shuts a side of a cell with a style's leaves, or a portcullis, their fronts to the cell and their backs `back` in from the middle of the wall. */
  function shut(style: DoorStyle, floor: number, side: Side, hole: Hole, back: number, room: string) {
    const { at, length } = frameOf(side.from, side.to, 0);
    const [[ox, oy], [ix, iy]] = [at(0, 0, 0), at(0, 1, 0)];
    const facing = Math.atan2(iy - oy, ix - ox);
    const spot = (along: number): Point => [at(along, back, 0)[0], at(along, back, 0)[1]];
    if (style.kind === 'portcullis') {
      add(partOf(style, hole, 'left'), room, spot(length / 2), floor, facing, true);
      return;
    }
    const { width } = fitLeaves(hole, style.leaves)!;
    for (const hand of style.leaves === 2 ? (['left', 'right'] as const) : (['left'] as const)) {
      // Seen from the cell, the left is where the side ends.
      const hinge = hole.width / 2 - DOOR.gap - width / 2;
      add(partOf(style, hole, hand), room, spot(length / 2 + (hand === 'left' ? hinge : -hinge)), floor, facing, true);
    }
  }
  const idOf = (room: Filling) => (isIndoors(room) ? room.id : OUTDOORS);

  for (const { floor, cell, side, hole, style } of blind.values()) shut(style, floor, storeys.cells.get(cell)!.sides[side], hole, LEAF.back + 0.01, idOf(storeys.at(floor, cell)));
  for (const { floor, between, edge, way, kind } of storeys.grilles) {
    if (kind !== 'iron gate' && kind !== 'portcullis') continue;
    const side = sideOf(floor, between[0], edge)!.side;
    // One with a court beyond it is seen from the open, even where the room is too far off to be drawn.
    const isByCourt = between.some((cell) => !isIndoors(storeys.at(floor, cell)));
    // In the very middle of the wall, to look the same from both sides.
    shut(kind === 'portcullis' ? PORTCULLIS : IRON_DOUBLE, floor, side, wayThrough(way, side.length), kind === 'portcullis' ? 0 : -DOOR.thick / 2, isByCourt ? OUTDOORS : idOf(storeys.at(floor, between[0])));
  }

  // Open, beside the ways that people walk.

  /** Between which cells the routes go. In a hall that is open on, a leaf may stand at one end of a long open side that none goes through. */
  const walked = new Set(walksOf(plan).flatMap((route) => route.slice(1).flatMap(({ floor, cell }, i) => [`${floor} ${cell} ${route[i].cell}`, `${floor} ${route[i].cell} ${cell}`])));
  const waysAt = new Map<string, (readonly [Point, Point])[]>();
  const noteWay = (floor: number, cell: string, edge: readonly [Point, Point]) => {
    const key = `${floor} ${cell}`;
    waysAt.set(key, [...(waysAt.get(key) ?? []), edge]);
  };
  /** The long open sides that no route goes through. */
  const quietSides = new Map<string, (readonly [Point, Point])[]>();
  /** Whether an open side is left clear: 1.8 m through its middle, or where that cannot be, 1.1 m there or to one side of it. */
  const isPassable = ([p, q]: readonly [Point, Point], leaves: readonly Footprint[], isWide: boolean) => (isWide ? [0] : [-0.3, 0, 0.3]).some((aside) => {
    const [[mx, my], [ex, ey]] = [middleOf([p, q]), direction(p, q)];
    const [x, y] = [mx + ex * aside, my + ey * aside];
    const path: Footprint = { at: [x, y], run: [-ey, ex], long: 0.5, wide: isWide ? 0.45 : 0.275 };
    return !leaves.some((leaf) => overlaps(leaf, path));
  });
  /** The side of a cell that an opening is in, and the kind of way it is there. */
  function sideOf(floor: number, cell: string, [p, q]: readonly [Point, Point]) {
    const { sides } = storeys.cells.get(cell)!;
    const isEnd = (one: Point, other: Point) => distance(one, other) < 1e-6;
    const side = sides.find(({ from, to }) => (isEnd(from, p) && isEnd(to, q)) || (isEnd(from, q) && isEnd(to, p)));
    const stand = side && storeys.standing(floor, cell, side);
    return side && stand?.kind === 'wall' && stand.opening ? { side, kind: stand.opening } : undefined;
  }
  /** Whether an open side has a wall leaning in at one of its ends, as beside an octagon. */
  const isPinched = ({ between, edge: [p, q] }: Opening) => between.some((id) => storeys.cells.get(id)!.sides.some((side) =>
    [[p, q], [q, p]].some(([a, b]) => distance(side.from, a) < 1e-6 && distance(side.to, b) < 1e-6) && storeys.hasSharpEnd(id, side)));
  for (const opening of plan.openings) {
    const { floor, kind, between, edge } = opening;
    if (kind === 'open' && distance(...edge) > 1.5 && !walked.has(`${floor} ${between[0]} ${between[1]}`) && !isPinched(opening)) {
      for (const cell of between) quietSides.set(`${floor} ${cell}`, [...(quietSides.get(`${floor} ${cell}`) ?? []), edge]);
      continue;
    }
    for (const cell of between) noteWay(floor, cell, edge);
  }
  for (const { floor, cell, edge } of plan.gates) noteWay(floor, cell, edge);
  for (const { floor, ends } of ledges) for (const { cell, side } of ends) {
    const { from, to } = storeys.cells.get(cell)!.sides[side];
    noteWay(floor, cell, [from, to]);
  }

  /** What a leaf has to keep clear of in and round one cell on one floor. */
  interface Surroundings {
    /** Each side's wall, as its own door and as others see it, and the room before its window or way. */
    walls: { side: Side; own: Footprint; other: Footprint; before: Footprint | null }[];
    corners: { at: Point; clear: number }[];
    walks: Footprint[];
    quiet: readonly (readonly [Point, Point])[];
  }
  const known = new Map<string, Surroundings>();
  function surroundings(floor: number, id: string): Surroundings {
    const key = `${floor} ${id}`;
    const before = known.get(key);
    if (before) return before;
    const { sides, centre, cell: { outline } } = storeys.cells.get(id)!;
    const stands = sides.map((side) => storeys.standing(floor, id, side));
    const found: Surroundings = {
      walls: sides.flatMap((side, i) => {
        const stand = stands[i];
        if (stand.kind !== 'wall') return [];
        const { at, length } = frameOf(side.from, side.to, 0);
        const spot = (along: number, into: number): Point => [at(along, into, 0)[0], at(along, into, 0)[1]];
        const wall = (deep: number) => strip(spot(0, deep / 2), spot(length, deep / 2), deep / 2);
        const hole = stand.opening ? wayThrough(stand.opening, length) : blind.get(blindKey(floor, id, i))?.hole;
        const reach = (hole?.width ?? 0.84) / 2 + SURROUND.width;
        return [{
          side, own: wall(HALF_WALL), other: wall(HALF_WALL + 0.004),
          before: hole || hasWindow(floor, id, i) ? strip(spot(length / 2 - reach, 0.21), spot(length / 2 + reach, 0.21), 0.21) : null,
        }];
      }),
      // Whatever stands at a corner: a shaft where walls meet, or a column.
      corners: sides.flatMap(({ from }, i) => {
        const isWalled = stands[i].kind === 'wall' || stands[(i + sides.length - 1) % sides.length].kind === 'wall';
        return outline.some((p) => distance(p, from) < 1e-6) ? [{ at: from, clear: isWalled ? SHAFT : SHAFT - 0.06 }] : [];
      }),
      walks: (waysAt.get(key) ?? []).flatMap((edge) => {
        const [middle, d] = [middleOf(edge), direction(...edge)];
        // Straight in as well, where the cell's middle is not straight before the way.
        const side = (centre[0] - middle[0]) * -d[1] + (centre[1] - middle[1]) * d[0] > 0 ? 1 : -1;
        return [strip(centre, middle, WALK), strip([middle[0] - d[1] * side * STRAIGHT_IN, middle[1] + d[0] * side * STRAIGHT_IN], middle, 0.125)];
      }),
      quiet: quietSides.get(key) ?? [],
    };
    known.set(key, found);
    return found;
  }

  const vaults = new Map<string, (at: Point) => number>();
  /** How low the ceiling is over a place on a room's floor. Halls of two storeys have none there, and timber ceilings are level. */
  function ceilingOver(floor: number, room: Filling, spot: Point): number {
    const id = storeys.cellAt(...spot)!;
    if (!isIndoors(room) || !hasVault(room) || storeys.topFloorOf(room, id) > floor) return Infinity;
    const key = `${floor} ${id}`;
    if (!vaults.has(key)) {
      const { cell: { outline }, centre, sides } = storeys.cells.get(id)!;
      vaults.set(key, vaultOver(outline, centre, 1, openEdges(outline, sides, (beyond) => storeys.at(floor, beyond) === room)));
    }
    return vaults.get(key)!(spot);
  }

  /** Whether a leaf can stand somewhere in a room: clear of the walls, their shafts, the lamps, other leaves, and all that is walked. */
  function isFree(leaf: Footprint, top: number, floor: number, room: Filling, cell: PlanCell, own: Side, isWide: boolean): boolean {
    const others = taken.get(floor) ?? [];
    if (others.some((other) => overlaps(leaf, other))) return false;
    for (const id of new Set([cell.id, ...cell.sides.map(({ beyond }) => beyond)])) {
      if (id === undefined || storeys.at(floor, id) !== room) continue;
      const { walls, corners: posts, walks, quiet } = surroundings(floor, id);
      if (walls.some(({ side, own: wall, other, before }) => (side === own ? overlaps(leaf, wall) : overlaps(leaf, other) || before !== null && overlaps(leaf, before)))) return false;
      if (posts.some(({ at, clear }) => away(leaf, at) < clear) || walks.some((walk) => overlaps(leaf, walk))) return false;
      if (quiet.some((edge) => !isPassable(edge, [leaf, ...others], isWide))) return false;
    }
    if (plan.crown.floor === floor && away(leaf, plan.crown.at) < 0.6) return false;
    const corners = cornersOf(leaf);
    const middles = corners.map((p, i) => middleOf([p, corners[(i + 1) % 4]]));
    if ([...corners, ...middles, leaf.at].some(([x, y]) => storeys.at(floor, storeys.cellAt(x, y)) !== room)) return false;
    return !lamps.some(({ kind, room: lit, at: [x, y, z], facing }) => {
      if (lit !== (isIndoors(room) ? room.id : null) || z > baseOf(floor) + (kind === 'Chandelier' ? top + 0.7 : top) || z < baseOf(floor) - 0.1) return false;
      // A torch is its bracket and, further out, its flame.
      return (kind === 'Wall torch' ? [0.15, 0.3] : [0]).some((out) => away(leaf, [x + Math.cos(facing) * out, y + Math.sin(facing) * out]) < LAMP[kind]);
    });
  }

  /** A doorway as a room's other ways see it: the lines to its middle that nothing of the room's own walls stops, worked out once. */
  const sights = new Map<string, Footprint[]>();
  function sightsOf(floor: number, room: Filling, edge: readonly [Point, Point]): Footprint[] {
    if (!isRoom(room)) return [];
    const to = middleOf(edge);
    const key = `${floor} ${room.id} ${to}`;
    let lines = sights.get(key);
    if (!lines) {
      const isIn = (cell: string) => storeys.at(floor, cell) === room;
      const others = [...plan.openings.filter((one) => one.floor === floor && one.kind !== 'open' && one.between.filter(isIn).length === 1), ...plan.gates.filter((one) => one.floor === floor && isIn(one.cell))];
      lines = others.flatMap((other) => {
        const from = middleOf(other.edge);
        const far = distance(from, to);
        if (far < 0.5 || far > IN_SIGHT) return [];
        const at = (t: number): Point => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
        for (let d = 0.4; d < far - 0.4; d += 0.25) if (!isIn(storeys.cellAt(...at(d / far))!)) return [];
        return [strip(at(0.15 / far), at(1 - 0.05 / far), 0.01)];
      });
      sights.set(key, lines);
    }
    return lines;
  }
  /** Whether a leaf that stands open there would hide its own doorway from another way: a player walked past a door twice for its own open leaf (#414). */
  const hides = (leaves: readonly Footprint[], floor: number, room: Filling, edge: readonly [Point, Point]) =>
    sightsOf(floor, room, edge).some((line) => leaves.some((leaf) => overlaps(leaf, line)));

  /** The open sides between a room's own cells. */
  const openSides = new Map<string, Footprint[]>();
  /** Whether a leaf stands across one of them, where one would have less room to go by: it is not swung out so to be seen by. */
  function isAcross(leaf: Footprint, floor: number, room: Filling): boolean {
    if (!isRoom(room)) return false;
    const key = `${floor} ${room.id}`;
    let sides = openSides.get(key);
    if (!sides) openSides.set(key, sides = plan.openings.filter((one) => one.floor === floor && one.kind === 'open' && storeys.at(floor, one.between[0]) === room).map(({ edge: [p, q] }) => strip(p, q, 0.01)));
    return sides.some((side) => overlaps(leaf, side));
  }

  /** Hangs a style's leaves on one side of a way, as far back as they will go. Not at all, if there is no room for them. */
  function hang(style: DoorStyle, floor: number, id: string, edge: readonly [Point, Point], name: string, { across, fixed, isSeen = false }: { across?: { side: Side; way: ArchedWay }; fixed?: readonly [lean: number, off: number]; isSeen?: boolean } = {}): boolean {
    const room = storeys.at(floor, id);
    const found = across ?? sideOf(floor, id, edge);
    if (!found) return false;
    const { side } = found;
    const way = 'way' in found ? found.way : wayThrough(found.kind, side.length);
    const fit = fitLeaves(way, style.leaves);
    if (!fit) return false;
    const { at, length } = frameOf(side.from, side.to, 0);
    const [along, into] = [direction(side.from, side.to), [at(0, 1, 0)[0] - at(0, 0, 0)[0], at(0, 1, 0)[1] - at(0, 0, 0)[1]]];
    const cell = storeys.cells.get(id)!;
    const stand = (hand: 'left' | 'right', lean: number, off: number) => {
      // The front is outside when it is closed, so seen from the front the left is where the side starts.
      const { hinge, run: { away: aside, into: inward } } = openLeaf(HALF_WALL + SURROUND.proud + off, lean);
      const way1 = hand === 'left' ? -1 : 1;
      const run: Point = [along[0] * aside * way1 + into[0] * inward, along[1] * aside * way1 + into[1] * inward];
      const [hx, hy] = at(length / 2 + way1 * (way.width / 2 + hinge.away), hinge.into, 0);
      const front: Point = hand === 'left' ? [run[1], -run[0]] : [-run[1], run[0]];
      const middle: Point = [hx + (run[0] * fit.width) / 2, hy + (run[1] * fit.width) / 2];
      const [long, wide, shift] = [(fit.width + LEAF.pin) / 2, (LEAF.front + LEAF.back) / 2, (LEAF.front - LEAF.back) / 2];
      const leaf: Footprint = { at: [middle[0] + front[0] * shift - (run[0] * LEAF.pin) / 2, middle[1] + front[1] * shift - (run[1] * LEAF.pin) / 2], run, long, wide };
      // Which side of it the wall beside the way is, where the corner behind an open door is (`src/castle/pieceLevel.ts`).
      const wallOnFront = along[0] * way1 * front[0] + along[1] * way1 * front[1] > 0;
      return { hand, middle, front, leaf, open: { hingeOnLeft: hand === 'right', wallOnFront, shuts: [-along[0] * way1, -along[1] * way1] as const } };
    };
    /** Places along a leaf and its height there, where that is over the lowest that a vault comes down to. */
    const tops = Array.from({ length: 15 }, (_, k) => (k / 14) * fit.width).map((from) => [from, heightIn(way, from + DOOR.gap)] as const).filter(([, top]) => top > LOWEST_VAULT);
    /** Whether all along its top it is lower than the ceiling. */
    const isUnderCeiling = (hand: 'left' | 'right', [mx, my]: Point, [fx, fy]: Point) => tops.every(([from, top]) => {
      const along = (hand === 'left' ? 1 : -1) * (from - fit.width / 2);
      return [-LEAF.back, LEAF.front / 2, LEAF.front].every((out) => ceilingOver(floor, room, [mx - fy * along + fx * out, my + fx * along + fy * out]) > top + 0.01);
    });
    const first = chance(`hand ${name}`) < 0.5 ? 'left' : 'right';
    const choices = style.leaves === 2 ? [['left', 'right'] as const] : [[first] as const, [first === 'left' ? 'right' : 'left'] as const];
    if (fixed) {
      for (const hand of ['left', 'right'] as const) {
        const { middle, front, leaf } = stand(hand, ...fixed);
        add(partOf(style, way, hand), idOf(room), middle, floor, Math.atan2(front[1], front[0]), true);
        taken.set(floor, [...(taken.get(floor) ?? []), leaf]);
      }
      return true;
    }
    const hasQuiet = [id, ...cell.sides.map(({ beyond }) => beyond)].some((one) => quietSides.has(`${floor} ${one}`));
    for (const [isWide, lean, off] of (hasQuiet ? [true, false] : [true]).flatMap((first) => LEANS.flatMap((one) => STAND_OFFS.map((other) => [first, one, other] as const)))) {
      for (const hands of choices) {
        const leaves = hands.map((hand) => stand(hand, lean, off));
        if (isSeen && (hides(leaves.map(({ leaf }) => leaf), floor, room, edge) || (lean < LEANS[0] && leaves.some(({ leaf }) => isAcross(leaf, floor, room))))) continue;
        if (!leaves.every(({ hand, middle, front, leaf }) => isFree(leaf, way.top, floor, room, cell, side, isWide) && isUnderCeiling(hand, middle, front))) continue;
        for (const { hand, middle, front, leaf, open } of leaves) {
          // The right one of two has it, as it has the wicket.
          const hasMouses = style.kind === 'door' && (style.leaves === 1 || hand === 'right') && !partOf(style, way, hand).hasWicket && fitMouseDoor(fit) && (isOfMice || (style.leaves === 1 && !style.isGrand && hand === 'left' && chance(`mouse door ${name}`) < MOUSE_DOORS));
          add({ ...partOf(style, way, hand), ...(hasMouses && { mouseDoor: 'shut' as const }) }, idOf(room), middle, floor, Math.atan2(front[1], front[0]), true, open);
          taken.set(floor, [...(taken.get(floor) ?? []), leaf]);
        }
        return true;
      }
    }
    return false;
  }

  /** A portcullis drawn up into the arch of a way. */
  function raise(floor: number, id: string, edge: readonly [Point, Point], hole: Hole) {
    const room = storeys.at(floor, id);
    const { from, to } = sideOf(floor, id, edge)!.side;
    const { at } = frameOf(from, to, 0);
    const [[ox, oy], [ix, iy]] = [at(0, 0, 0), at(0, 1, 0)];
    add(partOf(PORTCULLIS, hole, 'left', true), idOf(room), middleOf(edge), floor, Math.atan2(oy - iy, ox - ix), false);
  }

  for (const [i, { floor, cell, edge }] of plan.gates.entries()) {
    const { gatehouse, kind, out, ...frame } = entrancesOf(plan)[i];
    // A palace has none. Those that a machine winds up and lets down are drawn with it.
    const isWound = i === 0 && isGateWound(storeys);
    if (kind !== 'porch' && !isWound) raise(floor, cell, edge, wayThrough('gate', distance(...edge)));
    // Outwards, for inside it every route turns aside at once, past where the leaves would stand.
    const { beyond } = sideOf(floor, cell, edge)!.side;
    // In a passage they stand straight out along its walls, and another portcullis hangs in its front arch.
    if (beyond) hang(GREAT_DOORS, floor, beyond, edge, `gate ${i}`, kind === 'gatehouse' ? { fixed: [0, BACK_FACE - HALF_WALL - SURROUND.proud] } : {});
    if (!gatehouse) continue;
    const { passage, arch } = gatehouse;
    if (!isWound) add(partOf(PORTCULLIS, { width: arch.half * 2, springing: arch.springing, top: arch.top }, 'left', true), OUTDOORS, outOfFrame({ ...frame, out }, 0, passage.length - 0.38), floor, Math.atan2(out[1], out[0]), false);
  }

  /** Which of a way's two cells its door opens into: a room rather than a corridor, and the grander of two rooms. */
  const order = ({ floor, between }: Opening, name: string) => {
    const rank = (id: string) => {
      const room = storeys.at(floor, id);
      return !isRoom(room) || !isIndoors(room) || isStair(room) ? 0 : room.kind === 'corridor' || room.kind === 'bridge' ? 1 : isGrand(room) ? 3 : 2;
    };
    const [one, other] = between;
    const sorted = rank(one) - rank(other) || chance(`into ${name}`) - 0.5;
    // Never on a gallery up in a hall, where a leaf would be in the way.
    return (sorted > 0 ? [one, other] : [other, one]).filter((id) => rank(id) > 0 && (storeys.at(floor, id) as Room).floor === floor
      // Nor over the steps down into a sunken hall.
      && !(floor === 1 && storeys.sunken.has(id)));
  };

  for (const opening of plan.openings) {
    const { floor, kind, between: [one, other], edge } = opening;
    const [a, b] = [storeys.at(floor, one), storeys.at(floor, other)];
    // Never within one room.
    if (kind === 'open' || a === b || !isRoom(a) || !isRoom(b)) continue;
    // Nobody hangs a door in what is walled up.
    if (isWalledUp(plan, opening)) continue;
    const name = `${floor} ${one} ${other}`;
    const found = sideOf(floor, one, edge) ?? sideOf(floor, other, edge);
    if (!found) continue;
    const hole = wayThrough(found.kind, found.side.length);
    if (kind === 'arcade') {
      // One stretch of corridor to the next: nearly always just an arch. A few on the lower floors can be shut off.
      if (floor <= 2 && isIndoors(a) && isIndoors(b) && hole.width > 1 && chance(`arcade ${name}`) < 0.14) raise(floor, one, edge, hole);
      continue;
    }
    const [isWide, roll] = [hole.width > 0.7, chance(`door ${name}`)];
    const isOutside = !isIndoors(a) || !isIndoors(b);
    // The strongroom's is drawn as its great door (`strongroom.ts`): one leaf, that opens to where it is seen from, and else inwards.
    const strong = plan.strongroom;
    if (strong && [a, b].some(({ id }) => id === strong.room)) {
      const [inside, before] = strong.between;
      if (![before, inside].some((id) => hang(GRAND_SINGLE, floor, id, edge, name))) hang(SINGLE, floor, inside, edge, name);
      continue;
    }
    // A stable is open to its court.
    if (isOutside && [a, b].some(({ id }) => workRooms.get(id)?.use === 'stable')) continue;
    const grand = isGrand(a) || isGrand(b);
    const isPlain = (room: Room) => !isGrand(room) && !isStair(room) && room.kind !== 'corridor';
    // Between two plain chambers, and at a stair, about a third are only an arch.
    if (!grand && !isOutside && (isPlain(a) && isPlain(b) || isStair(a) || isStair(b)) && roll < 0.35) continue;
    const isIron = !grand && (isOutside ? roll < 0.3 : floor === 1 && roll > 0.9);
    const isSmall = [a, b].some((room) => isPlain(room) && room.cells.length <= 2);
    const styles: DoorStyle[] = isIron ? [isWide ? IRON_DOUBLE : IRON_SINGLE] : !isWide ? [grand ? GRAND_SINGLE : SINGLE]
      : grand ? [GRAND_DOUBLE] : isSmall ? [SINGLE, DOUBLE] : [DOUBLE, SINGLE];
    // So that the way itself is seen from the others there, if it can be: swung to the other side, or into the other room.
    if ([true, false].some((isSeen) => order(opening, name).some((id) => styles.some((style) => hang(style, floor, id, edge, name, { isSeen }))))) hung.push({ floor, at: middleOf(edge), kind: isIron ? 'iron gate' : 'door' });
  }
  // Tall gates across courts, well apart, wherever there is room for them to stand open.
  const crossed: Narrows[] = [];
  for (const one of narrows) {
    const at = middleOf([one.side.from, one.side.to]);
    if (crossed.some(({ side }) => distance(middleOf([side.from, side.to]), at) < APART)) continue;
    // They open to whichever side has room beside its walls' own doors.
    const beyond = storeys.cells.get(one.side.beyond!)!.sides.find((side) => side.beyond === one.cell)!;
    const sides = [[one.cell, one.side], [one.side.beyond!, beyond]] as const;
    if (sides.some(([cell, side]) => hang(IRON_DOUBLE, 1, cell, [side.from, side.to], `across ${cell}`, { across: { side, way: COURT_WAY } }))) crossed.push(one);
  }
  return { models, pieces, blind, crossed, hung };
}

/** What a furnishing takes up out from its wall, and a table with room to walk by along each side and round its ends. */
const DEEP = { onWall: 0.16, besideTable: 1.24, beyondTable: 0.15 };

/** What the leaves in each room take up, standing open. */
export function leavesOf(doors: Doors): (room: string) => readonly Footprint[] {
  const byRoom = new Map<string, Footprint[]>();
  for (const piece of doors.pieces) {
    const leaf = doorFootprint(piece);
    if (leaf) byRoom.set(piece.room, [...(byRoom.get(piece.room) ?? []), leaf]);
  }
  return (room) => byRoom.get(room) ?? [];
}

/**
 * The furnishings but for those that a door's leaf would touch. Carpets stay: a door hangs clear of the floor, to pass
 * over them.
 */
export function clearOfDoors({ models, pieces }: Furnishings, doors: Doors): Furnishings {
  const byRoom = new Map<string, { leaf: Footprint; low: number; high: number }[]>();
  for (const piece of doors.pieces) {
    const leaf = doorFootprint(piece);
    if (leaf) byRoom.set(piece.room, [...(byRoom.get(piece.room) ?? []), { leaf, low: piece.at[2], high: piece.at[2] + piece.block!.height }]);
  }
  const kept = pieces.filter(({ model, room, at: [x, y, z], facing, block }) => {
    const { kind, width, length } = models[model];
    if (kind === 'Large rug' || kind === 'Runner' || kind === 'Straw' || kind === 'Stair runner') return true;
    const [fx, fy] = [Math.cos(facing), Math.sin(facing)];
    const isStanding = kind === 'Trestle table' || kind === 'Lectern' || kind === 'Oak chair' || kind === 'High-backed chair';
    /** How far what is on a wall stands out from it. */
    const deep = Math.max(DEEP.onWall, block?.to ?? 0);
    const own: Footprint = kind === 'Trestle table' ? { at: [x, y], run: [fx, fy], long: length / 2 + DEEP.beyondTable, wide: DEEP.besideTable / 2 }
      : isStanding ? { at: [x, y], run: [fx, fy], long: Math.max(width, length) / 2 + 0.05, wide: Math.max(width, length) / 2 + 0.05 }
        : { at: [x + (fx * deep) / 2, y + (fy * deep) / 2], run: [-fy, fx], long: width / 2, wide: deep / 2 };
    return !(byRoom.get(room) ?? []).some(({ leaf, low, high }) => z < high && z + (isStanding ? 1 : length) > low && overlaps(leaf, own));
  });
  // Only the models still used, in the order they were.
  const used = [...new Set(kept.map(({ model }) => model))].sort((a, b) => a - b);
  const number = new Map(used.map((model, i) => [model, i]));
  return { models: used.map((model) => models[model]), pieces: kept.map((piece) => ({ ...piece, model: number.get(piece.model)! })) };
}
