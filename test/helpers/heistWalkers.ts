// People who walk a heist's ways, as scripts: they push the stick as a thumb does, a little late and a little wide, and see
// what stands before them, or don't.
import type { Clatter } from '../../src/clatter/clatter';
import { FALLS } from '../../src/clatter/kinds';
import type { NavGraph } from '../../src/guards/navigation';
import type { Level } from '../../src/player/level';
import { BODY_RADIUS } from '../../src/player/measures';
import { placePlayer, STAND_STILL, tick, type Player } from '../../src/player/movement';
import { createRng } from '../../src/rng';

export interface Walker {
  readonly pace: 'creeps' | 'walks' | 'runs';
  /** It heads for the way this far on, and so cuts corners by so much. */
  readonly ahead: number;
  /** It strays from side to side by so much. */
  readonly strays: number;
  /** It sees what stands so far before it, and keeps so clear of it. */
  readonly sees: number;
  readonly clear: number;
}
export const WALKERS = {
  careful: { pace: 'walks', ahead: 0.7, strays: 0.06, sees: 1.6, clear: 0.12 },
  hasty: { pace: 'walks', ahead: 1.5, strays: 0.2, sees: 0.5, clear: 0 },
  runner: { pace: 'runs', ahead: 1.1, strays: 0.12, sees: 2.4, clear: 0.12 },
  'heedless runner': { pace: 'runs', ahead: 1.8, strays: 0.22, sees: 0, clear: 0 },
  creeper: { pace: 'creeps', ahead: 1.5, strays: 0.2, sees: 0, clear: 0 },
} as const satisfies Record<string, Walker>;

const TICK = 1 / 60;
export interface Walked { readonly isThere: boolean; readonly seconds: number; readonly player: Player }

/** Walks a way from its beginning to its end. */
export function walkWay(level: Level, graph: NavGraph, path: readonly number[], clatter: Clatter | undefined, who: Walker, seed = 1, each?: (player: Player) => void): Walked {
  const rng = createRng(seed * 97 + 5);
  const phase = rng() * 9;
  const points = path.map((id) => ({ x: graph.x[id], z: -graph.y[id] }));
  const along = [0];
  for (let i = 1; i < points.length; i++) along.push(along[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
  const at = (s: number) => {
    // A beat can begin where it ends, for one who comes in at its own room.
    if (points.length === 1) return points[0];
    let i = 1;
    while (i < points.length - 1 && along[i] < s) i++;
    const k = Math.min(1, Math.max(0, (s - along[i - 1]) / Math.max(1e-6, along[i] - along[i - 1])));
    return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * k, z: points[i - 1].z + (points[i].z - points[i - 1].z) * k };
  };
  const height = graph.height[path[0]];
  let player = placePlayer(points[0].x, (Number.isNaN(height) ? 0 : height) + 0.02, points[0].z);
  let [s, held, furthest, since, closeTill] = [0, 0, 0, 0, 0];
  const most = ((along.at(-1)! / 0.7) * (who.pace === 'creeps' ? 2 : 1) * 2 + 20) / TICK;
  for (let i = 0; i < most; i++) {
    // How far along it has come: the nearest place on the way, not far from the last.
    let [best, least] = [s, Infinity];
    for (let q = i % 6 === 0 ? Math.max(0, s - 0.6) : Infinity; q <= Math.min(along.at(-1)!, s + 1.2); q += 0.05) {
      const one = at(q);
      const far = Math.hypot(one.x - player.x, one.z - player.z);
      if (far < least - 1e-6) [best, least] = [q, far];
    }
    s = best;
    // Nobody stands at one place for ten seconds: they are stuck.
    if (s > furthest + 0.1) [furthest, since] = [s, i];
    if ((i - since) * TICK > 10) return { isThere: false, seconds: i * TICK, player };
    const end = points.at(-1)!;
    if (Math.hypot(end.x - player.x, end.z - player.z) < 0.3) return { isThere: true, seconds: i * TICK, player };
    // Somebody held up looks closer: along the way itself.
    const isHeld = held > 0.5 || i < closeTill;
    if (held > 0.5) closeTill = i + 150;
    const to = at(s + (isHeld ? 0.35 : who.ahead));
    let [dx, dz] = [to.x - player.x, to.z - player.z];
    const far = Math.hypot(dx, dz) || 1;
    const stray = isHeld ? 0 : who.strays * Math.sin(i * TICK * 1.1 + phase);
    [dx, dz] = [dx / far - (dz / far) * stray, dz / far + (dx / far) * stray];
    // What it sees in its way it goes round, on the side that it is on already.
    for (const { placed, isOver } of clatter?.things ?? []) {
      if (isOver || who.sees === 0 || Math.abs(placed.at.y - player.y) > 0.6) continue;
      const [ox, oz] = [placed.at.x - player.x, placed.at.z - player.z];
      const ahead = ox * dx + oz * dz;
      if (ahead < -0.1 || ahead > who.sees) continue;
      const aside = ox * -dz + oz * dx;
      const need = FALLS[placed.kind].radius + BODY_RADIUS + who.clear - Math.abs(aside);
      if (need > 0) {
        const push = (need / Math.max(0.25, ahead)) * (aside > 0 ? -1 : 1);
        [dx, dz] = [dx - dz * push, dz + dx * push];
      }
    }
    const yaw = Math.atan2(-dx, -dz);
    const before = player;
    const after = tick(level, { ...player, yaw }, { ...STAND_STILL, forward: 1, fast: who.pace === 'runs' && !isHeld, crouch: who.pace === 'creeps' });
    player = clatter ? clatter.settle(before, after) : after;
    clatter?.tick(TICK);
    each?.(player);
    const gone = Math.hypot(player.x - before.x, player.z - before.z);
    held = gone < 0.3 * 0.7 * TICK ? held + TICK : Math.max(0, held - TICK * 0.5);
  }
  return { isThere: false, seconds: most * TICK, player };
}
