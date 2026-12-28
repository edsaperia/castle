// What is said during the glide: the task, what matters just now, and how it went. One voice, as if in one's ear.
import { metres } from '../../scale';
import type { MinigameResult } from '../frame';
import type { GlideKind, GlideRun } from './glide';

export const TASK = 'Down through the rings, and in at the window.';
export const INTRO = 'Follow the fireflies. Keep the bright spot in the middle of each ring.';
/** And what Fox says of it meanwhile. */
export const TOLD = 'The bat follows the fireflies, through the middle of every ring.';

/** How long something that has just happened is spoken of. */
const SAID_FOR = 1.8;
const RING_FOR = 1.1;
const GUST_FOR = 1.2;
/** A lantern is told of from so far before its light. */
const WARNS = metres(26);
const COUNTS: Readonly<Record<number, string>> = { 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine', 10: 'Ten', 11: 'Eleven', 12: 'Twelve' };

export function saysNow(run: GlideRun): string | undefined {
  const { time, happenings, doing, glide: { hoops, beams, course: { round } }, next, flaps, pace, s, streak, aim } = run;
  const latest = (kind: GlideKind) => happenings.some((one) => one.kind === kind && time - one.at < SAID_FOR);
  if (doing !== 'flies') return undefined;
  if (time < 3 && next === 0) return INTRO;
  if (latest('light')) return '“What’s that up there?” Get out of the light.';
  if (next >= hoops.length) return 'There’s the window. In you go.';
  // Each ring is told, for a moment; what it means, the first time.
  const ring = happenings.filter(({ kind }) => kind === 'middle' || kind === 'through' || kind === 'missed');
  const last = ring.at(-1);
  if (last && time - last.at < RING_FOR) {
    if (latest('flap back')) return `${COUNTS[streak] ?? streak} in a row: a flap back.`;
    const isFirst = round <= 2 && ring.filter(({ kind }) => kind === last.kind).length === 1;
    if (last.kind === 'middle') return isFirst ? 'The middle! That gives you speed.' : streak > 1 ? `${COUNTS[streak] ?? streak} in a row!` : 'The middle!';
    if (last.kind === 'through') return isFirst ? 'Just inside. The middle is faster.' : 'Just inside.';
    return isFirst ? 'Missed. Make for the next.' : 'Missed.';
  }
  if (latest('brush')) return 'You’ve brushed the stone.';
  const beam = beams.find((one) => one.s > s && one.s - s < WARNS);
  if (beam) return 'A lantern’s looking about. Keep out of its light.';
  if (latest('no flap')) return 'No flaps left. Dive for speed.';
  // Over the ring to come, what gives speed is to go down to it.
  if (pace < 0.82 && (aim?.up ?? 0) > (hoops[next]?.up ?? 0) + 0.4) return 'You’re slow. Dive for the ring.';
  if (pace < 0.82 && flaps > 0) return 'You’re slow. Press Flap.';
  const gust = happenings.filter(({ kind }) => kind === 'gust').at(-1);
  if (gust && time - gust.at < GUST_FOR) return `A gust from the ${gust.from}.`;
  if (round <= 3 && next >= 3 && next <= 4 && !happenings.some(({ kind }) => kind === 'flap')) return 'Flap lifts you, and gives you speed.';
  return undefined;
}

export function resultWords({ grade, noises, mistakes, seconds, par }: MinigameResult): string {
  if (grade === 'well') return mistakes === 0 ? 'In at the window, like a leaf on the wind.' : 'In at the window, and in good time.';
  if (grade === 'slowly' && Math.round(seconds) <= par) return 'In at the window, though not by every ring.';
  if (grade === 'slowly') return 'In at the window, at last.';
  return noises > 2 ? 'In at the window, by way of most of the walls.' : 'In at the window. It took some finding.';
}
