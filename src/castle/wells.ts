// Open stairwells and walkways, as the dressing reads them. The plan has a room for each storey of one and another for each landing;
// in stone they are one space, open from its floor to the vault over its highest landing. One held up by magic stands in
// the open: its landings are walks, and the rest of it is air. The doors of walkways are ways through walls like any other.
import type { CriticalAnswer, FloorPlan, Room } from '../floorplan/floorPlan';
import { walkwayDoors } from '../floorplan/walkways';

const known = new WeakMap<FloorPlan, FloorPlan>();

/** The same plan with each stairwell's rooms made one, and the doors of its walkways among its openings. A plan without either is given back as it is. */
export function withOpenWells(plan: FloorPlan): FloorPlan {
  if (plan.stairwells.length + plan.walkways.length === 0) return plan;
  const before = known.get(plan);
  if (before) return before;
  const gone = new Set<Room>();
  const made: Room[] = [];
  /** What the rooms that are gone are part of now, for the ways of a critical route. */
  const nowIn = new Map<string, string>();
  /** The landings that were cells of longer corridors, by floor and cell. */
  const cutOff = new Set<string>();
  for (const { cells, landings, from, to, isMagic } of plan.stairwells) {
    const all = new Set(cells);
    const storeys = plan.rooms.filter(({ kind, cells: own }) => kind === 'stairwell' && all.has(own[0]));
    const doors = landings.map((cell, i) => plan.rooms.find((room) => room.floor === from + i && room.cells.includes(cell))!);
    /** Takes a landing's room away. Of a longer corridor only the landing goes, and the rest of it stays. */
    const takeLanding = (door: Room, i: number) => {
      const own = made.find(({ id }) => id === door.id) ?? door;
      if (own.cells.length > 1) {
        cutOff.add(`${from + i} ${landings[i]}`);
        const rest = { ...own, cells: own.cells.filter((cell) => cell !== landings[i]) };
        if (own === door) made.push(rest);
        else made[made.indexOf(own)] = rest;
      }
      gone.add(door);
    };
    const { id, connection } = storeys.find(({ floor }) => floor === from)!;
    storeys.forEach((room) => gone.add(room));
    if (!isMagic) {
      doors.forEach(takeLanding);
      for (const room of [...storeys, ...doors.filter(({ cells: own }) => own.length === 1)]) nowIn.set(room.id, id);
      made.push({ id, kind: 'stairwell', floor: from, floorsHigh: to - from + 1, openToSky: false, cells: [...cells], place: null, connection });
    } else if (from === 1) {
      takeLanding(doors[0], 0);
      made.push({ id, kind: 'courtyard', floor: 1, floorsHigh: 1, openToSky: true, cells: [...cells], place: null, connection });
    }
  }
  // Where a corridor went on from a landing with nothing between, there is an arch now, as between any two stretches.
  const openings = plan.openings.map((one) => (one.kind === 'open' && one.between.some((cell) => cutOff.has(`${one.floor} ${cell}`)) ? { ...one, kind: 'arcade' as const } : one));
  const joined: FloorPlan = { ...plan, rooms: [...plan.rooms.filter((room) => !gone.has(room)), ...made], openings: [...openings, ...walkwayDoors(plan)], ...(plan.critical ? { critical: renamed(plan.critical, nowIn) } : {}) };
  known.set(plan, joined);
  known.set(joined, joined);
  return joined;
}

/** What a castle gave of its critical route, with the rooms' names as they are now. */
function renamed({ stops, ways, forks, waysOut, meetings, places }: CriticalAnswer, nowIn: ReadonlyMap<string, string>): CriticalAnswer {
  const own = (id: string) => nowIn.get(id) ?? id;
  const all = (ids: readonly string[]) => ids.map(own).filter((id, i, list) => id !== list[i - 1]);
  const way = <T extends { rooms: string[] }>(one: T): T => ({ ...one, rooms: all(one.rooms) });
  const door = <T extends { room: string } | null>(one: T): T => (one ? { ...one, room: own(one.room) } : one);
  return {
    ...(places ? { places: places.map((one) => (one.given ? { ...one, rooms: all(one.rooms), by: one.by.map((use) => ({ ...use, in: door(use.in), out: door(use.out) })), offers: { ...one.offers, overlookedFrom: all(one.offers.overlookedFrom) }, ...(one.under ? { under: { ...one.under, room: own(one.under.room) } } : {}) } : one)) } : {}),
    stops: stops.map((one) => (one.given ? { ...one, room: own(one.room) } : one)),
    ways: ways.map((one) => (one.given ? { ...way(one), ...(one.second?.given ? { second: way(one.second) } : {}) } : one)),
    forks: forks.map((one) => ({ ...one, room: own(one.room), take: { ...one.take, room: own(one.take.room) }, not: one.not.map((other) => ({ ...other, room: own(other.room) })) })),
    waysOut: waysOut.map((one) => ({ ...way(one), from: own(one.from) })),
    meetings: meetings.map((one) => ({ ...one, room: own(one.room) })),
  };
}

/** Whether a cell is a landing of a stairwell in the open, which stands on nothing. */
export function isLanding(plan: FloorPlan, floor: number, cell: string): boolean {
  return plan.stairwells.some(({ isMagic, landings, from }) => isMagic && landings[floor - from] === cell);
}
