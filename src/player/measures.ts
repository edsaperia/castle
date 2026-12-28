// The player's size and paces, in grid units and seconds.
import { metres } from '../scale';

export const EYE_HEIGHT = metres(1.6);
/** Head room needed: a little over the eye. */
export const BODY_HEIGHT = metres(1.75);
export const BODY_RADIUS = metres(0.25);
/** The highest step taken without stopping: about two stairs, or a high kerb. Anything taller is a wall. */
export const STEP_HEIGHT = metres(0.4);
/** The highest piece of furniture one hops up onto from its floor, uncrouched: a pew, a bed, a chest, a low table (#220). */
export const HOP_HEIGHT = metres(0.55);
export const WALK_SPEED = metres(1.4);
export const FAST_SPEED = metres(3.5);
/** Crouched: slow and quiet. */
export const CROUCH_SPEED = metres(0.9);
/** A jump leaves the ground this fast: 3.13 m/s, which rises half a metre. */
export const JUMP_SPEED = metres(Math.sqrt(2 * 9.81 * 0.5));
/** How far the eye comes down when crouched. */
export const CROUCH_DROP = metres(0.3);
/** How quickly the player gets up to speed and stops. */
export const ACCELERATION = metres(14);
export const GRAVITY = metres(9.81);
/** Falling gets no faster than this. */
export const FASTEST_FALL = metres(30);
/** On wings held open it comes down no faster than this: from a gallery a storey up that is some 14 m of flight. */
export const GLIDE_FALL = metres(1);
/** How far up or down the player can look. */
export const STEEPEST_LOOK = (85 * Math.PI) / 180;
/** Movement is worked out this many times a second, however often pictures are drawn. */
export const TICKS_PER_SECOND = 60;

/** Upright angle of view, in degrees. On a phone held sideways this shows about 100° across. */
export const FIELD_OF_VIEW = 60;
