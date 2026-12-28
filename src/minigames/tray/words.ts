// What is said during Dog's tray: the task, what matters just now, and how it went.
import { metres } from '../../scale';
import type { MinigameResult } from '../frame';
import { at } from './course';
import { DIGS } from './measures';
import type { TrayRun } from './run';

const SAID_FOR = 1.6;
const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five'];

export const TASK = 'Down to the way out on a shield, with the loot.';
export const taskOf = (run: TrayRun): string => (run.endedAt === undefined ? 'Ride down, and keep the loot on.' : 'Down.');
export const leftOf = ({ loot, pieces, course, s, endedAt }: TrayRun): string => `${NUMBERS[loot]} of ${NUMBERS[pieces]} aboard${endedAt !== undefined ? '' : ` · ${Math.max(0, Math.round((course.length - s) / metres(1) / 5) * 5)} m`}`;

const WHOOSH = 0.55;
/** `called` is what each piece on the shield is, in the order they would fall. */
export function saysNow(run: TrayRun, called?: readonly string[]): string | undefined {
  const { pieces, happenings, time, isOff, wound, loot, course, s, isDug, smashed } = run;
  const just = (...kinds: string[]) => happenings.some(({ kind, at: when }) => kinds.includes(kind) && time - when < SAID_FOR);
  if (run.endedAt !== undefined) return loot === pieces ? 'All of it still aboard!' : loot === 0 ? 'Well, she is down.' : `${NUMBERS[loot][0].toUpperCase()}${NUMBERS[loot].slice(1)} still aboard.`;
  if (!isOff) return wound === undefined ? 'Hold to wind up, and let go.' : undefined;
  if (just('drops')) return called ? `There goes the ${called[pieces - loot - 1].toLowerCase()}!` : loot === 0 ? 'That was the last of it.' : 'There goes a piece!';
  // Gone soon, so that the next is seen to be another.
  const shot = happenings.filter(({ kind }) => kind === 'shoots').at(-1);
  if (shot && time - shot.at < WHOOSH) return 'Whoosh!';
  const hasShot = shot !== undefined;
  if (isDug && Math.abs(at(course, s).bend) > DIGS.bend && !hasShot) return 'Let go as it straightens.';
  if (!hasShot && time < 25 && Math.abs(at(course, s + 1.5).bend) > 0.7) return 'Lean into the bend, and hold to dig in.';
  if (time < 6 && smashed.size === 0) return 'Lean with the stick.';
  return undefined;
}

export function resultWords({ grade }: MinigameResult, run: TrayRun): string {
  if (run.loot === run.pieces) return grade === 'well' ? 'Down, with all of it aboard, and in no time.' : 'Down, with all of it aboard.';
  if (run.loot === 0) return 'Down. The loot is on the stairs, mostly.';
  return `Down, with ${NUMBERS[run.loot]} of ${NUMBERS[run.pieces]} still aboard.`;
}
