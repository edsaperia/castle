// Something in the empty part of a long way (src/heist/farPart.ts): the way is cut in two, and each part has a minigame.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import type { NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { FAR, isPastHalfway, placeAll, type Placed } from '../src/heist/farPart';
import { nameRooms } from '../src/heist/places';
import { endsWith, type Beat } from '../src/heist/plan';
import type { Level } from '../src/player/level';
import { linkedPlan, standOn, waysIn } from './helpers/pagePlan';

describe.each([['goosemere', 9], ['foxhall', 40]] as const)('the long ways of %s %i', (id, seed) => {
  let [dressed, level, graph, placed] = [] as unknown as [DressedCastle, Level, NavGraph, Placed];
  beforeAll(() => { dressed = dressCastle(planFor(settle(castleNamed(id)!.recipe, seed), seed, true).plan); }, 60_000);
  beforeAll(() => { ({ level, graph } = standOn(dressed)); }, 60_000);
  beforeAll(() => {
    const placing = placeAll(linkedPlan(dressed, level, graph, waysIn(dressed, level, graph)), dressed, level, nameRooms(dressed), graph);
    let step = placing.next();
    while (!step.done) step = placing.next();
    placed = step.value;
  }, 60_000);
  const cut = () => placed.plan.beats.filter(({ isHalfway, game }) => isHalfway && game).length - placed.same.beats.filter(({ isHalfway, game }) => isHalfway && game).length;

  it('are cut where both parts then have something', () => {
    expect(cut()).toBeGreaterThan(0);
    placed.plan.beats.forEach((beat, i) => { if (beat.isHalfway && beat.game) expect(endsWith(placed.plan, i)).toBeGreaterThan(i); });
  });
  it('leave a plan that holds, with all that there was to do', () => {
    expect(checkPlan(placed.plan, dressed, graph, level)).toEqual(checkPlan(placed.same, dressed, graph, level));
    const things = ({ beats }: { beats: readonly Beat[] }) => beats.flatMap(({ item, friend, kind }) => item?.kind ?? friend?.who ?? (kind === 'walk' ? [] : kind));
    expect(things(placed.plan)).toEqual(things(placed.same));
    const games = ({ beats }: { beats: readonly Beat[] }) => beats.flatMap(({ game }) => game?.name ?? []);
    for (const name of games(placed.same)) expect(games(placed.plan)).toContain(name);
    expect(games(placed.plan).length).toBeGreaterThanOrEqual(games(placed.same).length + cut());
  });
  it('have their links told of by the scenes that make and need them', () => {
    const { beats, doors = [] } = placed.plan;
    // A door that Fox's own way goes round, by a ledge, is barred for nobody else.
    for (const { by, for: need, at: [x, y] } of doors.filter((door) => door.by !== door.for)) {
      expect(beats[by].isHalfway).toBeFalsy();
      expect(beats[need].route.path.some((node) => Math.hypot(graph.x[node] - x, graph.y[node] - y) < 0.05)).toBe(true);
    }
    for (const { for: need } of placed.plan.windows ?? []) expect(beats[need].comesIn).toBeDefined();
    for (const { links = [] } of beats) for (const { kind, beat } of links) if (kind === 'window') expect(beats[beat].comesIn).toBeDefined();
    beats.forEach(({ links = [] }, i) => { for (const { beat, for: who } of links) { expect(beat).toBeGreaterThan(i); expect(beats[beat].who).toBe(who); } });
  });
});

it('a first part is over once its minigame is, though that led out of the room; and not while there is still a way to go', () => {
  const beat = (more: object) => ({ isHalfway: true, where: { room: 'hall' }, game: { room: 'hall' }, ...more }) as unknown as Beat;
  expect(isPastHalfway(beat({}), true)).toBe(true);
  expect([isPastHalfway(beat({}), false), isPastHalfway(beat({ game: { room: 'study' } }), true), isPastHalfway(beat({ isHalfway: undefined }), true), isPastHalfway(beat({ game: undefined }), undefined)]).toEqual([false, false, false, false]);
  expect(FAR).toBe(30);
});
