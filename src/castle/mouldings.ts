// The carved lines on the castle's grander walls (docs/DENTILS.md): string courses between the storeys outside, and hood
// mouldings over windows and doorways. All of it is the walls' own stone, and costs no more draws.
import { archHeight, archStops } from '../architecture/arches';
import type { Point } from '../grid/grid';
import { metres } from '../scale';
import { clearOf, hasDentils, roomBehind, TALL } from './dentils';
import { blindKey } from './doors';
import { wallCoveredTo } from './entrances';
import type { Building } from './feature';
import { frameOf, SURROUND, type Frame } from './halfWall';
import { FLOOR, HALF_WALL, wayThrough } from './measures';
import type { MeshMaker, Place } from './meshData';
import { isBuilt, isRoom, type PlanCell } from './storeys';
import { wallsAt } from './wallEnds';

/** One string course on one wall, from right to left as it is seen, on the wall's face. */
export interface StringCourse { from: Point; to: Point; foot: number }
/** A moulding over a window or a doorway, in a room or outside: the front of its point, and the way it faces. */
export interface Hood { room: string | null; top: Place; facing: number }
export interface Mouldings { strings: StringCourse[]; hoods: Hood[] }

/** A string course has its middle at the floor between two storeys. Its top slopes, to throw off the rain. Climbing plants lie over it (`wallPlants.ts`). */
export const STRING = { high: 0.07, proud: metres(0.05) } as const;
/** A hood lies round the flat moulding of its window, and stands out past it. Over a window it comes down this far below the arch. */
const HOOD = { width: 0.045, proud: 0.05, down: 0.1, stops: 4 } as const;
/** Over a doorway a hood stops this much of the arch's height above its foot, clear of the leaves that stand open beside it. */
const OVER_LEAVES = 0.45;
/** Left bare on either side of a window's own moulding. */
const SPARE = 0.02;
/** And round a banner, which sways, as it keeps from all else (`SPARE` in `cloths.ts`). */
const ROUND_CLOTH = metres(0.16);
const SHORTEST = 0.12;

interface Taken { from: Point; to: Point; low: number; high: number }

export function carveMouldings(castle: Building): Mouldings {
  const { storeys, chance, hasVault, roofs, windows, onWalls, blind, undersideAt, outsideAt, inRoom, made: { cloths } } = castle;
  const { plan } = storeys;
  const strings: StringCourse[] = [];
  const hoods: Hood[] = [];
  const isGrand = (floor: number, cell: string) => { const kind = roomBehind(storeys, floor, cell); return kind !== undefined && hasDentils(kind, chance); };

  // What a string course stops at.
  const taken: Taken[] = [
    ...onWalls,
    ...cloths.hung.filter(({ room }) => room === null).map(({ at: [x, y, z], facing, width, height }): Taken => {
      const reach = width / 2 + ROUND_CLOTH;
      const [ax, ay] = [-Math.sin(facing) * reach, Math.cos(facing) * reach];
      return { from: [x - ax, y - ay], to: [x + ax, y + ay], low: z - height - ROUND_CLOTH, high: z + ROUND_CLOTH };
    }),
    ...windows.map(({ cell, side, width, foot, top }): Taken => {
      const { from, to, length } = storeys.cells.get(cell)!.sides[side];
      const reach = (width / 2 + SURROUND.width + SPARE) / length;
      const at = (share: number): Point => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
      return { from: at(0.5 - reach), to: at(0.5 + reach), low: foot - SURROUND.width, high: top + SURROUND.width };
    }),
  ];

  /** The parts of a stretch of wall that nothing in the way hangs on or opens in. */
  function bareParts({ at, length }: Frame, [s0, s1]: readonly [number, number], inTheWay: readonly Taken[]): (readonly [number, number])[] {
    const [[ox, oy], [px, py], [qx, qy]] = [at(0, 0, 0), at(1, 0, 0), at(0, 1, 0)];
    const [dx, dy, nx, ny] = [px - ox, py - oy, qx - ox, qy - oy];
    let parts: (readonly [number, number])[] = [[s0, s1]];
    for (const { from, to } of inTheWay) {
      const ends = [from, to].map(([x, y]) => [(x - ox) * dx + (y - oy) * dy, Math.abs((x - ox) * nx + (y - oy) * ny)] as const);
      if (ends.some(([, off]) => off > HALF_WALL + 0.05)) continue;
      const [a, b] = [Math.min(ends[0][0], ends[1][0]), Math.max(ends[0][0], ends[1][0])];
      if (b < 0 || a > length) continue;
      parts = parts.flatMap(([p, q]) => (b <= p || a >= q ? [[p, q] as const] : [[p, a] as const, [b, q] as const]));
    }
    return parts.filter(([p, q]) => q - p > SHORTEST);
  }

  /** Between this storey and the next, where a wall goes on past both and nothing stands against it. */
  function stringCourse(floor: number, cell: PlanCell, walls: readonly ReturnType<typeof wallsAt>[], inTheWay: readonly Taken[]) {
    const { id, sides } = cell;
    if (storeys.at(floor + 1, id) !== undefined || roofs.has(`${floor + 1} ${id}`) || undersideAt(floor, id) || undersideAt(floor + 1, id)) return;
    const base = (floor - 1) * FLOOR;
    sides.forEach((side, i) => {
      const { beyond, from: p, to: q, length } = side;
      if (beyond === undefined || !isBuilt(storeys.at(floor, beyond)) || !isBuilt(storeys.at(floor + 1, beyond)) || !isGrand(floor + 1, beyond)) return;
      if (storeys.opening(floor + 1, id, beyond) || blind.has(blindKey(floor + 1, id, i))) return;
      const foot = FLOOR - STRING.high / 2;
      if (!storeys.isInside(id) && wallCoveredTo(plan, p, q, true) > base + foot) return;
      const frame = frameOf(p, q, base);
      const [under, over] = [0, 1].map((up) => clearOf(storeys, floor + up, cell, i, walls[up], false));
      const parts = bareParts(frame, [Math.max(under[0], over[0]), length - Math.max(under[1], over[1])], inTheWay);
      for (const [s0, s1] of parts) {
        string(outsideAt(p), frame, s0, s1, foot);
        const [[fx, fy], [tx, ty]] = [frame.at(s0, HALF_WALL, 0), frame.at(s1, HALF_WALL, 0)];
        strings.push({ from: [fx, fy], to: [tx, ty], foot: base + foot });
      }
    });
  }

  function addHood(maker: MeshMaker, frame: Frame, room: string | null, arch: { width: number; springing: number; top: number }, isOverLeaves: boolean) {
    const top = hood(maker, frame, arch, isOverLeaves);
    const [[ox, oy], [nx, ny]] = [frame.at(0, 0, 0), frame.at(0, 1, 0)];
    hoods.push({ room, top, facing: Math.atan2(ny - oy, nx - ox) });
  }

  let walls = wallsAt(storeys, 1);
  for (let floor = 1; floor <= storeys.highest; floor++) {
    const next = wallsAt(storeys, floor + 1);
    const [low, high] = [floor * FLOOR - STRING.high / 2, floor * FLOOR + STRING.high / 2];
    const inTheWay = taken.filter((one) => one.high > low && one.low < high);
    for (const cell of storeys.cells.values()) {
      const { id, sides } = cell;
      const here = storeys.at(floor, id);
      if (!isBuilt(here)) stringCourse(floor, cell, [walls, next], inTheWay);
      // Over the doorways of tall rooms, inside: elsewhere a vault comes down to there.
      if (!isRoom(here) || here.openToSky || here.floor !== floor || !TALL.has(here.kind) || !hasDentils(here.kind, chance)) continue;
      if (hasVault(here) && storeys.topFloorOf(here, id) === floor) continue;
      for (const side of sides) {
        const stand = storeys.standing(floor, id, side);
        if (stand.kind !== 'wall' || stand.opening !== 'doorway' && stand.opening !== 'grille') continue;
        addHood(inRoom(here.id), frameOf(side.from, side.to, (floor - 1) * FLOOR), here.id, wayThrough(stand.opening, side.length), true);
      }
    }
    walls = next;
  }

  for (const { cell, side, floor, storeys: count, width, top } of windows) {
    const { from, to, beyond } = storeys.cells.get(cell)!.sides[side];
    const last = floor + count - 1;
    if (!isGrand(floor, cell) || beyond !== undefined && (storeys.at(last + 1, beyond) !== undefined || undersideAt(last, beyond))) continue;
    // As it is seen from the open cell across the wall.
    const base = (last - 1) * FLOOR;
    addHood(outsideAt(from), frameOf(to, from, base), null, { width, springing: top - base - (width * Math.sqrt(3)) / 2, top: top - base }, false);
  }
  return { strings, hoods };
}

/** Front, a sloping top, an underside, and its two ends. */
function string(maker: MeshMaker, { at }: Frame, s0: number, s1: number, foot: number) {
  const [near, out, slope, top] = [HALF_WALL, HALF_WALL + STRING.proud, foot + STRING.high * 0.5, foot + STRING.high];
  maker.face('Carved stone', [at(s1, out, foot), at(s0, out, foot), at(s0, out, slope), at(s1, out, slope)]);
  maker.face('Carved stone', [at(s1, out, slope), at(s0, out, slope), at(s0, near, top), at(s1, near, top)]);
  maker.face('Carved stone', [at(s0, out, foot), at(s1, out, foot), at(s1, near, foot), at(s0, near, foot)]);
  maker.face('Carved stone', [at(s0, near, foot), at(s0, near, top), at(s0, out, slope), at(s0, out, foot)]);
  maker.face('Carved stone', [at(s1, out, foot), at(s1, out, slope), at(s1, near, top), at(s1, near, foot)]);
}

/** The moulding itself, from the far side of the arch over its point to the near side. It gives the front of its point. */
function hood(maker: MeshMaker, { length, at }: Frame, { width, springing, top }: { width: number; springing: number; top: number }, isOverLeaves: boolean): Place {
  const [half, rise] = [width / 2, top - springing];
  const curve = archStops(HOOD.stops).map((k): [number, number] => [(k - 1) * half, springing + archHeight(k * half, half, rise)]);
  const left: [number, number][] = isOverLeaves ? curve.filter(([, z]) => z >= springing + rise * OVER_LEAVES) : [[-half, springing - HOOD.down], ...curve];
  const line = [...left, ...left.slice(0, -1).reverse().map(([s, z]): [number, number] => [-s, z])];
  /** The line moved out from the arch, square to it. */
  const moved = (by: number) => line.map(([s, z], i): [number, number] => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [length / 2 + s - ((b[1] - a[1]) / long) * by, z + ((b[0] - a[0]) / long) * by];
  });
  const [inner, outer, back, out] = [moved(SURROUND.width), moved(SURROUND.width + HOOD.width), HALF_WALL, HALF_WALL + HOOD.proud];
  for (let i = 1; i < line.length; i++) {
    const [[a, y], [b, z], [oa, oy], [ob, oz]] = [inner[i - 1], inner[i], outer[i - 1], outer[i]];
    maker.face('Carved stone', [at(b, out, z), at(a, out, y), at(oa, out, oy), at(ob, out, oz)]);
    maker.face('Carved stone', [at(ob, out, oz), at(oa, out, oy), at(oa, back, oy), at(ob, back, oz)]);
    maker.face('Carved stone', [at(a, out, y), at(b, out, z), at(b, back, z), at(a, back, y)]);
  }
  for (const [end, isFirst] of [[0, true], [line.length - 1, false]] as const) {
    const [[a, y], [o, w]] = [inner[end], outer[end]];
    const corners = [at(a, back, y), at(a, out, y), at(o, out, w), at(o, back, w)];
    maker.face('Carved stone', isFirst ? corners.reverse() : corners);
  }
  const middle = (line.length - 1) / 2;
  return at(length / 2, out, (inner[middle][1] + outer[middle][1]) / 2);
}
