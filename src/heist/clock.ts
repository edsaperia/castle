// The heist's clock: which beat is on, how long it has taken, and how far ahead or behind the plan the player is, as one
// running total. Plain data and pure functions. The walk up is not timed: the clock starts at the gate.
import { HEIST } from './measures';
import type { Plan } from './plan';

export interface Clock {
  readonly state: 'waiting' | 'running' | 'blown' | 'done';
  /** The beat being played. */
  readonly beat: number;
  /** Seconds into it. */
  readonly elapsed: number;
  /** How long each beat played so far took. */
  readonly took: readonly number[];
}

export const startClock = (): Clock => ({ state: 'waiting', beat: 0, elapsed: 0, took: [] });

/** The clock starts: the player is at the gate. */
export const atTheGate = (clock: Clock): Clock => (clock.state === 'waiting' ? { ...clock, state: 'running' } : clock);

/**
 * How far behind the plan the player is, in seconds; less than 0 is ahead. The beats done count in full. The one being
 * played counts only once it is over its target: until then the player is not yet late for it.
 */
export function behind(plan: Plan, { took, beat, elapsed, state }: Clock): number {
  const done = took.reduce((sum, seconds, i) => sum + seconds - plan.beats[i].target, 0);
  const now = (state === 'running' || state === 'blown') && beat < plan.beats.length ? Math.max(0, elapsed - plan.beats[beat].target) : 0;
  return done + now;
}

/** Time passes, and the beat being played is done or not. */
export function tick(plan: Plan, clock: Clock, seconds: number, isDone: boolean, blownAfter = HEIST.blownAfter): Clock {
  if (clock.state !== 'running') return clock;
  const elapsed = clock.elapsed + seconds;
  if (isDone) {
    const took = [...clock.took, elapsed];
    const beat = clock.beat + 1;
    const next: Clock = { state: beat >= plan.beats.length ? 'done' : 'running', beat, elapsed: 0, took };
    return next.state === 'running' && behind(plan, next) > blownAfter ? { ...next, state: 'blown' } : next;
  }
  const next: Clock = { ...clock, elapsed };
  return behind(plan, next) > blownAfter ? { ...next, state: 'blown' } : next;
}

/** "12 s behind", "4 s ahead", "on time". */
export function lateness(seconds: number): string {
  const whole = Math.round(seconds);
  if (whole === 0) return 'on time';
  return `${Math.abs(whole)} s ${whole > 0 ? 'behind' : 'ahead'}`;
}
