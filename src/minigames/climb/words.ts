// What is said during the climb: the task, what matters just now, and how it went. One voice, as if in one's ear.
import type { MinigameResult } from '../frame';
import type { ClimbRun } from './climb';
import { GUARD } from './measures';

export const TASK = 'Up the wall, and over the top.';
/** `left` is how far up it still is, in metres. */
export const taskToWindow = (left: number) => `Up the wall, to the open window${left >= 1.5 ? `: ${Math.round(left)} m to go` : ''}.`;

/** How long something that has just happened is spoken of. */
const SAID_FOR = 1.6;

const THE_BUTTON = 'Point at a lit hold and press Leap.';
const THE_SPRING = 'Press Leap again as the ring closes and lights up.';
const HAVE_SPRUNG = 'That’s it: a clean spring goes further.';

/** What the last fall came of. */
function whyFell(happenings: ClimbRun['happenings']): string {
  const last = [...happenings].reverse().find(({ kind }) => ['slips', 'tears', 'crumbles', 'lets go'].includes(kind))?.kind;
  if (last === 'slips') return happenings.at(-2)?.kind === 'crumbles' || happenings.at(-3)?.kind === 'crumbles' ? 'The stone came out. ' : 'The grip ran out. ';
  return last === 'tears' ? 'The ivy tore. ' : last === 'lets go' ? 'Nothing there to catch. ' : 'Back on a ledge. ';
}

/** What matters at this moment, the most pressing first. */
export function saysNow(run: ClimbRun, { leaps: shownLeaps, clean: shownClean }: { readonly leaps: number; readonly clean: number } = { leaps: 0, clean: 0 }): string | undefined {
  /** What the player has done, without what they were shown. */
  const [leaps, clean] = [run.leaps - shownLeaps, run.clean - shownClean];
  const { doing, guard, happenings, time, climb } = run;
  const latest = (kind: string) => happenings.some((one) => one.kind === kind && time - one.at < SAID_FOR);
  if (doing.kind === 'is pulled up') return 'My own rope. Never climb without one.';
  if (doing.kind === 'goes over' || doing.kind === 'done') return undefined;
  if (guard?.isLooking) return '“Who’s there?” Don’t move.';
  if (guard && Math.abs(guard.u - run.spot.u) < GUARD.hears * 1.2) return 'His light’s on you. Hang still.';
  if (doing.kind === 'falls') return undefined;
  if (doing.kind === 'lies') return `${whyFell(happenings)}Up you get.`;
  if (doing.kind === 'swings') return 'Let go when the far hold lights up.';
  if (doing.kind === 'holds') {
    const { kind } = climb.holds[doing.hold];
    if (latest('too far')) return run.aim?.needsSpring && run.clean > 0 ? 'Too far, but for a clean spring.' : 'Too far from here.';
    if (latest('nothing')) return 'Nothing to hold that way.';
    if (latest('fumble')) return 'Too soon. Wait for the paws to land.';
    if (kind === 'loose' && !run.isGone(doing.hold)) return 'That stone’s loose. Don’t stay.';
    if (kind === 'ivy') return 'The ivy’s giving. Move.';
    if (run.grip < 0.3) return 'The paws are tired. Find a ledge.';
    if (run.aim && climb.holds[run.aim.hold].kind === 'beam') return 'A beam. Throw the hook at it.';
    if (run.aim?.needsSpring && run.clean > 0) return 'Only a clean spring gets that far.';
  }
  if (latest('guard')) return 'A guard’s coming. Be still when his light’s on you.';
  // The first time up, the two things to know.
  if (climb.round <= 2 && clean === 0) return leaps >= 2 || shownClean > 0 ? THE_SPRING : THE_BUTTON;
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
