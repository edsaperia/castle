// The beam and the ledge in a heist: Fox's own way over a tall hall, or from one of a room's windows to another. Where no
// castle has one that Fox's way goes by (docs/WAYS.md, `balanced`), it is placed as the games are, in a room on that way.
import { parOf } from '../../minigames/balance/balance';
import { alongLedge, alongPromised, findCourse, type Course } from '../../minigames/balance/place';
import { taskFor } from '../../minigames/balance/words';
import type { DressedCastle } from '../../castle/dressCastle';
import type { CastleLedge } from '../../castle/ledges';
import { ropeOf } from '../../castle/ropeway';
import { alongRope } from '../../ropes/stringing';
import type { NavGraph } from '../../guards/navigation';
import { metres } from '../../scale';
import type { Level } from '../../player/level';
import type { Beat, Plan, PlanLink } from '../plan';
import { fromBehind, isTimber, LEVERS, overIt, ropeOver, type DrawnBridge } from '../../castle/drawnBridges';
import { routeTo } from '../route';
import type { HeistGame } from './game';

export const balance: HeistGame = {
  name: 'balance',
  who: 'fox',
  isRough: true,
  harder: [[1], [2, 1], [3, 2, 1]],
  *place({ dressed, level }, { round, seed, room }) {
    const laid = yield* findCourse(dressed, level, round, seed, room);
    return laid && { par: parOf(laid), task: taskFor(laid.stretches[0]), laid };
  },
};

/** How near to its window, in plan, a ledge is begun along: as one comes up to it. */
const AT_WINDOW = metres(1.8);

/** The ledge that a beat's way goes by, if the castle has it in stone; and where on the way one goes out to it. */
export function ledgeOn({ ledges, plan: { passages = [] } }: Pick<DressedCastle, 'ledges' | 'plan'>, graph: NavGraph, { route: { path, stretches = [] } }: Pick<Beat, 'route'>): { ledge: CastleLedge; isBackwards: boolean; at: number } | undefined {
  for (const { passage, from } of stretches) {
    const ledge = ledges.find((one) => one.passage === passage);
    const own = passages.find(({ id }) => id === passage);
    if (ledge && own) return { ledge, isBackwards: graph.cell[path[from]] !== own.from.cell, at: from };
  }
  return undefined;
}

/** The plan with every beat whose way goes by one of the castle's ledges played along it. */
export function withLedges(plan: Plan, dressed: DressedCastle, level: Level, graph: NavGraph): Plan {
  if (!dressed.ledges.length) return plan;
  return { ...plan, beats: plan.beats.map((beat, i): Beat => {
    const own = beat.game ? undefined : ledgeOn(dressed, graph, beat);
    if (!own) return beat;
    const [round] = balance.harder[Math.min(beat.round ?? 1, balance.harder.length) - 1];
    const seed = plan.seed * 31 + i;
    const stretch = alongLedge(own.ledge, own.isBackwards, level);
    const laid: Course = { round, seed, room: stretch.room, stretches: [stretch] };
    const { x, y, z } = stretch.from;
    // Its own words say it already: the way is told by its passages.
    return { ...beat, game: { name: 'balance', round, seed, room: stretch.room, laid, isRough: true, from: { x, y: y - own.ledge.foot + (own.ledge.floor - 1) * 2, z, within: AT_WINDOW, yaw: Math.atan2(-stretch.out!.x, -stretch.out!.z) } }, target: beat.target + parOf(laid) };
  }) };
}

/** The plan with every beat whose way goes by Bat's rope played along it, from the window that it comes to. */
export function withWindowRope(plan: Plan, dressed: DressedCastle, level: Level, graph: NavGraph): Plan {
  const { ropeway } = dressed;
  const strung = ropeway && ropeOf(ropeway, level);
  if (!ropeway || !strung) return plan;
  return { ...plan, beats: plan.beats.map((beat, i): Beat => {
    const { path, stretches = [] } = beat.route;
    const own = beat.game ? undefined : stretches.find(({ passage }) => passage === ropeway.passage.id);
    if (!own) return beat;
    const isBackwards = graph.cell[path[own.from]] !== ropeway.ends[0].cell;
    const [round] = balance.harder[Math.min(beat.round ?? 1, balance.harder.length) - 1];
    const seed = plan.seed * 31 + i;
    const [begins, end] = isBackwards ? [strung.stands!.foot, ropeway.ends[1]] : [strung.stands!.top, ropeway.ends[0]];
    const line = alongRope(level, strung, begins);
    if (!line) return beat;
    const laid: Course = { round, seed, room: end.room, stretches: [{ kind: 'rope', room: end.room, isBuilt: true, strung, ...line }] };
    return { ...beat, game: { name: 'balance', round, seed, room: end.room, laid, isRough: true, from: { ...begins, within: AT_WINDOW, yaw: Math.atan2(-end.out[0], end.out[1]) } }, target: beat.target + parOf(laid) };
  }) };
}
/** What is said of the rope where Bat leaves it, and where it is told of at the table. */
export const ROPE_WORDS = 'They let the bridge down while they sleep. So the bat will go first, and leave old fox a rope over the gap.';

/**
 * The plan with one of the castle's high bridges let down (`src/castle/drawnBridges.ts`): Bat leaves a rope over it at the end of
 * a scene, and Fox walks that in a later one. Only where nobody has been over it before, and where there is a way round, for
 * nothing that goes wrong is to leave anybody without one. Else all of them stay as they are, up. The longest is taken, and of those as long the first that Fox comes to.
 */
export function withRopeWalk(plan: Plan, { drawnBridges }: Pick<DressedCastle, 'drawnBridges'>, graph: NavGraph): Plan {
  // He has one rope.
  if (plan.beats.some(({ game }) => (game?.laid as Course | undefined)?.stretches?.some(({ strung }) => strung))) return plan;
  let best: { bridge: DrawnBridge; lever: string; at: number; by: number } | undefined;
  for (const own of drawnBridges) {
    const over = new Set(graph.cell.flatMap((cell, id) => (graph.kind[id] === 'cell' && isTimber([own], graph.floor[id], cell ?? undefined) ? [id] : [])));
    // It is up until the scene that he strings it in, where he has one, or else his last before Fox's: whoever comes earlier walks over it.
    const users = plan.beats.flatMap(({ route: { path } }, i) => (path.some((id) => over.has(id)) ? [i] : []));
    const strings = plan.beats.findIndex(({ comesIn }) => comesIn?.name === 'over');
    const strung = users.map((at, i): [number, number] => {
      const since = users[i - 1] ?? -1;
      return [at, strings < 0 ? plan.beats.slice(0, at).map(({ who }) => who).lastIndexOf('bat') : strings > since && strings < at ? strings : -1].map((one, k) => (k && one <= since ? -1 : one)) as [number, number];
    }).find(([at, by]) => by >= 0 && plan.beats[at].who === 'fox' && !plan.beats[at].game);
    if (!strung) continue;
    const [at, by] = strung;
    const beat = plan.beats[at];
    const { path } = beat.route;
    const [first, last] = [path.findIndex((id) => over.has(id)), path.reduce((most, id, i) => (over.has(id) ? i : most), -1)];
    if (first < 1 || last + 1 >= path.length) continue;
    // From one side to the other.
    const { way: [wx, wy], long } = overIt(own);
    const along = (id: number) => (graph.x[id] - own.near[0]) * wx + (graph.y[id] - own.near[1]) * wy;
    const [before, after] = [along(path[first - 1]), along(path[last + 1])];
    const isOn = before < 0.1 && after > long - 0.1;
    if (!isOn && !(before > long - 0.1 && after < 0.1)) continue;
    if (best && (best.bridge.cells.length > own.cells.length || (best.bridge.cells.length === own.cells.length && best.at <= at))) continue;
    if (!routeTo(graph, path[0], [path.at(-1)!], over, true)) continue;
    best = { bridge: isOn ? own : fromBehind(own), lever: LEVERS[isOn ? 1 : 0], at, by };
  }
  if (!best) return plan;
  const { bridge, lever, at, by } = best;
  const beat = plan.beats[at];
  const { way: [wx, wy] } = overIt(bridge);
  const [round] = balance.harder[Math.min(beat.round ?? 1, balance.harder.length) - 1];
  const seed = plan.seed * 31 + at;
  const strung = ropeOver(bridge);
  const stretch = alongPromised(strung, bridge.nearRoom, (bridge.floor - 1) * 2);
  const laid: Course = { round, seed, room: stretch.room, stretches: [stretch] };
  const { x, y, z } = strung.stands!.top;
  const [a, b] = strung.ends;
  const link: PlanLink = { words: ROPE_WORDS, for: 'fox', kind: 'rope', beat: at, at: a.at, till: b.at };
  return {
    ...plan, rope: { bridge: bridge.name, lever, strung, by, for: at },
    beats: plan.beats.map((one, i): Beat => {
      if (i === by) return { ...one, links: [...(one.links ?? []), link] };
      if (i !== at) return one;
      return { ...one, game: { name: 'balance', round, seed, room: stretch.room, laid, isRough: true, from: { x, y, z, within: AT_ROPE, yaw: Math.atan2(-wx, wy) } }, target: one.target + parOf(laid) };
    }),
  };
}
/** How near to where one stands before a rope it is begun along. */
const AT_ROPE = metres(1.3);
