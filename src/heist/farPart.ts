// A long way whose minigame comes near its beginning or its end (docs/HEIST.md, *Short walks*): the empty part of it gets one
// too. A scene has one minigame, so the way is cut in two there, as at halfway, if the other part has a place for one.
import type { DressedCastle } from '../castle/dressCastle';
import { pathLength, type NavGraph } from '../guards/navigation';
import type { Level } from '../player/level';
import { metres } from '../scale';
import { kindOf } from './beats';
import { middlesOf, placeBetween } from './between';
import { linesAlong, type Guide } from './guide';
import { HEIST } from './measures';
import type { RoughAsked } from './games';
import { withoutEmpty } from './leftOut';
import { withDarkLink } from './links';
import { marksOf, ONLY_WAYS } from './places';
import type { Beat, Plan, PlanRoute } from './plan';
import { relinked, renumbered } from './renumber';
import { placeScenes } from './watches';
import { wordsFor } from './words';

/** So much of a way with nothing on it is too much: 60 m, which is 50 s as players walk. */
export const FAR = metres(60);

/** The way from one place of a path to another. */
function part(graph: NavGraph, path: readonly number[]): PlanRoute {
  const rooms = path.reduce<string[]>((all, id) => (graph.room[id] && all.at(-1) !== graph.room[id] ? [...all, graph.room[id]] : all), []);
  return { path: [...path], length: pathLength(graph, path), through: rooms.slice(1, -1) };
}

/** Whether something else of the plan tells of a beat by its number, so that it must stay one. */
const isTold = ({ beats, doors = [], keys = [], darks = [], windows = [], rope, places = [] }: Plan, i: number): boolean =>
  [...doors, ...darks, ...windows, ...(rope ? [rope] : [])].some((one) => one.by === i || one.for === i) || keys.some(({ hands }) => hands.some((one) => one.beat === i))
  || places.some(({ by, overlooked }) => overlooked?.beat === i || by.some((one) => one.beat === i)) || beats.some(({ links }) => links?.some((one) => one.beat === i));

/** The plan with beat `i` cut in two after place `at` of its path, its minigame in the part that has its room; or undefined where it can't be. */
function cut(plan: Plan, i: number, at: number, guide: Guide & { graph: NavGraph }): Plan | undefined {
  const { graph, names } = guide;
  const beat = plan.beats[i];
  const { path, length } = beat.route;
  const halfway = names.get(graph.room[path[at]]);
  if (!halfway?.landmark || ONLY_WAYS.has(halfway.kind) || halfway.room === beat.where.room) return undefined;
  const [first, second] = [part(graph, path.slice(0, at + 1)), part(graph, path.slice(at))];
  const isIn = (route: PlanRoute, room: string) => route.path.some((id) => graph.room[id] === room);
  const isFirst = beat.game !== undefined && isIn(first, beat.game.room);
  // Its last steps to its thing, and what it takes to do there, are the second part's.
  const steps = length - pathLength(graph, path);
  const walk = Math.round(first.length / HEIST.pace);
  const told = (route: PlanRoute, kind: string, place: NonNullable<typeof halfway>, own: Partial<Beat>) => {
    const act = kindOf(kind).act(place, own.item, own.friend);
    const { words, named } = wordsFor(graph, route, place, act, names);
    return { words, named: { rooms: named, landmark: place.landmark! }, stages: linesAlong(guide, route, act).map(({ room, words: line }) => ({ room, words: line })) };
  };
  const end = names.get(beat.where.room);
  if (!end?.landmark) return undefined;
  const { game, comesIn, ...rest } = beat;
  const halves: Beat[] = [{
    kind: 'walk', who: beat.who, ...(beat.round !== undefined && { round: beat.round }), hour: beat.hour, isHalfway: true, where: { room: halfway.room, floor: halfway.floor }, route: first, target: Math.max(1, walk),
    needs: [], leaves: [], slower: {}, ...told(first, 'walk', halfway, {}), ...(comesIn && { comesIn }), ...(game && isFirst && { game }),
  }, { ...rest, route: { ...second, length: second.length + steps }, target: Math.max(1, beat.target - walk), ...told(second, beat.kind, end, beat), ...(game && !isFirst && { game }) }];
  const moved = (k: number) => (k > i ? k + 1 : k);
  const beats = plan.beats.map((one): Beat => (one.links ? { ...one, links: relinked(one.links, moved) } : one));
  return { ...plan, beats: [...beats.slice(0, i), ...halves, ...beats.slice(i + 1)], ...renumbered(plan, moved) };
}

/** Where to cut a beat's way, the best first: past its minigame, if so much is left after it, or else before it, if so much comes before. */
function cutsOf({ route, friend, where, game }: Beat, graph: NavGraph): number[] {
  if (!game) return [];
  const { path } = route;
  const inRoom = path.flatMap((id, k) => (graph.room[id] === game.room ? [k] : []));
  if (!inRoom.length) return [];
  const [from, to] = [inRoom[0], inRoom.at(-1)!];
  const after = pathLength(graph, path.slice(to));
  const before = pathLength(graph, path.slice(0, from + 1));
  if (Math.max(after, before) < FAR) return [];
  if (after >= before) return to < path.length - 1 ? [to] : [];
  const way = part(graph, path.slice(0, from));
  return middlesOf({ route: way, friend, where: { ...where, room: '' } }, graph).map(({ room }) => way.path.reduce((last, id, k) => (graph.room[id] === room ? k : last), -1)).filter((k) => k > 0);
}

/** The plan with something in the empty part of each long way, where there is a place for it. It stops every few milliseconds, for a page that has pictures to draw meanwhile. */
export function* placeFar(plan: Plan, dressed: DressedCastle, level: Level, guide: Guide & { graph: NavGraph }, asked: Parameters<typeof placeBetween>[5] = {}): Generator<void, Plan> {
  for (let i = plan.beats.length - 1; i >= 0; i--) {
    const beat = plan.beats[i];
    if (beat.kind === 'out' || beat.isHalfway || beat.route.stretches || beat.links?.length || beat.needs.length || beat.dinner || beat.water || isTold(plan, i)) continue;
    for (const at of cutsOf(beat, guide.graph)) {
      const two = cut(plan, i, at, guide);
      if (!two) continue;
      const placed = yield* placeBetween(two, dressed, level, guide.names, guide.graph, asked);
      // Only where both have one now.
      if (!placed.beats[i].game || !placed.beats[i + 1].game) continue;
      plan = { ...two, beats: two.beats.map((one, k) => (k === i || k === i + 1 ? placed.beats[k] : one)) };
      break;
    }
  }
  return plan;
}

/** What placing every scene comes to: the plan with the scenes that it had, and the same with long ways cut and empty scenes left out, for as long as nobody has set out. */
export interface Placed { readonly same: Plan; readonly plan: Plan }
export function* placeAll(plan: Plan, dressed: DressedCastle, level: Level, names: Guide['names'], graph: NavGraph, asked?: RoughAsked): Generator<void, Placed> {
  // With its shots placed, a room whose lamps one shoots out for another to cross (links.ts).
  const same = withDarkLink(yield* placeScenes(plan, dressed, level, names, graph, asked), graph, dressed.lamps);
  yield;
  const guide = { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, same.signs) };
  const far = dressed.storeys.plan.recipe.shortWalks > 0 ? yield* placeFar(same, dressed, level, guide, asked) : same;
  yield;
  return { same, plan: withoutEmpty(far, guide) };
}
