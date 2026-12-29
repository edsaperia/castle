// How far a heist has got, for the plan on the tavern's table between two scenes: the ways walked, what was taken and
// where, who is next and where they are, and every scene there is, done or to come. Plain data, on the blueprint's sheet.
import type { Blueprint } from '../../castle/blueprint';
import type { NavGraph } from '../../guards/navigation';
import { isGreatPrize, type ThingKind } from '../../play/carry';
import type { CrewName } from '../ask';
import { crewAfter, type Beat, type Plan, type PlanLink } from '../plan';

/** A place on a blueprint's sheet, whose gate is at its foot: the plan's x and y turned by an eighth. */
export type OnSheet = readonly [u: number, v: number];
export const onSheet = (x: number, y: number): OnSheet => [(x - y) * Math.SQRT1_2, (x + y) * Math.SQRT1_2];

/** The way of one scene, with what was taken at its end. */
export interface Way { readonly who: CrewName; readonly line: readonly OnSheet[]; readonly thing?: ThingKind; readonly isPrize: boolean }
/** One scene in the row of them all. */
export interface Mark { readonly who: CrewName; readonly round: number; readonly state: 'done' | 'now' | 'next' | 'to come'; readonly isPrize: boolean; /** And whether that is the crown. */ readonly isCrown: boolean }

/** What one of them has made so for another: `isNew` where it is told now, at the first change since. */
export interface Link { readonly kind: PlanLink['kind']; readonly from: CrewName; readonly to: CrewName; readonly at: OnSheet; /** The other end of a rope that is pulled tight. */ readonly till?: OnSheet; readonly floor: number; readonly words: string; readonly isNew: boolean }
/** Somebody whom a guard has led off: where they were caught, and the cell they are in. */
export interface Caught { readonly who: CrewName; readonly at: OnSheet; readonly to: OnSheet; readonly isNew: boolean }

/** Where it did not go by the plan: the line that was, which is rubbed out; and in the middle of a scene the one drawn in its place, by whoever comes instead. After a scene that is the way that was walked, the last of `ways`. */
export interface Bend { readonly was: { readonly who: CrewName; readonly line: readonly OnSheet[] }; readonly now?: { readonly who: CrewName; readonly line: readonly OnSheet[] } }

export interface Progress {
  /** The scenes done, in order; the last is the one just played. */
  readonly ways: readonly Way[];
  readonly marks: readonly Mark[];
  /** Who is next, where they are on the sheet, and the first of their way. */
  readonly next?: { readonly who: CrewName; readonly at: OnSheet; readonly floor: number };
  /** A carved pawn for each of the crew who is still in the castle, where they are; at the end of a heist, `goes` is where it leaves the sheet. */
  readonly pawns: readonly { readonly who: CrewName; readonly at: OnSheet; readonly goes?: OnSheet }[];
  readonly links: readonly Link[];
  /** Whose pawn is put on the plan now, for the first time: a friend just sprung. */
  readonly sprung?: CrewName;
  readonly caught?: Caught;
  readonly bend?: Bend;
  /** Between two rounds: the way out from where they are, and the way further in. */
  readonly offer?: { readonly who: CrewName; readonly out: readonly OnSheet[]; readonly deeper: readonly OnSheet[]; /** What going on is called: *Go deeper*, or *Try the vault*. */ readonly title: string };
  /** How far across the castle is, to draw things by. */
  readonly extent: Blueprint['extent'];
}

/** What is told at a change beside the scenes themselves: `isSeen` where the last scene's end has been told already, and who has been led off. */
export interface Besides { readonly isSeen?: boolean; readonly caught?: { readonly who: CrewName; readonly at: { x: number; z: number }; readonly to: { x: number; z: number }; readonly isNew: boolean }; /** The way that was walked in the last scene, where it was not the plan's. */ readonly walked?: readonly { x: number; z: number }[] }

/** The beats just done, by whoever has just played: all since the last change, for one goes on to a second beat with none between. */
export function justDone(beats: readonly Beat[], done: number): Beat[] {
  const last = beats[done - 1];
  let first = done;
  while (first > 0 && beats[first - 1].who === last.who && beats[first - 1].round === last.round) first--;
  return beats.slice(first, done);
}

const floorOf = (y: number) => Math.floor(y / 2 + 0.2) + 1;

/** Those of them that the plan has up its side: a large heist has too many to be read on a phone (#425), so the round that is played, and what it is all for. */
export function marksShown(marks: readonly Mark[]): readonly Mark[] {
  const round = (marks.find(({ state }) => state === 'now') ?? marks.find(({ state }) => state === 'next') ?? marks.filter(({ state }) => state === 'done').at(-1) ?? marks[0])?.round;
  return marks.filter((one) => one.round === round || one.isPrize);
}

/** `done` is the number of beats done; `ended`, that nobody is next, and which beat the plan was blown on, if it was. `spots` is where each of the crew stands, in the drawing's coordinates. */
export function progressOf(plan: Plan, done: number, graph: Pick<NavGraph, 'x' | 'y'>, spotOf: (who: CrewName) => { x: number; y: number; z: number } | undefined, extent: Blueprint['extent'], ended?: { readonly blownOn?: number }, { isSeen = false, caught, walked }: Besides = {}): Progress {
  const ways = plan.beats.slice(0, done).filter((_, i) => i !== ended?.blownOn).map(({ who, route, item }): Way => ({
    who,
    line: [...route.path.map((id) => onSheet(graph.x[id], graph.y[id])), ...(item ? [onSheet(item.at.x, -item.at.z)] : [])],
    ...(item ? { thing: item.kind } : {}),
    isPrize: item !== undefined && isGreatPrize(item.kind),
  }));
  const last = ways.at(-1);
  const bend: Bend | undefined = walked && last && !isSeen && !ended ? { was: { who: last.who, line: last.line } } : undefined;
  if (bend) ways[ways.length - 1] = { ...last!, line: [...walked!.map(({ x, z }) => onSheet(x, -z)), ...(last!.thing ? [last!.line.at(-1)!] : [])] };
  const next = ended ? undefined : plan.beats[done];
  const at = next && spotOf(next.who);
  const [middle, half] = [[(extent.left + extent.right) / 2, (extent.low + extent.top) / 2], Math.max(extent.right - extent.left, extent.top - extent.low) / 2];
  const fresh = ended || isSeen ? [] : justDone(plan.beats, done);
  const links = plan.beats.slice(0, done).flatMap((beat, i) => (i === ended?.blownOn ? [] : beat.links ?? []).filter(({ kind, beat: needs }) => kind !== 'key' || (needs >= done && !ended)).map(({ kind, for: to, at: { x, y, z }, till, words }): Link => ({
    kind, to, words, from: beat.who, at: onSheet(x, -z), floor: floorOf(y), isNew: fresh.includes(beat), ...(till && { till: onSheet(till.x, -till.z) }),
  })));
  const sprung = fresh.find(({ friend }) => friend)?.friend?.who;
  const led = caught && { ...caught, at: onSheet(caught.at.x, -caught.at.z), to: onSheet(caught.to.x, -caught.to.z) };
  const pawns = crewAfter(plan, done, ended?.blownOn).flatMap((who) => {
    if (led?.who === who) return [{ who, at: led.to }];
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
    ways, extent, pawns, links,
    ...(sprung && { sprung }), ...(led && { caught: led }), ...(bend && { bend }),
    // Getting out is no scene of the plan's, though its way is inked in.
    marks: plan.beats.flatMap(({ kind, who, round = 1, item }, i): Mark[] => (kind === 'out' ? [] : [{
      who, round, isPrize: item !== undefined && isGreatPrize(item.kind), isCrown: item?.kind === 'Crown',
      state: i === ended?.blownOn ? 'to come' : i < done - 1 ? 'done' : i === done - 1 ? 'now' : i === done && !ended ? 'next' : 'to come',
    }])),
    ...(at ? { next: { who: next.who, at: onSheet(at.x, -at.z), floor: floorOf(at.y) } } : {}),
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

/** How far from the plan's line a way has to go, in grid units, for another line to be drawn: 6 m. */
const APART = 3;
/** Whether a way that was walked is another than the plan's. */
export function isAnother(walked: readonly { x: number; z: number }[], planned: readonly OnSheet[]): boolean {
  return walked.some(({ x, z }) => {
    const [u, v] = onSheet(x, -z);
    return planned.every(([a, b]) => Math.hypot(a - u, b - v) > APART);
  });
}
