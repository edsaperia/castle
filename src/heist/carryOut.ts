// The end that goes on a little (#560): a great prize that jingles is walked out by whoever has it, out from under those who
// sleep by it and on past the next of them, some ten to twenty seconds, before the crew are seen to get away. A stranger had
// the bell, and then everything was done for them. A beat of the kind `out`, put after the prize's own once that is done.
import type { DressedCastle } from '../castle/dressCastle';
import { metres } from '../scale';
import type { ThingKind } from '../play/carry';
import { linesAlong, type Guide } from './guide';
import { HEIST } from './measures';
import type { Beat, Plan } from './plan';
import { springerOf } from './rounds';
import { routeTo } from './route';
import { thingName } from './beats/pickUp';

/** What jingles, where it hung from a hook over somebody asleep. */
export const doesJingle = (kind: ThingKind | undefined, { crown }: Pick<DressedCastle, 'crown'>): boolean => crown[3] !== undefined && (kind === 'Jewelled bell' || kind === 'Crown');

/** As they are out with it: whether it rang on the way, and by what it would have been heard. */
export const outWords = (kind: ThingKind, hasRung: boolean): string => (hasRung ? 'And out. We are nearly sure nobody noticed.' : kind === 'Crown' ? 'And out, without a clink.' : 'And out, without a ring.');
/** It is at least so long; and it goes on by the next who sleeps so near the way, on its own floor, if that is no longer than this. */
const LONG = { least: metres(16), most: metres(34), near: metres(8), beyond: metres(3) } as const;
const NO_END: ReadonlySet<string> = new Set(['stairTower', 'straightStair', 'stairwell', 'bridge']);

/** The plan with that beat after its last, from `at`, a place of the graph; as it was, where there is no such way. */
export function withCarriedOut(plan: Plan, guide: Guide, at: number | undefined, sleepers: DressedCastle['sleepers']['asleep']): Plan {
  const { graph, storeys } = guide;
  const last = plan.beats.at(-1);
  if (!last?.item || at === undefined) return plan;
  const who = last.who === plan.friend ? springerOf(plan) : last.who;
  const way = (plan.waysOut ?? []).filter((one) => one.who === who).at(-1);
  // Behind a table one stands in a place that no way leads from: then from where their own way in came to.
  const whole = way && (routeTo(graph, at, [way.route.path.at(-1)!]) ?? routeTo(graph, last.route.path.at(-1)!, [way.route.path.at(-1)!]));
  if (!whole) return plan;
  const kindOf = new Map(storeys.plan.rooms.map(({ id, kind }) => [id, kind]));
  const floorOf = new Map(storeys.plan.rooms.map(({ id, floor }) => [id, floor]));
  const { path } = whole;
  const along = path.reduce<number[]>((all, id, i) => [...all, i ? all[i - 1] + Math.hypot(graph.x[id] - graph.x[path[i - 1]], graph.y[id] - graph.y[path[i - 1]]) : 0], []);
  const isBy = (i: number) => graph.room[path[i]] !== last.where.room && sleepers.some(({ room, at: [x, y] }) => room !== last.where.room && floorOf.get(room) === graph.floor[path[i]] && Math.hypot(graph.x[path[i]] - x, graph.y[path[i]] - y) < LONG.near);
  const past = path.findIndex((_, i) => along[i] < LONG.most && isBy(i));
  const least = Math.max(LONG.least, past < 0 ? 0 : along[past] + LONG.beyond);
  // Into the first room after that: stepping into it, one is out with it.
  const end = path.findIndex((id, i) => i > 0 && along[i] >= least && graph.kind[id] === 'cell' && graph.room[id] !== undefined && graph.room[id] !== last.where.room && !NO_END.has(kindOf.get(graph.room[id]!) ?? '') && !path.slice(0, i).some((one, k) => along[k] < least - metres(2) && graph.room[one] === graph.room[id]));
  if (end < 0) return plan;
  const room = graph.room[path[end]]!;
  const own = path.slice(0, end + 1);
  const through = [...new Set(own.flatMap((id) => (graph.room[id] && graph.room[id] !== room ? [graph.room[id]!] : [])))].slice(1);
  const route = { path: own, length: along[end], through };
  const words = `Out with the ${thingName(last.item.kind)}.`;
  const beat: Beat = {
    kind: 'out', who: last.who, ...(last.round !== undefined && { round: last.round }), where: { room, floor: graph.floor[path[end]] }, hour: last.hour, route,
    target: Math.round(route.length / HEIST.pace + HEIST.allowance.out), needs: [], leaves: [], slower: {}, words,
    stages: linesAlong(guide, route, 'and away').map((one) => ({ room: one.room, words: one.words })), named: { rooms: [], landmark: '' },
  };
  return { ...plan, beats: [...plan.beats, beat] };
}
