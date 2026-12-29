// A castle's heist as the timeline page (heist.html) makes it, every step at once: the crew's ways in, the plan told from
// the castle, linked, lifted, with its set, its scenes and its dark room, and nothing left empty. The page and the checks
// that hold every castle's plan to the rules (test/plannedHeists) both make it here, so that neither goes on without the other.
import type { OpenCastle } from '../castle/createCastle';
import type { DressedCastle } from '../castle/dressCastle';
import { roomsWithHoles } from '../castle/mouseholes';
import type { NavGraph } from '../guards/navigation';
import type { Level } from '../player/level';
import { withAllFour } from './allFour';
import type { BatFlight } from './batFlight';
import { findBatsWayIn, isByRope, startsIn, withRopeKept, withWayIn, type BatRope } from './batRope';
import { planFromAnswer, startsOf } from './fromAnswer';
import { withSomething } from './fuller';
import type { RoughAsked } from './games';
import { lastTouches } from './cutShort';
import { withoutEmpty } from './leftOut';
import { withGlides } from './glides';
import { withLiftKept } from './liftLink';
import { withDarkLink, withLinks } from './links';
import { findOpeningClimb, OPENING_ROUND, startsOver } from './openingClimb';
import { clearOf, marksOf, nameRooms, type NamedRoom } from './places';
import type { Plan, Start } from './plan';
import { withSet } from './sets';
import { withScenes } from './watches';
import { wayInWindow } from './wayInWindow';

/** A search's answer, all of it at once. */
export const last = <T>(search: Generator<unknown, T>): T => { for (;;) { const { done, value } = search.next(); if (done) return value; } };

export interface WholePlan { plan: Plan; names: Map<string, NamedRoom>; dropped: string[]; unkept: string[] }

/**
 * The plan told from the castle, with its links, its lift and its set, up to where its scenes and minigames are placed. The
 * castle page (play.ts) and the timeline page both make it here: each had these steps written out for itself, and they
 * drifted apart. `starts` is where the crew begin but for the bat's `flight`.
 */
export function* linkedPlanSteps({ dressed, level }: Pick<OpenCastle, 'dressed' | 'level'>, graph: NavGraph, starts: readonly Start[], flight: BatFlight | BatRope | undefined): Generator<void, WholePlan | undefined> {
  const answered = planFromAnswer(dressed, graph, level, startsIn(starts, flight, graph), flight ? 'bat' : undefined, isByRope(flight) && flight.passage !== undefined);
  if (!answered) return undefined;
  yield;
  const { plan: walked, dropped, unkept } = answered;
  const told = withWayIn(walked, flight);
  const names = nameRooms(dressed);
  const guide = { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, told.signs) };
  // The plan's parts linked: a door one of the crew opens for another (links.ts).
  const linked = withRopeKept(told, withLinks(told, { ...guide, holes: roomsWithHoles(dressed) }, dressed.doors, clearOf(dressed, level), wayInWindow(flight, dressed), { dressed, level }), flight, dressed, graph);
  yield;
  // And a lift that Mouse sets going for another (liftLink.ts), and something to take in a scene that is left short and empty (fuller.ts).
  const lifted = withLiftKept(linked, guide, { dressed, level }, flight);
  const kept = withRopeKept(lifted, withSomething(lifted, guide, level), flight, dressed, graph);
  yield;
  // Bat's ways down on his wings (glides.ts). A set over a floor in the last round of a larger castle (sets.ts), by the ways as
  // they are then, and the last scene of the family's vault as the four that it is (allFour.ts).
  const plan = withAllFour(withSet(withGlides(kept, guide, level), dressed, graph), guide, dressed, level, clearOf(dressed, level));
  yield;
  return { plan, names, dropped, unkept };
}

/**
 * The whole plan of a castle, a step at a time: it stops after each, so that whoever makes it can let other work go on
 * between them, as the checks do in a hook for each (test/helpers/plannedHeists.ts). Undefined if nothing can be planned.
 */
export function* wholePlanSteps(dressed: DressedCastle, level: Level, graph: NavGraph, rough?: RoughAsked): Generator<void, WholePlan | undefined> {
  const own = startsOf(dressed, graph);
  const climb = last(findOpeningClimb({ dressed, level }, graph, own.find(({ who }) => who === 'fox'), OPENING_ROUND, dressed.plan.seed));
  yield;
  const over = climb ? startsOver(own, climb, graph) : own;
  const flight = last(findBatsWayIn({ dressed, level }, graph, over, dressed.plan.seed));
  yield;
  const made = yield* linkedPlanSteps({ dressed, level }, graph, over, flight);
  if (!made) return undefined;
  const { plan: lifted, names, dropped, unkept } = made;
  const scened = withScenes(lifted, dressed, level, names, graph, rough);
  yield;
  const ending = { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, lifted.signs) };
  const left = withoutEmpty(withDarkLink(scened, graph, dressed.lamps), ending);
  yield;
  const plan = lastTouches(left, ending, dressed, level);
  return { plan, names, dropped, unkept };
}

/** The whole plan of a castle at once, or undefined if nothing can be planned in it. */
export const wholePlan = (dressed: DressedCastle, level: Level, graph: NavGraph, rough?: RoughAsked): WholePlan | undefined => last(wholePlanSteps(dressed, level, graph, rough));
