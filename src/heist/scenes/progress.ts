// How far a heist has got, for the plan on the tavern's table between two scenes: who is where, who is next, and what came of
// the last scene that is told now. What lies on the plan and what is told of the next scene is ../telling/board.ts. Plain
// data, on the blueprint's sheet.
import type { NavGraph } from '../../guards/navigation';
import type { CrewName } from '../ask';
import { crewAfter, type Beat, type Plan } from '../plan';
import { floorAt, type OnBoard } from '../telling/board';
import { fromTheSide, onSheet, type OnSheet, type SideStroke } from '../telling/strokes';

type Spot = { readonly x: number; readonly y: number; readonly z: number };
/** Somebody whom a guard has led off: where they were caught, and the cell they are in. */
export interface Caught { readonly who: CrewName; readonly at: OnBoard; readonly to: OnBoard; readonly isNew: boolean }

/** Where it did not go by the plan: the line that was, which is rubbed out, and the one in its place, on one floor: the way that was walked, or in the middle of a scene that of whoever comes instead. */
export interface Bend { readonly floor: number; readonly was: { readonly who: CrewName; readonly line: readonly OnSheet[] }; readonly now: { readonly who: CrewName; readonly line: readonly OnSheet[] }; /** In the middle of a scene. */ readonly isMidway?: boolean }

/** One of an offer's two ways, from the side. */
export type OfferWay = readonly SideStroke[];

export interface Progress {
  /** Who is next, and where they are. */
  readonly next?: OnBoard & { readonly who: CrewName };
  /** A carved pawn for each of the crew who is still in the castle, where they are; at the end of a heist, `goes` is to which side it leaves the sheet. */
  readonly pawns: readonly (OnBoard & { readonly who: CrewName; readonly goes?: 'left' | 'right'; /** Where they were, and go from, if they begin elsewhere. */ readonly from?: OnBoard })[];
  /** What the last scene has made so for another is told now, and what of it: by the tokens' names. */
  readonly isGiving: boolean;
  /** Whose pawn is put on the plan now, for the first time: a friend just sprung. */
  readonly sprung?: CrewName;
  readonly caught?: Caught;
  readonly bend?: Bend;
  /** Between two rounds: the way out from where they are, and the way further in, which is called *Go deeper* or *Try the vault*. */
  readonly offer?: { readonly who: CrewName; readonly out: OfferWay; readonly deeper: OfferWay; readonly title: string };
  /** How many beats are done, and whether the last scene's end is told now. */
  readonly done: number;
  readonly isSeen: boolean;
}

/** What is told at a change beside the scenes themselves: `isSeen` where the last scene's end has been told already, and who has been led off. */
export interface Besides { readonly isSeen?: boolean; readonly caught?: { readonly who: CrewName; readonly at: Spot; readonly to: Spot; readonly isNew: boolean }; readonly bend?: Bend }

/** The beats just done, by whoever has just played: all since the last change, for one goes on to a second beat with none between. */
export function justDone(beats: readonly Beat[], done: number): Beat[] {
  const last = beats[done - 1];
  let first = done;
  while (first > 0 && beats[first - 1].who === last.who && beats[first - 1].round === last.round) first--;
  return beats.slice(first, done);
}

export const onBoard = ({ x, y, z }: Spot): OnBoard => ({ at: onSheet(x, -z), floor: floorAt(y) });

/** `done` is the number of beats done; `ended`, that nobody is next, and which beat the plan was blown on, if it was. `spotOf` is where each of the crew stands, in the drawing's coordinates. */
export function progressOf(plan: Plan, done: number, spotOf: (who: CrewName) => Spot | undefined, middle: number, ended?: { readonly blownOn?: number }, { isSeen = false, caught, bend }: Besides = {}): Progress {
  const next = ended ? undefined : plan.beats[done];
  const at = next && spotOf(next.who);
  const fresh = ended || isSeen || !done ? [] : justDone(plan.beats, done);
  const sprung = fresh.find(({ friend }) => friend)?.friend?.who;
  const led = caught && { ...caught, at: onBoard(caught.at), to: onBoard(caught.to) };
  const pawns = crewAfter(plan, done, ended?.blownOn).flatMap((who): Progress['pawns'][number][] => {
    if (led?.who === who) return [{ who, ...led.to }];
    const spot = spotOf(who);
    if (!spot) return [];
    const own = onBoard(spot);
    // Off the sheet by the side they are nearest to.
    return [{ who, ...own, ...(ended && { goes: own.at[0] < middle ? 'left' as const : 'right' as const }) }];
  });
  return {
    pawns, done, isSeen, isGiving: fresh.some(({ links }) => links?.length),
    ...(sprung && { sprung }), ...(led && { caught: led }), ...(bend && !ended && { bend }), ...(at && { next: { who: next.who, ...onBoard(at) } }),
  };
}

/** A way of an offer, from the side. */
export const offerWay = (path: readonly number[], graph: Pick<NavGraph, 'x' | 'y' | 'floor'>): OfferWay => fromTheSide(path, graph);

/** How far from the plan's line a way has to go, in grid units, for another line to be drawn: 6 m. */
const APART = 3;
/** Where a way that was walked first goes another way than the plan's, if it does. */
export function leavesFrom(walked: readonly Spot[], planned: readonly OnSheet[]): Spot | undefined {
  return walked.find(({ x, z }) => {
    const [u, v] = onSheet(x, -z);
    return planned.every(([a, b]) => Math.hypot(a - u, b - v) > APART);
  });
}
