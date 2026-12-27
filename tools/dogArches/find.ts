// Finds where Dog's work lays in campaign castles, and which doorways become arcades for it (src/heist/dogArches.ts): each
// castle built plain, its heist planned, the board found as if doorways were arches; then built again with those as
// arcades, and kept only if the work lays with every rule there, for somebody who has a longer way round.
import * as THREE from 'three';
import { castleNamed } from '../../src/campaign/castles';
import { castleSolids, planFor } from '../../src/castle/createCastle';
import { dressCastle } from '../../src/castle/dressCastle';
import { settle } from '../../src/castle/wish';
import { withArches } from '../../src/floorplan/dogsArches';
import type { FloorPlan } from '../../src/floorplan/floorPlan';
import { buildNavGraph, clearJoins } from '../../src/guards/navigation';
import type { DogArches } from '../../src/heist/dogArches';
import { dogsWorkIn, type DogsWork } from '../../src/heist/dogsWork';
import { planFromAnswer } from '../../src/heist/fromAnswer';
import { createMeshLevel } from '../../src/player/meshLevel';

/** A plan's castle, dressed, with its heist planned as the page plans it, and Dog's work there. */
export function heistOf(plan: FloorPlan, isLoose = false) {
  const dressed = dressCastle(plan);
  const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
  const graph = buildNavGraph(dressed.storeys);
  while (!clearJoins(graph, level)(1000));
  const heist = planFromAnswer(dressed, graph, level)?.plan;
  return { dressed, graph, heist, work: heist && dogsWorkIn(heist, dressed.storeys, graph, isLoose) };
}

/** The arches for one castle's seed, and the work they give, or undefined if it will not lay there. */
export function dogArchesOf(castleId: string, seed: number): (DogArches & { work: DogsWork }) | undefined {
  const castle = castleNamed(castleId)!;
  const recipe = settle(castle.recipe, seed);
  const plain = planFor(recipe, seed, true, true).plan;
  const loose = heistOf(plain, true).work;
  if (!loose) return undefined;
  // Only doorways become arches: a narrow way that is open already stays as it is.
  const doorways = loose.doorways.filter(({ floor, between: [a, b] }) => plain.openings.some((one) => one.floor === floor && one.kind === 'doorway' && one.between.includes(a) && one.between.includes(b)));
  const { work } = heistOf(withArches(plain, doorways));
  if (!work) return undefined;
  return { castle: castleId, seed: plain.seed, doorways, work };
}
