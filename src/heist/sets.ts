// A set (Ed, 2026-12-28, on #408: "Okay, [castle], this is the big one. Six solid gold candlesticks spread throughout the
// sixth floor"): one prize in several pieces, over the rooms of one floor or two, in the last round of a larger castle.
// Each piece stands on a piece of furniture in a room that somebody's way in that round goes through, so that each of the
// crew can take some on the way, and a walk has something in it. Plain data: where they are, and nothing new to do.
import type { DressedCastle } from '../castle/dressCastle';
import type { NavGraph } from '../guards/navigation';
import { createRng } from '../rng';
import { standingPlaces } from './places';
import type { Plan, PlanSet } from './plan';
import type { ThingKind } from '../play/carry';

/** From this size of castle, a set; with so many pieces at least and at most; and no piece this near (grid units) a thing a beat takes, nor another piece. */
export const SET = { fromSize: 22, least: 3, most: 6, apart: 0.6 } as const;

/** The kinds a set can be of, the first first: gold candlesticks (Ed's). */
export const SET_KINDS: readonly ThingKind[] = ['Gold candlestick'];

/** The plan with a set in its last round, where the castle is large enough and there are rooms enough for one; else as it was. */
export function withSet(plan: Plan, dressed: DressedCastle, graph: NavGraph): Plan {
  const set = setFor(plan, dressed, graph);
  return set ? { ...plan, set } : plan;
}

/** The set, if any: in the rooms the last round's ways go through, a piece in each, on the floor (and the one beside it) that has most such rooms. */
export function setFor(plan: Plan, dressed: DressedCastle, graph: NavGraph): PlanSet | undefined {
  const { recipe, rooms } = dressed.storeys.plan;
  const rounds = plan.beats.flatMap(({ round }) => (round ? [round] : []));
  const round = Math.max(...rounds);
  if ((recipe.size ?? 0) < SET.fromSize || !rounds.length || round < 2) return undefined;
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
  const candidates = order.flatMap((room) => {
    const own = floorOf.get(room);
    if (!own || own.kind === 'topRoom') return [];
    const spot = spotIn(room);
    return spot ? [{ room, floor: own.floor, ...spot }] : [];
  });
  const count = (floor: number) => candidates.filter((one) => one.floor === floor).length;
  const floors = [...new Set(candidates.map(({ floor }) => floor))].sort((a, b) => count(b) - count(a) || a - b);
  if (!floors.length) return undefined;
  const [first] = floors;
  // The floor beside it with most, if the one has too few.
  const beside = [first - 1, first + 1].filter((floor) => count(floor) > 0).sort((a, b) => count(b) - count(a))[0];
  const on = count(first) >= SET.least || beside === undefined ? [first] : [first, beside];
  const pieces = candidates.filter(({ floor }) => on.includes(floor)).slice(0, SET.most);
  if (pieces.length < SET.least) return undefined;
  return { kind: SET_KINDS[0], round, pieces };
}

/** How the set is told, counted and placed: "Six gold candlesticks, all over the sixth floor." For the briefing (the taverns' builder). */
export function setWords({ pieces }: Pick<PlanSet, 'pieces'>, floorName: (floor: number) => string): string {
  const floors = [...new Set(pieces.map(({ floor }) => floor))].sort((a, b) => b - a);
  const counted = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'][pieces.length] ?? String(pieces.length);
  const where = floors.length === 1 ? `the ${floorName(floors[0])}` : `the ${floorName(floors[0])} and the ${floorName(floors[1])}`;
  return `${counted} gold candlesticks, all over ${where}.`;
}

/** What is said as a piece is taken: "Two of six." */
export function setTakenWords(taken: number, all: number): string {
  const said = ['none', 'one', 'two', 'three', 'four', 'five', 'six'];
  const of = said[all] ?? String(all);
  return taken === all ? `That’s all ${of}.` : `${(said[taken] ?? String(taken)).replace(/^./, (letter) => letter.toUpperCase())} of ${of}.`;
}
