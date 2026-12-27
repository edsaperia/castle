import * as THREE from 'three';
import { expect } from 'vitest';
import { castleSolids, firstPlan, startBefore } from '../../src/castle/createCastle';
import { dressCastle } from '../../src/castle/dressCastle';
import type { CastleGround } from '../../src/castle/ground';
import { Sightlines } from '../../src/castle/sight';
import type { Point } from '../../src/grid/grid';
import { createMeshLevel } from '../../src/player/meshLevel';
import type { RecipeRequest } from '../../src/recipe/recipe';
import { facesOf, look } from './castleChecks';
import { waypointsOf, walkTo, wayUp } from './walkRoutes';
import { USUAL_RECIPE } from './usualRecipe';

/** The flat ground a castle stands on where its land is not what is looked at. */
export const flatLand = () => new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2).translate(0, -0.02, 0);

/** A dressed castle on flat ground, to walk in and to look at. */
export function standCastle(request: RecipeRequest, seed: number) {
  const plan = firstPlan({ ...USUAL_RECIPE, ...request }, seed);
  const dressed = dressCastle(plan);
  return { plan, dressed, level: createMeshLevel([flatLand(), ...castleSolids(dressed)]), start: startBefore(plan) };
}
export type Standing = ReturnType<typeof standCastle>;

/** On its land the way up to it can be a road round a barbican; on flat ground there is none. */
export function walkEveryRoute({ plan, level, start, ground }: Standing & { ground?: CastleGround }) {
  expect(plan.routes).toHaveLength(plan.recipe.pathsToTopRoom);
  for (const route of plan.routes) expect(walkTo(level, start, [...wayUp(plan, ground?.approach ?? null), ...waypointsOf(plan, route)]).player.y).toBeCloseTo((plan.recipe.floors - 1) * 2, 2);
}

/** Looks round from every room: there are no holes, and all that is seen is among the rooms that are drawn. */
export function lookRound(castle: Standing) {
  const sightlines = new Sightlines(castle.dressed.storeys);
  let last = { at: '', sight: sightlines.from(0, 0, 0) };
  let [rays, backs] = [0, 0];
  const [holes, missing] = [new Set<string>(), new Set<string>()];
  look(castle, ({ room, x, y, feet }, hit) => {
    rays++;
    if (hit?.isBack) backs++;
    if (last.at !== `${x} ${y} ${feet}`) last = { at: `${x} ${y} ${feet}`, sight: sightlines.from(x, y, feet) };
    if (!hit && !last.sight.outside) holes.add(room);
    if (hit && !(hit.owner === 'outside' ? last.sight.outside : last.sight.rooms.has(hit.owner))) missing.add(`${hit.owner} from ${room}`);
  });
  expect(rays).toBeGreaterThan(20_000);
  expect([...holes]).toEqual([]);
  expect([...missing]).toEqual([]);
  expect(backs / rays).toBeLessThan(0.001);
}

/** What a look from one place to another meets first, or null. Places are in plan, with z up. */
export function looker(castle: Standing) {
  const { tree, owners } = facesOf(castle.dressed);
  const ray = new THREE.Ray();
  return ([x, y, z]: readonly [number, number, number], [dx, dy, dz]: readonly [number, number, number]) => {
    ray.origin.set(x, z, -y);
    ray.direction.set(dx, dz, -dy).normalize();
    const hit = tree.raycastFirst(ray, THREE.DoubleSide);
    return hit && { distance: hit.distance, owner: owners[hit.faceIndex!], z: hit.point.y };
  };
}

/** Where the corners of some cells are that lie between them, 1 m and more from their edge. */
export function innerCorners({ dressed: { storeys } }: Standing, cells: readonly string[]): Point[] {
  const own = new Set(cells);
  const corners = cells.flatMap((id) => storeys.cells.get(id)!.cell.outline);
  const isInside = ([x, y]: Point) => Array.from({ length: 8 }, (_, i) => (i + 0.5) * (Math.PI / 4))
    .every((turn) => own.has(storeys.cellAt(x + Math.cos(turn) * 0.5, y + Math.sin(turn) * 0.5) ?? ''));
  return corners.filter((p, i) => isInside(p) && corners.findIndex(([x, y]) => Math.hypot(x - p[0], y - p[1]) < 1e-6) === i);
}

/** Whether something goes on down from under a vault or a floor over a place, as a pier or a column would. `from` is a height with open space all round. */
export function isHeldUp(castle: Standing, see: ReturnType<typeof looker>, [x, y]: Point, from: number): boolean {
  const over = Math.min(...[0, 1, 2, 3].map((i) => (i * Math.PI) / 2 + 0.3).map((turn) => see([x + Math.cos(turn) * 0.45, y + Math.sin(turn) * 0.45, from], [0, 0, 1])?.z ?? Infinity));
  return castle.level.nearest(x, -y, over - 0.5, over - 0.35, 0.35) !== undefined;
}
