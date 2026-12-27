// What is said during the swing: the task, what matters just now, and how it went. One voice, as if in one's ear.
import { inWords } from '../swoop/words';
import type { SwingRun } from './swing';

export const INTRO = 'Hold, and he leaps.';
const SAID_FOR = 1.3;
const upper = (words: string) => `${words[0].toUpperCase()}${words.slice(1)}`;
const many = (count: number, one: string) => `${inWords(count)} ${one}${count === 1 ? '' : 's'}`;

export function taskOf({ doing, isAlone }: SwingRun): string {
  if (isAlone) return 'Hold again, to go on.';
  if (doing === 'flies') return 'Hold when the ring is green. Later, and he spins more.';
  return doing === 'slides' || doing === 'bows' ? 'And a bow.' : doing === 'waits' ? 'Swing to the bell rope, and never touch the floor.' : 'Let go when the way ahead is green.';
}

export function saysNow({ time, doing, happenings, ahead, isAlone }: SwingRun): string | undefined {
  if (doing === 'waits') return INTRO;
  const lately = happenings.filter(({ at }) => time - at < SAID_FOR);
  if (lately.some(({ kind }) => kind === 'misses')) return 'Wings. Nobody saw that.';
  const turned = lately.find(({ kind }) => kind === 'turns');
  if (turned) return turned.turns! > 1 ? `${upper(many(turned.turns!, 'turn'))}! Show-off.` : 'Round he goes.';
  if (doing !== 'hangs' || isAlone) return undefined;
  return ahead?.isGood ? 'Now, let go.' : undefined;
}

export function resultWords({ course, turns, misses, joined, style }: SwingRun): string {
  const did = turns > 0 ? `, ${many(turns, 'turn')} in the air` : '';
  const worth = style > 0 ? ` Style ${style}.` : '';
  if (misses === 0 && joined === course.things.length - 1) return `All in one line${did}.${worth}`;
  return misses === 0 ? `Never touched the floor${did}.${worth}` : `There, with ${many(misses, 'flap')}${did}.${worth}`;
}
