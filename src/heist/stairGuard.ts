// The guard on the landing of an open stairwell (docs/heist/guards.md, *The guard on the landing*): whoever goes up those stairs in
// a heist waits on the steps under his feet until he has turned to go out at his door, and goes up behind his back. He
// stands there for every scene that comes by: Mouse on her way to the lift's clock meets him, and whoever rides the lift
// that she has set going is taken up past him. So he has a place of his own in the plan, beside a beat's own minigame.
import { carriersIn } from '../castle/machines/lift';
import { aboutOf } from '../castle/carriers';
import type { DressedCastle } from '../castle/dressCastle';
import { howLitIn } from '../guards/howLit';
import type { GuardBody } from '../guards/guards';
import type { NavGraph } from '../guards/navigation';
import { findLandingWatch } from '../minigames/evade/landing';
import { parOf } from '../minigames/evade/evade';
import type { Watch } from '../minigames/evade/place';
import { poseAt } from '../minigames/evade/round';
import type { Level } from '../player/level';
import type { Player } from '../player/movement';
import { LIFT_GOES, risesThrough } from './liftLink';
import type { Beat, Plan } from './plan';
import { beginsAt } from './watches';

/** He is an easy one: on a stair there is one way to go, and one place to wait. */
const ROUNDS = [2, 1] as const;

/** The plan with a guard on the stairs that its beats go up, one for a stairwell, the same for every beat; as it was, where no landing has a place for one. */
export function* placeStairGuards(plan: Plan, dressed: DressedCastle, level: Level, graph: NavGraph): Generator<void, Plan> {
  const { storeys } = dressed;
  if (!(storeys.plan.recipe.watches > 0)) return plan;
  const beats = [...plan.beats];
  for (const [w, well] of storeys.plan.stairwells.entries()) {
    const own = storeys.at(well.from, well.cells[4]);
    if (well.isMagic || typeof own !== 'object') continue;
    // The first round is the gentle one, and nobody meets him with no scene before.
    const goes = beats.flatMap((beat, i) => (i > 0 && (beat.round ?? 1) > 1 && beat.kind !== 'out' && !beat.comesIn ? [i] : []));
    let watch: Watch | undefined;
    for (const round of ROUNDS) if (!watch && goes.length) watch = yield* findLandingWatch(dressed, level, well, own.id, round, plan.seed * 43 + w, howLitIn({ dressed }), (floor) => goes.some((i) => risesThrough(graph, beats[i].route.path, own.id, floor)));
    if (!watch) continue;
    const landing = Math.round(watch.guards[0].posts[0].y / 2) + 1;
    for (const i of goes) {
      const beat = beats[i];
      if (!risesThrough(graph, beat.route.path, own.id, landing)) continue;
      // Whoever has the lift is not to meet him, unless it does not come.
      const isByLift = beat.needs.includes(LIFT_GOES);
      beats[i] = { ...beat, onStairs: { round: watch.round, seed: watch.seed, room: own.id, watch }, ...(!isByLift && { target: beat.target + Math.max(0, parOf(watch) - watch.walk), words: `${beat.words} On the stairs: past a guard on the landing, unseen.` }) };
    }
  }
  return { ...plan, beats };
}

/** Seconds before a lift is at his height for him to have come on to the landing: so he is seen there, and then going out at his door. */
const THERE = 0.6;
/** How far he is into his round as a floor that takes somebody up from a height begins to, at a speed: nobody down there can see him yet. */
export function asLiftSets({ watch }: NonNullable<Beat['onStairs']>, from: number, speed: number): number {
  const takes = Math.max(0, watch.guards[0].posts[0].y - from) / speed;
  return (((THERE - takes) % watch.period) + watch.period) % watch.period;
}

/** The guard on the stairs of a beat, as he goes his round while nobody plays with him. */
export function guardOnStairs({ watch }: NonNullable<Beat['onStairs']>, time: number): GuardBody[] {
  return watch.guards.map((round): GuardBody => {
    const { x, y, z, yaw, head, speed, stride } = poseAt(round, time);
    return { x, y, z, yaw, head, stride, speed, state: 'patrolling', awareness: 0, down: 0, hasLantern: true };
  });
}

/** Whether somebody comes up the steps to him now: not on the lift, which goes by in the middle of them. */
export function meetsGuard(asked: NonNullable<Beat['onStairs']>, dressed: DressedCastle, room: string | undefined, player: Player): boolean {
  return beginsAt({ name: 'evade', ...asked }, room, player) && !carriersIn(dressed).some((one) => aboutOf(one, player).isOn);
}
