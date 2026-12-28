// Scenes that came to nothing are left out of the plan once the minigames are placed (src/heist/leftOut.ts).
import { describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import type { Guide } from '../src/heist/guide';
import { withoutEmpty } from '../src/heist/leftOut';
import { isEmptyScene } from '../src/heist/sets';
import { marksOf, nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import { withScenes } from '../src/heist/watches';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Level } from '../src/player/level';
import { firstInHooks } from './helpers/firstCastle';

let [dressed, guide, level, told, whole, left] = [] as unknown as [DressedCastle, Guide & { graph: NonNullable<Guide['graph']> }, Level, Plan, Plan, Plan];
// The first of Bearbridge's heists where a walk came to nothing and is kept all the same (#386: not one castle by its
// number, for a change to the castles makes it another). A heist in each hook.
firstInHooks({
  what: 'a walk that came to nothing and stays',
  has: (seed) => {
    const own = dressCastle(planFor(settle(castleNamed('bearbridge')!.recipe, seed), seed, true).plan);
    const graph = buildNavGraph(own.storeys);
    const solid = createMeshLevel(castleSolids(own));
    while (!clearJoins(graph, solid)(1000));
    const answer = planFromAnswer(own, graph, solid);
    if (!answer) return undefined;
    const names = nameRooms(own);
    const plan = withScenes(answer.plan, own, solid, names, graph);
    const ways = { graph, storeys: own.storeys, names, marks: marksOf(own, plan.signs) };
    const isKept = plan.beats.some((beat) => isEmptyScene(beat) && !beat.game) && withoutEmpty(plan, ways) === plan;
    return isKept ? { own, ways, solid, plan } : undefined;
  },
}, ({ own, ways, solid, plan }) => {
  [dressed, guide, level, told] = [own, ways, solid, plan];
  // Without the minigame of whoever is next, nothing is missed.
  const next = told.beats.findIndex((beat) => isEmptyScene(beat) && !beat.game) + 1;
  whole = { ...told, beats: told.beats.map(({ game, ...beat }, k) => (k === next || !game ? beat : { ...beat, game })) };
  left = withoutEmpty(whole, guide);
});

it('a scene that came to nothing stays only where whoever is next would miss their minigame without it', () => {
  const at = told.beats.findIndex((beat) => isEmptyScene(beat) && !beat.game);
  expect(told.beats[at + 1].game).toBeDefined();
  expect(withoutEmpty(told, guide)).toBe(told);
});

describe('a plan with a scene that came to nothing', () => {
  const gone = () => whole.beats.filter(({ where, who, kind }) => !left.beats.some((beat) => beat.where.room === where.room && beat.who === who && beat.kind === kind));
  it('has one', () => expect(left.beats.length).toBeLessThan(whole.beats.length));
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
