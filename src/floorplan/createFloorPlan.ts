import { readRecipe, type CastleRecipe, type RecipeRequest } from '../recipe/recipe';
import { createRng } from '../rng';
import { SITE_RADIUS } from '../terrain/site';
import { createTopology } from '../topology/createTopology';
import type { Topology } from '../topology/topology';
import { SOLID, type Building } from './building';
import { findCrossings } from './crossings';
import { fillIn } from './fillIn';
import type { FloorPlan, Opening, Room, RoomKind, Route, Spot, Stair } from './floorPlan';
import { cellId, centreOf, cutsFor, makeLattice, sharedEdge, type Lattice } from './lattice';
import { DeadEnd, layOut, type Extent, type Layout } from './layOut';

/** The radii the generator is tested with. */
export const SMALLEST_FOOTPRINT = 22;
export const LARGEST_FOOTPRINT = 32;

const ATTEMPTS = 150;
/** After this many dead ends, the topology's rooms are kept small. */
const ROOMY_ATTEMPTS = 8;
const LONG_EDGE = 1 + Math.SQRT1_2;
/** From an octagon's middle to its corners. */
const OCTAGON_REACH = Math.hypot(0.5, (1 + Math.SQRT2) / 2);

/**
 * Lays a castle out on the sketch grid. The same recipe, seed and footprint always give the same plan.
 *
 * It lays the castle out with random choices, and starts again with other choices if it reaches a dead end, or if no
 * route passes over another where one can.
 */
export function createFloorPlan(request: RecipeRequest, seed: number, footprint: { radius: number } = { radius: SITE_RADIUS }): FloorPlan {
  const reading = readRecipe(request);
  if (!reading.ok) throw new Error(reading.refusals.join(' '));
  const { radius } = footprint;
  if (!(radius >= SMALLEST_FOOTPRINT && radius <= LARGEST_FOOTPRINT)) {
    throw new Error(`The footprint’s radius must be from ${SMALLEST_FOOTPRINT} to ${LARGEST_FOOTPRINT} units. This one is ${radius}.`);
  }
  const topology = createTopology(reading.recipe, seed);
  let without: FloorPlan | null = null;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const plan = tryFloorPlan(reading.recipe, topology, seed, radius, attempt);
    if (!plan) continue;
    if (!canCross(reading.recipe) || findCrossings(plan).length > 0) return plan;
    without ??= plan;
  }
  if (without) return without;
  throw new Error(`No floor plan was found for this castle in ${ATTEMPTS} attempts.`);
}

/**
 * Whether one route can pass over another. It takes two routes and a floor between the first and the last. A mirrored
 * route that crosses the mirror line meets its own image there, so each keeps to its side: with 2 or 3 mirrored
 * paths there is only one on each side (and one along the line), and nothing for it to pass over.
 */
export function canCross({ pathsToTopRoom, floors, symmetry }: CastleRecipe): boolean {
  return floors >= 3 && pathsToTopRoom >= (symmetry === 'mirror' ? 4 : 2);
}

/** One attempt, or null at a dead end. */
export function tryFloorPlan(recipe: CastleRecipe, topology: Topology, seed: number, radius: number, attempt: number): FloorPlan | null {
  const rng = createRng(seed * 7919 + attempt * 104729 + 1);
  const reach = Math.ceil(radius / LONG_EDGE) + 1;
  const lattice = makeLattice(reach);
  const extents = extentsWithin(radius);
  const extent = extents[Math.floor(rng() * extents.length)];
  try {
    const layout = layOut(topology, lattice, extent, attempt >= ROOMY_ATTEMPTS, rng);
    fillIn(layout.building, layout.crown, topology.mirror !== null, rng);
    return new Writer(recipe, topology, seed, radius, lattice, extent, layout).write();
  } catch (error) {
    if (error instanceof DeadEnd) { (globalThis as any).dead?.(error.message); return null; }
    throw error;
  }
}

/** The largest curtain walls whose corner towers stand inside the footprint, not far from square. */
function extentsWithin(radius: number): Extent[] {
  const fits = ({ deep, wide }: Extent) => Math.hypot(deep, wide) * LONG_EDGE + OCTAGON_REACH <= radius;
  const all = Array.from({ length: 400 }, (_, i) => ({ deep: Math.floor(i / 20), wide: i % 20 })).filter(fits);
  const near = all.filter(({ deep, wide }) => Math.abs(deep - wide) <= 2 && !fits({ deep: deep + 1, wide }) && !fits({ deep, wide: wide + 1 }));
  const area = Math.max(...near.map(({ deep, wide }) => deep * wide));
  return near.filter(({ deep, wide }) => deep * wide >= area * 0.93);
}

const OPEN_KINDS: ReadonlySet<RoomKind> = new Set(['courtyard', 'wallWalk', 'bridge']);
const PASSAGES: ReadonlySet<RoomKind> = new Set(['corridor', 'bridge', 'wallWalk']);

/** Writes a finished building out as a floor plan, with its mirror image if it has one. */
class Writer {
  private readonly building: Building;
  private readonly octagons: Set<number>;

  constructor(
    private readonly recipe: CastleRecipe,
    private readonly topology: Topology,
    private readonly seed: number,
    private readonly radius: number,
    private readonly lattice: Lattice,
    private readonly extent: Extent,
    private readonly layout: Layout,
  ) {
    this.building = layout.building;
    this.octagons = new Set([...this.building.octagons].flatMap((cell) => this.withImage(cell)));
  }

  /** A cell, and its mirror image if that is another cell of this castle. */
  private withImage(cell: number): number[] {
    const image = this.lattice.mirror(cell);
    return this.topology.mirror && image !== cell ? [cell, image] : [cell];
  }

  write(): FloorPlan {
    const { building, lattice, topology: { mirror }, extent: { deep } } = this;
    const id = (cell: number) => cellId(lattice, cell);
    const counts = new Map<RoomKind, number>();
    const rooms: Room[] = [];
    /** Each draft room's id, and the id of its image: the same one for a room across the mirror line. */
    const names = building.rooms.map((draft): [string, string] => {
      const { kind, floor, floorsHigh, place, connection } = draft;
      const add = (cells: number[], imaged: boolean) => {
        counts.set(kind, (counts.get(kind) ?? 0) + 1);
        const name = `${kind}-${counts.get(kind)}`;
        const image = (at: string) => (imaged ? mirror![at] : at);
        rooms.push({
          id: name, kind, floor, floorsHigh, openToSky: OPEN_KINDS.has(kind), cells: cells.map(id),
          place: place && image(place), connection: connection && { from: image(connection.from), to: image(connection.to) },
        });
        return name;
      };
      if (draft.cells.length === 0) return ['', ''];
      const whole = !mirror || draft.cells.some((cell) => lattice.b(cell) === 0);
      if (whole) {
        const name = add([...new Set(draft.cells.flatMap((cell) => this.withImage(cell)))], false);
        return [name, name];
      }
      return [add(draft.cells, false), add(draft.cells.map(lattice.mirror), true)];
    });

    const openings: Opening[] = building.openings.flatMap(({ floor, one, other }) => {
      const [a, b] = [building.owner[floor][one], building.owner[floor][other]];
      const kind = a === b ? 'open' as const
        : PASSAGES.has(building.rooms[a].kind) && PASSAGES.has(building.rooms[b].kind) ? 'arcade' as const : 'doorway' as const;
      const write = (from: number, to: number): Opening =>
        ({ floor, kind, between: [id(from), id(to)], edge: sharedEdge(lattice, this.octagons, from, to)! });
      const [oneImage, otherImage] = [lattice.mirror(one), lattice.mirror(other)];
      return !mirror || (oneImage === one && otherImage === other) ? [write(one, other)] : [write(one, other), write(oneImage, otherImage)];
    });

    const stairs: Stair[] = building.stairs.flatMap(({ kind, room, floor, cell }) => this.withImage(cell).map((at, i) =>
      ({ kind, room: names[room][i], bottom: { floor, cell: id(at) }, top: { floor: floor + 1, cell: id(at) } })));

    const cuts = cutsFor(lattice, this.octagons, this.radius);
    const floors = Array.from({ length: building.floors }, (_, i) => ({
      floor: i + 1,
      cuts,
      solid: Array.from({ length: lattice.count }, (_, cell) => cell)
        .filter((cell) => building.owner[i + 1][cell] === SOLID).flatMap((cell) => this.withImage(cell)).map(id),
    }));

    const gate = lattice.at(-deep, 0);
    const [[x, y], outside] = [centreOf(lattice, gate), lattice.at(-deep - 1, 0)];
    const crown = this.layout.crown;
    const plan = {
      recipe: this.recipe,
      seed: this.seed,
      footprint: { radius: this.radius },
      floors,
      rooms,
      openings,
      stairs,
      gate: { floor: 1, cell: id(gate), edge: sharedEdge(lattice, this.octagons, gate, outside)!, inward: [-x / Math.hypot(x, y), -y / Math.hypot(x, y)] as const },
      crown: { floor: building.floors, cell: id(crown), at: centreOf(lattice, crown) },
      mirrored: mirror !== null,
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
