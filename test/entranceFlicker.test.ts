// What stands before a gate has no two faces of different stone or timber in one plane, which would flicker: the fault
// hunter found them over a barbican's gate, and where the drawbridge meets its stone (docs/HUNTER.md, `z-fighting`).
import { beforeAll, describe, expect, it } from 'vitest';
import { DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import type { DressedCastle } from '../src/castle/dressCastle';
import { entrancesOf, inFrame } from '../src/castle/entrances';
import { buildEntrance } from '../src/castle/entranceStone';
import { MeshMaker } from '../src/castle/meshData';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { zFightingFindings } from '../tools/hunt/stone';

describe('an entrance', () => {
  let plan: FloorPlan;
  beforeAll(() => { plan = firstPlan(DEMO_RECIPE, 1); });

  it.each(['gatehouse', 'moat', 'barbican', 'porch'] as const)('of the kind %s does not flicker', (kind) => {
    const own: FloorPlan = { ...plan, recipe: { ...plan.recipe, entrance: kind } };
    const [entrance] = entrancesOf(own);
    const maker = new MeshMaker();
    buildEntrance(maker, entrance);
    const outside = [maker.finish()];
    expect(outside[0].length).toBeGreaterThan(1);
    const found = zFightingFindings({ plan: own, dressed: { rooms: new Map(), outside } as unknown as DressedCastle });
    expect(found.map(({ at: [x, y, z], detail }) => `${inFrame(entrance, x, y).map((v) => v.toFixed(2)).join(', ')}, ${z.toFixed(2)} up: ${detail}`)).toEqual([]);
  });
});
