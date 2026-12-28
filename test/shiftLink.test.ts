// Dog's push as a link (src/heist/dogsPlace.ts): the sacks that she shifts are for another of the crew, and the plan says so.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { castleSolids, type Planned } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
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
import { firstCastleInHooks } from './helpers/firstCastle';
import type { Player } from '../src/player/movement';

/** A castle with its heist told, as the tests below want it. */
function heistOf({ plan: made, dressed: own }: Planned) {
  const dressed = own ?? dressCastle(made);
  const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
  const graph = buildNavGraph(dressed.storeys);
  while (!clearJoins(graph, level)(1000));
  return { dressed, level, graph, bare: planFromAnswer(dressed, graph, level)!.plan };
}

// In the first castles of Bearbridge and Owlscar whose heist has the push (#386: no castle named by its number).
describe('the sacks that Dog shifts', () => {
  let found: readonly { dressed: DressedCastle; graph: NavGraph; plan: Plan; by: number }[];
  firstCastleInHooks({ what: 'Dog’s push for another of the crew', id: ['bearbridge', 'owlscar'], least: 2, among: 20, has: (planned) => {
    const { dressed, graph, bare } = heistOf(planned);
    const plan = withDogsWork(bare, dressed.storeys, graph, nameRooms(dressed));
    const by = plan.beats.findIndex(({ game }) => game?.name === 'push');
    return by < 0 ? undefined : { dressed, graph, plan, by };
  } }, (_, __, all) => { found = all; });

  it('are a link to whoever comes through after her, in the plan, as her goal, and where they come to it', () => {
    for (const { dressed, graph, plan, by } of found) {
      const names = nameRooms(dressed);
      const link = plan.beats[by].links!.at(-1)!;
      const after = plan.beats[link.beat];
      expect(after.who).toBe(link.for);
      expect(link.beat).toBeGreaterThan(by);
      expect(link.words).toMatch(/^(The dog|Our dog(?: friend)?) shifts the sacks, so that (?:the|our) (?:mouse|bat|dog)(?: friend)? can come through\.$/);
      expect(goalOf(plan, by, names).words).toMatch(/ (?:the|our) dog(?: friend)? will shift the sacks, so that (?:the|our) (?:mouse|bat)(?: friend)? can come through\.$/);
      // It is on their way, on her board: and there they are told whose work it is, in that scene and in none before.
      const room = after.route.through.find((one) => (plan.beats[by].game!.laid as LaidCells).rooms.includes(one)) ?? after.where.room;
      const said = (beat: number) => beenHere({ plan, clock: { beat } as Clock } as LinksNow, { ...link.at } as Player, room);
      expect(after.route.path.some((node) => Math.hypot(graph.x[node] - link.at.x, graph.y[node] + link.at.z) < 0.1)).toBe(true);
      expect([said(link.beat), said(by)]).toEqual(['The dog has been here.', undefined]);
    }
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

// In the first castle of Owlscar or Bearbridge whose plan has a place that one of the two only passes.
describe('a place that somebody only passes', () => {
  let [dressed, level, graph, bare] = [] as unknown as [DressedCastle, Level, NavGraph, Plan];
  firstCastleInHooks({ what: 'a place that one of the two only passes', id: ['owlscar', 'bearbridge'], least: 1, among: 20, has: (planned) => {
    const own = heistOf(planned);
    return own.bare.places?.some(({ by }) => by.some(({ endsThere }) => !endsThere)) ? own : undefined;
  } }, (own) => { ({ dressed, level, graph, bare } = own); });

  it('is still passed by them once the links are in, in whichever scene they go by it', () => {
    // As a link does that has Dog go by the stairs a scene sooner: what it was asked of is not where she passes it.
    const passed = bare.places!.find(({ by }) => by.some(({ endsThere }) => !endsThere))!;
    expect(passed).toBeDefined();
    const wrong: Plan = { ...bare, places: bare.places!.map((place) => (place === passed ? { ...place, by: place.by.map((one) => ({ ...one, beat: bare.beats.findIndex(({ who }) => who === one.who) })) } : place)) };
    const linked = withLinks(wrong, { graph, storeys: dressed.storeys, names: nameRooms(dressed), marks: marksOf(dressed, bare.signs) }, dressed.doors, clearOf(dressed), undefined, { dressed, level });
    expect(checkPlan(linked, dressed, graph, level).map(String).filter((one) => one.includes('the place'))).toEqual([]);
  }, 30_000);
});
