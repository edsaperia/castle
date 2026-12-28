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
import { isEmptyScene } from '../src/heist/sets';
import { marksOf, nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import { withScenes } from '../src/heist/watches';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Level } from '../src/player/level';

let [dressed, guide, level, told, whole, left] = [] as unknown as [DressedCastle, Guide & { graph: NonNullable<Guide['graph']> }, Level, Plan, Plan, Plan];
// Foxhall 14 as it was before its walks were to be short, where Dog's walk came to nothing, and Bat, who is next, would go on without it by a shorter
// way than past his shot. A step in each hook.
beforeAll(() => { dressed = dressCastle(planFor(settle({ ...castleNamed('foxhall')!.recipe, shortWalks: 0 }, 14), 14, true).plan); }, 60_000);
beforeAll(() => {
  const graph = buildNavGraph(dressed.storeys);
  level = createMeshLevel(castleSolids(dressed));
  while (!clearJoins(graph, level)(1000));
  const names = nameRooms(dressed);
  told = withScenes(planFromAnswer(dressed, graph, level)!.plan, dressed, level, names, graph);
  guide = { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, told.signs) };
  // Without the minigame of whoever is next, nothing is missed.
  const next = told.beats.findIndex((beat) => isEmptyScene(beat) && !beat.game) + 1;
  whole = { ...told, beats: told.beats.map(({ game, ...beat }, k) => (k === next || !game ? beat : { ...beat, game })) };
  left = withoutEmpty(whole, guide);
}, 60_000);

it('a scene that came to nothing stays, where whoever is next would miss their minigame without it', () => {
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
