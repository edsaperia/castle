import { carriedCells, CHANNEL_ANGLE, CHANNEL_REACH, channelFor, joined, piersInChannel, type ChannelPlan } from './channel';
import { answerCritical } from './criticalAnswer';
import { floorsFor } from '../topology/criticalStops';
import { withWaysIn, type CriticalRoute, type CriticalStop, type StopPurpose } from '../recipe/criticalRoute';
import { readRecipe, routeSymmetry, type CastleRecipe, type RecipeRequest } from '../recipe/recipe';
import { createRng } from '../rng';
import { isMirror, MOTIONS, sectorPaths } from '../symmetry/symmetry';
import { createTopology } from '../topology/createTopology';
import { imagesOfPlace, type Topology, overlooks } from '../topology/topology';
import { AIR, SOLID, unfold, type Building } from './building';
import { withClimbingTower } from './climbingTower';
import { findCrossings } from './crossings';
import { OutOfEffort, type Effort } from './corridors';
import { fillIn } from './fillIn';
import { NoSpace, LONGEST_BAY, eightCorners, isInEightSided } from './grand';
import type { Air, Channel, FloorPlan, Gate, GreatArch, Passage, Pier, ScaledShape, Opening, Room, RoomKind, Route, Spot, Stair } from './floorPlan';
import { cellId, centreOf, cutsFor, imagesOf, makeLattice, sharedEdge, type Lattice } from './lattice';
import { CROWDED_PATHS, DeadEnd, hallHalfWidth, layOut, MANY_PATHS, TALL_STOPS, type LayoutRequest } from './layOut';
import { ARM_HALF_WIDTH, layOutRound } from './layOutRound';
import { CLOSET, layRoomsOnRoutes } from './routeRooms';
import { withDungeon } from './dungeon';
import { withStrongroom } from './strongroom';
import { digUnderground } from './underground';
import { vary } from './vary';
import { withPassages } from './passages';
import { withWalledUp } from './walledUp';
import { addWalkways } from './walkways';
import { makeWalls, NoWall, type Walls } from './walls';
import { raiseWings } from './wings';

/** The radii the generator is tested with: as a recipe's `size`. */
export const SMALLEST_FOOTPRINT = 14;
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
  /** Instead of the recipe's own size. */
  radius?: number;
  searches?: number;
  /**
   * For an irregular curtain wall, how far the site reaches from its middle, in directions evenly spaced anticlockwise
   * from the plan's x axis: `siteEdge` measures it on a terrain. Without it, the wall follows an edge made up here.
   */
  edge?: readonly number[];
  /** For a castle round a critical route, how many times it has been laid out before and would not do: other choices are made then, on the same site. */
  again?: number;
  /** Routes, by number, that are to stay just as they are laid: nothing dug below the ground moves or cuts them (`underground.ts`). */
  keptRoutes?: readonly number[];
  /** For a castle round a critical route, what is dug under it last of all, once all the rest of it stands: Bearbridge's vault (`src/castle/wetCellar.ts`). Whatever way goes there is found then. */
  digLast?: (plan: FloorPlan) => FloorPlan;
}

/**
 * Lays a castle out on the sketch grid. The same recipe, seed and options always give the same plan.
 *
 * It lays the castle out with random choices, and starts again with other choices if it reaches a dead end, or if no
 * route passes over another where one can. If it finds nothing in good time it refuses the castle (`NoFloorPlan`).
 */
export function createFloorPlan(request: RecipeRequest, seed: number, { radius: asked, searches = SEARCHES, edge, keptRoutes, digLast, again = 0 }: FloorPlanOptions = {}): FloorPlan {
  const reading = readRecipe(request);
  if (!reading.ok) throw new Error(reading.refusals.join(' '));
  const radius = asked ?? reading.recipe.size;
  if (!(radius >= SMALLEST_FOOTPRINT && radius <= LARGEST_FOOTPRINT)) {
    throw new Error(`The footprint’s radius must be from ${SMALLEST_FOOTPRINT} to ${LARGEST_FOOTPRINT} units. This one is ${radius}.`);
  }
  if (reading.recipe.criticalRoute) return roundCriticalRoute(reading.recipe, reading.recipe.criticalRoute, seed, { radius, searches, edge, digLast, again });
  const topology = createTopology(reading.recipe, seed);
  // Between four mirrors there is no space for one, and looking for it takes long.
  const withChapel = reading.recipe.chapel !== 'long' || reading.recipe.roomSizes === 'usual' || routeSymmetry(reading.recipe) === 'fourMirrors' ? null : chapelIn(topology, seed);
  const effort = { left: searches };
  // Looking for places for grand things is work too, and counts as so many searches.
  const grandWork = isGrand(reading.recipe) ? 120 : 0;
  try {
    for (let attempt = 0; attempt < ATTEMPTS && effort.left > 0; attempt++) {
      effort.left -= grandWork;
      const plan = tryFloorPlan(reading.recipe, withChapel && (attempt < CHAPEL_ATTEMPTS || attempt % 2 === 0) ? withChapel : topology, seed, { radius, edge }, attempt, effort);
      if (plan && (!canCross(reading.recipe) || findCrossings(plan).length > 0)) return digUnderground(plan, { keptRoutes });
    }
  } catch (error) {
    if (!(error instanceof OutOfEffort)) throw error;
  }
  throw new NoFloorPlan(`No floor plan was found for this recipe with seed ${seed}. Try another seed, or fewer paths or other destination rooms`
    + `${grandWork > 0 ? ', or fewer great towers, stairwells, arches or times to go down' : ''}.`);
}

/** So many tries with the long chapel, and after that every other one: a castle that has no place for it does without. */
const CHAPEL_ATTEMPTS = 4;
/** A room for it with fewer cells, or only one storey high, is no chapel. */
const SMALLEST_CHAPEL = 6;

/**
 * The same castle, with one of its destination rooms to be a chapel, long and tall and with an apse, as a heist's castle
 * has when it is asked for one (docs/CRITICAL_ROUTE.md). It is a room beside the paths, with one door if it can be and a
 * floor over it, and not on a mirror line. Null if there is none. With a symmetry its images have its shape, but only one is the chapel.
 */
function chapelIn(topology: Topology, seed: number): Topology | null {
  const { places, connections, paths, floors, mirror, round } = topology;
  const walked = new Set(paths.flat());
  const doors = (id: string) => connections.filter(({ from, to }) => from === id || to === id).length;
  const isOnLine = (id: string) => mirror?.[id] === id || (round?.images.filter((image) => image[id] === id).length ?? 0) > 1;
  const beside = places.filter(({ id, kind, floor }) => kind === 'destinationRoom' && floor < floors && !walked.has(id) && !isOnLine(id));
  const fewest = Math.min(...beside.map(({ id }) => doors(id)));
  const free = beside.filter(({ id }) => doors(id) === fewest);
  if (free.length === 0 || fewest > 2) return null;
  const { id: chosen } = free[Math.floor(createRng(seed * 6151 + 11)() * free.length)];
  return { ...topology, places: places.map((place) => (place.id === chosen ? { ...place, stop: { id: 'chapel', purpose: 'chapel' } } : place)) };
}

/** So many tries with everything that is asked for, and then after each one that fails so many stops are given up: more and more, for the time it takes. */
const TRIES = 2;
const GIVEN_UP = [1, 2, 4];
/** And so many with nothing left but what the plan can't do without. */
const TRIES_OF_MUSTS = 4;
/** The numbers of the tries of one laying out and of the next are so far apart: no try is made twice. */
const APART = 1000;
/** Stops with rooms on the ground floor, those two storeys high counting for more. */
const MOST_ON_GROUND = 4;

/**
 * Lays out a castle round a critical route. What the castle has no place for is given up a stop at a time, the last that
 * the plan *would like* first and the *musts* last, so that there is a castle wherever there would be one without.
 */
function roundCriticalRoute(recipe: CastleRecipe, original: CriticalRoute, seed: number, { radius, searches, edge, digLast, again = 0 }: Required<Pick<FloorPlanOptions, 'radius' | 'searches'>> & FloorPlanOptions): FloorPlan {
  const asked = withWaysIn(original);
  const dropped = new Map<string, string>();
  const floors = new Map<string, number>();
  const drop = (id: string, why: string) => dropped.set(id, why);
  const isRound = !['none', 'mirror'].includes(routeSymmetry(recipe));
  const most = isRound ? 0 : routeSymmetry(recipe) === 'mirror' ? Math.floor(recipe.pathsToTopRoom / 2) : recipe.pathsToTopRoom;
  [...new Set(asked.stops.map(({ who }) => who))].slice(most).forEach((who) => {
    for (const stop of asked.stops) {
      if (stop.who === who && !ENDS.has(stop.purpose)) drop(stop.id, isRound ? 'A castle that is the same all round its middle has no path of its own for anybody.' : `The castle has paths for ${most} of the crew only.`);
    }
  });
  // The ground floor has the gate hall, every path's first stair and the courts besides, so a full one is hardly ever found.
  for (const who of new Set(asked.stops.map((stop) => stop.who))) {
    const own = asked.stops.filter((stop) => stop.who === who);
    floorsFor(own, asked.ways, recipe.floors).forEach((floor, i) => floors.set(own[i].id, floor));
  }
  const sizeOf = ({ purpose }: CriticalStop) => (TALL_STOPS.has(purpose) ? 1.5 : 1);
  const onGround = asked.stops.filter(({ id, purpose }) => !dropped.has(id) && !FOUND_LATER.has(purpose) && floors.get(id) === 1).sort((x, y) => Number(y.rank === 'must') - Number(x.rank === 'must'));
  onGround.reduce((full, stop) => {
    if (full + sizeOf(stop) <= MOST_ON_GROUND) return full + sizeOf(stop);
    drop(stop.id, `The ground floor had no space for the ${stop.purpose} with all the rest.`);
    return full;
  }, 0);
  // A mill has to be on the one bank that the gate is on, with everybody's first stairs: what else is on the ground there is given up before it.
  const atMill = new Set((asked.places ?? []).filter(({ is }) => is === 'mill').flatMap(({ by }) => by.flatMap((use) => ('at' in use ? [use.at] : []))));
  const isInMillsWay = ({ id }: CriticalStop) => atMill.size > 0 && !atMill.has(id) && floors.get(id) === 1;
  const effort = { left: searches };
  let spare: FloorPlan | undefined;
  // First with all the places that were asked for. Without those that were only a wish it is all just as it is for an ask that has none of them.
  let places = asked.places ?? [];
  // And with a high bridge on the ways that wish for one, which is given up before any place is.
  let ways = asked.ways;
  for (let round = 0; ; round++) {
    const stops = asked.stops.filter(({ id }) => !dropped.has(id));
    const leastFirst = [...stops].reverse().filter(({ purpose }) => !FOUND_LATER.has(purpose)).sort((x, y) => Number(x.rank === 'must') - Number(y.rank === 'must') || Number(isInMillsWay(y)) - Number(isInMillsWay(x)));
    if (leastFirst.length === 0) break;
    const left = new Set(stops.map(({ id }) => id));
    const own = { ...recipe, criticalRoute: { stops, ways: ways.filter(({ from, to }) => left.has(from) && left.has(to)), ...(places.length ? { places: places.filter(({ by }) => by.every((use) => ('at' in use ? left.has(use.at) : left.has(use.from) && left.has(use.to)))) } : {}) } };
    const topology = createTopology(own, seed);
    try {
      for (let attempt = 0; attempt < (spare ? TRIES_OF_MUSTS : round === 0 ? TRIES : leastFirst[0].rank === 'must' ? TRIES_OF_MUSTS : 1) && effort.left > 0; attempt++) {
        const plan = tryFloorPlan(own, topology, seed, { radius, edge }, attempt + round * TRIES_OF_MUSTS + again * APART, effort);
        if (!plan || (canCross(recipe) && findCrossings(plan).length === 0)) continue;
        // What is dug under it moves none of the ways that were asked for.
        const answered = withAnswer(digUnderground(plan, { keptRoutes: plan.routes.map((_, i) => i) }), topology);
        // Such as a room to come into from above that has been built round since. The cellar's passage no try can bring.
        const isShort = answered.critical!.stops.some(({ given, asked: { id, rank, wayIn } }) => !given && rank === 'must' && wayIn !== 'underneath' && !dropped.has(id));
        if (!isShort) return answered;
        spare ??= answered;
      }
    } catch (error) {
      if (!(error instanceof OutOfEffort)) throw error;
    }
    if (ways.some(({ hasBridge }) => hasBridge)) {
      ways = ways.map(({ hasBridge: _, ...way }) => way);
      [spare, round, effort.left] = [undefined, -1, searches];
      continue;
    }
    if (places.some(({ rank }) => rank !== 'must')) {
      places = places.filter(({ rank }) => rank === 'must');
      [spare, round, effort.left] = [undefined, -1, searches];
      continue;
    }
    if (spare) return spare;
    if (effort.left <= 0) break;
    for (const { id, purpose } of leastFirst.filter(({ rank }) => rank === leastFirst[0].rank).slice(0, GIVEN_UP[Math.min(round, GIVEN_UP.length - 1)])) drop(id, `The castle had no space for the ${purpose} with all the rest.`);
  }
  // The castle as it is without. Its own rooms and ways may still do for some of what was asked.
  for (const { id, purpose } of asked.stops) if (!FOUND_LATER.has(purpose) && !dropped.has(id)) drop(id, 'There was no castle with all of it.');
  return withAnswer(createFloorPlan({ ...recipe, criticalRoute: null }, seed, { radius, searches, edge }), createTopology({ ...recipe, criticalRoute: null }, seed));

  function withAnswer(dug: FloorPlan, topology: Topology): FloorPlan {
    const dungeoned = asked.dungeon || asked.stops.some(({ purpose }) => purpose === 'dungeon') ? withDungeon(dug, recipe.keptIn === 'own room') : dug;
    const plan = withStrongroom({ ...dungeoned, recipe });
    // Each is answered as it was asked. The tower is no part of the answer, and changes none of it.
    const answerFor = (one: FloorPlan) => { const critical = answerCritical(one, asked, topology, dropped); return { ...critical, stops: critical.stops.map((stop, i) => ({ ...stop, asked: original.stops[i] })) }; };
    const answered: FloorPlan = { ...plan, critical: answerFor(plan) };
    const whole = recipe.climbingTower !== 'none' ? withClimbingTower(answered) : answered;
    // The passages are found with the tower there, which cuts some of the cells anew, and then the ways are answered with them.
    const { passages } = withPassages(whole);
    if (!passages) return dig(whole, whole);
    const answerBy = (own: Passage[]) => answerFor({ ...plan, passages: own });
    const passed: FloorPlan = { ...whole, passages, critical: answerBy(passages) };
    return dig(passed, withWalledUp(passed, answerBy));

    /** What is dug last. It moves nothing, so all is as it was answered, but where the heist goes down there itself. */
    function dig(before: FloorPlan, finished: FloorPlan): FloorPlan {
      if (!digLast) return finished;
      if (!asked.stops.some(({ purpose }) => purpose === 'strongroom')) return digLast(finished);
      const dug = digLast(before);
      if (dug === before) return finished;
      const answerDug = (own: Passage[]) => answerFor({ ...dug, passages: own });
      return withWalledUp({ ...dug, critical: answerDug(dug.passages ?? []) }, answerDug);
    }
  }
}

/** Stops that every castle has, and those that are found on a finished one. */
const ENDS: ReadonlySet<StopPurpose> = new Set(['gate hall', 'crown room']);
const FOUND_LATER: ReadonlySet<StopPurpose> = new Set([...ENDS, 'court', 'way', 'wall-walk', 'cellar', 'dungeon', 'cloister', 'strongroom']);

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
export function tryFloorPlan(recipe: CastleRecipe, topology: Topology, seed: number, { radius = recipe.size, edge }: Pick<FloorPlanOptions, 'radius' | 'edge'>, attempt: number, effort: Effort = { left: Infinity }): FloorPlan | null {
  const rng = createRng(seed * 7919 + attempt * 104729 + 1);
  const lattice = makeLattice(Math.ceil(radius / LONG_EDGE) + 1);
  const { symmetry, symmetryDegree: degree, curtainWall: shape, floors } = recipe;
  const isRound = topology.round !== undefined;
  const motions = MOTIONS[symmetry];
  // So has one whose shape repeats at other sizes.
  const isEven = symmetry === 'eightfold' || recipe.scales > 1;
  const hasFreeWings = symmetry !== 'none' && (degree === 'routes' || degree === 'core');
  try {
    const walls = makeWalls({
      // An eightfold wall has mirrors as well, which the turned castle inside it does not.
      shape, motions: isEven ? MOTIONS.fourMirrors : motions, isEightfold: isEven, isRound, radius, floors, edge,
      // A wall whose shape is to repeat keeps all its corners.
      hasFreeWings: symmetry !== 'none' && degree === 'core' && recipe.scales < 2,
      hallHalfWidth: isRound ? ARM_HALF_WIDTH : hallHalfWidth(topology.paths.length),
      // Many routes need more ways out of the hall.
      hallPastRing: topology.paths.length >= CROWDED_PATHS ? 3 : 2,
      baileyWidth: topology.paths.length >= MANY_PATHS ? 1 : 2,
    }, lattice, rng);
    const channel = channelFor(recipe, seed, isRound);
    const request: LayoutRequest = { topology, lattice, walls, channel, hasFreeWings, cramped: attempt >= ROOMY_ATTEMPTS, effort, rng, grand: recipe };
    const layout = isRound ? layOutRound(request, symmetry) : layOut(request);
    let { building } = layout;
    const topRoom = () => building.rooms.find(({ kind }) => kind === 'topRoom')!.cells;
    const isHalf = topology.mirror !== null;
    // They keep their walls for what they are for, and have no more doors than the way needs.
    const closed = new Set(topology.places.flatMap(({ id, stop }) => (stop ? imagesOfPlace(topology, id) : [])));
    const onWall = topology.crew?.find(({ isOverWall }) => isOverWall);
    const fromWall = onWall && new Set(topology.paths[onWall.path].slice(1, -1));
    const fillWhole = () => {
      const filling = { topRoom: topRoom(), sizes: recipe.roomSizes, besides: recipe.criticalRoute && recipe.roomSizes === 'grand' ? 'large' as const : recipe.roomSizes, isHalf: building === layout.building && isHalf, keepsCorridors: hasFreeWings, closed, fromWall };
      const undo = building.remember();
      for (let left = isGrand(recipe) ? FILLINGS : 1; left > 0; left--) {
        try {
          fillIn(building, filling, rng);
          break;
        } catch (error) {
          if (!(error instanceof DeadEnd) || left === 1) throw error;
          undo();
        }
      }
      if (isHalf && building === layout.building) building = unfold(building, walls, topology.mirror!);
    };
    /** What is to be the same on every side: not where the wall itself differs. */
    let core = new Set<number>();
    if (hasFreeWings) {
      if (isHalf) building = unfold(building, walls, topology.mirror!);
      const ofTowers = new Set(building.towers.flatMap(({ cells }) => cells));
      if (degree === 'core') core = new Set([...layout.core].filter((cell) => walls.inside[cell] === 1 && building.blocked[cell] === 0 && !ofTowers.has(cell)));
      if (degree === 'core') fillIn(building, { topRoom: topRoom(), sizes: recipe.roomSizes, within: core, closed }, rng);
      else if (recipe.roomSizes !== 'usual') layRoomsOnRoutes(building, recipe.roomSizes, rng);
      building.endSymmetry();
      building.blocked.fill(0);
      raiseWings(building, walls, core, rng);
    }
    fillWhole();
    const isSymmetric = symmetry !== 'none' && degree !== 'outline';
    if (isSymmetric && degree === 'nearly') vary(building, motions, rng, recipe.roomSizes === 'usual' ? 0 : CLOSET);
    if (isSymmetric && degree !== 'routes') checkSymmetry(building, motions, degree === 'core' ? [...core] : range(lattice.count));
    checkGrand(building);
    return addWalkways(new Writer(recipe, topology, seed, radius, lattice, walls, building, layout.crown, [...core], layout.scaledKeep, channel).write(), overlooks(topology));
  } catch (error) {
    if (error instanceof DeadEnd || error instanceof NoWall || error instanceof NoSpace) return null;
    throw error;
  }
}

/** Whether a recipe asks for anything grand. */
const isGrand = ({ greatTowers, stairwells, descents, greatArches, roomSizes, scales }: CastleRecipe) =>
  greatTowers + stairwells + descents + greatArches > 0 || roomSizes !== 'usual' || scales > 1;

/** How often a castle with grand things is filled again if some room of its own can't be reached, before its routes are given up. */
const FILLINGS = 4;

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/** Makes sure that filling the castle has left its arches with rooms on them and air beneath, and its towers their full height. */
function checkGrand(building: Building) {
  const { owner, rooms } = building;
  for (const { cells, from, to } of building.arches) {
    const carried = new Set(range(to - from + 1).flatMap((i) => cells.map((cell) => owner[from + i][cell])));
    if (cells.some((cell) => owner[from][cell] < 0) || carried.size < 2) throw new DeadEnd('a great arch does not carry rooms');
    if (from > 2 && cells.some((cell) => owner[from - 1][cell] !== AIR)) throw new DeadEnd('the space under a great arch is filled');
  }
  for (const { cells, from, to } of building.towers) {
    for (let floor = from; floor <= to; floor++) {
      if (!cells.some((cell) => owner[floor][cell] >= 0 && rooms[owner[floor][cell]].floor <= floor)) throw new DeadEnd('a great tower has lost a storey');
    }
  }
}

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
    private readonly scaledKeep: number,
    private readonly channel: ChannelPlan | null,
  ) {}

  write(): FloorPlan {
    const { building, lattice, recipe: { symmetry, symmetryDegree }, crown } = this;
    const { octagons } = building;
    const id = (cell: number) => cellId(lattice, cell);
    const counts = new Map<RoomKind, number>();
    const rooms: Room[] = [];
    const purposes = new Map(this.topology.places.flatMap((one) => (one.stop ? [[one.id, one.stop.purpose] as const] : [])));
    /** Each draft room's id. */
    const halls = new Set(this.topology.places.flatMap(({ id, stop }) => (stop?.is === 'great hall' || stop?.is === 'hall over water' ? [id] : [])));
    const towers = new Set(this.topology.places.flatMap(({ id, stop }) => (stop?.is === 'great tower' ? [id] : [])));
    const names = building.rooms.map(({ kind: drafted, floor, floorsHigh, cells, place, connection }): string => {
      if (cells.length === 0) return '';
      // A stop's room that is the castle's feasting hall is a great hall like any, but that a route goes to it.
      const kind = drafted === 'destinationRoom' && place !== null && halls.has(place) && floorsHigh > 1 ? 'greatHall' : drafted;
      counts.set(kind, (counts.get(kind) ?? 0) + 1);
      const name = `${kind}-${counts.get(kind)}`;
      const asked = place === null ? undefined : purposes.get(place);
      const purpose = !this.topology.crew && asked === 'chapel' && (cells.length < SMALLEST_CHAPEL || floorsHigh < 2) ? undefined : asked;
      rooms.push({ id: name, kind, floor, floorsHigh, openToSky: OPEN_KINDS.has(kind), cells: cells.map(id), place, connection, ...(purpose ? { purpose } : {}), ...(place !== null && towers.has(place) && floorsHigh > 1 && floor + floorsHigh - 1 === building.mainFloors ? { rises: this.recipe.towerRise } : {}) });
      return name;
    });

    const openings: Opening[] = building.openings.map(({ floor, one, other }) => {
      const [a, b] = [building.owner[floor][one], building.owner[floor][other]];
      const kind = a === b ? 'open' as const
        : PASSAGES.has(building.rooms[a].kind) && PASSAGES.has(building.rooms[b].kind) ? 'arcade' as const : 'doorway' as const;
      return { floor, kind, between: [id(one), id(other)], edge: sharedEdge(lattice, octagons, one, other)! };
    });

    const stairs: Stair[] = building.stairs.map(({ kind, room, floor, cell, arrives = cell, over }) => ({
      kind, room: names[room], bottom: { floor, cell: id(cell) }, top: { floor: floor + 1, cell: id(arrives) }, ...(over ? { over: over.map(id) } : {}),
    }));

    const cuts = cutsFor(lattice, octagons, this.radius);
    // Over the top room's floor there are only as many as the great towers need.
    const highest = building.owner.reduce((most, owners, floor) => (floor > most && owners.some((owner) => owner >= 0 || owner === SOLID) ? floor : most), building.mainFloors);
    const floors = range(highest).map((i) => ({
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
      crown: { floor: building.mainFloors, cell: id(crown), at: centreOf(lattice, crown) },
      mirrored: symmetry === 'mirror' && symmetryDegree === 'full',
      core: this.core.map(id),
      ...this.grandThings(names, id),
      walkways: [], cloisters: [],
      ...(this.channel ? { channel: this.crossed(this.channel, names, id) } : {}),
    };
    return { ...plan, routes: this.findRoutes(plan) };
  }

  /** The channel, and all that stands over it. */
  private crossed({ kind, lowest, keepOnBridge }: ChannelPlan, names: readonly string[], id: (cell: number) => string): Channel {
    const { building, lattice } = this;
    const [[x, y], [s, t]] = [centreOf(lattice, lattice.at(0, 0)), centreOf(lattice, lattice.at(0, 1))];
    return {
      kind, lowest, keepOnBridge,
      angle: CHANNEL_ANGLE,
      halfWidth: (CHANNEL_REACH + 0.5) * Math.hypot(s - x, t - y),
      cells: range(lattice.count).filter((cell) => building.channel[cell] && building.inside[cell]).map(id),
      bridges: joined(lattice, carriedCells(building, lowest)).map((cells, i) => {
        const rows = new Set(cells.map(lattice.a));
        return {
          id: `bridge-${i + 1}`, floor: lowest, cells: cells.map(id), rooms: this.roomsOn(cells, lowest, building.floors, names),
          isAcross: rows.has(-CHANNEL_REACH) && rows.has(CHANNEL_REACH), piers: piersInChannel(lattice, cells),
        };
      }),
    };
  }

  private roomsOn(cells: readonly number[], from: number, to: number, names: readonly string[]): string[] {
    const { owner } = this.building;
    return [...new Set(range(to - from + 1).flatMap((i) => cells.flatMap((cell) => {
      const index = owner[from + i][cell];
      return index >= 0 ? [names[index]] : [];
    })))];
  }

  private grandThings(names: readonly string[], id: (cell: number) => string): Pick<FloorPlan, 'air' | 'arches' | 'towers' | 'stairwells' | 'scales'> {
    const { building, recipe } = this;
    const { owner, rooms } = building;
    const ofTower = new Set(building.towers.flatMap(({ cells, stem }) => (stem ? cells : [])));
    const air: Air[] = [];
    owner.forEach((owners, floor) => owners.forEach((index, cell) => {
      if (index === AIR) air.push({ floor, cell: id(cell), kind: floor === 1 && building.channel[cell] ? 'overChannel' : floor > building.mainFloors && ofTower.has(cell) ? 'underTower' : 'underArch' });
      if (index < 0) return;
      const room = rooms[index];
      if (floor > room.floor && room.kind !== 'stairTower' && room.kind !== 'straightStair') air.push({ floor, cell: id(cell), kind: 'overRoom' });
    }));
    for (const { cells, landings, from, to } of building.stairwells) {
      for (let floor = from + 1; floor <= to; floor++) for (const cell of cells) if (cell !== landings[floor - from]) air.push({ floor, cell: id(cell), kind: 'stairwell' });
    }

    const roomsOn = (cells: readonly number[], from: number, to: number) => this.roomsOn(cells, from, to, names);
    const arches: GreatArch[] = building.arches.map(({ cells, from, to, length, bays, isMagic }, i) => ({
      id: `arch-${i + 1}`, over: cells.some((cell) => owner[1][cell] >= 0 && rooms[owner[1][cell]].kind === 'courtyard') ? 'court' : 'roof',
      floor: from, cells: cells.map(id), rooms: roomsOn(cells, from, to), length, bays, isMagic,
      piers: isMagic ? [] : this.piersUnder(cells, from, true),
    }));
    for (const room of rooms) {
      const floor = room.floor + room.floorsHigh;
      if (recipe.roomSizes === 'usual' || room.kind !== 'greatHall' || room.floorsHigh < 2 || floor > building.mainFloors) continue;
      const over = room.cells.filter((cell) => owner[floor][cell] >= 0);
      const carried = roomsOn(over, floor, floor);
      if (carried.length < 2) continue;
      const piers = this.breadthOf(room.cells) > LONGEST_BAY ? this.piersUnder(room.cells, floor, false) : [];
      const breadth = this.breadthOf(room.cells);
      const isMagic = recipe.magic > 0 && piers.length > 0;
      arches.push({
        id: `arch-${arches.length + 1}`, over: 'hall', floor, cells: over.map(id), rooms: carried,
        length: breadth, bays: isMagic ? 1 : Math.ceil(breadth / LONGEST_BAY), isMagic, piers: isMagic ? [] : piers,
      });
    }

    const towers = building.towers.map(({ cells, from, to, turrets, stem }, i) => ({
      id: `tower-${i + 1}`, cells: cells.map(id), from, to, turrets: turrets.map(id),
      standsOn: stem ? `tower-${building.towers.findIndex((below) => below.stem === null && stem.every((cell) => below.cells.includes(cell))) + 1}` : null,
      stem: (stem ?? []).map(id),
    }));
    const stairwells = building.stairwells.map(({ cells, from, to, landings, isMagic }, i) =>
      ({ id: `stairwell-${i + 1}`, cells: cells.map(id), from, to, landings: landings.map(id), isMagic }));
    return { air, arches, towers, stairwells, scales: this.scaledShapes() };
  }

  /** How far a vault has to reach over a room: the side of the largest square of cells inside it. The walls' own corners carry the rest. */
  private breadthOf(cells: readonly number[]): number {
    const { lattice } = this;
    const group = new Set(cells);
    let breadth = 1;
    const holds = (corner: number, side: number) => range(side * side).every((i) => group.has(lattice.at(lattice.a(corner) + Math.floor(i / side), lattice.b(corner) + (i % side))));
    while (cells.some((corner) => holds(corner, breadth + 1))) breadth++;
    return breadth;
  }

  /**
   * Where piers stand under a group of cells that is carried over open space, so that no arch is longer than one can be.
   * A block on arches has them in rows across it, at its long sides and between. A hall has walls all round, and needs
   * them only where it is broad both ways.
   */
  private piersUnder(cells: readonly number[], floor: number, isOpenSided: boolean): Pier[] {
    const { building, lattice } = this;
    const group = new Set(cells);
    const [as, bs] = [cells.map(lattice.a), cells.map(lattice.b)];
    const [a0, a1, b0, b1] = [Math.min(...as), Math.max(...as), Math.min(...bs), Math.max(...bs)];
    /** The lines between cells, from one end to the other, where a row of piers goes. */
    const lines = (from: number, to: number) => {
      const bays = Math.ceil((to - from + 1) / LONGEST_BAY);
      return Array.from({ length: bays - 1 }, (_, i) => from + Math.round(((i + 1) * (to - from + 1)) / bays));
    };
    const arch = isOpenSided ? building.arches.find((one) => one.cells[0] === cells[0])! : null;
    const [linesA, linesB] = [lines(a0, a1), lines(b0, b1)];
    const crossings = arch === null ? linesA.flatMap((a) => linesB.map((b) => [a, b]))
      : arch.along === 'a' ? linesA.flatMap((a) => [b0, ...linesB, b1 + 1].map((b) => [a, b]))
        : linesB.flatMap((b) => [a0, ...linesA, a1 + 1].map((a) => [a, b]));
    return crossings.flatMap(([a, b]): Pier[] => {
      const round = [[a - 1, b - 1], [a - 1, b], [a, b - 1], [a, b]].map(([x, y]) => lattice.at(x, y)).filter((cell) => group.has(cell));
      if (round.length < (isOpenSided ? 1 : 4)) return [];
      // It stands on the ground, or on the roof of what is built below.
      let from = floor;
      while (from > 1 && round.every((cell) => building.owner[from - 1][cell] === AIR || (building.owner[from - 1][cell] >= 0 && this.isOpenBelow(building.owner[from - 1][cell], from - 1, floor)))) from--;
      const [x, y] = [centreOf(lattice, lattice.at(a - 1, b - 1)), centreOf(lattice, lattice.at(a, b))];
      return from < floor ? [{ at: [(x[0] + y[0]) / 2, (x[1] + y[1]) / 2], from, to: floor }] : [];
    });
  }

  /** Whether a pier can come down through this floor of a room: it is open space, or a court, or the hall under the arch. */
  private isOpenBelow(index: number, floor: number, carried: number): boolean {
    const room = this.building.rooms[index];
    return room.kind === 'courtyard' || (room.kind === 'greatHall' && room.floor <= floor && room.floor + room.floorsHigh === carried);
  }

  private scaledShapes(): ScaledShape[] {
    const { building, lattice, recipe: { scales }, scaledKeep, walls } = this;
    if (scales < 2) return [];
    const id = (cell: number) => cellId(lattice, cell);
    const shape = (what: ScaledShape['what'], size: number, middle: number): ScaledShape => {
      const [a, b] = [lattice.a(middle), lattice.b(middle)];
      return {
        what, size, centre: centreOf(lattice, middle),
        cells: range(lattice.count).filter((cell) => isInEightSided(size, lattice.a(cell) - a, lattice.b(cell) - b)).map(id),
        corners: eightCorners(size).map(([da, db]) => id(lattice.at(a + da, b + db))),
      };
    };
    return [
      shape('wall', walls.deep, lattice.at(0, 0)), shape('keep', scaledKeep, this.crown),
      ...(scales < 3 ? [] : building.towers.filter(({ stem }) => stem === null).map(({ cells }) => {
        const mean = (of: (cell: number) => number) => Math.round(cells.reduce((sum, cell) => sum + of(cell), 0) / cells.length);
        return shape('tower', 2, lattice.at(mean(lattice.a), mean(lattice.b)));
      })),
    ];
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
