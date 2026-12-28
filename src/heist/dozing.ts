// By the last round it has got late, and a guard who has come on watch since has nodded off on the floor, in a room that
// somebody has walked already and that the way goes back through, for want of another (freshWay.ts). So that is not the
// same room twice, and there is somebody to creep by (#414). How he sleeps and wakes is the gaoler's (src/guards/gaoler.ts,
// lightSleeper.ts), and the `dozers` feature draws him. Plain data.
import { heightOf, type NavGraph } from '../guards/navigation';
import type { Dozer } from '../guards/live';
import type { Level } from '../player/level';
import { BODY_RADIUS } from '../player/measures';
import { metres } from '../scale';
import type { HouseName } from '../houses';
import { oldOf, roomsWalked } from './freshWay';
import { SLEEPER } from './lightSleeper';
import type { Plan } from './plan';

export const DOZING = {
  /** So many in a castle at the most, and each in a room that so much of the way is through again. */
  most: 2, least: metres(5),
  /** How far to each side of him he takes up; the room to go by between that and a body on any way; and how near a way he is, to be seen, and heard. */
  aside: metres(0.42), room: metres(0.15), near: metres(5),
  /** How far he is from a doorway, for nobody to come in upon him. */
  door: metres(1.3),
} as const;
/** How each house's guards lie on a floor, or sit there: how far they reach before their place and behind it, in metres, as their model files have it (`asleep`). */
export const LIES: Readonly<Partial<Record<HouseName, readonly [before: number, behind: number]>>> = {
  crumb: [0.3, 0.9], dangle: [0.25, 1], drool: [1.15, 0.6], honk: [0.4, 0.35], scratch: [1, 0.5], hoot: [0.3, 0.45], swank: [0.6, 0.4],
};
/** Tried so many ways round each place on the way, and so far out. */
const ROUND = 16;
const OUT = [metres(1), metres(1.5), metres(2), metres(2.6), metres(3.4), metres(4.4)] as const;
/** So near a wall is near enough. */
const SNUG = metres(0.5);
/** How high they look from, and he lies. */
const [EYES, LYING] = [metres(1.2), metres(0.35)];
/** Heights at which there is to be nothing where he lies. */
const LOW = 0.03;

/** Where they are, for the last round: in the rooms that are the most of what is walked again. None where a game is or a scene ends, nor where there are others (`taken`), nor in a house whose guards are the plain ones. */
export function dozersFor({ beats, signs = [], seed }: Pick<Plan, 'beats' | 'signs' | 'seed'>, graph: NavGraph, level: Pick<Level, 'nearest' | 'surfaceBelow' | 'cast'>, taken: ReadonlySet<string>, house: HouseName | undefined): Dozer[] {
  const lies = house && LIES[house];
  if (!lies) return [];
  const [before, behind] = lies.map(metres);
  const last = Math.max(...beats.map(({ round = 1 }) => round));
  const own = beats.filter(({ round = 1, kind }) => kind !== 'out' && round === last);
  const walked = roomsWalked(graph, beats.filter(({ round = 1 }) => round < last).flatMap(({ route }) => route.path));
  const kept = new Set([...taken, ...own.flatMap(({ game, onStairs, where }) => [...(game ? [game.room] : []), ...(onStairs ? [onStairs.room] : []), where.room])]);
  const again = [...walked].filter((room) => !kept.has(room)).map((room) => ({ room, much: own.reduce((sum, { route }) => sum + oldOf(graph, route.path, new Set([room])), 0) }))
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
    /** Whether a round of the floor, as wide as he is, has nothing on it, and nobody's way over it. */
    const isClear = (x: number, y: number) => nearest(x, y) >= DOZING.aside + BODY_RADIUS + DOZING.room
      && !level.nearest(x, -y, floor + LOW, floor + metres(1.2), DOZING.aside)
      && [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([i, j]) => Math.abs((level.surfaceBelow(x + i * DOZING.aside, -y + j * DOZING.aside, floor + 0.1, floor - 0.2) ?? 9) - floor) <= LOW)
      && !doors.some((door) => Math.hypot(graph.x[door] - x, graph.y[door] - y) < DOZING.door)
      && !things.some((one) => Math.abs(one.y - floor) < 1.5 && Math.hypot(one.x - x, one.z + y) < DOZING.door);
    /** So far along him, from what is before him to what is behind. */
    const along = [-before + DOZING.aside, (behind - before) / 2, behind - DOZING.aside];
    let best: { x: number; y: number; yaw: number; wall: number } | undefined;
    const tried = new Set<string>();
    for (const { route: { path } } of own) for (const id of path) {
      if (graph.room[id] !== room) continue;
      // With a wall at his back there is no better place.
      if (best && best.wall < behind + SNUG) break;
      for (const out of OUT) for (let k = 0; k < ROUND; k++) {
        const angle = ((k + (seed % 7) / 7) / ROUND) * 2 * Math.PI;
        const [x, y] = [graph.x[id] + Math.cos(angle) * out, graph.y[id] + Math.sin(angle) * out];
        const spot = `${Math.round(x * 10)} ${Math.round(y * 10)}`;
        if (tried.has(spot)) continue;
        tried.add(spot);
        if (nearest(x, y) > DOZING.near || !isClear(x, y)) continue;
        // In plain sight from the way, down on the floor as he is: not behind a table.
        const [dx, dy, dz] = [x - graph.x[id], LYING - EYES, -(y - graph.y[id])];
        const far = Math.hypot(dx, dy, dz);
        if (level.cast?.(graph.x[id], floor + EYES, -graph.y[id], dx / far, dy / far, dz / far, far)) continue;
        // As near to a wall as can be, his back to it.
        for (let w = 0; w < 8; w++) {
          const [cos, sin] = [Math.cos((w * Math.PI) / 4), Math.sin((w * Math.PI) / 4)];
          const wall = level.cast?.(x, floor + 0.5, -y, cos, 0, sin, 3)?.distance ?? 3;
          if (best && wall >= best.wall - 0.02) continue;
          // What is behind him is that way: a yaw of 0 looks to -z.
          if (wall > behind && along.every((far) => isClear(x + cos * far, y - sin * far))) best = { x, y, yaw: Math.atan2(cos, sin), wall };
        }
      }
    }
    return best && { x: best.x, y: floor, z: -best.y, yaw: best.yaw };
  }
}

/** How soundly: he can be woken where the gaoler can. */
export const soundnessOf = (isLight: boolean | undefined): number => (isLight ? SLEEPER.soundness : 1);
