// Dog's push as a link (src/heist/dogsPlace.ts): the sacks that she shifts are for another of the crew, and the plan says so.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { withDogsWork } from '../src/heist/dogsPlace';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { withLinks } from '../src/heist/links';
import type { Clock } from '../src/heist/clock';
import { beenHere, type LinksNow } from '../src/heist/linksInPlay';
import type { Beat, Plan } from '../src/heist/plan';
import { clearOf, marksOf, nameRooms } from '../src/heist/places';
import { goalOf } from '../src/heist/scenes/goals';
import type { LaidCells } from '../src/minigames/push/cellsOnPage';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Player } from '../src/player/movement';

// Without the bridge that Owlscar asks for on Fox's way, which makes other castles of these.
describe.each([['bearbridge', 6], ['owlscar', 2]] as const)('the sacks that Dog shifts in %s %i', (id, seed) => {
  let [dressed, level, graph, bare] = [] as unknown as [DressedCastle, Level, NavGraph, Plan];
  beforeAll(() => { dressed = dressCastle(planFor(settle({ ...castleNamed(id)!.recipe, highBridges: 0 }, seed), seed, true).plan); }, 60_000);
  beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); }, 60_000);
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); }, 60_000);
  beforeAll(() => { bare = planFromAnswer(dressed, graph, level)!.plan; }, 60_000);

  it('are a link to whoever comes through after her, in the plan, as her goal, and where they come to it', () => {
    const names = nameRooms(dressed);
    const plan = withDogsWork(bare, dressed.storeys, graph, names);
    const by = plan.beats.findIndex(({ game }) => game?.name === 'push');
    const link = plan.beats[by].links!.at(-1)!;
    const after = plan.beats[link.beat];
    expect(after.who).toBe(link.for);
    expect(link.beat).toBeGreaterThan(by);
    expect(link.words).toMatch(/^Dog shifts the sacks, so that (Mouse|Bat) can come through\.$/);
    expect(goalOf(plan, by, names).words).toContain(link.words.slice(4, -1));
    // It is on their way, where a sack of hers stood: and there they are told whose work it is, in that scene and in none before.
    const { work } = plan.beats[by].game!.laid as LaidCells;
    expect(work.start.sacks.some((sack) => Math.hypot(work.board.cells[sack].x - link.at.x, work.board.cells[sack].z - link.at.z) < 0.1)).toBe(true);
    const room = after.route.through.find((one) => (plan.beats[by].game!.laid as LaidCells).rooms.includes(one)) ?? after.where.room;
    const said = (beat: number) => beenHere({ plan, clock: { beat } as Clock } as LinksNow, { ...link.at } as Player, room);
    expect(after.route.path.some((node) => Math.hypot(graph.x[node] - link.at.x, graph.y[node] + link.at.z) < 0.1)).toBe(true);
    expect([said(link.beat), said(by)]).toEqual(['Dog has been here.', undefined]);
  }, 30_000);
});

describe('sacks that the other comes to late, in Bearbridge 12', () => {
  let [dressed, level, graph, bare] = [] as unknown as [DressedCastle, Level, NavGraph, Plan];
  beforeAll(() => { dressed = dressCastle(planFor(settle(castleNamed('bearbridge')!.recipe, 12), 12, true).plan); }, 60_000);
  beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); }, 60_000);
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); }, 60_000);
  beforeAll(() => { bare = planFromAnswer(dressed, graph, level)!.plan; }, 60_000);

  it('are there, and are not told as done for them', () => {
    const plan = withDogsWork(bare, dressed.storeys, graph, nameRooms(dressed));
    const by = plan.beats.findIndex(({ game }) => game?.name === 'push');
    expect(by).toBeGreaterThanOrEqual(0);
    expect(plan.beats[by].links ?? []).toEqual([]);
    expect(goalOf(plan, by, nameRooms(dressed)).words).not.toContain('so that');
  }, 30_000);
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

describe('a place that somebody only passes, in Owlscar 11', () => {
  let [dressed, level, graph, bare] = [] as unknown as [DressedCastle, Level, NavGraph, Plan];
  beforeAll(() => { dressed = dressCastle(planFor(settle({ ...castleNamed('owlscar')!.recipe, highBridges: 0 }, 11), 11, true).plan); }, 60_000);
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
