// The long shot's rope as the way out (#276, docs/LONG_SHOT.md, *In a heist*): after a hit, Fox, Mouse and Dog go down it,
// one after another, and after a miss each goes the way there was before. Leaving after a round, each of them walks to the
// room under the roof and is cut up to the rope, and down it they go; at the end of the heist, each one's escape is the
// last of the slide and the landing under the umbrella. Plain data.
import type { NavGraph } from '../guards/navigation';
import type { LongShotRoof } from '../minigames/fit/crossbow/roof';
import type { LaidLongShot } from '../minigames/longshot/laid';
import { RIDERS } from '../minigames/longshot/scene';
import { metres } from '../scale';
import type { CastleRope, Ropes } from '../ropes/ropes';
import { rideDown, standsAside, type Sliding } from '../ropes/sliding';
import type { CrewName } from './ask';
import { linesAlong, type Guide } from './guide';
import type { Beat, Plan } from './plan';
import { routeTo } from './route';
import type { Level } from '../player/level';
import { isClear, lookAt, type Acted, type Escape, type Escapes } from './scenes/escapes';
import { AWAY_BY_ROPE } from './scenes/words';

/** The long shot's rope, where a hit left it in the castle: the roof the shot's beat was laid on, and that very rope. */
export interface ZipLine { readonly roof: LongShotRoof; readonly rope: CastleRope; /** Who goes down it, in order. */ readonly riders: readonly CrewName[] }

const isSame = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => a.x === b.x && a.y === b.y && a.z === b.z;

export function zipLineOf(plan: Pick<Plan, 'beats' | 'crew'> | undefined, ropes: Pick<Ropes, 'all'>): ZipLine | undefined {
  const shot = plan?.beats.find(({ game }) => game?.name === 'longshot' && (game.laid as LaidLongShot | undefined)?.part === 'shot');
  if (!shot) return undefined;
  const { roof } = shot.game!.laid as LaidLongShot;
  const [high, low] = roof.rope.ends.map(({ at }) => at);
  const rope = ropes.all.find(({ ends: [a, b] }) => isSame(a.at, high) && isSame(b.at, low));
  const riders = RIDERS.filter((who) => plan!.crew.includes(who));
  return rope && { roof, rope, riders };
}

/** Seconds of an escape down it: the last of the slide, the landing, and the step aside. */
const ESCAPE = { last: 4.5, tick: 1 / 60 } as const;
/**
 * From beside its foot, an eye's height over the ground there, so far aside and on: as the ride's own picture watches the
 * rest come down; the first of these that has air about it and sees the one coming all the way down.
 */
const WATCHES = { asides: [metres(3), metres(5), metres(2)], ons: [metres(4), metres(6), metres(2.5), 0], high: metres(1.6), air: metres(0.3) } as const;

/** The `i`th of them down it, as an escape at the end of the heist, the ones before already down and stood aside. Undefined where nowhere by its foot sees it come. */
export function ropeEscape({ rope, riders }: ZipLine, who: CrewName, level: Level): Escape | undefined {
  const i = riders.indexOf(who);
  const ride = rideDown(rope, [who]);
  if (i < 0 || !ride) return undefined;
  // The whole of it, a picture at a time, and the last seconds of that kept.
  const frames: Sliding[] = [];
  for (let t = 0; t < 60 && !ride.isDone; t += ESCAPE.tick) {
    ride.tick(ESCAPE.tick);
    frames.push(ride.riders[0]);
  }
  const aside = standsAside(rope, i, riders.length, level);
  const kept = frames.slice(Math.max(0, frames.length - Math.round(ESCAPE.last / ESCAPE.tick)));
  const seconds = kept.length * ESCAPE.tick;
  const { foot } = rope.stands!;
  const down = kept[0].down;
  const seen = [kept[0], kept[Math.floor(kept.length / 2)], kept.at(-1)!].map(({ feet }) => ({ x: feet.x, y: feet.y + metres(0.9), z: feet.z }));
  let eye: { x: number; y: number; z: number } | undefined;
  for (const on of WATCHES.ons) for (const far of WATCHES.asides) for (const side of [1, -1]) {
    if (eye) break;
    const [x, z] = [foot.x - down.z * far * side + down.x * on, foot.z + down.x * far * side + down.z * on];
    const ground = level.surfaceBelow(x, z, foot.y + metres(4), foot.y - metres(6));
    if (ground === undefined) continue;
    const at = { x, y: ground + WATCHES.high, z };
    if (level.nearest(x, z, at.y - WATCHES.air, at.y + WATCHES.air, WATCHES.air) || !seen.every((one) => isClear(level, at, one))) continue;
    eye = at;
  }
  if (!eye) return undefined;
  const from = eye;
  const at = (time: number): Acted => {
    const one = kept[Math.min(kept.length - 1, Math.max(0, Math.floor(time / ESCAPE.tick)))];
    const isHanging = one.phase === 'slides' || one.phase === 'gets on';
    // Down, it steps aside to its own place, as the one riding down stands there for the next.
    const feet = one.phase === 'down' ? aside : one.feet;
    const body = { ...feet, yaw: Math.atan2(-down.x, -down.z), standing: !isHanging, vy: 0 };
    return { body, doing: isHanging ? { hold: { on: 'rope', up: [0, 1, 0], isPulled: false }, feels: 'delighted' } : { feels: 'delighted' }, load: 'paws' };
  };
  return {
    who, seconds, at,
    // From beside the post, under the umbrella, looking up the rope at it coming.
    camera(time) {
      const { body } = at(time);
      return lookAt(from, { x: body.x, y: body.y + metres(0.9), z: body.z });
    },
  };
}

/** The escapes, with those of the riders down the rope where a hit left it. */
export function withZipLine(escapes: Escapes | undefined, zip: ZipLine | undefined, level: Level): Escapes | undefined {
  if (!escapes || !zip) return escapes;
  const own: Escapes = { ...escapes };
  for (const who of zip.riders) {
    const shot = ropeEscape(zip, who, level);
    if (shot) own[who] = shot;
  }
  return own;
}

/** The place of the graph under its top: the nearest, across and then down, for the roof is not one that is walked to. */
export function underTheTop(graph: NavGraph, { rope }: ZipLine): number | undefined {
  const top = rope.stands!.top;
  let [best, nearest]: [number | undefined, number] = [undefined, Infinity];
  for (let id = 0; id < graph.x.length; id++) {
    if (graph.kind[id] !== 'cell' || !graph.room[id] || !graph.next[id].length) continue;
    const far = Math.hypot(graph.x[id] - top.x, graph.y[id] + top.z) + 3 * Math.abs(graph.height[id] - top.y);
    if (far < nearest) [best, nearest] = [id, far];
  }
  return best;
}

export const OUT_BY_ROPE = 'Out down the rope.';

/**
 * The beats out after a hit: each rider's goes to the room under the roof, where the ride down begins, one after another
 * in the order they come; the rest are as they were. `from` is where each stands.
 */
export function outByRope(outs: readonly Beat[], zip: ZipLine, guide: Guide, from: ReadonlyMap<CrewName, number>, seed: number): Beat[] {
  const { graph } = guide;
  const under = underTheTop(graph, zip);
  if (under === undefined) return [...outs];
  const room = graph.room[under];
  const order = outs.filter(({ who }) => zip.riders.includes(who)).map(({ who }) => who);
  return outs.map((beat) => {
    const k = order.indexOf(beat.who);
    const at = from.get(beat.who) ?? beat.route.path[0];
    const route = k < 0 || at === undefined ? undefined : routeTo(graph, at, [under]);
    if (!route) return beat;
    const laid: LaidLongShot = { part: 'ride', roof: zip.roof, round: 1, seed, who: beat.who, before: order.slice(0, k), riders: order };
    const stages = linesAlong(guide, route, 'out down the rope').map(({ room: own, words }) => ({ room: own, words }));
    return { ...beat, where: { room, floor: graph.floor[under] }, route, words: OUT_BY_ROPE, stages, game: { name: 'longshot', round: 1, seed, room, laid } };
  });
}

/** The escapes as the end of a heist plays them, with the riders' down the rope where a hit left it: worked out once for each change of the ropes. */
const known = new WeakMap<Escapes, { version: number; plan: unknown; own: Escapes | undefined }>();
export function escapesNow(escapes: Escapes | undefined, plan: Pick<Plan, 'beats' | 'crew'> | undefined, castle: { readonly ropes: Pick<Ropes, 'all' | 'version'>; readonly level: Level } | undefined): Escapes | undefined {
  if (!escapes || !castle) return escapes;
  const { ropes, level } = castle;
  const was = known.get(escapes);
  if (was && was.version === ropes.version && was.plan === plan) return was.own;
  const own = withZipLine(escapes, zipLineOf(plan, ropes), level);
  known.set(escapes, { version: ropes.version, plan, own });
  return own;
}

/** Who goes down it as their escape, and what is said: the rest as before. */
export const awayByRope = (zip: ZipLine | undefined, who: CrewName, otherwise: string): string => (zip?.riders.includes(who) && AWAY_BY_ROPE[who]) || otherwise;
