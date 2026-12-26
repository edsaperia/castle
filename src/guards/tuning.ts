// Every number that decides how the guards play, in one place for tuning. Lengths are in grid units (1 = 2 m) through
// `metres`, times in seconds. They are set so that a player on a phone's stick can get away: a running player is faster
// than a chasing guard, and a guard needs a moment to be sure of what it saw.
import { metres } from '../scale';

export const GUARDS = {
  /** One guard for this many places to stand in the castle, and never fewer or more than these. */
  cellsPerGuard: 70,
  fewest: 2,
  most: 6,

  /** Paces. The player walks at 1.4 m/s and runs at 3.5 m/s. */
  patrolSpeed: metres(1.1),
  searchSpeed: metres(1.8),
  chaseSpeed: metres(2.9),
  /** How fast a guard turns, in radians a second. */
  turnSpeed: 4,
  /** How long a guard stands at each post of its patrol, looking about. */
  postWait: 2.5,

  /** How far a guard sees in full light, and half the angle of its cone of sight. */
  sightRange: metres(18),
  sightHalfAngle: (50 * Math.PI) / 180,
  /** From the guard's feet. The player is looked at at the chest. */
  eyeHeight: metres(1.65),
  chestHeight: metres(1.3),

  /** How sure a guard gets each second, at the closest and in full light (1 is sure). */
  noticeRate: 1.6,
  /** And how fast it forgets, each second, once nothing is seen or heard. */
  forgetRate: 0.22,
  /** At this much it turns and looks; at 1 it gives chase. */
  suspicious: 0.3,

  /** How light it is, 0 to 1, where the player stands: by day and by night, outdoors and in. */
  light: { dayOutside: 1, nightOutside: 0.28, dayInside: 0.6, nightInside: 0.38 },
  /** The player's own candle makes them easier to see, the more so the darker it is. */
  carriedLight: 0.3,
  /** Within this reach, a guard's own lantern lights the player as much as day. */
  lanternReach: metres(5),
  /** Never quite invisible. */
  darkest: 0.12,

  /** Running is heard this far, through walls at half the reach; walking only very near. */
  hearRunning: metres(11),
  hearWalking: metres(2.5),
  hearRate: 0.9,

  /**
   * A crouched player (`player.crouching`, from the fox's crouch) is a smaller target, seen this share as far off and
   * looked at lower down, and creeping is heard only this near.
   */
  crouchedSight: 0.65,
  crouchedChest: metres(0.8),
  hearCreeping: metres(1),

  /** A chasing guard that has not seen the player for this long goes to search where it last did. */
  loseAfter: 5,
  /** How long it searches there before going back to its patrol. */
  searchFor: 8,
  /** How long a guard is down after a bolt hits it. */
  stunnedFor: 6,
  /** Within this, and on the same level, the player is caught. */
  catchReach: metres(1),
  catchHeight: metres(1.2),
  /** Within this, seeing the player, a chasing guard leaves the paths and walks straight at them. */
  directReach: metres(8),

  /** A guard's body, for bolts. */
  radius: metres(0.3),
  height: metres(1.8),

  /** The senses are worked out this many times a second, which is plenty and spares a phone. */
  sensesPerSecond: 10,
  /** Guards further than this from the player are not looked at closely at all. */
  awakeReach: metres(60),
  /** How long "Caught!" shows. */
  caughtFor: 1.8,
};

export type GuardTuning = typeof GUARDS;
