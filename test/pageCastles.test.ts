import { describe, expect, it } from 'vitest';
import { isGreatPrize } from '../src/play/carry';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { makePlan } from '../src/heist/makePlan';
import { standInHooks } from './helpers/castleInHooks';
import { walkEveryRoute, type Standing } from './helpers/grandChecks';

/**
 * A castle as the page makes it for each symmetry, by a seed that gives it, with its wall, its site, how many gates it
 * has and whether it has open stairwells. An irregular wall follows its land, which these castles stand without
 * (test/castleKinds.test.ts has one on its land).
 */
const CASTLES = [
  ['none', 8863, 'square', 'valley', 1, true],
  ['mirror', 3001, 'octagonal', 'river', 1, true],
  ['axisMirror', 8863, 'square', 'valley', 2, true],
  ['halfTurn', 6909, 'square', 'gorge', 2, true],
  ['quarterTurn', 4955, 'concentric', 'valley', 4, false],
  ['twoMirrors', 3978, 'concentric', 'valley', 2, false],
  ['fourMirrors', 8863, 'square', 'valley', 4, false],
  ['eightfold', 6909, 'octagonal', 'valley', 4, false],
] as const;

describe.each(CASTLES)('the page’s castle with the symmetry %s, from seed %i', (symmetry, seed, curtainWall, siteKind, gates, hasWells) => {
  let castle: Standing;
  // The plan is the same whatever stands before its gates, and on flat ground there is no way round a moat.
  standInHooks({ ...settle({ symmetry }, seed), entrance: 'plain' }, seed, (made) => { castle = made; });

  it('has the wall and the gates that go with it, and magic 2', () => {
    const { recipe, gates: own, rooms } = castle.plan;
    expect(recipe).toMatchObject({ symmetry, curtainWall, siteKind, magic: 2 });
    expect(own).toHaveLength(gates);
    expect(rooms.some(({ kind }) => kind === 'stairwell')).toBe(hasWells);
  });

  it('can be walked along every route to its top room', () => walkEveryRoute(castle));

  it('gives a heist six beats, the great prize last', () => {
    const { dressed, level } = castle;
    const graph = buildNavGraph(dressed.storeys);
    while (!clearJoins(graph, level)(1000));
    const plan = makePlan(dressed, graph, level);
    expect(plan.beats).toHaveLength(6);
    expect(plan.beats.at(-1)!.item!.kind).toSatisfy(isGreatPrize);
    expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
  });
});
