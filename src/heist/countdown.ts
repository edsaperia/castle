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
   * directions "hard to follow (in a fun way)". So half as long again, to be tuned by playing.
   */
  give: 1.5,
  /** In the last so many seconds it shows larger and warmer. */
  low: 10,
  /** How long an addition, "+0:45", is shown beside the clock. */
  shown: 2.5,
} as const;

export interface Countdown {
  /** Seconds left. */
  readonly left: number;
  /** The last addition, and how long ago, in seconds of play, it was made. */
  readonly added?: { readonly seconds: number; readonly ago: number };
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

/** The scene at beat `i` has begun: its time is added, once. */
export function beginScene(countdown: Countdown, plan: Plan, i: number): Countdown {
  const start = sceneStart(plan, i);
  if (countdown.scenes.includes(start)) return countdown;
  const seconds = sceneSeconds(plan, start);
  return { left: countdown.left + seconds, added: { seconds, ago: 0 }, scenes: [...countdown.scenes, start] };
}

/** Time passes in play. It never goes below zero. */
export function runDown(countdown: Countdown, seconds: number): Countdown {
  const added = countdown.added && { ...countdown.added, ago: countdown.added.ago + seconds };
  return { ...countdown, left: Math.max(0, countdown.left - seconds), added };
}

/** "1:05", "0:09": as a clock shows it, the seconds rounded up, so that it reads 0:00 only at the end. */
export function clockFace(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds - 1e-9));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
