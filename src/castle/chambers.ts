// What the castle's own chambers are for, and where their furniture stands, as plain data (docs/FURNITURE.md). All is
// worked out from the room as it measures, not from its cells: a purpose from its floor's area and its neighbours, and
// places from the free floor. Nothing blocks a window, a fire, a door or its swing, a route, or the way from any door
// to any other, and there is floor to stand on before every piece.
import type { HouseName } from '../houses';
import { HOUSE_ARMS } from '../materials/houseArms';
import type { Colour } from '../materials/surface';
import { squaresToClear, walksOf } from './askedRooms';
import { direction, leftOf } from '../architecture/plan';
import { fitBookshelf } from '../fitting';
import { designsOf, isFreeStanding, sizesOf, type FurnitureKind } from '../furnitureFitting';
import { metres } from '../scale';
import { isJail, isWayThrough, type Room } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { BODY_RADIUS } from '../player/measures';
import type { Timber } from '../props/furnitureWork';
import { away, cornersOf, overlaps, strip, type Footprint } from './footprint';
import { FIREPLACE_BLOCK, type Lamp } from './lamps';
import { lanesOf } from './lanes';
import { handWorksIn, millWorksIn } from './machines/millPlace';
import { spitBodiesIn } from './machines/spitPlace';
import { COLUMN, HALF_WALL, PIER } from './measures';
import type { Side, Storeys } from './storeys';
import { MOST_IN_ROOM, type Living } from './means';

export const PURPOSES = ['bedchamber', 'dressing room', 'study', 'bath room', 'games room', 'parlour', 'store room', 'kitchen', 'library', 'stable', 'dungeon', 'dungeon cell', 'nursery', 'own room', 'bell tower', 'cloister', 'mill', 'strongroom'] as const;
export type Purpose = (typeof PURPOSES)[number];

/** A plain wall that furniture may stand against. */
export interface OpenWall { name: string; side: Side }

export interface PlacedFurniture {
  kind: FurnitureKind | 'Bookshelf' | 'Lectern';
  design: string;
  width: number;
  depth: number;
  height: number;
  /** The middle of its back, and the way its front faces. */
  at: Point;
  facing: number;
  /** The wall behind it, unless it stands out on the floor. */
  wall: string | null;
}

/** The floor of a shaft is this much wider than the shaft. */
const FOOT = 0.045;
/** Room for the player beside anything: their own half width, and a little to spare. */
const WALK = BODY_RADIUS + 0.02;
/** Half the width kept clear along a route. */
const ROUTE = 0.2;
/** Of a square that is to be clear, so much is kept on each side of its middle: a crate is 2.3 m across. */
const CLEAR = 0.6;
/** The floor kept clear before a fire: its hearth, and room to stand. */
const FIRE = { width: 0.95, depth: 0.8 };
const CANDELABRUM = 0.14;
/** What is higher than this would stand in the light of a window beside it. */
const LOW = 0.6;
/** The floor's free places are looked at this far apart. */
const STEP = 0.09;
const HAIR = 0.004;
/** Two floors no further apart than this may have a gap between them that the player goes through: twice what is kept clear on each side. */
const GAP = 0.45;

/** A rectangle by the middle of its back, how far it goes to each side and out from there, and the way it faces. */
const standing = ([x, y]: Point, facing: number, width: number, depth: number, from = 0): Footprint => {
  const [fx, fy] = [Math.cos(facing), Math.sin(facing)];
  return { at: [x + fx * (from + depth / 2), y + fy * (from + depth / 2)], run: [-fy, fx], long: width / 2, wide: depth / 2 };
};
const grown = (one: Footprint, by: number): Footprint => ({ ...one, long: one.long + by, wide: one.wide + by });

export interface FloorOptions {
  storeys: Storeys;
  room: Room;
  hasWindow(floor: number, cell: string, side: number): boolean;
  lamps: readonly Lamp[];
  /** What the room's door leaves take up, standing open. */
  leaves: readonly Footprint[];
  /** Whether every one of its cells is to be walked into, and not only its ways and what stands there. */
  isWhole?: boolean;
  /** Whether the squares of a place that is to be clear are kept so (`squaresToClear`): always, but where the room can't be furnished for its purpose then. */
  isClear?: boolean;
}

/** One room's floor: what is free of it, and what already stands there. */
export class RoomFloor {
  /** Its area, in square units, between the middles of its walls. */
  readonly area: number;
  /** The middles of its ways, a step inside. */
  private readonly ways: Point[] = [];
  private readonly walls: Footprint[] = [];
  private readonly windows: Footprint[] = [];
  private readonly posts: { at: Point; radius: number }[] = [];
  /** Where nothing may stand, though it can be walked. */
  private readonly kept: Footprint[] = [];
  private readonly bodies: Footprint[] = [];
  /** Floor that is used with a piece: none may stand on it, but two pieces may share it. */
  private readonly used: Footprint[] = [];
  // The floor's places, `STEP` apart, by row and then column, with one more round them all that is never free.
  private readonly across: number;
  private readonly corner: Point;
  /** 1 where the player can stand, clear of all that stands there so far. */
  private readonly free: Uint8Array;
  /** Which search last came to each place, and the places it has come to, in order. */
  private readonly seen: Int32Array;
  private readonly queue: Int32Array;
  private search = 0;
  /** The places just inside its ways that are to be walked between. */
  private readonly doors: number[] = [];
  /** The same for the floor beyond a gap too narrow to be sure of here, as beside an open door's leaf: from a way to the gap. */
  private readonly beyond: { door: number; gap: number }[] = [];
  /** For each stretch of floor in `used`, the places on it. */
  private readonly uses: number[][] = [];
  /** Round each of its cells, and round those a route goes through in a chamber that is on the way. */
  private readonly outlines: Point[][];
  private readonly walked: Point[][] = [];
  private taken = 0;

  constructor({ storeys, room, hasWindow, lamps, leaves, isWhole = false, isClear = true }: FloorOptions) {
    const level = storeys.levelCells(room);
    const cells = new Set(level);
    this.outlines = level.map((id) => storeys.cells.get(id)!.sides.map(({ from }) => from));
    const { floor } = room;
    const posts = new Map<string, { at: Point; radius: number }>();
    let area = 0;
    for (const id of level) {
      const { sides } = storeys.cells.get(id)!;
      sides.forEach((side, i) => {
        const { from, to } = side;
        area += (from[0] * to[1] - to[0] * from[1]) / 2;
        const stand = storeys.roundFloor(floor, id, side);
        const isWall = stand.kind !== 'clear';
        for (const at of [from, to]) {
          const key = at.map((k) => k.toFixed(3)).join();
          const radius = (isWall ? PIER : COLUMN) + FOOT;
          if (!posts.has(key) || posts.get(key)!.radius < radius) posts.set(key, { at, radius });
        }
        if (!isWall) return;
        this.walls.push(strip(from, to, HALF_WALL));
        if (hasWindow(floor, id, i)) this.windows.push(strip(from, to, HALF_WALL));
        if (stand.kind !== 'wall' || !stand.opening) return;
        const [nx, ny] = leftOf(direction(from, to));
        const middle: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
        this.ways.push([middle[0] + nx * 0.32, middle[1] + ny * 0.32]);
      });
    }
    this.area = area;
    // In a jail that somebody is to be sprung from, whoever comes goes to its keys, too, wherever those hang.
    const isSprungFrom = isJail(room) && storeys.plan.recipe.frees !== null;
    if (isWhole || isSprungFrom) this.ways.push(...level.map((id): Point => [...storeys.cells.get(id)!.centre]));
    const { doorways, necks, between } = lanesOf(storeys, room);
    this.kept.push(...doorways, ...necks, ...between);
    this.posts = [...posts.values()];
    this.bodies.push(...leaves);
    this.bodies.push(...spitBodiesIn(storeys, room.id));
    this.kept.push(...spitBodiesIn(storeys, room.id, true));
    for (const works of [millWorksIn(storeys, room.id), handWorksIn(storeys, room.id)]) if (works) this.bodies.push({ at: works.at, run: works.inwards, long: works.along, wide: works.aside });
    for (const { kind, room: own, at: [x, y], facing } of lamps) {
      if (own !== room.id) continue;
      if (kind === 'Fireplace') {
        this.kept.push(standing([x, y], facing, FIRE.width, FIRE.depth));
        // It stands out from its wall, and nobody walks through it.
        this.bodies.push(standing([x, y], facing, FIREPLACE_BLOCK.width, FIREPLACE_BLOCK.depth));
      }
      if (kind === 'Floor candelabrum') this.bodies.push({ at: [x, y], run: [1, 0], long: CANDELABRUM, wide: CANDELABRUM });
    }
    // Of a place that is to be clear, the floor of each square but a strip along its walls.
    const clear = new Set(isClear ? squaresToClear(storeys.plan).get(room.id) : []);
    for (const id of clear) {
      const cell = storeys.cells.get(id);
      if (!cell || room.floor !== floor) continue;
      const [side] = [...cell.sides].sort((a, b) => b.length - a.length);
      this.kept.push({ at: [...cell.centre], run: direction(side.from, side.to), long: CLEAR, wide: CLEAR });
      // And the way from each to the next, for what is pushed or dragged along them.
      for (const { beyond, from, to } of cell.sides) if (beyond !== undefined && clear.has(beyond)) this.kept.push(strip([...cell.centre], [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], CLEAR));
    }
    // Along every route, from the middle of each cell to the ways on.
    for (const route of walksOf(storeys.plan)) {
      // Where it begins or ends there is room to stand, too.
      for (const { floor: on, cell } of [route[0], route.at(-1)!]) {
        if (on === floor && cells.has(cell)) this.kept.push({ at: [...storeys.cells.get(cell)!.centre], run: [1, 0], long: ROUTE, wide: ROUTE });
      }
      route.forEach((spot, i) => {
        const next = route[i + 1];
        if (!next || spot.floor !== floor || next.floor !== floor) return;
        for (const [one, other] of [[spot.cell, next.cell], [next.cell, spot.cell]]) {
          if (!cells.has(one)) continue;
          const cell = storeys.cells.get(one)!;
          if (isWayThrough(room)) this.walked.push(cell.sides.map(({ from }) => from));
          // Beside an octagon several of its sides can be to the same cell. The way is through the longest.
          const [side] = cell.sides.filter(({ beyond }) => beyond === other).sort((a, b) => b.length - a.length);
          if (side) this.kept.push(strip([...cell.centre], [(side.from[0] + side.to[0]) / 2, (side.from[1] + side.to[1]) / 2], ROUTE));
        }
      });
    }
    // And along every way into a jail and across it.
    if (isSprungFrom) {
      for (const { floor: on, between, edge: [from, to] } of storeys.plan.openings) {
        if (on === floor) for (const id of between) if (cells.has(id)) this.kept.push(strip([...storeys.cells.get(id)!.centre], [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], ROUTE));
      }
    }
    const corners = [...posts.values()].map(({ at }) => at);
    const [left, right] = [Math.min(...corners.map(([x]) => x)), Math.max(...corners.map(([x]) => x))];
    const [low, high] = [Math.min(...corners.map(([, y]) => y)), Math.max(...corners.map(([, y]) => y))];
    this.across = Math.ceil((right - left) / STEP) + 2;
    this.corner = [left - STEP, low - STEP];
    const count = this.across * (Math.ceil((high - low) / STEP) + 2);
    this.free = new Uint8Array(count);
    this.seen = new Int32Array(count);
    this.queue = new Int32Array(count);
    // All the floor within the room's cells, and then not what is too near its walls, its shafts, or what stands there.
    for (let i = 0; i < count; i++) if (this.isInside(this.placeOf(i))) this.free[i] = 1;
    const shut = (body: Footprint, reach: number) => { for (const i of this.around(body, reach)) this.free[i] = 0; };
    for (const body of [...this.walls, ...this.bodies]) shut(body, WALK);
    for (const { at, radius } of this.posts) shut({ at, run: [1, 0], long: 0, wide: 0 }, radius + WALK);
    for (const way of this.ways) {
      const door = this.near(way, 0.25);
      if (door === undefined || this.doors.includes(door)) continue;
      if (this.doors.length) this.reach(this.doors[0]);
      if (!this.doors.length || this.seen[door] === this.search) this.doors.push(door);
      else this.keepGap(door);
    }
  }

  /** Keeps clear the nearest that a way's own floor comes to the rest, which the last search has seen. If it is not near, there is no way through. */
  private keepGap(door: number): void {
    const { search } = this;
    const main = [...this.seen.keys()].filter((i) => this.seen[i] === search).map((i) => ({ i, at: this.placeOf(i) }));
    this.reach(door);
    const own = [...this.seen.keys()].filter((i) => this.seen[i] === this.search).map((i) => ({ i, at: this.placeOf(i) }));
    let best = { far: GAP, from: -1, gap: -1 };
    for (const one of main) for (const other of own) {
      const far = Math.hypot(one.at[0] - other.at[0], one.at[1] - other.at[1]);
      if (far < best.far) best = { far, from: one.i, gap: other.i };
    }
    if (best.gap < 0) return;
    this.kept.push(strip(this.placeOf(best.from), this.placeOf(best.gap), ROUTE));
    this.doors.push(best.from);
    this.beyond.push({ door, gap: best.gap });
  }

  private placeOf(i: number): Point {
    return [this.corner[0] + (i % this.across) * STEP, this.corner[1] + Math.floor(i / this.across) * STEP];
  }

  /** The places within a distance of a rectangle. */
  private around(body: Footprint, reach: number): number[] {
    const [x, y] = body.at;
    const [px, py] = [0, 1].map((k) => Math.abs(body.run[k]) * body.long + Math.abs(body.run[1 - k]) * body.wide + reach);
    const found: number[] = [];
    const [c0, c1] = [Math.max(0, Math.floor((x - px - this.corner[0]) / STEP)), Math.min(this.across - 1, Math.ceil((x + px - this.corner[0]) / STEP))];
    const [r0, r1] = [Math.max(0, Math.floor((y - py - this.corner[1]) / STEP)), Math.min(this.free.length / this.across - 1, Math.ceil((y + py - this.corner[1]) / STEP))];
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const i = r * this.across + c;
      if (this.free[i] && away(body, this.placeOf(i)) < reach) found.push(i);
    }
    return found;
  }

  /** The free places a piece against a wall is used from: before the middle of it, not only by one end. */
  private usedFrom(use: Footprint): number[] {
    return this.around({ ...use, long: use.long * 0.7 }, HAIR);
  }

  /** Asked of every place on the floor, so it makes no lists. */
  private isInside(at: Point, outlines = this.outlines): boolean {
    const x = at[0];
    const y = at[1];
    for (const outline of outlines) {
      let is = false;
      for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
        const a = outline[i];
        const b = outline[j];
        if (a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) is = !is;
      }
      if (is) return true;
    }
    return false;
  }

  /** Whether the straight line between two points is within the room, all but the last of it, and as far from the posts between its cells as `clear`. */
  isAllOf(from: Point, to: Point, clear: number): boolean {
    const far = Math.hypot(to[0] - from[0], to[1] - from[1]);
    for (let on = 0; on < far - clear; on += STEP) {
      const at: Point = [from[0] + ((to[0] - from[0]) * on) / far, from[1] + ((to[1] - from[1]) * on) / far];
      if (!this.isInside(at) || this.posts.some((post) => Math.hypot(post.at[0] - at[0], post.at[1] - at[1]) < clear * 0.75)) return false;
    }
    return true;
  }

  /** Marks every free place that can be walked to from one as seen by a new search. */
  private reach(from: number): void {
    const { free, seen, queue, across } = this;
    const search = ++this.search;
    let [head, tail] = [0, 1];
    queue[0] = from;
    seen[from] = search;
    while (head < tail) {
      const i = queue[head++];
      for (let k = 0; k < 4; k++) {
        const next = i + (k === 0 ? 1 : k === 1 ? -1 : k === 2 ? across : -across);
        if (!free[next] || seen[next] === search) continue;
        seen[next] = search;
        queue[tail++] = next;
      }
    }
  }

  /** The nearest free place to a point, within a distance. */
  private near(at: Point, reach: number): number | undefined {
    const far = (i: number) => Math.hypot(this.placeOf(i)[0] - at[0], this.placeOf(i)[1] - at[1]);
    return this.around({ at, run: [1, 0], long: 0, wide: 0 }, reach).sort((a, b) => far(a) - far(b))[0];
  }

  /** Whether every way can still be walked to from every other, and to each piece, with one more body on the floor. */
  private isWalkedThrough(body: Footprint, uses: readonly Footprint[], isAllRound: boolean): boolean {
    if (!this.doors.length) return false;
    const taken = this.around(body, WALK);
    for (const i of taken) this.free[i] = 0;
    const isOpen = this.free[this.doors[0]] === 1;
    const isWhole = isOpen && this.beyond.every(({ door, gap }) => {
      this.reach(door);
      return this.free[door] === 1 && this.seen[gap] === this.search;
    });
    if (isOpen) this.reach(this.doors[0]);
    for (const i of taken) this.free[i] = 1;
    const isSeen = (i: number) => this.seen[i] === this.search;
    return isWhole && this.doors.every(isSeen) && this.uses.every((places) => places.some(isSeen)) && uses.every((use) => (isAllRound ? this.around(use, HAIR) : this.usedFrom(use)).some(isSeen));
  }

  /** Whether a piece can stand somewhere, with the floor it is used from. */
  private hasRoomFor(body: Footprint, height: number, uses: readonly Footprint[], isAllRound = false): boolean {
    const own = grown(body, -HAIR);
    const touches = (all: readonly Footprint[], by: Footprint) => {
      for (const one of all) if (overlaps(one, by)) return true;
      return false;
    };
    if (touches(this.kept, own) || touches(this.used, own) || touches(this.bodies, grown(body, 0.02)) || touches(this.walls, own)) return false;
    for (const { at, radius } of this.posts) if (away(own, at) < radius) return false;
    if (height > LOW && touches(this.windows, grown(body, 0.12))) return false;
    for (const use of uses) {
      const floor = grown(use, -0.015);
      if (touches(this.walls, floor) || touches(this.bodies, floor)) return false;
    }
    if (!this.isInside(body.at) || !cornersOf(own).every((at) => this.isInside(at))) return false;
    return this.isWalkedThrough(body, uses, isAllRound);
  }

  private keep(body: Footprint, uses: readonly Footprint[]): void {
    for (const i of this.around(body, WALK)) this.free[i] = 0;
    this.bodies.push(body);
    this.used.push(...uses);
    this.uses.push(...uses.map((use) => this.usedFrom(use)));
    this.taken += body.long * body.wide * 4;
  }

  /** The share of the floor that furniture stands on. */
  get fullness(): number { return this.taken / this.area; }

  /** Stands a piece against a wall, in its middle or as near one end as it goes. */
  against({ side: { from, to, length } }: OpenWall, size: { width: number; depth: number; height: number; front: number; sides: number; isOneSided?: boolean }, isMiddle: boolean): { at: Point; facing: number } | undefined {
    const [d, n] = [direction(from, to), leftOf(direction(from, to))];
    const facing = Math.atan2(n[1], n[0]);
    const most = length / 2 - HALF_WALL - size.width / 2;
    if (most < 0) return undefined;
    const count = Math.ceil(most / 0.11);
    const steps = Array.from({ length: count * 2 + 1 }, (_, k) => ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * most) / Math.max(1, count));
    for (const along of isMiddle ? steps : steps.reverse()) {
      const at: Point = [(from[0] + to[0]) / 2 + d[0] * along + n[0] * HALF_WALL, (from[1] + to[1]) / 2 + d[1] * along + n[1] * HALF_WALL];
      const body = standing(at, facing, size.width, size.depth);
      const before = standing(at, facing, size.width, size.front, size.depth);
      const beside = (way: number) => standing([at[0] + d[0] * way * (size.width + size.sides) / 2, at[1] + d[1] * way * (size.width + size.sides) / 2], facing, size.sides, size.depth * 0.7, size.depth * 0.3);
      const ways = !size.sides ? [[before]] : size.isOneSided ? [[before, beside(1)], [before, beside(-1)]] : [[before, beside(1), beside(-1)]];
      const uses = ways.find((own) => this.hasRoomFor(body, size.height, own));
      if (!uses) continue;
      this.keep(body, uses);
      return { at, facing };
    }
    return undefined;
  }

  /**
   * Stands a piece out on the floor, as near the room's middle as it goes, with room to walk all round. In a chamber that
   * is on the way, not in a cell that a route goes through.
   */
  amid(size: { width: number; depth: number; height: number; front: number }, ways: readonly number[]): { at: Point; facing: number } | undefined {
    const all = [...this.free.keys()].filter((i) => this.free[i]).map((i) => this.placeOf(i));
    const middle = all.reduce<Point>(([x, y], at) => [x + at[0] / all.length, y + at[1] / all.length], [0, 0]);
    const from = all.filter((at, i) => i % 4 === 0 && !this.isInside(at, this.walked)).map((at) => ({ at, far: Math.hypot(at[0] - middle[0], at[1] - middle[1]) })).sort((a, b) => a.far - b.far);
    for (const { at: [x, y] } of from.slice(0, 120)) {
      for (const facing of ways) {
        const back: Point = [x - (Math.cos(facing) * size.depth) / 2, y - (Math.sin(facing) * size.depth) / 2];
        const body = standing(back, facing, size.width, size.depth);
        // The floor kept round it counts as floor it is used from, though it need not all be walked.
        if (!this.hasRoomFor(body, size.height, [grown(body, size.front)], true)) continue;
        this.keep(body, []);
        return { at: back, facing };
      }
    }
    return undefined;
  }
}

/** What a castle keeps to, so that a few sorts of each piece are made and drawn at once. */
export interface CastleTaste { timber: Timber; dyes: readonly string[]; /** One room's pieces are of one dye. */ designOf(kind: FurnitureKind, room: string, piece: number): string }

/** The colours of the velvets and quilts that the dyes name (`src/materials/furniture.ts`). */
const DYE_COLOURS: Readonly<Record<string, Colour>> = { Red: [128, 26, 34], Blue: [36, 56, 108], Green: [36, 78, 56] };

export function tasteOf(chance: (name: string) => number, house?: HouseName): CastleTaste {
  const rolled = [...designsOf('Single bed')].sort((a, b) => chance(`dye ${a}`) - chance(`dye ${b}`)).slice(0, 2);
  // In a castle that is somebody's, the velvets nearest their livery: its field, or its second if the field is nearly white (#213).
  const livery = house && (HOUSE_ARMS[house].field.reduce((sum, c) => sum + c, 0) > 600 ? HOUSE_ARMS[house].second : HOUSE_ARMS[house].field);
  const far = (dye: string) => (livery ? Math.hypot(...DYE_COLOURS[dye].map((c, k) => c - livery[k]) as [number, number, number]) : 0);
  const dyes = livery ? [...designsOf('Single bed')].sort((a, b) => far(a) - far(b)).slice(0, 2) : rolled;
  /** Of these a castle has every design, for they are small or in different rooms. */
  const varied: ReadonlySet<FurnitureKind> = new Set(['Chest', 'Desk', 'Console table', 'Work table', 'Pan rack', 'Barrels', 'Crates', 'Tall bookcase', 'Wall chain']);
  return {
    timber: chance('furniture timber') < 0.6 ? 'oak' : 'walnut',
    dyes,
    designOf(kind, room, piece) {
      const designs = designsOf(kind);
      if (designs[0] === 'Red') return dyes[chance(`dyed ${room}`) < 0.7 ? 0 : 1];
      return designs[Math.floor(chance(varied.has(kind) ? `design ${room} ${piece} ${kind}` : `design ${kind}`) * designs.length)];
    },
  };
}

/** Of a tilted square: about 2.9, or 11.7 square metres. */
const SMALL = 3.2;
const LARGE = 5;

/** The lowest floor with bedchambers, and the dressing rooms and bath rooms that go with them (Ed: "No bedrooms below the first floor"): the one over the ground, which is floor 1. */
export const LOWEST_BEDCHAMBER = 2;

/** What a room is for that people walk through on their way: nobody baths or keeps stores there. */
const WALKED_THROUGH: readonly [Purpose, number][] = [['parlour', 0.36], ['study', 0.3], ['games room', 0.24], ['bedchamber', 0.1]];
/** And if there is no space for that. */
export const THROUGH_INSTEAD: readonly Purpose[] = ['study', 'parlour', 'games room'];

/** A room's purpose, from its floor's area, its place in the castle, and its neighbours' purposes. */
export function purposeOf(room: Room, area: number, neighbours: ReadonlySet<Purpose>, roll: number): Purpose {
  const shares: [Purpose, number][] = isWayThrough(room) ? WALKED_THROUGH.filter(([purpose]) => purpose !== 'bedchamber' || room.floor >= LOWEST_BEDCHAMBER)
    : area < 1.6 ? [['store room', 1]]
    : room.floor < LOWEST_BEDCHAMBER ? room.kind === 'towerRoom' || area < SMALL ? [['store room', 0.4], ['study', 0.35], ['games room', 0.25]]
      : [['study', 0.34], ['games room', 0.28], ['parlour', 0.22], ['store room', 0.16]]
    : room.kind === 'towerRoom' ? [['study', 0.32], ['bedchamber', 0.26], ['games room', 0.16], ['bath room', 0.14], ['dressing room', 0.12]]
      : neighbours.has('bedchamber') ? [['dressing room', 0.34], ['bath room', 0.34], ['study', 0.14], ['parlour', 0.1], ['games room', 0.08]]
        : [['bedchamber', 0.24], ['study', 0.2], ['games room', 0.18], ['parlour', 0.14], ['bath room', 0.14], ['dressing room', 0.1]];
  let left = roll;
  for (const [purpose, share] of shares) if ((left -= share) < 0) return purpose;
  return shares[0][0];
}

/** One thing a room would have: a kind, or whichever of several fits first. */
type Want = PlacedFurniture['kind'] | readonly FurnitureKind[];

/** What a room of a purpose has. Without the first of them it is no such room; the rest come in order, while there is floor. */
function wantsOf(purpose: Purpose, area: number, chance: (name: string) => number, isByCourt: boolean, as: RoomOrder['as'] = {}, sorts = Infinity): Want[] {
  const isLarge = area > LARGE;
  switch (purpose) {
    case 'bedchamber': {
      const plain: Want = chance('plain bed') < 0.6 ? ['Single bed', 'Truckle bed'] : ['Truckle bed', 'Single bed'];
      const bed: Want = area < 2.2 ? ['Single bed', 'Truckle bed'] : area < SMALL && chance('small bed') < 0.45 ? plain
        : isLarge || chance('great bed') < 0.6 ? ['Four-poster bed', 'Canopy bed', 'Single bed', 'Truckle bed'] : ['Canopy bed', 'Single bed', 'Truckle bed'];
      const beds = as.isAsked ? ['Four-poster bed', 'Canopy bed', 'Single bed', 'Truckle bed'] as const : as.hasNoFourPoster ? (typeof bed === 'string' ? [bed] : bed).filter((one) => one !== 'Four-poster bed') : bed;
      const rest: Want[] = [chance('clothes') < 0.5 ? 'Wardrobe' : 'Dresser', 'Chest', 'Washstand', 'Vanity', 'Console table', 'Truckle bed'];
      return [beds, ...rest.map((want, i) => ({ want, by: chance(`rest ${i}`) + i * 0.08 })).sort((a, b) => a.by - b.by).map(({ want }) => want), ...(isLarge ? ['Day bed', 'Desk', 'Chess table'] as const : [])];
    }
    // Of a castle's grand feature: somebody watches the stars from the tower, and somebody writes in the cloister, a desk to each.
    case 'bell tower': return [['Desk', 'Reading table'], ...(as.hasClock ? ['Clock frame'] as const : []), 'Ropes', 'Chest', 'Globe'];
    case 'cloister': return [['Desk', 'Reading table', 'Console table'], 'Desk', 'Desk'];
    // The miller's chest, which is flat enough to lay something on, and what is ground there.
    case 'mill': return [['Chest', 'Console table'], 'Sacks', 'Sacks', 'Barrels', 'Sacks', 'Crates', 'Ropes', 'Sacks'];
    case 'dressing room': return ['Wardrobe', 'Vanity', 'Dresser', 'Folding screen', 'Chest', 'Day bed', 'Wardrobe'];
    case 'study': return ['Desk', 'Bookshelf', 'Globe', 'Bookshelf', 'Chest', 'Console table', ...(isLarge ? ['Bookshelf'] as const : [])];
    case 'bath room': return ['Bath', 'Folding screen', 'Washstand', 'Console table', 'Chest', ...(isLarge ? ['Day bed', 'Vanity'] as const : [])];
    case 'games room': if (as.isAsked) return ['Chess table', 'Chess table', 'Console table', 'Day bed', 'Globe', 'Card table'];
      return [chance('game') < 0.5 ? ['Card table', 'Chess table'] : ['Chess table', 'Card table'], 'Console table', ...(area > 4.5 ? ['Chess table'] as const : []), 'Day bed', 'Globe', 'Dresser'];
    case 'parlour': return ['Day bed', 'Console table', 'Dresser', 'Chess table', 'Globe', 'Day bed'];
    case 'store room': {
      const goods = (['Barrels', 'Sacks', 'Crates', 'Bottle rack', 'Ropes', 'Firewood', 'Chest'] as const).map((want, i) => ({ want, by: chance(`goods ${i}`) })).sort((a, b) => a.by - b.by).map(({ want }) => want).slice(0, sorts);
      return [as.isAsked ? 'Chest' : goods, ...goods.slice(as.isAsked ? 0 : 1), ...goods, ...goods];
    }
    case 'kitchen': return ['Kitchen hearth', 'Work table', 'Bread oven', 'Pan rack', 'Dresser', ...(isByCourt ? ['Water butt'] as const : []), 'Barrels', 'Pan rack', 'Sacks',
      ...(isLarge ? ['Work table', 'Crates', 'Firewood', 'Bottle rack', 'Sacks', 'Dresser', 'Work table', 'Barrels'] as const : [])];
    case 'library': return [...(as.isAsked ? ['Tall bookcase', 'Tall bookcase'] as const : []), 'Tall bookcase', 'Reading table', 'Bookcase and ladder', 'Tall bookcase', 'Globe', 'Tall bookcase', 'Lectern', ...(isLarge ? ['Reading table', 'Desk'] as const : []),
      ...Array.from({ length: Math.round(area * 0.8) }, () => 'Tall bookcase' as const)];
    case 'dungeon': return ['Gaoler table', 'Key board', 'Turned portrait', 'Barrels', 'Sacks'];
    case 'dungeon cell': return [['Cell bench', 'Wall chain'], 'Wall chain'];
    // Whoever sits up by the door there has the gaoler's table.
    case 'nursery': return ['Gaoler table', 'Chest', 'Spinning wheel', 'Bench', 'Chest'];
    case 'own room': return ['Straw bed', 'Lock shelf', 'Chest'];
    // What has been put by, round the stand in the middle.
    case 'strongroom': return ['Chest', 'Console table', 'Chest', 'Globe', 'Chest', 'Console table', 'Chest'];
    case 'stable': return ['Stalls', 'Stalls', ...(isLarge ? ['Cart'] as const : []), 'Tack rail', 'Hay heap', 'Stalls', 'Water trough', ...(isLarge ? ['Stalls', 'Tack rail', 'Sacks', 'Stalls', 'Barrels'] as const : [])];
  }
}

/** What else goes on in a room so large that one purpose would leave it bare. */
const BESIDES: Partial<Record<Purpose, Purpose>> = { bedchamber: 'parlour', 'dressing room': 'parlour', study: 'games room', 'bath room': 'dressing room', 'games room': 'parlour', parlour: 'games room' };
const VAST = 8;

/** Furniture stops when it stands on this share of the floor, or on more of it where there is work to do. */
const FULL = 0.34;
const FULLER: Partial<Record<Purpose, number>> = { 'store room': 0.5, mill: 0.5, kitchen: 0.42, stable: 0.55, library: 0.42 };
/** Of a lectern, which `furnishings.ts` makes in one size. */
const LECTERN = { width: 0.31, depth: 0.25, height: 0.65, front: 0.2 };
const ROUND = 0.03;

export interface RoomOrder {
  floor: RoomFloor;
  walls: readonly OpenWall[];
  purpose: Purpose;
  /** Whether a court is beside it. */
  isByCourt: boolean;
  taste: CastleTaste;
  /** Under its vault or ceiling, by its walls. */
  tallest: number;
  room: string;
  /** The most sorts of goods in a store room, if there is to be a limit. */
  sorts?: number;
  /** Whether it has a lamp. A room without one has candles where it can. */
  isLit: boolean;
  /** For a castle that a heist's plan asked for rooms: whether this is one, or whether it has another best bedchamber than this. */
  as?: { isAsked?: boolean; hasNoFourPoster?: boolean; /** The castle's clock is to stand in it. */ hasClock?: boolean };
  /** For the room of a grand feature: the door that one of the heist's crew comes in by, which its first piece stands across the floor from. */
  door?: Point;
  /** For the room before somebody's own, the middle of its door. For a jail that Bat springs somebody from: the middles of the doors with the most air before them. Its keys hang in sight of one, for him to have both on the wing (src/minigames/snatch/). */
  cellDoors?: readonly Point[];
  /** For the kitchen of a great spit: where its hearth stands, which has been kept clear for it. */
  greatHearth?: { at: Point; facing: number; wall: string };
  /** What the house can afford (`means.ts`), and which of its few good things this room has: the one real bed, the one book. */
  living?: Living;
  good?: { readonly bed?: boolean; readonly book?: boolean };
  /** The room's own choices. */
  chance(name: string): number;
}

/** What a room would have, as the house can afford it: each piece, or what it has in its place. */
function afforded(wants: readonly Want[], { purpose, living, good, as }: Pick<RoomOrder, 'purpose' | 'living' | 'good' | 'as'>): Want[] {
  // What a heist's plan asked for is what it is asked to be, and work is done with what it is done with.
  if (!living || (as?.isAsked && !WORKED_IN.has(purpose))) return [...wants];
  const isDone = (kind: PlacedFurniture['kind']) => purpose === 'kitchen' && kind === 'Dresser';
  const mapped = wants.flatMap((want, i): Want[] => {
    const kinds = (typeof want === 'string' ? [want] : want).flatMap((kind): FurnitureKind[] => {
      if (i === 0 && good?.bed && living.instead['Single bed'] && purpose === 'bedchamber') return ['Single bed', 'Straw bed'];
      if (i === 0 && good?.book && kind === 'Desk') return ['Chained book', 'Plain table'];
      const own = isDone(kind) ? kind : living.instead[kind];
      return own === null ? [] : [(own ?? kind) as FurnitureKind];
    });
    return kinds.length > 1 ? [[...new Set(kinds)]] : kinds;
  });
  // Many to a room.
  return living.ware === 'humble' && purpose === 'bedchamber' ? [mapped[0], 'Straw bed', 'Straw bed', ...mapped.slice(1), 'Straw bed'] : mapped;
}
const WORKED_IN: ReadonlySet<Purpose> = new Set<Purpose>(['kitchen', 'stable', 'store room', 'dungeon', 'dungeon cell', 'nursery', 'own room', 'mill']);

/** So far from a wall there is nothing but air, for one who flies along it. */
const OFF_WALL = 0.4;
/** So much of a bed's floor is kept for one that is to be made small: more than it takes in the end (`SMALL_BED`). */
const LESS = 0.8;
/** Fox stands so far out from a table to have the keys of whoever is asleep at it (`OUT.feet` in src/minigames/paw/measures.ts), and his body behind that. */
const BEHIND_STOOL = metres(2.9 - 1);
/** And the keys are no further than this from the door. */
const SHORT_FLIGHT = 2.4;

/** Furnishes a room for its purpose: each piece where it fits, the first in the middle of a wall and the rest by its corners. */
export function furnishRoom({ floor, walls, purpose, isByCourt, taste, tallest, room, sorts, isLit, as, door, cellDoors, greatHearth, living, good, chance }: RoomOrder): PlacedFurniture[] {
  const placed: PlacedFurniture[] = [];
  const ordered = [...walls].sort((a, b) => chance(`wall ${a.name}`) - chance(`wall ${b.name}`));
  const farFrom = ([x, y]: Point) => ({ side: { from, to } }: OpenWall) => Math.hypot((from[0] + to[0]) / 2 - x, (from[1] + to[1]) / 2 - y);
  const far = door && farFrom(door);
  const forFirst = far ? [...walls].sort((a, b) => far(b) - far(a) || (a.name < b.name ? -1 : 1)) : ordered;
  const nearDoors = (wall: OpenWall) => Math.min(...cellDoors!.map((one) => farFrom(one)(wall)));
  const forKeys = cellDoors?.length ? walls.filter(({ side: { from, to } }) => {
    const [out, middle] = [leftOf(direction(from, to)), [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]];
    return cellDoors.some((door) => Math.hypot(door[0] - middle[0], door[1] - middle[1]) < SHORT_FLIGHT && floor.isAllOf([middle[0] + out[0] * OFF_WALL, middle[1] + out[1] * OFF_WALL], door, OFF_WALL));
  }).sort((a, b) => nearDoors(a) - nearDoors(b) || (a.name < b.name ? -1 : 1)) : ordered;
  // Whoever is by the door of somebody's own room is beside it.
  const nearCell = purpose === 'nursery' && cellDoors?.length ? [...walls].sort((a, b) => nearDoors(a) - nearDoors(b) || (a.name < b.name ? -1 : 1)) : undefined;
  const facings = [...new Set(walls.map(({ side }) => leftOf(direction(side.from, side.to))).map(([x, y]) => +Math.atan2(y, x).toFixed(4)))];
  const most = 2 + Math.round(floor.area * 0.9);

  function stand(kind: PlacedFurniture['kind'], index: number): boolean {
    if (kind === 'Lectern') {
      // With a hand's breadth round it, clear of any column's foot.
      const found = floor.amid({ ...LECTERN, width: LECTERN.width + ROUND * 2, depth: LECTERN.depth + ROUND * 2 }, facings);
      if (!found) return false;
      const { at: [x, y], facing } = found;
      return !!placed.push({ kind, design: '', ...LECTERN, at: [x + Math.cos(facing) * ROUND, y + Math.sin(facing) * ROUND], facing, wall: null });
    }
    if (kind === 'Bookshelf') {
      for (const wall of ordered) {
        const fit = fitBookshelf({ width: Math.min(1.25, wall.side.length - 0.4), height: Math.min(1.45, tallest) });
        const size = fit && { width: fit.width, depth: 0.15, height: fit.height, front: 0.22, sides: 0 };
        const found = size && floor.against(wall, size, true);
        if (found) return !!placed.push({ kind, design: '', ...size, ...found, wall: wall.name });
      }
      return false;
    }
    if (kind === 'Kitchen hearth' && greatHearth) {
      const [{ width, depth, height }] = sizesOf(kind, 'Great spit');
      return !!placed.push({ kind, design: 'Great spit', width, depth, height, ...greatHearth });
    }
    const design = kind === 'Kitchen hearth' ? 'Spit and cauldron' : kind === 'Console table' && !isLit ? 'Candlesticks' : kind === 'Dresser' && purpose === 'kitchen' ? 'With plates' : kind === 'Chest' && purpose === 'mill' ? 'Carved' : living?.designs?.[kind] ?? taste.designOf(kind, room, index);
    // Beside a door, the smaller table before the larger; and with floor behind the stool for whoever comes for the keys, if there is any.
    // In somebody's own small room their bed needs less floor than it is made for: it is made small after (`makeBedsSmall`), and is got into over its foot where it can't be got round.
    const known = sizesOf(kind, design);
    const isOwnBed = index === 0 && purpose === 'own room';
    const ownSizes = isOwnBed ? known.flatMap((one) => { const less = { ...one, width: one.width * LESS, depth: one.depth * LESS }; return [less, { ...less, front: 0, sides: 0 }]; }) : known;
    for (const size of index === 0 && nearCell ? [...ownSizes.map((one) => ({ ...one, front: BEHIND_STOOL })), ...ownSizes].reverse().sort((a, b) => b.front - a.front) : ownSizes) {
      const { width, depth, height } = size;
      if (height > tallest) continue;
      if (isFreeStanding(kind)) {
        const found = floor.amid(size, facings);
        if (found) return !!placed.push({ kind, design, width, depth, height, ...found, wall: null });
        continue;
      }
      for (const wall of index === 0 && nearCell ? nearCell : index === 0 ? forFirst : kind === 'Key board' ? forKeys : ordered) {
        const found = floor.against(wall, size, index === 0);
        if (found) return !!placed.push({ kind, design, width: isOwnBed ? width / LESS : width, depth: isOwnBed ? depth / LESS : depth, height, ...found, wall: wall.name });
      }
    }
    return false;
  }

  const second = floor.area > VAST ? BESIDES[purpose] : undefined;
  const order = { purpose, living, good, as };
  const first = afforded(wantsOf(purpose, floor.area, chance, isByCourt, as, sorts), order);
  /** Of what stands in for several things, no more than a room would have. */
  const isEnough = (kind: PlacedFurniture['kind']) => living !== undefined && !WORKED_IN.has(purpose) && Object.values(living.instead).includes(kind as FurnitureKind) && placed.filter((one) => one.kind === kind).length >= (MOST_IN_ROOM[kind] ?? 1);
  const full = FULLER[purpose] ?? FULL;
  [...first, ...(second ? afforded(wantsOf(second, floor.area, chance, isByCourt, { hasNoFourPoster: as?.hasNoFourPoster }), { purpose: second, living }) : [])].forEach((want, i) => {
    // Its second purpose brings only what is not there yet.
    if (i >= first.length && placed.some(({ kind }) => (typeof want === 'string' ? want === kind : want.some((one) => one === kind)))) return;
    if (i > 0 && (!placed.length || placed.length >= most || floor.fullness > full)) return;
    for (const kind of typeof want === 'string' ? [want] : want) if (!isEnough(kind) && stand(kind, i)) return;
  });
  return placed;
}
