// The castle's dungeon as whoever plays in it meets it (docs/UNDERGROUND.md): where a captive sits, the barred doors, which
// open and shut, the gaoler's place, the keys and the table, and the wall of loose stones that can be broken through from
// the other side. The places are plain data, made with the castle's stone; what is open is kept here, on the page.
import { distance } from '../architecture/plan';
import type { Dungeon as DungeonPlan } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import type { Level } from '../player/level';
import { BODY_HEIGHT } from '../player/measures';
import { CELL_DOOR, GAOLER_TABLE, KEYS_AT } from '../props/dungeon';
import { metres } from '../scale';
import type { RoomFurnishings } from './furnish';
import { FLOOR, wayThrough } from './measures';
import type { Place } from './meshData';
import type { Grille, Storeys } from './storeys';

/** Where somebody stands, in the drawing's coordinates, and the way they face, as the player's view has it. */
export interface Spot { x: number; y: number; z: number; yaw: number }

/** A way that is shut or open: the middle of its foot, the way through it in plan (out of a cell), and its half width. */
export interface ShutWay { at: Place; out: Point; half: number; high: number; thick: number }

/** What the castle's stone says of its dungeon. */
export interface DungeonPlaces {
  /** The gaoler's room, and whether it lies below the ground. */
  room: string;
  isBelow: boolean;
  cells: { room: string; captive: Spot; door: ShutWay; /** Whether its own wall can be broken through. */ hasBreach: boolean }[];
  breach: { room: string; way: ShutWay } | null;
  /** By their table, facing it. */
  gaoler: Spot;
  /** Where the ring of keys hangs: on its board, or where there was no wall for that, on the bars beside the first cell's door. */
  keys: Spot;
  /** The free end of the table's top, and whether there is a table: otherwise it is a place on the floor. */
  table: { x: number; y: number; z: number };
  hasTable: boolean;
}

/** A way with how far it stands open: 0 shut, 1 open. While it is not wholly open it is solid. */
export interface OpenWay extends Spot { readonly share: number; open(share: number): void }

/** The ring of keys on its board. */
export interface Keys extends Spot { readonly isTaken: boolean; take(): void }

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

export function placeDungeon({ plan }: { plan: { dungeon?: DungeonPlan } }, storeys: Storeys, { models, pieces }: RoomFurnishings): DungeonPlaces | null {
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
    const spot: Point = bench ? on(bench, 0, bench.block!.to + 0.16) : [...storeys.cells.get(cell)!.centre];
    return {
      room, captive: spotAt(spot, base, [at[0] - spot[0], at[1] - spot[1]]), hasBreach: dungeon.breach?.cell === cell,
      door: { at, out, half: CELL_DOOR.width / 2, high: CELL_DOOR.height, thick: metres(0.06) },
    };
  });
  const table = standing('Gaoler table', dungeon.room);
  const board = standing('Key board', dungeon.room);
  // Without a table all of it is on the floor, in the middle of the gaoler's room.
  const [middle] = storeys.plan.rooms.find(({ id }) => id === dungeon.room)!.cells.map((id): Point => [...storeys.cells.get(id)!.centre]);
  const gaoler: Point = table ? on(table, 0, table.block!.to + 0.16) : middle;
  const top = table ? on(table, -metres(GAOLER_TABLE.free) * 1.5, metres(GAOLER_TABLE.out)) : middle;
  const face = (piece: (typeof pieces)[number]): Point => [Math.cos(piece.facing), Math.sin(piece.facing)];
  const breachWay = dungeon.breach && { at: middleOf(dungeon.breach.edge), out: through(storeys, dungeon.breach.cell, dungeon.breach.edge) };
  const hole = dungeon.breach && wayThrough('grille', distance(...dungeon.breach.edge));
  return {
    room: dungeon.room, isBelow: dungeon.floor < 1, cells,
    breach: breachWay && { room: dungeon.breach!.room, way: { ...breachWay, half: hole!.width / 2, high: hole!.top, thick: STONES_THICK } },
    gaoler: spotAt(gaoler, base, table ? [-face(table)[0], -face(table)[1]] : cells[0].door.out),
    keys: board ? spotAt(on(board, 0, KEYS_AT.out), base + KEYS_AT.up, face(board)) : onTheBars(cells[0].door, base),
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
    keys: { ...keys, get isTaken() { return isTaken; }, take() { isTaken = true; } },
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
  const shutNow = () => ways.filter(({ state }) => state.share < 1).map(({ way }) => way);
  /** A place as a way has it: along it, and through it. */
  const inWay = ({ at: [ax, ay], out: [ox, oy] }: ShutWay, x: number, z: number): [number, number] => { const [dx, dy] = [x - ax, -z - ay]; return [dx * oy - dy * ox, dx * ox + dy * oy]; };
  return {
    surfaceBelow: (x, z, top, bottom) => level.surfaceBelow(x, z, top, bottom),
    nearest(x, z, bottom, top, radius) {
      let best = level.nearest(x, z, bottom, top, radius);
      for (const way of shutNow()) {
        if (top < way.at[2] || bottom > way.at[2] + Math.max(way.high, BODY_HEIGHT)) continue;
        const [along, across] = inWay(way, x, z);
        const [a, b] = [Math.min(way.half, Math.max(-way.half, along)) - along, Math.min(way.thick / 2, Math.max(-way.thick / 2, across)) - across];
        const far = Math.hypot(a, b);
        const [ox, oy] = way.out;
        if (far <= radius && (!best || far < best.distance)) best = { distance: far, dx: a * oy + b * ox, dz: a * ox - b * oy };
      }
      return best;
    },
    cast(x, y, z, dx, dy, dz, far) {
      let best = level.cast?.(x, y, z, dx, dy, dz, far);
      for (const way of shutNow()) {
        const [along, across] = inWay(way, x, z);
        const [ox, oy] = way.out;
        const go = [dx * oy + dz * ox, dx * ox - dz * oy, dy];
        const from = [along, across, y - way.at[2]];
        const [low, high] = [[-way.half, -way.thick / 2, 0], [way.half, way.thick / 2, way.high]];
        let [enter, leave, side] = [0, far, -1];
        for (let k = 0; k < 3; k++) {
          if (Math.abs(go[k]) < 1e-9) { if (from[k] < low[k] || from[k] > high[k]) leave = -1; continue; }
          const [a, b] = [(low[k] - from[k]) / go[k], (high[k] - from[k]) / go[k]].sort((p, q) => p - q);
          if (a > enter) [enter, side] = [a, k];
          leave = Math.min(leave, b);
        }
        if (enter > leave || side < 0 || best && best.distance <= enter) continue;
        const back = go[side] > 0 ? -1 : 1;
        best = side === 2 ? { distance: enter, nx: 0, ny: back, nz: 0 } : side === 1 ? { distance: enter, nx: back * ox, ny: 0, nz: -back * oy } : { distance: enter, nx: back * oy, ny: 0, nz: back * ox };
      }
      return best;
    },
  };
}
