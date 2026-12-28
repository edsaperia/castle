// The beam and the ledge in a heist: Fox's own way over a tall hall, or from one of a room's windows to another. Where no
// castle has one that Fox's way goes by (docs/WAYS.md, `balanced`), it is placed as the games are, in a room on that way.
import { parOf } from '../../minigames/balance/balance';
import { alongLedge, findCourse, type Course } from '../../minigames/balance/place';
import { TASKS } from '../../minigames/balance/words';
import type { DressedCastle } from '../../castle/dressCastle';
import type { CastleLedge } from '../../castle/ledges';
import { ropeOf } from '../../castle/ropeway';
import { alongRope } from '../../ropes/stringing';
import type { NavGraph } from '../../guards/navigation';
import { metres } from '../../scale';
import type { Level } from '../../player/level';
import type { Beat, Plan } from '../plan';
import type { HeistGame } from './game';

export const balance: HeistGame = {
  name: 'balance',
  who: 'fox',
  isRough: true,
  harder: [[1], [2, 1], [3, 2, 1]],
  *place({ dressed, level }, { round, seed, room }) {
    const laid = yield* findCourse(dressed, level, round, seed, room);
    return laid && { par: parOf(laid), task: TASKS[laid.stretches[0].kind], laid };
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
export function withRopeWalks(plan: Plan, dressed: DressedCastle, level: Level, graph: NavGraph): Plan {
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
