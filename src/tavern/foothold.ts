// Where the flight from the tavern ends: a stretch of the castle's outside wall, with a wall-walk on top if it can be, and with the fox part of
// the way up it, and how the player climbs the rest. It is a plain climb, for now: the minigame of the climb (#113) knows
// where it begins too, and is to take this one's place.
import { isRoom } from '../castle/storeys';
import type { OpenCastle } from '../castle/createCastle';
import type { Point } from '../grid/grid';
import { climbTick, type Grip } from '../play/climb';
import type { Level } from '../player/level';
import { BODY_HEIGHT, BODY_RADIUS } from '../player/measures';
import type { Player, Wish } from '../player/movement';
import type { View } from '../player/walk';

export interface Foothold {
  /** The one on the wall, facing it, in the drawing's coordinates. */
  readonly player: Player;
  /** The way out of the wall. */
  readonly out: { readonly x: number; readonly z: number };
}

/**
 * Where the camera is while somebody climbs: straight out from the wall, 4.6 m, and looking a little up, so that the climber
 * is low in the picture and what they climb to is over them.
 */
export function climbView({ out }: Pick<Foothold, 'out'>, { x, y, z }: { x: number; y: number; z: number }): View {
  return { x: x + out.x * CAMERA_OUT, y: y + 0.62, z: z + out.z * CAMERA_OUT, yaw: Math.atan2(out.x, out.z), pitch: 0.17 };
}
const CAMERA_OUT = 2.3;

const TICK = 1 / 60;
const UP: Wish = { forward: 1, right: 0, fast: false };
/** A climb longer than this, in seconds, is not worth trying to the end. */
const LONGEST = 40;
/** How much of the wall is below the fox as the player takes it over, and the most left above, 8 m, which is some eleven seconds' climb. */
const BELOW = 0.4;
const MOST_ABOVE = 4;
/** The free air wanted out from the wall, for the camera and for the flight in: 7 m. */
const AIR = 3.5;
/** The gate's own walls are not climbed: guards stand there. 10 m. */
const FROM_GATE = 5;
/** Along each stretch of wall, the places tried, as shares of it. */
const PLACES = [0.5, 0.3, 0.7];
/** No more places than this are climbed to try them. */
const TRIED = 20;

/** One tick of the climb. What would make the paws lose the wall is not done, so nobody falls; the top is climbed over. */
export function climbOn(level: Level, player: Player, grip: Grip, lowest: number, wish: Wish): { player: Player; grip: Grip | undefined } {
  // The paws never tire: it is a way in, not a trial.
  const next = climbTick(level, player, grip, 1, wish, TICK);
  if (next.grip?.on === 'wall') return next.player.y < lowest ? { player, grip } : { player: next.player, grip: next.grip };
  return next.player.standing && next.player.y > player.y ? { player: next.player, grip: undefined } : { player, grip };
}

/** Climbs straight up from a place, as a player would who only pushes forward: how many seconds it takes to stand on top, and how high that is, if it can be done. */
export function climbUp(level: Level, foothold: Foothold): { seconds: number; height: number } | undefined {
  let { player } = foothold;
  let grip: Grip | undefined = { on: 'wall', out: { ...foothold.out, y: 0 } };
  for (let ticks = 1; ticks < LONGEST / TICK; ticks++) {
    const before = player.y;
    ({ player, grip } = climbOn(level, player, grip, -Infinity, UP));
    if (!grip) return { seconds: ticks * TICK, height: player.y };
    if (player.y <= before + 1e-6) return undefined;
  }
  return undefined;
}

/** Does a search to its end, at once. */
export function atOnce<T>(search: Generator<void, T>): T {
  for (;;) {
    const { done, value } = search.next();
    if (done) return value;
  }
}

/**
 * The best stretch of wall to climb in by, with air before it: the nearest to a place inside, if one is given, or else a high
 * one away from the gate. Castles may have none. It stops
 * every so often, for the page to draw a picture.
 */
export function* findFoothold({ dressed: { storeys }, plan, level }: Pick<OpenCastle, 'dressed' | 'plan' | 'level'>, inside?: { x: number; z: number }): Generator<void, Foothold | undefined> {
  const along = (a: Point, b: Point, share: number): Point => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];
  const gate = along(plan.gate.edge[0], plan.gate.edge[1], 0.5);
  const found: { foothold: Foothold; worth: number; walk: number }[] = [];
  for (const cell of storeys.cells.values()) {
    if (storeys.isInside(cell.id) || storeys.isOverChannel(cell.id)) continue;
    for (const side of cell.sides) {
      let high = 0;
      while (storeys.at(high + 1, side.beyond) === 'solid') high++;
      const top = storeys.at(high + 1, side.beyond);
      // A wall-walk to come out on is best; the bare top of a wall will do.
      const hasWalk = isRoom(top) && top.kind === 'wallWalk';
      if (high === 0 || (top !== undefined && !hasWalk)) continue;
      yield;
      const face = along(side.from, side.to, 0.5);
      const away = [cell.centre[0] - face[0], cell.centre[1] - face[1]];
      const size = Math.hypot(away[0], away[1]);
      const out = { x: away[0] / size, z: -away[1] / size };
      const far = Math.hypot(face[0] - gate[0], face[1] - gate[1]);
      if (far < FROM_GATE) continue;
      for (const share of PLACES) {
        const [x, y] = along(side.from, side.to, share);
        const walk = high * 2;
        const ground = level.surfaceBelow(x + out.x * 0.6, -y + out.z * 0.6, walk, -30) ?? 0;
        const foot = Math.max(ground + (walk - ground) * BELOW, walk - MOST_ABOVE);
        const near = level.nearest(x + out.x * 0.7, -y + out.z * 0.7, foot + 0.4, foot + BODY_HEIGHT, 1.2);
        if (!near || near.distance < BODY_RADIUS) continue;
        // Up against it, as the climb holds a body.
        const step = near.distance - BODY_RADIUS - 0.02;
        const at = { x: x + out.x * 0.7 + (near.dx / near.distance) * step, z: -y + out.z * 0.7 + (near.dz / near.distance) * step };
        const isOpen = [0, 0.9, -0.9].every((turn) => {
          const [c, s] = [Math.cos(turn), Math.sin(turn)];
          return !level.cast?.(at.x + out.x * 0.3, foot + 0.8, at.z + out.z * 0.3, out.x * c - out.z * s, 0.15, out.x * s + out.z * c, AIR);
        });
        if (!isOpen) continue;
        const player: Player = { x: at.x, y: foot, z: at.z, yaw: Math.atan2(out.x, out.z), pitch: 0, vx: 0, vy: 0, vz: 0, standing: false };
        found.push({ foothold: { player, out }, worth: (hasWalk ? 100 : 0) + (inside ? -3 * Math.hypot(at.x - inside.x, at.z - inside.z) : (walk - ground) * 3 + Math.min(far, 14) * 0.3), walk });
      }
    }
  }
  found.sort((a, b) => b.worth - a.worth);
  // The top is a merlon as a rule, with the wall-walk a step down behind it.
  for (const { foothold, walk } of found.slice(0, TRIED)) {
    yield;
    if ((climbUp(level, foothold)?.height ?? -Infinity) > walk - 0.1) return foothold;
  }
  return undefined;
}
