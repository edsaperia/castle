// By the last round a guard has nodded off in a room that is walked again (src/heist/dozing.ts, #414).
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import type { DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import type { Dozer } from '../src/guards/live';
import type { NavGraph } from '../src/guards/navigation';
import { DOZING, dozersFor, LIES } from '../src/heist/dozing';
import { oldOf, roomsWalked } from '../src/heist/freshWay';
import type { Plan } from '../src/heist/plan';
import type { Level } from '../src/player/level';
import { BODY_RADIUS } from '../src/player/measures';
import { metres } from '../src/scale';
import { dressedInHooks } from './helpers/castleInHooks';
import { pagePlan, standOn, waysIn, type WaysIn } from './helpers/pagePlan';

describe.each([['belfry-crag', 5], ['goosemere', 9], ['owlscar', 21]] as const)('who has nodded off in %s %i', (id, seed) => {
  const { house } = castleNamed(id)!.recipe;
  let [dressed, level, graph, ways, plan, dozers] = [] as unknown as [DressedCastle, Level, NavGraph, WaysIn, Plan, Dozer[]];
  dressedInHooks(settle(castleNamed(id)!.recipe, seed), seed, true, (own) => { dressed = own; });
  beforeAll(() => { ({ level, graph } = standOn(dressed)); });
  beforeAll(() => { ways = waysIn(dressed, level, graph); });
  beforeAll(() => { plan = pagePlan(dressed, level, graph, ways); }, 60_000);
  beforeAll(() => { dozers = dozersFor(plan, graph, level, new Set(), house); });

  const lastRound = () => plan.beats.filter(({ round = 1 }) => round === plan.beats.at(-1)!.round);
  it('is somebody, and no more than a few', () => {
    expect(dozers.length).toBeGreaterThan(0);
    expect(dozers.length).toBeLessThanOrEqual(DOZING.most);
  });
  it('is in a room that was walked before and is walked again', () => {
    const before = roomsWalked(graph, plan.beats.filter((beat) => !lastRound().includes(beat)).flatMap(({ route }) => route.path));
    for (const { room } of dozers) {
      expect(before).toContain(room);
      expect(lastRound().reduce((sum, { route }) => sum + oldOf(graph, route.path, new Set([room])), 0)).toBeGreaterThanOrEqual(DOZING.least);
    }
  });
  it('is never where a game is, nor where a scene ends', () => {
    for (const { room } of dozers) for (const { game, where } of lastRound()) expect([game?.room, where.room]).not.toContain(room);
  });
  it('lies on the floor of it from head to foot, out of the walls and with room to go by on every way', () => {
    const [before, behind] = LIES[house]!.map(metres);
    for (const { room, at: { x, y, z, yaw } } of dozers) {
      const steps = graph.next.flatMap((next, a) => next.flatMap((b) => (a < b && (graph.room[a] === room || graph.room[b] === room) && Math.abs((graph.height[a] || y) - y) < 1 ? [[a, b]] : [])));
      expect(steps.length).toBeGreaterThan(0);
      for (const far of [-before, 0, behind]) {
        const [px, pz] = [x + Math.sin(yaw) * far, z + Math.cos(yaw) * far];
        expect(level.surfaceBelow(px, pz, y + 0.1, y - 0.2)).toBeCloseTo(y, 1);
        expect(level.nearest(px, pz, y + 0.03, y + 0.5, 0.01)).toBeFalsy();
        for (const [a, b] of steps) for (let t = 0; t <= 1; t += 0.1) {
          expect(Math.hypot(graph.x[a] + (graph.x[b] - graph.x[a]) * t - px, graph.y[a] + (graph.y[b] - graph.y[a]) * t + pz)).toBeGreaterThanOrEqual(BODY_RADIUS);
        }
      }
    }
  });
  it('is nobody where the room is another\'s, nor in a heist of one round', () => {
    const rooms = new Set(dozers.map(({ room }) => room));
    expect(dozersFor(plan, graph, level, rooms, house).filter(({ room }) => rooms.has(room))).toEqual([]);
    expect(dozersFor(plan, graph, level, new Set(), undefined)).toEqual([]);
    expect(dozersFor({ ...plan, beats: plan.beats.map((beat) => ({ ...beat, round: 1 })) }, graph, level, new Set(), house)).toEqual([]);
  });
});
