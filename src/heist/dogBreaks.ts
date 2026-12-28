// Dog sent to break open a way that another of the crew then comes by (#94, #273: "dog makes paths with strength"), as Mouse
// is sent to a barred door: up to a doorway on that other's way, on the side they come to it from, through it by her ram
// (`src/minigames/ram/`), and on. Where she can be sent, her scene there, and what is said of it. Plain data: `links.ts`
// chooses between this and the other ways of opening a door for somebody, and puts the scene in the plan.
import type { DressedCastle } from '../castle/dressCastle';
import type { NavGraph } from '../guards/navigation';
import { RAM } from '../minigames/ram/measures';
import { ramOnTheWay, type LaidRam } from '../minigames/ram/onPage';
import { TASKS } from '../minigames/ram/words';
import type { Round } from '../minigames/frame';
import type { Level } from '../player/level';
import { NAMES } from './crewNames';
import { isGathered } from './goingOn';
import type { Beat, Plan, PlanRoute } from './plan';
import { routeTo } from './route';

/** She is sent no further than this, in grid units along the way; and the other's way is reckoned so many seconds longer without her. */
export const BREAK = { farthest: 45, slower: 30 } as const;
const STAIRS: ReadonlySet<string> = new Set(['stairTower', 'straightStair', 'stairwell']);

export interface Break {
  readonly laid: LaidRam;
  /** From where she is, up to the doorway and through it, to the first place beyond. */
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

/**
 * The nearest doorway to her that another of the crew goes through in a later scene, that nobody has gone through before,
 * and that has a place for her ram. It stops as it looks.
 */
export function* findBreak(plan: Plan, graph: NavGraph, dressed: DressedCastle, level: Level): Generator<void, Break | undefined> {
  if (!plan.crew.includes('dachshund')) return undefined;
  const barred = (way: number) => plan.doors?.some(({ at: [x, y, z] }) => Math.hypot(graph.x[way] - x, graph.y[way] - y) < 0.01 && Math.abs((graph.floor[way] - 1) * 2 - z) < 1) ?? false;
  const found: (Omit<Break, 'laid'> & { way: number; round: number })[] = [];
  const gone = new Set<number>();
  for (const [need, beat] of plan.beats.entries()) {
    const { path } = beat.route;
    const here = whereSheIs(plan, need);
    // Nor before the first beat of a round, which goes on from where the last one ended.
    if (need > 0 && here !== undefined && beat.who !== 'dachshund' && beat.kind !== 'out' && !isGathered(plan, need)) for (let k = 1; k < path.length - 1; k++) {
      const [near, way, beyond] = [path[k - 1], path[k], path[k + 1]];
      const [from, to] = [graph.room[near], graph.room[beyond]];
      if (graph.kind[way] !== 'way' || gone.has(way) || barred(way) || !from || !to || from === to || STAIRS.has(graph.roomKind[near]) || STAIRS.has(graph.roomKind[beyond])) continue;
      const upTo = routeTo(graph, here, [near], new Set([way]), true);
      if (!upTo || upTo.length > BREAK.farthest) continue;
      const whole = [...upTo.path, way, beyond];
      const rooms = whole.reduce<string[]>((all, id) => (graph.room[id] && all.at(-1) !== graph.room[id] ? [...all, graph.room[id]] : all), []);
      const long = (a: number, b: number) => Math.hypot(graph.x[a] - graph.x[b], graph.y[a] - graph.y[b]);
      found.push({ way, from, to, need, round: beat.round ?? 1, route: { path: whole, length: upTo.length + long(near, way) + long(way, beyond), through: rooms.slice(1, -1) } });
    }
    for (const id of path) gone.add(id);
    yield;
  }
  for (const { way, round, ...one } of found.sort((a, b) => a.route.length - b.route.length)) {
    const laid = yield* ramOnTheWay(dressed, level, Math.min(3, Math.max(1, round)) as Round, plan.seed * 31 + one.need, one.from, { to: one.to });
    // Between the two rooms there may be another doorway, which is not the one on the way.
    if (laid && Math.hypot(laid.place.at.x - graph.x[way], laid.place.at.z + graph.y[way]) < 0.05) return { ...one, laid };
  }
  return undefined;
}

const named = (who: Beat['who']) => (who === 'fox' ? 'I' : NAMES[who]);
/** What she does, for a goal: "breaks through a wall, so that Mouse can come through". */
export const breakDoes = (forWho: Beat['who'], shut: LaidRam['shut']): string => `${shut === 'stones' ? 'breaks through a wall' : 'shoulders a door open'}, so that ${named(forWho)} can come through`;
/** The link in one short sentence: "Dog breaks through a wall, so that I can come through." */
export const breakWords = (forWho: Beat['who'], shut: LaidRam['shut']): string => `${NAMES.dachshund} ${breakDoes(forWho, shut)}.`;
/** Said to whoever comes to it after her. */
export const BEEN_HERE = 'Dog has been here.';
/** Every line of these, for whoever records them. */
export const everyBreakLine = (): string[] => [...(['fox', 'mouse', 'bat'] as const).flatMap((who) => (['stones', 'door'] as const).map((shut) => breakWords(who, shut))), BEEN_HERE];

/** The ram as her scene has it. */
export const gameOf = ({ laid, from }: Break): NonNullable<Beat['game']> => ({ name: 'ram', round: laid.round, seed: laid.seed, room: from, laid, isRough: true });
export const parOf = ({ laid }: Break): number => RAM[laid.round].par;
export const taskOf = ({ laid }: Break): string => TASKS[laid.shut];
