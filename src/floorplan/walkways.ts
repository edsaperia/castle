// Walkways at height and cloisters, put on a plan once it is finished: galleries round halls, balconies, stairs up the
// walls of courts, and vaulted walks round gardens. Nothing the routes go through is touched, and no new way round is made:
// where a walkway joins two parts of the castle, the room it leads to loses the door it had.
import { direction, distance } from '../architecture/plan';
import { planCellsOf, type PlanCell, type Side } from '../architecture/planCells';
import type { Point } from '../grid/grid';
import type { Walkways } from '../recipe/recipe';
import { createRng, type Rng } from '../rng';
import { MOTIONS, type Motion } from '../symmetry/symmetry';
import type { Cloister, FloorPlan, Opening, Room, RoomKind, WallSide, Walkway } from './floorPlan';

/** How far a walkway's outer edge is from the middle of the wall it runs along: 1.6 m. */
export const WALKWAY_REACH = 0.8;
/** An outside stair goes this far along for each storey it climbs: steps of 20 cm, each 30 cm deep. */
const RUN = 3;
/** Clear ground before the foot of a stair. */
const BEFORE_FOOT = 0.6;
/** Clear ground beside a stair, for people to pass it: 1.1 m, and the thickness of a wall. */
const TO_PASS = 0.67;
/** Half of what is level before a door at the head of a stair. */
const HALF_LANDING = 0.55;

/** The most of each kind. */
const MOST: Record<Walkways, Record<Walkway['kind'], number>> = {
  none: { gallery: 0, balcony: 0, outsideStair: 0 },
  some: { gallery: 2, balcony: 5, outsideStair: 2 },
  many: { gallery: 8, balcony: 14, outsideStair: 4 },
};
/** Balconies keep this far from each other. */
const BALCONIES_APART = 5;
/** Nothing hangs over the way in to a gate. */
const FROM_GATE = 6;
const STAIRS: readonly RoomKind[] = ['stairTower', 'straightStair', 'stairwell'];

/** One side of an open cell that has a wall. */
interface Step { cell: string; i: number; side: Side }
type Link = readonly [string, string];

/** With `overlooks`, the places that are to look down into another, whatever else there is to be: each has a gallery with a door from it. */
export function addWalkways(plan: FloorPlan, overlooks: readonly { from: string; over: string }[] = []): FloorPlan {
  const { walkways, cloisters } = plan.recipe;
  if (walkways === 'none' && cloisters === 0 && overlooks.length === 0) return plan;
  return new Planner(plan).add(overlooks);
}

/** A stretch of a walkway's deck: along which of its sides, from where to where, and how high at each end over the plan's ground. */
export interface DeckPiece { side: number; from: number; to: number; low: number; high: number }

const FLOOR = 2;
const turnAt = (one: WallSide, next: WallSide) => {
  const [[ax, ay], [bx, by]] = [direction(...one.edge), direction(...next.edge)];
  return Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
};
/** Whether a walkway goes on round a corner into its next side, turning towards its open side as in the corner of a court. */
const isInnerCorner = (one: WallSide | undefined, next: WallSide | undefined) => one !== undefined && next !== undefined && turnAt(one, next) > 0.1;

/**
 * An outside stair's deck, from its foot up. It is level in the corners it turns and before its door. `along` its sides is
 * measured from where each starts. What there is to spare is left clear before its foot; that is below 0 if there is not enough.
 */
export function stairDeck({ sides, floor, footFirst, doors }: Pick<Walkway, 'sides' | 'floor' | 'footFirst' | 'doors'>): { pieces: DeckPiece[]; spare: number } {
  const order = sides.map((_, i) => (footFirst ? i : sides.length - 1 - i));
  const rise = (floor - 1) * FLOOR;
  const [run, last] = [(floor - 1) * RUN, order.at(-1)!];
  const doorAt = (() => {
    const { edge: [from, to] } = sides[last];
    const [p, q] = doors[0].edge;
    return distance(from, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]) / distance(from, to);
  })();
  /** Where each side can be climbed, the way it is climbed: how far from its lower end, and to where. */
  const free = order.map((i) => {
    const length = distance(...sides[i].edge);
    const [before, after] = [isInnerCorner(sides[i - 1], sides[i]), isInnerCorner(sides[i], sides[i + 1])].map((is) => (is ? WALKWAY_REACH : 0));
    const [start, end] = footFirst ? [before, length - after] : [after, length - before];
    const door = (footFirst ? doorAt : 1 - doorAt) * length;
    return { i, length, start, end: i === last ? Math.min(end, door - HALF_LANDING) : end };
  });
  const spare = free.reduce((sum, { start, end }) => sum + Math.max(0, end - start), 0) - run;
  const pieces: DeckPiece[] = [];
  const add = (i: number, length: number, start: number, end: number, low: number, high: number) => {
    if (end - start > 1e-6) pieces.push(footFirst ? { side: i, from: start, to: end, low, high } : { side: i, from: length - end, to: length - start, low: high, high: low });
  };
  let [left, height] = [Math.max(0, spare), 0];
  for (const { i, length, start, end } of free) {
    const skipped = Math.min(left, Math.max(0, end - start));
    left -= skipped;
    const foot = start + skipped;
    if (height > 0) add(i, length, 0, start, height, height);
    if (end > foot) {
      const next = Math.min(rise, height + ((end - foot) / run) * rise);
      add(i, length, foot, end, height, next);
      height = next;
    }
    if (height > 0) add(i, length, Math.max(foot, end), length, height, height);
  }
  return { pieces, spare };
}

/** Whether a place is within an outline, of any shape. */
function isInside(outline: readonly Point[], x: number, y: number): boolean {
  let is = false;
  outline.forEach(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length];
    if ((ay > y) !== (by > y) && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) is = !is;
  });
  return is;
}

class Planner {
  private readonly cells: ReadonlyMap<string, PlanCell>;
  private readonly rng: Rng;
  private readonly at = new Map<string, Room | 'solid'>();
  private rooms: Room[];
  private openings: Opening[];
  private walkways: Walkway[] = [];
  private readonly cloisters: Cloister[] = [];
  private readonly motions: readonly Motion[];
  /** Cells of floors with a walkway in them. */
  private readonly used = new Set<string>();

  constructor(private readonly plan: FloorPlan) {
    this.cells = planCellsOf(plan.floors[0].cuts);
    this.rng = createRng(plan.seed * 6101 + 17);
    this.rooms = plan.rooms.map((room) => ({ ...room }));
    this.openings = plan.openings.slice();
    const { symmetry, symmetryDegree } = plan.recipe;
    this.motions = symmetryDegree === 'full' || symmetryDegree === 'nearly' ? MOTIONS[symmetry] : MOTIONS.none;
    for (const { floor, solid } of plan.floors) for (const cell of solid) this.at.set(`${floor} ${cell}`, 'solid');
    this.fill();
  }

  private fill() {
    for (const room of this.rooms) for (let i = 0; i < room.floorsHigh; i++) for (const cell of room.cells) this.at.set(`${room.floor + i} ${cell}`, room);
  }

  add(overlooks: readonly { from: string; over: string }[]): FloorPlan {
    const { walkways, cloisters } = this.plan.recipe;
    const most = MOST[walkways];
    for (const { from, over } of overlooks) {
      const [room, hall] = [from, over].map((id) => this.rooms.find(({ place }) => place === id));
      if (room && hall && hall.floorsHigh > 1 && room.floor === hall.floor + 1) this.lineHall(hall, room);
    }
    this.layCloisters(cloisters);
    this.climbCourts(most.outsideStair);
    this.lineHalls(most.gallery);
    this.hangBalconies(most.balcony);
    return { ...this.plan, rooms: this.rooms, openings: this.openings, walkways: this.walkways.map((one, i) => ({ ...one, id: `walkway-${i + 1}` })), cloisters: this.cloisters };
  }

  // The plan as it stands.

  private in(floor: number, cell: string | undefined): Room | 'solid' | undefined {
    return cell === undefined ? undefined : this.at.get(`${floor} ${cell}`);
  }

  private isIndoors(there: Room | 'solid' | undefined): there is Room {
    return typeof there === 'object' && !there.openToSky;
  }

  private isBuilt(floor: number, cell: string | undefined): boolean {
    const there = this.in(floor, cell);
    return there === 'solid' || this.isIndoors(there);
  }

  private openingAt(floor: number, one: string, other: string | undefined): Opening | undefined {
    return this.openings.find((opening) => opening.floor === floor && opening.between.includes(one) && other !== undefined && opening.between.includes(other))
      ?? this.walkways.flatMap(({ doors }) => doors).find((door) => door.floor === floor && door.between.includes(one) && other !== undefined && door.between.includes(other));
  }

  /** The next wall along, for a walk that keeps it on the right, through cells that `isOpen` holds for. */
  private stepAfter({ cell, i }: Step, isOpen: (cell: string) => boolean): Step {
    let here = this.cells.get(cell)!;
    let k = (i + 1) % here.sides.length;
    for (let turns = 0; turns < 40; turns++) {
      const side = here.sides[k];
      if (side.beyond === undefined || !isOpen(side.beyond)) return { cell: here.id, i: k, side };
      const beyond = this.cells.get(side.beyond)!;
      const back = beyond.sides.findIndex(({ beyond: other, to }) => other === here.id && distance(to, side.from) < 1e-6);
      here = beyond;
      k = (back + 1) % beyond.sides.length;
    }
    throw new Error('A wall that never ends.');
  }

  /** The walls round a group of cells, each as a ring. */
  private ringsOf(cells: readonly string[]): Step[][] {
    const own = new Set(cells);
    const seen = new Set<string>();
    const rings: Step[][] = [];
    for (const cell of cells) {
      this.cells.get(cell)!.sides.forEach((side, i) => {
        if (side.beyond !== undefined && own.has(side.beyond) || seen.has(`${cell} ${i}`)) return;
        const ring: Step[] = [];
        for (let step: Step = { cell, i, side }; !seen.has(`${step.cell} ${step.i}`); step = this.stepAfter(step, (id) => own.has(id))) {
          seen.add(`${step.cell} ${step.i}`);
          ring.push(step);
        }
        rings.push(ring);
      });
    }
    return rings;
  }

  /** Whether another wall leans in over an end of this one, as beside an octagon, so that a walkway would run out to nothing there. */
  private isPinched(floor: number, { cell, side: { from, to } }: Step): boolean {
    // An octagon that is built up nearly this far may rise into a turret, which the plan does not know of: two storeys at most, and battlements on them.
    const mayRise = (id: string) => this.cells.get(id)!.cell.shape === 'octagon' && [1, 2, 3].some((down) => this.isBuilt(floor - down, id));
    // And one that stands on piers has them at its corners, which are close before the walls next to it.
    const isOnPiers = (id: string) => this.cells.get(id)!.cell.shape === 'octagon' && !this.isBuilt(floor, id) && !this.isUnderSky(floor, id);
    const isWall = (id: string) => this.in(floor, id) !== this.in(floor, cell) || this.in(floor, id) === undefined && mayRise(id) || isOnPiers(id);
    const near = [cell, ...this.cells.get(cell)!.sides.flatMap(({ beyond }) => (beyond !== undefined && !isWall(beyond) ? [beyond] : []))];
    // Its whole breadth is to be over open space, but for its ends, which may be against walls.
    const [[dx, dy], length] = [direction(from, to), distance(from, to)];
    const isOver = ([x, y]: Point) => near.some((id) => isInside(this.cells.get(id)!.cell.outline, x, y));
    return ![0.3, length / 2, length - 0.3].every((along) => [0.2, WALKWAY_REACH].every((out) => isOver([from[0] + dx * along - dy * out, from[1] + dy * along + dx * out])));
  }

  private shuffled<T>(all: readonly T[]): T[] {
    return all.map((one) => ({ one, by: this.rng() })).sort((a, b) => a.by - b.by).map(({ one }) => one);
  }

  // Ways round.

  /** Every way from one room to another, by their ids: through walls, up stairs and along walkways. */
  private links(without?: Opening): Link[] {
    const name = (floor: number, cell: string) => { const room = this.in(floor, cell); return typeof room === 'object' ? room.id : ''; };
    return [
      ...this.openings.filter((one) => one !== without && one.kind !== 'open').map(({ floor, between: [one, other] }): Link => [name(floor, one), name(floor, other)]),
      ...this.plan.stairs.map(({ bottom, top }): Link => [name(bottom.floor, bottom.cell), name(top.floor, top.cell)]),
      ...this.walkways.flatMap(({ over, kind, doors }): Link[] => {
        const ends = doors.map(({ floor, between }) => name(floor, between[0]));
        return [...ends.slice(1).map((end): Link => [ends[0], end]), ...(kind === 'outsideStair' ? [[over!, ends[0]] as Link] : [])];
      }),
    ];
  }

  private reached(links: readonly Link[]): Set<string> {
    const next = new Map<string, string[]>();
    for (const [a, b] of links) {
      next.set(a, [...(next.get(a) ?? []), b]);
      next.set(b, [...(next.get(b) ?? []), a]);
    }
    const seen = new Set([this.rooms.find(({ kind }) => kind === 'gateHall')!.id]);
    for (const here of seen) for (const there of next.get(here) ?? []) seen.add(there);
    return seen;
  }

  /**
   * The door that a room has to lose for it to be reached from another room instead: the one way in to it and to all that
   * hangs from it, which must be none of the topology's own, nor the one door that a spiral stair has there. Nothing if
   * there is no such door.
   */
  private doorToClose(from: Room, to: Room): Opening | undefined {
    if (to.place !== null || to.connection !== null) return undefined;
    // An open stairwell's upper storeys are never listed as reached.
    const before = this.reached(this.links());
    const isStairsOnly = (door: Opening) => door.between.some((cell) => {
      const room = this.in(door.floor, cell);
      return typeof room === 'object' && room.kind === 'stairTower' && this.openings.every((one) => one === door || one.floor !== door.floor || !one.between.includes(cell));
    });
    return this.openings.filter((door) => door.kind !== 'open' && door.between.some((cell) => this.in(door.floor, cell) === to) && !isStairsOnly(door)).find((door) => {
      const reached = this.reached(this.links(door));
      if (!reached.has(from.id) || reached.has(to.id)) return false;
      return this.rooms.every(({ id, place, connection }) => reached.has(id) || !before.has(id) || (place === null && connection === null));
    });
  }

  // Symmetry.

  private imageOf(motion: Motion, id: string): string {
    const [u, v] = id.split(':')[1].split(',').map(Number);
    const [a, b] = [(u + v) / 2, (v - u) / 2];
    const [c, d] = [motion.aa * a + motion.ab * b, motion.ba * a + motion.bb * b];
    return `${(c - d) % 2 === 0 ? 'main' : 'gap'}:${c - d},${c + d}`;
  }

  private pointImage(motion: Motion, [x, y]: Point): Point {
    const [a, b] = [(x + y) / 2, (y - x) / 2];
    const [c, d] = [motion.aa * a + motion.ab * b, motion.ba * a + motion.bb * b];
    return [c - d, c + d];
  }

  private walkwayImage(motion: Motion, { sides, doors, footFirst, ...rest }: Walkway): Walkway {
    const turnsOver = motion.aa * motion.bb - motion.ab * motion.ba < 0;
    const edgeOf = ([p, q]: readonly [Point, Point]): [Point, Point] => {
      const [r, s] = [this.pointImage(motion, p), this.pointImage(motion, q)];
      return turnsOver ? [s, r] : [r, s];
    };
    const moved = sides.map(({ cell, edge }) => ({ cell: this.imageOf(motion, cell), edge: edgeOf(edge) }));
    const image = { ...rest, sides: turnsOver ? moved.reverse() : moved, footFirst: footFirst !== turnsOver, doors: doors.map((door) => ({ ...door, between: door.between.map((cell) => this.imageOf(motion, cell)) as [string, string], edge: edgeOf(door.edge) })) };
    const over = rest.over === null ? undefined : this.in(rest.kind === 'outsideStair' || rest.kind === 'balcony' ? 1 : rest.floor, image.sides[0].cell);
    return { ...image, over: typeof over === 'object' ? over.id : null };
  }

  /** Puts a walkway up together with its images, or leaves everything as it was if any of them has no place. How many there are now. */
  private put(walkway: Walkway, isGood: (one: Walkway) => boolean): number {
    const [walkways, openings, used] = [this.walkways, this.openings, new Set(this.used)];
    const before = walkways.length;
    this.walkways = walkways.slice();
    const done = new Set<string>();
    for (const motion of this.motions) {
      const image = this.walkwayImage(motion, walkway);
      const key = image.sides.map(({ cell, edge: [[x, y]] }) => `${cell} ${x.toFixed(2)} ${y.toFixed(2)}`).sort().join();
      if (done.has(key)) continue;
      done.add(key);
      if (image.sides.some(({ cell }) => [-1, 0].some((down) => this.used.has(`${image.floor + down} ${cell}`))) || !isGood(image) || !this.join(image)) {
        [this.walkways, this.openings] = [walkways, openings];
        this.used.clear();
        for (const one of used) this.used.add(one);
        return 0;
      }
      this.walkways.push(image);
      for (const { cell } of image.sides) for (let floor = image.kind === 'outsideStair' ? 1 : image.floor; floor <= image.floor; floor++) this.used.add(`${floor} ${cell}`);
    }
    return this.walkways.length - before;
  }

  /** Closes the doors that would leave a new way round. Whether that could be done. */
  private join({ kind, over, doors }: Walkway): boolean {
    const roomOf = ({ floor, between }: Opening) => this.in(floor, between[0]) as Room;
    const from = kind === 'outsideStair' ? this.rooms.find(({ id }) => id === over)! : roomOf(doors[0]);
    for (const door of kind === 'outsideStair' ? doors : doors.slice(1)) {
      const to = roomOf(door);
      if (to === from) continue;
      const lost = this.doorToClose(from, to);
      if (!lost) return false;
      this.openings = this.openings.filter((one) => one !== lost);
    }
    return true;
  }

  // Galleries.

  /** Whether a gallery could have a door here into the room behind the wall. */
  private canHaveDoor(floor: number, { cell, side }: Step): boolean {
    const there = this.in(floor, side.beyond);
    return side.length > 0.99 && this.isIndoors(there) && there.floor === floor && !STAIRS.includes(there.kind) && there.kind !== 'topRoom' && !this.openingAt(floor, cell, side.beyond);
  }

  private doorIn(floor: number, { cell, side: { from, to, beyond } }: Step, kind: Opening['kind'] = 'doorway'): Opening {
    return { floor, kind, between: [beyond!, cell], edge: [from, to] };
  }

  private lineHalls(most: number) {
    const halls = this.shuffled(this.rooms.filter(({ kind, floorsHigh, cells, purpose }) => floorsHigh > 1 && cells.length >= 6 && ['greatHall', 'gateHall', 'chamber', 'destinationRoom'].includes(kind) && purpose !== 'chapel'));
    // The largest first, for that is where one is seen best.
    halls.sort((a, b) => b.cells.length * b.floorsHigh - a.cells.length * a.floorsHigh);
    let left = most;
    for (const hall of halls) {
      if (left <= 0) break;
      if (this.walkways.some(({ over }) => over === hall.id)) continue;
      left -= this.lineHall(hall);
    }
  }

  /** A gallery in a hall, with a door into a room if it is for that one. */
  private lineHall(hall: Room, only?: Room): number {
    const floor = hall.floor + 1;
    const own = new Set(hall.cells);
    const rings = this.ringsOf(hall.cells).sort((a, b) => b.length - a.length);
    const [ring] = rings;
    const isRound = rings.length === 1 && this.breadthOf(hall.cells) >= 3 && ring.every((step) => step.side.length > 0.99 && !this.isPinched(floor, step));
    const isGood = ({ sides }: Walkway) => sides.every(({ cell }) => own.has(cell) || this.motions.length > 1);
    const make = (steps: readonly Step[], doors: Opening[], isRing: boolean): Walkway =>
      ({ id: '', kind: 'gallery', over: hall.id, floor, sides: steps.map(({ cell, side: { from, to } }) => ({ cell, edge: [from, to] })), isRing, footFirst: true, doors });
    const tryStretch = (steps: readonly Step[], isRing: boolean): number => {
      const able = this.shuffled(steps.filter((step) => this.canHaveDoor(floor, step) && (!only || this.in(floor, step.side.beyond) === only)));
      // First from what the topology knows, and then on to a room of the castle's own that is then reached this way.
      const isOwn = (step: Step) => { const { place, connection } = this.in(floor, step.side.beyond) as Room; return place === null && connection === null; };
      able.sort((a, b) => Number(isOwn(a)) - Number(isOwn(b)));
      for (const first of able.slice(0, 4)) {
        const from = this.in(floor, first.side.beyond) as Room;
        for (const second of able) {
          const to = this.in(floor, second.side.beyond) as Room;
          if (to === from || !isOwn(second) || distance(first.side.from, second.side.from) < 3) continue;
          const put = this.put(make(steps, [this.doorIn(floor, first), this.doorIn(floor, second)], isRing), isGood);
          if (put) return put;
        }
      }
      for (const first of able.slice(0, 4)) {
        const put = this.put(make(steps, [this.doorIn(floor, first)], isRing), isGood);
        if (put) return put;
      }
      return 0;
    };
    if (isRound && !only && (hall.cells.length > 12 || this.rng() < 0.6)) {
      const put = tryStretch(ring, true);
      if (put) return put;
    }
    // Along one wall, and round a corner of the hall where that gives it a door.
    const count = ring.length;
    const stretches = ring.flatMap((_, start) => [6, 5, 4, 3, 2].filter((size) => size < count - 2).map((size) => Array.from({ length: size }, (_, k) => ring[(start + k) % count])))
      .filter((steps) => {
        const sides = steps.map(({ cell, side: { from, to } }): WallSide => ({ cell, edge: [from, to] }));
        const turns = sides.slice(1).map((side, i) => turnAt(sides[i], side));
        // Whole walls: it stops only in a corner.
        const [before, after] = [ring[(ring.indexOf(steps[0]) + count - 1) % count], ring[(ring.indexOf(steps.at(-1)!) + 1) % count]];
        const isStop = (one: Step, next: Step) => turnAt({ cell: '', edge: [one.side.from, one.side.to] }, { cell: '', edge: [next.side.from, next.side.to] }) > 1;
        return steps.every((step) => step.side.length > 0.99 && !this.isPinched(floor, step)) && turns.every((turn) => Math.abs(turn) < 0.1 || turn > 1) && turns.filter((turn) => turn > 1).length <= 1
          && isStop(before, steps[0]) && isStop(steps.at(-1)!, after);
      });
    // In a hall two cells wide it keeps to one side, and leaves half of the hall open.
    const straightFirst = this.shuffled(stretches).sort((a, b) => b.length - a.length);
    for (const steps of only ? straightFirst : straightFirst.slice(0, 12)) {
      const put = tryStretch(steps, false);
      if (put) return put;
    }
    return 0;
  }

  /** The side of the largest square of cells inside a room. */
  private breadthOf(cells: readonly string[]): number {
    const places = new Set(cells.map((id) => { const [u, v] = id.split(':')[1].split(',').map(Number); return `${(u + v) / 2},${(v - u) / 2}`; }));
    const holds = (key: string, size: number) => {
      const [a, b] = key.split(',').map(Number);
      return Array.from({ length: size * size }, (_, i) => `${a + Math.floor(i / size)},${b + (i % size)}`).every((one) => places.has(one));
    };
    let breadth = 1;
    while ([...places].some((key) => holds(key, breadth + 1))) breadth++;
    return breadth;
  }

  // Balconies.

  /** Whether there is nothing over a floor of a cell. The piers of a bridge high up come down past all that is under it. */
  private isUnderSky(floor: number, cell: string): boolean {
    return this.plan.floors.every((layout) => layout.floor <= floor || this.in(layout.floor, cell) === undefined);
  }

  /** Whether a cell is open air on a floor, with nothing close under it or over it. */
  private isAiry(floor: number, cell: string): boolean {
    const isOpen = (on: number) => {
      const there = this.in(on, cell);
      return there === undefined || typeof there === 'object' && there.kind === 'courtyard';
    };
    return this.in(floor, cell) === undefined && this.isUnderSky(floor, cell) && [floor - 1, floor - 2].every((on) => on < 1 || isOpen(on));
  }

  private isNearGate(floor: number, [x, y]: Point): boolean {
    return floor <= 4 && this.plan.gates.some(({ edge: [p, q] }) => Math.hypot(x - (p[0] + q[0]) / 2, y - (p[1] + q[1]) / 2) < FROM_GATE);
  }

  private hangBalconies(most: number) {
    const middleOf = ({ side: { from, to } }: Step): Point => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    // The walls of a room that a heist's plan asked for are for what it is.
    const found = this.rooms.filter((room) => !room.openToSky && !room.purpose && room.floor > 1 && !STAIRS.includes(room.kind)).flatMap((room) => {
      const inner = this.ringsOf(room.cells).flat();
      return inner.flatMap(({ cell, side }): { room: Room; step: Step; worth: number }[] => {
        const { beyond, from } = side;
        if (beyond === undefined || side.length < 1.5 || !this.isAiry(room.floor, beyond)) return [];
        const i = this.cells.get(beyond)!.sides.findIndex((one) => one.beyond === cell && distance(one.to, from) < 1e-6);
        const step = { cell: beyond, i, side: this.cells.get(beyond)!.sides[i] };
        if (this.isPinched(room.floor, step)) return [];
        // Over a court they are seen the most, and from the great rooms they are used the most.
        const isOverCourt = typeof this.in(1, beyond) === 'object';
        const worth = this.rng() + (isOverCourt ? 0.5 : 0) + (['topRoom', 'destinationRoom', 'greatHall'].includes(room.kind) ? 0.35 : 0) - (room.kind === 'corridor' ? 0.3 : 0);
        return [{ room, step, worth }];
      });
    }).sort((a, b) => b.worth - a.worth);
    let left = most;
    for (const { room, step } of found) {
      if (left <= 0) break;
      const middle = middleOf(step);
      if (this.isNearGate(room.floor, middle)) continue;
      const isNear = ({ kind, floor, sides }: Walkway) => (kind === 'balcony' || kind === 'outsideStair') && Math.abs(floor - room.floor) < 2
        && sides.some(({ edge: [p, q] }) => Math.hypot(middle[0] - (p[0] + q[0]) / 2, middle[1] - (p[1] + q[1]) / 2) < BALCONIES_APART);
      if (this.walkways.some(isNear)) continue;
      const steps = this.widen(room, step);
      const over = this.in(1, step.cell);
      left -= this.put({
        id: '', kind: 'balcony', over: typeof over === 'object' ? over.id : null, floor: room.floor, isRing: false, footFirst: true,
        sides: steps.map(({ cell, side: { from, to } }) => ({ cell, edge: [from, to] })), doors: [this.doorIn(room.floor, step)],
      }, ({ sides, floor, doors }) => sides.every(({ cell }) => this.isAiry(floor, cell)) && this.isIndoors(this.in(floor, doors[0].between[0])) && !this.openingAt(floor, ...doors[0].between));
    }
  }

  /** A balcony's walls: its door's, and now and then those to either side of it, as far as they are the same room's and run straight on. */
  private widen(room: Room, step: Step): Step[] {
    const wanted = this.rng() < 0.45 ? 1 : 3;
    const steps = [step];
    if (wanted === 1) return steps;
    const isOpen = (cell: string) => this.in(room.floor, cell) !== room;
    const goesOn = (one: Step, next: Step) => next.side.length > 1.5 && Math.abs(turnAt({ cell: '', edge: [one.side.from, one.side.to] }, { cell: '', edge: [next.side.from, next.side.to] })) < 0.1
      && this.in(room.floor, next.side.beyond) === room && this.isAiry(room.floor, next.cell) && !this.openingAt(room.floor, next.cell, next.side.beyond) && !this.isPinched(room.floor, next);
    const after = this.stepAfter(step, isOpen);
    if (goesOn(step, after)) steps.push(after);
    const [dx, dy] = direction(step.side.from, step.side.to);
    // The wall before it: the one that this one comes after.
    for (const cell of [step.cell, ...this.cells.get(step.cell)!.sides.flatMap(({ beyond }) => (beyond && isOpen(beyond) ? [beyond] : []))]) {
      const before = this.cells.get(cell)!.sides.findIndex(({ from, to }) => {
        const [ex, ey] = direction(from, to);
        return distance(to, step.side.from) < 1e-6 && ex * dx + ey * dy > 0.99;
      });
      if (before < 0) continue;
      const one: Step = { cell, i: before, side: this.cells.get(cell)!.sides[before] };
      if (goesOn(step, one)) steps.unshift(one);
      break;
    }
    return steps;
  }

  // Stairs up the walls of courts.

  private climbCourts(most: number) {
    let left = most;
    const courts = this.shuffled(this.rooms.filter(({ kind }) => kind === 'courtyard'));
    /** Whether a stair can stand against a wall, up to a floor: stone or rooms behind it with no way through, and air over it. */
    const isBare = (floor: number, { cell, side }: Step) => side.length > 1.5
      && Array.from({ length: floor - 1 }, (_, i) => i + 1).every((on) => this.isBuilt(on, side.beyond) && !this.openingAt(on, cell, side.beyond) && (on === 1 || this.in(on, cell) === undefined))
      && this.in(floor, cell) === undefined && this.isUnderSky(floor, cell);
    /** Whether there is space to walk past one there. */
    const canPass = (court: Room, { cell, i, side: { from, to } }: Step) => {
      const [[dx, dy], length] = [direction(from, to), distance(from, to)];
      const near = [cell, ...this.cells.get(cell)!.sides.flatMap(({ beyond }) => (beyond !== undefined && this.in(1, beyond) === court ? [beyond] : []))];
      // And a little past either end of the wall, where the court goes on there.
      const { sides } = this.cells.get(cell)!;
      const [before, after] = [sides[(i + sides.length - 1) % sides.length], sides[(i + 1) % sides.length]].map(({ beyond }) => (this.in(1, beyond) === court ? 0.3 : -0.1));
      return [-before, length / 2, length + after].every((along) => {
        const [x, y] = [from[0] + dx * along - dy * (WALKWAY_REACH + TO_PASS), from[1] + dy * along + dx * (WALKWAY_REACH + TO_PASS)];
        return near.some((id) => isInside(this.cells.get(id)!.cell.outline, x, y));
      });
    };
    for (const court of courts) {
      if (left <= 0) break;
      if (this.plan.arches.some(({ over, cells }) => over === 'court' && cells.some((cell) => this.in(1, cell) === court))) continue;
      const found = this.ringsOf(court.cells).flatMap((ring) => ring.flatMap((end, at) => [2, 3].flatMap((floor) => [true, false].flatMap((footFirst): Walkway[] => {
        const there = this.in(floor, end.side.beyond);
        if (typeof there !== 'object' || there.floor !== floor || STAIRS.includes(there.kind) || there.place !== null || there.connection !== null || !isBare(floor, end) || !canPass(court, end) || this.isPinched(1, end)) return [];
        if (there.openToSky && there.kind !== 'wallWalk' || this.openingAt(floor, end.cell, end.side.beyond)) return [];
        const door = this.doorIn(floor, end, there.openToSky ? 'arcade' : 'doorway');
        const steps = [end];
        const count = ring.length;
        const onwards = ring[(at + (footFirst ? 1 : count - 1)) % count];
        // It fills the corner past its head, so there can be no door there.
        if (this.openingAt(1, onwards.cell, onwards.side.beyond)) return [];
        for (let k = 1; k < Math.min(8, count - 1); k++) {
          const next = ring[(at + (footFirst ? -k : k) + count * 2) % count];
          const last = steps.at(-1)!;
          const asSide = ({ cell, side: { from, to } }: Step): WallSide => ({ cell, edge: [from, to] });
          const turn = footFirst ? turnAt(asSide(next), asSide(last)) : turnAt(asSide(last), asSide(next));
          if (!isBare(floor, next) || !canPass(court, next) || this.isPinched(1, next) || this.openingAt(floor, next.cell, next.side.beyond) || !(Math.abs(turn) < 0.1 || Math.abs(turn - Math.PI / 2) < 0.1)) break;
          steps.push(next);
          const sides = (footFirst ? [...steps].reverse() : steps).map(asSide);
          const stair: Walkway = { id: '', kind: 'outsideStair', over: court.id, floor, sides, isRing: false, footFirst, doors: [door] };
          if (stairDeck(stair).spare >= BEFORE_FOOT) return [stair];
        }
        return [];
      }))));
      // The wall-walk first, which is higher and goes on.
      const order = this.shuffled(found).sort((a, b) => b.floor - a.floor);
      for (const stair of order.slice(0, 24)) {
        const put = this.put(stair, ({ sides }) => sides.every(({ cell }) => { const there = this.in(1, cell); return typeof there === 'object' && there.kind === 'courtyard'; }));
        if (!put) continue;
        left -= put;
        break;
      }
    }
  }

  // Cloisters.

  private layCloisters(most: number) {
    if (most === 0) return;
    const place = (id: string) => { const [u, v] = id.split(':')[1].split(',').map(Number); return [(u + v) / 2, (v - u) / 2] as const; };
    const idAt = (a: number, b: number) => `${(a - b) % 2 === 0 ? 'main' : 'gap'}:${a - b},${a + b}`;
    const underArches = new Set(this.plan.arches.flatMap(({ cells }) => cells));
    /** Whether there is nothing over the court here for two storeys over a cloister's roof but, at most, a bridge far overhead. */
    const isOpen = (id: string) => !underArches.has(id) && [2, 3].every((floor) => this.in(floor, id) === undefined);
    const found = this.rooms.filter(({ kind, cells }) => kind === 'courtyard' && !this.plan.stairwells.some((well) => cells.includes(well.cells[4]))).flatMap((court) => {
      const open = new Set(court.cells.filter(isOpen).map((id) => place(id).join()));
      const all: { court: Room; corner: readonly [number, number]; size: readonly [number, number]; worth: number }[] = [];
      for (const id of court.cells) {
        const [a, b] = place(id);
        for (let deep = 3; deep <= 6; deep++) {
          for (let wide = 3; wide <= 6; wide++) {
            if (!Array.from({ length: deep * wide }, (_, i) => `${a + Math.floor(i / wide)},${b + (i % wide)}`).every((key) => open.has(key))) continue;
            // As near to square as may be, and a garden larger than one cell.
            all.push({ court, corner: [a, b], size: [deep, wide], worth: Math.min(deep, wide) * 3 + Math.max(deep, wide) + this.rng() });
          }
        }
      }
      return all;
    }).sort((a, b) => b.worth - a.worth);
    let left = most;
    for (const { court, corner: [a, b], size: [deep, wide] } of found) {
      if (left <= 0) break;
      const cells = Array.from({ length: deep * wide }, (_, i) => idAt(a + Math.floor(i / wide), b + (i % wide)));
      const groups = new Map(this.motions.map((motion) => { const image = cells.map((id) => this.imageOf(motion, id)); return [image.slice().sort().join(), image] as const; }));
      const images = [...groups.values()];
      // Each stands in a court that is still whole, and none shares ground with another.
      if (new Set(images.flat()).size !== images.length * cells.length || !images.every((image) => { const own = this.in(1, image[0]); return typeof own === 'object' && own.kind === 'courtyard' && image.every((id) => this.in(1, id) === own && isOpen(id)); })) continue;
      if (this.rooms.every(({ id }) => id !== court.id)) continue;
      for (const image of images) this.layCloister(image, deep, wide);
      left -= images.length;
    }
  }

  /** `cells` are in rows of `wide`. */
  private layCloister(cells: readonly string[], deep: number, wide: number) {
    const court = this.in(1, cells[0]) as Room;
    const isEdge = (i: number) => i < wide || i >= (deep - 1) * wide || i % wide === 0 || i % wide === wide - 1;
    const walk = new Set(cells.filter((_, i) => isEdge(i)));
    const garth = new Set(cells.filter((_, i) => !isEdge(i)));
    const n = this.cloisters.length + 1;
    const own: Room = { ...court, id: `cloister-${n}`, kind: 'cloister', openToSky: false, cells: [...walk] };
    const garden: Room = { ...court, id: `courtyard-garth-${n}`, cells: [...garth] };
    // The rest of the court, which may now be in several pieces.
    const rest = court.cells.filter((id) => !walk.has(id) && !garth.has(id));
    const pieces: Room[] = [];
    const seen = new Set<string>();
    for (const first of rest) {
      if (seen.has(first)) continue;
      const group = [first];
      seen.add(first);
      for (const id of group) {
        for (const { floor, between } of this.openings) {
          if (floor !== 1 || !between.includes(id)) continue;
          const other = between[0] === id ? between[1] : between[0];
          if (rest.includes(other) && !seen.has(other)) {
            seen.add(other);
            group.push(other);
          }
        }
      }
      // Another cloister may have been cut from the same court before.
      let part = pieces.length + 1;
      while (part > 1 && [...this.rooms, ...pieces].some(({ id }) => id === `${court.id}-${part}`)) part++;
      pieces.push({ ...court, id: part === 1 ? court.id : `${court.id}-${part}`, cells: group });
    }
    this.rooms = [...this.rooms.filter((room) => room !== court), own, garden, ...pieces];
    this.fill();
    // Ways in to the garden in the middle of each side of it.
    const across = (i: number, by: number) => [cells[i], cells[i + by]] as const;
    const [midA, midB] = [Math.floor((deep - 1) / 2) * wide, Math.floor((wide - 1) / 2)];
    const ways = [across(midB, wide), across((deep - 2) * wide + midB, wide), across(midA, 1), across(midA + wide - 2, 1)];
    this.openings = this.openings.flatMap((opening): Opening[] => {
      const { floor, between: [one, other] } = opening;
      if (floor !== 1 || opening.kind !== 'open' || !walk.has(one) && !walk.has(other) || walk.has(one) && walk.has(other)) return [opening];
      if (!garth.has(one) && !garth.has(other)) return [{ ...opening, kind: 'arcade' }];
      return ways.some((way) => way.includes(one) && way.includes(other)) ? [{ ...opening, kind: 'arcade' }] : [];
    });
    this.cloisters.push({ id: `cloister-${n}`, walk: own.id, garth: garden.id });
  }
}

/** The ways through walls that are only on walkways, for whoever reads a plan as it is built. */
export const walkwayDoors = ({ walkways }: Pick<FloorPlan, 'walkways'>): Opening[] => walkways.flatMap(({ doors }) => doors);

/** A place on a walkway in plan: so far along one of its sides, and so far out from the wall's middle. */
export function placeOn({ sides }: Pick<Walkway, 'sides'>, side: number, along: number, out: number): Point {
  const [p, q] = sides[side].edge;
  const [dx, dy] = direction(p, q);
  return [p[0] + dx * along - dy * out, p[1] + dy * along + dx * out];
}
