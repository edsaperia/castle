// What is said inside the walls: the task, the way as Fox tells it, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { Fork } from './inside';
import type { Glimpse } from './glimpse';
import type { WallsRun } from './walls';

export const INTRO = 'In at the hole goes our mouse. She remembers the way.';
export const TASK = 'Through the walls to the other hole.';
const SAID_FOR = 2.6;

const toldAt = ({ turn, thing }: Fork): string => (thing === 'nose' ? 'where the dog’s nose is' : thing ? `${turn} at the ${thing}` : turn);

/** The way, as one tells it, by what lies at each fork: "Left at the spoon, straight on at the web, then right at the key." */
export function wayIn(forks: readonly Fork[], isBehind = false): string {
  if (isBehind) return 'You came this way. Pull back to turn round.';
  if (forks.length === 0) return 'No more forks. On, and out.';
  const all = forks.map(toldAt);
  const said = all.length === 1 ? all[0] : `${all.slice(0, -1).join(', ')}, then ${all[all.length - 1]}`;
  return `${said[0].toUpperCase()}${said.slice(1)}.`;
}

/** The great prize is for last; what she is here for is hers in a moment; and all the rest is somebody else's. */
const seenOf = ({ thing: { name, isGreat, isNext } }: Glimpse): string => `The ${name}. ${isNext ? 'There it is. Nearly.' : isGreat ? 'Look at it. That is for last.' : 'Lovely. Not yet.'}`;

export function saysNow(run: WallsRun): string | undefined {
  const { doing, happenings, time, options, isTold, shown, forks, isBehind, beside, isHeldOn, glimpse, isLooking, hasLooked, lost, from, to, maze: { way } } = run;
  const latest = (kind: string, long = SAID_FOR) => happenings.some((one) => one.kind === kind && time - one.at < long);
  if (doing === 'comes out') return happenings.some(({ kind }) => kind === 'heard') ? 'Out. It was only the wind.' : 'Out. And nobody the wiser.';
  if (doing === 'blocked') return 'Blocked. Pull back to turn round.';
  if (beside?.isBanging) return 'Bang! He heard her.';
  if (beside?.outside.isListening) return 'He has stopped. Not a whisker!';
  if (beside) return 'Boots! Keep still till he is past.';
  if (glimpse && hasLooked && (isLooking || latest('seen'))) return seenOf(glimpse);
  if (glimpse && !hasLooked) return 'Gold light, at a crack. Stop and look.';
  if (isHeldOn) return 'Let go, then point the way.';
  if (shown !== undefined) return 'The one with the light in it.';
  if (isTold) return wayIn(forks, isBehind);
  if (doing === 'goes' && lost.get(from) === 'nose' && to === way[way.indexOf(from) + 1] && happenings.some((one) => one.kind === 'chosen' && one.node === from && time - one.at < SAID_FOR)) return 'Good girl.';
  if (latest('turns', 1)) return 'Round we go.';
  if (doing === 'chooses') return `${options.map(({ name }) => name).join(' or ').replace(/^./, (first) => first.toUpperCase())}?`;
  return undefined;
}

export function resultWords({ mistakes, noises, grade }: MinigameResult): string {
  if (noises > 0) return mistakes === 0 ? 'Through, and he thinks it was a mouse.' : 'Through. He thinks it was several mice.';
  if (mistakes === 0) return grade === 'well' ? 'Through, and every turn right.' : 'Through, one careful turn at a time.';
  return mistakes === 1 ? 'Through, but for one turn.' : 'Through, by way of most of the wall.';
}
