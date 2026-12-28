// What is said during the echo: the task, what matters just now, and how it went. One voice, as if in one's ear.
import { inWords } from '../swoop/words';
import type { EchoRun } from './echo';

/** What is to be done, and what for, as it begins (#161); and how, while he waits to set off. */
export const INTRO = 'The way on is in the dark. One cry shows what is ahead.';
export const HINT = 'One cry shows what is ahead. Then it is dark.';
const upper = (words: string) => `${words[0].toUpperCase()}${words.slice(1)}`;

export function taskOf({ doing }: EchoRun): string {
  if (doing === 'lands' || doing === 'bows') return 'And a bow.';
  return 'Gold hangs: hold, and he dips under. Blue stands: let go, and he goes over.';
}

export function saysNow({ course, time, doing, happenings, cries, next }: EchoRun): string | undefined {
  if (doing === 'stands' || doing === 'rises') return HINT;
  const { kind, at = -9, run = 0, isClose, hangs } = happenings.filter((one) => one.kind === 'past' || one.kind === 'brushes').at(-1) ?? {};
  // Asked for again, it is said what that costs.
  if (cries > (course.things[Math.min(next, course.things.length - 1)].verse + 1) && doing === 'listens') return 'Once more. The row begins again.';
  if (time - at > 1.1) return undefined;
  if (kind === 'brushes') return hangs ? 'Clang. That one hung.' : 'Clatter. That one stood.';
  if (isClose) return 'By a whisker!';
  return run > 2 ? `${upper(inWords(run))} in a row.` : undefined;
}

export function resultWords({ course, brushes, closes, cries, style }: EchoRun): string {
  // What came of it, and how well as a second half at most, with no numbers, for each is recorded (#161).
  void style;
  if (brushes > 0) return 'Through the dark, with a brush or two.';
  if (cries <= course.things.at(-1)!.verse + 1) return 'Through the dark, by one cry each time.';
  return closes > 0 ? 'Through the dark, and a close one or two.' : 'Through the dark, and not a brush.';
}
