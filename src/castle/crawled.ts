// The passages that Mouse crawls through (docs/WAYS.md, `crawled`): inside the castle's hollow walls, in at a mousehole of one
// room and out at one of another on the same floor. Found on the finished plan, from its walls alone; which of them somebody
// is to go by is known once the heist's ways are answered, and the castle is then dressed for those: a mousehole at each end.
import { isCell, type FloorPlan, type Passage } from '../floorplan/floorPlan';
import type { PassageMaker } from '../floorplan/passages';
import type { Point } from '../grid/grid';
import { metres } from '../scale';
import { hollowWalls, nameOf, otherEnd, turnAt, waysInside, type HollowWall, type WallsOfFloor } from './insideWalls';
import { FLOOR } from './measures';
import { HOLED } from './mouseholes';
import { isIndoors, pointKey, Storeys } from './storeys';

/** As long as the game inside the walls has them (`src/minigames/walls/measures.ts`): 7 to 28 m, with two corners or more where she has to choose. */
const LONG = { least: metres(7), most: metres(28) } as const;
const CHOICES = 2;
/** So many walls of a room are looked at for a hole: the longest, and no short one, where the piers at its ends leave nobody space to stand before it. */
const HOLES = 3;
const WIDE = 1.5;

interface End { readonly room: string; readonly cell: string; readonly at: Point; readonly wall: string }

export function crawlsInside(plan: FloorPlan): Passage[] {
  const storeys = new Storeys(plan);
  const known = new Map(plan.rooms.map((room) => [room.id, room]));
  // Rooms next to each other are no way at all.
  const beside = new Set(plan.openings.flatMap(({ floor, between }) => { const [a, b] = between.map((cell) => storeys.at(floor, cell)); return isIndoors(a) && isIndoors(b) ? [`${a.id} ${b.id}`, `${b.id} ${a.id}`] : []; }));
  const found: Passage[] = [];
  for (let floor = 1; floor <= storeys.highest; floor++) {
    // Not in one that faces a court: a court can be railed, and then its walls are half railings.
    const walls = hollowWalls(storeys, floor, (cell, side) => {
      const beyond = storeys.at(floor, storeys.cells.get(cell)!.sides[side].beyond);
      return typeof beyond === 'object' && !!beyond.openToSky;
    });
    const ends = new Map<string, End[]>();
    for (const wall of [...walls.walls.values()].sort((a, b) => b.long - a.long || (a.key < b.key ? -1 : 1))) {
      if (wall.long < WIDE) continue;
      for (const { room, cell } of wall.rooms) {
        const own = known.get(room);
        const so = ends.get(room) ?? [];
        // Whoever is locked up would be gone by it.
        if (!own || isCell(own) || own.floor !== floor || own.openToSky || !HOLED.has(own.kind) || so.length >= HOLES) continue;
        ends.set(room, [...so, { room, cell, at: middleOf(wall), wall: wall.key }]);
      }
    }
    const rooms = [...ends.keys()].sort();
    rooms.forEach((room, i) => {
      const goals = rooms.slice(i + 1).filter((other) => !beside.has(`${room} ${other}`)).flatMap((other) => ends.get(other)!);
      const best = new Map<string, { long: number; passage: Passage }>();
      for (const end of ends.get(room)!) for (const way of waysInside(walls, end, goals, LONG.most)) {
        const before = best.get(way.hole.room);
        if (way.long < LONG.least || (before && before.long <= way.long) || choicesOn(walls, [end.at, ...way.corners, way.hole.at], way.along) < CHOICES) continue;
        const up = (floor - 1) * FLOOR;
        best.set(way.hole.room, { long: way.long, passage: {
          id: `crawl ${room} ${way.hole.room}`, kind: 'crawled', called: 'the mousehole', from: { room, floor, cell: end.cell }, to: { room: way.hole.room, floor, cell: way.hole.cell },
          line: [end.at, ...way.corners, way.hole.at].map(([x, y]) => [x, y, up] as const), walls: way.along.map(({ key }) => key),
        } });
      }
      for (const { passage } of best.values()) found.push(passage);
    });
  }
  return found;
}

/** How many corners of a way have another wall to go along by mistake: one that would not be told by the same word as the right one, and is not sharply back. */
export const choicesOn = ({ at }: WallsOfFloor, points: readonly Point[], along: readonly HollowWall[]): number => points.slice(1, -1).filter((corner, i) => {
  const right = nameOf(turnAt(points[i], corner, points[i + 2]));
  return (at.get(pointKey(corner)) ?? []).some((wall) => {
    if (along.includes(wall)) return false;
    const name = nameOf(turnAt(points[i], corner, otherEnd(wall, pointKey(corner))));
    return !name.startsWith('sharp') && name !== right;
  });
}).length;

export const crawled: PassageMaker = { kind: 'crawled', find: crawlsInside };

/** The end of a passage inside the walls: the room and the wall that its mousehole is in, and the way out into the room. */
export interface CrawlEnd { readonly room: string; readonly floor: number; readonly wall: string; readonly at: Point; readonly out: Point }
export interface Crawls { readonly ends: readonly CrawlEnd[]; readonly walls: ReadonlySet<string> }
const NONE: Crawls = { ends: [], walls: new Set() };
const before = new WeakMap<FloorPlan, Crawls>();

/** What the castle is dressed for: the ends of those passages that somebody's way goes by, and all the walls they run in (`floor key`), which nothing is to break. */
export function crawlsOf(storeys: Storeys): Crawls {
  const { plan } = storeys;
  const own = before.get(plan);
  if (own) return own;
  const taken = new Set((plan.critical?.ways ?? []).flatMap((way) => (way.given ? (way.stretches ?? []).map(({ passage }) => passage) : [])));
  const passages = (plan.passages ?? []).filter(({ id, walls }) => walls && taken.has(id));
  if (!passages.length) return NONE;
  const crawls: Crawls = {
    walls: new Set(passages.flatMap(({ from: { floor }, walls }) => walls!.map((key) => `${floor} ${key}`))),
    ends: passages.flatMap(({ from, to, line, walls }) => ([[from, line[0], walls![0]], [to, line[line.length - 1], walls![walls!.length - 1]]] as const).flatMap(([{ room, floor }, [x, y], wall]) => {
      const beyond = hollowWalls(storeys, floor).walls.get(wall)?.rooms.find((one) => one.room === room);
      return beyond ? [{ room, floor, wall, at: [x, y] as Point, out: beyond.out }] : [];
    })),
  };
  before.set(plan, crawls);
  return crawls;
}

const middleOf = ({ from, to }: HollowWall): Point => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
