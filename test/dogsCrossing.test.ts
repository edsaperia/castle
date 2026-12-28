import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { isRoom } from '../src/castle/storeys';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { dogsWorkIn, DOG_MOVES } from '../src/heist/dogsWork';
import { planFromAnswer } from '../src/heist/fromAnswer';
import type { Plan } from '../src/heist/plan';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';

// Dog's push on a crossing laid out for it (#227, #312): Bearbridge at seed 6 with crossings asked for, where Dog stops
// in the crossing first and Mouse after.
describe('Dog’s push on a crossing', () => {
  let [dressed, level, graph, heist] = [] as unknown as [DressedCastle, Level, NavGraph, Plan];
  beforeAll(() => { dressed = dressCastle(planFor(settle({ ...castleNamed('bearbridge')!.recipe, crossings: 1 }, 6), 6, true).plan); }, 60_000);
  beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); }, 60_000);
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); heist = planFromAnswer(dressed, graph, level)!.plan; }, 60_000);

  it('lays its board on the crossing, on its squares with nothing on them, with the plate on one off every way', () => {
    const crossing = heist.places!.find(({ is, by }) => is === 'crossing' && by[0].who === 'dachshund')!;
    expect(crossing).toBeDefined();
    const work = dogsWorkIn(heist, dressed.storeys, graph)!;
    expect(work).toBeDefined();
    expect([work.dogBeat, work.forBeat]).toEqual([crossing.by[0].beat, crossing.by[1].beat]);
    expect(work.floor).toBe(crossing.floor);
    const inCrossing = work.board.cells.filter(({ id }) => { const room = dressed.storeys.at(work.floor, id); return isRoom(room) && room.id === crossing.room; });
    expect(inCrossing.length).toBeGreaterThan(0);
    for (const { id } of inCrossing) expect(crossing.clear, id).toContain(id);
    for (const plate of work.board.plates) expect(crossing.aside).toContain(work.board.cells[plate].id);
    expect(work.moves).toBeGreaterThanOrEqual(DOG_MOVES[0]);
    expect(work.moves).toBeLessThanOrEqual(DOG_MOVES[1]);
  }, 30_000);
});

// Where Dog's way ends at one end of the crossing and the other's goes through the far end, out of reach of each other's
// cells: the board is still on the crossing (#350). These three had it elsewhere, or not at all.
describe.each([['bearbridge', 12], ['owlscar', 6], ['owlscar', 7]] as const)('Dog’s push on a wide crossing: %s %i', (id, seed) => {
  let [dressed, level, graph, heist] = [] as unknown as [DressedCastle, Level, NavGraph, Plan];
  beforeAll(() => { dressed = dressCastle(planFor(settle(castleNamed(id)!.recipe, seed), seed, true).plan); }, 60_000);
  beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); }, 60_000);
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); }, 60_000);
  beforeAll(() => { heist = planFromAnswer(dressed, graph, level)!.plan; }, 60_000);

  it('lays its board on the crossing, for the two who cross there', () => {
    const crossing = heist.places!.find(({ is, by }) => is === 'crossing' && by[0].who === 'dachshund')!;
    expect(crossing).toBeDefined();
    const work = dogsWorkIn(heist, dressed.storeys, graph)!;
    expect(work).toBeDefined();
    expect([work.dogBeat, work.forBeat]).toEqual([crossing.by[0].beat, crossing.by[1].beat]);
    expect(work.board.cells.some(({ id: cell }) => { const room = dressed.storeys.at(work.floor, cell); return isRoom(room) && room.id === crossing.room; })).toBe(true);
  }, 30_000);
});
