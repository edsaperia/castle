import { isCell, type FloorPlan, type Room, type Spot } from '../../src/floorplan/floorPlan';
import type { Edges } from './separatePaths';

export const spotKey = ({ floor, cell }: Spot) => `${floor}/${cell}`;

/** Every floor of a cell that a room takes up. */
export const spotsOf = ({ floor, floorsHigh, cells }: Room): string[] =>
  Array.from({ length: floorsHigh }, (_, i) => cells.map((cell) => spotKey({ floor: floor + i, cell }))).flat();

/** The room that holds each cell of each floor. */
export function roomAt(plan: FloorPlan): Map<string, Room> {
  return new Map(plan.rooms.flatMap((room) => spotsOf(room).map((key) => [key, room] as const)));
}

/** The plan as a graph to walk: its openings and stairs, between cells of floors. */
export function walks(plan: FloorPlan): Edges {
  return [
    ...plan.openings.map(({ floor, between: [one, other] }) => [spotKey({ floor, cell: one }), spotKey({ floor, cell: other })] as const),
    ...plan.stairs.map(({ bottom, top }) => [spotKey(bottom), spotKey(top)] as const),
  ];
}

/** Everywhere that can be walked to, over a graph with many edges. */
export function walkable(edges: Edges, start: string): Set<string> {
  const next = new Map<string, string[]>();
  for (const [a, b] of edges) {
    next.set(a, [...(next.get(a) ?? []), b]);
    next.set(b, [...(next.get(b) ?? []), a]);
  }
  const seen = new Set([start]);
  for (const here of seen) for (const there of next.get(here) ?? []) seen.add(there);
  return seen;
}

/** The graph with each node renamed, and what falls together joined: for counting between whole rooms, not cells. */
export function gather(edges: Edges, name: (key: string) => string): Edges {
  return edges.map(([a, b]) => [name(a), name(b)] as const).filter(([a, b]) => a !== b);
}

/** The rooms that nothing leads to from the gate: by doors and stairs, and by the galleries and the stairs up courts' walls, which are the only way to what they lead to. Not a dungeon's cells, whose locked doors are kept with them (`plan.dungeon`). */
export function unreachedIn(plan: FloorPlan): string[] {
  const roomOf = (floor: number, cell: string) => spotKey({ floor, cell });
  const joined = plan.walkways.flatMap(({ kind, over, doors }) => {
    const ends = doors.map(({ floor, between }) => roomOf(floor, between[0]));
    const foot = kind === 'outsideStair' ? [[roomOf(1, plan.rooms.find(({ id }) => id === over)!.cells[0]), ends[0]] as const] : [];
    return [...foot, ...ends.slice(1).map((end) => [ends[0], end] as const)];
  });
  const found = walkable([...walks(plan), ...joined], spotKey(plan.gate));
  const landings = new Set(plan.stairwells.flatMap(({ cells }) => cells));
  return plan.rooms.filter(({ floor, cells, kind, purpose }) => kind !== 'stairwell' && !isCell({ purpose }) && !cells.some((cell) => found.has(roomOf(floor, cell)) || landings.has(cell))).map(({ id }) => id);
}
