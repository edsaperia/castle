import * as THREE from 'three';
import { castleSolids } from '../../src/castle/createCastle';
import { roomsWithHoles } from '../../src/castle/mouseholes';
import type { DressedCastle } from '../../src/castle/dressCastle';
import { buildNavGraph, clearJoins, type NavGraph } from '../../src/guards/navigation';
import { findBatsWayIn, isByRope, startsIn, withRopeKept, withWayIn, type BatRope } from '../../src/heist/batRope';
import type { BatFlight } from '../../src/heist/batFlight';
import { planFromAnswer, startsOf } from '../../src/heist/fromAnswer';
import { minuteByMinute } from '../../src/heist/cutShort';
import { withAllFour } from '../../src/heist/allFour';
import { withSomething } from '../../src/heist/fuller';
import { withoutEmpty } from '../../src/heist/leftOut';
import { withLiftKept } from '../../src/heist/liftLink';
import { withDarkLink, withLinks } from '../../src/heist/links';
import { findOpeningClimb, OPENING_ROUND, startsOver } from '../../src/heist/openingClimb';
import { clearOf, marksOf, nameRooms } from '../../src/heist/places';
import type { Plan, Start } from '../../src/heist/plan';
import { withSet } from '../../src/heist/sets';
import { withScenes } from '../../src/heist/watches';
import { wayInWindow } from '../../src/heist/wayInWindow';
import type { Level } from '../../src/player/level';
import { createMeshLevel } from '../../src/player/meshLevel';

export function standOn(dressed: DressedCastle): { level: Level; graph: NavGraph } {
  const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
  const graph = buildNavGraph(dressed.storeys);
  while (!clearJoins(graph, level)(1000));
  return { level, graph };
}

const last = <T>(search: Generator<unknown, T>): T => { for (;;) { const { done, value } = search.next(); if (done) return value; } };

export interface WaysIn { starts: Start[]; flight: BatFlight | BatRope | undefined }
/** How the crew get in as the page has it: Fox over the wall and Bat by his window. Without it a castle's plan is another one, for each goes on from where they come in. */
export function waysIn(dressed: DressedCastle, level: Level, graph: NavGraph): WaysIn {
  const own = startsOf(dressed, graph);
  const over = last(findOpeningClimb({ dressed, level }, graph, own.find(({ who }) => who === 'fox'), OPENING_ROUND, dressed.plan.seed));
  const starts = over ? startsOver(own, over, graph) : own;
  const flight = last(findBatsWayIn({ dressed, level }, graph, starts, dressed.plan.seed));
  return { starts: startsIn(starts, flight, graph), flight };
}

/** The plan that a player has of a castle, by the same steps as the page (`play.ts`): told, linked, and with every scene in it. */
export function pagePlan(dressed: DressedCastle, level: Level, graph: NavGraph, { starts, flight }: WaysIn): Plan {
  const names = nameRooms(dressed);
  const told = withWayIn(planFromAnswer(dressed, graph, level, starts, flight ? 'bat' : undefined, isByRope(flight) && flight.passage !== undefined)!.plan, flight);
  const guide = { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, told.signs) };
  /** What is put in takes nobody over the bridge that Bat comes to before Fox walks his rope. */
  const kept = (plan: Plan, change: (plan: Plan) => Plan) => withRopeKept(plan, change(plan), flight, dressed, graph);
  const linked = kept(told, (plan) => withLinks(plan, { ...guide, holes: roomsWithHoles(dressed) }, dressed.doors, clearOf(dressed, level), wayInWindow(flight, dressed), { dressed, level }));
  const lifted = withLiftKept(linked, guide, { dressed, level }, flight);
  const filled = withAllFour(withSet(kept(lifted, (plan) => withSomething(plan, guide, level)), dressed, graph), guide, dressed, level, clearOf(dressed, level));
  const last = { ...guide, marks: marksOf(dressed, filled.signs) };
  return minuteByMinute(withoutEmpty(withDarkLink(withScenes(filled, dressed, level, names, graph), graph, dressed.lamps), last), last, dressed, level);
}
