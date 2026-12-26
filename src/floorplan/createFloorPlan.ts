import { readRecipe, routeSymmetry, type CastleRecipe, type RecipeRequest } from '../recipe/recipe';
import { createRng } from '../rng';
import { isMirror, MOTIONS, sectorPaths } from '../symmetry/symmetry';
import { SITE_RADIUS } from '../terrain/site';
import { createTopology } from '../topology/createTopology';
import type { Topology } from '../topology/topology';
import { SOLID, unfold, type Building } from './building';
import { findCrossings } from './crossings';
import { OutOfEffort, type Effort } from './corridors';
import { fillIn } from './fillIn';
import type { FloorPlan, Gate, Opening, Room, RoomKind, Route, Spot, Stair } from './floorPlan';
import { cellId, centreOf, cutsFor, imagesOf, makeLattice, sharedEdge, type Lattice } from './lattice';
import { CROWDED_PATHS, DeadEnd, hallHalfWidth, layOut, MANY_PATHS, type LayoutRequest } from './layOut';
import { ARM_HALF_WIDTH, layOutRound } from './layOutRound';
import { vary } from './vary';
import { makeWalls, NoWall, type Walls } from './walls';
import { raiseWings } from './wings';

/** The radii the generator is tested with. */
export const SMALLEST_FOOTPRINT = 22;
export const LARGEST_FOOTPRINT = 32;

const ATTEMPTS = 150;
/** After this many dead ends, the topology's rooms are kept small. */
const ROOMY_ATTEMPTS = 2;
const LONG_EDGE = 1 + Math.SQRT1_2;

/** Searches for a corridor that one castle may have before it is refused: about 4 seconds' worth on the build machine. */
const SEARCHES = 20_000;

/** Why a recipe that can be read still has no floor plan. Its message is for the person who asked. */
export class NoFloorPlan extends Error {}

/** The disc to stand in, and how many searches to spend, if not the usual. */
export interface FloorPlanOptions {
  radius?: number;
  searches?: number;
  /**
   * For an irregular curtain wall, how far the site reaches from its middle, in directions evenly spaced anticlockwise
   * from the plan's x axis: `siteEdge` measures it on a terrain. Without it, the wall follows an edge made up here.
   */
  edge?: readonly number[];
}

/**
 * Lays a castle out on the sketch grid. The same recipe, seed and options always give the same plan.
 *
 * It lays the castle out with random choices, and starts again with other choices if it reaches a dead end, or if no
 * route passes over another where one can. If it finds nothing in good time it refuses the castle (`NoFloorPlan`).
 */
export function createFloorPlan(request: RecipeRequest, seed: number, { radius = SITE_RADIUS, searches = SEARCHES, edge }: FloorPlanOptions = {}): FloorPlan {
  const reading = readRecipe(request);
  if (!reading.ok) throw new Error(reading.refusals.join(' '));
  if (!(radius >= SMALLEST_FOOTPRINT && radius <= LARGEST_FOOTPRINT)) {
    throw new Error(`The footprint’s radius must be from ${SMALLEST_FOOTPRINT} to ${LARGEST_FOOTPRINT} units. This one is ${radius}.`);
  }
  const topology = createTopology(reading.recipe, seed);
  const effort = { left: searches };
  try {
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const plan = tryFloorPlan(reading.recipe, topology, seed, { radius, edge }, attempt, effort);
      if (plan && (!canCross(reading.recipe) || findCrossings(plan).length > 0)) return plan;
    }
  } catch (error) {
    if (!(error instanceof OutOfEffort)) throw error;
  }
  throw new NoFloorPlan(`No floor plan was found for this recipe with seed ${seed}. Try another seed, or fewer paths or other destination rooms.`);
}

/**
 * Whether one route can pass over another. It takes two routes and a floor between the first and the last. A route
 * that crosses a mirror line meets its own image there, so each keeps to its own side of every line. There must then be
 * two in the same part of the castle, not counting one along the line. With turns alone there are no such lines, and a
 * route can pass over its own image.
 */
export function canCross(recipe: CastleRecipe): boolean {
  const { pathsToTopRoom: paths, floors } = recipe;
  const symmetry = routeSymmetry(recipe);
  if (floors < 3) return false;
  if (symmetry === 'mirror') return paths >= 4;
  return MOTIONS[symmetry].some(isMirror) ? sectorPaths(symmetry, paths)!.free >= 2 : paths >= 2;
}

/** One attempt, or null at a dead end. */
export function tryFloorPlan(recipe: CastleRecipe, topology: Topology, seed: number, { radius = SITE_RADIUS, edge }: Pick<FloorPlanOptions, 'radius' | 'edge'>, attempt: number, effort: Effort = { left: Infinity }): FloorPlan | null {
  const rng = createRng(seed * 7919 + attempt * 104729 + 1);
  const lattice = makeLattice(Math.ceil(radius / LONG_EDGE) + 1);
  const { symmetry, symmetryDegree: degree, curtainWall: shape, floors } = recipe;
  const isRound = topology.round !== undefined;
  const motions = MOTIONS[symmetry];
  const isEightfold = symmetry === 'eightfold';
  const hasFreeWings = symmetry !== 'none' && (degree === 'routes' || degree === 'core');
  try {
    const walls = makeWalls({
      // An eightfold wall has mirrors as well, which the turned castle inside it does not.
      shape, motions: isEightfold ? MOTIONS.fourMirrors : motions, isEightfold, isRound, radius, floors, edge,
      hasFreeWings: symmetry !== 'none' && degree === 'core',
      hallHalfWidth: isRound ? ARM_HALF_WIDTH : hallHalfWidth(topology.paths.length),
      // Many routes need more ways out of the hall.
      hallPastRing: topology.paths.length >= CROWDED_PATHS ? 3 : 2,
      baileyWidth: topology.paths.length >= MANY_PATHS ? 1 : 2,
    }, lattice, rng);
    const request: LayoutRequest = { topology, lattice, walls, hasFreeWings, cramped: attempt >= ROOMY_ATTEMPTS, effort, rng };
    const layout = isRound ? layOutRound(request, symmetry) : layOut(request);
    let { building } = layout;
    const topRoom = () => building.rooms.find(({ kind }) => kind === 'topRoom')!.cells;
    const isHalf = topology.mirror !== null;
    const fillWhole = () => {
      fillIn(building, { topRoom: topRoom(), isHalf: building === layout.building && isHalf }, rng);
      if (isHalf && building === layout.building) building = unfold(building, walls, topology.mirror!);
    };
    /** What is to be the same on every side: not where the wall itself differs. */
    let core = new Set<number>();
    if (hasFreeWings) {
      if (isHalf) building = unfold(building, walls, topology.mirror!);
      if (degree === 'core') core = new Set([...layout.core].filter((cell) => walls.inside[cell] === 1 && building.blocked[cell] === 0));
      if (degree === 'core') fillIn(building, { topRoom: topRoom(), within: core }, rng);
      building.endSymmetry();
      building.blocked.fill(0);
      raiseWings(building, walls, core, rng);
    }
    fillWhole();
    const isSymmetric = symmetry !== 'none' && degree !== 'outline';
    if (isSymmetric && degree === 'nearly') vary(building, motions, rng);
    if (isSymmetric && degree !== 'routes') checkSymmetry(building, motions, degree === 'core' ? [...core] : range(lattice.count));
    return new Writer(recipe, topology, seed, radius, lattice, walls, building, layout.crown, [...core]).write();
  } catch (error) {
    if (error instanceof DeadEnd || error instanceof NoWall) return null;
    throw error;
  }
}

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/** Makes sure that each of these cells has the same kind of thing on it as its images do, on every floor. */
function checkSymmetry(building: Building, motions: (typeof MOTIONS)[keyof typeof MOTIONS], cells: readonly number[]) {
  const images = motions.slice(1).map((motion) => imagesOf(building.lattice, motion));
  for (const owners of building.owner.slice(1)) {
    const kindOn = (cell: number) => (owners[cell] < 0 ? owners[cell] : building.rooms[owners[cell]].kind);
    if (cells.some((cell) => images.some((image) => kindOn(cell) !== kindOn(image[cell])))) throw new DeadEnd('a wing has spoilt the symmetry of the core');
  }
}

const OPEN_KINDS: ReadonlySet<RoomKind> = new Set(['courtyard', 'wallWalk', 'bridge']);
const PASSAGES: ReadonlySet<RoomKind> = new Set(['corridor', 'bridge', 'wallWalk']);

/** Writes a finished building out as a floor plan. */
class Writer {
  constructor(
    private readonly recipe: CastleRecipe,
    private readonly topology: Topology,
    private readonly seed: number,
    private readonly radius: number,
    private readonly lattice: Lattice,
    private readonly walls: Walls,
    private readonly building: Building,
    private readonly crown: number,
    private readonly core: readonly number[],
  ) {}

  write(): FloorPlan {
    const { building, lattice, recipe: { symmetry, symmetryDegree }, crown } = this;
    const { octagons } = building;
    const id = (cell: number) => cellId(lattice, cell);
    const counts = new Map<RoomKind, number>();
    const rooms: Room[] = [];
    /** Each draft room's id. */
    const names = building.rooms.map(({ kind, floor, floorsHigh, cells, place, connection }): string => {
      if (cells.length === 0) return '';
      counts.set(kind, (counts.get(kind) ?? 0) + 1);
      const name = `${kind}-${counts.get(kind)}`;
      rooms.push({ id: name, kind, floor, floorsHigh, openToSky: OPEN_KINDS.has(kind), cells: cells.map(id), place, connection });
      return name;
    });

    const openings: Opening[] = building.openings.map(({ floor, one, other }) => {
      const [a, b] = [building.owner[floor][one], building.owner[floor][other]];
      const kind = a === b ? 'open' as const
        : PASSAGES.has(building.rooms[a].kind) && PASSAGES.has(building.rooms[b].kind) ? 'arcade' as const : 'doorway' as const;
      return { floor, kind, between: [id(one), id(other)], edge: sharedEdge(lattice, octagons, one, other)! };
    });

    const stairs: Stair[] = building.stairs.map(({ kind, room, floor, cell }) =>
      ({ kind, room: names[room], bottom: { floor, cell: id(cell) }, top: { floor: floor + 1, cell: id(cell) } }));

    const cuts = cutsFor(lattice, octagons, this.radius);
    const floors = range(building.floors).map((i) => ({
      floor: i + 1,
      cuts,
      solid: range(lattice.count).filter((cell) => building.owner[i + 1][cell] === SOLID).map(id),
    }));

    const gates = this.walls.gates.map((cell): Gate => {
      // The gate is in the side that faces away from the castle's middle.
      const [a, b] = [lattice.a(cell), lattice.b(cell)];
      const [[x, y], outside] = [centreOf(lattice, cell), lattice.at(a + Math.sign(a), b + Math.sign(b))];
      return { floor: 1, cell: id(cell), edge: sharedEdge(lattice, octagons, cell, outside)!, inward: [-x / Math.hypot(x, y), -y / Math.hypot(x, y)] };
    });
    const plan = {
      recipe: this.recipe,
      seed: this.seed,
      footprint: { radius: this.radius },
      floors,
      rooms,
      openings,
      stairs,
      gate: gates[0],
      gates,
      crown: { floor: building.floors, cell: id(crown), at: centreOf(lattice, crown) },
      mirrored: symmetry === 'mirror' && symmetryDegree === 'full',
      core: this.core.map(id),
    };
    return { ...plan, routes: this.findRoutes(plan) };
  }

  /** Follows each of the topology's paths through its own rooms, corridors and stairs, by the shortest walk. */
  private findRoutes({ rooms, openings, stairs, gate, crown }: Omit<FloorPlan, 'routes'>): Route[] {
    const key = ({ floor, cell }: Spot) => `${floor}/${cell}`;
    const ways = new Map<string, Spot[]>();
    const join = (one: Spot, other: Spot) => {
      for (const [from, to] of [[one, other], [other, one]]) ways.set(key(from), [...(ways.get(key(from)) ?? []), to]);
    };
    for (const { floor, between: [one, other] } of openings) join({ floor, cell: one }, { floor, cell: other });
    for (const { bottom, top } of stairs) join(bottom, top);
    return this.topology.paths.map((path) => {
      const steps = new Set(path.slice(1).flatMap((to, i) => [`${path[i]} ${to}`, `${to} ${path[i]}`]));
      const own = new Set(rooms
        .filter(({ place, connection }) => (place !== null && path.includes(place)) || (connection !== null && steps.has(`${connection.from} ${connection.to}`)))
        .flatMap(({ floor, floorsHigh, cells }) => cells.flatMap((cell) => Array.from({ length: floorsHigh }, (_, i) => key({ floor: floor + i, cell })))));
      const cameFrom = new Map<string, Spot | null>([[key(gate), null]]);
      const queue: Spot[] = [{ floor: gate.floor, cell: gate.cell }];
      for (const here of queue) {
        for (const next of ways.get(key(here)) ?? []) {
          if (!own.has(key(next)) || cameFrom.has(key(next))) continue;
          cameFrom.set(key(next), here);
          queue.push(next);
        }
      }
      if (!cameFrom.has(key(crown))) throw new Error(`The way along the path ${path.join(' – ')} is broken.`);
      const route: Route = [];
      for (let at: Spot | null = { floor: crown.floor, cell: crown.cell }; at; at = cameFrom.get(key(at))!) route.push(at);
      return route.reverse();
    });
  }
}
