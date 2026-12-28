// Bat's first scene where the castle has a place for his rope (docs/ROPES.md, *In a heist*): over the roofs and in at one
// of its two windows, and the rope strung to the other, for Fox to walk later. In place of his flight down out of the sky.
import type { OpenCastle } from '../castle/createCastle';
import { distancesFrom, reachable, type NavGraph } from '../guards/navigation';
import { layOver, parOfOver, type Over } from '../minigames/roofs/over';
import type { HeistStop } from './ask';
import { findBatFlight, startsFlown, withFlight, type BatFlight } from './batFlight';
import { planFromAnswer } from './fromAnswer';
import { placeNear } from './openingClimb';
import type { Beat, Plan, PlanLink, Start } from './plan';
import { placesIn } from './route';

/** A walk from the window to his first beat longer than this, 90 m, is left out, and the picture cuts to where the plan has him. */
const TOO_FAR = 45;

export interface BatRope { readonly over: Over; readonly node: number | undefined; readonly seed: number; /** The passage that the rope makes. */ readonly passage: string }

/** It stops every few milliseconds, for a page that has pictures to draw meanwhile. */
export function* findBatRope({ dressed, level }: Pick<OpenCastle, 'dressed' | 'level'>, graph: NavGraph, from: Pick<Start, 'node'> | undefined, seed: number): Generator<void, BatRope | undefined> {
  const { ropeway, storeys: { plan: { critical } } } = dressed;
  const first = critical?.stops.find((one) => one.given && !one.asked.wayIn && (one.asked as HeistStop).who === 'bat');
  if (!ropeway || !first?.given || !from) return undefined;
  const [goal] = placesIn(graph, first.room, reachable(graph, from.node));
  const far = goal === undefined ? undefined : distancesFrom(graph, goal);
  yield;
  const found: (BatRope & { walk: number })[] = [];
  for (const end of [0, 1] as const) {
    const over = yield* layOver(dressed, level, ropeway, end, seed);
    if (!over) continue;
    const node = placeNear(graph, over.inside);
    const walk = (node === undefined ? undefined : far?.get(node)) ?? Infinity;
    found.push({ over, seed, passage: ropeway.passage.id, walk, node: walk > TOO_FAR ? undefined : node });
  }
  const [best] = found.sort((a, b) => a.walk - b.walk);
  return best && { over: best.over, node: best.node, seed, passage: best.passage };
}

/** Where each of the crew starts, with Bat inside the window that he comes in at. */
export const startsOverRoofs = (starts: readonly Start[], { over: { inside, along }, node }: BatRope, graph: NavGraph): Start[] =>
  starts.map((one) => (one.who === 'bat' && node !== undefined ? { ...one, node, at: { ...inside }, yaw: along + Math.PI, where: { room: graph.room[node]!, floor: graph.floor[node] } } : one));

/** The beat whose way goes by the rope, or -1. */
const goesBy = ({ beats }: Pick<Plan, 'beats'>, passage: string): number => beats.findIndex(({ route }) => route.stretches?.some((one) => one.passage === passage));

/**
 * How Bat comes in: over the roofs, leaving the rope, if somebody's later way is then by it; and else down out of the sky.
 * `starts` is where each of them starts.
 */
export function* findBatsWayIn(castle: Pick<OpenCastle, 'dressed' | 'level'>, graph: NavGraph, starts: readonly Start[], seed: number): Generator<void, BatFlight | BatRope | undefined> {
  const from = starts.find(({ who }) => who === 'bat');
  const rope = yield* findBatRope(castle, graph, from, seed);
  if (rope) {
    yield;
    const plan = planFromAnswer(castle.dressed, graph, castle.level, startsOverRoofs(starts, rope, graph), 'bat', true)?.plan;
    if (plan && goesBy(plan, rope.passage) >= 0) return rope;
    yield;
  }
  return yield* findBatFlight(castle, graph, from, seed);
}
export const isByRope = (way: BatFlight | BatRope | undefined): way is BatRope => way !== undefined && 'over' in way;

/** The plan with that scene before Bat's first beat, which has its time as well, and tells of the rope to whoever goes by it. */
export function withBatRope(plan: Plan, { over, seed, passage }: BatRope): Plan {
  const first = plan.beats.findIndex(({ who }) => who === 'bat');
  const later = goesBy(plan, passage);
  return { ...plan, beats: plan.beats.map((beat, i): Beat => {
    if (i !== first) return beat;
    const { x, y, z } = over.window;
    const link: PlanLink | undefined = later < 0 ? undefined : { kind: 'rope', words: 'Bat leaves a rope from window to window. It isn’t for Bat.', for: plan.beats[later].who, beat: later, at: { x, y, z } };
    return { ...beat, comesIn: { name: 'over', round: 1, seed }, target: beat.target + parOfOver(over), ...(link && { links: [...(beat.links ?? []), link] }), words: `Over the roofs, and in at a window, with a rope left from it to another. ${beat.words}` };
  }) };
}

/** The same for either way in, or for none. */
export const startsIn = (starts: readonly Start[], way: BatFlight | BatRope | undefined, graph: NavGraph): Start[] =>
  (way === undefined ? [...starts] : isByRope(way) ? startsOverRoofs(starts, way, graph) : startsFlown(starts, way, graph));
export const withWayIn = (plan: Plan, way: BatFlight | BatRope | undefined): Plan => (way === undefined ? plan : isByRope(way) ? withBatRope(plan, way) : withFlight(plan, way));
