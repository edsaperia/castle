import * as THREE from 'three';
import { isGreatPrize } from '../src/play/carry';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, firstHeistPlan, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { completeCells } from '../src/grid/grid';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Level } from '../src/player/level';
import { readRecipe, type RecipeRequest } from '../src/recipe/recipe';

/** The least castle there is, for the fox alone and a heist of two rounds. */
const SMALLEST: RecipeRequest = { size: 14, rounds: 2, floors: 3, pathsToTopRoom: 1, otherDestinationRooms: 2, floorsBelow: 1 };

describe('a small castle', () => {
  it.each<[string, RecipeRequest]>([
    ['square', {}], ['eight-sided', { size: 16, curtainWall: 'octagonal' }], ['along the edge of its site', { size: 16, curtainWall: 'irregular' }], ['in two rings', { size: 17, curtainWall: 'concentric' }],
    ['over a river', { size: 19, siteKind: 'river' }], ['over a gorge', { size: 19, siteKind: 'gorge', floors: 4 }],
  ])('has a plan for each of eight seeds at its least size, inside its footprint: %s', (_, other) => {
    const recipe = { ...SMALLEST, ...other };
    for (let seed = 1; seed <= 8; seed++) {
      const plan = firstPlan(recipe, seed);
      expect(plan.seed - seed, `seed ${seed}`).toBeLessThan(2);
      expect(plan.footprint.radius).toBe(recipe.size);
      const used = new Set(plan.rooms.flatMap(({ cells }) => cells));
      for (const { id, outline } of completeCells(plan.floors[0].cuts)) if (used.has(id)) for (const [x, y] of outline) expect(Math.hypot(x, y)).toBeLessThanOrEqual(recipe.size! + 1e-9);
    }
  });

  it('is given a wall and a site that it has space for, where none is asked for', () => {
    for (let seed = 1; seed <= 200; seed++) expect(readRecipe(settle({ size: 14 }, seed)).ok, `seed ${seed}`).toBe(true);
  });

  describe('for a heist', () => {
    let dressed: DressedCastle;
    let level: Level;
    let graph: NavGraph;
    beforeAll(() => { dressed = dressCastle(firstHeistPlan(SMALLEST, 7)); });
    beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); });
    beforeAll(() => {
      graph = buildNavGraph(dressed.storeys);
      while (!clearJoins(graph, level)(1000));
    });

    it('has a plan of two rounds that can be walked, with the great prize at its end', () => {
      const { plan } = planFromAnswer(dressed, graph, level)!;
      expect(plan.crew).toEqual(['fox']);
      expect([...new Set(plan.beats.map(({ round }) => round))]).toEqual([1, 2]);
      expect(plan.beats.at(-1)!.item!.kind).toSatisfy(isGreatPrize);
      expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
    });
  });
});
