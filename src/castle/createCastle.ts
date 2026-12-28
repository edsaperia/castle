// A whole castle to walk in, from a recipe and a seed: its plan, its stone, its land, and where the player starts.
import { burnsLowIn } from './shutUp';
import { inTheDark } from './sleepers';
import { createSnuffed, type Snuffed } from './snuffed';
import { createRopes, type Ropes } from '../ropes/ropes';
import * as THREE from 'three';
import { siteEdge } from '../floorplan/siteEdge';
import { createFloorPlan, NoFloorPlan, type FloorPlanOptions } from '../floorplan/createFloorPlan';
import type { FloorPlan } from '../floorplan/floorPlan';
import { HEIST } from '../heist/measures';
import { ENOUGH, walksIn } from '../heist/shortWalks';
import { heistRecipe } from '../heist/writeAsk';
import type { Level } from '../player/level';
import { bothLevels } from './bothLevels';
import { piecesOf, withLeaves, withPieces } from './pieceLevel';
import { castleSolids, geometryOf } from './solids';
import { createGreatDoors, greatDoorsOf, type GreatDoors } from './greatDoors';
import { openStrongroom, type Strongroom } from './strongroom';
import { withShutWays, type ShutWay } from './shutWays';
import { withWetCellar } from './wetCellar';
import { withCarriers } from './carriers';
import { carriersIn } from './machines/lift';
import { withGateWorks } from './machines/gateWorks';
import { openMeshLevel, packMeshLevel, type PackedLevel } from '../player/meshLevel';
import { placePlayer, type Player } from '../player/movement';
import { DEFAULT_RECIPE, type RecipeRequest } from '../recipe/recipe';
import { groundGeometry } from '../render/terrainView';
import { generateTerrain, type Terrain } from '../terrain/terrain';
import { barriers, trunks } from '../walk/practiceGround';
import { chanceOf } from './chance';
import { LEAST_FLOORS } from './climbWindow';
import { climbOf, dressCastle, storeysOf, type DressedCastle } from './dressCastle';
import { askedMachines } from './drawnBridges';
import { makersOf } from './machines/makers';
import type { MadeOnLand } from './feature';
import { FEATURES, madeBy } from './features';
import type { Approach } from './approach';
import { entrancesOf, groundFall, outOfFrame, startOut } from './entrances';
import { ROAD } from './entranceStone';
import { groundsMap, lessMown, type Grounds } from './grounds';
import { boundsOf, layGround, turnFor, type CastleGround } from './ground';
import { makeLand, type Land } from './land';
import { ballOf, MeshMaker, placed, shareCorners, type MeshData } from './meshData';
import { openDungeon, withDungeonWays, type Dungeon } from './dungeon';
import { landWithout, pitsMap, pitsOf } from './pits';
import { isFelledFor, lawnLeft } from './secretPassage';
import { Storeys, type Grille } from './storeys';
import { watersIn, type Waters } from './waters';

export { bothLevels, castleSolids, geometryOf };

/**
 * A grand castle without symmetry or magic, which the tests and the fault hunter keep as a fixed example. It was the
 * page's own until 2026-12-27; that is now `PAGE_RECIPE` (`wish.ts`), whose symmetry and wall each seed chooses.
 */
export const DEMO_RECIPE: RecipeRequest = {
  floors: 6, pathsToTopRoom: 4, otherDestinationRooms: 8, symmetry: 'none', entrance: 'any',
  roomSizes: 'large', greatArches: 2, greatTowers: 2, stairwells: 1, descents: 1, walkways: 'some', cloisters: 1, buttresses: 'some', floorsBelow: 1,
};

export interface Castle {
  plan: FloorPlan;
  dressed: DressedCastle;
  ground: CastleGround;
  /** What features have on its land. */
  onLand: MadeOnLand;
  /** Its dungeon, with what of it stands open. */
  dungeon?: Dungeon;
  level: Level;
  start: Player;
}

/** Beside a river or a gorge, what keeps the player out of it ends under the castle's upper floors: 3 m. */
const LOW_BARRIER = 1.5;

/** Seeds tried, one after the other, before giving up. */
const SEEDS_TRIED = 40;

/** What a castle is asked for: the same for every seed, or, for a heist, its own for each. */
type RecipeFor = RecipeRequest | ((seed: number) => RecipeRequest);

/** The plan for a seed, or for the first one after it that has a plan. The recipe and the options can differ from seed to seed. */
export function firstPlan(recipe: RecipeFor, seed: number, options: FloorPlanOptions | ((seed: number) => FloorPlanOptions) = {}): FloorPlan {
  for (let next = seed; ; next++) {
    try {
      return createFloorPlan(typeof recipe === 'function' ? recipe(next) : recipe, next, typeof options === 'function' ? options(next) : options);
    } catch (error) {
      if (!(error instanceof NoFloorPlan) || next >= seed + SEEDS_TRIED - 1) throw error;
    }
  }
}

/** The least garden, in cells, that a fountain stands in the middle of: wanted where Mouse has it to stop (`heistRecipe`). */
const FOUNTAIN_CELLS = 4;
const hasFountainsRoom = ({ machine, grandFeature, crossings }: RecipeRequest, { cloisters: [own], rooms }: FloorPlan): boolean =>
  machine !== 'waterworks' || grandFeature !== 'cloister' || Boolean(crossings) || (own !== undefined && rooms.find(({ id }) => id === own.garth)!.cells.length >= FOUNTAIN_CELLS);

/** How many more times it is laid out then. */
const LAID_AGAIN = 2;

/**
 * The plan of a castle built round the heist of its seed, or of the first seed after it whose castle has rooms enough for
 * most of its heist, and a window high in a tall wall for the climb it opens with. A small castle may never have, unless it
 * asks for a tower to climb. One whose heist has its waterworks has a garden large enough for the fountain, too. One that
 * will not do is laid out again first, with other choices, if only a bridge's piers stand before its window, or if its wall
 * follows its land: that takes far less time than another land does.
 */
export function firstHeistPlan(recipe: RecipeRequest, seed: number, options: FloorPlanOptions | ((seed: number) => FloorPlanOptions) = {}): FloorPlan {
  const first = nextHeistPlan(recipe, seed, options);
  const castles = recipe.shortWalks ?? 0;
  if (castles <= 1) return first;
  // With its walks to be short, the best of a few, unless one of them is good enough at once.
  let best = { plan: first, cost: walksIn(first).cost };
  for (let next = first.seed + 1, looked = 1; looked < castles && best.cost > ENOUGH; looked++) {
    const plan = nextHeistPlan(recipe, next, options);
    const { cost } = walksIn(plan);
    if (cost < best.cost) best = { plan, cost };
    next = plan.seed + 1;
  }
  return best.plan;
}

function nextHeistPlan(recipe: RecipeRequest, seed: number, options: FloorPlanOptions | ((seed: number) => FloorPlanOptions)): FloorPlan {
  const lookAt = (plan: FloorPlan) => {
    const beats = plan.critical!.stops.filter(({ asked }) => !asked.wayIn);
    const hasJail = !recipe.frees || beats.some(({ asked, given }) => given && asked.purpose === 'dungeon');
    if (!hasJail || beats.filter(({ given }) => given).length < beats.length * HEIST.leastGiven) return { hasJail, has: 'too little' } as const;
    if (!hasFountainsRoom(recipe, plan)) return { hasJail, has: 'no garden' } as const;
    // A tower built for the climb always has its window, which spares dressing the castle to find out.
    if (plan.climbingTower || (plan.floors.length < LEAST_FLOORS && (recipe.climbingTower ?? 'none') === 'none')) return { hasJail, has: 'all' } as const;
    const { climbTo, isClimbBehindPiers } = plan.floors.length < LEAST_FLOORS ? { climbTo: undefined, isClimbBehindPiers: false } : climbOf(plan);
    return { hasJail, has: climbTo ? 'all' : isClimbBehindPiers ? 'piers' : 'no window' } as const;
  };
  let spare: FloorPlan | undefined;
  for (let next = seed, tried = 1; ; tried++) {
    const plan = firstPlan((own) => heistRecipe(recipe, own), next, options);
    const { hasJail, has } = lookAt(plan);
    if (has === 'all') return plan;
    if (has === 'piers' || recipe.curtainWall === 'irregular') {
      const own = typeof options === 'function' ? options(plan.seed) : options;
      for (let again = 1; again <= LAID_AGAIN; again++) {
        try {
          const other = createFloorPlan(heistRecipe(recipe, plan.seed), plan.seed, { ...own, again });
          if (lookAt(other).has === 'all') return other;
        } catch (error) {
          if (!(error instanceof NoFloorPlan)) throw error;
        }
      }
    }
    if (has !== 'too little') spare ??= plan;
    // A friend who cannot be sprung is worse than few beats, or no window: for a jail it goes on looking.
    if (tried >= HEIST.castlesTried && (spare || hasJail) || tried >= HEIST.jailsTried) return spare ?? plan;
    next = plan.seed + 1;
  }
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

/** The stone that features have on the land, as plain data: all that is seen, or only what the player meets as it is. */
function stoneOnLand(made: MadeOnLand, isAll: boolean): MeshData[] {
  const maker = new MeshMaker();
  for (const one of FEATURES) {
    one.land?.stone?.(maker, madeBy(made, one));
    if (isAll) one.land?.shapes?.(maker, madeBy(made, one));
  }
  const stone = placed(maker.finish()).map((mesh) => ({ ...mesh, ball: ballOf(mesh.positions) }));
  const skies = FEATURES.flatMap(({ land, name }) => (land?.skyAt && (made as unknown as Record<string, unknown>)[name] ? [(x: number, y: number, z: number) => land.skyAt!((made as unknown as Record<string, unknown>)[name] as never, x, y, z)] : []));
  for (const { light, positions } of stone) for (let i = 0; i * 4 < light.length; i++) {
    let share: number | undefined;
    for (const skyAt of skies) share ??= skyAt(positions[i * 3], -positions[i * 3 + 2], positions[i * 3 + 1]);
    light[i * 4 + 3] = Math.round((share ?? OPEN_SKY) * 255);
  }
  return stone;
}

/** The land made for a castle: its ground, what features have on it and their stone, how the player meets them, and where the player starts. */
export interface Outdoors { ground: CastleGround; onLand: MadeOnLand; stone: MeshData[]; start: Player; level: PackedLevel; /** Where the land has holes, for drawing it (`pits.ts`). */ pits: Uint8Array<ArrayBuffer> | null }

export interface Planned { plan: FloorPlan; terrain?: Terrain;
  /** The castle dressed already, where planning it had to see what it would have: then it need not be dressed again. */
  dressed?: DressedCastle }

export const terrainFor = (recipe: RecipeRequest, seed: number) => generateTerrain({ seed, siteKind: recipe.siteKind ?? DEFAULT_RECIPE.siteKind, isSiteGreen: recipe.ground === 'green' });

/**
 * The plan of a castle, or, for a heist, of one built round the heist of its seed. A wall that follows the edge of its
 * site has to know the land first; any other does not.
 *
 * A castle's own machine comes before the high bridge on Fox's way, and before its crossing (#350): a heist's castle that
 * has fewer machines than it asks for is planned again without its bridge, and then without its crossings, and is so if that has more.
 */
export function planFor(recipe: RecipeRequest, seed: number, isHeist = false): Planned {
  const steps = planSteps(recipe, seed, isHeist);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/** `planFor` a step at a time, for what has its own time for each, such as a test's hooks. Between them it gives the castle as it was planned first, with all it asks for. */
export function* planSteps(recipe: RecipeRequest, seed: number, isHeist = false): Generator<Planned, Planned> {
  const own = planOnly(recipe, seed, isHeist);
  // What is given up for a machine that the castle has no place for, one after the other.
  const lesser: RecipeRequest[] = [...((recipe.highBridges ?? 0) > 0 ? [{ highBridges: 0 }] : []), ...((recipe.crossings ?? 0) > 0 ? [{ highBridges: 0, crossings: 0 }] : [])];
  if (!isHeist || !lesser.length || (recipe.machine ?? 'none') === 'none') return own;
  yield own;
  const makers = makersOf(recipe.machine!);
  // Told from the plan where each of them can be, which spares dressing it; else from the castle dressed.
  const canTell = makers.every(({ canBe }) => canBe);
  const machinesOf = (plan: FloorPlan): { count: number; dressed?: DressedCastle } => {
    if (canTell) {
      const storeys = storeysOf(plan);
      return { count: makers.filter(({ canBe }) => canBe!(storeys)).length };
    }
    const dressed = dressCastle(plan);
    return { count: askedMachines(dressed).length, dressed };
  };
  let best = { made: own, ...machinesOf(own.plan) };
  for (const less of lesser) {
    if (best.count >= makers.length) break;
    yield own;
    const made = planOnly({ ...recipe, ...less }, seed, isHeist);
    yield own;
    const other = machinesOf(made.plan);
    if (other.count > best.count) best = { made, ...other };
  }
  return { ...best.made, dressed: best.dressed };
}

function planOnly(recipe: RecipeRequest, seed: number, isHeist: boolean): Planned {
  let terrain: Terrain | undefined;
  let landOf: number | undefined;
  const digLast = isHeist ? withWetCellar : undefined;
  const plan = (isHeist ? firstHeistPlan : firstPlan)(recipe, seed, recipe.curtainWall !== 'irregular' ? { digLast } : (own) => {
    if (own !== landOf) [terrain, landOf] = [terrainFor(recipe, own), own];
    return { edge: siteEdge(terrain!, turnFor(terrain!)), digLast };
  });
  return { plan, terrain };
}

/** The castle's stone and all that is in it, and how the player meets it. */
export interface Stone { plan: FloorPlan; dressed: DressedCastle; level: PackedLevel }

export function buildStone(recipe: RecipeRequest, seed: number, { plan, dressed: made }: Planned = planFor(recipe, seed)): Stone {
  const dressed = made ?? dressCastle(plan);
  return { plan, dressed, level: packMeshLevel(castleSolids(dressed)) };
}

/** The land it stands on. It needs only the plan, which is quick to make again, so it can be made while the stone is. */
export function buildLand(recipe: RecipeRequest, seed: number, { plan, terrain }: Planned = planFor(recipe, seed)): Outdoors {
  const storeys = new Storeys(plan);
  const chance = chanceOf(plan.seed);
  const ground = layGround(terrain ?? terrainFor(recipe, plan.seed), plan, storeys, FEATURES.flatMap(({ land }) => land?.level?.({ plan, storeys, chance }) ?? []));
  const onLand = Object.fromEntries(FEATURES.flatMap(({ name, land }) => (land?.make ? [[name, land.make({ plan, storeys, chance, ground })]] : []))) as unknown as MadeOnLand;
  // Trees make way for the secret passage's mouth, and nobody mows the grass that hides it.
  const passage = onLand['secret passage'];
  if (passage && passage.mouth !== 'fallen') {
    const at = new THREE.Vector3();
    const { trees } = ground.terrain;
    ground.terrain = { ...ground.terrain, trees: trees.filter(({ x, y }) => { at.set(x, 0, -y).applyMatrix4(ground.toPlan); return !isFelledFor(passage, at.x, -at.z); }) };
    const [front] = entrancesOf(plan);
    if (ground.grounds) ground.grounds = lessMown(ground.grounds, (u, v) => lawnLeft(passage, ...(outOfFrame(front, u, v) as [number, number])));
  }
  const [land, ...others] = [groundGeometry(ground.terrain), barriers(boundsOf(ground, storeys), ground.terrain.site.channel && LOW_BARRIER), trunks(ground.terrain)].map((geometry) => geometry.applyMatrix4(ground.toPlan));
  const pits = [...pitsOf(storeys), ...FEATURES.flatMap((one) => one.land?.pits?.(madeBy(onLand, one)) ?? [])];
  const outdoors = [landWithout(land, pits), ...others];
  const [stone, met] = [stoneOnLand(onLand, true), stoneOnLand(onLand, false)];
  const solids = FEATURES.flatMap((one) => one.land?.solids?.(madeBy(onLand, one)) ?? []);
  return { ground, onLand, stone, pits: pitsMap(pits), start: startOn(plan, ground.approach), level: packMeshLevel([...outdoors, ...met.map(geometryOf), ...solids]) };
}

export function createCastle(recipe: RecipeRequest, seed: number): Castle {
  const planned = planFor(recipe, seed);
  const [{ plan, dressed, level: stone }, { ground, onLand, start, level: land }] = [buildStone(recipe, seed, planned), buildLand(recipe, seed, planned)];
  const dungeon = openDungeon(dressed.dungeon?.places);
  return { plan, dressed, ground, onLand, dungeon, level: withDungeonWays(withPieces(bothLevels(openMeshLevel(stone), openMeshLevel(land)), piecesOf(dressed)), dressed.dungeon?.places, dungeon), start };
}

/** A castle's stone as plain data, which one thread can hand to another. */
export interface PackedStone {
  plan: FloorPlan;
  dressed: Omit<DressedCastle, 'plan' | 'storeys'>;
  /** What its storeys were made with, besides the plan. They are quick to make again. */
  storeys: { raised: ReadonlyMap<string, number>; towers: readonly (readonly [number, string])[]; grilles: readonly Grille[] };
  level: PackedLevel;
}
/** The same before its level is worked out, which another thread can do. */
export type PackedShape = Omit<PackedStone, 'level'>;
export interface PackedLand { land: Land; turn: number; toPlan: number[]; onLand: MadeOnLand; stone: MeshData[]; start: Player; grounds: PackedGrounds | null; waters: Waters; pits: Uint8Array<ArrayBuffer> | null; level: PackedLevel }

/** The grounds, and the map of them that the ground is drawn with. */
export interface PackedGrounds extends Grounds { map: Uint8Array<ArrayBuffer> }

/** All of the stone with its corners in one array for each material. */
function inSharedArrays({ rooms, outside }: Pick<DressedCastle, 'rooms' | 'outside'>): Pick<DressedCastle, 'rooms' | 'outside'> {
  const shared = shareCorners([...[...rooms.values()].flat(), ...outside.flat()])[Symbol.iterator]();
  const next = () => shared.next().value!;
  return { rooms: new Map([...rooms].map(([id, meshes]) => [id, meshes.map(next)])), outside: outside.map((meshes) => meshes.map(next)) };
}

export const packShape = ({ plan, storeys, ...dressed }: DressedCastle): PackedShape =>
  ({ plan, dressed: { ...dressed, ...inSharedArrays(dressed) }, storeys: { raised: storeys.raised, towers: storeys.towers, grilles: storeys.grilles } });
export const packStone = ({ dressed, level }: Stone): PackedStone => ({ ...packShape(dressed), level });
export const packLand = ({ ground: { terrain, turn, toPlan, grounds }, onLand, stone, start, level, pits }: Outdoors): PackedLand => ({
  land: makeLand(terrain, toPlan.elements), turn, toPlan: toPlan.toArray(), onLand, stone, start, level, pits,
  grounds: grounds && { ...grounds, map: groundsMap(grounds) }, waters: watersIn(terrain, toPlan),
});

/** What the page needs of a castle to draw it. */
export interface CastleShape {
  plan: FloorPlan;
  dressed: DressedCastle;
  land: Land;
  turn: number;
  toPlan: THREE.Matrix4;
  /** What features have on the land, and their stone there. */
  onLand: MadeOnLand;
  stoneOnLand: MeshData[];
  start: Player;
  grounds: PackedGrounds | null;
  /** Where there is water near by. */
  waters: Waters;
  pits: Uint8Array<ArrayBuffer> | null;
  /** Its dungeon, with what of it stands open. */
  dungeon?: Dungeon;
  /** Which of its candles have been put out. */
  snuffed: Snuffed;
  /** The ropes that somebody has left in it. */
  ropes: Ropes;
}
/** And to walk in it. */
export interface OpenCastle extends CastleShape {
  level: Level;
  /** The ways that are shut now, which nobody goes through. Whoever shuts one adds it, and takes it out again. */
  shut: Set<ShutWay>;
  /** Its gates' great doors, open until somebody shuts them for the night. */
  greatDoors: GreatDoors;
  /** Its strongroom, with how far open its door is. */
  strongroom?: Strongroom;
}

/** The fires on its hearths, which burn on when their room is put out. */
export const firesOf = ({ lamps, furnishings }: Pick<DressedCastle, 'lamps' | 'furnishings'>) => [...lamps.filter(({ kind }) => kind === 'Fireplace'), ...furnishings.fires];

export function openShape({ plan, dressed, storeys: { raised, towers, grilles } }: PackedShape, { land, turn, toPlan, onLand, stone, start, grounds, waters, pits }: PackedLand): CastleShape {
  return { plan, dressed: { ...dressed, plan, storeys: new Storeys(plan, raised, towers, grilles) }, land, turn, toPlan: new THREE.Matrix4().fromArray(toPlan), onLand, stoneOnLand: stone, start, grounds, waters, pits, dungeon: openDungeon(dressed.dungeon?.places), snuffed: createSnuffed([...firesOf(dressed), ...dressed.sleepers.asleep.flatMap(({ room, nightLight }) => (nightLight ? [{ room, light: nightLight, isNightLight: true as const }] : []))], new Set(inTheDark(dressed.sleepers.asleep).map(({ room }) => room)), burnsLowIn({ ...dressed, storeys: new Storeys(plan, raised, towers, grilles) })), ropes: createRopes() };
}
export function openToWalk(shape: CastleShape, stone: PackedLevel, land: PackedLevel): OpenCastle {
  const shut = new Set<ShutWay>();
  return { ...shape, shut, greatDoors: createGreatDoors(greatDoorsOf(shape.dressed), shut), strongroom: openStrongroom(shape, shut), level: withCarriers(withShutWays(withGateWorks(withDungeonWays(withPieces(withLeaves(bothLevels(openMeshLevel(stone), openMeshLevel(land)), shape.dressed), piecesOf(shape.dressed)), shape.dressed.dungeon?.places, shape.dungeon), shape.dressed, shape.plan), shut), carriersIn(shape.dressed)) };
}
export const openCastle = (stone: PackedStone, land: PackedLand): OpenCastle => openToWalk(openShape(stone, land), stone.level, land.level);
