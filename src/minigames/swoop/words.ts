// What is said during the swoop: the task, what matters just now, and how it went. One voice, as if in one's ear.
import type { SwoopRun } from './swoop';

export const INTRO = 'Draw one line through every candle.';
/** And what Fox says of it meanwhile. */
export const TOLD = 'One line, through every candle. That’s our bat.';
/** How long something that has just happened is spoken of. */
const SAID_FOR = 1.3;
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const inWords = (count: number) => NUMBERS[count] ?? String(count);
const upper = (words: string) => `${words[0].toUpperCase()}${words.slice(1)}`;

export function taskOf({ doing }: SwoopRun): string {
  return doing === 'draws' ? 'Put out every candle in one swoop.' : doing === 'flies' ? 'Hold to roll, but not where the line is red.' : 'And a bow.';
}

export function saysNow({ time, doing, happenings, lit, taken, line, isDrawing, isShown }: SwoopRun): string | undefined {
  const last = happenings.at(-1);
  if (doing !== 'draws') {
    if (!last || time - last.at > SAID_FOR) return undefined;
    if (happenings.some(({ kind, at }) => kind === 'flickers' && time - at < SAID_FOR)) return 'It flickers, and burns on. Wings open!';
    if (last.kind === 'loop') return 'Oh, a loop.';
    if (last.kind === 'out' && last.isShave) return 'By a whisker!';
    if (last.kind === 'opens') return last.run! > 1 ? `Roll, and that is ${inWords(last.run!)} without a slip.` : 'And over.';
    if (last.kind === 'all out') return 'And out.';
    return undefined;
  }
  const left = lit.filter((is, i) => is && !taken[i]).length;
  if (last?.kind === 'out of breath' && left > 0) return 'Out of breath. Touch the line to go on from there.';
  if (line.flown.length === 0) return lit.every(Boolean) ? INTRO : `${upper(inWords(left))} still ${left === 1 ? 'burns' : 'burn'}. One more line.`;
  if (left === 0) return isDrawing ? 'Let go, and he flies it.' : undefined;
  if (!isDrawing) return `${upper(inWords(left))} left. Go on from the end, or touch the line to change it.`;
  return isShown ? 'Follow the dots.' : undefined;
}

export function resultWords({ hall, tricks, happenings, result }: SwoopRun): string {
  const lines = happenings.filter(({ kind }) => kind === 'sets off').length;
  const did = [tricks.shaves && `${inWords(tricks.shaves)} close shave${tricks.shaves > 1 ? 's' : ''}`, tricks.loops && `${inWords(tricks.loops)} loop${tricks.loops > 1 ? 's' : ''}`, tricks.rolls && `${inWords(tricks.rolls)} roll${tricks.rolls > 1 ? 's' : ''}`].filter(Boolean).join(', ');
  const candles = `${upper(inWords(hall.candles.length))} candles, ${lines === 1 ? 'one swoop' : `${inWords(lines)} swoops`}`;
  return result!.grade === 'badly' && !did ? 'Dark, in the end.' : did ? `${candles}, ${did}.` : `${candles}.`;
}
