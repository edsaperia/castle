// The castle's dungeon as whoever plays in it meets it (docs/UNDERGROUND.md): where a captive sits, the barred doors, which
// open and shut, the gaoler's place, the keys and the table, and the wall of loose stones that can be broken through from
// the other side. The places are plain data, made with the castle's stone; what is open is kept here, on the page.
import { direction, distance } from '../architecture/plan';
import type { Dungeon as DungeonPlan } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import type { Level } from '../player/level';
import { CELL_DOOR, GAOLER_TABLE, KEYS_AT } from '../props/dungeon';
import type { CastleRecipe } from '../recipe/recipe';
import { metres } from '../scale';
import type { RoomFurnishings } from './furnish';
import { gaolersHook, keysOnHook } from './gaolersHook';
import { overlaps, strip, type Footprint } from './footprint';
import { FLOOR, wayThrough } from './measures';
import type { Place } from './meshData';
import { withShutWays, type ShutWay } from './shutWays';
import type { Grille, Storeys } from './storeys';

export type { ShutWay };

/** Where somebody stands, in the drawing's coordinates, and the way they face, as the player's view has it. */
export interface Spot { x: number; y: number; z: number; yaw: number }

/** What the castle's stone says of its dungeon. */
export interface DungeonPlaces {
  /** The gaoler's room, and whether it lies below the ground. */
  room: string;
  isBelow: boolean;
  /** Whether it is the captive's own room that they are shut in, and this the room before its door (docs/UNDERGROUND.md). */
  isOwnRoom?: true;
  cells: { room: string; captive: Spot; door: ShutWay; /** Whether its own wall can be broken through. */ hasBreach: boolean }[];
  breach: { room: string; way: ShutWay } | null;
  /** By their table, facing it. */
  gaoler: Spot;
  /** Where the ring of keys hangs: on the gaoler's own hook, where Fox comes alone (gaolersHook.ts); on its board, or where there was no wall for that, on the bars beside a cell's door: the first's, or for Bat the one with the most air before it. */
  keys: Spot;
  /** The free end of the table's top, and whether there is a table: otherwise it is a place on the floor. */
  table: { x: number; y: number; z: number };
  hasTable: boolean;
}

/** A way with how far it stands open: 0 shut, 1 open. While it is not wholly open it is solid. */
export interface OpenWay extends Spot { readonly share: number; open(share: number): void }

/** The ring of keys on its board. */
export interface Keys extends Spot { readonly isTaken: boolean; /** They are being played for, and drawn by that. */ isInPlay: boolean; take(): void; /** On its hook again, as when somebody else has been locked up with it. */ hang(): void }

export interface Dungeon extends Pick<DungeonPlaces, 'room' | 'isBelow' | 'gaoler' | 'table'> {
  keys: Keys;
  /** A captive's own things, tied in a cloth on the table, for as long as they are there. */
  things: { isGone: boolean };
  cells: readonly { room: string; captive: Spot; door: OpenWay; breach: OpenWay | null }[];
  /** The room the loose wall is come to from. */
  breachFrom: string | null;
  /** All as it was at first: every way shut, and the keys on their board. */
  reset(): void;
}

const STONES_THICK = metres(0.5);
const WITHIN_DOOR = 0.35;
const baseOf = (floor: number) => (floor - 1) * FLOOR;
export const yawOf = ([dx, dy]: readonly [number, number]): number => Math.atan2(-dx, dy);
const spotAt = ([x, y]: Point, z: number, facing: readonly [number, number]): Spot => ({ x, y: z, z: -y, yaw: yawOf(facing) });

/** The bars and the loose wall, as ways in walls that nobody walks through. A cell's are as wide as its side allows. */
export function dungeonGrilles({ dungeon }: { dungeon?: DungeonPlan }): Grille[] {
  if (!dungeon) return [];
  const { floor, cells, breach } = dungeon;
  const wayOf = (edge: readonly [Point, Point]) => (distance(...edge) < 1.5 ? 'grille' as const : 'greatGrille' as const);
  return [
    ...cells.map(({ from, cell, edge }): Grille => ({ floor, between: [from, cell], edge, way: wayOf(edge), kind: 'cell bars' })),
    ...(breach ? [{ floor, between: [breach.cell, breach.from] as [string, string], edge: breach.edge, way: 'grille' as const, kind: 'loose stones' as const }] : []),
  ];
}

/** Whether it is Bat who springs somebody from the jail, on the wing: a heist has a path for each of its crew, and he is the third of them. */
export const isSprungByBat = ({ frees, pathsToTopRoom }: Pick<CastleRecipe, 'frees' | 'pathsToTopRoom'>): boolean => frees !== null && pathsToTopRoom >= 3;

/** Clear floor before a cell's door, as far from it as one stands to open it, and half as wide again as one is. */
const BEFORE_DOOR = { from: 0.12, to: 0.75, half: 0.24 };
/** The cells whose doors Bat has the most air before, by number: where the most of the gaoler's own cells meet, and with none of the jail's own doors (`leaves`) standing open before them, if there is one. */
export function airyDoors({ room, cells }: DungeonPlan, storeys: Storeys, leaves: readonly Footprint[]): number[] {
  const own = new Set(storeys.plan.rooms.find(({ id }) => id === room)!.cells);
  const airs = cells.map(({ from }) => new Set(storeys.cells.get(from)!.sides.flatMap(({ beyond }) => (beyond !== undefined && own.has(beyond) ? [beyond] : []))).size);
  const isFree = cells.map(({ from, edge: [a, b] }) => {
    const [middle, to] = [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const, storeys.cells.get(from)!.centre];
    const out = direction(middle as Point, [...to]);
    const [near, far] = [BEFORE_DOOR.from, BEFORE_DOOR.to].map((by): Point => [middle[0] + out[0] * by, middle[1] + out[1] * by]);
    return !leaves.some((leaf) => overlaps(leaf, strip(near, far, BEFORE_DOOR.half)));
  });
  const all = cells.flatMap((_, i) => (isFree[i] ? [i] : []));
  const able = all.length ? all : cells.map((_, i) => i);
  const most = Math.max(...able.map((i) => airs[i]));
  return able.filter((i) => airs[i] === most);
}

/** Beside a door, on the side of its lock, a little out from the bars. */
function onTheBars({ at: [x, y], out: [ox, oy], half }: ShutWay, base: number): Spot {
  const [aside, before] = [half + metres(0.03), metres(0.07)];
  return spotAt([x + ox * before - oy * aside, y + oy * before + ox * aside], base + KEYS_AT.up, [ox, oy]);
}

/** Which way a side's wall is gone through, from one cell to the one across it. */
function through(storeys: Storeys, from: string, edge: readonly [Point, Point]): Point {
  const [[ax, ay], [bx, by]] = edge;
  const long = Math.hypot(bx - ax, by - ay);
  const [cx, cy] = storeys.cells.get(from)!.centre;
  const out: Point = [(by - ay) / long, -(bx - ax) / long];
  return ((ax + bx) / 2 - cx) * out[0] + ((ay + by) / 2 - cy) * out[1] > 0 ? out : [-out[0], -out[1]];
}

export function placeDungeon({ plan }: { plan: { dungeon?: DungeonPlan } }, storeys: Storeys, { models, pieces }: RoomFurnishings, leaves: readonly Footprint[] = []): DungeonPlaces | null {
  const { dungeon } = plan;
  if (!dungeon) return null;
  const base = baseOf(dungeon.floor);
  const middleOf = ([[ax, ay], [bx, by]]: readonly [Point, Point]): Place => [(ax + bx) / 2, (ay + by) / 2, base];
  const standing = (kind: string, room: string) => pieces.find((piece) => piece.room === room && models[piece.model].kind === kind);
  /** A place on a piece: to its left as it faces, and out from its back. */
  const on = ({ at: [x, y], facing }: (typeof pieces)[number], left: number, out: number): Point =>
    [x + Math.cos(facing) * out - Math.sin(facing) * left, y + Math.sin(facing) * out + Math.cos(facing) * left];

  const cells = dungeon.cells.map(({ room, cell, edge }): DungeonPlaces['cells'][number] => {
    const out = through(storeys, cell, edge);
    const at = middleOf(edge);
    const bench = standing('Cell bench', room);
    // Before the bench, or in the middle, looking out through the bars.
    // In a room of their own, where there is a bed before the middle, it is just within the door.
    const within: Point = [at[0] - out[0] * WITHIN_DOOR, at[1] - out[1] * WITHIN_DOOR];
    const spot: Point = bench ? on(bench, 0, bench.block!.to + 0.16) : dungeon.isOwnRoom ? within : [...storeys.cells.get(cell)!.centre];
    return {
      room, captive: spotAt(spot, base, [at[0] - spot[0], at[1] - spot[1]]), hasBreach: dungeon.breach?.cell === cell,
      door: { at, out, half: CELL_DOOR.width / 2, high: CELL_DOOR.height, thick: metres(0.06), wants: 'key', stuff: dungeon.isOwnRoom ? 'wood' : 'iron' },
    };
  });
  const hangs = isSprungByBat(storeys.plan.recipe) ? airyDoors(dungeon, storeys, leaves)[0] : 0;
  const table = standing('Gaoler table', dungeon.room);
  const board = standing('Key board', dungeon.room);
  // Without a table all of it is on the floor, in the middle of the gaoler's room.
  const [middle] = storeys.plan.rooms.find(({ id }) => id === dungeon.room)!.cells.map((id): Point => [...storeys.cells.get(id)!.centre]);
  const gaoler: Point = table ? on(table, 0, table.block!.to + 0.16) : middle;
  const top = table ? on(table, -metres(GAOLER_TABLE.free) * 1.5, metres(GAOLER_TABLE.out)) : middle;
  const face = (piece: (typeof pieces)[number]): Point => [Math.cos(piece.facing), Math.sin(piece.facing)];
  const breachWay = dungeon.breach && { at: middleOf(dungeon.breach.edge), out: through(storeys, dungeon.breach.cell, dungeon.breach.edge) };
  const hole = dungeon.breach && wayThrough('grille', distance(...dungeon.breach.edge));
  const sits = spotAt(gaoler, base, table ? [-face(table)[0], -face(table)[1]] : cells[0].door.out);
  const hook = gaolersHook(storeys.plan, { room: dungeon.room, gaoler: sits, hasTable: table !== undefined });
  return {
    room: dungeon.room, isBelow: dungeon.floor < 1, ...(dungeon.isOwnRoom && { isOwnRoom: true as const }), cells,
    breach: breachWay && { room: dungeon.breach!.room, way: { ...breachWay, half: hole!.width / 2, high: hole!.top, thick: STONES_THICK, wants: 'dog', stuff: 'stone' } },
    gaoler: sits,
    keys: hook ? keysOnHook(hook) : board ? spotAt(on(board, 0, KEYS_AT.out), base + KEYS_AT.up, face(board)) : onTheBars(cells[hangs].door, base),
    table: { x: top[0], y: base + (table ? metres(GAOLER_TABLE.top) : 0), z: -top[1] },
    hasTable: table !== undefined,
  };
}

/** The dungeon to play in, with every way shut. */
export function openDungeon(places: DungeonPlaces | null | undefined): Dungeon | undefined {
  if (!places) return undefined;
  const wayOf = ({ at: [x, y, z], out }: ShutWay): OpenWay => {
    let share = 0;
    return { ...spotAt([x, y], z, out), get share() { return share; }, open(to) { share = Math.min(1, Math.max(0, to)); } };
  };
  const { room, isBelow, gaoler, keys, table, cells, breach } = places;
  const loose = breach && wayOf(breach.way);
  let isTaken = false;
  const things = { isGone: false };
  const ways = cells.map(({ room: own, captive, door, hasBreach }) => ({ room: own, captive, door: wayOf(door), breach: hasBreach ? loose : null }));
  return {
    room, isBelow, gaoler, table, breachFrom: breach?.room ?? null, cells: ways, things,
    keys: { ...keys, isInPlay: false, get isTaken() { return isTaken; }, take() { isTaken = true; }, hang() { isTaken = false; } },
    reset() {
      isTaken = false;
      things.isGone = false;
      for (const { door, breach: wall } of ways) { door.open(0); wall?.open(0); }
    },
  };
}

/** A level in which the dungeon's ways are solid for as long as they are not wholly open. */
export function withDungeonWays(level: Level, places: DungeonPlaces | null | undefined, dungeon: Dungeon | undefined): Level {
  if (!places || !dungeon) return level;
  const ways = [
    ...places.cells.map(({ door }, i) => ({ way: door, state: dungeon.cells[i].door })),
    ...(places.breach ? [{ way: places.breach.way, state: dungeon.cells.find(({ breach }) => breach)!.breach! }] : []),
  ];
  /** Those that are not wholly open, as they are whenever it is asked. */
  return withShutWays(level, { * [Symbol.iterator]() { for (const { way, state } of ways) if (state.share < 1) yield way; } });
}
