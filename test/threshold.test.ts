// A step at a wrong way out is no wrong turn (#419): a fourth player, in this castle, took one small step at an arch in the
// corridor the plan had them in, and was told "That's not the plan … Back through the same door" where they still stood.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids } from '../src/castle/createCastle';
import { type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { guideOn, segmentsOf, type Guide } from '../src/heist/guide';
import { marksOf, nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { dressedInHooks } from './helpers/castleInHooks';

describe('a step at a wrong way out, in Bearbridge 7', () => {
  let [dressed, level, graph, plan] = [] as unknown as [DressedCastle, Level, NavGraph, Plan];
  dressedInHooks(settle(castleNamed('bearbridge')!.recipe, 7), 7, true, (own) => { dressed = own; });
  beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); }, 60_000);
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); plan = planFromAnswer(dressed, graph, level)!.plan; }, 60_000);

  it('is not told as one until they are a metre and a half through it, and then it is', () => {
    const { storeys } = dressed;
    const guide: Guide = { graph, storeys, names: nameRooms(dressed), marks: marksOf(dressed, plan.signs) };
    const early: string[] = [];
    let [tried, stairs, told] = [0, 0, 0];
    for (const { route } of plan.beats) for (const [i, segment] of segmentsOf(graph, route).entries()) {
      if (segment.floor !== segment.out || !segment.door || segment.by || segment.within || i === 0) continue;
      const rest = { ...route, path: route.path.slice(route.path.findIndex((id) => graph.room[id] === segment.room && graph.floor[id] === segment.floor)) };
      const later = new Set(segmentsOf(graph, rest).map(({ room }) => room));
      const idAt = (cell: string) => { const own = storeys.at(segment.floor, cell); return typeof own === 'object' ? own.id : undefined; };
      const height = (segment.floor - 1) * 2;
      for (const { floor, kind, edge: [[x1, y1], [x2, y2]], between } of storeys.plan.openings) {
        const from = between.find((cell) => idAt(cell) === segment.room);
        const to = between.find((cell) => cell !== from);
        const wrong = to && idAt(to);
        if (floor !== segment.floor || kind === 'open' || !from || !wrong || wrong === segment.room || later.has(wrong)) continue;
        const middle = [(x1 + x2) / 2, (y1 + y2) / 2];
        const [cx, cy] = storeys.cells.get(to)!.centre;
        const long = Math.hypot(y2 - y1, x2 - x1);
        const side = Math.sign((y2 - y1) * (cx - middle[0]) + (x1 - x2) * (cy - middle[1]));
        // Square through it, from a step before it.
        const at = (far: number) => {
          const [x, y] = [middle[0] + (side * (y2 - y1) * far) / long, middle[1] + (side * (x1 - x2) * far) / long];
          return { room: far > 0 ? wrong : segment.room, floor, x, y, yaw: 0, height };
        };
        let { state } = guideOn(guide, undefined, 0, rest, 'look', at(-0.3), 0.2);
        const { words } = state;
        tried++;
        if (/^stairTower/.test(wrong)) stairs++;
        for (const far of [0.1, 0.3, 0.5, 0.7]) {
          state = guideOn(guide, state, 0, rest, 'look', at(far), 0.2).state;
          if (state.words !== words) { early.push(`${segment.room} to ${wrong}, ${far * 2} m through: ${state.words}`); break; }
        }
        if (guideOn(guide, state, 0, rest, 'look', at(1), 0.2).state.words !== words) told++;
      }
    }
    expect(early).toEqual([]);
    expect(stairs).toBeGreaterThan(0);
    expect(told).toBe(tried);
  });
});
