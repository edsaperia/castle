// What is said during the climb: the task, what matters just now, and how it went. One voice, as if in one's ear.
import type { MinigameResult } from '../frame';
import type { ClimbRun } from './climb';
import { GUARD } from './measures';

export const TASK = 'Up the wall, and over the top.';
/** `left` is how far up it still is, in metres. */
export const taskToWindow = (left: number) => `Up the wall, to the open window${left >= 1.5 ? `: ${Math.round(left)} m to go` : ''}.`;

/** How long something that has just happened is spoken of. */
const SAID_FOR = 1.6;

/** Said to whoever has pressed nothing for so long, in seconds. */
const LOST_AFTER = 5;
const THE_HOLDS = 'Press a hold.';
/** And to whoever has leapt so often, in the first two rounds, with no clean spring yet. */
const LEAPT = 5;
const THE_SPRING = 'Press the next as its ring closes.';
const HAVE_SPRUNG = 'That’s it: a clean spring goes further.';

/** What the last fall came of. */
function whyFell(happenings: ClimbRun['happenings']): string {
  const last = [...happenings].reverse().find(({ kind }) => ['slips', 'tears', 'crumbles'].includes(kind))?.kind;
  if (last === 'slips') return happenings.at(-2)?.kind === 'crumbles' || happenings.at(-3)?.kind === 'crumbles' ? 'The stone came out. ' : 'The grip ran out. ';
  return last === 'tears' ? 'The ivy tore. ' : 'Back on a ledge. ';
}

/** What matters at this moment, the most pressing first. `waited` is how long nothing has been pressed at its beginning. */
export function saysNow(run: ClimbRun, waited = 0): string | undefined {
  const { doing, guard, happenings, time, climb, leaps, clean } = run;
  const latest = (kind: string) => happenings.some((one) => one.kind === kind && time - one.at < SAID_FOR);
  if (doing.kind === 'is pulled up') return 'My own rope. Never climb without one.';
  if (doing.kind === 'goes over' || doing.kind === 'done') return undefined;
  if (guard?.isLooking) return '“Who’s there?” Don’t move.';
  if (guard && Math.abs(guard.u - run.spot.u) < GUARD.hears * 1.2) return 'His light’s on you. Hang still.';
  if (doing.kind === 'falls') return undefined;
  if (doing.kind === 'lies') return `${whyFell(happenings)}Up you get.`;
  if (doing.kind === 'swings') return latest('fumble') ? 'Not yet. As the ring closes.' : 'Press the far hold as its ring closes.';
  if (doing.kind === 'holds') {
    const { kind } = climb.holds[doing.hold];
    if (latest('too far')) return 'Too far, but for a clean spring.';
    if (latest('fumble')) return 'Too soon. As the ring closes.';
    if (kind === 'loose' && !run.isGone(doing.hold)) return 'That stone’s loose. Don’t stay.';
    if (kind === 'ivy') return 'The ivy’s giving. Move.';
    if (run.grip < 0.3) return 'The paws are tired. Find a ledge.';
    if (run.offers.some(({ hold }) => climb.holds[hold].kind === 'beam')) return 'A beam. Throw the hook at it.';
  }
  if (latest('guard')) return 'A guard’s coming. Be still when his light’s on you.';
  // The buttons say it themselves; in words only to whoever has not seen it.
  if (leaps === 0 && waited > LOST_AFTER) return THE_HOLDS;
  if (climb.round <= 2 && clean === 0 && leaps >= LEAPT) return THE_SPRING;
  if (climb.round <= 2 && clean === 1 && latest('spring')) return HAVE_SPRUNG;
  return undefined;
}

export function resultWords({ grade, mistakes, noises }: MinigameResult, isHelped: boolean, toWindow = false): string {
  if (toWindow) {
    if (isHelped) return 'In at the window, up my own rope.';
    if (grade === 'well') return mistakes === 0 && noises === 0 ? 'In at the window, and nobody the wiser.' : 'In at the window, in good time.';
    if (grade === 'slowly') return 'In at the window, at last.';
    return noises > 2 ? 'In at the window. Half the castle heard.' : 'In at the window, the hard way.';
  }
  if (isHelped) return 'Over the top, up my own rope.';
  if (grade === 'well') return mistakes === 0 && noises === 0 ? 'Over the top, and nobody the wiser.' : 'Over the top, in good time.';
  if (grade === 'slowly') return 'Over the top, at last.';
  return noises > 2 ? 'Over the top. Half the castle heard.' : 'Over the top, the hard way.';
}
