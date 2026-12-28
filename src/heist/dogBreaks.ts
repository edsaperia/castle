// Dog sent to break open a way that another of the crew then comes by (#94, #273: "dog makes paths with strength"), as Mouse
// is sent to a barred door: up to a doorway on that other's way, on the side they come to it from, through it by her ram
// (`src/minigames/ram/`), and on. Where she can be sent, her scene there, and what is said of it. Plain data: `links.ts`
// chooses between this and the other ways of opening a door for somebody, and puts the scene in the plan.
import type { DressedCastle } from '../castle/dressCastle';
import { pathLength, type NavGraph } from '../guards/navigation';
import { RAM } from '../minigames/ram/measures';
import { ramOnTheWay, type LaidRam } from '../minigames/ram/onPage';
import { TASKS } from '../minigames/ram/words';
import type { Round } from '../minigames/frame';
import type { Level } from '../player/level';
import { metres } from '../scale';
import { doer, doing, everyForm, our, spokenOf } from './crewNames';
import { isGathered } from './goingOn';
import type { Beat, Plan, PlanRoute } from './plan';
import { routeTo } from './route';

/**
 * She walks no further than 90 m to it, as anybody sent to a link's door does. From further off, up to 180 m, her scene begins
 * on the way, no further from its end than 40 m. The other's way is reckoned so many seconds longer without her. They come to
 * it within 40 m of where their scene begins, so as to see what was done for them: a stranger who came to one three floors on
 * called it a broken promise.
 */
export const BREAK = { walks: metres(90), farthest: metres(180), longest: metres(40), soon: metres(40), slower: 30, tries: 5 } as const;
const STAIRS: ReadonlySet<string> = new Set(['stairTower', 'straightStair', 'stairwell']);

export interface Break {
  readonly laid: LaidRam;
  /** From where she is, or from nearer where that is far, up to the doorway and through it, to the first place beyond. */
  readonly route: PlanRoute;
  /** The beat of whoever comes after, which hers goes just before; the rooms before and beyond the doorway. */
  readonly need: number;
  readonly from: string;
  readonly to: string;
}

/** Where she is before a beat: where her last one left her, or where she came in; nowhere if she has yet to come in. */
function whereSheIs({ beats, starts }: Plan, at: number): number | undefined {
  const first = beats.findIndex(({ who }) => who === 'dachshund');
  if (first >= at && beats[first].comesIn) return undefined;
  const last = beats.slice(0, at).filter(({ who }) => who === 'dachshund').at(-1);
  return last ? last.route.path.at(-1) : starts?.find(({ who }) => who === 'dachshund')?.node;
}

const routeOf = (graph: NavGraph, path: number[]): PlanRoute => {
  const rooms = path.reduce<string[]>((all, id) => (graph.room[id] && all.at(-1) !== graph.room[id] ? [...all, graph.room[id]] : all), []);
  return { path, length: pathLength(graph, path), through: rooms.slice(1, -1) };
};

/** The end of a long way, from somewhere that somebody has walked before: in a round after the first a scene may begin so (`checkPlan.ts`). */
function fromFurtherOn(graph: NavGraph, { path }: PlanRoute, walked: ReadonlySet<number>): PlanRoute | undefined {
  // Not in the doorway, nor beyond it.
  const from = path.findIndex((id, i) => i < path.length - 2 && walked.has(id) && graph.kind[id] === 'cell' && !Number.isNaN(graph.height[id]) && pathLength(graph, path.slice(i)) <= BREAK.longest);
  return from < 0 ? undefined : routeOf(graph, path.slice(from));
}

/** Whether a scene begun further on would leave out a place that she is to pass on a later way of hers, such as the castle's great stair. */
const isLost = ({ places }: Plan, graph: NavGraph, need: number, whole: PlanRoute, route: PlanRoute): boolean => (places ?? []).some(({ room, by }) => by.some(({ who, beat, endsThere }) => who === 'dachshund' && !endsThere && beat >= need)
  && [whole, route].map(({ path }) => path.some((id) => graph.room[id] === room)).join() === 'true,false');

/**
 * The nearest doorway to her that another of the crew goes through in a later scene, that nobody has gone through before,
 * and that has a place for her ram; but none of the ways that are in `not`. It stops as it looks.
 */
export function* findBreak(plan: Plan, graph: NavGraph, dressed: DressedCastle, level: Level, not: ReadonlySet<number> = new Set()): Generator<void, Break | undefined> {
  if (!plan.crew.includes('dachshund')) return undefined;
  const barred = (way: number) => plan.doors?.some(({ at: [x, y, z] }) => Math.hypot(graph.x[way] - x, graph.y[way] - y) < 0.01 && Math.abs((graph.floor[way] - 1) * 2 - z) < 1) ?? false;
  const found: (Omit<Break, 'laid'> & { way: number; round: number; far: number })[] = [];
  const gone = new Set<number>();
  for (const [need, beat] of plan.beats.entries()) {
    const { path } = beat.route;
    const here = whereSheIs(plan, need);
    const isLater = (beat.round ?? 1) > 1;
    // Nor before the first beat of a round, which goes on from where the last one ended.
    if (need > 0 && here !== undefined && beat.who !== 'dachshund' && beat.kind !== 'out' && !isGathered(plan, need)) for (let k = 1; k < path.length - 1; k++) {
      // The wall that is hers to break on her own way (walledUp.ts) is no doorway to be sent to.
      const [near, way, beyond] = [path[k - 1], path[k], path[k + 1]];
      const [from, to] = [graph.room[near], graph.room[beyond]];
      if (graph.kind[way] !== 'way' || way === graph.walled || not.has(way) || gone.has(way) || barred(way) || pathLength(graph, path.slice(0, k + 1)) > BREAK.soon || !from || !to || from === to || STAIRS.has(graph.roomKind[near]) || STAIRS.has(graph.roomKind[beyond])) continue;
      const upTo = routeTo(graph, here, [near], new Set([way]), true);
      if (!upTo || upTo.length > BREAK.farthest) continue;
      const whole = [...upTo.path, way, beyond];
      const all = routeOf(graph, whole);
      const route = all.length <= BREAK.walks ? all : isLater && plan.beats[need - 1].who !== 'dachshund' ? fromFurtherOn(graph, all, gone) : undefined;
      if (route && (route === all || !isLost(plan, graph, need, all, route))) found.push({ way, from, to, need, round: beat.round ?? 1, far: all.length, route });
    }
    for (const id of path) gone.add(id);
    yield;
  }
  for (const { way, round, far: _, ...one } of found.sort((a, b) => a.far - b.far)) {
    const laid = yield* ramOnTheWay(dressed, level, Math.min(3, Math.max(1, round)) as Round, plan.seed * 31 + one.need, one.from, { to: one.to });
    // Between the two rooms there may be another doorway, which is not the one on the way.
    if (laid && Math.hypot(laid.place.at.x - graph.x[way], laid.place.at.z + graph.y[way]) < 0.05) return { ...one, laid };
  }
  return undefined;
}

/** What she does, for a goal: "breaks through a wall, so that our mouse can come through". */
export const breakDoes = (forWho: Beat['who'], shut: LaidRam['shut']): string => `${shut === 'stones' ? 'breaks through a wall' : 'shoulders a door open'}, so that ${doer(forWho)} can come through`;
/** The link in one short sentence: "The dog breaks through a wall, so that I can come through." */
export const breakWords = (forWho: Beat['who'], shut: LaidRam['shut'], turn = 0): string => spokenOf(`${doing('dachshund', breakDoes(forWho, shut))}.`, turn);
/** What her scene is for, under the way's own line all along it. */
export const breakGoal = (forWho: Beat['who']): string => `To break a way open for ${forWho === 'fox' ? 'me' : our(forWho)}`;
/** Said to whoever comes to it after her. */
export const BEEN_HERE = 'The dog has been here.';
/** Every line of these, for whoever records them. */
export const everyBreakLine = (): string[] => [...(['fox', 'mouse', 'bat'] as const).flatMap((who) => (['stones', 'door'] as const).flatMap((shut) => everyForm(`${doing('dachshund', breakDoes(who, shut))}.`))), BEEN_HERE];

/** The ram as her scene has it. */
export const gameOf = ({ laid, from }: Break): NonNullable<Beat['game']> => ({ name: 'ram', round: laid.round, seed: laid.seed, room: from, laid, isRough: true });
export const parOf = ({ laid }: Break): number => RAM[laid.round].par;
export const taskOf = ({ laid }: Break): string => TASKS[laid.shut];
