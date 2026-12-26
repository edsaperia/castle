// A walk through a level in real time: whole ticks as the time comes in, and the view between them.
import type { Level } from './level';
import { EYE_HEIGHT, STEP_HEIGHT, TICKS_PER_SECOND } from './measures';
import { look, tick, type Player, type Wish } from './movement';

/** Where to draw from. */
export interface View {
  readonly x: number;
  /** The eye's height. */
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
}

export interface Walk {
  readonly player: Player;
  /** Turns the head at once, by radians to the left and up. */
  look(left: number, up: number): void;
  /** Lets time pass with one wish held. `own`, if given, takes the place of walking in each tick (a prototype's climb, say). */
  advance(seconds: number, wish: Wish, own?: (player: Player) => Player): void;
  view(): View;
}

const TICK = 1 / TICKS_PER_SECOND;
/** After a pause longer than this (a hidden page, say) the walk just goes on from where it was. */
const LONGEST_CATCH_UP = 0.25;
/** The share of a step's height the eye has still to climb after one tick. It climbs smoothly while the feet jump. */
const EYE_LAG = Math.exp(-12 * TICK);

export function createWalk(level: Level, start: Player): Walk {
  let before = start;
  let player = start;
  let waiting = 0;
  // How far the eye is above or below its place over the feet, before and after the last tick.
  let [lagBefore, lag] = [0, 0];

  return {
    get player() { return player; },
    look(left, up) { player = look(player, left, up); },
    advance(seconds, wish, own) {
      waiting += Math.min(seconds, LONGEST_CATCH_UP);
      while (waiting >= TICK - 1e-9) {
        waiting -= TICK;
        [before, lagBefore] = [player, lag];
        player = own ? own(player) : tick(level, player, wish);
        const step = before.standing && player.standing ? player.y - before.y : 0;
        lag = Math.min(STEP_HEIGHT, Math.max(-STEP_HEIGHT, lag - step)) * EYE_LAG;
      }
    },
    view() {
      const k = Math.max(0, waiting / TICK);
      const between = (a: number, b: number) => a + (b - a) * k;
      return {
        x: between(before.x, player.x),
        y: between(before.y + lagBefore, player.y + lag) + EYE_HEIGHT,
        z: between(before.z, player.z),
        yaw: player.yaw,
        pitch: player.pitch,
      };
    },
  };
}
