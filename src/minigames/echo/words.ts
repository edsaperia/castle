// What is said during the echo: the task, what matters just now, and how it went. One voice, as if in one's ear.
import { inWords } from '../swoop/words';
import type { EchoRun } from './echo';

export const INTRO = 'One cry shows what is ahead. Then it is dark.';
const upper = (words: string) => `${words[0].toUpperCase()}${words.slice(1)}`;
const many = (count: number, one: string, more = `${one}s`) => `${inWords(count)} ${count === 1 ? one : more}`;

export function taskOf({ doing }: EchoRun): string {
  if (doing === 'lands' || doing === 'bows') return 'And a bow.';
  return doing === 'flies' ? 'Hold to dip under. Let go to rise over.' : 'Listen: which hang, and which stand?';
}

export function saysNow({ time, doing, happenings }: EchoRun): string | undefined {
  if (doing === 'stands' || doing === 'rises') return INTRO;
  const { kind, at = -9, run = 0, isClose, hangs } = happenings.filter((one) => one.kind === 'past' || one.kind === 'brushes').at(-1) ?? {};
  if (time - at > 1.1) return undefined;
  if (kind === 'brushes') return hangs ? 'Clang. That one hung.' : 'Clatter. That one stood.';
  if (isClose) return 'By a whisker!';
  return run > 2 ? `${upper(inWords(run))} in a row.` : undefined;
}

export function resultWords({ course, brushes, closes, style }: EchoRun): string {
  const count = course.things.length;
  const did = closes > 0 ? `, ${many(closes, 'close one')}` : '';
  return `${brushes === 0 ? `All ${inWords(count)} in the dark, and not a sound` : `${upper(inWords(count - brushes))} of ${inWords(count)} in the dark`}${did}.${style > 0 ? ` Style ${style}.` : ''}`;
}
