// Something in every minute of a heist's walks, and nobody back the way that another has just come (#414;
// src/heist/emptyWalks.ts, dozing.ts, cutShort.ts), in the two castles where strangers said that they would have stopped.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import type { DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { createGaoler, HOW_ASLEEP } from '../src/guards/gaoler';
import { pathLength, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { backAlong, CUT } from '../src/heist/cutShort';
import { DOZING, sleepersOf } from '../src/heist/dozing';
import { EMPTY, emptyStretches } from '../src/heist/emptyWalks';
import { createLightSleeper, SLEEPER } from '../src/heist/lightSleeper';
import type { Plan } from '../src/heist/plan';
import type { Level } from '../src/player/level';
import { CROUCH_SPEED, FAST_SPEED, WALK_SPEED } from '../src/player/measures';
import type { Player } from '../src/player/movement';
import { metres } from '../src/scale';
import { dressedInHooks } from './helpers/castleInHooks';
import { pagePlan, standOn, waysIn, type WaysIn } from './helpers/pagePlan';

describe.each([['goosemere', 12], ['bearbridge', 6]] as const)('the walks of %s %i', (id, seed) => {
  let [dressed, level, graph, ways, plan] = [] as unknown as [DressedCastle, Level, NavGraph, WaysIn, Plan];
  dressedInHooks(settle(castleNamed(id)!.recipe, seed), seed, true, (own) => { dressed = own; });
  beforeAll(() => { ({ level, graph } = standOn(dressed)); });
  beforeAll(() => { ways = waysIn(dressed, level, graph); });
  beforeAll(() => { plan = pagePlan(dressed, level, graph, ways); }, 60_000);
  const stretchesWith = (isOn: boolean) => plan.beats.flatMap(({ round = 1 }, i) => emptyStretches(plan, graph, dressed.dungeon?.places.room, [...sleepersOf(dressed), ...(isOn ? plan.dozers ?? [] : []).filter((one) => one.round <= round)]).filter(({ beat }) => beat === i));

  it('have something in every minute, which they have not without those who have nodded off', () => {
    expect(Math.max(...stretchesWith(true).map(({ seconds }) => seconds))).toBeLessThanOrEqual(EMPTY.most);
    expect(Math.max(...stretchesWith(false).map(({ seconds }) => seconds))).toBeGreaterThan(EMPTY.most);
  });
  it('go nowhere back the way that another has just come, but to something that is on it', () => {
    plan.beats.forEach(({ who, route: { path }, game, hand, kind }, i) => {
      if (i === 0 || plan.beats[i - 1].who === who || hand !== undefined || kind === 'pass' || kind === 'key') return;
      const back = pathLength(graph, path.slice(0, backAlong(graph, path, plan.beats[i - 1].route.path) + 1));
      // Nobody is put down past the game of their scene.
      const toGame = path.findIndex((place) => graph.room[place] === game?.room);
      if (toGame >= 0 && pathLength(graph, path.slice(0, toGame + 1)) < CUT.leadIn + CUT.worthIt) return;
      expect(back, `scene ${i}, the ${who}'s`).toBeLessThan(CUT.leadIn + CUT.worthIt);
    });
  });
  it('have nobody nodded off beside another who sleeps', () => {
    const dozers = (plan.dozers ?? []).map(({ at }) => at);
    dozers.forEach((a, i) => {
      for (const b of [...sleepersOf(dressed).map(({ at }) => at), ...dozers.slice(i + 1)]) if (Math.abs(a.y - b.y) < 1) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(DOZING.apart);
    });
  });
  it('are of a plan that holds', () => expect(checkPlan(plan, dressed, graph, level)).toEqual([]));
});

describe('a way back', () => {
  const x = [0, 5, 10, 15, 20, 10];
  const graph = { x, y: [0, 0, 0, 0, 0, 5] } as unknown as NavGraph;
  it('is as far as the other came by it', () => {
    expect(backAlong(graph, [4, 3, 2, 5], [0, 1, 2, 3, 4])).toBe(2);
    expect(backAlong(graph, [4, 3, 2, 1, 0], [0, 1, 2, 3, 4])).toBe(4);
  });
  it('is not one that goes on the same way as the other', () => expect(backAlong(graph, [0, 1, 2, 3], [0, 1, 2, 3])).toBe(0));
});

describe('somebody asleep close by a walk', () => {
  /** What he does as somebody goes straight by him, so far off. */
  function goesBy(speed: number, crouching: boolean, off = metres(1.1)): string[] {
    const own = createGaoler({ at: { x: 0, y: 0, z: 0, yaw: 0 }, soundness: SLEEPER.soundness, how: HOW_ASLEEP.lying });
    const sleeper = createLightSleeper(DOZING.ears);
    const told: string[] = [];
    for (let x = -metres(9); x < metres(9); x += speed / 60) {
      own.tick(1 / 60);
      const tells = sleeper.tick(1 / 60, own, { x, y: 0, z: off, vx: speed, vz: 0, standing: true, crouching } as unknown as Player, () => true, true);
      if (tells) told.push(tells);
    }
    return told;
  }
  it('stirs for one who walks by, and sleeps on', () => expect(goesBy(WALK_SPEED, false)).toEqual(['stirs']));
  it('wakes for nobody who only walks by, however slowly and as near as one can', () => {
    for (let share = 0.41; share <= 1; share += 0.05) expect(goesBy(WALK_SPEED * share, false, metres(0.8)), `${share}`).not.toContain('wakes');
  });
  it('has nothing of one who goes gently, at half a walk', () => expect(goesBy(WALK_SPEED / 2, false)).toEqual([]));
  it('is not told of to one who cannot see him', () => {
    const own = createGaoler({ at: { x: 0, y: 0, z: 0, yaw: 0 }, soundness: SLEEPER.soundness, how: HOW_ASLEEP.lying });
    const [sharp, usual] = [createLightSleeper(DOZING.ears), createLightSleeper()];
    own.hears(0.8);
    expect(own.state).toBe('stirring');
    const still = { x: metres(3), y: 0, z: 0, vx: 0, vz: 0, standing: true, crouching: false } as unknown as Player;
    expect(sharp.tick(1 / 60, own, still, () => false)).toBeUndefined();
    expect(usual.tick(1 / 60, own, still, () => false)).toBe('stirs');
  });
  it('has nothing of one who creeps', () => expect(goesBy(CROUCH_SPEED, true)).toEqual([]));
  it('wakes for one who runs', () => expect(goesBy(FAST_SPEED, false)).toContain('wakes'));
});
