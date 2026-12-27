// How far a heist has got, for the plan on the tavern's table between two scenes: the ways walked, what was taken and
// where, who is next and where they are, and every scene there is, done or to come. Plain data, on the blueprint's sheet.
import type { Blueprint } from '../../castle/blueprint';
import type { NavGraph } from '../../guards/navigation';
import type { ThingKind } from '../../play/carry';
import type { CrewName } from '../ask';
import { crewAfter, type Plan } from '../plan';

/** A place on a blueprint's sheet, whose gate is at its foot: the plan's x and y turned by an eighth. */
export type OnSheet = readonly [u: number, v: number];
export const onSheet = (x: number, y: number): OnSheet => [(x - y) * Math.SQRT1_2, (x + y) * Math.SQRT1_2];

/** The way of one scene, with what was taken at its end. */
export interface Way { readonly who: CrewName; readonly line: readonly OnSheet[]; readonly thing?: ThingKind; readonly isCrown: boolean }
/** One scene in the row of them all. */
export interface Mark { readonly who: CrewName; readonly round: number; readonly state: 'done' | 'now' | 'next' | 'to come'; readonly isCrown: boolean }

export interface Progress {
  /** The scenes done, in order; the last is the one just played. */
  readonly ways: readonly Way[];
  readonly marks: readonly Mark[];
  /** Who is next, where they are on the sheet, and the first of their way. */
  readonly next?: { readonly who: CrewName; readonly at: OnSheet; readonly floor: number };
  /** A carved pawn for each of the crew who is still in the castle, where they are; at the end of a heist, `goes` is where it leaves the sheet. */
  readonly pawns: readonly { readonly who: CrewName; readonly at: OnSheet; readonly goes?: OnSheet }[];
  /** Whoever has joined the crew in the scene just played: their pawn is put on the plan for the first time. */
  readonly joins?: CrewName;
  /** Between two rounds: the way out from where they are, and the way further in. */
  readonly offer?: { readonly who: CrewName; readonly out: readonly OnSheet[]; readonly deeper: readonly OnSheet[] };
  /** How far across the castle is, to draw things by. */
  readonly extent: Blueprint['extent'];
}

/** `done` is the number of beats done; `ended`, that nobody is next, and which beat the plan was blown on, if it was. `spots` is where each of the crew stands, in the drawing's coordinates. */
export function progressOf(plan: Plan, done: number, graph: Pick<NavGraph, 'x' | 'y'>, spotOf: (who: CrewName) => { x: number; y: number; z: number } | undefined, extent: Blueprint['extent'], ended?: { readonly blownOn?: number }): Progress {
  const ways = plan.beats.slice(0, done).filter((_, i) => i !== ended?.blownOn).map(({ who, route, item }): Way => ({
    who,
    line: [...route.path.map((id) => onSheet(graph.x[id], graph.y[id])), ...(item ? [onSheet(item.at.x, -item.at.z)] : [])],
    ...(item ? { thing: item.kind } : {}),
    isCrown: item?.kind === 'Crown',
  }));
  const next = ended ? undefined : plan.beats[done];
  const at = next && spotOf(next.who);
  const [middle, half] = [[(extent.left + extent.right) / 2, (extent.low + extent.top) / 2], Math.max(extent.right - extent.left, extent.top - extent.low) / 2];
  const pawns = crewAfter(plan, done, ended?.blownOn).flatMap((who) => {
    const spot = spotOf(who);
    if (!spot) return [];
    const place = onSheet(spot.x, -spot.z);
    if (!ended) return [{ who, at: place }];
    // Off the sheet by the side they are nearest to, and the mouse always by the gate, which is at its foot.
    const [du, dv] = who === 'mouse' ? [0.05, -1] : [place[0] - middle[0], place[1] - middle[1]];
    const far = (half * 1.7) / (Math.hypot(du, dv) || 1);
    return [{ who, at: place, goes: [middle[0] + du * far, middle[1] + dv * far] as const }];
  });
  return {
    ways, extent, pawns,
    ...(!ended && plan.beats[done - 1]?.friend ? { joins: plan.beats[done - 1].friend!.who } : {}),
    // Getting out is no scene of the plan's, though its way is inked in.
    marks: plan.beats.flatMap(({ kind, who, round = 1, item }, i): Mark[] => (kind === 'out' ? [] : [{
      who, round, isCrown: item?.kind === 'Crown',
      state: i === ended?.blownOn ? 'to come' : i < done - 1 ? 'done' : i === done - 1 ? 'now' : i === done && !ended ? 'next' : 'to come',
    }])),
    ...(at ? { next: { who: next.who, at: onSheet(at.x, -at.z), floor: Math.floor(at.y / 2 + 0.2) + 1 } } : {}),
  };
}

/** The first part of a line, `share` of its length. */
export function partOf(line: readonly OnSheet[], share: number): OnSheet[] {
  if (line.length < 2 || share >= 1) return [...line];
  const lengths = line.slice(1).map(([u, v], i) => Math.hypot(u - line[i][0], v - line[i][1]));
  let left = lengths.reduce((sum, one) => sum + one, 0) * Math.max(0, share);
  const part: OnSheet[] = [line[0]];
  for (let i = 0; i < lengths.length && left > 0; i++) {
    const k = lengths[i] ? Math.min(1, left / lengths[i]) : 1;
    part.push([line[i][0] + (line[i + 1][0] - line[i][0]) * k, line[i][1] + (line[i + 1][1] - line[i][1]) * k]);
    left -= lengths[i];
  }
  return part;
}
