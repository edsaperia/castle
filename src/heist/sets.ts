// A set (Ed, 2026-12-28, on #408: "Okay, [castle], this is the big one. Six solid gold candlesticks spread throughout the
// sixth floor"): one prize in several pieces, over the rooms of one floor or two, in the last round of a larger castle.
// Which castle has one, and of what, is its own loot's to say (loot.ts). Each piece stands on a piece of furniture in a room that somebody's way in that round goes through, so that each of the
// crew can take some on the way, and a walk has something in it. Plain data: where they are, and nothing new to do.
import type { DressedCastle } from '../castle/dressCastle';
import type { NavGraph } from '../guards/navigation';
import { createRng } from '../rng';
import { thingName } from './beats/pickUp';
import { setKindOf } from './loot';
import { standingPlaces } from './places';
import type { Plan, PlanSet } from './plan';
import { piecesOf } from './rounds';

/** From this size of castle, a set; with so many pieces at least and at most; and no piece this near (grid units) a thing a beat takes, nor another piece. */
export const SET = { fromSize: 22, least: 3, most: 6, apart: 0.6 } as const;

/** The plan with a set in its last round, where the castle is large enough and there are rooms enough for one; else as it was. */
export function withSet(plan: Plan, dressed: DressedCastle, graph: NavGraph): Plan {
  const set = setFor(plan, dressed, graph);
  return set ? { ...plan, set } : plan;
}

/** A scene with nothing in it: a walk, with no thing, no friend, no link and no way in of its own. A set's pieces go there first (the coordinator, on #411). */
export const isEmptyScene = (beat: Plan['beats'][number]): boolean => beat.kind === 'walk' && !beat.item && !beat.friend && !beat.links?.length && !beat.comesIn && !beat.dinner && beat.hand === undefined;

/**
 * The set, if any: a piece in the room of each scene that has nothing in it, first, and then in the rooms the last round's
 * ways go through, a piece in each; all on the floor (and the one beside it) that has most such rooms, empty scenes' rooms
 * counting most.
 */
export function setFor(plan: Plan, dressed: DressedCastle, graph: NavGraph): PlanSet | undefined {
  const { recipe, rooms } = dressed.storeys.plan;
  const rounds = plan.beats.flatMap(({ round }) => (round ? [round] : []));
  const round = Math.max(...rounds);
  const kind = setKindOf(recipe.hoard);
  if (!kind || (recipe.size ?? 0) < SET.fromSize || !rounds.length || round < 2) return undefined;
  const floorOf = new Map(rooms.map(({ id, floor, kind }) => [id, { floor, kind }]));
  const taken = plan.beats.flatMap(({ item }) => (item ? [item.at] : []));
  const places = standingPlaces(dressed);
  // The rooms of the round's ways, in the order they are first come to, each with somewhere for a piece away from what a beat takes.
  const order: string[] = [];
  for (const { round: own, route } of plan.beats) {
    if (own !== round) continue;
    for (const id of route.path) {
      const room = graph.room[id];
      if (room && !order.includes(room)) order.push(room);
    }
  }
  const rng = createRng(plan.seed * 53 + 7);
  const spotIn = (room: string) => {
    const free = (places.get(room) ?? []).filter(({ at }) => taken.every((one) => Math.hypot(one.x - at.x, one.z - at.z) > SET.apart));
    return free.length ? free[Math.floor(rng() * free.length)] : undefined;
  };
  // The rooms of the empty scenes, of any round, before all the others.
  const empty = [...new Set(plan.beats.filter(isEmptyScene).map(({ where }) => where.room))];
  const candidates = [...empty, ...order.filter((room) => !empty.includes(room))].flatMap((room) => {
    const own = floorOf.get(room);
    if (!own || own.kind === 'topRoom') return [];
    const spot = spotIn(room);
    return spot ? [{ room, floor: own.floor, isEmpty: empty.includes(room), ...spot }] : [];
  });
  const count = (floor: number) => candidates.filter((one) => one.floor === floor).reduce((sum, { isEmpty }) => sum + (isEmpty ? 10 : 1), 0);
  const floors = [...new Set(candidates.map(({ floor }) => floor))].sort((a, b) => count(b) - count(a) || a - b);
  if (!floors.length) return undefined;
  const [first] = floors;
  // The floor beside it with most, if the one has too few.
  const beside = [first - 1, first + 1].filter((floor) => count(floor) > 0).sort((a, b) => count(b) - count(a))[0];
  const on = candidates.filter(({ floor }) => floor === first).length >= SET.least || beside === undefined ? [first] : [first, beside];
  const pieces = candidates.filter(({ floor }) => on.includes(floor)).slice(0, SET.most).map(({ isEmpty: _, ...piece }) => piece);
  if (pieces.length < SET.least) return undefined;
  return { kind, round, pieces };
}

/** How the set is told, counted and placed: "Six gold candlesticks, all over the sixth floor." For the briefing (the taverns' builder). */
export function setWords({ kind, pieces }: Pick<PlanSet, 'kind' | 'pieces'>, floorName: (floor: number) => string): string {
  const floors = [...new Set(pieces.map(({ floor }) => floor))].sort((a, b) => b - a);
  const counted = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'][pieces.length] ?? String(pieces.length);
  const where = floors.length === 1 ? `the ${floorName(floors[0])}` : `the ${floorName(floors[0])} and the ${floorName(floors[1])}`;
  return `${counted} ${thingName(kind)}s, all over ${where}.`;
}

/**
 * What Fox says of a set, once, as the first piece of it is taken: "One is a gold candlestick. All three is a fortune. Eyes open."
 * Of five strangers none knew what a whole one was for; three more of three put this before two others.
 */
export const setSays = ({ kind, pieces }: Pick<PlanSet, 'kind' | 'pieces'>): string =>
  `One is ${/^[aeiou]/.test(thingName(kind)) ? 'an' : 'a'} ${thingName(kind)}. ${piecesOf(pieces.length, { kind, all: pieces.length }).replace(` ${thingName(kind)}s`, '').replace(/^./, (letter) => letter.toUpperCase())} is a fortune. Eyes open.`;
/** Each there can be, for whoever records them. */
export const everySetSaying = (kinds: readonly PlanSet['kind'][]): string[] => kinds.flatMap((kind) => [3, 4, 5, 6].map((many) => setSays({ kind, pieces: Array.from({ length: many }) as unknown as PlanSet['pieces'] })));

/** What is read as a piece is taken: "Two of six amber necklaces". Beside it are as many small marks, of which two are filled (`hud.ts`). */
export const setTakenWords = (taken: number, { kind, pieces }: Pick<PlanSet, 'kind' | 'pieces'>): string =>
  piecesOf(taken, { kind, all: pieces.length }).replace(/^./, (letter) => letter.toUpperCase());
