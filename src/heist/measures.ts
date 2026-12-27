// Every number that decides how a heist's plan is made and timed, in one place for tuning. Times are in seconds, lengths
// in grid units (1 = 2 m).
import { WALK_SPEED } from '../player/measures';

export const HEIST = {
  /** Target times are worked out at the player's walking pace, 1.4 m/s: a player who runs has time in hand. */
  pace: WALK_SPEED,
  /** On top of the walk, for each kind of beat: to find the place, and to do what is asked there. */
  allowance: { walk: 12, 'pick up': 18 } as Record<string, number>,
  /** How many beats a plan has, the crown's among them, if the castle has rooms enough. */
  beats: 6,
  /** So far behind in all, and the plan is blown. */
  blownAfter: 30,
  /** A thing is picked up within this reach of the feet, on the same floor: 1.2 m. */
  reach: 0.6,
  /** The hour the first beat is set at, and how long each takes in the story, in hours. */
  firstHour: 23,
  /** At most this many things are named on the way to a place, so that a line stays short. */
  mostOnTheWay: 2,
};
