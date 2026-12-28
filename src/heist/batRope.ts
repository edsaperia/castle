// Bat's first scene where the castle has a place for his rope (docs/ROPES.md, *In a heist*): over the roofs to a bridge
// that is let down, or in at one of two windows, and the rope strung to the other side, for Fox to walk later. In place of his flight down out of the sky.
import type { OpenCastle } from '../castle/createCastle';
import { distancesFrom, reachable, type NavGraph } from '../guards/navigation';
import { bridgeEnds, layOver, parOfOver, windowEnd, type Over, type OverEnd } from '../minigames/roofs/over';
import type { Vec } from '../play/vec';
import type { HeistStop } from './ask';
import { spokenOf } from './crewNames';
import { findBatFlight, startsFlown, withFlight, type BatFlight } from './batFlight';
import { planFromAnswer } from './fromAnswer';
import { withLedges, withRopeWalk } from './games/balance';
import { placeNear } from './openingClimb';
import type { Beat, Plan, PlanLink, Start } from './plan';
import { placesIn } from './route';

/** A walk from the window to his first beat longer than this, 90 m, is left out, and the picture cuts to where the plan has him. */
const TOO_FAR = 45;
/** And with its walks to be short: 40 m, if the plan has him begin nearer than that. */
const SHORT = 20;

export interface BatRope {
  readonly over: Over;
  readonly node: number | undefined;
  readonly seed: number;
  /** The passage that the rope makes from window to window, or the bridge that it goes over. */
  readonly passage?: string;
  readonly bridge?: string;
}

/** The nearest to his first beat of these ends that he can come to over the roofs. */
function* comeTo({ dressed, level }: Pick<OpenCastle, 'dressed' | 'level'>, graph: NavGraph, from: Pick<Start, 'node'>, ends: readonly OverEnd[], seed: number): Generator<void, BatRope | undefined> {
  const first = dressed.storeys.plan.critical?.stops.find((one) => one.given && !one.asked.wayIn && (one.asked as HeistStop).who === 'bat');
  if (!first?.given) return undefined;
  const [goal] = placesIn(graph, first.room, reachable(graph, from.node));
  const far = goal === undefined ? undefined : distancesFrom(graph, goal);
  yield;
  const walks = ends.map((end) => { const node = placeNear(graph, end.inside); return { end, node, walk: (node === undefined ? undefined : far?.get(node)) ?? Infinity }; });
  for (const { end, node, walk } of walks.sort((a, b) => (a.walk === b.walk ? 0 : a.walk - b.walk))) {
    const over = yield* layOver(dressed, level, end, seed);
    // With its walks to be short, it is left out if the plan has him nearer.
    const most = dressed.storeys.plan.recipe.shortWalks > 0 ? Math.min(TOO_FAR, Math.max(SHORT, far?.get(from.node) ?? Infinity)) : TOO_FAR;
    if (over) return { over, seed, node: walk > most ? undefined : node };
  }
  return undefined;
}

/** Where each of the crew starts, with Bat inside the window that he comes in at. */
export const startsOverRoofs = (starts: readonly Start[], { over: { inside, along }, node }: BatRope, graph: NavGraph): Start[] =>
  starts.map((one) => (one.who === 'bat' && node !== undefined ? { ...one, node, at: { ...inside }, yaw: along + Math.PI, where: { room: graph.room[node]!, floor: graph.floor[node] } } : one));

/** The beat whose way goes by the rope, or -1. */
const goesBy = ({ beats }: Pick<Plan, 'beats'>, passage: string | undefined): number => (passage === undefined ? -1 : beats.findIndex(({ route }) => route.stretches?.some((one) => one.passage === passage)));

/**
 * How Bat comes in: over the roofs, leaving a rope, if somebody's later way is then by it; and else down out of the sky. The
 * rope goes over a bridge that is let down, which opens a way for everybody, before it goes from window to window. `starts` is
 * where each of them starts.
 */
export function* findBatsWayIn(castle: Pick<OpenCastle, 'dressed' | 'level'>, graph: NavGraph, starts: readonly Start[], seed: number): Generator<void, BatFlight | BatRope | undefined> {
  const { dressed, level } = castle;
  const from = starts.find(({ who }) => who === 'bat');
  /** The plan with him come in so, or as he would without. */
  const planned = (way?: BatRope): Plan | undefined => {
    const own = planFromAnswer(dressed, graph, level, way ? startsOverRoofs(starts, way, graph) : [...starts], 'bat', way?.passage !== undefined)?.plan;
    return own && withLedges(way ? withBatRope(own, way) : own, dressed, level, graph);
  };
  if (from && dressed.drawnBridges.length) {
    const told = planned();
    const { rope } = (told && withRopeWalk(told, dressed, graph)) ?? {};
    yield;
    const way = rope && (yield* comeTo(castle, graph, from, bridgeEnds(rope.strung), seed));
    if (way && rope) {
      const own = planned({ ...way, bridge: rope.bridge });
      if (own && withRopeWalk(own, dressed, graph).rope?.bridge === rope.bridge) return { ...way, bridge: rope.bridge };
    }
    yield;
  }
  const { ropeway } = dressed;
  if (from && ropeway) {
    const way = yield* comeTo(castle, graph, from, ([0, 1] as const).flatMap((end) => windowEnd(ropeway, level, end) ?? []), seed);
    const own = way && { ...way, passage: ropeway.passage.id };
    if (own && goesBy(planned(own) ?? { beats: [] }, own.passage) >= 0) return own;
    yield;
  }
  return yield* findBatFlight(castle, graph, from, seed);
}
export const isByRope = (way: BatFlight | BatRope | undefined): way is BatRope => way !== undefined && 'over' in way;

/** The ends of his rope, from the one where he stands. */
function thrownFrom({ rope: { ends: [{ at: a }, { at: b }] }, sill }: Over): readonly [Vec, Vec] {
  const far = ({ x, z }: Vec) => Math.hypot(x - sill.x, z - sill.z);
  return far(a) <= far(b) ? [a, b] : [b, a];
}

/** Told of it, the crew marked (crewNames.ts): Fox is who goes by it. */
export const LEAVES_A_ROPE = '{bat} leaves a rope from window to window, for old fox.';
/** The plan with that scene before Bat's first beat, which has its time as well, and tells of the rope to whoever goes by it. */
export function withBatRope(plan: Plan, { over, seed, passage }: BatRope): Plan {
  const first = plan.beats.findIndex(({ who }) => who === 'bat');
  const later = goesBy(plan, passage);
  return { ...plan, beats: plan.beats.map((beat, i): Beat => {
    if (i !== first) return beat;
    const [near, far] = thrownFrom(over);
    const link: PlanLink | undefined = later < 0 ? undefined : { kind: 'rope', words: spokenOf(LEAVES_A_ROPE, plan.seed + i), for: plan.beats[later].who, beat: later, at: near, till: far };
    return { ...beat, comesIn: { name: 'over', round: 1, seed }, target: beat.target + parOfOver(over), ...(link && { links: [...(beat.links ?? []), link] }), words: `${passage === undefined ? 'Over the roofs to a bridge that is down, with a rope left over the gap.' : 'Over the roofs, and in at a window, with a rope left from it to another.'} ${beat.words}` };
  }) };
}

/** The plan `linked`, unless what has been put in it takes somebody over the bridge that he comes to before Fox walks his rope: then as it was. */
export const withRopeKept = (plan: Plan, linked: Plan, way: BatFlight | BatRope | undefined, dressed: OpenCastle['dressed'], graph: NavGraph): Plan =>
  (isByRope(way) && way.bridge !== undefined && withRopeWalk(linked, dressed, graph).rope?.bridge !== way.bridge ? plan : linked);

/** The same for either way in, or for none. */
export const startsIn = (starts: readonly Start[], way: BatFlight | BatRope | undefined, graph: NavGraph): Start[] =>
  (way === undefined ? [...starts] : isByRope(way) ? startsOverRoofs(starts, way, graph) : startsFlown(starts, way, graph));
export const withWayIn = (plan: Plan, way: BatFlight | BatRope | undefined): Plan => (way === undefined ? plan : isByRope(way) ? withBatRope(plan, way) : withFlight(plan, way));
