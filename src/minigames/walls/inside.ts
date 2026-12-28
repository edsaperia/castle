// What there is inside the walls to see and to remember: at each fork one lost thing, by which Fox tells the way; beams that
// she ducks under; and somebody's boots, going by outside the cracks. Plain data, in plan coordinates.
import type { Point } from '../../grid/grid';
import type { GuardBody } from '../../guards/guards';
import type { Level } from '../../player/level';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { onward, pathTo, turnsFrom, type Maze, type Turn } from './maze';
import { BEAM, BOOTS } from './measures';

/** What people lose down the cracks of a castle. Each is told by its word alone. */
export const LOST = ['spoon', 'button', 'candle', 'web', 'cheese', 'key', 'dice'] as const;
export type Lost = (typeof LOST)[number];
/** A fork still to come: which way, and what lies there. */
export interface Fork { readonly turn: Turn; readonly thing?: Lost }

type Ways = Pick<Maze, 'nodes' | 'way'>;
/** The corners on a way at which there is more than one way on. */
const forksOf = (maze: Ways, from: number, to: number): number[] => {
  const path = pathTo(maze, from, to);
  return path.filter((at, i) => i > 0 && i < path.length - 1 && onward(maze, path[i - 1], at).length >= 2);
};

/** What lies at each fork of the way through, no two alike. */
export function lostAt(maze: Ways & Pick<Maze, 'seed'>): ReadonlyMap<number, Lost> {
  const rng = createRng(maze.seed * 263 + 31);
  const left = [...LOST];
  return new Map(forksOf(maze, maze.way[0], maze.way[1]).flatMap((node) => {
    const [thing] = left.splice(Math.floor(rng() * left.length), 1);
    return thing ? [[node, thing] as const] : [];
  }));
}

/** The forks still to come, for whoever goes from one node to the next. */
export function forksFrom(maze: Ways, lost: ReadonlyMap<number, Lost>, from: number, to: number): Fork[] {
  const forks = forksOf(maze, from, to);
  return turnsFrom(maze, from, to).map((turn, i) => ({ turn, thing: lost.get(forks[i]) }));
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
export function bootsBeside(maze: Maze, level: Pick<Level, 'nearest' | 'surfaceBelow'>, most = 1): Boots[] {
  const found: { boots: Boots; worth: number; at: number }[] = [];
  maze.way.slice(1).forEach((to, i) => {
    const from = maze.way[i];
    let best: (typeof found)[number] | undefined;
    const [a, b] = [maze.nodes[from].at, maze.nodes[to].at];
    for (const { rooms } of maze.beside.filter((one) => (one.from === from && one.to === to) || (one.from === to && one.to === from))) for (const { room, out: [ox, oy] } of rooms) for (const out of BOOTS.outs) {
      // Never where she goes in or comes out: nobody is the wiser.
      if (maze.rooms.includes(room)) continue;
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const at = (s: number): Point => [a[0] + ((b[0] - a[0]) * s) / long + ox * out, a[1] + ((b[1] - a[1]) * s) / long + oy * out];
      const isFree = (s: number) => {
        const [x, y] = at(s);
        const ground = level.surfaceBelow(x, -y, maze.base + metres(0.4), maze.base - metres(0.4));
        return ground !== undefined && Math.abs(ground - maze.base) < metres(0.08) && !level.nearest(x, -y, maze.base + metres(0.12), maze.base + metres(1.7), BOOTS.wide);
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
