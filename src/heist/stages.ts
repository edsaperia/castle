// The way to a beat's place, told in short stages as the player goes, rather than in one sentence to remember: "Through
// the guard room." Then, on reaching it, "Down the spiral stair." Then "The stables: look for the stalls and the straw."
// A stage is given where the way forks, and names what tells the player which way to take there: the next room, or,
// through a corridor, the room the corridor leads to. Where there is only one way on, nothing need be said.
import type { Storeys } from '../castle/storeys';
import { isRoom } from '../castle/storeys';
import type { NavGraph } from '../guards/navigation';
import type { PlanRoute } from './plan';
import { called, floorName, type NamedRoom } from './places';
import { wayThrough } from './route';

/** One stage: the room to reach, and the words that send the player there. A climb of several stairs is one stage,
 * reached at its last stair, and found by its first, `via`. */
export interface Stage { room: string; words: string; via?: string }

/** Which rooms open onto which, by the plan's ways between them, stairs and all. */
export type RoomMap = ReadonlyMap<string, ReadonlySet<string>>;

export function roomMap(storeys: Storeys): RoomMap {
  const map = new Map<string, Set<string>>();
  const join = (a: string, b: string) => {
    if (a === b) return;
    map.set(a, (map.get(a) ?? new Set()).add(b));
    map.set(b, (map.get(b) ?? new Set()).add(a));
  };
  for (const { floor, between: [one, other] } of storeys.plan.openings) {
    const [a, b] = [storeys.at(floor, one), storeys.at(floor, other)];
    if (isRoom(a) && isRoom(b)) join(a.id, b.id);
  }
  return map;
}

/** What only leads on: a corridor, seen down its length. */
const PASSAGES: ReadonlySet<NamedRoom['kind']> = new Set(['corridor', 'bridge', 'wallWalk']);
const STAIRS: ReadonlySet<NamedRoom['kind']> = new Set(['stairTower', 'straightStair', 'stairwell']);

/** The rooms a way goes through, first to last. */
export const roomsOf = (graph: NavGraph, { path }: PlanRoute): string[] =>
  path.reduce<string[]>((rooms, id) => (graph.room[id] && rooms.at(-1) !== graph.room[id] ? [...rooms, graph.room[id]] : rooms), []);

/** The ways on from a room, but the way back. */
const waysOn = (map: RoomMap, here: string, back: string | undefined) => [...map.get(here) ?? []].filter((room) => room !== back);

/**
 * Whether, at a room, the player can tell which way a stage sends them, by what they can see: the room is one of the
 * ways on and no other looks the same; or it is seen down one corridor, or two in a row, and down no other.
 */
export function canSee(map: RoomMap, names: ReadonlyMap<string, NamedRoom>, here: string, back: string | undefined, room: string): boolean {
  const ways = waysOn(map, here, back);
  const looks = (id: string) => names.get(id)?.short ?? id;
  if (ways.includes(room)) return ways.filter((way) => looks(way) === looks(room)).length === 1;
  const isPassage = (id: string) => PASSAGES.has(names.get(id)?.kind ?? 'chamber');
  const leadsTo = (way: string) => isPassage(way) && (map.get(way)?.has(room)
    || [...map.get(way) ?? []].some((further) => further !== here && isPassage(further) && map.get(further)?.has(room)));
  return ways.filter(leadsTo).length === 1;
}

const capital = (words: string) => words[0].toUpperCase() + words.slice(1);

/** The words of a stage to a room passed on the way. */
function stageWords(graph: NavGraph, route: PlanRoute, place: NamedRoom): string {
  if (STAIRS.has(place.kind)) {
    const way = wayThrough(graph, route, place.room);
    if (way !== 'level') return `${capital(way)} ${called(place, true)}.`;
  }
  const verb = { courtyard: 'across', bridge: 'over', wallWalk: 'along' }[place.kind as string] ?? 'through';
  return `${capital(verb)} ${called(place, true)}.`;
}

/** The stages of a way, the last being the place itself and what to do there. */
export function stagesOf(graph: NavGraph, route: PlanRoute, map: RoomMap, names: ReadonlyMap<string, NamedRoom>, act: string): Stage[] {
  const rooms = roomsOf(graph, route);
  const target = rooms.at(-1)!;
  const stages: Stage[] = [];
  for (let i = 0; i < rooms.length - 1; i++) {
    const [back, here, next] = [rooms[i - 1], rooms[i], rooms[i + 1]];
    if (waysOn(map, here, back).length <= 1) continue;
    // A fork. What tells the way: the next room if it has a name, or the named room a corridor leads to.
    const ahead = [rooms[i + 2], rooms[i + 3]].filter((room) => room !== undefined && room !== target && names.get(room)?.isNotable && canSee(map, names, here, back, room));
    const pick = names.get(next)?.isNotable ? next : ahead[0];
    if (pick === undefined || pick === target || stages.at(-1)?.room === pick) continue;
    stages.push({ room: pick, words: stageWords(graph, route, names.get(pick)!) });
  }
  // Climbs one after another, the same way, are one stage: "Up the stairs to the fifth floor."
  const merged: Stage[] = [];
  for (const stage of stages) {
    const way = climbOf(stage.words);
    const before = merged.at(-1);
    if (before && way && climbOf(before.words) === way) {
      const floor = floorAfter(graph, route, stage.room);
      merged[merged.length - 1] = { room: stage.room, via: before.via ?? before.room, words: `${capital(way)} the stairs${floor ? ` to the ${floorName(floor)}` : ''}.` };
    } else merged.push(stage);
  }
  merged.push({ room: target, words: `${capital(called(names.get(target)!))}: ${act}.` });
  return merged;
}

/** Whether a stage is a climb, and which way. */
const climbOf = (words: string) => (/^Up (a|the) /.test(words) && /stair/.test(words) ? 'up' : /^Down (a|the) /.test(words) && /stair/.test(words) ? 'down' : undefined);

/** The floor a way comes out on after a room: of the first place of the graph after it that is in a room. */
function floorAfter(graph: NavGraph, { path }: PlanRoute, room: string): number | undefined {
  let k = path.length - 1;
  while (k >= 0 && graph.room[path[k]] !== room) k--;
  while (++k < path.length) if (graph.room[path[k]] && graph.room[path[k]] !== room && graph.kind[path[k]] === 'cell') return graph.floor[path[k]];
  return undefined;
}

/**
 * How a walker that knows only the stages, and what it can see at each junction, gets on along a way: at each fork it
 * goes where the stage it is on sends it, if it can see it there, and otherwise has to guess. The number of ways it had
 * to guess between, at each guess.
 */
export function guessesOf(graph: NavGraph, route: PlanRoute, map: RoomMap, names: ReadonlyMap<string, NamedRoom>, stages: readonly Stage[]): number[] {
  const rooms = roomsOf(graph, route);
  const guesses: number[] = [];
  let stage = 0;
  let passedVia = -1;
  for (let i = 0; i < rooms.length - 1; i++) {
    const [back, here] = [rooms[i - 1], rooms[i]];
    while (stage < stages.length - 1 && stages[stage].room === here) stage++;
    // On a climb of several stairs: a stair it has passed the first of, and not yet reached the last.
    if (stages[stage].via && rooms.indexOf(stages[stage].via!) < i && i < rooms.indexOf(stages[stage].room)) passedVia = stage;
    const ways = waysOn(map, here, back);
    if (ways.length <= 1) continue;
    if (canSee(map, names, here, back, stages[stage].via ?? stages[stage].room)) continue;
    // Part way up a climb, it goes on by the one stair that leads on, if there is only one.
    if (passedVia === stage && ways.filter((way) => STAIRS.has(names.get(way)?.kind ?? 'chamber')).length === 1) continue;
    guesses.push(ways.length);
  }
  return guesses;
}
