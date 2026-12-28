import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { castleSolids, type Planned } from '../src/castle/createCastle';
import { dressCastle } from '../src/castle/dressCastle';
import { isRoom } from '../src/castle/storeys';
import { buildNavGraph, clearJoins } from '../src/guards/navigation';
import { dogsWorkIn, DOG_MOVES } from '../src/heist/dogsWork';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { createMeshLevel } from '../src/player/meshLevel';
import { firstCastleInHooks } from './helpers/firstCastle';

/** A heist where Dog stops in the crossing first and another of them after, and her push is laid there for those two. */
function pushOnCrossing({ plan: made, dressed: own }: Planned) {
  const asked = made.critical!.places?.find(({ asked: { is } }) => is === 'crossing');
  if (!asked?.given || asked.asked.by[0].who !== 'dachshund') return undefined;
  const dressed = own ?? dressCastle(made);
  const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
  const graph = buildNavGraph(dressed.storeys);
  while (!clearJoins(graph, level)(1000));
  const heist = planFromAnswer(dressed, graph, level)!.plan;
  const crossing = heist.places!.find(({ is }) => is === 'crossing');
  const work = crossing && dogsWorkIn(heist, dressed.storeys, graph);
  if (!work || work.dogBeat !== crossing.by[0].beat || work.forBeat !== crossing.by[1].beat || work.floor !== crossing.floor) return undefined;
  const isIn = (cell: string | undefined) => { const room = dressed.storeys.at(work.floor, cell); return isRoom(room) && room.id === crossing.room; };
  const inCrossing = work.board.cells.map(({ id }) => id).filter(isIn);
  if (!inCrossing.length) return undefined;
  // By the crossing's own rule the plate is on a square off every way: where that gives none, it is laid there by the plain rules.
  return { crossing, work, inCrossing, isAside: work.board.plates.every((plate) => crossing.aside.includes(work.board.cells[plate].id)) };
}

// Dog's push on a crossing laid out for it (#227, #312), in the first of Bearbridge's castles that have one. Without the
// rule that they meet anywhere in a wide one (#350), where Dog's way ends at one end and the other's goes through the far
// one, the first forty have it only once.
describe('Dog’s push on a crossing', () => {
  let found: readonly NonNullable<ReturnType<typeof pushOnCrossing>>[];
  firstCastleInHooks({ what: 'Dog’s push on their crossing, with the plate off every way', id: 'bearbridge', wish: { crossings: 1 }, least: 2, among: 40, has: (planned) => { const own = pushOnCrossing(planned); return own?.isAside ? own : undefined; } }, (_, __, all) => { found = all; });

  it('lays its board on the crossing’s squares with nothing on them', () => {
    for (const { crossing, work, inCrossing } of found) {
      for (const cell of inCrossing) expect(crossing.clear, cell).toContain(cell);
      expect(work.moves).toBeGreaterThanOrEqual(DOG_MOVES[0]);
      expect(work.moves).toBeLessThanOrEqual(DOG_MOVES[1]);
    }
  });
});
