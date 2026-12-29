// What a finished floor plan has of the critical route it was asked for (docs/CRITICAL_ROUTE.md).
import { completeCells } from '../grid/grid';
import type { Climb, CriticalPlace, CriticalRoute, CriticalStop, CriticalWay, PassageKind, StopPurpose, WayIn } from '../recipe/criticalRoute';
import { floorsFor } from '../topology/criticalStops';
import type { Topology } from '../topology/topology';
import { isCell, isJail, type CriticalAnswer, type FloorPlan, type Fork, type Given, type Passage, type PassageTaken, type PlaceGiven, type Room, type WayOn } from './floorPlan';

/** Corridors one after another are passed as one. */
const CORRIDORS: ReadonlySet<Room['kind']> = new Set(['corridor', 'bridge', 'wallWalk']);
/** The ways in through an outside wall of a high room. The dressing may choose a better window than this one to climb to (`src/castle/climbWindow.ts`). */
const HIGH_UP: ReadonlySet<WayIn | undefined> = new Set(['by a window', 'from above']);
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

/** So many passages of a kind are tried for a way. */
const NEAREST = 24;
const NONE: Partial<Record<StopPurpose, string>> = {
  court: 'No court can be reached.', cloister: 'No cloister can be reached.', 'wall-walk': 'No stretch of wall-walk can be reached.', cellar: 'The castle has no passage from underneath.', dungeon: 'The castle has no place for a dungeon.',
};

const cornerOf = (cell: string) => cell.split(':')[1].split(',').map(Number);
/** The four cells side by side with one, as `src/grid/` names them. */
const besides = (cell: string) => {
  const [u, v] = cornerOf(cell);
  return [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => `${(u + a) % 2 === 0 ? 'main' : 'gap'}:${u + a},${v + b}`);
};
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
  const stopRooms = new Map(topology.places.flatMap(({ id, stop }) => (stop ? [stop.id, ...(stop.also ? [stop.also] : [])].map((own) => [own, plan.rooms.find(({ place }) => place === id)!] as const) : [])));
  const found = new Map<string, Room>();
  /** The floor that each stop was to be on, for those that are found. */
  const floorOf = new Map([...new Set(asked.stops.map(({ who }) => who))].flatMap((who) => {
    const own = asked.stops.filter((stop) => stop.who === who && !dropped.has(stop.id));
    const floors = floorsFor(own, asked.ways, topology.floors);
    return own.map(({ id }, i) => [id, floors[i]] as const);
  }));
  const taken = new Set([...stopRooms.values(), ...plan.rooms.filter((room) => isJail(room) || isCell(room) || room.purpose === 'strongroom')].map(({ id }) => id));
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
  // Those with rooms of their own first, for the rest are found between them.
  for (const stop of asked.stops) {
    if (dropped.has(stop.id)) continue;
    const room = stop.purpose === 'gate hall' ? gateHall : stop.purpose === 'crown room' ? topRoom : stopRooms.get(stop.id);
    if (room) found.set(stop.id, room);
  }
  const under = plan.underground?.wayUnder;
  for (const stop of asked.stops) {
    if (dropped.has(stop.id) || found.has(stop.id)) continue;
    if (stop.wayIn === 'underneath') {
      // There is one secret passage at most, for the first who asks.
      if (under && !taken.has(under.room)) {
        found.set(stop.id, plan.rooms.find(({ id }) => id === under.room)!);
        taken.add(under.room);
      }
      continue;
    }
    if (stop.purpose === 'strongroom') {
      // A castle with none has what would be in it where every other has: in its top room.
      found.set(stop.id, plan.rooms.find(({ id }) => id === plan.strongroom?.room) ?? topRoom);
      continue;
    }
    if (stop.purpose === 'dungeon') {
      const jail = plan.rooms.find(({ id }) => id === plan.dungeon?.room);
      if (jail) found.set(stop.id, jail);
      continue;
    }
    // Where two of them stop in one place, the second is where the first is.
    const shared = asked.places?.flatMap(({ by }) => (by.some((use) => 'at' in use && use.at === stop.id) ? by : [])).map((use) => ('at' in use ? found.get(use.at) : undefined)).find((one) => one);
    if (shared) {
      found.set(stop.id, shared);
      continue;
    }
    const [before, after] = neighboursOf(stop);
    const from = before ?? after ?? gateHall;
    if (stop.purpose === 'court' || stop.purpose === 'cloister') {
      const courts = plan.rooms.filter(({ kind, id }) => kind === (stop.purpose === 'court' ? 'courtyard' : 'cloister') && !taken.has(id)).map((room) => ({ room, way: graph.way(from.id, room.id) })).filter(({ way }) => way);
      const [nearest] = courts.sort((x, y) => x.way!.passed - y.way!.passed);
      if (nearest) found.set(stop.id, nearest.room);
    } else if (stop.purpose === 'wall-walk') {
      const walls = plan.rooms.filter(({ kind, id }) => kind === 'wallWalk' && !taken.has(id)).map((room) => ({ room, way: graph.way(room.id, from.id) })).filter(({ way }) => way);
      const [nearest] = walls.sort((x, y) => x.way!.passed - y.way!.passed);
      if (nearest) found.set(stop.id, nearest.room);
    } else if (stop.purpose === 'way') {
      // The nearest on its floor to the stops before and after, but not right beside either.
      const far = [...new Set([before ?? from, after ?? from])].map((one) => graph.passedTo(one.id));
      const isHighUp = HIGH_UP.has(stop.wayIn);
      const fit = plan.rooms.filter(({ id, kind, floor }) => floor === floorOf.get(stop.id) && !taken.has(id) && !NOT_STOPS.has(kind) && far.every((passed) => passed.has(id)))
        .filter((room) => !isHighUp || (room.floor > 1 && entriesOf(room).some(({ beyond }) => !isTaken.has(`${room.floor - 1} ${beyond}`))))
        .map((room) => ({ room, by: far.reduce((sum, passed) => sum + passed.get(room.id)! + (passed.get(room.id)! < 2 ? 1.5 : 0), 0) + (room.place || room.connection ? 0 : 1) }));
      const [nearest] = fit.sort((x, y) => x.by - y.by || (x.room.id < y.room.id ? -1 : 1));
      if (nearest) found.set(stop.id, nearest.room);
    }
    const room = found.get(stop.id);
    if (room) taken.add(room.id);
  }

  const entries = new Map<string, { cell: string; beyond: string }>();
  for (const { id, wayIn } of asked.stops) {
    const room = found.get(id);
    if (room && wayIn === 'underneath') entries.set(id, { cell: under!.cell, beyond: under!.beyond });
    if (!room || (wayIn !== 'over the wall' && !HIGH_UP.has(wayIn))) continue;
    const next = neighboursOf(asked.stops.find((stop) => stop.id === id)!)[1];
    const first = next && graph.next.get(room.id)?.find(({ room: beyond }) => beyond === graph.way(room.id, next.id)?.rooms[1]);
    // The nearest to the door they go on by, but a few steps from it on the wall.
    const steps = first ? stepsFrom(first.from, new Set(room.cells)) : new Map<string, number>();
    const far = ({ cell }: { cell: string }) => Math.abs((steps.get(cell) ?? 99) - (wayIn === 'over the wall' ? 3 : 1));
    // A roof right below would leave no space for a window, and a balcony's door has the wall already.
    const doors = new Set(plan.walkways.flatMap((one) => one.doors.filter(({ floor }) => floor === room.floor).map(({ between }) => between.join(' '))));
    const poor = ({ cell, beyond }: { cell: string; beyond: string }) => (isTaken.has(`${room.floor - 1} ${beyond}`) ? 100 : 0) + (doors.has(`${cell} ${beyond}`) || doors.has(`${beyond} ${cell}`) ? 100 : 0);
    const [entry] = entriesOf(room).sort((x, y) => poor(x) - poor(y) || far(x) - far(y) || (x.cell + x.beyond < y.cell + y.beyond ? -1 : 1));
    if (entry) entries.set(id, entry);
    else found.delete(id);
  }

  /** A way by the room of a crossing that it was asked to lead through, never through any room twice. */
  function throughCrossing(way: CriticalWay, from: string, to: string, guarded: ReadonlySet<string>): { rooms: string[]; passed: number } | null {
    for (const { is, by } of asked.places ?? []) {
      if (is !== 'crossing' || !by.some((use) => 'from' in use && use.from === way.from && use.to === way.to)) continue;
      const at = by.flatMap((use) => ('at' in use && found.has(use.at) ? [found.get(use.at)!.id] : []))[0];
      if (at === undefined || at === from || at === to) continue;
      const into = graph.way(from, at, new Set([...guarded, to]));
      const on = into && graph.way(at, to, new Set([...guarded, ...into.rooms.slice(0, -1)]));
      if (into && on) return { rooms: [...into.rooms, ...on.rooms.slice(1)], passed: into.passed + 1 + on.passed };
    }
    return null;
  }

  /** The high bridges with a cell that one goes straight over, with nothing built under it: there is one for a way that wishes for it. */
  const highBridges = !asked.ways.some(({ hasBridge }) => hasBridge) ? [] : plan.rooms.filter(({ kind, floor, cells }) => kind === 'bridge' && floor > 1 && cells.some((cell) => {
    if (octagons.has(cell) || isTaken.has(`${floor - 1} ${cell}`)) return false;
    const [u, v] = cornerOf(cell);
    const beyond = new Set(plan.openings.flatMap(({ floor: on, between: [one, other] }) => (on !== floor ? [] : one === cell ? [cornerOf(other).join()] : other === cell ? [cornerOf(one).join()] : [])));
    return [...beyond].some((one) => { const [a, b] = one.split(',').map(Number); return beyond.has([2 * u - a, 2 * v - b].join()); });
  }));
  /** The way that passes the fewest things over one of those, never through any room twice. */
  function overBridge({ mostRooms }: CriticalWay, from: string, to: string, guarded: ReadonlySet<string>): { rooms: string[]; passed: number } | null {
    let best: { rooms: string[]; passed: number } | null = null;
    for (const { id } of highBridges) {
      const into = graph.way(from, id, new Set([...guarded, to]));
      const on = into && graph.way(id, to, new Set([...guarded, ...into.rooms.slice(0, -1)]));
      const passed = into && on ? into.passed + 1 + on.passed : Infinity;
      if (into && on && passed <= mostRooms && passed < (best?.passed ?? Infinity)) best = { rooms: [...into.rooms, ...on.rooms.slice(1)], passed };
    }
    return best;
  }

  /**
   * The shortest way by passages of the kinds it asks for, in that order, through no room twice; and the kinds that it goes
   * without. A passage counts as one thing passed.
   */
  function byPassages({ kinds = [], mostRooms }: CriticalWay, from: string, to: string, guarded: ReadonlySet<string>): { way: { rooms: string[]; passed: number; stretches: PassageTaken[] } | null; without: { kind: PassageKind; why: string }[] } {
    const { passages = [] } = plan;
    const without = kinds.filter((kind) => !passages.some((one) => one.kind === kind)).map((kind) => ({ kind, why: 'The castle has no such passage.' }));
    const wanted = kinds.filter((kind) => passages.some((one) => one.kind === kind));
    if (!wanted.length) return { way: null, without };
    // One that goes round a door is taken where the way would go through that: the rooms are the same.
    const [first] = wanted;
    const round = wanted.length === 1 && passages.some((one) => one.kind === first && one.past) ? graph.way(from, to, guarded) : null;
    if (round && round.passed <= mostRooms) {
      const at = (one: Passage) => round.rooms.findIndex((room, i) => [[one.from, one.to], [one.to, one.from]].some(([a, b]) => a.room === room && b.room === round.rooms[i + 1]));
      const one = passages.find((own) => own.kind === first && own.past && at(own) >= 0);
      if (one) return { way: { ...round, stretches: [{ kind: first, passage: one.id, after: at(one), ...(one.from.room === round.rooms[at(one)] ? {} : { isBackwards: true as const }) }] }, without };
      return { way: null, without: [...without, { kind: first, why: 'No door on the way has one round it.' }] };
    }
    type Found = { rooms: string[]; passed: number; stretches: PassageTaken[] };
    // There can be hundreds, and few are anywhere near: those that would be the shortest if nothing were in the way, by either way through.
    const [there, back] = [graph.passedTo(from), graph.passedTo(to)];
    const about = ({ from: { room: a }, to: { room: b } }: Passage) => Math.min((there.get(a) ?? Infinity) + (back.get(b) ?? Infinity), (there.get(b) ?? Infinity) + (back.get(a) ?? Infinity));
    const near = new Map([...new Set(wanted)].map((kind) => [kind, passages.filter((one) => one.kind === kind).map((one) => ({ one, by: about(one) })).filter(({ by }) => by <= mostRooms).sort((x, y) => x.by - y.by).slice(0, NEAREST).map(({ one }) => one)]));
    const on = (so: Found, left: readonly PassageKind[]): Found | null => {
      const here = so.rooms.at(-1)!;
      const been = new Set([...guarded, ...so.rooms.slice(0, -1)]);
      const go = (end: string, shut: ReadonlySet<string>) => (end === here ? { rooms: [here], passed: 0 } : shut.has(end) ? null : graph.way(here, end, shut));
      if (!left.length) {
        const last = go(to, been);
        return last && { ...so, rooms: [...so.rooms, ...last.rooms.slice(1)], passed: so.passed + last.passed };
      }
      const [kind, ...rest] = left;
      const tries = near.get(kind)!.filter((one) => !so.stretches.some(({ passage }) => passage === one.id)).flatMap((one) => [{ one, ends: [one.from.room, one.to.room], isBackwards: false }, ...(one.isOneWay ? [] : [{ one, ends: [one.to.room, one.from.room], isBackwards: true }])]);
      return tries.reduce<Found | null>((best, { one, ends: [near, far], isBackwards }) => {
        const into = go(near, new Set([...been, ...(near === to ? [] : [to])]));
        if (!into) return best;
        const rooms = [...so.rooms, ...into.rooms.slice(1)];
        if (far !== near && (rooms.includes(far) || guarded.has(far))) return best;
        const taken: PassageTaken = { kind, passage: one.id, after: rooms.length - 1, ...(isBackwards ? { isBackwards } : {}) };
        // Between two rooms on the way: the one it leaves, if it is none of the way's ends, is a thing passed too.
        const passed = so.passed + into.passed + Number(near !== here && near !== to) + 1;
        const whole = on({ rooms: far === near ? rooms : [...rooms, far], passed: passed + Number(far !== near && far !== to), stretches: [...so.stretches, taken] }, rest);
        return whole && (!best || whole.passed < best.passed) ? whole : best;
      }, null);
    };
    const way = on({ rooms: [from], passed: 0, stretches: [] }, wanted);
    if (way && way.passed <= mostRooms) return { way, without };
    const why = way ? `The way by it passes ${way.passed} things, more than ${mostRooms}.` : 'There is no way between the two that goes by it.';
    return { way: null, without: [...without, ...wanted.map((kind) => ({ kind, why }))] };
  }

  const forks: Fork[] = [];
  const answerWay = (way: CriticalWay): CriticalAnswer['ways'][number] => {
    const not = (why: string) => ({ asked: way, given: false as const, why });
    const [from, to] = [found.get(way.from), found.get(way.to)];
    if (!from || !to) return not('One of its two stops was not given.');
    // Whoever doesn't come by the gate keeps out of its hall, if there is another way that is as short as was asked.
    const guarded = new Set([from, to].includes(gateHall) ? [] : [gateHall.id]);
    const round = graph.way(from.id, to.id, guarded);
    // Asked to lead through a crossing, it does, wherever that is no longer than was asked.
    const through = throughCrossing(way, from.id, to.id, guarded);
    // Nor is a way by the passages asked for one that is longer than was asked.
    const bridge = way.hasBridge && !through ? overBridge(way, from.id, to.id, guarded) : null;
    const { way: passing, without } = bridge ? { way: null, without: (way.kinds ?? []).map((kind) => ({ kind, why: 'It goes over a high bridge instead.' })) } : byPassages(way, from.id, to.id, guarded);
    const first = bridge ?? passing ?? (through && through.passed <= way.mostRooms ? through : round && round.passed <= way.mostRooms ? round : graph.way(from.id, to.id));
    const lacking = without.length ? { without } : {};
    if (!first) return not('There is no way between the two but through the top room.');
    // A strongroom is as far as it is: the heist ends there however many rooms that is.
    const isToVault = asked.stops.find(({ id }) => id === way.to)!.purpose === 'strongroom';
    if (first.passed > way.mostRooms && !isToVault) return not(`It passes ${first.passed} things, more than ${way.mostRooms}.`);
    // Down from the wall, or up, is however high the wall is, and one comes up from a cellar wherever one goes. A dungeon or
    // a strongroom is wherever the castle has it.
    const isJail = [way.from, way.to].some((id) => ['dungeon', 'strongroom'].includes(asked.stops.find((stop) => stop.id === id)!.purpose));
    if (!isJail && !['over the wall', 'underneath'].includes(asked.stops.find(({ id }) => id === way.from)!.wayIn ?? '') && climbOf(from.floor, to.floor) !== way.climb) return not(`It goes from floor ${from.floor} to floor ${to.floor}.`);
    first.rooms.slice(0, -1).forEach((id, i) => {
      // Whoever goes on by a passage is told of it, and not of a door.
      if (passing?.stretches.some((one) => one.after === i)) return;
      const [before, after] = [first.rooms[i - 1], first.rooms[i + 1]];
      const ways = graph.next.get(id)!;
      const take = ways.find(({ room }) => room === after)!;
      const others = ways.filter(({ room }) => room !== after && room !== before);
      const onFloor = ({ from: here, to: there, room }: Step): WayOn => ({ from: here, to: there, room });
      if (others.length > 0) forks.push({ way: { from: way.from, to: way.to }, room: id, floor: take.floor, take: onFloor(take), not: others.map(onFloor) });
    });
    if (!way.second) return { asked: way, given: true, ...first, ...lacking };
    // A room with one way in is come to through the same room by either.
    const shut = new Set([...first.rooms.slice(1, -1), ...guarded]);
    for (const [end, beside] of [[from, first.rooms[1]], [to, first.rooms.at(-2)!]] as const) if (new Set(graph.next.get(end.id)!.map(({ room }) => room)).size === 1) shut.delete(beside);
    const second = graph.way(from.id, to.id, shut);
    const answer = !second || first.rooms.length <= 2 ? { given: false as const, why: 'There is no second way that shares no room with the first.' }
      : second.passed > way.second.mostRooms ? { given: false as const, why: `The second way passes ${second.passed} things, more than ${way.second.mostRooms}.` }
        : { given: true as const, ...second };
    return { asked: way, given: true, ...first, ...lacking, second: answer };
  };

  /**
   * One gets out over the wall wherever somebody got in there, and by a window only if one came in by it. With its walks to be
   * short, and somebody sprung who knows the castle from below, the secret passage is a way out for everybody.
   */
  function findWaysOut(): CriticalAnswer['waysOut'] {
    const places = asked.stops.flatMap(({ id, who, wayIn }) => (entries.has(id) ? [{ who, by: wayIn!, room: found.get(id)!.id }] : []));
    const passage = plan.recipe.shortWalks && plan.recipe.frees !== null ? under?.room : undefined;
    const lastOf = new Map<string, CriticalStop>();
    for (const stop of asked.stops) if (stop.round !== undefined && found.has(stop.id)) lastOf.set(`${stop.who} ${stop.round}`, stop);
    return [...lastOf.values()].flatMap(({ id, who, round }) => {
      const from = found.get(id)!.id;
      const outs = [{ by: 'gate' as const, room: gateHall.id }, ...places.filter((one) => one.by === 'over the wall' || one.who === who), ...(passage ? [{ by: 'underneath' as const, room: passage }] : [])]
        .flatMap(({ by, room }) => { const way = graph.wayOut(from, room); return way ? [{ who, round: round!, from: id, by, ...way }] : []; });
      // None from where nobody can get to.
      return outs.length ? [outs.reduce((least, one) => (one.passed < least.passed ? one : least))] : [];
    });
  }

  const ways = asked.ways.map(answerWay);

  /** An open stairwell is there if whoever was to come through it goes all the way up it, or down. Its rooms are its landings, in the order of its floors. */
  function answerStairwell(place: CriticalPlace, not: (why: string) => Given<CriticalPlace, PlaceGiven>): Given<CriticalPlace, PlaceGiven> {
    const routes = place.by.map((use) => ways.find(({ asked: { from, to } }) => 'from' in use && from === use.from && to === use.to));
    if (!routes.every((way) => way?.given)) return not('A way of somebody who was to come there was not given.');
    const rooms = (routes as { rooms: string[] }[]).map((way) => way.rooms);
    for (const { from, to, landings, cells } of plan.stairwells) {
      const own = landings.map((cell, i) => plan.rooms.find((room) => room.floor === from + i && room.cells.includes(cell))!);
      if (to - from + 1 < (place.least?.high ?? 1) || !rooms.every((way) => own.every(({ id }) => way.includes(id)))) continue;
      const doorTo = (landing: string, other: string | undefined): WayOn | null => {
        const step = graph.next.get(landing)?.find((one) => one.room === other);
        return step ? { from: step.from, to: step.to, room: step.room } : null;
      };
      const by = rooms.map((way, i) => {
        const [first, last] = [own[0].id, own.at(-1)!.id].sort((a, b) => way.indexOf(a) - way.indexOf(b));
        return { who: place.by[i].who, in: doorTo(first, way[way.indexOf(first) - 1]), out: doorTo(last, way[way.indexOf(last) + 1]) };
      });
      return { asked: place, given: true, rooms: own.map(({ id }) => id), floor: from, by, offers: { ...offersOf(plan, own[0], octagons), cells: cells.length, squares: [3, 3], high: to - from + 1 } };
    }
    return not('Their way does not go up an open stairwell so high.');
  }

  /** A place is there only if all who were to come there do: each at their stop in it, or on a way that goes through it. */
  function answerPlace(place: CriticalPlace): Given<CriticalPlace, PlaceGiven> {
    const not = (why: string) => ({ asked: place, given: false as const, why });
    if (place.is === 'stairwell') return answerStairwell(place, not);
    const routes = place.by.map((use) => ('at' in use ? undefined : ways.find(({ asked: { from, to } }) => from === use.from && to === use.to)));
    const at = place.by.map((use) => ('at' in use ? found.get(use.at)?.id : undefined));
    if (place.by.some((use, i) => ('at' in use ? !at[i] : !routes[i]?.given))) return not('A stop or a way of somebody who was to come there was not given.');
    const rooms = plan.rooms.filter(({ id }) => place.by.every((use, i) => ('at' in use ? at[i] === id : (routes[i] as { rooms: string[] }).rooms.includes(id))) && (place.is === 'cloister' || !NOT_STOPS.has(plan.rooms.find((room) => room.id === id)!.kind)));
    if (!rooms.length) return not('Their ways do not meet.');
    const answers = rooms.map((room) => ({ room, offers: offersOf(plan, room, octagons) }));
    const [wide, long] = [...(place.least?.squares ?? [0, 0])].sort((x, y) => x - y);
    // A grand feature may have octagons among its cells, such as a tower's turrets: they are its floor too.
    const isWide = ([least, most]: readonly number[]) => least >= wide && most >= long;
    const fit = answers.find(({ room, offers: { squares, high, overlookedFrom } }) => (isWide(squares) || (place.is !== 'crossing' && isWide(offersOf(plan, room, new Set()).squares))) && high >= (place.least?.high ?? 1) && (!place.least?.isOverlooked || overlookedFrom.length > 0));
    if (!fit) return not('The room where they meet is smaller than was asked for.');
    if (place.is === 'hall over water' && !fit.offers.isOverWater) return not('It is over no water.');
    const { room, offers } = fit;
    const doorTo = (other: string | undefined): WayOn | null => {
      const step = other === undefined ? undefined : graph.next.get(room.id)?.find((one) => one.room === other);
      return step ? { from: step.from, to: step.to, room: step.room } : null;
    };
    const by = place.by.map((use, i) => {
      // One with a stop there comes in by the way to it, and goes on by the way from it.
      const [into, out] = 'at' in use ? [ways.find(({ asked: { to } }) => to === use.at), ways.find(({ asked: { from } }) => from === use.at)] : [routes[i], routes[i]];
      const [before, after] = [into, out].map((way) => (way?.given ? way.rooms : []));
      return { who: use.who, in: doorTo(before[before.indexOf(room.id) - 1]), out: after.includes(room.id) ? doorTo(after[after.indexOf(room.id) + 1]) : null };
    });
    const under = place.is === 'great kitchen' ? hallOver(plan, room) : undefined;
    return { asked: place, given: true, rooms: [room.id], floor: room.floor, by, offers, ...(under ? { under } : {}) };
  }

  return {
    stops: asked.stops.map((stop) => {
      const room = found.get(stop.id);
      const entry = entries.get(stop.id);
      return room ? { asked: stop, given: true, room: room.id, floor: room.floor, ...(entry ? { entry } : {}) }
        : { asked: stop, given: false, why: dropped.get(stop.id) ?? (NONE[stop.purpose] ?? (HIGH_UP.has(stop.wayIn) ? 'Its room has no wall to the open air.' : 'There is no room for it on that floor.')) };
    }),
    ways,
    forks,
    waysOut: findWaysOut(),
    ...(asked.places ? { places: asked.places.map(answerPlace) } : {}),
    meetings: findMeetings(plan, topology),
  };
}

/** What a room has to offer, measured from the plan. */
export function offersOf(plan: FloorPlan, { id, floor, floorsHigh, rises = 0, cells, openToSky }: Room, octagons: ReadonlySet<string> = octagonsOf(plan)): PlaceGiven['offers'] {
  // A tilted square is a cell that is no octagon and has none beside it.
  const isSquare = (cell: string) => !octagons.has(cell) && besides(cell).every((one) => !octagons.has(one));
  const at = (cell: string) => { const [u, v] = cornerOf(cell); return [(u + v) / 2, (u - v) / 2] as const; };
  const own = new Set(cells.filter(isSquare).map((cell) => at(cell).join()));
  let squares: [number, number] = [0, 0];
  for (const corner of own) {
    const [a, b] = corner.split(',').map(Number);
    // As wide as it goes, and then each row as far as it is no narrower.
    let narrowest = Infinity;
    for (let deep = 0; own.has([a + deep, b].join()); deep++) {
      let wide = 0;
      while (wide < narrowest && own.has([a + deep, b + wide].join())) wide++;
      narrowest = wide;
      const [least, most] = [Math.min(deep + 1, wide), Math.max(deep + 1, wide)];
      if (least * most > squares[0] * squares[1] || (least * most === squares[0] * squares[1] && least > squares[0])) squares = [least, most];
    }
  }
  const overlookedFrom = [...new Set(plan.walkways.filter(({ over, floor: on }) => over === id && on > floor).flatMap(({ doors }) => doors.flatMap(({ floor: on, between: [inner] }) =>
    plan.rooms.filter((room) => room.id !== id && on >= room.floor && on < room.floor + room.floorsHigh && room.cells.includes(inner)).map((room) => room.id))))];
  return { cells: cells.length, squares, high: floorsHigh + rises, isOpenToSky: openToSky, isOverWater: cells.some((cell) => plan.channel?.cells.includes(cell)), overlookedFrom };
}

/** The great hall over a kitchen, and the walls that both have. */
function hallOver(plan: FloorPlan, { floor, cells }: Room): PlaceGiven['under'] {
  const hall = plan.rooms.find((room) => (room.purpose === 'great hall' || room.kind === 'greatHall') && room.floor === floor + 1 && room.cells.some((cell) => cells.includes(cell)));
  if (!hall) return undefined;
  const doors = new Set(plan.openings.flatMap(({ floor: on, between }) => [between, [...between].reverse()].map((two) => `${on} ${two.join(' ')}`)));
  const open = (on: number, cell: string) => plan.rooms.every((room) => room.openToSky || on < room.floor || on >= room.floor + room.floorsHigh || !room.cells.includes(cell)) && !plan.floors[on - 1]?.solid.includes(cell);
  const storeys = Array.from({ length: hall.floorsHigh }, (_, i) => hall.floor + i);
  const walls = hall.cells.filter((cell) => cells.includes(cell)).flatMap((cell) => besides(cell)
    .filter((beyond) => !cells.includes(beyond) && !hall.cells.includes(beyond) && ![floor, ...storeys].some((on) => doors.has(`${on} ${cell} ${beyond}`)))
    .map((beyond) => ({ cell, beyond, isOutside: storeys.every((on) => open(on, beyond)) })));
  return { room: hall.id, walls };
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
