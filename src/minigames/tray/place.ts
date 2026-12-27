// Where Dog's tray can be: any way through a castle that goes down far enough. By itself, from a high room to the gate; in a
// heist, whoever asks says the way.
import type { DressedCastle } from '../../castle/dressCastle';
import { buildNavGraph, findPath, isBlocked, type NavGraph } from '../../guards/navigation';
import type { Level } from '../../player/level';
import { createRng } from '../../rng';
import { courseAlong, type Course } from './course';

/** The course along a way on the graph of a castle, if it has one. */
export function* courseOn(level: Level, graph: NavGraph, path: readonly number[]): Generator<void, Course | undefined> {
  return yield* courseAlong(level, path.map((id) => ({ x: graph.x[id], z: -graph.y[id], y: Number.isNaN(graph.height[id]) ? undefined : graph.height[id] })));
}

/** So many rooms are begun from before one is chosen, and so many joins found shut before a way is given up. */
const ROOMS = 14;
const SHUT = 25;
/** One that drops so far is long enough to be chosen at once: three floors. */
const ENOUGH = 6;

/** One anywhere in a castle: from a high room down to its gate, or to the ground floor. */
export function* anyCourse({ storeys }: Pick<DressedCastle, 'storeys'>, level: Level, seed: number): Generator<void, Course | undefined> {
  const graph = buildNavGraph(storeys);
  yield;
  const rng = createRng((seed * 2467) ^ 0x3d5);
  const { gate } = storeys.plan;
  const end = graph.kind.findIndex((kind, i) => kind === 'cell' && graph.cell[i] === gate.cell && graph.floor[i] === gate.floor);
  if (end < 0) return undefined;
  const starts = graph.kind.map((kind, i) => ({ i, kind, order: graph.floor[i] + rng() * 2.5 })).filter(({ i, kind }) => kind === 'cell' && graph.floor[i] >= gate.floor + 1 && graph.roomKind[i] !== 'bridge')
    .sort((a, b) => b.order - a.order);
  const seen = new Set<string>();
  let best: Course | undefined;
  for (const { i } of starts) {
    if (seen.has(graph.room[i])) continue;
    seen.add(graph.room[i]);
    if (seen.size > ROOMS) break;
    const path = clearPath(graph, level, i, end);
    yield;
    const course = path && (yield* courseOn(level, graph, path));
    if (course && (!best || course.drops > best.drops)) best = course;
    if (best && best.drops >= ENOUGH) return best;
  }
  return best;
}

/** The way between two places with nothing standing in it: each join found shut is taken out, and the way found again. */
function clearPath(graph: NavGraph, level: Level, from: number, to: number): number[] | undefined {
  for (let k = 0; k < SHUT; k++) {
    const path = findPath(graph, from, to);
    if (!path) return undefined;
    const shut = path.findIndex((id, i) => i > 0 && isBlocked(graph, level, path[i - 1], id));
    if (shut < 0) return path;
    const [a, b] = [path[shut - 1], path[shut]];
    graph.next[a].splice(graph.next[a].indexOf(b), 1);
    graph.next[b].splice(graph.next[b].indexOf(a), 1);
  }
  return undefined;
}
