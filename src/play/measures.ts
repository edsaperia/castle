// The prototypes' sizes, paces and times, in grid units (2 m each) and seconds. Ed has ruled none of them: they are
// first guesses, to be tried in the castle.
import { metres } from '../scale';

export const GRAVITY = metres(9.81);

/** A crossbow bolt leaves at about 55 m/s: slower than a real one, so that its fall can be seen over a court. */
export const BOLT_SPEED = metres(55);
export const BOLT_LENGTH = metres(0.38);
/** How far the head of a bolt goes into what it hits. */
export const BOLT_BITE = metres(0.05);
/** Seconds to span the bow again. */
export const RELOAD = 1.1;
/** Bolts the player starts with. Those shot can be picked up again. */
export const QUIVER = 12;
/** Bolts in the world at once, flying, stuck or lying: past this the oldest stuck one goes. */
export const MOST_BOLTS = 32;
/** A bolt still flying after this long has gone into the sky, and is let go. */
export const LONGEST_FLIGHT = 6;
/** Flight is worked out in steps no longer than this. */
export const FLIGHT_STEP = 1 / 120;

/** How far the grappling hook reaches. */
export const ROPE_RANGE = metres(18);
/** How far up from where the hook hits a wall a top is looked for, for it to catch on. */
export const EDGE_SEARCH = metres(0.9);
/** How far into the wall that top is looked for. */
export const EDGE_DEPTH = metres(0.2);
/** A hold lower than this over the feet is no use. */
export const LOWEST_HOLD = metres(1);
/** The rope pulls the player in at this pace. */
export const PULL_SPEED = metres(5);
/** Climbing up or down the rope. */
export const ROPE_CLIMB_SPEED = metres(1.2);
/** How hard the stick swings the player on the rope. */
export const SWING_PUSH = metres(3);
/** How quickly a swing dies away, as a share each second. */
export const SWING_DAMPING = 0.6;
/** The rope ties on at the chest. */
export const CHEST = metres(1.3);
/** The shortest the rope gets: the hands are this far below the hold. */
export const SHORTEST_ROPE = metres(0.7);
/** How far beyond the edge of a top the player stands, once pulled over it. */
export const OVER_THE_EDGE = metres(0.45);

/** How far beyond the body's side a hand reaches for a wall, and above the head for a ceiling. */
export const ARM_REACH = metres(0.35);
export const CEILING_REACH = metres(0.6);
export const CLIMB_SPEED = metres(0.7);
export const CEILING_SPEED = metres(0.6);
/** Clinging to a ceiling, the head is this far below it. */
export const HEAD_ROOM = metres(0.1);
/** Stamina is from 0 to 1. These are shares of it each second. */
export const WALL_TIRE = 1 / 14;
export const MOVING_TIRE = 1 / 28;
export const CEILING_TIRE = 1 / 7;
export const RECOVER = 1 / 3;
/** Below this the hands are too tired to grab. */
export const LEAST_TO_GRAB = 0.15;
/** How high a top can be over the feet and still be climbed on to from a wall. */
export const HIGHEST_MANTLE = metres(1.9);

/** How far the hands reach, to pick something up or put it down. */
export const HAND_REACH = metres(2.2);
/** A gentle throw. */
export const THROW_SPEED = metres(4.5);
export const THROW_LIFT = metres(1.5);
/** What is left of a thing's pace when it hits a wall. */
export const BOUNCE = 0.3;
/** Anything that falls further than this below the castle is lost. */
export const LOWEST = -200;
