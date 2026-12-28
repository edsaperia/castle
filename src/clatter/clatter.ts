// The things that can fall, while the player walks among them: touched at a walk one rocks, leant on or run into it goes
// over in pieces, and lies there. Plain numbers, in ticks of the walk. Places are the drawing's: y up, in grid units.
//
// The player's own movement knows nothing of them, so that nothing it does to help the body round a corner steers anybody
// round one of these, or into one: each tick is taken first, and then put right here.
import type { Level } from '../player/level';
import { BODY_RADIUS } from '../player/measures';
import { pushOut, type Player } from '../player/movement';
import { createRng, type Rng } from '../rng';
import { FALLS, type FallKind } from './kinds';
import { fallOf, type Lying, type Strewn } from './pieces';
import { OUTSIDE, ROCK, TOUCH } from './measures';

export interface Vec { readonly x: number; readonly y: number; readonly z: number }

export interface Placed {
  readonly kind: FallKind;
  /** Its foot, and which way it is turned. */
  readonly at: Vec;
  readonly turn: number;
  /** The room it stands in, whose lamps light it. */
  readonly room?: string;
  /** Whether that is under the sky, where a crash is heard further. */
  readonly isOutside?: boolean;
}

/** How far its crash is heard, in grid units: further under the sky. */
export const carriesOf = ({ kind, isOutside }: Pick<Placed, 'kind' | 'isOutside'>): number => FALLS[kind].carries * (isOutside ? OUTSIDE : 1);

/** Something to be heard, seen on a face, and counted. */
export interface ClatterEvent {
  readonly kind: 'rocks' | 'goes over' | 'lands' | 'still';
  readonly of: number;
  readonly at: Vec;
  /** For a piece that lands: which, and how hard, 0 to 1. For a rock, how near it came to going over. */
  readonly shape?: string;
  readonly hard?: number;
}

export interface Fallible {
  readonly placed: Placed;
  /** Leaning over by so much, along the level way `away`. */
  readonly lean: number;
  readonly away: readonly [x: number, z: number];
  readonly isOver: boolean;
  /** Every piece where it is, in the order of its kind's pieces, and then its shards. */
  readonly pieces: readonly Lying[];
}

export interface Clatter {
  readonly things: readonly Fallible[];
  /** How many are over. */
  readonly broken: number;
  /** One tick of the walk, already taken: gives the player back, stopped or slowed by what they met. */
  settle(before: Player, after: Player): Player;
  /** Lets time pass for what rocks and falls, a tick. */
  tick(seconds: number): void;
  /** What has happened since it was last asked. */
  heard(): readonly ClatterEvent[];
  /** Takes away those that still stand where they are not wanted, for as long as this castle is played. */
  clear(isUnwanted: (at: Vec) => boolean): void;
  /** All of it standing again. */
  reset(): void;
}

interface Own { placed: Placed; lean: number; pace: number; away: [number, number]; leaning: number; isTouched: boolean; fallen: Strewn | undefined; rng: Rng }

export function createClatter(first: readonly Placed[], level: Level, seed: number): Clatter {
  let placed = first;
  const fresh = (): Own[] => placed.map((one, i) => ({ placed: one, lean: 0, pace: 0, away: [0, -1], leaning: 0, isTouched: false, fallen: undefined, rng: createRng(seed * 131 + i) }));
  let all = fresh();
  let events: ClatterEvent[] = [];
  /** How much longer whoever had the last one over flinches. */
  let flinching = 0;
  const tell = (event: ClatterEvent) => { events.push(event); };

  function goOver(i: number, by: number, onward?: readonly [number, number]) {
    const own = all[i];
    if (own.fallen) return;
    tell({ kind: 'goes over', of: i, at: own.placed.at, hard: by });
    flinching = TOUCH.flinches;
    own.fallen = fallOf(own.placed, own.away, by, own.lean, level, own.rng, onward);
  }

  /** Which way it goes, for somebody who runs into it that way: to the side that it was hit on, and straight on to the right, where the camera is. */
  function awayFrom({ at }: Placed, [nx, nz]: readonly [number, number], vx: number, vz: number): [number, number] {
    const pace = Math.hypot(vx, vz);
    // How far to the right of the way they were going it is.
    const right = Math.asin(Math.max(-1, Math.min(1, (-vz * nx + vx * nz) / pace)));
    const first = right < -0.15 ? -1 : 1;
    for (const side of [first, -first]) {
      const turn = side * Math.max(0, TOUCH.goesAside - Math.max(0, side * right));
      const [x, z] = [nx * Math.cos(turn) - nz * Math.sin(turn), nz * Math.cos(turn) + nx * Math.sin(turn)];
      if (!level.cast?.(at.x, at.y + 0.3, at.z, x, 0, z, TOUCH.needs)) return [x, z];
    }
    return [nx, nz];
  }

  return {
    get things() {
      return all.map((own): Fallible => ({ placed: own.placed, lean: own.lean, away: own.away, isOver: own.fallen !== undefined, pieces: own.fallen?.pieces ?? NONE }));
    },
    get broken() { return all.filter(({ fallen }) => fallen).length; },

    settle(before, after) {
      let player = after;
      if (flinching > 0) {
        flinching -= 1 / 60;
        const slower = Math.min(1, TOUCH.flinching / (Math.hypot(player.vx, player.vz) || 1));
        player = { ...player, vx: player.vx * slower, vz: player.vz * slower };
      }
      all.forEach((own, i) => {
        const { at, kind } = own.placed;
        const { radius, height } = FALLS[kind];
        if (own.fallen || player.y > at.y + height || player.y < at.y - 0.6) return;
        const [dx, dz] = [at.x - player.x, at.z - player.z];
        const far = Math.hypot(dx, dz);
        const reach = radius + BODY_RADIUS;
        if (far >= reach) {
          if (far > reach + 0.02) own.isTouched = false;
          return;
        }
        const n: [number, number] = far > 1e-6 ? [dx / far, dz / far] : [0, -1];
        // How fast it was gone at, and not how fast the touch lets one go.
        const into = Math.max(0, player.vx * n[0] + player.vz * n[1]);
        const pace = Math.hypot(player.vx, player.vz);
        const isRunning = pace > TOUCH.runs;
        if (!player.crouching && into > TOUCH.least) {
          own.away = n;
          if (isRunning && into >= TOUCH.hits) {
            own.away = awayFrom(own.placed, n, player.vx, player.vz);
            goOver(i, Math.min(1, 0.45 + into / 2), [player.vx / pace, player.vz / pace]);
            const back = into * TOUCH.throwsBack;
            player = { ...player, vx: player.vx * TOUCH.staggers - n[0] * back, vz: player.vz * TOUCH.staggers - n[1] * back };
            return;
          }
          if (!own.isTouched) {
            own.pace += TOUCH.rocks * into;
            tell({ kind: 'rocks', of: i, at, hard: Math.min(1, into / 0.7) });
          }
          own.leaning += 1 / 60;
          own.isTouched = true;
          if (own.leaning > TOUCH.leans) {
            goOver(i, 0.35);
            return;
          }
        }
        // It stands in the way: out to its side, if the walls leave room there, and else back to where one was.
        const to = { x: at.x - n[0] * (reach + 1e-4), z: at.z - n[1] * (reach + 1e-4) };
        const free = pushOut(level, to.x, player.y, to.z);
        const isClear = free && Math.hypot(at.x - free.x, at.z - free.z) > reach - 0.01;
        player = { ...player, ...(isClear ? free : { x: before.x, z: before.z }) };
      });
      return player;
    },

    tick(seconds) {
      all.forEach((own, i) => {
        if (own.fallen) {
          for (const { shape, hard, at, isLast } of own.fallen.tick(seconds)) tell({ kind: isLast ? 'still' : 'lands', of: i, at, shape, hard });
          return;
        }
        if (!own.isTouched) own.leaning = Math.max(0, own.leaning - seconds);
        if (own.lean === 0 && own.pace === 0 && own.leaning === 0) return;
        // Leant on, it leans as well as rocks.
        const rest = ROCK.leansTo * Math.min(1, own.leaning / TOUCH.leans);
        const often = 2 * Math.PI * ROCK.often;
        own.pace += (-(own.lean - rest) * often * often - own.pace * 2 * ROCK.dies) * seconds;
        own.lean += own.pace * seconds;
        if (own.lean > ROCK.over) goOver(i, 0.4);
        else if (own.leaning === 0 && Math.abs(own.lean) < 0.002 && Math.abs(own.pace) < 0.01) [own.lean, own.pace] = [0, 0];
      });
    },

    heard() {
      const now = events;
      events = [];
      return now;
    },
    clear(isUnwanted) {
      const isKept = ({ placed: one, fallen }: Own) => fallen !== undefined || !isUnwanted(one.at);
      all = all.filter(isKept);
      placed = placed.filter((one) => !isUnwanted(one.at));
    },
    reset() {
      all = fresh();
      events = [];
      flinching = 0;
    },
  };
}
const NONE: readonly Lying[] = [];
