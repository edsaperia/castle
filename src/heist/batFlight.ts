// The flight that the bat's first scene begins with (docs/HEIST.md, *Minigames*): down out of the sky and in at a window. The
// window beside the room that the plan starts the bat in often looks on to a court too narrow to fly in, so the bat comes in at
// one that a way down leads to, about as far to walk from its first beat, and goes on from there.
import type { OpenCastle } from '../castle/createCastle';
import { distancesFrom, reachable, type NavGraph } from '../guards/navigation';
import type { Round } from '../minigames/frame';
import { parOf } from '../minigames/glide/glide';
import { findCourse, openingsOf, sizeOf, WIDE, type OpenWindow } from '../minigames/glide/course';
import { layGlide, type Glide } from '../minigames/glide/hoops';
import type { HeistStop } from './ask';
import { placeNear } from './openingClimb';
import type { Plan, Start } from './plan';
import { placesIn } from './route';

/** No walk from the window to the first beat is shorter than this, 10 m, if any is longer: it is a scene, not a hop. */
const LEAST_WALK = 5;
/** With its walks to be short: 24 m. */
const NEAR = 12;
/** A walk longer than the planned one by more than this, 80 m, is left out. */
const TOO_FAR = 40;
/** A narrow window is chosen where it saves a walk of so much, 16 m. */
const NARROW = 8;
/** No more windows than this are tried. */
const TRIED = 40;
const HARDEST: Round = 5;

/** A way down, and the place of the graph inside its window; or none, if that is too far to walk from, and the picture cuts from the window to where the plan has the bat. */
export interface BatFlight { readonly glide: Glide; readonly node: number | undefined }

/** It stops every few milliseconds, for a page that has pictures to draw meanwhile. */
export function* findBatFlight(castle: Pick<OpenCastle, 'dressed' | 'level'>, graph: NavGraph, from: Pick<Start, 'node'> | undefined, seed: number): Generator<void, BatFlight | undefined> {
  const { dressed, level } = castle;
  const { critical, rooms } = dressed.storeys.plan;
  const first = critical?.stops.find((one) => one.given && !one.asked.wayIn && (one.asked as HeistStop).who === 'bat');
  if (!first?.given || !from) return undefined;
  const round = Math.min(HARDEST, Math.max(1, first.asked.round ?? 1)) as Round;
  // Nobody comes in at the crown's own window, nor right where the first beat is.
  const shut = new Set([first.room, ...rooms.flatMap(({ id, kind }) => (kind === 'topRoom' ? [id] : []))]);
  const [goal] = placesIn(graph, first.room, reachable(graph, from.node));
  if (goal === undefined) return undefined;
  const far = distancesFrom(graph, goal);
  yield;
  // With its walks to be short, near what he comes for, however far the plan has him begin.
  const asPlanned = Math.min(Math.max(LEAST_WALK, far.get(from.node) ?? LEAST_WALK), dressed.storeys.plan.recipe.shortWalks > 0 ? NEAR : Infinity);
  const found: { window: OpenWindow; node: number; walk: number; off: number }[] = [];
  for (const window of openingsOf(dressed, level, seed)) {
    yield;
    const node = shut.has(window.room) ? undefined : placeNear(graph, window.inside);
    const walk = node === undefined ? undefined : far.get(node);
    if (node !== undefined && walk !== undefined && graph.room[node] === window.room) found.push({ window, node, walk, off: Math.abs(walk - asPlanned) + (walk < LEAST_WALK ? 1000 : 0) + (window.width < WIDE ? NARROW : 0) });
  }
  const size = sizeOf(dressed);
  for (const { window, node, walk } of found.sort((a, b) => a.off - b.off).slice(0, TRIED)) {
    const course = yield* findCourse(level, size, window, round, seed);
    if (course) return { glide: layGlide(course, level), node: walk > asPlanned + TOO_FAR ? undefined : node };
  }
  return undefined;
}

/** Where each of the crew starts, with the bat inside its window. */
export const startsFlown = (starts: readonly Start[], { glide: { course: { window: { inside: { yaw, ...at } } } }, node }: BatFlight, graph: NavGraph): Start[] =>
  starts.map((one) => (one.who === 'bat' && node !== undefined ? { ...one, node, at, yaw, where: { room: graph.room[node]!, floor: graph.floor[node] } } : one));

/** The plan with the flight before the bat's first beat, which has the flight's own time as well. */
export function withFlight(plan: Plan, { glide }: BatFlight): Plan {
  const first = plan.beats.findIndex(({ who }) => who === 'bat');
  const { round, seed } = glide.course;
  return { ...plan, beats: plan.beats.map((beat, i) => (i === first ? { ...beat, comesIn: { name: 'glide', round, seed }, target: beat.target + parOf(glide), words: `Down out of the sky, and in at a window. ${beat.words}` } : beat)) };
}
