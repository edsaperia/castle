// Who patrols where: a handful of guards, as many as the castle's size asks for, each walking a loop between two or three
// posts in the castle's corridors, courts, halls and wall-walks. Plain data, the same for the same castle.
import type { Room, Spot } from '../floorplan/floorPlan';
import { createRng, type Rng } from '../rng';
import { GUARDS } from './tuning';
import { distancesFrom, findPath, reachable, type NavGraph } from './navigation';

/** One guard's round: the places it walks through, over and over, and which of them are posts where it stops a while. */
export interface Patrol {
  readonly loop: number[];
  readonly posts: number[];
}


/** Where a guard keeps watch. */
const POSTS: ReadonlySet<Room['kind']> = new Set(['corridor', 'courtyard', 'wallWalk', 'gateHall', 'greatHall', 'bridge', 'destinationRoom']);
/** How far apart, as walked, the posts of one round are. */
const ROUND = { shortest: 10, longest: 32 };

export const guardCount = (places: number): number =>
  Math.min(GUARDS.most, Math.max(GUARDS.fewest, Math.round(places / GUARDS.cellsPerGuard)));

const pick = <T>(items: readonly T[], rng: Rng): T => items[Math.floor(rng() * items.length)];

/** The rounds of a castle's guards, on its graph once furniture is cleared from it (`clearJoins`). */
export function planPatrols(graph: NavGraph, gate: Spot, seed: number): Patrol[] {
  const rng = createRng(seed ^ 0x6a7d5);
  const from = graph.cell.findIndex((cell, id) => cell === gate.cell && graph.floor[id] === gate.floor);
  if (from < 0) return [];
  const inside = reachable(graph, from);
  const cells = [...inside].filter((id) => graph.kind[id] === 'cell');
  const posts = cells.filter((id) => POSTS.has(graph.roomKind[id] as Room['kind']));
  if (posts.length < 2) return [];

  // The guards' first posts, spread through the castle: each as far as can be from those before it, by plan and by floor.
  const apart = (a: number, b: number) => Math.hypot(graph.x[a] - graph.x[b], graph.y[a] - graph.y[b], (graph.floor[a] - graph.floor[b]) * 6);
  const starts = [pick(posts, rng)];
  const count = guardCount(cells.length);
  while (starts.length < count) {
    let [best, far] = [posts[0], -1];
    for (const id of posts) {
      const near = Math.min(...starts.map((start) => apart(start, id)));
      // A little chance, so that the same shape of castle is not always watched from the same places.
      const score = near * (0.8 + 0.4 * rng());
      if (score > far) [best, far] = [id, score];
    }
    starts.push(best);
  }

  const patrols: Patrol[] = [];
  for (const start of starts) {
    const within = distancesFrom(graph, start, ROUND.longest);
    const others = posts.filter((id) => (within.get(id) ?? 0) >= ROUND.shortest && graph.room[id] !== graph.room[start]);
    const second = others.length ? pick(others, rng) : posts.find((id) => id !== start)!;
    const thirds = others.filter((id) => id !== second && graph.room[id] !== graph.room[second]);
    const third = thirds.length ? pick(thirds, rng) : undefined;
    const round = third === undefined ? [start, second] : [start, second, third];
    const legs = round.map((post, i) => findPath(graph, post, round[(i + 1) % round.length]));
    if (legs.some((leg) => !leg)) continue;
    // Each leg ends where the next begins; the loop ends where it began.
    const loop = legs.flatMap((leg) => leg!.slice(0, -1));
    patrols.push({ loop, posts: round.map((post) => loop.indexOf(post)) });
  }
  return patrols;
}
