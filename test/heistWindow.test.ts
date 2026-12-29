// The fourth link, the window (src/heist/links.ts): one of the crew opens from inside the window that Bat glides in at,
// in a scene of their own just before his. In castles of the page's own wishes, made as heist.html makes them, each step
// in a hook of its own; and the key never goes to Bat before he has come in.
import { anyTurn } from './helpers/anyTurn';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { castleNamed } from '../src/campaign/castles';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { toldOf } from './helpers/told';
import { isGathered } from '../src/heist/goingOn';
import { planFromAnswer, startsOf } from '../src/heist/fromAnswer';
import { findOpeningClimb, OPENING_ROUND, startsOver } from '../src/heist/openingClimb';
import { findBatsWayIn, isByRope, startsIn, withWayIn, type BatRope } from '../src/heist/batRope';
import type { BatFlight } from '../src/heist/batFlight';
import { wayInWindow } from '../src/heist/wayInWindow';
import { LINK_WINDOW, windowFact, windowWords, withLinks } from '../src/heist/links';
import { clearOf, marksOf, nameRooms } from '../src/heist/places';
import type { Plan, Start } from '../src/heist/plan';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { flatGround } from './helpers/castleChecks';

const run = <T>(made: Generator<void, T>): T => { let next = made.next(); while (!next.done) next = made.next(); return next.value; };

// Seeds whose Bat glides in: in 49 Mouse is nearest his window, in 8 Fox is a few steps from it, in 12 Dog. In 2 he comes to a high bridge instead.
// In the campaign's Foxhall 2 he comes in at a window too: 3 was the seed until its rooms were made grand (#213), and now has none.
describe.each([['of the page’s own wishes', 49], ['of the page’s own wishes', 8], ['of the page’s own wishes', 12], ['foxhall', 2]] as const)('the window in castle %s, seed %i', (named, seed) => {
  let [made, dressed, level, graph, starts, flight, plan, linked] = [] as unknown as [FloorPlan, DressedCastle, Level, NavGraph, Start[], BatFlight | BatRope, Plan, Plan];
  beforeAll(() => { made = planFor(settle(named === 'foxhall' ? castleNamed('foxhall')!.recipe : {}, seed), seed, true).plan; });
  beforeAll(() => { dressed = dressCastle(made); });
  beforeAll(() => { level = createMeshLevel([flatGround(dressed.storeys), ...castleSolids(dressed)]); });
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); });
  beforeAll(() => {
    const own = startsOf(dressed, graph);
    const climb = run(findOpeningClimb({ dressed, level }, graph, own.find(({ who }) => who === 'fox'), OPENING_ROUND, dressed.plan.seed));
    starts = climb ? startsOver(own, climb, graph) : own;
  });
  beforeAll(() => {
    const found = run(findBatsWayIn({ dressed, level }, graph, starts, dressed.plan.seed));
    if (!found) throw new Error(`castle ${seed} has no way in for Bat`);
    flight = found;
  });
  beforeAll(() => { plan = withWayIn(planFromAnswer(dressed, graph, level, startsIn(starts, flight, graph), 'bat', isByRope(flight) && flight.passage !== undefined)!.plan, flight); });
  beforeAll(() => {
    const names = nameRooms(dressed);
    linked = withLinks(plan, { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, plan.signs) }, dressed.doors, clearOf(dressed), wayInWindow(flight, dressed));
  });

  it('is opened from inside by another of the crew, in a scene of their own just before Bat comes in at it', () => {
    expect(linked.windows).toHaveLength(1);
    const [window] = linked.windows!;
    const [opener, flier] = [linked.beats[window.by], linked.beats[window.for]];
    expect(window.for).toBe(window.by + 1);
    expect(flier.comesIn?.name).toBe(isByRope(flight) ? 'over' : 'glide');
    expect(flier.who).toBe('bat');
    expect(opener.who).not.toBe('bat');
    expect(opener.kind).toBe('unlatch');
    expect(window.room).toBe(wayInWindow(flight, dressed)!.room);
    // It ends in the window's own room, wherever the plan starts Bat, and is no long walk.
    const inside = opener.route.path.at(-1)!;
    expect(graph.room[inside]).toBe(window.room);
    expect(opener.route.length).toBeLessThanOrEqual(LINK_WINDOW.farthest);
    // From where their last beat left them, or where they came in; and never as a round's first scene, which would go on from
    // where the crew gathered instead (#498: Dog went from where she began, at the first of Bat's round).
    const last = linked.beats.slice(0, window.by).filter(({ who }) => who === opener.who).at(-1);
    expect(opener.route.path[0]).toBe(last ? last.route.path.at(-1) : linked.starts!.find(({ who }) => who === opener.who)!.node);
    expect(isGathered(linked, window.by)).toBe(false);
    // Through no door that is still shut then.
    for (const door of linked.doors ?? []) {
      if (door.by < window.by) continue;
      const through = opener.route.path.some((id) => graph.kind[id] === 'way' && Math.hypot(graph.x[id] - door.at[0], graph.y[id] - door.at[1]) < 1e-3 && Math.abs(graph.height[id] - door.at[2]) < 0.5);
      expect(through).toBe(false);
    }
  });

  it('opens where the one sent stands: the place they are sent to is within reach of the place inside it', () => {
    const [window] = linked.windows!;
    const end = linked.beats[window.by].route.path.at(-1)!;
    // The flier is started on the window's own spot inside, a step from the graph's place; the opener comes that close too.
    expect(Math.hypot(graph.x[end] - window.inside.x, -graph.y[end] - window.inside.z)).toBeLessThanOrEqual(1.5);
    // Shutters: across the opening, on the room's side, its sill below its head.
    expect(window.top).toBeGreaterThan(window.foot);
    expect(Math.hypot(...window.out)).toBeCloseTo(1, 6);
    expect((window.inside.x - window.at.x) * window.out[0] + (window.inside.z - window.at.z) * window.out[1]).toBeLessThan(0);
  });

  it('goes on the plan as a link and a fact, which the plan’s check finds in order', () => {
    const [window] = linked.windows!;
    const fact = windowFact(window);
    const [opener, flier] = [linked.beats[window.by], linked.beats[window.for]];
    expect(opener.leaves).toContain(fact);
    expect(flier.needs).toContain(fact);
    expect(flier.slower[fact]).toBe(LINK_WINDOW.slower);
    expect(opener.links).toContainEqual({ kind: 'window', for: 'bat', beat: window.for, words: anyTurn((turn) => windowWords(opener.who, 'bat', window.told, turn)), at: window.at });
    expect(checkPlan(linked, dressed, graph, level).map(String)).toEqual([]);
  });

  it('is told as it is opened, and Bat comes in at it before our eyes, or it is told again where he does (#94)', () => {
    const [window] = linked.windows!;
    const told = (i: number) => toldOf(linked, i, nameRooms(dressed), graph);
    const opened = told(window.by);
    if (opened.beats.includes(window.for)) expect(opened.words).toMatch(/ opens? a window\. And in comes (?:the|our) bat/);
    else expect(opened.words).toMatch(/ opens? a window, so that (?:the|our) bat(?: friend)? can come in\./);
    expect(told(window.for).words).toMatch(/will (?:come in at the open window|go over the roofs)/);
  });

  it('leaves the key to nobody who has not come in: never Bat in the scene he glides in', () => {
    for (const key of linked.keys ?? []) {
      const locked = linked.doors![key.door];
      expect(linked.beats[locked.for].comesIn).toBeUndefined();
    }
  });
});
