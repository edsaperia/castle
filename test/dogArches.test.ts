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
import { GRILLE_UP, WAY_CLEAR, withDogsWork } from '../src/heist/dogsPlace';
import { isDone, stepCells } from '../src/minigames/push/cells';
import { startCellRun } from '../src/minigames/push/cellRun';
import { planFromAnswer } from '../src/heist/fromAnswer';
import type { Plan } from '../src/heist/plan';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import type { FloorPlan } from '../src/floorplan/floorPlan';

// The castles found for Dog's work (src/heist/dogArches.ts), made as the page makes them: if one no longer has the work, a
// change to the generator has made the table stale, and `npm run dog-arches` makes it again.
/** The table is stale once fewer castles than this in it keep Dog's work. */
const KEPT = 2;

describe('the castles found for Dog’s work', () => {
  it('are read by castle and seed, and nothing else has arches', () => {
    const table = [{ castle: 'goosemere', seed: 12, doorways: [{ floor: 1, between: ['a', 'b'] as const }] }];
    expect(dogArchesFor({ house: 'honk' }, 12, table)).toEqual(table[0].doorways);
    expect(dogArchesFor({ house: 'honk' }, 13, table)).toEqual([]);
    expect(dogArchesFor({ house: 'scratch' }, 12, table)).toEqual([]);
    expect(dogArchesFor({}, 12, table)).toEqual([]);
  });

  // Every change to a castle changes some of these (#291): one that has lost its work goes without Dog's push, which spoils
  // nothing, and is said; the table fails only when fewer than so many keep it, and is then made again.
  const kept = new Map<string, string>();
  for (const { castle, seed, doorways } of DOG_ARCHES) {
    describe(`${castle}, seed ${seed}`, () => {
      const name = `${castle} ${seed}`;
      let heist: Plan | undefined;
      let work: ReturnType<typeof dogsWorkIn>;
      let [plan, dressed, level, graph] = [] as unknown as [FloorPlan, DressedCastle, Level, NavGraph];
      beforeAll(() => { plan = planFor(settle(castleNamed(castle)!.recipe, seed), seed, true).plan; }, 60_000);
      beforeAll(() => { dressed = dressCastle(plan); }, 60_000);
      beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); }, 60_000);
      beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); }, 60_000);

      beforeAll(() => {
        heist = planFromAnswer(dressed, graph, level)?.plan;
        // Its arches are where the table says, and its heist has Dog's work there: or the castle has changed since.
        const isArched = plan.seed === seed && doorways.every(({ floor, between }) => plan.openings.some((one) => one.floor === floor && one.kind === 'arcade' && between.every((cell) => one.between.includes(cell))));
        work = isArched && heist ? dogsWorkIn(heist, dressed.storeys, graph) : undefined;
        kept.set(name, work ? `for ${work.forWho}, ${work.moves} moves` : 'lost');
      }, 60_000);

      it('has Dog’s work in its heist, if it still has it, for the one after Dog, who has a longer way round without it', () => {
        if (!work) return;
        expect(work.longer).toBeGreaterThan(0);
        expect(heist!.beats[work.dogBeat].who).toBe('dachshund');
        expect(heist!.beats[work.forBeat].who).toBe(work.forWho);
      }, 20_000);

      it('lays it in the plan: the push on Dog’s beat, and what it makes so needed by the beat it is for', () => {
        if (!work) return;
        const placed = withDogsWork(heist!, dressed.storeys, graph, new Map());
        const dog = placed.beats.findIndex((beat) => beat.game?.work);
        expect(dog).toBeGreaterThanOrEqual(0);
        const laid = placed.beats[dog].game!.work!;
        const facts = laid.grille ? [WAY_CLEAR, GRILLE_UP] : [WAY_CLEAR];
        expect(placed.beats[dog].leaves).toEqual(expect.arrayContaining(facts));
        expect(placed.beats[laid.forBeat].needs).toEqual(expect.arrayContaining(facts));
        expect(placed.beats[laid.forBeat].slower[WAY_CLEAR]).toBeGreaterThan(0);
        // The other beats are as they were.
        placed.beats.forEach((beat, i) => { if (i !== dog && i !== laid.forBeat) expect(beat).toBe(heist!.beats[i]); });
      }, 20_000);

      it('has a board that its own best way plays to the end, in as many moves of things as were laid', () => {
        if (!work) return;
        const run = startCellRun(work.board, work.start, { right: { x: 1, z: 0 }, away: { x: 0, z: -1 } }, 2);
        expect(run.best).toBe(work.moves);
        let state = work.start;
        for (const { to, holding } of run.solution()) state = stepCells(work.board, state, to, holding).state;
        expect(isDone(work.board, state)).toBe(true);
      }, 20_000);
    });
  }

  it(`keeps Dog’s work in at least ${KEPT} of the castles in it: or it is stale, and npm run dog-arches makes it again`, () => {
    const all = [...kept].map(([name, how]) => `${name}: ${how}`);
    console.info(`Dog's table: ${all.join('; ')}`);
    expect([...kept.values()].filter((how) => how !== 'lost').length, all.join('; ')).toBeGreaterThanOrEqual(KEPT);
  });
});
