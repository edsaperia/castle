// High bridges whose middle is of timber, in two halves on chains, which are let down at night (#306). A heist's castle has them;
// they are up, but for one that its plan has Bat pull a rope over and Fox walk (`withRopeWalk`, `src/heist/games/balance.ts`), who
// then throws the lever on the far side for everybody else. The timber is the whole of a short bridge, and the middle of a long one.
import { distance } from '../architecture/plan';
import type { Point } from '../grid/grid';
import type { Machine, Part } from '../machines/machine';
import type { Vec } from '../play/vec';
import type { Strung } from '../ropes/stringing';
import { metres } from '../scale';
import { SPIT } from '../spitMeasures';
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Footprint } from './footprint';
import { FLOOR } from './measures';
import { isBuilt, type Storeys } from './storeys';

/** To the right as one goes off the bridge, or to the left. */
type Side = 1 | -1;

export interface DrawnBridge {
  /** Its name among the castle's machines. */
  readonly name: string;
  /** The bridge's own room. */
  readonly room: string;
  readonly floor: number;
  /** The bays that are of timber, in order. */
  readonly cells: readonly string[];
  /** The middles of its two edges. */
  readonly near: Point;
  readonly far: Point;
  /** The room that each edge is in, or the bridge's own. */
  readonly nearRoom: string;
  readonly farRoom: string;
  /** Half its width. */
  readonly half: number;
  /** Which side of the way each end's lever stands on: the one that the way does not turn to. */
  readonly sides: readonly [Side, Side];
}

/** No more bays of timber than this, 10 m; a bay is square, and so long. */
const MOST = 3;
const BAY = 1 + Math.SQRT1_2;
/** Its planks are so far under the edge of the stone, and it is so much narrower than the stone. */
export const DECK = { under: 0.01, inside: 0.16 } as const;
/** What holds it down, which is mended by either lever: its chains' drum. */
export const WINCH = 'winch';
export const LEVERS = ['near lever', 'far lever'] as const;
/** The rope is tied so far back from each edge, and so high; one stands so much further back. */
const ROPE = { back: metres(1), up: metres(0.1), stands: metres(0.5) } as const;
/** The lever's post, on the far side: so far aside, so far past the edge, half as thick, and so high. Whoever comes off the rope is within reach of it. */
export const POST = { aside: 0.6, past: 0.52, half: 0.055, high: metres(1.72) } as const;

/** Those that a heist's castle has. `isCarried` says whether a vault of the castle's holds a cell up, which nothing can be taken out of. */
export function chooseDrawnBridges(storeys: Storeys, isCarried: (floor: number, cell: string) => boolean): DrawnBridge[] {
  const { plan } = storeys;
  if (!plan.critical) return [];
  const roomAt = new Map(plan.rooms.flatMap(({ id, floor, cells }) => cells.map((cell) => [`${floor} ${cell}`, id] as const)));
  return plan.rooms.filter(({ kind, floor }) => kind === 'bridge' && floor > 1).flatMap(({ id: room, floor, cells }, n): DrawnBridge[] => {
    const own = new Set(cells);
    // Every way over a bay from one side straight to the other, where both are open.
    const over = cells.flatMap((cell): { cell: string; from: Point; to: Point; before: string; after: string }[] => {
      const { sides, centre: [cx, cy] } = storeys.cells.get(cell)!;
      if (sides.length !== 4 || isBuilt(storeys.at(floor - 1, cell)) || isCarried(floor - 1, cell)) return [];
      const ways = plan.openings.filter((way) => way.floor === floor && way.between.includes(cell)).map(({ edge: [[ax, ay], [bx, by]], between }) => ({ at: [(ax + bx) / 2, (ay + by) / 2] as Point, beyond: between.find((one) => one !== cell)! }));
      return ways.flatMap(({ at, beyond }) => ways.filter((other) => Math.hypot(at[0] + other.at[0] - 2 * cx, at[1] + other.at[1] - 2 * cy) < 0.01 && Math.abs(distance(at, other.at) - BAY) < 0.01).map((other) => ({ cell, from: at, to: other.at, before: beyond, after: other.beyond })));
    });
    let best: DrawnBridge | undefined;
    for (const start of over) {
      const line = [start];
      for (;;) {
        const last = line.at(-1)!;
        const next = over.find(({ cell, from, to }) => cell === last.after && distance(from, last.to) < 0.01 && distance([to[0] - from[0], to[1] - from[1]], [last.to[0] - last.from[0], last.to[1] - last.from[1]]) < 0.01);
        if (!next) break;
        line.push(next);
      }
      // With three or more in a line, one is left of stone at each end.
      const count = line.length;
      const many = count < 3 ? count : Math.min(MOST, count - 2);
      const at = count < 3 ? 0 : Math.floor((count - many) / 2);
      if (best && many <= best.cells.length) continue;
      const bays = line.slice(at, at + many);
      const roomOf = (cell: string) => (own.has(cell) ? room : roomAt.get(`${floor} ${cell}`));
      const [nearRoom, farRoom] = [roomOf(bays[0].before), roomOf(bays.at(-1)!.after)];
      const [near, far] = [bays[0].from, bays.at(-1)!.to];
      if (nearRoom && farRoom) best = { name: `high bridge ${n + 1}`, room, floor, cells: bays.map(({ cell }) => cell), near, far, nearRoom, farRoom, half: BAY / 2 - DECK.inside, sides: [asideOf(plan, floor, bays[0].before, near, far), asideOf(plan, floor, bays.at(-1)!.after, far, near)] };
    }
    return best ? [best] : [];
  });
}

/** The side of an end that is further from every way on through the cell beyond it. */
function asideOf(plan: FloorPlan, floor: number, beyond: string, edge: Point, other: Point): Side {
  const { way } = overIt({ near: other, far: edge });
  const ways = plan.openings.filter((one) => one.floor === floor && one.between.includes(beyond)).map(({ edge: [[ax, ay], [bx, by]] }): Point => [(ax + bx) / 2, (ay + by) / 2]);
  const room = (side: Side) => Math.min(...ways.filter((to) => distance(to, edge) > 0.01).map((to) => distanceToSegment(postAt(edge, way, side), edge, to)));
  return room(-1) > room(1) + 0.01 ? -1 : 1;
}

function distanceToSegment([x, y]: Point, [ax, ay]: Point, [bx, by]: Point): number {
  const [dx, dy] = [bx - ax, by - ay];
  const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(ax + dx * k - x, ay + dy * k - y);
}

/** The machines that a castle's recipe asked for: all but its high bridges, which any heist's castle can have. */
export const askedMachines = ({ machines }: { readonly machines: readonly Machine[] }): Machine[] => machines.filter(({ parts }) => !parts.some(({ id }) => id === WINCH));

/** The same bridge, come to from its other side. */
export const fromBehind = ({ near, far, nearRoom, farRoom, cells, sides: [here, there], ...own }: DrawnBridge): DrawnBridge => ({ ...own, sides: [there, here], near: far, far: near, nearRoom: farRoom, farRoom: nearRoom, cells: [...cells].reverse() });

/** Whether a cell on a floor is a timber bay of one of them. */
export const isTimber = (bridges: readonly Pick<DrawnBridge, 'floor' | 'cells'>[], floor: number, cell: string | undefined): boolean => cell !== undefined && bridges.some((bridge) => bridge.floor === floor && bridge.cells.includes(cell));

/** The way over it, in plan, of length 1, and how long the gap is. */
export function overIt({ near, far }: Pick<DrawnBridge, 'near' | 'far'>): { way: Point; long: number } {
  const long = distance(near, far);
  return { way: [(far[0] - near[0]) / long, (far[1] - near[1]) / long], long };
}
const heightOf = ({ floor }: Pick<DrawnBridge, 'floor'>) => (floor - 1) * FLOOR;

/** The rope that Bat pulls tight over it, from a little back on this side to a little back on that one. */
export function ropeOver(bridge: DrawnBridge): Strung {
  const { way: [wx, wy] } = overIt(bridge);
  const at = ([x, y]: Point, on: number, up: number): Vec => ({ x: x + wx * on, y: heightOf(bridge) + up, z: -(y + wy * on) });
  const { near, far } = bridge;
  return {
    ends: [{ at: at(near, -ROPE.back, ROPE.up), by: 'hook' }, { at: at(far, ROPE.back, ROPE.up), by: 'hook' }],
    stands: { top: at(near, -ROPE.back - ROPE.stands, 0), foot: at(far, ROPE.back + ROPE.stands, 0) },
  };
}

/** Where the post of each of its levers stands, in plan: aside from the way, just past each edge. */
export function postsOf(bridge: Pick<DrawnBridge, 'near' | 'far' | 'sides'>): readonly [Point, Point] {
  const { near, far, sides } = bridge;
  const { way: [wx, wy] } = overIt(bridge);
  return [postAt(near, [-wx, -wy], sides[0]), postAt(far, [wx, wy], sides[1])];
}
/** Where whoever throws a lever of it stands and hangs, for nothing else to stand there: by the post and on past it, in the room that it is in. */
export function leverSpots(bridge: DrawnBridge): { room: string; own: Footprint }[] {
  const { way: [wx, wy] } = overIt(bridge);
  return postsOf(bridge).map(([x, y], i) => {
    const out = i ? 1 : -1;
    return { room: i ? bridge.farRoom : bridge.nearRoom, own: { at: [x + wx * out * SPOT.on, y + wy * out * SPOT.on], run: [wx, wy], long: SPOT.long, wide: SPOT.wide } };
  });
}
/** So far on from the post is the middle of it, and so far it goes from there along the way and to each side: 1.6 m by 1.4 m. */
const SPOT = { on: 0.25, long: 0.4, wide: 0.35 } as const;
/** `way` is the way off the bridge. */
const postAt = ([x, y]: Point, [wx, wy]: Point, side: Side): Point => [x + wx * POST.past - side * wy * POST.aside, y + wy * POST.past + side * wx * POST.aside];

/** What works it, as one of the castle's machines: down, as one finds it without a heist. */
export function bridgeWorks(bridge: DrawnBridge, isIndoors: (room: string) => boolean): Machine {
  const { way: [wx, wy], long } = overIt(bridge);
  const y = heightOf(bridge);
  const place = ([px, py]: Point, on: number, aside: number, up: number): Vec => ({ x: px + wx * on - wy * aside, y: y + up, z: -(py + wy * on + wx * aside) });
  /** Facing on over it, and back. */
  const [on, back] = [Math.atan2(wx, -wy), Math.atan2(-wx, wy)];
  // Each half goes down by itself, and comes up on its chains, one a little after the other.
  const leaf = (id: string, at: Vec, yaw: number, after: number): Part => ({ id, kind: 'works', what: 'bridge leaf', room: null, at, yaw, size: long / 2, needs: ['pulling'], by: [WINCH], after, rate: 0.4, ends: true, starts: 1, back: 0.7 });
  const lever = (id: string, room: string, edge: Point, out: 1 | -1, side: Side): Part => ({
    id, kind: 'lever', what: 'on a post', room: isIndoors(room) ? room : null, at: place(edge, out * (POST.past + POST.half), out * side * POST.aside, metres(SPIT.lever.up)), yaw: out > 0 ? on : back, size: metres(SPIT.lever.long),
    needs: ['pulling'], by: [WINCH], rate: 2.5, ends: true,
  });
  return { name: bridge.name, parts: [
    { id: WINCH, kind: 'drum', room: null, at: place(bridge.near, 0, 0, -0.5), yaw: on, size: 0.1, reach: 0.3, rate: 0 },
    lever(LEVERS[0], bridge.nearRoom, bridge.near, -1, bridge.sides[0]),
    lever(LEVERS[1], bridge.farRoom, bridge.far, 1, bridge.sides[1]),
    // A drawbridge lies along the way against the one it faces.
    leaf('near leaf', place(bridge.near, 0, 0, 0), back, 0.3),
    leaf('far leaf', place(bridge.far, 0, 0, 0), on, 0.7),
  ] };
}
