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
  for (const { cells, landings, from, to, isMagic } of plan.stairwells) {
    const all = new Set(cells);
    const storeys = plan.rooms.filter(({ kind, cells: own }) => kind === 'stairwell' && all.has(own[0]));
    const doors = landings.map((cell, i) => plan.rooms.find((room) => room.floor === from + i && room.cells.length === 1 && room.cells[0] === cell)!);
    const { id, connection } = storeys.find(({ floor }) => floor === from)!;
    storeys.forEach((room) => gone.add(room));
    if (!isMagic) {
      doors.forEach((room) => gone.add(room));
      for (const room of [...storeys, ...doors]) nowIn.set(room.id, id);
      made.push({ id, kind: 'stairwell', floor: from, floorsHigh: to - from + 1, openToSky: false, cells: [...cells], place: null, connection });
    } else if (from === 1) {
      gone.add(doors[0]);
      made.push({ id, kind: 'courtyard', floor: 1, floorsHigh: 1, openToSky: true, cells: [...cells], place: null, connection });
    }
  }
  const joined: FloorPlan = { ...plan, rooms: [...plan.rooms.filter((room) => !gone.has(room)), ...made], openings: [...plan.openings, ...walkwayDoors(plan)], ...(plan.critical ? { critical: renamed(plan.critical, nowIn) } : {}) };
  known.set(plan, joined);
  known.set(joined, joined);
  return joined;
}

/** What a castle gave of its critical route, with the rooms' names as they are now. */
function renamed({ stops, ways, forks, waysOut, meetings }: CriticalAnswer, nowIn: ReadonlyMap<string, string>): CriticalAnswer {
  const own = (id: string) => nowIn.get(id) ?? id;
  const all = (ids: readonly string[]) => ids.map(own).filter((id, i, list) => id !== list[i - 1]);
  const way = <T extends { rooms: string[] }>(one: T): T => ({ ...one, rooms: all(one.rooms) });
  return {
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
