// Every number of the bonk: coming up behind the guard who leads a friend off. None has been ruled on by Ed.
import { GUARDS, type GuardTuning } from '../../guards/tuning';
import { metres } from '../../scale';
import type { Round } from '../frame';

export interface Leading {
  /** How fast he goes with somebody by the scruff, and how long between his looks back, least and most. */
  readonly pace: number;
  readonly walks: readonly [number, number];
  /** How long he looks back for, and how far he sees then: as far as his light falls. */
  readonly looks: number;
  readonly reach: number;
  /** How sure he gets in a second, close by. */
  readonly notices: number;
}

export const LEADING: Readonly<Record<Round, Leading>> = {
  1: { pace: metres(0.45), walks: [7, 8.5], looks: 1.8, reach: metres(4), notices: 0.7 },
  2: { pace: metres(0.45), walks: [6.5, 8], looks: 2, reach: metres(4.2), notices: 0.8 },
  3: { pace: metres(0.5), walks: [6.3, 7.5], looks: 2.2, reach: metres(4.4), notices: 0.9 },
  4: { pace: metres(0.5), walks: [6, 7], looks: 2.3, reach: metres(4.5), notices: 1 },
  5: { pace: metres(0.5), walks: [5.8, 6.6], looks: 2.4, reach: metres(4.6), notices: 1.2 },
};

export const BONK = {
  /** It opens with a look at the two of them for so long; pushing the stick ends it sooner, but not before the other. */
  looksFor: 2.6,
  looksLeast: 0.8,
  /** He stops for so long before he looks round, which is what to watch for, and turns about in so long. */
  stops: 0.7,
  turns: 0.45,
  /** Startled by a noise, he is round in no time, and looks for so long. */
  startled: { turns: 0.3, looks: 2 },
  /** Within this of him, and behind him, he can be bonked. */
  reach: metres(1.2),
  /** Once it is asked for, whoever does it is brought to so far behind him, and it lands on his helmet so long after (`bonk`, docs/CREW.md); the whole of the movement takes the third. */
  from: metres(1),
  lands: 0.34,
  swings: 0.95,
  /** How far to the side of straight behind him still is behind, in radians. */
  behind: 1.2,
  /** They begin so far behind him. */
  startsBehind: metres(8),
  /** He is led past, from the first moment, for so long at least: else there is no room for it. */
  least: 26,
  /** How long he goes round and round, and down, before it is over. */
  falls: 2.4,
  /** A walk is heard as near as this, and creeping only this near. */
  hearWalking: metres(1.9),
  hearCreeping: metres(0.5),
} as const;

export const leadingTuning = (round: Round): GuardTuning => ({
  ...GUARDS, sightRange: LEADING[round].reach, sightHalfAngle: 0.7, noticeRate: LEADING[round].notices, catchReach: 0,
  hearRunning: metres(7), hearWalking: BONK.hearWalking, hearCreeping: BONK.hearCreeping, forgetRate: 0.35, suspicious: 0.2, searchFor: 1.5,
});
