// What is said during Dog's barge: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { Way } from '../push/puzzle';
import type { BargeRun } from './run';

const SAID_FOR = 1.5;
const NUMBERS = ['nothing', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const numbered = (count: number) => NUMBERS[count] ?? String(count);

/** Which way that is on the picture, whose top is the far side of the hall. */
const POINTS: Readonly<Record<Way, string>> = { 0: 'up', 1: 'right', 2: 'down', 3: 'left' };

export const taskOf = (run: BargeRun): string => (run.burstAt === undefined ? 'Barge through the barricade.' : 'Through.');

export function saysNow(run: BargeRun): string | undefined {
  const { happenings, time, help, charges, crash, laid, wound, force } = run;
  const latest = happenings.at(-1);
  const just = (kind: string) => latest?.kind === kind && time - latest.at < SAID_FOR;
  if (run.burstAt !== undefined) return crash > 2 ? `${numbered(crash)[0].toUpperCase()}${numbered(crash).slice(1)} at one go!` : 'Good dog.';
  if (help) return `Try this: point her ${POINTS[help.way]}, and let go at ${numbered(help.force)}.`;
  if (just('again')) return 'From the start.';
  if (just('undo')) return 'Back one.';
  if (just('held')) return laid.rink.door.bars === 3 ? 'It held: three bars take three.' : 'It held: two bars take two.';
  if (charges === 0 && wound !== undefined && force === 1 && time > 1) return 'Hold on… and let go.';
  if (charges === 0) return 'Point, hold to wind up, and let go.';
  if ((just('spent') || just('thud')) && crash > 1) return `${numbered(crash)[0].toUpperCase()}${numbered(crash).slice(1)} at one go!`;
  if (just('strikes')) return 'A crate takes all she has left, and flies on with it.';
  if (charges === 1) return 'Each jar she breaks takes one of her four.';
  if (charges === 2) return 'She stops where her last jar was.';
  return undefined;
}

export function resultWords({ grade, isHelped }: MinigameResult & { isHelped?: boolean }, run: BargeRun): string {
  // What came of it first: the barricade is down (#161).
  if (isHelped) return 'The barricade is down, with a little help.';
  if (run.charges <= run.laid.best.length) return grade === 'well' ? 'The barricade is down, in the fewest charges there are.' : 'The barricade is down, in the fewest charges, if not the quickest.';
  if (grade === 'well') return 'The barricade is down, and quick about it.';
  return grade === 'slowly' ? 'The barricade is down, in the end.' : 'The barricade is down. There is not much left of the room.';
}
