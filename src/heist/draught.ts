// The sleeping draught that Mouse brews (src/minigames/brew/) has a guard to drink it (docs/HEIST.md, *The plan's parts, linked*):
// the next one that anybody has to get past after it. He stands at one end of his round with his mug on his belt; once he is
// thirsty he drinks, goes round and round, and drops, and whoever waited for that walks by. Where there are two, the other is
// still awake. If nothing was brewed he walks his round as any guard. The dinner's story, over again. Plain data.
import { isClearIn } from '../minigames/evade/sight';
import type { Watch } from '../minigames/evade/place';
import type { Post, Spot } from '../minigames/evade/round';
import { facing } from '../guards/senses';
import type { Level } from '../player/level';
import { metres } from '../scale';
import { doing, spokenOf } from './crewNames';
import { lookAtHim } from './dinner';
import { draughtDoes } from './draughtWords';
import type { Beat, Plan } from './plan';

/** A guard on whom a draught can be used: one on his round in a room, with nothing else on his mind. */
const canDrink = ({ game }: Beat): boolean => game?.watch !== undefined && !game.watch.isOnStair && !game.watch.dinner && !game.watch.fountain && (!game.fed || game.fed.cup !== undefined);

/** Where the first of them is after a beat, by his place in `beats`: none, and there is nothing to brew for. In the same round: a stranger brewed in the first, had forgotten it by the second, and never came to him (#590), and whoever leaves between the two never does. */
export function drinkerAfter(beats: readonly Beat[], by: number): number | undefined {
  const at = beats.findIndex((beat, i) => i > by && beat.round === beats[by].round && canDrink(beat));
  return at < 0 ? undefined : at;
}

/** He is best watched from no nearer than this. */
const NEAR = metres(2.5);

/** Where he is seen from as he drinks: so far before him and to a side, in metres and radians, at such a height, the best first, with air about it and all of him in sight. */
const SEEN = { far: [2.7, 2.3, 3.2, 1.9], aside: [0.45, -0.45, 0.15, 0.8, -0.8, 1.2, -1.2, 1.55, -1.55], high: metres(1.25), air: metres(0.25) } as const;
function beforeHim(at: Post, level: Level): Spot | undefined {
  const isClear = isClearIn(level);
  for (const far of SEEN.far) for (const aside of SEEN.aside) {
    const way = facing(at.yaw + aside);
    const eye = { x: at.x + way.x * metres(far), y: at.y + SEEN.high, z: at.z + way.z * metres(far) };
    if (!level.nearest(eye.x, eye.z, eye.y - SEEN.air, eye.y + SEEN.air, SEEN.air) && [-0.45, 0, 0.45].every((side) => [0.3, 0.9, 1.5].every((up) => isClear(eye, { x: at.x + way.z * metres(side), y: at.y + metres(up), z: at.z - way.x * metres(side) })))) return eye;
  }
  return undefined;
}

/** The same scene with the draught in one guard's mug: the one, at the end of his round, who can be shown from close by as he drinks, is seen from where they wait, and is the nearest of those. */
export function drugged(watch: Watch, level: Level): Watch {
  const isClear = isClearIn(level);
  const eye = { x: watch.start.x, y: watch.start.y + metres(1.2), z: watch.start.z };
  const ends = watch.guards.flatMap(({ posts }, by) => posts.map((at, post) => {
    const far = Math.hypot(at.x - eye.x, at.z - eye.z);
    const seen = beforeHim(at, level);
    return { by, post: post as 0 | 1, at, seen, worth: (seen ? 0 : 200) + (isClear(eye, { x: at.x, y: at.y + metres(1.2), z: at.z }) ? 0 : 100) + (far < NEAR ? 50 : 0) + far };
  }));
  const { by, post, at, seen } = ends.reduce((best, one) => (one.worth < best.worth ? one : best));
  return { ...watch, cup: { by, post, ...(seen && { eye: seen }) }, glance: lookAtHim(watch, at, level) };
}

/** The plan as it is told while nothing has been brewed: whoever left the pot has put nothing in any cup. */
export const untilBrewed = (plan: Plan): Plan => (plan.beats.some(({ draught }) => draught) ? { ...plan, beats: plan.beats.map((beat) => (beat.links ? { ...beat, links: beat.links.filter(({ kind }) => kind !== 'draught') } : beat)) } : plan);

/** Gives what Mouse brews to the first guard after it who can have it, once every scene of the plan has its place. */
export function withDraught(plan: Plan, level: Level): Plan {
  const by = plan.beats.findIndex(({ game }) => game?.name === 'brew');
  const at = by < 0 ? undefined : drinkerAfter(plan.beats, by);
  if (at === undefined || plan.beats[by].draught) return plan;
  const { who, game } = plan.beats[at];
  const { start } = game!.watch!;
  const link = { words: spokenOf(`${doing('mouse', draughtDoes(who))}.`, plan.seed + at), for: who, kind: 'draught' as const, beat: at, at: { x: start.x, y: start.y, z: start.z } };
  return { ...plan, beats: plan.beats.map((beat, i): Beat => (
    i === by ? { ...beat, draught: { for: who }, ...(who !== 'mouse' && { links: [...(beat.links ?? []), link] }) }
    : i === at ? { ...beat, game: { ...beat.game!, fed: drugged(beat.game!.watch!, level) } } : beat)) };
}
