// What is said while a friend is led off: who, what matters just now, and how it went.
import { CREW_NAMES, type CrewName } from '../../heist/ask';
import { NAMES } from '../../heist/crewNames';
import type { MinigameResult } from '../frame';
import type { BonkRun } from './bonk';

const SAID_FOR = 2;

/** `friend` is whoever is in his grip, where that is known. Fox is the one who tells it. */
export const taskOf = (friend: CrewName | undefined, rescuer?: CrewName): string => `He’s got ${!friend ? 'your friend' : friend === 'fox' ? 'me' : NAMES[friend]}. ${!rescuer || rescuer === 'fox' ? 'Up' : `So ${NAMES[rescuer]} comes up`} behind him, and bonk.`;

/** Each task there is, for whoever records them. */
export const everyTask = (): string[] => CREW_NAMES.flatMap((friend) => CREW_NAMES.filter((who) => who !== friend).map((who) => taskOf(friend, who)));

export function saysNow(run: BonkRun): string | undefined {
  const { happenings, time, guard, canBonk, isFreed } = run;
  const latest = (kind: string) => happenings.some((one) => one.kind === kind && time - one.at < SAID_FOR);
  if (isFreed === false || run.isLooking) return undefined;
  if (run.swungFor !== undefined && run.guard.down === 0) return undefined;
  if (happenings.some(({ kind }) => kind === 'bonk')) return 'Out like a candle.';
  if (canBonk) return 'Now!';
  if (latest('swung wide')) return run.missed === 'too far' ? 'Too far off. He heard that.' : 'Not from the front. He heard that.';
  if (run.isStartled) return 'He heard something. Out of his light!';
  if (guard.state !== 'patrolling') return 'He’s seen something. Out of his light!';
  if (run.looks === 'soon') return 'He’s stopped. He’s about to look back.';
  if (run.looks === 'back') return 'He’s looking back. Stay out of his light.';
  const looks = happenings.filter(({ kind }) => kind === 'goes on').length;
  if (looks === 0) return 'Follow, but not too near: he looks back.';
  return looks <= 2 ? 'Close in while he walks. Crouch for the last steps.' : undefined;
}

/** In a heist, where `friend` has a name, whoever is not freed gets loose by themselves (src/heist/capture.ts). */
export function resultWords({ clean }: MinigameResult, isFreed: boolean, friend?: CrewName): string {
  if (!isFreed) return friend ? `No bonk. ${friend === 'fox' ? 'I have' : `${NAMES[friend]} has`} wriggled loose, but it took a while.` : 'Gone, and your friend with him.';
  return clean ? 'One bonk, and nobody the wiser.' : 'Got him, in the end.';
}
