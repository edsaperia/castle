// Where guards can walk: a graph of places in the castle, made from its floor plan alone, as plain data that one thread can
// hand to another. Its places are the middle of each cell a guard may stand in, the middle of each way between two cells,
// and points up each stair, as the castle's own route checks walk them (test/helpers/walkRoutes.ts). Two places are joined
// only where a straight walk between them stays inside one cell, through one way or up one stair, so no join crosses a
// wall, a railing or a closed grille: those are none of the plan's openings.
import { joinRound } from './wayRound';
import type { Storeys } from '../castle/storeys';
import type { Room } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import type { PassageKind } from '../recipe/criticalRoute';

/** Floors are 2 apart: 4 m. */
export const heightOf = (floor: number): number => (floor - 1) * 2;

/** A place `round` a light well, or the foot of a court's outside stair, is by a corner of its cell. */
export type PlaceKind = 'cell' | 'way' | 'stair' | 'round' | 'passage';

/** A graph as plain arrays: the places, each with its plan position, and who is joined to whom. */
export interface NavGraph {
  /** Plan x and y of each place: the drawing's x and -z. */
  readonly x: number[];
  readonly y: number[];
  /** The height of its floor, or NaN on a stair, where the steps say. */
  readonly height: number[];
  readonly floor: number[];
  readonly kind: PlaceKind[];
  /** The cell it is in, and that cell's room, for a cell's middle; '' otherwise. */
  readonly cell: string[];
  readonly room: string[];
  readonly roomKind: (Room['kind'] | '')[];
  /** Each place's neighbours. */
  readonly next: number[][];
  /** The place at the castle's gate and those of its jail, which has to be walked to from there (wayRound.ts); and the same of its strongroom. */
  readonly jail?: { gate: number; places: readonly number[] };
  readonly vault?: { gate: number; places: readonly number[] };
  /** The joins that something stands on, which `clearJoins` took away: a player walks round it, so whoever is lost where nothing else leads on is told the way by them (`withStoodOn`). */
  readonly stoodOn?: (readonly [number, number])[];
  /** The doorway that is walled up until Dog breaks it (docs/WAYS.md, *The weak wall*): joined like any other, and no way goes through it while it is here. */
  readonly walled?: number;
  /** The doorway of the castle's strongroom, which is shut for as long as anybody looks, and is a way all the same: its door is opened (`src/castle/strongroom.ts`). */
  readonly strong?: number;
  /** The castle's passages (docs/WAYS.md): the places along each, and the cells' places at its ends. Nobody's `next` has them: `withPassages` in `src/heist/route.ts` gives them to whoever goes by one. */
  readonly passages?: readonly { id: string; kind: PassageKind; places: readonly number[]; ends: readonly [number, number]; /** Bat's way over an edge (`src/heist/glides.ts`), which the floor plan does not have: what he goes over, and what that is called. */ over?: 'rail' | 'battlements' | 'edge' | 'balcony' | 'gallery'; called?: string }[];
}

/** The rooms a stair runs through: they are walked only along their stairs. */
const STAIR_ROOMS: ReadonlySet<Room['kind']> = new Set(['stairTower', 'straightStair']);
/** How far from a spiral stair's middle it is walked: the castle's route checks walk it here. */
const SPIRAL_RADIUS = 0.65;

/** How far out from the middle of a light well's cell to its corners it is walked round. */
const ROUND_WELL = 0.83;
/** The same for a court's cell that an outside stair stands in, and how far along each open side of it one can pass. */
const ROUND_STAIR = 0.6;
const PAST_STAIR = [0.2, 0.35, 0.65, 0.8] as const;

class Builder {
  readonly graph: NavGraph = { x: [], y: [], height: [], floor: [], kind: [], cell: [], room: [], roomKind: [], next: [] };
  readonly cells = new Map<string, number>();
  private readonly ways = new Map<string, number>();

  add(at: Point, height: number, floor: number, kind: PlaceKind, room?: Room, cell = ''): number {
    const g = this.graph;
    g.x.push(at[0]);
    g.y.push(at[1]);
    g.height.push(height);
    g.floor.push(floor);
    g.kind.push(kind);
    g.cell.push(cell);
    g.room.push(room?.id ?? '');
    g.roomKind.push(room?.kind ?? '');
    g.next.push([]);
    return g.x.length - 1;
  }

  join(a: number, b: number) {
    if (a === b || this.graph.next[a].includes(b)) return;
    this.graph.next[a].push(b);
    this.graph.next[b].push(a);
  }

  /** The middle of a way between two cells, made once. */
  way(floor: number, edge: readonly [Point, Point], height = heightOf(floor)): number {
    const at: Point = [(edge[0][0] + edge[1][0]) / 2, (edge[0][1] + edge[1][1]) / 2];
    const key = `${floor} ${at[0].toFixed(3)} ${at[1].toFixed(3)}`;
    let id = this.ways.get(key);
    if (id === undefined) this.ways.set(key, id = this.add(at, height, floor, 'way'));
    return id;
  }
}

const middleOf = ([[ax, ay], [bx, by]]: readonly [Point, Point]): [number, number] => [(ax + bx) / 2, (ay + by) / 2];
/** The graph's place in a doorway: on a floor, with its middle there; or -1. */
export const placeAt = (graph: NavGraph, floor: number, x: number, y: number): number => graph.kind.findIndex((kind, id) => kind === 'way' && graph.floor[id] === floor && Math.hypot(graph.x[id] - x, graph.y[id] - y) < 0.01);

/** The graph of a castle's floor plan, with each open stairwell as one room, as `Storeys` has it. */
export function buildNavGraph(storeys: Storeys): NavGraph {
  const { plan } = storeys;
  const b = new Builder();
  const centre = (cell: string): Point => storeys.cells.get(cell)!.centre;
  const roomAt = (floor: number, cell: string) => {
    const filling = storeys.at(floor, cell);
    return typeof filling === 'object' ? filling : undefined;
  };

  /** The height of the floor in a cell: in a sunken hall further down, and on the steps into one where the steps say. */
  const floorOf = (floor: number, cell: string) => {
    const sunken = floor === 1 ? storeys.sunken.get(cell) : undefined;
    return sunken?.steps ? NaN : heightOf(floor) - (sunken?.depth ?? 0);
  };

  // The places to stand: every cell of every room on the floor it is entered on, but for stairs; and each landing of an
  // open stairwell, on its own floor.
  const landings = new Set(plan.stairwells.flatMap(({ landings: own, from }) => own.map((cell, i) => `${from + i} ${cell}`)));
  const wells = new Set(plan.stairwells.flatMap(({ cells }) => cells));
  // Nobody stands in the middle of a light well: one goes round it, by the corners of its cell.
  const lightWells = new Map((plan.underground?.lightWells ?? []).map(({ cell, at }) => [cell, storeys.cells.get(cell)!.cell.outline.map(([x, y]) => ({
    corner: [x, y] as const, id: b.add([at[0] + (x - at[0]) * ROUND_WELL, at[1] + (y - at[1]) * ROUND_WELL], heightOf(1), 1, 'round'),
  }))]));
  for (const corners of lightWells.values()) corners.forEach(({ id }, i) => b.join(id, corners[(i + 1) % corners.length].id));
  for (const room of plan.rooms) {
    if (STAIR_ROOMS.has(room.kind)) continue;
    for (const cell of room.cells) {
      if (wells.has(cell) && room.kind === 'stairwell') continue;
      if (room.floor === 1 && lightWells.has(cell)) continue;
      b.cells.set(`${room.floor} ${cell}`, b.add(centre(cell), floorOf(room.floor, cell), room.floor, 'cell', room, cell));
    }
  }
  for (const key of landings) {
    const [floor, cell] = [Number(key.split(' ')[0]), key.split(' ')[1]];
    const room = roomAt(floor, cell);
    if (room) b.cells.set(key, b.add(centre(cell), heightOf(floor), floor, 'cell', room, cell));
  }

  // Through each way between two of them.
  for (const { floor, between: [one, other], edge } of plan.openings) {
    const [p, q] = [b.cells.get(`${floor} ${one}`), b.cells.get(`${floor} ${other}`)];
    const round = floor === 1 ? [one, other].flatMap((cell) => lightWells.get(cell) ?? []) : [];
    if (round.length > 0) {
      const way = b.way(floor, edge);
      for (const { corner, id } of round) if (edge.some((at) => Math.hypot(at[0] - corner[0], at[1] - corner[1]) < 1e-6)) b.join(id, way);
      for (const place of [p, q]) if (place !== undefined) b.join(way, place);
      continue;
    }
    if (p === undefined || q === undefined) continue;
    const [here, there] = [floorOf(floor, one), floorOf(floor, other)];
    // At the foot of the steps into a sunken hall one is on its floor, and at their head on the ground floor.
    const way = b.way(floor, edge, Number.isNaN(here) ? there : Number.isNaN(there) ? here : Math.max(here, there));
    b.join(p, way);
    b.join(way, q);
  }

  // An outside stair stands on the middle of its court's cells, where the walks go. In a castle that somebody is to be
  // sprung from, there are more ways past it, by the cells' corners: `clearJoins` leaves those that are open.
  if (plan.recipe.frees) {
    const stairs = new Set(plan.walkways.filter(({ kind }) => kind === 'outsideStair').flatMap(({ sides }) => sides.map(({ cell }) => cell)));
    const corners = new Map([...stairs].flatMap((cell) => {
      const middle = b.cells.get(`1 ${cell}`);
      if (middle === undefined) return [];
      const { centre: [cx, cy], cell: { outline } } = storeys.cells.get(cell)!;
      const round = outline.map(([x, y]) => b.add([cx + (x - cx) * ROUND_STAIR, cy + (y - cy) * ROUND_STAIR], heightOf(1), 1, 'round'));
      round.forEach((id, i) => { b.join(id, round[(i + 1) % round.length]); b.join(id, middle); });
      return [[cell, [middle, ...round]] as const];
    }));
    const { x, y } = b.graph;
    for (const { floor, between, edge: [from, to] } of plan.openings) {
      if (floor !== 1 || !between.some((cell) => corners.has(cell))) continue;
      const ends = between.map((cell) => corners.get(cell) ?? [b.cells.get(`1 ${cell}`)].filter((id) => id !== undefined));
      // Into a stair there is only the middle of its door.
      const isDoor = ends.some((own) => own.length === 0);
      const ways = [b.way(1, [from, to]), ...(isDoor ? [] : PAST_STAIR).map((t) => b.add([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t], heightOf(1), 1, 'way'))];
      for (const way of ways) for (const own of ends) for (const id of own) if (Math.hypot(x[id] - x[way], y[id] - y[way]) < 1.2) b.join(id, way);
    }
  }

  const doorsOf = (floor: number, cells: readonly string[]) => plan.openings.filter((opening) =>
    opening.floor === floor && opening.between.filter((cell) => cells.includes(cell)).length === 1);
  /** A door of a stair, joined to the cell outside it. Undefined where that cell is no place to stand. */
  const door = (floor: number, cells: readonly string[]) => doorsOf(floor, cells).flatMap(({ between, edge }) => {
    const outside = b.cells.get(`${floor} ${between.find((cell) => !cells.includes(cell))}`);
    if (outside === undefined) return [];
    const way = b.way(floor, edge);
    b.join(way, outside);
    return [{ way, edge }];
  });

  for (const { kind, room: roomId, bottom, top, over } of plan.stairs) {
    const room = plan.rooms.find(({ id }) => id === roomId) ?? roomAt(bottom.floor, bottom.cell);
    if (kind === 'flight') {
      // From landing to landing, over the corner half way up, as the route checks walk it.
      const [from, to] = [b.cells.get(`${bottom.floor} ${bottom.cell}`), b.cells.get(`${top.floor} ${top.cell}`)];
      if (from === undefined || to === undefined) continue;
      const steps = over!.map((cell, k) => b.add(centre(cell), k === 1 ? heightOf(bottom.floor) + 1 : NaN, bottom.floor, 'stair', room));
      [from, ...steps, to].forEach((id, k, all) => { if (k > 0) b.join(all[k - 1], id); });
      continue;
    }
    const cells = room?.cells ?? [bottom.cell];
    const [feet, heads] = [door(bottom.floor, cells), door(top.floor, cells)];
    if (kind === 'straight') {
      // Up the middle of the flight: from its foot to the edge between its two cells, and on up to its head.
      const middle = plan.openings.find((opening) => opening.floor === bottom.floor && opening.between.every((cell) => cells.includes(cell)));
      const half = middle && b.add([(middle.edge[0][0] + middle.edge[1][0]) / 2, (middle.edge[0][1] + middle.edge[1][1]) / 2], NaN, bottom.floor, 'stair', room);
      for (const foot of feet) {
        for (const head of heads) {
          if (half === undefined) b.join(foot.way, head.way);
          else {
            b.join(foot.way, half);
            b.join(half, head.way);
          }
        }
      }
      continue;
    }
    // A spiral, once round anticlockwise from its door below to its door above.
    const [x, y] = centre(bottom.cell);
    for (const foot of feet) {
      const [dx, dy] = [(foot.edge[0][0] + foot.edge[1][0]) / 2, (foot.edge[0][1] + foot.edge[1][1]) / 2];
      const start = Math.atan2(dy - y, dx - x);
      const ring = Array.from({ length: 9 }, (_, k) => {
        const angle = start + (k * Math.PI) / 4;
        return b.add([x + SPIRAL_RADIUS * Math.cos(angle), y + SPIRAL_RADIUS * Math.sin(angle)], NaN, bottom.floor, 'stair', room);
      });
      [foot.way, ...ring].forEach((id, k, all) => { if (k > 0) b.join(all[k - 1], id); });
      for (const head of heads) b.join(ring[8], head.way);
    }
  }
  const { dungeon, gate } = plan;
  const atGate = b.cells.get(`${gate.floor} ${gate.cell}`);
  const cameTo = (own: string | undefined) => { const places = own === undefined ? [] : b.graph.room.flatMap((room, id) => (room === own ? [id] : [])); return atGate !== undefined && places.length ? { gate: atGate, places } : undefined; };
  const [inJail, inVault] = [cameTo(dungeon?.room), cameTo(plan.strongroom?.room)];
  const jail = { ...(inJail && { jail: inJail }), ...(inVault && { vault: inVault }) };
  const walled = plan.walledUp && placeAt(b.graph, plan.walledUp.floor, ...middleOf(plan.walledUp.edge));
  const strong = plan.strongroom && placeAt(b.graph, plan.strongroom.floor, ...middleOf(plan.strongroom.edge));
  const wall = { ...(walled === undefined || walled < 0 ? {} : { walled }), ...(strong === undefined || strong < 0 ? {} : { strong }) };
  if (!plan.passages?.length) return { ...b.graph, ...jail, ...wall };
  // The places along each passage are joined to nothing here: nobody walks there who is not told to.
  const passages = plan.passages.flatMap(({ id, kind, from, to, line }) => {
    const ends = [from, to].map(({ floor, cell }) => b.cells.get(`${floor} ${cell}`));
    if (ends[0] === undefined || ends[1] === undefined) return [];
    const places = line.map(([x, y, height]) => b.add([x, y], height, Math.max(1, Math.round(height / 2) + 1), 'passage'));
    return [{ id, kind, places, ends: [ends[0], ends[1]] as const }];
  });
  return { ...b.graph, ...jail, ...wall, passages };
}

/** The places joined to `from`, it among them: those a guard can get to. Not through `shut`, if that is given. */
export function reachable(graph: NavGraph, from: number, shut?: number): Set<number> {
  const seen = new Set([from]);
  const queue = [from];
  while (queue.length) for (const next of graph.next[queue.pop()!]) if (!seen.has(next) && next !== shut) {
    seen.add(next);
    queue.push(next);
  }
  return seen;
}

/** How far it is to walk from one place to the next, counting a climb as level ground. */
export const stepLength = (graph: NavGraph, a: number, b: number): number => Math.hypot(graph.x[a] - graph.x[b], graph.y[a] - graph.y[b]);

/** The shortest walk between two places, both ends included, or undefined if there is none. A* on plan distance. */
export function findPath(graph: NavGraph, from: number, to: number): number[] | undefined {
  return search(graph, from, (id) => id === to, (id) => Math.hypot(graph.x[id] - graph.x[to], graph.y[id] - graph.y[to]));
}

/** The shortest walk from a place to the nearest of some others. With `weigh`, each step counts for so many times its length, by the place that it is to. */
export function findPathToAny(graph: NavGraph, from: number, to: ReadonlySet<number>, weigh?: (id: number) => number): number[] | undefined {
  return search(graph, from, (id) => to.has(id), () => 0, weigh);
}

function search(graph: NavGraph, from: number, isGoal: (id: number) => boolean, guess: (id: number) => number, weigh: (id: number) => number = () => 1): number[] | undefined {
  const cost = new Map([[from, 0]]);
  const cameFrom = new Map<number, number>();
  // A binary heap of [estimate, place].
  const heap: [number, number][] = [[guess(from), from]];
  const push = (item: [number, number]) => {
    heap.push(item);
    for (let i = heap.length - 1; i > 0;) {
      const parent = (i - 1) >> 1;
      if (heap[parent][0] <= heap[i][0]) break;
      [heap[parent], heap[i]] = [heap[i], heap[parent]];
      i = parent;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        const [l, r] = [i * 2 + 1, i * 2 + 2];
        let least = i;
        if (l < heap.length && heap[l][0] < heap[least][0]) least = l;
        if (r < heap.length && heap[r][0] < heap[least][0]) least = r;
        if (least === i) break;
        [heap[least], heap[i]] = [heap[i], heap[least]];
        i = least;
      }
    }
    return top;
  };
  const done = new Set<number>();
  while (heap.length) {
    const [, at] = pop();
    if (isGoal(at)) {
      const path = [at];
      while (path[0] !== from) path.unshift(cameFrom.get(path[0])!);
      return path;
    }
    if (done.has(at)) continue;
    done.add(at);
    for (const next of graph.next[at]) {
      if (next === graph.walled) continue;
      const through = cost.get(at)! + stepLength(graph, at, next) * weigh(next);
      if (through < (cost.get(next) ?? Infinity)) {
        cost.set(next, through);
        cameFrom.set(next, at);
        push([through + guess(next), next]);
      }
    }
  }
  return undefined;
}

/** The length of a walk through these places. */
export const pathLength = (graph: NavGraph, path: readonly number[]): number =>
  path.reduce((sum, id, i) => (i === 0 ? 0 : sum + stepLength(graph, path[i - 1], id)), 0);

/** How far it is to walk from one place to every other within `limit`. */
export function distancesFrom(graph: NavGraph, from: number, limit = Infinity): Map<number, number> {
  const far = new Map([[from, 0]]);
  const done = new Set<number>();
  const open = [from];
  while (open.length) {
    // Small graphs: the nearest open place, found by looking.
    let best = 0;
    for (let i = 1; i < open.length; i++) if (far.get(open[i])! < far.get(open[best])!) best = i;
    const at = open.splice(best, 1)[0];
    if (done.has(at)) continue;
    done.add(at);
    for (const next of graph.next[at]) {
      if (next === graph.walled) continue;
      const through = far.get(at)! + stepLength(graph, at, next);
      if (through <= limit && through < (far.get(next) ?? Infinity)) {
        far.set(next, through);
        open.push(next);
      }
    }
  }
  return far;
}

/** What is met: the player's level answers this. */
export interface Solid {
  nearest(x: number, z: number, bottom: number, top: number, radius: number): unknown;
  /** The height of the floor there, between two heights, if the level can say. */
  surfaceBelow?(x: number, z: number, from: number, to: number): number | undefined;
}

/** Whether something solid stands on the level join a-b: a guard's body, 0.2 m round, from over a step to its head. */
export function isBlocked(graph: NavGraph, level: Solid, a: number, b: number): boolean {
  const [ha, hb] = [graph.height[a], graph.height[b]];
  // Up a stair the steps themselves would be met; stairs are walked as the castle's route checks walk them.
  if (Number.isNaN(ha) || Number.isNaN(hb) || ha !== hb) return false;
  const steps = Math.ceil(Math.hypot(graph.x[b] - graph.x[a], graph.y[b] - graph.y[a]) / 0.1);
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const [x, y] = [graph.x[a] + (graph.x[b] - graph.x[a]) * t, graph.y[a] + (graph.y[b] - graph.y[a]) * t];
    if (level.nearest(x, -y, ha + 0.21, ha + 0.85, 0.1)) return true;
  }
  return false;
}

/** The graph with those joins put back, for a way that is told room by room: a room is only furnished so that one can go round what stands in it. */
export function withStoodOn(graph: NavGraph): NavGraph {
  if (!graph.stoodOn?.length) return graph;
  const next = graph.next.map((own) => [...own]);
  for (const [a, b] of graph.stoodOn) { next[a].push(b); next[b].push(a); }
  return { ...graph, next };
}

/**
 * Takes away every join that furniture, a fountain or the crown stands on, a few at a time so that a phone's page never
 * stops for it. Each call works for about `ms` milliseconds and says whether it is done. If that would cut the jail or the
 * strongroom off from the gate, what stands on the way there is walked round, last of all and in one go.
 */
export function clearJoins(graph: NavGraph, level: Solid): (ms: number) => boolean {
  let a = 0;
  const cut: [number, number][] = [];
  const stoodOn = ((graph as { stoodOn?: (readonly [number, number])[] }).stoodOn ??= []);
  return (ms) => {
    const until = performance.now() + ms;
    for (; a < graph.next.length; a++) {
      if (performance.now() > until) return false;
      for (const b of [...graph.next[a]]) {
        if (b < a || a === graph.strong || b === graph.strong || !isBlocked(graph, level, a, b)) continue;
        cut.push([a, b]);
        stoodOn.push([a, b]);
        graph.next[a].splice(graph.next[a].indexOf(b), 1);
        graph.next[b].splice(graph.next[b].indexOf(a), 1);
      }
    }
    const all = cut.splice(0);
    for (const own of all.length ? [graph.jail, graph.vault] : []) {
      if (!own) continue;
      // What is walled up is no way to it, till it is broken through.
      const seen = reachable(graph, own.gate, graph.walled);
      if (!own.places.some((id) => seen.has(id) && graph.kind[id] === 'cell')) joinRound(graph, level, all, own.gate, own.places);
    }
    return true;
  };
}
