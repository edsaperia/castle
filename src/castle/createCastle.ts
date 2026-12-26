// A whole castle to walk in, from a recipe and a seed: its plan, its stone, its land, and where the player starts.
import * as THREE from 'three';
import { siteEdge } from '../floorplan/siteEdge';
import { createFloorPlan, NoFloorPlan, type FloorPlanOptions } from '../floorplan/createFloorPlan';
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Level } from '../player/level';
import { openMeshLevel, packMeshLevel, type PackedLevel } from '../player/meshLevel';
import { placePlayer, type Player } from '../player/movement';
import { DEFAULT_RECIPE, type RecipeRequest } from '../recipe/recipe';
import { groundGeometry } from '../render/terrainView';
import { generateTerrain, type Terrain } from '../terrain/terrain';
import { barriers, trunks } from '../walk/practiceGround';
import { placeCloths, type CastleCloths } from './cloths';
import { chanceOf } from './chance';
import { crownStand } from './crown';
import { dressCastle, type DressedCastle } from './dressCastle';
import type { Furnishing } from './furnish';
import { groundOf, type GardenPiece } from './garden';
import { CANDELABRUM_RADIUS, FIREPLACE_BLOCK, type Lamp } from './lamps';
import type { Approach } from './approach';
import { groundFall, startOut } from './entrances';
import { buildApproach, ROAD } from './entranceStone';
import { groundsMap, type Grounds } from './grounds';
import { boundsOf, layGround, turnFor, type CastleGround } from './ground';
import { trimmedRound } from './wallPlants';
import { makeLand, type Land } from './land';
import { MeshMaker, type MeshData } from './meshData';
import { plantGrounds, type Planted, type Planting } from './planting';
import { ARBOUR } from '../props/plants';
import { heightAt } from '../terrain/heightfield';
import { forecourtCells } from './railings';
import { Storeys, type Grille } from './storeys';

/**
 * What the demo asks for: Ed's "near 6 floors and 4 paths, no symmetry" (register #12), with the grand architecture on by
 * default (Ed, 2026-12-26), without magic.
 */
export const DEMO_RECIPE: RecipeRequest = {
  floors: 6, pathsToTopRoom: 4, otherDestinationRooms: 8, symmetry: 'none', entrance: 'any',
  roomSizes: 'large', greatArches: 2, greatTowers: 2, stairwells: 1, descents: 1,
};

export interface Castle {
  plan: FloorPlan;
  dressed: DressedCastle;
  ground: CastleGround;
  planted: Planted | null;
  level: Level;
  start: Player;
}


/** Beside a river or a gorge, what keeps the player out of it ends under the castle's upper floors: 3 m. */
const LOW_BARRIER = 1.5;

/** Seeds tried, one after the other, before giving up. */
const SEEDS_TRIED = 40;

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

/** One walks through leaves and flowers, and wades. */
const NOT_SOLID: ReadonlySet<string> = new Set(['Ledge plants', 'Flowers', 'Water']);

/** Everything of the castle's that is solid: all there is to see of its stone, and what stands in its rooms. */
export const castleSolids = ({ rooms, outside, crown, lamps, furnishings, doors, railings, garden }: DressedCastle): THREE.BufferGeometry[] =>
  [...[...rooms.values(), ...outside].flat().filter(({ material }) => !NOT_SOLID.has(material)).map(geometryOf), crownStand(crown), ...lamps.flatMap(lampSolid), ...[...furnishings.pieces, ...doors.pieces, ...railings.pieces].flatMap(furnishingSolid), ...garden.pieces.flatMap(gardenSolid)];

/** A piece in the garden is met as a plain block round it, so that nobody is caught in a fountain's rim. Paths are walked on. */
function gardenSolid(piece: GardenPiece): THREE.BufferGeometry[] {
  const { model: { kind, width, height }, at: [x, y], facing, fall = 0 } = piece;
  if (kind === 'Garden path' || kind === 'Flower bed' || kind === 'Knot garden') return [];
  const put = (geometry: THREE.BufferGeometry) => geometry.rotateY(facing + Math.PI / 2).translate(x, -fall, -y);
  // One goes in under an arbour, between its sides.
  if (kind === 'Rose arbour') return [-1, 1].map((side) => put(new THREE.BoxGeometry(ARBOUR.post, height, ARBOUR.deep + ARBOUR.post).translate((side * (width - ARBOUR.post)) / 2, height / 2, 0)));
  const { from, to, radius } = groundOf(piece);
  const isLong = kind === 'Hedge' || kind === 'Stone bench';
  const block = isLong ? new THREE.BoxGeometry(Math.hypot(to[0] - from[0], to[1] - from[1]) + radius * 2, height, radius * 2)
    : kind === 'Statue' || kind === 'Pillar' || kind === 'Urn' || kind === 'Planter' ? new THREE.BoxGeometry(width, height, width) : new THREE.CylinderGeometry(width / 2, width / 2, height, 16);
  return [put(block.translate(0, height / 2, 0))];
}

function furnishingSolid({ at: [x, y, z], facing, block }: Furnishing): THREE.BufferGeometry[] {
  if (!block) return [];
  const { width, from, to, height } = block;
  return [new THREE.BoxGeometry(to - from, height, width).translate((from + to) / 2, height / 2, 0).rotateY(facing).translate(x, z, -y)];
}

/** In front of the gate, facing it. */
export function startBefore(plan: FloorPlan): Player {
  const { gate: { edge: [p, q], inward } } = plan;
  const [x, y] = [0, 1].map((axis) => (p[axis] + q[axis]) / 2 - inward[axis] * startOut(plan));
  return placePlayer(x, 0.05 - groundFall(plan, x, y), -y, Math.atan2(-inward[0], inward[1]));
}

/** The player looks this many places ahead at the start: 5 m. */
const AHEAD = 6;

/** On the road where it comes out of the wood, facing along it; or in front of a gate that has no road. */
function startOn(plan: FloorPlan, approach: Approach | null): Player {
  if (!approach) return startBefore(plan);
  const { at: [x, y], height } = approach.path[approach.start];
  // As far on as one looks at the road when walking.
  const { at: [gx, gy] } = approach.path[Math.max(0, approach.start - AHEAD)];
  return placePlayer(x, height + ROAD + 0.05, -y, Math.atan2(x - gx, gy - y));
}

/** So low down, the open sky counts for this much on level paving (`skyShade.ts`). */
const OPEN_SKY = 0.87;

/** The stone of the road, and of what stands in the plots beside it, as plain data. */
function approachStone(approach: Approach | null, pieces: readonly GardenPiece[] = []): MeshData[] {
  if (!approach) return [];
  const maker = new MeshMaker();
  buildApproach(maker, approach);
  buildGarden(pieces, () => maker, maker);
  const made = maker.finish();
  for (const { light } of made) for (let i = 3; i < light.length; i += 4) light[i] = Math.round(OPEN_SKY * 255);
  return made;
}

/** Plants the plots of the grounds, on the ground as it lies. */
function plantOn(plan: FloorPlan, { terrain, toPlan, grounds, approach }: CastleGround): Planted | null {
  if (!grounds) return null;
  const toMap = toPlan.clone().invert();
  const place = new THREE.Vector3();
  return plantGrounds({
    plan, grounds, approach, chance: chanceOf(plan.seed),
    heightAt(x, y) {
      place.set(x, 0, -y).applyMatrix4(toMap);
      place.y = heightAt(terrain.field, place.x, -place.z);
      return place.applyMatrix4(toPlan).y;
    },
  });
}

/** The land made for a castle: its ground, its road, how the player meets them, and where the player starts. */
export interface Outdoors { ground: CastleGround; approach: MeshData[]; planted: Planted | null; start: Player; level: PackedLevel }

export interface Planned { plan: FloorPlan; terrain?: Terrain }

export const terrainFor = (recipe: RecipeRequest, seed: number) => generateTerrain({ seed, siteKind: recipe.siteKind ?? DEFAULT_RECIPE.siteKind });

/** The plan of a castle. A wall that follows the edge of its site has to know the land first; any other does not. */
export function planFor(recipe: RecipeRequest, seed: number): Planned {
  let terrain: Terrain | undefined;
  const plan = firstPlan(recipe, seed, recipe.curtainWall !== 'irregular' ? {} : (own) => {
    terrain = terrainFor(recipe, own);
    return { edge: siteEdge(terrain, turnFor(terrain)) };
  });
  return { plan, terrain };
}

/** The castle's stone and all that is in it, and how the player meets it. */
export interface Stone { plan: FloorPlan; dressed: DressedCastle; level: PackedLevel }

export function buildStone(recipe: RecipeRequest, seed: number, { plan }: Planned = planFor(recipe, seed)): Stone {
  const dressed = dressCastle(plan);
  return { plan, dressed, level: packMeshLevel(castleSolids(dressed)) };
}

/** The land it stands on. It needs only the plan, which is quick to make again, so it can be made while the stone is. */
export function buildLand(recipe: RecipeRequest, seed: number, { plan, terrain }: Planned = planFor(recipe, seed)): Outdoors {
  const storeys = new Storeys(plan);
  const ground = layGround(terrain ?? terrainFor(recipe, plan.seed), plan, storeys, forecourtCells(storeys, chanceOf(plan.seed)));
  const outdoors = [groundGeometry(ground.terrain), barriers(boundsOf(ground, storeys), ground.terrain.site.channel && LOW_BARRIER), trunks(ground.terrain)].map((geometry) => geometry.applyMatrix4(ground.toPlan));
  const approach = approachStone(ground.approach);
  const planted = plantOn(plan, ground);
  // The player meets the pieces as plain blocks.
  if (planted) outdoors.push(...planted.hedges, ...planted.pieces.flatMap(gardenSolid));
  return { ground, approach, planted, start: startOn(plan, ground.approach), level: packMeshLevel([...outdoors, ...approach.map(geometryOf)]) };
}

/** What is met in either of two levels. */
export function bothLevels(one: Level, other: Level): Level {
  return {
    surfaceBelow(x, z, top, bottom) {
      const [a, b] = [one.surfaceBelow(x, z, top, bottom), other.surfaceBelow(x, z, top, bottom)];
      return a === undefined || (b !== undefined && b > a) ? b : a;
    },
    nearest(x, z, bottom, top, radius) {
      const [a, b] = [one.nearest(x, z, bottom, top, radius), other.nearest(x, z, bottom, top, radius)];
      return !a || (b && b.distance < a.distance) ? b : a;
    },
  };
}

export function createCastle(recipe: RecipeRequest, seed: number): Castle {
  const planned = planFor(recipe, seed);
  const [{ plan, dressed, level: stone }, { ground, planted, start, level: land }] = [buildStone(recipe, seed, planned), buildLand(recipe, seed, planned)];
  return { plan, dressed, ground, planted, level: bothLevels(openMeshLevel(stone), openMeshLevel(land)), start };
}

/** A castle's stone as plain data, which one thread can hand to another. */
export interface PackedStone {
  plan: FloorPlan;
  dressed: Omit<DressedCastle, 'plan' | 'storeys'>;
  cloths: CastleCloths;
  /** What its storeys were made with, besides the plan. They are quick to make again. */
  storeys: { raised: ReadonlyMap<string, number>; towers: readonly (readonly [number, string])[]; grilles: readonly Grille[] };
  level: PackedLevel;
}
/** The same before its level is worked out, which another thread can do. */
export type PackedShape = Omit<PackedStone, 'level'>;
export interface PackedLand { land: Land; turn: number; toPlan: number[]; approach: MeshData[]; planting: Planting | null; start: Player; grounds: PackedGrounds | null; level: PackedLevel }

/** The grounds, and the map of them that the ground is drawn with. */
export interface PackedGrounds extends Grounds { map: Uint8Array<ArrayBuffer> }

export const packShape = ({ plan, storeys, ...dressed }: DressedCastle): PackedShape => {
  const cloths = placeCloths({ plan, storeys, ...dressed });
  return { plan, dressed: { ...dressed, wallParts: trimmedRound(dressed.wallParts, cloths.hung) }, cloths, storeys: { raised: storeys.raised, towers: storeys.towers, grilles: storeys.grilles } };
};
export const packStone = ({ dressed, level }: Stone): PackedStone => ({ ...packShape(dressed), level });
export const packLand = ({ ground: { terrain, turn, toPlan, grounds }, approach, planted, start, level }: Outdoors): PackedLand => ({
  land: makeLand(terrain), turn, toPlan: toPlan.toArray(), approach, planting: planted && { meshes: planted.meshes, plots: planted.plots }, start, level,
  grounds: grounds && { ...grounds, map: groundsMap(grounds) },
});

/** What the page needs of a castle to draw it. */
export interface CastleShape {
  plan: FloorPlan;
  dressed: DressedCastle;
  cloths: CastleCloths;
  land: Land;
  turn: number;
  toPlan: THREE.Matrix4;
  /** The stone of the road up to the front gate, and where the player starts. */
  approach: MeshData[];
  /** What is planted in the grounds. */
  planting: Planting | null;
  start: Player;
  grounds: PackedGrounds | null;
}
/** And to walk in it. */
export interface OpenCastle extends CastleShape { level: Level }

export function openShape({ plan, dressed, cloths, storeys: { raised, towers, grilles } }: PackedShape, { land, turn, toPlan, approach, planting, start, grounds }: PackedLand): CastleShape {
  return { plan, dressed: { ...dressed, plan, storeys: new Storeys(plan, raised, towers, grilles) }, cloths, land, turn, toPlan: new THREE.Matrix4().fromArray(toPlan), approach, planting, start, grounds };
}
export const openToWalk = (shape: CastleShape, stone: PackedLevel, land: PackedLevel): OpenCastle =>
  ({ ...shape, level: bothLevels(openMeshLevel(stone), openMeshLevel(land)) });
export const openCastle = (stone: PackedStone, land: PackedLand): OpenCastle => openToWalk(openShape(stone, land), stone.level, land.level);
