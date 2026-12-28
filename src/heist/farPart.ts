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
import type { Beat, Plan, PlanLink, PlanRoute } from './plan';
import { renumbered } from './renumber';
import { comeTo } from './route';
import { placeScenes } from './watches';
import { wordsFor } from './words';

/** So much of a way with nothing on it is too much: 60 m, which is 50 s as players walk. */
export const FAR = metres(60);

/** A plan has no more cuts than this. */
const MOST_CUTS = 6;

/** The stretch of a way from one place in its path to another, by the same passages. */
function part(graph: NavGraph, { path: all, stretches }: PlanRoute, from: number, to = all.length - 1): PlanRoute {
  const path = all.slice(from, to + 1);
  const own = comeTo(graph, [path[0]], { path, length: 0, through: [], ...(stretches && { stretches: stretches.filter((one) => one.from >= from && one.to <= to).map((one) => ({ ...one, from: one.from - from, to: one.to - from })) }) });
  if (own.stretches) return own;
  return { path: own.path, length: own.length, through: own.through };
}

/** Whether a key comes to somebody in a beat, which has to be all one: it is taken on the way, and handed on at its end. */
const hasKey = ({ keys = [] }: Plan, i: number): boolean => keys.some(({ hands }) => hands.some((one) => one.beat === i));

/** The plan with beat `i` cut in two after place `at` of its path, its minigame in the part that has its room; or undefined where it can't be. */
function cut(plan: Plan, i: number, at: number, guide: Guide & { graph: NavGraph }): Plan | undefined {
  const { graph, names } = guide;
  const beat = plan.beats[i];
  const { path, length, stretches = [] } = beat.route;
  // Not in the middle of a passage.
  if (stretches.some(({ passage, from, to }) => passage && at > from && at < to)) return undefined;
  const halfway = names.get(graph.room[path[at]]);
  // Nobody is told of the room, so that it need have nothing to know it by.
  if (!halfway || ONLY_WAYS.has(halfway.kind) || halfway.room === beat.where.room) return undefined;
  const [first, second] = [part(graph, beat.route, 0, at), part(graph, beat.route, at)];
  const isIn = (route: PlanRoute, room: string) => route.path.some((id) => graph.room[id] === room);
  const isFirst = beat.game !== undefined && isIn(first, beat.game.room);
  // Its last steps to its thing, and what it takes to do there, are the second part's.
  const steps = length - pathLength(graph, path);
  const walk = Math.round(first.length / HEIST.pace);
  const told = (route: PlanRoute, kind: string, place: NonNullable<typeof halfway>, own: Partial<Beat>) => {
    const act = kindOf(kind).act(place, own.item, own.friend);
    const { words, named } = wordsFor(graph, route, place, act, names);
    return { words, named: { rooms: named, landmark: place.landmark as string }, stages: linesAlong(guide, route, act).map(({ room, words: line }) => ({ room, words: line })) };
  };
  const end = names.get(beat.where.room);
  if (!end?.landmark) return undefined;
  const { game, comesIn, needs, slower, ...rest } = beat;
  // What it does for another is done at its end, but for a rope left as he comes in and lamps shot out; and what somebody has done for it is where its way has that.
  const isEarly = (x: number, y: number) => first.path.some((id) => Math.hypot(graph.x[id] - x, graph.y[id] - y) < 0.05);
  const isDark = (room: string) => isIn(first, room);
  const [atEnd, there] = [(k: number) => (k >= i ? k + 1 : k), (k: number, early: boolean) => (k === i ? (early ? i : i + 1) : k > i ? k + 1 : k)];
  // Whether a passage on it, such as a rope that somebody left, is in the first part.
  const goesBy = first.stretches !== undefined;
  const doors = plan.doors?.map((door) => ({ ...door, by: atEnd(door.by), for: there(door.for, isEarly(door.at[0], door.at[1])) }));
  const darks = plan.darks?.map((dark) => ({ ...dark, by: there(dark.by, isFirst), for: there(dark.for, isDark(dark.room)) }));
  const windows = plan.windows?.map((window) => ({ ...window, by: atEnd(window.by), for: there(window.for, true) }));
  const places = plan.places?.map((place) => ({ ...place, by: place.by.map((one) => ({ ...one, beat: there(one.beat, !one.endsThere && isIn(first, place.room)) })), ...(place.overlooked && { overlooked: { ...place.overlooked, beat: atEnd(place.overlooked.beat) } }) }));
  const rope = plan.rope && { ...plan.rope, by: there(plan.rope.by, comesIn !== undefined), for: there(plan.rope.for, goesBy) };
  /** Whether what another has done for it is in the first part. */
  const isLinkEarly = ({ kind, at }: PlanLink) => (kind === 'window' ? comesIn !== undefined : kind === 'door' ? isEarly(at.x, -at.z) : kind === 'rope' ? goesBy : kind === 'dark' && (plan.darks ?? []).some((dark) => dark.for === i && isDark(dark.room)));
  const { links = [], ...others } = rest;
  const early = links.filter(({ kind }) => (kind === 'rope' && comesIn !== undefined) || (kind === 'dark' && isFirst));
  // The facts that it needs, with the part that comes to them: all with the first if any door of its is there.
  const isNeededFirst = needs.length > 0 && ((plan.doors ?? []).some((door) => door.for === i && isEarly(door.at[0], door.at[1])) || comesIn !== undefined || (plan.darks ?? []).some((dark) => dark.for === i && isDark(dark.room)));
  const [asked, none] = [{ needs, slower }, { needs: [], slower: {} }];
  const halves: Beat[] = [{
    kind: 'walk', who: beat.who, ...(beat.round !== undefined && { round: beat.round }), hour: beat.hour, isHalfway: true, where: { room: halfway.room, floor: halfway.floor }, route: first, target: Math.max(1, walk),
    ...(isNeededFirst ? asked : none), leaves: [], ...told(first, 'walk', halfway, {}), ...(comesIn && { comesIn }), ...(game && isFirst && { game }), ...(early.length > 0 && { links: early }),
  }, {
    ...others, ...(isNeededFirst ? none : asked), ...(links.length > early.length && { links: links.filter((one) => !early.includes(one)) }),
    route: { ...second, length: second.length + steps }, target: Math.max(1, beat.target - walk), ...told(second, beat.kind, end, beat), ...(game && !isFirst && { game }),
  }];
  const beats = [...plan.beats.slice(0, i), ...halves, ...plan.beats.slice(i + 1)].map((one): Beat => (one.links ? { ...one, links: one.links.map((link) => ({ ...link, beat: there(link.beat, isLinkEarly(link)) })) } : one));
  const { keys } = renumbered(plan, atEnd);
  return { ...plan, beats, ...(doors && { doors }), ...(darks && { darks }), ...(windows && { windows }), ...(places && { places }), ...(rope && { rope }), ...(keys && { keys }) };
}

/** Whether the first part of a walk is over as its minigame is, which can leave whoever it is through the doorway and out of the room. */
export const isPastHalfway = ({ isHalfway, game, where }: Beat, isGameOver: boolean | undefined): boolean => isHalfway === true && isGameOver === true && game?.room === where.room;

/** Where to cut a beat's way, the best first: past its minigame, if so much is left after it, or else before it, if so much comes before. */
function cutsOf({ route, friend, where, game }: Beat, graph: NavGraph): number[] {
  if (!game) return [];
  const { path } = route;
  const inRoom = path.flatMap((id, k) => (graph.room[id] === game.room ? [k] : []));
  if (!inRoom.length) return [];
  // One along a passage ends at the other end of it.
  const along = route.stretches?.find((one) => one.passage && one.from >= inRoom[0] - 1);
  const [from, to] = [inRoom[0], Math.max(inRoom.at(-1)!, game.watch ? 0 : along?.to ?? 0)];
  const after = pathLength(graph, path.slice(to));
  const before = pathLength(graph, path.slice(0, from + 1));
  if (Math.max(after, before) < FAR) return [];
  if (after >= before) return to < path.length - 1 ? [to] : [];
  const way = part(graph, { path, length: 0, through: [] }, 0, from - 1);
  return middlesOf({ route: way, friend, where: { ...where, room: '' } }, graph).map(({ room }) => way.path.reduce((last, id, k) => (graph.room[id] === room ? k : last), -1)).filter((k) => k > 0);
}

/** The plan with something in the empty part of each long way, where there is a place for it. It stops every few milliseconds, for a page that has pictures to draw meanwhile. */
export function* placeFar(plan: Plan, dressed: DressedCastle, level: Level, guide: Guide & { graph: NavGraph }, asked: Parameters<typeof placeBetween>[5] = {}): Generator<void, Plan> {
  for (let i = plan.beats.length - 1, again = 0; i >= 0; i--) {
    const beat = plan.beats[i];
    if (beat.kind === 'out' || beat.hand !== undefined || hasKey(plan, i)) continue;
    for (const at of cutsOf(beat, guide.graph)) {
      const two = cut(plan, i, at, guide);
      if (!two) continue;
      const placed = yield* placeBetween(two, dressed, level, guide.names, guide.graph, asked);
      // Only where both have one now.
      if (!placed.beats[i].game || !placed.beats[i + 1].game) continue;
      plan = { ...two, beats: two.beats.map((one, k) => (k === i || k === i + 1 ? placed.beats[k] : one)) };
      // And each of the two again, if it is still so long.
      if (again++ < MOST_CUTS) i += 2;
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
