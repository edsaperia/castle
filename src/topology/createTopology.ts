import { readRecipe, routeSymmetry, type CastleRecipe, type RecipeRequest } from '../recipe/recipe';
import { createRng } from '../rng';
import { createRoundTopology } from './createRoundTopology';
import { BESIDE_THE_WAY, crewPaths, crossingsOf, floorsFor, type CrewPath, type Crossing } from './criticalStops';
import { chooseDescents, chooseStairwells, isLanding, type StairwellClimb } from './stairwells';
import type { Connection, Place, PlaceKind, Topology } from './topology';

type Side = 'left' | 'right';
const opposite = { left: 'right', right: 'left' } as const;

/** A place while the castle is being made. */
interface Draft {
  kind: PlaceKind;
  floor: number;
  /** Its mirror image: itself on the mirror line, and also itself when there is no symmetry. */
  twin: Draft;
  /** What a place on a path is joined to beside it: a side room, a joining room, or the next path. */
  left: Draft | null;
  right: Draft | null;
  /** For a stop of a critical route. */
  stop?: Place['stop'];
  /** Whether it stands on the way to a stop beside the path, and nothing else is to hang from it. */
  isKept?: boolean;
}

/**
 * Makes the topology a recipe asks for. The same recipe and seed always give the same one.
 *
 * The paths run side by side, each with places of its own on every floor. Rooms and links are then hung on
 * them, and nothing hung on a path ever joins the entrance or the top room. So the top room has exactly one
 * way in per path, and there can never be more separate paths than were asked for.
 *
 * With mirror symmetry the first path is the mirror image of the last, and so on inwards. Whatever is done
 * to one path is done to its mirror image in the same step. The symmetries about the castle's middle are made in
 * `createRoundTopology.ts`.
 */
export function createTopology(request: RecipeRequest, seed: number): Topology {
  const reading = readRecipe(request);
  if (!reading.ok) throw new Error(reading.refusals.join(' '));
  const symmetry = routeSymmetry(reading.recipe);
  if (symmetry !== 'none' && symmetry !== 'mirror') return createRoundTopology(reading.recipe, symmetry, seed);
  return new TopologyMaker(reading.recipe, seed).make();
}

class TopologyMaker {
  private readonly rng;
  private readonly mirrored: boolean;
  private readonly pathCount: number;
  private readonly entrance: Draft;
  private readonly topRoom: Draft;
  /** The places on each path, floor by floor in walking order: `onPath[path][floor - 1]`. */
  private readonly onPath: Draft[][][];
  /** The gaps between neighbouring paths that already have something across them, as `gapKey` names them. */
  private readonly bridged = new Set<string>();
  private readonly climbs: StairwellClimb[];
  /** Where paths go down and up again, with the waypoints they pass. */
  private readonly descents: { path: number; floor: number; upper: Draft[]; lower: Draft[] }[] = [];
  /** The paths that the crew of a critical route have. */
  private readonly crew = new Map<number, CrewPath>();
  /** The crossings whose two paths are neighbours. */
  private readonly crossings: Crossing[] = [];

  constructor(private readonly recipe: CastleRecipe, seed: number) {
    this.rng = createRng(seed);
    this.mirrored = routeSymmetry(recipe) === 'mirror';
    this.pathCount = recipe.pathsToTopRoom;
    this.entrance = draft('entrance', 1);
    this.topRoom = draft('topRoom', recipe.floors);
    this.onPath = Array.from({ length: this.pathCount }, () => Array.from({ length: recipe.floors }, () => []));
    const free = this.mirrored ? Math.floor(this.pathCount / 2) : this.pathCount;
    let open = range(free);
    if (recipe.criticalRoute) {
      const crew = crewPaths(recipe.criticalRoute, recipe.floors).slice(0, free);
      // Of a few ways to share the paths out, the one that leaves most of those who need a second way a free path beside theirs.
      const deals = range(8).map(() => open.map((path) => [this.rng(), path]).sort((x, y) => x[0] - y[0]).map(([, path]) => path));
      const goodOf = (paths: readonly number[]) => crew.filter(({ loops }, i) => loops.length > 0 && [paths[i] - 1, paths[i] + 1].some((path) => paths.indexOf(path) >= crew.length)).length;
      const wished = this.mirrored ? [] : crossingsOf(recipe.criticalRoute, recipe.floors);
      const pathOf = (paths: readonly number[], who: string) => paths[crew.findIndex((own) => own.who === who)];
      const isNear = (paths: readonly number[], { who, through }: Crossing) => Math.abs(pathOf(paths, who) - pathOf(paths, through)) === 1;
      // Those who are to cross come before anybody's second way. Few enough paths are dealt every way there is.
      const good = (paths: readonly number[]) => 10 * wished.filter((one) => isNear(paths, one)).length + goodOf(paths);
      const all = wished.length ? [...deals, ...orders(open)] : deals;
      const paths = all.reduce((best, one) => (good(one) > good(best) ? one : best));
      crew.forEach((own, i) => this.crew.set(paths[i], own));
      for (const one of wished) {
        const key = gapKey(Math.min(pathOf(paths, one.who), pathOf(paths, one.through)), one.floor);
        if (!isNear(paths, one) || this.bridged.has(key)) continue;
        this.bridged.add(key);
        this.crossings.push(one);
      }
      // Open stairwells and ways down again are for the other paths: they would be a detour, and leave no space for stops.
      open = open.filter((path) => !this.crew.has(path));
    }
    const own = this.climbOfCrew();
    this.climbs = own ? [own] : [];
    this.climbs.push(...chooseStairwells(Math.min(open.length, Math.ceil(recipe.stairwells / (this.mirrored ? 2 : 1))), open, recipe.floors, this.rng));
  }

  /**
   * The open stairwell that is the castle's grand feature: on the path of whoever is to come through it, between two of
   * their stops. On the floors between, which have space for a landing only, they have no other stop.
   */
  private climbOfCrew(): StairwellClimb | undefined {
    const { criticalRoute, floors } = this.recipe;
    const use = criticalRoute?.places?.find(({ is }) => is === 'stairwell')?.by[0];
    const [path] = [...this.crew].find(([, { who }]) => who === use?.who) ?? [];
    if (!criticalRoute || !use || !('from' in use) || path === undefined) return undefined;
    const own = criticalRoute.stops.filter(({ who }) => who === use.who);
    const at = floorsFor(own, criticalRoute.ways, floors);
    const [low, high] = [use.from, use.to].map((id) => at[own.findIndex((stop) => stop.id === id)]).sort((a, b) => a - b);
    const ends = [low, ...this.crew.get(path)!.stops.map(({ floor }) => floor).filter((floor) => floor > low && floor < high), high].sort((a, b) => a - b);
    const [from, to] = ends.slice(1).map((end, i) => [ends[i], end]).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0];
    return to - from >= 2 ? { path, from, to } : undefined;
  }

  make(): Topology {
    this.addStops();
    this.addRooms();
    this.addLinks();
    this.fillWithWaypoints();
    this.addDescents();
    return this.write();
  }

  /**
   * Where the ways that wish for a high bridge are to have it: on the corridors of their path between the two stops.
   * Not on the ground. A stop that is found later, once the castle is done, is taken to be near the next.
   */
  private overAir(paths: readonly { id: string; floor: number; stop?: Place['stop']; isStart: boolean; isEnd: boolean }[][]): Pick<Topology, 'overAir'> {
    const { criticalRoute, floors } = this.recipe;
    if (!criticalRoute?.ways.some(({ hasBridge }) => hasBridge)) return {};
    const all = [...this.crew].flatMap(([path, { who }]) => {
      const places = paths[path];
      const own = criticalRoute.stops.filter((stop) => stop.who === who);
      const at = floorsFor(own, criticalRoute.ways, floors);
      /** The first place and the last that a stop can be at. */
      const spanOf = (id: string): [number, number] => {
        const i = own.findIndex((stop) => stop.id === id);
        const known = places.findIndex((place) => (own[i].purpose === 'gate hall' ? place.isStart : own[i].purpose === 'crown room' ? place.isEnd : place.stop?.id === id || place.stop?.also === id));
        if (known >= 0) return [known, known];
        const on = places.flatMap(({ floor }, k) => (floor === at[i] ? [k] : []));
        return [on[0] ?? 0, on.at(-1) ?? 0];
      };
      const wished = new Set<number>();
      const ways = own.slice(1).flatMap((stop, i) => criticalRoute.ways.filter(({ from, to }) => from === own[i].id && to === stop.id).filter(({ hasBridge }) => hasBridge));
      for (const { from, to } of ways) {
        const [[a, b], [c, d]] = [spanOf(from), spanOf(to)];
        // What is certain to be on it: between where the two can be nearest to each other.
        const [least, most] = b <= c ? [b, c] : d <= a ? [d, a] : [0, 0];
        for (let k = least; k < most; k++) if (Math.max(places[k].floor, places[k + 1].floor) > 1) wished.add(k);
      }
      return wished.size ? [{ path, places: [...wished].map((k) => places[k + 1].id) }] : [];
    });
    return all.length ? { overAir: all } : {};
  }

  /** Each has a waypoint or two on the floor above and again on its own floor, and so has its mirror image. */
  private addDescents() {
    const free = range(this.mirrored ? Math.floor(this.pathCount / 2) : this.pathCount).filter((path) => !this.crew.has(path));
    if (free.length === 0) return;
    for (const { path, floor } of chooseDescents(this.recipe.descents, free, this.mirrored ? 2 : 1, this.recipe.floors, this.climbs, this.rng)) {
      const some = (on: number) => range(1 + this.below(2)).map(() => draft('waypoint', on));
      const [upper, lower] = [some(floor + 1), some(floor)];
      this.descents.push({ path, floor, upper, lower });
      if (this.mirrored) this.descents.push({ path: this.twinPath(path), floor, upper: upper.map(pairWithNew), lower: lower.map(pairWithNew) });
    }
  }

  /** Puts each of the crew's stops on their path, or beside it, and joins the path to the next one before and after a second way. */
  private addStops() {
    // A place that is a room of somebody's own stop, and no crossing, is what that room is to be.
    const features = new Map((this.recipe.criticalRoute?.places ?? []).filter(({ is }) => is !== 'crossing').flatMap(({ is, by }) => by.flatMap((use) => ('at' in use ? [[use.at, is] as const] : []))));
    const pathOf = new Map([...this.crew].map(([path, { who }]) => [who, path]));
    /** Both sides of each crossing, to be joined once both are there: the room, and a place on the path beside it. */
    const [rooms, doors] = [new Map<Crossing, Draft>(), new Map<Crossing, Draft>()];
    for (const [path, { who, stops, loops }] of this.crew) {
      const standsAt = new Map<string, Draft>();
      const cross = (before: string | null) => {
        for (const one of this.crossings) {
          if (one.through !== who || one.before !== before || one.shared) continue;
          const room = this.putOnPath('destinationRoom', path, one.floor, this.onPath[path][one.floor - 1].length);
          const { squares } = one.place.least ?? {};
          const { aside } = one.place.wants ?? {};
          room.stop = { id: one.stop.id, purpose: one.stop.purpose, ...(squares ? { squares } : {}), ...(aside ? { aside } : {}), ...(one.seenFrom ? { isSeenFromAbove: true } : {}) };
          rooms.set(one, room);
        }
      };
      for (const { stop, floor } of stops) {
        cross(stop.id);
        const crossing = this.crossings.find((one) => one.stop.id === stop.id);
        if (crossing) {
          // Their stop is a room of the other's path. Here there is only the way to its door.
          const door = this.putOnPath('junction', path, floor, this.onPath[path][floor - 1].length);
          door.isKept = true;
          doors.set(crossing, door);
          standsAt.set(stop.id, door);
          continue;
        }
        const isBeside = BESIDE_THE_WAY.has(stop.purpose);
        const place = this.putOnPath(isBeside ? 'junction' : 'destinationRoom', path, floor, this.onPath[path][floor - 1].length);
        standsAt.set(stop.id, place);
        const looksDown = this.crossings.find((one) => one.seenFrom === stop.id);
        const own = { id: stop.id, purpose: stop.purpose, ...(stop.wayIn === 'from above' ? { isFromAbove: true } : {}), ...(features.has(stop.id) ? { is: features.get(stop.id)! } : {}), ...(looksDown ? { looksDownOn: looksDown.stop.id } : {}) };
        if (!isBeside) {
          const shared = this.crossings.find((one) => one.shared === stop.id);
          const { squares } = shared?.place.least ?? {};
          const { aside } = shared?.place.wants ?? {};
          place.stop = shared ? { ...own, ...(squares ? { squares } : {}), ...(aside ? { aside } : {}), also: shared.stop.id, ...(shared.seenFrom ? { isSeenFromAbove: true } : {}) } : own;
          if (shared) rooms.set(shared, place);
          continue;
        }
        const room = draft('destinationRoom', floor);
        room.stop = own;
        place.isKept = true;
        const side = this.pick(['left', 'right'] as const);
        place[side] = room;
        if (this.mirrored) {
          place.twin.isKept = true;
          place.twin[opposite[side]] = pairWithNew(room);
        }
      }
      cross(null);
      for (const { before, after } of loops) this.addLoop(path, before === null ? null : standsAt.get(before)!, after === null ? null : standsAt.get(after)!);
    }
    for (const [one, room] of rooms) {
      const [own, other] = [pathOf.get(one.who)!, pathOf.get(one.through)!];
      const side = other > own ? 'right' : 'left';
      const door = doors.get(one)!;
      door[side] = room;
      room[opposite[side]] = door;
    }
  }

  /**
   * A way round from one stop to another: over to a path beside this one before the first, up that one, and back after the
   * second. All paths start in the gate hall and end in the top room, so from the one or to the other there is one link less.
   */
  private addLoop(path: number, before: Draft | null, after: Draft | null) {
    const { floors } = this.recipe;
    const low = before?.floor ?? 0;
    const high = after ? Math.max(after.floor, Math.min(floors, low + 1)) : floors + 1;
    const links = [low, high].filter((floor) => floor >= 1 && floor <= floors);
    const others = [path - 1, path + 1].filter((other) => other >= 0 && other < this.pathCount && !this.isMiddleGap(Math.min(path, other))
      && links.every((floor) => !this.bridged.has(gapKey(Math.min(path, other), floor)) && this.hasSpace(other, floor, other < path ? 'right' : 'left')));
    if (others.length === 0 || low === high) return;
    const other = this.pick(others);
    const [gap, side] = [Math.min(path, other), other < path ? 'left' : 'right'] as const;
    for (const floor of links) {
      this.bridged.add(gapKey(gap, floor)).add(gapKey(this.twinGap(gap), floor));
      const stretch = this.onPath[path][floor - 1];
      const at = floor === low ? stretch.indexOf(before!) : after!.floor === high ? stretch.indexOf(after!) + 1 : 0;
      const own = this.putOnPath('junction', path, floor, at);
      const beyond = this.junctionFreeOn(opposite[side], other, floor);
      own[side] = beyond;
      beyond[opposite[side]] = own;
      if (this.mirrored) {
        own.twin[opposite[side]] = beyond.twin;
        beyond.twin[side] = own.twin;
      }
    }
  }

  /**
   * Where on a path's stretch of one floor something more can go, of all its places from 0 to the last: anywhere, but for
   * the part of a path that one of the crew walks, which is kept short.
   */
  private openPositions(path: number, floor: number): number[] {
    const all = range(this.onPath[path][floor - 1].length + 1);
    const crew = this.crew.get(this.mirrored ? Math.min(path, this.twinPath(path)) : path);
    if (!crew || floor < crew.from || floor > crew.to) return all;
    const on = this.onPath[path][floor - 1].map((place, i) => ({ place, i })).filter(({ place }) => place.stop || place.isKept);
    const [first, last] = [on[0]?.i ?? 0, (on.at(-1)?.i ?? -1) + 1];
    return all.filter((at) => (floor === crew.from && !crew.startsAtGate && at <= first) || (floor === crew.to && !crew.endsAtCrown && at >= last));
  }

  // Choosing at random.

  private below(count: number): number {
    return Math.floor(this.rng() * count);
  }

  private pick<T>(choices: readonly T[]): T {
    return choices[this.below(choices.length)];
  }

  private anyFloor(): number {
    return 1 + this.below(this.recipe.floors);
  }

  // Paths, gaps and their mirror images. Gap g lies between paths g and g + 1.

  private twinPath(path: number): number {
    return this.mirrored ? this.pathCount - 1 - path : path;
  }

  private twinGap(gap: number): number {
    return this.mirrored ? this.pathCount - 2 - gap : gap;
  }

  private onMirrorLine(path: number): boolean {
    return this.mirrored && this.twinPath(path) === path;
  }

  private isMiddleGap(gap: number): boolean {
    return this.mirrored && this.twinGap(gap) === gap;
  }

  /** Whether something more can stand on a path here, or hang from it on a side. A stairwell's landing is one place. */
  private hasSpace(path: number, floor: number, side: Side | null): boolean {
    if (this.crew.size > 0 && this.openPositions(path, floor).length === 0) return false;
    const own = this.mirrored && this.twinPath(path) < path ? this.twinPath(path) : path;
    if (!isLanding(this.climbs, own, floor)) return true;
    const on = this.onPath[path][floor - 1];
    return side !== null && (on.length === 0 || (on[0].kind === 'junction' && on[0][side] === null));
  }

  private openGaps(floor: number): number[] {
    return range(this.pathCount - 1).filter((gap) => !this.bridged.has(gapKey(gap, floor)) && this.hasSpace(gap, floor, 'right') && this.hasSpace(gap + 1, floor, 'left'));
  }

  // Rooms.

  private addRooms() {
    const { otherDestinationRooms, floors } = this.recipe;
    // The stops count among them.
    const stops = [...this.crew.values()].reduce((sum, own) => sum + own.stops.length, 0) * (this.mirrored ? 2 : 1);
    const rooms = Math.max(0, otherDestinationRooms - stops);
    if (!this.mirrored) {
      for (let i = 0; i < rooms; i++) this.addRoomAnywhere();
      return;
    }
    // Rooms come in mirrored pairs, except those on the mirror line. An odd number needs an odd number there.
    // The middle path has space for any number; between two middle paths there is space for one on each floor.
    const middlePath = this.pathCount % 2 === 1;
    const space = middlePath ? rooms : floors;
    let onTheLine = rooms % 2;
    for (let pair = 0; pair < Math.floor(rooms / 2); pair++) {
      if (onTheLine + 2 <= space && this.rng() < 0.25) onTheLine += 2;
    }
    for (let i = 0; i < onTheLine; i++) {
      const middle = Math.floor((this.pathCount - 1) / 2);
      if (middlePath) {
        this.addToPath('destinationRoom', middle, this.anyFloor());
      } else {
        const open = range(floors).map((below) => below + 1).filter((floor) => this.openGaps(floor).includes(middle));
        if (open.length > 0) this.addJoiningRoom(middle, this.pick(open));
      }
    }
    for (let i = onTheLine; i < rooms; i += 2) this.addRoomAnywhere();
  }

  /** Adds a room off the mirror line, and its mirror image with it: on a path, beside one, or joining two. */
  private addRoomAnywhere() {
    const floor = this.anyFloor();
    const paths = range(this.pathCount).filter((path) => !this.onMirrorLine(path) && this.hasSpace(path, floor, null));
    const gaps = this.openGaps(floor).filter((gap) => !this.isMiddleGap(gap));
    const ways = [
      () => {
        let [path, side] = [this.below(this.pathCount), this.pick(['left', 'right'] as const)];
        if (this.crew.size > 0 && !this.hasSpace(path, floor, side)) {
          // Rather beside another path than on the way of one of the crew.
          const open = range(this.pathCount).flatMap((one) => (['left', 'right'] as const).filter((on) => this.hasSpace(one, floor, on)).map((on) => [one, on] as const));
          if (open.length > 0) [path, side] = this.pick(open);
        }
        // Where a landing is full, the room goes on a floor where its path has space: there is always the ground floor.
        this.addSideRoom(path, this.hasSpace(path, floor, side) ? floor : 1, side);
      },
      ...(paths.length > 0 ? [() => this.addToPath('destinationRoom', this.pick(paths), floor)] : []),
      ...(gaps.length > 0 ? [() => this.addJoiningRoom(this.pick(gaps), floor)] : []),
    ];
    this.pick(ways)();
  }

  /** Puts a new place somewhere along a path's stretch of one floor, and its mirror image along the twin path. */
  private addToPath(kind: PlaceKind, path: number, floor: number): Draft {
    const open = this.crew.size > 0 ? this.openPositions(path, floor) : [];
    return this.putOnPath(kind, path, floor, open.length > 0 ? this.pick(open) : this.below(this.onPath[path][floor - 1].length + 1));
  }

  private putOnPath(kind: PlaceKind, path: number, floor: number, position: number): Draft {
    const stretch = this.onPath[path][floor - 1];
    const place = draft(kind, floor);
    stretch.splice(position, 0, place);
    const twinPath = this.twinPath(path);
    if (twinPath !== path) {
      const twin = pairWithNew(place);
      this.onPath[twinPath][floor - 1].splice(position, 0, twin);
    }
    return place;
  }

  /** A junction on a path with nothing on the given side yet: sometimes one already there, otherwise a new one. */
  private junctionFreeOn(side: Side, path: number, floor: number): Draft {
    const free = this.onPath[path][floor - 1].filter((place) => place.kind === 'junction' && place[side] === null && !place.isKept);
    const isFull = !this.hasSpace(path, floor, null) && this.onPath[path][floor - 1].length > 0;
    return free.length > 0 && (isFull || this.rng() < 0.5) ? this.pick(free) : this.addToPath('junction', path, floor);
  }

  private addSideRoom(path: number, floor: number, side: Side) {
    const junction = this.junctionFreeOn(side, path, floor);
    const room = draft('destinationRoom', floor);
    junction[side] = room;
    if (this.mirrored) junction.twin[opposite[side]] = pairWithNew(room);
  }

  /** A room between two neighbouring paths, with a way in from each. */
  private addJoiningRoom(gap: number, floor: number) {
    const [left, right] = this.bridge(gap, floor);
    const room = draft('destinationRoom', floor);
    left.right = room;
    right.left = room;
    if (this.mirrored && !this.isMiddleGap(gap)) {
      const twin = pairWithNew(room);
      left.twin.left = twin;
      right.twin.right = twin;
    }
  }

  // Links between neighbouring paths.

  private addLinks() {
    for (const floor of range(this.recipe.floors).map((i) => i + 1)) {
      for (const gap of range(this.pathCount - 1)) {
        if (this.twinGap(gap) < gap || !this.openGaps(floor).includes(gap) || this.rng() >= 1 / 3) continue;
        const [left, right] = this.bridge(gap, floor);
        left.right = right;
        right.left = left;
        if (this.mirrored) {
          left.twin.left = right.twin;
          right.twin.right = left.twin;
        }
      }
    }
  }

  /**
   * The two junctions, one on each side of a gap, for something to go across it. A gap is crossed at most once
   * on each floor, so what crosses it never has to cross another connection on that floor.
   */
  private bridge(gap: number, floor: number): [Draft, Draft] {
    this.bridged.add(gapKey(gap, floor)).add(gapKey(this.twinGap(gap), floor));
    const left = this.junctionFreeOn('right', gap, floor);
    return [left, this.isMiddleGap(gap) ? left.twin : this.junctionFreeOn('left', gap + 1, floor)];
  }

  // Finishing.

  /** Gives every path a place on every floor. On a floor between the ground and the top it may cross to another stair. */
  private fillWithWaypoints() {
    for (const path of range(this.pathCount)) {
      if (this.twinPath(path) < path) continue;
      for (const [i, stretch] of this.onPath[path].entries()) {
        if (stretch.length > 0) continue;
        const between = i > 0 && i < this.recipe.floors - 1;
        this.addToPath('waypoint', path, i + 1);
        if (between && this.hasSpace(path, i + 1, null) && this.rng() < 0.5) this.addToPath('waypoint', path, i + 1);
      }
    }
  }

  private write(): Topology {
    // In reading order: floor by floor from the ground, and path by path from the left.
    const drafts = new Set([this.entrance]);
    for (const i of range(this.recipe.floors)) {
      for (const place of this.onPath.flatMap((stretches) => stretches[i])) {
        if (place.left?.kind === 'destinationRoom') drafts.add(place.left);
        drafts.add(place);
        if (place.right?.kind === 'destinationRoom') drafts.add(place.right);
      }
      for (const { upper, lower } of this.descents) for (const place of [...upper, ...lower]) if (place.floor === i + 1) drafts.add(place);
    }
    drafts.add(this.topRoom);

    const ids = new Map<Draft, string>();
    const counts = { destinationRoom: 0, junction: 0, waypoint: 0 };
    const words = { destinationRoom: 'room', junction: 'junction', waypoint: 'waypoint' };
    for (const place of drafts) {
      if (place.kind === 'entrance') ids.set(place, 'entrance');
      else if (place.kind === 'topRoom') ids.set(place, 'top-room');
      else ids.set(place, `${words[place.kind]}-${++counts[place.kind]}`);
    }
    const id = (place: Draft) => ids.get(place)!;

    const connections: Connection[] = [];
    const connect = (from: Draft, to: Draft) =>
      connections.push({ from: id(from.floor > to.floor ? to : from), to: id(from.floor > to.floor ? from : to), kind: from.floor === to.floor ? 'level' : 'climb' });
    const paths = this.onPath.map((stretches, path) => [this.entrance, ...stretches.flatMap((stretch, i) => [
      ...stretch, ...this.descents.filter((one) => one.path === path && one.floor === i + 1).flatMap(({ upper, lower }) => [...upper, ...lower]),
    ]), this.topRoom]);
    for (const path of paths) path.slice(1).forEach((place, i) => connect(path[i], place));
    const onPaths = new Set(paths.flat());
    // Everything beside a path is joined once from its left end. A room at the left end belongs to the place on its right.
    for (const place of paths.flatMap((path) => path.slice(1, -1))) {
      if (place.left?.kind === 'destinationRoom' && !onPaths.has(place.left)) connect(place.left, place);
      if (place.right) connect(place, place.right);
    }

    return {
      floors: this.recipe.floors,
      places: [...drafts].map((place): Place => ({ id: id(place), kind: place.kind, floor: place.floor, ...(place.stop ? { stop: place.stop } : {}) })),
      connections,
      paths: paths.map((path) => path.map(id)),
      ...(this.crew.size > 0 ? { crew: [...this.crew].map(([path, { who, from, to, isOverWall }]) => ({ who, path, from, to, ...(isOverWall ? { isOverWall } : {}) })) } : {}),
      ...(this.climbs.length > 0 ? { stairwells: this.climbs } : {}),
      ...(this.descents.length > 0 ? { descents: this.descents.filter(({ path }) => !this.mirrored || path < this.twinPath(path)).map(({ path, floor, upper, lower }) => ({ path, floor, upper: upper.map(id), lower: lower.map(id) })) } : {}),
      ...this.overAir(paths.map((path) => path.map((place) => ({ id: id(place), floor: place.floor, stop: place.stop, isStart: place.kind === 'entrance', isEnd: place.kind === 'topRoom' })))),
      mirror: this.mirrored ? Object.fromEntries([...drafts].map((place) => [id(place), id(place.twin)])) : null,
    };
  }
}

function draft(kind: PlaceKind, floor: number): Draft {
  const place = { kind, floor, left: null, right: null } as Omit<Draft, 'twin'> as Draft;
  place.twin = place;
  return place;
}

/** Makes a place's mirror image, a place of its own. */
function pairWithNew(place: Draft): Draft {
  const twin = draft(place.kind, place.floor);
  twin.twin = place;
  place.twin = twin;
  return twin;
}

/** Every order of a few things; of more than five, none, for there are too many. */
function orders(items: readonly number[]): number[][] {
  if (items.length > 5) return [];
  return items.length === 0 ? [[]] : items.flatMap((one) => orders(items.filter((other) => other !== one)).map((rest) => [one, ...rest]));
}

const range = (count: number) => Array.from({ length: Math.max(count, 0) }, (_, i) => i);
const gapKey = (gap: number, floor: number) => `${gap}/${floor}`;
