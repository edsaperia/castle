// A walk through a level in real time: whole ticks as the time comes in, and the view between them.
import type { Level } from './level';
import { CROUCH_DROP, EYE_HEIGHT, STEP_HEIGHT, TICKS_PER_SECOND } from './measures';
import { look, tick, type Player, type Wish } from './movement';

/** Where to draw from. */
export interface View {
  readonly x: number;
  /** The eye's height. */
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
  /** How far the eye is below where it is standing, as when crouched. */
  readonly lowered?: number;
  /** The height of what it is right over, where that is nearer below it than a player's eye is over their feet: which floor it is on goes by it. */
  readonly over?: number;
  /** Where what is in sight is worked out from, all round, if not from the eye: inside a room whose lid is off (`castle/lid.ts`). */
  readonly sightFrom?: { readonly x: number; readonly y: number; readonly z: number };
  /** And from these too, all round, with it: in each room of a board that reaches across several (Dog's push on cells). */
  readonly alsoFrom?: readonly { readonly x: number; readonly y: number; readonly z: number }[];
  /** Above 1, narrower than the page's own view, as from far off: so many times. */
  readonly zoom?: number;
  /** Its zoom may be under 1, for a picture wider than the page's own; without this, one under 1 counts as 1. */
  readonly isWide?: boolean;
}

export interface Walk {
  readonly player: Player;
  /** Turns the head at once, by radians to the left and up. */
  look(left: number, up: number): void;
  /** Lets time pass with one wish held. `own`, if given, takes the place of walking in each tick (a prototype's climb, say). */
  advance(seconds: number, wish: Wish, own?: (player: Player) => Player): void;
  /** What puts each tick of walking right for things that this level knows nothing of, such as one that can be knocked over. */
  settle?: (before: Player, after: Player) => Player;
  view(): View;
}

const TICK = 1 / TICKS_PER_SECOND;
/** After a pause longer than this (a hidden page, say) the walk just goes on from where it was. */
export const LONGEST_CATCH_UP = 0.25;
/** The share of a step's height the eye has still to climb after one tick. It climbs smoothly while the feet jump. */
const EYE_LAG = Math.exp(-12 * TICK);
/** The share of a crouch, up or down, still to go after one tick. */
const CROUCH_LAG = Math.exp(-10 * TICK);

export function createWalk(level: Level, start: Player): Walk {
  let before = start;
  let player = start;
  let waiting = 0;
  // How far the eye is above or below its place over the feet, before and after the last tick.
  let [lagBefore, lag] = [0, 0];
  // How far the eye is down for a crouch, before and after the last tick.
  let [lowBefore, low] = [0, 0];
  /** A jump pressed in a picture too short for a tick waits for the next tick. */
  let isJumpWaiting = false;

  return {
    get player() { return player; },
    look(left, up) { player = look(player, left, up); },
    advance(seconds, wish, own) {
      waiting += Math.min(seconds, LONGEST_CATCH_UP);
      if (wish.jump) isJumpWaiting = true;
      while (waiting >= TICK - 1e-9) {
        waiting -= TICK;
        [before, lagBefore] = [player, lag];
        player = own ? own(player) : tick(level, player, { ...wish, jump: isJumpWaiting });
        if (!own && this.settle) player = this.settle(before, player);
        isJumpWaiting = false;
        const step = before.standing && player.standing ? player.y - before.y : 0;
        lag = Math.min(STEP_HEIGHT, Math.max(-STEP_HEIGHT, lag - step)) * EYE_LAG;
        lowBefore = low;
        low = (player.crouching ? CROUCH_DROP : 0) + (low - (player.crouching ? CROUCH_DROP : 0)) * CROUCH_LAG;
      }
    },
    view() {
      const k = Math.max(0, waiting / TICK);
      const between = (a: number, b: number) => a + (b - a) * k;
      return {
        x: between(before.x, player.x),
        y: between(before.y + lagBefore - lowBefore, player.y + lag - low) + EYE_HEIGHT,
        z: between(before.z, player.z),
        yaw: player.yaw,
        pitch: player.pitch,
        lowered: between(lowBefore, low),
      };
    },
  };
}
