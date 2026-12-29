// Every number of the scene past the guards, in one place for tuning. None has been ruled on by Ed.
import { GUARDS, type GuardTuning } from '../../guards/tuning';
import { metres } from '../../scale';
import type { Round } from '../frame';

export interface Watching {
  /** How many guards there are. */
  readonly guards: 1 | 2;
  /** How far one sees, which is as far as his lantern's light is drawn on the floor, and half the angle of it. */
  readonly reach: number;
  readonly halfAngle: number;
  /** How fast he walks his round. */
  readonly pace: number;
  /** How long he stands at each end of it, least and most. */
  readonly stands: readonly [number, number];
  /** How sure he gets in a second, close by: from his ? to his ! is eight tenths of it. */
  readonly notices: number;
  /** The found way past stays unseen by somebody this many seconds early or late at any step of it. */
  readonly margin: number;
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Harder with each round: they see further, stand for less long, and from round 3 there may be two of them. */
export const WATCHING: Readonly<Record<Round, Watching>> = {
  1: { guards: 1, reach: metres(6), halfAngle: radians(30), pace: metres(0.8), stands: [4.5, 6], notices: 0.65, margin: 1.5 },
  2: { guards: 1, reach: metres(7), halfAngle: radians(34), pace: metres(0.9), stands: [3.5, 5], notices: 0.75, margin: 1.2 },
  3: { guards: 2, reach: metres(7), halfAngle: radians(34), pace: metres(0.9), stands: [3.5, 5], notices: 0.8, margin: 1 },
  4: { guards: 2, reach: metres(8), halfAngle: radians(38), pace: metres(1), stands: [3, 4.5], notices: 0.9, margin: 0.8 },
  5: { guards: 2, reach: metres(9), halfAngle: radians(42), pace: metres(1.1), stands: [2.5, 4], notices: 1, margin: 0.6 },
};

export const EVADE = {
  /** How far a guard turns his head to each side while he stands, and how long once there and back takes him. */
  headTurn: radians(28),
  headSweep: 3.4,
  /** How fast he turns about, in radians a second. */
  turns: 2.6,
  /** The found way is walked at this share of the walking pace, so that nobody has to hurry. */
  strolls: 0.9,
  /** A run is heard this far off, a walk this near, and creeping only this near. */
  hearRunning: metres(7),
  hearWalking: metres(2.2),
  hearCreeping: metres(0.9),
  /** Sure that there was something, he looks that way for so long after he last saw or heard it. */
  searches: 3,
  /** Out of their sight behind them, his boots and his voice are heard so much louder, and as loud as close by from so far off: it is all that tells what he does. */
  behind: { from: 1.1, loud: 1.7, near: metres(4) },
  /** Caught: how long he holds them up by the scarf, and what is lost on the clock beside it. */
  heldFor: 2.1,
  caughtCosts: 6,
  /** Where another of the crew can come for them, he holds them up for so long, and then leads them off. */
  takenFor: 3.4,
  /** It opens with a look at the way out for so long; pushing the stick ends it sooner, but not before the other. */
  looksFor: 2.6,
  /** Where he and the way out are not in one picture, it looks at him until the first share of that, and at the way out from the second. */
  looksAtHim: [0.45, 0.7],
  looksLeast: 0.7,
  /** Whoever walks straight on is seen, if they set off within so long of that look's end. */
  mustWait: 1.5,
  /**
   * At his dinner he half turns once, his mouth full, as they go by: when they are within so much of as near as their way comes to him.
   * He leaves off eating for so long first, turns after them but no further than so many radians, and looks for so long. He sees only what moves, but that sooner than another would.
   */
  halfTurn: { within: metres(1.2), notices: 1.8, listens: 0.7, most: 2.4, looks: 1.7 },
  /** With the draught in his cup: so long after the opening look he is thirsty, if nothing is the matter; and he drinks for so long, as his movement `drinks` does, before he drops. */
  cup: { waits: 3, drinks: 2.4, /** And so long he is seen as he goes down, if he is seen from close by. */ drops: 1.7 },
  /** Out of the scene, by another way, once so far from anywhere in it. */
  leash: metres(6),
} as const;

/** What a guard here sees, hears and makes of it, by the round, in the guards' own terms. */
export const tuningOf = (round: Round): GuardTuning => {
  const own = WATCHING[round];
  return {
    ...GUARDS,
    sightRange: own.reach, sightHalfAngle: own.halfAngle, noticeRate: own.notices,
    hearRunning: EVADE.hearRunning, hearWalking: EVADE.hearWalking, hearCreeping: EVADE.hearCreeping,
    // Right beside him, facing away, he hears them rather than knows it.
    catchReach: metres(0.6),
    forgetRate: 0.4,
    // Sooner than elsewhere, so that a glimpse is answered at once, and there is longer to get out of his light.
    suspicious: 0.2,
    searchFor: EVADE.searches,
  };
};
