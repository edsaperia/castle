// Every number that decides how a heist's plan is made and timed, in one place for tuning. Times are in seconds, lengths
// in grid units (1 = 2 m).
import { metres } from '../scale';
import { WALK_SPEED } from '../player/measures';
import type { Height, StopPurpose } from '../recipe/criticalRoute';

export const HEIST = {
  /** Target times are worked out at the player's walking pace, 1.4 m/s: a player who runs has time in hand. */
  pace: WALK_SPEED,
  /** On top of the walk, for each kind of beat: to find the place, and to do what is asked there. */
  allowance: { walk: 12, 'pick up': 18, out: 6, spring: 20, unbar: 10, break: 8, mend: 10, key: 10, pass: 6, unlatch: 8 } as Record<string, number>,
  /** With its walks to be short: one longer than this is two beats, with a room in its middle, of which neither half is more than such a share of it. 50 m. */
  longWalk: metres(36),
  half: 0.8,
  /** How many beats a plan has, the great prize's among them, if the castle has rooms enough. */
  beats: 6,
  /** A castle that has fewer of its heist's beats than this share is passed over for the next seed's, and so is one with no window to climb to, but only so many times. */
  leastGiven: 0.5,
  castlesTried: 5,
  /** One whose friend cannot be sprung is no castle for that heist, and so many are tried for one that has a jail. */
  jailsTried: 12,
  /** Seconds on the countdown to begin with (countdown.ts), at the usual *How hard*; the music's levels are shares of it. */
  inHand: 30,
  /** A thing is picked up within this reach of the feet, on the same floor: 1.4 m, for a book lies in the middle of a table 1.6 m deep. */
  reach: 0.7,
  /** And past the edge of what it stands on, 1.9 m, with no wall between (inReach.ts). The plan has them stand nearer. */
  reachOver: 0.95,
  /** What each bolt gone wide costs in a minigame, or each time a guard hears: the crew keep still until it is quiet again. */
  hush: 3,
  /** The hour the first beat is set at, and how long each takes in the story, in hours. */
  firstHour: 23,
  /** At most this many things are named on the way to a place, so that a line stays short. */
  mostOnTheWay: 2,
};

/** One round of a heist: a few beats at one depth of the castle, after which the whole crew leaves or goes on (Ed, 2026-12-27). */
export interface Round {
  /** How many beats it has, at least and at most. The great prize is the last beat of the last. */
  beats: readonly [least: number, most: number];
  /** How deep in the castle: how high up its rooms are. */
  height: Height;
  /** What its rooms are for, the smaller prizes first. */
  rooms: readonly StopPurpose[];
  /** The share of each kind's allowance that is left. The walk itself is always given its whole time. */
  allowance: number;
}

/** "Encounters get faster and harder" (Ed, 2026-12-27). */
export const ROUNDS: readonly Round[] = [
  { beats: [2, 3], height: 'ground', rooms: ['kitchen', 'stables', 'great hall', 'guard room'], allowance: 1 },
  { beats: [2, 3], height: 'low', rooms: ['chapel', 'library', 'games room', 'portrait gallery'], allowance: 0.8 },
  { beats: [2, 3], height: 'high', rooms: ['study', 'bath room', 'best bedchamber'], allowance: 0.6 },
];

/** The longest that a picture at the tavern's table or in the flight may take, in milliseconds: 20 a second (#267). */
export const SPARE_PICTURE = 50;
/** Where the rest of the page takes longer than that already, the most that the plan has of a picture, in milliseconds. */
export const SPARE_MOST = 250;

/**
 * How long each picture gives to making the plan, in milliseconds: 4, or where pictures come slowly an eighth of the time
 * from one to the next, up to 60, which a slow phone does not notice and has its plan by several times sooner. While
 * nothing can be played (`isSpare`: at the tavern's table, in the flight, and anywhere until the plan is made), all of the
 * picture but what the rest of the page took of the last (`rest`), so that it still comes 20 a second, but never less
 * than 8; and where the rest takes longer than that already, as long as the rest, up to 250 (#267). The narrator's words are not cut by it, for each line is given to the speaker whole.
 */
export const planningShare = (sinceLast: number, isSpare = false, rest = sinceLast) => (isSpare ? (rest < SPARE_PICTURE ? Math.max(8, SPARE_PICTURE - rest) : Math.min(SPARE_MOST, rest)) : Math.max(4, Math.min(60, sinceLast / 8)));
