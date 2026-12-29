// The longest empty stretches of a heist's walks broken, and nobody back the way that another has just come (#414;
// src/heist/emptyWalks.ts, dozing.ts, cutShort.ts).
import { describe, expect, it } from 'vitest';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { createGaoler, HOW_ASLEEP } from '../src/guards/gaoler';
import { pathLength, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { backAlong, CUT } from '../src/heist/cutShort';
import { DOZING, LIES, sleepersOf } from '../src/heist/dozing';
import { EMPTY, emptyStretches } from '../src/heist/emptyWalks';
import type { HouseName } from '../src/houses';
import { createLightSleeper, SLEEPER } from '../src/heist/lightSleeper';
import type { Plan } from '../src/heist/plan';
import type { Level } from '../src/player/level';
import { CROUCH_SPEED, FAST_SPEED, WALK_SPEED } from '../src/player/measures';
import type { Player } from '../src/player/movement';
import { metres } from '../src/scale';
import { firstCastleInHooks } from './helpers/firstCastle';
import { pagePlan, standOn, waysIn } from './helpers/pagePlan';

describe('the walks of a heist with guards who have nodded off, and a walk that is cut', () => {
  let [dressed, level, graph, plan] = [] as unknown as [DressedCastle, Level, NavGraph, Plan];
  // One whose way back another way is cut, in either castle where strangers said that they would have stopped.
  firstCastleInHooks({ what: 'two who have nodded off and a scene that begins further on', id: ['goosemere', 'bearbridge'], has: (planned) => {
    const own = planned.dressed ?? dressCastle(planned.plan);
    const standing = standOn(own);
    const made = pagePlan(own, standing.level, standing.graph, waysIn(own, standing.level, standing.graph));
    return made.dozers?.length === DOZING.inAll && made.beats.some(({ isCut, kind }) => isCut && kind !== 'mend') ? { ...standing, dressed: own, plan: made } : undefined;
  } }, (found) => { ({ dressed, level, graph, plan } = found); });
  const longest = (isOn: boolean) => Math.max(...plan.beats.flatMap(({ round = 1 }, i) => emptyStretches(plan, graph, dressed.dungeon?.places.room, [...sleepersOf(dressed), ...(isOn ? plan.dozers ?? [] : []).filter((one) => one.round <= round)]).filter(({ beat }) => beat === i).map(({ seconds }) => seconds)));

  it('have the longest stretch with nothing on it broken by one of them', () => {
    expect(longest(false)).toBeGreaterThan(EMPTY.most);
    expect(longest(true)).toBeLessThan(longest(false));
  });
  it('have each of them at a post: by a door or a stair, a wall behind him', () => {
    for (const { at: { x, y, z, yaw } } of plan.dozers!) {
      expect(graph.kind.some((kind, id) => kind !== 'cell' && Math.abs((graph.floor[id] - 1) * 2 - y) < 1 && Math.hypot(graph.x[id] - x, graph.y[id] + z) < DOZING.post.door)).toBe(true);
      const behind = level.cast!(x, y + 0.5, z, Math.sin(yaw), 0, Math.cos(yaw), 3)?.distance ?? 3;
      expect(behind).toBeLessThanOrEqual(metres(LIES[dressed.plan.recipe.house as HouseName]![1]) + DOZING.post.wall + 0.01);
    }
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
