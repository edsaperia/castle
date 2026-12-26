// What a guard has in mind, and how it changes: plain data and one function, with no drawing and no walking. The walking
// is in `guards.ts`, which reads `mind.state` to know where to go.
//
// - patrolling: walks its round. Seeing or hearing something makes it unsure.
// - suspicious: stops and turns to look where it saw or heard something.
// - searching: goes to the last place it saw or heard the player and looks about there.
// - chasing: sure it saw the player, it runs at them; close enough, they are caught.
// - returning: it has lost the player, given up, and walks back to its round.
// - stunned: a bolt has hit it. It is down for a while, then gets up searching where the shot came from.
import type { Place } from './senses';
import { GUARDS, type GuardTuning } from './tuning';

export type GuardState = 'patrolling' | 'suspicious' | 'searching' | 'chasing' | 'returning' | 'stunned';

export interface Mind {
  readonly state: GuardState;
  /** How sure it is that someone is there, 0 to 1. */
  readonly awareness: number;
  /** Seconds left in this state, where that counts: of the chase without a sight, of the search, of being down. */
  readonly timer: number;
  /** Where it last saw or heard the player. */
  readonly lastKnown: Place | undefined;
}

/** What the senses found this moment. */
export interface Percept {
  /** 0 to 1, from `sightOf` and `hearingOf`. */
  readonly sight: number;
  readonly hearing: number;
  readonly player: Place;
  /** Close enough to lay a hand on the player, with nothing between. */
  readonly canTouch: boolean;
  /** A bolt hit it just now. */
  readonly struck: boolean;
  /** It has got to where it was going: the last place known, or its round. */
  readonly arrived: boolean;
}

/** Times and awareness are added up in small steps: this keeps 0.1 × 10 from falling short of 1. */
const EPSILON = 1e-9;
const isOver = (timer: number) => timer <= EPSILON;

export const CALM: Mind = { state: 'patrolling', awareness: 0, timer: 0, lastKnown: undefined };

/** A mind a moment later, and whether the player is caught. */
export function think(mind: Mind, percept: Percept, seconds: number, t: GuardTuning = GUARDS): { mind: Mind; caught: boolean } {
  const { sight, hearing, player, canTouch, struck, arrived } = percept;
  if (struck) return { mind: { state: 'stunned', awareness: 1, timer: t.stunnedFor, lastKnown: player }, caught: false };
  if (mind.state === 'stunned') {
    const timer = mind.timer - seconds;
    // Up again, it looks for whoever shot it.
    return { mind: !isOver(timer) ? { ...mind, timer } : { state: 'searching', awareness: 0.7, timer: t.searchFor, lastKnown: mind.lastKnown }, caught: false };
  }

  const senses = sight > 0 || hearing > 0;
  const lastKnown = senses ? player : mind.lastKnown;
  // Hearing alone makes it look, but it gives chase only on what it has seen.
  let awareness = mind.awareness;
  if (sight > 0) awareness += t.noticeRate * sight * seconds;
  if (hearing > 0) awareness = Math.max(awareness, Math.min(0.95, awareness + t.hearRate * hearing * seconds));
  if (!senses) awareness -= t.forgetRate * seconds;
  awareness = Math.min(1, Math.max(0, awareness));
  if (awareness > 1 - EPSILON) awareness = 1;
  if (awareness < EPSILON) awareness = 0;

  if (mind.state === 'chasing') {
    if (canTouch) return { mind: { ...mind, lastKnown: player }, caught: true };
    if (sight > 0) return { mind: { state: 'chasing', awareness: 1, timer: t.loseAfter, lastKnown: player }, caught: false };
    const timer = mind.timer - seconds;
    // It has lost sight of them for too long: it goes to look where they were last.
    if (isOver(timer)) return { mind: { state: 'searching', awareness: 0.7, timer: t.searchFor, lastKnown }, caught: false };
    return { mind: { ...mind, timer, lastKnown }, caught: false };
  }
  if (awareness >= 1) return { mind: { state: 'chasing', awareness: 1, timer: t.loseAfter, lastKnown }, caught: false };

  switch (mind.state) {
    case 'patrolling':
    case 'returning':
      if (awareness >= t.suspicious - EPSILON) return { mind: { state: 'suspicious', awareness, timer: 0, lastKnown }, caught: false };
      if (mind.state === 'returning' && arrived) return { mind: { ...CALM, awareness }, caught: false };
      return { mind: { ...mind, awareness, lastKnown }, caught: false };
    case 'suspicious':
      // Sure enough that something is there: it goes to look.
      if (awareness >= 0.65) return { mind: { state: 'searching', awareness, timer: t.searchFor, lastKnown }, caught: false };
      if (awareness <= 0) return { mind: { state: 'returning', awareness: 0, timer: 0, lastKnown }, caught: false };
      return { mind: { ...mind, awareness, lastKnown }, caught: false };
    case 'searching': {
      // The search's time runs once it is there, or it would give up on the way.
      const timer = arrived && !senses ? mind.timer - seconds : mind.timer;
      if (isOver(timer)) return { mind: { state: 'returning', awareness: 0, timer: 0, lastKnown }, caught: false };
      return { mind: { state: 'searching', awareness: Math.max(awareness, t.suspicious), timer, lastKnown }, caught: false };
    }
  }
}
