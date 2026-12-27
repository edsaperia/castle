// The rooms a beat's way goes through, in order. The lines the player is told along it, room by room, are the guide's
// (guide.ts), which took the place of stages given only at forks (Ed's first play, 2026-12-27, on issue #94).
import type { NavGraph } from '../guards/navigation';
import type { PlanRoute } from './plan';

/** The rooms a way goes through, first to last. */
export const roomsOf = (graph: NavGraph, { path }: PlanRoute): string[] =>
  path.reduce<string[]>((rooms, id) => (graph.room[id] && rooms.at(-1) !== graph.room[id] ? [...rooms, graph.room[id]] : rooms), []);
