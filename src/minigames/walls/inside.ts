// What there is inside the walls to see and to remember: at each fork one lost thing, by which Fox tells the way; beams that
// she ducks under; and somebody's boots, going by outside the cracks. Plain data, in plan coordinates.
import type { Point } from '../../grid/grid';
import type { GuardBody } from '../../guards/guards';
import { HALF_WALL } from '../../castle/measures';
import type { Level } from '../../player/level';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { onward, pathTo, turnsFrom, type Maze, type Turn } from './maze';
import { BEAM, BOOTS, BORE, NOSE, STOPS } from './measures';

/** What people lose down the cracks of a castle. Each is told by its word alone. */
export const LOST = ['spoon', 'button', 'candle', 'web', 'cheese', 'key', 'dice'] as const;
/** Or, at one fork, Dog's nose, by the right way on. */
export type Lost = (typeof LOST)[number] | 'nose';
/** A fork still to come: which way, and what lies there. */
export interface Fork { readonly turn: Turn; readonly thing?: Lost }

type Ways = Pick<Maze, 'nodes' | 'way'>;
/** The corners on a way at which there is more than one way on. */
const forksOf = (maze: Ways, from: number, to: number): number[] => {
  const path = pathTo(maze, from, to);
  return path.filter((at, i) => i > 0 && i < path.length - 1 && onward(maze, path[i - 1], at).length >= 2);
};

/** What lies at each fork of the way through, no two alike. */
export function lostAt(maze: Ways & Pick<Maze, 'seed'>, nose?: Pick<Nose, 'fork'>): ReadonlyMap<number, Lost> {
  const rng = createRng(maze.seed * 263 + 31);
  const left: Lost[] = [...LOST];
  return new Map(forksOf(maze, maze.way[0], maze.way[1]).flatMap((node) => {
    if (node === nose?.fork) return [[node, 'nose'] as const];
    const [thing] = left.splice(Math.floor(rng() * left.length), 1);
    return thing ? [[node, thing] as const] : [];
  }));
}

/** The forks still to come, for whoever goes from one node to the next. */
export function forksFrom(maze: Ways, lost: ReadonlyMap<number, Lost>, from: number, to: number): Fork[] {
  const forks = forksOf(maze, from, to);
  const path = pathTo(maze, from, to);
  return turnsFrom(maze, from, to).map((turn, i) => {
    const thing = lost.get(forks[i]);
    // Dog's nose is seen from the way there, and not from a wrong one.
    const isSeen = thing !== 'nose' || path[path.indexOf(forks[i]) - 1] === maze.way[maze.way.indexOf(forks[i]) - 1];
    return isSeen ? { turn, thing } : { turn };
  });
}

/** How far along the way from one node to another its beams are: none near its ends, where there are corners to look at. */
export function beamsOn({ nodes, seed }: Pick<Maze, 'nodes' | 'seed'>, a: number, b: number): number[] {
  const [from, to] = [Math.min(a, b), Math.max(a, b)];
  const [[ax, ay], [bx, by]] = [nodes[from].at, nodes[to].at];
  const long = Math.hypot(bx - ax, by - ay);
  const rng = createRng(seed * 97 + from * 53 + to * 11);
  const found: number[] = [];
  for (let s = BEAM.end + rng() * BEAM.each * 0.5; s < long - BEAM.end; s += BEAM.each * (0.8 + 0.6 * rng())) found.push(s);
  return a === from ? found : found.map((s) => long - s).reverse();
}
/** How far she ducks, from 0 to 1, so far along from one node to another. */
export const ducksAt = (maze: Pick<Maze, 'nodes' | 'seed'>, from: number, to: number, s: number): number =>
  beamsOn(maze, from, to).reduce((most, at) => Math.max(most, 1 - Math.abs(at - s) / BEAM.ducks), 0);

/** Where somebody goes by outside the wall: beside the way through, with nothing standing there, towards whoever comes along inside. */
export interface Boots { readonly from: Point; readonly to: Point; /** From him to the wall. */ readonly into: Point; readonly between: readonly [number, number] }
export function bootsBeside(maze: Maze, level: Pick<Level, 'nearest' | 'surfaceBelow' | 'cast'>, most = 1, dogs?: string): Boots[] {
  const found: { boots: Boots; worth: number; at: number }[] = [];
  maze.way.slice(1).forEach((to, i) => {
    const from = maze.way[i];
    let best: (typeof found)[number] | undefined;
    const [a, b] = [maze.nodes[from].at, maze.nodes[to].at];
    for (const { rooms } of maze.beside.filter((one) => (one.from === from && one.to === to) || (one.from === to && one.to === from))) for (const { room, out: [ox, oy] } of rooms) for (const out of BOOTS.outs) {
      // Never where she goes in or comes out, nor where Dog waits: nobody is the wiser.
      if (maze.rooms.includes(room) || room === dogs) continue;
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const at = (s: number): Point => [a[0] + ((b[0] - a[0]) * s) / long + ox * out, a[1] + ((b[1] - a[1]) * s) / long + oy * out];
      const isFree = (s: number) => {
        const [x, y] = at(s);
        const ground = level.surfaceBelow(x, -y, maze.base + metres(0.4), maze.base - metres(0.4));
        return ground !== undefined && Math.abs(ground - maze.base) < metres(0.08) && !level.nearest(x, -y, maze.base + metres(0.12), maze.base + metres(1.7), BOOTS.wide)
          // And he is seen from the wall there, with no cupboard between.
          && !level.cast?.(x - ox * (out - HALF_WALL - metres(0.03)), maze.base + BORE.eye, -(y - oy * (out - HALF_WALL - metres(0.03))), ox, 0, -oy, out - HALF_WALL - metres(0.03));
      };
      // The longest stretch of it that is free.
      for (let s = BOOTS.end, begun = -1; ; s += BOOTS.step) {
        const isOn = s <= long - BOOTS.end && isFree(s);
        if (isOn && begun < 0) begun = s;
        if (!isOn && begun >= 0) {
          const free = s - BOOTS.step - begun;
          if (free >= BOOTS.least && (!best || free - out > best.worth)) best = { worth: free - out, at: i, boots: { from: at(begun + free), to: at(begun), into: [-ox, -oy], between: [from, to] } };
          begun = -1;
        }
        if (s > long) break;
      }
    }
    if (best) found.push(best);
  });
  // The best stretches, in the order she comes to them.
  return found.sort((a, b) => b.worth - a.worth).slice(0, most).sort((a, b) => a.at - b.at).map(({ boots }) => boots);
}

/** How much light a crack has left with somebody so far from it, where `into` is the way from it into the wall: from nearly none to 1. */
export function lightLeft([dx, dy]: Point, [ix, iy]: Point): number {
  const out = -(dx * ix + dy * iy);
  if (out < 0 || out > BOOTS.outs[BOOTS.outs.length - 1]) return 1;
  return Math.max(0.06, Math.min(1, Math.abs(dy * ix - dx * iy) / BOOTS.shades - 1));
}

/** The guard whose boots they are: so far along his way, going on or stood listening. Once he is past he stands at its end. */
export interface Outside {
  /** From 0 to 1 along his way. */
  readonly share: number;
  readonly isListening: boolean;
}
export const lengthOf = ({ from, to }: Boots): number => Math.hypot(to[0] - from[0], to[1] - from[1]);
export const placeOf = ({ from, to }: Boots, share: number): Point => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
/** How he is drawn. Listening, he turns to the wall that `into` goes to. */
export function guardAt(boots: Boots, base: number, { share, isListening }: Outside, isOff: boolean): GuardBody {
  const { from, to, into } = boots;
  const long = lengthOf(boots);
  const [x, y] = placeOf(boots, share);
  const [dx, dy] = isListening ? into : [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  return {
    x, y: base, z: -y, yaw: Math.atan2(-dx, dy), state: isListening ? 'suspicious' : 'patrolling', awareness: isListening ? 0.6 : 0,
    stride: (share * long) / BOOTS.stride, speed: isOff && !isListening && share < 1 ? BOOTS.pace : 0, down: 0, hasLantern: true,
  };
}

/** Dog's nose, in at a crack of the right way on from the last fork: where that is in the wall, and where she stands outside. */
export interface Nose { readonly room: string; readonly fork: number; readonly next: number; readonly at: Point; /** Into the wall. */ readonly into: Point; readonly stands: Point }
/** Every place for it, at the last fork first: by then she has the way to remember as well. */
export function* nosesBy(maze: Maze, level: Pick<Level, 'nearest' | 'surfaceBelow'>): Generator<Nose> {
  if (!maze.hasDog) return;
  for (const fork of forksOf(maze, maze.way[0], maze.way[1]).reverse()) {
    const i = maze.way.indexOf(fork);
    const [before, next] = [maze.way[i - 1], maze.way[i + 1]];
    const [[px, py], [fx, fy], [nx, ny]] = [before, fork, next].map((node) => maze.nodes[node].at);
    const [come, long] = [Math.hypot(fx - px, fy - py), Math.hypot(nx - fx, ny - fy)];
    const [hx, hy, dx, dy] = [(fx - px) / come, (fy - py) / come, (nx - fx) / long, (ny - fy) / long];
    const turn = hx * dy - hy * dx;
    for (const { rooms } of maze.beside.filter((one) => (one.from === fork && one.to === next) || (one.from === next && one.to === fork))) for (const { room, out: [ox, oy] } of rooms) {
      // On the far side of the turn, or the corner is before it.
      if (Math.abs(turn) > 0.2 && (dx * oy - dy * ox) * turn > 0) continue;
      for (const along of NOSE.along) {
        if (long < along + metres(0.3)) continue;
        const [mx, my] = [fx + dx * along, fy + dy * along];
        const at: Point = [mx + ox * BORE.half, my + oy * BORE.half];
        // From where she stands to choose, the end of it is well within the picture, and no corner is before it.
        const seen = (x: number, y: number): Point => [x - (fx - hx * STOPS.choice), y - (fy - hy * STOPS.choice)];
        const [ex, ey] = seen(at[0] - ox * NOSE.pokes * 0.8, at[1] - oy * NOSE.pokes * 0.8);
        if (Math.abs(Math.atan2(hx * ey - hy * ex, hx * ex + hy * ey)) > NOSE.seen) continue;
        if (Math.abs(turn) > 0.2) {
          const by = BORE.half / Math.abs(turn);
          const [cx, cy] = seen(fx + (dx - hx) * by, fy + (dy - hy) * by);
          if ((ex * cy - ey * cx) * turn < 0) continue;
        }
        for (const out of NOSE.outs) {
          const [sx, sy] = [mx + ox * out, my + oy * out];
          const ground = level.surfaceBelow(sx, -sy, maze.base + metres(0.4), maze.base - metres(0.4));
          if (ground === undefined || Math.abs(ground - maze.base) > metres(0.08) || level.nearest(sx, -sy, maze.base + metres(0.12), maze.base + metres(1.3), NOSE.wide)) continue;
          yield { room, fork, next, at, into: [-ox, -oy], stands: [sx, sy] };
        }
      }
    }
  }
}

/** Who is outside: those who go by, and Dog where she keeps none of them from it. */
export function whoIsOutside(maze: Maze, level: Pick<Level, 'nearest' | 'surfaceBelow'>, most: number): { readonly boots: readonly Boots[]; readonly nose?: Nose } {
  const all = bootsBeside(maze, level, most);
  const tried = new Set<string>();
  for (const nose of nosesBy(maze, level)) {
    if (tried.has(nose.room)) continue;
    tried.add(nose.room);
    const boots = bootsBeside(maze, level, most, nose.room);
    if (boots.length > 0 || all.length === 0) return { boots, nose };
  }
  return { boots: all };
}
