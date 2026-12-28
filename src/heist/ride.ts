// Dog's tray in a heist (docs/TRAY.md): she never goes far down on her way in, so it is on her way out, with whatever was
// taken. It is looked for as the crew set off home, and begins as she comes into the room her course begins in.
import type { NavGraph } from '../guards/navigation';
import type { Round } from '../minigames/frame';
import { STEP } from '../minigames/tray/course';
import { filming } from '../minigames/tray/film';
import { LOOT, RIDE } from '../minigames/tray/measures';
import { courseOn } from '../minigames/tray/place';
import type { LaidTray } from '../minigames/tray/onPage';
import type { Level } from '../player/level';
import type { Beat, Plan } from './plan';
import type { ThingKind } from '../play/carry';
import { worth } from './rounds';

/** One this near to its line is on it. */
const NEAR = 1.5;

export const RIDER = 'dachshund';
/** The name it is asked for by, `?heist&try=tray`. */
export const RIDE_NAME = 'tray';

/** Her beat out, and the ride being looked for on it. */
export interface RideSought { readonly beat: number; readonly search: Generator<void, Beat['game'] | undefined> }

export function seekRide(plan: Plan, graph: NavGraph, level: Level, from: number): RideSought | undefined {
  // Not where her way out is down the long shot's rope.
  const beat = plan.beats.findIndex(({ kind, who, game }, i) => i >= from && kind === 'out' && who === RIDER && game?.name !== 'longshot');
  return beat < 0 ? undefined : { beat, search: rideOn(plan.beats[beat], graph, level, plan.seed) };
}

/** The minigame for a beat out, if its way goes down far enough somewhere. */
export function* rideOn(beat: Beat, graph: NavGraph, level: Level, seed: number): Generator<void, Beat['game'] | undefined> {
  const { path } = beat.route;
  const course = yield* courseOn(level, graph, path);
  if (!course) return undefined;
  const [{ x, y, z }] = course.points;
  // The room it begins in: the nearest place of hers on that floor that is in one.
  const far = (id: number) => Math.hypot(graph.x[id] - x, graph.y[id] + z);
  const near = path.filter((id) => graph.room[id] && Math.abs(graph.height[id] - y) < 0.7).sort((a, b) => far(a) - far(b))[0];
  if (near === undefined) return undefined;
  const round = Math.min(5, Math.max(1, (beat.round ?? 2) - 1)) as Round;
  const laid: LaidTray = { course, film: filming(level, course), round, seed };
  return { name: RIDE_NAME, round, seed, room: graph.room[near], laid, isRough: true };
}

/**
 * The same for one who has set out already while it was looked for: from where they are on it, if they are on it and there
 * is enough of it left. `room` is the one they are in.
 */
export function rideFrom(game: NonNullable<Beat['game']>, { x, y, z }: { x: number; y: number; z: number }, room: string | undefined): Beat['game'] | undefined {
  if (room === undefined || room === game.room) return game;
  const laid = game.laid as LaidTray;
  const { points } = laid.course;
  const far = points.map((point) => (Math.abs(point.y - y) < 0.6 ? Math.hypot(point.x - x, point.z - z) : Infinity));
  const near = far.indexOf(Math.min(...far));
  const rest = points.slice(near);
  const [length, drops] = [(rest.length - 1) * STEP, rest.length ? rest[0].y - rest.at(-1)!.y : 0];
  return far[near] < NEAR && length >= RIDE.least && drops >= RIDE.drops ? { ...game, room, laid: { ...laid, course: { points: rest, length, drops }, film: laid.film.joined(near * STEP) } } : undefined;
}

/** The shield laden with what the crew has: no more than it holds, the best of it, the least of that the first to fall. */
export function laden(game: NonNullable<Beat['game']>, held: readonly ThingKind[]): NonNullable<Beat['game']> {
  if (held.length === 0) return game;
  const loot = [...held].sort((a, b) => worth([b]) - worth([a])).slice(0, LOOT).reverse();
  return { ...game, laid: { ...(game.laid as LaidTray), loot } };
}
/** What of it has fallen off. The great prize she holds on to. */
export const fallen = ({ laid }: NonNullable<Beat['game']>, count: number): readonly ThingKind[] => (((laid as LaidTray).loot ?? []) as readonly ThingKind[]).slice(0, count);
