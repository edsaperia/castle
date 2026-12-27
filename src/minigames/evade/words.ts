// What is said in the scene past the guards: where to, what one of them always does, what matters just now, and how it went.
// Never when to go, nor which way he will look next: that is for the player to see.
import type { MinigameResult } from '../frame';
import type { EvadeRun } from './evade';
import type { Watch } from './place';
import { metres } from '../../scale';

/** Something to see, where it is in plan: "the tapestry", "a window". */
export interface Sight { readonly words: string; readonly x: number; readonly y: number }

/** Where the way out is from the way in, for somebody who has just come in by it. */
export function wayOutOf({ way, start, exit }: Watch): string {
  // As they come in: along the first few steps.
  const ahead = way.find((spot) => Math.hypot(spot.x - start.x, spot.z - start.z) > metres(2)) ?? exit;
  const turn = Math.atan2((ahead.z - start.z) * (exit.x - ahead.x) - (ahead.x - start.x) * (exit.z - ahead.z), (ahead.x - start.x) * (exit.x - ahead.x) + (ahead.z - start.z) * (exit.z - ahead.z));
  return Math.abs(turn) < 0.6 ? 'at the far end' : turn > 0 ? 'on the left' : 'on the right';
}

/** The task. `to` is what lies beyond the way out, by name. */
export const taskOf = (watch: Watch, to: string | undefined): string =>
  `Past the ${watch.guards.length > 1 ? 'guards' : 'guard'}, unseen, and out ${wayOutOf(watch)}${to ? `, to ${to}` : ''}.`;

/** Something is by a guard's post within this of it. */
const BY = metres(3);

/** What one of them always does, if there is anything by where he stands to tell it by. */
export function habitOf({ guards }: Watch, sights: readonly Sight[]): string | undefined {
  const near = guards.flatMap(({ posts }) => posts.flatMap((post) => sights.map((sight) => ({ sight, far: Math.hypot(sight.x - post.x, sight.y + post.z) })))).sort((a, b) => a.far - b.far)[0];
  if (!near || near.far > BY) return undefined;
  return `${guards.length > 1 ? 'One of them' : 'He'} always stops by ${near.sight.words}.`;
}

const SAID_FOR = 2.2;
export const HELD = '“Got you!” By the scarf, too.';

export function saysNow(run: EvadeRun): string | undefined {
  const { happenings, time, heldFor, guards, watch } = run;
  if (heldFor !== undefined) return heldFor > 0.5 ? HELD : undefined;
  const latest = (kind: string) => happenings.some((one) => one.kind === kind && time - one.at < SAID_FOR);
  if (latest('put back')) return 'Wriggled free, and back into hiding.';
  if (guards.some(({ state }) => state !== 'patrolling')) return 'He’s seen something. Out of his light!';
  if (latest('calm')) return 'He thinks it was a draught.';
  // The first times, what he goes by.
  if (watch.round <= 2 && !happenings.some(({ kind }) => kind === 'hidden')) return time < 4 ? undefined : time < 9 ? 'He sees as far as his light falls.' : time < 14 ? 'Running is heard. Walking is not, unless you are close.' : undefined;
  return undefined;
}

export function resultWords({ grade, mistakes, clean }: MinigameResult, wentRound: boolean): string {
  if (wentRound) return 'Another way, then.';
  if (mistakes > 1) return 'Past them, in the end. That scarf will never be the same.';
  if (mistakes === 1) return 'Past, by a scarf’s breadth.';
  if (clean) return grade === 'badly' ? 'Past, and nobody saw a thing. We’d nearly given you up.' : 'Past, and nobody saw a thing.';
  return 'Past. He’ll say it was the draught.';
}
