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

/** A heist where Dog stops in the crossing first and another of them after, and her push is laid there, with the plate on a square off every way. */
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
  // For the two who cross there, by the crossing's own rule: where that gives none, it is laid by the plain rules wherever ways first meet.
  const isForIt = work && work.dogBeat === crossing.by[0].beat && work.forBeat === crossing.by[1].beat && work.board.plates.every((plate) => crossing.aside.includes(work.board.cells[plate].id));
  return isForIt ? { dressed, crossing, work } : undefined;
}

// Dog's push on a crossing laid out for it (#227, #312), in the first of Foxhall's castles that has one: one in five of them.
describe('Dog’s push on a crossing', () => {
  let { dressed, crossing, work } = {} as NonNullable<ReturnType<typeof pushOnCrossing>>;
  firstCastleInHooks({ what: 'Dog’s push on their crossing', id: 'foxhall', wish: { crossings: 1 }, has: pushOnCrossing, among: 40 }, (found) => { ({ dressed, crossing, work } = found); });

  it('lays its board on the crossing, on its squares with nothing on them', () => {
    expect(work.floor).toBe(crossing.floor);
    const inCrossing = work.board.cells.filter(({ id }) => { const room = dressed.storeys.at(work.floor, id); return isRoom(room) && room.id === crossing.room; });
    expect(inCrossing.length).toBeGreaterThan(0);
    for (const { id } of inCrossing) expect(crossing.clear, id).toContain(id);
    expect(work.moves).toBeGreaterThanOrEqual(DOG_MOVES[0]);
    expect(work.moves).toBeLessThanOrEqual(DOG_MOVES[1]);
  });
});
