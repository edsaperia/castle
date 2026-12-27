// Which stage of a beat's way the player is on, as they go: on to the next once its room is reached; and, should they
// leave the way, a new way from where they are, told in stages as before, with no word of blame. Plain data.
import type { NavGraph } from '../guards/navigation';
import { kindOf } from './beats';
import type { Plan } from './plan';
import type { NamedRoom } from './places';
import { routeTo } from './route';
import { roomsOf, stagesOf, type RoomMap, type Stage } from './stages';

/** The beat the stages are for, its stages from where the player is, the rooms of that way, the stage they are on, and the room they were last in. */
export interface Way { readonly beat: number; readonly stages: readonly Stage[]; readonly rooms: readonly string[]; readonly stage: number; readonly lastRoom?: string }

export interface Following { graph: NavGraph; map: RoomMap; names: ReadonlyMap<string, NamedRoom>; plan: Plan }

/** The way a moment later, the player being in `room` (undefined outside), at plan x and y. */
export function followWay({ graph, map, names, plan }: Following, way: Way | undefined, beatIndex: number, room: string | undefined, at: { x: number; y: number }): Way {
  const beat = plan.beats[beatIndex];
  let now: Way = way?.beat === beatIndex ? way : { beat: beatIndex, stages: beat.stages, rooms: roomsOf(graph, beat.route), stage: 0 };
  if (room === undefined || room === now.lastRoom) return now;
  now = { ...now, lastRoom: room };
  const reached = now.stages.findIndex((stage, i) => i >= now.stage && stage.room === room);
  if (reached >= 0) return { ...now, stage: Math.min(reached + 1, now.stages.length - 1) };
  if (now.rooms.includes(room)) return now;
  // Off the way: from the place of the graph in this room nearest the player, to where the beat's way ends.
  const own = graph.room.flatMap((id, k) => (id === room && graph.kind[k] === 'cell' && graph.next[k].length ? [k] : []));
  const from = own.sort((a, b) => Math.hypot(graph.x[a] - at.x, graph.y[a] - at.y) - Math.hypot(graph.x[b] - at.x, graph.y[b] - at.y))[0];
  const route = from === undefined ? undefined : routeTo(graph, from, [beat.route.path.at(-1)!]);
  if (!route) return now;
  const stages = stagesOf(graph, route, map, names, kindOf(beat.kind).act(names.get(beat.where.room)!, beat.item));
  return { beat: beatIndex, stages, rooms: roomsOf(graph, route), stage: 0, lastRoom: room };
}
