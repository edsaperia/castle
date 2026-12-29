// Where a scene leaves out the first of its walk (#414): what would be back the way that somebody else has just come, and what
// has nothing on it for more than a minute even so (emptyWalks.ts, dozing.ts). The picture changes there anyway, from one of
// the crew to another, so it goes to where the walk begins to be worth it, and the pawn walks the rest on the plan. Plain data.
import type { DressedCastle } from '../castle/dressCastle';
import { pathLength, type NavGraph } from '../guards/navigation';
import type { Level } from '../player/level';
import { metres } from '../scale';
import { placesToDoze, sleepersOf, withDozers } from './dozing';
import { EMPTY, thingsAlong } from './emptyWalks';
import type { Guide } from './guide';
import { toldAnew } from './leftOut';
import { LINK_KINDS, throughOf } from './links';
import { HEIST } from './measures';
import type { Beat, Plan, PlanDozer } from './plan';

export const CUT = {
  /** Back the way another came, a scene begins so far before that is over, 6 m, to find one's feet; and so much is to be spared, 12 m. */
  leadIn: metres(6), worthIt: metres(12),
  /** So much of a way back may be beside what the other walked, and it is the same way still. */
  same: 0.75,
  /** Nobody is put down so near to the end of their walk, or to the first thing on it. */
  least: metres(12), short: metres(5),
} as const;

/** How far along its path a way goes back the way the one before came: the last place of that, or 0. */
export function backAlong(graph: NavGraph, path: readonly number[], before: readonly number[]): number {
  const steps = new Set(before.slice(1).map((id, k) => `${id} ${before[k]}`));
  let [last, all, back] = [0, 0, 0];
  for (let k = 1; k < path.length; k++) {
    const long = Math.hypot(graph.x[path[k]] - graph.x[path[k - 1]], graph.y[path[k]] - graph.y[path[k - 1]]);
    all += long;
    if (!steps.has(`${path[k - 1]} ${path[k]}`)) continue;
    back += long;
    if (back >= all * CUT.same) last = k;
  }
  return last;
}

/** Where beat `i` may begin further on, no further than `most` along its path: on a floor, in a room, with nothing left out; or 0. */
function beginBy(plan: Plan, graph: NavGraph, i: number, most: number, jail: string | undefined): number {
  const { route: { path } } = plan.beats[i];
  const first = thingsAlong(plan, graph, i, jail, []).findIndex((is, k) => is && k > 0);
  const left = (from: number, to = path.length - 1) => pathLength(graph, path.slice(from, to + 1));
  let at = Math.min(most, path.length - 1);
  while (at > 0 && (left(at) < CUT.least || (first >= 0 && (at >= first || left(at, first) < CUT.short)) || graph.kind[path[at]] !== 'cell' || !graph.room[path[at]] || Number.isNaN(graph.height[path[at]]))) at--;
  return pathLength(graph, path.slice(0, at + 1)) >= CUT.worthIt ? at : 0;
}

/** Whether a scene is one that can begin further on: after somebody else's, and with nothing that happens as it begins. */
function canCut({ beats, keys }: Plan, i: number): boolean {
  const { who, kind, route, hand } = beats[i];
  return i > 0 && beats[i - 1].who !== who && kind !== 'out' && !route.stretches && hand === undefined && !LINK_KINDS.has(kind) && !keys?.some(({ hands }) => hands.some(({ beat }) => beat === i));
}

function begunAt(plan: Plan, guide: Guide, i: number, at: number): Plan {
  const { graph } = guide;
  const was = plan.beats[i];
  const path = was.route.path.slice(at);
  const spared = pathLength(graph, was.route.path.slice(0, at + 1));
  const beat: Beat = { ...was, isCut: true, route: { path, length: was.route.length - spared, through: throughOf(graph, path) }, target: Math.max(1, Math.round(was.target - spared / HEIST.pace)) };
  return { ...plan, beats: plan.beats.map((one, k) => (k === i ? toldAnew(guide, was, beat) : one)) };
}

/** No scene goes back the way that the one before it came. */
export function withoutGoingBack(plan: Plan, guide: Guide, jail?: string): Plan {
  const { graph } = guide;
  for (let i = 1; i < plan.beats.length; i++) {
    if (!canCut(plan, i)) continue;
    const { path } = plan.beats[i].route;
    const back = backAlong(graph, path, plan.beats[i - 1].route.path);
    let most = back;
    while (most > 0 && pathLength(graph, path.slice(most, back + 1)) < CUT.leadIn) most--;
    const at = beginBy(plan, graph, i, most, jail);
    if (at > 0) plan = begunAt(plan, guide, i, at);
  }
  return plan;
}

/** Nor begins with more than a minute of nothing, but for who might be asleep there. */
export function withoutEmptyStart(plan: Plan, guide: Guide, dressed: DressedCastle, asleep: readonly PlanDozer[]): Plan {
  const { graph } = guide;
  const jail = dressed.dungeon?.places.room;
  for (let i = 1; i < plan.beats.length; i++) {
    if (!canCut(plan, i)) continue;
    const { route: { path }, round = 1 } = plan.beats[i];
    const things = thingsAlong(plan, graph, i, jail, [...sleepersOf(dressed), ...asleep.filter((one) => one.round <= round)]);
    const found = things.findIndex((is, k) => is && k > 0);
    const first = found < 0 ? path.length - 1 : found;
    const seconds = (from: number) => pathLength(graph, path.slice(from, first + 1)) / EMPTY.pace;
    if (seconds(0) <= EMPTY.most) continue;
    // From the first place that is near enough, and on to one where they can stand.
    for (let most = path.findIndex((_, k) => seconds(k) <= EMPTY.most); most < first; most++) {
      const at = beginBy(plan, graph, i, most, jail);
      if (at === 0 || seconds(at) > EMPTY.most) continue;
      plan = begunAt(plan, guide, i, at);
      break;
    }
  }
  return plan;
}

/**
 * A plan whose walks begin where they are worth it, and with the few guards who have nodded off by them. A walk is cut only
 * where nobody could have: not for want of more of them. `isBegun` is once somebody has set out, when its scenes stay as they are.
 */
export function minuteByMinute(plan: Plan, guide: Guide, dressed: DressedCastle, level: Pick<Level, 'nearest' | 'surfaceBelow' | 'cast'>, isBegun = false): Plan {
  const { graph } = guide;
  if (!isBegun) {
    plan = withoutGoingBack(plan, guide, dressed.dungeon?.places.room);
    plan = withoutEmptyStart(plan, guide, dressed, placesToDoze(plan, graph, dressed, level));
  }
  return withDozers(plan, graph, dressed, level);
}
