// What is said while a friend is led off: who, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { BonkRun } from './bonk';

const SAID_FOR = 2;

/** `friend` is whoever is in his grip, by name, where that is known. */
export const taskOf = (friend: string | undefined): string => `He’s got ${friend ?? 'your friend'}. Up behind him, and bonk.`;

export function saysNow(run: BonkRun): string | undefined {
  const { happenings, time, guard, canBonk, isFreed } = run;
  const latest = (kind: string) => happenings.some((one) => one.kind === kind && time - one.at < SAID_FOR);
  if (isFreed === false) return undefined;
  if (happenings.some(({ kind }) => kind === 'bonk')) return 'Out like a candle.';
  if (latest('swung wide')) return 'Swung at nothing. He heard that.';
  if (guard.state !== 'patrolling') return 'He’s seen something. Out of his light!';
  if (canBonk) return 'Now!';
  if (guard.speed === 0) return 'He’s looking back. Stay out of his light.';
  const looks = happenings.filter(({ kind }) => kind === 'goes on').length;
  if (looks === 0) return 'Follow, but not too near: he looks back.';
  return looks <= 2 ? 'Close in while he walks. The last steps on tiptoe.' : undefined;
}

export function resultWords({ clean }: MinigameResult, isFreed: boolean): string {
  if (!isFreed) return 'Gone, and your friend with him.';
  return clean ? 'One bonk, and nobody the wiser.' : 'Got him, in the end.';
}
