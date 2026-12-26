import { middleRooms, type CastleRecipe } from '../recipe/recipe';
import { createRng } from '../rng';
import { inTurn, isMirror, MOTIONS, sectorEdges, sectorPaths, type Symmetry } from '../symmetry/symmetry';
import { chooseDescents, chooseStairwells, isLanding, type StairwellClimb } from './stairwells';
import type { Connection, Place, PlaceKind, Topology } from './topology';

/** A place of the sector while the castle is being made. */
interface Draft {
  kind: PlaceKind;
  floor: number;
  /** The motions that leave it where it is. */
  keptBy: readonly number[];
  /** Whether something is joined to it on either side, for a place on a path. */
  left: boolean;
  right: boolean;
}

/** One connection of the sector: from a place to the image of another by a motion. */
interface Join {
  from: Draft;
  to: Draft;
  by: number;
}

/** A gap between two paths that a link or a room may join across. */
interface Gap {
  from: number;
  to: number;
  by: number;
  /** The lowest floor it can be joined on. On floor 1 the hall lies between the sectors. */
  lowest: number;
}

/**
 * Makes the topology of a castle that is symmetric about its middle: every path starts from a hall in the middle of
 * the ground floor and ends in the top room above it.
 *
 * Only one sector is thought up, and the symmetry's motions repeat it. Its paths run side by side, as in
 * `createTopology.ts`, and rooms and links are hung on them the same way, so the same promises hold.
 */
export function createRoundTopology(recipe: CastleRecipe, symmetry: Symmetry, seed: number): Topology {
  return new RoundTopologyMaker(recipe, symmetry, seed).make();
}

class RoundTopologyMaker {
  private readonly rng;
  private readonly floors: number;
  private readonly motions: readonly number[];
  private readonly entrance: Draft;
  private readonly topRoom: Draft;
  /** The sector's paths side by side, and last the one on the mirror line, if there is one. */
  private readonly onPath: Draft[][][];
  private readonly free: number;
  private readonly onLine: boolean;
  /** The motions that keep the mirror line through the gate where it is. */
  private readonly lineMotions: number[];
  private readonly gaps: Gap[];
  private readonly rooms: Draft[] = [];
  private readonly joins: Join[] = [];
  /** The gaps that already have something across them, as `gap/floor`, and the floors with a room in the middle. */
  private readonly bridged = new Set<string>();
  private readonly middleFloors = new Set<number>();
  private readonly climbs: StairwellClimb[];
  private readonly descents: { path: number; floor: number; upper: Draft[]; lower: Draft[] }[] = [];

  constructor(private readonly recipe: CastleRecipe, private readonly symmetry: Symmetry, seed: number) {
    this.rng = createRng(seed);
    this.floors = recipe.floors;
    this.motions = MOTIONS[symmetry].map((_, i) => i);
    const { free, onLine } = sectorPaths(symmetry, recipe.pathsToTopRoom)!;
    [this.free, this.onLine] = [free, onLine];
    // Staying put, and the mirror across b = 0.
    this.lineMotions = this.motions.filter((i) => MOTIONS[symmetry][i].aa === 1);
    this.entrance = this.draft('entrance', 1, this.motions);
    this.topRoom = this.draft('topRoom', this.floors, this.motions);
    this.onPath = Array.from({ length: free + (onLine ? 1 : 0) }, () => Array.from({ length: this.floors }, () => []));
    this.climbs = chooseStairwells(Math.ceil(recipe.stairwells / this.motions.length), range(free), recipe.floors, this.rng);
    const end = { first: 0, last: free - 1 };
    this.gaps = free === 0 ? [] : [
      ...range(free - 1).map((path) => ({ from: path, to: path + 1, by: 0, lowest: 1 })),
      ...sectorEdges(symmetry)
        // A path on the mirror line lies in the gap across it.
        .filter(({ from, by }) => !(onLine && from === 'first' && this.lineMotions.includes(by)))
        .map(({ from, to, by }, i) => ({ from: end[from], to: end[to], by, lowest: i === 0 && isMirror(MOTIONS[symmetry][by]) ? 1 : 2 })),
    ];
  }

  make(): Topology {
    this.addRooms();
    this.addLinks();
    this.fillWithWaypoints();
    for (const { path, floor } of chooseDescents(this.recipe.descents, range(this.free), this.motions.length, this.floors, this.climbs, this.rng)) {
      const some = (on: number) => range(1 + this.below(2)).map(() => this.draft('waypoint', on));
      this.descents.push({ path, floor, upper: some(floor + 1), lower: some(floor) });
    }
    return this.write();
  }

  private draft(kind: PlaceKind, floor: number, keptBy: readonly number[] = [0]): Draft {
    return { kind, floor, keptBy, left: false, right: false };
  }

  // Choosing at random.

  private below(count: number): number {
    return Math.floor(this.rng() * count);
  }

  private pick<T>(choices: readonly T[]): T {
    return choices[this.below(choices.length)];
  }

  // Places on paths.

  private isLine(path: number): boolean {
    return path === this.free;
  }

  /** Puts a new place somewhere along a path's stretch of one floor. */
  private addToPath(kind: PlaceKind, path: number, floor: number): Draft {
    const stretch = this.onPath[path][floor - 1];
    const place = this.draft(kind, floor, this.isLine(path) ? this.lineMotions : [0]);
    stretch.splice(this.below(stretch.length + 1), 0, place);
    return place;
  }

  /** A junction on a path with nothing on the given side yet: sometimes one already there, otherwise a new one. */
  private junctionFreeOn(side: 'left' | 'right', path: number, floor: number, not?: Draft): Draft {
    const free = this.onPath[path][floor - 1].filter((place) => place.kind === 'junction' && !place[side] && place !== not);
    const isFull = !this.hasSpace(path, floor, null) && this.onPath[path][floor - 1].length > 0;
    const junction = free.length > 0 && (isFull || this.rng() < 0.5) ? this.pick(free) : this.addToPath('junction', path, floor);
    junction[side] = true;
    return junction;
  }

  /** Whether something more can stand on a path here, or hang from it on a side. A stairwell's landing is one place. */
  private hasSpace(path: number, floor: number, side: 'left' | 'right' | null): boolean {
    if (!isLanding(this.climbs, path, floor)) return true;
    const on = this.onPath[path][floor - 1];
    return side !== null && (on.length === 0 || (on[0].kind === 'junction' && !on[0][side]));
  }

  private isOpen(gap: number, floor: number): boolean {
    const { from, to, by } = this.gaps[gap];
    if (isMirror(MOTIONS[this.symmetry][by])) return this.hasSpace(from, floor, 'left') && this.hasSpace(from, floor, 'right');
    // A path that is joined to its own image needs two junctions of its own.
    return from === to ? this.hasSpace(from, floor, null) : this.hasSpace(from, floor, 'right') && this.hasSpace(to, floor, 'left');
  }

  private openGaps(floor: number): number[] {
    return range(this.gaps.length).filter((gap) => this.isOpen(gap, floor) && floor >= this.gaps[gap].lowest && !this.middleFloors.has(floor) && !this.bridged.has(`${gap}/${floor}`));
  }

  /** The two places at the ends of whatever is to cross a gap. Across a mirror line they are images, so one is enough. */
  private bridge(gap: number, floor: number): [Draft, Draft] {
    this.bridged.add(`${gap}/${floor}`);
    const { from, to, by } = this.gaps[gap];
    const isAcross = isMirror(MOTIONS[this.symmetry][by]);
    // On its first side a path is crossed to the left, and on its last to the right.
    const left = this.junctionFreeOn(isAcross && gap === this.gaps.length - 1 && this.gaps.length > this.free ? 'left' : 'right', from, floor);
    return [left, isAcross ? left : this.junctionFreeOn('left', to, floor, left)];
  }

  /**
   * A floor for something more on a path. The path on the mirror line can't turn aside, so it takes no more on one
   * floor than on another, and nothing on the ground floor, where it is still inside the hall.
   */
  private floorFor(path: number): number {
    if (!this.isLine(path)) return 1 + this.below(this.floors);
    const lengths = this.onPath[path].slice(1).map((stretch) => stretch.length);
    return this.pick(lengths.flatMap((length, i) => (length === Math.min(...lengths) ? [i + 2] : [])));
  }

  // Rooms.

  private addRooms() {
    const { recipe: { otherDestinationRooms: count }, floors, symmetry } = this;
    const middle = middleRooms(symmetry, count);
    const between = range(floors - 2).map((i) => i + 2);
    for (let i = 0; i < middle; i++) this.addMiddleRoom(between.splice(this.below(between.length), 1)[0]);
    const size = this.motions.length;
    const rest = count - middle;
    // What does not come out even stands on a mirror line, where a room has half as many images.
    if (rest % size > 0) this.addLineRoom();
    for (let i = 0; i < Math.floor(rest / size); i++) this.addRoomAnywhere();
  }

  /** A room in the middle of a floor, with a way in from every image of one path. */
  private addMiddleRoom(floor: number) {
    this.middleFloors.add(floor);
    const room = this.addRoom(floor, this.motions);
    const wide = range(this.onPath.length).filter((path) => this.hasSpace(path, floor, null));
    const path = wide.length > 0 ? this.pick(wide) : this.below(this.onPath.length);
    const junction = this.addToPath('junction', path, floor);
    junction.left = junction.right = true;
    this.joins.push({ from: junction, to: room, by: 0 });
  }

  private addLineRoom() {
    if (this.onLine) {
      this.addToPath('destinationRoom', this.free, this.floorFor(this.free));
      return;
    }
    const across = this.gaps.findIndex(({ by }) => isMirror(MOTIONS[this.symmetry][by]));
    const open = range(this.floors).map((i) => i + 1).filter((on) => this.openGaps(on).includes(across));
    this.addJoiningRoom(across, this.pick(open));
  }

  private addRoom(floor: number, keptBy: readonly number[]): Draft {
    const room = this.draft('destinationRoom', floor, keptBy);
    this.rooms.push(room);
    return room;
  }

  /** Adds a room off the mirror lines: on a path, beside one, or joining two. */
  private addRoomAnywhere() {
    const path = this.below(this.onPath.length);
    const floor = this.floorFor(path);
    const gaps = this.openGaps(floor).filter((gap) => !isMirror(MOTIONS[this.symmetry][this.gaps[gap].by]));
    const ways = [
      () => this.addSideRoom(path, this.hasSpace(path, floor, 'left') && this.hasSpace(path, floor, 'right') ? floor : 1),
      ...(this.isLine(path) || !this.hasSpace(path, floor, null) ? [] : [() => this.addToPath('destinationRoom', path, floor)]),
      ...(gaps.length > 0 ? [() => this.addJoiningRoom(this.pick(gaps), floor)] : []),
    ];
    this.pick(ways)();
  }

  private addSideRoom(path: number, floor: number) {
    const junction = this.junctionFreeOn(this.pick(['left', 'right']), path, floor);
    // The two sides of the path on the mirror line are images, so the room is on both.
    if (this.isLine(path)) junction.left = junction.right = true;
    this.joins.push({ from: junction, to: this.addRoom(floor, [0]), by: 0 });
  }

  private addJoiningRoom(gap: number, floor: number) {
    const { by } = this.gaps[gap];
    const [left, right] = this.bridge(gap, floor);
    const room = this.addRoom(floor, left === right ? [0, by] : [0]);
    this.joins.push({ from: left, to: room, by: 0 });
    if (left !== right) this.joins.push({ from: room, to: right, by });
  }

  // Links between neighbouring paths.

  private addLinks() {
    for (const floor of range(this.floors).map((i) => i + 1)) {
      for (const gap of this.openGaps(floor)) {
        if (this.rng() >= 1 / 3) continue;
        const [from, to] = this.bridge(gap, floor);
        this.joins.push({ from, to, by: this.gaps[gap].by });
      }
    }
  }

  // Finishing.

  /** Gives every path a place on every floor. On a floor between the ground and the top it may cross to another stair. */
  private fillWithWaypoints() {
    this.onPath.forEach((stretches, path) => stretches.forEach((stretch, i) => {
      if (stretch.length > 0) return;
      this.addToPath('waypoint', path, i + 1);
      if (i > 0 && i < this.floors - 1 && this.hasSpace(path, i + 1, null) && this.rng() < 0.5) this.addToPath('waypoint', path, i + 1);
    }));
  }

  private write(): Topology {
    const { motions, symmetry } = this;
    const drafts = [this.entrance, ...range(this.floors).flatMap((i) =>
      [...this.onPath.flatMap((stretches) => stretches[i]), ...this.descents.flatMap(({ upper, lower }) => [...upper, ...lower].filter(({ floor }) => floor === i + 1)), ...this.rooms.filter(({ floor }) => floor === i + 1)]), this.topRoom];
    /** A place's images are the same wherever a motion that keeps it comes first, so each is known by the lowest motion to it. */
    const imageOf = (place: Draft, by: number) => Math.min(...place.keptBy.map((kept) => inTurn(symmetry, kept, by)));

    const counts = { destinationRoom: 0, junction: 0, waypoint: 0 };
    const words = { destinationRoom: 'room', junction: 'junction', waypoint: 'waypoint' };
    const ids = new Map(drafts.map((place) => [place, new Map(motions.filter((by) => imageOf(place, by) === by).map((by) => {
      const { kind } = place;
      return [by, kind === 'entrance' ? 'entrance' : kind === 'topRoom' ? 'top-room' : `${words[kind]}-${++counts[kind]}`];
    }))]));
    const id = (place: Draft, by: number) => ids.get(place)!.get(imageOf(place, by))!;

    const stepsOf = this.onPath.map((stretches, path) => [this.entrance, ...stretches.flatMap((stretch, i) => [
      ...stretch, ...this.descents.filter((one) => one.path === path && one.floor === i + 1).flatMap(({ upper, lower }) => [...upper, ...lower]),
    ]), this.topRoom]);
    const steps = stepsOf.flatMap((path) => path.slice(1).map((to, i): Join => ({ from: path[i], to, by: 0 })));
    const connections: Connection[] = [];
    const seen = new Set<string>();
    // The sector's own come first, so that the first of every set of images starts from a place of the sector.
    for (const motion of motions) {
      for (const { from, to, by } of [...steps, ...this.joins]) {
        const [one, other] = [id(from, motion), id(to, inTurn(symmetry, by, motion))];
        if (seen.has(`${one} ${other}`)) continue;
        seen.add(`${one} ${other}`).add(`${other} ${one}`);
        const isDown = from.floor > to.floor;
        connections.push({ from: isDown ? other : one, to: isDown ? one : other, kind: from.floor === to.floor ? 'level' : 'climb' });
      }
    }
    return {
      floors: this.floors,
      places: drafts.flatMap((place) => [...ids.get(place)!.values()].map((name): Place => ({ id: name, kind: place.kind, floor: place.floor })))
        .sort((one, other) => one.floor - other.floor),
      connections,
      paths: motions.flatMap((motion) => stepsOf.filter((path) => imageOf(path[1], motion) === motion).map((path) => path.map((place) => id(place, motion)))),
      ...(this.climbs.length > 0 ? { stairwells: this.climbs } : {}),
      ...(this.descents.length > 0 ? { descents: this.descents.map(({ path, floor, upper, lower }) => ({ path, floor, upper: upper.map((place) => id(place, 0)), lower: lower.map((place) => id(place, 0)) })) } : {}),
      mirror: null,
      round: {
        images: motions.map((motion) => Object.fromEntries(drafts.flatMap((place) => [...ids.get(place)!].map(([by, name]) => [name, id(place, inTurn(symmetry, by, motion))])))),
        sector: drafts.map((place) => id(place, 0)),
      },
    };
  }
}

const range = (count: number) => Array.from({ length: Math.max(count, 0) }, (_, i) => i);
