// What holds of the things that can fall in every castle, asserted of one: a few in `npm test` (test/clatterCastles.test.ts),
// and forty by hand (docs/CLATTER.md).
import { beforeAll, describe, expect, it } from 'vitest';
import { createClatter, type Placed } from '../../src/clatter/clatter';
import { FALLS } from '../../src/clatter/kinds';
import { APART, PLACING } from '../../src/clatter/measures';
import { allPlaced, suitsOf, type Way } from '../../src/clatter/place';
import { heightOf } from '../../src/guards/navigation';
import { BODY_RADIUS } from '../../src/player/measures';
import { createFollowCamera } from '../../src/player/followCamera';
import { metres } from '../../src/scale';
import { heistInHooks, type HeistCastle } from './heistCastles';
import { WALKERS, walkWay, type Walker } from './heistWalkers';

/** The page's camera sees so far to a side of its middle, on a phone held sideways, in radians: well within the picture. */
const TO_A_SIDE = 0.75;
export const waysOf = ({ plan }: Pick<HeistCastle, 'plan'>): Way[] => plan.beats.map(({ route, round }) => ({ path: route.path, round: round ?? 1 }));
export const placedIn = (castle: HeistCastle, harder = 0): Placed[] => allPlaced(castle.graph, castle.dressed.storeys, castle.level, {
  ways: waysOf(castle), harder, suits: suitsOf(castle.dressed), seed: castle.plan.seed, keepOff: [...castle.plan.beats.flatMap(({ item }) => (item ? [item.at] : []))], signs: (castle.plan.signs ?? []).map(({ at }) => at), starts: (castle.plan.starts ?? []).map(({ at }) => at),
});

/** The least room between a body on any way through the castle and a thing: from places a hand's width apart along every join. */
export function roomBeside({ graph }: Pick<HeistCastle, 'graph'>, { at, kind }: Placed): number {
  let least = Infinity;
  graph.next.forEach((next, a) => {
    if (Math.hypot(graph.x[a] - at.x, graph.y[a] + at.z) > 12) return;
    for (const b of next) {
      // Between two places on steps, the steps are somewhere between their own floor and the next.
      const height = Number.isNaN(graph.height[a]) ? graph.height[b] : graph.height[a];
      const [low, high] = Number.isNaN(height) ? [heightOf(graph.floor[a]), heightOf(graph.floor[a]) + 1] : [height, height];
      if (at.y < low - 0.6 || at.y > high + 0.6) continue;
      const long = Math.hypot(graph.x[b] - graph.x[a], graph.y[b] - graph.y[a]);
      for (let s = 0; s <= long; s += 0.04) {
        const k = long ? s / long : 0;
        least = Math.min(least, Math.hypot(graph.x[a] + (graph.x[b] - graph.x[a]) * k - at.x, graph.y[a] + (graph.y[b] - graph.y[a]) * k + at.z));
      }
    }
  });
  return least - FALLS[kind].radius - BODY_RADIUS;
}

/** For how long the camera behind the shoulder shows each thing on a way before the player is upon it, in seconds. */
export function shownFor({ level, graph }: HeistCastle, path: readonly number[], things: readonly Placed[], who: Walker): Map<number, number> {
  const camera = createFollowCamera(level);
  const [shown, met] = [new Map<number, number>(), new Set<number>()];
  let ticks = 0;
  walkWay(level, graph, path, createClatter(things, level, 1), who, 1, (player) => {
    // Fifteen pictures a second: a phone draws more, and sees no less.
    if (++ticks % 4) return;
    // The camera is slow to work out, and with nothing near there is nothing to be seen by it.
    if (!things.some(({ at }, i) => !met.has(i) && Math.abs(at.y - player.y) < 0.6 && Math.hypot(at.x - player.x, at.z - player.z) < metres(11))) return;
    const seen = camera.follow({ x: player.x, y: player.y + 0.8, z: player.z, yaw: player.yaw, pitch: 0 }, 4 / 60, false);
    things.forEach(({ at, kind }, i) => {
      const { height, radius } = FALLS[kind];
      if (met.has(i) || Math.abs(at.y - player.y) > 0.6) return;
      const near = Math.hypot(at.x - player.x, at.z - player.z);
      // Upon it, and not only beside it with a wall between.
      const isBarred = level.cast!(player.x, player.y + 0.6, player.z, (at.x - player.x) / near, 0, (at.z - player.z) / near, near - radius) !== undefined;
      if (near < radius + BODY_RADIUS + metres(0.6) && !isBarred) met.add(i);
      const [dx, dy, dz] = [at.x - seen.x, at.y + height * 0.75 - seen.y, at.z - seen.z];
      const far = Math.hypot(dx, dy, dz);
      const aside = Math.atan2(-dx, -dz) - seen.yaw;
      if (Math.abs(Math.atan2(Math.sin(aside), Math.cos(aside))) > TO_A_SIDE || far > metres(9)) return;
      // Its middle, or either side of it.
      const isSeen = [0, -0.8, 0.8].some((share) => {
        const [sx, sz] = [dx - (dz / far) * radius * share, dz + (dx / far) * radius * share];
        return !level.cast!(seen.x, seen.y, seen.z, sx / far, dy / far, sz / far, far - radius);
      });
      if (isSeen) shown.set(i, (shown.get(i) ?? 0) + 4 / 60);
    });
  });
  return new Map([...met].map((i) => [i, shown.get(i) ?? 0]));
}

/** `isRunInto`: some castles have none where a runner who doesn't look comes by, before a wall stops them for good. */
export function clatterHolds(seed: number, isRunInto = false) {
  describe(`the things that can fall in the heist of castle ${seed}`, () => {
    let [castle, things] = [] as unknown as [HeistCastle, Placed[]];
    heistInHooks(seed, (made) => { castle = made; });
    beforeAll(() => { things = placedIn(castle); });
    /** What the camera shows of each on every way, worked out in hooks, a third of the ways in each. */
    const shown: [thing: number, seconds: number][] = [];
    for (const third of [0, 1, 2]) beforeAll(() => { waysOf(castle).forEach(({ path }, i) => { if (i % 3 === third) shown.push(...shownFor(castle, path, things, WALKERS.careful)); }); });

    it('stand beside its ways, some in every heist, by themselves or in twos', () => {
      expect(things.length).toBeGreaterThanOrEqual(5);
      for (const one of things) expect(things.filter((other) => other !== one && Math.abs(one.at.y - other.at.y) < 1 && Math.hypot(one.at.x - other.at.x, one.at.z - other.at.z) < APART.others).length).toBeLessThan(2);
    });

    it('are nearer to the way in a hard heist than in an easy one', () => {
      const [easy, hard] = [placedIn(castle, -1), placedIn(castle, 1)];
      const nearest = (all: readonly Placed[]) => all.reduce((sum, one) => sum + roomBeside(castle, one), 0) / all.length;
      expect(nearest(hard)).toBeLessThan(nearest(easy));
    });

    it('leave room beside them for a body on any way through the castle: 13 cm at the least', () => {
      for (const one of things) expect(roomBeside(castle, one), `${one.kind} in ${one.room}`).toBeGreaterThan(PLACING.at(-1)!.room - 1e-3);
    });

    it('stand on the floor and in nothing, and nothing to be taken is behind one', () => {
      const { level, plan } = castle;
      for (const { at, kind } of things) {
        const { radius, height } = FALLS[kind];
        expect(level.surfaceBelow(at.x, at.z, at.y + 0.1, at.y - 0.1)).toBeCloseTo(at.y, 2);
        expect(level.nearest(at.x, at.z, at.y + 0.02, at.y + height, radius)).toBeUndefined();
        for (const { item } of plan.beats) if (item && Math.abs(item.at.y - at.y) < 1.5) expect(Math.hypot(item.at.x - at.x, item.at.z - at.z)).toBeGreaterThan(PLACING.at(-1)!.things);
      }
    });

    it.each(['careful', 'runner', 'creeper'] as const)('are not touched by the %s, who looks where they go or creeps', (name) => {
      const clatter = createClatter(things, castle.level, 1);
      // Creeping is slow to work out: two ways of it.
      const ways = waysOf(castle).filter((_, i) => name !== 'creeper' || i % 4 === 1);
      for (const { path } of ways) walkWay(castle.level, castle.graph, path, clatter, WALKERS[name]);
      expect(clatter.heard().filter(({ kind }) => kind === 'goes over' || (name !== 'runner' && kind === 'rocks'))).toEqual([]);
    });

    it('are all in the picture before one is upon them at a walk, and nine in ten of them for a second at the least', () => {
      expect(shown.length).toBeGreaterThan(4);
      for (const [i, seconds] of shown) expect(seconds, `${things[i].kind} in ${things[i].room}`).toBeGreaterThan(0);
      expect(shown.filter(([, seconds]) => seconds >= 1).length).toBeGreaterThanOrEqual(0.9 * shown.length);
    });

    it.runIf(isRunInto)('are knocked over by somebody who runs and does not look', () => {
      const clatter = createClatter(things, castle.level, 1);
      // Until one is.
      for (const { path } of waysOf(castle)) if (!clatter.broken) walkWay(castle.level, castle.graph, path, clatter, WALKERS['heedless runner']);
      expect(clatter.broken).toBeGreaterThan(0);
    });
  });
}
