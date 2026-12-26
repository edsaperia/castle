// A whole castle to walk in, from a recipe and a seed: its plan, its stone, its land, and where the player starts.
import * as THREE from 'three';
import { siteEdge } from '../floorplan/siteEdge';
import { createFloorPlan, NoFloorPlan, type FloorPlanOptions } from '../floorplan/createFloorPlan';
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Level } from '../player/level';
import { createMeshLevel } from '../player/meshLevel';
import { placePlayer, type Player } from '../player/movement';
import { DEFAULT_RECIPE, type RecipeRequest } from '../recipe/recipe';
import { groundGeometry } from '../render/terrainView';
import { generateTerrain, type Terrain } from '../terrain/terrain';
import { barriers, trunks } from '../walk/practiceGround';
import { crownStand } from './crown';
import { dressCastle, type DressedCastle } from './dressCastle';
import { CANDELABRUM_RADIUS, type Lamp } from './lamps';
import { layGround, turnFor, type CastleGround } from './ground';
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

/** A fireplace as the player meets it, with its hearth stone. */
const FIREPLACE_BLOCK = { width: 0.86, depth: 0.4, height: 1.2 };

/** Seeds tried, one after the other, before giving up. */
const SEEDS_TRIED = 40;
/** The player starts this far before the gate: 14 m. */
const START_BEFORE_GATE = 7;

/** The plan for a seed, or for the first one after it that has a plan. The options can differ from seed to seed. */
export function firstPlan(recipe: RecipeRequest, seed: number, options: FloorPlanOptions | ((seed: number) => FloorPlanOptions) = {}): FloorPlan {
  for (let next = seed; ; next++) {
    try {
      return createFloorPlan(recipe, next, typeof options === 'function' ? options(next) : options);
    } catch (error) {
      if (!(error instanceof NoFloorPlan) || next >= seed + SEEDS_TRIED - 1) throw error;
    }
  }
}

export const geometryOf = ({ positions, index }: Pick<MeshData, 'positions' | 'index'>): THREE.BufferGeometry =>
  new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)).setIndex(new THREE.BufferAttribute(index, 1));

/** What the player meets of a lamp: a post for a candelabrum, and a block for a fireplace. Others are over the player's head. */
function lampSolid({ kind, at: [x, y, z], facing }: Lamp): THREE.BufferGeometry[] {
  if (kind === 'Floor candelabrum') return [new THREE.CylinderGeometry(CANDELABRUM_RADIUS, CANDELABRUM_RADIUS, 0.8, 8).translate(x, z + 0.4, -y)];
  if (kind !== 'Fireplace') return [];
  const { width, depth, height } = FIREPLACE_BLOCK;
  return [new THREE.BoxGeometry(depth, height, width).translate(depth / 2, height / 2, 0).rotateY(facing).translate(x, z, -y)];
}

/** Everything of the castle's that is solid: all there is to see of its stone, and what stands in its rooms. */
export const castleSolids = ({ rooms, outside, crown, lamps }: DressedCastle): THREE.BufferGeometry[] =>
  [...[...rooms.values(), ...outside].flat().map(geometryOf), crownStand(crown), ...lamps.flatMap(lampSolid)];

/** In front of the gate, facing it. */
export function startBefore({ gate: { edge: [p, q], inward } }: FloorPlan): Player {
  const [x, y] = [0, 1].map((axis) => (p[axis] + q[axis]) / 2 - inward[axis] * START_BEFORE_GATE);
  return placePlayer(x, 0.05, -y, Math.atan2(-inward[0], inward[1]));
}

export function createCastle(recipe: RecipeRequest, seed: number): Castle {
  // A wall that follows the edge of its site has to know the land first; any other is planned before it, on any land.
  const landOf = (own: number) => generateTerrain({ seed: own, siteKind: recipe.siteKind ?? DEFAULT_RECIPE.siteKind });
  let land: Terrain | undefined;
  const plan = firstPlan(recipe, seed, recipe.curtainWall !== 'irregular' ? {} : (own) => {
    land = landOf(own);
    return { edge: siteEdge(land, turnFor(land)) };
  });
  const dressed = dressCastle(plan);
  const ground = layGround(land ?? landOf(plan.seed), plan, dressed.storeys);
  const outdoors = [groundGeometry(ground.terrain), barriers(ground.terrain), trunks(ground.terrain)].map((geometry) => geometry.applyMatrix4(ground.toPlan));
  return { plan, dressed, ground, level: createMeshLevel([...outdoors, ...castleSolids(dressed)]), start: startBefore(plan) };
}
