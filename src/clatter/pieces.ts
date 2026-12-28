// How a thing that has gone over comes apart: each piece goes with the rest until it comes away, and then flies, bounces on
// the floor and off the walls, and comes to lie. A helmet rolls on, a lid rings down flat, a vase breaks. Plain numbers.
import type { Level } from '../player/level';
import { metres } from '../scale';
import type { Rng } from '../rng';
import type { Placed, Vec } from './clatter';
import { FALLS, type Piece, type PieceShape } from './kinds';
import { FALL } from './measures';

/** A piece as it is drawn: its middle, and how it is turned, as a quaternion. */
export interface Lying { readonly shape: PieceShape; readonly x: number; readonly y: number; readonly z: number; readonly turn: readonly [number, number, number, number]; readonly size: number }

export interface Landed { readonly shape: PieceShape; readonly at: Vec; readonly hard: number; readonly isLast: boolean }
export interface Strewn { readonly pieces: readonly Lying[]; tick(seconds: number): readonly Landed[] }

type Turn = [number, number, number, number];
const times = ([ax, ay, az, aw]: Turn, [bx, by, bz, bw]: Turn): Turn => [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
const about = (x: number, y: number, z: number, by: number): Turn => { const s = Math.sin(by / 2); return [x * s, y * s, z * s, Math.cos(by / 2)]; };
const turned = (turn: Turn, x: number, y: number, z: number): [number, number, number] => {
  const [a, b, c] = times(times(turn, [x, y, z, 0]), [-turn[0], -turn[1], -turn[2], turn[3]]);
  return [a, b, c];
};
const towards = (from: Turn, to: Turn, k: number): Turn => {
  const same = from[0] * to[0] + from[1] * to[1] + from[2] * to[2] + from[3] * to[3] < 0 ? -1 : 1;
  const mixed = from.map((v, i) => v + (to[i] * same - v) * k) as Turn;
  const size = Math.hypot(...mixed) || 1;
  return mixed.map((v) => v / size) as Turn;
};

/** Where every piece of a thing that stands is, leaning by so much along a level way about its foot. */
export function standing({ kind, at, turn }: Placed, lean: number, [ax, az]: readonly [number, number]): Lying[] {
  // Over towards (ax, az) is a turn about the level line across that.
  const whole = times(about(az, 0, -ax, lean), about(0, 1, 0, turn));
  return FALLS[kind].pieces.map((piece) => {
    const [x, y, z] = turned(whole, piece.at[0], piece.at[1], -piece.at[2]);
    return { shape: piece.shape, x: at.x + x, y: at.y + y, z: at.z + z, turn: times(whole, piece.isOnEdge ? about(0, 0, 1, Math.PI / 2) : about(0, 1, 0, piece.turn ?? 0)), size: 1 };
  });
}

interface Flying {
  piece: Piece; shape: PieceShape; size: number;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  turn: Turn; spin: [number, number, number, number];
  state: 'with the rest' | 'flies' | 'rolls' | 'rings' | 'lies' | 'gone';
  since: number; lies: number; bounces: number; floor: number;
}

const SHARDS = 9;
/** How long a lid rings, and a helmet rolls. */
const RINGS = 1.7;
const ROLLS = 2.6;
/** What rolls sets off at this. */
const ROLLS_AT = metres(3);

export function fallOf(placed: Placed, away: readonly [number, number], hard: number, lean: number, level: Level, rng: Rng, onward: readonly [number, number] = away): Strewn {
  const some = (size: number) => size * (2 * rng() - 1);
  const from = standing(placed, lean, away);
  const flying: Flying[] = FALLS[placed.kind].pieces.map((piece, i) => ({
    piece, shape: piece.shape, size: 1, x: from[i].x, y: from[i].y, z: from[i].z, vx: 0, vy: 0, vz: 0, turn: [...from[i].turn] as Turn, spin: [1, 0, 0, 0],
    state: 'with the rest', since: 0, lies: piece.lies, bounces: 0, floor: placed.at.y,
  }));
  let time = 0;
  let [tilt, pace] = [Math.max(0, lean), 0.5 + 1.4 * hard];
  let isStill = false;
  let shown = from;
  const drawn = () => { shown = flying.filter(({ state }) => state !== 'gone').map(({ shape, x, y, z, turn, size }) => ({ shape, x, y, z, turn, size })); };

  /** It comes away with the pace that it had with the rest, and some of its own. */
  function letGo(one: Flying) {
    const high = one.y - placed.at.y;
    const out = pace * high * 0.9 + hard * (0.7 + 0.9 * rng());
    Object.assign(one, { state: 'flies', since: 0, vx: away[0] * out + some(0.6), vz: away[1] * out + some(0.6), vy: 0.3 + 0.9 * rng() * hard });
    // Over its own way, and a little any way.
    const [sx, sy, sz] = [away[1] + some(0.5), some(0.6), -away[0] + some(0.5)];
    const size = Math.hypot(sx, sy, sz) || 1;
    one.spin = [sx / size, sy / size, sz / size, 3 + 5 * rng()];
  }
  /** Lying as it does in the end: on its side along some way, or flat. */
  function restOf(one: Flying): Turn {
    const yaw = Math.atan2(one.vx, one.vz) + some(0.5);
    return one.piece.rests === 'side' ? times(about(0, 1, 0, yaw), about(1, 0, 0, Math.PI / 2)) : about(0, 1, 0, yaw);
  }
  function breakUp(one: Flying): void {
    one.state = 'gone';
    for (let k = 0; k < SHARDS; k++) {
      const angle = (k / SHARDS) * 2 * Math.PI + some(0.3);
      const out = metres(0.5 + 1.5 * rng());
      const size = Math.hypot(1, 1, 1);
      flying.push({
        piece: { ...one.piece, goes: undefined, rests: 'flat' }, shape: one.piece.into ?? 'shard', size: 0.65 + 0.7 * rng(), x: one.x + Math.cos(angle) * 0.03, y: one.y + 0.02, z: one.z + Math.sin(angle) * 0.03,
        vx: Math.cos(angle) * out + one.vx * 0.3, vz: Math.sin(angle) * out + one.vz * 0.3, vy: metres(0.8 + 1.4 * rng()), turn: about(0, 1, 0, angle), spin: [1 / size, 1 / size, 1 / size, 9 + 8 * rng()],
        state: 'flies', since: 0, lies: metres(0.035), bounces: 0, floor: placed.at.y,
      });
    }
  }
  /** Goes on level, and comes off a wall. */
  function goOn(one: Flying, seconds: number) {
    const far = Math.hypot(one.vx, one.vz) * seconds;
    if (far < 1e-7) return;
    const [dx, dz] = [(one.vx * seconds) / far, (one.vz * seconds) / far];
    const hit = level.cast?.(one.x, one.y, one.z, dx, 0, dz, far + one.lies);
    if (hit) {
      const into = one.vx * hit.nx + one.vz * hit.nz;
      if (into < 0) [one.vx, one.vz] = [one.vx - 1.4 * into * hit.nx, one.vz - 1.4 * into * hit.nz];
      return;
    }
    [one.x, one.z] = [one.x + one.vx * seconds, one.z + one.vz * seconds];
  }

  return {
    get pieces() { return shown; },
    tick(seconds) {
      if (isStill) return [];
      time += seconds;
      const landed: Landed[] = [];
      const land = (one: Flying, hit: number) => { landed.push({ shape: one.shape, at: { x: one.x, y: one.y, z: one.z }, hard: Math.min(1, hit / metres(5)), isLast: false }); };
      // What still holds together goes over about its foot.
      pace += 2.6 * Math.sin(tilt + 0.12) * seconds * 2;
      tilt = Math.min(Math.PI / 2, tilt + pace * seconds);
      const whole = standing(placed, tilt, away);
      for (const [i, one] of [...flying].entries()) {
        one.since += seconds;
        if (one.state === 'with the rest') {
          const { x, y, z, turn } = whole[i];
          // The foot that it stood on stays where it was, but for a shiver.
          if (one.piece.leaves > 5) continue;
          Object.assign(one, { x, y: Math.max(y, placed.at.y + one.lies), z, turn: [...turn] });
          if (time >= one.piece.leaves || tilt >= Math.PI / 2 - 0.05 || y < placed.at.y + one.lies) letGo(one);
        } else if (one.state === 'flies') {
          one.vy -= FALL.gravity * seconds;
          goOn(one, seconds);
          one.y += one.vy * seconds;
          one.turn = times(about(one.spin[0], one.spin[1], one.spin[2], one.spin[3] * seconds), one.turn);
          const floor = (level.surfaceBelow(one.x, one.z, one.y + 0.15, one.y - 4) ?? placed.at.y) + one.lies;
          if (one.y > floor || one.vy > 0) continue;
          [one.y, one.floor] = [floor, floor - one.lies];
          land(one, -one.vy);
          if (one.piece.goes === 'breaks') {
            breakUp(one);
            continue;
          }
          one.bounces++;
          [one.vx, one.vz, one.spin[3]] = [one.vx * 0.62, one.vz * 0.62, one.spin[3] * 0.6];
          one.vy = -one.vy * FALL.bounces;
          if (one.vy > FALL.rests * 2 && one.bounces < 4) continue;
          one.vy = 0;
          [one.state, one.since] = [one.piece.goes === 'rolls' ? 'rolls' : one.piece.goes === 'rings' ? 'rings' : 'lies', 0];
          // What rolls goes on the way that whoever did it was going, past them and ahead, in a slight curve.
          if (one.state === 'rolls') {
            const way = Math.atan2(onward[0], onward[1]) + some(0.12);
            const speed = ROLLS_AT * (0.4 + 0.6 * hard);
            [one.vx, one.vz] = [Math.sin(way) * speed, Math.cos(way) * speed];
          }
          one.spin = [0, 0, 0, 0];
        } else if (one.state === 'rolls') {
          const left = Math.max(0, 1 - one.since / ROLLS);
          const curve = about(0, 1, 0, seconds * 0.25);
          const [vx, , vz] = turned(curve, one.vx, 0, one.vz);
          const speed = Math.hypot(vx, vz);
          [one.vx, one.vz] = [vx * (1 - seconds * 0.5), vz * (1 - seconds * 0.5)];
          goOn(one, seconds * left);
          if (speed > 1e-6) one.turn = times(about(vz / speed, 0, -vx / speed, ((speed * left) / one.lies) * seconds), one.turn);
          if (left > 0) continue;
          // It tips over and is quiet.
          [one.state, one.since] = ['lies', 0];
          land(one, metres(0.5));
        } else if (one.state === 'rings') {
          // Round on its rim, lower and lower and faster and faster.
          const left = Math.max(0, 1 - one.since / RINGS);
          goOn(one, seconds * left);
          const leans = 0.55 * left ** 0.8;
          const round = 9 * one.since + 10 * one.since * one.since;
          one.turn = times(about(Math.cos(round), 0, Math.sin(round), leans), about(0, 1, 0, one.since * 2));
          one.y = one.floor + one.lies + Math.sin(leans) * metres(0.16);
          if (Math.floor(round / Math.PI) > Math.floor((9 * (one.since - seconds) + 10 * (one.since - seconds) ** 2) / Math.PI) && left > 0.04) land(one, metres(0.35 + 0.5 * left));
          if (left > 0) continue;
          [one.state, one.since] = ['lies', 9];
        } else if (one.state === 'lies' && one.since < 9) {
          // Down on to its side in a quarter of a second, sliding to a stop.
          if (one.spin[3] === 0 && one.since <= seconds * 1.5) one.spin = restOf(one);
          one.turn = towards(one.turn, one.spin, 1 - Math.exp(-14 * seconds));
          const slow = Math.exp(-FALL.slides * 3 * seconds);
          [one.vx, one.vz] = [one.vx * slow, one.vz * slow];
          goOn(one, seconds);
          if (one.since > 0.7) one.since = 9;
        }
      }
      drawn();
      if (flying.every(({ state, since, piece }) => state === 'gone' || (state === 'lies' && since >= 9) || (state === 'with the rest' && piece.leaves > 5)) || time > FALL.longest) {
        isStill = true;
        landed.push({ shape: flying[0].shape, at: placed.at, hard: 0, isLast: true });
      }
      return landed;
    },
  };
}
