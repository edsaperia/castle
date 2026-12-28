// The ways inside the walls that one game has: from one mousehole to another as a mouse goes, with the wrong ways that leave
// it, blocked a little way in. All of it is the castle's own walls (`src/castle/insideWalls.ts`), and where a wall is not
// to be gone along, rubble lies in it. Plain data, in plan coordinates.
import type { DressedCastle } from '../../castle/dressCastle';
import type { HollowWall, WallsOfFloor } from '../../castle/insideWalls';
import { FLOOR, HALF_WALL } from '../../castle/measures';
import { wallsBehind, type Mousehole } from '../../castle/mouseholes';
import { pointKey } from '../../castle/storeys';
import type { Point } from '../../grid/grid';
import type { Level } from '../../player/level';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { Round } from '../frame';
import type { Spot } from '../minigame';
import { LONG, PAR, STANDS, WALLS } from './measures';

/** A place where ways meet, or one ends. `door`s are the holes themselves, on the face of the wall. */
export interface Node { readonly at: Point; readonly kind: 'door' | 'corner' | 'blocked'; readonly links: readonly number[] }
/** What a wall has beside it between two nodes: a room, for the light that comes through the cracks. */
export interface Beside { readonly from: number; readonly to: number; readonly rooms: HollowWall['rooms'] }
export interface Maze {
  readonly floor: number;
  /** The height that floor is at. */
  readonly base: number;
  readonly nodes: readonly Node[];
  readonly beside: readonly Beside[];
  /** The way through, node by node: from the first door to the second. */
  readonly way: readonly number[];
  readonly rooms: readonly [string, string];
  /** In the drawing's coordinates: where she stands before she goes in, and after. */
  readonly begins: Spot;
  readonly ends: Spot;
  readonly long: number;
  readonly round: Round;
  readonly seed: number;
}

export type Turn = 'left' | 'right' | 'straight on' | 'sharp left' | 'sharp right';
/** How far to the left one turns at a place, between two others: from -π to π. */
export function turnAt(from: Point, at: Point, to: Point): number {
  const [ax, ay, bx, by] = [at[0] - from[0], at[1] - from[1], to[0] - at[0], to[1] - at[1]];
  return Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
}
export const nameOf = (turn: number): Turn => (Math.abs(turn) < 0.42 ? 'straight on' : `${Math.abs(turn) > 1.9 ? 'sharp ' : ''}${turn > 0 ? 'left' : 'right'}` as Turn);

/** The ways on for whoever comes to a node from another. */
export const onward = ({ nodes }: Pick<Maze, 'nodes'>, from: number, at: number): number[] => nodes[at].links.filter((one) => one !== from);

/** The turns still to be made, at corners with more than one way on, for whoever goes from one node to the next and on to the second door. */
export function turnsFrom(maze: Pick<Maze, 'nodes' | 'way'>, from: number, to: number): Turn[] {
  const path = pathTo(maze, from, to);
  return path.flatMap((at, i) => {
    if (i === 0 || i === path.length - 1 || onward(maze, path[i - 1], at).length < 2) return [];
    return [nameOf(turnAt(maze.nodes[path[i - 1]].at, maze.nodes[at].at, maze.nodes[path[i + 1]].at))];
  });
}
/** The nodes from here to the second door: it has no rounds, so there is one way. The way back begins with a turn about. */
export function pathTo({ nodes, way }: Pick<Maze, 'nodes' | 'way'>, from: number, to: number): number[] {
  const goal = way[way.length - 1];
  const before = new Map<number, number>([[to, from]]);
  const queue = [to];
  for (const at of queue) {
    if (at === goal) break;
    for (const next of nodes[at].links) if (next !== from && !before.has(next)) { before.set(next, at); queue.push(next); }
  }
  // Behind her (`isBehind`): she has to turn about first.
  if (!before.has(goal)) return pathTo({ nodes, way }, to, from);
  const path = [goal];
  while (path[0] !== from) path.unshift(before.get(path[0])!);
  return path;
}

/** Whether the second door is behind whoever goes from one node to the next. */
export const isBehind = (maze: Pick<Maze, 'nodes' | 'way'>, from: number, to: number): boolean => pathTo(maze, from, to)[0] !== from;

const other = (wall: HollowWall, end: string) => (pointKey(wall.from) === end ? wall.to : wall.from);
const far = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const between = (a: Point, b: Point, share: number): Point => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];

/** The shortest way over corners from one hole to each other hole on its floor, no longer than may be. */
function* waysFrom({ walls, at }: WallsOfFloor, hole: Mousehole, holes: readonly Mousehole[], most: number): Generator<{ hole: Mousehole; corners: Point[]; along: HollowWall[]; long: number }> {
  const first = walls.get(hole.wall);
  if (!first) return;
  interface Step { corner: Point; long: number; before?: Step; by: HollowWall }
  const best = new Map<string, Step>();
  const open: Step[] = [first.from, first.to].map((corner) => ({ corner, long: far(hole.at, corner), by: first }));
  while (open.length) {
    let k = 0;
    for (let i = 1; i < open.length; i++) if (open[i].long < open[k].long) k = i;
    const [step] = open.splice(k, 1);
    const key = pointKey(step.corner);
    if (step.long > most || best.has(key)) continue;
    best.set(key, step);
    for (const wall of at.get(key) ?? []) if (wall !== step.by) open.push({ corner: other(wall, key), long: step.long + wall.long, before: step, by: wall });
  }
  for (const goal of holes) {
    const wall = walls.get(goal.wall);
    if (!wall || goal === hole || wall === first) continue;
    const [end] = [wall.from, wall.to].flatMap((corner) => { const step = best.get(pointKey(corner)); return step && step.by !== wall ? [{ step, long: step.long + far(corner, goal.at) }] : []; }).sort((a, b) => a.long - b.long);
    if (!end || end.long > most) continue;
    const corners: Point[] = [];
    const along: HollowWall[] = [];
    for (let step: Step | undefined = end.step; step; step = step.before) { corners.unshift(step.corner); along.unshift(step.by); }
    yield { hole: goal, corners, along: [...along, wall], long: end.long };
  }
}

type Castle = { readonly dressed: DressedCastle; readonly level: Level };

/** Where she stands before a hole: on the room's floor, with nothing in the way there. */
function standBefore({ level }: Castle, { at, out, floor }: Mousehole, isIn: boolean): Spot | undefined {
  const base = (floor - 1) * FLOOR;
  for (const share of [1, 0.8]) {
    const [x, y] = [at[0] + out[0] * (HALF_WALL + STANDS * share), at[1] + out[1] * (HALF_WALL + STANDS * share)];
    const ground = level.surfaceBelow(x, -y, base + metres(0.4), base - metres(0.4));
    if (ground === undefined || Math.abs(ground - base) > metres(0.08) || level.nearest(x, -y, ground + metres(0.1), ground + metres(1.1), metres(0.24))) continue;
    const way = isIn ? [-out[0], -out[1]] : out;
    return { x, y: ground, z: -y, yaw: Math.atan2(-way[0], way[1]) };
  }
  return undefined;
}

/** The way to face at a place, near the way one faces there, for the camera to have space behind and a room ahead. */
function freeWay(level: Level, { x, y, z, yaw }: Spot): number {
  const free = (way: number) => Math.min(metres(3.5), level.cast?.(x, y + metres(0.9), z, -Math.sin(way), 0, -Math.cos(way), metres(3.5))?.distance ?? Infinity);
  const ways = Array.from({ length: 12 }, (_, i) => yaw + (i * Math.PI) / 6).map((way) => ({ way, worth: free(way + Math.PI) * 2 + free(way) + 0.2 * Math.cos(way - yaw) }));
  return ways.reduce((a, b) => (b.worth > a.worth ? b : a)).way;
}

/**
 * The best way from a hole of one room to that of another, for a round: with as many choices as it asks for, or as near
 * under that as there is. `rooms` are those that it may begin in and come out in, the best first of each.
 */
export function* findMaze(castle: Castle, from: readonly string[], to: readonly string[], round: Round, seed: number): Generator<void, Maze | undefined> {
  const { storeys, mouseholes: { holes, stopped } } = castle.dressed;
  const { choices, deep } = WALLS[round];
  const rng = createRng(seed * 7919 + 17);
  const most = LONG.most + LONG.each * choices;
  const floors = new Map<number, WallsOfFloor>();
  let best: { worth: number; maze: Maze } | undefined;
  for (const room of from) {
    const hole = holes.find((one) => one.room === room);
    if (!hole) continue;
    const begins = standBefore(castle, hole, true);
    if (!begins) continue;
    yield;
    let walls = floors.get(hole.floor);
    if (!walls) floors.set(hole.floor, walls = wallsBehind(storeys, stopped, hole.floor));
    const goals = holes.filter((one) => one.floor === hole.floor && one.room !== room && to.includes(one.room));
    for (const way of waysFrom(walls, hole, goals, most)) {
      if (way.long < LONG.least) continue;
      const out = standBefore(castle, way.hole, false);
      if (!out) continue;
      const ends = { ...out, yaw: freeWay(castle.level, out) };
      const laid = layMaze(walls, hole, way, choices, deep, rng);
      if (laid.choices < 2) continue;
      // Those further along are better, for it is a way on, and so are those told by several words; but the choices matter first.
      const words = new Set(turnsFrom(laid, laid.way[0], laid.way[1])).size;
      const worth = Math.min(laid.choices, choices) * 10 + words * 2.5 + to.indexOf(way.hole.room) / to.length * 6 - from.indexOf(room) / from.length + rng();
      if (best && worth <= best.worth) continue;
      best = { worth, maze: { floor: hole.floor, base: (hole.floor - 1) * FLOOR, nodes: laid.nodes, beside: laid.beside, way: laid.way, rooms: [room, way.hole.room], begins, ends, long: way.long, round, seed } };
    }
    if (best && best.worth >= choices * 10 + 5) break;
  }
  return best?.maze;
}

export const parFor = ({ long, nodes, way }: Pick<Maze, 'long' | 'nodes' | 'way'>): number => Math.round(PAR.both + long / PAR.pace + PAR.each * turnsFrom({ nodes, way }, way[0], way[1]).length);

function layMaze({ at }: WallsOfFloor, hole: Mousehole, way: { hole: Mousehole; corners: readonly Point[]; along: readonly HollowWall[] }, choices: number, deep: number, rng: () => number) {
  const nodes: { at: Point; kind: Node['kind']; links: number[] }[] = [];
  const beside: Beside[] = [];
  const add = (place: Point, kind: Node['kind']) => nodes.push({ at: place, kind, links: [] }) - 1;
  const join = (a: number, b: number, wall?: HollowWall) => { nodes[a].links.push(b); nodes[b].links.push(a); if (wall) beside.push({ from: a, to: b, rooms: wall.rooms }); };
  const onFace = ({ at: [x, y], out: [ox, oy] }: Mousehole): Point => [x + ox * HALF_WALL, y + oy * HALF_WALL];

  const path = [add(onFace(hole), 'door'), add(hole.at, 'corner')];
  join(path[0], path[1]);
  way.corners.forEach((corner, i) => { const one = add(corner, 'corner'); join(path[path.length - 1], one, way.along[i]); path.push(one); });
  const inside = add(way.hole.at, 'corner');
  join(path[path.length - 1], inside, way.along[way.along.length - 1]);
  const out = add(onFace(way.hole), 'door');
  join(inside, out);
  path.push(inside, out);

  // The other ways at each corner, those apart that are told by one word with the right one, or with each other.
  const used = new Set(way.corners.map(pointKey));
  const walked = new Set(way.along);
  const forks = way.corners.flatMap((corner, i) => {
    const node = path[i + 2];
    const [before, after] = [nodes[path[i + 1]].at, nodes[path[i + 3]].at];
    const names = new Set([nameOf(turnAt(before, corner, after))]);
    const others = (at.get(pointKey(corner)) ?? []).filter((wall) => !walked.has(wall)).map((wall) => ({ wall, by: rng() })).sort((a, b) => a.by - b.by).filter(({ wall }) => {
      const name = nameOf(turnAt(before, corner, other(wall, pointKey(corner))));
      if (name.startsWith('sharp') || names.has(name)) return false;
      names.add(name);
      return true;
    });
    return others.length ? [{ node, corner, others, by: rng() }] : [];
  });
  const kept = [...forks].sort((a, b) => a.by - b.by).slice(0, choices);
  for (const { node, corner, others } of kept) for (const { wall } of others) {
    let [last, end, on] = [node, pointKey(corner), wall];
    // Straight on, the rubble would be seen from the corner: there it lies round the next one.
    for (let more = nameOf(turnAt(nodes[path[path.indexOf(node) - 1]].at, corner, other(wall, pointKey(corner)))) === 'straight on' ? Math.max(2, deep) : deep; ; more--) {
      const to = other(on, end);
      const key = pointKey(to);
      const next = more > 1 && !used.has(key) ? (at.get(key) ?? []).find((one) => one !== on && !walked.has(one) && !used.has(pointKey(other(one, key)))) : undefined;
      if (!next) {
        join(last, add(between(nodes[last].at, to, 0.72), 'blocked'), on);
        break;
      }
      used.add(key);
      walked.add(on);
      const one = add(to, 'corner');
      join(last, one, on);
      [last, end, on] = [one, key, next];
    }
  }
  return { nodes, beside, way: path, choices: kept.length };
}

