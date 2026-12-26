import type { Symmetry } from '../recipe/recipe';
import { isMirror, MOTIONS } from '../symmetry/symmetry';
import type { Connection } from '../topology/topology';
import { Building, type Side } from './building';
import { storeysAbove } from './grand';
import { OutOfEffort } from './corridors';
import {
  CROWDED_PATHS, DeadEnd, LayoutMaker, MANY_PATHS, OCTAGON_HALL, range, rect, ROOM_SHAPES, SMALL_SHAPES,
  type Layout, type LayoutRequest, type Shape, type StairSite,
} from './layOut';

/** The entrance hall runs from each gate to the castle's middle, this many cells wide on either side of its own middle. */
export const ARM_HALF_WIDTH = 1;

/** Rooms that are the same on both sides of a mirror line through their anchor, whichever way it runs. */
const LINE_SHAPES: readonly Shape[] = [
  rect(3, 3), OCTAGON_HALL,
  ...[[1, 3], [2, 3], [3, 1], [3, 2]].map(([deep, wide]): Shape => ({
    cells: range(0, deep - 1).flatMap((i) => range(0, wide - 1).map((j) => [wide === 3 ? i : i - 1, wide === 3 ? j - 1 : j] as const)),
  })),
];
const CENTRED: Shape = { cells: range(-1, 1).flatMap((a) => range(-1, 1).map((b) => [a, b] as const)) };
/** For eight paths: five cells across, without its corners. */
const LARGE_CENTRED: Shape = { cells: range(-2, 2).flatMap((a) => range(-2, 2).map((b) => [a, b] as const)).filter(([a, b]) => Math.abs(a) + Math.abs(b) < 4) };

/**
 * Lays a castle out so that it is symmetric about its middle. The top room stands in the very middle, over a hall that
 * runs in from a gate on each image of the front. One sector's paths are laid out, and the building does
 * everything to all the images as well.
 *
 * With mirrors, a path keeps to the wedge between two mirror lines, since on a line it would meet its own image. With
 * turns alone it may go anywhere, so long as it keeps clear of its images; so on one floor it can pass over where
 * an image went on the floor below.
 */
export function layOutRound(request: LayoutRequest, symmetry: Symmetry): Layout {
  return new RoundLayoutMaker(request, symmetry).make();
}

class RoundLayoutMaker extends LayoutMaker {
  /** The sector's paths: those off the mirror lines, and the one on the line in through the gate, if there is one. */
  private readonly free: number[] = [];
  private ray: number | null = null;
  /** The place of the sector that each place is an image of, and by which motion. */
  private readonly origins = new Map<string, { own: string; motion: number }>();
  /** The motions that leave each place of the sector where it is. */
  private readonly keptBy = new Map<string, number[]>();
  private readonly mirrors: number[];
  private readonly centre: number;

  constructor(request: LayoutRequest, private readonly symmetry: Symmetry) {
    super(request, new Building(request.lattice, request.topology.floors + storeysAbove(request.grand), request.topology.floors, MOTIONS[symmetry]));
    const { images, sector } = request.topology.round!;
    this.building.namePlaces(images);
    this.centre = request.lattice.at(0, 0);
    this.mirrors = MOTIONS[symmetry].flatMap((motion, i) => (isMirror(motion) ? [i] : []));
    for (const id of sector) {
      images.forEach((image, motion) => { if (!this.origins.has(image[id])) this.origins.set(image[id], { own: id, motion }); });
      this.keptBy.set(id, images.flatMap((image, motion) => (image[id] === id ? [motion] : [])));
    }
    const own = new Set(sector);
    request.topology.paths.forEach((path, i) => {
      if (!path.every((id) => own.has(id))) return;
      if (this.keptBy.get(path[1])!.length === 1) this.free.push(i);
      else this.ray = i;
    });
  }

  override make(): Layout {
    this.chooseSides();
    this.findLinks();
    this.buildCurtainWall();
    this.setTopRoom(this.centre);
    if (this.ray !== null) this.layOutRay(this.ray);
    this.buildGateHall();
    this.buildUp();
    this.openGorge();
    this.placeGrandThings();
    this.layOutFrom(1);
    return { building: this.building, gateHall: this.gateHall, topRoom: this.topRoom, crown: this.crown, core: this.core, scaledKeep: this.scaledKeep };
  }

  protected override get copies(): number {
    return this.building.motionCount;
  }

  // Which side things are on, and what they are images of.

  protected override linePath(): number | null {
    return this.ray;
  }

  protected override freePaths(): number[] {
    return this.free;
  }

  protected override get pathSide(): Side {
    return 'half';
  }

  protected override chooseSides() {
    for (const [id, motions] of this.keptBy) this.side.set(id, motions.length === 1 ? 'half' : 'line');
  }

  /** `half` is one sector between mirror lines, or everywhere but the middle if there are none. `line` is the way from the middle to the back. */
  protected override onSide(cell: number, side: Side): boolean {
    const [a, b] = [this.lattice.a(cell), this.lattice.b(cell)];
    if (side === 'all') return true;
    if (side === 'line') return b === 0 && a > 0;
    switch (this.symmetry) {
      case 'axisMirror': return a < b;
      case 'twoMirrors': return a > 0 && b > 0;
      case 'fourMirrors': return a > b && b > 0;
      default: return cell !== this.centre;
    }
  }

  protected override locate(id: string) {
    return this.origins.get(id)!;
  }

  protected override isBuiltTo(): boolean {
    return true;
  }

  protected override meetsImage(from: string, to: string): ((cell: number) => boolean) | null {
    const { images } = this.topology.round!;
    if (from === to || this.keptBy.get(this.locate(from).own)!.length > 1 || this.locate(from).own !== this.locate(to).own) return null;
    const mirror = this.mirrors.find((motion) => images[motion][from] === to);
    return mirror === undefined ? null : (cell) => cell !== this.centre && this.building.image(mirror, cell) === cell;
  }

  /** One of each set of images: the first in the topology's order starts from the sector. */
  protected override hungOn(floor: number): Connection[] {
    const seen = new Set<string>();
    return super.hungOn(floor).filter(({ from, to }) => {
      if (seen.has(`${from} ${to}`)) return false;
      for (const image of this.topology.round!.images) seen.add(`${image[from]} ${image[to]}`).add(`${image[to]} ${image[from]}`);
      return true;
    });
  }

  protected override shapesFor(place: string) {
    if (this.keptBy.get(place)!.length === 1) return { wanted: ROOM_SHAPES, small: SMALL_SHAPES };
    const isMiddle = this.keptBy.get(place)!.some((motion) => motion > 0 && !this.mirrors.includes(motion));
    if (isMiddle) return { wanted: [CENTRED, OCTAGON_HALL], small: [CENTRED, rect(1, 1)] };
    return { wanted: LINE_SHAPES, small: [...LINE_SHAPES.slice(2), rect(1, 1)] };
  }

  protected override isAnchor(cell: number, side: Side): boolean {
    return side !== 'half' || this.onSide(cell, side);
  }

  protected override mayStand(place: string, cells: readonly number[]): boolean {
    const [wanted, kept] = [this.keptBy.get(place)!, this.building.keptBy(cells)];
    if (!kept || kept.length !== wanted.length || kept.some((motion) => !wanted.includes(motion))) return false;
    return wanted.length > 1 || this.mirrors.length === 0 || cells.every((cell) => this.onSide(cell, 'half'));
  }

  // The castle's parts.

  protected override setTopRoom(centre: number) {
    const { building, floors, topology: { paths } } = this;
    const shape = paths.length >= MANY_PATHS ? LARGE_CENTRED : this.ray === null && this.request.rng() < 0.5 ? OCTAGON_HALL : CENTRED;
    this.reach = Math.max(...shape.cells.map(([a]) => a));
    const cells = this.fit(shape, 0, 0, floors, 1);
    if (!cells) throw new DeadEnd('no space for the top room');
    this.topRoom = this.put(shape, cells, centre, 'topRoom', floors, 1, 'top-room');
    this.crown = centre;
    for (const cell of cells) this.core.add(cell);
    this.keepClearRound(cells, floors);
    building.buildUnder(cells, floors);
  }

  private reach = 1;

  protected override buildGateHall() {
    const { building, lattice, floors, walls: { deep, hall } } = this;
    // A path on the mirror line climbs a stair that stands in the middle of the hall.
    const cells = hall.filter((cell) => building.isFree(1, cell));
    this.gateHall = building.addRoom('gateHall', 1, cells, { place: 'entrance' });
    building.openInside(cells, 1);
    this.placeRooms.set('entrance', this.gateHall);
    building.buildUnder(hall, Math.min(floors, this.between(1, 2)));
    for (const cell of hall) for (const one of [cell, ...lattice.neighbours[cell]]) if (one >= 0) this.core.add(one);
    const gatehouse = { a0: -deep, a1: -deep + 2, b0: -ARM_HALF_WIDTH - 1, b1: ARM_HALF_WIDTH + 1 };
    this.buildUpTo(gatehouse, Math.min(floors, this.walkFloor + 1));
    this.addToCore(gatehouse);
  }

  /** The keep in the middle, a step down round it, and lower ranges along the wall, with courts between. */
  protected override buildUp() {
    const { floors, walls: { deep, back, wide }, ringInset } = this;
    const roomsAtTop = this.topology.places.filter(({ kind, floor }) => kind === 'destinationRoom' && floor === floors).length;
    const paths = this.topology.paths.length;
    // Arches need open ground to span.
    const hasArches = this.request.grand.greatArches > 0;
    const area = 26 + (paths >= CROWDED_PATHS && !hasArches ? 16 : 9) * paths + 9 * roomsAtTop;
    // The keep leaves at least two cells between itself and the wall.
    const [mostA, mostB] = [Math.min(deep, back), wide].map((reach) => reach - ringInset - 3);
    const swaps = MOTIONS[this.symmetry].some(({ aa }) => aa === 0);
    let [halfA, halfB] = [this.reach + 1, this.reach + 1];
    for (let i = 0; i < 30 && (2 * halfA + 1) * (2 * halfB + 1) < area; i++) {
      const growA = this.request.rng() < 0.5;
      if (growA || swaps) halfA = Math.min(halfA + 1, mostA);
      if (!growA || swaps) halfB = Math.min(halfB + 1, mostB);
    }
    const keep = { a0: -halfA, a1: halfA, b0: -halfB, b1: halfB };
    if (this.request.grand.scales > 1) {
      this.buildScaledKeep();
      this.buildRanges([mostA - this.scaledKeep, mostB - this.scaledKeep]);
      return;
    }
    if (this.symmetry === 'eightfold') {
      // The keep has eight sides too, and so has the step round it.
      const half = Math.min(halfA + 1, mostA - 1);
      this.buildEightSided(half, floors);
      if (floors >= 4 && half < mostA - 1) this.buildEightSided(half + 1, floors - 1);
      this.buildRanges([mostA - half, mostB - half]);
      return;
    }
    this.buildUpTo(keep, floors);
    this.addToCore(keep);
    if (floors >= 4 && halfA < mostA && halfB < mostB) this.buildUpTo({ a0: -halfA - 1, a1: halfA + 1, b0: -halfB - 1, b1: halfB + 1 }, floors - 1);
    this.buildRanges([mostA - halfA, mostB - halfB]);
  }

  /** Builds up an eight-sided block round the middle, its sides as nearly alike as the grid allows. */
  private buildEightSided(half: number, floors: number) {
    const { lattice, building } = this;
    for (const cell of this.region) {
      const [a, b] = [Math.abs(lattice.a(cell)), Math.abs(lattice.b(cell))];
      if (Math.max(a, b) > half || a + b > Math.round(half * Math.SQRT2)) continue;
      building.buildUnder([cell], floors);
      if (floors === this.floors) this.core.add(cell);
    }
  }

  /** The lower ranges on each side that has the space for one, the same on all the images of a side. */
  protected override buildRanges([spaceA, spaceB]: readonly number[]) {
    const { building, floors, walkFloor: walk } = this;
    // The sides of the plan: before, behind, left and right. A motion takes each to another.
    const sides = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    const ranges = sides.map(([a, b]) => {
      const first = Math.min(...MOTIONS[this.symmetry].map(({ aa, ab, ba, bb }) =>
        sides.findIndex(([x, y]) => x === aa * a + ab * b && y === ba * a + bb * b)));
      return { first, depth: 0, height: 0 };
    });
    ranges.forEach((one, i) => {
      if (one.first !== i) return;
      const space = i < 2 ? spaceA : spaceB;
      one.depth = this.request.grand.greatArches > 0 ? 0 : space >= 2 ? this.between(1, Math.min(2, space - 1)) + 0 : this.request.rng() < 0.3 ? 1 : 0;
      one.height = Math.min(floors, this.request.hasFreeWings ? walk : Math.max(walk, Math.round(floors * (0.35 + 0.3 * this.request.rng()))));
    });
    for (const cell of this.region) {
      const { depth, height } = ranges[ranges[wallSide(this.lattice.a(cell), this.lattice.b(cell))].first];
      if (this.walls.depth[cell] <= this.ringInset + 1 + depth) building.buildUnder([cell], height);
    }
  }

  // The path on the mirror line. It runs from the middle to the back and to again, floor by floor, always in the line.

  private layOutRay(path: number) {
    const { building, lattice, floors, reach } = this;
    const last = Math.min(this.walls.deep, this.walls.back) - 1 - this.ringInset;
    /** Which way it goes on a floor: in towards the middle on the top one, and the other way on each one below. */
    const way = (floor: number) => ((floors - floor) % 2 === 0 ? -1 : 1);
    const isDoor = (id: string | null | undefined) => typeof id === 'string' && this.kindOf(id) === 'waypoint';
    type Piece = { id: string | null; from: number; to: number; floor: number };
    /** Where the stairs from this floor up can stand, with the pieces of the path on it and above, if the last one stands at `start`. */
    const goOn = (floor: number, stairs: readonly number[], roomDepth: () => number): { stairs: readonly number[]; pieces: Piece[] } | null => {
      const [start, ahead] = [stairs.at(-1)!, way(floor)];
      const items: { id: string | null; depth: number }[] = this.pathPlaces[path][floor].map((id) => ({ id, depth: this.kindOf(id) === 'destinationRoom' ? roomDepth() : 1 }));
      if (!isDoor(items[0]?.id)) items.unshift({ id: null, depth: 1 });
      if (floor < floors && !(isDoor(items.at(-1)?.id) && items.length > 1)) items.push({ id: null, depth: 1 });
      const length = items.reduce((sum, { depth }) => sum + depth, 0);
      const least = floor + 1 === floors || this.hasMiddleRoom(floor) || this.hasMiddleRoom(floor + 1) ? reach + 2 : 2;
      const spares = floor === floors ? [start - reach - 1 - length].filter((spare) => spare >= 0) : range(0, last).filter((spare) => {
        const end = start + ahead * (length + spare + 1);
        return end >= least && end <= last && stairs.every((stair) => Math.abs(stair - end) !== 1);
      });
      for (const spare of this.shuffled(spares)) {
        const next = floor === floors ? { stairs, pieces: [] } : goOn(floor + 1, [...stairs, start + ahead * (length + spare + 1)], roomDepth);
        if (!next) continue;
        // The spare cells go in one place: never between a stair and its door.
        const gapAfter = this.between(0, Math.max(0, items.length - (floor === floors ? 1 : 2)));
        let at = start;
        const pieces = items.map(({ id, depth }, j) => {
          const [near, far] = [at + ahead, at + ahead * depth];
          at = far + (j === gapAfter ? ahead * spare : 0);
          return { id, from: Math.min(near, far), to: Math.max(near, far), floor };
        });
        return { stairs: next.stairs, pieces: [...pieces, ...next.pieces] };
      }
      return null;
    };
    for (let attempt = 0; attempt < 12; attempt++) {
      // The stair up from the ground floor stands in the middle of the hall, with its door's cell before it.
      const firsts = this.shuffled(range(way(1) > 0 ? 3 : 2, way(1) > 0 ? last : last - 2));
      const found = firsts.reduce<ReturnType<typeof goOn>>((so, first) => so ?? goOn(2, [first], () => (this.request.rng() < 1 - attempt / 8 ? this.between(1, 3) : 1)), null);
      if (!found) continue;
      const { stairs } = found;
      const door = stairs[0] - way(1);
      const placed: Piece[] = [{ id: this.pathPlaces[path][1][0], from: door, to: door, floor: 1 }, ...found.pieces];
      stairs.forEach((a, i) => {
        const floor = i + 1;
        const [cell, door] = [lattice.at(a, 0), lattice.at(a - way(floor), 0)];
        if (![floor, floor + 1].every((on) => building.isFree(on, cell) && building.isFree(on, door)) || !building.canBeOctagon(cell)) throw new DeadEnd('no space for a stair on the mirror line');
        building.addOctagon(cell);
        this.giveStair(path, floor, this.addStair(floor, 'spiral', [cell], cell, door, door));
      });
      for (const { id, from, to, floor } of placed) {
        if (id === null || this.placeRooms.has(id)) continue;
        const isRoom = this.kindOf(id) === 'destinationRoom';
        const shape = isRoom ? { cells: rect(to - from + 1, 3, -1).cells } : rect(1, 1);
        const cells = this.fit(shape, from, 0, floor, 1, true);
        if (!cells || !this.mayStand(id, cells)) throw new DeadEnd(`no space for ${id} on the mirror line`);
        this.put(shape, cells, lattice.at(from, 0), isRoom ? 'destinationRoom' : 'corridor', floor, 1, id);
      }
      return;
    }
    throw new DeadEnd('the path on the mirror line does not fit');
  }

  private hasMiddleRoom(floor: number): boolean {
    return this.topology.places.some(({ id, kind, floor: on }) => on === floor && kind === 'destinationRoom' && this.topology.round!.images.every((image) => image[id] === id));
  }

  // Stairs and corridors.

  protected override straightWalk(floor: number, start: number, foot: number): number {
    return floor === 1 ? Math.min(...this.building.rooms[this.gateHall].cells.map((cell) => this.apart(cell, foot))) : this.apart(start, foot);
  }

  /** Where the paths come together on the ground floor. */
  protected override gateMiddle(): number {
    return this.centre;
  }

  /**
   * Gives the stairs up from a floor to the sector's paths: of all the ways to share them out, and with turns alone, of
   * all the images each could take, the one that leaves the corridors least tangled.
   */
  protected override dealStairs(floor: number, sites: Map<number, StairSite>) {
    const { building } = this;
    const paths = [...sites.keys()].sort((x, y) => x - y);
    if (paths.length === 0 && this.topology.stairwells) return;
    const stairs = paths.map((path) => sites.get(path)!);
    const turns = this.mirrors.length === 0 ? range(0, building.motionCount - 1) : [0];
    // A path that climbs by a stairwell has its place already.
    const isDealt = ({ one, other }: { one: number; other: number }) => sites.has(one) && sites.has(other);
    const linked = this.linksOn(floor).filter(isDealt);
    const linkedAbove = floor + 1 === this.floors ? this.linksOn(floor + 1).filter(isDealt) : [];
    let best: { score: number; order: StairSite[] } | null = null;
    const all = orders(stairs);
    // This is work too, and counts as some of the searching a castle may have.
    this.request.effort.left -= Math.ceil((all.length * turns.length ** paths.length) / 4);
    if (this.request.effort.left <= 0) throw new OutOfEffort();
    for (const order of all) {
      for (let choice = 0; choice < turns.length ** paths.length; choice++) {
        const turned = order.map((site, i) => this.turned(site, turns[Math.floor(choice / turns.length ** i) % turns.length]));
        const score = this.tangleOf(floor, paths, turned, linked, linkedAbove) + 4 * this.request.rng();
        if (!best || score < best.score) best = { score, order: turned };
      }
    }
    paths.forEach((path, i) => this.giveStair(path, floor, best!.order[i]));
  }

  private turned({ room, bottom, top, at }: StairSite, motion: number): StairSite {
    const { building } = this;
    const image = (index: number) => {
      const { floor, cells } = building.rooms[index];
      return building.owner[floor][building.image(motion, cells[0])];
    };
    return motion === 0 ? { room, bottom, top, at } : { room: image(room), bottom: image(bottom), top: image(top), at: building.image(motion, at) };
  }

  /** The pairs of the sector's paths that something joins on a floor, with the motion from the second to the image that is joined. */
  private linksOn(floor: number): { one: number; other: number; motion: number }[] {
    const pathOf = new Map(this.free.flatMap((path) => this.topology.paths[path].slice(1, -1).map((id) => [id, path] as const)));
    const hung = this.hungOn(floor);
    /** What a place is, or is hung on: a path, and the motion to its image. */
    const ends = (id: string, from: string): { path: number; motion: number }[] => {
      const { own, motion } = this.locate(id);
      const path = pathOf.get(own);
      if (path !== undefined) return [{ path, motion }];
      return hung.flatMap((other) => (other.from === id && other.to !== from ? ends(other.to, id) : []));
    };
    return hung.flatMap(({ from, to }) => {
      const one = pathOf.get(from);
      return one === undefined ? [] : ends(to, from).filter(({ path, motion }) => path !== one || motion !== 0).map(({ path, motion }) => ({ one, other: path, motion }));
    });
  }

  /** How awkward the corridors of a floor would be: how many cross as straight lines, and how far apart linked paths are. */
  private tangleOf(floor: number, paths: number[], order: StairSite[], linked: ReturnType<RoundLayoutMaker['linksOn']>, linkedAbove: typeof linked): number {
    const { lattice, building } = this;
    const lines = paths.map((path, i): [number, number] => {
      const foot = order[i].at;
      if (floor > 1) return [building.rooms[this.stairsFor.get(`${path}/${floor - 1}`)!.top].cells[0], foot];
      const { cells } = building.rooms[this.gateHall];
      return [cells.reduce((least, cell) => (this.apart(cell, foot) < this.apart(least, foot) ? cell : least)), foot];
    });
    const turn = (p: number, q: number, r: number) =>
      Math.sign((lattice.a(q) - lattice.a(p)) * (lattice.b(r) - lattice.b(p)) - (lattice.b(q) - lattice.b(p)) * (lattice.a(r) - lattice.a(p)));
    let sum = 0;
    const motions = this.mirrors.length === 0 ? range(0, building.motionCount - 1) : [0];
    lines.forEach(([p, q], i) => {
      for (let j = i; j < lines.length; j++) {
        for (const motion of motions) {
          if (j === i && motion === 0) continue;
          const [r, s] = lines[j].map((cell) => building.image(motion, cell));
          if (turn(p, q, r) !== turn(p, q, s) && turn(r, s, p) !== turn(r, s, q)) sum += 6;
        }
      }
    });
    const indexOf = new Map(paths.map((path, i) => [path, i]));
    for (const { one, other, motion } of linked) {
      const [here, there] = [lines[indexOf.get(one)!], lines[indexOf.get(other)!].map((cell) => building.image(motion, cell))];
      sum += Math.min(...here.flatMap((cell) => there.map((far) => this.apart(cell, far))));
      // The hall parts the ground floor, and nothing can be joined through it.
      if (floor === 1 && this.groundOf(here[1]) !== this.groundOf(there[1])) sum += 100;
    }
    for (const { one, other, motion } of linkedAbove) {
      sum += 0.7 * this.apart(order[indexOf.get(one)!].at, building.image(motion, order[indexOf.get(other)!].at));
    }
    return sum;
  }

  /** Which part of the ground floor a cell is in, of those that the arms of the hall divide it into. */
  private groundOf(cell: number): string {
    const { walls: { hall }, lattice } = this;
    const [a, b] = [lattice.a(cell), lattice.b(cell)];
    this.arms ??= [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([x, y]) => hall.includes(lattice.at(4 * x, 4 * y)));
    // The arms in the order they come round the middle; a cell is between the last one before it and the next.
    const turn = (x: number, y: number) => (Math.atan2(y, x) + 2 * Math.PI) % (2 * Math.PI);
    return String(this.arms.filter(([x, y]) => turn(x, y) < turn(a, b)).length % this.arms.length);
  }

  private arms?: number[][];

  /** On the mirror line a corridor goes straight on, not in from one side. */
  protected override endsOf(ones: readonly number[], others: readonly number[] | null, cells: readonly number[]): [number, number | null] {
    const { lattice } = this;
    const straight = (group: readonly number[], other: number) => {
      const line = this.onSide(other, 'line') ? group.filter((cell) => lattice.b(cell) === 0 && lattice.neighbours[cell].includes(other)) : [];
      return line.length > 0 ? line : group;
    };
    if (this.ray === null) return super.endsOf(ones, others, cells);
    if (cells.length > 0) return super.endsOf(straight(ones, cells[0]), others && straight(others, cells.at(-1)!), cells);
    const pair = others!.flatMap((other) => (this.onSide(other, 'line') ? straight(ones, other).filter((one) => lattice.b(one) === 0 && lattice.neighbours[one].includes(other)).map((one) => [one, other] as [number, number]) : []));
    return pair.length > 0 ? pair[0] : super.endsOf(ones, others, cells);
  }
}

/** Which side of the castle a cell is on: 0 before, 1 behind, 2 to the left, 3 to the right. */
export function wallSide(a: number, b: number): number {
  return Math.abs(a) >= Math.abs(b) ? (a < 0 ? 0 : 1) : b < 0 ? 2 : 3;
}

/** Every order of a few things. */
function orders<T>(things: readonly T[]): T[][] {
  if (things.length < 2) return [things.slice()];
  return things.flatMap((thing, i) => orders([...things.slice(0, i), ...things.slice(i + 1)]).map((rest) => [thing, ...rest]));
}
