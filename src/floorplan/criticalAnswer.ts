// What a finished floor plan has of the critical route it was asked for (docs/CRITICAL_ROUTE.md).
import { completeCells } from '../grid/grid';
import type { Climb, CriticalRoute, CriticalStop, CriticalWay, StopPurpose, WayIn } from '../recipe/criticalRoute';
import { floorsFor, floorsOf } from '../topology/criticalStops';
import type { Topology } from '../topology/topology';
import type { CriticalAnswer, FloorPlan, Fork, Room, WayOn } from './floorPlan';

/** Corridors one after another are passed as one. */
const CORRIDORS: ReadonlySet<Room['kind']> = new Set(['corridor', 'bridge', 'wallWalk']);
/** The ways in that have a side of a room to come in by. */
const COME_IN_BY: ReadonlySet<WayIn> = new Set(['over the wall', 'by a window', 'from above']);
/** Not rooms to stop in. */
const NOT_STOPS: ReadonlySet<Room['kind']> = new Set([...CORRIDORS, 'stairTower', 'straightStair', 'stairwell', 'courtyard', 'gateHall', 'topRoom']);

/** One step from a room to the next: through a door on a floor, or into a stair. */
interface Step extends WayOn { floor: number }

/** The plan as rooms and the ways between them. */
class RoomGraph {
  readonly rooms: ReadonlyMap<string, Room>;
  readonly next = new Map<string, Step[]>();

  constructor(plan: FloorPlan) {
    this.rooms = new Map(plan.rooms.map((room) => [room.id, room]));
    const at = new Map(plan.rooms.flatMap((room) => Array.from({ length: room.floorsHigh }, (_, i) => room.cells.map((cell) => [`${room.floor + i} ${cell}`, room.id] as const)).flat()));
    const join = (floor: number, one: string, other: string) => {
      const [a, b] = [at.get(`${floor} ${one}`), at.get(`${floor} ${other}`)];
      if (!a || !b || a === b) return;
      for (const [room, from, to, beyond] of [[a, one, other, b], [b, other, one, a]]) this.next.set(room, [...(this.next.get(room) ?? []), { floor, from, to, room: beyond }]);
    };
    for (const { floor, between: [one, other] } of plan.openings) join(floor, one, other);
    // The upper end of an open stairwell's flight is in another room of it.
    for (const { bottom, top } of plan.stairs) {
      const [a, b] = [at.get(`${bottom.floor} ${bottom.cell}`), at.get(`${top.floor} ${top.cell}`)];
      if (!a || !b || a === b) continue;
      this.next.set(a, [...(this.next.get(a) ?? []), { floor: bottom.floor, from: bottom.cell, to: top.cell, room: b }]);
      this.next.set(b, [...(this.next.get(b) ?? []), { floor: top.floor, from: top.cell, to: bottom.cell, room: a }]);
    }
  }

  private isCorridor(room: string): boolean {
    return CORRIDORS.has(this.rooms.get(room)!.kind);
  }

  /** How many things are passed on the way from a room to each other, but the last. */
  passedTo(from: string): ReadonlyMap<string, number> {
    const best = this.search(from, null, new Set());
    return new Map([...best].map(([room, { before }]) => [room, before === null || before === from ? 0 : best.get(before)!.passed]));
  }

  /** The way from one room to another that passes the fewest things, but none of those shut. Nobody goes through the top room. */
  way(from: string, to: string, shut: ReadonlySet<string> = new Set()): { rooms: string[]; passed: number } | null {
    const best = this.search(from, to, shut);
    const end = best.get(to);
    if (!end) return null;
    const rooms: string[] = [];
    for (let at: string | null = to; at !== null; at = best.get(at)!.before) rooms.push(at);
    return { rooms: rooms.reverse(), passed: end.passed };
  }

  /** The same for getting out, which may start in the top room itself. */
  wayOut(from: string, to: string): { rooms: string[]; passed: number } | null {
    return from === to ? { rooms: [from], passed: 0 } : this.way(from, to);
  }

  private search(from: string, to: string | null, shut: ReadonlySet<string>) {
    const best = new Map<string, { passed: number; before: string | null }>([[from, { passed: 0, before: null }]]);
    const done = new Set<string>();
    // Things passed are whole numbers, so each round is of those as far away as each other, corridors on from corridors first.
    for (let round = [from], passed = 0; round.length > 0; passed++) {
      const later: string[] = [];
      for (const here of round) {
        if (done.has(here) || best.get(here)!.passed !== passed) continue;
        done.add(here);
        if (here === to) continue;
        for (const { room } of this.next.get(here) ?? []) {
          if (done.has(room) || shut.has(room) || (room !== to && this.rooms.get(room)!.kind === 'topRoom')) continue;
          const isSame = room === to || (here !== from && this.isCorridor(here) && this.isCorridor(room));
          const own = passed + (isSame ? 0 : 1);
          if (own >= (best.get(room)?.passed ?? Infinity)) continue;
          best.set(room, { passed: own, before: here });
          (isSame ? round : later).push(room);
        }
      }
      round = later;
    }
    return best;
  }
}

const NONE: Partial<Record<StopPurpose, string>> = {
  court: 'No court can be reached.', 'wall-walk': 'No stretch of wall-walk can be reached.', cellar: 'The castle has no passage from underneath.',
};

const cornerOf = (cell: string) => cell.split(':')[1].split(',').map(Number);
/** The four cells side by side with one, as `src/grid/` names them. */
const besides = (cell: string) => {
  const [u, v] = cornerOf(cell);
  return [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => `${(u + a) % 2 === 0 ? 'main' : 'gap'}:${u + a},${v + b}`);
};
/**
 * A window to climb to has at least so many clear storeys of wall under it, 12 m, open air for so many cells straight out,
 * 7 m, and so many more sides of straight wall beside its own. More clear storeys than `MOST_CLEAR` are no better.
 */
const CLIMB_TO = { clear: 3, far: 2, mostFar: 6, wide: 1 } as const;
const MOST_CLEAR = 5;
const farOut = (cell: string) => Math.hypot(...cornerOf(cell));
const octagonsOf = (plan: FloorPlan) => new Set(completeCells(plan.floors[0].cuts).filter(({ shape }) => shape === 'octagon').map(({ id }) => id));
/** How many cells it is from one to each other over these. */
function stepsFrom(from: string, cells: ReadonlySet<string>): Map<string, number> {
  const steps = new Map([[from, 0]]);
  for (const here of steps.keys()) for (const next of besides(here)) if (cells.has(next) && !steps.has(next)) steps.set(next, steps.get(here)! + 1);
  return steps;
}

const climbOf = (from: number, to: number): Climb => (from === to ? 'level' : to > from ? 'up' : 'down');

/** What there is of each thing asked for. `dropped` says why some stops were given up before the castle was laid out. */
export function answerCritical(plan: FloorPlan, asked: CriticalRoute, topology: Topology, dropped: ReadonlyMap<string, string>): CriticalAnswer {
  const graph = new RoomGraph(plan);
  const [gateHall, topRoom] = ['gateHall', 'topRoom'].map((kind) => plan.rooms.find((room) => room.kind === kind)!);
  const stopRooms = new Map(topology.places.flatMap(({ id, stop }) => (stop ? [[stop.id, plan.rooms.find(({ place }) => place === id)!] as const] : [])));
  const found = new Map<string, Room>();
  /** The floor that each stop was to be on, for those that are found. */
  const floorOf = new Map([...new Set(asked.stops.map(({ who }) => who))].flatMap((who) => {
    const own = asked.stops.filter((stop) => stop.who === who && !dropped.has(stop.id));
    const floors = floorsFor(own, asked.ways, topology.floors);
    return own.map(({ id }, i) => [id, floors[i]] as const);
  }));
  const taken = new Set([...stopRooms.values()].map(({ id }) => id));
  const neighboursOf = (stop: CriticalStop) => {
    const own = asked.stops.filter(({ who }) => who === stop.who);
    const at = own.indexOf(stop);
    return [own[at - 1], own[at + 1]].map((one) => one && !dropped.has(one.id) ? found.get(one.id) : undefined);
  };
  const isTaken = new Set([...plan.rooms.flatMap((room) => Array.from({ length: room.floorsHigh }, (_, i) => room.cells.map((cell) => `${room.floor + i} ${cell}`)).flat()), ...plan.floors.flatMap(({ floor, solid }) => solid.map((cell) => `${floor} ${cell}`))]);
  const octagons = octagonsOf(plan);
  /** The sides of a room that have only open air beyond them, wide enough to come in by. On the wall, only those away from the castle's middle. */
  const entriesOf = ({ kind, floor, cells }: Room) => cells.filter((cell) => !octagons.has(cell)).flatMap((cell) => besides(cell)
    .filter((beyond) => !octagons.has(beyond) && !isTaken.has(`${floor} ${beyond}`) && (kind !== 'wallWalk' || farOut(beyond) > farOut(cell))).map((beyond) => ({ cell, beyond })));
  /** How many storeys of clear wall there are under a side of a room: the building's own wall, with open air before it. */
  const clearUnder = ({ floor }: Room, cell: string, beyond: string) => {
    let clear = 0;
    while (floor - clear > 1 && !isTaken.has(`${floor - clear - 1} ${beyond}`) && isTaken.has(`${floor - clear - 1} ${cell}`)) clear++;
    return clear;
  };
  /** How well a side of a room would do to be climbed to, or 0 if it would not: a tall straight wall under it, with open air before it. */
  const climbable = (room: Room, cell: string, beyond: string) => {
    const clear = clearUnder(room, cell, beyond);
    if (clear < CLIMB_TO.clear) return 0;
    const [[u, v], [x, y]] = [cornerOf(cell), cornerOf(beyond)];
    const [a, b] = [x - u, y - v];
    const named = (p: number, q: number) => `${p % 2 === 0 ? 'main' : 'gap'}:${p},${q}`;
    const floors = Array.from({ length: CLIMB_TO.clear }, (_, i) => room.floor - 1 - i);
    const before = [room.floor, ...floors];
    const isOpen = (id: string) => !octagons.has(id) && floors.every((floor) => !isTaken.has(`${floor} ${id}`));
    const isWall = (k: number) => !octagons.has(named(u + k * a, v - k * b)) && isOpen(named(x + k * a, y - k * b)) && floors.every((floor) => isTaken.has(`${floor} ${named(u + k * a, v - k * b)}`));
    // Straight out from it, and along the wall to each side.
    let far = 0;
    while (far < CLIMB_TO.mostFar && before.every((floor) => !isTaken.has(`${floor} ${named(x + far * a, y + far * b)}`))) far++;
    let wide = 0;
    for (const way of [1, -1]) for (let k = 1; k < 3 && isWall(way * k); k++) wide++;
    return far < CLIMB_TO.far || wide < CLIMB_TO.wide ? 0 : Math.min(MOST_CLEAR, clear) + 0.5 * far + 1.5 * Math.min(2, wide);
  };
  const clearest = (room: Room) => Math.max(0, ...entriesOf(room).map(({ cell, beyond }) => climbable(room, cell, beyond)));
  // Those with rooms of their own first, for the rest are found between them.
  for (const stop of asked.stops) {
    if (dropped.has(stop.id)) continue;
    const room = stop.purpose === 'gate hall' ? gateHall : stop.purpose === 'crown room' ? topRoom : stopRooms.get(stop.id);
    if (room) found.set(stop.id, room);
  }
  for (const stop of asked.stops) {
    if (dropped.has(stop.id) || found.has(stop.id)) continue;
    const [before, after] = neighboursOf(stop);
    const from = before ?? after ?? gateHall;
    if (stop.purpose === 'court') {
      const courts = plan.rooms.filter(({ kind, id }) => kind === 'courtyard' && !taken.has(id)).map((room) => ({ room, way: graph.way(from.id, room.id) })).filter(({ way }) => way);
      const [nearest] = courts.sort((x, y) => x.way!.passed - y.way!.passed);
      if (nearest) found.set(stop.id, nearest.room);
    } else if (stop.purpose === 'wall-walk') {
      const walls = plan.rooms.filter(({ kind, id }) => kind === 'wallWalk' && !taken.has(id)).map((room) => ({ room, way: graph.way(room.id, from.id) })).filter(({ way }) => way);
      const [nearest] = walls.sort((x, y) => x.way!.passed - y.way!.passed);
      if (nearest) found.set(stop.id, nearest.room);
    } else if (stop.purpose === 'way') {
      // The nearest on its floor to the stops before and after, but not right beside either.
      const far = [...new Set([before ?? from, after ?? from])].map((one) => graph.passedTo(one.id));
      const isFromAbove = stop.wayIn === 'from above';
      const isByWindow = stop.wayIn === 'by a window';
      // A window to climb to can be on any of the high floors, for few have a tall wall under them.
      const onFloors = isByWindow ? floorsOf(stop.where.height, topology.floors) : [floorOf.get(stop.id)];
      const fit = plan.rooms.filter(({ id, kind, floor }) => onFloors.includes(floor) && !taken.has(id) && !NOT_STOPS.has(kind) && far.every((passed) => passed.has(id)))
        .filter((room) => !isFromAbove || (room.floor > 1 && entriesOf(room).some(({ beyond }) => !isTaken.has(`${room.floor - 1} ${beyond}`))))
        .filter((room) => !isByWindow || clearest(room) > 0)
        .map((room) => ({ room, by: (isByWindow ? 2 * Math.abs(room.floor - (after ?? room).floor) - 0.5 * clearest(room) : 0) + far.reduce((sum, passed) => sum + passed.get(room.id)! + (passed.get(room.id)! < 2 ? 1.5 : 0), 0) + (room.place || room.connection ? 0 : 1) }));
      const [nearest] = fit.sort((x, y) => x.by - y.by || (x.room.id < y.room.id ? -1 : 1));
      if (nearest) found.set(stop.id, nearest.room);
    }
    const room = found.get(stop.id);
    if (room) taken.add(room.id);
  }

  const entries = new Map<string, { cell: string; beyond: string }>();
  for (const { id, wayIn } of asked.stops) {
    const room = found.get(id);
    if (!room || !wayIn || !COME_IN_BY.has(wayIn)) continue;
    const next = neighboursOf(asked.stops.find((stop) => stop.id === id)!)[1];
    const first = next && graph.next.get(room.id)?.find(({ room: beyond }) => beyond === graph.way(room.id, next.id)?.rooms[1]);
    // The nearest to the door they go on by, but a few steps from it on the wall.
    const steps = first ? stepsFrom(first.from, new Set(room.cells)) : new Map<string, number>();
    const far = ({ cell }: { cell: string }) => Math.abs((steps.get(cell) ?? 99) - (wayIn === 'over the wall' ? 3 : 1));
    // A roof right below would leave no space for a window, and a balcony's door has the wall already.
    const doors = new Set(plan.walkways.flatMap((one) => one.doors.filter(({ floor }) => floor === room.floor).map(({ between }) => between.join(' '))));
    const poor = ({ cell, beyond }: { cell: string; beyond: string }) => (isTaken.has(`${room.floor - 1} ${beyond}`) ? 100 : 0) - (wayIn === 'by a window' ? 10 * climbable(room, cell, beyond) : 0) + (doors.has(`${cell} ${beyond}`) || doors.has(`${beyond} ${cell}`) ? 100 : 0);
    const [entry] = entriesOf(room).sort((x, y) => poor(x) - poor(y) || far(x) - far(y) || (x.cell + x.beyond < y.cell + y.beyond ? -1 : 1));
    if (entry) entries.set(id, entry);
    else found.delete(id);
  }

  const forks: Fork[] = [];
  const answerWay = (way: CriticalWay): CriticalAnswer['ways'][number] => {
    const not = (why: string) => ({ asked: way, given: false as const, why });
    const [from, to] = [found.get(way.from), found.get(way.to)];
    if (!from || !to) return not('One of its two stops was not given.');
    // Whoever doesn't come by the gate keeps out of its hall, if there is another way that is as short as was asked.
    const guarded = new Set([from, to].includes(gateHall) ? [] : [gateHall.id]);
    const round = graph.way(from.id, to.id, guarded);
    const first = round && round.passed <= way.mostRooms ? round : graph.way(from.id, to.id);
    if (!first) return not('There is no way between the two but through the top room.');
    if (first.passed > way.mostRooms) return not(`It passes ${first.passed} things, more than ${way.mostRooms}.`);
    // Down from the wall, or up, is however high the wall is; and so from a window that was climbed to.
    if (asked.stops.find(({ id }) => id === way.from)!.wayIn !== 'over the wall' && asked.stops.find(({ id }) => id === way.from)!.wayIn !== 'by a window' && climbOf(from.floor, to.floor) !== way.climb) return not(`It goes from floor ${from.floor} to floor ${to.floor}.`);
    first.rooms.slice(0, -1).forEach((id, i) => {
      const [before, after] = [first.rooms[i - 1], first.rooms[i + 1]];
      const ways = graph.next.get(id)!;
      const take = ways.find(({ room }) => room === after)!;
      const others = ways.filter(({ room }) => room !== after && room !== before);
      const onFloor = ({ from: here, to: there, room }: Step): WayOn => ({ from: here, to: there, room });
      if (others.length > 0) forks.push({ way: { from: way.from, to: way.to }, room: id, floor: take.floor, take: onFloor(take), not: others.map(onFloor) });
    });
    if (!way.second) return { asked: way, given: true, ...first };
    // A room with one way in is come to through the same room by either.
    const shut = new Set([...first.rooms.slice(1, -1), ...guarded]);
    for (const [end, beside] of [[from, first.rooms[1]], [to, first.rooms.at(-2)!]] as const) if (new Set(graph.next.get(end.id)!.map(({ room }) => room)).size === 1) shut.delete(beside);
    const second = graph.way(from.id, to.id, shut);
    const answer = !second || first.rooms.length <= 2 ? { given: false as const, why: 'There is no second way that shares no room with the first.' }
      : second.passed > way.second.mostRooms ? { given: false as const, why: `The second way passes ${second.passed} things, more than ${way.second.mostRooms}.` }
        : { given: true as const, ...second };
    return { asked: way, given: true, ...first, second: answer };
  };

  /** One gets out over the wall wherever somebody got in there, and by a window only if one came in by it. */
  function findWaysOut(): CriticalAnswer['waysOut'] {
    const places = asked.stops.flatMap(({ id, who, wayIn }) => (entries.has(id) ? [{ who, by: wayIn!, room: found.get(id)!.id }] : []));
    const lastOf = new Map<string, CriticalStop>();
    for (const stop of asked.stops) if (stop.round !== undefined && found.has(stop.id)) lastOf.set(`${stop.who} ${stop.round}`, stop);
    return [...lastOf.values()].map(({ id, who, round }) => {
      const from = found.get(id)!.id;
      const outs = [{ by: 'gate' as const, room: gateHall.id }, ...places.filter((one) => one.by === 'over the wall' || one.who === who)]
        .flatMap(({ by, room }) => { const way = graph.wayOut(from, room); return way ? [{ who, round: round!, from: id, by, ...way }] : []; });
      return outs.reduce((least, one) => (one.passed < least.passed ? one : least));
    });
  }

  return {
    stops: asked.stops.map((stop) => {
      const room = found.get(stop.id);
      const entry = entries.get(stop.id);
      return room ? { asked: stop, given: true, room: room.id, floor: room.floor, ...(entry ? { entry } : {}) }
        : { asked: stop, given: false, why: dropped.get(stop.id) ?? (NONE[stop.purpose] ?? (stop.wayIn === 'by a window' ? 'No high room has a window over a tall, clear wall.' : stop.wayIn === 'from above' ? 'Its room has no wall to the open air.' : 'There is no room for it on that floor.')) };
    }),
    ways: asked.ways.map(answerWay),
    forks,
    waysOut: findWaysOut(),
    meetings: findMeetings(plan, topology),
  };
}

/** Rooms that join the paths of two of the crew: a destination room with a way in from each, or a room on a link. */
function findMeetings(plan: FloorPlan, { crew = [], paths, connections }: Topology): CriticalAnswer['meetings'] {
  const whose = new Map(crew.flatMap(({ who, path, from, to }) => paths[path].slice(1, -1).map((id) => [id, { who, from, to }] as const)));
  const isWalked = (id: string, floor: number) => {
    const own = whose.get(id);
    return own !== undefined && floor >= own.from && floor <= own.to;
  };
  return plan.rooms.flatMap(({ id, kind, floor, place, connection }) => {
    const ends = kind === 'destinationRoom' && place !== null && !whose.has(place) ? connections.flatMap(({ from, to }) => (from === place ? [to] : to === place ? [from] : []))
      : kind === 'chamber' && connection !== null ? [connection.from, connection.to] : [];
    const met = [...new Set(ends.filter((end) => isWalked(end, floor)).map((end) => whose.get(end)!.who))];
    return met.length === 2 ? [{ who: [met[0], met[1]] as [string, string], room: id, floor }] : [];
  });
}
