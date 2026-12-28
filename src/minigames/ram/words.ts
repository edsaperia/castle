// What is said during Dog's ram: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { Shut } from './place';
import type { RamKind, RamRun } from './ram';

const SAID_FOR = 1.6;
const NUMBERS = ['no', 'one', 'two', 'three', 'four'];
/** What the plan says of it. */
export const TASKS: Readonly<Record<Shut, string>> = {
  stones: 'A doorway walled up with loose stones. Break through.',
  door: 'A door jammed in its frame. Shoulder it open.',
};
export const INTROS: Readonly<Record<Shut, readonly [plain: string, hidden: string]>> = {
  stones: ['Somebody walled this up in a hurry. Our dog doesn’t mind walls.', 'Somebody walled this up in a hurry. The dog will knock first.'],
  door: ['This one sticks. It won’t for long. The dog will see to that.', 'This one sticks. The dog will knock first.'],
};
/** Said as it begins, which also says to knock where that is needed: a quick thumb is before the next line. */
export const introOf = ({ need }: RamRun, shut: Shut): string => INTROS[shut][need === undefined ? 1 : 0];
export const taskOf = (run: RamRun, shut: Shut): string => (run.throughAt !== undefined ? 'A way through, for all of us.' : shut === 'stones' ? 'Break through the wall.' : 'Shoulder the door open.');

export function saysNow({ happenings, time, need, needs, given, wound, throughAt, isDown, seesStars, force }: RamRun): string | undefined {
  if (throughAt !== undefined) return 'Good dog.';
  const just = (kind: RamKind) => happenings.some((one) => one.kind === kind && time - one.at < SAID_FOR);
  if (seesStars) return 'Too hard: it’s loud, and she sees stars. Only as many spots as it has.';
  if (isDown || (wound === undefined && just('slips'))) return 'Her paws slipped: she can’t hold it for ever.';
  if (wound === undefined) {
    if (just('holds')) return 'Not hard enough. Fill as many spots as it has.';
    if (just('gives')) return `It gives! ${['', 'One more blow', 'Two more blows', 'Three more blows', 'Four more blows'][needs.length - given]}.`;
  }
  if (wound !== undefined && need !== undefined && force > need) return 'Too much!';
  if (need === undefined) return given === 0 || !happenings.some(({ kind }) => kind === 'knocks') ? 'Knock first: tap, and it tells how hard.' : 'Knock again: what’s left is different.';
  if (given === 0 && !happenings.some(({ kind }) => kind === 'goes' && need === undefined)) return `Hold to wind up, and let go at ${NUMBERS[need]} spots.`;
  return undefined;
}

export function resultWords({ grade }: MinigameResult, { noises, mistakes }: RamRun): string {
  if (noises + mistakes === 0) return 'Through, and hardly a sound.';
  if (grade === 'well') return 'Through, and the way stays open.';
  return grade === 'slowly' ? 'Through, in the end.' : 'Through. They heard that in the kitchen.';
}
