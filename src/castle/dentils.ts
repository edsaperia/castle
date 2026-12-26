// Dentils: rows of small square blocks under the castle's ledges (docs/DENTILS.md). Which walls have them goes by what is
// behind them, so that a grand range has them all along and a plain one has none.
import { DENTIL, dentilMiddles, fitDentils, type DentilFit } from '../dentilFitting';
import type { RoomKind } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { DENTILS_IN_PICTURE } from '../materials/dentils';
import { metres } from '../scale';
import { entrancesOf, outOfFrame, wallCoveredTo } from './entrances';
import { frontLedge } from './entranceStone';
import type { Building } from './feature';
import { bar, cornerOf, frameOf, SURROUND, type Frame } from './halfWall';
import { FLOOR, HALF_WALL, INNER_LEDGE, LEDGE, PIER, wayThrough } from './measures';
import { MeshMaker, type MeshData } from './meshData';
import { isBuilt, isRoom, pointKey, type PlanCell, type Storeys } from './storeys';
import { hasPier, wallsAt, type WallsAt } from './wallEnds';

/** One course outside, on one wall. */
export interface DentilCourse {
  /** Its ends on the face of the wall, from right to left as it is seen. */
  from: Point;
  to: Point;
  /** The foot of its blocks. */
  foot: number;
  count: number;
}

export interface Dentils {
  courses: DentilCourse[];
  /** The courses outside as flat pictures: four corners for each, in the same order. */
  relief: MeshData | null;
  /** The rooms whose fireplaces have a small course on their mantels. */
  mantels: string[];
}

/** The share of castles whose walls have dentils where they are over each kind of room. All others are plain. */
export const DENTIL_SHARES: Partial<Record<RoomKind, number>> = {
  topRoom: 1, greatHall: 0.85, destinationRoom: 0.7, gateHall: 0.7, towerRoom: 0.55, stairwell: 0.4, stairTower: 0.25, chamber: 0.12,
};

/** Whether a castle has dentils on its rooms of some kind: all of them or none, so that both its wings are alike. */
export const hasDentils = (kind: RoomKind, chance: Building['chance']): boolean => chance(`dentils ${kind}`) < (DENTIL_SHARES[kind] ?? 0);

/** Inside, where the light comes from all round, blocks stand out further to be seen as well. */
const INNER_PROUD = metres(0.1);
/** What kind of room a wall is the wall of: the one in it, or the highest one under it. */
export function roomBehind(storeys: Storeys, floor: number, cell: string): RoomKind | undefined {
  for (let at = floor; at > 0; at--) {
    const filling = storeys.at(at, cell);
    if (isRoom(filling)) return filling.kind;
    if (filling === undefined) return undefined;
  }
  return undefined;
}

/** The picture lies this far out from the wall, for the two not to flicker. */
const PICTURE_OUT = 0.012;
/** A pier covers this much of a wall's end, and a little more is left beside it. */
const BESIDE_PIER = Math.sqrt(PIER ** 2 - HALF_WALL ** 2) + 0.01;
/** Over a doorway: how far its small cornice goes on past the way at either end, and how deep it is over the blocks. */
const HOOD = { past: 0.12, deep: 0.06, proud: 0.075 } as const;

/**
 * How much of a wall's length its two ends take. Where the cell's next wall leans in over it, that is as far as the two
 * courses would touch. Elsewhere it is what the pier there covers, unless the wall goes straight on.
 */
export function clearOf(storeys: Storeys, floor: number, { id, sides }: PlanCell, i: number, walls: WallsAt, hasShafts: boolean): readonly [number, number] {
  const n = sides.length;
  const isWall = (k: number) => storeys.standing(floor, id, sides[k % n]).kind === 'wall';
  const at = (k: number) => {
    const { from: end, to: next } = sides[k % n];
    const { from, to } = cornerOf(sides[(k + n - 1) % n].from, end, next);
    const isBetweenWalls = isWall(k) && isWall(k + n - 1);
    if (isBetweenWalls && Math.abs(to - from - Math.PI) < 0.02 || !hasPier([...(walls.get(pointKey(end)) ?? [])])) return 0;
    const meet = (HALF_WALL + INNER_PROUD) / Math.tan((to - from) / 2);
    return isBetweenWalls && !hasShafts && to - from < Math.PI ? meet : Math.max(BESIDE_PIER, meet);
  };
  return [at(i), at(i + 1)];
}

/** The blocks themselves on a wall inside, and the narrow band under them. */
function dentilBlocks(maker: MeshMaker, frame: Frame, [s0, s1]: readonly [number, number], foot: number, { count, pitch, wide }: DentilFit): void {
  dentilBand(maker, frame, [s0, s1], HALF_WALL, foot);
  for (const middle of dentilMiddles({ count, pitch, wide })) {
    bar(maker, 'Carved stone', frame, [s0 + middle - wide / 2, s0 + middle + wide / 2], [HALF_WALL, HALF_WALL + INNER_PROUD], [foot, foot + DENTIL.high], { top: false, under: true, ends: true });
  }
}

function dentilBand(maker: MeshMaker, frame: Frame, [s0, s1]: readonly [number, number], into: number, foot: number): void {
  bar(maker, 'Carved stone', frame, [s0, s1], [into, into + DENTIL.bandProud], [foot - DENTIL.band, foot], { top: false, under: true, ends: true });
}

export function layDentils({ storeys, chance, hasVault, roofs, undersideAt, windows, outsideAt, inRoom, takeWall }: Building): Dentils {
  const { plan } = storeys;
  const courses: DentilCourse[] = [];
  const relief = new MeshMaker();
  /** Windows through two storeys, which leave no wall for a ledge between those. */
  const tall = new Set(windows.filter((window) => window.storeys > 1).map(({ floor, cell, side }) => `${floor} ${cell} ${side}`));
  const steps = new Set(plan.stairs.flatMap(({ bottom, over }) => (over ?? []).map((cell) => `${bottom.floor} ${cell}`)));

  function addOutside(frame: Frame, [s0, s1]: readonly [number, number], foot: number, base = 0, into = HALF_WALL) {
    const fit = fitDentils(s1 - s0);
    if (!fit) return;
    const { at } = frame;
    dentilBand(outsideAt([at(s0, 0, 0)[0], at(s0, 0, 0)[1]]), frame, [s0, s1], into, foot);
    const [[fx, fy], [tx, ty]] = [at(s0, into, 0), at(s1, into, 0)];
    // From some other block of the picture on each wall.
    const first = Math.floor(chance(`dentil picture ${courses.length}`) * DENTILS_IN_PICTURE);
    const across = [first + fit.count, first, first, first + fit.count];
    const [low, high] = [foot, foot + DENTIL.high];
    // The picture runs the way the blocks are counted, from the start of the side.
    relief.picture('Carved stone', [at(s1, into + PICTURE_OUT, low), at(s0, into + PICTURE_OUT, low), at(s0, into + PICTURE_OUT, high), at(s1, into + PICTURE_OUT, high)], (k) => [across[k] / DENTILS_IN_PICTURE, k < 2 ? 0.02 : 0.98]);
    courses.push({ from: [fx, fy], to: [tx, ty], foot: base + foot, count: fit.count });
  }

  const isGrand = (kind: RoomKind | undefined) => kind !== undefined && hasDentils(kind, chance);

  function outside(floor: number, cell: PlanCell, walls: WallsAt) {
    const { id, sides } = cell;
    if (storeys.at(floor + 1, id) !== undefined || undersideAt(floor, id) || steps.has(`${floor} ${id}`)) return;
    const base = (floor - 1) * FLOOR;
    const roof = roofs.get(`${floor} ${id}`);
    sides.forEach((side, i) => {
      const there = storeys.at(floor, side.beyond);
      const stand = storeys.standing(floor, id, side);
      if (stand.kind !== 'wall' || !isBuilt(there) || !isGrand(roomBehind(storeys, floor, side.beyond!))) return;
      const isTop = !isBuilt(storeys.at(floor + 1, side.beyond));
      const way = stand.opening && wayThrough(stand.opening, side.length);
      const holeTop = way ? way.top + SURROUND.width : 0;
      // Under the ledge at the wall's top; or over a grand room's doorway, if the wall goes on up.
      if (!isTop && !(way && isRoom(there) && isGrandest(there.kind))) return;
      const foot = isTop ? FLOOR - LEDGE.deep - DENTIL.high : holeTop + DENTIL.band + 0.01;
      if (holeTop > foot - DENTIL.band || foot + DENTIL.high + HOOD.deep > FLOOR + 0.05) return;
      // Not where a roof stands against it, or a gatehouse.
      if (roof && (roof.kind !== 'pitched' || Math.max(roof.rim[i], roof.rim[(i + 1) % sides.length]) > foot - DENTIL.band)) return;
      if (!storeys.isInside(id) && wallCoveredTo(plan, side.from, side.to, true) > base + foot - DENTIL.band) return;
      const frame = frameOf(side.from, side.to, base);
      const [start, end] = clearOf(storeys, floor, cell, i, walls, false);
      if (isTop) {
        addOutside(frame, [start, side.length - end], foot, base);
        return;
      }
      const half = way!.width / 2 + HOOD.past;
      const [s0, s1] = [Math.max(start, side.length / 2 - half), Math.min(side.length - end, side.length / 2 + half)];
      addOutside(frame, [s0, s1], foot, base);
      const top = foot + DENTIL.high;
      bar(outsideAt(side.from), 'Carved stone', frame, [s0, s1], [HALF_WALL, HALF_WALL + HOOD.proud], [top, top + HOOD.deep], { under: true, ends: true });
      const [[fx, fy], [tx, ty]] = [frame.at(s0, 0, 0), frame.at(s1, 0, 0)];
      takeWall({ from: [fx, fy], to: [tx, ty], low: base, high: base + top + HOOD.deep });
    });
  }

  /** Round a tall room, under the ledge at the foot of its upper storey, which here goes on over its doorways. */
  function inside(floor: number, cell: PlanCell, walls: WallsAt) {
    const { id, sides } = cell;
    const room = storeys.at(floor, id);
    if (!isRoom(room) || room.openToSky || room.floor !== floor || storeys.topFloorOf(room, id) === floor || !TALL.has(room.kind) || !hasDentils(room.kind, chance)) return;
    const foot = FLOOR - INNER_LEDGE.deep - DENTIL.high;
    sides.forEach((side, i) => {
      const stand = storeys.standing(floor, id, side);
      if (stand.kind !== 'wall') return;
      const way = stand.opening && wayThrough(stand.opening, side.length);
      if (way ? way.top + SURROUND.width > foot - DENTIL.band : tall.has(`${floor} ${id} ${i}`)) return;
      const frame = frameOf(side.from, side.to, (floor - 1) * FLOOR);
      const maker = inRoom(room.id);
      const [start, end] = clearOf(storeys, floor, cell, i, walls, hasVault(room));
      const row = [start, side.length - end] as const;
      const fit = fitDentils(row[1] - row[0]);
      if (!fit) return;
      if (way) bar(maker, 'Carved stone', frame, row, [HALF_WALL, HALF_WALL + INNER_LEDGE.proud], [FLOOR - INNER_LEDGE.deep, FLOOR], { under: true, ends: true });
      dentilBlocks(maker, frame, row, foot, fit);
    });
  }

  for (let floor = 1; floor <= storeys.highest; floor++) {
    const walls = wallsAt(storeys, floor);
    for (const cell of storeys.cells.values()) {
      if (isBuilt(storeys.at(floor, cell.id))) inside(floor, cell, walls);
      else outside(floor, cell, walls);
    }
  }
  if (isGrand('gateHall')) {
    for (const entrance of entrancesOf(plan)) {
      const ledge = frontLedge(entrance);
      if (!ledge) continue;
      // From right to left as one comes to it.
      const [left, right] = [-1, 1].map((side) => outOfFrame(entrance, side * ledge.half, ledge.out));
      const isRound = (right[0] - left[0]) * entrance.out[1] - (right[1] - left[1]) * entrance.out[0] > 0;
      const frame = isRound ? frameOf(left, right, 0) : frameOf(right, left, 0);
      addOutside(frame, [0, frame.length], ledge.under - DENTIL.high, 0, 0);
    }
  }
  return { courses, relief: relief.finish()[0] ?? null, mantels: plan.rooms.filter(({ kind }) => hasDentils(kind, chance)).map(({ id }) => id) };
}

/** The rooms whose doorways have a cornice of their own outside. */
const isGrandest = (kind: RoomKind) => kind === 'greatHall' || kind === 'topRoom' || kind === 'destinationRoom';
export const TALL: ReadonlySet<RoomKind> = new Set<RoomKind>(['topRoom', 'greatHall', 'destinationRoom', 'gateHall']);
