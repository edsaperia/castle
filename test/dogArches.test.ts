import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { dogArchesFor } from '../src/heist/dogArches';
import { DOG_ARCHES } from '../src/heist/dogArchesTable';
import { dogsWorkIn } from '../src/heist/dogsWork';
import { planFromAnswer } from '../src/heist/fromAnswer';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import type { FloorPlan } from '../src/floorplan/floorPlan';

// The castles found for Dog's work (src/heist/dogArches.ts), made as the page makes them: if one no longer has the work, a
// change to the generator has made the table stale, and `npm run dog-arches` makes it again.
describe('the castles found for Dog’s work', () => {
  it('are read by castle and seed, and nothing else has arches', () => {
    const table = [{ castle: 'goosemere', seed: 12, doorways: [{ floor: 1, between: ['a', 'b'] as const }] }];
    expect(dogArchesFor({ house: 'honk' }, 12, table)).toEqual(table[0].doorways);
    expect(dogArchesFor({ house: 'honk' }, 13, table)).toEqual([]);
    expect(dogArchesFor({ house: 'preen' }, 12, table)).toEqual([]);
    expect(dogArchesFor({}, 12, table)).toEqual([]);
  });

  for (const { castle, seed, doorways } of DOG_ARCHES) {
    describe(`${castle}, seed ${seed}`, () => {
      let [plan, dressed, level, graph] = [] as unknown as [FloorPlan, DressedCastle, Level, NavGraph];
      beforeAll(() => { plan = planFor(settle(castleNamed(castle)!.recipe, seed), seed, true).plan; }, 60_000);
      beforeAll(() => { dressed = dressCastle(plan); }, 60_000);
      beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); }, 60_000);
      beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); }, 60_000);

      it('is made with its arches, as the page makes it', () => {
        expect(plan.seed).toBe(seed);
        for (const { floor, between } of doorways) {
          const opening = plan.openings.find((one) => one.floor === floor && between.every((cell) => one.between.includes(cell)));
          expect(opening?.kind, `${between.join(' and ')}`).toBe('arcade');
        }
      });

      it('has Dog’s work in its heist, for somebody who has a longer way round without it', () => {
        const heist = planFromAnswer(dressed, graph, level)!.plan;
        const work = dogsWorkIn(heist, dressed.storeys, graph);
        expect(work, 'the table is stale: npm run dog-arches').toBeDefined();
        expect(work!.longer).toBeGreaterThan(0);
        expect(heist.beats[work!.dogBeat].who).toBe('dachshund');
        expect(heist.beats[work!.forBeat].who).toBe(work!.forWho);
      }, 20_000);
    });
  }
});
