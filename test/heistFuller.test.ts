// No scene of nothing (src/heist/fuller.ts, #425): a walk that a link has left short takes what its room has. In the
// page's own castles, made as the page makes them, a step in each hook.
import { beforeAll, describe, expect, it } from 'vitest';
import { planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { roomsWithHoles } from '../src/castle/mouseholes';
import { settle } from '../src/castle/wish';
import type { NavGraph } from '../src/guards/navigation';
import { isByRope, withWayIn } from '../src/heist/batRope';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { isNothing, isShortScene, withSomething } from '../src/heist/fuller';
import { withLinks } from '../src/heist/links';
import { clearOf, marksOf, nameRooms, type NamedRoom } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import type { Level } from '../src/player/level';
import { withScenes } from '../src/heist/watches';
import { wayInWindow } from '../src/heist/wayInWindow';
import { standOn, waysIn, type WaysIn } from './helpers/pagePlan';

// 1: Dog's hole makes Mouse's way to the kitchen short, and she takes a key there. 19: Dog's own way there is short. 2: nothing to mend.
describe.each([[1, 'mouse', 'Silver ewer'], [19, 'dachshund', 'Silver ewer'], [2, undefined, undefined]] as const)('castle %i', (seed, who, kind) => {
  let [dressed, level, graph, ways, names, before, plan] = [] as unknown as [DressedCastle, Level, NavGraph, WaysIn, Map<string, NamedRoom>, Plan, Plan];
  beforeAll(() => { dressed = dressCastle(planFor(settle({}, seed), seed, true).plan); }, 60_000);
  beforeAll(() => { ({ level, graph } = standOn(dressed)); }, 60_000);
  beforeAll(() => { ways = waysIn(dressed, level, graph); }, 60_000);
  beforeAll(() => {
    const { starts, flight } = ways;
    names = nameRooms(dressed);
    const told = withWayIn(planFromAnswer(dressed, graph, level, starts, flight ? 'bat' : undefined, isByRope(flight) && flight.passage !== undefined)!.plan, flight);
    const guide = { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, told.signs) };
    before = withLinks(told, { ...guide, holes: roomsWithHoles(dressed) }, dressed.doors, clearOf(dressed), wayInWindow(flight, dressed), { dressed, level });
    plan = withSomething(before, guide, level);
  }, 60_000);

  it('has no short walk to a room with something to take that nobody takes', () => {
    const taken = new Set(plan.beats.map(({ item }) => item?.kind));
    for (const beat of plan.beats.filter(isNothing)) {
      const { source } = names.get(beat.where.room)!;
      expect(!source || source.kind === 'Crown' || taken.has(source.kind), beat.words).toBe(true);
    }
  });

  it('changes only that scene, which keeps its room, its place in the plan and its links', () => {
    const changed = plan.beats.flatMap((beat, i) => (beat.kind === before.beats[i].kind ? [] : [i]));
    expect(changed.length).toBe(who ? 1 : 0);
    if (!who) return expect(plan).toBe(before);
    const [was, now] = [before.beats[changed[0]], plan.beats[changed[0]]];
    expect(isNothing(was)).toBe(true);
    expect(now).toMatchObject({ who, kind: 'pick up', item: { kind }, where: was.where, round: was.round, needs: was.needs, leaves: was.leaves, slower: was.slower });
    expect(now.links).toEqual(was.links);
    expect(now.hand).toBe(was.hand);
    expect(now.route.path.slice(0, was.route.path.length)).toEqual(was.route.path);
    expect(now.route.path.slice(was.route.path.length).every((id) => graph.room[id] === was.where.room)).toBe(true);
    expect(now.route.length).toBeGreaterThan(was.route.length);
    expect(now.target).toBeGreaterThan(was.target);
  });

  it('has a minigame in that scene besides, and one that the heist has nowhere else', () => {
    const scened = withScenes(plan, dressed, level, names, graph);
    const i = plan.beats.findIndex((beat, k) => beat.kind !== before.beats[k].kind);
    if (who) expect(isShortScene(plan.beats[i]) && scened.beats[i].game).toBeTruthy();
    if (who) expect(scened.beats.filter(({ game }) => game?.name === scened.beats[i].game!.name)).toHaveLength(1);
    expect(checkPlan(scened, dressed, graph, level).map(String)).toEqual([]);
  }, 60_000);

  it('is still a plan that can be done', () => expect(checkPlan(plan, dressed, graph, level).map(String)).toEqual([]));
});
