// A whole castle to walk in, from a recipe and a seed: its plan, its stone, its land, and where the player starts.
import * as THREE from 'three';
import { createFloorPlan, NoFloorPlan, type FloorPlanOptions } from '../floorplan/createFloorPlan';
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Level } from '../player/level';
import { createMeshLevel } from '../player/meshLevel';
import { placePlayer, type Player } from '../player/movement';
import type { RecipeRequest } from '../recipe/recipe';
import { groundGeometry } from '../render/terrainView';
import { generateTerrain } from '../terrain/terrain';
import { barriers, trunks } from '../walk/practiceGround';
import { crownStand } from './crown';
import { dressCastle, type DressedCastle } from './dressCastle';
import { layGround, type CastleGround } from './ground';
import type { MeshData } from './meshData';

/** What the demo asks for: Ed's "near 6 floors and 4 paths, no symmetry" (register #12). */
export const DEMO_RECIPE: RecipeRequest = { floors: 6, pathsToTopRoom: 4, otherDestinationRooms: 8, symmetry: 'none' };

export interface Castle {
  plan: FloorPlan;
  dressed: DressedCastle;
  ground: CastleGround;
  level: Level;
  start: Player;
}

/** Seeds tried, one after the other, before giving up. */
const SEEDS_TRIED = 40;
/** The player starts this far before the gate: 14 m. */
const START_BEFORE_GATE = 7;

/** The plan for a seed, or for the first one after it that has a plan. */
export function firstPlan(recipe: RecipeRequest, seed: number, options: FloorPlanOptions = {}): FloorPlan {
  for (let next = seed; ; next++) {
    try {
      return createFloorPlan(recipe, next, options);
    } catch (error) {
      if (!(error instanceof NoFloorPlan) || next >= seed + SEEDS_TRIED - 1) throw error;
    }
  }
}

export const geometryOf = ({ positions, index }: Pick<MeshData, 'positions' | 'index'>): THREE.BufferGeometry =>
  new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)).setIndex(new THREE.BufferAttribute(index, 1));

/** Everything of the castle's that is solid, which is everything there is to see of it. */
export const castleSolids = ({ rooms, outside, crown }: DressedCastle): THREE.BufferGeometry[] =>
  [...[...rooms.values(), ...outside].flat().map(geometryOf), crownStand(crown)];

/** In front of the gate, facing it. */
export function startBefore({ gate: { edge: [p, q], inward } }: FloorPlan): Player {
  const [x, y] = [0, 1].map((axis) => (p[axis] + q[axis]) / 2 - inward[axis] * START_BEFORE_GATE);
  return placePlayer(x, 0.05, -y, Math.atan2(-inward[0], inward[1]));
}

export function createCastle(recipe: RecipeRequest, seed: number): Castle {
  const plan = firstPlan(recipe, seed);
  const dressed = dressCastle(plan);
  const ground = layGround(generateTerrain({ seed: plan.seed, siteKind: plan.recipe.siteKind }), plan, dressed.storeys);
  const land = [groundGeometry(ground.terrain), barriers(ground.terrain), trunks(ground.terrain)].map((geometry) => geometry.applyMatrix4(ground.toPlan));
  return { plan, dressed, ground, level: createMeshLevel([...land, ...castleSolids(dressed)]), start: startBefore(plan) };
}
