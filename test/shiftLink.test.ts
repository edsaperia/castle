// Dog's push as a link (src/heist/dogsPlace.ts): the sacks that she shifts are for another of the crew, and the plan says so.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids, type Planned } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, pathLength, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { everyShiftLine, SHIFT, withDogsWork } from '../src/heist/dogsPlace';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { withLinks } from '../src/heist/links';
import type { Clock } from '../src/heist/clock';
import { beenHere, type LinksNow } from '../src/heist/linksInPlay';
import type { Beat, Plan } from '../src/heist/plan';
import { clearOf, marksOf, nameRooms } from '../src/heist/places';
import { goalOf } from '../src/heist/scenes/goals';
import type { LaidCells } from '../src/minigames/push/cellsOnPage';
import type { Level } from '../src/player/level';
import { firstCastleInHooks } from './helpers/firstCastle';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Player } from '../src/player/movement';
import { dressedInHooks } from './helpers/castleInHooks';

/** The heist of a castle as it is walked, with her sacks laid in it. */
function heistOf({ plan: floors, dressed: made }: Planned) {
  const dressed = made ?? dressCastle(floors);
  const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
  const graph = buildNavGraph(dressed.storeys);
  while (!clearJoins(graph, level)(1000));
  const names = nameRooms(dressed);
  const bare = planFromAnswer(dressed, graph, level)!.plan;
  const plan = withDogsWork(bare, dressed.storeys, graph, names);
  const by = plan.beats.findIndex(({ game }) => game?.name === 'push');
  return by < 0 ? undefined : { graph, names, bare, storeys: dressed.storeys, plan, by, link: plan.beats[by].links?.find(({ words }) => everyShiftLine().includes(words)) };
}
type Own = NonNullable<ReturnType<typeof heistOf>>;
const ID = ['bearbridge', 'owlscar'] as const;
/** How far the other walks to where the first of the sacks on their way stood; nowhere if none is. */
function farToThem({ graph, plan, by }: Own): number {
  const { work: { board: { cells }, start: { sacks }, forBeat } } = plan.beats[by].game!.laid as LaidCells;
  const { path } = plan.beats[forBeat].route;
  const k = path.findIndex((id) => sacks.some((sack) => Math.hypot(graph.x[id] - cells[sack].x, graph.y[id] + cells[sack].z) < 0.1 && Math.abs((graph.floor[id] - 1) * 2 - cells[sack].y) < 1));
  return k < 0 ? Infinity : pathLength(graph, path.slice(0, k + 1));
}

describe('the sacks that Dog shifts', () => {
  let own: Own;
  firstCastleInHooks({ what: 'sacks that the other comes to soon, but not where they set out from', id: ID, has: (planned) => { const one = heistOf(planned); return one?.link && farToThem(one) > 0 ? one : undefined; } }, (found) => { own = found; });

  it('are a link to whoever comes through after her, in the plan, as her goal, and where they come to it', () => {
    const { graph, names, plan, by } = own;
    const link = own.link!;
    const after = plan.beats[link.beat];
    expect(after.who).toBe(link.for);
    expect(link.beat).toBeGreaterThan(by);
    expect(link.words).toMatch(/^(The dog|Our dog(?: friend)?) shifts the sacks, so that (?:the|our) (?:mouse|bat|dog)(?: friend)? can come through\.$/);
    expect(goalOf(plan, by, names).words).toMatch(/ (?:the|our) dog(?: friend)? will shift the sacks, so that (?:the|our) (?:mouse|bat)(?: friend)? can come through\.$/);
    expect(farToThem(own)).toBeLessThanOrEqual(SHIFT.soon);
    // It is on their way, where a sack of hers stood: and there they are told whose work it is, in that scene and in none before.
    const { rooms } = plan.beats[by].game!.laid as LaidCells;
    // They may set out from the room that it is in.
    const room = [graph.room[after.route.path[0]], ...after.route.through, after.where.room].find((one) => rooms.includes(one));
    const said = (beat: number) => beenHere({ plan, clock: { beat } as Clock } as LinksNow, { ...link.at } as Player, room);
    expect(after.route.path.some((node) => Math.hypot(graph.x[node] - link.at.x, graph.y[node] + link.at.z) < 0.1)).toBe(true);
    expect([said(link.beat), said(by)]).toEqual(['The dog has been here.', undefined]);
  });

  it('are there, but not told as done for them, where they come to them late', () => {
    const { graph, names, bare, storeys, link } = own;
    // The same heist, with the other going to and fro for longer than that before they set out.
    const beats = bare.beats.map((beat, i): Beat => {
      if (i !== link!.beat) return beat;
      const { route } = beat;
      const [a, b] = route.path;
      const there = pathLength(graph, [a, b, a]);
      return { ...beat, route: { ...route, path: [...Array.from({ length: Math.ceil(SHIFT.soon / there) + 1 }, () => [a, b]).flat(), ...route.path] } };
    });
    const late = withDogsWork({ ...bare, beats }, storeys, graph, names);
    const by = late.beats.findIndex(({ game }) => game?.name === 'push');
    expect(by).toBe(own.by);
    expect(late.beats[by].links ?? []).toEqual(bare.beats[by].links ?? []);
    expect(goalOf(late, by, names).words).not.toMatch(/shifts? the sacks/);
  });
});

describe('a scene of Dog’s that has its game already', () => {
  it('is given no sacks besides', () => {
    // The search is asked nothing of the castle where she has no other scene: the ways are made of these alone.
    const beat = { who: 'dachshund', game: { name: 'ram' }, route: { path: [] } } as unknown as Beat;
    const storeys = { plan: { recipe: { crossings: 1 }, openings: [] } } as unknown as DressedCastle['storeys'];
    const plan = { crew: ['dachshund', 'mouse'], seed: 1, beats: [beat, { who: 'mouse', route: { path: [] } }] } as unknown as Plan;
    expect(withDogsWork(plan, storeys, {} as NavGraph, new Map())).toBe(plan);
  });
});

describe('a place that somebody only passes, in Owlscar 12', () => {
  let [dressed, level, graph, bare] = [] as unknown as [DressedCastle, Level, NavGraph, Plan];
  dressedInHooks(settle({ ...castleNamed('owlscar')!.recipe, highBridges: 0 }, 12), 12, true, (own) => { dressed = own; });
  beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); }, 60_000);
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); }, 60_000);
  beforeAll(() => { bare = planFromAnswer(dressed, graph, level)!.plan; }, 60_000);

  it('is still passed by them once the links are in, in whichever scene they go by it', () => {
    // As a link does that has Dog go by the stairs a scene sooner: what it was asked of is not where she passes it.
    const passed = bare.places!.find(({ by }) => by.some(({ endsThere }) => !endsThere))!;
    expect(passed).toBeDefined();
    const wrong: Plan = { ...bare, places: bare.places!.map((place) => (place === passed ? { ...place, by: place.by.map((one) => ({ ...one, beat: bare.beats.findIndex(({ who }) => who === one.who) })) } : place)) };
    const linked = withLinks(wrong, { graph, storeys: dressed.storeys, names: nameRooms(dressed), marks: marksOf(dressed, bare.signs) }, dressed.doors, clearOf(dressed), undefined, { dressed, level });
    expect(checkPlan(linked, dressed, graph, level).map(String).filter((one) => one.includes('the place'))).toEqual([]);
  }, 30_000);
});
