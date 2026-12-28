// By the last round it has got late, and a guard who has come on watch since has nodded off on the floor, in a room that
// somebody has walked already and that the way goes back through, for want of another (freshWay.ts). So that is not the
// same room twice, and there is somebody to creep by (#414). How he sleeps and wakes is the gaoler's (src/guards/gaoler.ts,
// lightSleeper.ts), and the `dozers` feature draws him. Plain data.
import { heightOf, type NavGraph } from '../guards/navigation';
import type { Dozer } from '../guards/live';
import type { Level } from '../player/level';
import { BODY_RADIUS } from '../player/measures';
import { metres } from '../scale';
import { oldOf, roomsWalked } from './freshWay';
import { SLEEPER } from './lightSleeper';
import type { Plan } from './plan';

export const DOZING = {
  /** So many in a castle at the most, and each in a room that so much of the way is through again. */
  most: 2, least: metres(5),
  /** What he takes up, lying or sitting, round his middle; the room to go by between that and a body on any way; and how near a way he is, to be seen, and heard. */
  lies: metres(0.8), room: metres(0.2), near: metres(5),
  /** How far he is from a doorway, for nobody to come in upon him. */
  door: metres(1.3),
} as const;
/** Tried so many ways round each place on the way, and so far out. */
const ROUND = 24;
const OUT = [metres(1), metres(1.5), metres(2), metres(2.6), metres(3.4), metres(4.4)] as const;
/** Heights at which there is to be nothing where he lies. */
const LOW = 0.03;

/** Where they are, for the last round: in the rooms that are the most of what is walked again. None where the guards' eyes are the game, or somebody sleeps already. `keepOff` is what else needs room. */
export function dozersFor({ beats, signs = [], seed }: Pick<Plan, 'beats' | 'signs' | 'seed'>, graph: NavGraph, level: Pick<Level, 'nearest' | 'surfaceBelow' | 'cast'>, taken: ReadonlySet<string>): Dozer[] {
  const last = Math.max(...beats.map(({ round = 1 }) => round));
  if (last < 2) return [];
  const own = beats.filter(({ round = 1, kind }) => kind !== 'out' && round === last);
  const before = roomsWalked(graph, beats.filter(({ round = 1 }) => round < last).flatMap(({ route }) => route.path));
  const kept = new Set([...taken, ...own.flatMap(({ game, onStairs, where }) => [...(game ? [game.room] : []), ...(onStairs ? [onStairs.room] : []), where.room])]);
  const again = [...before].filter((room) => !kept.has(room)).map((room) => ({ room, much: own.reduce((sum, { route }) => sum + oldOf(graph, route.path, new Set([room])), 0) }))
    .filter(({ much }) => much >= DOZING.least).sort((a, b) => b.much - a.much || (a.room < b.room ? -1 : 1));
  const things = [...beats.flatMap(({ item }) => (item ? [item.at] : [])), ...signs.map(({ at }) => at)];
  const found: Dozer[] = [];
  for (const { room } of again) {
    if (found.length >= DOZING.most) break;
    const at = placeIn(room);
    if (at) found.push({ room, at });
  }
  return found;

  function placeIn(room: string): Dozer['at'] | undefined {
    const floorOf = (id: number) => graph.height[id];
    const inRoom = graph.room.flatMap((one, id) => (one === room && graph.kind[id] === 'cell' && !Number.isNaN(floorOf(id)) ? [id] : []));
    const [first] = inRoom;
    if (first === undefined || ['stairTower', 'straightStair', 'stairwell', 'wallWalk', 'courtyard', 'bridge'].includes(graph.roomKind[first])) return undefined;
    const floor = floorOf(first);
    /** Every join near the room, and the doorways. */
    const joins = graph.next.flatMap((next, a) => next.flatMap((b) => (a < b && Math.abs((Number.isNaN(floorOf(a)) ? heightOf(graph.floor[a]) : floorOf(a)) - floor) < 1 && inRoom.some((id) => Math.hypot(graph.x[id] - graph.x[a], graph.y[id] - graph.y[a]) < 4) ? [[a, b] as const] : [])));
    const doors = [...new Set(joins.flat())].filter((id) => graph.kind[id] === 'way');
    const nearest = (x: number, y: number) => Math.min(...joins.map(([a, b]) => {
      const [dx, dy] = [graph.x[b] - graph.x[a], graph.y[b] - graph.y[a]];
      const t = Math.max(0, Math.min(1, ((x - graph.x[a]) * dx + (y - graph.y[a]) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(graph.x[a] + dx * t - x, graph.y[a] + dy * t - y);
    }));
    let best: { x: number; y: number; yaw: number; wall: number } | undefined;
    for (const { route: { path } } of own) for (const id of path) {
      if (graph.room[id] !== room) continue;
      for (const out of OUT) for (let k = 0; k < ROUND; k++) {
        const angle = ((k + (seed % 7) / 7) / ROUND) * 2 * Math.PI;
        const [x, y] = [graph.x[id] + Math.cos(angle) * out, graph.y[id] + Math.sin(angle) * out];
        const way = nearest(x, y);
        if (way < DOZING.lies / 2 + BODY_RADIUS + DOZING.room || way > DOZING.near) continue;
        if (doors.some((door) => Math.hypot(graph.x[door] - x, graph.y[door] - y) < DOZING.door) || things.some((one) => Math.abs(one.y - floor) < 1.5 && Math.hypot(one.x - x, one.z + y) < DOZING.door)) continue;
        if (level.nearest(x, -y, floor + LOW, floor + metres(1.2), DOZING.lies / 2)) continue;
        if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => Math.abs((level.surfaceBelow(x + (i * DOZING.lies) / 2, -y + (j * DOZING.lies) / 2, floor + 0.1, floor - 0.2) ?? 9) - floor) > LOW)) continue;
        // In plain sight from the way, and as near to a wall as can be, his back to it.
        const [dx, dz] = [x - graph.x[id], -(y - graph.y[id])];
        if (level.cast?.(graph.x[id], floor + 0.6, -graph.y[id], dx / out, 0, dz / out, out)) continue;
        const walls = Array.from({ length: 8 }, (_, w) => { const a = (w * Math.PI) / 4; return { a, far: level.cast?.(x, floor + 0.5, -y, Math.cos(a), 0, Math.sin(a), 3)?.distance ?? 3 }; }).sort((a, b) => a.far - b.far);
        // Facing away from it: a yaw of 0 looks to -z.
        if (!best || walls[0].far < best.wall - 0.02) best = { x, y, yaw: Math.atan2(Math.cos(walls[0].a), Math.sin(walls[0].a)), wall: walls[0].far };
      }
    }
    return best && { x: best.x, y: floor, z: -best.y, yaw: best.yaw };
  }
}

/** How soundly: he can be woken where the gaoler can. */
export const soundnessOf = (isLight: boolean | undefined): number => (isLight ? SLEEPER.soundness : 1);
