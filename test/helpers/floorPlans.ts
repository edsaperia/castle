import type { FloorPlan, Room, Spot } from '../../src/floorplan/floorPlan';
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
