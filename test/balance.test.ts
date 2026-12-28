import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, firstPlan } from '../src/castle/createCastle';
import type { OpenCastle } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { NOTHING_ASKED, ROUNDS } from '../src/minigames/frame';
import { balance } from '../src/minigames/balance/onPage';
import { parOf, startBalance, type BalanceRun } from '../src/minigames/balance/balance';
import { BALANCE, GUST, SLIP } from '../src/minigames/balance/measures';
import { alongStrung, beamsIn, findCourse, hungCloths, ledgesOn, ropesIn, type Course, type Stretch } from '../src/minigames/balance/place';
import { buildNavGraph } from '../src/guards/navigation';
import { createRopes } from '../src/ropes/ropes';
import { fits } from '../src/play/body';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { metres } from '../src/scale';
import { balancer, balanceOut, BALANCERS, plainCourse, plainRope, TICK } from './helpers/balancers';

const GO = { ...NOTHING_ASKED, isHeld: true };
const until = (run: BalanceRun, is: () => boolean, asked = NOTHING_ASKED) => { for (let i = 0; i < 6000 && !is(); i++) run.tick(TICK, asked); };
const kinds = (run: BalanceRun) => run.happenings.map(({ kind }) => kind);

describe('balancing', () => {
  it('goes while the button is held, and tips over by itself when nothing is done against it', () => {
    const run = startBalance(plainCourse(3, 2));
    until(run, () => run.time > 0.5);
    expect(run.far).toBe(0);
    until(run, () => run.slips > 0 || run.on === 1, GO);
    expect(run.slips).toBe(1);
    // Hung by the paws, a little further back; and up again only for the asking.
    const at = run.far;
    const from = run.time;
    until(run, () => run.time > from + SLIP.takes + 1, GO);
    expect(run.hangs).toBeDefined();
    until(run, () => run.time > from + SLIP.takes + 1.2);
    until(run, () => run.hangs === undefined, GO);
    expect(run.time - from).toBeLessThan(SLIP.takes + 2);
    expect(run.far).toBeCloseTo(at, 1);
    expect(run.lean).toBeCloseTo(0, 1);
  });

  it('is not moved by a gust when it is down for it, and is thrown by one when it is up', () => {
    const down = startBalance(plainCourse(1, 1));
    until(down, () => kinds(down).filter((kind) => kind === 'gust').length > 1);
    expect(down.slips).toBe(0);
    expect(Math.abs(down.lean)).toBeLessThan(0.2);
    // Up in the last moment before it, however steady until then.
    const up = startBalance(plainCourse(1, 1));
    until(up, () => up.until < 0.05);
    until(up, () => up.gust.blows > 0);
    const from = up.time;
    until(up, () => up.time > from + GUST.blows + 0.5 || up.slips > 0, GO);
    expect(up.slips).toBe(1);
  });

  it('gives a second back for getting down just before the gust, and none for getting down early', () => {
    const letGo = (before: number) => {
      const run = startBalance(plainCourse(1, 4));
      // Up only for the last moment, for nothing else to go wrong.
      until(run, () => run.until < before + 0.3);
      until(run, () => run.until <= before, GO);
      until(run, () => run.gust.blows > 0.5);
      return run.whiskers;
    };
    expect([letGo(0.2), letGo(0.8)]).toEqual([1, 0]);
  });

  it('is over the edge of a ledge by itself if one only holds the button, wall or no wall', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const run = startBalance({ ...plainCourse(1, seed), stretches: [plainCourse(1, seed).stretches[0]] });
      until(run, () => run.isAcross || run.slips > 0, GO);
      expect([seed, run.slips]).toEqual([seed, 1]);
    }
  });

  it.each([['a ledge and a beam', plainCourse], ['a rope', plainRope]] as const)('never ends well on %s for one who only holds the button', (_, course) => {
    for (const round of ROUNDS) for (const seed of [1, 2, 3, 4]) {
      const run = startBalance(course(round, seed));
      until(run, () => run.result !== undefined, GO);
      expect([round, seed, run.result?.grade === 'well']).toEqual([round, seed, false]);
      expect(run.whiskers).toBe(0);
    }
  });

  it('is no way along to lean on the wall all the time', () => {
    const slips = [1, 2, 3, 4, 5, 6].map((seed) => {
      const course = { ...plainCourse(1, seed), stretches: [plainCourse(1, seed).stretches[0]] };
      const run = startBalance(course);
      // The wall is on the left of this one.
      until(run, () => run.isAcross || run.slips > 0, { ...GO, right: -0.4 });
      return run.slips;
    });
    expect(slips.reduce((sum, one) => sum + one, 0)).toBeGreaterThanOrEqual(5);
  });

  it.each(ROUNDS)('has gusts on a short ledge as well, at round %i: one while one learns to go, and two or more after', (round) => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const run = balanceOut({ ...plainCourse(round, seed), stretches: [plainCourse(round, seed).stretches[0]] }, balancer('practised', seed));
      expect(run.happenings.filter(({ kind }) => kind === 'gust').length).toBeGreaterThanOrEqual(round === 1 ? 1 : 2);
    }
  });

  it('leans on the wall along a ledge, and falls only away from it', () => {
    const run = startBalance(plainCourse(5, 3));
    let least = 0;
    until(run, () => { least = Math.min(least, run.lean); return run.on === 1 || run.time > 3; }, { ...GO, right: -1 });
    // The wall is on the left of this one: `out` is to the right of its way.
    expect(least).toBeGreaterThanOrEqual(-0.45);
    expect(run.slips).toBe(0);
  });

  it('gives as much for staying up all through a gust, leaning into it', () => {
    const run = balanceOut(plainCourse(2, 2), balancer('bold', 2));
    expect(run.slips).toBe(0);
    expect(kinds(run)).toContain('stood it');
    expect(run.whiskers).toBe(kinds(run).filter((kind) => kind === 'stood it').length);
  });

  it('keeps most of its lean when it gets down, so that letting go is no cure for one', () => {
    const run = startBalance(plainCourse(1, 1));
    until(run, () => Math.abs(run.lean) > 0.5, { ...GO, right: 1 });
    const before = Math.abs(run.lean);
    const from = run.time;
    until(run, () => run.time > from + 0.3);
    expect(Math.abs(run.lean)).toBeGreaterThan(before * 0.7);
  });

  it('heeds nothing, and has no gust, as it goes over from one stretch to the next', () => {
    const course = plainCourse(3, 2);
    const run = startBalance(course);
    const player = balancer('master', 2);
    for (let i = 0; i < 6000 && run.on === 0; i++) run.tick(TICK, player(run));
    expect(run.on).toBe(1);
    const [from, begun] = [run.time, run.far];
    until(run, () => run.time > from + 0.8, { ...GO, right: 1 });
    expect([run.far, run.lean]).toEqual([begun, 0]);
    until(run, () => run.gust.blows > 0 || run.time > from + 9);
    expect(run.time - from).toBeGreaterThan(2.5);
  });

  it('is seen coming in good time, and ends by itself when nothing is done', () => {
    expect(GUST.warns).toBeGreaterThan(0.8);
    const run = startBalance(plainCourse(1, 1));
    for (let t = 0; t < parOf(run.course) * 4 + 3; t += TICK) run.tick(TICK, NOTHING_ASKED);
    expect(run.result?.grade).toBe('badly');
  });

  it.each(ROUNDS)('at round %i can be gone all along without a slip, and even a poor player gets there', (round) => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const run = balanceOut(plainCourse(round, seed), balancer('master', seed));
      expect([seed, run.isAcross, run.slips, run.result?.grade]).toEqual([seed, true, 0, 'well']);
      for (const name of BALANCERS) expect([name, seed, balanceOut(plainCourse(round, seed), balancer(name, seed)).isAcross]).toEqual([name, seed, true]);
    }
    if (round > 1) expect(BALANCE[round].grows).toBeGreaterThan(BALANCE[(round - 1) as 1].grows);
  });
});

describe('along a rope that is pulled tight', () => {
  it('swings after a gust, crouched or not, and hangs still again after a while', () => {
    const run = startBalance(plainRope(2, 3));
    until(run, () => run.gust.blows > 0);
    expect(run.isSwinging).toBe(false);
    until(run, () => run.gust.blows === 0);
    expect([run.isSwinging, run.slips]).toEqual([true, 0]);
    const from = run.time;
    until(run, () => !run.isSwinging);
    expect(run.time - from).toBeGreaterThan(0.5);
    expect(run.time - from).toBeLessThan(BALANCE[2].calm[0] - 1);
  });

  it('tips over whoever gets up too soon more than whoever waits', () => {
    const leanOf = (waits: boolean) => Math.max(...[1, 2, 3, 4, 5].map((seed) => {
      const run = startBalance(plainRope(1, seed));
      // Some way out, where it swings.
      until(run, () => run.far > 1.5, GO);
      until(run, () => run.gust.blows > 0);
      until(run, () => run.gust.blows === 0 && (!waits || !run.isSwinging));
      const from = run.time;
      let most = 0;
      until(run, () => { most = Math.max(most, Math.abs(run.lean)); return run.time > from + 0.7 || run.slips > 1; }, GO);
      return most;
    }));
    expect(leanOf(false)).toBeGreaterThan(leanOf(true) + 0.1);
  });

  it('goes down a little in its middle, from hook to hook', () => {
    const course = plainRope(1, 1);
    const [{ from, to }] = course.stretches;
    const run = balanceOut(course, balancer('master', 1));
    expect(run.isAcross).toBe(true);
    expect(run.at.y).toBeCloseTo(to.y, 5);
    const other = startBalance(course);
    until(other, () => other.far > other.long / 2, GO);
    expect(other.at.y).toBeLessThan((from.y + to.y) / 2 - metres(0.15));
  });

  it.each(ROUNDS)('at round %i can be gone along without a slip, and even a poor player gets there', (round) => {
    for (const seed of [1, 2, 3, 4]) {
      const run = balanceOut(plainRope(round, seed), balancer('master', seed));
      expect([seed, run.isAcross, run.slips, run.result?.grade]).toEqual([seed, true, 0, 'well']);
      for (const name of BALANCERS) expect([name, seed, balanceOut(plainRope(round, seed), balancer(name, seed)).isAcross]).toEqual([name, seed, true]);
    }
  });
});

describe('on the page', () => {
  it('leaves the player inside, where it ends, once it is over', () => {
    const course = plainCourse(1, 1);
    const level = { cast: () => undefined, nearest: () => undefined, surfaceBelow: () => undefined } as unknown as Level;
    const playing = balance.beginLaid!({ level, ropes: { bend() {} } } as unknown as OpenCastle, course)! as ReturnType<NonNullable<typeof balance.beginLaid>> & { run: BalanceRun };
    const player = balancer('master', 1);
    for (let i = 0; i < 6000 && !playing.result; i++) playing.tick(TICK, player(playing.run));
    expect(playing.result).toBeDefined();
    expect(playing.body).toMatchObject({ ...course.stretches[1].lands, standing: true });
    expect(playing.ends).toMatchObject(course.stretches[1].lands);
  });
});

describe('ways to balance on in a castle', () => {
  let dressed: DressedCastle;
  let level: Level;
  beforeAll(() => { dressed = dressCastle(firstPlan({ floors: 5, pathsToTopRoom: 2, otherDestinationRooms: 4, symmetry: 'none', entrance: 'any', roomSizes: 'large' }, 3)); });
  beforeAll(() => { level = createMeshLevel(castleSolids(dressed)); });
  const all = <T,>(search: Generator<void, T>): T => { for (;;) { const { done, value } = search.next(); if (done) return value; } };
  const isClear = ({ from, to, lands }: Stretch) => {
    for (const k of [0.15, 0.3, 0.5, 0.7, 0.85]) {
      const at = { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k };
      expect(level.nearest(at.x, at.z, from.y + metres(0.1), from.y + metres(1.6), metres(0.13))).toBeUndefined();
    }
    expect(fits(level, lands)).toBe(true);
  };
  it('are beams from wall to wall over tall halls, and ledges outside under windows, high up and clear all along', () => {
    const { storeys, windows, lamps } = dressed;
    const hung = hungCloths(dressed.cloths);
    const beams = all(beamsIn(storeys, level, lamps, hung));
    const ledges = all(ledgesOn(storeys, level, windows, hung));
    expect(beams.length + ledges.length).toBeGreaterThan(0);
    for (const beam of beams) {
      expect(beam.drop).toBeGreaterThan(metres(3.3));
      expect(dressed.plan.rooms.find(({ id }) => id === beam.room)!.floorsHigh).toBeGreaterThan(1);
      isClear(beam);
    }
    for (const ledge of ledges.slice(0, 12)) {
      expect(ledge.drop).toBeGreaterThanOrEqual(metres(3.5));
      isClear(ledge);
    }
  });
  it('are the same each time', () => {
    const find = (): Course | undefined => all(findCourse(dressed, level, 1, 5));
    expect(find()).toBeDefined();
    expect(find()).toEqual(find());
  });
});

describe('ropes to balance on in a castle', () => {
  let dressed: DressedCastle;
  let level: Level;
  beforeAll(() => { dressed = dressCastle(firstPlan(settle({}, 18), 18)); });
  beforeAll(() => { level = createMeshLevel(castleSolids(dressed)); });
  it('go from the walks on the walls, level across a drop and with nothing between Fox and the picture', () => {
    const ropes = (() => { const search = ropesIn(buildNavGraph(dressed.storeys), level); for (;;) { const { done, value } = search.next(); if (done) return value; } })();
    expect(ropes.length).toBeGreaterThan(0);
    const left = createRopes();
    for (const rope of ropes.slice(0, 6)) {
      const own = left.leave(rope);
      const stretch = alongStrung(own, level, own.stands!.top)!;
      expect([stretch.kind, stretch.rope]).toEqual(['rope', own.id]);
      expect(stretch.drop).toBeGreaterThan(metres(3));
      expect(fits(level, stretch.lands)).toBe(true);
      left.bend(own.id, stretch.from);
      expect(left.bent?.id).toBe(own.id);
    }
    // One that only hangs is none.
    const [rope] = ropes;
    expect(alongStrung(left.leave({ ...rope, ends: [rope.ends[0], { ...rope.ends[1], by: 'nothing' }] }), level, rope.stands!.top)).toBeUndefined();
  });
});
