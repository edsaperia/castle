// The heist's countdown (Ed, 2026-12-27: "There should be a countdown clock during gameplay where the heist is blown if
// it reaches zero and extra time is added when each scene starts"). One clock counts down; what is left over is kept, and
// each scene, a stretch played as one of the crew, adds its own as it starts. At zero the plan is blown. It runs only
// while the player plays: not in a cut, the offer, the briefing or the opening and closing shots; and it does run in a
// minigame inside a scene. Plain data: play.ts runs it, hud.ts shows it.
import type { Beat, Plan } from './plan';

export const COUNTDOWN = {
  /**
   * Each scene adds its beats' targets times this. The targets are the walk at walking pace and a set allowance for each
   * kind of beat (measures.ts). The playtests (#110, #133) matched them only because the castle was held still while the
   * testers thought; a real player reads, turns, hesitates and goes wrong with the clock running, and Ed found the
   * directions "hard to follow (in a fun way)". Ten of those playtests (#110), with each turn counted at 1.5 s (in them a
   * turn cost nothing), took 1.45 times their targets for the beats done, at the median; at 3 s a turn, 1.73. With 1.75
   * none of their 31 walks would have been blown, and 9 of 10 got through their first round: tight for one who turns slowly,
   * easy for one who does not. To be tuned by playing.
   */
  give: 1.75,
  /** At so many seconds left it warns, by look, sound and music: then more urgently, larger and warmer. */
  warn: 30,
  low: 10,
  /** Before that, at such shares of what there was as the scene began, who or what ends it is heard far off: only in a scene so long that the last of them is so many seconds before the first warning, or there would be too many to tell apart, and they would stop meaning anything. */
  shares: { half: 1 / 2, quarter: 1 / 4 },
  apart: 10,
  /** How long an addition, "+0:45", is shown beside the clock. */
  shown: 2.5,
} as const;

export interface Countdown {
  /** Seconds left. */
  readonly left: number;
  /** The last addition, and how long ago, in seconds of play, it was made. */
  readonly added?: { readonly seconds: number; readonly ago: number };
  /** What a noise has last taken off it, the same way. */
  readonly lost?: { readonly seconds: number; readonly ago: number };
  /** What there was as the last scene began, with its time added. */
  readonly full?: number;
  /** The beats a scene has begun at, each given its time once. */
  readonly scenes: readonly number[];
}

/** The countdown before a heist: what is in hand to begin with, by how hard it is. */
export const startCountdown = (inHand: number): Countdown => ({ left: inHand, scenes: [] });

/** Whether two beats are of one scene: the same one of the crew, in the same round, and both getting out or neither. */
const isSameScene = (a: Beat, b: Beat) => a.who === b.who && a.round === b.round && (a.kind === 'out') === (b.kind === 'out');

/** The first beat of the scene that beat `i` is in. */
export function sceneStart(plan: Plan, i: number): number {
  let start = i;
  while (start > 0 && isSameScene(plan.beats[start - 1], plan.beats[i])) start--;
  return start;
}

/** What the scene that begins at beat `start` adds: its beats' targets, as long again as `give` says. */
export function sceneSeconds(plan: Plan, start: number): number {
  let seconds = 0;
  for (let i = start; i < plan.beats.length && isSameScene(plan.beats[i], plan.beats[start]); i++) seconds += plan.beats[i].target;
  return Math.round(seconds * COUNTDOWN.give);
}

/**
 * A scene that has begun is given `seconds` more, for a minigame placed in it since: all through, so that what it had as it
 * began and what was added still say what it was given, which the music goes by (#267).
 */
export const givenMore = (countdown: Countdown, seconds: number): Countdown => ({
  ...countdown,
  left: countdown.left + seconds,
  ...(countdown.full !== undefined && { full: countdown.full + seconds }),
  ...(countdown.added && { added: { ...countdown.added, seconds: countdown.added.seconds + seconds } }),
});

/** What is taken on of so many seconds left over at the end of a scene, where no more than `kept` may be. */
export const takenOn = (left: number, kept: number): number => Math.min(left, kept);

/**
 * The scene at beat `i` has begun: its time is added, once, to what is left over, of which no more than `kept` is taken on.
 * Three players had come home with 4 to 15 minutes in hand, and nothing they did had been against the clock (#161). Each
 * scene has as much for itself as before: only what piles up is less. Where one goes straight on (`isGoingOn`), as out with
 * the great prize, it is never less than it was: nothing has happened but that they have it.
 */
export function beginScene(countdown: Countdown, plan: Plan, i: number, kept = Infinity, isGoingOn = false): Countdown {
  const start = sceneStart(plan, i);
  if (countdown.scenes.includes(start)) return countdown;
  const seconds = sceneSeconds(plan, start);
  const left = takenOn(countdown.left, countdown.scenes.length ? kept : Infinity) + seconds;
  if (isGoingOn && left <= countdown.left) return { ...countdown, full: countdown.left, added: undefined, scenes: [...countdown.scenes, start] };
  return { ...countdown, left, full: left, added: { seconds: isGoingOn ? Math.round(left - countdown.left) : seconds, ago: 0 }, scenes: [...countdown.scenes, start] };
}

/** The warning that time passing from `before` to `after` seconds left has crossed, if any: 30, or 10. */
export function warningBetween(before: number, after: number): 30 | 10 | undefined {
  if (before > COUNTDOWN.low && after <= COUNTDOWN.low) return 10;
  if (before > COUNTDOWN.warn && after <= COUNTDOWN.warn) return 30;
  return undefined;
}

/** Which share of the scene's time is all that is left, of time passing from `before` seconds to `left`, if it has just come to that. */
export function shareBetween(before: number, { left, full = 0 }: Pick<Countdown, 'left' | 'full'>): 'half' | 'quarter' | undefined {
  if (full * COUNTDOWN.shares.quarter < COUNTDOWN.warn + COUNTDOWN.apart) return undefined;
  return (['quarter', 'half'] as const).find((share) => before > full * COUNTDOWN.shares[share] && left <= full * COUNTDOWN.shares[share]);
}

/** Time passes in play. It never goes below zero. */
export function runDown(countdown: Countdown, seconds: number): Countdown {
  const added = countdown.added && { ...countdown.added, ago: countdown.added.ago + seconds };
  const lost = countdown.lost && { ...countdown.lost, ago: countdown.lost.ago + seconds };
  return { ...countdown, left: Math.max(0, countdown.left - seconds), added, lost };
}

/**
 * What whoever was caught goes on with, once they are free: what is left, but no more than they `had` when they were caught,
 * so that it is no way to earn time; but never less than their way on `needs` at walking pace, so that it does not lose the heist, even where that is more than they had. Two fresh players
 * had gone on with 8 s and 27 s more than they were caught with, and thought it a way to earn time (docs/HEIST.md, *Playtests*).
 */
export const goesOnWith = (left: number, had: number, needs: number): number => Math.max(Math.min(left, had), needs);

/** A crash takes so many seconds off at once, and is shown to; two close together are shown as one. It never blows a plan by itself: a second is left. */
export function loseTime(countdown: Countdown, seconds: number): Countdown {
  const { left, lost } = countdown;
  return { ...countdown, left: Math.max(Math.min(left, 1), left - seconds), lost: { seconds: seconds + (lost && lost.ago < COUNTDOWN.shown ? lost.seconds : 0), ago: 0 } };
}

/** "1:05", "0:09": as a clock shows it, the seconds rounded up, so that it reads 0:00 only at the end. */
export function clockFace(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds - 1e-9));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
