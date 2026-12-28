import * as THREE from 'three';
import { castleSolids } from '../../src/castle/createCastle';
import type { DressedCastle } from '../../src/castle/dressCastle';
import { buildNavGraph, clearJoins, type NavGraph } from '../../src/guards/navigation';
import { findBatsWayIn, isByRope, startsIn, withWayIn, type BatRope } from '../../src/heist/batRope';
import type { BatFlight } from '../../src/heist/batFlight';
import { planFromAnswer, startsOf } from '../../src/heist/fromAnswer';
import { withSomething } from '../../src/heist/fuller';
import { withLift } from '../../src/heist/liftLink';
import { placeAll } from '../../src/heist/farPart';
import { withLinks } from '../../src/heist/links';
import { findOpeningClimb, OPENING_ROUND, startsOver } from '../../src/heist/openingClimb';
import { clearOf, marksOf, nameRooms } from '../../src/heist/places';
import type { Plan, Start } from '../../src/heist/plan';
import { withSet } from '../../src/heist/sets';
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

/** The plan told and linked as the page has it, before any minigame is placed. */
export function linkedPlan(dressed: DressedCastle, level: Level, graph: NavGraph, { starts, flight }: WaysIn): Plan {
  const names = nameRooms(dressed);
  const told = withWayIn(planFromAnswer(dressed, graph, level, starts, flight ? 'bat' : undefined, isByRope(flight))!.plan, flight);
  const guide = { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, told.signs) };
  const linked = withLinks(told, guide, dressed.doors, clearOf(dressed), wayInWindow(flight, dressed));
  return withSet(withSomething(withLift(linked, guide, dressed, level), guide, level), dressed, graph);
}

/** The plan that a player has of a castle, by the same steps as the page (`play.ts`, `heistPage.ts`): told, linked, and with every scene in it. */
export const pagePlan = (dressed: DressedCastle, level: Level, graph: NavGraph, ways: WaysIn): Plan => last(placeAll(linkedPlan(dressed, level, graph, ways), dressed, level, nameRooms(dressed), graph)).plan;
