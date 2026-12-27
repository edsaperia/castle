// What is said during the glide: the task, what matters just now, and how it went. One voice, as if in one's ear.
import type { MinigameResult } from '../frame';
import type { GlideKind, GlideRun } from './glide';

export const TASK = 'Down through the rings, and in at the window.';
export const INTRO = 'Follow the fireflies. Steer for the middle of each ring.';

/** How long something that has just happened is spoken of. */
const SAID_FOR = 1.8;

export function saysNow(run: GlideRun): string | undefined {
  const { time, happenings, doing, glide: { hoops, course: { round } }, next, flaps, pace } = run;
  const latest = (kind: GlideKind) => happenings.some((one) => one.kind === kind && time - one.at < SAID_FOR);
  const has = (kind: GlideKind) => happenings.some((one) => one.kind === kind);
  if (doing !== 'flies') return undefined;
  if (time < 3.4 && next === 0) return INTRO;
  if (latest('brush')) return 'Mind the stone.';
  if (latest('light')) return '“What’s that up there?” Keep out of the light.';
  if (next >= hoops.length) return 'There’s the window. In you go.';
  if (latest('no flap')) return 'No wingbeats left. Dive for speed.';
  if (latest('flap back')) return 'Three in a row: a wingbeat back.';
  if (pace < 0.82 && flaps > 0) return 'You’re slow. Press Flap.';
  if (latest('gust')) return 'A gust. Lean into it.';
  // The first time down, what there is to know, once each.
  if (round <= 2) {
    if (latest('middle') && happenings.filter(({ kind }) => kind === 'middle').length === 1) return 'Through the middle: that gives you speed.';
    if (latest('missed') && happenings.filter(({ kind }) => kind === 'missed').length === 1) return 'Missed it. Never mind: make for the next.';
    if (latest('through') && !has('middle')) return 'Through. Nearer the middle is faster.';
  }
  return undefined;
}

export function resultWords({ grade, noises, mistakes }: MinigameResult): string {
  if (grade === 'well') return mistakes === 0 ? 'In at the window, like a leaf on the wind.' : 'In at the window, and in good time.';
  if (grade === 'slowly') return 'In at the window, at last.';
  return noises > 2 ? 'In at the window, by way of most of the walls.' : 'In at the window. It took some finding.';
}
