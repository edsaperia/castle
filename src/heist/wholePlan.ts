// A castle's heist as the timeline page (heist.html) makes it, every step at once: the crew's ways in, the plan told from
// the castle, linked, lifted, with its set, its scenes and its dark room, and nothing left empty. The page and the checks
// that hold every castle's plan to the rules (test/plannedHeists) both make it here, so that neither goes on without the other.
import type { DressedCastle } from '../castle/dressCastle';
import { roomsWithHoles } from '../castle/mouseholes';
import type { NavGraph } from '../guards/navigation';
import type { Level } from '../player/level';
import { withAllFour } from './allFour';
import { findBatsWayIn, isByRope, startsIn, withWayIn } from './batRope';
import { planFromAnswer, startsOf } from './fromAnswer';
import { withSomething } from './fuller';
import { withoutEmpty } from './leftOut';
import { withLiftKept } from './liftLink';
import { withDarkLink, withLinks } from './links';
import { findOpeningClimb, OPENING_ROUND, startsOver } from './openingClimb';
import { clearOf, marksOf, nameRooms, type NamedRoom } from './places';
import type { Plan } from './plan';
import { withSet } from './sets';
import { withScenes } from './watches';
import { wayInWindow } from './wayInWindow';

const last = <T>(search: Generator<unknown, T>): T => { for (;;) { const { done, value } = search.next(); if (done) return value; } };

export interface WholePlan { plan: Plan; names: Map<string, NamedRoom>; dropped: string[]; unkept: string[] }

/** The whole plan of a castle, or undefined if nothing can be planned in it. */
export function wholePlan(dressed: DressedCastle, level: Level, graph: NavGraph): WholePlan | undefined {
  const own = startsOf(dressed, graph);
  const climb = last(findOpeningClimb({ dressed, level }, graph, own.find(({ who }) => who === 'fox'), OPENING_ROUND, dressed.plan.seed));
  const over = climb ? startsOver(own, climb, graph) : own;
  const flight = last(findBatsWayIn({ dressed, level }, graph, over, dressed.plan.seed));
  const answered = planFromAnswer(dressed, graph, level, startsIn(over, flight, graph), flight ? 'bat' : undefined, isByRope(flight) && flight.passage !== undefined);
  if (!answered) return undefined;
  const { plan: walked, dropped, unkept } = answered;
  const told = withWayIn(walked, flight);
  const names = nameRooms(dressed);
  // Linked as the game links it (links.ts), before its scenes and minigames are placed.
  const linked = withLinks(told, { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, told.signs), holes: roomsWithHoles(dressed) }, dressed.doors, clearOf(dressed, level), wayInWindow(flight, dressed), { dressed, level });
  const guide = { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, linked.signs) };
  const lifted = withAllFour(withSet(withSomething(withLiftKept(linked, guide, { dressed, level }, flight), guide, level), dressed, graph), guide, dressed, level, clearOf(dressed, level));
  const plan = withoutEmpty(withDarkLink(withScenes(lifted, dressed, level, names, graph), graph, dressed.lamps), { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, lifted.signs) });
  return { plan, names, dropped, unkept };
}
