// The hunter's check of a heist (docs/HUNTER.md): the plan that the page tells of a castle built round it, by the plan's own
// rules (src/heist/checkPlan.ts), one of which is that its ways can be walked.
import * as THREE from 'three';
import { castleSolids } from '../../src/castle/createCastle';
import { buildNavGraph, clearJoins } from '../../src/guards/navigation';
import { checkPlan } from '../../src/heist/checkPlan';
import { planFromAnswer } from '../../src/heist/fromAnswer';
import { createMeshLevel } from '../../src/player/meshLevel';
import type { Finding } from './finding';
import type { Built } from './stone';

export function heistFindings({ plan, dressed }: Built): Finding[] {
  // On flat ground, as heist.html has it: nobody in a plan goes further out than the walls.
  const flat = new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0);
  const level = createMeshLevel([flat, ...castleSolids(dressed)]);
  const graph = buildNavGraph(dressed.storeys);
  while (!clearJoins(graph, level)(1000));
  const [x, y] = plan.gate.edge[0];
  const told = planFromAnswer(dressed, graph, level);
  if (!told) return [{ kind: 'heist plan', at: [x, y, 0], detail: 'the castle was asked for a heist, and has no plan of one', size: 1 }];
  return checkPlan(told.plan, dressed, graph, level).map((detail): Finding => {
    // Each says which beat it is of.
    const beat = told.plan.beats[Number(/beat (\d+)/.exec(detail)?.[1]) - 1];
    const room = plan.rooms.find(({ id }) => id === beat?.where.room);
    const [ax, ay] = room ? dressed.storeys.cells.get(room.cells[0])!.centre : [x, y];
    return { kind: 'heist plan', at: [ax, ay, room ? (room.floor - 1) * 2 : 0], room: room?.id, detail, size: 1 };
  });
}
