// Which rooms a heist's plan has asked for, and what for (docs/CRITICAL_ROUTE.md): the dressing furnishes those so, and
// keeps the rest from being taken for one that is to be the castle's only one.
import type { FloorPlan, Route, Spot } from '../floorplan/floorPlan';
import type { StopPurpose } from '../recipe/criticalRoute';

/** What the rooms that were asked for as the castle's only ones are for: no other room is to be the same. */
export const onlyPurposes = ({ critical }: FloorPlan): ReadonlySet<StopPurpose> =>
  new Set((critical?.stops ?? []).flatMap(({ asked, given }) => (given && asked.isOnly && !asked.wayIn ? [asked.purpose] : [])));

const known = new WeakMap<FloorPlan, readonly Route[]>();

/** Another way that is walked for certain, found as the castle is dressed: `walksOf` has it from then on. */
export function walkToo(plan: FloorPlan, route: Route): void {
  known.set(plan, [...walksOf(plan), route]);
}

/**
 * Every way through the castle that is walked for certain, cell by cell, which nothing may stand on: the plan's own
 * routes, and in a castle that was asked for a critical route, the ways it gave and the ways out. Those can go through any
 * room, also one that no path of the plan goes through.
 */
export function walksOf(plan: FloorPlan): readonly Route[] {
  const before = known.get(plan);
  if (before) return before;
  const walks = foundWalks(plan);
  known.set(plan, walks);
  return walks;
}

/** Has all of those go round one cell of a room, for what is to stand there, if every one of them can, by the room's other cells on that floor. */
export function walkRound(plan: FloorPlan, { floor, cell }: Spot): boolean {
  const own = new Set(plan.rooms.find((room) => room.floor === floor && room.cells.includes(cell))?.cells.filter((one) => one !== cell));
  const next = new Map<string, string[]>();
  for (const opening of plan.openings) if (opening.floor === floor && opening.between.every((one) => own.has(one))) {
    for (const [a, b] of [opening.between, [...opening.between].reverse()]) next.set(a, [...(next.get(a) ?? []), b]);
  }
  const between = (from: string, to: string): Route | undefined => {
    const cameFrom = new Map<string, string | undefined>([[from, undefined]]);
    for (const at of cameFrom.keys()) for (const there of next.get(at) ?? []) if (!cameFrom.has(there)) cameFrom.set(there, at);
    if (!cameFrom.has(to)) return undefined;
    const way: Route = [];
    for (let at = cameFrom.get(to); at !== undefined && at !== from; at = cameFrom.get(at)) way.unshift({ floor, cell: at });
    return way;
  };
  const walks: Route[] = [];
  for (const route of walksOf(plan)) {
    const i = route.findIndex((spot) => spot.floor === floor && spot.cell === cell);
    if (i < 0) { walks.push(route); continue; }
    const [before, after] = [route[i - 1], route[i + 1]];
    const round = before?.floor === floor && after?.floor === floor ? between(before.cell, after.cell) : undefined;
    if (!round) return false;
    walks.push([...route.slice(0, i), ...round, ...route.slice(i + 1)]);
  }
  known.set(plan, walks);
  return true;
}

function foundWalks(plan: FloorPlan): readonly Route[] {
  const { critical } = plan;
  if (!critical) return plan.routes;
  const cellsOf = new Map(plan.rooms.map(({ id, floor, floorsHigh, cells }) => [id, cells.flatMap((cell) => Array.from({ length: floorsHigh }, (_, i) => `${floor + i} ${cell}`))]));
  const next = new Map<string, Spot[]>();
  const join = (one: Spot, other: Spot) => {
    for (const [a, b] of [[one, other], [other, one]]) next.set(`${a.floor} ${a.cell}`, [...(next.get(`${a.floor} ${a.cell}`) ?? []), b]);
  };
  for (const { floor, between: [one, other] } of plan.openings) join({ floor, cell: one }, { floor, cell: other });
  for (const { bottom, top } of plan.stairs) join(bottom, top);
  const taken = new Set(critical.ways.flatMap((way) => (way.given ? (way.stretches ?? []).map(({ passage }) => passage) : [])));
  for (const { id, from, to } of plan.passages ?? []) if (taken.has(id)) join(from, to);
  /** The shortest way from the first room's door to the last's, through these rooms alone, or if `isAnywhere`, through any but the crown's. */
  const walk = (rooms: readonly string[], isAnywhere = false): Route[] => {
    const within = new Set((isAnywhere ? plan.rooms.filter(({ kind }) => kind !== 'topRoom').map(({ id }) => id) : rooms).flatMap((id) => cellsOf.get(id) ?? []));
    const ends = new Set(cellsOf.get(rooms.at(-1)!) ?? []);
    const cameFrom = new Map<string, Spot | null>((cellsOf.get(rooms[0]) ?? []).map((key) => [key, null]));
    for (const key of cameFrom.keys()) {
      const [floor, cell] = [Number(key.slice(0, key.indexOf(' '))), key.slice(key.indexOf(' ') + 1)];
      if (ends.has(key)) {
        const route: Route = [];
        for (let at: Spot | null = { floor, cell }; at; at = cameFrom.get(`${at.floor} ${at.cell}`)!) route.unshift(at);
        return [route];
      }
      for (const spot of next.get(key) ?? []) {
        const there = `${spot.floor} ${spot.cell}`;
        if (within.has(there) && !cameFrom.has(there)) cameFrom.set(there, { floor, cell });
      }
    }
    return [];
  };
  const ways = [...critical.ways.flatMap((way) => (way.given ? [way.rooms, ...(way.second?.given ? [way.second.rooms] : [])] : [])), ...critical.waysOut.map(({ rooms }) => rooms)];
  // A stop with a way to it or from it that was not given has one to the gate hall at least.
  const cutOff = new Set(critical.ways.flatMap((way) => (way.given ? [] : [way.asked.from, way.asked.to])));
  const gateHall = plan.rooms.find(({ kind }) => kind === 'gateHall')!.id;
  const alone = critical.stops.flatMap((stop) => (stop.given && cutOff.has(stop.asked.id) && stop.room !== gateHall ? [stop.room] : []));
  return [...plan.routes, ...ways.filter((rooms) => rooms.length > 1).flatMap((rooms) => walk(rooms)), ...alone.flatMap((room) => walk([room, gateHall], true))];
}

/** The cells that are walked for certain, and those that are to be clear: `floor cell` each. */
export const keptClear = (plan: FloorPlan): ReadonlySet<string> => new Set([
  ...walksOf(plan).flatMap((route) => route.map(({ floor, cell }) => `${floor} ${cell}`)),
  ...[...squaresToClear(plan)].flatMap(([id, cells]) => { const { floor } = plan.rooms.find((room) => room.id === id)!; return cells.map((cell) => `${floor} ${cell}`); }),
]);

const cleared = new WeakMap<FloorPlan, ReadonlyMap<string, readonly string[]>>();

/** The cells of each place that is to be clear (`wants.isClear`), by its room: nothing stands on them, but what is flat or hangs. Two at one end are left out, for what is to be taken there has to stand on something. */
export function squaresToClear(plan: FloorPlan): ReadonlyMap<string, readonly string[]> {
  const before = cleared.get(plan);
  if (before) return before;
  const found = new Map<string, readonly string[]>();
  const walked = new Set(walksOf(plan).flatMap((route) => route.map(({ floor, cell }) => `${floor} ${cell}`)));
  for (const place of plan.critical?.places ?? []) {
    if (!place.given || !place.asked.wants?.isClear) continue;
    for (const id of place.rooms) {
      const { floor, cells } = plan.rooms.find((room) => room.id === id)!;
      const [wide, long] = place.asked.least?.squares ?? [0, 0];
      // A room no larger than was asked for at the least has none to spare for its furniture, and is furnished as any other.
      if (cells.length < wide * long + 2) continue;
      const own = new Set(cells);
      const doors = new Set([...plan.openings, ...plan.walkways.flatMap((walkway) => walkway.doors)].flatMap((opening) => (opening.floor === floor && opening.between.some((cell) => !own.has(cell)) ? opening.between : [])));
      const at = (cell: string) => cell.split(':')[1].split(',').map(Number);
      const joins = (cell: string) => { const [u, v] = at(cell); return cells.filter((other) => { const [p, q] = at(other); return Math.abs(p - u) === 1 && Math.abs(q - v) === 1; }).length; };
      // The end of the room that is furthest from every door, a corner and the next square along its wall: whoever has something to take there goes right across the room for it.
      const apart = (one: string, other: string) => { const [[u, v], [p, q]] = [at(one), at(other)]; return Math.hypot(u - p, v - q); };
      const far = (cell: string) => Math.min(Infinity, ...[...doors].filter((door) => own.has(door)).map((door) => apart(cell, door)));
      const first = cells.filter((cell) => !doors.has(cell)).sort((a, b) => Number(joins(a) > 2) - Number(joins(b) > 2) || Number(walked.has(`${floor} ${a}`)) - Number(walked.has(`${floor} ${b}`)) || far(b) - far(a) || (a < b ? -1 : 1)).slice(0, 1);
      const next = cells.filter((cell) => !doors.has(cell) && first.some((one) => one !== cell && apart(one, cell) < 1.5)).sort((a, b) => Number(walked.has(`${floor} ${a}`)) - Number(walked.has(`${floor} ${b}`)) || joins(a) - joins(b) || far(b) - far(a) || (a < b ? -1 : 1)).slice(0, 1);
      const spare = [...first, ...next];
      found.set(id, cells.filter((cell) => !spare.includes(cell)));
    }
  }
  cleared.set(plan, found);
  return found;
}
