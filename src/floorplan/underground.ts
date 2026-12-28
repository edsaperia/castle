// What lies under the ground, put on a plan once the rest of it is finished: crypts, cellars and store rooms on up to two
// floors below, a stretch of a route that goes down and up again, halls whose floors are sunk, and light wells. The rooms
// over the ground stay as they are, but for a corner of a chamber that a stair down takes. Each part has one stair of its
// own, so that no new way round is made (docs/UNDERGROUND.md).
import { onFoot } from './onFoot';
import { planCellsOf, type PlanCell } from '../architecture/planCells';
import type { Point } from '../grid/grid';
import { createRng, type Rng } from '../rng';
import { MOTIONS, type Motion } from '../symmetry/symmetry';
import { findCrossings } from './crossings';
import { findWayUnder } from './wayUnder';
import { isWayThrough, type FloorPlan, type LightWell, type Opening, type Room, type RoomKind, type Route, type Spot, type Stair, type SunkenHall, type WetCellar } from './floorPlan';

/** How far down the floor of a sunken hall is: 2 m, ten steps of 20 cm. */
export const SUNK = 1;
/** Half the side of a light well's opening, which is square to its cell: 1.8 m across. */
export const WELL_HALF = 0.45;
/** From the middle of one to the middle of the next: at least 8 m, so that they don't crowd a court. */
const WELLS_APART = 4;

/** How much there is, for one floor below ground and for two. */
const MOST = {
  1: { sunkenHalls: 1, parts: 2, wells: 2, dips: 1, deeper: 0 },
  2: { sunkenHalls: 2, parts: 3, wells: 3, dips: 1, deeper: 2 },
} as const;
/** So many ways of digging one part are tried before it is given up. */
const TRIED = 40;
/** Sizes in cells: the least and the most. A cell is about 12 m². */
const CELLS = { crypt: [4, 10], cellar: [4, 7], storeRoom: [2, 3], passage: [3, 7], dip: [3, 13], sunkenFloor: 4 } as const;
/** What is left of a chamber that gives up a corner for a stair. With `usual` rooms there are smaller ones. */
const LEFT_OF_CHAMBER = 3;
/** How many cells a room that a route walks through keeps. */
const LEFT_OF_WAY_ROOM = 4;
/** And of a court that has a house for one: 100 m². */
const LEFT_OF_COURT = 9;
/** Where the mill's water stands: so many cells at the foot of its stair, which begins near the mill's room, in grid units, or where there is no space near, no further than the furthest. */
const WET = { cells: 2, near: 14, furthest: 25 } as const;
/** The strongroom behind it: a stand, and chests round it. */
const VAULT = { least: 2, most: 4 } as const;
/** A sunken hall has at least so many walls to the open, for its high windows. */
const LIT_WALLS = 2;

/** Two cells side by side, with the edge between them. Shorter edges have no way through. */
interface Beside { id: string; edge: [Point, Point] }
/** A straight stair down: the cell before its head, its own two cells from the top down, and the cell before its foot. */
interface Shaft { before: string; head: string; foot: string; after: string }
interface DugRoom { kind: RoomKind; cells: string[] }

/** One thing to dig, as cells alone, so that its images are easily made. */
interface Dig {
  /** The floor below ground that it is on. Its stairs go up to the next. */
  floor: number;
  shafts: Shaft[];
  rooms: DugRoom[];
  /** Ways between its rooms. */
  doors: [string, string][];
  /** For a stretch of a route, which goes down by the first of its two stairs and up by the second. */
  route?: {
    /** A cell of the corridor or the room that it leaves. */
    corridor: string;
    /** Where that is closed, if neither stair is in it. */
    cut?: [string, string];
    /** If both are, the door that what is left between them gets instead, from outside it. */
    door?: [string, string];
  };
}

export interface DigOptions {
  /** Routes, by their place in the plan's list, that somebody has asked for as they are: they are neither moved nor cut, and none goes down. */
  keptRoutes?: readonly number[];
}

export function digUnderground(plan: FloorPlan, { keptRoutes = [] }: DigOptions = {}): FloorPlan {
  return plan.recipe.floorsBelow === 0 ? plan : new Digger(plan, new Set(keptRoutes)).dig();
}

/**
 * A stair down by a room, with a small cellar at its foot, in a castle that is finished but for that: from the room itself if
 * a chamber next to it has a corner to spare, or else from as near to it as can be. Nothing over the ground changes besides
 * that corner. Without space for one the plan is as it was. With `hidesVault` the castle's strongroom is dug behind it, with
 * no way in but through the cellar, and where there is no space for both there is neither: water that hides nothing is a promise broken.
 */
export function digWetCellar(plan: FloorPlan, by: Room, busy: ReadonlySet<string> = new Set(), hidesVault = false): FloorPlan {
  return new Digger(plan, new Set(plan.routes.map((_, i) => i))).digBy(by, busy, hidesVault);
}

class Digger {
  private readonly cells: ReadonlyMap<string, PlanCell>;
  private readonly beside = new Map<string, Beside[]>();
  private readonly byPlace = new Map<string, string>();
  private readonly rng: Rng;
  /** What takes a thing to each of its images. Where no whole set has a place, one is dug by itself, and this is only the first. */
  private motions: readonly Motion[];
  /** Cells where nobody digs: over a river or a gorge, and next to it. */
  private readonly banks = new Set<string>();
  private readonly solid = new Set<string>();
  private readonly overhead = new Set<string>();
  /** Who has each cell of each floor. */
  private at = new Map<string, Room>();
  private rooms: Room[];
  private openings: Opening[];
  private stairs: Stair[];
  private routes: Route[];
  private sunken: SunkenHall[] = [];
  private wells: LightWell[] = [];
  private dips = new Set<number>();
  /** The one room that a stair is dug in although it is for something. */
  private sinksIn: string | undefined;

  constructor(private readonly plan: FloorPlan, private readonly kept: ReadonlySet<number>) {
    this.cells = planCellsOf(plan.floors[0].cuts);
    this.rng = createRng(plan.seed * 7877 + 11);
    const { symmetry, symmetryDegree } = plan.recipe;
    this.motions = symmetryDegree === 'full' || symmetryDegree === 'nearly' ? MOTIONS[symmetry] : MOTIONS.none;
    for (const { id, centre, sides } of this.cells.values()) {
      this.byPlace.set(placeKey(centre), id);
      this.beside.set(id, sides.flatMap(({ beyond, from, to, length }): Beside[] => (beyond !== undefined && length > 0.99 ? [{ id: beyond, edge: [from, to] }] : [])));
    }
    for (const { floor, solid } of plan.floors) {
      if (floor === 1) for (const cell of solid) this.solid.add(cell);
      else for (const cell of solid) this.overhead.add(cell);
    }
    for (const room of plan.rooms) if (room.floor > 1 || room.floorsHigh > 1) for (const cell of room.cells) this.overhead.add(cell);
    for (const cell of plan.channel ? this.overChannel() : []) for (const one of [cell, ...this.cells.get(cell)!.sides.map(({ beyond }) => beyond)]) if (one !== undefined) this.banks.add(one);
    this.rooms = plan.rooms.slice();
    this.openings = plan.openings.slice();
    this.stairs = plan.stairs.slice();
    this.routes = plan.routes.slice();
    this.findOwners();
  }

  /** Whether a stair down can take two cells of a large room that keeps what it is for: none that is `busy`, none with a door, and what is left hangs together. */
  private canSinkIn(room: Room, { before, head, foot, after }: Shaft, busy: ReadonlySet<string>): boolean {
    const left = room.cells.filter((cell) => cell !== head && cell !== foot);
    return [before, head, foot].every((cell) => room.cells.includes(cell)) && [head, foot].every((cell) => this.isSquare(cell) && !busy.has(cell) && this.waysThrough(1, cell).length === 0)
      && [head, foot, after].every((cell) => this.isFree(0, cell)) && this.isConnected(left) && left.length >= LEFT_OF_WAY_ROOM
      && !this.routes.some((route) => route.some(({ floor, cell }) => floor === 1 && (cell === head || cell === foot)));
  }

  /** Whether its head is come to from a door of the room, past what stands in it. */
  private isComeTo(room: Room, { before, head, foot }: Shaft, busy: ReadonlySet<string>): boolean {
    const free = new Set(room.cells.filter((cell) => cell !== head && cell !== foot && !busy.has(cell)));
    const seen = new Set([before]);
    for (const here of seen) for (const { id } of this.beside.get(here)!) if (free.has(id)) seen.add(id);
    return [...seen].some((cell) => this.waysThrough(1, cell).length > 0);
  }

  digBy(by: Room, busy: ReadonlySet<string>, hidesVault: boolean): FloorPlan {
    this.motions = MOTIONS.none;
    const own = new Set(by.cells);
    const far = (cell: string) => Math.min(...by.cells.map((one) => Math.hypot(this.cells.get(one)!.centre[0] - this.cells.get(cell)!.centre[0], this.cells.get(one)!.centre[1] - this.cells.get(cell)!.centre[1])));
    // In the room itself first, then beside it.
    const inside = by.cells.flatMap((head) => this.beside.get(head)!.flatMap(({ id: before }) => {
      const foot = this.onFrom(before, head);
      const after = foot && this.onFrom(head, foot);
      const shaft = foot && after ? { before, head, foot, after } : undefined;
      return shaft && this.canSinkIn(by, shaft, busy) ? [shaft] : [];
    }));
    const all = this.shaftsFrom(1).filter(({ before, head }) => far(before) < WET.furthest && this.in(1, head)!.cells.length > 2);
    // Further off only where there is no space for one near.
    const [near, off] = [true, false].map((isNear) => all.filter(({ before }) => (far(before) < WET.near) === isNear).sort((a, b) => Number(own.has(b.before)) - Number(own.has(a.before)) || far(a.before) - far(b.before)));
    const [open, behind] = [true, false].map((isOpen) => inside.filter((shaft) => this.isComeTo(by, shaft, busy) === isOpen));
    // Nor where nobody comes: a chamber can lie behind the top room, with no other way to it from the gate, or a small court be
    // full of the steps up its wall.
    const { plan } = this;
    const walk = onFoot(plan);
    const cellsOf = (kind: RoomKind) => plan.rooms.filter((room) => room.kind === kind).flatMap(({ id }) => walk.cellsOf(id));
    const come = walk.far(cellsOf('gateHall'), new Set([...cellsOf('topRoom'), ...plan.walkways.filter(({ kind }) => kind === 'outsideStair').flatMap(({ sides }) => sides.map(({ cell }) => `1 ${cell}`))]));
    // Nor from where the works stand.
    const shafts = [...open, ...near, ...behind, ...off].filter(({ before }) => come.has(`1 ${before}`) && !(own.has(before) && busy.has(before)));
    this.sinksIn = by.id;
    for (const shaft of shafts) {
      const taken = [shaft.head, shaft.foot];
      // With a vault behind it the cellar goes on in the line of the stair, for its door to be what one coming down looks at.
      const on = hidesVault ? this.onFrom(shaft.foot, shaft.after) : undefined;
      const cells = this.grow(on !== undefined && this.isFree(0, on) ? [shaft.after, on] : shaft.after, WET.cells, (cell) => !taken.includes(cell) && this.isFree(0, cell));
      if (cells.length < WET.cells) continue;
      const vault = hidesVault ? this.vaultBehind(shaft, cells) : undefined;
      if (hidesVault && !vault) continue;
      const rooms: DugRoom[] = [{ kind: 'cellar', cells }, ...(vault ? [{ kind: 'storeRoom' as const, cells: vault.cells }] : [])];
      if (!this.forImages((image) => this.put({ floor: 0, shafts: [shaft], rooms, doors: vault ? [vault.door] : [] }, image))) continue;
      const strong = vault && this.in(0, vault.door[1])!;
      const { underground } = this.plan;
      const wetCellar: WetCellar = { stair: this.in(0, shaft.foot)!.id, room: this.in(0, shaft.after)!.id, from: shaft.before, edge: this.edgeOf(shaft.head, shaft.foot) };
      return { ...this.plan, wetCellar, ...(strong && { strongroom: { room: strong.id, floor: 0, before: wetCellar.room, between: [vault.door[1], vault.door[0]] as [string, string], edge: this.edgeOf(...vault.door) } }),
        rooms: strong ? this.rooms.map((room): Room => (room === strong ? { ...room, purpose: 'strongroom' } : room)) : this.rooms, openings: this.openings, stairs: this.stairs, routes: this.routes, underground: { sunkenHalls: [], lightWells: [], dips: [], wayUnder: null, ...underground, lowest: Math.min(0, underground?.lowest ?? 0) } };
    }
    return this.plan;
  }

  /** Where a small room can lie behind a wet cellar: its cells, and the door to it from the cellar. As far from the stair as can be, and its door first where one coming down looks straight at it. */
  private vaultBehind({ head, foot, after }: Shaft, wet: readonly string[]): { cells: string[]; door: [string, string] } | undefined {
    const taken = new Set([head, foot, ...wet]);
    const isFree = (cell: string) => !taken.has(cell) && this.isFree(0, cell);
    // On in the line of the stair, through the cellar and out of it.
    let [last, ahead]: [string, string | undefined] = [after, this.onFrom(foot, after)];
    while (ahead !== undefined && wet.includes(ahead)) [last, ahead] = [ahead, this.onFrom(last, ahead)];
    const far = (cell: string) => Math.hypot(this.cells.get(cell)!.centre[0] - this.cells.get(foot)!.centre[0], this.cells.get(cell)!.centre[1] - this.cells.get(foot)!.centre[1]);
    const doors = wet.flatMap((cell) => this.beside.get(cell)!.filter(({ id }) => isFree(id)).map(({ id }): [string, string] => [cell, id])).sort(([, a], [, b]) => Number(b === ahead) - Number(a === ahead) || far(b) - far(a));
    for (const door of doors) {
      const cells = this.grow(door[1], VAULT.most, isFree);
      if (cells.length >= VAULT.least) return { cells, door };
    }
    return undefined;
  }

  dig(): FloorPlan {
    const below = this.plan.recipe.floorsBelow as 1 | 2;
    const most = MOST[below];
    // The hardest to find a place for first.
    this.withImagesOrAlone(() => { this.sendRouteDown(most.dips); return this.dips.size > 0; });
    this.withImagesOrAlone(() => { this.sinkHalls(most.sunkenHalls); return this.sunken.length > 0; });
    // From a house in a court only where no room has space for a stair.
    const hasParts = this.withImagesOrAlone(() => this.digParts(0, most.parts, () => this.shaftsFrom(1)) > 0)
      || this.withImagesOrAlone(() => this.digParts(0, 1, () => this.shaftsFrom(1, false, 'courtyard')) > 0);
    if (hasParts && most.deeper > 0) this.withImagesOrAlone(() => this.digParts(-1, most.deeper, () => this.shaftsFrom(0)) > 0);
    this.withImagesOrAlone(() => { this.openWells(most.wells); return this.wells.length > 0; });
    const lowest = Math.min(1, ...this.rooms.map(({ floor }) => floor));
    const dug: FloorPlan = {
      ...this.plan, rooms: this.rooms, openings: this.openings, stairs: this.stairs, routes: this.routes,
      underground: { lowest, sunkenHalls: this.sunken, lightWells: this.wells, dips: [...this.dips].sort((a, b) => a - b), wayUnder: null },
    };
    return { ...dug, underground: { ...dug.underground!, wayUnder: findWayUnder(dug) } };
  }

  // The plan as it stands.

  private findOwners() {
    this.at = new Map(this.rooms.flatMap((room) => Array.from({ length: room.floorsHigh }, (_, i) => room.cells.map((cell) => [`${room.floor + i} ${cell}`, room] as const)).flat()));
  }

  private in(floor: number, cell: string | undefined): Room | undefined {
    return cell === undefined ? undefined : this.at.get(`${floor} ${cell}`);
  }

  private overChannel(): string[] {
    const { angle, halfWidth } = this.plan.channel!;
    return [...this.cells.values()].filter(({ centre: [x, y] }) => Math.abs(y * Math.cos(angle) - x * Math.sin(angle)) < halfWidth).map(({ id }) => id);
  }

  /** Whether there is earth to dig here: under a room or a court, never under the curtain wall or beside a river or a gorge. */
  private isFree(floor: number, cell: string): boolean {
    return this.in(1, cell) !== undefined && !this.banks.has(cell) && !this.in(floor, cell)
      && !(floor === 0 && this.isSunken(cell));
  }

  private isSunken(cell: string): boolean {
    return this.sunken.some(({ room }) => this.in(1, cell)?.id === room);
  }

  private isNextTo(one: string, other: string): boolean {
    return this.beside.get(one)!.some(({ id }) => id === other);
  }

  private edgeOf(one: string, other: string): [Point, Point] {
    return this.beside.get(one)!.find(({ id }) => id === other)!.edge;
  }

  /** The cell straight on from one to the next, if there is a way through its edge. */
  private onFrom(one: string, next: string): string | undefined {
    const [[ax, ay], [bx, by]] = [this.cells.get(one)!.centre, this.cells.get(next)!.centre];
    const on = this.byPlace.get(placeKey([2 * bx - ax, 2 * by - ay]));
    return on !== undefined && this.isNextTo(next, on) ? on : undefined;
  }

  private isConnected(cells: readonly string[]): boolean {
    return cells.length === 0 || this.spread(cells[0], new Set(cells)).size === cells.length;
  }

  private spread(start: string, within: ReadonlySet<string>): Set<string> {
    const seen = new Set([start]);
    for (const here of seen) for (const { id } of this.beside.get(here)!) if (within.has(id)) seen.add(id);
    return seen;
  }

  private shuffled<T>(all: readonly T[]): T[] {
    return all.map((one) => ({ one, by: this.rng() })).sort((a, b) => a.by - b.by).map(({ one }) => one);
  }

  private between([least, most]: readonly [number, number]): number {
    return least + Math.floor(this.rng() * (most - least + 1));
  }

  // Symmetry.

  private imageOf({ aa, ab, ba, bb }: Motion, id: string): string {
    const [u, v] = id.split(':')[1].split(',').map(Number);
    const [a, b] = [(u + v) / 2, (v - u) / 2];
    const [c, d] = [aa * a + ab * b, ba * a + bb * b];
    return `${(c - d) % 2 === 0 ? 'main' : 'gap'}:${c - d},${c + d}`;
  }

  /** Digs a kind of thing with all its images, as the castle's symmetry has them; or, if nowhere has space for them all, without. */
  private withImagesOrAlone(dig: () => boolean): boolean {
    if (dig()) return true;
    if (this.motions.length === 1) return false;
    const { motions } = this;
    this.motions = MOTIONS.none;
    const isDug = dig();
    this.motions = motions;
    return isDug;
  }

  /** Does something for a castle's part and for each of its images, or for none of them if one can't be had. */
  private forImages(put: (image: (cell: string) => string) => boolean, isGood: () => boolean = () => true): boolean {
    const before = { rooms: this.rooms, openings: this.openings, stairs: this.stairs, routes: this.routes, sunken: this.sunken, wells: this.wells, dips: new Set(this.dips) };
    if (this.motions.every((motion) => put((cell) => this.imageOf(motion, cell))) && isGood()) return true;
    Object.assign(this, before);
    this.findOwners();
    return false;
  }

  // Digging.

  private add(kind: RoomKind, floor: number, cells: string[], more: Partial<Pick<Room, 'floorsHigh' | 'connection'>> = {}): Room {
    let number = 1;
    while (this.rooms.some(({ id }) => id === `${kind}-${number}`)) number++;
    const room: Room = { id: `${kind}-${number}`, kind, floor, floorsHigh: 1, openToSky: false, cells, place: null, connection: null, ...more };
    this.rooms = [...this.rooms, room];
    for (let i = 0; i < room.floorsHigh; i++) for (const cell of cells) this.at.set(`${floor + i} ${cell}`, room);
    return room;
  }

  private replace(room: Room, by: readonly Room[]) {
    this.rooms = this.rooms.flatMap((one) => (one === room ? by : [one]));
    for (let i = 0; i < room.floorsHigh; i++) for (const cell of room.cells) this.at.delete(`${room.floor + i} ${cell}`);
    for (const one of by) for (let i = 0; i < one.floorsHigh; i++) for (const cell of one.cells) this.at.set(`${one.floor + i} ${cell}`, one);
  }

  private open(floor: number, kind: Opening['kind'], one: string, other: string) {
    this.openings = [...this.openings, { floor, kind, between: [one, other], edge: this.edgeOf(one, other) }];
  }

  private waysThrough(floor: number, cell: string): Opening[] {
    return this.openings.filter((one) => one.floor === floor && one.kind !== 'open' && one.between.includes(cell));
  }

  /** Whether a stair down could start here. On the ground floor it takes a corner of a chamber, or the whole of a small one, or for a route a stretch of its corridor. */
  private canSink(upper: number, { before, head, foot, after }: Shaft, isRoute = false): boolean {
    const [from, own] = [this.in(upper, before), this.in(upper, head)];
    if (upper === 1 && this.isBehindOutsideStair(before, head)) return false;
    // Looked at already (`canSinkIn`).
    if (own && own.id === this.sinksIn) return true;
    if (!from || !this.isSquare(head) || !this.isSquare(foot) || ![head, foot, after].every((cell) => this.isFree(upper - 1, cell))) return false;
    if (upper < 1) return ['corridor', 'cellar', 'crypt'].includes(from.kind) && from.connection === null && [head, foot].every((cell) => this.isFree(upper, cell));
    if (!own || own.floorsHigh > 1 || own.place !== null || own.purpose !== undefined) return false;
    const ways = [head, foot].flatMap((cell) => this.waysThrough(upper, cell));
    if (own.kind === 'corridor') {
      // Nothing may hang on it that would be cut off: the corridor, or the route, only goes on past its two ends.
      const nextTo = (cell: string) => this.openings.filter(({ floor, between }) => floor === upper && between.includes(cell)).map(({ between: [one, other] }) => (one === cell ? other : one));
      const on = nextTo(foot).filter((cell) => cell !== head);
      const isAlong = on.length <= 1 && on.every((cell) => ['corridor', 'gateHall'].includes(this.in(upper, cell)!.kind) || isWayThrough(this.in(upper, cell)!)) && nextTo(head).every((cell) => cell === before || cell === foot);
      return isRoute && own.connection !== null && isSameWay(own.connection, this.in(upper, foot)?.connection ?? null) && isAlong;
    }
    if (own.kind === 'courtyard') return !isRoute && from === own && this.in(upper, foot) === own && ways.length === 0 && this.hasSpaceForHouse(own, [head, foot]);
    if (own.kind !== 'chamber' || this.in(upper, foot) !== own) return false;
    // A room that a route goes through can give up a corner of its own, to a stair that is come to in that room.
    if (own.connection !== null && own !== from) return false;
    if (isRoute) {
      if (!['corridor', 'gateHall'].includes(from.kind) && !isWayThrough(from)) return false;
    } else if (!['corridor', 'greatHall', 'chamber', 'courtyard'].includes(from.kind) || this.routes.some((route) => route.some(({ floor, cell }) => floor === upper && (cell === head || cell === foot)))) return false;
    // A sunken hall's floor is lower than a stair's head.
    if (this.sunken.some(({ room }) => room === from.id || room === own.id)) return false;
    const left = own.cells.filter((cell) => cell !== head && cell !== foot);
    if (left.length === 0) return ways.length === 1 && ways[0].between.includes(before) && ways[0].between.includes(head);
    return ways.length === 0 && this.isConnected(left) && left.length >= (this.plan.recipe.roomSizes === 'usual' ? 1 : isWayThrough(own) ? LEFT_OF_WAY_ROOM : LEFT_OF_CHAMBER);
  }

  /** Whether a small house for a stair can stand on two cells of a court, under no balcony, with room left to go all round the rest. */
  private hasSpaceForHouse(court: Room, own: readonly string[]): boolean {
    const left = court.cells.filter((cell) => !own.includes(cell));
    const carried = new Set(this.plan.walkways.flatMap(({ sides }) => sides.map(({ cell }) => cell)));
    const isOpen = own.every((cell) => this.isUnderSky(cell) && !carried.has(cell) && !this.isByOutsideStair(cell) && !this.wells.some((well) => well.cell === cell));
    return isOpen && left.length >= LEFT_OF_COURT && this.spreadOpen(1, left[0], new Set(left)).size === left.length && !this.routes.some((route) => route.some(({ floor, cell }) => floor === 1 && own.includes(cell)));
  }

  /** Whether a stair up a wall of a court stands in a cell or next to it. */
  private isByOutsideStair(cell: string): boolean {
    const stairs = new Set(this.plan.walkways.filter(({ kind }) => kind === 'outsideStair').flatMap(({ sides }) => sides.map((side) => side.cell)));
    return stairs.has(cell) || this.beside.get(cell)!.some(({ id }) => stairs.has(id));
  }

  /** Whether a stair up a wall of a court stands against the wall between two cells: solid from the ground up, it would shut a door there. */
  private isBehindOutsideStair(one: string, other: string): boolean {
    const middleOf = ([[ax, ay], [bx, by]]: Opening['edge']) => [(ax + bx) / 2, (ay + by) / 2];
    const [x, y] = middleOf(this.edgeOf(one, other));
    return this.plan.walkways.some(({ kind, sides }) => kind === 'outsideStair' && sides.some(({ edge }) => { const [u, v] = middleOf(edge); return Math.hypot(u - x, v - y) < 1e-3; }));
  }

  private isSquare(cell: string): boolean {
    return this.cells.get(cell)!.cell.shape === 'tiltedSquare';
  }

  /** Every place for a stair down from a floor. */
  private shaftsFrom(upper: number, isRoute = false, from: RoomKind = 'chamber'): Shaft[] {
    const heads = upper === 1 ? this.rooms.filter(({ kind, floor }) => kind === from && floor === 1).flatMap(({ cells }) => cells)
      : [...this.cells.keys()].filter((cell) => this.isFree(upper, cell));
    return heads.flatMap((head) => this.beside.get(head)!.flatMap(({ id: before }) => {
      const foot = this.onFrom(before, head);
      const after = foot && this.onFrom(head, foot);
      const shaft = foot && after ? { before, head, foot, after } : undefined;
      return shaft && this.canSink(upper, shaft, isRoute) ? [shaft] : [];
    }));
  }

  /** Digs one part, if all of its earth is still there. */
  private put({ floor, shafts, rooms, doors, route }: Dig, image: (cell: string) => string): boolean {
    const own = shafts.map(({ before, head, foot, after }): Shaft => ({ before: image(before), head: image(head), foot: image(foot), after: image(after) }));
    const connection = route ? this.in(1, image(route.corridor))?.connection ?? null : null;
    if (route && !connection) return false;
    for (const shaft of own) {
      if (!this.canSink(floor + 1, shaft, route !== undefined)) return false;
      this.sink(floor + 1, shaft, connection);
    }
    const inDug = new Map<string, Room>();
    for (const { kind, cells } of rooms) {
      const moved = cells.map(image);
      if (!moved.every((cell) => this.isFree(floor, cell)) || !this.isConnected(moved)) return false;
      const room = this.add(kind, floor, moved, { connection });
      for (const cell of moved) inDug.set(cell, room);
      moved.forEach((cell, i) => moved.slice(i + 1).forEach((other) => { if (this.isNextTo(cell, other)) this.open(floor, 'open', cell, other); }));
    }
    for (const { foot, after } of own) {
      if (!inDug.has(after)) return false;
      this.open(floor, 'doorway', after, foot);
    }
    for (const [one, other] of doors) this.open(floor, 'doorway', image(one), image(other));
    return !route || this.turnRoute(own as [Shaft, Shaft], route.cut?.map(image), route.door?.map(image));
  }

  private sink(upper: number, { before, head, foot }: Shaft, connection: Room['connection']) {
    for (const cell of [head, foot]) {
      const own = this.in(upper, cell);
      this.openings = this.openings.filter(({ floor, between }) => floor !== upper || !between.includes(cell));
      if (own) this.leave(own, own.cells.filter((one) => one !== cell));
    }
    const room = this.add('straightStair', upper - 1, [foot, head], { floorsHigh: 2, connection });
    // As for the stairs over the ground: it is left, and come out of, by the cell at its head.
    this.stairs = [...this.stairs, { kind: 'straight', room: room.id, bottom: { floor: upper - 1, cell: head }, top: { floor: upper, cell: head } }];
    this.open(upper - 1, 'open', foot, head);
    this.open(upper, 'doorway', head, before);
  }

  /** Leaves a room only these of its cells. Where they no longer hang together, they are more than one room. */
  private leave(room: Room, cells: readonly string[]) {
    const parts: string[][] = [];
    for (const cell of cells) if (!parts.some((part) => part.includes(cell))) parts.push([...this.spreadOpen(room.floor, cell, new Set(cells))]);
    this.replace(room, parts.length ? [{ ...room, cells: cells.filter((cell) => parts[0].includes(cell)) }] : []);
    for (const part of parts.slice(1)) this.add(room.kind, room.floor, part, { floorsHigh: room.floorsHigh, connection: room.connection });
  }

  /** Grows a room from a cell or more, as square as it comes, up to a size. */
  private grow(start: string | readonly string[], size: number, isFree: (cell: string) => boolean): string[] {
    const cells = [start].flat();
    while (cells.length < size) {
      const next = new Map<string, number>();
      for (const cell of cells) for (const { id } of this.beside.get(cell)!) if (!cells.includes(id) && isFree(id)) next.set(id, (next.get(id) ?? this.rng() * 0.8) + 1);
      if (next.size === 0) break;
      cells.push([...next].reduce((best, one) => (one[1] > best[1] ? one : best))[0]);
    }
    return cells;
  }

  /** The shortest way through the earth from a cell to one that will do. */
  private tunnel(start: string, isEnd: (cell: string) => boolean, isFree: (cell: string) => boolean, longest: number): string[] | undefined {
    if (!isFree(start)) return undefined;
    const cameFrom = new Map<string, string | null>([[start, null]]);
    let edge = [start];
    for (let long = 1; long <= longest && edge.length > 0; long++) {
      const end = edge.find(isEnd);
      if (end !== undefined) {
        const way: string[] = [];
        for (let here: string | null = end; here !== null; here = cameFrom.get(here)!) way.push(here);
        return way.reverse();
      }
      edge = edge.flatMap((here) => this.shuffled(this.beside.get(here)!).flatMap(({ id }) => {
        if (cameFrom.has(id) || !isFree(id)) return [];
        cameFrom.set(id, here);
        return [id];
      }));
    }
    return undefined;
  }

  // Crypts, cellars and store rooms.

  /** How many parts were dug, each from a stair of its own. */
  private digParts(floor: number, most: number, shaftsNow: () => Shaft[]): number {
    let dug = 0;
    /** The first starts by a court, if one can, for light wells. */
    const inOrder = (shafts: Shaft[]) => this.shuffled(shafts).sort((a, b) => (dug === 0 && floor === 0 ? Number(this.isByCourt(b.after)) - Number(this.isByCourt(a.after)) : 0));
    for (let tries = 0, shafts = inOrder(shaftsNow()); dug < most && tries < TRIED && shafts.length > 0; tries++) {
      const dig = this.partFrom(floor, shafts.shift()!);
      if (!dig || !this.forImages((image) => this.put(dig, image))) continue;
      dug++;
      shafts = inOrder(shaftsNow());
    }
    return dug;
  }

  /** A passage from a stair's foot, to a crypt if there is a place for one near, with rooms along it. */
  private partFrom(floor: number, shaft: Shaft): Dig | undefined {
    const taken = new Set([shaft.head, shaft.foot]);
    const isFree = (cell: string) => !taken.has(cell) && this.isFree(floor, cell);
    const rooms: DugRoom[] = [];
    const doors: [string, string][] = [];
    const dig = (kind: RoomKind, cells: string[], door: [string, string]) => {
      rooms.push({ kind, cells });
      doors.push(door);
      for (const cell of cells) taken.add(cell);
    };
    let passage: string[] | undefined;
    // A crypt lies right under a great hall or a destination room, and never far from the stair.
    const crypt = this.shuffled(this.rooms.filter(({ kind, floor: on, cells }) => on === 1 && (kind === 'greatHall' || kind === 'destinationRoom') && cells.length >= CELLS.crypt[0])).map(({ cells }) => {
      const under = new Set(cells.filter(isFree));
      return under.size < CELLS.crypt[0] ? [] : this.grow(this.shuffled([...under])[0], this.between(CELLS.crypt), (cell) => under.has(cell));
    }).find((cells) => {
      if (cells.length < CELLS.crypt[0] || cells.includes(shaft.after)) return false;
      const own = new Set(cells);
      passage = this.tunnel(shaft.after, (cell) => this.beside.get(cell)!.some(({ id }) => own.has(id)), (cell) => isFree(cell) && !own.has(cell), CELLS.passage[1]);
      return passage !== undefined;
    });
    if (crypt) dig('crypt', crypt, [passage!.at(-1)!, this.beside.get(passage!.at(-1)!)!.find(({ id }) => crypt.includes(id))!.id]);
    passage = this.lengthen(passage ?? [shaft.after], this.between(CELLS.passage), isFree);
    if (!passage) return undefined;
    for (const cell of passage) taken.add(cell);
    const sides = this.shuffled(passage.flatMap((cell) => this.beside.get(cell)!.map(({ id }) => [cell, id] as [string, string])));
    // Rooms under a court first, where there can be a light well.
    sides.sort(([, a], [, b]) => Number(this.isUnderSky(b)) - Number(this.isUnderSky(a)));
    const wanted = this.between([2, 4]);
    for (const [cell, id] of sides) {
      if (rooms.length >= wanted) break;
      if (!isFree(id)) continue;
      const kind = rooms.some(({ kind: one }) => one === 'cellar') && this.rng() < 0.55 ? 'storeRoom' as const : 'cellar' as const;
      const cells = this.grow(id, this.between(CELLS[kind]), isFree);
      if (cells.length < CELLS.storeRoom[0]) continue;
      dig(cells.length < CELLS.cellar[0] ? 'storeRoom' : 'cellar', cells, [cell, id]);
    }
    return rooms.length === 0 ? undefined : { floor, shafts: [shaft], rooms: [{ kind: 'corridor', cells: passage }, ...rooms], doors };
  }

  /** Goes on from the end of a passage, without turning back beside itself. */
  private lengthen(passage: string[], long: number, isFree: (cell: string) => boolean): string[] | undefined {
    const way = passage.slice();
    if (!isFree(way[0])) return undefined;
    while (way.length < long) {
      const end = way.at(-1)!;
      const on = this.shuffled(this.beside.get(end)!.map(({ id }) => id)).filter((id) => isFree(id) && !way.includes(id) && this.beside.get(id)!.filter(({ id: near }) => way.includes(near)).length === 1);
      if (on.length === 0) break;
      const straight = way.length > 1 ? this.onFrom(way.at(-2)!, end) : undefined;
      way.push(straight !== undefined && on.includes(straight) && this.rng() < 0.75 ? straight : on[0]);
    }
    return way;
  }

  // A route that goes down.

  /**
   * Sends a route down on the ground floor: by a stair beside it or on it, in its corridor or in a corner of a room that it
   * goes through, then through a crypt, and up by another further along. The way over them is closed, or taken by the
   * stairs, so the number of separate routes stays what it was. What is left of it keeps whatever hangs on it.
   */
  private sendRouteDown(most: number) {
    const beside = new Map<string, Shaft[]>();
    for (const shaft of this.shaftsFrom(1, true)) beside.set(shaft.before, [...(beside.get(shaft.before) ?? []), shaft]);
    const digs = this.routes.flatMap((route, number) => (this.kept.has(number) ? [] : this.dipsOf(route.slice(0, route.findIndex(({ floor }) => floor > 1)).map(({ cell }) => cell), beside)));
    let sent = 0;
    // Where one route passes over another, one still does.
    const hasCrossing = findCrossings(this.plan).length > 0;
    const keepsCrossing = () => !hasCrossing || findCrossings({ ...this.plan, rooms: this.rooms, routes: this.routes }).length > 0;
    for (const dig of this.shuffled(digs).slice(0, TRIED)) if (sent < most && this.forImages((image) => this.put(dig, image), keepsCrossing)) sent++;
  }

  /** All the ways for one route to go down, by its cells on the ground floor before it first goes up. */
  private dipsOf(ground: readonly string[], beside: ReadonlyMap<string, readonly Shaft[]>): Dig[] {
    const roomAt = (i: number) => this.in(1, ground[i])!;
    /** The stairs that leave the route at a place, going on or coming back: beside it, or in its next two cells. From a room, any beside its cells, counted at the last place in it that way. */
    const shaftsAt = (i: number, way: 1 | -1) => {
      const [room, next] = [roomAt(i), ground[i + way]];
      const isPassed = isWayThrough(room) && next !== undefined && room.cells.includes(next);
      const own = isPassed ? [] : isWayThrough(room) ? room.cells : [ground[i]];
      return [
        ...own.flatMap((cell) => beside.get(cell) ?? []).map((shaft) => ({ shaft, isBeside: true })),
        ...this.shaftIn([0, 1, 2].map((k) => ground[i + way * k])).map((shaft) => ({ shaft, isBeside: false })),
      ];
    };
    const digs: Dig[] = [];
    ground.forEach((_, i) => {
      for (const one of shaftsAt(i, 1)) {
        // All between is on one way from place to place, so that the way under it is that way and no other.
        let way = roomAt(i).connection;
        for (let j = i + 1; j < ground.length; j++) {
          const room = roomAt(j);
          way ??= room.connection;
          if (!way) break;
          const isOn = isSameWay(room.connection, way);
          if (!isOn && !isEndOf(room, way) || !isSameWay(roomAt(i).connection, way) && !isEndOf(roomAt(i), way)) break;
          for (const other of shaftsAt(j, -1)) {
            const dig = this.dipBetween(one.shaft, other.shaft);
            const corridor = ground.slice(i, j + 1).find((cell) => this.in(1, cell)!.connection !== null)!;
            if (!dig) continue;
            if (one.isBeside && other.isBeside) {
              const cut = this.cutBetween(ground.slice(i, j + 1));
              if (cut) digs.push({ ...dig, route: { corridor, cut } });
              continue;
            }
            const [first, last] = [i + (one.isBeside ? 1 : 3), j - (other.isBeside ? 1 : 3)];
            if (one.isBeside || other.isBeside || last === first - 1) digs.push({ ...dig, route: { corridor } });
            else if (last >= first) {
              const door = this.otherDoor([...new Set(ground.slice(first, last + 1).flatMap((cell) => (isWayThrough(this.in(1, cell)!) ? this.in(1, cell)!.cells : [cell])))], [one.shaft, other.shaft]);
              if (door) digs.push({ ...dig, route: { corridor, door } });
            }
          }
          if (!isOn) break;
        }
      }
    });
    return digs;
  }

  /** Where to close the way between two places on a route: nearest to the middle, in a corridor or between two rooms. */
  private cutBetween(cells: readonly string[]): [string, string] | undefined {
    const middle = (cells.length - 1) / 2;
    const all = cells.slice(1).flatMap((next, i) => (this.in(1, cells[i]) !== this.in(1, next) || this.in(1, next)!.kind === 'corridor' ? [i] : []));
    if (all.length === 0) return undefined;
    const i = all.reduce((best, one) => (Math.abs(one + 0.5 - middle) < Math.abs(best + 0.5 - middle) ? one : best));
    return [cells[i], cells[i + 1]];
  }

  /** The stair down in a corridor's two cells after a place, if they run straight on. */
  private shaftIn([before, head, foot]: readonly (string | undefined)[]): Shaft[] {
    if (!before || !head || !foot || this.onFrom(before, head) !== foot || this.in(1, head)?.kind !== 'corridor') return [];
    const after = this.onFrom(head, foot);
    const shaft = after && { before, head, foot, after };
    return shaft && this.canSink(1, shaft, true) ? [shaft] : [];
  }

  private dipBetween(down: Shaft, up: Shaft): Pick<Dig, 'floor' | 'shafts' | 'rooms' | 'doors'> | undefined {
    const own = [down.head, down.foot, up.head, up.foot];
    if (new Set(own).size < 4 || [down.after, up.after, down.before, up.before].some((cell) => own.includes(cell))) return undefined;
    const isFree = (one: string) => !own.includes(one) && this.isFree(0, one);
    const way = this.tunnel(down.after, (one) => one === up.after, isFree, CELLS.dip[1]);
    return way && way.length >= CELLS.dip[0] ? { floor: 0, shafts: [down, up], ...this.cryptOn(way, isFree) } : undefined;
  }

  /** A new door for a stretch of corridor that both stairs cut off, with the rooms that hang on it: from a room beside them that is reached some other way. */
  private otherDoor(stretch: readonly string[], shafts: readonly Shaft[]): [string, string] | undefined {
    const cut = new Set(shafts.flatMap(({ head, foot }) => [head, foot]));
    const own = new Set(stretch);
    const roomsOf = (cell: string) => this.openings.filter(({ floor, between }) => floor === 1 && between.includes(cell)).flatMap(({ between }) => between);
    for (const cell of own) for (const next of [...roomsOf(cell), ...(stretch.includes(cell) ? [] : this.in(1, cell)!.cells)]) if (!cut.has(next)) own.add(next);
    const stairs = this.stairs.some(({ bottom, top }) => [bottom, top].some(({ floor, cell }) => floor === 1 && own.has(cell)));
    // Nor may another way of the topology's own start there.
    if (stairs || [...own].some((cell) => { const { place, connection } = this.in(1, cell)!; return place !== null || connection !== null && !stretch.includes(cell); })) return undefined;
    const isGood = (cell: string) => {
      const room = this.in(1, cell);
      return room !== undefined && !own.has(cell) && !cut.has(cell) && room.place === null && ['chamber', 'greatHall', 'corridor', 'courtyard'].includes(room.kind) && !this.isSunken(cell);
    };
    // Into the corridor itself first.
    for (const cells of [stretch, [...own].filter((cell) => this.in(1, cell)!.kind === 'chamber' && !this.isSunken(cell))]) {
      const doors = cells.flatMap((cell) => this.beside.get(cell)!.filter(({ id }) => isGood(id) && !this.isBehindOutsideStair(id, cell)).map(({ id }): [string, string] => [id, cell]));
      if (doors.length > 0) return this.shuffled(doors)[0];
    }
    return undefined;
  }

  /** The way between two stairs, with a crypt round its middle. */
  private cryptOn(way: string[], isFree: (cell: string) => boolean): Pick<Dig, 'rooms' | 'doors'> {
    const middle = Math.floor((way.length - 1) / 2);
    // The rest of the way stays a passage, unless there is none.
    const first = Math.max(0, middle - 1);
    const last = Math.min(way.length - 1, middle + 1);
    const inside = way.slice(first, last + 1);
    const crypt = this.grow(inside, this.between([5, 9]), (cell) => isFree(cell) && !way.includes(cell));
    const [before, after] = [way.slice(0, first), way.slice(last + 1)];
    return {
      rooms: [...(before.length ? [{ kind: 'corridor' as const, cells: before }] : []), { kind: 'crypt', cells: crypt }, ...(after.length ? [{ kind: 'corridor' as const, cells: after }] : [])],
      doors: [...(before.length ? [[before.at(-1)!, inside[0]] as [string, string]] : []), ...(after.length ? [[inside.at(-1)!, after[0]] as [string, string]] : [])],
    };
  }

  /** Takes a route down its two stairs, and sees to what is left of the corridor over it. */
  private turnRoute([down, up]: readonly [Shaft, Shaft], cut?: readonly string[], door?: readonly string[]): boolean {
    if (cut) {
      const isCut = ({ floor, between }: Opening) => floor === 1 && cut.every((cell) => between.includes(cell));
      if (!this.openings.some(isCut)) return false;
      this.openings = this.openings.filter((opening) => !isCut(opening));
      const room = this.in(1, cut[0])!;
      if (room.cells.includes(cut[1])) this.leave(room, room.cells);
      if (this.in(1, cut[0]) === this.in(1, cut[1])) return false;
    }
    if (door) {
      const own = this.in(1, door[1]);
      if (!own || !this.in(1, door[0]) || this.isSunken(door[0])) return false;
      this.open(1, 'doorway', door[0], door[1]);
    }
    const at = (route: Route, cell: string) => route.findIndex((spot) => spot.floor === 1 && spot.cell === cell);
    /** Where a route is in the room of a cell that it need not go through: at its first place there, or its last. */
    const inRoom = (route: Route, cell: string, isLast: boolean) => {
      const room = this.in(1, cell);
      if (!room || !isWayThrough(room)) return at(route, cell);
      const places = route.flatMap((spot, i) => (spot.floor === 1 && room.cells.includes(spot.cell) ? [i] : []));
      return (isLast ? places.at(-1) : places[0]) ?? -1;
    };
    const index = this.routes.findIndex((route, i) => inRoom(route, up.before, true) >= 0 && !this.dips.has(i) && !this.kept.has(i));
    if (index < 0) return false;
    const route = this.routes[index];
    // By its own way as far as the stair, which can also start elsewhere in the gate hall.
    const [leaves, comes] = [inRoom(route, down.before, false), inRoom(route, up.before, true)];
    const aside = this.walk(1, route[Math.max(0, leaves)].cell, down.before);
    const start = aside && [...route.slice(0, Math.max(0, leaves)).map(({ cell }) => cell), ...aside];
    const back = this.walk(1, up.before, route[comes].cell);
    const under = this.walk(0, down.foot, up.foot);
    if (!under || !start || !back) return false;
    // Not by way of any other room.
    const isWithin = (cells: readonly string[], cell: string) => cells.every((one) => this.in(1, one) === this.in(1, cell));
    if (leaves >= 0 && !isWithin(aside, down.before) || !isWithin(back, up.before)) return false;
    const spot = (floor: number) => (cell: string): Spot => ({ floor, cell });
    this.routes = this.routes.map((was, i) => (i !== index ? was
      : [...start.map(spot(1)), spot(1)(down.head), spot(0)(down.head), ...under.map(spot(0)), spot(0)(up.head), spot(1)(up.head), ...back.map(spot(1)), ...route.slice(comes + 1)]));
    this.dips.add(index);
    // The stairs may take cells that it went by before, but none that a route still goes by.
    const taken = new Set([down, up].flatMap(({ head, foot }) => [head, foot]));
    if (this.routes.some((one, i) => one.some(({ floor, cell }, k) => floor === 1 && taken.has(cell) && !(i === index && one[k + 1]?.floor === 0 || i === index && one[k - 1]?.floor === 0)))) return false;
    // Nobody on the route goes along what is left between: it is a passage like any other.
    if (door) for (const cell of route.filter(({ floor }) => floor === 1).map((one) => one.cell)) {
      const room = this.in(1, cell);
      if (room?.connection && !this.routes[index].some((one) => one.floor === 1 && room.cells.includes(one.cell))) this.replace(room, [{ ...room, connection: null }]);
    }
    return true;
  }

  private spreadOpen(floor: number, start: string, within: ReadonlySet<string>): Set<string> {
    const seen = new Set([start]);
    for (const here of seen) for (const { between, floor: on } of this.openings) if (on === floor && between.includes(here)) for (const cell of between) if (within.has(cell)) seen.add(cell);
    return seen;
  }

  /** The shortest walk on one floor. */
  private walk(floor: number, start: string, end: string): string[] | undefined {
    const next = new Map<string, string[]>();
    for (const { floor: on, between: [a, b] } of this.openings) if (on === floor) for (const [p, q] of [[a, b], [b, a]]) next.set(p, [...(next.get(p) ?? []), q]);
    const cameFrom = new Map<string, string | null>([[start, null]]);
    for (const [here] of cameFrom) for (const there of next.get(here) ?? []) if (!cameFrom.has(there)) cameFrom.set(there, here);
    if (!cameFrom.has(end)) return undefined;
    const way: string[] = [];
    for (let here: string | null = end; here !== null; here = cameFrom.get(here)!) way.push(here);
    return way.reverse();
  }

  // Sunken halls.

  /** Sinks the floors of some halls by half a storey, with steps down inside every door. */
  private sinkHalls(most: number) {
    const halls = this.shuffled(this.rooms.filter((room) => canSinkFloor(room))).sort((a, b) => Number(b.kind === 'greatHall') - Number(a.kind === 'greatHall'));
    let sunk = 0;
    for (const { cells: [cell] } of halls) if (sunk < most && !this.isSunken(cell) && this.forImages((image) => this.sinkHall(image(cell)))) sunk++;
  }

  private sinkHall(cell: string): boolean {
    const hall = this.in(1, cell);
    if (!hall || !canSinkFloor(hall)) return false;
    // It lies across a mirror line, and is its own image.
    if (this.sunken.some(({ room }) => room === hall.id)) return true;
    // Nor over a room.
    if (hall.cells.some((one) => this.banks.has(one) || this.in(0, one))) return false;
    const steps = hall.cells.flatMap((one) => this.waysThrough(1, one).filter(({ between }) => between.some((id) => !hall.cells.includes(id))).map(({ between, edge }) => ({ cell: one, from: between.find((id) => id !== one)!, edge })));
    const taken = new Set(steps.map((one) => one.cell));
    if (steps.length === 0 || taken.size < steps.length) return false;
    const floor = hall.cells.filter((one) => !taken.has(one));
    // Each flight takes the cell inside its door, and goes straight on down to the floor.
    if (!steps.every((one) => { const on = this.onFrom(one.from, one.cell); return this.isSquare(one.cell) && on !== undefined && floor.includes(on); })) return false;
    if (floor.length < CELLS.sunkenFloor || !this.isConnected(floor)) return false;
    const lit = hall.cells.flatMap((one) => this.cells.get(one)!.sides.filter(({ beyond, length }) => length > 0.99 && beyond !== undefined && !this.solid.has(beyond) && (this.in(1, beyond) === undefined || this.in(1, beyond)!.openToSky)));
    if (lit.length < LIT_WALLS) return false;
    // Nobody steps off a flight but at its foot.
    const footOf = new Map(steps.map((one) => [one.cell, this.onFrom(one.from, one.cell)!]));
    const isShut = (a: string, b: string) => [[a, b], [b, a]].some(([on, beside]) => footOf.has(on) && footOf.get(on) !== beside && hall.cells.includes(beside));
    const openings = this.openings.filter(({ floor: on, kind, between: [a, b] }) => on !== 1 || kind !== 'open' || !isShut(a, b));
    if (this.routes.some((route) => route.some((spot, i) => i > 0 && spot.floor === 1 && route[i - 1].floor === 1 && isShut(route[i - 1].cell, spot.cell)))) return false;
    this.openings = openings;
    this.sunken = [...this.sunken, { room: hall.id, depth: SUNK, steps: steps.map(({ cell: one, edge }) => ({ cell: one, edge })) }];
    return true;
  }

  // Light wells.

  /** Whether a cell is a court's, with nothing over it. */
  private isUnderSky(cell: string): boolean {
    return this.in(1, cell)?.kind === 'courtyard' && !this.overhead.has(cell) && !this.plan.cloisters.some(({ garth }) => garth === this.in(1, cell)!.id);
  }

  /** Whether two light wells would stand close together. */
  private isNear(one: string, other: string): boolean {
    const [[ax, ay], [bx, by]] = [this.cells.get(one)!.centre, this.cells.get(other)!.centre];
    return Math.hypot(ax - bx, ay - by) < WELLS_APART;
  }

  private isByCourt(cell: string): boolean {
    return [cell, ...this.beside.get(cell)!.map(({ id }) => id)].some((one) => this.isUnderSky(one));
  }

  /** Opens shafts from courts into the rooms right under them, one at most for each room. */
  private openWells(most: number) {
    /** Whether people can still go everywhere in a court, past a well in the middle of one of its cells. */
    const leavesWay = (cell: string) => {
      const court = this.in(1, cell)!;
      const taken = new Set([cell, ...this.wells.map((well) => well.cell)]);
      const left = court.cells.filter((one) => !taken.has(one));
      return left.length > 0 && this.isConnected(left) && this.waysThrough(1, cell).length === 0 && !this.isByOutsideStair(cell);
    };
    const put = (cell: string): boolean => {
      const room = this.in(0, cell);
      if (this.wells.some((well) => well.cell === cell)) return true;
      if (!room || !this.isUnderSky(cell) || this.wells.some((well) => well.room === room.id || this.isNear(well.cell, cell)) || !leavesWay(cell)) return false;
      this.wells = [...this.wells, { room: room.id, court: this.in(1, cell)!.id, cell, at: this.cells.get(cell)!.centre, half: WELL_HALF }];
      return true;
    };
    const cells = this.shuffled(this.rooms.filter(({ kind, floor }) => floor === 0 && kind !== 'straightStair')
      .flatMap(({ cells: own }) => own.filter((cell) => this.isUnderSky(cell) && this.isSquare(cell))));
    let opened = 0;
    for (const cell of cells) if (opened < most && !this.wells.some((well) => well.cell === cell) && this.forImages((image) => put(image(cell)))) opened++;
  }
}

/** Great halls, and other rooms of the castle's own that are large enough for one. */
const canSinkFloor = ({ kind, floor, cells }: Room): boolean => floor === 1 && (kind === 'greatHall' || kind === 'chamber') && cells.length > CELLS.sunkenFloor;

const isSameWay = (one: Room['connection'], other: Room['connection']) => one !== null && other !== null && one.from === other.from && one.to === other.to;

/** Whether a room is where a way from place to place starts or ends. */
const isEndOf = ({ kind, place }: Room, way: NonNullable<Room['connection']>) => kind === 'gateHall' || place !== null && (place === way.from || place === way.to);

const placeKey = ([x, y]: Point) => `${Math.round(x * 100)},${Math.round(y * 100)}`;
