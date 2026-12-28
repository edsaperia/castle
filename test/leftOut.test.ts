// Scenes that came to nothing are left out of the plan once the minigames are placed (src/heist/leftOut.ts).
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import type { Guide } from '../src/heist/guide';
import { withoutEmpty } from '../src/heist/leftOut';
import { marksOf, nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import { withScenes } from '../src/heist/watches';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Level } from '../src/player/level';

let [dressed, guide, level, whole, left] = [] as unknown as [DressedCastle, Guide & { graph: NonNullable<Guide['graph']> }, Level, Plan, Plan];
// The first of Foxhall's castles whose plan has one: a hook to each.
for (let seed = 1; seed <= 20; seed++) beforeAll(() => {
  if (left) return;
  const own = dressCastle(planFor(settle(castleNamed('foxhall')!.recipe, seed), seed, true).plan);
  const graph = buildNavGraph(own.storeys);
  const stone = createMeshLevel(castleSolids(own));
  while (!clearJoins(graph, stone)(1000));
  const names = nameRooms(own);
  const plan = withScenes(planFromAnswer(own, graph, stone)!.plan, own, stone, names, graph);
  const by = { graph, storeys: own.storeys, names, marks: marksOf(own, plan.signs) };
  const without = withoutEmpty(plan, by);
  if (without !== plan) [dressed, guide, level, whole, left] = [own, by, stone, plan, without];
}, 60_000);

describe('a plan with a scene that came to nothing', () => {
  const gone = () => whole.beats.filter(({ where, who, kind }) => !left.beats.some((beat) => beat.where.room === where.room && beat.who === who && beat.kind === kind));
  it('has it no more, and every other that it had, in the same order', () => {
    expect(gone()).toHaveLength(whole.beats.length - left.beats.length);
    for (const { kind, game, item } of gone()) expect([kind, game, item]).toEqual(['walk', undefined, undefined]);
    expect(left.beats.map(({ where }) => where.room)).toEqual(whole.beats.filter((beat) => !gone().includes(beat)).map(({ where }) => where.room));
  });
  it('is still one that holds, with every minigame on the way of its scene', () => {
    expect(checkPlan(left, dressed, guide.graph, level)).toEqual([]);
    expect(left.beats.map(({ game }) => game?.name)).toEqual(whole.beats.filter((beat) => !gone().includes(beat)).map(({ game }) => game?.name));
    for (const { game, route } of left.beats) if (game) expect(route.path.some((id) => guide.graph.room[id] === game.room)).toBe(true);
  });
  it('has as many rounds, and is the same when asked again', () => {
    expect([...new Set(left.beats.map(({ round }) => round))]).toEqual([...new Set(whole.beats.map(({ round }) => round))]);
    expect(withoutEmpty(left, guide)).toBe(left);
  });
});
