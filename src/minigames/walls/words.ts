// What is said inside the walls: the task, the way as Fox tells it, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { Turn } from './maze';
import type { WallsRun } from './walls';

export const INTRO = 'In at the hole goes Mouse. She remembers the way.';
export const TASK = 'Through the walls to the other hole.';
const SAID_FOR = 2.6;

/** The way, as one tells it: "At the forks: left, straight on, then right." */
export function wayIn(turns: readonly Turn[], isBehind = false): string {
  if (isBehind) return 'You came this way. Pull back to turn round.';
  if (turns.length === 0) return 'No more forks. On, and out.';
  const said = turns.length === 1 ? turns[0] : `${turns.slice(0, -1).join(', ')}, then ${turns[turns.length - 1]}`;
  return `At the ${turns.length === 1 ? 'fork' : 'forks'}: ${said}.`;
}

export function saysNow(run: WallsRun): string | undefined {
  const { doing, happenings, time, options, isTold, shown, turns, isBehind } = run;
  const latest = (kind: string) => happenings.some((one) => one.kind === kind && time - one.at < SAID_FOR);
  if (doing === 'comes out') return 'Out. And nobody the wiser.';
  if (doing === 'blocked') return 'Blocked. Pull back to turn round.';
  if (shown !== undefined) return 'The one with the light in it.';
  if (isTold) return wayIn(turns, isBehind);
  if (latest('turns')) return 'Round we go.';
  if (doing === 'chooses') return `${options.map(({ name }) => name).join(' or ').replace(/^./, (first) => first.toUpperCase())}?`;
  return undefined;
}

export function resultWords({ mistakes, grade }: MinigameResult): string {
  if (mistakes === 0) return grade === 'well' ? 'Through, and every turn right.' : 'Through, one careful turn at a time.';
  return mistakes === 1 ? 'Through, but for one turn.' : 'Through, by way of most of the wall.';
}
